// @ts-check
/**
 * Repo de Solicitudes (tanda 1.1, parte B; docs/permisos.md «Solicitudes»): «Pedir acceso» a un
 * grupo (ver o cargar) y «Pedir baja» de un dato. Las reglas puras viven en
 * `shared/core/solicitudes.js`; acá se guardan y se aplican:
 * - Aprueba un Admin de la organización del solicitante o un Superadmin (BA10-C); nadie aprueba
 *   lo propio.
 * - Un acceso aprobado se suma al usuario como ajuste manual y no vence (BA11-A).
 * - Una baja aprobada da de baja el dato en nombre de quien aprobó (queda en el historial).
 * - Quien pidió ve sus solicitudes y cómo se resolvieron.
 */
import { puede, GRUPOS } from '../../../shared/core/permisos.js';
import {
  puedeResolver,
  resolverSolicitud,
  puedeRevelar,
} from '../../../shared/core/solicitudes.js';
import { guardarConHistorial, darDeBaja } from '../../../shared/core/historial.js';
import { ErrorPermiso, ErrorValidacion } from '../../../shared/data/entidad.repo.js';

/** @typedef {import('../../../shared/core/permisos.js').UsuarioPermisos} UsuarioPermisos */
/** @typedef {import('../../../shared/core/permisos.js').Permiso} Permiso */
/** @typedef {import('../../../shared/core/permisos.js').Grupo} Grupo */
/** @typedef {import('../../../shared/core/solicitudes.js').Solicitud} Solicitud */
/** @typedef {import('../../../shared/data/almacen.js').Coleccion} Coleccion */

/** Colecciones cuya baja se puede pedir, con el grupo que las habilita. */
export const BAJA_PEDIBLE = /** @type {Record<string, Grupo>} */ ({
  licencias: 'licencias',
  proveedores: 'licencias',
  dominios: 'licencias',
  credenciales: 'accesos',
});

/** Nombre visible de un dato, para mostrar la solicitud. @param {Record<string, any>} r */
const nombreDe = (r) =>
  String(
    r.licencia_producto ?? r.proveedor_nombre ?? r.dominio_nombre ?? r.credencial_nombre ?? r.id,
  );

/**
 * @param {import('../../../shared/data/almacen.js').Almacen} almacen
 * @param {{ usuarios: import('../../usuarios/services/usuarios.repo.js').RepoUsuarios }} deps
 */
export function crearRepoSolicitudes(almacen, { usuarios }) {
  /** @returns {Promise<Solicitud[]>} */
  const todas = async () =>
    /** @type {Solicitud[]} */ (/** @type {unknown} */ (await almacen.listar('solicitudes')));

  return {
    /**
     * Lo que ve `u`: todas (Superadmin), las de su organización (Admin) o las propias (Operario).
     * @param {UsuarioPermisos} u
     */
    async listar(u) {
      const lista = await todas();
      if (puede(u, 'verGlobal')) return lista;
      if (
        u.organizacion_id &&
        puede(u, 'gestionarUsuarios', { organizacion_id: u.organizacion_id })
      ) {
        return lista.filter((s) => s.organizacion_id === u.organizacion_id);
      }
      return lista.filter((s) => s.solicitante_id === u.id);
    },

    /**
     * «Pedir acceso» a un grupo: `nivel` ver o cargar.
     * @param {UsuarioPermisos} u
     * @param {{ grupo: Grupo, nivel: 'ver' | 'cargar', motivo?: string, en: string }} op
     */
    async pedirAcceso(u, { grupo, nivel, motivo, en }) {
      if (!GRUPOS.includes(grupo) || !['ver', 'cargar'].includes(nivel)) {
        throw new ErrorValidacion({ grupo: 'Elegí qué acceso pedís.' });
      }
      if (!u.organizacion_id || u.usuario_estado !== 'activo') {
        throw new ErrorPermiso('Solo pide acceso un usuario activo de una organización.');
      }
      const permiso = /** @type {Permiso} */ (`${grupo}:${nivel}`);
      if (puede(u, nivel, { grupo, organizacion_id: u.organizacion_id })) {
        throw new ErrorValidacion({ grupo: 'Ya tenés ese acceso.' });
      }
      return this._crear(u, {
        solicitud_tipo: 'acceso',
        solicitud_permisos: [permiso],
        solicitud_motivo: motivo,
        en,
      });
    },

    /**
     * «Pedir baja» de un dato que el usuario ve pero no puede dar de baja (Operario, RL06-B).
     * @param {UsuarioPermisos} u
     * @param {{ coleccion: string, id: string, motivo?: string, en: string }} op
     */
    async pedirBaja(u, { coleccion, id, motivo, en }) {
      const grupo = BAJA_PEDIBLE[coleccion];
      if (!grupo) throw new ErrorPermiso('No se puede pedir la baja de este dato.');
      const r = await almacen.obtener(/** @type {Coleccion} */ (coleccion), id);
      if (!r || r.baja) throw new Error('El dato no existe o ya está dado de baja.');
      const sobre = { grupo, organizacion_id: r.organizacion_id };
      if (!puede(u, 'ver', sobre)) throw new ErrorPermiso('No tenés acceso a este dato.');
      if (puede(u, 'darBaja', sobre)) throw new ErrorPermiso('Podés darlo de baja vos.');
      if (!String(motivo ?? '').trim()) throw new ErrorValidacion({ motivo: 'Contá por qué.' });
      return this._crear(u, {
        solicitud_tipo: 'baja',
        solicitud_objeto: {
          coleccion,
          id,
          nombre: nombreDe(r),
        },
        solicitud_motivo: motivo,
        en,
      });
    },

    /**
     * «Pedir ver» una credencial (CD03-A): la pide quien la ve en el listado pero no puede
     * mostrar el secreto (Operario, o Admin sin «ver credenciales»).
     * @param {UsuarioPermisos} u
     * @param {{ id: string, motivo?: string, en: string }} op
     */
    async pedirCredencial(u, { id, motivo, en }) {
      const c = await almacen.obtener('credenciales', id);
      if (!c || c.baja) throw new Error('La credencial no existe o está dada de baja.');
      if (!puede(u, 'ver', { grupo: 'accesos', organizacion_id: c.organizacion_id })) {
        throw new ErrorPermiso('No tenés acceso a esta credencial.');
      }
      if (!u.organizacion_id || u.organizacion_id !== c.organizacion_id) {
        throw new ErrorPermiso('Solo la pide un usuario de esa organización.');
      }
      if (puedeRevelar(u, c, await todas())) {
        throw new ErrorValidacion({ grupo: 'Ya podés ver esta credencial.' });
      }
      return this._crear(u, {
        solicitud_tipo: 'credencial',
        solicitud_objeto: {
          coleccion: 'credenciales',
          id,
          nombre: nombreDe(c),
          tipo: String(c.credencial_tipo ?? ''),
        },
        solicitud_motivo: motivo,
        en,
      });
    },

    /**
     * @param {UsuarioPermisos} u
     * @param {Record<string, any>} datos
     */
    async _crear(u, { en, ...datos }) {
      const clave = JSON.stringify([
        datos.solicitud_tipo,
        datos.solicitud_permisos,
        datos.solicitud_objeto?.id,
      ]);
      const repetida = (await todas()).some(
        (s) =>
          s.solicitante_id === u.id &&
          s.solicitud_estado === 'pendiente' &&
          JSON.stringify([s.solicitud_tipo, s.solicitud_permisos, s.solicitud_objeto?.id]) ===
            clave,
      );
      if (repetida) throw new ErrorValidacion({ grupo: 'Ya pediste esto y está pendiente.' });
      const { actual } = await guardarConHistorial(
        almacen,
        'solicitudes',
        {
          ...datos,
          solicitud_motivo: String(datos.solicitud_motivo ?? '').trim() || null,
          solicitante_id: u.id,
          organizacion_id: u.organizacion_id,
          solicitud_estado: 'pendiente',
          solicitud_pedida_en: en,
          solicitud_resuelta_por: null,
          solicitud_resuelta_en: null,
        },
        { por: u.id },
      );
      return /** @type {Solicitud} */ (/** @type {unknown} */ (actual));
    },

    /** ¿Puede `u` resolver esta solicitud? @param {UsuarioPermisos} u @param {Solicitud} s */
    puedeResolver: (u, s) => puedeResolver(u, s),

    /**
     * Aprueba o rechaza. Aplica lo aprobado: suma el permiso o da de baja el dato.
     * @param {UsuarioPermisos} u
     * @param {string} id
     * @param {'aprobada' | 'rechazada'} decision
     * @param {{ en: string, nota?: string, alcance?: 'una' | 'tipo' }} op `alcance`: solo para
     *   aprobar una credencial: «solo esta» (predeterminado) o «todas las de este tipo» (CD03-A).
     */
    async resolver(u, id, decision, { en, nota, alcance }) {
      const s = /** @type {Solicitud | undefined} */ (await almacen.obtener('solicitudes', id));
      if (!s) throw new Error('No existe la solicitud.');
      const solicitante = (await usuarios.todosParaSesion()).find((x) => x.id === s.solicitante_id);
      if (!solicitante) throw new Error('No existe quien pidió.');
      // resolverSolicitud controla quién resuelve y que nadie dé lo que no tiene.
      const r = resolverSolicitud(s, u, decision, { solicitante, en });
      // Primero la solicitud, con su revisión: si otro la resolvió antes, falla ACÁ
      // (ErrorConflicto) y no se aplica nada dos veces.
      const { actual } = await guardarConHistorial(
        almacen,
        'solicitudes',
        {
          ...r.solicitud,
          solicitud_nota: String(nota ?? '').trim() || null,
          ...(decision === 'aprobada' && s.solicitud_tipo === 'credencial'
            ? { solicitud_alcance: alcance === 'tipo' ? 'tipo' : 'una' }
            : {}),
        },
        { por: u.id },
      );
      if (decision === 'aprobada' && s.solicitud_tipo === 'acceso') {
        // Ajuste manual sin vencimiento (BA11-A); si no cambió nada, no escribe.
        await guardarConHistorial(almacen, 'usuarios', r.solicitante, { por: u.id });
      }
      if (decision === 'aprobada' && s.solicitud_tipo === 'baja' && s.solicitud_objeto) {
        const col = /** @type {Coleccion} */ (s.solicitud_objeto.coleccion);
        const obj = await almacen.obtener(col, s.solicitud_objeto.id);
        if (obj && !obj.baja) {
          await darDeBaja(almacen, col, s.solicitud_objeto.id, {
            por: u.id,
            motivo: `Pedida por solicitud: ${s.solicitud_motivo ?? 'sin motivo'}`,
            en,
          });
        }
      }
      return actual;
    },
  };
}

/** @typedef {ReturnType<typeof crearRepoSolicitudes>} RepoSolicitudes */

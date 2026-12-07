// @ts-check
/**
 * Repo de Credenciales (docs/srs/CRED.md, docs/permisos.md «Acceso a secretos»). Grupo
 * «Accesos» (MG63-A).
 * - El secreto vive en `secretos` (mismo id que la credencial), NUNCA en el registro de la
 *   credencial (D-014, CD01-A). Se escribe en la misma transacción que la credencial.
 * - `listar`, `obtener` e `historial` no devuelven el secreto. Solo `revelar` lo devuelve, y antes
 *   deja un registro inmutable en `accesos`: quién, cuándo, acción y desde dónde (CD02-A).
 * - El historial dice solo «Secreto: cambió» (SI01-A).
 */
import {
  crearRepoEntidad,
  ErrorPermiso,
  ErrorValidacion,
} from '../../../shared/data/entidad.repo.js';
import { puede } from '../../../shared/core/permisos.js';
import { puedeRevelar } from '../../../shared/core/solicitudes.js';
import { CREDENCIAL, CAMPO_CAMBIO_SECRETO } from '../model/credencial.campos.js';

/** @typedef {import('../../../shared/data/almacen.js').Almacen} Almacen */
/** @typedef {import('../../../shared/data/almacen.js').Registro} Registro */
/** @typedef {import('../../../shared/core/permisos.js').UsuarioPermisos} Usuario */
/** @typedef {import('../../../shared/core/solicitudes.js').Solicitud} Solicitud */

/** Largo máximo del secreto. */
export const MAX_SECRETO = 500;

/**
 * Entrada del registro de accesos (inmutable).
 * @typedef {object} Acceso
 * @property {string} id
 * @property {string} credencial_id
 * @property {string} organizacion_id
 * @property {string} acceso_usuario Quién.
 * @property {'mostrar' | 'copiar'} acceso_accion
 * @property {string} acceso_desde Desde dónde (pantalla y navegador; la IP llega con el servidor, CR94).
 * @property {string} acceso_resumen Nombre de la credencial en ese momento (queda aunque se elimine).
 * @property {string} creado_en ISO 8601: cuándo.
 */

/** @param {Almacen} almacen */
export function crearRepoCredenciales(almacen) {
  const base = crearRepoEntidad({ almacen, modelo: CREDENCIAL, grupo: 'accesos' });

  /** @returns {Promise<Solicitud[]>} */
  const solicitudes = async () =>
    /** @type {Solicitud[]} */ (/** @type {unknown} */ (await almacen.listar('solicitudes')));

  return {
    ...base,

    /**
     * Crea o edita. `secreto`: obligatorio al crear; al editar, vacío = no se cambia.
     * @param {Usuario} u
     * @param {Registro} valores
     * @param {{ secreto?: string }} [op]
     */
    async guardar(u, valores, { secreto } = {}) {
      const nuevo = String(secreto ?? '');
      const previo = valores.id
        ? await almacen.obtener('credenciales', String(valores.id))
        : undefined;
      if (!previo && !nuevo.trim()) throw new ErrorValidacion({ secreto: 'Escribí el secreto.' });
      if (nuevo.length > MAX_SECRETO) {
        throw new ErrorValidacion({ secreto: `Hasta ${MAX_SECRETO} caracteres.` });
      }
      // Solo los campos del modelo y los comunes: nada que venga de afuera se cuela en el
      // registro (por ejemplo, un secreto). La marca de cambio la pone el repo, no el formulario.
      const permitidos = new Set([
        ...CREDENCIAL.campos.map((c) => c.nombre),
        'id',
        'revision',
        'organizacion_id',
      ]);
      /** @type {Registro} */
      const limpios = Object.fromEntries(
        Object.entries(valores).filter(([k]) => permitidos.has(k)),
      );
      const cambia = nuevo.trim() !== '';
      limpios[CAMPO_CAMBIO_SECRETO] = cambia
        ? crypto.randomUUID()
        : (previo?.[CAMPO_CAMBIO_SECRETO] ?? null);
      return base.guardar(u, limpios, {
        camposSecretos: [CAMPO_CAMBIO_SECRETO],
        extras: cambia
          ? (_anterior, actual) => [
              {
                col: 'secretos',
                registro: {
                  id: String(actual.id),
                  organizacion_id: actual.organizacion_id,
                  secreto_valor: nuevo,
                },
              },
            ]
          : undefined,
      });
    },

    /**
     * ¿Puede `u` mostrar o copiar el secreto? (CR01-B, CD03-A)
     * @param {Usuario} u
     * @param {Registro} credencial
     */
    async puedeRevelar(u, credencial) {
      return puedeRevelar(u, credencial, await solicitudes());
    },

    /**
     * Devuelve el secreto, después de dejar el registro de accesos (si el registro falla, no
     * se entrega).
     * @param {Usuario} u
     * @param {string} id
     * @param {{ accion: 'mostrar' | 'copiar', desde: string }} op
     * @returns {Promise<string>}
     */
    async revelar(u, id, { accion, desde }) {
      if (accion !== 'mostrar' && accion !== 'copiar') throw new Error('Acción desconocida.');
      const c = await almacen.obtener('credenciales', id);
      if (!c) throw new Error('No existe la credencial.');
      if (!puedeRevelar(u, c, await solicitudes())) {
        throw new ErrorPermiso('No podés ver esta credencial: pedila.');
      }
      await almacen.agregar('accesos', {
        credencial_id: id,
        organizacion_id: c.organizacion_id,
        acceso_usuario: u.id,
        acceso_accion: accion,
        acceso_desde: String(desde).slice(0, 200),
        acceso_resumen: String(c.credencial_nombre ?? ''),
      });
      const s = await almacen.obtener('secretos', id);
      return String(s?.secreto_valor ?? '');
    },

    /**
     * Registro de accesos de una credencial, del más nuevo al más viejo. Solo el superadmin
     * (AD65-C).
     * @param {Usuario} u
     * @param {string} id
     * @returns {Promise<Acceso[]>}
     */
    async accesos(u, id) {
      if (!puede(u, 'verRegistroAccesos')) throw new ErrorPermiso('Solo lo ve el superadmin.');
      const todos = /** @type {Acceso[]} */ (
        /** @type {unknown} */ (await almacen.listar('accesos'))
      );
      return todos
        .filter((a) => a.credencial_id === id)
        .sort((a, b) => String(b.creado_en).localeCompare(String(a.creado_en)));
    },

    /**
     * Eliminación definitiva: borra la credencial y su secreto en la MISMA transacción, con su
     * entrada en el historial. El registro de accesos queda (es inmutable).
     * @param {Usuario} u
     * @param {string} id
     * @param {{ confirmado: boolean, resumen: string }} op
     */
    eliminar(u, id, op) {
      return base.eliminar(u, id, { ...op, borrarTambien: [{ col: 'secretos', id }] });
    },
  };
}

/** @typedef {ReturnType<typeof crearRepoCredenciales>} RepoCredenciales */

// @ts-check
/**
 * Repo de Usuarios (tanda 1.1, parte B; docs/permisos.md «Usuarios»). Fuera de los grupos de
 * permisos (MG63-A): solo Admin (su organización) y Superadmin. Reglas:
 * - Alta según `altaDeUsuario`: un Admin que crea otro Admin lo deja PENDIENTE hasta que lo
 *   apruebe un Superadmin (BC12).
 * - Nadie da más permisos de los que tiene (`permisosQueNoPuedeDar`).
 * - Nadie cambia su propio rol, estado ni permisos.
 * - Todo cambio queda en el historial (quién, cuándo, qué).
 */
import {
  altaDeUsuario,
  permisosEfectivos,
  permisosQueNoPuedeDar,
  puede,
  PLANTILLAS_INICIALES,
  GRUPOS,
  NIVELES,
} from '../../../shared/core/permisos.js';
import { guardarConHistorial, leerHistorial } from '../../../shared/core/historial.js';
import { ErrorPermiso, ErrorValidacion } from '../../../shared/data/entidad.repo.js';

/** @typedef {import('../../../shared/core/permisos.js').UsuarioPermisos} UsuarioPermisos */
/** @typedef {import('../../../shared/core/permisos.js').Permiso} Permiso */
/** @typedef {import('../../../shared/core/permisos.js').Plantilla} Plantilla */
/** @typedef {import('../../../shared/core/permisos.js').Rol} Rol */
/** @typedef {UsuarioPermisos & { usuario_nombre: string, usuario_login: string } & Record<string, any>} Usuario */

/** Campos que se guardan de un usuario (la clave de la demo NO se guarda: vive en sesion.js). */
export const CAMPOS_USUARIO = [
  'id',
  'revision',
  'usuario_nombre',
  'usuario_login',
  'usuario_rol',
  'organizacion_id',
  'usuario_estado',
  'usuario_plantillas',
  'usuario_permisos_sumados',
  'usuario_permisos_quitados',
];

const PERMISOS_VALIDOS = new Set(GRUPOS.flatMap((g) => NIVELES.map((n) => `${g}:${n}`)));

/** @param {Record<string, any>} r */
const soloCampos = (r) =>
  Object.fromEntries(CAMPOS_USUARIO.filter((c) => c in r).map((c) => [c, r[c]]));

/** @param {unknown} lista @returns {Permiso[]} */
const permisosLimpios = (lista) =>
  [...new Set(Array.isArray(lista) ? lista : [])].filter((p) => PERMISOS_VALIDOS.has(p)).sort();

/** @param {import('../../../shared/data/almacen.js').Almacen} almacen */
export function crearRepoUsuarios(almacen) {
  /** @returns {Promise<Plantilla[]>} */
  async function plantillas() {
    const guardadas = /** @type {Plantilla[]} */ (
      /** @type {unknown} */ (await almacen.listar('plantillas'))
    );
    return guardadas.length ? guardadas : PLANTILLAS_INICIALES;
  }

  /** @param {UsuarioPermisos} u @param {string | null} org */
  const exigirGestion = (u, org) => {
    if (!org || !puede(u, 'gestionarUsuarios', { organizacion_id: org })) {
      throw new ErrorPermiso('No podés gestionar usuarios de esta organización.');
    }
  };

  return {
    plantillas,

    /**
     * Carga los usuarios y las plantillas iniciales si la colección está vacía (demo).
     * @param {Record<string, any>[]} iniciales
     */
    async asegurarIniciales(iniciales) {
      if (!(await almacen.listar('plantillas')).length) {
        for (const p of PLANTILLAS_INICIALES) {
          await guardarConHistorial(almacen, 'plantillas', { ...p }, { por: 'sistema' });
        }
      }
      const existentes = new Set(
        (await almacen.listar('usuarios', { incluirBajas: true })).map((r) => r.id),
      );
      for (const u of iniciales) {
        if (existentes.has(u.id)) continue;
        await guardarConHistorial(almacen, 'usuarios', soloCampos(u), { por: 'sistema' });
      }
    },

    /**
     * Usuarios que puede gestionar `u`: todos (superadmin) o los de su organización (admin).
     * @param {UsuarioPermisos} u
     * @param {{ organizacion_id?: string }} [filtro]
     * @returns {Promise<Usuario[]>}
     */
    async listar(u, filtro = {}) {
      const todos = /** @type {Usuario[]} */ (
        await almacen.listar('usuarios', { incluirBajas: true })
      );
      if (puede(u, 'verGlobal')) {
        return filtro.organizacion_id
          ? todos.filter((x) => x.organizacion_id === filtro.organizacion_id)
          : todos;
      }
      exigirGestion(u, u.organizacion_id);
      return todos.filter((x) => x.organizacion_id === u.organizacion_id);
    },

    /** Lectura sin control de permisos, solo para el arranque (sesión). @returns {Promise<Usuario[]>} */
    async todosParaSesion() {
      return /** @type {Usuario[]} */ (await almacen.listar('usuarios', { incluirBajas: true }));
    },

    /** @param {UsuarioPermisos} u @param {string} id @returns {Promise<Usuario | undefined>} */
    async obtener(u, id) {
      return (await this.listar(u)).find((x) => x.id === id);
    },

    /**
     * Alta o edición. Lanza ErrorValidacion (por campo) o ErrorPermiso.
     * @param {UsuarioPermisos} u
     * @param {Record<string, any>} valores
     * @returns {Promise<Usuario>}
     */
    async guardar(u, valores) {
      const previo = valores.id
        ? /** @type {Usuario | undefined} */ (await almacen.obtener('usuarios', String(valores.id)))
        : undefined;
      if (valores.id && !previo) throw new Error('No existe el usuario.');
      const rol = /** @type {Rol} */ (valores.usuario_rol);
      const org = rol === 'superadmin' ? null : valores.organizacion_id || null;
      const nuevo = /** @type {Usuario} */ ({
        ...(previo ?? {}),
        id: previo?.id,
        revision: valores.revision ?? previo?.revision,
        usuario_nombre: String(valores.usuario_nombre ?? '').trim(),
        usuario_login: String(valores.usuario_login ?? '')
          .trim()
          .toLowerCase(),
        usuario_rol: rol,
        organizacion_id: org,
        usuario_plantillas:
          rol === 'operario'
            ? [...new Set(valores.usuario_plantillas ?? [])].map(String).sort()
            : [],
        usuario_permisos_sumados: permisosLimpios(valores.usuario_permisos_sumados).filter(
          (p) => rol === 'operario' || (rol === 'admin' && p.endsWith(':verCredenciales')),
        ),
        usuario_permisos_quitados:
          rol === 'operario' ? permisosLimpios(valores.usuario_permisos_quitados) : [],
      });

      /** @type {Record<string, string>} */
      const errores = {};
      if (!nuevo.usuario_nombre) errores.usuario_nombre = 'Escribí el nombre.';
      if (!/^[a-z0-9._-]{3,30}$/.test(nuevo.usuario_login)) {
        errores.usuario_login =
          'Entre 3 y 30 letras, números, punto, guion o guion bajo, sin espacios.';
      }
      if (!['admin', 'operario'].includes(rol) && !(previo && previo.usuario_rol === rol)) {
        errores.usuario_rol = 'Elegí Admin u Operario.';
      }
      if (rol !== 'superadmin' && !org) errores.organizacion_id = 'Elegí la organización.';
      const todos = await almacen.listar('usuarios', { incluirBajas: true });
      if (todos.some((x) => x.usuario_login === nuevo.usuario_login && x.id !== previo?.id)) {
        errores.usuario_login = 'Ya hay un usuario con ese nombre de ingreso.';
      }
      const conocidas = new Set((await plantillas()).map((p) => p.id));
      if ((nuevo.usuario_plantillas ?? []).some((id) => !conocidas.has(id))) {
        errores.usuario_plantillas = 'Hay una plantilla que no existe.';
      }
      if (Object.keys(errores).length) throw new ErrorValidacion(errores);

      if (previo) {
        exigirGestion(u, previo.organizacion_id);
        if (previo.id === u.id) {
          const cambia = [
            'usuario_rol',
            'organizacion_id',
            'usuario_plantillas',
            'usuario_permisos_sumados',
            'usuario_permisos_quitados',
          ].some((c) => JSON.stringify(previo[c] ?? []) !== JSON.stringify(nuevo[c] ?? []));
          if (cambia) throw new ErrorPermiso('No podés cambiar tu propio rol ni tus permisos.');
        }
        // Cambiar rol u organización es como dar de alta de nuevo: mismas reglas.
        if (previo.usuario_rol !== rol || previo.organizacion_id !== org) {
          const alta = altaDeUsuario(u, { rol, organizacion_id: org });
          if (alta === 'no') throw new ErrorPermiso('No podés asignar ese rol u organización.');
          if (alta === 'pendiente') nuevo.usuario_estado = 'pendiente';
          else if (previo.usuario_estado === 'pendiente') nuevo.usuario_estado = 'activo';
        }
      } else {
        const alta = altaDeUsuario(u, { rol, organizacion_id: org });
        if (alta === 'no')
          throw new ErrorPermiso('No podés crear un usuario con ese rol en esa organización.');
        nuevo.usuario_estado = alta === 'pendiente' ? 'pendiente' : 'activo';
      }

      // Nadie da más permisos de los que tiene: se controla lo que se SUMA respecto de antes.
      const lista = await plantillas();
      const antes = previo ? permisosEfectivos(previo, lista) : new Set();
      const despues = permisosEfectivos(nuevo, lista);
      const agregados = [...despues].filter((p) => !antes.has(p));
      const prohibidos = permisosQueNoPuedeDar(u, nuevo, agregados, lista);
      if (prohibidos.length) {
        throw new ErrorPermiso(`No podés dar permisos que no tenés: ${prohibidos.join(', ')}.`);
      }

      const { actual } = await guardarConHistorial(almacen, 'usuarios', soloCampos(nuevo), {
        por: u.id,
      });
      return /** @type {Usuario} */ (actual);
    },

    /**
     * Activa o desactiva (Admin de la organización o Superadmin). Nadie se desactiva a sí mismo.
     * Activar a un Admin pendiente es «aprobar»: solo el Superadmin (BC12).
     * @param {UsuarioPermisos} u @param {string} id @param {'activo' | 'inactivo'} estado
     */
    async cambiarEstado(u, id, estado) {
      const r = /** @type {Usuario | undefined} */ (await almacen.obtener('usuarios', id));
      if (!r) throw new Error('No existe el usuario.');
      if (r.id === u.id) throw new ErrorPermiso('No podés cambiar tu propio estado.');
      if (r.usuario_rol === 'superadmin' || !r.organizacion_id) {
        throw new ErrorPermiso('El Superadmin no se desactiva desde acá.');
      }
      exigirGestion(u, r.organizacion_id);
      // Un pendiente solo lo resuelve un Superadmin (BC12): ni activarlo ni pasarlo a
      // desactivado (si no, desactivar y activar saltearía la aprobación).
      if (r.usuario_estado === 'pendiente' && !puede(u, 'aprobarAdmin')) {
        throw new ErrorPermiso('Un Admin nuevo lo aprueba un Superadmin.');
      }
      const { actual } = await guardarConHistorial(
        almacen,
        'usuarios',
        { ...r, usuario_estado: estado },
        { por: u.id },
      );
      return actual;
    },

    /** @param {UsuarioPermisos} u @param {string} id */
    async historial(u, id) {
      return (await this.obtener(u, id)) ? leerHistorial(almacen, 'usuarios', id) : [];
    },
  };
}

/** @typedef {ReturnType<typeof crearRepoUsuarios>} RepoUsuarios */

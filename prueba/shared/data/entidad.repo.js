// @ts-check
/**
 * Repositorio genérico de una entidad descripta por su modelo de campos (AT05-A). Es la puerta
 * a los datos de los `*.repo.js` de cada módulo (CX04-A): normaliza, valida, controla permisos
 * y organización (RF-LIC-017), guarda con historial y da de baja (lógica, RS28-A).
 * Las vistas preguntan `puede(...)` para mostrar u ocultar; el repo lo vuelve a controlar.
 */
import { normalizar, validar } from '../core/validacion.js';
import {
  guardarConHistorial,
  darDeBaja,
  reactivar,
  eliminarConRegistro,
  leerHistorial,
} from '../core/historial.js';
import { puede } from '../core/permisos.js';

/** @typedef {import('./almacen.js').Almacen} Almacen */
/** @typedef {import('./almacen.js').Coleccion} Coleccion */
/** @typedef {import('./almacen.js').Registro} Registro */
/** @typedef {import('../core/campos.js').ModeloEntidad} ModeloEntidad */
/** @typedef {import('../core/permisos.js').UsuarioPermisos} Usuario */
/** @typedef {import('../core/permisos.js').Grupo} Grupo */

/** Organización imposible: un dato sin `organizacion_id` solo lo ve quien ve Global. */
const SIN_ORG = '\u0000sin-organizacion';

/** Error de permiso (el usuario no puede hacer esto sobre ese dato). */
export class ErrorPermiso extends Error {
  /** @param {string} mensaje */
  constructor(mensaje) {
    super(mensaje);
    this.name = 'ErrorPermiso';
  }
}

/** Error de validación: trae un mensaje por campo. */
export class ErrorValidacion extends Error {
  /** @param {Record<string, string>} errores */
  constructor(errores) {
    super('Hay campos con errores.');
    this.name = 'ErrorValidacion';
    this.errores = errores;
  }
}

/**
 * @param {{ almacen: Almacen, modelo: ModeloEntidad, grupo: Grupo | null }} config
 *   `grupo` null = entidad del sistema: solo quien ve Global la modifica (superadmin).
 */
export function crearRepoEntidad({ almacen, modelo, grupo }) {
  const col = /** @type {Coleccion} */ (modelo.coleccion);

  /** @param {Usuario} u @param {import('../core/permisos.js').Accion} accion @param {string | null} org */
  const permite = (u, accion, org) =>
    grupo === null
      ? puede(u, accion === 'ver' ? 'ver' : 'verGlobal', { grupo: null, organizacion_id: org })
      : puede(u, accion, { grupo, organizacion_id: org });

  /** @param {Usuario} u @param {import('../core/permisos.js').Accion} accion @param {string | null} org */
  const exigir = (u, accion, org) => {
    if (!permite(u, accion, org)) throw new ErrorPermiso('No tenés permiso para hacer esto.');
  };

  /**
   * Organización «dueña» de un registro, para controlar permisos. Una organización es dueña de
   * sí misma. Un dato de organización que perdió `organizacion_id` solo lo ve el superadmin.
   * @param {Registro} r
   * @returns {string | null}
   */
  const orgDe = (r) => {
    if (modelo.deOrganizacion) return r.organizacion_id ? String(r.organizacion_id) : SIN_ORG;
    return col === 'organizaciones' ? String(r.id) : null;
  };

  /**
   * Ids válidos para cada campo de referencia: existen, no están de baja y son de la misma
   * organización cuando el destino es de una organización. El valor que el registro ya tenía
   * se acepta aunque el destino esté de baja (editar otro campo no obliga a cambiarlo).
   * @param {Registro} valores
   * @param {Registro | undefined} previo
   */
  async function referenciasValidas(valores, previo) {
    /** @type {Record<string, Set<string>>} */
    const salida = {};
    for (const c of modelo.campos.filter((x) => x.tipo === 'referencia' && x.referencia)) {
      const destino = await almacen.listar(/** @type {Coleccion} */ (c.referencia));
      salida[c.nombre] = new Set(
        destino
          .filter((r) => !r.organizacion_id || r.organizacion_id === valores.organizacion_id)
          .map((r) => String(r.id)),
      );
      if (previo?.[c.nombre]) salida[c.nombre].add(String(previo[c.nombre]));
    }
    return salida;
  }

  return {
    modelo,
    /**
     * Lista lo que el usuario puede ver. Sin `organizacion_id`, todas (solo si ve Global).
     * @param {Usuario} u
     * @param {{ organizacion_id?: string, incluirBajas?: boolean }} [filtro]
     */
    async listar(u, filtro = {}) {
      if (modelo.deOrganizacion && !filtro.organizacion_id && !puede(u, 'verGlobal')) {
        throw new ErrorPermiso('Solo el superadmin ve todas las organizaciones.');
      }
      if (filtro.organizacion_id) exigir(u, 'ver', filtro.organizacion_id);
      if (!puede(u, 'ver', { grupo: null })) throw new ErrorPermiso('No tenés acceso.');
      const todos = await almacen.listar(col, filtro);
      // Un Admin u Operario nunca recibe datos de otra organización (CC03-A).
      return puede(u, 'verGlobal') ? todos : todos.filter((r) => permite(u, 'ver', orgDe(r)));
    },

    /** @param {Usuario} u @param {string} id @returns {Promise<Registro | undefined>} */
    async obtener(u, id) {
      const r = await almacen.obtener(col, id);
      if (!r) return undefined;
      return permite(u, 'ver', orgDe(r)) ? r : undefined;
    },

    /**
     * Crea o edita. Lanza ErrorValidacion con un mensaje por campo.
     * @param {Usuario} u
     * @param {Registro} valores Incluye `id` y `revision` al editar, y `organizacion_id`.
     * @param {{ camposSecretos?: string[], extras?: Parameters<typeof guardarConHistorial>[3]['extras'] }} [opciones]
     *   Para entidades con secreto (Credenciales): qué campos van al historial solo como
     *   «cambió» y qué más se escribe en la misma transacción.
     * @returns {Promise<Registro>}
     */
    async guardar(u, valores, opciones = {}) {
      const org = modelo.deOrganizacion ? (valores.organizacion_id ?? null) : null;
      if (modelo.deOrganizacion && !org) {
        throw new ErrorValidacion({ organizacion_id: 'Elegí la organización.' });
      }
      exigir(u, 'cargar', org);
      const previo = valores.id ? await almacen.obtener(col, String(valores.id)) : undefined;
      if (previo && modelo.deOrganizacion && previo.organizacion_id !== org) {
        throw new ErrorPermiso('No se puede mover un dato a otra organización.');
      }
      // La baja y la reactivación tienen su propio permiso: guardar nunca las cambia.
      if (previo?.baja) throw new ErrorPermiso('Está dado de baja: reactivalo para editarlo.');
      const limpios = { ...normalizar(modelo, valores), baja: null };
      const errores = validar(modelo, limpios, {
        referenciasValidas: await referenciasValidas(limpios, previo),
      });
      if (Object.keys(errores).length) throw new ErrorValidacion(errores);
      const { actual } = await guardarConHistorial(almacen, col, limpios, {
        por: u.id,
        ...opciones,
      });
      return actual;
    },

    /**
     * Baja lógica con motivo (RF-LIC-012). El Operario no puede (RL04-B).
     * @param {Usuario} u
     * @param {string} id
     * @param {{ motivo?: string, en: string }} op
     */
    async darDeBaja(u, id, { motivo, en }) {
      const r = await almacen.obtener(col, id);
      if (!r) throw new Error('No existe.');
      exigir(u, 'darBaja', orgDe(r));
      return darDeBaja(almacen, col, id, { por: u.id, motivo, en });
    },

    /**
     * Reactiva lo dado de baja (BC22-A): Superadmin y Admin. Queda en el historial.
     * @param {Usuario} u
     * @param {string} id
     */
    async reactivar(u, id) {
      const r = await almacen.obtener(col, id);
      if (!r) throw new Error('No existe.');
      exigir(u, 'reactivar', orgDe(r));
      return reactivar(almacen, col, id, { por: u.id });
    },

    /**
     * Eliminación DEFINITIVA (RN-2, BC22-A): solo Superadmin, con la confirmación de la pantalla.
     * Borra el dato y deja en el historial quién, cuándo y qué se eliminó (no se recupera).
     * @param {Usuario} u
     * @param {string} id
     * @param {{ confirmado: boolean, resumen: string, borrarTambien?: { col: Coleccion, id: string }[] }} op
     *   `resumen`: cómo se llamaba (p. ej. el producto). `borrarTambien`: lo que se borra en la
     *   misma transacción (el secreto de una credencial).
     */
    async eliminar(u, id, { confirmado, resumen, borrarTambien }) {
      const r = await almacen.obtener(col, id);
      if (!r) throw new Error('No existe.');
      exigir(u, 'eliminar', orgDe(r));
      if (!confirmado) throw new Error('Falta confirmar la eliminación.');
      return eliminarConRegistro(almacen, col, id, { por: u.id, resumen, borrarTambien });
    },

    /** @param {Usuario} u @param {string} id */
    async historial(u, id) {
      const r = await this.obtener(u, id);
      return r ? leerHistorial(almacen, col, id) : [];
    },
  };
}

/** @typedef {ReturnType<typeof crearRepoEntidad>} RepoEntidad */

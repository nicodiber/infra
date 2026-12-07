// @ts-check
/**
 * Repositorio genérico de una entidad descripta por su modelo de campos (AT05-A). Es la puerta
 * a los datos de los `*.repo.js` de cada módulo (CX04-A): normaliza, valida, controla permisos
 * y organización (RF-LIC-017), guarda con historial y da de baja (lógica, RS28-A).
 * Las vistas preguntan `puede(...)` para mostrar u ocultar; el repo lo vuelve a controlar.
 */
import { normalizar, validar } from '../core/validacion.js';
import { guardarConHistorial, darDeBaja, leerHistorial } from '../core/historial.js';
import { puede } from '../core/permisos.js';

/** @typedef {import('./almacen.js').Almacen} Almacen */
/** @typedef {import('./almacen.js').Coleccion} Coleccion */
/** @typedef {import('./almacen.js').Registro} Registro */
/** @typedef {import('../core/campos.js').ModeloEntidad} ModeloEntidad */
/** @typedef {import('../core/permisos.js').UsuarioPermisos} Usuario */
/** @typedef {import('../core/permisos.js').Grupo} Grupo */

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
   * Ids válidos para cada campo de referencia: existen, no están de baja y son de la misma
   * organización cuando el destino es de una organización.
   * @param {Registro} valores
   */
  async function referenciasValidas(valores) {
    /** @type {Record<string, Set<string>>} */
    const salida = {};
    for (const c of modelo.campos.filter((x) => x.tipo === 'referencia' && x.referencia)) {
      const destino = await almacen.listar(/** @type {Coleccion} */ (c.referencia));
      salida[c.nombre] = new Set(
        destino
          .filter((r) => !r.organizacion_id || r.organizacion_id === valores.organizacion_id)
          .map((r) => String(r.id)),
      );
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
      return almacen.listar(col, filtro);
    },

    /** @param {Usuario} u @param {string} id @returns {Promise<Registro | undefined>} */
    async obtener(u, id) {
      const r = await almacen.obtener(col, id);
      if (!r) return undefined;
      return permite(u, 'ver', modelo.deOrganizacion ? (r.organizacion_id ?? null) : null)
        ? r
        : undefined;
    },

    /**
     * Crea o edita. Lanza ErrorValidacion con un mensaje por campo.
     * @param {Usuario} u
     * @param {Registro} valores Incluye `id` y `revision` al editar, y `organizacion_id`.
     * @returns {Promise<Registro>}
     */
    async guardar(u, valores) {
      const org = modelo.deOrganizacion ? (valores.organizacion_id ?? null) : null;
      if (modelo.deOrganizacion && !org) {
        throw new ErrorValidacion({ organizacion_id: 'Elegí la organización.' });
      }
      exigir(u, 'cargar', org);
      if (valores.id) {
        const previo = await almacen.obtener(col, String(valores.id));
        if (previo && modelo.deOrganizacion && previo.organizacion_id !== org) {
          throw new ErrorPermiso('No se puede mover un dato a otra organización.');
        }
      }
      const limpios = normalizar(modelo, valores);
      const errores = validar(modelo, limpios, {
        referenciasValidas: await referenciasValidas(limpios),
      });
      if (Object.keys(errores).length) throw new ErrorValidacion(errores);
      const { actual } = await guardarConHistorial(almacen, col, limpios, { por: u.id });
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
      exigir(u, 'darBaja', modelo.deOrganizacion ? (r.organizacion_id ?? null) : null);
      return darDeBaja(almacen, col, id, { por: u.id, motivo, en });
    },

    /** @param {Usuario} u @param {string} id */
    async historial(u, id) {
      const r = await this.obtener(u, id);
      return r ? leerHistorial(almacen, col, id) : [];
    },
  };
}

/** @typedef {ReturnType<typeof crearRepoEntidad>} RepoEntidad */

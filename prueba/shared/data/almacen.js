// @ts-check
/**
 * almacen.js — ÚNICO adaptador de datos (ADR-005, CX04-A, CX06-A).
 *
 * Los `*.repo.js` usan solo esto; las vistas nunca tocan indexedDB, localStorage ni fetch.
 * Por dentro tiene un «motor» intercambiable:
 *  - `motorIndexedDB()` en Pages (hoy),
 *  - `motorMemoria()` para las pruebas con node:test,
 *  - un futuro `motorApi()` contra el servidor, con la misma interfaz `Motor`.
 *
 * Al guardar completa los campos comunes (CC01-A): id, creado_en/por, actualizado_en/por y
 * revision. `actualizado_en` (ISO 8601) se pone en CADA guardado: sirve para la sincronización
 * futura del uso sin conexión (XM35, ADR-014).
 */

/** Colecciones (tablas). Sumar una acá obliga a subir VERSION_ESQUEMA. */
export const COLECCIONES = /** @type {const} */ ([
  'organizaciones',
  'licencias',
  'proveedores',
  'ajustes',
  'usuarios',
  'plantillas',
  'historial',
  'meta',
]);
export const VERSION_ESQUEMA = 1;
// No usar 'infradoc': es la base de la v0.10, que vive en el mismo sitio (/infra/v0.10/) con otra
// versión de esquema; compartirla rompería las dos.
const NOMBRE_BASE = 'infradoc-app';

/** @typedef {typeof COLECCIONES[number]} Coleccion */

/**
 * Campos comunes de toda entidad (CC01-A). `baja` es null o el detalle de la baja lógica.
 * @typedef {object} CamposComunes
 * @property {string} id UUID
 * @property {string} creado_en ISO 8601
 * @property {string} creado_por id de usuario
 * @property {string} actualizado_en ISO 8601; cambia en cada guardado (XM35)
 * @property {string} actualizado_por
 * @property {number} revision Sube 1 con cada cambio (IM02-A)
 * @property {{ en: string, por: string, motivo?: string } | null} [baja]
 * @property {string | null} [verificado_en]
 * @property {string | null} [verificado_por]
 * @property {string} [organizacion_id] Todo lo de un cliente lo lleva (CC03-A)
 */

/** @typedef {Record<string, any> & { id?: string }} Registro */

/**
 * Interfaz que cumple cada motor. Todo es asíncrono, para que cambiar a la API no toque nada.
 * @typedef {object} Motor
 * @property {(col: string) => Promise<Registro[]>} leerTodos
 * @property {(col: string, id: string) => Promise<Registro | undefined>} leer
 * @property {(col: string, registro: Registro) => Promise<void>} escribir
 * @property {(col: string, id: string) => Promise<void>} borrar
 */

/** Error cuando alguien guardó una versión más nueva del mismo registro. */
export class ErrorConflicto extends Error {
  /** @param {string} col @param {string} id @param {number} esperada @param {number} actual */
  constructor(col, id, esperada, actual) {
    super(
      `El registro ${col}/${id} cambió mientras lo editabas (revisión ${actual}, no ${esperada}).`,
    );
    this.name = 'ErrorConflicto';
    this.revisionActual = actual;
  }
}

/**
 * Crea el almacén sobre un motor.
 * @param {{ motor: Motor, reloj?: () => Date, nuevoId?: () => string }} config
 *   `reloj` y `nuevoId` se inyectan en las pruebas para tener resultados fijos.
 */
export function crearAlmacen({
  motor,
  reloj = () => new Date(),
  nuevoId = () => crypto.randomUUID(),
}) {
  const ahora = () => reloj().toISOString();

  return {
    /**
     * Lista una colección. Por defecto oculta las dadas de baja.
     * @param {Coleccion} col
     * @param {{ organizacion_id?: string, incluirBajas?: boolean }} [filtro]
     * @returns {Promise<Registro[]>}
     */
    async listar(col, filtro = {}) {
      const todos = await motor.leerTodos(col);
      return todos.filter(
        (r) =>
          (filtro.incluirBajas || !r.baja) &&
          (filtro.organizacion_id === undefined || r.organizacion_id === filtro.organizacion_id),
      );
    },

    /**
     * @param {Coleccion} col
     * @param {string} id
     * @returns {Promise<Registro | undefined>}
     */
    obtener(col, id) {
      return motor.leer(col, id);
    },

    /**
     * Crea o actualiza. Si el registro trae `revision`, debe coincidir con la guardada
     * (si no, ErrorConflicto: otra persona lo cambió antes).
     * @param {Coleccion} col
     * @param {Registro} registro
     * @param {{ por: string }} quien id del usuario que guarda
     * @returns {Promise<{ anterior: Registro | undefined, actual: Registro }>}
     */
    async guardar(col, registro, quien) {
      const anterior = registro.id ? await motor.leer(col, registro.id) : undefined;
      if (anterior && registro.revision !== undefined && registro.revision !== anterior.revision) {
        throw new ErrorConflicto(col, anterior.id ?? '', registro.revision, anterior.revision);
      }
      const momento = ahora();
      const actual = {
        ...registro,
        id: anterior?.id ?? registro.id ?? nuevoId(),
        creado_en: anterior?.creado_en ?? momento,
        creado_por: anterior?.creado_por ?? quien.por,
        actualizado_en: momento,
        actualizado_por: quien.por,
        revision: (anterior?.revision ?? 0) + 1,
        baja: registro.baja ?? null,
      };
      await motor.escribir(col, actual);
      return { anterior, actual };
    },

    /**
     * Agrega un registro inmutable (historial, registro de accesos): sin revisión ni edición.
     * @param {Coleccion} col
     * @param {Registro} registro
     * @returns {Promise<Registro>}
     */
    async agregar(col, registro) {
      const actual = {
        ...registro,
        id: registro.id ?? nuevoId(),
        creado_en: registro.creado_en ?? ahora(),
      };
      await motor.escribir(col, actual);
      return actual;
    },

    /**
     * Escribe tal cual, sin tocar campos comunes. Solo para migraciones e importación.
     * @param {Coleccion} col
     * @param {Registro} registro
     */
    escribirCrudo(col, registro) {
      return motor.escribir(col, registro);
    },

    /**
     * Eliminación DEFINITIVA (solo superadmin, RL05-A; el permiso se controla antes).
     * Para dar de baja usar `guardar` con `baja`.
     * @param {Coleccion} col
     * @param {string} id
     */
    eliminar(col, id) {
      return motor.borrar(col, id);
    },
  };
}

/** @typedef {ReturnType<typeof crearAlmacen>} Almacen */

/**
 * Motor en memoria (pruebas y demos sin persistencia). Copia los objetos para que nadie
 * modifique lo guardado por referencia.
 * @returns {Motor}
 */
export function motorMemoria() {
  /** @type {Map<string, Map<string, Registro>>} */
  const datos = new Map();
  const tabla = (/** @type {string} */ col) => {
    if (!datos.has(col)) datos.set(col, new Map());
    return /** @type {Map<string, Registro>} */ (datos.get(col));
  };
  return {
    async leerTodos(col) {
      return [...tabla(col).values()].map((r) => structuredClone(r));
    },
    async leer(col, id) {
      const r = tabla(col).get(id);
      return r ? structuredClone(r) : undefined;
    },
    async escribir(col, registro) {
      tabla(col).set(String(registro.id), structuredClone(registro));
    },
    async borrar(col, id) {
      tabla(col).delete(id);
    },
  };
}

/**
 * Motor IndexedDB (el navegador). Una object store por colección, con clave `id`.
 * @param {string} [nombreBase]
 * @returns {Motor}
 */
export function motorIndexedDB(nombreBase = NOMBRE_BASE) {
  /** @type {Promise<IDBDatabase> | null} */
  let abierta = null;
  const abrir = () => {
    abierta ??= new Promise((resolver, rechazar) => {
      const pedido = indexedDB.open(nombreBase, VERSION_ESQUEMA);
      pedido.onupgradeneeded = () => {
        const db = pedido.result;
        for (const col of COLECCIONES) {
          if (!db.objectStoreNames.contains(col)) db.createObjectStore(col, { keyPath: 'id' });
        }
      };
      pedido.onsuccess = () => resolver(pedido.result);
      pedido.onerror = () => rechazar(pedido.error);
    });
    return abierta;
  };
  /**
   * @template T
   * @param {string} col
   * @param {IDBTransactionMode} modo
   * @param {(store: IDBObjectStore) => IDBRequest<T>} accion
   * @returns {Promise<T>}
   */
  const operar = async (col, modo, accion) => {
    const db = await abrir();
    return new Promise((resolver, rechazar) => {
      const pedido = accion(db.transaction(col, modo).objectStore(col));
      pedido.onsuccess = () => resolver(pedido.result);
      pedido.onerror = () => rechazar(pedido.error);
    });
  };
  return {
    leerTodos: (col) => operar(col, 'readonly', (s) => s.getAll()),
    leer: (col, id) => operar(col, 'readonly', (s) => s.get(id)),
    escribir: async (col, registro) => {
      await operar(col, 'readwrite', (s) => s.put(registro));
    },
    borrar: async (col, id) => {
      await operar(col, 'readwrite', (s) => s.delete(id));
    },
  };
}

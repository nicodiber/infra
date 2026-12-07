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
  'solicitudes',
  'dominios',
  'credenciales',
  'secretos',
  'accesos',
  'historial',
  'meta',
]);
export const VERSION_ESQUEMA = 3; // 2: solicitudes (tanda 1.1, parte B); 3: dominios, credenciales, secretos y accesos (tanda 1.2)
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
 * @property {(col: string, id: string | undefined, construir: Construir) => Promise<Escritura | null>} actualizar
 *   Lee, decide y escribe en UNA transacción (atómico): lee el registro `id` de `col`, llama a
 *   `construir(anterior)` (síncrona; si lanza, no se escribe nada) y escribe lo que devuelve. Si
 *   devuelve null, no escribe. Así la revisión se controla y el historial se guarda junto con el
 *   dato: o se guardan los dos o ninguno.
 */

/**
 * @typedef {{ col: string, registro: Registro }} Escritura1
 * @typedef {{ principal: Registro, extras: Escritura1[], borrar?: true,
 *   borrarTambien?: { col: string, id: string }[] }} Escritura
 *   `borrar`: en vez de escribir `principal`, lo borra (eliminación definitiva con registro).
 *   `borrarTambien`: otros registros que se borran en la MISMA transacción (p. ej. el secreto).
 * @typedef {(anterior: Registro | undefined) => Escritura | null} Construir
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
     * (si no, ErrorConflicto: otra persona lo cambió antes). Lectura, control y escritura van en
     * una sola transacción (atómico).
     * `junto(anterior, actual)` devuelve registros inmutables para guardar en la MISMA
     * transacción (p. ej. la entrada de historial), o null si no hay que guardar nada (no cambió).
     * @param {Coleccion} col
     * @param {Registro} registro
     * @param {{ por: string }} quien id del usuario que guarda
     * @param {{ junto?: (anterior: Registro | undefined, actual: Registro) => Escritura1[] | null }} [opciones]
     * @returns {Promise<{ anterior: Registro | undefined, actual: Registro, extras: Registro[] }>}
     */
    async guardar(col, registro, quien, { junto } = {}) {
      const momento = ahora();
      /** @type {Registro | undefined} */
      let previo;
      /** @type {Registro | undefined} */
      let sinCambios;
      const escrito = await motor.actualizar(col, registro.id, (anterior) => {
        previo = anterior;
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
        const extras = junto ? junto(anterior, actual) : [];
        if (extras === null) {
          sinCambios = anterior;
          return null;
        }
        if (
          anterior &&
          registro.revision !== undefined &&
          registro.revision !== anterior.revision
        ) {
          throw new ErrorConflicto(col, anterior.id ?? '', registro.revision, anterior.revision);
        }
        return {
          principal: actual,
          extras: extras.map((e) => ({
            col: e.col,
            registro: {
              ...e.registro,
              id: e.registro.id ?? nuevoId(),
              creado_en: e.registro.creado_en ?? momento,
            },
          })),
        };
      });
      if (!escrito)
        return { anterior: previo, actual: /** @type {Registro} */ (sinCambios), extras: [] };
      return {
        anterior: previo,
        actual: escrito.principal,
        extras: escrito.extras.map((e) => e.registro),
      };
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
     * Eliminación DEFINITIVA con registro, atómica: borra `id` y guarda lo que devuelve
     * `registrar(anterior)` en la misma transacción. El permiso se controla antes (RN-2).
     * @param {Coleccion} col
     * @param {string} id
     * @param {(anterior: Registro) => Escritura1} registrar
     * @param {{ col: Coleccion, id: string }[]} [borrarTambien] Otros registros que se borran
     *   en la misma transacción (el secreto de una credencial, D-014).
     * @returns {Promise<Registro>} El registro guardado (p. ej. la entrada de historial).
     */
    async eliminarCon(col, id, registrar, borrarTambien = []) {
      const momento = ahora();
      const res = await motor.actualizar(col, id, (anterior) => {
        if (!anterior) throw new Error(`No existe ${col}/${id}.`);
        const e = registrar(anterior);
        return {
          principal: anterior,
          borrar: true,
          borrarTambien,
          extras: [{ col: e.col, registro: { ...e.registro, id: nuevoId(), creado_en: momento } }],
        };
      });
      return /** @type {Escritura} */ (res).extras[0].registro;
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
    async actualizar(col, id, construir) {
      // Síncrono entre la lectura y la escritura: nadie se mete en el medio.
      const previo = id ? tabla(col).get(id) : undefined;
      const res = construir(previo ? structuredClone(previo) : undefined);
      if (!res) return null;
      if (res.borrar) tabla(col).delete(String(res.principal.id));
      else tabla(col).set(String(res.principal.id), structuredClone(res.principal));
      for (const e of res.extras)
        tabla(e.col).set(String(e.registro.id), structuredClone(e.registro));
      for (const b of res.borrarTambien ?? []) tabla(b.col).delete(b.id);
      return structuredClone(res);
    },
  };
}

/**
 * Motor IndexedDB (el navegador). Una object store por colección, con clave `id`.
 * Las escrituras se dan por hechas recién cuando la transacción termina (`oncomplete`): una
 * transacción puede abortar al confirmar (cuota llena, error de disco) aunque el pedido haya
 * salido bien.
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
      pedido.onsuccess = () => {
        const db = pedido.result;
        // Otra pestaña con un esquema nuevo: cerrar para no bloquearla y reabrir después.
        db.onversionchange = () => {
          db.close();
          abierta = null;
        };
        resolver(db);
      };
      pedido.onerror = () => rechazar(pedido.error);
      pedido.onblocked = () =>
        rechazar(new Error('Cerrá las otras pestañas de Infradoc y volvé a cargar la página.'));
    });
    // Si falla al abrir, el próximo intento vuelve a probar (no queda la promesa rechazada).
    abierta.catch(() => {
      abierta = null;
    });
    return abierta;
  };
  /**
   * @param {IDBTransaction} tx
   * @returns {Promise<void>}
   */
  const terminada = (tx) =>
    new Promise((resolver, rechazar) => {
      tx.oncomplete = () => resolver();
      tx.onabort = () => rechazar(tx.error ?? new Error('No se pudo guardar.'));
      tx.onerror = () => rechazar(tx.error ?? new Error('No se pudo guardar.'));
    });
  /**
   * @template T
   * @param {string} col
   * @param {(store: IDBObjectStore) => IDBRequest<T>} accion
   * @returns {Promise<T>}
   */
  const leerCon = async (col, accion) => {
    const db = await abrir();
    return new Promise((resolver, rechazar) => {
      const pedido = accion(db.transaction(col, 'readonly').objectStore(col));
      pedido.onsuccess = () => resolver(pedido.result);
      pedido.onerror = () => rechazar(pedido.error);
    });
  };
  /** @param {string} col @param {(store: IDBObjectStore) => void} accion */
  const escribirCon = async (col, accion) => {
    const db = await abrir();
    const tx = db.transaction(col, 'readwrite');
    const fin = terminada(tx);
    accion(tx.objectStore(col));
    await fin;
  };
  return {
    leerTodos: (col) => leerCon(col, (s) => s.getAll()),
    leer: (col, id) => leerCon(col, (s) => s.get(id)),
    escribir: (col, registro) => escribirCon(col, (s) => s.put(registro)),
    borrar: (col, id) => escribirCon(col, (s) => s.delete(id)),
    async actualizar(col, id, construir) {
      const db = await abrir();
      // Se abre sobre todas las colecciones: los extras (historial) se conocen recién al construir.
      const tx = db.transaction([...COLECCIONES], 'readwrite');
      const fin = terminada(tx);
      /** @type {Escritura | null} */
      let res = null;
      /** @type {unknown} */
      let fallo = null;
      const seguir = (/** @type {Registro | undefined} */ previo) => {
        try {
          res = construir(previo);
        } catch (e) {
          fallo = e;
          tx.abort();
          return;
        }
        if (!res) return;
        if (res.borrar) tx.objectStore(col).delete(String(res.principal.id));
        else tx.objectStore(col).put(res.principal);
        for (const e of res.extras) tx.objectStore(e.col).put(e.registro);
        for (const b of res.borrarTambien ?? []) tx.objectStore(b.col).delete(b.id);
      };
      if (id) {
        const pedido = tx.objectStore(col).get(id);
        pedido.onsuccess = () => seguir(pedido.result);
      } else {
        seguir(undefined);
      }
      try {
        await fin;
      } catch (e) {
        throw fallo ?? e;
      }
      if (fallo) throw fallo;
      return res;
    },
  };
}

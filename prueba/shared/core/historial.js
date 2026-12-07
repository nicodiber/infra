// @ts-check
/**
 * Historial: un único valor vigente visible; lo anterior va al historial (D-018, SI01-A).
 * Cada guardado sube `revision` (lo hace el almacén) y deja una entrada inmutable con quién,
 * cuándo y qué cambió. De un campo secreto solo se registra que «cambió», nunca el valor.
 */

/** @typedef {import('../data/almacen.js').Almacen} Almacen */
/** @typedef {import('../data/almacen.js').Coleccion} Coleccion */
/** @typedef {import('../data/almacen.js').Registro} Registro */

/** Campos comunes: no se listan como «cambios» (los cambia el sistema). */
export const CAMPOS_DEL_SISTEMA = new Set([
  'id',
  'creado_en',
  'creado_por',
  'actualizado_en',
  'actualizado_por',
  'revision',
]);

/**
 * @typedef {{ campo: string, anterior?: unknown, nuevo?: unknown, secreto?: true }} Cambio
 * @typedef {object} EntradaHistorial
 * @property {string} id
 * @property {string} entidad Colección.
 * @property {string} entidad_id
 * @property {string | null} organizacion_id Para no mostrar historial de otra organización (CC03-A).
 * @property {number} revision La revisión que dejó este cambio.
 * @property {'alta' | 'cambio' | 'baja' | 'reactivacion'} accion
 * @property {Cambio[]} cambios
 * @property {string} creado_por
 * @property {string} creado_en
 */

/**
 * Diferencias campo a campo entre dos versiones.
 * @param {Registro | undefined} anterior
 * @param {Registro} actual
 * @param {{ camposSecretos?: string[] }} [opciones]
 * @returns {Cambio[]}
 */
export function diferencias(anterior, actual, { camposSecretos = [] } = {}) {
  const secretos = new Set(camposSecretos);
  const campos = new Set([...Object.keys(anterior ?? {}), ...Object.keys(actual)]);
  /** @type {Cambio[]} */
  const cambios = [];
  for (const campo of [...campos].sort()) {
    if (CAMPOS_DEL_SISTEMA.has(campo)) continue;
    const a = anterior?.[campo] ?? null;
    const n = actual[campo] ?? null;
    if (JSON.stringify(a) === JSON.stringify(n)) continue;
    cambios.push(secretos.has(campo) ? { campo, secreto: true } : { campo, anterior: a, nuevo: n });
  }
  return cambios;
}

/**
 * @param {Registro | undefined} anterior
 * @param {Registro} actual
 * @returns {EntradaHistorial['accion']}
 */
function accionDe(anterior, actual) {
  if (!anterior) return 'alta';
  if (!anterior.baja && actual.baja) return 'baja';
  if (anterior.baja && !actual.baja) return 'reactivacion';
  return 'cambio';
}

/**
 * Guarda y deja la entrada de historial. Si no cambió nada, no guarda (no sube la revisión).
 * @param {Almacen} almacen
 * @param {Coleccion} col
 * @param {Registro} registro
 * @param {{ por: string, camposSecretos?: string[] }} opciones
 * @returns {Promise<{ actual: Registro, entrada: EntradaHistorial | null }>}
 */
export async function guardarConHistorial(almacen, col, registro, { por, camposSecretos = [] }) {
  const previo = registro.id ? await almacen.obtener(col, registro.id) : undefined;
  if (previo && diferencias(previo, registro, { camposSecretos }).length === 0) {
    return { actual: previo, entrada: null };
  }
  const { anterior, actual } = await almacen.guardar(col, registro, { por });
  const entrada = /** @type {EntradaHistorial} */ (
    await almacen.agregar('historial', {
      entidad: col,
      entidad_id: actual.id,
      organizacion_id: actual.organizacion_id ?? null,
      revision: actual.revision,
      accion: accionDe(anterior, actual),
      cambios: diferencias(anterior, actual, { camposSecretos }),
      creado_por: por,
      creado_en: actual.actualizado_en,
    })
  );
  return { actual, entrada };
}

/**
 * Baja lógica (RS28-A): no borra; queda en el historial. El permiso se controla antes.
 * @param {Almacen} almacen
 * @param {Coleccion} col
 * @param {string} id
 * @param {{ por: string, motivo?: string, en: string }} opciones
 */
export async function darDeBaja(almacen, col, id, { por, motivo, en }) {
  const registro = await almacen.obtener(col, id);
  if (!registro) throw new Error(`No existe ${col}/${id}.`);
  return guardarConHistorial(
    almacen,
    col,
    { ...registro, baja: { en, por, ...(motivo ? { motivo } : {}) } },
    { por },
  );
}

/**
 * Historial de una entidad, del más nuevo al más viejo.
 * @param {Almacen} almacen
 * @param {Coleccion} col
 * @param {string} id
 * @returns {Promise<EntradaHistorial[]>}
 */
export async function leerHistorial(almacen, col, id) {
  const todas = /** @type {EntradaHistorial[]} */ (
    /** @type {unknown} */ (await almacen.listar('historial'))
  );
  return todas
    .filter((e) => e.entidad === col && e.entidad_id === id)
    .sort((a, b) => b.revision - a.revision);
}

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
 * @property {'alta' | 'cambio' | 'baja' | 'reactivacion' | 'eliminacion'} accion
 * @property {string} [resumen] Solo en `eliminacion`: qué era lo eliminado.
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
 * @param {{ por: string, camposSecretos?: string[],
 *   extras?: (anterior: Registro | undefined, nuevo: Registro) => { col: Coleccion, registro: Registro }[] }} opciones
 *   `extras`: más registros para la MISMA transacción (p. ej. el secreto de una credencial, que
 *   vive aparte, D-014). Solo se escriben si el dato cambió.
 * @returns {Promise<{ actual: Registro, entrada: EntradaHistorial | null }>}
 */
export async function guardarConHistorial(
  almacen,
  col,
  registro,
  { por, camposSecretos = [], extras: masEscrituras },
) {
  // El dato y su entrada de historial se guardan en la misma transacción (D-018): o los dos o
  // ninguno. La comparación con lo guardado también se hace adentro, sobre lo último.
  const { actual, extras } = await almacen.guardar(
    col,
    registro,
    { por },
    {
      junto: (anterior, nuevo) => {
        const cambios = diferencias(anterior, nuevo, { camposSecretos });
        if (anterior && cambios.length === 0) return null;
        return [
          {
            col: 'historial',
            registro: {
              entidad: col,
              entidad_id: nuevo.id,
              organizacion_id: nuevo.organizacion_id ?? null,
              revision: nuevo.revision,
              accion: accionDe(anterior, nuevo),
              cambios,
              creado_por: por,
              creado_en: nuevo.actualizado_en,
            },
          },
          ...(masEscrituras ? masEscrituras(anterior, nuevo) : []),
        ];
      },
    },
  );
  const entrada = /** @type {EntradaHistorial | null} */ (extras[0] ?? null);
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
  // Una baja no pisa otra: se conserva la fecha, el autor y el motivo originales.
  if (registro.baja) throw new Error('Ya está dada de baja.');
  return guardarConHistorial(
    almacen,
    col,
    { ...registro, baja: { en, por, ...(motivo ? { motivo } : {}) } },
    { por },
  );
}

/**
 * Reactiva lo dado de baja (BC22-A). El permiso se controla antes. Queda como «reactivacion».
 * @param {Almacen} almacen
 * @param {Coleccion} col
 * @param {string} id
 * @param {{ por: string }} opciones
 */
export async function reactivar(almacen, col, id, { por }) {
  const registro = await almacen.obtener(col, id);
  if (!registro) throw new Error(`No existe ${col}/${id}.`);
  if (!registro.baja) throw new Error('No está dado de baja.');
  return guardarConHistorial(almacen, col, { ...registro, baja: null }, { por });
}

/**
 * Eliminación definitiva (RN-2): borra el dato y, en la misma transacción, deja una entrada
 * «eliminacion» en el historial con quién, cuándo y un resumen. El permiso se controla antes.
 * @param {Almacen} almacen
 * @param {Coleccion} col
 * @param {string} id
 * @param {{ por: string, resumen: string, borrarTambien?: { col: Coleccion, id: string }[] }} opciones
 *   `borrarTambien`: otros registros que se borran en la misma transacción.
 * @returns {Promise<EntradaHistorial>}
 */
export async function eliminarConRegistro(almacen, col, id, { por, resumen, borrarTambien }) {
  const entrada = await almacen.eliminarCon(
    col,
    id,
    (anterior) => ({
      col: 'historial',
      registro: {
        entidad: col,
        entidad_id: id,
        organizacion_id: anterior.organizacion_id ?? null,
        revision: (anterior.revision ?? 0) + 1,
        accion: 'eliminacion',
        cambios: [],
        resumen,
        creado_por: por,
      },
    }),
    borrarTambien,
  );
  return /** @type {EntradaHistorial} */ (entrada);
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

// @ts-check
/**
 * Validación generada desde el modelo de campos (AT05-A). Pura: no toca datos ni pantalla.
 * Primero `normalizar` (recorta texto, convierte números, vacía lo que no aplica) y después
 * `validar`, que devuelve un mensaje por campo con error, listo para mostrar junto al campo.
 */
import { aplica, esObligatorio } from './campos.js';
import { esFechaISO } from '../utils/fechas.js';

/** @typedef {import('./campos.js').ModeloEntidad} ModeloEntidad */
/** @typedef {import('./campos.js').Valores} Valores */

/**
 * @param {ModeloEntidad} modelo
 * @param {Valores} valores Lo que viene del formulario (texto) o de una importación.
 * @returns {Valores} Copia con los campos del modelo normalizados; el resto se conserva.
 */
export function normalizar(modelo, valores) {
  const r = { ...valores };
  for (const c of modelo.campos) {
    let v = r[c.nombre];
    if (typeof v === 'string') v = v.trim();
    if (v === '' || v === undefined) v = null;
    if (c.tipo === 'entero' && v !== null && typeof v === 'string' && /^-?\d+$/.test(v)) {
      v = Number(v);
    }
    if (c.tipo === 'siNo') v = v === true || v === 'true' || v === 'si';
    r[c.nombre] = v;
  }
  // «Aplica» se evalúa con los valores ya normalizados (p. ej. el tipo elegido).
  for (const c of modelo.campos) {
    if (!aplica(c, r)) r[c.nombre] = c.tipo === 'siNo' ? false : null;
  }
  return r;
}

/**
 * @param {ModeloEntidad} modelo
 * @param {Valores} valores Ya normalizados.
 * @param {{ referenciasValidas?: Record<string, Set<string>> }} [ctx] Ids que se pueden
 *   elegir en cada campo de referencia (existen y no están de baja).
 * @returns {Record<string, string>} campo → mensaje. Vacío si todo está bien.
 */
export function validar(modelo, valores, ctx = {}) {
  /** @type {Record<string, string>} */
  const errores = {};
  for (const c of modelo.campos) {
    const v = valores[c.nombre];
    const vacio = v === null || v === undefined || v === '';
    if (vacio) {
      if (esObligatorio(c, valores)) errores[c.nombre] = `Completá «${c.etiqueta}».`;
      continue;
    }
    if (!aplica(c, valores) && c.tipo !== 'siNo') {
      errores[c.nombre] = `«${c.etiqueta}» tiene que quedar vacío en este caso.`;
      continue;
    }
    const error = errorDeTipo(c, v, ctx);
    if (error) errores[c.nombre] = error;
  }
  return errores;
}

/**
 * @param {import('./campos.js').DefCampo} c
 * @param {any} v
 * @param {{ referenciasValidas?: Record<string, Set<string>> }} ctx
 * @returns {string | null}
 */
function errorDeTipo(c, v, ctx) {
  switch (c.tipo) {
    case 'texto':
    case 'textoLargo': {
      const largo = String(v).length;
      if (c.min !== undefined && largo < c.min) return `Escribí al menos ${c.min} caracteres.`;
      if (c.max !== undefined && largo > c.max) return `Usá hasta ${c.max} caracteres.`;
      return null;
    }
    case 'entero':
      if (typeof v !== 'number' || !Number.isInteger(v)) return 'Escribí un número entero.';
      if (c.min !== undefined && v < c.min) return `Tiene que ser ${c.min} o más.`;
      if (c.max !== undefined && v > c.max) return `Tiene que ser ${c.max} o menos.`;
      return null;
    case 'fecha':
      return esFechaISO(v) ? null : 'Elegí una fecha válida.';
    case 'opcion':
      return c.opciones?.some((o) => o.valor === v) ? null : 'Elegí una de las opciones.';
    case 'referencia': {
      const validos = ctx.referenciasValidas?.[c.nombre];
      if (validos && !validos.has(String(v))) return 'Elegí un elemento que exista y esté activo.';
      return null;
    }
    default:
      return null;
  }
}

// @ts-check
/**
 * Modelo por campos (AT05-A): cada entidad describe sus campos UNA vez en
 * `features/<módulo>/model/*.campos.js`, y de ahí salen el formulario, la ficha, las columnas
 * del listado, la validación y `docs/db/ENTITIES.md`. Un campo nuevo se agrega solo ahí.
 * Este archivo tiene los tipos y las funciones puras para leer un modelo.
 */
import { formatearFecha } from '../utils/fechas.js';

/** @typedef {'texto' | 'textoLargo' | 'entero' | 'fecha' | 'opcion' | 'siNo' | 'referencia'} TipoCampo */
/** @typedef {Record<string, any>} Valores */

/**
 * @typedef {object} DefCampo
 * @property {string} nombre `entidad_atributo` (NO04-A); referencias sin prefijo (`proveedor_id`).
 * @property {string} etiqueta Texto en pantalla.
 * @property {TipoCampo} tipo
 * @property {string} descripcion Para ENTITIES.md.
 * @property {string} seccion Sección del formulario y bloque de la ficha.
 * @property {boolean | ((v: Valores) => boolean)} [obligatorio]
 * @property {(v: Valores) => boolean} [aplica] Si devuelve false, el campo no se muestra y se
 *   guarda vacío (p. ej. el vencimiento de una licencia perpetua).
 * @property {number} [min] Entero: valor mínimo. Texto: largo mínimo.
 * @property {number} [max] Entero: valor máximo. Texto: largo máximo.
 * @property {{ valor: string, texto: string }[]} [opciones] Para `opcion`.
 * @property {string} [referencia] Colección destino, para `referencia`.
 * @property {boolean} [listado] Va como columna del listado.
 * @property {boolean} [alPie] Bloque aparte al pie de la ficha (notas, RS78-A).
 * @property {boolean} [mono] Monoespaciada.
 * @property {string} [ayuda] Texto de ayuda del formulario.
 * @property {any} [porDefecto] Valor inicial al crear.
 * @property {boolean} [avisarContrasena] Texto libre: el formulario avisa si parece tener una
 *   contraseña (CR02-B). No bloquea el guardado.
 */

/**
 * @typedef {object} ModeloEntidad
 * @property {string} nombre Nombre en singular («Licencia»).
 * @property {string} coleccion Colección del almacén.
 * @property {string} descripcion Qué es, para ENTITIES.md y el listado vacío.
 * @property {boolean} deOrganizacion Lleva `organizacion_id` (CC03-A).
 * @property {string[]} secciones Orden de las secciones del formulario.
 * @property {DefCampo[]} campos
 */

/**
 * ¿El campo aplica con estos valores? (sin `aplica`, siempre).
 * @param {DefCampo} campo
 * @param {Valores} valores
 */
export function aplica(campo, valores) {
  return campo.aplica ? campo.aplica(valores) : true;
}

/**
 * ¿Es obligatorio con estos valores? Un campo que no aplica nunca es obligatorio.
 * @param {DefCampo} campo
 * @param {Valores} valores
 */
export function esObligatorio(campo, valores) {
  if (!aplica(campo, valores)) return false;
  return typeof campo.obligatorio === 'function'
    ? campo.obligatorio(valores)
    : Boolean(campo.obligatorio);
}

/**
 * Valores iniciales para un alta.
 * @param {ModeloEntidad} modelo
 * @returns {Valores}
 */
export function valoresIniciales(modelo) {
  /** @type {Valores} */
  const v = {};
  for (const c of modelo.campos) v[c.nombre] = c.porDefecto ?? null;
  return v;
}

/**
 * Texto para mostrar un valor (ficha, listado, historial). Las referencias se resuelven con
 * `nombres` (id → nombre visible).
 * @param {DefCampo} campo
 * @param {unknown} valor
 * @param {{ nombres?: Record<string, string> }} [ctx]
 * @returns {string}
 */
export function textoDeValor(campo, valor, ctx = {}) {
  if (valor === null || valor === undefined || valor === '') return '—';
  switch (campo.tipo) {
    case 'fecha':
      return formatearFecha(String(valor));
    case 'siNo':
      return valor ? 'Sí' : 'No';
    case 'opcion':
      return campo.opciones?.find((o) => o.valor === valor)?.texto ?? String(valor);
    case 'referencia':
      return ctx.nombres?.[String(valor)] ?? 'Elemento no disponible';
    default:
      return String(valor);
  }
}

/**
 * Campos de una sección que aplican a estos valores.
 * @param {ModeloEntidad} modelo
 * @param {string} seccion
 * @param {Valores} valores
 */
export function camposDeSeccion(modelo, seccion, valores) {
  return modelo.campos.filter((c) => c.seccion === seccion && aplica(c, valores));
}

/**
 * Busca un campo por nombre (para el historial y las columnas).
 * @param {ModeloEntidad} modelo
 * @param {string} nombre
 */
export function campo(modelo, nombre) {
  return modelo.campos.find((c) => c.nombre === nombre);
}

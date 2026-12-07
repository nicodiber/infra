// @ts-check
import { h } from '../../utils/h.js';

/**
 * @typedef {object} OpcionesCampo
 * @property {string} nombre Atributo `name` (el nombre del campo en el modelo, p. ej. `licencia_producto`).
 * @property {string} [id] Lo pone CampoConEtiqueta para enlazar la etiqueta.
 * @property {'text' | 'number' | 'date' | 'email' | 'url' | 'password' | 'search' | 'textarea'} [tipo]
 * @property {string | number} [valor]
 * @property {string} [placeholder]
 * @property {boolean} [obligatorio]
 * @property {boolean} [deshabilitado]
 * @property {boolean} [soloLectura]
 * @property {boolean} [invalido] Marca el borde de error y `aria-invalid`.
 * @property {boolean} [mono] Tipografía monoespaciada (IP, MAC, puertos, VLAN).
 * @property {string} [describidoPor] id del texto de ayuda o error (`aria-describedby`).
 * @property {(valor: string, evento: Event) => void} [alCambiar] Se llama en cada tecla (`input`).
 */

/**
 * Campo de texto (input o textarea).
 * @param {OpcionesCampo} opciones
 * @returns {HTMLInputElement | HTMLTextAreaElement}
 */
export function Campo(opciones) {
  const { tipo = 'text', alCambiar } = opciones;
  const atributos = {
    name: opciones.nombre,
    id: opciones.id ?? null,
    class: ['campo', opciones.mono && 'campo--mono', tipo === 'textarea' && 'campo--area'],
    placeholder: opciones.placeholder ?? null,
    required: opciones.obligatorio ?? false,
    disabled: opciones.deshabilitado ?? false,
    readonly: opciones.soloLectura ?? false,
    'aria-invalid': opciones.invalido ? 'true' : null,
    'aria-describedby': opciones.describidoPor ?? null,
    value: opciones.valor ?? null,
    onInput: alCambiar
      ? (/** @type {Event} */ e) =>
          alCambiar(/** @type {HTMLInputElement} */ (e.currentTarget).value, e)
      : null,
  };
  if (tipo === 'textarea') {
    return /** @type {HTMLTextAreaElement} */ (h('textarea', { ...atributos, rows: 3 }));
  }
  return /** @type {HTMLInputElement} */ (h('input', { ...atributos, type: tipo }));
}

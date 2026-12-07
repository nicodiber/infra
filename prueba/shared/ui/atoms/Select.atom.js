// @ts-check
import { h } from '../../utils/h.js';

/** @typedef {{ valor: string, texto: string, deshabilitada?: boolean }} OpcionSelect */

/**
 * @typedef {object} OpcionesSelect
 * @property {string} nombre
 * @property {OpcionSelect[]} opciones
 * @property {string} [id]
 * @property {string} [valor] Valor elegido.
 * @property {string} [placeholder] Primera opción vacía, p. ej. «Elegí un tipo».
 * @property {boolean} [obligatorio]
 * @property {boolean} [deshabilitado]
 * @property {boolean} [invalido]
 * @property {string} [describidoPor]
 * @property {(valor: string, evento: Event) => void} [alCambiar]
 */

/**
 * Lista desplegable nativa (accesible y usable en el celular sin trabajo extra).
 * @param {OpcionesSelect} opciones
 * @returns {HTMLSelectElement}
 */
export function Select(opciones) {
  const { alCambiar } = opciones;
  const select = /** @type {HTMLSelectElement} */ (
    h(
      'select',
      {
        name: opciones.nombre,
        id: opciones.id ?? null,
        class: 'select',
        required: opciones.obligatorio ?? false,
        disabled: opciones.deshabilitado ?? false,
        'aria-invalid': opciones.invalido ? 'true' : null,
        'aria-describedby': opciones.describidoPor ?? null,
        onChange: alCambiar
          ? (/** @type {Event} */ e) =>
              alCambiar(/** @type {HTMLSelectElement} */ (e.currentTarget).value, e)
          : null,
      },
      opciones.placeholder ? h('option', { value: '' }, opciones.placeholder) : null,
      opciones.opciones.map((o) =>
        h('option', { value: o.valor, disabled: o.deshabilitada ?? false }, o.texto),
      ),
    )
  );
  select.value = opciones.valor ?? '';
  return select;
}

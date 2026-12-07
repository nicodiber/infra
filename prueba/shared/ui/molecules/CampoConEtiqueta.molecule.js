// @ts-check
import { h } from '../../utils/h.js';
import { Icono } from '../atoms/Icono.atom.js';

let contador = 0;

/**
 * @typedef {object} OpcionesCampoConEtiqueta
 * @property {string} etiqueta Texto de la etiqueta («Producto»).
 * @property {(ids: { id: string, describidoPor: string | undefined, invalido: boolean }) => HTMLElement} control
 *   Fabrica el control (Campo, Select…) con el id y el `aria-describedby` que arma esta molécula.
 * @property {boolean} [obligatorio] Agrega «*» (y el control debería llevar `obligatorio`).
 * @property {string} [ayuda] Texto de ayuda debajo.
 * @property {string} [error] Mensaje de error; si está, reemplaza a la ayuda y marca el control.
 */

/**
 * Campo con etiqueta, ayuda y mensaje de error, enlazados para lectores de pantalla.
 * Ejemplo: `CampoConEtiqueta({ etiqueta: 'Producto', control: (a) => Campo({ nombre: 'licencia_producto', ...a }) })`.
 * @param {OpcionesCampoConEtiqueta} opciones
 * @returns {HTMLElement}
 */
export function CampoConEtiqueta(opciones) {
  contador += 1;
  const id = `campo-${contador}`;
  const idAyuda = `${id}-ayuda`;
  const invalido = Boolean(opciones.error);
  const mensaje = opciones.error ?? opciones.ayuda;
  return h(
    'div',
    { class: ['campo-etiquetado', invalido && 'campo-etiquetado--error'] },
    h(
      'label',
      { class: 'campo-etiquetado__etiqueta', for: id },
      opciones.etiqueta,
      opciones.obligatorio
        ? h('span', { class: 'campo-etiquetado__obligatorio', 'aria-hidden': 'true' }, ' *')
        : null,
    ),
    opciones.control({ id, describidoPor: mensaje ? idAyuda : undefined, invalido }),
    mensaje
      ? h(
          'p',
          {
            id: idAyuda,
            class: invalido ? 'campo-etiquetado__error' : 'campo-etiquetado__ayuda',
            role: invalido ? 'alert' : null,
          },
          invalido ? Icono('error', { tamano: 16 }) : null,
          h('span', null, mensaje),
        )
      : null,
  );
}

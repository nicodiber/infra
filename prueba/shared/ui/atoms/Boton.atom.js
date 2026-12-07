// @ts-check
import { h } from '../../utils/h.js';
import { Icono } from './Icono.atom.js';

/**
 * @typedef {object} OpcionesBoton
 * @property {string} [texto] Texto visible. Obligatorio salvo en `soloIcono`.
 * @property {'primario' | 'secundario' | 'texto' | 'peligro'} [variante] Por defecto `secundario`.
 * @property {string} [icono] Nombre de ícono (ver Icono.atom.js).
 * @property {boolean} [soloIcono] Muestra solo el ícono; `texto` pasa a ser la etiqueta accesible.
 * @property {boolean} [deshabilitado]
 * @property {string} [ayuda] Texto de ayuda (title), por ejemplo «Disponible en la próxima versión».
 * @property {'button' | 'submit'} [tipo]
 * @property {(evento: MouseEvent) => void} [alHacerClic]
 */

/**
 * Botón del sistema de diseño. Usar verbos concretos: «Guardar cambios», no «Aceptar».
 * @param {OpcionesBoton} opciones
 * @returns {HTMLButtonElement}
 */
export function Boton(opciones) {
  const { texto = '', variante = 'secundario', icono, soloIcono = false } = opciones;
  return /** @type {HTMLButtonElement} */ (
    h(
      'button',
      {
        type: opciones.tipo ?? 'button',
        class: ['boton', `boton--${variante}`, soloIcono && 'boton--solo-icono'],
        disabled: opciones.deshabilitado ?? false,
        title: opciones.ayuda ?? (soloIcono ? texto : null),
        'aria-label': soloIcono ? texto : null,
        onClick: opciones.alHacerClic,
      },
      icono ? Icono(icono, { tamano: 20 }) : null,
      soloIcono ? null : h('span', null, texto),
    )
  );
}

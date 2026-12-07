// @ts-check
import { h } from '../../utils/h.js';
import { Icono } from './Icono.atom.js';

/**
 * @typedef {object} OpcionesChip
 * @property {string} texto
 * @property {number} [cantidad] Contador al lado del texto (p. ej. «Por vencer 3»).
 * @property {boolean} [seleccionado] Para chips de filtro (`aria-pressed`).
 * @property {boolean} [deshabilitado]
 * @property {() => void} [alHacerClic] Si está, el chip es un botón de filtro.
 * @property {() => void} [alQuitar] Si está, muestra la «×» para quitar el filtro.
 * @property {'exito' | 'aviso' | 'error' | 'info' | 'neutro'} [tono] Mismo color que la etiqueta
 *   de estado de la tabla (EtiquetaEstado), para que el filtro y la fila se reconozcan.
 */

/**
 * Chip: filtro rápido o filtro activo que se puede quitar.
 * @param {OpcionesChip} opciones
 * @returns {HTMLElement}
 */
export function Chip(opciones) {
  const { texto, cantidad, seleccionado = false, alHacerClic, alQuitar, tono } = opciones;
  const contenido = [
    seleccionado ? Icono('check', { tamano: 16 }) : null,
    h('span', null, texto),
    cantidad !== undefined ? h('span', { class: 'chip__cantidad' }, cantidad) : null,
  ];
  if (alQuitar) {
    return h(
      'span',
      { class: ['chip', 'chip--seleccionado'] },
      contenido,
      h(
        'button',
        {
          type: 'button',
          class: 'chip__quitar',
          'aria-label': `Quitar filtro ${texto}`,
          onClick: alQuitar,
        },
        Icono('cerrar', { tamano: 16 }),
      ),
    );
  }
  return h(
    alHacerClic ? 'button' : 'span',
    {
      type: alHacerClic ? 'button' : null,
      class: [
        'chip',
        tono && `chip--${tono}`,
        seleccionado && 'chip--seleccionado',
        alHacerClic && 'chip--accion',
      ],
      'aria-pressed': alHacerClic ? String(seleccionado) : null,
      disabled: opciones.deshabilitado ?? false,
      onClick: alHacerClic ?? null,
    },
    contenido,
  );
}

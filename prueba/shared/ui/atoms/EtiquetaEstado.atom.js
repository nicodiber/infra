// @ts-check
import { h } from '../../utils/h.js';
import { Icono } from './Icono.atom.js';

/** @typedef {'exito' | 'aviso' | 'error' | 'info' | 'neutro'} TipoEstado */

/** Ícono por defecto de cada estado: el color nunca va solo (accesibilidad). */
const ICONO_POR_ESTADO = /** @type {Record<TipoEstado, string | null>} */ ({
  exito: 'check',
  aviso: 'aviso',
  error: 'error',
  info: 'info',
  neutro: null,
});

/**
 * Etiqueta de estado (Vigente, Por vencer, Vencida, Dada de baja…). Solo para estados reales.
 * @param {{ texto: string, estado?: TipoEstado, icono?: string | null }} opciones
 *   `icono: null` lo oculta; sin `icono` usa el del estado.
 * @returns {HTMLElement}
 */
export function EtiquetaEstado(opciones) {
  const estado = opciones.estado ?? 'neutro';
  const icono = opciones.icono === undefined ? ICONO_POR_ESTADO[estado] : opciones.icono;
  return h(
    'span',
    { class: ['estado', `estado--${estado}`] },
    icono ? Icono(icono, { tamano: 16 }) : null,
    h('span', null, opciones.texto),
  );
}

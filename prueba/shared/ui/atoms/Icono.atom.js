// @ts-check
import { hSvg } from '../../utils/h.js';
import { TRAZOS } from './iconos.js';

/*
 * Íconos: subconjunto LOCAL de Material Symbols Outlined (RS08-A, FU07-A), sin CDN.
 * El mapa `TRAZOS` lo genera `tools/generar_iconos.py`; para sumar uno, se agrega ahí.
 */

/** Nombres disponibles (para el catálogo y la verificación). */
export const NOMBRES_ICONOS = Object.keys(TRAZOS);

/**
 * Ícono SVG local. Decorativo por defecto (oculto a lectores); si lleva `etiqueta`, se anuncia.
 * @param {string} nombre Clave del mapa (`agregar`, `buscar`…). Si no existe, se dibuja `info`.
 * @param {{ tamano?: 16 | 20 | 24, etiqueta?: string, clase?: string }} [opciones]
 * @returns {SVGElement}
 */
export function Icono(nombre, opciones = {}) {
  const { tamano = 20, etiqueta, clase } = opciones;
  const trazos = TRAZOS[nombre] ?? TRAZOS.info;
  return hSvg(
    'svg',
    {
      class: ['icono', clase],
      viewBox: '0 -960 960 960',
      width: tamano,
      height: tamano,
      'aria-hidden': etiqueta ? null : 'true',
      role: etiqueta ? 'img' : null,
      'aria-label': etiqueta ?? null,
      focusable: 'false',
    },
    trazos.map((d) => hSvg('path', { d })),
  );
}

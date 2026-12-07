// @ts-check
/**
 * Molde T1: listado (sin inspector, RS16-B). Cabecera con título y acción principal, fila de
 * chips de filtro y buscador, y la tabla. `columnasDesdeModelo` genera las columnas desde los
 * campos marcados `listado` (AT05-A).
 */
import { h } from '../../utils/h.js';
import { textoDeValor } from '../../core/campos.js';

/** @typedef {import('../../core/campos.js').ModeloEntidad} ModeloEntidad */

/**
 * @param {ModeloEntidad} modelo
 * @param {{ nombres?: Record<string, string> }} [ctx]
 * @returns {import('../organisms/Tabla.organism.js').ColumnaTabla<Record<string, any>>[]}
 */
export function columnasDesdeModelo(modelo, ctx = {}) {
  return modelo.campos
    .filter((c) => c.listado)
    .map((c) => ({
      clave: c.nombre,
      titulo: c.etiqueta,
      mono: c.mono,
      alinear: c.tipo === 'entero' ? 'fin' : undefined,
      celda: (fila) => textoDeValor(c, fila[c.nombre], ctx),
    }));
}

/**
 * @param {{ titulo: string, descripcion?: string, acciones?: Node[], filtros?: Node[],
 *   contenido: Node }} op
 * @returns {HTMLElement}
 */
export function Listado(op) {
  return h(
    'section',
    { class: 'listado' },
    h(
      'header',
      { class: 'listado__cabecera' },
      h('h1', null, op.titulo),
      h('div', { class: 'listado__acciones' }, op.acciones ?? []),
    ),
    op.descripcion ? h('p', { class: 'listado__descripcion' }, op.descripcion) : null,
    op.filtros?.length ? h('div', { class: 'listado__filtros' }, op.filtros) : null,
    op.contenido,
  );
}

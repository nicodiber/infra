// @ts-check
import { h } from '../../utils/h.js';

/**
 * @template T
 * @typedef {object} ColumnaTabla
 * @property {string} clave Campo de la fila (o identificador si se usa `celda`).
 * @property {string} titulo Cabecera.
 * @property {(fila: T) => Node | string | number | null | undefined} [celda] Contenido a medida.
 * @property {boolean} [mono] Monoespaciada (IP, puertos, fechas).
 * @property {'inicio' | 'fin' | 'centro'} [alinear]
 * @property {string} [ancho] Ancho CSS de la columna (p. ej. `120px`).
 */

/**
 * @template T
 * @typedef {object} OpcionesTabla
 * @property {ColumnaTabla<T>[]} columnas
 * @property {T[]} filas
 * @property {string} [titulo] Título accesible (caption, oculto a la vista).
 * @property {string} [vacio] Texto si no hay filas.
 * @property {(fila: T) => string} [claveFila] Identificador de la fila (`data-id`).
 * @property {(fila: T) => void} [alElegirFila] Si está, las filas son clicables y se abren con Enter.
 */

/**
 * Tabla de datos. Las columnas y filas suelen generarse desde `model/*.campos.js` (AT05-A).
 * Todo el contenido entra como texto o como nodo (nunca HTML suelto).
 * @template T
 * @param {OpcionesTabla<T>} opciones
 * @returns {HTMLElement}
 */
export function Tabla(opciones) {
  const { columnas, filas, alElegirFila, claveFila } = opciones;
  const cuerpo =
    filas.length === 0
      ? [
          h(
            'tr',
            null,
            h(
              'td',
              { class: 'tabla__vacio', colspan: columnas.length },
              opciones.vacio ?? 'No hay datos para mostrar.',
            ),
          ),
        ]
      : filas.map((fila) =>
          h(
            'tr',
            {
              class: alElegirFila && 'tabla__fila--accion',
              tabindex: alElegirFila ? 0 : null,
              dataset: { id: claveFila ? claveFila(fila) : undefined },
              onClick: alElegirFila ? () => alElegirFila(fila) : null,
              onKeydown: alElegirFila
                ? (/** @type {KeyboardEvent} */ e) => {
                    if (e.key === 'Enter') alElegirFila(fila);
                  }
                : null,
            },
            columnas.map((col) =>
              h(
                'td',
                { class: [col.mono && 'tabla__mono', col.alinear && `tabla--${col.alinear}`] },
                col.celda ? col.celda(fila) : (/** @type {any} */ (fila)[col.clave] ?? ''),
              ),
            ),
          ),
        );
  return h(
    'div',
    { class: 'tabla-contenedor' },
    h(
      'table',
      { class: 'tabla' },
      opciones.titulo ? h('caption', { class: 'solo-lector' }, opciones.titulo) : null,
      h(
        'thead',
        null,
        h(
          'tr',
          null,
          columnas.map((col) =>
            h(
              'th',
              {
                scope: 'col',
                class: col.alinear && `tabla--${col.alinear}`,
                style: col.ancho ? `width:${col.ancho}` : null,
              },
              col.titulo,
            ),
          ),
        ),
      ),
      h('tbody', null, cuerpo),
    ),
  );
}

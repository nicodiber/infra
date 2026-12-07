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
 * @property {false | ((fila: T) => string | number | null | undefined)} [orden] Valor para ordenar
 *   al tocar la cabecera. Por defecto, `fila[clave]`; `false` = la columna no se ordena.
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
 * @property {Orden} [orden] Orden inicial. Sin él, se usa el último elegido en esta tabla
 *   (por `titulo`) mientras la página esté abierta.
 */

/** @typedef {{ clave: string, sentido: 'asc' | 'desc' }} Orden */

/** Último orden elegido por tabla (`titulo`): sobrevive a redibujar el listado al filtrar. */
const ordenRecordado = new Map();

const comparador = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });

/**
 * Compara dos valores; los vacíos van siempre al final.
 * @param {unknown} a @param {unknown} b
 */
function comparar(a, b) {
  const vacio = (/** @type {unknown} */ v) => v === null || v === undefined || v === '';
  if (vacio(a) || vacio(b)) return vacio(a) === vacio(b) ? 0 : vacio(a) ? 1 : -1;
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return comparador.compare(String(a), String(b));
}

/**
 * Tabla de datos. Las columnas y filas suelen generarse desde `model/*.campos.js` (AT05-A).
 * Todo el contenido entra como texto o como nodo (nunca HTML suelto).
 * @template T
 * @param {OpcionesTabla<T>} opciones
 * @returns {HTMLElement}
 */
export function Tabla(opciones) {
  const { columnas, filas, alElegirFila, claveFila } = opciones;
  /** @type {Orden | null} */
  let orden = opciones.orden ?? ordenRecordado.get(opciones.titulo) ?? null;
  const valorDe = (/** @type {ColumnaTabla<T>} */ col, /** @type {T} */ fila) =>
    typeof col.orden === 'function' ? col.orden(fila) : /** @type {any} */ (fila)[col.clave];

  const filaVacia = () =>
    h(
      'tr',
      null,
      h(
        'td',
        { class: 'tabla__vacio', colspan: columnas.length },
        opciones.vacio ?? 'No hay datos para mostrar.',
      ),
    );

  const dibujarFila = (/** @type {T} */ fila) =>
    h(
      'tr',
      {
        class: alElegirFila && 'tabla__fila--accion',
        tabindex: alElegirFila ? 0 : null,
        dataset: { id: claveFila ? claveFila(fila) : undefined },
        onClick: alElegirFila ? () => alElegirFila(fila) : null,
        onKeydown: alElegirFila
          ? (/** @type {KeyboardEvent} */ e) => {
              // Enter sobre un enlace o botón de la fila es de ese control, no de la fila.
              if (e.key === 'Enter' && e.target === e.currentTarget) alElegirFila(fila);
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
    );

  const ordenadas = () => {
    const col = orden && columnas.find((c) => c.clave === orden?.clave && c.orden !== false);
    if (!orden || !col) return filas;
    const signo = orden.sentido === 'asc' ? 1 : -1;
    return [...filas].sort((a, b) => {
      const va = valorDe(col, a);
      const vb = valorDe(col, b);
      const vacio = (/** @type {unknown} */ v) => v === null || v === undefined || v === '';
      // Los vacíos van al final en los dos sentidos.
      if (vacio(va) || vacio(vb)) return comparar(va, vb);
      return signo * comparar(va, vb);
    });
  };

  const cuerpo = h('tbody', null);
  const cabecera = h('tr', null);

  function dibujar() {
    cuerpo.replaceChildren(...(filas.length === 0 ? [filaVacia()] : ordenadas().map(dibujarFila)));
    cabecera.replaceChildren(
      ...columnas.map((col) => {
        const ordenable = col.orden !== false;
        const activa = orden?.clave === col.clave;
        const sentido = activa ? orden?.sentido : null;
        return h(
          'th',
          {
            scope: 'col',
            class: [col.alinear && `tabla--${col.alinear}`, ordenable && 'tabla__th--orden'],
            style: col.ancho ? `width:${col.ancho}` : null,
            'aria-sort': sentido === 'asc' ? 'ascending' : sentido === 'desc' ? 'descending' : null,
          },
          ordenable
            ? h(
                'button',
                {
                  type: 'button',
                  class: ['tabla__orden', activa && 'tabla__orden--activa'],
                  title: `Ordenar por ${col.titulo.toLowerCase()}`,
                  onClick: () => {
                    orden = {
                      clave: col.clave,
                      sentido: activa && orden?.sentido === 'asc' ? 'desc' : 'asc',
                    };
                    if (opciones.titulo) ordenRecordado.set(opciones.titulo, orden);
                    dibujar();
                  },
                },
                h('span', null, col.titulo),
                h(
                  'span',
                  { class: 'tabla__flecha', 'aria-hidden': 'true' },
                  sentido === 'asc' ? '▲' : sentido === 'desc' ? '▼' : '↕',
                ),
              )
            : col.titulo,
        );
      }),
    );
  }
  dibujar();

  return h(
    'div',
    { class: 'tabla-contenedor' },
    h(
      'table',
      { class: 'tabla' },
      opciones.titulo ? h('caption', { class: 'solo-lector' }, opciones.titulo) : null,
      h('thead', null, cabecera),
      cuerpo,
    ),
  );
}

// @ts-check
/**
 * h(): crea nodos del DOM sin innerHTML (TE02-A). El texto siempre entra como nodo de texto,
 * así que lo que cargó el usuario nunca se interpreta como HTML.
 */

/** @typedef {Node | string | number | null | undefined | false} Hijo */
/** @typedef {Hijo | Hijo[]} Hijos */

/**
 * Crea un elemento HTML.
 * - `class` acepta texto o lista (los vacíos se ignoran).
 * - `on` + Evento (`onClick`, `onInput`) agrega el escuchador.
 * - `dataset` es un objeto con los `data-*`.
 * - `true` pone el atributo vacío; `false`, `null` y `undefined` no lo ponen.
 * @param {string} etiqueta
 * @param {Record<string, any> | null} [atributos]
 * @param {...Hijos} hijos
 * @returns {HTMLElement}
 */
export function h(etiqueta, atributos, ...hijos) {
  const el = document.createElement(etiqueta);
  aplicarAtributos(el, atributos);
  agregarHijos(el, hijos);
  return el;
}

/**
 * Crea un elemento SVG (para íconos).
 * @param {string} etiqueta
 * @param {Record<string, any> | null} [atributos]
 * @param {...Hijos} hijos
 * @returns {SVGElement}
 */
export function hSvg(etiqueta, atributos, ...hijos) {
  const el = /** @type {SVGElement} */ (
    document.createElementNS('http://www.w3.org/2000/svg', etiqueta)
  );
  aplicarAtributos(el, atributos);
  agregarHijos(el, hijos);
  return el;
}

/**
 * Une clases ignorando las vacías: `clases('a', cond && 'b')`.
 * @param {...(string | false | null | undefined)} lista
 * @returns {string}
 */
export function clases(...lista) {
  return lista.filter(Boolean).join(' ');
}

/**
 * @param {Element} el
 * @param {Record<string, any> | null | undefined} atributos
 */
function aplicarAtributos(el, atributos) {
  if (!atributos) return;
  for (const [clave, valor] of Object.entries(atributos)) {
    if (valor === false || valor === null || valor === undefined) continue;
    if (clave === 'class') {
      const texto = Array.isArray(valor) ? clases(...valor) : String(valor);
      if (texto) el.setAttribute('class', texto);
    } else if (clave === 'dataset') {
      for (const [k, v] of Object.entries(valor)) {
        if (v !== undefined && v !== null) /** @type {HTMLElement} */ (el).dataset[k] = String(v);
      }
    } else if (/^on[A-Z]/.test(clave) && typeof valor === 'function') {
      el.addEventListener(clave.slice(2).toLowerCase(), valor);
    } else if (clave === 'value' && 'value' in el) {
      /** @type {HTMLInputElement} */ (el).value = String(valor);
    } else {
      el.setAttribute(clave, valor === true ? '' : String(valor));
    }
  }
}

/**
 * @param {Element} el
 * @param {Hijos[]} hijos
 */
function agregarHijos(el, hijos) {
  for (const hijo of hijos.flat()) {
    if (hijo === null || hijo === undefined || hijo === false) continue;
    el.append(typeof hijo === 'string' || typeof hijo === 'number' ? String(hijo) : hijo);
  }
}

// @ts-check
/**
 * Molde T2: ficha GENERADA desde el modelo de campos (AT05-A). Muestra solo el valor vigente
 * (D-018): lo anterior está en el historial, que se abre en un panel lateral (RS77-A).
 * Los campos `alPie` (notas) van en un bloque al pie (RS78-A).
 */
import { h } from '../../utils/h.js';
import { camposDeSeccion, textoDeValor } from '../../core/campos.js';
import { formatearFecha } from '../../utils/fechas.js';

/** @typedef {import('../../core/campos.js').ModeloEntidad} ModeloEntidad */
/** @typedef {import('../../core/campos.js').Valores} Valores */

/**
 * @typedef {object} OpcionesFicha
 * @property {ModeloEntidad} modelo
 * @property {Valores} registro
 * @property {string} titulo
 * @property {Node | null} [estado] Etiqueta de estado junto al título.
 * @property {Node | null} [volver] Enlace para volver al listado.
 * @property {Node[]} [acciones] Editar, dar de baja, historial…
 * @property {Record<string, string>} [nombres] id → nombre, para las referencias.
 * @property {Node | null} [aviso] Aviso arriba de los datos (p. ej. «Dada de baja»).
 * @property {Record<string, string>} [nombresUsuario] id de usuario → nombre visible.
 */

/**
 * @param {OpcionesFicha} op
 * @returns {HTMLElement}
 */
export function Ficha(op) {
  const { modelo, registro } = op;
  const ctx = { nombres: op.nombres };
  /** @param {import('../../core/campos.js').DefCampo[]} campos */
  const datos = (campos) =>
    h(
      'dl',
      { class: 'ficha__datos' },
      campos.flatMap((c) => [
        h('dt', null, c.etiqueta),
        h('dd', { class: c.mono && 'ficha__mono' }, textoDeValor(c, registro[c.nombre], ctx)),
      ]),
    );
  const bloques = modelo.secciones
    .map((s) => ({ s, campos: camposDeSeccion(modelo, s, registro).filter((c) => !c.alPie) }))
    .filter((b) => b.campos.length > 0)
    .map((b) => h('section', { class: 'ficha__bloque' }, h('h2', null, b.s), datos(b.campos)));
  const alPie = modelo.campos
    .filter((c) => c.alPie)
    .map((c) =>
      h(
        'section',
        { class: 'ficha__bloque ficha__bloque--pie' },
        h('h2', null, c.etiqueta),
        h('p', { class: 'ficha__texto-largo' }, textoDeValor(c, registro[c.nombre], ctx)),
      ),
    );
  const quien = (/** @type {string} */ id) => op.nombresUsuario?.[id] ?? id;
  return h(
    'article',
    { class: 'ficha' },
    op.volver ?? null,
    h(
      'header',
      { class: 'ficha__cabecera' },
      h('div', { class: 'ficha__titulo' }, h('h1', null, op.titulo), op.estado ?? null),
      h('div', { class: 'ficha__acciones' }, op.acciones ?? []),
    ),
    op.aviso ?? null,
    h('div', { class: 'ficha__bloques' }, bloques),
    alPie,
    h(
      'p',
      { class: 'ficha__meta' },
      `Revisión ${registro.revision ?? 1} · Última modificación ${formatearFecha(registro.actualizado_en)} por ${quien(registro.actualizado_por)}`,
    ),
  );
}

// @ts-check
/**
 * Historial de un registro en un panel lateral (RS77-A, RF-LIC-011): del cambio más nuevo al
 * más viejo, con quién, cuándo y qué cambió. Los valores se muestran con el modelo de campos;
 * de un secreto solo dice que «cambió» (SI01-A).
 */
import { h } from '../../utils/h.js';
import { abrirModal } from './Modal.organism.js';
import { campo as buscarCampo, textoDeValor } from '../../core/campos.js';
import { formatearFecha } from '../../utils/fechas.js';

/** @typedef {import('../../core/historial.js').EntradaHistorial} EntradaHistorial */

const ACCION = {
  alta: 'Alta',
  cambio: 'Cambio',
  baja: 'Baja',
  reactivacion: 'Reactivación',
  eliminacion: 'Eliminación definitiva',
};

/**
 * Contenido del historial (se usa dentro del panel y en el catálogo).
 * @param {{ modelo: import('../../core/campos.js').ModeloEntidad, entradas: EntradaHistorial[],
 *   nombres?: Record<string, string>, nombresUsuario?: Record<string, string>,
 *   secretos?: Record<string, string> }} op `secretos`: campos fuera del modelo que se muestran
 *   solo como «cambió», con su etiqueta (p. ej. el secreto de una credencial, SI01-A).
 */
export function ListaHistorial(op) {
  if (op.entradas.length === 0) return h('p', null, 'Todavía no hay cambios registrados.');
  return h(
    'ol',
    { class: 'historial' },
    op.entradas.map((e) =>
      h(
        'li',
        { class: 'historial__entrada' },
        h(
          'p',
          { class: 'historial__cabecera' },
          h('strong', null, `${ACCION[e.accion]} · revisión ${e.revision}`),
          h(
            'span',
            null,
            `${formatearFecha(e.creado_en)} · ${op.nombresUsuario?.[e.creado_por] ?? e.creado_por}`,
          ),
        ),
        h(
          'ul',
          { class: 'historial__cambios' },
          e.cambios
            .filter(
              (c) =>
                c.campo === 'baja' || buscarCampo(op.modelo, c.campo) || op.secretos?.[c.campo],
            )
            .filter((c) => e.accion !== 'alta' || (c.nuevo !== null && c.nuevo !== false))
            .map((c) => {
              const def = buscarCampo(op.modelo, c.campo);
              const etiqueta =
                def?.etiqueta ?? op.secretos?.[c.campo] ?? (c.campo === 'baja' ? 'Baja' : c.campo);
              if (op.secretos?.[c.campo]) {
                return h('li', null, `${etiqueta}: ${e.accion === 'alta' ? 'cargado' : 'cambió'}`);
              }
              const texto = (/** @type {unknown} */ v) =>
                def ? textoDeValor(def, v, { nombres: op.nombres }) : textoBaja(v);
              if (c.secreto) return h('li', null, `${etiqueta}: cambió`);
              if (e.accion === 'alta') return h('li', null, `${etiqueta}: ${texto(c.nuevo)}`);
              return h('li', null, `${etiqueta}: ${texto(c.anterior)} → ${texto(c.nuevo)}`);
            }),
        ),
      ),
    ),
  );
}

/** @param {unknown} v */
function textoBaja(v) {
  if (v && typeof v === 'object' && 'en' in v) {
    const b = /** @type {{ en: string, motivo?: string }} */ (v);
    return `dada de baja el ${formatearFecha(b.en)}${b.motivo ? ` (${b.motivo})` : ''}`;
  }
  return v === null || v === undefined ? 'vigente' : String(v);
}

/**
 * Abre el panel lateral con el historial.
 * @param {Parameters<typeof ListaHistorial>[0] & { titulo: string }} op
 */
export function abrirHistorial(op) {
  return abrirModal({
    titulo: `Historial · ${op.titulo}`,
    variante: 'lateral',
    contenido: ListaHistorial(op),
  });
}

// @ts-check
/**
 * Estado de vencimiento por fecha (Dominios y servicios, Credenciales; tanda 1.2). No se guarda:
 * se calcula al mostrar, con la fecha de hoy y la anticipación de Ajustes (MA45-A). Licencias
 * tiene el suyo (la perpetua no vence) en `licenciaEstado.service.js`. Funciones puras.
 */
import { sumarDias } from '../utils/fechas.js';

/** @typedef {'vigente' | 'porVencer' | 'vencido' | 'sinVencimiento'} EstadoFecha */

/** Texto, etiqueta y valor de URL de cada estado (chips y filtros). */
export const ESTADOS_FECHA = /** @type {const} */ ({
  vigente: { texto: 'Vigente', plural: 'Vigentes', etiqueta: 'exito', url: 'vigente' },
  porVencer: { texto: 'Por vencer', plural: 'Por vencer', etiqueta: 'aviso', url: 'por-vencer' },
  vencido: { texto: 'Vencido', plural: 'Vencidos', etiqueta: 'error', url: 'vencido' },
  sinVencimiento: {
    texto: 'Sin vencimiento',
    plural: 'Sin vencimiento',
    etiqueta: 'info',
    url: 'sin-vencimiento',
  },
});

/** Orden de urgencia (para ordenar la columna «Estado»). */
export const URGENCIA = { vencido: 0, porVencer: 1, vigente: 2, sinVencimiento: 3 };

/**
 * @param {unknown} fecha ISO `AAAA-MM-DD` o vacío.
 * @param {string} hoy ISO `AAAA-MM-DD`
 * @param {number} anticipacion Días.
 * @returns {EstadoFecha}
 */
export function estadoPorFecha(fecha, hoy, anticipacion) {
  const vence = String(fecha ?? '');
  if (!vence) return 'sinVencimiento';
  if (vence < hoy) return 'vencido';
  if (vence <= sumarDias(hoy, anticipacion)) return 'porVencer';
  return 'vigente';
}

/**
 * Cantidades para los chips: «todos» incluye las bajas (TF84), «activos» no; los estados
 * cuentan solo los activos.
 * @param {Record<string, any>[]} registros
 * @param {(r: Record<string, any>) => EstadoFecha} estadoDe
 */
export function contarPorFecha(registros, estadoDe) {
  const cuenta = {
    todos: 0,
    activos: 0,
    vigente: 0,
    porVencer: 0,
    vencido: 0,
    sinVencimiento: 0,
    bajas: 0,
  };
  for (const r of registros) {
    cuenta.todos += 1;
    if (r.baja) {
      cuenta.bajas += 1;
      continue;
    }
    cuenta.activos += 1;
    cuenta[estadoDe(r)] += 1;
  }
  return cuenta;
}

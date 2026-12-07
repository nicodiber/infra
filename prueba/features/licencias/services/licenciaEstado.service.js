// @ts-check
/**
 * Estado de vencimiento de una licencia (LI44-A): NO se guarda, se calcula al mostrar con la
 * fecha de hoy y la anticipación de Ajustes (MA45-A). Funciones puras.
 */
import { sumarDias } from '../../../shared/utils/fechas.js';

/** @typedef {'vigente' | 'porVencer' | 'vencida' | 'perpetua'} EstadoVencimiento */

/** Texto, tipo de etiqueta y valor de URL de cada estado (para chips y filtros). */
export const ESTADOS = /** @type {const} */ ({
  vigente: { texto: 'Vigente', plural: 'Vigentes', etiqueta: 'exito', url: 'vigente' },
  porVencer: { texto: 'Por vencer', plural: 'Por vencer', etiqueta: 'aviso', url: 'por-vencer' },
  vencida: { texto: 'Vencida', plural: 'Vencidas', etiqueta: 'error', url: 'vencida' },
  perpetua: { texto: 'Perpetua', plural: 'Perpetuas', etiqueta: 'info', url: 'perpetua' },
});

/** Anticipación inicial si Ajustes no tiene valor (DU55-A). */
export const ANTICIPACION_INICIAL = 30;

/**
 * @param {Record<string, any>} licencia
 * @param {string} hoy ISO `AAAA-MM-DD`
 * @param {number} anticipacion Días.
 * @returns {EstadoVencimiento}
 */
export function estadoLicencia(licencia, hoy, anticipacion) {
  if (licencia.licencia_tipo === 'perpetua') return 'perpetua';
  const vence = String(licencia.licencia_vencimiento ?? '');
  if (!vence) return 'vigente'; // no debería pasar: la validación lo exige
  if (vence < hoy) return 'vencida';
  if (vence <= sumarDias(hoy, anticipacion)) return 'porVencer';
  return 'vigente';
}

/**
 * Cantidades por estado para los chips (RF-LIC-004). «Todas» incluye las dadas de baja y
 * «Activas» son todas menos las dadas de baja (TF84, Nico 07/12/2026). Los estados de
 * vencimiento cuentan solo las activas (LI44-A).
 * @param {Record<string, any>[]} licencias
 * @param {string} hoy
 * @param {number} anticipacion
 */
export function contarPorEstado(licencias, hoy, anticipacion) {
  const cuenta = {
    todas: 0,
    activas: 0,
    vigente: 0,
    porVencer: 0,
    vencida: 0,
    perpetua: 0,
    bajas: 0,
  };
  for (const l of licencias) {
    cuenta.todas += 1;
    if (l.baja) {
      cuenta.bajas += 1;
      continue;
    }
    cuenta.activas += 1;
    cuenta[estadoLicencia(l, hoy, anticipacion)] += 1;
  }
  return cuenta;
}

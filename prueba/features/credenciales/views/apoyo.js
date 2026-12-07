// @ts-check
/** Apoyo de las vistas de Credenciales: ruta, nombres de dominios, anticipación y «desde dónde». */
import { estadoPorFecha, ESTADOS_FECHA } from '../../../shared/core/vencimiento.js';

/** @typedef {import('../../../app/contexto.js').ContextoVista} ContextoVista */

/** Credenciales solo dentro de una organización (no hay vista Global). @param {ContextoVista} ctx */
export function rutaBase(ctx) {
  return `/org/${encodeURIComponent(String(ctx.organizacion?.id ?? ''))}/credenciales`;
}

/**
 * Dominios de la organización (con los de baja, para mostrar el nombre) y anticipación del tipo
 * «credencial» (CR93).
 * @param {ContextoVista} ctx
 */
export async function datosDeApoyo(ctx) {
  const orgId = String(ctx.organizacion?.id ?? '');
  const dominios = await ctx.repos.dominios
    .listar(ctx.usuario, { organizacion_id: orgId, incluirBajas: true })
    .catch(() => []); // sin permiso para ver Dominios: solo no se muestran los nombres
  /** @type {Record<string, string>} */
  const nombresDominio = {};
  for (const d of dominios) nombresDominio[String(d.id)] = String(d.dominio_nombre);
  return {
    dominios,
    nombresDominio,
    anticipacion: await ctx.repos.ajustes.anticipacion('credencial'),
  };
}

/**
 * @param {Record<string, any>} c
 * @param {string} hoy
 * @param {number} anticipacion
 */
export const estadoCredencial = (c, hoy, anticipacion) =>
  estadoPorFecha(c.credencial_vencimiento, hoy, anticipacion);

/** Texto del estado en femenino («Vencida»). @param {keyof typeof ESTADOS_FECHA} e */
export const textoEstado = (e) => (e === 'vencido' ? 'Vencida' : ESTADOS_FECHA[e].texto);

/**
 * «Desde dónde» para el registro de accesos (CD02-A): pantalla + navegador y sistema. En Pages no
 * hay IP; llega con el servidor (CR94). Nunca lleva datos de la credencial.
 * @param {string} pantalla
 */
export function desdeDonde(pantalla) {
  const ua = globalThis.navigator?.userAgent ?? '';
  const navegador = /Edg\//.test(ua)
    ? 'Edge'
    : /Firefox\//.test(ua)
      ? 'Firefox'
      : /Chrome\//.test(ua)
        ? 'Chrome o Brave'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'Navegador';
  const sistema = /Android/.test(ua)
    ? 'Android'
    : /iPhone|iPad/.test(ua)
      ? 'iOS'
      : /Windows/.test(ua)
        ? 'Windows'
        : /Mac OS/.test(ua)
          ? 'macOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'otro sistema';
  return `${pantalla} · ${navegador} en ${sistema}`;
}

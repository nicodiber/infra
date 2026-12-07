// @ts-check
/** Apoyo de las vistas de Dominios y servicios: ruta base, nombres, anticipación y estado. */
import { datosDeApoyo as apoyoLicencias } from '../../licencias/views/apoyo.js';
import { estadoPorFecha } from '../../../shared/core/vencimiento.js';

/** @typedef {import('../../../app/contexto.js').ContextoVista} ContextoVista */

/** Dentro de la organización o en Global (RN-1). @param {ContextoVista} ctx */
export function rutaBase(ctx) {
  return ctx.organizacion
    ? `/org/${encodeURIComponent(ctx.organizacion.id)}/dominios`
    : '/global/dominios';
}

/**
 * Proveedores y organizaciones (como Licencias) y la anticipación del tipo «dominio» (DM91).
 * @param {ContextoVista} ctx
 */
export async function datosDeApoyo(ctx) {
  const apoyo = await apoyoLicencias(ctx);
  return { ...apoyo, anticipacion: await ctx.repos.ajustes.anticipacion('dominio') };
}

/**
 * @param {Record<string, any>} d
 * @param {string} hoy
 * @param {number} anticipacion
 */
export const estadoDominio = (d, hoy, anticipacion) =>
  estadoPorFecha(d.dominio_vencimiento, hoy, anticipacion);

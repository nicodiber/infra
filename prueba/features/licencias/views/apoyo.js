// @ts-check
/** Datos de apoyo comunes a las vistas de Licencias: nombres para mostrar y anticipación. */

/** @typedef {import('../../../app/contexto.js').ContextoVista} ContextoVista */

/** Ruta base del listado: dentro de la organización o en Global. @param {ContextoVista} ctx */
export function rutaBase(ctx) {
  return ctx.organizacion ? `/org/${ctx.organizacion.id}/licencias` : '/global/licencias';
}

/**
 * Proveedores (con los de baja, para mostrar el nombre), organizaciones y anticipación.
 * @param {ContextoVista} ctx
 */
export async function datosDeApoyo(ctx) {
  const { usuario, organizacion, repos } = ctx;
  const proveedores = await repos.proveedores.listar(usuario, {
    organizacion_id: organizacion?.id,
    incluirBajas: true,
  });
  const organizaciones = organizacion
    ? [{ id: organizacion.id, organizacion_nombre: organizacion.nombre }]
    : await repos.organizaciones.listar(usuario);
  /** @type {Record<string, string>} */
  const nombresProveedor = {};
  for (const p of proveedores) nombresProveedor[String(p.id)] = p.proveedor_nombre;
  /** @type {Record<string, string>} */
  const nombresOrganizacion = {};
  for (const o of organizaciones) nombresOrganizacion[String(o.id)] = o.organizacion_nombre;
  return {
    proveedores,
    organizaciones,
    nombresProveedor,
    nombresOrganizacion,
    anticipacion: await repos.ajustes.anticipacion('licencia'),
  };
}

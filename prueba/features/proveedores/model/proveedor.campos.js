// @ts-check
/** Campos de Proveedor mínimo (LI45-A). El proveedor completo llega en la ola 1 (CF03-A). */

/** @type {import('../../../shared/core/campos.js').ModeloEntidad} */
export const PROVEEDOR = {
  nombre: 'Proveedor',
  coleccion: 'proveedores',
  descripcion: 'Empresa a la que la organización le compra software o servicios.',
  deOrganizacion: true,
  secciones: ['Datos'],
  campos: [
    {
      nombre: 'proveedor_nombre',
      etiqueta: 'Nombre',
      tipo: 'texto',
      descripcion: 'Nombre del proveedor.',
      seccion: 'Datos',
      obligatorio: true,
      min: 1,
      max: 120,
      listado: true,
    },
    {
      nombre: 'proveedor_notas',
      etiqueta: 'Notas',
      tipo: 'textoLargo',
      descripcion: 'Notas libres (sin contraseñas, CR02-B).',
      seccion: 'Datos',
      max: 2000,
      avisarContrasena: true,
      alPie: true,
    },
  ],
};

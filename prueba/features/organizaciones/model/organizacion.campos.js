// @ts-check
/** Campos de Organización mínima (MA42-A). La organización completa llega en la ola 1 (F-003). */

/** @type {import('../../../shared/core/campos.js').ModeloEntidad} */
export const ORGANIZACION = {
  nombre: 'Organización',
  coleccion: 'organizaciones',
  descripcion: 'Cliente del sysadmin. Todo lo que se documenta pertenece a una organización.',
  deOrganizacion: false,
  secciones: ['Datos'],
  campos: [
    {
      nombre: 'organizacion_nombre',
      etiqueta: 'Nombre',
      tipo: 'texto',
      descripcion: 'Nombre de la organización.',
      seccion: 'Datos',
      obligatorio: true,
      min: 1,
      max: 120,
      listado: true,
    },
    {
      nombre: 'organizacion_notas',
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

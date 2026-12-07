// @ts-check
/**
 * Campos de Usuario (tanda 1.1, parte B; docs/permisos.md «Usuarios»). La pantalla de alta y
 * edición es propia (rol, plantillas y ajuste manual por grupo); este modelo sirve para el
 * historial y para docs/db/ENTITIES.md. La clave de la demo no se guarda (OL70-B).
 */

/** @type {import('../../../shared/core/campos.js').ModeloEntidad} */
export const USUARIO = {
  nombre: 'Usuario',
  coleccion: 'usuarios',
  descripcion: 'Persona que ingresa a Infradoc, con su rol, su organización y sus permisos.',
  deOrganizacion: false,
  secciones: ['Identidad', 'Rol y permisos'],
  campos: [
    {
      nombre: 'usuario_nombre',
      etiqueta: 'Nombre',
      tipo: 'texto',
      descripcion: 'Nombre completo.',
      seccion: 'Identidad',
      obligatorio: true,
      max: 120,
      listado: true,
    },
    {
      nombre: 'usuario_login',
      etiqueta: 'Usuario de ingreso',
      tipo: 'texto',
      descripcion: 'Único; minúsculas, sin espacios.',
      seccion: 'Identidad',
      obligatorio: true,
      max: 30,
    },
    {
      nombre: 'usuario_rol',
      etiqueta: 'Rol',
      tipo: 'opcion',
      descripcion: 'Superadmin, Admin u Operario (RO01-C).',
      seccion: 'Rol y permisos',
      obligatorio: true,
      opciones: [
        { valor: 'superadmin', texto: 'Superadmin' },
        { valor: 'admin', texto: 'Admin' },
        { valor: 'operario', texto: 'Operario' },
      ],
    },
    {
      nombre: 'organizacion_id',
      etiqueta: 'Organización',
      tipo: 'referencia',
      referencia: 'organizaciones',
      descripcion: 'Admin y Operario pertenecen a una sola (RL02-B).',
      seccion: 'Rol y permisos',
    },
    {
      nombre: 'usuario_estado',
      etiqueta: 'Estado',
      tipo: 'opcion',
      descripcion: 'Pendiente: Admin creado por otro Admin, espera al Superadmin (BC12).',
      seccion: 'Rol y permisos',
      opciones: [
        { valor: 'activo', texto: 'Activo' },
        { valor: 'pendiente', texto: 'Pendiente de aprobación' },
        { valor: 'inactivo', texto: 'Desactivado' },
      ],
    },
    {
      nombre: 'usuario_plantillas',
      etiqueta: 'Plantillas',
      tipo: 'texto',
      descripcion: 'Ids de las plantillas asignadas (MP42-A).',
      seccion: 'Rol y permisos',
    },
    {
      nombre: 'usuario_permisos_sumados',
      etiqueta: 'Permisos sumados',
      tipo: 'texto',
      descripcion: 'Ajuste manual: grupo:nivel sumados (no vencen, BA11-A).',
      seccion: 'Rol y permisos',
    },
    {
      nombre: 'usuario_permisos_quitados',
      etiqueta: 'Permisos quitados',
      tipo: 'texto',
      descripcion: 'Ajuste manual: grupo:nivel quitados.',
      seccion: 'Rol y permisos',
    },
  ],
};

// @ts-check
/**
 * Campos de Licencia (LI43-A, docs/srs/LIC.md §3). De acá salen formulario, ficha, columnas,
 * validación y ENTITIES.md (AT05-A). El estado de vencimiento NO es un campo: se calcula al
 * mostrar (LI44-A, `services/licenciaEstado.service.js`).
 */

/** @typedef {import('../../../shared/core/campos.js').ModeloEntidad} ModeloEntidad */

const esSuscripcion = (/** @type {Record<string, any>} */ v) => v.licencia_tipo === 'suscripcion';

/** @type {ModeloEntidad} */
export const LICENCIA = {
  nombre: 'Licencia',
  coleccion: 'licencias',
  descripcion:
    'Software que la organización compró: qué producto, cuántos puestos cubre y, si es una suscripción, cuándo vence.',
  deOrganizacion: true,
  secciones: ['Producto', 'Vencimiento', 'Notas'],
  campos: [
    {
      nombre: 'licencia_producto',
      etiqueta: 'Producto',
      tipo: 'texto',
      descripcion: 'Producto y edición.',
      seccion: 'Producto',
      obligatorio: true,
      min: 1,
      max: 120,
      listado: true,
      ayuda: 'Por ejemplo: «Antivirus X Empresas».',
    },
    {
      nombre: 'licencia_tipo',
      etiqueta: 'Tipo',
      tipo: 'opcion',
      descripcion: 'Perpetua o suscripción.',
      seccion: 'Producto',
      obligatorio: true,
      opciones: [
        { valor: 'suscripcion', texto: 'Suscripción' },
        { valor: 'perpetua', texto: 'Perpetua' },
      ],
      listado: true,
    },
    {
      nombre: 'licencia_cantidad',
      etiqueta: 'Cantidad',
      tipo: 'entero',
      descripcion: 'Puestos o equipos que cubre.',
      seccion: 'Producto',
      obligatorio: true,
      min: 1,
      listado: true,
      porDefecto: 1,
    },
    {
      nombre: 'proveedor_id',
      etiqueta: 'Proveedor',
      tipo: 'referencia',
      referencia: 'proveedores',
      descripcion: 'A quién se le compró. Debe existir y no estar de baja.',
      seccion: 'Producto',
      listado: true,
    },
    {
      nombre: 'licencia_vencimiento',
      etiqueta: 'Vencimiento',
      tipo: 'fecha',
      descripcion: 'Obligatorio en las suscripciones; vacío en las perpetuas.',
      seccion: 'Vencimiento',
      obligatorio: esSuscripcion,
      aplica: esSuscripcion,
      listado: true,
      mono: true,
    },
    {
      nombre: 'licencia_renovacion_automatica',
      etiqueta: 'Renovación automática',
      tipo: 'siNo',
      descripcion: 'Si se renueva sola. Solo aplica a las suscripciones.',
      seccion: 'Vencimiento',
      aplica: esSuscripcion,
      porDefecto: false,
    },
    {
      nombre: 'licencia_notas',
      etiqueta: 'Notas',
      tipo: 'textoLargo',
      descripcion: 'Notas libres (sin contraseñas, CR02-B).',
      seccion: 'Notas',
      max: 2000,
      alPie: true,
      avisarContrasena: true,
    },
  ],
};

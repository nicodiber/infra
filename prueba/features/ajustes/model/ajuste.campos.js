// @ts-check
/**
 * Campos de Ajuste de vencimiento (MA45-A, AG04-A): cuántos días antes de vencer algo pasa a
 * «Por vencer», por tipo de vencimiento. En la ola 0 hay un solo tipo: licencia (30 días,
 * DU55-A). Los tipos nuevos (dominio, certificado…) se suman en la ola 1 con la agenda.
 */

/** @type {import('../../../shared/core/campos.js').ModeloEntidad} */
export const AJUSTE = {
  nombre: 'Ajuste de vencimiento',
  coleccion: 'ajustes',
  descripcion:
    'Anticipación con la que un vencimiento pasa a «Por vencer», por tipo. Es del sistema, no de una organización.',
  deOrganizacion: false,
  secciones: ['Anticipación'],
  campos: [
    {
      nombre: 'ajuste_tipo',
      etiqueta: 'Tipo de vencimiento',
      tipo: 'opcion',
      descripcion: 'Qué vence. En la ola 0, solo «licencia».',
      seccion: 'Anticipación',
      obligatorio: true,
      opciones: [{ valor: 'licencia', texto: 'Licencia' }],
      listado: true,
    },
    {
      nombre: 'ajuste_anticipacion_dias',
      etiqueta: 'Anticipación (días)',
      tipo: 'entero',
      descripcion: 'Días antes del vencimiento en que pasa a «Por vencer». Inicial: 30 (DU55-A).',
      seccion: 'Anticipación',
      obligatorio: true,
      min: 0,
      max: 365,
      listado: true,
      porDefecto: 30,
    },
  ],
};

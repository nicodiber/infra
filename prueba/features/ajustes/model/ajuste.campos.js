// @ts-check
/**
 * Campos de Ajuste de vencimiento (MA45-A, AG04-A): cuántos días antes de vencer algo pasa a
 * «Por vencer», por tipo de vencimiento. Tipos: licencia (30 días, DU55-A) y, desde la tanda 1.2, dominio
 * (todos los tipos de Dominios y servicios, DM91) y credencial (CR93).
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
      descripcion: 'Qué vence: licencia, dominio o servicio (tanda 1.2) y credencial (tanda 1.2).',
      seccion: 'Anticipación',
      obligatorio: true,
      opciones: [
        { valor: 'licencia', texto: 'Licencia' },
        { valor: 'dominio', texto: 'Dominio o servicio' },
        { valor: 'credencial', texto: 'Credencial' },
      ],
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

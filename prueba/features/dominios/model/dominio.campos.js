// @ts-check
/**
 * Campos de Dominio o servicio (F-060, docs/srs/DOM.md §3). De acá salen formulario, ficha,
 * columnas, validación y ENTITIES.md (AT05-A). El estado de vencimiento NO es un campo: se
 * calcula al mostrar (`services/dominioEstado.service.js`). Las contraseñas de los paneles van
 * en una credencial vinculada, nunca acá (CN44-A, CR02-B).
 */

/** @typedef {import('../../../shared/core/campos.js').ModeloEntidad} ModeloEntidad */

/** @type {ModeloEntidad} */
export const DOMINIO = {
  nombre: 'Dominio o servicio',
  coleccion: 'dominios',
  descripcion:
    'Dominios, DNS, hosting, certificados SSL y correo de la organización: quién los provee y cuándo vencen.',
  deOrganizacion: true,
  secciones: ['Identificación y titularidad', 'Delegación y vigencia', 'Notas'],
  campos: [
    {
      nombre: 'dominio_nombre',
      etiqueta: 'Nombre o dominio',
      tipo: 'texto',
      descripcion: 'Dominio o nombre del servicio.',
      seccion: 'Identificación y titularidad',
      obligatorio: true,
      min: 1,
      max: 200,
      listado: true,
      mono: true,
      ayuda: 'Por ejemplo: «ejemplo-demo.com.ar» o «*.ejemplo-demo.com.ar».',
    },
    {
      nombre: 'dominio_tipo',
      etiqueta: 'Tipo de servicio',
      tipo: 'opcion',
      descripcion: 'Dominio, DNS, hosting, certificado SSL o correo (DM90).',
      seccion: 'Identificación y titularidad',
      obligatorio: true,
      opciones: [
        { valor: 'dominio', texto: 'Dominio' },
        { valor: 'dns', texto: 'DNS' },
        { valor: 'hosting', texto: 'Hosting' },
        { valor: 'ssl', texto: 'Certificado SSL' },
        { valor: 'correo', texto: 'Correo' },
      ],
      listado: true,
    },
    {
      nombre: 'proveedor_id',
      etiqueta: 'Proveedor o registrante',
      tipo: 'referencia',
      referencia: 'proveedores',
      descripcion: 'Quién lo provee o lo registra. Opcional (DM94).',
      seccion: 'Identificación y titularidad',
      listado: true,
    },
    {
      nombre: 'dominio_titular',
      etiqueta: 'Titular registrado',
      tipo: 'texto',
      descripcion: 'A nombre de quién está.',
      seccion: 'Identificación y titularidad',
      max: 120,
      listado: true,
    },
    {
      nombre: 'dominio_dns_delegado',
      etiqueta: 'DNS delegado en',
      tipo: 'texto',
      descripcion: 'Dónde está delegado el DNS.',
      seccion: 'Delegación y vigencia',
      max: 120,
    },
    {
      nombre: 'dominio_vencimiento',
      etiqueta: 'Vencimiento',
      tipo: 'fecha',
      descripcion: 'Cuándo vence. Vacío = sin vencimiento (p. ej. un DNS).',
      seccion: 'Delegación y vigencia',
      listado: true,
      mono: true,
    },
    {
      nombre: 'dominio_renovacion',
      etiqueta: 'Renovación',
      tipo: 'opcion',
      descripcion: 'Si se renueva a mano o sola.',
      seccion: 'Delegación y vigencia',
      opciones: [
        { valor: 'manual', texto: 'Manual' },
        { valor: 'automatica', texto: 'Automática' },
      ],
    },
    {
      nombre: 'dominio_notas',
      etiqueta: 'Registros clave y observaciones',
      tipo: 'textoLargo',
      descripcion: 'Notas libres (sin contraseñas: avisa si parece una, CR02-B).',
      seccion: 'Notas',
      max: 2000,
      alPie: true,
      avisarContrasena: true,
    },
  ],
};

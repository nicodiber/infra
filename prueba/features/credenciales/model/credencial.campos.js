// @ts-check
/**
 * Campos de Credencial (F-020, docs/srs/CRED.md §3). El SECRETO NO es un campo: vive en la
 * colección `secretos`, aparte (D-014, CD01-A), y nunca pasa por formularios, fichas, listados,
 * búsquedas ni historial generados desde acá. `CAMPO_CAMBIO_SECRETO` es solo una marca que
 * cambia cuando cambia el secreto, para que el historial diga «Secreto: cambió» (SI01-A).
 */

/** @typedef {import('../../../shared/core/campos.js').ModeloEntidad} ModeloEntidad */

/** Marca interna (no es un campo del modelo): cambia con cada secreto nuevo. */
export const CAMPO_CAMBIO_SECRETO = 'credencial_secreto_cambio';

/** Etiqueta de la marca en el historial. */
export const SECRETOS_HISTORIAL = { [CAMPO_CAMBIO_SECRETO]: 'Secreto' };

/** @type {ModeloEntidad} */
export const CREDENCIAL = {
  nombre: 'Credencial',
  coleccion: 'credenciales',
  descripcion:
    'Accesos de la organización (consolas, paneles, VPN, Wi-Fi). El secreto queda oculto y cada vez que alguien lo ve queda registrado.',
  deOrganizacion: true,
  secciones: ['Identificación', 'Acceso', 'Notas'],
  campos: [
    {
      nombre: 'credencial_nombre',
      etiqueta: 'Nombre descriptivo',
      tipo: 'texto',
      descripcion: 'Cómo se la reconoce.',
      seccion: 'Identificación',
      obligatorio: true,
      min: 1,
      max: 120,
      listado: true,
      ayuda: 'Por ejemplo: «iDRAC SRV-01» o «VPN Oficina».',
    },
    {
      nombre: 'credencial_tipo',
      etiqueta: 'Tipo',
      tipo: 'opcion',
      descripcion: 'Categoría (CR90): los de Stitch más Panel web, Correo y Otra.',
      seccion: 'Identificación',
      obligatorio: true,
      opciones: [
        { valor: 'consola', texto: 'iLO / iDRAC' },
        { valor: 'dominio', texto: 'Dominio / NIC' },
        { valor: 'vpn', texto: 'VPN' },
        { valor: 'wifi', texto: 'Wi-Fi' },
        { valor: 'firewall', texto: 'Firewall / Switch' },
        { valor: 'panel', texto: 'Panel web' },
        { valor: 'correo', texto: 'Correo' },
        { valor: 'otra', texto: 'Otra' },
      ],
      listado: true,
    },
    {
      nombre: 'dominio_id',
      etiqueta: 'Dominio o servicio',
      tipo: 'referencia',
      referencia: 'dominios',
      descripcion: 'Dominio o servicio al que da acceso, de la misma organización (CN44-A).',
      seccion: 'Identificación',
    },
    {
      nombre: 'credencial_usuario',
      etiqueta: 'Usuario',
      tipo: 'texto',
      descripcion: 'Usuario de acceso. En Wi-Fi, el nombre de la red.',
      seccion: 'Acceso',
      obligatorio: true,
      min: 1,
      max: 120,
      listado: true,
      mono: true,
    },
    {
      nombre: 'credencial_acceso',
      etiqueta: 'Host o URL de acceso',
      tipo: 'texto',
      descripcion: 'Dónde se usa.',
      seccion: 'Acceso',
      max: 300,
      mono: true,
    },
    {
      nombre: 'credencial_vencimiento',
      etiqueta: 'Vencimiento',
      tipo: 'fecha',
      descripcion: 'Cuándo hay que cambiarla. Vacío = sin vencimiento (CR93).',
      seccion: 'Acceso',
      listado: true,
      mono: true,
    },
    {
      nombre: 'credencial_notas',
      etiqueta: 'Notas y política de rotación',
      tipo: 'textoLargo',
      descripcion: 'Notas libres, nunca el secreto (avisa si parece una contraseña, CR02-B).',
      seccion: 'Notas',
      max: 2000,
      alPie: true,
      avisarContrasena: true,
    },
  ],
};

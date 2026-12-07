// @ts-check
/**
 * Definición del menú, con los ítems del sidebar de Stitch (corrección de la prueba de la
 * v0.12.1): Global aparte (DV02-B), los módulos de la organización y, abajo, Solicitudes y
 * Usuarios. Cada módulo dice qué grupo de permisos lo habilita (MP41-A, MG82-A).
 * `disponible: false` = «Próximamente» (CN41-A).
 */

/** @typedef {import('../shared/core/permisos.js').Grupo} Grupo */
/** @typedef {import('../shared/core/permisos.js').Accion} Accion */

/**
 * @typedef {object} ModuloMenu
 * @property {string} id También es el segmento de la URL.
 * @property {string} titulo
 * @property {string} icono
 * @property {Grupo | null} grupo null = sin grupo (Inicio, Solicitudes, Usuarios).
 * @property {boolean} disponible
 * @property {Accion} [accion] Acción que habilita el módulo, si no es «ver» (Usuarios:
 *   `gestionarUsuarios`; quedan fuera de los grupos, MG63-A).
 */

/** @param {string} id @param {string} titulo @param {string} icono @param {Grupo | null} grupo */
const prox = (id, titulo, icono, grupo) => ({ id, titulo, icono, grupo, disponible: false });

/** Módulos de una organización, en el orden del sidebar de Stitch. */
/** @type {ModuloMenu[]} */
export const MODULOS_ORGANIZACION = [
  { id: 'inicio', titulo: 'Inicio', icono: 'tablero', grupo: null, disponible: true },
  prox('sedes', 'Sedes', 'ubicacion', 'ubicacion'),
  prox('salas', 'Salas', 'sala', 'ubicacion'),
  prox('racks', 'Racks', 'racks', 'ubicacion'),
  prox('isp', 'Enlaces ISP', 'global', 'red'),
  prox('red', 'Red y puertos', 'red', 'red'),
  prox('vlans', 'VLANs', 'vlan', 'red'),
  prox('servidores', 'Servidores', 'almacenamiento', 'equipos'),
  {
    id: 'proveedores',
    titulo: 'Proveedores',
    icono: 'empresa',
    grupo: 'licencias',
    disponible: true,
  },
  prox('personas', 'Personas', 'grupo', 'personas'),
  prox('equipos', 'Equipos', 'pc', 'equipos'),
  prox('impresoras', 'Impresoras', 'impresora', 'equipos'),
  prox('camaras', 'Cámaras y NVR', 'camara', 'equipos'),
  {
    id: 'dominios',
    titulo: 'Dominios y servicios',
    icono: 'dominio',
    grupo: 'licencias',
    disponible: true,
  },
  {
    id: 'licencias',
    titulo: 'Licencias',
    icono: 'verificado',
    grupo: 'licencias',
    disponible: true,
  },
  {
    id: 'credenciales',
    titulo: 'Credenciales',
    icono: 'llave',
    grupo: 'accesos',
    disponible: true,
  },
  prox('configuraciones', 'Configuraciones', 'configuracion', 'equipos'),
];

/**
 * Abajo del menú (Stitch): Solicitudes y Usuarios. Fuera de los grupos (MG63-A): Solicitudes
 * la ve cualquiera (el Operario, solo las suyas); Usuarios, solo quien gestiona usuarios.
 * @type {ModuloMenu[]}
 */
export const MODULOS_ADMINISTRACION = [
  { id: 'solicitudes', titulo: 'Solicitudes', icono: 'bandeja', grupo: null, disponible: true },
  {
    id: 'usuarios',
    titulo: 'Usuarios',
    icono: 'usuarios',
    grupo: null,
    disponible: true,
    accion: 'gestionarUsuarios',
  },
];

/**
 * Pantallas globales: solo el superadmin (docs/permisos.md, «Menú Global»). No todas van en el
 * sidebar: Licencias globales y Catálogos se abren desde las tarjetas de Organizaciones
 * (prueba de la v0.13.0); acá quedan para las rutas.
 */
/** @type {ModuloMenu[]} */
export const MODULOS_GLOBAL = [
  {
    id: 'organizaciones',
    titulo: 'Organizaciones',
    icono: 'organizaciones',
    grupo: null,
    disponible: true,
  },
  { id: 'licencias', titulo: 'Licencias', icono: 'verificado', grupo: null, disponible: true },
  {
    id: 'dominios',
    titulo: 'Dominios y servicios',
    icono: 'dominio',
    grupo: null,
    disponible: true,
  },
  { id: 'solicitudes', titulo: 'Solicitudes', icono: 'bandeja', grupo: null, disponible: true },
  { id: 'usuarios', titulo: 'Usuarios', icono: 'usuarios', grupo: null, disponible: true },
  { id: 'catalogos', titulo: 'Catálogos', icono: 'cable', grupo: null, disponible: false },
  { id: 'ajustes', titulo: 'Ajustes', icono: 'ajustes', grupo: null, disponible: true },
];

/** Sidebar del superadmin, sin títulos de sección (Stitch): arriba Organizaciones. */
export const MENU_SUPERADMIN_ARRIBA = MODULOS_GLOBAL.filter((m) => m.id === 'organizaciones');

/** Sidebar del superadmin, al pie: Solicitudes, Usuarios y Ajustes. */
export const MENU_SUPERADMIN_ABAJO = ['solicitudes', 'usuarios', 'ajustes'].map(
  (id) => /** @type {ModuloMenu} */ (MODULOS_GLOBAL.find((m) => m.id === id)),
);

// @ts-check
/**
 * Definición del menú: un único menú plano por organización y uno Global aparte (DV02-B).
 * Cada módulo dice a qué grupo de permisos pertenece (MP41-A; la asignación es una lectura de
 * las olas, Abierto en docs/permisos.md). `disponible: false` = «Próximamente» (CN41-A).
 */

/** @typedef {import('../shared/core/permisos.js').Grupo} Grupo */

/**
 * @typedef {object} ModuloMenu
 * @property {string} id También es el segmento de la URL.
 * @property {string} titulo
 * @property {string} icono
 * @property {Grupo | null} grupo null = siempre visible (Inicio).
 * @property {boolean} disponible
 */

/** @type {ModuloMenu[]} */
export const MODULOS_ORGANIZACION = [
  { id: 'inicio', titulo: 'Inicio', icono: 'inicio', grupo: null, disponible: true },
  { id: 'licencias', titulo: 'Licencias', icono: 'licencia', grupo: 'licencias', disponible: true },
  {
    id: 'proveedores',
    titulo: 'Proveedores',
    icono: 'proveedor',
    grupo: 'licencias',
    disponible: true,
  },
  {
    id: 'sedes',
    titulo: 'Sedes y salas',
    icono: 'edificio',
    grupo: 'ubicacion',
    disponible: false,
  },
  { id: 'racks', titulo: 'Racks', icono: 'rack', grupo: 'ubicacion', disponible: false },
  { id: 'red', titulo: 'Red', icono: 'red', grupo: 'red', disponible: false },
  {
    id: 'servidores',
    titulo: 'Servidores',
    icono: 'servidor',
    grupo: 'equipos',
    disponible: false,
  },
  { id: 'personas', titulo: 'Personas', icono: 'persona', grupo: 'personas', disponible: false },
  {
    id: 'credenciales',
    titulo: 'Credenciales',
    icono: 'candado',
    grupo: 'accesos',
    disponible: false,
  },
  {
    id: 'procedimientos',
    titulo: 'Procedimientos',
    icono: 'libro',
    grupo: 'conocimiento',
    disponible: false,
  },
];

/** Menú Global: solo el superadmin (docs/permisos.md, «Menú Global»). */
/** @type {ModuloMenu[]} */
export const MODULOS_GLOBAL = [
  {
    id: 'organizaciones',
    titulo: 'Organizaciones',
    icono: 'edificio',
    grupo: null,
    disponible: true,
  },
  { id: 'licencias', titulo: 'Licencias', icono: 'licencia', grupo: null, disponible: true },
  { id: 'ajustes', titulo: 'Ajustes', icono: 'ajustes', grupo: null, disponible: true },
  { id: 'catalogos', titulo: 'Catálogos', icono: 'libro', grupo: null, disponible: false },
];

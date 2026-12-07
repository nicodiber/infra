// @ts-check
/**
 * Sesión simulada de la ola 0 (MA41-A): no hay ingreso real; se elige con qué rol mirar la app.
 * Usuarios y organización son FICTICIOS. El rol elegido se recuerda como preferencia
 * (localStorage solo para preferencias, nunca datos).
 */

/**
 * @typedef {import('./permisos.js').UsuarioPermisos & {
 *   usuario_nombre: string, usuario_login: string, usuario_clave_demo: string
 * }} UsuarioSesion
 * `usuario_login` y `usuario_clave_demo`: ingreso FICTICIO de la demo en Pages (OL70-B). No es
 * seguridad: están en el código publicado y se muestran en la pantalla de ingreso. El ingreso
 * real llega con el servidor (F-001).
 */

export const ORGANIZACION_DEMO = { id: 'org-demo-1', nombre: 'Organización de ejemplo' };

/**
 * Un usuario por rol. El operario tiene la plantilla «Técnico de campo» y, sumado a mano,
 * «cargar» en «Licencias, proveedores y dominios», para probar Licencias (LIC.md §9.5).
 */
/** @type {UsuarioSesion[]} */
export const USUARIOS_SIMULADOS = [
  {
    id: 'usr-demo-superadmin',
    usuario_nombre: 'Sofía (Superadmin)',
    usuario_login: 'sofia',
    usuario_clave_demo: 'demo-superadmin',
    usuario_rol: 'superadmin',
    organizacion_id: null,
    usuario_estado: 'activo',
  },
  {
    id: 'usr-demo-admin',
    usuario_nombre: 'Andrés (Admin)',
    usuario_login: 'andres',
    usuario_clave_demo: 'demo-admin',
    usuario_rol: 'admin',
    organizacion_id: ORGANIZACION_DEMO.id,
    usuario_estado: 'activo',
  },
  {
    id: 'usr-demo-operario',
    usuario_nombre: 'Olga (Operario)',
    usuario_login: 'olga',
    usuario_clave_demo: 'demo-operario',
    usuario_rol: 'operario',
    organizacion_id: ORGANIZACION_DEMO.id,
    usuario_estado: 'activo',
    usuario_plantillas: ['plantilla-tecnico-campo'],
    usuario_permisos_sumados: ['licencias:cargar'],
  },
];

const CLAVE_PREFERENCIA = 'infradoc.sesionSimulada';

/**
 * @typedef {object} Preferencias Lo mínimo de localStorage (inyectable en pruebas).
 * @property {(clave: string) => string | null} getItem
 * @property {(clave: string, valor: string) => void} setItem
 */

/**
 * @param {{ usuarios?: UsuarioSesion[], preferencias?: Preferencias | null }} [config]
 */
export function crearSesion({ usuarios = USUARIOS_SIMULADOS, preferencias = null } = {}) {
  const guardado = preferencias?.getItem(CLAVE_PREFERENCIA);
  let actual = usuarios.find((u) => u.id === guardado) ?? usuarios[0];
  /** @type {Set<(u: UsuarioSesion) => void>} */
  const oyentes = new Set();
  return {
    usuarios,
    /** @returns {UsuarioSesion} */
    actual: () => actual,
    /** ¿Ya ingresó alguien en este navegador? (se recuerda como preferencia) */
    ingresado: () => Boolean(guardado && usuarios.some((u) => u.id === guardado)),
    /**
     * Ingreso ficticio (OL70-B): usuario y contraseña de ejemplo. Devuelve el usuario o null.
     * @param {string} login @param {string} clave
     */
    ingresar(login, clave) {
      const u = usuarios.find(
        (x) => x.usuario_login === login.trim().toLowerCase() && x.usuario_clave_demo === clave,
      );
      if (!u || u.usuario_estado !== 'activo') return null; // desactivado o pendiente: no entra
      this.cambiar(u.id);
      return u;
    },
    /** Sale: olvida el usuario en este navegador (la próxima carga pide ingresar). */
    salir() {
      preferencias?.setItem(CLAVE_PREFERENCIA, '');
    },
    /** @param {string} id */
    cambiar(id) {
      const u = usuarios.find((x) => x.id === id);
      if (!u) throw new Error(`No existe el usuario simulado ${id}.`);
      actual = u;
      preferencias?.setItem(CLAVE_PREFERENCIA, id);
      oyentes.forEach((fn) => fn(u));
    },
    /** @param {(u: UsuarioSesion) => void} fn @returns {() => void} para dejar de escuchar */
    alCambiar(fn) {
      oyentes.add(fn);
      return () => oyentes.delete(fn);
    },
  };
}

/** @typedef {ReturnType<typeof crearSesion>} Sesion */

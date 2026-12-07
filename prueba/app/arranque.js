// @ts-check
/**
 * Arranque de la app: almacén + migraciones + datos de ejemplo, sesión simulada, marco, menú,
 * rutas y métricas. Las decisiones de qué se ve salen SIEMPRE de `puede()` (MP41-A).
 */
import { h } from '../shared/utils/h.js';
import { Select } from '../shared/ui/atoms/Select.atom.js';
import { Boton } from '../shared/ui/atoms/Boton.atom.js';
import { crearAlmacen, motorIndexedDB } from '../shared/data/almacen.js';
import { cargarDemo, demoCargada } from '../shared/data/demo.js';
import { ejecutarMigraciones } from '../shared/core/migraciones.js';
import { crearSesion, USUARIOS_SIMULADOS } from '../shared/core/sesion.js';
import { puede } from '../shared/core/permisos.js';
import { iniciarMetricas, registrar } from '../shared/core/metricas.js';
import { hoyISO } from '../shared/utils/fechas.js';
import { crearRepoLicencias } from '../features/licencias/services/licencias.repo.js';
import { crearRepoProveedores } from '../features/proveedores/services/proveedores.repo.js';
import { crearRepoOrganizaciones } from '../features/organizaciones/services/organizaciones.repo.js';
import { crearRepoAjustes } from '../features/ajustes/services/ajustes.repo.js';
import { crearRepoUsuarios } from '../features/usuarios/services/usuarios.repo.js';
import { crearRepoSolicitudes } from '../features/solicitudes/services/solicitudes.repo.js';
import { crearRepoDominios } from '../features/dominios/services/dominios.repo.js';
import { crearRepoCredenciales } from '../features/credenciales/services/credenciales.repo.js';
import { crearMarco } from './marco.js';
import { crearRouter, parsearHash } from './router.js';
import { crearRutas } from './rutas.js';
import {
  MODULOS_ORGANIZACION,
  MODULOS_ADMINISTRACION,
  MENU_SUPERADMIN_ARRIBA,
  MENU_SUPERADMIN_ABAJO,
} from './menu.js';
import { VistaNoEncontrada } from './vistas.js';
import { PantallaIngreso } from './Ingreso.js';

/** @typedef {import('./menu.js').ModuloMenu} ModuloMenu */
/** @typedef {import('./marco.js').EstadoModulo} EstadoModulo */
/** @typedef {import('./contexto.js').ContextoVista} ContextoVista */

const URL_DEMO = './datos-demo/infradoc-demo.json';
/** @type {Record<string, string>} */
const NOMBRES_USUARIO = Object.fromEntries(USUARIOS_SIMULADOS.map((u) => [u.id, u.usuario_nombre]));

async function arrancar() {
  const almacen = crearAlmacen({ motor: motorIndexedDB() });
  await ejecutarMigraciones(almacen);
  if (!(await demoCargada(almacen))) {
    await cargarDemo(almacen, { url: URL_DEMO, hoy: hoyISO() }).catch((e) => console.warn(e));
  }
  const repos = {
    licencias: crearRepoLicencias(almacen),
    proveedores: crearRepoProveedores(almacen),
    organizaciones: crearRepoOrganizaciones(almacen),
    ajustes: crearRepoAjustes(almacen),
    usuarios: crearRepoUsuarios(almacen),
    dominios: crearRepoDominios(almacen),
    credenciales: crearRepoCredenciales(almacen),
    solicitudes: /** @type {any} */ (null),
  };
  repos.solicitudes = crearRepoSolicitudes(almacen, { usuarios: repos.usuarios });
  await repos.usuarios.asegurarIniciales(USUARIOS_SIMULADOS);
  const sesion = crearSesion({ preferencias: localStorage });
  /**
   * Los usuarios de la sesión toman rol, estado y permisos de lo guardado (la pantalla de
   * Usuarios y las solicitudes aprobadas los cambian). La clave de la demo sigue en sesion.js.
   */
  async function sincronizarSesion() {
    const guardados = await repos.usuarios.todosParaSesion();
    for (const u of sesion.usuarios) {
      const g = guardados.find((x) => x.id === u.id);
      if (!g) continue;
      Object.assign(u, {
        usuario_nombre: g.usuario_nombre,
        usuario_estado: g.usuario_estado,
        usuario_plantillas: g.usuario_plantillas ?? [],
        usuario_permisos_sumados: g.usuario_permisos_sumados ?? [],
        usuario_permisos_quitados: g.usuario_permisos_quitados ?? [],
      });
    }
    for (const g of guardados) NOMBRES_USUARIO[String(g.id)] = String(g.usuario_nombre);
  }
  await sincronizarSesion();
  // Ingreso ficticio de la demo (OL70-B): sin usuario elegido, primero la pantalla de ingreso.
  if (!sesion.ingresado()) {
    document.body.replaceChildren(PantallaIngreso(sesion, () => location.reload()));
    return;
  }
  iniciarMetricas({ rol: () => sesion.actual().usuario_rol });
  const marco = crearMarco();
  document.body.replaceChildren(marco.elemento);

  /** Organización que se está mirando (la del menú). */
  /** @type {{ id: string, nombre: string } | null} */
  let organizacion = null;

  /** Organización por defecto: la del usuario, o la primera (superadmin). */
  async function organizacionPorDefecto() {
    const u = sesion.actual();
    if (u.organizacion_id) return u.organizacion_id;
    const orgs = await repos.organizaciones.listar(u);
    return (
      orgs.sort((a, b) =>
        String(a.organizacion_nombre).localeCompare(String(b.organizacion_nombre)),
      )[0]?.id ?? null
    );
  }

  /** @param {string} id */
  async function elegirOrganizacion(id) {
    if (organizacion?.id === id) return organizacion;
    const u = sesion.actual();
    const r = await repos.organizaciones.obtener(u, id);
    if (!r || r.baja || !puede(u, 'ver', { grupo: null, organizacion_id: id })) return null;
    organizacion = { id, nombre: String(r.organizacion_nombre) };
    await dibujarMenu();
    return organizacion;
  }

  /** @param {ModuloMenu} m @param {boolean} global @param {Record<string, number>} cant @returns {EstadoModulo} */
  function estado(m, global, cant) {
    if (!m.disponible) return { estado: 'proximamente' };
    const sobre = { grupo: m.grupo, organizacion_id: global ? null : organizacion?.id };
    const accion = global ? 'verGlobal' : (m.accion ?? 'ver');
    if (!puede(sesion.actual(), accion, sobre)) return { estado: 'sinPermiso' };
    const cantidad = cant[m.id];
    if (m.id === 'solicitudes') return { estado: 'activo', cantidad: cantidad || undefined };
    if (cantidad === 0) return { estado: 'vacio' };
    return { estado: 'activo', cantidad };
  }

  async function dibujarMenu() {
    await sincronizarSesion();
    const u = sesion.actual();
    const verGlobal = puede(u, 'verGlobal');
    /** @type {Record<string, number>} */
    const org = {};
    /** @type {Record<string, number>} */
    const glob = {};
    if (organizacion) {
      const id = organizacion.id;
      // Si la renombraron, el menú y la cabecera muestran el nombre nuevo.
      const r = await repos.organizaciones.obtener(u, id);
      if (r) organizacion.nombre = String(r.organizacion_nombre);
      if (puede(u, 'ver', { grupo: 'licencias', organizacion_id: id })) {
        org.licencias = (await repos.licencias.listar(u, { organizacion_id: id })).length;
        org.proveedores = (await repos.proveedores.listar(u, { organizacion_id: id })).length;
        org.dominios = (await repos.dominios.listar(u, { organizacion_id: id })).length;
      }
      if (puede(u, 'ver', { grupo: 'accesos', organizacion_id: id })) {
        org.credenciales = (await repos.credenciales.listar(u, { organizacion_id: id })).length;
      }
    }
    const pendientes = (await repos.solicitudes.listar(u)).filter(
      (/** @type {any} */ x) =>
        x.solicitud_estado === 'pendiente' && (verGlobal || x.organizacion_id === organizacion?.id),
    ).length;
    org.solicitudes = pendientes;
    if (verGlobal) {
      glob.solicitudes = pendientes;
      glob.organizaciones = (await repos.organizaciones.listar(u)).length;
    }
    marco.dibujarMenu({
      organizacion,
      modulos: MODULOS_ORGANIZACION,
      estadoDe: (m) => estado(m, false, org),
      // El superadmin tiene Solicitudes y Usuarios en Global; los demás, abajo de su organización.
      administracion: verGlobal
        ? []
        : MODULOS_ADMINISTRACION.filter((m) =>
            puede(u, m.accion ?? 'ver', { organizacion_id: organizacion?.id }),
          ),
      estadoAdministracionDe: (m) => estado(m, false, org),
      global: verGlobal ? MENU_SUPERADMIN_ARRIBA : null,
      globalAbajo: verGlobal ? MENU_SUPERADMIN_ABAJO : [],
      estadoGlobalDe: (m) => estado(m, true, glob),
    });
    marco.marcarActivo(parsearHash(location.hash).ruta); // el menú nuevo conserva la marca
  }

  /**
   * @param {import('./router.js').Contexto} c
   * @param {boolean} global
   * @returns {Promise<ContextoVista | null>}
   */
  async function contexto(c, global) {
    if (!global && !(await elegirOrganizacion(c.params.org))) return null;
    return {
      usuario: sesion.actual(),
      organizacion: global ? null : organizacion,
      params: c.params,
      filtros: c.filtros,
      ruta: c.ruta,
      repos,
      hoy: hoyISO(),
      nombresUsuario: NOMBRES_USUARIO,
      ir: (ruta, filtros) => router.ir(ruta, filtros),
      cambiarFiltros: (f) => router.cambiarFiltros(f),
      proteger: (fn) => router.proteger(fn),
      alCambiarDatos: dibujarMenu,
      registrar,
      redibujar: () => router.redibujar(),
    };
  }

  const router = crearRouter({
    destino: marco.contenido,
    noEncontrada: VistaNoEncontrada,
    alCambiar: ({ ruta }) => marco.marcarActivo(ruta),
    rutas: [
      {
        patron: '/',
        vista: async () => {
          // Inicio del Superadmin = Organizaciones (Stitch orgs_organizaciones_superadmin).
          const id = puede(sesion.actual(), 'verGlobal') ? null : await organizacionPorDefecto();
          location.replace(id ? `#/org/${id}/inicio` : '#/global/organizaciones');
          return h('div');
        },
      },
      ...crearRutas({
        contexto,
        restablecerDemo: async () => {
          await cargarDemo(almacen, { url: URL_DEMO, hoy: hoyISO() });
          organizacion = null;
          location.hash = '#/';
          await dibujarMenu();
        },
      }),
    ],
  });

  marco.ponerAcciones(
    h(
      'label',
      { class: 'selector-sesion' },
      h('span', null, 'Ver como'),
      Select({
        nombre: 'sesion_simulada',
        valor: sesion.actual().id,
        opciones: sesion.usuarios.map((u) => ({ valor: u.id, texto: u.usuario_nombre })),
        alCambiar: (id) => sesion.cambiar(id),
      }),
      Boton({
        texto: 'Salir',
        icono: 'salir',
        variante: 'texto',
        alHacerClic: () => {
          sesion.salir();
          location.hash = '#/';
          location.reload();
        },
      }),
    ),
  );
  sesion.alCambiar(async (u) => {
    registrar('sesion_cambio_rol', { rol: u.usuario_rol });
    router.proteger(null);
    if (organizacion && !puede(u, 'ver', { grupo: null, organizacion_id: organizacion.id })) {
      organizacion = null;
      location.hash = '#/';
    }
    await dibujarMenu();
    await router.redibujar();
  });

  // Búsqueda básica (Ctrl K): va al listado de Licencias y pone el foco en el buscador (MA44-B).
  document.addEventListener('keydown', async (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'k') return;
    e.preventDefault();
    const destino = organizacion ? `#/org/${organizacion.id}/licencias` : '#/global/licencias';
    // Desde una ficha o un formulario también va al listado (la ruta exacta, no el prefijo).
    if (parsearHash(location.hash).ruta !== destino.slice(1)) location.hash = destino;
    setTimeout(
      () => /** @type {HTMLElement | null} */ (document.querySelector('[data-busqueda]'))?.focus(),
      150,
    );
  });

  await dibujarMenu();
  await router.iniciar();
}

arrancar().catch((error) => {
  console.error(error);
  document.body.replaceChildren(
    h(
      'p',
      { role: 'alert', style: 'padding: 24px' },
      `No se pudo iniciar Infradoc: ${String(error)}`,
    ),
  );
});

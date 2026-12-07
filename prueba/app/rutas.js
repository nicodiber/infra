// @ts-check
/**
 * Rutas de la app: qué vista se dibuja en cada URL. Las vistas de cada módulo viven en
 * `features/<módulo>/views/`; acá solo se conectan y se controla «ver» con `puede()`.
 */
import { h } from '../shared/utils/h.js';
import { puede } from '../shared/core/permisos.js';
import { MODULOS_ORGANIZACION, MODULOS_GLOBAL } from './menu.js';
import { VistaInicio, VistaEnConstruccion, VistaSinAcceso, VistaNoEncontrada } from './vistas.js';
import { VistaLicencias } from '../features/licencias/views/licencias.view.js';
import { VistaFichaLicencia } from '../features/licencias/views/licenciaFicha.view.js';
import { VistaFormLicencia } from '../features/licencias/views/licenciaForm.view.js';
import { VistaImportarLicencias } from '../features/licencias/views/importar.view.js';
import { vistasProveedores } from '../features/proveedores/views/proveedores.view.js';
import { vistasOrganizaciones } from '../features/organizaciones/views/organizaciones.view.js';
import { VistaAjustes } from '../features/ajustes/views/ajustes.view.js';
import { VistaUsuarios } from '../features/usuarios/views/usuarios.view.js';
import { VistaFormUsuario } from '../features/usuarios/views/usuarioForm.view.js';
import { VistaSolicitudes } from '../features/solicitudes/views/solicitudes.view.js';
import { VistaDominios } from '../features/dominios/views/dominios.view.js';
import { VistaFichaDominio } from '../features/dominios/views/dominioFicha.view.js';
import { VistaFormDominio } from '../features/dominios/views/dominioForm.view.js';
import { VistaCredenciales } from '../features/credenciales/views/credenciales.view.js';
import { VistaFichaCredencial } from '../features/credenciales/views/credencialFicha.view.js';
import { VistaFormCredencial } from '../features/credenciales/views/credencialForm.view.js';

/** @typedef {import('./contexto.js').ContextoVista} ContextoVista */
/** @typedef {import('./router.js').Contexto} ContextoRouter */
/** @typedef {(ctx: ContextoVista) => Node | Promise<Node>} Vista */

/**
 * @param {{ contexto: (c: ContextoRouter, global: boolean) => Promise<ContextoVista | null>,
 *   restablecerDemo: () => Promise<void> }} op
 *   `contexto` arma el contexto de la vista; null si la organización no existe o no se puede ver.
 * @returns {import('./router.js').DefinicionRuta[]}
 */
export function crearRutas({ contexto, restablecerDemo }) {
  /**
   * Ruta dentro de una organización, controlando el permiso «ver» del módulo.
   * @param {string} patron
   * @param {string} modulo
   * @param {Vista} vista
   */
  const deOrg = (patron, modulo, vista) => ({
    patron,
    vista: async (/** @type {ContextoRouter} */ c) => {
      const ctx = await contexto(c, false);
      if (!ctx) return VistaSinAcceso();
      const m = MODULOS_ORGANIZACION.find((x) => x.id === modulo);
      if (!m) return VistaNoEncontrada();
      if (!puede(ctx.usuario, 'ver', { grupo: m.grupo, organizacion_id: ctx.organizacion?.id })) {
        return VistaSinAcceso(ctx, m.grupo);
      }
      return vista(ctx);
    },
  });
  /**
   * Usuarios y Solicitudes de una organización: fuera de los grupos (MG63-A).
   * @param {string} patron @param {import('../shared/core/permisos.js').Accion} accion @param {Vista} vista
   */
  const deAdministracion = (patron, accion, vista) => ({
    patron,
    vista: async (/** @type {ContextoRouter} */ c) => {
      const ctx = await contexto(c, false);
      if (!ctx || !puede(ctx.usuario, accion, { organizacion_id: ctx.organizacion?.id })) {
        return VistaSinAcceso();
      }
      return vista(ctx);
    },
  });
  /** Ruta del menú Global: solo quien ve Global. @param {string} patron @param {Vista} vista */
  const deGlobal = (patron, vista) => ({
    patron,
    vista: async (/** @type {ContextoRouter} */ c) => {
      const ctx = await contexto(c, true);
      if (!ctx || !puede(ctx.usuario, 'verGlobal')) return VistaSinAcceso();
      return vista(ctx);
    },
  });

  return [
    deOrg('/org/:org/inicio', 'inicio', (ctx) =>
      VistaInicio(ctx.usuario, ctx.organizacion?.nombre ?? ''),
    ),
    deOrg('/org/:org/licencias', 'licencias', VistaLicencias),
    deOrg('/org/:org/licencias/nueva', 'licencias', VistaFormLicencia),
    deOrg('/org/:org/licencias/:id', 'licencias', VistaFichaLicencia),
    deOrg('/org/:org/licencias/:id/editar', 'licencias', VistaFormLicencia),
    deOrg('/org/:org/proveedores', 'proveedores', vistasProveedores.listado),
    deOrg('/org/:org/proveedores/nuevo', 'proveedores', vistasProveedores.formulario),
    deOrg('/org/:org/proveedores/:id', 'proveedores', vistasProveedores.ficha),
    deOrg('/org/:org/proveedores/:id/editar', 'proveedores', vistasProveedores.formulario),
    deOrg('/org/:org/dominios', 'dominios', VistaDominios),
    deOrg('/org/:org/dominios/nuevo', 'dominios', VistaFormDominio),
    deOrg('/org/:org/dominios/:id', 'dominios', VistaFichaDominio),
    deOrg('/org/:org/dominios/:id/editar', 'dominios', VistaFormDominio),
    deOrg('/org/:org/credenciales', 'credenciales', VistaCredenciales),
    deOrg('/org/:org/credenciales/nueva', 'credenciales', VistaFormCredencial),
    deOrg('/org/:org/credenciales/:id', 'credenciales', VistaFichaCredencial),
    deOrg('/org/:org/credenciales/:id/editar', 'credenciales', VistaFormCredencial),
    deAdministracion('/org/:org/solicitudes', 'ver', VistaSolicitudes),
    deAdministracion('/org/:org/usuarios', 'gestionarUsuarios', VistaUsuarios),
    deAdministracion('/org/:org/usuarios/nuevo', 'gestionarUsuarios', VistaFormUsuario),
    deAdministracion('/org/:org/usuarios/:id/editar', 'gestionarUsuarios', VistaFormUsuario),
    {
      patron: '/org/:org/:modulo',
      vista: async (c) => {
        const m = MODULOS_ORGANIZACION.find((x) => x.id === c.params.modulo);
        if (!m || m.disponible) return VistaNoEncontrada();
        return VistaEnConstruccion({ titulo: m.titulo, filtros: c.filtros, alFiltrar: () => {} });
      },
    },
    deGlobal('/global/licencias', VistaLicencias),
    deGlobal('/global/licencias/nueva', VistaFormLicencia),
    deGlobal('/global/licencias/importar', VistaImportarLicencias),
    deGlobal('/global/licencias/:id', VistaFichaLicencia),
    deGlobal('/global/licencias/:id/editar', VistaFormLicencia),
    deGlobal('/global/dominios', VistaDominios),
    deGlobal('/global/dominios/nuevo', VistaFormDominio),
    deGlobal('/global/dominios/:id', VistaFichaDominio),
    deGlobal('/global/dominios/:id/editar', VistaFormDominio),
    deGlobal('/global/organizaciones', vistasOrganizaciones.listado),
    deGlobal('/global/organizaciones/nuevo', vistasOrganizaciones.formulario),
    deGlobal('/global/organizaciones/:id', vistasOrganizaciones.ficha),
    deGlobal('/global/organizaciones/:id/editar', vistasOrganizaciones.formulario),
    deGlobal('/global/solicitudes', VistaSolicitudes),
    deGlobal('/global/usuarios', VistaUsuarios),
    deGlobal('/global/usuarios/nuevo', VistaFormUsuario),
    deGlobal('/global/usuarios/:id/editar', VistaFormUsuario),
    deGlobal('/global/ajustes', (ctx) => VistaAjustes(ctx, { restablecerDemo })),
    {
      patron: '/global/:modulo',
      vista: (c) => {
        const m = MODULOS_GLOBAL.find((x) => x.id === c.params.modulo);
        if (!m || m.disponible) return VistaNoEncontrada();
        return h('section', null, h('h1', null, m.titulo), h('p', null, 'Próximamente.'));
      },
    },
  ];
}

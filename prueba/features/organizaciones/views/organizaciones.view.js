// @ts-check
/**
 * Organizaciones (solo superadmin): es el INICIO del Superadmin, según la pantalla de Stitch
 * orgs_organizaciones_superadmin. Tarjetas de acceso a Licencias y a Dominios y servicios (globales) y a Catálogos
 * (F-073 a F-075, «Próximamente»), que salieron del sidebar (prueba de la v0.13.0), y el listado
 * con licencias, proveedores y vencimientos. El clic en una organización abre su Inicio; la
 * ficha queda en el enlace «Ficha» de cada fila.
 */
import { h } from '../../../shared/utils/h.js';
import { Boton } from '../../../shared/ui/atoms/Boton.atom.js';
import { Icono } from '../../../shared/ui/atoms/Icono.atom.js';
import { EtiquetaEstado } from '../../../shared/ui/atoms/EtiquetaEstado.atom.js';
import { puede } from '../../../shared/core/permisos.js';
import { crearVistasEntidad } from '../../../app/vistasEntidad.js';
import { estadoLicencia } from '../../licencias/services/licenciaEstado.service.js';
import { ORGANIZACION } from '../model/organizacion.campos.js';

/** @typedef {import('../../../app/contexto.js').ContextoVista} ContextoVista */

/** @param {Record<string, any>} f */
function celdaVencimientos(f) {
  if (f._vencidas) {
    return EtiquetaEstado({
      texto: `${f._vencidas} vencida${f._vencidas > 1 ? 's' : ''}`,
      estado: 'error',
    });
  }
  if (f._porVencer) return EtiquetaEstado({ texto: `${f._porVencer} vencen`, estado: 'aviso' });
  return EtiquetaEstado({ texto: 'Al día', estado: 'exito' });
}

/** Licencias y dominios de todas las organizaciones, contados al armar las filas (tarjetas). */
let totalLicencias = 0;
let totalDominios = 0;

const base = crearVistasEntidad({
  modelo: ORGANIZACION,
  repo: (ctx) => ctx.repos.organizaciones,
  base: () => '/global/organizaciones',
  titulo: 'Organizaciones',
  campoNombre: 'organizacion_nombre',
  // La baja de una organización arrastra todo lo suyo: llega con la organización completa (ola 1).
  puede: (ctx, accion) => accion === 'cargar' && puede(ctx.usuario, 'verGlobal'),
  columnasExtra: [
    { clave: '_licencias', titulo: 'Licencias', alinear: 'fin', mono: true },
    { clave: '_proveedores', titulo: 'Proveedores', alinear: 'fin', mono: true },
    { clave: '_venc', titulo: 'Vencimientos', celda: celdaVencimientos, orden: false },
    {
      clave: '_ficha',
      titulo: 'Ficha',
      orden: false,
      // El enlace no dispara el clic de la fila (que lleva al Inicio de la organización).
      celda: (f) =>
        h(
          'a',
          {
            href: `#/global/organizaciones/${encodeURIComponent(String(f.id))}`,
            onClick: (/** @type {Event} */ e) => e.stopPropagation(),
          },
          'Ficha',
        ),
    },
  ],
  rutaFila: (_ctx, f) => `/org/${encodeURIComponent(String(f.id))}/inicio`,
  completarFilas: async (ctx, filas) => {
    const lics = await ctx.repos.licencias.listar(ctx.usuario);
    totalLicencias = lics.length;
    totalDominios = (await ctx.repos.dominios.listar(ctx.usuario)).length;
    const provs = await ctx.repos.proveedores.listar(ctx.usuario);
    const anticipacion = await ctx.repos.ajustes.anticipacion('licencia');
    return filas.map((f) => {
      const propias = lics.filter((l) => l.organizacion_id === f.id);
      const estados = propias.map((l) => estadoLicencia(l, ctx.hoy, anticipacion));
      return {
        ...f,
        _licencias: propias.length,
        _proveedores: provs.filter((p) => p.organizacion_id === f.id).length,
        _vencidas: estados.filter((e) => e === 'vencida').length,
        _porVencer: estados.filter((e) => e === 'porVencer').length,
      };
    });
  },
  accionesFicha: async (ctx, r) => [
    Boton({ texto: 'Entrar', icono: 'derecha', alHacerClic: () => ctx.ir(`/org/${r.id}/inicio`) }),
  ],
});

/**
 * Tarjetas de acceso a lo global: Licencias de todas las organizaciones y Catálogos (F-073 a
 * F-075, todavía «Próximamente»).
 * @param {number} licencias Cantidad de licencias, para mostrarla en la tarjeta.
 * @param {number} dominios Cantidad de dominios y servicios.
 */
function SeccionAccesos(licencias, dominios) {
  return h(
    'section',
    { class: 'accesos accesos--arriba', 'aria-label': 'Accesos globales' },
    h(
      'ul',
      { class: 'accesos__lista' },
      h(
        'li',
        null,
        h(
          'a',
          { class: 'acceso acceso--enlace', href: '#/global/licencias' },
          Icono('verificado', { tamano: 24 }),
          h(
            'div',
            null,
            h('strong', null, 'Licencias'),
            h('span', { class: 'acceso__detalle' }, 'Las de todas las organizaciones.'),
          ),
          h('span', { class: 'acceso__marca' }, String(licencias)),
        ),
      ),
      h(
        'li',
        null,
        h(
          'a',
          { class: 'acceso acceso--enlace', href: '#/global/dominios' },
          Icono('dominio', { tamano: 24 }),
          h(
            'div',
            null,
            h('strong', null, 'Dominios y servicios'),
            h('span', { class: 'acceso__detalle' }, 'Dominios, DNS, SSL y correo de todas.'),
          ),
          h('span', { class: 'acceso__marca' }, String(dominios)),
        ),
      ),
      h(
        'li',
        { class: 'acceso acceso--inactivo', 'aria-disabled': 'true' },
        Icono('cable', { tamano: 24 }),
        h(
          'div',
          null,
          h('strong', null, 'Catálogos'),
          h(
            'span',
            { class: 'acceso__detalle' },
            'Cables, conectores, normas T568A/B y modelos de equipo.',
          ),
        ),
        h('span', { class: 'acceso__marca' }, 'Próximamente'),
      ),
    ),
  );
}

export const vistasOrganizaciones = {
  ...base,
  /** @param {ContextoVista} ctx */
  async listado(ctx) {
    const nodo = await base.listado(ctx);
    const licencias = totalLicencias; // lo dejó `completarFilas`: no se vuelve a leer
    // Las tarjetas van entre el encabezado y la tabla.
    const encabezado = nodo.firstElementChild;
    if (encabezado) encabezado.after(SeccionAccesos(licencias, totalDominios));
    else nodo.prepend(SeccionAccesos(licencias, totalDominios));
    return nodo;
  },
};

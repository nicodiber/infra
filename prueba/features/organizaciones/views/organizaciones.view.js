// @ts-check
/**
 * Organizaciones (menú Global, solo superadmin): es el INICIO del Superadmin, según la pantalla
 * de Stitch orgs_organizaciones_superadmin. Listado con licencias, proveedores y vencimientos
 * por organización (la columna de solicitudes llega con su pantalla), más los accesos a los Catálogos (F-073 a F-075), que Stitch no
 * tenía y por ahora son «Próximamente». «Entrar» abre la organización.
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

/** Catálogos compartidos por todas las organizaciones (F-073 a F-075). */
const CATALOGOS = [
  { titulo: 'Cables', detalle: 'Tipos y categorías (UTP, fibra, patch cords).', icono: 'cable' },
  { titulo: 'Conectores', detalle: 'RJ45, LC, SC y demás.', icono: 'red' },
  { titulo: 'Normas T568A/B', detalle: 'Orden de colores para armar fichas.', icono: 'libro' },
  {
    titulo: 'Modelos de equipo',
    detalle: 'Marcas y modelos con sus manuales.',
    icono: 'manual',
  },
];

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
  ],
  completarFilas: async (ctx, filas) => {
    const lics = await ctx.repos.licencias.listar(ctx.usuario);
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

/** Tarjetas de acceso a los Catálogos (todavía «Próximamente»). */
function SeccionCatalogos() {
  return h(
    'section',
    { class: 'accesos', 'aria-labelledby': 'titulo-catalogos' },
    h('h2', { id: 'titulo-catalogos', class: 'accesos__titulo' }, 'Catálogos'),
    h(
      'p',
      { class: 'accesos__ayuda' },
      'Datos compartidos por todas las organizaciones. Los administra el Superadmin.',
    ),
    h(
      'ul',
      { class: 'accesos__lista' },
      CATALOGOS.map((c) =>
        h(
          'li',
          { class: 'acceso acceso--inactivo', 'aria-disabled': 'true' },
          Icono(c.icono, { tamano: 24 }),
          h(
            'div',
            null,
            h('strong', null, c.titulo),
            h('span', { class: 'acceso__detalle' }, c.detalle),
          ),
          h('span', { class: 'acceso__marca' }, 'Próximamente'),
        ),
      ),
    ),
  );
}

export const vistasOrganizaciones = {
  ...base,
  /** @param {ContextoVista} ctx */
  async listado(ctx) {
    const nodo = await base.listado(ctx);
    nodo.append(SeccionCatalogos());
    return nodo;
  },
};

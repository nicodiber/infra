// @ts-check
/**
 * Listado de Licencias (HU-LIC-01, HU-LIC-02): la MISMA tabla dentro de una organización y en
 * Global (LI46-A, ADR-009). En Global lleva columna y filtro «Organización». Chips con
 * cantidades en vivo, búsqueda por producto y proveedor, y filtros guardados en la URL (RN-8).
 */
import { h } from '../../../shared/utils/h.js';
import { Boton } from '../../../shared/ui/atoms/Boton.atom.js';
import { Chip } from '../../../shared/ui/atoms/Chip.atom.js';
import { Campo } from '../../../shared/ui/atoms/Campo.atom.js';
import { Select } from '../../../shared/ui/atoms/Select.atom.js';
import { EtiquetaEstado } from '../../../shared/ui/atoms/EtiquetaEstado.atom.js';
import { Tabla } from '../../../shared/ui/organisms/Tabla.organism.js';
import { Listado, columnasDesdeModelo } from '../../../shared/ui/templates/Listado.template.js';
import { puede } from '../../../shared/core/permisos.js';
import { LICENCIA } from '../model/licencia.campos.js';
import { ESTADOS, estadoLicencia, contarPorEstado } from '../services/licenciaEstado.service.js';
import { buscarLicencias } from '../services/licenciaBusqueda.service.js';
import { datosDeApoyo, rutaBase } from './apoyo.js';

/** @typedef {import('../../../app/contexto.js').ContextoVista} ContextoVista */
/** @typedef {keyof typeof ESTADOS} ClaveEstado */

/** @param {ContextoVista} ctx */
export async function VistaLicencias(ctx) {
  const { usuario, organizacion, filtros } = ctx;
  const global = organizacion === null;
  const base = rutaBase(ctx);
  const apoyo = await datosDeApoyo(ctx);
  const filtroOrg = global ? (filtros.org ?? '') : organizacion.id;
  const verBajas = filtros.estado === 'baja';
  // «Todas» (también las dadas de baja, TF84) es el filtro predeterminado (prueba de la
  // v0.12.1); «Activas» deja afuera las dadas de baja.
  const verTodas = !filtros.estado || filtros.estado === 'todas';
  const verActivas = filtros.estado === 'activas';

  const todas = await ctx.repos.licencias.listar(usuario, {
    organizacion_id: filtroOrg || undefined,
    incluirBajas: true,
  });
  const cuenta = contarPorEstado(todas, ctx.hoy, apoyo.anticipacion);
  /** @type {Record<string, any>[]} */
  const conEstado = todas.map((l) => ({
    ...l,
    _estado: /** @type {ClaveEstado} */ (estadoLicencia(l, ctx.hoy, apoyo.anticipacion)),
  }));
  const claveFiltro = /** @type {ClaveEstado | undefined} */ (
    Object.keys(ESTADOS).find((k) => ESTADOS[/** @type {ClaveEstado} */ (k)].url === filtros.estado)
  );
  const visibles = buscarLicencias(
    conEstado.filter((l) =>
      verTodas
        ? true
        : verBajas
          ? Boolean(l.baja)
          : !l.baja && (verActivas || !claveFiltro || l._estado === claveFiltro),
    ),
    filtros.q ?? '',
    apoyo.nombresProveedor,
  ).sort((a, b) => String(a.licencia_producto).localeCompare(String(b.licencia_producto)));

  const puedeCargar = puede(usuario, 'cargar', {
    grupo: 'licencias',
    organizacion_id: global ? null : organizacion.id,
  });
  const nueva = puedeCargar
    ? Boton({
        texto: 'Nueva licencia',
        icono: 'agregar',
        variante: 'primario',
        alHacerClic: () => ctx.ir(`${base}/nueva`),
      })
    : null;

  /** @param {Record<string, string>} cambios */
  const filtrar = (cambios) => ctx.cambiarFiltros({ ...filtros, ...cambios });
  /**
   * Chip de filtro con el mismo color que la etiqueta de ese estado en la tabla.
   * @param {string} texto @param {number} n @param {string} v
   * @param {import('../../../shared/ui/atoms/Chip.atom.js').OpcionesChip['tono']} [tono]
   */
  const chip = (texto, n, v, tono) =>
    Chip({
      texto,
      cantidad: n,
      tono,
      seleccionado: (filtros.estado ?? '') === v,
      alHacerClic: () => filtrar({ estado: v }),
    });
  const chips = [
    chip('Todas', cuenta.todas, ''),
    chip('Activas', cuenta.activas, 'activas'),
    ...Object.entries(ESTADOS).map(([k, e]) =>
      chip(e.plural, cuenta[/** @type {ClaveEstado} */ (k)], e.url, e.etiqueta),
    ),
    chip('Dadas de baja', cuenta.bajas, 'baja', 'neutro'),
  ];

  const buscador = /** @type {HTMLInputElement} */ (
    Campo({
      nombre: 'q',
      tipo: 'search',
      valor: filtros.q ?? '',
      placeholder: 'Buscar por producto o proveedor (Ctrl K)',
    })
  );
  buscador.dataset.busqueda = '';
  buscador.setAttribute('aria-label', 'Buscar licencias');
  buscador.addEventListener('change', () => {
    filtrar({ q: buscador.value });
    if (buscador.value) ctx.registrar('licencias_buscar');
  });

  const selectorOrg = global
    ? Select({
        nombre: 'org',
        valor: filtroOrg,
        placeholder: 'Todas las organizaciones',
        opciones: apoyo.organizaciones.map((o) => ({
          valor: String(o.id),
          texto: o.organizacion_nombre,
        })),
        alCambiar: (v) => filtrar({ org: v }),
      })
    : null;
  selectorOrg?.setAttribute('aria-label', 'Filtrar por organización');

  const columnas = [
    ...(global
      ? [
          {
            clave: 'organizacion_id',
            titulo: 'Organización',
            celda: (/** @type {any} */ f) => apoyo.nombresOrganizacion[f.organizacion_id] ?? '—',
            orden: (/** @type {any} */ f) => apoyo.nombresOrganizacion[f.organizacion_id],
          },
        ]
      : []),
    ...columnasDesdeModelo(LICENCIA, { nombres: apoyo.nombresProveedor })
      .filter((c) => c.clave !== 'licencia_tipo')
      .map((c) => {
        if (c.clave === 'proveedor_id') {
          return { ...c, orden: (/** @type {any} */ f) => apoyo.nombresProveedor[f.proveedor_id] };
        }
        if (c.clave === 'licencia_producto') {
          // Como en Stitch: el producto se lee como enlace a la ficha.
          return {
            ...c,
            celda: (/** @type {any} */ f) =>
              h('span', { class: 'tabla__enlace' }, String(f.licencia_producto)),
          };
        }
        return c;
      }),
    {
      clave: '_estado',
      titulo: 'Estado',
      // De lo más urgente a lo más tranquilo; las dadas de baja al final.
      orden: (/** @type {any} */ f) =>
        f.baja ? 9 : { vencida: 0, porVencer: 1, vigente: 2, perpetua: 3 }[String(f._estado)],
      celda: (/** @type {any} */ f) =>
        f.baja
          ? EtiquetaEstado({ texto: 'Dada de baja', estado: 'neutro', icono: 'borrar' })
          : EtiquetaEstado({
              texto: ESTADOS[/** @type {ClaveEstado} */ (f._estado)].texto,
              estado: ESTADOS[/** @type {ClaveEstado} */ (f._estado)].etiqueta,
            }),
    },
  ];

  // Con una organización elegida en Global, los filtros quedan (para poder volver a «Todas»).
  const sinNada = cuenta.todas === 0 && !filtros.q && !filtros.org;
  const contenido = sinNada
    ? h(
        'div',
        { class: 'listado__vacio' },
        h('h2', null, 'Todavía no hay licencias'),
        h('p', null, LICENCIA.descripcion, ' Cargalas para ver cuáles están por vencer.'),
        nueva
          ? Boton({
              texto: 'Nueva licencia',
              icono: 'agregar',
              variante: 'primario',
              alHacerClic: () => ctx.ir(`${base}/nueva`),
            })
          : null,
      )
    : Tabla({
        columnas,
        filas: visibles,
        titulo: 'Licencias',
        vacio: 'No hay licencias con este filtro.',
        claveFila: (f) => String(f.id),
        alElegirFila: (f) => ctx.ir(`${base}/${f.id}`),
      });

  // «Importar de la v0.10» se sacó de la interfaz (prueba de la v0.12.1): el importador sigue
  // en el código y en la ruta /global/licencias/importar, sin botón.
  const acciones = [nueva];
  return Listado({
    titulo: global ? 'Licencias de software · Global' : 'Licencias de software',
    descripcion: global
      ? 'Licencias de todas las organizaciones: vencimientos, cantidades y proveedor.'
      : 'Control de vencimientos, cantidades y proveedor de cada licencia.',
    acciones: acciones.filter((x) => x !== null),
    filtros: sinNada ? [] : [...chips, selectorOrg, buscador].filter((x) => x !== null),
    contenido,
  });
}

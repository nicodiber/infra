// @ts-check
/**
 * Listado de Dominios y servicios (HU-DOM-01, HU-DOM-02): la MISMA tabla dentro de una
 * organización y en Global (con columna y filtro «Organización»). Chips por estado de
 * vencimiento, filtro por tipo, búsqueda y filtros en la URL. Como Licencias.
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
import { textoDeValor, campo } from '../../../shared/core/campos.js';
import { ESTADOS_FECHA, URGENCIA, contarPorFecha } from '../../../shared/core/vencimiento.js';
import { buscarPorTexto } from '../../../shared/utils/busqueda.js';
import { DOMINIO } from '../model/dominio.campos.js';
import { datosDeApoyo, rutaBase, estadoDominio } from './apoyo.js';

/** @typedef {import('../../../app/contexto.js').ContextoVista} ContextoVista */
/** @typedef {keyof typeof ESTADOS_FECHA} ClaveEstado */

const CAMPO_TIPO = /** @type {import('../../../shared/core/campos.js').DefCampo} */ (
  campo(DOMINIO, 'dominio_tipo')
);

/** @param {ContextoVista} ctx */
export async function VistaDominios(ctx) {
  const { usuario, organizacion, filtros } = ctx;
  const global = organizacion === null;
  const base = rutaBase(ctx);
  const apoyo = await datosDeApoyo(ctx);
  const filtroOrg = global ? (filtros.org ?? '') : organizacion.id;

  const todos = await ctx.repos.dominios.listar(usuario, {
    organizacion_id: filtroOrg || undefined,
    incluirBajas: true,
  });
  const estadoDe = (/** @type {Record<string, any>} */ d) =>
    estadoDominio(d, ctx.hoy, apoyo.anticipacion);
  const cuenta = contarPorFecha(todos, estadoDe);
  const claveFiltro = /** @type {ClaveEstado | undefined} */ (
    Object.keys(ESTADOS_FECHA).find(
      (k) => ESTADOS_FECHA[/** @type {ClaveEstado} */ (k)].url === filtros.estado,
    )
  );
  const pasaEstado = (/** @type {Record<string, any>} */ d) => {
    if (!filtros.estado) return true; // «Todos» incluye las bajas (TF84)
    if (filtros.estado === 'baja') return Boolean(d.baja);
    if (d.baja) return false;
    return filtros.estado === 'activos' || !claveFiltro || d._estado === claveFiltro;
  };
  const visibles = buscarPorTexto(
    todos
      .map((d) => /** @type {Record<string, any>} */ ({ ...d, _estado: estadoDe(d) }))
      .filter((d) => pasaEstado(d) && (!filtros.tipo || d.dominio_tipo === filtros.tipo)),
    filtros.q ?? '',
    (d) =>
      [
        d.dominio_nombre,
        d.dominio_titular,
        d.dominio_dns_delegado,
        textoDeValor(CAMPO_TIPO, d.dominio_tipo),
        apoyo.nombresProveedor[d.proveedor_id] ?? '',
      ].join(' '),
  ).sort((a, b) => String(a.dominio_nombre).localeCompare(String(b.dominio_nombre)));

  const nuevo = puede(usuario, 'cargar', {
    grupo: 'licencias',
    organizacion_id: global ? null : organizacion.id,
  })
    ? Boton({
        texto: 'Nuevo servicio',
        icono: 'agregar',
        variante: 'primario',
        alHacerClic: () => ctx.ir(`${base}/nuevo`, global && filtroOrg ? { org: filtroOrg } : {}),
      })
    : null;

  /** @param {Record<string, string>} cambios */
  const filtrar = (cambios) => ctx.cambiarFiltros({ ...filtros, ...cambios });
  /**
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
    chip('Todos', cuenta.todos, ''),
    chip('Activos', cuenta.activos, 'activos'),
    ...Object.entries(ESTADOS_FECHA).map(([k, e]) =>
      chip(e.plural, cuenta[/** @type {ClaveEstado} */ (k)], e.url, e.etiqueta),
    ),
    chip('Dados de baja', cuenta.bajas, 'baja', 'neutro'),
  ];

  const tipo = Select({
    nombre: 'tipo',
    valor: filtros.tipo ?? '',
    placeholder: 'Todos los tipos',
    opciones: CAMPO_TIPO.opciones ?? [],
    alCambiar: (v) => filtrar({ tipo: v }),
  });
  tipo.setAttribute('aria-label', 'Filtrar por tipo');

  const buscador = /** @type {HTMLInputElement} */ (
    Campo({
      nombre: 'q',
      tipo: 'search',
      valor: filtros.q ?? '',
      placeholder: 'Buscar por nombre, titular o proveedor (Ctrl K)',
    })
  );
  buscador.dataset.busqueda = '';
  buscador.setAttribute('aria-label', 'Buscar dominios y servicios');
  buscador.addEventListener('change', () => {
    filtrar({ q: buscador.value });
    if (buscador.value) ctx.registrar('dominios_buscar');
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
    ...columnasDesdeModelo(DOMINIO, { nombres: apoyo.nombresProveedor }).map((c) => {
      if (c.clave === 'proveedor_id') {
        return { ...c, orden: (/** @type {any} */ f) => apoyo.nombresProveedor[f.proveedor_id] };
      }
      if (c.clave === 'dominio_nombre') {
        return {
          ...c,
          celda: (/** @type {any} */ f) =>
            h('span', { class: 'tabla__enlace' }, String(f.dominio_nombre)),
        };
      }
      return c;
    }),
    {
      clave: '_estado',
      titulo: 'Estado',
      orden: (/** @type {any} */ f) =>
        f.baja ? 9 : URGENCIA[/** @type {ClaveEstado} */ (f._estado)],
      celda: (/** @type {any} */ f) =>
        f.baja
          ? EtiquetaEstado({ texto: 'Dado de baja', estado: 'neutro', icono: 'borrar' })
          : EtiquetaEstado({
              texto: ESTADOS_FECHA[/** @type {ClaveEstado} */ (f._estado)].texto,
              estado: ESTADOS_FECHA[/** @type {ClaveEstado} */ (f._estado)].etiqueta,
            }),
    },
  ];

  const sinNada = cuenta.todos === 0 && !filtros.q && !filtros.org && !filtros.tipo;
  const contenido = sinNada
    ? h(
        'div',
        { class: 'listado__vacio' },
        h('h2', null, 'Todavía no hay dominios ni servicios'),
        h('p', null, DOMINIO.descripcion),
        nuevo,
      )
    : Tabla({
        columnas,
        filas: visibles,
        titulo: 'Dominios y servicios',
        vacio: 'No hay dominios ni servicios con este filtro.',
        claveFila: (f) => String(f.id),
        alElegirFila: (f) => ctx.ir(`${base}/${encodeURIComponent(String(f.id))}`),
      });

  return Listado({
    titulo: global ? 'Dominios y servicios · Global' : 'Dominios y servicios',
    descripcion: global
      ? 'Dominios, DNS, hosting, certificados SSL y correo de todas las organizaciones.'
      : 'Dominios registrados, delegación DNS, hosting, certificados SSL y correo.',
    acciones: sinNada || !nuevo ? [] : [nuevo],
    filtros: sinNada ? [] : [...chips, tipo, selectorOrg, buscador].filter((x) => x !== null),
    contenido,
  });
}

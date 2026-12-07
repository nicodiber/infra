// @ts-check
/**
 * Listado de Credenciales (HU-CRED-01): nombre, tipo, usuario y vencimiento, NUNCA el secreto
 * (no está en el registro, D-014). Chips por tipo, búsqueda (sin el secreto, RN-6) y filtros en
 * la URL. Solo dentro de una organización.
 */
import { h } from '../../../shared/utils/h.js';
import { Boton } from '../../../shared/ui/atoms/Boton.atom.js';
import { Chip } from '../../../shared/ui/atoms/Chip.atom.js';
import { Campo } from '../../../shared/ui/atoms/Campo.atom.js';
import { EtiquetaEstado } from '../../../shared/ui/atoms/EtiquetaEstado.atom.js';
import { Tabla } from '../../../shared/ui/organisms/Tabla.organism.js';
import { Listado } from '../../../shared/ui/templates/Listado.template.js';
import { puede } from '../../../shared/core/permisos.js';
import { textoDeValor, campo } from '../../../shared/core/campos.js';
import { ESTADOS_FECHA, URGENCIA } from '../../../shared/core/vencimiento.js';
import { formatearFecha } from '../../../shared/utils/fechas.js';
import { buscarPorTexto } from '../../../shared/utils/busqueda.js';
import { CREDENCIAL } from '../model/credencial.campos.js';
import { datosDeApoyo, rutaBase, estadoCredencial, textoEstado } from './apoyo.js';

/** @typedef {import('../../../app/contexto.js').ContextoVista} ContextoVista */
/** @typedef {import('../../../shared/core/campos.js').DefCampo} DefCampo */

const TIPO = /** @type {DefCampo} */ (campo(CREDENCIAL, 'credencial_tipo'));

/** @param {ContextoVista} ctx */
export async function VistaCredenciales(ctx) {
  const { usuario, filtros } = ctx;
  const org = String(ctx.organizacion?.id ?? '');
  const base = rutaBase(ctx);
  const apoyo = await datosDeApoyo(ctx);
  const todas = await ctx.repos.credenciales.listar(usuario, {
    organizacion_id: org,
    incluirBajas: true,
  });
  /** @type {Record<string, any>[]} */
  const conEstado = todas.map((c) => ({
    ...c,
    _estado: estadoCredencial(c, ctx.hoy, apoyo.anticipacion),
  }));
  const activas = conEstado.filter((c) => !c.baja);
  const filtro = filtros.tipo ?? '';
  const visibles = buscarPorTexto(
    conEstado.filter((c) =>
      filtro === 'baja' ? Boolean(c.baja) : filtro ? !c.baja && c.credencial_tipo === filtro : true,
    ),
    filtros.q ?? '',
    // Texto buscable: NUNCA el secreto (RN-6).
    (c) =>
      [
        c.credencial_nombre,
        c.credencial_usuario,
        c.credencial_acceso,
        textoDeValor(TIPO, c.credencial_tipo),
        apoyo.nombresDominio[c.dominio_id] ?? '',
      ].join(' '),
  ).sort((a, b) => String(a.credencial_nombre).localeCompare(String(b.credencial_nombre)));

  const nueva = puede(usuario, 'cargar', { grupo: 'accesos', organizacion_id: org })
    ? Boton({
        texto: 'Nueva credencial',
        icono: 'agregar',
        variante: 'primario',
        alHacerClic: () => ctx.ir(`${base}/nueva`),
      })
    : null;

  /** @param {Record<string, string>} cambios */
  const filtrar = (cambios) => ctx.cambiarFiltros({ ...filtros, ...cambios });
  /** @param {string} texto @param {number} n @param {string} v @param {any} [tono] */
  const chip = (texto, n, v, tono) =>
    Chip({
      texto,
      cantidad: n,
      tono,
      seleccionado: filtro === v,
      alHacerClic: () => filtrar({ tipo: v }),
    });
  const chips = [
    chip('Todas', todas.length, ''),
    ...(TIPO.opciones ?? [])
      .map((o) => ({ o, n: activas.filter((c) => c.credencial_tipo === o.valor).length }))
      .filter(({ o, n }) => n > 0 || filtro === o.valor)
      .map(({ o, n }) => chip(o.texto, n, o.valor)),
    chip('Dadas de baja', todas.length - activas.length, 'baja', 'neutro'),
  ];

  const buscador = /** @type {HTMLInputElement} */ (
    Campo({
      nombre: 'q',
      tipo: 'search',
      valor: filtros.q ?? '',
      placeholder: 'Buscar por nombre, usuario o acceso (Ctrl K)',
    })
  );
  buscador.dataset.busqueda = '';
  buscador.setAttribute('aria-label', 'Buscar credenciales');
  buscador.addEventListener('change', () => {
    filtrar({ q: buscador.value });
    if (buscador.value) ctx.registrar('credenciales_buscar'); // sin el texto buscado (D-080)
  });

  const columnas = [
    {
      clave: 'credencial_nombre',
      titulo: 'Nombre',
      celda: (/** @type {any} */ f) =>
        h('span', { class: 'tabla__enlace' }, String(f.credencial_nombre)),
    },
    {
      clave: 'credencial_tipo',
      titulo: 'Tipo',
      celda: (/** @type {any} */ f) => textoDeValor(TIPO, f.credencial_tipo),
    },
    { clave: 'credencial_usuario', titulo: 'Usuario', mono: true },
    {
      clave: 'credencial_vencimiento',
      titulo: 'Vencimiento',
      mono: true,
      celda: (/** @type {any} */ f) =>
        f.credencial_vencimiento ? formatearFecha(f.credencial_vencimiento) : 'Sin vencimiento',
    },
    {
      clave: '_estado',
      titulo: 'Estado',
      orden: (/** @type {any} */ f) =>
        f.baja ? 9 : URGENCIA[/** @type {keyof typeof URGENCIA} */ (f._estado)],
      celda: (/** @type {any} */ f) =>
        f.baja
          ? EtiquetaEstado({ texto: 'Dada de baja', estado: 'neutro', icono: 'borrar' })
          : EtiquetaEstado({
              texto: textoEstado(f._estado),
              estado: ESTADOS_FECHA[/** @type {keyof typeof ESTADOS_FECHA} */ (f._estado)].etiqueta,
            }),
    },
  ];

  const sinNada = todas.length === 0 && !filtros.q;
  const contenido = sinNada
    ? h(
        'div',
        { class: 'listado__vacio' },
        h('h2', null, 'Todavía no hay credenciales'),
        h('p', null, CREDENCIAL.descripcion),
        nueva,
      )
    : Tabla({
        columnas,
        filas: visibles,
        titulo: 'Credenciales',
        vacio: 'No hay credenciales con este filtro.',
        claveFila: (f) => String(f.id),
        alElegirFila: (f) => ctx.ir(`${base}/${encodeURIComponent(String(f.id))}`),
      });

  return Listado({
    titulo: `Credenciales (${activas.length})`,
    descripcion:
      'Accesos de la organización. El secreto nunca se ve en la lista: se muestra o se copia desde la ficha, y queda registrado.',
    acciones: sinNada || !nueva ? [] : [nueva],
    filtros: sinNada ? [] : [...chips, buscador],
    contenido,
  });
}

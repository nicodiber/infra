// @ts-check
/**
 * Ficha de un dominio o servicio (HU-DOM-04): datos vigentes por bloques, estado de vencimiento,
 * historial lateral, credenciales vinculadas (sin secretos, CN44-A) y el ciclo de vida
 * (HU-DOM-05) con las acciones comunes de `app/accionesFicha.js`.
 */
import { h } from '../../../shared/utils/h.js';
import { EtiquetaEstado } from '../../../shared/ui/atoms/EtiquetaEstado.atom.js';
import { Icono } from '../../../shared/ui/atoms/Icono.atom.js';
import { Ficha } from '../../../shared/ui/templates/Ficha.template.js';
import { puede } from '../../../shared/core/permisos.js';
import { textoDeValor, campo } from '../../../shared/core/campos.js';
import { ESTADOS_FECHA } from '../../../shared/core/vencimiento.js';
import { formatearFecha, diasHasta } from '../../../shared/utils/fechas.js';
import { accionesFicha, avisoBaja } from '../../../app/accionesFicha.js';
import { DOMINIO } from '../model/dominio.campos.js';
import { CREDENCIAL } from '../../credenciales/model/credencial.campos.js';
import { datosDeApoyo, rutaBase, estadoDominio } from './apoyo.js';

/** @typedef {import('../../../app/contexto.js').ContextoVista} ContextoVista */

/** @param {ContextoVista} ctx */
export async function VistaFichaDominio(ctx) {
  const { usuario, repos } = ctx;
  const base = rutaBase(ctx);
  const d = await repos.dominios.obtener(usuario, ctx.params.id);
  if (!d || (ctx.organizacion && d.organizacion_id !== ctx.organizacion.id)) {
    return h(
      'section',
      null,
      h('h1', null, 'No encontramos este dominio o servicio'),
      h('p', null, h('a', { href: `#${base}` }, 'Volver a Dominios y servicios')),
    );
  }
  const apoyo = await datosDeApoyo(ctx);
  const estado = estadoDominio(d, ctx.hoy, apoyo.anticipacion);
  const dias = diasHasta(ctx.hoy, String(d.dominio_vencimiento));
  const textoEstado =
    estado !== 'porVencer'
      ? ESTADOS_FECHA[estado].texto
      : dias === 0
        ? 'Vence hoy'
        : dias === 1
          ? 'Vence mañana'
          : `Vence en ${dias} días`;
  const etiqueta = d.baja
    ? EtiquetaEstado({ texto: 'Dado de baja', estado: 'neutro', icono: 'borrar' })
    : EtiquetaEstado({ texto: textoEstado, estado: ESTADOS_FECHA[estado].etiqueta });

  const nodo = Ficha({
    modelo: DOMINIO,
    registro: d,
    titulo: String(d.dominio_nombre),
    estado: etiqueta,
    volver: h('a', { href: `#${base}`, class: 'enlace-volver' }, '← Dominios y servicios'),
    acciones: accionesFicha(ctx, {
      registro: d,
      nombre: String(d.dominio_nombre),
      esto: 'este servicio',
      grupo: 'licencias',
      coleccion: 'dominios',
      base,
      evento: 'dominios',
      repo: repos.dominios,
      modelo: DOMINIO,
      nombres: apoyo.nombresProveedor,
    }),
    aviso: avisoBaja(ctx, d, 'Dado de baja'),
    nombres: apoyo.nombresProveedor,
    nombresUsuario: ctx.nombresUsuario,
  });
  const vinculadas = await CredencialesVinculadas(ctx, d);
  if (vinculadas) nodo.querySelector('.ficha__bloques')?.after(vinculadas);
  return nodo;
}

/**
 * Credenciales vinculadas a este servicio: solo a quien puede ver Credenciales, y sin secretos
 * (el registro de la credencial no los tiene, D-014).
 * @param {ContextoVista} ctx
 * @param {Record<string, any>} d
 */
async function CredencialesVinculadas(ctx, d) {
  const sobre = { grupo: /** @type {const} */ ('accesos'), organizacion_id: d.organizacion_id };
  if (!puede(ctx.usuario, 'ver', sobre)) return null;
  const tipo = /** @type {import('../../../shared/core/campos.js').DefCampo} */ (
    campo(CREDENCIAL, 'credencial_tipo')
  );
  const creds = (
    await ctx.repos.credenciales.listar(ctx.usuario, { organizacion_id: d.organizacion_id })
  ).filter((c) => c.dominio_id === d.id);
  const org = encodeURIComponent(String(d.organizacion_id));
  return h(
    'section',
    { class: 'ficha__bloque ficha__bloque--pie' },
    h('h2', null, 'Credenciales vinculadas'),
    creds.length === 0
      ? h('p', null, 'Ninguna. Las claves del panel van en una credencial vinculada, nunca acá.')
      : h(
          'ul',
          { class: 'vinculos' },
          creds.map((c) =>
            h(
              'li',
              null,
              h(
                'a',
                { href: `#/org/${org}/credenciales/${encodeURIComponent(String(c.id))}` },
                Icono('llave', { tamano: 16 }),
                ` ${c.credencial_nombre}`,
              ),
              h(
                'span',
                { class: 'vinculos__detalle' },
                ` · ${textoDeValor(tipo, c.credencial_tipo)} · ${c.credencial_usuario}`,
                c.credencial_vencimiento
                  ? ` · vence ${formatearFecha(c.credencial_vencimiento)}`
                  : '',
              ),
            ),
          ),
        ),
  );
}

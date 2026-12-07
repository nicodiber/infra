// @ts-check
/**
 * Ficha de una licencia (HU-LIC-04): datos vigentes por bloques, estado de vencimiento,
 * historial en panel lateral y baja (HU-LIC-05). El Operario ve «Pedir baja»: crea una
 * solicitud que aprueba un Admin o un Superadmin (RL06-B).
 */
import { h } from '../../../shared/utils/h.js';
import { Boton } from '../../../shared/ui/atoms/Boton.atom.js';
import { Campo } from '../../../shared/ui/atoms/Campo.atom.js';
import { EtiquetaEstado } from '../../../shared/ui/atoms/EtiquetaEstado.atom.js';
import { CampoConEtiqueta } from '../../../shared/ui/molecules/CampoConEtiqueta.molecule.js';
import { abrirModal, confirmar } from '../../../shared/ui/organisms/Modal.organism.js';
import { abrirHistorial } from '../../../shared/ui/organisms/PanelHistorial.organism.js';
import { Ficha } from '../../../shared/ui/templates/Ficha.template.js';
import { puede } from '../../../shared/core/permisos.js';
import { formatearFecha } from '../../../shared/utils/fechas.js';
import { LICENCIA } from '../model/licencia.campos.js';
import { ESTADOS, estadoLicencia } from '../services/licenciaEstado.service.js';
import { datosDeApoyo, rutaBase } from './apoyo.js';
import { pedirBaja } from '../../solicitudes/views/pedidos.view.js';

/** @typedef {import('../../../app/contexto.js').ContextoVista} ContextoVista */

/** @param {ContextoVista} ctx */
export async function VistaFichaLicencia(ctx) {
  const { usuario, repos } = ctx;
  const base = rutaBase(ctx);
  const lic = await repos.licencias.obtener(usuario, ctx.params.id);
  if (!lic || (ctx.organizacion && lic.organizacion_id !== ctx.organizacion.id)) {
    return h(
      'section',
      null,
      h('h1', null, 'No encontramos esta licencia'),
      h('p', null, h('a', { href: `#${base}` }, 'Volver a Licencias')),
    );
  }
  const apoyo = await datosDeApoyo(ctx);
  const sobre = { grupo: /** @type {const} */ ('licencias'), organizacion_id: lic.organizacion_id };
  const estado = estadoLicencia(lic, ctx.hoy, apoyo.anticipacion);
  const etiqueta = lic.baja
    ? EtiquetaEstado({ texto: 'Dada de baja', estado: 'neutro', icono: 'borrar' })
    : EtiquetaEstado({ texto: ESTADOS[estado].texto, estado: ESTADOS[estado].etiqueta });

  /** @type {Node[]} */
  const acciones = [
    Boton({
      texto: 'Historial',
      icono: 'calendario',
      alHacerClic: async () => {
        ctx.registrar('licencias_historial');
        abrirHistorial({
          titulo: String(lic.licencia_producto),
          modelo: LICENCIA,
          entradas: await repos.licencias.historial(usuario, String(lic.id)),
          nombres: apoyo.nombresProveedor,
          nombresUsuario: ctx.nombresUsuario,
        });
      },
    }),
  ];
  if (!lic.baja && puede(usuario, 'cargar', sobre)) {
    acciones.push(
      Boton({
        texto: 'Editar',
        icono: 'editar',
        variante: 'primario',
        alHacerClic: () => ctx.ir(`${base}/${lic.id}/editar`),
      }),
    );
  }
  if (!lic.baja && puede(usuario, 'darBaja', sobre)) {
    acciones.push(
      Boton({
        texto: 'Dar de baja',
        icono: 'borrar',
        variante: 'peligro',
        alHacerClic: () => pedirMotivoYDarDeBaja(ctx, lic),
      }),
    );
  } else if (!lic.baja && puede(usuario, 'ver', sobre)) {
    acciones.push(
      Boton({
        texto: 'Pedir baja',
        icono: 'borrar',
        alHacerClic: () =>
          pedirBaja(ctx, {
            coleccion: 'licencias',
            id: String(lic.id),
            nombre: String(lic.licencia_producto),
          }),
      }),
    );
  }

  if (lic.baja && puede(usuario, 'reactivar', sobre)) {
    acciones.push(
      Boton({
        texto: 'Reactivar',
        icono: 'check',
        variante: 'primario',
        alHacerClic: async () => {
          const ok = await confirmar({
            titulo: '¿Reactivar esta licencia?',
            mensaje: `«${lic.licencia_producto}» vuelve a contarse en los filtros. La reactivación queda en el historial.`,
            confirmar: 'Reactivar',
          });
          if (!ok) return;
          await repos.licencias.reactivar(usuario, String(lic.id));
          ctx.registrar('licencias_reactivar');
          await ctx.alCambiarDatos();
          await ctx.redibujar();
        },
      }),
    );
  }
  // Eliminación definitiva (RN-2, BC22-A): solo Superadmin, con confirmación y registro.
  if (puede(usuario, 'eliminar', sobre)) {
    acciones.push(
      Boton({
        texto: 'Eliminar definitivamente',
        icono: 'borrar',
        variante: 'peligro',
        alHacerClic: async () => {
          const ok = await confirmar({
            titulo: '¿Eliminar definitivamente esta licencia?',
            mensaje: `«${lic.licencia_producto}» se borra y NO se puede recuperar. Queda registrado quién la eliminó y cuándo. Si solo dejó de usarse, mejor «Dar de baja».`,
            confirmar: 'Eliminar definitivamente',
            cancelar: 'No eliminar',
            peligro: true,
          });
          if (!ok) return;
          await repos.licencias.eliminar(usuario, String(lic.id), {
            confirmado: true,
            resumen: String(lic.licencia_producto),
          });
          ctx.registrar('licencias_eliminar');
          await ctx.alCambiarDatos();
          ctx.ir(base);
        },
      }),
    );
  }

  const aviso = lic.baja
    ? h(
        'p',
        { class: 'aviso-baja', role: 'status' },
        `Dada de baja el ${formatearFecha(lic.baja.en)} por ${ctx.nombresUsuario[lic.baja.por] ?? lic.baja.por}`,
        lic.baja.motivo ? `. Motivo: ${lic.baja.motivo}` : '',
      )
    : null;

  return Ficha({
    modelo: LICENCIA,
    registro: lic,
    titulo: String(lic.licencia_producto),
    estado: etiqueta,
    volver: h('a', { href: `#${base}`, class: 'enlace-volver' }, '← Licencias'),
    acciones,
    aviso,
    nombres: apoyo.nombresProveedor,
    nombresUsuario: ctx.nombresUsuario,
  });
}

/**
 * Baja lógica con motivo (RF-LIC-012).
 * @param {ContextoVista} ctx
 * @param {Record<string, any>} lic
 */
function pedirMotivoYDarDeBaja(ctx, lic) {
  /** @type {HTMLTextAreaElement | null} */
  let motivo = null;
  const modal = abrirModal({
    titulo: '¿Dar de baja esta licencia?',
    contenido: h(
      'div',
      null,
      h(
        'p',
        null,
        `«${lic.licencia_producto}» deja de contarse y se ve solo con el filtro «Dadas de baja». No se borra: queda en el historial.`,
      ),
      CampoConEtiqueta({
        etiqueta: 'Motivo',
        ayuda: 'Por ejemplo: «No se renovó».',
        control: (a) => {
          motivo = /** @type {HTMLTextAreaElement} */ (
            Campo({ nombre: 'motivo', tipo: 'textarea', ...a })
          );
          return motivo;
        },
      }),
    ),
    acciones: [
      Boton({ texto: 'Cancelar', variante: 'texto', alHacerClic: () => modal.cerrar() }),
      Boton({
        texto: 'Dar de baja',
        variante: 'peligro',
        alHacerClic: async () => {
          await ctx.repos.licencias.darDeBaja(ctx.usuario, String(lic.id), {
            en: new Date().toISOString(),
            motivo: motivo?.value.trim() || undefined,
          });
          ctx.registrar('licencias_baja');
          await modal.cerrar();
          await ctx.alCambiarDatos();
          ctx.cambiarFiltros({});
        },
      }),
    ],
  });
}

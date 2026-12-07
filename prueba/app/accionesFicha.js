// @ts-check
/**
 * Acciones del ciclo de vida en una ficha (tercera repetición tras Licencias, AT03-A): Historial,
 * Editar, Dar de baja con motivo (o «Pedir baja» del Operario, RL06-B), Reactivar y Eliminar
 * definitivamente (solo Superadmin, RN-2). Cada botón sale según `puede(...)`; el repo lo vuelve
 * a controlar. Las usan Dominios y servicios y Credenciales.
 */
import { h } from '../shared/utils/h.js';
import { Boton } from '../shared/ui/atoms/Boton.atom.js';
import { Campo } from '../shared/ui/atoms/Campo.atom.js';
import { CampoConEtiqueta } from '../shared/ui/molecules/CampoConEtiqueta.molecule.js';
import { abrirModal, confirmar } from '../shared/ui/organisms/Modal.organism.js';
import { abrirHistorial } from '../shared/ui/organisms/PanelHistorial.organism.js';
import { puede } from '../shared/core/permisos.js';
import { formatearFecha } from '../shared/utils/fechas.js';
import { pedirBaja } from '../features/solicitudes/views/pedidos.view.js';

/** @typedef {import('./contexto.js').ContextoVista} ContextoVista */
/** @typedef {import('../shared/core/permisos.js').Grupo} Grupo */

/**
 * @typedef {object} OpcionesAcciones
 * @property {Record<string, any>} registro
 * @property {string} nombre Cómo se llama (para títulos y mensajes).
 * @property {string} esto «esta credencial», «este servicio»…
 * @property {Grupo} grupo
 * @property {string} coleccion Para «Pedir baja».
 * @property {string} base Ruta del listado.
 * @property {string} evento Prefijo de las métricas (`credenciales`, `dominios`).
 * @property {Pick<import('../shared/data/entidad.repo.js').RepoEntidad, 'historial' | 'darDeBaja' | 'reactivar' | 'eliminar'>} repo
 * @property {import('../shared/core/campos.js').ModeloEntidad} modelo
 * @property {Record<string, string>} [nombres] Para el historial.
 * @property {Record<string, string>} [secretos] Campos que el historial muestra solo como «cambió».
 */

/**
 * @param {ContextoVista} ctx
 * @param {OpcionesAcciones} op
 * @returns {Node[]}
 */
export function accionesFicha(ctx, op) {
  const { usuario } = ctx;
  const r = op.registro;
  const id = String(r.id);
  const sobre = { grupo: op.grupo, organizacion_id: r.organizacion_id };
  /** @type {Node[]} */
  const acciones = [
    Boton({
      texto: 'Historial',
      icono: 'calendario',
      alHacerClic: async () => {
        ctx.registrar(`${op.evento}_historial`);
        abrirHistorial({
          titulo: op.nombre,
          modelo: op.modelo,
          entradas: await op.repo.historial(usuario, id),
          nombres: op.nombres,
          nombresUsuario: ctx.nombresUsuario,
          secretos: op.secretos,
        });
      },
    }),
  ];
  if (!r.baja && puede(usuario, 'cargar', sobre)) {
    acciones.push(
      Boton({
        texto: 'Editar',
        icono: 'editar',
        variante: 'primario',
        alHacerClic: () => ctx.ir(`${op.base}/${encodeURIComponent(id)}/editar`),
      }),
    );
  }
  if (!r.baja && puede(usuario, 'darBaja', sobre)) {
    acciones.push(
      Boton({
        texto: 'Dar de baja',
        icono: 'borrar',
        variante: 'peligro',
        alHacerClic: () => darDeBajaConMotivo(ctx, op),
      }),
    );
  } else if (!r.baja && puede(usuario, 'ver', sobre)) {
    acciones.push(
      Boton({
        texto: 'Pedir baja',
        icono: 'borrar',
        alHacerClic: () => pedirBaja(ctx, { coleccion: op.coleccion, id, nombre: op.nombre }),
      }),
    );
  }
  if (r.baja && puede(usuario, 'reactivar', sobre)) {
    acciones.push(
      Boton({
        texto: 'Reactivar',
        icono: 'check',
        variante: 'primario',
        alHacerClic: async () => {
          const ok = await confirmar({
            titulo: `¿Reactivar ${op.esto}?`,
            mensaje: `«${op.nombre}» vuelve a contarse en los filtros. La reactivación queda en el historial.`,
            confirmar: 'Reactivar',
          });
          if (!ok) return;
          if (!(await intentar(() => op.repo.reactivar(usuario, id)))) return;
          ctx.registrar(`${op.evento}_reactivar`);
          await ctx.alCambiarDatos();
          await ctx.redibujar();
        },
      }),
    );
  }
  if (puede(usuario, 'eliminar', sobre)) {
    acciones.push(
      Boton({
        texto: 'Eliminar definitivamente',
        icono: 'borrar',
        variante: 'peligro',
        alHacerClic: async () => {
          const ok = await confirmar({
            titulo: `¿Eliminar definitivamente ${op.esto}?`,
            mensaje: `«${op.nombre}» se borra y NO se puede recuperar. Queda registrado quién lo eliminó y cuándo. Si solo dejó de usarse, mejor «Dar de baja».`,
            confirmar: 'Eliminar definitivamente',
            cancelar: 'No eliminar',
            peligro: true,
          });
          if (!ok) return;
          const hecho = await intentar(() =>
            op.repo.eliminar(usuario, id, { confirmado: true, resumen: op.nombre }),
          );
          if (!hecho) return;
          ctx.registrar(`${op.evento}_eliminar`);
          await ctx.alCambiarDatos();
          ctx.ir(op.base);
        },
      }),
    );
  }
  return acciones;
}

/**
 * Corre una acción; si falla (otra pestaña ya la hizo, cambió un permiso), avisa y devuelve
 * false en vez de dejar la pantalla sin respuesta.
 * @param {() => Promise<unknown>} accion
 */
async function intentar(accion) {
  try {
    await accion();
    return true;
  } catch (e) {
    await confirmar({
      titulo: 'No se pudo hacer',
      mensaje: String(/** @type {Error} */ (e)?.message ?? e),
      confirmar: 'Entendido',
    });
    return false;
  }
}

/**
 * Aviso «Dado de baja el … por … Motivo: …» para la ficha.
 * @param {ContextoVista} ctx
 * @param {Record<string, any>} r
 * @param {string} dadoDeBaja «Dada de baja», «Dado de baja».
 */
export function avisoBaja(ctx, r, dadoDeBaja) {
  if (!r.baja) return null;
  return h(
    'p',
    { class: 'aviso-baja', role: 'status' },
    `${dadoDeBaja} el ${formatearFecha(r.baja.en)} por ${ctx.nombresUsuario[r.baja.por] ?? r.baja.por}`,
    r.baja.motivo ? `. Motivo: ${r.baja.motivo}` : '',
  );
}

/**
 * Baja lógica con motivo (RF-LIC-012).
 * @param {ContextoVista} ctx
 * @param {OpcionesAcciones} op
 */
function darDeBajaConMotivo(ctx, op) {
  const motivo = /** @type {HTMLTextAreaElement} */ (Campo({ nombre: 'motivo', tipo: 'textarea' }));
  const error = h('p', { class: 'campo-error', role: 'alert', hidden: true });
  let enviando = false;
  const modal = abrirModal({
    titulo: `¿Dar de baja ${op.esto}?`,
    contenido: h(
      'div',
      null,
      h(
        'p',
        null,
        `«${op.nombre}» deja de contarse y se ve solo con el filtro «Dados de baja». No se borra: queda en el historial.`,
      ),
      CampoConEtiqueta({
        etiqueta: 'Motivo',
        control: (a) => Object.assign(motivo, { id: a.id }),
      }),
      error,
    ),
    acciones: [
      Boton({ texto: 'Cancelar', variante: 'texto', alHacerClic: () => modal.cerrar() }),
      Boton({
        texto: 'Dar de baja',
        variante: 'peligro',
        alHacerClic: async () => {
          if (enviando) return;
          enviando = true;
          try {
            await op.repo.darDeBaja(ctx.usuario, String(op.registro.id), {
              en: new Date().toISOString(),
              motivo: motivo.value.trim() || undefined,
            });
          } catch (e) {
            error.textContent = `No se pudo dar de baja: ${String(/** @type {Error} */ (e)?.message ?? e)}`;
            error.hidden = false;
            return;
          } finally {
            enviando = false;
          }
          ctx.registrar(`${op.evento}_baja`);
          await modal.cerrar();
          await ctx.alCambiarDatos();
          await ctx.redibujar();
        },
      }),
    ],
  });
}

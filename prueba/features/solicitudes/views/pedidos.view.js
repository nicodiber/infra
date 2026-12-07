// @ts-check
/**
 * Diálogos «Pedir acceso» (RS22) y «Pedir baja» (RL06-B): crean una solicitud que aprueba un
 * Admin de la organización o un Superadmin. Un doble clic no manda dos pedidos.
 */
import { h } from '../../../shared/utils/h.js';
import { Boton } from '../../../shared/ui/atoms/Boton.atom.js';
import { Campo } from '../../../shared/ui/atoms/Campo.atom.js';
import { Select } from '../../../shared/ui/atoms/Select.atom.js';
import { CampoConEtiqueta } from '../../../shared/ui/molecules/CampoConEtiqueta.molecule.js';
import { abrirModal } from '../../../shared/ui/organisms/Modal.organism.js';
import { NOMBRES_GRUPO, GRUPOS } from '../../../shared/core/permisos.js';

/** @typedef {import('../../../app/contexto.js').ContextoVista} ContextoVista */
/** @typedef {import('../../../shared/core/permisos.js').Grupo} Grupo */

/**
 * Diálogo «Pedir acceso» (RS22): grupo, ver o cargar, y motivo.
 * @param {ContextoVista} ctx @param {Grupo | null} [grupo]
 */
export function pedirAcceso(ctx, grupo = null) {
  const elegido = { grupo: grupo ?? '', nivel: 'ver' };
  const motivo = /** @type {HTMLTextAreaElement} */ (Campo({ nombre: 'motivo', tipo: 'textarea' }));
  const error = h('p', { class: 'campo-error', role: 'alert', hidden: true });
  let enviando = false;
  const modal = abrirModal({
    titulo: 'Pedir acceso',
    contenido: h(
      'div',
      { class: 'pedido' },
      CampoConEtiqueta({
        etiqueta: 'Grupo',
        control: (a) =>
          Object.assign(
            Select({
              nombre: 'grupo',
              valor: elegido.grupo,
              placeholder: 'Elegí el grupo',
              opciones: GRUPOS.map((g) => ({ valor: g, texto: NOMBRES_GRUPO[g] })),
              alCambiar: (x) => (elegido.grupo = x),
            }),
            { id: a.id },
          ),
      }),
      CampoConEtiqueta({
        etiqueta: 'Qué necesitás',
        control: (a) =>
          Object.assign(
            Select({
              nombre: 'nivel',
              valor: 'ver',
              opciones: [
                { valor: 'ver', texto: 'Ver' },
                { valor: 'cargar', texto: 'Cargar (crear y editar)' },
              ],
              alCambiar: (x) => (elegido.nivel = x),
            }),
            { id: a.id },
          ),
      }),
      CampoConEtiqueta({ etiqueta: 'Motivo', control: (a) => Object.assign(motivo, { id: a.id }) }),
      error,
    ),
    acciones: [
      Boton({ texto: 'Cancelar', variante: 'texto', alHacerClic: () => modal.cerrar() }),
      Boton({
        texto: 'Enviar pedido',
        variante: 'primario',
        alHacerClic: async () => {
          if (enviando) return;
          enviando = true;
          try {
            await ctx.repos.solicitudes.pedirAcceso(ctx.usuario, {
              grupo: /** @type {Grupo} */ (elegido.grupo),
              nivel: /** @type {'ver'} */ (elegido.nivel),
              motivo: motivo.value,
              en: new Date().toISOString(),
            });
            ctx.registrar('solicitud_acceso');
            modal.cerrar();
            await ctx.alCambiarDatos();
            await ctx.redibujar();
          } catch (e) {
            const err = /** @type {any} */ (e);
            error.textContent = err.errores
              ? Object.values(err.errores).join(' ')
              : String(err.message ?? err);
            error.hidden = false;
          } finally {
            enviando = false;
          }
        },
      }),
    ],
  });
}

/**
 * Diálogo «Pedir baja» (RL06-B): motivo obligatorio.
 * @param {ContextoVista} ctx @param {{ coleccion: string, id: string, nombre: string }} dato
 */
export function pedirBaja(ctx, dato) {
  const motivo = /** @type {HTMLTextAreaElement} */ (
    Campo({ nombre: 'motivo', tipo: 'textarea', obligatorio: true })
  );
  const error = h('p', { class: 'campo-error', role: 'alert', hidden: true });
  let enviando = false;
  const modal = abrirModal({
    titulo: `Pedir baja · ${dato.nombre}`,
    contenido: h(
      'div',
      null,
      h(
        'p',
        null,
        'La aprueba un Admin de tu organización o un Superadmin. Vas a ver la resolución en Solicitudes.',
      ),
      CampoConEtiqueta({
        etiqueta: 'Motivo',
        obligatorio: true,
        control: (a) => Object.assign(motivo, { id: a.id }),
      }),
      error,
    ),
    acciones: [
      Boton({ texto: 'Cancelar', variante: 'texto', alHacerClic: () => modal.cerrar() }),
      Boton({
        texto: 'Enviar pedido',
        variante: 'primario',
        alHacerClic: async () => {
          if (enviando) return;
          enviando = true;
          try {
            await ctx.repos.solicitudes.pedirBaja(ctx.usuario, {
              ...dato,
              motivo: motivo.value,
              en: new Date().toISOString(),
            });
            ctx.registrar('solicitud_baja');
            modal.cerrar();
            await ctx.alCambiarDatos();
            await ctx.redibujar();
          } catch (e) {
            const err = /** @type {any} */ (e);
            error.textContent = err.errores
              ? Object.values(err.errores).join(' ')
              : String(err.message ?? err);
            error.hidden = false;
          } finally {
            enviando = false;
          }
        },
      }),
    ],
  });
}

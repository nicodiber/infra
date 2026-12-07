// @ts-check
/**
 * Ajustes (menú Global, solo superadmin): anticipación por tipo de vencimiento (MA45-A,
 * RF-LIC-019) y restablecer los datos de ejemplo de la demo.
 */
import { h } from '../../../shared/utils/h.js';
import { Boton } from '../../../shared/ui/atoms/Boton.atom.js';
import { Campo } from '../../../shared/ui/atoms/Campo.atom.js';
import { CampoConEtiqueta } from '../../../shared/ui/molecules/CampoConEtiqueta.molecule.js';
import { confirmar } from '../../../shared/ui/organisms/Modal.organism.js';
import { abrirHistorial } from '../../../shared/ui/organisms/PanelHistorial.organism.js';
import { ErrorValidacion } from '../../../shared/data/entidad.repo.js';
import { textoDeValor, campo } from '../../../shared/core/campos.js';
import { AJUSTE } from '../model/ajuste.campos.js';

/** @typedef {import('../../../app/contexto.js').ContextoVista} ContextoVista */

/**
 * @param {ContextoVista} ctx
 * @param {{ restablecerDemo: () => Promise<void> }} acciones
 */
export async function VistaAjustes(ctx, acciones) {
  const repo = ctx.repos.ajustes;
  const tipos = await repo.listarTipos();
  const defTipo = campo(AJUSTE, 'ajuste_tipo');
  const bloques = tipos.map((t) => {
    /** @type {HTMLInputElement | null} */
    let entrada = null;
    /** @type {string | undefined} */
    let error;
    const contenedor = h('div');
    const dibujar = () =>
      contenedor.replaceChildren(
        CampoConEtiqueta({
          etiqueta: `Anticipación para «${defTipo ? textoDeValor(defTipo, t.ajuste_tipo) : t.ajuste_tipo}» (días)`,
          ayuda: 'Cuántos días antes del vencimiento pasa a «Por vencer».',
          error,
          obligatorio: true,
          control: (a) => {
            entrada = /** @type {HTMLInputElement} */ (
              Campo({
                nombre: 'ajuste_anticipacion_dias',
                tipo: 'number',
                valor: t.ajuste_anticipacion_dias,
                obligatorio: true,
                ...a,
              })
            );
            return entrada;
          },
        }),
      );
    dibujar();
    return h(
      'form',
      {
        class: 'ficha__bloque',
        style: 'display:grid; gap: var(--esp-3); max-width: 480px',
        onSubmit: async (/** @type {Event} */ e) => {
          e.preventDefault();
          try {
            const guardado = await repo.guardar(ctx.usuario, {
              ...t,
              ajuste_anticipacion_dias: entrada?.value ?? '',
            });
            Object.assign(t, guardado);
            error = undefined;
            ctx.registrar('ajustes_anticipacion');
          } catch (err) {
            if (!(err instanceof ErrorValidacion)) throw err;
            error = Object.values(err.errores)[0];
          }
          dibujar();
        },
      },
      contenedor,
      h(
        'div',
        { style: 'display:flex; gap: var(--esp-2); justify-content: flex-end' },
        Boton({
          texto: 'Historial',
          icono: 'calendario',
          variante: 'texto',
          alHacerClic: async () =>
            abrirHistorial({
              titulo: 'Anticipación',
              modelo: AJUSTE,
              entradas: await repo.historial(ctx.usuario, String(t.id)),
              nombresUsuario: ctx.nombresUsuario,
            }),
        }),
        Boton({ texto: 'Guardar', variante: 'primario', tipo: 'submit' }),
      ),
    );
  });

  return h(
    'section',
    { class: 'listado' },
    h('h1', null, 'Ajustes'),
    h('h2', null, 'Vencimientos'),
    ...bloques,
    h('h2', null, 'Datos de ejemplo'),
    h(
      'div',
      { class: 'ficha__bloque', style: 'max-width: 480px' },
      h(
        'p',
        null,
        'La demo usa solo datos ficticios guardados en este navegador. Restablecer borra lo que cargaste y vuelve a los datos de ejemplo.',
      ),
      Boton({
        texto: 'Restablecer datos de ejemplo',
        variante: 'peligro',
        alHacerClic: async () => {
          const ok = await confirmar({
            titulo: '¿Restablecer los datos de ejemplo?',
            mensaje: 'Se borra todo lo que cargaste en este navegador.',
            confirmar: 'Restablecer',
            peligro: true,
          });
          if (ok) await acciones.restablecerDemo();
        },
      }),
    ),
  );
}

// @ts-check
import { h } from '../../utils/h.js';
import { Boton } from '../atoms/Boton.atom.js';

/**
 * @typedef {object} OpcionesModal
 * @property {string} titulo
 * @property {Node} contenido
 * @property {Node[]} [acciones] Botones del pie (el principal a la derecha).
 * @property {'centro' | 'lateral' | 'grande'} [variante] `centro`: confirmaciones; `lateral`:
 *   panel a la derecha (historial, RS77-A); `grande`: formulario encima («+ Crear nuevo», CN47-A).
 * @property {() => boolean | Promise<boolean>} [antesDeCerrar] Si devuelve false, no se cierra
 *   (p. ej. «¿Descartar los cambios?»).
 * @property {() => void} [alCerrar]
 */

/**
 * Ventana modal sobre `<dialog>` nativo: atrapa el foco, cierra con Escape y devuelve el foco
 * a donde estaba. Se agrega al `body` al abrir y se quita al cerrar.
 * @param {OpcionesModal} op
 * @returns {{ elemento: HTMLDialogElement, cerrar: () => Promise<void> }}
 */
export function abrirModal(op) {
  const variante = op.variante ?? 'centro';
  const idTitulo = `modal-titulo-${Math.random().toString(36).slice(2, 8)}`;
  const dialogo = /** @type {HTMLDialogElement} */ (
    h('dialog', { class: ['modal', `modal--${variante}`], 'aria-labelledby': idTitulo })
  );
  const cerrar = async () => {
    if (op.antesDeCerrar && !(await op.antesDeCerrar())) return;
    dialogo.close();
  };
  dialogo.append(
    h(
      'header',
      { class: 'modal__cabecera' },
      h('h2', { id: idTitulo, class: 'modal__titulo' }, op.titulo),
      Boton({
        texto: 'Cerrar',
        icono: 'cerrar',
        soloIcono: true,
        variante: 'texto',
        alHacerClic: cerrar,
      }),
    ),
    h('div', { class: 'modal__cuerpo' }, op.contenido),
    ...(op.acciones?.length ? [h('footer', { class: 'modal__pie' }, op.acciones)] : []),
  );
  dialogo.addEventListener('cancel', (e) => {
    e.preventDefault(); // Escape pasa por `antesDeCerrar`
    cerrar();
  });
  dialogo.addEventListener('close', () => {
    dialogo.remove();
    op.alCerrar?.();
  });
  document.body.append(dialogo);
  dialogo.showModal();
  return { elemento: dialogo, cerrar };
}

/**
 * Pregunta de confirmación. Resuelve true si se confirma.
 * @param {{ titulo: string, mensaje: string | Node, confirmar: string, cancelar?: string,
 *   peligro?: boolean }} op
 * @returns {Promise<boolean>}
 */
export function confirmar(op) {
  return new Promise((resolver) => {
    let respuesta = false;
    const modal = abrirModal({
      titulo: op.titulo,
      contenido: typeof op.mensaje === 'string' ? h('p', null, op.mensaje) : op.mensaje,
      acciones: [
        Boton({
          texto: op.cancelar ?? 'Cancelar',
          variante: 'texto',
          alHacerClic: () => modal.cerrar(),
        }),
        Boton({
          texto: op.confirmar,
          variante: op.peligro ? 'peligro' : 'primario',
          alHacerClic: () => {
            respuesta = true;
            modal.cerrar();
          },
        }),
      ],
      alCerrar: () => resolver(respuesta),
    });
  });
}

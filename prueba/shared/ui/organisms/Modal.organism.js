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
 * Ventana modal sobre `<dialog>` nativo: atrapa el foco, cierra con Escape (el lateral, también
 * con un clic afuera) y devuelve el foco a donde estaba. Se agrega al `body` al abrir y se quita al cerrar.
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
  // Los paneles laterales (historial y similares) se cierran con un clic afuera, sobre el
  // fondo (prueba de la v0.13.0). Se exige que el clic EMPIECE y termine afuera, para no
  // cerrarlo al soltar afuera una selección de texto que arrancó adentro.
  if (variante === 'lateral') {
    const afuera = (/** @type {MouseEvent} */ e) => {
      if (e.target !== dialogo) return false;
      const r = dialogo.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    let empezoAfuera = false;
    dialogo.addEventListener('pointerdown', (e) => (empezoAfuera = afuera(e)));
    dialogo.addEventListener('click', (e) => {
      if (empezoAfuera && afuera(e)) cerrar();
      empezoAfuera = false;
    });
  }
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

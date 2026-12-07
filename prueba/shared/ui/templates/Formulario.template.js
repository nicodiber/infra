// @ts-check
/**
 * Molde T3: formulario por secciones GENERADO desde el modelo de campos (AT05-A, RS24-A).
 * Valida con `shared/core/validacion.js` y muestra el error junto al campo. Sabe si hay
 * cambios sin guardar (`sucio()`), para preguntar «¿Descartar los cambios?» (RS26-A).
 */
import { pareceContrasena, AVISO_CONTRASENA } from '../../utils/contrasena.js';
import { h } from '../../utils/h.js';
import { Campo } from '../atoms/Campo.atom.js';
import { Select } from '../atoms/Select.atom.js';
import { Boton } from '../atoms/Boton.atom.js';
import { CampoConEtiqueta } from '../molecules/CampoConEtiqueta.molecule.js';
import { camposDeSeccion, esObligatorio } from '../../core/campos.js';
import { normalizar, validar } from '../../core/validacion.js';

/** @typedef {import('../../core/campos.js').ModeloEntidad} ModeloEntidad */
/** @typedef {import('../../core/campos.js').DefCampo} DefCampo */
/** @typedef {import('../../core/campos.js').Valores} Valores */
/** @typedef {{ valor: string, texto: string }} Opcion */

/**
 * @typedef {object} OpcionesFormulario
 * @property {ModeloEntidad} modelo
 * @property {Valores} valores Valores iniciales (alta) o el registro vigente (edición).
 * @property {Record<string, Opcion[]>} [opcionesReferencia] Opciones de cada campo de referencia.
 * @property {Record<string, () => Promise<Opcion | null>>} [crearNuevo] Crear nuevo, por campo
 *   de referencia (CN47-A): abre el alta encima y devuelve lo creado, que queda elegido.
 * @property {Node} [encabezado] Algo antes de las secciones (p. ej. elegir la organización, DV04-A).
 * @property {string} [textoGuardar]
 * @property {(valores: Valores) => Promise<Record<string, string> | void>} alGuardar Recibe los
 *   valores normalizados y válidos. Puede devolver errores extra (p. ej. referencias).
 * @property {() => void} alCancelar
 */

/**
 * @param {OpcionesFormulario} op
 * @returns {{ elemento: HTMLFormElement, sucio: () => boolean }}
 */
export function Formulario(op) {
  const { modelo } = op;
  /** @type {Valores} */
  const valores = { ...op.valores };
  const inicial = JSON.stringify(normalizar(modelo, op.valores));
  /** @type {Record<string, string>} */
  let errores = {};
  /** @type {Record<string, Opcion[]>} */
  const opcionesRef = structuredClone(op.opcionesReferencia ?? {});
  let guardado = false;

  const cuerpo = h('div', { class: 'formulario__cuerpo' });
  const aviso = h('p', { class: 'formulario__aviso', role: 'alert', hidden: true });
  const form = /** @type {HTMLFormElement} */ (
    h(
      'form',
      { class: 'formulario', novalidate: true },
      op.encabezado ?? null,
      aviso,
      cuerpo,
      h(
        'div',
        { class: 'formulario__acciones' },
        Boton({ texto: 'Cancelar', alHacerClic: () => op.alCancelar() }),
        Boton({ texto: op.textoGuardar ?? 'Guardar', variante: 'primario', tipo: 'submit' }),
      ),
    )
  );

  /** @param {DefCampo} c */
  function control(c) {
    return (/** @type {{ id: string, describidoPor?: string, invalido: boolean }} */ a) => {
      const v = valores[c.nombre];
      /** @param {any} nuevo */
      const cambiar = (nuevo) => {
        valores[c.nombre] = nuevo;
      };
      /** @param {any} nuevo */
      const cambiarYDibujar = (nuevo) => {
        valores[c.nombre] = nuevo;
        dibujar();
      };
      const comun = { nombre: c.nombre, obligatorio: esObligatorio(c, valores), ...a };
      switch (c.tipo) {
        case 'textoLargo': {
          const area = Campo({ ...comun, tipo: 'textarea', valor: v ?? '', alCambiar: cambiar });
          if (!c.avisarContrasena) return area;
          // CR02-B: aviso (no bloquea) si parece que escribieron una contraseña.
          const avisoClave = h(
            'p',
            { class: 'formulario__aviso-clave', role: 'status', hidden: !pareceContrasena(v) },
            AVISO_CONTRASENA,
          );
          area.addEventListener('input', () => {
            avisoClave.hidden = !pareceContrasena(/** @type {HTMLTextAreaElement} */ (area).value);
          });
          return h('div', null, area, avisoClave);
        }
        case 'entero':
          return Campo({ ...comun, tipo: 'number', valor: v ?? '', alCambiar: cambiar });
        case 'fecha':
          return Campo({ ...comun, tipo: 'date', valor: v ?? '', mono: true, alCambiar: cambiar });
        case 'opcion':
          return Select({
            ...comun,
            valor: v ?? '',
            placeholder: 'Elegí una opción',
            opciones: c.opciones ?? [],
            alCambiar: cambiarYDibujar,
          });
        case 'siNo':
          return h('input', {
            type: 'checkbox',
            id: a.id,
            name: c.nombre,
            class: 'formulario__casilla',
            checked: Boolean(v),
            onChange: (/** @type {Event} */ e) =>
              cambiar(/** @type {HTMLInputElement} */ (e.currentTarget).checked),
          });
        case 'referencia': {
          const select = Select({
            ...comun,
            valor: v ?? '',
            placeholder: 'Sin elegir',
            opciones: opcionesRef[c.nombre] ?? [],
            alCambiar: cambiar,
          });
          const crear = op.crearNuevo?.[c.nombre];
          if (!crear) return select;
          return h(
            'div',
            { class: 'formulario__referencia' },
            select,
            Boton({
              texto: 'Crear nuevo',
              icono: 'agregar',
              variante: 'texto',
              alHacerClic: async () => {
                const creado = await crear();
                if (!creado) return;
                (opcionesRef[c.nombre] ??= []).push(creado);
                cambiarYDibujar(creado.valor);
              },
            }),
          );
        }
        default:
          return Campo({ ...comun, valor: v ?? '', mono: c.mono, alCambiar: cambiar });
      }
    };
  }

  function dibujar() {
    cuerpo.replaceChildren(
      ...modelo.secciones.map((s) => {
        const campos = camposDeSeccion(modelo, s, valores);
        if (campos.length === 0) return h('span', { hidden: true });
        return h(
          'fieldset',
          { class: 'formulario__seccion' },
          h('legend', null, s),
          campos.map((c) =>
            CampoConEtiqueta({
              etiqueta: c.etiqueta,
              obligatorio: esObligatorio(c, valores),
              ayuda: c.ayuda,
              error: errores[c.nombre],
              control: control(c),
            }),
          ),
        );
      }),
    );
  }

  // Un solo guardado a la vez: un doble clic no crea dos registros.
  let enviando = false;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (enviando) return;
    const limpios = normalizar(modelo, valores);
    errores = validar(modelo, limpios);
    if (Object.keys(errores).length === 0) {
      enviando = true;
      const botones = [...form.querySelectorAll('button[type="submit"]')];
      botones.forEach((b) => b.setAttribute('disabled', ''));
      try {
        errores = (await op.alGuardar(limpios)) ?? {};
      } catch (error) {
        // Cualquier otro problema (conflicto, permiso, almacenamiento) se muestra; no se pierde.
        aviso.hidden = false;
        aviso.textContent =
          error instanceof Error && error.message
            ? `No se pudo guardar: ${error.message}`
            : 'No se pudo guardar. Probá de nuevo.';
        return;
      } finally {
        enviando = false;
        botones.forEach((b) => b.removeAttribute('disabled'));
      }
    } else Object.assign(valores, limpios);
    const cantidad = Object.keys(errores).length;
    if (cantidad === 0) {
      guardado = true;
      return;
    }
    aviso.hidden = false;
    aviso.textContent =
      cantidad === 1 ? 'Revisá el campo marcado.' : `Revisá los ${cantidad} campos marcados.`;
    dibujar();
    /** @type {HTMLElement | null} */ (form.querySelector('[aria-invalid="true"]'))?.focus();
  });

  dibujar();
  return {
    elemento: form,
    sucio: () => !guardado && JSON.stringify(normalizar(modelo, valores)) !== inicial,
  };
}

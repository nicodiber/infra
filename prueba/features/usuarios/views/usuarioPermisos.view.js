// @ts-check
/**
 * Plantillas + ajuste manual por grupo del formulario de usuario (partido de
 * usuarioForm.view.js por tamaño, TK02-A). Dibuja las casillas, muestra de dónde sale cada
 * permiso (de plantilla, sumado, quitado) y deshabilita lo que quien edita no puede dar.
 */
import { h } from '../../../shared/utils/h.js';
import {
  GRUPOS,
  NIVELES,
  NOMBRES_GRUPO,
  permisosEfectivos,
  permisosQueNoPuedeDar,
} from '../../../shared/core/permisos.js';

/** @typedef {import('../../../shared/core/permisos.js').Permiso} Permiso */
/** @typedef {import('../../../shared/core/permisos.js').UsuarioPermisos} UsuarioPermisos */

const NOMBRE_NIVEL = { ver: 'Ver', cargar: 'Cargar', verCredenciales: 'Ver credenciales' };

/**
 * @typedef {object} EstadoPermisos
 * @property {string} usuario_rol
 * @property {Set<string>} usuario_plantillas
 * @property {Set<Permiso>} sumados
 * @property {Set<Permiso>} quitados
 */

/**
 * @param {{ zona: HTMLElement, v: EstadoPermisos, candidato: () => UsuarioPermisos,
 *   usuario: UsuarioPermisos, previo: UsuarioPermisos | undefined,
 *   plantillas: import('../../../shared/core/permisos.js').Plantilla[], propio: boolean }} op
 */
export function dibujarPermisosUsuario(op) {
  const { zona: zonaPermisos, v, candidato, usuario, previo, plantillas, propio } = op;
  const dibujarPermisos = () => dibujarPermisosUsuario(op);
  const esOperario = v.usuario_rol === 'operario';
  const sinPlantillas = {
    ...candidato(),
    usuario_plantillas: [],
    usuario_permisos_sumados: [],
    usuario_permisos_quitados: [],
  };
  const conPlantillas = permisosEfectivos(
    { ...candidato(), usuario_permisos_sumados: [], usuario_permisos_quitados: [] },
    plantillas,
  );
  const efectivos = permisosEfectivos(candidato(), plantillas);
  const antes = previo ? permisosEfectivos(previo, plantillas) : new Set();
  const noPuede = (/** @type {Permiso} */ p) =>
    !antes.has(p) && permisosQueNoPuedeDar(usuario, sinPlantillas, [p], plantillas).length > 0;

  const casillasPlantillas = esOperario
    ? h(
        'fieldset',
        { class: 'formulario__seccion' },
        h('legend', null, 'Plantillas'),
        plantillas.map((p) => {
          const caja = /** @type {HTMLInputElement} */ (
            h('input', { type: 'checkbox', disabled: propio })
          );
          caja.checked = v.usuario_plantillas.has(p.id);
          caja.addEventListener('change', () => {
            if (caja.checked) v.usuario_plantillas.add(p.id);
            else v.usuario_plantillas.delete(p.id);
            dibujarPermisos();
          });
          return h(
            'label',
            { class: 'casilla' },
            caja,
            h(
              'span',
              null,
              h('strong', null, p.plantilla_nombre),
              h('span', null, p.plantilla_descripcion ?? ''),
            ),
          );
        }),
      )
    : null;

  const niveles = esOperario ? NIVELES : /** @type {const} */ (['verCredenciales']);
  const filas = GRUPOS.map((g) =>
    h(
      'tr',
      null,
      h('th', { scope: 'row' }, NOMBRES_GRUPO[g]),
      niveles.map((n) => {
        const p = /** @type {Permiso} */ (`${g}:${n}`);
        const tiene = esOperario ? efectivos.has(p) : v.sumados.has(p);
        const deBase = esOperario && conPlantillas.has(p);
        const caja = /** @type {HTMLInputElement} */ (
          h('input', {
            type: 'checkbox',
            'aria-label': `${NOMBRES_GRUPO[g]}: ${NOMBRE_NIVEL[n]}`,
            disabled: propio || (!tiene && noPuede(p)),
            title: !tiene && noPuede(p) ? 'No podés dar un permiso que no tenés' : '',
          })
        );
        caja.checked = tiene;
        caja.addEventListener('change', () => {
          // Ajuste manual sobre lo que dan las plantillas: sumar o quitar.
          if (caja.checked) {
            v.quitados.delete(p);
            if (!deBase) v.sumados.add(p);
            if (n === 'cargar') v.quitados.delete(/** @type {Permiso} */ (`${g}:ver`));
          } else {
            v.sumados.delete(p);
            if (deBase || efectivos.has(p)) v.quitados.add(p);
            if (n === 'ver') v.sumados.delete(/** @type {Permiso} */ (`${g}:cargar`));
          }
          dibujarPermisos();
        });
        const marca = deBase ? (tiene ? 'de plantilla' : 'quitado') : tiene ? 'sumado' : '';
        return h(
          'td',
          null,
          h(
            'label',
            { class: 'casilla-permiso' },
            caja,
            marca ? h('span', { class: 'casilla-permiso__marca' }, marca) : null,
          ),
        );
      }),
    ),
  );
  zonaPermisos.replaceChildren(
    ...[
      casillasPlantillas,
      h(
        'fieldset',
        { class: 'formulario__seccion formulario__seccion--ancha' },
        h('legend', null, esOperario ? 'Ajuste manual por grupo' : 'Ver credenciales por grupo'),
        h(
          'p',
          { class: 'ayuda' },
          esOperario
            ? '«Cargar» es crear y editar (nunca dar de baja) e incluye «ver». Usuarios y Solicitudes no están en los grupos.'
            : 'El Admin tiene todo en su organización salvo ver credenciales, que se suma por grupo (CR01-B).',
        ),
        h(
          'table',
          { class: 'tabla tabla--permisos' },
          h(
            'thead',
            null,
            h(
              'tr',
              null,
              h('th', { scope: 'col' }, 'Grupo'),
              niveles.map((n) => h('th', { scope: 'col' }, NOMBRE_NIVEL[n])),
            ),
          ),
          h('tbody', null, filas),
        ),
      ),
    ].filter((x) => x !== null),
  );
}

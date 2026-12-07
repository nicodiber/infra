// @ts-check
/**
 * Vistas provisorias del marco (ola 0, sesión 2): Inicio, módulo en construcción, sin acceso y
 * no encontrada. Las pantallas reales de cada módulo viven en `features/<módulo>/views/`.
 */
import { h } from '../shared/utils/h.js';
import { Campo } from '../shared/ui/atoms/Campo.atom.js';
import { Chip } from '../shared/ui/atoms/Chip.atom.js';
import { EtiquetaEstado } from '../shared/ui/atoms/EtiquetaEstado.atom.js';
import { CampoConEtiqueta } from '../shared/ui/molecules/CampoConEtiqueta.molecule.js';
import { NOMBRES_GRUPO, GRUPOS, puede } from '../shared/core/permisos.js';
import { Boton } from '../shared/ui/atoms/Boton.atom.js';
import { pedirAcceso } from '../features/solicitudes/views/pedidos.view.js';

/** @typedef {import('../shared/core/sesion.js').UsuarioSesion} UsuarioSesion */
/** @typedef {import('./router.js').Filtros} Filtros */

const NOMBRE_ROL = { superadmin: 'Superadmin', admin: 'Admin', operario: 'Operario' };

/**
 * Inicio de la organización: quién sos y qué podés hacer (sirve para probar los roles).
 * @param {UsuarioSesion} usuario
 * @param {string} organizacion
 */
export function VistaInicio(usuario, organizacion) {
  // Se pregunta al módulo de permisos, nunca por el rol (src/CLAUDE.md).
  const nivelDe = (/** @type {import('../shared/core/permisos.js').Grupo} */ grupo) =>
    puede(usuario, 'cargar', { grupo })
      ? 'ver y cargar'
      : puede(usuario, 'ver', { grupo })
        ? 'solo ver'
        : 'sin acceso';
  const resumen = h(
    'div',
    null,
    puede(usuario, 'verGlobal')
      ? h(
          'p',
          null,
          'Acceso total a todas las organizaciones, a Licencias, Solicitudes, Usuarios y Ajustes.',
        )
      : null,
    h(
      'ul',
      null,
      GRUPOS.map((g) => h('li', null, `${NOMBRES_GRUPO[g]}: ${nivelDe(g)}`)),
    ),
  );
  return h(
    'section',
    null,
    h('h1', null, organizacion),
    h(
      'p',
      null,
      'Estás viendo la app como ',
      h('strong', null, usuario.usuario_nombre),
      ' · ',
      EtiquetaEstado({ texto: NOMBRE_ROL[usuario.usuario_rol], estado: 'info', icono: 'persona' }),
    ),
    h('h2', null, 'Tus permisos'),
    resumen,
  );
}

/**
 * Pantalla de un módulo que todavía no está hecho. Muestra los filtros de la URL para probar
 * que se guardan y se comparten con el enlace.
 * @param {{ titulo: string, filtros: Filtros, alFiltrar: (f: Filtros) => void }} op
 */
export function VistaEnConstruccion({ titulo, filtros, alFiltrar }) {
  return h(
    'section',
    null,
    h('h1', null, titulo),
    h(
      'p',
      null,
      'Esta pantalla llega en la próxima sesión. El buscador ya guarda el filtro en la URL.',
    ),
    h(
      'div',
      { style: 'max-width: 360px; margin-bottom: var(--esp-4)' },
      CampoConEtiqueta({
        etiqueta: 'Buscar',
        ayuda: 'Escribí y apretá Enter.',
        control: (a) => {
          const campo = Campo({ nombre: 'q', tipo: 'search', valor: filtros.q ?? '', ...a });
          campo.addEventListener('change', () => alFiltrar({ ...filtros, q: campo.value }));
          return campo;
        },
      }),
    ),
    h(
      'div',
      { class: 'cat-fila', style: 'display:flex; gap: var(--esp-2); flex-wrap: wrap' },
      Object.entries(filtros).map(([clave, valor]) =>
        Chip({
          texto: `${clave}: ${valor}`,
          alQuitar: () => {
            const resto = { ...filtros };
            delete resto[clave];
            alFiltrar(resto);
          },
        }),
      ),
    ),
  );
}

/**
 * Sin permiso para ver el módulo. Con contexto y grupo, ofrece «Pedir acceso» (RS22).
 * @param {import('./contexto.js').ContextoVista | null} [ctx]
 * @param {import('../shared/core/permisos.js').Grupo | null} [grupo]
 */
export function VistaSinAcceso(ctx = null, grupo = null) {
  const puedePedir =
    ctx &&
    grupo &&
    ctx.usuario.organizacion_id &&
    ctx.organizacion?.id === ctx.usuario.organizacion_id;
  return h(
    'section',
    null,
    h('h1', null, 'No tenés acceso a este módulo'),
    h(
      'p',
      null,
      puedePedir
        ? `Pedile acceso a un Admin de tu organización. Pedís «${NOMBRES_GRUPO[grupo]}».`
        : 'Pedile acceso a un Admin de tu organización.',
    ),
    puedePedir
      ? Boton({
          texto: 'Pedir acceso',
          icono: 'agregar',
          variante: 'primario',
          alHacerClic: () => pedirAcceso(ctx, grupo),
        })
      : null,
  );
}

/** Ruta inexistente. */
export function VistaNoEncontrada() {
  return h(
    'section',
    null,
    h('h1', null, 'No encontramos esta pantalla'),
    h('p', null, h('a', { href: '#/' }, 'Volver al inicio')),
  );
}

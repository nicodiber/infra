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
import {
  NOMBRES_GRUPO,
  GRUPOS,
  permisosEfectivos,
  PLANTILLAS_INICIALES,
} from '../shared/core/permisos.js';

/** @typedef {import('../shared/core/sesion.js').UsuarioSesion} UsuarioSesion */
/** @typedef {import('./router.js').Filtros} Filtros */

const NOMBRE_ROL = { superadmin: 'Superadmin', admin: 'Admin', operario: 'Operario' };

/**
 * Inicio de la organización: quién sos y qué podés hacer (sirve para probar los roles).
 * @param {UsuarioSesion} usuario
 * @param {string} organizacion
 */
export function VistaInicio(usuario, organizacion) {
  const efectivos = permisosEfectivos(usuario, PLANTILLAS_INICIALES);
  const resumen =
    usuario.usuario_rol === 'operario'
      ? h(
          'ul',
          null,
          GRUPOS.map((g) => {
            const nivel = efectivos.has(`${g}:cargar`)
              ? 'ver y cargar'
              : efectivos.has(`${g}:ver`)
                ? 'solo ver'
                : 'sin acceso';
            return h('li', null, `${NOMBRES_GRUPO[g]}: ${nivel}`);
          }),
        )
      : h(
          'p',
          null,
          usuario.usuario_rol === 'superadmin'
            ? 'Acceso total a todas las organizaciones y al menú Global.'
            : 'Acceso total a tu organización. Ver contraseñas requiere «ver credenciales».',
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

/** Sin permiso para ver el módulo. */
export function VistaSinAcceso() {
  return h(
    'section',
    null,
    h('h1', null, 'No tenés acceso a este módulo'),
    h(
      'p',
      null,
      'Pedile acceso a un Admin de tu organización. «Pedir acceso» llega en la próxima versión.',
    ),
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

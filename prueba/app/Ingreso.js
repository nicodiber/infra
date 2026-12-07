// @ts-check
/**
 * Pantalla de ingreso de la demo (OL70-B), con el estilo de Stitch (auth_ingreso).
 * Usuario y contraseña son FICTICIOS y se muestran acá mismo: es una demo, no seguridad.
 * El ingreso real (F-001) llega con el servidor.
 */
import { h } from '../shared/utils/h.js';
import { Boton } from '../shared/ui/atoms/Boton.atom.js';
import { Campo } from '../shared/ui/atoms/Campo.atom.js';
import { Icono } from '../shared/ui/atoms/Icono.atom.js';
import { CampoConEtiqueta } from '../shared/ui/molecules/CampoConEtiqueta.molecule.js';

/** @typedef {import('../shared/core/sesion.js').Sesion} Sesion */

/**
 * @param {Sesion} sesion
 * @param {() => void} alIngresar
 * @returns {HTMLElement}
 */
export function PantallaIngreso(sesion, alIngresar) {
  const version = document.querySelector('meta[name="version"]')?.getAttribute('content') ?? '';
  const usuario = /** @type {HTMLInputElement} */ (Campo({ nombre: 'usuario' }));
  const clave = /** @type {HTMLInputElement} */ (Campo({ nombre: 'clave', tipo: 'password' }));
  usuario.autocomplete = 'username';
  clave.autocomplete = 'current-password';
  const aviso = h('p', { class: 'ingreso__aviso', role: 'alert', hidden: true });

  const form = /** @type {HTMLFormElement} */ (
    h(
      'form',
      {
        class: 'ingreso__form',
        novalidate: true,
        onSubmit: (/** @type {SubmitEvent} */ e) => {
          e.preventDefault();
          if (sesion.ingresar(usuario.value, clave.value)) return alIngresar();
          aviso.hidden = false;
          aviso.textContent =
            'Usuario o contraseña incorrectos. Usá uno de los accesos de ejemplo.';
          clave.select();
        },
      },
      h(
        'h1',
        { class: 'ingreso__titulo' },
        'SINET: Infradoc',
        version ? h('span', { class: 'ingreso__version' }, version) : null,
      ),
      aviso,
      CampoConEtiqueta({
        etiqueta: 'Usuario',
        control: (a) => Object.assign(usuario, { id: a.id }),
      }),
      CampoConEtiqueta({
        etiqueta: 'Contraseña',
        control: (a) => Object.assign(clave, { id: a.id }),
      }),
      Boton({ texto: 'Ingresar', variante: 'primario', tipo: 'submit' }),
    )
  );

  const accesos = sesion.usuarios.map((u) =>
    h(
      'button',
      {
        type: 'button',
        class: 'ingreso__acceso',
        onClick: () => {
          usuario.value = u.usuario_login;
          clave.value = u.usuario_clave_demo;
          form.requestSubmit();
        },
      },
      h(
        'span',
        null,
        h('strong', null, u.usuario_nombre),
        h('span', { class: 'ingreso__credencial' }, `${u.usuario_login} · ${u.usuario_clave_demo}`),
      ),
      Icono('derecha', { tamano: 20 }),
    ),
  );

  return h(
    'main',
    { class: 'ingreso' },
    h(
      'div',
      { class: 'ingreso__tarjeta' },
      form,
      h(
        'div',
        { class: 'ingreso__rapidos' },
        h('h2', null, 'Accesos de ejemplo'),
        h(
          'p',
          null,
          'Es una demo con datos ficticios: estos usuarios y contraseñas son públicos y no protegen nada.',
        ),
        h('div', { class: 'ingreso__accesos' }, accesos),
      ),
    ),
  );
}

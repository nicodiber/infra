// @ts-check
/**
 * Marco de la app: cabecera, aviso «Sin conexión», menú lateral (organización + Global) y la
 * zona de contenido donde dibuja el router. El marco NO decide permisos: recibe el estado de
 * cada módulo ya calculado por el módulo de permisos.
 */
import { h } from '../shared/utils/h.js';
import { Icono } from '../shared/ui/atoms/Icono.atom.js';
import { Boton } from '../shared/ui/atoms/Boton.atom.js';
import { AvisoSinConexion } from './AvisoSinConexion.js';

/** @typedef {import('./menu.js').ModuloMenu} ModuloMenu */

/**
 * Estado de un módulo en el menú (CN41-A, RS22):
 * - `activo`: con datos; muestra la cantidad si se conoce.
 * - `vacio`: sin datos todavía; atenuado con «0».
 * - `sinPermiso`: deshabilitado («Pedir acceso» llega en la ola 1).
 * - `proximamente`: todavía no existe.
 * @typedef {{ estado: 'activo' | 'vacio' | 'sinPermiso' | 'proximamente', cantidad?: number }} EstadoModulo
 */

/**
 * @typedef {object} OpcionesMenu
 * @property {{ id: string, nombre: string } | null} organizacion Organización actual.
 * @property {ModuloMenu[]} modulos
 * @property {(m: ModuloMenu) => EstadoModulo} estadoDe
 * @property {ModuloMenu[]} [administracion] Abajo: Solicitudes y Usuarios de la organización.
 * @property {(m: ModuloMenu) => EstadoModulo} [estadoAdministracionDe]
 * @property {ModuloMenu[] | null} global Superadmin: ítems globales de arriba (Organizaciones);
 *   null si el usuario no ve lo global. Con ellos el menú va sin títulos de sección (Stitch).
 * @property {ModuloMenu[]} [globalAbajo] Superadmin: al pie (Solicitudes, Usuarios, Ajustes).
 * @property {(m: ModuloMenu) => EstadoModulo} [estadoGlobalDe]
 */

/** Crea el marco vacío. */
export function crearMarco() {
  // Menú lateral (Stitch): compacto con la marca, la versión y el ícono de cada módulo. Al
  // pasar el mouse (o con el teclado) se despliega ENCIMA del contenido, sin mover nada: los
  // ítems tienen la misma altura en los dos estados. Al elegir un ítem se pliega enseguida.
  const version = document.querySelector('meta[name="version"]')?.getAttribute('content') ?? '';
  const secciones = h('div', { class: 'marco__secciones' });
  const menu = h(
    'nav',
    { class: 'marco__menu', 'aria-label': 'Menú principal' },
    h(
      'a',
      { class: 'menu-marca', href: '#/', title: 'Ir al inicio' },
      h('span', { class: 'menu-marca__empresa' }, 'SINET'),
      h('span', { class: 'menu-marca__nombre' }, 'Infradoc'),
      version ? h('span', { class: 'menu-marca__version' }, version) : null,
    ),
    secciones,
  );
  const abrir = () => menu.classList.add('marco__menu--abierto');
  const plegar = () => menu.classList.remove('marco__menu--abierto');
  menu.addEventListener('mouseenter', abrir);
  menu.addEventListener('mouseleave', plegar);
  // Con el teclado se abre al entrar con Tab; un clic con el mouse no lo reabre.
  menu.addEventListener('focusin', () => {
    if (menu.matches(':focus-visible, :has(:focus-visible)')) abrir();
  });
  menu.addEventListener('focusout', (e) => {
    if (!menu.contains(/** @type {Node | null} */ (e.relatedTarget))) plegar();
  });
  menu.addEventListener('click', (e) => {
    if (!(e.target instanceof Element) || !e.target.closest('a[href]')) return;
    plegar();
    /** @type {HTMLElement | null} */ (document.activeElement)?.blur?.();
  });
  const zonaCabecera = h('div', { class: 'marco__acciones' });
  const titulo = h('span', { class: 'marco__organizacion' });
  const contenido = h('main', { class: 'marco__contenido', id: 'contenido', tabindex: -1 });
  const elemento = h(
    'div',
    { class: 'marco' },
    h(
      'header',
      { class: 'marco__cabecera' },
      Boton({
        texto: 'Abrir o cerrar el menú',
        icono: 'menu',
        soloIcono: true,
        variante: 'texto',
        alHacerClic: () => elemento.classList.toggle('marco--menu-abierto'),
      }),
      h('a', { class: 'marco__marca', href: '#/' }, 'Infradoc'),
      titulo,
      zonaCabecera,
    ),
    AvisoSinConexion(),
    menu,
    contenido,
  );

  return {
    elemento,
    /** Donde el router dibuja cada pantalla. */
    contenido,
    /** @param {Node} nodo Selector de sesión simulada, usuario, etc. */
    ponerAcciones(nodo) {
      zonaCabecera.replaceChildren(nodo);
    },
    /** @param {OpcionesMenu} op */
    dibujarMenu(op) {
      titulo.textContent = op.organizacion?.nombre ?? '';
      const base = op.organizacion ? `#/org/${encodeURIComponent(op.organizacion.id)}` : null;
      /** @type {HTMLElement[]} */
      const lista = [];
      /** @type {(m: ModuloMenu) => EstadoModulo} */
      const activo = () => ({ estado: 'activo' });
      let cantidad = 0;
      let titulos = 0;
      if (op.global) {
        // Superadmin (prueba de la v0.13.0): sin «Global» ni el nombre de la organización;
        // arriba Organizaciones y los módulos de la organización elegida, al pie lo global.
        const estadoGlobal = op.estadoGlobalDe ?? activo;
        const arriba = op.global.map((m) => item(m, estadoGlobal(m), `#/global/${m.id}`));
        if (base) arriba.push(...op.modulos.map((m) => item(m, op.estadoDe(m), `${base}/${m.id}`)));
        const abajo = (op.globalAbajo ?? []).map((m) =>
          item(m, estadoGlobal(m), `#/global/${m.id}`),
        );
        lista.push(seccion(null, arriba));
        if (abajo.length) {
          lista.push(seccion(null, abajo, 'menu-seccion--abajo'));
          titulos++; // la línea y el margen del pie ocupan como un título
        }
        cantidad += arriba.length + abajo.length;
      } else if (base) {
        lista.push(
          seccion(
            op.organizacion?.nombre ?? 'Organización',
            op.modulos.map((m) => item(m, op.estadoDe(m), `${base}/${m.id}`)),
          ),
        );
        cantidad += op.modulos.length;
        titulos++;
        const adm = op.administracion ?? [];
        if (adm.length) {
          const estadoAdm = op.estadoAdministracionDe ?? activo;
          lista.push(
            seccion(
              'Administración',
              adm.map((m) => item(m, estadoAdm(m), `${base}/${m.id}`)),
            ),
          );
          cantidad += adm.length;
          titulos++;
        }
      }
      // La altura de cada ítem se reparte según la pantalla, para no tener que scrollear.
      menu.style.setProperty('--menu-items', String(cantidad));
      menu.style.setProperty('--menu-secciones', String(titulos));
      secciones.replaceChildren(...lista);
    },
    /** Resalta el ítem cuyo enlace es el comienzo de la ruta actual. @param {string} ruta */
    marcarActivo(ruta) {
      elemento.classList.remove('marco--menu-abierto');
      for (const a of menu.querySelectorAll('a[href]')) {
        const destino = (a.getAttribute('href') ?? '').slice(1);
        const activo = ruta === destino || ruta.startsWith(destino + '/');
        a.classList.toggle('menu-item--actual', activo);
        if (activo) a.setAttribute('aria-current', 'page');
        else a.removeAttribute('aria-current');
      }
    },
  };
}

/** @param {string | null} titulo null = sin título @param {HTMLElement[]} items @param {string} [clase] */
function seccion(titulo, items, clase) {
  return h(
    'div',
    { class: ['menu-seccion', clase] },
    titulo ? h('p', { class: 'menu-seccion__titulo' }, titulo) : null,
    h(
      'ul',
      null,
      items.map((i) => h('li', null, i)),
    ),
  );
}

/**
 * @param {ModuloMenu} m
 * @param {EstadoModulo} e
 * @param {string} href
 */
function item(m, e, href) {
  const contenido = [Icono(m.icono), h('span', { class: 'menu-item__texto' }, m.titulo)];
  const ayuda = { title: m.titulo }; // en el menú compacto, el nombre aparece al apoyar el mouse
  if (e.estado === 'proximamente') {
    return h(
      'span',
      { class: 'menu-item menu-item--inactivo', 'aria-disabled': 'true', ...ayuda },
      contenido,
      h('span', { class: 'menu-item__marca' }, 'Próximamente'),
    );
  }
  if (e.estado === 'sinPermiso') {
    return h(
      'a',
      {
        class: 'menu-item menu-item--inactivo',
        href,
        title: 'No tenés acceso a este módulo. Entrá para pedir acceso.',
      },
      contenido,
      Icono('candado', { tamano: 16, etiqueta: 'Sin acceso' }),
    );
  }
  return h(
    'a',
    { class: ['menu-item', e.estado === 'vacio' && 'menu-item--vacio'], href, ...ayuda },
    contenido,
    e.estado === 'vacio'
      ? h('span', { class: 'menu-item__cantidad' }, '0')
      : e.cantidad !== undefined
        ? h('span', { class: 'menu-item__cantidad' }, e.cantidad)
        : null,
  );
}

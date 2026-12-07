// @ts-check
/**
 * Router por hash. La URL guarda la pantalla Y los filtros, así se puede compartir o volver
 * atrás sin perderlos: `#/org/<id>/licencias?estado=por-vencer&q=antivirus`.
 * Las funciones de texto (parsear, construir, coincidir) son puras y se prueban con node:test.
 */

/** @typedef {Record<string, string>} Filtros */
/** @typedef {{ ruta: string, filtros: Filtros }} Ubicacion */
/** @typedef {{ params: Record<string, string>, filtros: Filtros, ruta: string }} Contexto */
/** @typedef {{ patron: string, vista: (contexto: Contexto) => Node | Promise<Node> }} DefinicionRuta */

/**
 * `#/org/o1/licencias?estado=vencida` → `{ ruta: '/org/o1/licencias', filtros: { estado: 'vencida' } }`.
 * @param {string} hash
 * @returns {Ubicacion}
 */
export function parsearHash(hash) {
  const sinNumeral = hash.replace(/^#/, '');
  const [camino = '', consulta = ''] = sinNumeral.split('?');
  const ruta = '/' + camino.split('/').filter(Boolean).join('/');
  /** @type {Filtros} */
  const filtros = {};
  for (const [clave, valor] of new URLSearchParams(consulta)) {
    if (valor !== '') filtros[clave] = valor;
  }
  return { ruta, filtros };
}

/**
 * Inversa de `parsearHash`. Omite filtros vacíos y los ordena para que la URL sea estable.
 * @param {string} ruta
 * @param {Filtros} [filtros]
 * @returns {string}
 */
export function construirHash(ruta, filtros = {}) {
  const pares = Object.entries(filtros)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .sort(([a], [b]) => a.localeCompare(b));
  const consulta = new URLSearchParams(pares).toString();
  return '#' + ruta + (consulta ? '?' + consulta : '');
}

/**
 * Compara una ruta con un patrón con parámetros: `/org/:org/licencias/:id`.
 * @param {string} patron
 * @param {string} ruta
 * @returns {Record<string, string> | null} Parámetros, o null si no coincide.
 */
export function coincidir(patron, ruta) {
  const partesPatron = patron.split('/').filter(Boolean);
  const partesRuta = ruta.split('/').filter(Boolean);
  if (partesPatron.length !== partesRuta.length) return null;
  /** @type {Record<string, string>} */
  const params = {};
  for (let i = 0; i < partesPatron.length; i++) {
    const p = partesPatron[i];
    const r = partesRuta[i];
    if (p.startsWith(':')) params[p.slice(1)] = decodeURIComponent(r);
    else if (p !== r) return null;
  }
  return params;
}

/**
 * Busca la primera ruta que coincide.
 * @param {DefinicionRuta[]} rutas
 * @param {string} ruta
 * @returns {{ definicion: DefinicionRuta, params: Record<string, string> } | null}
 */
export function resolver(rutas, ruta) {
  for (const definicion of rutas) {
    const params = coincidir(definicion.patron, ruta);
    if (params) return { definicion, params };
  }
  return null;
}

/**
 * Router del navegador: escucha `hashchange` y dibuja la vista en `destino`.
 * @param {{ rutas: DefinicionRuta[], destino: HTMLElement, noEncontrada: (c: Contexto) => Node,
 *   alCambiar?: (c: Contexto) => void }} config
 */
export function crearRouter({ rutas, destino, noEncontrada, alCambiar }) {
  let turno = 0;
  /** @type {(() => boolean | Promise<boolean>) | null} */
  let guardia = null;
  // Posición de cada entrada del historial del navegador (en history.state): sirve para saber
  // si un cambio de hash fue «Atrás» o una navegación nueva, y deshacerlo sin romper la pila.
  let posicion = 0;
  let ignorarProximo = false;
  const posDe = (/** @type {any} */ estado) =>
    typeof estado?.posicion === 'number' ? estado.posicion : null;
  function marcarPosicion() {
    const p = posDe(history.state);
    if (p !== null) posicion = p;
    else {
      posicion += 1;
      history.replaceState({ posicion }, '', location.hash || '#/');
    }
  }
  async function dibujar() {
    marcarPosicion();
    const { ruta, filtros } = parsearHash(location.hash || '#/');
    const encontrada = resolver(rutas, ruta);
    /** @type {Contexto} */
    const contexto = { params: encontrada?.params ?? {}, filtros, ruta };
    const miTurno = ++turno;
    guardia = null;
    const nodo = encontrada ? await encontrada.definicion.vista(contexto) : noEncontrada(contexto);
    if (miTurno !== turno) return; // llegó otra navegación mientras cargaba
    destino.replaceChildren(nodo);
    alCambiar?.(contexto);
  }
  /** Antes de cambiar de pantalla, pregunta a la guardia (cambios sin guardar, RS26-A). */
  async function alCambiarHash() {
    if (ignorarProximo) {
      ignorarProximo = false; // es la vuelta atrás que hicimos nosotros al cancelar
      return;
    }
    if (!guardia) return dibujar();
    // El navegador ya se movió. «Atrás» llega a una entrada con posición menor.
    const destinoPos = posDe(history.state);
    const fueAtras = destinoPos !== null && destinoPos < posicion;
    if (await guardia()) {
      guardia = null;
      return dibujar(); // ya estamos en el destino: no se agrega ni se pisa ninguna entrada
    }
    // Seguir editando: volver a la entrada del formulario sin perder la anterior.
    ignorarProximo = true;
    if (fueAtras) history.forward();
    else history.back();
  }
  return {
    iniciar() {
      window.addEventListener('hashchange', alCambiarHash);
      window.addEventListener('beforeunload', (e) => {
        if (guardia) e.preventDefault();
      });
      return dibujar();
    },
    /** @param {string} ruta @param {Filtros} [filtros] */
    ir(ruta, filtros) {
      location.hash = construirHash(ruta, filtros);
    },
    /**
     * Cambia los filtros de la pantalla actual sin sumar una entrada al historial por cada tecla.
     * @param {Filtros} filtros
     */
    cambiarFiltros(filtros) {
      const { ruta } = parsearHash(location.hash);
      history.replaceState({ posicion }, '', construirHash(ruta, filtros));
      return dibujar();
    },
    /**
     * La pantalla actual pide permiso antes de salir (se borra al cambiar de pantalla).
     * @param {(() => boolean | Promise<boolean>) | null} fn Devuelve true si se puede salir.
     */
    proteger(fn) {
      guardia = fn;
    },
    redibujar: dibujar,
  };
}

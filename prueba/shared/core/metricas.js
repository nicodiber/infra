// @ts-check
/**
 * Métricas de uso en Pages (D-080, DU59-B, ADR-012), portado de la v0.10 y achicado.
 * Manda lotes de eventos a la planilla de Google mediante el Apps Script de `docs/metricas/`.
 *
 * Qué registra: pantallas vistas (con su duración), clics en botones y enlaces (su texto
 * visible), eventos de negocio que emiten las vistas (`licencias_alta`, `licencias_baja`…) y
 * errores de JavaScript. Qué NO registra, nunca: lo que se escribe en los campos, contraseñas,
 * secretos ni ids (se reemplazan por `:id`). Sin IP.
 * Solo envía desde la versión publicada (`nicodiber.github.io`, carpeta `/prueba/`); en el
 * resto de los lados no hace nada. Nunca rompe la app: todo va en try/catch.
 */

/** URL de la aplicación web del Apps Script (la misma de la v0.10, ver docs/metricas/README.md). */
const URL_METRICAS =
  'https://script.google.com/macros/s/AKfycbxwwplxZMFLRBGiuXQxYUyzyBPXXHNWQoM1Z2d08Fzdk61NO5mOo-1XomKOAVTviQMf/exec';
const HOST_PUBLICADO = 'nicodiber.github.io';
const RUTA_PUBLICADA = '/infra/prueba/';
const CLAVE_ANONIMO = 'infradoc_navegador_anonimo';
const CLAVE_INTERNO = 'infradoc_metricas_interno';
const EVENTOS_PARA_ENVIAR = 20;
const INTERVALO_MS = 10000;
const TOPE_COLA = 500;
const MAX_TEXTO = 80;

const RE_UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
/** Claves que delatan un secreto: no se mandan (se comparan sin tildes ni mayúsculas). */
const RE_SECRETO = /clave|contrasena|secreto|password|passwd|\bpin\b|token|credencial/;

/** ¿Se envía desde este lugar? @param {{ hostname: string, pathname: string }} lugar */
export function habilitadoEn(lugar) {
  return lugar.hostname === HOST_PUBLICADO && lugar.pathname.startsWith(RUTA_PUBLICADA);
}

/**
 * Pantalla sin ids ni filtros con texto libre: `#/org/<uuid>/licencias/<uuid>?q=x` →
 * `#/org/:id/licencias/:id?q`.
 * @param {string} hash
 */
export function normalizarHash(hash) {
  const [camino, consulta = ''] = String(hash || '#/').split('?');
  const sinIds = camino.replace(RE_UUID, ':id').replace(/\/(org|lic|prov)-[a-z0-9-]+/g, '/:id');
  const claves = [...new URLSearchParams(consulta).keys()].sort();
  return sinIds + (claves.length ? `?${claves.join('&')}` : '');
}

/**
 * Detalle seguro para mandar: solo números, booleanos y textos cortos sin ids; descarta las
 * claves que parecen secretos.
 * @param {Record<string, unknown>} detalle
 * @returns {Record<string, string | number | boolean>}
 */
export function limpiarDetalle(detalle) {
  /** @type {Record<string, string | number | boolean>} */
  const salida = {};
  for (const [k, v] of Object.entries(detalle ?? {})) {
    const clave = k.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    if (RE_SECRETO.test(clave)) continue;
    if (typeof v === 'number' || typeof v === 'boolean') salida[k] = v;
    else if (typeof v === 'string') salida[k] = v.replace(RE_UUID, ':id').slice(0, MAX_TEXTO);
  }
  return salida;
}

/** @type {Record<string, any>[]} */
let cola = [];
let activo = false;
let enviando = false;
let pantalla = '';
let entrada = 0;
const sesion = nuevoId();
/** @type {() => string} */
let leerRol = () => '';

function nuevoId() {
  try {
    return crypto.randomUUID();
  } catch {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 12);
  }
}

/** @param {string} clave @param {() => string} crear */
function preferencia(clave, crear) {
  try {
    let v = localStorage.getItem(clave);
    if (!v) {
      v = crear();
      localStorage.setItem(clave, v);
    }
    return v;
  } catch {
    return crear();
  }
}

function esInterno() {
  try {
    const p = new URLSearchParams(location.search).get('interno');
    if (p === '1') localStorage.setItem(CLAVE_INTERNO, '1');
    if (p === '0') localStorage.removeItem(CLAVE_INTERNO);
    if (/Claude-Agent|HeadlessChrome/i.test(navigator.userAgent)) return true;
    return localStorage.getItem(CLAVE_INTERNO) === '1';
  } catch {
    return false;
  }
}

/**
 * @param {string} tipo
 * @param {Record<string, unknown>} detalle
 * @param {{ pantalla?: string, duracionMs?: number | null }} [extra]
 */
function encolar(tipo, detalle, extra = {}) {
  if (!activo) return;
  cola.push({
    fecha: new Date().toISOString(),
    empresa: esInterno() ? 'Infradoc (interno)' : 'Infradoc',
    version: document.querySelector('meta[name="version"]')?.getAttribute('content') ?? '',
    tipoEvento: tipo,
    detalle: limpiarDetalle(detalle),
    ip: '',
    userAgent: navigator.userAgent,
    sesion,
    navegadorAnonimo: preferencia(CLAVE_ANONIMO, nuevoId),
    rol: leerRol(),
    pantalla: extra.pantalla ?? pantalla,
    duracionMs: extra.duracionMs == null ? null : Math.round(extra.duracionMs),
  });
  if (cola.length > TOPE_COLA) cola.splice(0, cola.length - TOPE_COLA);
  if (cola.length >= EVENTOS_PARA_ENVIAR) vaciar(false);
}

/** @param {boolean} alSalir */
function vaciar(alSalir) {
  try {
    if (!cola.length || (enviando && !alSalir)) return;
    const lote = cola.splice(0, 40);
    const cuerpo = JSON.stringify({ eventos: lote });
    if (alSalir) {
      navigator.sendBeacon(URL_METRICAS, new Blob([cuerpo], { type: 'text/plain;charset=utf-8' }));
      return;
    }
    enviando = true;
    fetch(URL_METRICAS, {
      method: 'POST',
      mode: 'no-cors',
      keepalive: true,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: cuerpo,
    })
      .catch(() => (cola = lote.concat(cola)))
      .finally(() => (enviando = false));
  } catch {
    enviando = false;
  }
}

/**
 * Registra un evento de negocio (`licencias_alta`…). Sin valores escritos por el usuario.
 * @param {string} tipo
 * @param {Record<string, string | number>} [detalle]
 */
export function registrar(tipo, detalle = {}) {
  try {
    encolar(tipo, detalle);
  } catch {
    /* las métricas nunca rompen la app */
  }
}

/**
 * Arranca la escucha (una vez, desde arranque.js). Fuera de la versión publicada no hace nada.
 * @param {{ rol: () => string }} op
 */
export function iniciarMetricas(op) {
  try {
    if (activo || !habilitadoEn(location)) return;
    activo = true;
    leerRol = op.rol;
    pantalla = normalizarHash(location.hash);
    entrada = performance.now();
    encolar('sesion_inicio', { ancho: innerWidth, alto: innerHeight });
    addEventListener('hashchange', () => {
      const nueva = normalizarHash(location.hash);
      encolar('pantalla_vista', { hacia: nueva }, { duracionMs: performance.now() - entrada });
      pantalla = nueva;
      entrada = performance.now();
    });
    document.addEventListener(
      'click',
      (e) => {
        const el = /** @type {HTMLElement | null} */ (
          e.target instanceof Element ? e.target.closest('button, a, [role=button]') : null
        );
        if (!el) return;
        const texto = (el.getAttribute('aria-label') || el.textContent || '').trim();
        encolar('clic', { elemento: el.tagName.toLowerCase(), texto });
      },
      true,
    );
    addEventListener('error', (e) => encolar('error_js', { mensaje: String(e.message) }));
    setInterval(() => vaciar(false), INTERVALO_MS);
    addEventListener('pagehide', () => {
      encolar('pantalla_vista', { hacia: 'salida' }, { duracionMs: performance.now() - entrada });
      vaciar(true);
    });
  } catch {
    /* nada */
  }
}

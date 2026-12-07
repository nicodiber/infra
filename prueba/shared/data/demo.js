// @ts-check
/**
 * Datos de ejemplo de la demo (DM01-A): SOLO ficticios. Los arma `tools/generar-demo/` en
 * `datos-demo/infradoc-demo.json`; la app los carga la primera vez (o al «Restablecer»).
 * Para que siempre haya un caso de cada estado, los vencimientos se corren tantos días como
 * pasaron desde que se generó el archivo.
 */
import { COLECCIONES } from './almacen.js';
import { sumarDias } from '../utils/fechas.js';

/** @typedef {import('./almacen.js').Almacen} Almacen */
/** @typedef {{ version_demo: number, generado_el: string, colecciones: Record<string, Record<string, any>[]> }} PaqueteDemo */

/** Días entre dos fechas ISO. @param {string} desde @param {string} hasta */
export function diasEntre(desde, hasta) {
  return Math.round(
    (Date.parse(hasta + 'T00:00:00Z') - Date.parse(desde + 'T00:00:00Z')) / 86400000,
  );
}

/**
 * Corre los campos de vencimiento (`*_vencimiento`) para que el paquete parezca generado hoy.
 * @param {PaqueteDemo} paquete
 * @param {string} hoy
 * @returns {PaqueteDemo}
 */
export function desplazarDemo(paquete, hoy) {
  const dias = diasEntre(paquete.generado_el, hoy);
  /** @type {Record<string, Record<string, any>[]>} */
  const colecciones = {};
  for (const [col, registros] of Object.entries(paquete.colecciones)) {
    colecciones[col] = registros.map((r) => {
      const copia = { ...r };
      for (const [k, v] of Object.entries(copia)) {
        if (k.endsWith('_vencimiento') && typeof v === 'string' && v) copia[k] = sumarDias(v, dias);
      }
      return copia;
    });
  }
  return { ...paquete, generado_el: hoy, colecciones };
}

/**
 * Borra los datos (no el esquema) y escribe el paquete tal cual.
 * @param {Almacen} almacen
 * @param {PaqueteDemo} paquete Ya desplazado.
 */
export async function escribirDemo(almacen, paquete) {
  for (const col of COLECCIONES.filter((c) => c !== 'meta')) {
    for (const r of await almacen.listar(col, { incluirBajas: true })) {
      await almacen.eliminar(col, String(r.id));
    }
    for (const r of paquete.colecciones[col] ?? []) await almacen.escribirCrudo(col, r);
  }
  await almacen.escribirCrudo('meta', {
    id: 'demo',
    // Nunca menos que la versión del código: un JSON viejo en la caché no provoca recargas
    // en cada arranque (se carga una vez y queda).
    version_demo: Math.max(Number(paquete.version_demo) || 0, VERSION_DEMO),
    cargado_el: paquete.generado_el,
  });
}

/**
 * Descarga el paquete de la demo (junto a la app publicada) y lo carga.
 * @param {Almacen} almacen
 * @param {{ url: string, hoy: string }} op
 */
export async function cargarDemo(almacen, { url, hoy }) {
  // Sin caché: tras publicar, el paquete nuevo llega aunque el navegador tenga el viejo.
  const respuesta = await fetch(url, { cache: 'no-cache' });
  if (!respuesta.ok)
    throw new Error(`No se pudieron leer los datos de ejemplo (${respuesta.status}).`);
  const paquete = /** @type {PaqueteDemo} */ (await respuesta.json());
  await escribirDemo(almacen, desplazarDemo(paquete, hoy));
}

/**
 * Versión del paquete de la demo. Subirla hace que se vuelva a cargar en los navegadores que
 * tenían una anterior (2: dominios y credenciales, tanda 1.2).
 */
export const VERSION_DEMO = 2;

/** ¿Ya se cargó esta versión de la demo? @param {Almacen} almacen */
export async function demoCargada(almacen) {
  const meta = await almacen.obtener('meta', 'demo');
  return Number(meta?.version_demo ?? 0) >= VERSION_DEMO;
}

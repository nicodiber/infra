// @ts-check
/**
 * Fechas: ISO 8601 al guardar (`2027-03-31`), DD/MM/AAAA al mostrar (D-018, CLAUDE.md).
 * Funciones puras; «hoy» se calcula con la hora LOCAL (a las 22 h en Buenos Aires ya es mañana
 * en UTC, y el vencimiento se piensa en días del sysadmin).
 */

/**
 * Fecha local de hoy en ISO (`AAAA-MM-DD`).
 * @param {Date} [ahora]
 * @returns {string}
 */
export function hoyISO(ahora = new Date()) {
  const d = String(ahora.getDate()).padStart(2, '0');
  const m = String(ahora.getMonth() + 1).padStart(2, '0');
  return `${ahora.getFullYear()}-${m}-${d}`;
}

/**
 * ¿Es una fecha ISO válida (`AAAA-MM-DD`, que exista en el calendario)?
 * @param {unknown} texto
 * @returns {boolean}
 */
export function esFechaISO(texto) {
  if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  const [a, m, d] = texto.split('-').map(Number);
  const f = new Date(Date.UTC(a, m - 1, d));
  return f.getUTCFullYear() === a && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

/**
 * Suma días a una fecha ISO (acepta negativos).
 * @param {string} iso
 * @param {number} dias
 * @returns {string}
 */
export function sumarDias(iso, dias) {
  const [a, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(a, m - 1, d + dias)).toISOString().slice(0, 10);
}

/**
 * `2027-03-31` → `31/03/2027`. Con fecha y hora ISO (`2026-12-07T03:10:00Z`) muestra también la
 * hora local. Lo que no es fecha se devuelve tal cual; vacío → «—».
 * @param {string | null | undefined} iso
 * @returns {string}
 */
export function formatearFecha(iso) {
  if (!iso) return '—';
  if (esFechaISO(iso)) {
    const [a, m, d] = iso.split('-');
    return `${d}/${m}/${a}`;
  }
  const f = new Date(iso);
  if (Number.isNaN(f.getTime())) return String(iso);
  const hora = `${String(f.getHours()).padStart(2, '0')}:${String(f.getMinutes()).padStart(2, '0')}`;
  return `${formatearFecha(hoyISO(f))} ${hora}`;
}

/**
 * Días de `desde` a `hasta` (fechas ISO `AAAA-MM-DD`); negativo si `hasta` ya pasó.
 * @param {string} desde
 * @param {string} hasta
 * @returns {number}
 */
export function diasHasta(desde, hasta) {
  const utc = (/** @type {string} */ iso) => {
    const [a, m, d] = iso.split('-').map(Number);
    return Date.UTC(a, m - 1, d);
  };
  return Math.round((utc(hasta) - utc(desde)) / 86400000);
}

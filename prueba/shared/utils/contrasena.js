// @ts-check
/**
 * ¿El texto parece tener una contraseña? (CR02-B). En las notas y la wiki no se cargan
 * contraseñas: si parece haber una, el formulario avisa, sin bloquear. Es una heurística
 * conservadora: «Clave: rotar cada 90 días» no avisa; «clave: Xy7#k2pq» sí.
 */

/** Palabra clave seguida de «:» o «=» y un valor. */
const ETIQUETADA =
  /\b(?:contrase[ñn]a|password|passwd|pass|pwd|clave|secreto|pin)\s*[:=]\s*(\S{3,})/gi;

/**
 * ¿El valor después de «clave:» parece una contraseña? Una palabra común en minúsculas
 * («rotar») no; con números, símbolos o mayúsculas mezcladas, sí.
 * @param {string} valor
 */
function valorPareceClave(valor) {
  return /\d/.test(valor) || /[^A-Za-zÀ-ÿ]/.test(valor) || /[A-Z]/.test(valor.slice(1));
}

/**
 * Una «palabra» de 8 o más caracteres que mezcla minúsculas, mayúsculas, números y símbolos
 * (al menos 3 de las 4 clases), con un número y un símbolo que no sea puntuación ni guion:
 * «SRV-DC01-Prod» no avisa; «Xy7#k2pq!» sí. Las URL y los correos no cuentan.
 * @param {string} palabra
 */
function pareceClaveSuelta(palabra) {
  if (palabra.length < 8 || /^(https?:\/\/|www\.)/i.test(palabra)) return false;
  if (/^[^@\s]+@[^@\s]+$/.test(palabra)) return false;
  const clases = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z\d]/].filter((r) => r.test(palabra)).length;
  return clases >= 3 && /\d/.test(palabra) && /[^A-Za-z\d.,;:()\-_]/.test(palabra);
}

/**
 * @param {unknown} texto
 * @returns {boolean}
 */
export function pareceContrasena(texto) {
  const t = String(texto ?? '');
  if (!t.trim()) return false;
  for (const m of t.matchAll(ETIQUETADA)) if (valorPareceClave(m[1])) return true;
  return t.split(/\s+/).some(pareceClaveSuelta);
}

/** Mensaje del aviso (CR02-B). */
export const AVISO_CONTRASENA =
  'Parece que escribiste una contraseña. Acá no se cargan: guardala en Credenciales, donde queda oculta y con registro de quién la ve.';

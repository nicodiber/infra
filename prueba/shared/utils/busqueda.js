// @ts-check
/**
 * Búsqueda básica por texto (MA44-B): todas las palabras tienen que aparecer, sin distinguir
 * mayúsculas ni tildes. `textoDe` arma el texto buscable de cada registro: NUNCA un secreto.
 */

/** Minúsculas y sin tildes, para comparar. @param {string} texto */
export function normalizarTexto(texto) {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/**
 * @template T
 * @param {T[]} registros
 * @param {string} consulta
 * @param {(r: T) => string} textoDe
 * @returns {T[]}
 */
export function buscarPorTexto(registros, consulta, textoDe) {
  const palabras = normalizarTexto(consulta).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return registros;
  return registros.filter((r) => {
    const texto = normalizarTexto(textoDe(r));
    return palabras.every((p) => texto.includes(p));
  });
}

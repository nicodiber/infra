// @ts-check
/**
 * Búsqueda básica de licencias (MA44-B, RF-LIC-018): por producto y por nombre del proveedor,
 * sin distinguir mayúsculas ni tildes. La búsqueda global completa llega en la ola 1.
 */

/** @param {string} texto */
export function normalizarTexto(texto) {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/**
 * @param {Record<string, any>[]} licencias
 * @param {string} consulta
 * @param {Record<string, string>} nombresProveedor id → nombre
 */
export function buscarLicencias(licencias, consulta, nombresProveedor) {
  const palabras = normalizarTexto(consulta).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return licencias;
  return licencias.filter((l) => {
    const texto = normalizarTexto(
      `${l.licencia_producto ?? ''} ${nombresProveedor[l.proveedor_id] ?? ''}`,
    );
    return palabras.every((p) => texto.includes(p));
  });
}

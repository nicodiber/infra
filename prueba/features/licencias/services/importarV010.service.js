// @ts-check
/**
 * Importador de licencias desde la exportación JSON de la v0.10 (HU-LIC-07, RN-10, CX07-A).
 * Formato viejo (legado/docs/modelo-de-datos.md §10.4): `licencias[]` con `licencia_producto`,
 * `licencia_tipo` (perpetua | suscripcion | oem | volumen), `licencia_cantidad`,
 * `licencia_vence_en`, `licencia_proveedor` (texto) y baja lógica en `eliminado_en`.
 * - Crea las licencias en la organización elegida, pasando por la validación del modelo.
 * - Crea los proveedores por nombre (o usa el que ya existe con ese nombre).
 * - Omite las repetidas (mismo producto, vencimiento y cantidad) y las dadas de baja.
 * - OEM y volumen: suscripción si tienen vencimiento, perpetua si no (se anota en las notas).
 * - Nunca importa claves (`credencial_id` se ignora): las credenciales son otra entidad.
 */
import { normalizarTexto } from './licenciaBusqueda.service.js';
import { ErrorValidacion } from '../../../shared/data/entidad.repo.js';

/** @typedef {Pick<import('../../../app/contexto.js').Repos, 'licencias' | 'proveedores' | 'organizaciones' | 'ajustes'>} Repos */
/** @typedef {import('../../../shared/core/permisos.js').UsuarioPermisos} Usuario */

/**
 * @typedef {object} ResumenImportacion
 * @property {number} creadas
 * @property {number} proveedoresCreados
 * @property {{ producto: string, motivo: string }[]} omitidas
 */

/**
 * Revisa que el archivo sea una exportación de la v0.10 y devuelve sus organizaciones.
 * @param {unknown} paquete
 * @returns {{ id: string, nombre: string, licencias: number }[]}
 */
export function leerPaqueteV010(paquete) {
  const p = /** @type {Record<string, any>} */ (paquete);
  if (!p || typeof p !== 'object' || !Array.isArray(p.licencias) || !('version_esquema' in p)) {
    throw new Error('El archivo no parece una exportación de la v0.10 (falta «licencias»).');
  }
  const orgs = Array.isArray(p.organizaciones) ? p.organizaciones : [];
  return orgs.map((/** @type {Record<string, any>} */ o) => ({
    id: String(o.id),
    nombre: String(o.organizacion_nombre ?? o.id),
    licencias: p.licencias.filter(
      (/** @type {any} */ l) => String(l.organizacion_id) === String(o.id) && !l.eliminado_en,
    ).length,
  }));
}

/**
 * Convierte una licencia vieja a los valores del modelo nuevo (sin proveedor).
 * @param {Record<string, any>} vieja
 */
export function convertirLicencia(vieja) {
  const tipo = String(vieja.licencia_tipo ?? '');
  const vence = vieja.licencia_vence_en ? String(vieja.licencia_vence_en).slice(0, 10) : null;
  const esSuscripcion = tipo === 'suscripcion' || ((tipo === 'oem' || tipo === 'volumen') && vence);
  const notas = [
    vieja.licencia_notas,
    tipo === 'oem' || tipo === 'volumen' ? `Tipo en la v0.10: ${tipo.toUpperCase()}.` : null,
  ]
    .filter(Boolean)
    .join('\n');
  const cantidad = Number(vieja.licencia_cantidad);
  return {
    licencia_producto: String(vieja.licencia_producto ?? '').trim(),
    licencia_tipo: esSuscripcion ? 'suscripcion' : 'perpetua',
    licencia_cantidad: Number.isInteger(cantidad) && cantidad >= 1 ? cantidad : 1,
    licencia_vencimiento: esSuscripcion ? vence : null,
    licencia_renovacion_automatica: false,
    licencia_notas: notas || null,
  };
}

/** Clave para detectar repetidas. @param {Record<string, any>} l */
const claveRepetida = (l) =>
  `${normalizarTexto(String(l.licencia_producto ?? ''))}|${l.licencia_vencimiento ?? ''}|${l.licencia_cantidad}`;

/**
 * @param {unknown} paquete JSON ya leído.
 * @param {{ usuario: Usuario, repos: Repos, organizacion_id: string, origen?: string }} op
 *   `origen`: organización de la v0.10 a importar (sin ella, todas las del archivo).
 * @returns {Promise<ResumenImportacion>}
 */
export async function importarLicenciasV010(paquete, { usuario, repos, organizacion_id, origen }) {
  leerPaqueteV010(paquete);
  const viejas = /** @type {Record<string, any>[]} */ (
    /** @type {any} */ (paquete).licencias
  ).filter((l) => !origen || String(l.organizacion_id) === origen); // ids numéricos o texto
  const existentes = await repos.licencias.listar(usuario, { organizacion_id });
  const vistas = new Set(existentes.map(claveRepetida));
  /** @type {Map<string, string>} nombre normalizado → id */
  const proveedores = new Map(
    (await repos.proveedores.listar(usuario, { organizacion_id })).map((p) => [
      normalizarTexto(String(p.proveedor_nombre)),
      String(p.id),
    ]),
  );
  /** @type {ResumenImportacion} */
  const resumen = { creadas: 0, proveedoresCreados: 0, omitidas: [] };

  for (const vieja of viejas) {
    const producto = String(vieja.licencia_producto ?? '(sin producto)');
    if (vieja.eliminado_en) {
      resumen.omitidas.push({ producto, motivo: 'Estaba dada de baja en la v0.10.' });
      continue;
    }
    const nueva = convertirLicencia(vieja);
    if (vistas.has(claveRepetida(nueva))) {
      resumen.omitidas.push({ producto, motivo: 'Ya existe una igual.' });
      continue;
    }
    /** @type {string | null} */
    let proveedor_id = null;
    const nombreProv = String(vieja.licencia_proveedor ?? '').trim();
    if (nombreProv) {
      const clave = normalizarTexto(nombreProv);
      if (!proveedores.has(clave)) {
        const p = await repos.proveedores.guardar(usuario, {
          organizacion_id,
          proveedor_nombre: nombreProv.slice(0, 120),
        });
        proveedores.set(clave, String(p.id));
        resumen.proveedoresCreados += 1;
      }
      proveedor_id = proveedores.get(clave) ?? null;
    }
    try {
      await repos.licencias.guardar(usuario, { ...nueva, proveedor_id, organizacion_id });
      vistas.add(claveRepetida(nueva));
      resumen.creadas += 1;
    } catch (e) {
      if (!(e instanceof ErrorValidacion)) throw e;
      resumen.omitidas.push({
        producto,
        motivo: `Datos inválidos: ${Object.values(e.errores).join(' ')}`,
      });
    }
  }
  return resumen;
}

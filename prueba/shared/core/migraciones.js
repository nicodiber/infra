// @ts-check
/**
 * Migraciones de DATOS: cambios de forma de los registros guardados (renombrar un campo,
 * completar uno nuevo). El esquema de IndexedDB (qué colecciones hay) lo maneja almacen.js.
 * La versión aplicada se guarda en la colección `meta`, registro `esquema`.
 * Reglas: una migración nunca se edita después de publicada; se agrega otra. Se aplican en
 * orden y cada una se registra al terminar, así un corte a mitad no la repite entera.
 */
import { COLECCIONES } from '../data/almacen.js';
import { darDeBaja, guardarConHistorial } from './historial.js';

/** @typedef {import('../data/almacen.js').Almacen} Almacen */
/** @typedef {{ version: number, descripcion: string, aplicar: (a: Almacen, ahora: string) => Promise<void> }} Migracion */

const COLECCIONES_DE_ENTIDADES = COLECCIONES.filter((c) => c !== 'historial' && c !== 'meta');

/** @type {Migracion[]} */
export const MIGRACIONES = [
  {
    version: 1,
    descripcion: 'Completar campos comunes faltantes: actualizado_en (XM35), revision y baja.',
    async aplicar(almacen, ahora) {
      for (const col of COLECCIONES_DE_ENTIDADES) {
        for (const r of await almacen.listar(col, { incluirBajas: true })) {
          if (r.actualizado_en && r.revision && r.baja !== undefined) continue;
          await almacen.escribirCrudo(col, {
            ...r,
            actualizado_en: r.actualizado_en ?? r.creado_en ?? ahora,
            revision: r.revision ?? 1,
            baja: r.baja ?? null,
          });
        }
      }
    },
  },
  {
    version: 2,
    descripcion:
      'PL89-A: se elimina la plantilla «Ayudante»; quien la tenía pasa a «Solo consulta».',
    async aplicar(almacen, ahora) {
      const AYUDANTE = 'plantilla-ayudante';
      const SOLO_CONSULTA = 'plantilla-solo-consulta';
      for (const u of await almacen.listar('usuarios', { incluirBajas: true })) {
        const tiene = Array.isArray(u.usuario_plantillas) ? u.usuario_plantillas : [];
        if (!tiene.includes(AYUDANTE)) continue;
        const nuevas = [...new Set(tiene.map((x) => (x === AYUDANTE ? SOLO_CONSULTA : x)))].sort();
        // Con historial: el cambio de plantillas queda registrado a nombre del sistema.
        await guardarConHistorial(
          almacen,
          'usuarios',
          { ...u, usuario_plantillas: nuevas },
          { por: 'sistema' },
        );
      }
      const plantilla = await almacen.obtener('plantillas', AYUDANTE);
      if (plantilla && !plantilla.baja) {
        await darDeBaja(almacen, 'plantillas', AYUDANTE, {
          por: 'sistema',
          motivo: 'PL89-A: se elimina la plantilla Ayudante.',
          en: ahora,
        });
      }
    },
  },
];

/**
 * Aplica las migraciones pendientes.
 * @param {Almacen} almacen
 * @param {{ migraciones?: Migracion[], ahora?: () => string }} [opciones]
 * @returns {Promise<number[]>} Versiones aplicadas en esta corrida.
 */
export async function ejecutarMigraciones(
  almacen,
  { migraciones = MIGRACIONES, ahora = () => new Date().toISOString() } = {},
) {
  const meta = await almacen.obtener('meta', 'esquema');
  let version = Number(meta?.version ?? 0);
  /** @type {number[]} */
  const aplicadas = [];
  for (const m of [...migraciones].sort((a, b) => a.version - b.version)) {
    if (m.version <= version) continue;
    await m.aplicar(almacen, ahora());
    version = m.version;
    await almacen.escribirCrudo('meta', { id: 'esquema', version, actualizado_en: ahora() });
    aplicadas.push(m.version);
  }
  return aplicadas;
}

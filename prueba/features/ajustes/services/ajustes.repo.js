// @ts-check
/**
 * Repo de Ajustes de vencimiento (MA45-A). Un registro por tipo, con id `anticipacion-<tipo>`.
 * Leer la anticipación lo puede cualquiera (la usa el cálculo del estado); cambiarla, solo el
 * superadmin (menú Global).
 */
import { crearRepoEntidad } from '../../../shared/data/entidad.repo.js';
import { AJUSTE } from '../model/ajuste.campos.js';
import { ANTICIPACION_INICIAL } from '../../licencias/services/licenciaEstado.service.js';

/** @param {import('../../../shared/data/almacen.js').Almacen} almacen */
export function crearRepoAjustes(almacen) {
  const base = crearRepoEntidad({ almacen, modelo: AJUSTE, grupo: null });
  return {
    ...base,
    /**
     * Días de anticipación de un tipo de vencimiento.
     * @param {string} tipo
     * @returns {Promise<number>}
     */
    async anticipacion(tipo) {
      const r = await almacen.obtener('ajustes', `anticipacion-${tipo}`);
      const dias = Number(r?.ajuste_anticipacion_dias);
      return Number.isInteger(dias) && dias >= 0 ? dias : ANTICIPACION_INICIAL;
    },
    /**
     * Todos los tipos, con su valor (el inicial si nunca se guardó).
     * @returns {Promise<Record<string, any>[]>}
     */
    async listarTipos() {
      const tipos = AJUSTE.campos.find((c) => c.nombre === 'ajuste_tipo')?.opciones ?? [];
      return Promise.all(
        tipos.map(
          async (t) =>
            (await almacen.obtener('ajustes', `anticipacion-${t.valor}`)) ?? {
              id: `anticipacion-${t.valor}`,
              ajuste_tipo: t.valor,
              ajuste_anticipacion_dias: ANTICIPACION_INICIAL,
            },
        ),
      );
    },
  };
}

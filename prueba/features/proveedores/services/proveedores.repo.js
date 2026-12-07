// @ts-check
/**
 * Repo de Proveedores (LI45-A), grupo «Licencias, proveedores y dominios» (MG82-A). La baja de un proveedor con
 * licencias primero muestra qué se afecta y ofrece moverlas a otro o desvincularlas (RN-5).
 */
import { crearRepoEntidad } from '../../../shared/data/entidad.repo.js';
import { guardarConHistorial } from '../../../shared/core/historial.js';
import { PROVEEDOR } from '../model/proveedor.campos.js';

/** @typedef {import('../../../shared/core/permisos.js').UsuarioPermisos} Usuario */

/** @param {import('../../../shared/data/almacen.js').Almacen} almacen */
export function crearRepoProveedores(almacen) {
  const base = crearRepoEntidad({ almacen, modelo: PROVEEDOR, grupo: 'licencias' });
  return {
    ...base,
    /**
     * Licencias vigentes (no dadas de baja) que usan este proveedor.
     * @param {string} id
     */
    async licenciasQueLoUsan(id) {
      return (await almacen.listar('licencias')).filter((l) => l.proveedor_id === id);
    },
    /**
     * Da de baja el proveedor. Antes mueve sus licencias a `destino` o las desvincula (null).
     * @param {Usuario} u
     * @param {string} id
     * @param {{ motivo?: string, en: string, destino: string | null }} op
     */
    async darDeBajaConLicencias(u, id, op) {
      const proveedor = await almacen.obtener('proveedores', id);
      if (!proveedor) throw new Error('No existe.');
      if (op.destino === id) throw new Error('Elegí otro proveedor.');
      if (op.destino) {
        const otro = await almacen.obtener('proveedores', op.destino);
        if (!otro || otro.baja || otro.organizacion_id !== proveedor.organizacion_id) {
          throw new Error('El proveedor elegido no está disponible.');
        }
      }
      const afectadas = await this.licenciasQueLoUsan(id);
      // darDeBaja controla el permiso antes de tocar nada.
      const resultado = await base.darDeBaja(u, id, op);
      for (const l of afectadas) {
        await guardarConHistorial(
          almacen,
          'licencias',
          { ...l, proveedor_id: op.destino },
          { por: u.id },
        );
      }
      return resultado;
    },
  };
}

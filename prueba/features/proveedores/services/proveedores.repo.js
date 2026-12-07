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
     * Todo lo vigente que usa este proveedor: licencias y dominios y servicios (tanda 1.2), con
     * el nombre para mostrar y la ruta de su ficha.
     * @param {string} id
     * @returns {Promise<{ col: 'licencias' | 'dominios', registro: Record<string, any>, nombre: string, ruta: string }[]>}
     */
    async datosQueLoUsan(id) {
      const ruta = (/** @type {Record<string, any>} */ r, /** @type {string} */ m) =>
        `/org/${encodeURIComponent(String(r.organizacion_id))}/${m}/${encodeURIComponent(String(r.id))}`;
      const lics = (await this.licenciasQueLoUsan(id)).map((r) => ({
        col: /** @type {const} */ ('licencias'),
        registro: r,
        nombre: `Licencia «${r.licencia_producto}»`,
        ruta: ruta(r, 'licencias'),
      }));
      const doms = (await almacen.listar('dominios'))
        .filter((d) => d.proveedor_id === id)
        .map((r) => ({
          col: /** @type {const} */ ('dominios'),
          registro: r,
          nombre: `Servicio «${r.dominio_nombre}»`,
          ruta: ruta(r, 'dominios'),
        }));
      return [...lics, ...doms];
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
      const afectadas = await this.datosQueLoUsan(id);
      // darDeBaja controla el permiso antes de tocar nada.
      const resultado = await base.darDeBaja(u, id, op);
      for (const a of afectadas) {
        await guardarConHistorial(
          almacen,
          a.col,
          { ...a.registro, proveedor_id: op.destino },
          { por: u.id },
        );
      }
      return resultado;
    },
  };
}

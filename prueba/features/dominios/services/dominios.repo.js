// @ts-check
/** Repo de Dominios y servicios: grupo «Licencias, proveedores y dominios» (MG82-A, DOM.md). */
import { crearRepoEntidad, ErrorPermiso } from '../../../shared/data/entidad.repo.js';
import { guardarConHistorial } from '../../../shared/core/historial.js';
import { puede } from '../../../shared/core/permisos.js';
import { DOMINIO } from '../model/dominio.campos.js';
import { CAMPO_CAMBIO_SECRETO } from '../../credenciales/model/credencial.campos.js';

/** @param {import('../../../shared/data/almacen.js').Almacen} almacen */
export function crearRepoDominios(almacen) {
  const base = crearRepoEntidad({ almacen, modelo: DOMINIO, grupo: 'licencias' });
  return {
    ...base,
    /**
     * Eliminación definitiva (solo Superadmin). Antes desvincula las credenciales que apuntaban
     * a este servicio (queda en el historial de cada una), para que ninguna quede con un vínculo
     * roto.
     * @param {import('../../../shared/core/permisos.js').UsuarioPermisos} u
     * @param {string} id
     * @param {{ confirmado: boolean, resumen: string }} op
     */
    async eliminar(u, id, op) {
      const d = await almacen.obtener('dominios', id);
      if (!d) throw new Error('No existe.');
      if (!puede(u, 'eliminar', { grupo: 'licencias', organizacion_id: d.organizacion_id })) {
        throw new ErrorPermiso('No tenés permiso para hacer esto.');
      }
      if (!op.confirmado) throw new Error('Falta confirmar la eliminación.');
      const vinculadas = (await almacen.listar('credenciales', { incluirBajas: true })).filter(
        (c) => c.dominio_id === id,
      );
      for (const c of vinculadas) {
        await guardarConHistorial(
          almacen,
          'credenciales',
          { ...c, dominio_id: null },
          { por: u.id, camposSecretos: [CAMPO_CAMBIO_SECRETO] },
        );
      }
      return base.eliminar(u, id, op);
    },
  };
}

// @ts-check
/** Repo de Licencias: grupo «Licencias, proveedores y dominios» (RN-3, MG82-A). */
import { crearRepoEntidad } from '../../../shared/data/entidad.repo.js';
import { LICENCIA } from '../model/licencia.campos.js';

/** @param {import('../../../shared/data/almacen.js').Almacen} almacen */
export function crearRepoLicencias(almacen) {
  return crearRepoEntidad({ almacen, modelo: LICENCIA, grupo: 'licencias' });
}

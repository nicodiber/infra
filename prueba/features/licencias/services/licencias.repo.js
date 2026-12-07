// @ts-check
/** Repo de Licencias: grupo «Gente y servicios» (RN-3, MP41-A). */
import { crearRepoEntidad } from '../../../shared/data/entidad.repo.js';
import { LICENCIA } from '../model/licencia.campos.js';

/** @param {import('../../../shared/data/almacen.js').Almacen} almacen */
export function crearRepoLicencias(almacen) {
  return crearRepoEntidad({ almacen, modelo: LICENCIA, grupo: 'gente' });
}

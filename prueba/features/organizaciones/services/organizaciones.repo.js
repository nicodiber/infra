// @ts-check
/** Repo de Organizaciones mínimas (MA42-A). Alta y edición: solo el superadmin (Global). */
import { crearRepoEntidad } from '../../../shared/data/entidad.repo.js';
import { ORGANIZACION } from '../model/organizacion.campos.js';

/** @param {import('../../../shared/data/almacen.js').Almacen} almacen */
export function crearRepoOrganizaciones(almacen) {
  return crearRepoEntidad({ almacen, modelo: ORGANIZACION, grupo: null });
}

// @ts-check
/**
 * Organizaciones mínimas (MA42-A), en el menú Global (solo superadmin): listado con la
 * cantidad de licencias, alta, edición e historial. «Entrar» abre la organización.
 */
import { Boton } from '../../../shared/ui/atoms/Boton.atom.js';
import { puede } from '../../../shared/core/permisos.js';
import { crearVistasEntidad } from '../../../app/vistasEntidad.js';
import { ORGANIZACION } from '../model/organizacion.campos.js';

export const vistasOrganizaciones = crearVistasEntidad({
  modelo: ORGANIZACION,
  repo: (ctx) => ctx.repos.organizaciones,
  base: () => '/global/organizaciones',
  titulo: 'Organizaciones',
  campoNombre: 'organizacion_nombre',
  // La baja de una organización arrastra todo lo suyo: llega con la organización completa (ola 1).
  puede: (ctx, accion) => accion === 'cargar' && puede(ctx.usuario, 'verGlobal'),
  columnasExtra: [{ clave: '_licencias', titulo: 'Licencias', alinear: 'fin' }],
  completarFilas: async (ctx, filas) => {
    const lics = await ctx.repos.licencias.listar(ctx.usuario);
    return filas.map((f) => ({
      ...f,
      _licencias: lics.filter((l) => l.organizacion_id === f.id).length,
    }));
  },
  accionesFicha: async (ctx, r) => [
    Boton({ texto: 'Entrar', icono: 'derecha', alHacerClic: () => ctx.ir(`/org/${r.id}/inicio`) }),
  ],
});

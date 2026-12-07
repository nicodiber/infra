// @ts-check
/**
 * Contexto que reciben las vistas de los módulos: quién mira, dónde, los repos (única puerta a
 * los datos) y cómo navegar. Lo arma `arranque.js` en cada pantalla.
 */

/**
 * @typedef {object} Repos
 * @property {import('../shared/data/entidad.repo.js').RepoEntidad} licencias
 * @property {ReturnType<typeof import('../features/proveedores/services/proveedores.repo.js').crearRepoProveedores>} proveedores
 * @property {import('../shared/data/entidad.repo.js').RepoEntidad} organizaciones
 * @property {ReturnType<typeof import('../features/ajustes/services/ajustes.repo.js').crearRepoAjustes>} ajustes
 * @property {import('../features/usuarios/services/usuarios.repo.js').RepoUsuarios} usuarios
 * @property {import('../features/solicitudes/services/solicitudes.repo.js').RepoSolicitudes} solicitudes
 * @property {import('../shared/data/entidad.repo.js').RepoEntidad} dominios
 * @property {import('../features/credenciales/services/credenciales.repo.js').RepoCredenciales} credenciales
 */

/**
 * @typedef {object} ContextoVista
 * @property {import('../shared/core/sesion.js').UsuarioSesion} usuario
 * @property {{ id: string, nombre: string } | null} organizacion null = Global.
 * @property {Record<string, string>} params
 * @property {import('./router.js').Filtros} filtros
 * @property {string} ruta
 * @property {Repos} repos
 * @property {string} hoy ISO local.
 * @property {Record<string, string>} nombresUsuario id → nombre visible.
 * @property {(ruta: string, filtros?: import('./router.js').Filtros) => void} ir
 * @property {(filtros: import('./router.js').Filtros) => void} cambiarFiltros
 * @property {(fn: (() => boolean | Promise<boolean>) | null) => void} proteger
 * @property {() => Promise<void>} alCambiarDatos Redibuja el menú (cantidades).
 * @property {(evento: string, datos?: Record<string, string | number>) => void} registrar
 * @property {() => Promise<void>} redibujar Vuelve a dibujar la pantalla actual (p. ej. tras reactivar).
 *   Métrica de uso (D-080): solo nombres de eventos y datos sin secretos.
 */

export {};

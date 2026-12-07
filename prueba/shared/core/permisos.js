// @ts-check
/**
 * Módulo de permisos: ÚNICA fuente para mostrar u ocultar según el usuario (MP41-A).
 * Las vistas preguntan `puede(...)`; nunca comparan el rol a mano. Fuente de verdad de las
 * reglas: docs/permisos.md.
 *
 * Modelo (BC17-A, Nico 07/12/2026):
 * - Tres roles: superadmin (todo), admin (su organización, total), operario (parcial).
 * - Permisos por GRUPO, con tres niveles: `ver`, `cargar` (crear y editar, nunca dar de baja)
 *   y `verCredenciales`. Se escriben `grupo:nivel`, p. ej. `red:cargar`.
 * - Plantillas = paquetes de permisos extra (Técnico de campo, Solo consulta) que se asignan a un
 *   usuario, más un ajuste manual: sumar o quitar permisos sueltos.
 * - Los permisos extra no vencen (BA11-A).
 */

/**
 * Grupos de permisos del Operario, con los nombres de los módulos de Stitch (MG82-A, MG83-A).
 * Usuarios y Solicitudes no están en ningún grupo: solo Admin y Superadmin (MG63-A).
 * @typedef {'ubicacion' | 'red' | 'equipos' | 'personas' | 'licencias' | 'conocimiento'
 *   | 'accesos'} Grupo
 */
/** @typedef {'ver' | 'cargar' | 'verCredenciales'} Nivel */
/** @typedef {`${Grupo}:${Nivel}`} Permiso */
/** @typedef {'superadmin' | 'admin' | 'operario'} Rol */

/** @type {Grupo[]} */
export const GRUPOS = [
  'ubicacion',
  'red',
  'equipos',
  'personas',
  'licencias',
  'conocimiento',
  'accesos',
];

/** Nombre en pantalla de cada grupo (MG82-A). */
export const NOMBRES_GRUPO = /** @type {Record<Grupo, string>} */ ({
  ubicacion: 'Ubicación',
  red: 'Red',
  equipos: 'Equipos',
  personas: 'Personas y cuentas',
  licencias: 'Licencias, proveedores y dominios',
  conocimiento: 'Conocimiento',
  accesos: 'Accesos',
});

/** @type {Nivel[]} */
export const NIVELES = ['ver', 'cargar', 'verCredenciales'];

/**
 * @typedef {object} Plantilla
 * @property {string} id
 * @property {string} plantilla_nombre
 * @property {string} [plantilla_descripcion]
 * @property {Permiso[]} plantilla_permisos
 */

/**
 * Usuario tal como lo usa el módulo de permisos (los demás campos comunes no importan acá).
 * @typedef {object} UsuarioPermisos
 * @property {string} id
 * @property {Rol} usuario_rol
 * @property {string | null} organizacion_id null solo para el superadmin.
 * @property {'activo' | 'pendiente' | 'inactivo'} usuario_estado `pendiente`: admin creado por
 *   otro admin, espera la aprobación de un superadmin (BC12).
 * @property {string[]} [usuario_plantillas] ids de plantillas asignadas.
 * @property {Permiso[]} [usuario_permisos_sumados] Ajuste manual: permisos extra sueltos.
 * @property {Permiso[]} [usuario_permisos_quitados] Ajuste manual: permisos que se sacan.
 */

/**
 * @typedef {'ver' | 'cargar' | 'darBaja' | 'reactivar' | 'eliminar' | 'verCredenciales' | 'verGlobal'
 *   | 'gestionarUsuarios' | 'aprobarAdmin' | 'verRegistroAccesos'} Accion
 */

/**
 * Plantillas iniciales, confirmadas (PL64-A) con los grupos de MG82-A; «Ayudante» se eliminó
 * (PL89-A, migración 2). Son datos: se pueden editar.
 * @type {Plantilla[]}
 */
export const PLANTILLAS_INICIALES = [
  {
    id: 'plantilla-tecnico-campo',
    plantilla_nombre: 'Técnico de campo',
    plantilla_descripcion: 'Sale a relevar y cargar.',
    plantilla_permisos: [
      'ubicacion:cargar',
      'red:cargar',
      'equipos:cargar',
      'conocimiento:cargar',
      'personas:ver',
      'licencias:ver',
    ],
  },
  {
    id: 'plantilla-solo-consulta',
    plantilla_nombre: 'Solo consulta',
    plantilla_descripcion: 'Mira, no carga.',
    plantilla_permisos: GRUPOS.filter((g) => g !== 'accesos').map(
      (g) => /** @type {Permiso} */ (`${g}:ver`),
    ),
  },
];

/**
 * «Cargar» incluye «ver» (no se puede editar lo que no se ve).
 * @param {Iterable<Permiso>} permisos
 * @returns {Set<Permiso>}
 */
function completar(permisos) {
  const resultado = new Set(permisos);
  for (const p of resultado) {
    const [grupo, nivel] = p.split(':');
    if (nivel === 'cargar') resultado.add(/** @type {Permiso} */ (`${grupo}:ver`));
  }
  return resultado;
}

/**
 * Permisos efectivos por grupo: plantillas + sumados − quitados. Quitar «ver» saca también
 * «cargar» de ese grupo. Solo tiene sentido para operario (y «verCredenciales» del admin).
 * @param {UsuarioPermisos} usuario
 * @param {Plantilla[]} plantillas Todas las plantillas conocidas.
 * @returns {Set<Permiso>}
 */
export function permisosEfectivos(usuario, plantillas) {
  const asignadas = new Set(usuario.usuario_plantillas ?? []);
  const base = plantillas.filter((p) => asignadas.has(p.id)).flatMap((p) => p.plantilla_permisos);
  const efectivos = completar([...base, ...(usuario.usuario_permisos_sumados ?? [])]);
  for (const p of usuario.usuario_permisos_quitados ?? []) {
    efectivos.delete(p);
    const [grupo, nivel] = p.split(':');
    if (nivel === 'ver') efectivos.delete(/** @type {Permiso} */ (`${grupo}:cargar`));
  }
  return efectivos;
}

/** Acciones que solo tienen sentido sobre una organización concreta. */
const ACCIONES_CON_ORGANIZACION = new Set(['darBaja', 'reactivar', 'gestionarUsuarios']);

/**
 * Pregunta única de permisos: ¿este usuario puede hacer esta acción?
 * @param {UsuarioPermisos | null | undefined} usuario
 * @param {Accion} accion
 * @param {{ grupo?: Grupo | null, organizacion_id?: string | null }} [sobre]
 *   `grupo`: el del módulo (null = sin grupo, p. ej. Inicio). `organizacion_id`: la del dato.
 * @param {Plantilla[]} [plantillas]
 * @returns {boolean}
 */
export function puede(usuario, accion, sobre = {}, plantillas = PLANTILLAS_INICIALES) {
  if (!usuario || usuario.usuario_estado !== 'activo') return false;
  if (usuario.usuario_rol === 'superadmin') return true;

  // Admin y operario: solo su organización (RL02-B, CC03-A).
  if (sobre.organizacion_id && sobre.organizacion_id !== usuario.organizacion_id) return false;
  // Lo que actúa sobre datos o usuarios de una organización exige saber cuál es: sin
  // organización no se asume la propia.
  if (ACCIONES_CON_ORGANIZACION.has(accion) && !sobre.organizacion_id) return false;
  // Solo el superadmin: Global, eliminar, aprobar admins y el registro de accesos (AD65-C).
  if (['verGlobal', 'eliminar', 'aprobarAdmin', 'verRegistroAccesos'].includes(accion))
    return false;

  const grupo = sobre.grupo ?? null;
  const tiene = (/** @type {Nivel} */ nivel) =>
    grupo !== null && permisosEfectivos(usuario, plantillas).has(`${grupo}:${nivel}`);

  if (usuario.usuario_rol === 'admin') {
    if (accion === 'verCredenciales') return tiene('verCredenciales'); // CR01-B
    return true; // ver, cargar, darBaja, reactivar, gestionarUsuarios en su organización
  }

  // Operario
  switch (accion) {
    case 'ver':
      return grupo === null || tiene('ver');
    case 'cargar':
      return tiene('cargar');
    default:
      return false; // no da de baja (RL04-B), no ve credenciales (las pide), no gestiona usuarios
  }
}

/**
 * ¿Puede `creador` dar de alta un usuario con este rol en esta organización?
 * - `si`: se crea activo.
 * - `pendiente`: un admin crea otro admin de su organización; queda pendiente hasta que lo
 *   apruebe un superadmin (BC12).
 * - `no`.
 * @param {UsuarioPermisos | null | undefined} creador
 * @param {{ rol: Rol, organizacion_id: string | null }} nuevo
 * @returns {'si' | 'pendiente' | 'no'}
 */
export function altaDeUsuario(creador, nuevo) {
  if (!creador || creador.usuario_estado !== 'activo') return 'no';
  if (creador.usuario_rol === 'superadmin') {
    return nuevo.rol !== 'superadmin' && nuevo.organizacion_id ? 'si' : 'no';
  }
  if (creador.usuario_rol !== 'admin' || nuevo.organizacion_id !== creador.organizacion_id) {
    return 'no';
  }
  if (nuevo.rol === 'operario') return 'si';
  if (nuevo.rol === 'admin') return 'pendiente';
  return 'no';
}

/**
 * Organizaciones en las que `creador` puede crear o editar usuarios: todas para el
 * Superadmin; para el Admin, solo la suya (prueba de la v0.13.0). El formulario la deja fija y
 * `altaDeUsuario` lo vuelve a controlar al guardar.
 * @template {{ id?: unknown }} T
 * @param {UsuarioPermisos | null | undefined} creador
 * @param {T[]} organizaciones
 * @returns {T[]}
 */
export function organizacionesParaUsuarios(creador, organizaciones) {
  if (!creador || creador.usuario_estado !== 'activo') return [];
  if (creador.usuario_rol === 'superadmin') return organizaciones;
  if (creador.usuario_rol !== 'admin') return [];
  return organizaciones.filter((o) => o.id === creador.organizacion_id);
}

/**
 * «Nadie da más permisos de los que tiene» (docs/permisos.md, Usuarios). Devuelve los permisos
 * que `asignador` NO puede dar (vacío = puede darlos todos).
 * @param {UsuarioPermisos} asignador
 * @param {UsuarioPermisos} destinatario
 * @param {Permiso[]} permisos
 * @param {Plantilla[]} [plantillas]
 * @returns {Permiso[]}
 */
export function permisosQueNoPuedeDar(
  asignador,
  destinatario,
  permisos,
  plantillas = PLANTILLAS_INICIALES,
) {
  if (!puede(asignador, 'gestionarUsuarios', { organizacion_id: destinatario.organizacion_id })) {
    return permisos;
  }
  return permisos.filter((p) => {
    const [grupo, nivel] = /** @type {[Grupo, Nivel]} */ (p.split(':'));
    const accion = nivel === 'verCredenciales' ? 'verCredenciales' : nivel;
    return !puede(
      asignador,
      accion,
      { grupo, organizacion_id: destinatario.organizacion_id },
      plantillas,
    );
  });
}

/**
 * ¿Se administra este usuario desde la pantalla de Usuarios? El Superadmin no (no se crea,
 * edita ni desactiva desde ahí). Así las vistas no comparan el rol a mano.
 * @param {Pick<UsuarioPermisos, 'usuario_rol'>} objetivo
 */
export function seGestionaComoUsuario(objetivo) {
  return objetivo.usuario_rol !== 'superadmin';
}

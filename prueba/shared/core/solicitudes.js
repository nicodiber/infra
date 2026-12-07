// @ts-check
/**
 * Solicitudes (ola 1, SIN pantalla todavía): la interfaz queda lista para que la ola 1 solo
 * sume la vista y la colección. Tipos: acceso a módulo (permisos extra), baja y credencial
 * (RL06-B, SI02-A, CN45-A).
 *
 * Reglas confirmadas:
 * - Aprueba un admin de la organización del solicitante o un superadmin (BA10-C).
 * - Los permisos extra aprobados no vencen (BA11-A): se suman al usuario como ajuste manual.
 * - Nadie aprueba su propia solicitud ni da permisos que no tiene.
 * Funciones puras: devuelven objetos nuevos y no guardan nada (eso lo hará el repo).
 */
import { puede, permisosQueNoPuedeDar } from './permisos.js';

/** @typedef {import('./permisos.js').UsuarioPermisos} UsuarioPermisos */
/** @typedef {import('./permisos.js').Permiso} Permiso */

/**
 * @typedef {object} Solicitud
 * @property {string} id
 * @property {'acceso' | 'baja' | 'credencial'} solicitud_tipo
 * @property {string} solicitante_id
 * @property {string} organizacion_id
 * @property {Permiso[]} [solicitud_permisos] Para `acceso`.
 * @property {{ coleccion: string, id: string, nombre?: string }} [solicitud_objeto] Para `baja` y
 *   `credencial` (`nombre`: cómo se llamaba al pedirla, para mostrarla).
 * @property {string | null} [solicitud_nota] Nota de quien resolvió.
 * @property {string} [solicitud_motivo]
 * @property {'pendiente' | 'aprobada' | 'rechazada'} solicitud_estado
 * @property {string} solicitud_pedida_en ISO 8601
 * @property {string | null} [solicitud_resuelta_por]
 * @property {string | null} [solicitud_resuelta_en]
 */

/**
 * ¿Puede `aprobador` resolver esta solicitud? (BA10-C)
 * @param {UsuarioPermisos | null | undefined} aprobador
 * @param {Solicitud} solicitud
 * @returns {boolean}
 */
export function puedeResolver(aprobador, solicitud) {
  if (!aprobador || aprobador.id === solicitud.solicitante_id) return false;
  if (solicitud.solicitud_estado !== 'pendiente') return false;
  const org = { organizacion_id: solicitud.organizacion_id };
  if (!puede(aprobador, 'gestionarUsuarios', org)) return false;
  // Nadie da lo que no tiene: para una credencial hay que poder verla; para una baja, darla.
  if (solicitud.solicitud_tipo === 'credencial') {
    return puede(aprobador, 'verCredenciales', { ...org, grupo: 'accesos' });
  }
  if (solicitud.solicitud_tipo === 'baja') return puede(aprobador, 'darBaja', org);
  return true;
}

/**
 * Resuelve una solicitud. Si es de acceso y se aprueba, devuelve el usuario con los permisos
 * sumados (sin vencimiento, BA11-A).
 * @param {Solicitud} solicitud
 * @param {UsuarioPermisos} aprobador
 * @param {'aprobada' | 'rechazada'} decision
 * @param {{ solicitante: UsuarioPermisos, en: string }} contexto
 * @returns {{ solicitud: Solicitud, solicitante: UsuarioPermisos }}
 */
export function resolverSolicitud(solicitud, aprobador, decision, { solicitante, en }) {
  if (!puedeResolver(aprobador, solicitud)) {
    throw new Error('No podés resolver esta solicitud.');
  }
  if (
    solicitante.id !== solicitud.solicitante_id ||
    solicitante.organizacion_id !== solicitud.organizacion_id
  ) {
    throw new Error('El usuario no es quien hizo la solicitud.');
  }
  const resuelta = {
    ...solicitud,
    solicitud_estado: decision,
    solicitud_resuelta_por: aprobador.id,
    solicitud_resuelta_en: en,
  };
  if (decision === 'rechazada' || solicitud.solicitud_tipo !== 'acceso') {
    return { solicitud: resuelta, solicitante };
  }
  const pedidos = solicitud.solicitud_permisos ?? [];
  if (permisosQueNoPuedeDar(aprobador, solicitante, pedidos).length > 0) {
    throw new Error('Pidió permisos que vos no tenés para dar.');
  }
  const sumados = new Set([...(solicitante.usuario_permisos_sumados ?? []), ...pedidos]);
  // «Cargar» incluye «ver»: si «ver» estaba quitado, también se libera (si no, no tendría efecto).
  const liberados = new Set(sumados);
  for (const p of pedidos) {
    if (p.endsWith(':cargar')) liberados.add(/** @type {Permiso} */ (p.replace(':cargar', ':ver')));
  }
  const quitados = (solicitante.usuario_permisos_quitados ?? []).filter((p) => !liberados.has(p));
  return {
    solicitud: resuelta,
    solicitante: {
      ...solicitante,
      usuario_permisos_sumados: [...sumados],
      usuario_permisos_quitados: quitados,
    },
  };
}

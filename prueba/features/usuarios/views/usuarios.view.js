// @ts-check
/**
 * Usuarios (Stitch aud_solicitudes_usuarios_y_auditoria, pestaña «Usuarios y roles»): listado
 * con rol, organización, plantillas y estado; aprobar un Admin pendiente (Superadmin, BC12);
 * activar y desactivar. Solo Admin (su organización) y Superadmin (todas): fuera de los grupos
 * (MG63-A). Las reglas las controla el repo; la vista solo pregunta a `puede()`.
 */
import { h } from '../../../shared/utils/h.js';
import { Boton } from '../../../shared/ui/atoms/Boton.atom.js';
import { EtiquetaEstado } from '../../../shared/ui/atoms/EtiquetaEstado.atom.js';
import { Tabla } from '../../../shared/ui/organisms/Tabla.organism.js';
import { confirmar } from '../../../shared/ui/organisms/Modal.organism.js';
import { abrirHistorial } from '../../../shared/ui/organisms/PanelHistorial.organism.js';
import { Listado } from '../../../shared/ui/templates/Listado.template.js';
import { puede, seGestionaComoUsuario } from '../../../shared/core/permisos.js';
import { USUARIO } from '../model/usuario.campos.js';

/** @typedef {import('../../../app/contexto.js').ContextoVista} ContextoVista */
/** @typedef {import('../services/usuarios.repo.js').Usuario} Usuario */

export const NOMBRE_ROL = { superadmin: 'Superadmin', admin: 'Admin', operario: 'Operario' };
const ESTADO = /** @type {const} */ ({
  activo: { texto: 'Activo', estado: 'exito' },
  pendiente: { texto: 'Pendiente de aprobación', estado: 'aviso' },
  inactivo: { texto: 'Desactivado', estado: 'neutro' },
});

/** Ruta base: dentro de la organización (Admin) o Global (Superadmin). @param {ContextoVista} ctx */
export const baseUsuarios = (ctx) =>
  ctx.organizacion ? `/org/${ctx.organizacion.id}/usuarios` : '/global/usuarios';
/** @param {ContextoVista} ctx */
export const baseSolicitudes = (ctx) =>
  ctx.organizacion ? `/org/${ctx.organizacion.id}/solicitudes` : '/global/solicitudes';

/**
 * Pestañas de la pantalla «Solicitudes y control de acceso» (Stitch): Para aprobar y Usuarios.
 * @param {ContextoVista} ctx @param {'solicitudes' | 'usuarios'} actual
 * @param {{ pendientes: number, usuarios?: number }} cuenta
 */
export function PestanasAcceso(ctx, actual, cuenta) {
  const gestiona = puede(ctx.usuario, 'gestionarUsuarios', {
    organizacion_id: ctx.organizacion?.id ?? ctx.usuario.organizacion_id,
  });
  const item = (
    /** @type {string} */ id,
    /** @type {string} */ texto,
    /** @type {string} */ ruta,
  ) =>
    h(
      'a',
      {
        class: ['pestana', id === actual && 'pestana--actual'],
        href: `#${ruta}`,
        'aria-current': id === actual ? 'page' : null,
      },
      texto,
    );
  return h(
    'nav',
    { class: 'pestanas', 'aria-label': 'Solicitudes y usuarios' },
    item(
      'solicitudes',
      gestiona ? `Para aprobar (${cuenta.pendientes})` : 'Mis solicitudes',
      baseSolicitudes(ctx),
    ),
    gestiona
      ? item(
          'usuarios',
          `Usuarios y roles${cuenta.usuarios !== undefined ? ` (${cuenta.usuarios})` : ''}`,
          baseUsuarios(ctx),
        )
      : null,
  );
}

/** @param {ContextoVista} ctx */
export async function VistaUsuarios(ctx) {
  const { usuario } = ctx;
  const base = baseUsuarios(ctx);
  const lista = await ctx.repos.usuarios.listar(usuario, {
    organizacion_id: ctx.organizacion?.id,
  });
  const plantillas = await ctx.repos.usuarios.plantillas();
  const nombrePlantilla = Object.fromEntries(plantillas.map((p) => [p.id, p.plantilla_nombre]));
  const orgs = await ctx.repos.organizaciones.listar(usuario).catch(() => []);
  const nombreOrg = Object.fromEntries(orgs.map((o) => [o.id, o.organizacion_nombre]));
  const pendientes = (await ctx.repos.solicitudes.listar(usuario)).filter(
    (s) =>
      s.solicitud_estado === 'pendiente' &&
      (!ctx.organizacion || s.organizacion_id === ctx.organizacion.id),
  ).length;

  /** @param {Usuario} u */
  const acciones = (u) => {
    if (u.id === usuario.id || !seGestionaComoUsuario(u)) return null;
    /** @type {Node[]} */
    const botones = [];
    const cambiar = async (
      /** @type {'activo' | 'inactivo'} */ estado,
      /** @type {string} */ titulo,
      /** @type {string} */ texto,
    ) => {
      if (
        !(await confirmar({
          titulo,
          mensaje: texto,
          confirmar: titulo,
          peligro: estado === 'inactivo',
        }))
      )
        return;
      try {
        await ctx.repos.usuarios.cambiarEstado(usuario, String(u.id), estado);
        ctx.registrar(`usuario_${estado}`);
      } catch (e) {
        window.alert(String(/** @type {Error} */ (e).message ?? e));
      }
      await ctx.alCambiarDatos();
      await ctx.redibujar();
    };
    if (u.usuario_estado === 'pendiente' && puede(usuario, 'aprobarAdmin')) {
      botones.push(
        Boton({
          texto: 'Aprobar',
          icono: 'check',
          variante: 'primario',
          alHacerClic: () =>
            cambiar('activo', 'Aprobar', `${u.usuario_nombre} queda activo como Admin.`),
        }),
      );
    }
    if (u.usuario_estado === 'activo') {
      botones.push(
        Boton({
          texto: 'Desactivar',
          variante: 'texto',
          alHacerClic: () =>
            cambiar('inactivo', 'Desactivar', `${u.usuario_nombre} no va a poder ingresar.`),
        }),
      );
    }
    if (u.usuario_estado === 'inactivo') {
      botones.push(
        Boton({
          texto: 'Activar',
          variante: 'texto',
          alHacerClic: () => cambiar('activo', 'Activar', `${u.usuario_nombre} vuelve a ingresar.`),
        }),
      );
    }
    botones.push(
      Boton({
        texto: 'Historial',
        icono: 'calendario',
        soloIcono: true,
        variante: 'texto',
        alHacerClic: async () =>
          abrirHistorial({
            titulo: u.usuario_nombre,
            modelo: USUARIO,
            nombres: nombreOrg,
            entradas: await ctx.repos.usuarios.historial(usuario, String(u.id)),
            nombresUsuario: ctx.nombresUsuario,
          }),
      }),
    );
    return h(
      'div',
      { class: 'acciones-fila', onClick: (/** @type {Event} */ e) => e.stopPropagation() },
      botones,
    );
  };

  return Listado({
    titulo: 'Solicitudes y control de acceso',
    descripcion: 'Usuarios, rol, organización y permisos. Nadie da más permisos de los que tiene.',
    acciones: [
      Boton({
        texto: 'Nuevo usuario',
        icono: 'agregar',
        variante: 'primario',
        alHacerClic: () => ctx.ir(`${base}/nuevo`),
      }),
    ],
    filtros: [PestanasAcceso(ctx, 'usuarios', { pendientes, usuarios: lista.length })],
    contenido: Tabla({
      titulo: 'Usuarios',
      columnas: [
        { clave: 'usuario_nombre', titulo: 'Nombre' },
        { clave: 'usuario_login', titulo: 'Usuario', mono: true },
        {
          clave: 'usuario_rol',
          titulo: 'Rol',
          celda: (u) => NOMBRE_ROL[/** @type {'admin'} */ (u.usuario_rol)],
        },
        {
          clave: 'organizacion_id',
          titulo: 'Organización',
          celda: (u) =>
            u.organizacion_id ? (nombreOrg[u.organizacion_id] ?? u.organizacion_id) : 'Todas',
        },
        {
          clave: 'usuario_plantillas',
          titulo: 'Plantillas',
          orden: false,
          celda: (u) =>
            (u.usuario_plantillas ?? [])
              .map((/** @type {string} */ id) => nombrePlantilla[id] ?? id)
              .join(', ') || '—',
        },
        {
          clave: 'usuario_estado',
          titulo: 'Estado',
          celda: (u) =>
            EtiquetaEstado(ESTADO[/** @type {'activo'} */ (u.usuario_estado)] ?? ESTADO.activo),
        },
        { clave: '_acciones', titulo: 'Acciones', orden: false, celda: acciones },
      ],
      filas: lista.sort((a, b) => String(a.usuario_nombre).localeCompare(String(b.usuario_nombre))),
      claveFila: (u) => String(u.id),
      alElegirFila: (u) => {
        if (seGestionaComoUsuario(u)) ctx.ir(`${base}/${u.id}/editar`);
      },
    }),
  });
}

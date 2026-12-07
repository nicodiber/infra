// @ts-check
/**
 * Alta y edición de usuario (Stitch usr_abm_alta_y_modificacion_de_usuario, adaptada a los 3
 * roles de RO01-C). Orden pedido en la prueba de la v0.13.0: organización, rol, nombre completo
 * y usuario, plantillas, ajuste manual por grupo y Cancelar/Guardar. En la PC va en dos
 * columnas para no tener que scrollear. Un Admin solo ve su organización, fija
 * (`organizacionesParaUsuarios`); el repo lo vuelve a controlar. Lo que no se puede dar (nadie
 * da más de lo que tiene) aparece deshabilitado.
 */
import { h } from '../../../shared/utils/h.js';
import { Boton } from '../../../shared/ui/atoms/Boton.atom.js';
import { Campo } from '../../../shared/ui/atoms/Campo.atom.js';
import { Select } from '../../../shared/ui/atoms/Select.atom.js';
import { CampoConEtiqueta } from '../../../shared/ui/molecules/CampoConEtiqueta.molecule.js';
import {
  altaDeUsuario,
  organizacionesParaUsuarios,
  seGestionaComoUsuario,
} from '../../../shared/core/permisos.js';
import { ErrorValidacion, ErrorPermiso } from '../../../shared/data/entidad.repo.js';
import { baseUsuarios } from './usuarios.view.js';
import { dibujarPermisosUsuario } from './usuarioPermisos.view.js';

/** @typedef {import('../../../app/contexto.js').ContextoVista} ContextoVista */
/** @typedef {import('../../../shared/core/permisos.js').Permiso} Permiso */

const ROLES = [
  {
    valor: 'operario',
    texto: 'Operario',
    detalle: 'Parcial: ve y carga según plantillas y ajustes. No da de baja; la pide.',
  },
  {
    valor: 'admin',
    texto: 'Admin',
    detalle: 'Todo en su organización; «ver credenciales» se suma por grupo.',
  },
];

/** @param {ContextoVista} ctx */
export async function VistaFormUsuario(ctx) {
  const { usuario } = ctx;
  const base = baseUsuarios(ctx);
  const previo = ctx.params.id
    ? await ctx.repos.usuarios.obtener(usuario, ctx.params.id)
    : undefined;
  if (ctx.params.id && (!previo || !seGestionaComoUsuario(previo))) {
    return h(
      'section',
      null,
      h('h1', null, 'No encontramos este usuario'),
      h('a', { href: `#${base}` }, 'Volver a Usuarios'),
    );
  }
  const plantillas = await ctx.repos.usuarios.plantillas();
  const orgs = organizacionesParaUsuarios(
    usuario,
    ctx.organizacion
      ? [{ id: ctx.organizacion.id, organizacion_nombre: ctx.organizacion.nombre }]
      : await ctx.repos.organizaciones.listar(usuario),
  );
  const propio = previo?.id === usuario.id;

  const v = {
    usuario_nombre: String(previo?.usuario_nombre ?? ''),
    usuario_login: String(previo?.usuario_login ?? ''),
    usuario_rol: String(previo?.usuario_rol ?? 'operario'),
    // Con una sola organización posible (Admin, o dentro de una organización) queda elegida.
    organizacion_id: String(
      previo?.organizacion_id ?? ctx.organizacion?.id ?? (orgs.length === 1 ? orgs[0].id : ''),
    ),
    usuario_plantillas: new Set(previo?.usuario_plantillas ?? []),
    sumados: new Set(previo?.usuario_permisos_sumados ?? []),
    quitados: new Set(previo?.usuario_permisos_quitados ?? []),
  };
  /** @type {Record<string, HTMLElement>} */
  const errores = {};
  const error = (/** @type {string} */ campo) =>
    (errores[campo] ??= h('p', { class: 'campo-error', role: 'alert', hidden: true }));
  const aviso = h('p', { class: 'campo-error', role: 'alert', hidden: true });

  const candidato = () => ({
    id: String(previo?.id ?? 'nuevo'),
    usuario_rol: /** @type {'operario'} */ (v.usuario_rol),
    organizacion_id: v.organizacion_id || null,
    usuario_estado: /** @type {'activo'} */ ('activo'),
    usuario_plantillas: [...v.usuario_plantillas],
    usuario_permisos_sumados: [...v.sumados],
    usuario_permisos_quitados: [...v.quitados],
  });

  // ---- Identidad
  const texto = (
    /** @type {'usuario_nombre' | 'usuario_login'} */ campo,
    /** @type {string} */ etiqueta,
    /** @type {string} */ ayuda,
  ) =>
    h(
      'div',
      null,
      CampoConEtiqueta({
        etiqueta,
        obligatorio: true,
        ayuda,
        control: (a) =>
          Campo({
            nombre: campo,
            valor: v[campo],
            obligatorio: true,
            ...a,
            alCambiar: (x) => (v[campo] = x),
          }),
      }),
      error(campo),
    );

  // ---- Rol y organización
  const zonaPermisos = h('div', { class: 'permisos-usuario' });
  const rolSelector = h(
    'div',
    { class: 'opciones-rol', role: 'radiogroup', 'aria-label': 'Rol' },
    ROLES.map((r) => {
      const posible = altaDeUsuario(usuario, {
        rol: /** @type {'admin'} */ (r.valor),
        // Sin organización elegida todavía, se pregunta por la propia o la primera disponible.
        organizacion_id:
          v.organizacion_id || ctx.usuario.organizacion_id || String(orgs[0]?.id ?? ''),
      });
      const radio = /** @type {HTMLInputElement} */ (
        h('input', {
          type: 'radio',
          name: 'usuario_rol',
          value: r.valor,
          disabled: propio || posible === 'no',
        })
      );
      radio.checked = v.usuario_rol === r.valor;
      radio.addEventListener('change', () => {
        v.usuario_rol = r.valor;
        dibujarPermisos();
      });
      return h(
        'label',
        { class: 'opcion-rol' },
        radio,
        h(
          'span',
          null,
          h('strong', null, r.texto),
          h('span', null, r.detalle),
          posible === 'pendiente' && !previo
            ? h('em', null, 'Queda pendiente hasta que lo apruebe un Superadmin.')
            : null,
        ),
      );
    }),
  );
  const selectorOrg = Select({
    nombre: 'organizacion_id',
    valor: v.organizacion_id,
    placeholder: 'Elegí la organización',
    deshabilitado: Boolean(ctx.organizacion) || orgs.length <= 1 || propio,
    opciones: orgs.map((o) => ({ valor: String(o.id), texto: String(o.organizacion_nombre) })),
    alCambiar: (x) => {
      v.organizacion_id = x;
      dibujarPermisos();
    },
  });

  // ---- Plantillas + ajuste manual por grupo
  const dibujarPermisos = () =>
    dibujarPermisosUsuario({
      zona: zonaPermisos,
      v,
      candidato,
      usuario,
      previo,
      plantillas,
      propio,
    });
  dibujarPermisos();

  let guardando = false;
  const guardar = Boton({
    texto: previo ? 'Guardar cambios' : 'Crear usuario',
    icono: 'check',
    variante: 'primario',
    alHacerClic: async () => {
      if (guardando) return;
      guardando = true;
      for (const e of [...Object.values(errores), aviso]) e.hidden = true;
      aviso.textContent = '';
      try {
        await ctx.repos.usuarios.guardar(usuario, {
          id: previo?.id,
          revision: previo?.revision,
          usuario_nombre: v.usuario_nombre,
          usuario_login: v.usuario_login,
          usuario_rol: v.usuario_rol,
          organizacion_id: v.organizacion_id,
          usuario_plantillas: [...v.usuario_plantillas],
          usuario_permisos_sumados: [...v.sumados],
          usuario_permisos_quitados: [...v.quitados],
        });
        ctx.registrar(previo ? 'usuario_editar' : 'usuario_alta');
        ctx.proteger(null);
        await ctx.alCambiarDatos();
        ctx.ir(base);
      } catch (e) {
        if (e instanceof ErrorValidacion) {
          for (const [campo, msj] of Object.entries(e.errores)) {
            const nodo = error(campo);
            nodo.textContent = msj;
            nodo.hidden = false;
            if (!nodo.isConnected) aviso.append(msj, ' ');
          }
          aviso.hidden = aviso.textContent === '';
        } else {
          aviso.textContent =
            e instanceof ErrorPermiso ? e.message : `No se pudo guardar: ${String(e)}`;
          aviso.hidden = false;
        }
      } finally {
        guardando = false;
      }
    },
  });

  return h(
    'section',
    { class: 'pantalla-usuario' },
    h('a', { class: 'enlace-volver', href: `#${base}` }, '← Volver a Usuarios'),
    h('h1', null, previo ? `Editar · ${previo.usuario_nombre}` : 'Nuevo usuario'),
    h(
      'p',
      null,
      'Organización, rol, plantillas y ajuste manual de permisos. Nadie da más permisos de los que tiene.',
    ),
    propio
      ? h(
          'p',
          { class: 'aviso-baja' },
          'Es tu usuario: podés cambiar tu nombre, pero no tu rol ni tus permisos.',
        )
      : null,
    h(
      'div',
      { class: 'formulario formulario--usuario' },
      h(
        'div',
        { class: 'formulario__cuerpo' },
        h(
          'div',
          { class: 'formulario__columna' },
          h(
            'fieldset',
            { class: 'formulario__seccion formulario__seccion--ancha' },
            h('legend', null, 'Organización y rol'),
            h(
              'div',
              null,
              CampoConEtiqueta({
                etiqueta: 'Organización',
                obligatorio: true,
                control: (a) => Object.assign(selectorOrg, { id: a.id }),
              }),
              error('organizacion_id'),
            ),
            rolSelector,
            error('usuario_rol'),
          ),
          h(
            'fieldset',
            { class: 'formulario__seccion' },
            h('legend', null, 'Identidad y acceso'),
            texto('usuario_nombre', 'Nombre completo', ''),
            texto('usuario_login', 'Usuario de ingreso', 'Minúsculas, sin espacios.'),
          ),
        ),
        h('div', { class: 'formulario__columna' }, zonaPermisos, error('usuario_plantillas')),
      ),
      aviso,
      h(
        'div',
        { class: 'formulario__acciones' },
        Boton({ texto: 'Cancelar', variante: 'texto', alHacerClic: () => ctx.ir(base) }),
        guardar,
      ),
    ),
  );
}

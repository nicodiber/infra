// @ts-check
/**
 * Solicitudes (Stitch aud_solicitudes_usuarios_y_auditoria, pestaña «Para aprobar»): tarjetas
 * con lo que se pidió, quién, cuándo y el motivo; Aprobar o Rechazar con una nota. Abajo, las ya
 * resueltas. El Operario ve «Mis solicitudes» con la resolución (quien pidió ve el resultado).
 * Los diálogos «Pedir acceso» y «Pedir baja» están en pedidos.view.js.
 */
import { h } from '../../../shared/utils/h.js';
import { Boton } from '../../../shared/ui/atoms/Boton.atom.js';
import { Select } from '../../../shared/ui/atoms/Select.atom.js';
import { CREDENCIAL } from '../../credenciales/model/credencial.campos.js';
import { Campo } from '../../../shared/ui/atoms/Campo.atom.js';
import { EtiquetaEstado } from '../../../shared/ui/atoms/EtiquetaEstado.atom.js';
import { CampoConEtiqueta } from '../../../shared/ui/molecules/CampoConEtiqueta.molecule.js';
import { abrirModal } from '../../../shared/ui/organisms/Modal.organism.js';
import { Listado } from '../../../shared/ui/templates/Listado.template.js';
import { NOMBRES_GRUPO, puede } from '../../../shared/core/permisos.js';
import { formatearFecha } from '../../../shared/utils/fechas.js';
import { PestanasAcceso } from '../../usuarios/views/usuarios.view.js';
import { pedirAcceso } from './pedidos.view.js';

/** @typedef {import('../../../app/contexto.js').ContextoVista} ContextoVista */
/** @typedef {import('../../../shared/core/solicitudes.js').Solicitud} Solicitud */
/** @typedef {import('../../../shared/core/permisos.js').Grupo} Grupo */

const ESTADO = /** @type {const} */ ({
  pendiente: { texto: 'Pendiente', estado: 'aviso' },
  aprobada: { texto: 'Aprobada', estado: 'exito' },
  rechazada: { texto: 'Rechazada', estado: 'error' },
});

/** Nombre visible de un tipo de credencial. @param {string | undefined} tipo */
function tipoCredencial(tipo) {
  const def = CREDENCIAL.campos.find((c) => c.nombre === 'credencial_tipo');
  return `«${def?.opciones?.find((o) => o.valor === tipo)?.texto ?? tipo ?? '—'}»`;
}

/** Qué se pidió, en palabras. @param {Solicitud & Record<string, any>} s */
export function textoSolicitud(s) {
  if (s.solicitud_tipo === 'baja')
    return `Baja de «${s.solicitud_objeto?.nombre ?? s.solicitud_objeto?.id}»`;
  if (s.solicitud_tipo === 'credencial') {
    const nombre = `Ver la credencial «${s.solicitud_objeto?.nombre ?? s.solicitud_objeto?.id}»`;
    if (s.solicitud_estado !== 'aprobada') return nombre;
    return s.solicitud_alcance === 'tipo'
      ? `${nombre} y todas las de tipo ${tipoCredencial(s.solicitud_objeto?.tipo)}`
      : `${nombre} (solo esta)`;
  }
  const [grupo, nivel] = String(s.solicitud_permisos?.[0] ?? ':').split(':');
  const accion = nivel === 'cargar' ? 'Cargar en' : 'Ver';
  return `${accion} «${NOMBRES_GRUPO[/** @type {Grupo} */ (grupo)] ?? grupo}»`;
}

/** @param {ContextoVista} ctx */
export async function VistaSolicitudes(ctx) {
  const { usuario } = ctx;
  const lista = (await ctx.repos.solicitudes.listar(usuario)).filter(
    (s) => !ctx.organizacion || s.organizacion_id === ctx.organizacion.id,
  );
  const orgs = await ctx.repos.organizaciones.listar(usuario).catch(() => []);
  const nombreOrg = Object.fromEntries(orgs.map((o) => [o.id, String(o.organizacion_nombre)]));
  const nombre = (/** @type {string | null | undefined} */ id) =>
    id ? (ctx.nombresUsuario[id] ?? id) : '';
  const pendientes = lista.filter((s) => s.solicitud_estado === 'pendiente');
  const resueltas = lista
    .filter((s) => s.solicitud_estado !== 'pendiente')
    .sort((a, b) => String(b.solicitud_resuelta_en).localeCompare(String(a.solicitud_resuelta_en)));

  /** @param {Solicitud & Record<string, any>} s */
  const tarjeta = (s) => {
    let resolviendo = false;
    const resolver = (/** @type {'aprobada' | 'rechazada'} */ decision) => async () => {
      if (resolviendo) return; // un doble clic no resuelve dos veces
      const nota = /** @type {HTMLTextAreaElement} */ (Campo({ nombre: 'nota', tipo: 'textarea' }));
      // Credencial: al aprobar se elige el alcance, «solo esta» o «todas las de este tipo» (CD03-A).
      let alcance = /** @type {'una' | 'tipo'} */ ('una');
      const elegirAlcance =
        decision === 'aprobada' && s.solicitud_tipo === 'credencial'
          ? CampoConEtiqueta({
              etiqueta: 'Qué habilitás (no vence)',
              control: (a) =>
                Select({
                  ...a,
                  nombre: 'alcance',
                  valor: 'una',
                  opciones: [
                    { valor: 'una', texto: 'Solo esta credencial' },
                    {
                      valor: 'tipo',
                      texto: `Todas las de tipo ${tipoCredencial(s.solicitud_objeto?.tipo)} de la organización`,
                    },
                  ],
                  alCambiar: (v) => {
                    alcance = v === 'tipo' ? 'tipo' : 'una';
                  },
                }),
            })
          : null;
      const confirmado = await new Promise((listo) => {
        const modal = abrirModal({
          titulo: decision === 'aprobada' ? 'Aprobar solicitud' : 'Rechazar solicitud',
          contenido: h(
            'div',
            null,
            h('p', null, textoSolicitud(s), ' · pedida por ', nombre(s.solicitante_id)),
            elegirAlcance,
            CampoConEtiqueta({
              etiqueta: 'Nota para quien pidió (opcional)',
              control: (a) => Object.assign(nota, { id: a.id }),
            }),
          ),
          acciones: [
            Boton({
              texto: 'Cancelar',
              variante: 'texto',
              alHacerClic: () => {
                listo(false);
                modal.cerrar();
              },
            }),
            Boton({
              texto: decision === 'aprobada' ? 'Aprobar' : 'Rechazar',
              variante: decision === 'aprobada' ? 'primario' : 'peligro',
              alHacerClic: () => {
                listo(true);
                modal.cerrar();
              },
            }),
          ],
          alCerrar: () => listo(false),
        });
      });
      if (!confirmado || resolviendo) return;
      resolviendo = true;
      try {
        await ctx.repos.solicitudes.resolver(usuario, String(s.id), decision, {
          en: new Date().toISOString(),
          nota: nota.value,
          alcance,
        });
        ctx.registrar(`solicitud_${decision}`, { tipo: s.solicitud_tipo });
      } catch (e) {
        window.alert(String(/** @type {Error} */ (e).message ?? e));
      }
      await ctx.alCambiarDatos();
      await ctx.redibujar();
    };
    const puedeResolver = ctx.repos.solicitudes.puedeResolver(usuario, s);
    return h(
      'article',
      { class: 'solicitud' },
      h(
        'div',
        { class: 'solicitud__cabecera' },
        h(
          'div',
          null,
          h('span', { class: 'solicitud__org' }, nombreOrg[s.organizacion_id] ?? ''),
          h('h3', null, textoSolicitud(s)),
        ),
        EtiquetaEstado(ESTADO[s.solicitud_estado]),
      ),
      h(
        'p',
        { class: 'solicitud__meta' },
        'Pedida por ',
        h('strong', null, nombre(s.solicitante_id)),
        ` · ${formatearFecha(s.solicitud_pedida_en)}`,
      ),
      s.solicitud_motivo ? h('p', null, `Motivo: ${s.solicitud_motivo}`) : null,
      s.solicitud_estado !== 'pendiente'
        ? h(
            'p',
            { class: 'solicitud__meta' },
            `${ESTADO[s.solicitud_estado].texto} por ${nombre(s.solicitud_resuelta_por)} · ${formatearFecha(String(s.solicitud_resuelta_en ?? ''))}`,
            s.solicitud_nota ? ` · «${s.solicitud_nota}»` : '',
          )
        : null,
      s.solicitud_estado === 'pendiente' && puedeResolver
        ? h(
            'div',
            { class: 'solicitud__acciones' },
            Boton({ texto: 'Rechazar', icono: 'cerrar', alHacerClic: resolver('rechazada') }),
            Boton({
              texto: 'Aprobar',
              icono: 'check',
              variante: 'primario',
              alHacerClic: resolver('aprobada'),
            }),
          )
        : s.solicitud_estado === 'pendiente' && s.solicitante_id === usuario.id
          ? h(
              'p',
              { class: 'solicitud__meta' },
              'Espera la aprobación de un Admin de tu organización o de un Superadmin.',
            )
          : null,
    );
  };

  const usuarios = puede(usuario, 'gestionarUsuarios', {
    organizacion_id: ctx.organizacion?.id ?? usuario.organizacion_id,
  })
    ? (await ctx.repos.usuarios.listar(usuario, { organizacion_id: ctx.organizacion?.id })).length
    : undefined;
  const pedir =
    usuario.organizacion_id &&
    puede(usuario, 'ver', { organizacion_id: usuario.organizacion_id }) &&
    !puede(usuario, 'gestionarUsuarios', { organizacion_id: usuario.organizacion_id })
      ? Boton({
          texto: 'Pedir acceso',
          icono: 'agregar',
          variante: 'primario',
          alHacerClic: () => pedirAcceso(ctx),
        })
      : null;
  return Listado({
    titulo: 'Solicitudes y control de acceso',
    descripcion:
      'Pedidos de acceso a un grupo, de baja y para ver una credencial. Lo aprobado no vence.',
    acciones: pedir ? [pedir] : [],
    filtros: [PestanasAcceso(ctx, 'solicitudes', { pendientes: pendientes.length, usuarios })],
    contenido: h(
      'div',
      { class: 'solicitudes' },
      h('h2', null, `Pendientes (${pendientes.length})`),
      pendientes.length
        ? h('div', { class: 'solicitudes__grilla' }, pendientes.map(tarjeta))
        : h('p', null, 'No hay solicitudes pendientes.'),
      h('h2', null, 'Resueltas'),
      resueltas.length
        ? h('div', { class: 'solicitudes__grilla' }, resueltas.map(tarjeta))
        : h('p', null, 'Todavía no hay solicitudes resueltas.'),
    ),
  });
}

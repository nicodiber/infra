// @ts-check
/**
 * Alta y edición de un dominio o servicio (HU-DOM-03), formulario por secciones generado desde
 * el modelo. En Global pide primero la organización (DV04-A); el proveedor se elige o se crea
 * con «+ Crear nuevo» (CN47-A); «¿Descartar los cambios?» al salir (RS26-A). Las notas avisan si
 * parecen tener una contraseña (CR02-B).
 */
import { h } from '../../../shared/utils/h.js';
import { Select } from '../../../shared/ui/atoms/Select.atom.js';
import { CampoConEtiqueta } from '../../../shared/ui/molecules/CampoConEtiqueta.molecule.js';
import { confirmar } from '../../../shared/ui/organisms/Modal.organism.js';
import { Formulario } from '../../../shared/ui/templates/Formulario.template.js';
import { valoresIniciales } from '../../../shared/core/campos.js';
import { puede } from '../../../shared/core/permisos.js';
import { ErrorValidacion } from '../../../shared/data/entidad.repo.js';
import { ErrorConflicto } from '../../../shared/data/almacen.js';
import { crearProveedor } from '../../licencias/views/licenciaForm.view.js';
import { DOMINIO } from '../model/dominio.campos.js';
import { datosDeApoyo, rutaBase } from './apoyo.js';

/** @typedef {import('../../../app/contexto.js').ContextoVista} ContextoVista */

/** @param {ContextoVista} ctx */
export async function VistaFormDominio(ctx) {
  const { usuario, repos } = ctx;
  const base = rutaBase(ctx);
  const id = ctx.params.id;
  const previo = id ? await repos.dominios.obtener(usuario, id) : undefined;
  const deOtraOrg = previo && ctx.organizacion && previo.organizacion_id !== ctx.organizacion.id;
  if (id && (!previo || previo.baja || deOtraOrg)) {
    return h(
      'section',
      null,
      h('h1', null, 'No se puede editar este servicio'),
      h('p', null, h('a', { href: `#${base}` }, 'Volver a Dominios y servicios')),
    );
  }
  const orgId = previo?.organizacion_id ?? ctx.organizacion?.id ?? ctx.filtros.org ?? '';
  const apoyo = await datosDeApoyo(ctx);
  const titulo = previo ? `Editar · ${previo.dominio_nombre}` : 'Nuevo dominio o servicio';

  if (!orgId) {
    return h(
      'section',
      { class: 'formulario' },
      h('h1', null, titulo),
      CampoConEtiqueta({
        etiqueta: '¿De qué organización es?',
        obligatorio: true,
        control: (a) =>
          Select({
            nombre: 'organizacion_id',
            placeholder: 'Elegí la organización',
            opciones: apoyo.organizaciones.map((o) => ({
              valor: String(o.id),
              texto: o.organizacion_nombre,
            })),
            alCambiar: (v) => ctx.cambiarFiltros({ ...ctx.filtros, org: v }),
            ...a,
          }),
      }),
    );
  }
  if (!puede(usuario, 'cargar', { grupo: 'licencias', organizacion_id: orgId })) {
    return h('section', null, h('h1', null, 'No tenés permiso para cargar dominios y servicios'));
  }

  const opcionesProveedor = apoyo.proveedores
    .filter(
      (p) => p.organizacion_id === orgId && (!p.baja || (previo && p.id === previo.proveedor_id)),
    )
    .map((p) => ({ valor: String(p.id), texto: p.proveedor_nombre }));

  const destinoAlSalir = previo ? `${base}/${encodeURIComponent(String(previo.id))}` : base;
  const form = Formulario({
    modelo: DOMINIO,
    valores: previo ?? { ...valoresIniciales(DOMINIO), organizacion_id: orgId },
    opcionesReferencia: { proveedor_id: opcionesProveedor },
    crearNuevo: { proveedor_id: () => crearProveedor(ctx, orgId) },
    encabezado: ctx.organizacion
      ? undefined
      : h(
          'p',
          null,
          'Organización: ',
          h('strong', null, apoyo.nombresOrganizacion[orgId] ?? orgId),
        ),
    textoGuardar: previo ? 'Guardar cambios' : 'Guardar servicio',
    alCancelar: () => ctx.ir(destinoAlSalir),
    alGuardar: async (valores) => {
      try {
        const guardado = await repos.dominios.guardar(usuario, {
          ...valores,
          organizacion_id: orgId,
        });
        ctx.registrar(previo ? 'dominios_edicion' : 'dominios_alta');
        ctx.proteger(null);
        await ctx.alCambiarDatos();
        ctx.ir(`${base}/${encodeURIComponent(String(guardado.id))}`);
      } catch (e) {
        if (e instanceof ErrorValidacion) return e.errores;
        if (e instanceof ErrorConflicto) {
          await confirmar({
            titulo: 'Alguien cambió este servicio',
            mensaje:
              'Mientras editabas, otra persona guardó cambios. Volvé a abrirlo para ver la versión vigente.',
            confirmar: 'Entendido',
          });
          return { dominio_nombre: 'Hay una versión más nueva: volvé a abrirlo.' };
        }
        throw e;
      }
    },
  });
  ctx.proteger(
    async () =>
      !form.sucio() ||
      confirmar({
        titulo: '¿Descartar los cambios?',
        mensaje: 'Lo que cargaste en este formulario se pierde.',
        confirmar: 'Descartar',
        cancelar: 'Seguir editando',
        peligro: true,
      }),
  );

  return h(
    'section',
    null,
    h(
      'a',
      { href: `#${destinoAlSalir}`, class: 'enlace-volver' },
      previo ? '← Volver a la ficha' : '← Dominios y servicios',
    ),
    h('h1', null, titulo),
    form.elemento,
  );
}

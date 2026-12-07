// @ts-check
/**
 * Alta y edición de licencia (HU-LIC-03) en un formulario por secciones generado desde el
 * modelo (RS24-A, AT05-A). En Global pide primero la organización (DV04-A). El proveedor se
 * elige o se crea con «+ Crear nuevo» en un panel encima (CN47-A). Al salir con cambios sin
 * guardar pregunta «¿Descartar los cambios?» (RS26-A).
 */
import { h } from '../../../shared/utils/h.js';
import { Select } from '../../../shared/ui/atoms/Select.atom.js';
import { CampoConEtiqueta } from '../../../shared/ui/molecules/CampoConEtiqueta.molecule.js';
import { abrirModal, confirmar } from '../../../shared/ui/organisms/Modal.organism.js';
import { Formulario } from '../../../shared/ui/templates/Formulario.template.js';
import { valoresIniciales } from '../../../shared/core/campos.js';
import { puede } from '../../../shared/core/permisos.js';
import { ErrorValidacion } from '../../../shared/data/entidad.repo.js';
import { ErrorConflicto } from '../../../shared/data/almacen.js';
import { LICENCIA } from '../model/licencia.campos.js';
import { PROVEEDOR } from '../../proveedores/model/proveedor.campos.js';
import { datosDeApoyo, rutaBase } from './apoyo.js';

/** @typedef {import('../../../app/contexto.js').ContextoVista} ContextoVista */

/** @param {ContextoVista} ctx */
export async function VistaFormLicencia(ctx) {
  const { usuario, repos } = ctx;
  const base = rutaBase(ctx);
  const id = ctx.params.id;
  const previo = id ? await repos.licencias.obtener(usuario, id) : undefined;
  const deOtraOrg = previo && ctx.organizacion && previo.organizacion_id !== ctx.organizacion.id;
  if (id && (!previo || previo.baja || deOtraOrg)) {
    return h(
      'section',
      null,
      h('h1', null, 'No se puede editar esta licencia'),
      h('p', null, h('a', { href: `#${base}` }, 'Volver a Licencias')),
    );
  }
  const orgId = previo?.organizacion_id ?? ctx.organizacion?.id ?? ctx.filtros.org ?? '';
  const apoyo = await datosDeApoyo(ctx);
  const titulo = previo ? `Editar · ${previo.licencia_producto}` : 'Nueva licencia';

  // Global sin organización elegida: primero la organización (DV04-A).
  if (!orgId) {
    return h(
      'section',
      { class: 'formulario' },
      h('h1', null, titulo),
      CampoConEtiqueta({
        etiqueta: '¿De qué organización es la licencia?',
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
    return h('section', null, h('h1', null, 'No tenés permiso para cargar licencias'));
  }

  const opcionesProveedor = apoyo.proveedores
    // El proveedor que ya tenía se ofrece aunque esté de baja: guardar no lo borra sin avisar.
    .filter(
      (p) => p.organizacion_id === orgId && (!p.baja || (previo && p.id === previo.proveedor_id)),
    )
    .map((p) => ({ valor: String(p.id), texto: p.proveedor_nombre }));

  const destinoAlSalir = previo ? `${base}/${previo.id}` : base;
  const form = Formulario({
    modelo: LICENCIA,
    valores: previo ?? { ...valoresIniciales(LICENCIA), organizacion_id: orgId },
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
    textoGuardar: previo ? 'Guardar cambios' : 'Crear licencia',
    alCancelar: () => ctx.ir(destinoAlSalir),
    alGuardar: async (valores) => {
      try {
        const guardada = await repos.licencias.guardar(usuario, {
          ...valores,
          organizacion_id: orgId,
        });
        ctx.registrar(previo ? 'licencias_edicion' : 'licencias_alta');
        ctx.proteger(null);
        await ctx.alCambiarDatos();
        ctx.ir(`${base}/${guardada.id}`);
      } catch (e) {
        if (e instanceof ErrorValidacion) return e.errores;
        if (e instanceof ErrorConflicto) {
          await confirmar({
            titulo: 'Alguien cambió esta licencia',
            mensaje:
              'Mientras editabas, otra persona guardó cambios. Volvé a abrirla para ver la versión vigente.',
            confirmar: 'Entendido',
          });
          return { licencia_producto: 'Hay una versión más nueva: volvé a abrir la licencia.' };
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
      previo ? '← Volver a la ficha' : '← Licencias',
    ),
    h('h1', null, titulo),
    form.elemento,
  );
}

/**
 * «+ Crear nuevo» proveedor: formulario en un panel grande encima; devuelve lo creado.
 * @param {ContextoVista} ctx
 * @param {string} orgId
 * @returns {Promise<{ valor: string, texto: string } | null>}
 */
export function crearProveedor(ctx, orgId) {
  return new Promise((resolver) => {
    /** @type {{ valor: string, texto: string } | null} */
    let creado = null;
    const form = Formulario({
      modelo: PROVEEDOR,
      valores: { ...valoresIniciales(PROVEEDOR), organizacion_id: orgId },
      textoGuardar: 'Crear proveedor',
      alCancelar: () => modal.cerrar(),
      alGuardar: async (valores) => {
        try {
          const p = await ctx.repos.proveedores.guardar(ctx.usuario, {
            ...valores,
            organizacion_id: orgId,
          });
          creado = { valor: String(p.id), texto: p.proveedor_nombre };
          ctx.registrar('proveedores_alta');
          await modal.cerrar();
        } catch (e) {
          if (e instanceof ErrorValidacion) return e.errores;
          throw e;
        }
      },
    });
    const modal = abrirModal({
      titulo: 'Nuevo proveedor',
      variante: 'grande',
      contenido: form.elemento,
      antesDeCerrar: async () =>
        creado !== null ||
        !form.sucio() ||
        confirmar({
          titulo: '¿Descartar el proveedor?',
          mensaje: 'Se pierde lo que cargaste.',
          confirmar: 'Descartar',
          peligro: true,
        }),
      alCerrar: () => {
        ctx.alCambiarDatos();
        resolver(creado);
      },
    });
  });
}

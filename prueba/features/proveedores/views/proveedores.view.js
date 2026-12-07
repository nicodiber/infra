// @ts-check
/**
 * Proveedores (LI45-A): listado, ficha con las licencias que lo usan, formulario y baja que
 * avisa qué se afecta y ofrece moverlas a otro proveedor o desvincularlas (RN-5, RF-LIC-014).
 */
import { h } from '../../../shared/utils/h.js';
import { Boton } from '../../../shared/ui/atoms/Boton.atom.js';
import { Select } from '../../../shared/ui/atoms/Select.atom.js';
import { CampoConEtiqueta } from '../../../shared/ui/molecules/CampoConEtiqueta.molecule.js';
import { abrirModal } from '../../../shared/ui/organisms/Modal.organism.js';
import { puede } from '../../../shared/core/permisos.js';
import { crearVistasEntidad } from '../../../app/vistasEntidad.js';
import { PROVEEDOR } from '../model/proveedor.campos.js';

/** @typedef {import('../../../app/contexto.js').ContextoVista} ContextoVista */

const sobre = (/** @type {ContextoVista} */ ctx) => ({
  grupo: /** @type {const} */ ('licencias'),
  organizacion_id: ctx.organizacion?.id ?? null,
});

export const vistasProveedores = crearVistasEntidad({
  modelo: PROVEEDOR,
  repo: (ctx) => ctx.repos.proveedores,
  base: (ctx) => `/org/${ctx.organizacion?.id}/proveedores`,
  titulo: 'Proveedores',
  campoNombre: 'proveedor_nombre',
  puede: (ctx, accion) => puede(ctx.usuario, accion, sobre(ctx)),
  columnasExtra: [{ clave: '_licencias', titulo: 'Licencias', alinear: 'fin' }],
  completarFilas: async (ctx, filas) => {
    const lics = await ctx.repos.licencias.listar(ctx.usuario, {
      organizacion_id: ctx.organizacion?.id,
    });
    return filas.map((f) => ({
      ...f,
      _licencias: lics.filter((l) => l.proveedor_id === f.id).length,
    }));
  },
  extraFicha: async (ctx, r) => {
    const lics = await ctx.repos.proveedores.licenciasQueLoUsan(String(r.id));
    return h(
      'section',
      { class: 'ficha__bloque', style: 'margin-top: var(--esp-4); max-width: 960px' },
      h('h2', null, `Licencias de este proveedor (${lics.length})`),
      lics.length
        ? h(
            'ul',
            null,
            lics.map((l) =>
              h(
                'li',
                null,
                h(
                  'a',
                  { href: `#/org/${l.organizacion_id}/licencias/${l.id}` },
                  l.licencia_producto,
                ),
              ),
            ),
          )
        : h('p', null, 'Ninguna licencia usa este proveedor.'),
    );
  },
  darDeBaja: (ctx, r) => darDeBajaProveedor(ctx, r),
});

/**
 * @param {ContextoVista} ctx
 * @param {Record<string, any>} r
 */
async function darDeBajaProveedor(ctx, r) {
  const afectadas = await ctx.repos.proveedores.licenciasQueLoUsan(String(r.id));
  const otros = (
    await ctx.repos.proveedores.listar(ctx.usuario, { organizacion_id: ctx.organizacion?.id })
  ).filter((p) => p.id !== r.id);
  let destino = '';
  const cuerpo = h(
    'div',
    null,
    h(
      'p',
      null,
      `«${r.proveedor_nombre}» deja de aparecer para elegir. No se borra: queda en el historial.`,
    ),
    afectadas.length
      ? [
          h('p', null, h('strong', null, `Lo usan ${afectadas.length} licencia(s):`)),
          h(
            'ul',
            null,
            afectadas.map((l) => h('li', null, l.licencia_producto)),
          ),
          CampoConEtiqueta({
            etiqueta: '¿Qué hacemos con esas licencias?',
            control: (a) =>
              Select({
                nombre: 'destino',
                placeholder: 'Desvincularlas (quedan sin proveedor)',
                opciones: otros.map((p) => ({
                  valor: String(p.id),
                  texto: `Moverlas a ${p.proveedor_nombre}`,
                })),
                alCambiar: (v) => {
                  destino = v;
                },
                ...a,
              }),
          }),
        ]
      : h('p', null, 'Ninguna licencia lo usa.'),
  );
  const modal = abrirModal({
    titulo: '¿Dar de baja este proveedor?',
    contenido: cuerpo,
    acciones: [
      Boton({ texto: 'Cancelar', variante: 'texto', alHacerClic: () => modal.cerrar() }),
      Boton({
        texto: 'Dar de baja',
        variante: 'peligro',
        alHacerClic: async () => {
          await ctx.repos.proveedores.darDeBajaConLicencias(ctx.usuario, String(r.id), {
            en: new Date().toISOString(),
            destino: destino || null,
          });
          ctx.registrar('proveedores_baja');
          await modal.cerrar();
          await ctx.alCambiarDatos();
          ctx.ir(`/org/${ctx.organizacion?.id}/proveedores`);
        },
      }),
    ],
  });
}

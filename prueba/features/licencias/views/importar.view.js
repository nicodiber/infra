// @ts-check
/**
 * Importar licencias de la v0.10 (HU-LIC-07), en Global (superadmin). El archivo se lee en el
 * navegador; no se sube a ningún lado. En Pages, usar solo exportaciones ficticias (RN-10).
 */
import { h } from '../../../shared/utils/h.js';
import { Boton } from '../../../shared/ui/atoms/Boton.atom.js';
import { Select } from '../../../shared/ui/atoms/Select.atom.js';
import { CampoConEtiqueta } from '../../../shared/ui/molecules/CampoConEtiqueta.molecule.js';
import { puede } from '../../../shared/core/permisos.js';
import { importarLicenciasV010, leerPaqueteV010 } from '../services/importarV010.service.js';

/** @typedef {import('../../../app/contexto.js').ContextoVista} ContextoVista */

/** @param {ContextoVista} ctx */
export async function VistaImportarLicencias(ctx) {
  if (!puede(ctx.usuario, 'verGlobal'))
    return h('section', null, h('h1', null, 'Solo el superadmin importa datos'));
  const organizaciones = await ctx.repos.organizaciones.listar(ctx.usuario);
  /** @type {unknown} */
  let paquete = null;
  let origen = '';
  let destino = '';
  const pasos = h('div', { style: 'display:grid; gap: var(--esp-4); max-width: 560px' });
  const resultado = h('div', { role: 'status' });

  const archivo = /** @type {HTMLInputElement} */ (
    h('input', { type: 'file', accept: '.json,application/json', name: 'archivo' })
  );
  archivo.addEventListener('change', async () => {
    resultado.replaceChildren();
    const f = archivo.files?.[0];
    if (!f) return;
    try {
      paquete = JSON.parse(await f.text());
      dibujarPasos(leerPaqueteV010(paquete));
    } catch (e) {
      paquete = null;
      pasos.replaceChildren();
      resultado.replaceChildren(
        h(
          'p',
          { class: 'formulario__aviso' },
          e instanceof SyntaxError
            ? 'El archivo no es un JSON válido.'
            : String(/** @type {Error} */ (e).message),
        ),
      );
    }
  });

  /** @param {{ id: string, nombre: string, licencias: number }[]} orgsArchivo */
  function dibujarPasos(orgsArchivo) {
    origen = orgsArchivo.length === 1 ? orgsArchivo[0].id : '';
    pasos.replaceChildren(
      orgsArchivo.length > 1
        ? CampoConEtiqueta({
            etiqueta: 'Organización del archivo',
            ayuda: 'Si no elegís, se importan las licencias de todas.',
            control: (a) =>
              Select({
                nombre: 'origen',
                placeholder: 'Todas',
                opciones: orgsArchivo.map((o) => ({
                  valor: o.id,
                  texto: `${o.nombre} (${o.licencias} licencias)`,
                })),
                alCambiar: (v) => (origen = v),
                ...a,
              }),
          })
        : h('p', null, `El archivo tiene ${orgsArchivo[0]?.licencias ?? 0} licencias activas.`),
      CampoConEtiqueta({
        etiqueta: '¿A qué organización las importamos?',
        obligatorio: true,
        control: (a) =>
          Select({
            nombre: 'destino',
            placeholder: 'Elegí la organización',
            opciones: organizaciones.map((o) => ({
              valor: String(o.id),
              texto: o.organizacion_nombre,
            })),
            alCambiar: (v) => (destino = v),
            ...a,
          }),
      }),
      h('div', null, Boton({ texto: 'Importar', variante: 'primario', alHacerClic: importar })),
    );
  }

  async function importar() {
    if (!destino) {
      resultado.replaceChildren(
        h('p', { class: 'formulario__aviso' }, 'Elegí la organización de destino.'),
      );
      return;
    }
    const r = await importarLicenciasV010(paquete, {
      usuario: ctx.usuario,
      repos: ctx.repos,
      organizacion_id: destino,
      origen: origen || undefined,
    });
    ctx.registrar('licencias_importar', { creadas: r.creadas });
    await ctx.alCambiarDatos();
    resultado.replaceChildren(
      h('h2', null, 'Resumen'),
      h(
        'ul',
        null,
        h('li', null, `Licencias creadas: ${r.creadas}`),
        h('li', null, `Proveedores creados: ${r.proveedoresCreados}`),
        h('li', null, `Omitidas: ${r.omitidas.length}`),
      ),
      ...(r.omitidas.length
        ? [
            h(
              'ul',
              null,
              r.omitidas.map((o) => h('li', null, `${o.producto}: ${o.motivo}`)),
            ),
          ]
        : []),
      h(
        'p',
        null,
        h('a', { href: `#/org/${destino}/licencias` }, 'Ver las licencias de esa organización'),
      ),
    );
    pasos.replaceChildren();
    archivo.value = '';
  }

  return h(
    'section',
    { class: 'listado' },
    h('a', { href: '#/global/licencias', class: 'enlace-volver' }, '← Licencias · Global'),
    h('h1', null, 'Importar licencias de la v0.10'),
    h(
      'p',
      null,
      'Elegí un archivo exportado desde la v0.10 (Datos del prototipo → Exportar). Se lee en este navegador y no se sube a ningún lado. En la demo, usá solo datos ficticios.',
    ),
    CampoConEtiqueta({
      etiqueta: 'Archivo JSON',
      control: (a) => Object.assign(archivo, { id: a.id }),
    }),
    pasos,
    resultado,
  );
}

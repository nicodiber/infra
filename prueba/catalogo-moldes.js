// @ts-check
// Segunda parte del catálogo (AT04-A): modal y moldes generados desde el modelo de campos.
// Usa el modelo de Licencia con datos FICTICIOS.
import { h } from './shared/utils/h.js';
import { Boton } from './shared/ui/atoms/Boton.atom.js';
import { EtiquetaEstado } from './shared/ui/atoms/EtiquetaEstado.atom.js';
import { abrirModal, confirmar } from './shared/ui/organisms/Modal.organism.js';
import { Formulario } from './shared/ui/templates/Formulario.template.js';
import { Ficha } from './shared/ui/templates/Ficha.template.js';
import { Listado, columnasDesdeModelo } from './shared/ui/templates/Listado.template.js';
import { Tabla } from './shared/ui/organisms/Tabla.organism.js';
import { valoresIniciales } from './shared/core/campos.js';
import { LICENCIA } from './features/licencias/model/licencia.campos.js';

const raiz = /** @type {HTMLElement} */ (document.getElementById('catalogo'));
const nombres = { 'prov-1': 'Proveedor Ficticio SA' };
const ejemplo = {
  id: 'lic-ejemplo',
  licencia_producto: 'Antivirus X Empresas',
  licencia_tipo: 'suscripcion',
  licencia_cantidad: 25,
  proveedor_id: 'prov-1',
  licencia_vencimiento: '2027-03-31',
  licencia_renovacion_automatica: true,
  licencia_notas: 'Dato ficticio para el catálogo.',
  revision: 3,
  actualizado_en: '2026-12-07T03:10:00Z',
  actualizado_por: 'Andrés (Admin)',
};

/**
 * @param {string} titulo
 * @param {string} archivo
 * @param {...import('./shared/utils/h.js').Hijos} contenido
 */
function seccion(titulo, archivo, ...contenido) {
  raiz.append(
    h(
      'section',
      { class: 'cat-seccion' },
      h('h2', null, titulo),
      h('p', { class: 'cat-nota' }, h('code', null, archivo)),
      ...contenido,
    ),
  );
}

seccion(
  'Modal',
  'shared/ui/organisms/Modal.organism.js',
  h(
    'div',
    { class: 'cat-fila' },
    Boton({
      texto: 'Confirmación',
      alHacerClic: () =>
        confirmar({
          titulo: '¿Descartar los cambios?',
          mensaje: 'Se pierde lo que cargaste.',
          confirmar: 'Descartar',
          peligro: true,
        }),
    }),
    Boton({
      texto: 'Panel lateral',
      alHacerClic: () =>
        abrirModal({
          titulo: 'Historial',
          variante: 'lateral',
          contenido: h('p', null, 'Cambios del más nuevo al más viejo.'),
        }),
    }),
    Boton({
      texto: 'Panel grande',
      alHacerClic: () =>
        abrirModal({
          titulo: 'Nuevo proveedor',
          variante: 'grande',
          contenido: h('p', null, 'Formulario encima («+ Crear nuevo»).'),
        }),
    }),
  ),
);

seccion(
  'Molde T1 · Listado',
  'shared/ui/templates/Listado.template.js',
  Listado({
    titulo: 'Licencias',
    acciones: [Boton({ texto: 'Nueva licencia', icono: 'agregar', variante: 'primario' })],
    contenido: Tabla({ columnas: columnasDesdeModelo(LICENCIA, { nombres }), filas: [ejemplo] }),
  }),
);

seccion(
  'Molde T2 · Ficha',
  'shared/ui/templates/Ficha.template.js',
  Ficha({
    modelo: LICENCIA,
    registro: ejemplo,
    titulo: ejemplo.licencia_producto,
    estado: EtiquetaEstado({ texto: 'Vigente', estado: 'exito' }),
    acciones: [Boton({ texto: 'Editar', icono: 'editar' })],
    nombres,
  }),
);

seccion(
  'Molde T3 · Formulario por secciones',
  'shared/ui/templates/Formulario.template.js',
  h(
    'p',
    { class: 'cat-nota' },
    'Probá «Guardar» vacío para ver los errores, y cambiar el tipo a Perpetua.',
  ),
  Formulario({
    modelo: LICENCIA,
    valores: { ...valoresIniciales(LICENCIA), licencia_tipo: 'suscripcion' },
    opcionesReferencia: { proveedor_id: [{ valor: 'prov-1', texto: 'Proveedor Ficticio SA' }] },
    alGuardar: async () => {},
    alCancelar: () => {},
  }).elemento,
);

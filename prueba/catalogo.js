// @ts-check
// Arma src/catalogo.html con cada componente y sus variantes (AT04-A).
import { h } from './shared/utils/h.js';
import { Boton } from './shared/ui/atoms/Boton.atom.js';
import { Icono, NOMBRES_ICONOS } from './shared/ui/atoms/Icono.atom.js';
import { Campo } from './shared/ui/atoms/Campo.atom.js';
import { Select } from './shared/ui/atoms/Select.atom.js';
import { Chip } from './shared/ui/atoms/Chip.atom.js';
import { EtiquetaEstado } from './shared/ui/atoms/EtiquetaEstado.atom.js';
import { CampoConEtiqueta } from './shared/ui/molecules/CampoConEtiqueta.molecule.js';
import { Tabla } from './shared/ui/organisms/Tabla.organism.js';

const raiz = /** @type {HTMLElement} */ (document.getElementById('catalogo'));

/**
 * @param {string} titulo
 * @param {string} archivo
 * @param {...import('./shared/utils/h.js').Hijos} contenido
 */
function seccion(titulo, archivo, ...contenido) {
  raiz.append(
    h(
      'section',
      { class: 'cat-seccion', id: titulo.toLowerCase().replaceAll(' ', '-') },
      h('h2', null, titulo),
      h('p', { class: 'cat-nota' }, h('code', null, archivo)),
      ...contenido,
    ),
  );
}

/** @param {...import('./shared/utils/h.js').Hijos} hijos */
const fila = (...hijos) => h('div', { class: 'cat-fila' }, ...hijos);

const COLORES = [
  'primario',
  'primario-contenedor',
  'secundario',
  'secundario-contenedor',
  'acento',
  'fondo',
  'superficie-baja',
  'superficie',
  'superficie-alta',
  'superficie-maxima',
  'tarjeta',
  'texto',
  'texto-suave',
  'borde',
  'borde-suave',
  'exito',
  'aviso',
  'error',
  'info',
];

seccion(
  'Colores',
  'shared/styles/tokens.css',
  fila(
    COLORES.map((c) =>
      h(
        'div',
        { class: 'cat-icono' },
        h('div', { class: 'cat-muestra', style: `background: var(--color-${c})` }),
        c,
      ),
    ),
  ),
);

seccion(
  'Tipografía',
  'shared/styles/tokens.css',
  [
    ['display', 'Licencias de la organización'],
    ['titulo-lg', 'Licencias'],
    ['titulo-md', 'Datos generales'],
    ['titulo-sm', 'Vencimiento'],
    ['cuerpo-lg', 'Texto largo para leer con calma.'],
    ['cuerpo-md', 'Texto general de la interfaz y de las celdas.'],
    ['etiqueta-lg', 'Etiqueta de campo'],
    ['etiqueta-sm', 'Etiqueta chica'],
    ['mono-md', '192.168.10.24/24 · VLAN 120 · puerto 48'],
    ['mono-sm', 'AA:BB:CC:00:11:22'],
  ].map(([token, texto]) =>
    h('p', { style: `font: var(--texto-${token})` }, h('code', null, `${token} · `), texto),
  ),
);

seccion(
  'Botón',
  'shared/ui/atoms/Boton.atom.js',
  fila(
    Boton({ texto: 'Guardar cambios', variante: 'primario' }),
    Boton({ texto: 'Nueva licencia', variante: 'primario', icono: 'agregar' }),
    Boton({ texto: 'Cancelar' }),
    Boton({ texto: 'Editar', icono: 'editar' }),
    Boton({ texto: 'Ver historial', variante: 'texto' }),
    Boton({ texto: 'Dar de baja', variante: 'peligro', icono: 'borrar' }),
    Boton({ texto: 'Buscar', icono: 'buscar', soloIcono: true }),
  ),
  fila(
    Boton({ texto: 'Guardar cambios', variante: 'primario', deshabilitado: true }),
    Boton({
      texto: 'Pedir baja',
      deshabilitado: true,
      ayuda: 'Disponible en la próxima versión',
    }),
  ),
);

seccion(
  'Ícono',
  'shared/ui/atoms/Icono.atom.js',
  h(
    'p',
    { class: 'cat-nota' },
    'Material Symbols Outlined locales (generados con tools/generar_iconos.py).',
  ),
  fila(NOMBRES_ICONOS.map((n) => h('div', { class: 'cat-icono' }, Icono(n, { tamano: 24 }), n))),
);

seccion(
  'Campo y select',
  'shared/ui/atoms/Campo.atom.js · Select.atom.js',
  h(
    'div',
    { class: 'cat-grilla' },
    Campo({ nombre: 'ejemplo_texto', placeholder: 'Texto normal' }),
    Campo({ nombre: 'ejemplo_ip', placeholder: '192.168.0.1', mono: true }),
    Campo({ nombre: 'ejemplo_fecha', tipo: 'date' }),
    Campo({ nombre: 'ejemplo_invalido', valor: 'Valor con error', invalido: true }),
    Campo({ nombre: 'ejemplo_deshabilitado', valor: 'Deshabilitado', deshabilitado: true }),
    Campo({ nombre: 'ejemplo_lectura', valor: 'Solo lectura', soloLectura: true }),
    Campo({ nombre: 'ejemplo_area', tipo: 'textarea', placeholder: 'Notas' }),
    Select({
      nombre: 'ejemplo_tipo',
      placeholder: 'Elegí un tipo',
      opciones: [
        { valor: 'perpetua', texto: 'Perpetua' },
        { valor: 'suscripcion', texto: 'Suscripción' },
      ],
    }),
    Select({
      nombre: 'ejemplo_tipo_invalido',
      invalido: true,
      opciones: [{ valor: 'x', texto: 'Select con error' }],
    }),
  ),
);

seccion(
  'Campo con etiqueta',
  'shared/ui/molecules/CampoConEtiqueta.molecule.js',
  h(
    'div',
    { class: 'cat-grilla' },
    CampoConEtiqueta({
      etiqueta: 'Producto',
      obligatorio: true,
      control: (a) =>
        Campo({ nombre: 'licencia_producto', obligatorio: true, placeholder: 'Office 365', ...a }),
    }),
    CampoConEtiqueta({
      etiqueta: 'Cantidad',
      ayuda: 'Puestos o usuarios que cubre.',
      control: (a) => Campo({ nombre: 'licencia_cantidad', tipo: 'number', ...a }),
    }),
    CampoConEtiqueta({
      etiqueta: 'Vencimiento',
      obligatorio: true,
      error: 'Ingresá la fecha de vencimiento.',
      control: (a) => Campo({ nombre: 'licencia_vencimiento', tipo: 'date', ...a }),
    }),
    CampoConEtiqueta({
      etiqueta: 'Tipo',
      control: (a) =>
        Select({
          nombre: 'licencia_tipo',
          placeholder: 'Elegí un tipo',
          opciones: [
            { valor: 'perpetua', texto: 'Perpetua' },
            { valor: 'suscripcion', texto: 'Suscripción' },
          ],
          ...a,
        }),
    }),
  ),
);

/** @type {string[]} */
let activos = ['Por vencer'];
const zonaChips = fila();
function dibujarChips() {
  zonaChips.replaceChildren(
    ...['Vigentes', 'Por vencer', 'Vencidas'].map((t, i) =>
      Chip({
        texto: t,
        cantidad: [12, 3, 1][i],
        seleccionado: activos.includes(t),
        alHacerClic: () => {
          activos = activos.includes(t) ? activos.filter((x) => x !== t) : [...activos, t];
          dibujarChips();
        },
      }),
    ),
  );
}
dibujarChips();

seccion(
  'Chip',
  'shared/ui/atoms/Chip.atom.js',
  zonaChips,
  fila(
    Chip({ texto: 'Proveedor: Ejemplo SA', alQuitar: () => undefined }),
    Chip({ texto: 'Solo lectura' }),
    Chip({ texto: 'Vigentes', cantidad: 3, tono: 'exito', alHacerClic: () => undefined }),
    Chip({
      texto: 'Por vencer',
      cantidad: 1,
      tono: 'aviso',
      seleccionado: true,
      alHacerClic: () => undefined,
    }),
    Chip({ texto: 'Vencidas', cantidad: 2, tono: 'error', alHacerClic: () => undefined }),
    Chip({ texto: 'Deshabilitado', alHacerClic: () => undefined, deshabilitado: true }),
  ),
);

seccion(
  'Etiqueta de estado',
  'shared/ui/atoms/EtiquetaEstado.atom.js',
  fila(
    EtiquetaEstado({ texto: 'Vigente', estado: 'exito' }),
    EtiquetaEstado({ texto: 'Vence en 12 días', estado: 'aviso' }),
    EtiquetaEstado({ texto: 'Vencida', estado: 'error' }),
    EtiquetaEstado({ texto: 'Perpetua', estado: 'info' }),
    EtiquetaEstado({ texto: 'Dada de baja', estado: 'neutro' }),
    EtiquetaEstado({ texto: 'Sin ícono', estado: 'exito', icono: null }),
  ),
);

/** @typedef {{ id: string, producto: string, tipo: string, vence: string, estado: 'exito' | 'aviso' | 'error' }} FilaEjemplo */
/** @type {FilaEjemplo[]} */
const filasEjemplo = [
  {
    id: 'a',
    producto: 'Suite ofimática',
    tipo: 'Suscripción',
    vence: '18/11/2027',
    estado: 'exito',
  },
  { id: 'b', producto: 'Antivirus', tipo: 'Suscripción', vence: '19/12/2026', estado: 'aviso' },
  {
    id: 'c',
    producto: 'Respaldo en la nube',
    tipo: 'Suscripción',
    vence: '01/10/2026',
    estado: 'error',
  },
];
const textoEstado = { exito: 'Vigente', aviso: 'Por vencer', error: 'Vencida' };
/** @type {import('./shared/ui/organisms/Tabla.organism.js').ColumnaTabla<FilaEjemplo>[]} */
const columnasEjemplo = [
  { clave: 'producto', titulo: 'Producto' },
  { clave: 'tipo', titulo: 'Tipo' },
  { clave: 'vence', titulo: 'Vencimiento', mono: true },
  {
    clave: 'estado',
    titulo: 'Estado',
    celda: (f) => EtiquetaEstado({ texto: textoEstado[f.estado], estado: f.estado }),
  },
];

seccion(
  'Tabla',
  'shared/ui/organisms/Tabla.organism.js',
  Tabla({
    titulo: 'Licencias de ejemplo',
    columnas: columnasEjemplo,
    filas: filasEjemplo,
    claveFila: (f) => f.id,
    alElegirFila: (f) => window.alert(`Abrir ficha: ${f.producto}`),
  }),
  h('p', { class: 'cat-nota', style: 'margin-top: var(--esp-4)' }, 'Sin filas:'),
  Tabla({ columnas: columnasEjemplo, filas: [], vacio: 'Todavía no hay licencias cargadas.' }),
);

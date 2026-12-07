// @ts-check
/**
 * Ficha de una credencial (HU-CRED-03 a 05): datos por bloques, secreto OCULTO por defecto con
 * «Mostrar» y «Copiar» (cada uno deja un registro inmutable antes de entregar el secreto,
 * CD02-A), «Pedir ver» para quien no puede (CD03-A), «Registro de accesos» (solo Superadmin,
 * AD65-C), historial («Secreto: cambió», SI01-A) y el ciclo de vida común.
 */
import { h } from '../../../shared/utils/h.js';
import { Boton } from '../../../shared/ui/atoms/Boton.atom.js';
import { EtiquetaEstado } from '../../../shared/ui/atoms/EtiquetaEstado.atom.js';
import { Tabla } from '../../../shared/ui/organisms/Tabla.organism.js';
import { Ficha } from '../../../shared/ui/templates/Ficha.template.js';
import { puede } from '../../../shared/core/permisos.js';
import { ESTADOS_FECHA } from '../../../shared/core/vencimiento.js';
import { formatearFecha } from '../../../shared/utils/fechas.js';
import { accionesFicha, avisoBaja } from '../../../app/accionesFicha.js';
import { pedirVerCredencial } from '../../solicitudes/views/pedidos.view.js';
import { CREDENCIAL, SECRETOS_HISTORIAL } from '../model/credencial.campos.js';
import { datosDeApoyo, rutaBase, estadoCredencial, textoEstado, desdeDonde } from './apoyo.js';

/** @typedef {import('../../../app/contexto.js').ContextoVista} ContextoVista */

/** Cuánto queda visible el secreto después de «Mostrar». */
const SEGUNDOS_VISIBLE = 30;
const OCULTO = '••••••••••';

/** @param {ContextoVista} ctx */
export async function VistaFichaCredencial(ctx) {
  const { usuario, repos } = ctx;
  const base = rutaBase(ctx);
  const c = await repos.credenciales.obtener(usuario, ctx.params.id);
  if (!c || c.organizacion_id !== ctx.organizacion?.id) {
    return h(
      'section',
      null,
      h('h1', null, 'No encontramos esta credencial'),
      h('p', null, h('a', { href: `#${base}` }, 'Volver a Credenciales')),
    );
  }
  const apoyo = await datosDeApoyo(ctx);
  const estado = estadoCredencial(c, ctx.hoy, apoyo.anticipacion);
  const etiqueta = c.baja
    ? EtiquetaEstado({ texto: 'Dada de baja', estado: 'neutro', icono: 'borrar' })
    : EtiquetaEstado({ texto: textoEstado(estado), estado: ESTADOS_FECHA[estado].etiqueta });

  const registro = puede(usuario, 'verRegistroAccesos')
    ? h('section', { class: 'ficha__bloque ficha__bloque--pie' })
    : null;
  const dibujarRegistro = async () => {
    if (registro) registro.replaceChildren(...(await RegistroAccesos(ctx, String(c.id))));
  };

  const nodo = Ficha({
    modelo: CREDENCIAL,
    registro: c,
    titulo: String(c.credencial_nombre),
    estado: etiqueta,
    volver: h('a', { href: `#${base}`, class: 'enlace-volver' }, '← Credenciales'),
    acciones: accionesFicha(ctx, {
      registro: c,
      nombre: String(c.credencial_nombre),
      esto: 'esta credencial',
      grupo: 'accesos',
      coleccion: 'credenciales',
      base,
      evento: 'credenciales',
      repo: repos.credenciales,
      modelo: CREDENCIAL,
      nombres: apoyo.nombresDominio,
      secretos: SECRETOS_HISTORIAL,
    }),
    aviso: avisoBaja(ctx, c, 'Dada de baja'),
    nombres: apoyo.nombresDominio,
    nombresUsuario: ctx.nombresUsuario,
  });
  const secreto = await BloqueSecreto(ctx, c, dibujarRegistro);
  // El secreto va primero, arriba de los bloques de datos (como «Acceso y secreto» en Stitch).
  nodo.querySelector('.ficha__bloques')?.before(secreto);
  if (registro) {
    nodo.querySelector('.ficha__meta')?.before(registro);
    await dibujarRegistro();
  }
  return nodo;
}

/**
 * Bloque «Secreto»: oculto; «Mostrar» y «Copiar» si puede (CR01-B); si no, «Pedir ver».
 * @param {ContextoVista} ctx
 * @param {Record<string, any>} c
 * @param {() => Promise<void>} alRevelar Redibuja el registro de accesos.
 */
async function BloqueSecreto(ctx, c, alRevelar) {
  const id = String(c.id);
  const valor = h('code', { class: 'secreto__valor', 'aria-live': 'polite' }, OCULTO);
  const estado = h('p', { class: 'secreto__estado', role: 'status' });
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let temporizador;
  let visible = false;
  let ocupado = false;

  const ocultar = () => {
    clearTimeout(temporizador);
    visible = false;
    valor.textContent = OCULTO;
    mostrar.lastElementChild?.replaceChildren('Mostrar');
  };
  /** @param {'mostrar' | 'copiar'} accion */
  const revelar = async (accion) => {
    if (ocupado) return null;
    ocupado = true;
    try {
      const s = await ctx.repos.credenciales.revelar(ctx.usuario, id, {
        accion,
        desde: desdeDonde('Ficha de la credencial'),
      });
      ctx.registrar(`credenciales_${accion}`); // sin el valor (D-080)
      await alRevelar();
      return s;
    } catch (e) {
      estado.textContent = String(/** @type {Error} */ (e).message ?? e);
      return null;
    } finally {
      ocupado = false;
    }
  };

  const mostrar = Boton({
    texto: 'Mostrar',
    icono: 'ojo',
    alHacerClic: async () => {
      if (visible) return ocultar();
      const s = await revelar('mostrar');
      if (s === null) return;
      visible = true;
      valor.textContent = s || '(vacío)';
      mostrar.lastElementChild?.replaceChildren('Ocultar');
      estado.textContent = `Visible por ${SEGUNDOS_VISIBLE} segundos. Quedó registrado.`;
      temporizador = setTimeout(() => {
        ocultar();
        estado.textContent = '';
      }, SEGUNDOS_VISIBLE * 1000);
    },
  });
  const copiar = Boton({
    texto: 'Copiar',
    icono: 'check',
    alHacerClic: async () => {
      const s = await revelar('copiar');
      if (s === null) return;
      try {
        await navigator.clipboard.writeText(s);
        estado.textContent = 'Copiado al portapapeles. Quedó registrado.';
      } catch {
        estado.textContent = 'El navegador no dejó copiar. Usá «Mostrar».';
      }
    },
  });

  /** @type {Node[]} */
  let acciones;
  if (await ctx.repos.credenciales.puedeRevelar(ctx.usuario, c)) {
    acciones = [mostrar, copiar];
  } else {
    const pendiente = (await ctx.repos.solicitudes.listar(ctx.usuario)).some(
      (s) =>
        s.solicitud_tipo === 'credencial' &&
        s.solicitud_estado === 'pendiente' &&
        s.solicitante_id === ctx.usuario.id &&
        s.solicitud_objeto?.id === id,
    );
    acciones = pendiente
      ? [
          h(
            'p',
            { class: 'secreto__estado' },
            'Ya la pediste: esperá la aprobación en Solicitudes.',
          ),
        ]
      : c.baja
        ? []
        : [
            Boton({
              texto: 'Pedir ver',
              icono: 'candado',
              alHacerClic: () =>
                pedirVerCredencial(ctx, { id, nombre: String(c.credencial_nombre) }),
            }),
          ];
  }
  return h(
    'section',
    { class: 'ficha__bloque secreto' },
    h('h2', null, 'Secreto'),
    h('div', { class: 'secreto__fila' }, valor, h('div', { class: 'secreto__acciones' }, acciones)),
    estado,
  );
}

/**
 * «Registro de accesos» (CD02-A): quién, cuándo, acción y desde dónde. Solo Superadmin.
 * @param {ContextoVista} ctx
 * @param {string} id
 * @returns {Promise<Node[]>}
 */
async function RegistroAccesos(ctx, id) {
  const accesos = await ctx.repos.credenciales.accesos(ctx.usuario, id);
  return [
    h('h2', null, 'Registro de accesos'),
    accesos.length === 0
      ? h('p', null, 'Nadie la mostró ni la copió todavía.')
      : Tabla({
          columnas: [
            {
              clave: 'creado_en',
              titulo: 'Cuándo',
              mono: true,
              celda: (f) => formatearFecha(f.creado_en),
            },
            {
              clave: 'acceso_usuario',
              titulo: 'Quién',
              celda: (f) => ctx.nombresUsuario[f.acceso_usuario] ?? f.acceso_usuario,
            },
            {
              clave: 'acceso_accion',
              titulo: 'Acción',
              celda: (f) => (f.acceso_accion === 'copiar' ? 'Copió' : 'Mostró'),
            },
            { clave: 'acceso_desde', titulo: 'Desde dónde' },
          ],
          filas: accesos,
          titulo: 'Registro de accesos',
          orden: { clave: 'creado_en', sentido: 'desc' },
          claveFila: (f) => String(f.id),
        }),
  ];
}

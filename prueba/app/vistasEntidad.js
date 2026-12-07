// @ts-check
/**
 * Vistas genéricas (listado, ficha y formulario) para entidades simples descriptas por su
 * modelo de campos: Proveedores y Organizaciones (tercera repetición del patrón de Licencias,
 * Rule of Three, AT03-A). Licencias tiene las suyas porque suma estado, chips y Global.
 */
import { h } from '../shared/utils/h.js';
import { Boton } from '../shared/ui/atoms/Boton.atom.js';
import { Campo } from '../shared/ui/atoms/Campo.atom.js';
import { Tabla } from '../shared/ui/organisms/Tabla.organism.js';
import { confirmar } from '../shared/ui/organisms/Modal.organism.js';
import { abrirHistorial } from '../shared/ui/organisms/PanelHistorial.organism.js';
import { Listado, columnasDesdeModelo } from '../shared/ui/templates/Listado.template.js';
import { Ficha } from '../shared/ui/templates/Ficha.template.js';
import { Formulario } from '../shared/ui/templates/Formulario.template.js';
import { valoresIniciales } from '../shared/core/campos.js';
import { ErrorValidacion } from '../shared/data/entidad.repo.js';
import { ErrorConflicto } from '../shared/data/almacen.js';
import { normalizarTexto } from '../features/licencias/services/licenciaBusqueda.service.js';

/** @typedef {import('./contexto.js').ContextoVista} ContextoVista */
/** @typedef {Record<string, any>} Registro */

/**
 * @typedef {object} ConfigEntidad
 * @property {import('../shared/core/campos.js').ModeloEntidad} modelo
 * @property {(ctx: ContextoVista) => import('../shared/data/entidad.repo.js').RepoEntidad} repo
 * @property {(ctx: ContextoVista) => string} base Ruta del listado.
 * @property {string} titulo Plural («Proveedores»).
 * @property {string} campoNombre Campo que hace de título.
 * @property {(ctx: ContextoVista, accion: 'cargar' | 'darBaja' | 'reactivar') => boolean} puede
 * @property {(ctx: ContextoVista, r: Registro) => Promise<Node[]>} [accionesFicha] Botones extra.
 * @property {(ctx: ContextoVista, r: Registro) => Promise<Node | null>} [extraFicha]
 * @property {(ctx: ContextoVista, r: Registro) => Promise<void>} [darDeBaja] Reemplaza la baja simple.
 * @property {import('../shared/ui/organisms/Tabla.organism.js').ColumnaTabla<Registro>[]} [columnasExtra]
 * @property {(ctx: ContextoVista, filas: Registro[]) => Promise<Registro[]>} [completarFilas]
 * @property {(ctx: ContextoVista, f: Registro) => string} [rutaFila] Adónde lleva el clic en una
 *   fila; sin él, a la ficha.
 */

/** «Nueva organización», «Nuevo proveedor». @param {string} nombre */
const nuevoDe = (nombre) => (/(a|ón)$/i.test(nombre) ? 'Nueva' : 'Nuevo');

/** @param {ConfigEntidad} cfg */
export function crearVistasEntidad(cfg) {
  const { modelo } = cfg;
  const orgDe = (/** @type {ContextoVista} */ ctx) => ctx.organizacion?.id;

  /** @param {ContextoVista} ctx */
  async function listado(ctx) {
    const base = cfg.base(ctx);
    let filas = await cfg.repo(ctx).listar(ctx.usuario, { organizacion_id: orgDe(ctx) });
    if (cfg.completarFilas) filas = await cfg.completarFilas(ctx, filas);
    const q = normalizarTexto(ctx.filtros.q ?? '');
    const visibles = filas
      .filter((f) => !q || normalizarTexto(String(f[cfg.campoNombre] ?? '')).includes(q))
      .sort((a, b) => String(a[cfg.campoNombre]).localeCompare(String(b[cfg.campoNombre])));
    const nuevo = cfg.puede(ctx, 'cargar')
      ? Boton({
          texto: `${nuevoDe(modelo.nombre)} ${modelo.nombre.toLowerCase()}`,
          icono: 'agregar',
          variante: 'primario',
          alHacerClic: () => ctx.ir(`${base}/nuevo`),
        })
      : null;
    const buscador = /** @type {HTMLInputElement} */ (
      Campo({
        nombre: 'q',
        tipo: 'search',
        valor: ctx.filtros.q ?? '',
        placeholder: 'Buscar por nombre',
      })
    );
    buscador.setAttribute('aria-label', `Buscar ${cfg.titulo.toLowerCase()}`);
    buscador.addEventListener('change', () => ctx.cambiarFiltros({ q: buscador.value }));
    return Listado({
      titulo: cfg.titulo,
      acciones: nuevo ? [nuevo] : [],
      filtros: filas.length ? [buscador] : [],
      contenido: filas.length
        ? Tabla({
            columnas: [...columnasDesdeModelo(modelo), ...(cfg.columnasExtra ?? [])],
            filas: visibles,
            titulo: cfg.titulo,
            vacio: 'No hay resultados para esta búsqueda.',
            claveFila: (f) => String(f.id),
            alElegirFila: (f) => ctx.ir(cfg.rutaFila ? cfg.rutaFila(ctx, f) : `${base}/${f.id}`),
          })
        : h(
            'div',
            { class: 'listado__vacio' },
            h('h2', null, `Todavía no hay ${cfg.titulo.toLowerCase()}`),
            h('p', null, modelo.descripcion),
            nuevo,
          ),
    });
  }

  /** @param {ContextoVista} ctx */
  async function ficha(ctx) {
    const base = cfg.base(ctx);
    const r = await cfg.repo(ctx).obtener(ctx.usuario, ctx.params.id);
    if (!r || (modelo.deOrganizacion && r.organizacion_id !== orgDe(ctx))) {
      return h(
        'section',
        null,
        h('h1', null, 'No encontramos este elemento'),
        h('a', { href: `#${base}` }, `Volver a ${cfg.titulo}`),
      );
    }
    const nombre = String(r[cfg.campoNombre]);
    /** @type {Node[]} */
    const acciones = [
      ...(cfg.accionesFicha ? await cfg.accionesFicha(ctx, r) : []),
      Boton({
        texto: 'Historial',
        icono: 'calendario',
        alHacerClic: async () =>
          abrirHistorial({
            titulo: nombre,
            modelo,
            entradas: await cfg.repo(ctx).historial(ctx.usuario, String(r.id)),
            nombresUsuario: ctx.nombresUsuario,
          }),
      }),
    ];
    if (!r.baja && cfg.puede(ctx, 'cargar')) {
      acciones.push(
        Boton({
          texto: 'Editar',
          icono: 'editar',
          variante: 'primario',
          alHacerClic: () => ctx.ir(`${base}/${r.id}/editar`),
        }),
      );
    }
    if (!r.baja && cfg.puede(ctx, 'darBaja')) {
      acciones.push(
        Boton({
          texto: 'Dar de baja',
          icono: 'borrar',
          variante: 'peligro',
          alHacerClic: async () => {
            if (cfg.darDeBaja) return cfg.darDeBaja(ctx, r);
            const ok = await confirmar({
              titulo: `¿Dar de baja «${nombre}»?`,
              mensaje: 'No se borra: queda en el historial.',
              confirmar: 'Dar de baja',
              peligro: true,
            });
            if (!ok) return;
            await cfg
              .repo(ctx)
              .darDeBaja(ctx.usuario, String(r.id), { en: new Date().toISOString() });
            await ctx.alCambiarDatos();
            ctx.ir(base);
          },
        }),
      );
    }
    // Reactivar lo dado de baja (BC22-A): Superadmin y Admin; queda en el historial.
    if (r.baja && cfg.puede(ctx, 'reactivar')) {
      acciones.push(
        Boton({
          texto: 'Reactivar',
          icono: 'check',
          variante: 'primario',
          alHacerClic: async () => {
            const ok = await confirmar({
              titulo: `¿Reactivar «${nombre}»?`,
              mensaje: 'Vuelve a estar activo. La reactivación queda en el historial.',
              confirmar: 'Reactivar',
            });
            if (!ok) return;
            await cfg.repo(ctx).reactivar(ctx.usuario, String(r.id));
            ctx.registrar(`${modelo.coleccion}_reactivar`);
            await ctx.alCambiarDatos();
            await ctx.redibujar();
          },
        }),
      );
    }
    return h(
      'div',
      null,
      Ficha({
        modelo,
        registro: r,
        titulo: nombre,
        volver: h('a', { href: `#${base}`, class: 'enlace-volver' }, `← ${cfg.titulo}`),
        acciones,
        aviso: r.baja ? h('p', { class: 'aviso-baja', role: 'status' }, 'Dado de baja.') : null,
        nombresUsuario: ctx.nombresUsuario,
      }),
      cfg.extraFicha ? await cfg.extraFicha(ctx, r) : null,
    );
  }

  /** @param {ContextoVista} ctx */
  async function formulario(ctx) {
    const base = cfg.base(ctx);
    const id = ctx.params.id;
    const previo = id ? await cfg.repo(ctx).obtener(ctx.usuario, id) : undefined;
    const deOtraOrg = previo && modelo.deOrganizacion && previo.organizacion_id !== orgDe(ctx);
    if (!cfg.puede(ctx, 'cargar') || (id && (!previo || previo.baja || deOtraOrg))) {
      return h(
        'section',
        null,
        h('h1', null, 'No se puede cargar o editar este elemento'),
        h('a', { href: `#${base}` }, `Volver a ${cfg.titulo}`),
      );
    }
    const salir = previo ? `${base}/${previo.id}` : base;
    const form = Formulario({
      modelo,
      valores: previo ?? {
        ...valoresIniciales(modelo),
        ...(modelo.deOrganizacion ? { organizacion_id: orgDe(ctx) } : {}),
      },
      textoGuardar: previo ? 'Guardar cambios' : `Crear ${modelo.nombre.toLowerCase()}`,
      alCancelar: () => ctx.ir(salir),
      alGuardar: async (valores) => {
        try {
          const g = await cfg.repo(ctx).guardar(ctx.usuario, valores);
          ctx.registrar(`${modelo.coleccion}_${previo ? 'edicion' : 'alta'}`);
          ctx.proteger(null);
          await ctx.alCambiarDatos();
          ctx.ir(`${base}/${g.id}`);
        } catch (e) {
          if (e instanceof ErrorValidacion) return e.errores;
          if (e instanceof ErrorConflicto) {
            throw new Error('mientras editabas, otra persona guardó cambios. Volvé a abrirlo.');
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
      h('a', { href: `#${salir}`, class: 'enlace-volver' }, '← Volver'),
      h(
        'h1',
        null,
        previo
          ? `Editar · ${previo[cfg.campoNombre]}`
          : `${nuevoDe(modelo.nombre)} ${modelo.nombre.toLowerCase()}`,
      ),
      form.elemento,
    );
  }

  return { listado, ficha, formulario };
}

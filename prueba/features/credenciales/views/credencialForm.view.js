// @ts-check
/**
 * Alta y edición de una credencial (HU-CRED-02). Los campos salen del modelo; el SECRETO va en
 * un campo aparte, fuera del modelo (D-014): tipo contraseña, obligatorio al crear y, al editar,
 * vacío = no se cambia (nunca se precarga). Las notas avisan si parecen tener una contraseña
 * (CR02-B). «¿Descartar los cambios?» al salir (RS26-A).
 */
import { h } from '../../../shared/utils/h.js';
import { Boton } from '../../../shared/ui/atoms/Boton.atom.js';
import { CampoConEtiqueta } from '../../../shared/ui/molecules/CampoConEtiqueta.molecule.js';
import { confirmar } from '../../../shared/ui/organisms/Modal.organism.js';
import { Formulario } from '../../../shared/ui/templates/Formulario.template.js';
import { valoresIniciales } from '../../../shared/core/campos.js';
import { puede } from '../../../shared/core/permisos.js';
import { ErrorValidacion } from '../../../shared/data/entidad.repo.js';
import { ErrorConflicto } from '../../../shared/data/almacen.js';
import { CREDENCIAL } from '../model/credencial.campos.js';
import { MAX_SECRETO } from '../services/credenciales.repo.js';
import { datosDeApoyo, rutaBase } from './apoyo.js';

/** @typedef {import('../../../app/contexto.js').ContextoVista} ContextoVista */

/** @param {ContextoVista} ctx */
export async function VistaFormCredencial(ctx) {
  const { usuario, repos } = ctx;
  const base = rutaBase(ctx);
  const orgId = String(ctx.organizacion?.id ?? '');
  const id = ctx.params.id;
  const previo = id ? await repos.credenciales.obtener(usuario, id) : undefined;
  if (id && (!previo || previo.baja || previo.organizacion_id !== orgId)) {
    return h(
      'section',
      null,
      h('h1', null, 'No se puede editar esta credencial'),
      h('p', null, h('a', { href: `#${base}` }, 'Volver a Credenciales')),
    );
  }
  if (!puede(usuario, 'cargar', { grupo: 'accesos', organizacion_id: orgId })) {
    return h('section', null, h('h1', null, 'No tenés permiso para cargar credenciales'));
  }
  const apoyo = await datosDeApoyo(ctx);
  const titulo = previo ? `Editar · ${previo.credencial_nombre}` : 'Nueva credencial';
  const opcionesDominio = apoyo.dominios
    .filter((d) => !d.baja || (previo && d.id === previo.dominio_id))
    .map((d) => ({ valor: String(d.id), texto: String(d.dominio_nombre) }));

  // Campo del secreto: fuera del modelo, nunca precargado.
  const secreto = /** @type {HTMLInputElement} */ (
    h('input', {
      type: 'password',
      name: 'secreto',
      class: 'campo campo--mono',
      autocomplete: 'new-password',
      spellcheck: 'false', // como texto: h() omite los atributos false
      autocapitalize: 'off',
      maxlength: MAX_SECRETO,
      placeholder: previo ? 'Dejalo vacío para no cambiarlo' : '',
    })
  );
  const errorSecreto = h('p', { class: 'campo-error', role: 'alert', hidden: true });
  const verLoEscrito = Boton({
    texto: 'Ver lo que escribo',
    icono: 'ojo',
    variante: 'texto',
    alHacerClic: () => {
      secreto.type = secreto.type === 'password' ? 'text' : 'password';
    },
  });
  const bloqueSecreto = h(
    'fieldset',
    { class: 'formulario__seccion' },
    h('legend', null, 'Secreto'),
    CampoConEtiqueta({
      etiqueta: previo ? 'Secreto nuevo' : 'Contraseña o clave',
      obligatorio: !previo,
      ayuda: previo
        ? 'Por seguridad no se muestra el actual. Si escribís uno nuevo, el historial solo dice que cambió.'
        : 'Queda oculto. Mostrarlo o copiarlo queda registrado.',
      control: (a) =>
        h(
          'div',
          { class: 'formulario__referencia' },
          Object.assign(secreto, { id: a.id }),
          verLoEscrito,
        ),
    }),
    errorSecreto,
  );

  const destinoAlSalir = previo ? `${base}/${encodeURIComponent(String(previo.id))}` : base;
  const form = Formulario({
    modelo: CREDENCIAL,
    valores: previo ?? { ...valoresIniciales(CREDENCIAL), organizacion_id: orgId },
    opcionesReferencia: { dominio_id: opcionesDominio },
    textoGuardar: previo ? 'Guardar cambios' : 'Guardar credencial',
    alCancelar: () => ctx.ir(destinoAlSalir),
    alGuardar: async (valores) => {
      errorSecreto.hidden = true;
      try {
        const guardada = await repos.credenciales.guardar(
          usuario,
          { ...valores, organizacion_id: orgId },
          { secreto: secreto.value },
        );
        secreto.value = '';
        ctx.registrar(previo ? 'credenciales_edicion' : 'credenciales_alta');
        ctx.proteger(null);
        await ctx.alCambiarDatos();
        ctx.ir(`${base}/${encodeURIComponent(String(guardada.id))}`);
      } catch (e) {
        if (e instanceof ErrorValidacion) {
          if (e.errores.secreto) {
            errorSecreto.textContent = e.errores.secreto;
            errorSecreto.hidden = false;
            secreto.focus();
          }
          return e.errores;
        }
        if (e instanceof ErrorConflicto) {
          await confirmar({
            titulo: 'Alguien cambió esta credencial',
            mensaje:
              'Mientras editabas, otra persona guardó cambios. Volvé a abrirla para ver la versión vigente.',
            confirmar: 'Entendido',
          });
          return { credencial_nombre: 'Hay una versión más nueva: volvé a abrir la credencial.' };
        }
        throw e;
      }
    },
  });
  // El secreto va antes de los botones, fuera de las secciones que se redibujan.
  form.elemento.querySelector('.formulario__acciones')?.before(bloqueSecreto);
  ctx.proteger(
    async () =>
      (!form.sucio() && !secreto.value) ||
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
      previo ? '← Volver a la ficha' : '← Credenciales',
    ),
    h('h1', null, titulo),
    form.elemento,
  );
}

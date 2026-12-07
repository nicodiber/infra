// @ts-check
/**
 * Aviso visible de «Sin conexión» (XM34). Hoy solo avisa: la app no funciona sin conexión
 * todavía (sin PWA, XC32-C); el uso sin conexión de solo lectura llega más adelante (ADR-014).
 */
import { h } from '../shared/utils/h.js';
import { Icono } from '../shared/ui/atoms/Icono.atom.js';

/** @returns {HTMLElement} */
export function AvisoSinConexion() {
  const aviso = h(
    'div',
    { class: 'aviso-sin-conexion', role: 'status', hidden: navigator.onLine },
    Icono('sinConexion', { tamano: 20 }),
    h(
      'span',
      null,
      'Sin conexión. Lo que cargues puede no guardarse hasta que vuelva la conexión.',
    ),
  );
  const actualizar = () => {
    aviso.hidden = navigator.onLine;
  };
  window.addEventListener('online', actualizar);
  window.addEventListener('offline', actualizar);
  return aviso;
}

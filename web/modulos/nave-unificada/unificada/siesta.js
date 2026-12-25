// La nave dormida: la web la deja cargada mientras se lee otra página, y al volver ya está.
//
//   Malkevnia.dormir(true)    no pide ni un fotograma, no suena, y document.hidden dice que no se ve
//   Malkevnia.dormir(false)   sigue donde estaba
//
// Para los módulos es lo mismo que cambiar de pestaña, así que cada uno ya sabe qué hacer.
import { silenciar } from './audio.js';
import { acompasar } from './compas.js';

const espera = new Map();      // lo que se pide mientras duerme: se pide de verdad al despertar
const deVerdad = new Map();    // el número que se dio entonces → el del navegador
let dormida = false, ultimo = 0, pedir;

/** Va lo primero en previo.js, antes de que nadie se quede con requestAnimationFrame. */
export function ponerSiesta() {
  const ritmo = acompasar(window.requestAnimationFrame.bind(window), window.cancelAnimationFrame.bind(window)), cancelar = ritmo.cancelar;
  Object.defineProperty(window, 'MALKEVNIA_HERCIOS', { get: () => ritmo.hz });      // para el panel de rendimiento
  const oculta = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden').get;
  pedir = ritmo.pedir;
  window.requestAnimationFrame = f => { if (!dormida) return pedir(f); espera.set(--ultimo, f); return ultimo; };
  window.cancelAnimationFrame = id => { if (!espera.delete(id)) cancelar(deVerdad.get(id) ?? id); };
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => dormida || oculta.call(document) });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (document.hidden ? 'hidden' : 'visible') });
  // quien pulsa EMBARCAR y se va antes de que esté lista embarca dormido: que no le quite el ratón en la otra página
  document.addEventListener('pointerlockchange', () => { if (dormida) document.exitPointerLock?.(); });
}

export function dormir(si) {
  if (si === dormida) return;
  dormida = si;
  if (si) document.exitPointerLock?.();
  else {
    for (const [id, f] of espera) deVerdad.set(id, pedir(t => { deVerdad.delete(id); f(t); }));
    espera.clear();
  }
  silenciar(si);
  document.dispatchEvent(new Event('visibilitychange', { bubbles: true }));
}

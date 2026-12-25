// La memoria en un móvil.
//
// La nave entera pide cerca de 1 GB. A un móvil con poca memoria no le caben: el navegador cierra la página sin avisar, la abre otra vez y vuelve a
// cerrarla. En un ordenador esto no hace nada; en un móvil hace dos cosas:
//
//   - Lo que se dibuja una sola vez está dos, en su lienzo y en la tarjeta. Los módulos presentan esas imágenes, ya acabadas, con
//     `MALKEVNIA_FIJA(textura)` y, en cuanto están subidas, se suelta el lienzo. Si la tarjeta se reinicia no hay de dónde volver a subirlas: apagon.js
//     enciende la nave desde cero en el mismo sitio. Por eso no se hace en los que dicen tener más de 4 GB (un iPhone no lo dice nunca).
//   - Si la visita anterior se cortó con la página a la vista, esta va ligera: nivel «bajo», ninguna imagen de más de 1024 puntos de lado, y las fijas
//     se suben y se sueltan según se dibujan. Se recuerda una semana.
const CLAVE = 'malkevnia.memoria.v1', SEMANA = 7 * 864e5, REPINTAR = 1000;   // REPINTAR: ms de margen por si llega otra letra y hay que volver a dibujarla
const MOVIL = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent));
let desde = 0, sueltas = 0;

/** El lado más grande que se le da a una imagen cuando la visita va ligera. */
export const LADO = 1024;
/** Esta visita va con lo mínimo. */
export const ligera = () => desde > 0;
/** Hay imágenes que ya solo están en la tarjeta. */
export const sinCopia = () => sueltas > 0;

const apuntar = abierta => { try { if (abierta || desde) localStorage.setItem(CLAVE, JSON.stringify({ desde, abierta })); else localStorage.removeItem(CLAVE); } catch { /* sin almacenamiento no se recuerda */ } };
/** La próxima visita irá ligera. */
export function aligerar() { if (!MOVIL) return; desde = Date.now(); apuntar(true); }
/** El navegador no da más lienzos: en un iPhone hay un tope para todos juntos. Si aún se está cargando se empieza otra vez, ligera; a bordo, a la próxima. */
export function sinLienzos(cargando) { if (!MOVIL || ligera()) return; aligerar(); if (cargando) location.reload(); }

/** Va antes que la nave (previo.js). La marca se quita siempre que la página se cierra, se cambia o se deja de ver: si al abrirla sigue ahí, es que se cortó. */
export function vigilarMemoria() {
  if (!MOVIL) return;
  let antes = null; try { antes = JSON.parse(localStorage.getItem(CLAVE)); } catch { /* nada */ }
  desde = antes?.abierta ? Date.now() : Date.now() - antes?.desde < SEMANA ? antes.desde : 0;
  const oculta = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden').get; let cerrada = false;   // la de verdad: dormida (siesta.js) también ocupa
  const mirar = () => apuntar(!cerrada && !oculta.call(document)); mirar(); document.addEventListener('visibilitychange', mirar);
  for (const e of ['pageshow', 'pagehide']) addEventListener(e, () => { cerrada = e === 'pagehide'; mirar(); });
  if (navigator.deviceMemory > 4 && !ligera()) return;
  const esperan = new Set();
  globalThis.MALKEVNIA_FIJA = (t, soloLigera = false) => {        // soloLigera: soltarla se nota algo
    if (soloLigera && !ligera()) return;
    t.onUpdate = () => { const v = t.version; document.fonts.ready.then(() => setTimeout(() => { if (t.version === v) soltar(t); }, REPINTAR)); };
    if (ligera()) esperan.add(t);
  };
  if (!ligera()) return;
  const reloj = setInterval(() => { const r = window.Malkevnia?.renderer; if (r) for (const t of esperan) { esperan.delete(t); r.initTexture(t); } }, 100);
  addEventListener('malkevnia:start', () => clearInterval(reloj), { once: true });
}

function soltar(t) {
  const i = t.image; if (!t.onUpdate) return; t.onUpdate = null; sueltas++;
  Object.defineProperty(t, 'needsUpdate', { configurable: true, set() {} });   // ya no hay con qué volver a subirla: se queda como está
  if (i.close) i.close(); else if (i.getContext) i.width = i.height = 0; else i.data = null;
}

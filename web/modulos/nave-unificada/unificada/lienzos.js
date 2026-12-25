//# allFunctionsCalledOnLoad
// Cambiar la resolución no deja la pantalla en negro.
//
// Darle otro tamaño a un lienzo lo borra. Casi todos los modos ajustan la resolución al final del fotograma, después de haber
// pintado, así que ese fotograma salía entero en negro (hallazgo del hilo de la web). Aquí se aplaza: si un lienzo 3D que ya se ha
// pintado cambia de tamaño dentro del mismo fotograma, el cambio de verdad se hace justo antes de volver a pintar en él, aunque sea
// varios fotogramas después: hasta entonces se sigue viendo lo último que había. Quien pregunta por su tamaño recibe ya el nuevo.
//
// También da la hora de cada fotograma (`cuadro`), que va al ritmo de la pantalla y es la misma para todos los módulos.
import { abrirGrabadora } from './grabadora.js';
import { sinLienzos } from './memoria.js';

const P = globalThis.HTMLCanvasElement?.prototype, ANCHO = P && Object.getOwnPropertyDescriptor(P, 'width'), ALTO = P && Object.getOwnPropertyDescriptor(P, 'height');
const contexto = new WeakMap(), pendientes = new Map();
const PINTAN = ['clear', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'blitFramebuffer'];
let dentro = 0, ahora = 0;

/** La hora del fotograma en curso, en ms. */
export const cuadro = () => (dentro ? ahora : document.timeline?.currentTime ?? performance.now());

function aplicar(lienzo) {
  const p = pendientes.get(lienzo); if (!p) return; pendientes.delete(lienzo);
  const gl = contexto.get(lienzo); for (const k of [...PINTAN, 'drawingBufferWidth', 'drawingBufferHeight']) delete gl[k];
  if (ANCHO.get.call(lienzo) !== p.width) ANCHO.set.call(lienzo, p.width);
  if (ALTO.get.call(lienzo) !== p.height) ALTO.set.call(lienzo, p.height);
}
function aplazar(lienzo, lado, v) {
  const gl = contexto.get(lienzo); let p = pendientes.get(lienzo);
  if (!p) {
    pendientes.set(lienzo, p = { width: ANCHO.get.call(lienzo), height: ALTO.get.call(lienzo) });
    // si alguien pinta otra vez en la pantalla en este mismo fotograma, el tamaño nuevo entra justo antes; lo que va a otras imágenes no lo borra
    const suyo = Object.getPrototypeOf(gl), destino = gl.DRAW_FRAMEBUFFER_BINDING || gl.FRAMEBUFFER_BINDING;
    for (const k of PINTAN) if (suyo[k]) gl[k] = (...a) => { if (!gl.getParameter(destino)) aplicar(lienzo); return suyo[k].apply(gl, a); };
    for (const [k, w] of [['drawingBufferWidth', 'width'], ['drawingBufferHeight', 'height']]) Object.defineProperty(gl, k, { configurable: true, get: () => p[w] });
  }
  p[lado] = Math.max(0, Math.trunc(+v || 0));
}

export function sinParpadeo() {
  if (!ANCHO?.set || P.mkLienzos) return; P.mkLienzos = true;
  const grabadora = globalThis.MALKEVNIA_GRABADORA = abrirGrabadora(), pedir = P.getContext;   // lo que se dibuja en un lienzo 2D mientras se carga lo pinta otro hilo
  // Mientras se carga, la tarjeta está compilando sombreadores y todo lo que se le pida para un lienzo 2D espera detrás, con la página
  // parada. Esos lienzos se pintan una vez y se mandan a la escena como imágenes: los pinta el procesador.
  let cargando = true; addEventListener('malkevnia:start', () => { cargando = false; }, { once: true });
  P.getContext = function (tipo, ...a) { if (tipo === '2d') { const g = grabadora?.contexto(this, a[0]); if (g) return g; if (cargando && a[0] == null) a = [{ willReadFrequently: true }]; } const c = pedir.call(this, tipo, ...a); if (!c && tipo === '2d' && !contexto.has(this)) sinLienzos(cargando); if (c && /^(webgl2?|experimental-webgl)$/.test(tipo)) contexto.set(this, c); return c; };
  for (const [lado, d] of [['width', ANCHO], ['height', ALTO]]) {
    Object.defineProperty(P, lado, { ...d,
      get() { const p = pendientes.get(this); return p ? p[lado] : d.get.call(this); },
      // fuera de un fotograma no hace falta: se pinta antes de que la pantalla lo enseñe
      set(v) {
        const suyo = dentro && this.isConnected && contexto.has(this);
        if (pendientes.has(this) || (suyo && d.get.call(this) !== Math.trunc(+v))) aplazar(this, lado, v);
        else if (!suyo) { d.set.call(this, v); grabadora?.medido(this); }   // volver a darle el tamaño que ya tiene también lo borra (lo hace `setPixelRatio`): en medio de un fotograma no se toca
      },
    });
  }
  const raf = globalThis.requestAnimationFrame.bind(globalThis);
  globalThis.requestAnimationFrame = f => raf(t => {
    if (!dentro && t !== ahora) for (const l of [...pendientes.keys()]) if (!l.isConnected) aplicar(l);   // en ese ya no va a pintar nadie
    ahora = t; dentro++; try { f(t); } finally { dentro--; }
  });
  // Un ResizeObserver avisa con el fotograma ya pintado y justo antes de que la pantalla lo enseñe: el tamaño que cambie ahí también espera
  const RO = globalThis.ResizeObserver;
  if (RO) globalThis.ResizeObserver = class extends RO { constructor(f) { super((...a) => { dentro++; try { f.apply(this, a); } finally { dentro--; } }); } };
}

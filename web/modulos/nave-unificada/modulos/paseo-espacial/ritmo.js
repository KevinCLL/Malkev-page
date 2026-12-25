// ritmo.js · Fluidez del paseo: los sombreadores se compilan sin congelar la página y la resolución interna
// se adapta sola a lo que aguanta el equipo.

const espera = ms => new Promise(r => setTimeout(r, ms));

/** Apunta en el navegador cuándo acaba cada parte de la entrada, para medirla desde fuera: performance.getEntriesByType('mark'), las que empiezan por «paseo:» (o por «vuelo:»). */
export const marca = (parte, viaje = 'paseo') => { try { performance.mark(viaje + ':' + parte); } catch { /* sin medidas */ } };

/**
 * Para `getContext('2d', …)`: que el lienzo lo pinte el procesador. Con la tarjeta, el navegador compila programas suyos, que esperan detrás de todos los del paseo
 * (más de un segundo la primera vez) y mientras tanto no atiende a nadie.
 */
export const DEL_PROCESADOR = { willReadFrequently: true };

/** Los rótulos se dibujan una sola vez, así que las letras de la casa tienen que haber llegado antes. Si están, no espera; si no llegan en `ms`, se sigue sin ellas. */
export function letras(ms = 1500) {
  const F = globalThis.document?.fonts; if (!F?.load) return Promise.resolve();
  return Promise.race([Promise.allSettled(['700 40px Orbitron', '400 20px "JetBrains Mono"', '600 20px "JetBrains Mono"'].map(f => F.load(f, 'AÓº·0'))), espera(ms)]);
}

// ---------- trabajo por partes: un generador que se para (`yield`) cada pocos milisegundos
let canal = null; const relevos = [];
/** Deja que la página atienda lo suyo (pintar, el ratón) y sigue enseguida; un setTimeout espera 4 ms como poco. */
export const relevo = () => new Promise(r => { if (!canal) { canal = new MessageChannel(); canal.port1.onmessage = () => relevos.shift()?.(); } relevos.push(r); canal.port2.postMessage(0); });
/** Acaba de una vez un trabajo escrito por partes y devuelve su resultado. */
export function deUnaVez(partes) { let r; do r = partes.next(); while (!r.done); return r.value; }
/** `yield AHORA_NO`: lo que viene detrás es largo o necesita a la tarjeta, así que no se hace en ratos libres. */
export const AHORA_NO = 'ahora no';
/**
 * Un trabajo por partes que se puede ir adelantando en ratos libres, con `avanza(hasta)` (en el reloj de performance.now; al menos da un paso), y acabar después desde
 * donde se quedó, con `yield* acaba()`. `avanza` dice si ya no queda nada que adelantar: porque está hecho o porque lo siguiente es un AHORA_NO.
 */
export function adelanto(partes) {
  let fin = null, alto = false; const paso = () => { const r = partes.next(); if (r.done) fin = r; else alto = r.value === AHORA_NO; return r.done; };
  return {
    get hecho() { return !!fin; }, get valor() { return fin?.value; },
    avanza(hasta) { if (!fin && !alto) do paso(); while (!fin && !alto && performance.now() < hasta); return !!fin || alto; },
    *acaba() { while (!fin && !paso()) yield; return fin.value; },
  };
}
/** El mismo trabajo sin parar la página: en tandas de `ms`. Se resuelve con su resultado, o con null si `vivo()` deja de ser cierto. */
export async function porTandas(partes, { ms = 8, vivo = () => true } = {}) {
  for (;;) {
    const fin = performance.now() + ms; let r;
    do { r = partes.next(); if (r.done) return r.value; } while (performance.now() < fin);
    await relevo(); if (!vivo()) { partes.return(); return null; }
  }
}

/**
 * Pide los programas de cada material, objeto a objeto, para poder repartirlo: con luces y todo, three tarda de uno a tres milisegundos en cada uno.
 * `extra`, el quinto de cada pareja, son luces que aún no están en la escena y sí estarán al pintar: su número entra en la clave de cada programa.
 */
export function* pedir(renderer, parejas, rt = null) {
  for (const [escena, camara, destino = rt, luces = null, extra = []] of parejas) {
    let raiz = escena; while (raiz.parent) raiz = raiz.parent;
    const suyas = luces && raiz !== luces, cosas = [];   // las luces de un objeto que ya está en la escena las cuenta la escena
    escena.traverse(o => { for (const m of new Set([o.material, o.userData.mat])) if (m) cosas.push([o, m]); });   // userData.mat: el material de verdad de lo que ahora está oculto
    const uno = { traverse: f => f(uno.o), traverseVisible: f => { if (suyas) escena.traverseVisible(f); extra.forEach(f); } };
    for (const [o, m] of cosas) {
      const rt0 = renderer.getRenderTarget(), m0 = o.material; renderer.setRenderTarget(destino); uno.o = o; o.material = m;
      try { renderer.compile(uno, camara, luces || escena); } catch (e) { console.warn('compilar', e); }
      o.material = m0; renderer.setRenderTarget(rt0); yield;
    }
  }
}
const pidiendo = new WeakMap();   // por cada renderer, cuántas tandas se están pidiendo ahora mismo
/**
 * Pide todos los programas de [[escena, cámara], …] sin parar la página y espera a que la tarjeta los termine.
 * `rt` es donde se van a pintar (en un destino la salida es lineal; en el lienzo lleva tono y sRGB: son programas distintos); una pareja puede traer el suyo de tercero.
 * De cuarto, la escena de la que salen las luces y los reflejos, cuando lo que se compila es un objeto que va en ella.
 * Espera a toda la cola del renderer y no solo a lo suyo: estrenar un programa con otros a medias para la página hasta que acaban todos.
 */
export async function compilarSinParar(renderer, parejas, { rt = null, limite = 15000, vivo = () => true } = {}) {
  const fin = performance.now() + limite, cuenta = k => pidiendo.set(renderer, (pidiendo.get(renderer) || 0) + k);
  cuenta(1); try { await porTandas(pedir(renderer, parejas, rt), { vivo }); } finally { cuenta(-1); }
  // del más nuevo al más viejo: el navegador solo lleva la cuenta de los últimos 128, y preguntar por uno anterior también espera a todos
  const vacia = () => { if (pidiendo.get(renderer)) return false; const P = renderer.info.programs; for (let i = P.length; i--;) if (!P[i].isReady()) return false; return true; };
  while (vivo() && !vacia() && performance.now() < fin) await espera(12);
}

/** Densidad de píxeles del lienzo: una pantalla pequeña y densa (un móvil) admite más detalle con el mismo gasto. Si el equipo no llega, ya bajará crearRitmo. */
export function densidad(calidad, ancho, alto) {
  if (calidad === 'baja') return 1;
  const alta = calidad === 'alta', cabe = Math.sqrt((alta ? 3.4e6 : 1.7e6) / Math.max(1, ancho * alto));
  return Math.min(globalThis.devicePixelRatio || 1, Math.max(alta ? 1.5 : 1.25, Math.min(2, cabe)));
}

// Peldaños de cada calidad: [escala de la resolución interna, muestras de MSAA]
const PELDANOS = {
  alta: [[1, 4], [0.86, 4], [0.86, 2], [0.74, 2], [0.62, 2], [0.54, 0]],
  media: [[1, 2], [0.86, 2], [0.74, 2], [0.64, 0], [0.54, 0]],
  baja: [[1, 0], [0.86, 0], [0.74, 0], [0.64, 0], [0.54, 0]],
};
const TOPE = { alta: 4.6e6, media: 2.6e6, baja: 1.7e6 };   // píxeles internos como mucho (una pantalla 4K no los necesita)

/**
 * crearRitmo(calidad, { ocupado, fijo }) → { escala(pxLienzo), muestras, nivel, fotograma() }
 * `fotograma()` se llama una vez por fotograma pintado. Por debajo de ~48 por segundo baja peldaños hasta que va fluido; tras un rato
 * holgado prueba a subir uno. Si ni en el último mejora, el freno es otro (30 Hz del ahorro de batería, el procesador…): lo devuelve todo.
 */
export function crearRitmo(calidad, { ocupado = () => false, fijo = false } = {}) {
  const P = PELDANOS[calidad] || PELDANOS.alta, fondo = P.length - 1;
  let nivel = 0, origen = null, techo = 0, buenas = 0, subio = -1e9, libre = 0, castigo = 120000, previa = 0, desde = null, largos = 0, n = 0, suma = 0;
  const poner = (k, t) => { nivel = k; desde = t + 150; n = suma = 0; };   // el primer rato tras un cambio no cuenta
  return {
    get nivel() { return nivel; }, get muestras() { return P[nivel][1]; },
    /** Cuánto encoger el lado de la imagen, sabiendo los píxeles del lienzo. */
    escala(px) { return fijo ? 1 : P[nivel][0] * Math.min(1, Math.sqrt((TOPE[calidad] || TOPE.alta) / Math.max(1, px))); },
    fotograma(t = performance.now()) {
      const d = t - previa; previa = t; if (fijo) return;
      if (desde === null || document.hidden || ocupado()) { n = suma = largos = 0; desde = t + 500; return; }   // al empezar, con la pestaña oculta o con el cielo horneándose
      if (d > 400 && ++largos < 3) { n = suma = 0; return; }                                 // un parón suelto no cuenta; varios seguidos son un equipo muy lento
      if (d <= 400) largos = 0;
      if (t < desde) return;
      n++; suma += d; if (suma < 800 || (n < 10 && suma < 2400)) return;
      const m = suma / n; n = suma = 0;                                                     // media de casi un segundo
      if (t < libre) return;
      if (m <= 21) { origen = null; if (m < 17.7 && nivel > techo) { if (++buenas >= 7) { buenas = 0; subio = t; poner(nivel - 1, t); } } else buenas = 0; return; }
      buenas = 0; origen ||= { nivel, m };
      if (t - subio < 12000) techo = nivel + 1;                                             // subir fue demasiado: no se vuelve a probar
      if (nivel < fondo) return poner(m > 90 ? fondo : Math.min(fondo, nivel + (m > 40 ? 2 : 1)), t);
      if (m > origen.m * 0.9) { libre = t + castigo; castigo *= 3; poner(origen.nivel, t); }
      origen = null;
    },
  };
}

// ritmo.js · Fluidez del paseo: los sombreadores se compilan sin congelar la página y la resolución interna
// se adapta sola a lo que aguanta el equipo.

const espera = ms => new Promise(r => setTimeout(r, ms));

/**
 * Pide de una vez todos los programas de [[escena, cámara], …] y espera, sin bloquear, a que el controlador los termine.
 * `rt` es donde se van a pintar (en un destino la salida es lineal; en el lienzo lleva tono y sRGB: son programas distintos).
 * Como `renderer.compileAsync`, pero vale para varias escenas y no falla si un material se libera mientras compila.
 */
export async function compilarSinParar(renderer, parejas, { rt = null, limite = 15000, vivo = () => true } = {}) {
  const rt0 = renderer.getRenderTarget(); renderer.setRenderTarget(rt);
  for (const [escena, camara] of parejas) { try { renderer.compile(escena, camara); } catch (e) { console.warn('[paseo] compilar', e); } }
  renderer.setRenderTarget(rt0);
  const fin = performance.now() + limite; let faltan = renderer.info.programs.slice();
  for (;;) {
    faltan = faltan.filter(p => renderer.info.programs.includes(p) && !p.isReady());
    if (!faltan.length || !vivo() || performance.now() > fin) return;
    await espera(12);
  }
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
  let nivel = 0, origen = null, techo = 0, buenas = 0, subio = -1e9, libre = 0, castigo = 120000, previa = 0, salta = 30, n = 0, suma = 0;
  const poner = k => { nivel = k; salta = 8; };
  return {
    get nivel() { return nivel; }, get muestras() { return P[nivel][1]; },
    /** Cuánto encoger el lado de la imagen, sabiendo los píxeles del lienzo. */
    escala(px) { return fijo ? 1 : P[nivel][0] * Math.min(1, Math.sqrt((TOPE[calidad] || TOPE.alta) / Math.max(1, px))); },
    fotograma(t = performance.now()) {
      const d = t - previa; previa = t; if (fijo) return;
      if (d > 400 || document.hidden || ocupado()) { n = suma = 0; salta = 30; return; }   // pestaña oculta, un parón suelto o el cielo horneándose
      if (salta > 0) { salta--; n = suma = 0; return; }
      n++; suma += d; if (suma < 800 || n < 10) return;
      const m = suma / n; n = suma = 0;                                                     // media de casi un segundo
      if (t < libre) return;
      if (m <= 21) { origen = null; if (m < 17.7 && nivel > techo) { if (++buenas >= 7) { buenas = 0; subio = t; poner(nivel - 1); } } else buenas = 0; return; }
      buenas = 0; origen ||= { nivel, m };
      if (t - subio < 12000) techo = nivel + 1;                                             // subir fue demasiado: no se vuelve a probar
      if (nivel < fondo) return poner(Math.min(fondo, nivel + (m > 40 ? 2 : 1)));
      if (m > origen.m * 0.9) { libre = t + castigo; castigo *= 3; poner(origen.nivel); }
      origen = null;
    },
  };
}

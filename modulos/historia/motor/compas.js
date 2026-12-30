// En una pantalla de 240 Hz o más, unos 120 fotogramas por segundo y siempre al mismo paso. Copia de `unificada/compas.js`, de la nave: aquí lo usa pagina.js, la historia suelta.
//
// Sin esto la tarjeta dibuja todo lo que da de sí y no descansa nunca. Y como casi nunca llega a 360, un fotograma se queda en la pantalla dos
// pasos, el siguiente tres y el otro dos: el movimiento tiembla. Dibujando uno de cada tres, todos duran lo mismo y sobra tarjeta.
//
// Se decide por la hora y no contando pasos, así uno perdido no descuadra los que vienen detrás. Lo que dura un paso se mide justo detrás de uno
// en el que no se ha dibujado nada, que es donde la página no ha podido llegar tarde. Y se mide siempre: la ventana puede cambiar de pantalla.
// Por debajo de unos 225 Hz no cambia nada. `?tope=0` lo quita, para comparar.
const META = 1000 / 120;            // ms: lo que se busca que dure cada fotograma
const DUDA = 5.8;                   // ms: si llegan más seguidos que esto, puede ser una pantalla rápida y se mide. A 165 Hz pasan 6,06
const VENTANA = 60, CORTOS = 20;    // cuántos fotogramas se miran cada vez, y cuántos tienen que llegar así de seguidos
const MUESTRAS = 40, OCIOSO = 120;  // pasos que se miden de una vez; y dibujos sin saltarse ninguno para dejarlo: ya no hace falta
const MIOS = 2 ** 40;               // desde aquí, los números que damos nosotros; los del navegador son mucho más bajos
const HZ = [240, 280, 300, 360, 480, 500, 540];

/** Envuelve `requestAnimationFrame` y `cancelAnimationFrame`, los del navegador. */
export function acompasar(pedir, cancelar, tope = !/[?&]tope=0/.test(globalThis.location?.search || '')) {
  let rapida = false, duda = DUDA, antes = 0, vistos = 0, cortos = 0;                 // ¿es rápida?
  let cola = new Map(), tanda = null, numero = MIOS, pedido = false;                  // si lo es, lo que espera su turno,
  let dibujado = 0, saltado = 0, seguidos = 0, espera = DUDA, muestras = [], dura = 0;  // cuándo le toca, y lo que dura un paso

  function mirar(t) {
    if (rapida || !tope || t === antes) return;
    if (t - antes < duda) cortos++;
    antes = t; if (++vistos < VENTANA) return;
    if (cortos > CORTOS) { rapida = true; espera = DUDA; muestras = []; dura = seguidos = 0; }
    vistos = cortos = 0;
  }
  function medir(d) {
    if (muestras.push(d) < MUESTRAS) return;
    // la media de los que se parecen al de en medio: Firefox da la hora en milisegundos enteros, y a 360 Hz los cuenta de 2 y de 3
    const medio = muestras.sort((a, b) => a - b)[MUESTRAS / 2], m = muestras.filter(x => x > medio / 2 && x < medio * 1.5), nuevo = m.reduce((a, b) => a + b, 0) / (m.length || 1); muestras = [];
    if (!(nuevo > 0)) return;
    dura = Math.abs(nuevo / dura - 1) < .15 ? dura + (nuevo - dura) / 4 : nuevo;      // la misma pantalla, cada vez con más tino; u otra
    const n = Math.floor(META / dura + .25);
    if (n < 2) { rapida = false; duda = Math.min(dura * .85, 4.7); }                  // no es rápida: que no se vuelva a mirar por lo mismo
    else espera = (n - .5) * dura;                                                    // a medio camino entre el paso que se salta y el que toca
  }
  const seguir = () => { if (!pedido && cola.size) { pedido = true; pedir(paso); } };
  function paso(t) {
    pedido = false;
    if (saltado) { medir(t - saltado); saltado = 0; }
    if (rapida && t - dibujado < espera) { saltado = t; seguidos = 0; return seguir(); }
    if (++seguidos > OCIOSO) { rapida = false; duda = DUDA; }
    dibujado = t; tanda = cola; cola = new Map();
    for (const [n, f] of tanda) { tanda.delete(n); try { f(t); } catch (e) { reportError(e); } }   // como el navegador: si uno falla, los demás siguen
    tanda = null; seguir();
  }
  return {
    pedir(f) { if (!rapida) return pedir(t => { mirar(t); f(t); }); cola.set(++numero, f); if (!tanda) seguir(); return numero; },
    // el navegador solo mira los 32 bits de abajo: cancelar un número de los nuestros, ya atendido, le quitaría a otro el suyo (y si era `paso`, no volvía a dibujarse nada)
    cancelar(n) { if (!cola.delete(n) && !tanda?.delete(n) && !(n > MIOS)) cancelar(n); },
    get rapida() { return rapida; },
    /** Los hercios de la pantalla, solo mientras se le marca el paso: ahí contando fotogramas saldrían los que se dibujan. */
    get hz() { const h = 1000 / dura, cual = HZ.reduce((a, b) => (Math.abs(b - h) < Math.abs(a - h) ? b : a)); return !rapida || !dura ? 0 : Math.abs(cual / h - 1) < .04 ? cual : Math.round(h); },
  };
}

// El hilo que pinta lo que apunta la grabadora (grabadora.js): los mismos dibujos, con las mismas letras, fuera de la página.
import { O, DEGRADADOS, ejecutar, trazar } from './trazos.js';

const textos = [], cosas = new Map(), lienzos = new Map(), caminos = new Map(), hojas = []; let quien = null;   // de cada lienzo, su contexto y dónde se está pintando ahora, que en un recorte es otro

/** Un tipo de letra. Los de escribir en español se bajan ya; los de otros alfabetos, cuando un texto los pida. */
function cara(familia, origen, dicho = {}) { const f = new FontFace(familia, origen, dicho); self.fonts.add(f); if (/U\+0+-/i.test(dicho.unicodeRange || 'U+0-')) f.load().catch(() => {}); }
/** Si este hilo no puede bajarse una letra, los rótulos saldrían con otra: que pinte la página, que quizá sí la tiene. */
function buenas() { for (const c of self.fonts) if (c.status === 'error') throw new Error(`la letra ${c.family} no llega`); }
/** Los de una hoja de estilos que la página no ha podido leer. */
async function hoja(url) {
  const css = await (await fetch(url)).text(), dato = (b, k) => b.match(new RegExp(`${k}\\s*:\\s*([^;]+)`))?.[1].trim();
  for (const [, b] of css.matchAll(/@font-face\s*{([^}]*)}/g)) cara(dato(b, 'font-family').replace(/["']/g, ''), dato(b, 'src'), { weight: dato(b, 'font-weight') || '400', style: dato(b, 'font-style') || 'normal', stretch: dato(b, 'font-stretch') || 'normal', unicodeRange: dato(b, 'unicode-range') || 'U+0-10FFFF' });
}

const mundo = {
  textos, lienzo: id => (quien = lienzos.get(id)).ahora, pintura: id => cosas.get(id), pixeles: id => cosas.get(id),
  imagen: (clase, id, _, g) => (clase === 2 ? g.canvas : clase === 1 ? lienzos.get(id).g.canvas : cosas.get(id)),
  trazado(d) { let p = caminos.get(d); if (!p) caminos.set(d, p = new Path2D(d)); return p; },
  recorta, acaba, suelta(k, i, n) {
    const id = n[i];
    switch (k) {
      case O.TAMANO: { const l = lienzos.get(id); if (l) { l.g.canvas.width = n[i + 1]; l.g.canvas.height = n[i + 2]; l.ahora = l.g; } else { const g = new OffscreenCanvas(n[i + 1], n[i + 2]).getContext('2d', { willReadFrequently: true }); lienzos.set(id, { id, g, ahora: g }); } return i + 3; }
      case O.ENTREGA: entregar(id, n[i + 1]); return i + 2;
      case O.OLVIDA: olvidar(id); return i + 1;
      case O.DEGRADADO: { const c = n[i + 2]; cosas.set(id, regla[DEGRADADOS[n[i + 1]]](...n.subarray(i + 3, i + 3 + c))); return i + 3 + c; }
      case O.PARADA: cosas.get(id).addColorStop(n[i + 1], textos[n[i + 2]]); return i + 3;
      case O.PATRON: cosas.set(id, regla.createPattern(lienzos.get(n[i + 1]).g.canvas, textos[n[i + 2]])); return i + 3;
      default: throw new Error(`orden ${k}`);
    }
  },
};
// Recortar con el borde suave, que en un hilo `clip()` no sabe: lo que va dentro se pinta aparte, en un lienzo del tamaño de su caja, y al acabar se
// le quita lo que cae fuera de la silueta y se pone encima. Con lo que se pinta sin mezclas raras sale lo mismo que recortando (la grabadora no
// manda lo demás).
const regla = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true }), aparte = [], siluetas = [];
class Aparte {
  constructor() { const g = this.g = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true }), { setTransform, resetTransform } = g; g.setTransform = (a, b, c, d, e, f) => setTransform.call(g, a, b, c, d, e - this.x, f - this.y); g.resetTransform = () => setTransform.call(g, 1, 0, 0, 1, -this.x, -this.y); g.solo = () => resetTransform.call(g); }
  abre(x, y, w, h) { this.x = x; this.y = y; this.g.canvas.width = w; this.g.canvas.height = h; this.g.resetTransform(); return this.g; }
}
const abiertos = new Map();   // el lienzo aparte donde se está pintando → de dónde salió y su silueta
function recorta(g, camino, regla, [x, y, w, h, desde], n, hasta) {
  const lo = aparte.pop() || new Aparte(), si = siluetas.pop() || new Aparte(), { a, b, c, d, e, f } = g.getTransform(), dx = abiertos.get(g)?.lo.x || 0, dy = abiertos.get(g)?.lo.y || 0;
  const s = si.abre(x, y, w, h); s.setTransform(a, b, c, d, e + dx, f + dy); if (camino) s.fill(camino, regla); else { s.beginPath(); trazar(s, n, desde, hasta, quien.id); s.fill(regla); }
  const nuevo = lo.abre(x, y, w, h); abiertos.set(nuevo, { padre: g, lo, si }); return quien.ahora = nuevo;
}
function acaba(g) {
  const { padre, lo, si } = abiertos.get(g), { x, y } = lo; abiertos.delete(g);
  g.solo(); g.globalAlpha = 1; g.shadowColor = 'rgba(0, 0, 0, 0)'; g.filter = 'none'; g.globalCompositeOperation = 'destination-in'; g.drawImage(si.g.canvas, 0, 0);
  padre.save(); padre.resetTransform(); padre.globalAlpha = 1; padre.shadowColor = 'rgba(0, 0, 0, 0)'; padre.filter = 'none'; padre.drawImage(g.canvas, x, y); padre.restore(); aparte.push(lo); siluetas.push(si); return quien.ahora = padre;
}
function olvidar(id) { const l = lienzos.get(id); if (l) { lienzos.delete(id); l.g.canvas.width = l.g.canvas.height = 1; } }
/** Los píxeles como los quiere la tarjeta: sin el alfa multiplicado y de abajo arriba. */
function entregar(id, ultima) {
  const { g } = lienzos.get(id), { width: w, height: h } = g.canvas; if (!w || !h) return self.postMessage({ id, w: 0, h: 0, pixeles: new ArrayBuffer(0) });
  const { data } = g.getImageData(0, 0, w, h), f = w * 4, tira = new Uint8ClampedArray(f);
  for (let a = 0, z = (h - 1) * f; a < z; a += f, z -= f) { tira.set(data.subarray(a, a + f)); data.copyWithin(a, z, z + f); data.set(tira, z); }
  self.postMessage({ id, w, h, pixeles: data.buffer }, [data.buffer]); if (ultima) olvidar(id);
}

let cola = Promise.resolve(), actual = null;
self.onmessage = ({ data }) => { cola = cola?.then(() => (data.fin ? vaciar() : data.medir ? medir(data.medir) : pintar(data))).catch(e => { cola = null; self.postMessage({ error: String(e?.message || e) }); }); };
/** Lo que mide cada texto con cada letra, para la próxima visita. */
async function medir(l) {
  await Promise.all(l.map(([k, t]) => self.fonts.load(k.slice(k.indexOf('|') + 1), [...new Set(t.join(''))].join('')).catch(() => {})));
  buenas();
  self.postMessage({ anchos: l.map(([k, t]) => { const c = k.indexOf('|'); regla.letterSpacing = k.slice(0, c) || '0px'; regla.font = k.slice(c + 1); return [k, t.map(x => [x, regla.measureText(x).width])]; }) });
}
/** Ya no hace falta: se queda abierto un rato (aparcar, en grabadora.js), pero sin nada dentro. */
function vaciar() { for (const id of [...lienzos.keys()]) olvidar(id); cosas.clear(); caminos.clear(); pedidas.clear(); textos.length = aparte.length = siluetas.length = 0; actual = quien = null; }
const pedidas = new Map();   // cada letra, con todo lo que se ha escrito con ella: si llega otro tipo, se vuelven a mirar todas
async function pintar({ n, textos: t, cosas: c, letras, hojas: h, caras }) {
  for (const a of caras) cara(...a); for (const u of h) hojas.push(hoja(u)); for (const x of t) textos.push(x); for (const [id, x] of c) cosas.set(id, x);
  for (const [f, l] of letras) pedidas.set(f, (pedidas.get(f) || '') + l); const faltan = caras.length || h.length ? [...pedidas] : letras;
  if (faltan.length) { let reloj; await Promise.race([Promise.all(hojas).then(() => Promise.all(faltan.map(([f, l]) => self.fonts.load(f, l).catch(() => {})))), new Promise((_, no) => { reloj = setTimeout(no, 8000, new Error('las letras no llegan')); })]); clearTimeout(reloj); buenas(); }
  actual = ejecutar(actual, n, 0, n.length, mundo);   // lo que llega ahora puede seguir en el lienzo donde se quedó lo anterior
}

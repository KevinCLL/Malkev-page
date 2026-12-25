//# allFunctionsCalledOnLoad
// La grabadora: mientras la nave carga, lo que los módulos dibujan en lienzos 2D se apunta aquí y lo pintan otros hilos (pintor.js).
//
// La nave tiene cientos de lienzos con rótulos, pantallas y carteles. Hechos en la página la paran tres veces: al dibujarlos, al acabar el
// turno (que es cuando el navegador los pinta de verdad) y al mandarlos a la tarjeta (les quita el alfa multiplicado y les da la vuelta, píxel a
// píxel). Era una cuarta parte de lo que la página trabaja en la carga. Ahora cada orden se apunta como unos pocos números (trazos.js) y del hilo
// vuelven los píxeles tal como los quiere la tarjeta. Los módulos no se enteran: su contexto se porta como el de siempre.
//
// Pinta un solo hilo: en un PC de veinte núcleos, con dos y con tres la nave no estaba lista antes. Con ?pintores=N pintan N, para medirlo. Cada
// lienzo es siempre del mismo, porque sus órdenes van en fila; lo que se copia de un lienzo de otro hilo se pinta en la página y se le manda hecho.
//
// Quien necesite un dibujo en el momento (leer sus píxeles, ponerlo en la página, copiarlo a un lienzo normal) lo tiene: `aqui()` lo deja hecho en su
// lienzo, con los píxeles del hilo si han llegado o repitiendo lo apuntado. Desde entonces ese lienzo es uno normal. Pasa lo mismo con lo que no se
// sabe apuntar, y con todos si el hilo falla. Al acabar la carga se cierra: lo que se dibuja a bordo se hace como siempre.
import { NUMEROS, TEXTOS, DEGRADADOS, O, largo, ejecutar } from './trazos.js';

const BLOQUE = 1 << 16, LLENO = BLOQUE - 160, QUIETO = 400, PEQUENO = 300e3, NUMERO = 400;   // NUMERO: hacer lo que dice un número cuesta como mandar esos puntos
const INICIAL = {
  lineWidth: 1, globalAlpha: 1, shadowBlur: 0, shadowOffsetX: 0, shadowOffsetY: 0, miterLimit: 10, lineDashOffset: 0, imageSmoothingEnabled: true,
  fillStyle: '#000000', strokeStyle: '#000000', font: '10px sans-serif', textAlign: 'start', textBaseline: 'alphabetic', lineCap: 'butt', lineJoin: 'miter', shadowColor: 'rgba(0, 0, 0, 0)', globalCompositeOperation: 'source-over', letterSpacing: '0px', filter: 'none',
  imageSmoothingQuality: 'low', wordSpacing: '0px', direction: 'ltr', fontKerning: 'auto', fontStretch: 'normal', fontVariantCaps: 'normal', textRendering: 'auto', rayas: [], m: [1, 0, 0, 1, 0, 0], recorte: false, suaves: 0, trazo: 0,
};
/** Otro valor bueno de cada una: para saber si un texto vale se prueba sobre dos distintos. */
const OTRO = { fillStyle: '#ffffff', strokeStyle: '#ffffff', font: '11px serif', textAlign: 'end', textBaseline: 'top', lineCap: 'round', lineJoin: 'round', shadowColor: '#ffffff', globalCompositeOperation: 'copy', letterSpacing: '1px', filter: 'blur(1px)', imageSmoothingQuality: 'high', wordSpacing: '1px', direction: 'rtl', fontKerning: 'none', fontStretch: 'condensed', fontVariantCaps: 'small-caps', textRendering: 'optimizeSpeed' };
const MIDE = ['font', 'letterSpacing', 'wordSpacing', 'textAlign', 'textBaseline', 'direction', 'fontKerning', 'fontStretch', 'fontVariantCaps', 'textRendering'], MIDEN = new Set(MIDE), RARAS = ['wordSpacing', 'direction', 'fontKerning', 'fontStretch', 'fontVariantCaps', 'textRendering'];
const DE_CARA = { weight: 'font-weight', style: 'font-style', stretch: 'font-stretch', unicodeRange: 'unicode-range', featureSettings: 'font-feature-settings', ascentOverride: 'ascent-override', descentOverride: 'descent-override', lineGapOverride: 'line-gap-override', sizeAdjust: 'size-adjust' };
const sano = v => v > -Infinity && v < Infinity, VALE = { lineWidth: v => v > 0, miterLimit: v => v > 0, shadowBlur: v => v >= 0, globalAlpha: v => v >= 0 && v <= 1 };

export function abrirGrabadora() {
  const PC = globalThis.CanvasRenderingContext2D?.prototype, PL = globalThis.HTMLCanvasElement?.prototype;
  // Solo en los navegadores hechos con Chromium, que son donde se ha comprobado que el hilo pinta lo mismo que la página, punto por punto. Y solo si
  // le sobra un núcleo: con cuatro, los sombreadores los ocupan todos y se esperaba más al hilo de lo que se ahorra la página. Con ?grabadora=1, siempre.
  const url = new URLSearchParams(location.search), mando = url.get('grabadora'), nucleos = navigator.hardwareConcurrency || 1, cuantos = +url.get('pintores') || 1;
  if (!PC || !PL || !navigator.userAgentData || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || mando === '0' || (mando !== '1' && nucleos < 5)) return null;
  const PEDIR = PL.getContext, REPETIR = PC.createPattern, deLienzo = new WeakMap(), nuevo = () => PEDIR.call(document.createElement('canvas'), '2d', { willReadFrequently: true });
  const vivas = new Map(), esperando = new Map(), oyentes = [], cuenta = { hilos: cuantos, lienzos: 0, vueltas: 0, traidos: 0, mudados: 0, aqui: {} };   // las que se apuntan; las pedidas a su hilo; quién aguarda a que lleguen
  const guardadas = new Set(); let cerrada = false, roto = false, recogida = false, siguiente = 1, reloj = performance.now(), pedido = false, ronda = 0;

  /* --- los hilos --- */
  const hilos = [];
  try {
    for (let k = 0; k < cuantos; k++) {
      const w = new Worker(new URL('./pintor.js', import.meta.url), { type: 'module' });
      w.onmessage = ({ data: d }) => (d.error ? rendirse(d.error) : d.anchos ? guardar(d.anchos) : recibir(d)); w.onerror = e => { e.preventDefault?.(); rendirse(e.message || 'el hilo no arranca'); };
      hilos.push({ w, marca: 1 << k, n: new Float64Array(BLOQUE), i: 0, enviado: 0, envio: 0, debe: 0, textos: 0, caras: 0, hojas: 0, nuevas: [], letras: new Map(), conocidas: new Map(), traidos: new Map() });
    }
  } catch (e) { console.warn('grabadora', e); for (const h of hilos) h.w.terminate(); return null; }
  /** Si un hilo no puede, la página pinta lo que haga falta cuando haga falta: lo apuntado sigue aquí. */
  function rendirse(e) { if (roto) return; roto = cerrada = true; console.warn('grabadora: se pinta en la página.', e); vivas.clear(); esperando.clear(); avisar(); aparcar(); }
  function avisar() {
    if (!cerrada || esperando.size) return; for (const f of oyentes.splice(0)) f(); if (recogida || roto) return; recogida = true;
    // han vuelto todos: ni los hilos ni lo apuntado hacen falta ya. Un patrón sí: hay módulos que se lo guardan para a bordo
    for (const c of cosas) if (c instanceof Patron) c.nativa();
    for (const g of guardadas) if (!g._.real) { if (delicada(g._)) aqui(g, 'a medio dibujar'); else g._.tramos = null; }
    if (!medir()) aparcar(); guardadas.clear(); cosas.length = textos.length = 0; sitio.clear(); n = null; for (const h of hilos) h.n = null; for (const [x, cierrala] of prestadas) if (cierrala) CERRAR.call(x); prestadas.clear();
  }
  /**
   * Cerrar un hilo que ha pintado lienzos deja la página parada hasta que la tarjeta contesta, y si está compilando son segundos. Se quedan abiertos,
   * sin nada dentro, hasta que nadie la mire. Dormida, la nave también dice que no se la ve (siesta.js), pero quien se pararía es la página que se
   * está leyendo: aquí se pregunta al navegador.
   */
  function aparcar() {
    for (const h of hilos) h.w.postMessage({ fin: true });
    const oculta = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden').get, fuera = () => { if (!oculta.call(document)) return; document.removeEventListener('visibilitychange', fuera); for (const h of hilos) h.w.terminate(); }; document.addEventListener('visibilitychange', fuera); fuera();
  }

  /* --- apuntar: cada hilo tiene su fila de números, por bloques, y cada lienzo recuerda qué tramos son suyos --- */
  let [H] = hilos, { n } = H, i = 0, enviado = 0, desde = 0, actual = null;   // la fila donde se está escribiendo
  const textos = [], sitio = new Map(), cosas = [];
  const cierra = () => { if (actual && i > desde) actual._.tramos.push(n, desde, i); desde = i; };
  /** Lo que se apunte desde ahora va en la fila de ese hilo. */
  function usa(h) { cierra(); if (h === H) return; Object.assign(H, { n, i, enviado }); H = h; ({ n, i, enviado } = h); desde = i; actual = null; }
  const cabe = () => { if (i > LLENO) { enviar(); n = new Float64Array(BLOQUE); i = enviado = desde = 0; } if (!pedido) { pedido = true; canal.port2.postMessage(0); } };
  /** Lo que viene ahora es del lienzo de `g`. */
  function cambia(g) { usa(g._.h); cabe(); n[i++] = O.LIENZO; n[i++] = g._.id; actual = g; desde = i; g._.ultima = reloj; vivas.set(g._.id, g); }
  /** Órdenes que no son de ningún lienzo. */
  function suelta(h, ...a) { usa(h); cabe(); for (const x of a) n[i++] = x; actual = null; desde = i; }
  /** El hilo con menos encargos. Uno pequeño que nace mientras se dibuja otro suele ser para copiarlo en él, y va con ese. */
  const paraQuien = ({ width, height }) => (actual && pedido && width * height <= 65536 ? H : hilos.reduce((a, h) => (h.debe < a.debe ? h : a)));
  /** Aún no se ha dibujado nada en él: puede irse con otro. */
  const vacio = g => !g._.tramos.length && (g !== actual || i === desde);
  function muda(g, h) { const _ = g._, { width: w, height: k } = _.c; if (h === _.h) return; cuenta.mudados++; suelta(_.h, O.OLVIDA, _.id); _.h.debe -= w * k; _.h = h; h.debe += w * k; suelta(h, O.TAMANO, _.id, w, k); }
  /** Un lienzo de otro hilo, tal como estaba en esa marca, para el de ahora: se pinta aquí y se le manda. Da su número allí. */
  function traer(m) {
    const clave = [m.de._.id, m.inicio, m.fin].join(); let id = H.traidos.get(clave); if (id) return id; const h = H; cuenta.traidos++; h.traidos.set(clave, id = siguiente++); if (!m.w || !m.h) { suelta(h, O.TAMANO, id, m.w, m.h); return id; }
    const x = new OffscreenCanvas(m.w, m.h); x.getContext('2d', { willReadFrequently: true }).drawImage(copia(m), 0, 0); const foto = x.transferToImageBitmap(), k = cosas.push(foto) - 1; h.nuevas.push([k, foto]);
    suelta(h, O.TAMANO, id, m.w, m.h, O.LIENZO, id, O.IMAGEN, 0, k, k, 2, 0, 0); return id;
  }
  const texto = t => { let k = sitio.get(t); if (k === undefined) sitio.set(t, k = textos.push(t) - 1); return k; };
  /** Las letras las necesitan el hilo, antes de pintar con ellas, y la página, para cuando pinte a bordo. El tamaño da igual: se piden una vez por cada tipo. */
  function conLetra(f, t) {
    const { conocidas, letras } = H; let l = conocidas.get(f), faltan = ''; if (!l) { const tipo = f.replace(/[\d.]+px/, '20px'); l = conocidas.get(tipo); if (!l) conocidas.set(tipo, l = { tipo, hay: new Set() }); conocidas.set(f, l); }
    for (const c of t) if (!l.hay.has(c)) { l.hay.add(c); faltan += c; } if (faltan) letras.set(l.tipo, (letras.get(l.tipo) || '') + faltan);
  }
  const hojas = new Set(), caras = [], direcciones = [];   // las hojas ya miradas; y lo que cada hilo tiene que saber de ellas
  /**
   * Los tipos de letra de las hojas de estilo que hayan llegado. A los hilos van las mismas reglas que tiene la página, que así las dos usan los mismos ficheros:
   * Google no siempre da los mismos. Si una hoja no se deja leer va su dirección, y con otra distinta de la de la página: el navegador guarda una
   * sola respuesta por dirección, y la suya no vale para un hilo.
   */
  function mirarHojas() {
    for (const h of document.styleSheets) {
      if (hojas.has(h)) continue; hojas.add(h); let reglas = null; try { reglas = h.cssRules; } catch { /* de otro sitio y sin permiso */ }
      if (!reglas) { if (/fonts\.googleapis\.com\/css2/.test(h.href)) direcciones.push(h.href.replace('display=swap', 'display=block')); continue; }
      for (const r of reglas) if (r instanceof CSSFontFaceRule) { const dice = k => r.style.getPropertyValue(k); caras.push([dice('font-family').replace(/["']/g, ''), dice('src').replace(/url\("?([^")]+)"?\)/g, (_, u) => `url("${new URL(u, h.href || document.baseURI)}")`), Object.fromEntries(Object.entries(DE_CARA).map(([k, p]) => [k, dice(p)]).filter(([, v]) => v))]); }
    }
  }
  const manda = (h, n) => { h.w.postMessage({ n, textos: textos.slice(h.textos), cosas: h.nuevas.splice(0), letras: [...h.letras], hojas: direcciones.slice(h.hojas), caras: caras.slice(h.caras) }, [n.buffer]); h.textos = textos.length; h.hojas = direcciones.length; h.caras = caras.length; };
  mirarHojas(); const firmaLetras = [...direcciones, ...caras.map(c => c[1])].join(); for (const h of hilos) manda(h, new Float64Array(0));   // para que las tengan cuando llegue el primer texto
  // las que algún módulo trae dentro también les hacen falta
  const suyas = new WeakMap(), CARA = globalThis.FontFace, PONER = FontFaceSet.prototype.add;
  globalThis.FontFace = class FontFace extends CARA { constructor(...a) { super(...a); suyas.set(this, a); } };
  FontFaceSet.prototype.add = function (c) { const a = suyas.get(c); if (a && !cerrada && this === document.fonts) { caras.push(a); recordada(...a); } return PONER.call(this, c); };

  /* --- mandar: al acabar cada turno, lo que haya de nuevo --- */
  const canal = new MessageChannel(); canal.port1.onmessage = () => { pedido = false; reloj = performance.now(); enviarTodo(); if (!ronda && vivas.size && !cerrada) ronda = setTimeout(vigilar, 100); };
  /** Lo que haya de nuevo en la fila de ahora. */
  function enviar() {
    if (roto || recogida || i === enviado) return;   // recogida: lo que se apuntó justo antes de volver el último ya no le hace falta a nadie
    const trozo = n.slice(enviado, i); enviado = i; H.envio++; H.debe += trozo.length * NUMERO; mirarHojas();
    try { manda(H, trozo); } catch (e) { return rendirse(e); }
    for (const [f, t] of H.letras) document.fonts?.load(f, t).catch(() => {}); H.letras.clear();
  }
  const enviarTodo = () => { for (const h of hilos) if (h === H || h.i !== h.enviado) { usa(h); enviar(); } };
  /** El lienzo que lleva un rato quieto está acabado: sus píxeles pueden ir viniendo. Los que se copian en otros se dejan para el final. */
  function vigilar() {
    ronda = 0; if (cerrada) return; reloj = performance.now();
    for (const g of [...vivas.values()]) if (g._.c.isConnected) aqui(g, 'está en la página'); else if (!g._.fuente && reloj - g._.ultima > QUIETO) pide(g);
    if (vivas.size) ronda = setTimeout(vigilar, 100);
  }
  /** Se piden sus píxeles. El hilo se queda con los pequeños, por si hacen de sello en otro dibujo. */
  function pide(g) { const _ = g._; if (_.e.suaves) return void aqui(g, 'con un recorte abierto'); vivas.delete(_.id); esperando.set(_.id, g); _.pedida = true; _.sigue = _.c.width * _.c.height <= PEQUENO; suelta(_.h, O.ENTREGA, _.id, _.sigue ? 0 : 1); }
  function recibir({ id, w, h, pixeles }) {
    const g = esperando.get(id); if (!g) return; const _ = g._; esperando.delete(id); cuenta.vueltas++;
    _.foto = { w, h, d: new Uint8Array(pixeles), vuelta: true }; if (!_.sigue && !_.fuente && !delicada(_)) _.tramos = null; else guardadas.add(g);
    avisar();
  }

  /* --- lo que mide cada texto: preguntarlo es de lo más caro que le queda a la página, y de una visita a otra no cambia --- */
  const SITIO = 'malkevnia.medidas', firma = [navigator.userAgent, devicePixelRatio, Math.floor(Date.now() / 2592e6), firmaLetras].join(), anchos = new Map(), sinSaber = new Map(), propias = {};
  try { const { firma: f, anchos: a, propias: p } = JSON.parse(localStorage.getItem(SITIO)) || {}; if (f === firma) { for (const [k, l] of Object.entries(a)) anchos.set(k, new Map(Object.entries(l))); Object.assign(propias, p); } } catch { /* sin memoria se mide todo */ }
  /** Si un módulo ha cambiado la letra que trae dentro, lo que se sabía de ella no vale. */
  function recordada(familia, o) { const b = typeof o === 'string' ? null : new Uint8Array(o.buffer || o), v = b ? b.reduce((s, x, k) => (s + x * (k % 251 + 1)) % 1e9, b.length) : o; if (propias[familia] === v) return; propias[familia] = v; for (const k of [...anchos.keys()]) if (k.includes(familia)) anchos.delete(k); }
  /** La letra con la que se mide, si no lleva nada raro. */
  const comoMide = e => { if (e.comoMide === undefined) e.comoMide = RARAS.every(k => e[k] === INICIAL[k]) ? `${e.letterSpacing === '0px' ? '' : e.letterSpacing}|${e.font}` : null; return e.comoMide; };
  /** Al acabar la carga, un hilo mide lo que no se sabía. */
  function medir() { if (!sinSaber.size) return false; try { hilos[0].w.postMessage({ medir: [...sinSaber].map(([k, l]) => [k, [...l]]) }); } catch { return false; } return true; }
  function guardar(nuevos) {
    aparcar(); for (const [k, l] of nuevos) { let m = anchos.get(k); if (!m) anchos.set(k, m = new Map()); for (const [t, v] of l) m.set(t, v); }
    try { localStorage.setItem(SITIO, JSON.stringify({ firma, propias, anchos: Object.fromEntries([...anchos].map(([k, m]) => [k, Object.fromEntries(m)])) })); } catch { /* lleno o prohibido: se mide cada vez */ }
  }

  /* --- dejarlo hecho en la página --- */
  const nativa = p => (p instanceof Degradado || p instanceof Patron ? p.nativa() : p), delicada = _ => [_.e, ..._.pila].some(e => e.recorte || e.fillStyle instanceof Patron || e.strokeStyle instanceof Patron);   // con la foto no basta para seguir dibujando
  function repetir(real, g, de = g._.inicio, a = Infinity) {
    if (g === actual) cierra(); const t = g._.tramos, m = { textos, lienzo: () => real, pintura: id => nativa(cosas[id]), imagen: (clase, id, c) => (clase === 2 ? real.canvas : clase === 1 ? copia(cosas[c]) : cosas[c]), trazado: p => new Path2D(p), pixeles: id => cosas[id], recorta: (g, camino, regla) => { if (camino) g.clip(camino); else g.clip(regla); return g; }, acaba: g => g, suelta: k => { throw new Error(`orden suelta ${k}`); } };
    for (let k = de; k < Math.min(a, t.length); k += 3) ejecutar(real, t[k], t[k + 1], t[k + 2], m);
  }
  /** Un lienzo tal como estaba cuando otro lo copió. */
  function copia(c) { if (!c.hecha) { const r = nuevo(); r.canvas.width = c.w; r.canvas.height = c.h; repetir(r, c.de, c.inicio, c.fin); c.hecha = r.canvas; } return c.hecha; }
  const poner = (real, e) => { for (const k of NUMEROS) real[k] = e[k]; for (const k of TEXTOS) real[k] = nativa(e[k]); real.setLineDash(e.rayas); real.setTransform(...e.m); };
  function derecha(f) { if (!f.vuelta) return f; const p = f.w * 4, d = f.d, t = new Uint8Array(p); for (let a = 0, z = (f.h - 1) * p; a < z; a += p, z -= p) { t.set(d.subarray(a, a + p)); d.copyWithin(a, z, z + p); d.set(t, z); } f.vuelta = false; return f; }
  function aqui(g, porque) {
    const _ = g._; if (_.real) return _.real; cuenta.aqui[porque] = (cuenta.aqui[porque] || 0) + 1;
    if (g === actual) { cierra(); actual = null; } const real = PEDIR.call(_.c, '2d', { willReadFrequently: true }), pendiente = vivas.delete(_.id) || esperando.delete(_.id);
    if (_.foto && !delicada(_)) { const f = derecha(_.foto); if (f.w && f.h) real.putImageData(new ImageData(new Uint8ClampedArray(f.d.buffer), f.w, f.h), 0, 0); for (const e of _.pila) { poner(real, e); real.save(); } poner(real, _.e); }
    else { repetir(real, g); if (pendiente && !_.fuente && !roto && !recogida) suelta(_.h, O.OLVIDA, _.id); }
    _.real = real; _.foto = null; _.pila = []; if (!_.fuente) _.tramos = null; if (pendiente) avisar(); return real;
  }

  /* --- lo que se usa para pintar --- */
  class Degradado {
    constructor(k, a) { this.k = k; this.a = a; this.paradas = []; this.id = -1; this.en = 0; this.real = null; }
    addColorStop(p, c) { p = +p; if (!(p >= 0 && p <= 1) || !valida('fillStyle', c = String(c))) return regla[this.k](...this.a).addColorStop(p, c); this.paradas.push([p, c]); this.real?.addColorStop(p, c); if (!cerrada) for (const h of hilos) if (this.en & h.marca) suelta(h, O.PARADA, this.id, p, texto(c)); }
    nativa() { if (!this.real) { this.real = regla[this.k](...this.a); for (const s of this.paradas) this.real.addColorStop(...s); } return this.real; }
    /** Su número, que vale en todos los hilos. Al de ahora se le cuenta cómo es si no lo sabía. */
    apuntada() { if (this.id < 0) this.id = cosas.push(this) - 1; if (!(this.en & H.marca)) { this.en |= H.marca; suelta(H, O.DEGRADADO, this.id, DEGRADADOS.indexOf(this.k), this.a.length, ...this.a); for (const [p, c] of this.paradas) suelta(H, O.PARADA, this.id, p, texto(c)); } return this.id; }
  }
  class Patron {
    constructor(o, modo) { this.id = cosas.push(this) - 1; this.modo = modo; this.de = marca(o); this.en = 0; this.real = null; this.cuenta(o._.h, o._.id); }
    cuenta(h, id) { this.en |= h.marca; suelta(h, O.PATRON, this.id, id, texto(this.modo)); }
    nativa() { return this.real ||= REPETIR.call(regla, copia(this.de), this.modo); }
    apuntada() { if (!(this.en & H.marca)) this.cuenta(H, traer(this.de)); return this.id; }
  }
  /** De qué lienzo se copia y hasta dónde llevaba dibujado, para poder repetirlo. */
  const marca = o => { if (o === actual) cierra(); o._.fuente = true; return { de: o, inicio: o._.inicio, fin: o._.tramos.length, w: o._.c.width, h: o._.c.height, hecha: null }; };
  const origen = c => { const g = c instanceof HTMLCanvasElement ? deLienzo.get(c) : null; return g && !g._.real && (!g._.pedida || g._.sigue) && !g._.e.suaves && !cerrada ? g : null; };

  // la regla: un lienzo de verdad donde se miden los textos y se mira si un color o una letra valen
  const regla = nuevo(); regla.canvas.width = regla.canvas.height = 1; for (const k of [...NUMEROS, ...TEXTOS]) INICIAL[k] = regla[k] ?? INICIAL[k]; const puesto = {}, vistos = Object.fromEntries(TEXTOS.map(k => [k, new Map()]));
  /** Cómo queda escrito ese valor, o null si no vale. */
  function escrito(k, v) {
    let r = vistos[k].get(v); if (r !== undefined) return r; delete puesto[k];
    const antes = regla[k]; regla[k] = v; r = regla[k]; if (r === antes) { regla[k] = antes === INICIAL[k] ? OTRO[k] : INICIAL[k]; const otro = regla[k]; regla[k] = v; if (regla[k] === otro) r = null; }
    vistos[k].set(v, r); return r;
  }
  const COLOR = /^(#([\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})|(rgb|hsl)a?\(\s*[\d.]+%?(\s*,\s*[\d.]+%?){2,3}\s*\))$/i;   // los de siempre se ven a simple vista: preguntar por cada uno cuesta
  const valida = (k, v) => ((k === 'fillStyle' || k === 'strokeStyle' || k === 'shadowColor') && COLOR.test(v)) || escrito(k, v) !== null;

  /* --- el contexto que reciben los módulos --- */
  function Grabada(c) { this._ = { id: siguiente++, c, h: paraQuien(c), real: null, e: INICIAL, mia: false, pila: [], tramos: [], inicio: 0, ultima: reloj, fuente: false, pedida: false, sigue: false, foto: null, x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9, forma: 0, trazo: 0, perdido: false, papel: INICIAL.m, envio: 0, empieza: 0 }; cuenta.lienzos++; this._.h.debe += c.width * c.height; suelta(this._.h, O.TAMANO, this._.id, c.width, c.height); }
  const G = Grabada.prototype = Object.create(PC, { constructor: { value: Grabada, writable: true, configurable: true }, canvas: { configurable: true, get() { return this._.c; } } });
  /** Si hay que hacerlo ya de verdad, da el contexto de verdad; si no, null, y lo siguiente que se apunte es de `g`. */
  function directo(g) { const _ = g._; if (_.real) return _.real; if (cerrada || _.pedida) return aqui(g, cerrada ? 'acabada la carga' : 'se repinta'); if (actual !== g || i > LLENO) cambia(g); return null; }
  const pon = (k, f) => Object.defineProperty(G, k, { value: f, writable: true, configurable: true }), cambiaE = (g, k, v) => { const _ = g._; if (!_.mia) { _.e = { ..._.e }; _.mia = true; } _.e[k] = v; if (MIDEN.has(k)) _.e.comoMide = undefined; };

  // lo que no se sabe apuntar se hace en el lienzo de verdad
  for (const k of Object.getOwnPropertyNames(PC)) {
    if (k === 'constructor' || k === 'canvas') continue; const d = Object.getOwnPropertyDescriptor(PC, k);
    if (typeof d.value === 'function') pon(k, function (...a) { return aqui(this, k)[k](...a); });
    else Object.defineProperty(G, k, { configurable: true, get() { return aqui(this, k)[k]; }, set(v) { aqui(this, k)[k] = v; } });
  }
  const { fillRect: FR, moveTo: MT, lineTo: LT, arc: AR, ellipse: EL, save: SV, restore: RS, reset: RE, resetTransform: RT, setTransform: ST, transform: TR, translate: TL, rotate: RO, scale: SC } = O;
  // de cada camino se sabe qué caja ocupa en el lienzo y si es un solo rectángulo que cae justo en los píxeles: hace falta para recortar con él
  const toca = (_, x, y) => { _.trazo++; const m = _.e.m, X = m[0] * x + m[2] * y + m[4], Y = m[1] * x + m[3] * y + m[5]; if (X < _.x0) _.x0 = X; if (X > _.x1) _.x1 = X; if (Y < _.y0) _.y0 = Y; if (Y > _.y1) _.y1 = Y; if (_.forma !== 3) _.forma = m === _.papel ? 2 : 3; };
  const rodea = (_, x, y, l) => { toca(_, x - l, y - l); toca(_, x + l, y - l); toca(_, x + l, y + l); toca(_, x - l, y + l); }, entero = v => Math.abs(v - Math.round(v)) < 1e-6;
  pon('beginPath', function () { const r = this._.real || directo(this); if (r) return r.beginPath(); n[i++] = O.beginPath; const _ = this._; _.x0 = _.y0 = 1e9; _.x1 = _.y1 = -1e9; _.forma = 0; _.trazo++; _.perdido = false; _.papel = _.e.m; _.envio = H.envio; _.empieza = i - enviado; });
  pon('closePath', function () { const r = this._.real || directo(this); if (r) return r.closePath(); n[i++] = O.closePath; });
  pon('fillRect', function (x, y, w, h) { const r = this._.real || directo(this); if (r) return r.fillRect(x, y, w, h); n[i++] = FR; n[i++] = x; n[i++] = y; n[i++] = w; n[i++] = h; });
  pon('moveTo', function (x, y) { const r = this._.real || directo(this); if (r) return r.moveTo(x, y); n[i++] = MT; n[i++] = x; n[i++] = y; toca(this._, x, y); });
  pon('lineTo', function (x, y) { const r = this._.real || directo(this); if (r) return r.lineTo(x, y); n[i++] = LT; n[i++] = x; n[i++] = y; toca(this._, x, y); });
  pon('arc', function (x, y, l, a, z, v) { const r = this._.real || directo(this); if (r) return r.arc(x, y, l, a, z, v); n[i++] = AR; n[i++] = x; n[i++] = y; n[i++] = l; n[i++] = a; n[i++] = z; n[i++] = v ? 1 : 0; rodea(this._, x, y, l); });
  pon('ellipse', function (x, y, l, k, g, a, z, v) { const r = this._.real || directo(this); if (r) return r.ellipse(x, y, l, k, g, a, z, v); n[i++] = EL; n[i++] = x; n[i++] = y; n[i++] = l; n[i++] = k; n[i++] = g; n[i++] = a; n[i++] = z; n[i++] = v ? 1 : 0; rodea(this._, x, y, Math.max(l, k)); });
  pon('rect', function (x, y, w, h) {
    const r = this._.real || directo(this); if (r) return r.rect(x, y, w, h); n[i++] = O.rect; n[i++] = x; n[i++] = y; n[i++] = w; n[i++] = h;
    const _ = this._, solo = _.forma === 0; toca(_, x, y); toca(_, x + w, y); toca(_, x + w, y + h); toca(_, x, y + h); const { m } = _.e; if (solo && ((!m[1] && !m[2]) || (!m[0] && !m[3])) && entero(_.x0) && entero(_.y0) && entero(_.x1) && entero(_.y1)) _.forma = 1;
  });
  pon('clearRect', function (x, y, w, h) { const r = this._.real || directo(this); if (r) return r.clearRect(x, y, w, h); if (this._.e.suaves) return aqui(this, 'recorte con mezcla').clearRect(x, y, w, h); n[i++] = O.clearRect; n[i++] = x; n[i++] = y; n[i++] = w; n[i++] = h; });
  const otras = { strokeRect: null, quadraticCurveTo: (_, a, b_, c, d) => { toca(_, a, b_); toca(_, c, d); }, bezierCurveTo: (_, a, b_, c, d, e, f) => { toca(_, a, b_); toca(_, c, d); toca(_, e, f); },
    arcTo: (_, a, b_, c, d, l) => { if (a === c || b_ === d) { rodea(_, a, b_, l); toca(_, c, d); } else { _.x0 = _.y0 = -1e9; _.x1 = _.y1 = 1e9; _.forma = 2; } } };   // en una esquina recta, la curva no se aleja del vértice más que su radio
  for (const [k, f] of Object.entries(otras)) { const op = O[k], c = largo(k); pon(k, function (...a) { const r = this._.real || directo(this); if (r) return r[k](...a); n[i++] = op; for (let j = 0; j < c; j++) n[i++] = a[j]; f?.(this._, ...a); }); }
  // el estado: qué hay guardado y dónde está el papel, para poder dejar el lienzo de verdad igual
  pon('save', function () { const r = directo(this); if (r) return r.save(); n[i++] = SV; const _ = this._; _.pila.push(_.e); _.mia = false; });
  pon('restore', function () { const r = directo(this); if (r) return r.restore(); const _ = this._; if (_.pila.length) { const antes = _.pila.pop(); if (_.e.suaves > antes.suaves) { for (let k = _.e.suaves; k > antes.suaves; k--) n[i++] = O.SUELTA; if (_.trazo !== _.e.trazo) _.perdido = true; } _.e = antes; _.mia = false; } n[i++] = RS; });
  pon('reset', function () { const r = directo(this) || (this._.e.suaves ? aqui(this, 'recorte con mezcla') : null); if (r) return r.reset(); n[i++] = RE; Object.assign(this._, { e: INICIAL, mia: false, pila: [] }); });
  const por = ([a, b_, c, d, e, f], [A, B, C, D, E, F]) => [a * A + c * B, b_ * A + d * B, a * C + c * D, b_ * C + d * D, a * E + c * F + e, b_ * E + d * F + f];
  const mueve = (k, op, m) => pon(k, function (...a) { const r = directo(this); if (r) return r[k](...a); const c = largo(k); n[i++] = op; for (let j = 0; j < c; j++) n[i++] = a[j]; a = a.map(Number); if (a.length >= c && a.every(sano)) cambiaE(this, 'm', por(this._.e.m, m(...a))); });
  mueve('translate', TL, (x, y) => [1, 0, 0, 1, x, y]); mueve('scale', SC, (x, y) => [x, 0, 0, y, 0, 0]); mueve('rotate', RO, t => { const c = Math.cos(t), s = Math.sin(t); return [c, s, -s, c, 0, 0]; }); mueve('transform', TR, (...m) => m.slice(0, 6));
  pon('resetTransform', function () { const r = directo(this); if (r) return r.resetTransform(); n[i++] = RT; cambiaE(this, 'm', INICIAL.m); });
  pon('setTransform', function (...a) {
    const r = directo(this); if (r) return r.setTransform(...a);
    if (!a.length) a = INICIAL.m; else if (a[0] && typeof a[0] === 'object') { const o = a[0]; a = [o.a ?? o.m11 ?? 1, o.b ?? o.m12 ?? 0, o.c ?? o.m21 ?? 0, o.d ?? o.m22 ?? 1, o.e ?? o.m41 ?? 0, o.f ?? o.m42 ?? 0]; }
    a = a.slice(0, 6).map(Number); if (a.length < 6 || !a.every(sano)) return; n[i++] = ST; for (const v of a) n[i++] = v; cambiaE(this, 'm', a);
  });
  // un camino hecho aparte solo se puede mandar si nació de un texto y nadie lo ha tocado
  for (const [k, clase] of [['fill', 0], ['stroke', 1]]) pon(k, function (p, q) {
    const r = this._.real || directo(this); if (r) return arguments.length ? r[k](...arguments) : r[k]();
    if ((p === undefined || typeof p === 'string') && this._.perdido) return aqui(this, 'camino de dentro de un recorte')[k](...arguments);
    if (p === undefined) return void (n[i++] = O[k]); if (typeof p === 'string' && !clase) { n[i++] = O.REGLA; n[i++] = texto(p); return; }
    const t = q === undefined ? caminos.get(p) : undefined; if (t === undefined) return aqui(this, 'camino')[k](...arguments); n[i++] = O.TRAZADO; n[i++] = clase; n[i++] = texto(t);
  });
  // Recortar. En un hilo el navegador recorta a golpe de píxel, y en la página con el borde suavizado. Si no es un rectángulo que cae justo, el hilo
  // tiene que imitar ese borde (pintor.js), y para no hacerlo en todo el lienzo se le dice en qué caja está el camino.
  pon('clip', function (p, q) {
    const r = this._.real || directo(this); if (r) return arguments.length ? r.clip(...arguments) : r.clip(); const _ = this._, { width: w, height: h } = _.c; let clase = 0, t = 0, x0 = 0, y0 = 0, x1 = w, y1 = h;
    if (p && typeof p === 'object') { const d = q === undefined ? caminos.get(p) : undefined; if (d === undefined) return aqui(this, 'camino').clip(...arguments); clase = 2; t = texto(d); }
    else { if (p !== undefined) { clase = 1; t = texto(p); } x0 = Math.max(0, Math.floor(_.x0) - 1); y0 = Math.max(0, Math.floor(_.y0) - 1); x1 = Math.min(w, Math.ceil(_.x1) + 1); y1 = Math.min(h, Math.ceil(_.y1) + 1); }
    if (!_.e.recorte) cambiaE(this, 'recorte', true); if (clase !== 2 && (_.forma < 2 || x1 <= x0 || y1 <= y0)) return void (n[i++] = O.clip);
    if (_.perdido || (clase !== 2 && (_.forma === 3 || _.envio !== H.envio)) || _.e.globalCompositeOperation !== 'source-over') return aqui(this, 'recorte con mezcla').clip(...arguments);
    n[i++] = O.RECORTE; n[i++] = clase; n[i++] = t; n[i++] = x0; n[i++] = y0; n[i++] = x1 - x0; n[i++] = y1 - y0; n[i++] = clase === 2 ? 0 : _.empieza; cambiaE(this, 'suaves', _.e.suaves + 1); cambiaE(this, 'trazo', _.trazo);
    // dentro se pinta en otro lienzo, que empieza de cero: se le da el estado que había
    const { e } = _; n[i++] = ST; for (const v of e.m) n[i++] = v;
    for (const k of NUMEROS) if (e[k] !== INICIAL[k]) { n[i++] = O[k]; n[i++] = +e[k]; } for (const k of TEXTOS) if (e[k] !== INICIAL[k]) { if (typeof e[k] === 'string') { n[i++] = O[k]; n[i++] = texto(e[k]); } else { n[i++] = O.PINTURA; n[i++] = k === 'strokeStyle' ? 1 : 0; n[i++] = e[k].id; } }
    if (e.rayas.length) { n[i++] = O.RAYAS; n[i++] = e.rayas.length; for (const v of e.rayas) n[i++] = v; }
  });
  pon('roundRect', function (x, y, w, h, a = 0) {
    const r = directo(this); if (r) return r.roundRect(x, y, w, h, a); const l = [].concat(a); if (!l.length || l.length > 4 || !l.every(v => typeof v === 'number')) return aqui(this, 'roundRect').roundRect(x, y, w, h, a);
    n[i++] = O.REDONDO; n[i++] = x; n[i++] = y; n[i++] = w; n[i++] = h; n[i++] = l.length; for (const v of l) n[i++] = v; const _ = this._; toca(_, x, y); toca(_, x + w, y); toca(_, x + w, y + h); toca(_, x, y + h);
  });
  pon('setLineDash', function (l) {
    const r = directo(this); if (r) return r.setLineDash(l); const a = Array.from(l, Number); if (!a.every(v => v >= 0 && sano(v))) return; if (a.length > 40) return aqui(this, 'rayas').setLineDash(l);
    n[i++] = O.RAYAS; n[i++] = a.length; for (const v of a) n[i++] = v; cambiaE(this, 'rayas', a.length % 2 ? [...a, ...a] : a);
  });
  pon('getLineDash', function () { return this._.real ? this._.real.getLineDash() : [...this._.e.rayas]; });
  for (const k of ['fillText', 'strokeText']) { const clase = k === 'fillText' ? 0 : 1; pon(k, function (t, x, y, a) { const r = this._.real || directo(this); if (r) return a === undefined ? r[k](t, x, y) : r[k](t, x, y, a); t = String(t); conLetra(this._.e.font, t); n[i++] = O.TEXTO; n[i++] = clase; n[i++] = texto(t); n[i++] = x; n[i++] = y; n[i++] = a === undefined ? NaN : a; }); }
  const mide = (e, t) => { for (const k of MIDE) if (puesto[k] !== e[k]) regla[k] = puesto[k] = e[k]; return regla.measureText(t); };
  /** Un ancho que ya se sabía. Lo demás, que casi nadie lo mira, se mide si lo piden. */
  class Medida { constructor(ancho, e, t) { this.width = ancho; this._e = e; this._t = t; } }
  for (const k of Object.getOwnPropertyNames(TextMetrics.prototype)) if (k !== 'width' && k !== 'constructor') { const f = Object.getOwnPropertyDescriptor(TextMetrics.prototype, k).value; Object.defineProperty(Medida.prototype, k, typeof f === 'function' ? { value(...a) { return (this._m ||= mide(this._e, this._t))[k](...a); } } : { get() { return (this._m ||= mide(this._e, this._t))[k]; } }); }
  pon('measureText', function (t) {
    const { real, e } = this._; if (real) return real.measureText(t); t = String(t); const k = comoMide(e); if (k === null) return mide(e, t);
    const v = anchos.get(k)?.get(t); if (v !== undefined) return new Medida(v, e, t);
    let l = sinSaber.get(k); if (!l) sinSaber.set(k, l = new Set()); l.add(t); return mide(e, t);
  });
  for (const k of DEGRADADOS) pon(k, function (...a) { const r = this._.real; if (r) return r[k](...a); a = a.map(Number); return a.length < [4, 6, 3][DEGRADADOS.indexOf(k)] || !a.every(sano) || (k === DEGRADADOS[1] && (a[2] < 0 || a[5] < 0)) ? regla[k](...a) : new Degradado(k, a); });
  pon('createPattern', function (c, modo) { const o = this._.real ? null : origen(c); return o ? new Patron(o, modo || 'repeat') : REPETIR.call(this._.real || regla, normal(c, 'patrón'), modo); });
  pon('drawImage', function (c, ...a) {
    const r = directo(this); if (r) return r.drawImage(c, ...a); const o = origen(c); let clase = 0, id = 0, k = 0;
    if (![2, 4, 8].includes(a.length)) return regla.drawImage(c, ...a); if (o === this) clase = 2;
    else if (o) { if (o._.h !== H && vacio(this)) muda(this, o._.h); const m = marca(o); clase = 1; id = o._.id; k = cosas.push(m) - 1; if (o._.h !== this._.h) { usa(this._.h); id = traer(m); } directo(this); }
    else if (c instanceof ImageBitmap && c.width) { id = k = cosas.push(c) - 1; H.nuevas.push([id, c]); if (!prestadas.has(c)) prestadas.set(c, false); } else return aqui(this, `copia de ${c?.constructor?.name}`).drawImage(c, ...a);
    n[i++] = O.IMAGEN; n[i++] = clase; n[i++] = id; n[i++] = k; n[i++] = a.length; for (const v of a) n[i++] = v;
  });
  pon('createImageData', (w, h) => (typeof w === 'object' ? new ImageData(w.width, w.height) : new ImageData(Math.max(1, Math.abs(w) | 0), Math.max(1, Math.abs(h) | 0))));
  pon('putImageData', function (d, x, y, ...z) { const r = directo(this) || (this._.e.suaves ? aqui(this, 'recorte con mezcla') : null); if (r) return r.putImageData(d, x, y, ...z); const c = new ImageData(new Uint8ClampedArray(d.data), d.width, d.height), id = cosas.push(c) - 1; H.nuevas.push([id, c]); n[i++] = O.PIXELES; n[i++] = id; n[i++] = x; n[i++] = y; n[i++] = z.length; for (let j = 0; j < 4; j++) n[i++] = z[j] ?? 0; });
  pon('getContextAttributes', function () { return this._.real ? this._.real.getContextAttributes() : regla.getContextAttributes(); }); pon('isContextLost', () => false);
  for (const k of NUMEROS) { const op = O[k], vale = VALE[k], logico = k === 'imageSmoothingEnabled'; Object.defineProperty(G, k, { configurable: true, get() { const _ = this._; return _.real ? _.real[k] : _.e[k]; }, set(v) { const r = this._.real || directo(this); if (r) { r[k] = v; return; } v = logico ? !!v : +v; if ((!logico && (!sano(v) || (vale && !vale(v)))) || this._.e[k] === v) return; cambiaE(this, k, v); n[i++] = op; n[i++] = v; } }); }
  for (const k of TEXTOS) { const op = O[k], trazo = k === 'strokeStyle' ? 1 : 0, pintura = trazo || k === 'fillStyle'; Object.defineProperty(G, k, { configurable: true,
    get() { const _ = this._; if (_.real) return _.real[k]; const v = _.e[k]; return typeof v === 'string' ? escrito(k, v) : v; },
    set(v) {
      const r = this._.real || directo(this); if (r) { r[k] = nativa(v); return; } if (this._.e[k] === v) return;
      if (pintura && v && typeof v === 'object') { if (!(v instanceof Degradado || v instanceof Patron)) { aqui(this, 'pintura de fuera')[k] = v; return; } const id = v.apuntada(); directo(this); n[i++] = O.PINTURA; n[i++] = trazo; n[i++] = id; }
      else { v = String(v); if (!valida(k, v)) return; if (k === 'globalCompositeOperation' && v !== 'source-over' && this._.e.suaves) { aqui(this, 'recorte con mezcla')[k] = v; return; } n[i++] = op; n[i++] = texto(v); } cambiaE(this, k, v);
    } }); }

  /* --- los caminos hechos aparte, con el texto del que nacieron --- */
  const caminos = new WeakMap(), P2 = globalThis.Path2D;
  globalThis.Path2D = class Path2D extends P2 { constructor(d) { if (d === undefined) super(); else super(d); const t = typeof d === 'string' ? d : d ? caminos.get(d) : ''; if (t !== undefined) caminos.set(this, t); } };
  for (const k of Object.getOwnPropertyNames(P2.prototype)) if (k !== 'constructor') { const f = P2.prototype[k]; Object.defineProperty(globalThis.Path2D.prototype, k, { configurable: true, writable: true, value(...a) { caminos.delete(this); return f.apply(this, a); } }); }

  /* --- por dónde se les puede pedir el dibujo --- */
  const normal = (c, porque) => { const g = c instanceof HTMLCanvasElement ? deLienzo.get(c) : null; if (g && !g._.real) aqui(g, porque); return c; };
  for (const P of [PC, OffscreenCanvasRenderingContext2D.prototype]) for (const k of ['drawImage', 'createPattern']) { const f = P[k]; P[k] = function (c, ...a) { return f.call(this, normal(c, 'copiado'), ...a); }; }
  for (const k of ['toDataURL', 'toBlob', 'captureStream', 'transferControlToOffscreen']) { const f = PL[k]; if (f) PL[k] = function (...a) { normal(this, k); return f.apply(this, a); }; }
  // una imagen que se ha copiado en un dibujo apuntado no se cierra hasta el final: el hilo aún no la ha visto
  const prestadas = new Map(), CERRAR = ImageBitmap.prototype.close; ImageBitmap.prototype.close = function () { if (prestadas.has(this)) prestadas.set(this, true); else CERRAR.call(this); };
  const foto = globalThis.createImageBitmap; globalThis.createImageBitmap = (c, ...a) => foto(normal(c, 'createImageBitmap'), ...a);
  new MutationObserver(l => { for (const { addedNodes } of l) for (const x of addedNodes) if (x.nodeType === 1) { normal(x, 'entra en la página'); for (const c of x.getElementsByTagName('canvas')) normal(c, 'entra en la página'); } }).observe(document, { childList: true, subtree: true });
  // al subirlos a la tarjeta van los píxeles del hilo, que ya están como los quiere: la página solo los copia
  for (const P of [globalThis.WebGL2RenderingContext?.prototype, globalThis.WebGLRenderingContext?.prototype]) for (const k of ['texSubImage2D', 'texImage2D', 'texSubImage3D', 'texImage3D']) {
    const f = P?.[k]; if (f) P[k] = function (...a) {
      const c = a[a.length - 1], g = c instanceof HTMLCanvasElement ? deLienzo.get(c) : null; if (!g || g._.real) return f.apply(this, a); const { foto: o } = g._;
      if (!o || k !== 'texSubImage2D' || a.length !== 7 || a[4] !== this.RGBA || a[5] !== this.UNSIGNED_BYTE) { aqui(g, o ? 'formato' : g._.pedida ? 'aún no ha llegado' : 'se sube sin acabar'); return f.apply(this, a); }
      const F = this.UNPACK_FLIP_Y_WEBGL, da = this.getParameter(F); if (o.vuelta) this.pixelStorei(F, !da); f.call(this, a[0], a[1], a[2], a[3], o.w, o.h, a[4], a[5], o.d); if (o.vuelta) this.pixelStorei(F, da);
    };
  }

  /** Se acabó de apuntar: se pide lo que quede. Lo que se dibuje después lo pinta la página. */
  function cerrar() { if (cerrada) return; reloj = performance.now(); for (const g of [...vivas.values()]) if (g._.c.isConnected) aqui(g, 'está en la página'); else pide(g); enviarTodo(); actual = null; cerrada = true; avisar(); }
  addEventListener('malkevnia:start', cerrar, { once: true });
  return {
    /** El contexto 2D de ese lienzo, si es de los que se apuntan. `opciones`: si quien lo pide ha dicho cómo lo quiere, es que no. */
    contexto(c, opciones) { const g = deLienzo.get(c); if (g || cerrada || opciones || c.isConnected) return g || null; const x = new Grabada(c); deLienzo.set(c, x); return x; },
    /** Se le ha dado otro tamaño: queda en blanco y como recién hecho. */
    medido(c) { const g = deLienzo.get(c); if (!g || g._.real) return; const _ = g._; if (cerrada || _.pedida) { vivas.delete(_.id); esperando.delete(_.id); _.real = PEDIR.call(c, '2d', { willReadFrequently: true }); _.foto = _.tramos = null; avisar(); return; } if (g === actual) { cierra(); actual = null; } _.e = INICIAL; _.mia = false; _.pila = []; if (_.fuente) _.inicio = _.tramos.length; else _.tramos = []; suelta(_.h, O.TAMANO, _.id, c.width, c.height); },
    /** Cierra y se cumple cuando han vuelto todos. */
    acabar() { cerrar(); return new Promise(r => { oyentes.push(r); avisar(); }); },
    cuenta, get pendientes() { return vivas.size + esperando.size; }, get activa() { return !cerrada; }, lienzo: c => deLienzo.get(c)?._ ?? null,
  };
}

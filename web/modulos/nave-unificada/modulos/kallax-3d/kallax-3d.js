//# allFunctionsCalledOnLoad
// Kallax 3D · módulo autónomo para La Malkevnia · v1.1
// Las dos Kallax 5×5 de Malkev con las piezas reales del inventario. Las cajas se cogen,
// vuelan hacia la cámara enseñando una portada y abren su ficha.
//
//   import { init } from './kallax-3d.js';
//   const k = init(scene, { camera, domElement });   // dentro de otra escena
//   const k = init(document.getElementById('app'));  // demo autónoma
//   ...cada frame: k.update(dt)   ·   al salir: k.dispose()
//
// Requiere que 'three' resuelva a three@0.160.x (import map). No usa addons.
// Rendimiento: el mueble, las cajas en reposo y los pósits van agrupados en pocas mallas;
// solo las cajas que se mueven (apuntadas, filtradas, cogidas) pasan a ser mallas sueltas.

import * as THREE from 'three';
import DEFAULT_DATA from './kallax-data.js';

export const VERSION = '1.1.0';

// ───────────────────────────── medidas reales (metros)
const KW = 1.82, KH = 1.82, KD = 0.39;      // Kallax 5×5 (IKEA): 182 × 182 × 39 cm
const T = 0.038, TI = 0.016;                 // tablero exterior / divisiones interiores
const CELL = (KW - 2 * T - 4 * TI) / 5;      // ≈ 0.336, hueco interior de cada cubo
const GAP = 0.05;                            // separación entre las dos Kallax
const FRONT = KD / 2;

const QUALITY = {
  alta: { pageW: 2048, pageH: 4096, sw: 384, sh: 64, cover: 512 },
  baja: { pageW: 2048, pageH: 2048, sw: 240, sh: 44, cover: 384 },
};

// ───────────────────────────── utilidades
// pegatina de color: el mismo color en el lomo y en la ficha (por el primer número)
const DOT_COLORS = { 1: '#c9b8ff', 2: '#ff7aa8', 3: '#3fd6ff', 4: '#7dff8a', 5: '#ffd23f', 6: '#ffb347' };
const dotColor = (d) => DOT_COLORS[parseInt(d, 10)] || '#ffd23f';
const hash = (s) => { let h = 2166136261 >>> 0; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return h; };
const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const ord = (n, f) => `${n}${f ? 'ª' : 'º'}`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
// suelta la página un instante; con setTimeout encadenado se esperan 4 ms cada vez
const respiro = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
const lowEnd = () => { try { return matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820; } catch { return false; } };
const prefersReducedMotion = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

// ───────────────────────────── colores de caja
const KNOWN = [
  [/^azul$/i, '#1f6fb8'], [/twilight imperium/i, '#15121d'], [/gloomhaven/i, '#6a3b22'], [/^root/i, '#d9c08a'],
  [/scythe/i, '#7d6236'], [/spirit island/i, '#2e6a4f'], [/ark nova/i, '#2a6e8c'], [/nemesis/i, '#22252e'],
  [/^dune/i, '#c47a2c'], [/wingspan/i, '#9cc2d6'], [/splendor/i, '#cdb98f'], [/sagrada/i, '#3a2a6a'],
  [/cthulhu/i, '#17271f'], [/vampiro|mascarada|gehena|linajes|malkavian|requiem|réquiem/i, '#5a0d14'],
  [/mago/i, '#33266a'], [/hombre lobo|apocalipsis/i, '#3d4a2a'], [/degenesis/i, '#b3a582'], [/d&d|strahd/i, '#7a1c1c'],
  [/anima|gaïa|exxet/i, '#2c3e6b'], [/battlestar/i, '#2a2e36'], [/batman/i, '#1c1f2a'], [/star wars/i, '#141414'],
  [/catan/i, '#c0392b'], [/harry potter/i, '#6b1d1d'], [/dead of winter/i, '#6f8291'], [/ubongo/i, '#e2a32a'],
  [/virus/i, '#3aa04a'], [/tabú/i, '#e3a21a'], [/jenga/i, '#6b3fa0'], [/guerra del anillo/i, '#3b2a1c'],
  [/spartacus/i, '#8c1e1e'], [/battletech/i, '#3a3f2a'], [/street fighter/i, '#d8a21c'], [/totoro/i, '#5f8f4e'],
  [/onitama/i, '#c9b48a'], [/santorini/i, '#2f8fc9'], [/gipf|tzaar|zèrtz|dvonn|pünct|yinsh|lyngk|matrx|tamsk/i, '#d9d4c6'],
  [/7 wonders/i, '#c8a35a'], [/secret hitler/i, '#c7652a'], [/subbuteo/i, '#1c3f8a'], [/fanhunter|fanpiro/i, '#d0402a'],
  [/eclipse phase/i, '#1b2b33'], [/alien/i, '#1d2622'], [/mundodisco/i, '#2b4c8a'], [/aquelarre/i, '#5c3a1e'],
  [/de profundis/i, '#203328'], [/oceans/i, '#1a5b8a'], [/underwater/i, '#1f6e7a'], [/on mars/i, '#b2482a'],
  [/seti/i, '#151a3a'], [/bios/i, '#4a6b3a'], [/high frontier/i, '#1e2440'], [/oath/i, '#3e4a6a'],
  [/too many bones/i, '#6a2a2a'], [/potion/i, '#5a3a8a'], [/el dorado/i, '#d9a040'], [/canvas/i, '#ece3d2'],
  [/decrypto/i, '#1d2c3a'], [/wavelength/i, '#2c3e8a'], [/dropmix/i, '#e04a8a'], [/mr\. jack/i, '#3a2a22'],
  [/sonar/i, '#1f4f7a'], [/ciudadelas/i, '#6a2a5a'], [/regicide/i, '#2a2a2a'], [/parade/i, '#e8d9b8'],
  [/rick y morty/i, '#141018'],
];
// Las palabras de color solo cuentan en piezas sin título que se describen por su aspecto.
const LOOKS = /caja|libro|cajita|mazo|suplementos|lomo|primigenio/i;
const WORDS = [
  [/lomo verde/i, '#2f6a3d'], [/madera/i, '#8a5a33'], [/cartón/i, '#b48a5a'], [/metal oxidado/i, '#7a4a2c'],
  [/azul brillante/i, '#2a8cff'], [/azul marino/i, '#1d2a55'], [/azul oscuro/i, '#1f2b5e'], [/rayas pastel/i, '#f2c6a0'],
  [/calavera mexicana/i, '#2d5fa8'], [/libro antiguo/i, '#c9b07a'], [/negra y dorada/i, '#17130c'],
  [/roj[ao]s?/i, '#b8323a'], [/azul/i, '#2f5fb3'], [/amarill[ao]/i, '#e0b12a'], [/negr[ao]|oscur[ao]/i, '#1b1a22'],
  [/morad[ao]/i, '#5b2d8a'], [/blanc[ao]/i, '#e6e2ec'], [/verde/i, '#2f7a4d'], [/gris/i, '#6d6d78'], [/precintad/i, '#cfcad6'],
];
function boxColor(name) {
  if (LOOKS.test(name)) for (const [re, c] of WORDS) if (re.test(name)) return new THREE.Color(c);
  for (const [re, c] of KNOWN) if (re.test(name)) return new THREE.Color(c);
  const r = rng(hash(name));
  return new THREE.Color().setHSL(r(), .28 + r() * .35, .22 + r() * .32);
}

// ───────────────────────────── tamaños
const BIG = /guerra del anillo \(2|rebellion|twilight imperium \(|gloomhaven|^nemesis$|^nemesis: (lockdown|represalia)$|^cthulhu wars$|batman: gotham city chronicles$|^spirit island$|^ark nova$|^root$|^scythe$|^battlestar galactica$|^vampiro: chapters$|spartacus|^dead of winter$|high frontier|^on mars$|^underwater cities$|^oath$|^seti$|glorantha|song of ice|dune \(gale|street fighter|stationfall|twilight struggle|sekigahara|battletech|subbuteo|automaton|canvas|metal gear|dropmix|insectos guerreros|cartón grande|nemesis: terrain|scythe \(|monkey palace/i;
const SMALL = /pocket|duel|mindbug|regicide|parade|two rooms|lovecraft letter|secret hitler|mascarade|bang|hombre lobo: (art|edi)|human punishment|virus|^set$|^tak|onitama|taco|decrypto|sospechosos|fun facts|dobble|geistesblitz|brain games|strike|klüster|cocoslocos|tuki|magic mandala|ice game|burger|kling|nictofobia|cajita|mazo|pequeña|^onus!$|^qe$|tabú|fog of love|kelp|cold case|rayas pastel|calavera|libro antiguo|caja amarilla$|devir|caja roja \(|azul brillante|sound box|imagine|macedonia|tragedy|not alone|cryptid|caja azul de pie|hormigas|magic maze|escuela de ping|garabatos|windward|snitch|mr\. jack|alice|bucle|cajitas|morada de pie|that time|double 12|gipf|tzaar|zèrtz|dvonn|pünct|yinsh|lyngk|matrx|tamsk|reversi|help arrives|scope|tail feathers \(|caja negra fina|primigenio|kurosuke|madera \(encima/i;
const THIN = /fina|fino|finos|pantalla|legión|suplementos|map$|mapas|mazo/i;
const LONG = /alargada|onus!|scope|sekigahara|help arrives|twilight struggle/i;
const BOOKISH = /historias no contadas/i;   // libros sueltos fuera de la balda de rol

function dimsFor(item, orient, inBooks) {
  const n = item.name, r = rng(hash(n + orient));
  const size = BIG.test(n) ? 'big' : SMALL.test(n) ? 'small' : 'mid';
  if (orient === 'book') {
    const w = /suplementos|pantalla|legión|barcelofia|fanpiro|fino/i.test(n) ? .01 + r() * .006 : /d&d|anima|degenesis: (atlas|punk)|mundo de tinieblas|20º|eclipse|savage worlds: libro|llamada|runequest|alien|dominus|arcana|gaïa|strahd|monstruos/i.test(n) ? .03 + r() * .012 : .019 + r() * .012;
    return { w, h: .262 + r() * .04, d: .2 + r() * .03 };
  }
  if (orient === 'stand') {
    if (/gipf|tzaar|zèrtz|dvonn|pünct|yinsh|lyngk|matrx/i.test(n)) return { w: .052, h: .21, d: .21 };
    if (inBooks) return dimsFor(item, 'book');
    const s = size === 'big' ? { w: .1, h: .3, d: .3 } : size === 'small' ? { w: .05, h: .2, d: .19 } : { w: .07, h: .28, d: .28 };
    return { w: s.w * (.9 + r() * .2), h: s.h, d: s.d };
  }
  if (orient === 'front') {
    if (/gloomhaven/i.test(n)) return { w: .31, h: .31, d: .19 };
    return size === 'small' ? { w: .13, h: .18, d: .05 } : { w: .27, h: .27, d: .07 };
  }
  // tumbada
  if ((inBooks && !/caja/i.test(n)) || BOOKISH.test(n)) return { w: .21 + r() * .03, h: .024 + r() * .016, d: .27 + r() * .02 };
  let w, d, h;
  if (size === 'big') { w = .3 + r() * .02; d = .29 + r() * .02; h = .09 + r() * .03; }
  else if (size === 'small') { w = .14 + r() * .07; d = .12 + r() * .07; h = .035 + r() * .025; }
  else { w = .26 + r() * .04; d = .25 + r() * .04; h = .06 + r() * .025; }
  if (LONG.test(n)) { w = .31; d = .16 + r() * .04; }
  if (THIN.test(n)) h *= .45;
  return { w, h, d };
}

// ───────────────────────────── atlas de lomos
// Cada página es un canvas con una rejilla de lomos y una franja blanca a la derecha:
// las caras lisas de las cajas muestrean esa franja y toman el color del vértice.
class Atlas {
  constructor(q) { this.q = q; this.pages = []; this.cola = []; }
  _page() {
    const { pageW: W, pageH: H, sw, sh } = this.q;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const cols = Math.floor(W / sw), rows = Math.floor(H / sh);
    g.fillStyle = '#ffffff'; g.fillRect(cols * sw, 0, W - cols * sw, H); g.fillRect(0, rows * sh, W, H - rows * sh);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    tex.version = 0;   // sin pintar: que nadie la suba en blanco
    const mat = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: .62, metalness: .04 });
    const p = { c, g, tex, mat, n: 0, cols, cap: cols * rows, wu: (cols * sw + (W - cols * sw) / 2) / W, wv: .5 };
    this.pages.push(p); return p;
  }
  add(item, color, reserve) {
    let p = this.pages[this.pages.length - 1];
    if (!p || p.n >= p.cap) p = this._page();
    const { pageW: W, pageH: H, sw, sh } = this.q, i = p.n++;
    const x = (i % p.cols) * sw, y = Math.floor(i / p.cols) * sh;
    this.cola.push(() => drawSpine(p.g, x, y, sw, sh, item, color, reserve));
    return { page: p, u0: (x + 3) / W, u1: (x + sw - 3) / W, vT: 1 - (y + 2) / H, vB: 1 - (y + sh - 2) / H, wu: p.wu, wv: p.wv };
  }
  // Los lomos se pintan con el mueble ya montado y soltando la página cada pocos milisegundos: 290 de un tirón la paraban en plena carga.
  async pintar() {
    let t = performance.now();
    for (const lomo of this.cola) {
      if (performance.now() - t > 8) { await respiro(); t = performance.now(); }
      if (!this.pages.length) return;
      lomo();
    }
    this.cola = []; for (const p of this.pages) { p.tex.needsUpdate = true; globalThis.MALKEVNIA_FIJA?.(p.tex); }
  }
  dispose() { for (const p of this.pages) { p.tex.dispose(); p.mat.dispose(); } this.pages = []; }
}

const lum = (c) => .2126 * c.r + .7152 * c.g + .0722 * c.b;   // c en lineal
const FONT = '"Exo 2", "Segoe UI", system-ui, -apple-system, Roboto, sans-serif';
// reserve: { side: 'left' | 'right', frac } deja libre la zona donde va pegado el pósit
function drawSpine(g, x, y, w, h, item, color, reserve) {
  const k = h / 48, r = rng(hash(item.name));
  const resL = reserve?.side === 'left' ? reserve.frac * w : 0, resR = reserve?.side === 'right' ? reserve.frac * w : 0;
  const light = lum(color) > .2;   // ≈ 0.48 en sRGB
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = '#' + color.getHexString(); g.fillRect(x, y, w, h);
  const grad = g.createLinearGradient(x, y, x, y + h);
  grad.addColorStop(0, 'rgba(255,255,255,.10)'); grad.addColorStop(.5, 'rgba(255,255,255,0)'); grad.addColorStop(1, 'rgba(0,0,0,.22)');
  g.fillStyle = grad; g.fillRect(x, y, w, h);
  const style = Math.floor(r() * 4);
  const accent = new THREE.Color().setHSL((color.getHSL({}).h + .45 + r() * .2) % 1, .55, light ? .3 : .68);
  g.fillStyle = '#' + accent.getHexString();
  const band = 26 * k;
  if (style === 0) { g.fillRect(x, y + 3 * k, w, 2 * k); g.fillRect(x, y + h - 5 * k, w, 2 * k); }
  else if (style === 1) g.fillRect(x, y, band, h);
  else if (style === 2) g.fillRect(x + w - band - 6 * k, y, band, h);
  else { g.globalAlpha = .35; for (let i = 0; i * 40 * k < w; i++) g.fillRect(x + 6 * k + i * 40 * k, y, 14 * k, h); g.globalAlpha = 1; }
  // título
  let t = item.name;
  g.fillStyle = light ? '#17121f' : '#f4efff';
  g.textBaseline = 'middle'; g.textAlign = 'center';
  const maxW = w - (style === 1 || style === 2 ? band + 22 * k : 22 * k) - (item.dot ? 28 * k : 0) - resL - resR;
  let fs = Math.round(22 * k);
  const font = (s) => `600 ${s}px ${FONT}`;
  g.font = font(fs);
  while (g.measureText(t).width > maxW && fs > 11 * k) { fs--; g.font = font(fs); }
  if (g.measureText(t).width > maxW) { while (g.measureText(t + '…').width > maxW && t.length > 3) t = t.slice(0, -1); t += '…'; }
  const cx = x + w / 2 + (style === 1 ? band / 2 : style === 2 ? -band / 2 : 0) - (item.dot ? 14 * k : 0) + (resL - resR) / 2;
  g.fillText(t, cx, y + h / 2 + k);
  // pegatina de color
  if (item.dot) {
    const dx = x + w - 17 * k - resR, dy = y + h / 2;
    g.fillStyle = dotColor(item.dot);
    g.beginPath(); g.arc(dx, dy, 11 * k, 0, 7); g.fill();
    g.fillStyle = '#1b1426'; g.font = font(Math.round((item.dot.length > 2 ? 9 : 13) * k)); g.fillText(item.dot, dx, dy + k);
  }
  g.restore();
}

function wrap(g, text, maxW) {
  const words = text.split(' '), lines = []; let cur = '';
  for (const wd of words) { const t = cur ? cur + ' ' + wd : wd; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = wd; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}
function coverTexture(rec, aspect, size) {
  const color = rec.color;
  const W = size, H = clamp(Math.round(size / aspect), 96, size * 2);
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
  const s = Math.min(W, H) / 512, r = rng(hash(rec.name + 'cover'));
  const hsl = color.getHSL({});
  const g1 = g.createLinearGradient(0, 0, W, H);
  g1.addColorStop(0, '#' + color.clone().offsetHSL(0, 0, .12).getHexString());
  g1.addColorStop(1, '#' + color.clone().offsetHSL(.04, 0, -.12).getHexString());
  g.fillStyle = g1; g.fillRect(0, 0, W, H);
  const acc = new THREE.Color().setHSL((hsl.h + .5) % 1, .6, lum(color) > .2 ? .3 : .7);
  g.strokeStyle = g.fillStyle = '#' + acc.getHexString();
  const motif = Math.floor(r() * 5), M = Math.max(W, H);
  g.globalAlpha = .28;
  if (motif === 0) for (let i = 0; i < 9; i++) { g.lineWidth = (2 + r() * 6) * s; g.beginPath(); g.arc(W * r(), H * r(), (30 + r() * 180) * s, 0, 7); g.stroke(); }
  else if (motif === 1) for (let i = 0; i < 14; i++) { g.save(); g.translate(W / 2, H / 2); g.rotate(i / 14 * Math.PI * 2); g.fillRect(0, -6 * s, M, 12 * s); g.restore(); }
  else if (motif === 2) { for (let i = 0; i < 160; i++) { g.beginPath(); g.arc(W * r(), H * r(), r() * 2.4 * s + .5, 0, 7); g.fill(); } g.globalAlpha = .5; g.beginPath(); g.arc(W * .7, H * .32, Math.min(W, H) * .2, 0, 7); g.fill(); }
  else if (motif === 3) { const z = 46 * s; for (let yy = 0, row = 0; yy < H + z; yy += z * .86, row++) for (let xx = 0; xx < W + z; xx += z) { g.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; g.lineTo(xx + (row % 2 ? z / 2 : 0) + Math.cos(a) * z * .5, yy + Math.sin(a) * z * .5); } g.closePath(); g.lineWidth = 2 * s; g.stroke(); } }
  else { for (let i = 0; i < 7; i++) { g.lineWidth = (10 + r() * 30) * s; g.beginPath(); g.moveTo(-20, H * r()); g.bezierCurveTo(W * .3, H * r(), W * .7, H * r(), W + 20, H * r()); g.stroke(); } }
  g.globalAlpha = 1;
  g.lineWidth = 6 * s; g.strokeStyle = 'rgba(255,255,255,.18)'; g.strokeRect(14 * s, 14 * s, W - 28 * s, H - 28 * s);
  // título: se reduce hasta que cabe en la mitad de la portada
  const [main, ...rest] = rec.name.split(':'); const sub = rest.join(':').trim();
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  let fsz = Math.round(Math.min(W, H) * (main.length > 18 ? .09 : .115)), lines;
  const fit = () => { g.font = `700 ${fsz}px ${FONT}`; lines = wrap(g, main.trim(), W * .86); };
  fit(); while ((lines.length > 4 || lines.length * fsz * 1.08 > H * .5) && fsz > 12) { fsz -= 2; fit(); }
  const sfs = Math.max(11, Math.round(fsz * .5));
  g.font = `500 ${sfs}px ${FONT}`; const subLines = sub ? wrap(g, sub, W * .8).slice(0, 3) : [];
  const blockH = lines.length * fsz * 1.08 + subLines.length * sfs * 1.25 + (sub ? sfs * .4 : 0);
  let yy = H * .46 - blockH / 2 + fsz;
  g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 12 * s;
  g.fillStyle = lum(color) > .2 ? '#16111e' : '#fbf8ff';
  g.font = `700 ${fsz}px ${FONT}`; for (const l of lines) { g.fillText(l, W / 2, yy); yy += fsz * 1.08; }
  if (subLines.length) { yy += sfs * .4 - fsz * .08; g.font = `500 ${sfs}px ${FONT}`; for (const l of subLines) { g.fillText(l, W / 2, yy); yy += sfs * 1.25; } }
  g.shadowBlur = 0;
  g.font = `500 ${Math.max(10, Math.round(15 * s))}px ui-monospace, Consolas, monospace`; g.globalAlpha = .7;
  g.fillText('CARGA DE LA MALKEVNIA · ' + rec.id, W / 2, H - 28 * s);
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  return tex;
}

// Caja con lomo del atlas, caras lisas por color de vértice y un sombreado de fondo
// (más oscuro hacia la parte de atrás del cubo, como la oclusión ambiental real).
// Caras de BoxGeometry: +x,-x,+y,-y,+z,-z; 4 vértices por cara: (0,1)(1,1)(0,0)(1,0)
const U4 = [[0, 1], [1, 1], [0, 0], [1, 0]];
function itemGeometry(w, h, d, slot, spineFace, rotated, color) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv, pos = geo.attributes.position, col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const f = i >> 2, u = uv.getX(i), v = uv.getY(i);
    const ao = .74 + .26 * ((pos.getZ(i) + d / 2) / d);
    if (f === spineFace) {
      if (rotated) uv.setXY(i, slot.u0 + v * (slot.u1 - slot.u0), slot.vB + (1 - u) * (slot.vT - slot.vB));
      else uv.setXY(i, slot.u0 + u * (slot.u1 - slot.u0), slot.vB + v * (slot.vT - slot.vB));
      col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = ao;
    } else {
      uv.setXY(i, slot.wu, slot.wv);
      col[i * 3] = color.r * ao; col[i * 3 + 1] = color.g * ao; col[i * 3 + 2] = color.b * ao;
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}
function aoUnitBox(min) {
  const g = new THREE.BoxGeometry(1, 1, 1), p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) c.fill(min + (1 - min) * (p.getZ(i) + .5), i * 3, i * 3 + 3);
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}
function tint(geo, hex) {
  const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo;
}

// ───────────────────────────── lotes de geometría (pocas llamadas de dibujo)
// Junta muchas piezas en una sola malla. Cada pieza ocupa un hueco que se puede
// esconder (colapsando sus vértices) cuando esa pieza pasa a moverse por libre.
class Batch {
  constructor(material) { this.material = material; this.parts = []; this.items = []; }
  add(geo, matrix, item = null) { const g = geo.clone().applyMatrix4(matrix); this.parts.push(g); this.items.push(item); return this.parts.length - 1; }
  get size() { return this.parts ? this.parts.length : this.slots.length; }
  build() {
    let nv = 0, ni = 0; for (const g of this.parts) { nv += g.attributes.position.count; ni += g.index.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), col = new Float32Array(nv * 3).fill(1);
    const idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    this.triSlot = new Uint32Array(ni / 3); this.slots = [];
    let v = 0, i = 0;
    this.parts.forEach((g, s) => {
      const n = g.attributes.position.count, gi = g.index.array;
      pos.set(g.attributes.position.array, v * 3); nor.set(g.attributes.normal.array, v * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, v * 2);
      if (g.attributes.color) col.set(g.attributes.color.array, v * 3);
      for (let k = 0; k < gi.length; k++) idx[i + k] = gi[k] + v;
      this.triSlot.fill(s, i / 3, (i + gi.length) / 3);
      this.slots.push({ v, n, hidden: false });
      v += n; i += gi.length; g.dispose();
    });
    this.parts = null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setIndex(new THREE.BufferAttribute(idx, 1));
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    this.orig = pos.slice();
    this.mesh = new THREE.Mesh(geo, this.material);
    this.mesh.userData.batch = this;
    return this.mesh;
  }
  itemAt(faceIndex) { return this.items[this.triSlot[faceIndex]]; }
  setHidden(s, hidden) {
    const sl = this.slots[s]; if (!sl || sl.hidden === hidden) return; sl.hidden = hidden;
    const attr = this.mesh.geometry.attributes.position, a = attr.array, o = sl.v * 3;
    if (hidden) { const x = a[o], y = a[o + 1], z = a[o + 2]; for (let k = 0; k < sl.n; k++) { a[o + k * 3] = x; a[o + k * 3 + 1] = y; a[o + k * 3 + 2] = z; } }
    else a.set(this.orig.subarray(o, o + sl.n * 3), o);
    if (attr.addUpdateRange) attr.addUpdateRange(o, sl.n * 3);
    attr.needsUpdate = true;
  }
  dispose() { this.mesh?.geometry.dispose(); }
}

// ───────────────────────────── props (lo que no es un juego)
// Cada objeto se funde en una sola malla con colores por vértice; solo la pantalla de la tele
// y el casco del gato llevan material propio.
function makeProp(name, propMat, mats, disposables) {
  const b = new Batch(propMat), group = new THREE.Group(), extra = [];
  const P = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), M4 = new THREE.Matrix4();
  const add = (geo, hex, x = 0, y = 0, z = 0, rot = [0, 0, 0], scl = [1, 1, 1]) => {
    tint(geo, hex); M4.compose(P.set(x, y, z), Q.setFromEuler(E.set(rot[0], rot[1], rot[2])), S.set(scl[0], scl[1], scl[2])); b.add(geo, M4); geo.dispose();
  };
  const special = (mesh) => { group.add(mesh); extra.push(mesh); disposables.add(mesh.geometry); return mesh; };
  let dims = { w: .2, h: .1, d: .2 };
  if (/tele/i.test(name)) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 288; const x = c.getContext('2d');
    const gr = x.createRadialGradient(330, 120, 10, 300, 140, 380); gr.addColorStop(0, '#6d3bd1'); gr.addColorStop(.45, '#26104f'); gr.addColorStop(1, '#07040f');
    x.fillStyle = gr; x.fillRect(0, 0, 512, 288); const rr = rng(7);
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(255,255,255,${rr() * .9})`; x.fillRect(rr() * 512, rr() * 288, rr() * 2, rr() * 2); }
    x.fillStyle = '#c9a8ff'; x.beginPath(); x.arc(120, 210, 60, 0, 7); x.fill(); x.fillStyle = '#26104f'; x.beginPath(); x.arc(140, 200, 56, 0, 7); x.fill();
    x.fillStyle = 'rgba(244,239,255,.85)'; x.font = '600 22px "JetBrains Mono", ui-monospace, monospace'; x.textAlign = 'center'; x.fillText('LA MALKEVNIA · EN RUTA', 256, 262);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; disposables.add(tex);
    const scr = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }); mats.add(scr);
    add(new THREE.BoxGeometry(.6, .36, .04), 0x0d0b12, 0, .23, 0);
    special(new THREE.Mesh(new THREE.PlaneGeometry(.58, .326), scr)).position.set(0, .23, .0205);
    add(new THREE.BoxGeometry(.18, .02, .12), 0x0d0b12, 0, .01, 0); add(new THREE.BoxGeometry(.04, .06, .03), 0x0d0b12, 0, .04, -.01);
    // gafas de realidad virtual encima
    add(new THREE.BoxGeometry(.17, .09, .1), 0xf1f0f5, .16, .46, .02);
    add(new THREE.TorusGeometry(.09, .012, 8, 24, Math.PI), 0x2a2a33, .16, .46, -.03, [Math.PI / 2, 0, 0]);
    dims = { w: .62, h: .52, d: .14 };
  } else if (/peluche de gato/i.test(name)) {
    add(new THREE.SphereGeometry(.07, 24, 16), 0xb9a6ff, 0, .07, 0, undefined, [1, .95, .9]);
    add(new THREE.SphereGeometry(.055, 24, 16), 0xf4f0ea, 0, .17, .01);
    for (const s of [-1, 1]) add(new THREE.ConeGeometry(.018, .035, 12), 0xf4f0ea, s * .03, .22, .01, [0, 0, -s * .3]);
    for (const s of [-1, 1]) add(new THREE.SphereGeometry(.008, 8, 8), 0x221a2e, s * .02, .18, .06);
    const hm = new THREE.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: .25, roughness: .05, metalness: .2, depthWrite: false }); mats.add(hm);
    const helm = special(new THREE.Mesh(new THREE.SphereGeometry(.075, 24, 16), hm)); helm.position.set(0, .175, .01); helm.renderOrder = 2;
    dims = { w: .16, h: .25, d: .15 };
  } else if (/peluche/i.test(name)) {
    add(new THREE.SphereGeometry(.08, 24, 16), 0xc2303a, 0, .08, 0, undefined, [1.05, .9, .9]);
    add(new THREE.SphereGeometry(.06, 24, 16), 0xc2303a, 0, .19, .01);
    for (const s of [-1, 1]) add(new THREE.SphereGeometry(.022, 12, 8), 0xa0222b, s * .045, .24, 0);
    for (const s of [-1, 1]) add(new THREE.SphereGeometry(.009, 8, 8), 0x111111, s * .02, .2, .065);
    dims = { w: .18, h: .27, d: .17 };
  } else if (/maletín/i.test(name)) {
    add(new THREE.BoxGeometry(.42, .3, .1), 0x121116, 0, .15, 0);
    add(new THREE.TorusGeometry(.04, .008, 8, 20, Math.PI), 0x34313c, 0, .3, 0);
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(.03, .012, .004), 0x8d8798, s * .12, .27, .051);
    dims = { w: .44, h: .34, d: .11 };
  } else if (/estuche/i.test(name)) {
    const big = /morado/i.test(name);
    const w = big ? .62 : .2, d = big ? .3 : .12, h = big ? .06 : .05;
    add(new THREE.BoxGeometry(w, h, d), big ? 0x5b2d8a : 0xb8323a, 0, h / 2, 0);
    add(new THREE.BoxGeometry(w * .98, .005, .004), 0xd8d0e8, 0, h * .55, d / 2);
    dims = { w, h, d };
  } else if (/mapas|pizarras/i.test(name)) {
    const piz = /pizarras/i.test(name), n = piz ? 6 : 5;
    for (let i = 0; i < n; i++) add(new THREE.BoxGeometry(.008, .28, .26), piz ? 0xf2f2f6 : [0xd9c9a3, 0x6a4a8a, 0x2f5fb3][i % 3], -n * .005 + i * .01, .14, 0, [0, 0, (i - n / 2) * .01]);
    dims = { w: n * .01 + .01, h: .29, d: .26 };
  } else if (/casita/i.test(name)) {
    add(new THREE.BoxGeometry(.16, .14, .14), 0x9a6a3e, 0, .07, 0);
    add(new THREE.CylinderGeometry(.11, .11, .17, 3, 1), 0x6e4524, 0, .175, 0, [Math.PI / 2, 0, Math.PI / 2], [1, 1, .55]);
    add(new THREE.CircleGeometry(.025, 20), 0x1a120a, 0, .085, .071);
    dims = { w: .2, h: .24, d: .16 };
  } else if (/bolsa/i.test(name)) {
    const c = /dados/i.test(name) ? 0x2a1d4a : 0x6b33a8;
    add(new THREE.SphereGeometry(.07, 20, 14), c, 0, .05, 0, undefined, [1, .7, 1]);
    add(new THREE.CylinderGeometry(.015, .03, .04, 12), c, 0, .11, 0);
    dims = { w: .15, h: .13, d: .15 };
  } else if (/organizador/i.test(name)) {
    add(new THREE.BoxGeometry(.34, .01, .22), 0xa8743f, 0, .005, 0);
    for (const s of [-1, 1]) { add(new THREE.BoxGeometry(.01, .08, .22), 0xa8743f, s * .165, .04, 0); add(new THREE.BoxGeometry(.34, .08, .01), 0xa8743f, 0, .04, s * .105); }
    dims = { w: .34, h: .08, d: .22 };
  } else if (/soportes/i.test(name)) {
    [0x9b7bff, 0xff6ad5, 0x3fd6ff].forEach((c, i) => add(new THREE.CylinderGeometry(.02, .03, .06, 6), c, -.05 + i * .05, .03, 0));
    dims = { w: .15, h: .06, d: .06 };
  } else if (/cajas blancas/i.test(name)) {
    for (let i = 0; i < 3; i++) add(new THREE.BoxGeometry(.035, .24, .22), 0xeeeaf3, -.04 + i * .04, .12, 0);
    dims = { w: .13, h: .24, d: .22 };
  } else {
    add(new THREE.BoxGeometry(.15, .08, .12), 0x444050, 0, .04, 0);
    dims = { w: .15, h: .08, d: .12 };
  }
  const main = b.build(); group.add(main); disposables.add(main.geometry);
  return { group, dims, meshes: [main, ...extra] };
}

// ───────────────────────────── estilos de la interfaz
const CSS = `
.kx-ui{position:absolute;inset:0;pointer-events:none;font-family:"Segoe UI",system-ui,-apple-system,Roboto,sans-serif;color:#efe8ff;z-index:40}
.kx-ui *{box-sizing:border-box}
.kx-tip{position:absolute;padding:5px 10px;border-radius:8px;background:rgba(20,12,40,.82);border:1px solid rgba(190,160,255,.35);font-size:13px;white-space:nowrap;transform:translate(14px,14px);backdrop-filter:blur(6px);display:none}
.kx-tip small{opacity:.65;margin-left:6px}
.kx-center{position:absolute;left:50%;bottom:16%;transform:translateX(-50%);padding:7px 14px;border-radius:999px;background:rgba(20,12,40,.75);border:1px solid rgba(190,160,255,.35);font-size:14px;display:none;white-space:nowrap}
.kx-card{pointer-events:auto;position:absolute;top:calc(16px + env(safe-area-inset-top,0px));right:calc(16px + env(safe-area-inset-right,0px));bottom:calc(16px + env(safe-area-inset-bottom,0px));width:min(380px,calc(100% - 32px));overflow:auto;padding:22px 22px 18px;border-radius:18px;
 background:linear-gradient(160deg,rgba(43,26,84,.9),rgba(16,10,34,.93));border:1px solid rgba(190,160,255,.32);box-shadow:0 0 0 1px rgba(0,0,0,.3),0 20px 60px rgba(10,0,30,.6),inset 0 1px 0 rgba(255,255,255,.06);
 backdrop-filter:blur(12px);transform:translateX(30px);opacity:0;transition:opacity .35s,transform .35s;scrollbar-width:thin;overscroll-behavior:contain}
.kx-card.on{opacity:1;transform:none}
.kx-code{font:600 11px/1 ui-monospace,Consolas,monospace;letter-spacing:.14em;color:#b9a2ff;opacity:.85}
.kx-card h2{margin:10px 0 6px;font-size:24px;line-height:1.15;font-weight:650;color:#fff;text-wrap:balance}
.kx-chips{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0 14px}
.kx-chip{font-size:12px;padding:3px 9px;border-radius:999px;background:rgba(155,123,255,.16);border:1px solid rgba(155,123,255,.35);color:#e3d8ff}
.kx-chip.pos{background:rgba(255,210,63,.14);border-color:rgba(255,210,63,.45);color:#ffe9a6}
.kx-dot{font-style:normal;text-shadow:0 0 6px currentColor}
.kx-chip.q{background:rgba(63,214,255,.12);border-color:rgba(63,214,255,.4);color:#bdefff}
.kx-row{margin:12px 0;font-size:14px;line-height:1.45;color:#d9cff2}
.kx-row b{display:block;font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:#a993e6;margin-bottom:3px;font-weight:600}
.kx-postit{display:inline-block;margin-top:4px;padding:10px 14px;background:#ffe873;color:#3a3012;border-radius:2px;transform:rotate(-1.5deg);box-shadow:0 6px 14px rgba(0,0,0,.35);font:500 15px/1.3 "Segoe Print","Comic Sans MS",cursive}
.kx-doubt{padding:10px 12px;border-radius:10px;background:rgba(63,214,255,.08);border:1px dashed rgba(63,214,255,.4)}
.kx-doubt label{display:block;margin-top:10px;font-size:12px;color:#bdefff}
.kx-answer{display:flex;gap:6px;margin-top:4px}
.kx-answer input{flex:1;min-width:0;padding:7px 10px;border-radius:8px;border:1px solid rgba(63,214,255,.4);background:rgba(8,4,20,.6);color:#fff;font:inherit;font-size:13.5px;outline:none}
.kx-answer input:focus{border-color:#7fe6ff;box-shadow:0 0 0 3px rgba(63,214,255,.2)}
.kx-copied{display:block;min-height:1em;margin-top:5px;font-size:12px;color:#bdefff}
.kx-list{display:flex;flex-direction:column;gap:2px;margin-top:4px}
.kx-list button,.kx-res button{all:unset;cursor:pointer;padding:5px 8px;border-radius:7px;font-size:13.5px;color:#e6dcff}
.kx-list button:hover,.kx-list button:focus-visible,.kx-res button:hover,.kx-res button:focus-visible{background:rgba(155,123,255,.18)}
.kx-list button:focus-visible,.kx-res button:focus-visible,.kx-btn:focus-visible,.kx-filters button:focus-visible,.kx-collapse:focus-visible{outline:2px solid #c9b3ff;outline-offset:1px}
.kx-list button.cur{background:rgba(155,123,255,.28);color:#fff}
.kx-actions{display:flex;gap:8px;margin-top:16px;flex-wrap:wrap}
.kx-btn{all:unset;cursor:pointer;padding:8px 14px;border-radius:10px;font-size:13.5px;background:rgba(155,123,255,.2);border:1px solid rgba(155,123,255,.45);color:#f1eaff}
.kx-btn:hover{background:rgba(155,123,255,.34)}
.kx-btn.main{background:#8f6cff;border-color:#a98bff;color:#fff}
.kx-btn.sm{padding:6px 11px;font-size:12.5px}
.kx-hint{margin-top:12px;font-size:12px;opacity:.55}
.kx-search{pointer-events:auto;position:absolute;left:calc(16px + env(safe-area-inset-left,0px));top:calc(16px + env(safe-area-inset-top,0px));width:min(320px,calc(100% - 32px));padding:14px;border-radius:16px;background:rgba(22,13,46,.8);border:1px solid rgba(190,160,255,.28);backdrop-filter:blur(10px)}
.kx-search h1{margin:0 0 2px;padding-right:28px;font-size:15px;font-weight:650;letter-spacing:.02em}
.kx-search p{margin:0;font-size:12px;opacity:.7}
.kx-body{margin-top:10px}
.kx-search input{width:100%;padding:9px 12px;border-radius:10px;border:1px solid rgba(190,160,255,.35);background:rgba(8,4,20,.6);color:#fff;font:inherit;font-size:14px;outline:none}
.kx-search input:focus{border-color:#a98bff;box-shadow:0 0 0 3px rgba(143,108,255,.25)}
.kx-filters{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
.kx-filters button{all:unset;cursor:pointer;font-size:12px;padding:4px 10px;border-radius:999px;border:1px solid rgba(155,123,255,.35);color:#d9ccff}
.kx-filters button[aria-pressed=true]{background:#8f6cff;color:#fff;border-color:#a98bff}
.kx-res{display:flex;flex-direction:column;margin-top:8px;max-height:240px;overflow:auto}
.kx-res small{opacity:.55;margin-left:6px;font-size:11.5px}
.kx-tools{display:flex;gap:6px;margin-top:10px}
.kx-collapse{all:unset;cursor:pointer;position:absolute;right:10px;top:10px;width:24px;height:24px;display:grid;place-items:center;border-radius:6px;font-size:14px;opacity:.7}
.kx-collapse:hover{opacity:1;background:rgba(155,123,255,.18)}
.kx-search.min .kx-body{display:none}
@media (max-width:720px) and (min-height:481px){.kx-ui.picking .kx-search{display:none}.kx-card{top:auto;left:8px;right:8px;bottom:calc(8px + env(safe-area-inset-bottom,0px));width:auto;max-height:58%;transform:translateY(30px)}.kx-search{left:8px;top:calc(8px + env(safe-area-inset-top,0px));width:calc(100% - 16px)}}
@media (prefers-reduced-motion:reduce){.kx-card{transition:none}}
`;
let cssUsers = 0, cssEl = null;

// ───────────────────────────── el módulo
export function init(target, opts = {}) {
  const standalone = typeof HTMLElement !== 'undefined' && target instanceof HTMLElement;
  const data = opts.data || DEFAULT_DATA;
  let shipQ = null; try { shipQ = globalThis.Malkevnia?.calidad?.(); } catch { shipQ = null; }
  const qualityName = QUALITY[opts.quality] ? opts.quality : (shipQ === 'baja' || lowEnd() ? 'baja' : 'alta');
  const Q = QUALITY[qualityName];
  const reduceMotion = opts.reducedMotion ?? prefersReducedMotion();
  const disposables = new Set(), mats = new Set(), listeners = [], timers = new Set();
  const on = (el, ev, fn, o) => { el.addEventListener(ev, fn, o); listeners.push(() => el.removeEventListener(ev, fn, o)); };
  const later = (fn, ms) => { const id = setTimeout(() => { timers.delete(id); fn(); }, ms); timers.add(id); };
  // textos de la interfaz: opts.t o el i18n de la nave (M.i18n.t) si existen; si no, el español por defecto
  const t = (k, d, v) => { let r = null; try { r = (opts.t || globalThis.Malkevnia?.i18n?.t)?.('kallax.' + k, d, v); } catch { r = null; } return String(r ?? d).replace(/\{(\w+)\}/g, (m, x) => (v && x in v ? v[x] : m)); };
  const tx = (k, d, v) => esc(t(k, d, v));   // (T ya es el grosor del tablero)

  let renderer, scene, camera, dom, container, orbit, composer, raf, room, pr = 1;
  if (standalone) {
    container = target;
    if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    pr = Math.min(devicePixelRatio || 1, 2); renderer.setPixelRatio(pr);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block'; renderer.domElement.style.touchAction = 'none';
    scene = new THREE.Scene(); scene.background = new THREE.Color(0x07040f);
    scene.fog = new THREE.Fog(0x07040f, 7, 16);
    camera = new THREE.PerspectiveCamera(48, 1, .02, 60);
    dom = renderer.domElement;
    room = buildRoom(scene, mats, disposables);
    if (opts.createComposer) composer = opts.createComposer(renderer, scene, camera);
  } else {
    scene = target; camera = opts.camera; dom = opts.domElement;
    container = opts.uiContainer || dom?.parentElement || document.body;
    if (!camera) throw new Error('kallax-3d: en modo escena hace falta opts.camera');
  }
  const pointerMode = opts.pointer === 'center' ? 'center' : 'mouse';
  const uiOn = opts.ui !== false;

  // ── grupo raíz
  const root = new THREE.Group(); root.name = 'kallax-3d';
  if (opts.position) root.position.set(opts.position.x ?? opts.position[0] ?? 0, opts.position.y ?? opts.position[1] ?? 0, opts.position.z ?? opts.position[2] ?? 0);
  if (opts.rotationY) root.rotation.y = opts.rotationY;
  if (opts.scale) root.scale.setScalar(opts.scale);
  scene.add(root);

  const M = (m) => { mats.add(m); return m; };
  const kallaxMat = M(new THREE.MeshStandardMaterial({ color: opts.kallaxColor ?? 0xe8e2f2, roughness: .72, metalness: 0, vertexColors: true }));
  const orgMat = M(new THREE.MeshStandardMaterial({ color: 0x2b2140, roughness: .7, vertexColors: true }));
  const barMat = M(new THREE.MeshStandardMaterial({ color: 0x9a92ad, roughness: .35, metalness: .8 }));
  const ledMat = M(new THREE.MeshBasicMaterial({ color: new THREE.Color(opts.ledColor ?? 0xb08cff).multiplyScalar(1.15), toneMapped: false }));
  const postitMat = M(new THREE.MeshStandardMaterial({ color: 0xffe873, roughness: .9 }));   // por detrás está la caja: con dos caras pediría un programa entero para él solo
  const propMat = M(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .72, metalness: .06 }));
  const unitAO = aoUnitBox(.6), unitOuter = aoUnitBox(.86); disposables.add(unitAO); disposables.add(unitOuter);
  const frameB = new Batch(kallaxMat), orgB = new Batch(orgMat), barB = new Batch(barMat), ledB = new Batch(ledMat), postitB = new Batch(postitMat);
  const atlas = new Atlas(Q);
  const itemBatches = new Map();   // página del atlas → Batch

  const items = [];
  const staticPick = [];           // mallas que se raycastean siempre
  const proxied = new Set();       // cajas sueltas (moviéndose o con portada)
  let pickDirty = true, pickList = [];

  // ── mueble
  const _m = new THREE.Matrix4(), _pv = new THREE.Vector3(), _sv = new THREE.Vector3(), _qi = new THREE.Quaternion();
  function box(b, ox, w, h, d, x, y, z, geo = unitAO) { _m.compose(_pv.set(ox + x, y, z), _qi, _sv.set(w, h, d)); b.add(geo, _m); }
  function cellRect(r1, r2, c1, c2) {
    const x0 = -KW / 2 + T + (c1 - 1) * (CELL + TI), x1 = -KW / 2 + T + (c2 - 1) * (CELL + TI) + CELL;
    const y1 = KH - T - (r1 - 1) * (CELL + TI), y0 = KH - T - (r2 - 1) * (CELL + TI) - CELL;
    return { x0, x1, y0, y1 };
  }
  const inMerged = (merged, r, c) => merged.find((m) => r >= m.rows[0] && r <= m.rows[1] && c >= m.cols[0] && c <= m.cols[1]);

  function buildFrame(ox, merged) {
    // Kallax real: sin trasera; tableros exteriores gruesos y divisiones finas
    box(frameB, ox, KW, T, KD, 0, T / 2, 0, unitOuter); box(frameB, ox, KW, T, KD, 0, KH - T / 2, 0, unitOuter);
    box(frameB, ox, T, KH - 2 * T, KD, -KW / 2 + T / 2, KH / 2, 0, unitOuter); box(frameB, ox, T, KH - 2 * T, KD, KW / 2 - T / 2, KH / 2, 0, unitOuter);
    for (let r = 1; r <= 5; r++) for (let c = 1; c <= 5; c++) {
      const rc = cellRect(r, r, c, c);
      if (c < 5) {
        const m1 = inMerged(merged, r, c), m2 = inMerged(merged, r, c + 1);
        if (!(m1 && m1 === m2)) box(frameB, ox, TI, CELL + (r < 5 ? TI : 0), KD, rc.x1 + TI / 2, (rc.y0 + rc.y1) / 2 - (r < 5 ? TI / 2 : 0), 0);
        else if (m1.bar) box(barB, ox, .012, CELL + TI, .012, rc.x1 + TI / 2, (rc.y0 + rc.y1) / 2, -KD / 2 + .03);
      }
      if (r < 5) {
        const m1 = inMerged(merged, r, c), m2 = inMerged(merged, r + 1, c);
        if (!(m1 && m1 === m2)) box(frameB, ox, CELL + (c < 5 ? TI : 0), TI, KD, (rc.x0 + rc.x1) / 2 + (c < 5 ? TI / 2 : 0), rc.y0 - TI / 2, 0);
      }
    }
    // tiras LED bajo el techo de cada cubo, en el borde delantero
    for (let r = 1; r <= 5; r++) for (let c = 1; c <= 5; c++) {
      const m = inMerged(merged, r, c);
      if (m && (r !== m.rows[0] || c !== m.cols[0])) continue;
      const rc = m ? cellRect(m.rows[0], m.rows[1], m.cols[0], m.cols[1]) : cellRect(r, r, c, c);
      box(ledB, ox, rc.x1 - rc.x0 - .03, .004, .008, (rc.x0 + rc.x1) / 2, rc.y1 - .003, FRONT - .02);
    }
  }

  // ── colocación de grupos
  const shelfLabel = (k) => ['la de arriba', '2.ª', '3.ª', '4.ª'][k] || `${k + 1}.ª`;
  function placeCell(kg, ox, kd, ki, cell) {
    let region;
    if (cell.top) region = { x0: -KW / 2 + .02, x1: KW / 2 - .02, y0: KH, y1: KH + .62 };
    else { const rc = cellRect(cell.rows[0], cell.rows[1], cell.cols[0], cell.cols[1]); region = { x0: rc.x0 + .004, x1: rc.x1 - .004, y0: rc.y0, y1: rc.y1 - .006 }; }
    const where = { kallax: kd.name, nick: kd.nick, label: cell.top ? 'Encima' : cell.label.replace(/ \(.*\)$/, ''), cellKey: `${ki}:${cell.label}`, books: !!cell.books };
    const code = `K${ki + 1}·${cell.top ? 'TOP' : `F${cell.rows[0]}${cell.rows[1] !== cell.rows[0] ? '-' + cell.rows[1] : ''}C${cell.cols[0]}${cell.cols[1] !== cell.cols[0] ? '-' + cell.cols[1] : ''}`}`;
    const ctx = { kg, where, code, counter: { n: 0 }, shelf: '' };
    if (cell.empty) return;
    if (cell.shelves) {
      const ow = cell.beside ? (region.x1 - region.x0) * .64 : region.x1 - region.x0;
      const ox0 = region.x0, ox1 = region.x0 + ow;
      const H = region.y1 - region.y0, sh = .008, bh = (H - 3 * sh) / 4;
      for (const x of [ox0 + .004, ox1 - .004]) box(orgB, ox, .008, H, KD - .05, x, region.y0 + H / 2, .02);
      for (let k = 1; k < 4; k++) box(orgB, ox, ow, sh, KD - .05, (ox0 + ox1) / 2, region.y1 - k * (bh + sh) + sh / 2, .02);
      cell.shelves.forEach((groups, k) => {
        const y1 = region.y1 - k * (bh + sh);
        layout(groups, { x0: ox0 + .01, x1: ox1 - .01, y0: y1 - bh, y1: y1 - .002 }, { ...ctx, shelf: `balda ${k + 1} del organizador (${shelfLabel(k)})` });
      });
      if (cell.beside) layout(cell.beside, { x0: ox1 + .008, x1: region.x1, y0: region.y0, y1: region.y1 }, { ...ctx, shelf: 'al lado del organizador' });
    } else layout(cell.groups, region, ctx);
  }

  const isPropGroup = (g) => g.type === 'prop' || (g.type === 'flat' && g.items[0].prop);
  function natural(g, books) {
    if (g.type === 'stack') { const ds = g.items.map((it) => it.prop ? { w: .2, h: .05, d: .2 } : dimsFor(it, 'flat', books)); return { ds, w: Math.max(...ds.map((d) => d.w)), h: ds.reduce((a, d) => a + d.h, 0) }; }
    if (g.type === 'standing') { const ds = g.items.map((it) => dimsFor(it, books ? 'book' : 'stand', books)); return { ds, w: ds.reduce((a, d) => a + d.w, 0) + .002 * ds.length, h: Math.max(...ds.map((d) => d.h)) }; }
    if (g.type === 'front') { const ds = [dimsFor(g.items[0], 'front')]; return { ds, w: ds[0].w, h: ds[0].h }; }
    if (isPropGroup(g)) return { prop: true, ds: [null], w: 0, h: 0 };
    const ds = [dimsFor(g.items[0], 'flat', books)]; return { ds, w: ds[0].w, h: ds[0].h };
  }
  function estimateOn(on, books) {
    if (!on || !on.length) return 0;
    return Math.max(...on.map((g) => { const n = natural(g, books); return (n.prop ? .1 : n.h) + estimateOn(g.on, books); }));
  }

  function layout(groups, region, ctx, depth = 0) {
    if (!groups.length) return region.y0;
    const books = ctx.where.books, fem = !books, lying = fem ? 'tumbada' : 'tumbado';
    const nat = groups.map((g) => {
      const n = natural(g, books);
      if (n.prop) { n.propObj = makeProp(g.items[0].name, propMat, mats, disposables); const d = n.propObj.dims; n.w = d.w; n.h = d.h; n.ds = [d]; }
      return n;
    });
    const avail = region.x1 - region.x0;
    const flowIdx = groups.map((g, i) => g.cover ? -1 : i).filter((i) => i >= 0);
    const totalW = flowIdx.reduce((a, i) => a + nat[i].w, 0) + .006 * Math.max(0, flowIdx.length - 1);
    const sx = totalW > 0 ? Math.min(1, avail / totalW) : 1;
    const availH = region.y1 - region.y0;
    const maxH = Math.max(0, ...flowIdx.map((i) => nat[i].h + estimateOn(groups[i].on, books))) + groups.filter((g) => g.cover).length * .06;
    const sy = maxH > availH ? availH / maxH : 1;
    const leftover = Math.max(0, avail - totalW * sx);
    const gap = Math.min(.03, leftover / (flowIdx.length + 1));
    let x = region.x0 + gap * (depth ? .5 : 1) + (depth ? 0 : Math.max(0, leftover - gap * (flowIdx.length + 1)) * .5);
    let topAll = region.y0;
    groups.forEach((g, i) => {
      const n = nat[i];
      if (g.cover) {   // tumbada por encima de todo lo anterior
        const d = n.ds[0], w = Math.min(d.w, avail);
        placeItem(g.items[0], { w, h: d.h * sy, d: Math.min(d.d, KD - .03) }, region.x0 + (avail - w) / 2, topAll, ctx, { kind: 'flat', desc: `${lying} por encima de todo lo demás` });
        topAll += d.h * sy;
        return;
      }
      const gw = n.w * sx;
      let top = region.y0;
      if (g.type === 'stack') {
        let y = region.y0;
        g.items.forEach((it, k) => {
          const d = n.ds[k], w = d.w * sx;
          placeItem(it, { w, h: d.h * sy, d: Math.min(d.d, KD - .03) }, x + (gw - w) / 2, y, ctx, { kind: 'flat', desc: g.items.length === 1 ? lying : `${depth ? '' : 'pila, '}${ord(k + 1, fem)} empezando por abajo`, jitter: true });
          y += d.h * sy;
        });
        top = y;
      } else if (g.type === 'standing') {
        let xx = x;
        g.items.forEach((it, k) => {
          const d = n.ds[k], w = d.w * sx, h = Math.min(d.h, availH - .004);
          placeItem(it, { w, h, d: Math.min(d.d, KD - .03) }, xx, region.y0, ctx, { kind: books || d.w < .045 ? 'book' : 'stand', desc: g.items.length === 1 ? 'de pie' : `de pie, ${ord(k + 1, fem)} por la izquierda` });
          xx += w + .002 * sx;
          top = Math.max(top, region.y0 + h);
        });
      } else if (g.type === 'front') {
        const d = n.ds[0], h = Math.min(d.h, availH - .004), w = Math.min(d.w * sx, d.w * h / d.h);
        placeItem(g.items[0], { w, h, d: d.d }, x + (gw - w) / 2, region.y0, ctx, { kind: 'front', desc: 'de frente' });
        top = region.y0 + h;
      } else if (n.prop) {
        const p = n.propObj, s = Math.min(1, gw / n.w, availH / n.h);
        p.group.scale.setScalar(s);
        p.group.position.set(x + gw / 2, region.y0, FRONT - .03 - n.ds[0].d * s / 2);
        ctx.kg.add(p.group);
        const rec = registerItem(g.items[0], ctx, { kind: 'prop', desc: g.type === 'flat' ? 'tumbado' : '' });
        rec.object = p.group;
        for (const m of p.meshes) { m.userData.kx = rec; staticPick.push(m); }
        top = region.y0 + n.h * s;
      } else {
        const d = n.ds[0], w = d.w * sx;
        placeItem(g.items[0], { w, h: d.h * sy, d: Math.min(d.d, KD - .03) }, x + (gw - w) / 2, region.y0, ctx, { kind: 'flat', desc: lying });
        top = region.y0 + d.h * sy;
      }
      if (g.on.length) {
        const r2 = { x0: x, x1: x + Math.max(gw, .12), y0: top, y1: Math.max(region.y1, top + .05) };
        const under = g.type === 'standing' ? (books ? 'encima de los libros de pie' : 'encima de las cajas de pie') : `encima de «${g.items[g.items.length - 1].name}»`;
        top = layout(g.on, r2, { ...ctx, on: under }, depth + 1);
      }
      topAll = Math.max(topAll, top);
      x += gw + gap;
    });
    return topAll;
  }

  function registerItem(it, ctx, pos) {
    const idx = ++ctx.counter.n;
    const book = ctx.where.books && !it.prop;
    const rec = {
      id: `${ctx.code}-${String(idx).padStart(2, '0')}`, name: it.name, prop: !!it.prop, postit: it.postit || null, dot: it.dot || null,
      doubt: it.doubt || null, doubtText: it.doubtText || null, book, bookish: book || BOOKISH.test(it.name),
      kallax: ctx.where.kallax, kallaxNick: ctx.where.nick, cell: ctx.where.label, cellKey: ctx.where.cellKey,
      place: [ctx.shelf, ctx.on, pos.desc].filter(Boolean).join(' · '), code: ctx.code, kind: pos.kind, kg: ctx.kg,
    };
    rec.type = rec.prop ? 'Objeto (no es un juego)' : book ? (/^caja/i.test(it.name) ? 'Caja de rol' : 'Libro de rol') : rec.bookish ? 'Libro' : 'Juego de mesa';
    items.push(rec); return rec;
  }

  const _im = new THREE.Matrix4();
  function placeItem(it, d, x0, y0, ctx, pos) {
    if (it.prop) {   // un objeto dentro de una pila
      const p = makeProp(it.name, propMat, mats, disposables), pd = p.dims, s = Math.min(1, d.w / pd.w);
      p.group.scale.setScalar(s); p.group.position.set(x0 + d.w / 2, y0, FRONT - .03 - pd.d * s / 2); ctx.kg.add(p.group);
      const rec = registerItem(it, ctx, { kind: 'prop', desc: pos.desc }); rec.object = p.group;
      for (const m of p.meshes) { m.userData.kx = rec; staticPick.push(m); }
      return;
    }
    const color = boxColor(it.name);
    const rec = registerItem(it, ctx, pos);
    const { w: gw, h: gh, d: gd } = d;
    const flatK = pos.kind === 'flat';
    const ph = flatK ? Math.min(.04, gh * .8) : .04, pw = flatK ? .045 : Math.min(.04, gw * .9);
    // el lomo deja libre la zona del pósit: a la izquierda en las tumbadas, arriba en las de pie
    const reserve = it.postit ? (flatK ? { side: 'left', frac: Math.min(.4, (pw + .016) / gw) } : { side: 'right', frac: Math.min(.4, (ph + .03) / (pos.kind === 'front' ? gh : gh)) }) : null;
    const slot = atlas.add(it, color, reserve);
    let spineFace = 4, rotated = false, coverFace = 2;
    if (pos.kind === 'book' || pos.kind === 'stand') { rotated = true; coverFace = 0; }
    else if (pos.kind === 'front') { spineFace = 0; rotated = true; coverFace = 4; }
    const geo = itemGeometry(gw, gh, gd, slot, spineFace, rotated, color); disposables.add(geo);
    const mesh = new THREE.Mesh(geo, slot.page.mat);
    const r = rng(hash(it.name + rec.id));
    const jx = pos.jitter ? (r() - .5) * .008 : 0;
    const back = pos.kind === 'front' ? 0 : r() * (pos.kind === 'book' ? .01 : .014);   // no todas al ras
    mesh.position.set(x0 + gw / 2 + jx, y0 + gh / 2, FRONT - .012 - gd / 2 - back);
    mesh.rotation.y = pos.jitter ? (r() - .5) * .03 : (pos.kind === 'book' ? (r() - .5) * .01 : 0);
    mesh.updateMatrix();
    mesh.userData.kx = rec;
    Object.assign(rec, { mesh, color, coverFace, dims: { w: gw, h: gh, d: gd }, home: { p: mesh.position.clone(), q: mesh.quaternion.clone() } });
    // pósit en el lomo, a la izquierda (a la derecha va la pegatina)
    let postit = null;
    if (it.postit) {
      postit = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), postitMat); disposables.add(postit.geometry);
      if (pos.kind === 'front') { postit.position.set(gw / 2 + .0012, gh / 2 - ph / 2 - .012, 0); postit.rotation.set(0, Math.PI / 2, (r() - .5) * .25); }
      else { postit.position.set(flatK ? -gw / 2 + pw / 2 + .006 : 0, flatK ? 0 : gh / 2 - ph / 2 - .012, gd / 2 + .0012); postit.rotation.z = (r() - .5) * .25; }
      postit.updateMatrix(); mesh.add(postit);
    }
    if (pos.kind === 'front') {   // de frente se ve la portada: va suelta desde el principio
      ensureCover(rec); rec.pinned = true; proxyOn(rec);
      return;
    }
    ctx.kg.updateMatrix();
    _im.multiplyMatrices(ctx.kg.matrix, mesh.matrix);
    if (!itemBatches.has(slot.page)) itemBatches.set(slot.page, new Batch(slot.page.mat));
    rec.batch = itemBatches.get(slot.page); rec.slot = rec.batch.add(geo, _im, rec);
    if (postit) rec.postitSlot = postitB.add(postit.geometry, _im.clone().multiply(postit.matrix), rec);
  }

  // ── construir cada Kallax
  data.kallax.forEach((kd, ki) => {
    const kg = new THREE.Group(); kg.name = kd.name;
    const ox = (ki - (data.kallax.length - 1) / 2) * (KW + GAP);
    kg.position.x = ox; kg.updateMatrix();
    root.add(kg);
    const merged = kd.cells.filter((c) => c.merged);
    buildFrame(ox, merged);
    for (const cell of kd.cells) placeCell(kg, ox, kd, ki, cell);
  });
  for (const b of [frameB, orgB, barB, ledB]) if (b.size) root.add(b.build());
  staticPick.push(frameB.mesh); if (orgB.mesh) staticPick.push(orgB.mesh);   // el mueble tapa lo que hay detrás
  for (const b of itemBatches.values()) { root.add(b.build()); staticPick.push(b.mesh); }
  if (postitB.size) { root.add(postitB.build()); staticPick.push(postitB.mesh); }
  for (const rec of proxied) rec.kg.add(rec.mesh);   // las de frente, ya construidas
  const listo = respiro().then(() => atlas.pintar());

  // ── relaciones para la ficha
  const byCell = new Map();
  for (const it of items) { if (!byCell.has(it.cellKey)) byCell.set(it.cellKey, []); byCell.get(it.cellKey).push(it); }
  for (const it of items) it.family = norm(it.name.split(/[:(–]/)[0].replace(/^(la|el|los|las)\s+/i, '').trim());

  // ── cajas sueltas
  function proxyOn(rec) {
    if (!rec.mesh || rec.proxied) return;
    rec.proxied = true; proxied.add(rec); pickDirty = true;
    if (rec.batch?.mesh) { rec.kg.add(rec.mesh); rec.batch.setHidden(rec.slot, true); if (rec.postitSlot != null) postitB.setHidden(rec.postitSlot, true); }
  }
  function proxyOff(rec) {
    if (!rec.proxied || rec.pinned || !rec.batch) return;
    rec.proxied = false; proxied.delete(rec); pickDirty = true;
    rec.mesh.removeFromParent(); rec.mesh.position.copy(rec.home.p); rec.mesh.quaternion.copy(rec.home.q);
    rec.batch.setHidden(rec.slot, false); if (rec.postitSlot != null) postitB.setHidden(rec.postitSlot, false);
  }
  const needsProxy = (rec) => rec.pinned || rec === picked || rec === hovered || returning.has(rec) || (filterSet && filterSet.has(rec)) || pulling.has(rec);

  // ── resaltado
  const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)); disposables.add(edgeGeo);
  const edgeMat = M(new THREE.LineBasicMaterial({ color: new THREE.Color(0xd6bfff).multiplyScalar(2), toneMapped: false, transparent: true, opacity: .95 }));
  const matchMat = M(new THREE.LineBasicMaterial({ color: new THREE.Color(0x7fe6ff).multiplyScalar(1.6), toneMapped: false, transparent: true, opacity: .8 }));
  const hoverEdge = new THREE.LineSegments(edgeGeo, edgeMat); hoverEdge.visible = false;
  const matchEdges = [];

  // ── estado de interacción
  const ray = new THREE.Raycaster(); ray.far = 10;
  const ndc = new THREE.Vector2(-9, -9);
  let hovered = null, picked = null, filterSet = null, holdZoom = 1, fly = null;
  const pulling = new Map();        // rec → cuánto sale del cubo (0..1)
  const returning = new Set();
  const spin = { yaw: 0, pitch: 0, vy: 0, vp: 0 };
  let time = 0;

  function hitItem(hit) { if (!hit) return null; const o = hit.object; return o.userData.batch ? o.userData.batch.itemAt(hit.faceIndex) : o.userData.kx || null; }
  function castAt(v) {
    if (pickDirty) { pickList = [...staticPick, ...[...proxied].map((r) => r.mesh)]; pickDirty = false; }
    ray.setFromCamera(v, camera);
    return hitItem(ray.intersectObjects(pickList, false)[0]);
  }

  function setHover(rec) {
    if (rec === hovered) return;
    const prev = hovered; hovered = rec;
    if (rec && rec.mesh && rec !== picked) { proxyOn(rec); rec.mesh.add(hoverEdge); hoverEdge.scale.set(rec.dims.w + .004, rec.dims.h + .004, rec.dims.d + .004); hoverEdge.visible = true; }
    else { hoverEdge.visible = false; hoverEdge.removeFromParent(); }
    if (prev && prev.mesh && !needsProxy(prev)) proxyOff(prev);
    opts.onHover?.(rec ? pub(rec) : null);
    ui?.hover(rec);
  }

  const _ax = new THREE.Vector3(1, 0, 0), _ay = new THREE.Vector3(0, 1, 0), _eu = new THREE.Euler();
  function presentQuat(rec, out) {   // la portada mirando a la cámara
    const local = _qa.identity();
    if (rec.coverFace === 2) local.setFromAxisAngle(_ax, Math.PI / 2);
    else if (rec.coverFace === 0) local.setFromAxisAngle(_ay, -Math.PI / 2);
    const user = _qb.setFromEuler(_eu.set(spin.pitch, spin.yaw, 0, 'YXZ'));
    return camera.getWorldQuaternion(out).multiply(user).multiply(local);
  }
  const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _cq = new THREE.Quaternion(), _right = new THREE.Vector3(), _up = new THREE.Vector3(), _cp = new THREE.Vector3();
  function holdPoint(rec, out) {
    const m = Math.max(rec.dims.w, rec.dims.h, rec.dims.d);
    const vt = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), ht = vt * camera.aspect;
    const mobile = !!ui && container.clientWidth <= 720 && container.clientHeight > 480, side = !!ui && !mobile;
    let dist = Math.max(m * 2.1 + .12, m / (ht * 2 * (mobile ? .8 : .5)));
    if (mobile) dist = Math.max(dist, m / (vt * 2 * .34));
    dist *= holdZoom;
    camera.getWorldQuaternion(_cq);
    _right.set(1, 0, 0).applyQuaternion(_cq); _up.set(0, 1, 0).applyQuaternion(_cq);
    camera.getWorldDirection(out).multiplyScalar(dist).add(camera.getWorldPosition(_cp));
    const half = vt * dist;
    if (side) out.addScaledVector(_right, -half * camera.aspect * .28);
    else if (mobile) out.addScaledVector(_up, half * .52);
    return out;
  }

  function ensureCover(rec) {
    if (rec.coverMats) return;
    const { w, h, d } = rec.dims;
    const aspect = rec.coverFace === 2 ? w / d : rec.coverFace === 0 ? d / h : w / h;
    const tex = coverTexture(rec, aspect, Q.cover); disposables.add(tex);
    const m = M(new THREE.MeshStandardMaterial({ color: '#8c8c8c', map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .7, roughness: .82 }));
    const base = rec.mesh.material;
    rec.coverMats = [base, base, base, base, base, base]; rec.coverMats[rec.coverFace] = m;
    const faces = rec.coverFace === 0 ? [0, 1] : [rec.coverFace];   // libro: contraportada igual
    const uv = rec.mesh.geometry.attributes.uv;
    for (const f of faces) { rec.coverMats[f] = m; for (let k = 0; k < 4; k++) uv.setXY(f * 4 + k, U4[k][0], U4[k][1]); }
    uv.needsUpdate = true;
    rec.mesh.material = rec.coverMats;
  }

  function pick(rec) {
    if (!rec || rec === picked) return;
    if (picked) drop(true);
    picked = rec;
    if (rec.mesh) {
      returning.delete(rec); pulling.delete(rec);
      proxyOn(rec); ensureCover(rec); rec.pinned = true;   // una vez vista, conserva la portada
      fly = { t: 0, p0: rec.mesh.position.clone(), q0: rec.mesh.quaternion.clone(), from: null, fromQ: null };
      spin.yaw = spin.pitch = spin.vy = spin.vp = 0; holdZoom = 1;
      hoverEdge.visible = false; hoverEdge.removeFromParent();
    }
    ui?.open(rec);
    opts.onOpen?.(pub(rec));
  }
  function drop(silent) {
    if (!picked) return;
    const rec = picked; picked = null; fly = null;
    if (rec.mesh) { rec.ret = { t: 0, p: rec.mesh.position.clone(), q: rec.mesh.quaternion.clone() }; returning.add(rec); }
    if (!silent) { ui?.close(); opts.onClose?.(); }
  }

  function pulledPos(rec, amount, out) {   // cajón abierto, en local
    out.copy(rec.home.p);
    out.z += amount * (rec.kind === 'flat' ? Math.min(.12, rec.dims.d * .45) : .05);
    return out;
  }

  // ── bucle
  const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _wq = new THREE.Quaternion(), _bob = new THREE.Quaternion(), _a = new THREE.Vector3(), _wp = new THREE.Vector3(), _fq = new THREE.Quaternion();
  const _center = new THREE.Vector2(0, 0);
  function update(dt = 1 / 60) {
    dt = Math.min(Math.max(dt, 0), .1); time += dt;
    orbit?.update(dt);
    if (!picked && !dragging) setHover(castAt(pointerMode === 'center' ? _center : ndc));
    // tirar de las cajas apuntadas o filtradas
    const cand = new Set(pulling.keys());
    if (hovered?.mesh) cand.add(hovered);
    if (filterSet) for (const r of filterSet) if (r.mesh) cand.add(r);
    for (const rec of cand) {
      if (rec === picked || returning.has(rec)) continue;
      const want = (rec === hovered ? .55 : 0) + (filterSet?.has(rec) ? .35 : 0);
      let a = pulling.get(rec) ?? 0;
      a += (want - a) * Math.min(1, dt * (reduceMotion ? 30 : 10)); if (Math.abs(a - want) < .002) a = want;
      if (a > 0) { proxyOn(rec); pulledPos(rec, a, rec.mesh.position); pulling.set(rec, a); }
      else { pulling.delete(rec); rec.mesh.position.copy(rec.home.p); if (!needsProxy(rec)) proxyOff(rec); }
    }
    // caja cogida: sale del cubo y vuela a la cámara
    if (picked?.mesh && fly) {
      const m = picked.mesh, par = m.parent; par.updateWorldMatrix(true, false);
      fly.t = Math.min(1, fly.t + dt / (reduceMotion ? .25 : .8));
      const k = ease(fly.t), out = pulledPos(picked, 1.6, _a);
      spin.yaw += spin.vy * dt; spin.pitch += spin.vp * dt; spin.vy *= Math.pow(.04, dt); spin.vp *= Math.pow(.04, dt);
      if (!dragging) spin.pitch += -spin.pitch * Math.min(1, dt * .8);
      if (k < .25) {
        const s = k / .25; m.position.lerpVectors(fly.p0, out, s); m.quaternion.slerpQuaternions(fly.q0, picked.home.q, s);
      } else {
        if (!fly.from) { fly.from = out.clone().applyMatrix4(par.matrixWorld); fly.fromQ = par.getWorldQuaternion(new THREE.Quaternion()).multiply(picked.home.q); }
        const target = holdPoint(picked, _p);
        const q = presentQuat(picked, _q);
        if (!reduceMotion) { target.y += Math.sin(time * 1.6) * .006; q.multiply(_bob.setFromEuler(_eu.set(Math.sin(time * .7) * .04, Math.sin(time * .5) * .06, 0))); }
        const s = (k - .25) / .75;
        _wp.lerpVectors(fly.from, target, s); _wp.y += Math.sin(s * Math.PI) * .05;
        _fq.slerpQuaternions(fly.fromQ, q, s);
        m.position.copy(par.worldToLocal(_wp));
        m.quaternion.copy(par.getWorldQuaternion(_wq).invert().multiply(_fq));
      }
    }
    // vuelta a su sitio
    for (const rec of returning) {
      const m = rec.mesh, R = rec.ret;
      R.t = Math.min(1, R.t + dt / (reduceMotion ? .2 : .6));
      const k = ease(R.t), out = pulledPos(rec, 1.6, _a);
      if (k < .75) { const s = k / .75; m.position.lerpVectors(R.p, out, s); m.quaternion.slerpQuaternions(R.q, rec.home.q, s); }
      else { pulledPos(rec, 1.6 * (1 - (k - .75) / .25), m.position); m.quaternion.copy(rec.home.q); }
      if (R.t >= 1) { returning.delete(rec); m.position.copy(rec.home.p); m.quaternion.copy(rec.home.q); if (!needsProxy(rec)) proxyOff(rec); }
    }
    room?.update(time);
    if (matchEdges.length) matchMat.opacity = reduceMotion ? .8 : .55 + Math.sin(time * 3) * .3;
  }

  // ── punteros
  let dragging = false, down = null, lastX = 0, lastY = 0;
  function setNdcFromEvent(e) { const r = dom.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ui?.tipAt(e.clientX - r.left, e.clientY - r.top); }
  if (dom) {
    on(dom, 'pointerdown', (e) => {
      down = { x: e.clientX, y: e.clientY }; lastX = e.clientX; lastY = e.clientY;
      if (picked?.mesh) { dragging = true; try { dom.setPointerCapture(e.pointerId); } catch { /* sin captura */ } }
    });
    on(dom, 'pointermove', (e) => {
      if (pointerMode === 'mouse' && e.pointerType === 'mouse') setNdcFromEvent(e);
      if (down && dragging && picked) {
        const dx = e.clientX - lastX, dy = e.clientY - lastY; lastX = e.clientX; lastY = e.clientY;
        spin.yaw += dx * .01; spin.pitch = clamp(spin.pitch + dy * .01, -1.3, 1.3); spin.vy = dx * .6; spin.vp = dy * .3;
      }
    });
    on(dom, 'pointerleave', () => { if (pointerMode === 'mouse') ndc.set(-9, -9); });
    on(dom, 'pointercancel', () => { dragging = false; down = null; });
    on(dom, 'pointerup', (e) => {
      const wasDrag = down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6;
      dragging = false;
      if (!down) return; down = null;
      if (!wasDrag && !orbit?.moved) {
        if (pointerMode === 'mouse') {
          setNdcFromEvent(e);
          const rec = castAt(ndc);
          if (picked) { if (rec && rec !== picked) pick(rec); else if (!rec) drop(); }
          else if (rec) pick(rec);
        } else if (opts.clickToPick !== false && !picked && hovered) pick(hovered);
      }
      if (e.pointerType !== 'mouse' && pointerMode === 'mouse') ndc.set(-9, -9);   // en táctil no queda "hover"
    });
    on(dom, 'wheel', (e) => { if (!picked?.mesh) return; e.preventDefault(); holdZoom = clamp(holdZoom * Math.pow(1.0012, e.deltaY), .55, 1.8); }, { passive: false });
  }
  on(window, 'keydown', (e) => {
    if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
    if (!picked) return;
    if (e.key === 'Escape') drop();
    else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') step(e.key === 'ArrowRight' ? 1 : -1);
  });
  function step(dir) {
    if (!picked) return; const list = byCell.get(picked.cellKey); const i = list.indexOf(picked);
    pick(list[(i + dir + list.length) % list.length]);
  }

  // ── controles de órbita propios (solo modo autónomo)
  if (standalone) {
    orbit = makeOrbit(camera, dom, () => !!picked, on);
    orbit.set({ target: new THREE.Vector3(0, 1.02, 0), dist: 4.3, yaw: 0, pitch: .06 });
  }

  // ── interfaz
  const ui = uiOn ? makeUI() : null;
  function makeUI() {
    if (!cssUsers++) { cssEl = document.createElement('style'); cssEl.id = 'kx-style'; cssEl.textContent = CSS; document.head.appendChild(cssEl); }
    const el = document.createElement('div'); el.className = 'kx-ui'; container.appendChild(el);
    const tip = document.createElement('div'); tip.className = 'kx-tip'; el.appendChild(tip);
    const center = document.createElement('div'); center.className = 'kx-center'; el.appendChild(center);
    const card = document.createElement('aside'); card.className = 'kx-card'; card.hidden = true; card.setAttribute('aria-live', 'polite'); card.setAttribute('aria-label', t('ficha', 'Ficha de la pieza')); el.appendChild(card);
    // que las teclas de la ficha y del buscador no muevan al jugador de la nave
    const trap = (e) => { e.stopPropagation(); if (e.key === 'Escape') { if (e.target.value) e.target.blur(); else if (picked) drop(); } };
    card.addEventListener('keydown', (e) => { trap(e); if (!/input/i.test(e.target.tagName) && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) step(e.key === 'ArrowRight' ? 1 : -1); });
    const nBooks = items.filter((i) => i.bookish).length, nBoxes = items.filter((i) => !i.prop).length - nBooks;
    if (opts.search !== false) {
      const search = document.createElement('section'); search.className = 'kx-search'; search.setAttribute('aria-label', t('buscador', 'Buscador de las Kallax'));
      const F = [['postit', tx('filtro.postit', 'Con pósit'), (i) => i.postit], ['doubt', tx('filtro.dudas', 'Dudas'), (i) => i.doubt], ['dot', tx('filtro.pegatinas', 'Pegatinas'), (i) => i.dot], ['book', tx('filtro.libros', 'Libros'), (i) => i.bookish]];
      search.innerHTML = `<button class="kx-collapse" aria-expanded="true" aria-label="${tx('plegar', 'Plegar el buscador')}">−</button><h1>${tx('titulo', 'Sala de juegos · Las Kallax')}</h1>
        <p>${tx('resumen', '{cajas} cajas y {libros} libros, cubo a cubo', { cajas: nBoxes, libros: nBooks })}</p>
        <div class="kx-body"><input id="kx-buscar" type="search" placeholder="${tx('buscar', 'Buscar un juego…')}" aria-label="${tx('buscar', 'Buscar un juego…')}" autocomplete="off">
        <div class="kx-filters">${F.map(([k, l, f]) => `<button data-f="${k}" aria-pressed="false">${l} · ${items.filter(f).length}</button>`).join('')}</div>
        <div class="kx-res" role="list"></div>
        ${orbit ? `<div class="kx-tools"><button class="kx-btn sm" data-home>${tx('vista', 'Vista general')}</button></div>` : ''}</div>`;
      el.appendChild(search);
      search.addEventListener('keydown', trap);
      const inp = search.querySelector('input'), res = search.querySelector('.kx-res'), col = search.querySelector('.kx-collapse');
      const setMin = (min) => { search.classList.toggle('min', min); col.textContent = min ? '+' : '−'; col.setAttribute('aria-expanded', String(!min)); col.setAttribute('aria-label', min ? t('desplegar', 'Desplegar el buscador') : t('plegar', 'Plegar el buscador')); };
      if (container.clientWidth <= 720) setMin(true);
      let activeF = null;
      const render = () => {
        const q = norm(inp.value.trim());
        const fn = activeF ? F.find((f) => f[0] === activeF)[2] : null;
        const list = q || fn ? items.filter((i) => (!q || norm(i.name).includes(q)) && (!fn || fn(i))) : [];
        const was = !!filterSet; setFilter(q || fn ? list : null);
        if (orbit && !was && filterSet) orbit.overview();
        res.innerHTML = (q || fn) && !list.length ? `<small style="padding:6px 8px">${tx('nada', 'Nada con ese nombre en las Kallax.')}</small>`
          : list.slice(0, 60).map((i) => `<button data-id="${esc(i.id)}" role="listitem">${esc(i.name)}<small>${esc(i.kallax.replace('Kallax ', 'K'))} · ${esc(i.cell)}</small></button>`).join('') + (list.length > 60 ? `<small style="padding:6px 8px">${tx('mas', 'y {n} más…', { n: list.length - 60 })}</small>` : '');
      };
      inp.addEventListener('input', render);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { const b = res.querySelector('button'); if (b) b.click(); } });
      search.querySelector('.kx-filters').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; activeF = activeF === b.dataset.f ? null : b.dataset.f; search.querySelectorAll('.kx-filters button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.f === activeF))); render(); });
      res.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) select(b.dataset.id); });
      col.addEventListener('click', () => setMin(!search.classList.contains('min')));
      search.querySelector('[data-home]')?.addEventListener('click', () => { if (picked) drop(); orbit.home(); });
    }
    card.addEventListener('click', (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const a = b.dataset.act;
      if (a === 'close') drop(); else if (a === 'next') step(1); else if (a === 'prev') step(-1); else if (a === 'go') select(b.dataset.id);
      else if (a === 'copy' && picked) {
        const inp = card.querySelector('#kx-respuesta'), msg = card.querySelector('.kx-copied'), v = inp.value.trim();
        if (!v) { msg.textContent = t('escribePrimero', 'Escribe primero qué es.'); inp.focus(); return; }
        const text = `Duda ${picked.doubt} (${picked.name}): ${v}`;
        const fallback = () => { inp.value = text; inp.select(); msg.textContent = t('copiaManual', 'Copia el texto seleccionado y pégalo en el chat.'); };
        try { navigator.clipboard.writeText(text).then(() => { msg.textContent = t('copiada', 'Copiada. Pégala en el chat del proyecto.'); }, fallback); } catch { fallback(); }
      }
    });
    let hideT;
    return {
      hover(rec) {
        if (pointerMode === 'center') { center.style.display = rec && !picked ? 'block' : 'none'; if (rec) center.innerHTML = `${esc(rec.name)} <small style="opacity:.6">· ${esc(opts.actionHint || t('coger', 'clic para cogerlo'))}</small>`; return; }
        tip.style.display = rec && !picked ? 'block' : 'none';
        if (rec) tip.innerHTML = `${esc(rec.name)}<small>${esc(rec.kallax.replace('Kallax ', 'K'))} · ${esc(rec.cell)}</small>`;
        if (dom) dom.style.cursor = rec ? 'pointer' : '';
      },
      tipAt(x, y) { tip.style.left = x + 'px'; tip.style.top = y + 'px'; },
      open(rec) {
        clearTimeout(hideT); tip.style.display = 'none'; center.style.display = 'none';
        const mates = byCell.get(rec.cellKey) || [];
        const fam = items.filter((i) => i !== rec && !i.prop && i.family.length > 2 && i.family === rec.family).slice(0, 8);
        card.innerHTML = `
          <div class="kx-code">${tx('fichaCarga', 'FICHA DE CARGA')} · ${esc(rec.id)}</div>
          <h2>${esc(rec.name)}</h2>
          <div class="kx-chips"><span class="kx-chip">${rec.type}</span>${rec.dot ? `<span class="kx-chip"><i class="kx-dot" style="color:${dotColor(rec.dot)}">●</i> ${esc(rec.dot)}</span>` : ''}${rec.postit ? `<span class="kx-chip pos">${tx('chip.postit', 'pósit')}</span>` : ''}${rec.doubt ? `<span class="kx-chip q">${tx('chip.duda', 'duda nº {n}', { n: rec.doubt })}</span>` : ''}</div>
          <div class="kx-row"><b>${tx('donde', 'Dónde está')}</b>${esc(rec.kallax)}${rec.kallaxNick ? ` (${esc(rec.kallaxNick)})` : ''} · ${esc(rec.cell)}${rec.place ? `<br><span style="opacity:.75">${esc(rec.place[0].toUpperCase() + rec.place.slice(1))}</span>` : ''}</div>
          ${rec.postit ? `<div class="kx-row"><b>${tx('postit', 'Lo que pone el pósit')}</b><span class="kx-postit">${esc(rec.postit)}</span></div>` : ''}
          ${rec.dot ? `<div class="kx-row"><b>${tx('pegatina', 'Pegatina de color')}</b><i class="kx-dot" style="color:${dotColor(rec.dot)}">●</i> ${esc(rec.dot)} <span style="opacity:.65">${tx('jugadores', '(¿jugadores ideales?)')}</span></div>` : ''}
          ${rec.doubt ? `<div class="kx-row"><b>${tx('duda', 'Duda pendiente · nº {n}', { n: rec.doubt })}</b><div class="kx-doubt">${esc(rec.doubtText || '')}
            <label for="kx-respuesta">${tx('sabes', '¿Sabes qué es?')}</label>
            <div class="kx-answer"><input id="kx-respuesta" type="text" autocomplete="off" placeholder="${tx('escribe', 'Escribe qué es')}"><button class="kx-btn sm" data-act="copy">${tx('copiar', 'Copiar')}</button></div>
            <span class="kx-copied" aria-live="polite"></span></div></div>` : ''}
          ${fam.length ? `<div class="kx-row"><b>${tx('familia', 'De la misma familia')}</b><div class="kx-list">${fam.map((i) => `<button data-act="go" data-id="${esc(i.id)}">${esc(i.name)} <span style="opacity:.5;font-size:12px">· ${esc(i.kallax.replace('Kallax ', 'K'))} ${esc(i.cell)}</span></button>`).join('')}</div></div>` : ''}
          <div class="kx-row"><b>${tx('cubo', 'En el mismo cubo · {n}', { n: mates.length })}</b><div class="kx-list">${mates.map((i) => `<button data-act="go" data-id="${esc(i.id)}"${i === rec ? ' class="cur" aria-current="true"' : ''}>${esc(i.name)}</button>`).join('')}</div></div>
          <div class="kx-actions"><button class="kx-btn main" data-act="close">${tx('devolver', 'Devolver a la Kallax')}</button>${mates.length > 1 ? `<button class="kx-btn" data-act="prev" aria-label="${tx('anterior', 'Anterior del cubo')}">‹</button><button class="kx-btn" data-act="next" aria-label="${tx('siguiente', 'Siguiente del cubo')}">›</button>` : ''}</div>
          <div class="kx-hint">${rec.mesh ? tx('ayuda', 'Arrastra para girarla · rueda para acercarla · ← → recorren el cubo · Esc la devuelve') : tx('cerrar', 'Esc para cerrar')}</div>`;
        card.hidden = false; el.classList.add('picking'); requestAnimationFrame(() => card.classList.add('on'));
        card.scrollTop = 0;
      },
      close() { card.classList.remove('on'); el.classList.remove('picking'); hideT = setTimeout(() => { card.hidden = true; }, 350); },
      dispose() { clearTimeout(hideT); el.remove(); if (!--cssUsers) { cssEl?.remove(); cssEl = null; } },
    };
  }

  function setFilter(list) {
    for (const e of matchEdges) e.removeFromParent(); matchEdges.length = 0;
    const prev = filterSet;
    filterSet = list ? new Set(list.filter((r) => r.mesh).slice(0, 150)) : null;
    if (prev) for (const r of prev) if (!needsProxy(r) && !pulling.has(r)) proxyOff(r);
    if (!filterSet) return;
    for (const rec of filterSet) {
      proxyOn(rec);
      const e = new THREE.LineSegments(edgeGeo, matchMat); e.scale.set(rec.dims.w + .003, rec.dims.h + .003, rec.dims.d + .003); rec.mesh.add(e); matchEdges.push(e);
    }
  }

  function resolve(q) {
    if (!q) return null;
    if (typeof q === 'object') return items.find((i) => i.id === q.id) || null;
    const byId = items.find((i) => i.id === q); if (byId) return byId;
    const n = norm(String(q)); return items.find((i) => norm(i.name) === n) || items.find((i) => norm(i.name).includes(n)) || null;
  }
  function select(q) {
    const rec = resolve(q); if (!rec) return null;
    if (orbit && rec.mesh) {
      rec.kg.updateWorldMatrix(true, false);
      const wp = rec.home.p.clone().applyMatrix4(rec.kg.matrixWorld);
      orbit.flyTo(new THREE.Vector3(wp.x, wp.y, 0), camera.aspect < .8 ? 3.4 : 1.7);
      later(() => pick(rec), reduceMotion ? 0 : 380);
    } else pick(rec);
    return pub(rec);
  }
  const pub = (r) => ({ id: r.id, name: r.name, type: r.type, kallax: r.kallax, cell: r.cell, place: r.place, postit: r.postit, dot: r.dot, doubt: r.doubt, doubtText: r.doubtText, book: r.bookish, prop: r.prop });

  // ── tamaño y bucle autónomo
  function resize() {
    const w = container.clientWidth || innerWidth, h = container.clientHeight || innerHeight;
    renderer.setSize(w, h, false); renderer.domElement.style.width = w + 'px'; renderer.domElement.style.height = h + 'px';
    camera.aspect = w / h; camera.updateProjectionMatrix(); composer?.setSize(w, h);
    orbit?.fit(camera.aspect);
  }
  let ro;
  if (standalone) {
    ro = new ResizeObserver(resize); ro.observe(container); resize();
    let last = performance.now();
    // si el aparato va por debajo de ~25 fps, baja la resolución de medio en medio (nunca por debajo de 1).
    // El umbral deja fuera los 30 fps fijos del modo ahorro de batería, que no son falta de potencia.
    let adapt = 4, seen = 0, slow = 0, span = 0;
    const adaptPR = (dt) => {
      if (!adapt || !(dt > 0 && dt < 2) || document.hidden) return;   // > 2 s: volvía de otra pestaña
      seen++; span += dt; if (dt > .04) slow++;
      if (seen < 90 && span < 3) return;                                 // ventana de 90 frames o 3 s
      if (slow > seen / 2 && pr > 1) { pr = Math.max(1, pr - .5); renderer.setPixelRatio(pr); composer?.setPixelRatio?.(pr); resize(); } else adapt--;
      seen = slow = 0; span = 0;
    };
    const loop = (t) => { raf = requestAnimationFrame(loop); const dt = (t - last) / 1000; last = t; update(dt); composer ? composer.render() : renderer.render(scene, camera); adaptPR(dt); };
    raf = requestAnimationFrame(loop);
  }

  let disposed = false;
  function dispose() {
    if (disposed) return; disposed = true;
    cancelAnimationFrame(raf); ro?.disconnect();
    for (const id of timers) clearTimeout(id); timers.clear();
    listeners.forEach((f) => f()); ui?.dispose();
    root.removeFromParent();
    for (const b of [frameB, orgB, barB, ledB, postitB, ...itemBatches.values()]) b.dispose();
    for (const d of disposables) d.dispose?.();
    for (const m of mats) { m.map?.dispose?.(); m.dispose(); }
    atlas.dispose();
    if (standalone) { room?.dispose(); composer?.dispose?.(); renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove(); }
  }

  return {
    group: root,
    get items() { return items.map(pub); },
    size: { width: data.kallax.length * KW + (data.kallax.length - 1) * GAP, height: KH, depth: KD },
    quality: qualityName, listo,
    update, dispose, select,
    close: () => drop(),
    pickHovered: () => { if (hovered && !picked) pick(hovered); return !!picked; },
    get isOpen() { return !!picked; },
    get hovered() { return hovered ? pub(hovered) : null; },
    setPointer(x, y) { ndc.set(x, y); },
    highlight: (q) => setFilter(q ? items.filter((i) => norm(i.name).includes(norm(String(q)))) : null),
    stats: () => ({ piezas: items.length, sueltas: proxied.size, lotes: 5 + itemBatches.size, calidad: qualityName, ...(standalone ? { resolucion: pr } : {}) }),
    renderer, scene, camera,
  };
}

// ───────────────────────────── órbita mínima (sin addons)
function makeOrbit(camera, dom, busy, on) {
  const s = { target: new THREE.Vector3(), dist: 4, yaw: 0, pitch: 0 }, g = { target: new THREE.Vector3(), dist: 4, yaw: 0, pitch: 0 };
  const ptrs = new Map(); let pinch = 0; const o = { moved: false };
  let minD = 1.1, maxD = 6.5, homeD = 4.3;
  on(dom, 'pointerdown', (e) => { ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }); o.moved = false; if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); } });
  on(dom, 'pointermove', (e) => {
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (Math.hypot(p.x - p.sx, p.y - p.sy) > 6) o.moved = true;
    if (busy()) return;
    if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) g.dist = clamp(g.dist * pinch / d, minD, maxD); pinch = d; return; }
    if (e.buttons === 2 || e.shiftKey) {   // desplazar
      const k = g.dist * .0012, right = new THREE.Vector3(Math.cos(g.yaw), 0, -Math.sin(g.yaw));
      g.target.addScaledVector(right, -dx * k); g.target.y = clamp(g.target.y + dy * k, .2, 2.3); g.target.x = clamp(g.target.x, -2, 2);
    } else { g.yaw = clamp(g.yaw - dx * .005, -1.25, 1.25); g.pitch = clamp(g.pitch + dy * .004, -.35, .9); }
  });
  const up = (e) => { ptrs.delete(e.pointerId); if (ptrs.size < 2) pinch = 0; };
  on(dom, 'pointerup', up); on(dom, 'pointercancel', up);
  on(dom, 'contextmenu', (e) => e.preventDefault());
  on(dom, 'wheel', (e) => { if (busy()) return; e.preventDefault(); g.dist = clamp(g.dist * Math.pow(1.0012, e.deltaY), minD, maxD); }, { passive: false });
  o.set = (v) => { g.target.copy(v.target); g.dist = v.dist; g.yaw = v.yaw; g.pitch = v.pitch; s.target.copy(v.target); s.dist = v.dist; s.yaw = v.yaw; s.pitch = v.pitch; };
  o.flyTo = (t, d) => { g.target.copy(t); g.dist = d; g.yaw = clamp(g.yaw, -.5, .5); g.pitch = .05; };
  o.overview = () => { g.target.set(0, 1.02, 0); g.dist = Math.max(g.dist, homeD); g.yaw = 0; g.pitch = .06; };
  o.home = () => { g.target.set(0, 1.02, 0); g.dist = homeD; g.yaw = 0; g.pitch = .06; };
  o.fit = (aspect) => { const portrait = aspect < .8; maxD = portrait ? 9 : 6.5; homeD = portrait ? 7.6 : 4.3; if (portrait && g.dist < 6) { g.dist = homeD; s.dist = homeD; } };
  o.update = (dt) => {
    const k = 1 - Math.pow(.002, dt);
    s.target.lerp(g.target, k); s.dist += (g.dist - s.dist) * k; s.yaw += (g.yaw - s.yaw) * k; s.pitch += (g.pitch - s.pitch) * k;
    camera.position.set(s.target.x + Math.sin(s.yaw) * Math.cos(s.pitch) * s.dist, s.target.y + Math.sin(s.pitch) * s.dist, s.target.z + Math.cos(s.yaw) * Math.cos(s.pitch) * s.dist);
    camera.lookAt(s.target);
  };
  return o;
}

// ───────────────────────────── bodega de la nave (solo modo autónomo)
function buildRoom(scene, mats, disposables) {
  const M = (o) => { const m = new THREE.MeshStandardMaterial(o); mats.add(m); return m; };
  const G = (geo) => { disposables.add(geo); return geo; };
  const g = new THREE.Group(); scene.add(g);
  // suelo con rejilla suave
  const fc = document.createElement('canvas'); fc.width = fc.height = 512; const f = fc.getContext('2d');
  f.fillStyle = '#17102a'; f.fillRect(0, 0, 512, 512); f.strokeStyle = 'rgba(160,120,255,.22)'; f.lineWidth = 3; f.strokeRect(0, 0, 512, 512);
  f.strokeStyle = 'rgba(160,120,255,.07)'; f.lineWidth = 1; for (let i = 64; i < 512; i += 64) { f.beginPath(); f.moveTo(i, 0); f.lineTo(i, 512); f.moveTo(0, i); f.lineTo(512, i); f.stroke(); }
  const ft = new THREE.CanvasTexture(fc); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(8, 8); ft.colorSpace = THREE.SRGBColorSpace; ft.anisotropy = 8; disposables.add(ft);
  const floor = new THREE.Mesh(G(new THREE.PlaneGeometry(16, 16)), M({ map: ft, roughness: .35, metalness: .6 })); floor.rotation.x = -Math.PI / 2; g.add(floor);
  // sombra de contacto bajo las Kallax
  const sc0 = document.createElement('canvas'); sc0.width = 256; sc0.height = 64; const s0 = sc0.getContext('2d');
  const sg = s0.createRadialGradient(128, 32, 4, 128, 32, 128); sg.addColorStop(0, 'rgba(0,0,0,.75)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
  s0.fillStyle = sg; s0.fillRect(0, 0, 256, 64);
  const st0 = new THREE.CanvasTexture(sc0); disposables.add(st0);
  const shadowM = new THREE.MeshBasicMaterial({ map: st0, transparent: true, depthWrite: false }); mats.add(shadowM);
  const shadow = new THREE.Mesh(G(new THREE.PlaneGeometry(4.6, 1.1)), shadowM); shadow.rotation.x = -Math.PI / 2; shadow.position.set(0, .002, 0); g.add(shadow);
  // pared trasera con paneles
  const wc = document.createElement('canvas'); wc.width = 1024; wc.height = 512; const w = wc.getContext('2d');
  w.fillStyle = '#1d1533'; w.fillRect(0, 0, 1024, 512);
  for (let x = 0; x < 1024; x += 128) { w.fillStyle = 'rgba(0,0,0,.25)'; w.fillRect(x, 0, 3, 512); w.fillStyle = 'rgba(255,255,255,.035)'; w.fillRect(x + 3, 0, 2, 512); }
  w.fillStyle = 'rgba(0,0,0,.3)'; w.fillRect(0, 170, 1024, 4); w.fillRect(0, 400, 1024, 4);
  const wt = new THREE.CanvasTexture(wc); wt.colorSpace = THREE.SRGBColorSpace; wt.wrapS = THREE.RepeatWrapping; wt.repeat.set(2, 1); disposables.add(wt);
  const wallM = M({ map: wt, roughness: .8, metalness: .3 });
  const wall = new THREE.Mesh(G(new THREE.PlaneGeometry(12, 4.2)), wallM); wall.position.set(0, 2.1, -.3); g.add(wall);
  for (const s of [-1, 1]) { const sw = new THREE.Mesh(G(new THREE.PlaneGeometry(8, 4.2)), wallM); sw.position.set(s * 4.6, 2.1, 3.6); sw.rotation.y = -s * Math.PI / 2; g.add(sw); }
  // ojos de buey con estrellas y un planeta
  const pc = document.createElement('canvas'); pc.width = pc.height = 512; const s2 = pc.getContext('2d');
  const bg = s2.createRadialGradient(256, 256, 20, 256, 256, 360); bg.addColorStop(0, '#2a1458'); bg.addColorStop(1, '#05020c'); s2.fillStyle = bg; s2.fillRect(0, 0, 512, 512);
  const rr = rng(42); for (let i = 0; i < 500; i++) { s2.fillStyle = `rgba(255,255,255,${rr()})`; s2.fillRect(rr() * 512, rr() * 512, rr() * 1.8, rr() * 1.8); }
  const st = new THREE.CanvasTexture(pc); st.colorSpace = THREE.SRGBColorSpace; st.wrapS = THREE.RepeatWrapping; disposables.add(st);
  const portM = new THREE.MeshBasicMaterial({ map: st, toneMapped: false }); mats.add(portM);
  const ringM = M({ color: 0x3b3260, metalness: .8, roughness: .35 });
  for (const x of [-2.75, 2.75]) {
    const disc = new THREE.Mesh(G(new THREE.CircleGeometry(.55, 48)), portM); disc.position.set(x, 2.25, -.29); g.add(disc);
    const ring = new THREE.Mesh(G(new THREE.TorusGeometry(.58, .05, 12, 48)), ringM); ring.position.set(x, 2.25, -.27); g.add(ring);
  }
  const planet = new THREE.Mesh(G(new THREE.SphereGeometry(.17, 32, 16)), M({ color: 0xa57dff, roughness: 1, emissive: 0x2a1060 }));
  planet.position.set(2.85, 2.38, -.31); planet.scale.z = .1; g.add(planet);
  // tiras de luz en el suelo
  const stripM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xc4a8ff).multiplyScalar(1.4), toneMapped: false }); mats.add(stripM);
  for (const x of [-3.84, 3.84]) { const p = new THREE.Mesh(G(new THREE.BoxGeometry(.04, .03, 1.6)), stripM); p.position.set(x, .015, 1.1); g.add(p); }
  // luces
  g.add(new THREE.HemisphereLight(0xb9a6ff, 0x1a1030, .6));
  // luz principal lejana: la caja que tienes en la mano recibe casi la misma luz que el mueble (no se quema)
  const key = new THREE.DirectionalLight(0xfff1e6, 1.7); key.position.set(1.2, 4.5, 6); key.target.position.set(0, 1, 0); g.add(key, key.target);
  const pool = new THREE.SpotLight(0xfff1e6, 32, 0, .42, .65, 1.6); pool.position.set(1.2, 6, 7.5); pool.target.position.set(0, .9, 0); g.add(pool, pool.target);
  const fill = new THREE.PointLight(0x9b7bff, 5, 0, 1.6); fill.position.set(-2.6, 1.4, 2.2); g.add(fill);
  const fill2 = new THREE.PointLight(0x6ad5ff, 2.5, 0, 1.6); fill2.position.set(2.8, .8, 2.4); g.add(fill2);
  return {
    update(t) { st.offset.x = (t * .004) % 1; planet.rotation.y = t * .1; },
    dispose() { g.removeFromParent(); },
  };
}

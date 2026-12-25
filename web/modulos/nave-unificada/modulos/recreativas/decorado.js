/**
 * Decorado de la sala recreativa: cuatro carteles de viaje, la máquina de refrescos y la pinza de peluches.
 * Los peluches que ganas en la pinza se quedan en el sofá (localStorage 'malkevnia:recreativas:peluches').
 *
 *   const d = yield* crearDecorado({ grupo, mats, W, D, azar, disponer, alAviso });
 *   d.colisiones   // cajas locales [x0, z0, x1, z1]
 *   d.extras       // [{ id, x, z, r, label, run }] en coordenadas locales
 *   d.actualizar(dt)
 */
import * as THREE from 'three';
import { lienzo, texturaDe, fijar, colorear, colorSeguro, unir, tubo } from './piezas.js';
import { rgba, crearSonido, asegurarAudio, limitar } from './nucleo.js';

const TITULO = '"Orbitron", "Exo 2", system-ui, sans-serif';
const RETRO = '"VT323", "JetBrains Mono", ui-monospace, monospace';
const TAU = Math.PI * 2;

/* ------------------------------------------------------------------ carteles de viaje */

const degradado = (g, x0, y0, x1, y1, ...paradas) => { const d = g.createLinearGradient(x0, y0, x1, y1); paradas.forEach(([p, c]) => d.addColorStop(p, c)); return d; };
const disco = (g, x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const poligono = (g, pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
function estrellas(g, azar, n, w, h, c = '#fff') { g.fillStyle = c; for (let i = 0; i < n; i++) { const s = azar() < 0.12 ? 3 : 1.6; g.globalAlpha = 0.35 + azar() * 0.65; g.fillRect(azar() * w, azar() * h, s, s); } g.globalAlpha = 1; }

function opalia(g, w, h, azar) {
  g.fillStyle = degradado(g, 0, 0, 0, h, [0, '#1d0d47'], [0.5, '#6d349a'], [0.78, '#f583b6'], [1, '#ffd3a6']); g.fillRect(0, 0, w, h);
  estrellas(g, azar, 70, w, h * 0.55);
  const cx = 226, cy = 232, r = 116, inc = -0.3;
  const anillos = [[1.32, '#ffe6c9'], [1.42, '#f6a6d0'], [1.5, '#ffe6c9'], [1.6, '#b98af0'], [1.72, '#ffd0e6'], [1.8, '#8affc1'], [1.9, '#f6a6d0']];
  const media = delante => { g.save(); g.translate(cx, cy); g.rotate(inc); for (const [k, c] of anillos) { g.strokeStyle = c; g.lineWidth = 8; g.globalAlpha = 0.92; g.beginPath(); g.ellipse(0, 0, r * k, r * k * 0.25, 0, delante ? 0 : Math.PI, delante ? Math.PI : TAU); g.stroke(); } g.restore(); };
  media(false);
  g.save(); g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.clip();
  g.translate(cx, cy); g.rotate(inc);
  ['#e6fff2', '#a9f0cf', '#d2fbe6', '#7fdcb6', '#bff6db', '#5cc4a2', '#96e8c6', '#46a98d'].forEach((c, i) => { g.fillStyle = c; g.fillRect(-r, -r + i * r / 4, r * 2, r / 4 + 1); });
  g.fillStyle = 'rgba(40,14,86,.42)'; g.beginPath(); g.arc(0, 0, r + 1, 0, TAU); g.arc(-34, -30, r * 1.06, 0, TAU, true); g.fill('evenodd');
  g.restore();
  media(true);
  // la corredora y su estela sobre el anillo exterior
  g.save(); g.translate(cx, cy); g.rotate(inc);
  for (let i = 0; i < 26; i++) { const a = Math.PI * 0.62 + i * 0.022; g.globalAlpha = 1 - i / 26; g.fillStyle = i < 6 ? '#fff' : '#ff6ad5'; g.beginPath(); g.arc(Math.cos(a) * r * 1.99, Math.sin(a) * r * 0.5 - 4, 5 - i * 0.16, 0, TAU); g.fill(); }
  g.globalAlpha = 1; g.translate(Math.cos(Math.PI * 0.6) * r * 1.99, Math.sin(Math.PI * 0.6) * r * 0.5 - 4); g.rotate(0.12);
  poligono(g, [[30, 2], [-8, -11], [-2, 0], [-10, 12]], '#ffffff'); poligono(g, [[12, 1], [-4, -5], [-2, 5]], '#1d0d47');
  g.restore();
  // tribunas en primer plano
  for (const [x, y, an, al] of [[0, 430, 96, 120], [70, 462, 80, 90], [322, 440, 116, 110], [276, 474, 70, 80]]) {
    poligono(g, [[x, h], [x, y], [x + an * 0.5, y - 26], [x + an, y], [x + an, h]], '#2a0f52');
    for (let i = 0; i < 26; i++) { g.fillStyle = azar() < 0.5 ? '#ffd3a6' : '#ff9ac8'; g.globalAlpha = 0.85; g.fillRect(x + 7 + azar() * (an - 16), y + 8 + azar() * (al - 24), 4, 3); }
    g.globalAlpha = 1;
  }
}

function izaro(g, w, h, azar) {
  g.fillStyle = degradado(g, 0, 0, 0, h, [0, '#06122f'], [0.6, '#15406f'], [1, '#2f86a8']); g.fillRect(0, 0, w, h);
  estrellas(g, azar, 80, w, h);
  g.save(); g.translate(336, 104);
  for (let i = 0; i < 28; i++) { g.rotate(TAU / 28); g.fillStyle = i % 2 ? 'rgba(255,196,120,.30)' : 'rgba(255,196,120,.14)'; g.beginPath(); g.moveTo(0, 0); g.lineTo(420, -20); g.lineTo(420, 20); g.fill(); }
  disco(g, 0, 0, 62, '#ff9d5c'); disco(g, 0, 0, 50, '#ffc27a'); disco(g, 0, 0, 37, '#ffe9bf');
  g.restore();
  const roca = (x, y, r, giro) => {
    const n = 10, pts = Array.from({ length: n }, (_, i) => { const a = giro + i * TAU / n, k = r * (0.8 + azar() * 0.28); return [x + Math.cos(a) * k, y + Math.sin(a) * k * 0.92]; });
    poligono(g, pts, '#27406b');
    g.save(); g.beginPath(); pts.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); g.closePath(); g.clip();
    disco(g, x + r * 0.34, y - r * 0.36, r * 0.98, '#4f76a3'); disco(g, x + r * 0.52, y - r * 0.54, r * 0.74, '#86b4cf');
    for (let i = 0; i < 5; i++) { const cx = x + (azar() - 0.5) * r * 1.3, cy = y + (azar() - 0.5) * r * 1.3, cr = r * (0.09 + azar() * 0.12); disco(g, cx, cy, cr, '#1f3459'); disco(g, cx - cr * 0.2, cy + cr * 0.25, cr * 0.72, '#3c5f8d'); }
    g.restore();
  };
  roca(52, 196, 30, 0.4); roca(388, 262, 34, 1.1); roca(168, 118, 20, 2); roca(270, 300, 22, 0.9);
  roca(108, 396, 104, 0.2); roca(356, 452, 86, 0.7); roca(236, 496, 46, 1.6);
  // la minera y su rayo
  g.strokeStyle = 'rgba(160,250,255,.35)'; g.lineWidth = 12; g.beginPath(); g.moveTo(208, 246); g.lineTo(152, 330); g.stroke();
  g.strokeStyle = '#eaffff'; g.lineWidth = 4; g.beginPath(); g.moveTo(208, 246); g.lineTo(152, 330); g.stroke();
  for (let i = 0; i < 16; i++) { const a = azar() * TAU, l = 10 + azar() * 26; g.strokeStyle = i % 2 ? '#ffc27a' : '#eaffff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(152 + Math.cos(a) * 6, 330 + Math.sin(a) * 6); g.lineTo(152 + Math.cos(a) * l, 330 + Math.sin(a) * l); g.stroke(); }
  g.save(); g.translate(222, 226); g.rotate(-0.16);
  poligono(g, [[-44, 6], [-30, -16], [20, -20], [46, -4], [40, 12], [-34, 18]], '#ff8a5c'); poligono(g, [[-44, 6], [-34, 18], [40, 12], [46, -4]], '#c2503f');
  poligono(g, [[8, -17], [22, -19], [38, -7], [10, -5]], '#d8fbff'); g.fillStyle = '#ffe9bf'; g.fillRect(-26, -8, 22, 7);
  poligono(g, [[-20, 16], [-4, 15], [-14, 28], [-22, 28]], '#7f3240'); poligono(g, [[-44, -4], [-60, -1], [-44, 10]], '#fff2c4');
  g.restore();
}

function thalassa(g, w, h, azar) {
  g.fillStyle = degradado(g, 0, 0, 0, h * 0.7, [0, '#251a63'], [0.45, '#8a48a6'], [0.8, '#ff8d86'], [1, '#ffd69e']); g.fillRect(0, 0, w, h);
  estrellas(g, azar, 50, w, h * 0.3);
  disco(g, 128, 124, 66, '#fff0d2'); disco(g, 108, 104, 13, '#f2d9b4'); disco(g, 150, 138, 18, '#f2d9b4'); disco(g, 118, 150, 8, '#f2d9b4');
  disco(g, 322, 78, 26, '#ffc9bf'); disco(g, 314, 72, 6, '#f0aaa8');
  const ola = (y, amp, fase, largo, c, espuma) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, y + Math.sin(x / largo + fase) * amp - Math.pow(Math.max(0, Math.sin(x / largo + fase + 0.6)), 6) * amp * 0.7); g.lineTo(w, h); g.fill(); if (espuma) { g.strokeStyle = espuma; g.lineWidth = 3.5; g.beginPath(); for (let x = 0; x <= w; x += 6) { const yy = y + Math.sin(x / largo + fase) * amp - Math.pow(Math.max(0, Math.sin(x / largo + fase + 0.6)), 6) * amp * 0.7; x ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke(); } };
  ola(318, 9, 0.5, 38, '#4f8fc4'); g.fillStyle = 'rgba(255,240,210,.55)'; for (let i = 0; i < 12; i++) g.fillRect(96 + azar() * 66, 322 + i * 7, 18 + azar() * 40, 3);
  // la gran ola
  g.fillStyle = '#1f6fb0'; g.beginPath(); g.moveTo(120, h); g.bezierCurveTo(200, 440, 232, 300, 330, 222); g.bezierCurveTo(382, 184, 430, 196, w, 206); g.lineTo(w, h); g.fill();
  g.fillStyle = '#3c9bd2'; g.beginPath(); g.moveTo(200, h); g.bezierCurveTo(252, 440, 262, 330, 344, 250); g.bezierCurveTo(330, 330, 380, 372, w, 380); g.lineTo(w, h); g.fill();
  g.fillStyle = '#eafcff'; g.beginPath(); g.moveTo(330, 222); g.bezierCurveTo(372, 178, 424, 184, w, 196); g.lineTo(w, 222); g.bezierCurveTo(410, 214, 372, 218, 350, 246); g.bezierCurveTo(336, 262, 322, 262, 318, 246); g.bezierCurveTo(306, 262, 292, 254, 306, 240); g.fill();
  for (let i = 0; i < 30; i++) disco(g, 262 + azar() * 90, 210 + azar() * 70, 1.5 + azar() * 4, '#eafcff');
  ola(440, 10, 2.1, 46, '#14548f', 'rgba(234,252,255,.7)'); ola(474, 8, 4, 34, '#0e3f73', 'rgba(234,252,255,.45)');
  // la playa, con su sombrilla
  g.fillStyle = '#ffd9a0'; g.beginPath(); g.moveTo(0, h); g.lineTo(0, 474); g.bezierCurveTo(70, 468, 130, 490, 196, h); g.fill();
  g.strokeStyle = '#fff6e4'; g.lineWidth = 5; g.beginPath(); g.moveTo(74, 498); g.lineTo(58, 398); g.stroke();
  g.save(); g.translate(58, 400); g.rotate(-0.16);
  for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#fff6e4' : '#ff5d8f'; g.beginPath(); g.moveTo(0, -24); g.lineTo(-54 + i * 18, 14); g.lineTo(-36 + i * 18, 14); g.fill(); }
  g.restore();
  g.strokeStyle = '#2a1650'; g.lineWidth = 4; g.beginPath(); g.moveTo(94, 500); g.lineTo(116, 470); g.moveTo(88, 484); g.lineTo(134, 494); g.stroke();
}

function horizonte(g, w, h, azar) {
  g.fillStyle = '#08030f'; g.fillRect(0, 0, w, h);
  const cx = 218, cy = 238;
  let d = g.createRadialGradient(cx, cy, 60, cx, cy, 330); d.addColorStop(0, 'rgba(255,120,80,.55)'); d.addColorStop(0.4, 'rgba(150,40,110,.35)'); d.addColorStop(1, 'rgba(20,6,40,0)'); g.fillStyle = d; g.fillRect(0, 0, w, h);
  // la luz de las estrellas, doblada
  for (let i = 0; i < 90; i++) { const r = 150 + azar() * 330, a = azar() * TAU, l = 0.03 + 9 / r * azar(); g.strokeStyle = azar() < 0.25 ? '#ffd9a8' : '#ffffff'; g.globalAlpha = 0.3 + azar() * 0.6; g.lineWidth = 1.6; g.beginPath(); g.arc(cx, cy, r, a, a + l); g.stroke(); }
  g.globalAlpha = 1;
  const COL = ['#a02a6a', '#d8433f', '#ff7a3a', '#ffae52', '#ffe2a0', '#fff6dc'];
  const arco = (rx, ry, de, a, y0) => COL.forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 9 - i * 0.6; g.beginPath(); g.ellipse(cx, cy + y0, rx - i * 7, ry - i * 6, 0, de, a); g.stroke(); });
  arco(128, 122, Math.PI, TAU, 4);
  COL.forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 8; g.beginPath(); g.ellipse(cx, cy, 208 - i * 19, 44 - i * 5, 0, Math.PI, TAU); g.stroke(); });
  disco(g, cx, cy, 78, '#000');
  COL.forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 9; g.beginPath(); g.ellipse(cx, cy + 4, 208 - i * 19, 44 - i * 6, 0, 0, Math.PI); g.stroke(); });
  g.strokeStyle = '#fff6dc'; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy, 80, Math.PI * 1.02, Math.PI * 1.98); g.stroke();
  // trayectoria de la última lanzadera
  g.setLineDash([9, 9]); g.strokeStyle = '#7fd6ff'; g.lineWidth = 3; g.beginPath(); g.moveTo(64, 476); g.bezierCurveTo(210, 470, 420, 420, 396, 250); g.bezierCurveTo(380, 130, 300, 116, 250, 170); g.stroke(); g.setLineDash([]);
  g.save(); g.translate(58, 476); g.rotate(-0.05); poligono(g, [[34, 0], [-10, -15], [-2, 0], [-10, 15]], '#ffffff'); poligono(g, [[-6, -5], [-26, 0], [-6, 5]], '#ff6ad5'); g.restore();
}

const CARTELES = [
  { pintar: opalia, titulo: 'OPALIA', lema: 'Los anillos más rápidos del sector', tinta: '#4a1c7a' },
  { pintar: izaro, titulo: 'IZARO', lema: 'Se buscan mineros con buena puntería', tinta: '#12365f' },
  { pintar: thalassa, titulo: 'THALASSA', lema: 'Playas de marea muy, muy alta', tinta: '#0e3f73' },
  { pintar: horizonte, titulo: 'EL HORIZONTE', lema: 'Billete de ida. De vuelta no hay', tinta: '#7a1f3c' },
];
const CW = 480, CH = 720;

/** Los cuatro carteles en una sola textura de 1920 × 720. */
export function* pintarCarteles(c, semilla = 7) {
  let s = semilla; const azar = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const g = c.getContext('2d');
  for (const [i, v] of CARTELES.entries()) {
    g.save(); g.translate(i * CW, 0);
    g.beginPath(); g.rect(0, 0, CW, CH); g.clip();
    g.fillStyle = '#efe4d0'; g.fillRect(0, 0, CW, CH);
    g.save(); g.translate(22, 22); g.beginPath(); g.rect(0, 0, 436, 530); g.clip(); v.pintar(g, 436, 530, azar); g.restore();
    g.fillStyle = v.tinta; g.textAlign = 'center'; g.textBaseline = 'middle';
    let t = 74; do { g.font = `700 ${t}px ${TITULO}`; t -= 2; } while (t > 20 && g.measureText(v.titulo).width > 424);
    g.fillText(v.titulo, CW / 2, 604);
    g.font = `400 31px ${RETRO}`; g.fillText(v.lema, CW / 2, 660, 430);
    g.globalAlpha = 0.55; g.font = `400 20px ${RETRO}`; g.fillText('AGENCIA DE VIAJES · CUBIERTA 1', CW / 2, 692); g.globalAlpha = 1;
    // papel usado: dobleces, grano y bordes comidos
    g.strokeStyle = 'rgba(60,40,20,.10)'; g.lineWidth = 2; for (const y of [CH / 3, CH * 2 / 3]) { g.beginPath(); g.moveTo(0, y); g.lineTo(CW, y + 2); g.stroke(); } g.beginPath(); g.moveTo(CW / 2, 0); g.lineTo(CW / 2 + 1, CH); g.stroke();
    for (let k = 0; k < 1400; k++) { g.fillStyle = k % 2 ? 'rgba(40,20,10,.10)' : 'rgba(255,250,235,.10)'; g.fillRect(azar() * CW, azar() * CH, 1.5, 1.5); }
    g.restore();
    yield;
  }
}

/* ------------------------------------------------------------------ máquina de refrescos */

const LATAS = [['#ff5d8f', '#ffd0e0'], ['#7fd6ff', '#ffffff'], ['#ffc27a', '#6a2a10'], ['#8affc1', '#0f4a3a'], ['#b59bff', '#fff0c0']];
const SABORES = ['Zumo de Nebulosa', 'Limonada Lunar', 'Cola de Cometa', 'Té de Thalassa', 'Tónica de Púlsar'];

function pintarRefrescos(c) {
  const g = c.getContext('2d'), W = c.width, H = c.height;
  g.fillStyle = degradado(g, 0, 0, 0, H, [0, '#2aa7d8'], [0.45, '#3b4fc0'], [1, '#5a2a9a']); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 7; i++) { g.fillStyle = `rgba(255,255,255,${0.05 + i * 0.008})`; g.beginPath(); g.moveTo(-60, 250 + i * 34); g.bezierCurveTo(160, 120 + i * 30, 330, 320 + i * 20, W + 40, 60 + i * 30); g.lineTo(W + 40, 78 + i * 30); g.bezierCurveTo(330, 344 + i * 20, 160, 148 + i * 30, -60, 266 + i * 34); g.fill(); }
  // rótulo con el cometa
  g.save(); g.translate(400, 74); for (let i = 0; i < 9; i++) { g.strokeStyle = `rgba(255,255,255,${0.7 - i * 0.07})`; g.lineWidth = 5 - i * 0.4; g.beginPath(); g.moveTo(-10, i * 3 - 12); g.quadraticCurveTo(-150 - i * 10, -34 + i * 7, -360, 20 + i * 9); g.stroke(); } disco(g, 0, 0, 25, '#fff6dc'); disco(g, -4, 3, 15, '#ffc27a'); g.restore();
  g.fillStyle = '#ffffff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 66px ${TITULO}`; g.shadowColor = 'rgba(20,10,60,.8)'; g.shadowBlur = 14; g.fillText('COMETA', W / 2 - 10, 108, 420); g.shadowBlur = 0;
  g.font = `400 32px ${RETRO}`; g.fillStyle = '#eafcff'; g.fillText('FRÍO DE VERDAD: −270 °C', W / 2, 162);
  // escaparate
  const x0 = 34, y0 = 196, vw = 336, vh = 640;
  g.fillStyle = '#0a0f2c'; g.beginPath(); g.roundRect(x0 - 8, y0 - 8, vw + 16, vh + 16, 18); g.fill();
  g.fillStyle = degradado(g, 0, y0, 0, y0 + vh, [0, '#d9f6ff'], [0.08, '#8fc9ee'], [1, '#2a4d92']); g.fillRect(x0, y0, vw, vh);
  const fila = vh / 5;
  SABORES.forEach((s, f) => {
    const base = y0 + (f + 1) * fila - 26, [col, det] = LATAS[f];
    for (let k = 0; k < 5; k++) {
      const x = x0 + 14 + k * 63, an = 54, al = 86;
      g.fillStyle = degradado(g, x, 0, x + an, 0, [0, '#30344e'], [0.12, col], [0.38, '#ffffff'], [0.5, col], [0.85, col], [1, '#1c2038']); g.beginPath(); g.roundRect(x, base - al, an, al, 7); g.fill();
      g.fillStyle = degradado(g, x, 0, x + an, 0, [0, '#6a7088'], [0.4, '#ffffff'], [1, '#50566e']); g.fillRect(x + 4, base - al - 3, an - 8, 6); g.fillRect(x + 4, base - 4, an - 8, 5);
      g.fillStyle = det; g.globalAlpha = 0.95;
      if (f === 0) for (let q = 0; q < 5; q++) disco(g, x + 16 + (q * 13) % 25, base - 62 + q * 9, 6, det);
      else if (f === 1) { disco(g, x + 27, base - 44, 14, det); disco(g, x + 33, base - 48, 12, col); }
      else if (f === 2) { disco(g, x + 35, base - 54, 8, det); g.strokeStyle = det; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 32, base - 50); g.quadraticCurveTo(x + 20, base - 40, x + 8, base - 24); g.stroke(); }
      else if (f === 3) { g.strokeStyle = det; g.lineWidth = 4; for (let q = 0; q < 3; q++) { g.beginPath(); g.moveTo(x + 8, base - 56 + q * 14); g.quadraticCurveTo(x + 18, base - 66 + q * 14, x + 27, base - 56 + q * 14); g.quadraticCurveTo(x + 36, base - 46 + q * 14, x + 46, base - 56 + q * 14); g.stroke(); } }
      else { g.save(); g.translate(x + 27, base - 44); for (let q = 0; q < 8; q++) { g.rotate(TAU / 8); g.fillRect(-2, -20, 4, 13); } g.restore(); disco(g, x + 27, base - 44, 6, det); }
      g.globalAlpha = 1;
    }
    g.fillStyle = '#dfe8ff'; g.fillRect(x0, base, vw, 6); g.fillStyle = '#0a0f2c'; g.fillRect(x0, base + 6, vw, 20);
    g.fillStyle = '#fff6dc'; g.font = `400 21px ${RETRO}`; g.textAlign = 'left'; g.fillText(s.toUpperCase(), x0 + 10, base + 16); g.textAlign = 'right'; g.fillStyle = '#8affc1'; g.fillText('0 cr', x0 + vw - 10, base + 16);
  });
  poligono(g, [[x0 + 20, y0], [x0 + 110, y0], [x0 + 20, y0 + vh * 0.62], [x0, y0 + vh * 0.62], [x0, y0 + 40]], 'rgba(255,255,255,.10)');
  // columna de mandos
  g.textAlign = 'center'; g.fillStyle = '#0a0f2c'; g.beginPath(); g.roundRect(394, 210, 96, 330, 12); g.fill();
  g.fillStyle = '#04130e'; g.fillRect(404, 222, 76, 40); g.fillStyle = '#8affc1'; g.font = `400 26px ${RETRO}`; g.fillText('LISTA', 442, 243);
  for (let i = 0; i < 12; i++) { g.fillStyle = i === 11 ? '#8affc1' : i === 9 ? '#ff5d8f' : '#5a6390'; g.beginPath(); g.roundRect(405 + (i % 3) * 26, 276 + Math.floor(i / 3) * 30, 22, 24, 5); g.fill(); }
  g.fillStyle = '#3a4270'; g.fillRect(412, 414, 60, 34); g.fillStyle = '#02030a'; g.fillRect(420, 428, 44, 6);
  g.fillStyle = '#ffd9a8'; g.font = `400 22px ${RETRO}`; g.fillText('INVITA', 442, 476); g.fillText('LA CASA', 442, 500);
  // cajón
  g.fillStyle = '#0a0f2c'; g.beginPath(); g.roundRect(60, 880, 284, 128, 14); g.fill(); g.fillStyle = degradado(g, 0, 890, 0, 1000, [0, '#1b2550'], [1, '#02030a']); g.fillRect(74, 896, 256, 92);
  g.fillStyle = 'rgba(255,255,255,.75)'; g.font = `400 26px ${RETRO}`; g.fillText('RECOGE AQUÍ', 202, 942);
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, H - 48, W, 48);
}

/* ------------------------------------------------------------------ pinza de peluches */

function pintarPinza(c) {
  const g = c.getContext('2d'), W = c.width, H = c.height;
  // arriba (0–184): marquesina; debajo (184–648): frontal
  g.fillStyle = degradado(g, 0, 0, W, 0, [0, '#ff4fa0'], [0.5, '#ff8f5c'], [1, '#ff4fa0']); g.fillRect(0, 0, W, 184);
  for (let i = 0; i < 26; i++) { disco(g, 14 + i * 19.4, 13, 6, i % 2 ? '#fff6dc' : '#ffd05c'); disco(g, 14 + i * 19.4, 171, 6, i % 2 ? '#ffd05c' : '#fff6dc'); }
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 74px ${TITULO}`; g.lineWidth = 10; g.lineJoin = 'round'; g.strokeStyle = '#5a1040'; g.strokeText('LA PINZA', W / 2, 78, 460); g.fillStyle = '#fff6dc'; g.fillText('LA PINZA', W / 2, 78, 460);
  g.font = `400 36px ${RETRO}`; g.fillStyle = '#3a0a2c'; g.fillText('CASI SIEMPRE HAY PREMIO', W / 2, 136, 470);
  g.translate(0, 184);
  const h = H - 184;
  g.fillStyle = degradado(g, 0, 0, 0, h, [0, '#ff5fa8'], [0.5, '#a43a9c'], [1, '#3a1a6a']); g.fillRect(0, 0, W, h);
  g.fillStyle = 'rgba(255,255,255,.12)'; for (let i = 0; i < 8; i++) { g.save(); g.translate(W / 2, h * 0.62); g.rotate(i * Math.PI / 4); g.beginPath(); g.moveTo(0, 0); g.lineTo(520, -60); g.lineTo(520, 60); g.fill(); g.restore(); }
  // mandos
  g.fillStyle = '#241040'; g.beginPath(); g.roundRect(250, 26, 226, 96, 16); g.fill(); disco(g, 306, 74, 26, '#3c2a5c'); disco(g, 306, 66, 17, '#ff5d5d'); disco(g, 300, 60, 5, '#ffc9c9'); disco(g, 408, 74, 25, '#4a3a20'); disco(g, 408, 72, 21, '#ffd05c'); g.fillStyle = '#3a2a08'; g.font = `400 25px ${RETRO}`; g.fillText('YA', 408, 73);
  // boca del premio
  g.fillStyle = '#241040'; g.beginPath(); g.roundRect(38, 176, 190, 178, 16); g.fill(); g.fillStyle = degradado(g, 0, 190, 0, 330, [0, '#05020c'], [1, '#1a0e30']); g.beginPath(); g.roundRect(54, 192, 158, 120, 8); g.fill(); g.fillStyle = '#ffd9a8'; g.font = `400 30px ${RETRO}`; g.fillText('PREMIO', 133, 334);
  // el pulpo de la casa
  g.save(); g.translate(362, 268); g.fillStyle = '#8affc1'; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(-62 + i * 25, 66 + (i % 2) * 7, 16, 25, (i - 2.5) * -0.18, 0, TAU); g.fill(); } g.beginPath(); g.ellipse(0, 8, 76, 72, 0, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.ellipse(-28, -30, 22, 13, -0.6, 0, TAU); g.fill();
  for (const s of [-1, 1]) { disco(g, s * 26, 6, 17, '#ffffff'); disco(g, s * 26 + 3, 9, 9, '#1a0e30'); disco(g, s * 26, 5, 3.5, '#ffffff'); disco(g, s * 46, 30, 9, 'rgba(255,95,150,.5)'); }
  g.strokeStyle = '#1a0e30'; g.lineWidth = 4; g.beginPath(); g.arc(0, 26, 12, 0.2, Math.PI - 0.2); g.stroke(); g.restore();
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, h - 26, W, 26);
}

const COLORES = ['#8affc1', '#ff8ac0', '#7fd6ff', '#ffc27a', '#c4a8ff', '#ff7a6a'];
const NOMBRES = ['verde', 'rosa', 'azul', 'naranja', 'morado', 'rojo'];
const PERDER = ['Se ha soltado. Siempre se suelta.', 'Esa pinza no aprieta ni un tornillo.', 'Ha resbalado en el último momento. Qué casualidad.', 'El pulpo ha decidido quedarse donde estaba.'];
const CLONC = ['Cola de Cometa, a −270 °C. Déjala templar un par de siglos.', 'Zumo de Nebulosa: 4 % de fruta, 96 % de hidrógeno.', 'Limonada Lunar, baja en gravedad.', 'Té de Thalassa. Sabe a mar porque es mar.', 'La lata se ha quedado enganchada. Le das un golpe y caen dos.', 'Tónica de Púlsar. Hace cosquillas 30 veces por segundo.'];
const CLAVE = 'malkevnia:recreativas:peluches', SITIOS = 7;

/** Pulpo de peluche de unos 13 cm, con el sombreado pintado en los vértices (blanco: el color lo pone cada ejemplar). */
function geometriaPeluche() {
  const trozos = [];
  const bola = (r, x, y, z, luz, det = 10, sy = 1) => {
    const g = new THREE.SphereGeometry(r, det, Math.max(4, Math.round(det * 0.7))); g.scale(1, sy, 1);
    const n = g.attributes.normal, a = new Float32Array(n.count * 3);
    for (let i = 0; i < n.count; i++) { const v = luz * (0.62 + 0.38 * n.getY(i)); a[i * 3] = a[i * 3 + 1] = a[i * 3 + 2] = v; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.translate(x, y, z); trozos.push(g);
  };
  bola(0.06, 0, 0.078, 0, 1, 14, 1.02);
  for (let i = 0; i < 6; i++) { const t = i * TAU / 6 + 0.5; bola(0.021, Math.cos(t) * 0.044, 0.018, Math.sin(t) * 0.044, 0.92, 7); }
  for (const s of [-1, 1]) { bola(0.0155, s * 0.023, 0.088, 0.05, 2.6, 8); bola(0.0085, s * 0.024, 0.087, 0.0625, 0.03, 6); }
  return unir(trozos);
}

const facil = t => t * t * (3 - 2 * t);

/* ------------------------------------------------------------------ montaje */

export function* crearDecorado({ grupo, mats, W, D, azar, disponer, alAviso = null }) {
  const colisiones = [], extras = [], sonido = crearSonido();
  const avisar = (texto, op) => { try { alAviso?.(texto, op); } catch (e) { console.error(e); } };
  const sonar = f => { asegurarAudio(); sonido._audible(true); f(sonido); };
  const pieza = (padre, geo, mat, x = 0, y = 0, z = 0) => { const m = fijar(new THREE.Mesh(geo, mat)); disponer.push(geo); m.position.set(x, y, z); padre.add(m); return m; };

  /* ----- carteles: dos junto a la puerta y dos en los costados */
  const lienzoCarteles = lienzo(CW * 4, CH); yield* pintarCarteles(lienzoCarteles);
  const texCarteles = texturaDe(lienzoCarteles);
  const matCarteles = new THREE.MeshStandardMaterial({ map: texCarteles, emissive: 0xffffff, emissiveMap: texCarteles, emissiveIntensity: 0.26, roughness: 0.85 });
  disponer.push(texCarteles, matCarteles);
  const cw = 0.8, ch = 1.2, cy = 1.62;
  [[-W, 1.98, Math.PI / 2], [W, 1.98, -Math.PI / 2], [-3.05, D, Math.PI], [3.05, D, Math.PI]].forEach(([x, z, ry], i) => {
    const g = new THREE.Group(); g.position.set(x, cy, z); g.rotation.y = ry; grupo.add(g);
    pieza(g, new THREE.BoxGeometry(cw + 0.07, ch + 0.07, 0.035), mats.canto, 0, 0, 0.0175);
    const geo = new THREE.PlaneGeometry(cw, ch), uv = geo.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setX(k, (i + 0.004 + uv.getX(k) * 0.992) / 4);
    pieza(g, geo, matCarteles, 0, 0, 0.037);
    // aplique encima del marco
    pieza(g, new THREE.BoxGeometry(0.34, 0.03, 0.07), mats.metal, 0, ch / 2 + 0.085, 0.05);
    pieza(g, colorear(new THREE.BoxGeometry(0.3, 0.008, 0.045), '#ffe2b8', 1.5), mats.neones, 0, ch / 2 + 0.066, 0.052);
  });

  yield;
  /* ----- máquina de refrescos (izquierda, junto a la puerta) */
  const refrescos = new THREE.Group();
  { const an = 0.86, al = 1.86, fo = 0.68;
    refrescos.position.set(-W + fo / 2 + 0.03, 0, 3.02); refrescos.rotation.y = Math.PI / 2; grupo.add(refrescos);
    pieza(refrescos, new THREE.BoxGeometry(an, al, fo), mats.cuerpo, 0, al / 2, 0);
    pieza(refrescos, new THREE.BoxGeometry(an + 0.02, 0.05, fo + 0.02), mats.canto, 0, 0.025, 0);
    yield;
    const c = lienzo(512, 1100); pintarRefrescos(c);
    yield;
    const tex = texturaDe(c), mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }); mat.color.setScalar(0.92); disponer.push(tex, mat);
    pieza(refrescos, new THREE.PlaneGeometry(an - 0.03, al - 0.07), mat, 0, al / 2 + 0.015, fo / 2 + 0.002);
    for (const s of [-1, 1]) pieza(refrescos, colorear(new THREE.BoxGeometry(0.012, al - 0.06, 0.012), '#7fd6ff', 1.5), mats.neones, s * (an / 2 - 0.006), al / 2 + 0.015, fo / 2 + 0.004);
    pieza(refrescos, colorear(new THREE.PlaneGeometry(1.6, 1.3), '#5fb8ff'), mats.charcos, 0, 0.0065, fo / 2 + 0.42).rotation.x = -Math.PI / 2;
    colisiones.push([-W, 3.02 - an / 2, -W + fo + 0.03, 3.02 + an / 2]);
    refrescos.userData = { mat, tex, pintar: () => { pintarRefrescos(c); tex.needsUpdate = true; }, luz: 0 };
    let n = Math.floor(azar() * CLONC.length);
    extras.push({ id: 'refrescos', x: -W + fo + 0.75, z: 3.02, r: 0.8, label: 'Sacar una lata', run: () => {
      sonar(s => { s.tono({ f: 1180, dur: 0.05, vol: 0.05 }); s.tono({ f: 58, f2: 52, dur: 0.7, tipo: 'sawtooth', vol: 0.035, retardo: 0.1 }); s.ruido({ dur: 0.09, vol: 0.2, filtro: 900, retardo: 0.78 }); s.tono({ f: 190, f2: 90, dur: 0.13, tipo: 'triangle', vol: 0.2, retardo: 0.78 }); s.ruido({ dur: 0.07, vol: 0.1, filtro: 1500, retardo: 0.95 }); });
      refrescos.userData.luz = 0.9; const t = CLONC[n++ % CLONC.length]; temporizar(0.85, () => avisar(t, { icono: '🥤', titulo: 'Clonc' }));
    } });
  }

  yield;
  /* ----- pinza (derecha, junto a la puerta) */
  const an = 0.88, suelo = 0.79, techo = 1.62, ALTO = 1.36, BOCA = { x: -0.25, z: 0.25 };
  const pinza = new THREE.Group(); pinza.position.set(W - an / 2 - 0.03, 0, 2.98); pinza.rotation.y = -Math.PI / 2; grupo.add(pinza);
  colisiones.push([W - an - 0.03, 2.98 - an / 2, W, 2.98 + an / 2]);
  const cPinza = lienzo(512, 648); pintarPinza(cPinza);
  yield;
  const texPinza = texturaDe(cPinza), matPinza = new THREE.MeshBasicMaterial({ map: texPinza, toneMapped: false }); matPinza.color.setScalar(0.92);
  // de una cara, y cada cristal puesto por los dos lados: con DoubleSide se dibuja en dos pasadas y con un programa más, que en Windows tarda 0,6 s en compilar
  const matCristal = new THREE.MeshStandardMaterial({ color: 0xcfe8ff, transparent: true, opacity: 0.09, roughness: 0.08, metalness: 0.2, depthWrite: false });
  const matDentro = colorSeguro(new THREE.MeshBasicMaterial({ name: 'recreativas:pinza', vertexColors: true, toneMapped: false }));
  disponer.push(texPinza, matPinza, matCristal, matDentro);
  pieza(pinza, new THREE.BoxGeometry(an, suelo, an), mats.cuerpo, 0, suelo / 2, 0);
  pieza(pinza, new THREE.BoxGeometry(an, 0.3, an), mats.cuerpo, 0, techo + 0.15, 0);
  pieza(pinza, new THREE.BoxGeometry(an + 0.02, 0.05, an + 0.02), mats.canto, 0, 0.025, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) pieza(pinza, new THREE.BoxGeometry(0.03, techo - suelo, 0.03), mats.metal, sx * (an / 2 - 0.015), (techo + suelo) / 2, sz * (an / 2 - 0.015));
  const recorte = (geo, y0, y1) => { const uv = geo.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, y0 + uv.getY(k) * (y1 - y0)); return geo; };
  const corte = 1 - 184 / 648;
  pieza(pinza, recorte(new THREE.PlaneGeometry(an - 0.02, 0.29), corte, 1), matPinza, 0, techo + 0.15, an / 2 + 0.002);
  pieza(pinza, recorte(new THREE.PlaneGeometry(an - 0.02, suelo - 0.06), 0, corte), matPinza, 0, suelo / 2 + 0.03, an / 2 + 0.002);
  // las marquesinas de los lados, que son las que se ven al entrar
  for (const s of [-1, 1]) pieza(pinza, recorte(new THREE.PlaneGeometry(an - 0.02, 0.29), corte, 1), matPinza, s * (an / 2 + 0.002), techo + 0.15, 0).rotation.y = s * Math.PI / 2;
  const cristales = [[0, an / 2 - 0.012, 0], [0, -an / 2 + 0.012, 0], [an / 2 - 0.012, 0, Math.PI / 2], [-an / 2 + 0.012, 0, Math.PI / 2]];
  for (const vuelta of [Math.PI, 0]) for (const [x, z, ry] of cristales) pieza(pinza, new THREE.PlaneGeometry(an - 0.06, techo - suelo), matCristal, x, (techo + suelo) / 2, z).rotation.y = ry + vuelta;
  yield;
  // luz de dentro, suelo y boca del premio (color en los vértices: una sola malla)
  pieza(pinza, colorear(new THREE.PlaneGeometry(an - 0.08, an - 0.08), '#ffd9ee', 1.25), matDentro, 0, techo - 0.004, 0).rotation.x = Math.PI / 2;
  pieza(pinza, colorear(new THREE.PlaneGeometry(an - 0.08, an - 0.08), '#5a2358'), matDentro, 0, suelo + 0.002, 0).rotation.x = -Math.PI / 2;
  pieza(pinza, colorear(new THREE.PlaneGeometry(0.19, 0.19), '#05020c'), matDentro, BOCA.x, suelo + 0.004, BOCA.z).rotation.x = -Math.PI / 2;
  for (const [x, z, w, d] of [[BOCA.x + 0.1, BOCA.z, 0.008, 0.2], [BOCA.x, BOCA.z - 0.1, 0.2, 0.008]]) pieza(pinza, new THREE.BoxGeometry(w, 0.13, d), mats.metal, x, suelo + 0.065, z);
  const e = an / 2 + 0.002, esquinas = [[-e, e], [e, e], [e, -e], [-e, -e], [-e, e]].map(([x, z]) => new THREE.Vector3(x, techo, z));
  pieza(pinza, colorear(tubo(esquinas, 0.007), '#ff6ad5', 1.6), mats.neones);
  pieza(pinza, colorear(new THREE.PlaneGeometry(1.7, 1.4), '#ff6ab0'), mats.charcos, 0, 0.0065, an / 2 + 0.42).rotation.x = -Math.PI / 2;

  yield;
  // el montón de pulpos
  const geoPeluche = geometriaPeluche(); disponer.push(geoPeluche);
  yield;
  const monton = [];
  for (let capa = 0; capa < 3; capa++) {
    const n = capa === 0 ? 5 : capa === 1 ? 4 : 2, paso = 0.142, ini = -(n - 1) * paso / 2;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const x = ini + i * paso + (azar() - 0.5) * 0.035 + (capa === 2 ? 0.07 : 0), z = ini + j * paso + (azar() - 0.5) * 0.035 - (capa ? 0.05 : 0);
      if (x < BOCA.x + 0.17 && z > BOCA.z - 0.17) continue;
      monton.push({ x, z, y: suelo + capa * 0.085, giro: azar() * TAU, ladeo: (azar() - 0.5) * 0.9, color: Math.floor(azar() * COLORES.length), arriba: capa > 0 });
    }
  }
  const matPeluches = colorSeguro(matDentro.clone()); disponer.push(matPeluches);   // aparte: una malla con ejemplares compila otro programa
  const peluches = new THREE.InstancedMesh(geoPeluche, matPeluches, monton.length);
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), UNO = new THREE.Vector3(1, 1, 1), NADA = new THREE.Vector3(0, 0, 0);
  const colocar = (malla, i, p, escala = UNO) => { Q.setFromEuler(E.set(p.ladeo || 0, p.giro || 0, (p.ladeo || 0) * 0.6)); malla.setMatrixAt(i, M4.compose(P.set(p.x, p.y, p.z), Q, escala)); malla.instanceMatrix.needsUpdate = true; };
  monton.forEach((p, i) => { colocar(peluches, i, p); peluches.setColorAt(i, new THREE.Color(COLORES[p.color])); });
  pinza.add(peluches);

  yield;
  // carro, cable y garra (sin mapa de entorno, un metal de verdad saldría negro: este lleva algo de luz propia)
  const matGarra = new THREE.MeshStandardMaterial({ color: 0xd6d2ec, roughness: 0.35, metalness: 0.25, emissive: 0x4a4468, emissiveIntensity: 0.9 }); disponer.push(matGarra);
  const rail = new THREE.Mesh(unir([new THREE.BoxGeometry(an - 0.08, 0.014, 0.014).translate(0, 0, -0.035), new THREE.BoxGeometry(an - 0.08, 0.014, 0.014).translate(0, 0, 0.035)]), matGarra);
  const carro = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.04, 0.09), mats.canto);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 1, 6).translate(0, -0.5, 0), matGarra);
  const cabeza = new THREE.Group(), tapa = new THREE.Mesh(unir([new THREE.CylinderGeometry(0.02, 0.032, 0.035, 18), new THREE.CylinderGeometry(0.036, 0.036, 0.012, 18).translate(0, -0.02, 0)]), matGarra);
  cabeza.add(tapa);
  const V = (x, y) => new THREE.Vector3(x, y, 0);
  const geoGarfio = tubo([V(0, 0), V(0.048, -0.045), V(0.05, -0.085), V(0.014, -0.125)], 0.0055, 7), garfios = [];
  for (let i = 0; i < 3; i++) { const eje = new THREE.Group(); eje.rotation.y = i * TAU / 3 + 0.5; const g = new THREE.Mesh(geoGarfio, matGarra); g.position.set(0.022, -0.02, 0); eje.add(g); cabeza.add(eje); garfios.push(g); }
  const matCarga = colorSeguro(matDentro.clone()); const carga = new THREE.Mesh(geoPeluche, matCarga); carga.visible = false; pinza.add(carga);
  pinza.add(rail, carro, cable, cabeza);
  disponer.push(rail.geometry, carro.geometry, cable.geometry, tapa.geometry, geoGarfio, matCarga, peluches);
  const g = { x: 0.1, z: -0.05, y: ALTO, abierta: 1 };
  const poner = () => {
    rail.position.set(0, techo - 0.035, g.z); carro.position.set(g.x, techo - 0.055, g.z);
    cable.position.set(g.x, techo - 0.075, g.z); cable.scale.y = Math.max(0.01, techo - 0.075 - g.y);
    cabeza.position.set(g.x, g.y, g.z);
    for (const q of garfios) q.rotation.z = -0.12 + g.abierta * 0.5;
    if (carga.userData.cogida) carga.position.set(g.x, g.y - 0.165, g.z);
  };

  yield;
  /* ----- peluches ganados: se sientan en el sofá */
  const leer = () => { try { const v = JSON.parse(localStorage.getItem(CLAVE) || '[]'); return Array.isArray(v) ? v.filter(n => COLORES[n]).slice(0, SITIOS) : []; } catch { return []; } };
  let ganados = leer();
  // El sombreado de los vértices pasa a una tira de grises: con un mapa corriente comparten programa con las demás piezas de la nave
  const CLARO = 2.6, PASOS = 64, geoLana = geoPeluche.clone(), tira = new Uint8Array(PASOS * 4).fill(255);
  for (let i = 0; i < PASOS; i++) { const v = i / (PASOS - 1); tira.fill(Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)), i * 4, i * 4 + 3); }
  { const luz = geoLana.attributes.color, uv = geoLana.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (0.5 + Math.min(1, luz.getX(i) / CLARO) * (PASOS - 1)) / PASOS, 0.5); geoLana.deleteAttribute('color'); }
  const texLana = new THREE.DataTexture(tira, PASOS, 1); texLana.colorSpace = THREE.SRGBColorSpace; texLana.minFilter = texLana.magFilter = THREE.LinearFilter; texLana.needsUpdate = true;
  const lanas = COLORES.map(c => { const m = new THREE.MeshStandardMaterial({ name: 'recreativas:peluches', map: texLana, roughness: 0.95, emissive: 0x1a1026 }); m.color.set(c).multiplyScalar(CLARO); return m; });
  disponer.push(geoLana, texLana, ...lanas);
  const zS = -D + 1.45;
  const sitios = [[-0.72, 0.5, 0.1, 0.35], [0.7, 0.5, 0.06, -0.3], [-0.3, 0.5, 0.02, 0.1], [0.26, 0.5, 0.14, -0.15], [-1.04, 0.62, -0.05, 0.6], [1.04, 0.62, 0.02, -0.5], [0.05, 0.82, -0.33, 0]].map(([x, y, z, giro]) => ({ x, y, z: zS + z, giro }));
  const enSofa = sitios.map(p => { const m = new THREE.Mesh(geoLana, lanas[0]); m.position.set(p.x, p.y, p.z); m.rotation.y = p.giro; grupo.add(m); return m; });
  const sentar = () => enSofa.forEach((m, i) => { m.visible = ganados[i] !== undefined; if (m.visible) m.material = lanas[ganados[i]]; });
  sentar();

  yield;
  /* ----- guion de la pinza */
  let guion = null, intentos = 0, paseo = azar() * 100, tiempo = 0;
  const espera = [];
  const temporizar = (seg, f) => espera.push({ t: tiempo + seg, f });
  const paso = (dur, fn, fin) => ({ dur, fn, fin });
  const ir = (x, z, dur) => { let a = null; return paso(dur, k => { a ??= { x: g.x, z: g.z }; g.x = a.x + (x - a.x) * k; g.z = a.z + (z - a.z) * k; }); };
  const altura = (y, dur) => { let a = null; return paso(dur, k => { a ??= g.y; g.y = a + (y - a) * k; }); };
  const motor = (f, dur) => sonar(s => { s.tono({ f, f2: f * 1.06, dur, tipo: 'sawtooth', vol: 0.028, ataque: 0.05 }); s.tono({ f: f * 2.01, dur, tipo: 'square', vol: 0.008, ataque: 0.05 }); });

  function echar() {
    if (guion) return false;
    const libres = monton.map((p, i) => i).filter(i => monton[i].arriba && !monton[i].fuera);
    if (!libres.length) { avisar('Está vacía. Te los has llevado todos.', { icono: '🐙', titulo: 'La pinza' }); return false; }
    const i = libres[Math.floor(Math.random() * libres.length)], p = monton[i];
    const gana = ++intentos >= 4 || Math.random() < 0.24;
    const corte = 0.35 + Math.random() * 0.4;
    motor(92, 1.2); sonar(s => s.arpegio(['C5', 'E5', 'G5', 'C6'], { paso: 0.07, vol: 0.05 }));
    const pasos = [
      ir(limitar(p.x, -0.3, 0.3), limitar(p.z, -0.3, 0.3), 1.2),
      paso(0.15, () => {}, () => motor(70, 0.95)),
      altura(p.y + 0.165, 0.95),
      paso(0.35, k => { g.abierta = 1 - k * 0.72; }, () => { sonar(s => { s.ruido({ dur: 0.05, vol: 0.14, filtro: 2600 }); s.tono({ f: 320, f2: 210, dur: 0.07, tipo: 'triangle', vol: 0.12 }); }); colocar(peluches, i, p, NADA); matCarga.color.set(COLORES[p.color]); carga.rotation.set(0, p.giro, 0); carga.visible = true; carga.userData.cogida = true; motor(78, 1.1); }),
      altura(ALTO, 1.1),
    ];
    const caer = (destino, dur, fin) => { let a = null; return paso(dur, (k, t) => { a ??= { x: carga.position.x, y: carga.position.y, z: carga.position.z }; carga.userData.cogida = false; g.abierta = Math.min(1, 0.28 + t * 4); const q = t * t; carga.position.set(a.x + (destino.x - a.x) * t, a.y + (destino.y - a.y) * q, a.z + (destino.z - a.z) * t); carga.rotation.x = t * 2.2; }, fin); };
    if (gana) {
      pasos.push(ir(BOCA.x, BOCA.z, 1.3), paso(0.2, () => {}), caer({ x: BOCA.x, y: suelo - 0.16, z: BOCA.z }, 0.42, () => {
        carga.visible = false; p.fuera = true; intentos = 0;
        sonar(s => { s.ruido({ dur: 0.08, vol: 0.15, filtro: 700 }); s.arpegio(['C5', 'E5', 'G5', 'C6', 'E6', 'G6'], { paso: 0.08, vol: 0.09, retardo: 0.1 }); });
        const cabia = ganados.length < SITIOS;
        if (cabia) { ganados.push(p.color); try { localStorage.setItem(CLAVE, JSON.stringify(ganados)); } catch {} sentar(); }
        avisar(cabia ? `Un pulpo ${NOMBRES[p.color]} de peluche. Te espera en el sofá.` : `Otro pulpo ${NOMBRES[p.color]}. En el sofá ya no caben más.`, { icono: '🐙', titulo: '¡Premio!' });
        try { dispatchEvent(new CustomEvent('recreativas:premio', { detail: { color: NOMBRES[p.color], total: ganados.length } })); } catch {}
      }));
    } else {
      pasos.push(ir(p.x + (BOCA.x - p.x) * corte, p.z + (BOCA.z - p.z) * corte, 1.3 * corte), caer(p, 0.45, () => {
        carga.visible = false; colocar(peluches, i, p);
        sonar(s => { s.ruido({ dur: 0.07, vol: 0.09, filtro: 500 }); s.tono({ f: 330, f2: 165, dur: 0.4, tipo: 'triangle', vol: 0.1, retardo: 0.06 }); });
        avisar(PERDER[Math.floor(Math.random() * PERDER.length)], { icono: '🐙', titulo: 'La pinza' });
      }));
    }
    pasos.push(paso(0.5, () => {}));
    guion = { pasos, i: 0, t: 0 };
    return true;
  }
  extras.push({ id: 'pinza', x: W - an - 0.7, z: 2.98, r: 0.8, label: 'Echar una ficha en la pinza', run: echar });

  function actualizar(dt) {
    tiempo += dt;
    for (let i = espera.length - 1; i >= 0; i--) if (espera[i].t <= tiempo) espera.splice(i, 1)[0].f();
    const u = refrescos.userData;
    if (u.luz > 0) { u.luz = Math.max(0, u.luz - dt); u.mat.color.setScalar(u.luz > 0 ? 0.92 - 0.3 * (Math.sin(u.luz * 60) > 0.2 ? 1 : 0) : 0.92); }
    if (guion) {
      const s = guion.pasos[guion.i];
      guion.t += dt;
      const t = Math.min(1, guion.t / s.dur);
      s.fn(facil(t), t);
      if (t >= 1) { s.fin?.(); guion.i++; guion.t = 0; if (guion.i >= guion.pasos.length) guion = null; }
    } else {
      paseo += dt;
      const k = Math.min(1, dt * 0.9);
      g.x += (Math.sin(paseo * 0.31) * 0.27 - g.x) * k; g.z += (Math.cos(paseo * 0.23) * 0.24 - 0.04 - g.z) * k;
      g.y += (ALTO + Math.sin(paseo * 0.8) * 0.012 - g.y) * k; g.abierta += (0.75 + Math.sin(paseo * 0.5) * 0.25 - g.abierta) * k;
    }
    poner();
  }
  poner();

  return {
    colisiones, extras, actualizar, echar,
    get peluches() { return ganados.slice(); },
    /** Repinta los textos cuando llegan las fuentes. */
    *redibujar() { yield* pintarCarteles(lienzoCarteles); texCarteles.needsUpdate = true; yield; refrescos.userData.pintar(); yield; cPinza.getContext('2d').setTransform(1, 0, 0, 1, 0, 0); pintarPinza(cPinza); texPinza.needsUpdate = true; },
    dispose() { sonido._cerrar(); espera.length = 0; },
  };
}

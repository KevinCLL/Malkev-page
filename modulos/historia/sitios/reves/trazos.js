// trazos.js · El lápiz del reverso y la tinta del derecho. Cada trazo se guarda como una línea de verdad y no como puntos: de cerca no se ve ni un cuadradito, y las puntas y las curvas salen redondas.
// Todos los trazos son una lista de puntos (dónde, en qué momento del dibujo se hace y de qué dibujo es) y cada celda de una lámina recuerda qué tramo tiene más cerca. Con lo del momento, los dibujos se hacen solos.
import * as THREE from 'three';
import { LARGO, ANCHO, SEN, COS } from './hoja.js';

const RAD = Math.PI / 180;
/** La letra de quien dibujó el Atlas: minúscula de 10 de alto, en décimas. «!» marca una esquina y «;» levanta el lápiz. */
const LETRAS = {
  a: [9, '7 9 4 10 1 7 0 4 2 0 5 1 7 5;7 10 7 4 8 0 9 1'], b: [8, '1 17 1 8 1 0;1 6 4 10 7 8 7 3 4 0 1 2'], c: [7, '7 8 4 10 1 8 0 4 2 0 5 0 7 2'], d: [9, '7 8 4 10 1 8 0 4 2 0 5 1 7 5;7 17 7 5 8 0 9 1'], e: [8, '0 5 4 6 7 8 4 10 1 8 0 4 2 0 5 0 8 2'], f: [6, '6 16 4 17 2 14 2 5 2 0;0 9 5 9'],
  g: [8, '7 8 4 10 1 8 0 4 3 1 6 3 7 7;7 10 7 0 6 -5 3 -7 0 -5'], h: [8, '1 17 1 8 1 0;1 6 4 10 6 8 6 3 7 0'], i: [4, '1 10 1 3 2 0 3 1;1 14 1.4 14.6'], j: [5, '3 10 3 0 2 -5 0 -6;3 14 3.4 14.6'], k: [8, '1 17 1 8 1 0;6 10 1 4! 7 0'], l: [5, '1 17 1 5 2 0 4 1'],
  m: [11, '0 10 1 7 1 0;1 6 3 10 5 8 5 0;5 6 7 10 9 8 9 3 10 0'], n: [8, '0 10 1 7 1 0;1 6 4 10 6 8 6 3 7 0'], o: [8, '4 10 1 8 0 4 2 0 5 0 7 4 7 8 4 10'], p: [8, '0 10 1 7 1 -7;1 7 4 10 7 8 7 3 4 0 1 2'], q: [9, '7 8 4 10 1 8 0 4 3 0 6 2 7 6;7 10 7 -7 9 -5'], r: [7, '0 10 1 7 1 0;1 5 3 9 6 9.5'],
  s: [7, '6 9 3 10 1 8 3 5.5 6 3 4 0 0 1'], t: [7, '2 15 2 5 3 0 6 1;0 10 5 10'], u: [8, '1 10 1 3 3 0 6 3 6 10;6 10 6 3 7 0 8 1'], v: [7, '0 10 3 0! 6 10'], w: [11, '0 10 2 0! 5 8! 7 0! 10 10'], x: [8, '0 10 7 0;7 10 0 0'], y: [8, '1 10 1 5 3 2 6 4 7 10;7 10 6 0 4 -6 0 -6'], z: [8, '0 10 7 10! 0 0! 7 0'],
  A: [10, '0 0 4 17! 8 0;1.5 6 6.5 6'], B: [9, '1 0 1 17;1 16 6 17 7 13 5 9 1 9;4 9 8 7 8 2 4 0 1 0'], C: [10, '8 14 5 17 1 13 0 6 3 0 6 0 9 3'], D: [10, '1 0 1 17;1 17 6 16 9 9 6 1 1 0'], E: [8, '7 17 1 17! 1 0! 7 0;1 9 6 9'], F: [8, '7 17 1 17! 1 0;1 9 6 9'], G: [10, '8 14 5 17 1 13 0 6 3 0 7 1 8 6! 5 6'], H: [10, '1 17 1 0;8 17 8 0;1 9 8 9'], I: [4, '2 17 2 0'], L: [8, '1 17 1 0! 7 0'], M: [12, '0 0 1 17! 5 6! 9 17! 10 0'], N: [10, '1 0 1 17! 8 0! 8 17'], O: [11, '5 17 1 13 0 7 3 0 7 0 10 6 9 14 5 17'], P: [9, '1 0 1 17;1 16 6 17 8 12 5 8 1 8'], R: [9, '1 0 1 17;1 16 6 17 7 12 5 9 1 9;4 9 8 0'], S: [9, '8 15 5 17 1 15 2 10 7 7 8 3 5 0 0 2'], T: [9, '0 17 9 17;4.5 17 4.5 0'], U: [10, '1 17 1 5 4 0 7 2 8 6 8 17'], V: [9, '0 17 4 0! 8 17'],
  0: [9, '4 17 1 13 0 7 2 1 5 0 8 5 8 12 4 17'], 1: [6, '1 13 4 17! 4 0'], 2: [9, '0 14 3 17 7 14 6 9 0 0! 8 0'], 3: [9, '0 16 4 17 7 14 4 9! 8 6 5 0 0 1'], 4: [10, '6 0 6 17! 0 5! 9 5'], 5: [9, '7 17 1 17! 1 9! 5 11 8 6 5 0 0 1'], 6: [9, '6 17 2 11 0 5 3 0 7 2 7 7 4 9 1 6'], 7: [9, '0 17 8 17! 3 0'], 8: [9, '4 9 1 13 4 17 7 13 4 9 0 4 4 0 8 4 4 9'], 9: [9, '7 12 4 8 1 11 2 16 6 17 7 12 6 4 3 0'],
  '.': [4, '1 0 1.6 .5'], ',': [4, '2 1 1 -2'], '-': [7, '0 6 5 6'], '«': [9, '4 9 1 5.5! 4 2;8 9 5 5.5! 8 2'], '»': [9, '0 9 3 5.5! 0 2;4 9 7 5.5! 4 2'], '?': [8, '0 14 3 17 7 14 4 9 4 5;4 1 4.4 .5'], '¿': [8, '4 10 4 6 1 2 3 -2 7 1;4 15 4.4 14.5'], '=': [8, '0 8 6 8;0 4 6 4'], '/': [6, '0 -1 5 17'], '+': [8, '0 6 6 6;3 9 3 3'],
};
const TILDES = { á: ['a', '3 13 6 16.5'], é: ['e', '3 13 6 16.5'], í: ['i', ''], ó: ['o', '3 13 6 16.5'], ú: ['u', '3 13 6 16.5'], ñ: ['n', '0 13 2 14.6 5 13 7 14.6'], ü: ['u', '1.5 14 2 14.6;5.5 14 6 14.6'] };

/** De una ristra de puntos a una curva suave; las esquinas marcadas no se redondean. */
export function curva(ps, paso = 0.35) {
  const sal = [], esq = i => i <= 0 || i >= ps.length - 1 || ps[i][2]; if (ps.length < 3) return ps.map(p => [p[0], p[1]]);
  for (let i = 0; i < ps.length - 1; i++) {
    const b = ps[i], c = ps[i + 1], a = esq(i) ? [2 * b[0] - c[0], 2 * b[1] - c[1]] : ps[i - 1], d = esq(i + 1) ? [2 * c[0] - b[0], 2 * c[1] - b[1]] : ps[i + 2], n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / paso));
    for (let j = 0; j < n; j++) { const t = j / n, t2 = t * t, t3 = t2 * t; sal.push([0, 1].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t2 + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t3))); }
  }
  const u = ps[ps.length - 1]; sal.push([u[0], u[1]]); return sal;
}
/** «7 9 4 10! 1 7;…» → listas de puntos ya curvadas. */
export const garabato = (t, paso = 0.5) => t.split(';').filter(Boolean).map(s => { const n = s.trim().split(/\s+/), p = []; for (let i = 0; i + 1 < n.length; i += 2) p.push([parseFloat(n[i]), parseFloat(n[i + 1]), n[i + 1].endsWith('!')]); return curva(p, paso); });
/** Una frase con la letra del Atlas: trazos en unidades de altura de minúscula = 1, y su ancho. */
export function letras(texto) {
  let x = 0; const sal = []; for (const ch of texto) { if (ch === ' ') { x += 6; continue; } const [b, t] = TILDES[ch] || [ch, ''], g = LETRAS[b]; if (!g) { x += 6; continue; } const sin = b === 'i' && ch === 'í' ? '1 10 1 3 2 0 3 1;1 13 3.5 16.5' : g[1] + (t ? ';' + t : ''); for (const s of garabato(sin)) sal.push(s.map(p => [(p[0] + x) / 10, p[1] / 10])); x += g[0] + 2.4; }
  return { trazos: sal, ancho: x / 10 };
}

/** Un rectángulo [x, y, ancho, alto] de una lámina de `w` celdas de ancho y `c` números por celda. */
const trozo = (d, w, c, [x, y, a, h]) => { const s = new Uint8Array(a * h * c); for (let j = 0; j < h; j++) s.set(d.subarray(((y + j) * w + x) * c, ((y + j) * w + x + a) * c), j * a * c); return s; };

/** Las dos caras de la hoja como láminas de rayas. Todo en metros de la hoja en llano. */
export class Trazos {
  constructor(S, W = 2048) {
    this.W = W; this.H = Math.round(W * ANCHO / LARGO); this.m = LARGO / W; const n = W * this.H * 2; this.dist = new Float32Array(n).fill(99); this.dat = new Uint8Array(n * 2); this.pts = new Float32Array(65536 * 4); this.np = 1; this.dibujos = []; this.CW = 256; this.CH = Math.ceil(256 * ANCHO / LARGO); this.cel = new Uint8Array(this.CW * this.CH * 2); this.av = new Float32Array(256 * 4); this.r = S.azar('trazos');
    this.dw = 1024; this.dh = Math.round(1024 * ANCHO / LARGO); this.den = [new Float32Array(this.dw * this.dh), new Float32Array(this.dw * this.dh)]; this.base = this.dbase = 0; this.suben = [];
  }
  /** Apunta un dibujo. `trazos`: [[[x, s], …], …]; `ancho`: grueso de la raya; `tono`: cuánto aprieta el lápiz; `k`: cuánto lleva hecho; `aparte`: no se graba en la hoja hasta su primera raya, para no hacerle agujeros a lo que tiene debajo. */
  dibuja({ id, lado = 1, trazos, ancho = 0.07, tono = 0.8, k = 1, rapidez = 9, temblor = 0.02, marco = null, aparte = false }) {
    const n = this.dibujos.length + 1; if (n > 255) throw new Error('demasiados dibujos'); const r = this.r, L = trazos.map(t => { let l = 0; for (let i = 1; i < t.length; i++) l += Math.hypot(t[i][0] - t[i - 1][0], t[i][1] - t[i - 1][1]); return l; }), aire = 0.6, total = L.reduce((a, b) => a + b + aire, 0) || 1; let w = 0;
    const c = [1e9, 1e9, -1e9, -1e9], D = { n, id: id || `d${n}`, lado, largo: total, ancho, tono, k, rapidez, c, trazos }; const f = 2 + r() * 2, f1 = r() * 9, f2 = r() * 9;
    const Q = trazos.map((t, j) => { let a = w; const q = t.map((p, i) => { const e = i ? Math.hypot(p[0] - t[i - 1][0], p[1] - t[i - 1][1]) : 0; a += e; return [p[0] + temblor * Math.sin(a * f + f1), p[1] + temblor * Math.cos(a * f * 1.3 + f2), a]; }); for (const p of q) { c[0] = Math.min(c[0], p[0]); c[1] = Math.min(c[1], p[1]); c[2] = Math.max(c[2], p[0]); c[3] = Math.max(c[3], p[1]); } w += L[j] + aire; return q; });
    this._puntos(Q, D); if (aparte) { D.aparte = true; D.k = k = 0; } else this._traza(D); if (marco) D.marco = marco; D.cx = (c[0] + c[2]) / 2; D.cs = (c[1] + c[3]) / 2; D.radio = Math.hypot(c[2] - c[0], c[3] - c[1]) / 2; this.av.set([k, this.m / total, ancho / 2 / this.m, tono], n * 4); this.dibujos.push(D); return D;
  }
  /** Apunta los puntos de un dibujo, solo los que hacen falta: ninguna curva se aparta más de medio centímetro de la buena. `D.tramos`: por cada trazo, su primer punto y cuántos lleva. */
  _puntos(Q, D) {
    const { m, pts } = this; D.tramos = [];
    for (const q of Q) {
      const P = []; for (const p of q) { const z = [(p[0] * SEN + p[1] * COS) / m, (-p[0] * COS + p[1] * SEN) / m, p[2] / D.largo], u = P[P.length - 1]; if (!u || Math.hypot(z[0] - u[0], z[1] - u[1]) > 1e-4) P.push(z); } if (P.length < 2) continue;
      const S = [P[0]]; let a = 0; for (let j = 2; j < P.length; j++) {
        const A = P[a], B = P[j], b = P[j - 1], c = P[j - 2], lx = B[0] - A[0], ly = B[1] - A[1], l = Math.hypot(lx, ly) || 1e-6, ux = b[0] - c[0], uy = b[1] - c[1], vx = B[0] - b[0], vy = B[1] - b[1]; let vale = ux * vx + uy * vy > 0.77 * Math.hypot(ux, uy) * Math.hypot(vx, vy);
        if (vale && l > 0.7) for (let i = a + 1; i < j && vale; i++) vale = Math.abs((P[i][0] - A[0]) * ly - (P[i][1] - A[1]) * lx) / l < 0.035; if (!vale) { S.push(b); a = j - 1; }
      }
      S.push(P[P.length - 1]); if (this.np + S.length > 65535) throw new Error('demasiados puntos'); D.tramos.push([this.np, S.length]); S.forEach((s, i) => { pts.set([s[0], s[1], s[2], i < S.length - 1 ? D.n : -D.n], this.np++ * 4); });
    }
  }
  _traza(D) { for (const [k, n] of D.tramos) for (let i = 0; i + 1 < n; i++) this._raya(k + i, D); }
  /** De la celda (x, y) al borde del tramo `k`, medido en celdas. */
  _hasta(k, x, y) { const { pts, av } = this, i = k * 4, ax = pts[i], ay = pts[i + 1], dx = pts[i + 4] - ax, dy = pts[i + 5] - ay, px = x + 0.5 - ax, py = y + 0.5 - ay, h = Math.min(1, Math.max(0, (px * dx + py * dy) / (dx * dx + dy * dy))); return Math.hypot(px - dx * h, py - dy * h) - av[Math.abs(pts[i + 3]) * 4 + 2]; }
  _raya(k, D) {
    const { W, H, dist, dat, base, dbase, pts } = this, o = D.lado > 0 ? 0 : H, a = [pts[k * 4], pts[k * 4 + 1]], b = [pts[k * 4 + 4], pts[k * 4 + 5]], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), hw = D.ancho / 2 / this.m, R = Math.max(2.1, hw + 1.45), partes = Math.ceil(l / 12);
    for (let j = 0; j < partes; j++) {   // las largas, por partes: así no se repasa media hoja por una diagonal
      const c = [a[0] + dx * j / partes, a[1] + dy * j / partes], d = [a[0] + dx * (j + 1) / partes, a[1] + dy * (j + 1) / partes], x0 = Math.max(0, Math.floor(Math.min(c[0], d[0]) - R)), x1 = Math.min(W - 1, Math.ceil(Math.max(c[0], d[0]) + R)), y0 = Math.max(0, Math.floor(Math.min(c[1], d[1]) - R)), y1 = Math.min(H - 1, Math.ceil(Math.max(c[1], d[1]) + R));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const e = this._hasta(k, x, y), i = (y + o) * W + x; if (e > R - hw || e >= dist[i - base]) continue; dist[i - base] = e; dat[i * 2] = k & 255; dat[i * 2 + 1] = k >> 8; }   // gana la que tenga el borde más cerca: una fina no se come a una gorda
    }
    const { CW, CH, cel, dw, dh } = this, de = this.den[D.lado > 0 ? 0 : 1], ck = CW / W, ey = CH / H, oc = D.lado > 0 ? 0 : CH, pasos = Math.max(1, Math.ceil(l * 1.2)); for (let i = 0; i < pasos; i++) { const x = a[0] + dx * (i + 0.5) / pasos, y = a[1] + dy * (i + 0.5) / pasos; for (const [ox, oy] of [[-2.2, -2.2], [2.2, -2.2], [-2.2, 2.2], [2.2, 2.2]]) { const cx = Math.floor((x + ox) * ck), cy = Math.floor((y + oy) * ey); if (cx < 0 || cy < 0 || cx >= CW || cy >= CH) continue; cel[(cy + oc) * CW + cx] = D.n; }
      const X = x / W * dw - 0.5, Y = y / H * dh - 0.5, ix = Math.floor(X), iy = Math.floor(Y), fx = X - ix, fy = Y - iy, q = (l / pasos) * (dw / W) * (D.ancho / (LARGO / dw)) * D.tono; for (const [i2, j2, q2] of [[0, 0, (1 - fx) * (1 - fy)], [1, 0, fx * (1 - fy)], [0, 1, (1 - fx) * fy], [1, 1, fx * fy]]) { const X2 = ix + i2, Y2 = iy + j2; if (X2 >= 0 && Y2 >= 0 && X2 < dw && Y2 < dh) de[Y2 * dw + X2 - dbase] += q * q2; } }
  }
  /** Escribe en la hoja. (x, s): principio del renglón; `ang`: hacia dónde va (0 = a la derecha de quien camina hacia el fondo por esa cara); `alto`: altura de la minúscula. `centro` lo centra. */
  escribe(texto, { x, s, ang = 0, alto = 1.6, lado = 1, centro = false, estira = 1, ...o }) { const { trazos, ancho } = letras(texto), c = Math.cos(ang * RAD), z = Math.sin(ang * RAD), d = centro ? -ancho / 2 : 0; return this.dibuja({ lado, temblor: 0.03, ancho: Math.max(0.05, alto * 0.075), ...o, trazos: trazos.map(t => t.map(p => { const a = (p[0] + d) * alto, b = p[1] * alto * estira; return [x + lado * (a * c - b * z), s + a * z + b * c]; })) }); }
  /** Un garabato en unidades propias, puesto en la hoja. `arriba`: grados desde «hacia el fondo». */
  pon(trazos, { x, s, ang = 0, e = 1, estira = 1, lado = 1, ...o }) { const c = Math.cos(ang * RAD), z = Math.sin(ang * RAD); return this.dibuja({ lado, ...o, trazos: trazos.map(t => t.map(p => { const a = p[0] * e, b = p[1] * e * estira; return [x + lado * (a * c - b * z), s + a * z + b * c]; })) }); }
  texturas() {
    const t = (d, w, h, f, ty) => { const q = new THREE.DataTexture(d, w, h, f, ty); q.magFilter = q.minFilter = THREE.NearestFilter; q.generateMipmaps = false; q.needsUpdate = true; return q; }; this.tRayas = t(this.dat, this.W, this.H * 2, THREE.RGFormat, THREE.UnsignedByteType); this.pts = this.pts.slice(0, Math.ceil(this.np / 256) * 1024); this.tPuntos = t(this.pts, 256, this.pts.length / 1024, THREE.RGBAFormat, THREE.FloatType); this.tCel = t(this.cel, this.CW, this.CH * 2, THREE.RedFormat, THREE.UnsignedByteType); this.tAv = t(this.av, 256, 1, THREE.RGBAFormat, THREE.FloatType); this.dist = null; return this;
  }
  avanza(D, k) { if (D.k === k) return; if (k > 0 && D.aparte && !D.antes) this.graba(D); D.k = k; this.av[D.n * 4] = k; this.tAv.needsUpdate = true; }
  /** Graba un dibujo de los que van aparte: solo el trozo de lámina que le toca, en las tres texturas. */
  graba(D) {
    const { W, H, m, dat, cel, CW, CH, dw, dh } = this, den = this.tDen.image.data, x = [], y = [], canal = D.lado > 0 ? 0 : 1; for (const a of [D.c[0], D.c[2]]) for (const b of [D.c[1], D.c[3]]) { x.push((a * SEN + b * COS) / m); y.push((-a * COS + b * SEN) / m); }
    const caja = (w, h, aire) => { const e = w / W, g = h / H, x0 = Math.max(0, Math.floor(Math.min(...x) * e - aire)), y0 = Math.max(0, Math.floor(Math.min(...y) * g - aire)); return [x0, y0, Math.min(w, Math.ceil(Math.max(...x) * e + aire)) - x0, Math.min(h, Math.ceil(Math.max(...y) * g + aire)) - y0]; }, A = caja(W, H, 5), B = caja(CW, CH, 2), E = caja(dw, dh, 3); if (canal) { A[1] += H; B[1] += CH; }
    D.antes = [[this.tRayas, W, 2, A], [this.tCel, CW, 1, B], [this.tDen, dw, 4, E]].map(([t, w, c, z]) => ({ t, w, c, z, d: trozo(t.image.data, w, c, z) }));
    this.base = A[1] * W; this.dist = new Float32Array(A[3] * W).fill(99); for (let j = 0; j < A[3]; j++) for (let i = A[0]; i < A[0] + A[2]; i++) { const q = (A[1] + j) * W + i, n = dat[q * 2] + dat[q * 2 + 1] * 256; if (n) this.dist[j * W + i] = this._hasta(n, i, A[1] + j - (canal ? H : 0)); }
    this.dbase = E[1] * dw; this.den = [null, null]; const nuevo = this.den[canal] = new Float32Array(E[3] * dw); this._traza(D); for (let i = 0; i < nuevo.length; i++) if (nuevo[i]) { const q = (this.dbase + i) * 4 + canal; den[q] = Math.min(255, den[q] + nuevo[i] * 255); }
    this.dist = this.den = null; this.base = this.dbase = 0; this.suben.push(...D.antes); void cel;
  }
  /** Lo contrario: la hoja se queda como si nunca hubiera estado. Si hay varios uno encima de otro, primero el último. */
  borra(D) { this.avanza(D, 0); if (!D.antes) return; for (const { t, w, c, z, d } of D.antes) { const o = t.image.data; for (let j = 0; j < z[3]; j++) o.set(d.subarray(j * z[2] * c, (j + 1) * z[2] * c), ((z[1] + j) * w + z[0]) * c); } this.suben.push(...D.antes); D.antes = null; }
  /** Lleva a la tarjeta los trozos que han cambiado. Se llama al pintar. */
  sube(r) { for (const { t, w, c, z } of this.suben.splice(0)) { const q = new THREE.DataTexture(trozo(t.image.data, w, c, z), z[2], z[3], t.format, t.type); r.copyTextureToTexture(new THREE.Vector2(z[0], z[1]), q, t); q.dispose(); } }
  /** Dónde va la punta del lápiz: [x, s, rumbo], o null si está en el aire. */
  punta(D) {
    if (!D.va_) { let w = 0; D.va_ = D.trazos.map(t => { const l = new Float32Array(t.length); l[0] = w; for (let i = 1; i < t.length; i++) l[i] = w += Math.hypot(t[i][0] - t[i - 1][0], t[i][1] - t[i - 1][1]); w += 0.6; return l; }); } const w = D.k * D.largo;
    for (let j = 0; j < D.va_.length; j++) { const l = D.va_[j]; if (w > l[l.length - 1]) continue; if (w < l[0]) return null; let i = 1; while (l[i] < w) i++; const a = D.trazos[j][i - 1], b = D.trazos[j][i], k = (w - l[i - 1]) / (l[i] - l[i - 1] || 1); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, Math.atan2(b[1] - a[1], b[0] - a[0])]; } return null;
  }
}

/** Las rayas en el sombreador. `raya(uv, lado)` da cuánto lápiz o tinta hay (0..1), lo que aprieta y si los trazos de al lado ya están hechos (−1 si no hay ninguno); `hecho(uv, lado)`, cuánto lleva el dibujo que pasa por ahí, para verlo de lejos. */
const CH = Math.ceil(256 * ANCHO / LARGO);
export const RAYAS = /* glsl */`
uniform highp sampler2D uRayas, uPuntos, uCeldas, uAvance; uniform vec3 uRayasT;   // ancho, alto y metros de cada celda. uAvance, por dibujo: lo que lleva, lo que avanza por celda, medio grueso y tono
vec4 punto(int k){ return texelFetch(uPuntos, ivec2(k & 255, k >> 8), 0); }
/** Lo que tapa el tramo que va de a hasta b, con las puntas redondas. */
float tramo(vec2 p, vec4 a, vec4 b, vec4 c, vec2 gx, vec2 gy){
  vec2 u = b.xy - a.xy, q = p - a.xy; float l = max(dot(u, u), 1e-6), h = clamp(dot(q, u)/l, 0., 1.); q -= u*h; float d = length(q); vec2 s = vec2(-u.y, u.x)*inversesqrt(l), n = d > 1e-3 ? q/d : s; float an = max(abs(dot(gx, s)) + abs(dot(gy, s)), abs(dot(gx, n)) + abs(dot(gy, n))) + .02;   // en las puntas manda el lado que peor se ve: si no, salen motas de lejos
  return clamp((c.z - d)/an + .5, 0., 1.)*min(1., c.z*2./an)*smoothstep(0., .6, (c.x - mix(a.z, b.z, h))/max(c.y, 1e-6) + step(1., c.x)*4.)*step(1e-4, c.x);
}
vec3 raya(vec2 uv, float lado){
  vec2 T = uRayasT.xy, p = uv*T, gx = dFdx(p), gy = dFdy(p); vec3 sal = vec3(0., 0., -1.); ivec2 e = ivec2(floor(p - .5)), tope = ivec2(T) - 1; int oy = lado < 0. ? int(T.y + .5) : 0, antes = 0;
  for (int i = uCero; i < 4; i++) {
    vec2 t = texelFetch(uRayas, clamp(e + ivec2(i & 1, i >> 1), ivec2(0), tope) + ivec2(0, oy), 0).rg*255.; int k = int(t.x + t.y*256. + .5); if (k == 0 || k == antes) continue; antes = k;
    // el tramo que la celda tiene más cerca y los dos que siguen el mismo trazo
    vec4 z = punto(k - 1), a = punto(k), b = punto(k + 1), y = punto(k + 2), c = texelFetch(uAvance, ivec2(int(a.w + .5), 0), 0); float v = tramo(p, a, b, c, gx, gy); if (z.w > 0.) v = max(v, tramo(p, z, a, c, gx, gy)); if (b.w > 0.) v = max(v, tramo(p, b, y, c, gx, gy));
    if (v*c.w > sal.x*sal.y) sal.xy = vec2(v, c.w); sal.z = max(sal.z, step(a.z, c.x)*step(1e-4, c.x));
  }
  return sal;
}
float hecho(vec2 uv, float lado){ return texelFetch(uAvance, ivec2(int(texelFetch(uCeldas, ivec2(clamp(uv, vec2(0.), vec2(.9999))*vec2(256., ${CH}.)) + ivec2(0, lado < 0. ? ${CH} : 0), 0).x*255. + .5), 0), 0).x; }
`;

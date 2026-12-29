// Útiles de obra de la Corona: vigas, arcos con grosor, bocas de los vecinos y lo que se repite por toda la calle.
import * as THREE from 'three';
import { V, TAU, Bloque, caja, torno, bola, tubo, derecha, barrido } from '../comun/formas.js';

export const ZC = 'calle', NO = { zona: ZC, choca: false };
/** Pone piezas de una zona: `pon(geo, material, dónde, opciones)`. Con `dónde` a null, las medidas ya son del mundo. */
export const ponedor = (S, op, base = null) => (g, m, en, mas) => S.pieza(g, m, { ...(en === null ? {} : { en: en ?? base }), ...op, ...mas });

/** Arco con grosor: `pts` [[x, y], …] es su cara de dentro, de izquierda a derecha por arriba; crece `hondo` hacia fuera y `ancho` en z. */
export function arcada(pts, hondo, ancho, { cantos = true } = {}) {
  const B = new Bloque(), n = pts.length, a = ancho / 2, P = [], Q = [], O = [];
  for (let i = 0; i < n; i++) { const p = pts[i], u = pts[Math.max(0, i - 1)], w = pts[Math.min(n - 1, i + 1)], dx = w[0] - u[0], dy = w[1] - u[1], l = Math.hypot(dx, dy) || 1, o = [-dy / l, dx / l]; O.push(o); P.push(p); Q.push([p[0] + o[0] * hondo, p[1] + o[1] * hondo]); }
  const tira = (A, C, nor, za, zb) => { const s = B.nv; for (let i = 0; i < n; i++) { const m = nor(i); B.v(A[i][0], A[i][1], za, ...m); B.v(C[i][0], C[i][1], zb, ...m); } for (let i = 0; i < n - 1; i++) B.q(s + i * 2, s + i * 2 + 1, s + i * 2 + 3, s + i * 2 + 2); };
  tira(P, P, (i) => [-O[i][0], -O[i][1], 0], -a, a); if (cantos) tira(Q, Q, (i) => [O[i][0], O[i][1], 0], -a, a); tira(P, Q, () => [0, 0, 1], a, a); tira(P, Q, () => [0, 0, -1], -a, -a); return derecha(B.geo());
}
/** Contorno de una puerta con arco de medio punto, de abajo a la izquierda a abajo a la derecha. */
export const contornoPuerta = (ancho, alto, n = 18, y = 0) => { const r = ancho / 2, h = alto - r, p = []; for (let i = 0; i <= 4; i++) p.push([-r, y + (h - y) * i / 4]); for (let i = 1; i < n; i++) { const a = Math.PI * (1 - i / n); p.push([Math.cos(a) * r, h + Math.sin(a) * r]); } for (let i = 0; i <= 4; i++) p.push([r, h - (h - y) * i / 4]); return p; };
/** Arco de círculo en el plano XY entre dos ángulos (en radianes), de izquierda a derecha. */
export const arco = (R, y0, a, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [Math.cos(t) * R, y0 + Math.sin(t) * R]; });
/** Viga recta de sección w × h entre dos puntos. */
export function viga(a, b, w = 0.1, h = w, bisel = 0) { const d = b.clone().sub(a), l = d.length(), m = new THREE.Matrix4().lookAt(a, b, Math.abs(d.y / l) > 0.98 ? V(1, 0, 0) : V(0, 1, 0)); return caja(w, h, l, bisel).applyMatrix4(m.setPosition(a.clone().lerp(b, 0.5))); }
/** Balaustre, bola y tornillo: piezas de torno que se repiten. */
export const PERNO = torno([[0.05, 0], [0.045, 0.02], [0.02, 0.035], [0, 0.036]], 7, { pliegue: 1.2 }), BOLITA = bola(0.05, 0.05, 0.05, 9, 6);
/** Piel que envuelve un arco de puerta a lo largo de un pasadizo: de z = 0 a z = −largo. `dentro`: la cara buena mira al paso. */
export function pasadizo(ancho, alto, largo, { n = 18, m = 3, dentro = true, y = 0 } = {}) { const c = contornoPuerta(ancho, alto, n, y), B = new Bloque(), k = c.length; for (let j = 0; j <= m; j++) for (let i = 0; i < k; i++) { const u = c[Math.max(0, i - 1)], w = c[Math.min(k - 1, i + 1)], dx = w[0] - u[0], dy = w[1] - u[1], l = Math.hypot(dx, dy) || 1, s = dentro ? -1 : 1; B.v(c[i][0], c[i][1], -largo * j / m, -dy / l * s, dx / l * s, 0); } for (let j = 0; j < m; j++) for (let i = 0; i < k - 1; i++) B.q(j * k + i, j * k + i + 1, (j + 1) * k + i + 1, (j + 1) * k + i); return derecha(B.geo()); }
/** Maceta de torno con reborde; `r` en la boca. */
export const maceta = (r, h, n = 12) => torno([[0, 0], [r * 0.66, 0], [r * 0.70, h * 0.06], [r * 0.92, h * 0.78], [r * 1.02, h * 0.80], [r * 1.05, h * 0.98], [r * 0.95, h], [r * 0.86, h * 0.86], [0, h * 0.86]], n, { pliegue: 0.7 });
/** Regadera de latón. Pico hacia +X. */
export function regadera(e = 1) { const g = [torno([[0, 0], [0.30, 0], [0.33, 0.03], [0.33, 0.44], [0.27, 0.54], [0.20, 0.56], [0.19, 0.60]], 16, { pliegue: 0.7 }), tubo([V(0.30, 0.12, 0), V(0.55, 0.30, 0), V(0.78, 0.62, 0)], (t) => 0.055 - 0.022 * t, 8), torno([[0.03, 0], [0.13, 0.09], [0.125, 0.105], [0, 0.10]], 12).applyMatrix4(new THREE.Matrix4().compose(V(0.77, 0.60, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.75)), V(1, 1, 1))), tubo([V(-0.31, 0.12, 0), V(-0.56, 0.30, 0), V(-0.50, 0.60, 0), V(-0.18, 0.58, 0)], 0.024, 7), tubo([V(-0.2, 0.57, 0), V(-0.1, 0.80, 0), V(0.1, 0.80, 0), V(0.2, 0.57, 0)], 0.022, 7)]; return g.map((q) => q.scale(e, e, e)); }
export { V, TAU };
/** Listón largo a lo largo de z, ya troceado cada `paso` metros para que la luz no lo llene de triángulos. De z = 0 a z = −largo. */
export function liston(w, h, largo, paso = 1.2, { bisel = 0, tapas = true } = {}) { const X = w / 2, Y = h / 2, c = bisel, sec = c ? [[-X + c, -Y], [X - c, -Y], [X, -Y + c], [X, Y - c], [X - c, Y], [-X + c, Y], [-X, Y - c], [-X, -Y + c]] : [[-X, -Y], [X, -Y], [X, Y], [-X, Y]], n = Math.max(1, Math.round(largo / paso)); return barrido(sec, Array.from({ length: n + 1 }, (_, i) => V(0, 0, -largo * i / n)), { pliegue: 0.5, tapas }); }
/** Camino recto a lo largo de z, con un punto cada `paso` metros. */
export const recta = (x, y, za, zb, paso = 1.2) => { const n = Math.max(1, Math.round(Math.abs(za - zb) / paso)); return Array.from({ length: n + 1 }, (_, i) => V(x, y, za + (zb - za) * i / n)); };

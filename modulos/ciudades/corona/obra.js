// Útiles de obra de la Corona: vigas, arcos con grosor, bocas de los vecinos y lo que se repite por toda la calle.
import * as THREE from 'three';
import { V, TAU, Bloque, caja, torno, bola, tubo, derecha, barrido, matriz } from '../comun/formas.js';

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
/** Piel que envuelve un arco de puerta a lo largo de un pasadizo: de z = 0 a z = −largo. `dentro`: la cara buena mira al paso. Con `paso` sale en cuadros iguales de ese tamaño: donde da el sol, la sombra se corta limpia. */
export function pasadizo(ancho, alto, largo, { n = 18, m = 3, dentro = true, y = 0, paso = 0 } = {}) {
  let c = contornoPuerta(ancho, alto, n, y); if (paso) { const r = ancho / 2, h = alto - r, a = Math.max(1, Math.round((h - y) / paso)), o = Math.max(4, Math.round(Math.PI * r / paso)); m = Math.max(1, Math.round(largo / paso)); c = []; for (let i = 0; i <= a; i++) c.push([-r, y + (h - y) * i / a]); for (let i = 1; i < o; i++) { const g = Math.PI * (1 - i / o); c.push([Math.cos(g) * r, h + Math.sin(g) * r]); } for (let i = 0; i <= a; i++) c.push([r, h - (h - y) * i / a]); }
  const B = new Bloque(), k = c.length; for (let j = 0; j <= m; j++) for (let i = 0; i < k; i++) { const u = c[Math.max(0, i - 1)], w = c[Math.min(k - 1, i + 1)], dx = w[0] - u[0], dy = w[1] - u[1], l = Math.hypot(dx, dy) || 1, s = dentro ? -1 : 1; B.v(c[i][0], c[i][1], -largo * j / m, -dy / l * s, dx / l * s, 0); } for (let j = 0; j < m; j++) for (let i = 0; i < k - 1; i++) B.q(j * k + i, j * k + i + 1, (j + 1) * k + i + 1, (j + 1) * k + i); return derecha(B.geo()); }
/** Maceta de torno con reborde; `r` en la boca. */
export const maceta = (r, h, n = 12) => torno([[0, 0], [r * 0.66, 0], [r * 0.70, h * 0.06], [r * 0.92, h * 0.78], [r * 1.02, h * 0.80], [r * 1.05, h * 0.98], [r * 0.95, h], [r * 0.86, h * 0.86], [0, h * 0.86]], n, { pliegue: 0.7 });
/** Regadera de latón. Pico hacia +X. */
export function regadera(e = 1, k = 1) { const q = (n) => Math.max(4, Math.round(n * k)), g = [torno([[0, 0], [0.30, 0], [0.33, 0.03], [0.33, 0.44], [0.27, 0.54], [0.20, 0.56], [0.19, 0.60], [0.172, 0.598], [0.168, 0.50], [0, 0.50]], q(16), { pliegue: 0.7 }), tubo([V(0.30, 0.12, 0), V(0.55, 0.30, 0), V(0.78, 0.62, 0)], (t) => 0.055 - 0.022 * t, q(8)), torno([[0.03, 0], [0.13, 0.09], [0.125, 0.105], [0, 0.10]], q(12)).applyMatrix4(new THREE.Matrix4().compose(V(0.77, 0.60, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, -0.75)), V(1, 1, 1))), tubo([V(-0.31, 0.12, 0), V(-0.56, 0.30, 0), V(-0.50, 0.60, 0), V(-0.18, 0.58, 0)], 0.024, q(7)), tubo([V(-0.2, 0.57, 0), V(-0.1, 0.80, 0), V(0.1, 0.80, 0), V(0.2, 0.57, 0)], 0.022, q(7))]; return g.map((p) => p.scale(e, e, e)); }
export { V, TAU };
/** Listón largo a lo largo de z, ya troceado cada `paso` metros para que la luz no lo llene de triángulos. De z = 0 a z = −largo. */
export function liston(w, h, largo, paso = 1.2, { bisel = 0, tapas = true } = {}) { const X = w / 2, Y = h / 2, c = bisel, sec = c ? [[-X + c, -Y], [X - c, -Y], [X, -Y + c], [X, Y - c], [X - c, Y], [-X + c, Y], [-X, Y - c], [-X, -Y + c]] : [[-X, -Y], [X, -Y], [X, Y], [-X, Y]], n = Math.max(1, Math.round(largo / paso)); return barrido(sec, Array.from({ length: n + 1 }, (_, i) => V(0, 0, -largo * i / n)), { pliegue: 0.5, tapas }); }
/** Camino recto a lo largo de z, con un punto cada `paso` metros. */
export const recta = (x, y, za, zb, paso = 1.2) => { const n = Math.max(1, Math.round(Math.abs(za - zb) / paso)); return Array.from({ length: n + 1 }, (_, i) => V(x, y, za + (zb - za) * i / n)); };

/**
 * Taller de una pieza: se trabaja en sus propias medidas (la puerta en +z, se entra hacia −z) y él lo lleva a su sitio del mundo.
 * `T.pon(geo, material, dónde, opciones)`, `T.luz({…})`, `T.choque(geo, dónde)`, `T.p(x, y, z)` → punto del mundo, `T.en({…})` → matriz, `T.ry(a)` → giro en el mundo.
 */
export function taller(S, zona, b) {
  const giro = b.ry ?? 0, B = matriz({ x: b.x, y: b.y || 0, z: b.z, ry: giro }), T = { zona, base: B, en: (e) => (e ? B.clone().multiply(matriz(e)) : B.clone()), p: (x = 0, y = 0, z = 0) => V(x, y, z).applyMatrix4(B), ry: (a = 0) => a + giro, dir: (x, y, z) => V(x, y, z).applyAxisAngle(V(0, 1, 0), giro) };
  T.pon = (g, m, e, op) => S.pieza(g, m, { zona, choca: false, ...op, en: T.en(e) }); T.luz = (o) => { const p = T.p(o.x, o.y, o.z), l = { ...o, x: p.x, y: p.y, z: p.z }; if (o.hacia) { const d = T.dir(...o.hacia); l.hacia = [d.x, d.y, d.z]; } S.luz(l); return p; }; T.choque = (g, e) => S.choque(g, { en: T.en(e) }); T.sitio = (x, y, z, ry = 0) => { const p = T.p(x, y, z); return { x: p.x, y: p.y, z: p.z, ry: T.ry(ry) }; }; return T;
}
/** Lo que sube el arco de una puerta a `d` metros de su eje. */
const altoArco = (d, ancho, alto) => { const r = ancho / 2; return Math.abs(d) >= r ? 0 : alto - r + Math.sqrt(r * r - d * d); };
/**
 * Muro redondo con puertas de arco. `perfil(v)` da el radio a cada altura (v de 0 a 1), para que se abombe o se cierre; `puertas` = [{ a, ancho, alto }], con `a` = ángulo (0 = +z).
 * Mira hacia dentro si no se dice `fuera`.
 */
export function muroRedondo(R, y1, { y0 = 0, puertas = [], n = 48, nv = 6, fuera = false, perfil = null, desde = 0, hasta = TAU, uv = null } = {}) {
  const A = []; for (let i = 0; i <= n; i++) A.push(desde + (hasta - desde) * i / n); for (const p of puertas) { const w = Math.asin(p.ancho / 2 / R); for (let i = -8; i <= 8; i++) { A.push(p.a + w * 0.9999 * Math.sin(i / 8 * Math.PI / 2)); } A.push(p.a - w - 5e-4, p.a + w + 5e-4); }   // la columna de fuera, separada de la de dentro más de lo que el filtro junta: si no, la jamba sale en diagonal y se ve el espacio por el pico
  const L = A.map((a) => (hasta - desde > TAU - 1e-3 ? ((a % TAU) + TAU) % TAU : a)).sort((a, b) => a - b).filter((a, i, l) => !i || a - l[i - 1] > 2e-4); if (hasta - desde > TAU - 1e-3) L.push(L[0] + TAU);
  const base = (a) => { let y = y0; for (const p of puertas) { const d = Math.atan2(Math.sin(a - p.a), Math.cos(a - p.a)); if (Math.abs(d) < 1.2) y = Math.max(y, altoArco(Math.sin(d) * R, p.ancho, p.alto)); } return y; }, rad = (y) => (perfil ? perfil((y - y0) / (y1 - y0)) * R : R), B = new Bloque(), U = [], s = fuera ? 1 : -1;
  for (const a of L) { const b = base(a); for (let j = 0; j <= nv; j++) { const y = b + (y1 - b) * j / nv, r = rad(y), dr = perfil ? (rad(y + 0.02) - rad(y - 0.02)) / 0.04 : 0, l = Math.hypot(1, dr); B.v(Math.sin(a) * r, y, Math.cos(a) * r, Math.sin(a) / l * s, -dr / l * s, Math.cos(a) / l * s); if (uv) U.push(...uv(a, y)); } }
  const m = nv + 1; for (let i = 0; i < L.length - 1; i++) for (let j = 0; j < nv; j++) B.q(i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1); const g = derecha(B.geo()); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g;
}
/** Choques de un muro redondo: cajas en corro, con el hueco de las puertas. */
export function corral(T, R, alto, { puertas = [], n = 28, grueso = 0.5, y = 0 } = {}) { for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * TAU, w = R * TAU / n; if (puertas.some((p) => Math.abs(Math.atan2(Math.sin(a - p.a), Math.cos(a - p.a))) < Math.asin(p.ancho / 2 / R) + 0.5 * TAU / n)) continue; T.choque(new THREE.BoxGeometry(w * 1.06, alto, grueso), { x: Math.sin(a) * (R + grueso / 2), y: y + alto / 2, z: Math.cos(a) * (R + grueso / 2), ry: a }); } for (const p of puertas) { const w = Math.asin(p.ancho / 2 / R), dw = TAU / n; for (const s of [-1, 1]) { const a = p.a + s * (w + dw * 0.5); T.choque(new THREE.BoxGeometry(R * dw, alto, grueso), { x: Math.sin(a) * (R + grueso / 2), y: y + alto / 2, z: Math.cos(a) * (R + grueso / 2), ry: a }); } } }
/** Suelo redondo: disco con centro de verdad y anillos regulares. */
export function rueda(R, { n = 48, m = 6, y = 0, dentro = 0, uv = false } = {}) { const B = new Bloque(), U = [], c = dentro <= 0; if (c) { B.v(0, y, 0, 0, 1, 0); U.push(0.5, 0.5); } for (let j = c ? 1 : 0; j <= m; j++) { const r = dentro + (R - dentro) * j / m; for (let i = 0; i < n; i++) { const a = i / n * TAU; B.v(Math.cos(a) * r, y, Math.sin(a) * r, 0, 1, 0); U.push(0.5 + Math.cos(a) * r / R / 2, 0.5 - Math.sin(a) * r / R / 2); } } const f = (j, i) => (c ? 1 : 0) + j * n + (i % n); if (c) for (let i = 0; i < n; i++) B.t(0, f(0, i + 1), f(0, i)); const J = c ? m - 1 : m; for (let j = 0; j < J; j++) for (let i = 0; i < n; i++) B.q(f(j, i), f(j, i + 1), f(j + 1, i + 1), f(j + 1, i)); const g = derecha(B.geo()); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return g; }
/** Cuenco, taza o plato: torno con grosor. */
export const cuenco = (r, h, n = 14, g = 0.018) => torno([[0, 0], [r * 0.45, 0], [r * 0.5, h * 0.08], [r * 0.86, h * 0.55], [r, h], [r - g, h], [r * 0.82 - g, h * 0.58], [r * 0.4, h * 0.16], [0, h * 0.14]], n, { pliegue: 0.9 });

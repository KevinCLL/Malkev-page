// medidas.js · Las medidas del último sitio y las cuatro formas que usan todas sus piezas.
// Todo está pensado para tres tallas a la vez: 0,6, 2,3 y 9 metros. Lo mediano (E = 1) es lo que le sirve al capitán.
import * as THREE from 'three';
import { lomas } from '../../motor/formas.js';

export const PI = Math.PI, TAU = PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), esc = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mez = (a, b, t) => a + (b - a) * t;
export const Tr = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, e = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), Array.isArray(e) ? V(...e) : V(e, e, e));
export const caja = (a, b, c) => new THREE.BoxGeometry(a, b, c), cil = (r0, r1, h, n = 16, abierto = false) => new THREE.CylinderGeometry(r1, r0, h, n, 1, abierto);
/** Las tres tallas, en veces la del capitán. */
export const TALLAS = [0.26, 1, 3.9];

/** La casa: el umbral de la puerta, en el origen; la fachada mira a +Z. Son las medidas de la hoja de papel, a 9,5 cm por línea. */
export const CASA = { x0: -5.8, x1: 13.2, z0: -10.5, z1: 0, alero: 9.9, cumbre: 15.8, muro: 0.4, techo: 9 };
export const DENTRO = { x0: CASA.x0 + CASA.muro, x1: CASA.x1 - CASA.muro, z0: CASA.z0 + CASA.muro, z1: -CASA.muro };
export const PUERTA = { w: 3.6, recto: 7.9, arco: 0.84, alto: 8.74 }, VENTANA_F = { x: 7.5, y0: 4.7, y1: 7.6, w: 3.4 }, OJO = { x: -3.9, y: 5.3, r: 0.86 }, VENTANA_C = { x: -1, y0: 4.1, y1: 8.1, w: 4.6 }, TRASERA = { x: 8.45, w: 3.2, alto: 6.4 }, GATERA = { x: -4.35, w: 1.15, alto: 2.15 };
export const PORCHE = { x0: 13.2, x1: 21, z0: -6.2, z1: 1.5, y: 0.56, alto: 8.3, farol: { x: 17.1, y: 5.3, z: 1.1 } };
export const COLINA = { x: 3, z: 8, r: 45 }, LLEGADA = { x: -3, z: 43.5, r: 4.6 };

/** El camino bueno: da un rodeo por toda la colina. `t` va de 0 (donde se posa la Libélula) a 1 (la puerta). */
const CURVA = new THREE.CatmullRomCurve3([[-1.6, 39.4], [4.6, 37.6], [12.4, 33.4], [18.8, 26.4], [20.2, 18.2], [15.2, 12.4], [8.2, 14.4], [2, 20], [-5.8, 21.8], [-12, 17.2], [-12.4, 10.4], [-7.6, 6.3], [-2.4, 6.2], [0, 4.4], [0, 1.9]].map(([x, z]) => V(x, 0, z)), false, 'centripetal'), N = 220, FINO = Array.from({ length: N + 1 }, (_, i) => CURVA.getPointAt(i / N));
export const LARGO = CURVA.getLength(), puntoCamino = t => CURVA.getPointAt(lim(t)), rumboCamino = t => CURVA.getTangentAt(lim(t));
export function camino(x, z) { let d = 1e9, t = 0; for (let i = 0; i < N; i++) { const a = FINO[i], b = FINO[i + 1], ux = b.x - a.x, uz = b.z - a.z, k = lim(((x - a.x) * ux + (z - a.z) * uz) / (ux * ux + uz * uz)), e = Math.hypot(x - a.x - ux * k, z - a.z - uz * k); if (e < d) { d = e; t = (i + k) / N; } } return { d, t }; }
/** El corto: hierba pisada, en línea recta. */
export const corto = (x, z) => { const ax = -1.6, az = 39, bx = 0.2, bz = 5, ux = bx - ax, uz = bz - az, k = lim(((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)), s = Math.sin(k * 9) * 0.5; return Math.hypot(x - ax - ux * k - s, z - az - uz * k); };
/** Lo que crece todo al acercarse a la casa: 1 donde se posa la nave, 4 junto a la puerta. De lejos parece que está ahí al lado. */
export const talla = (x, z) => Math.pow(4, 1 - lim((Math.hypot(x - lim(x, CASA.x0, PORCHE.x1), z - lim(z, CASA.z0, 1.5)) - 5) / 33));
/** Lo lejos que queda el borde: 0 en el centro, 1 donde se acaba el mundo. */
export const borde = (x, z) => Math.hypot(x - COLINA.x, z - COLINA.z) / (COLINA.r * (0.965 + 0.07 * lomas(x * 0.05 + 3, 2, z * 0.05, { octavas: 3, s: 5 })));
/** Distancia a la huella de la casa (0 dentro). */
export const aCasa = (x, z) => Math.hypot(x - lim(x, CASA.x0, PORCHE.x1 + 0.4), z - lim(z, CASA.z0 - 4.6, 1.6));
export function altura(x, z) {
  const b = borde(x, z), l = Math.hypot(x - LLEGADA.x, z - LLEGADA.z), c = aCasa(x, z), g = lomas(x * 0.07, 3, z * 0.07, { octavas: 3, s: 7 }) - 0.5, f = lomas(x * 0.4, 5, z * 0.4, { octavas: 3, s: 12 }) - 0.5, s = camino(x, z);
  let y = -5.4 * esc(0.22, 1, b) + g * 1.9 * esc(2, 12, c) + f * 0.26 * esc(0.6, 2.2, s.d) * esc(1, 5, c); y -= 0.06 * esc(1.6, 0.4, s.d) * esc(1, 3, c);
  y = mez(-0.06, y, esc(0.4, 13, c)); y = mez(y, LLEGADA_Y - 0.02, esc(LLEGADA.r + 4, LLEGADA.r + 0.2, l)); if (b > 0.96) y -= 13 * Math.pow(lim((b - 0.96) / 0.2), 1.3) + (b > 1.02 ? f * 5 * lim((b - 1.02) * 9) : 0); return y;
}
export const LLEGADA_Y = -4.15;

/** Se elige un tono cerca del de la pieza: ninguna tabla es igual que la de al lado. */
export const tinta = (c, r, k = 0.1) => { const q = new THREE.Color(c); return `#${q.multiplyScalar(1 + (r() - 0.5) * 2 * k).getHexString()}`; };
/** Un color por trozo: `cual(x, y, z)` dice en qué trozo cae el punto. Para juntar cien tablas en una pieza sin que salgan iguales. */
export const porTrozos = (c, cual, k = 0.12) => { const q = new THREE.Color(c); const b = [q.r, q.g, q.b].map(v => v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055); return (x, y, z, nx, ny, nz) => { const i = cual(x, y, z, nx, ny, nz) | 0, h = Math.sin(i * 127.1 + 311.7) * 43758.5453, f = 1 + (h - Math.floor(h) - 0.5) * 2 * k, h2 = Math.sin(i * 269.5 + 183.3) * 43758.5453, w = (h2 - Math.floor(h2) - 0.5) * 0.05; return [lim(b[0] * f * (1 + w)), lim(b[1] * f), lim(b[2] * f * (1 - w))]; }; };
/** Le da la vuelta a una pieza de izquierda a derecha, sin dejarla del revés. */
export const espejo = g => { g.scale(-1, 1, 1); const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } return g; };
/** Un suelo o un tablero de n tablas a lo largo de x, vistas solo por arriba (el resto lo pone una caja lisa debajo): la centésima parte de triángulos que con cantos redondos. */
export const tablas = (l, a, n, junta, rend = 0.006) => junta(Array.from({ length: n }, (_, i) => [new THREE.PlaneGeometry(l, a / n - rend).rotateX(-PI / 2), Tr(0, 0, -a / 2 + (i + 0.5) * a / n)]));

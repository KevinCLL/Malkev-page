// muebles.js · Las formas que se repiten a tres tallas: sillas, teteras, sillones, zapatillas, tazas y fogones. Cada una da su lista [[geometría, material, matriz], …] a tamaño del capitán.
import * as THREE from 'three';
import { torno, tubo, cajaRedonda, junta, deListas } from '../../motor/formas.js';
import { PI, TAU, V, Tr, caja, cil, lim, mez } from './medidas.js';

export const LATON = { base: 'latón' }, HIERRO = { base: 'casco-oscuro', color: '#2c2638', rugosidad: 0.55, metal: 0.5 }, PLANCHA = { base: 'casco-oscuro', color: '#564c60', rugosidad: 0.5, metal: 0.25 };
export const cojin = (x, y, z, r = 0.06, b = 0.02) => { const g = cajaRedonda(x, y, z, r, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / x * 2, w = p.getZ(i) / z * 2, q = p.getY(i) / y * 2; p.setY(i, p.getY(i) + Math.sign(q) * Math.abs(q) * b * (1 - u * u) * (1 - w * w)); } g.computeVertexNormals(); return g; };
/** Echa una lista de partes como piezas quietas, colocada con una matriz y una escala. */
export const echa = (S, partes, M, op = {}) => { for (const [g, m, en] of partes) S.pieza(g, m, { en: en ? new THREE.Matrix4().multiplyMatrices(M, en) : M, ...op }); };

/** Una silla. `alto`: del asiento. `c`: su color. `ancha`: lo ancho del asiento. */
export function silla({ alto = 0.46, c = '#7a5fb0', ancha = 0.56, respaldo = 0.62, banda = true, madera = '#8a674f' }) {
  const m = { base: 'madera', color: madera, rugosidad: 0.55, grano: 0.3 }, p = { base: 'madera', color: c, rugosidad: 0.5, grano: 0.3 }, l = [], f = ancha * 0.92, k = ancha / 2 - 0.035, q = f / 2 - 0.035, t = [];
  l.push([cajaRedonda(ancha, 0.045, f, 0.018, 1), p, Tr(0, alto - 0.0225, 0)]); for (const s of [-1, 1]) for (const z of [-1, 1]) t.push([cil(0.017, 0.024, alto - 0.03, 7), Tr(s * (k + 0.02 * (alto > 0.5 ? 1 : 0.5)), (alto - 0.03) / 2, z * q, z * 0.03, 0, -s * 0.04)]);
  if (alto > 0.3) for (const [y, z] of [[0.42, 1], [0.3, -1]]) t.push([cil(0.012, 0.012, k * 2, 6).rotateZ(PI / 2), Tr(0, alto * y, z * q)]); if (alto > 0.6) t.push([cajaRedonda(k * 2 + 0.03, 0.03, 0.12, 0.01, 1), Tr(0, alto * 0.46, q + 0.05)]);
  for (const s of [-1, 1]) t.push([cil(0.018, 0.015, respaldo, 7), Tr(s * k, alto + respaldo / 2 - 0.02, -q - 0.02, -0.12)]); if (banda) l.push([cajaRedonda(k * 2 + 0.07, 0.17, 0.026, 0.012, 1), p, Tr(0, alto + respaldo - 0.1, -q - 0.056, -0.12)]); for (const x of [-0.3, 0, 0.3]) t.push([cil(0.009, 0.009, respaldo - 0.17, 5), Tr(x * k * 1.4, alto + respaldo / 2 - 0.1, -q - 0.02, -0.1)]);
  l.push([junta(t), m, null]); return l;
}
/** Una tetera de barriga, de 26 cm. Las partes van sueltas: cuerpo, asa y pico, tapa. */
export function tetera(c = '#5b8f8a', { metal = false } = {}) {
  const m = metal ? { base: 'cobre', rugosidad: 0.3 } : { tipo: 'liso', color: c, rugosidad: 0.28 }; return [[torno([[0.075, 0], [0.1, 0.012], [0.13, 0.06], [0.133, 0.095], [0.112, 0.145], [0.07, 0.172], [0.062, 0.176], [0.055, 0.172]], 24), m, null], [torno([[0.064, 0.172], [0.066, 0.178], [0.04, 0.196], [0.014, 0.203], [0.012, 0.211], [0.02, 0.222], [0.012, 0.234], [0, 0.236]], 18), m, null],
    [tubo([[0.115, 0.06, 0], [0.165, 0.085, 0], [0.185, 0.14, 0], [0.215, 0.178, 0]], 0.016, { trozos: 9, lados: 8 }), m, null], [tubo([[-0.105, 0.14, 0], [-0.13, 0.2, 0], [-0.07, 0.275, 0], [0.03, 0.29, 0], [0.09, 0.24, 0], [0.095, 0.155, 0]], 0.0095, { trozos: 16, lados: 7 }), metal ? { base: 'madera', color: '#5a3f33' } : m, null]];
}
/** Taza con su platillo. */
export const taza = (c = '#d8cfe6', n = 28) => [[torno([[0.025, 0], [0.022, 0.012], [0.036, 0.022], [0.044, 0.062], [0.047, 0.078], [0.044, 0.078], [0.036, 0.034], [0, 0.026]], n), { tipo: 'liso', color: c, rugosidad: 0.25 }, null], [new THREE.TorusGeometry(0.018, 0.0042, 8, 18), { tipo: 'liso', color: c, rugosidad: 0.25 }, Tr(0.057, 0.048, 0)]];
export const plato = (r = 0.105, n = 36) => torno([[0, 0.002], [r * 0.5, 0.002], [r * 0.55, 0], [r * 0.62, 0.004], [r, 0.014], [r, 0.018], [r * 0.6, 0.009], [0, 0.008]], n);
/** Lo que sujeta la pantalla de una lámpara de pie: tres varillas de lado a lado, a la altura `y`, y el vástago que baja hasta `y0`. */
export const cruceta = (r, y, y0) => junta([...[0, 1, 2].map(i => [cil(0.004, 0.004, r * 2, 5).rotateZ(PI / 2), Tr(0, y, 0, 0, i * PI / 3)]), [cil(0.011, 0.011, y - y0 + 0.02, 6), Tr(0, (y + y0) / 2 + 0.01, 0)]]);
/** Un sillón de orejas. */
export function sillon(c = '#6f4f96', c2 = '#8a6bb4') {
  const t = { base: 'tela', color: c, rugosidad: 1 }, u = { base: 'tela', color: c2, rugosidad: 1 }, m = { base: 'madera', color: '#4f3830' }, l = [[cojin(0.62, 0.17, 0.6, 0.06, 0.03), u, Tr(0, 0.39, 0.04)], [cajaRedonda(0.8, 0.2, 0.7, 0.05, 2), t, Tr(0, 0.21, 0)], [cojin(0.66, 0.16, 0.76, 0.06, 0.03), t, Tr(0, 0.79, -0.33, PI / 2 - 0.2)], [cojin(0.5, 0.11, 0.5, 0.05, 0.035), u, Tr(0, 0.72, -0.22, PI / 2 - 0.22)]];
  for (const s of [-1, 1]) { l.push([cajaRedonda(0.15, 0.4, 0.66, 0.06, 2), t, Tr(s * 0.36, 0.42, 0.02)], [cajaRedonda(0.1, 0.42, 0.26, 0.045, 2), t, Tr(s * 0.345, 0.92, -0.3, -0.2, s * -0.25)]); for (const z of [-1, 1]) l.push([cil(0.018, 0.028, 0.12, 8), m, Tr(s * 0.33, 0.06, z * 0.28)]); } return l;
}
/** El contorno de la suela de una zapatilla, de la puntera al talón por un lado, y su medio ancho a cada altura. */
const SUELA = new THREE.CatmullRomCurve3([[0, 0.152], [0.026, 0.148], [0.046, 0.128], [0.058, 0.09], [0.0585, 0.045], [0.0545, -0.005], [0.05, -0.05], [0.046, -0.095], [0.0385, -0.13], [0.022, -0.15], [0, -0.155]].map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal').getPoints(30).map(p => [Math.max(0, p.x), p.z]);
const anchoSuela = z => { for (let i = 1; i < SUELA.length; i++) if (z >= SUELA[i][1]) { const [x0, z0] = SUELA[i - 1], [x1, z1] = SUELA[i]; return mez(x0, x1, lim((z0 - z) / (z0 - z1))); } return 0; };
/** Una zapatilla de paño, con su puntera redonda, su borreguillo y el pespunte de la suela. Mira a +Z; mide 30 cm. */
export function zapatilla(c = '#7c5fae', { pompon = false } = {}) {
  // el paño sale de la suela y se cierra en la puntera; por dentro va forrado
  const n = 13, m = 14, boca = -0.032, capa = (dentro) => { const P = [], I = []; for (let j = 0; j <= n; j++) { const t = Math.pow(j / n, 1.9), z = mez(0.1505, boca, t), w = Math.max(anchoSuela(z) * 1.03, 0.0555 * lim((t - 0.55) / 0.3)) - dentro, h = 0.0715 * Math.pow(lim(Math.sqrt(t) * 1.02), 0.62) - dentro; for (let i = 0; i <= m; i++) { const a = i / m * PI, k = Math.sin(a); P.push(-Math.cos(a) * Math.max(0, w) * (1 + 0.05 * k * (1 - k)), 0.013 + Math.pow(k, 0.86) * Math.max(0, h), z - dentro * (1 - t)); } } for (let j = 0; j < n; j++) for (let i = 0; i < m; i++) { const a = j * (m + 1) + i, b = a + m + 1; if (dentro) I.push(a, b, a + 1, a + 1, b, b + 1); else I.push(a, a + 1, b, a + 1, b + 1, b); } return deListas(P, null, I); };
  const lado = [...SUELA, ...SUELA.slice(1, -1).reverse().map(([x, z]) => [-x, z])], s = new THREE.Shape(lado.map(([x, z]) => new THREE.Vector2(x, z))), plantilla = new THREE.ShapeGeometry(new THREE.Shape(lado.map(([x, z]) => new THREE.Vector2(x * 0.93, z * 0.965)))).rotateX(PI / 2);
  // rotateX(90°) deja la cara mirando abajo: se le da la vuelta
  { const I = plantilla.index.array, N = plantilla.attributes.normal; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } for (let i = 0; i < N.count; i++) N.setXYZ(i, 0, 1, 0); }
  const sue = new THREE.ExtrudeGeometry(s, { depth: 0.009, bevelThickness: 0.003, bevelSize: 0.0035, bevelOffset: 0, bevelSegments: 2, steps: 1 }).rotateX(PI / 2).translate(0, 0.012, 0), borde = lado.map(([x, z]) => [x * 1.035, 0.0145, z * 1.012]);
  const l = [[capa(0), { base: 'tela', color: c }, null], [capa(0.0035), { base: 'lana', color: '#b9a88c' }, null], [sue, { base: 'cuero', color: '#4a332c' }, null], [plantilla.translate(0, 0.0165, 0), { base: 'lana', color: '#cbbba2' }, null], [tubo(borde, 0.0021, { trozos: 60, lados: 5, cierra: true }), { base: 'tela', color: '#d8c39a' }, null], [tubo(Array.from({ length: 11 }, (_, i) => { const a = -0.12 + i / 10 * (PI + 0.24); return [-Math.cos(a) * 0.057, 0.0185 + Math.sin(a) * 0.0725, boca]; }), 0.0125, { trozos: 24, lados: 9, tapas: true }), { base: 'lana', color: '#e2d5bd' }, null]];
  if (pompon) l.push([new THREE.IcosahedronGeometry(0.02, 2), { base: 'lana', color: '#e2d5bd' }, Tr(0, 0.079, 0.055)]); return l;
}
/** Una cocina de hierro y esmalte, de un metro y pico, con su horno y su barra. Mira a +Z. `fuego`: brillo de la rejilla. */
export function fogon({ w = 1.3, h = 0.92, d = 0.72, c = '#54727a', horno = true, fuego = 0 } = {}) {
  const e = { tipo: 'liso', color: c, rugosidad: 0.32 }, l = [[cajaRedonda(w, h - 0.14, d, 0.025, 1), e, Tr(0, (h - 0.14) / 2 + 0.08, 0)], [cajaRedonda(w + 0.06, 0.05, d + 0.05, 0.015, 1), PLANCHA, Tr(0, h - 0.025, 0.01)], [cil(0.014, 0.014, w * 0.94, 8).rotateZ(PI / 2), LATON, Tr(0, h - 0.13, d / 2 + 0.06)]]; for (const s of [-1, 1]) { l.push([caja(0.02, 0.02, 0.07), LATON, Tr(s * w * 0.42, h - 0.13, d / 2 + 0.03)]); for (const z of [-1, 1]) l.push([cil(0.02, 0.035, 0.09, 8), LATON, Tr(s * (w / 2 - 0.07), 0.045, z * (d / 2 - 0.07))]); } for (const x of [-0.26, 0.26]) l.push([torno([[0.13, 0.004], [0.125, 0.012], [0.03, 0.012], [0, 0.01]], 36), { ...PLANCHA, color: '#3a3242' }, Tr(x * w, h, 0)]);
  if (horno) { l.push([cajaRedonda(w * 0.5, h * 0.46, 0.03, 0.02, 1), { ...e, color: c }, Tr(-w * 0.17, h * 0.5, d / 2 + 0.012)], [cil(0.01, 0.01, w * 0.34, 7).rotateZ(PI / 2), LATON, Tr(-w * 0.17, h * 0.67, d / 2 + 0.06)], ...[-0.13, 0.13].map(x => [caja(0.014, 0.014, 0.04), LATON, Tr(w * (x - 0.17), h * 0.67, d / 2 + 0.042)]), [cajaRedonda(w * 0.25, h * 0.24, 0.026, 0.015, 1), HIERRO, Tr(w * 0.29, h * 0.34, d / 2 + 0.01)], [cajaRedonda(w * 0.25, h * 0.2, 0.026, 0.015, 1), e, Tr(w * 0.29, h * 0.62, d / 2 + 0.012)]); for (let i = 0; i < 4; i++) l.push([caja(w * 0.19, h * 0.018, 0.02), { tipo: 'liso', color: '#ff9a4a', brillo: fuego, grupo: 'horno' }, Tr(w * 0.29, h * (0.27 + i * 0.045), d / 2 + 0.02)]); } return l;
}
/** Un cazo colgado de su mango. */
export const cazo = r => [[torno([[0, -0.0], [r * 0.9, 0], [r, r * 0.2], [r, r * 0.95], [r * 0.95, r * 0.95], [r * 0.95, r * 0.22], [0, r * 0.06]], 20), { base: 'cobre', rugosidad: 0.3 }, null], [tubo([[r, r * 0.85, 0], [r * 1.8, r * 1.0, 0], [r * 2.7, r * 1.05, 0]], r * 0.075, { trozos: 5, lados: 6 }), HIERRO, null]];
/** El perfil de un bizcocho de corona, del agujero al borde. */
export const CORONA = new THREE.CatmullRomCurve3([[0.055, 0], [0.05, 0.05], [0.053, 0.1], [0.075, 0.15], [0.13, 0.172], [0.185, 0.15], [0.21, 0.09], [0.2155, 0.04], [0.215, 0]].map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal').getPoints(26).map(p => [p.x, Math.max(0, p.y)]);
/** Un tarro con su tapa. */
export const tarro = (r, h, c, lleno = 0.75) => [[torno([[r * 0.92, 0], [r, r * 0.1], [r, h * lleno], [0, h * lleno]], 16), { tipo: 'liso', color: c, rugosidad: 0.8 }, null], [torno([[r * 0.96, 0], [r * 1.04, r * 0.12], [r * 1.04, h * 0.86], [r * 0.8, h]], 16), { tipo: 'vidrio', color: '#dff2ff', rugosidad: 0.08, opacidad: 0.16 }, null], [cil(r * 0.86, r * 0.86, h * 0.12, 16), { base: 'madera-clara' }, Tr(0, h * 1.04, 0)]];
export const libro = (w, h, d, c) => [[cajaRedonda(w, h, d, 0.004, 1), { base: 'tela', color: c }, null], [caja(w * 0.94, h * 0.78, d * 0.97), 'papel', Tr(w * 0.04, 0, d * 0.03)]];

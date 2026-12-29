// suelo.js · De los trozos de la hoja a sus mallas: las dos caras del papel, los cantos, los agujeros recortados, las colinas dobladas y el dobladillo del borde. Y las formas de choque de cada trozo.
import * as THREE from 'three';
import { TROZOS, BORDES, PLIEGUES, NP, GRUESO, aPliegue } from './hoja.js';

const v2 = p => new THREE.Vector2(p[0], p[1]);
/** Tira de vértices del suelo. `lado`: 1 reverso, −1 derecho, 0 canto o pieza con su propia normal. */
export class Tela {
  constructor() { this.P = []; this.N = []; this.D = []; this.I = []; }
  get n() { return this.P.length / 3; }
  v(x, y, s, nx, ny, ns, panel, lado, vecino = panel, tipo = 0) { this.P.push(x, y, -s); this.N.push(Math.round(nx * 127), Math.round(ny * 127), Math.round(-ns * 127), 0); this.D.push(panel, lado + 1, vecino, tipo); return this.n - 1; }
  geometria() {
    const g = new THREE.BufferGeometry(), n = this.n; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.P), 3)); g.setAttribute('aNor', new THREE.BufferAttribute(new Int8Array(this.N), 4, true)); g.setAttribute('aDat', new THREE.BufferAttribute(new Uint8Array(this.D), 4, false));
    g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(this.I) : new Uint16Array(this.I), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, -130), 400); return g;
  }
}
const enPliegue = (i, p) => { if (i > 0 && Math.abs(aPliegue(i - 1, p[0], p[1])) < 1e-4) return i - 1; if (i < NP - 1 && Math.abs(aPliegue(i, p[0], p[1])) < 1e-4) return i + 1; return i; };
/** Una lámina plana, por las dos caras. Los agujeros solo cortan la capa del reverso: debajo queda papel, más fino. */
function lamina(T, i, contorno, agujeros) {
  for (const lado of [1, -1]) { const ag = lado > 0 ? agujeros : [], pts = [contorno, ...ag].flat(), tri = THREE.ShapeUtils.triangulateShape(contorno.map(v2), ag.map(a => a.map(v2))), v0 = T.n; for (const p of pts) T.v(p[0], 0, p[1], 0, lado, 0, i, lado, enPliegue(i, p)); for (const [a, b, c] of tri) lado > 0 ? T.I.push(v0 + a, v0 + b, v0 + c) : T.I.push(v0 + a, v0 + c, v0 + b); }
}
/** El canto de un corte: de a hacia b, con el papel a la izquierda. */
export function canto(T, i, a, b, alto = GRUESO) { const dx = b[0] - a[0], ds = b[1] - a[1], l = Math.hypot(dx, ds) || 1, nx = ds / l, ns = -dx / l, k = [T.v(a[0], -alto, a[1], nx, 0, ns, i, 0, i, 1), T.v(b[0], -alto, b[1], nx, 0, ns, i, 0, i, 1), T.v(b[0], alto, b[1], nx, 0, ns, i, 0, i, 1), T.v(a[0], alto, a[1], nx, 0, ns, i, 0, i, 1)]; T.I.push(k[0], k[1], k[2], k[0], k[2], k[3]); }

/** `agujeros[i]`: polígonos recortados en el trozo i, girando al revés que el contorno; `ventanas[i]`, los mismos al derecho: el papel fino que queda en el fondo. */
export function tejerSuelo({ agujeros = [], ventanas = [] } = {}) {
  const T = new Tela(); for (let i = 0; i < NP; i++) { const h = agujeros[i] || []; lamina(T, i, TROZOS[i], h); for (const [a, b] of BORDES[i]) canto(T, i, a, b); for (const p of h) for (let j = 0; j < p.length; j++) canto(T, i, p[j], p[(j + 1) % p.length]);
    for (const p of ventanas[i] || []) { const v0 = T.n; for (const q of p) T.v(q[0], -0.045, q[1], 0, 1, 0, i, 1, i, 2); for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(p.map(v2), [])) T.I.push(v0 + a, v0 + b, v0 + c); } }
  return T;
}
/** Triángulos de choque de un trozo: la plancha entera, sin agujeros, y una pared baja en sus bordes libres para no salirse. */
export function chocaTrozo(i, { pared = 1.15, troncos = [], suelo = true, vallas = [], colinas = [] } = {}) {
  const P = [], p = TROZOS[i], y = GRUESO, tri = THREE.ShapeUtils.triangulateShape(p.map(v2), []), q = (a, h) => P.push(a[0], h, -a[1]);
  if (suelo) for (const [a, b, c] of tri) { q(p[a], y); q(p[b], y); q(p[c], y); q(p[a], -y); q(p[c], -y); q(p[b], -y); }
  if (suelo) for (let j = 0; j < p.length; j++) { const a = p[j], b = p[(j + 1) % p.length]; q(a, -y); q(b, -y); q(b, y); q(a, -y); q(b, y); q(a, y); }
  for (const { x, s, a = 0.28, h = 2.2, rumbo = 0 } of troncos) { const c = Math.cos(rumbo * Math.PI / 180), z = Math.sin(rumbo * Math.PI / 180), e = 0.09, K = [[-a, -e], [a, -e], [a, e], [-a, e]].map(([u, v]) => [x + u * c + v * z, s - u * z + v * c]); for (let j = 0; j < 4; j++) { const A = K[j], B = K[(j + 1) % 4]; q(A, 0); q(B, 0); q(B, h); q(A, 0); q(B, h); q(A, h); } }
  if (pared) for (const [a, b] of BORDES[i]) for (const h of [pared, -pared]) { const m = 0.12, dx = b[0] - a[0], ds = b[1] - a[1], l = Math.hypot(dx, ds), n = [ds / l * m, -dx / l * m], A = [a[0] - n[0], a[1] - n[1]], B = [b[0] - n[0], b[1] - n[1]]; q(A, 0); q(B, 0); q(B, h); q(A, 0); q(B, h); q(A, h); q(A, 0); q(B, h); q(B, 0); q(A, 0); q(A, h); q(B, h); }
  for (const [a, b, h] of vallas) { q(a, 0); q(b, 0); q(b, h); q(a, 0); q(b, h); q(a, h); q(a, 0); q(b, h); q(b, 0); q(a, 0); q(a, h); q(b, h); }
  for (const [a, b, c] of colinas) P.push(...a, ...b, ...c); if (!P.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}
/** Lo que cada pliegue le hace a la luz de sus dos trozos vecinos. */
export const ANCHOS = TROZOS.map((_, i) => i === 0 ? 40 : i === NP - 1 ? 12 : Math.min(60, (PLIEGUES[i].s - PLIEGUES[i - 1].s) / Math.hypot(1, PLIEGUES[i].t)));

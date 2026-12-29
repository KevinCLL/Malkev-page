// hoja.js · La hoja en la que se anda: su contorno, por dónde se dobla y cómo queda cada trozo. Solo cuentas, sin página ni dibujo.
// Es una hoja del Atlas de verdad, a lo grande: 8 × 5 paneles de 62 × 44 cm (4,96 × 2,20 m de mesa), puesta en diagonal. El capitán llega por una esquina y va hacia la de enfrente.
// Medidas en llano: `x` a la derecha y `s` hacia delante, en metros desde la esquina de llegada. En 3D eso es (x, y, −s): `y` > 0 es el reverso (donde se aterriza) e `y` < 0 el derecho, el del mapa.
// El pliegue grande es la mediatriz de la diagonal: al cerrarlo del todo, las dos esquinas se tocan. Es así como se salta de un sitio a otro.
import * as THREE from 'three';

export const DIAG = 260, PROP = 4.96 / 2.2, ANCHO = DIAG / Math.sqrt(1 + PROP * PROP), LARGO = ANCHO * PROP, SEN = ANCHO / DIAG, COS = LARGO / DIAG, GRUESO = 0.03;
/** Esquinas en (x, s): la de llegada, la de la derecha, la de enfrente (el pico) y la de la izquierda. */
export const ESQUINAS = [[0, 0], [LARGO * SEN, LARGO * COS], [0, DIAG], [-ANCHO * COS, ANCHO * SEN]];
/** De la hoja en diagonal a sus propias medidas (0..1 a lo largo y a lo ancho), que son las del dibujo del derecho. */
export const aUV = (x, s) => [(x * SEN + s * COS) / LARGO, (-x * COS + s * SEN) / ANCHO];
export const deUV = (u, v) => { const a = u * LARGO, b = v * ANCHO; return [a * SEN - b * COS, a * COS + b * SEN]; };

/** Los pliegues, de cerca a lejos: por dónde cortan el eje, cuánto se tuercen en planta y de qué doblez son. `k`: qué parte del ángulo de ese doblez les toca. */
const L1 = 11, L2 = 10, L3 = 9, t1 = 0.12, t2 = -0.085, t3 = 0.06, a1 = L1 * Math.hypot(1, t1), a2 = L2 * Math.hypot(1, t2), a3 = L3 * Math.hypot(1, t3);
export const PLIEGUES = [
  { s: 30, t: t1, de: 'barranco', k: 1 }, { s: 30 + a1, t: t1, de: 'barranco', k: -2 }, { s: 30 + 2 * a1, t: t1, de: 'barranco', k: 1 },
  { s: 71.5, t: t2, de: 'ladera', k: 1 }, { s: 71.5 + a2, t: t2, de: 'ladera', k: -1 },
  { s: 98, t: t3, de: 'loma', k: 1 }, { s: 98 + a3, t: t3, de: 'loma', k: -2 }, { s: 98 + 2 * a3, t: t3, de: 'loma', k: 1 },
  { s: DIAG / 2, t: 0, de: 'oreja', k: 1 }, { s: DIAG / 2 + 118, t: 0, de: 'oreja', k: -1 },
];
export const PANEL = { margen: 0, bajada: 1, subida: 2, bosque: 3, ladera: 4, mesa: 5, falda: 6, espalda: 7, pie: 8, oreja: 9, pico: 10 }, NP = PLIEGUES.length + 1;
/** Ángulos en grados. Positivo levanta lo de más allá (valle en este lado); negativo lo hunde (monte). */
export const LLEGADA = { barranco: -62, ladera: 60, loma: 0, oreja: 62 }, CERRADO = -89.72;

const lado = (l, p) => p[1] - l.s - l.t * p[0];
/** Se queda con lo que cae del lado `signo` de un pliegue. */
function corta(pol, l, signo) { const sal = []; for (let i = 0; i < pol.length; i++) { const a = pol[i], b = pol[(i + 1) % pol.length], da = lado(l, a) * signo, db = lado(l, b) * signo; if (da >= 0) sal.push(a); if (da > 0 !== db > 0 && Math.abs(da - db) > 1e-9) { const k = da / (da - db); sal.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); } } return sal.filter((p, i) => { const q = sal[(i + sal.length - 1) % sal.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6; }); }
/** El contorno de cada trozo, en llano y en el orden de las agujas al revés visto desde el reverso. */
export const TROZOS = Array.from({ length: NP }, (_, i) => { let p = ESQUINAS; if (i) p = corta(p, PLIEGUES[i - 1], 1); if (i < NP - 1) p = corta(p, PLIEGUES[i], -1); return p; });
export const dentro = (pol, x, s, m = 0) => { for (let i = 0; i < pol.length; i++) { const a = pol[i], b = pol[(i + 1) % pol.length], ux = b[0] - a[0], us = b[1] - a[1], l = Math.hypot(ux, us); if ((ux * (s - a[1]) - us * (x - a[0])) / l < m) return false; } return true; };
/** En qué trozo cae un punto de la hoja (−1 si fuera), dejando `m` metros hasta el borde. */
export const trozoDe = (x, s, m = 0) => { for (let i = 0; i < NP; i++) if (dentro(TROZOS[i], x, s, m)) return i; return -1; };
/** Los pliegues que tocan a un trozo y cuánto dista de ellos un punto suyo, en metros. */
export const aPliegue = (k, x, s) => lado(PLIEGUES[k], [x, s]) / Math.hypot(1, PLIEGUES[k].t);
/** De qué x a qué x llega la hoja a la altura `s`, dejando `m` metros hasta el borde. */
export const alcance = (s, m = 0) => { const [, D, P, I] = ESQUINAS, q = (a, b, z) => a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]), k = Math.min(DIAG - 0.01, Math.max(0.01, s)), iz = k < I[1] ? q([0, 0], I, k) : q(I, P, k), de = k < D[1] ? q([0, 0], D, k) : q(D, P, k), a = iz + m * 1.4, b = de - m * 1.4; return a < b ? [a, b] : [(iz + de) / 2, (iz + de) / 2]; };
/** En qué trozo cae un punto, contando pliegues: vale también en el canto. */
export const panelDe = (x, s) => { let i = 0; while (i < PLIEGUES.length && s > PLIEGUES[i].s + PLIEGUES[i].t * x) i++; return i; };
/** Lados libres de cada trozo (los que dan al vacío): [[ax, as], [bx, bs]]. */
export const BORDES = TROZOS.map((p, i) => { const en = q => [i - 1, i].find(k => k >= 0 && k < PLIEGUES.length && Math.abs(lado(PLIEGUES[k], q)) < 1e-5); return p.map((a, j) => [a, p[(j + 1) % p.length]]).filter(([a, b]) => en(a) === undefined || en(a) !== en(b)); });

const m4 = () => new THREE.Matrix4(), RAD = Math.PI / 180;
/** El estado de los dobleces y, con él, dónde queda cada trozo. `M[i]` lleva de la hoja en llano (x, y, −s) a la hoja doblada, con el margen quieto. */
export class Hoja {
  constructor(e = LLEGADA) {
    this.e = { ...e }; this.M = Array.from({ length: NP }, m4); this.I = Array.from({ length: NP }, m4); this.ang = new Float32Array(PLIEGUES.length); this.v = 0;
    this._eje = PLIEGUES.map(l => ({ p: new THREE.Vector3(0, 0, -l.s), d: new THREE.Vector3(1, 0, -l.t).normalize() })); this._g = m4(); this._t = m4(); this.calcula();
  }
  calcula() {
    const { M, I, e, ang, _g: g, _t: t } = this; M[0].identity(); I[0].identity();
    PLIEGUES.forEach((l, k) => { const a = ang[k] = e[l.de] * l.k * RAD, { p, d } = this._eje[k]; g.makeTranslation(p.x, p.y, p.z).multiply(t.makeRotationAxis(d, a)).multiply(t.makeTranslation(-p.x, -p.y, -p.z)); M[k + 1].multiplyMatrices(M[k], g); I[k + 1].copy(M[k + 1]).invert(); });
    this.v++; return this;
  }
  /** Un punto de la hoja, a `y` metros de su papel, en la hoja doblada. */
  punto(i, x, s, y = 0, r = new THREE.Vector3()) { return r.set(x, y, -s).applyMatrix4(this.M[i]); }
  /** Dónde está sobre el papel un punto de la hoja doblada: { i, x, s, y } del trozo que tenga más cerca, a menos de `alto` metros. */
  donde(p, alto = 2.2, cara = 0) { let mejor = null; const v = this._v ||= new THREE.Vector3(); for (let i = 0; i < NP; i++) { v.copy(p).applyMatrix4(this.I[i]); if (Math.abs(v.y) < alto && (!cara || v.y * cara > -0.6) && (!mejor || Math.abs(v.y) < Math.abs(mejor.y)) && dentro(TROZOS[i], v.x, -v.z, -0.4)) mejor = { i, x: v.x, s: -v.z, y: v.y }; } return mejor; }
}

//# allFunctionsCalledOnLoad
// secular.js · Perturbaciones a largo plazo (JS puro)
//
// · Teoría de Laplace-Lagrange de segundo orden entre los planetas de un mismo núcleo: las
//   excentricidades y las inclinaciones laten, los perihelios y los nodos precesan.
// · Precesión relativista del periastro.
// · Lunas: achatamiento J2 del planeta y marea de la estrella (serie de Delaunay en m = n'/n).
// · Estrella compañera (planetas de tipo S) y binaria interior (planetas circumbinarios).

import { CONST, TAU, wrapPi } from './kepler.js';

const { C_UA_DIA } = CONST;

/** Coeficiente de Laplace b_s^(j)(α), por cuadratura periódica (converge exponencialmente). */
export function laplaceB(s, j, alpha) {
  const N = alpha > 0.8 ? 1024 : 256;
  let suma = 0;
  for (let k = 0; k < N; k++) {
    const psi = (TAU * k) / N;
    suma += Math.cos(j * psi) / Math.pow(1 - 2 * alpha * Math.cos(psi) + alpha * alpha, s);
  }
  return (2 * suma) / N;
}

/** Valores y vectores propios de una matriz simétrica (Jacobi cíclico; A se destruye). */
export function jacobiSim(A) {
  const n = A.length;
  const V = A.map((_, i) => A.map((__, j) => (i === j ? 1 : 0)));
  let traza = 0;
  for (let i = 0; i < n; i++) traza += A[i][i] * A[i][i];
  for (let barrido = 0; barrido < 80; barrido++) {
    let fuera = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) fuera += A[p][q] * A[p][q];
    if (fuera <= 1e-30 * (traza + 1e-300)) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (A[p][q] === 0) continue;
      const theta = (A[q][q] - A[p][p]) / (2 * A[p][q]);
      const t = (theta >= 0 ? 1 : -1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = c * a - s * b; A[k][q] = s * a + c * b; }
      for (let k = 0; k < n; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = c * a - s * b; A[q][k] = s * a + c * b; }
      for (let k = 0; k < n; k++) { const a = V[k][p], b = V[k][q]; V[k][p] = c * a - s * b; V[k][q] = s * a + c * b; }
    }
  }
  return { valores: A.map((fila, i) => fila[i]), vectores: V }; // vectores propios en columnas
}

/** Precesión relativista del periastro: ω̇ = 3 μ^{3/2} / (c² a^{5/2} (1 − e²)), en rad/día. */
export function precesionRelativista(mu, a, e) {
  return (3 * Math.pow(mu, 1.5)) / (C_UA_DIA * C_UA_DIA * Math.pow(a, 2.5) * (1 - e * e));
}

/**
 * Ritmos de precesión de una luna (rad/día), respecto al plano orbital de su planeta:
 *  · J2 del planeta (radio Rp, luna a distancia a).
 *  · Marea de la estrella, con la serie de Delaunay en m = n_planeta / n_luna (la primera
 *    aproximación da la mitad del giro real del perigeo de la Luna: hacen falta más términos).
 */
export function precesionLuna({ n, a, e, i, J2 = 0, Rp = 0, nPlaneta = 0, mu, relatividad = true }) {
  const ci = Math.cos(i), si2 = Math.sin(i) ** 2, p2 = (1 - e * e) ** 2;
  const fJ = (J2 * (Rp / a) ** 2) / p2;
  let dO = -1.5 * n * fJ * ci;
  let dw = 0.75 * n * fJ * (5 * ci * ci - 1);
  if (nPlaneta > 0) {
    const m = Math.min(nPlaneta / n, 0.12); // más allá la serie deja de converger
    const k = nPlaneta * (nPlaneta / n) / m;
    const nodo = m * (0.75 - m * (9 / 32 + m * (273 / 128 + m * (9797 / 2048))));
    const peri = m * (0.75 + m * (225 / 32 + m * (4071 / 128 + m * (265493 / 2048))));
    const dOs = -k * nodo * ci;
    dO += dOs;
    dw += k * peri * (1 - 2 * si2) - dOs;
  }
  if (relatividad) dw += precesionRelativista(mu, a, e);
  return { dO, dw };
}

/**
 * Grupo de Laplace-Lagrange: los planetas que comparten núcleo. Evoluciona los vectores de
 * excentricidad e·(sen ϖ, cos ϖ) e inclinación I·(sen Ω, cos Ω) como suma de modos propios.
 *   orbs: [{ a, e, i, O, w, M0, epoca, n, mu, masa }] (masa del planeta con sus lunas)
 *   Mc: masa del núcleo · t0: época · extra: [{ peri, nodo }] ritmos añadidos (rad/día) por planeta
 */
export class GrupoSecular {
  constructor(orbs, Mc, t0, { relatividad = true, extra = null } = {}) {
    const N = orbs.length;
    this.orbs = orbs; this.t0 = t0; this.N = N;
    const A = orbs.map(() => new Array(N).fill(0)), B = orbs.map(() => new Array(N).fill(0));
    for (let j = 0; j < N; j++) {
      const oj = orbs[j];
      for (let k = 0; k < N; k++) {
        if (k === j) continue;
        const ok = orbs[k], interior = oj.a < ok.a;
        const alpha = Math.min(interior ? oj.a / ok.a : ok.a / oj.a, 0.97);
        const f = (oj.n / 4) * (ok.masa / (Mc + oj.masa)) * alpha * (interior ? alpha : 1);
        const b1 = laplaceB(1.5, 1, alpha), b2 = laplaceB(1.5, 2, alpha);
        A[j][j] += f * b1; A[j][k] = -f * b2;
        B[j][j] -= f * b1; B[j][k] = f * b1;
      }
      if (relatividad) A[j][j] += precesionRelativista(oj.mu, oj.a, oj.e);
      if (extra && extra[j]) { A[j][j] += extra[j].peri; B[j][j] += extra[j].nodo; }
    }
    // Simetrizar con el momento angular C_j = m_j n_j a_j²: T = C^½ A C^−½
    const sC = orbs.map((o) => Math.sqrt(Math.max(o.masa, 1e-30) * o.n * o.a * o.a));
    const sim = (M) => M.map((fila, j) => fila.map((x, k) => 0.5 * ((x * sC[j]) / sC[k] + (M[k][j] * sC[k]) / sC[j])));
    const eA = jacobiSim(sim(A)), eB = jacobiSim(sim(B));
    this.g = Float64Array.from(eA.valores); this.f = Float64Array.from(eB.valores);
    this.XA = eA.vectores.map((fila, j) => Float64Array.from(fila, (y) => y / sC[j]));
    this.XB = eB.vectores.map((fila, j) => Float64Array.from(fila, (y) => y / sC[j]));
    const proyectar = (Y, vec) => vec.map((_, i) => { let s = 0; for (let j = 0; j < N; j++) s += Y[j][i] * sC[j] * vec[j]; return s; });
    const varpi = orbs.map((o) => o.O + o.w);
    const uA = proyectar(eA.vectores, orbs.map((o, j) => o.e * Math.sin(varpi[j]))), wA = proyectar(eA.vectores, orbs.map((o, j) => o.e * Math.cos(varpi[j])));
    const uB = proyectar(eB.vectores, orbs.map((o) => o.i * Math.sin(o.O))), wB = proyectar(eB.vectores, orbs.map((o) => o.i * Math.cos(o.O)));
    this.sA = Float64Array.from(uA, (u, i) => Math.hypot(u, wA[i])); this.bA = Float64Array.from(uA, (u, i) => Math.atan2(u, wA[i]));
    this.sB = Float64Array.from(uB, (u, i) => Math.hypot(u, wB[i])); this.bB = Float64Array.from(uB, (u, i) => Math.atan2(u, wB[i]));
    // Longitud media en t0 (M0 está referida a la época de cada órbita)
    this.lambda0 = orbs.map((o, j) => o.M0 + o.n * (t0 - o.epoca) + varpi[j]);
    this._s1 = new Float64Array(N); this._c1 = new Float64Array(N); this._s2 = new Float64Array(N); this._c2 = new Float64Array(N);
    this._t = NaN;
  }

  /** Elementos del planeta j en t: escribe e, i, O, w, M0 y epoca en `o`. */
  evaluar(j, t, o) {
    const N = this.N;
    if (t !== this._t) {
      const dt = t - this.t0;
      for (let i = 0; i < N; i++) {
        const a = this.g[i] * dt + this.bA[i], b = this.f[i] * dt + this.bB[i];
        this._s1[i] = this.sA[i] * Math.sin(a); this._c1[i] = this.sA[i] * Math.cos(a);
        this._s2[i] = this.sB[i] * Math.sin(b); this._c2[i] = this.sB[i] * Math.cos(b);
      }
      this._t = t;
    }
    let h = 0, k = 0, p = 0, q = 0;
    const xa = this.XA[j], xb = this.XB[j];
    for (let i = 0; i < N; i++) { h += xa[i] * this._s1[i]; k += xa[i] * this._c1[i]; p += xb[i] * this._s2[i]; q += xb[i] * this._c2[i]; }
    const varpi = Math.atan2(h, k), I = Math.sqrt(p * p + q * q), O = I > 1e-14 ? Math.atan2(p, q) : 0;
    o.e = Math.min(Math.sqrt(h * h + k * k), 0.97); o.i = I; o.O = O; o.w = varpi - O;
    o.M0 = this.lambda0[j] + this.orbs[j].n * (t - this.t0) - varpi; o.epoca = t;
    return o;
  }

  /** Ritmos actuales de precesión del planeta j (rad/día). */
  ritmos(j, t, paso = 3652.5) {
    const a = this.evaluar(j, t - paso / 2, {}), b = this.evaluar(j, t + paso / 2, {});
    return { perihelio: wrapPi(b.O + b.w - a.O - a.w) / paso, nodo: wrapPi(b.O - a.O) / paso, de: (b.e - a.e) / paso, di: (b.i - a.i) / paso };
  }
}

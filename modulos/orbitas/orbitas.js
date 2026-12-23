// orbitas.js · Simulación orbital real de La Malkevnia (física pura, sin Three.js)
//
// Unidades: UA, días y masas solares (M☉). Velocidades en UA/día. Marco inercial
// baricéntrico del sistema, con los mismos ejes que la escena de sistemas-estelares:
// Y arriba, órbitas cerca del plano XZ, movimiento prógrado de +X hacia +Z.
//
//   createSystem(meta, opts)  -> simulador (ver README.md)
//   crearMapa(sim, opts)      -> conversión física -> pantalla para el planetario
//   kepler.*                  -> utilidades (resolver Kepler, elementos <-> estado, propagar)
//   lambert(r1, r2, dt, mu)   -> problema de Lambert (variables universales)
//   CONST                     -> constantes físicas en las unidades del módulo
//
// Física:
//  · Efemérides analíticas jerárquicas (cónicas enlazadas): cada subsistema (estrella con
//    sus planetas, planeta con sus lunas, pareja de estrellas) gira en torno a su padre,
//    con el baricentro bien repartido entre masas (el Sol también baila).
//  · Perturbaciones seculares: teoría de Laplace-Lagrange entre los planetas de cada estrella
//    (excentricidades e inclinaciones que oscilan, perihelios y nodos que precesan),
//    precesión relativista, achatamiento J2 del planeta y marea de la estrella sobre las lunas.
//  · Modo n-cuerpos: integrador de Hermite de 4.º orden con pasos individuales en bloque
//    (criterio de Aarseth), colisiones con fusión de masas y vuelta a raíles sin saltos.
//  · Nave: trayectorias predichas con Dormand-Prince 5(4) adaptativo en el campo de todos
//    los cuerpos, eventos (maniobras, periapsis, cambios de esfera de influencia, impactos)
//    y planificador de transferencias con Lambert, correcciones a mitad de camino y captura.
//  · Eclipses, sombras, iluminación, puntos de Lagrange y mareas (vía fenomenos.js).

import * as FEN from './fenomenos.js';

/* ================================================================== */
/*  Constantes                                                          */
/* ================================================================== */

export const CONST = Object.freeze({
  G: 2.9591220828559115e-4,          // UA³ / (M☉ · día²)
  UA_KM: 149597870.7,
  DIA_S: 86400,
  C_UA_DIA: 173.1446326846693,       // velocidad de la luz
  MASA_TIERRA: 3.0034896149157645e-6, // M☉
  MASA_JUPITER: 9.547919384243266e-4, // M☉
  MASA_SOL_KG: 1.98847e30,
  RADIO_SOL_UA: 0.004650467,
  RADIO_SOL_KM: 695700,
  KMS_POR_UA_DIA: 149597870.7 / 86400, // 1 UA/día en km/s
  L_SOL_W: 3.828e26,
});
const { G, UA_KM, C_UA_DIA, MASA_TIERRA, RADIO_SOL_UA, KMS_POR_UA_DIA } = CONST;
const TAU = Math.PI * 2;

export const NIVELES_TIEMPO = Object.freeze([
  { etiqueta: 'Tiempo real', dias: 1 / 86400 },
  { etiqueta: '1 min/s', dias: 60 / 86400 },
  { etiqueta: '10 min/s', dias: 600 / 86400 },
  { etiqueta: '1 h/s', dias: 1 / 24 },
  { etiqueta: '6 h/s', dias: 0.25 },
  { etiqueta: '1 día/s', dias: 1 },
  { etiqueta: '1 semana/s', dias: 7 },
  { etiqueta: '1 mes/s', dias: 30.436875 },
  { etiqueta: '3 meses/s', dias: 91.310625 },
  { etiqueta: '1 año/s', dias: 365.2425 },
  { etiqueta: '10 años/s', dias: 3652.425 },
  { etiqueta: '100 años/s', dias: 36524.25 },
  { etiqueta: '1.000 años/s', dias: 365242.5 },
  { etiqueta: '10.000 años/s', dias: 3652425 },
]);

/* ================================================================== */
/*  Vectores (arrays de 3)                                              */
/* ================================================================== */

const v3 = (x = 0, y = 0, z = 0) => [x, y, z];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
function sub(a, b, o = [0, 0, 0]) { o[0] = a[0] - b[0]; o[1] = a[1] - b[1]; o[2] = a[2] - b[2]; return o; }
function add(a, b, o = [0, 0, 0]) { o[0] = a[0] + b[0]; o[1] = a[1] + b[1]; o[2] = a[2] + b[2]; return o; }
function scale(a, s, o = [0, 0, 0]) { o[0] = a[0] * s; o[1] = a[1] * s; o[2] = a[2] * s; return o; }
function cross(a, b, o = [0, 0, 0]) {
  const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0];
  o[0] = x; o[1] = y; o[2] = z; return o;
}
function unit(a, o = [0, 0, 0]) { const n = norm(a) || 1; return scale(a, 1 / n, o); }
function copy3(a, o = [0, 0, 0]) { o[0] = a[0]; o[1] = a[1]; o[2] = a[2]; return o; }
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const modTau = (x) => { x %= TAU; return x < 0 ? x + TAU : x; };
const wrapPi = (x) => modTau(x + Math.PI) - Math.PI;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Lectura/escritura en arrays planos de estado (3 por cuerpo)
const get3 = (arr, i, o = [0, 0, 0]) => { o[0] = arr[3 * i]; o[1] = arr[3 * i + 1]; o[2] = arr[3 * i + 2]; return o; };
const set3 = (arr, i, v) => { arr[3 * i] = v[0]; arr[3 * i + 1] = v[1]; arr[3 * i + 2] = v[2]; };

/* ================================================================== */
/*  Aleatoriedad determinista                                           */
/* ================================================================== */

function hashString(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h1 ^ h2) >>> 0;
}
function makeRng(seed) {
  let a = hashString(String(seed));
  const r = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (x, y) => x + (y - x) * r();
  r.chance = (p) => r() < p;
  return r;
}

/* ================================================================== */
/*  Kepler                                                              */
/* ================================================================== */
// Elementos internos en el marco F (estándar, z = polo): x_F = X, y_F = Z, z_F = −Y de la escena.
// { a, e, i ∈ [0, π], O (nodo), w (arg. periastro), M0 (anomalía media en epoca), epoca, n }
// La convención de sistemas-estelares (argPeri en el plano, inclinación sobre X, nodo sobre Y,
// inclinación con signo) se traduce con desdeConvencionEscena() / aConvencionEscena().

/** Ecuación de Kepler: elíptica (e<1: E − e·sinE = M) o hiperbólica (e>1: e·sinhH − H = M). */
export function resolverKepler(M, e, E0) {
  if (e < 1) {
    M = wrapPi(M);
    let E = E0 !== undefined ? wrapPi(E0) : (e < 0.8 ? M + e * Math.sin(M) : (M < 0 ? -Math.PI : Math.PI) * 0.85 + M * 0.15);
    if (E0 !== undefined && e > 0.5 && Math.abs(E - M) > 1.2) E = (M < 0 ? -Math.PI : Math.PI) * 0.85 + M * 0.15;
    for (let k = 0; k < 40; k++) {
      const s = Math.sin(E), c = Math.cos(E);
      const f = E - e * s - M, f1 = 1 - e * c;
      const d = f / Math.max(f1 - 0.5 * f * e * s / f1, 1e-12);
      E -= d;
      if (Math.abs(d) < 1e-14) break;
    }
    if (!(Math.abs(E - e * Math.sin(E) - M) < 1e-10)) {
      // Respaldo infalible: bisección (E − e·sinE es monótona)
      let lo = -Math.PI - 1, hi = Math.PI + 1;
      for (let k = 0; k < 100; k++) { const m = 0.5 * (lo + hi); if (m - e * Math.sin(m) - M > 0) hi = m; else lo = m; }
      E = 0.5 * (lo + hi);
    }
    return E;
  }
  let H = Math.abs(M) < 6 * (e - 1) ? M / (e - 1) : Math.sign(M) * Math.log(2 * Math.abs(M) / e + 1.8);
  for (let k = 0; k < 60; k++) {
    const s = Math.sinh(H), c = Math.cosh(H);
    const f = e * s - H - M, f1 = e * c - 1;
    const d = f / Math.max(f1 - 0.5 * f * e * s / f1, 1e-12);
    H -= d;
    if (Math.abs(d) < 1e-14 * (1 + Math.abs(H))) break;
  }
  return H;
}

// Base orbital en ejes de ESCENA: P (hacia el periastro), Q (90° por delante), W (normal)
function baseOrbital(i, O, w, P, Q, W) {
  const cO = Math.cos(O), sO = Math.sin(O), ci = Math.cos(i), si = Math.sin(i), cw = Math.cos(w), sw = Math.sin(w);
  // Marco F
  const Px = cO * cw - sO * sw * ci, Py = sO * cw + cO * sw * ci, Pz = sw * si;
  const Qx = -cO * sw - sO * cw * ci, Qy = -sO * sw + cO * cw * ci, Qz = cw * si;
  // F -> escena: X = x, Y = −z, Z = y
  P[0] = Px; P[1] = -Pz; P[2] = Py;
  Q[0] = Qx; Q[1] = -Qz; Q[2] = Qy;
  if (W) { W[0] = sO * si; W[1] = -ci; W[2] = -cO * si; }
}

const _P = [0, 0, 0], _Q = [0, 0, 0];
/** Posición y velocidad (escena) relativas al foco a partir de elementos en el instante t. */
export function estadoDeElementos(el, mu, t, r, v) {
  const M = el.M0 + el.n * (t - el.epoca);
  const e = el.e;
  baseOrbital(el.i, el.O, el.w, _P, _Q);
  let xp, yp, vxp, vyp;
  if (e < 1) {
    const a = el.a;
    const E = resolverKepler(M, e, el._E);
    el._E = E;
    const cE = Math.cos(E), sE = Math.sin(E), q = Math.sqrt(1 - e * e);
    const rr = a * (1 - e * cE);
    xp = a * (cE - e); yp = a * q * sE;
    const k = Math.sqrt(mu * a) / rr;
    vxp = -k * sE; vyp = k * q * cE;
  } else {
    const a = Math.abs(el.a);
    const H = resolverKepler(M, e);
    const cH = Math.cosh(H), sH = Math.sinh(H), q = Math.sqrt(e * e - 1);
    const rr = a * (e * cH - 1);
    xp = a * (e - cH); yp = a * q * sH;
    const k = Math.sqrt(mu * a) / rr;
    vxp = -k * sH; vyp = k * q * cH;
  }
  r[0] = xp * _P[0] + yp * _Q[0]; r[1] = xp * _P[1] + yp * _Q[1]; r[2] = xp * _P[2] + yp * _Q[2];
  if (v) { v[0] = vxp * _P[0] + vyp * _Q[0]; v[1] = vxp * _P[1] + vyp * _Q[1]; v[2] = vxp * _P[2] + vyp * _Q[2]; }
  return r;
}

/** Elementos osculadores (marco F interno) a partir de r, v relativos (ejes de escena). */
export function elementosDeEstado(r, v, mu, t = 0, out = {}) {
  const rF = [r[0], r[2], -r[1]], vF = [v[0], v[2], -v[1]];
  const h = cross(rF, vF), hn = norm(h) || 1e-300;
  const rn = norm(rF), v2 = dot(vF, vF);
  const energia = v2 / 2 - mu / rn;
  const a = Math.abs(energia) < 1e-300 ? 1e300 : -mu / (2 * energia);
  const vxh = cross(vF, h);
  const ev = [vxh[0] / mu - rF[0] / rn, vxh[1] / mu - rF[1] / rn, vxh[2] / mu - rF[2] / rn];
  let e = norm(ev);
  const i = Math.acos(clamp(h[2] / hn, -1, 1));
  const nv = [-h[1], h[0], 0], nn = norm(nv);
  const ecuatorial = nn < 1e-12 * hn;
  const O = ecuatorial ? 0 : Math.atan2(nv[1], nv[0]);
  const hu = [h[0] / hn, h[1] / hn, h[2] / hn];
  let w, nu;
  if (e > 1e-11) {
    if (!ecuatorial) w = Math.atan2(dot(cross(nv, ev), hu) / nn, dot(nv, ev) / nn);
    else w = Math.atan2(ev[1], ev[0]) * (h[2] >= 0 ? 1 : -1);
    nu = Math.atan2(dot(cross(ev, rF), hu) / e, dot(ev, rF) / e);
  } else {
    e = 0; w = 0;
    nu = !ecuatorial ? Math.atan2(dot(cross(nv, rF), hu) / nn, dot(nv, rF) / nn) : Math.atan2(rF[1], rF[0]) * (h[2] >= 0 ? 1 : -1);
  }
  let M;
  if (e < 1) {
    const E = 2 * Math.atan(Math.sqrt((1 - e) / (1 + e)) * Math.tan(nu / 2));
    M = E - e * Math.sin(E);
  } else {
    const H = 2 * Math.atanh(clamp(Math.sqrt((e - 1) / (e + 1)) * Math.tan(nu / 2), -1 + 1e-15, 1 - 1e-15));
    M = e * Math.sinh(H) - H;
  }
  out.a = a; out.e = e; out.i = i; out.O = modTau(O); out.w = modTau(w); out.M0 = e < 1 ? modTau(M) : M; out.epoca = t;
  out.n = Math.sqrt(mu / Math.abs(a) ** 3); out.mu = mu;
  out.periodo = e < 1 ? TAU / out.n : Infinity;
  out._E = undefined;
  return out;
}

/** Convierte la orientación de sistemas-estelares (inclinacion con signo, nodo, argPeri) al marco F. */
export function desdeConvencionEscena(o) {
  const incl = o.inclinacion ?? 0, nodo = o.nodo ?? 0, arg = o.argPeri ?? 0;
  if (incl > 0) return { i: incl, O: modTau(nodo + Math.PI), w: modTau(arg - Math.PI) };
  return { i: -incl, O: modTau(nodo), w: modTau(arg) };
}
/** Inversa: marco F -> convención de sistemas-estelares (inclinación positiva). */
export function aConvencionEscena(el) {
  return { inclinacion: el.i, nodo: modTau(el.O - Math.PI), argPeri: modTau(el.w + Math.PI) };
}

// Funciones de Stumpff
function stumpff(psi, out) {
  if (psi > 1e-6) { const s = Math.sqrt(psi); out[0] = (1 - Math.cos(s)) / psi; out[1] = (s - Math.sin(s)) / (s * psi); }
  else if (psi < -1e-6) { const s = Math.sqrt(-psi); const ch = Math.cosh(Math.min(s, 700)); out[0] = (ch - 1) / -psi; out[1] = (Math.sinh(Math.min(s, 700)) - s) / (s * -psi); }
  else { out[0] = 0.5 - psi / 24 + psi * psi / 720; out[1] = 1 / 6 - psi / 120 + psi * psi / 5040; }
  return out;
}
const _cc = [0, 0];

/** Propagación kepleriana universal (cualquier cónica) de r0, v0 durante dt. */
export function propagarKepler(r0, v0, mu, dt, outR, outV) {
  const r0n = norm(r0), rv = dot(r0, v0), v2 = dot(v0, v0);
  const sq = Math.sqrt(mu);
  const alpha = 2 / r0n - v2 / mu;
  if (Math.abs(dt) < 1e-14) { copy3(r0, outR); if (outV) copy3(v0, outV); return outR; }
  // Reducir dt a menos de un periodo en órbitas cerradas
  if (alpha > 1e-12) { const P = TAU / Math.sqrt(mu * alpha ** 3); if (Math.abs(dt) > P) dt = dt % P; }
  let chi;
  if (alpha > 1e-12) chi = sq * dt * alpha;
  else if (alpha < -1e-12) {
    const a = 1 / alpha, s = Math.sign(dt) || 1;
    const arg = (-2 * mu * alpha * dt) / (rv + s * Math.sqrt(-mu * a) * (1 - r0n * alpha));
    chi = s * Math.sqrt(-a) * Math.log(Math.max(arg, 1e-12));
  } else chi = sq * dt / r0n;
  let rr = r0n, psi = 0;
  for (let k = 0; k < 80; k++) {
    psi = chi * chi * alpha;
    stumpff(psi, _cc);
    const c2 = _cc[0], c3 = _cc[1];
    rr = chi * chi * c2 + (rv / sq) * chi * (1 - psi * c3) + r0n * (1 - psi * c2);
    const tt = chi * chi * chi * c3 + (rv / sq) * chi * chi * c2 + r0n * chi * (1 - psi * c3);
    const d = (sq * dt - tt) / Math.max(rr, 1e-300);
    chi += d;
    if (Math.abs(d) < 1e-13 * (1 + Math.abs(chi))) break;
  }
  psi = chi * chi * alpha; stumpff(psi, _cc);
  const c2 = _cc[0], c3 = _cc[1];
  rr = chi * chi * c2 + (rv / sq) * chi * (1 - psi * c3) + r0n * (1 - psi * c2);
  const f = 1 - (chi * chi / r0n) * c2, g = dt - (chi * chi * chi / sq) * c3;
  const gd = 1 - (chi * chi / rr) * c2, fd = (sq / (rr * r0n)) * chi * (psi * c3 - 1);
  const x = f * r0[0] + g * v0[0], y = f * r0[1] + g * v0[1], z = f * r0[2] + g * v0[2];
  if (outV) { const vx = fd * r0[0] + gd * v0[0], vy = fd * r0[1] + gd * v0[1], vz = fd * r0[2] + gd * v0[2]; outV[0] = vx; outV[1] = vy; outV[2] = vz; }
  outR[0] = x; outR[1] = y; outR[2] = z;
  return outR;
}

export const kepler = { resolverKepler, estadoDeElementos, elementosDeEstado, propagarKepler, desdeConvencionEscena, aConvencionEscena };

/* ================================================================== */
/*  Lambert (variables universales, una revolución)                     */
/* ================================================================== */
/**
 * Órbita que une r1 (en t) con r2 (en t + dt). `normal` fija el sentido (por defecto prógrado = −Y).
 * Devuelve { v1, v2 } o null si no converge.
 */
export function lambert(r1, r2, dt, mu, normal = [0, -1, 0]) {
  const r1n = norm(r1), r2n = norm(r2);
  if (!(dt > 0) || r1n === 0 || r2n === 0) return null;
  const cosd = clamp(dot(r1, r2) / (r1n * r2n), -1, 1);
  const c = cross(r1, r2);
  let dnu = Math.acos(cosd);
  if (dot(c, normal) < 0) dnu = TAU - dnu;
  const A = Math.sin(dnu) * Math.sqrt(r1n * r2n / (1 - cosd));
  if (!Number.isFinite(A) || Math.abs(A) < 1e-14) return null;
  const sq = Math.sqrt(mu);
  let lo = -4 * Math.PI * Math.PI, hi = 4 * Math.PI * Math.PI * 0.999, psi = 0;
  let y = 0, ok = false;
  for (let k = 0; k < 200; k++) {
    stumpff(psi, _cc);
    const c2 = _cc[0], c3 = _cc[1];
    y = r1n + r2n + A * (psi * c3 - 1) / Math.sqrt(c2);
    let tNew;
    if (A > 0 && y < 0) tNew = -Infinity;
    else {
      const chi = Math.sqrt(y / c2);
      tNew = (chi * chi * chi * c3 + A * Math.sqrt(y)) / sq;
    }
    if (Math.abs(tNew - dt) < 1e-12 * dt) { ok = true; break; }
    if (tNew <= dt) lo = psi; else hi = psi;
    psi = 0.5 * (lo + hi);
    if (hi - lo < 1e-14) { ok = true; break; }
  }
  if (!ok || !(y > 0)) return null;
  const f = 1 - y / r1n, g = A * Math.sqrt(y / mu), gd = 1 - y / r2n;
  const v1 = [(r2[0] - f * r1[0]) / g, (r2[1] - f * r1[1]) / g, (r2[2] - f * r1[2]) / g];
  const v2 = [(gd * r2[0] - r1[0]) / g, (gd * r2[1] - r1[1]) / g, (gd * r2[2] - r1[2]) / g];
  if (!Number.isFinite(v1[0]) || !Number.isFinite(v2[0])) return null;
  return { v1, v2 };
}

/* ================================================================== */
/*  Teoría secular                                                      */
/* ================================================================== */

/** Coeficiente de Laplace b_s^(j)(α) por cuadratura periódica. */
function laplaceB(s, j, alpha) {
  const N = 384; let sum = 0;
  for (let k = 0; k < N; k++) {
    const psi = (TAU * k) / N;
    sum += Math.cos(j * psi) / Math.pow(1 - 2 * alpha * Math.cos(psi) + alpha * alpha, s);
  }
  return (2 * sum) / N;
}

/** Autovalores/autovectores de una matriz simétrica (Jacobi cíclico). A en filas, se destruye. */
function jacobiSim(A) {
  const n = A.length;
  const V = A.map((_, i) => A.map((__, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 100; sweep++) {
    let off = 0;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) off += A[p][q] * A[p][q];
    if (off < 1e-30) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(A[p][q]) < 1e-300) continue;
      const theta = (A[q][q] - A[p][p]) / (2 * A[p][q]);
      const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) {
        const akp = A[k][p], akq = A[k][q];
        A[k][p] = c * akp - s * akq; A[k][q] = s * akp + c * akq;
      }
      for (let k = 0; k < n; k++) {
        const apk = A[p][k], aqk = A[q][k];
        A[p][k] = c * apk - s * aqk; A[q][k] = s * apk + c * aqk;
      }
      for (let k = 0; k < n; k++) {
        const vkp = V[k][p], vkq = V[k][q];
        V[k][p] = c * vkp - s * vkq; V[k][q] = s * vkp + c * vkq;
      }
    }
  }
  return { valores: A.map((row, i) => row[i]), vectores: V }; // columnas de V
}

/**
 * Grupo de Laplace-Lagrange: planetas que orbitan el mismo núcleo.
 * Evoluciona (h, k) = e(sin ϖ, cos ϖ) y (p, q) = I(sin Ω, cos Ω) como suma de modos propios.
 */
class GrupoSecular {
  constructor(orbs, Mc, t0, relatividad) {
    const N = orbs.length;
    this.orbs = orbs; this.t0 = t0; this.N = N;
    const A = [], B = [];
    for (let j = 0; j < N; j++) { A.push(new Array(N).fill(0)); B.push(new Array(N).fill(0)); }
    for (let j = 0; j < N; j++) {
      const oj = orbs[j];
      for (let k = 0; k < N; k++) {
        if (k === j) continue;
        const ok = orbs[k];
        const interno = oj.a < ok.a;
        const alpha = interno ? oj.a / ok.a : ok.a / oj.a;
        const alphaBar = interno ? alpha : 1;
        const fac = (oj.n / 4) * (ok.masaSis / (Mc + oj.masaSis)) * alpha * alphaBar;
        const b1 = laplaceB(1.5, 1, alpha), b2 = laplaceB(1.5, 2, alpha);
        A[j][j] += fac * b1; A[j][k] = -fac * b2;
        B[j][j] -= fac * b1; B[j][k] = fac * b1;
      }
      if (relatividad) A[j][j] += precesionRelativista(oj.mu, oj.a, oj.e);
    }
    // Simetrizar con C_j = m_j n_j a_j²  (T = C^½ A C^-½)
    const C = orbs.map((o) => Math.max(o.masaSis, 1e-30) * o.n * o.a * o.a);
    const sC = C.map(Math.sqrt);
    const sym = (Mx) => Mx.map((row, j) => row.map((x, k) => 0.5 * (x * sC[j] / sC[k] + Mx[k][j] * sC[k] / sC[j])));
    const eA = jacobiSim(sym(A)), eB = jacobiSim(sym(B));
    this.g = eA.valores; this.f = eB.valores;
    // Autovectores en las variables originales: X = C^-½ Y
    this.XA = eA.vectores.map((row, j) => row.map((y) => y / sC[j]));
    this.XB = eB.vectores.map((row, j) => row.map((y) => y / sC[j]));
    // Condiciones iniciales
    const proj = (Y, vec) => { // u = Yᵀ C^½ vec
      const out = new Array(N).fill(0);
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) out[i] += Y[j][i] * sC[j] * vec[j];
      return out;
    };
    const h0 = [], k0 = [], p0 = [], q0 = [];
    this.lambda0 = [];
    for (const o of orbs) {
      const varpi = o.O + o.w;
      h0.push(o.e * Math.sin(varpi)); k0.push(o.e * Math.cos(varpi));
      p0.push(o.i * Math.sin(o.O)); q0.push(o.i * Math.cos(o.O));
      // M0 está referido a o.epoca: llevar la longitud media a t0
      this.lambda0.push(o.M0 + o.n * (t0 - o.epoca) + varpi);
    }
    const uA = proj(eA.vectores, h0), wA = proj(eA.vectores, k0);
    const uB = proj(eB.vectores, p0), wB = proj(eB.vectores, q0);
    this.sA = uA.map((u, i) => Math.hypot(u, wA[i])); this.bA = uA.map((u, i) => Math.atan2(u, wA[i]));
    this.sB = uB.map((u, i) => Math.hypot(u, wB[i])); this.bB = uB.map((u, i) => Math.atan2(u, wB[i]));
    this._sinA = new Float64Array(N); this._cosA = new Float64Array(N);
    this._sinB = new Float64Array(N); this._cosB = new Float64Array(N);
    this._tCache = NaN;
  }
  _modos(t) {
    if (t === this._tCache) return;
    const dt = t - this.t0;
    for (let i = 0; i < this.N; i++) {
      const a = this.g[i] * dt + this.bA[i], b = this.f[i] * dt + this.bB[i];
      this._sinA[i] = this.sA[i] * Math.sin(a); this._cosA[i] = this.sA[i] * Math.cos(a);
      this._sinB[i] = this.sB[i] * Math.sin(b); this._cosB[i] = this.sB[i] * Math.cos(b);
    }
    this._tCache = t;
  }
  /** Elementos del planeta j en t (escribe en el objeto de órbita `o`). */
  evaluar(j, t, o) {
    this._modos(t);
    let h = 0, k = 0, p = 0, q = 0;
    for (let i = 0; i < this.N; i++) {
      h += this.XA[j][i] * this._sinA[i]; k += this.XA[j][i] * this._cosA[i];
      p += this.XB[j][i] * this._sinB[i]; q += this.XB[j][i] * this._cosB[i];
    }
    const e = Math.min(Math.hypot(h, k), 0.97);
    const varpi = Math.atan2(h, k);
    const I = Math.hypot(p, q);
    const O = I > 1e-14 ? Math.atan2(p, q) : 0;
    const lambda = this.lambda0[j] + this.orbs[j].n * (t - this.t0);
    o.e = e; o.i = I; o.O = O; o.w = varpi - O; o.M0 = lambda - varpi; o.epoca = t;
    return o;
  }
  /** Ritmos actuales de precesión (rad/día) del planeta j, por diferencias. */
  ritmos(j, t) {
    const a = this.evaluar(j, t, {}), b = this.evaluar(j, t + 3652.5, {});
    return { dVarpi: wrapPi((b.O + b.w) - (a.O + a.w)) / 3652.5, dO: wrapPi(b.O - a.O) / 3652.5, de: (b.e - a.e) / 3652.5, di: (b.i - a.i) / 3652.5 };
  }
}

function precesionRelativista(mu, a, e) {
  // dω/dt = 3 μ^{3/2} / (c² a^{5/2} (1 − e²))
  return (3 * Math.pow(mu, 1.5)) / (C_UA_DIA * C_UA_DIA * Math.pow(a, 2.5) * (1 - e * e));
}

/* ================================================================== */
/*  Integrador de Hermite (4.º orden, pasos individuales en bloque)     */
/* ================================================================== */

const TICKS = 2 ** 40; // resolución temporal dentro de un paso de fotograma

class Hermite {
  constructor(sim) {
    this.sim = sim;
    this.eta = 0.01; this.etaS = 0.01;
    this.idx = [];       // índices (en sim.cuerpos) de los cuerpos integrados
    this.masivos = [];   // posiciones dentro de idx de los que tienen masa
    this.coste = 1e-4;   // ms por evaluación de fuerza (se recalibra)
  }
  iniciar(t, R, V) {
    const sim = this.sim;
    this.idx = sim.cuerpos.filter((c) => !c.virtual && c.tipo !== 'nave' && !c.destruido).map((c) => c.indice);
    const N = this.idx.length;
    this.N = N;
    this.m = new Float64Array(N); this.rad = new Float64Array(N);
    this.x = new Float64Array(3 * N); this.v = new Float64Array(3 * N);
    this.a = new Float64Array(3 * N); this.j = new Float64Array(3 * N);
    this.xp = new Float64Array(3 * N); this.vp = new Float64Array(3 * N);
    this.tau = new Float64Array(N); this.dtDeseado = new Float64Array(N); this.muerto = new Uint8Array(N);
    for (let n = 0; n < N; n++) {
      const c = sim.cuerpos[this.idx[n]];
      this.m[n] = c.masa; this.rad[n] = c.radio;
      for (let k = 0; k < 3; k++) { this.x[3 * n + k] = R[3 * c.indice + k]; this.v[3 * n + k] = V[3 * c.indice + k]; }
    }
    this.masivos = []; for (let n = 0; n < N; n++) if (this.m[n] > 0) this.masivos.push(n);
    this.t = t;
    const acc = [0, 0, 0], jerk = [0, 0, 0];
    for (let n = 0; n < N; n++) {
      this._fuerza(n, this.x, this.v, acc, jerk);
      for (let k = 0; k < 3; k++) { this.a[3 * n + k] = acc[k]; this.j[3 * n + k] = jerk[k]; }
      const an = norm(acc), jn = norm(jerk);
      this.dtDeseado[n] = jn > 0 ? Math.min(this.etaS * an / jn, 1e4) : 1e4;
    }
    this.colisiones = [];
  }
  _fuerza(n, X, Vv, acc, jerk) {
    let ax = 0, ay = 0, az = 0, jx = 0, jy = 0, jz = 0;
    const xi = X[3 * n], yi = X[3 * n + 1], zi = X[3 * n + 2];
    const vxi = Vv[3 * n], vyi = Vv[3 * n + 1], vzi = Vv[3 * n + 2];
    const ms = this.masivos;
    for (let q = 0; q < ms.length; q++) {
      const k = ms[q]; if (k === n) continue;
      const dx = X[3 * k] - xi, dy = X[3 * k + 1] - yi, dz = X[3 * k + 2] - zi;
      const dvx = Vv[3 * k] - vxi, dvy = Vv[3 * k + 1] - vyi, dvz = Vv[3 * k + 2] - vzi;
      const r2 = dx * dx + dy * dy + dz * dz;
      const rr = Math.sqrt(r2);
      const minD = this.rad[n] + this.rad[k];
      if (rr < minD && this.m[n] > 0) this._marcarColision(n, k);
      const ir3 = 1 / (r2 * rr);
      const gm = G * this.m[k] * ir3;
      const rv = 3 * (dx * dvx + dy * dvy + dz * dvz) / r2;
      ax += gm * dx; ay += gm * dy; az += gm * dz;
      jx += gm * (dvx - rv * dx); jy += gm * (dvy - rv * dy); jz += gm * (dvz - rv * dz);
      if (rr < minD && this.m[n] === 0) this._marcarColision(n, k);
    }
    acc[0] = ax; acc[1] = ay; acc[2] = az; jerk[0] = jx; jerk[1] = jy; jerk[2] = jz;
  }
  _marcarColision(n, k) {
    const a = Math.min(n, k), b = Math.max(n, k);
    if (!this.colisiones.some((c) => c[0] === a && c[1] === b)) this.colisiones.push([a, b]);
  }
  /** Coste estimado (evaluaciones de fuerza) de avanzar Δ días. */
  estimar(D) {
    let s = 0; const ad = Math.abs(D);
    for (let n = 0; n < this.N; n++) s += Math.max(1, ad / this.dtDeseado[n]);
    return s * this.masivos.length;
  }
  /** Avanza todos los cuerpos exactamente Δ días (con signo). */
  avanzar(D) {
    const N = this.N, ad = Math.abs(D);
    if (!(ad > 0)) return;
    const s = new Float64Array(N); // paso en ticks
    for (let n = 0; n < N; n++) {
      let k = Math.max(0, Math.ceil(Math.log2(ad / this.dtDeseado[n])));
      k = Math.min(k, 40);
      s[n] = TICKS / 2 ** k; this.tau[n] = this.muerto[n] ? TICKS : 0;
    }
    const h = D / TICKS; // días por tick (con signo)
    const acc = [0, 0, 0], jerk = [0, 0, 0];
    const activos = [];
    let guard = 0;
    for (;;) {
      let T = Infinity;
      for (let n = 0; n < N; n++) { const tn = this.tau[n] + s[n]; if (tn < T) T = tn; }
      if (T > TICKS || !Number.isFinite(T)) break;
      activos.length = 0;
      for (let n = 0; n < N; n++) if (this.tau[n] + s[n] === T) activos.push(n);
      // Predicción de los masivos (y de los activos) a T
      const pred = (n) => {
        const dt = (T - this.tau[n]) * h, dt2 = dt * dt / 2, dt3 = dt2 * dt / 3;
        for (let k = 0; k < 3; k++) {
          const i3 = 3 * n + k;
          this.xp[i3] = this.x[i3] + this.v[i3] * dt + this.a[i3] * dt2 + this.j[i3] * dt3;
          this.vp[i3] = this.v[i3] + this.a[i3] * dt + this.j[i3] * dt2;
        }
      };
      for (const n of this.masivos) pred(n);
      for (const n of activos) if (this.m[n] === 0) pred(n);
      // Corrección
      for (const n of activos) {
        const dt = s[n] * h;
        this._fuerza(n, this.xp, this.vp, acc, jerk);
        const i3 = 3 * n;
        const a0 = [this.a[i3], this.a[i3 + 1], this.a[i3 + 2]], j0 = [this.j[i3], this.j[i3 + 1], this.j[i3 + 2]];
        for (let k = 0; k < 3; k++) {
          const v1 = this.v[i3 + k] + (a0[k] + acc[k]) * dt / 2 + (j0[k] - jerk[k]) * dt * dt / 12;
          const x1 = this.x[i3 + k] + (this.v[i3 + k] + v1) * dt / 2 + (a0[k] - acc[k]) * dt * dt / 12;
          this.x[i3 + k] = x1; this.v[i3 + k] = v1;
        }
        // Criterio de Aarseth con snap y crackle al final del paso
        const dt2 = dt * dt, dt3 = dt2 * dt;
        let an = 0, jn = 0, sn = 0, cn = 0;
        for (let k = 0; k < 3; k++) {
          const s0 = (-6 * (a0[k] - acc[k]) - dt * (4 * j0[k] + 2 * jerk[k])) / dt2;
          const c0 = (12 * (a0[k] - acc[k]) + 6 * dt * (j0[k] + jerk[k])) / dt3;
          const s1 = s0 + dt * c0;
          an += acc[k] * acc[k]; jn += jerk[k] * jerk[k]; sn += s1 * s1; cn += c0 * c0;
          this.a[i3 + k] = acc[k]; this.j[i3 + k] = jerk[k];
        }
        an = Math.sqrt(an); jn = Math.sqrt(jn); sn = Math.sqrt(sn); cn = Math.sqrt(cn);
        let dtN = (jn * cn + sn * sn) > 0 ? Math.sqrt(this.eta * (an * sn + jn * jn) / (jn * cn + sn * sn)) : 1e4;
        if (!Number.isFinite(dtN) || dtN <= 0) dtN = Math.abs(dt);
        dtN = Math.min(dtN, 1e4);
        this.dtDeseado[n] = dtN;
        this.tau[n] = T;
        // Nuevo paso en bloque
        let k2 = Math.max(0, Math.ceil(Math.log2(ad / dtN)));
        k2 = Math.min(k2, 40);
        let sN = TICKS / 2 ** k2;
        if (sN > s[n]) { sN = s[n] * 2; if (T % sN !== 0) sN = s[n]; }
        s[n] = sN;
      }
      if (++guard > 5e6) break;
    }
    this.t += D;
  }
}

/* ================================================================== */
/*  Dormand-Prince 5(4) para la nave (partícula de prueba)              */
/* ================================================================== */

const DP = {
  c: [0, 1 / 5, 3 / 10, 4 / 5, 8 / 9, 1, 1],
  a: [[], [1 / 5], [3 / 40, 9 / 40], [44 / 45, -56 / 15, 32 / 9], [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729],
    [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656], [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84]],
  b: [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84, 0],
  e: [71 / 57600, 0, -71 / 16695, 71 / 1920, -17253 / 339200, 22 / 525, -1 / 40],
};

/* ================================================================== */
/*  Construcción del sistema                                            */
/* ================================================================== */

const COLOR_TIPO = {
  gaseoso: 0xd9b38c, jupiter_caliente: 0xff9a6a, gigante_helado: 0x7fd6ff, mini_neptuno: 0x8fc8ff,
  oceanico: 0x4aa3ff, vergel: 0x6affc8, pantanoso: 0x7fbf8a, archipielago: 0x5fd0d0, desertico: 0xe0b070,
  helado: 0xcfe8ff, tundra: 0xb8d8e0, volcanico: 0xff7a4a, rocoso: 0xb8a89a, lava: 0xff6a3a, cristalino: 0xd8c8ff,
  toxico: 0xc8e070, ferroso: 0xc08060, carbono: 0x8a8090,
};
const DENSIDAD_LUNA = { rocoso: 3.3, helado: 1.9, volcanico: 3.5, desertico: 3.0, tundra: 2.6, oceanico: 2.2 };
const J2_TIPO = { gaseoso: 0.0147, jupiter_caliente: 0.01, gigante_helado: 0.0035, mini_neptuno: 0.003 };

function esGaseosoTipo(t) { return t === 'gaseoso' || t === 'jupiter_caliente' || t === 'gigante_helado' || t === 'mini_neptuno'; }
function densidadPlaneta(p) {
  const R = (p.radioKm || 6371) * 1e5; // cm
  const m = (p.masaTierra || 1) * 5.9722e27; // g
  return m / ((4 / 3) * Math.PI * R ** 3);
}

/**
 * Crea el simulador a partir del spec de sistemas-estelares (systemSpec) o de un meta propio:
 * { nombre, estrellas:[{id,nombre,masaSol,radioSol,luminosidadSol,temperaturaK,color,clase}],
 *   jerarquia?, planetas:[{id,nombre,masaTierra,radioKm,tipo,orbita:{alrededorDe,aUA,e,inclinacion,nodo,argPeri,fase,periodoDias?},
 *   lunas?:[{nombre,radioKm,masaTierra?,aKm,e?,inclinacion?,nodo?,fase?}]}], cometas? }
 */
export function createSystem(meta, opts = {}) {
  if (!meta || typeof meta !== 'object') throw new Error('orbitas: createSystem necesita el spec del sistema');
  return new Sistema(meta, opts);
}

class Sistema {
  constructor(spec, opts) {
    this.meta = spec;
    this.nombre = spec.nombre || 'Sistema sin nombre';
    this.opts = {
      lunas: true, troyanos: true, cometas: true, perturbaciones: true, relatividad: true,
      presupuestoMs: 6, nTroyanos: 10, ...opts,
    };
    this.t = opts.t0 ?? 0;
    this.escalaTiempo = opts.escalaTiempo ?? 1;
    this.pausado = false;
    this.modo = 'kepler';
    this.NIVELES_TIEMPO = NIVELES_TIEMPO;
    this._oyentes = new Map();
    this._construir();
    this.estado = { t: this.t, r: new Float64Array(3 * this.cuerpos.length), v: new Float64Array(3 * this.cuerpos.length) };
    this._evaluar(this.t, this.estado.r, this.estado.v);
    this.nave = {
      id: 'nave', r: [0, 0, 0], v: [0, 0, 0], dominante: this.raiz.id, maniobras: [], plan: null,
      estadoViaje: 'libre', _rail: null, _tray: null,
    };
    this._colocarNaveInicial(opts.nave);
    this._eclipsesPrevios = new Map();
    this._factorLimitado = 1;
    if (opts.modo === 'n-cuerpos') this.setModo('n-cuerpos');
  }

  /* ---------------- Construcción de cuerpos y jerarquía ---------------- */

  _construir() {
    const spec = this.meta;
    const cuerpos = [];
    const porId = new Map();
    const nuevo = (c) => {
      const cuerpo = {
        id: c.id, nombre: c.nombre ?? c.id, tipo: c.tipo, subtipo: c.subtipo ?? null, padre: c.padre ?? null, hijos: [],
        indice: cuerpos.length, masa: c.masa ?? 0, mu: G * (c.masa ?? 0), radio: c.radio ?? 0, radioKm: c.radioKm ?? (c.radio ?? 0) * UA_KM,
        color: c.color ?? 0xb59bff, luminosidad: c.luminosidad ?? 0, temperaturaK: c.temperaturaK ?? null,
        periodoRotacion: c.periodoRotacion ?? null, acoplado: !!c.acoplado, soi: Infinity, hill: Infinity,
        virtual: !!c.virtual, datos: c.datos ?? null, destruido: false,
        _orb: null, _grupo: null, _jGrupo: -1, _componentes: null, _masaSis: 0, _J2: c.J2 ?? 0,
      };
      cuerpos.push(cuerpo); porId.set(cuerpo.id, cuerpo);
      return cuerpo;
    };

    // Estrellas
    const estrellas = spec.estrellas || [];
    if (!estrellas.length) throw new Error('orbitas: el sistema no tiene estrellas');
    const radioEstrella = (s) => {
      if (s.clase === 'agujero-negro') return (2 * G * s.masaSol) / (C_UA_DIA * C_UA_DIA);
      return (s.radioSol ?? 1) * RADIO_SOL_UA;
    };
    for (const s of estrellas) {
      nuevo({
        id: s.id, nombre: s.nombre, tipo: 'estrella', subtipo: s.clase ?? null, masa: s.masaSol ?? 1,
        radio: radioEstrella(s), color: s.color ?? 0xfff1d0, luminosidad: s.luminosidadSol ?? 1, temperaturaK: s.temperaturaK ?? 5800,
        periodoRotacion: s.rotacionPeriodo ?? null, datos: s,
      });
    }

    // Jerarquía de estrellas
    let jer = spec.jerarquia;
    if (!jer) jer = { tipo: 'estrella', id: estrellas[0].id, planetas: [] };
    const pares = [];
    const recorrer = (n, padre) => {
      if (n.tipo === 'estrella') { const c = porId.get(n.id); c.padre = padre; return c; }
      const o = n.orbita || {};
      const c = nuevo({ id: n.id, nombre: `Baricentro ${n.id}`, tipo: 'baricentro', virtual: true, masa: 0, padre, datos: n });
      const a = recorrer(n.a, n.id), b = recorrer(n.b, n.id);
      c._componentes = [a.id, b.id];
      c._orbSpec = o;
      pares.push(c);
      return c;
    };
    const raiz = recorrer(jer, null);
    this.raiz = raiz;

    // Planetas
    const planetasSpec = spec.planetas || [];
    for (const p of planetasSpec) {
      const o = p.orbita || {};
      const padre = porId.get(o.alrededorDe) ? o.alrededorDe : raiz.id;
      const tipo = p.tipo || p.meta?.tipo || 'rocoso';
      const masa = (p.masaTierra ?? p.meta?.masaTierras ?? 1) * MASA_TIERRA;
      const radioKm = p.radioKm ?? p.meta?.radioKm ?? 6371;
      const durDiaH = p.meta?.duracionDia;
      nuevo({
        id: p.id, nombre: p.nombre ?? p.meta?.nombre ?? p.id, tipo: 'planeta', subtipo: tipo, padre, masa,
        radio: radioKm / UA_KM, radioKm, color: COLOR_TIPO[tipo] ?? 0xb59bff, acoplado: !!(p.acopladoMarea ?? p.meta?.acopladoMarea),
        periodoRotacion: durDiaH ? durDiaH / 24 : null, datos: p, J2: J2_TIPO[tipo] ?? 0.001,
      })._orbSpec = o;
    }

    // Cometas
    if (this.opts.cometas) for (const c of spec.cometas || []) {
      const o = c.orbita || {};
      nuevo({ id: c.id, nombre: c.nombre, tipo: 'cometa', padre: porId.get(c.alrededorDe) ? c.alrededorDe : raiz.id, masa: 0, radio: 5 / UA_KM, radioKm: 5, color: 0xcfe8ff, datos: c })._orbSpec = o;
    }

    this.cuerpos = cuerpos; this.porId = porId;
    for (const c of cuerpos) if (c.padre) porId.get(c.padre).hijos.push(c.id);

    // Masas de subsistema provisionales (sin lunas) para calcular órbitas de planetas
    this._recalcularMasas();

    // Órbitas de pares (relativa de b respecto a a)
    const t0 = this.t;
    for (const par of pares) {
      const o = par._orbSpec;
      const [A, B] = par._componentes.map((id) => porId.get(id));
      const mu = G * (A._masaSis + B._masaSis);
      par._orb = this._orbitaDesdeSpec(o, mu, t0, 0.05);
    }
    // Planetas y cometas
    for (const c of cuerpos) {
      if (c.tipo !== 'planeta' && c.tipo !== 'cometa') continue;
      const padre = porId.get(c.padre);
      const mu = G * (this._masaNucleo(padre) + c.masa);
      c._orb = this._orbitaDesdeSpec(c._orbSpec, mu, t0, 1);
    }

    // Lunas físicas
    if (this.opts.lunas) {
      for (const p of cuerpos.filter((c) => c.tipo === 'planeta')) this._crearLunas(p, nuevo);
    }

    // Troyanos en L4/L5 del planeta más masivo de cada núcleo (si es gigante)
    if (this.opts.troyanos) {
      const nucleos = new Map();
      for (const c of cuerpos) if (c.tipo === 'planeta') { const arr = nucleos.get(c.padre) || []; arr.push(c); nucleos.set(c.padre, arr); }
      for (const [, ps] of nucleos) {
        const big = ps.slice().sort((x, y) => y.masa - x.masa)[0];
        if (!big || big.masa < 10 * MASA_TIERRA || big._orb.e > 0.3) continue;
        this._crearTroyanos(big, nuevo);
      }
    }

    // Hijos definitivos (lunas y troyanos incluidos)
    for (const c of cuerpos) c.hijos = [];
    for (const c of cuerpos) if (c.padre) porId.get(c.padre).hijos.push(c.id);
    this._recalcularMasas();
    // Reajustar mu de las órbitas con las masas definitivas (las lunas suman masa al subsistema)
    for (const c of cuerpos) this._reajustarMu(c);

    // Topología: orden padres primero
    this._ordenar();

    // Grupos seculares (planetas del mismo núcleo con inclinación baja)
    this._crearGruposSeculares(t0);
    this._calcularRadiosInfluencia();
  }

  _orbitaDesdeSpec(o, mu, t0, defA) {
    const ori = desdeConvencionEscena(o);
    const aUA = o.aUA ?? defA;
    const e = clamp(o.e ?? 0, 0, 0.995);
    // El periodo del spec manda (así coincide con keplerPosition); a se ajusta a μ.
    let P = o.periodoDias;
    if (!(P > 0)) P = TAU * Math.sqrt(aUA ** 3 / mu);
    const n = TAU / P;
    const a = Math.cbrt(mu / (n * n));
    return { a, e, i: ori.i, O: ori.O, w: ori.w, M0: (o.fase ?? 0), epoca: 0, n, mu, periodo: P, dO: 0, dw: 0, _E: undefined, _ref: null };
  }

  _masaNucleo(c) {
    // Masa que «ve» un satélite de c: estrella o planeta = su masa; par = masa de sus dos componentes
    if (c.tipo === 'baricentro') return c._componentes.reduce((s, id) => s + this.porId.get(id)._masaSis, 0);
    return c.masa;
  }

  _recalcularMasas() {
    const calc = (c) => {
      let m = c.masa;
      if (c._componentes) for (const id of c._componentes) m += calc(this.porId.get(id));
      for (const id of c.hijos) {
        const h = this.porId.get(id);
        if (c._componentes && c._componentes.includes(id)) continue;
        m += calc(h);
      }
      c._masaSis = m;
      return m;
    };
    calc(this.raiz);
    // Cuerpos huérfanos (no alcanzados): su propia masa
    for (const c of this.cuerpos) if (!(c._masaSis > 0)) c._masaSis = c.masa;
  }

  _reajustarMu(c) {
    if (!c._orb) return;
    let mu;
    if (c.tipo === 'baricentro') { const [A, B] = c._componentes.map((id) => this.porId.get(id)); mu = G * (A._masaSis + B._masaSis); }
    else { const p = this.porId.get(c.padre); mu = G * (this._masaNucleo(p) + (c.masa > 0 ? c._masaSis : 0)); }
    c._orb.mu = mu;
    if (c._orb.e < 1) c._orb.a = Math.cbrt(mu / (c._orb.n * c._orb.n));
  }

  _ordenar() {
    const orden = [];
    const visitar = (c) => {
      orden.push(c);
      if (c._componentes) for (const id of c._componentes) visitar(this.porId.get(id));
      for (const id of c.hijos) { if (c._componentes && c._componentes.includes(id)) continue; visitar(this.porId.get(id)); }
    };
    visitar(this.raiz);
    const vistos = new Set(orden);
    for (const c of this.cuerpos) if (!vistos.has(c)) orden.push(c);
    this._orden = orden;
    // Satélites con masa de cada cuerpo (para repartir el baricentro)
    for (const c of this.cuerpos) {
      c._satMasivos = c.hijos.map((id) => this.porId.get(id)).filter((h) => h._orb && h.masa > 0 && !(c._componentes && c._componentes.includes(h.id)) && !h.destruido);
      c._satTodos = c.hijos.map((id) => this.porId.get(id)).filter((h) => h._orb && !(c._componentes && c._componentes.includes(h.id)) && !h.destruido);
    }
  }

  _crearLunas(p, nuevo) {
    const datos = p.datos || {};
    let lunas = Array.isArray(datos.lunas) ? datos.lunas : null; // meta propio con lunas físicas
    const metaLunas = datos.meta?.lunas || [];
    const rng = makeRng(`${this.meta.seed ?? this.nombre}|${p.id}|lunas`);
    const Rp = p.radioKm;
    const rhoP = densidadPlaneta({ radioKm: Rp, masaTierra: p.masa / MASA_TIERRA });
    const nucleo = this.porId.get(p.padre);
    const Mn = this._masaNucleo(nucleo);
    const hillKm = p._orb.a * (1 - p._orb.e) * Math.cbrt(p.masa / (3 * Mn)) * UA_KM;
    const lista = [];
    if (lunas) {
      lunas.forEach((l, i) => lista.push({ nombre: l.nombre ?? `${p.nombre} ${i + 1}`, tipo: l.tipo ?? 'rocoso', radioKm: l.radioKm ?? 500, aKm: l.aKm, masa: l.masaTierra != null ? l.masaTierra * MASA_TIERRA : null, e: l.e, incl: l.inclinacion, nodo: l.nodo, fase: l.fase }));
    } else {
      metaLunas.forEach((l) => {
        const d = l.distanciaRadios ?? 3;
        const x = 1.25 * (d * d - 1) + 1; // radios planetarios (inversa del mapa visual)
        lista.push({ nombre: l.nombre, tipo: l.tipo ?? 'rocoso', radioKm: l.radioKm ?? Math.round(Rp * 0.1), aKm: x * Rp });
      });
    }
    if (!lista.length) return;
    // Límite de Roche y estabilidad (dentro de 0,45 radios de Hill)
    const aMax = 0.45 * hillKm;
    lista.forEach((l, i) => {
      const rho = DENSIDAD_LUNA[l.tipo] ?? 2.5;
      const roche = 2.44 * Rp * Math.cbrt(rhoP / rho);
      l.roche = roche;
      l.inestable = false;
      let a = Math.max(l.aKm, roche * 1.25 + l.radioKm);
      if (a > aMax) {
        // Comprimir en la franja estable conservando el orden
        const lo = Math.max(roche * 1.25, Rp * 1.5);
        if (aMax > lo) a = lo + (aMax - lo) * ((i + 1) / (lista.length + 1));
        else { a = Math.max(lo, aMax); l.inestable = true; }
      }
      l.a = a;
      l.masa = l.masa ?? ((4 / 3) * Math.PI * (l.radioKm * 1e5) ** 3 * rho) / 1.98847e33;
    });
    lista.sort((x, y) => x.a - y.a);
    lista.forEach((l, i) => {
      const mu = G * (p.masa + l.masa);
      const aUA = l.a / UA_KM;
      const n = Math.sqrt(mu / aUA ** 3);
      const incl = l.incl ?? (rng.chance(0.12) ? rng.range(0.1, 0.45) : rng.range(0, 0.07)) * (rng.chance(0.5) ? 1 : -1);
      const e = l.e ?? (rng.chance(0.2) ? rng.range(0.02, 0.08) : rng.range(0, 0.012));
      const id = `${p.id}-${i + 1}`;
      const luna = nuevo({
        id, nombre: l.nombre, tipo: 'luna', subtipo: l.tipo, padre: p.id, masa: l.masa, radio: l.radioKm / UA_KM, radioKm: l.radioKm,
        color: COLOR_TIPO[l.tipo] ?? 0xcfd6e6, acoplado: true, periodoRotacion: TAU / n,
        datos: { nombre: l.nombre, tipo: l.tipo, radioKm: l.radioKm, aKm: l.a, rocheKm: l.roche, inestable: l.inestable, densidad: DENSIDAD_LUNA[l.tipo] ?? 2.5 },
      });
      // Elementos respecto al plano orbital del planeta (marco local); se rotan al vuelo.
      luna._orb = {
        a: aUA, e, i: Math.abs(incl), O: l.nodo ?? rng.range(0, TAU), w: rng.range(0, TAU), M0: l.fase ?? rng.range(0, TAU), epoca: 0, n, mu,
        periodo: TAU / n, dO: 0, dw: 0, _E: undefined, _local: true,
      };
    });
  }

  _crearTroyanos(planeta, nuevo) {
    const rng = makeRng(`${this.meta.seed ?? this.nombre}|${planeta.id}|troyanos`);
    const N = this.opts.nTroyanos;
    const o = planeta._orb;
    const nucleo = this.porId.get(planeta.padre);
    const mu = G * this._masaNucleo(nucleo);
    const muRel = planeta.masa / (this._masaNucleo(nucleo) + planeta.masa);
    for (const lado of [1, -1]) {
      for (let k = 0; k < N; k++) {
        const id = `${planeta.id}-L${lado > 0 ? 4 : 5}-${k}`;
        const c = nuevo({ id, nombre: `Troyano ${lado > 0 ? 'L4' : 'L5'}·${k + 1}`, tipo: 'troyano', padre: planeta.padre, masa: 0, radio: 20 / UA_KM, radioKm: 20, color: 0xc9b8ff });
        const amp = rng.range(0.03, 0.35); // amplitud de libración (rad)
        const da = rng.range(-1, 1) * 0.002;
        c._orb = {
          a: o.a * (1 + da), e: Math.min(0.9, o.e + rng.range(0, 0.04)), i: o.i + rng.range(-0.03, 0.03), O: o.O, w: o.w, M0: o.M0 + lado * Math.PI / 3, epoca: o.epoca, n: o.n, mu, periodo: o.periodo,
          dO: 0, dw: 0, _E: undefined,
          _troyano: { planeta: planeta.id, lado, amp, fase: rng.range(0, TAU), wLib: o.n * Math.sqrt(27 * muRel / 4) },
        };
        c._orb.i = Math.abs(c._orb.i);
      }
    }
  }

  _crearGruposSeculares(t0) {
    for (const c of this.cuerpos) { c._grupo = null; c._jGrupo = -1; c._orb && (c._orb.dO = 0, c._orb.dw = 0); }
    if (!this.opts.perturbaciones) return;
    const nucleos = new Map();
    for (const c of this.cuerpos) {
      if (c.tipo !== 'planeta' || c.destruido || !c._orb || c._orb.e >= 0.9 || c._orb.i > 0.35) continue;
      const arr = nucleos.get(c.padre) || []; arr.push(c); nucleos.set(c.padre, arr);
    }
    for (const [idN, ps] of nucleos) {
      const Mc = this._masaNucleo(this.porId.get(idN));
      const orbs = ps.map((p) => ({ ...p._orb, masaSis: p._masaSis }));
      if (ps.length === 1) {
        // Un solo planeta: solo precesión relativista (+ la de la compañera binaria, si la hay)
        const o = ps[0]._orb;
        if (this.opts.relatividad) o.dw = precesionRelativista(o.mu, o.a, o.e);
        continue;
      }
      try {
        const g = new GrupoSecular(orbs, Mc, t0, this.opts.relatividad);
        ps.forEach((p, j) => { p._grupo = g; p._jGrupo = j; });
      } catch (e) { /* sin teoría secular para este núcleo */ }
    }
    // Lunas: J2 del planeta y marea secular de la estrella (en el plano orbital del planeta)
    for (const c of this.cuerpos) {
      if (c.tipo !== 'luna' || !c._orb) continue;
      const p = this.porId.get(c.padre); const o = c._orb;
      const J2 = p._J2 || 0, Rp = p.radio;
      const ci = Math.cos(o.i), e2 = 1 - o.e * o.e;
      const fJ = (J2 * (Rp / o.a) ** 2) / (e2 * e2);
      const np = p._orb ? p._orb.n : 0;
      const sol = np * np / o.n;
      o.dO = -1.5 * o.n * fJ * ci - 0.75 * sol * ci;
      o.dw = 0.75 * o.n * fJ * (5 * ci * ci - 1) + 0.75 * sol * (2 - 2.5 * Math.sin(o.i) ** 2);
      if (this.opts.relatividad) o.dw += precesionRelativista(o.mu, o.a, o.e);
    }
    // Pares de estrellas y cometas: precesión relativista
    for (const c of this.cuerpos) {
      if (!c._orb || c._grupo || c.tipo === 'luna' || c.tipo === 'planeta' || !this.opts.relatividad) continue;
      if (c._orb.e < 1) c._orb.dw = precesionRelativista(c._orb.mu, c._orb.a, c._orb.e);
    }
  }

  _calcularRadiosInfluencia() {
    for (const c of this.cuerpos) {
      if (c.tipo === 'estrella' || c.tipo === 'baricentro') {
        // Una estrella dentro de un par: su dominio llega hasta ~ el radio de Roche efectivo del par
        const par = c.padre ? this.porId.get(c.padre) : null;
        if (par && par._componentes) {
          const otra = this.porId.get(par._componentes.find((id) => id !== c.id));
          const q = c._masaSis / otra._masaSis;
          const q23 = Math.pow(q, 2 / 3);
          const rl = (0.49 * q23) / (0.6 * q23 + Math.log(1 + Math.cbrt(q)));
          c.soi = par._orb.a * (1 - par._orb.e) * rl; c.hill = c.soi;
        } else { c.soi = Infinity; c.hill = Infinity; }
        continue;
      }
      if (!c._orb || c.masa === 0) { c.soi = 0; c.hill = 0; continue; }
      const p = this.porId.get(c.padre);
      const M = this._masaNucleo(p);
      const a = c._orb.a, e = Math.min(c._orb.e, 0.99);
      c.soi = a * Math.pow(c._masaSis / M, 0.4);
      c.hill = a * (1 - e) * Math.cbrt(c._masaSis / (3 * M));
    }
  }

  /* ---------------- Efemérides analíticas ---------------- */

  /** Elementos (marco F) de la órbita de c en t, con perturbaciones seculares. */
  _elementosEn(c, t, out) {
    const o = c._orb;
    if (c._grupo) {
      out.a = o.a; out.n = o.n; out.mu = o.mu;
      c._grupo.evaluar(c._jGrupo, t, out);
      out._E = o._E;
      return out;
    }
    out.a = o.a; out.e = o.e; out.i = o.i; out.n = o.n; out.mu = o.mu; out._E = o._E;
    const dt = t - o.epoca;
    out.O = o.O + o.dO * dt; out.w = o.w + o.dw * dt; out.M0 = o.M0; out.epoca = o.epoca;
    if (o._troyano) {
      // Libración en renacuajo alrededor de L4/L5 (aprox. lineal): la longitud oscila
      const tr = o._troyano; const pl = this.porId.get(tr.planeta);
      const ep = this._elementosEn(pl, t, {});
      out.e = ep.e; out.i = ep.i; out.O = ep.O; out.w = ep.w; out.a = o.a;
      out.M0 = ep.M0 + tr.lado * Math.PI / 3 + tr.amp * Math.sin(tr.wLib * t + tr.fase);
      out.epoca = ep.epoca; out.n = ep.n;
    }
    return out;
  }

  /** Vector relativo (r, v) de la órbita de c en t (ejes de escena). */
  _relativo(c, t, r, v, elOut) {
    const el = this._elementosEn(c, t, elOut || {});
    const o = c._orb;
    if (o._local) {
      // Luna: elementos en el plano orbital del planeta -> rotar al marco del sistema
      estadoDeElementos(el, o.mu, t, r, v);
      o._E = el._E;
      const p = this.porId.get(c.padre);
      if (p._orb) {
        const ep = this._elementosEn(p, t, this._tmpEl || (this._tmpEl = {}));
        this._rotarAPlano(ep.i, ep.O, r); if (v) this._rotarAPlano(ep.i, ep.O, v);
      }
      return;
    }
    estadoDeElementos(el, o.mu, t, r, v);
    o._E = el._E;
  }

  // Vector en el marco local de un plano (i, Ω en F) -> escena. El local usa la convención de escena
  // (Y = −normal): primero se pasa a F local, se rota con Rz(Ω)Rx(i) y se vuelve a escena.
  _rotarAPlano(i, O, vec) {
    const xF = vec[0], yF = vec[2], zF = -vec[1];
    const ci = Math.cos(i), si = Math.sin(i), cO = Math.cos(O), sO = Math.sin(O);
    const y1 = yF * ci - zF * si, z1 = yF * si + zF * ci;
    const x2 = xF * cO - y1 * sO, y2 = xF * sO + y1 * cO;
    vec[0] = x2; vec[1] = -z1; vec[2] = y2;
  }

  /** Evalúa todas las posiciones/velocidades baricéntricas en t (raíles). */
  _evaluar(t, R, V) {
    const N = this.cuerpos.length;
    const rel = this._bufRel || (this._bufRel = new Float64Array(3 * N));
    const relV = this._bufRelV || (this._bufRelV = new Float64Array(3 * N));
    const rr = [0, 0, 0], vv = [0, 0, 0];
    const el = this._bufEl || (this._bufEl = {});
    for (const c of this.cuerpos) {
      if (!c._orb || c.destruido) continue;
      this._relativo(c, t, rr, vv, el);
      set3(rel, c.indice, rr); set3(relV, c.indice, vv);
    }
    // De arriba abajo: B = baricentro del subsistema; el cuerpo se desplaza por sus satélites
    const B = this._bufB || (this._bufB = new Float64Array(3 * N));
    const BV = this._bufBV || (this._bufBV = new Float64Array(3 * N));
    const r0 = this.raiz.indice;
    B[3 * r0] = 0; B[3 * r0 + 1] = 0; B[3 * r0 + 2] = 0; BV[3 * r0] = 0; BV[3 * r0 + 1] = 0; BV[3 * r0 + 2] = 0;
    for (const c of this._orden) {
      if (c.destruido) continue;
      const i = c.indice;
      // núcleo: B − Σ m_s ρ_s / M_sis
      let cx = B[3 * i], cy = B[3 * i + 1], cz = B[3 * i + 2], cvx = BV[3 * i], cvy = BV[3 * i + 1], cvz = BV[3 * i + 2];
      const Ms = c._masaSis || 1;
      for (const s of c._satMasivos) {
        const k = s.indice, f = s._masaSis / Ms;
        cx -= f * rel[3 * k]; cy -= f * rel[3 * k + 1]; cz -= f * rel[3 * k + 2];
        cvx -= f * relV[3 * k]; cvy -= f * relV[3 * k + 1]; cvz -= f * relV[3 * k + 2];
      }
      R[3 * i] = cx; R[3 * i + 1] = cy; R[3 * i + 2] = cz; V[3 * i] = cvx; V[3 * i + 1] = cvy; V[3 * i + 2] = cvz;
      if (c._componentes) {
        const [A, Bc] = c._componentes.map((id) => this.porId.get(id));
        const k = c.indice; // la órbita relativa del par está en el propio baricentro
        const Ma = A._masaSis, Mb = Bc._masaSis, M = Ma + Mb;
        for (let q = 0; q < 3; q++) {
          B[3 * A.indice + q] = R[3 * i + q] - (Mb / M) * rel[3 * k + q];
          BV[3 * A.indice + q] = V[3 * i + q] - (Mb / M) * relV[3 * k + q];
          B[3 * Bc.indice + q] = R[3 * i + q] + (Ma / M) * rel[3 * k + q];
          BV[3 * Bc.indice + q] = V[3 * i + q] + (Ma / M) * relV[3 * k + q];
        }
      }
      for (const s of c._satTodos) {
        const k = s.indice;
        for (let q = 0; q < 3; q++) { B[3 * k + q] = R[3 * i + q] + rel[3 * k + q]; BV[3 * k + q] = V[3 * i + q] + relV[3 * k + q]; }
      }
    }
  }

  /* ---------------- API de tiempo ---------------- */

  pos(id, out = [0, 0, 0]) { const c = typeof id === 'string' ? this.porId.get(id) : id; if (!c) return null; if (c.tipo === 'nave') return copy3(this.nave.r, out); return get3(this.estado.r, c.indice, out); }
  vel(id, out = [0, 0, 0]) { const c = typeof id === 'string' ? this.porId.get(id) : id; if (!c) return null; if (c.tipo === 'nave') return copy3(this.nave.v, out); return get3(this.estado.v, c.indice, out); }
  cuerpo(id) { return this.porId.get(id) || null; }

  stateAt(t) {
    const N = this.cuerpos.length;
    const r = new Float64Array(3 * N), v = new Float64Array(3 * N);
    if (this.modo === 'n-cuerpos' && this._efemeridesSucias) this._rectificar();
    this._evaluar(t, r, v);
    return { t, r, v };
  }

  setEscalaTiempo(d) { this.escalaTiempo = +d || 0; }
  setPausa(p) { this.pausado = !!p; }

  setTime(t) {
    if (this.modo === 'n-cuerpos') { this._rectificar(); }
    this.t = t;
    this._evaluar(t, this.estado.r, this.estado.v);
    this.estado.t = t;
    if (this.modo === 'n-cuerpos') this._hermite.iniciar(t, this.estado.r, this.estado.v);
    this._actualizarNave(true);
  }

  setModo(m) {
    if (m === this.modo) return;
    if (m === 'n-cuerpos') {
      this._hermite = this._hermite || new Hermite(this);
      this._evaluar(this.t, this.estado.r, this.estado.v);
      this._hermite.iniciar(this.t, this.estado.r, this.estado.v);
      this.modo = 'n-cuerpos';
      this._efemeridesSucias = false;
    } else {
      this._rectificar();
      this.modo = 'kepler';
      this._evaluar(this.t, this.estado.r, this.estado.v);
    }
    this._emit('modo', { modo: this.modo });
  }

  step(dtReal) {
    const dtDias = this.pausado ? 0 : dtReal * this.escalaTiempo;
    let limitado = false;
    if (dtDias !== 0) {
      if (this.modo === 'kepler') {
        this.t += dtDias;
        this._evaluar(this.t, this.estado.r, this.estado.v);
      } else {
        const H = this._hermite;
        let D = dtDias;
        const presupuesto = Math.max(0.5, this.opts.presupuestoMs);
        const coste = H.estimar(D) * H.coste;
        if (coste > presupuesto) { D = D * presupuesto / coste; limitado = true; }
        const t0 = performance.now();
        H.avanzar(D);
        const ms = performance.now() - t0;
        const evals = Math.max(1, H.estimar(D) / H.masivos.length) * H.masivos.length;
        H.coste = 0.8 * H.coste + 0.2 * Math.max(1e-6, ms / evals);
        this.t += D;
        this._volcarHermite();
        this._procesarColisiones();
        this._efemeridesSucias = true;
        this._factorLimitado = D / dtDias;
        if (limitado) this._emit('limitado', { factor: this._factorLimitado });
      }
      this.estado.t = this.t;
      this._actualizarNave(false);
      this._detectarEclipses();
    }
    return { t: this.t, dtDias: dtDias * (limitado ? this._factorLimitado : 1), limitado };
  }

  _volcarHermite() {
    const H = this._hermite, R = this.estado.r, V = this.estado.v;
    for (let n = 0; n < H.N; n++) {
      const i = H.idx[n];
      for (let k = 0; k < 3; k++) { R[3 * i + k] = H.x[3 * n + k]; V[3 * i + k] = H.v[3 * n + k]; }
    }
    // Baricentros virtuales (núcleo de cada par) a partir de sus componentes
    for (let q = this._orden.length - 1; q >= 0; q--) {
      const c = this._orden[q];
      if (!c.virtual || !c._componentes) continue;
      const [A, B] = c._componentes.map((id) => this.porId.get(id));
      const ba = this._baricentroSub(A, R, V), bb = this._baricentroSub(B, R, V);
      const Ma = ba.m, Mb = bb.m, M = Ma + Mb || 1;
      for (let k = 0; k < 3; k++) { R[3 * c.indice + k] = (Ma * ba.r[k] + Mb * bb.r[k]) / M; V[3 * c.indice + k] = (Ma * ba.v[k] + Mb * bb.v[k]) / M; }
    }
  }

  _baricentroSub(c, R, V) {
    // Baricentro del subsistema de c (c + satélites con masa, recursivo) en el estado dado
    const out = { m: 0, r: [0, 0, 0], v: [0, 0, 0] };
    const acum = (x) => {
      if (x.destruido) return;
      if (x._componentes) { for (const id of x._componentes) acum(this.porId.get(id)); }
      else if (x.masa > 0) {
        out.m += x.masa;
        for (let k = 0; k < 3; k++) { out.r[k] += x.masa * R[3 * x.indice + k]; out.v[k] += x.masa * V[3 * x.indice + k]; }
      }
      for (const s of x._satMasivos || []) acum(s);
    };
    acum(c);
    if (out.m > 0) for (let k = 0; k < 3; k++) { out.r[k] /= out.m; out.v[k] /= out.m; }
    else { get3(R, c.indice, out.r); get3(V, c.indice, out.v); }
    return out;
  }

  _procesarColisiones() {
    const H = this._hermite;
    if (!H.colisiones.length) return;
    for (const [n1, n2] of H.colisiones) {
      const c1 = this.cuerpos[H.idx[n1]], c2 = this.cuerpos[H.idx[n2]];
      if (c1.destruido || c2.destruido) continue;
      // El más masivo absorbe al otro (choque inelástico, se conserva el momento)
      const [g, p] = c1.masa >= c2.masa ? [c1, c2] : [c2, c1];
      const ng = H.idx.indexOf(g.indice), np = H.idx.indexOf(p.indice);
      const mg = H.m[ng], mp = H.m[np], M = mg + mp;
      if (M > 0 && mp > 0) for (let k = 0; k < 3; k++) {
        H.v[3 * ng + k] = (mg * H.v[3 * ng + k] + mp * H.v[3 * np + k]) / M;
        H.x[3 * ng + k] = (mg * H.x[3 * ng + k] + mp * H.x[3 * np + k]) / M;
      }
      H.m[ng] = M; g.masa = M; g.mu = G * M;
      H.m[np] = 0; H.rad[np] = 0; H.muerto[np] = 1; p.destruido = true; p.masa = 0; p.mu = 0;
      // quitar de los masivos y aparcar muy lejos sin fuerza
      H.masivos = H.masivos.filter((k) => k !== np);
      this._emit('colision', { a: g.id, b: p.id, t: this.t });
    }
    H.colisiones = [];
    this._recalcularMasas(); this._ordenar();
    this._cands = null; this._masIdx = null;
    this._volcarHermite();
  }

  /**
   * Vuelta a raíles: recalcula los elementos osculadores de cada órbita a partir del estado
   * actual (n-cuerpos) y rehace la teoría secular con esa época. Reasigna padres si algún
   * cuerpo ha escapado o ha sido capturado.
   */
  _rectificar() {
    if (this.modo !== 'n-cuerpos') { this._efemeridesSucias = false; return; }
    const R = this.estado.r, V = this.estado.v, t = this.t;
    // Reasignación de padres (lunas y planetas que cambian de dominio)
    for (const c of this.cuerpos) {
      if (c.destruido || !c._orb || c.tipo === 'baricentro' || c.tipo === 'estrella') continue;
      const r = get3(R, c.indice), dom = this._dominanteMasivo(r, c);
      if (dom && dom.id !== c.padre && dom.id !== c.id) {
        const viejo = this.porId.get(c.padre);
        viejo.hijos = viejo.hijos.filter((id) => id !== c.id);
        dom.hijos.push(c.id); c.padre = dom.id;
        if (c._orb._local) c._orb._local = false;
      }
    }
    this._recalcularMasas(); this._ordenar();
    for (const c of this._orden) {
      if (c.destruido || !c._orb) continue;
      let rRel, vRel, mu;
      if (c.tipo === 'baricentro') {
        const [A, B] = c._componentes.map((id) => this.porId.get(id));
        const ba = this._baricentroSub(A, R, V), bb = this._baricentroSub(B, R, V);
        rRel = sub(bb.r, ba.r); vRel = sub(bb.v, ba.v); mu = G * (ba.m + bb.m);
      } else {
        const p = this.porId.get(c.padre);
        const bc = c.masa > 0 ? this._baricentroSub(c, R, V) : { r: get3(R, c.indice), v: get3(V, c.indice), m: 0 };
        const np = { r: get3(R, p.indice), v: get3(V, p.indice) };
        rRel = sub(bc.r, np.r); vRel = sub(bc.v, np.v);
        mu = G * (this._masaNucleo(p) + (c.masa > 0 ? bc.m : 0));
      }
      const el = elementosDeEstado(rRel, vRel, mu, t, {});
      const viejo = c._orb;
      c._orb = { a: el.a, e: el.e, i: el.i, O: el.O, w: el.w, M0: el.M0, epoca: t, n: el.n, mu, periodo: el.periodo, dO: 0, dw: 0, _E: undefined, _local: false, _troyano: null };
      if (viejo._troyano) c._orb._troyano = null;
    }
    this._crearGruposSeculares(t);
    this._calcularRadiosInfluencia();
    this._efemeridesSucias = false;
    this._cands = null; this._masIdx = null; this._pmT = NaN; this._memoT = NaN;
  }

  /** Cuerpo masivo que domina gravitatoriamente en r (descenso por esferas de influencia). */
  _dominanteMasivo(r, excluir) {
    const R = this.estado.r;
    let actual = this.raiz;
    const tmp = [0, 0, 0];
    for (let guard = 0; guard < 8; guard++) {
      let siguiente = null;
      if (actual._componentes) {
        // ¿Dentro de la zona de alguna componente? La que más tire.
        let best = null, bestF = 0;
        for (const id of actual._componentes) {
          const c = this.porId.get(id);
          const d2 = Math.max(1e-30, dot(sub(r, get3(R, c.indice, tmp), tmp), tmp));
          const d = Math.sqrt(d2);
          if (d < c.soi) { const f = c._masaSis / d2; if (f > bestF) { bestF = f; best = c; } }
        }
        siguiente = best;
      }
      if (!siguiente) {
        for (const s of actual._satMasivos || []) {
          if (s === excluir || s.destruido) continue;
          const d = norm(sub(r, get3(R, s.indice, tmp), tmp));
          if (d < s.soi) { siguiente = s; break; }
        }
      }
      if (!siguiente) return actual;
      actual = siguiente;
    }
    return actual;
  }

  dominante(r) { return this._dominanteMasivo(r, null).id; }

  elementos(id, t) {
    const c = this.porId.get(id);
    if (!c || !c._orb) return null;
    let el;
    if (this.modo === 'n-cuerpos' && (t === undefined || t === this.t)) {
      // osculadores del estado integrado
      const R = this.estado.r, V = this.estado.v;
      let rRel, vRel, mu;
      if (c.tipo === 'baricentro') {
        const [A, B] = c._componentes.map((x) => this.porId.get(x));
        const ba = this._baricentroSub(A, R, V), bb = this._baricentroSub(B, R, V);
        rRel = sub(bb.r, ba.r); vRel = sub(bb.v, ba.v); mu = G * (ba.m + bb.m);
      } else {
        const p = this.porId.get(c.padre);
        const bc = c.masa > 0 ? this._baricentroSub(c, R, V) : { r: get3(R, c.indice), v: get3(V, c.indice), m: 0 };
        rRel = sub(bc.r, get3(R, p.indice)); vRel = sub(bc.v, get3(V, p.indice));
        mu = G * (this._masaNucleo(p) + (c.masa > 0 ? bc.m : 0));
      }
      el = elementosDeEstado(rRel, vRel, mu, this.t, {});
    } else {
      const tt = t ?? this.t;
      const r = [0, 0, 0], v = [0, 0, 0];
      this._relativo(c, tt, r, v, {});
      el = elementosDeEstado(r, v, c._orb.mu, tt, {});
    }
    const esc = aConvencionEscena(el);
    let precesion = null;
    if (c._grupo) { const rr = c._grupo.ritmos(c._jGrupo, t ?? this.t); precesion = { perihelio: rr.dVarpi, nodo: rr.dO }; }
    else if (c._orb.dw || c._orb.dO) precesion = { perihelio: c._orb.dw + c._orb.dO, nodo: c._orb.dO };
    return {
      a: el.a, e: el.e, inclinacion: el.i, nodo: esc.nodo, argPeri: esc.argPeri, M0: el.M0, epoca: el.epoca, n: el.n,
      periodo: el.periodo, periapsis: el.a * (1 - el.e), apoapsis: el.e < 1 ? el.a * (1 + el.e) : Infinity,
      precesion, // rad/día (perihelio = ϖ̇, nodo = Ω̇)
      _F: el,
    };
  }

  /** Elipse osculadora actual de un cuerpo, relativa a su padre (UA, escena). */
  orbitaRelativa(id, n = 256, out) {
    const c = this.porId.get(id);
    out = out || new Float64Array(3 * n);
    if (!c || !c._orb) return out.fill(0);
    const el = this.elementos(id)._F;
    const mu = el.mu ?? c._orb.mu;
    const P = [0, 0, 0], Q = [0, 0, 0];
    baseOrbital(el.i, el.O, el.w, P, Q);
    const e = el.e;
    if (e < 1) {
      const a = el.a, b = a * Math.sqrt(1 - e * e);
      for (let k = 0; k < n; k++) {
        const E = (TAU * k) / (n - 1);
        const x = a * (Math.cos(E) - e), y = b * Math.sin(E);
        out[3 * k] = x * P[0] + y * Q[0]; out[3 * k + 1] = x * P[1] + y * Q[1]; out[3 * k + 2] = x * P[2] + y * Q[2];
      }
    } else {
      const a = Math.abs(el.a), q = Math.sqrt(e * e - 1);
      const r = [0, 0, 0];
      this._relativo(c, this.t, r, null, {});
      const rMax = Math.max(norm(r) * 3, a * (e - 1) * 4);
      const Hmax = Math.acosh(clamp((rMax / a + 1) / e, 1, 1e12));
      for (let k = 0; k < n; k++) {
        const H = -Hmax + (2 * Hmax * k) / (n - 1);
        const x = a * (e - Math.cosh(H)), y = a * q * Math.sinh(H);
        out[3 * k] = x * P[0] + y * Q[0]; out[3 * k + 1] = x * P[1] + y * Q[1]; out[3 * k + 2] = x * P[2] + y * Q[2];
      }
    }
    void mu;
    return out;
  }

  /* ================================================================ */
  /*  Posiciones rápidas (para búsquedas): marco del núcleo raíz        */
  /* ================================================================ */
  // Solo calcula la cadena de cuerpos que hace falta, con memoria por instante.
  // El origen es el núcleo raíz (no el baricentro): las diferencias son exactas.
  _posRapida(id, t, out) {
    if (this._memoT !== t) { this._memoT = t; this._memo = new Map(); this._memoRel = new Map(); }
    const c = typeof id === 'string' ? this.porId.get(id) : id;
    let p = this._memo.get(c.id);
    if (!p) { p = this._calcPosRapida(c, t); this._memo.set(c.id, p); }
    out[0] = p[0]; out[1] = p[1]; out[2] = p[2];
    return out;
  }
  _relMemo(c, t) {
    let r = this._memoRel.get(c.id);
    if (!r) { r = [0, 0, 0]; this._relativo(c, t, r, null, {}); this._memoRel.set(c.id, r); }
    return r;
  }
  _calcPosRapida(c, t) {
    let base;
    if (c === this.raiz) base = [0, 0, 0];
    else {
      const p = this.porId.get(c.padre);
      const pp = this._posRapida(p, t, [0, 0, 0]);
      if (p._componentes && p._componentes.includes(c.id)) {
        const [A, B] = p._componentes.map((x) => this.porId.get(x));
        const rel = this._relMemo(p, t), M = A._masaSis + B._masaSis;
        const f = c === A ? -B._masaSis / M : A._masaSis / M;
        base = [pp[0] + f * rel[0], pp[1] + f * rel[1], pp[2] + f * rel[2]];
      } else {
        const rel = this._relMemo(c, t);
        base = [pp[0] + rel[0], pp[1] + rel[1], pp[2] + rel[2]];
      }
    }
    if (c !== this.raiz) {
      const Ms = c._masaSis || 1;
      for (const s of c._satMasivos) {
        const rel = this._relMemo(s, t), f = s._masaSis / Ms;
        base[0] -= f * rel[0]; base[1] -= f * rel[1]; base[2] -= f * rel[2];
      }
    }
    return base;
  }

  /** Posiciones de todos los cuerpos con masa en t (para la nave). Devuelve el buffer interno. */
  _posMasivasEn(t) {
    if (t === this._pmT) return this._pmR;
    const N = this.cuerpos.length;
    if (!this._pmR) { this._pmR = new Float64Array(3 * N); this._pmV = new Float64Array(3 * N); }
    this._evaluar(t, this._pmR, this._pmV);
    this._pmT = t;
    return this._pmR;
  }

  /* ================================================================ */
  /*  Nave                                                              */
  /* ================================================================ */

  _colocarNaveInicial(op) {
    let destino = op && op.alrededorDe ? this.porId.get(op.alrededorDe) : null;
    if (!destino) {
      const ps = this.cuerpos.filter((c) => c.tipo === 'planeta');
      destino = ps.find((p) => p.datos?.zona === 'habitable' && !esGaseosoTipo(p.subtipo))
        || ps.find((p) => !esGaseosoTipo(p.subtipo)) || ps[0] || this.raiz;
    }
    this.colocarNave({ ...(op || {}), alrededorDe: destino.id });
  }

  /** Pone la nave en órbita circular de aparcamiento alrededor de un cuerpo. */
  colocarNave({ alrededorDe, altitud, fase = 0 } = {}) {
    const c = this.porId.get(alrededorDe) || this.raiz;
    const masa = c.tipo === 'baricentro' ? this._masaNucleo(c) : c.masa;
    if (!(masa > 0)) {
      // Cuerpo sin masa (cometa, troyano): la nave lo escolta a corta distancia
      this.nave._rail = { cuerpo: c.id, mu: 0, escolta: [0, 2e-6, 4e-6], t0: this.t };
    } else {
      const mu = G * masa;
      let rp;
      if (altitud != null) rp = c.radio + altitud;
      else if (c.tipo === 'planeta' || c.tipo === 'luna') rp = c.radio * 1.3 + 250 / UA_KM;
      else rp = Math.max(c.radio * 12, 0.08);
      if (c.soi < Infinity) rp = Math.min(rp, Math.max(c.soi * 0.25, c.radio * 1.05));
      const vc = Math.sqrt(mu / rp);
      // Plano: el orbital del cuerpo (prógrado) o el de referencia
      const r = [rp * Math.cos(fase), 0, rp * Math.sin(fase)], v = [-vc * Math.sin(fase), 0, vc * Math.cos(fase)];
      if (c._orb && c.tipo !== 'baricentro') {
        const el = this.elementos(c.id)._F;
        this._rotarAPlano(el.i, el.O, r); this._rotarAPlano(el.i, el.O, v);
      }
      this.nave._rail = { cuerpo: c.id, mu, r0: r, v0: v, t0: this.t };
    }
    const nv = this.nave;
    nv.dominante = c.id; nv.plan = null; nv._tray = null; nv.maniobras = []; nv.estadoViaje = 'aparcada';
    this._actualizarNave(true);
    return nv;
  }

  _estadoRail(rl, t, r, v) {
    const c = this.porId.get(rl.cuerpo);
    const pr = [0, 0, 0], pv = [0, 0, 0];
    this.pos(c, pr); this.vel(c, pv);
    if (t !== this.t) { const s = this.stateAt(t); get3(s.r, c.indice, pr); get3(s.v, c.indice, pv); }
    if (rl.escolta) { add(pr, rl.escolta, r); copy3(pv, v); return; }
    const rr = [0, 0, 0], vv = [0, 0, 0];
    propagarKepler(rl.r0, rl.v0, rl.mu, t - rl.t0, rr, vv);
    add(pr, rr, r); add(pv, vv, v);
  }

  _actualizarNave() {
    const nv = this.nave;
    const tr = nv._tray;
    if (tr) {
      if (this.t >= tr.t1) { this._llegada(); }
      else if (this.t < tr.t0) {
        // Rebobinando antes del inicio del viaje: la nave vuelve a su órbita de partida
        if (nv._railPrevio) nv._rail = nv._railPrevio;
        if (this.t < (nv.plan?.salida ?? tr.t0) - 1e-9 && nv.estadoViaje === 'en-ruta') nv.estadoViaje = 'esperando';
        this._naveDesdeRail();
      } else {
        this._interpolarTray(tr, this.t, nv.r, nv.v);
        const k = this._idxTray(tr, this.t);
        const dom = this.cuerpos[tr.dominantes[k]]?.id ?? nv.dominante;
        if (dom !== nv.dominante) { this._emit('soi', { de: nv.dominante, a: dom, t: this.t }); nv.dominante = dom; }
        nv.estadoViaje = 'en-ruta';
        // maniobras ejecutadas desde el último fotograma
        const prev = nv._tPrev ?? this.t;
        for (const m of nv.maniobras) if (m.t > prev && m.t <= this.t) this._emit('maniobra', { t: m.t, dv: m.dv, tipo: m.tipo });
      }
      nv._tPrev = this.t;
      return;
    }
    this._naveDesdeRail();
    nv._tPrev = this.t;
  }

  _naveDesdeRail() {
    const nv = this.nave;
    if (!nv._rail) return;
    this._estadoRail(nv._rail, this.t, nv.r, nv.v);
    nv.dominante = nv._rail.cuerpo;
  }

  _idxTray(tr, t) {
    const T = tr.tiempos; let lo = 0, hi = T.length - 1;
    if (t <= T[0]) return 0; if (t >= T[hi]) return hi - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; }
    return lo;
  }

  /** Interpolación de Hermite cúbica de la trayectoria (posición relativa al dominante si no cambia). */
  _interpolarTray(tr, t, r, v) {
    const k = this._idxTray(tr, t);
    const T = tr.tiempos, h = T[k + 1] - T[k];
    const s = h > 0 ? clamp((t - T[k]) / h, 0, 1) : 0;
    const h00 = 2 * s ** 3 - 3 * s * s + 1, h10 = s ** 3 - 2 * s * s + s, h01 = -2 * s ** 3 + 3 * s * s, h11 = s ** 3 - s * s;
    const d00 = (6 * s * s - 6 * s) / (h || 1), d10 = 3 * s * s - 4 * s + 1, d01 = (-6 * s * s + 6 * s) / (h || 1), d11 = 3 * s * s - 2 * s;
    const mismoDom = tr.dominantes[k] === tr.dominantes[k + 1];
    const P = mismoDom ? tr.relativos : tr.puntos, V = mismoDom ? tr.velRelativas : tr.velocidades;
    for (let q = 0; q < 3; q++) {
      const p0 = P[3 * k + q], p1 = P[3 * k + 3 + q], m0 = V[3 * k + q] * h, m1 = V[3 * k + 3 + q] * h;
      r[q] = h00 * p0 + h10 * m0 + h01 * p1 + h11 * m1;
      v[q] = (d00 * p0 + d10 * m0 / (h || 1) * (h || 1) + d01 * p1 + d11 * m1) / 1;
    }
    // derivada: d/dt = (1/h) d/ds
    for (let q = 0; q < 3; q++) {
      const p0 = P[3 * k + q], p1 = P[3 * k + 3 + q], m0 = V[3 * k + q] * h, m1 = V[3 * k + 3 + q] * h;
      v[q] = h > 0 ? ((6 * s * s - 6 * s) * p0 + (3 * s * s - 4 * s + 1) * m0 + (-6 * s * s + 6 * s) * p1 + (3 * s * s - 2 * s) * m1) / h : V[3 * k + q];
    }
    void d00; void d10; void d01; void d11;
    if (mismoDom) {
      const dom = this.cuerpos[tr.dominantes[k]];
      const pr = this.pos(dom), pv = this.vel(dom);
      r[0] += pr[0]; r[1] += pr[1]; r[2] += pr[2]; v[0] += pv[0]; v[1] += pv[1]; v[2] += pv[2];
    }
  }

  _llegada() {
    const nv = this.nave, plan = nv.plan, tr = nv._tray;
    const destino = plan ? this.porId.get(plan.destino) : null;
    const t1 = tr.t1;
    // Estado final relativo al destino según la trayectoria y aparcar ahí (raíl kepleriano)
    const rEnd = [0, 0, 0], vEnd = [0, 0, 0];
    const K = tr.tiempos.length - 1;
    get3(tr.puntos, K, rEnd); get3(tr.velocidades, K, vEnd);
    const cuerpoFinal = destino && tr.capturado ? destino : this.cuerpos[tr.dominantes[K]];
    const s = this._posMasivasEn(t1); const sv = this._pmV;
    const pc = get3(s, cuerpoFinal.indice), vc = get3(sv, cuerpoFinal.indice);
    const masa = cuerpoFinal.tipo === 'baricentro' ? this._masaNucleo(cuerpoFinal) : cuerpoFinal.masa;
    if (masa > 0) nv._rail = { cuerpo: cuerpoFinal.id, mu: G * masa, r0: sub(rEnd, pc), v0: sub(vEnd, vc), t0: t1 };
    else nv._rail = { cuerpo: cuerpoFinal.id, mu: 0, escolta: sub(rEnd, pc), t0: t1 };
    nv._tray = null; nv._railPrevio = null;
    nv.estadoViaje = 'aparcada';
    nv.plan = null; nv.maniobras = [];
    this._naveDesdeRail();
    if (plan) this._emit('llegada', { destino: plan.destino, t: t1 });
  }

  /* ---------------- Campo gravitatorio y predicción ---------------- */

  _masivosIdx() {
    if (!this._masIdx) this._masIdx = this.cuerpos.filter((c) => c.masa > 0 && !c.virtual && !c.destruido).map((c) => c.indice);
    return this._masIdx;
  }

  _acel(t, x, out) {
    const R = this._posMasivasEn(t);
    let ax = 0, ay = 0, az = 0;
    const idx = this._masivosIdx();
    for (let q = 0; q < idx.length; q++) {
      const i = idx[q], c = this.cuerpos[i];
      const dx = R[3 * i] - x[0], dy = R[3 * i + 1] - x[1], dz = R[3 * i + 2] - x[2];
      const r2 = dx * dx + dy * dy + dz * dz, rr = Math.sqrt(r2);
      const k = c.mu / (r2 * rr);
      ax += k * dx; ay += k * dy; az += k * dz;
    }
    out[0] = ax; out[1] = ay; out[2] = az;
    return out;
  }

  /** Cuerpo dominante (índice) de un punto con las posiciones R dadas. */
  _dominanteEn(x, R) {
    let actual = this.raiz;
    const tmp = [0, 0, 0];
    for (let guard = 0; guard < 8; guard++) {
      let sig = null;
      if (actual._componentes) {
        let bestF = 0;
        for (const id of actual._componentes) {
          const c = this.porId.get(id);
          const d2 = Math.max(1e-30, dot(sub(x, get3(R, c.indice, tmp), tmp), tmp));
          if (Math.sqrt(d2) < c.soi) { const f = c._masaSis / d2; if (f > bestF) { bestF = f; sig = c; } }
        }
      }
      if (!sig) for (const s of actual._satMasivos || []) {
        if (s.destruido) continue;
        if (norm(sub(x, get3(R, s.indice, tmp), tmp)) < s.soi) { sig = s; break; }
      }
      if (!sig) return actual.indice;
      actual = sig;
    }
    return actual.indice;
  }

  /**
   * Predice la trayectoria de la nave (o de cualquier partícula { r, v, t0, maniobras }).
   * Integra con Dormand-Prince 5(4) adaptativo en el campo de todos los cuerpos con masa.
   */
  predict(nave = this.nave, horizonte = 365, opts = {}) {
    if (this.modo === 'n-cuerpos' && this._efemeridesSucias) this._rectificar();
    const tIni = opts.t0 ?? nave.t0 ?? this.t;
    let r = copy3(opts.r ?? nave.r), v = copy3(opts.v ?? nave.v);
    let t = tIni;
    if (nave === this.nave && opts.r == null && tIni !== this.t) {
      if (nave._rail) this._estadoRail(nave._rail, tIni, r, v);
    }
    const tFin = tIni + Math.max(1e-6, horizonte);
    const maniobras = (opts.maniobras ?? nave.maniobras ?? []).filter((m) => m.t >= tIni - 1e-12 && m.t <= tFin).slice().sort((a, b) => a.t - b.t);
    const maxPasos = opts.maxPasos ?? 200000;
    const rtol = opts.tolerancia ?? 1e-10;
    const objetivo = opts.objetivo ? this.porId.get(opts.objetivo) : null;
    const detenerEn = opts.detenerEn ?? null; // función (t, r, v, dom) → true para parar

    const T = [], P = [], Vv = [], RL = [], VL = [], D = [];
    const eventos = [];
    const R0 = this._posMasivasEn(t);
    let dom = this._dominanteEn(r, R0);
    const guardar = () => {
      const Rn = this._posMasivasEn(t), Vn = this._pmV;
      T.push(t); P.push(r[0], r[1], r[2]); Vv.push(v[0], v[1], v[2]);
      RL.push(r[0] - Rn[3 * dom], r[1] - Rn[3 * dom + 1], r[2] - Rn[3 * dom + 2]);
      VL.push(v[0] - Vn[3 * dom], v[1] - Vn[3 * dom + 1], v[2] - Vn[3 * dom + 2]);
      D.push(dom);
    };
    guardar();

    // paso inicial: fracción del periodo local
    const relDom = () => { const Rn = this._posMasivasEn(t); return [r[0] - Rn[3 * dom], r[1] - Rn[3 * dom + 1], r[2] - Rn[3 * dom + 2]]; };
    const muDom = () => { const c = this.cuerpos[dom]; return G * (c.tipo === 'baricentro' ? this._masaNucleo(c) : Math.max(c.masa, 1e-20)); };
    let h = (() => { const d = norm(relDom()); return Math.min(0.02 * Math.sqrt(d * d * d / muDom()), horizonte / 20); })();
    h = Math.max(h, 1e-8);

    const k = [0, 1, 2, 3, 4, 5, 6].map(() => new Float64Array(6));
    const y = new Float64Array(6), yt = new Float64Array(6), y5 = new Float64Array(6);
    const acc = [0, 0, 0], xt = [0, 0, 0];
    const f = (tt, yy, out) => {
      xt[0] = yy[0]; xt[1] = yy[1]; xt[2] = yy[2];
      this._acel(tt, xt, acc);
      out[0] = yy[3]; out[1] = yy[4]; out[2] = yy[5]; out[3] = acc[0]; out[4] = acc[1]; out[5] = acc[2];
    };
    y.set([r[0], r[1], r[2], v[0], v[1], v[2]]);
    f(t, y, k[0]);
    let iMan = 0, pasos = 0, prevRV = null, minObj = Infinity, tMinObj = t, terminado = false;
    while (t < tFin - 1e-12 && pasos < maxPasos && !terminado) {
      // Maniobra pendiente justo ahora
      while (iMan < maniobras.length && maniobras[iMan].t <= t + 1e-12) {
        const m = maniobras[iMan++];
        y[3] += m.dv[0]; y[4] += m.dv[1]; y[5] += m.dv[2];
        v = [y[3], y[4], y[5]];
        eventos.push({ tipo: 'maniobra', t, cuerpo: this.cuerpos[dom].id, dv: m.dv.slice(), dvKmS: norm(m.dv) * KMS_POR_UA_DIA, etiqueta: m.tipo || 'maniobra', r: r.slice() });
        f(t, y, k[0]);
        guardar(); prevRV = null;
      }
      const tLim = Math.min(tFin, iMan < maniobras.length ? maniobras[iMan].t : Infinity);
      if (t + h > tLim) h = tLim - t;
      if (h <= 1e-14) { t = tLim; continue; }
      // Etapas DP5
      for (let s = 1; s < 7; s++) {
        for (let q = 0; q < 6; q++) { let acc2 = y[q]; for (let j = 0; j < s; j++) acc2 += h * DP.a[s][j] * k[j][q]; yt[q] = acc2; }
        f(t + DP.c[s] * h, yt, k[s]);
      }
      for (let q = 0; q < 6; q++) { let s5 = y[q]; for (let j = 0; j < 7; j++) s5 += h * DP.b[j] * k[j][q]; y5[q] = s5; }
      let err = 0;
      for (let q = 0; q < 6; q++) {
        let e = 0; for (let j = 0; j < 7; j++) e += h * DP.e[j] * k[j][q];
        const sc = (q < 3 ? 1e-12 : 1e-12) + rtol * Math.max(Math.abs(y[q]), Math.abs(y5[q]));
        err = Math.max(err, Math.abs(e) / sc);
      }
      pasos++;
      if (err <= 1 || h < 1e-12) {
        t += h; y.set(y5); k[0].set(k[6]);
        r = [y[0], y[1], y[2]]; v = [y[3], y[4], y[5]];
        const Rn = this._posMasivasEn(t), Vn = this._pmV;
        // Impactos
        for (const i of this._masivosIdx()) {
          const c = this.cuerpos[i];
          const dx = r[0] - Rn[3 * i], dy = r[1] - Rn[3 * i + 1], dz = r[2] - Rn[3 * i + 2];
          if (dx * dx + dy * dy + dz * dz < c.radio * c.radio) {
            eventos.push({ tipo: 'impacto', t, cuerpo: c.id, distancia: Math.sqrt(dx * dx + dy * dy + dz * dz), velocidad: 0, r: r.slice() });
            terminado = true; break;
          }
        }
        // Cambio de esfera de influencia
        const nd = this._dominanteEn(r, Rn);
        if (nd !== dom) {
          eventos.push({ tipo: 'soi', t, cuerpo: this.cuerpos[nd].id, desde: this.cuerpos[dom].id, r: r.slice() });
          dom = nd; prevRV = null;
        }
        // Periapsis / apoapsis respecto al dominante
        const rl = [r[0] - Rn[3 * dom], r[1] - Rn[3 * dom + 1], r[2] - Rn[3 * dom + 2]];
        const vl = [v[0] - Vn[3 * dom], v[1] - Vn[3 * dom + 1], v[2] - Vn[3 * dom + 2]];
        const rv = dot(rl, vl);
        if (prevRV !== null && Math.sign(rv) !== Math.sign(prevRV.rv) && prevRV.rv !== 0) {
          const fr = prevRV.rv / (prevRV.rv - rv);
          const te = t - h + fr * h;
          const dist = prevRV.d + fr * (norm(rl) - prevRV.d);
          eventos.push({ tipo: rv > 0 ? 'periapsis' : 'apoapsis', t: te, cuerpo: this.cuerpos[dom].id, distancia: dist, velocidad: norm(vl), r: r.slice() });
        }
        prevRV = { rv, d: norm(rl) };
        if (objetivo) {
          const io = objetivo.indice;
          const d = Math.hypot(r[0] - Rn[3 * io], r[1] - Rn[3 * io + 1], r[2] - Rn[3 * io + 2]);
          if (d < minObj) { minObj = d; tMinObj = t; }
        }
        guardar();
        if (detenerEn && detenerEn(t, r, v, this.cuerpos[dom])) terminado = true;
      }
      const fac = err > 0 ? 0.9 * Math.pow(err, -0.2) : 5;
      h *= clamp(fac, 0.2, 5);
      // paso máximo: 1/40 del periodo local y nunca más que 1/30 del horizonte
      const Rn = this._posMasivasEn(t);
      const dl = Math.hypot(r[0] - Rn[3 * dom], r[1] - Rn[3 * dom + 1], r[2] - Rn[3 * dom + 2]);
      const hMax = Math.min(0.025 * TAU * Math.sqrt(dl * dl * dl / muDom()), horizonte / 30);
      if (h > hMax) h = hMax;
    }
    // Maniobras justo al final
    while (iMan < maniobras.length && maniobras[iMan].t <= t + 1e-9) {
      const m = maniobras[iMan++];
      y[3] += m.dv[0]; y[4] += m.dv[1]; y[5] += m.dv[2]; v = [y[3], y[4], y[5]];
      eventos.push({ tipo: 'maniobra', t, cuerpo: this.cuerpos[dom].id, dv: m.dv.slice(), dvKmS: norm(m.dv) * KMS_POR_UA_DIA, etiqueta: m.tipo || 'maniobra', r: r.slice() });
      guardar();
    }
    if (objetivo) eventos.push({ tipo: 'aproximacion', t: tMinObj, cuerpo: objetivo.id, distancia: minObj, velocidad: 0, r: null });
    eventos.sort((a, b) => a.t - b.t);
    const Rf = this._posMasivasEn(t), Vf = this._pmV;
    const domC = this.cuerpos[dom];
    const rRel = [r[0] - Rf[3 * dom], r[1] - Rf[3 * dom + 1], r[2] - Rf[3 * dom + 2]];
    const vRel = [v[0] - Vf[3 * dom], v[1] - Vf[3 * dom + 1], v[2] - Vf[3 * dom + 2]];
    const muF = G * (domC.tipo === 'baricentro' ? this._masaNucleo(domC) : Math.max(domC.masa, 1e-30));
    const orbFinal = elementosDeEstado(rRel, vRel, muF, t, {});
    return {
      t0: tIni, t1: t,
      puntos: Float64Array.from(P), velocidades: Float64Array.from(Vv), tiempos: Float64Array.from(T),
      relativos: Float64Array.from(RL), velRelativas: Float64Array.from(VL), dominantes: Int32Array.from(D),
      eventos, pasos,
      final: { t, r, v, dominante: domC.id, orbita: { ...orbFinal, ...aConvencionEscena(orbFinal) } },
    };
  }

  /* ---------------- Planificador de transferencias ---------------- */

  _masaCuerpo(c) { return c.tipo === 'baricentro' ? this._masaNucleo(c) : c.masa; }

  _ancestros(c) { const out = []; let x = c; while (x) { out.push(x); x = x.padre ? this.porId.get(x.padre) : null; } return out; }

  /**
   * Plan de viaje de la nave a un cuerpo: ventana de transferencia (Lambert, búsqueda tipo
   * «porkchop»), salida hiperbólica desde la órbita de aparcamiento, correcciones a mitad de
   * camino verificadas con la integración completa y frenado de captura en el periapsis.
   */
  planificar(destinoId, opts = {}) {
    const B = this.porId.get(destinoId);
    if (!B || B.tipo === 'nave' || B.virtual) return { error: 'Destino no válido.' };
    if (this.modo === 'n-cuerpos' && this._efemeridesSucias) this._rectificar();
    const nv = this.nave;
    const t0 = this.t;
    const A = this.porId.get(nv.dominante) || this.raiz;
    if (A === B && nv._rail && !nv._tray) return { error: `Ya estamos en órbita de ${B.nombre}.` };

    // Cuerpo central: ancestro común más cercano (núcleo)
    const ancA = this._ancestros(A), ancB = this._ancestros(B);
    let C = ancA.find((x) => ancB.includes(x) && x !== A && x !== B) || this.raiz;
    // Si B es antepasado de A (ir a la estrella o al planeta madre), el central es B
    const haciaAncestro = ancA.includes(B);
    if (haciaAncestro) C = B;
    const muC = G * this._masaCuerpo(C);
    const masaB = this._masaCuerpo(B);
    const muB = G * masaB;
    const masaA = this._masaCuerpo(A);
    const muA = G * masaA;

    // Estado de la nave en un instante futuro (en su raíl)
    const naveEn = (t, r, v) => { if (nv._rail && !nv._tray) this._estadoRail(nv._rail, t, r, v); else { this._interpolarOEstado(t, r, v); } };
    const posRel = (cuerpo, t, out, outV) => {
      const R = this._posMasivasEn(t), V = this._pmV;
      const pc = get3(R, C.indice), vc = get3(V, C.indice);
      if (cuerpo.masa === 0 || cuerpo.virtual) {
        // sin masa: no está en el buffer de masivos (cometa/troyano)
        const s = this.stateAt(t); get3(s.r, cuerpo.indice, out); if (outV) get3(s.v, cuerpo.indice, outV);
        sub(out, get3(s.r, C.indice), out); if (outV) sub(outV, get3(s.v, C.indice), outV);
        return out;
      }
      sub(get3(R, cuerpo.indice), pc, out); if (outV) sub(get3(V, cuerpo.indice), vc, outV);
      return out;
    };

    // Órbita de aparcamiento actual
    const rN = [0, 0, 0], vN = [0, 0, 0];
    naveEn(t0, rN, vN);
    const pA = this.pos(A), vA = this.vel(A);
    const rPark = norm(sub(rN, pA));
    const vPark = norm(sub(vN, vA));
    const aparcada = !!(nv._rail && !nv._tray && masaA > 0 && A !== C);
    const PPark = aparcada ? TAU * Math.sqrt(rPark ** 3 / muA) : 0;

    // Radio de captura en el destino
    const rCap = masaB > 0
      ? (B.tipo === 'estrella' || B.tipo === 'baricentro' ? Math.max(B.radio * 12, 0.08) : Math.min(B.radio * 1.3 + 250 / UA_KM, Math.max(B.soi * 0.25, B.radio * 1.05)))
      : 0;

    if (haciaAncestro) return this._planDescenso(A, B, C, rCap, opts);

    // Escala de tiempos: Hohmann entre las distancias al central
    const r1v = [0, 0, 0], r2v = [0, 0, 0];
    const origen = aparcada ? A : null;
    if (origen) posRel(origen, t0, r1v); else sub(rN, this.pos(C), r1v);
    posRel(B, t0, r2v);
    const r1 = norm(r1v), r2 = norm(r2v);
    const tH = Math.PI * Math.sqrt(((r1 + r2) / 2) ** 3 / muC);
    const n1 = Math.sqrt(muC / r1 ** 3), n2 = Math.sqrt(muC / r2 ** 3);
    const sinodico = Math.abs(n1 - n2) > 1e-12 ? TAU / Math.abs(n1 - n2) : 10 * tH;
    const ventana = opts.ventana ?? clamp(Math.min(sinodico, 4 * tH), 2 * tH * 0.05, 3650 * 3);
    const margen = aparcada ? Math.max(PPark * 1.5, 0.02) : 0.01;
    const normalRef = (() => { const el = B._orb ? this.elementos(B.id)._F : null; const W = [0, -1, 0]; if (el) { const P = [0, 0, 0], Q = [0, 0, 0]; baseOrbital(el.i, el.O, el.w, P, Q, W); } return W; })();

    const coste = (td, tof) => {
      const ra = [0, 0, 0], va = [0, 0, 0], rb = [0, 0, 0], vb = [0, 0, 0];
      if (origen) posRel(origen, td, ra, va);
      else { const rr = [0, 0, 0], vv = [0, 0, 0]; naveEn(td, rr, vv); const R = this._posMasivasEn(td), V = this._pmV; sub(rr, get3(R, C.indice), ra); sub(vv, get3(V, C.indice), va); }
      posRel(B, td + tof, rb, vb);
      const L = lambert(ra, rb, tof, muC, normalRef);
      if (!L) return null;
      const vinf1 = norm(sub(L.v1, va)), vinf2 = norm(sub(L.v2, vb));
      const dv1 = origen ? Math.sqrt(vinf1 * vinf1 + 2 * muA / rPark) - vPark : vinf1;
      const dv2 = masaB > 0 ? Math.sqrt(vinf2 * vinf2 + 2 * muB / rCap) - Math.sqrt(muB / rCap) : vinf2;
      return { dv: dv1 + dv2, dv1, dv2, L, ra, va, rb, vb };
    };

    // Búsqueda en rejilla (salida × duración) y refinado local
    const nS = opts.nSalidas ?? (origen ? 36 : 1), nD = opts.nDuraciones ?? 30;
    let mejor = null;
    const durMin = tH * 0.3, durMax = tH * 2.2;
    const porkchop = { salidas: [], duraciones: [], dv: new Float32Array(nS * nD) };
    for (let i = 0; i < nS; i++) {
      const td = t0 + margen + (nS > 1 ? (ventana * i) / (nS - 1) : 0);
      porkchop.salidas.push(td);
      for (let j = 0; j < nD; j++) {
        const tof = durMin * Math.pow(durMax / durMin, j / (nD - 1));
        if (i === 0) porkchop.duraciones.push(tof);
        const c = coste(td, tof);
        porkchop.dv[i * nD + j] = c ? c.dv * KMS_POR_UA_DIA : NaN;
        if (c && (!mejor || c.dv < mejor.dv)) mejor = { ...c, td, tof };
      }
    }
    if (!mejor) return { error: 'No encuentro ninguna trayectoria de transferencia.' };
    let pasoTd = nS > 1 ? ventana / (nS - 1) : 0, pasoTof = mejor.tof * 0.1;
    for (let it = 0; it < 40; it++) {
      let mejora = false;
      for (const [dtd, dtof] of [[pasoTd, 0], [-pasoTd, 0], [0, pasoTof], [0, -pasoTof]]) {
        const td = mejor.td + dtd, tof = mejor.tof + dtof;
        if (td < t0 + margen || tof < durMin * 0.5) continue;
        const c = coste(td, tof);
        if (c && c.dv < mejor.dv) { mejor = { ...c, td, tof }; mejora = true; }
      }
      if (!mejora) { pasoTd /= 2; pasoTof /= 2; if (pasoTof < 1e-4 && pasoTd < 1e-4) break; }
    }

    // Maniobras concretas
    const maniobras = [];
    let tSalida = mejor.td;
    if (origen) {
      // Salida hiperbólica: quemar en el punto de la órbita de aparcamiento que deja la asíntota bien orientada
      const vinf = sub(mejor.L.v1, mejor.va);
      const vinfN = norm(vinf);
      const rr = [0, 0, 0], vv = [0, 0, 0];
      naveEn(mejor.td, rr, vv);
      const pAt = this.stateAt(mejor.td);
      const rel = sub(rr, get3(pAt.r, A.indice)), relv = sub(vv, get3(pAt.v, A.indice));
      const hh = unit(cross(rel, relv));
      const eH = 1 + rPark * vinfN * vinfN / muA;
      const nuInf = Math.acos(-1 / eH);
      let s = sub(vinf, scale(hh, dot(vinf, hh))); s = unit(s);
      const hxs = cross(hh, s);
      const pHat = [Math.cos(nuInf) * s[0] - Math.sin(nuInf) * hxs[0], Math.cos(nuInf) * s[1] - Math.sin(nuInf) * hxs[1], Math.cos(nuInf) * s[2] - Math.sin(nuInf) * hxs[2]];
      // ángulo que le falta a la nave para llegar a pHat
      const ru = unit(rel);
      let ang = Math.atan2(dot(cross(ru, pHat), hh), dot(ru, pHat));
      if (ang < 0) ang += TAU;
      const nPark = TAU / PPark;
      tSalida = mejor.td + ang / nPark;
      if (tSalida - PPark > t0 + 1e-6 && ang / nPark > PPark / 2) tSalida -= PPark;
      const rb = [0, 0, 0], vb = [0, 0, 0];
      naveEn(tSalida, rb, vb);
      const sb = this.stateAt(tSalida);
      const relB = sub(rb, get3(sb.r, A.indice)), relVB = sub(vb, get3(sb.v, A.indice));
      const vp = Math.sqrt(vinfN * vinfN + 2 * muA / norm(relB));
      const dir = unit(cross(hh, unit(relB)));
      const vNueva = scale(dir, vp);
      maniobras.push({ t: tSalida, dv: sub(vNueva, relVB), tipo: 'salida' });
    } else {
      const rr = [0, 0, 0], vv = [0, 0, 0];
      naveEn(mejor.td, rr, vv);
      const R = this._posMasivasEn(mejor.td), V = this._pmV;
      const vc = get3(V, C.indice);
      maniobras.push({ t: mejor.td, dv: sub(add(mejor.L.v1, vc), vv), tipo: 'salida' });
    }
    const tLlegada = mejor.td + mejor.tof;

    // Punto de mira en el destino (plano B) para que el periapsis quede a rCap y la captura sea prógrada
    const apuntar = (vInfVec) => {
      if (!(masaB > 0)) return [0, 0, 0];
      const vi = norm(vInfVec);
      const bAim = rCap * Math.sqrt(1 + 2 * muB / (rCap * vi * vi));
      const elB = B._orb ? this.elementos(B.id)._F : null;
      const W = [0, -1, 0]; if (elB) { const P = [0, 0, 0], Q = [0, 0, 0]; baseOrbital(elB.i, elB.O, elB.w, P, Q, W); }
      const bh = unit(cross(unit(vInfVec), W));
      return scale(bh, bAim);
    };

    // Correcciones a mitad de camino (Lambert desde el estado integrado real)
    const base = { r: null, v: null };
    naveEn(t0, (base.r = [0, 0, 0]), (base.v = [0, 0, 0]));
    const predecir = (hasta, extra = {}) => this.predict(nv, hasta - t0, { t0, r: base.r, v: base.v, maniobras, objetivo: B.id, ...extra });
    let dvCorr = 0;
    const tSalidaSOI = (() => {
      // Tiempo aproximado para salir de la esfera de influencia del origen
      if (!origen) return tSalida;
      const vinf = norm(sub(mejor.L.v1, mejor.va));
      return tSalida + Math.min(mejor.tof * 0.25, (A.soi / Math.max(vinf, 1e-9)) * 1.5);
    })();
    const corregir = (tc) => {
      const pr = predecir(tc + 1e-9);
      const rc = pr.final.r, vcur = pr.final.v;
      const R = this._posMasivasEn(tc), V = this._pmV;
      const rcRel = sub(rc, get3(R, C.indice)), vcRel = sub(vcur, get3(V, C.indice));
      const rbA = [0, 0, 0], vbA = [0, 0, 0]; posRel(B, tLlegada, rbA, vbA);
      // primer tiro sin desplazamiento para conocer v∞ de llegada
      let L = lambert(rcRel, rbA, tLlegada - tc, muC, normalRef);
      if (!L) return false;
      const aim = apuntar(sub(L.v2, vbA));
      L = lambert(rcRel, add(rbA, aim), tLlegada - tc, muC, normalRef) || L;
      const dv = sub(L.v1, vcRel);
      maniobras.push({ t: tc, dv, tipo: 'correccion' });
      dvCorr += norm(dv);
      return true;
    };
    if (masaB > 0 || B.tipo === 'cometa' || B.tipo === 'troyano') {
      const tc1 = Math.min(tSalidaSOI, tSalida + (tLlegada - tSalida) * 0.4);
      corregir(tc1);
      const tc2 = tc1 + (tLlegada - tc1) * 0.65;
      corregir(tc2);
    }

    // Captura: frenar en el primer periapsis dentro de la esfera del destino
    let capturado = false;
    let pred = predecir(tLlegada + Math.max(mejor.tof * 0.3, 2));
    if (masaB > 0) {
      const peri = pred.eventos.find((e) => e.tipo === 'periapsis' && e.cuerpo === B.id && e.t > tSalida);
      if (peri) {
        const st = this._estadoPrediccion(pred, peri.t);
        const R = this._posMasivasEn(peri.t), V = this._pmV;
        const rl = sub(st.r, get3(R, B.indice)), vl = sub(st.v, get3(V, B.indice));
        const vcirc = Math.sqrt(muB / norm(rl));
        const dir = unit(sub(vl, scale(rl, dot(vl, rl) / dot(rl, rl))));
        const dv = sub(scale(dir, vcirc), vl);
        maniobras.push({ t: peri.t, dv, tipo: 'captura' });
        capturado = true;
        const Pcap = TAU * Math.sqrt(norm(rl) ** 3 / muB);
        pred = predecir(peri.t + Math.max(Pcap * 1.05, 1e-3));
      }
    } else {
      // Encuentro con un cuerpo sin masa: igualar velocidades en la máxima aproximación
      const ap = pred.eventos.find((e) => e.tipo === 'aproximacion');
      if (ap) {
        const st = this._estadoPrediccion(pred, ap.t);
        const s = this.stateAt(ap.t);
        const dv = sub(get3(s.v, B.indice), st.v);
        maniobras.push({ t: ap.t, dv, tipo: 'encuentro' });
        capturado = true;
        pred = predecir(ap.t + 0.05);
      }
    }
    pred.capturado = capturado;
    const dvs = maniobras.map((m) => norm(m.dv) * KMS_POR_UA_DIA);
    const dvTotal = dvs.reduce((a, b) => a + b, 0);
    const dvSalida = dvs[0] ?? 0, dvLlegada = capturado ? dvs[dvs.length - 1] : 0;
    const llegada = capturado ? maniobras[maniobras.length - 1].t : tLlegada;
    const plan = {
      destino: B.id, tipo: 'lambert', salida: tSalida, llegada, duracion: llegada - tSalida,
      dvSalida: maniobras[0].dv, dvLlegada: capturado ? maniobras[maniobras.length - 1].dv : [0, 0, 0],
      dvTotalKmS: dvTotal, dvCorreccionKmS: dvCorr * KMS_POR_UA_DIA, maniobras, prediccion: pred, capturado, porkchop,
      orbitaFinalKm: capturado && masaB > 0 ? (rCap - B.radio) * UA_KM : null,
      resumen: '',
    };
    plan.resumen = this._resumenPlan(plan, A, B, dvSalida, dvLlegada);
    return plan;
  }

  _interpolarOEstado(t, r, v) {
    const nv = this.nave;
    if (nv._tray && t >= nv._tray.t0 && t <= nv._tray.t1) return this._interpolarTray(nv._tray, t, r, v);
    copy3(nv.r, r); copy3(nv.v, v);
  }

  _estadoPrediccion(pred, t) {
    const tr = { ...pred };
    const r = [0, 0, 0], v = [0, 0, 0];
    // interpolación en coordenadas absolutas (la de la trayectoria con dominantes iguales necesita la posición actual)
    const k = this._idxTray(tr, t);
    const T = tr.tiempos, h = T[k + 1] - T[k], s = h > 0 ? clamp((t - T[k]) / h, 0, 1) : 0;
    const P = tr.puntos, V = tr.velocidades;
    for (let q = 0; q < 3; q++) {
      const p0 = P[3 * k + q], p1 = P[3 * k + 3 + q], m0 = V[3 * k + q] * h, m1 = V[3 * k + 3 + q] * h;
      r[q] = (2 * s ** 3 - 3 * s * s + 1) * p0 + (s ** 3 - 2 * s * s + s) * m0 + (-2 * s ** 3 + 3 * s * s) * p1 + (s ** 3 - s * s) * m1;
      v[q] = h > 0 ? ((6 * s * s - 6 * s) * p0 + (3 * s * s - 4 * s + 1) * m0 + (-6 * s * s + 6 * s) * p1 + (3 * s * s - 2 * s) * m1) / h : V[3 * k + q];
    }
    return { r, v };
  }

  /** Bajar a la estrella o al planeta madre: transferencia tipo Hohmann a una órbita circular. */
  _planDescenso(A, B, C, rCap, opts) {
    const nv = this.nave, t0 = this.t;
    const muB = G * this._masaCuerpo(B);
    const r = [0, 0, 0], v = [0, 0, 0];
    this._interpolarOEstado(t0, r, v);
    const pB = this.pos(B), vB = this.vel(B);
    const rel = sub(r, pB), relv = sub(v, vB);
    const r1 = norm(rel);
    const tof = Math.PI * Math.sqrt(((r1 + rCap) / 2) ** 3 / muB);
    const tSal = t0 + 0.01;
    const sAt = this.stateAt(tSal);
    const rr = [0, 0, 0], vv = [0, 0, 0];
    if (nv._rail) this._estadoRail(nv._rail, tSal, rr, vv); else { copy3(r, rr); copy3(v, vv); }
    const relS = sub(rr, get3(sAt.r, B.indice)), relVS = sub(vv, get3(sAt.v, B.indice));
    const hh = unit(cross(rel, relv));
    const destino = scale(unit(relS), -rCap);
    const sLl = this.stateAt(tSal + tof);
    void sLl;
    const L = lambert(relS, destino, tof, muB, hh);
    if (!L) return { error: 'No encuentro trayectoria de descenso.' };
    const maniobras = [{ t: tSal, dv: sub(L.v1, relVS), tipo: 'salida' }];
    const vc = Math.sqrt(muB / rCap);
    const dir = unit(cross(hh, unit(destino)));
    maniobras.push({ t: tSal + tof, dv: sub(scale(dir, vc), L.v2), tipo: 'captura' });
    const pred = this.predict(nv, tof + TAU * Math.sqrt(rCap ** 3 / muB) * 1.05 + 0.02, { t0, r, v, maniobras });
    pred.capturado = true;
    const dvs = maniobras.map((m) => norm(m.dv) * KMS_POR_UA_DIA);
    const plan = {
      destino: B.id, tipo: 'hohmann', salida: tSal, llegada: tSal + tof, duracion: tof, dvSalida: maniobras[0].dv, dvLlegada: maniobras[1].dv,
      dvTotalKmS: dvs[0] + dvs[1], dvCorreccionKmS: 0, maniobras, prediccion: pred, capturado: true, porkchop: null,
      orbitaFinalKm: (rCap - B.radio) * UA_KM, resumen: '',
    };
    plan.resumen = this._resumenPlan(plan, A, B, dvs[0], dvs[1]);
    void opts; void C;
    return plan;
  }

  _resumenPlan(plan, A, B, dvSalida, dvLlegada) {
    const f = (x, d = 1) => x.toLocaleString('es-ES', { maximumFractionDigits: d, minimumFractionDigits: d });
    const dur = (d) => (d < 2 / 24 ? `${f(d * 1440, 0)} min` : d < 2 ? `${f(d * 24, 1)} h` : d < 730 ? `${f(d, d < 20 ? 1 : 0)} días` : `${f(d / 365.25, 1)} años`);
    const espera = plan.salida - this.t;
    const partes = [];
    partes.push(`Salida desde ${A.nombre} ${espera < 0.02 ? 'ahora mismo' : `dentro de ${dur(espera)}`}`);
    partes.push(`viaje de ${dur(plan.duracion)}`);
    partes.push(`llegada a ${B.nombre} el día ${f(plan.llegada, 1)}`);
    let txt = partes.join(', ') + '.';
    txt += ` Δv total ${f(plan.dvTotalKmS, 2)} km/s (salida ${f(dvSalida, 2)}`;
    if (plan.dvCorreccionKmS > 0.0005) txt += ` · correcciones ${f(plan.dvCorreccionKmS, 3)}`;
    if (plan.capturado && dvLlegada) txt += ` · ${B.masa > 0 ? 'captura' : 'encuentro'} ${f(dvLlegada, 2)}`;
    txt += ' km/s).';
    if (plan.orbitaFinalKm != null) txt += ` Órbita final a ${f(plan.orbitaFinalKm, 0)} km sobre ${B.nombre}.`;
    if (!plan.capturado) txt += ' Ojo: la trayectoria no queda capturada; sería un sobrevuelo.';
    const flyby = plan.prediccion.eventos.filter((e) => e.tipo === 'periapsis' && e.cuerpo !== B.id && e.cuerpo !== A.id && this.porId.get(e.cuerpo)?.tipo !== 'estrella');
    if (flyby.length) txt += ` De camino pasamos cerca de ${[...new Set(flyby.map((e) => this.porId.get(e.cuerpo).nombre))].join(', ')}.`;
    return txt;
  }

  /** Ejecuta un plan: la nave seguirá su trayectoria predicha. */
  ejecutar(plan) {
    if (!plan || plan.error || !plan.prediccion) return false;
    const nv = this.nave;
    nv._railPrevio = nv._rail;
    nv.plan = plan; nv.maniobras = plan.maniobras.slice();
    const pr = plan.prediccion;
    nv._tray = { ...pr, t0: pr.t0, t1: pr.t1, capturado: plan.capturado };
    nv.estadoViaje = this.t < plan.salida ? 'esperando' : 'en-ruta';
    nv._tPrev = this.t;
    this._emit('rumbo', { destino: plan.destino, plan });
    return true;
  }

  cancelarPlan() {
    const nv = this.nave;
    if (!nv.plan) return;
    if (nv._tray && this.t > nv.plan.salida) {
      // En pleno vuelo: seguir a la deriva con el estado actual (nueva predicción balística)
      const pr = this.predict(nv, 3650, { t0: this.t, r: nv.r, v: nv.v, maniobras: [] });
      nv._tray = { ...pr, capturado: false };
      nv.plan = null; nv.maniobras = [];
      nv.estadoViaje = 'a-la-deriva';
    } else {
      nv._tray = null; nv.plan = null; nv.maniobras = []; if (nv._railPrevio) nv._rail = nv._railPrevio; nv.estadoViaje = 'aparcada';
      this._naveDesdeRail();
    }
  }

  /** Órbita osculadora actual de la nave respecto a su dominante (relativa, UA). */
  orbitaNave(n = 256, out) {
    out = out || new Float64Array(3 * n);
    const nv = this.nave, c = this.porId.get(nv.dominante);
    const masa = c ? this._masaCuerpo(c) : 0;
    if (!c || !(masa > 0)) return out.fill(0);
    const rel = sub(nv.r, this.pos(c)), relv = sub(nv.v, this.vel(c));
    const el = elementosDeEstado(rel, relv, G * masa, this.t, {});
    const P = [0, 0, 0], Q = [0, 0, 0];
    baseOrbital(el.i, el.O, el.w, P, Q);
    if (el.e < 1) {
      const a = el.a, b = a * Math.sqrt(1 - el.e * el.e);
      for (let k = 0; k < n; k++) { const E = (TAU * k) / (n - 1); const x = a * (Math.cos(E) - el.e), y = b * Math.sin(E); for (let q = 0; q < 3; q++) out[3 * k + q] = x * P[q] + y * Q[q]; }
    } else {
      const a = Math.abs(el.a), qq = Math.sqrt(el.e * el.e - 1);
      const Hmax = Math.acosh(clamp((Math.max(norm(rel) * 3, c.soi || norm(rel) * 3) / a + 1) / el.e, 1, 1e12));
      for (let k = 0; k < n; k++) { const H = -Hmax + (2 * Hmax * k) / (n - 1); const x = a * (el.e - Math.cosh(H)), y = a * qq * Math.sinh(H); for (let q = 0; q < 3; q++) out[3 * k + q] = x * P[q] + y * Q[q]; }
    }
    return out;
  }

  /* ================================================================ */
  /*  Fenómenos: eclipses, sombras, iluminación, Lagrange, mareas       */
  /* ================================================================ */

  _candidatosEclipse() {
    if (this._cands) return this._cands;
    const out = [];
    const estrellas = this.cuerpos.filter((c) => c.tipo === 'estrella' && c.luminosidad > 0 && !c.destruido);
    const planetas = this.cuerpos.filter((c) => c.tipo === 'planeta' && !c.destruido);
    for (const S of estrellas) {
      for (const p of planetas) {
        const lunas = p.hijos.map((id) => this.porId.get(id)).filter((m) => m.tipo === 'luna' && !m.destruido);
        for (const m of lunas) {
          out.push({ tipo: 'lunar', estrella: S.id, ocultador: p.id, receptor: m.id });
          out.push({ tipo: 'solar', estrella: S.id, ocultador: m.id, receptor: p.id });
        }
        // Lunas que tapan a otras lunas (sombra de una luna sobre otra) solo si están muy juntas: se omiten
      }
    }
    // Binarias eclipsantes vistas desde cada planeta
    for (const par of this.cuerpos.filter((c) => c._componentes)) {
      const [a, b] = par._componentes.map((id) => this.porId.get(id));
      if (a.tipo !== 'estrella' || b.tipo !== 'estrella') continue;
      for (const p of planetas) {
        if (b.luminosidad > 0) out.push({ tipo: 'estelar', estrella: b.id, ocultador: a.id, receptor: p.id });
        if (a.luminosidad > 0) out.push({ tipo: 'estelar', estrella: a.id, ocultador: b.id, receptor: p.id });
      }
    }
    // Tránsitos de lunas por delante del planeta vistos desde la estrella: no hacen falta (son los eclipses solares)
    this._cands = out;
    return out;
  }

  _puntoSuperficieHaciaEje(Sx, Ox, P, Rp, out) {
    // Punto de la esfera del receptor más cercano al eje sombra (estrella -> ocultador)
    const ax = unit(sub(Ox, Sx));
    const d = sub(P, Ox);
    const x = dot(d, ax);
    const perp = sub(d, scale(ax, x));
    const pn = norm(perp);
    if (pn > Rp) return sub(P, scale(perp, Rp / pn), out);
    // el eje atraviesa el receptor: el punto de la cara iluminada sobre el eje
    const back = Math.sqrt(Math.max(0, Rp * Rp - pn * pn));
    return add(add(Ox, scale(ax, x - back)), [0, 0, 0], out);
  }

  _evalEclipse(cand, posFn, t) {
    const S = this.porId.get(cand.estrella), O = this.porId.get(cand.ocultador), Rc = this.porId.get(cand.receptor);
    const ps = posFn(S, t, [0, 0, 0]), po = posFn(O, t, [0, 0, 0]), pr = posFn(Rc, t, [0, 0, 0]);
    let obs = pr;
    if (cand.tipo === 'solar') obs = this._puntoSuperficieHaciaEje(ps, po, pr, Rc.radio, [0, 0, 0]);
    const q = FEN.eclipseDesde(obs, ps, S.radio, po, O.radio, FEN.OSCURECIMIENTO_LIMBO ?? 0.6);
    return q;
  }

  /** Eclipses en curso (en t o en el instante actual). */
  eclipses(t) {
    const actual = t === undefined || t === this.t;
    const tt = actual ? this.t : t;
    let posFn;
    if (actual) { const R = this.estado.r; posFn = (c, _t, out) => get3(R, c.indice, out); }
    else { const s = this.stateAt(tt); posFn = (c, _t, out) => get3(s.r, c.indice, out); }
    const res = [];
    for (const cand of this._candidatosEclipse()) {
      const q = this._evalEclipse(cand, posFn, tt);
      if (q && q.clase !== 'ninguno' && q.fraccion > 1e-6) {
        res.push({ tipo: cand.tipo, clase: q.clase, estrella: cand.estrella, ocultador: cand.ocultador, receptor: cand.receptor, fraccion: q.fraccion, magnitud: q.magnitud, rs: q.rs, ro: q.ro, sep: q.sep });
      }
    }
    // La nave a la sombra de su cuerpo dominante (o de sus lunas)
    const nv = this.nave;
    const dom = this.porId.get(nv.dominante);
    if (dom && actual && dom.tipo !== 'estrella' && dom.tipo !== 'baricentro') {
      const posR = this.estado.r;
      const ocultadores = [dom, ...dom.hijos.map((id) => this.porId.get(id)).filter((x) => x.tipo === 'luna')];
      if (dom.padre && this.porId.get(dom.padre).tipo === 'planeta') ocultadores.push(this.porId.get(dom.padre));
      for (const S of this.cuerpos.filter((c) => c.tipo === 'estrella' && c.luminosidad > 0)) {
        for (const O of ocultadores) {
          const q = FEN.eclipseDesde(nv.r, get3(posR, S.indice), S.radio, get3(posR, O.indice), O.radio, FEN.OSCURECIMIENTO_LIMBO ?? 0.6);
          if (q && q.clase !== 'ninguno' && q.fraccion > 1e-6) res.push({ tipo: 'nave', clase: q.clase, estrella: S.id, ocultador: O.id, receptor: 'nave', fraccion: q.fraccion, magnitud: q.magnitud, rs: q.rs, ro: q.ro, sep: q.sep });
        }
      }
    }
    return res;
  }

  _detectarEclipses() {
    if (!this._oyentes.get('eclipse')?.size) return;
    const ahora = new Map();
    for (const e of this.eclipses()) ahora.set(`${e.estrella}|${e.ocultador}|${e.receptor}`, e);
    for (const [k, e] of ahora) if (!this._eclipsesPrevios.has(k)) this._emit('eclipse', { fase: 'inicio', eclipse: e });
    for (const [k, e] of this._eclipsesPrevios) if (!ahora.has(k)) this._emit('eclipse', { fase: 'fin', eclipse: e });
    this._eclipsesPrevios = ahora;
  }

  /** Próximos eclipses (búsqueda temporal con efemérides analíticas). */
  proximosEclipses({ desde, hasta, max = 8, receptor, cuerpo } = {}) {
    if (this.modo === 'n-cuerpos' && this._efemeridesSucias) this._rectificar();
    const t0 = desde ?? this.t;
    const tMax = hasta ?? t0 + 3 * 365.25;
    let cands = this._candidatosEclipse();
    if (receptor) cands = cands.filter((c) => c.receptor === receptor);
    if (cuerpo) cands = cands.filter((c) => c.receptor === cuerpo || c.ocultador === cuerpo);
    if (!cands.length) return [];
    const conPaso = cands.map((c) => {
      const O = this.porId.get(c.ocultador), Rc = this.porId.get(c.receptor);
      let P;
      if (c.tipo === 'estelar') { const par = this.porId.get(O.padre); P = par._orb ? par._orb.periodo : 1; }
      else { const luna = O.tipo === 'luna' ? O : Rc; P = luna._orb.periodo; const pl = this.porId.get(luna.padre); if (pl._orb) P = 1 / Math.abs(1 / P - 1 / pl._orb.periodo); }
      const S = this.porId.get(c.estrella);
      return { ...c, Rs: S.radio, Ro: O.radio, Rr: Rc.radio, paso: Math.max(P / 48, 1e-3) };
    });
    const posicion = (id, t, out) => this._posRapida(id, t, out);
    let res = [];
    let W = Math.min(tMax - t0, 30);
    for (;;) {
      try {
        res = FEN.buscarEclipses({ posicion, candidatos: conPaso, desde: t0, hasta: t0 + W, maxEventos: max * 3, u: FEN.OSCURECIMIENTO_LIMBO ?? 0.6 });
      } catch (e) { console.warn('orbitas: búsqueda de eclipses', e); res = []; }
      if (res.length >= max || t0 + W >= tMax) break;
      W = Math.min(W * 3, tMax - t0);
    }
    return res.sort((a, b) => a.inicio - b.inicio).slice(0, max).map((e) => ({ ...e, fraccion: e.fraccionMax, magnitud: e.magnitudMax }));
  }

  /** Conos de sombra de planetas y lunas (para dibujarlos). */
  sombras(t) {
    const R = t === undefined || t === this.t ? this.estado.r : this.stateAt(t).r;
    const out = [];
    for (const O of this.cuerpos) {
      if ((O.tipo !== 'planeta' && O.tipo !== 'luna') || O.destruido) continue;
      // estrella que más ilumina a este cuerpo
      let mejor = null, flujo = 0;
      for (const S of this.cuerpos) {
        if (S.tipo !== 'estrella' || !(S.luminosidad > 0)) continue;
        const d2 = dot(sub(get3(R, O.indice), get3(R, S.indice)), sub(get3(R, O.indice), get3(R, S.indice)));
        const fl = S.luminosidad / d2; if (fl > flujo) { flujo = fl; mejor = S; }
      }
      if (!mejor) continue;
      const c = FEN.conoSombra(get3(R, mejor.indice), mejor.radio, get3(R, O.indice), O.radio);
      out.push({ estrella: mejor.id, ocultador: O.id, ...c });
    }
    return out;
  }

  /** Luz recibida por un cuerpo de cada estrella (fracción visible del disco y flujo). */
  iluminacion(id, t) {
    const c = this.porId.get(id);
    if (!c && id !== 'nave') return [];
    const R = t === undefined || t === this.t ? this.estado.r : this.stateAt(t).r;
    const p = id === 'nave' ? this.nave.r : get3(R, c.indice);
    const ocultadores = [];
    const cuerpoRef = id === 'nave' ? this.porId.get(this.nave.dominante) : c;
    if (cuerpoRef) {
      const padre = cuerpoRef.padre ? this.porId.get(cuerpoRef.padre) : null;
      if (padre && (padre.tipo === 'planeta' || padre.tipo === 'luna')) ocultadores.push(padre);
      for (const h of cuerpoRef.hijos) { const x = this.porId.get(h); if (x.tipo === 'luna') ocultadores.push(x); }
      if (padre) for (const h of padre.hijos) { const x = this.porId.get(h); if (x !== cuerpoRef && x.tipo === 'luna') ocultadores.push(x); }
      if (id === 'nave' && cuerpoRef.tipo !== 'estrella' && cuerpoRef.tipo !== 'baricentro') ocultadores.push(cuerpoRef);
    }
    const res = [];
    for (const S of this.cuerpos) {
      if (S.tipo !== 'estrella' || S.destruido) continue;
      const ps = get3(R, S.indice);
      let tapado = 0;
      for (const O of ocultadores) {
        const q = FEN.eclipseDesde(p, ps, S.radio, get3(R, O.indice), O.radio, FEN.OSCURECIMIENTO_LIMBO ?? 0.6);
        if (q && q.fraccion > 0) tapado += q.fraccion;
      }
      // Otras estrellas del sistema pueden tapar a esta (binarias eclipsantes)
      for (const S2 of this.cuerpos) {
        if (S2 === S || S2.tipo !== 'estrella') continue;
        const q = FEN.eclipseDesde(p, ps, S.radio, get3(R, S2.indice), S2.radio, FEN.OSCURECIMIENTO_LIMBO ?? 0.6);
        if (q && q.fraccion > 0) tapado += q.fraccion;
      }
      const d = norm(sub(p, ps)) * UA_KM * 1000;
      const fr = clamp(1 - tapado, 0, 1);
      res.push({ estrella: S.id, fraccion: fr, flujoWm2: (S.luminosidad * CONST.L_SOL_W) / (4 * Math.PI * d * d) * fr });
    }
    return res;
  }

  /** Puntos de Lagrange L1..L5 del par (primario, secundario), baricéntricos. */
  lagrange(primarioId, secundarioId, t) {
    const P = this.porId.get(primarioId), S = this.porId.get(secundarioId);
    if (!P || !S) return null;
    const usar = t === undefined || t === this.t;
    const st = usar ? this.estado : this.stateAt(t);
    const mP = P.tipo === 'baricentro' ? this._masaNucleo(P) : P.masa;
    const mS = S._masaSis || S.masa;
    if (!(mP > 0) || !(mS > 0)) return null;
    return FEN.puntosLagrange(mP, get3(st.r, P.indice), get3(st.v, P.indice), mS, get3(st.r, S.indice), get3(st.v, S.indice));
  }

  /** Pares (primario, secundario) con puntos de Lagrange interesantes. */
  paresLagrange() {
    const out = [];
    for (const c of this.cuerpos) {
      if (c.destruido) continue;
      if (c._componentes) {
        const [a, b] = c._componentes; out.push({ primario: a, secundario: b }); continue;
      }
      if (c.tipo === 'planeta' && c.masa > 0) out.push({ primario: c.padre, secundario: c.id });
      if (c.tipo === 'planeta') {
        const lunas = c.hijos.map((id) => this.porId.get(id)).filter((m) => m.tipo === 'luna' && !m.destruido).sort((x, y) => y.masa - x.masa);
        if (lunas[0]) out.push({ primario: c.id, secundario: lunas[0].id });
      }
    }
    return out;
  }

  /** Datos de marea de un cuerpo: quién le levanta mareas, cuánto y si está acoplado. */
  mareas(id) {
    const c = this.porId.get(id);
    if (!c || c.virtual) return null;
    const params = (x) => {
      const tipo = x.tipo === 'estrella' ? 'estrella' : esGaseosoTipo(x.subtipo) ? 'gaseoso' : (x.subtipo === 'helado' || x.subtipo === 'tundra') ? 'helado' : 'rocoso';
      return (FEN.PARAMS_MAREA && FEN.PARAMS_MAREA[tipo]) || { k2: 0.3, Q: 100 };
    };
    const densidad = (x) => {
      if (x.tipo === 'luna') return x.datos?.densidad ?? 2.5;
      const Rcm = x.radioKm * 1e5; const mg = x.masa * 1.98847e33;
      return mg / ((4 / 3) * Math.PI * Rcm ** 3);
    };
    const fuentes = [];
    const R = this.estado.r;
    const pc = get3(R, c.indice);
    const candidatos = [];
    if (c.padre) {
      const p = this.porId.get(c.padre);
      if (p._componentes && p._componentes.includes(c.id)) candidatos.push(this.porId.get(p._componentes.find((x) => x !== c.id)));
      else candidatos.push(p);
    }
    for (const h of c.hijos) { const x = this.porId.get(h); if (x.masa > 0 && !x.destruido && !(c._componentes && c._componentes.includes(h))) candidatos.push(x); }
    for (const P of candidatos) {
      const mP = P.tipo === 'baricentro' ? this._masaNucleo(P) : P._masaSis || P.masa;
      const d = norm(sub(get3(R, P.indice), pc));
      const esHijo = P.padre === c.id;
      const orb = esHijo ? P._orb : c._orb;
      const Porb = orb && orb.e < 1 ? orb.periodo : null;
      const pm = params(c);
      try {
        const m = FEN.mareas({
          mPerturbador: mP, mCuerpo: c.masa, radioKm: c.radioKm, distanciaUA: d, e: orb ? orb.e : 0, periodoOrbitalDias: Porb,
          periodoRotacionDias: c.acoplado && !esHijo ? Porb : c.periodoRotacion, k2: pm.k2, Q: pm.Q, densidad: densidad(c),
        });
        fuentes.push({ perturbador: P.id, nombre: P.nombre, ...m });
      } catch (e) { /* sin datos */ }
    }
    const datos = c.datos || {};
    return {
      cuerpo: c.id, acoplado: c.acoplado, hillUA: c.hill, soiUA: c.soi,
      rocheKm: c.tipo === 'luna' ? datos.rocheKm ?? null : (c.tipo === 'planeta' ? 2.44 * c.radioKm * Math.cbrt(densidad(c) / 2.5) : null),
      inestable: !!datos.inestable,
      fuentes,
    };
  }

  /* ================================================================ */
  /*  Enganche para la escena de sistemas-estelares                     */
  /* ================================================================ */

  /**
   * Efemérides para buildSystem(spec, { efemerides, reloj }) del hilo de sistemas estelares:
   * posicion(id, tDias, out) devuelve la posición relativa al padre ya en unidades de escena.
   */
  efemeridesEscena() {
    const sim = this;
    return {
      posicion(id, tDias, out) {
        const c = sim.porId.get(id);
        if (!c || !c._orb || c.destruido) return false;
        const o = c.datos?.orbita;
        if (!o) return false;
        if (c.tipo === 'baricentro') {
          if (o.periodoVisualDias && Math.abs(o.periodoVisualDias - o.periodoDias) > 1e-9) return false;
          const r = [0, 0, 0];
          sim._relativoActual(c, tDias, r);
          const s = (o.aEscena || 1) / (o.aUA || sim._orbAUA(c) || 1);
          out.x = r[0] * s; out.y = r[1] * s; out.z = r[2] * s;
          return true;
        }
        if (c.tipo !== 'planeta' && c.tipo !== 'cometa') return false;
        const el = sim._elementosActuales(c, tDias);
        const esc = aConvencionEscena(el);
        const a = o.aEscena, e = o.eEscena != null ? o.eEscena : el.e;
        if (!(a > 0)) return false;
        const M = el.M0 + el.n * (tDias - el.epoca);
        posicionVisual(a, Math.min(e, 0.97), M, esc.inclinacion, esc.nodo, esc.argPeri, out);
        return true;
      },
      iluminacion(id) { try { return sim.iluminacion(id); } catch (e) { return []; } },
      reloj() { return sim.t; },
    };
  }

  _orbAUA(c) { return c._orb ? Math.abs(c._orb.a) : 0; }

  _relativoActual(c, t, r) {
    if (this.modo === 'n-cuerpos' && Math.abs(t - this.t) < 1e-9) {
      const el = this.elementos(c.id)._F; estadoDeElementos(el, el.mu, t, r, null); return r;
    }
    this._relativo(c, t, r, null, {});
    return r;
  }

  _elementosActuales(c, t) {
    if (this.modo === 'n-cuerpos') return this.elementos(c.id)._F;
    const el = this._elementosEn(c, t, {});
    return el;
  }

  /* ---------------- Eventos ---------------- */

  on(ev, fn) {
    const set = this._oyentes.get(ev) || new Set(); set.add(fn); this._oyentes.set(ev, set);
    return () => set.delete(fn);
  }
  _emit(ev, d) { const set = this._oyentes.get(ev); if (set) for (const fn of [...set]) { try { fn(d); } catch (e) { console.error(e); } } }

  dispose() { this._oyentes.clear(); this._hermite = null; }
}

export { Sistema };

/* ================================================================== */
/*  Posición visual (idéntica a keplerPosition de sistemas-estelares)   */
/* ================================================================== */

function posicionVisual(a, e, M, inclinacion, nodo, argPeri, out) {
  let E = M + e * Math.sin(M);
  for (let i = 0; i < 6; i++) E -= (E - e * Math.sin(E) - M) / (1 - e * Math.cos(E));
  const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const cw = Math.cos(argPeri), sw = Math.sin(argPeri);
  let px = x * cw - y * sw, pz = x * sw + y * cw, py = 0;
  const ci = Math.cos(inclinacion), si = Math.sin(inclinacion);
  const pz2 = pz * ci - py * si; py = pz * si + py * ci; pz = pz2;
  const cn = Math.cos(nodo), sn = Math.sin(nodo);
  out.x = px * cn - pz * sn; out.z = px * sn + pz * cn; out.y = py;
  return out;
}

/* ================================================================== */
/*  Mapa de visualización (física -> pantalla)                          */
/* ================================================================== */
// 'comprimido': compresión radial y monótona por niveles, la misma que usa la escena de
//   sistemas-estelares (raíz cuadrada interpolada entre las órbitas de los planetas), así el
//   planetario es una maqueta fiel de esa escena. Las lunas se colocan en radios del planeta.
// 'real': escala lineal (todo a su tamaño de verdad; los cuerpos son puntos).

export function crearMapa(sim, opts = {}) { return new Mapa(sim, opts); }

const K_ESCENA = 11;

class Mapa {
  constructor(sim, opts) {
    this.sim = sim;
    this.modo = opts.modo === 'real' ? 'real' : 'comprimido';
    this._t = NaN; this._ver = -1;
    this._D = new Float64Array(3 * sim.cuerpos.length);
    this._preparar();
  }

  setModo(m) { this.modo = m === 'real' ? 'real' : 'comprimido'; this._t = NaN; }

  _preparar() {
    const sim = this.sim, spec = sim.meta;
    this.nodos = new Map();
    // Núcleos y tablas de compresión por nodo (estrella o par)
    const recorrer = (n) => {
      if (!n) return;
      this.nodos.set(n.id, { nucleo: n.nucleoEscena ?? null, mapa: [] });
      if (n.tipo === 'par') { recorrer(n.a); recorrer(n.b); }
    };
    recorrer(spec.jerarquia);
    for (const c of sim.cuerpos) if ((c.tipo === 'estrella' || c.tipo === 'baricentro') && !this.nodos.has(c.id)) this.nodos.set(c.id, { nucleo: null, mapa: [] });
    // radios de pantalla de estrellas
    this.radioPantalla = new Float64Array(sim.cuerpos.length);
    for (const c of sim.cuerpos) {
      let r;
      if (c.tipo === 'estrella') r = c.datos?.radio ?? (1.15 + 2.1 * Math.log10(1 + 2 * (c.radio / RADIO_SOL_UA)));
      else if (c.tipo === 'planeta') r = c.datos?.radio ?? (esGaseosoTipo(c.subtipo) ? clamp(1.35 + (c.radioKm - 24000) / 61000 * 1.15, 1.3, 2.5) : clamp(0.42 + (c.radioKm - 1800) / 9200 * 0.62, 0.42, 1.05));
      else r = 0;
      this.radioPantalla[c.indice] = r;
    }
    for (const c of sim.cuerpos) {
      if (c.tipo === 'luna') {
        const p = sim.porId.get(c.padre);
        const rp = this.radioPantalla[p.indice] || 0.6;
        this.radioPantalla[c.indice] = clamp(rp * (c.radioKm / Math.max(p.radioKm, 1)), 0.06, rp * 0.6);
      } else if (c.tipo === 'cometa') this.radioPantalla[c.indice] = 0.14;
      else if (c.tipo === 'troyano') this.radioPantalla[c.indice] = 0.05;
    }
    // Núcleo por defecto (si el spec no lo trae): lo que ocupan las estrellas
    const nucleoDe = (c) => {
      const N = this.nodos.get(c.id);
      if (N.nucleo != null) return N.nucleo;
      if (c.tipo === 'estrella') N.nucleo = this.radioPantalla[c.indice] * 1.6 + 1.2;
      else {
        const [A, B] = c._componentes.map((id) => sim.porId.get(id));
        N.nucleo = (nucleoDe(A) + nucleoDe(B)) * 1.3 + 2.5;
      }
      return N.nucleo;
    };
    for (const c of sim.cuerpos) if (c.tipo === 'estrella' || c.tipo === 'baricentro') nucleoDe(c);
    // Tablas [√aUA, aEscena] por nodo con los planetas del spec
    const porNodo = new Map();
    for (const c of sim.cuerpos) {
      if (c.tipo !== 'planeta' || !c._orb) continue;
      const arr = porNodo.get(c.padre) || []; arr.push(c); porNodo.set(c.padre, arr);
    }
    for (const [idN, ps] of porNodo) {
      const N = this.nodos.get(idN); if (!N) continue;
      ps.sort((x, y) => x._orb.a - y._orb.a);
      let prev = N.nucleo, prevReach = 0;
      for (const p of ps) {
        const aUA = p.datos?.orbita?.aUA ?? p._orb.a;
        let d = p.datos?.orbita?.aEscena;
        if (!(d > 0)) {
          const reach = this.radioPantalla[p.indice] * 3;
          d = Math.max(N.nucleo + K_ESCENA * Math.sqrt(aUA), prev + prevReach + reach + 1.2);
          prev = d; prevReach = reach;
        }
        N.mapa.push([Math.sqrt(aUA), d]);
      }
      N.mapa.sort((x, y) => x[0] - y[0]);
    }
    // Escala lineal de pares (separación física -> escena)
    this.escalaPar = new Map();
    for (const c of sim.cuerpos) {
      if (!c._componentes) continue;
      const o = c.datos?.orbita || {};
      const aUA = o.aUA ?? Math.abs(c._orb.a);
      let aEsc = o.aEscena;
      if (!(aEsc > 0)) {
        const [A, B] = c._componentes.map((id) => sim.porId.get(id));
        const ext = (x) => { const N = this.nodos.get(x.id); const m = N?.mapa; return m && m.length ? m[m.length - 1][1] * 1.2 + 2 : (N?.nucleo ?? 3); };
        aEsc = Math.max((aUA < 1 ? 8 : 2.2 * K_ESCENA) * Math.sqrt(aUA), (ext(A) + ext(B)) * 1.2 / (1 - Math.min(c._orb.e, 0.9)));
      }
      this.escalaPar.set(c.id, aEsc / aUA);
    }
    // Extensión total y escala del modo real
    let extUA = 0;
    for (const c of sim.cuerpos) {
      if (!c._orb || c.tipo === 'luna' || c.tipo === 'troyano') continue;
      const o = c._orb; const apo = o.e < 1 ? Math.abs(o.a) * (1 + o.e) : Math.abs(o.a) * 3;
      if (c.tipo === 'cometa') continue;
      extUA = Math.max(extUA, apo);
    }
    this._extUA = extUA || 1;
    this._escalaReal = 100 / this._extUA;
    this._extComprimida = spec.extensionEscena ?? null;
  }

  /** UA desde el núcleo de un nodo -> escena (igual que sceneDist del generador). */
  f(idNodo, aUA) {
    const N = this.nodos.get(idNodo);
    if (!N) return K_ESCENA * Math.sqrt(aUA);
    const m = N.mapa, nucleo = N.nucleo;
    const sq = Math.sqrt(Math.max(aUA, 0));
    if (!m.length) return nucleo + K_ESCENA * sq;
    if (sq <= m[0][0]) return nucleo + (m[0][1] - nucleo) * (sq / m[0][0]);
    for (let i = 1; i < m.length; i++) {
      if (sq <= m[i][0]) { const t = (sq - m[i - 1][0]) / (m[i][0] - m[i - 1][0]); return m[i - 1][1] + t * (m[i][1] - m[i - 1][1]); }
    }
    const [lq, ls] = m[m.length - 1];
    const stretch = Math.max(1, (ls - nucleo) / (K_ESCENA * lq));
    return ls + K_ESCENA * stretch * (sq - lq);
  }

  /** Distancia (UA) al centro de un planeta -> escena, en radios de pantalla del planeta. */
  fLuna(planeta, dUA) {
    const x = dUA / Math.max(planeta.radio, 1e-12);
    const g = x <= 1 ? x : Math.sqrt((x - 1) / 1.25 + 1);
    return (this.radioPantalla[planeta.indice] || 0.6) * g;
  }

  _f(padre, d) {
    if (padre.tipo === 'planeta' || padre.tipo === 'luna') return this.fLuna(padre, d);
    return this.f(padre.id, d);
  }

  _actualizar() {
    const sim = this.sim;
    if (this._t === sim.t && this._estadoRef === sim.estado.r && !this._sucio) return;
    this._t = sim.t; this._estadoRef = sim.estado.r; this._sucio = false;
    const R = sim.estado.r, D = this._D;
    if (this.modo === 'real') {
      const S = this._escalaReal;
      for (let k = 0; k < R.length; k++) D[k] = R[k] * S;
      return;
    }
    const tmp = [0, 0, 0];
    for (const c of sim._orden) {
      const i = c.indice;
      if (c === sim.raiz) { D[3 * i] = 0; D[3 * i + 1] = 0; D[3 * i + 2] = 0; }
      if (c._componentes) {
        const [A, B] = c._componentes.map((id) => sim.porId.get(id));
        const S = this.escalaPar.get(c.id) || 1;
        const rel = sub(get3(R, B.indice), get3(R, A.indice), tmp);
        const M = A._masaSis + B._masaSis;
        for (let q = 0; q < 3; q++) {
          D[3 * A.indice + q] = D[3 * i + q] - (B._masaSis / M) * S * rel[q];
          D[3 * B.indice + q] = D[3 * i + q] + (A._masaSis / M) * S * rel[q];
        }
      }
      for (const s of c._satTodos) {
        const k = s.indice;
        const rel = sub(get3(R, k), get3(R, i), tmp);
        const d = norm(rel);
        const fd = d > 0 ? this._f(c, d) / d : 0;
        for (let q = 0; q < 3; q++) D[3 * k + q] = D[3 * i + q] + rel[q] * fd;
      }
    }
  }

  /** Posición en pantalla de un cuerpo (o de la nave con id 'nave'). */
  posicion(id, out = [0, 0, 0]) {
    if (id === 'nave') { const nv = this.sim.nave; return this.punto(nv.r, out, this.sim.porId.get(nv.dominante)?.indice); }
    const c = typeof id === 'string' ? this.sim.porId.get(id) : id;
    if (!c) return out;
    this._actualizar();
    return get3(this._D, c.indice, out);
  }

  /** Radio de dibujo (unidades de pantalla). */
  radio(id) {
    const c = typeof id === 'string' ? this.sim.porId.get(id) : id;
    if (!c) return 0.15;
    if (this.modo === 'real') return c.radio * this._escalaReal;
    if (c.tipo === 'nave') return 0.15;
    return this.radioPantalla[c.indice] || 0.1;
  }

  /** Convierte un punto baricéntrico (UA) a pantalla, con el cuerpo dominante como referencia. */
  punto(r, out = [0, 0, 0], domIdx) {
    const sim = this.sim;
    this._actualizar();
    if (this.modo === 'real') { const S = this._escalaReal; out[0] = r[0] * S; out[1] = r[1] * S; out[2] = r[2] * S; return out; }
    const R = sim.estado.r;
    let dom = domIdx != null ? sim.cuerpos[domIdx] : sim.porId.get(sim.dominante(r));
    if (!dom) dom = sim.raiz;
    // Nodo base (estrella o par) que contiene al dominante
    let nodo = dom;
    while (nodo && nodo.tipo !== 'estrella' && nodo.tipo !== 'baricentro') nodo = sim.porId.get(nodo.padre);
    if (!nodo) nodo = sim.raiz;
    const tmp = [0, 0, 0];
    const base = (() => {
      const rel = sub(r, get3(R, nodo.indice), [0, 0, 0]), d = norm(rel);
      const fd = d > 0 ? this.f(nodo.id, d) / d : 0;
      return [this._D[3 * nodo.indice] + rel[0] * fd, this._D[3 * nodo.indice + 1] + rel[1] * fd, this._D[3 * nodo.indice + 2] + rel[2] * fd];
    })();
    if (dom === nodo) { copy3(base, out); return out; }
    // Cerca de un planeta o luna: mapa local en radios del cuerpo, fundido con el general
    const rel = sub(r, get3(R, dom.indice, tmp), [0, 0, 0]), d = norm(rel);
    const soi = dom.soi > 0 && dom.soi < Infinity ? dom.soi : d * 2;
    const padre = sim.porId.get(dom.padre);
    const dPad = norm(sub(get3(R, dom.indice), get3(R, padre.indice), tmp)) || 1;
    const eps = 1e-3;
    const kLin = (this._f(padre, dPad * (1 + eps)) - this._f(padre, dPad * (1 - eps))) / (2 * eps * dPad);
    const sMix = smooth(0.12 * soi, soi, d);
    const Fd = (1 - sMix) * this.fLuna(dom, d) + sMix * d * kLin;
    const fd = d > 0 ? Fd / d : 0;
    const local = [this._D[3 * dom.indice] + rel[0] * fd, this._D[3 * dom.indice + 1] + rel[1] * fd, this._D[3 * dom.indice + 2] + rel[2] * fd];
    const w = smooth(0.7 * soi, 1.3 * soi, d);
    out[0] = local[0] + (base[0] - local[0]) * w; out[1] = local[1] + (base[1] - local[1]) * w; out[2] = local[2] + (base[2] - local[2]) * w;
    return out;
  }

  /** Órbita osculadora actual del cuerpo ya en pantalla (Float32Array de 3n). */
  orbita(id, n = 128, out) {
    out = out || new Float32Array(3 * n);
    const sim = this.sim;
    this._actualizar();
    if (id === 'nave') {
      const rel = sim.orbitaNave(n);
      const dom = sim.porId.get(sim.nave.dominante);
      const pd = sim.pos(dom), p = [0, 0, 0], q = [0, 0, 0];
      for (let k = 0; k < n; k++) { p[0] = pd[0] + rel[3 * k]; p[1] = pd[1] + rel[3 * k + 1]; p[2] = pd[2] + rel[3 * k + 2]; this.punto(p, q, dom.indice); out[3 * k] = q[0]; out[3 * k + 1] = q[1]; out[3 * k + 2] = q[2]; }
      return out;
    }
    const c = typeof id === 'string' ? sim.porId.get(id) : id;
    if (!c || !c.padre) return out.fill(0);
    const padre = sim.porId.get(c.padre);
    const R = sim.estado.r;
    // Componente de un par: la órbita relativa del par escalada por su fracción de masa
    if (padre._componentes && padre._componentes.includes(c.id)) {
      const rel = sim.orbitaRelativa(padre.id, n);
      const [A, B] = padre._componentes.map((x) => sim.porId.get(x));
      const M = A._masaSis + B._masaSis;
      const f = c === A ? -B._masaSis / M : A._masaSis / M;
      const S = this.modo === 'real' ? this._escalaReal : (this.escalaPar.get(padre.id) || 1);
      const Dp = get3(this._D, padre.indice);
      for (let k = 0; k < n; k++) for (let q = 0; q < 3; q++) out[3 * k + q] = Dp[q] + f * S * rel[3 * k + q];
      return out;
    }
    const rel = sim.orbitaRelativa(c.id, n);
    const Dp = get3(this._D, padre.indice);
    if (this.modo === 'real') {
      const S = this._escalaReal, Pp = get3(R, padre.indice);
      for (let k = 0; k < n; k++) for (let q = 0; q < 3; q++) out[3 * k + q] = (Pp[q] + rel[3 * k + q]) * S;
      return out;
    }
    for (let k = 0; k < n; k++) {
      const x = rel[3 * k], y = rel[3 * k + 1], z = rel[3 * k + 2];
      const d = Math.sqrt(x * x + y * y + z * z);
      const fd = d > 0 ? this._f(padre, d) / d : 0;
      out[3 * k] = Dp[0] + x * fd; out[3 * k + 1] = Dp[1] + y * fd; out[3 * k + 2] = Dp[2] + z * fd;
    }
    return out;
  }

  /** Distancia física (UA) desde un núcleo -> pantalla; útil para anillos (zona habitable, cinturones). */
  distancia(idNodo, aUA) {
    if (this.modo === 'real') return aUA * this._escalaReal;
    return this.f(idNodo, aUA);
  }

  get extension() {
    if (this.modo === 'real') return 100;
    if (this._extComprimida) return this._extComprimida;
    let m = 0;
    for (const c of this.sim.cuerpos) {
      if (c.tipo !== 'planeta' && c.tipo !== 'estrella') continue;
      const p = this.posicion(c.id); m = Math.max(m, norm(p) + this.radio(c.id) * 4);
    }
    return m + 20;
  }
}

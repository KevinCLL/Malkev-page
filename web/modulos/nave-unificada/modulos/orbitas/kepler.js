//# allFunctionsCalledOnLoad
// kepler.js · Base matemática del módulo de órbitas (JS puro, sin dependencias)
//
// Constantes, vectores, ecuación de Kepler, elementos orbitales, propagador universal y Lambert.
//
// Unidades: UA, días y masas solares (M☉). Velocidades en UA/día.
// Ejes de escena (los de sistemas-estelares): Y arriba, órbitas cerca del plano XZ y sentido
// prógrado de +X hacia +Z, de modo que el momento angular prógrado apunta hacia −Y.

export const CONST = Object.freeze({
  G: 2.9591220828559115e-4,           // UA³ / (M☉ · día²)
  UA_KM: 149597870.7,
  DIA_S: 86400,
  C_UA_DIA: 173.1446326846693,        // velocidad de la luz
  MASA_TIERRA: 3.0034896149157645e-6, // M☉
  MASA_JUPITER: 9.547919384243266e-4, // M☉
  MASA_SOL_KG: 1.98847e30,
  RADIO_SOL_UA: 0.004650467,
  RADIO_SOL_KM: 695700,
  KMS_POR_UA_DIA: 149597870.7 / 86400, // 1 UA/día en km/s
  L_SOL_W: 3.828e26,
  G0_UA_DIA2: 9.80665 * 86400 * 86400 / 149597870700, // 1 g en UA/día²
});

export const TAU = Math.PI * 2;

/** Escalones del control de tiempo (días simulados por segundo real). */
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
/*  Vectores (cualquier indexable de 3)                                 */
/* ================================================================== */

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const norm = (a) => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
export function sub(a, b, o = [0, 0, 0]) { o[0] = a[0] - b[0]; o[1] = a[1] - b[1]; o[2] = a[2] - b[2]; return o; }
export function add(a, b, o = [0, 0, 0]) { o[0] = a[0] + b[0]; o[1] = a[1] + b[1]; o[2] = a[2] + b[2]; return o; }
export function scale(a, s, o = [0, 0, 0]) { o[0] = a[0] * s; o[1] = a[1] * s; o[2] = a[2] * s; return o; }
/** a + b·s */
export function mas(a, b, s, o = [0, 0, 0]) { o[0] = a[0] + b[0] * s; o[1] = a[1] + b[1] * s; o[2] = a[2] + b[2] * s; return o; }
export function cross(a, b, o = [0, 0, 0]) {
  const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0];
  o[0] = x; o[1] = y; o[2] = z; return o;
}
export function unit(a, o = [0, 0, 0]) { const n = norm(a) || 1; return scale(a, 1 / n, o); }
export function copy3(a, o = [0, 0, 0]) { o[0] = a[0]; o[1] = a[1]; o[2] = a[2]; return o; }
/** Lectura y escritura en arrays planos de estado (3 por cuerpo). */
export const get3 = (arr, i, o = [0, 0, 0]) => { o[0] = arr[3 * i]; o[1] = arr[3 * i + 1]; o[2] = arr[3 * i + 2]; return o; };
export const set3 = (arr, i, v) => { arr[3 * i] = v[0]; arr[3 * i + 1] = v[1]; arr[3 * i + 2] = v[2]; };

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const modTau = (x) => { x %= TAU; return x < 0 ? x + TAU : x; };
export const wrapPi = (x) => modTau(x + Math.PI) - Math.PI;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/* ================================================================== */
/*  Aleatoriedad determinista                                           */
/* ================================================================== */

export function makeRng(seed) {
  const str = String(seed);
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  let a = (h1 ^ h2) >>> 0;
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
/*  Ecuación de Kepler                                                  */
/* ================================================================== */

/** Elíptica (e < 1): E − e·sen E = M. Hiperbólica (e > 1): e·senh H − H = M. */
export function resolverKepler(M, e) {
  if (e < 1) {
    M = wrapPi(M);
    let E = e < 0.8 ? M + e * Math.sin(M) : (M < 0 ? -Math.PI : Math.PI) * 0.85 + M * 0.15;
    for (let k = 0; k < 30; k++) { // Halley
      const s = Math.sin(E), c = Math.cos(E);
      const f = E - e * s - M, f1 = 1 - e * c;
      const d = f / (f1 - (0.5 * f * e * s) / f1);
      E -= d;
      if (Math.abs(d) < 1e-14) return E;
    }
    if (Math.abs(E - e * Math.sin(E) - M) < 1e-11) return E;
    // Respaldo infalible: E − e·sen E es monótona
    let lo = -Math.PI, hi = Math.PI;
    for (let k = 0; k < 60; k++) { const m = 0.5 * (lo + hi); if (m - e * Math.sin(m) > M) hi = m; else lo = m; }
    return 0.5 * (lo + hi);
  }
  let H = Math.asinh(M / e);
  for (let k = 0; k < 60; k++) {
    const s = Math.sinh(H), c = Math.cosh(H);
    const f = e * s - H - M, f1 = Math.max(e * c - 1, 1e-12);
    const d = clamp(f / (f1 - (0.5 * f * e * s) / f1), -2, 2);
    H -= d;
    if (Math.abs(d) < 1e-14 * (1 + Math.abs(H))) break;
  }
  return H;
}

/* ================================================================== */
/*  Elementos orbitales                                                 */
/* ================================================================== */
// Internamente se usa el marco F, el de los libros (z = polo): x_F = X, y_F = Z, z_F = −Y.
// Elementos: { a, e, i ∈ [0, π], O (nodo), w (argumento del periastro), M0 (anomalía media en
// `epoca`), epoca, n }. sistemas-estelares usa otra convención (inclinación con signo sobre X y
// nodo sobre Y): la traducen desdeConvencionEscena() y aConvencionEscena().

/** Base orbital en ejes de escena: P hacia el periastro, Q 90° por delante y W la normal. */
export function baseOrbital(i, O, w, P, Q, W) {
  const cO = Math.cos(O), sO = Math.sin(O), ci = Math.cos(i), si = Math.sin(i), cw = Math.cos(w), sw = Math.sin(w);
  P[0] = cO * cw - sO * sw * ci; P[1] = -sw * si; P[2] = sO * cw + cO * sw * ci;
  Q[0] = -cO * sw - sO * cw * ci; Q[1] = -cw * si; Q[2] = -sO * sw + cO * cw * ci;
  if (W) { W[0] = sO * si; W[1] = -ci; W[2] = -cO * si; }
}

const _P = [0, 0, 0], _Q = [0, 0, 0];
/** Posición y velocidad relativas al foco (ejes de escena) en el instante t. */
export function estadoDeElementos(el, mu, t, r, v) {
  const M = el.M0 + el.n * (t - el.epoca), e = el.e;
  baseOrbital(el.i, el.O, el.w, _P, _Q);
  let x, y, vx, vy;
  if (e < 1) {
    const a = el.a, E = resolverKepler(M, e);
    const c = Math.cos(E), s = Math.sin(E), q = Math.sqrt(1 - e * e);
    x = a * (c - e); y = a * q * s;
    const k = Math.sqrt(mu * a) / (a * (1 - e * c));
    vx = -k * s; vy = k * q * c;
  } else {
    const a = Math.abs(el.a), H = resolverKepler(M, e);
    const c = Math.cosh(H), s = Math.sinh(H), q = Math.sqrt(e * e - 1);
    x = a * (e - c); y = a * q * s;
    const k = Math.sqrt(mu * a) / (a * (e * c - 1));
    vx = -k * s; vy = k * q * c;
  }
  r[0] = x * _P[0] + y * _Q[0]; r[1] = x * _P[1] + y * _Q[1]; r[2] = x * _P[2] + y * _Q[2];
  if (v) { v[0] = vx * _P[0] + vy * _Q[0]; v[1] = vx * _P[1] + vy * _Q[1]; v[2] = vx * _P[2] + vy * _Q[2]; }
  return r;
}

/** Elementos osculadores (marco F) de un estado relativo r, v en ejes de escena. */
export function elementosDeEstado(r, v, mu, t = 0, out = {}) {
  const rF = [r[0], r[2], -r[1]], vF = [v[0], v[2], -v[1]];
  const h = cross(rF, vF), hn = norm(h) || 1e-300;
  const rn = norm(rF) || 1e-300, v2 = dot(vF, vF);
  const energia = v2 / 2 - mu / rn;
  const a = energia === 0 ? 1e300 : -mu / (2 * energia);
  const vxh = cross(vF, h);
  const ev = [vxh[0] / mu - rF[0] / rn, vxh[1] / mu - rF[1] / rn, vxh[2] / mu - rF[2] / rn];
  let e = norm(ev);
  const i = Math.acos(clamp(h[2] / hn, -1, 1));
  const nv = [-h[1], h[0], 0], nn = norm(nv);
  const ecuatorial = nn < 1e-12 * hn;
  const O = ecuatorial ? 0 : Math.atan2(nv[1], nv[0]);
  const hu = [h[0] / hn, h[1] / hn, h[2] / hn];
  const signo = h[2] >= 0 ? 1 : -1;
  let w, nu;
  if (e > 1e-11) {
    w = !ecuatorial ? Math.atan2(dot(cross(nv, ev), hu), dot(nv, ev)) : Math.atan2(ev[1], ev[0]) * signo;
    nu = Math.atan2(dot(cross(ev, rF), hu), dot(ev, rF));
  } else {
    e = 0; w = 0;
    nu = !ecuatorial ? Math.atan2(dot(cross(nv, rF), hu), dot(nv, rF)) : Math.atan2(rF[1], rF[0]) * signo;
  }
  let M;
  if (e < 1) {
    const E = 2 * Math.atan2(Math.sqrt(1 - e) * Math.sin(nu / 2), Math.sqrt(1 + e) * Math.cos(nu / 2));
    M = E - e * Math.sin(E);
  } else {
    const H = 2 * Math.atanh(clamp(Math.sqrt((e - 1) / (e + 1)) * Math.tan(nu / 2), -1 + 1e-15, 1 - 1e-15));
    M = e * Math.sinh(H) - H;
  }
  out.a = a; out.e = e; out.i = i; out.O = modTau(O); out.w = modTau(w);
  out.M0 = e < 1 ? modTau(M) : M; out.epoca = t;
  out.n = Math.sqrt(mu / Math.abs(a) ** 3); out.mu = mu; out.nu = nu;
  out.periodo = e < 1 ? TAU / out.n : Infinity;
  return out;
}

/** Orientación de sistemas-estelares (inclinación con signo, nodo, argPeri) -> marco F. */
export function desdeConvencionEscena(o) {
  const incl = o.inclinacion ?? 0, nodo = o.nodo ?? 0, arg = o.argPeri ?? 0;
  if (incl > 0) return { i: incl, O: modTau(nodo + Math.PI), w: modTau(arg - Math.PI) };
  return { i: -incl, O: modTau(nodo), w: modTau(arg) };
}
/** Marco F -> convención de sistemas-estelares (con inclinación positiva). */
export function aConvencionEscena(el) {
  return { inclinacion: el.i, nodo: modTau(el.O - Math.PI), argPeri: modTau(el.w + Math.PI) };
}

/** Pasa un vector del marco propio de un plano orbital (i, Ω) a los ejes de escena. */
export function rotarAPlano(i, O, v) {
  const x = v[0], y = v[2], z = -v[1];
  const ci = Math.cos(i), si = Math.sin(i), cO = Math.cos(O), sO = Math.sin(O);
  const y1 = y * ci - z * si, z1 = y * si + z * ci;
  v[0] = x * cO - y1 * sO; v[1] = -z1; v[2] = x * sO + y1 * cO;
  return v;
}
/** Inversa de rotarAPlano. */
export function rotarDePlano(i, O, v) {
  const x2 = v[0], y2 = v[2], z1 = -v[1];
  const ci = Math.cos(i), si = Math.sin(i), cO = Math.cos(O), sO = Math.sin(O);
  const x = x2 * cO + y2 * sO, y1 = -x2 * sO + y2 * cO;
  const y = y1 * ci + z1 * si, z = -y1 * si + z1 * ci;
  v[0] = x; v[1] = -z; v[2] = y;
  return v;
}

/** Puntos de la cónica osculadora (n puntos) relativos al foco; de una hipérbola, el tramo útil. */
export function puntosConica(el, n, out, rMax = null) {
  const P = [0, 0, 0], Q = [0, 0, 0];
  baseOrbital(el.i, el.O, el.w, P, Q);
  const e = el.e;
  if (e < 1) {
    const a = el.a, b = a * Math.sqrt(1 - e * e);
    for (let k = 0; k < n; k++) {
      const E = (TAU * k) / (n - 1), x = a * (Math.cos(E) - e), y = b * Math.sin(E);
      for (let q = 0; q < 3; q++) out[3 * k + q] = x * P[q] + y * Q[q];
    }
  } else {
    const a = Math.abs(el.a), b = a * Math.sqrt(e * e - 1);
    const lejos = rMax ?? a * (e - 1) * 12;
    const Hm = Math.acosh(clamp((lejos / a + 1) / e, 1.0001, 1e12));
    for (let k = 0; k < n; k++) {
      const H = -Hm + (2 * Hm * k) / (n - 1), x = a * (e - Math.cosh(H)), y = b * Math.sinh(H);
      for (let q = 0; q < 3; q++) out[3 * k + q] = x * P[q] + y * Q[q];
    }
  }
  return out;
}

/* ================================================================== */
/*  Propagador universal                                                */
/* ================================================================== */

// Funciones de Stumpff C(ψ) y S(ψ)
function stumpff(psi, out) {
  if (psi > 1e-3) { const s = Math.sqrt(psi); out[0] = (1 - Math.cos(s)) / psi; out[1] = (s - Math.sin(s)) / (s * psi); }
  else if (psi < -1e-3) { const s = Math.min(Math.sqrt(-psi), 700); out[0] = (Math.cosh(s) - 1) / -psi; out[1] = (Math.sinh(s) - s) / (s * -psi); }
  else { out[0] = 0.5 - psi / 24 + (psi * psi) / 720 - psi ** 3 / 40320; out[1] = 1 / 6 - psi / 120 + (psi * psi) / 5040 - psi ** 3 / 362880; }
  return out;
}
const _cs = [0, 0];

/** Avanza r0, v0 un tiempo dt por su cónica, sea la que sea (variables universales). */
export function propagarKepler(r0, v0, mu, dt, outR, outV) {
  const r0n = norm(r0), rv = dot(r0, v0), sq = Math.sqrt(mu);
  const alpha = 2 / r0n - dot(v0, v0) / mu;
  if (alpha > 0) { const P = TAU / Math.sqrt(mu * alpha ** 3); if (Math.abs(dt) > P) dt %= P; }
  if (Math.abs(dt) < 1e-14) { const a = copy3(r0), b = copy3(v0); copy3(a, outR); if (outV) copy3(b, outV); return outR; }
  let chi;
  if (alpha > 1e-12) chi = sq * dt * alpha;
  else if (alpha < -1e-12) {
    const a = 1 / alpha, s = Math.sign(dt);
    const arg = (-2 * mu * alpha * dt) / (rv + s * Math.sqrt(-mu * a) * (1 - r0n * alpha));
    chi = arg > 0 ? s * Math.sqrt(-a) * Math.log(arg) : (sq * dt) / r0n;
  } else chi = (sq * dt) / r0n;
  // Newton protegido: t(χ) es monótona, así que se acota la raíz
  let lo = -Infinity, hi = Infinity, rr = r0n;
  for (let k = 0; k < 100; k++) {
    const psi = chi * chi * alpha;
    stumpff(psi, _cs);
    const c2 = _cs[0], c3 = _cs[1];
    rr = chi * chi * c2 + (rv / sq) * chi * (1 - psi * c3) + r0n * (1 - psi * c2);
    const f = sq * dt - (chi ** 3 * c3 + (rv / sq) * chi * chi * c2 + r0n * chi * (1 - psi * c3));
    if (f > 0) lo = chi; else hi = chi;
    let n = chi + f / Math.max(rr, 1e-300);
    if (!(n > lo && n < hi)) n = Number.isFinite(lo) && Number.isFinite(hi) ? 0.5 * (lo + hi) : chi + Math.sign(f) * Math.max(Math.abs(chi) * 0.5, 1e-6);
    const d = n - chi; chi = n;
    if (Math.abs(d) < 1e-14 * (1 + Math.abs(chi))) break;
  }
  const psi = chi * chi * alpha; stumpff(psi, _cs);
  const c2 = _cs[0], c3 = _cs[1];
  rr = chi * chi * c2 + (rv / sq) * chi * (1 - psi * c3) + r0n * (1 - psi * c2);
  const f = 1 - (chi * chi / r0n) * c2, g = dt - (chi ** 3 / sq) * c3;
  const gd = 1 - (chi * chi / rr) * c2, fd = (sq / (rr * r0n)) * chi * (psi * c3 - 1);
  const x = f * r0[0] + g * v0[0], y = f * r0[1] + g * v0[1], z = f * r0[2] + g * v0[2];
  if (outV) {
    const vx = fd * r0[0] + gd * v0[0], vy = fd * r0[1] + gd * v0[1], vz = fd * r0[2] + gd * v0[2];
    outV[0] = vx; outV[1] = vy; outV[2] = vz;
  }
  outR[0] = x; outR[1] = y; outR[2] = z;
  return outR;
}

/* ================================================================== */
/*  Lambert                                                             */
/* ================================================================== */

/**
 * Órbita que lleva de r1 a r2 en un tiempo dt (menos de una vuelta). `normal` fija el sentido
 * (por defecto, prógrado). Devuelve { v1, v2 } o null si los puntos están alineados.
 */
export function lambert(r1, r2, dt, mu, normal = [0, -1, 0]) {
  const r1n = norm(r1), r2n = norm(r2);
  if (!(dt > 0) || !(r1n > 0) || !(r2n > 0)) return null;
  const cosd = clamp(dot(r1, r2) / (r1n * r2n), -1, 1);
  const c = cross(r1, r2);
  const cn = norm(c) / (r1n * r2n);
  const sind = dot(c, normal) < 0 ? -cn : cn;
  if (1 - cosd < 1e-14) return null;
  const A = sind * Math.sqrt((r1n * r2n) / (1 - cosd));
  if (!(Math.abs(A) > 1e-9 * Math.sqrt(r1n * r2n))) return null;
  const sq = Math.sqrt(mu), objetivo = sq * dt;
  // t(ψ) crece con ψ entre −∞ y 4π²: bisección
  let lo = -400, hi = 4 * Math.PI * Math.PI - 1e-9, psi = 0, y = -1;
  for (let k = 0; k < 90; k++) {
    stumpff(psi, _cs);
    const c2 = _cs[0], c3 = _cs[1];
    y = r1n + r2n + (A * (psi * c3 - 1)) / Math.sqrt(c2);
    let t = -1;
    if (y > 0) { const chi = Math.sqrt(y / c2); t = chi * chi * chi * c3 + A * Math.sqrt(y); }
    if (t <= objetivo) lo = psi; else hi = psi;
    if (Math.abs(t - objetivo) < 1e-13 * objetivo || hi - lo < 1e-13 * (1 + Math.abs(psi))) break;
    psi = 0.5 * (lo + hi);
  }
  if (!(y > 0)) return null;
  const f = 1 - y / r1n, g = A * Math.sqrt(y / mu), gd = 1 - y / r2n;
  const v1 = [(r2[0] - f * r1[0]) / g, (r2[1] - f * r1[1]) / g, (r2[2] - f * r1[2]) / g];
  const v2 = [(gd * r2[0] - r1[0]) / g, (gd * r2[1] - r1[1]) / g, (gd * r2[2] - r1[2]) / g];
  return Number.isFinite(v1[0] + v1[1] + v1[2] + v2[0]) ? { v1, v2 } : null;
}

/** ¿El arco de (r1, v1) a (r2, v2), menor de una vuelta, pasa por el periastro? Si sí, a qué distancia. */
export function periastroEnArco(r1, v1, r2, v2, mu) {
  const a = elementosDeEstado(r1, v1, mu), b = elementosDeEstado(r2, v2, mu);
  const rp = a.e < 1 ? a.a * (1 - a.e) : Math.abs(a.a) * (a.e - 1);
  const pasa = a.e < 1 ? modTau(b.nu) < modTau(a.nu) : a.nu < 0 && b.nu > 0;
  return pasa ? rp : Math.min(norm(r1), norm(r2));
}

export const kepler = { resolverKepler, estadoDeElementos, elementosDeEstado, propagarKepler, desdeConvencionEscena, aConvencionEscena, puntosConica, lambert };

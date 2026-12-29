// relieve.js · La forma de la cara oculta de Umbra: dunas de ceniza en un sitio donde no hay viento, y una manta que alguien ha llevado a rastras.
// Solo números: funciona igual en la página, en el horno y en las pruebas. Metros. La rejilla va girada para que el sol venga siempre por su eje «v».
export const N = 1024, PASO = 0.11, LADO = N * PASO, CX = 0, CZ = -26, X0 = -LADO / 2, Z0 = -LADO / 2;
const G = Math.PI / 180; export const SOL_ALTO = 12 * G, SOL_RADIO = 0.3 * G;
const sl = Math.hypot(-0.84, -0.42); export const EB = [-0.84 / sl, -0.42 / sl], EA = [-EB[1], EB[0]];   // EB: hacia el sol, en planta; EA: lo que le queda de lado
export const SOL = [EB[0] * Math.cos(SOL_ALTO), Math.sin(SOL_ALTO), EB[1] * Math.cos(SOL_ALTO)];
export const aRejilla = (x, z) => [(x - CX) * EA[0] + (z - CZ) * EA[1], (x - CX) * EB[0] + (z - CZ) * EB[1]], aMundo = (u, v) => [CX + EA[0] * u + EB[0] * v, CZ + EA[1] * u + EB[1] * v];
export const lim = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, suave = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mez = (a, b, k) => a + (b - a) * k;

/** Azar con semilla, igual en todas partes. */
export function dado(s) { s = Math.imul(s | 0, 2654435761) >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const PERM = new Uint8Array(512), GX = new Float32Array(256), GZ = new Float32Array(256); { const r = dado(2013); for (let i = 0; i < 256; i++) { PERM[i] = i; const a = r() * Math.PI * 2; GX[i] = Math.cos(a) * 1.5; GZ[i] = Math.sin(a) * 1.5; } for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = PERM[i]; PERM[i] = PERM[j]; PERM[j] = t; } for (let i = 0; i < 256; i++) PERM[i + 256] = PERM[i]; }
/** Ruido suave, más o menos de −1 a 1. */
export function ruido(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, U = u * u * u * (u * (u * 6 - 15) + 10), V = v * v * v * (v * (v * 6 - 15) + 10), I = i & 255, J = j & 255, a = PERM[PERM[I] + J], b = PERM[PERM[I + 1] + J], c = PERM[PERM[I] + J + 1], d = PERM[PERM[I + 1] + J + 1];
  const p = GX[a] * u + GZ[a] * v, q = GX[b] * (u - 1) + GZ[b] * v, r = GX[c] * u + GZ[c] * (v - 1), s = GX[d] * (u - 1) + GZ[d] * (v - 1), t = p + (q - p) * U; return t + (r + (s - r) * U - t) * V;
}
const giro = (k, f) => { const c = Math.cos(k * 2.39996) * f, s = Math.sin(k * 2.39996) * f, ox = k * 17.31, oz = k * 9.77; return (x, z) => ruido(x * c - z * s + ox, x * s + z * c + oz); };
const m1 = giro(1, 1 / 46), m2 = giro(2, 1 / 21), m3 = giro(3, 1 / 34), m4 = giro(4, 1 / 13), m5 = giro(5, 1 / 27), m6 = giro(6, 1 / 60), f1 = giro(7, 0.42), f2 = giro(8, 1.1), f3 = giro(9, 2.7), g1 = giro(10, 1 / 210), g2 = giro(11, 1 / 95), g3 = giro(12, 1 / 330), g4 = giro(13, 1 / 48);

// ——— las dunas ———  suben despacio por donde da el sol y caen de golpe por el otro lado
export const VIENTO = [0.955, -0.296];   // hacia dónde avanzan, si avanzaran
/** El perfil de una duna: t de 0 a 1 a lo largo; `c`, dónde está la cresta. */
const perfil = (t, c) => { if (t < c) { const s = t / c; return s * s * (1.62 - 0.62 * s) * 0.94 + 0.06 * Math.sin(s * Math.PI / 2); } const s = 1 - (t - c) / (1 - c); return Math.pow(s, 1.22); };
function tren(x, z, L, alto, serpea, serpeo, c = 0.71) { const p = (x * VIENTO[0] + z * VIENTO[1] + serpea * serpeo) / L, t = p - Math.floor(p); return perfil(t, c) * alto; }

/** Dónde va cada cosa. y = altura del llano que se le hace. r: medio llano, b: lo que tarda en volver a ser duna. */
export const COSAS = {
  libelula: { x: -5.6, z: 8.6, r: 2.6, b: 5 },
  farola: { x: 6.2, z: -8.6, r: 0.5, b: 2.2 }, paraguas: { x: -6.7, z: -16.8, r: 0.4, b: 1.8 }, puerta: { x: 9.4, z: -23.6, r: 1.0, b: 3 }, vaso: { x: -3.4, z: -29.4, r: 0.5, b: 2.2 },
  escalera: { x: -16.4, z: -34.4, r: 1.3, b: 3 }, telefono: { x: 13.6, z: -39.2, r: 0.6, b: 2.2 }, cama: { x: 3.2, z: -46.6, r: 1.7, b: 3.4 }, sonda: { x: -17.2, z: -56.6, r: 1.0, b: 2.6 },
};
/** Por donde alguien arrastró una manta: de la cama hasta detrás de la última cresta. */
export const RASTRO = [[1.7, -47.6], [-0.9, -49.4], [-2.6, -52.2], [-4.4, -54.9], [-7.6, -56.6], [-11.0, -55.9], [-13.4, -54.2], [-15.6, -55.0], [-17.0, -56.4]];

/** Las dunas sin llanos ni cosas. */
export function dunas(x, z) {
  const r = Math.hypot(x - CX, z - CZ), lejos = suave(40, 60, r), amp = lim(0.60 + 0.62 * m3(x, z) + 0.2 * m4(x, z), 0.12, 1.25), A = (2.35 + 0.7 * lejos) * amp;
  const h = tren(x, z, 17.5, A, m1(x, z), 9.5) + tren(x + 0.42 * z, z - 0.3 * x, 7.3, 0.34 * lim(0.55 + 0.9 * m5(x, z)), m2(x, z), 3.1, 0.66) * (1 - 0.55 * amp); return h + 0.55 * m6(x, z) - 0.55 * A;
}
let LLANOS = null; const llanos = () => LLANOS ||= Object.values(COSAS).map(c => { let s = 0, n = 0; for (let a = 0; a < 12; a++) for (const d of [0, 0.55, 1.1]) { s += dunas(c.x + Math.cos(a) * d * c.r, c.z + Math.sin(a) * d * c.r); n++; } c.y = s / n + (c === COSAS.sonda ? -0.35 : 0.02); return c; });
/** Lo que hay de un punto al rastro, y por dónde va (0 a 1). */
export function cercaRastro(x, z) { let m = 1e9, k = 0; for (let i = 0; i < RASTRO.length - 1; i++) { const a = RASTRO[i], b = RASTRO[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = lim(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)), d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); if (d < m) { m = d; k = (i + t) / (RASTRO.length - 1); } } return [m, k]; }
/** Altura del suelo por el que se anda, sin lo menudo. */
export function base(x, z) {
  let h = dunas(x, z); for (const c of llanos()) { const d = Math.hypot(x - c.x, z - c.z) + 0.5 * f1(x * 0.6, z * 0.6); if (d > c.r + c.b) continue; h = mez(h, c.y, 1 - suave(c.r * 0.72, c.r + c.b, d)); }
  // el nido donde duerme: un hoyo redondo con el borde un poco levantado
  const s = COSAS.sonda, d = Math.hypot(x - s.x, z - s.z); if (d < 3) h += -0.20 * (1 - suave(0.35, 1.15, d)) + 0.10 * Math.exp(-(((d - 1.3) / 0.30) ** 2)); return h;
}

/** Hoyos pequeños, de cosas que cayeron hace mucho: [x, z, radio, hondura, borde]. */
export function hoyos() {
  const r = dado(77), L = []; for (let i = 0; i < 700 && L.length < 74; i++) { const R = 0.34 * Math.pow(1 - r() * 0.975, -0.55), a = r() * Math.PI * 2, d = 54 * Math.sqrt(r()), x = CX + Math.cos(a) * d, z = CZ + Math.sin(a) * d; if (R > 2.3 || Object.values(COSAS).some(c => Math.hypot(x - c.x, z - c.z) < c.r + 1.2 + R * 1.7) || cercaRastro(x, z)[0] < R * 1.8 + 0.5 || L.some(h => Math.hypot(h[0] - x, h[1] - z) < (h[2] + R) * 1.5)) continue; const viejo = r(); L.push([x, z, R, 0.26 - 0.17 * viejo, 0.09 - 0.05 * viejo]); } return L;
}
/** Piedras medio enterradas: { x, z, R, … }. */
export function piedras() {
  const r = dado(31), L = []; for (let i = 0; i < 900 && L.length < 92; i++) { const R = 0.075 * Math.pow(1 - r() * 0.985, -0.62), a = r() * Math.PI * 2, d = 55 * Math.sqrt(r()), x = CX + Math.cos(a) * d, z = CZ + Math.sin(a) * d; if (R > 0.95 || Object.values(COSAS).some(c => Math.hypot(x - c.x, z - c.z) < c.r + 1.0 + R * 2) || cercaRastro(x, z)[0] < R + 0.7 || L.some(p => Math.hypot(p.x - x, p.z - z) < (p.R + R) * 1.3)) continue; L.push({ x, z, R, giro: r() * 6.28, inc: (r() - 0.5) * 0.9, ex: 0.8 + r() * 0.45, ey: 0.6 + r() * 0.35, ez: 0.8 + r() * 0.45, forma: r(), tono: r() }); } return L;
}

/** Todo el relieve de cerca, en la rejilla girada: { malla, fino }: la altura por la que se anda y la que lleva además lo menudo. (N + 1)² puntos. */
export async function levantar(respiro = async () => {}) {
  const M = N + 1, H = new Float32Array(M * M), K = N / 2 + 3, B = new Float32Array(K * K);
  for (let j = 0; j < K; j++) { for (let i = 0; i < K; i++) { const [x, z] = aMundo(X0 + (i - 1) * PASO * 2, Z0 + (j - 1) * PASO * 2); B[j * K + i] = base(x, z); } if (!(j & 15)) await respiro(); }
  const cr = (a, b, c, d) => (b + c) * 0.5625 - (a + d) * 0.0625; for (let j = 0; j < M; j++) { const J = (j >> 1) + 1, im = j & 1; for (let i = 0; i < M; i++) { const I = (i >> 1) + 1, o = J * K + I; H[j * M + i] = !im ? i & 1 ? cr(B[o - 1], B[o], B[o + 1], B[o + 2]) : B[o] : !(i & 1) ? cr(B[o - K], B[o], B[o + K], B[o + 2 * K]) : cr(cr(B[o - K - 1], B[o - K], B[o - K + 1], B[o - K + 2]), cr(B[o - 1], B[o], B[o + 1], B[o + 2]), cr(B[o + K - 1], B[o + K], B[o + K + 1], B[o + K + 2]), cr(B[o + 2 * K - 1], B[o + 2 * K], B[o + 2 * K + 1], B[o + 2 * K + 2])); } if (!(j & 63)) await respiro(); }
  const estampa = (x, z, A, f) => { const [u, v] = aRejilla(x, z), i0 = Math.max(0, Math.floor((u - A - X0) / PASO)), i1 = Math.min(N, Math.ceil((u + A - X0) / PASO)), j0 = Math.max(0, Math.floor((v - A - Z0) / PASO)), j1 = Math.min(N, Math.ceil((v + A - Z0) / PASO)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) f(j * M + i, X0 + i * PASO - u, Z0 + j * PASO - v); };
  for (const [x, z, R, hondo, labio] of hoyos()) estampa(x, z, R * 2.4, (o, a, b) => { const q = Math.hypot(a, b) / R; if (q > 2.4) return; const l = labio * R; H[o] += q < 1 ? -hondo * R * (1 - q * q) * (1 - 0.25 * q * q) + l * q * q * q * q : l * Math.pow(q, -3.2) * (1 - suave(1.6, 2.4, q)); });
  const F = new Float32Array(M * M); for (let j = 0; j < M; j++) { for (let i = 0; i < M; i++) { const u = X0 + i * PASO, v = Z0 + j * PASO, o = j * M + i; F[o] = H[o] + 0.028 * f1(u, v) + 0.011 * f2(u, v) + 0.004 * f3(u, v); } if (!(j & 31)) await respiro(); }
  // el surco de la manta: medio metro de ancho, liso por dentro, con la ceniza echada a los lados
  { const pts = []; for (let i = 0; i < RASTRO.length - 1; i++) for (let k = 0; k < 24; k++) pts.push(RASTRO[i].map((a, e) => mez(a, RASTRO[i + 1][e], k / 24))); const visto = new Set(); for (const [x, z] of pts) estampa(x, z, 0.72, (o, a, b) => { if (visto.has(o)) return; visto.add(o); const [X, Z] = aMundo(X0 + (o % M) * PASO, Z0 + Math.floor(o / M) * PASO), [d, k] = cercaRastro(X, Z), e = 0.30 + 0.05 * Math.sin(k * 60); F[o] += -0.034 * (1 - suave(e * 0.72, e, d)) + 0.030 * Math.exp(-(((d - e - 0.09) / 0.085) ** 2)); }); await respiro(); }
  return { malla: H, fino: F };
}
/** Altura en un punto del mundo, entre las cuatro de alrededor. */
export function altura(H, x, z) { const M = N + 1, u = lim(((x - CX) * EA[0] + (z - CZ) * EA[1] - X0) / PASO, 0, N - 1e-3), v = lim(((x - CX) * EB[0] + (z - CZ) * EB[1] - Z0) / PASO, 0, N - 1e-3), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * M + i; return (H[o] * (1 - a) + H[o + 1] * a) * (1 - b) + (H[o + M] * (1 - a) + H[o + M + 1] * a) * b; }

/** Hasta qué altura llega la sombra en cada punto: por debajo de `baja` no se ve nada del sol; por encima de `alta`, entero. El sol viene de +v, así que basta con una pasada por columna. */
export function sombras(O, M, paso) {
  const baja = new Float32Array(M * M), alta = new Float32Array(M * M), k0 = Math.tan(SOL_ALTO + SOL_RADIO) * paso, k1 = Math.tan(SOL_ALTO - SOL_RADIO) * paso;
  for (let i = 0; i < M; i++) { let a = -1e3, b = -1e3; for (let j = M - 1; j >= 0; j--) { const o = j * M + i; baja[o] = a; alta[o] = b; const h = O[o]; a = Math.max(a, h) - k0; b = Math.max(b, h) - k1; } } return { baja, alta };
}
/** Cuánto cielo ve cada punto (1, todo): lo que hace que los valles queden más oscuros cuando no hay sol. Una de cada cuatro celdas. */
export const K = N / 4, PK = PASO * 4;
export async function cielos(H, respiro = async () => {}) {
  const M = N + 1, m = K + 1, S = new Float32Array(m * m), h = (i, j) => H[lim(j, 0, K) * 4 * M + lim(i, 0, K) * 4], D = Array.from({ length: 12 }, (_, k) => [Math.cos(k / 12 * 6.2832), Math.sin(k / 12 * 6.2832)]);
  for (let j = 0; j <= K; j++) { for (let i = 0; i <= K; i++) { const y = h(i, j); let s = 0; for (const [c, d] of D) { let t = 0; for (const r of [1, 2, 4, 7, 12, 19]) t = Math.max(t, (h(Math.round(i + c * r), Math.round(j + d * r)) - y) / (r * PK)); s += 1 - t / Math.sqrt(1 + t * t); } S[j * m + i] = s / 12; } if (!(j & 15)) await respiro(); } return S;
}

/** Malla con más triángulos donde hace falta (RTIN), sobre un punto de cada `salto`. `error(x, z)`: cuánto se puede apartar del relieve ahí. Devuelve { P, I } con los vértices ya en el mundo. */
export async function mallar(H, error, respiro = async () => {}, salto = 2) {
  const Q = N / salto, M = Q + 1, F = N + 1, PS = PASO * salto, E = new Float32Array(M * M), T = Q * Q * 2 - 2, P0 = T - Q * Q, A = new Float32Array(M * M); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) A[j * M + i] = H[j * salto * F + i * salto];
  for (let i = T - 1; i >= 0; i--) {
    let id = i + 2, ax = 0, ay = 0, bx = 0, by = 0, cx = 0, cy = 0; if (id & 1) { bx = by = cx = Q; } else { ax = ay = cy = Q; }
    while ((id >>= 1) > 1) { const mx = (ax + bx) >> 1, my = (ay + by) >> 1; if (id & 1) { bx = ax; by = ay; ax = cx; ay = cy; } else { ax = bx; ay = by; bx = cx; by = cy; } cx = mx; cy = my; }
    const mx = (ax + bx) >> 1, my = (ay + by) >> 1, kx = mx + my - ay, ky = my + ax - mx, m = my * M + mx, e = Math.abs((A[ay * M + ax] + A[by * M + bx]) / 2 - A[m]) / error(X0 + mx * PS, Z0 + my * PS); if (e > E[m]) E[m] = e;
    if (i < P0) { const l = ((ay + ky) >> 1) * M + ((ax + kx) >> 1), r = ((by + ky) >> 1) * M + ((bx + kx) >> 1); if (E[l] > E[m]) E[m] = E[l]; if (E[r] > E[m]) E[m] = E[r]; } if (!(i & 65535)) await respiro();
  }
  const lugar = new Int32Array(M * M).fill(-1), P = [], I = [], v = (i, j) => { const o = j * M + i; if (lugar[o] < 0) { lugar[o] = P.length / 3; const [x, z] = aMundo(X0 + i * PS, Z0 + j * PS); P.push(x, A[o], z); } return lugar[o]; };
  const pila = [0, 0, Q, Q, Q, 0, Q, Q, 0, 0, 0, Q]; while (pila.length) { const cy = pila.pop(), cx = pila.pop(), by = pila.pop(), bx = pila.pop(), ay = pila.pop(), ax = pila.pop(), mx = (ax + bx) >> 1, my = (ay + by) >> 1; if (Math.abs(ax - cx) + Math.abs(ay - cy) > 1 && E[my * M + mx] > 1) pila.push(cx, cy, ax, ay, mx, my, bx, by, cx, cy, mx, my); else I.push(v(ax, ay), v(bx, by), v(cx, cy)); }
  const [a, b, c] = [I[0] * 3, I[1] * 3, I[2] * 3]; if ((P[b + 2] - P[a + 2]) * (P[c] - P[a]) - (P[b] - P[a]) * (P[c + 2] - P[a + 2]) < 0) for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } return { P, I };
}

// ——— lo lejano: dunas cada vez más grandes hasta el horizonte ———
export const NL = 1024, LADO_L = 2600;
/** Altura de lo lejano. Hacia el sol, las dunas se quedan bajas para no taparlo. */
export function lejos(x, z) {
  const dx = x - CX, dz = z - CZ, r = Math.hypot(dx, dz), al = (dx * EB[0] + dz * EB[1]) / (r + 1e-3), f = suave(70, 260, r), sol = suave(0.45, 0.95, al), tope = mez(1, 0.42, sol);
  const amp = lim(0.62 + 0.75 * g2(x, z), 0.1, 1.3); let h = dunas(x, z) * (1 - f); h += f * (tren(x, z, 74, 11.5 * amp * tope, g1(x, z), 60) + tren(x + 0.3 * z, z - 0.2 * x, 26, 2.2, g4(x, z), 9, 0.68) * (1 - 0.5 * amp) - 3.5 * tope) + suave(300, 900, r) * (26 * lim(0.35 + 0.8 * g3(x, z)) * tope); return h - r * r / 3.4e6;
}
export async function lejania(respiro = async () => {}, n = NL) { const p = LADO_L / n, H = new Float32Array(n * n); for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) { const [x, z] = aMundo((i + 0.5) * p - LADO_L / 2, (j + 0.5) * p - LADO_L / 2); H[j * n + i] = lejos(x, z); } if (!(j & 15)) await respiro(); } return H; }
export function alturaLejos(H, n, x, z) { const p = LADO_L / n, [U, W] = aRejilla(x, z), u = lim((U + LADO_L / 2) / p - 0.5, 0, n - 1.001), v = lim((W + LADO_L / 2) / p - 0.5, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * n + i; return (H[o] * (1 - a) + H[o + 1] * a) * (1 - b) + (H[o + n] * (1 - a) + H[o + n + 1] * a) * b; }
/** Anillos desde el cuadro de cerca hasta el horizonte, en gajos, para no dibujar los que no se ven. */
export function mallarLejos(H, n, cerca, { gajos = 8, porGajo = 72, anillos = 60 } = {}) {
  const sal = [], w = porGajo + 1; for (let g = 0; g < gajos; g++) { const P = [], I = []; for (let k = 0; k <= anillos; k++) for (let i = 0; i < w; i++) { const a = (g + i / porGajo) / gajos * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), r0 = (LADO / 2 - 0.4) / Math.max(Math.abs(s), Math.abs(c)), r = r0 * Math.pow(1290 / r0, Math.pow(k / anillos, 0.92)), [x, z] = aMundo(s * r, c * r), e = suave(0, 26, r - r0); P.push(x, k === 0 ? altura(cerca, x, z) - 0.05 : mez(r < 130 ? dunas(x, z) : 0, alturaLejos(H, n, x, z), r < 130 ? e : 1), z); if (k && i) { const o = k * w + i; I.push(o - w - 1, o - w, o - 1, o - w, o, o - 1); } }
    const v = (i, e) => P[I[i] * 3 + e]; if ((v(1, 2) - v(0, 2)) * (v(2, 0) - v(0, 0)) - (v(1, 0) - v(0, 0)) * (v(2, 2) - v(0, 2)) < 0) for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } sal.push({ P, I }); } return sal;
}

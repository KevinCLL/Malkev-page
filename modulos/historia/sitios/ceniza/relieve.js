// relieve.js · La forma del polo de Ceniza: un cráter de 60 m con otro montón encima, una grieta con dos recodos y, al fondo, el hoyo donde no ha dado nunca el sol.
// Solo números: funciona igual en la página, en el horno y en las pruebas. Alturas en metros; el sol viene siempre de +Z, a 3° sobre el horizonte.
export const N = 1024, PASO = 0.125, LADO = N * PASO, CX = 0, CZ = -44, X0 = CX - LADO / 2, Z0 = CZ - LADO / 2;
export const SOL_ALTO = 3.0 * Math.PI / 180, SOL_RADIO = 0.65 * Math.PI / 180, SOL = [0, Math.sin(SOL_ALTO), Math.cos(SOL_ALTO)];
const lim = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, suave = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Azar con semilla, igual en todas partes. */
export function dado(s) { s = Math.imul(s | 0, 2654435761) >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const PERM = new Uint8Array(512), GX = new Float32Array(256), GZ = new Float32Array(256); { const r = dado(77); for (let i = 0; i < 256; i++) { PERM[i] = i; const a = r() * Math.PI * 2; GX[i] = Math.cos(a) * 1.5; GZ[i] = Math.sin(a) * 1.5; } for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = PERM[i]; PERM[i] = PERM[j]; PERM[j] = t; } for (let i = 0; i < 256; i++) PERM[i + 256] = PERM[i]; }
/** Ruido suave, más o menos de −1 a 1, sin que se note la cuadrícula. */
export function ruido(x, z) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, U = u * u * u * (u * (u * 6 - 15) + 10), V = v * v * v * (v * (v * 6 - 15) + 10), I = i & 255, J = j & 255, a = PERM[PERM[I] + J], b = PERM[PERM[I + 1] + J], c = PERM[PERM[I] + J + 1], d = PERM[PERM[I + 1] + J + 1];
  const p = GX[a] * u + GZ[a] * v, q = GX[b] * (u - 1) + GZ[b] * v, r = GX[c] * u + GZ[c] * (v - 1), s = GX[d] * (u - 1) + GZ[d] * (v - 1), t = p + (q - p) * U; return t + (r + (s - r) * U - t) * V;
}
/** El mismo ruido girado, para sumar varios sin que se alineen. */
const giro = (k, f) => { const c = Math.cos(k * 2.39996) * f, s = Math.sin(k * 2.39996) * f, ox = k * 17.31, oz = k * 9.77; return (x, z) => ruido(x * c - z * s + ox, x * s + z * c + oz); };
const m1 = giro(1, 0.31), m2 = giro(2, 0.77), m3 = giro(3, 1.83), m4 = giro(4, 3.9), g1 = giro(5, 0.045), g2 = giro(6, 0.13), g3 = giro(7, 0.4), g4 = giro(8, 1.05), g5 = giro(9, 0.4), g6 = giro(10, 1.05), g7 = giro(11, 0.3), g8 = giro(12, 0.11);

// ——— la grieta: por dónde va, lo honda que es y lo ancha (en metros del mundo) ———
export const HOYO = { x: -9.4, z: -34.6, r: 4.1, y: 0 };
export const GRIETA = [ // x, z, hondura, media anchura del suelo
  [12.6, -55.2, -0.2, 2.4], [10.2, -53.6, 0.5, 1.9], [6.6, -51.7, 3.0, 1.35], [1.6, -50.7, 4.3, 1.15], [-2.9, -50.3, 4.9, 1.7], [-1.9, -45.6, 5.0, 1.2], [-0.2, -41.4, 5.15, 1.15], [1.1, -38.2, 5.3, 1.75], [-3.2, -36.6, 5.5, 1.25], [-7.0, -35.2, 5.8, 1.9], [-9.4, -34.6, 6.0, 2.6],
];
/** Lo que hay de un punto a la grieta: distancia al centro, hondura y media anchura ahí. */
export function cercaGrieta(x, z, sal = {}) {
  let mejor = 1e9, D = 0, W = 1, S = 0, s0 = 0; for (let i = 0; i < GRIETA.length - 1; i++) { const a = GRIETA[i], b = GRIETA[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz, t = lim(((x - a[0]) * dx + (z - a[1]) * dz) / l2), px = a[0] + dx * t - x, pz = a[1] + dz * t - z, d = Math.sqrt(px * px + pz * pz), w = a[3] + (b[3] - a[3]) * t, k = d - w * 0.6; if (k < mejor) { mejor = k; D = a[2] + (b[2] - a[2]) * t; W = w; sal.d = d; S = s0 + Math.sqrt(l2) * t; } s0 += Math.sqrt(l2); } sal.D = D; sal.W = W; sal.s = S; return sal;
}

const LOMO = [[4.2, -46.5], [5.4, -43], [6.6, -39.5], [7.1, -36], [6.0, -32.5], [3.6, -30.2]];
/** Por dónde se sube al rellano del sol. */
export const RAMPA = 15.4, HUNDE = 2.2;
/** El cráter grande y el llano, sin los pequeños ni la grieta. */
export function base(x, z) {
  const dx = x - CX, dz = z - CZ, r = Math.sqrt(dx * dx + dz * dz), a = Math.atan2(dx, dz), ca = Math.cos(a), sa = Math.sin(a);
  const R = 30 + 1.3 * ruido(ca * 1.9 + 11, sa * 1.9 + 5) + 0.5 * ruido(ca * 5 + 31, sa * 5 + 9), borde = 0.42 * ruido(ca * 2.6 + 3, sa * 2.6 + 41) + 0.16 * ruido(ca * 9 + 13, sa * 9 + 21), q = r / R;
  // la muesca del borde de la entrada deja pasar un poco más de sol, y por ella se baja
  const muesca = -0.75 * Math.exp(-(((x - 3.4) / 3.2) ** 2)) * (dz > 0 ? suave(0.72, 0.98, q) * (1 - suave(1.06, 1.5, q)) : 0);
  let h; if (q < 1) { const t = lim((q - 0.52) / 0.48), pared = t * t * (1.62 - 0.62 * t) , fondo = -9.4 + 0.5 * g8(x, z) * (1 - t); h = fondo + (borde - fondo) * (0.16 * suave(0, 0.35, t) * t + pared * (1 - 0.16 * t)); }
  else h = borde + (-2.25) * (1 - Math.pow(q, -3.1)) - borde * suave(1, 1.9, q);
  // el rellano de la pared de enfrente, la que ve el sol: ahí se planta la primera bandeja
  const lejos = suave(0.1, -0.55, ca); if (lejos > 0 && q > 0.8 && q < 1.02) { const b = -1.75 + borde * 0.7 - HUNDE * Math.exp(-(((x - RAMPA) / 5.6) ** 2)), k = lejos * suave(0.845, 0.885, q) * (1 - suave(0.945, 0.985, q)); h += (b - h) * k * 0.9; }
  // y el derrubio por el que se sube a él, enfrente de la boca de la grieta
  if (dz < 0 && q > 0.5 && q < 0.92) { const w = Math.exp(-(((x - RAMPA) / 2.9) ** 2)); if (w > 0.004) { const t = lim((q - 0.55) / 0.335), r = -9.3 + (borde * 0.7 + 7.55 - HUNDE) * (t - 0.02 * Math.sin(t * Math.PI * 2)); if (r > h) h += (r - h) * w * (1 - suave(0.885, 0.915, q)); } }
  // el lomo que tapa la piedra 1 desde el borde de levante: sin él bastaría una bandeja
  if (x > -3 && x < 13 && z > -52 && z < -24) { let d = 1e9; for (let i = 0; i < LOMO.length - 1; i++) { const p = LOMO[i], q2 = LOMO[i + 1], ux = q2[0] - p[0], uz = q2[1] - p[1], t = lim(((x - p[0]) * ux + (z - p[1]) * uz) / (ux * ux + uz * uz)); d = Math.min(d, Math.hypot(p[0] + ux * t - x, p[1] + uz * t - z)); } h += 1.9 * Math.exp(-((d / 2.1) ** 2)) * (1 + 0.16 * g3(x, z)); }
  h += muesca; const f = suave(0.2, 0.75, q); return h + 1.55 + f * (0.42 * g1(x, z) + 0.12 * g2(x, z));
}

/** Cráteres pequeños: [x, z, radio, hondura (parte del radio), borde]. */
export function crateritos() {
  const r = dado(20), L = [], libre = (x, z, R) => { const g = cercaGrieta(x, z); return g.d > g.W + 2.6 + R * 1.3 && Math.hypot(x, z - 3) > 3.4 + R * 1.4 && Math.hypot(x - HOYO.x, z - HOYO.z) > HOYO.r + 3 + R; };
  for (let i = 0; i < 900 && L.length < 430; i++) { const R = 0.32 * Math.pow(1 - r() * 0.985, -0.62), x = X0 + 3 + r() * (LADO - 6), z = Z0 + 3 + r() * (LADO - 6), viejo = r(); if (R > 5.2 || !libre(x, z, R)) continue; const d = Math.hypot(x - CX, z - CZ); if (R > 1.4 && d > 23 && d < 36) continue; L.push([x, z, R, 0.34 - 0.24 * viejo, 0.10 - 0.07 * viejo]); }
  for (const [x, z, R] of [[17.5, -13.5, 3.1], [-15, -8, 2.5], [-23.5, -5, 4.4], [6.4, -33.4, 1.9], [-11.8, -53.5, 2.4], [21, -83, 3.6], [-9, -84, 2.7], [31, -20, 5.0], [-37, -47, 4.1]]) L.push([x, z, R, 0.27, 0.07]); return L;
}

/** Todo el relieve de cerca. Devuelve { malla, fino }: la altura por la que se anda y la que lleva además lo menudo. (N + 1)² puntos. */
export async function levantar(respiro = async () => {}) {
  const M = N + 1, H = new Float32Array(M * M), G = {};
  const K = N / 2 + 3, B = new Float32Array(K * K); for (let j = 0; j < K; j++) { for (let i = 0; i < K; i++) B[j * K + i] = base(X0 + (i - 1) * PASO * 2, Z0 + (j - 1) * PASO * 2); if (!(j & 31)) await respiro(); }
  const cr = (a, b, c, d) => (b + c) * 0.5625 - (a + d) * 0.0625; for (let j = 0; j < M; j++) { const J = (j >> 1) + 1, im = j & 1; for (let i = 0; i < M; i++) { const I = (i >> 1) + 1, o = J * K + I; let v; if (!im) v = i & 1 ? cr(B[o - 1], B[o], B[o + 1], B[o + 2]) : B[o]; else if (!(i & 1)) v = cr(B[o - K], B[o], B[o + K], B[o + 2 * K]); else { v = cr(cr(B[o - K - 1], B[o - K], B[o - K + 1], B[o - K + 2]), cr(B[o - 1], B[o], B[o + 1], B[o + 2]), cr(B[o + K - 1], B[o + K], B[o + K + 1], B[o + K + 2]), cr(B[o + 2 * K - 1], B[o + 2 * K], B[o + 2 * K + 1], B[o + 2 * K + 2])); } H[j * M + i] = v; } if (!(j & 63)) await respiro(); }
  for (const [cx, cz, R, hondo, labio] of crateritos()) {
    const A = R * 2.4, i0 = Math.max(0, Math.floor((cx - A - X0) / PASO)), i1 = Math.min(N, Math.ceil((cx + A - X0) / PASO)), j0 = Math.max(0, Math.floor((cz - A - Z0) / PASO)), j1 = Math.min(N, Math.ceil((cz + A - Z0) / PASO));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = X0 + i * PASO - cx, z = Z0 + j * PASO - cz, q = Math.sqrt(x * x + z * z) / R; if (q > 2.4) continue; const l = labio * R; H[j * M + i] += q < 1 ? -hondo * R * (1 - q * q) * (1 - 0.25 * q * q) + l * q * q * q * q : l * Math.pow(q, -3.4) * (1 - suave(1.7, 2.4, q)); }
  } await respiro();
  // la grieta y el hoyo: suelo, un poco de derrubio al pie, pared con estratos y un labio redondeado
  const pared = (D, d, W, an) => { const a = W * 0.5, b = W * 1.12, c = b + an; if (d <= a) return D; if (d < b) return D * (1 - 0.1 * suave(a, b, d)); if (d < c) { const t = (d - b) / an, h = D * 0.9 * (1 - t * (1.28 - 0.28 * t)), e = suave(0.25, 0.9, h) * suave(D * 0.9, D * 0.9 - 0.7, h); return h + 0.15 * Math.sin(h * 5.3 + 1) * e; } return 0; };
  for (let j = 0; j < M; j++) {
    const z = Z0 + j * PASO; if (z < -63 || z > -25) continue;
    for (let i = 0; i < M; i++) {
      const x = X0 + i * PASO; if (x < -22 || x > 21) continue; if (cercaGrieta(x, z, G).d > 7.5 && Math.hypot(x - HOYO.x, z - HOYO.z) > 11) continue;
      const wx = x + 0.6 * g3(x, z) + 0.17 * g4(x, z), wz = z + 0.6 * g5(x, z) + 0.17 * g6(x, z), g = cercaGrieta(wx, wz, G), lad = 0.62 + 0.18 * g7(x, z);
      const p = g.D > 0 ? pared(g.D, g.d, g.W, Math.max(g.D, 0.3) * lad) : 0, dh = Math.hypot(wx - HOYO.x, wz - HOYO.z), q = pared(6.05, dh, HOYO.r * 0.9, 3.7) + (dh < HOYO.r ? 0.10 * (dh / HOYO.r) ** 2 : 0);
      const e = 0.5, k = Math.max(e - Math.abs(p - q), 0) / e, c = Math.max(p, q) + (p > 0 && q > 0 ? k * k * e * 0.25 : 0); if (c > 0) H[j * M + i] -= c - suave(0, 0.8, c) * 0.09 * g4(x, z);
    } if (!(j & 31)) await respiro();
  }
  // lo que se pisa y lo que solo se ve
  const F = new Float32Array(M * M); for (let j = 0; j < M; j++) { const z = Z0 + j * PASO; for (let i = 0; i < M; i++) { const x = X0 + i * PASO, o = j * M + i, m = 0.05 * m1(x, z) + 0.02 * m2(x, z); H[o] += m; F[o] = H[o] + 0.009 * m3(x, z) + 0.005 * m4(x, z); } if (!(j & 31)) await respiro(); }
  return { malla: H, fino: F };
}
/** Altura en un punto, entre las cuatro de alrededor. */
export function altura(H, x, z) { const M = N + 1, u = lim((x - X0) / PASO, 0, N - 1e-3), v = lim((z - Z0) / PASO, 0, N - 1e-3), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * M + i; return (H[o] * (1 - a) + H[o + 1] * a) * (1 - b) + (H[o + M] * (1 - a) + H[o + M + 1] * a) * b; }

/** Hasta qué altura llega la sombra en cada punto: por debajo de `baja` no se ve nada del sol, por encima de `alta` se ve entero. El sol viene de +Z, así que basta con una pasada por columna. */
export function sombras(O, ancho, paso, dist = 1e9) {
  const M = ancho, baja = new Float32Array(M * M), alta = new Float32Array(M * M), k0 = Math.tan(SOL_ALTO + SOL_RADIO) * paso, k1 = Math.tan(SOL_ALTO - SOL_RADIO) * paso;
  for (let i = 0; i < M; i++) { let a = -1e3, b = -1e3; for (let j = M - 1; j >= 0; j--) { const o = j * M + i; baja[o] = a; alta[o] = b; const h = O[o]; a = Math.max(a, h) - k0; b = Math.max(b, h) - k1; } } return { baja, alta };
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
  const lugar = new Int32Array(M * M).fill(-1), P = [], I = [], v = (x, y) => { const o = y * M + x; if (lugar[o] < 0) { lugar[o] = P.length / 3; P.push(X0 + x * PS, A[o], Z0 + y * PS); } return lugar[o]; };
  const pila = [0, 0, Q, Q, Q, 0, Q, Q, 0, 0, 0, Q]; while (pila.length) { const cy = pila.pop(), cx = pila.pop(), by = pila.pop(), bx = pila.pop(), ay = pila.pop(), ax = pila.pop(), mx = (ax + bx) >> 1, my = (ay + by) >> 1; if (Math.abs(ax - cx) + Math.abs(ay - cy) > 1 && E[my * M + mx] > 1) pila.push(cx, cy, ax, ay, mx, my, bx, by, cx, cy, mx, my); else I.push(v(ax, ay), v(bx, by), v(cx, cy)); }
  return { P, I };
}

// ——— la luz que rebota en el trozo de pared que ve el sol, y la escarcha donde no llega ———
export const K = N / 4, PK = PASO * 4;
/** El ojo se hace a la oscuridad mucho más que una pantalla: ahí abajo el rebote se pinta diez veces más fuerte de lo que es. */
export const OJO = 10;
/** Por cada medio metro, cuánta luz le llega de la pared de enfrente (1 = el sol de cara) y cuánta escarcha ha ido cuajando. */
export async function rebote(H, S, respiro = async () => {}) {
  const M = N + 1, m = K + 1, luz = new Float32Array(m * m), hielo = new Float32Array(m * m), B = Array.from({ length: 30 }, () => ({ f: 0, x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0 })), h = (i, j) => H[Math.min(N, j * 4) * M + Math.min(N, i * 4)];
  const nor = (i, j) => { const a = (h(Math.max(i - 1, 0), j) - h(Math.min(i + 1, K), j)) / (2 * PK), b = (h(i, Math.max(j - 1, 0)) - h(i, Math.min(j + 1, K))) / (2 * PK), l = Math.hypot(a, 1, b); return [a / l, 1 / l, b / l]; };
  for (let j = 0; j <= K; j++) for (let i = 0; i <= K; i++) { const x = X0 + i * PK, z = Z0 + j * PK, dx = x - CX, dz = z - CZ, r = Math.hypot(dx, dz); if (r < 23 || r > 32.5 || dz > 2) continue; const n = nor(i, j), y = h(i, j), o = j * 4 * M + i * 4, s = lim((y - S.baja[o]) / (S.alta[o] - S.baja[o] + 1e-3)), f = s * Math.max(0, n[1] * SOL[1] + n[2] * SOL[2]); if (f < 0.01 || n[0] * dx + n[2] * dz > 0) continue; const b = B[Math.min(29, Math.max(0, Math.floor((Math.atan2(dx, -dz) / Math.PI + 0.5) * 30)))]; b.f += f; b.x += x * f; b.y += y * f; b.z += z * f; b.nx += n[0] * f; b.ny += n[1] * f; b.nz += n[2] * f; }
  const L = B.filter(b => b.f > 0.05).map(b => { const l = Math.hypot(b.nx, b.ny, b.nz); return { f: b.f * PK * PK * 0.3 / Math.PI, x: b.x / b.f, y: b.y / b.f + 0.4, z: b.z / b.f, nx: b.nx / l, ny: b.ny / l, nz: b.nz / l }; });
  for (let j = 0; j <= K; j++) {
    for (let i = 0; i <= K; i++) {
      const x = X0 + i * PK, z = Z0 + j * PK, r = Math.hypot(x - CX, z - CZ), o = j * m + i; if (r > 33) { luz[o] = 0.012; continue; } const y = h(i, j) + 0.12, n = nor(i, j); let E = 0;
      for (const l of L) { const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz + 1, d = Math.sqrt(d2), a = (n[0] * dx + n[1] * dy + n[2] * dz) / d, b = -(l.nx * dx + l.ny * dy + l.nz * dz) / d; if (a <= 0 || b <= 0) continue; let v = 1; for (let k = 1; k < 13 && v > 0; k++) { const t = 0.02 * k * k * 0.32 + k * 0.012, px = (x + dx * t - X0) / PK, pz = (z + dz * t - Z0) / PK; v = Math.min(v, 0.5 + (y + dy * t - h(px + 0.5 | 0, pz + 0.5 | 0)) / (0.05 * d * t + 0.1)); } if (v > 0) E += l.f * a * b / d2 * v; }
      const w = suave(31, 33, r); luz[o] = Math.min(E * OJO, 0.04) * (1 - w) + 0.012 * w; const g = cercaGrieta(x, z), c = Math.min(g.d - g.W, Math.hypot(x - HOYO.x, z - HOYO.z) - HOYO.r); hielo[o] = r > 29 ? 0 : lim((1 - suave(0.0002, 0.0019, E)) * suave(9, 1.5, c) * (0.62 + 0.5 * m1(x * 1.7, z * 1.7) + 0.35 * m2(x * 1.3, z * 1.3)) + 0.12 * suave(26, 12, r) * suave(0.1, 0.6, m1(x, z)));
    } if (!(j & 7)) await respiro();
  }
  return { luz, hielo, focos: L };
}

// ——— lo lejano: el llano, los cráteres grandes y las montañas que ve el sol de frente ———
export const NL = 1024, LADO_L = 7200, PL = LADO_L / NL;
const l1 = giro(21, 1 / 1100), l2 = giro(22, 1 / 420), l3 = giro(23, 1 / 170), l4 = giro(24, 1 / 760), l5 = giro(25, 1 / 330), l6 = giro(26, 1 / 140), l7 = giro(27, 1 / 62), l8 = giro(28, 1 / 1500), l9 = giro(29, 1 / 620);
let GRANDES = null; const grandes = () => GRANDES ||= (() => { const r = dado(405), L = []; for (let i = 0; i < 600 && L.length < 150; i++) { const R = 17 * Math.pow(1 - r() * 0.985, -0.72), a = r() * Math.PI * 2, d = 130 + 3300 * Math.sqrt(r()), x = CX + Math.sin(a) * d, z = CZ + Math.cos(a) * d; if (R > 380 || d < 105 + R * 1.9 || (z > CZ && Math.abs(x) < R * 1.4 + 60 && R > 60)) continue; L.push([x, z, R, 0.24 - 0.13 * r(), 0.07 - 0.04 * r()]); } return L; })();
/** Altura de lo lejano, sin los cráteres grandes. */
export function lejos(x, z) {
  const dx = x - CX, dz = z - CZ, r = Math.hypot(dx, dz), ca = dz / (r + 1e-3), f = suave(75, 420, r); let h = r < 520 ? (base(x, z)) * (1 - suave(300, 520, r)) - 0.7 * suave(300, 520, r) : -0.7; h += f * (9 * l1(x, z) + 5 * l2(x, z) + 2.2 * l3(x, z) + 0.7 * l6(z, x));
  const lado = 0.17 + 0.83 * suave(0.05, -0.72, ca), m = suave(620, 2100, r) * lado; if (m > 0.002) { const wx = x + 150 * l9(z, x), wz = z + 150 * l4(x, z), a = lim(0.52 + 0.62 * l8(wx, wz)), b = l9(wx + 400, wz), c = l5(wx, wz), e = a * a * (3 - 2 * a), cresta = 1 - Math.abs(l4(wz, wx)); h += m * (430 * e * (0.62 + 0.38 * cresta) + 105 * a * b + 46 * a * c + 13 * a * l3(x, z) + 5 * a * l6(x, z) + 1.6 * a * l7(x, z)); }
  if (ca > 0.2) h = Math.min(h, 1 + r * 0.016 + (h > 1 + r * 0.016 ? (h - 1 - r * 0.016) * 0.12 : 0)); return h - r * r / 5.3e6;
}
export async function lejania(respiro = async () => {}, n = NL) {
  const p = LADO_L / n, x0 = CX - LADO_L / 2, z0 = CZ - LADO_L / 2, H = new Float32Array(n * n); for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) H[j * n + i] = lejos(x0 + (i + 0.5) * p, z0 + (j + 0.5) * p); if (!(j & 15)) await respiro(); }
  for (const [cx, cz, R, hondo, labio] of grandes()) { const A = R * 2.4, i0 = Math.max(0, Math.floor((cx - A - x0) / p)), i1 = Math.min(n - 1, Math.ceil((cx + A - x0) / p)), j0 = Math.max(0, Math.floor((cz - A - z0) / p)), j1 = Math.min(n - 1, Math.ceil((cz + A - z0) / p)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) H[j * n + i] += tazon((x0 + (i + 0.5) * p - cx) / R, (z0 + (j + 0.5) * p - cz) / R, R, hondo, labio); } return H;
}
function tazon(x, z, R, hondo, labio) { const q = Math.sqrt(x * x + z * z); if (q > 2.4) return 0; const l = labio * R; return q < 1 ? -hondo * R * (1 - q * q) * (1 - 0.25 * q * q) + l * q * q * q * q : l * Math.pow(q, -3.4) * (1 - suave(1.7, 2.4, q)); }
export function alturaLejos(H, n, x, z) { const p = LADO_L / n, u = lim((x - CX + LADO_L / 2) / p - 0.5, 0, n - 1.001), v = lim((z - CZ + LADO_L / 2) / p - 0.5, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, o = j * n + i; return (H[o] * (1 - a) + H[o + 1] * a) * (1 - b) + (H[o + n] * (1 - a) + H[o + n + 1] * a) * b; }
/** Anillos desde el cuadro de cerca hasta el horizonte: más finos por el lado de las montañas. En gajos, para no dibujar los que no se ven. */
export function mallarLejos(H, n, cerca, { gajos = 8, porGajo = 64, anillos = 52 } = {}) {
  const sal = []; for (let g = 0; g < gajos; g++) { const medio = Math.cos((g + 0.5) / gajos * Math.PI * 2), corte = medio < 0.5 ? porGajo : porGajo >> 1, P = [], I = [], w = corte + 1; for (let k = 0; k <= anillos; k++) for (let i = 0; i < w; i++) { const a = (g + i / corte) / gajos * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), r0 = (LADO / 2 - 0.6) / Math.max(Math.abs(s), Math.abs(c)), r = r0 * Math.pow(3560 / r0, Math.pow(k / anillos, 0.9)), x = CX + s * r, z = CZ + c * r, e = suave(0, 70, r - r0); P.push(x, k === 0 ? altura(cerca, x, z) - 0.06 : alturaLejos(H, n, x, z) * e + (r < 330 ? base(x, z) : 0) * (1 - e), z); if (k && i) { const o = k * w + i; I.push(o - w - 1, o - 1, o - w, o - w, o - 1, o); } } sal.push({ P, I }); } return sal;
}

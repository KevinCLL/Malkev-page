// forma.js · El núcleo del cometa: dos bultos de hielo y polvo pegados por el cuello, cuatrocientos metros de punta a punta.
// Solo números. La superficie es una distancia al centro para cada dirección, guardada en las seis caras de un cubo: así se le puede dar la vuelta andando y nada se cae.
// Ejes: +Y es arriba en la entrada y −Z va hacia el otro bulto. El sol da vueltas alrededor del eje X: sale por −Z, pasa por encima y se pone por +Z.
import { dado } from '../ceniza/relieve.js';

export const Q = 256, M = Q + 1, A = [0, 0, 85], RA = 120, B = [0, 10, -95], RB = 100, G = 0.196;
const lim = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, suave = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mez = (a, b, t) => a + (b - a) * t;

// ——— ruido de gradiente en tres dimensiones ———
const PE = new Uint8Array(1024), GR = new Float32Array(768); { const r = dado(1004); for (let i = 0; i < 256; i++) { PE[i] = i; const z = r() * 2 - 1, a = r() * 6.2831853, q = Math.sqrt(1 - z * z); GR[i * 3] = q * Math.cos(a) * 1.55; GR[i * 3 + 1] = q * Math.sin(a) * 1.55; GR[i * 3 + 2] = z * 1.55; } for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = PE[i]; PE[i] = PE[j]; PE[j] = t; } for (let i = 256; i < 1024; i++) PE[i] = PE[i & 255]; }
export function ruido3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k, U = u * u * u * (u * (u * 6 - 15) + 10), V = v * v * v * (v * (v * 6 - 15) + 10), W = w * w * w * (w * (w * 6 - 15) + 10), a = PE[i & 255] + (j & 255), b = PE[(i & 255) + 1] + (j & 255), K = k & 255;
  const g = (h, x, y, z) => { h = PE[h] * 3; return GR[h] * x + GR[h + 1] * y + GR[h + 2] * z; }, aa = PE[a] + K, ab = PE[a + 1] + K, ba = PE[b] + K, bb = PE[b + 1] + K;
  const p = g(aa, u, v, w), q = g(ba, u - 1, v, w), r = g(ab, u, v - 1, w), s = g(bb, u - 1, v - 1, w), P = g(aa + 1, u, v, w - 1), R = g(ba + 1, u - 1, v, w - 1), S = g(ab + 1, u, v - 1, w - 1), T = g(bb + 1, u - 1, v - 1, w - 1), e = p + (q - p) * U, f = r + (s - r) * U, m = P + (R - P) * U, n = S + (T - S) * U, c = e + (f - e) * V; return c + (m + (n - m) * V - c) * W;
}

// ——— hacia dónde se cae: lo que tiran los dos bultos ———
const KA = RA ** 3, KB = RB ** 3;
/** Deja en `s` la vertical (hacia arriba) en un punto. */
export function vertical(x, y, z, s = [0, 1, 0]) { const ax = x - A[0], ay = y - A[1], az = z - A[2], bx = x - B[0], by = y - B[1], bz = z - B[2], a = KA / Math.pow(ax * ax + ay * ay + az * az + 900, 1.5), b = KB / Math.pow(bx * bx + by * by + bz * bz + 900, 1.5), X = ax * a + bx * b, Y = ay * a + by * b, Z = az * a + bz * b, l = 1 / Math.hypot(X, Y, Z); s[0] = X * l; s[1] = Y * l; s[2] = Z * l; return s; }
export const hondura = (x, y, z) => KA / Math.sqrt((x - A[0]) ** 2 + (y - A[1]) ** 2 + (z - A[2]) ** 2 + 900) + KB / Math.sqrt((x - B[0]) ** 2 + (y - B[1]) ** 2 + (z - B[2]) ** 2 + 900);

// ——— la superficie ———
const AA = A[0] ** 2 + A[1] ** 2 + A[2] ** 2 - RA * RA, BB = B[0] ** 2 + B[1] ** 2 + B[2] ** 2 - RB * RB;
// tajos: cada bulto está partido por unos cuantos planos, como un canto que se ha roto muchas veces. Salen llanos por los que saltar y aristas que cortan el cielo.
const TAJOS = [[], []]; { const r = dado(77); for (const [i, C, R0, n, sg] of [[0, A, RA, 13, 1], [1, B, RB, 12, -1]]) { const L = []; for (let k = 0; k < 900 && L.length < n; k++) { const z = r() * 2 - 1, a = r() * 6.2831853, q = Math.sqrt(1 - z * z), u = [q * Math.cos(a), q * Math.sin(a), z]; if (u[2] * sg < -0.42 || L.some(v => v[0] * u[0] + v[1] * u[1] + v[2] * u[2] > 0.70)) continue; L.push([...u, R0 * mez(0.80, 0.925, r()) + u[0] * C[0] + u[1] * C[1] + u[2] * C[2]]); } TAJOS[i] = L; } }
const mini = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0); return Math.min(a, b) - h * h / (4 * k); };
/** Los dos bultos tallados, soldados por el cuello. */
export function bultos(x, y, z) {
  const a = x * A[0] + y * A[1] + z * A[2], b = x * B[0] + y * B[1] + z * B[2]; let s = a + Math.sqrt(a * a - AA), t = b + Math.sqrt(b * b - BB); for (const P of TAJOS[0]) { const c = x * P[0] + y * P[1] + z * P[2]; if (c > 0.05) s = mini(s, P[3] / c, 7); } for (const P of TAJOS[1]) { const c = x * P[0] + y * P[1] + z * P[2]; if (c > 0.05) t = mini(t, P[3] / c, 6); }
  const k = Math.max(22 - Math.abs(s - t), 0); return Math.max(s, t) + k * k / 88;
}
/** Un farallón que serpentea: de un lado se está nueve metros más alto que del otro. `sal[2]`, dónde está la pared; `sal[3]`, si se está abajo. */
export const corte = (X, Y, Z) => ruido3(X / 74 + 1.7, Y / 74 + 4.1, Z / 74 - 2.3) + 0.10 * ruido3(X / 13, Y / 13 + 3.3, Z / 13) - 0.04;
/** Las lomas grandes, con sus escalones y sus farallones. */
function lomas(X, Y, Z) { let a = 4.6 * ruido3(X / 53 + 3.1, Y / 53, Z / 53) + 2.4 * ruido3(X / 24, Y / 24 + 9.4, Z / 24); const m = suave(-0.05, 0.25, ruido3(X / 71 + 7.7, Y / 71, Z / 71 + 2.2)); if (m > 0.001) { const T = 3.1, q = a / T, i = Math.floor(q); a = mez(a, T * (i + suave(0.02, 0.17, q - i) + 0.12 * (q - i)), m); } const c = corte(X, Y, Z); return a + 8.5 * (suave(-0.022, 0.022, c) - 0.5) + 1.6 * suave(0.16, 0.0, Math.abs(c)) * (c > 0 ? 1 : -0.4); }
const PLANOS = [], POZOS = [];
/** Punto del suelo (sin lo menudo) en la dirección que va de `c` hacia (x, y, z). */
function ancla(c, x, y, z) { let px = c[0] + x, py = c[1] + y, pz = c[2] + z, l = Math.hypot(px, py, pz); px /= l; py /= l; pz /= l; const r0 = bultos(px, py, pz), r = r0 + lomas(px * r0, py * r0, pz * r0); return [px * r, py * r, pz * r]; }
const plano = (id, p, r, w, baja = 0) => { const u = vertical(...p); for (let k = 0; k < 3; k++) p[k] -= u[k] * baja; PLANOS.push({ id, p, u, r, w, k: p[0] * u[0] + p[1] * u[1] + p[2] * u[2] }); return p; };
{ // la entrada: donde caer es caer hacia −Y exactamente
  let a = 0, b = 0.6; for (let i = 0; i < 40; i++) { const m = (a + b) / 2, p = ancla(A, 0, RA * Math.cos(m), -RA * Math.sin(m)); if (vertical(...p)[2] > 0) a = m; else b = m; } const m = (a + b) / 2; plano('entrada', ancla(A, 0, RA * Math.cos(m), -RA * Math.sin(m)), 6.5, 11);
}
/** Centro del cometa, en el mundo: la entrada cae en el origen. */
export const CENTRO = PLANOS[0].p.map(v => -v);
plano('charca', ancla([0, 0, -17], 14, 63, 2), 10.5, 5, 1.6); plano('cresta', ancla(B, -26, 96, -8), 3.2, 6, -1.2); plano('punta', ancla(B, 6, 14, -99), 4.2, 7); 
{ // el alba: donde la vertical es justo la del eje de giro, y el sol rueda por el horizonte sin salir ni ponerse
  let y = 6, z = 24, p = null; for (let i = 0; i < 60; i++) { p = ancla(B, 97, y, z); const u = vertical(...p); y -= u[1] * 55; z -= u[2] * 55; } plano('alba', p, 17, 10, 0.6);
}
// los pozos de los géiseres: [id, dirección desde el bulto, radio, hondura, hacia dónde sopla]
const AL = PLANOS.find(p => p.id === 'alba').p; for (const [id, c, d, r, h] of [['campo1', A, [31, 101, -56], 5.6, 3.6], ['campo2', A, [49, 88, -64], 4.2, 2.8], ['campo3', A, [22, 90, -76], 4.8, 3.2], ['campo4', A, [58, 98, -38], 3.6, 2.4], ['campo5', A, [44, 76, -81], 3.8, 2.6], ['campo6', A, [12, 104, -58], 3.2, 2.0], ['cuello', [0, 0, -17], [-17, 60, -12], 4.6, 3.0], ['cima', B, [30, 92, -22], 4.8, 3.2], ['proa', B, [35, -5, -91], 4.8, 3.0], ['orilla', B, [85, -32, -38], 4.6, 2.9], ['regreso', [0, 0, 0], [AL[0], AL[1] + 38, AL[2] - 14], 4.6, 2.9]]) { const p = ancla(c, ...d); POZOS.push({ id, p, u: vertical(...p), r, h }); }
/** Distancia al centro en una dirección, con todo. `sal`, si se da, recibe [polvo 0..1, hielo 0..1]. */
export function talla(x, y, z, sal = null) {
  const r0 = bultos(x, y, z), X = x * r0, Y = y * r0, Z = z * r0; let a = lomas(X, Y, Z); const hon = suave(20900, 22900, hondura(X, Y, Z)), e = ruido3(X / 5.1 + 2, Y / 5.1, Z / 5.1), n1 = ruido3(X / 31 + 5.5, Y / 31, Z / 31) + 0.22 * e, co = corte(X, Y, Z), pared = 1 - suave(0.018, 0.045, Math.abs(co)), polvo = lim(suave(0.0, 0.26, n1) * 0.7 + hon * 0.6 + suave(0.0, -0.10, co) * suave(-0.42, -0.12, co) * 0.55) * (1 - pared), q = 1 - polvo * 0.93;
  const c = ruido3(X / 12.5, Y / 12.5, Z / 12.5 + 4); let r = r0 + a + q * ((Math.abs(c) - 0.24) * 2.9 + 0.62 * e) + (1 - q) * 0.10 * e, hielo = pared * suave(-0.25, 0.15, c + 0.4 * e);
  for (const P of POZOS) { const dx = X + x * a - P.p[0], dy = Y + y * a - P.p[1], dz = Z + z * a - P.p[2], s = Math.sqrt(dx * dx + dy * dy + dz * dz) / P.r; if (s > 2.2) continue; const w = s + 0.10 * e; r += -P.h * (1 - suave(0.55, 0.96, w)) + 0.55 * suave(0.75, 1.06, w) * (1 - suave(1.1, 2.1, w)) - P.h * 0.35 * (1 - suave(0, 0.26, w)); hielo = Math.max(hielo, 1 - suave(0.62, 1.12, w)); }
  let llano = 0; for (const P of PLANOS) { const co = x * P.u[0] + y * P.u[1] + z * P.u[2]; if (co < 0.2) continue; const t = P.k / co, dx = x * t - P.p[0], dy = y * t - P.p[1], dz = z * t - P.p[2], s = Math.sqrt(dx * dx + dy * dy + dz * dz); if (s > P.r + P.w || t < 0) continue; const k = 1 - suave(P.r, P.r + P.w, s + (P.id === 'charca' ? 1.6 * e : 0)); r = mez(r, t + (P.id === 'charca' ? 0 : P.id === 'alba' ? (1.52 * suave(8, 16.5, s) + 0.55 * e * suave(6, 15, s) + 0.5 * n1 * suave(10, 17, s)) / co : 0.05 * e), k); llano = Math.max(llano, k); if (P.id === 'charca') hielo = Math.max(hielo, suave(0.75, 0.97, k) * 2); }
  if (sal) { sal[0] = Math.max(polvo * (1 - hielo), llano * (hielo > 0.5 ? 0 : 0.8)); sal[1] = hielo; } return r;
}
export { PLANOS, POZOS };

// ——— las seis caras ———
/** Dirección (sin normalizar) de un punto de la cara `f`, con s y t de −1 a 1, como las pide un cubo de OpenGL. */
export function hacia(f, s, t, d) { switch (f) { case 0: d[0] = 1; d[1] = -t; d[2] = -s; break; case 1: d[0] = -1; d[1] = -t; d[2] = s; break; case 2: d[0] = s; d[1] = 1; d[2] = t; break; case 3: d[0] = s; d[1] = -1; d[2] = -t; break; case 4: d[0] = s; d[1] = -t; d[2] = 1; break; default: d[0] = -s; d[1] = -t; d[2] = -1; } return d; }
/** Distancia al centro en cualquier dirección, entre las cuatro de alrededor. */
export function radio(R, x, y, z) {
  const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z); let f, s, t, m; if (ax >= ay && ax >= az) { m = ax; if (x > 0) { f = 0; s = -z; } else { f = 1; s = z; } t = -y; } else if (ay >= az) { m = ay; s = x; if (y > 0) { f = 2; t = z; } else { f = 3; t = -z; } } else { m = az; t = -y; if (z > 0) { f = 4; s = x; } else { f = 5; s = -x; } }
  const u = (s / m + 1) * 0.5 * Q, v = (t / m + 1) * 0.5 * Q, i = u >= Q ? Q - 1 : u | 0, j = v >= Q ? Q - 1 : v | 0, a = u - i, b = v - j, H = R[f], o = j * M + i; return (H[o] * (1 - a) + H[o + 1] * a) * (1 - b) + (H[o + M] * (1 - a) + H[o + M + 1] * a) * b;
}
/** Lo mismo, pero en el triángulo que se dibuja: por aquí se pisa. Mientras no haya malla, da `radio`. */
export function piso(R, x, y, z) {
  if (!R.parte) return radio(R, x, y, z); const px = Math.abs(x), py = Math.abs(y), pz = Math.abs(z); let f, s, t, m; if (px >= py && px >= pz) { m = px; if (x > 0) { f = 0; s = -z; } else { f = 1; s = z; } t = -y; } else if (py >= pz) { m = py; s = x; if (y > 0) { f = 2; t = z; } else { f = 3; t = -z; } } else { m = pz; t = -y; if (z > 0) { f = 4; s = x; } else { f = 5; s = -x; } }
  const u = (s / m + 1) * 0.5 * Q, v = (t / m + 1) * 0.5 * Q, P = R.parte[f]; let ax = 0, ay = 0, bx = Q, by = Q, cx = Q, cy = 0; if (v > u) { ax = ay = Q; bx = by = cx = 0; cy = Q; }
  while (Math.abs(ax - cx) + Math.abs(ay - cy) > 1) { const mx = (ax + bx) >> 1, my = (ay + by) >> 1; if (!P[my * M + mx]) break; if ((u - mx) * (bx - ax) + (v - my) * (by - ay) > 0) { ax = bx; ay = by; bx = cx; by = cy; } else { bx = ax; by = ay; ax = cx; ay = cy; } cx = mx; cy = my; }
  const H = R[f]; hacia(f, ax / Q * 2 - 1, ay / Q * 2 - 1, D0); hacia(f, bx / Q * 2 - 1, by / Q * 2 - 1, D1); hacia(f, cx / Q * 2 - 1, cy / Q * 2 - 1, D2); for (const [D, o] of [[D0, ay * M + ax], [D1, by * M + bx], [D2, cy * M + cx]]) { const k = H[o] / Math.sqrt(D[0] * D[0] + D[1] * D[1] + D[2] * D[2]); D[0] *= k; D[1] *= k; D[2] *= k; }
  const e0 = D1[0] - D0[0], e1 = D1[1] - D0[1], e2 = D1[2] - D0[2], g0 = D2[0] - D0[0], g1 = D2[1] - D0[1], g2 = D2[2] - D0[2], n0 = e1 * g2 - e2 * g1, n1 = e2 * g0 - e0 * g2, n2 = e0 * g1 - e1 * g0; return (n0 * D0[0] + n1 * D0[1] + n2 * D0[2]) / (n0 * x + n1 * y + n2 * z) * Math.sqrt(x * x + y * y + z * z);
}
const D0 = [0, 0, 0], D1 = [0, 0, 0], D2 = [0, 0, 0];
export async function levantar(respiro = async () => {}) {
  const R = [], T = [], d = [0, 0, 0], sal = [0, 0]; for (let f = 0; f < 6; f++) { const H = new Float32Array(M * M), C = new Float32Array(M * M * 2); for (let j = 0; j < M; j++) { for (let i = 0; i < M; i++) { hacia(f, i / Q * 2 - 1, j / Q * 2 - 1, d); const l = 1 / Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]), o = j * M + i; H[o] = talla(d[0] * l, d[1] * l, d[2] * l, sal); C[o * 2] = sal[0]; C[o * 2 + 1] = sal[1]; } if (!(j & 7)) await respiro(); } R.push(H); T.push(C); } return { R, T };
}

/** Las normales en cada punto de la rejilla. */
export async function normales(R, respiro = async () => {}) {
  const N = [], d = [0, 0, 0], e = 2 / Q, p = new Float32Array(12); for (let f = 0; f < 6; f++) { const H = R[f], n = new Float32Array(M * M * 3); for (let j = 0; j < M; j++) { for (let i = 0; i < M; i++) {
    const s = i * e - 1, t = j * e - 1, dentro = i > 0 && j > 0 && i < Q && j < Q; for (let k = 0; k < 4; k++) { const di = k === 0 ? -1 : k === 1 ? 1 : 0, dj = k === 2 ? -1 : k === 3 ? 1 : 0; hacia(f, s + di * e, t + dj * e, d); const l = 1 / Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]), r = dentro ? H[(j + dj) * M + i + di] : radio(R, d[0], d[1], d[2]); p[k * 3] = d[0] * l * r; p[k * 3 + 1] = d[1] * l * r; p[k * 3 + 2] = d[2] * l * r; }
    const ax = p[3] - p[0], ay = p[4] - p[1], az = p[5] - p[2], bx = p[9] - p[6], by = p[10] - p[7], bz = p[11] - p[8]; let x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx; hacia(f, s, t, d); const g = (x * d[0] + y * d[1] + z * d[2] < 0 ? -1 : 1) / (Math.hypot(x, y, z) || 1), o = (j * M + i) * 3; n[o] = x * g; n[o + 1] = y * g; n[o + 2] = z * g;
  } if (!(j & 15)) await respiro(); } N.push(n); } return N;
}

/** Cuándo le sale y cuándo se le pone el sol a cada punto: la mitad del día (un vector unidad en el plano YZ) y media duración, en radianes. Con eso las sombras del relieve son exactas a cualquier hora. */
export async function dias(R, N, respiro = async () => {}) {
  const D = [], d = [0, 0, 0], PASOS = [1.0, 1.5, 2.2, 3.2, 4.6, 6.6, 9.4, 13.4, 19, 27, 38, 54, 76, 107, 150, 205]; for (let f = 0; f < 6; f++) { const H = R[f], n = N[f], S = new Float32Array(M * M * 4); for (let j = 0; j < M; j++) { for (let i = 0; i < M; i++) {
    hacia(f, i / Q * 2 - 1, j / Q * 2 - 1, d); const l = 1 / Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]), o = j * M + i, r = H[o] + 0.05, x = d[0] * l * r, y = d[1] * l * r, z = d[2] * l * r; let uy = n[o * 3 + 1] * 0.55 + d[1] * l * 0.45, uz = n[o * 3 + 2] * 0.55 + d[2] * l * 0.45; const m = Math.hypot(uy, uz) || 1; uy /= m; uz /= m; if ((x - AL[0]) ** 2 + (y - AL[1]) ** 2 + (z - AL[2]) ** 2 < 2100) { polo(R, x, y, z, S, o * 4); continue; } const ey = -uz, ez = uy, W = [0, 0];
    for (let k = 0; k < 2; k++) { const g = k ? -1 : 1; let t = -1e3; for (const s of PASOS) { const Y = y + ey * s * g, Z = z + ez * s * g, L = Math.sqrt(x * x + Y * Y + Z * Z), q = radio(R, x, Y, Z) / L, vy = Y * q - y, vz = Z * q - z, a = vy * uy + vz * uz, b = (vy * ey + vz * ez) * g; if (b > 0.2) { const T = a / b; if (T > t) t = T; } } W[k] = Math.atan(t); }
    // W: lo que se levanta el horizonte a cada lado. El sol va de −Z hacia +Y: la fase crece
    const fu = Math.atan2(uy, -uz), signo = ey * Math.cos(fu) + ez * Math.sin(fu) > 0 ? 1 : -1, mas = signo > 0 ? W[0] : W[1], menos = signo > 0 ? W[1] : W[0], medio = fu + (menos - mas) / 2, w = Math.PI / 2 - (mas + menos) / 2; S[o * 4] = Math.cos(medio); S[o * 4 + 1] = Math.sin(medio); S[o * 4 + 2] = w; S[o * 4 + 3] = 1 - lim((W[0] + W[1]) / 2.4 + 0.05);
  } if (!(j & 7)) await respiro(); } D.push(S); } return D;
}

/** Alrededor del eje de giro no hay mediodía: el sol rueda por el horizonte. Se mira en redondo, sin salir del plano por el que va, y se guarda el tramo de cielo más ancho. */
const RONDA = 40, CO = Array.from({ length: RONDA }, (_, i) => [Math.cos(i / RONDA * 6.2831853), Math.sin(i / RONDA * 6.2831853)]), LEJOS = [0.7, 1.3, 2.2, 3.4, 5, 7, 9.5, 13, 17, 22, 29, 40, 60, 95, 140], ve = new Uint8Array(RONDA);
function polo(R, x, y, z, S, o) {
  x += 0.12; let hay = 0; for (let i = 0; i < RONDA; i++) { const c = CO[i]; ve[i] = 1; for (const t of LEJOS) { const Y = y + c[1] * t, Z = z - c[0] * t, l = Math.sqrt(x * x + Y * Y + Z * Z); if (radio(R, x, Y, Z) > l) { ve[i] = 0; break; } } hay += ve[i]; }
  let mejor = 0, donde = 0; if (hay === RONDA) { mejor = RONDA; } else for (let i = 0; i < RONDA; i++) { if (!ve[i] || ve[(i + RONDA - 1) % RONDA]) continue; let n = 1; while (ve[(i + n) % RONDA]) n++; if (n > mejor) { mejor = n; donde = i; } }
  const f = (donde + (mejor - 1) / 2) / RONDA * 6.2831853; S[o] = Math.cos(f); S[o + 1] = Math.sin(f); S[o + 2] = mejor === RONDA ? 3.4 : (mejor - 0.5) / RONDA * Math.PI; S[o + 3] = 0.62 + 0.3 * hay / RONDA;
}

/** ¿Se ve `q` desde `p`? Los dos, sin el centro sumado. Solo tapa el suelo, no las rocas. */
export function alcanza(R, px, py, pz, qx, qy, qz) {
  let dx = qx - px, dy = qy - py, dz = qz - pz; const L = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= L; dy /= L; dz /= L; let t = 1.2; for (let k = 0; k < 120; k++) { if (t > L - 1) return true; const x = px + dx * t, y = py + dy * t, z = pz + dz * t, h = Math.sqrt(x * x + y * y + z * z) - radio(R, x, y, z); if (h < -0.6) return false; t += Math.max(0.9, h * 0.55); } return true;
}
/** Qué trozos asoman por encima del horizonte. De cada uno se miran los puntos más altos, uno por casilla: si no se ve ninguno, no se ve nada de él. Son unos rayos por fotograma; solo se miran todos de golpe al aparecer en otro sitio. */
export function crearHorizonte(R, trozos) {
  const C = 5 * 5, d = [0, 0, 0]; for (const t of trozos) { const P = t.o.geometry.attributes.position.array, casillas = new Map(); for (let i = 0; i < P.length; i += 3) {
    const x = P[i] - CENTRO[0], y = P[i + 1] - CENTRO[1], z = P[i + 2] - CENTRO[2], ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z), l = x * x + y * y + z * z; let f, s, v, m; if (ax >= ay && ax >= az) { f = x > 0 ? 0 : 1; m = ax; s = z; v = y; } else if (ay >= az) { f = y > 0 ? 2 : 3; m = ay; s = x; v = z; } else { f = z > 0 ? 4 : 5; m = az; s = x; v = y; }
    const k = (f * 64 + Math.floor((s / m + 1) * 0.4999 * C)) * 64 + Math.floor((v / m + 1) * 0.4999 * C), q = casillas.get(k); if (!q || q[3] < l) casillas.set(k, [x, y, z, l]); }
    t.altos = new Float32Array(casillas.size * 3); let n = 0; for (const q of casillas.values()) { const k = 1 + 2.4 / Math.sqrt(q[3]); t.altos[n++] = q[0] * k; t.altos[n++] = q[1] * k; t.altos[n++] = q[2] * k; } t.ultimo = 0; }
  const ve = (t, x, y, z) => { const A = t.altos, n = A.length; for (let i = 0; i < n; i += 3) { const j = (t.ultimo + i) % n; if (alcanza(R, x, y, z, A[j], A[j + 1], A[j + 2])) { t.ultimo = j; return true; } } return false; };
  let i = 0, ax = 1e9, ay = 0, az = 0; return { ve, mira(p) { const x = p.x - CENTRO[0], y = p.y - CENTRO[1], z = p.z - CENTRO[2], n = Math.hypot(x - ax, y - ay, z - az) > 3 ? trozos.length : Math.ceil(trozos.length / 8); ax = x; ay = y; az = z; for (let k = 0; k < n; k++) { i = (i + 1) % trozos.length; const t = trozos[i], c = t.c; t.o.visible = Math.hypot(c.x - p.x, c.y - p.y, c.z - p.z) < t.r + 6 || ve(t, x, y, z); } } };
}

/** El mismo punto del borde, visto desde cada una de las dos caras que lo comparten: parejas [cara, punto, cara, punto]. */
function costuras() { const de = new Map(), d = [0, 0, 0], L = []; for (let f = 0; f < 6; f++) for (let n = 0; n < 4; n++) for (let k = 1; k < Q; k++) { const i = n === 0 ? 0 : n === 1 ? Q : k, j = n === 2 ? 0 : n === 3 ? Q : k; hacia(f, i / Q * 2 - 1, j / Q * 2 - 1, d); const c = d.map(v => Math.round(v * Q)).join(), o = j * M + i, q = de.get(c); if (q) L.push(q[0], q[1], f, o); else de.set(c, [f, o]); } return L; }
/** Malla con más triángulos donde hace falta, hasta `tope`. Donde se juntan dos caras parten las dos por los mismos puntos, y así casan. Devuelve, por cada trozo, sus puntos y sus triángulos, ya en el mundo. A partir de aquí, `piso` da la altura exacta de lo que se ve. */
export async function mallar(R, tope = 170000, corte = 5, respiro = async () => {}) {
  const Es = [], T = Q * Q * 2, X = new Float32Array(M * M * 3), d = [0, 0, 0], puntos = [], cose = costuras(); for (let f = 0; f < 6; f++) { const H = R[f], V = new Float32Array(M * M * 3); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { hacia(f, i / Q * 2 - 1, j / Q * 2 - 1, d); const o = j * M + i, r = H[o] / Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]); V[o * 3] = d[0] * r; V[o * 3 + 1] = d[1] * r; V[o * 3 + 2] = d[2] * r; } puntos.push(V); Es.push(new Float32Array(M * M)); }
  // de los triángulos pequeños a los grandes, las seis caras a la vez
  for (let nivel = T / 2; nivel > 1; nivel >>= 1) { for (let f = 0; f < 6; f++) { const E = Es[f], V = puntos[f]; for (let n = nivel; n < nivel * 2; n++) {
    let id = n, ax = 0, ay = 0, bx = 0, by = 0, cx = 0, cy = 0; if (id & 1) { bx = by = cx = Q; } else { ax = ay = cy = Q; }
    while ((id >>= 1) > 1) { const mx = (ax + bx) >> 1, my = (ay + by) >> 1; if (id & 1) { bx = ax; by = ay; ax = cx; ay = cy; } else { ax = bx; ay = by; bx = cx; by = cy; } cx = mx; cy = my; }
    const mx = (ax + bx) >> 1, my = (ay + by) >> 1, kx = mx + my - ay, ky = my + ax - mx, m = my * M + mx, a = (ay * M + ax) * 3, b = (by * M + bx) * 3, qx = (V[a] + V[b]) / 2, qy = (V[a + 1] + V[b + 1]) / 2, qz = (V[a + 2] + V[b + 2]) / 2, e = Math.abs(Math.sqrt(qx * qx + qy * qy + qz * qz) - radio(R, qx, qy, qz)); if (e > E[m]) E[m] = e;
    if (nivel < T / 2) { const l = ((ay + ky) >> 1) * M + ((ax + kx) >> 1), r = ((by + ky) >> 1) * M + ((bx + kx) >> 1); if (E[l] > E[m]) E[m] = E[l]; if (E[r] > E[m]) E[m] = E[r]; } } if (nivel > 8000) await respiro(); }
    for (let k = 0; k < cose.length; k += 4) { const A = Es[cose[k]], B = Es[cose[k + 2]], a = cose[k + 1], b = cose[k + 3]; if (A[a] > B[b]) B[b] = A[a]; else A[a] = B[b]; } }
  const corre = (f, umbral, hoja) => { const E = Es[f], pila = [0, 0, Q, Q, Q, 0, Q, Q, 0, 0, 0, Q]; let n = 0; while (pila.length) { const cy = pila.pop(), cx = pila.pop(), by = pila.pop(), bx = pila.pop(), ay = pila.pop(), ax = pila.pop(), mx = (ax + bx) >> 1, my = (ay + by) >> 1; if (Math.abs(ax - cx) + Math.abs(ay - cy) > 1 && E[my * M + mx] > umbral) pila.push(cx, cy, ax, ay, mx, my, bx, by, cx, cy, mx, my); else { n++; if (hoja) hoja(ax, ay, bx, by, cx, cy); } } return n; };
  let umbral = 0.05; for (let k = 0; k < 40; k++) { let n = 0; for (let f = 0; f < 6; f++) n += corre(f, umbral, null); await respiro(); if (n <= tope) break; umbral *= 1.12; }
  R.parte = Es.map(E => { const P = new Uint8Array(M * M); for (let o = 0; o < P.length; o++) P[o] = E[o] > umbral ? 1 : 0; return P; });
  const trozos = [], w = Q / corte; for (let f = 0; f < 6; f++) {
    const V = puntos[f], L = Array.from({ length: corte * corte }, () => ({ P: [], I: [], de: new Map() })); corre(f, umbral, (ax, ay, bx, by, cx, cy) => { const t = L[Math.min(corte - 1, Math.floor((ay + by + cy) / 3 / w)) * corte + Math.min(corte - 1, Math.floor((ax + bx + cx) / 3 / w))], v = (x, y) => { const o = y * M + x; let k = t.de.get(o); if (k === undefined) { k = t.P.length / 3; t.de.set(o, k); t.P.push(V[o * 3] + CENTRO[0], V[o * 3 + 1] + CENTRO[1], V[o * 3 + 2] + CENTRO[2]); } return k; }; t.I.push(v(ax, ay), v(bx, by), v(cx, cy)); });
    // que miren hacia fuera
    for (const t of L) { const P = t.P, I = t.I; if (I.length) { const a = I[0] * 3, b = I[1] * 3, c = I[2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; if ((uy * vz - uz * vy) * (P[a] - CENTRO[0]) + (uz * vx - ux * vz) * (P[a + 1] - CENTRO[1]) + (ux * vy - uy * vx) * (P[a + 2] - CENTRO[2]) < 0) for (let i = 0; i < I.length; i += 3) { const s = I[i]; I[i] = I[i + 1]; I[i + 1] = s; } } delete t.de; trozos.push(t); } await respiro();
  } return { trozos, umbral };
}

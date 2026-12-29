// numeros.js · Las cuentas de las texturas de Umbra, sin three, para que las pueda hacer otro hilo. texturas.js las convierte en texturas.
import { dado, lim, VIENTO, EB, N, PASO } from './relieve.js';
export const TESELA = 2.64;

/** Un número en coma flotante de 16 bits. */
export const medio = (() => { const f = new Float32Array(1), u = new Uint32Array(f.buffer); return v => { f[0] = v; const x = u[0], s = (x >> 16) & 0x8000, e = ((x >> 23) & 255) - 112, m = x & 0x7fffff; return e <= 0 ? (e < -10 ? s : s | ((m | 0x800000) >> (14 - e))) : e > 30 ? s | 0x7bff : s | (e << 10) | (m >> 13); }; })();

/** Ondas finas en la ceniza, que casan por los cuatro lados. Rojo y verde: pendiente; azul: tangente del horizonte hacia el sol; alfa: tono. */
export async function grano(L = 512, respiro = async () => {}) {
  const r = dado(207), H = new Float32Array(L * L), C = new Float32Array(L * L), px = TESELA / L, W = {};
  const capa = (f, sem) => { const q = dado(sem), gx = new Float32Array(f * f), gz = new Float32Array(f * f), S = new Float32Array(L * L); for (let i = 0; i < f * f; i++) { const a = q() * 6.2832; gx[i] = Math.cos(a) * 1.5; gz[i] = Math.sin(a) * 1.5; } for (let y = 0; y < L; y++) { const v0 = y / L * f, j = v0 | 0, v = v0 - j, V = v * v * v * (v * (v * 6 - 15) + 10), j1 = (j + 1) % f; for (let x = 0; x < L; x++) { const u0 = x / L * f, i = u0 | 0, u = u0 - i, U = u * u * u * (u * (u * 6 - 15) + 10), i1 = (i + 1) % f, A = j * f + i, B = j * f + i1, D = j1 * f + i, E = j1 * f + i1, p = gx[A] * u + gz[A] * v, k = gx[B] * (u - 1) + gz[B] * v, s = gx[D] * u + gz[D] * (v - 1), t = gx[E] * (u - 1) + gz[E] * (v - 1), a1 = p + (k - p) * U; S[y * L + x] = a1 + (s + (t - s) * U - a1) * V; } } return S; };
  for (const [n, f] of [['a', 3], ['b', 7], ['c', 19], ['d', 40], ['e', 90], ['f', 170]]) { W[n] = capa(f, 300 + f); await respiro(); }
  const olas = 19; for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
    const o = y * L + x, p = x / L * olas + W.a[o] * 1.15 + W.b[o] * 0.42 + W.c[o] * 0.05, t = p - Math.floor(p), u = t < 0.66 ? t / 0.66 : (1 - t) / 0.34, onda = Math.pow(u * u * (3 - 2 * u), 0.9), fuerza = lim(0.72 + 0.62 * W.b[(o + L * 97) % (L * L)] + 0.4 * W.a[(o + L * 211) % (L * L)], 0.10, 1.25);
    H[o] = 0.0088 * onda * fuerza + 0.0042 * W.c[o] + 0.0019 * W.d[o] + 0.0010 * W.e[o] + 0.0006 * W.f[o]; C[o] = 0.44 + 0.22 * (onda - 0.5) * fuerza + 0.12 * W.b[o] + 0.14 * W.d[o] + 0.14 * W.e[o] + 0.10 * W.f[o];
  } await respiro();
  const motas = []; for (let i = 0; i < 230; i++) motas.push(0.0042 * Math.pow(1 - r() * 0.98, -0.42)); motas.sort((a, b) => a - b);
  for (const R of motas) { const k = Math.ceil(R / px) + 1, i0 = Math.floor(r() * L), j0 = Math.floor(r() * L), s = H[j0 * L + i0], alto = R * (0.55 + 0.4 * r()), tono = r() < 0.16 ? 0.95 : 0.2 + 0.3 * r(); for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { const q = Math.hypot(i, j) * px / R; if (q >= 1) continue; const o = ((j0 + j + L) % L) * L + (i0 + i + L) % L, h = s + alto * (Math.sqrt(1 - q * q) - 0.25); if (h > H[o]) { H[o] = h; C[o] = tono; } } }
  // hacia dónde queda el sol en la baldosa, y a cuánto hay que mirar
  const sx = EB[0] * VIENTO[0] + EB[1] * VIENTO[1], sy = EB[0] * -VIENTO[1] + EB[1] * VIENTO[0], U = new Uint8Array(L * L * 4), pasos = [1, 2, 3, 4, 6, 8, 11, 15, 20, 26, 34, 46].map(k => { const q = k * L / 512; return [((Math.round(sx * q) % L) + L) % L, ((Math.round(sy * q) % L) + L) % L, q * px]; }).filter(p => p[0] || p[1]);
  for (let y = 0; y < L; y++) { const y1 = ((y + 1) % L) * L, y0 = ((y + L - 1) % L) * L; for (let x = 0; x < L; x++) { const o = y * L + x, a = (H[y * L + (x + 1) % L] - H[y * L + (x + L - 1) % L]) / (2 * px), b = (H[y1 + x] - H[y0 + x]) / (2 * px); let t = 0; for (const [i, j, d] of pasos) { const q = (H[((y + j) % L) * L + (x + i) % L] - H[o]) / d; if (q > t) t = q; } U[o * 4] = lim(0.5 + a / 2.4) * 255; U[o * 4 + 1] = lim(0.5 + b / 2.4) * 255; U[o * 4 + 2] = Math.sqrt(lim(t)) * 255; U[o * 4 + 3] = lim(C[o] + (r() - 0.5) * 0.07) * 255; } if (!(y & 63)) await respiro(); }
  return U;
}
/** Lo mismo que lo de cerca, para lo de lejos: { R, A }. */
export async function pendientesLejos(H, sombra, n, p, aX, respiro = async () => {}) {
  const R = new Uint16Array(n * n * 4), A = new Uint16Array(n * n); for (let j = 0; j < n; j++) { const j0 = Math.max(0, j - 1), j1 = Math.min(n - 1, j + 1); for (let i = 0; i < n; i++) { const o = j * n + i, q = o * 4, i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1), h = H[o], [x, z] = aX((H[j * n + i1] - H[j * n + i0]) / ((i1 - i0) * p), (H[j1 * n + i] - H[j0 * n + i]) / ((j1 - j0) * p)); R[q] = medio(x); R[q + 1] = medio(z); const a = Math.max(-900, sombra.baja[o] - h); R[q + 2] = medio(a - 0.3); R[q + 3] = medio(Math.max(a + 0.3, sombra.alta[o] - h)); A[o] = medio(h); } if (!(j & 63)) await respiro(); }
  return { R, A };
}
/** Lo de cerca: pendientes y hasta dónde tapa la duna de delante (R), y altura (A). */
export async function pendientesCerca(fino, sombra, aX, respiro = async () => {}) {
  const M = N + 1, R = new Uint16Array(N * N * 4), A = new Uint16Array(N * N);
  for (let j = 0; j < N; j++) { const j0 = Math.max(0, j - 1), j1 = j + 1; for (let i = 0; i < N; i++) { const o = j * M + i, q = (j * N + i) * 4, i0 = Math.max(0, i - 1), i1 = i + 1, h = fino[o], a = (fino[j * M + i1] - fino[j * M + i0]) / ((i1 - i0) * PASO), b = (fino[j1 * M + i] - fino[j0 * M + i]) / ((j1 - j0) * PASO), [x, z] = aX(a, b); R[q] = medio(x); R[q + 1] = medio(z); const s = Math.max(-40, sombra.baja[o] - h), t = Math.max(s + 0.02, Math.max(-40, sombra.alta[o] - h)); R[q + 2] = medio(s); R[q + 3] = medio(t); A[j * N + i] = medio(h); } if (!(j & 31)) await respiro(); }
  return { R, A };
}

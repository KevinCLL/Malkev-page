// grano.js · El dibujo menudo del suelo de Ceniza (grava, hoyuelos, polvo) y el de lo que deja quien pasa: la suela de la bota y la huella del gato.
// Cada textura guarda la pendiente y, en el azul, hasta dónde tapa el sol rasante lo que cada grano tiene delante: con el sol a 3° es lo que hace que el suelo parezca suelo.
import * as THREE from 'three';
import { dado } from './relieve.js';
const lim = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, suave = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const TESELA = 2.6;   // metros que cubre la textura

/** Una baldosa de regolito que casa por los cuatro lados. */
export async function tejerGrano(L = 512, respiro = async () => {}) {
  const r = dado(9), H = new Float32Array(L * L), C = new Float32Array(L * L).fill(0.5), px = TESELA / L;
  for (const [f, a] of [[4, 0.0125], [8, 0.0075], [16, 0.0042], [32, 0.0026], [64, 0.0014], [128, 0.0007]]) {   // ruido de gradiente que da la vuelta
    const gx = new Float32Array(f * f), gz = new Float32Array(f * f); for (let i = 0; i < f * f; i++) { const q = r() * 6.2832; gx[i] = Math.cos(q) * 1.5; gz[i] = Math.sin(q) * 1.5; }
    for (let y = 0; y < L; y++) { const v0 = y / L * f, j = v0 | 0, v = v0 - j, V = v * v * v * (v * (v * 6 - 15) + 10), j1 = (j + 1) % f; for (let x = 0; x < L; x++) { const u0 = x / L * f, i = u0 | 0, u = u0 - i, U = u * u * u * (u * (u * 6 - 15) + 10), i1 = (i + 1) % f, A = j * f + i, B = j * f + i1, D = j1 * f + i, E = j1 * f + i1, p = gx[A] * u + gz[A] * v, q = gx[B] * (u - 1) + gz[B] * v, s = gx[D] * u + gz[D] * (v - 1), t = gx[E] * (u - 1) + gz[E] * (v - 1), a1 = p + (q - p) * U; H[y * L + x] += a * (a1 + (s + (t - s) * U - a1) * V); } }
    await respiro();
  }
  const estampa = (cx, cy, R, f) => { const k = Math.ceil(R / px), i0 = Math.floor(cx / px), j0 = Math.floor(cy / px); for (let j = -k; j <= k; j++) for (let i = -k; i <= k; i++) { const x = (i0 + i) * px - cx, y = (j0 + j) * px - cy, q = Math.sqrt(x * x + y * y) / R; if (q < 1) f(((j0 + j + L * 4) % L) * L + ((i0 + i + L * 4) % L), x / R, y / R, q); } };
  for (let i = 0; i < 46; i++) { const R = 0.02 * Math.pow(1 - r() * 0.97, -0.55), h = R * (0.2 + 0.18 * r()), l = R * 0.07; estampa(r() * TESELA, r() * TESELA, R * 2, (o, x, y, q) => { q *= 2; H[o] += q < 1 ? -h * (1 - q * q) + l * q ** 4 : l * (1 - suave(1, 2, q)); C[o] += q < 1 ? -0.05 : 0.04 * (2 - q); }); }
  const piedras = []; for (let i = 0; i < 420; i++) piedras.push(0.0045 * Math.pow(1 - r() * 0.985, -0.5)); piedras.sort((a, b) => a - b); await respiro();
  for (const R of piedras) {   // piedrecitas de cantos planos, medio enterradas
    const caras = Array.from({ length: 5 + (r() * 4 | 0) }, (_, k, n) => { const a = r() * 6.2832, d = 0.55 + 0.3 * r(); return [Math.cos(a), Math.sin(a), d]; }), alto = R * (0.45 + 0.5 * r()), tx = (r() - 0.5) * 0.7, ty = (r() - 0.5) * 0.7, tono = 0.5 + (r() - 0.42) * 0.5, cx = r() * TESELA, cy = r() * TESELA, suelo = H[(Math.floor(cy / px) % L) * L + (Math.floor(cx / px) % L)];
    estampa(cx, cy, R * 1.25, (o, x, y) => { x *= 1.25; y *= 1.25; let d = 1; for (const [a, b, c] of caras) d = Math.min(d, (c - (x * a + y * b)) / 0.42); if (d <= 0) return; const h = suelo + alto * (Math.min(1, Math.pow(d, 0.62)) * (1 + x * tx + y * ty) - 0.22); if (h > H[o]) { H[o] = h; C[o] = tono; } });
  } await respiro();
  const U = new Uint8Array(L * L * 4), pasos = [1, 2, 3, 4, 6, 8, 11, 15, 20, 27, 36, 48, 64, 86];
  for (let y = 0; y < L; y++) { const y1 = ((y + 1) % L) * L, y0 = ((y + L - 1) % L) * L; for (let x = 0; x < L; x++) { const o = y * L + x, sx = (H[y * L + (x + 1) % L] - H[y * L + (x + L - 1) % L]) / (2 * px), sz = (H[y1 + x] - H[y0 + x]) / (2 * px); let t = 0; for (const k of pasos) { const q = (H[((y + k) % L) * L + x] - H[o]) / (k * px); if (q > t) t = q; } U[o * 4] = lim(0.5 + sx / 3) * 255; U[o * 4 + 1] = lim(0.5 + sz / 3) * 255; U[o * 4 + 2] = Math.sqrt(lim(t / 1.5)) * 255; U[o * 4 + 3] = lim(C[o] + (r() - 0.5) * 0.08) * 255; } if (!(y & 63)) await respiro(); }
  const T = new THREE.DataTexture(U, L, L); T.wrapS = T.wrapT = THREE.RepeatWrapping; T.magFilter = THREE.LinearFilter; T.minFilter = THREE.LinearMipmapLinearFilter; T.generateMipmaps = true; T.needsUpdate = true; return T;
}

/** Suela izquierda (la derecha es su espejo) y las dos patas del gato, una al lado de la otra: rojo, la hondura; verde, lo de dentro; azul y alfa, la pendiente. 0,40 m de lado cada cuadro. */
export const HONDO = 0.07;
export function tejerHuellas(L = 128) {
  const W = L * 3, U = new Uint8Array(W * L * 4), A = new Float32Array(W * L), elipse = (x, y, cx, cy, a, b) => Math.hypot((x - cx) / a, (y - cy) / b);
  for (let j = 0; j < L; j++) for (let i = 0; i < W; i++) {
    const x = ((i % L + 0.5) / L - 0.5) * 0.4, y = ((j + 0.5) / L - 0.5) * 0.4, o = (j * W + i) * 4; let h = 0.5, d = 0;
    if (i < L) {   // la bota: 32 × 13 cm, y mira hacia −y
      const punta = elipse(x, y, 0.004, -0.075, 0.062, 0.088), talon = elipse(x, y, -0.002, 0.105, 0.045, 0.055), medio = Math.abs(x + 0.001) / (0.040 + 0.012 * Math.cos((y - 0.02) * 26)) + (y > -0.09 && y < 0.115 ? 0 : 9), q = Math.min(punta, talon, medio); d = 1 - suave(0.9, 1.06, q);
      const raya = Math.sin(y * 262 + Math.abs(x) * 60), taco = y > 0.052 ? (Math.sin(y * 262) > 0.1 ? 1 : 0) : raya > 0 ? 1 : 0; h = 0.5 - d * (0.34 + 0.10 * taco) + 0.10 * suave(1.32, 1.08, q) * suave(0.96, 1.08, q);
    } else if (i < L * 2) for (const [cx, cy] of [[-0.035, -0.07], [0.035, 0.075]]) { const X = x - cx, Y = y - cy; let q = elipse(X, Y, 0, 0.006, 0.0125, 0.010); for (const [a, b] of [[-0.0135, -0.007], [-0.005, -0.0145], [0.005, -0.0145], [0.0135, -0.007]]) q = Math.min(q, elipse(X, Y, a, b, 0.0050, 0.0062)); const e = 1 - suave(0.75, 1.2, q); d = Math.max(d, e); h = Math.min(h, 0.5 - e * 0.2); }
    else {   // el pie de Paciencia: un plato con un aro y tres tacos
      const q = Math.hypot(x, y) / 0.105, an = Math.atan2(y, x), t = Math.cos(an * 3) > 0.72 && q > 0.34 && q < 0.74 ? 1 : 0; d = 1 - suave(0.93, 1.05, q); h = 0.5 - d * (0.26 + 0.12 * t - 0.09 * Math.exp(-(((q - 0.86) / 0.05) ** 2))) + 0.11 * suave(1.34, 1.08, q) * suave(0.97, 1.07, q);
    }
    U[o] = lim(h) * 255; U[o + 1] = d * 255; A[j * W + i] = (h - 0.5) * HONDO;
  }
  const p = 0.4 / L; for (let j = 0; j < L; j++) for (let i = 0; i < W; i++) { const a = (i / L | 0) * L, i0 = Math.max(a, i - 1), i1 = Math.min(a + L - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(L - 1, j + 1), o = (j * W + i) * 4; U[o + 2] = lim(0.5 + (A[j * W + i1] - A[j * W + i0]) / ((i1 - i0) * p) / 5) * 255; U[o + 3] = lim(0.5 + (A[j1 * W + i] - A[j0 * W + i]) / ((j1 - j0) * p) / 5) * 255; }
  const T = new THREE.DataTexture(U, W, L); T.magFilter = THREE.LinearFilter; T.minFilter = THREE.LinearMipmapLinearFilter; T.generateMipmaps = true; T.needsUpdate = true; return T;
}
/** Los números que pintó Paciencia, a brocha y sin prisa: del 1 al 9, en fila. */
export function pintarNumeros(L = 128) {
  const c = document.createElement('canvas'); c.width = L * 9; c.height = L; const g = c.getContext('2d', { willReadFrequently: true }), r = dado(9); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, L); g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
  const N = [[[[.34, .30], [.52, .14], [.52, .86]], [[.34, .87], [.70, .86]]], [[[.28, .30], [.36, .17], [.55, .14], [.70, .26], [.66, .44], [.44, .64], [.27, .85], [.74, .84]]], [[[.29, .20], [.52, .13], [.69, .24], [.64, .42], [.47, .48], [.66, .55], [.72, .71], [.56, .86], [.29, .81]]], [[[.60, .87], [.60, .14], [.24, .62], [.78, .61]]], [[[.70, .15], [.35, .16], [.31, .45], [.54, .41], [.71, .56], [.67, .77], [.48, .87], [.28, .79]]], [[[.64, .15], [.42, .30], [.30, .56], [.34, .79], [.52, .87], [.69, .76], [.68, .58], [.52, .49], [.33, .60]]], [[[.26, .16], [.73, .15], [.52, .50], [.42, .87]], [[.38, .51], [.64, .50]]], [[[.50, .48], [.32, .36], [.37, .18], [.55, .13], [.68, .24], [.62, .40], [.40, .54], [.29, .70], [.38, .85], [.58, .86], [.71, .72], [.62, .56], [.50, .48]]], [[[.67, .36], [.53, .50], [.35, .42], [.33, .24], [.49, .13], [.66, .21], [.68, .42], [.60, .68], [.44, .87]]]];
  N.forEach((trazos, k) => { for (const t of trazos) for (let v = 0; v < 5; v++) { g.lineWidth = L * (0.055 + 0.035 * r()); g.globalAlpha = 0.5; const dx = (r() - 0.5) * L * 0.035, dy = (r() - 0.5) * L * 0.035; g.beginPath(); t.forEach(([x, y], i) => { const X = (k + x) * L + dx, Y = y * L + dy; if (!i) g.moveTo(X, Y); else { const [a, b] = t[i - 1], mx = (k + (a + x) / 2) * L + dx, my = (b + y) / 2 * L + dy; if (t.length > 4) g.quadraticCurveTo((k + a) * L + dx, b * L + dy, mx, my); else g.lineTo(X, Y); if (i === t.length - 1) g.lineTo(X, Y); } }); g.stroke(); } });
  const T = new THREE.CanvasTexture(c); T.flipY = false; T.anisotropy = 4; T.wrapS = T.wrapT = THREE.ClampToEdgeWrapping; return T;
}
/** Lo que se marca en cada bandeja: abolladuras, un nombre rascado, la huella de una taza. Es también el dibujo de la luz que devuelve. Un canal por bandeja. */
export function tejerBandejas(L = 256) {
  const U = new Uint8Array(L * L * 4), r = dado(31), ab = Array.from({ length: 4 }, (_, k) => Array.from({ length: 7 + k * 3 }, () => { const a = r() * 6.28, d = Math.sqrt(r()) * 0.86; return [Math.cos(a) * d, Math.sin(a) * d, 0.1 + 0.26 * r(), (r() - 0.35) * 0.9]; }));
  for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) { const x = (i + 0.5) / L * 2 - 1, y = (j + 0.5) / L * 2 - 1, R = Math.hypot(x, y), a = Math.atan2(y, x), o = (j * L + i) * 4; for (let k = 0; k < 4; k++) { let v = 0.62; for (const [cx, cy, s, f] of ab[k]) { const q = Math.hypot(x - cx, y - cy) / s; v += f * (Math.exp(-q * q * 3.2) - 0.55 * Math.exp(-((q - 1) ** 2) * 14)); }
      if (k === 0) v += 0.16 * Math.exp(-(((R - 0.52) / 0.02) ** 2)); else if (k === 1) v += 0.13 * Math.sin(a * 24) * suave(0.55, 0.7, R) * suave(0.96, 0.8, R); else if (k === 2) v += 0.10 * Math.sin(R * 62); else v += 0.13 * Math.exp(-(((Math.hypot(x - 0.24, y + 0.2) - 0.25) / 0.022) ** 2)); v += 0.22 * suave(0.86, 0.95, R); U[o + k] = lim(v) * 255; } }
  const T = new THREE.DataTexture(U, L, L); T.magFilter = THREE.LinearFilter; T.minFilter = THREE.LinearMipmapLinearFilter; T.generateMipmaps = true; T.needsUpdate = true; return T;
}

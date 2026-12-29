// Texturas calculadas en el procesador, sin lienzos ni red: ruido que se repite sin costura y un panorama de cúmulos hechos de bolas.
import * as THREE from 'three';

export function azarDe(s) { let h = 1779033703 ^ String(s).length; for (const c of String(s)) { h = Math.imul(h ^ c.charCodeAt(0), 3432918353); h = (h << 13) | (h >>> 19); } let a = h >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Suelta de la tarjeta, al salir del sitio, lo que three no suelta solo: texturas, y mallas que no estaban puestas. Lo que se guarda de una visita a otra sigue en memoria y se vuelve a subir la próxima vez. */
export function alSalir(S, ...cosas) { S.alAcabar?.(() => { for (const c of cosas) c?.dispose?.(); }); }

/** Un canal de ruido en capas que se repite cada N píxeles. */
function capa(N, r, celdas, octavas, dobla = false) {
  const s = new Float32Array(N * N); let am = 1, tot = 0;
  for (let o = 0, c = celdas; o < octavas && c <= N / 2; o++, c *= 2, am *= 0.52) {
    const g = new Float32Array(c * c); for (let i = 0; i < g.length; i++) g[i] = r(); tot += am; const e = c / N, xi = new Int32Array(N), xf = new Float32Array(N); for (let i = 0; i < N; i++) { const x = i * e, k = Math.floor(x), f = x - k; xi[i] = k; xf[i] = f * f * f * (f * (f * 6 - 15) + 10); }
    for (let j = 0; j < N; j++) { const a = xi[j] * c, b = ((xi[j] + 1) % c) * c, v = xf[j]; for (let i = 0; i < N; i++) { const x0 = xi[i], x1 = (x0 + 1) % c, u = xf[i], p = g[a + x0], q = g[a + x1], m = g[b + x0], n = g[b + x1]; let w = (p + (q - p) * u) * (1 - v) + (m + (n - m) * u) * v; if (dobla) w = 1 - Math.abs(w * 2 - 1); s[j * N + i] += w * am; } }
  }
  let lo = 1e9, hi = -1e9; for (const v of s) { if (v < lo) lo = v; if (v > hi) hi = v; } const k = 1 / (hi - lo || 1); for (let i = 0; i < s.length; i++) s[i] = (s[i] - lo) * k; return s;
}

let guardado = null;
/** Ruido común: R nubes, G vetas, B cráteres (0,5 = llano), A grano. 256×256, se repite sin costura. */
export function ruidoComun() {
  if (guardado) return guardado; const N = 256, r = azarDe('ruido común'), d = new Uint8Array(N * N * 4), a = capa(N, r, 4, 6), b = capa(N, r, 5, 5, true), g = capa(N, r, 32, 3), h = new Float32Array(N * N).fill(0.5);
  for (let k = 0; k < 150; k++) { const R = 2.5 + 22 * r() ** 4, x = r() * N, y = r() * N, f = 0.16 + 0.16 * r(), m = Math.ceil(R * 1.7); for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) { const q = Math.hypot(i + Math.floor(x) - x, j + Math.floor(y) - y) / R; if (q > 1.7) continue; const o = ((Math.floor(y) + j + N) % N) * N + ((Math.floor(x) + i + N) % N), z = q < 1 ? -f + f * 1.5 * q ** 4 : f * 0.5 * (1 - (q - 1) / 0.7) ** 2; h[o] = h[o] * (q < 1 ? 0.35 : 1) + (q < 1 ? 0.5 * 0.65 : 0) + z; } }
  for (let i = 0; i < N * N; i++) { d[i * 4] = a[i] * 255; d[i * 4 + 1] = b[i] * 255; d[i * 4 + 2] = Math.max(0, Math.min(1, h[i])) * 255; d[i * 4 + 3] = g[i] * 255; }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.datos = d; return (guardado = t);
}

/** Normales de rizos de agua (RG) y espuma (B), 256×256, sin costura. */
let rizos = null;
export function texturaRizos() {
  if (rizos) return rizos; const N = 256, r = azarDe('rizos'), h = new Float32Array(N * N), on = []; for (let k = 0; k < 46; k++) { const n = 3 + Math.floor(r() ** 1.4 * 26), a = r() * 6.283, x = Math.round(Math.cos(a) * n), y = Math.round(Math.sin(a) * n), m = Math.hypot(x, y) || 1; on.push([x / N * 6.2832, y / N * 6.2832, r() * 6.283, 1 / m ** 1.15]); }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { let s = 0; for (const [x, y, f, a] of on) s += a * Math.sin(x * i + y * j + f); h[j * N + i] = s; }
  const d = new Uint8Array(N * N * 4), e = capa(N, r, 6, 5), c = capa(N, r, 24, 3, true); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = j * N + i, dx = h[j * N + ((i + 1) % N)] - h[j * N + ((i + N - 1) % N)], dy = h[((j + 1) % N) * N + i] - h[((j + N - 1) % N) * N + i], l = Math.hypot(dx, dy, 0.42); d[o * 4] = 127.5 + 127 * dx / l; d[o * 4 + 1] = 127.5 + 127 * dy / l; d[o * 4 + 2] = 255 * e[o]; d[o * 4 + 3] = 255 * c[o]; }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return (rizos = t);
}

/**
 * Panorama de cúmulos: media vuelta de cielo (se repite en la otra media), de −3° a 42° de altura.
 * RG = hacia dónde mira la nube, B = altura dentro de su nube (lo hondo, oscuro), A = cuánto tapa, como distancia al borde.
 */
export async function panoramaNubes({ semilla = 'nubes', cantidad = 0.6, ancho = 2048, alto = 640, respiro = null } = {}) {
  const r = azarDe(semilla), W = ancho, H = alto, G = W / 180, zb = new Float32Array(W * H).fill(-1e9), nx = new Float32Array(W * H), ny = new Float32Array(W * H), hh = new Float32Array(W * H), al = new Float32Array(W * H), ru = ruidoComun().datos, R = (x, y, c) => ru[(((y | 0) & 255) * 256 + ((x | 0) & 255)) * 4 + c] / 255;
  const bola = (cx, cy, cz, q, base, techo) => {
    const ox = r() * 256, oy = r() * 256, x0 = Math.floor((cx - q) * G), x1 = Math.ceil((cx + q) * G), y0 = Math.max(0, Math.floor((cy - q + 3) * G)), y1 = Math.min(H - 1, Math.ceil((cy + q + 3) * G)), iq = 1 / q;
    for (let y = y0; y <= y1; y++) { const ey = y / G - 3, dy = (ey - cy) * iq; for (let x = x0; x <= x1; x++) { const dx = (x / G - cx) * iq, n1 = R(x * 1.13 + y * 0.31 + ox, y * 1.27 - x * 0.23 + oy, 0) - 0.5, n2 = R(x * 3.7 + oy, y * 3.3 + ox, 0) - 0.5, d = dx * dx + dy * dy + n1 * 0.55 + n2 * 0.22; if (d >= 1) continue; const s = Math.sqrt(Math.max(1 - Math.max(d, 0), 0)), z = cz + s * q, o = y * W + (((x % W) + W) % W), suelo = Math.max(0, Math.min(1, (ey - base) / 0.7 + n1 * 0.8)), a = Math.min(1, s * 1.9) * suelo; if (a > al[o]) al[o] = a; if (a > 0.1) { const T = q * 0.55, k = Math.max(0, Math.min(1, (z - zb[o] + T) / (2 * T))), w = k * k * (3 - 2 * k); if (w > 0) { nx[o] += (dx + n1 * 0.7 - nx[o]) * w; ny[o] += (dy + n2 * 0.9 - ny[o]) * w; hh[o] += (Math.max(0, Math.min(1, (ey - base) / (techo - base))) - hh[o]) * w; zb[o] = Math.max(zb[o], z); } } } }
  };
  const nubes = Math.round(7 + 16 * cantidad); let u = performance.now();
  for (let k = 0; k < nubes; k++) {
    const lejos = k < nubes * 0.55, cx = (k * 0.618034 % 1) * 180 + r() * 9, base = lejos ? -0.4 + 1.6 * r() : 2 + 7 * r(), an = lejos ? 9 + 20 * r() : 7 + 20 * r() * (0.5 + cantidad), h = (lejos ? 3 + 13 * r() * r() : 3 + 20 * r() ** 2.5) * (0.6 + 0.6 * cantidad), cz = lejos ? k * 0.02 : 40 + k * 0.5, picos = 1 + Math.floor(r() * 3), pp = Array.from({ length: picos }, () => [r() * 1.4 - 0.7, 0.45 + 0.55 * r(), 0.25 + 0.4 * r()]);
    const perfil = (t) => { let m = 0.16; for (const [c, a, w] of pp) m = Math.max(m, a * Math.exp(-(((t - c) / w) ** 2) * 1.6)); return m * Math.sqrt(Math.max(0, 1 - t * t)); }, n = Math.round(16 + an * 1.5);
    for (let i = 0; i < n; i++) { const t = r() * 2 - 1, p = perfil(t), y = base + h * p * Math.sqrt(r()) * 0.86, q = (0.10 + 0.17 * r()) * Math.min(h, an) * (0.6 + 0.6 * (1 - Math.abs(t))), z = cz + r() * q; bola(cx + t * an, y, z, q, base, base + h); for (let j = 0; j < 9; j++) { const a = -0.3 + r() * 3.74, q2 = q * (0.26 + 0.3 * r()), e = 0.55 + 0.4 * r(), x2 = cx + t * an + Math.cos(a) * q * e, y2 = y + Math.sin(a) * q * e; bola(x2, y2, z + q * (1 - e) * 0.9, q2, base, base + h); for (let m = 0; m < 3; m++) { const b = r() * 6.283, q3 = q2 * (0.3 + 0.25 * r()); bola(x2 + Math.cos(b) * q2 * 0.8, y2 + Math.sin(b) * q2 * 0.8, z + q * (1 - e) * 0.9 + q2 * 0.45, q3, base, base + h); } } if (respiro && performance.now() - u > 8) { await respiro(); u = performance.now(); } }
  }
  const d = new Uint8Array(W * H * 4); for (let i = 0; i < W * H; i++) { d[i * 4] = 127.5 + 127 * Math.max(-1, Math.min(1, nx[i])); d[i * 4 + 1] = 127.5 + 127 * Math.max(-1, Math.min(1, ny[i])); d[i * 4 + 2] = 255 * hh[i]; d[i * 4 + 3] = 255 * al[i]; }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t;
}

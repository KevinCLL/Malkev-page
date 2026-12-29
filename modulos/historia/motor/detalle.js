// detalle.js · El dibujo fino de las superficies: una textura con una capa por tipo (piedra, chapa, madera…). Se calcula aquí, sin ficheros.
//   Cada píxel lleva: R y G, la inclinación del relieve; B, cuánto aclara u oscurece el color; A, cuánto cambia la rugosidad. 0,5 es «nada».
//   await tejer({ lado, tipos, respiro }) → Uint8Array de lado·lado·4·TIPOS.length
export const TIPOS = ['liso', 'piedra', 'chapa', 'madera', 'tela', 'espuma', 'hielo', 'papel', 'arena', 'vidrio', 'planta', 'latón', 'tierra', 'roca', 'nieve', 'lamina'];
//   escala (vueltas por metro) · relieve · tinte · rugosidad
export const AJUSTES = {
  liso: [0.8, 0.25, 0.05, 0.12], piedra: [0.55, 0.9, 0.16, 0.25], chapa: [0.5, 0.26, 0.09, 0.3], madera: [0.75, 0.7, 0.34, 0.25], tela: [2.6, 1.0, 0.18, 0.1], espuma: [0.9, 1.1, 0.10, 0.2],
  hielo: [0.35, 0.7, 0.16, 0.3], papel: [1.6, 0.4, 0.06, 0.1], arena: [0.42, 1.0, 0.14, 0.15], vidrio: [0.5, 0.08, 0.02, 0.22], planta: [1.4, 0.9, 0.3, 0.2], 'latón': [0.9, 0.35, 0.16, 0.36],
  tierra: [0.36, 1.2, 0.34, 0.15], roca: [0.2, 0.95, 0.30, 0.2], nieve: [0.4, 0.5, 0.05, 0.3], lamina: [1.6, 0.25, 0.03, 0.08],
};
const azar = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Ruido suave que casa por los bordes: suma octavas de `fx`×`fy` celdas. Devuelve valores de 0 a 1. */
function ruido(L, semilla, fx, fy = fx, octavas = 4, cae = 0.5) {
  const s = new Float32Array(L * L); let amp = 1, tot = 0;
  for (let o = 0; o < octavas; o++, fx *= 2, fy *= 2, amp *= cae) {
    if (fx > L || fy > L) break; tot += amp;
    const r = azar(semilla * 131 + o * 977), g = new Float32Array(fx * fy); for (let i = 0; i < g.length; i++) g[i] = r();
    const xi = new Int32Array(L), xf = new Float32Array(L); for (let x = 0; x < L; x++) { const u = x / L * fx, i = Math.floor(u), f = u - i; xi[x] = i; xf[x] = f * f * (3 - 2 * f); }
    for (let y = 0; y < L; y++) {
      const v = y / L * fy, j = Math.floor(v); let f = v - j; f = f * f * (3 - 2 * f); const a = (j % fy) * fx, b = ((j + 1) % fy) * fx;
      for (let x = 0; x < L; x++) { const i = xi[x], i1 = (i + 1) % fx, t = xf[x], p = g[a + i] + (g[a + i1] - g[a + i]) * t, q = g[b + i] + (g[b + i1] - g[b + i]) * t; s[y * L + x] += (p + (q - p) * f) * amp; }
    }
  }
  for (let i = 0; i < s.length; i++) s[i] /= tot; return s;
}
/** Celdas (Worley) que casan por los bordes: distancia al punto más cercano y al segundo, y un número al azar por celda. */
function celdas(L, semilla, n) {
  const r = azar(semilla), px = new Float32Array(n * n), py = new Float32Array(n * n), id = new Float32Array(n * n); for (let i = 0; i < n * n; i++) { px[i] = r(); py[i] = r(); id[i] = r(); }
  const d1 = new Float32Array(L * L), d2 = new Float32Array(L * L), de = new Float32Array(L * L);
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
    const u = x / L * n, v = y / L * n, cx = Math.floor(u), cy = Math.floor(v); let a = 9, b = 9, k = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const gx = (cx + i + n) % n, gy = (cy + j + n) % n, q = gy * n + gx, dx = cx + i + px[q] - u, dy = cy + j + py[q] - v, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; k = id[q]; } else if (d < b) b = d; }
    const o = y * L + x; d1[o] = Math.sqrt(a); d2[o] = Math.sqrt(b); de[o] = k;
  }
  return { d1, d2, id: de };
}
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// cada tipo: (L) → { h: altura, k: fuerza del relieve, c(i): tinte 0..1, r(i): rugosidad 0..1 }
const RECETAS = {
  liso: L => { const a = ruido(L, 11, 12, 12, 4), b = ruido(L, 12, 3, 3, 3); return { h: a, k: 5, c: i => b[i], r: i => 0.35 * a[i] + 0.65 * b[i] }; },
  piedra: L => {   // mate y clara, con poros y vetas muy suaves
    const a = ruido(L, 21, 8, 8, 6, 0.55), b = ruido(L, 22, 3, 3, 4), c = celdas(L, 23, 26), v = ruido(L, 24, 5, 5, 5), h = new Float32Array(L * L);
    for (let i = 0; i < h.length; i++) { const poro = c.id[i] > 0.62 ? suave(0.30, 0.10, c.d1[i]) : 0; h[i] = a[i] * 0.8 - poro * 0.35; }
    return { h, k: 11, c: i => 0.5 + (a[i] - 0.5) * 0.9 + (b[i] - 0.5) * 0.8 - (c.id[i] > 0.62 ? suave(0.32, 0.08, c.d1[i]) * 0.35 : 0) - suave(0.035, 0, Math.abs(v[i] - 0.5)) * 0.22, r: i => 0.55 + (b[i] - 0.5) * 0.9 };
  },
  chapa: L => {   // pulida en una dirección, con roces y alguna marca de dedos
    const a = ruido(L, 31, 4, 256, 2), b = ruido(L, 32, 4, 4, 4), m = ruido(L, 33, 9, 9, 3), r = azar(34), rayas = new Float32Array(L * L);
    for (let k = 0; k < 90; k++) { let x = r() * L, y = r() * L; const an = r() * 6.28, n = 20 + r() * 110, f = 0.25 + r() * 0.75, cv = (r() - 0.5) * 0.02; for (let i = 0, t = an; i < n; i++, t += cv) { x += Math.cos(t); y += Math.sin(t); rayas[((y | 0) % L + L) % L * L + ((x | 0) % L + L) % L] = f * Math.sin(i / n * 3.14); } }
    const h = new Float32Array(L * L); for (let i = 0; i < h.length; i++) h[i] = a[i] * 0.35 + b[i] * 0.5 - rayas[i] * 0.22;
    return { h, k: 5, c: i => 0.5 + (b[i] - 0.5) * 0.7 + (a[i] - 0.5) * 0.35 + rayas[i] * 0.22, r: i => 0.5 + (b[i] - 0.5) * 1.1 + (a[i] - 0.5) * 0.3 + suave(0.55, 0.75, m[i]) * 0.3 - rayas[i] * 0.2 };
  },
  madera: L => {   // la veta corre a lo largo de X
    const w = ruido(L, 41, 2, 5, 4), a = ruido(L, 42, 3, 128, 3), b = ruido(L, 43, 2, 10, 4), h = new Float32Array(L * L), g = new Float32Array(L * L);
    for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const i = y * L + x, f = (y / L * 9 + w[i] * 5.2) % 1, an = suave(0, 0.75, f) * suave(1, 0.86, f); g[i] = an; h[i] = an * 0.35 + a[i] * 0.45; }
    return { h, k: 7, c: i => 0.24 + g[i] * 0.36 + (a[i] - 0.5) * 0.6 + b[i] * 0.3, r: i => 0.62 - g[i] * 0.25 + (a[i] - 0.5) * 0.5 };
  },
  tela: L => {   // trama de hilo por encima y por debajo
    const n = 40, j = ruido(L, 51, 6, 6, 4), v = ruido(L, 52, 64, 64, 2), h = new Float32Array(L * L);
    for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const i = y * L + x, u = x / L * n + (j[i] - 0.5) * 0.5, w = y / L * n + (j[i] - 0.5) * 0.5, a = Math.abs(Math.sin(u * Math.PI)), b = Math.abs(Math.sin(w * Math.PI)), par = (Math.floor(u) + Math.floor(w)) & 1; h[i] = par ? a * (0.7 + 0.3 * b) : b * (0.7 + 0.3 * a) * 0.92; h[i] = h[i] * 0.8 + v[i] * 0.3; }
    return { h, k: 9, c: i => 0.2 + h[i] * 0.42 + (j[i] - 0.5) * 0.7, r: i => 0.55 + (j[i] - 0.5) * 0.4 };
  },
  espuma: L => {   // burbujas cuajadas de tres tamaños
    const a = celdas(L, 61, 9), b = celdas(L, 62, 21), c = celdas(L, 63, 44), n = ruido(L, 64, 3, 3, 4), h = new Float32Array(L * L), bu = d => Math.sqrt(Math.max(0, 1 - d * d * 1.7));
    for (let i = 0; i < h.length; i++) h[i] = bu(a.d1[i]) * 0.55 + bu(b.d1[i]) * 0.32 + bu(c.d1[i]) * 0.16;
    return { h, k: 15, c: i => 0.12 + h[i] * 0.42 + (n[i] - 0.5) * 0.5, r: i => 0.4 + (n[i] - 0.5) * 0.6 + h[i] * 0.1 };
  },
  hielo: L => {   // hielo viejo: nubes de aire, tajos con su velo a un lado y burbujas en fila
    const w = ruido(L, 71, 4, 4, 5), n = ruido(L, 73, 14, 14, 4), q = ruido(L, 74, 3, 3, 4), r = azar(75), v = new Float32Array(L * L), g = new Float32Array(L * L), h = new Float32Array(L * L), u = L / 512, en = (x, y) => (((y | 0) % L + L) % L) * L + ((x | 0) % L + L) % L;
    for (let k = 0; k < 17; k++) {   // cada tajo es una línea fina; por un lado se le ve la cara, que se apaga poco a poco
      let x = r() * L, y = r() * L, a = r() * 6.283; const largo = (90 + r() * r() * 420) * u, cv = (r() - 0.5) * 0.007 / u, f = 0.45 + r() * 0.55, velo = (6 + r() * 30) * u, lado = r() < 0.5 ? 1 : -1;
      for (let i = 0; i < largo; i++, a += cv + (r() - 0.5) * 0.05) { x += Math.cos(a); y += Math.sin(a); const k = en(x, y), t = Math.sin(i / largo * 3.1416) * suave(0.34, 0.5, n[k]); if (t < 0.03) continue; g[k] = Math.max(g[k], f * t); g[en(x + 0.8, y)] = Math.max(g[en(x + 0.8, y)], f * t * 0.5); const px = -Math.sin(a) * lado, py = Math.cos(a) * lado; for (let d = 1; d < velo * t; d++) { const o = en(x + px * d, y + py * d), b = f * 0.5 * t * (1 - d / (velo * t)) * (0.5 + n[o]); if (b > v[o]) v[o] = b; } }
    }
    for (let k = 0; k < 46; k++) { let x = r() * L, y = r() * L; const m = 2 + r() * 12 | 0; for (let i = 0; i < m; i++) { const R = (0.7 + r() * 1.7) * u; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (a * a + b * b < R * R) v[en(x + a, y + b)] = Math.max(v[en(x + a, y + b)], 0.5); y += (3 + r() * 9) * u; x += (r() - 0.5) * 4 * u; } }
    for (let i = 0; i < h.length; i++) h[i] = w[i] * 0.8 + q[i] * 0.5 - g[i] * 0.16;
    return { h, k: 10, c: i => 0.34 + (w[i] - 0.5) * 0.7 + (q[i] - 0.5) * 0.4 + g[i] * 0.42 + v[i] * 0.42, r: i => 0.40 + g[i] * 0.3 + v[i] * 0.35 + (n[i] - 0.5) * 0.45 };
  },
  papel: L => { const a = ruido(L, 81, 30, 30, 4, 0.7), b = ruido(L, 82, 3, 3, 4); return { h: a, k: 5, c: i => 0.5 + (a[i] - 0.5) * 0.7 + (b[i] - 0.5) * 0.9, r: i => 0.5 + (a[i] - 0.5) * 0.4 }; },
  arena: L => {   // ondas del viento y grano
    const w = ruido(L, 91, 3, 3, 4), g = ruido(L, 92, 128, 128, 2), h = new Float32Array(L * L);
    for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) { const i = y * L + x, f = (y / L * 9 + w[i] * 3.4) % 1; h[i] = suave(0, 0.72, f) * suave(1, 0.72, f) * 0.6 + g[i] * 0.3; }
    return { h, k: 12, c: i => 0.24 + h[i] * 0.42 + (g[i] - 0.5) * 0.5 + (w[i] - 0.5) * 0.3, r: i => 0.55 + (g[i] - 0.5) * 0.4 };
  },
  vidrio: L => { const a = ruido(L, 101, 5, 5, 5), b = ruido(L, 102, 24, 24, 3); return { h: a, k: 3, c: () => 0.5, r: i => 0.42 + suave(0.52, 0.75, a[i]) * 0.5 + (b[i] - 0.5) * 0.2 }; },
  planta: L => {   // nervios y motas
    const w = ruido(L, 111, 5, 5, 4), c = celdas(L, 112, 12), h = new Float32Array(L * L); for (let i = 0; i < h.length; i++) h[i] = suave(0.02, 0.2, c.d2[i] - c.d1[i]) * 0.6 + w[i] * 0.4;
    return { h, k: 9, c: i => 0.12 + h[i] * 0.45 + (c.id[i] - 0.5) * 0.4 + w[i] * 0.2, r: i => 0.45 + (w[i] - 0.5) * 0.5 };
  },
  'latón': L => {   // lo han frotado muchas manos: claro donde se toca, con pátina donde no
    const a = ruido(L, 121, 5, 5, 5), b = ruido(L, 122, 40, 40, 3), h = new Float32Array(L * L); for (let i = 0; i < h.length; i++) h[i] = a[i] * 0.6 + b[i] * 0.25;
    return { h, k: 5, c: i => 0.5 - suave(0.46, 0.7, a[i]) * 0.42 + (b[i] - 0.5) * 0.4 + 0.1, r: i => 0.36 + suave(0.44, 0.7, a[i]) * 0.5 + (b[i] - 0.5) * 0.2 };
  },
  tierra: L => { const a = ruido(L, 131, 6, 6, 6, 0.6), c = celdas(L, 132, 30), h = new Float32Array(L * L); for (let i = 0; i < h.length; i++) h[i] = a[i] * 0.75 + (c.id[i] > 0.7 ? Math.max(0, 0.5 - c.d1[i]) * 0.8 : 0); return { h, k: 15, c: i => 0.5 + (a[i] - 0.5) * 1.3 + (c.id[i] > 0.7 ? suave(0.4, 0.2, c.d1[i]) * (c.id[i] - 0.8) * 1.6 : 0), r: i => 0.55 + (a[i] - 0.5) * 0.5 }; },
  roca: L => {   // lomos y tajos, sin celdas que se reconozcan
    const w = ruido(L, 141, 3, 3, 6, 0.55), q = ruido(L, 142, 4, 6, 5, 0.6), n = ruido(L, 143, 2, 7, 5), g = ruido(L, 144, 64, 64, 2), h = new Float32Array(L * L);
    for (let i = 0; i < h.length; i++) { const lomo = 1 - Math.abs(q[i] - 0.5) * 4.2; h[i] = w[i] * 0.75 + Math.max(0, lomo) * 0.22 + g[i] * 0.12; }
    return { h, k: 17, c: i => 0.12 + h[i] * 0.5 + (n[i] - 0.5) * 0.9, r: i => 0.55 + (n[i] - 0.5) * 0.5 };
  },
  nieve: L => { const a = ruido(L, 151, 5, 5, 5), g = ruido(L, 152, 160, 160, 1), r = azar(153), ch = new Float32Array(L * L); for (let k = 0; k < L * 1.4; k++) ch[r() * L * L | 0] = 1; return { h: a, k: 9, c: i => 0.5 + (a[i] - 0.5) * 0.7 + (g[i] - 0.5) * 0.3, r: i => 0.6 + (g[i] - 0.5) * 0.3 - ch[i] * 0.6 }; },
  lamina: L => RECETAS.papel(L),
};

/** Una capa: lado·lado·4 bytes. Sin página ni three, para que la pueda tejer otro hilo (telar.js). */
export function capa(tipo, L) {
  const N = L * L, d = new Uint8Array(N * 4), q = RECETAS[tipo](L), h = q.h, k = q.k * (L / 512) * 127, corta = v => v < 0 ? 0 : v > 255 ? 255 : v;
  for (let y = 0; y < L; y++) { const ya = ((y + L - 1) % L) * L, yb = ((y + 1) % L) * L, yy = y * L; for (let x = 0; x < L; x++) { const i = yy + x, o = i * 4; d[o] = corta(127.5 + (h[yy + (x + 1) % L] - h[yy + (x + L - 1) % L]) * k); d[o + 1] = corta(127.5 + (h[yb + x] - h[ya + x]) * k); d[o + 2] = corta(q.c(i) * 255); d[o + 3] = corta(q.r(i) * 255); } }
  // el tinte y la rugosidad quedan centrados en 0,5: así el color que se pide es el que se ve de media
  for (const c of [2, 3]) { let m = 0; for (let i = 0; i < N; i++) m += d[i * 4 + c]; m = Math.round(127.5 - m / N); if (m) for (let i = 0; i < N; i++) { const o = i * 4 + c; d[o] = corta(d[o] + m); } }
  return d;
}
/** Pinta las capas pedidas (las demás se quedan en «nada»). `respiro` suelta la página entre capa y capa. */
export async function tejer({ lado = 512, tipos = TIPOS, respiro = null } = {}) {
  const k = lado * lado * 4, todo = new Uint8Array(k * TIPOS.length).fill(128);
  for (let t = 0; t < TIPOS.length; t++) { if (!tipos.includes(TIPOS[t])) continue; todo.set(capa(TIPOS[t], lado), t * k); if (respiro) await respiro(); }
  return todo;
}

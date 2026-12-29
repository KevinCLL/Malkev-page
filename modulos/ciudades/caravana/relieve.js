// relieve.js · Las cuentas de manta.js, sin three, para que las pueda hacer otro hilo: normales, horizontes y los triángulos de cada trozo. Aquí solo salen listas de números.
import { LADO, MITAD } from './plano.js';
import { N, PASO } from './dunas.js';

const M1 = N - 1, C = 64, NC = N / C;
export const MEDIO = C * PASO / 2;
/** Un número en media precisión, bit a bit como lo escribe three (DataUtils.toHalfFloat). */
export const medio = (() => {
  const f = new Float32Array(1), u = new Uint32Array(f.buffer), base = new Uint32Array(512), corre = new Uint32Array(512);
  for (let i = 0; i < 256; i++) { const e = i - 127, b = e < -27 ? 0 : e < -14 ? 0x0400 >> (-e - 14) : e <= 15 ? (e + 15) << 10 : 0x7c00; base[i] = b; base[i | 256] = b | 0x8000; corre[i] = corre[i | 256] = e < -27 ? 24 : e < -14 ? -e - 1 : e <= 15 ? 13 : e < 128 ? 24 : 13; }
  return (v) => { f[0] = v < -65504 ? -65504 : v > 65504 ? 65504 : v; const b = u[0], e = (b >> 23) & 0x1ff; return base[e] + ((b & 0x007fffff) >> corre[e]); };
})();

/** Barre el relieve hacia una luz de azimut (ux, uz), que es hacia donde está, y devuelve por casilla la tangente del horizonte en esa dirección. Exacto y en una pasada: guarda solo las cumbres que aún pueden tapar algo. */
export function horizonte(H, ux, uz, lejos = 170) {
  const porZ = Math.abs(uz) >= Math.abs(ux), may = porZ ? uz : ux, men = porZ ? ux : uz, sg = Math.sign(may), s = men / Math.abs(may), pasoL = PASO * Math.hypot(1, s), sal = new Float32Array(N * N), T = Math.ceil(lejos / pasoL), fila = new Float32Array(N * N);
  const at = (a, b) => (porZ ? H[a * N + b] : H[b * N + a]);   // a: eje mayor; b: el otro
  const hD = new Float64Array(N * 2 + 4), hH = new Float64Array(N * 2 + 4);
  // cada línea viene desde la luz: empieza T pasos antes y va hacia el lado contrario
  for (let l = 0; l < N; l++) {
    let n = 0; for (let k = -T; k < N; k++) {
      const a = (((sg > 0 ? N - 1 - k : k) % N) + N) % N, q = l - k * s, b0 = Math.floor(q), f = q - b0, i0 = ((b0 % N) + N) % N, i1 = (i0 + 1) % N, h = at(a, i0) * (1 - f) + at(a, i1) * f, d = k * pasoL; let t = -1;
      while (n) { const c = n - 1, tc = (hH[c] - h) / (d - hD[c]); if (n > 1) { const tb = (hH[c - 1] - h) / (d - hD[c - 1]); if (tb >= tc) { n--; continue; } } t = tc; break; }
      while (n > 1) { const c = n - 1, m1 = (hH[c] - hH[c - 1]) / (hD[c] - hD[c - 1]), m2 = (h - hH[c]) / (d - hD[c]); if (m2 >= m1) n--; else break; } if (n === 1 && h >= hH[0]) n = 0; hD[n] = d; hH[n] = h; n++;
      if (k >= 0) fila[a * N + l] = Math.max(t, -1);
    }
  }
  // cada fila quedó corrida media casilla o lo que toque: de vuelta a su sitio
  for (let k = 0; k < N; k++) { const a = (((sg > 0 ? N - 1 - k : k) % N) + N) % N, c = k * s, c0 = Math.floor(c), f = c - c0; for (let b = 0; b < N; b++) { const i = ((b + c0) % N + N) % N, j = (i + 1) % N, v = fila[a * N + i] * (1 - f) + fila[a * N + j] * f; if (porZ) sal[a * N + b] = v; else sal[b * N + a] = v; } }
  return sal;
}

/** Lo que va en las dos texturas del relieve, en medias precisiones. A: normal x y z, altura y curvatura (+ cresta, − vaguada). B: horizonte hacia el sol y hacia la luna, cielo que se ve y cuesta abajo. */
export async function hojas(H, sol, luna, respiro = async () => {}) {
  const hs = horizonte(H, sol[0], sol[2]); await respiro(); const hl = horizonte(H, luna[0], luna[2]); await respiro(); const ab = new Float32Array(N * N); const K = 10; for (let k = 0; k < K; k++) { const a = (k + 0.37) / K * Math.PI * 2, h = horizonte(H, Math.sin(a), Math.cos(a), 90); for (let i = 0; i < ab.length; i++) { const t = Math.max(0, h[i]); ab[i] += 1 / (1 + t * t) / K; } if (k & 1) await respiro(); }
  const A = new Uint16Array(N * N * 4), B = new Uint16Array(N * N * 4), hf = medio, eno = (a, b, c, d, e) => { const u = Math.abs(a - 2 * b + c), v = Math.abs(b - 2 * c + d), w = Math.abs(c - 2 * d + e); return u < v && u <= w ? (3 * c - 4 * b + a) * 0.5 : w < v ? (-3 * c + 4 * d - e) * 0.5 : (d - b) * 0.5; };   // la derivada, por el lado liso: así la cresta queda viva
  for (let j = 0; j < N; j++) { const f = (k) => ((j + k) & M1) * N, j0 = f(0), jm = f(-1), jn = f(-2), jp = f(1), jq = f(2); for (let i = 0; i < N; i++) {
    const o = j0 + i, h = H[o], il = (i - 1) & M1, il2 = (i - 2) & M1, ir = (i + 1) & M1, ir2 = (i + 2) & M1, dx = eno(H[j0 + il2], H[j0 + il], h, H[j0 + ir], H[j0 + ir2]) / PASO, dz = eno(H[jn + i], H[jm + i], h, H[jp + i], H[jq + i]) / PASO, l = 1 / Math.hypot(dx, 1, dz), cu = (8 * h - 2 * (H[j0 + il2] + H[j0 + ir2] + H[jn + i] + H[jq + i]) + (H[j0 + il] + H[j0 + ir] + H[jm + i] + H[jp + i]) - (H[jm + il] + H[jm + ir] + H[jp + il] + H[jp + ir])) / (8 * PASO * PASO), q = o * 4;
    A[q] = hf(-dx * l); A[q + 1] = hf(-dz * l); A[q + 2] = hf(h); A[q + 3] = hf(Math.max(-2, Math.min(2, cu))); B[q] = hf(hs[o]); B[q + 1] = hf(hl[o]); B[q + 2] = hf(ab[o]); B[q + 3] = hf(Math.hypot(dx, dz));
  } if (j % 96 === 95) await respiro(); }
  return { A, B };
}

// ——— triángulos donde hacen falta: cada trozo se parte en dos, y en dos, hasta que el error cabe en la tolerancia ———
const COORDS = new Map();
function coordenadas(C) { let co = COORDS.get(C); if (co) return co; const nT = C * C * 2 - 2; COORDS.set(C, co = new Uint16Array(nT * 4)); for (let i = 0; i < nT; i++) { let id = i + 2, ax = 0, ay = 0, bx = 0, by = 0, cx = 0, cy = 0; if (id & 1) bx = by = cx = C; else ax = ay = cy = C; while ((id >>= 1) > 1) { const mx = (ax + bx) >> 1, my = (ay + by) >> 1; if (id & 1) { bx = ax; by = ay; ax = cx; ay = cy; } else { ax = bx; ay = by; bx = cx; by = cy; } cx = mx; cy = my; } const k = i * 4; co[k] = ax; co[k + 1] = ay; co[k + 2] = bx; co[k + 3] = by; } return co; }
/** Un cuadro de C × C casillas desde (ci, cj), en varios niveles: { v: [x, y, z…], i: [índices] }, con faldones para que no se vea el corte entre dos niveles. */
function partir(H, ci, cj, C, tolerancias, faldones) {
  const co = coordenadas(C), W = C + 1, nT = C * C * 2 - 2, nP = nT - C * C, err = new Float32Array(W * W), h = new Float32Array(W * W), num = new Int32Array(W * W); for (let j = 0; j <= C; j++) for (let i = 0; i <= C; i++) h[j * W + i] = H[((cj + j) & M1) * N + ((ci + i) & M1)];
  for (let t = nT - 1; t >= 0; t--) { const k = t * 4, ax = co[k], ay = co[k + 1], bx = co[k + 2], by = co[k + 3], mx = (ax + bx) >> 1, my = (ay + by) >> 1, cx = mx + my - ay, cy = my + ax - mx, m = my * W + mx; let e = Math.abs((h[ay * W + ax] + h[by * W + bx]) / 2 - h[m]); if (t < nP) e = Math.max(e, err[((ay + cy) >> 1) * W + ((ax + cx) >> 1)], err[((by + cy) >> 1) * W + ((bx + cx) >> 1)]); if (e > err[m]) err[m] = e; }
  const x0 = ci * PASO - MITAD, z0 = cj * PASO - MITAD; return tolerancias.map((tol, q) => {
    num.fill(-1); const v = [], I = [], fal = faldones[q], P = (x, y) => { const k = y * W + x; if (num[k] < 0) { num[k] = v.length / 3; v.push(x0 + x * PASO, h[k], z0 + y * PASO); } return num[k]; }, canto = (x, y, u, w) => { const a = P(x, y), b = P(u, w), n = v.length / 3; v.push(x0 + x * PASO, h[y * W + x] - fal, z0 + y * PASO, x0 + u * PASO, h[w * W + u] - fal, z0 + w * PASO); I.push(a, b, n + 1, a, n + 1, n); };
    const va = (ax, ay, bx, by, cx, cy) => { const mx = (ax + bx) >> 1, my = (ay + by) >> 1; if (Math.abs(ax - cx) + Math.abs(ay - cy) > 1 && err[my * W + mx] > tol) { va(cx, cy, ax, ay, mx, my); va(bx, by, cx, cy, mx, my); } else { const a = P(ax, ay), b = P(bx, by), c = P(cx, cy), s = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (s > 0) I.push(a, c, b); else I.push(a, b, c); if (fal) for (const [x, y, u, w] of [[ax, ay, bx, by], [bx, by, cx, cy], [cx, cy, ax, ay]]) if ((x === u && (x === 0 || x === C)) || (y === w && (y === 0 || y === C))) canto(x, y, u, w); } };
    va(0, 0, C, C, C, 0); va(C, C, 0, 0, 0, C); return { v: Float32Array.from(v), i: Uint32Array.from(I) };
  });
}
/** Los 64 trozos de la tesela, cada uno en todos sus niveles, y la tesela entera de una vez para lo que queda muy lejos. */
export async function trocear(H, tolerancias, faldones, respiro = async () => {}) {
  const sal = []; for (let cj = 0; cj < NC; cj++) { for (let ci = 0; ci < NC; ci++) sal.push({ x: (ci + 0.5) * C * PASO - MITAD, z: (cj + 0.5) * C * PASO - MITAD, niveles: partir(H, ci * C, cj * C, C, tolerancias, faldones) }); await respiro(); }
  sal.lejos = partir(H, 0, 0, N, [1.5], [5])[0]; COORDS.clear(); await respiro(); return sal;
}

/** Los triángulos del suelo que se pisa: la tesela entera y un margen de las de al lado, por si se cruza el borde. */
export function pisable(trozos, nivel, margen = 26) {
  const P = [], I = []; for (let tz = -1; tz <= 1; tz++) for (let tx = -1; tx <= 1; tx++) for (const t of trozos) { const x = t.x + tx * LADO, z = t.z + tz * LADO; if (Math.abs(x) - MEDIO > MITAD + margen || Math.abs(z) - MEDIO > MITAD + margen) continue; const L = t.niveles[nivel], n = P.length / 3; for (let e = 0; e < L.v.length; e += 3) P.push(L.v[e] + tx * LADO, L.v[e + 1], L.v[e + 2] + tz * LADO); for (const k of L.i) I.push(k + n); }
  return { P: new Float32Array(P), I: new (P.length / 3 > 65535 ? Uint32Array : Uint16Array)(I) };
}

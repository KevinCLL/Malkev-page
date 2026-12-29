// El relieve de las dunas: un mar de arena que se repite cada 288 metros. En medio, una hondonada con el campamento; alrededor, un anillo de crestas con cuatro pasos.
// Cada cresta es una curva con su altura y dos caras, una tendida y otra a punto de caerse (33 grados). El suelo es la mayor de todas, con las juntas suaves.
import { LADO, MITAD, G, PASOS, HONDONADA, enRumbo } from './plano.js';

export const N = 512, PASO = LADO / N;
const sM = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
const lim = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), suave = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Ruido suave que casa por los bordes: `n` ondas por lado. */
function ruido(n, sem) {
  const g = new Float32Array(n * n); let s = sem * 7919 + 13; for (let i = 0; i < g.length; i++) { s = (s * 16807) % 2147483647; g[i] = s / 2147483647 * 2 - 1; }
  return (x, z) => { const u = ((x / LADO) % 1 + 1) % 1 * n, v = ((z / LADO) % 1 + 1) % 1 * n, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, p = a * a * a * (a * (a * 6 - 15) + 10), q = b * b * b * (b * (b * 6 - 15) + 10), i1 = (i + 1) % n, j1 = (j + 1) % n; const w = g[j * n + i], c = g[j * n + i1], d = g[j1 * n + i], e = g[j1 * n + i1]; return w + (c - w) * p + (d - w + (w - c - d + e) * p) * q; };
}

/** La cresta del anillo, por azimut (en radianes). */
export const anillo = (a) => 69 + 4.6 * Math.sin(2 * a + 0.6) + 4.2 * Math.sin(3 * a - 1.1) + 2.6 * Math.sin(5 * a + 2.2) + 1.3 * Math.sin(9 * a + 0.4) + 0.6 * Math.sin(16 * a + 1.0);
const danillo = (a) => 9.2 * Math.cos(2 * a + 0.6) + 12.6 * Math.cos(3 * a - 1.1) + 13 * Math.cos(5 * a + 2.2) + 11.7 * Math.cos(9 * a + 0.4) + 9.6 * Math.cos(16 * a + 1.0);
export const altoAnillo = (a) => { let h = 19.6 + 1.9 * Math.sin(2 * a + 2.0) + 1.5 * Math.sin(3 * a + 0.3) + 0.7 * Math.sin(7 * a + 1.7); for (const p of PASOS) { let d = (a / G - p.az) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; h -= p.hondo * Math.exp(-((d / p.ancho) ** 2)); } return h; };

/** Una curva suave por unos puntos [x, z, alto], cada medio metro o así. */
function curva(P, paso = 0.7) {
  const s = []; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)], n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / paso)); for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; s.push([0, 1, 2].map((e) => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t2 + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t3))); } } return s;
}
/** Brazos: crestas que salen del anillo o de la duna de la esquina. `iz` y `de`: la cuesta de cada lado, yendo del primer punto al último. */
const brazo = (az, largo, tuerce, { alto = null, baja = 0.6, iz = 0.62, de = 0.34, desde = 0 } = {}) => { const a = az * G, r0 = anillo(a) + desde, h0 = alto ?? altoAnillo(a) - 1.2, P = []; for (let i = 0; i <= 6; i++) { const t = i / 6, r = r0 + largo * t, b = a + tuerce * G * t * t * (68 / r0), u = 1 - t; P.push([Math.sin(b) * r, -Math.cos(b) * r, h0 * (u ** baja) * (1 - 0.0 * t)]); } return { P: curva(P), iz, de }; };
const E = MITAD;
export const BRAZOS = [
  brazo(37, 66, 22, { iz: 0.36, de: 0.62 }), brazo(74, 62, -20), brazo(136, 74, 18, { iz: 0.36, de: 0.62 }), brazo(207, 70, -24), brazo(-107, 60, 20, { iz: 0.36, de: 0.62 }), brazo(-64, 66, -16), brazo(-12, 60, -22),
  // la cuesta de los faroles: un lomo que baja del paso del norte al campamento
  { P: curva([[17.6, -67.5, 11.4], [11.5, -60, 10.6], [12.5, -51.5, 8.6], [17.5, -43.5, 6.2], [17.5, -36, 3.9], [12.5, -30, 1.9], [9.5, -25.5, 0.5]]), iz: 0.60, de: 0.52 },
  // la duna de la esquina, con cuatro brazos que se tuercen
  { P: curva([[E, E, 17.6], [E - 15, E + 9, 15.2], [E - 30, E + 8, 11.6], [E - 46, E - 2, 7.4], [E - 60, E - 4, 3.0]]), iz: 0.36, de: 0.62 },
  { P: curva([[E, E, 17.6], [E - 8, E - 15, 15.0], [E - 5, E - 31, 11.2], [E + 5, E - 46, 7.0], [E + 6, E - 62, 2.6]]), iz: 0.62, de: 0.38 },
  { P: curva([[E, E, 17.6], [E + 14, E - 8, 15.4], [E + 30, E - 5, 11.8], [E + 45, E + 6, 7.6], [E + 62, E + 7, 2.8]]), iz: 0.62, de: 0.36 },
  { P: curva([[E, E, 17.6], [E + 7, E + 14, 15.2], [E + 3, E + 30, 11.4], [E - 7, E + 46, 7.2], [E - 6, E + 60, 2.8]]), iz: 0.36, de: 0.60 },
];
/** Medialunas sueltas por los pasillos, todas parecidas: [x, z, alto, ancho, giro]. */
export const LUNAS = [[E - 4, -58, 3.9, 13, 0.10], [E + 7, 14, 3.3, 11, -0.20], [E - 7, 52, 2.8, 9.5, 0.25], [-66, E + 4, 3.6, 12, 0.05], [-6, E - 5, 4.1, 13.5, -0.12], [44, E + 6, 3.0, 10, 0.30], [-104, E - 40, 2.7, 9, 0.0], [101, -112, 3.1, 10.5, 0.15], [-112, -92, 3.4, 11, -0.10]];

const enTesela = (x) => x - LADO * Math.floor((x + MITAD) / LADO);
/** Levanta la tesela: N × N alturas, con el punto (0, 0) en la casilla N/2. `llanos`: [{ x, z, r, y }], donde va una casa. */
export async function levantar(respiro = async () => {}, llanos = []) {
  const H = new Float32Array(N * N), lento = ruido(7, 3), medio = ruido(17, 5), fino = ruido(37, 9), eps = 0.42;
  for (let j = 0; j < N; j++) { const z = j * PASO - MITAD; for (let i = 0; i < N; i++) {
    const x = i * PASO - MITAD, r = Math.hypot(x, z), a = Math.atan2(x, -z), R = anillo(a), s = 1 / Math.sqrt(1 + (danillo(a) / R) ** 2), d = (r - R) * s, top = altoAnillo(a), q = Math.sqrt(d * d + eps * eps) - eps;
    const m = medio(x, z), base = 0.9 + 1.5 * lento(x, z) + 0.45 * m, fuera = suave(HONDONADA - 6, HONDONADA + 14, r); let h = fuera * (base + 0.9) + (1 - fuera) * 0.20 * m;
    // por dentro cae a plomo de arena; por fuera, tendida y un poco cóncava
    const lad = d < 0 ? top - 0.655 * q : top - 0.36 * q + 0.00072 * Math.min(q, 60) ** 2; h = sM(h, lad, 2.6); H[j * N + i] = h;
  } if (j % 48 === 47) await respiro(); }
  for (const b of BRAZOS) { echa(H, b); await respiro(); } for (const l of LUNAS) luna(H, l);
  // olas pequeñas en las cuestas tendidas; nada en el campamento
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i * PASO - MITAD, z = j * PASO - MITAD, r = Math.hypot(x, z), o = j * N + i; H[o] += 0.10 * fino(x, z) * suave(20, 44, r) * suave(0.2, 3, H[o]); }
  for (let k = 0; k < 4; k++) { alisa(H); await respiro(); }
  for (const p of llanos) { const R = p.r + 1.6, n = Math.ceil(R / PASO) + 1, ci = Math.round((p.x + MITAD) / PASO), cj = Math.round((p.z + MITAD) / PASO); for (let j = cj - n; j <= cj + n; j++) for (let i = ci - n; i <= ci + n; i++) { const d = Math.hypot(i * PASO - MITAD - p.x, j * PASO - MITAD - p.z), k = 1 - suave(p.r + 0.15, R, d), o = ((j % N + N) % N) * N + (i % N + N) % N; H[o] += ((p.y ?? 0) - H[o]) * k; } }
  return H;
}
function echa(H, { P, iz, de }) {
  const n = P.length, eps = 0.42; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const p of P) { const w = Math.max(1, p[2]) / Math.min(iz, de) + 5; x0 = Math.min(x0, p[0] - w); z0 = Math.min(z0, p[1] - w); x1 = Math.max(x1, p[0] + w); z1 = Math.max(z1, p[1] + w); }
  const i0 = Math.floor((x0 + MITAD) / PASO), i1 = Math.ceil((x1 + MITAD) / PASO), j0 = Math.floor((z0 + MITAD) / PASO), j1 = Math.ceil((z1 + MITAD) / PASO), grupos = []; for (let k = 0; k < n - 1; k += 10) { const f = Math.min(n - 1, k + 10); let cx = 0, cz = 0; for (let q = k; q <= f; q++) { cx += P[q][0]; cz += P[q][1]; } cx /= f - k + 1; cz /= f - k + 1; let r = 0, cima = 0; for (let q = k; q <= f; q++) { r = Math.max(r, Math.hypot(P[q][0] - cx, P[q][1] - cz)); cima = Math.max(cima, P[q][2]); } grupos.push([k, f, cx, cz, r, cima]); }
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = i * PASO - MITAD, z = j * PASO - MITAD; let mejor = 1e9, lado = 1, pasa = 0, hi = -9, hd = -9; for (const [k, f, cx, cz, r, cima] of grupos) { const dg = Math.max(0, Math.hypot(x - cx, z - cz) - r); if (dg * dg > mejor && cima - iz * dg < hi && cima - de * dg < hd) continue; for (let q = k; q < f; q++) { const a = P[q], b = P[q + 1], ux = b[0] - a[0], uz = b[1] - a[1], wx = x - a[0], wz = z - a[1], t = lim((wx * ux + wz * uz) / (ux * ux + uz * uz)), dx = wx - ux * t, dz = wz - uz * t, d2 = dx * dx + dz * dz, al = a[2] + (b[2] - a[2]) * t, qs = Math.sqrt(d2 + eps * eps) - eps; hi = Math.max(hi, al - iz * qs); hd = Math.max(hd, al - de * qs); if (d2 < mejor) { mejor = d2; const lu = Math.sqrt(ux * ux + uz * uz); lado = (ux * dz - uz * dx) / lu; pasa = (q === 0 && t === 0) || (q === n - 2 && t === 1) ? Math.abs(dx * ux + dz * uz) / lu : 0; } } }
    const q = Math.sqrt(mejor + eps * eps) - eps, an = 0.8 + 0.9 * pasa, k = suave(-an, an, lado), s = iz + (de - iz) * k, h = hi + (hd - hi) * k + 0.0012 * Math.min(q, 40) ** 2 * lim((0.5 - s) * 8); if (h < -4) continue; const o = ((j % N + N) % N) * N + (i % N + N) % N; H[o] = sM(H[o], h, 1.8);
  }
}
/** Quita los pliegues finos que deja medir distancias a una curva hecha de tramos, sin redondear las crestas. */
function alisa(H) {
  const Q = H.slice(), n = N - 1; for (let j = 0; j < N; j++) { const a = ((j - 1) & n) * N, b = j * N, c = ((j + 1) & n) * N; for (let i = 0; i < N; i++) { const l = (i - 1) & n, r = (i + 1) & n, h = Q[b + i], m = (Q[b + l] + Q[b + r] + Q[a + i] + Q[c + i]) * 0.125 + (Q[a + l] + Q[a + r] + Q[c + l] + Q[c + r]) * 0.0625 + h * 0.25, e = Math.abs(m - h); H[b + i] = h + (m - h) * (1 - lim((e - 0.022) * 40)); } }
}
/** Una medialuna: tendida por donde llega el viento y con la cara de sotavento comida entre los dos cuernos. */
function luna(H, [cx, cz, alto, w, g]) {
  const L = w * 2.6, n = Math.ceil(L / PASO), c = Math.cos(0.455 + g), s = Math.sin(0.455 + g), ci = Math.round((cx + MITAD) / PASO), cj = Math.round((cz + MITAD) / PASO);
  for (let j = cj - n; j <= cj + n; j++) for (let i = ci - n; i <= ci + n; i++) { const x = i * PASO - MITAD - cx, z = j * PASO - MITAD - cz, u = x * c + z * s, v = -x * s + z * c, t = v / w; if (Math.abs(t) > 1.35) continue; const top = alto * (1 - t * t * 0.62) - (Math.abs(t) > 1 ? (Math.abs(t) - 1) * alto * 1.4 : 0), d = u - w * 0.62 * t * t, q = Math.sqrt(d * d + 0.16) - 0.4, h = top - (d > 0 ? 0.62 : 0.24) * q + 1.2 - 3.2 * (1 - suave(0, 1.1, top)); const o = ((j % N + N) % N) * N + (i % N + N) % N; if (top > 0) H[o] = sM(H[o], h, 1.1); }
}

/** Altura en cualquier punto, también fuera de la tesela. */
export const alturaDe = (H) => (x, z) => { const u = (x + MITAD) / PASO, v = (z + MITAD) / PASO, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, i0 = (i % N + N) % N, j0 = (j % N + N) % N, i1 = (i0 + 1) % N, j1 = (j0 + 1) % N, p = H[j0 * N + i0], q = H[j0 * N + i1], r = H[j1 * N + i0], s = H[j1 * N + i1]; return p + (q - p) * a + (r - p + (p - q - r + s) * a) * b; };
export { enTesela, lim, suave, sM };
/** ¿Hay una duna entre quien mira y ese punto? De cerca dice siempre que no. A lo lejos la arena se pinta con menos triángulos y su cresta puede quedar más baja que la de verdad: el margen cuenta con ello, para que nada asome sin dibujarse. */
export const tapadaPor = (S, alto, cerca = 34) => (x, y, z) => { const c = S.camara?.position; if (!c) return false; const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz); if (d < cerca) return false; const n = Math.ceil(d / 5); for (let k = 1; k < n; k++) { const t = k / n; if (alto(c.x + dx * t, c.z + dz * t) > c.y + (y - c.y) * t + (d * t < 55 ? 0.4 : d * t < 115 ? 0.6 : 1.2)) return true; } return false; };

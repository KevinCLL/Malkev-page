// forma.js · Para dar forma al hielo: un campo de distancias (dónde hay aire y dónde hielo) y la piel que lo separa, hecha malla.
// Solo sumas, productos, divisiones y raíces: así sale el mismo número en todos los navegadores y en el horno, y cada vértice casa con su luz.
import * as THREE from 'three';

const lim = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const suave = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const mezcla = (a, b, t) => a + (b - a) * t;
/** Mínimo y máximo que no hacen arista: `k` es lo ancho del redondeo, en metros. */
export const minS = (a, b, k) => { const h = lim(0.5 + 0.5 * (b - a) / k); return b + (a - b) * h - k * h * (1 - h); };
export const maxS = (a, b, k) => -minS(-a, -b, k);

// ——— ruido ———
const casa = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Ruido suave en tres dimensiones, de −1 a 1. */
export function ruido(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
  const a = casa(i, j, k), b = casa(i + 1, j, k), c = casa(i, j + 1, k), d = casa(i + 1, j + 1, k), e = casa(i, j, k + 1), f = casa(i + 1, j, k + 1), g = casa(i, j + 1, k + 1), h = casa(i + 1, j + 1, k + 1);
  const p = a + (b - a) * u, q = c + (d - c) * u, r = e + (f - e) * u, s = g + (h - g) * u, m = p + (q - p) * v, n = r + (s - r) * v; return (m + (n - m) * w) * 2 - 1;
}
export function nubes(x, y, z, octavas = 3, cae = 0.5) { let s = 0, a = 1, t = 0; for (let o = 0; o < octavas; o++) { s += ruido(x + o * 17.3, y + o * 9.1, z + o * 5.7) * a; t += a; a *= cae; x *= 2.03; y *= 2.03; z *= 2.03; } return s / t; }
/** Conchas: los huecos redondos que deja el aire al lamer el hielo. De 0 (arista) a 1 (fondo). */
export function conchas(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let m = 9, n = 9;
  for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = i + a, q = j + b, r = k + c, dx = p + 0.15 + casa(p, q, r) * 0.7 - x, dy = q + 0.15 + casa(p + 31, q, r) * 0.7 - y, dz = r + 0.15 + casa(p, q + 47, r) * 0.7 - z, d = dx * dx + dy * dy + dz * dz; if (d < m) { n = m; m = d; } else if (d < n) n = d; }
  return lim((Math.sqrt(n) - Math.sqrt(m)) * 1.35);
}

/**
 * La piel de un campo. `campo(x, y, z)`: metros hasta el hielo (positivo en el aire). `basto`, lo mismo sin adornos y más barato; `margen`, cuánto se pueden llevar.
 * `min` y `max`: la caja; `paso`: el lado de cada celda. `trozo(x, y, z)`: a qué malla va cada cara. Devuelve { nombre: geometría }.
 */
export async function piel({ campo, basto = campo, margen = 0, min, max, paso, trozo = () => '', respiro = async () => {}, fuera = null }) {
  const nx = Math.round((max[0] - min[0]) / paso) + 1, ny = Math.round((max[1] - min[1]) / paso) + 1, nz = Math.round((max[2] - min[2]) / paso) + 1, F = new Float32Array(nx * ny * nz), B = 6, diag = B * paso * 0.8661 + margen + paso * 1.8;
  for (let k0 = 0; k0 < nz; k0 += B) { for (let j0 = 0; j0 < ny; j0 += B) for (let i0 = 0; i0 < nx; i0 += B) {
    const i1 = Math.min(nx, i0 + B), j1 = Math.min(ny, j0 + B), k1 = Math.min(nz, k0 + B), d = basto(min[0] + (i0 + B / 2 - 0.5) * paso, min[1] + (j0 + B / 2 - 0.5) * paso, min[2] + (k0 + B / 2 - 0.5) * paso), lejos = d > diag || d < -diag;
    for (let k = k0; k < k1; k++) for (let j = j0; j < j1; j++) { let o = (k * ny + j) * nx + i0; for (let i = i0; i < i1; i++, o++) F[o] = lejos ? d : campo(min[0] + i * paso, min[1] + j * paso, min[2] + k * paso); }
  } await respiro(); }
  // Una cara con aire y hielo en damero (dos esquinas opuestas de cada) junta dos paredes en un solo vértice, y ahí sale una muesca negra en mitad del hielo. Se deshace dándole la vuelta a la esquina más dudosa, hasta que no quede ninguna.
  const planos = [[1, nx, nx - 1, ny - 1, nz], [1, nx * ny, nx - 1, ny, nz - 1], [nx, nx * ny, nx, ny - 1, nz - 1]]; for (let vuelta = 0, n = 1; n && vuelta < 9; vuelta++) { n = 0; for (const [p, q, a, b, c] of planos) { for (let k = 0; k < c; k++) for (let j = 0; j < b; j++) for (let i = 0, o = (k * ny + j) * nx; i < a; i++, o++) {
    const s = F[o] > 0; if (s !== F[o + p + q] > 0 || s === F[o + p] > 0 || s === F[o + q] > 0) continue; let m = o; for (const r of [o + p, o + q, o + p + q]) if (Math.abs(F[r]) < Math.abs(F[m])) m = r; F[m] = F[m] > 0 ? -Math.max(F[m], 1e-3) : Math.max(-F[m], 1e-3); n++; } await respiro(); } if (globalThis.CUENTA_DAMEROS) console.log('dameros', vuelta, n); }
  const cx = nx - 1, cy = ny - 1, cz = nz - 1, de = new Int32Array(cx * cy * cz).fill(-1), P = [], A = [[0, 1], [0, 2], [0, 4], [1, 3], [1, 5], [2, 3], [2, 6], [3, 7], [4, 5], [4, 6], [5, 7], [6, 7]], v = new Float64Array(8);
  for (let k = 0; k < cz; k++) { for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) {
    const o = (k * ny + j) * nx + i; let s = 0; for (let c = 0; c < 8; c++) { v[c] = F[o + (c & 1) + (c >> 1 & 1) * nx + (c >> 2) * nx * ny]; if (v[c] > 0) s |= 1 << c; } if (s === 0 || s === 255) continue;
    let x = 0, y = 0, z = 0, n = 0; for (const [a, b] of A) { if ((v[a] > 0) === (v[b] > 0)) continue; const t = v[a] / (v[a] - v[b]); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++; }
    de[(k * cy + j) * cx + i] = P.length / 3; P.push(min[0] + (i + x / n) * paso, min[1] + (j + y / n) * paso, min[2] + (k + z / n) * paso);
  } if (k % 8 === 0) await respiro(); }
  const N = new Float32Array(P.length), e = paso * 0.42; for (let i = 0; i < P.length; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2], a = campo(x + e, y - e, z - e), b = campo(x - e, y - e, z + e), c = campo(x - e, y + e, z - e), d = campo(x + e, y + e, z + e); let gx = a - b - c + d, gy = -a - b + c + d, gz = -a + b - c + d; const l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1; N[i] = gx / l; N[i + 1] = gy / l; N[i + 2] = gz / l; if (i % 6000 === 0) await respiro(); }
  const T = new Map(), cara = (a, b, c, d, dentro) => {   // dos triángulos, partidos por la diagonal corta
    if (a < 0 || b < 0 || c < 0 || d < 0) return; const x = (P[a * 3] + P[c * 3]) / 2, y = (P[a * 3 + 1] + P[c * 3 + 1]) / 2, z = (P[a * 3 + 2] + P[c * 3 + 2]) / 2; if (fuera?.(x, y, z)) return; const n = trozo(x, y, z); if (n === null) return; let l = T.get(n); if (!l) T.set(n, l = []);
    const L = (p, q) => { const x = P[p * 3] - P[q * 3], y = P[p * 3 + 1] - P[q * 3 + 1], z = P[p * 3 + 2] - P[q * 3 + 2]; return x * x + y * y + z * z; }; if (L(a, c) <= L(b, d)) dentro ? l.push(a, b, c, a, c, d) : l.push(a, c, b, a, d, c); else dentro ? l.push(a, b, d, b, c, d) : l.push(a, d, b, b, d, c);
  };
  const C = (i, j, k) => i < 0 || j < 0 || k < 0 || i >= cx || j >= cy || k >= cz ? -1 : de[(k * cy + j) * cx + i];
  for (let k = 0; k < nz; k++) { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const o = (k * ny + j) * nx + i, a = F[o] > 0;
    if (i < cx && a !== F[o + 1] > 0) cara(C(i, j - 1, k - 1), C(i, j, k - 1), C(i, j, k), C(i, j - 1, k), !a);
    if (j < cy && a !== F[o + nx] > 0) cara(C(i - 1, j, k - 1), C(i - 1, j, k), C(i, j, k), C(i, j, k - 1), !a);
    if (k < cz && a !== F[o + nx * ny] > 0) cara(C(i - 1, j - 1, k), C(i, j - 1, k), C(i, j, k), C(i - 1, j, k), !a);
  } if (k % 8 === 0) await respiro(); }
  const sal = {}; for (const [n, l] of T) {
    const pon = new Map(), p = [], q = [], I = new Array(l.length); for (let i = 0; i < l.length; i++) { const a = l[i]; let b = pon.get(a); if (b === undefined) { b = p.length / 3; pon.set(a, b); p.push(P[a * 3], P[a * 3 + 1], P[a * 3 + 2]); q.push(N[a * 3], N[a * 3 + 1], N[a * 3 + 2]); } I[i] = b; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(I); sal[n] = g;
  } return sal;
}

/** Una sábana de `nu`×`nv` celdas: `f(u, v)` da el punto, con u y v de 0 a 1. Las normales salen de la propia sábana. */
export function sabana(nu, nv, f, { cierra = false, vuelta = false } = {}) {
  const P = [], U = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = f(i / nu, j / nv); P.push(p[0], p[1], p[2]); U.push(i / nu, j / nv); }
  const w = nu + 1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i, b = a + 1, c = a + w, d = c + 1; vuelta ? I.push(a, c, b, b, c, d) : I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
  if (cierra) { const n = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * w, b = a + nu; let x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b); const l = Math.sqrt(x * x + y * y + z * z) || 1; x /= l; y /= l; z /= l; n.setXYZ(a, x, y, z); n.setXYZ(b, x, y, z); } }
  return g;
}

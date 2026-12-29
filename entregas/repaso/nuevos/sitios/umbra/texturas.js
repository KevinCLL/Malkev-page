// texturas.js · El dibujo menudo de la ceniza de Umbra (ondas finas, grano y alguna mota) y lo que deja quien pasa: la bota y la pata del gato.
// La baldosa va orientada con las dunas: su «x» es la dirección en la que avanzan. En el azul lleva hasta dónde tapa el sol rasante lo que cada onda tiene delante.
import * as THREE from 'three';
import { dado, lim, suave, N, K, SOL_ALTO } from './relieve.js';
import { TESELA } from './numeros.js';
export { TESELA };

export function textura(datos, w, h, formato, mapas, aniso = 1, tipo = THREE.HalfFloatType, repite = false) { const t = new THREE.DataTexture(datos, w, h, formato, tipo); t.magFilter = THREE.LinearFilter; t.minFilter = mapas ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = mapas; t.anisotropy = aniso; if (repite) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; }

/** Pendientes y sombra en una textura; altura en otra; y lo que cambia despacio (cielo que se ve, tono, sombra de contacto) en la tercera. R y A vienen hechas de numeros.js; `tono(i, j)`, de 0 a 1. */
export async function texturasCerca({ R, A, cielo, contacto, tono }, respiro) {
  const m = N / 2, C = new Uint8Array(m * m * 4); for (let j = 0; j < m; j++) { const v = lim((j + 0.25) / 2, 0, K - 1e-3), y = v | 0, b = v - y; for (let i = 0; i < m; i++) { const u = lim((i + 0.25) / 2, 0, K - 1e-3), x = u | 0, a = u - x, p = y * (K + 1) + x, o = (j * m + i) * 4, q = j * 2 * N + i * 2; C[o] = lim((cielo[p] * (1 - a) + cielo[p + 1] * a) * (1 - b) + (cielo[p + K + 1] * (1 - a) + cielo[p + K + 2] * a) * b) * 255; C[o + 1] = lim(tono(i * 2, j * 2)) * 255; C[o + 2] = contacto ? lim((contacto[q] + contacto[q + 1] + contacto[q + N] + contacto[q + N + 1]) / 4) * 255 : 0; C[o + 3] = 255; } if (!(j & 63)) await respiro(); }
  return { relieve: textura(R, N, N, THREE.RGBAFormat, true, 16), alto: textura(A, N, N, THREE.RedFormat, true, 8), mate: textura(C, m, m, THREE.RGBAFormat, true, 4, THREE.UnsignedByteType) };
}
/** Las que ya vienen hechas de numeros.js, convertidas en texturas. */
export const texturaGrano = (U, L) => textura(U, L, L, THREE.RGBAFormat, true, 8, THREE.UnsignedByteType, true), texturasLejos = ({ R, A }, n) => ({ relieve: textura(R, n, n, THREE.RGBAFormat, true, 16), alto: textura(A, n, n, THREE.RedFormat, true, 8) });

/** Suela izquierda (la derecha es su espejo) y las dos patas del gato, una al lado de la otra: rojo, la hondura; verde, lo de dentro; azul y alfa, la pendiente. 0,40 m de lado cada cuadro. */
export const HONDO = 0.075;
export function tejerHuellas(L = 128) {
  const W = L * 2, U = new Uint8Array(W * L * 4), A = new Float32Array(W * L), elipse = (x, y, cx, cy, a, b) => Math.hypot((x - cx) / a, (y - cy) / b), r = dado(5), borron = new Float32Array(64).map(() => r());
  for (let j = 0; j < L; j++) for (let i = 0; i < W; i++) {
    const x = ((i % L + 0.5) / L - 0.5) * 0.4, y = ((j + 0.5) / L - 0.5) * 0.4, o = (j * W + i) * 4; let h = 0.5, d = 0;
    if (i < L) {   // la bota: 31 × 12 cm, y mira hacia −y. El dibujo de la suela son lunas pequeñas
      const punta = elipse(x, y, 0.005, -0.072, 0.060, 0.086), talon = elipse(x, y, -0.002, 0.102, 0.044, 0.054), medioPie = Math.abs(x + 0.001) / (0.039 + 0.012 * Math.cos((y - 0.02) * 26)) + (y > -0.09 && y < 0.112 ? 0 : 9), q = Math.min(punta, talon, medioPie); d = 1 - suave(0.9, 1.07, q);
      const gx = ((x + 0.2) % 0.027) - 0.0135, gy = ((y + 0.2 + (Math.floor((x + 0.2) / 0.027) % 2) * 0.013) % 0.026) - 0.013, luna = Math.hypot(gx, gy) < 0.0098 && Math.hypot(gx - 0.0046, gy) > 0.0082 ? 1 : 0; h = 0.5 - d * (0.42 - 0.13 * luna) + 0.13 * suave(1.36, 1.08, q) * suave(0.96, 1.08, q) * (0.7 + 0.6 * borron[(Math.atan2(y, x) * 10 + 32) & 63]);
    } else for (const [cx, cy] of [[-0.035, -0.07], [0.035, 0.075]]) { const X = x - cx, Y = y - cy; let q = elipse(X, Y, 0, 0.006, 0.0125, 0.010); for (const [a, b] of [[-0.0135, -0.007], [-0.005, -0.0145], [0.005, -0.0145], [0.0135, -0.007]]) q = Math.min(q, elipse(X, Y, a, b, 0.0050, 0.0062)); const e = 1 - suave(0.75, 1.2, q); d = Math.max(d, e); h = Math.min(h, 0.5 - e * 0.2); }
    U[o] = lim(h) * 255; U[o + 1] = d * 255; A[j * W + i] = (h - 0.5) * HONDO;
  }
  const p = 0.4 / L; for (let j = 0; j < L; j++) for (let i = 0; i < W; i++) { const a = (i / L | 0) * L, i0 = Math.max(a, i - 1), i1 = Math.min(a + L - 1, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(L - 1, j + 1), o = (j * W + i) * 4; U[o + 2] = lim(0.5 + (A[j * W + i1] - A[j * W + i0]) / ((i1 - i0) * p) / 5) * 255; U[o + 3] = lim(0.5 + (A[j1 * W + i] - A[j0 * W + i]) / ((j1 - j0) * p) / 5) * 255; }
  return textura(U, W, L, THREE.RGBAFormat, true, 1, THREE.UnsignedByteType);
}
export const TAN_SOL = Math.tan(SOL_ALTO);

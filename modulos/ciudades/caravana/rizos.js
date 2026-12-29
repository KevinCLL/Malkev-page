// rizos.js · Las cuentas de los rizos de la arena, sin three, para que las pueda hacer otro hilo.
import { azarDe, ruido } from '../comun/ruidos.js';

/** Rizos de arena, sin costura: 18 olas por lado que se juntan y se bifurcan como las de verdad. RG: pendiente a favor y a través del viento; B: altura; A: grano. M × M. */
export function rizos(M = 512) {
  const r = azarDe('rizos de arena'), on = [], h = new Float32Array(M * M); for (let k = 0; k < 13; k++) { const g = () => (r() + r() + r() - 1.5) * 0.9; on.push([Math.round(19 + g() * 3.1), Math.round(g() * 4.6), r() * 6.283, 0.55 + 0.6 * r()]); }
  for (const [kx, ky, f, a] of on) for (let j = 0; j < M; j++) { const w = 6.2831853 / M, d = Math.cos(w * kx), e = Math.sin(w * kx); let c = Math.cos(w * ky * j + f), s = Math.sin(w * ky * j + f); for (let i = 0, o = j * M; i < M; i++, o++) { h[o] += a * c; const t = c * d - s * e; s = s * d + c * e; c = t; } }
  let m = 0; for (const v of h) m += v * v; m = Math.sqrt(m / h.length) * 1.5; for (let i = 0; i < h.length; i++) { const v = Math.max(-1.25, Math.min(1.25, h[i] / m)); h[i] = 0.5 + 0.5 * Math.sin(v * 1.256); h[i] = h[i] ** 1.25; }   // crestas algo más agudas que los valles
  const d = new Uint8Array(M * M * 4), ru = ruido(); for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const o = j * M + i, x = h[j * M + ((i + 1) % M)] - h[j * M + ((i + M - 1) % M)], y = h[((j + 1) % M) * M + i] - h[((j + M - 1) % M) * M + i]; d[o * 4] = Math.max(0, Math.min(255, 127.5 + x * 420)); d[o * 4 + 1] = Math.max(0, Math.min(255, 127.5 + y * 420)); d[o * 4 + 2] = h[o] * 255; d[o * 4 + 3] = (ru[((j & 255) * 256 + (i & 255)) * 4 + 3] * 0.6 + r() * 102) | 0; }
  return d;
}

// Horneado rápido de luz por vértice, repartido entre varios hilos. Solo para el banco de pruebas de este módulo.
import { Bvh } from './bvh.js';
const fract = (x) => x - Math.floor(x);
export function hornear({ pos, nor, tras, desde, hasta, tri, alb, luces, soles, amb, rayos }, bvh) {
  const n = hasta - desde, sal = new Float32Array(n * 12), T = tri;
  for (let i = 0; i < n; i++) {
    const v = (desde + i) * 3, nx = nor[v], ny = nor[v + 1], nz = nor[v + 2], px = pos[v] + nx * 0.03, py = pos[v + 1] + ny * 0.03, pz = pos[v + 2] + nz * 0.03, tr = tras[desde + i], o = i * 12;
    const giro = fract(Math.sin(v * 12.9898) * 43758.5453), ax = Math.abs(nx) > 0.9 ? 0 : 1, ay = ax ? 0 : 1; let ux = ay * nz, uy = -ax * nz, uz = ax * ny - ay * nx; { const l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l; } const wx = ny * uz - nz * uy, wy = nz * ux - nx * uz, wz = nx * uy - ny * ux;
    const sol = (x, y, z, X, Y, Z, s, k, t) => { const [sx, sy, sz] = s.dir, r = s.grosor * 0.00873 * Math.sqrt((k + 0.5) / 4), a = (k * 2.4 + giro * 6.28), dx = sx + r * Math.cos(a), dy = sy + r * Math.sin(a) * 0.7, dz = sz + r * Math.sin(a), nl = X * dx + Y * dy + Z * dz; let f = Math.max(nl, 0); const at = t > 0 ? t * Math.max(-nl, 0) * 0.55 : 0; if (f <= 0 && at <= 0) return 0; if (bvh.rayo(x, y, z, dx, dy, dz, 400, true) >= 0) { if (at <= 0) return 0; const q = bvh.rayo(x + dx * 0.9, y + dy * 0.9, z + dz * 0.9, dx, dy, dz, 400, true); return q >= 0 ? 0 : at; } return f + at; };
    // ambiente, con un rebote
    let r = 0, g = 0, b = 0; for (let k = 0; k < rayos; k++) {
      const u = (k + 0.5) / rayos, a = k * 2.399963 + giro * 6.2832, s = Math.sqrt(u), c = Math.sqrt(1 - u), dx = (ux * Math.cos(a) + wx * Math.sin(a)) * s + nx * c, dy = (uy * Math.cos(a) + wy * Math.sin(a)) * s + ny * c, dz = (uz * Math.cos(a) + wz * Math.sin(a)) * s + nz * c, h = bvh.rayo(px, py, pz, dx, dy, dz, 60);
      if (h < 0) { const q = dy * 0.5 + 0.5, w = Math.max(0, Math.min(1, dy * 3 + 0.5)); for (let e = 0; e < 3; e++) { const l = amb.suelo[e] * (1 - w) + amb.cielo[e] * w * (0.7 + 0.6 * q); if (e === 0) r += l; else if (e === 1) g += l; else b += l; } }
      else {
        const t = bvh.t, hx = px + dx * t, hy = py + dy * t, hz = pz + dz * t, q = h * 9; let X = (T[q + 4] - T[q + 1]) * (T[q + 8] - T[q + 2]) - (T[q + 5] - T[q + 2]) * (T[q + 7] - T[q + 1]), Y = (T[q + 5] - T[q + 2]) * (T[q + 6] - T[q]) - (T[q + 3] - T[q]) * (T[q + 8] - T[q + 2]), Z = (T[q + 3] - T[q]) * (T[q + 7] - T[q + 1]) - (T[q + 4] - T[q + 1]) * (T[q + 6] - T[q]); const l = Math.hypot(X, Y, Z) || 1, sg = X * dx + Y * dy + Z * dz > 0 ? -1 / l : 1 / l; X *= sg; Y *= sg; Z *= sg; const ar = alb[h * 6], ag = alb[h * 6 + 1], ab = alb[h * 6 + 2];
        let lr = (amb.cielo[0] + amb.suelo[0]) * 0.22, lg = (amb.cielo[1] + amb.suelo[1]) * 0.22, lb = (amb.cielo[2] + amb.suelo[2]) * 0.22;
        for (const s of soles) if (s.g === 0) { const f = sol(hx + X * 0.02, hy + Y * 0.02, hz + Z * 0.02, X, Y, Z, s, k & 3, 0); lr += f * s.color[0]; lg += f * s.color[1]; lb += f * s.color[2]; }
        if (k % 2 === 0) for (const L of luces) if (L.g === 0) { const qx = L.p[0] - hx, qy = L.p[1] - hy, qz = L.p[2] - hz, d2 = qx * qx + qy * qy + qz * qz; if (d2 > L.a * L.a) continue; const d = Math.sqrt(d2), nl = (X * qx + Y * qy + Z * qz) / d; if (nl <= 0) continue; const c2 = 1 - (d2 / (L.a * L.a)) ** 2, f = 2 * nl * c2 * c2 / (1 + d2); lr += f * L.c[0]; lg += f * L.c[1]; lb += f * L.c[2]; }
        r += lr * ar + alb[h * 6 + 3]; g += lg * ag + alb[h * 6 + 4]; b += lb * ab + alb[h * 6 + 5];
      }
    }
    sal[o] += r / rayos; sal[o + 1] += g / rayos; sal[o + 2] += b / rayos;
    for (const s of soles) { let f = 0; for (let k = 0; k < 4; k++) f += sol(px, py, pz, nx, ny, nz, s, k, tr) / 4; if (f > 0) { const q = o + s.g * 3; sal[q] += f * s.color[0]; sal[q + 1] += f * s.color[1]; sal[q + 2] += f * s.color[2]; } }
    for (let k = 0; k < luces.length; k++) { const L = luces[k], qx = L.p[0] - px, qy = L.p[1] - py, qz = L.p[2] - pz, d2 = qx * qx + qy * qy + qz * qz; if (d2 > L.a * L.a) continue; const d = Math.sqrt(d2) || 1e-3, nl = (nx * qx + ny * qy + nz * qz) / d; let f = Math.max(nl * 0.9 + 0.1, 0) + tr * Math.max(-nl, 0) * 0.5; if (f <= 0) continue; const c = 1 - (d2 / (L.a * L.a)) ** 2; f *= c * c / (1 + d2); if (f * Math.max(...L.c) < 0.002) continue; const j = 0.12, a = fract(giro + k * 0.618) * 6.28; if (bvh.rayo(px, py, pz, (qx + Math.cos(a) * j) / d, qy / d, (qz + Math.sin(a) * j) / d, d - 0.3, true) >= 0) continue; const q = o + L.g * 3; sal[q] += f * L.c[0]; sal[q + 1] += f * L.c[1]; sal[q + 2] += f * L.c[2]; }
  }
  return sal;
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { let bvh = null, d = null; self.onmessage = (e) => { if (e.data.tri) { d = e.data; bvh = new Bvh(d.tri); return; } const sal = hornear({ ...d, desde: e.data.desde, hasta: e.data.hasta }, bvh); self.postMessage({ desde: e.data.desde, sal }, [sal.buffer]); }; }

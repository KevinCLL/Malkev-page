// Árbol de cajas para lanzar rayos contra la geometría. Solo para el banco de pruebas de este módulo.
export class Bvh {
  /** tri: Float32Array con 9 números por triángulo. */
  constructor(tri) {
    const n = tri.length / 9; this.tri = tri; this.ord = new Uint32Array(n); const cen = new Float32Array(n * 3), lo = new Float32Array(n * 3), hi = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { this.ord[i] = i; for (let e = 0; e < 3; e++) { const a = tri[i * 9 + e], b = tri[i * 9 + 3 + e], c = tri[i * 9 + 6 + e]; lo[i * 3 + e] = Math.min(a, b, c); hi[i * 3 + e] = Math.max(a, b, c); cen[i * 3 + e] = (lo[i * 3 + e] + hi[i * 3 + e]) / 2; } }
    const cajas = [], hijos = [], ord = this.ord;
    const nodo = (a, b) => {
      const id = cajas.length / 6, L = [1e9, 1e9, 1e9], H = [-1e9, -1e9, -1e9], cl = [1e9, 1e9, 1e9], ch = [-1e9, -1e9, -1e9];
      for (let i = a; i < b; i++) { const t = ord[i] * 3; for (let e = 0; e < 3; e++) { if (lo[t + e] < L[e]) L[e] = lo[t + e]; if (hi[t + e] > H[e]) H[e] = hi[t + e]; if (cen[t + e] < cl[e]) cl[e] = cen[t + e]; if (cen[t + e] > ch[e]) ch[e] = cen[t + e]; } }
      cajas.push(L[0], L[1], L[2], H[0], H[1], H[2]); hijos.push(a, b);
      if (b - a <= 4) { hijos[id * 2 + 1] = -(b - a); return id; }
      let mej = 1e30, me = -1, mb = 0; for (let e = 0; e < 3; e++) { const w = ch[e] - cl[e]; if (w < 1e-6) continue; const N = 12, cu = new Int32Array(N), bl = [], bh = []; for (let k = 0; k < N; k++) { bl.push([1e9, 1e9, 1e9]); bh.push([-1e9, -1e9, -1e9]); } for (let i = a; i < b; i++) { const t = ord[i] * 3, k = Math.min(N - 1, ((cen[t + e] - cl[e]) / w * N) | 0); cu[k]++; for (let q = 0; q < 3; q++) { if (lo[t + q] < bl[k][q]) bl[k][q] = lo[t + q]; if (hi[t + q] > bh[k][q]) bh[k][q] = hi[t + q]; } }
        const area = (l, h) => { const x = Math.max(0, h[0] - l[0]), y = Math.max(0, h[1] - l[1]), z = Math.max(0, h[2] - l[2]); return x * y + y * z + z * x; }, der = new Float64Array(N); let l = [1e9, 1e9, 1e9], h = [-1e9, -1e9, -1e9], c = 0; for (let k = N - 1; k > 0; k--) { c += cu[k]; for (let q = 0; q < 3; q++) { l[q] = Math.min(l[q], bl[k][q]); h[q] = Math.max(h[q], bh[k][q]); } der[k] = c ? c * area(l, h) : 0; } l = [1e9, 1e9, 1e9]; h = [-1e9, -1e9, -1e9]; c = 0; for (let k = 0; k < N - 1; k++) { c += cu[k]; for (let q = 0; q < 3; q++) { l[q] = Math.min(l[q], bl[k][q]); h[q] = Math.max(h[q], bh[k][q]); } if (!c || c === b - a) continue; const co = c * area(l, h) + der[k + 1]; if (co < mej) { mej = co; me = e; mb = cl[e] + w * (k + 1) / N; } } }
      let m = a; if (me >= 0) { let j = b - 1; while (m <= j) { if (cen[ord[m] * 3 + me] < mb) m++; else { const t = ord[m]; ord[m] = ord[j]; ord[j] = t; j--; } } } if (m === a || m === b) m = (a + b) >> 1;
      const i = nodo(a, m), d = nodo(m, b); hijos[id * 2] = i; hijos[id * 2 + 1] = d; return id;
    };
    if (n) nodo(0, n); this.cajas = new Float32Array(cajas); this.hijos = new Int32Array(hijos); this.pila = new Int32Array(96); this.t = 0; this.i = -1;
  }
  /** Primer choque (o cualquiera, con `algo`). Devuelve el índice del triángulo o −1; la distancia queda en this.t. */
  rayo(ox, oy, oz, dx, dy, dz, max = 1e9, algo = false) {
    const C = this.cajas, H = this.hijos, T = this.tri, O = this.ord, P = this.pila; if (!C.length) return -1; let sp = 0, mejor = max, id = -1; const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9); P[sp++] = 0;
    while (sp) {
      const n = P[--sp], o = n * 6; let a = (C[o] - ox) * ix, b = (C[o + 3] - ox) * ix, t0 = Math.min(a, b), t1 = Math.max(a, b); a = (C[o + 1] - oy) * iy; b = (C[o + 4] - oy) * iy; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); a = (C[o + 2] - oz) * iz; b = (C[o + 5] - oz) * iz; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); if (t1 < Math.max(t0, 0) || t0 > mejor) continue;
      const h1 = H[n * 2 + 1]; if (h1 >= 0) { P[sp++] = H[n * 2]; P[sp++] = h1; continue; }
      for (let i = H[n * 2], e = i - h1; i < e; i++) { const q = O[i] * 9, ax = T[q], ay = T[q + 1], az = T[q + 2], ux = T[q + 3] - ax, uy = T[q + 4] - ay, uz = T[q + 5] - az, vx = T[q + 6] - ax, vy = T[q + 7] - ay, vz = T[q + 8] - az, px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz; if (det > -1e-10 && det < 1e-10) continue; const f = 1 / det, sx = ox - ax, sy = oy - ay, sz = oz - az, u = (sx * px + sy * py + sz * pz) * f; if (u < 0 || u > 1) continue; const wx = sy * uz - sz * uy, wy = sz * ux - sx * uz, wz = sx * uy - sy * ux, v = (dx * wx + dy * wy + dz * wz) * f; if (v < 0 || u + v > 1) continue; const t = (vx * wx + vy * wy + vz * wz) * f; if (t > 1e-4 && t < mejor) { mejor = t; id = O[i]; if (algo) { this.t = t; return id; } } }
    }
    this.t = mejor; return id;
  }
}

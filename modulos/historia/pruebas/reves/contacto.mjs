// contacto.mjs · A qué distancia están dos triángulos (0 si se cruzan). Lo usan flotan.mjs y sueltos.js.
const A = new Float64Array(18), punto = (px, py, pz, o) => {   // de un punto al triángulo que empieza en A[o], al cuadrado
  const ax = A[o], ay = A[o + 1], az = A[o + 2], bx = A[o + 3] - ax, by = A[o + 4] - ay, bz = A[o + 5] - az, cx = A[o + 6] - ax, cy = A[o + 7] - ay, cz = A[o + 8] - az, wx = px - ax, wy = py - ay, wz = pz - az;
  const d1 = bx * wx + by * wy + bz * wz, d2 = cx * wx + cy * wy + cz * wz; let u = 0, v = 0;
  if (!(d1 <= 0 && d2 <= 0)) {
    const bb = bx * bx + by * by + bz * bz, cc = cx * cx + cy * cy + cz * cz, bc = bx * cx + by * cy + bz * cz, d3 = d1 - bb, d4 = d2 - bc, d5 = d1 - bc, d6 = d2 - cc, vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
    if (d3 >= 0 && d4 <= d3) u = 1; else if (d6 >= 0 && d5 <= d6) v = 1; else if (vc <= 0 && d1 >= 0 && d3 <= 0) u = d1 / (d1 - d3 || 1); else if (vb <= 0 && d2 >= 0 && d6 <= 0) v = d2 / (d2 - d6 || 1); else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { v = (d4 - d3) / (d4 - d3 + d5 - d6 || 1); u = 1 - v; } else { const k = 1 / (va + vb + vc || 1); u = vb * k; v = vc * k; }
  }
  const x = wx - u * bx - v * cx, y = wy - u * by - v * cy, z = wz - u * bz - v * cz; return x * x + y * y + z * z;
}, cruza = (p, q, o) => {   // el lado de A[p] a A[q], ¿atraviesa el triángulo que empieza en A[o]?
  const dx = A[q] - A[p], dy = A[q + 1] - A[p + 1], dz = A[q + 2] - A[p + 2], e1x = A[o + 3] - A[o], e1y = A[o + 4] - A[o + 1], e1z = A[o + 5] - A[o + 2], e2x = A[o + 6] - A[o], e2y = A[o + 7] - A[o + 1], e2z = A[o + 8] - A[o + 2];
  const hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x, det = e1x * hx + e1y * hy + e1z * hz; if (det > -1e-14 && det < 1e-14) return false;
  const inv = 1 / det, sx = A[p] - A[o], sy = A[p + 1] - A[o + 1], sz = A[p + 2] - A[o + 2], u = (sx * hx + sy * hy + sz * hz) * inv; if (u < 0 || u > 1) return false;
  const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (dx * qx + dy * qy + dz * qz) * inv; if (v < 0 || u + v > 1) return false;
  const t = (e2x * qx + e2y * qy + e2z * qz) * inv; return t >= 0 && t <= 1;
}, lados = (a, b, c, d) => {   // entre dos lados, al cuadrado
  const ux = A[b] - A[a], uy = A[b + 1] - A[a + 1], uz = A[b + 2] - A[a + 2], vx = A[d] - A[c], vy = A[d + 1] - A[c + 1], vz = A[d + 2] - A[c + 2], wx = A[a] - A[c], wy = A[a + 1] - A[c + 1], wz = A[a + 2] - A[c + 2];
  const uu = ux * ux + uy * uy + uz * uz, vv = vx * vx + vy * vy + vz * vz, uv = ux * vx + uy * vy + uz * vz, uw = ux * wx + uy * wy + uz * wz, vw = vx * wx + vy * wy + vz * wz, D = uu * vv - uv * uv, k = x => x < 0 ? 0 : x > 1 ? 1 : x;
  let s = D > 1e-14 ? k((uv * vw - vv * uw) / D) : 0, t = vv > 1e-14 ? (uv * s + vw) / vv : 0; if (t < 0 || t > 1) { t = k(t); s = uu > 1e-14 ? k((uv * t - uw) / uu) : 0; }
  const x = wx + s * ux - t * vx, y = wy + s * uy - t * vy, z = wz + s * uz - t * vz; return x * x + y * y + z * z;
};
/** De T[i] a U[j], dos listas de triángulos (nueve números cada uno). `basta`: si ya se sabe que hay algo más cerca, no hace falta afinar. */
export function distanciaEntre(T, i, U, j, basta = Infinity) {
  const o = i * 9, q = j * 9; let lejos = 0; for (let e = 0; e < 3; e++) { const a = Math.min(T[o + e], T[o + 3 + e], T[o + 6 + e]), b = Math.max(T[o + e], T[o + 3 + e], T[o + 6 + e]), c = Math.min(U[q + e], U[q + 3 + e], U[q + 6 + e]), d = Math.max(U[q + e], U[q + 3 + e], U[q + 6 + e]), h = c > b ? c - b : a > d ? a - d : 0; lejos += h * h; } if (lejos > basta * basta) return Math.sqrt(lejos);
  for (let e = 0; e < 9; e++) { A[e] = T[o + e]; A[9 + e] = U[q + e]; }
  for (let e = 0; e < 3; e++) { const a = e * 3, b = (e + 1) % 3 * 3; if (cruza(a, b, 9) || cruza(9 + a, 9 + b, 0)) return 0; }
  let d = Infinity; for (let e = 0; e < 9; e += 3) d = Math.min(d, punto(A[e], A[e + 1], A[e + 2], 9), punto(A[9 + e], A[10 + e], A[11 + e], 0));
  for (let a = 0; a < 3; a++) for (let c = 0; c < 3; c++) d = Math.min(d, lados(a * 3, (a + 1) % 3 * 3, 9 + c * 3, 9 + (c + 1) % 3 * 3)); return Math.sqrt(d);
}
export const distancia = (T, i, j, basta) => distanciaEntre(T, i, T, j, basta);

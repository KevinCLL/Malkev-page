// Deja caer la sábana del ventanal con una tela de verdad (muelles, choques consigo misma y rozamiento) y guarda cómo queda en el suelo.
// node tela.mjs SALIDA.json [semilla] [grosor]
import { writeFileSync } from 'node:fs';
const [, , salida, semilla = '7', grosor = '.042', flex = '.05', flex4 = '.012', empuje = '0'] = process.argv;
const { sin, cos, abs, max, min, sqrt, floor, round, hypot, PI } = Math;
export const X0 = -2.96, X1 = 1.96, Y1 = 3.03, Z = -15.4, ALTO = 3.02, NX = 96, NY = 60, PINZAS = 9;
const W = X1 - X0, dx = W * 1.05 / NX, dy = ALTO / NY, n = (NX + 1) * (NY + 1), I = (i, j) => j * (NX + 1) + i, H = 1 / 240;
let T = +grosor; let s = +semilla >>> 0; const az = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const P = new Float64Array(n * 3), Q = new Float64Array(n * 3), N = new Float64Array(n * 3), fija = new Uint8Array(n), masa = new Float64Array(n).fill(1);
const mezcla = (a, b, k) => a + (b - a) * k, pinzaI = k => round(k * NX / (PINZAS - 1)), fas = Array.from({ length: 12 }, () => az() * 6.28);
for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const k = I(i, j) * 3, u = i / NX, v = j / NY; P[k] = mezcla(X0 + .02, X1 - .02, u); P[k + 1] = Y1 - j * dy; P[k + 2] = Z + (.02 + .05 * v) * sin(u * 39 + fas[0] + .5 * sin(v * 5 + fas[1])) + .018 * sin(u * 87 + v * 3 + fas[2]) + .03 * v * sin(u * 13 + fas[3]); }
Q.set(P); for (let k = 0; k < PINZAS; k++) for (const e of [0]) fija[I(min(NX, max(0, pinzaI(k) + e)), 0)] = 1;
const C = []; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
  if (i < NX) C.push([I(i, j), I(i + 1, j), dx, 1, 0]); if (j < NY) C.push([I(i, j), I(i, j + 1), dy, 1, 0]);
  if (i < NX && j < NY) { const l = hypot(dx, dy); C.push([I(i, j), I(i + 1, j + 1), l, .35, 0], [I(i + 1, j), I(i, j + 1), l, .35, 0]); }
  if (i < NX - 1) C.push([I(i, j), I(i + 2, j), dx * 2, +flex, 1]); if (j < NY - 1) C.push([I(i, j), I(i, j + 2), dy * 2, +flex, 1]);
  if (+flex4) { if (i < NX - 3) C.push([I(i, j), I(i + 4, j), dx * 4, +flex4, 1]); if (j < NY - 3) C.push([I(i, j), I(i, j + 4), dy * 4, +flex4, 1]); }
}
// en orden revuelto, para que no tire siempre hacia el mismo lado
for (let i = C.length - 1; i > 0; i--) { const j = floor(az() * (i + 1)); [C[i], C[j]] = [C[j], C[i]]; }
const m = C.length, A = new Int32Array(m), B = new Int32Array(m), L = new Float64Array(m), K = new Float64Array(m), D = new Uint8Array(m); C.forEach((c, i) => { A[i] = c[0] * 3; B[i] = c[1] * 3; L[i] = c[2]; K[i] = c[3]; D[i] = c[4]; });
function normales() { N.fill(0); for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = I(i, j) * 3, b = I(i, j + 1) * 3, c = I(i + 1, j + 1) * 3, d = I(i + 1, j) * 3, ux = P[c] - P[a], uy = P[c + 1] - P[a + 1], uz = P[c + 2] - P[a + 2], vx = P[d] - P[b], vy = P[d + 1] - P[b + 1], vz = P[d + 2] - P[b + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const q of [a, b, c, d]) { N[q] += x; N[q + 1] += y; N[q + 2] += z; } } for (let k = 0; k < n * 3; k += 3) { const l = sqrt(N[k] ** 2 + N[k + 1] ** 2 + N[k + 2] ** 2) || 1; N[k] /= l; N[k + 1] /= l; N[k + 2] /= l; } }
const TAM = 1 << 15, cab = new Int32Array(TAM), sig = new Int32Array(n), clave = (x, y, z) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & (TAM - 1);
let roces = 0; function consigo(mu) {
  cab.fill(-1); const c = 1 / T, T2 = T * T; roces = 0; for (let k = 0; k < n; k++) { const h = clave(floor(P[k * 3] * c), floor(P[k * 3 + 1] * c), floor(P[k * 3 + 2] * c)); sig[k] = cab[h]; cab[h] = k; }
  for (let k = 0; k < n; k++) { const a = k * 3, x = floor(P[a] * c), y = floor(P[a + 1] * c), z = floor(P[a + 2] * c), ik = k % (NX + 1), jk = (k / (NX + 1)) | 0;
    for (let dxx = -1; dxx <= 1; dxx++) for (let dyy = -1; dyy <= 1; dyy++) for (let dzz = -1; dzz <= 1; dzz++) for (let q = cab[clave(x + dxx, y + dyy, z + dzz)]; q >= 0; q = sig[q]) { if (q <= k) continue; const iq = q % (NX + 1), jq = (q / (NX + 1)) | 0; if (abs(iq - ik) < 2 && abs(jq - jk) < 2) continue; const b = q * 3, ex = P[b] - P[a], ey = P[b + 1] - P[a + 1], ez = P[b + 2] - P[a + 2], d2 = ex * ex + ey * ey + ez * ez; if (d2 >= T2 || d2 < 1e-12) continue; const d = sqrt(d2), nx = ex / d, ny = ey / d, nz = ez / d, w = .5 * (T - d) * .9, wa = fija[k] ? 0 : 1, wb = fija[q] ? 0 : 1; roces++;
      P[a] -= nx * w * wa; P[a + 1] -= ny * w * wa; P[a + 2] -= nz * w * wa; P[b] += nx * w * wb; P[b + 1] += ny * w * wb; P[b + 2] += nz * w * wb;
      let rx = P[a] - Q[a] - P[b] + Q[b], ry = P[a + 1] - Q[a + 1] - P[b + 1] + Q[b + 1], rz = P[a + 2] - Q[a + 2] - P[b + 2] + Q[b + 2]; const rn = rx * nx + ry * ny + rz * nz; rx -= rn * nx; ry -= rn * ny; rz -= rn * nz; const f = .5 * mu; P[a] -= rx * f * wa; P[a + 1] -= ry * f * wa; P[a + 2] -= rz * f * wa; P[b] += rx * f * wb; P[b + 1] += ry * f * wb; P[b + 2] += rz * f * wb; } }
}
let t = 0, g = 4.9; function paso({ aire = .02, freno = .9992, vueltas = 9, mu = .4, soplo = 1, cae = true } = {}) {
  t += H; if (round(t / H) % 3 === 0) normales(); const f = H * H;
  for (let k = 0; k < n; k++) { if (fija[k]) continue; const a = k * 3; let x = (P[a] - Q[a]) * freno, y = (P[a + 1] - Q[a + 1]) * freno, z = (P[a + 2] - Q[a + 2]) * freno; const dn = (x * N[a] + y * N[a + 1] + z * N[a + 2]) * aire; x -= dn * N[a]; y -= dn * N[a + 1]; z -= dn * N[a + 2]; Q[a] = P[a]; Q[a + 1] = P[a + 1]; Q[a + 2] = P[a + 2]; y -= g * f; if (soplo) { const px = P[a], py = P[a + 1]; z += f * (+empuje) + f * soplo * (.9 * sin(px * 1.9 + t * 2.1 + fas[4]) + .8 * sin(px * 4.3 + py * 2.2 - t * 3 + fas[5])); x += f * soplo * .5 * sin(px * 2.7 + py * 3.1 + t * 1.7 + fas[6]); } P[a] += x; P[a + 1] += y; P[a + 2] += z; }
  for (let v = 0; v < vueltas; v++) for (let i = 0; i < m; i++) { const a = A[i], b = B[i], x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], l = sqrt(x * x + y * y + z * z) || 1e-9; if (D[i] && l > L[i]) continue; let k = (l - L[i]) / l * .5 * K[i]; const wa = fija[a / 3] ? 0 : 1, wb = fija[b / 3] ? 0 : 1; if (wa + wb === 0) continue; k *= 2 / (wa + wb); P[a] += x * k * wa; P[a + 1] += y * k * wa; P[a + 2] += z * k * wa; P[b] -= x * k * wb; P[b + 1] -= y * k * wb; P[b + 2] -= z * k * wb; }
  if (cae) consigo(mu); const s0 = .012; for (let k = 0; k < n * 3; k += 3) { if (P[k + 1] < s0) { P[k + 1] = s0; P[k] += (Q[k] - P[k]) * .5; P[k + 2] += (Q[k + 2] - P[k + 2]) * .5; } P[k + 2] = max(-15.62, min(-14.3, P[k + 2])); P[k] = max(X0 - .12, min(X1 + .12, P[k])); }
}
const ini = Date.now(); for (let k = 0; k < 360; k++) paso({ freno: .985, soplo: .3, cae: false });
t = 0; for (let k = 0; k < 240 * 6.2; k++) { const q = floor((t - .05) / .19) + 1; for (let e = 0; e < min(PINZAS, q); e++) for (const d of [0]) fija[I(min(NX, max(0, pinzaI(e) + d)), 0)] = 0; const calma = t < 2.4 ? 0 : min(1, (t - 2.4) / 2), pesa = t < 2.6 ? 0 : min(1, (t - 2.6) / 1.8); g = 4.9 + 7 * pesa; T = +grosor * (1 - .3 * pesa); paso({ freno: mezcla(.9992, .97, calma), soplo: 1 - calma, aire: .022, mu: .45 }); if (k % 240 === 0) { let y = 0, z0 = 9, z1 = -99; for (let q = 0; q < n * 3; q += 3) { y = max(y, P[q + 1]); z0 = min(z0, P[q + 2]); z1 = max(z1, P[q + 2]); } console.log(t.toFixed(2), 'alto', y.toFixed(2), 'z', z0.toFixed(2), z1.toFixed(2), 'roces', roces, ((Date.now() - ini) / 1000).toFixed(1) + ' s'); } }
writeFileSync(salida, JSON.stringify({ NX, NY, P: Array.from(P, v => +v.toFixed(4)) })); console.log('hecho', ((Date.now() - ini) / 1000).toFixed(1), 's');

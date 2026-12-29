// De la postura simulada al fichero que carga El Trastero: sitios a 16 bits, sombra propia por las dos caras y la que deja en el suelo.
// node guarda.mjs postura.json trastero-sabana-pose.js
import { readFileSync, writeFileSync } from 'node:fs'; import { Bvh } from '/home/user/Malkev-page/modulos/historia/motor/bvh.js';
const [, , f, o] = process.argv, d = JSON.parse(readFileSync(f)), { NX, NY } = d, n = (NX + 1) * (NY + 1); let P = Float32Array.from(d.P);
const I = (i, j) => j * (NX + 1) + i, L = (v, a, b) => Math.max(a, Math.min(b, v));
// una pasada muy suave, para que no quede ningún pico suelto
{ const R = P.slice(); for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const a = I(i, j) * 3; for (let e = 0; e < 3; e++) { let s = 0, c = 0; for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const q = i + x, r = j + y; if (q < 0 || r < 0 || q > NX || r > NY) continue; s += P[I(q, r) * 3 + e]; c++; } R[a + e] = P[a + e] * .72 + s / c * .28; } } P = R; }
const K = 2, FX = NX * K, FY = NY * K, cr = (a, b, c, g, t) => .5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - g) * t * t + (-a + 3 * b - 3 * c + g) * t * t * t);
const M = new Float32Array((FX + 1) * (NY + 1) * 3), G = new Float32Array((FX + 1) * (FY + 1) * 3);
for (let j = 0; j <= NY; j++) for (let i = 0; i <= FX; i++) { const q = i / K, a = Math.min(NX - 1, Math.floor(q)), t = q - a; for (let e = 0; e < 3; e++) { const g = k => P[I(L(k, 0, NX), j) * 3 + e]; M[(j * (FX + 1) + i) * 3 + e] = cr(g(a - 1), g(a), g(a + 1), g(a + 2), t); } }
for (let j = 0; j <= FY; j++) for (let i = 0; i <= FX; i++) { const q = j / K, a = Math.min(NY - 1, Math.floor(q)), t = q - a; for (let e = 0; e < 3; e++) { const g = k => M[(L(k, 0, NY) * (FX + 1) + i) * 3 + e]; G[(j * (FX + 1) + i) * 3 + e] = cr(g(a - 1), g(a), g(a + 1), g(a + 2), t); } }
const T = [], N = new Float32Array(n * 3); for (let j = 0; j < FY; j++) for (let i = 0; i < FX; i++) { const a = j * (FX + 1) + i, b = a + FX + 1; for (const t of [[a, b, b + 1], [a, b + 1, a + 1]]) for (const v of t) T.push(G[v * 3], G[v * 3 + 1], G[v * 3 + 2]); }
for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) for (const [a, b, c] of [[I(i, j), I(i, j + 1), I(i + 1, j + 1)], [I(i, j), I(i + 1, j + 1), I(i + 1, j)]]) { const u = [0, 1, 2].map(e => P[b * 3 + e] - P[a * 3 + e]), v = [0, 1, 2].map(e => P[c * 3 + e] - P[a * 3 + e]), w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; for (const q of [a, b, c]) for (let e = 0; e < 3; e++) N[q * 3 + e] += w[e]; }
const bv = new Bvh(Float32Array.from(T)), R = 80, dirs = Array.from({ length: R }, (_, i) => { const r = Math.sqrt((i + .5) / R), a = i * 2.399963; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)]; });
const cielo = (p, w) => { const l = Math.hypot(...w); w = w.map(v => v / l); const a = Math.abs(w[1]) < .9 ? [0, 1, 0] : [1, 0, 0]; let u = [a[1] * w[2] - a[2] * w[1], a[2] * w[0] - a[0] * w[2], a[0] * w[1] - a[1] * w[0]]; const ul = Math.hypot(...u); u = u.map(v => v / ul); const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]], q = p.map((x, e) => x + w[e] * .006); let s = 0; for (const [x, y, z] of dirs) { const D = [0, 1, 2].map(e => u[e] * x + v[e] * y + w[e] * z), h = bv.rayo(...q, ...D, 1.1); const piso = D[1] < 0 ? -q[1] / D[1] : 99; if (h > 0 && h < piso) s += .22 + .5 * Math.min(1, h / 1.1) ** 2; else if (piso < 99) s += piso < .25 ? .4 : .75; else s += 1; } return s / R; };
const S = new Uint8Array(n * 2); let peor = 1, media = 0; for (let k = 0; k < n; k++) { const p = [P[k * 3], Math.max(.004, P[k * 3 + 1]), P[k * 3 + 2]], w = [N[k * 3], N[k * 3 + 1], N[k * 3 + 2]]; for (const c of [0, 1]) { const v = cielo(p, w.map(q => c ? -q : q)); S[k * 2 + c] = Math.round(255 * L(v, 0, 1)); if (v < peor) peor = v; media += v / n / 2; } }
// el suelo de alrededor
const sx0 = -3.4, sx1 = 2.4, sz0 = -16.1, sz1 = -14.1, SX = 116, SZ = 40, suelo = new Uint8Array(SX * SZ); for (let j = 0; j < SZ; j++) for (let i = 0; i < SX; i++) { const p = [sx0 + (sx1 - sx0) * (i + .5) / SX, .003, sz0 + (sz1 - sz0) * (j + .5) / SZ]; let s = 0; for (const [x, y, z] of dirs) if (!bv.tapa(p[0], p[1], p[2], x, z, y, 1.4)) s++; const borde = Math.min(1, i / 5, (SX - 1 - i) / 5, j / 4, (SZ - 1 - j) / 4); suelo[j * SX + i] = Math.round(255 * (1 - s / R) * L(borde, 0, 1)); }
const lo = [9, 9, 9], hi = [-99, -99, -99]; for (let k = 0; k < n * 3; k++) { const e = k % 3; if (e === 1) P[k] = Math.max(.006, P[k]); lo[e] = Math.min(lo[e], P[k]); hi[e] = Math.max(hi[e], P[k]); }
const Q = new Uint16Array(n * 3); for (let k = 0; k < n * 3; k++) { const e = k % 3; Q[k] = Math.round((P[k] - lo[e]) / (hi[e] - lo[e]) * 65535); }
const b64 = a => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64'), r4 = a => a.map(v => +v.toFixed(4));
writeFileSync(o, `// Cómo queda la sábana en el suelo: la simuló y la guardó dev/sabana (tela.mjs y guarda.mjs). No se toca a mano.
// P: sitios a 16 bits entre \`lo\` y \`hi\`; S: cielo que ve cada punto por sus dos caras; suelo: cuánto tapa el montón a la tarima.
export const POSTURA = { NX: ${NX}, NY: ${NY}, lo: ${JSON.stringify(r4(lo))}, hi: ${JSON.stringify(r4(hi))},
  P: '${b64(Q)}',
  S: '${b64(S)}',
  suelo: { x0: ${sx0}, x1: ${sx1}, z0: ${sz0}, z1: ${sz1}, ancho: ${SX}, alto: ${SZ}, d: '${b64(suelo)}' } };
`); console.log('sombra media', media.toFixed(2), 'la peor', peor.toFixed(2), 'caja', r4(lo), r4(hi));

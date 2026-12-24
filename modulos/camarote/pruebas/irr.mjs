// irradiancia y radiancia del entorno viejo (PMREM) vista desde el centro, por Monte Carlo
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
const cubos = [];
const cubo = (x, y, z, w, h, d, c, i = 1, dentro = false) => cubos.push({ c: [x, y, z], h: [w / 2, h / 2, d / 2], col: hex(c).map((v) => v * i), dentro, n: cubos.length });
cubo(0, 0, 0, 9, 3, 7.5, '#2a1d3f', 0.35, true);
cubo(0, -1.45, 0, 8.8, 0.05, 7.3, '#5a3726', 0.35);
for (const x of [-4.1, 4.1]) cubo(x, 1.3, 0, 0.12, 0.08, 6.5, '#a070ff', 7);
cubo(-2.8, 1.3, -3.4, 2.8, 0.08, 0.12, '#a070ff', 7); cubo(2.8, 1.3, -3.4, 2.8, 0.08, 0.12, '#a070ff', 7);
cubo(0, 1.45, 0, 1.2, 0.05, 1.2, '#f0dcff', 3);
cubo(0, -0.1, -3.6, 1.1, 1.1, 0.05, '#6f7bd8', 1.6);
cubo(-3.2, -0.2, -3.1, 0.25, 0.2, 0.25, '#ffc78a', 14); cubo(3.8, 0.1, -2.9, 0.35, 0.3, 0.35, '#ffb56e', 9); cubo(-1.1, -0.2, -3.0, 0.12, 0.12, 0.12, '#ffb56e', 16);
const rayo = (d) => { let best = 1e9, col = [0, 0, 0], id = -1; for (const q of cubos) { let t0 = -1e9, t1 = 1e9; for (let k = 0; k < 3; k++) { const a = (q.c[k] - q.h[k]) / (d[k] || 1e-12), b = (q.c[k] + q.h[k]) / (d[k] || 1e-12); t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); } const t = q.dentro ? t1 : t0; if (t0 <= t1 && t > 0 && t < best) { best = t; col = q.col; id = q.n; } } return [col, id]; };
const N = 4e5, dirs = { arriba: [0, 1, 0], abajo: [0, -1, 0], x: [1, 0, 0], zmas: [0, 0, 1], zmenos: [0, 0, -1] };
const E = Object.fromEntries(Object.keys(dirs).map((k) => [k, [0, 0, 0]])), med = [0, 0, 0], por = cubos.map(() => [0, 0, 0]);
for (let i = 0; i < N; i++) { const u = (i + 0.5) / N, z = 1 - 2 * u, a = i * 2.399963229728653, r = Math.sqrt(1 - z * z), d = [r * Math.cos(a), z, r * Math.sin(a)], [c, id] = rayo(d); for (let k = 0; k < 3; k++) { med[k] += c[k] / N; por[id][k] += c[k] * 4 * Math.PI / N; for (const n in dirs) { const co = Math.max(0, d[0] * dirs[n][0] + d[1] * dirs[n][1] + d[2] * dirs[n][2]); E[n][k] += c[k] * co * 4 * Math.PI / N; } } }
console.log('radiancia media', med.map((v) => +v.toFixed(4))); for (const n in E) console.log('E', n, E[n].map((v) => +v.toFixed(3))); por.forEach((p, i) => console.log('cubo', i, 'flujo', p.map((v) => +v.toFixed(3)), 'color', cubos[i].col.map((v) => +v.toFixed(3))));

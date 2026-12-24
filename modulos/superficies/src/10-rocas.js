
/* ---------------------------------------------------------------------
   Rocas, minerales, ruinas y construcciones. Mismo sistema que las
   plantas: funciones que llenan una Malla con dos o tres niveles.
   --------------------------------------------------------------------- */
const BLANCO = new THREE.Color(1, 1, 1);
const gris = (k) => new THREE.Color(k, k, k);

/** Recorta un bulto con planos al azar: cantos vivos de roca partida. */
function tallar(r, n, prof = 0.72) {
  const pl = []; for (let k = 0; k < n; k++) { const d = V3(r() * 2 - 1, r() * 1.6 - 0.8, r() * 2 - 1).normalize(); pl.push([d, prof + r() * (1 - prof) * 0.9]); }
  return (p) => { let k = 1; for (const [d, o] of pl) { const c = p.dot(d); if (c > o) k = Math.min(k, o / c); } return k; };
}
function rocaSuelta(M, r, C, d, g) {
  const n = d === 0 ? g.piezas : Math.min(2, g.piezas);
  for (let q = 0; q < n; q++) {
    const s = q === 0 ? 1 : 0.28 + r() * 0.3, a = r() * TAU, R = q === 0 ? 0 : 0.95 + r() * 0.45, T = tallar(r, g.planos, g.corte), f1 = r() * 9, ay = g.ach * (0.8 + r() * 0.4);
    M.bulto(Math.cos(a) * R * g.R, (ay * s * 0.42 - 0.08) * g.R, Math.sin(a) * R * g.R, g.R * s, g.R * s * ay, g.R * s * (0.75 + r() * 0.4), d === 0 ? (q ? 2 : 3) : d === 1 ? 2 : 1, (n0) => gris(0.86 + 0.22 * n0.y + 0.1 * Math.sin(n0.x * 9 + f1)), { f: (p) => T(p) * (1 + g.rugo * Math.sin(p.x * 7 + f1) * Math.sin(p.y * 6 + f1 * 2) * Math.sin(p.z * 8)) });
  }
}
function cantosRodados(M, r, C, d, g) {
  const n = d === 0 ? g.n : Math.ceil(g.n / 2); for (let k = 0; k < n; k++) { const a = r() * TAU, R = Math.sqrt(r()) * g.R, s = g.tam * (0.35 + r() * r() * 1.2), f1 = r() * 9; M.bulto(Math.cos(a) * R, s * 0.25, Math.sin(a) * R, s, s * (0.5 + r() * 0.25), s * (0.7 + r() * 0.4), d === 0 ? 1 : 0, () => gris(0.8 + 0.3 * fract(f1)), { f: (p) => 0.94 + 0.08 * Math.sin(p.x * 4 + f1) }); }
}
function monolito(M, r, C, d, g) {
  const n = 1 + (g.grupo ? (r() * 3 | 0) : 0); for (let k = 0; k < n; k++) { const T = tallar(r, 12, 0.62), a = r() * TAU, R = k ? g.alto * 0.3 : 0, h = g.alto * (k ? 0.35 + r() * 0.35 : 1), an = h * g.ancho, inc = (r() - 0.5) * 0.35, f1 = r() * 9; M.bulto(Math.cos(a) * R + inc * h * 0.3, h * 0.42, Math.sin(a) * R, an, h * 0.6, an * (0.45 + r() * 0.35), d === 0 ? 3 : d === 1 ? 2 : 1, (n0) => gris(0.82 + 0.2 * n0.y + 0.08 * Math.sin(n0.y * 14 + f1)), { f: (p) => T(p) * (1 + 0.05 * Math.sin(p.y * 16 + f1)) }); }
}
function aguja(M, r, C, d, g) {
  const n = 1 + (r() * g.grupo | 0); for (let k = 0; k < n; k++) {
    const h = g.alto * (k ? 0.3 + r() * 0.45 : 1), a = r() * TAU, R = k ? g.alto * (0.12 + r() * 0.14) : 0, f1 = r() * 9, f2 = r() * 9, N = d === 0 ? 16 : d === 1 ? 8 : 4, L = d === 0 ? 14 : d === 1 ? 9 : 5, per = [];
    for (let q = 0; q <= N; q++) { const t = q / N, est = g.estratos ? 1 + 0.16 * Math.sin(t * 34 + f1) + 0.10 * Math.sin(t * 71) : 1; per.push([Math.max(0.001, h * g.ancho * Math.pow(1 - t, g.punta) * est * (q === N ? 0 : 1) * (1 + 0.12 * Math.sin(t * 9 + f2))), t * h - 0.06 * h]); }
    M.torno(Math.cos(a) * R, 0, Math.sin(a) * R, per, L, (t, u) => gris((g.estratos ? 0.82 + 0.2 * Math.sin(t * 34 + f1) : 0.88) + 0.1 * Math.sin(u * TAU * 3 + f2)), { onda: 0.22, ondas: 3, giro: 0.35, incl: { x: (r() - 0.5) * 0.18, z: (r() - 0.5) * 0.18 } });
  }
}
function pinaculo(M, r, C, d, g) {
  const n = 2 + (r() * 3 | 0); for (let k = 0; k < n; k++) {
    const h = g.alto * (k ? 0.45 + r() * 0.5 : 1), a = k * 2.4 + r(), R = k ? g.alto * (0.18 + r() * 0.2) : 0, f1 = r() * 9, N = d === 0 ? 20 : 8, L = d === 0 ? 14 : 7, w = h * 0.085 * (0.8 + r() * 0.5), per = [];
    for (let q = 0; q <= N; q++) { const t = q / N; let e = 1.9 - 1.25 * Math.min(1, t * 1.9) + 0.22 * Math.sin(t * 24 + f1); if (t > 0.84) e = 1.75 * Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.92) / 0.09, 2))) + 0.25 * (1 - t); per.push([Math.max(0.01, w * e), t * h - 0.05 * h]); }
    M.torno(Math.cos(a) * R, 0, Math.sin(a) * R, per, L, (t) => (t > 0.84 ? gris(0.62) : mixColor(gris(1.02), new THREE.Color(1.1, 0.86, 0.72), 0.5 + 0.5 * Math.sin(t * 30 + f1))), { onda: 0.14, ondas: 4, giro: 0.2 });
  }
}
function cristalRoca(M, r, C, d, g) {
  const n = d === 0 ? g.n : d === 1 ? Math.ceil(g.n * 0.6) : 4; for (let k = 0; k < n; k++) { const an = k * 2.4 + r() * 0.8, u = k / n, L = g.alto * (k === 0 ? 1 : (1 - u * 0.75) * (0.45 + r() * 0.5)), R = L * g.grosor * (0.75 + r() * 0.5), el = 1.52 - Math.min(1.1, u * 1.2 * g.abre + (k ? 0.12 : 0)); M.prisma(V3(Math.cos(an) * R * 0.9, -L * 0.14, Math.sin(an) * R * 0.9), dirDe(an, el), L, R, g.lados, (t, s) => mixColor(osc(C.cristal[0], 0.7), C.cristal[1], clamp(t * 0.7 + (s % 3) * 0.17, 0, 1)), { em: g.brillo, rot: r() * 3, irreg: 0.18, desvio: 0.45, tr: 0.7, punta: 0.16 + r() * 0.16 }); }
  if (d === 0) for (let k = 0; k < 14; k++) { const an = r() * TAU, R = g.alto * (0.14 + r() * 0.28), L = g.alto * (0.05 + r() * 0.1); M.prisma(V3(Math.cos(an) * R, -L * 0.2, Math.sin(an) * R), dirDe(an, 0.8 + r() * 0.7), L, L * 0.2, 5, (t) => mixColor(C.cristal[0], C.cristal[1], t), { em: g.brillo, rot: r() * 3, tr: 0.7 }); }
}
function columnas(M, r, C, d, g) {
  const N = d === 0 ? g.n : d === 1 ? g.n - 1 : 2, a = g.a, f1 = r() * 9; for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) { const k = -i - j; if (Math.abs(k) > N) continue; const esc = d === 2 ? g.n / 2 : 1, x = a * esc * 1.732 * (i + j / 2), z = a * esc * 1.5 * j, dd = Math.hypot(x, z) / (a * 1.732 * g.n), h = g.alto * clamp((1.05 - dd * 0.85) * (0.75 + 0.5 * fract(Math.sin(i * 127.1 + j * 311.7 + f1) * 43758.5)), 0.04, 1.3); const to = 0.78 + 0.3 * fract(Math.sin(i * 269.5 + j * 183.3) * 43758.5); const base = M.nv; const lados = 6; const inc = (r() - 0.5) * 0.02; const cT = gris(to * 1.12), cL = gris(to * 0.86);
    for (let s = 0; s < lados; s++) { const a0 = s / 6 * TAU + Math.PI / 6, a1 = (s + 1) / 6 * TAU + Math.PI / 6, q = a * esc * 0.985; const b = M.nv; M.v(x + Math.cos(a0) * q, -0.8, z + Math.sin(a0) * q, gris(to * 0.7)); M.v(x + Math.cos(a1) * q, -0.8, z + Math.sin(a1) * q, gris(to * 0.7)); M.v(x + Math.cos(a1) * q + inc * h, h, z + Math.sin(a1) * q, cL); M.v(x + Math.cos(a0) * q + inc * h, h, z + Math.sin(a0) * q, cL); M.q(b, b + 3, b + 2, b + 1); }
    const c = M.v(x + inc * h, h + 0.02 * a, z, cT); const p0 = M.nv; for (let s = 0; s < 6; s++) { const a0 = s / 6 * TAU + Math.PI / 6; M.v(x + Math.cos(a0) * a * esc * 0.985 + inc * h, h, z + Math.sin(a0) * a * esc * 0.985, cT); } for (let s = 0; s < 6; s++) M.t(c, p0 + (s + 1) % 6, p0 + s); }
}
function arco(M, r, C, d, g) {
  const L = g.luz, H = g.alto, f1 = r() * 9, N = d === 0 ? 26 : d === 1 ? 14 : 8, pts = []; for (let k = 0; k <= N; k++) { const t = k / N, a = Math.PI * t; pts.push(V3(-Math.cos(a) * L * (1 + 0.08 * Math.sin(a * 3 + f1)), Math.pow(Math.sin(a), 0.72) * H - 1.4 * (1 - Math.sin(a)), Math.sin(a * 2 + f1) * L * 0.10)); }
  for (const q of [0.24, 0.52]) { const a = pts[0], b = pts[pts.length - 1]; pts.unshift(V3(a.x, -1.4 - L * q, a.z)); pts.push(V3(b.x, -1.4 - L * q, b.z)); } // las patas siguen bajo tierra: en una ladera, la de abajo no se queda en el aire
  M.tubo(pts, (t) => H * g.grosor * (1.55 - 1.0 * Math.sin(t * Math.PI) + 0.14 * Math.sin(t * 23 + f1) + 0.09 * Math.sin(t * 51)), d === 0 ? 14 : d === 1 ? 9 : 6, (t, u) => gris(0.84 + 0.16 * Math.sin(t * 28 + u * 3 + f1)), { secc: (a, t) => 1 + 0.16 * Math.sin(a * 2 + t * 5 + f1) + 0.07 * Math.sin(a * 5 + t * 17) });
}

/* --- ruinas y reliquias ---------------------------------------------- */
function columnaRota(M, r, x, z, h, R, d, tumbada = false) {
  const lad = d === 0 ? 16 : 8, col = (t) => gris(0.95 + 0.12 * Math.sin(t * 14)); const ac = d === 0 ? (a) => 0.94 + 0.06 * Math.abs(Math.cos(a * 5)) : null;
  if (tumbada) { const a = r() * TAU; M.tubo([V3(x, R * 0.7, z), V3(x + Math.cos(a) * h * 0.5, R * 0.8, z + Math.sin(a) * h * 0.5), V3(x + Math.cos(a) * h, R * 0.65, z + Math.sin(a) * h)], R, lad, col, { secc: ac, punta: 0.05 }); return; }
  M.caja(x, R * 0.3, z, R * 3, R * 1.2, R * 3, gris(0.9)); M.tubo([V3(x, 0, z), V3(x, h * 0.5, z), V3(x + (r() - 0.5) * R * 0.3, h, z + (r() - 0.5) * R * 0.3)], (t) => R * (1.06 - t * 0.12), lad, col, { secc: ac, punta: 0.35 });
}
function ruina(M, r, C, d, g) {
  const n = g.cols, R = g.R; for (let k = 0; k < n; k++) { const a = k / n * TAU, h = g.alto * (r() > 0.45 ? 1 : 0.2 + r() * 0.6); columnaRota(M, r, Math.cos(a) * R, Math.sin(a) * R, h, g.alto * 0.075, d, r() > 0.86); if (h === g.alto && k % 2 === 0) M.caja(Math.cos(a + Math.PI / n) * R * 0.98, h + g.alto * 0.05, Math.sin(a + Math.PI / n) * R * 0.98, g.alto * 0.2, g.alto * 0.13, R * TAU / n * 1.08, gris(1.0), { ry: -a - Math.PI / n }); }
  M.torno(0, -1.2, 0, [[R * 1.35, 0], [R * 1.35, 1.35], [R * 1.22, 1.36], [R * 1.22, 1.62], [0.01, 1.64]], d === 0 ? 40 : 16, (t) => gris(0.86 + 0.1 * t));
  M.torno(0, 0.4, 0, [[R * 0.30, 0], [R * 0.26, g.alto * 0.22], [R * 0.32, g.alto * 0.24], [0.01, g.alto * 0.25]], d === 0 ? 24 : 10, gris(0.95));
  M.bulto(0, g.alto * 0.46, 0, g.alto * 0.12, g.alto * 0.12, g.alto * 0.12, d === 0 ? 2 : 1, C.luz, { em: 1.6 });
}
function obelisco(M, r, C, d, g) {
  const h = g.alto, w = h * 0.075; M.caja(0, 0.1 * w, 0, w * 3.4, w * 2, w * 3.4, gris(0.8)); M.caja(0, h * 0.46, 0, w * 1.9, h * 0.94, w * 1.9, (t) => gris(0.75 + 0.25 * t), { techo: 0.68 }); M.caja(0, h * 0.965, 0, w * 1.9 * 0.68, w * 1.7, w * 1.9 * 0.68, gris(1.1), { techo: 0.02 });
  if (d < 2) for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2; for (let k = 0; k < (d === 0 ? 14 : 5); k++) { const y = h * (0.12 + 0.78 * (k + r() * 0.5) / 14 * (d === 0 ? 1 : 2.6)), ww = lerp(w * 0.955, w * 0.955 * 0.68, y / h) + 0.02, l = w * (0.15 + r() * 0.5); M.caja(Math.sin(a) * ww, y, Math.cos(a) * ww, l, h * (0.006 + (r() > 0.6 ? 0.02 : 0)), 0.05, C.luz, { ry: a, em: 1.7 }); } }
}
function estatua(M, r, C, d, g) {
  const h = g.alto, lad = d === 0 ? 22 : d === 1 ? 12 : 7, c = (t) => gris(0.82 + 0.25 * t); M.caja(0, h * 0.04, 0, h * 0.42, h * 0.12, h * 0.42, gris(0.8)); M.caja(0, h * 0.115, 0, h * 0.34, h * 0.05, h * 0.34, gris(0.95));
  if (g.pose === 'cabeza') {
    M.bulto(0, h * 0.52, 0, h * 0.19, h * 0.42, h * 0.20, d === 0 ? 4 : 2, (n) => gris(0.85 + 0.15 * n.y), { f: (p) => { const cara = Math.max(0, p.z); let k = tallar0(p); k += 0.20 * Math.exp(-(p.x * p.x) / 0.012) * smooth(-0.35, 0.05, p.y) * smooth(0.28, 0.12, p.y) * cara; k -= 0.15 * Math.exp(-(Math.pow(Math.abs(p.x) - 0.36, 2) / 0.022 + Math.pow(p.y - 0.2, 2) / 0.010)) * cara; k += 0.09 * Math.exp(-(Math.pow(p.y - 0.34, 2) / 0.006)) * cara; k += 0.06 * Math.exp(-(p.x * p.x / 0.05 + Math.pow(p.y + 0.5, 2) / 0.004)) * cara; return k; } });
    if (d < 2) for (const s of [-1, 1]) M.bulto(s * h * 0.066, h * 0.60, h * 0.155, h * 0.017, h * 0.010, h * 0.012, 1, C.luz, { em: 2 });
    return;
  }
  if (g.pose === 'ajedrez') {
    const P0 = { peon: [[0.2, 0], [0.2, 0.05], [0.13, 0.1], [0.08, 0.3], [0.07, 0.48], [0.13, 0.52], [0.07, 0.56], [0.12, 0.64], [0.14, 0.74], [0.11, 0.84], [0.01, 0.88]], torre: [[0.22, 0], [0.22, 0.07], [0.15, 0.12], [0.12, 0.35], [0.12, 0.6], [0.18, 0.68], [0.18, 0.86], [0.13, 0.86], [0.13, 0.8], [0.01, 0.8]], alfil: [[0.21, 0], [0.21, 0.06], [0.13, 0.12], [0.07, 0.35], [0.06, 0.58], [0.13, 0.62], [0.07, 0.66], [0.11, 0.76], [0.08, 0.9], [0.03, 0.96], [0.035, 1.0], [0.01, 1.03]], reina: [[0.23, 0], [0.23, 0.07], [0.14, 0.13], [0.08, 0.38], [0.07, 0.68], [0.15, 0.72], [0.08, 0.76], [0.14, 0.95], [0.10, 0.96], [0.05, 0.98], [0.05, 1.04], [0.01, 1.06]], rey: [[0.23, 0], [0.23, 0.07], [0.14, 0.13], [0.09, 0.38], [0.08, 0.68], [0.15, 0.72], [0.09, 0.76], [0.13, 0.96], [0.06, 1.0], [0.01, 1.02]] }[g.pieza];
    M.p.length = M.c.length = M.d.length = M.i.length = M.nf.length = 0; M.torno(0, 0, 0, P0.map(([a, b]) => [a * h, b * h]), d === 0 ? 40 : d === 1 ? 20 : 10, (t) => gris(0.9 + 0.15 * t)); if (g.pieza === 'rey') { M.caja(0, h * 1.09, 0, h * 0.03, h * 0.16, h * 0.03, gris(1)); M.caja(0, h * 1.1, 0, h * 0.1, h * 0.03, h * 0.03, gris(1)); } return;
  }
  M.torno(0, h * 0.13, 0, [[h * 0.13, 0], [h * 0.12, h * 0.1], [h * 0.085, h * 0.3], [h * 0.10, h * 0.42], [h * 0.115, h * 0.5], [h * 0.05, h * 0.56], [h * 0.035, h * 0.6]], lad, c, { onda: 0.12, ondas: 7 });
  M.bulto(0, h * 0.80, 0, h * 0.055, h * 0.075, h * 0.06, d === 0 ? 2 : 1, gris(1)); M.torno(0, h * 0.80, 0, [[h * 0.085, -h * 0.07], [h * 0.09, 0], [h * 0.065, h * 0.09], [0.01, h * 0.12]], lad, gris(0.85), {});
  for (const s of [-1, 1]) { const b = g.pose === 'ofrenda' ? [V3(s * h * 0.10, h * 0.6, 0), V3(s * h * 0.17, h * 0.5, h * 0.05), V3(s * h * 0.06, h * 0.54, h * 0.18)] : [V3(s * h * 0.10, h * 0.6, 0), V3(s * h * 0.20, h * 0.76, 0), V3(s * h * 0.07, h * 0.98, h * 0.02)]; M.tubo(curvaDe(b, d === 0 ? 8 : 3), (t) => h * 0.03 * (1.2 - t * 0.5), d === 0 ? 8 : 5, gris(0.95)); }
  const oy = g.pose === 'ofrenda' ? h * 0.57 : h * 1.02; M.bulto(0, oy, g.pose === 'ofrenda' ? h * 0.18 : h * 0.02, h * 0.05, h * 0.05, h * 0.05, d === 0 ? 2 : 1, C.luz, { em: 2 });
}
const tallar0 = (p) => 1 - 0.18 * Math.pow(Math.abs(p.x), 3) - 0.12 * Math.max(0, -p.z);
function curvaDe(ps, n) { const c = new THREE.CatmullRomCurve3(ps); return c.getPoints(n); }
function fosil(M, r, C, d, g) {
  const L = g.largo, n = d === 0 ? 11 : 6, hueso = (t) => mixColor(new THREE.Color(0.95, 0.90, 0.78), new THREE.Color(0.72, 0.64, 0.5), t), H = L * 0.24, sp = [];
  for (let k = 0; k <= 12; k++) { const t = k / 12; sp.push(V3((t - 0.5) * L, H * (0.35 + 0.75 * Math.sin(t * 2.7 + 0.2)) - (t > 0.75 ? (t - 0.75) * L * 0.35 : 0), Math.sin(t * 4) * L * 0.03)); }
  M.tubo(sp, (t) => L * 0.017 * (0.35 + Math.sin(t * 3) * 1.1) * (d === 0 ? 1 + 0.35 * Math.sin(t * 120) : 1), d === 0 ? 7 : 4, hueso);
  for (let k = 0; k < n; k++) { const t = 0.16 + 0.56 * k / (n - 1), i = Math.floor(t * 12), p = sp[i].clone().lerp(sp[i + 1], t * 12 - i), an = H * (0.55 + 0.75 * Math.sin((t - 0.1) / 0.7 * Math.PI)); if (r() < 0.12) continue; for (const s of [-1, 1]) { const corte = r() > 0.8 ? 0.55 : 1, q = []; for (let j = 0; j <= (d === 0 ? 8 : 4); j++) { const a = j / (d === 0 ? 8 : 4) * 2.5 * corte; q.push(V3(p.x + a * L * 0.008, p.y - (1 - Math.cos(a)) * an * 0.72, p.z + s * Math.sin(a) * an * 0.95)); } M.tubo(q, (u) => L * 0.0085 * (1.15 - u * 0.75), d === 0 ? 5 : 3, hueso); } }
  const c0 = sp[0]; M.bulto(c0.x - L * 0.075, c0.y - L * 0.012, c0.z, L * 0.10, L * 0.048, L * 0.05, d === 0 ? 3 : 1, (p) => hueso(0.5 - p.y * 0.5), { f: (p) => { let k = 1; k -= 0.30 * Math.exp(-(Math.pow(p.x + 0.05, 2) / 0.03 + Math.pow(Math.abs(p.z) - 0.75, 2) / 0.06 + Math.pow(p.y - 0.35, 2) / 0.05)); k -= 0.25 * smooth(-0.2, -0.9, p.x) * Math.abs(p.z); return k; } });
  M.bulto(c0.x - L * 0.085, c0.y - L * 0.055, c0.z, L * 0.082, L * 0.014, L * 0.034, d === 0 ? 2 : 1, hueso(0.6));
  if (d === 0) for (let k = 0; k < 9; k++) for (const s of [-1, 1]) M.torno(c0.x - L * (0.165 - k * 0.012), c0.y - L * 0.042, c0.z + s * L * (0.012 + k * 0.0024), [[L * 0.0035, 0], [0.001, -L * 0.016]], 5, hueso(0));
  if (g.cuernos) for (const s of [-1, 1]) M.tubo(curva(V3(c0.x - L * 0.03, c0.y + L * 0.02, s * L * 0.03), V3(0.6, 0.7, s * 0.6), L * 0.17, 7, V3(-1.6, 0.7, 0)), (t) => L * 0.012 * (1 - t), 6, hueso);
}

/* --- construcciones --------------------------------------------------- */
// El canal aDat.w ≥ 2 marca paredes con ventanas; el número de encima (2..3) elige la densidad.
function torre(M, r, C, d, g) {
  const h = g.alto, w = g.ancho, tipo = g.forma, cp = C.muro, ven = 2.0 + g.ventanas; const c = (k) => osc(cp, k);
  const cuerpo = (x, z, sx, sy, sz, y0, ry = 0, techo = 1) => { M.caja(x, y0 + sy / 2, z, sx, sy, sz, (t, nx, ny) => c(ny > 0 ? 0.6 : 0.85 + 0.2 * t), { ry, techo, fa: ven, sinBase: true }); };
  if (tipo === 'escalonada') { let y = -14, s = w, tot = h + 14; const n = 3 + (r() * 3 | 0); for (let k = 0; k < n; k++) { const hh = tot * (k === 0 ? 0.42 : 0.58 / (n - 1)); cuerpo(0, 0, s, hh, s * g.prop, y); y += hh; if (d < 2) M.caja(0, y + 0.25, 0, s * 1.02, 0.5, s * g.prop * 1.02, k % 2 ? C.luz : c(0.5), { em: k % 2 ? 1.4 : 0 }); s *= 0.72 + r() * 0.12; } if (d < 2) M.tubo([V3(0, y, 0), V3(0, y + h * 0.10, 0), V3(0, y + h * 0.2, 0)], (t) => w * 0.03 * (1 - t * 0.85), 5, c(0.7)); M.bulto(0, y + h * 0.2, 0, w * 0.03, w * 0.03, w * 0.03, 1, C.luz2, { em: 2.4 }); }
  else if (tipo === 'cilindro') { const lad = d === 0 ? 28 : d === 1 ? 16 : 8, R = w * 0.5, per = [[R, -14], [R, h * 0.86], [R * 1.12, h * 0.87], [R * 1.12, h * 0.92], [R * 0.75, h * 0.93], [R * 0.7, h], [0.1, h * 1.01]]; M.torno(0, 0, 0, per, lad, (t) => c(0.95 - 0.3 * (t > 0.6 ? 1 : 0)), { fa: ven }); for (let k = 0; k < (d === 0 ? 4 : d === 1 ? 2 : 0); k++) { const y = h * (0.2 + 0.18 * k); M.torno(0, y, 0, [[R * 1.0, 0], [R * 1.14, 0.4], [R * 1.14, 1.2], [R, 1.6]], lad, C.luz, { em: 1.3 }); } }
  else if (tipo === 'torsion') { const N = d === 0 ? 22 : d === 1 ? 10 : 4, gir = g.giro; const base = M.nv; for (let k = 0; k <= N; k++) { const t = k / N, y = -14 + (h + 14) * t, s = w * 0.5 * (1 - 0.45 * t * t), a = gir * t; for (let q = 0; q < 4; q++) for (const e of [0, 1]) { const an = a + (q + e) * Math.PI / 2 + Math.PI / 4; M.v(Math.cos(an) * s * 1.414, y, Math.sin(an) * s * 1.414, c(0.8 + 0.25 * t), 0, 0, 0, ven); } } for (let k = 0; k < N; k++) for (let q = 0; q < 4; q++) { const a = base + k * 8 + q * 2, b = a + 1, e = a + 8, f = b + 8; M.q(a, e, f, b); } const s2 = w * 0.55 * 0.5; M.caja(0, h + 0.4, 0, s2 * 1.6, 1, s2 * 1.6, C.luz, { em: 1.2, ry: -gir }); }
  else if (tipo === 'gemelas') { for (const s of [-1, 1]) { cuerpo(s * w * 0.36, 0, w * 0.42, h * (s > 0 ? 1 : 0.84) + 14, w * 0.6 * g.prop, -14, 0, 0.8); if (d < 2) M.caja(s * w * 0.36, h * (s > 0 ? 1 : 0.84) + 0.4, 0, w * 0.2, 0.8, w * 0.3, C.luz2, { em: 1.6 }); } for (let k = 0; k < (d === 2 ? 1 : 3); k++) M.caja(0, h * (0.3 + k * 0.2), 0, w * 0.55, w * 0.07, w * 0.16, k === 1 ? C.luz : c(0.7), { em: k === 1 ? 1.2 : 0, fa: 0 }); }
  else if (tipo === 'aguja') { const N = d === 0 ? 14 : d === 1 ? 8 : 5, lad = d === 0 ? 16 : 8, per = []; for (let k = 0; k <= N; k++) { const t = k / N; per.push([Math.max(0.05, w * 0.5 * (Math.pow(1 - t, 1.6) + 0.045) * (1 + 0.5 * Math.exp(-Math.pow((t - 0.62) / 0.05, 2)))), -14 + (h * 1.25 + 14) * t]); } M.torno(0, 0, 0, per, lad, (t) => c(0.75 + 0.4 * t), { fa: ven }); M.bulto(0, h * 0.68, 0, w * 0.24, w * 0.07, w * 0.24, d === 0 ? 2 : 1, C.luz, { em: 1.2 }); }
  else { // bloque con módulos salientes
    cuerpo(0, 0, w, h + 14, w * g.prop, -14); const n = d === 0 ? 9 : d === 1 ? 5 : 0; for (let k = 0; k < n; k++) { const f = r() * 4 | 0, y = h * (0.1 + r() * 0.8), hh = h * (0.05 + r() * 0.12), a = f * Math.PI / 2, s = f % 2 ? w * 0.5 : w * g.prop * 0.5; M.caja(Math.sin(a) * (f % 2 ? w * 0.5 : 0) + (f % 2 ? 0 : (r() - 0.5) * w * 0.5), y, Math.cos(a) * (f % 2 ? 0 : w * g.prop * 0.5) + (f % 2 ? (r() - 0.5) * w * 0.5 : 0), w * 0.3, hh, w * 0.3, (t, nx, ny) => c(ny > 0 ? 0.6 : 1.05), { fa: ven }); } if (d < 2) { M.caja(0, h + 0.7, 0, w * 1.02, 1.4, w * g.prop * 1.02, c(0.55)); M.caja(0, h * 0.72, 0, w * 1.012, 0.9, w * g.prop * 1.012, C.luz, { em: 1.5 }); } }
}
function cupula(M, r, C, d, g) {
  const R = g.R, lad = d === 0 ? 32 : d === 1 ? 18 : 10, per = [], N = d === 0 ? 10 : 5; for (let k = 0; k <= N; k++) { const a = k / N * Math.PI / 2; per.push([Math.max(0.02, Math.cos(a) * R), Math.sin(a) * R * g.alt]); }
  M.torno(0, -3, 0, [[R * 1.08, 0], [R * 1.08, 4.2], [R * 1.0, 4.3]], lad, osc(C.muro, 0.75)); M.torno(0, 1.3, 0, per, lad, (t, u) => mixColor(C.muro, C.luz, (Math.round(u * lad) % 4 === 0) ? 0.5 : 0.12), { fa: 3.6, em: 0.08 }); M.torno(0, 1.15, 0, [[R * 1.10, 0], [R * 1.10, 0.35], [R * 1.0, 0.4]], lad, C.luz, { em: 1.5 });
  if (d < 2) { M.torno(0, 1.2 + R * g.alt, 0, [[R * 0.13, -0.1], [R * 0.10, R * 0.10], [0.02, R * 0.12]], 12, C.luz2, { em: 1.6 }); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; M.caja(Math.cos(a) * R * 1.1, 1.4, Math.sin(a) * R * 1.1, R * 0.28, 2.8, R * 0.28, osc(C.muro, 0.9), { ry: -a }); M.caja(Math.cos(a) * R * 1.245, 1.2, Math.sin(a) * R * 1.245, 0.1, 1.9, R * 0.14, C.luz, { ry: -a, em: 1.2 }); } }
}
function antena(M, r, C, d, g) {
  const h = g.alto, w = h * 0.05, c = osc(C.muro, 1.05), lad = d === 0 ? 5 : 3; const pie = [0, 1, 2].map((k) => V3(Math.cos(k / 3 * TAU) * w * 1.6, -0.5, Math.sin(k / 3 * TAU) * w * 1.6)), top = V3(0, h, 0); for (const p of pie) M.tubo([p, p.clone().lerp(top, 0.5), p.clone().lerp(top, 0.97)], h * 0.006, lad, c);
  const n = d === 0 ? 12 : d === 1 ? 6 : 0; for (let k = 1; k < n; k++) { const t = k / n; for (let q = 0; q < 3; q++) { const a = pie[q].clone().lerp(top, t), b = pie[(q + 1) % 3].clone().lerp(top, t), e = pie[(q + 1) % 3].clone().lerp(top, Math.min(0.97, t + 1 / n)); M.tubo([a, a.clone().lerp(b, 0.5), b], h * 0.0032, 3, c, { tapa: false }); M.tubo([a, a.clone().lerp(e, 0.5), e], h * 0.0026, 3, c, { tapa: false }); } }
  if (d === 2) M.torno(0, 0, 0, [[w * 1.3, 0], [w * 0.1, h]], 4, c); const y = h * (0.55 + r() * 0.3), R = h * 0.12, az = r() * TAU, ej = V3(Math.cos(az) * 0.85, 0.5, Math.sin(az) * 0.85).normalize(), l1 = V3(-ej.z, 0, ej.x).normalize(), l2 = ej.clone().cross(l1), nn = d === 0 ? 20 : 9, b0 = M.nv, cen = ej.clone().multiplyScalar(R * 0.25).add(V3(0, y, 0));
  for (let k = 0; k <= 3; k++) for (let s = 0; s < nn; s++) { const a = s / nn * TAU, q = k / 3 * R, hh = q * q / R * 0.45; M.v(cen.x + l1.x * Math.cos(a) * q + l2.x * Math.sin(a) * q + ej.x * hh, cen.y + l1.y * Math.cos(a) * q + l2.y * Math.sin(a) * q + ej.y * hh, cen.z + l1.z * Math.cos(a) * q + l2.z * Math.sin(a) * q + ej.z * hh, gris(0.95)); } for (let k = 0; k < 3; k++) for (let s = 0; s < nn; s++) { const s1 = (s + 1) % nn; M.q(b0 + k * nn + s, b0 + k * nn + s1, b0 + (k + 1) * nn + s1, b0 + (k + 1) * nn + s); }
  M.bulto(cen.x + ej.x * R * 0.6, cen.y + ej.y * R * 0.6, cen.z + ej.z * R * 0.6, R * 0.07, R * 0.07, R * 0.07, 1, C.luz, { em: 1.6 }); M.bulto(0, h * 1.01, 0, h * 0.014, h * 0.014, h * 0.014, 1, C.luz2, { em: 3, fa: 1.5 });
}
/* --- piezas de los mundos con reglas propias -------------------------- */
function cubos(M, r, C, d, g) { // árbol y rocas de mundo pixelado
  const u = g.u, col = g.col; if (g.que === 'arbol') { const h = 4 + (r() * 3 | 0); for (let k = 0; k < h; k++) M.caja(0, (k + 0.5) * u, 0, u, u, u, osc(C.tronco, 0.8 + 0.3 * (k % 2))); for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) for (let y = 0; y < 4; y++) { const lim = [2, 2, 1, 1][y]; if (Math.abs(x) > lim || Math.abs(z) > lim) continue; if (Math.abs(x) === lim && Math.abs(z) === lim && r() > 0.45) continue; if (d > 0 && Math.abs(x) < lim && Math.abs(z) < lim && y < 3) continue; M.caja(x * u, (h - 1 + y + 0.5) * u, z * u, u, u, u, osc(C.hoja[(x + z + y + 9) % 3], 0.75 + 0.4 * r()), {}); } } else { const n = 2 + (r() * 4 | 0); for (let k = 0; k < n; k++) M.caja(((r() * 3 | 0) - 1) * u, ((k ? r() * 2 | 0 : 0) + 0.5) * u, ((r() * 3 | 0) - 1) * u, u, u, u, gris(0.7 + 0.5 * r())); if (g.brilla) M.caja(0, 1.5 * u, 0, u, u, u, C.luz, { em: 1.2 }); }
}
function papel(M, r, C, d, g) { // grullas y árboles de papel plegado
  const c = [C.hoja[0], C.hoja[1], C.hoja[2]].map((x) => mixColor(x, BLANCO, 0.45)); const tri = (a, b, e, col) => { const k = M.nv; for (const p of [a, b, e]) M.v(p.x, p.y, p.z, col); M.t(k, k + 1, k + 2); };
  if (g.que === 'arbol') { const n = 4, h = g.alto; M.prisma(V3(0, -0.3, 0), ARR, h * 0.4, h * 0.03, 4, mixColor(C.tronco, BLANCO, 0.3), {}); for (let k = 0; k < n; k++) { const y = h * (0.2 + k * 0.2), R = h * 0.26 * (1 - k * 0.2), H = h * 0.34; for (let s = 0; s < 6; s++) { const a0 = s / 6 * TAU + k * 0.5, am = a0 + TAU / 12, a1 = a0 + TAU / 6; const A = V3(Math.cos(a0) * R, y, Math.sin(a0) * R), B = V3(Math.cos(am) * R * 0.72, y + H * 0.10, Math.sin(am) * R * 0.72), D = V3(Math.cos(a1) * R, y, Math.sin(a1) * R), T = V3(0, y + H, 0); tri(A, T, B, osc(c[k % 3], 1.0)); tri(B, T, D, osc(c[k % 3], 0.72)); } } }
  else { const s = g.alto; const cu = V3(0, s * 0.5, 0), P1 = V3(s * 0.55, s * 0.95, 0), P2 = V3(-s * 0.6, s * 0.85, 0), B1 = V3(0.12 * s, 0, 0), B2 = V3(-0.12 * s, 0, 0), W1 = V3(0, s * 0.75, s * 0.85), W2 = V3(0, s * 0.75, -s * 0.85), cc = c[r() * 3 | 0]; for (const W of [W1, W2]) { tri(B1, W, cu, cc); tri(cu, W, B2, osc(cc, 0.75)); } tri(B1, cu, P1, osc(cc, 0.9)); tri(P1, V3(s * 0.75, s * 0.8, 0), V3(s * 0.5, s * 0.82, 0.02), osc(cc, 0.6)); tri(B2, P2, cu, osc(cc, 0.85)); tri(B1, B2, V3(0, 0.3 * s, 0.12 * s), osc(cc, 0.7)); tri(B2, B1, V3(0, 0.3 * s, -0.12 * s), osc(cc, 0.7)); }
}
function engranaje(M, r, C, d, g) {
  const R = g.R, n = g.dientes, gr = R * 0.16, y0 = R * g.asoma, t = r() * TAU, inc = g.incl; const c = C.muro, lad = n * 4; const e1 = V3(Math.cos(t), 0, Math.sin(t)), e2 = V3(-Math.sin(t) * Math.sin(inc), Math.cos(inc), Math.cos(t) * Math.sin(inc)), ej = e1.clone().cross(e2); const pt = (a, q, h) => V3(e1.x * Math.cos(a) * q + e2.x * Math.sin(a) * q + ej.x * h, y0 + e1.y * Math.cos(a) * q + e2.y * Math.sin(a) * q + ej.y * h, e1.z * Math.cos(a) * q + e2.z * Math.sin(a) * q + ej.z * h); const rad = (k) => ((k % 4) < 2 ? R : R * 0.86); const paso = d === 0 ? 1 : 2;
  for (let k = 0; k < lad; k += paso) { const a0 = k / lad * TAU, a1 = (k + paso) / lad * TAU, r0 = rad(k), r1 = rad(k + (paso === 1 ? 1 : 2)), ri = R * 0.55; for (const h of [gr, -gr]) { const f = M.nv; const k1 = osc(c, 1.0); for (const p of [pt(a0, ri, h), pt(a1, ri, h), pt(a1, r1, h), pt(a0, r0, h)]) M.v(p.x, p.y, p.z, k1); if (h > 0) M.q(f, f + 3, f + 2, f + 1); else M.q(f, f + 1, f + 2, f + 3); } let f = M.nv; for (const p of [pt(a0, r0, -gr), pt(a1, r1, -gr), pt(a1, r1, gr), pt(a0, r0, gr)]) M.v(p.x, p.y, p.z, osc(c, 0.75)); M.q(f, f + 1, f + 2, f + 3); f = M.nv; for (const p of [pt(a0, ri, -gr), pt(a1, ri, -gr), pt(a1, ri, gr), pt(a0, ri, gr)]) M.v(p.x, p.y, p.z, C.luz, 0, 0.9); M.q(f, f + 3, f + 2, f + 1); }
  for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; M.tubo([pt(a, 0, 0), pt(a, R * 0.3, 0), pt(a, R * 0.6, 0)], R * 0.06, 6, osc(c, 0.9)); } M.tubo([pt(0, 0, -gr * 2.2), pt(0, 0, 0), pt(0, 0, gr * 2.2)], R * 0.16, d === 0 ? 14 : 8, osc(c, 0.8));
}

function isla(M, r, C, d, g) { // isla flotante: prado arriba, raíz de roca abajo, árboles y cascada
  const R = g.R, lad = d === 0 ? 26 : d === 1 ? 14 : 8, f1 = r() * 9, H = R * (1.0 + r() * 0.7), N = d === 0 ? 9 : 5, on = (a, k) => 1 + 0.20 * Math.sin(a * 2 + f1) + 0.12 * Math.sin(a * 5 + f1 * 2) + 0.10 * Math.sin(a * 3 + k * 4), base = M.nv;
  const nivel = (k) => k / N; for (let k = 0; k <= N; k++) { const t = nivel(k), q = Math.pow(1 - t, 0.62) * (0.8 + 0.2 * Math.sin(t * 13 + f1)); for (let s = 0; s < lad; s++) { const a = s / lad * TAU, rr = R * q * on(a, t) * (0.93 + 0.14 * r()); M.v(Math.cos(a) * rr, -t * H, Math.sin(a) * rr, mixColor(osc(C.roca, 0.55 + 0.3 * r()), osc(C.roca, 1.15), 0.5 + 0.5 * Math.sin(t * 22))); } }
  for (let k = 0; k < N; k++) for (let s = 0; s < lad; s++) { const s1 = (s + 1) % lad, a = base + k * lad + s, b = base + k * lad + s1; M.q(a, b, b + lad, a + lad); }
  const b2 = M.nv; const top = [1, 0.7, 0.35]; top.forEach((q, k) => { for (let s = 0; s < lad; s++) { const a = s / lad * TAU; M.v(Math.cos(a) * R * q * on(a, 0), k * R * 0.05 + (k ? r() * R * 0.03 : 0), Math.sin(a) * R * q * on(a, 0), osc(C.hierba, 0.8 + 0.4 * r())); } }); const c = M.v(0, R * 0.13, 0, C.hierba);
  for (let k = 0; k < 2; k++) for (let s = 0; s < lad; s++) { const s1 = (s + 1) % lad, a = b2 + k * lad + s, b = b2 + k * lad + s1; M.q(a, a + lad, b + lad, b); } for (let s = 0; s < lad; s++) M.t(b2 + 2 * lad + s, c, b2 + 2 * lad + (s + 1) % lad);
  const na = d === 0 ? 5 : d === 1 ? 4 : 2; for (let k = 0; k < na; k++) { const a = k * 2.4 + f1, q = R * (0.15 + 0.5 * r()), M2 = new Malla(); FORMAS_ARBOL[g.arb](M2, r, C, Math.min(2, d + 1), { ...G_ISLA, alto: R * (0.35 + r() * 0.3) }); const o = M.nv, x = Math.cos(a) * q, z = Math.sin(a) * q; for (let i = 0; i < M2.nv; i++) M.p.push(M2.p[i * 3] + x, M2.p[i * 3 + 1] + R * 0.06, M2.p[i * 3 + 2] + z); M.c.push(...M2.c); M.d.push(...M2.d.map((v, i) => (i % 4 === 0 ? 0 : v))); M.nf.push(...M2.nf); for (const i of M2.i) M.i.push(i + o); }
  if (d < 2 && r() > 0.35) { const a = r() * TAU, rr = R * on(a, 0), w = R * 0.10; const pts = [V3(Math.cos(a) * rr * 0.8, R * 0.03, Math.sin(a) * rr * 0.8), V3(Math.cos(a) * rr * 1.03, -R * 0.02, Math.sin(a) * rr * 1.03), V3(Math.cos(a) * rr * 1.08, -H * 0.5, Math.sin(a) * rr * 1.08), V3(Math.cos(a) * rr * 1.09, -H * 1.3, Math.sin(a) * rr * 1.09), V3(Math.cos(a) * rr * 1.1, -H * 2.2, Math.sin(a) * rr * 1.1)]; M.cinta(pts, (t) => w * (1 + t * 1.6), (t) => mixColor(new THREE.Color(0.55, 0.8, 0.98), new THREE.Color(0.9, 0.97, 1), t), { up: V3(-Math.sin(a), 0, Math.cos(a)), em: (t) => 0.25 * (1 - t), pliegue: 0.1 }); }
}
const G_ISLA = { tronco: 0.42, ramas: 4, abre: 0.8, torsion: 0.4, copa: 0.24, achate: 0.8, hojas: 300, hojaTam: 0.09, hojaAncho: 0.4, brillo: 0.3 };

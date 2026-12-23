
/* ---------------------------------------------------------------------
   Especies: cada función devuelve la geometría de una planta, roca o
   edificio con dos o tres niveles de detalle (d = 0 cerca, 1 media, 2
   lejos). Todo sale de la semilla del planeta: dos mundos con «arboles»
   no tienen los mismos árboles.
   --------------------------------------------------------------------- */
const osc = (c, k) => c.clone().multiplyScalar(k);
const X0 = V3(0, 0, 0), ARR = V3(0, 1, 0);
const dirDe = (az, el) => V3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));

/* --- árboles ------------------------------------------------------- */
function arbolCopa(M, r, C, d, g) {
  // tronco que se ramifica; al final de cada rama, una nube de hojas
  const alto = g.alto, tr = C.tronco, nivelMax = d === 0 ? 3 : d === 1 ? 2 : 1, puntas = [];
  const rama = (p, dir, largo, radio, niv) => {
    const seg = d === 0 ? (niv ? 4 : 6) : 3, lad = d === 0 ? (niv ? 5 : 8) : 4;
    const pts = curva(p, dir, largo, seg, V3((r() - 0.5) * g.torsion, 0.25 + 0.2 * niv, (r() - 0.5) * g.torsion), 0.14, r);
    M.tubo(pts, (t) => radio * (1 - t * 0.42) * (niv === 0 ? 1 + 0.9 * Math.pow(1 - t, 7) : 1), lad, (t) => osc(tr, 0.75 + 0.35 * t), { sw: (t) => (niv + t) * 0.05, tapa: niv === nivelMax - 1, secc: niv === 0 && d === 0 ? (a) => 1 + 0.10 * Math.sin(a * 3 + 1) : null });
    const fin = pts[pts.length - 1];
    if (niv >= nivelMax - 1) { puntas.push(fin); return; }
    const n = niv === 0 ? g.ramas : 2 + (r() > 0.5 ? 1 : 0); const a0 = r() * TAU;
    for (let k = 0; k < n; k++) {
      const an = a0 + k / n * TAU + (r() - 0.5) * 0.7; const q = pts[Math.max(1, pts.length - 1 - (k % 2) * (r() > 0.4 ? 1 : 0))];
      rama(q, V3(Math.cos(an) * g.abre, 0.75 + r() * 0.3, Math.sin(an) * g.abre), largo * (0.5 + r() * 0.2), radio * 0.55, niv + 1);
    }
  };
  rama(X0, V3((r() - 0.5) * 0.15, 1, (r() - 0.5) * 0.15), alto * g.tronco, alto * 0.036, 0);
  const col = (y, k) => mixColor(osc(C.hoja[0], 0.55), k > 0.82 ? C.hoja[2] : C.hoja[1], clamp(y * 1.05, 0, 1));
  if (d === 0) { const nh = Math.round(g.hojas / puntas.length); for (const p of puntas) { const s = alto * g.copa * (0.75 + r() * 0.5); M.copa(p.x, p.y + s * 0.2, p.z, s, s * g.achate, s, nh, alto * g.hojaTam, r, col, { sw: 0.35, ancho: g.hojaAncho }); } }
  else {
    // de lejos la copa son bultos con el mismo tono
    const lista = d === 1 ? puntas : [V3(0, alto * 0.72, 0)]; const esc = d === 1 ? 1.12 : 2.1;
    for (const p of lista) { const s = alto * g.copa * esc * (0.8 + r() * 0.35); const f0 = r() * 9; M.bulto(p.x, p.y + s * 0.15, p.z, s, s * g.achate * (d === 2 ? 0.8 : 1), s, d === 1 ? 1 : 1, (n) => col(clamp(n.y * 0.5 + 0.55, 0, 1), 0.5), { f: (n) => 0.86 + 0.22 * Math.sin(n.x * 5 + f0) * Math.sin(n.y * 6 + f0) * Math.sin(n.z * 5), sw: 0.3 }); }
  }
}
function arbolParasol(M, r, C, d, g) {
  const alto = g.alto, tr = C.tronco; const pts = curva(X0, V3((r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3), alto * 0.82, d === 0 ? 7 : 3, V3((r() - 0.5) * 0.6, 0.2, (r() - 0.5) * 0.6), 0.1, r);
  M.tubo(pts, (t) => alto * 0.024 * (1.7 - t), d === 0 ? 7 : 4, (t) => osc(tr, 0.8 + 0.3 * t), { sw: (t) => t * 0.12 });
  const top = pts[pts.length - 1]; const discos = d === 2 ? 1 : 2 + (r() * 2.4 | 0);
  const col = (y, k) => mixColor(osc(C.hoja[0], 0.5), k > 0.8 ? C.hoja[2] : C.hoja[1], y);
  for (let k = 0; k < discos; k++) {
    const a = r() * TAU, sep = k ? alto * (0.10 + r() * 0.16) : 0, R = alto * g.copa * (k ? 0.55 + r() * 0.3 : 1.15), y = top.y - (k ? alto * (0.08 + r() * 0.16) : 0), x = top.x + Math.cos(a) * sep * 1.6, z = top.z + Math.sin(a) * sep * 1.6;
    if (k && d === 0) M.tubo([pts[pts.length - 3], V3(lerp(pts[pts.length - 3].x, x, 0.6), y - alto * 0.05, lerp(pts[pts.length - 3].z, z, 0.6)), V3(x, y, z)], (t) => alto * 0.010 * (1.4 - t), 5, tr, { sw: 0.1 });
    if (d === 0) {
      const nv = 9; for (let q = 0; q < nv; q++) { const b = q / nv * TAU; M.tubo([V3(x, y - alto * 0.05, z), V3(x + Math.cos(b) * R * 0.5, y - alto * 0.005, z + Math.sin(b) * R * 0.5), V3(x + Math.cos(b) * R * 0.92, y + alto * 0.012, z + Math.sin(b) * R * 0.92)], (t) => alto * 0.0055 * (1.2 - t), 3, tr, { sw: 0.15, tapa: false }); }
      M.copa(x, y + alto * 0.015, z, R, R * 0.13, R, Math.round(g.hojas * (k ? 0.22 : 0.62)), alto * g.hojaTam * 0.95, r, col, { sw: 0.3, ancho: g.hojaAncho });
    } else M.torno(x, y - alto * 0.02, z, [[0.01, 0], [R * 0.7, alto * 0.012], [R, alto * 0.035], [R * 0.75, alto * 0.065], [0.01, alto * 0.08]], d === 1 ? 12 : 7, (t) => col(t, 0.4), { onda: 0.10, sw: 0.2 });
  }
}
function arbolDragon(M, r, C, d, g) {
  // drago: ramas en horquilla que acaban en rosetas de hojas de espada
  const alto = g.alto, puntas = []; const nivMax = d === 0 ? 4 : d === 1 ? 3 : 1;
  const rama = (p, dir, largo, radio, niv) => {
    const pts = curva(p, dir, largo, d === 0 ? 3 : 2, V3(0, 0.55, 0), 0.05, r); M.tubo(pts, (t) => radio * (1 - 0.25 * t), d === 0 ? 6 : 4, (t) => osc(C.tronco, 0.8 + 0.3 * t), { sw: niv * 0.04, tapa: false });
    const f = pts[pts.length - 1]; if (niv >= nivMax - 1) { puntas.push([f, dir.clone()]); return; }
    const a0 = r() * TAU, n = niv === 0 ? 4 : 2; for (let k = 0; k < n; k++) { const an = a0 + k / n * TAU + (r() - 0.5) * 0.4; rama(f, V3(dir.x * 0.6 + Math.cos(an) * 0.72, 0.62, dir.z * 0.6 + Math.sin(an) * 0.72), largo * (niv === 0 ? 0.42 : 0.72), radio * 0.62, niv + 1); }
  };
  rama(X0, V3(0, 1, 0), alto * 0.46, alto * 0.045, 0);
  const s = alto * (d === 2 ? 0.55 : 0.15);
  if (d === 2) { M.torno(0, alto * 0.62, 0, [[0.05, 0], [alto * 0.5, alto * 0.16], [alto * 0.42, alto * 0.28], [0.05, alto * 0.34]], 8, (t) => mixColor(osc(C.hoja[0], 0.5), C.hoja[1], t), { sw: 0.1 }); return; }
  for (const [p] of puntas) {
    const n = d === 0 ? 13 : 5;
    for (let k = 0; k < n; k++) { const an = k / n * TAU + r(), el = 0.15 + r() * 1.1; const q = dirDe(an, el), L = s * (0.8 + r() * 0.5); M.cinta(curva(p, q, L, d === 0 ? 3 : 1, V3(0, -0.5, 0)), (t) => s * (d === 0 ? 0.075 : 0.2) * (1 - t * 0.95), (t) => mixColor(osc(C.hoja[0], 0.6), t > 0.7 ? C.hoja[2] : C.hoja[1], t), { sw: 0.25, pliegue: 0.5 }); }
  }
}
function arbolLloron(M, r, C, d, g) {
  const alto = g.alto; const pts = curva(X0, V3((r() - 0.5) * 0.2, 1, (r() - 0.5) * 0.2), alto * 0.8, d === 0 ? 6 : 3, V3((r() - 0.5) * 0.4, 0.1, (r() - 0.5) * 0.4), 0.12, r);
  M.tubo(pts, (t) => alto * 0.04 * (1.5 - t * 1.1), d === 0 ? 8 : 4, (t) => osc(C.tronco, 0.8 + 0.3 * t), { sw: (t) => t * 0.08 });
  const top = pts[pts.length - 1], n = d === 0 ? 26 : d === 1 ? 14 : 7;
  for (let k = 0; k < n; k++) {
    const an = k * 2.399963, rad = Math.sqrt((k + 0.5) / n), sal = V3(Math.cos(an) * rad * 1.1, 0.9 - rad * 0.7, Math.sin(an) * rad * 1.1), R = alto * g.copa * 1.25 * (0.5 + rad * 0.7);
    const p1 = V3(top.x + sal.x * R, top.y + sal.y * alto * 0.12, top.z + sal.z * R), caida = alto * (0.35 + r() * 0.42), fin = V3(p1.x + sal.x * R * 0.25, Math.max(alto * 0.05, p1.y - caida), p1.z + sal.z * R * 0.25);
    const med = V3(p1.x + sal.x * R * 0.2, lerp(p1.y, fin.y, 0.35), p1.z + sal.z * R * 0.2);
    M.cinta(d === 2 ? [top, p1, fin] : [V3(lerp(top.x, p1.x, 0.2), top.y, lerp(top.z, p1.z, 0.2)), V3(lerp(top.x, p1.x, 0.7), top.y + alto * 0.05, lerp(top.z, p1.z, 0.7)), p1, med, V3(lerp(med.x, fin.x, 0.6), lerp(med.y, fin.y, 0.55), lerp(med.z, fin.z, 0.6)), fin], (t) => alto * (d === 2 ? 0.07 : 0.026) * (t < 0.15 ? 0.5 : 1 - t * 0.55), (t) => mixColor(C.hoja[1], t > 0.75 ? C.luz : osc(C.hoja[0], 0.8), t), { sw: 1.1, em: (t) => Math.pow(t, 5) * g.brillo, up: V3(sal.x, 0.2, sal.z), pliegue: 0.6, fa: r(), dientes: d === 0 });
  }
  if (d < 2) M.bulto(top.x, top.y + alto * 0.02, top.z, alto * g.copa * 0.9, alto * 0.09, alto * g.copa * 0.9, d === 0 ? 2 : 1, (q) => mixColor(osc(C.hoja[0], 0.6), C.hoja[1], q.y * 0.5 + 0.5), { f: (q) => 0.9 + 0.16 * Math.sin(q.x * 6 + 1) * Math.sin(q.z * 7), sw: 0.15 });
}
function arbolBurbuja(M, r, C, d, g) {
  const alto = g.alto; const pts = curva(X0, V3((r() - 0.5) * 0.4, 1, (r() - 0.5) * 0.4), alto * 0.7, d === 0 ? 7 : 3, V3((r() - 0.5) * 1.2, 0.3, (r() - 0.5) * 1.2), 0.1, r);
  M.tubo(pts, (t) => alto * 0.03 * (1.5 - t), d === 0 ? 7 : 4, (t) => mixColor(C.tronco, C.hoja[2], t * 0.5), { sw: (t) => t * 0.2 });
  const n = d === 2 ? 1 : 4 + (r() * 4 | 0);
  for (let k = 0; k < n; k++) {
    const an = k * 2.4 + r(), q = pts[pts.length - 1 - (k % 3 === 0 ? 0 : Math.min(pts.length - 2, k % 3))], L = k === 0 ? 0 : alto * (0.10 + r() * 0.16), p = V3(q.x + Math.cos(an) * L, q.y + (k ? r() * alto * 0.12 : alto * 0.08), q.z + Math.sin(an) * L), s = alto * g.copa * (k === 0 ? 0.62 : 0.24 + r() * 0.26) * (d === 2 ? 1.4 : 1);
    if (k && d === 0) M.tubo([q, V3((q.x + p.x) / 2, (q.y + p.y) / 2 - alto * 0.02, (q.z + p.z) / 2), p], alto * 0.008, 4, C.tronco, { sw: 0.2 });
    M.bulto(p.x, p.y, p.z, s, s * 1.08, s, d === 0 ? 2 : 1, (n0) => mixColor(C.hoja[0], k % 2 ? C.hoja[2] : C.hoja[1], clamp(n0.y * 0.5 + 0.5, 0, 1)), { sw: 0.3, tr: 0.9, em: (n0) => g.brillo * 0.35 * (0.5 - 0.5 * n0.y), fa: r() });
  }
}
function arbolAbanico(M, r, C, d, g) {
  const alto = g.alto; const az = r() * TAU, lado = V3(Math.cos(az), 0, Math.sin(az)), tr = curva(X0, V3(0, 1, 0), alto * 0.38, 3, V3(), 0.05, r);
  M.tubo(tr, (t) => alto * 0.045 * (1.2 - t * 0.4), d === 0 ? 7 : 4, (t) => osc(C.tronco, 0.8 + 0.4 * t), {});
  const n = d === 0 ? 15 : d === 1 ? 9 : 5, top = tr[tr.length - 1];
  for (let k = 0; k < n; k++) {
    const u = (k / (n - 1)) * 2 - 1, an = u * 1.35, q = V3(lado.x * Math.sin(an), Math.cos(an) * 0.95 + 0.12, lado.z * Math.sin(an)), L = alto * (0.62 - 0.12 * Math.abs(u));
    const pts2 = curva(top, q, L, d === 0 ? 6 : 3, V3(lado.x * u * 0.5, -0.35 * Math.abs(u), lado.z * u * 0.5));
    M.cinta(pts2, (t) => alto * 0.075 * (t < 0.4 ? 0.12 : Math.sin((t - 0.4) / 0.6 * 2.9) * 0.95 + 0.05), (t) => (t < 0.4 ? C.tronco : mixColor(C.hoja[0], C.hoja[k % 3], t)), { sw: 0.4, up: V3(-lado.z, 0.1, lado.x), pliegue: 0.25, dientes: d === 0 });
  }
}
function arbolCandelabro(M, r, C, d, g) {
  const alto = g.alto; const col = (t) => mixColor(osc(C.hoja[0], 0.75), C.hoja[1], t), costil = d === 0 ? (a) => 0.84 + 0.16 * Math.abs(Math.cos(a * 4)) : null;
  M.tubo(curva(X0, ARR, alto * 0.45, 3, V3(), 0.04, r), (t) => alto * 0.05 * (1.2 - t * 0.4), d === 0 ? 16 : 5, (t) => mixColor(C.tronco, C.hoja[0], t), { secc: costil });
  const n = d === 2 ? 4 : 7 + (r() * 5 | 0);
  for (let k = 0; k < n; k++) {
    const an = k * 2.4, sal = alto * (0.10 + 0.22 * Math.sqrt(k / n)), y = alto * (0.32 + 0.12 * r()), cima = alto * (0.72 + 0.28 * r() * (1 - k / n * 0.5));
    const pts = [V3(Math.cos(an) * alto * 0.03, y, Math.sin(an) * alto * 0.03), V3(Math.cos(an) * sal * 0.75, y + alto * 0.03, Math.sin(an) * sal * 0.75), V3(Math.cos(an) * sal, y + alto * 0.12, Math.sin(an) * sal), V3(Math.cos(an) * sal * 1.06, (y + cima) / 2, Math.sin(an) * sal * 1.06), V3(Math.cos(an) * sal, cima, Math.sin(an) * sal)];
    M.tubo(pts, (t) => alto * 0.027 * (t > 0.9 ? 0.8 : 1), d === 0 ? 12 : 4, col, { secc: costil, sw: 0.04, punta: 0.9 });
    if (d === 0) M.copa(pts[4].x, cima + alto * 0.015, pts[4].z, alto * 0.034, alto * 0.02, alto * 0.034, 10, alto * 0.035, r, () => C.flor[k % 2], { sw: 0.1, em: g.brillo * 0.5 });
  }
}
const FORMAS_ARBOL = { copa: arbolCopa, parasol: arbolParasol, drago: arbolDragon, lloron: arbolLloron, burbuja: arbolBurbuja, abanico: arbolAbanico, candelabro: arbolCandelabro };

function palmera(M, r, C, d, g) {
  const alto = g.alto; const az = r() * TAU, inc = 0.15 + r() * 0.35; const pts = curva(X0, V3(Math.cos(az) * inc, 1, Math.sin(az) * inc), alto, d === 0 ? 9 : 4, V3(-Math.cos(az) * inc * 0.7, 0.3, -Math.sin(az) * inc * 0.7), 0.03, r);
  M.tubo(pts, (t) => alto * 0.022 * (1.5 - t * 0.8) * (1 + (d === 0 ? 0.07 * Math.sin(t * 60) : 0)), d === 0 ? 8 : 4, (t) => osc(C.tronco, 0.8 + 0.35 * t), { sw: (t) => t * t * 0.4 });
  const top = pts[pts.length - 1], n = d === 0 ? 13 : d === 1 ? 9 : 6;
  for (let k = 0; k < n; k++) { const an = k / n * TAU + r() * 0.3, el = 0.15 + (k % 3) * 0.32, L = alto * g.fronda * (0.85 + r() * 0.3); M.cinta(curva(top, dirDe(an, el), L, d === 0 ? 9 : 4, V3(0, -1.7, 0)), (t) => alto * 0.062 * Math.sin(Math.min(1, t * 1.15 + 0.08) * 2.9 + 0.1) * (d === 0 ? 1 : 1.1), (t) => mixColor(osc(C.hoja[0], 0.8), k % 4 === 0 ? C.hoja[2] : C.hoja[1], t), { sw: 0.9, swBase: 0.35, dientes: d === 0, pliegue: -0.35, fa: k / n }); }
  if (d === 0) for (let k = 0; k < 4; k++) { const an = r() * TAU; M.bulto(top.x + Math.cos(an) * alto * 0.03, top.y - alto * 0.02, top.z + Math.sin(an) * alto * 0.03, alto * 0.018, alto * 0.02, alto * 0.018, 1, C.flor[0], { sw: 0.35, em: g.brillo * 0.6 }); }
}
function conifera(M, r, C, d, g) {
  const alto = g.alto, capas = d === 0 ? g.capas : d === 1 ? Math.ceil(g.capas * 0.6) : 2; M.tubo([V3(0, 0, 0), V3(0, alto * 0.5, 0), V3(0, alto * 0.98, 0)], (t) => alto * 0.022 * (1.2 - t * 1.15), d === 0 ? 6 : 4, C.tronco, {});
  for (let k = 0; k < capas; k++) {
    const t = k / capas, y = alto * (0.13 + 0.83 * t), R = alto * g.copa * (1 - t * 0.93), h = alto * 0.92 / capas * 1.45, lad = d === 0 ? 18 : d === 1 ? 10 : 6, g0 = r() * TAU, base = M.nv;
    const c1 = osc(C.hoja[0], 0.55 + 0.2 * t), c2 = mixColor(C.hoja[0], C.hoja[1], 0.4 + 0.6 * t);
    const cima = M.v(0, y + h * 0.62, 0, c2, 0.12 * t + 0.05, 0, 0.4, 0);
    for (let s = 0; s < lad; s++) { const an = g0 + s / lad * TAU, rr = R * (s % 2 ? 0.66 : 1) * (0.9 + r() * 0.2); M.v(Math.cos(an) * rr, y - h * 0.38 * (s % 2 ? 0.55 : 1) * g.caida, Math.sin(an) * rr, s % 2 ? c1 : mixColor(c2, C.hoja[2], 0.25), 0.25 + 0.2 * t, 0, 0.4, 0); }
    const bajo = M.v(0, y + h * 0.05, 0, osc(c1, 0.4), 0.05, 0, 0, 0);
    for (let s = 0; s < lad; s++) { const a = base + 1 + s, b = base + 1 + (s + 1) % lad; M.t(cima, b, a); M.t(bajo, a, b); }
  }
}
function manglar(M, r, C, d, g) {
  const alto = g.alto, n = d === 0 ? 9 : 5, y0 = alto * 0.36;
  for (let k = 0; k < n; k++) { const an = k / n * TAU + r() * 0.4, R = alto * (0.16 + r() * 0.13); M.tubo([V3(Math.cos(an) * R, -0.5, Math.sin(an) * R), V3(Math.cos(an) * R * 0.86, alto * 0.12, Math.sin(an) * R * 0.86), V3(Math.cos(an) * R * 0.42, y0 * 0.86, Math.sin(an) * R * 0.42), V3(0, y0 * 1.1, 0)], (t) => alto * (0.010 + 0.012 * t), d === 0 ? 5 : 3, (t) => osc(C.tronco, 0.55 + 0.5 * t), { tapa: false }); }
  const M2 = new Malla(); arbolCopa(M2, r, C, d, { ...g, alto: alto * 0.72, tronco: 0.42, ramas: 4, abre: 1.0, copa: 0.26, achate: 0.6 });
  const b = M.nv; for (let k = 0; k < M2.nv; k++) { M.p.push(M2.p[k * 3], M2.p[k * 3 + 1] + y0, M2.p[k * 3 + 2]); }
  M.c.push(...M2.c); M.d.push(...M2.d); M.nf.push(...M2.nf); for (const q of M2.i) M.i.push(q + b);
  if (d === 0) for (let k = 0; k < 7; k++) { const an = r() * TAU, R = alto * (0.10 + r() * 0.2), y = alto * (0.72 + r() * 0.12), L = alto * (0.2 + r() * 0.3); M.tubo([V3(Math.cos(an) * R, y, Math.sin(an) * R), V3(Math.cos(an) * R * 1.05, y - L * 0.5, Math.sin(an) * R * 1.05), V3(Math.cos(an) * R, y - L, Math.sin(an) * R)], alto * 0.0035, 3, (t) => mixColor(C.hoja[1], C.luz, t), { sw: (t) => 0.3 + t * 0.9, em: (t) => t * t * g.brillo }); }
}

/* --- hongos ---------------------------------------------------------- */
function seta(M, r, C, d, g, px = 0, pz = 0, esc = 1) {
  const alto = g.alto * esc, R = g.R * esc, lad = d === 0 ? 22 : d === 1 ? 12 : 7; const inc = V3((r() - 0.5) * 0.35, 1, (r() - 0.5) * 0.35);
  const pts = curva(V3(px, -0.05 * alto, pz), inc, alto, d === 0 ? 6 : 3, V3(-inc.x, 0.3, -inc.z), 0.03, r), top = pts[pts.length - 1], tal = C.talo;
  M.tubo(pts, (t) => R * g.talloR * (1.25 - 0.55 * Math.sin(t * 2.6)), d === 0 ? 10 : 5, (t) => mixColor(osc(tal, 0.7), tal, t), { sw: (t) => t * 0.06, em: (t) => g.brillo * 0.12 * t, tapa: false });
  // sombrero: perfil según la forma
  const F = { cupula: [[1, 0], [0.99, 0.10], [0.90, 0.32], [0.66, 0.54], [0.34, 0.66], [0.02, 0.70]], plano: [[1, 0.02], [0.98, 0.09], [0.8, 0.16], [0.5, 0.21], [0.2, 0.24], [0.02, 0.25]], campana: [[1, -0.28], [0.95, 0.05], [0.72, 0.5], [0.45, 0.88], [0.2, 1.12], [0.02, 1.2]], copa: [[1, 0.52], [0.96, 0.56], [0.66, 0.36], [0.36, 0.18], [0.15, 0.10], [0.02, 0.08]], pico: [[1, -0.05], [0.7, 0.18], [0.36, 0.5], [0.16, 1.0], [0.06, 1.6], [0.01, 1.9]] }[g.forma];
  const col = (t, u) => { const man = g.motas && t > 0.12 && t < 0.86 && fract(Math.sin((Math.round(u * 11) * 12.9 + Math.round(t * 5) * 78.2)) * 43758.5) > 0.62; return man ? C.mota : mixColor(C.sombrero[0], C.sombrero[1], t); };
  M.torno(top.x, top.y, top.z, F.map(([a, b]) => [a * R, b * R * g.altoS]), lad, col, { em: (t) => g.brillo * 0.10 * (1 - t), onda: g.onda, ondas: 5, sw: 0.06, tr: 0.5 });
  // láminas por debajo, luminosas
  const bajo = F[0][1] * R * g.altoS; const base = M.nv;
  for (let k = 0; k < 3; k++) for (let s = 0; s < lad * (d === 0 ? 2 : 1); s++) { const n2 = lad * (d === 0 ? 2 : 1), an = s / n2 * TAU, u = [1, 0.55, 0.12][k], w = 1 + (g.onda || 0) * Math.sin(an * 5) * (k === 0 ? 0 : 0); M.v(top.x + Math.cos(an) * R * u * w, top.y + bajo + R * g.altoS * [0, 0.10, 0.02][k] * (g.forma === 'copa' ? -2.6 : 1) + (s % 2 ? 0 : R * 0.03 * (k < 2 ? 1 : 0)), top.z + Math.sin(an) * R * u * w, s % 2 ? C.lamina : osc(C.lamina, 0.6), 0.06, g.brillo * (0.9 - k * 0.2), 0.6, 0); }
  const n2 = lad * (d === 0 ? 2 : 1); for (let k = 0; k < 2; k++) for (let s = 0; s < n2; s++) { const s1 = (s + 1) % n2, a = base + k * n2 + s, b = base + k * n2 + s1, c = base + (k + 1) * n2 + s1, e = base + (k + 1) * n2 + s; M.q(a, b, c, e); }
}

/* --- plantas pequeñas y medianas ------------------------------------- */
function cristalesPlanta(M, r, C, d, g) {
  const n = d === 0 ? g.n : Math.ceil(g.n * 0.5);
  for (let k = 0; k < n; k++) { const an = k * 2.4 + r(), el = k === 0 ? 1.5 : 1.35 - r() * 0.75, L = g.alto * (k === 0 ? 1 : 0.35 + r() * 0.45), R = L * g.grosor * (0.8 + r() * 0.5); const p = k === 0 ? V3(0, -L * 0.1, 0) : V3(Math.cos(an) * R * 1.4, -L * 0.12, Math.sin(an) * R * 1.4); M.prisma(p, dirDe(an, el), L, R, g.lados, (t, s) => mixColor(osc(C.cristal[0], 0.55), C.cristal[1], clamp(t * 0.8 + (s % 2) * 0.25, 0, 1)), { em: g.brillo, rot: r() * 3, irreg: 0.14, desvio: 0.3, tr: 0.7 }); }
}
function cactus(M, r, C, d, g) {
  const alto = g.alto, lad = d === 0 ? 24 : 6, cost = d === 0 ? (a) => 0.8 + 0.2 * Math.abs(Math.cos(a * 5)) : null, col = (t) => mixColor(osc(C.hoja[0], 0.7), C.hoja[1], t);
  M.tubo(curva(V3(0, -0.1, 0), V3((r() - 0.5) * 0.1, 1, (r() - 0.5) * 0.1), alto, d === 0 ? 7 : 3, V3(), 0.02, r), (t) => alto * g.grosor * (t > 0.92 ? 0.72 : 0.85 + 0.25 * Math.sin(t * 2.6)), lad, col, { secc: cost, punta: 0.8 });
  const n = 1 + (r() * 4 | 0);
  for (let k = 0; k < n; k++) { const an = r() * TAU, y = alto * (0.3 + r() * 0.3), s = alto * (0.17 + r() * 0.08), h = alto * (0.2 + r() * 0.3); M.tubo([V3(0, y, 0), V3(Math.cos(an) * s * 0.7, y + s * 0.1, Math.sin(an) * s * 0.7), V3(Math.cos(an) * s, y + s * 0.45, Math.sin(an) * s), V3(Math.cos(an) * s, y + h, Math.sin(an) * s)], alto * g.grosor * 0.58, d === 0 ? 20 : 5, col, { secc: d === 0 ? (a) => 0.8 + 0.2 * Math.abs(Math.cos(a * 4)) : null, punta: 0.8 }); if (d === 0) M.copa(Math.cos(an) * s, y + h + alto * 0.03, Math.sin(an) * s, alto * 0.03, alto * 0.02, alto * 0.03, 9, alto * 0.05, r, () => C.flor[0], { em: g.brillo * 0.6, sw: 0.05 }); }
  if (d === 0) M.copa(0, alto * 1.03, 0, alto * 0.04, alto * 0.025, alto * 0.04, 12, alto * 0.06, r, () => C.flor[1], { em: g.brillo * 0.6, sw: 0.05 });
}
function coral(M, r, C, d, g) {
  const nivMax = d === 0 ? 4 : 3;
  const rama = (p, dir, L, R, niv) => { const pts = curva(p, dir, L, 2, V3(0, 0.25, 0), 0.12, r); M.tubo(pts, (t) => R * (1 - t * 0.3), d === 0 ? 6 : 4, (t) => mixColor(C.coral[0], C.coral[1], clamp((niv + t) / nivMax, 0, 1)), { sw: niv * 0.05, em: (t) => g.brillo * 0.5 * Math.pow((niv + t) / nivMax, 3), punta: 0.7 }); if (niv >= nivMax - 1) return; const n = 2 + (r() > 0.55 ? 1 : 0); for (let k = 0; k < n; k++) { const a = (k / n) * TAU + r() * 2; rama(pts[2], V3(dir.x + Math.cos(a) * g.abre, dir.y * 0.8 + 0.25, dir.z + Math.sin(a) * g.abre), L * (0.62 + r() * 0.2), R * 0.72, niv + 1); } };
  const n = 3 + (r() * 3 | 0); for (let k = 0; k < n; k++) { const a = k / n * TAU + r(); rama(V3(Math.cos(a) * 0.08 * g.alto, -0.05, Math.sin(a) * 0.08 * g.alto), dirDe(a, 0.75 + r() * 0.5), g.alto * 0.36, g.alto * 0.05, 0); }
}
function helecho(M, r, C, d, g) {
  const n = d === 0 ? g.n : Math.ceil(g.n * 0.55); for (let k = 0; k < n; k++) { const an = k * 2.4 + r() * 0.4, el = 0.75 + r() * 0.55, L = g.alto * (0.8 + r() * 0.4); M.cinta(curva(X0, dirDe(an, el), L, d === 0 ? 9 : 3, V3(0, -1.25, 0)), (t) => g.alto * g.ancho * Math.sin(Math.min(1, t * 1.05 + 0.10) * 2.95) * (d === 0 ? 1 : 0.8), (t) => mixColor(osc(C.hoja[0], 0.65), t > 0.8 ? C.hoja[2] : C.hoja[1], t), { sw: 0.7, dientes: d === 0, pliegue: -0.2, fa: k / n, em: (t) => g.brillo * 0.4 * Math.pow(t, 4) }); }
}
function junco(M, r, C, d, g) {
  const n = d === 0 ? g.n : Math.ceil(g.n * 0.5); for (let k = 0; k < n; k++) { const an = r() * TAU, R = r() * g.alto * 0.14, L = g.alto * (0.6 + r() * 0.5), p = V3(Math.cos(an) * R, -0.1, Math.sin(an) * R), pts = curva(p, V3(Math.cos(an) * 0.16, 1, Math.sin(an) * 0.16), L, d === 0 ? 4 : 2, V3(Math.cos(an) * 0.3, -0.1, Math.sin(an) * 0.3), 0.04, r); M.cinta(pts, (t) => g.alto * 0.012 * (1 - t * 0.8) * (d === 0 ? 1 : 1.8), (t) => mixColor(osc(C.hoja[0], 0.6), C.hoja[1], t), { sw: 0.8, pliegue: 0.3, fa: r() }); if (k % 3 === 0) { const f = pts[pts.length - 1]; M.bulto(f.x, f.y, f.z, g.alto * 0.018, g.alto * 0.07, g.alto * 0.018, d === 0 ? 1 : 0, k % 2 ? C.flor[0] : C.tronco, { sw: 0.8, em: g.brillo * (k % 2 ? 1 : 0.1), fa: 0 }); } }
}
function tubos(M, r, C, d, g) {
  const n = d === 0 ? g.n : Math.ceil(g.n * 0.6); for (let k = 0; k < n; k++) { const an = k * 2.4, R = g.alto * 0.09 * Math.sqrt(k) * 1.1, L = g.alto * (1 - k / n * 0.6) * (0.8 + r() * 0.35), rr = g.alto * g.grosor * (0.8 + r() * 0.5), pts = curva(V3(Math.cos(an) * R, -0.1, Math.sin(an) * R), V3(Math.cos(an) * 0.12, 1, Math.sin(an) * 0.12), L, d === 0 ? 5 : 2, V3(Math.cos(an) * 0.12, 0, Math.sin(an) * 0.12), 0.04, r), lad = d === 0 ? 12 : 6; const col = (t) => mixColor(osc(C.coral[0], 0.6), C.coral[1], t); const rad = (t) => rr * (0.8 + 0.12 * Math.sin(t * 25) * (d === 0 ? 1 : 0) + Math.pow(t, 8) * 0.55); M.tubo(pts, rad, lad, col, { tapa: false, sw: (t) => t * 0.08 }); M.tubo(pts.slice(-3), (t) => rad(0.6 + 0.4 * t) * 0.86, lad, (t) => mixColor(C.luz, C.coral[1], t), { tapa: false, dentro: true, em: (t) => g.brillo * (1.1 - t * 0.7), sw: 0.07 }); }
}
function globo(M, r, C, d, g) {
  const L = g.alto, pts = curva(V3(0, -0.1, 0), V3((r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3), L, d === 0 ? 7 : 3, V3((r() - 0.5) * 0.6, 0.4, (r() - 0.5) * 0.6), 0.08, r), f = pts[pts.length - 1], R = g.R; M.tubo(pts, L * 0.012, d === 0 ? 5 : 3, C.tronco, { sw: (t) => t * 0.9, tapa: false });
  M.bulto(f.x, f.y + R * 0.9, f.z, R, R * 1.12, R, d === 0 ? 3 : 1, (n) => { const g1 = 0.5 + 0.5 * Math.cos(Math.atan2(n.z, n.x) * 8); return mixColor(mixColor(C.hoja[2], C.flor[1], n.y * 0.5 + 0.5), C.luz, g1 * 0.35); }, { sw: 0.9, tr: 0.95, em: (n) => g.brillo * (0.25 + 0.35 * (0.5 - n.y * 0.5)), f: (n) => 1 + 0.05 * Math.cos(Math.atan2(n.z, n.x) * 8) * (1 - n.y * n.y) });
  if (d === 0) for (let k = 0; k < 5; k++) { const an = k / 5 * TAU; M.cinta(curva(V3(f.x + Math.cos(an) * R * 0.3, f.y + R * 0.1, f.z + Math.sin(an) * R * 0.3), V3(Math.cos(an) * 0.4, -1, Math.sin(an) * 0.4), R * (0.8 + r() * 0.8), 4, V3(0, -0.4, 0)), (t) => R * 0.04 * (1 - t), C.luz, { sw: 0.5, swBase: 0.9, em: g.brillo * 0.7 }); }
  for (let k = 0; k < (d === 0 ? 5 : 3); k++) { const an = k / 5 * TAU + r(); M.cinta(curva(X0, dirDe(an, 0.5), L * 0.35, d === 0 ? 4 : 2, V3(0, -0.9, 0)), (t) => L * 0.05 * Math.sin(t * 2.8 + 0.2), (t) => mixColor(C.hoja[0], C.hoja[1], t), { sw: 0.2 }); }
}
function bulbo(M, r, C, d, g) {
  const R = g.R, lad = d === 0 ? 20 : 8; M.torno(0, -R * 0.2, 0, [[R * 0.45, 0], [R * 0.95, R * 0.4], [R, R * 0.85], [R * 0.78, R * 1.35], [R * 0.4, R * 1.75], [R * 0.16, R * 2.1], [R * 0.1, R * 2.5]], lad, (t, u) => mixColor(mixColor(osc(C.hoja[0], 0.7), C.hoja[2], t), C.luz, (Math.round(u * 10) % 2) * 0.22), { onda: 0.05, ondas: 10, em: (t) => g.brillo * 0.5 * Math.pow(t, 2), tr: 0.6, sw: (t) => t * 0.05 });
  for (let k = 0; k < (d === 0 ? 7 : 4); k++) { const an = k / 7 * TAU + r() * 0.4; M.cinta(curva(V3(Math.cos(an) * R * 0.6, 0, Math.sin(an) * R * 0.6), dirDe(an, 0.9), R * 1.9, d === 0 ? 5 : 2, V3(Math.cos(an), -1.1, Math.sin(an))), (t) => R * 0.24 * Math.sin(Math.min(1, t + 0.12) * 2.95), (t) => mixColor(osc(C.hoja[0], 0.7), C.hoja[1], t), { sw: 0.25 }); }
}
function arbusto(M, r, C, d, g) {
  const n = 3 + (r() * 3 | 0), col = (y, k) => mixColor(osc(C.hoja[0], 0.5), k > 0.86 ? C.flor[0] : k > 0.7 ? C.hoja[2] : C.hoja[1], y);
  for (let k = 0; k < n; k++) { const an = k * 2.4, R = k ? g.alto * 0.42 : 0, s = g.alto * (k ? 0.34 + r() * 0.2 : 0.55), x = Math.cos(an) * R, z = Math.sin(an) * R; if (d === 0) M.copa(x, s * 0.62, z, s, s * 0.78, s, Math.round(g.hojas / n), g.alto * g.hojaTam, r, col, { sw: 0.35, ancho: g.hojaAncho }); else M.bulto(x, s * 0.55, z, s * 1.05, s * 0.8, s * 1.05, 1, (q) => col(clamp(q.y * 0.5 + 0.55, 0, 1), 0.4), { f: (q) => 0.9 + 0.15 * Math.sin(q.x * 7 + k) * Math.sin(q.z * 6), sw: 0.25 }); }
}
function flor(M, r, C, d, g) {
  const n = d === 0 ? g.n : Math.ceil(g.n / 2);
  for (let k = 0; k < n; k++) {
    const an = k * 2.4 + r(), R = Math.sqrt(k) * g.alto * 0.2, L = g.alto * (0.65 + r() * 0.5), pts = curva(V3(Math.cos(an) * R, -0.05, Math.sin(an) * R), V3((r() - 0.5) * 0.5, 1, (r() - 0.5) * 0.5), L, d === 0 ? 4 : 2, V3(0, 0.2, 0), 0.06, r), f = pts[pts.length - 1], c = C.flor[k % 3 === 2 ? 1 : 0], np = d === 0 ? g.petalos : 4, s = g.alto * g.petalo;
    M.tubo(pts, g.alto * 0.012, d === 0 ? 4 : 3, C.hoja[0], { sw: (t) => t * 0.8, tapa: false });
    for (let q = 0; q < np; q++) { const a = q / np * TAU + r() * 0.1; M.cinta(curva(f, dirDe(a, g.abierta), s, d === 0 ? 3 : 1, V3(0, g.cae, 0)), (t) => s * g.petAncho * Math.sin(Math.min(1, t * 0.9 + 0.18) * 2.95), (t) => mixColor(osc(c, 0.65), c, t), { swBase: 0.8, em: (t) => g.brillo * 0.35 * t, pliegue: 0.2, tr: 0.9 }); }
    M.bulto(f.x, f.y + s * 0.06, f.z, s * 0.16, s * 0.13, s * 0.16, d === 0 ? 1 : 0, C.luz, { em: g.brillo * 1.2 + 0.1, sw: 0.8 });
    if (d === 0) for (let q = 0; q < 2; q++) { const a = r() * TAU; M.cinta(curva(pts[1], dirDe(a, 0.5), L * 0.42, 3, V3(0, -0.6, 0)), (t) => L * 0.06 * Math.sin(t * 2.7 + 0.25), C.hoja[1], { sw: 0.3, swBase: 0.2 }); }
  }
}
function liquen(M, r, C, d, g) {
  const n = d === 0 ? 5 : 3; for (let k = 0; k < n; k++) { const an = k * 2.4, R = Math.sqrt(k) * g.alto * 0.7, s = g.alto * (0.4 + r() * 0.6), c = k % 2 ? C.hoja[1] : C.hoja[2]; M.torno(Math.cos(an) * R, 0, Math.sin(an) * R, [[s, -0.02], [s * 0.92, 0.05 * s + 0.02], [s * 0.6, 0.03 * s + 0.015], [s * 0.3, 0.07 * s + 0.02], [0.01, 0.04 * s + 0.02]], d === 0 ? 16 : 8, (t) => mixColor(mixColor(c, C.luz, 0.12), osc(c, 0.5), Math.abs(Math.sin(t * 6))), { onda: 0.24, ondas: 6, em: (t) => g.brillo * 0.35 * (1 - t) }); }
}
function zarcillo(M, r, C, d, g) {
  const n = d === 0 ? g.n : Math.ceil(g.n * 0.6); for (let k = 0; k < n; k++) { const an = k / n * TAU + r() * 0.6, L = g.alto * (0.7 + r() * 0.5), pts = [], N = d === 0 ? 16 : 7, gir = g.vueltas * TAU * (r() > 0.5 ? 1 : -1); for (let q = 0; q <= N; q++) { const t = q / N, sub = Math.min(1, t / 0.62), riz = Math.max(0, (t - 0.62) / 0.38), R = g.alto * (0.05 + 0.16 * sub), rr = g.alto * 0.12 * (1 - riz) * Math.min(1, riz * 5 + 0.0); const cx = Math.cos(an) * R, cz = Math.sin(an) * R, y = L * Math.sin(sub * 1.45); pts.push(V3(cx + Math.cos(an) * Math.sin(riz * gir * 0.6) * rr, -0.1 + y + (riz > 0 ? (Math.cos(riz * gir * 0.6) - 1) * rr * 0.9 : 0), cz + Math.sin(an) * Math.sin(riz * gir * 0.6) * rr)); } M.tubo(pts, (t) => g.alto * 0.026 * (1 - t * 0.85), d === 0 ? 6 : 3, (t) => mixColor(mixColor(C.tronco, C.hoja[0], 0.6), C.luz, Math.pow(t, 3)), { sw: (t) => t * 0.9, em: (t) => g.brillo * Math.pow(t, 3) }); }
}

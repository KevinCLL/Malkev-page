
/* ---------------------------------------------------------------------
   Anatomía de la fauna: cada función construye el cuerpo de una especie en
   una sola malla. Los «huesos» van en dos atributos por vértice (aA, aB) y
   el movimiento se calcula en la GPU: patas con rodilla, alas de dos
   tramos, cuellos que bajan a pastar, colas, tentáculos y campanas.
   Adelante es −Z, la altura 0 es el suelo (o el centro, en lo que vuela).
   --------------------------------------------------------------------- */
// aB.x: 0 rígido · 1 pata · 2 ala · 3 cola (lateral) · 4 tentáculo · 5 campana · 6 cuello y cabeza · 7 onda vertical · 8 pata lateral · 9 ala continua
const SIN_HUESO = [0, 0, 0, 0, 0, 0, 0, 0];
class Criatura extends Malla {
  constructor() { super(); this.a = []; this.b = []; this.hueso = null; }
  v(x, y, z, col, sw = 0, em = 0, tr = 0, fa = 0) {
    const h = !this.hueso ? SIN_HUESO : typeof this.hueso === 'function' ? this.hueso(x, y, z) : this.hueso;
    this.a.push(h[0], h[1], h[2], h[3]); this.b.push(h[4], h[5], h[6], h[7]); return super.v(x, y, z, col, sw, em, tr, fa);
  }
  geo() { const g = super.geo(); g.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(this.a), 4)); g.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(this.b), 4)); return g; }
}
const interp = (lista, t) => { const n = lista.length - 1, x = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i; return lerp(lista[i], lista[i + 1], f * f * (3 - 2 * f)); };

function ojosDe(M, r, C, d, x, y, z, R, g) { // uno o más pares de ojos en la cabeza
  if (d > 1) return; const pares = g.ojos || 1;
  for (let k = 0; k < pares; k++) for (const s of [-1, 1]) {
    const q = R * (k ? 0.13 : 0.2) * (g.ojoTam || 1), ox = x + s * R * (0.78 - k * 0.12), oy = y + R * (0.30 + k * 0.30), oz = z + k * R * 0.35;
    M.bulto(ox, oy, oz, q, q, q, d === 0 ? 1 : 0, g.ojoLuz ? C.luz : C.ojo, { em: g.ojoLuz ? 0.9 : 0.05, fa: 1 });
  }
}

/* --- cuadrúpedos y hexápodos: pastadores, corredores, gigantes ------ */
function bestia(M, r, C, d, g) {
  const lad = d === 0 ? 12 : d === 1 ? 8 : 5, seg = d === 0 ? 13 : d === 1 ? 8 : 5, L = g.L, R = g.R, H = g.H, yC = H + R * 0.42;
  const lomo = (t) => yC + R * ((g.joroba || 0) * Math.exp(-(((t - (g.jorobaT ?? 0.62)) / 0.17) ** 2)) + (g.cuesta || 0) * (t - 0.5) * 2);
  const zD = (t) => lerp(L * 0.5, -L * 0.5, t), perfil = (t) => Math.pow(Math.max(0, Math.sin(Math.PI * clamp(t * 0.88, 0, 1))), 0.55) * interp(g.perfil || [0.92, 0.98, 1.0, 1.08, 0.98], t);
  const colT = (t, u) => { const c = Math.cos(u * TAU); return mixColor(C.base, C.vientre, smooth(-0.15, -0.75, c)).multiplyScalar(0.92 + 0.08 * c); };
  const pts = []; for (let k = 0; k <= seg; k++) { const t = k / seg; pts.push(V3(0, lomo(t), zD(t))); }
  M.hueso = null; M.tubo(pts, (t) => Math.max(0.012, R * perfil(t)), lad, colT, { sw: 1, secc: (a) => 1 + (g.ancho || 0) * Math.sin(a) ** 2 - 0.10 * Math.max(0, Math.cos(a)) ** 3, punta: 0.1 });

  // cuello y cabeza: giran sobre la cruz
  const pN = V3(0, lomo(0.93) + R * 0.18, zD(0.93)), dirC = g.angC, Lc = g.cuello, nC = d === 0 ? 8 : d === 1 ? 5 : 3, pc = [];
  for (let k = 0; k <= nC; k++) { const t = k / nC, a = dirC * (1 - (g.curva ?? 0.45) * t * t); const p = k ? pc[k - 1].clone() : pN.clone(); if (k) p.add(V3(0, Math.sin(a), -Math.cos(a)).multiplyScalar(Lc / nC)); pc.push(p); }
  const hp = pc[nC], hs = g.cab, D = Math.hypot(hp.y - pN.y, hp.z - pN.z) + hs * 0.6, ang0 = Math.atan2(hp.y - pN.y, -(hp.z - pN.z)), baja = clamp(ang0 - Math.asin(clamp((hs * 0.45 - pN.y) / D, -0.98, 0.98)), 0.1, 2.3);
  const hC = (w) => (x, y, z) => [pN.y, pN.z, 0, 0, 6, 0, w ?? clamp(Math.hypot(y - pN.y, z - pN.z) / Math.max(0.01, Lc), 0, 1), baja];
  M.hueso = hC(); M.tubo(pc, (t) => lerp(R * 0.62, hs * 0.42, Math.pow(t, 0.75)), Math.max(5, lad - 2), (t, u) => colT(0, u), { sw: 1, tapa: false });
  M.hueso = hC(1); const lh = hs * g.hocico, hy = hp.y, hz = hp.z;
  { const pcab = []; const nH = d === 0 ? 7 : 4; for (let k = 0; k <= nH; k++) { const t = k / nH; pcab.push(V3(0, hy + hs * (0.10 - 0.28 * t * t), hz + hs * 0.42 - (lh + hs * 0.42) * t)); }
    M.tubo(pcab, (t) => hs * interp(g.morro === 'pico' ? [0.03, 0.46, 0.44, 0.24, 0.05] : g.morro === 'ancho' ? [0.03, 0.46, 0.42, 0.42, 0.40] : g.morro === 'trompa' ? [0.03, 0.48, 0.44, 0.18, 0.12] : [0.03, 0.47, 0.44, 0.31, 0.25], t), Math.max(5, lad - 2), (t, u) => mixColor(colT(0, u), g.morro === 'pico' ? C.cuerno : C.vientre, smooth(0.55, 0.95, t)), { sw: (t) => 1 - smooth(0.5, 0.8, t), secc: (a) => 1 - 0.18 * Math.abs(Math.sin(a)) * (g.morro === 'ancho' ? -1.6 : 1) }); }
  ojosDe(M, r, C, d, 0, hy + hs * 0.05, hz - hs * 0.12, hs * 0.5, g);
  if (g.trompa && d < 2) { const t0 = V3(0, hy - hs * 0.14, hz - lh * 0.95), q = []; for (let k = 0; k <= 6; k++) { const t = k / 6; q.push(V3(0, t0.y - hs * 0.9 * t * t * g.trompa, t0.z - hs * 0.8 * Math.sin(t * 2) * g.trompa)); } M.tubo(q, (t) => hs * lerp(0.14, 0.05, t), 6, C.vientre); }
  // cuernos, orejas y antenas
  if (g.cuernos && d < 2) { const n = g.cuernos.n || 1; for (let q = 0; q < n; q++) for (const s of [-1, 1]) { const c = g.cuernos, a = V3(s * hs * 0.24, hy + hs * 0.38, hz + hs * (0.02 + q * 0.2)), ps = []; const Lq = hs * c.largo * (1 - q * 0.3); for (let k = 0; k <= 6; k++) { const t = k / 6, w = c.vuelta * t; ps.push(V3(a.x + s * Lq * (c.abre * t + 0.12 * Math.sin(w * 2)), a.y + Lq * (Math.sin(Math.PI * 0.5 - w) * t * 0.9 + 0.1 * t), a.z + Lq * (Math.cos(Math.PI * 0.5 - w) * t * c.atras))); } M.tubo(ps, (t) => hs * 0.10 * (1 - t * 0.92) * c.grosor, d === 0 ? 6 : 4, (t) => mixColor(C.cuerno, c.luz ? C.luz : C.cuerno, t), { em: (t) => (c.luz ? smooth(0.4, 1, t) * 0.9 : 0), secc: d === 0 ? (an, t) => 1 + 0.12 * Math.sin(t * 40) : null }); if (c.ramas && d === 0) for (let k = 1; k <= 3; k++) { const p = ps[k + 1], e = V3(s * 0.4 * (k % 2 ? 1 : -0.4), 0.9, -0.5).normalize().multiplyScalar(Lq * 0.3); M.tubo([p, p.clone().addScaledVector(e, 0.6), p.clone().add(e)], (t) => hs * 0.05 * (1 - t * 0.9), 4, C.cuerno); } } }
  if (g.orejas && d < 2) for (const s of [-1, 1]) { const a = V3(s * hs * 0.34, hy + hs * 0.26, hz + hs * 0.16), q = []; for (let k = 0; k <= 4; k++) { const t = k / 4; q.push(V3(a.x + s * hs * g.orejas * t * 0.8, a.y + hs * g.orejas * (0.55 * t - 0.55 * t * t), a.z + hs * 0.35 * t)); } M.cinta(q, (t) => hs * 0.17 * Math.sin(Math.PI * clamp(t * 0.85 + 0.12, 0, 1)), C.vientre, { tr: 0.7, pliegue: 0.5 }); }
  if (g.antenas && d === 0) for (const s of [-1, 1]) { const q = []; for (let k = 0; k <= 5; k++) { const t = k / 5; q.push(V3(s * hs * (0.2 + 0.5 * t), hy + hs * (0.4 + 1.5 * t - 0.5 * t * t), hz - hs * 0.8 * t * t)); } M.tubo(q, (t) => hs * 0.035 * (1 - 0.5 * t), 4, C.base); const f = q[5]; M.bulto(f.x, f.y, f.z, hs * 0.10, hs * 0.10, hs * 0.10, 1, C.luz, { em: 1 }); }

  // patas
  const pares = g.pares || 2, lp = d === 0 ? 7 : d === 1 ? 5 : 4, rP = R * g.gros;
  for (let p = 0; p < pares; p++) for (const s of [-1, 1]) {
    const f = pares > 1 ? p / (pares - 1) : 0, zc = lerp(zD(0.86), zD(0.13), f), hy0 = lomo(lerp(0.86, 0.13, f)) - R * 0.12, atras = f > 0.5, dz = H * (atras ? 0.10 : -0.03), xh = s * R * 0.60 * (1 + (g.ancho || 0)), xf = s * R * (0.66 + (g.abre || 0)) * (1 + (g.ancho || 0));
    const cad = V3(xh, hy0, zc), rod = V3(lerp(xh, xf, 0.6), H * (g.rodilla ?? 0.52), zc + dz), pie = V3(xf, rP * 0.32, zc + dz * 0.25), fase = ((p + (s > 0 ? 1 : 0)) % 2) * 0.5 + f * 0.09;
    M.hueso = (x, y) => [cad.y, cad.z, rod.y, rod.z, 1, fase, smooth(rod.y + rP * 0.5, rod.y - rP * 0.5, y), g.zancada];
    const colP = (t) => mixColor(C.base, C.pata, smooth(0.25, 0.95, t)); const m1 = cad.clone().lerp(rod, 0.5); m1.z += atras ? -H * 0.03 : H * 0.02;
    M.tubo([cad, m1, rod], (t) => rP * lerp(1.55, 0.72, Math.pow(t, 0.8)), lp, (t) => colP(t * 0.5), { sw: (t) => 0.7 * (1 - t), tapa: false });
    M.tubo([rod, rod.clone().lerp(pie, 0.55), pie], (t) => rP * lerp(0.72, 0.42, t), lp, (t) => colP(0.5 + t * 0.5), { tapa: false });
    if (d < 2) { if (g.pie === 'garra') { for (let k = -1; k <= 1; k++) { const a = pie, b = V3(pie.x + k * rP * 0.5, 0.01, pie.z - rP * 1.15); M.tubo([a, a.clone().lerp(b, 0.6).setY(rP * 0.35), b], (t) => rP * 0.26 * (1 - t * 0.8), 4, C.cuerno); } } else M.torno(pie.x, 0, pie.z, [[rP * 0.62, 0], [rP * 0.56, rP * 0.32], [rP * 0.40, rP * 0.62]], lp, C.cuerno); }
  }

  // cola
  if (g.cola) { const pt = V3(0, lomo(0.08) + R * 0.1, zD(0.05)), q = [], n = d === 0 ? 9 : 4; for (let k = 0; k <= n; k++) { const t = k / n; q.push(V3(0, pt.y - g.cola * (g.colaCae ?? 0.5) * t * t + g.cola * (g.colaSube || 0) * t, pt.z + g.cola * t * 0.92)); }
    M.hueso = (x, y, z) => { const w = clamp((z - pt.z) / g.cola, 0, 1); return [1.6, 0.5, 0, 0, 3, w * 2.4, w, g.cola * 0.28]; }; M.tubo(q, (t) => R * (g.colaR || 0.34) * Math.pow(1 - t, 0.8) + R * 0.03, Math.max(4, lad - 4), (t, u) => colT(0, u), { sw: 1 });
    const f = q[n]; if (g.colaFin === 'mechon' && d < 2) for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; M.cinta([f, V3(f.x + Math.cos(a) * R * 0.2, f.y - R * 0.25 + Math.sin(a) * R * 0.2, f.z + R * 0.3), V3(f.x + Math.cos(a) * R * 0.16, f.y - R * 0.7, f.z + R * 0.42)], (t) => R * 0.09 * (1 - t), C.dibujo, { tr: 0.5 }); } else if (g.colaFin === 'maza') M.bulto(f.x, f.y, f.z, R * 0.24, R * 0.2, R * 0.3, d === 0 ? 1 : 0, C.cuerno); else if (g.colaFin === 'farol') M.bulto(f.x, f.y, f.z, R * 0.16, R * 0.16, R * 0.2, 1, C.luz, { em: 1 }); }
  M.hueso = null;
  // vela, púas, placas o cristales en el lomo
  const sobre = (t) => V3(0, lomo(t) + R * perfil(t) * 0.86, zD(t));
  if (g.dorso === 'vela') { const n = d === 0 ? 14 : 6; let a0 = -1, b0 = -1; for (let k = 0; k <= n; k++) { const t = lerp(0.12, 0.90, k / n), p = sobre(t), h = R * g.dorsoAlto * Math.sin(Math.PI * k / n) ** 0.6 * (k % 2 ? 1 : 0.88); const a = M.v(0, p.y, p.z, C.dibujo, 0, 0, 0.6), b = M.v(0, p.y + h, p.z + h * 0.18, mixColor(C.dibujo, C.luz, 0.55), 0, 0.12, 1); M.n(a, 1, 0, 0); M.n(b, 1, 0, 0); if (k) M.q(a0, a, b, b0); a0 = a; b0 = b; } }
  else if (g.dorso === 'placas' && d < 2) { const n = d === 0 ? 11 : 6; for (let k = 0; k < n; k++) { const t = lerp(0.10, 0.92, k / (n - 1)), p = sobre(t), h = R * g.dorsoAlto * 0.75 * (0.35 + 0.65 * Math.sin(Math.PI * k / (n - 1))), s = k % 2 ? 1 : -1; M.prisma(V3(s * R * 0.16, p.y - R * 0.08, p.z), V3(s * 0.28, 1, 0.12), h, h * 0.42, 4, (y) => mixColor(C.cuerno, C.luz, y * 0.6), { r1: h * 0.36, punta: 0.45, em: 0.10 }); } }
  else if (g.dorso === 'puas' && d < 2) { const n = d === 0 ? 26 : 10; for (let k = 0; k < n; k++) { const t = lerp(0.10, 0.9, k / (n - 1)), p = sobre(t), a = (r() - 0.5) * 1.5, h = R * g.dorsoAlto * (0.4 + r() * 0.5); const b = V3(Math.sin(a) * R * 0.8 * perfil(t), p.y - R * 0.86 * perfil(t) * (1 - Math.cos(a)), p.z); M.tubo([b, b.clone().add(V3(Math.sin(a) * h, Math.cos(a) * h, h * 0.55))], (u) => R * 0.05 * (1 - u * 0.95), 3, (u) => mixColor(C.cuerno, C.luz, u * 0.5)); } }
  else if (g.dorso === 'cristales') { const n = d === 0 ? 9 : 4; for (let k = 0; k < n; k++) { const t = lerp(0.16, 0.86, (k + r() * 0.5) / n), p = sobre(t), a = (r() - 0.5) * 1.3, h = R * g.dorsoAlto * (0.5 + r() * 0.7); M.prisma(V3(Math.sin(a) * R * 0.6, p.y - R * 0.3 * Math.abs(a), p.z), V3(Math.sin(a), 1, (r() - 0.3) * 0.6), h, h * 0.16, 5, C.luz, { em: 0.55 }); } }
  else if (g.dorso === 'musgo' && d < 2) { M.copa(0, lomo(0.5) + R * 0.62, 0, R * 0.8, R * 0.42, L * 0.36, d === 0 ? 90 : 30, R * 0.34, r, (y, k) => mixColor(C.dibujo, C.vientre, k * 0.5), { sw: 0, plana: true }); }
  if (g.lunares && d < 2) for (let k = 0; k < (d === 0 ? 14 : 6); k++) { const t = 0.12 + 0.74 * (k / 14), s = k % 2 ? 1 : -1, R1 = R * perfil(t); const an = 1.05 + 0.25 * Math.sin(k * 2.1); M.bulto(s * R1 * Math.sin(an) * (1 + (g.ancho || 0) * Math.sin(an) ** 2) * 0.98, lomo(t) + R1 * Math.cos(an), zD(t), R * 0.075, R * 0.075, R * 0.075, 0, C.luz, { em: 1 }); }
}

/* --- artrópodos y babosas: reptantes -------------------------------- */
function artropodo(M, r, C, d, g) {
  const n = g.seg, sub = d === 0 ? 2 : d === 1 ? 1 : 0, R = g.R, tot = g.largo, y0 = R * g.alto;
  const forma = (t) => interp(g.perfil, t);
  for (let k = 0; k < n; k++) {
    const t = n > 1 ? k / (n - 1) : 0.5, z = lerp(-tot * 0.5, tot * 0.5, t), w = R * forma(t), y = y0 + (g.arco || 0) * R * Math.sin(Math.PI * t); const ph = t * 2.6;
    M.hueso = [1.2, 1, 0, 0, 3, ph, 0.25 + t * 0.5, g.serpea || 0];
    M.bulto(0, y, z, w * g.ancho, w * 0.62, tot / n * (n > 1 ? 0.78 : 0.5), sub, (nn) => mixColor(C.base, C.vientre, smooth(0.0, -0.6, nn.y)), { sw: 1, f: (nn) => 1 + 0.10 * Math.max(0, nn.y) * Math.sin(nn.z * 5) });
    if (g.placa && d < 2) M.bulto(0, y + w * 0.10, z - tot / n * 0.08, w * g.ancho * 1.16, w * 0.60, tot / n * 0.62, Math.max(0, sub - 1), (nn) => mixColor(C.dibujo, C.base, smooth(0.9, 0.1, nn.y)), { sw: 0.4, f: (nn) => (nn.y < 0.05 ? 0.86 : 1) });
    if (g.luces && d < 2) for (const s of [-1, 1]) M.bulto(s * w * g.ancho * 0.72, y + w * 0.42, z, R * 0.09, R * 0.09, R * 0.09, 0, C.luz, { em: 1 });
    // patas a los lados
    if (d < 2 || k % 2 === 0) if (t >= (g.patasDe ?? 0) && t <= (g.patasA ?? 1)) for (const s of [-1, 1]) {
      const x0 = w * g.ancho * 0.8, l = R * g.pata, ab = lerp(-0.5, 0.5, t) * (g.abanico || 0.5) * l, a = V3(s * x0, y, z), b = V3(s * (x0 + l * 0.46), y + l * (g.rodilla ?? 0.42), z + ab * 0.5), c = V3(s * (x0 + l), 0, z + ab), fase = (k * 0.5 + (s > 0 ? 0.5 : 0) + k * (n > 6 ? 0.13 : 0)) % 1;
      M.hueso = (x) => [x0, z, l * 0.32, 0, 8, fase, clamp((Math.abs(x) - x0) / l, 0, 1), 0.42]; M.tubo([a, b, c], (u) => R * 0.13 * (1 - u * 0.72) * (g.gros || 1), d === 0 ? 5 : 3, (u) => mixColor(C.pata, C.base, 1 - u));
    }
  }
  // cabeza: ojos, antenas y pinzas
  const zh = -tot * 0.5, w0 = R * forma(0); M.hueso = [1.2, 1, 0, 0, 3, 0, 0.25, g.serpea || 0];
  if (d < 2) {
    for (let k = 0; k < (g.ojos || 2); k++) for (const s of [-1, 1]) { const q = R * 0.12 * (g.ojoTam || 1), x = s * w0 * g.ancho * (0.28 + k * 0.2); if (g.pedunculo) M.tubo([V3(x, y0 + w0 * 0.4, zh), V3(x * 1.2, y0 + w0 * (0.6 + g.pedunculo), zh - R * 0.1)], R * 0.05, 4, C.base); M.bulto(x * (g.pedunculo ? 1.2 : 1), y0 + w0 * (g.pedunculo ? 0.65 + g.pedunculo : 0.35), zh - (g.pedunculo ? R * 0.1 : tot / n * 0.62 * (1 - k * 0.12)), q, q, q, 1, g.ojoLuz ? C.luz : C.ojo, { em: g.ojoLuz ? 1 : 0.05, fa: 1 }); }
    if (g.antenas) for (const s of [-1, 1]) { const q = []; for (let k = 0; k <= 5; k++) { const t = k / 5; q.push(V3(s * w0 * (0.3 + 0.9 * t), y0 + w0 * 0.4 + R * g.antenas * (t - 0.6 * t * t), zh - tot / n * 0.4 - R * g.antenas * t * 0.9)); } M.tubo(q, R * 0.035, 3, C.pata); if (g.luces) { const f = q[5]; M.bulto(f.x, f.y, f.z, R * 0.08, R * 0.08, R * 0.08, 0, C.luz, { em: 1 }); } }
    if (g.pinzas) for (const s of [-1, 1]) { const a = V3(s * w0 * g.ancho * 0.8, y0, zh + R * 0.2), b = V3(s * (w0 * g.ancho + R * g.pinzas * 0.6), y0 + R * 0.25, zh - R * g.pinzas * 0.5), c = V3(s * (w0 * g.ancho * 0.6 + R * g.pinzas * 0.35), y0 + R * 0.1, zh - R * g.pinzas * 1.25); M.tubo([a, b, c], (t) => R * lerp(0.13, 0.2, t), 5, C.base, { sw: 0.6 }); for (const u of [-1, 1]) M.tubo([c, c.clone().add(V3(u * R * 0.24, 0.02, -R * 0.3 * g.pinzas)), c.clone().add(V3(u * R * 0.03, 0, -R * 0.62 * g.pinzas))], (t) => R * 0.13 * (1 - t * 0.9), 4, C.cuerno); }
    if (g.aguijon) { // cola de escorpión: se arquea sobre el lomo y acaba en una gota de luz
      const rad = g.aguijon * R * 0.62, w = R * 0.62, zt = tot * 0.46, m = d === 0 ? 8 : 5, pt = (a) => V3(0, y0 + rad * (1 - Math.cos(a)), zt + Math.sin(a) * rad * 0.95); let f = null;
      for (let k = 0; k <= m; k++) { const t = k / m, p = pt(t * 3.55), q = w * lerp(0.78, 0.46, t); M.hueso = [1.2, 1, 0, 0, 3, 2.6 + t, 0.75 + t * 0.5, (g.serpea || 0) + R * 0.12]; M.bulto(p.x, p.y, p.z, q, q, q * 1.05, d === 0 ? 1 : 0, (nn) => mixColor(C.base, C.dibujo, smooth(0.1, 0.9, nn.y)), { sw: 0.6 }); f = p; }
      M.bulto(f.x, f.y + w * 0.1, f.z - w * 0.3, w * 0.62, w * 0.6, w * 0.7, 1, C.luz, { em: 0.85 }); M.tubo([V3(f.x, f.y, f.z - w * 0.6), V3(f.x, f.y - w * 0.25, f.z - w * 1.4), V3(f.x, f.y - w * 1.1, f.z - w * 1.7)], (t) => w * 0.30 * (1 - t * 0.92), 5, C.cuerno);
    }
  }
  M.hueso = null;
}
function babosa(M, r, C, d, g) { // cuerpo blando que avanza en ondas; concha o penachos
  const R = g.R, L = g.largo, n = d === 0 ? 14 : 7, lad = d === 0 ? 10 : 6, q = []; for (let k = 0; k <= n; k++) { const t = k / n; q.push(V3(0, R * 0.42, lerp(L * 0.5, -L * 0.5, t))); }
  M.hueso = (x, y, z) => [0, 0, 0, 0, 7, z / L * 9, y > R * 0.3 ? 1 : 0.15, R * 0.10]; M.tubo(q, (t) => Math.max(0.01, R * interp([0.02, 0.45, 0.8, 0.95, 0.9, 0.62], t)), lad, (t, u) => mixColor(C.base, C.vientre, smooth(-0.2, -0.8, Math.cos(u * TAU))), { sw: 1, secc: (a) => (Math.cos(a) < 0 ? 0.62 : 1) * (1 + 0.35 * Math.sin(a) ** 2) });
  if (d < 2) for (const s of [-1, 1]) { const a = V3(s * R * 0.25, R * 0.8, -L * 0.44), b = V3(s * R * 0.5, R * 1.7, -L * 0.62); M.hueso = [0, 0, 0, 0, 3, 1, 0.6, R * 0.22]; M.tubo([a, a.clone().lerp(b, 0.5), b], R * 0.07, 4, C.base); M.bulto(b.x, b.y, b.z, R * 0.14, R * 0.14, R * 0.14, 1, C.luz, { em: 0.9, fa: 1 }); }
  M.hueso = null;
  if (g.concha) { const nv = d === 0 ? 34 : 14, ps = [], rad = R * g.concha; for (let k = 0; k <= nv; k++) { const t = k / nv, a = t * TAU * 2.4 - 1.75, q2 = rad * Math.exp(-t * 1.9); ps.push(V3(R * 0.34 * t, R * 0.95 + rad * 0.55 + Math.sin(a) * q2 * 0.62, L * 0.08 + Math.cos(a) * q2 * 0.62)); } M.tubo(ps, (t) => rad * 0.56 * Math.exp(-t * 1.75), d === 0 ? 10 : 5, (t, u) => mixColor(C.dibujo, C.cuerno, 0.5 + 0.5 * Math.sin(t * 60 + u * 6)), { fa: 0.4, em: (t) => 0.10 * t }); }
  else for (let s = -1; s <= 1; s++) for (let k = 0; k < (d === 0 ? 11 : 5); k++) { const t = 0.12 + 0.7 * k / 10, z = lerp(L * 0.5, -L * 0.5, t), h = R * (0.7 + 0.5 * r()); const a = V3(s * R * 0.5, R * 0.95, z); M.hueso = [0, 0, 0, 0, 3, k, 0.5, R * 0.16]; M.tubo([a, V3(a.x * 1.5, a.y + h * 0.6, z + h * 0.1), V3(a.x * 1.7, a.y + h, z + h * 0.35)], (u) => R * 0.09 * (1 - u * 0.6), 4, (u) => mixColor(C.dibujo, C.luz, u), { em: (u) => u * 0.8 }); }
  M.hueso = null;
}

/* --- voladores ------------------------------------------------------- */
function volador(M, r, C, d, g) {
  const E = g.env, B = g.cuerpo, Rb = B * g.gordo, nS = d === 0 ? 9 : d === 1 ? 5 : 2, x0 = Rb * 0.7, plano = g.tipo === 'manta';
  // cuerpo de la cola (+Z) a la cabeza (−Z)
  if (!plano) { const q = [], n = d === 0 ? 9 : 4; for (let k = 0; k <= n; k++) { const t = k / n; q.push(V3(0, Math.sin(t * Math.PI) * B * 0.03, lerp(B * 0.5, -B * 0.5, t))); } M.tubo(q, (t) => Math.max(0.004, Rb * interp(g.tipo === 'insecto' ? [0.12, 0.3, 0.34, 0.5, 1.05, 0.7] : [0.10, 0.5, 0.95, 1.05, 0.72, 0.5], t)), d === 0 ? 8 : d === 1 ? 6 : 4, (t, u) => mixColor(C.base, C.vientre, smooth(-0.1, -0.7, Math.cos(u * TAU))), { sw: 1 });
    const hs = Rb * 0.95; M.bulto(0, B * 0.02, -B * 0.5 - hs * 0.35, hs * 0.72, hs * 0.66, hs * 0.85, d === 0 ? 2 : d === 1 ? 1 : 0, (n) => mixColor(C.base, C.vientre, smooth(0, -0.7, n.y)), { sw: 1 });
    if (d < 2) { ojosDe(M, r, C, d, 0, B * 0.02, -B * 0.5 - hs * 0.55, hs * 0.72, { ...g, ojoTam: g.tipo === 'insecto' ? 2.1 : 1.0 }); if (g.tipo !== 'insecto') M.prisma(V3(0, B * 0.01, -B * 0.5 - hs * 0.95), V3(0, -0.12, -1), hs * g.pico, hs * 0.26, 4, C.cuerno, { r1: hs * 0.16, punta: 0.6 }); }
    if (g.cresta && d < 2) for (let k = 0; k < 3; k++) M.cinta([V3(0, hs * 0.5, -B * 0.5 - hs * 0.3), V3((k - 1) * hs * 0.2, hs * (1.0 + k * 0.1), -B * 0.5 + hs * 0.4), V3((k - 1) * hs * 0.3, hs * (0.9 - k * 0.1), -B * 0.5 + hs * 1.3)], (t) => hs * 0.10 * Math.sin(Math.PI * clamp(t * 0.8 + 0.2, 0, 1)), C.luz, { tr: 0.6, em: 0.25 }); }
  else { M.tubo([V3(0, 0, B * 0.5), V3(0, B * 0.03, B * 0.15), V3(0, B * 0.03, -B * 0.25), V3(0, 0, -B * 0.5)], (t) => Math.max(0.01, Rb * interp([0.2, 0.9, 1, 0.35], t)), d === 0 ? 8 : 5, (t, u) => mixColor(C.base, C.vientre, smooth(-0.1, -0.7, Math.cos(u * TAU))), { sw: 1 }); if (d < 2) ojosDe(M, r, C, d, 0, 0, -B * 0.32, Rb * 1.1, g); }
  // alas
  const pares = g.alas || 1;
  for (let a = 0; a < pares; a++) for (const s of [-1, 1]) {
    const zA = lerp(-0.22, 0.18, pares > 1 ? a / (pares - 1) : 0.25) * B, env = E * (a ? 0.86 : 1), cu = g.cuerda * (a ? 0.9 : 1), fs = a * 0.32;
    const nC = d === 0 ? 3 : 1; let prev = null;
    for (let i = 0; i <= nS; i++) {
      const u = i / nS, x = s * (x0 + u * env), ch = cu * (plano ? Math.pow(1 - u, 0.75) + 0.02 : g.tipo === 'insecto' ? 0.35 + 0.65 * Math.sin(Math.PI * clamp(u * 0.86 + 0.10, 0, 1)) : (1 - Math.pow(u, g.punta || 2.2) * 0.86) * (1 + (d === 0 && i > nS * 0.45 && i % 2 ? 0.16 : 0))), zl = zA - cu * 0.42 + (g.flecha || 0) * u * env - Math.sin(Math.PI * u) * env * (g.codo ?? 0.10), y = plano ? 0 : Math.sin(Math.PI * u) * env * 0.03; const fila = [];
      const hu = plano ? [3.4 / env, 0, 0, 0, 9, fs, u, env * g.bate * 0.8] : [x0, 0, x0 + env * 0.46, 0, 2, fs, smooth(0.40, 0.56, u), g.bate]; M.hueso = hu;
      for (let j = 0; j <= nC; j++) { const w = j / nC, z = zl + ch * w, alza = plano ? (1 - u) * Rb * 0.6 * Math.sin(Math.PI * w) : Math.sin(Math.PI * w) * ch * 0.05; const c = mixColor(mixColor(C.base, C.ala, smooth(0.15, 0.95, u * 0.75 + w * 0.35)), C.dibujo, w < 0.12 && !plano ? 0.75 : 0); const k = M.v(x, y + alza, z, c, plano ? 0.9 : 0.35, g.alaLuz ? smooth(0.6, 1, u) * 0.4 : 0, g.membrana ?? 0.6, 0); fila.push(k); }
      if (prev) for (let j = 0; j < nC; j++) { if (s > 0) M.q(prev[j], prev[j + 1], fila[j + 1], fila[j]); else M.q(prev[j], fila[j], fila[j + 1], prev[j + 1]); } prev = fila;
    }
  }
  // cola: abanico, cintas o látigo
  if (g.cola && d < 2) { const z0 = B * 0.44, L = B * g.cola, hc = (x, y, z) => { const w = clamp((z - z0) / L, 0, 1); return [2.2, 0.6, 0, 0, 3, w * 3, w, L * 0.12]; }; M.hueso = hc;
    if (g.colaTipo === 'abanico') for (let k = -2; k <= 2; k++) M.cinta([V3(0, 0, z0), V3(k * L * 0.14, 0, z0 + L * 0.5), V3(k * L * 0.24, 0, z0 + L * (1 - Math.abs(k) * 0.08))], (t) => L * 0.12 * Math.sin(Math.PI * clamp(t * 0.7 + 0.18, 0, 1)), (t) => mixColor(C.ala, C.dibujo, t), { tr: 0.6, pliegue: 0.1 });
    else if (g.colaTipo === 'cintas') for (const s of [-1, 1]) { const q = []; for (let k = 0; k <= 7; k++) { const t = k / 7; q.push(V3(s * L * 0.12 * t, -L * 0.1 * t * t, z0 + L * t)); } M.cinta(q, (t) => B * 0.035 * (1 - t * 0.6) + (t > 0.85 ? B * 0.05 : 0), (t) => mixColor(C.ala, C.luz, t), { tr: 0.8, em: (t) => t * 0.6 }); }
    else { const q = []; for (let k = 0; k <= 6; k++) { const t = k / 6; q.push(V3(0, 0, z0 + L * t)); } M.tubo(q, (t) => Rb * 0.26 * (1 - t * 0.85), 4, C.base); const f = q[6]; M.bulto(f.x, f.y, f.z, Rb * 0.2, Rb * 0.2, Rb * 0.3, 0, C.luz, { em: 1 }); } }
  M.hueso = null;
}

/* --- medusas y globos de aire --------------------------------------- */
function medusa(M, r, C, d, g) {
  const lad = d === 0 ? 24 : d === 1 ? 14 : 8, n = d === 0 ? 11 : d === 1 ? 7 : 4, R = 1, A = g.alto; const forma = { campana: [1.0, 1.05, 1.0, 0.92, 0.78, 0.55, 0.0], globo: [0.42, 0.82, 1.02, 1.05, 0.95, 0.68, 0.0], disco: [1.0, 0.98, 0.9, 0.75, 0.55, 0.3, 0.0], seta: [0.9, 1.1, 1.0, 0.85, 0.68, 0.45, 0.0] }[g.forma];
  const perf = (t) => Math.max(0.012, interp(forma, t)); const pares = []; for (let k = 0; k <= n; k++) { const t = k / n; pares.push([perf(t) * R, A * (g.forma === 'disco' ? 1 - Math.pow(1 - t, 1.7) : Math.sin(t * Math.PI * 0.5))]); }
  const campana = (x, y) => [0, 0, 0, 0, 5, 0, 1 - clamp(y / A, 0, 1) * 0.8, 0.22]; M.hueso = campana;
  M.torno(0, 0, 0, pares, lad, (t, u) => { const f = 0.5 + 0.5 * Math.sin(u * TAU * g.gajos); return mixColor(mixColor(C.luz, C.base, t), C.dibujo, f * 0.5 * (1 - t)); }, { onda: g.onda || 0, ondas: g.gajos, tr: 1, em: (t) => 0.30 + 0.35 * (1 - t), alab: g.fleco ? (an, t) => -g.fleco * Math.max(0, 1 - t * 5) * (0.5 + 0.5 * Math.sin(an * g.gajos)) : undefined });
  // tripas que brillan dentro
  M.torno(0, A * 0.18, 0, [[0.06, 0], [0.30, A * 0.10], [0.36, A * 0.28], [0.22, A * 0.44], [0.02, A * 0.52]], d === 0 ? 10 : 6, C.luz2, { em: 1, onda: 0.16, ondas: 4 });
  const nt = d === 0 ? g.tent : d === 1 ? Math.ceil(g.tent / 2) : Math.min(4, g.tent), sg = d === 0 ? 9 : d === 1 ? 5 : 2;
  for (let k = 0; k < nt; k++) { const a = k / nt * TAU + r() * 0.2, L = g.largo * (0.65 + r() * 0.6), rr = (g.forma === 'globo' ? 0.36 : 0.82) * (0.9 + r() * 0.14), q = []; for (let i = 0; i <= sg; i++) { const t = i / sg; q.push(V3(Math.cos(a) * rr * (1 - t * 0.35), -L * t, Math.sin(a) * rr * (1 - t * 0.35))); } M.hueso = (x, y) => [0, 0, 0, 0, 4, a * 2, clamp(-y / g.largo, 0, 1.3), g.largo * 0.22]; M.tubo(q, (t) => 0.026 * g.grosor * (1 - t * 0.7), 3, (t) => mixColor(C.base, C.luz, t), { em: (t) => 0.25 + 0.6 * t, tr: 0.5 }); }
  if (g.brazos && d < 2) for (let k = 0; k < g.brazos; k++) { const a = k / g.brazos * TAU + 0.4, L = g.largo * 0.62, q = []; const m = d === 0 ? 11 : 5; for (let i = 0; i <= m; i++) { const t = i / m; q.push(V3(Math.cos(a + t * 1.6) * 0.18, A * 0.15 - L * t, Math.sin(a + t * 1.6) * 0.18)); } M.hueso = (x, y) => [0, 0, 0, 0, 4, a, clamp((A * 0.15 - y) / g.largo, 0, 1), g.largo * 0.16]; M.cinta(q, (t) => 0.16 * (1 - t * 0.75) * (1 + 0.3 * Math.sin(t * 22)), (t) => mixColor(C.luz2, C.dibujo, t * 0.6), { tr: 1, em: 0.35, up: V3(Math.cos(a), 0, Math.sin(a)) }); }
  M.hueso = null;
}

/* --- leviatanes ------------------------------------------------------ */
function leviatan(M, r, C, d, g) {
  const L = g.largo, R = L * g.gordo, n = d === 0 ? 20 : 9, lad = d === 0 ? 14 : 8, q = []; for (let k = 0; k <= n; k++) { const t = k / n; q.push(V3(0, R * 0.12 * Math.sin(t * 3), lerp(L * 0.5, -L * 0.5, t))); }
  const onda = (x, y, z) => { const w = clamp((z + L * 0.15) / (L * 0.65), 0, 1); return [0, 0, 0, 0, 7, z / L * 3.6, w * w, L * 0.085]; };
  M.hueso = onda; const col = (t, u) => { const c = Math.cos(u * TAU); return mixColor(C.base, C.vientre, smooth(0.0, -0.55, c)); };
  M.tubo(q, (t) => Math.max(0.05, R * interp(g.perfil || [0.10, 0.16, 0.34, 0.66, 0.92, 1.0, 0.96, 0.80, 0.42], t)), lad, col, { sw: 1, secc: (a) => 1 + 0.12 * Math.sin(a) ** 2, punta: 0.5 });
  // aleta caudal, dorsales y pectorales
  const zc = L * 0.5; for (const s of [-1, 1]) M.cinta([V3(0, 0, zc - L * 0.02), V3(s * R * 0.7, 0, zc + R * 0.25), V3(s * R * 1.5, 0, zc + R * 0.75)], (t) => R * 0.42 * (1 - t * 0.9), C.base, { tr: 0.15, pliegue: 0.05, up: V3(0, 1, 0) });
  for (let k = 0; k < g.dorsales; k++) { const t = 0.42 - k * 0.07, z = lerp(-L * 0.5, L * 0.5, 1 - t), p = V3(0, R * (0.8 - k * 0.12), z), h = R * g.aleta * (1 - k * 0.25); M.hueso = onda; M.cinta([p, V3(0, p.y + h * 0.6, z + h * 0.35), V3(0, p.y + h, z + h * 0.95)], (u) => h * 0.5 * (1 - u * 0.92), mixColor(C.base, C.dibujo, 0.5), { tr: 0.1, pliegue: 0, up: V3(1, 0, 0) }); }
  for (const s of [-1, 1]) { const z = -L * 0.20, x0 = R * 0.8; M.hueso = (x) => [x0, 0, x0 + R, 0, 2, 0.1, smooth(x0 + R * 0.5, x0 + R * 1.3, Math.abs(x)), 0.35]; M.cinta([V3(s * x0, -R * 0.25, z), V3(s * (x0 + R * 0.9), -R * 0.35, z + R * 0.5), V3(s * (x0 + R * 1.9), -R * 0.45, z + R * 1.3)], (t) => R * 0.34 * (1 - t * 0.85), C.base, { tr: 0.15, pliegue: 0.08 }); }
  M.hueso = null; ojosDe(M, r, C, d, 0, -R * 0.2, -L * 0.40, R * 0.95, { ojoTam: 0.42, ojoLuz: true });
  if (d < 2) for (let k = 0; k < (d === 0 ? 22 : 10); k++) { const t = 0.12 + 0.72 * k / 21, z = lerp(-L * 0.5, L * 0.5, t), s = k % 2 ? 1 : -1, rr = R * interp([0.42, 0.80, 0.96, 1.0, 0.92, 0.66, 0.34, 0.16, 0.10], t); M.hueso = onda; M.bulto(s * rr * 1.06, R * 0.06, z, R * 0.05, R * 0.05, R * 0.07, 0, C.luz, { em: 1 }); }
  if (g.cuerno) { M.hueso = null; M.tubo([V3(0, R * 0.35, -L * 0.46), V3(0, R * 0.75, -L * 0.56), V3(0, R * 0.9, -L * 0.68)], (t) => R * 0.12 * (1 - t * 0.95), 6, C.cuerno, { em: (t) => t * 0.4 }); }
  M.hueso = null;
}

/* --- mundos de bloques y de papel ------------------------------------ */
function bichoBloques(M, r, C, d, g) {
  const u = g.u, b = (x, y, z, sx, sy, sz, c, o) => M.caja(x * u, y * u, z * u, sx * u, sy * u, sz * u, c, o);
  M.hueso = null; b(0, g.pata + 2, 0, 4, 4, 7, C.base); b(0, g.pata + 4.2, 1, 3, 0.6, 4, C.dibujo); if (g.lana) b(0, g.pata + 2.1, 0.1, 4.8, 4.6, 6.4, C.vientre);
  const pN = [(g.pata + 3.4) * u, -3.4 * u]; M.hueso = [pN[0], pN[1], 0, 0, 6, 0, 1, 0.9]; b(0, g.pata + 4.4, -4.8, 3, 3, 3, C.base); b(0, g.pata + 3.7, -6.5, 2, 1.4, 0.8, C.vientre); for (const s of [-1, 1]) { b(s * 1.55, g.pata + 4.9, -5.3, 0.2, 0.9, 0.9, C.ojo, { fa: 1 }); if (g.cuernos) b(s * 1.2, g.pata + 6.4, -4.4, 0.6, 1.4, 0.6, C.cuerno); }
  for (const p of [0, 1]) for (const s of [-1, 1]) { const z = p ? 2.6 : -2.6, y = g.pata * u; M.hueso = [y, z * u, 0, 0, 1, ((p + (s > 0 ? 1 : 0)) % 2) * 0.5, 0, 0.6]; b(s * 1.3, g.pata / 2, z, 1.2, g.pata, 1.2, C.pata); }
  M.hueso = [1.6, 0.5, 0, 0, 3, 1, 0.8, u]; b(0, g.pata + 3, 4, 0.7, 0.7, 1.4, C.dibujo); M.hueso = null;
}
function aveBloques(M, r, C, d, g) {
  const u = g.u, b = (x, y, z, sx, sy, sz, c, o) => M.caja(x * u, y * u, z * u, sx * u, sy * u, sz * u, c, o);
  M.hueso = null; b(0, 0, 0, 1.6, 1.4, 3, C.base); b(0, 0.8, -2, 1.3, 1.3, 1.3, C.vientre); b(0, 0.6, -2.9, 0.5, 0.4, 0.7, C.cuerno); b(0, 0.1, 2.1, 1.2, 0.3, 1.4, C.dibujo); for (const s of [-1, 1]) { b(s * 0.68, 1.0, -2.2, 0.1, 0.35, 0.35, C.ojo, { fa: 1 }); M.hueso = [0.8 * u, 0, 2.8 * u, 0, 2, 0, 0, 0.75]; b(s * 1.8, 0.3, 0, 2, 0.3, 2, C.ala); M.hueso = [0.8 * u, 0, 2.8 * u, 0, 2, 0, 1, 0.75]; b(s * 3.8, 0.3, 0.1, 2, 0.28, 1.6, C.dibujo); M.hueso = null; }
}
function grulla(M, r, C, d, g) { // papel plegado
  const u = g.u, t3 = (a, b, c, col) => { const i = M.v(a[0] * u, a[1] * u, a[2] * u, col, 0, 0, 0.6), j = M.v(b[0] * u, b[1] * u, b[2] * u, col, 0, 0, 0.6), k = M.v(c[0] * u, c[1] * u, c[2] * u, col, 0, 0, 0.6); M.t(i, j, k); };
  M.hueso = null; for (const s of [-1, 1]) { t3([0, 0.5, -0.9], [s * 0.45, 0, 0], [0, 0.5, 0.9], C.base); t3([0, -0.45, 0], [s * 0.45, 0, 0], [0, 0.5, -0.9], C.vientre); t3([0, -0.45, 0], [0, 0.5, 0.9], [s * 0.45, 0, 0], C.vientre); }
  t3([0, 0.2, -0.7], [0.1, 0.5, -0.8], [0, 1.5, -2.0], C.base); t3([0, 0.2, -0.7], [0, 1.5, -2.0], [-0.1, 0.5, -0.8], C.base); t3([0.06, 1.42, -1.95], [0, 1.5, -2.0], [0, 1.05, -2.6], C.dibujo); M.hueso = [2, 0.4, 0, 0, 3, 1, 0.5, 0.2 * u]; t3([0, 0.2, 0.7], [0, 1.4, 2.2], [0.1, 0.5, 0.8], C.base); t3([0, 0.2, 0.7], [-0.1, 0.5, 0.8], [0, 1.4, 2.2], C.base);
  for (const s of [-1, 1]) { const A = [0.1 * u, 0.35 * u, 1.5 * u, 0.35 * u]; const w = (x) => (Math.abs(x) > 1.6 * u ? 1 : 0); M.hueso = (x) => [...A, 2, 0, w(x), 0.7]; t3([s * 0.1, 0.35, -0.75], [s * 1.5, 0.55, -0.35], [s * 0.1, 0.35, 0.75], C.ala); t3([s * 1.5, 0.55, -0.35], [s * 1.5, 0.5, 0.5], [s * 0.1, 0.35, 0.75], C.ala); t3([s * 1.5, 0.55, -0.35], [s * 3.1, 0.7, 0.35], [s * 1.5, 0.5, 0.5], C.dibujo); }
  M.hueso = null;
}

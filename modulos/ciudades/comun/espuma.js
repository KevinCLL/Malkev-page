// Arquitectura de espuma del Coro: cúpulas de pompas en espiral, portales, balsas y cabos. Devuelve geometrías y choques, sin materiales.
import * as THREE from 'three';
import { TAU, V, mezcla, tope, suave, sm, sM, moldear, racimo, boveda, vano, partir, torno, tubo, caja, mover, unir, casquete, hacia, aro, Bloque, rejilla, recorta, gota } from './formas.js';

const ORO = Math.PI * (3 - Math.sqrt(5));

/**
 * Cúpula de pompas puestas en espiral, como quien sopla la red de burbujas desde abajo.
 * R radio en planta, alto total, y0 hasta donde la pared sube recta, grosor, pompas (cuántas), ojo (radio del agujero de arriba),
 * puertas [{ az, ancho, alto }], ventana(i, y, az) dice qué pompas son de vidrio. `paso` y `pasoDentro`, los radianes de cada cara de una pompa: cuanto menos, más redonda.
 * Devuelve la piel de fuera, la de dentro, los vidrios y la superficie, para apoyar cosas encima.
 */
export function cupula({ R, alto, y0 = 1, grosor = 0.42, pompas = 90, ojo = 0, puertas = [], ventana = () => false, azar, fondo = -1.3, paso = 0.33, hunde = 0.45, dentro: conDentro = 1, seg = 48, pasoDentro = 0.33, piso = 0, menudas = 1.25 }) {
  const H = alto - y0, Ri = R - grosor, Hi = H - grosor, area = TAU * R * (H * 0.8 + R * 0.2), s = Math.sqrt(area / pompas), sinf = [], vid = [], fuera = [], int = [], panza = [[], [], [], []], bolas = [], gordas = [], hojas = [], altP = Math.max(0, ...puertas.map((p) => p.alto)) + 0.25;
  const cerca = (x, y, z, q) => puertas.some((p) => { const c = Math.cos(p.az), e = Math.sin(p.az), l = x * c + z * e, w = -x * e + z * c; return l > 0 && Math.hypot(Math.max(Math.abs(w) - p.ancho / 2, 0), Math.max(y - p.alto, 0)) < q; });
  // las dos pieles lisas: por debajo del dintel se abren las puertas; por encima, la vuelta entera
  const piel = (r, h, sube) => { const p = [], yA = Math.max(y0, altP), f1 = ojo > 0 ? Math.asin(Math.min(0.95, ojo / r)) : 0, fA = Math.acos(tope((yA - y0) / h)), radio = (y) => (y <= y0 ? r : r * Math.sqrt(Math.max(0, 1 - ((y - y0) / h) ** 2))); for (let i = 0; i <= sube; i++) { const f = fA + (f1 - fA) * i / sube; p.push([r * Math.sin(f), y0 + h * Math.cos(f)]); } if (!ojo) p[p.length - 1][0] = 0; const bajo = []; for (let i = 0; i <= 3; i++) { const y = i === 0 ? fondo : i === 1 ? 0 : (yA * (i - 1)) / 2; bajo.push([radio(y), y]); } return [p, bajo]; };
  const cortes = puertas.map((p) => { const a = ((p.az % TAU) + TAU) % TAU, d = Math.asin(Math.min(0.99, (p.ancho / 2 + 0.17) / R)); return [a - d, a + d]; }).sort((p, q) => p[0] - q[0]), arcos = cortes.length ? cortes.map((c, i) => [c[1], i + 1 < cortes.length ? cortes[i + 1][0] : cortes[0][0] + TAU]) : [[0, TAU]];
  const gira = (r, h, lista, vuelta) => { const [p, b] = piel(r, h, 7), q = (g) => { if (vuelta) { const I = g.index.array, N = g.attributes.normal.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } for (let i = 0; i < N.length; i++) N[i] = -N[i]; } return g; }; lista.push(q(torno(p, seg, { pliegue: 3 }))); for (const [a0, a1] of arcos) lista.push(q(torno(b, Math.max(3, Math.round(seg * (a1 - a0) / TAU)), { desde: a0, hasta: a1, pliegue: 3 }))); };
  gira(R, H, fuera, false); if (conDentro) gira(Ri, Hi, int, true);
  // el dintel de cada puerta: lo que falta de pared entre el arco y el hueco cuadrado
  const radioEn = (r, h, y) => (y <= y0 ? r : r * Math.sqrt(Math.max(0, 1 - ((y - y0) / h) ** 2))), dintel = (p, r, h, dentro) => { const yA = Math.max(y0, altP), ym = yA / 2, ra = radioEn(r, h, ym), rb = radioEn(r, h, yA), W = Math.asin(Math.min(0.99, (p.ancho / 2 + 0.17) / R)) + 0.07 / r, rr = p.ancho / 2 + 0.12, yc = p.alto - p.ancho / 2, d = dentro ? -0.035 : 0.012; return rejilla(14, 3, (u, v) => { const a = (u * 2 - 1) * W * (dentro ? 1 : -1), w = Math.sin(a) * r, ya = yc + Math.sqrt(Math.max(0, rr * rr - w * w)), y = v > 0.99 ? yA + 0.07 : mezcla(Math.min(ya, yA), yA, v * 1.5), q = (y > yA ? radioEn(r, h, y) : ra + (rb - ra) * Math.max(0, (y - ym) / (yA - ym))) + d; return V(Math.cos(p.az + a) * q, y, Math.sin(p.az + a) * q); }); };
  for (const p of puertas) { fuera.push(dintel(p, R, H, false)); if (conDentro) int.push(dintel(p, Ri, Hi, true)); }
  // lo que queda dentro de otra pompa o detrás de la pared no se dibuja
  const bE = boveda(R, H, y0), bI = boveda(Ri, Hi, y0), enBola = (b, x, y, z) => Math.hypot(x - b[0], y - b[1], z - b[2]) - b[3], enHoja = (o, x, y, z) => { const X = x - o.c.x, Y = y - o.c.y, Z = z - o.c.z, a = X * o.n.x + Y * o.n.y + Z * o.n.z, l = Math.max(0, X * X + Y * Y + Z * Z - a * a); return (Math.sqrt(l / (o.q * o.q) + a * a / (o.k * o.k)) - 1) * Math.min(o.q, o.k); };
  function recoge() {
    gordas.forEach(({ g, yo }) => { const b = bolas[yo], ve = bolas.filter((o, j) => j !== yo && Math.hypot(o[0] - b[0], o[1] - b[1], o[2] - b[2]) < o[3] + b[3]), q = recorta(g, (x, y, z) => { let d = y > 0 ? bE(x, y, z) : Math.hypot(x, z) - R; for (const o of ve) d = Math.min(d, enBola(o, x, y, z)); return d; }, 0.04 + b[3] * 0.03); if (q) fuera.push(q); });
    hojas.forEach((h, j) => { const R0 = Math.max(h.q, h.k), ve = hojas.filter((o, i) => i !== j && o.c.distanceTo(h.c) < R0 + Math.max(o.q, o.k)), q = recorta(h.g, (x, y, z) => { let d = Math.min(-(y > 0 ? bI(x, y, z) : Math.hypot(x, z) - Ri), y - piso + 0.04); for (const o of ve) d = Math.min(d, enHoja(o, x, y, z)); return d; }, 0.03 + h.q * 0.03); if (q) panza[h.tono].push(q); });
  }
  const cas = gota(Math.acos(hunde * 0.72), paso), plano = gota(1.42, pasoDentro), boya = gota(1.95, paso * 1.12), chica = gota(1.8, 0.44), menuda = gota(1.32, 0.44), cuenta = gota(1.5, 0.44), zocalo = gota(1.75, pasoDentro);
  for (let i = 0; i < pompas; i++) {
    const t = (i + 0.5) / pompas, co = 1 - t, si = Math.sqrt(1 - co * co), a = i * ORO + azar() * 0.12, x = R * si * Math.cos(a), z = R * si * Math.sin(a), y = y0 + H * co, r = s * (0.60 + 0.16 * azar()) * (0.80 + 0.28 * t), N = V(x / (R * R), (y - y0) / (H * H), z / (R * R)).normalize(); if (R * si < ojo + r * 0.5 || cerca(x, y, z, r * 0.72 + 0.2)) continue;
    const c = V(x, y, z).addScaledVector(N, -r * hunde); bolas.push([c.x, c.y, c.z, r]); sinf.push({ p: V(x, y, z), n: N, r, i }); if (ventana(i, y, Math.atan2(z, x), t)) vid.push({ p: c, s: V(x, y, z), n: N, r }); else gordas.push({ g: hacia(cas, c, N, r), yo: bolas.length - 1 });
    if (conDentro) { const pi = V(x * Ri / R, y0 + Hi * co, z * Ri / R), v = vid.length && vid[vid.length - 1].n === N; if (v) vid[vid.length - 1].dentro = pi; else { const q = r * (0.80 + 0.10 * ((i * 7) % 5) / 4), g = mover(plano, { e: [q, r * (0.34 + 0.12 * ((i * 3) % 4) / 3), q] }); hojas.push({ g: hacia(g, pi.clone().addScaledVector(N, r * 0.05), N.clone().negate()), tono: i % 9 === 4 ? 3 : i % 3, c: pi.clone().addScaledVector(N, r * 0.05), n: N, q, k: r * (0.34 + 0.12 * ((i * 3) % 4) / 3) }); } }
  }
  // corona de pompas gordas en la línea de flotación
  const nb = Math.round(TAU * R / (s * 0.78)); for (let i = 0; i < nb; i++) { const a = (i + azar() * 0.4) / nb * TAU, r = Math.min(s * (0.46 + 0.22 * azar()), 1.5), q = R + r * 0.42 - Math.min(0.3, grosor * 0.5), x = Math.cos(a) * q, z = Math.sin(a) * q, y = -0.45 + azar() * 0.55; if (cerca(x, -0.2, z, r + 0.1)) continue; bolas.push([x, y, z, r]); gordas.push({ g: mover(boya, { x, y, z, e: r, ry: i * 2.4 }), yo: bolas.length - 1 }); }
  const nm = Math.round(TAU * R / 0.62); for (let i = 0; i < nm; i++) { const a = (i + azar() * 0.7) / nm * TAU, r = 0.30 + 0.26 * azar(), q = R + r * 0.15, x = Math.cos(a) * q, z = Math.sin(a) * q, y = -0.62 + azar() * 0.5; if (cerca(x, -0.2, z, r * 0.6) || bolas.some((b) => Math.hypot(b[0] - x, b[1] - y, b[2] - z) < b[3] - r * 0.35)) continue; bolas.push([x, y, z, r]); gordas.push({ g: mover(chica, { x, y, z, e: r, ry: i * 2.4 }), yo: bolas.length - 1 }); }
  // pompas menudas entre las grandes, también en la pared recta y junto a las puertas
  const nf = Math.round(pompas * menudas), recta = (y0 + 0.2) / (y0 + 0.2 + H * 0.9); for (let i = 0; i < nf; i++) { const t = (i + 0.5) / nf, a = i * ORO + 1.3, r = s * (0.19 + 0.17 * azar()), abajo = t < recta, co = abajo ? 0 : (t - recta) / (1 - recta), si = Math.sqrt(1 - co * co), x = R * si * Math.cos(a), z = R * si * Math.sin(a), y = abajo ? -0.2 + (y0 + 0.2) * ((i * 0.618) % 1) : y0 + H * co, N = V(x / (R * R), co ? (y - y0) / (H * H) : 0, z / (R * R)).normalize(), c = V(x, y, z).addScaledVector(N, -r * 0.35); if (R * si < ojo + r || cerca(x, y, z, r * 0.6 + 0.1) || bolas.some((b) => Math.hypot(b[0] - c.x, b[1] - c.y, b[2] - c.z) < b[3] - r * 0.1)) continue; bolas.push([c.x, c.y, c.z, r]); gordas.push({ g: hacia(menuda, c, N, r), yo: bolas.length - 1 }); }
  // una guirnalda alrededor de cada puerta, que tapa la costura entre la pared y el dintel
  for (const p of puertas) { const yA = Math.max(y0, altP), W = Math.asin(Math.min(0.99, (p.ancho / 2 + 0.17) / R)) + 0.05 / R, pon = (a, y) => { const r = Math.min(0.24 + 0.16 * azar(), s * 0.34), q = radioEn(R, H, y) - r * 0.28, N = V(Math.cos(a), y > y0 ? (y - y0) * R / (H * H) : 0, Math.sin(a)).normalize(), c = V(Math.cos(a) * q, y, Math.sin(a) * q); if (bolas.some((b) => Math.hypot(b[0] - c.x, b[1] - c.y, b[2] - c.z) < b[3] - r * 0.45)) return; bolas.push([c.x, c.y, c.z, r]); gordas.push({ g: hacia(cuenta, c, N, r), yo: bolas.length - 1 }); }; for (const l of [-1, 1]) for (let y = 0.05; y < yA - 0.1; y += 0.34) pon(p.az + l * (W + 0.05 * azar() / R), y + 0.08 * azar()); for (let a = -W; a <= W + 1e-3; a += 0.40 / R) pon(p.az + a, yA + 0.04 + 0.08 * azar()); }
  // y por dentro, el zócalo: pompas del mismo tono que la pared
  if (conDentro) { const nz = Math.round(TAU * Ri / (s * 0.62)); for (let i = 0; i < nz; i++) { const a = (i + azar() * 0.5) / nz * TAU, r = s * (0.36 + 0.20 * azar()), q = Ri + r * 0.38, x = Math.cos(a) * q, z = Math.sin(a) * q; if (cerca(x, 0.2, z, r + 0.12)) continue; const y = -0.12 + 0.1 * azar(), k = r * (0.8 + 0.25 * azar()); hojas.push({ g: mover(zocalo, { x, y, z, e: [r, k, r], ry: i * 2.4 }), tono: i % 3, c: V(x, y, z), n: V(0, 1, 0), q: r, k }); } }
  recoge();
  const rac = racimo(bolas, 0.12, Math.max(1.4, s)); const vidrios = vid.map((v) => ({ ...v, geo: hacia(casquete(v.r * 1.0, Math.acos(hunde * 0.72), 26, 5), v.p, v.n), marco: hacia(aro(v.r * 0.885, 0.085, 28, 5), v.p.clone().addScaledVector(v.n, v.r * 0.47), v.n), ojo: v.dentro ? hacia(mover(casquete(1, 1.35, 28, 3), { e: [v.r * 0.72, v.r * 0.26, v.r * 0.72] }), v.dentro.clone(), v.n.clone().negate()) : null, aro: v.dentro ? hacia(aro(v.r * 0.72, 0.045 + v.r * 0.02, 28, 5), v.dentro.clone().addScaledVector(v.n, -0.06), v.n) : null }));
  return { fuera: unir(fuera), dentro: conDentro ? unir(int) : null, panza: panza.map((l) => (l.length ? unir(l) : null)), vidrios, pompas: sinf, R, H, Hi, y0, alto, grosor, Ri, superficie: (x, y, z) => Math.min(bE(x, y, z), rac(x, y, z)) };
}

/** Portal de espuma: túnel corto con arco de medio punto y el borde lleno de pompas. Mira hacia +X local; se coloca con el azimut de la puerta. */
export function portal({ ancho, alto, largo = 1.6, grueso = 0.32, paso = 0.2, azar, pompas = 22, suelo = -0.3 }) {
  const f = vano(ancho, alto), b = [], r = ancho / 2, h = alto - r; for (let i = 0; i < pompas; i++) { const t = i / (pompas - 1), L = 2 * h + Math.PI * r, s = t * L, q = grueso * (0.75 + 0.7 * azar()); let w, y; if (s < h) { w = -r - grueso * 0.5; y = s; } else if (s > h + Math.PI * r) { w = r + grueso * 0.5; y = L - s; } else { const a = Math.PI - (s - h) / r; w = Math.cos(a) * (r + grueso * 0.5); y = h + Math.sin(a) * (r + grueso * 0.5); } b.push([largo / 2 - 0.1 + azar() * 0.1, y, w, q]); }
  const rac = racimo(b, 0.14, 0.9), sdf = (x, y, z) => { const d = f(z, y), tun = sM(d - grueso, Math.abs(x) - largo / 2, 0.22); return Math.max(sm(tun, rac(x, y, z), 0.16), -d - 0.0 * x, suelo - y); };
  return moldear(sdf, [-largo / 2 - paso * 2, suelo - paso, -r - grueso * 3.2], [largo / 2 + grueso * 3 + paso, alto + grueso * 3.2, r + grueso * 3.2], paso);
}
/** Choques de un portal, en su mismo sistema. */
export const choquePortal = ({ ancho, alto, largo = 1.6, grueso = 0.32 }) => unir([-1, 1].map((s) => [caja(largo + 0.3, alto, grueso * 1.3), { x: 0, y: alto / 2, z: s * (ancho / 2 + grueso * 0.62) }]));

/** Muro curvo de choque, con huecos [{ az, ancho }]. */
export function muro(r, alto, huecos = [], { grueso = 0.4, y = -0.4, n = 48 } = {}) {
  const cortes = huecos.map((h) => { const a = ((h.az % TAU) + TAU) % TAU, d = Math.asin(tope(h.ancho / 2 / r, 0, 0.99)); return [a - d, a + d]; }).sort((p, q) => p[0] - q[0]), perfil = [[r, y], [r + grueso, y], [r + grueso, y + alto], [r, y + alto], [r, y]]; if (!cortes.length) return torno(perfil, n);
  return unir(cortes.map((c, i) => { const a = c[1], b = i + 1 < cortes.length ? cortes[i + 1][0] : cortes[0][0] + TAU; return b - a < 0.02 ? null : torno(perfil, Math.max(2, Math.round(n * (b - a) / TAU)), { desde: a, hasta: b, tapas: false }); }));
}

/** Cabo tenso por encima de una cúpula, del borde del ojo hasta el agua, apoyado en las pompas. */
export function caboCupula(cu, { az, giro = 0, desde = 0.12, hasta = -0.9, r = 0.07, n = 22, lados = 5 }) {
  const pts = [], c = V(0, cu.y0 * 0.4, 0), rad = []; for (let i = 0; i <= n; i++) { const t = i / n, fi = desde + (Math.PI / 2 - desde) * Math.min(1, t * 1.12), a = az + giro * t; let y, k; if (t * 1.12 <= 1) { y = cu.y0 + cu.H * Math.cos(fi); k = cu.R * Math.sin(fi); } else { y = cu.y0 + (hasta - cu.y0) * (t * 1.12 - 1) / 0.12; k = cu.R; } const d = V(Math.cos(a) * k, Math.max(y - cu.y0, 0) + 0.0001, Math.sin(a) * k).normalize(), b = V(0, Math.min(y, cu.y0), 0); let q = cu.R + 2.4; for (let j = 0; j < 14; j++) q -= Math.min(0.6, cu.superficie(b.x + d.x * q, b.y + d.y * q, b.z + d.z * q) * 0.9); rad.push(q); pts.push([b, d]); }
  for (let v = 0; v < 26; v++) for (let i = 1; i < n; i++) rad[i] = Math.max(rad[i], (rad[i - 1] + rad[i + 1]) / 2 - 0.004); return tubo(pts.map(([b, d], i) => b.clone().addScaledVector(d, rad[i] + r * 0.6)), r, lados, { tapas: false });
}

/** Hilera de pompas a lo largo de un camino: bordillos y flotadores. */
export function hilera(pts, r, azar, { salta = 1.35, achata = 0.85, paso = 0.5, alfa = 1.75 } = {}) {
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1])); const sal = [], pompa = gota(alfa, paso); let s = r * 0.5, k = 1; while (s < L[L.length - 1]) { while (L[k] < s) k++; const t = (s - L[k - 1]) / (L[k] - L[k - 1] || 1), p = pts[k - 1].clone().lerp(pts[k], t), q = r * (0.72 + 0.56 * azar()); sal.push([pompa, { x: p.x + (azar() - 0.5) * r * 0.3, y: p.y, z: p.z + (azar() - 0.5) * r * 0.3, ry: azar() * 6, e: [q, q * achata, q] }]); s += q * salta; } return unir(sal);
}

/** Color de la espuma: blanca, algo tostada donde la toca el agua, con verdín en la línea de flotación. */
export const colorEspuma = (base = '#d9e6ea', { agua = -0.8, verdin = 1, tinte = '#b9a7dc', y1 = 12 } = {}) => {
  const c = new THREE.Color(base), v = new THREE.Color('#6f8f6a'), o = new THREE.Color('#c9b98f'), l = new THREE.Color(tinte), s = new THREE.Color(); return (x, y, z) => { const n = Math.sin(x * 1.7 + Math.sin(z * 1.3) * 1.4) * 0.5 + Math.sin(z * 2.3 + y * 1.9 + Math.sin(x * 0.9)) * 0.5, h = y - agua; s.copy(c).lerp(l, 0.10 + 0.07 * n + 0.06 * tope(y / y1)); if (h < 1.5) { s.lerp(o, 0.42 * suave(1.1, 0.25, h + n * 0.22)); s.lerp(v, verdin * 0.72 * suave(0.55, 0.0, h + n * 0.16)); } return `#${s.getHexString()}`; };
};

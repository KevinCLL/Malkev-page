// Arquitectura de espuma del Coro: cúpulas de pompas en espiral, portales, balsas y cabos. Devuelve geometrías y choques, sin materiales.
import * as THREE from 'three';
import { TAU, V, tope, suave, sm, sM, moldear, racimo, boveda, vano, partir, torno, tubo, caja, mover, unir, casquete, hacia, aro, Bloque } from './formas.js';

const ORO = Math.PI * (3 - Math.sqrt(5));

/**
 * Cúpula de pompas puestas en espiral, como quien sopla la red de burbujas desde abajo.
 * R radio en planta, alto total, y0 hasta donde la pared sube recta, grosor, pompas (cuántas), ojo (radio del agujero de arriba),
 * puertas [{ az, ancho, alto }], ventana(i, y, az) dice qué pompas son de vidrio. `n` y `m`, lo redonda que sale cada pompa.
 * Devuelve la piel de fuera, la de dentro, los vidrios y la superficie, para apoyar cosas encima.
 */
export function cupula({ R, alto, y0 = 1, grosor = 0.42, pompas = 90, ojo = 0, puertas = [], ventana = () => false, azar, fondo = -1.3, n = 12, m = 3, hunde = 0.45, dentro: conDentro = 1, seg = 48, nDentro = 13, mDentro = 3 }) {
  const H = alto - y0, Ri = R - grosor, Hi = H - grosor, area = TAU * R * (H * 0.8 + R * 0.2), s = Math.sqrt(area / pompas), sinf = [], vid = [], fuera = [], int = [], panza = [[], [], [], []], bolas = [], altP = Math.max(0, ...puertas.map((p) => p.alto)) + 0.25;
  const cerca = (x, y, z, q) => puertas.some((p) => { const c = Math.cos(p.az), e = Math.sin(p.az), l = x * c + z * e, w = -x * e + z * c; return l > 0 && Math.hypot(Math.max(Math.abs(w) - p.ancho / 2, 0), Math.max(y - p.alto, 0)) < q; });
  // las dos pieles lisas: por debajo del dintel se abren las puertas; por encima, la vuelta entera
  const piel = (r, h, sube) => { const p = [], yA = Math.max(y0, altP), f1 = ojo > 0 ? Math.asin(Math.min(0.95, ojo / r)) : 0, fA = Math.acos(tope((yA - y0) / h)), radio = (y) => (y <= y0 ? r : r * Math.sqrt(Math.max(0, 1 - ((y - y0) / h) ** 2))); for (let i = 0; i <= sube; i++) { const f = fA + (f1 - fA) * i / sube; p.push([r * Math.sin(f), y0 + h * Math.cos(f)]); } if (!ojo) p[p.length - 1][0] = 0; const bajo = []; for (let i = 0; i <= 3; i++) { const y = i === 0 ? fondo : i === 1 ? 0 : (yA * (i - 1)) / 2; bajo.push([radio(y), y]); } return [p, bajo]; };
  const cortes = puertas.map((p) => { const a = ((p.az % TAU) + TAU) % TAU, d = Math.asin(Math.min(0.99, (p.ancho / 2 + 0.17) / R)); return [a - d, a + d]; }).sort((p, q) => p[0] - q[0]), arcos = cortes.length ? cortes.map((c, i) => [c[1], i + 1 < cortes.length ? cortes[i + 1][0] : cortes[0][0] + TAU]) : [[0, TAU]];
  const gira = (r, h, lista, vuelta) => { const [p, b] = piel(r, h, 7), q = (g) => { if (vuelta) { const I = g.index.array, N = g.attributes.normal.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } for (let i = 0; i < N.length; i++) N[i] = -N[i]; } return g; }; lista.push(q(torno(p, seg, { pliegue: 3 }))); for (const [a0, a1] of arcos) lista.push(q(torno(b, Math.max(3, Math.round(seg * (a1 - a0) / TAU)), { desde: a0, hasta: a1, pliegue: 3 }))); };
  gira(R, H, fuera, false); if (conDentro) gira(Ri, Hi, int, true);
  const cas = casquete(1, Math.acos(hunde * 0.72), n, m), plano = casquete(1, 1.42, nDentro, mDentro);
  for (let i = 0; i < pompas; i++) {
    const t = (i + 0.5) / pompas, co = 1 - t, si = Math.sqrt(1 - co * co), a = i * ORO + azar() * 0.12, x = R * si * Math.cos(a), z = R * si * Math.sin(a), y = y0 + H * co, r = s * (0.60 + 0.16 * azar()) * (0.80 + 0.28 * t), N = V(x / (R * R), (y - y0) / (H * H), z / (R * R)).normalize(); if (R * si < ojo + r * 0.5 || cerca(x, y, z, r * 0.72 + 0.2)) continue;
    const c = V(x, y, z).addScaledVector(N, -r * hunde); bolas.push([c.x, c.y, c.z, r]); sinf.push({ p: V(x, y, z), n: N, r, i }); if (ventana(i, y, Math.atan2(z, x), t)) vid.push({ p: c, s: V(x, y, z), n: N, r }); else fuera.push(hacia(cas, c, N, r));
    if (conDentro) { const pi = V(x * Ri / R, y0 + Hi * co, z * Ri / R), v = vid.length && vid[vid.length - 1].n === N; if (v) vid[vid.length - 1].dentro = pi; else { const q = r * (0.80 + 0.10 * ((i * 7) % 5) / 4), g = mover(plano, { e: [q, r * (0.34 + 0.12 * ((i * 3) % 4) / 3), q] }); panza[i % 9 === 4 ? 3 : i % 3].push(hacia(g, pi.clone().addScaledVector(N, r * 0.05), N.clone().negate())); } }
  }
  // corona de pompas gordas en la línea de flotación
  const nb = Math.round(TAU * R / (s * 0.78)); for (let i = 0; i < nb; i++) { const a = (i + azar() * 0.4) / nb * TAU, r = Math.min(s * (0.46 + 0.22 * azar()), 1.5), q = R + r * 0.42 - Math.min(0.3, grosor * 0.5), x = Math.cos(a) * q, z = Math.sin(a) * q, y = -0.45 + azar() * 0.55; if (cerca(x, -0.2, z, r + 0.1)) continue; bolas.push([x, y, z, r]); fuera.push(mover(casquete(1, 1.95, n, m + 1), { x, y, z, e: r })); }
  // y por dentro, el zócalo: pompas del mismo tono que la pared
  if (conDentro) { const nz = Math.round(TAU * Ri / (s * 0.62)); for (let i = 0; i < nz; i++) { const a = (i + azar() * 0.5) / nz * TAU, r = s * (0.36 + 0.20 * azar()), q = Ri + r * 0.38, x = Math.cos(a) * q, z = Math.sin(a) * q; if (cerca(x, 0.2, z, r + 0.12)) continue; panza[i % 3].push(mover(casquete(1, 1.75, nDentro, mDentro + 1), { x, y: -0.12 + 0.1 * azar(), z, e: [r, r * (0.8 + 0.25 * azar()), r] })); } }
  const rac = racimo(bolas, 0.12, Math.max(1.4, s)), bE = boveda(R, H, y0); const vidrios = vid.map((v) => ({ ...v, geo: hacia(casquete(v.r * 1.0, Math.acos(hunde * 0.72), 16, 4), v.p, v.n), marco: hacia(aro(v.r * 0.885, 0.085, 18, 5), v.p.clone().addScaledVector(v.n, v.r * 0.47), v.n), ojo: v.dentro ? hacia(mover(casquete(1, 1.35, 14, 3), { e: [v.r * 0.7, v.r * 0.26, v.r * 0.7] }), v.dentro.clone(), v.n.clone().negate()) : null }));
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
export function hilera(pts, r, azar, { salta = 1.35, achata = 0.85, n = 9, m = 4, alfa = 1.75 } = {}) {
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1])); const sal = []; let s = r * 0.5, k = 1; while (s < L[L.length - 1]) { while (L[k] < s) k++; const t = (s - L[k - 1]) / (L[k] - L[k - 1] || 1), p = pts[k - 1].clone().lerp(pts[k], t), q = r * (0.72 + 0.56 * azar()); sal.push([casquete(1, alfa, n, m), { x: p.x + (azar() - 0.5) * r * 0.3, y: p.y, z: p.z + (azar() - 0.5) * r * 0.3, ry: azar() * 6, e: [q, q * achata, q] }]); s += q * salta; } return unir(sal);
}

/** Color de la espuma: blanca, algo tostada donde la toca el agua, con verdín en la línea de flotación. */
export const colorEspuma = (base = '#d9e6ea', { agua = -0.8, verdin = 1, tinte = '#b9a7dc', y1 = 12 } = {}) => {
  const c = new THREE.Color(base), v = new THREE.Color('#6f8f6a'), o = new THREE.Color('#c9b98f'), l = new THREE.Color(tinte), s = new THREE.Color(); return (x, y, z) => { const n = Math.sin(x * 1.7 + Math.sin(z * 1.3) * 1.4) * 0.5 + Math.sin(z * 2.3 + y * 1.9 + Math.sin(x * 0.9)) * 0.5, h = y - agua; s.copy(c).lerp(l, 0.10 + 0.07 * n + 0.06 * tope(y / y1)); if (h < 1.5) { s.lerp(o, 0.42 * suave(1.1, 0.25, h + n * 0.22)); s.lerp(v, verdin * 0.72 * suave(0.55, 0.0, h + n * 0.16)); } return `#${s.getHexString()}`; };
};

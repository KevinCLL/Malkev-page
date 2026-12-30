// Arquitectura de espuma del Coro: cúpulas de pompas en espiral, portales, balsas y cabos. Devuelve geometrías y choques, sin materiales.
import * as THREE from 'three';
import { TAU, V, mezcla, tope, suave, sm, sM, moldear, racimo, boveda, vano, torno, tubo, bola, caja, mover, unir, casquete, hacia, aro, recorta, sinTapados, afina, alReves, gota } from './formas.js';

const ORO = Math.PI * (3 - Math.sqrt(5)), BULTO = bola(1, 1, 1, 9, 6);
/** Hasta dónde baja la espuma que toca el agua: el mar está a −0,8 y con las olas y el balanceo sube y baja un palmo. */
const HONDO = -1.12;

/**
 * Cúpula de pompas puestas en espiral, como quien sopla la red de burbujas desde abajo.
 * R radio en planta, alto total, y0 hasta donde la pared sube recta, grosor, pompas (cuántas), ojo (radio del agujero de arriba),
 * puertas [{ az, ancho, alto }], ventana(i, y, az) dice qué pompas son de vidrio. `paso`, `pasoDentro` y `pasoZocalo`, los radianes de cada cara de una pompa de un metro: cuanto menos, más redonda.
 * Devuelve la piel de fuera, la de dentro, los vidrios y la superficie, para apoyar cosas encima.
 */
export function cupula({ R, alto, y0 = 1, grosor = 0.42, pompas = 90, ojo = 0, puertas = [], ventana = () => false, azar, fondo = -1.3, paso = 0.33, hunde = 0.45, dentro: conDentro = 1, pasoDentro = 0.33, pasoZocalo = 0.29, tramo = 0.28 + R * 0.028, piso = 0, menudas = 1.25, cabeza = 2.35 }) {
  const H = alto - y0, Ri = R - grosor, Hi = H - grosor, area = TAU * R * (H * 0.8 + R * 0.2), s = Math.sqrt(area / pompas), sinf = [], vid = [], fuera = [], int = [], panza = [[], [], [], []], bolas = [], gordas = [], hojas = [], altP = Math.max(0, ...puertas.map((p) => p.alto)) + 0.25;
  const cerca = (x, y, z, q) => puertas.some((p) => { const c = Math.cos(p.az), e = Math.sin(p.az), l = x * c + z * e, w = -x * e + z * c; return l > 0 && Math.hypot(Math.max(Math.abs(w) - p.ancho / 2, 0), Math.max(y - p.alto, 0)) < q; });
  const radioEn = (r, h, y) => (y <= y0 ? r : r * Math.sqrt(Math.max(0, 1 - ((y - y0) / h) ** 2)));
  // el hueco de cada puerta, hasta la mitad del grueso de su marco: ahí acaban las paredes y las pompas que lo tocan, y nada asoma dentro
  const huecos = puertas.map((p) => ({ c: Math.cos(p.az), s: Math.sin(p.az), f: vano(p.ancho, p.alto) })), enPuerta = (x, y, z) => { let d = 1e3; for (const { c, s: e, f } of huecos) if (x * c + z * e > 0) d = Math.min(d, f(z * c - x * e, y) - 0.17); return d; };
  // lo que queda dentro de otra pompa o detrás de la pared no se dibuja
  const bE = boveda(R, H, y0), bI = boveda(Ri, Hi, y0), enBola = (b, x, y, z) => Math.hypot(x - b[0], y - b[1], z - b[2]) - b[3], enHoja = (o, x, y, z) => { const X = x - o.c.x, Y = y - o.c.y, Z = z - o.c.z, a = X * o.n.x + Y * o.n.y + Z * o.n.z, l = Math.max(0, X * X + Y * Y + Z * Z - a * a); return (Math.sqrt(l / (o.q * o.q) + a * a / (o.k * o.k)) - 1) * Math.min(o.q, o.k); };
  function recoge() {
    gordas.forEach(({ g, yo }) => { const b = bolas[yo], ve = bolas.filter((o, j) => j !== yo && Math.hypot(o[0] - b[0], o[1] - b[1], o[2] - b[2]) < o[3] + b[3]), q = recorta(g, (x, y, z) => { let d = Math.min(y > 0 ? bE(x, y, z) : Math.hypot(x, z) - R, enPuerta(x, y, z) - 0.04 - b[3] * 0.03); for (const o of ve) d = Math.min(d, enBola(o, x, y, z)); return d; }, 0.04 + b[3] * 0.03); if (q) fuera.push(q); });
    hojas.forEach((h, j) => { const R0 = Math.max(h.q, h.k), ve = hojas.filter((o, i) => i !== j && o.c.distanceTo(h.c) < R0 + Math.max(o.q, o.k)), q = recorta(h.g, (x, y, z) => { let d = Math.min(-(y > 0 ? bI(x, y, z) : Math.hypot(x, z) - Ri), y - piso + 0.04, enPuerta(x, y, z) - 0.03 - h.q * 0.03); for (const o of ve) d = Math.min(d, enHoja(o, x, y, z)); return d; }, 0.03 + h.q * 0.03); if (q) panza[h.tono].push(q); });
  }
  // cada pared, de una pieza: la vuelta entera, con las puertas recortadas y sin los trozos que tapa entera una sola pompa. Sin costuras no hay rendijas
  function pared(r, h, t, cuerpos, dentro) {
    const f1 = ojo > 0 ? Math.asin(Math.min(0.95, ojo / r)) : 0, nb = Math.max(2, Math.round((y0 - fondo) / t)), na = Math.max(5, Math.round((Math.PI / 2 - f1) * (r + h) / 2 / t)), p = [], hondo = 0.05; for (let i = 0; i < nb; i++) p.push([r, fondo + (y0 - fondo) * i / nb]); for (let i = 0; i <= na; i++) { const f = Math.PI / 2 + (f1 - Math.PI / 2) * i / na; p.push([r * Math.sin(f), y0 + h * Math.cos(f)]); } if (!ojo) p[p.length - 1][0] = 0;
    // la de dentro acaba más abajo que la de fuera: en el ojo sube recta hasta el borde, o entre las dos se vería el cielo
    else if (dentro) { const de = p[p.length - 1][1], a = y0 + H * Math.sqrt(1 - (ojo / R) ** 2), m = Math.max(1, Math.round((a - de) / t)); for (let i = 1; i <= m; i++) p.push([ojo, de + (a - de) * i / m]); }
    const g = torno(p, Math.round(TAU * r / t), { pliegue: 3 }); if (dentro) alReves(g);
    const corte = (x, y, z) => enPuerta(x, y, z) - hondo; return sinTapados(huecos.length ? recorta(afina(g, 0.3, (x, y, z) => corte(x, y, z) + hondo), corte, hondo, 9) : g, cuerpos);
  }
  const deDentro = () => [...hojas, ...vid.filter((v) => v.dentro).map((v) => ({ c: v.dentro, n: v.n, q: v.r * 0.72, k: v.r * 0.26 }))].map((o) => { const q = Math.max(o.q, o.k) ** 2; return (x, y, z) => (y < -0.2 || (x - o.c.x) ** 2 + (y - o.c.y) ** 2 + (z - o.c.z) ** 2 > q ? 1 : enHoja(o, x, y, z)); }), deFuera = () => gordas.map(({ yo }) => (x, y, z) => enBola(bolas[yo], x, y, z));
  // moldes de pompa: las gordas, con más caras, y las menudas con menos, para que las esquinas se noten lo mismo en todas
  const moldes = new Map(), A0 = Math.acos(hunde * 0.72), pompa = (alfa, base, r) => { const p = Math.round(tope(base / Math.sqrt(r), 0.14, 0.46) * 50) / 50, k = `${alfa.toFixed(3)} ${p}`; if (!moldes.has(k)) moldes.set(k, gota(alfa, p)); return moldes.get(k); };
  for (let i = 0; i < pompas; i++) {
    const t = (i + 0.5) / pompas, co = 1 - t, si = Math.sqrt(1 - co * co), a = i * ORO + azar() * 0.12, x = R * si * Math.cos(a), z = R * si * Math.sin(a), y = y0 + H * co, r = s * (0.60 + 0.16 * azar()) * (0.80 + 0.28 * t), N = V(x / (R * R), (y - y0) / (H * H), z / (R * R)).normalize(); if (R * si < ojo + r * 0.5 || cerca(x, y, z, r * 0.72 + 0.2)) continue;
    const c = V(x, y, z).addScaledVector(N, -r * hunde); bolas.push([c.x, c.y, c.z, r]); sinf.push({ p: V(x, y, z), n: N, r, i }); if (ventana(i, y, Math.atan2(z, x), t)) vid.push({ p: c, s: V(x, y, z), n: N, r }); else gordas.push({ g: hacia(pompa(A0, paso, r), c, N, r), yo: bolas.length - 1 });
    if (conDentro) { const pi = V(x * Ri / R, y0 + Hi * co, z * Ri / R), v = vid.length && vid[vid.length - 1].n === N; if (v) vid[vid.length - 1].dentro = pi; else { const q = r * (0.80 + 0.10 * ((i * 7) % 5) / 4), g = mover(pompa(1.42, i % 9 === 4 ? pasoDentro * 0.5 : pasoDentro /* las de nácar brillan, y con pocas caras se les notan las esquinas */, q), { e: [q, r * (0.34 + 0.12 * ((i * 3) % 4) / 3), q] }); hojas.push({ g: hacia(g, pi.clone().addScaledVector(N, r * 0.05), N.clone().negate()), tono: i % 9 === 4 ? 3 : i % 3, c: pi.clone().addScaledVector(N, r * 0.05), n: N, q, k: r * (0.34 + 0.12 * ((i * 3) % 4) / 3) }); } }
  }
  // corona de pompas gordas en la línea de flotación. Llegan hasta debajo del agua: cortadas antes, por su boca se veía la pared con los trozos que ellas mismas tapan ya quitados
  const calado = (y, r) => { const c = (HONDO - y) / r; return c <= -0.96 ? 3.1416 : Math.round(Math.max(1.8, Math.acos(Math.min(0.2, c))) * 12) / 12; };
  const nb = Math.round(TAU * R / (s * 0.78)); for (let i = 0; i < nb; i++) { const a = (i + azar() * 0.4) / nb * TAU, r = Math.min(s * (0.46 + 0.22 * azar()), 1.5), q = R + r * 0.42 - Math.min(0.3, grosor * 0.5), x = Math.cos(a) * q, z = Math.sin(a) * q, y = -0.45 + azar() * 0.55; if (cerca(x, -0.2, z, r + 0.1)) continue; bolas.push([x, y, z, r]); gordas.push({ g: mover(pompa(calado(y, r), paso * 1.12, r), { x, y, z, e: r, ry: i * 2.4 }), yo: bolas.length - 1 }); }
  const nm = Math.round(TAU * R / 0.62); for (let i = 0; i < nm; i++) { const a = (i + azar() * 0.7) / nm * TAU, r = 0.30 + 0.26 * azar(), q = R + r * 0.15, x = Math.cos(a) * q, z = Math.sin(a) * q, y = -0.62 + azar() * 0.5; if (cerca(x, -0.2, z, r * 0.6) || bolas.some((b) => Math.hypot(b[0] - x, b[1] - y, b[2] - z) < b[3] - r * 0.35)) continue; bolas.push([x, y, z, r]); gordas.push({ g: mover(pompa(calado(y, r), paso * 1.2, r), { x, y, z, e: r, ry: i * 2.4 }), yo: bolas.length - 1 }); }
  // pompas menudas entre las grandes, también en la pared recta y junto a las puertas
  const nf = Math.round(pompas * menudas), recta = (y0 + 0.2) / (y0 + 0.2 + H * 0.9); for (let i = 0; i < nf; i++) { const t = (i + 0.5) / nf, a = i * ORO + 1.3, r = s * (0.19 + 0.17 * azar()), abajo = t < recta, co = abajo ? 0 : (t - recta) / (1 - recta), si = Math.sqrt(1 - co * co), x = R * si * Math.cos(a), z = R * si * Math.sin(a), y = abajo ? -0.2 + (y0 + 0.2) * ((i * 0.618) % 1) : y0 + H * co, N = V(x / (R * R), co ? (y - y0) / (H * H) : 0, z / (R * R)).normalize(), c = V(x, y, z).addScaledVector(N, -r * 0.35); if (R * si < ojo + r || cerca(x, y, z, r * 0.6 + 0.1) || bolas.some((b) => Math.hypot(b[0] - c.x, b[1] - c.y, b[2] - c.z) < b[3] - r * 0.1)) continue; bolas.push([c.x, c.y, c.z, r]); gordas.push({ g: hacia(pompa(1.32, paso * 1.1, r), c, N, r), yo: bolas.length - 1 }); }
  // una guirnalda alrededor de cada puerta, donde el marco sale de la pared
  for (const p of puertas) { const yA = Math.max(y0, altP), W = Math.asin(Math.min(0.99, (p.ancho / 2 + 0.17) / R)) + 0.05 / R, pon = (a, y) => { const r = Math.min(0.24 + 0.16 * azar(), s * 0.34), q = radioEn(R, H, y) - r * 0.28, N = V(Math.cos(a), y > y0 ? (y - y0) * R / (H * H) : 0, Math.sin(a)).normalize(), c = V(Math.cos(a) * q, y, Math.sin(a) * q); if (bolas.some((b) => Math.hypot(b[0] - c.x, b[1] - c.y, b[2] - c.z) < b[3] - r * 0.45)) return; bolas.push([c.x, c.y, c.z, r]); gordas.push({ g: hacia(pompa(1.5, paso, r), c, N, r), yo: bolas.length - 1 }); }; for (const l of [-1, 1]) for (let y = 0.05; y < yA - 0.1; y += 0.34) pon(p.az + l * (W + 0.05 * azar() / R), y + 0.08 * azar()); for (let a = -W; a <= W + 1e-3; a += 0.40 / R) pon(p.az + a, yA + 0.04 + 0.08 * azar()); }
  // y por dentro, el zócalo: pompas del mismo tono que la pared
  if (conDentro) { const nz = Math.round(TAU * Ri / (s * 0.62)); for (let i = 0; i < nz; i++) { const a = (i + azar() * 0.5) / nz * TAU, r = s * (0.36 + 0.20 * azar()), q = Ri + r * 0.38, x = Math.cos(a) * q, z = Math.sin(a) * q; if (cerca(x, 0.2, z, r + 0.12)) continue; const y = -0.12 + 0.1 * azar(), k = r * (0.8 + 0.25 * azar()); hojas.push({ g: mover(pompa(1.75, pasoZocalo, r), { x, y, z, e: [r, k, r], ry: i * 2.4 }), tono: i % 3, c: V(x, y, z), n: V(0, 1, 0), q: r, k, bajo: true }); } }
  recoge(); fuera.push(pared(R, H, tramo * 1.35, deFuera(), false)); if (conDentro) int.push(pared(Ri, Hi, tramo, deDentro(), true));
  const rac = racimo(bolas, 0.12, Math.max(1.4, s)); const vidrios = vid.map((v) => ({ ...v, geo: hacia(casquete(v.r * 1.0, Math.acos(hunde * 0.72), 26, 5), v.p, v.n), marco: hacia(aro(v.r * 0.885, 0.085, 28, 5), v.p.clone().addScaledVector(v.n, v.r * 0.47), v.n), ojo: v.dentro ? hacia(mover(casquete(1, 1.35, 32, 8), { e: [v.r * 0.72, v.r * 0.26, v.r * 0.72] }), v.dentro.clone(), v.n.clone().negate()) : null, aro: v.dentro ? hacia(aro(v.r * 0.72, 0.045 + v.r * 0.02, 28, 5), v.dentro.clone().addScaledVector(v.n, -0.06), v.n) : null }));
  // los bultos de dentro que se echan encima de quien anda pegado a la pared: con ellos se choca, o la cámara acabaría metida en una pompa
  const bultos = [...hojas.filter((h) => !h.bajo), ...vid.filter((v) => v.dentro).map((v) => ({ c: v.dentro, n: v.n, q: v.r * 0.72, k: v.r * 0.26 }))].map((h) => hacia(mover(BULTO, { e: [h.q, h.k, h.q] }), h.c, h.n)).filter((g) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.4 && p.getY(i) < cabeza && Math.hypot(p.getX(i), p.getZ(i)) < Ri - 0.17) return true; return false; });
  // y a qué radio se topa con lo primero que asoma por dentro, pompa o pared, quien sale del eje con rumbo `a` a la altura `y`
  const salientes = [...hojas, ...vid.filter((v) => v.dentro).map((v) => ({ c: v.dentro, n: v.n, q: v.r * 0.72, k: v.r * 0.26 }))], saliente = (a, y) => { const dx = Math.cos(a), dz = Math.sin(a); let r = radioEn(Ri, Hi, y); for (const { c, n, q, k } of salientes) { const an = -c.x * n.x + (y - c.y) * n.y - c.z * n.z, dn = dx * n.x + dz * n.z, ad = -c.x * dx - c.z * dz, aa = c.x * c.x + (y - c.y) ** 2 + c.z * c.z, A = (1 - dn * dn) / (q * q) + dn * dn / (k * k), B = (ad - an * dn) / (q * q) + an * dn / (k * k), D = B * B - A * ((aa - an * an) / (q * q) + an * an / (k * k) - 1); if (D > 0) { const t = (-B - Math.sqrt(D)) / A; if (t > 0 && t < r) r = t; } } return r; };
  return { hojas: hojas.map(({ c, n, q, k }) => ({ c, n, q, k })), bultos, saliente, fuera: unir(fuera), dentro: conDentro ? unir(int) : null, panza: panza.map((l) => (l.length ? unir(l) : null)), vidrios, pompas: sinf, R, H, Hi, y0, alto, grosor, Ri, superficie: (x, y, z) => Math.min(bE(x, y, z), rac(x, y, z)) };
}

/** Portal de espuma: túnel corto con arco de medio punto y el borde lleno de pompas. Mira hacia +X local; se coloca con el azimut de la puerta. `adentro(y, z)`: hasta qué X llega por dentro, para que alcance una pared que se inclina. */
export function portal({ ancho, alto, largo = 1.6, grueso = 0.32, paso = 0.2, azar, pompas = 22, suelo = HONDO, adentro = () => -largo / 2 }) {
  const f = vano(ancho, alto), b = [], r = ancho / 2, h = alto - r; for (let i = 0; i < pompas; i++) { const t = i / (pompas - 1), L = 2 * h + Math.PI * r, s = t * L, q = grueso * (0.75 + 0.7 * azar()); let w, y; if (s < h) { w = -r - grueso * 0.5; y = s; } else if (s > h + Math.PI * r) { w = r + grueso * 0.5; y = L - s; } else { const a = Math.PI - (s - h) / r; w = Math.cos(a) * (r + grueso * 0.5); y = h + Math.sin(a) * (r + grueso * 0.5); } b.push([largo / 2 - 0.1 + azar() * 0.1, y, w, q]); }
  const rac = racimo(b, 0.14, 0.9), sdf = (x, y, z) => { const d = f(z, y), tun = sM(d - grueso, Math.max(x - largo / 2, Math.min(-largo / 2, adentro(y, z)) - x), 0.36); return Math.max(sM(sm(tun, rac(x, y, z), 0.16), -d, 0.26), suelo - y); };
  return moldear(sdf, [Math.min(-largo / 2, adentro(alto + grueso, 0)) - paso * 2, suelo - paso, -r - grueso * 3.2], [largo / 2 + grueso * 3 + paso, alto + grueso * 3.2, r + grueso * 3.2], paso);
}
/** Choques de un portal, en su mismo sistema. */
export const choquePortal = ({ ancho, alto, largo = 1.6, grueso = 0.32 }) => unir([-1, 1].map((s) => [caja(largo + 0.3, alto, grueso * 1.3), { x: 0, y: alto / 2, z: s * (ancho / 2 + grueso * 0.62) }]));

/** Muro curvo de choque, con huecos [{ az, ancho }]. */
export function muro(r, alto, huecos = [], { grueso = 0.4, y = -0.4, n = 48 } = {}) {
  const cortes = huecos.map((h) => { const a = ((h.az % TAU) + TAU) % TAU, d = Math.asin(tope(h.ancho / 2 / r, 0, 0.99)); return [a - d, a + d]; }).sort((p, q) => p[0] - q[0]), perfil = [[r, y], [r + grueso, y], [r + grueso, y + alto], [r, y + alto], [r, y]]; if (!cortes.length) return torno(perfil, n);
  return unir(cortes.map((c, i) => { const a = c[1], b = i + 1 < cortes.length ? cortes[i + 1][0] : cortes[0][0] + TAU; return b - a < 0.02 ? null : torno(perfil, Math.max(2, Math.round(n * (b - a) / TAU)), { desde: a, hasta: b, tapas: false }); }));
}

/** Cabo tenso por encima de una cúpula, del borde del ojo hasta el agua, apoyado en las pompas. */
export function caboCupula(cu, { az, giro = 0, desde = 0.12, hasta = -0.9, r = 0.07, n = 30, lados = 6 }) {
  const pts = [], rad = [], k18 = (n / 18) ** 2; for (let i = 0; i <= n; i++) { const t = i / n, fi = desde + (Math.PI / 2 - desde) * Math.min(1, t * 1.12), a = az + giro * t; let y, k; if (t * 1.12 <= 1) { y = cu.y0 + cu.H * Math.cos(fi); k = cu.R * Math.sin(fi); } else { y = cu.y0 + (hasta - cu.y0) * (t * 1.12 - 1) / 0.12; k = cu.R; } const d = V(Math.cos(a) * k, Math.max(y - cu.y0, 0) + 0.0001, Math.sin(a) * k).normalize(), b = V(0, Math.min(y, cu.y0), 0); let q = cu.R + 2.4; for (let j = 0; j < 14; j++) q -= Math.min(0.6, cu.superficie(b.x + d.x * q, b.y + d.y * q, b.z + d.z * q) * 0.9); rad.push(q); pts.push([b, d]); }
  for (let v = 0; v < 26 * k18; v++) for (let i = 1; i < n; i++) rad[i] = Math.max(rad[i], (rad[i - 1] + rad[i + 1]) / 2 - 0.004 / k18); return tubo(pts.map(([b, d], i) => b.clone().addScaledVector(d, rad[i] + r * 0.6)), r, lados, { tapas: false });
}

/** Hilera de pompas a lo largo de un camino: bordillos y flotadores. */
export function hilera(pts, r, azar, { salta = 1.35, achata = 0.85, paso = 0.5, alfa = 1.75 } = {}) {
  const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1])); const sal = [], pompa = gota(alfa, paso); let s = r * 0.5, k = 1; while (s < L[L.length - 1]) { while (L[k] < s) k++; const t = (s - L[k - 1]) / (L[k] - L[k - 1] || 1), p = pts[k - 1].clone().lerp(pts[k], t), q = r * (0.72 + 0.56 * azar()); sal.push([pompa, { x: p.x + (azar() - 0.5) * r * 0.3, y: p.y, z: p.z + (azar() - 0.5) * r * 0.3, ry: azar() * 6, e: [q, q * achata, q] }]); s += q * salta; } return unir(sal);
}

/** Color de la espuma: blanca, algo tostada donde la toca el agua, con verdín en la línea de flotación. */
export const colorEspuma = (base = '#d9e6ea', { agua = -0.8, verdin = 1, tinte = '#b9a7dc', y1 = 12 } = {}) => {
  const c = new THREE.Color(base), v = new THREE.Color('#6f8f6a'), o = new THREE.Color('#c9b98f'), l = new THREE.Color(tinte), s = new THREE.Color(); return (x, y, z) => { const n = Math.sin(x * 1.7 + Math.sin(z * 1.3) * 1.4) * 0.5 + Math.sin(z * 2.3 + y * 1.9 + Math.sin(x * 0.9)) * 0.5, h = y - agua; s.copy(c).lerp(l, 0.10 + 0.07 * n + 0.06 * tope(y / y1)); if (h < 1.5) { s.lerp(o, 0.42 * suave(1.1, 0.25, h + n * 0.22)); s.lerp(v, verdin * 0.72 * suave(0.55, 0.0, h + n * 0.16)); } return `#${s.getHexString()}`; };
};

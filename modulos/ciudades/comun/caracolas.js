// Conchas y caracolas: una espiral que crece, con la boca abierta. Sin materiales.
import { V, TAU, rejilla, unir, mover, tubo, suave, casquete, bola } from './formas.js';

/** Pone las normales (y los triángulos) mirando hacia fuera de unos centros, o hacia dentro con `dentro`. */
export function orientar(g, centro, dentro = false) {
  const p = g.attributes.position, n = g.attributes.normal, I = g.index.array, c = V(), q = V(), r = V(), m = V(), a = V(), sg = dentro ? -1 : 1;
  for (let i = 0; i < p.count; i++) { centro(i, c); const d = (p.getX(i) - c.x) * n.getX(i) + (p.getY(i) - c.y) * n.getY(i) + (p.getZ(i) - c.z) * n.getZ(i); if (d * sg < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); }
  for (let k = 0; k < I.length; k += 3) { a.fromBufferAttribute(p, I[k]); q.fromBufferAttribute(p, I[k + 1]).sub(a); r.fromBufferAttribute(p, I[k + 2]).sub(a); q.cross(r); m.set(0, 0, 0); for (let j = 0; j < 3; j++) m.add(c.fromBufferAttribute(n, I[k + j])); if (q.dot(m) < 0) { const t = I[k + 1]; I[k + 1] = I[k + 2]; I[k + 2] = t; } }
  return g;
}
const media = (g) => { const p = g.attributes.position, c = V(), q = V(); for (let i = 0; i < p.count; i++) c.add(q.fromBufferAttribute(p, i)); c.divideScalar(p.count); return (i, s) => s.copy(c); };

/** Caracola de tubo enrollado. `alto` 0 da un nautilo; alto, una torre. `canal` estira la boca hacia abajo. Queda con el pico arriba y la boca hacia +Z. */
export function caracola({ vueltas = 4, crece = 1.9, radio = 0.55, alto = 1.6, tubo: a = 0.55, largo = 0.72, labio = 0.35, canal = 0, costillas = 0, relieve = 0.06, puas = 0, porVuelta = 13, lados = 10, inclina = 0.5, de = 0 } = {}) {
  const k = Math.log(crece) / TAU, fin = vueltas * TAU, nu = Math.round(porVuelta * vueltas * 0.76), paso = (v) => v ** 0.72, ci = Math.cos(inclina), si = Math.sin(inclina), M = lados;
  const punto = (th, f, q) => { const e = Math.exp(k * (th - fin)), c = Math.cos(f), s = Math.sin(f), x = c * a * q, y = s * largo * q * (s < 0 ? 1 + canal * -s : 1), xi = x * ci - y * si, yi = x * si + y * ci, R = Math.max(0, radio + xi) * e, A = th - fin + Math.PI * 0.5; return V(Math.cos(A) * R, (yi - alto) * e, Math.sin(A) * R); };
  const eje = (th, c) => { const e = Math.exp(k * (th - fin)), A = th - fin + Math.PI * 0.5; return c.set(Math.cos(A) * radio * e, -alto * e, Math.sin(A) * radio * e); }, th0 = de * fin;
  const giro = (j) => th0 + (fin - th0) * paso(j / nu), talla = (th, f) => { const boca = suave(0.955, 1, (th - th0) / (fin - th0)), co = costillas ? Math.cos(th * costillas) : 0; return 1 + relieve * co + (puas ? puas * Math.max(0, co) ** 5 * Math.max(0, Math.cos(f - 0.7)) ** 6 : 0) + labio * boca * Math.max(0.15, Math.cos(f + 0.5)); };
  const g = orientar(rejilla(M, nu, (u, v) => { const th = giro(v * nu), f = u * TAU; return punto(th, f, talla(th, f)); }, { cierraU: true }), (i, c) => eje(giro(Math.floor(i / M)), c));   // las primeras vueltas, que son diminutas, van con menos anillos
  // por dentro, los mismos anillos que por fuera, un poco más estrechos, desde el canto de la boca hasta un tercio de vuelta: con otros, las dos caras se cruzaban y la boca quedaba con rendijas
  let m = 4; while (m < nu - 1 && fin - giro(nu - m) < 2.1) m++;
  const den = orientar(rejilla(M, m, (u, v) => { const j = Math.round(v * m), th = giro(nu - j), f = u * TAU; return punto(th, f, talla(th, f) * (j ? 0.965 - 0.18 * j / m : 1) * (j === m ? 0.03 : 1)); }, { cierraU: true }), (i, c) => eje(giro(nu - Math.floor(i / M)), c), true);
  g.computeBoundingBox(); const y0 = g.boundingBox.min.y; return { fuera: mover(g, { y: -y0 }), dentro: mover(den, { y: -y0 }), alto: g.boundingBox.max.y - y0, ancho: Math.max(g.boundingBox.max.x - g.boundingBox.min.x, g.boundingBox.max.z - g.boundingBox.min.z) };
}

/** Vieira: abanico con costillas. Tumbada, con la charnela en −Z. */
export const vieira = (r = 1, { costillas = 9, hondo = 0.34, n = 27, m = 6 } = {}) => { const f = (s) => (u, v) => { const a = (u - 0.5) * 2.5, q = v * r * (1 + 0.02 * Math.cos(a * costillas * 2.5)), on = Math.cos((u - 0.5) * costillas * TAU) * 0.022 * r * v; return V(Math.sin(a) * q, s * hondo * r * Math.sin(Math.min(1, v * 1.02) * Math.PI) ** 0.7 * (1 - 0.45 * v) + on + (s < 0 ? -0.012 * r : 0), -r * 0.5 + Math.cos(a) * q); }; const p = f(1), borde = [...Array.from({ length: m }, (_, i) => p(0, i / m)), ...Array.from({ length: n + 1 }, (_, i) => p(i / n, 1)), ...Array.from({ length: m }, (_, i) => p(1, 1 - (i + 1) / m))], k = borde.length - 1, c = V(0, 0, 0.1 * r); return unir(rejilla(n, m, p, { alReves: true }), rejilla(n, m, (u, v) => { const q = p(u, v); q.y -= 0.025 * r; return q; }, { alReves: false }), orientar(rejilla(k, 1, (u, v) => { const q = borde[Math.round(u * k)].clone(); q.y -= 0.025 * r * v; return q; }), (i, q) => q.copy(c))); };
const sale = (g) => orientar(g, media(g));
/** Porcelana: un huevo con una ranura dentada. Tumbada, con la ranura abajo. */
export const porcelana = (r = 1) => sale(rejilla(14, 9, (u, v) => { const f = v * Math.PI, a = u * TAU, x = Math.sin(f) * Math.cos(a), y = Math.sin(f) * Math.sin(a), z = Math.cos(f), ran = Math.exp(-((x * 5) ** 2)) * Math.max(0, -y); return V(x * r * 0.62, (y * 0.5 + ran * 0.22) * r + r * 0.42, z * r * (0.95 + 0.06 * Math.cos(f))); }, { cierraU: true }));
/** Erizo: bola con meridianos en relieve. */
export const erizo = (r = 1, gajos = 10) => sale(rejilla(gajos * 2, 7, (u, v) => { const f = v * Math.PI, a = u * TAU, q = r * (1 + 0.06 * Math.cos(a * gajos)) * Math.sin(f); return V(Math.cos(a) * q, r * 0.72 * (1 + Math.cos(f)) * 0.98, Math.sin(a) * q); }, { cierraU: true }));

/** Las especies de la casa. Cada una sabe su forma y sus dos colores. */
export const ESPECIES = {
  nautilo: { f: (o) => { const g = caracola({ vueltas: 2.7, crece: 3.0, radio: 0.60, alto: 0, tubo: 0.60, largo: 0.44, labio: 0.10, inclina: 0, porVuelta: 16, ...o }), en = { rx: Math.PI / 2 }, f = mover(g.fuera, en), d = mover(g.dentro, en); f.computeBoundingBox(); const b = f.boundingBox, m = { x: -(b.min.x + b.max.x) / 2, y: -b.min.y, z: -(b.min.z + b.max.z) / 2 }; return { fuera: mover(f, m), dentro: mover(d, m), alto: b.max.y - b.min.y, ancho: b.max.x - b.min.x }; }, color: ['#efe2d6', '#b7674f'] },
  bocina: { f: (o) => caracola({ vueltas: 4.6, crece: 2.05, radio: 0.40, alto: 1.35, tubo: 0.50, largo: 0.62, labio: 0.75, canal: 1.1, costillas: 5, relieve: 0.04, puas: 0.30, inclina: 0.35, porVuelta: 15, lados: 12, ...o }), color: ['#ead9c9', '#d58f86'] },
  torre: { f: (o) => caracola({ vueltas: 7, crece: 1.36, radio: 0.27, alto: 2.9, tubo: 0.33, largo: 0.40, labio: 0.1, porVuelta: 10, lados: 8, ...o }), color: ['#d9cdea', '#8a6fb0'] },
  peonza: { f: (o) => caracola({ vueltas: 4.5, crece: 1.55, radio: 0.56, alto: 1.15, tubo: 0.46, largo: 0.42, labio: 0.10, costillas: 9, relieve: 0.05, inclina: 0.25, ...o }), color: ['#dfe7e3', '#5f9c98'] },
  luna: { f: (o) => caracola({ vueltas: 3.6, crece: 2.25, radio: 0.44, alto: 0.80, tubo: 0.62, largo: 0.64, labio: 0.16, inclina: 0.3, porVuelta: 14, ...o }), color: ['#f3eaf4', '#c7a3dc'] },
};
/** Color de una especie: bandas que siguen la altura, algo desvaídas. */
export const pintaConcha = ([a, b], C, bandas = 7, y1 = 1, semi = 0) => { const p = new C(a), q = new C(b), s = new C(); return (x, y, z) => { const t = 0.5 + 0.5 * Math.sin(y / y1 * bandas * 2.6 + Math.atan2(z, x) * 1 + semi); s.copy(p).lerp(q, t * t * 0.75 + 0.12 * Math.sin(x * 9 / y1 + semi) * Math.sin(z * 7 / y1)); return `#${s.getHexString()}`; }; };

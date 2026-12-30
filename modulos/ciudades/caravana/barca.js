// La barca: un trineo de arena hecho como los barcos de verdad, con tablas que se montan unas sobre otras, quilla, cuadernas, cubierta y dos patines de madera curvada.
// La proa mira a −X. La cubierta queda a 0,66 m y se sube por una plancha, por el portalón de la banda de +Z.
import * as THREE from 'three';
import { V, tubo, aro, caja, torno, bola, curva, colgada, mezcla, tope, rejilla, unir, mover, prisma, barrido, hacia } from '../comun/formas.js';
import { pano } from './lonas.js';

const LARGO = 5.8, PISO = 0.66, NT = 28, tA = 0.5 + 0.09 / LARGO, tB = 0.5 + 1.01 / LARGO, PI = Math.PI;
/** Por dónde va el casco en cada punto de la eslora (t: 0 en la proa, 1 en la popa): media manga, quilla y borda. */
const sec = (t) => { const s = Math.abs(t - 0.45) * 1.9; return { b: 1.02 * Math.sqrt(Math.max(0, Math.sin(PI * t))), q: 0.30 + 0.62 * s ** 2.4, c: 0.88 + 0.62 * s ** 2.2 }; };
/** El casco no acaba a plomo: la proa se lanza hacia delante, y la popa un poco hacia atrás. */
const X = (t, y) => (t - 0.5) * LARGO - 0.34 * tope(1 - t / 0.24) ** 2 * Math.max(0, (y - 0.70) / 0.62) ** 1.3 + 0.16 * tope((t - 0.80) / 0.20) ** 2 * Math.max(0, (y - 0.95) / 0.62) ** 1.3;

/** Una viga de sección rectangular por una curva dibujada en un plano XY: `gz` de ancho y `gn` de canto (números o funciones de 0 a 1), y `saca` metros hacia el lado de la normal. */
export function viga(pts, gz, gn, saca = 0) {
  const n = pts.length - 1, fz = typeof gz === 'function' ? gz : () => gz, fn = typeof gn === 'function' ? gn : () => gn, E = [[0.5, 0.5], [0.5, -0.5], [-0.5, -0.5], [-0.5, 0.5]], g = [];
  const e = (i, a, b) => { const p = pts[Math.max(0, i - 1)], q = pts[Math.min(n, i + 1)], l = Math.hypot(q.x - p.x, q.y - p.y) || 1, t = i / n, d = fn(t) * a + saca; return V(pts[i].x - (q.y - p.y) / l * d, pts[i].y + (q.x - p.x) / l * d, pts[i].z + fz(t) * b); };
  for (let k = 0; k < 4; k++) { const [a0, b0] = E[k], [a1, b1] = E[(k + 1) % 4]; g.push(rejilla(n, 1, (u, v) => e(Math.round(u * n), v ? a1 : a0, v ? b1 : b0))); }
  for (const i of [0, n]) g.push(rejilla(1, 1, (u, v) => e(i, v - 0.5, u - 0.5), { alReves: i === n })); return unir(...g);
}
/** Una voluta: sigue desde `p` con rumbo `r` (radianes) y se va cerrando, siempre hacia la izquierda. */
const voluta = (p, r, R0, pasos = 25, giro = 0.36) => { const s = [p.clone()], q = p.clone(); for (let i = 0; i < pasos; i++) { const R = R0 * 0.885 ** i + 0.012; r += giro / 2; q.x += Math.cos(r) * giro * R; q.y += Math.sin(r) * giro * R; r += giro / 2; s.push(q.clone()); } return s; };

export function barca({ S, M, casa, pon, lona, faldon, vara }) {
  const cortes = new Map(), mudo = { choca: false, fino: 9 }, liso = { choca: false, fino: 0.6 }, madera = (color, o = {}) => ({ tipo: 'madera', color, rugosidad: 0.6, veta: 'x', ...o }), roble = madera('#8f5c3d', { rugosidad: 0.56 });
  const corte = (t) => { let P = cortes.get(t); if (P) return P; const { b, q, c } = sec(t); P = []; for (let i = 0; i <= 48; i++) { const a = (1 - i / 48) * PI / 2; P.push([Math.sin(a) * b, c - (c - q) * Math.max(0, Math.cos(a)) ** 0.62, 0]); if (i) P[i][2] = P[i - 1][2] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); } cortes.set(t, P); return P; };
  const zy = (t, w) => { const P = corte(t), L = P[48][2] * tope(w); let i = 1; while (i < 48 && P[i][2] < L) i++; const a = P[i - 1], b = P[i], k = b[2] > a[2] ? (L - a[2]) / (b[2] - a[2]) : 0; return [mezcla(a[0], b[0], k), mezcla(a[1], b[1], k)]; };
  /** Un punto del casco: w va de la borda (0) a la quilla (1), medido sobre la tabla; `f`, los metros hacia fuera; `l`, la banda. */
  const punto = (t, w, f, l) => { const [z, y] = zy(t, w), p = zy(t, w - 0.03), q = zy(t, w + 0.03), dz = q[0] - p[0], dy = q[1] - p[1], n = Math.hypot(dz, dy) || 1, Y = y + f * dz / n; return V(X(t, Y), Y, l * Math.max(0.004, z - f * dy / n)); };
  const aAltura = (t, y) => { const P = corte(t); if (y <= P[48][1]) return 1; if (y >= P[0][1]) return 0; let i = 1; while (P[i][1] > y) i++; const a = P[i - 1], b = P[i]; return mezcla(a[2], b[2], (a[1] - y) / (a[1] - b[1])) / P[48][2]; }, mitad = (t, y) => punto(t, aAltura(t, y), -0.034, 1).z;
  /** Los trozos de la eslora: entera, o partida donde está el portalón. Más juntos en las puntas, que es donde se cierra. */
  const trozos = (l, alto) => (l > 0 && alto ? [[(u) => tA * (1 - Math.cos(u * PI / 2)), NT / 2], [(u) => tB + (1 - tB) * Math.sin(u * PI / 2), NT / 2]] : [[(u) => 0.5 - 0.5 * Math.cos(u * PI), NT]]);

  // el forro: siete tracas por banda, cada una con el canto de abajo montado sobre la siguiente
  const W = [0, 0.10, 0.20, 0.33, 0.47, 0.62, 0.80, 1], tono = ['#2b7a7e', '#38a0a2', '#cf935f', '#bb7f50', '#d49b68', '#b87b4c', '#c78a58'];
  for (const l of [-1, 1]) for (let s = 0; s < 7; s++) for (const [T, n] of trozos(l, s < 2)) pon(unir(rejilla(n, 2, (u, v) => punto(T(u), mezcla(W[s], W[s + 1], v), mezcla(0.003, 0.020, v), l), { alReves: l > 0 }), s < 6 ? rejilla(n, 1, (u, v) => punto(T(u), W[s + 1], mezcla(0.020, 0.002, v), l), { alReves: l > 0 }) : null), madera(tono[s]), null, liso);
  // por dentro: el entablado y las cuadernas, de la borda a la cubierta
  const dentro = (T, n, l, w0, m = 3) => rejilla(n, m, (u, v) => { const t = T(u); return punto(t, mezcla(w0, Math.max(w0, aAltura(t, PISO - 0.03)), v), -0.030, l); }, { alReves: l < 0 });
  pon(dentro(trozos(-1)[0][0], NT, -1, 0), madera('#b58a5f'), null, liso); for (const [T, n] of trozos(1, true)) pon(dentro(T, n, 1, 0), madera('#b58a5f'), null, liso);
  for (const l of [-1, 1]) for (let k = 0; k < 11; k++) { const t = 0.135 + k * 0.072; if (l > 0 && t > tA - 0.02 && t < tB + 0.02) continue; const w1 = aAltura(t, PISO - 0.01); pon(tubo([0.01, 0.33, 0.66, 1].map((v) => punto(t, w1 * v, -0.040, l)), 0.021, 5), M.vara, null, mudo); }
  // la regala, por encima de todo, y el portalón con sus dos postes y su umbral
  for (const l of [-1, 1]) for (const [T, n] of trozos(l, true)) pon(barrido([[-0.052, -0.016], [0.052, -0.016], [0.052, 0.012], [0.040, 0.020], [-0.040, 0.020], [-0.052, 0.012]], Array.from({ length: n + 1 }, (_, i) => punto(T(i / n), 0, -0.010, l).add(V(0, 0.014, 0)))), madera('#c39a68', { rugosidad: 0.5 }), null, { choca: false, fino: 0.8 });
  for (const [t, l] of [[tA, 1], [tB, -1]]) { const p = punto(t, 0, -0.010, 1); pon(caja(0.055, 0.40, 0.115, 0.012, true), M.vara, { x: p.x + l * 0.022, y: 0.60, z: p.z - 0.004 }, mudo); pon(bola(0.036, 0.030, 0.036, 9, 6), M.laton, { x: p.x + l * 0.022, y: 1.018, z: p.z - 0.004 }, mudo); } pon(caja(0.94, 0.030, 0.12, 0.008), M.vara, { x: 0.55, y: 0.640, z: 0.955 }, mudo);

  // quilla, roda y codaste, con una voluta en cada punta
  const sube = (t, s) => Array.from({ length: 9 }, (_, i) => { const { q, c } = sec(t), y = mezcla(q - 0.075, c, i / 8); return V(X(t, y) + s * 0.022, y, 0); }), roda = sube(0, -1), cod = sube(1, 1), rumbo = (p) => { const a = p[7], b = p[8]; return Math.atan2(b.y - a.y, b.x - a.x); };
  const proa = [...roda, ...voluta(roda[8], rumbo(roda), 0.235).slice(1)], popa = [...cod, ...voluta(cod[8], rumbo(cod), 0.165).slice(1)], fina = (t) => mezcla(0.085, 0.034, tope((t - 0.25) / 0.75)); pon(viga(Array.from({ length: 25 }, (_, i) => { const t = i / 24; return V((t - 0.5) * LARGO, sec(t).q - 0.034, 0); }), 0.062, 0.070), roble, null, liso); for (const p of [proa, popa]) { pon(viga(p, (t) => mezcla(0.078, 0.058, t), fina), roble, null, { choca: false, fino: 0.8 }); const f = p[p.length - 1]; pon(mover(torno([[0, -0.036], [0.034, -0.034], [0.040, -0.028], [0.040, 0.028], [0.034, 0.034], [0, 0.036]], 12), { rx: PI / 2 }), M.laton, { x: f.x, y: f.y }, mudo); }

  // la cubierta: nueve tablas cortadas por la forma del casco
  const ts = Array.from({ length: 43 }, (_, i) => 0.032 + i * 0.02), zs = ts.map((t) => (sec(t).q > PISO - 0.03 ? 0 : mitad(t, PISO - 0.016))), AN = 1.944 / 9, recto = (c) => c.filter((p, i) => { const a = c[(i + c.length - 1) % c.length], b = c[(i + 1) % c.length]; return Math.abs((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) > 1e-6; });
  for (let k = 0; k < 9; k++) { const z0 = -0.972 + k * AN + 0.0025, z1 = z0 + AN - 0.005, m = z0 * z1 < 0 ? 0 : Math.min(Math.abs(z0), Math.abs(z1)), s = ts.map((t, i) => [(t - 0.5) * LARGO, zs[i]]).filter(([, z]) => z > m + 0.014); if (s.length < 3) continue; pon(prisma(recto([...s.map(([x, z]) => [x, Math.max(z0, -z)]), ...s.slice().reverse().map(([x, z]) => [x, Math.min(z1, z)])]), 0.034, { y: PISO - 0.034, bisel: 0.005, fondo: false }), madera(['#b08458', '#a5794e', '#b98f63'][(k * 2) % 3], { rugosidad: 0.7 }), null, { choca: false, fino: 0.8 }); }
  // las dos puntas van cubiertas: un tambucho en la proa y otro en la popa, cerrados con su mamparo
  const paredes = []; for (const [t0, t1, l] of [[0, 0.10, 1], [1, 0.885, -1]]) { pon(rejilla(8, 2, (u, v) => { const t = mezcla(t0, t1, u), { b, c } = sec(t); return V(X(t, c), c - 0.040, (v - 0.5) * 2 * Math.max(0.004, b - 0.030)); }, { alReves: l > 0 }), madera('#ab7f54', { veta: 'z' }), null, liso); const c = sec(t1).c - 0.045, m = rejilla(6, 4, (u, v) => { const y = mezcla(PISO - 0.02, c, v); return V(X(t1, y), y, (u - 0.5) * 2 * mitad(t1, y)); }, { alReves: l > 0 }); paredes.push(m); pon(m, madera('#8f5f3d', { veta: 'y' }), null, liso); pon(caja(0.055, 0.060, 2 * mitad(t1, c) + 0.01, 0.010), M.vara, { x: X(t1, c) + l * 0.012, y: c - 0.004 }, mudo); pon(mover(aro(0.045, 0.009, 14, 5), { rz: PI / 2 }), M.hierro, { x: X(t1, 0.86) + l * 0.014, y: 0.84 }, mudo); }

  // los patines: suben por delante, se curvan hacia atrás y van atados a la roda; debajo, su llanta de hierro
  const riel = curva([[-3.12, 0.98], [-3.34, 0.86], [-3.42, 0.62], [-3.28, 0.34], [-2.90, 0.14], [-2.30, 0.062], [-1.2, 0.045], [0.4, 0.045], [1.8, 0.052], [2.6, 0.085], [3.02, 0.18], [3.25, 0.36]].map(([x, y]) => V(x, y, 0)), 46), choca = [];
  for (const l of [-1, 1]) { const p = riel.map((q) => V(q.x, q.y, l * 0.78)); pon(viga(p, 0.072, (t) => mezcla(0.060, 0.086, tope(t * 5))), madera('#ad7549'), null, { choca: false, fino: 0.8 }); pon(viga(p.slice(3), 0.080, 0.013, -0.048), M.hierro, null, { choca: false, fino: 0.8 }); choca.push(tubo(p.filter((_, i) => i % 3 === 0), 0.045, 5));
    for (const x of [-1.9, -0.4, 1.2, 2.1]) { const a = V(x, 0.075, l * 0.78), b = punto(0.5 + x / LARGO, 0.50, -0.012, l), d = b.clone().sub(a).normalize(); pon(tubo([a, b], 0.031, 6), M.vara, null, mudo); for (let k = 0; k < 3; k++) pon(hacia(aro(0.040, 0.010, 9, 4), a.clone().addScaledVector(d, 0.040 + k * 0.019), d), M.soga, null, mudo); } }
  for (const x of [-1.9, -0.4, 1.2, 2.1]) pon(tubo([V(x, 0.115, -0.80), V(x, 0.115, 0.80)], 0.024, 5), M.vara, null, mudo); pon(tubo([V(-3.13, 0.965, -0.86), V(-3.13, 0.965, 0.86)], 0.028, 6), M.vara, null, mudo); for (const z of [-0.80, -0.76, -0.035, 0, 0.035, 0.76, 0.80]) pon(mover(aro(Math.abs(z) < 0.1 ? 0.050 : 0.042, 0.010, 10, 4), { rx: PI / 2 }), M.soga, { x: Math.abs(z) < 0.1 ? -3.10 : -3.13, y: 0.965, z }, mudo);

  // mástil, entena y vela latina, atada con matafiones
  vara([V(-0.55, 0.3, 0), V(-0.62, 3.2, 0), V(-0.75, 5.9, 0)], 0.062, M.vara, { lados: 9 }); pon(torno([[0.066, 0], [0.135, 0], [0.128, 0.040], [0.080, 0.062], [0.066, 0.064]], 14), M.oscura, { x: -0.565, y: PISO }, mudo); pon(bola(0.075, 0.055, 0.075, 10, 6), M.laton, { x: -0.752, y: 5.93 }, mudo);
  const ea = V(-2.9, 2.15, 0.10), em = V(-0.7, 3.9, 0.10), eb = V(1.65, 5.75, 0.10), va = V(-2.86, 2.12, 0.14), vb = V(1.62, 5.68, 0.14), vc = V(2.45, 1.75, 0.70), de = eb.clone().sub(ea).normalize(); pon(tubo([ea, em, eb], (t) => 0.040 - 0.012 * Math.abs(t - 0.5) * 2, 6), M.clara, null, { choca: false }); for (let k = -2; k <= 2; k++) pon(hacia(aro(0.062, 0.011, 11, 4), em.clone().addScaledVector(de, k * 0.024).add(V(0, 0, -0.03)), de), M.soga, null, mudo);
  lona(pano((u, v) => { const p = va.clone().lerp(vb, u), q = va.clone().lerp(vc, u); return p.lerp(q, v).add(V(0.06, 0, 0.62 * Math.sin(PI * u) * Math.sin(PI * v))); }, 14, 9, { uv: (u, v, x, y) => [x * 0.9, y] }), { colores: ['#2a8f92', '#f4ead0', '#e6b45a'], dibujo: 'rayas', rep: 1.9, tras: 0.50, viento: () => 0.045, choca: false });
  for (let k = 0; k < 11; k++) pon(hacia(aro(0.050, 0.0055, 9, 3), ea.clone().lerp(eb, 0.045 + k * 0.091).add(V(0.012, -0.012, 0.018)), de), M.soga, null, mudo);
  lona(pano((u, v) => V(-0.75 + u * 1.15, 5.86 - v * 0.17 * (1 - u) - 0.085 * u - 0.10 * u * u, 0.05 * Math.sin(u * 7)), 12, 1), { colores: ['#c9506a', '#f4ead0', '#e6b45a'], dibujo: 'rayas', rep: 0.5, tras: 0.5, viento: () => 0.07, choca: false, sombra: false });
  const cp = sec(0.965).c, ob = [V(-0.3, 0.955, 0.985), V(-0.3, 0.955, -0.985), V(0.05, 0.955, -0.995)]; for (const [p, q, cae] of [[V(-0.75, 5.8, 0), V(2.70, 1.404, 0), 0.03], [V(-0.75, 5.8, 0), V(-2.80, 1.183, 0), 0.03], [ea.clone().add(V(0.05, 0, 0)), V(-2.73, 1.163, 0.05), 0], [vc, V(2.608, 1.366, 0.30), 0.03], ...ob.map((o) => [V(-0.72, 5.2, 0), o, 0.02])]) pon(tubo(colgada(p, q, cae, 4), 0.012, 3, { tapas: false }), M.soga, null, { choca: false, fino: 9, sombra: false }); for (const o of ob) { pon(bola(0.034, 0.046, 0.020, 9, 6), M.oscura, o, mudo); pon(tubo([o, V(o.x, 0.80, o.z * 1.034)], 0.010, 4), M.hierro, null, mudo); }

  // el remo de gobierno, atado a la aleta, con la pala metida en la arena
  const r0 = V(3.34, 0.13, -0.74), r1 = V(2.62, 1.455, -0.455), r2 = V(2.33, 1.98, -0.345), dr = r1.clone().sub(r0).normalize(); pon(tubo([r0, r1, r2], (t) => mezcla(0.030, 0.022, t), 7), M.clara, null, mudo); pon(hacia(mover(caja(0.17, 0.62, 0.026, 0.011, true), {}), r0.clone().addScaledVector(dr, -0.16), dr), madera('#2f8a8c', { veta: 'y' }), null, mudo); for (const k of [-1, 0, 1]) pon(hacia(aro(0.041, 0.010, 10, 4), r1.clone().addScaledVector(dr, k * 0.022), dr), M.soga, null, mudo); pon(bola(0.036, 0.036, 0.036, 9, 6), M.laton, r2, mudo);
  // un faldón de tela por fuera de la regala
  const orla = { colores: ['#e6b45a', '#7c2f4a', '#f4ead0'], dibujo: 'triangulos', rep: 0.60 }, borde = (l, a, b) => (u) => { const p = punto(mezcla(a, b, u), 0, 0.044, l); p.y -= 0.006; return p; }; faldon(borde(-1, 0.05, 0.95), 26, 0.15, orla); faldon(borde(1, 0.05, tA - 0.008), 13, 0.15, orla); faldon(borde(1, tB + 0.008, 0.95), 9, 0.15, orla);

  // la plancha para subir, con sus topes
  pon(caja(1.95, 0.05, 0.62, 0.012), M.clara, { x: 0.55, y: 0.46, z: 1.62, ry: PI / 2, rz: 0.33 }, { fino: 0.7 }); for (let k = 0; k < 6; k++) pon(caja(0.045, 0.03, 0.58, 0.008), M.oscura, { x: 0.55, y: 0.231 + k * 0.1062, z: 2.40 - k * 0.31, ry: PI / 2, rz: 0.33 }, mudo);
  // lo que para al capitán: el casco sin adornos (con el portalón abierto), la cubierta y los mamparos
  const muro = (T, n, w0, w1, l) => rejilla(n, 4, (u, v) => punto(T(u), mezcla(w0, w1, v), 0.010, l), { alReves: l > 0 }); choca.push(muro(trozos(-1)[0][0], 20, 0, 1, -1), muro(trozos(-1)[0][0], 20, W[2], 1, 1), ...trozos(1, true).map(([T]) => muro(T, 10, 0, W[2], 1)), ...paredes, rejilla(20, 4, (u, v) => { const t = 0.06 + 0.86 * u, b = 1.02 * Math.sin(PI * (t * 0.94 + 0.03)) ** 0.55; return V((t - 0.5) * LARGO, PISO, (0.5 - v) * 2 * b * 0.93); })); S.choque(unir(...choca), { en: casa.m });
}

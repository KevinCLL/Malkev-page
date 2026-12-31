// glaciar.js · El glaciar por dentro y por fuera: la grieta, la galería, la sala de seis lados, sus nichos con pozo, la escalera, el ventanal, el mirador y el paisaje.
import * as THREE from 'three';
import { suave, mezcla, maxS, ruido, nubes, conchas, piel, sabana } from './forma.js';

const COS = 0.8660254037844386;
export const CZ = -50, AP = 12.1, MAR = -9;
/** Los seis rincones de la sala: [x, suelo, z]. Cada uno tiene un pozo por el que baja la luz de una aurora, menos «k», que es el mostrador. */
export const NICHOS = { a: [-8.4, 0, -38.7], f: [7.95, 0, -39.5], b: [-14.7, 4.5, -50], c: [-8.5, 0, -61.1], k: [8.5, 0, -61.1], e: [16.3, 0, -50] };
export const SUBIDA = [[-9.6, 0, -39.3], [-13.2, 0.9, -40.0], [-16.4, 2.4, -42.8], [-17.0, 3.8, -46.0], [-15.6, 4.5, -48.4]];
/** Las hornacinas de los libros: [lado, z del centro, ancho]. El agujero del hielo es más grande que el mueble (`HOLGURA` a cada lado, y de `ABAJO` a `ARRIBA`), porque la malla redondea las esquinas y se lo comía; lo que sobra lo tapa el marco. */
const HOLGURA = 0.27, ABAJO = 0.2, ARRIBA = 3.24;
export const HORNACINAS = [[-1, -13.2, 2.5], [1, -13.2, 2.5], [-1, -18.6, 2.5], [1, -18.6, 2.5], [-1, -24.0, 2.5], [1, -24.0, 2.5], [-1, -29.4, 2.5], [1, -29.4, 2.5]];
/** Las cuatro librerías de la sala, una por cada lado oblicuo. `fondo`: a cuántos metros del centro queda el tablero de atrás. */
export const LIBRERIA = { ancho: 7, alto: 3.72, fondo: 12.5, hondo: 0.36 };
const TUNEL = [[0, 5], [0, -1.5], [1.5, -4.6], [0.2, -8.6]];

const seg2 = (x, z, a, b) => { const ux = b[0] - a[0], uz = b[1] - a[1], wx = x - a[0], wz = z - a[1]; let t = (wx * ux + wz * uz) / (ux * ux + uz * uz); t = t < 0 ? 0 : t > 1 ? 1 : t; const dx = wx - ux * t, dz = wz - uz * t; return Math.sqrt(dx * dx + dz * dz); };
const seg3 = (x, y, z, a, b, sy) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = x - a[0], wy = y - a[1], wz = z - a[2]; let t = (wx * ux + wy * uy + wz * uz) / (ux * ux + uy * uy + uz * uz); t = t < 0 ? 0 : t > 1 ? 1 : t; const dx = wx - ux * t, dy = (wy - uy * t) * sy, dz = wz - uz * t; return Math.sqrt(dx * dx + dy * dy + dz * dz); };
const abs = Math.abs, min = Math.min, max = Math.max;
/** Media anchura de la galería a cada altura: se cierra hacia arriba, como una grieta. */
export const anchoGaleria = y => mezcla(4.35, 3.1, suave(3.5, 9, y)) - 1.25 * suave(8.4, 11.4, y);
export const ladoSala = y => AP - 1.5 * suave(4.5, 9, y) - 4.2 * suave(8.2, 12.6, y);
/** A qué distancia del centro de la sala queda la pared lisa, en esa dirección y a esa altura. */
export function radioSala(a, y) { const s = abs(Math.sin(a)) * COS + abs(Math.cos(a)) * 0.5, c = abs(Math.cos(a)), L = ladoSala(y); let p = L * 0.6, q = L * 1.4; for (let i = 0; i < 22; i++) { const m = (p + q) / 2; if (maxS(m * c, m * s, 1.2) < L) p = m; else q = m; } return (p + q) / 2; }
/** Dónde está la pared del glaciar vista desde fuera. */
export const frente = (x, y) => 0.013 * x * x - 0.16 * y + nubes(x * 0.09, y * 0.07, 3.3, 2) * 2.4 - 1.2 * suave(4, 0, abs(x));

/** Metros de aire hasta el hielo, sin adornos. */
export function hueco(x, y, z) {
  const Z = z - CZ, ax = abs(x), az = abs(Z);
  let f = ladoSala(y) - maxS(az, ax * COS + az * 0.5, 1.2);
  f = maxS(f, min(anchoGaleria(y) - ax, -7.4 - z, z + 41), 0.9);
  let t = 9; for (let i = 0; i < 3; i++) t = min(t, seg2(x, z, TUNEL[i], TUNEL[i + 1])); f = maxS(f, min(1.62 - 0.052 * y * y - t, 5.1 - y), 0.6);
  for (const k in NICHOS) { const n = NICHOS[k], dx = x - n[0], dz = z - n[2], r = Math.sqrt(dx * dx + dz * dz), alto = y - n[1], R = k === 'e' ? 2.7 : 2.55; let q = min(R - 1.1 * suave(1.8, 5.2, alto) - r, 5.4 - alto, k === 'b' ? alto + 0.3 : 9); if (k !== 'k') q = maxS(q, min(0.66 + 0.02 * alto - r, alto + 0.2), 0.7); f = maxS(f, q, k === 'e' ? 0.25 : 0.7); }
  f = max(f, min(0.95 - az, 2.75 - y, x - 11, 16 - x));
  let e = 9; for (let i = 0; i < SUBIDA.length - 1; i++) e = min(e, seg3(x, y - 1.25, z, SUBIDA[i], SUBIDA[i + 1], 0.86)); f = maxS(f, 1.22 - e, 0.35);
  for (const [s, hz, w] of HORNACINAS) if (x * s > 0) f = max(f, min(5.12 - ax, w / 2 + HOLGURA - abs(z - hz), y - ABAJO, ARRIBA - y, ax - 3.2));
  { const d = ax * COS + az * 0.5, t = abs(az * COS - ax * 0.5); if (d > 9.5) f = max(f, min(LIBRERIA.fondo - d, LIBRERIA.ancho / 2 + 0.12 - t, LIBRERIA.alto + 0.14 - y, d - 9.5)); }
  f = maxS(f, min(4.7 - ax, 6.4 - y + 0.12 * (4.7 - ax), -(z + 57)), 0.5); f = max(f, -64.4 - z - 0.10 * y);
  if (z > -8) f = maxS(f, max(z - frente(x, y), y - 20 - nubes(x * 0.09, 7.7, z * 0.1, 2) * 5 - 0.85 * (z - 2.5)), 0.8);
  return min(f, y + 0.55);
}
/** Cuánto se le deja mandar al adorno: nada en lo que es obra de mano, que son las hornacinas, las costillas y los aros de la bóveda y el suelo de la escalera. */
const labrado = (x, y, z) => { let k = 1; if (y < 4.3 && z < -10.5 && z > -32.2) for (const [s, hz, w] of HORNACINAS) if (x * s > 2.4) k = min(k, suave(0.26, 0.95, max(abs(z - hz) - w / 2 - HOLGURA, ABAJO - y, y - ARRIBA)));
  if (y > 5.2 && z < -37 && z > -63) { const ax = abs(x), az = abs(z - CZ); k = min(k, mezcla(1, suave(0.24, 1, min(az, abs(ax * COS - az * 0.5))), suave(5.2, 6.4, y)), suave(0.3, 1.1, abs(y - 12.55)), suave(0.2, 0.9, abs(y - 9))); }
  if (x < -8 && y < 7 && z > -50.5 && z < -37) { let d = 9, h = 0; for (let i = 0; i < SUBIDA.length - 1; i++) { const a = SUBIDA[i], b = SUBIDA[i + 1], ux = b[0] - a[0], uz = b[2] - a[2]; let t = ((x - a[0]) * ux + (z - a[2]) * uz) / (ux * ux + uz * uz); t = t < 0 ? 0 : t > 1 ? 1 : t; const q = Math.sqrt((x - a[0] - ux * t) ** 2 + (z - a[2] - uz * t) ** 2); if (q < d) { d = q; h = a[1] + (b[1] - a[1]) * t; } } k = min(k, max(suave(1.5, 2.1, d), suave(0.5, 1.3, y - h))); }
  if (y < 4.5 && z < -38) { const ax = abs(x), az = abs(z - CZ), d = ax * COS + az * 0.5; if (d > 10.4) k = min(k, suave(0, 0.5, max(abs(az * COS - ax * 0.5) - LIBRERIA.ancho / 2 - 0.12, y - LIBRERIA.alto - 0.14))); } return k; };
/** El hueco con la piel del glaciar: panzas, conchas y las capas de cada invierno. */
export function campo(x, y, z) {
  const f = hueco(x, y, z); if (f > 1.7 || f < -1.7) return f; const l = labrado(x, y, z); if (l <= 0) return f;
  const capas = y * 1.25 + nubes(x * 0.11, y * 0.08, z * 0.11, 2) * 1.6, c = capas - Math.floor(capas), dientes = c < 0.5 ? c : 1 - c;
  return f + (nubes(x * 0.21, y * 0.26, z * 0.21, 3) * 0.62 + (conchas(x * 0.8, y * 0.7, z * 0.8) - 0.5) * 0.2 + (dientes - 0.25) * 0.11) * mezcla(0.45, 1, suave(-0.1, 0.9, y)) * l;
}
const AZUL = { hondo: [0.035, 0.20, 0.40], medio: [0.17, 0.50, 0.75], claro: [0.58, 0.83, 0.95], nieve: [0.88, 0.94, 1.0] };
/** El color del hielo: azul donde es viejo y hondo, blanco donde tiene aire o le ha caído nieve. */
export function tinteHielo(x, y, z, nx, ny, nz) {
  const v = nubes(x * 0.17, y * 0.34, z * 0.17, 3) * 0.5 + 0.5, c = conchas(x * 0.8, y * 0.7, z * 0.8), s = nubes(x * 0.06 + 9, y * 1.1, z * 0.06, 2) * 0.5 + 0.5, k = min(1, max(0, v * 0.8 + (1 - c) * 0.35 - 0.2 + suave(9, 15, y) * 0.3)), n = min(1, suave(0.35, 0.85, ny) * 0.9 + suave(0.64, 0.8, s) * 0.3 + suave(0.7, 0, y) * 0.3 + (z > -6 ? suave(-6, 1, z) * 0.35 : 0));
  const m = i => mezcla(k < 0.5 ? mezcla(AZUL.hondo[i], AZUL.medio[i], k * 2) : mezcla(AZUL.medio[i], AZUL.claro[i], k * 2 - 1), AZUL.nieve[i], n); return { r: m(0), g: m(1), b: m(2) };
}
const malla = (P, I, U = null) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (U) g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g; };

const SENDA = [[-5.3, 11.6], [-2.2, 8.0], [-0.4, 4.6], [0, 0.6]];
/** Lo pisado: de donde se posa la nave a la puerta. 1 en el centro. */
export const pisada = (x, z) => { let d = seg2(x, z, [0.4, 15.4], SENDA[1]) + 0.25; for (let i = 0; i < 3; i++) d = min(d, seg2(x, z, SENDA[i], SENDA[i + 1])); return suave(1.05, 0.25, d + ruido(x * 0.9, 6, z * 0.9) * 0.25); };
/** La nieve del pie del glaciar: llana donde se posa la nave, con lomos alrededor, dos ventisqueros contra la pared y cuesta hacia el mar. */
export function nevada(x, z) {
  const d = Math.sqrt(x * x + (z - 9) * (z - 9)), k = suave(9, 26, d), lomos = nubes(x * 0.05, 1.5, z * 0.05, 3), fina = nubes(x * 0.35, 4.2, z * 0.22, 2);
  let h = fina * 0.09 * suave(1.5, 5, z) + lomos * 2.4 * k + suave(18, 40, abs(x + 1)) * 6 * suave(60, 10, z) - suave(24, 62, z) * 11.5;
  h += suave(3.2, 7, abs(x)) * suave(6, -0.5, z) * 1.5 + (13.5 + 2.5 * lomos) * suave(14.5, 28, abs(x + 0.5) + nubes(z * 0.12, 8.8, x * 0.05, 2) * 3) * suave(19, 0, z) - 0.06 * pisada(x, z); return h - 0.03 - 0.12 * suave(1.6, 0.4, z) * suave(3, 1.4, abs(x));
}

export async function glaciar(S, solido) {
  const HIELO = { base: 'hielo', color: tinteHielo, rugosidad: 0.26, translucido: 0.35, grano: 0.45 }, NIEVE = { base: 'nieve', color: (x, y, z) => { const k = pisada(x, z), n = nubes(x * 0.23, 2.2, z * 0.16, 2) * 0.5 + 0.5; return { r: mezcla(mezcla(0.62, 0.78, n), 0.40, k), g: mezcla(mezcla(0.76, 0.86, n), 0.56, k), b: mezcla(0.96, 0.78, k) }; } };
  const FUERA = { ...HIELO, translucido: 0 };   // por fuera no deja pasar la luz del otro lado: hay cincuenta metros de hielo detrás
  S.progreso(0.05, 'Cavando el glaciar');
  const paso = 0.46, base = [-19.8, -0.72, -67.2], corte = base[2] + paso * 143, dentro = await piel({ campo, basto: hueco, margen: 1.0, min: base, max: [19.5, 16.5, corte + paso], paso, respiro: S.respiro, trozo: (x, y, z) => z > corte ? null : z > -7.6 ? 'boca' : z > -37.6 ? (z > -22 ? 'galeria1' : 'galeria2') : `sala${x < 0 ? 0 : 1}${z > CZ ? 0 : 1}${y > 8 ? 'a' : ''}` });
  // la estrella entra baja por el ventanal, cruza la sala y da en la esquina de la galería: ahí la malla va menuda, que si no la luz sale en un cuadrado
  const esquina = (x, y, z) => y < 1.9 && x > -6.6 && x < -3.9 && z > -38.7 && z < -36.4 ? 0.13 : 9;
  for (const n in dentro) { S.pieza(dentro[n], n === 'boca' ? FUERA : HIELO, { fino: n === 'galeria2' || n === 'sala00' ? esquina : 0, zona: n.startsWith('sala') ? 'sala' : n.startsWith('gal') ? 'galeria' : 'boca' }); if (n !== 'boca') solido(dentro[n]); }
  S.progreso(0.3, 'Puliendo el suelo');   // por fuera, con la misma rejilla: así las dos mitades casan vértice con vértice
  const fuera = await piel({ campo, basto: hueco, margen: 1.0, min: [base[0] - paso * 12, base[1] - paso * 2, corte - paso], max: [24.6, 25.4, 9.4], paso, respiro: S.respiro, trozo: (x, y, z) => z <= corte ? null : `f${x < -8 ? 0 : x < 8 ? 1 : 2}` });
  for (const n in fuera) S.pieza(fuera[n], FUERA, { fino: 0, zona: 'fachada' });
  // el suelo, pulido de tanto pasar
  const L = 0.52, P = [], I = [], I2 = [], pon = new Map(), nudo = (i, j) => { const k = i * 4096 + j; let n = pon.get(k); if (n === undefined) { n = P.length / 3; pon.set(k, n); P.push(i * L, ruido(i * L * 0.7, 0, j * L * 0.7) * 0.012 - (j * L < -64.7 ? 0.06 : 0), j * L); } return n; };   // pasado el ventanal se mete debajo de la nieve del mirador
  for (let j = Math.ceil(-65.6 / L); j < 3.2 / L; j++) for (let i = Math.ceil(-19 / L); i < 19.4 / L; i++) { const x = (i + 0.5) * L, z = (j + 0.5) * L; if (hueco(x, 0.05, z) < -0.75 || z > 1.7 || (z > -1.5 && abs(x) > 3.2)) continue; const a = nudo(i, j), b = nudo(i + 1, j), c = nudo(i, j + 1), d = nudo(i + 1, j + 1); const s = z > -38 ? I : I2; (i + j) & 1 ? s.push(a, c, b, b, c, d) : s.push(a, c, d, a, d, b); }
  const todo = malla(P, [...I, ...I2]), parte = l => { const m = new Map(), p = [], n = [], x = [], q = todo.attributes.normal.array; for (const v of l) { let k = m.get(v); if (k === undefined) { k = p.length / 3; m.set(v, k); for (let e = 0; e < 3; e++) { p.push(P[v * 3 + e]); n.push(q[v * 3 + e]); } } x.push(k); } const g = malla(p, x); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g; }; solido(todo);
  // por el ventanal entra la estrella y pinta en el suelo la sombra de los montantes: sin malla menuda salían borrones sueltos. A la derecha no llega: la tapa la aguja grande
  const raya = (x, y, z) => { const s = z + 64.4, u = x + 0.11 * s; return s < 19 && u > -5.1 && u < 1.1 ? 0.2 : 9; };
  for (const [g, zona] of [[parte(I), 'galeria'], [parte(I2), 'sala']]) S.pieza(g, { base: 'hielo', rugosidad: 0.1, grano: 0.7, color: (x, y, z) => { const f = hueco(x, 0.05, z), n = nubes(x * 0.5, 3, z * 0.5, 3) * 0.5 + 0.5, k = suave(1.25, -0.1, f + (n - 0.5) * 1.6) * 0.85 + suave(-1, 1.5, z) * 0.5; return { r: mezcla(0.03 + n * 0.05, 0.78, min(1, k)), g: mezcla(0.12 + n * 0.10, 0.87, min(1, k)), b: mezcla(0.24 + n * 0.13, 0.95, min(1, k)) }; } }, { fino: zona === 'sala' ? raya : 0, zona });
  await S.respiro();

  // ——— fuera, por delante: la nieve donde se posa la nave ———
  const A = 80, R = 34, Q = [], J = []; for (let r = 0; r <= R; r++) { const t = r / R, d = 26 * t + 84 * t * t * t; for (let a = 0; a < A; a++) { const an = a / A * 6.283185307179586, x = Math.round(Math.cos(an) * d * 256) / 256, z = Math.round((9 + Math.sin(an) * d) * 256) / 256; Q.push(x, nevada(x, z) - 0.07 * suave(-2.2, -3, z) * suave(3.2, 2.8, abs(x)), z); } }   // dentro de la boca se hunde: una esquina blanca asomaba en el suelo, al pie de la pared
  for (let r = 0; r < R; r++) for (let a = 0; a < A; a++) { const i = r * A + a, j = r * A + (a + 1) % A, k = i + A, l = j + A, z = (Q[i * 3 + 2] + Q[l * 3 + 2]) / 2, x = (Q[i * 3] + Q[l * 3]) / 2; if (z < -4 && abs(x) < 34) continue; J.push(i, j, k, j, l, k); }
  S.pieza(malla(Q, J), NIEVE, { fino: (x, y, z) => x * x + (z - 1.5) * (z - 1.5) < 64 ? 0.45 : 9, zona: 'fuera' });
  // delante de la puerta, la nieve tapa el borde del suelo pulido, que se veía como una baldosa: el hielo asoma poco a poco, más adentro por los lados. Va pegada a las caras de la nieve grande, para que esta no asome por medio. La malla se aprieta hacia la orilla (casillas de un palmo menos), porque es ahí donde se le verían las esquinas
  const cerca = []; for (let q = 0; q < J.length; q += 3) { const [a, b, c] = [J[q] * 3, J[q + 1] * 3, J[q + 2] * 3]; if (abs(Q[a]) < 8 && Q[a + 2] < 9) cerca.push([a, b, c]); }
  const cara = (x, z) => { for (const [a, b, c] of cerca) { const x0 = Q[a], z0 = Q[a + 2], ux = Q[b] - x0, uz = Q[b + 2] - z0, vx = Q[c] - x0, vz = Q[c + 2] - z0, D = ux * vz - vx * uz, k = ((x - x0) * vz - vx * (z - z0)) / D, l = (ux * (z - z0) - (x - x0) * uz) / D; if (k > -1e-6 && l > -1e-6 && k + l < 1.000001) return Q[a + 1] + k * (Q[b + 1] - Q[a + 1]) + l * (Q[c + 1] - Q[a + 1]); } return nevada(x, z); };
  const postes = [-2.75, 2.75].map(x => { const z = paredFuera(x, 1.2) + 1.15; return [x, nevada(x, z), z]; });   // las dos farolas (sala.js): se les arrima un poco de nieve y les tapa la peana
  const umbral = sabana(64, 48, (u0, v0) => { const t = u0 * 2 - 1, u = 0.5 + t * (0.25 + 0.25 * t * t), v = v0 * (0.5 + 0.5 * v0 * v0), x = (u - 0.5) * 11.2, z = -2.4 + v * 8.6, s = cara(x, z) + 0.016, q = suave(1, 0, max((abs(x) - 3.4) / 1.3, (z - 1.9) / 2.2)), linde = -0.15 - 1.5 * suave(0.9, 2.7, abs(x)) + nubes(x * 0.9, 7.7, 0.4, 3) * 0.5; let h = mezcla(s, max(s, 0.024 + nubes(x * 1.3, 2.6, z * 1.1, 2) * 0.012), q) - 0.075 * suave(linde + 0.55, linde - 0.1, z) + nubes(x * 4.3, 5.2, z * 4.3, 2) * 0.006 * q - 0.06 * suave(0.84, 1, max(abs(u - 0.5) * 2, v)); for (const [px, py, pz] of postes) h = mezcla(h, max(h, py + 0.075), suave(0.8, 0.24, Math.sqrt((x - px) * (x - px) + (z - pz) * (z - pz)))); return [x, h, z]; }, { vuelta: true });
  S.pieza(umbral, NIEVE, { fino: 0, choca: false, zona: 'fuera' });

  // ——— por detrás: el mirador, su pretil y el acantilado ———
  const RM = 8.6, borde = (a, r) => [Math.round(Math.cos(a) * r * 1.02 * 256) / 256, Math.round((-64.6 - Math.sin(a) * r) * 256) / 256];
  const plaza = sabana(40, 14, (u, v) => { const [x, z] = borde(u * Math.PI, 0.05 + v * (RM + 0.3)), k = suave(-64.6, -65.3, z); return [x, (ruido(x * 0.6, 2, z * 0.6) * 0.03 - 0.005) * k + 0.004 * (1 - k), z + 0.7 * suave(4.8, 5.6, abs(x)) * (1 - k)]; }, { vuelta: true }); S.pieza(plaza, { base: 'nieve', color: (x, y, z) => { const k = nubes(x * 0.6, 1, z * 0.6, 2) * 0.5 + 0.5; return { r: mezcla(0.42, 0.88, k), g: mezcla(0.62, 0.93, k), b: mezcla(0.80, 1, k) }; }, rugosidad: 0.6 }, { fino: 0, zona: 'mirador' }); solido(plaza);
  const pretil = sabana(60, 9, (u0, v) => { const u = (u0 * 60 - 2) / 56, a = min(1, max(0, u)) * Math.PI, mete = max(0, -u, u - 1) * 56 * 0.34, w = nubes(u * 9, 5, v * 2, 2) * 0.12, perfil = [[0, -0.3], [0.02, 0.35], [0.0, 0.72], [0.06, 0.93], [0.2, 1.0], [0.36, 0.96], [0.5, 0.8], [0.6, 0.2], [1.2, -3.5], [2.6, MAR - 0.6]], q = perfil[Math.round(v * 9)], [x, z] = borde(a, RM + q[0] + w * (q[1] < -1 ? 6 : 1)); return [x, q[1] + (q[1] > 0.3 ? w * 0.7 : 0), z + mete]; }, { vuelta: true }); S.pieza(pretil, { ...HIELO, color: (x, y, z, nx, ny) => { const n = suave(0.2, 0.75, ny); return { r: mezcla(0.28, 0.9, n), g: mezcla(0.58, 0.95, n), b: mezcla(0.78, 1, n) }; } }, { fino: 0, zona: 'mirador' }); solido(pretil);
  // a los lados de la terraza, el pie de la pared, que baja al mar. Tapa el borde del suelo de dentro, que desde el pretil se veía como dos hojas de papel en el aire
  for (const s of [-1, 1]) { const LINDE = Array.from({ length: 31 }, (_, i) => { const x = s * mezcla(9, 21.4, i / 30); let z = -66.4; while (z < -63.4 && campo(x, 0.7, z) > 0) z += 0.06; return z; }), PIE = [[-0.3, 0.74], [0.3, 0.62], [1.2, 0.5], [2.2, 0.36], [3.0, 0.1], [3.45, -0.4], [3.7, -1.5], [4.2, -3.6], [5.4, MAR - 0.6]];
    const pie = sabana(30, 8, (u, v) => { const i = Math.round((s < 0 ? u : 1 - u) * 30), k = Math.round(v * 8), t = i / 30, w = nubes(t * 6 + s * 5, 8.3, k * 0.5, 2), hacia = k < 2 ? LINDE[i] - PIE[k][0] : -64.4 - PIE[k][0] - w * (k > 3 ? 1.1 : 0.5) + (k > 3 ? 1.3 : 0.4) * suave(0.86, 1, t), d = min(8.8, max(0, -64.6 - hacia)); return [s * mezcla(1.02 * Math.sqrt(8.9 * 8.9 - d * d), 21.4, t), PIE[k][1] + (k < 5 ? w * 0.3 : 0) - (k < 7 ? 6 * suave(0.88, 1, t) : 0), hacia]; }, { vuelta: true });
    S.pieza(pie, { ...HIELO, color: (x, y, z, nx, ny) => { const n = suave(0.2, 0.75, ny); return { r: mezcla(0.28, 0.9, n), g: mezcla(0.58, 0.95, n), b: mezcla(0.78, 1, n) }; } }, { fino: 0, choca: false, zona: 'mirador' }); }
  await S.respiro();

  // ——— lejos: agujas de hielo en el mar helado y las montañas ———
  const reflejos = [], enElMar = (g, color) => { if (!S.horno) reflejos.push([g.clone(), color]); };   // lo que se ve del revés en el mar: lo pinta auroras.js
  const aguja = (x, z, radio, alto, sem, nido = false) => {   // un haz de cristales: uno grande y los que le han crecido al lado, con las caras planas
    const r = S.azar(`aguja${sem}`), P = []; let punta = null; const cara = (a, b, c) => P.push(...a, ...b, ...c); const cristal = (cx, cz, R, H, tx, tz, nido) => { const n = r.entero(5, 7), g = r() * 6.28, A = [], B = [], C = []; for (let i = 0; i < n; i++) { const a = g + (i + (r() - 0.5) * 0.55) / n * 6.283185307179586, c = Math.cos(a), s = Math.sin(a), q = r.entre(0.78, 1.18), k = r.entre(0.5, 0.74), h = r.entre(0.52, 0.78); A.push([cx + c * R * q * 1.12, MAR - 0.6, cz + s * R * q * 1.12]); B.push([cx + tx * h * H + c * R * q * k, MAR + H * h, cz + tz * h * H + s * R * q * k]); C.push(h); } const pico = [cx + tx * H + R * 0.12, MAR + H, cz + tz * H]; if (nido) { punta = [pico[0], pico[1] - 0.12, pico[2]]; const D = B.map((b, i) => { const a = g + i / n * 6.283185307179586, q = 0.5 + 0.12 * (i % 2); return [pico[0] + Math.cos(a) * q, pico[1] + 0.16 * (i % 2), pico[2] + Math.sin(a) * q]; }); for (let i = 0; i < n; i++) { const j = (i + 1) % n; cara(A[i], B[i], A[j]); cara(A[j], B[i], B[j]); cara(B[i], D[i], B[j]); cara(B[j], D[i], D[j]); cara(D[i], punta, D[j]); } return; } for (let i = 0; i < n; i++) { const j = (i + 1) % n; cara(A[i], B[i], A[j]); cara(A[j], B[i], B[j]); cara(B[i], pico, B[j]); } };
    cristal(x, z, radio * 0.62, alto, r.entre(-0.05, 0.05), r.entre(-0.05, 0.05), nido); const m = r.entero(4, 7); for (let i = 0; i < m; i++) { const a = r() * 6.28, d = radio * r.entre(0.45, 0.95), h = alto * r.entre(0.16, 0.56); cristal(x + Math.cos(a) * d, z + Math.sin(a) * d, radio * r.entre(0.18, 0.4), h, Math.cos(a) * r.entre(0.05, 0.32), Math.sin(a) * r.entre(0.05, 0.32)); }
    const g = new THREE.BufferGeometry(), color = (px, py, pz, nx, ny) => { const k = min(1, suave(MAR, MAR + alto, py) * 0.55 + suave(0.1, 0.6, ny) * 0.4); return { r: mezcla(0.13, 0.72, k), g: mezcla(0.42, 0.88, k), b: mezcla(0.68, 0.98, k) }; }; g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); enElMar(g, color);
    S.pieza(g, { ...HIELO, grano: 0.12, rugosidad: 0.2, color }, { fino: 0, choca: false, zona: z < 0 ? 'lejos' : 'fuera' }); return punta; };
  const punta = aguja(10.2, -138, 11, 30.6, 1.3, true); for (const [x, z, a, b, c] of [[-26, -118, 9, 17, 2.1], [34, -152, 13, 21, 0.4], [-8, -176, 8, 12, 4.4], [-54, -160, 16, 27, 5.2], [62, -186, 15, 19, 3.1], [24, -108, 5, 7, 2.6], [-15, -101, 3.4, 5, 0.9], [-96, -210, 20, 30, 1.9], [104, -230, 24, 34, 5.9], [2, -240, 14, 15, 3.7], [-64, 120, 15, 24, 2.2], [40, 150, 17, 22, 4.9], [-12, 190, 14, 17, 1.1], [92, 118, 20, 30, 0.2]]) aguja(x, z, a, b, c);
  for (const [Rm, alto, sem, n] of [[760, 120, 3, 96], [1350, 260, 11, 84]]) { const g = sabana(n, 4, (u, v) => { const a = u * 6.283185307179586, cx = Math.cos(a), cz = Math.sin(a), h = nubes(cx * 3.1 + sem, sem, cz * 3.1, 4) * 0.5 + 0.5, pico = max(0, h - 0.25) * 1.5, hueco = 0.25 + 0.75 * suave(0.10, 0.55, abs(cx - 0.13) + (cz > 0 ? 0.4 : 0)), R = Rm + v * Rm * 0.12 + nubes(cx * 9, v * 3 + sem, cz * 9, 2) * 26; return [cx * R, MAR - 2 + alto * pico * hueco * (v < 0.99 ? v * (1 + nubes(cx * 14, v * 5, cz * 14, 2) * 0.35) : 0.8), cz * R]; }, { cierra: true }); const color = (x, y, z, nx, ny) => { const k = suave(0.25, 0.8, ny); return { r: mezcla(0.28, 0.86, k), g: mezcla(0.38, 0.91, k), b: mezcla(0.60, 1, k) }; }; enElMar(g, color); S.pieza(g, { base: 'nieve', color, grano: 0.02 }, { fino: 0, choca: false, sombra: false }); }
  return { suelo: todo, dentro, plaza, punta, reflejos };
}

/** Por dónde pasa la pared del glaciar vista desde fuera, buscándola a lo largo de z. */
export function paredFuera(x, y, a = 7, b = -5) { for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (campo(x, y, m) > 0) a = m; else b = m; } return (a + b) / 2; }

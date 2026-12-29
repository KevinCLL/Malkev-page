// dibujos.js · Lo que hay dibujado en la hoja. Por el reverso, a lápiz: lo de quien la dobló. Por el derecho, a tinta: el mapa.
import * as THREE from 'three';
import { LARGO, ANCHO, SEN, COS, PLIEGUES, TROZOS, aUV, deUV, dentro } from './hoja.js';
import { Trazos, garabato, curva } from './trazos.js';

const TAU = Math.PI * 2, HOJA = 'Revel';
export const circ = (x, y, r, a0 = 0, a1 = 360, e = 1) => { const n = Math.max(6, Math.ceil(Math.abs(a1 - a0) / 360 * Math.max(64, r * 20))), p = []; for (let i = 0; i <= n; i++) { const a = (a0 + (a1 - a0) * i / n) * TAU / 360; p.push([x + Math.cos(a) * r, y + Math.sin(a) * r * e]); } return p; };
const G = t => garabato(t, 0.12), rec = (...n) => { const p = []; for (let i = 0; i < n.length; i += 2) p.push([n[i], n[i + 1]]); return p; }, gira = (t, a, x = 0, y = 0) => t.map(p => { const c = Math.cos(a), s = Math.sin(a); return [x + (p[0] - x) * c - (p[1] - y) * s, y + (p[0] - x) * s + (p[1] - y) * c]; });
const raya = (a, b, tramos) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), sal = []; let d = 0, i = 0; while (d < L) { const l = tramos[i % tramos.length], e = Math.min(L, d + l); if (i % 2 === 0) sal.push([[a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L], [a[0] + (b[0] - a[0]) * e / L, a[1] + (b[1] - a[1]) * e / L]]); d = e; i++; } return sal; };
/** Las líneas de doblar de toda la vida: valle a rayas, monte a raya y punto. */
export const VALLE = [1.1, 0.7], MONTE = [1.5, 0.55, 0.12, 0.55];

// ——— las otras doce ———
const cuerpo = (x = 0, y = 6.5, e = 1) => [rec(x - 2.4 * e, y - 3 * e, x - 3.6 * e, y, x - 2.4 * e, y + 3 * e, x + 2.4 * e, y + 3 * e, x + 3.6 * e, y, x + 2.4 * e, y - 3 * e, x - 2.4 * e, y - 3 * e), rec(x - 1.1 * e, y - 3 * e, x - 1.5 * e, y, x - 1.1 * e, y + 3 * e), rec(x + 1.1 * e, y - 3 * e, x + 1.5 * e, y, x + 1.1 * e, y + 3 * e)], antena = (x = 0, y = 9.5, d = 1) => [rec(x, y, x, y + 2.2, x + 1.6 * d, y + 3.6), circ(x + 2 * d, y + 4, 0.5)];
export const SONDAS = {
  Lirio: () => { const t = [circ(0, 7, 1.5)]; for (let i = 0; i < 6; i++) t.push(...[garabato('0 1.7 -1.7 3.6 0 6.2! 1.7 3.6 0 1.7', 0.12)[0], [[0, 2.4], [0, 5]]].map(p => gira(p, i * TAU / 6).map(q => [q[0], q[1] + 7]))); return t; },
  Paciencia: () => [...cuerpo(0, 9.4, 0.85), rec(0, 6.8, 0, 0.4), rec(-1.4, 0, 1.4, 0), ...antena(0, 12, -1), rec(4.4, 11, 4.4, 6.4), rec(5.3, 11, 5.3, 6.4), circ(4.85, 11, 0.45, 0, 180), circ(4.85, 5.6, 0.95, 65, -245), rec(4.85, 5.6, 4.85, 8.4), rec(3, 9.6, 4.4, 9.6)],
  Farolillo: () => { const t = [...cuerpo(0, 3.6, 0.62), circ(0, 7.4, 1.8, -65, 245), rec(-0.7, 5.6, 0.7, 5.6), rec(-0.5, 7, 0, 7.8, 0.5, 7)]; for (let i = 0; i < 7; i++) { const a = (-10 + i * 33.3) * TAU / 360; t.push([[Math.cos(a) * 2.7, 7.4 + Math.sin(a) * 2.7], [Math.cos(a) * 4, 7.4 + Math.sin(a) * 4]]); } return t; },
  'Vigía-3': () => [rec(-3.6, 3, -4.4, 6.6, -3.6, 10.2, 3.6, 10.2, 4.4, 6.6, 3.6, 3, -3.6, 3), circ(-1.75, 7.6, 1.6), circ(1.75, 7.6, 1.6), circ(-1.75, 7.6, 0.6), circ(1.75, 7.6, 0.6), ...G('-.9 5.4 .1 5.8 .8 5 0 4.4! .9 3.9 0 3.3 -.9 3.6'), ...antena(0, 10.2), rec(-2.6, 3, -3.4, 0.6), rec(2.6, 3, 3.4, 0.6)],
  'Marea Lenta': () => [...G('-4 8.4 -4.4 5 -2.4 2.4 0 1.8 2.4 2.4 4.4 5 4 8.4! 2.2 10.4 0 10.8 -2.2 10.4 -4 8.4'), ...G('-6.6 6 -5.4 6.8 -4.4 6 -3.2 5.2 -2 6 -.8 6.8 .4 6 1.6 5.2 2.8 6 4 6.8 5.2 6 6.4 5.2'), rec(0, 1.8, 0, 0.9), ...G('0 .9 -2 1.7 -2.6 .6 0 .9 2.6 .2 2 -.6 0 .9'), ...antena(0, 10.8)],
  'Cometa Azul': () => [...cuerpo(2.6, 9, 0.9).map(p => gira(p, -0.5, 2.6, 9)), ...G('.4 7.4 -2.6 5.6 -6 1.2;1.4 6.4 -1.2 3.4 -3.4 -.6;2.6 5.8 1 2.4 -.2 -1.2;-.3 8.8 -3.8 7.6 -7.4 4.4'), rec(4.2, 11.4, 5.4, 13.4), circ(5.7, 13.9, 0.5)],
  Errante: () => [...cuerpo(0, 5.2, 0.85), circ(0, 10.6, 2.6), circ(0, 10.6, 0.3), ...G('-1.6 9.4 0 10.6! 1.7 12;-.5 11.1 1.7 12! .5 10.1'), circ(0, 10.6, 3.5, 20, 95), circ(0, 10.6, 3.5, 200, 275), ...G('-5.6 1.6 -4 2.6 -4.6 4 -5.8 3 -4 .8 -1 .4 2 1.6 3.4 .4 5.6 1.2')],
  Duermevela: () => [...cuerpo(0, 5, 0.95), ...G('-4 8.6 -2.4 10.6 0 9.9 2.4 10.6 4 8.6 2.2 6.9 0 8 -2.2 6.9 -4 8.6;-2.9 8.7 -1.9 8 -.9 8.7;.9 8.7 1.9 8 2.9 8.7'), ...G('3.6 12 5 12! 3.6 10.6! 5 10.6;5.6 14.4 7.4 14.4! 5.6 12.6! 7.4 12.6')],
  Linterna: () => [...cuerpo(-1.4, 6.4, 0.9), rec(1.8, 7.7, 3.4, 8.5, 3.4, 4.7, 1.8, 5.5), circ(3.4, 6.6, 1.9, -90, 90, 1).map(p => [3.4 + (p[0] - 3.4) * 0.35, p[1]]), rec(4.6, 8.4, 8.4, 10.8), rec(4.8, 6.6, 9, 6.6), rec(4.6, 4.8, 8.4, 2.4), ...antena(-1.4, 9.1, -1)],
  Nana: () => [circ(0, 6, 4), circ(0, 6, 2.7), circ(0, 6, 1.4), circ(0, 6, 0.35), rec(0, 10, 0, 13.6), ...G('5 8 5 11! 6.6 11.6! 6.6 8.8'), circ(4.5, 7.9, 0.55), circ(6.1, 8.7, 0.55)],
  Polilla: () => { const ala = G('1.2 8.6 4 12 7.4 12.2 7.8 9.4 6 6.8! 6.6 4 4.4 2 2 3.6 1.2 5.4'), t = [...cuerpo(0, 7, 0.55)]; for (const s of [1, -1]) { t.push(...ala.map(p => p.map(q => [q[0] * s, q[1]])), circ(5 * s, 9.4, 1.5), circ(5 * s, 9.4, 0.55), rec(0.5 * s, 8.8, 1.4 * s, 11, 2.4 * s, 12.4)); } return t; },
  Sextante: () => [circ(0, 11, 8.6, 240, 300), circ(0, 11, 7.4, 240, 300), rec(0, 11, -4.3, 3.6), rec(0, 11, 4.3, 3.6), rec(0, 11.4, 1.6, 2.2), rec(-3.8, 8.6, 1.8, 9.6), rec(-3.9, 9.2, 1.7, 10.2), rec(-3.8, 8.6, -3.9, 9.2), circ(0, 11, 0.7), ...[-24, -16, -8, 0, 8, 16, 24].map(a => { const b = (270 + a) * TAU / 360; return [[Math.cos(b) * 8.6, 11 + Math.sin(b) * 8.6], [Math.cos(b) * 8, 11 + Math.sin(b) * 8]]; }), ...antena(0, 11.6)],
};
const ESC = 1.5;
/** Dónde está cada una en la foto de familia (en llano): para que nada se les ponga encima. En la fila de delante queda un hueco en medio. */
export const FOTO = [['Vigía-3', -74, 77.4], ['Duermevela', -46.5, 77.4], ['Sextante', -19, 77.4], ['Paciencia', 8.5, 77.4], ['Errante', -62, 103.4], ['Polilla', -35.5, 103.4], ['Lirio', -9, 103.4], ['Cometa Azul', 20.5, 103.4], ['Marea Lenta', -43.5, 128.6], ['Nana', -20.5, 128.6], ['Linterna', 20.5, 128.6], ['Farolillo', 38, 128.6]].map(([n, x, s]) => ({ n, x, s })), HUECO = { x: -2.6, s: 128.6 };
/** Quien dobló la hoja, en sus tres posturas: no se dibujan solas, hace falta que alguien sujete el lápiz. */
export const GRULLAS = {
  abierta: () => { const t = [...cuerpo(0, 4.6, 0.62), ...G('.4 6.4 -.9 8.6! .6 10.9;1.2 6.4 .1 8.5! 1.5 10.5;.6 10.9 1.6 12.2! 2.8 11.9! 5.5 10.9! 1.5 10.4! .6 10.9'), circ(2.2, 11.4, 0.25)]; for (const s of [1, -1]) t.push(...[rec(1.8, 6, 4.1, 9.6, 7.3, 8.9, 5.9, 7, 4.3, 5.2, 1.8, 5), rec(4.1, 9.6, 4.3, 5.2), rec(7.3, 8.9, 4.3, 5.2), rec(1.8, 6, 4.3, 5.2), rec(0.8, 2.7, 1.5, 0.2, 2.6, 0.2)].map(p => p.map(q => [q[0] * s, q[1]]))); return t; },
  plegada: () => [rec(-3.7, 2.7, -3.7, 9.9, 3.7, 9.9, 3.7, 2.7, -3.7, 2.7), rec(-3.7, 9.9, 0, 5.8, 3.7, 9.9), rec(-3.7, 2.7, -0.9, 6.6), rec(3.7, 2.7, 0.9, 6.6), ...raya([-3.7, 4.4], [3.7, 4.4], [0.7, 0.45]), rec(0.6, 9.9, 1.1, 11.7, 2.5, 11.9, 5.2, 10.8, 2.6, 10.4, 2.3, 9.9), circ(2.3, 11.2, 0.25), rec(-1.5, 2.7, -1.5, 0.2, -2.6, 0.2), rec(1.5, 2.7, 1.5, 0.2, 2.6, 0.2)],
  suya: () => [rec(-1.6, 3.2, 0, 6.5, 3, 5.5, 1.5, 3, -1.6, 3.2), rec(-1.6, 3.2, -6.8, 8.8, -0.6, 5.3), rec(-6.8, 8.8, -1.1, 4.2), rec(3, 5.5, 5, 11.5, 2, 5.9), rec(5, 11.5, 7.9, 10.3, 4.6, 10.2), circ(5.2, 10.8, 0.22), rec(0, 6.5, -3.6, 13.4, 2.2, 6), rec(1, 6.2, -3.6, 13.4), rec(1.5, 5.9, 2.6, 11.4, 2.9, 5.6), rec(0, 3.1, -0.4, 0.2, -1.5, 0.2), rec(1.2, 3, 1.4, 0.2, 2.5, 0.2)],
};

// ——— cómo se dobla una grulla ———
const PASOS = [
  () => [rec(-5, -5, -5, 5, 5, 5, 5, -5, -5, -5), ...raya([-5, -5], [5, 5], [0.9, 0.6]), ...raya([5, -5], [-5, 5], [0.9, 0.6]), ...G('4.6 -6 7.4 0 4.8 5.4;4 5.2 4.8 5.6! 5.4 4.5')],
  () => [rec(0, -6, -6, 0, 0, 6, 6, 0, 0, -6), ...raya([0, -6], [0, 6], [1.2, 0.4, 0.12, 0.4]), ...raya([-6, 0], [6, 0], [0.9, 0.6]), ...G('-6.4 1.4 -4 5.6 -.8 7;-1.9 7.6 -.6 7! -1.4 6')],
  () => [rec(0, -6, -4.4, 0, 0, 5, 4.4, 0, 0, -6), rec(0, -6, 0, 5), ...raya([-4.4, 0], [0, 1.2], [0.8, 0.5]), ...raya([4.4, 0], [0, 1.2], [0.8, 0.5]), ...G('1.6 -5 5.4 -3.4 5.6 1.4;4.8 .8 5.6 1.6! 6.4 .6')],
  () => [rec(0, -7, -2.6, 0.6, 0, 7, 2.6, 0.6, 0, -7), rec(-2.6, 0.6, 0, 1.8, 2.6, 0.6), rec(0, -7, 0, 1.8), ...raya([-1.4, -3], [1.4, -3], [0.6, 0.4])],
  () => [rec(0, 1.6, -1.8, -1, -5.4, 6.4, -1.3, 0.4), rec(0, 1.6, 1.8, -1, 5.4, 6.4, 1.3, 0.4), rec(-1.8, -1, 0, -2.4, 1.8, -1), rec(0, 1.6, 0, 6.4), ...G('5.8 5.4 7 4.4 6.6 2.8;6 3.2 6.6 2.6! 7.4 3.4')],
  () => [rec(0, -1, -2, 0.4, -6.4, 5.2), rec(-1, -1.6, -6.4, 5.2), rec(0, -1, 2, 0.4, 5.2, 4.4, 6.8, 3), rec(1, -1.6, 5.2, 4.4), rec(-1, -1.6, 0, -3.2, 1, -1.6), rec(-2, 0.4, -4.4, 7.8, 0, 1.4), rec(2, 0.4, 4.2, 8.4, 0, 1.4), rec(-2, 0.4, 0, 1.4, 2, 0.4)],
];

/** Sputnik, con su casco: sale en la foto cuando nadie mira. */
const GATO = () => [circ(0, 4.7, 1.12), rec(-1.02, 5.1, -0.98, 6.35, -0.3, 5.75), rec(1.02, 5.1, 0.98, 6.35, 0.3, 5.75), circ(-0.42, 4.85, 0.12), circ(0.42, 4.85, 0.12), rec(-0.14, 4.4, 0.14, 4.4), rec(0.5, 4.35, 1.7, 4.6), rec(0.5, 4.15, 1.65, 4), rec(-0.5, 4.35, -1.7, 4.6), rec(-0.5, 4.15, -1.65, 4), circ(0, 4.95, 1.95), rec(0, 6.9, 0.25, 7.7), circ(0.3, 7.95, 0.22), ...G('-.9 3.2 -1.9 1.5 -1.6 .05! 1.6 .05! 1.9 1.5 .9 3.2'), rec(-0.5, 0.05, -0.45, 1.4), rec(0.5, 0.05, 0.45, 1.4), ...G('1.6 .2 3.3 .2 3.9 1.7 3.1 2.9')];
const TETERA = () => [...G('-3 5.4 -4.2 3 -3 .8 0 .2 3 .8 4.2 3 3 5.4! 0 6 -3 5.4;-1.2 6 0 6.7 1.2 6'), circ(0, 7.2, 0.45), ...G('4 3.6 5.6 4 6 5.8 7.4 6.6;3.6 1.8 5.8 2.4 7 4.6 7.6 6;-3.6 4.6 -5.8 5 -6 2.6 -3.8 1.8;7.8 7.6 7.3 8.6 8.1 9.4 7.6 10.6;9 7.4 8.6 8.4 9.4 9.2 8.9 10.2')];
const DRAGON = () => [...G('-13 1 -11 3.4 -8 3.6 -5.4 1.8 -2.6 1.4 0 3.6 3 5 6 4.4 7.6 6.6 7.4 9.2 9.4 11 12 10.4 14.6 9.2! 14 8.2 11.4 8 10.4 6.6 10 4 8 1.6 4.6 .8 1.4 1.2 -1.4 -.4 -4.8 -.6 -8 1.4 -10.6 1.4 -13 1'), circ(11, 9.7, 0.35), ...G('9 11 8.4 12.6! 9.8 11.2;8 10 6.6 11! 7.4 9.2;7.2 8 5.6 8.4! 6.8 6.6;14.6 9 16 9.4 17 8.8! 16.2 8.4! 17 7.8;0 3.6 -1.6 8.6 -5.6 10! -4.4 7.4! -6.6 6.4! -3.4 5 -2.6 2;-1.6 8.6 -4.4 7.4;-1.6 8.6 -3.4 5;3.6 .8 3.4 -1 4.8 -1.2;-5 -.6 -5.4 -2.4 -4 -2.6'), ...G('4 2.6 4.8 3.4 5.6 2.6;1.6 2.8 2.4 3.6 3.2 2.8;6.4 3.4 7 4.2 7.8 3.6;-1 1 -.2 1.8 .6 1.2')];
const PARAGUAS = () => [...G('-4 4 -3 7 0 8.4 3 7 4 4! 2.7 4.8 1.35 4! 0 4.8 -1.35 4! -2.7 4.8 -4 4;0 8.4 0 9.2;0 8.4 -1.35 4;0 8.4 1.35 4;0 4.8 0 .8 .8 0 1.6 .8')];
const ROSA = () => { const t = [circ(0, 0, 6.2), circ(0, 0, 5.7), circ(0, 0, 1.5)]; for (let i = 0; i < 8; i++) { const g = i % 2 ? 4.2 : 8, b = i % 2 ? 0.7 : 1.1; t.push(...[rec(-b, 1.2, 0, g, b, 1.2), rec(0, 1.2, 0, g)].map(p => gira(p, i * TAU / 8))); } return t; };

/** Todo lo dibujado, listo para la tarjeta. `S.respiro` entre tandas. */
export async function dibujar(S, vista) {
  const T = new Trazos(S), r = S.azar('dibujos'), D = { trazos: T, foto: [], pasos: [], notas: {} };
  // ——— el reverso, a lápiz ———
  const lap = { ancho: 0.17, tono: 0.92, k: 0, temblor: 0.05 };
  D.notas.prisa = T.escribe('Aquí no hay prisa', { x: -9.4, s: 15.4, alto: 1.02, estira: 1.6, ancho: 0.13, k: 0, rapidez: 7.5, tono: 0.95 });
  FOTO.forEach((f, i) => { D.foto.push(T.pon(SONDAS[f.n](), { x: f.x, s: f.s - 2.6, ang: 180, e: ESC, estira: 1.12, ...lap, ancho: 0.34, rapidez: 62 })); D.foto.push(T.escribe(f.n, { x: f.x, s: f.s - 1.1, ang: 180, alto: 1.3, estira: 1.2, centro: true, ancho: 0.17, k: 0, rapidez: 18 })); void i; });
  // el letrero de la foto. Lo de tachar «demás» y poner «trece» viene luego, con ella dentro
  const rotulo = { s: 24.7, ang: 180, alto: 2.15, estira: 1.9, k: 0, ancho: 0.32 }; D.notas.demas = T.escribe('las demás', { ...rotulo, x: -3.4, rapidez: 34 });
  const a = 2.15, x0 = -3.4 - 3.42 * a, x1 = x0 - 5.7 * a; D.trece = [T.dibuja({ trazos: [G('0 0 6 .5 12 -.3 18 .4')[0], G('18 -1.3 12 -.7 6 -1.5 0 -.9')[0]].map(l => l.map(p => [x0 + 0.5 - p[0] / 18 * (x0 - x1 + 0.9), 24.7 - 1.9 * a * 0.58 - p[1] * 0.75])), ancho: 0.4, k: 0, rapidez: 26, tono: 0.95, aparte: true }), T.escribe('trece', { ...rotulo, x: x1 - 0.5 * a, rapidez: 20, aparte: true })];
  D.grulla = Object.fromEntries(Object.entries(GRULLAS).map(([id, f]) => [id, T.pon(f(), { x: HUECO.x, s: HUECO.s - 2.6, ang: 180, e: ESC, estira: 1.12, ...lap, ancho: 0.34, rapidez: 26, aparte: true })])); D.firma = T.escribe('Grulla', { x: HUECO.x, s: HUECO.s - 1.1, ang: 180, alto: 1.3, estira: 1.2, centro: true, ancho: 0.17, k: 0, rapidez: 9, aparte: true }); D.gato = T.pon(GATO(), { x: HUECO.x + 7.6, s: HUECO.s - 2.6, ang: 180, e: 0.8, estira: 1.12, ...lap, ancho: 0.26, rapidez: 14, aparte: true }); D.amano = [...Object.values(D.grulla), D.firma, ...D.trece, D.gato];
  D.notas.dorso = T.escribe('Sigue al dorso', { x: 24, s: 136.5, ang: 2, alto: 1.7, k: 0, rapidez: 26, ancho: 0.24 }); D.notas.flecha = T.dibuja({ trazos: G('47.4 137.6 50.6 139 54 138.2;52 139.9 54.2 138.2! 51.8 136.8'), ancho: 0.24, k: 0, rapidez: 10 });
  [[-27, 226], [2, 226], [31, 218], [-32, 196], [0, 193], [32, 190]].forEach(([x, s], i) => { D.pasos.push(T.pon(PASOS[i](), { x, s, e: 1.5, ...lap, ancho: 0.34, rapidez: 44 })); D.pasos.push(T.escribe(String(i + 1), { x: x - 12, s: s + 6, alto: 2.2, ancho: 0.3, k: 0, rapidez: 14 })); });
  D.pasos.push(T.escribe('valle, monte, valle', { x: 0, s: 160, alto: 3.1, centro: true, ancho: 0.32, k: 0, rapidez: 46 }));
  await S.respiro();
  // cada pliegue lleva su línea de doblar y su nombre
  D.lineas = PLIEGUES.map((l, k) => { const monte = { barranco: [1, 0, 1], ladera: [0, 1], loma: [0, 1, 0], oreja: [0, 1] }[l.de][PLIEGUES.filter((q, j) => j < k && q.de === l.de).length], X = TROZOS[k].filter(p => Math.abs(p[1] - l.s - l.t * p[0]) < 1e-4).map(p => p[0]).sort((a, b) => a - b), a = X[0] + 1.6, b = X[1] - 1.6, d = l.de === 'barranco' && k ? 0.9 : -0.9; return T.dibuja({ id: `linea${k}`, trazos: raya([a, l.s + l.t * a + d], [b, l.s + l.t * b + d], monte ? MONTE : VALLE), ancho: 0.1, tono: 0.8, k: 0, rapidez: 60, temblor: 0.015 }); });
  for (const [t, x, s, a] of [['monte', 6.6, 26.6, 7], ['valle', 5, 67.2, -5], ['aquí, lo que quieras', 10.4, 95, 3.4], ['valle', 46, 127, 0]]) T.escribe(t, { x, s, ang: a, alto: 0.72, ancho: 0.085, k: 0, rapidez: 7 });
  await S.respiro();
  // ——— el derecho, a tinta ———
  const tin = { lado: -1, k: 1, tono: 1, temblor: 0.03 }, enHoja = Math.atan2(COS, -SEN) / TAU * 360, marco = [], P8 = LARGO / 8, P5 = ANCHO / 5, xy = (a, b) => deUV(a / LARGO, b / ANCHO), largo2 = p => p.map(([a, b]) => xy(a, b));
  for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) { const a0 = i * P8 + 0.9, a1 = (i + 1) * P8 - 0.9, b0 = j * P5 + 0.9, b1 = (j + 1) * P5 - 0.9; for (const [p, q] of [[[a0, b0], [a1, b0]], [[a1, b0], [a1, b1]], [[a1, b1], [a0, b1]], [[a0, b1], [a0, b0]]]) marco.push(largo2(Array.from({ length: 9 }, (_, k) => [p[0] + (q[0] - p[0]) * k / 8, p[1] + (q[1] - p[1]) * k / 8]))); }
  T.dibuja({ ...tin, id: 'marco', trazos: marco, ancho: 0.075, temblor: 0.02 });
  for (let i = 0; i < 40; i++) { const c = i % 8, f = Math.floor(i / 8), [x, s] = xy(c * P8 + 1.9, (4 - f) * P5 + P5 - 0 + 0 - (P5 - 2.1) - 0 + (P5 - 4.2)); T.escribe(`${HOJA}-${i + 1}`, { ...tin, x, s, ang: enHoja, alto: 0.95, ancho: 0.095 }); }
  await S.respiro();
  const M = D.mundos = [[-34, 118, 7.5, '#d9a441', 'Sotol', 1], [28, 121, 5, '#7a5fd0', 'Brolio', 0], [-8, 92, 6.2, '#5f9ea0', 'Miori', 0], [40, 92, 3.6, '#c46a5a', 'Dambe', 0], [-58, 96, 8.6, '#8f7ad6', 'Lanulo', 1], [-30, 151, 11, '#6fa8b8', 'Vareza', 0], [26, 158, 9, '#d98c4a', 'Olento', 1], [4, 186, 13, '#8a6bd8', 'Gliadal', 1], [-38, 190, 6, '#c9b458', 'Zaber', 0], [52, 190, 7.4, '#5b8f8a', 'Taera', 0], [30, 217, 8, '#b56aa0', 'Domia', 0], [-14, 221, 5.4, '#7fb069', 'Liando', 1], [-44, 66, 10, '#cf8f5a', 'Betur', 0], [8, 62, 7, '#7d8fd8', 'Evoro', 1], [-20, 46, 6, '#8fb8a0', 'Nidamo', 0], [-70, 60, 6.4, '#a779c9', 'Cialver', 0]].map(([x, s, R, c, n, anillo]) => ({ x, s, R, c, n, anillo }));
  for (const m of M) {
    const t = [circ(0, 0, m.R, 12, 372), circ(0.12, -0.1, m.R, 190, 420)], luz = 0.7; for (let i = 1; i < 7; i++) { const q = m.R * (1 - i * 0.075), a = 62 - i * 6; t.push(circ(0, 0, q, 180 + 40 - a, 180 + 40 + a)); } for (let i = 0; i < 3; i++) { const a = r() * TAU, q = m.R * (0.2 + r() * 0.45), z = m.R * (0.08 + r() * 0.1); t.push(circ(Math.cos(a) * q, Math.sin(a) * q, z)); } void luz;
    if (m.anillo) for (const q of [1.5, 1.72]) t.push(circ(0, 0, m.R * q, 160, 380, 0.3).map(p => gira([p], 0.35)[0])); T.pon(t, { ...tin, x: m.x, s: m.s, ang: r() * 40 - 20, ancho: 0.13 }); T.escribe(m.n, { ...tin, x: m.x, s: m.s - m.R - 3.1, alto: 1.15, centro: true, ancho: 0.11 });
  }
  await S.respiro();
  // rutas de puntos entre mundos, estrellas y curvas de nivel de la niebla
  const ruta = [], une = (a, b, c) => { const p = M[a], q = M[b], v = curva([[p.x, p.s], [(p.x + q.x) / 2 + c, (p.s + q.s) / 2], [q.x, q.s]], 0.9); for (let i = 0; i + 1 < v.length; i += 2) { const z = v[i]; if (Math.hypot(z[0] - p.x, z[1] - p.s) > p.R + 1.2 && Math.hypot(z[0] - q.x, z[1] - q.s) > q.R + 1.2) ruta.push([v[i], v[i + 1]]); } }; for (const [a, b, c] of [[0, 1, 6], [1, 6, 7], [6, 7, -9], [0, 5, -8], [5, 7, 7], [7, 9, 8], [7, 11, -6], [11, 10, 5], [4, 0, 5], [2, 1, 6], [13, 2, -7], [14, 13, 8], [12, 14, 6], [15, 12, 5]]) une(a, b, c); T.dibuja({ ...tin, trazos: ruta, ancho: 0.17 });
  const libre = (x, s, R) => TROZOS.some(p => dentro(p, x, s, R)) && M.every(m => Math.hypot(m.x - x, m.s - s) > m.R * (m.anillo ? 1.8 : 1.1) + R + 1.4), ast = []; for (let i = 0; i < 260; i++) { const [x, s] = deUV(r(), r()), z = 0.25 + r() * r() * 0.8; if (!libre(x, s, z)) continue; const n = r() < 0.3 ? 4 : 3; for (let j = 0; j < n; j++) { const a = j * Math.PI / n + 0.3; ast.push([[x - Math.cos(a) * z, s - Math.sin(a) * z], [x + Math.cos(a) * z, s + Math.sin(a) * z]]); } } T.dibuja({ ...tin, trazos: ast, ancho: 0.09 });
  T.dibuja({ ...tin, id: 'niveles', trazos: niveles(r, libre), ancho: 0.055, tono: 0.62, temblor: 0 }); await S.respiro();
  const nota = (t, x, s, ang, alto, o = {}) => T.escribe(t, { ...tin, x, s, ang, alto, ancho: alto * 0.085, tono: 0.95, ...o });
  T.pon(DRAGON(), { ...tin, x: -3, s: 107.6, e: 0.95, ang: 4, ancho: 0.16 }); nota('aquí hay dragones', 12, 103.6, -3, 1.2); T.pon(TETERA(), { ...tin, x: 42, s: 107, e: 0.62, ang: -12, ancho: 0.12 });
  T.dibuja({ ...tin, trazos: [circ(28, 121, 7.6, 20, 384)], ancho: 0.12 }); nota('volver con calma', 24, 111.4, 4, 0.95); T.dibuja({ ...tin, trazos: [circ(26, 158, 17.6, 0, 366), circ(26, 158, 18.3, 30, 392)], ancho: 0.13 }); nota('esto no debería existir', 44, 180, 6, 1.15);
  nota('aquí caen deseos', -14, 135, -4, 1.5); nota('y algún paraguas', -18, 131.8, 2, 1.05); T.pon(PARAGUAS(), { ...tin, x: -40, s: 134.4, e: 0.7, ang: 16, ancho: 0.12 }); T.pon(ROSA(), { ...tin, x: -60, s: 120.6, e: 0.72, ang: 24, ancho: 0.12 });
  nota('ya se nos ocurrirá', 16, 240, 0, 1.3); nota('Sigue al dorso', 8, 251.2, 0, 1.0); nota('Sigue al dorso', 50.6, 104.4, 0, 0.8, { alto: 0.8 });
  T.texturas(); aguada(S, vista, M); densidades(S, T, vista); const u = vista.u; u.uRayas.value = T.tRayas; u.uPuntos.value = T.tPuntos; u.uCeldas.value = T.tCel; u.uAvance.value = T.tAv; u.uRayasT.value.set(T.W, T.H, T.m); vista.alPintar = r => { if (T.suben.length) T.sube(r); }; S.alAcabar(() => { for (const t of [T.tRayas, T.tPuntos, T.tCel, T.tAv, u.uDibujo.value, u.uAguada.value]) t.dispose(); }); return D;
}
/** Curvas de nivel de unas nieblas inventadas, por cuadrados que marchan. */
function niveles(r, libre) {
  const N = 300, H = Math.round(N * ANCHO / LARGO), W = N + 1, h = new Float32Array(W * (H + 1)), bl = Array.from({ length: 11 }, () => [r() * 150, r() * H / 2, 9 + r() * 16, (r() < 0.7 ? 1 : -1) * (0.6 + r() * 0.7)]), sal = [];
  for (let y = 0; y <= H; y++) for (let x = 0; x <= N; x++) { const X = x / 2, Y = y / 2; let q = 0; for (const [a, b, c, k] of bl) q += k * Math.exp(-((X - a) ** 2 + (Y - b) ** 2) / (c * c) * 1.6); h[y * W + x] = q * 5 + 0.55 * Math.sin(X * 0.33 + Y * 0.2) + 0.4 * Math.sin(Y * 0.55 - X * 0.12); }
  for (let y = 0; y < H; y++) for (let x = 0; x < N; x++) { const a = h[y * W + x], b = h[y * W + x + 1], c = h[(y + 1) * W + x + 1], d = h[(y + 1) * W + x], lo = Math.ceil(Math.min(a, b, c, d)), hi = Math.floor(Math.max(a, b, c, d)); for (let l = lo; l <= hi; l++) { if (l < 1 && l > -2) continue; const p = [], en = (u, v, x0, y0, x1, y1) => { if (u < l !== v < l) { const k = (l - u) / (v - u); p.push(deUV((x0 + (x1 - x0) * k) / N, (y0 + (y1 - y0) * k) / H)); } }; en(a, b, x, y, x + 1, y); en(b, c, x + 1, y, x + 1, y + 1); en(c, d, x + 1, y + 1, x, y + 1); en(d, a, x, y + 1, x, y); for (let i = 0; i + 1 < p.length; i += 2) if (libre((p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2, 0.2)) sal.push([p[i], p[i + 1]]); } }
  return sal;
}
/** Las aguadas del derecho: manchas de acuarela con su cerco. Por el reverso se ven al trasluz. */
function aguada(S, vista, M) {
  const W = 1024, H = Math.round(W * ANCHO / LARGO), r = S.azar('aguada'), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); const k = W / LARGO;
  const mancha = (x, s, R, color, fuerza, capas = 7, irregular = 0.16) => { const [u, v] = aUV(x, s), X = u * W, Y = v * H, base = Array.from({ length: 26 }, () => 1 + (r() - 0.5) * irregular); g.fillStyle = color; for (let i = 0; i < capas; i++) { g.globalAlpha = fuerza / capas; g.beginPath(); const e = 0.94 + r() * 0.12; for (let j = 0; j <= 104; j++) { const a = j / 104 * TAU, q = j / 4 % 26, a0 = base[Math.floor(q) % 26], a1 = base[(Math.floor(q) + 1) % 26], z = R * k * e * (a0 + (a1 - a0) * (q % 1) + (r() - 0.5) * irregular * 0.22); g.lineTo(X + Math.cos(a) * z, Y + Math.sin(a) * z); } g.fill(); } g.globalAlpha = fuerza * 0.35; g.strokeStyle = color; g.lineWidth = 1.6; g.stroke(); g.globalAlpha = 1; };
  for (let i = 0; i < 46; i++) { const [x, s] = deUV(r(), r()); mancha(x, s, 8 + r() * 17, ['#b9a6e8', '#e9cf9a', '#a9cfd6', '#e8b9a4', '#c8b4ea', '#f0dcae'][i % 6], 0.42, 9, 0.6); }
  for (const m of M) { mancha(m.x, m.s, m.R, m.c, 0.86, 6, 0.05); mancha(m.x + m.R * 0.24, m.s - m.R * 0.2, m.R * 0.68, m.c, 0.4, 5, 0.12); }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; vista.u.uAguada.value = t;
}
/** Las rayas vistas de lejos: cuánta tinta cae en cada palmo. */
function densidades(S, T, vista) {
  const n = T.dw * T.dh, d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { d[i * 4] = Math.min(255, T.den[0][i] * 255); d[i * 4 + 1] = Math.min(255, T.den[1][i] * 255); d[i * 4 + 3] = 255; } T.den = null; const t = new THREE.DataTexture(d, T.dw, T.dh); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; vista.u.uDibujo.value = T.tDen = t;
}

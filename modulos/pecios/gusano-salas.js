// Las cuatro primeras salas del agujero: el rellano, el armario, el hotel y la caja de cartón. Cada una es un trozo de otro sitio, y se nota en las costuras.
import * as THREE from 'three';
import * as K from './kit.js';
import { mat, tono } from './obra.js';
import * as C from './cosas.js';
import * as M from './rodeo-muebles.js';
import * as P from './gusano-piezas.js';
import { ANCHO, ALTO, RASO, HILO } from './gusano-forro.js';
const { lugar, por, mezcla, topa, une, caja } = K, { PI, sin, cos, tan, abs, max, min, round, sqrt, hypot } = Math, TAU = PI * 2, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export const SALAS = {
  rellano: { x: 0, nombre: 'El rellano', eco: .3 }, armario: { x: 26, nombre: 'Un armario', eco: .02 }, hotel: { x: 52, nombre: 'Un hotel, planta tres y pico', eco: .14 }, carton: { x: 80, nombre: 'Una caja de cartón', eco: .1 },
  fichero: { x: 108, nombre: 'Un fichero', eco: .24 }, nevera: { x: 134, nombre: 'Una nevera', eco: .3 }, calcetines: { x: 160, nombre: 'Donde van los calcetines', eco: .02 }, caja: { x: 200, nombre: 'Lo más hondo, de momento', eco: .5 },
};
export const base = s => lugar(SALAS[s].x, 0, 0);
/** Las puertas de verdad: dónde están en su sala (+Z, hacia dentro) y a cuál dan cuando hay luz. `atajo`: a la última sala con luz. */
export const PUERTAS = [
  { id: 'rellano:0', en: [0, 0, -6.4, 0], a: 'armario:0', texto: 'Abrir el armario' }, { id: 'rellano:1', en: [-3.2, 0, -3.2, PI / 2], a: 'atajo', texto: 'Abrir la puerta zurcida', lado: 1 },
  { id: 'armario:0', en: [0, 0, 0, PI], a: 'rellano:0' }, { id: 'armario:1', en: [0, 0, -7, 0], a: 'hotel:0' }, { id: 'armario:2', en: [1.55, 0, -2.2, -PI / 2], a: 'armario:3', texto: 'Abrir, entre los abrigos' }, { id: 'armario:3', en: [-1.55, 0, -4.9, PI / 2], a: 'armario:2', texto: 'Abrir, entre los abrigos', lado: 1 },
  { id: 'hotel:0', en: [0, 0, 0, PI], a: 'armario:1' }, { id: 'hotel:1', en: [-1.15, 0, -7.4, PI / 2], a: 'carton:0', texto: 'Abrir la 8, que se ha caído' }, { id: 'hotel:2', en: [0, 0, -11, 0], a: 'rellano:1', texto: 'Llamar al ascensor', tipo: 'corre' },
  { id: 'carton:0', en: [-1.5, 0, 0, PI], a: 'hotel:1' }, { id: 'carton:1', en: [3.6, 0, -4.9, -PI / 2], a: 'fichero:0' },
  { id: 'fichero:0', en: [0, 0, 0, PI], a: 'carton:1' }, { id: 'fichero:1', en: [0, 0, -6.4, 0], a: 'nevera:0' }, { id: 'fichero:2', en: [2.2, 0, -1.35, -PI / 2], a: 'calcetines:0', texto: 'Abrir el cajón grande' },
  { id: 'nevera:0', en: [-.6, 0, 0, PI], a: 'fichero:1' }, { id: 'nevera:1', en: [1.1, 0, -5.8, 0], a: 'caja:0', texto: 'Abrir el cajón de la verdura' },
  { id: 'calcetines:0', en: [0, 0, 0, PI], a: 'fichero:2' }, { id: 'calcetines:1', en: [0, 0, -6, 0], a: 'rellano:1' },
  { id: 'caja:0', en: [0, 0, 0, PI], a: 'nevera:1' }, { id: 'caja:1', en: [-5.2, 0, -4.2, 1.15], a: 'rellano:1' }, { id: 'caja:2', en: [3.4, 0, -10.6, -.35], a: 'fondo', texto: 'Abrir la del fondo' },
].map(p => { const [sala, i] = p.id.split(':'), [x, y, z, ry] = p.en; return { lado: -1, tipo: 'gira', texto: 'Abrir la puerta', ...p, sala, i: +i, W: por(base(sala), lugar(x, y, z, 0, ry, 0)) }; });
export const HUECO = (x = 0) => ({ x, ancho: ANCHO, alto: ALTO, curva: .001 });

/** Una flecha puesta en espejo, para que apunte al otro lado, pero con su letrero al derecho. */
function letraDerecha(partes, espejo) { if (espejo) { const u = partes[1][0].attributes.uv; for (let i = 0; i < u.count; i++) u.setX(i, 1 - u.getX(i)); } return partes; }
/** Herramientas de una sala: todo en sus medidas, y con su zona puesta. */
export function taller(S, O, s) {
  const B = base(s), z = { zona: s, choca: false };
  return {
    s, B, pon: (g, m, en, op) => Array.isArray(g) ? O.pon(g, por(B, m?.isMatrix4 ? m : lugar(...(m || []))), { ...z, ...en }) : O.pon(g, m, por(B, en?.isMatrix4 ? en : lugar(...(en || []))), { ...z, ...op }),
    choque: (w, h, d, x, y, q, ry = 0) => S.choque(caja(w, h, d, 0), { en: por(B, lugar(x, y + h / 2, q, 0, ry, 0)) }), malla: (g, en) => S.choque(g, { en: por(B, en || lugar()) }),
    luz: (grupo, x, y, q, color, fuerza, alcance, o = {}) => S.luz({ grupo, x: x + SALAS[s].x, y, z: q, color, fuerza, alcance, radio: .12, ...o }),
    movil: (id, partes, en, o = {}) => S.movil(C.compacta(partes), { en: por(B, en?.isMatrix4 ? en : lugar(...(en || []))), zona: s, id, ...o }), en: (...a) => por(B, lugar(...a)), punto: (x, y, q) => V3(x + SALAS[s].x, y, q),
  };
}
const plano = (w, h, nx = 1, ny = 1) => new THREE.PlaneGeometry(w, h, nx, ny), sec = (w, h) => ({ W: w / 2, alto: () => h });
/** Pared recta de w × h con los huecos de sus puertas. */
export const pared = (w, h, puertas = [], nx = 0, ny = 0) => K.tabique(sec(w, h), puertas, { nx: nx || max(4, round(w / .5)), ny: ny || round(h / .48) });
export const suelo = (w, d, h = 0) => K.en(plano(w, d, round(w / .5), round(d / .5)), 0, h, 0, -PI / 2);
export const techo = (w, d, h) => K.en(plano(w, d, round(w / .5), round(d / .5)), 0, h, 0, PI / 2);

/* ------------------------------------------------------------- rellano */
export function rellano(S, O, T) {
  const t = taller(S, O, 'rellano'), az = S.azar('gusano-rellano'), A = 3.2, H = 5.2, Cz = -3.2, L = 2 * A * tan(PI / 8), muro = (k, x = 0, y = 0, z = 0, rz = 0) => por(lugar(0, 0, Cz, 0, k * PI / 4 + PI, 0), lugar(x, y, z - A, 0, 0, rz));
  const telas = ['#4d4478', '#7a5684', '#35606e', '#84594c', '#564a80', '#42685e', '#774662', '#504c86'];
  for (let k = 0; k < 8; k++) {
    if (k === 0) t.pon(K.panel((u, v) => ({ p: [(u - .5) * L, v * H, -.02], n: [0, 0, 1] }), { u0: 0, u1: 1, v0: 0, v1: 1, nu: 9, grosor: .02, junta: 0, bisel: .001, hueco: { r: .98, s: .5, t: 1.14 / H, n: 40 } }), mat.tela(telas[k]), muro(k));
    else t.pon(pared(L, H, k === 4 || k === 6 ? [HUECO()] : []), mat.tela(telas[k]), muro(k)); if (k !== 0 && k !== 4 && k !== 6) S.choque(caja(L, 2.6, .1, 0), { en: por(t.B, muro(k, 0, 1.3, -.05)) }); else if (k) for (const s of [-1, 1]) S.choque(caja(L / 2 - ANCHO / 2, 2.6, .1, 0), { en: por(t.B, muro(k, s * (L / 4 + ANCHO / 4), 1.3, -.05)) });
    const q = k * PI / 4 + PI / 8, e = [A / cos(PI / 8) * sin(q), Cz + A / cos(PI / 8) * cos(q)], d = s => { const w = (k + (s > 0 ? 1 : 0)) * PI / 4 + s * PI / 2; return [sin(w) * -s * s, 0, cos(w) * -s * s]; }; void d;
    const a = k * PI / 4, b = (k + 1) * PI / 4; t.pon(P.rincon(e, [-cos(a), 0, sin(a)], [cos(b), 0, -sin(b)], .15, H - .1, { paso: .52, l: .2, g: .021 }), lugar());
    const r = f => A / cos(f), sector = (y, giro) => K.superficie((u, v) => { const f = (u - .5) * PI / 4, R = r(f) * v, w = f + a; return [R * sin(w), y, Cz + R * cos(w)]; }, 4, 6, { gira: giro });
    t.pon(sector(0, true), mat.tela(['#8a5a72', '#5a4a86', '#c79a62', '#46707a', '#94505c', '#6f5c96', '#b98052', '#4f7a6a'][k]), lugar(), { choca: true }); t.pon(sector(H, false), mat.tela(tono(telas[(k + 3) % 8], -.12)), lugar());
    t.pon(P.puntadas(5, u => { const R = mezcla(.95, 3.3, u), w = a + PI / 8, p = s => [R * sin(w) + s * .13 * cos(w), s ? -.008 : .034, Cz + R * cos(w) - s * .13 * sin(w)]; return [p(-1), p(0), p(1)]; }, .019), lugar());
  }
  // la boca por la que se ha entrado
  t.pon([[K.superficie((u, v) => { const a = TAU * u; return [1.0 * cos(a), 1.14 + 1.0 * sin(a), v * 1.1]; }, 28, 4, { gira: true }), mat.tela(RASO, { rugosidad: .55 })], [K.en(K.rosquilla(1.02, .075, 44, 9), 0, 1.14, -.02, PI / 2), mat.laton('#c79a50')], [une(...Array.from({ length: 12 }, (_, i) => { const a = TAU * i / 12; return [K.esfera(.028, 9, 6), lugar(1.02 * cos(a), 1.14 + 1.02 * sin(a), -.092)]; })), mat.laton('#e8c88a')]], lugar());
  S.choque(caja(2.7, 3, .1, 0), { en: t.en(0, 1.5, .42) });
  // puertas de adorno, de todas las casas
  const f = (k, x, y, o, rz = 0) => t.pon(P.falsa(o), muro(k, x, y, 0, rz));
  f(1, -.62, 0, { w: .9, h: 2.25, c: '#b24a4a', m: '#5a2f2a' }); f(1, .62, .62, { w: .62, h: .62, estilo: 'caja', c: '#6d7690', m: '#4a5068' }); f(1, .62, .02, { w: .34, h: .4, estilo: 'gatera', c: '#c79a62' }); for (const [i, c] of [[-1, '#7a4fd0'], [0, '#e0a34c'], [1, '#2c7c86']]) f(1, i * .74, 2.72, { w: .52, h: .95, c, estilo: i ? 'cuarterones' : 'ojo' }); f(1, .75, 4.35, { w: .6, h: 1.4, c: '#8fae7a', estilo: 'tablas' }, PI / 2);
  f(2, 0, 0, { w: 2.0, h: 4.3, estilo: 'arco', c: '#5f4a9a', m: '#3a2f5a' }); t.pon(P.falsa({ w: .84, h: 1.85, c: '#8a6ad0', m: '#c79a50' }), muro(2, .28, 0, .03)); t.pon(P.falsa({ w: .4, h: .72, c: '#c4674a', m: '#5a2f2a', estilo: 'cuarterones' }), muro(2, .22, 0, .07)); t.pon(P.falsa({ w: .17, h: .24, c: '#e8c88a', m: '#5a3f2a', estilo: 'gatera' }), muro(2, .2, 0, .11));
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) f(3, (i - 1.5) * .56, .1 + j * .6, { w: .42, h: .46, c: ['#c4674a', '#2c7c86', '#7a4fd0', '#e0a34c', '#8f6a40', '#b24a63', '#5a7a4a'][(i * 3 + j * 5) % 7], m: '#4a3b63', estilo: ['cuarterones', 'ojo', 'caja', 'persiana', 'tablas'][(i + j * 2) % 5] }); f(3, 0, 2.75, { w: 1.5, h: 1.7, estilo: 'persiana', c: '#8fa0b8' });
  f(4, 0, 2.95, { w: .9, h: 1.6, estilo: 'arco', c: '#c4674a' }); f(4, -.92, .3, { w: .32, h: 1.4, estilo: 'tablas', c: '#6f8a5a' }); f(4, .92, .3, { w: .32, h: 1.4, estilo: 'cuarterones', c: '#7a4fd0' });
  f(5, -.55, 0, { w: .95, h: 2.1, estilo: 'ojo', c: '#2c7c86', m: '#c79a50' }); f(5, .72, 0, { w: .7, h: 1.6, estilo: 'tablas', c: '#a87c4a' }); f(5, .15, 4.95, { w: .95, h: 1.95, c: '#b24a63', m: '#5a2f3a' }, PI); f(5, -.98, 2.6, { w: .42, h: .9, estilo: 'gatera', c: '#e0a34c' });
  f(6, 0, 2.95, { w: 1.3, h: 1.5, estilo: 'ojo', c: '#6d5aa8' }); f(6, .95, .4, { w: .3, h: 1.1, estilo: 'cuarterones', c: '#c4674a' });
  f(7, -.6, 0, { w: .85, h: 2.0, estilo: 'tablas', c: '#5a7a4a' }); f(7, .6, .9, { w: .85, h: 1.15, estilo: 'persiana', c: '#c9a46a' }); f(7, .1, 2.9, { w: .75, h: 1.55, c: '#e0a34c' }); t.pon([[une(caja(1.2, .06, .4, .01), ...Array.from({ length: 7 }, (_, i) => [caja(.022, .42, .022, .004), lugar(-.57 + i * .19, .24, .185)]), [caja(1.2, .035, .04, .006), lugar(0, .46, .185)]), mat.madera('#4a3b63')]], muro(7, .1, 2.86, .2)); f(0, 0, 2.9, { w: .8, h: 1.6, c: '#7a4fd0', estilo: 'arco' }); f(0, -.95, 3.1, { w: .4, h: .7, c: '#8fae7a' }); f(0, .95, 3.4, { w: .4, h: .7, c: '#c4674a', estilo: 'ojo' });
  // el techo es el suelo de otro
  const ar = y => por(lugar(0, H, Cz), lugar(0, y, 0, PI, 0, 0)); t.pon(C.trenzada(.9, ['#8fd6e6', '#2c7c86', '#e9e6ef', '#5a8fb0'], .15), por(ar(0), lugar(1.35, .002, .3))); t.pon(C.taburete(.46, .17, '#e0a34c'), por(ar(0), lugar(1.7, 0, .75, 0, .4))); t.pon(C.maceta(az, { r: .13, h: .2, hojas: 8, alto: .5 }), por(ar(0), lugar(-1.5, 0, 1.2))); t.pon(P.falsa({ w: .8, h: 1.7, c: '#2c7c86', m: '#c79a50', estilo: 'cuarterones' }), por(ar(0), lugar(-1.4, -.004, -.4, -PI / 2, .3)));
  // en medio, la alfombra, la mesa del carrete y un poste con flechas que ayudan lo justo
  t.pon(C.trenzada(.96, ['#e8b45c', '#7a4fd0', '#f0e6d2', '#c4674a', '#2c7c86'], .12), lugar(0, .002, Cz)); t.pon(C.mesaRedonda(.34, .7, '#a87f5e', '#c9a067'), lugar(.75, 0, Cz + .7)); S.choque(K.cilindro(.36, .72, 12), { en: t.en(.75, 0, Cz + .7) });
  const poste = [-1.55, Cz + 1.35]; t.pon([[une([K.cilindro(.16, .05, 18), lugar()], K.palo([0, .04, 0], [0, 2.02, 0], .028, 9), [K.esfera(.045, 10), lugar(0, 2.05, 0)]), mat.madera('#6b4a3a')]], lugar(poste[0], 0, poste[1])); S.choque(K.cilindro(.09, 2, 8), { en: t.en(poste[0], 0, poste[1]) }); T.flechas.forEach((l, i) => t.pon(letraDerecha(M.flecha(l), i % 2), lugar(poste[0], 1.86 - i * .17, poste[1], 0, [-1.05, 2.3, .55, 4.1][i], [0, .04, -.03, .02][i], [i % 2 ? -.9 : .9, .9, 1]), {}));
  // la lámpara: un hilo larguísimo y una bombilla que alguien dejó encendida
  const g = [0, 2.62, Cz]; t.pon([[une(K.palo([0, H, Cz], [0, g[1] + .03, Cz], .006, 5), [K.cilindro(.06, .04, 14), lugar(0, H - .04, Cz)], [P.capuchon(), lugar(0, g[1] - .014, Cz)]), mat.goma('#3a3344')], [K.en(K.torno([[.27, 0], [.274, .004], [.07, .13], [.05, .14], [.045, .13], [.262, .004], [.27, 0]], 32), 0, g[1] - .14, Cz), mat.chapa('#7a4fd0')]], lugar());
  t.pon(plano(.3, .4, 2, 2), T.pilas, muro(4, -.9, 2.05, .004, .04), { sombra: false }); t.luz('luz', 0, 2.36, Cz, '#ffd9a4', 2.9, 9); t.luz('luz', 0, 4.4, Cz, '#ffcf9a', .7, 5); t.luz('sala', 0, 1.6, .55, '#7fd8f0', 1.1, 6, { radio: .6 }); t.luz('luz', 0, 1.6, .6, '#7fd8f0', .8, 5, { radio: .6 });
  return { gancho: V3(g[0], g[1], g[2]), carrete: [.75, .7, Cz + .7], nota: lugar(.98, .7015, Cz + .52, -PI / 2, -.5), poste };
}

/** Una sala de cuatro paredes: x de −W a W, z de 0 a −D. puertas: por pared, dónde caen (x en `s` y `n`; z en `e` y `o`). */
export function cuarto(t, { W, D, H, m, puertas = {} }) {
  const P0 = { s: [2 * W, [0, 0, 0, 0, PI], x => -x], n: [2 * W, [0, 0, -D], x => x], e: [D, [W, 0, -D / 2, 0, -PI / 2], q => q + D / 2], o: [D, [-W, 0, -D / 2, 0, PI / 2], q => -D / 2 - q] };
  for (const k of ['s', 'n', 'e', 'o']) { const [w, en, f] = P0[k], mt = m[k] || m.pared; if (mt) t.pon(pared(w, H, (puertas[k] || []).map(q => HUECO(f(q))).sort((a, b) => a.x - b.x)), mt, lugar(...en), { choca: true }); }
  if (m.suelo) t.pon(suelo(2 * W, D), m.suelo, lugar(0, 0, -D / 2), { choca: true }); if (m.techo) t.pon(techo(2 * W, D, H), m.techo, lugar(0, 0, -D / 2), { choca: true });
  return { W, D, H, en: (k, a, y = 0, z = 0, rz = 0) => por(lugar(...P0[k][1]), lugar(P0[k][2](a), y, z, 0, 0, rz)) };
}
/** Las cuatro esquinas de arriba abajo, cosidas. */
export const esquinas = (t, W, D, H, o) => { for (const [x, z] of [[-W, 0], [W, 0], [W, -D], [-W, -D]]) t.pon(P.rincon([x, z], [-Math.sign(x), 0, 0], [0, 0, z ? 1 : -1], .1, H - .06, o), lugar()); };

/* ------------------------------------------------------------- armario */
export function armario(S, O, T) {
  const t = taller(S, O, 'armario'), az = S.azar('gusano-armario'), W = 1.55, D = 7, H = 2.72, nogal = '#6b4630', q = cuarto(t, { W, D, H, m: { pared: mat.madera('#7d573c'), suelo: mat.madera('#5a3b2a'), techo: mat.madera('#553726'), s: mat.madera(nogal), n: mat.madera(nogal) }, puertas: { s: [0], n: [0], e: [-2.2], o: [-4.9] } }); esquinas(t, W, D, H, { l: .13, g: .015, c: '#e8b45c' });
  // listones, barras y baldas
  for (const s of [-1, 1]) {
    const zp = s > 0 ? -2.2 : -4.9, libre = z => abs(z - zp) > .74, x = s * 1.2; for (let i = 0; i <= 7; i++) { const z = -.03 - i * .99; if (abs(z - zp) > .72) t.pon(caja(.03, H, .05, .006), mat.madera(nogal), [s * (W - .012), H / 2, z]); }
    t.pon(K.palo([x, 1.86, -.02], [x, 1.86, -D + .02], .016, 8), mat.laton('#c79a50')); t.pon(caja(.62, .028, D - .02, .006), mat.madera('#8a6045'), [s * (W - .31), 2.06, -D / 2]); for (const z of [-.02, -D + .02]) t.pon(K.cilindro(.034, .02, 12), mat.laton('#c79a50'), [x, 1.86, z, z < -1 ? PI / 2 : -PI / 2]);
    // los abrigos: de todos los largos y para toda clase de hombros
    const col = ['#7a4fd0', '#8a5a3c', '#2c7c86', '#b24a63', '#e0a34c', '#4f5a78', '#5a7a4a', '#d8c9b4', '#94505c', '#3a4f86', '#c4674a', '#6f5c96', '#2e2c38', '#a8b8c8'], cue = ['alto', 'solapa', 'pelo', 'solapa', 'nada']; let n = 0;
    for (let z = -.34; z > -D + .3; z -= .235 + .05 * az()) {
      if (!libre(z)) continue; const o = { c: col[(n * 5 + (s > 0 ? 0 : 3)) % col.length], forroC: col[(n * 3 + 6) % col.length], largo: .78 + .42 * az(), w: .4 + .1 * az(), g: .14 + .06 * az(), mangas: [2, 2, 3, 2, 4, 2, 2][n % 7], cuello: cue[n % 5], botones: n % 3 ? 3 : 0, cinto: n % 4 === 1, f: az() }; n++;
      const giro = (az() - .5) * .34 + (abs(z - zp) < 1.05 ? .45 * Math.sign(z - zp) * s : 0); if (n % 9 === 4) t.pon(C.mueve(P.capa(o.c), 0, 0, -.07), lugar(x, 1.8, z, 0, giro)); else if (n % 9 === 7) t.pon([...P.percha(), ...P.bufanda(o.c, o.forroC)], lugar(x, 1.862, z, 0, giro)); else t.pon(P.abrigo(o), lugar(x, 1.862, z, 0, giro + (s > 0 ? PI : 0)));
    }
    for (const [a, b] of s > 0 ? [[0, 1.46], [2.94, D]] : [[0, 4.16], [5.64, D]]) t.choque(.5, 1.9, b - a, s * 1.3, 0, -(a + b) / 2);
  }
  // encima, sombreros y sombrereras; debajo, los zapatos de quien sea
  const alto = 2.075; t.pon(P.cajaSombrero('#d9c3ea', '#7a4fd0', .21, .2), lugar(-1.27, alto, -.6)); t.pon(P.cajaSombrero('#f0d9b8', '#c4674a', .18, .16), lugar(-1.27, alto + .2, -.62, 0, .3)); t.pon(P.cajaSombrero('#bfe0e2', '#2c7c86', .23, .22), lugar(1.26, alto, -1.0)); t.pon(P.casco(), lugar(1.26, alto, -5.4, 0, -PI / 2)); t.pon(M.maleta([]), lugar(-1.26, alto, -3.0, 0, PI / 2)); t.pon(M.sombrero('#8a5a3c'), lugar(1.28, alto - .007, -3.6)); t.pon(P.gorro('#c4674a', '#f0e6d2'), lugar(1.24, alto, -4.3)); t.pon(P.cajaSombrero('#e9e6ef', '#94505c', .2, .3), lugar(-1.28, alto, -6.3)); t.pon(P.gorro('#8f6fc0', '#ffd08a'), lugar(-1.25, alto, -1.95, 0, PI / 2));
  for (const [s, z, c, r] of [[1, -.7, '#7a4fd0', 0], [1, -3.6, '#8a5a3c', .1], [1, -5.6, '#2e2c38', -.1], [-1, -1.1, '#b24a63', 0], [-1, -2.6, '#5a7a4a', .15], [-1, -6.2, '#c79a50', 0]]) for (const d of s < 0 && z === -2.6 ? [-.26, -.13, 0, .13, .26] : [-.075, .075]) t.pon(P.botin(c, 1.2), lugar(s * .98, 0, z + d, 0, -s * PI / 2 + r));
  // la barra de en medio, con la única percha libre de la galaxia
  const g = V3(0, 2.2, -3.5), yb = 2.308, zb = g.z - .02; t.pon([[une(K.palo([-W, yb, zb], [W, yb, zb], .016, 8), ...[-1, 1].map(s => [K.cilindro(.036, .014, 14), lugar(s * W, yb, zb, 0, 0, s * PI / 2)]), ...[-1, 1].map(s => K.palo([s * .16, yb, zb], [s * .16, yb + .12, zb + .013], .0055, 6))), mat.laton('#c79a50')]], lugar(), { sombra: false }); t.pon(C.mueve(P.percha('#e0a34c', .44), 0, yb + .002, zb, 0, PI / 2), lugar(), { sombra: false }); t.pon([[une(tabla(.5, .15, 0, 0, 0, .012)), mat.madera('#8a6045')], [K.en(plano(.47, .125, 2, 1), 0, 0, .0125), T.libre]], lugar(0, yb + .166, zb + .021, .12), { sombra: false });
  t.pon([[une(tabla(.86, .3, 0, 0, 0, .014)), mat.madera('#8a6045')], [K.en(plano(.82, .26, 3, 1), 0, 0, .0145), T.abrigos]], lugar(-W + .02, 2.42, -1.3, 0, PI / 2)); t.pon(plano(.24, .32, 1, 2), T.tintoreria, lugar(.86, 1.62, -D + .005, 0, 0, -.05), { sombra: false });
  t.luz('luz', 0, 1.98, g.z, '#ffce94', 2.9, 8); t.luz('sala', 0, 1.3, -.8, '#8a78c8', .55, 5, { radio: .3 }); t.luz('sala', 0, 1.2, -6.0, '#7fa8d4', .5, 5, { radio: .3 });
  return { gancho: g, gira: 0, bolsillos: [t.punto(.98, 1.15, -.95), t.punto(-.98, 1.1, -2.05), t.punto(.98, 1.1, -5.0)], sombreros: [[1.24, alto, -.35], [-1.26, alto, -4.1], [1.24, alto, -6.0], [-1.26, alto, -5.4], [-1.24, alto, -2.2]] };
}
const tabla = (w, h, x, y, z, g = .02, b = .006) => [caja(w, h, g, b), lugar(x, y, z + g / 2)];

/* --------------------------------------------------------------- hotel */
export function hotel(S, O, T) {
  const t = taller(S, O, 'hotel'), az = S.azar('gusano-hotel'), W = 1.15, D = 11, H = 2.72, cob = '#4a2436', oro = mat.laton('#c79a50'), z8 = -7.4;
  const q = cuarto(t, { W, D, H, m: { s: mat.tela('#6a2f4a'), n: mat.madera(cob), e: null, o: null, techo: mat.mate('#cbbfae') }, puertas: { s: [0], n: [0] } }); esquinas(t, W, D, H, { l: .12, g: .014 });
  // moqueta, por piezas de dibujo; paredes de zócalo y papel
  for (let i = 0; i < 10; i++) for (const s of [-1, 1]) t.pon(plano(1.15, 1.1, 3, 3), T.moqueta, lugar(s * .575, 0, -.55 - i * 1.1, -PI / 2, 0, s > 0 ? 0 : PI), { choca: true });
  for (const s of [-1, 1]) {
    const en = (z, y = 0, off = 0) => lugar(s * (W - off), y, z, 0, -s * PI / 2, 0), tapa = s < 0 ? z => abs(z - z8) < .555 : () => false; let a = 0; const cortes = s < 0 ? [[0, -z8 - ANCHO / 2], [-z8 + ANCHO / 2, D]] : [[0, D]]; for (const [d, e] of cortes) { const n = round((e - d) / 1.1), l = (e - d) / n; for (let i = 0; i < n; i++) { const z = -(d + (i + .5) * l); t.pon(plano(l, 1.72, 3, 4), T.papelPared, en(z, .98 + .86), { choca: true }); t.pon(tabla(l - .004, .94, 0, .49, 0, .022, .008)[0], mat.madera(cob), en(z, .49, .011), { choca: true }); t.pon(caja(l * .8, .62, .014, .01), mat.madera(tono(cob, .2)), en(z, .5, .027)); } }
    if (s < 0) t.pon(plano(ANCHO, H - ALTO, 2, 2), mat.tela('#6a2f4a'), en(z8, (H + ALTO) / 2)); for (const [y, h, g, m] of [[.99, .05, .035, mat.madera('#6b3a4c')], [.06, .12, .03, mat.madera('#3a1c2a')], [H - .05, .1, .05, mat.madera('#6b3a4c')]]) for (const [d, e] of y > 2 ? [[0, D]] : cortes) t.pon(K.barrido([[s * (W + .003 - g / 2), y, -d - .001], [s * (W + .003 - g / 2), y, -(d + e) / 2], [s * (W + .003 - g / 2), y, -e + .001]], K.rect(g, h, .008, 1), { arriba: [0, 1, 0] }), m, lugar()); void a; void tapa;
    const puertas = s > 0 ? [[-1.35, 0], [-3.6, 1], [-6.2, 2], [-9.3, 3]] : [[-2.4, 4], [-4.9, 5], [-9.6, 6]]; for (const [z, i] of puertas) { t.pon(P.falsa({ w: .86, h: 2.04, c: ['#6e2440', '#5a2f6a', '#6e2440', '#2f5a5a', '#6e2440', '#7a4a2a', '#6e2440'][i], m: '#3a1c2a' }), en(z, 0, .03)); t.pon([[une(tabla(.2, .12, 0, 0, 0, .008, .003)), oro], [K.en(plano(.185, .105), 0, 0, .0085), T.numeros[i]]], en(z, 1.62, .068)); if (T.pomos[i]) t.pon(plano(.1, .25, 1, 1), { ...T.pomos[i], dosCaras: true }, por(en(z, .86, .115), lugar(.345, 0, 0, 0, 0, .04)), { sombra: false }); }
    for (const z of s > 0 ? [-2.5, -7.8, -10.3] : [-1.1, -3.6, -6.15]) t.pon(P.aplique(), en(z, 1.7), { luzPropia: 'luz' });
  }
  t.pon(P.aplique(false), lugar(W, 1.7, -4.9, 0, -PI / 2, 0)); const g = V3(W - .13, 2.1, -4.9); t.pon(P.ganchoPared(.13), lugar(W, g.y + .0335, g.z - .0075, 0, -PI / 2, 0));
  // artesonado, y letreros que se contradicen
  for (let i = 1; i < 10; i++) t.pon(caja(2 * W, .07, .09, .012), mat.madera('#6b3a4c'), [0, H - .03, -i * 1.1]); t.pon([[caja(.62, .2, .05, .01), mat.chapa('#2f6a5a')], [K.en(plano(.58, .16, 2, 1), 0, 0, .0262), { ...T.salida }], [K.en(plano(.58, .16, 2, 1), 0, 0, -.0262, 0, PI), { ...T.salida }], [une(...[-.2, .2].flatMap(x => [K.palo([x, .09, 0], [x, .438, 0], .006, 5), [K.cilindro(.02, .01, 10), lugar(x, .43, 0)]])), oro]], lugar(0, 2.28, -5.9));
  t.pon([[une(K.torno([[.17, 0], [.175, .012], [.16, .03], [0, .03]], 24)), oro], [K.en(plano(.26, .13, 1, 1), 0, .0315, 0, -PI / 2), T.planta]], lugar(.0, 2.42, -D + .002, PI / 2)); t.pon([[une(...[-1, 1].map(s => [K.cilindro(.026, .02, 14), lugar(0, s * .055, 0, PI / 2)])), mat.luz('#ffe2b0', 1.1)], [caja(.09, .24, .012, .004), oro]], lugar(.78, 1.12, -D + .008));
  // lo que hay en cualquier pasillo de hotel, y lo que no
  t.pon([[une([K.cilindro(.21, .02, 20), lugar(0, .74, 0)], [K.cilindro(.03, .74, 10), lugar()], [K.cilindro(.16, .02, 18), lugar()]), mat.madera('#6b3a4c')]], lugar(-.86, 0, -.55)); S.choque(K.cilindro(.2, .75, 10), { en: t.en(-.86, 0, -.55) }); t.pon(P.timbre(), lugar(-.86, .761, -.55)); t.pon([[plano(.17, .22, 1, 1), T.recepcion], [K.en(caja(.17, .22, .004, 0), 0, 0, -.0025), mat.papel('#efe6d2')]], lugar(-.95, .878, -.68, -.12, .5), { sombra: false }); t.pon(caja(.11, .018, .05, .004), mat.madera('#4a2f22'), [-.95, .768, -.68, 0, .5]);   // la tarjeta, de pie en su taco
  for (const [x, z, i] of [[.93, -1.75, 0], [.86, -1.83, 1], [.96, -1.93, 2], [.84, -1.99, 3], [.93, -2.09, 4]]) t.pon(P.botin('#8a5a3c', 1.15), lugar(x - .02, 0, z, 0, PI / 2 + (i - 2) * .07)); t.pon([[K.chapa([[.35, .24], [-.35, .24], [-.35, -.24], [.35, -.24]], .03, { b: .008, huecos: [[[.3, .19], [-.3, .19], [-.3, -.19], [.3, -.19]]] }), oro], [K.en(plano(.6, .38, 3, 2), 0, 0, .008), T.cuadro]], lugar(-W + .004, 1.72, -8.75, 0, PI / 2)); t.pon(C.maceta(az, { r: .16, h: .3, hojas: 9, alto: .75, c: '#c79a50' }), lugar(.9, 0, -10.6)); S.choque(K.cilindro(.17, .5, 10), { en: t.en(.9, 0, -10.6) });
  for (const [z, l] of [[-1.1, -1], [-3.6, -1], [-6.15, -1], [-2.5, 1], [-7.8, 1], [-10.3, 1]]) t.luz('luz', l * (W - .26), 1.92, z, '#ffd2a0', .5, 4.2); t.luz('luz', W - .2, 1.9, -4.9, '#ffce94', 1.9, 7.5); t.luz('sala', 0, 2.3, -10.3, '#7fd8c0', .5, 6, { radio: .3 }); t.luz('sala', 0, 2.2, -5.9, '#8fe0b8', .42, 5, { radio: .25 }); t.luz('sala', 0, 1.6, -.6, '#9a78c8', .4, 5, { radio: .3 });
  return { gancho: g, gira: PI / 2, timbre: t.punto(-.86, .8, -.55), cuadro: t.punto(-W + .05, 1.72, -8.75), zapatos: t.punto(.9, .1, -1.92), sitios: [[-.72, 0, -3.1, .1], [.7, 0, -8.6, -.05], [-.7, 0, -10.0, .0]], campana: [[.78, 0, -4.35], [-.8, 0, -5.75], [.8, 0, -6.95]] };
}

/* ------------------------------------------------------ caja de cartón */
/** Paladas de cacahuetes de embalar: cada uno cae hasta dar con el suelo o con los que ya están, y de varias posturas se queda con la más baja. tipos: [largo, grueso]; montones: [x, z, cuántos, radio]. */
function palada(az, tipos, montones, { palos, cosas, x: X, z: [Z0, Z1] }) {
  const puestos = [...palos], sale = [], geo = tipos.map(([l, r]) => P.cacahuete(l, r)), alma = tipos.map(([l, r]) => [[-.5, -.1, .95], [-.28, .12, .85], [-.12, .06, .8], [.02, -.01, .78], [.14, -.07, .8], [.28, -.12, .85], [.5, .1, .95]].map(([a, b, k]) => [V3(a * l - (abs(a) > .4) * Math.sign(a) * r * .75, 0, b * l), r * k]));
  for (const [x0, z0, n, R] of montones) for (let i = 0; i < n; i++) {
    const t = (i * 2 + n) % tipos.length; let mejor = null, a = 0, d = 0;
    for (let k = 0; k < 24; k++) {
      if (k % 8 === 0) { if (mejor) break; a = az() * TAU; d = R * sqrt(az()); }
      const x = x0 + d * cos(a) + (az() - .5) * .1 * (R > 0), z = z0 + d * sin(a) + (az() - .5) * .1 * (R > 0), giro = [k % 4 ? (az() - .5) * 1.2 : 0, az() * TAU, k % 4 ? (az() - .5) * 1.2 : 0], G = lugar(0, 0, 0, ...giro), o = alma[t].map(([p, r]) => [p.clone().applyMatrix4(G), r]); let y = 0;
      if (o.some(([p, r]) => abs(x + p.x) > X - r || z + p.z < Z0 + r || z + p.z > Z1 - r || cosas.some(([cx, cz, cr]) => hypot(x + p.x - cx, z + p.z - cz) < cr + r))) continue;
      for (const [p, r] of o) { y = max(y, r - p.y); for (const [q, s] of puestos) { const h = (x + p.x - q.x) ** 2 + (z + p.z - q.z) ** 2, D = (r + s) * .95; if (h < D * D) y = max(y, q.y + sqrt(D * D - h) - p.y); } }
      if (y < .42 && (!mejor || y < mejor.y - .01)) mejor = { x, y, z, giro, o };
    }
    if (mejor) { const { x, y, z, giro, o } = mejor; for (const [p, r] of o) puestos.push([p.add(V3(x, y, z)), r]); sale.push([geo[t], lugar(x, y, z, ...giro)]); }
  }
  return sale;
}
export function carton(S, O, T) {
  const t = taller(S, O, 'carton'), az = S.azar('gusano-carton'), W = 3.6, D = 7.2, H = 5.2, kraft = mat.papel('#b98a5c'), q = cuarto(t, { W, D, H, m: { pared: kraft, suelo: mat.papel('#a97c50'), e: mat.papel('#bd8f62'), n: mat.papel('#b08256') }, puertas: { s: [-1.5], e: [-4.9] } });
  // precinto en el suelo y en los rincones; solapas arriba, y por la rendija, la luz de fuera
  const pre = mat.liso('#c79a5c', { rugosidad: .16, translucido: .15 }); t.pon(plano(.55, D, 2, 14), pre, lugar(.3, .004, -D / 2, -PI / 2), { sombra: false }); for (const [x, z, r] of [[W - .004, -1.2, -PI / 2], [-W + .004, -5.0, PI / 2]]) t.pon(plano(1.2, .5, 3, 2), pre, lugar(x, 3.9, z, 0, r, .04), { sombra: false });
  const sol = (x0, x1, z0, z1, y0, rx, rz, c) => t.pon(K.caja(x1 - x0, .05, z1 - z0, .01), mat.papel(c), lugar((x0 + x1) / 2, y0, (z0 + z1) / 2, rx, 0, rz)); sol(-W, -.35, -D, 0, H + .22, 0, .14, '#ad8054'); sol(.35, W, -D, 0, H + .3, 0, -.18, '#a87a4e'); sol(-W, W, -1.7, 0, H + .02, .02, 0, '#b38659'); sol(-W, W, -D, -D + 1.6, H + .02, -.03, 0, '#b38659'); t.pon(plano(1.5, D, 2, 8), mat.luz('#ffd9a0', 1.6), lugar(0, H + 1.5, -D / 2, PI / 2));
  for (const s of [-1, 1]) t.pon(plano(2.4, .9, 6, 3), s > 0 ? T.arriba : T.fragil, por(q.en(s > 0 ? 'n' : 'o', s > 0 ? 0 : -2.2, 3.6, .004), lugar(0, 0, 0, 0, 0, s * .02)), { sombra: false }); t.pon(plano(1.25, .85, 3, 2), T.envio, q.en('s', 1.6, 2.7, .005, .03), { sombra: false }); t.pon(plano(1.5, 1.2, 4, 3), T.solDibujado, q.en('o', -5.0, 2.1, .004, -.02), { sombra: false });
  // los trastos, del tamaño que tienen cuando uno mide lo que un soldadito
  t.pon(P.cerillas(T.cerillas), lugar(-.55, 0, -2.55, 0, .12)); S.choque(caja(1.36, .33, .86, 0, { apoyada: true }), { en: t.en(-.55, 0, -2.55, 0, .12) }); const tomos = [[1.7, .34, 1.25, '#7a4fd0', .08], [1.55, .34, 1.1, '#2c7c86', -.1]], cz = -3.72; [['#7a4fd0', 0, .66, .05], ['#c4674a', 0, .99, -.12]].forEach(([c, y, h, r], i) => { void y; const w = i ? 1.15 : 1.75, d = i ? .95 : 1.3, y0 = i ? .66 : 0, n = i ? 1 : 2; for (let k = 0; k < n; k++) { const cc = i ? c : ['#5a3f8c', '#2c7c86'][k]; t.pon(P.tomo(w - .08 * k, .33, d - .04 * k, cc), lugar(0, y0 + k * .33, cz - (i ? .12 : 0), 0, r + k * .07)); S.choque(caja(w - .08 * k, .33, d - .04 * k, 0, { apoyada: true }), { en: t.en(0, y0 + k * .33, cz - (i ? .12 : 0), 0, r + k * .07) }); } void h; }); void tomos;
  const lapiz = lugar(-W + .28, .16, -5.709, 0, PI / 2 - .1, -PI / 2 + 1.05); // de pie en el rincón, con la punta en la pared del fondo
  t.pon(P.dado(.72), lugar(2.3, 0, -2.5, 0, .5)); S.choque(caja(.72, .72, .72, 0, { apoyada: true }), { en: t.en(2.3, 0, -2.5, 0, .5) }); t.pon(P.lapiz(3.0, .11), lapiz); t.pon(P.canica(.36), lugar(1.7, .36, -6.2)); S.choque(K.esfera(.36, 10), { en: t.en(1.7, .36, -6.2) }); t.pon(P.cinta(.8, .4), lugar(-2.3, .0, -4.9)); S.choque(K.cilindro(.8, .4, 16), { en: t.en(-2.3, 0, -4.9) }); t.pon(P.botonG(.46, '#b24a63'), lugar(W - .1, .46, -3.1, 0, -PI / 2, .3)); t.pon(P.dedal(.78), lugar(-2.75, 0, -1.4)); S.choque(K.cilindro(.4, .78, 14), { en: t.en(-2.75, 0, -1.4) }); t.pon(P.ovillo(.52, '#c4674a'), lugar(2.75, .52, -.95)); S.choque(K.esfera(.52, 10), { en: t.en(2.75, .52, -.95) });
  // cacahuetes de embalar, a paladas en los rincones, y alguno que ha rodado
  const pon = palada(az, [[.34, .075], [.38, .08], [.3, .085]], [[-2.7, -6.6, 21, .62], [2.9, -6.75, 13, .42], [3.05, -2.0, 7, .3], [-.4, -6.7, 7, .34], [-3.05, -2.9, 7, .3], [1.2, -1.4, 1, 0], [-.9, -5.4, 1, 0], [1.1, -5.0, 1, 0]], { palos: Array.from({ length: 26 }, (_, i) => [V3(0, i * .12, 0).applyMatrix4(lapiz), .11]), cosas: [[-2.3, -4.9, .8], [1.7, -6.2, .36], [2.75, -.95, .52], [-2.75, -1.4, .4]], x: W - .1, z: [-D + .1, -.1] });
  t.pon(une(...pon), mat.mate('#f0e6d8', { translucido: .25 }), lugar());
  // plástico de burbujas: no hay quien pase de largo
  const bur = [], bw = [1.95, -4.15]; for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) bur.push([K.torno([[.085, 0], [.078, .034], [.045, .056], [0, .062]], 10, { arista: 180 }), lugar(bw[0] + (i - 4) * .19 + (j % 2) * .095, .012, bw[1] + (j - 3) * .165)]); t.pon([[une(...bur, [K.en(plano(1.85, 1.2, 4, 3), 0, .01, 0, -PI / 2), lugar(bw[0] + .04, 0, bw[1])]), mat.liso('#cfe6ee', { rugosidad: .1, translucido: .5 })]], lugar());
  // el gancho: el precinto que aún une las dos solapas, y la tira que se ha soltado, con una anilla en la punta
  const g = V3(.02, 3.46, cz - .1), ya = g.y + .0785, izq = x => 5.392 + (x + 1.975) * .1409, der = x => 5.4716 - (x - 1.975) * .182, arriba = 5.68; // por debajo de cada solapa, pegado
  const pasa = Array.from({ length: 19 }, (_, i) => { const x = mezcla(-.95, .95, i / 18), k = (x + .37) / .74; return V3(x, x < -.36 ? izq(x) : x > .36 ? der(x) : mezcla(izq(-.36), der(.36), k) - .018 * sin(PI * k), 0); });
  t.pon([[une(K.superficie((u, v) => [.1 * (u - .5) + .02 * sin(v * 5) * (1 - v), mezcla(ya + .012, arriba, v), .05 * sin(v * 7) * (1 - v)], 2, 14), K.superficie((u, v) => { const p = pasa[round(u * 18)]; return [p.x - g.x, p.y, (.5 - v) * .24]; }, 18, 1)), { ...pre, dosCaras: true }], [K.en(K.rosquilla(.045, .008, 16, 6), 0, ya, 0, PI / 2), mat.laton()]], lugar(g.x, 0, g.z));
  t.luz('sala', 0, H + .9, -D / 2, '#ffcf96', 2.6, 11, { cono: [.45, 1.15], hacia: [0, -1, 0], radio: .5 }); t.luz('sala', 0, 3.6, -3.4, '#b98a9a', .42, 8, { radio: .6 }); t.luz('luz', g.x, g.y - .22, g.z, '#ffd9a4', 3.2, 9.5); S.haz?.({ largo: 6.2, radio0: .27, radio1: 1.7, color: '#ffd9a0', fuerza: .16, cae: .9 }, { en: t.en(0, H + .75, -D / 2, -PI / 2), zona: 'carton' });
  return { gancho: g, gira: PI / 2, burbujas: t.punto(bw[0], .1, bw[1]), caballete: t.punto(0, .4, cz), sitios: [[-1.9, .0, -3.3, .4], [2.5, 0, -5.6, 2], [1.0, 0, -.9, -1]], ficha: [[.95, .0, -2.6], [-1.0, 0, -6.2], [2.2, 0, -3.4]] };
}

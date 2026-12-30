// Muebles y cacharros propios de La Mecedora. Cada función devuelve partes [[geometría, material], …] con el suelo en y = 0.
import * as THREE from 'three';
import * as K from './kit.js';
import { mat, tono } from './obra.js';
import { mueve, compacta, encimeraPila, cuerpoBajo } from './cosas.js';
const { une, lugar, por, caja, torno, tubo, curva, palo, cilindro, cojin, bloque, barrido, rect, chapa, silueta, esfera, elipsoide, V3, mezcla } = K, { PI, sin, cos, abs, max, min, sqrt } = Math, TAU = PI * 2;
export const ROBLE = '#94694e', NOGAL = '#6b4a3a', MIEL = '#bd946c';

/* ------------------------------------------------- el sillón de mecerse */
const PERFIL = curva([[0, .385, -.32], [0, .442, -.27], [0, .432, -.1], [0, .41, .08], [0, .43, .19], [0, .55, .265], [0, .78, .315], [0, 1.0, .365], [0, 1.15, .40], [0, 1.2, .43]], 40);
const deLado = v => { const q = K.topa(v) * 40, i = min(39, Math.floor(q)), t = q - i; return [mezcla(PERFIL[i].z, PERFIL[i + 1].z, t), mezcla(PERFIL[i].y, PERFIL[i + 1].y, t)]; };
/** Asiento con la forma de quien se sentó en él muchas noches: algo más hundido hacia la izquierda, que es donde pesaba la cabeza. */
const asiento = K.conNormal((u, v) => { const [z, y] = deLado(v), [z2, y2] = deLado(min(1, v + .02)), [z0, y0] = deLado(max(0, v - .02)), dz = z2 - z0, dy = y2 - y0, l = Math.hypot(dz, dy) || 1, nz = -dy / l, ny = dz / l, w = mezcla(.29, .235, K.suave(.45, 1, v)), q = u * 2 - 1, borde = .055 * abs(q) ** 3, cuerpo = -.026 * Math.exp(-(((q + .1) * 1.7) ** 2)) * K.suave(.12, .3, v) * K.suave(1, .8, v); return [q * w, y + ny * (borde + cuerpo), z + nz * (borde + cuerpo)]; }, () => [0, 1.0, -.35], false, 2e-3, 4e-3);
export function sillon() {
  const tapiz = K.acolchado(asiento, { u0: .01, u1: .99, v0: .003, v1: .992, pads: [2, 9], grosor: .042, hondo: .4, junta: 0, corte: [0, .16, .5, .84, 1] });
  const casco = K.superficie((s, t) => { const q = asiento(s, t); return [0, 1, 2].map(k => q.p[k] - q.n[k] * .012); }, 10, 26); const dentro = K.derecha(casco); { const n = dentro.attributes.normal.array; for (let i = 0; i < n.length; i++) n[i] *= 1; }
  const canto = []; for (let i = 0; i <= 17; i++) canto.push(asiento(1, i / 17).p); for (let i = 5; i > 0; i--) canto.push(asiento(i / 6, 1).p); for (let i = 17; i >= 0; i--) canto.push(asiento(0, i / 17).p); for (let i = 1; i < 6; i++) canto.push(asiento(i / 6, 0).p);
  const arco = (a) => [.04 + 1.25 * sin(a), .02 + 1.25 * (1 - cos(a))], lado = s => { const p = []; for (let i = 0; i <= 14; i++) { const [z, y] = arco(mezcla(-.47, .4, i / 14)); p.push([s * .31, y, z]); } p.push([s * .31, .24, .6], [s * .312, .36, .56], [s * .315, .47, .43], [s * .32, .57, .33], [s * .325, .645, .2], [s * .33, .672, .02], [s * .33, .672, -.16], [s * .33, .645, -.29], [s * .325, .56, -.39], [s * .32, .42, -.5], [s * .315, .28, -.58]); return tubo(curva(p, 52, true), .0185, { cerrado: true, lados: 7 }); };
  const barra = (y, z, r = .012) => palo([-.31, y, z], [.31, y, z], r, 8), pie = (s, a, z) => { const [q, y] = arco(a); return tubo([[s * .27, .40, z], [s * .31, y, q]], .014, { lados: 8 }); };
  return compacta([[tapiz, mat.tela('#a77aa0')], [dentro, mat.chapa('#6b5399', { dosCaras: true })], [tubo(canto.map(p => V3(...p)), .013, { cerrado: true, lados: 6 }), mat.tela('#e3bd77')],
    [une(lado(-1), lado(1), barra(arco(-.4)[1], arco(-.4)[0]), barra(arco(-.05)[1], arco(-.05)[0]), barra(arco(.33)[1], arco(.33)[0]), pie(-1, -.16, -.2), pie(1, -.16, -.2), pie(-1, .19, .17), pie(1, .19, .17), barra(.4, -.2, .014), barra(.4, .17, .014)), mat.madera('#8a5f45')],
    ...[-1, 1].map(s => [une([bloque(.066, .022, .38, .01, 2), lugar(s * .33, .698, -.06)]), mat.madera('#c79f78')]),
    ...mueve([[cojin(.3, .1, .17, { seg: 8 }), mat.tela('#f3e9dc')]], 0, 1.06, .33, -1.32, 0, 0),
    [K.tela(.16, .5, (x, z) => { const q = abs(z) / .25; return [.33 + x, .722 - max(0, abs(x) - .035) * 1.6 - .012 * sin(z * 40) * .3, -.04 + z * .55]; }, { nx: 10, nz: 12, g: .008 }), mat.tela('#b3dccd', { dosCaras: true })]]);
}
/** Volante de la dinamo: gira sobre X. El muñón de la biela, a 11 cm. */
export function volante() { const r = []; for (let i = 0; i < 6; i++) { const a = TAU * i / 6; r.push(palo([0, .03 * cos(a), .03 * sin(a)], [0, .235 * cos(a), .235 * sin(a)], .009, 7)); } return [[une([K.rosquilla(.25, .02, 32, 8), lugar(0, 0, 0, 0, 0, PI / 2)], ...r, [cilindro(.045, .05, 18), lugar(.025, 0, 0, 0, 0, PI / 2)]), mat.laton()], [une([cilindro(.013, .07, 12), lugar(-.0, .11, 0, 0, 0, PI / 2)]), mat.metal('#5b5270')]]; }
export function dinamo() {
  const c = [[.05, -.01]]; for (let i = 0; i < 9; i++) c.push([.0545, i * .0165 - .0082], [.0705, i * .0165]); c.push([.0545, .14], [.05, .142]); const v = [[torno(c, 22, { arista: 120 }), lugar(.16, .3, 0, 0, 0, -PI / 2)]];
  return [[une([bloque(.2, .17, .3, .03, 3, { apoyado: true }), lugar(.23, 0, 0)], ...[-1, 1].map(s => [caja(.05, .3, .035, .008, { apoyada: true }), lugar(.02, 0, s * .06)]), [caja(.1, .02, .5, .006, { apoyada: true }), lugar(.03, 0, 0)]), mat.chapa('#6b5399')], [une([cilindro(.05, .19, 20), lugar(.33, .3, 0, 0, 0, PI / 2)], [cilindro(.016, .3, 12), lugar(.32, .3, 0, 0, 0, PI / 2)]), mat.metal('#8d84a4')], [une(...v), mat.metal('#d08a5a', { rugosidad: .3 })]];
}

/* ------------------------------------------------------------- la cuna */
const OV = (a, k = 1) => { const p = 2 / 2.7, c = cos(a), s = sin(a); return [.315 * k * Math.sign(c) * abs(c) ** p, .56 * k * Math.sign(s) * abs(s) ** p]; };
/** La cesta: el asiento del copiloto, tumbado. Cuelga de su eje, que está a 1,04 m; aquí el eje es y = 0. */
export function cesta() {
  const Y = 1.04, f = K.conNormal((a, t) => { const q = t * PI / 2, k = max(.02, cos(q) ** .55), [x, z] = OV(a, k); return [x, .8 - Y - .37 * sin(q) ** 1.1, z]; }, p => [0, .95 - Y, p[2] * .2]);
  const fuera = K.superficie((s, t) => { const q = f(TAU * s, .001 + t * .999); return [0, 1, 2].map(k => q.p[k] - q.n[k] * .045); }, 34, 9), F = K.derecha(fuera), sil = [], barrotes = [], n = 22;
  for (let i = 0; i < n; i++) { const a = TAU * (i + .5) / n, [x, z] = OV(a, 1.03), alto = z < -.5 ? .0 : .19; if (abs(x) < .16 && z < 0) continue; barrotes.push(palo([x, .79 - Y, z], [x, .8 + alto - Y, z], .0095, 7)); }
  const aro = (y, r, k) => { const p = []; for (let i = 0; i < 34; i++) { const [x, z] = OV(TAU * i / 34, k); p.push(V3(x, y, z)); } return tubo(p, r, { cerrado: true, lados: 7 }); }; void sil;
  const p = [[K.acolchado(f, { u0: 0, u1: TAU, v0: .0, v1: .93, pads: [12, 3], grosor: .03, hondo: .45, junta: 0 }), mat.tela('#f3e9dc')], [F, mat.chapa('#7d62bc', { dosCaras: true })], [une(aro(.8 - Y, .02, 1.03)), mat.goma('#4a3d66')], [une(aro(.995 - Y, .0155, 1.03), ...barrotes), mat.madera('#c79f78')],
    ...mueve([[cojin(.38, .075, .24, { seg: 8 }), mat.tela('#c9b3f2')]], 0, .53 - Y, -.3), [K.superficie((u, v) => { const z = mezcla(-.12, .47, v), X = .268 * max(.12, 1 - (max(0, z) / .485) ** 2.7) ** (1 / 2.7), x = (u * 2 - 1) * X; return [x, .562 - Y + .03 * cos(x * 5.4) + .01 * sin(z * 17 + x * 6) + .03 * abs(u * 2 - 1) ** 4 - .02 * K.suave(.08, 0, v), z]; }, 14, 14, { gira: true }), mat.tela('#ecaabb', { dosCaras: true })],
    // lo que queda del asiento: reposacabezas y arnés, atado con un lazo
    ...mueve([[bloque(.3, .2, .085, .035, 3), mat.tela('#5f4a8e')]], 0, 1.0 - Y, -.6, -.18), [une(palo([-.08, .78 - Y, -.585], [-.08, .93 - Y, -.595], .009, 8), palo([.08, .78 - Y, -.585], [.08, .93 - Y, -.595], .009, 8)), mat.metal('#b9b2c6')],
    ...[-1, 1].map(s => [barrido(curva([[s * .33, .8 - Y, .1], [s * .37, .7 - Y, .12], [s * .375, .55 - Y, .16], [s * .3, .44 - Y, .2]], 10), rect(.04, .005, .002), { arriba: [s, 0, 0] }), mat.tela('#e3bd77')]),
    [une(...[-1, 1].map(s => palo([0, 0, s * .665], [0, .8 - Y, s * .575], .012, 8)), ...[-1, 1].map(s => [K.cilindro(.028, .03, 16), lugar(0, 0, s * .65, s * PI / 2)])), mat.laton()]];
  return compacta(p);
}
export const pieCuna = () => compacta([[une(...[-1, 1].flatMap(s => [tubo(curva([[-.4, .02, s * .7], [-.3, .5, s * .69], [-.08, .98, s * .685], [0, 1.06, s * .685], [.08, .98, s * .685], [.3, .5, s * .69], [.4, .02, s * .7]], 26), .021, { lados: 9 }), palo([-.3, .5, s * .69], [.3, .5, s * .69], .013, 8)]), palo([-.38, .06, -.7], [-.38, .06, .7], .015, 8), palo([.38, .06, -.7], [.38, .06, .7], .015, 8)), mat.madera(ROBLE)], [une(...[-1, 1].flatMap(s => [-1, 1].map(q => [esfera(.03, 12), lugar(q * .4, .028, s * .7)]))), mat.goma('#4a3d66')]]);
/** El móvil: aro y cinco hilos. Las figuras van aparte para que cada una suene. */
export const FIGURAS = [{ id: 'luna', c: '#e3bd77', r: .062 }, { id: 'pez', c: '#86a2d8', r: .075 }, { id: 'estrella', c: '#f3e9dc', r: .062 }, { id: 'nave', c: '#c98fbf', r: .07 }, { id: 'nube', c: '#c9b3f2', r: .072 }];
export function aroMovil(cae) { const h = []; FIGURAS.forEach((_, i) => { const a = TAU * i / 5; h.push(palo([.2 * sin(a), 0, .2 * cos(a)], [.2 * sin(a), -cae[i], .2 * cos(a)], .0016, 4), palo([.2 * sin(a), 0, .2 * cos(a)], [0, .15, 0], .0016, 4)); }); return [[une([K.rosquilla(.2, .0085, 40, 8), lugar()], [esfera(.016, 10), lugar(0, .155, 0)]), mat.madera('#c79f78')], [une(...h, palo([0, .16, 0], [0, .79, 0], .0018, 4)), mat.tela('#f3e9dc')]]; }
/** La nube va rellena, con su costura: se coge y se mira de cerca. `hilo`: con el trozo del que colgaba, roído por la punta. */
function nube(c, r, hilo) {
  const bultos = [[0, 0, .5], [-.56, -.1, .4], [.58, -.13, .37], [-.2, .34, .44], [.3, .26, .38]], sale = a => { let l = 0; for (const [x, y, q] of bultos) { const b = x * cos(a) + y * sin(a), d = b * b - x * x - y * y + q * q; if (d > 0) l = max(l, b + sqrt(d)); } return l; };
  const N = 72, borde = Array.from({ length: N }, (_, i) => sale(TAU * i / N)), R = u => { const q = ((u % 1) + 1) % 1 * N, i = q | 0; return mezcla(borde[i % N], borde[(i + 1) % N], q - i); }, media = .62, G = .3;
  const p = (u, v, s) => { const q = 1 - v, l = q * mezcla(media, R(u), K.suave(.15, .8, q)) * r, a = TAU * u; return [l * cos(a), l * sin(a), s * G * r * (max(0, 1 - q ** 2.6)) ** .55]; };
  const lado = s => K.superficie((u, v) => p(u, v, s), N, 9, { gira: s < 0 }), canto = Array.from({ length: N }, (_, i) => V3(...p(i / N, 0, 1))), fibra = o => ({ grano: 4, relieve: .5, ...o });
  // los ojos, bordados y cerrados, por los dos lados
  const z = G * r * .985, ojos = [-1, 1].flatMap(s => [-1, 1].map(k => tubo(curva([[-.085, .02, 0], [-.045, -.03, 0], [0, -.045, 0], [.045, -.03, 0], [.085, .02, 0]].map(([x, y]) => [(k * .2 + x) * r, (.02 + y) * r, s * z]), 10), .001, { lados: 6 })));
  // el hilo sale de lo alto del bulto grande
  const [hx, hy] = p(.292, .02, 1), h = (x, y, q) => [hx + x, hy + y, q];
  const cabos = hilo ? [tubo(curva([h(0, -.003, 0), h(-.001, .009, .002), h(-.009, .021, .006), h(.004, .032, .003), h(0, .044, -.002)], 26), .0009, { lados: 6 }), [esfera(.0024, 10), lugar(...h(0, .0006, 0))], ...[[-.004, .006, .002], [.002, .0075, -.001], [.006, .0045, .003], [-.001, .005, -.004]].map(q => palo(h(0, .0435, -.002), h(q[0], .0435 + q[1], -.002 + q[2]), .0004, 5))] : [];
  const P = [[une(lado(1), lado(-1)), mat.tela(c, fibra())], [une(tubo(canto, .0012, { lados: 6, cerrado: true }), ...cabos), mat.tela(tono(c, .3), fibra())], [une(...ojos), mat.tela('#4a3d66', fibra())]];
  return compacta(P);
}
export function figura(id, c, r, hilo = false) {
  if (id === 'nube') return nube(c, r, hilo);
  if (id === 'nave') return compacta([[une([elipsoide(r * .5, r * .3, r * .72, 14), lugar()], [elipsoide(r * .8, r * .26, r * .3, 14), lugar(0, 0, r * .05)]), mat.tela(c)], [une(...[-1, 1].map(s => tubo(curva([[s * r * .3, -r * .3, -r * .8], [s * r * .3, -r * .5, 0], [s * r * .3, -r * .3, r * .8]], 10), .004, { lados: 6 }))), mat.madera(NOGAL)], [une([elipsoide(r * .3, r * .14, r * .12, 10), lugar(0, r * .1, -r * .62)]), mat.tela('#cfd8ff')]]);
  const g = .034; return compacta([[une([chapa(silueta(id, r, 36), g, { b: .012 }), lugar(0, 0, -g / 2)]), mat.tela(c)], [une(...[-1, 1].map(s => [esfera(.0042, 8), lugar(id === 'pez' ? -r * .55 : id === 'luna' ? -r * .6 : r * .0, id === 'pez' ? r * .12 : 0, s * (g / 2 + .001))])), mat.liso('#2e2c38')]]);
}

/* ------------------------------------------- radio, lamparilla y consola */
export function radio() {
  const lam = []; for (let i = 0; i < 9; i++) lam.push([caja(.155, .006, .004, .0015), lugar(-.095, .055 + i * .0165, .0985)]);
  return compacta([[bloque(.42, .25, .19, .045, 4, { apoyado: true }), mat.madera('#8a5f45')], [une([bloque(.19, .175, .012, .005, 1), lugar(-.095, .122, .092)]), mat.tela('#e3d5f5')], [une(...lam), mat.madera('#a87f5e')], [une([caja(.165, .075, .008, .003), lugar(.1, .175, .094)]), mat.luz('#ffcf8f', .55)], [une([caja(.18, .09, .006, .003), lugar(.1, .175, .0925)], ...[-1, 1].map(s => [cilindro(.012, .018, 12, .003), lugar(s * .15, -.0, s * 0)])), mat.laton()], [une(tubo(curva([[-.16, .245, 0], [-.15, .3, 0], [0, .312, 0], [.15, .3, 0], [.16, .245, 0]], 16), .0085, { lados: 8 })), mat.goma('#4a3d66')]]);
}
export const dial = () => [[une(torno([[0, .0], [.027, 0], [.028, .003], [.026, .02], [.023, .024], [0, .024]], 22), ...Array.from({ length: 12 }, (_, i) => [caja(.003, .017, .003, 0), lugar(.0268 * sin(TAU * i / 12), .011, .0268 * cos(TAU * i / 12), 0, TAU * i / 12)])), mat.liso('#4a3d66')], [une([caja(.003, .0015, .016, .0006), lugar(0, .0245, -.012)]), mat.liso('#f3e9dc')]];
export function luzLuna(brillo = 1.5, grupo) { return [[une([chapa(silueta('luna', .115, 46), .06, { b: .022 }), lugar(0, .175, -.03)]), mat.luz('#ffdf9e', brillo, { grupo })], [une(torno([[0, .002], [.075, 0], [.078, .006], [.07, .02], [.02, .034], [.013, .05], [.012, .075], [0, .075]], 26)), mat.madera('#8a5f45')]]; }
/** Mesa de mandos que sigue la curva de la proa. Devuelve también dónde apoyar cosas: sitio(a, q). */
export function consola(W, L, z0, a0 = .42, a1 = PI - .42) {
  const pts = [], R = .83, P = a => V3(-W * R * cos(a), 0, z0 - L * R * sin(a)); for (let i = 0; i <= 30; i++) pts.push(P(mezcla(a0, a1, i / 30)));
  const perfil = [[.27, .70], [.285, .715], [.285, .735], [.27, .75], [-.1, .865], [-.17, .87], [-.17, .08], [.02, .08], [.03, .1], [.03, .6], [.1, .69]];
  const sitio = (a, q = .5) => { const p = P(a), e = .001, t = P(a + e).sub(P(a - e)).normalize(), s = t.clone().cross(V3(0, 1, 0)).normalize(), d = mezcla(.25, -.08, q), y = mezcla(.7565, .859, q), n = s.clone().multiplyScalar(.31).add(V3(0, 1, 0)).normalize(), z = t.clone().cross(n).normalize(); return new THREE.Matrix4().makeBasis(t, n, z).setPosition(p.x + s.x * d, y, p.z + s.z * d); };
  const frente = (a, y) => { const p = P(a), e = .001, t = P(a + e).sub(P(a - e)).normalize(), s = t.clone().cross(V3(0, 1, 0)).normalize(); return new THREE.Matrix4().makeBasis(t, V3(0, 1, 0), s).setPosition(p.x + s.x * .031, y, p.z + s.z * .031); };
  return { partes: [[barrido(pts, perfil, { arriba: [0, 1, 0], arista: 50 }), mat.chapa('#5f4a8e', { metal: .2 })], [barrido(pts, [[-.015, 0], [-.015, .0797], [-.15, .0797], [-.15, 0]], { arriba: [0, 1, 0], arista: 50 }), mat.goma('#2e2838')], [barrido(pts, [[.286, .712], [.296, .716], [.296, .734], [.286, .738]], { arriba: [0, 1, 0] }), mat.laton()]], sitio, frente };
}
export const boton = (c, r = .011, brillo = 0) => [[torno([[r * 1.35, 0], [r * 1.35, .003], [r * 1.05, .0045], [r, .0045]], 14), mat.metal('#8d84a4')], [torno([[r, .004], [r, .009], [r * .8, .0115], [0, .012]], 14), brillo ? mat.luz(c, brillo) : mat.liso(c)]];
export const palanca = (c = '#e59ab4', a = .4) => compacta([[torno([[.022, 0], [.022, .006], [.016, .01], [0, .01]], 16), mat.metal('#8d84a4')], ...mueve([[palo([0, 0, 0], [0, .075, 0], .0045, 8), mat.metal('#cfc4de')], [une([esfera(.0135, 12), lugar(0, .082, 0)]), mat.liso(c)]], 0, .004, 0, a)]);
export function volanteJuguete() { const r = []; for (let i = 0; i < 3; i++) { const a = TAU * i / 3; r.push(barrido([[0, 0, .012], [.1 * sin(a), .1 * cos(a), .0]], rect(.026, .012, .005), { arriba: [0, 0, 1] })); } return compacta([[une([K.rosquilla(.11, .0165, 32, 10), lugar(0, 0, 0, PI / 2)], ...r), mat.liso('#e8a35c')], [une([cilindro(.033, .026, 20, .006), lugar(0, 0, .0, PI / 2)]), mat.liso('#7a9be0')], [une([K.cupula(.018, 14, 4), lugar(0, 0, .026, PI / 2)]), mat.liso('#e07a8a')], [une([torno([[.05, 0], [.048, .008], [.02, .04], [.016, .09], [0, .09]], 18), lugar(0, 0, -.09, PI / 2)]), mat.goma('#e3d5f5')]]); }

/* ---------------------------------------------------------------- cocina */
/** Encimera de 1,2 m con fregadero, fogón y puertas. De cara a +Z, la espalda en z = 0. */
export function encimera(azar, largo = 1.22) {
  const h = .88, f = .54, n = 3, w = largo / n, c = ['#c9b3f2', '#f2c4a8', '#86b9aa'], p = [[cuerpoBajo(largo, f - .05, .06, h - .016, .75, f / 2 - .02), mat.madera('#a1785a')], ...encimeraPila({ w: largo + .02, d: f + .02, y: h + .0175, cz: f / 2, x: -largo * .28, z: 0, a: .165, b: .14, madera: mat.madera(MIEL), metal: mat.metal('#b9b2c6', { rugosidad: .28 }) }), [une([caja(largo, .06, f - .12, .002, { apoyada: true }), lugar(0, 0, f / 2 - .05)]), mat.goma('#2e2838')]];
  for (let i = 0; i < n; i++) { const x = -largo / 2 + w * (i + .5); p.push([une([bloque(w - .016, h - .16, .024, .009, 2), lugar(x, .06 + (h - .1) / 2, f - .035)]), mat.madera(c[i])], [une(tubo(curva([[x - .05, h - .16, f - .02], [x - .045, h - .165, f + .008], [x + .045, h - .165, f + .008], [x + .05, h - .16, f - .02]], 8), .005, { lados: 7 })), mat.laton()]); }
  // el grifo
  p.push([une(tubo(curva([[-largo * .28, h + .015, .09], [-largo * .28, h + .2, .09], [-largo * .28, h + .25, .14], [-largo * .28, h + .235, .2], [-largo * .28, h + .2, .21]], 16), .0095, { lados: 9 }), [cilindro(.02, .02, 16), lugar(-largo * .28, h + .015, .09)], ...[-1, 1].map(s => [une(cilindro(.012, .03, 12), [caja(.045, .008, .012, .003), lugar(0, .034, 0)]), lugar(-largo * .28 + s * .075, h + .015, .09, 0, s * .5)])), mat.laton()]);
  // fogón de dos fuegos
  p.push([une([bloque(.42, .016, .32, .007, 2), lugar(largo * .24, h + .025, f * .52)]), mat.metal('#3a3344', { rugosidad: .4 })], [une(...[-1, 1].map(s => [K.rosquilla(.062, .0055, 26, 6), lugar(largo * .24 + s * .1, h + .037, f * .5)]), ...[-1, 1].flatMap(s => [0, 1].map(k => [caja(.15, .006, .007, .002), lugar(largo * .24 + s * .1, h + .042, f * .5, 0, k * PI / 2 + PI / 4)]))), mat.metal('#6a5f85')]);
  void azar; return compacta(p);
}
export function nevera(c = '#ecaabb') { return compacta([[bloque(.62, 1.5, .56, .085, 5, { apoyado: true }), mat.liso(c, { rugosidad: .3 })], [barrido(rect(.621, .561, .085, 5).map(([x, z]) => [x, 1.02, z]), rect(.004, .009, .001), { arriba: [0, 1, 0], cerrado: true }), mat.goma('#7a5668')], [une(tubo(curva([[-.225, .72, .27], [-.225, .73, .312], [-.225, .95, .312], [-.225, .96, .27]], 10), .009), tubo(curva([[-.225, 1.08, .27], [-.225, 1.09, .312], [-.225, 1.2, .312], [-.225, 1.21, .27]], 10), .009)), mat.laton()], [une(...[-1, 1].flatMap(s => [-1, 1].map(q => [cilindro(.024, .034, 12), lugar(s * .23, -.03, q * .2)]))), mat.goma()]]); }
/** Trona hecha con un bidón de combustible lavado y una bandeja de radar. */
export function trona() { return compacta([[une(torno([[0, 0], [.19, 0], [.2, .012], [.196, .03], [.196, .19], [.202, .2], [.196, .21], [.196, .4], [.202, .41], [.196, .42], [.196, .56], [.2, .575], [.19, .585], [0, .585]], 34)), mat.chapa('#e3bd77')], [une(torno([[.19, .585], [.205, .6], [.2, .62], [.17, .6], [0, .597]], 30)), mat.tela('#a78be0')], [K.superficie((u, v) => { const a = mezcla(PI * .16, PI * 1.84, u), r = .19 + .02 * v; return [r * sin(a), .6 + v * .3 * (1 - .75 * abs(cos((a) / 2)) ** 1.0 * 0) * (0.35 + .65 * sin(a / 2) ** 2), r * cos(a)]; }, 30, 5), mat.chapa('#8467c4', { dosCaras: true })], [une([torno([[0, .0], [.16, .002], [.2, .02], [.205, .022], [.2, .028], [.158, .01], [0, .009]], 34), lugar(0, .77, .24, .0, 0, 0, [1.12, 1, .72])]), mat.metal('#cfc4de')], [une(palo([-.18, .7, .1], [-.16, .775, .2], .008), palo([.18, .7, .1], [.16, .775, .2], .008)), mat.metal('#8d84a4')], ...mueve([[barrido(curva([[-.13, 0, 0], [0, .015, .02], [.13, 0, 0]], 8), rect(.035, .004, .001), { arriba: [0, 0, 1] }), mat.tela('#d49674')]], 0, .68, .14)]); }

/* ----------------------------------------------------------------- litera */
/** Litera de una plaza ensanchada con una tabla: de 0,85 a 1,25. Largo en Z, cabecero en −Z, la pared en −X. */
export function litera(colcha) {
  const L = 1.98, a = .85, b = .4, p = [[une([caja(a, .07, L, .012), lugar(-b / 2, .3, 0)], [caja(.05, .5, L, .014, { apoyada: true }), lugar(-b / 2 - a / 2, 0, 0)], [caja(a + b, .62, .05, .018, { apoyada: true }), lugar(0, 0, L / 2)], [caja(a + b, .95, .055, .022, { apoyada: true }), lugar(0, 0, -L / 2)]), mat.madera(NOGAL)],
    // la tabla añadida, de otra madera, con sus patas y seis tornillos
    [une([caja(b, .05, L - .06, .01), lugar(a / 2, .31, 0)], [caja(.06, .29, .06, .008, { apoyada: true }), lugar(a / 2 + b / 2 - .05, 0, .8)], [caja(.06, .29, .06, .008, { apoyada: true }), lugar(a / 2 + b / 2 - .05, 0, -.8)], [caja(.03, .12, L - .06, .008), lugar(a / 2 + b / 2, .36, 0)]), mat.madera('#d0aa84')], [une(...[-.8, -.5, -.2, .2, .5, .8].map(z => [K.cupula(.011, 10, 2), lugar(a / 2 + b / 2 + .015, .34, z, 0, 0, -PI / 2)])), mat.metal()],
    [une([bloque(a - .02, .16, L - .1, .055, 3), lugar(-b / 2, .42, 0)]), mat.tela('#f3e9dc')], [une([bloque(b - .02, .13, L - .14, .05, 3), lugar(a / 2 - .005, .405, 0)]), mat.tela('#c9b3f2')],
    ...mueve([[cojin(.52, .16, .36, { seg: 9 }), mat.tela('#e3d5f5')]], -.37, .56, -.74, .12, .06), ...mueve([[cojin(.5, .15, .35, { seg: 9 }), mat.tela('#f2c4a8')]], .13, .555, -.75, .1, -.1), ...mueve([[cojin(.26, .09, .19, { seg: 8 }), mat.tela('#b3dccd')]], .47, .52, -.77, .1, .12)];
  // colcha de retales, con la cama mal hecha
  const nx = 7, nz = 7, W = 1.3, D = 1.32, alto = (x, z) => { const q = max(0, abs(x) - .6); return .535 + .014 * sin(x * 7 + 1) * sin(z * 5) + .008 * sin(z * 13 + x * 3) - q * q * 26 - (x > .6 ? (x - .6) * .5 : 0) + .05 * Math.exp(-(((x + .3) / .22) ** 2 + ((z + .56) / .12) ** 2)); };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x0 = -W / 2 + W * i / nx, z0 = -.4 + D * j / nz; p.push([K.superficie((u, v) => { const x = x0 + W / nx * (.006 + .988 * u), z = z0 + D / nz * (.006 + .988 * v), k = (sin(PI * u) * sin(PI * v)) ** .35; return [x, alto(x, z) + .014 * k, z]; }, 6, 6, { gira: true }), mat.tela(colcha())]); }
  p.push([K.superficie((u, v) => { const x = -W / 2 + W * u, z = -.4 + D * v; return [x, alto(x, z) - .006, z]; }, 13, 13, { gira: true }), mat.tela('#6b5399', { dosCaras: true })]);
  return compacta(p);
}
void por; void TAU; void sqrt; void tono;

// La Mecedora: la nave de alguien que cruzaba la galaxia solo y un día fueron tres.
// Llega apagada y sin gravedad. Se enciende meciéndose en el sillón del capitán, que lleva una dinamo.
import * as THREE from 'three';
import * as K from './kit.js';
import { mat, obra, retales } from './obra.js';
import * as C from './cosas.js';
import * as M from './mecedora-muebles.js';
import { papeles } from './mecedora-papeles.js';
import { casco, salas, REC, COC, CAB, LAT, Z, X, LP, LL, PALETA, NOGAL, cocF, ladoF, absideF } from './mecedora-casa.js';
import { sueltos, cajaDe } from './sueltos.js';
import { gravedadDentro } from './gravedad.js';
import { crearCielo } from '../historia/motor/cielo.js';
const { lugar, por, mezcla } = K, { PI, sin, cos, abs, max, min } = Math, TAU = PI * 2;

export const ficha = { id: 'mecedora', nombre: 'La Mecedora', clase: 'pecio', mundo: null, gravedad: 0, entorno: 'espacio', entrada: { x: 1.6, y: .3, z: 11.5, yaw: .12 }, ventana: [.30, .07, -1] };

const hoja = (w, h, m) => [[new THREE.PlaneGeometry(w, h), m]];

/* ------------------------------------------------------------- amueblar */
function amueblar(S, P, F) {
  const az = S.azar('mecedora-muebles'), O = obra(S, { choca: false }), color = retales(PALETA, az, { luz: .04 }), choque = (w, h, d, x, y, z, ry = 0) => S.choque(K.caja(w, h, d, 0, { apoyada: true }), { en: { x, y, z, ry } }), en = z => ({ zona: z });
  const pega = (partes, p, n, z, gira = 0) => O.pon(partes, K.contra(p, n, gira), en(z)), cosas = {};

  /* recibidor */
  { const z = 'recibidor', x = -REC.W + .2; O.pon([[K.une([K.caja(.34, .03, 1.0, .008), lugar(0, .43, 0)], [K.caja(.32, .03, .98, .006), lugar(0, .06, 0)], ...[-.49, 0, .49].map(q => [K.caja(.33, .42, .026, .006, { apoyada: true }), lugar(0, 0, q)])), mat.madera(M.MIEL)], [K.une([K.bloque(.33, .055, .98, .024, 3), lugar(0, .468, 0)]), mat.tela('#a78be0')]], [x, 0, -1.05], en(z)); choque(.36, .5, 1.02, x, 0, -1.05);
    O.pon(C.bota('#e3bd77', .72), [x + .02, .078, -1.3, 0, PI / 2 - .1], en(z)); O.pon(C.bota('#e3bd77', .72), [x + .03, .078, -1.21, 0, PI / 2 + .25], en(z));
    // tres perchas altas y una a la altura de quien mide setenta
    O.pon([[K.caja(.03, .1, .92, .01), mat.madera(NOGAL)]], [-REC.W + .075, 1.62, -1.08], en(z)); for (const q of [-.34, 0, .34]) O.pon([[K.une(K.tubo(K.curva([[0, 0, 0], [.055, -.01, 0], [.075, .03, 0]], 8), .008), [K.esfera(.013, 10), lugar(.076, .034, 0)]), mat.laton()]], [-REC.W + .09, 1.61, -1.08 + q], en(z));
    O.pon([[K.caja(.026, .075, .24, .01), mat.madera('#ecaabb')], [K.une(K.tubo(K.curva([[.01, 0, 0], [.045, -.008, 0], [.06, .022, 0]], 8), .0065), [K.esfera(.011, 10), lugar(.061, .025, 0)]), mat.laton()]], [-REC.W + .06, .98, -.42], en(z));
    // un chubasquero que se ha quedado pequeño
    const cs = (u, v) => { const a = TAU * u, r = mezcla(.045, .125, K.suave(0, 1, v)) * (1 + .05 * sin(a * 5 + v * 3) * v); return [.02 + max(-.02, cos(a) * r * .55), -.01 - v * .36, sin(a) * r]; }; O.pon([[K.superficie(cs, 26, 10, { gira: true }), mat.liso('#e3bd77', { dosCaras: true, rugosidad: .35 })], ...[-1, 1].map(s => [K.tubo(K.curva([[.03, -.05, s * .05], [.045, -.13, s * .11], [.04, -.23, s * .135]], 8), t => .034 - .006 * t, { lados: 10 }), mat.liso('#e3bd77', { rugosidad: .35 })]), [K.une(...[.1, .18, .26].map(y => [K.esfera(.008, 8), lugar(.075 + y * .06, -y, 0)])), mat.liso('#8467c4')]], [-REC.W + .11, .985, -.42], en(z));
    // las marcas de crecer, en el marco
    pega(hoja(.1, .86, P.marcas), [.71, .36 + .43, Z.recB + .0205], [0, 0, 1], z); O.pon(C.cajaCarton(.44, .32, .36, { abierta: false, lam: { m: P.cables, prop: .35 } }), [.84, 0, -1.62, 0, -PI / 2 + .12], en(z)); choque(.38, .33, .46, .84, 0, -1.62);
    O.pon(C.trenzada(.36, ['#8467c4', '#c9b3f2', '#6b5399', '#e3d5f5'], .06), [0, .002, -1.0, 0, 0, 0, [1, 1, 1.5]], en(z)); }

  /* cocina */
  { const z = 'cocina', e = [-2.68, 0, -3.13]; O.pon(M.encimera(az), [...e, 0, PI / 2], en(z)); choque(.58, .92, 1.26, -2.4, 0, e[2]);
    const h = .8975 + .0175; O.pon(C.tetera('#d49674', 1.05), [-2.43, h + .028, -3.44, 0, 2.4], en(z)); O.pon(C.maceta(az, { r: .06, h: .1, alto: .22, hojas: 16, c: '#8467c4' }), [-2.52, h, -2.62], en(z)); O.pon(C.botella('#86b9aa'), [-2.56, h, -3.66], en(z)); O.pon(C.botella('#e3bd77', .19, .031), [-2.49, h, -3.7], en(z));
    // balda con tarros y ganchos de tazas: dos altos, uno bajo, y ninguno ocupado
    O.pon([[K.une([K.caja(.19, .026, 1.12, .007), lugar(0, 0, 0)], ...[-.42, .42].map(q => [K.caja(.15, .12, .022, .006), lugar(-.012, -.07, q)])), mat.madera(NOGAL)]], [-2.58, 1.42, e[2]], en(z)); [['#d9a54a', '#8467c4'], ['#c4724f', '#a78be0'], ['#86b9aa', '#6b5399'], ['#e79ab8', '#8467c4'], ['#f3e9dc', '#a78be0']].forEach(([a, b], i) => O.pon(C.tarro(a, b, .037 + .006 * az(), .1 + .035 * az()), [-2.575, 1.433, e[2] - .44 + i * .125, 0, az() * 3], en(z)));
    for (const [q, y] of [[.12, 0], [.28, 0], [.42, -.17]]) { if (y) O.pon([[K.palo([0, 0, 0], [0, y, 0], .0035, 6), mat.tela('#ecaabb')]], [-2.56, 1.41, e[2] + q], en(z)); O.pon([[K.tubo(K.curva([[0, 0, 0], [0, -.03, 0], [.018, -.045, 0], [.03, -.028, 0]], 10), .0042, { lados: 6 }), mat.laton()]], [-2.56, 1.41 + y, e[2] + q], en(z)); }
    // nevera con el museo encima
    const n = [-2.3, .03, -6.2]; O.pon(M.nevera(), [...n, 0, PI / 2], en(z)); choque(.58, 1.56, .64, n[0], 0, n[2]); const fx = n[0] + .2815; pega(hoja(.3, .22, P.familia), [fx, 1.32, n[2] + .06], [1, 0, 0], z, -.05); pega(hoja(.17, .26, P.lista), [fx, .86, n[2] - .16], [1, 0, 0], z, .03); pega(hoja(.3, .22, P.casa), [fx, .53, n[2] - .1], [1, 0, 0], z, -.04); pega(hoja(.21, .21, P.gato), [fx, .82, n[2] + .1], [1, 0, 0], z, .09); for (const [y, q, c] of [[1.42, .06, '#e07a8a'], [.98, -.16, '#7a9be0'], [.915, .1, '#e8cf6a']]) O.pon([[K.chapa(K.silueta('estrella', .017), .007), mat.liso(c)]], K.contra([fx + .001, y, n[2] + q], [1, 0, 0]), en(z));
    O.pon(C.cajaCarton(.3, .2, .24, { abierta: true }), [n[0] - .04, 1.53, n[2] + .04, 0, PI / 2 + .1], en(z)); O.pon(C.tarro('#abc8ec', '#e3bd77', .05, .16), [n[0] + .1, 1.53, n[2] - .2], en(z));
    // la mesa, las sillas y la trona
    const m = [1.72, 0, -3.22]; O.pon(C.mesaRedonda(.47, .72), m, en(z)); S.choque(K.cilindro(.47, .72, 12), { en: { x: m[0], y: 0, z: m[2] } }); O.pon(C.taburete(.45, .165, '#ecaabb'), [1.05, 0, -3.42, 0, .4], en(z)); O.pon(C.taburete(.45, .165, '#b3dccd'), [2.33, 0, -2.86, 0, 1.1], en(z)); for (const [x, q] of [[1.05, -3.42], [2.33, -2.86]]) choque(.3, .46, .3, x, 0, q); O.pon(M.trona(), [1.72, 0, -2.6, 0, PI], en(z)); choque(.42, .9, .42, 1.72, 0, -2.6);
    O.pon(C.colgante('#f2c4a8', .66, .21), [m[0], 1.6, m[2]], { zona: z, luzPropia: 'casa' }); O.pon(C.plato('#e3d5f5', .1), [1.55, .72, -3.12], en(z));
    // lo que se puede llevar cualquiera
    O.pon(C.cajaCarton(.56, .4, .44, { abierta: false, lam: { m: P.cocina, prop: .35 } }), [2.28, 0, -6.2, 0, -PI / 2 - .06], en(z)); O.pon(C.cajaCarton(.5, .34, .4, { abierta: true, lam: { m: P.coged, prop: .35 } }), [2.26, .405, -6.16, 0, -PI / 2 + .08], en(z)); O.pon(C.hilera(az, .3, { paleta: PALETA, alto: [.2, .3] }), [2.22, .43, -6.3, -.1, -PI / 2], en(z)); choque(.5, .78, .62, 2.26, 0, -6.18);
    O.pon(C.trenzada(.86, ['#c9b3f2', '#f2c4a8', '#8467c4', '#f3e9dc', '#ecaabb', '#86b9aa', '#6b5399', '#e3bd77'], .062), [0, .003, -4.5], en(z));
    O.pon(C.banderines([-2.2, 2.12, -5.14], [2.2, 2.12, -5.14], 13, ['#ecaabb', '#8467c4', '#e3bd77', '#86b9aa', '#abc8ec', '#f2c4a8'], .2), null, en(z)); }

  /* la litera */
  { const z = 'litera'; O.pon(M.litera(retales(PALETA, az)), [-4.82, 0, -4.5], en(z)); choque(1.28, .56, 2.0, -4.82, 0, -4.5);
    // balda de cuentos con un hueco del tamaño de un cuaderno
    O.pon([[K.une([K.caja(1.0, .028, .19, .007), lugar(0, 0, 0)], [K.caja(1.0, .028, .19, .007), lugar(0, .3, 0)], ...[-.49, .49].map(q => [K.caja(.024, .33, .19, .006), lugar(q, .15, 0)])), mat.madera(M.MIEL)]], [-3.72, 1.02, -2.94, 0, PI], en(z)); O.pon(C.hilera(az, .92, { paleta: PALETA.filter(c => c !== '#abc8ec' && c !== '#86a2d8'), alto: [.16, .25], fondo: .14, hueco: [.42, .5] }), [-3.26, 1.035, -2.95, 0, PI], en(z)); cosas.hueco = [-3.72, 1.16, -3.05]; pega(hoja(.11, .026, P.balda), [-3.72, 1.02, -3.0365], [0, 0, -1], z); pega(hoja(.12, .17, P.cinco), [-4.185, 1.515, -2.887], [.143, -.2, -1], z, .06);
    // el cajón donde durmió el primer mes
    O.pon([[K.une([K.caja(.72, .02, .44, .004), lugar(0, .06, 0)], ...[-1, 1].flatMap(s => [[K.caja(.72, .2, .02, .005), lugar(0, .15, s * .22)], [K.caja(.02, .2, .44, .005), lugar(s * .36, .15, 0)]])), mat.madera(NOGAL)], [K.une([K.bloque(.67, .08, .39, .035, 3), lugar(0, .12, 0)]), mat.tela('#f3e9dc')], [K.superficie((u, v) => { const x = mezcla(-.3, .33, u), q = mezcla(-.2, .2, v); return [x, .175 + .012 * sin(x * 16) * cos(q * 9) - .03 * abs(q / .2) ** 5, q]; }, 12, 10, { gira: true }), mat.tela('#b3dccd', { dosCaras: true })]], [-3.7, 0, -5.86, 0, .12], en(z)); choque(.74, .26, .46, -3.7, 0, -5.86); O.pon([[K.cojin(.2, .06, .15), mat.tela('#ecaabb')]], [-3.95, .2, -5.88, 0, PI / 2 + .1], en(z));
    // aplique y estrellas pegadas en el techo
    aplique(O, [-3.35, 1.62, -6.16], [0, 0, 1], z, 'casa'); const est = []; for (let i = 0; i < 26; i++) { const dentro = i < 9, f = dentro ? ladoF(-1) : absideF(-1), q = dentro ? f(mezcla(3.1, 3.95, az()), mezcla(.36, .64, az())) : f(mezcla(.25, PI - .25, (i - 9 + az() * .8) / 17), mezcla(.74, .955, az())); est.push([K.chapa(K.silueta('estrella', mezcla(.02, .043, az() ** 2)), .003, { b: .0008, atras: false }), K.contra(q.p.map((x, k) => x + q.n[k] * .024), q.n, az() * 2)]); } { const q = absideF(-1)(PI / 2, .85); est.push([K.chapa(K.silueta('luna', .1, 40), .004, { b: .001, atras: false }), K.contra(q.p.map((x, k) => x + q.n[k] * .024), q.n, .4)]); } cosas.estrellas = S.movil(K.une(...est), mat.luz('#d6f5dc', .75), { zona: z });
    O.pon(C.trenzada(.3, ['#e3bd77', '#f3e9dc', '#d49674'], .06), [-3.62, .003, -4.5, 0, 0, 0, [1, 1, 1.7]], en(z)); }

  /* el cuarto de la cuna */
  { const z = 'cuna'; O.pon(M.pieCuna(), [4.86, 0, -4.5], en(z)); choque(.72, .98, 1.3, 4.86, 0, -4.5);
    O.pon([[K.une([K.caja(1.02, .03, .24, .008), lugar(0, 0, 0)], ...[-.4, .4].map(q => [K.caja(.024, .14, .18, .006), lugar(q, -.08, .02)])), mat.madera(M.ROBLE)]], [3.6, .96, -2.98], en(z)); O.pon(M.radio(), [3.62, .975, -2.97, 0, PI], en(z)); O.pon(C.hilera(az, .2, { paleta: ['#ecaabb', '#e3bd77', '#b3dccd', '#c9b3f2', '#f2c4a8'], alto: [.13, .2], fondo: .16 }), [3.32, .975, -2.95, 0, PI], en(z)); cosas.radio = [3.62, .975, -2.97];
    // arcón de juguetes
    O.pon([[K.une([K.caja(.7, .02, .4, .004), lugar(0, .05, 0)], ...[-1, 1].flatMap(s => [[K.caja(.7, .3, .022, .008), lugar(0, .19, s * .19)], [K.caja(.022, .3, .38, .008), lugar(s * .34, .19, 0)]])), mat.madera('#c9b3f2')], [K.une(...[-1, 1].map(s => [K.chapa(K.silueta('estrella', .055), .012), lugar(s * .2, .19, .198)])), mat.madera('#e3bd77')]], [3.62, 0, -5.92, 0, -.08], en(z)); choque(.72, .36, .42, 3.62, 0, -5.92); O.pon(C.aros(), [3.5, .07, -5.9, .2, 0, .3], en(z)); O.pon([[K.esfera(.1, 20), mat.liso('#e07a8a')], [K.torno([[.1005, -.02], [.1025, 0], [.1005, .02]], 28), mat.liso('#f3e9dc')]], [3.78, .24, -5.95, .4, 0, .5], en(z));
    // taburete con la luna, que es la luz de noche
    O.pon(C.taburete(.42, .15, '#c9b3f2'), [4.52, 0, -5.66, 0, .3], en(z)); choque(.28, .5, .28, 4.52, 0, -5.66); cosas.luna = [4.52, .43, -5.66];
    // alfombra con forma de nube y la estrella de sol que deja pasar la contraventana
    O.pon([[K.une([K.chapa(K.silueta('nube', .8, 60), .016, { b: .007 }), lugar(3.92, .003, -4.42, -PI / 2, 0, .2 - PI / 2)]), mat.tela('#f3e9dc')]], null, en(z)); garabatos(O, z); }

  /* la cabina */
  { const z = 'cabina', con = M.consola(2.6, 2.5, Z.cabB); O.pon(con.partes, null, en(z)); cosas.con = con; mandos(O, con, P, az, z); O.pon(M.dinamo(), [.42, 0, -7.42], en(z)); choque(.42, .5, .5, .6, 0, -7.42);
    // el hueco del copiloto: cuatro tornillos y un cojín
    O.pon([[K.losa(-.3, .3, -.3, .3, .006, .003, 0), mat.metal('#8d84a4')], [K.une(...[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [K.torno([[.03, .006], [.03, .011], [.014, .011], [.014, .004], [0, .004]], 14), lugar(a * .23, 0, b * .23)])), mat.metal('#5b5270')]], [1.12, 0, -8.35], en(z)); O.pon([[K.cojin(.46, .12, .46, { apoyado: true, seg: 10 }), mat.tela('#e59ab4')]], [.98, .0, -9.42, 0, .4], en(z));
    
    // cartel de la dinamo y cuadro con la aguja
    pega(hoja(.3, .2, P.dinamo), [1.62, 1.42, Z.cabA - .0205], [0, 0, -1], z, .03); O.pon([[K.une([K.bloque(.3, .3, .05, .03, 3), lugar()]), mat.chapa('#6b5399')], [K.une([K.torno([[.115, 0], [.125, .004], [.125, .02], [.112, .024], [.108, .014]], 34), lugar(0, 0, .02, PI / 2)]), mat.laton()], [K.une([K.disco(.11, 30), lugar(0, 0, .031, PI / 2)]), mat.papel('#f7efdf')]], [-1.62, 1.42, Z.cabA - .045, 0, PI], en(z)); { const x = []; for (let i = 0; i <= 6; i++) { const a = mezcla(2.2, -2.2, i / 6); x.push([K.caja(.006, .02, .003, .0005), lugar(.092 * sin(a), .092 * cos(a), .033, 0, 0, -a)]); } O.pon([[K.une(...x), mat.liso('#5a4390')]], [-1.62, 1.42, Z.cabA - .045, 0, PI], en(z)); } O.pon([[K.tubo(K.curva([[-1.62, 1.27, -6.9], [-1.62, .9, -6.93], [-1.4, .45, -6.93], [-.95, .14, -7.0], [.2, .035, -7.12], [.62, .05, -7.3]], 34), .011, { lados: 6 }), mat.goma('#4a3d66')]], null, en(z));
    for (const s of [-1, 1]) aplique(O, [s * 2.42, 1.66, -7.6], [-s, 0, 0], z, 'proa'); }
  return cosas;
}
function aplique(O, p, n, zona, grupo) { const m = K.contra(p, n); O.pon([[K.une([K.torno([[0, 0], [.055, 0], [.058, .006], [.05, .018], [0, .022]], 24), lugar(0, 0, 0, PI / 2)], K.tubo(K.curva([[0, 0, .015], [0, -.02, .07], [0, .03, .1]], 10), .008)), mat.laton()]], m, { zona }); O.pon([[K.une([K.torno([[.03, .03], [.052, .05], [.06, .1], [.05, .145], [.026, .165], [0, .168]], 22, { arista: 180 }), lugar(0, 0, .1)]), mat.luz('#ffd9a6', 1.5)]], m, { zona, luzPropia: grupo }); }
/** Ceras en la pared, hasta donde llega el brazo de quien mide setenta centímetros. */
function garabatos(O, zona) {
  const pinta = (F, u0, v0, ku, kv, pts, c, w) => { const p = pts.map(([a, b]) => F(u0 + a * ku, v0 + b * kv)), q = []; for (let i = 0; i < p.length; i++) q.push(K.V3(...p[i].p.map((x, k) => x + p[i].n[k] * .0245))); if (q.length > 1) O.pon(K.barrido(q, [[-w / 2, 0], [w / 2, 0], [w / 2, .0016], [-w / 2, .0016]], { arriba: F(u0, v0).n, tapas: false }), mat.mate(c), null, { zona }); };
  const D2 = absideF(1), vm = 1 / 2.93, um = 1 / 1.7, L = ladoF(1), sube = y => y * vm;
  const aro = (cx, cy, r, n = 16) => Array.from({ length: n + 2 }, (_, i) => [cx + r * cos(TAU * i / n) * (1 + .06 * sin(i * 2.1)), cy + r * sin(TAU * i / n) * (1 + .05 * cos(i * 1.7))]);
  const dib = (F, u, v, ku, kv) => ({ g: (pts, c, w = .011) => pinta(F, u, v, ku, kv, pts, c, w) });
  // un sol, la familia y una espiral
  let q = dib(D2, .38, sube(.42), um, vm); q.g(aro(0, .06, .07), '#e0a83c'); for (let i = 0; i < 8; i++) { const a = TAU * i / 8; q.g([[.09 * cos(a), .06 + .09 * sin(a)], [.135 * cos(a), .06 + .135 * sin(a)]], '#e08a3c'); }
  q = dib(D2, .92, sube(.2), um, vm); for (const [x, h, c] of [[-.12, .34, '#8258c0'], [.07, .3, '#4f9f7c'], [-.025, .15, '#d8566f']]) { q.g(aro(x, h, h * .15, 12), c, .009); q.g([[x, h * .84], [x, h * .36]], c, .013); q.g([[x - h * .16, 0], [x, h * .36], [x + h * .16, 0]], c, .009); q.g([[x - h * .2, h * .62], [x, h * .74], [x + h * .2, h * .6]], c, .009); }
  q = dib(D2, 2.1, sube(.36), um, vm); q.g(Array.from({ length: 34 }, (_, i) => { const r = .012 + i * .0042, a = i * .52; return [r * cos(a), r * sin(a)]; }), '#4a78c8');
  q = dib(D2, 2.66, sube(.3), um, vm); q.g(aro(0, .1, .075), '#8258c0'); q.g(aro(0, .1, .035, 10), '#4a78c8', .008); q.g([[.03, .17], [.07, .27]], '#3f3a52', .008); for (const x of [-.16, -.12, .14]) q.g([[x, .08], [x + .012, .19], [x + .045, .17]], '#e08a3c', .008);
  // y una nave con patines junto a la puerta
  q = dib(L, 3.52, 1 - LAT.v(.32), -1, -1 / LAT.largo); q.g(aro(0, .06, .11).map(([a, b]) => [a * 1.2, .06 + (b - .06) * .55]), '#c8465f'); q.g(aro(.05, .07, .022, 8), '#4a78c8', .008); q.g([[-.13, .1], [-.19, .14], [-.2, .02], [-.13, .04]], '#c8465f', .009); q.g([[-.14, -.03], [-.06, -.06], [.06, -.06], [.14, -.03]], '#6b4a3a');
  // caminito de estrellas, a la altura de la rodilla, desde la cuna hasta la cabina
  const paso = (F, u, v, c) => { const f = F(u, v); O.pon(K.chapa(K.silueta('estrella', .026), .0022, { b: .0006, atras: false }), mat.mate(c), K.contra(f.p.map((x, k) => x + f.n[k] * .0235), f.n, u * 3), { zona: 'cocina' }); }; for (let i = 0; i < 4; i++) paso(cocF, -5.3 - i * .3, 1 - (.4 + .03 * sin(i * 2)) / 6.9, ['#d8566f', '#e2bf45', '#4f9f7c', '#4a78c8'][i]);
}
/** Los mandos de la consola, y los de quien pilotaba desde el suelo. */
function mandos(O, con, P, az, z) {
  const e = { zona: z }, c = ['#e59ab4', '#86b9aa', '#e3bd77', '#abc8ec', '#c9b3f2', '#d49674'], pon = (partes, a, q, ...m) => O.pon(partes, m.length ? con.sitio(a, q).multiply(lugar(...m)) : con.sitio(a, q), e);
  for (const [a0, n] of [[.62, 6], [2.12, 6]]) for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) pon(M.boton(c[(i + j * 2) % 6], .0105), a0 + i * .025, .2 + j * .13); for (let i = 0; i < 5; i++) pon(M.palanca(c[i], mezcla(-.6, .6, az())), 1.02 + i * .032, .3); for (let i = 0; i < 4; i++) pon(M.dial(), 1.98 + i * .034, .72);
  pon([[K.torno([[.05, 0], [.052, .003], [.045, .004], [.043, .001]], 30), mat.mate('#4a3a60')]], 1.36, .3); // la marca de una taza
  const pant = (a, w, h, lam) => { const m = con.sitio(a, .82).multiply(lugar(0, .1, .0, -.95)); O.pon([[K.une([K.bloque(w + .04, .022, h + .04, .01, 2), lugar(0, -.013, 0)]), mat.chapa('#4a3d66')]], m, e); O.pon(new THREE.PlaneGeometry(w, h), lam, m.clone().multiply(lugar(0, .0, 0, -PI / 2)), e); };
  pant(PI / 2, .46, .26, P.rumbo);
  // debajo, puertas de armario de cocinas distintas, que cierran de milagro
  { const col = ['#d49674', '#86b9aa', '#e3d5f5', '#e3bd77', '#ecaabb', '#a78be0', '#abc8ec', '#f2c4a8', '#c98fbf', '#b3dccd'], n = col.length; for (let i = 0; i < n; i++) { const a = mezcla(.42, PI - .42, (i + .5) / n), h = a > 1.6 && a < 2.05 ? .34 : .46, y = .115 + h / 2, m = con.frente(a, y), lado = i % 2 ? 1 : -1; O.pon([[K.une([K.bloque(.44, h, .018, .007, 1), lugar(0, 0, .004, 0, 0, (az() - .5) * .016)]), i % 3 === 1 ? mat.chapa(col[i]) : mat.madera(col[i], { grano: 2 })], [K.une([K.esfera(.014, 10), lugar(lado * .17, h * .5 - .07, .026)], [K.cilindro(.02, .006, 12), lugar(lado * .17, h * .5 - .07, .012, PI / 2)]), mat.laton()]], m, e); } }
  // fila de abajo, con cinta en los botones que no
  const fr = (a, y, partes, ...m) => O.pon(partes, con.frente(a, y).multiply(lugar(...(m.length ? m : [0, 0, .001, PI / 2]))), e);
  for (const [a, b, l, w, col] of [[1.72, .56, P.no, .09, '#e07a8a'], [1.79, .56, P.tampoco, .13, '#e8a35c'], [1.87, .56, P.vale, .13, '#7fc0a0']]) { fr(a, b, M.boton(col, .017)); fr(a, b - .045, hoja(w, .035, l), 0, 0, .002, 0, 0, (a - 1.8) * .3); if (l !== P.vale) for (const s of [-1, 1]) fr(a, b, [[K.caja(.07, .012, .001, 0), mat.papel('#efe6d4')]], 0, 0, .015, 0, 0, s * .6); }
}

/* ------------------------------------------------------- lo que hay fuera */
function fuera(S, P, F) {
  const O = obra(S, { zona: 'fuera', choca: false, fino: .8 }), az = S.azar('mecedora-fuera');
  // porche: rejilla, barandilla, felpudo, buzón y farol
  { const l = []; for (let i = 0; i < 13; i++) l.push([K.caja(1.7, .022, .05, .006), lugar(0, -.012, .28 + i * .083)]); O.pon([[K.une(...l), mat.metal('#a99fc0')], [K.une([K.caja(.05, .07, 1.12, .01), lugar(-.84, -.03, .76)], [K.caja(.05, .07, 1.12, .01), lugar(.84, -.03, .76)], [K.caja(1.72, .07, .05, .01), lugar(0, -.03, 1.32)]), mat.chapa('#6f54b4')], [K.une(...[-1, 1].flatMap(s => [K.tubo(K.curva([[s * .84, 0, 1.28], [s * .85, .8, 1.28], [s * .85, .95, 1.16], [s * .85, .97, .7], [s * .86, .95, .26]], 24), .018), K.palo([s * .85, 0, .74], [s * .85, .96, .74], .013)])), mat.metal('#d9cfe6')], [K.une([K.caja(.72, .014, .42, .006), lugar(0, .006, .52)]), mat.tela('#d49674')]]); S.choque(K.caja(1.7, .1, 1.1, 0), { en: { x: 0, y: -.055, z: .78 } });
    O.pon([[K.chapa([[-.12, 0], [.12, 0], [.12, .14], [0, .2], [-.12, .14]], .16, { b: .012 }), mat.chapa('#dc94ac')], [K.une([K.caja(.15, .014, .01, .003), lugar(0, .125, .162)]), mat.goma()]], [1.0, 1.12, .14], {}); O.pon(hoja(.19, .066, P.buzon), [1.0, 1.19, .3025]);
    O.pon([[K.une(K.tubo(K.curva([[-.86, 2.04, .15], [-.86, 2.12, .32], [-.86, 2.04, .4]], 10), .011), [K.torno([[.008, .088], [.066, .054], [.07, .046], [.079, .046], [.082, .052], [.076, .062], [.012, .102], [0, .102]], 22), lugar(-.86, 1.93, .4)]), mat.metal('#d9cfe6')]]); O.pon([[K.une([K.esfera(.05, 14), lugar(-.86, 1.95, .4)]), mat.luz('#ffd9a0', 2)]], null, { luzPropia: 'proa' });
    const n = [0, 2.42, .195]; O.pon([[K.une([K.caja(1.56, .4, .03, .012), lugar(0, 0, -.017)]), mat.madera(NOGAL)], ...hoja(1.5, .34, P.nombre)], [...n, -.06], {}); }
  // luces de navegación: roja a babor y verde a estribor
  for (const [s, c] of [[-1, '#ff5a62'], [1, '#5affa0']]) { const p = [s * 5.9, 2.25, -5.4]; O.pon([[K.cilindro(.07, .05, 16), mat.metal('#8d84a4')]], [p[0], p[1] - .02, p[2], 0, 0, -s * .5], { zona: 'casco' }); O.pon([[K.une([K.cupula(.055, 16, 5), lugar(p[0] + s * .012, p[1] + .025, p[2], 0, 0, -s * .5)]), mat.luz(c, 3)]], null, { luzPropia: 'proa', zona: 'casco' }); }
  // antena, chimenea y un tendedero con un solo calcetín
  const T = { zona: 'casco' }; O.pon([[K.une(K.palo([.9, 2.8, -6.6], [.9, 4.5, -6.6], .022, 10), K.palo([.62, 4.1, -6.6], [1.18, 4.1, -6.6], .009, 6), K.palo([.7, 4.32, -6.6], [1.1, 4.32, -6.6], .008, 6), [K.esfera(.04, 12), lugar(.9, 4.53, -6.6)]), mat.metal('#d9cfe6')], [K.une([K.torno([[.13, 0], [.13, .5], [.17, .51], [.17, .56], [.1, .56], [.1, .4]], 22), lugar(-1.35, 2.58, -3.2)], [K.torno([[.2, .0], [.2, .015], [.03, .1], [0, .1]], 22), lugar(-1.35, 3.2, -3.2)], ...[0, 1, 2].map(i => K.palo([-1.35 + .13 * sin(i * 2.1), 3.1, -3.2 + .13 * cos(i * 2.1)], [-1.35 + .15 * sin(i * 2.1), 3.22, -3.2 + .15 * cos(i * 2.1)], .008, 6))), mat.metal('#8d84a4')], [K.une(K.palo([-1.0, 2.75, -8.6], [-1.0, 3.75, -8.6], .02, 8), K.tubo(K.panza([-1.0, 3.7, -8.6], [.9, 3.72, -6.6], .1, 14), .005, { lados: 5 })), mat.metal('#cfc4de')]], null, T); O.pon(C.calcetin('#e07a8a', .15), [-.32, 3.6, -7.9, PI / 2, .2, 0], T); O.pon([[K.une(...[-.36, -.25, .3, .42].map((x, i) => [K.caja(.012, .07, .02, .003), lugar(x, 3.62 + .05 * i * .3, -7.9 + (x + .3) * 1.05)])), mat.madera('#d0aa84')]], null, T);

  // lo que no cupo en la mudanza
  const caja = cajaDe([-6.5, -2.6, 1.9], [7.5, 4.2, 12]), f = (id, partes, p, r, k = 1, op = {}) => F.pon(id, k === 1 ? partes : C.mueve(partes, 0, 0, 0, 0, 0, 0, k), null, p, { zona: 'fuera', r, caja, ...op });
  f('butaca', butaca(), [-3.1, .3, 4.6], .7, 1, { calma: -2.45 }); f('caballito', caballito(), [2.9, 1.5, 5.2], .5); f('triciclo', triciclo(), [-1.7, 2.5, 6.6], .4); f('lampara', lamparaPie(), [4.4, -.5, 3.4], .7);
  f('caja-juguetes', centra(C.cajaCarton(.6, .42, .46, { abierta: true, lam: { m: P.juguetes, prop: .35 } }), .2), [-4.6, 1.9, 7.2], .45); f('caja-cocina', centra(C.cajaCarton(.52, .4, .42, { abierta: false, lam: { m: P.cocina, prop: .35 } }), .2), [3.7, 2.8, 7.4], .4); f('banera', banera(), [-2.4, -1.2, 7.8], .5); f('pelota', [[K.esfera(.16, 22), mat.liso('#e3bd77')], [K.torno([[.161, -.035], [.164, 0], [.161, .035]], 30), mat.liso('#8467c4')]], [1.9, -.7, 7.4], .2); f('cactus', cactus(), [5.2, 1.1, 6.0], .3);
}
const centra = (p, y) => C.mueve(p, 0, -y, 0);
function butaca() { const t = mat.tela('#8d6fd6'), u = mat.tela('#a78be0'); return centra([[K.une([K.bloque(.78, .3, .72, .1, 4), lugar(0, .3, 0)], [K.bloque(.76, .72, .24, .11, 4), lugar(0, .72, -.3, -.12)], ...[-1, 1].flatMap(s => [[K.bloque(.2, .34, .74, .095, 4), lugar(s * .37, .5, .0)], [K.bloque(.15, .4, .22, .07, 4), lugar(s * .36, .86, -.2, -.12, s * .3)]])), t], [K.une([K.bloque(.52, .16, .56, .07, 4), lugar(0, .5, .06)]), u], ...C.mueve([[K.cojin(.36, .13, .36), mat.tela('#f2c4a8')]], .08, .72, -.08, 1.2, .2, .3), [K.une(...[[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]) => [K.torno([[0, 0], [.018, 0], [.03, .16], [0, .16]], 12), lugar(a * .3, 0, b * .27)])), mat.madera(NOGAL)]], .5); }
function caballito() {
  const c = [[-.36, .3], [-.3, .5], [-.12, .56], [.1, .53], [.22, .6], [.28, .78], [.36, .86], [.38, .94], [.45, .84], [.56, .74], [.55, .67], [.44, .68], [.4, .56], [.34, .4], [.36, .1], [.27, .1], [.2, .33], [-.12, .33], [-.24, .1], [-.33, .1]].reverse(), s = new THREE.CatmullRomCurve3(c.map(([x, y]) => K.V3(x, y, 0)), true, 'catmullrom', .35).getSpacedPoints(64).slice(0, -1).map(p => [p.x, p.y]);
  const R = 1.05, pat = q => { const p = []; for (let i = 0; i <= 16; i++) { const a = mezcla(-.56, .56, i / 16); p.push([R * sin(a) + .02, .03 + R * (1 - cos(a)), q]); } return K.barrido(p, K.rect(.03, .05, .01), { arriba: [0, 1, 0] }); };
  return centra([[K.une([K.chapa(s, .07, { b: .016 }), lugar(0, 0, -.035)]), mat.madera('#efe4d6')], [K.une(pat(-.15), pat(.15), K.palo([-.28, .1, -.16], [-.28, .1, .16], .016), K.palo([.31, .1, -.16], [.31, .1, .16], .016), K.palo([.33, .72, -.15], [.33, .72, .15], .014)), mat.madera('#8467c4')], [K.une([K.bloque(.26, .05, .17, .024, 3), lugar(-.03, .57, 0, 0, 0, .05)]), mat.tela('#dc94ac')], [K.une(...Array.from({ length: 7 }, (_, i) => [K.elipsoide(.035, .05, .05, 10), lugar(.25 + i * .022, .62 + i * .052, 0, 0, 0, .5)])), mat.tela('#d0a050')], [K.une(...[-1, 1].map(q => [K.esfera(.012, 8), lugar(.44, .79, q * .035)])), mat.liso('#2e2c38')]], .45);
}
function triciclo() { const m = mat.metal('#dc94ac', { metal: .4 }), rueda = (r, x, y, z) => [[K.une([K.rosquilla(r, r * .16, 26, 8), por(lugar(x, y, z), lugar(0, 0, 0, 0, 0, PI / 2))]), mat.goma('#3a3048')], [K.une(...Array.from({ length: 4 }, (_, i) => { const a = PI * i / 4; return K.palo([x, y + r * cos(a), z + r * sin(a)], [x, y - r * cos(a), z - r * sin(a)], .004, 5); })), mat.metal('#d9cfe6')]]; return centra(C.compacta([...rueda(.15, 0, .15, -.27), ...rueda(.095, -.16, .095, .24), ...rueda(.095, .16, .095, .24), [K.une(K.tubo(K.curva([[0, .5, -.2], [0, .34, -.2], [0, .27, 0], [0, .12, .22]], 14), .016), K.palo([-.16, .095, .24], [.16, .095, .24], .011), K.tubo(K.curva([[-.02, .32, -.2], [-.04, .2, -.27], [-.04, .15, -.27]], 8), .01), K.tubo(K.curva([[.02, .32, -.2], [.04, .2, -.27], [.04, .15, -.27]], 8), .01)), m], [K.une(K.tubo(K.curva([[-.17, .5, -.13], [-.12, .53, -.19], [0, .52, -.21], [.12, .53, -.19], [.17, .5, -.13]], 16), .0095)), mat.metal('#d9cfe6')], [K.une([K.bloque(.19, .05, .2, .024, 3), lugar(0, .32, .08)]), mat.liso('#8467c4')], [K.une(...[-1, 1].map(s => [K.cilindro(.014, .07, 10), por(lugar(s * .175, .495, -.12), lugar(0, 0, 0, PI / 2 - .5))])), mat.goma('#e3bd77')]]), .28); }
const lamparaPie = () => centra([[K.une([K.torno([[0, 0], [.15, 0], [.155, .01], [.06, .03], [.014, .05]], 26), lugar()], K.palo([0, .04, 0], [0, 1.42, 0], .012, 10)), mat.laton()], [K.torno([[.21, 1.28], [.215, 1.285], [.125, 1.6], [.12, 1.595], [.205, 1.29]], 32), mat.tela('#f2c4a8', { translucido: .5 })]], .8);
const banera = () => centra([[K.superficie((u, v) => { const a = TAU * u, q = v * PI / 2, k = max(.05, cos(q) ** .4), p = .8; return [.3 * k * Math.sign(cos(a)) * abs(cos(a)) ** p, .26 - .24 * sin(q), .44 * k * Math.sign(sin(a)) * abs(sin(a)) ** p]; }, 34, 10, { gira: true }), mat.liso('#9ccbbd', { dosCaras: true, rugosidad: .3 })], [K.tubo(Array.from({ length: 36 }, (_, i) => { const a = TAU * i / 36, p = .8; return K.V3(.31 * Math.sign(cos(a)) * abs(cos(a)) ** p, .262, .45 * Math.sign(sin(a)) * abs(sin(a)) ** p); }), .014, { cerrado: true, lados: 8 }), mat.liso('#679f92')]], .13);
const cactus = () => centra([[K.torno([[0, 0], [.07, 0], [.09, .12], [.1, .125], [.1, .15], [.085, .15], [.082, .13]], 24), mat.liso('#d49674')], [K.une([K.disco(.083, 18), lugar(0, .132, 0)]), mat.mate('#4a3a3a')], [K.une([K.elipsoide(.055, .15, .055, 14), lugar(0, .26, 0)], K.tubo(K.curva([[.04, .24, 0], [.1, .25, 0], [.115, .3, 0], [.115, .35, 0]], 10), t => .026 - .004 * t, { lados: 10 }), [K.esfera(.022, 10), lugar(.115, .352, 0)], K.tubo(K.curva([[-.04, .29, 0], [-.085, .3, 0], [-.095, .34, 0], [-.095, .37, 0]], 10), .021, { lados: 10 }), [K.esfera(.021, 10), lugar(-.095, .372, 0)]), mat.planta('#679f92')], [K.une([K.esfera(.022, 10), lugar(0, .415, 0)]), mat.tela('#dc94ac')]], .22);

/* ---------------------------------------------------------------- puerta */
/** La puerta de la calle: dos hojas de distinto padre. Sin corriente va a manivela; con ella, se abre sola. */
function puerta(S, est) {
  const W = .54, H = 2.13, C1 = .31, hojas = [-1, 1].map((s, k) => {
    const c = [[0, 0], [W, 0]]; for (let i = 0; i <= 8; i++) { const a = PI / 2 * i / 8; c.push([W * cos(a), H - C1 + C1 * sin(a)]); } const pts = s < 0 ? c.map(([x, y]) => [-x, y]).reverse() : c, ojo = [s * .27, 1.5], aro = K.torno([[.1, 0], [.135, 0], [.135, .012], [.125, .02], [.105, .02], [.1, .012], [.1, 0]], 26), col = ['#dc94ac', '#86b9aa'][k];
    const l = [[K.une([K.chapa(pts, .056, { b: .008, huecos: [K.silueta('circulo', .105, 22).map(([x, y]) => [x + ojo[0], y + ojo[1]])] }), lugar(0, 0, -.028)]), mat.chapa(col)], [K.une([K.disco(.108, 22), lugar(ojo[0], ojo[1], .004, PI / 2)], [K.disco(.108, 22), lugar(ojo[0], ojo[1], -.004, -PI / 2)]), { tipo: 'vidrio', color: '#251d44', rugosidad: .12 }]];
    for (const q of [-1, 1]) l.push([K.une([aro, lugar(ojo[0], ojo[1], q * .027, q * PI / 2)], [K.palo([s * .1, .92, q * .062], [s * .1, 1.2, q * .062], .011, 9), lugar()], ...[.94, 1.18].map(y => [K.palo([s * .1, y, q * .026], [s * .1, y, q * .062], .007, 7), lugar()])), mat.laton()], [K.une([K.bloque(.36, .5, .014, .006, 1), lugar(s * .28, .5, q * .032)]), mat.chapa(['#8467c4', '#e3bd77'][k])], [K.une([K.bloque(.36, .2, .014, .006, 1), lugar(s * .28, .13, q * .032)]), mat.goma('#5b5270')]);
    l.push([K.une([K.caja(.016, H - .02, .064, .004, { apoyada: true }), lugar(s * .0045, 0, 0)]), mat.goma('#3a3048')]); return S.movil(C.compacta(l), { en: { x: 0, y: .006, z: -.03 }, zona: '', choca: true });
  });
  const p0 = [.82, 1.04, .165]; const giro = S.movil(C.compacta([[K.une([K.torno([[0, .03], [.02, .03], [.024, .02], [.024, 0]].reverse(), 16), lugar(0, 0, .01, PI / 2)], K.palo([0, 0, .03], [0, .14, .03], .0095, 8), [K.esfera(.013, 10), lugar(0, .14, .03)]), mat.laton()], [K.une([K.cilindro(.015, .075, 14, .004), lugar(0, .14, .035, PI / 2)]), mat.madera('#a87f5e')]]), { en: { x: p0[0], y: p0[1], z: p0[2] }, zona: 'fuera' });
  S.pieza(K.une([K.torno([[.062, 0], [.066, .006], [.056, .014], [.03, .018], [0, .018]], 26), lugar(p0[0], p0[1], p0[2] - .004, PI / 2)]), mat.metal('#8d84a4'), { zona: 'fuera', choca: false });
  let k = est.puerta / 3, sola = false; const p = { hojas, get k() { return k; }, abre(ya) { est.puerta = 3; if (ya) { k = 1; p.pon(); } }, sola(si) { sola = si; },
    paso(dt) { const c = S.capitan.pos, cerca = Math.hypot(c.x, c.z) < (k > .5 ? 3 : 2.3), a = sola ? (cerca ? 1 : 0) : est.puerta / 3; if (abs(a - k) < 1e-4) return; if (sola && abs(a - k) > .98) S.sonido.golpe({ tipo: 'metal', en: hojas[0].position, fuerza: .5 }); k += K.topa(a - k, -dt * (sola ? 1.3 : .55), dt * (sola ? 1.3 : .55)); p.pon(); },
    pon() { const e = K.suave(0, 1, k); hojas[0].position.x = -.5 * e; hojas[1].position.x = .5 * e; giro.rotation.z = -k * TAU * 1.5; } }; p.pon();
  S.usar({ id: 'manivela', en: new THREE.Vector3(p0[0], p0[1], .26), radio: 1.8, margen: .2, texto: 'Girar la manivela', cuando: () => est.puerta < 3 && !sola, hacer() { est.puerta++; S.guardar(); S.sonido.golpe({ tipo: 'metal', en: giro.position, fuerza: .9 }); S.sonido.ruido({ hz: 260, a: 140, dura: 1.1, q: 1.6, fuerza: .22, en: giro.position, ataque: .1 }); S.capitan.vel.x += .12; S.emitir('manivela', { vueltas: est.puerta }); if (est.puerta >= 3) S.aviso('Abierta. Con corriente se abriría sola.'); } });
  return p;
}

/* ----------------------------------------------------------------- vida */
const SOL = [.62, .46, -.52], V3 = (x, y, z) => new THREE.Vector3(x, y, z);
/** Lo que se oye en la radio, por banda y punto. El resto es un siseo agradable. */
const EMISORAS = { '0.5': 'Parte del tiempo en Thalassa: mojado.', '1.6': 'Una voz lee nombres de faros, muy despacio. Da sueño.', '2.4': 'Concurso de nudos. Lleva nueve años en la misma ronda.', '3.3': 'Mmm, mmm, mmm… (se repite)', '4.1': 'Anuncio de colchones. Es muy bueno.' };

export async function construir(S) {
  const est = S.estado; est.carga ??= 0; est.puerta ??= 0; est.radio ??= [1, 2]; est.luna ??= true; const F = sueltos(S), quien = { asiento: null };
  S.progreso(.05, 'Buscando la llave debajo del felpudo'); casco(S, S.azar('mecedora')); await S.respiro();
  S.progreso(.3, 'Ahuecando las paredes'); salas(S, S.azar('mecedora-salas')); await S.respiro();
  S.progreso(.55, 'Contando las tazas'); const P = papeles(S); await S.respiro(); const cosas = amueblar(S, P, F); await S.respiro();
  S.progreso(.8, 'Dejando flotar lo que sobra'); fuera(S, P, F); await S.respiro(); dentro(S, P, F); const E = puerta(S, est);
  S.propio(crearCielo({ ventana: ficha.ventana, arriba: '#0a0720', horizonte: '#1d1238', abajo: '#120a26', caida: 1.6, estrellas: 2600, semilla: 41, nebulosa: { a: '#5a3fa8', b: '#d07ab0', eje: [.3, .82, .48], fuerza: .55 }, sol: { dir: SOL, color: '#fff0dc', fuerza: .5 }, planetas: [{ dir: [-.46, -.03, -1], radio: 13, a: '#a86f9c', b: '#f0c3a4', eje: [.32, 1, .22], anillo: 2.1, brillo: .75 }, { dir: [-1.05, .38, -1], radio: 1.5, a: '#8d84b8', b: '#d9d2f0' }] }, S.uniformes).grupo, { cubre: true });
  luces(S); zonas(S, () => E.k > .01);

  // lo que se mueve porque alguien lo mueve
  const cab = { zona: 'cabina' }, sillon = S.movil(M.sillon(), { en: { x: -.12, y: 0, z: -8.42 }, ...cab }), rueda = S.movil(M.volante(), { en: { x: .42, y: .3, z: -7.42 }, ...cab }), biela = S.movil([[K.une(K.palo([0, 0, 0], [0, 0, 1], .011, 8), [K.esfera(.022, 10), lugar()], [K.esfera(.022, 10), lugar(0, 0, 1)]), mat.laton()]], { en: { x: .3, y: .2, z: -7.8 }, ...cab });
  const cesta = S.movil(M.cesta(), { en: { x: 4.86, y: 1.04, z: -4.5 }, zona: 'cuna' }), pin = S.movil([[K.une([K.caja(.0045, .085, .003, .001), lugar(0, .032, 0)], [K.cilindro(.009, .006, 14), lugar(0, 0, -.001, PI / 2)]), mat.liso('#d8566f')]], { en: { x: -1.62, y: 1.42, z: Z.cabA - .082, ry: PI }, ...cab });
  S.pieza(new THREE.PlaneGeometry(.26, .09), P.copiloto, { en: { x: 4.86, y: 1.0, z: -5.05, rx: -.18 }, zona: 'cuna', choca: false });
  { const q = absideF(1)(PI / 2, LAT.v(1.44) * 2); S.pieza(K.chapa(K.silueta('circulo', .3), .012, { huecos: [K.silueta('estrella', .15)], b: .002 }), mat.madera('#8467c4'), { en: K.contra(q.p.map((x, k) => x + q.n[k] * .035), q.n), zona: 'cuna', choca: false }); }
  const movil = movilCuna(S), radio = laRadio(S, est, cosas, () => corriente()), jugar = consolaViva(S, cosas, () => corriente());
  const luna = S.movil(M.luzLuna(1.05, 'noche'), { en: { x: cosas.luna[0], y: cosas.luna[1], z: cosas.luna[2], ry: -.9 }, zona: 'cuna' });

  // la corriente: cada vaivén carga un sexto de noche
  let mece = 0, vel = 0, giro = 0, encendida = !!est.encendida, tope = 6, cruje = 6, muelle = 5.2, guia = null, suelto = true, avisa = true; const peso = gravedadDentro(S, (p, m) => enCasa(p, m) ? 0 : null), corriente = () => encendida || est.carga >= 3, motor = S.sonido.fondo({ tipo: 'maquina', fuerza: encendida ? .2 : 0, en: V3(.5, .4, -7.5), alcance: 14 });
  const grupos = (s = 1.6) => { S.luces.poner('casa', encendida ? 1 : 0, s); S.luces.poner('proa', encendida ? 1 : 0, s * 1.8); if (corriente()) S.luces.poner('noche', est.luna ? 1 : 0, .5); };
  const enciende = ya => { encendida = est.encendida = true; est.carga = 6; est.puerta = 3; E.sola(true); grupos(ya ? 0 : 1.8); if (ya) S.luces.poner('noche', est.luna ? 1 : 0, 0); motor.fuerza?.(.2, 3); F.posar(ya); if (!ya) { S.guardar(); S.emitir('encendido', {}); if (avisa) S.aviso('La nave se despierta. Las cosas, a su sitio.'); [220, 329.6, 440, 554.4, 659.3].forEach((hz, i) => S.sonido.campana({ hz, fuerza: .07, dura: 4, retraso: i * .35 })); } };
  const empuja = (f = 1) => {
    vel += (mece >= 0 && vel >= 0 ? 1 : -1) * .85 * f; if (abs(vel) < .3) vel = .85 * f; S.sonido.golpe({ tipo: 'madera', en: sillon.position, fuerza: .7 }); if (S.capitan.modo === 'flotar') S.capitan.vel.addScaledVector(S.capitan.mira, -.45); if (encendida) return;
    if (est.carga >= tope) return S.emitir('mecer', { carga: est.carga, lleno: true }); est.carga++; S.guardar(); S.emitir('mecer', { carga: est.carga }); if (est.carga === 3) { grupos(); S.aviso('Hay corriente para una luz pequeña. Y para una radio.'); } if (est.carga >= 6) enciende(false);
  };
  S.usar({ id: 'mecer', en: V3(.1, .72, -8.2), radio: 1.9, texto: 'Mecer el sillón', cuando: () => suelto && !S.capitan.sentado, hacer: () => empuja() });
  const delante = V3(0, 0, 0); S.usar({ id: 'mecerse', en: delante, radio: 1, texto: 'Mecerse', cuando: () => suelto && quien.asiento === 'sillon', hacer: () => empuja() });
  const asiento = (id, o) => S.asiento({ id, ...o, alSentarse() { quien.asiento = id; }, alLevantarse() { quien.asiento = null; } });
  asiento('sillon', { en: sillon, alto: 1.2, mira: V3(-.12, 1.3, -14), texto: 'Sentarse en el sillón' }); asiento('butaca', { en: F.de('butaca').g, alto: .78, mira: V3(0, 1, -2), texto: 'Sentarse en la butaca' });
  asiento('litera', { en: V3(-4.78, .52, -4.9), alto: .34, mira: V3(-5.05, 2.3, -4.3), texto: 'Tumbarse a mirar el techo' });
  S.usar({ id: 'luna', en: luna, radio: 1.7, texto: 'Encender o apagar la luna', cuando: () => !luzNoche.fija, hacer() { S.sonido.golpe({ tipo: 'metal', en: luna.position, fuerza: .25, hz: 2.4 }); if (!corriente()) return S.aviso('Sin corriente. El sillón sabrá algo.'); luzNoche.enciende(!est.luna); } });
  const luzNoche = { fija: false, objeto: luna, get encendida() { return corriente() && est.luna; }, enciende(si) { est.luna = si; S.guardar(); S.luces.poner('noche', si && corriente() ? 1 : 0, .5); S.emitir('luna', { encendida: si }); } };
  if (encendida) enciende(true); else { S.luces.poner('casa', 0, 0); S.luces.poner('proa', 0, 0); S.luces.poner('noche', corriente() && est.luna ? 1 : 0, 0); }

  const q = V3(0, 0, 0), a = V3(0, 0, 0), b = V3(0, 0, 0), eje = V3(0, 0, 1); let brilla = 1;
  return {
    actualizar(dt, t) {
      F.actualizar(dt, t, quien.asiento); E.paso(dt); movil.paso(dt, t); radio.paso(dt); jugar.paso(dt); delante.copy(S.camara.position).addScaledVector(S.capitan.mira, .2);
      // el sillón es un péndulo con muelle; la rueda y la cuna van con él, y la primera luz también
      if (guia) { const m = guia(dt); if (dt > 0) vel = (m - mece) / dt; mece = m; } else { vel += (-mece * muelle - vel * (encendida ? .16 : .3)) * dt; mece += vel * dt; } const ang = K.topa(mece, -.6, .6) * .34; sillon.rotation.x = ang; sillon.position.z = -8.42 - ang * 1.25; giro += abs(vel) * dt * 5.5 + (encendida ? dt * .5 : 0); rueda.rotation.x = giro; cesta.rotation.z = ang * .55;
      if (!corriente()) S.luces.poner('noche', est.carga ? min(.85, abs(vel) * 1.1) * (.7 + .3 * sin(giro * 3)) : 0, .12);
      a.set(.21, .14 + .06 * sin(ang), -8.42 - ang * 1.25 + .5); b.set(.385, .3 + .11 * cos(giro), -7.42 + .11 * sin(giro)); biela.position.copy(a); q.copy(b).sub(a); biela.scale.set(1, 1, q.length()); biela.quaternion.setFromUnitVectors(eje, q.normalize());
      const r = mezcla(2.2, -2.2, K.topa((est.carga + .06 * sin(t * 7) * min(1, est.carga)) / 6)); pin.rotation.z += (r - pin.rotation.z) * min(1, dt * 3);
      const tumbado = quien.asiento === 'litera' ? 2.6 : 1; brilla += (tumbado - brilla) * min(1, dt * .7); cosas.estrellas.brillo = brilla;
      // despierta, la gravedad es de puertas adentro: en sus cinco salas. Por fuera del casco se sigue flotando, también detrás de la puerta
      peso.paso(dt, encendida);
      if (!encendida && (cruje -= dt) < 0) { cruje = 7 + 9 * Math.random(); S.sonido.golpe({ tipo: 'madera', en: V3(-2 + 4 * Math.random(), 2, -9 + 7 * Math.random()), fuerza: .16, hz: .6 }); }
    },
    puntos: { sonda: V3(4.82, 1.42, -4.98), cuna: V3(4.86, .585, -4.72), sillon: V3(-.12, 1.1, -8.42), hueco: V3(...cosas.hueco), libelula: V3(3.4, -1.2, 13.5) },
    piezas: { movil, radio, luzNoche, sillon: { objeto: sillon, empuja, enciende, get carga() { return est.carga; }, get tope() { return tope; }, set tope(n) { tope = n; }, pon(n) { est.carga = n; grupos(0); }, get ocupado() { return quien.asiento === 'sillon'; }, get mece() { return mece; }, set compas(seg) { muelle = seg ? (TAU / seg) ** 2 : 5.2; }, set guia(f) { guia = f; }, set libre(si) { suelto = si; }, set avisa(si) { avisa = si; } }, cesta, sueltos: F, puerta: E, get encendida() { return encendida; } },
  };
}
// el techo es curvo: volando a ras del casco se está fuera, aunque la caja de la sala llegue hasta ahí
const bajo = (sec, r, k = 1.15) => r > k ? -9 : sec.alto(sec.W * r), lado = (p, k) => bajo(LAT, Math.hypot((p.z - Z.lado) / LAT.W, max(0, abs(p.x) - X.recto) / LL), k), TECHO = { recibidor: p => REC.alto(p.x), cocina: p => abs(p.x) > 2.4 && abs(p.z - Z.lado) < .72 ? 2.1 : COC.alto(p.x) /* los arcos de los camarotes */, cabina: (p, k) => bajo(CAB, Math.hypot(p.x / CAB.W, max(0, Z.cabB - p.z) / LP), k), litera: lado, cuna: lado };
/** ¿Está el capitán en una de las cinco salas (x0, x1, z0, z1), con `m` metros de margen? Lo que cuenta son los ojos: flotando, los pies no chocan con nada, y por encima del tejado asoman dentro. */
const SALAS = { recibidor: [-1.3, 1.3, -2.28, .1], cocina: [-2.95, 2.95, -6.73, -2.28], cabina: [-2.8, 2.8, -11.3, -6.73], litera: [-6, -2.95, -6.4, -2.6], cuna: [2.95, 6, -6.4, -2.6] }, enCasa = (p, m) => p.y > -1.3 && Object.entries(SALAS).some(([id, [a, b, c, d]]) => p.x > a - m && p.x < b + m && p.z > c - m && p.z < d + m && p.y + 1.65 < TECHO[id](p, 1));
function zonas(S, abierta) {
  const z = (id, nombre, a, b, eco, se_ve, exterior = false) => S.zona(id, { nombre, caja: [a, b], eco, se_ve, exterior, ...(TECHO[id] ? { dentro: p => p.y + .65 < TECHO[id](p, 1) } : {}) }), casa = Object.keys(SALAS);   // las hojas de la puerta no son de ninguna sala
  z('costado', 'Junto a La Mecedora', [-20, -20, -20], [20, 20, 20], 0, undefined, true); z('fuera', 'Junto a La Mecedora', [-3.8, -9, .1], [3.8, 10, 19], 0, ['casco', 'recibidor', 'cocina', 'cabina'], true); z('recibidor', 'El recibidor', [-1.3, -.2, -2.28], [1.3, 2.6, .1], .1, [...casa, 'fuera']); z('cocina', 'La cocina', [-2.95, -.2, -6.73], [2.95, 2.8, -2.28], .16, [...casa, 'fuera']);
  z('cabina', 'La cabina', [-2.8, -.2, -11.3], [2.8, 2.8, -6.73], .14, ['cocina', 'recibidor', 'fuera']); z('litera', 'La litera', [-6, -.2, -6.4], [-2.95, 2.6, -2.6], .06, ['cocina', 'cuna']); z('cuna', 'El cuarto de la cuna', [2.95, -.2, -6.4], [6, 2.6, -2.6], .06, ['cocina', 'litera']);
  // por dónde se ve de un sitio a otro
  const h = (a, b, en, ancho, alto, abierto = null) => S.hueco?.({ entre: [a, b], en, ancho, alto, abierto }), siempre = (a, b) => h(a, b, lugar(0, 0, 0), 90, 90); siempre('costado', 'fuera'); siempre('costado', 'casco'); h('costado', 'recibidor', lugar(0, 1.1, -.03), 1.3, 2.3, abierta); h('recibidor', 'cocina', lugar(0, 1.15, -2.28), 1.3, 2.4); h('cocina', 'cabina', lugar(0, 1.15, -6.73), 2.2, 2.4); h('cocina', 'litera', lugar(-2.95, 1.15, -4.5, 0, PI / 2), 1.3, 2.4); h('cocina', 'cuna', lugar(2.95, 1.15, -4.5, 0, PI / 2), 1.3, 2.4);
  for (const [q, s] of [['litera', -1], ['cuna', 1]]) h(q, 'costado', lugar(s * 5.85, 1.44, -4.5, 0, PI / 2), .75, .75); h('cocina', 'costado', lugar(0, 2.85, -4.5, PI / 2), 1, 1); for (const [a, w] of [[27, 1.35], [53, 1.35], [90, 2.3], [127, 1.35], [153, 1.35]]) { const f = a * PI / 180; h('cabina', 'costado', lugar(-2.68 * cos(f), 1.6, -8.4 - 2.6 * sin(f), 0, Math.atan2(-cos(f), -sin(f))), w, 1.45); }
  S.limite({ centro: { x: 0, y: .8, z: 1 }, radio: 15, blando: 5 }); S.libelula?.({ en: { x: 3.4, y: -1.2, z: 13.5, ry: .5 }, zona: 'fuera', salida: false }); C.suelas(S, { x: 3.4, y: -1.2, z: 13.5, ry: .5 }, 'fuera'); S.salida({ en: V3(3.0, .3, 12.4), radio: 2.6, texto: 'Volver a la Libélula' }).atraves = true;
}
/** Lo suelto de dentro y todo lo que se lee o se mira. */
function dentro(S, P, F) {
  const coc = cajaDe([-2, .5, -6.2], [2, 2.05, -2.8]), cu = cajaDe([3.2, .4, -5.8], [4.3, 1.9, -3.3]), li = cajaDe([-4.6, .8, -5.6], [-3.2, 1.9, -3.4]), mesa = .722, zc = { zona: 'cocina', caja: coc }, zu = { zona: 'cuna', caja: cu }, zl = { zona: 'litera', caja: li };
  F.pon('taza', C.taza('#ecaabb'), [1.58, mesa, -3.38, 0, 2], [.5, 1.35, -3.5], { ...zc, suena: 'piedra', r: .06, ficha: { texto: 'Coger la taza', titulo: 'Una taza de más', nota: 'Las tres se fueron. Esta es la cuarta: o contaron mal, o es para quien pase.' } }); F.pon('cuchara', C.cuchara(), [1.72, mesa, -3.45, 0, .8], [-.7, 1.7, -3.9], { ...zc, suena: 'metal', r: .06 });
  ['#d8566f', '#4a78c8', '#4f9f7c'].forEach((c, i) => F.pon('cera' + i, C.mueve(C.cera(c), 0, .006, 0, PI / 2), [1.92 + i * .035, mesa, -3.3 + i * .05, 0, .4 + i * .7], [.9 - i * .5, 1.5 + .25 * i, -4.4 - i * .4], { ...zc, r: .05 }));
  F.pon('medio', C.papel(.3, .22, P.medio), [1.88, mesa + .006, -3.12, -PI / 2, 0, -.5], [-1.0, 1.35, -5.2], { ...zc, suena: 'tela', r: .14, ficha: { texto: 'Mirar el dibujo', titulo: 'Un dibujo a medias', nota: 'Hay una persona entera y otra que solo tiene brazo. Se ve que era hora de irse.' } });
  F.pon('globo', globo(), [1.0, 2.05, -5.5], [.7, 2.0, -5.6], { ...zc, suena: 'tela', r: .2, lento: 1.5 });
  F.pon('oso', [...C.oso('#b9916c', 1.25), ...C.parches(P.parche1, P.parche2, 1.25)], [3.36, .01, -5.62, 0, .5], [3.7, 1.25, -5.1], { ...zu, suena: 'tela', r: .18, ficha: { texto: 'Coger el oso', titulo: 'Un oso con dos parches', nota: 'Un parche tapa un roto. El otro tapa el primero.' } }); F.pon('loco', [...C.locomotora(), ...C.locoDetalles(P.expres)], [3.9, .02, -4.75, 0, 2.6], [3.5, .8, -4.2], { ...zu, r: .1, ficha: { texto: 'Coger la locomotora', titulo: 'Faro Exprés', nota: 'Lo pone por debajo. Tiene marcas de dientes, pequeños y de dos en dos.' } });
  P.letras.forEach((l, i) => F.pon('cubo' + i, C.cubo(.062, '#d9bd96', l), [4.0 - .068 * i + .0, .976, -2.99, 0, PI + (i - 1.5) * .06], [3.45 + i * .22, 1.3 + .22 * sin(i * 2), -3.7 - .3 * cos(i * 3)], { ...zu, r: .07 }));
  F.pon('calcetin', C.calcetin('#ecaabb'), [-3.55, .012, -4.05, 0, 1], [-3.7, 1.5, -4.3], { ...zl, suena: 'tela', r: .09 }); F.pon('cojin', [[K.cojin(.3, .11, .3), mat.tela('#e3bd77')]], [-3.7, .06, -5.2, .0, .5], [-3.9, 1.2, -5.2], { ...zl, suena: 'tela', r: .17 });

  // la nota de la puerta, con su cinta
  S.pieza(new THREE.PlaneGeometry(.2, .27), P.nota, { en: { x: -.76, y: 1.5, z: .1635, rz: .04 }, zona: 'fuera', choca: false }); S.pieza(K.caja(.06, .022, .002, 0), mat.papel('#e3d5f5'), { en: { x: -.76, y: 1.635, z: .166, rz: -.1 }, zona: 'fuera', choca: false });
  S.nota({ id: 'nota-puerta', en: V3(-.76, 1.5, .2), titulo: 'En la puerta', texto: ['Me he cambiado de nave. Ahora somos tres y aquí cabíamos dos y medio. Coged lo que queráis.', 'La que canta es Nana: esa no es nuestra, estaba antes.'] }).margen = .06;   // pegada a la puerta: con el margen de siempre, su letrero salía también dentro
  S.nota({ id: 'buzon', en: V3(1.0, 1.2, .32), titulo: 'Un cuento en el buzón', texto_accion: 'Mirar en el buzón', texto: ['Era un faro que se quedaba dormido.', 'Las naves, por no despertarlo, aprendieron a llegar a oscuras.'], firma: 'Sin firma. En el sobre pone «Cuentos sí».', boton: 'Dejarlo en el buzón' });
  S.nota({ id: 'marcas', en: V3(.71, .92, Z.recB + .05), radio: 1.5, titulo: 'En el marco de la puerta', texto_accion: 'Mirar las marcas', texto: ['52. 61. 70. 77, de puntillas.', '82: ya no cabemos.'], boton: 'Seguir' });
  S.nota({ id: 'lista', en: V3(-2.0, .9, -6.36), radio: 1.5, titulo: 'En la puerta de la nevera', texto_accion: 'Leer la lista', texto: ['Se viene: las tres tazas, la manta buena y el cuaderno azul.', 'Se queda: el sillón, que no pasa por la puerta (probado), y Nana, que estaba antes.'], boton: 'Dejarla en la nevera' });
  S.nota({ id: 'dinamo', en: V3(1.62, 1.42, Z.cabA - .05), radio: 1.6, titulo: 'Al lado de la dinamo', texto_accion: 'Leer el cartel', texto: 'El sillón mueve la biela. La biela mueve la rueda. Seis vaivenes: una noche.', boton: 'Seguir' });
  const mira = (id, p, radio, texto, aviso) => S.usar({ id, en: V3(...p), radio, texto, hacer() { S.sonido.golpe({ tipo: 'tela', fuerza: .4 }); S.aviso(aviso); } });
  mira('dibujos', [-2.0, 1.32, -6.14], 1.5, 'Mirar los dibujos', 'Dos personas grandes, una pequeña y un altavoz. El altavoz sale en todos.'); mira('ganchos', [-2.5, 1.34, -2.86], 1.5, 'Mirar los ganchos', 'Dos ganchos altos y uno bajo. Las tazas se han ido.');
  mira('hueco', [-3.72, 1.14, -3.05], 1.5, 'Mirar el hueco de la balda', 'Falta uno, del tamaño de un cuaderno. Alguien ha escrito: «Este se viene».'); mira('cajon', [-3.7, .3, -5.86], 1.7, 'Mirar el cajón', 'El primer mes durmió en este cajón. El segundo, también.');
  mira('colgador', [-.95, 1.0, -.42], 1.5, 'Mirar el chubasquero', 'Tres perchas altas y una a la altura de la rodilla. Se ha quedado pequeño.'); mira('pared', [4.95, .5, -3.35], 1.6, 'Mirar la pared', 'Llega hasta donde llega el brazo. Nadie lo ha borrado.');
  // con la portada hacia +Z, que es lo que se ve al cogerlo; el lomo queda a su izquierda
  S.objeto({ id: 'cuento', partes: [...C.mueve(C.libro(.026, .21, .15, '#7f9cd4'), lugar(0, 0, 0, 0, -PI / 2)), [K.une([new THREE.PlaneGeometry(.15, .21), lugar(0, .105, .0136)]), P.cuentos], [K.une([new THREE.PlaneGeometry(.026, .21), lugar(-.0756, .105, 0, 0, -PI / 2)]), P.lomo], [K.une([new THREE.PlaneGeometry(.15, .21), lugar(0, .105, -.0136, 0, PI)]), P.contra]], en: { x: 2.12, y: .75, z: -5.98, rx: 0, ry: PI / 2 - 1.2, rz: 0 }, zona: 'cocina', texto: 'Coger un cuento', titulo: 'Cuentos para dormir a una nave', nota: 'Falta el último. En la página en blanco pone: «Invéntatelo».', llevar: true, textoLlevar: 'Llevárselo a bordo', textoDejar: 'Dejarlo en la caja' });
}
/** El móvil de la cuna: gira apenas, y cada figura tiene su nota. Las cinco son de la misma familia, así que en cualquier orden suenan bien. */
function movilCuna(S) {
  const cae = [.2, .27, .17, .25, .21], NOTAS = [1318.5, 659.3, 1760, 880, 1046.5], DE = ['la luna', 'el pez', 'la estrella', 'la nave', 'la nube'], aro = S.movil(M.aroMovil(cae), { en: { x: 4.82, y: 1.5, z: -4.2 }, zona: 'cuna' }), figuras = M.FIGURAS.map(f => Object.assign(S.movil(M.figura(f.id, f.c, f.r), { zona: 'cuna' }), { golpe: 0, fase: 0, luz: 0, id2: f.id }));
  const m = { aro, figuras, notas: NOTAS, nombres: M.FIGURAS.map(f => f.id), suena(i, f = 1) { figuras[i].golpe = 1; figuras[i].fase = 0; figuras[i].luz = 1; S.sonido.campana({ hz: NOTAS[i], fuerza: .13 * f, dura: 2.6, en: figuras[i].position, alcance: 16 }); }, toca(i) { m.suena(i); S.emitir('figura', { i, id: M.FIGURAS[i].id }); },
    paso(dt, t) { const g = t * .12; aro.rotation.y = g; figuras.forEach((f, i) => { const an = g + TAU * i / 5; f.golpe *= Math.exp(-dt * 1.3); f.luz *= Math.exp(-dt * 1.6); f.fase += dt * 7; f.brillo = f.luz; f.position.set(4.82 + .2 * sin(an), 1.5 - f.cae - .045, -4.2 + .2 * cos(an)); f.rotation.set(0, an + .5 * sin(t * .7 + i * 1.3) + f.golpe * sin(f.fase) * .8, f.golpe * .5 * sin(f.fase * 1.1)); }); } };
  figuras.forEach((f, i) => { f.cae = cae[i]; S.usar({ id: 'figura-' + M.FIGURAS[i].id, en: f, radio: 1.5, tol: .16, texto: 'Tocar ' + DE[i], cuando: () => f.visible, hacer: () => m.toca(i) }); }); return m;
}
/** La radio de la balda: el dial grande cambia de banda (cinco) y el pequeño afina (ocho puntos). */
function laRadio(S, est, cosas, corriente) {
  const R = cosas.radio, zona = 'cuna', p = V3(R[0], R[1] + .14, R[2] - .12), diales = [1, -1].map((s, i) => { const g = S.movil(C.mueve(M.dial(), 0, 0, 0, 0, 0, 0, i ? .8 : 1.15), { en: { x: R[0] - .1 + s * .045, y: R[1] + .075, z: R[2] - .0955, rx: -PI / 2 }, zona }); g.q0 = g.quaternion.clone(); g.gira = 0; return g; }), aguja = S.movil([[K.caja(.003, .06, .002, 0), mat.liso('#d8566f')]], { en: { x: R[0] - .1, y: R[1] + .175, z: R[2] - .0995 }, zona }), qy = new THREE.Quaternion(), ejeY = V3(0, 1, 0);
  const siseo = S.sonido.fondo({ tipo: 'lluvia', fuerza: 0, en: p, alcance: 6 }), r = { fija: false, diales, aguja, en: p, pon(a, b) { est.radio = [a, b]; }, emisoras: { ...EMISORAS }, get punto() { return est.radio.join('.'); }, get frecuencia() { return (est.radio[0] + est.radio[1] / 8) / 5; }, gira(i) { est.radio[i] = (est.radio[i] + 1) % [5, 8][i]; S.guardar(); S.sonido.golpe({ tipo: 'metal', en: p, fuerza: .2, hz: 3 }); if (!corriente()) return S.aviso('Sin corriente. El sillón sabrá algo.'); siseo.fuerza?.(r.emisoras[r.punto] ? .03 : .16, .2); S.emitir('radio', { banda: est.radio[0], afina: est.radio[1], punto: r.punto }); if (r.emisoras[r.punto]) { S.sonido.tono({ hz: 660, dura: .12, fuerza: .08, en: p }); S.aviso(r.emisoras[r.punto]); } },
    paso(dt) { const f = [est.radio[0] / 5, est.radio[1] / 8]; diales.forEach((g, i) => { const a = -f[i] * TAU * .8 + 1.2; g.gira += (a - g.gira) * min(1, dt * 12); g.quaternion.copy(g.q0).multiply(qy.setFromAxisAngle(ejeY, g.gira)); }); const x = R[0] - .1 + .07 - .14 * r.frecuencia; aguja.position.x += (x - aguja.position.x) * min(1, dt * 7); if (!corriente()) siseo.fuerza?.(0, .2); } };
  diales.forEach((g, i) => S.usar({ id: i ? 'dial-fino' : 'dial-banda', en: g, radio: 1.5, tol: .2, texto: i ? 'Afinar con el dial pequeño' : 'Girar el dial grande', cuando: () => !r.fija, hacer: () => r.gira(i) })); return r;
}
/** Los tres botones con cinta y el volante de juguete, que son los mandos de quien pilotaba desde el suelo. */
function consolaViva(S, cosas, corriente) {
  const con = cosas.con, f = con.frente(PI * .62, .44), rueda = S.movil(M.volanteJuguete(), { en: f.clone().multiply(lugar(0, 0, .1, .15)), zona: 'cabina' }), q0 = rueda.quaternion.clone(), qz = new THREE.Quaternion(), eje = V3(0, 0, 1), punto = (a, y) => V3(0, 0, 0).setFromMatrixPosition(con.frente(a, y)); let g = 0, a = 0, lado = 1, pita = -1;
  S.usar({ id: 'volante', en: rueda, radio: 1.7, texto: 'Girar el volante de juguete', hacer() { lado = -lado; a = lado * .9; S.sonido.tono({ hz: 520, a: 760, dura: .16, fuerza: .07, en: rueda.position, forma: 'triangle' }); S.aviso(lado < 0 ? 'A la derecha. La nave, ni caso.' : 'A la izquierda. La nave, ni caso.'); S.emitir('volante', { lado }); } });
  const boton = (id, x, texto, hacer) => S.usar({ id, en: punto(x, .56), radio: 1.6, tol: .14, texto, hacer() { S.sonido.golpe({ tipo: 'metal', en: punto(x, .56), fuerza: .3, hz: 2 }); hacer(); S.emitir('boton', { id }); } }); boton('boton-no', 1.72, 'Pulsar el que dice que no', () => S.aviso('No.')); boton('boton-tampoco', 1.79, 'Pulsar este tampoco', () => S.aviso('Este tampoco.'));
  boton('boton-si', 1.87, 'Pulsar el que sí', () => { if (!corriente()) return S.aviso('No hace nada. Y aun así, qué gusto.'); pita = 0; for (const t of [0, .42]) for (const hz of [311, 392]) S.sonido.tono({ hz, dura: .34, forma: 'square', fuerza: .035, retraso: t, en: V3(0, 1, -10.5), alcance: 30 }); });
  return { paso(dt) { g += (a - g) * min(1, dt * 9); a *= Math.exp(-dt * .8); rueda.quaternion.copy(q0).multiply(qz.setFromAxisAngle(eje, g)); if (pita >= 0) { pita += dt; const si = pita < .34 || (pita > .42 && pita < .76); S.luces.poner('proa', si ? 1 : 0, .05); if (pita > .9) { pita = -1; S.luces.poner('proa', S.estado.encendida ? 1 : 0, .4); } } } };
}
function globo() { const o = K.chapa(K.silueta('estrella', .21), .1, { b: .046 }); return [[K.une([o, lugar(0, 0, -.05)]), mat.metal('#e3bd77', { rugosidad: .22 })], [K.tubo(K.curva([[0, -.1, 0], [.02, -.3, .01], [-.015, -.45, 0], [.01, -.62, .01]], 16), .0018, { lados: 4 }), mat.tela('#ecaabb')]]; }
function luces(S) {
  // con la nave dormida: el sol que entra por la proa, el resplandor de la nebulosa y unas guías de batería a ras de suelo
  S.ambiente({ cielo: '#7a68c8', suelo: '#3a2c5c', fuerza: .8 }); S.sol({ dir: [-.42, .38, .82], color: '#e2d2ff', fuerza: 1.5, grosor: 12 }); S.sol({ dir: SOL, color: '#ffeedd', fuerza: 2.2, grosor: 2 });
  const L = (g, x, y, z, color, fuerza, alcance, o) => S.luz({ grupo: g, x, y, z, color, fuerza, alcance, radio: .14, ...o }), luna = '#a497f0';
  L('base', 0, 2.2, -4.5, luna, 1.5, 7, { radio: .4 }); L('base', -5.2, 1.5, -4.5, luna, .75, 5, { radio: .3 }); L('base', 5.2, 1.6, -4.5, luna, .75, 5, { radio: .3 }); L('base', 0, 1.9, -.7, luna, .6, 4, { radio: .3 }); L('base', 0, 1.7, -9.4, '#d8a8c8', .9, 5, { radio: .4 });
  L('noche', 4.45, .66, -5.42, '#ffd08a', 1.5, 5); L('noche', -.9, .4, -6.2, '#ffc88a', .5, 2.6); L('noche', .9, .4, -2.7, '#ffc88a', .5, 2.6); L('noche', -3.5, .4, -5.6, '#ffc88a', .35, 2.4);
  L('casa', 1.72, 1.5, -3.22, '#ffd6a2', 3.4, 7); L('casa', -2.1, 1.75, -3.13, '#ffe0b8', 1.4, 4.5); L('casa', 0, 1.95, -1.05, '#ffd6a2', 2.2, 5); L('casa', -3.45, 1.72, -5.75, '#ffcf98', 2, 5.5); L('casa', 0, 2.2, -5.75, '#ffdcb0', 2.2, 6); L('casa', 3.6, 1.9, -3.5, '#ffd6a2', .8, 4.5);
  L('proa', -2.05, 1.8, -7.6, '#ffd2a0', 1.5, 5.5); L('proa', 2.05, 1.8, -7.6, '#ffd2a0', 1.5, 5.5); L('proa', 0, 1.15, -9.9, '#b9a4ff', .9, 3.5); L('proa', 0, 2.12, -9.1, '#ffdcb4', 2.3, 5, { radio: .3 }); L('proa', -.86, 1.85, .72, '#ffd09a', 2.2, 6); L('proa', -6.2, 2.45, -5.4, '#ff5a62', 1.1, 3.4); L('proa', 6.2, 2.45, -5.4, '#5affa0', 1.1, 3.4);
}

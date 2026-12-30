// Objetos de andar por casa que comparten los pecios. Cada función devuelve partes [[geometría, material], …] apoyadas en y = 0.
import * as THREE from 'three';
import * as K from './kit.js';
import { mat, tono } from './obra.js';
const { une, lugar, caja, torno, tubo, curva, palo, cilindro, cojin, bloque, barrido, rect, chapa, silueta, esfera, elipsoide, V3, mezcla } = K, { PI, sin, cos, abs, max, min, sqrt } = Math, TAU = PI * 2;

/** Mueve un puñado de partes. */
export const mueve = (partes, ...a) => { const M = a[0] instanceof THREE.Matrix4 ? a[0] : lugar(...a); return partes.map(([g, m]) => [une([g, M]), m]); };
/** Junta por material para que un móvil no gaste llamadas. */
export const compacta = partes => { const r = new Map(); for (const [g, m] of partes) { const k = JSON.stringify([m.tipo, m.color, m.rugosidad, m.metal, m.brillo]) + (m.mapa || m.lamina || m.uvs ? Math.random() : ''); if (!r.has(k)) r.set(k, [[], m]); r.get(k)[0].push(g); } return [...r.values()].map(([l, m]) => [une(...l), m]); };

/* ------------------------------------------------------------- la cocina */
/** Encimera con el fregadero hundido de verdad: el agujero en la tabla, la cubeta con su reborde y el desagüe. La tabla mide w × d, con la cara de arriba en `y` y el centro en (cx, cz); la cubeta va en (x, z) de la tabla, con radios a y b. */
export function encimeraPila({ w, d, e = .035, bisel = .009, y, cx = 0, cz = 0, x = 0, z = 0, a = .16, b = .14, hondo = .12, madera, metal = mat.metal('#c2ccd6', { rugosidad: .3 }) }) {
  const M = lugar(cx + x, y, cz + z, 0, 0, 0, [1, 1, b / a]), hueco = Array.from({ length: 36 }, (_, i) => [x + a * cos(TAU * i / 36), -z + b * sin(TAU * i / 36)]);
  return [[une([chapa([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], e, { b: bisel, huecos: [hueco] }), lugar(cx, y - e, cz, -PI / 2)]), madera],
    [une([torno([[a + .013, .0004], [a + .018, .0025], [a + .014, .006], [a + .003, .0055], [a - .004, 0], [a - .008, -.02], [a - .013, -hondo * .7], [a - .026, -hondo * .93], [a - .056, -hondo], [.024, -hondo - .004]], 36), M], [torno([[.026, -hondo - .0035], [.027, -hondo + .0005], [.02, -hondo - .002], [.018, -hondo - .01]], 18), M]), metal], [une([torno([[.02, -hondo - .008], [0, -hondo - .008]], 14), M]), mat.goma('#2b2a33')]];
}
/** Cuerpo de un mueble bajo con sitio arriba para esa cubeta: macizo hasta `corte` y, de ahí a la tabla, solo el cerco. */
export const cuerpoBajo = (w, d, y0, y1, corte, z = 0) => une([caja(w, corte - y0, d, .004, { apoyada: true }), lugar(0, y0, z)], [caja(w, y1 - corte + .004, .018, .002, { apoyada: true }), lugar(0, corte - .002, z + d / 2 - .009)], ...[-1, 1].map(s => [caja(.018, y1 - corte + .004, d - .018, .002, { apoyada: true }), lugar(s * (w / 2 - .009), corte - .002, z - .009)]));
export function taza(c = '#ecaabb', r = .04, h = .078) {
  return [[une(torno([[0, .003], [r * .72, 0], [r * .86, .006], [r, h * .3], [r * 1.02, h], [r * .94, h + .002], [r * .9, h * .9], [r * .86, h * .25], [r * .6, .009], [0, .009]], 22), tubo(curva([[r * .96, h * .82, 0], [r * 1.5, h * .8, 0], [r * 1.62, h * .5, 0], [r * 1.35, h * .24, 0], [r * .92, h * .2, 0]], 12), .0052, { lados: 7 })), mat.liso(c, { rugosidad: .28 })]];
}
export const plato = (c = '#f3e9dc', r = .11) => [[torno([[0, .002], [r * .55, 0], [r * .6, .003], [r, .016], [r * 1.01, .019], [r * .62, .008], [0, .007]], 30), mat.liso(c, { rugosidad: .3 })]];
export const cuenco = (c = '#a5d5c6', r = .075, h = .055) => [[torno([[0, .002], [r * .45, 0], [r * .5, .006], [r * .86, h * .5], [r, h], [r * .96, h + .002], [r * .8, h * .5], [r * .4, .012], [0, .01]], 26), mat.liso(c, { rugosidad: .32 })]];
export const cuchara = (c = '#cfc6da', l = .15) => [[une(barrido(curva([[0, .006, 0], [l * .4, .003, 0], [l * .72, .008, 0]], 8), rect(.009, .0022, .001), { arriba: [0, 1, 0] }), [elipsoide(.021, .0045, .014, 12), lugar(l * .84, .0065, 0)]), mat.metal(c, { rugosidad: .25 })]];
export function tetera(c = '#d49674', e = 1) {
  const p = [[torno([[0, .004], [.062, 0], [.085, .02], [.094, .06], [.08, .108], [.045, .128], [.04, .131]], 28), mat.liso(c, { rugosidad: .3 })], [une(torno([[0, .131], [.044, .13], [.04, .138], [.012, .146], [0, .147]], 24), [esfera(.012, 10), lugar(0, .154, 0)]), mat.liso(tono(c, -.25), { rugosidad: .35 })],
    [une(tubo(curva([[.08, .05, 0], [.12, .07, 0], [.135, .11, 0], [.155, .125, 0]], 12), t => .017 - .008 * t, { lados: 9 }), tubo(curva([[-.074, .112, 0], [-.13, .118, 0], [-.142, .07, 0], [-.088, .038, 0]], 14), .007)), mat.liso(c, { rugosidad: .3 })]];
  return e === 1 ? p : mueve(p, 0, 0, 0, 0, 0, 0, e);
}
export const tarro = (dentro = '#d9a54a', tapa = '#8467c4', r = .042, h = .12) => [[torno([[0, .002], [r * .9, 0], [r, .006], [r, h * .78], [r * .82, h * .86], [r * .82, h * .88]], 20), mat.liso(dentro, { rugosidad: .22 })], [torno([[r * .87, h * .85], [r * .9, h * .86], [r * .9, h * .985], [r * .82, h], [0, h]], 20), mat.liso(tapa)]];
export const olla = (c = '#6b5399', r = .11, h = .11) => [[une(torno([[0, .002], [r * .93, 0], [r, .01], [r, h], [r * 1.05, h + .006], [r * .95, h + .008], [r * .94, .014], [0, .012]], 30), ...[-1, 1].map(s => tubo(curva([[s * r * .98, h * .78, -.03], [s * (r + .035), h * .8, -.018], [s * (r + .035), h * .8, .018], [s * r * .98, h * .78, .03]], 10), .006))), mat.liso(c, { rugosidad: .35 })]];
export const sarten = (c = '#3a3344', r = .1) => [[torno([[0, .002], [r * .8, 0], [r, .032], [r * .97, .034], [r * .78, .007], [0, .006]], 28), mat.metal(c, { rugosidad: .5 })], [barrido([[r * .95, .028, 0], [r + .09, .045, 0], [r + .19, .05, 0]], rect(.02, .011, .005), { arriba: [0, 1, 0] }), mat.madera('#7a5644')]];
export const botella = (c = '#86b9aa', h = .24, r = .035) => [[torno([[0, .003], [r * .9, 0], [r, .008], [r, h * .56], [r * .75, h * .68], [r * .36, h * .76], [r * .34, h * .93], [r * .42, h * .94], [r * .42, h * .98], [0, h * .98]], 20), mat.liso(c, { rugosidad: .18 })]];
export const biberon = (c = '#f2c4a8') => [[torno([[0, .002], [.026, 0], [.029, .005], [.027, .05], [.029, .1], [.024, .112]], 18), mat.liso('#f3eef4', { rugosidad: .3 })], [torno([[.0265, .108], [.031, .11], [.031, .131], [.024, .136], [.012, .14], [.0065, .158], [.008, .166], [0, .172]], 18), mat.liso(c)], [une(...[.03, .05, .07].map(y => torno([[.0286, y], [.0292, y + .001], [.0286, y + .002]], 18))), mat.liso('#8467c4')]];

/* --------------------------------------------------------------- papeles */
export function libro(w = .028, h = .21, d = .15, c = '#8467c4') {
  const g = .003; return [[une([caja(g, h, d, .001), lugar(-w / 2 + g / 2, h / 2, 0)], [caja(g, h, d, .001), lugar(w / 2 - g / 2, h / 2, 0)], [caja(w, h, g, .0012), lugar(0, h / 2, d / 2 - g / 2)]), mat.tela(c)], [caja(w - g * 2, h - .008, d - .008, 0), mat.papel('#efe6d4')].map((x, i) => i ? x : une([x, lugar(0, h / 2, -.002)]))];
}
/** Hilera de libros de lomos hacia +Z; hueco: [desde, hasta] sin libros. */
export function hilera(azar, largo, { alto = [.17, .24], fondo = .15, paleta, hueco = null, inclina = .12 } = {}) {
  const r = []; let x = 0, tumbado = 0; while (x < largo - .02) {
    const w = mezcla(.016, .042, azar()), h = mezcla(...alto, azar()), c = paleta[azar() * paleta.length | 0]; if (hueco && x + w > hueco[0] && x < hueco[1]) { x = hueco[1]; tumbado = 1; continue; } if (x + w > largo) break;
    const a = tumbado ? inclina : azar() < .08 ? -.05 : 0; r.push(...mueve(libro(w, h, fondo * mezcla(.82, 1, azar()), c), lugar(x + w / 2 + sin(a) * h * .5, 0, 0, 0, 0, a))); x += w + (a ? sin(abs(a)) * h * .9 : .0015); tumbado = 0;
  } return compacta(r);
}
export function cajaCarton(w = .5, h = .36, d = .4, { abierta = true, c = '#c79f78', lam = null } = {}) {
  const g = .006, C = mat.papel(c), O = mat.papel(tono(c, -.18)), p = [], pon = (a, b, e, ...l) => p.push([une([caja(a, b, e, .002), lugar(...l)]), C]);
  pon(w, h, g, 0, h / 2, d / 2); pon(w, h, g, 0, h / 2, -d / 2); pon(g, h, d, w / 2, h / 2, 0); pon(g, h, d, -w / 2, h / 2, 0); pon(w, g, d, 0, g / 2, 0);
  if (abierta) for (const [s, eje, a] of [[1, 'z', .5], [-1, 'z', .85], [1, 'x', .35], [-1, 'x', 1.1]]) { const l = eje === 'z' ? w : d, q = eje === 'z' ? d * .48 : w * .3, m = eje === 'z' ? K.por(lugar(0, h, s * d / 2, s * a, 0, 0), lugar(0, 0, s * q / 2)) : K.por(lugar(s * w / 2, h, 0, 0, 0, -s * a), lugar(s * q / 2, 0, 0)); p.push([une([caja(eje === 'z' ? l : q, g * .7, eje === 'z' ? q : l, .0015), m]), O]); }
  else { p.push([une([caja(w, g, d, .002), lugar(0, h, 0)]), C], [une([caja(.055, .002, d + .004, .0005), lugar(0, h + .004, 0)], [caja(.055, .09, .002, .0005), lugar(0, h - .04, d / 2 + .004)]), mat.liso('#d9c0a0', { rugosidad: .3 })]); }
  if (lam) p.push([une([new THREE.PlaneGeometry(w * .7, w * .7 * lam.prop), lugar(0, h * .5, d / 2 + g / 2 + .0015)]), lam.m]); return p;
}
export const papel = (w, h, m, dobla = .012) => [[K.superficie((u, v) => [(u - .5) * w, (v - .5) * h, dobla * ((2 * u - 1) ** 2 * .6 + (2 * v - 1) ** 2 * .7) * (.6 + .4 * sin(u * 5 + v * 3))], 6, 6), { ...m, dosCaras: true }]];

/* --------------------------------------------------------------- muebles */
export function taburete(h = .46, r = .17, c = '#ecaabb', m = '#94694e') {
  const patas = [0, 1, 2, 3].map(i => { const a = PI / 4 + i * PI / 2; return tubo([[sin(a) * r * .55, h - .05, cos(a) * r * .55], [sin(a) * r * 1.02, .003, cos(a) * r * 1.02]], t => .017 - .004 * t, { lados: 8 }); });
  return [[une(...patas, [K.rosquilla(r * .8, .008, 24, 6), lugar(0, h * .38, 0)], [cilindro(r, .026, 26), lugar(0, h - .055, 0)]), mat.madera(m)], [torno([[0, h - .03], [r * .97, h - .03], [r * 1.0, h - .012], [r * .9, h + .006], [r * .4, h + .01], [0, h + .004]], 28), mat.tela(c)], [une([esfera(.012, 8, 4), lugar(0, h + .006, 0, 0, 0, 0, [1, .5, 1])]), mat.tela(tono(c, -.3))]];
}
export function mesaRedonda(r = .52, h = .72, c = '#a87f5e', borde = '#c9a067') {
  return [[torno([[0, h - .03], [r - .02, h - .03], [r, h - .022], [r, h - .006], [r - .006, h], [0, h]], 44), mat.madera(c)], [torno([[r - .001, h - .024], [r + .006, h - .02], [r + .006, h - .008], [r - .001, h - .004]], 44), mat.laton(borde)], [torno([[0, 0], [r * .55, 0], [r * .56, .012], [r * .5, .03], [r * .16, .06], [.05, .11], [.04, h * .5], [.055, h - .09], [r * .3, h - .031]], 30), mat.chapa('#6b5399')]];
}
export function colgante(c = '#f2c4a8', caida = .5, r = .2) {
  return [[torno([[r * .16, r * .72], [r * .28, r * .66], [r * .7, r * .36], [r * .97, r * .06], [r, 0], [r * .985, -.004], [r * .95, r * .05], [r * .68, r * .33], [r * .26, r * .62], [r * .16, r * .68]].reverse(), 34), mat.liso(c, { rugosidad: .5 })], [une(cilindro(r * .17, .05, 14).translate(0, r * .7, 0), cilindro(r * .12, r * .3, 12).translate(0, r * .48, 0), palo([0, r * .9, 0], [0, r * .7 + caida, 0], .004, 6)), mat.goma('#3a3048')], [une([esfera(r * .24, 14), lugar(0, r * .32, 0)]), mat.luz('#ffdca8', 2.4)]];
}
export function maceta(azar, { r = .09, h = .15, c = '#d49674', hojas = 14, alto = .32, verde = '#7fb58c' } = {}) {
  const l = []; for (let i = 0; i < hojas; i++) { const a = TAU * i * .382, cae = mezcla(.25, 1, i / hojas), L = alto * mezcla(1, .75, azar()), an = mezcla(.018, .03, azar()), P = t => [sin(a) * L * cae * t * .8, h * .85 + L * (t - cae * .7 * t * t), cos(a) * L * cae * t * .8]; l.push(K.superficie((u, t) => { const p = P(t), w = an * sin(PI * min(1, t * .92 + .06)) ** .7, k = (u - .5) * 2, lado = [cos(a), 0, -sin(a)]; return [p[0] + lado[0] * w * k, p[1] + abs(k) * w * .35, p[2] + lado[2] * w * k]; }, 2, 7)); }
  return [[torno([[0, .002], [r * .7, 0], [r * .74, .006], [r * .93, h * .8], [r * 1.05, h * .81], [r * 1.07, h], [r * .97, h], [r * .92, h * .86]], 26), mat.liso(c, { rugosidad: .7 })], [une([K.disco(r * .94, 20), lugar(0, h * .86, 0)]), mat.mate('#4a3a3a')], [une(...l), mat.planta(verde, { dosCaras: true })]];
}
/** Alfombra trenzada: cada vuelta, de lo que hubiera por casa. */
export function trenzada(r = 1, colores = ['#c9b3f2', '#f2c4a8', '#8467c4', '#f3e9dc', '#ecaabb', '#86b9aa'], ancho = .06) {
  const p = [], n = Math.round(r / ancho); for (let i = 0; i < n; i++) { const R = (i + .5) * ancho, seg = max(16, Math.round(PI * Math.sqrt(R / .0032))); p.push([torno([[R + ancho / 2, .002], [R + ancho * .28, .013], [R, .016], [R - ancho * .28, .013], [max(0, R - ancho / 2), .002]], seg, { arista: 180 }), mat.tela(colores[i % colores.length])]); } return compacta(p);
}
export function banderines(a, b, n, colores, cae = .16) {
  const c = K.panza(a, b, cae, n * 2), p = [[tubo(c, .004, { lados: 5 }), mat.tela('#f3e9dc')]], d = V3(b[0] - a[0], 0, b[2] - a[2]).normalize(); for (let i = 0; i < n; i++) { const q = c[i * 2 + 1], w = .055, h = .13; p.push([une([chapa([[-w, 0], [0, -h], [w, 0]], .003, { b: .0008 }), new THREE.Matrix4().makeBasis(d, V3(0, 1, 0), d.clone().cross(V3(0, 1, 0))).multiply(new THREE.Matrix4().makeRotationX(.12 * sin(i * 2.3))).setPosition(q.x, q.y, q.z)]), mat.tela(colores[i % colores.length], { translucido: .3 })]); } return compacta(p);
}

/* -------------------------------------------------------------- juguetes */
export function cera(c = '#e0607a', l = .085) { return [[torno([[0, 0], [.0052, .0005], [.0055, .002], [.0055, l * .8], [.0044, l * .83], [.0015, l], [0, l]], 10), mat.mate(c)], [torno([[.0058, l * .12], [.0059, l * .13], [.0059, l * .68], [.0058, l * .69]], 10), mat.papel(tono(c, .35))]]; }
export function aros(colores = ['#e07a8a', '#e8a35c', '#e8cf6a', '#7fc0a0', '#7a9be0', '#9a7fd8']) { const p = [[une(cilindro(.055, .012, 20), [torno([[.011, 0], [.009, .13], [.012, .14], [.009, .152], [0, .156]], 12), lugar(0, .01, 0)]), mat.madera('#c79f78')]]; let y = .024; colores.forEach((c, i) => { const r = .013, R = .052 - i * .0055; p.push([une([K.rosquilla(R - r, r, 22, 8), lugar(0, y + .001, 0)]), mat.liso(c)]); y += r * 1.72; }); return p; }
export function cubo(l = .06, c = '#c79f78', letra = null) { const p = [[caja(l, l, l, .004, { apoyada: true }), mat.madera(c)]]; if (letra) for (let i = 0; i < 4; i++) p.push([une([new THREE.PlaneGeometry(l * .78, l * .78), K.por(lugar(0, l / 2, 0, 0, i * PI / 2, 0), lugar(0, 0, l / 2 + .0008))]), letra]); return p; }
export function oso(c = '#b9916c', e = 1) {
  const s = mat.tela(c), t = mat.tela(tono(c, .28)), n = mat.liso('#2e2c38', { rugosidad: .25 });
  const p = [[une([elipsoide(.075, .085, .066, 18), lugar(0, .095, 0)], [elipsoide(.062, .056, .056, 18), lugar(0, .215, .005)], ...[-1, 1].flatMap(k => [[elipsoide(.022, .022, .013, 12), lugar(k * .046, .258, 0)], [elipsoide(.027, .06, .027, 12), lugar(k * .078, .125, .018, -.7, 0, k * .5)], [elipsoide(.033, .031, .06, 12), lugar(k * .05, .03, .066, 0, k * .25, 0)]])), s],
    [une([elipsoide(.05, .058, .03, 14), lugar(0, .092, .043)], [elipsoide(.028, .021, .022, 12), lugar(0, .203, .052)], ...[-1, 1].flatMap(k => [[elipsoide(.013, .013, .006, 10), lugar(k * .046, .258, .011)], [elipsoide(.02, .019, .006, 10), lugar(k * .062, .032, .123, 0, k * .25, 0)]])), t],
    [une([esfera(.0062, 10), lugar(-.024, .228, .053)], [esfera(.0062, 10), lugar(.024, .228, .053)], [elipsoide(.009, .006, .006, 10), lugar(0, .212, .073)]), n]];
  return e === 1 ? p : mueve(p, 0, 0, 0, 0, 0, 0, e);
}
/** Los dos parches del oso, pegados a su barriga: el segundo pisa al primero. `m1` y `m2`, sus telas dibujadas; `e`, el tamaño del oso. */
export function parches(m1, m2, e = 1) {
  const trozo = (cx, cy, w, h, gira, alto) => K.superficie((u, v) => { const p = (u - .5) * w, q = (v - .5) * h, x = cx + p * cos(gira) - q * sin(gira), y = cy + p * sin(gira) + q * cos(gira); return [x, y, .043 + alto + .03 * sqrt(max(0, 1 - (x / .05) ** 2 - ((y - .092) / .058) ** 2))]; }, 8, 8);
  return mueve([[trozo(-.0065, .085, .045, .041, .1, .0009), m1], [trozo(.0085, .1, .027, .025, -.24, .0019), m2]], 0, 0, 0, 0, 0, 0, e);
}
/** Calcetín suelto, tumbado en XZ. Siempre falta el otro. */
export function calcetin(c = '#ecaabb', l = .11, puno = '#f3e9dc') { const f = (u, v) => { const a = -TAU * u, q = v * 1.0, x = q < .5 ? 0 : (q - .5) * l * 1.5, z = q < .5 ? l * (.5 - q) * 1.3 : 0, r = l * .19 * (v > .86 ? sqrt(max(0, 1 - ((v - .86) / .14) ** 2)) : 1), k = K.suave(.36, .62, q) * PI / 2; return [x + cos(k) * cos(a) * r - sin(k) * 0, max(.002, .012 + .55 * r * sin(a) + .004), z + sin(k) * cos(a) * r]; }; return [[K.derecha(K.superficie(f, 14, 20)), mat.tela(c, { dosCaras: true })], [K.derecha(K.superficie((u, v) => { const a = TAU * u, r = l * .205; return [cos(a) * r, max(.001, .012 + .56 * r * sin(a) + .004), l * .5 * 1.3 + (v - .75) * l * .2]; }, 14, 2)), mat.tela(puno, { dosCaras: true })]]; }
export function bota(c = '#e3bd77', e = 1) { const p = [[une(torno([[.03, .05], [.034, .06], [.037, .12], [.04, .165], [.043, .168], [.043, .176], [.038, .177], [.034, .12], [.031, .075], [0, .075]], 20), [bloque(.074, .062, .15, .03, 3, { apoyado: true }), lugar(0, .008, .032)]), mat.liso(c, { rugosidad: .3 })], [une([bloque(.08, .014, .158, .006, 1, { apoyado: true }), lugar(0, 0, .032)], torno([[.0405, .145], [.0445, .147], [.0445, .156], [.0415, .158]], 20)), mat.liso(tono(c, -.35))]]; return e === 1 ? p : mueve(p, 0, 0, 0, 0, 0, 0, e); }
export function locomotora(c = '#8467c4', d = '#e3bd77') { const r = (x, z, q = .018) => [K.cilindro(q, .012, 16), K.por(lugar(x, q, z), lugar(0, 0, 0, z > 0 ? PI / 2 : -PI / 2))]; return [[une([caja(.13, .018, .05, .004), lugar(0, .032, 0)], [caja(.045, .06, .052, .006), lugar(-.04, .07, 0)]), mat.madera(c)], [une([cilindro(.023, .075, 18), lugar(-.018, .064, 0, 0, 0, -PI / 2)], [cilindro(.008, .035, 12, .002, .012), lugar(.038, .082, 0)], [caja(.056, .009, .062, .003), lugar(-.04, .104, 0)]), mat.madera(d)], [une(r(-.042, .026), r(-.042, -.026), r(.005, .026), r(.005, -.026), r(.045, .026, .014), r(.045, -.026, .014)), mat.madera('#d49674')]]; }
/** Lo que la locomotora lleva por debajo, y los mordiscos en el canto del techo: pequeños y de dos en dos. */
export function locoDetalles(nombre, d = '#e3bd77') {
  // cada marca dobla con el canto: un poco por arriba, la vuelta y un poco por el lado
  const a = .003, R = .003, A = R * PI / 2, e = .0003, marca = (x, s) => K.superficie((u, v) => { const q = v * (2 * a + A), f = K.topa((q - a) / R, 0, PI / 2); return [x + (u - .5) * .0038 * sqrt(max(0, 1 - (2 * v - 1) ** 2)), .1055 + (R + e) * cos(f) - max(0, q - a - A), s * (.028 + (R + e) * sin(f) - max(0, a - q))]; }, 2, 10, { gira: s > 0 });
  return [[une([new THREE.PlaneGeometry(.112, .026), lugar(0, .0226, 0, PI / 2)]), nombre], [une(...[[-.0575, 1], [-.0335, 1], [-.0455, -1]].flatMap(([x, s]) => [marca(x - .0026, s), marca(x + .0026, s)])), mat.madera(tono(d, -.45))]];
}
/** Un dibujo ovalado impreso en la pared de una taza de radio `r`, del lado que mira a +Z. */
export function estampa(m, { r = .04, h = .078, ancho = .056, alto = .047 } = {}) {
  const g = new THREE.RingGeometry(1e-4, 1, 40, 7), p = g.attributes.position, n = g.attributes.normal, R = y => r * mezcla(1, 1.02, K.topa((y / h - .3) / .7)) + .0005;
  for (let i = 0; i < p.count; i++) { const y = h * .56 + p.getY(i) * alto / 2, a = p.getX(i) * ancho / 2 / r; p.setXYZ(i, sin(a) * R(y), y, cos(a) * R(y)); n.setXYZ(i, sin(a), 0, cos(a)); }
  return [[g, m]];
}
export { une, TAU };
void barrido; void chapa; void silueta; void cojin;
/** Las suelas de las seis patas de la Libélula: el motor las deja abiertas porque siempre se posa en algo, y aquí cuelga del vacío y se la mira desde abajo. `en`, el mismo de S.libelula. */
export function suelas(S, en, zona) {
  const M = K.por(K.lugar(en.x, en.y, en.z, 0, en.ry), K.lugar(0, 0, 0, 0, Math.PI / 2)), g = [1.6, .4, -.85].flatMap(x => [-1, 1].map(s => [K.torno([[0, 0], [.12, 0]], 16), K.lugar(x, 0, s * 1.22)]));
  S.pieza(K.une(...g), mat.chapa('#2c2740', { rugosidad: .5, metal: .4 }), { en: M, zona, choca: false, sombra: false });
}

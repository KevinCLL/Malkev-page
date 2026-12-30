// El Trastero: la nave de alguien que lo empezaba todo. Seis cajas de mudanza en la última órbita tranquila de El Abismo, y dentro, un invento a falta de tres piezas.
// Se enciende empujando la primera ficha. Las tres que faltan están a bordo, haciendo de otra cosa.
import * as THREE from 'three';
import * as K from './kit.js';
import { mat, obra, tono } from './obra.js';
import * as C from './cosas.js';
import * as M from './rodeo-muebles.js';
import * as Q from './trastero-muebles.js';
import { nevera, radio } from './mecedora-muebles.js';
import { abrigo } from './gusano-piezas.js';
import { papeles } from './trastero-papeles.js';
import { CAJAS, PASOS, BAHIA, pared, techo, casco, salas } from './trastero-casa.js';
import { crearAbismo } from './abismo.js';
import { crearInvento } from './trastero-invento.js';
import { atiende, despieza, crearFila } from './despiece.js';
import { puerta, letrero, medias, catalejo, cuaderno, plasticos } from './trastero-tocar.js';
import { piezas, mirar } from './trastero-juego.js';
const { lugar, por, mezcla, V3 } = K, { PI, sin, cos, abs, max, min, round, hypot, exp } = Math, TAU = PI * 2;

export const ficha = { id: 'trastero', nombre: 'El Trastero', clase: 'pecio', mundo: 'La última órbita tranquila de El Abismo', gravedad: .5, entorno: 'espacio', entrada: { x: -.2, y: 0, z: 5.6, yaw: -.02 }, ventana: [-.62, .24, -1], rayos: 1 };
/** Donde aún no hay parqué, en el taller, el tablero queda 1,5 cm más abajo. */
const SIN_PARQUE = -.0147, lisa = (w, h, m) => [[new THREE.PlaneGeometry(w, h), m]], F2 = 2.64;

/* ---------------------------------------------------------------- amueblar */
function amueblar(S, T) {
  const az = S.azar('trastero-muebles'), lapiz = S.azar('trastero-lapiz'), O = obra(S, { choca: false, fino: .8 }), H = {}, W = Object.fromEntries(Object.keys(CAJAS).map(id => [id, Object.fromEntries(['fondo', 'derecha', 'frente', 'izquierda'].map(q => [q, pared(id, q)]))]));
  const pon = (z, partes, x, y, zz, ry = 0, rx = 0, rz = 0, op = {}) => O.pon(partes, [x, y, zz, rx, ry, rz], { zona: z, ...op }), choque = (w, h, d, x, y, z, ry = 0) => S.choque(K.caja(w, h, d, 0, { apoyada: true }), { en: { x, y, z, ry } });
  const cuelga = (z, q, x, y, partes, off = .026, gira = 0, op = {}) => { const w = W[z][q], u = w.u(q === 'fondo' || q === 'frente' ? { x } : { z: x }); return O.pon(partes, w.en(u, y - CAJAS[z].y, off, gira), { zona: z, sombra: false, ...op }); }, cinta = (z, q, x, y, off, gira = 0) => cuelga(z, q, x, y, lisa(.07, .022, mat.liso('#e8d9a8', { rugosidad: .3 })), off, gira);
  const papel = (z, q, x, y, w, h, m, gira = 0, off = .027) => { cuelga(z, q, x, y, lisa(w, h, m), off, gira); cinta(z, q, x, y + h / 2 - .004, off + .0015, gira + (az() - .5) * .3); };
  const caja = (z, l, x, zz, ry, y = 0, w = .46, h = .36, d = .4, abierta = false, c = ['#c79f78', '#bd9268', '#cfa985'][az() * 3 | 0]) => pon(z, C.cajaCarton(w, h, d, { abierta, c, lam: l && { m: l, prop: .14 / .36 } }), x, y, zz, ry);

  /* ---- la entrada */
  { const z = 'entrada'; pon(z, lisa(.84, .46, T.felpudo), 0, .0235, -.62, 0, -PI / 2); pon(z, [[K.caja(.86, .018, .48, .006), mat.tela('#7a5c40')]], 0, .0115, -.62);
    papel(z, 'izquierda', -.86, 1.47, .46, .26, T.invento, -.02); for (const [q, i] of [[-.62, 0], [-1.02, 1]]) { cuelga(z, 'derecha', q, 1.68, M.gancho(), .018); if (!i) cuelga(z, 'derecha', q, 1.68, abrigo({ c: '#c98a36', forroC: '#7a4fd0', largo: .95 }), .05, 0, { sombra: true }); } cuelga(z, 'derecha', -2.12, 1.7, Q.aLapiz.percha(lapiz), .0192); cuelga(z, 'derecha', -2.58, 1.7, Q.aLapiz.percha(lapiz), .0192, .06); cuelga(z, 'fondo', 1.03, 1.22, Q.aLapiz.interruptor(lapiz), .0232, .02);
    pon(z, [[K.une([K.bloque(.95, .045, .3, .014, 2), lugar(0, .43, 0)], ...[-1, 1].map(s => [K.caja(.04, .41, .26, .008, { apoyada: true }), lugar(s * .4, 0, 0)])), mat.madera('#b98f63')]], 1.31, 0, -.86, -PI / 2); choque(.32, .46, .97, 1.31, 0, -.86); pon(z, C.bota('#7a4fd0', 1.55), 1.22, 0, -.66, -PI / 2 - .2); pon(z, C.trenzada(.17, ['#e8b45c', '#7a4fd0'], .05), 1.31, .4532, -1.08);
    pon(z, Q.boteP('#7a4fd0', .085, .19), 1.33, 0, -1.72); pon(z, Q.boteP('#d9d3cc', .085, .19), 1.31, 0, -1.94); pon(z, Q.cubeta('#7a4fd0'), .98, 0, -1.78, .25); pon(z, Q.rodillo('#8f6ae0'), .97, .055, -1.92, .5); choque(.6, .16, .5, 1.12, 0, -1.8);
    caja(z, T.cajas.acabar, -1.2, -1.05, .08 + PI / 2); caja(z, T.cajas.acabar2, -1.18, -1.72, PI / 2 - .1); caja(z, T.cajas.sepa, -1.2, -2.4, PI / 2 + .05); choque(.44, .4, 1.95, -1.2, 0, -1.72); H.bombillaE = V3(0, 2.02, -1.75); pon(z, [[K.une(K.palo([0, .12, 0], [0, .48, 0], .005, 6), [K.cilindro(.024, .06, 12), lugar(0, .07, 0)]), mat.goma('#2e2838')], [K.une([K.elipsoide(.034, .044, .034, 14), lugar(0, .04, 0)]), mat.luz('#ffdba0', 4)]], ...H.bombillaE.toArray(), 0, 0, 0, { luzPropia: 'una' }); }

  /* ---- el taller */
  { const z = 'taller', bz = -6.6; pon(z, M.banco(2.3), -3.29, 0, bz, PI / 2); O.pon([[K.une(...[-1, 1].map(s => [K.caja(.1, .0147, .11, .002), lugar(-3.29 + s * .24, -.00735, -7.63, 0, .25 * s)])), mat.papel('#bd9268')]], null, { zona: z }); choque(.62, .9, 2.3, -3.29, 0, bz); cuelga(z, 'izquierda', bz, 1.62, Q.tablero(M.herramienta), .034, 0, { sombra: true }); H.banco = { x: -3.29, y: .89, z: bz };
    pon(z, M.tornillo(), -3.14, .885, -7.52, PI / 2); pon(z, M.flexo(), -3.4, .89, -6.62, .9, 0, 0, { luzPropia: 'una' }); pon(z, Q.tripas(), -3.33, .89, -7.0, PI / 2); pon(z, Q.boteManecillas(T.relojMano), -3.36, .89, -5.62, PI / 2 + .1); pon(z, C.taza('#e8b45c'), -3.1, .89, -7.2, 1); caja(z, T.cajas.casi, -3.3, -6.95, PI / 2, .455, .42, .28, .34); caja(z, T.cajas.fragil, -3.28, -6.35, PI / 2 + .06, .455, .44, .3, .36);
    papel(z, 'frente', -2.46, 1.62, .86, .58, T.plano, .015, .019); for (const s of [-1, 1]) cinta(z, 'frente', -2.46 + s * .4, 1.89, .0205, s * .7);
    { let y = SIN_PARQUE; for (const [w, h, d, r, x, q, l] of [[.62, .46, .6, .03, 0, 0, T.cajas.acabar], [.56, .42, .52, -.12, .02, .01, null], [.52, .4, .48, .16, -.01, -.02, T.cajas.manana], [.44, .36, .42, -.05, .03, .02, T.cajas.cocina], [.38, .3, .36, .3, .0, .0, null], [.3, .24, .28, -.22, .02, -.01, T.cajas.casi]]) { pon(z, C.cajaCarton(w, h, d, { abierta: false, c: ['#c79f78', '#bd9268', '#cfa985'][round(y * 7) % 3], lam: l && { m: l, prop: .14 / .36 } }), -3.24 + x, y, -8.22 + q, .0 + r); y += h + .007; } choque(.66, y, .66, -3.24, 0, -8.22); H.torre = V3(-3.05, 1.35, -7.95); }
    H.cajones = [.35, 0, -8.375]; pon(z, Q.cajones12(T.cajones), ...H.cajones); choque(.88, 1.15, .44, ...H.cajones); H.puzle = [.59, 0, -5.9]; pon(z, Q.mesaPuzle(T.puzle), ...H.puzle, .12); choque(.92, .48, .66, ...H.puzle, .12); pon(z, Q.cajaPuzle(T.puzle), .66, 0, -5.42, .5); pon(z, [[K.cojin(.46, .13, .46), mat.tela('#5f8f80')]], -.04, .06, -6.12, .3);
    pon(z, Q.sillaCoja(), 1.14, 0, -3.66, PI + .25); choque(.42, .9, .42, 1.14, 0, -3.66, .25); pon(z, Q.pataSuelta(), 1.16, .468, -3.66, .5); pon(z, Q.lamas(az), -1.86, SIN_PARQUE, -6.42, .35); choque(.52, .2, .44, -1.86, 0, -6.42, .35); pon(z, Q.cola(), -.86, 0, -3.62); choque(.26, .3, .26, -.86, 0, -3.62); pon(z, M.rollo(.53, .045, '#3f3a72'), -.98, .05, -3.95, .4);
    caja(z, T.cajas.manana, 2.16, -6.3, -PI / 2 + .08, SIN_PARQUE, .5, .4, .42); caja(z, T.cajas.manana2, 2.18, -6.28, -PI / 2 - .1, .407 + SIN_PARQUE, .42, .3, .36); caja(z, T.cajas.casi, 2.16, -6.88, -PI / 2, SIN_PARQUE, .42, .3, .38); caja(z, T.cajas.acabado, 2.16, -5.62, -PI / 2 + .05, 0, .5, .34, .42, true); choque(.5, .7, 1.75, 2.18, 0, -6.2); papel(z, 'fondo', -.24, 1.5, .32, .46, T.lista, .02, .021);
    H.lamparas = [V3(-2.3, 3.3, -5.5), V3(.1, 3.45, -4.9), V3(-.35, 3.3, -7.5)]; H.lamparas.forEach((p, i) => pon(z, C.colgante(['#e8b45c', '#7a4fd0', '#8fc7b2'][i], 4.78 - p.y - .14, .21), p.x, p.y, p.z, 0, 0, 0, { luzPropia: 'una' })); }

  /* ---- la cocina */
  { const z = 'cocina', B = -5.985; pon(z, Q.mueble(2.0), 3.94, 0, B); choque(2.0, .92, .6, 3.94, 0, B + .29); cuelga(z, 'fondo', 4.66, 1.42, Q.aLapiz.grifo(lapiz), .0165); pon(z, nevera('#8fc7b2'), 5.26, 0, -5.69); choque(.62, 1.5, .58, 5.26, 0, -5.69); pon(z, radio(), 3.2, .902, -5.78, .25); pon(z, C.olla('#c5523f'), 3.78, .9295, -5.69); pon(z, C.taza('#ecaabb'), 4.28, .902, -5.6, .8); pon(z, C.taza('#8fc7b2'), 4.33, .902, -5.78, 2.4); pon(z, C.plato('#f3e9dc'), 4.63, .779, -5.7, 0);
    H.mesa = [4.62, 0, -4.4]; pon(z, Q.mesaCoja(), ...H.mesa); S.choque(new THREE.CylinderGeometry(.27, .27, .74, 10), { en: { x: H.mesa[0], y: .37, z: H.mesa[2] } }); H.tablaRaya = lugar(4.47, .731, -4.39, 0, .25); pon(z, Q.tartaMedia(), 4.82, .731, -4.51, -.7); pon(z, C.cuchara(), 4.77, .7285, -4.29, .5); pon(z, Q.cuadernillo(T.marcador), 4.59, .731, -4.11, .12); pon(z, C.taburete(.46, .17, '#e8b45c'), 4.0, 0, -4.5); choque(.32, .46, .32, 4.0, 0, -4.5); papel(z, 'derecha', -4.42, 1.5, .26, .34, T.calendario, .02);
    H.lamparaC = V3(4.62, 1.62, -4.4); pon(z, C.colgante('#8fc7b2', 2.38 - 1.62 - .14, .2), ...H.lamparaC.toArray(), 0, 0, 0, { luzPropia: 'una' }); O.pon([[K.barrido([[2.98, 1.52, -5.873], [4.2, 1.52, -5.873]], K.rect(.2, .024, .006), { arriba: [0, 1, 0] }), mat.madera('#b98f63')], [K.une(...[3.12, 4.06].map(x => [K.caja(.024, .13, .176, .004), lugar(x, 1.4435, -5.9)])), mat.madera('#8a6a4a')]], null, { zona: z }); [['#e8b45c', 3.1], ['#c5523f', 3.24], ['#5f8f80', 3.38], ['#d9d3cc', 3.52]].forEach(([c, x], i) => pon(z, C.tarro(c, ['#7a4fd0', '#e8b45c', '#c5523f', '#8fc7b2'][i], .046, .13 + .02 * (i % 2)), x, 1.533, -5.85)); [['#f3e9dc', 0], ['#8fc7b2', .0085], ['#ecaabb', .017]].forEach(([c, y]) => pon(z, C.plato(c, .1), 3.8, 1.533 + y, -5.85)); }

  /* ---- el altillo */
  { const z = 'altillo'; pon(z, Q.cama(), 5.21, F2, -5.52); choque(1.06, .56, 2.05, 5.21, F2, -5.52); H.libros = [4.12, F2, -3.51]; pon(z, Q.librero(), ...H.libros, PI); choque(1.32, .84, .3, ...H.libros); const l = ['#7a4fd0', '#c5523f', '#e8b45c', '#2b2a5c', '#8fc7b2', '#d9d3cc', '#c98a36', '#5f8f80']; for (const [y, a] of [[.061, .92], [.431, 1.12]]) pon(z, C.hilera(az, a, { alto: [.17, .27], fondo: .17, paleta: l }), H.libros[0] + .6, F2 + y, -3.53, PI); { const m = []; for (let i = 0; i < 9; i++) m.push([K.caja(.0025, .075, .012, 0), lugar(H.libros[0] + .5 - i * .1 - az() * .03, F2 + (i % 2 ? .431 : .061) + .212, -3.622 + az() * .012, .16)]); O.pon([[K.une(...m), mat.tela('#c5523f')]], null, { zona: z }); }
    H.maniqui = [3.36, F2 + .86, -5.92]; pon(z, Q.maniqui(), ...H.maniqui, .35); choque(.42, 1.6, .42, 3.36, F2, -5.92); pon(z, Q.cestaLana(), 3.78, F2, -6.26); pon(z, Q.caballeteLapices(), 4.32, F2, -6.44, .1); pon(z, M.rollo(.5, .03, '#e9e2d6'), 4.1, F2 + .032, -6.2, .7);
    // el ojo de buey de verdad, y una guirnalda que no llegó al otro lado
    cuelga(z, 'frente', 5.0, 3.75, [[K.une([K.torno([[.27, 0], [.36, 0], [.36, .025], [.33, .04], [.29, .04], [.27, .025], [.27, 0]], 34), lugar(0, 0, 0, PI / 2)]), mat.laton()], [K.une([K.disco(.28, 30), lugar(0, 0, .004, PI / 2)]), { tipo: 'vidrio', color: '#141a34', rugosidad: .06, metal: .2 }], [K.une(...Array.from({ length: 22 }, () => { const a = az() * TAU, r = .25 * az() ** .5; return [K.disco(.0014 + .0016 * az(), 6), lugar(r * cos(a), r * sin(a), .0062, PI / 2)]; })), mat.luz('#e8ecff', 2.4)]], .018, 0); O.pon(C.banderines([2.8, 4.62, -3.5], [4.5, 4.52, -4.9], 7, ['#c5523f', '#e8b45c', '#7a4fd0', '#8fc7b2', '#e9e2d6'], .16), null, { zona: z }); O.pon([[K.une([K.cilindro(.011, .012, 12), lugar(2.796, 4.62, -3.5, 0, 0, -PI / 2)], [K.cilindro(.012, .012, 12), lugar(4.5, 4.7435, -4.9)]), mat.laton()], [K.une(K.palo([4.5, 4.75, -4.9], [4.5, 4.518, -4.9], .004, 6), [K.esfera(.0085, 9), lugar(4.5, 4.52, -4.9)]), mat.tela('#e9e2d6')], [K.tubo(K.curva([[4.5, 4.52, -4.9], [4.503, 4.49, -4.9], [4.512, 4.36, -4.91], [4.5, 4.2, -4.89], [4.505, 4.06, -4.9], [4.52, 3.985, -4.905], [4.545, 3.965, -4.91], [4.56, 3.985, -4.912]], 42), .004, { lados: 6 }), mat.tela('#e9e2d6')]], null, { zona: z });
    H.lamparaA = V3(4.52, F2 + .62, -6.3); pon(z, C.taburete(.44, .15, '#8fc7b2'), 4.46, F2, -6.32 + .52); pon(z, Q.lamparaB(), 4.46, F2 + .452, -5.8, -.5, 0, 0, { luzPropia: 'dos' }); H.lamparaA.set(4.46, F2 + .82, -5.78); choque(.3, .8, .3, 4.46, F2, -5.8); }

  /* ---- la obra */
  { const z = 'obra'; pon(z, Q.andamio(1.7, .56, 1.25), .22, 0, -10.5); choque(.6, 1.85, 1.74, .22, 0, -10.5); H.foco = [.16, 0, -9.2]; pon(z, Q.foco(), ...H.foco, -PI / 2 + .25, 0, 0, { luzPropia: 'dos' }); choque(.5, 1.7, .5, ...H.foco); pon(z, Q.saco('#c9c2bc'), .24, 0, -10.8, .3); pon(z, Q.saco('#bdb5ae'), .2, 0, -10.2, -.2); pon(z, Q.saco('#c9c2bc'), .24, .19, -10.5, 1.5); pon(z, Q.cuboP(), .16, 1.2405, -10.95); pon(z, C.taza('#c5523f'), .1, 1.241, -10.6, 1);
    cuelga(z, 'fondo', .3, 1.66, [[K.caja(.05, .5, .05, .006), mat.madera('#cfa877', { grano: 1.5 })]], -.026); papel(z, 'fondo', .3, 1.62, .5, .24, T.obra, -.03, .0045); }   // con su listón detrás, que entre montante y montante no hay pared

  /* ---- el mirador: aquí no hay cajas */
  { const z = 'mirador'; H.cuaderno = lugar(2.05, .79, -12.78, 0, -PI / 2); pon(z, Q.escritorio(), 2.07, 0, -12.78, -PI / 2); choque(.6, .8, 1.17, 2.07, 0, -12.78); pon(z, Q.lamparaB(), 2.16, .785, -12.36, -PI / 2, 0, 0, { luzPropia: 'dos' }); pon(z, Q.tintero(), 2.18, .787, -13.08, 1); pon(z, Q.termo(), 2.2, .785, -13.24); pon(z, C.taburete(.48, .18, '#5d34a8', Q.NOGAL), 1.42, 0, -12.82); choque(.34, .48, .34, 1.42, 0, -12.82);
    H.estante = [2.1755, 1.12, -14.4]; pon(z, Q.estante(1.7), ...H.estante, -PI / 2); choque(.42, .3, 1.7, H.estante[0], .9, H.estante[2]); cuelga(z, 'derecha', -14.4, 2.02, lisa(1.2, .15, T.dondeSeVea), .0275); cuelga(z, 'derecha', -14.4, 2.02, [[K.caja(1.23, .18, .012, .005), mat.madera(Q.NOGAL)]], .0195); cuelga(z, 'derecha', -14.4, 2.24, Q.apliqueLargo(), .0142, 0, { luzPropia: 'dos' }); cuelga(z, 'derecha', -13.76, 1.89, M.gancho(.19), .0142); pon(z, lisa(.5, .4, T.polvo), 2.17, 1.1436, -14.98, 0, -PI / 2, -PI / 2, { sombra: false }); 
    pon(z, Q.butaca(), -.5, 0, -14.05, PI); choque(.8, .95, .74, -.5, 0, -14.05); pon(z, C.trenzada(1.25, ['#2b2a5c', '#5d34a8', '#c9a05a', '#7a4fd0', '#3f3a72'], .07), -.5, .004, -13.95); H.catalejo = [.62, 0, -16.2]; pon(z, Q.pieCatalejo(), ...H.catalejo); choque(.4, 1.5, .4, ...H.catalejo); }
  return H;
}

/* -------------------------------------------------------------------- luces */
function luces(S, H) {
  // dormida: el resplandor de El Abismo por detrás de todo, las balizas de la pista y el sol de ninguna parte
  S.ambiente({ cielo: '#7f78c0', suelo: '#352a48', fuerza: .62 }); S.exposicion(.6, 2.5); S.sol({ dir: [.35, .55, .8], color: '#aab4ff', fuerza: .55, grosor: 22 }); const L = (g, p, color, fuerza, alcance, o) => S.luz({ grupo: g, x: p.x ?? p[0], y: p.y ?? p[1], z: p.z ?? p[2], color, fuerza, alcance, radio: .14, ...o });
  for (const s of [-1, 1]) L('base', [s * 10, 3.5, -13], '#ff9a78', 26, 26, { radio: 1.6 }); L('base', [0, 9, -13], '#a878ff', 18, 24, { radio: 2 }); for (const [x, z] of [[-1.5, 3.6], [5.3, 3.6], [-1.5, 11], [5.3, 11], [-1.5, 7.2], [5.3, 7.2]]) L('base', [x, .3, z], '#ffb45c', .7, 5, { radio: .1 }); L('base', [0, 3.05, .95], '#ffd9a6', 1.5, 6, { radio: .1 });
  L('base', [-.5, 1.7, -15.0], '#ff9f7a', 2.0, 7, { radio: 1.2 }); L('base', [-3.7, 1.7, -10.2], '#b58cff', 1.7, 6, { radio: .9 }); L('base', [1.3, 1.9, -10.2], '#ff9f8a', 1.1, 5, { radio: .8 }); L('base', [0, 1.9, -1.8], '#9a94d8', .5, 4.5, { radio: .3 }); L('base', [-.6, 3.5, -6], '#8f88d2', 2.0, 9, { radio: .6 }); L('base', [-2.5, 2.1, -6.6], '#a59ad8', .7, 5, { radio: .4 }); L('base', [4.1, 1.9, -4.8], '#8fb0c8', .8, 5, { radio: .4 }); L('base', [4.6, 4.2, -5.6], '#9a94d8', .95, 5, { radio: .4 });
  const c = (g, p, f, a, o = {}) => L(g, p, '#ffd9ac', f, a, o); c('una', H.bombillaE, 2.4, 6, { radio: .05 }); H.lamparas.forEach(p => c('una', V3(p.x, p.y - .03, p.z), 4.6, 9, { radio: .16 })); c('una', V3(-3.02, 1.36, -6.4), .4, 3, { radio: .05 }); c('una', V3(H.lamparaC.x, H.lamparaC.y - .02, H.lamparaC.z), 1.9, 6, { radio: .12 }); c('una', [3.7, 2.0, -5.4], .8, 4, { radio: .2 });
  c('dos', H.lamparaA, .8, 4.5, { radio: .06 }); c('dos', [4.6, 4.2, -5.0], .85, 5.5, { radio: .3 }); L('dos', [.0, 1.55, -9.25], '#ffe6bd', 5.5, 8, { radio: .12, cono: [.6, 1.35], hacia: [-1, -.12, -.3] }); L('dos', [-1.2, 2.2, -10.2], '#ffe0b4', .8, 5, { radio: .3 }); c('dos', [2.02, 1.1, -12.4], 1.0, 4, { radio: .06 }); c('dos', [1.62, 2.3, -14.4], 1.5, 5, { radio: .3 }); c('dos', [-.5, 3.0, -13.2], 1.6, 7, { radio: .3 });
  S.sol({ dir: [0, .1, -1], color: '#ffb27a', fuerza: 3, grosor: 24, grupo: 'abismo' });
}
function zonas(S, abre) {
  const z = (id, nombre, eco, m = .1) => { const c = CAJAS[id]; S.zona(id, { nombre, caja: [[c.x0 - m, c.y - .15, c.z0 - m], [c.x1 + m, c.y + c.h + .1, c.z1 + m]], eco }); };
  S.zona('costado', { nombre: 'Junto a El Trastero', caja: [[-26, -20, -26], [26, 24, 26]], centro: [1, 1.6, 4], eco: 0, exterior: true }); z('entrada', 'La entrada', .1); z('taller', 'El taller', .24); z('cocina', 'La cocina', .1); z('altillo', 'El altillo', .08); z('obra', 'La habitación n.º 5', .06); { const c = CAJAS.mirador; S.zona('mirador', { nombre: 'El mirador', caja: [[c.x0 - .1, -.15, BAHIA.z0 - .1], [c.x1 + .1, c.h + .1, c.z1 + .1]], centro: [-.5, 1.7, -14], eco: .14 }); }
  const h = (a, b, p, abierto = null) => S.hueco?.({ entre: [a, b], en: lugar(p.x, p.y + p.alto / 2, p.z, 0, p.eje === 'x' ? PI / 2 : 0), ancho: p.ancho + .1, alto: p.alto + .1, abierto }), siempre = (a, b) => S.hueco?.({ entre: [a, b], en: lugar(0, 0, 0), ancho: 90, alto: 90 });
  siempre('costado', 'casco'); siempre('costado', 'fuera'); h('entrada', 'costado', PASOS.calle, abre.calle); h('entrada', 'taller', PASOS.taller); h('taller', 'cocina', PASOS.cocina); h('taller', 'altillo', PASOS.altillo); h('taller', 'obra', PASOS.obra); h('taller', 'obra', PASOS.tren); h('obra', 'mirador', PASOS.mirador); h('obra', 'mirador', PASOS.canica);
  S.limite({ centro: { x: 1, y: 1, z: 0 }, radio: 19, blando: 5 }); S.libelula?.({ en: { x: 1.9, y: 0, z: 8.2, ry: .35 }, zona: 'fuera', salida: false }); S.salida({ en: V3(1.15, .9, 6.9), radio: 2.3, texto: 'Volver a la Libélula' }).atraves = true;
}

/** Los libros de encima del librero: los sujeta un trozo de vía. Al quitarlo, se tumban. */
function libros(S, H, est) {
  const n = 8, az = S.azar('trastero-tomos'), t = .029, paso = .0325, h = .2, x0 = H.libros[0] + .53, y = F2 + .835, z = -3.515, c = ['#7a4fd0', '#e8b45c', '#8fc7b2', '#c5523f', '#2b2a5c', '#d9d3cc', '#c98a36', '#b89cf0'], partes = [], P = [], nace = i => lugar(x0 - i * paso, y, z, 0, PI / 2);
  for (let i = 0; i < n; i++) { const a = h * mezcla(.86, 1.06, az()), M = nace(i); for (const [g, m] of C.compacta(C.libro(t, a, .15, c[i]))) partes.push([g, m, por(M, lugar(0, 0, 0, 0, PI / 2))]); P.push({ M, a: [-.09, -.003, -t * .5 - .0012], b: [.09, a + .004, t * .5 + .0012] }); }
  const g = despieza(S.movil(partes, { hornea: true, zona: 'altillo', fino: 1, id: 'libros' }), P, { alcance: .2 }), fila = crearFila({ n, h, t, paso, pinta: (i, a) => g.pon(i, nace(i).multiply(lugar(0, 0, -t / 2)).multiply(lugar(0, 0, 0, -a)).multiply(lugar(0, 0, t / 2))) }); let cae = false; if (est.piezas?.via) fila.pon(n - 1, PI / 2);
  H.sujeta = lugar(x0 - (n - 1) * paso - t / 2 - .0112, y + .2, z, 0, PI / 2); return { cae() { cae = true; }, actualiza(dt) { if (!cae) return; const q = fila.k; if (fila.anda(dt, 20)) { cae = false; S.sonido.golpe({ tipo: 'tela', fuerza: .4, en: V3(x0 - .3, y, z) }); } if (fila.k !== q) S.sonido.golpe({ tipo: 'tela', fuerza: .16, en: V3(x0, y, z) }); } };
}

export async function construir(S) {
  const est = S.estado; est.piezas ??= { ficha: 0, via: 0, canica: 0 }; S.progreso(.05, 'Abriendo cajas'); const T = papeles(S); await S.respiro();
  S.progreso(.25, 'Dejando algo para mañana'); casco(S, T, S.azar('trastero')); await S.respiro(); salas(S, T, S.azar('trastero-salas')); await S.respiro(); S.progreso(.6, 'Buscando un tornillo'); const H = amueblar(S, T); await S.respiro();
  const A = crearAbismo(S, { hacia: [0, .02, -1], alza: 9, gira: -7, ventana: ficha.ventana }); S.propio(A.boveda, { cubre: true }); luces(S, H); for (const g of ['una', 'dos', 'abismo']) S.luces.poner(g, 0, 0);
  const O = obra(S, { choca: false, fino: .8 }), pomo = Q.CAJ12.sitio(Q.CAJ12.raro); H.pomo = pomo; const tomos = libros(S, H, est), I = crearInvento(S, T, est, O, A, { sujeta: H.sujeta, pomo: { x: H.cajones[0] + pomo[0], y: pomo[1] - .03, z: H.cajones[2] + Q.CAJ12.d / 2 + .02 } }); I.coloca(); await S.respiro();
  S.progreso(.85, 'Poniendo una nota en la puerta'); const F = puerta(S, O, T, est), Md = medias(S, O, T, H, est), Ct = catalejo(S, A, H, est, () => est.luz >= 3), Pl = plasticos(S), Cu = cuaderno(S, T, H); letrero(S, O, T, est); piezas(S, O, T, H, I, tomos, est); const pasos = mirar(S, T, H, I, tomos, est); zonas(S, { calle: () => F.k > .01 });
  // para la historia: una luz de fuera que entra por el ventanal, apagada
  const foco = S.horno ? null : S.rayo({ desde: V3(-.4, 1.7, -16.7), dir: V3(0, -.35, 1), radio: .3, abre: .035, largo: 14, color: '#fff2cc', fuerza: 7, rebote: .8, alcance: 5, activo: false });
  void tono; void techo; void max; void min; void hypot; void exp; void sin; void round; void abs;
  return {
    actualizar(dt, t) { atiende(); F.paso(dt); I.actualiza(dt, t); tomos.actualiza(dt); Md.paso(dt); Ct.paso(dt, t); Pl.paso(dt, t); for (const p of pasos) p(dt, t); },
    puntos: { sonda: V3(-1.35, 0, -16.15), cuaderno: V3().setFromMatrixPosition(H.cuaderno), estante: V3(...H.estante) },
    piezas: { puerta: F, invento: I, sabana: I.sabana, foco, acaba() { if (est.paso < 4) tomos.cae(); I.acaba(); }, silueta: (k, x, y) => I.sabana.silueta(k, x, y), medias: Md.lista, manos: Md, catalejo: Ct, cuaderno: Cu, get encendida() { return est.luz >= 3; } },
  };
}

// Muestrario de piezas del taller, para mirarlas una a una.
import * as K from '../kit.js';
export async function construir(S) {
  const c = ['#b89cf0', '#7a4fd0', '#f2b79a', '#a8d8c8', '#d9a54a', '#e79ab8', '#9cc4ea', '#c4724f'];
  const F = (u, v) => { const a = (u - .5) * 1.6; return { p: [Math.sin(a) * 1, v, Math.cos(a) * 1 - 1], n: [Math.sin(a), 0, Math.cos(a)] }; };
  const cosas = [K.caja(.6, .4, .3, .05), K.torno([[0, 0], [.2, 0], [.25, .05], [.2, .4], [.1, .5], [.12, .6], [0, .6]]), K.cilindro(.2, .5), K.esfera(.3), K.cupula(.3), K.rosquilla(.25, .07),
    K.tubo(K.curva([[-.3, 0, 0], [0, .4, .1], [.3, 0, 0], [.4, .5, 0]], 30), .04), K.barrido(K.arco(.6, .8, .3).map(([x, y]) => [x, y, 0]), K.rect(.08, .1, .02), { arriba: [0, 0, 1] }),
    K.chapa(K.silueta('estrella', .3), .05), K.chapa(K.silueta('luna', .3), .05), K.chapa(K.silueta('nube', .35), .05), K.chapa(K.silueta('corazon', .3), .05), K.chapa(K.silueta('pez', .3), .05), K.chapa(K.arco(.8, .9, .4), .04, { huecos: [K.silueta('circulo', .15).map(([x, y]) => [x, y + .5])] }),
    K.panel(F, { u0: 0, u1: 1, v0: 0, v1: .8, nu: 12, nv: 10, grosor: .05, }), K.panel(F, { u0: 0, u1: 1, v0: 0, v1: .8, nu: 8, nv: 2, grosor: .03 }),
    K.panel(F, { u0: 0, u1: 1, v0: 0, v1: .8, nu: 4, grosor: .03, hueco: { r: .2 } }), K.acolchado(F, { u0: 0, u1: 1, v0: 0, v1: .8, pads: [5, 3] }),
    K.cojin(.6, .22, .4), K.bloque(.6, .4, .5, .14), K.acolchado(F, { u0: 0, u1: 1, v0: 0, v1: .8, pads: [9, 1] }), K.tela(.8, .6, (x, z) => .1 * Math.sin(x * 9) * Math.cos(z * 7)), K.trazo(K.curva([[-.3, 0, 0], [0, .4, .1], [.3, 0, 0], [.4, .5, 0]], 40).map(p => [p.x, p.y]), .03), K.torno([[.1, 0], [.3, .1], [.28, .12], [.08, .02], [.1, 0]], 24)];
  cosas.forEach((g, i) => { S.pieza(g, { tipo: 'liso', color: c[i % 8] }, { en: { x: (i % 7) * 1.1 - 3.3, y: -(i / 7 | 0) * 1.1 + 1.2, z: 0 } }); console.log(i, K.triangulos(g)); });
  S.ambiente({ fuerza: .5 }); S.sol({ dir: [.5, .8, .7], fuerza: 2.4 }); return {};
}

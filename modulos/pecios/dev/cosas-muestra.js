import * as K from '../kit.js';
import * as C from '../cosas.js';
export async function construir(S) {
  const az = S.azar('m'), P = ['#c9b3f2', '#8467c4', '#f2c4a8', '#b3dccd', '#e3bd77', '#abc8ec'];
  const L = [C.taza(), C.plato(), C.cuenco(), C.cuchara(), C.tetera(), C.tarro(), C.olla(), C.sarten(), C.botella(), C.biberon(), C.hilera(az, .5, { paleta: P, hueco: [.22, .26] }), C.cajaCarton(), C.cajaCarton(.4, .3, .3, { abierta: false }), C.taburete(), C.mesaRedonda(), C.colgante(), C.maceta(az), C.trenzada(.5), C.banderines([-.4, .5, 0], [.4, .5, 0], 7, P), C.cera(), C.aros(), C.cubo(), C.oso(), C.calcetin(), C.bota(), C.locomotora()];
  const e = [5, 4, 5, 4, 3.4, 4.5, 3, 3, 2.6, 4, 1.3, 1, 1, 1.4, .8, 1.4, 1.5, .8, .8, 7, 4, 6, 2.3, 5, 3.6, 4.5]; let n = 0;
  L.forEach((p, i) => { for (const [g, m] of p) { S.pieza(g, m, { en: { x: (i % 7) * .95 - 2.85, y: 2 - (i / 7 | 0) * .95, z: 0, rx: .25, ry: -.5, e: e[i] } }); n += K.triangulos(g); } console.log(i, p.length, p.reduce((a, [g]) => a + K.triangulos(g), 0)); });
  S.ambiente({ cielo: '#b8b0e0', suelo: '#6a5a80', fuerza: 1.1 }); S.sol({ dir: [.5, .8, .9], fuerza: 2 }); return {};
}

import * as K from '../kit.js';
import * as M from '../mecedora-muebles.js';
import { retales } from '../obra.js';
export async function construir(S) {
  const az = S.azar('m'), P = retales(['#c9b3f2', '#8467c4', '#f2c4a8', '#b3dccd', '#e3bd77', '#abc8ec'], az), con = M.consola(2.6, 2.5, 0);
  const L = [[M.sillon(), 0, 0], [[...M.volante().map(([g, m]) => [K.en(g, 0, .3, 0), m]), ...M.dinamo()], 1.1, 0], [[...M.cesta().map(([g, m]) => [K.en(g, 0, 1.04, 0), m]), ...M.pieCuna()], 2.6, 0], [M.radio(), 4, 0], [M.luzLuna(), 4.7, 0], [M.encimera(az), 6, 0], [M.nevera(), 7.2, 0], [M.trona(), 8.1, 0], [M.litera(P), 10, 0], [con.partes, 2.6, 5], [M.volanteJuguete().map(([g, m]) => [K.en(g, 0, .3, 0), m]), 5, 1], ...M.FIGURAS.map((f, i) => [M.figura(f.id, f.c, f.r).map(([g, m]) => [K.en(g, 0, .3, 0), m]), 5.4 + i * .3, 1.2]), [M.dial().map(([g, m]) => [K.en(g, 0, .3, 0, 1.2, 0, 0, 3), m]), 7.4, 1]];
  for (const [p, x, z] of L) for (const [g, m] of p) S.pieza(g, m, { en: { x, y: 0, z } });
  S.ambiente({ cielo: '#b8b0e0', suelo: '#6a5a80', fuerza: 1.1 }); S.sol({ dir: [.4, .8, .9], fuerza: 2 }); return {};
}

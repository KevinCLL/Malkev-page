// Lo contado sale a que le dé el aire: las tres cosas que puede traer el cuento de la hoguera, con el mismo trato para las tres.
//   const W = crearMaravillas(S, { arena, alto, cuerpos });   W.ballena | W.naranjo | W.desayuno
//   w.pon({ x, z, ry })   dónde va; `ry` mira a quien la espera      await w.llega()   sale, con todo su ruido      w.ya()   puesta, sin contarlo
//   w.sitio()             { en, mira, toca, texto, suelta }: dónde sentarse, qué tocar y dónde dejar algo           w.toca()   lo que hace si se le toca
//   w.vete()  se recoge sola          w.centro()          w.lista
import { crearPolvareda } from './noche.js';
import { crearBallena } from './ballena.js';
import { crearNaranjo } from './naranjo.js';
import { crearDesayuno } from './desayuno.js';

export function crearMaravillas(S, { arena, alto, cuerpos }) {
  const polvo = crearPolvareda(S, arena, { n: S.calidad === 'bajo' ? 170 : 340 }), K = { arena, alto, polvo }, W = { polvo, ballena: crearBallena(S, K), naranjo: crearNaranjo(S, K), desayuno: crearDesayuno(S, K) }, L = [W.ballena, W.naranjo, W.desayuno]; let t = 0;
  for (const w of L) cuerpos?.push(...w.sombras); W.todas = L; W.actualizar = (dt) => { t += dt; polvo.actualizar(dt); for (const w of L) w.actualizar(dt, t); }; return W;
}

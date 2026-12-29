// Lo contado sale a que le dé el aire: las tres cosas que puede traer el cuento de la hoguera, con el mismo trato para las tres.
//   const W = crearMaravillas(S, { arena, alto, cuerpos });   W.ballena | W.naranjo | W.desayuno
//   w.pon({ x, z, ry })   dónde va; `ry` mira a quien la espera      await w.llega()   sale, con todo su ruido      w.ya()   puesta, sin contarlo
//   w.sitio()             { en, mira, toca, texto, suelta }: dónde sentarse, qué tocar y dónde dejar algo           w.toca()   lo que hace si se le toca
//   w.vete()  se recoge sola          w.centro()          w.lista
import { crearPolvareda } from './noche.js';
import { crearBallena } from './ballena.js';
import { crearNaranjo } from './naranjo.js';
import { crearDesayuno } from './desayuno.js';
import { tapadaPor } from './dunas.js';

export function crearMaravillas(S, { arena, alto, cuerpos }) {
  const polvo = crearPolvareda(S, arena, { n: S.calidad === 'bajo' ? 170 : 340 }), K = { arena, alto, polvo }, W = { polvo, ballena: crearBallena(S, K), naranjo: crearNaranjo(S, K), desayuno: crearDesayuno(S, K) }, L = [W.ballena, W.naranjo, W.desayuno], tapado = tapadaPor(S, alto); let t = 0, n = 0;
  // puesta y quieta, si las dunas la tapan entera no se dibuja (desde el campamento, por ejemplo). Va por capas, para no tocar lo que ella misma enseña o esconde
  const esconde = (w, v) => { if (!!w.oculta === v) return; w.oculta = v; for (const o of w.piezas()) o.traverse((x) => { x.layers.mask = v ? 0 : 1; }); };
  for (const w of L) cuerpos?.push(...w.sombras); W.todas = L; W.actualizar = (dt) => { t += dt; polvo.actualizar(dt); n++; L.forEach((w, i) => { w.actualizar(dt, t); if (w.fase !== 'quieta') esconde(w, false); else if ((n + i * 3) % 9 === 0) esconde(w, w.asoma().every((p) => tapado(p.x, p.y, p.z))); }); }; return W;
}

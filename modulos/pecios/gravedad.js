// gravedad.js · La gravedad de los pecios que flotan: de puertas adentro se anda, y por fuera del casco se sigue volando.
/**
 * `suelo(p, m)` da la altura del suelo de la sala donde están los ojos del capitán, o null si están fuera; `m`, los metros de más que se le perdonan a quien ya andaba.
 * Cuentan los ojos y no los pies: flotando, los pies no chocan con nada, y al volar a ras del tejado asoman dentro de la sala.
 */
export function gravedadDentro(S, suelo, cuanta = .8) {
  let g = 0, pie = 0; const c = S.capitan;
  return {
    get hay() { return g > 0; },
    paso(dt, vale) {
      const h = vale ? suelo(c.pos, g ? .4 : 0) : null, n = h === null ? 0 : cuanta; if (n !== g) { g = n; pie = g ? 1.5 : 0; S.gravedad(g, g ? 2.4 : .8); }
      // quien entra volando bajo se pone de pie, y no se queda con las piernas dentro del suelo
      if (pie > 0) { pie -= dt; if (h !== null && c.modo === 'andar' && c.pos.y < h - .02) { c.pos.y = Math.min(h, c.pos.y + dt * 2.4); c.vel.y = Math.max(0, c.vel.y); } }
    },
  };
}

// Ceniza con Paciencia y Sputnik puestos, para verla antes de que exista el capítulo.
import * as C from '../sitios/ceniza.js';
import { crearSonda } from '../personajes/sondas.js';
import { ponerGato } from '../personajes/gato.js';
export const ficha = C.ficha;
export async function construir(S) {
  const s = await C.construir(S), p = s.puntos, P = s.piezas; if (!P) return s; const mira = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
  const pac = crearSonda(S, 'paciencia', { en: { x: p.sonda.x, y: p.sonda.y, z: p.sonda.z, ry: mira(p.sonda, p.piedra) }, choca: true }), gato = ponerGato(S, { en: { x: 1.2, y: P.alto(1.2, 0.4), z: 0.4, ry: 2 }, sigue: true });
  P.sombras.gato = gato.raiz; P.sombras.sonda = pac.raiz; s.elenco = { pac, gato }; return s;
}

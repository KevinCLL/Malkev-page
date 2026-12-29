// telmo-gato.js · Telmo con Farolillo y Sputnik puestos, para probar que un personaje anda por un sitio de verdad sin tocar su luz.
import * as T from '../sitios/telmo.js';
import { crearSonda } from '../personajes/sondas.js';
import { ponerGato } from '../personajes/gato.js';
export const ficha = T.ficha;
export async function construir(S) { const c = await T.construir(S); if (!S.horno) { const { sonda } = c.puntos; c.piezas.sonda = crearSonda(S, 'farolillo', { en: { ...sonda, ry: 0.4 } }); c.piezas.gato = ponerGato(S, { en: { x: 14.6, y: -3.2, z: 58 }, sigue: true }); } return c; }

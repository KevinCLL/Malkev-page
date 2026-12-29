// cuentas.js · Lo que cuesta de levantar el campamento y es solo números: las dunas, sus trozos, lo que va en las texturas del relieve y los rizos de la arena. Se hace en otro hilo mientras dura el viaje (historia/motor/aparte.js).
import { LLANOS, VIOLANTE, CRITICO } from './plano.js';
import { levantar } from './dunas.js';
import { hojas as deRelieve, trocear, pisable } from './relieve.js';
import { rizos } from './rizos.js';

/** Hasta dónde puede equivocarse la malla en cada nivel, y cuánto baja su faldón. */
const TOL = [0.022, 0.07, 0.24, 0.8, 2.4], FAL = [0.1, 0.3, 0.9, 2.2, 5];
let dunas = null; const alturas = (respiro) => (dunas ??= levantar(respiro, LLANOS));   // las piden las dos: se levantan una vez
/** El relieve (H), sus trozos en todos los niveles, la tesela entera para lo lejano y los triángulos que se pisan. */
export async function campo(respiro) { const H = await alturas(respiro), trozos = await trocear(H, TOL, FAL, respiro); return { H: H.slice(), trozos: [...trozos], lejos: trozos.lejos, suelo: pisable(trozos, 1) }; }
/** Lo que va en las dos texturas del relieve. Se pide después de `campo`. */
export async function hojas(respiro) { const H = await alturas(respiro); dunas = null; return deRelieve(H, VIOLANTE, CRITICO, respiro); }
export { rizos };

// Tripulación de La Malkevnia · punto de entrada del módulo.
// const crew = init(scene, layout, opciones); cada frame crew.update(dt, jugador); al salir crew.dispose().
// Ver README.md para las opciones y la API completa.
import { crearTripulacion, crearPorPartes, REPARTO, PUNTOS } from './motor.js';
import { crearGato } from './modelos/gato.js';
import { crearPulcro, crearTuerca } from './modelos/robots.js';
import { crearHolograma } from './modelos/hologramas.js';
import { DIALOGOS, PAREJAS } from './dialogos.js';

export const FABRICAS = {
  gato: o => crearGato(o),
  pulcro: o => crearPulcro(o),
  tuerca: o => crearTuerca(o),
  vega: o => crearHolograma({ ...o, variante: 'vega' }),
  ada: o => crearHolograma({ ...o, variante: 'ada' }),
};
export { REPARTO, PUNTOS, DIALOGOS, PAREJAS };

const conTodo = opciones => ({ fabricas: FABRICAS, dialogos: DIALOGOS, parejas: PAREJAS, ...opciones });
export function init(scene, layout, opciones = {}) { return crearTripulacion(scene, layout, conTodo(opciones)); }
/** Como init, pero devuelve una promesa y no para la página más de unos milisegundos seguidos. */
export function initPorPartes(scene, layout, opciones = {}) { return crearPorPartes(scene, layout, conTodo(opciones)); }
export default init;

// voces.js · Quién habla en la historia, con su color y su timbre. Las trece sondas traen la suya en personajes/sondas.js.
import { quienSonda, SONDAS } from '../personajes/sondas.js';
import { SPUTNIK } from '../personajes/gato.js';

export const VOCES = {
  // despacio, sin exclamaciones: el dato exacto y una imagen al lado; notas limpias y altas
  vega: { id: 'vega', nombre: 'Vega', color: '#7fd6ff', ritmo: 36, voz: { hz: 650, baile: 0.34, forma: 'sine', dura: 0.12, fuerza: 0.8, cada: 4, eco: 1 } },
  // la del archivo: siempre vuelve de otro año
  ada: { id: 'ada', nombre: 'Ada', color: '#ffc27a', ritmo: 44, voz: { hz: 430, baile: 0.5, forma: 'triangle', dura: 0.08, fuerza: 0.8, cada: 3 } },
  // frases cortas, primero protesta y luego ayuda; zumbidos graves
  tuerca: { id: 'tuerca', nombre: 'Tuerca', color: '#7fd6ff', ritmo: 38, voz: { hz: 122, baile: 0.3, forma: 'sawtooth', dura: 0.1, fuerza: 0.75, ruido: 0.35, cada: 3 } },
  // «¡Bip!», exclamaciones y cifras exactas
  pulcro: { id: 'pulcro', nombre: 'Pulcro', color: '#6affc8', ritmo: 58, voz: { hz: 1240, baile: 1, forma: 'square', dura: 0.045, fuerza: 0.32, cada: 3 } },
  sputnik: SPUTNIK,
};
VOCES.gato = SPUTNIK;
/** El maullido que toca, por cómo empieza lo que dice: «Mrrau.», «Miau.», «Mrrp.», «Prrr.», «Mau.». */
export const maullidoDe = t => /^prr/i.test(t) ? 'prr' : /^mrrp/i.test(t) ? 'pregunta' : /^mau/i.test(t) ? 'queja' : /^miau/i.test(t) ? 'aviso' : 'saludo';
/** De un nombre corto a quien habla. `medio`: por dónde se le oye si no está delante. */
export function quien(q, medio = '') { if (typeof q !== 'string') return q; if (VOCES[q]) return medio && VOCES[q].voz ? { ...VOCES[q], medio } : VOCES[q]; if (SONDAS.includes(q)) return medio ? { ...quienSonda(q), medio } : quienSonda(q); throw new Error(`no sé quién es «${q}»`); }

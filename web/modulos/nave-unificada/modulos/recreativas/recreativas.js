/**
 * Recreativas de La Malkevnia: registro de las seis máquinas y API pública.
 *
 *   import { listGames, createGame } from './recreativas.js';
 *   listGames();                         // [{ id, titulo, subtitulo, descripcion, color, ancho, alto, mando, … }]
 *   const juego = createGame('cinturon', canvas);
 *   juego.setActive(true);               // alguien se pone a los mandos
 *   juego.input({ type: 'down', button: 'a' });   // o directamente un KeyboardEvent
 *   juego.update(dt);                    // simula y pinta (cada fotograma)
 *   juego.dispose();
 *
 * Todo el texto de los juegos está en español. Sin dependencias (ni siquiera Three.js).
 */
import cinturon from './juegos/cinturon.js';
import kallax from './juegos/kallax.js';
import flipper from './juegos/flipper.js';
import pulsar from './juegos/pulsar.js';
import carrera from './juegos/carrera.js';
import atraque from './juegos/atraque.js';
import { crearMaquina, fichaDe } from './nucleo.js';

/** Definiciones de los juegos, en el orden de la sala (tres a la izquierda, tres a la derecha). */
export const JUEGOS = Object.freeze([cinturon, kallax, flipper, pulsar, carrera, atraque]);

/** Fichas públicas de las máquinas. */
export function listGames() { return JUEGOS.map(fichaDe); }

/**
 * Monta un juego en un canvas. Devuelve { update(dt), input(evt), setActive(bool), setSound(bool), dispose(),
 * state, active, score, info, highscores() }. Ver nucleo.js → crearMaquina para las opciones.
 */
export function createGame(id, canvas, opciones = {}) {
  const def = JUEGOS.find(j => j.id === id);
  if (!def) throw new Error(`recreativas: no hay ningún juego «${id}»`);
  return crearMaquina(def, canvas, opciones);
}

export { listGames as listarJuegos, createGame as crearJuego };
export { crearMandoTactil, esTactil, alTocar } from './mando-tactil.js';
export {
  BOTONES, PALETA, AYUDA_TECLADO, teclaABoton, configurarSonido, asegurarAudio, cargarFuentes,
  leerRecords, borrarRecords, crearMaquina, fichaDe,
} from './nucleo.js';

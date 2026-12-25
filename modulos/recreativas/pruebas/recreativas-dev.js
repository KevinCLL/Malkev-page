// SOLO PRUEBAS: sustituye a recreativas.js mientras faltan juegos (se sirve en /recreativas.js).
import ejemplo from './juegos/_ejemplo.js';
import { crearMaquina, fichaDe } from './nucleo.js';
const V = [
  { id: 'cinturon', titulo: 'Cinturón de Izaro', subtitulo: 'Minería a tiros', color: '#7fd6ff', colores: ['#7fd6ff', '#b59bff'] },
  { id: 'kallax', titulo: 'Orden en la Kallax', subtitulo: 'Puzle de cajas', color: '#ffc27a', colores: ['#ffc27a', '#ff6ad5'] },
  { id: 'flipper', titulo: 'Horizonte de Sucesos', subtitulo: 'Pinball espacial', color: '#ff6ad5', colores: ['#ff6ad5', '#7fd6ff'], ancho: 240, alto: 320, mando: { direcciones: 'horizontal', botones: { a: 'Lanzar', b: 'Empujón' } } },
  { id: 'pulsar', titulo: 'Púlsar', subtitulo: 'Ritmo estelar', color: '#b59bff', colores: ['#b59bff', '#7fd6ff'] },
  { id: 'carrera', titulo: 'Anillo de Opalia', subtitulo: 'Carreras en los anillos', color: '#8affc1', colores: ['#8affc1', '#ff6ad5'] },
  { id: 'atraque', titulo: 'Maniobra de Atraque', subtitulo: 'Pilota la lanzadera', color: '#dcd0ff', colores: ['#dcd0ff', '#ffc27a'] },
];
export const JUEGOS = V.map(v => ({ ...ejemplo, ...v }));
export function listGames() { return JUEGOS.map(fichaDe); }
export function createGame(id, canvas, o) { return crearMaquina(JUEGOS.find(j => j.id === id), canvas, o); }
export { crearMandoTactil, esTactil, alTocar } from './mando-tactil.js';
export { BOTONES, PALETA, AYUDA_TECLADO, teclaABoton, configurarSonido, asegurarAudio, cargarFuentes, leerRecords, borrarRecords, crearMaquina, fichaDe } from './nucleo.js';

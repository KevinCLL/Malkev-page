// sitio-sondas.js · Una sala clara con las trece sondas y Sputnik, para mirarlas de cerca. banco.html?prueba=1&sitio=pruebas/sitio-sondas.js
import * as THREE from 'three';
import { crearSonda, SONDAS } from '../personajes/sondas.js';
import { ponerGato } from '../personajes/gato.js';
import { torno } from '../motor/formas.js';
export const ficha = { id: 'sondas', nombre: 'Las trece', clase: 'pecio', gravedad: 1, entorno: 'negro', entrada: { x: 0, y: 0, z: 2.6, yaw: 0 }, polvo: 0.3, ventana: [0, 0.1, 1] };
export async function construir(S) {
  S.zona('sala', { nombre: '', caja: [[-9, -0.1, -5], [9, 4, 5]], eco: 0.3, centro: [0, 1.5, 1] }); S.pieza(new THREE.BoxGeometry(18, 0.2, 10), 'madera', { en: { y: -0.1 }, fino: 0.5 }); S.pieza(new THREE.BoxGeometry(18, 4, 0.2), 'mamparo', { en: { y: 2, z: -5 }, fino: 0.5 }); S.pieza(new THREE.BoxGeometry(18, 4, 0.2), 'mamparo', { en: { y: 2, z: 5 }, fino: 0.5 }); for (const s of [-1, 1]) S.pieza(new THREE.BoxGeometry(0.2, 4, 10), 'mamparo', { en: { x: s * 9, y: 2 }, fino: 0.5 }); S.pieza(new THREE.BoxGeometry(18, 0.2, 10), 'casco-oscuro', { en: { y: 4.1 }, fino: 0.7 });
  for (let i = 0; i < 6; i++) S.luz({ x: -7.5 + i * 3, y: 3.4, z: 1.2, color: i % 2 ? '#ffe2b8' : '#d8ccff', fuerza: 5.5, alcance: 9, radio: 0.25 }); S.ambiente({ cielo: '#b9a9f2', suelo: '#3a2f55', fuerza: 0.35 }); for (let i = 0; i < 13; i++) S.pieza(torno([[0, 0], [0.62, 0], [0.62, 0.05], [0.58, 0.06], [0, 0.06]].slice(1), 40), 'metal-farero', { en: { x: -7.2 + (i % 7) * 2.4, y: 0, z: i < 7 ? -3.2 : -0.6 }, fino: 0.4 });
  const T = {}; if (!S.horno) SONDAS.forEach((id, i) => { T[id] = crearSonda(S, id, { en: { x: -7.2 + (i % 7) * 2.4, y: id === 'marea' ? 0.45 : 0.06, z: i < 7 ? -3.2 : -0.6 } }); });
  if (!S.horno) T.gato = ponerGato(S, { en: { x: 0.8, y: 0, z: 1.2, ry: 0.4 }, sigue: true });
  return { puntos: {}, piezas: T };
}

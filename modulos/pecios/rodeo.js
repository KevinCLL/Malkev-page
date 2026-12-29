// El Rodeo · Pecio amarrado a la boca de un agujero de gusano. De la puerta a la proa hay dos metros, y no se va por ahí.
import * as THREE from 'three';
import * as K from './kit.js';
import { mat, obra, retales, tono } from './obra.js';
import { crearCielo } from '../historia/motor/cielo.js';
import { casco, salas, SALAS, S5, A, en, RM, CZ, BOCA, G } from './rodeo-casa.js';
const { lugar, por, mezcla } = K, { PI, sin, cos, abs, max, min } = Math, TAU = PI * 2, V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const ficha = { id: 'rodeo', nombre: 'El Rodeo', clase: 'pecio', mundo: 'La boca del atajo', gravedad: 0, entorno: 'propio', entrada: { x: 2.4, y: -.4, z: 11.5, yaw: .2 } };
export async function construir(S) {
  casco(S, S.azar('rodeo')); await S.respiro(); salas(S, S.azar('rodeo-salas')); await S.respiro();
  S.propio(crearCielo({ arriba: '#06101f', horizonte: '#10263f', abajo: '#071320', caida: 1.4, estrellas: 2600, semilla: 208, nebulosa: { a: '#1f5f74', b: '#7a5fd0', eje: [-.4, .8, .45], fuerza: .5 }, sol: { dir: [-.5, .55, .67], color: '#fff0d0', fuerza: .5 } }, S.uniformes).grupo, { cubre: true });
  S.ambiente({ cielo: '#5a8fb0', suelo: '#23324c', fuerza: .7 }); S.sol({ dir: [-.5, .55, .67], color: '#ffe9cc', fuerza: 1.9, grosor: 4 });
  for (const s of SALAS) for (const t of [.28, .72]) S.luz({ x: A(mezcla(s.u0, s.u1, t), RM, 0)[0], y: s.y + s.H - .45, z: A(mezcla(s.u0, s.u1, t), RM, 0)[2], color: '#ffd9a0', fuerza: 1.6, alcance: 5, radio: .2 });
  return { actualizar() {}, puntos: {}, piezas: {} };
}

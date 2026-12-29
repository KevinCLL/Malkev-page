// telmo.js · El faro apagado de Telmo, en los Pliegues (capítulo de Farolillo). Un risco, un mar de niebla y dieciocho metros a oscuras.
import * as THREE from 'three';
import { levantarFaro, TORRE } from './faro.js';
import { crearCielo } from '../motor/cielo.js';
export const ficha = { id: 'telmo', nombre: 'El faro de Telmo', clase: 'faro', mundo: 'telmo', gravedad: 0.8, entorno: 'propio', entrada: { x: 0, y: 0, z: 9, yaw: 0, pitch: 0.4 }, polvo: 0.5 };
export async function construir(S) {
  const F = levantarFaro(S, {});
  S.zona('fuera', { nombre: '', caja: [[-80, -30, -80], [80, 40, 80]], eco: 0.15, exterior: true }); S.zona('torre', { nombre: 'La torre', caja: [[-2.2, 0, -2.2], [2.2, 13.5, 2.2]], eco: 0.85, centro: [0, 1.6, 0] }); S.zona('sala', { nombre: 'La lámpara', caja: [[-2, 13.5, -2], [2, 16.2, 2]], eco: 0.5, centro: [0.9, 15, 0.9] });
  S.pieza(new THREE.CylinderGeometry(30, 34, 6, 48), 'roca', { en: { y: -3.01 }, fino: 3 });
  S.ambiente({ cielo: '#4a3c86', suelo: '#1a1230', fuerza: 0.35 }); S.sol({ dir: [-0.6, 0.35, -0.75], color: '#a9b4ff', fuerza: 0.5, grosor: 5 });
  S.luz({ x: 0, y: 14.92, z: 0, color: '#fff1c8', fuerza: 9, alcance: 26, grupo: 'lampara', radio: 0.3 }); for (let i = 0; i < 4; i++) S.luz({ x: 0, y: 1.5 + i * 3.4, z: 0, color: '#40ffd0', fuerza: 0.9, alcance: 6, grupo: 'eter', radio: 0.1 });
  S.propio(crearCielo({ arriba: '#05030f', horizonte: '#241552', abajo: '#0a0618', nebulosa: { fuerza: 0.55 }, planetas: [{ dir: [-0.62, 0.3, -1], radio: 11, a: '#46357e', b: '#c9a8ff', anillo: 2.1, eje: [0.35, 1, 0.25] }], luzPlanetas: [0.5, 0.4, 0.6] }, S.uniformes).grupo, { cubre: true });
  return { actualizar() {}, puntos: {}, piezas: { faro: F } };
}

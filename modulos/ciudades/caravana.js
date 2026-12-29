// El campamento de la Caravana, en Duna Violeta. Doce casas que se pliegan a la espalda, una hoguera, quince faroles y un mar de dunas que no se acaba: por donde quiera que se salga, se vuelve al mismo sitio.
//   plano · dónde está cada cosa      dunas, manta, arena · el suelo      ocaso · la hora, las lunas y la bruma
import * as THREE from 'three';
import { crearCielo } from './cielo.js';
import { VIOLANTE, CRITICO, VENTANA, LADO, MITAD } from './caravana/plano.js';
import { levantar, alturaDe } from './caravana/dunas.js';
import { texturas, trocear, crearManta, suelo } from './caravana/manta.js';
import { crearArena } from './caravana/arena.js';
import { crearOcaso } from './caravana/ocaso.js';

export const ficha = {
  id: 'caravana', nombre: 'Campamento de la Caravana', clase: 'ciudad', mundo: 'duna-violeta', gravedad: 0.86, entorno: 'propio', polvo: 0.5, ladoPolvo: 26, celda: 24, finura: 0.55, papel: 2048, ventana: VENTANA, fondo: -60, sondas: 1600,
  entrada: { x: 1.5, y: 0, z: 27, yaw: 0.02, pitch: 0.03 },
};
const TOL = [0.022, 0.07, 0.24, 0.8, 2.4], FAL = [0.1, 0.3, 0.9, 2.2, 5];

export async function construir(S) {
  const vivo = !S.horno, bajo = S.calidad === 'bajo', pausa = S.respiro, K = { cada: [], puntos: {}, piezas: {}, vivo, bajo };
  // — la hora: el último cuarto de hora de Violante —
  S.sol({ dir: VIOLANTE, color: '#ffc3a2', fuerza: 3.4, grosor: 0.35, grupo: 'sol' }); S.ambiente({ cielo: '#8f6cc4', suelo: '#7a4a86', fuerza: 0.60, grupo: 'sol' });
  S.ambiente({ cielo: '#4a4690', suelo: '#241a3c', fuerza: 0.16, grupo: 'luna' }); S.sol({ dir: CRITICO, color: '#c4c0ff', fuerza: 0.62, grosor: 0.6, grupo: 'luna' }); S.exposicion(0.62, 1.9);
  S.progreso(0.05, 'Amontonando arena'); const H = await levantar(pausa), alto = K.alto = alturaDe(H); S.zona('dunas', { nombre: 'Duna Violeta', caja: [[-MITAD - 60, -40, -MITAD - 60], [MITAD + 60, 90, MITAD + 60]], exterior: true, eco: 0.05, sondas: true, centro: [0, 1.6, 0] });
  S.progreso(0.2, 'Peinando las dunas'); const trozos = await trocear(H, TOL, FAL, pausa); S.choque(suelo(trozos, 1), { suelo: 8 });
  S.pieza(new THREE.BoxGeometry(1, 1, 1), { tipo: 'madera', color: '#8a5a3a' }, { en: { x: 3, y: 0.5, z: 0 } });
  if (!vivo) return { puntos: K.puntos };

  S.progreso(0.3, 'Bajando el sol'); const T = await texturas(H, VIOLANTE, CRITICO, pausa);
  const cielo = await crearCielo(S, { semilla: 'duna violeta', dia: { cenit: '#2a1742', medio: '#7a4f9c', horSol: '#ffc2a0', horFuera: '#a37bb8', bajo: '#6a4684' }, nocheC: { cenit: '#070418', medio: '#160d3a', horSol: '#3a2358', horFuera: '#2a1b50', bajo: '#120a2a' }, forma: [2.3, 8.5], soles: [{ dir: VIOLANTE, color: '#cdb4ff', grados: 0.11, fuerza: 3, agranda: 4 }], nubes: { cantidad: 0.0, velos: 0.55 }, nebulosa: { fuerza: 0.55 }, estrellas: { cuantas: bajo ? 2200 : 4200 }, ventana: VENTANA, planetas: [{ dir: CRITICO, grados: 5.2, colores: ['#cfc6e6', '#f2ecff', '#8f82b8'], velo: 0.5, veloNoche: 1, fuerza: 1.25, fase: 2.55 }] }); S.propio(cielo.objeto, { cubre: true });
  const manta = crearManta(trozos, bajo ? [24, 60, 120, 240] : [36, 85, 170, 330]), arena = crearArena(S, cielo, { A: T.A, B: T.B, sol: VIOLANTE, luna: CRITICO, manta }); S.propio(arena.malla); K.arena = arena; K.cielo = cielo; arena.sigue(ficha.entrada.x, ficha.entrada.z, true);
  const ocaso = K.ocaso = crearOcaso(S, { cielo, arena });
  K.piezas.arena = arena; K.piezas.cielo = cielo; K.piezas.ocaso = ocaso;
  return { puntos: K.puntos, piezas: K.piezas, actualizar(dt, t) { cielo.actualizar(dt); ocaso.actualizar(dt); const c = S.capitan.pos; arena.sigue(c.x, c.z); for (const f of K.cada) f(dt, t); } };
}

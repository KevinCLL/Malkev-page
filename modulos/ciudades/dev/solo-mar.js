import * as THREE from 'three'; import { crearCielo } from '../cielo.js'; import { crearMar } from '../mar.js'; import { bola, V, disco, unir } from '../comun/formas.js';
export const ficha = { id: 'mar', nombre: 'Mar', clase: 'sitio', entrada: { x: 0, y: 0, z: 0, yaw: 0 } };
export async function construir(S) {
  const sol = [-0.8, 0.15, -0.55]; S.sol({ dir: sol, color: '#ffc79a', fuerza: 3 }); S.ambiente({ cielo: '#8f8fd8', suelo: '#3a4a86', fuerza: 0.8 });
  const cielo = await crearCielo(S, { semilla: 'thalassa', soles: [{ dir: sol, color: '#ffc79a', grados: 0.54, fuerza: 3, agranda: 2 }], nubes: { cantidad: 0.75, velos: 0.8 }, nebulosa: { fuerza: 0.5 }, estrellas: { cuantas: 3000 }, planetas: [{ dir: [0.55, 0.42, -0.72], grados: 1.4, colores: ['#9a86b8', '#cdbbe6', '#6d5f8c'], velo: 0.75, fuerza: 1.4 }], agua: { y: -0.8, claro: '#2f7fa8', hondo: '#0a2148' } });
  const cup = [{ x: 0, z: -60, r: 17, h: 15 }, { x: -17, z: -11, r: 7.5, h: 7 }, { x: 17, z: -11, r: 6.5, h: 6 }], lam = cup.map((c) => ({ x: c.x, y: 3, z: c.z + c.r + 1, color: '#ffd499', fuerza: 1 }));
  const mar = await crearMar(S, cielo, { centro: [0, -40], cupulas: cup, bordes: cup, lamparas: lam }); S.propio(cielo.objeto, { cubre: true }); S.propio(mar.objeto); globalThis.mar = mar; globalThis.cielo = cielo;
  for (const c of cup) { S.pieza(bola(c.r, c.h, c.r, 40, 20), 'espuma', { en: { x: c.x, z: c.z } }); } for (const l of lam) S.pieza(bola(0.3), { color: '#ffd499', brillo: 3 }, { en: l }); S.pieza(disco(3, 24), 'espuma', {});
  return { actualizar(dt) { cielo.actualizar(dt); mar.noche(cielo.hora); }, puntos: {}, piezas: {} };
}

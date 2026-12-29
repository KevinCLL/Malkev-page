import * as THREE from 'three'; import { crearCielo } from '../cielo.js'; import { crearMar } from '../mar.js'; import { crearCetaceo } from '../criaturas.js'; import { V, disco } from '../comun/formas.js';
export const ficha = { id: 'mar', nombre: 'Mar', clase: 'sitio', entrada: { x: 0, y: 0, z: 0, yaw: 0 } };
export async function construir(S) {
  const sol = [-0.83, 0.155, -0.54]; S.sol({ dir: sol, color: '#ffc79a', fuerza: 3, grupo: 'sol' }); S.ambiente({ cielo: '#8f8fd8', suelo: '#3a4a86', fuerza: 0.8 });
  const cielo = await crearCielo(S, { semilla: 'thalassa', soles: [{ dir: sol, color: '#ffc79a', grados: 0.54, fuerza: 3, agranda: 2 }], nubes: { cantidad: 0.75, velos: 0.8 }, agua: { y: -0.8, claro: '#2f7fa8', hondo: '#0a2148' } }), mar = await crearMar(S, cielo, { centro: [0, 0] }); S.propio(cielo.objeto, { cubre: true }); S.propio(mar.objeto); globalThis.mar = mar;
  const a = crearCetaceo(S, { largo: 18, agua: mar, semilla: 'a' }), b = crearCetaceo(S, { largo: 16, agua: mar, luz: 'magenta', semilla: 'b' }), c = crearCetaceo(S, { largo: 20, agua: mar, luz: 'azul', semilla: 'c' }); for (const q of [a, b, c]) S.propio(q.objeto); globalThis.cet = [a, b, c]; S.pieza(disco(0.1, 6), 'espuma', {});
  return { actualizar(dt, t) { a.nadar((u) => V(-14 + u, 4, -16), 14 + Math.sin(t * 0.1), t); b.asomar(V(4, -0.8, -9), V(0, 0, 0), { saca: 3.4, t }); c.nadar((u) => V(18 - u * 0.94, -1.6 - 1.4 * Math.cos(u * 0.16), -14 - u * 0.3), 16 + t * 0.5, t); for (const q of [a, b, c]) q.actualizar(dt, t); }, puntos: {}, piezas: {} };
}

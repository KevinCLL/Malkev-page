// Los vecinos de la Corona, solos y en fila, para verlos de cerca y andando.
import * as THREE from 'three'; import { crearArbol } from '../../arboles.js'; import { disco, mover, caja, aro } from '../../comun/formas.js';
export const ficha = { id: 'corona', nombre: 'Prueba', clase: 'ciudad', mundo: 'verdalia', gravedad: 0.37, entorno: 'nada', entrada: { x: 0, y: 0, z: 6, yaw: 0 } };
export async function construir(S) {
  S.sol({ dir: [-0.62, 0.62, 0.48], color: '#ffe2b0', fuerza: 2.6, grosor: 1.2, grupo: 'sol' }); S.ambiente({ cielo: '#6a5a9c', suelo: '#8a5f86', fuerza: 0.55, grupo: 'sol' }); S.pieza(disco(26, 60), { tipo: 'piedra', color: '#8f86a4' }, {}); S.exposicion(0.8, 1.4); S.zona('calle', { nombre: 'Prueba', caja: [[-26, -1, -26], [26, 16, 26]], exterior: true });
  for (const [x, z] of [[-9, -2], [0, -4.5], [9, -2]]) S.luz({ x, y: 4.2, z: z + 4, color: '#ffd7a0', fuerza: 3, alcance: 12 });
  const L = [['Olma', 7.5, 'sombrilla', 'magenta', ['gafas']], ['Fresno', 6.2, 'bola', 'rosa', ['bufanda']], ['Sauco', 7.0, 'lloron', 'violeta', []], ['Ciprés', 9.0, 'columna', 'verde', ['cinta']], ['Encina', 5.2, 'candelabro', 'ambar', ['regadera']], ['Tejo', 8.0, 'pisos', 'azul', ['farolillos', 'nido']], ['Brote', 1.7, 'bola', 'verde', []]];
  const A = L.map(([nombre, alto, forma, copa, lleva], i) => { const a = crearArbol(S, { nombre, alto, forma, copa, lleva }); a.en({ x: -15 + i * 5.2, y: 0, z: -4 - 3 * (i % 2), ry: 0.1 * (3 - i) }); a.objetos.forEach((o) => S.propio(o, { zona: 'calle' })); return a; });
  return { actualizar(dt) { for (const a of A) a.actualizar(dt); }, puntos: {}, piezas: { A } };
}

// Prueba de S.movil(…, { hornea: true }) y de reflejo: 'otra-zona'. Una garita que gira y se aleja con su luz dentro.
import * as THREE from 'three';
export const ficha = { id: 'prueba-hornea', nombre: 'Garita', clase: 'sitio', mundo: null, gravedad: 1, entorno: 'nada', entrada: { x: 0, y: 0, z: 4, yaw: 0 } };
export async function construir(S) {
  const B = (x, y, z) => new THREE.BoxGeometry(x, y, z), T = (x, y, z) => ({ x, y, z });
  S.zona('sala', { nombre: 'Sala', caja: [[-6, 0, -6], [6, 4, 6]], eco: 0.3 }); S.zona('umbral', { nombre: 'Sala', caja: [[-1, 0, 2], [1, 3, 3]], reflejo: 'sala' });
  S.pieza(B(12, 0.1, 12), 'madera', { en: T(0, -0.05, 0) }); S.pieza(B(12, 0.1, 12), 'casco', { en: T(0, 4, 0) }); for (const [x, z, w, d] of [[-6, 0, 0.1, 12], [6, 0, 0.1, 12], [0, -6, 12, 0.1], [0, 6, 12, 0.1]]) S.pieza(B(w, 4, d), 'casco', { en: T(x, 2, z) });
  S.luz({ x: 3, y: 3.4, z: 3, color: '#ffd9a0', fuerza: 6, alcance: 12 }); S.luz({ x: 0, y: 1.9, z: -1, color: '#7fd6ff', fuerza: 1.2, alcance: 5 });
  const g = S.movil([[B(2.4, 0.1, 2.4), 'espuma', T(0, 0.05, 0)], [B(2.4, 0.1, 2.4), 'espuma', T(0, 2.3, 0)], [B(0.1, 2.2, 2.4), 'espuma', T(-1.2, 1.2, 0)], [B(0.1, 2.2, 2.4), 'espuma', T(1.2, 1.2, 0)], [B(2.4, 2.2, 0.1), 'madera', T(0, 1.2, -1.2)]], null, { en: { x: 0, y: 0, z: -1, ry: 0 }, choca: true, hornea: true, zona: 'sala' });
  return { piezas: { g } };
}

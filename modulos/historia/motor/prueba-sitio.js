// prueba-sitio.js · Un cuarto con de todo un poco, para probar el motor.
import * as THREE from 'three';
import { crearCielo } from './cielo.js';
export const ficha = { id: 'prueba', nombre: 'Cuarto de pruebas', clase: 'sitio', mundo: null, gravedad: 1, entorno: 'espacio', entrada: { x: 0, y: 0, z: 2.5, yaw: 0 } };
export async function construir(S) {
  const caja = (a, b, c) => new THREE.BoxGeometry(a, b, c), Z = 'sala';
  S.zona('sala', { nombre: 'La sala', caja: [[-5, 0, -8], [5, 3.4, 4]], eco: 0.3 });
  S.pieza(caja(10, 0.2, 12), 'madera', { en: { y: -0.1, z: -2 } }); S.pieza(caja(10, 0.2, 12), 'casco', { en: { y: 3.5, z: -2 } });
  S.pieza(caja(0.2, 3.4, 12), 'mamparo', { en: { x: -5.1, y: 1.7, z: -2 } }); S.pieza(caja(0.2, 3.4, 4), 'mamparo', { en: { x: 5.1, y: 1.7, z: 2 } }); S.pieza(caja(0.2, 3.4, 4), 'mamparo', { en: { x: 5.1, y: 1.7, z: -6 } }); S.pieza(caja(0.2, 0.9, 4), 'mamparo', { en: { x: 5.1, y: 0.45, z: -2 } }); S.pieza(caja(0.2, 0.7, 4), 'mamparo', { en: { x: 5.1, y: 3.05, z: -2 } }); S.cristal(caja(0.04, 1.8, 4), { en: { x: 5.1, y: 1.8, z: -2 } });
  S.pieza(caja(10, 3.4, 0.2), 'piedra-farera', { en: { y: 1.7, z: -8.1 } }); S.pieza(caja(4.4, 3.4, 0.2), 'piedra-farera', { en: { x: -2.8, y: 1.7, z: 4.1 } }); S.pieza(caja(4.4, 3.4, 0.2), 'piedra-farera', { en: { x: 2.8, y: 1.7, z: 4.1 } }); S.pieza(caja(1.2, 1.3, 0.2), 'piedra-farera', { en: { y: 2.75, z: 4.1 } });
  S.puerta({ id: 'puerta', en: { z: 4.1 }, ancho: 1.2, alto: 2.1, cerrada: 'Está cerrada: al otro lado hay una prueba.' });
  for (let i = 0; i < 8; i++) S.pieza(caja(1.6, 0.18, 0.3), 'piedra-farera', { en: { x: -4, y: 0.09 + i * 0.18, z: 1.5 - i * 0.3 } }); S.pieza(caja(1.6, 0.18, 2.4), 'piedra-farera', { en: { x: -4, y: 1.35 + 0.09, z: -2.1 } });
  const mats = ['madera', 'latón', 'cobre', 'acero', 'tela', 'espuma', 'hielo', 'papel', 'roca', 'metal-farero', 'cuero', 'arena']; mats.forEach((m, i) => S.pieza(new THREE.SphereGeometry(0.28, 40, 28), m, { en: { x: -2.6 + (i % 6) * 0.9, y: 1.3 - Math.floor(i / 6) * 0.75, z: -5.6 + Math.floor(i / 6) * 0.9 }, fino: 0.1 })); S.pieza(caja(5.6, 0.08, 0.7), 'madera-oscura', { en: { x: -0.35, y: 0.98, z: -5.6 } }); S.pieza(caja(5.6, 0.08, 0.7), 'madera-oscura', { en: { x: -0.35, y: 0.23, z: -4.7 } });
  S.pieza(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 16), 'latón', { en: { x: 3.4, y: 0.75, z: -6.5 } }); S.pieza(new THREE.SphereGeometry(0.16, 24, 16), { tipo: 'vidrio', color: '#ffd9a0', brillo: 3, grupo: 'lampara' }, { en: { x: 3.4, y: 1.65, z: -6.5 }, sombra: false });
  S.luz({ x: 3.4, y: 1.65, z: -6.5, color: '#ffc27a', fuerza: 5, alcance: 11, grupo: 'lampara', radio: 0.16 }); S.luz({ x: 0, y: 2.9, z: 0.5, color: '#cfc4ff', fuerza: 7, alcance: 14, radio: 0.2 }); S.ambiente({ cielo: '#8f7bff', suelo: '#2a2140', fuerza: 0.35 });
  S.rotulo({ texto: 'CUARTO DE PRUEBAS', ancho: 2, alto: 0.4, en: { x: 0, y: 2.6, z: -7.98 }, marco: 1 });
  let k = 1; S.usar({ id: 'lampara', en: { x: 3.4, y: 1.4, z: -6.5 }, texto: 'Encender o apagar', hacer() { k = 1 - k; S.luces.poner('lampara', k, 0.4); } });
  S.objeto({ id: 'taza', partes: [[new THREE.CylinderGeometry(0.05, 0.045, 0.1, 28), { tipo: 'liso', color: '#e0a8ff', rugosidad: 0.25 }], [new THREE.TorusGeometry(0.032, 0.008, 10, 24), { tipo: 'liso', color: '#e0a8ff', rugosidad: 0.25 }, { x: 0.06 }]], en: { x: 2.2, y: 1.07, z: -5.6 }, titulo: 'Una taza', nota: 'Sigue templada. No es de nadie de a bordo.', llevar: true });
  S.nota({ id: 'nota', en: { x: -1.5, y: 1.5, z: -7.95 }, titulo: 'Para quien entre', texto: 'Aquí se prueban las cosas antes de romperlas en otro sitio.', firma: 'T.', papel: { en: { x: -1.5, y: 1.5, z: -7.96 } } });
  S.asiento({ id: 'banco', en: { x: 3, y: 0, z: 1 }, mira: { x: 0, y: 1.2, z: -6 } }); S.pieza(caja(1.2, 0.42, 0.5), 'madera-clara', { en: { x: 3, y: 0.21, z: 1 } });
  const plato = S.movil(new THREE.CylinderGeometry(1, 1, 0.16, 40), 'metal-farero', { en: { x: 0.6, y: 0.08, z: -2 }, choca: true });
  S.propio(crearCielo({ arriba: '#07041a', horizonte: '#1c1040', nebulosa: { fuerza: 0.5 }, planetas: [{ dir: [1, 0.12, -0.25], radio: 9, a: '#5b3fa0', b: '#e0a8ff', anillo: 2.2, eje: [0.3, 1, 0.2] }], luzPlanetas: [0.3, 0.6, -0.7] }, S.uniformes).grupo, { cubre: true });
  return { actualizar(dt, t) { plato.rotation.y += dt * 0.5; }, puntos: {}, piezas: { plato } };
}

// sitio-materias.js · Todas las superficies, una al lado de otra, para mirarlas de cerca: banco.html?sitio=./pruebas/sitio-materias.js
import * as THREE from 'three';
import { TIPOS } from '../motor/detalle.js';
import { cajaRedonda } from '../motor/formas.js';
const COLOR = { liso: '#8d80b8', piedra: '#cfc6dc', chapa: '#6d6390', madera: '#8a5f43', tela: '#7a5fb0', espuma: '#d9e6ea', hielo: '#bcd8ee', papel: '#d8cdb4', arena: '#b49cc2', vidrio: '#2a2140', planta: '#4d6b52', 'latón': '#b08a4a', tierra: '#5b4a5e', roca: '#6f667f', nieve: '#d6dcec', lamina: '#d8cdb4', cuero: '#7a3f38' };
const RUG = { vidrio: 0.12, 'latón': 0.32, hielo: 0.2, chapa: 0.45, madera: 0.55, cuero: 0.55, liso: 0.5 };
export const ficha = { id: 'materias', nombre: 'Muestrario', tipo: 'interior', entrada: { x: 0, y: 0, z: 2.4, yaw: 0 }, gravedad: 9.8, musica: null };
export function construir(S) {
  S.pieza(new THREE.PlaneGeometry(20, 9).rotateX(-Math.PI / 2), { tipo: 'liso', color: '#3a3350', rugosidad: 0.8 }, { en: { x: 0, y: 0, z: 0 } }); S.pieza(new THREE.PlaneGeometry(20, 4), { tipo: 'liso', color: '#4a4166', rugosidad: 0.8 }, { en: { x: 0, y: 2, z: -2.4 } });
  TIPOS.filter(t => t !== 'lamina').forEach((t, i) => { const x = (i - 7.5) * 0.95, z = -1.4, m = { tipo: t, color: COLOR[t], rugosidad: RUG[t] ?? 0.85, metal: t === 'latón' ? 0.95 : t === 'chapa' ? 0.2 : 0 }; S.pieza(cajaRedonda(0.8, 0.8, 0.5, 0.03), m, { en: { x, y: 0.4, z }, fino: 0.2 }); S.pieza(new THREE.SphereGeometry(0.22, 40, 28), m, { en: { x, y: 1.02, z } }); S.pieza(new THREE.PlaneGeometry(0.9, 1.6).rotateX(-Math.PI / 2), m, { en: { x, y: 0.01, z: 0 }, fino: 0.2 }); });
  S.ambiente('#b9b4d0', '#5a5470', 0.4); for (let i = 0; i < 4; i++) S.luz({ x: (i - 1.5) * 3.8 - 1.2, y: 2.3, z: 0.4, color: '#fff4e6', fuerza: 2.6, alcance: 12, radio: 0.1 });
}

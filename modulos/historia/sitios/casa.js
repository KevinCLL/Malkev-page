// casa.js · El último sitio. (Destripa el final: ver GUION-FINAL.md.)
import * as THREE from 'three';
import { V, LLEGADA, LLEGADA_Y, CASA, DENTRO, PORCHE, PUERTA, COLINA, VENTANA_C, TRASERA, GATERA } from './casa/medidas.js';
import { ponColina, SOL, VENTANA } from './casa/colina.js';
import { ponFachada } from './casa/fachada.js';

export const ficha = { id: 'casa', nombre: 'La hoja 991', clase: 'sitio', mundo: null, gravedad: 1, entorno: 'propio', entrada: { x: LLEGADA.x + 2.6, y: LLEGADA_Y, z: LLEGADA.z - 2.2, yaw: 0.06, pitch: 0.12 }, polvo: 0.6, celda: 30, ventana: VENTANA, papel: 2048 };

export async function construir(S) {
  S.zona('fuera', { nombre: '', caja: [[-46, -14, -40], [52, 40, 58]], eco: 0.05, exterior: true, centro: [0, 2, 9] });
  S.progreso(0.1, 'Buscando el sitio'); const colina = await ponColina(S); await S.respiro(); S.progreso(0.4, 'Levantando el tejado'); const fachada = await ponFachada(S); await S.respiro();
  const lib = S.libelula({ en: { x: LLEGADA.x, y: LLEGADA_Y, z: LLEGADA.z, ry: 0.5 }, zona: 'fuera', salida: {} });
  // ——— luz ———  la de la noche es la de una galaxia entera
  S.ambiente({ cielo: '#5648a6', suelo: '#221a3e', fuerza: 0.3, minimo: 0.03 }); S.sol({ dir: [0.12, 0.8, -0.35], color: '#b3a6ff', fuerza: 0.4, grosor: 28 });
  S.ambiente({ cielo: '#c9a6b4', suelo: '#7c6a58', fuerza: 0.42, grupo: 'tarde' }); S.sol({ dir: SOL, color: '#ffca85', fuerza: 3.1, grosor: 1.6, grupo: 'tarde' }); S.luz({ x: 0, y: 5.6, z: -40, color: '#ff9a50', fuerza: 0.01, alcance: 1, grupo: 'horno' }); S.luz({ x: 3.7, y: 3.2, z: -5.6, color: '#ffc98a', fuerza: 15, alcance: 20, radio: 0.4 });
  S.luces.poner('farol', 0, 0); S.luces.poner('tarde', 0, 0); S.exposicion(0.62, 2.2);
  return { puntos: { libelula: lib.suelo }, piezas: { colina, ...fachada, noche(k) { S.luces.poner('tarde', 1 - k, 0); colina.hierba.tarde?.(1 - k, SOL); } } };
}

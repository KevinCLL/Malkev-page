// casa.js · El último sitio. (Destripa el final: ver GUION-FINAL.md.)
import * as THREE from 'three';
import { V, LLEGADA, LLEGADA_Y, CASA, DENTRO, PORCHE, PUERTA, COLINA, VENTANA_C, TRASERA, GATERA } from './casa/medidas.js';
import { ponColina, SOL, VENTANA } from './casa/colina.js';
import { ponFachada } from './casa/fachada.js';
import { ponCocina, ATRIL, MESA, SITIOS, HORNO, TETERA, ALACENA, CAMPANA, ARCON, ZAPAS } from './casa/cocina.js';
import { ponPasillo } from './casa/pasillo.js';
import { ponAtlas } from './casa/atlas.js';
import { ponCosas, ponGatera, crearHora, ponResplandor } from './casa/detalles.js';

export const ficha = { id: 'casa', nombre: 'La hoja 991', clase: 'sitio', mundo: null, gravedad: 1, entorno: 'propio', entrada: { x: LLEGADA.x + 2.6, y: LLEGADA_Y, z: LLEGADA.z - 2.2, yaw: 0.06, pitch: 0.12 }, polvo: 0.6, celda: 30, ventana: VENTANA, papel: [2048, 2560] };

const suya = SITIOS.find(s => s.id === 'capitan');
/** Lo que se nombra en la historia, por su nombre. */
const PUNTOS = { puerta: { x: 0.7, y: 0, z: 1.9 }, umbral: { x: 0.9, y: 0, z: -1.2 }, banco: { x: -3.9, y: 0, z: 0.72 }, mesa: { x: MESA.x, y: MESA.y, z: MESA.z }, silla: { x: suya.x, y: 0, z: suya.z }, atril: { x: ATRIL.x, y: 1.1, z: ATRIL.z }, cuerda: { x: CAMPANA.x, y: 1.32, z: CAMPANA.z + 0.5 }, horno: { x: HORNO.x + 0.1, y: HORNO.y, z: HORNO.z }, tetera: { x: TETERA.x, y: TETERA.y + 0.12, z: TETERA.z }, alacena: { x: ALACENA.x - 0.1, y: 1.2, z: (ALACENA.z0 + ALACENA.z1) / 2 }, arcon: { x: ARCON.x, y: ARCON.y, z: ARCON.z }, zapatillas: { x: ZAPAS.x, y: 0, z: ZAPAS.z }, porche: { x: PORCHE.farol.x, y: 0, z: 3 } };

export async function construir(S) {
  S.zona('fuera', { nombre: '', caja: [[-46, -14, -40], [52, 40, 58]], eco: 0.05, exterior: true, centro: [0, 2, 9], con: ['fachada'] });
  S.progreso(0.1, 'Buscando el sitio'); const colina = await ponColina(S); await S.respiro(); S.progreso(0.35, 'Levantando el tejado'); const fachada = await ponFachada(S); await S.respiro(); S.progreso(0.6, 'Poniendo la mesa'); const cocina = await ponCocina(S); const atlas = ponAtlas(S, ATRIL); await S.respiro(); const cosas = ponCosas(S, cocina.balda); ponGatera(S); const pasillo = await ponPasillo(S); await S.respiro();
  // ——— por dónde se ve ———
  const p = PUERTA, W = VENTANA_C, c = S.camara?.position, resplandor = ponResplandor(S, fachada.puerta), dentro = () => c.z < -0.2 && c.z > CASA.z0 && c.x > CASA.x0 && c.x < CASA.x1; S.hueco({ entre: ['fuera', 'cocina'], en: { x: 0, y: p.alto / 2, z: -0.2 }, ancho: p.w, alto: p.alto, abierto: resplandor.abierto }); S.hueco({ entre: ['cocina', 'fuera'], en: { x: W.x, y: (W.y0 + W.y1) / 2, z: CASA.z0 + 0.2 }, ancho: W.w, alto: W.y1 - W.y0, abierto: () => !dentro() || c.y > 3.9 }); cocina.zona.con = () => c.z > -4.6 && Math.abs(c.x) < 4 ? ['fachada'] : null;
  // la hierba de los pies solo hace falta si se ve
  S.cada(() => { const cerca = colina.hierba.children[0]; if (cerca) cerca.visible = !(dentro() && Math.hypot(c.x, c.z) > 6.6); }); { const t = TRASERA, g = GATERA; S.hueco({ entre: ['cocina', 'pasillo'], en: { x: t.x, y: t.alto / 2, z: CASA.z0 + 0.4 }, ancho: t.w, alto: t.alto }); S.hueco({ entre: ['cocina', 'pasillo'], en: { x: g.x, y: g.alto / 2, z: CASA.z0 + 0.4 }, ancho: g.w, alto: g.alto }); }
  const lib = S.libelula({ en: { x: LLEGADA.x, y: LLEGADA_Y - 0.03, z: LLEGADA.z, ry: 0.5 }, zona: 'fuera', salida: {} });
  // ——— luz ———  la de la noche es la de una galaxia entera
  S.ambiente({ cielo: '#5648a6', suelo: '#221a3e', fuerza: 0.3, minimo: 0.03 }); S.sol({ dir: [0.12, 0.8, -0.35], color: '#b3a6ff', fuerza: 0.4, grosor: 28 });
  S.ambiente({ cielo: '#c9a6b4', suelo: '#7c6a58', fuerza: 0.42, grupo: 'tarde' }); S.sol({ dir: SOL, color: '#ffc069', fuerza: 6, grosor: 1.6, grupo: 'tarde' });
  S.luces.poner('farol', 0, 0); S.luces.poner('tarde', 0, 0); S.exposicion(0.62, 2.2);
  const hora = crearHora(S, { colina, sol: SOL });
  return { puntos: { libelula: lib.suelo, ...PUNTOS }, piezas: { colina, ...fachada, ...cocina, ...cosas, atlas, pasillo, hora, noche: hora.pon, resplandor } };
}

// El campamento de la Caravana, en Duna Violeta. Doce casas que se pliegan a la espalda, una hoguera, quince faroles y un mar de dunas que no se acaba: por donde quiera que se salga, se vuelve al mismo sitio.
//   plano · dónde está cada cosa      dunas, manta, arena · el suelo      cuentas · lo que se calcula en otro hilo durante el viaje (dunas, relieve, rizos)      ocaso · la hora, las lunas y la bruma
import * as THREE from 'three';
import { aparte } from '../historia/motor/aparte.js';
import { crearCielo } from './cielo.js';
import { adelantaTexturas, traeTexturas } from './comun/texturas.js';
import { VIOLANTE, CRITICO, VENTANA, MITAD } from './caravana/plano.js';
import { alturaDe } from './caravana/dunas.js';
import { texturas, crearManta, suelo } from './caravana/manta.js';
import { crearArena, texturaArena, faltanRizos } from './caravana/arena.js';
import { crearOcaso } from './caravana/ocaso.js';
import { luzDeFuera } from './caravana/noche.js';
import { nuevasLonas } from './caravana/lonas.js';
import { sueloHorno, crearSombras } from './caravana/sombras.js';
import { casas } from './caravana/casas.js';
import { interiores, zonas } from './caravana/interiores.js';
import { lenaYpiedras, crearHoguera } from './caravana/hoguera.js';
import { plaza, huellasViejas } from './caravana/plaza.js';
import { gente } from './caravana/gente.js';
import { faroles } from './caravana/faroles.js';
import { crearTeatro } from './caravana/teatro.js';
import { crearCometa } from './caravana/cometa.js';
import { crearArenilla } from './caravana/arenilla.js';
import { borde, vida } from './caravana/vida.js';
import { usos } from './caravana/usos.js';

export const ficha = {
  id: 'caravana', nombre: 'El campamento de la Caravana', clase: 'ciudad', mundo: 'duna-violeta', gravedad: 0.86, entorno: 'propio', polvo: 0.5, ladoPolvo: 26, celda: 24, finura: 0.55, papel: 2048, ventana: VENTANA, fondo: -60, sondas: 1600,
  entrada: { x: 1.5, y: 0, z: 27, yaw: 0.02, pitch: 0.03 },
};
const cuentas = aparte(new URL('./caravana/cuentas.js', import.meta.url), () => import('./caravana/cuentas.js')), rizos = (calidad) => ['rizos', calidad === 'bajo' ? 256 : 512];
/** Lo que es solo números, en otro hilo mientras dura el viaje. */
export function adelanta({ calidad }) { cuentas.pide('campo').pide('hojas'); if (faltanRizos()) cuentas.pide(...rizos(calidad)); adelantaTexturas(); }

export async function construir(S) {
  const vivo = !S.horno, bajo = S.calidad === 'bajo', pausa = S.respiro, K = { cada: [], puntos: {}, piezas: {}, vivo, bajo };
  // — la hora: el último cuarto de hora de Violante —
  S.sol({ dir: VIOLANTE, color: '#ffc3a2', fuerza: 3.4, grosor: 0.35, grupo: 'sol' }); S.ambiente({ cielo: '#8f6cc4', suelo: '#7a4a86', fuerza: 0.60, grupo: 'sol' });
  S.ambiente({ cielo: '#4a4690', suelo: '#241a3c', fuerza: 0.16, grupo: 'luna' }); S.sol({ dir: CRITICO, color: '#c4c0ff', fuerza: 0.62, grosor: 0.6, grupo: 'luna' }); S.exposicion(0.62, 1.9);
  cuentas.respiro = pausa; if (vivo) adelanta(S); S.progreso(0.05, 'Amontonando arena'); await traeTexturas({ respiro: pausa }); const { H, trozos, lejos, suelo: pisable } = await cuentas.da('campo'), alto = K.alto = alturaDe(H); trozos.lejos = lejos;
  S.progreso(0.2, 'Peinando las dunas'); S.choque(suelo(pisable), { suelo: 8 }); await pausa();
  S.luz({ x: 0, y: 0.95, z: 0, color: '#ff9446', fuerza: 24, alcance: 42, radio: 0.35, grupo: 'fuego' });
  const L = K.L = nuevasLonas(S); K.S = S; const suelos = sueloHorno(S, alto); await pausa(); S.progreso(0.25, 'Desplegando las casas'); casas(K); zonas(K, MITAD); await pausa(); interiores(K); await pausa(); lenaYpiedras(K); plaza(K); K.libelula = S.libelula({ en: { x: 5.5, y: 0.06, z: 32, ry: 0.5 }, zona: 'campo' }); await pausa();
  if (!vivo) return { puntos: K.puntos };

  S.progreso(0.3, 'Bajando el sol'); const T = texturas(await cuentas.da('hojas')), rizo = texturaArena(faltanRizos() ? await cuentas.da(...rizos(S.calidad)) : null); cuentas.respiro = null;
  const cielo = await crearCielo(S, { semilla: 'duna violeta', dia: { cenit: '#2a1742', medio: '#7a4f9c', horSol: '#ffc2a0', horFuera: '#a37bb8', bajo: '#6a4684' }, nocheC: { cenit: '#070418', medio: '#160d3a', horSol: '#3a2358', horFuera: '#2a1b50', bajo: '#120a2a' }, forma: [2.3, 8.5], soles: [{ dir: VIOLANTE, color: '#cdb4ff', grados: 0.11, fuerza: 3, agranda: 4 }], nubes: { cantidad: 0.0, velos: 0.55 }, nebulosa: { fuerza: 0.55 }, estrellas: { cuantas: bajo ? 2200 : 4200 }, ventana: VENTANA, planetas: [{ dir: CRITICO, grados: 5.2, colores: ['#cfc6e6', '#f2ecff', '#8f82b8'], velo: 0.5, veloNoche: 1, fuerza: 1.25, fase: 2.55 }] }); S.propio(cielo.objeto, { cubre: true });
  const manta = crearManta(trozos, bajo ? [24, 60, 120, 240] : [36, 85, 170, 330]), arena = crearArena(S, cielo, { A: T.A, B: T.B, rizo, sol: VIOLANTE, luna: CRITICO, manta }); S.propio(arena.malla); S.alAcabar(() => arena.suelta()); K.arena = arena; K.alto = (x, z) => alto(x, z) + arena.bulto(x, z); K.cielo = cielo; arena.sigue(ficha.entrada.x, ficha.entrada.z, true);
  const ocaso = K.ocaso = crearOcaso(S, { cielo, arena });
  K.piezas.arena = arena; K.piezas.cielo = cielo; K.piezas.ocaso = ocaso; crearSombras(S, { arena, suelos }); { const { uCuerA, uCuerB, uCuerCaja, uFuegoP } = arena.uniformes; K.lonas = L.junta({ uCuerA, uCuerB, uCuerCaja, uFuegoP }); K.lonas.uFlor.value.set(K.flor.x, K.flor.z, K.flor.r, 0); }
  luzDeFuera(S, arena, alto);
  const fuego = K.fuego = crearHoguera(S, K); huellasViejas(K); K.piezas.hoguera = fuego; K.piezas.casas = K.casas; K.piezas.alto = K.alto; K.piezas.teatro = K.teatro; borde(S, K);
  S.progreso(0.45, 'Llamando a la gente'); await gente(S, K); K.piezas.gente = K.gente; S.progreso(0.6, 'Encendiendo faroles'); K.piezas.faroles = K.faroles = await faroles(S, K); K.teatro.cuerpos = arena.uniformes; const teatro = crearTeatro(S, K.teatro); K.cada.push((dt) => teatro.pasa(dt)); await pausa(); const alta = K.alta = crearCometa(S, K); const arenilla = K.arenilla = crearArenilla(S, { arena, alto }); K.cada.push((dt) => { alta.actualizar(dt); arenilla.actualizar(dt); }); await pausa(); vida(S, K); usos(S, K);
  return { puntos: K.puntos, piezas: K.piezas, actualizar(dt, t) { cielo.actualizar(dt); ocaso.actualizar(dt); fuego.actualizar(dt); const c = S.capitan.pos; arena.sigue(c.x, c.z); for (const f of K.cada) f(dt, t); } };
}

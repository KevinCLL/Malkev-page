// Primera Voz, la ciudad flotante del Coro de Thalassa: cúpulas de espuma cocida sobre el mar, hechas para verse desde el agua.
// Aquí se junta todo; cada parte está en coro/. El plano, en coro/plano.js.
import * as THREE from 'three';
import { crearCielo } from './cielo.js';
import { crearMar } from './mar.js';
import { nuevasTelas } from './telas.js';
import { crearBrillos, crearCausticas } from './efectos.js';
import { adelantaTexturas, traeTexturas } from './comun/texturas.js';
import { V, TAU, suave, torno } from './comun/formas.js';
import { M } from './coro/materiales.js';
import { MAR, G, PLAZA, SALA, CONCHAS, TALLER, MIRADOR, DESPENSA, TERRAZA, SUELTAS, SUELTA, EMBARCADERO } from './coro/plano.js';
import { balsa, pasarela, levantar, polar, LUZ, PIELES } from './coro/obra.js';
import { calle, embarcadero, terraza } from './coro/calle.js';
import { sala } from './coro/sala.js';
import { conchas, SILENCIOS } from './coro/conchas.js';
import { taller } from './coro/taller.js';
import { mirador } from './coro/mirador.js';
import { despensa } from './coro/despensa.js';
import { sueltas as cupulasSueltas } from './coro/sueltas.js';
import { vida, lejos } from './coro/vida.js';

export const ficha = { id: 'coro', nombre: 'Primera Voz', clase: 'ciudad', mundo: 'thalassa', gravedad: 0.94, entorno: 'propio', entrada: { x: 0, y: 0.35, z: 3, yaw: 0 }, finura: 0.8, celda: 22, fondo: -12 };
const SOL = [-0.83, 0.155, -0.54];

/** La sala tiene dos puertas y es grande: su zona, a mano. */
function zonaSala(S) { for (const [i, z] of [[0, SALA.z + SALA.R + 4.6], [1, SALA.z - SALA.R - 3.6]]) S.zona(`umbral-sala${i || ''}`, { nombre: 'Primera Voz', caja: [[-6, -3, z - 4.4], [6, 6, z + 4.4]], dentro: (p) => Math.hypot(p.x - SALA.x, p.z - SALA.z) > SALA.R + 0.6, exterior: true, eco: 0.25, reflejo: 'calle', se_ve: () => ['calle', 'sala', 'cantores', ...PIELES] }); }

const NUBES = { semilla: 'thalassa', cantidad: 0.75 };
/** Lo que es solo números, en otro hilo mientras dura el viaje. */
export const adelanta = () => adelantaTexturas({ agua: true, nubes: NUBES });
export const construir = (S) => ciudad(S);
/** La ciudad entera, o solo unas partes (`solo: ['conchas', …]`) para probarlas con su luz en unos segundos. */
export async function ciudad(S, solo = null) {
  const si = (p) => !solo || solo.includes(p);
  // --- hora lila: el sol se está poniendo al noroeste y las lámparas ya están encendidas
  S.sol({ dir: SOL, color: '#ffbf8f', fuerza: 3.1, grosor: 3, grupo: 'sol' }); S.ambiente({ cielo: '#9a97dc', suelo: '#40508f', fuerza: 0.62, grupo: 'sol' });
  S.progreso(0.02, 'Poniendo el mar'); if (!S.horno) adelanta(); await traeTexturas({ agua: true, respiro: S.respiro }); const cielo = await crearCielo(S, { semilla: NUBES.semilla, soles: [{ dir: SOL, color: '#ffc79a', grados: 0.54, fuerza: 3, agranda: 2 }], nubes: { cantidad: NUBES.cantidad, velos: 0.8 }, nebulosa: { fuerza: 0.5 }, estrellas: { cuantas: 3000 }, ventana: [0.42, 0.36, -0.83], planetas: [{ dir: [0.55, 0.40, -0.72], grados: 1.4, colores: ['#9a86b8', '#cdbbe6', '#6d5f8c'], velo: 0.8, fuerza: 1.4 }], agua: { y: MAR, claro: '#2f7fa8', hondo: '#0a2148' } }); S.propio(cielo.objeto, { cubre: true });
  const anexo = { x: CONCHAS.x + Math.cos(CONCHAS.az) * SILENCIOS.d, z: CONCHAS.z + Math.sin(CONCHAS.az) * SILENCIOS.d, R: SILENCIOS.R, alto: SILENCIOS.alto }, fijas = [SALA, CONCHAS, TALLER, MIRADOR, DESPENSA, anexo], cupMar = fijas.map((c) => ({ x: c.x, y: 0, z: c.z, r: c.R + 0.5, h: c.alto + 0.4 })), bordes = [...cupMar.map((c, i) => ({ x: c.x, z: c.z, r: c.r + 0.4, hueco: i === 0 ? SALA.pozo : i === 2 ? 1.3 : 0 })), { x: PLAZA.x, z: PLAZA.z, r: PLAZA.R, hueco: PLAZA.r }, { x: EMBARCADERO.x, z: EMBARCADERO.z, r: EMBARCADERO.R }, { x: TERRAZA.x, z: TERRAZA.z, r: TERRAZA.R }, { x: 0, z: 1, x2: 0, z2: -14, r: 1.6 }, { x: 0, z: -42, x2: 0, z2: -49, r: 2.4 }, { x: 0, z: -83.2, x2: 0, z2: -85.8, r: 1.5 }];
  const sueltas = Object.entries(SUELTAS).map(([id, c]) => ({ id, ...c })), nCup = cupMar.length, nBor = bordes.length; for (const c of sueltas) { cupMar.push({ x: c.lejos.x, z: c.lejos.z, r: SUELTA.R + 0.4, h: SUELTA.alto + 0.3 }); bordes.push({ x: c.lejos.x, z: c.lejos.z, r: SUELTA.R + 0.8 }); }
  const lamparas = [[0, 1.6, -1], [2.5, 1.6, -15], [-2.5, 1.6, -15], [-12, 1.8, -20], [12, 1.8, -20], [2.6, 3, -48], [-2.6, 3, -48], [-13, 3, -16], [11.8, 3, -17], [0, 5, -28]].map(([x, y, z]) => ({ x, y, z, color: '#ffd499', fuerza: 0.9 }));
  const mar = await crearMar(S, cielo, { y: MAR, centro: [0, -45], cupulas: cupMar, bordes, lamparas, sala: { x: SALA.x, z: SALA.z, r: SALA.R - 0.8, alto: SALA.alto, ojo: SALA.ojo, color: '#c79a78', fuerza: 0.55 }, seco: { x: DESPENSA.x, z: DESPENSA.z, r: DESPENSA.R - 0.1 } }); S.propio(mar.objeto); await S.respiro();
  const K = { brillos: [], conchas: {}, puntos: {}, piezas: { cabos: {} }, mar, cielo, sueltas, nCup, nBor, cada: [], telas: nuevasTelas({ semilla: 'coro', viento: [0.55, -0.35], lamparas: [[0, 5.1, -28], [2.4, 5.6, -22], [-2.4, 5.6, -22], [2.4, 5.6, -34], [-2.4, 5.6, -34], [1.3, 2.8, -14.2], [-1.3, 2.8, -14.2], [5.5, 5.9, -17], [-5.5, 5.9, -17]].map(([x, y, z]) => ({ x, y, z, color: '#ffd499', fuerza: 3.2, alcance: 12 })) }) };
  // --- suelos
  if (si('calle')) {
  const az = S.azar('calle'), hacia = (c) => Math.hypot(c.x - PLAZA.x, c.z - PLAZA.z); S.progreso(0.10, 'Tendiendo pasarelas'); balsa(S, EMBARCADERO, [{ az: -Math.PI / 2, ancho: 3 }], { n: 48 });
  balsa(S, PLAZA, [{ az: Math.PI / 2, ancho: 2.8 }, { az: -Math.PI / 2, ancho: 4.6 }, ...[CONCHAS, TALLER, MIRADOR, DESPENSA].map((c) => ({ az: c.az, ancho: 2.4 })), { az: 0, ancho: 2.2 }, { az: Math.PI, ancho: 2.2 }]); balsa(S, TERRAZA, [{ az: Math.PI / 2, ancho: 2.4 }, { az: -Math.PI / 2, ancho: 2.2 }], { n: 36 });
  pasarela(S, V(0, 0, 4.4), V(0, 0, -14.3), { ancho: 2.8, sube: 0.85, az, seg: 14 }); pasarela(S, V(0, 0, -41.7), V(0, 0, -48.6), { ancho: 4.6, az, luces: true, mete: 1 /* hasta el suelo de la sala, que acaba en −49,35 */ }); pasarela(S, V(0, 0, -82.55), V(0, 0, -85.9), { ancho: 2.2, az: S.azar('puerta norte'), baranda: false });
  for (const c of [CONCHAS, TALLER, MIRADOR, DESPENSA]) { const d = hacia(c); pasarela(S, polar(PLAZA, c.az, PLAZA.R - 0.35), polar(PLAZA, c.az, d - c.R + 0.3), { ancho: 2.4, az, baranda: d - c.R - PLAZA.R > 1.5, casa: true }); }
  await S.respiro(); embarcadero(S, K); await S.respiro(); S.progreso(0.16, 'Tendiendo las películas'); calle(S, K); await S.respiro(); terraza(S, K); await S.respiro();
  }
  // --- cúpulas
  if (si('sala')) { S.progreso(0.2, 'Inflando la sala de ensayo'); const cuSala = levantar(S, 'sala', SALA, { puertas: SALA.puertas, molde: { pompas: 150, grosor: 0.6, paso: 0.3, cabeza: 3.5 /* la de quien está en la grada de arriba */ }, cabos: 14, giro: 0.55, grosorCabo: 0.12, nCabo: 40, largo: 2.2, fino: 4, finoDentro: 1.8 }); await S.respiro(); sala(S, SALA, cuSala, K); await S.respiro(); }
  for (const [n, k, t, f] of [['conchas', 0.3, 'Colgando las conchas', conchas], ['taller', 0.34, 'Batiendo la espuma', taller], ['mirador', 0.37, 'Abriendo el mirador', mirador], ['despensa', 0.4, 'Bajando a la despensa', despensa]]) if (si(n)) { S.progreso(k, t); f(S, K); await S.respiro(); }
  if (si('sueltas')) { S.progreso(0.43, 'Llamando a las cúpulas sueltas'); cupulasSueltas(S, K); await S.respiro(); }
  // --- lo que no lleva luz del horno
  // la superficie del agua, solo para el horno (su zona no se dibuja nunca): sin ella, el cielo alumbraría de lleno lo que está siete metros por debajo
  S.pieza(torno([[62, -1.02], [0.01, -1.02]], 40), { tipo: 'liso', color: '#1c4a70', rugosidad: 0.6, dosCaras: true }, { en: { x: 0, z: -52 }, zona: 'tapa', choca: false, fino: 18 });
  if (si('vida')) { lejos(S, K); K.soplos = []; for (let i = 0; i < 10; i++) K.soplos.push(K.brillos.push({ tipo: 'vaho', x: 0, y: -50, z: 0, dir: [(i % 5 - 2) * 0.35, 3.4 + 0.5 * (i % 3), 0.2], tam: 1.8, color: '#e6d6f4', fuerza: 0.5, fase: (i % 5) / 5, k: 0 }) - 1); }
  S.propio(K.telas.malla(S)); const br = crearBrillos(S, K.brillos); S.propio(br.objeto); K.br = br;
  if (si('vida') && !S.horno) vida(S, K);
  if (si('sala')) zonaSala(S); S.zona('calle', { nombre: 'Primera Voz', caja: [[-120, -20, -200], [120, 60, 60]], exterior: true, se_ve: () => [...PIELES] });
  S.exposicion(0.7, 1.7);
  return {
    actualizar(dt, t) { cielo.actualizar(dt); mar.noche(cielo.hora); if (K.hazDia) { br.poner(K.hazDia[0], 1 - 0.55 * cielo.hora); br.poner(K.hazDia[1], 1 - cielo.hora); } for (const f of K.cada) f(dt, t); },
    puntos: K.puntos,
    piezas: { ...K.piezas, conchas: K.conchas, mar, organo: (K.organo || []).map((b) => ({ en: b.en, hz: b.hz, luz: (k) => br.poner(b.i, k) })), calla: (k = 1) => K.calla?.(k), noche: (k, seg = 14) => { cielo.noche(k, seg); S.luces.poner('sol', 1 - 0.88 * k, seg); } },
  };
}

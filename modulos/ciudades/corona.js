// La Corona de Vidrio, sobre Verdalia: un tramo del anillo donde vive la Concordia. Se camina sobre cristal con la luna jardín a los pies.
// Aquí se junta todo; cada parte está en corona/. El plano, en corona/plano.js.
import * as THREE from 'three';
import { crearCielo } from './cielo.js';
import { crearLunaCerca, crearGigante, crearAnilloLejos } from './planetas.js';
import { crearVidrio } from './vidrio.js';
import { ruidoComun, alSalir, adelantaTexturas, traeTexturas } from './comun/texturas.js';
import { V } from './comun/formas.js';
import { pliego } from './comun/pliego.js';
import { repartir } from './comun/reparto.js';
import { M } from './corona/materiales.js';
import { TUBO, SOL, SOL2, GIGANTE, VENTANA, BRIZNA, PORTON, ASAMBLEA, BOCAS, BOCA } from './corona/plano.js';
import { RAYAS, rayas, crearRayas } from './corona/rayas.js';
import { boveda, fachada, camino, vientre, muros, boca } from './corona/anillo.js';
import { calle } from './corona/calle.js';
import { vida } from './corona/vida.js';
import { usos } from './corona/usos.js';
import { crearTramos } from './corona/tramos.js';
import { juegos } from './corona/juegos.js';
import { vivero } from './corona/vivero.js';
import { mirador } from './corona/mirador.js';
import { asamblea } from './corona/asamblea.js';
import { muelle } from './corona/muelle.js';
import { crearPlantas } from './plantas.js';
import { crearBrillos } from './efectos.js';

export const ficha = { id: 'corona', nombre: 'La Corona de Vidrio', clase: 'ciudad', mundo: 'verdalia', gravedad: 0.37, entorno: 'propio', entrada: { x: 0, y: 0, z: 9.3, yaw: 0, pitch: 0.16 }, finura: 0.9, celda: 27, fondo: -14, ventana: VENTANA, papel: [2048, 2560] };
const NEGRO = { cenit: '#05040f', medio: '#07061a', horSol: '#0a0820', horFuera: '#07061a', bajo: '#04030c' };

/** Lo que es solo números, en otro hilo mientras dura el viaje. */
export const adelanta = () => adelantaTexturas({ agua: true });
export const construir = (S) => ciudad(S);
/** La ciudad entera, o solo unas partes (`solo: ['calle', …]`) para probarlas con su luz en unos segundos. */
export async function ciudad(S, solo = null) {
  const si = (p) => !solo || solo.includes(p), sol = new THREE.Vector3(...SOL), giga = new THREE.Vector3(...GIGANTE), bajo = S.calidad === 'bajo';
  // --- el cielo: negro, con dos soles, la luna debajo, el gigante a un lado y el anillo que se pierde
  S.progreso(0.02, 'Encendiendo los soles'); if (!S.horno) adelanta(); await traeTexturas({ agua: true, respiro: S.respiro }); const cielo = await crearCielo(S, { entero: true, semilla: 'corona', dia: NEGRO, nocheC: NEGRO, soles: [{ dir: SOL, color: '#ffd98a', fuerza: 0.5, grados: 0.45 }, { dir: SOL2, color: '#ffd98a', fuerza: 0.5, grados: 0.45 }], estrellas: { cuantas: 4200, fuerza: 1, dia: 0.9 }, nebulosa: { colores: ['#5a3ab8', '#c2569a'], fuerza: 0.30, dia: 1, eje: [0.3, 0.8, 0.5] }, ventana: VENTANA, planetas: [{ dir: BRIZNA, grados: 0.95, colores: ['#8f8a96', '#b9b4c0', '#6d6877'], fuerza: 1.6, luz: SOL }] }); S.propio(cielo.objeto, { cubre: true }); await S.respiro();
  const luna = crearLunaCerca(S, { sol, detalle: bajo ? 1024 : 2048 }), gigante = crearGigante(S, { dir: GIGANTE, sol, detalle: bajo ? 1024 : 2048 }), anillo = crearAnilloLejos(S, { luna }); for (const o of [luna.objeto, gigante.objeto, anillo.objeto]) S.propio(o, { cubre: true }); await S.respiro();
  // --- la luz: el verde de Verdanza, el rosa que sube de la luna y los soles, que entran de lado
  S.ambiente({ cielo: '#4a4576', suelo: '#a56d92', fuerza: 0.85, grupo: 'sol' }); S.ambiente({ cielo: '#2a2748', suelo: '#3a2a4a', fuerza: 0.14 }); S.sol({ dir: GIGANTE, color: '#9fe6c6', fuerza: 0.42, grosor: 25, grupo: 'sol' }); S.sol({ dir: SOL, color: '#ffdca6', fuerza: 4.6, grosor: 2.4, grupo: 'sol' });
  const papel = pliego(S), tramos = repartir(S, 'calle', { largo: 27, menudo: 1.2, alto: 4.3, largas: ['calle', 'fuera', 'abajo', 'casco'] }), K = { S, papel, tramos, cada: [], puntos: {}, piezas: {}, cielo, luna, gigante, brillos: [], arboles: [], plantas: [], rayas: { glsl: RAYAS, uniforms: rayas() }, tiras: [], vidrio: crearVidrio(S, { rayas: RAYAS, uniforms: rayas(), vaho: 0.10 }), vidrioLados: crearVidrio(S, { vaho: 0.22, orden: 13 }) };
  K.J = crearPlantas(S, { sombra: K.rayas, semilla: 'corona' });
  for (const o of crearTramos(S).objetos) S.propio(o, { zona: o.name.startsWith('portal') ? 'casco' : 'fuera' });
  // --- la obra
  S.progreso(0.08, 'Levantando la bóveda'); if (si('calle')) { boveda(S, K.vidrio); fachada(S, K.vidrio, TUBO.z0, PORTON, { zona: 'fuera' }); fachada(S, K.vidrio, TUBO.z1, ASAMBLEA.puerta); await S.respiro(); camino(S, K.vidrio); vientre(S); K.bahias = muros(S); await S.respiro(); S.progreso(0.18, 'Plantando la calle'); await calle(S, K); }
  for (const b of BOCAS) if (si('calle') || si(b.id)) { b.boca = boca(S, b, { hasta: b.R - Math.sqrt(b.R ** 2 - (BOCA.ancho / 2) ** 2) - 0.05 }); K.brillos.push({ tipo: 'halo', x: b.farol.x, y: b.farol.y, z: b.farol.z, tam: 1.1, color: '#ffc877', fuerza: 0.14 }); }
  if (si('muelle')) { S.progreso(0.3, 'Barriendo el muelle'); await muelle(S, K); await S.respiro(); }
  if (si('juegos')) { S.progreso(0.4, 'Poniendo la mesa'); await juegos(S, K); await S.respiro(); }
  if (si('vivero')) { S.progreso(0.5, 'Regando a los pequeños'); await vivero(S, K); await S.respiro(); }
  if (si('mirador')) { S.progreso(0.6, 'Limpiando las lentes'); await mirador(S, K); await S.respiro(); }
  if (si('asamblea')) { S.progreso(0.7, 'Convocando a la asamblea'); await asamblea(S, K); await S.respiro(); }
  K.J.acaba('calle'); await S.respiro(); if (K.brillos.length) { K.br = crearBrillos(S, K.brillos); S.propio(K.br.objeto); }
  alSalir(S, ruidoComun()); S.propio(K.vidrio.malla()); const rr = crearRayas(S, K.tiras, { ruido: ruidoComun(), gota: K.gota || [0, 0, 1, 1] }); if (K.tiras.length) S.propio(rr.objeto);
  if (si('calle')) { S.progreso(0.8, 'Avisando a los vecinos'); vida(S, K); usos(S, K); await S.respiro(); } else K.cada.push((dt) => { for (const a of K.arboles) a.actualizar(dt); });
  // qué se ve desde la calle: las piezas, solo si la mirada cabe por su pasadizo; la asamblea y el muelle, si su puerta está abierta; lo menudo, si no queda lejos
  const LEJOS = { bajo: 24, medio: 36, alto: 48 }[S.calidad] ?? 110; K.postigo = () => { const p = K.piezas.postigo; return !!p && (p.k > 0.002 || p.a > 0); };
  /** Lo que se ve de la calle desde una pieza: lo grande, lo alto, y lo menudo de alrededor de su boca. */
  K.desde = (z, ...mas) => ['fuera', 'calle', 'calle-alta', ...tramos.cerca(z, 12), ...mas];
  /** Desde una pieza, la de enfrente que se alcanza a ver por las dos bocas: sin ella, en su puerta se vería el espacio. */
  K.enfrente = (b) => { const p = S.capitan.pos, L = []; for (const o of BOCAS) { if (o.lado === b.lado) continue; const X = o.lado * 12.9; let za = -1e9, zb = 1e9; for (const x of [b.lado * 12.2, b.lado * (Math.abs(b.x) - b.jamba)]) { const d = (x - p.x) * -b.lado; if (d < 0.05) continue; const k = (X - p.x) / (x - p.x), h = BOCA.ancho / 2; za = Math.max(za, p.z + (b.z - h - p.z) * k); zb = Math.min(zb, p.z + (b.z + h - p.z) * k); } if (za < zb && za < o.z + BOCA.ancho / 2 + 0.3 && zb > o.z - BOCA.ancho / 2 - 0.3) L.push(o.id); } return L; };
  const seVe = (b) => { const p = S.capitan.pos, dx = Math.max(0.4, 12.2 - b.lado * p.x), dz = Math.abs(p.z - b.z) - BOCA.ancho / 2; return dz < dx * 1.15 * BOCA.ancho / (Math.abs(b.x) - b.R - 12.2 + 0.6) + 1; };
  S.zona('calle', { nombre: 'La Corona de Vidrio', caja: [[-60, -20, -200], [60, 60, 60]], exterior: true, eco: 0.3, se_ve: () => { const z = S.capitan.pos.z, L = ['fuera', 'abajo', 'calle-alta', ...tramos.cerca(z, LEJOS)]; if (K.postigo?.()) L.push('muelle'); for (const b of BOCAS) if (seVe(b)) L.push(b.id); if (z < -60 && (K.piezas.asamblea?.abre ?? 1) > 0.01) L.push('asamblea'); return L; } });
  S.exposicion(0.7, 1.6);
  // --- la pausa: los soles se esconden detrás de Verdanza y se encienden los bosques
  let pausa = 0; Object.defineProperty(K.piezas, 'enPausa', { get: () => pausa }); const tras = giga.clone(), solAhora = sol.clone(); K.pon = (k) => { pausa = k; luna.pausa(k); solAhora.copy(sol).lerp(tras, k).normalize(); gigante.alumbra(k < 0.02 ? sol : solAhora); K.J.noche(k); for (const j of K.jardines || []) j.noche(k); for (const a of K.arboles) a.noche = k; for (const f of K.alPausar || []) f(k); };
  K.piezas.pausa = (k, seg = 8) => { S.luces.poner('sol', 1 - 0.97 * k, seg); if (seg <= 0) { K.pon(k); return Promise.resolve(); } const de = pausa; return S.anima(seg, (t) => K.pon(de + (k - de) * t)); };   return { actualizar(dt, t) { cielo.actualizar(dt); K.J.actualizar(dt); for (const j of K.jardines || []) j.actualizar(dt); for (const f of K.cada) f(dt, t); }, puntos: K.puntos, piezas: K.piezas };
}

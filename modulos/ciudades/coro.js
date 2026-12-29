// Primera Voz, la ciudad flotante del Coro de Thalassa: cúpulas de espuma cocida sobre el mar, hechas para verse desde el agua.
import * as THREE from 'three';
import { crearCielo } from './cielo.js';
import { crearMar } from './mar.js';
import { V, TAU, torno, disco, barrido, tubo, curva, colgada, bola, casquete, capsula, caja, aro, mover, unir, hacia, matriz } from './comun/formas.js';
import { cupula, portal, choquePortal, muro, caboCupula, hilera } from './comun/espuma.js';
import { M } from './coro/materiales.js';
import { MAR, PLAZA, SALA, CONCHAS, TALLER, MIRADOR, DESPENSA, TERRAZA, SUELTAS, SUELTA, EMBARCADERO } from './coro/plano.js';

export const ficha = { id: 'coro', nombre: 'Primera Voz', clase: 'ciudad', mundo: 'thalassa', gravedad: 0.94, entorno: 'propio', entrada: { x: 0, y: 0, z: 3, yaw: 0 } };
const SOL = [-0.83, 0.155, -0.54], polar = (c, az, r, y = 0) => V(c.x + Math.cos(az) * r, y, c.z + Math.sin(az) * r);

/** Suelo flotante redondo: canto romo, panza de pompas y bordillo con pasos abiertos. */
function balsa(S, { x, z, R, r = 0 }, pasos, { zona = 'calle', hondo = 1.5, bordillo = 0.34, n = 72, az = S.azar(`balsa ${x} ${z}`) } = {}) {
  const e = { x, z }, p = [[Math.max(r, 0.01), -hondo * 0.9], [R * 0.55, -hondo], [R - 1.1, -hondo * 0.82], [R - 0.25, -0.62], [R, -0.3], [R - 0.03, -0.1], [R - 0.2, 0], [r ? r + 0.2 : 0.01, 0]]; if (r) p.push([r + 0.03, -0.1], [r, -0.3], [r + 0.2, -0.65], [r + 0.02, -hondo * 0.9]); S.pieza(torno(p, n, { pliegue: 0.9 }), M.espuma, { en: e, zona, choca: false }); S.choque(torno([[Math.max(r, 0.01), -0.4], [R, -0.4], [R, 0], [Math.max(r, 0.01), 0]], n), { en: e });
  const arcos = (radio, huecos) => { const c = huecos.map((h) => { const a = ((h.az % TAU) + TAU) % TAU, d = Math.asin(Math.min(0.99, h.ancho / 2 / radio)); return [a - d, a + d]; }).sort((a, b) => a[0] - b[0]); return c.length ? c.map((q, i) => [q[1], i + 1 < c.length ? c[i + 1][0] : c[0][0] + TAU]) : [[0, TAU]]; };
  for (const [a, b] of arcos(R, pasos)) { const pts = [], m = Math.max(4, Math.round((b - a) * R / 1.1)); for (let i = 0; i <= m; i++) { const t = a + (b - a) * i / m; pts.push(V(x + Math.cos(t) * (R - 0.3), 0.02, z + Math.sin(t) * (R - 0.3))); } S.pieza(hilera(pts, bordillo, az, { salta: 1.5, achata: 0.95, n: 8, m: 3 }), M.espuma, { zona, choca: false }); } S.choque(muro(R - 0.42, 1.3, pasos, { grueso: 0.3, y: 0, n: Math.round(n * 0.7) }), { en: e });
}

/** Pasarela de espuma entre dos puntos, con estera, flotadores a los lados y barandilla de cabo. */
function pasarela(S, a, b, { ancho = 2.4, sube = 0, zona = 'calle', baranda = true, luces = true, az, seg = 0 }) {
  const n = seg || Math.max(3, Math.round(a.distanceTo(b) / 1.4)), pts = []; for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y += sube * Math.sin(Math.PI * t); pts.push(p); } const w = ancho / 2;
  S.pieza(barrido([[-w + 0.12, 0], [-w, -0.12], [-w + 0.06, -0.34], [-w * 0.55, -0.62], [w * 0.55, -0.62], [w - 0.06, -0.34], [w, -0.12], [w - 0.12, 0]], pts, { pliegue: 0.9 }), M.espuma, { zona, choca: false }); S.pieza(barrido([[-w + 0.42, 0.0], [-w + 0.42, 0.025], [w - 0.42, 0.025], [w - 0.42, 0.0]], pts), M.estera, { zona, choca: false }); S.choque(barrido([[-w, -0.3], [w, -0.3], [w, 0], [-w, 0]], pts));
  const T = b.clone().sub(a).setY(0).normalize(), L = V(-T.z, 0, T.x); for (const s of [-1, 1]) { const lado = pts.map((p) => p.clone().addScaledVector(L, s * (w - 0.06))); S.choque(barrido([[-0.06, 0], [0.06, 0], [0.06, 1.25], [-0.06, 1.25]], lado)); S.pieza(hilera(lado.map((p) => p.clone().addScaledVector(L, s * 0.12).setY(Math.min(p.y - 0.42, MAR + 0.28))), 0.42, az, { salta: 1.7, alfa: 2.3, n: 9, m: 5 }), M.espuma, { zona, choca: false });
    if (baranda) { const m = Math.max(2, Math.round(a.distanceTo(b) / 2.3)), c = []; for (let i = 0; i <= m; i++) { const t = i / m, p = a.clone().lerp(b, t).addScaledVector(L, s * (w - 0.14)); p.y += sube * Math.sin(Math.PI * t); poste(S, p, { zona, luz: luces && i % 2 === (s > 0 ? 0 : 1) }); c.push(p); } for (let i = 0; i < m; i++) for (const [h, k] of [[0.98, 0.16], [0.56, 0.12]]) S.pieza(tubo(colgada(c[i].clone().setY(c[i].y + h), c[i + 1].clone().setY(c[i + 1].y + h), k, 7), 0.026, 5), h > 0.8 ? M.caboClaro : M.cabo, { zona, choca: false }); } }
}
/** Poste de coral con una bola de vidrio que hace de lámpara. */
const POSTE = torno([[0.085, 0], [0.06, 0.12], [0.045, 0.5], [0.05, 0.92], [0.075, 1.0], [0.05, 1.06], [0, 1.07]], 7, { pliegue: 1.2 });
function poste(S, p, { zona = 'calle', luz = false, fuerza = 0.8 } = {}) { S.pieza(POSTE, M.coralClaro, { en: p, zona, choca: false }); S.pieza(bola(0.085, 0.085, 0.085, 10, 6), luz ? M.lampara : M.nacar, { en: { x: p.x, y: p.y + 1.13, z: p.z }, zona, choca: false }); if (luz) S.luz({ x: p.x, y: p.y + 1.25, z: p.z, color: '#ffd499', fuerza, alcance: 6, grupo: 'lamparas' }); }

/** Una cúpula entera: piel, portal, cabos, vidrios y choques. Devuelve lo que ha levantado, para amueblarla. */
function levantar(S, id, c, op) {
  const az = S.azar(`cúpula ${id}`), puertas = op.puertas || [{ az: c.puerta, ancho: c.ancho, alto: c.altoPuerta }], cu = cupula({ R: c.R, alto: c.alto, y0: c.y0, ojo: c.ojo, azar: az, puertas, ...op.molde }), e = { x: c.x, z: c.z };
  S.pieza(cu.fuera, M.espuma, { en: e, zona: 'calle', choca: false }); S.pieza(cu.dentro, op.piel || M.espumaDentro, { en: e, zona: id, choca: false }); for (const v of cu.vidrios) { S.pieza(v.geo, M.vidrioTibio, { en: e, zona: 'calle', choca: false }); if (v.ojo) S.pieza(v.ojo, M.vidrioDentro, { en: e, zona: id, choca: false }); S.pieza(v.marco, M.caboClaro, { en: e, zona: 'calle', choca: false }); S.luz({ x: c.x + v.p.x - v.n.x * 0.5, y: v.p.y - v.n.y * 0.5, z: c.z + v.p.z - v.n.z * 0.5, color: '#ffc98a', fuerza: 0.35, alcance: 3.5, grupo: 'lamparas' }); }
  for (const p of puertas) { const g = { ancho: p.ancho, alto: p.alto, largo: op.largo || 1.7 }, d = c.R - 0.05 + (op.sale || 0), en = { x: c.x + Math.cos(p.az) * d, z: c.z + Math.sin(p.az) * d, ry: -p.az }; S.pieza(portal({ ...g, azar: az, paso: p.ancho > 2.5 ? 0.24 : 0.2 }), M.espuma, { en, zona: 'calle', choca: false }); S.choque(choquePortal(g), { en }); }
  S.choque(muro(c.R - cu.grosor - 0.12, 3.4, puertas.map((p) => ({ az: p.az, ancho: p.ancho + 0.1 })), { n: 40 }), { en: e });
  const nc = op.cabos ?? 8; for (let i = 0; i < nc; i++) { const a = i / nc * TAU + (op.giro0 || 0.2), lejos = (q) => Math.abs(((a + (op.giro ?? 0.5) - q.az) % TAU + TAU * 1.5) % TAU - Math.PI); if (puertas.some((q) => lejos(q) < (q.ancho / 2 + 0.5) / c.R)) continue; S.pieza(caboCupula(cu, { az: a, giro: op.giro ?? 0.5, desde: Math.asin(Math.min(0.95, ((c.ojo || 0.3) + 0.25) / c.R)), r: op.grosorCabo || 0.075, n: op.nCabo || 20 }), M.cabo, { en: e, zona: 'calle', choca: false }); }
  if (c.ojo) S.pieza(aro(c.ojo + 0.16, 0.2, 30, 7), M.espuma, { en: { x: c.x, y: c.alto - 0.12 - c.ojo * c.ojo / (2 * c.R), z: c.z }, zona: 'calle', choca: false }); return cu;
}

export async function construir(S) {
  // --- hora lila: el sol se está poniendo al noroeste y las lámparas ya están encendidas
  S.ambiente({ cielo: '#9a97dc', suelo: '#40508f', fuerza: 0.62 }); S.sol({ dir: SOL, color: '#ffbf8f', fuerza: 3.1, grosor: 3, grupo: 'sol' });
  S.progreso(0.02, 'Poniendo el mar'); const cielo = await crearCielo(S, { semilla: 'thalassa', soles: [{ dir: SOL, color: '#ffc79a', grados: 0.54, fuerza: 3, agranda: 2 }], nubes: { cantidad: 0.75, velos: 0.8 }, nebulosa: { fuerza: 0.5 }, estrellas: { cuantas: 3000 }, planetas: [{ dir: [0.55, 0.40, -0.72], grados: 1.4, colores: ['#9a86b8', '#cdbbe6', '#6d5f8c'], velo: 0.8, fuerza: 1.4 }], agua: { y: MAR, claro: '#2f7fa8', hondo: '#0a2148' } }); S.propio(cielo.objeto, { cubre: true });
  const cupMar = [SALA, CONCHAS, TALLER, MIRADOR, DESPENSA].map((c) => ({ x: c.x, y: 0, z: c.z, r: c.R + 0.5, h: c.alto + 0.4 })), bordes = [...cupMar.map((c) => ({ x: c.x, z: c.z, r: c.r + 0.4 })), { x: PLAZA.x, z: PLAZA.z, r: PLAZA.R }, { x: EMBARCADERO.x, z: EMBARCADERO.z, r: EMBARCADERO.R }, { x: TERRAZA.x, z: TERRAZA.z, r: TERRAZA.R }, { x: 0, z: 1, x2: 0, z2: -14, r: 1.6 }, { x: 0, z: -42, x2: 0, z2: -49, r: 2.4 }];
  const sueltas = Object.entries(SUELTAS).map(([id, c]) => ({ id, ...c })), nS = cupMar.length; for (const c of sueltas) { cupMar.push({ x: c.lejos.x, z: c.lejos.z, r: SUELTA.R + 0.4, h: SUELTA.alto + 0.3 }); bordes.push({ x: c.lejos.x, z: c.lejos.z, r: SUELTA.R + 0.8 }); }
  const lamparas = [[0, 1.6, -1], [2.5, 1.6, -15], [-2.5, 1.6, -15], [-12, 1.8, -20], [12, 1.8, -20], [2.6, 3, -48], [-2.6, 3, -48], [-13, 3, -16], [11.8, 3, -17]].map(([x, y, z]) => ({ x, y, z, color: '#ffd499', fuerza: 0.9 }));
  const mar = await crearMar(S, cielo, { y: MAR, centro: [0, -45], cupulas: cupMar, bordes, lamparas, sala: { x: SALA.x, z: SALA.z, r: SALA.R - 0.8, alto: SALA.alto, ojo: SALA.ojo, color: '#c79a78', fuerza: 0.55 } }); S.propio(mar.objeto); await S.respiro();
  // --- suelos
  const az = S.azar('calle'); S.progreso(0.12, 'Tendiendo pasarelas'); balsa(S, EMBARCADERO, [{ az: -Math.PI / 2, ancho: 3 }], { n: 48 });
  balsa(S, PLAZA, [{ az: Math.PI / 2, ancho: 2.8 }, { az: -Math.PI / 2, ancho: 4.6 }, ...[CONCHAS, TALLER, MIRADOR, DESPENSA].map((c) => ({ az: c.az, ancho: 2.4 })), { az: 0, ancho: 2.2 }, { az: Math.PI, ancho: 2.2 }]); balsa(S, TERRAZA, [{ az: Math.PI / 2, ancho: 2.4 }, { az: -Math.PI / 2, ancho: 2.2 }], { n: 36 });
  pasarela(S, V(0, 0, 4.4), V(0, 0, -14.3), { ancho: 2.8, sube: 0.85, az, seg: 14 }); pasarela(S, V(0, 0, -41.7), V(0, 0, -48.6), { ancho: 4.6, az, luces: true });
  for (const c of [CONCHAS, TALLER, MIRADOR, DESPENSA]) { const d = Math.hypot(c.x - PLAZA.x, c.z - PLAZA.z); pasarela(S, polar(PLAZA, c.az, PLAZA.R - 0.35), polar(PLAZA, c.az, d - c.R + 0.3), { ancho: 2.4, az, baranda: d - c.R - PLAZA.R > 1.5 }); }
  await S.respiro(); S.progreso(0.2, 'Inflando la sala de ensayo');
  const cuSala = levantar(S, 'sala', { ...SALA }, { puertas: SALA.puertas, molde: { pompas: 150, grosor: 0.6, n: 14, m: 4, seg: 64 }, cabos: 14, giro: 0.55, grosorCabo: 0.12, nCabo: 26, largo: 2.2 }); await S.respiro();
  S.progreso(0.35, 'Colgando las conchas'); levantar(S, 'conchas', CONCHAS, { molde: { pompas: 95, ventana: (i, y) => i % 7 === 3 && y > 2 } }); await S.respiro();
  levantar(S, 'taller', TALLER, { molde: { pompas: 60, ventana: (i, y) => i % 6 === 2 && y > 2 } }); await S.respiro(); levantar(S, 'mirador', MIRADOR, { molde: { pompas: 70, ventana: (i, y) => i % 8 === 4 && y > 2 } }); await S.respiro(); levantar(S, 'despensa', DESPENSA, { molde: { pompas: 30, grosor: 0.3, seg: 32 }, cabos: 6 }); await S.respiro();
  const azS = S.azar('suelta'), cs = cupula({ ...SUELTA, pompas: 46, n: 10, seg: 36, grosor: 0.3, azar: azS, puertas: [{ az: 0, ancho: SUELTA.ancho, alto: SUELTA.altoPuerta }], ventana: (i, y) => i % 8 === 3 && y > 1.4 }), po = mover(portal({ ancho: SUELTA.ancho, alto: SUELTA.altoPuerta, largo: 1.4, azar: azS }), { x: SUELTA.R - 0.05 }), fondo = torno([[0.01, -1.4], [SUELTA.R * 0.7, -1.3], [SUELTA.R + 0.2, -0.5], [SUELTA.R + 0.1, 0], [0.01, 0]], 36, { pliegue: 0.9 }), piezas = { cabos: {}, conchas: {} };
  for (const c of sueltas) { const m = S.movil([[unir(cs.fuera, po, fondo), M.espuma], [cs.dentro, M.espumaDentro]], null, { en: { x: c.lejos.x, z: c.lejos.z, ry: -c.lejos.mira }, choca: true, zona: 'calle' }); piezas.cabos[c.id] = { movil: m, k: 0, id: c.id }; c.movil = m; }
  S.zona('calle', { nombre: 'Primera Voz', caja: [[-90, -20, -160], [90, 60, 60]], exterior: true });
  let hora = 0; return {
    actualizar(dt, t) { cielo.actualizar(dt); mar.noche(cielo.hora); sueltas.forEach((c, i) => { const y = mar.altura(c.movil.position.x, c.movil.position.z, t) - MAR, [a, b] = mar.pendiente(c.movil.position.x, c.movil.position.z, t); c.movil.position.y = y * 0.8; c.movil.rotation.x = b * 0.7; c.movil.rotation.z = -a * 0.7; const q = mar.cupulas[nS + i]; q.x = c.movil.position.x; q.z = c.movil.position.z; }); },
    puntos: { sonda: V(SALA.x, MAR, SALA.z), publico: V(9, 0, -62) }, piezas,
  };
}

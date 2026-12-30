// Dentro del agujero de gusano: pasillos, armarios y cajas de media galaxia, cosidos unos con otros.
// Lo que no tiene luz cambia de sitio en cuanto se deja de mirar. Se cuelga una bombilla y la sala se queda quieta: así se avanza, y así no hay manera de perderse.
import * as THREE from 'three';
import * as K from './kit.js';
import { mat, obra } from './obra.js';
import * as C from './cosas.js';
import * as P from './gusano-piezas.js';
import { ponerTope, crearForro, crearLetreros, cajetin, ponerHoja, crearCruces, LARGO } from './gusano-forro.js';
import { SALAS, PUERTAS, base, rellano, armario, hotel, carton } from './gusano-salas.js';
import { fichero, nevera, calcetines, honda, remolino, cajaCerrada, CAJA, GALERIA, BOLA } from './gusano-hondo.js';
import { papeles, FILAS, CASI, cortinilla } from './gusano-papeles.js';
import { crearCable, vidrio, aUnLado } from './cable.js';
import { crearAgujero } from './agujero.js';
const { lugar, por, mezcla, topa, suave } = K, { PI, sin, cos, abs, max, min, round, hypot, exp } = Math, TAU = PI * 2, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export const ficha = { id: 'gusano', nombre: 'Dentro del agujero', clase: 'pecio', mundo: 'La boca del atajo', gravedad: .85, entorno: 'interior', entrada: { x: 0, y: 0, z: -1.15, yaw: 0 } };
/** De fuera adentro. El atajo lleva a la última que tenga luz. */
export const ORDEN = ['rellano', 'armario', 'hotel', 'carton', 'fichero', 'nevera', 'caja'];
const LLEGA = { rellano: 'rellano:0', armario: 'armario:0', hotel: 'hotel:2', carton: 'carton:0', fichero: 'fichero:0', nevera: 'nevera:0', calcetines: 'calcetines:1', caja: 'caja:1' };
const LETRERO = [.8, .23], LIM = { rellano: [-3.3, 3.3, 5.1, -6.4, 0], armario: [-1.5, 1.5, 2.66, -7, 0], hotel: [-1.1, 1.1, 2.64, -11, 0], carton: [-3.5, 3.5, 5.1, -7.2, 0], fichero: [-2.15, 2.15, 5.3, -6.4, 0], nevera: [-2.3, 2.3, 4.5, -5.8, 0], calcetines: [-2.9, 2.9, 4.2, -6, 0], caja: [-9, 9, 6, -14, 0] };
const AIRE = { rellano: { viento: .3 }, armario: { viento: .05 }, hotel: { voces: .15, maquina: .1 }, carton: { viento: .19 }, fichero: { viento: .13 }, nevera: { maquina: .48 }, calcetines: { maquina: .21 }, caja: { viento: .36 } };

/** Un texto de acción que cambia: S.usar copia las opciones, y un «get» se quedaría congelado. */
const vivo = (u, f) => { u && Object.defineProperty(u, 'texto', { get: f, set() {}, configurable: true }); return u; };
/** Lo que dice una cosa cada vez que se toca: sigue por donde iba. */
const porTurnos = (S, clave, frases) => { const e = S.estado; return () => { e.turnos ||= {}; const i = e.turnos[clave] || 0; e.turnos[clave] = i + 1; S.guardar(); return frases[i % frases.length]; }; };

const CARA = T => ({
  'rellano:0': P.CARAS.armario(), 'rellano:1': P.CARAS.zurcida(), 'armario:0': P.CARAS.espejo(), 'armario:1': P.CARAS.hotel('#6e2440'), 'armario:2': P.CARAS.vieja('#6b4630'), 'armario:3': P.CARAS.vieja('#6b4630'), 'hotel:0': P.CARAS.armario('#5a3b2a'), 'hotel:1': P.CARAS.hotel('#6e2440', ochoCaido()), 'hotel:2': P.CARAS.ascensor(),
  'carton:0': P.CARAS.carton(T.carton), 'carton:1': P.CARAS.carton(T.carton), 'fichero:0': P.CARAS.cajon(T.cajonAZ), 'fichero:1': P.CARAS.oficina(T.cristal), 'fichero:2': P.CARAS.cajon(T.cajon), 'nevera:0': P.CARAS.nevera(), 'nevera:1': P.CARAS.verduras(), 'calcetines:0': P.CARAS.punto(), 'calcetines:1': P.CARAS.punto('#8f6fc0', '#ffd08a'), 'caja:0': P.CARAS.heladera(), 'caja:1': P.CARAS.zurcida(['#5a3f8c', '#2c7c86', '#94505c', '#c79a62']), 'caja:2': P.CARAS.vieja(),
});
const MARCO = { rellano: '#5a3f2a', armario: '#5a3b2a', hotel: '#3a1c2a', carton: '#9a7346', fichero: '#6b4a2c', nevera: '#c9d6de', calcetines: '#c97a92', caja: '#3a3150' };
/** El 8 de la puerta 8, con un tornillo de menos. */
function ochoCaido() { const aro = K.rosquilla(.036, .0085, 18, 6); return [[K.une([aro, por(lugar(.012, 1.56, .034, PI / 2), lugar(-.036, 0, 0))], [aro, por(lugar(.012, 1.56, .034, PI / 2), lugar(.036, 0, 0))]), mat.laton('#e8c06a')]]; }
/** Peón de ajedrez del tamaño de una persona sentada. */
const peon = () => [[K.torno([[.27, 0], [.28, .03], [.27, .07], [.21, .1], [.2, .14], [.12, .24], [.085, .48], [.1, .56], [.15, .58], [.15, .61], [.09, .63], [.1, .66], [.16, .75], [.17, .84], [.13, .95], [.06, 1.0], [0, 1.01]], 26), mat.madera('#efe0c2', { rugosidad: .35 })]];
const carritoLibros = az => { const p = [[K.une(...[.18, .62].map(y => [K.caja(.72, .025, .42, .005), lugar(0, y, 0)]), ...[-1, 1].map(s => [K.caja(.025, .8, .42, .005), lugar(s * .36, .46, 0)]), ...[-1, 1].map(s => K.palo([s * .36, .868, -.18], [s * .36, .868, .18], .012, 6)), ...[-1, 1].flatMap(s => [-1, 1].flatMap(q => [[K.caja(.026, .06, .05, .004), lugar(s * .336, .06, q * .16)], K.palo([s * .284, .045, q * .16], [s * .34, .045, q * .16], .008, 6)]))), mat.madera('#7c5a34')], [K.une(...[-1, 1].flatMap(s => [-1, 1].map(q => [K.torno([[0, -.012], [.045, -.012], [.045, .012], [0, .012]], 12), lugar(s * .3, .045, q * .16, 0, 0, PI / 2)]))), mat.goma()]]; for (const y of [.193, .633]) p.push(...C.mueve(C.hilera(az, .62, { alto: [.2, .3], fondo: .2, paleta: ['#5a3f8c', '#2c7c86', '#c4674a', '#e0a34c', '#94505c'] }), -.31, y, .1)); return p; };

export async function construir(S) {
  const est = S.estado, az = S.azar('gusano'); est.luces ||= ['rellano']; est.hilos ||= {}; S.progreso(.04, 'Cosiendo unas salas con otras'); const T = papeles(S), O = obra(S, { choca: false }); await S.respiro();
  const H = {}; H.rellano = rellano(S, O, T); H.armario = armario(S, O, T); await S.respiro(); S.progreso(.2, 'Colgando abrigos ajenos'); H.hotel = hotel(S, O, T); H.carton = carton(S, O, T); await S.respiro(); S.progreso(.35, 'Archivando el resto'); H.fichero = fichero(S, O, T); H.nevera = nevera(S, O, T); await S.respiro(); S.progreso(.5, 'Buscando el otro calcetín'); H.calcetines = calcetines(S, O, T); H.caja = honda(S, O, T); await S.respiro();
  // las puertas: por un lado, cada una de su casa; por el otro, todas el mismo forro
  S.progreso(.62, 'Forrando los pasillos'); const F = crearForro(S, T), caras = CARA(T), puertas = PUERTAS.map(p => ({ ...p })), D = Object.fromEntries(puertas.map(p => [p.id, p])), bola = s => s === 'calcetines';
  for (const p of puertas) {
    ponerTope(S, p.W); O.pon(P.marco(MARCO[p.sala], { m: p.sala === 'nevera' ? c => mat.liso(c, { rugosidad: .25 }) : bola(p.sala) ? mat.tela : p.sala === 'carton' ? mat.papel : mat.madera }), p.W, { zona: p.sala }); p.cartel = por(p.W, lugar(0, bola(p.sala) ? 2.78 : 2.425, bola(p.sala) ? .5 : p.sala === 'caja' ? -.018 : -.006)); O.pon(cajetin(MARCO[p.sala] === '#c9d6de' ? '#8fa6b8' : '#4a3b63', ...LETRERO), p.cartel, { zona: p.sala });
    if (bola(p.sala)) O.pon([[K.une(...[-1, 1].map(s => K.palo([s * .24, .12, .03], [s * .2, .6, -.1], .006, 5))), mat.tela('#f0e6d2')]], p.cartel, { zona: p.sala }); p.clavoM = por(p.W, bola(p.sala) ? K.contra([-.629, 2.517, .259], [.23, -.38, .89]) : lugar(-.69, 2.16, p.sala === 'caja' ? -.012 : 0)); O.pon(P.clavo(), p.clavoM, { zona: p.sala }); p.clavo = V3(0, .01, .075).applyMatrix4(p.clavoM); p.hoja = ponerHoja(S, { id: 'hoja-' + p.id, zona: p.sala, W: p.W, cara: caras[p.id], lado: p.lado, tipo: p.tipo }); p.centro = V3(0, 1.1, .1).applyMatrix4(p.W);
  }
  await S.respiro(); for (const [s, q] of Object.entries(SALAS)) { const [x0, x1, y1, z0, z1] = LIM[s], m = 2.7; S.zona(s, { nombre: q.nombre, caja: [[q.x + x0 - m, -3.4, z0 - m], [q.x + x1 + m, max(y1 + 1.6, 4.2), z1 + m]], centro: [q.x + (s === 'carton' ? .8 : 0), s === 'calcetines' ? 1.35 : 1.6, mezcla(z0, z1, .5)], eco: q.eco, se_ve: [], reflejo: true }); }
  S.ambiente({ cielo: '#5a5078', suelo: '#241f33', fuerza: .12 }); S.exposicion(.62, 2.7); const agujero = crearAgujero(S, { centro: [0, 1.14, 2.35], radio: 1.55, zona: 'rellano' });
  S.progreso(.75, 'Descolgando el teléfono de otro'); return vida(S, { est, az, T, H, F, puertas, D, agujero });
}

function vida(S, { est, az, T, H, F, puertas, D, agujero }) {
  const con = s => est.luces.includes(s), aqui = () => R.sala, ve = V3(), de = V3(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), arriba = V3(0, 1, 0);
  /** Si el capitán puede estar viendo este punto. */
  const seVe = (p, r = .5) => { const c = S.capitan; ve.copy(p).sub(c.cabeza); const d = ve.length(); return d < 1.2 || ve.dot(c.mira) / d > .34 - r / max(d, .5) * .7; };

  /* ---- a dónde da cada puerta, y qué dice que da */
  let entrada = null; const lejos = () => [...ORDEN].reverse().find(s => con(s) && s !== 'rellano') || null;
  const destino = p => { if (!con(p.sala)) return entrada && con(entrada.sala) ? entrada : D['rellano:0']; if (p.a === 'atajo') return D[lejos() ? LLEGA[lejos()] : 'rellano:0']; if (p.a === 'fondo') return D['rellano:1']; return D[p.a]; };
  const letreros = crearLetreros(S, { filas: FILAS, pintar: cortinilla, ancho: LETRERO[0], alto: LETRERO[1], puestos: puertas.map(p => por(p.cartel, lugar(0, 0, .028))) }), real = p => { const id = p.a === 'fondo' ? 'fondo' : p.a === 'atajo' ? lejos() || 'aqui' : D[p.a].sala === p.sala ? 'aqui' : D[p.a].sala; return letreros.de(id); }, suyos = s => puertas.map((p, i) => [p, i]).filter(([p]) => p.sala === s);
  const otra = i => { let f; do { f = az() < .62 ? CASI + (az() * (FILAS.length - CASI) | 0) : az() * CASI | 0; } while (f === letreros.fila(i)); return f; }, letra = (s, ya) => { for (const [p, i] of suyos(s)) { letreros.pon(i, con(s) ? real(p) : otra(i)); letreros.brilla(i, con(s) ? 1.05 : .5); if (ya) letreros.L[i].b = letreros.L[i].meta; } };

  /* ---- la luz */
  const luces = (s, seg) => { const on = s && con(s); S.luces.poner('luz', on ? 1 : 0, seg); S.luces.poner('sala', s ? on ? .4 : 1 : 0, seg); S.luces.poner('caja', s === 'caja' ? caja.k : 0, seg); };
  const bomb = S.movil(P.bombilla(), { en: { x: 0, y: -50, z: 0 }, id: 'bombilla' }), foco = vidrio(S, K.esfera(.058, 28, 18), { luz: '#ffd59a', fuerza: 5 }), ponBomb = () => { const s = aqui(), g = H[s].gancho; bomb.visible = con(s); bomb.position.set(g.x + SALAS[s].x, g.y, g.z); bomb.rotation.set(0, H[s].gira ?? .4, 0); };
  const gancho = Object.fromEntries(Object.keys(SALAS).map(s => [s, V3(H[s].gancho.x + SALAS[s].x, H[s].gancho.y, H[s].gancho.z)]));

  /* ---- cruzar */
  const fondos = Object.fromEntries(['viento', 'maquina', 'voces'].map(k => [k, S.sonido.fondo({ tipo: k, fuerza: 0 })])), aire = s => { for (const k in fondos) fondos[k]?.fuerza?.(AIRE[s][k] || 0, 1.2); };
  const suena = (q, p) => { const en = p.centro; if (q === 'abre') { S.sonido.golpe({ tipo: { nevera: 'vidrio', carton: 'tela', calcetines: 'tela' }[p.sala] || 'madera', en, fuerza: .9 }); S.sonido.ruido({ hz: 700, a: 300, dura: .45, q: .8, fuerza: .3, en, ataque: .08 }); } else S.sonido.golpe({ tipo: 'tela', en, fuerza: 1.3 }), S.sonido.golpe({ tipo: 'madera', hz: .8, en, fuerza: .8 }); };
  const R = crearCruces(S, { puertas, F, destino, luces, suena, cruza(p, d, M) { entrada = p; enCurso = lleva && cable.tramos[cable.n]?.fijos.length ? cable.copia(cable.n) : null; guardaHilo(p.sala); if (p.sala !== d.sala) { S.emitir('sala', { id: d.sala, de: p.sala, nueva: !(est.vistas ||= {})[d.sala] }); est.vistas[d.sala] = true; S.guardar(); } llega(d.sala, d, M); } });
  function llega(s, d = null, M = null) {
    S.gravedad(s === 'calcetines' ? 0 : ficha.gravedad, d ? .5 : 0); S.limite(s === 'caja' ? { centro: H.caja.centro, radio: H.caja.radio, blando: 2.2 } : null); aire(s); ponBomb(); letra(s, true); if (M && lleva) { mano.position.applyMatrix4(M); mano.quaternion.premultiply(q4.setFromRotationMatrix(M)); } ponHilo(s, d, M); reparte(s);
  }

  /* ---- el cable: se clava donde se entra, pasa por la bombilla y sale por donde se sigue */
  const limita = p => {
    const s = aqui(), x0 = SALAS[s].x, [a, b, y1, z0, z1] = LIM[s];
    // pasada una puerta, dentro del forro, que es más estrecho que la sala
    for (const [q] of suyos(s)) { ve.copy(p).applyMatrix4(q.I); if (ve.z > 0 || ve.z < -LARGO - 1 || abs(ve.x) > 1.4 || ve.y > 3) continue; ve.set(topa(ve.x, -.57, .57), topa(ve.y, .028, 2.2), max(ve.z, .06 - LARGO)); p.copy(ve).applyMatrix4(q.W); return; }
    if (bola(s)) { ve.set(x0 + BOLA.c[0], BOLA.c[1], BOLA.c[2]); de.subVectors(p, ve); const r = de.length(); if (r > 2.86) p.copy(ve).addScaledVector(de, 2.86 / r); return; }
    p.x = topa(p.x, x0 + a, x0 + b); p.y = topa(p.y, .028, y1);   // a esa altura está el cable si lo que toca el suelo son sus bombillas
    p.z = topa(p.z, z0 + .03, z1 - .03);
  }, bola = s => s === 'calcetines';
  let enCurso = null; const cable = crearCable(S, { tramos: 3, nudos: 40, entre: .36, primera: .5, limita, largoMax: 15, zona: '' }), hilos = {}, inicio = V3(), g0 = () => bola(aqui()) ? 0 : .85; let desdeFondo = 0, cierre = null;
  const guardaHilo = s => { const l = []; for (let i = 0; i < min(cable.n, 2); i++) l.push(cable.copia(i)); if (l.length) hilos[s] = l; }, asienta = () => { for (let i = 0; i < 100; i++) cable.paso(1 / 60, g0()); };
  function ponHilo(s, d, M) {
    cable.corta(0); const h = est.hilos[s] || {}; if (hilos[s]) for (const c of hilos[s]) cable.pega(c); else { const a = s === 'rellano' ? gancho.rellano : h.entra && D[h.entra].clavo; if (a) { cable.empieza(a); if (s !== 'rellano') cable.pon(gancho[s], [], 1.05); if (h.sale) cable.pon(D[h.sale].clavo, [], 1.05); if (cable.n) { asienta(); for (let i = 0; i < cable.n; i++) cable.enciende(i, 1, 0); } } }
    if (!lleva) { if (s === 'rellano' && !cable.n) cable.corta(0); return; } if (d) { inicio.set(-.4, 2.0, -LARGO + .14).applyMatrix4(d.W); desdeFondo = 1; if (M && enCurso) { cable.corta(cable.n); cable.sigue(enCurso, M); return; } } else inicio.copy(s === 'rellano' ? gancho.rellano : h.entra ? D[h.entra].clavo : gancho[s]); cable.corta(cable.n); cable.empieza(inicio); cable.enciende(cable.n, .55, 0);
  }

  /* ---- el carrete */
  const mano = S.movil(C.compacta(P.carrete()), { en: { x: H.rellano.carrete[0], y: H.rellano.carrete[1] + .108, z: H.rellano.carrete[2], ry: .5 }, id: 'carrete' }); let lleva = !!est.carrete, avisado = -99, gira = 0, posado = null, ahora = 0; const enSuelo = mano.quaternion.clone(); const vela = S.luzViva({ color: '#ffc98a', fuerza: 0, alcance: 5.5 });
  const coge = callado => { if (lleva && est.carrete) return; lleva = est.carrete = true; S.guardar(); cable.empieza(gancho.rellano); cable.enciende(cable.n, .55, .5); if (!callado) { S.sonido.golpe({ tipo: 'madera', en: mano.position, fuerza: .5 }); S.aviso('Pesa menos de lo que promete.'); } S.emitir('carrete', {}); };
  S.usar({ id: 'carrete', en: mano, radio: 1.9, tol: .5, texto: 'Coger el carrete', cuando: () => !lleva, hacer: () => coge() });
  const cuelga = (s, callado) => {
    if (con(s)) return; est.luces.push(s); const e = R.d && R.d.sala === s ? R.d.id : entradaDe(s); est.hilos[s] = { entra: e }; if (entrada && entrada.sala !== s && con(entrada.sala)) (est.hilos[entrada.sala] ||= {}).sale ||= entrada.id; S.guardar(); if (aqui() !== s) return; ponBomb();
    // si la historia la cuelga sin haber entrado por la puerta, el cable viene de la puerta igual
    if (lleva) { if (cable.tramos[cable.n]?.fijos[0]?.p.distanceTo(gancho[s]) < .05 && D[e]) { cable.corta(cable.n); cable.empieza(D[e].clavo); } cable.cuelga(gancho[s], [], 1.05); cable.enciende(0, 1, .5); cable.enciende(1, .55, .8); } luces(s, callado ? 0 : .7); suyos(s).forEach(([p, i], k) => { letreros.brilla(i, 1.05); letreros.pon(i, real(p), callado ? 0 : 1.1 + k * .22, 2); });
    if (!callado) { S.sonido.golpe({ tipo: 'metal', en: gancho[s], fuerza: .5 }); S.sonido.campana({ hz: NOTAS[est.luces.length % NOTAS.length], fuerza: .13, dura: 3.2, en: gancho[s] }); suyos(s).forEach(([p], k) => S.espera(1.0 + k * .22).then(() => S.sonido.golpe({ tipo: 'madera', en: p.centro, fuerza: .3, hz: 1.8 }))); S.aviso(DICHO[s]); } S.emitir('bombilla', { sala: s, n: est.luces.length });
  }, entradaDe = s => LLEGA[s];
  for (const s of Object.keys(SALAS)) if (s !== 'rellano') S.usar({ id: 'gancho-' + s, en: gancho[s], radio: s === 'carton' ? .95 : s === 'armario' || s === 'hotel' || s === 'caja' ? 1.5 : 1.35, tol: .55, atraves: true, texto: 'Colgar una bombilla', cuando: () => lleva && !con(s) && aqui() === s && !R.dentro && piezas.bombillas.veda !== s, hacer: () => cuelga(s) });

  /* ---- las puertas se abren con la E; volver atrás desde el forro, también */
  for (const p of puertas) S.usar({ id: 'puerta-' + p.id, en: p.centro, radio: 1.75, tol: .5, atraves: true, texto: p.texto, cuando: () => p.sala === aqui() && !p.hoja.abre && !R.dentro && (p.a !== 'fondo' || piezas.fondo.libre) && !(lleva ? 0 : p.sala === 'rellano'), hacer() { if (p.tipo === 'corre') S.sonido.campana({ hz: 880, fuerza: .1, dura: 1.6, en: p.centro }); R.abre(p); } });
  S.usar({ id: 'sin-carrete', en: D['rellano:0'].centro, radio: 1.75, tol: .5, atraves: true, texto: 'Abrir el armario', cuando: () => aqui() === 'rellano' && !lleva, hacer() { S.aviso('Dentro no se ve nada. En la mesa hay un carrete con bombillas.'); S.sonido.golpe({ tipo: 'madera', en: D['rellano:0'].centro, fuerza: .3 }); } });
  S.usar({ id: 'atras', en: R.fondo, radio: 1.0, tol: .5, atraves: true, texto: 'Volver por donde venías', cuando: () => R.modo === 'saliendo' && R.t > .6, hacer: () => R.vuelve() });
  const salida = S.salida({ en: V3(0, 1.14, .1), radio: 1.7, texto: 'Volver a El Rodeo', cuando: () => aqui() === 'rellano' });

  const { reparte, bailan } = inquietos(S, { az, H, con, aqui, seVe }), escalera = laEscalera(S, { H, con, aqui, seVe }), caja = laCaja(S, { est, T, H, luces, aqui }); cosas(S, { est, T, H, con, aqui });
  const giro = S.movil(remolino(S.azar('gusano-remolino')), { en: { x: H.calcetines.giro.x, y: H.calcetines.giro.y, z: H.calcetines.giro.z }, zona: 'calcetines', id: 'remolino' });
  if (lleva) mano.position.copy(gancho.rellano); llega('rellano'); luces('rellano', 0); est.vistas ||= { rellano: true };
  const piezas = {
    /** Las bombillas colgadas, por sala. `cuelga(sala)` lo hace la historia de golpe. */
    bombillas: { con, get n() { return est.luces.length; }, veda: null, cuelga: s => cuelga(s, true) }, carrete: { objeto: mano, get lleva() { return lleva; }, coge: () => coge(true), /** Lo deja en el suelo, en ese punto, para tener las dos manos libres. Al abrir una puerta se vuelve a coger solo; con null, también. */ posa(p) { posado = p && lleva ? V3(p.x, (p.y || 0) + .112, p.z) : null; }, get posado() { return !!posado; } }, caja, fondo: { puerta: D['caja:2'], libre: false, abre() { D['caja:2'].hoja.fija = true; R.abre(D['caja:2']); }, cierra(v) { D['caja:2'].hoja.fija = false; R.cierra(D['caja:2'], v); }, get abierta() { return D['caja:2'].hoja.k > .5; } }, salida, puertas: D, letreros, cruces: R, cable, escalera, bailan,
    get sala() { return aqui(); }, lleva: (id, o) => va(id, o),
  };
  /** Pone al capitán en una sala sin pasar por las puertas: al retomar. */
  function va(s) { if (s !== R.sala || R.modo !== 'fuera') { guardaHilo(R.sala); entrada = null; if (lleva) mano.position.copy(S.camara.position).addScaledVector(S.capitan.mira, .5); avisado = ahora - 84; R.limpia(s); llega(s); luces(s, 0); } }
  const salaEn = p => { let m = null, d = 1e9; for (const [s, q] of Object.entries(SALAS)) { const k = abs(p.x - q.x); if (k < d) { d = k; m = s; } } return m; };
  let tarde = 0, puesto = false;
  return {
    actualizar(dt, t) {
      ahora = t; const c = S.capitan; if (!puesto || (R.modo === 'fuera' && abs(c.pos.x - SALAS[R.sala].x) > 11.5)) { puesto = true; va(salaEn(c.pos)); } R.paso(dt); const s = aqui(), luz = con(s), mios = suyos(s);
      // a oscuras, los letreros cambian en cuanto se dejan de mirar
      if (!luz) for (const [p, i] of mios) { const l = letreros.L[i]; if (seVe(l.p, .5) || R.dentro) l.nv = 0; else if ((l.nv = (l.nv || 0) + dt) > .5 + (i % 3) * .3) { l.nv = -1.5; letreros.pon(i, otra(i)); void p; } } letreros.paso(dt, mios.map(m => m[1])); bailan(dt, t); escalera.paso(dt); caja.paso(dt, t);
      // el carrete va en la mano; el cable, detrás
      if (lleva) {
        if (posado && R.modo !== 'fuera' && !D['caja:2'].hoja.fija) posado = null;
        const cam = S.camara; de.crossVectors(c.mira, arriba).normalize(); if (posado) ve.copy(posado); else { ve.copy(cam.position).addScaledVector(c.mira, .56).addScaledVector(de, aUnLado(cam, .56, .31)); ve.y -= .34; } mano.position.lerp(ve, 1 - exp(-dt * (posado ? 7 : 18))); m4.lookAt(c.mira, de.set(0, 0, 0), arriba); mano.quaternion.slerp(posado ? enSuelo : q4.setFromRotationMatrix(m4), 1 - exp(-dt * (posado ? 7 : 12))); const v = hypot(c.vel.x, c.vel.y, c.vel.z); gira += v * dt;
        if (desdeFondo && R.modo === 'fuera' && R.d) { desdeFondo = max(0, desdeFondo - dt * 2.2); de.set(-.4, 2.0, -LARGO + .14).applyMatrix4(R.d.W); inicio.lerpVectors(R.d.clavo, de, suave(0, 1, desdeFondo)); const L = cable.tramos[cable.n]; if (L?.fijos[0]) L.fijos[0].p.copy(inicio), L.quieto = 0; }
        if (R.modo === 'cerrando') {   // lo que se lleva tendido entra con el capitán: la punta de atrás se va colando por la rendija
          if (!cierre) { const n = cable.n, h = est.hilos[s] ||= {}; if (luz && !con(R.d.sala) && n < 2 && !h.sale && cable.tramos[n]?.fijos.length) { h.sale = R.p.id; cable.cuelga(R.p.clavo, [], 1.05); cable.enciende(n, 1, .3); cable.enciende(n + 1, .55, .3); } else if (R.fondo.y < -50 && cable.tramos[n]) { cable.corta(n); cable.empieza(R.p.clavo); cable.enciende(n, .55, 0); } cierre = (cable.tramos[cable.n]?.fijos[0]?.p || R.p.clavo).clone(); }
          const L = cable.tramos[cable.n]; if (L?.fijos[0]) { L.fijos[0].p.lerpVectors(cierre, de.set(.4, 2.0, -.14).applyMatrix4(R.p.W), suave(0, 1, 1 - R.p.hoja.k)); L.quieto = 0; }
        } else cierre = null;
        cable.mano(posado ? de.copy(mano.position).setY(mano.position.y + .09) : de.copy(mano.position).addScaledVector(c.mira, .06)); if (cable.tira > .97 && t - avisado > 90) { avisado = t; S.aviso('El carrete no se acaba. La paciencia del cable, sí.'); } vela.fuerza += ((luz ? .08 : .42) - vela.fuerza) * min(1, dt * 4); de.crossVectors(c.mira, arriba).normalize(); vela.x = cam.position.x + c.mira.x * .45 - de.x * .38; vela.y = cam.position.y + .1 + c.mira.y * .45; vela.z = cam.position.z + c.mira.z * .45 - de.z * .38;
      } else mano.brillo = 1; cable.paso(dt, g0()); bomb.rotation.z = .05 * sin(t * 1.1) * exp(-topa(t - tarde, 0, 4)); foco.visible = bomb.visible; foco.position.set(0, -P.FOCO, 0).applyQuaternion(bomb.quaternion).add(bomb.position); if (s === 'calcetines') { giro.rotation.y += dt * (luz ? .03 : .09); giro.position.y = H.calcetines.giro.y + .05 * sin(t * .4); }
    },
    puntos: { sonda: H.caja.sonda, caja: V3(SALAS.caja.x + CAJA.x, .3, CAJA.z), fondo: D['caja:2'].centro, carrete: mano.position.clone(), ganchos: gancho, gatos: GATOS() }, piezas,
  };
}
const NOTAS = [392, 440, 493.9, 587.3, 659.3, 784, 880, 987.8];
const DICHO = { armario: 'La percha estaba libre. Las puertas se han decidido.', hotel: 'Ahora el pasillo tiene un principio y un final.', carton: 'Desde aquí arriba, la caja se ve entera.', fichero: 'Archivada en su sitio, la luz.', nevera: 'Con la puerta cerrada sigue encendida. Por fin alguien lo comprueba.', calcetines: 'Bajo la luz, todos siguen sin pareja.', caja: 'La habitación se queda quieta. La caja, también.' };
/** Dónde espera el gato en cada sala: siempre al lado de la puerta buena. Los gatos ya saben por dónde. */
const GATOS = () => Object.fromEntries([['rellano', .95, -5.7], ['armario', .72, -6.4], ['hotel', -.62, -6.35], ['carton', 2.75, -4.0], ['fichero', .85, -5.8], ['nevera', .25, -5.2], ['caja', .9, -4.5]].map(([s, x, z]) => [s, V3(SALAS[s].x + x, 0, z)]));

/** Lo que cambia de sitio cuando no se mira: sombreros, un carro de maletas, un peón, una aceituna. */
function inquietos(S, { az, H, con, aqui, seVe }) {
  const L = [], pon = (s, id, partes, sitios, o = {}) => { const i = az() * sitios.length | 0, m = S.movil(C.compacta(partes), { en: por(base(s), lugar(...sitios[i].slice(0, 3), 0, sitios[i][3] || 0)), zona: s, id, choca: !!o.choca }); L.push({ s, m, i, r: o.r || .4, sitios: sitios.map(q => ({ p: V3(q[0] + SALAS[s].x, q[1], q[2]), ry: q[3] || 0 })), t: 1 + az() * 2, gira: o.gira }); return m; };
  pon('armario', 'chistera', P.chistera('#2e2c38'), H.armario.sombreros, { r: .2 }); pon('armario', 'gorro', P.gorro('#2c7c86', '#e8b45c'), H.armario.sombreros.slice().reverse(), { r: .2 }); pon('armario', 'botas', [...C.mueve(P.botin('#e0a34c', 1.3), -.085), ...C.mueve(P.botin('#e0a34c', 1.3), .085, 0, .03)], [[.3, 0, -6.35, .2], [-.45, 0, -4.2, 2.6], [.5, 0, -3.9, -1.2], [-.35, 0, -1.6, .5]], { r: .3 });
  pon('hotel', 'maletas', P.carro(az), [[.62, 0, -8.55, PI / 2], [-.62, 0, -10.0, PI / 2 + .1], [.6, 0, -3.0, PI / 2 - .06], [-.6, 0, -5.45, PI / 2]], { r: .8, choca: true }); pon('carton', 'peon', peon(), [[1.2, 0, -5.9, 0], [-2.7, 0, -2.4, 0], [2.6, 0, -3.8, 0], [-1.3, 0, -5.9, 0], [1.2, 0, -.8, 0]], { r: .5, choca: true });
  pon('fichero', 'carrito', carritoLibros(az), H.fichero.carrito, { r: .5, choca: true }); pon('nevera', 'aceituna', P.aceituna(), H.nevera.sitios, { r: .5 }); pon('nevera', 'huevo', P.huevo(.19, '#eac9a4'), H.nevera.huevo, { r: .4 });
  const cabe = (l, j) => { const q = l.sitios[j].p, c = S.capitan.pos; if (hypot(q.x - c.x, q.z - c.z) < 1.25 + l.r * .5) return false; return !L.some(o => o !== l && o.s === l.s && hypot(o.m.position.x - q.x, o.m.position.z - q.z) < (o.r + l.r) * .8 && abs(o.m.position.y - q.y) < .5); };
  const mueve = (l, j) => { l.i = j; l.m.position.copy(l.sitios[j].p); l.m.rotation.set(0, l.sitios[j].ry, 0); }, c = V3();
  return {
    reparte(s) { if (!con(s)) for (const l of L) if (l.s === s) { const j = az() * l.sitios.length | 0; if (cabe(l, j)) mueve(l, j); } },
    bailan(dt) { const s = aqui(); if (con(s)) return; for (const l of L) { if (l.s !== s || (l.t -= dt) > 0) continue; l.t = .35; if (seVe(c.copy(l.m.position).setY(l.m.position.y + l.r * .6), l.r)) continue; const j = az() * l.sitios.length | 0; if (j === l.i || !cabe(l, j) || seVe(c.copy(l.sitios[j].p).setY(l.sitios[j].p.y + l.r * .6), l.r)) continue; mueve(l, j); l.t = 1.6 + az() * 2.5; S.sonido.golpe({ tipo: 'madera', en: l.m.position, fuerza: .16 }); } },
  };
}
/** La escalera del fichero: corre por su barra, se empuja con la mano y, a oscuras, se va sola en cuanto se le da la espalda. */
function laEscalera(S, { con, aqui, seVe }) {
  const x0 = SALAS.fichero.x, alto = GALERIA.y + .02, m = S.movil(C.compacta(P.escaleraBib(alto, .52, .7)), { en: { x: x0 + GALERIA.x + .045, y: 0, z: -4.6, ry: PI / 2 }, zona: 'fichero', id: 'escalera', choca: true }), usos = [], u0 = S.usar; S.usar = o => { const u = u0(o); usos.push(u); return u; };
  const e = S.escala({ id: 'escalera', abajo: { x: x0 + GALERIA.x + .95, y: 0, z: -4.6 }, arriba: { x: x0 + GALERIA.x + .12, y: GALERIA.y, z: -4.6 }, hacia: { x: -1, y: 0, z: 0 }, texto: 'Subir a la galería', radio: 1.35 }); S.usar = u0; let v = 0, t = 2; const c = V3(), agarre = V3(), Z = [-5.7, -.6], pon = z => { m.position.z = z; for (const u of usos) u.en.z = z; e.abajo.z = e.arriba.z = z; agarre.set(x0 + GALERIA.x + .62, 1.25, z); }; pon(-4.6);
  S.usar({ id: 'empujar', en: agarre, radio: 1.6, tol: .5, atraves: true, texto: 'Empujar la escalera', cuando: () => aqui() === 'fichero' && S.capitan.modo !== 'escala' && abs(v) < .2 && abs(S.capitan.pos.z - m.position.z) > .42 && S.capitan.pos.y < 1, hacer() { v = Math.sign(m.position.z - S.capitan.pos.z) * 2.1; S.sonido.ruido({ hz: 240, a: 160, dura: 1.1, q: 1.6, fuerza: .16, en: agarre, ataque: .05 }); } });
  return { objeto: m, pon, get z() { return m.position.z; }, paso(dt) { if (aqui() !== 'fichero') return; if (abs(v) > .01) { let z = m.position.z + v * dt; v *= exp(-dt * 1.3); if (z < Z[0] || z > Z[1]) { z = topa(z, ...Z); if (abs(v) > .3) S.sonido.golpe({ tipo: 'madera', en: agarre, fuerza: .5 }); v = 0; } if (abs(v) < .06) v = 0; pon(z); return; } if (con('fichero') || S.capitan.modo === 'escala' || (t -= dt) > 0) return; t = .4; const p = S.capitan.pos; if (abs(p.z - m.position.z) < 2.6 || p.y > 1.5 || seVe(c.copy(agarre), 1.2)) return; const z = mezcla(...Z, Math.random()); if (abs(p.z - z) < 1.6 || abs(z - m.position.z) < 1 || seVe(c.set(agarre.x, 1.25, z), 1.2)) return; pon(z); t = 5; S.sonido.golpe({ tipo: 'madera', en: agarre, fuerza: .25 }); } };
}
/** La caja del fondo. Dentro hay otra caja. */
function laCaja(S, { est, T, luces, aqui }) {
  const M0 = lugar(SALAS.caja.x + CAJA.x, .012, CAJA.z, 0, .22), a = cajaCerrada(1, T.interroga), b = cajaCerrada(.74, T.interroga), z = 'caja', cuerpo = S.movil(a.cuerpo, { en: M0, zona: z, choca: true, id: 'caja' }), sol = [-1, 1].map(s => { const m = S.movil(a.solapa(s), { en: por(M0, lugar(...a.gozne(s))), zona: z, id: 'solapa' }); return { m, s, q: m.quaternion.clone() }; }), dentro = S.movil([...b.cuerpo, ...C.mueve(b.solapa(-1), ...b.gozne(-1)), ...C.mueve(b.solapa(1), ...b.gozne(1))], { en: por(M0, lugar(0, .016, 0, 0, -.1)), zona: z, id: 'otra-caja' }), g = new THREE.Quaternion(), X = V3(1, 0, 0), luz = S.luzViva({ x: M0.elements[12], y: .62, z: CAJA.z, color: '#ffdca8', fuerza: 0, alcance: 4 }); let k = est.caja ? 1 : 0, puesto = -1;
  const juntas = [cuerpo, ...sol.map(f => f.m), dentro].map(m => ({ m, p: m.position.clone(), q: m.quaternion.clone() })), c0 = V3(M0.elements[12], 0, CAJA.z), arriba = V3(0, 1, 0), gira = new THREE.Quaternion();
  const o = { cuerpo, dentro, punto: V3(M0.elements[12], .5, CAJA.z), libre: true, get abierta() { return !!est.caja; }, get k() { return k; }, /** Cerrada, se cambia de sitio (a tantos metros del suyo y con ese giro) cuando nadie la mira. Sin nada, vuelve. */ mueve(dx = 0, dz = 0, giro = 0) { gira.setFromAxisAngle(arriba, giro); for (const l of juntas) { l.m.position.copy(l.p).sub(c0).applyQuaternion(gira).add(c0); l.m.position.x += dx; l.m.position.z += dz; l.m.quaternion.copy(l.q).premultiply(gira); } o.punto.set(c0.x + dx, .5, c0.z + dz); }, abre() { if (est.caja) return; est.caja = true; S.guardar(); S.sonido.golpe({ tipo: 'tela', en: o.punto, fuerza: .7 }); S.sonido.campana({ hz: 523.3, fuerza: .1, dura: 4, en: o.punto }); S.emitir('caja', { abierta: true }); }, cierra() { if (!est.caja) return; est.caja = false; S.guardar(); S.sonido.golpe({ tipo: 'tela', en: o.punto, fuerza: .6 }); S.emitir('caja', { abierta: false }); }, paso(dt) { const q = est.caja ? 1 : 0; if (k !== q) { k = q > k ? min(1, k + dt / 1.5) : max(0, k - dt / 1.1); if (aqui() === 'caja') S.luces.poner('caja', k, 0); } if (puesto !== k) { puesto = k; const e = K.suave(0, 1, k); for (const f of sol) f.m.quaternion.copy(f.q).multiply(g.setFromAxisAngle(X, f.s * e * 2.5)); luz.fuerza = .28 * e; } } };
  S.usar({ id: 'caja', en: o.punto, radio: 1.6, tol: .5, texto: 'Abrir la caja', cuando: () => o.libre && !est.caja, hacer() { o.abre(); S.aviso('Dentro hay otra caja.'); } }); S.usar({ id: 'caja-cerrar', en: o.punto, radio: 1.5, tol: .45, texto: 'Volver a cerrarla', cuando: () => o.libre && est.caja && k >= 1, hacer: () => o.cierra() }); void luces; return o;
}
/** Todo lo demás que se toca. Nada hace falta. */
function cosas(S, { est, T, H }) {
  const di = (id, en, texto, frases, o = {}) => { const f = porTurnos(S, id, frases); if (en.isMatrix4) en = V3().setFromMatrixPosition(en); return S.usar({ id, en, radio: 1.5, texto, ...o, hacer() { S.sonido.golpe({ tipo: o.suena || 'tela', en, fuerza: .35 }); o.haz?.(); S.aviso(f()); S.emitir('toca', { id }); } }); };
  S.nota({ id: 'nota', en: por(base('rellano'), H.rellano.nota), zona: 'rellano', papel: { ancho: .15, alto: .2, color: '#f7efdc' }, titulo: 'Para quien se asome', texto: 'Aquí dentro todo es de sitios distintos, y se nota en las costuras.\n\nCuelga una bombilla y la sala se queda quieta. Lo que no tiene luz cambia de sitio en cuanto dejas de mirarlo. No es mala idea, es mala educación.\n\nEl carrete no se acaba. Yo tampoco lo entiendo.', firma: 'El Rodeo' });
  H.armario.bolsillos.forEach((p, i) => di('bolsillo-' + i, p, 'Mirar en el bolsillo', [['Medio caramelo. En el otro bolsillo, el otro medio.', 'Un pañuelo con las iniciales de otro pañuelo.'], ['Una entrada de cine. La película aún no se ha hecho.', 'Un bolsillo más pequeño. Dentro, arena de Carmesí.'], ['Unas llaves. Ponen «no son estas».', 'Nada. Pero muy bien doblado.']][i], { radio: 1.4 }));
  di('timbre', H.hotel.timbre, 'Tocar el timbre', ['No viene nadie. Está todo bien.', 'Alguien ha contestado con otro timbre.', 'Sigue sin venir nadie. Qué servicio.'], { suena: 'metal', haz: () => S.sonido.campana({ hz: 1568, fuerza: .12, dura: 1.8, en: H.hotel.timbre }) }); di('cuadro', H.hotel.cuadro, 'Mirar el cuadro', ['Un pasillo con alguien al fondo, de espaldas.', 'La figura del fondo lleva un carrete.', 'Ha encendido una bombilla. Es un cuadro atento.'], { radio: 1.7 }); di('zapatos', H.hotel.zapatos, 'Contar los zapatos', ['Cinco. Alguien ha salido a la pata coja, o casi.', 'Siguen siendo cinco. Uno está más limpio.'], { radio: 1.3 });
  est.burbujas ??= 63; S.usar({ id: 'burbujas', en: H.carton.burbujas, radio: 1.6, tol: .5, texto: 'Reventar una burbuja', cuando: () => est.burbujas > 0, hacer() { est.burbujas--; S.guardar(); S.sonido.golpe({ tipo: 'tela', en: H.carton.burbujas, fuerza: .7, hz: 3 }); S.sonido.tono?.({ hz: 700 + 300 * Math.random(), dura: .05, fuerza: .12 }); const n = est.burbujas; S.aviso(n === 62 ? 'Una menos. Quedan sesenta y dos.' : n ? `Quedan ${n}.` : 'No queda ninguna. Hacía falta alguien así.'); S.emitir('burbuja', { quedan: n }); } });
  di('ficha', H.fichero.ficha, 'Leer una ficha', ['«Norte: véase Arriba.»', '«Arriba: véase Depende.»', '«Depende: véase Norte.»', '«Silencio: solicitarlo en voz baja.»', '«Esta ficha: véase esta ficha.»'], { suena: 'madera' }); [['Vacío. La etiqueta pone «Cosas que no están».'], ['Un cajón de llaves de otros cajones.', 'Las llaves están ordenadas por ganas.'], ['Recetas de bizcocho. Falta la buena.']].forEach((f, i) => di('cajon-' + i, H.fichero.cajon[i], 'Abrir un cajón', f, { radio: 1.35, suena: 'madera' })); S.asiento({ id: 'taburete', en: { x: H.fichero.taburete.x, y: 0, z: H.fichero.taburete.z }, mira: H.fichero.mesa, texto: 'Sentarse a la mesa', alto: 1.12 });
  di('tarro', H.nevera.tarro, 'Mirar el tarro', ['Pepinillos. Uno ha saludado.', 'Ahora disimula.'], { suena: 'vidrio' }); di('pilas-frias', H.nevera.pilas, 'Mirar el hueco del huevo', ['Una pila. Alguien cree que en frío duran más.', 'Sigue fría. Algo es algo.'], { radio: 1.6 }); di('bocetos', H.caja.bocetos, 'Mirar los dibujos', ['Seis cosas que podría haber en la caja.', 'La de «¿Otra yo?» está dibujada con más cariño.', 'En la última hay una caja dentro de una caja. Quién sabe.'], { radio: 2 });
  const [x, y, z] = H.calcetines.otro; S.objeto({ id: 'otro-calcetin', partes: C.compacta(C.calcetin('#ecaabb', .16)), en: { x: SALAS.calcetines.x + x, y, z, rx: 1.2, ry: .6 }, zona: 'calcetines', texto: 'Coger el calcetín rosa', titulo: 'El otro', nota: 'En La Mecedora había uno igual, solo. Siempre estuvo aquí.' }); void round; void cos; void TAU;
}

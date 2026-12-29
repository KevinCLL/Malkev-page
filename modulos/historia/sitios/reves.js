// reves.js · El reverso de una hoja del Atlas (capítulo de Grulla). Un mundo de papel que se dobla con el capitán dentro.
// Todo vive en las medidas de la hoja (`mundo`): dar la vuelta por el borde gira ese grupo entero y nadie más se entera. Las cuentas, en reves/hoja.js; el dibujo, en reves/vista.js; lo que se hace, en reves/juego.js.
import * as THREE from 'three';
import { Hoja, NP, GRUESO, LLEGADA, CERRADO, TROZOS, PANEL, alcance } from './reves/hoja.js';
import { tejerSuelo, chocaTrozo } from './reves/suelo.js';
import { Vista, SOL } from './reves/vista.js';
import { crearJuego } from './reves/juego.js';
import { dibujar } from './reves/dibujos.js';
import { planear, decorar } from './reves/decorado.js';
import { ponerLibelula } from '../motor/libelula.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), LLEGA = { x: -8, s: 10 }, NAVE = { x: -14.6, s: 13, yaw: 0.35 }, HUECO = 2.1;
export const ficha = { id: 'reves', nombre: 'El reverso', clase: 'sitio', mundo: 'reves', gravedad: 0.9, entorno: 'propio', entrada: { x: 0, y: 0, z: 0, yaw: -0.06, pitch: 0.12 }, polvo: 0.4, fondo: -900, celda: 0, papel: 1024, sondas: 60, ventana: [-0.8, 0.1, 0.62] };

export async function construir(S) {
  const hoja = new Hoja({ ...LLEGADA }), mundo = new THREE.Group(), estado = S.estado.hoja ||= {}, plan = planear(S); mundo.name = 'hoja'; mundo.position.set(-LLEGA.x, -GRUESO, LLEGA.s); S.propio(mundo);
  S.zona('hoja', { nombre: '', caja: [[-900, -900, -900], [900, 900, 900]], eco: 0.08, exterior: true, reflejo: false });
  S.ambiente({ cielo: '#4a3f8c', suelo: '#ffcf96', fuerza: 0.3, minimo: 0.02 }); S.exposicion(1, 1); S.pieza(new THREE.BoxGeometry(0.1, 0.1, 0.1), 'papel', { en: { x: 0, y: -680, z: 0 }, choca: false, fino: 9 });
  // ——— el suelo que se pisa: once planchas que no se ven. Lo que sobresale (troncos y colinas) y las barandillas de las dos últimas van aparte, que al cerrar la hoja se quitan ———
  const choque = (g, id) => { const m = S.movil([[g, 'papel']], null, { choca: true, invisible: true, id }); m.matrixAutoUpdate = false; mundo.add(m); return m; }, trozos = TROZOS.map((_, i) => choque(chocaTrozo(i, { pared: i < PANEL.oreja ? 1.15 : 0 }), `trozo-${i}`)), estorbos = TROZOS.map((_, i) => { const g = chocaTrozo(i, { suelo: false, pared: 0, troncos: plan.troncos[i], colinas: plan.relieve[i] }); return g && Object.assign(choque(g, `estorbo-${i}`), { trozo: i }); }).filter(Boolean), [a0, a1] = alcance(248.9), bordes = [PANEL.oreja, PANEL.pico].map(i => choque(chocaTrozo(i, { suelo: false, vallas: i === PANEL.pico ? [[[a0, 248.9], [a1, 248.9], 1.15]] : [] }), `borde-${i}`));
  const pon = () => { hoja.calcula(); trozos.forEach((g, i) => { g.matrix.copy(hoja.M[i]); g.matrixWorldNeedsUpdate = true; }); estorbos.forEach(g => { g.matrix.copy(hoja.M[g.trozo]); g.matrixWorldNeedsUpdate = true; g.choca = !(J?.cierre > 0); }); bordes.forEach((g, i) => { g.matrix.copy(hoja.M[PANEL.oreja + i]); g.matrixWorldNeedsUpdate = true; g.choca = !J?.cerrada; }); }; let J = null, vista = null, D = null, deco = null; pon();
  const oyen = []; J = crearJuego({ S, hoja, mundo, trozos, pon, estado, avisa: (q, d) => { S.emitir(q, d); for (const f of oyen) f(q, d); } }); J.oyen = oyen;
  // ——— por dónde se da la vuelta ———
  const fin = (i, lado) => TROZOS[i].filter(p => TROZOS[i + 1].some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-4)).sort((a, b) => lado * (b[0] - a[0]))[0], vuelta = () => J.cara > 0 && !estado.vueltas ? 'Asomarse al borde' : 'Dar la vuelta';
  for (const [id, l] of [['loma', 1], ['loma-izquierda', -1]]) { const e = fin(PANEL.falda, l); J.paso({ id, trozo: PANEL.falda, en: () => [e[0] - l * 0.15, e[1] - l * 0.009], hacia: [l * 0.9982, l * 0.0599], cuando: () => Math.abs(hoja.e.loma) > 12, texto: vuelta }).solapa = true; }
  J.paso({ id: 'pico', trozo: PANEL.pico, en: () => [1.2, 258.3], hacia: [0, 1], texto: vuelta, radio: 3 });
  // ——— la Libélula, que va pegada a la hoja ———
  const nave = libelula(S, mundo, NAVE, () => J.cara > 0 && !J.ocupado);
  // ——— lo que se ve ———
  if (!S.horno) {
    vista = new Vista(S, hoja, mundo, { lado: S.calidad === 'bajo' ? 1024 : 2048 }); S.alAcabar(() => vista.dispose()); S.progreso(0.1, 'Sacando punta al lápiz'); D = await dibujar(S, vista); await S.respiro();
    S.propio(vista.cielo(), { cubre: true }); mundo.add(vista.suelo(tejerSuelo(plan).geometria())); const pag = vista.pagina(); S.propio(pag.m); J.hojaPagina = pag.pon; await S.respiro();
    deco = decorar(S, { hoja, mundo, vista, J, D, plan, pasos: Object.values(J.pasos).flatMap(P => { const [x, s] = P.en(); return [P.trozo, P.trozo + 1, P.trozo - 1].map(panel => ({ panel, x, s, r: HUECO })); }) }); alumbra(S, { hoja, mundo, vista, J });
  }
  const en = (i, x, s, y = GRUESO) => J.punto(i, x, s, y), puntos = { get llegada() { return en(PANEL.margen, LLEGA.x, LLEGA.s); }, get esquina() { return en(PANEL.margen, -2.2, 5.6); }, get balcon() { return en(PANEL.pico, 6, 254); }, get nave() { return nave.suelo(); } };
  return { puntos, piezas: { hoja, mundo, pon, trozos, bordes, CERRADO, juego: J, D, deco, vista, nave }, actualizar(dt) { J.calma = !!S.calma; J.paso_(dt); deco?.actualiza(dt); vista?.actualiza(); } };
}

/** La misma Libélula de siempre, pero que se mueve de una pieza: aquí el suelo gira y ella va pegada a él. */
function libelula(S, mundo, { x, s, yaw }, cuando) {
  const solidas = [], vidrio = [], topes = [], falsa = Object.assign(Object.create(S), { pieza: (g, m, op = {}) => { solidas.push([g, m, op.en]); }, cristal: (g, op = {}) => { vidrio.push([g, op, op.en]); }, choque: (g, op = {}) => { topes.push([g, 'goma', op.en]); }, salida: () => null,
    rotulo: o => { vidrio.push([new THREE.PlaneGeometry(o.ancho, o.alto), S.lamina(Math.round(o.ancho * 220), Math.round(o.alto * 220), (g, w, h) => { g.fillStyle = o.color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 ${h * 0.78}px "Exo 2", system-ui, sans-serif`; g.fillText(o.texto, w / 2, h / 2); }, { opacidad: 0.999, rugosidad: 0.8 }), o.en]); } });
  const r = ponerLibelula(falsa, { en: { x: 0, y: 0, z: 0 }, salida: false }), M = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, GRUESO, -s), pega = g => { g.matrixAutoUpdate = false; g.matrix.copy(M); mundo.add(g); return g; }, grupo = pega(S.movil(solidas, null, { id: 'libelula' })), alas = pega(S.movil(vidrio, null, { id: 'alas' })); pega(S.movil(topes, null, { choca: true, invisible: true, id: 'libelula-tope' }));
  const p = new THREE.Object3D(); p.position.copy(r.punto).applyMatrix4(M); mundo.add(p); const sal = S.salida({ en: p, radio: 2.4, texto: 'Subir a la Libélula', cuando }); return { grupo, alas, salida: sal, suelo: () => r.suelo.clone().applyMatrix4(M).applyMatrix4(mundo.matrix), centro: () => r.centro.clone().applyMatrix4(M).applyMatrix4(mundo.matrix) };
}
/** La luz de lo que se mueve (la Libélula, las sondas, el gato): la misma que alumbra el papel, vista desde donde están. */
function alumbra(S, { hoja, mundo, vista, J }) {
  const I = new THREE.Matrix4(), q = V(), n = V(), Y = V(), ejes = [V(1), V(-1), V(0, 1), V(0, -1), V(0, 0, 1), V(0, 0, -1)], u = vista.u;
  S.alumbra((p, amb, dir) => {
    I.copy(mundo.matrixWorld).invert(); q.copy(p).applyMatrix4(I); const a = hoja.donde(q, 9, 0), i = a ? a.i : J.aqui?.i ?? 0, cara = a ? (a.y < 0 ? -1 : 1) : J.cara, reb = u.uReb.value[i * 2 + (cara < 0 ? 1 : 0)], lejos = a ? Math.exp(-Math.abs(a.y) * 0.05) : 0.3; Y.setFromMatrixColumn(hoja.M[i], 1).multiplyScalar(cara);
    ejes.forEach((e, k) => { n.copy(e).transformDirection(I); const s = n.y * 0.5 + 0.5, c = s * s * (3 - 2 * s), b = 0.5 - 0.5 * n.dot(Y), d = Math.max(0, n.dot(SOL)) * (cara < 0 ? 1 : 0); for (const w of ['x', 'y', 'z']) amb[k][w] = (u.uDia.value[w] * (1 - c) + u.uNoche.value[w] * c) * 1.5 + reb[w] * b * b * 1.6 * lejos + u.uSolC.value[w] * d; });
    if (cara < 0) { n.copy(SOL).transformDirection(mundo.matrixWorld); dir.set(n.x, n.y, n.z, 0.75); } else { n.copy(Y).negate().transformDirection(mundo.matrixWorld); dir.set(n.x, n.y, n.z, 0.35); } return true;
  });
}

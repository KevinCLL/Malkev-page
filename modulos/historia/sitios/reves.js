// reves.js · El reverso de una hoja del Atlas (capítulo de Grulla). Un mundo de papel que se dobla con el capitán dentro.
import * as THREE from 'three';
import { Hoja, NP, GRUESO, LLEGADA, CERRADO, TROZOS, PANEL } from './reves/hoja.js';
import { tejerSuelo, chocaTrozo } from './reves/suelo.js';
import { Vista } from './reves/vista.js';
import { crearJuego } from './reves/juego.js';
import { dibujar } from './reves/dibujos.js';
import { planear, decorar } from './reves/decorado.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const LLEGA = { x: -8, s: 10 };
export const ficha = { id: 'reves', nombre: 'El reverso', clase: 'sitio', mundo: 'reves', gravedad: 0.9, entorno: 'propio', entrada: { x: 0, y: 0, z: 0, yaw: -0.06, pitch: 0.12 }, polvo: 0.5, fondo: -600, celda: 0, papel: 1024, sondas: 60 };

export async function construir(S) {
  const hoja = new Hoja({ ...LLEGADA }), mundo = new THREE.Group(); mundo.name = 'hoja'; mundo.position.set(-LLEGA.x, -GRUESO, LLEGA.s);
  S.zona('hoja', { nombre: '', caja: [[-900, -500, -900], [900, 500, 900]], eco: 0.1, exterior: true, reflejo: false });
  S.ambiente({ cielo: '#4a3f8c', suelo: '#ffcf96', fuerza: 0.3, minimo: 0.02 }); S.exposicion(1, 1); S.pieza(new THREE.BoxGeometry(0.1, 0.1, 0.1), 'papel', { en: { x: 0, y: -480, z: 0 }, choca: false, fino: 9 });
  const plan = planear(S), HUECO = 2.1; S.propio(mundo); const trozos = Array.from({ length: NP }, (_, i) => { const g = S.movil([[chocaTrozo(i, { troncos: plan.troncos[i] || [] }), 'papel']], null, { en: {}, choca: true, id: `trozo-${i}`, fino: 0 }); g.matrixAutoUpdate = false; mundo.add(g); return g; });
  let D = null; if (!S.horno) { const vista = new Vista(S, hoja, mundo); D = await dibujar(S, vista); S.propio(vista.cielo(), { cubre: true }); mundo.add(vista.suelo(tejerSuelo(plan).geometria())); mundo.userData.vista = vista; S.alAcabar(() => vista.dispose()); }
  const pon = () => { hoja.calcula(); trozos.forEach((g, i) => { g.matrix.copy(hoja.M[i]); g.matrixWorldNeedsUpdate = true; }); }, estado = S.estado.hoja ||= {}; pon();
  const J = crearJuego({ S, hoja, mundo, trozos, pon, estado, avisa: (q, d) => S.emitir(q, d) });
  const fin = (i, lado) => TROZOS[i].filter(p => TROZOS[i + 1].some(q => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-4)).sort((a, b) => lado * (b[0] - a[0]))[0];
  for (const [id, l] of [['loma', 1], ['loma-izquierda', -1]]) { const e = fin(PANEL.falda, l); J.paso({ id, trozo: PANEL.falda, en: () => [e[0] - l * 0.15, e[1] - l * 0.009], hacia: [l * 0.9982, l * 0.0599], cuando: () => Math.abs(hoja.e.loma) > 12, texto: () => estado.pasos ? 'Dar la vuelta' : 'Asomarse al borde' }); }
  J.paso({ id: 'pico', trozo: PANEL.pico, en: () => [1.2, 258.3], hacia: [0, 1], texto: () => 'Dar la vuelta', radio: 3 });
  const deco = S.horno ? null : decorar(S, { hoja, mundo, vista: mundo.userData.vista, J, D, plan, pasos: Object.values(J.pasos).flatMap(P => { const [x, s] = P.en(); return [P.trozo, P.trozo + 1, P.trozo - 1].map(panel => ({ panel, x, s, r: HUECO })); }) });
  let tapados = false;
  return { puntos: {}, piezas: { hoja, mundo, pon, trozos, CERRADO, juego: J, D, deco }, actualizar(dt) { if (!tapados) { tapados = true; for (const g of [...trozos, J.tabla]) for (const h of g.children) if (h.userData.delMotor) h.visible = false; } J.paso_(dt); deco?.actualiza(dt); mundo.userData.vista?.actualiza(); } };
}

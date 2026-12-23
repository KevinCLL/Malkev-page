// Banco del HUD y del sonido del traje con datos SINTÉTICOS que recorren todas las fases.
// URL: hud.html?escena=despresurizando|exterior|oxigeno|cable|ayuda|control|auto&touch=1
// Desde la consola / snap.js: __demo.escena('exterior'), __demo.avanza(2), __demo.sonido() (tras un clic)
import * as THREE from 'three';
import { crearBanco } from './banco.js';
import { createHUD } from '../modulos/paseo-espacial/hud.js';
import { createAudio } from '../modulos/paseo-espacial/sonido.js';

const q = new URLSearchParams(location.search);
const capa = document.getElementById('capa');
const B = await crearBanco({ casco: 'stub', calidad: q.get('calidad') || 'media', bloom: q.get('bloom') !== '0' });
capa.appendChild(B.renderer.domElement);
B.controls && (B.controls.enabled = q.get('orbita') === '1');

const hull = B.hull, A = hull.anchors;
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Cámara: flotando a unos metros de la compuerta, algo ladeada (para ver la actitud y marcadores dentro y fuera)
function camExterior() {
  const c = A.hatch.center;
  B.camera.position.set(c.x + 1.6, c.y + 1.2, c.z + 6.5);
  B.camera.up.set(0.16, 1, 0).normalize();
  B.camera.lookAt(c.x - 1.4, c.y + 0.2, c.z);
  B.camera.updateMatrixWorld();
}
function camDentro() {
  const h = A.hatch;
  B.camera.position.copy(h.inside).add(V(0.4, 0.2, -1.2));
  B.camera.up.set(0, 1, 0);
  B.camera.lookAt(h.center.x, h.center.y, h.center.z);
  B.camera.updateMatrixWorld();
}

const touch = q.get('touch') === '1' ? true : q.get('touch') === '0' ? false : 'auto';
const hud = createHUD({ container: capa, opts: { touch, onRequestLock: () => { hud.setLocked(true); hud.toast('Control del traje activado'); } } });
hud.onExit(() => hud.toast('Volviendo a la nave…'));
let audio = null;

const tasks = {
  phase: 'exterior', pressure: 0, prompt: null, carrying: null, arc: 0,
  list: [
    { id: 'salida', tipo: 'esclusa', titulo: 'Salir por la esclusa', detalle: '', estado: 'hecha', progreso: 1 },
    { id: 'soldadura-1', tipo: 'soldar', titulo: 'Soldar la fisura de estribor', detalle: A.welds[0].zona, estado: 'activa', progreso: 0.42 },
    { id: 'soldadura-2', tipo: 'soldar', titulo: 'Soldar la fisura dorsal', detalle: A.welds[1].zona, estado: 'pendiente', progreso: 0 },
    { id: 'modulo', tipo: 'modulo', titulo: 'Cambiar el módulo de sensores', detalle: 'Recoge el repuesto en la taquilla y llévalo al mástil dorsal', estado: 'pendiente', progreso: 0 },
    { id: 'regreso', tipo: 'esclusa', titulo: 'Volver a la esclusa', detalle: '', estado: 'pendiente', progreso: 0 },
  ],
  markers: [
    { id: 'soldadura-1', position: A.welds[0].position, label: 'Fisura', kind: 'tarea', done: false },
    { id: 'soldadura-2', position: A.welds[1].position, label: 'Fisura dorsal', kind: 'tarea', done: false },
    { id: 'modulo', position: A.sensor.position, label: 'Módulo de sensores', kind: 'tarea', done: false },
    { id: 'taquilla', position: A.locker.position, label: 'Taquilla', kind: 'taquilla', done: false },
    { id: 'esclusa', position: A.hatch.center, label: 'Esclusa', kind: 'esclusa', done: false },
    { id: 'popa', position: V(-6, 1.5, 12), label: 'Toberas de popa', kind: 'tarea', done: false },
  ],
};
const eva = {
  position: V(), velocity: V(), quaternion: new THREE.Quaternion(), speed: 0.42, oxygen: 0.83, oxygenTime: 996, fuel: 0.71,
  thrust: V(), tether: { length: 12.4, max: 90, tension: 0.14, anchor: A.hatch.tetherPoint, points: [] },
  grab: null, view: 'casco', lamp: true, assist: true, bump: 0, braking: false, reeling: false, distHatch: 6.8, inside: false,
};
const data = { eva, tasks, camera: B.camera, ubicacion: 'Órbita alta de Thalassa' };

let modo = 'auto', tAuto = 0;
const escenas = {
  despresurizando() {
    camDentro();
    Object.assign(tasks, { phase: 'despresurizando', pressure: 54.2, prompt: null, carrying: null });
    tasks.list[0].estado = 'activa'; tasks.list[0].progreso = 0.46; tasks.list[1].estado = 'pendiente'; tasks.list[1].progreso = 0;
    Object.assign(eva, { inside: true, oxygen: 1, oxygenTime: 1200, fuel: 1, speed: 0, distHatch: 1.5, lamp: false, grab: null, reeling: false });
    eva.tether.length = 0.8; eva.tether.tension = 0;
    hud.message('Iniciando ciclo de la esclusa. Despresurizando: quédate junto a la compuerta.', { de: 'Ordenador' });
  },
  exterior() {
    camExterior();
    Object.assign(tasks, { phase: 'exterior', pressure: 0, prompt: { texto: 'Mantén E para soldar', progreso: 0.62 }, carrying: null });
    tasks.list[0].estado = 'hecha'; tasks.list[0].progreso = 1; tasks.list[1].estado = 'activa'; tasks.list[1].progreso = 0.62;
    Object.assign(eva, { inside: false, oxygen: 0.83, oxygenTime: 996, fuel: 0.71, speed: 0.42, distHatch: 6.8, lamp: true, grab: { railId: 'r1' }, reeling: false, assist: true });
    eva.tether.length = 12.4; eva.tether.tension = 0.14;
    hud.message('Buen trabajo. La fisura de estribor se ve desde el puente: suelda despacio, sin prisa.', { de: 'Puente' });
  },
  oxigeno() {
    escenas.exterior();
    Object.assign(eva, { oxygen: 0.12, oxygenTime: 144, fuel: 0.18, grab: null, speed: 1.27, distHatch: 31.5 });
    eva.tether.length = 33.0; eva.tether.tension = 0.37;
    tasks.prompt = null;
    hud.message('Tu reserva de oxígeno baja. Vuelve a la esclusa; las fisuras pueden esperar.', { de: 'Ordenador' });
    hud.toast('Fisura de estribor sellada');
  },
  cable() {
    escenas.exterior();
    Object.assign(eva, { oxygen: 0.31, oxygenTime: 372, fuel: 0, grab: null, speed: 0.08, distHatch: 88.1, reeling: true, assist: false, view: 'exterior' });
    eva.tether.length = 89.6; eva.tether.tension = 0.97;
    tasks.prompt = { texto: 'Mantén R para recoger el cable', progreso: null };
    tasks.carrying = 'modulo-nuevo';
  },
  ayuda() { escenas.exterior(); hud.setHelp(true); },
  control() { escenas.exterior(); tasks.prompt = null; hud.setLocked(false); },
};
function escena(n) {
  modo = n; hud.setHelp(false); hud.setLocked(true);
  escenas[n]?.();
  return n;
}
// línea de tiempo automática: ciclo → exterior → oxígeno → cable → presurizando
function auto(dt) {
  tAuto += dt;
  const T = tAuto % 60;
  if (T < 12) {
    if (tasks.phase !== 'despresurizando') { escenas.despresurizando(); tasks.pressure = 101.3; }
    tasks.pressure = Math.max(0, 101.3 * (1 - T / 10));
    tasks.list[0].progreso = Math.min(1, T / 12);
  } else if (T < 30) {
    if (tasks.phase !== 'exterior') { escenas.exterior(); tasks.list[1].progreso = 0; }
    const k = (T - 12) / 18;
    tasks.prompt = { texto: 'Mantén E para soldar', progreso: k < 0.15 ? null : Math.min(1, (k - 0.15) / 0.7) };
    tasks.list[1].progreso = tasks.prompt.progreso ?? 0;
    if (k > 0.86 && tasks.list[1].estado !== 'hecha') { tasks.list[1].estado = 'hecha'; tasks.list[2].estado = 'activa'; tasks.markers[0].done = true; tasks.prompt = null; hud.toast('Fisura de estribor sellada'); }
    if (k > 0.86) tasks.prompt = null;
    eva.oxygen = 0.83 - k * 0.2; eva.oxygenTime = eva.oxygen * 1200;
    eva.speed = 0.3 + Math.sin(T) * 0.2;
    B.camera.rotateZ(dt * 0.05); B.camera.rotateY(Math.sin(T * 0.4) * dt * 0.08);
  } else if (T < 42) {
    const k = (T - 30) / 12;
    tasks.prompt = null; eva.grab = null;
    eva.oxygen = 0.3 - k * 0.2; eva.oxygenTime = eva.oxygen * 1200; eva.fuel = Math.max(0, 0.2 - k * 0.25);
    eva.tether.length = 40 + k * 50; eva.tether.tension = eva.tether.length / 90; eva.distHatch = eva.tether.length - 1;
    B.camera.rotateY(dt * 0.12);
  } else {
    if (tasks.phase !== 'presurizando') { camDentro(); Object.assign(tasks, { phase: 'presurizando', prompt: null }); eva.inside = true; hud.message('Compuerta cerrada. Presurizando la esclusa.', { de: 'Ordenador' }); }
    tasks.pressure = Math.min(101.3, 101.3 * (T - 42) / 14);
    eva.oxygen = 1; eva.oxygenTime = 1200; eva.fuel = 1; eva.tether.length = 0.5; eva.tether.tension = 0;
  }
}

const sFrom = new THREE.Vector3();
B.onFrame((dt) => {
  if (modo === 'auto') auto(dt);
  eva.quaternion.copy(B.camera.quaternion);
  eva.position.copy(B.camera.position);
  hud.update(dt, data);
  audio?.update(dt, { thrust: eva.thrust, exertion: tasks.prompt?.progreso != null ? 0.6 : 0.2, oxygen: eva.oxygen, pressure: tasks.pressure / 101.3, welding: tasks.prompt?.progreso != null ? 1 : 0, reeling: eva.reeling ? 1 : 0, tension: eva.tether.tension });
});

window.__demo = {
  hud, data, escena,
  avanza(s = 1) { const n = Math.ceil(s / 0.05); for (let i = 0; i < n; i++) hud.update(0.05, data); return s; },
  sonido() { audio = audio || createAudio({}); return audio.resume().then(() => 'ok'); },
  get audio() { return audio; },
};
addEventListener('keydown', e => {
  if (e.code === 'KeyH') hud.toggleHelp();
  if (e.code === 'KeyM' && audio) audio.setMuted(!audio.muted);
  if (e.code === 'Digit1') audio?.cue('radio'); if (e.code === 'Digit2') audio?.cue('completado'); if (e.code === 'Digit3') audio?.cue('alarma');
  if (e.code === 'Digit4') audio?.cue('escotilla'); if (e.code === 'Digit5') audio?.cue('agarre'); if (e.code === 'Digit6') audio?.cue('golpe');
});
addEventListener('pointerdown', () => { __demo.sonido(); }, { once: true });

escena(q.get('escena') || 'auto');
if (modo === 'auto') modo = 'auto';
__demo.avanza(+(q.get('avanza') || 0));
window.__hudListo = true;

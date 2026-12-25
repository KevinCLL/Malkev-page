// Paseo espacial por el exterior de La Malkevnia (Three.js 0.160).
// Sales por la esclusa con el traje, te mueves en gravedad cero con propulsores (con inercia), cable de
// seguridad y asideros, reparas el casco (soldar fisuras y cambiar el módulo de sensores) y vuelves.
//
//   import { preparar, update, dispose, buildHull } from './paseo-espacial.js';
//   const paseo = await preparar(renderer, scene, camera, { layout, onReturn });   // se monta por partes, sin parar la página
//   // cada frame: update(dt)   ·   al salir: dispose()
// (`init`, con los mismos argumentos, lo monta de una vez y devuelve la instancia; la página se para mientras.)
//
// Todo en el sistema de la nave: metros, +X proa, +Y arriba, +Z estribor, suelo de la cubierta en y = 0.
import * as THREE from 'three';
import { buildHull, buildHatchDoor, tallarCasco } from './casco.js';
import { buildAirlockRoom, tallarEsclusa } from './esclusa.js';
import { prepararEVA, tallarTraje } from './traje.js';
import { prepararTareas } from './tareas.js';
import { createHUD } from './hud.js';
import { createAudio } from './sonido.js';
import { createEnvironment, prepararEntorno, SUN_DIR } from './entorno.js';
import { liberarCompartido, ruidoPrevio } from './cielo.js';
import { adelanto, densidad, deUnaVez, letras, marca, porTandas } from './ritmo.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export { buildHull, buildHatchDoor, buildAirlockRoom, SUN_DIR, liberarCompartido, densidad };

/** Plano de la nave por defecto (copia del layout.json de 67,5 m del hilo de la nave, sin spawns). */
export const LAYOUT_POR_DEFECTO = {"units":"metros","tile":1.5,"ship":{"x":0,"z":0,"width":67.5,"depth":24.0,"height":3.0,"doorHeight":2.3},"rooms":[{"id":"pasillo","name":"Pasillo central","x":10.5,"z":10.5,"width":43.5,"depth":3.0},{"id":"maquinas","name":"Sala de máquinas","x":1.5,"z":1.5,"width":9.0,"depth":21.0},{"id":"recreativa","name":"Sala recreativa","x":12.0,"z":1.5,"width":9.0,"depth":7.5},{"id":"proyeccion","name":"Sala de proyección","x":22.5,"z":1.5,"width":9.0,"depth":7.5},{"id":"bitacora","name":"Bitácora","x":33.0,"z":1.5,"width":9.0,"depth":7.5},{"id":"juegos","name":"Sala de juegos","x":12.0,"z":15.0,"width":9.0,"depth":7.5},{"id":"biblioteca","name":"Biblioteca","x":22.5,"z":15.0,"width":9.0,"depth":7.5},{"id":"ordenador","name":"Ordenador de a bordo","x":33.0,"z":15.0,"width":9.0,"depth":7.5},{"id":"camarote","name":"Camarote del capitán","x":43.5,"z":1.5,"width":9.0,"depth":7.5},{"id":"esclusa","name":"Esclusa","x":43.5,"z":15.0,"width":9.0,"depth":7.5},{"id":"puente","name":"Puente de mando","x":54.0,"z":1.5,"width":12.0,"depth":21.0}],"doors":[{"between":["maquinas","pasillo"],"x":10.5,"z":10.5,"width":1.5,"depth":3.0},{"between":["pasillo","puente"],"x":52.5,"z":10.5,"width":1.5,"depth":3.0},{"between":["recreativa","pasillo"],"x":15.0,"z":9.0,"width":3.0,"depth":1.5},{"between":["proyeccion","pasillo"],"x":25.5,"z":9.0,"width":3.0,"depth":1.5},{"between":["bitacora","pasillo"],"x":36.0,"z":9.0,"width":3.0,"depth":1.5},{"between":["pasillo","juegos"],"x":15.0,"z":13.5,"width":3.0,"depth":1.5},{"between":["pasillo","biblioteca"],"x":25.5,"z":13.5,"width":3.0,"depth":1.5},{"between":["pasillo","ordenador"],"x":36.0,"z":13.5,"width":3.0,"depth":1.5},{"between":["camarote","pasillo"],"x":46.5,"z":9.0,"width":3.0,"depth":1.5},{"between":["pasillo","esclusa"],"x":46.5,"z":13.5,"width":3.0,"depth":1.5}],"windowList":[{"room":"puente","cara":"+x","x0":66.0,"x1":67.5,"z0":1.5,"z1":22.5,"y0":0.8,"y1":2.65},{"room":"puente","cara":"-z","x0":55.5,"x1":64.5,"z0":0.0,"z1":1.5,"y0":0.8,"y1":2.65},{"room":"puente","cara":"+z","x0":55.5,"x1":64.5,"z0":22.5,"z1":24.0,"y0":0.8,"y1":2.65},{"room":"recreativa","cara":"-z","x0":13.5,"x1":19.5,"z0":0.0,"z1":1.5,"y0":0.8,"y1":2.65},{"room":"biblioteca","cara":"+z","x0":24.0,"x1":30.0,"z0":22.5,"z1":24.0,"y0":0.8,"y1":2.65}],"skylight":{"room":"puente","x0":56.5,"x1":64.0,"z0":8.5,"z1":15.5,"y":3.0},"hatches":[{"room":"esclusa","x":48.0,"z":22.5,"facing":"+z","width":2.0,"height":2.3}]};

/** Dónde dejar al jugador en la nave al volver: dentro de la esclusa, a 2 m de la compuerta, mirando hacia dentro. */
export function puntoDeRegreso(layout = LAYOUT_POR_DEFECTO) {
  const h = (layout.hatches || [])[0] || LAYOUT_POR_DEFECTO.hatches[0];
  const f = h.facing || '+z';
  const dx = f === '+x' ? -2 : f === '-x' ? 2 : 0, dz = f === '+z' ? -2 : f === '-z' ? 2 : 0;
  // yaw = 0 mira a −Z; yaw = −π/2 mira a +X. Miramos hacia dentro (en contra de la normal de la compuerta).
  const yaw = f === '+z' ? 0 : f === '-z' ? Math.PI : f === '+x' ? Math.PI / 2 : -Math.PI / 2;
  return { x: h.x + dx, z: h.z + dz, yaw };
}

const tactil = () => !!matchMedia?.('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia?.('(hover: hover)').matches);
const calidadPorDefecto = () => (tactil() ? 'media' : 'alta');

class Paseo {
  constructor(renderer, scene, camera, opts = {}) {
    this.renderer = renderer; this.scene = scene; this.camera = camera; this.opts = opts;
    this.calidad = opts.calidad || calidadPorDefecto();
    this.layout = opts.layout || LAYOUT_POR_DEFECTO;
    this.t = 0; this.terminado = false; this.disposed = false;
    const container = this.container = opts.container || renderer.domElement.parentElement || document.body;

    // ---------- estado que tocamos y devolvemos al salir
    this._antes = {
      toneMapping: renderer.toneMapping, exposure: renderer.toneMappingExposure, colorSpace: renderer.outputColorSpace,
      shadow: renderer.shadowMap.enabled, shadowType: renderer.shadowMap.type, autoClear: renderer.autoClear,
      clearColor: renderer.getClearColor(new THREE.Color()), clearAlpha: renderer.getClearAlpha(),
      background: scene.background, environment: scene.environment, fog: scene.fog,
      fov: camera.fov, near: camera.near, far: camera.far, camParent: camera.parent,
    };
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = opts.exposicion ?? 0.80;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = this.calidad !== 'baja';
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene.background = null; scene.fog = null;
    camera.fov = 70; camera.near = 0.05; camera.far = 6000; camera.updateProjectionMatrix();

    this._offs = []; this._puede = this.listo = false;
  }

  /** Monta todas las piezas, por partes. Los programas se van pidiendo según llega cada una, para que la tarjeta los prepare mientras se modela lo demás. */
  *montar() {
    const { renderer, scene, camera, opts, container, calidad, layout } = this, sol = opts.sunDir || SUN_DIR, previo = opts.previo || adelantar({ ...opts, calidad, layout }), touch = opts.movil !== false && tactil();
    const visor = () => { this.hud = createHUD({ container, opts: { onRequestLock: () => this.capturar(), touch, onToggle: k => this._conmutar(k) } }); this.hud.sinPintar(true); };
    if (opts.telon !== false) { visor(); this.hud.espera('Preparando el traje…'); yield; }   // hasta el primer fotograma, el visor en negro
    const env = this.env = yield* prepararEntorno(renderer, scene, camera, { calidad, planeta: opts.planeta, universoUrl: opts.universoUrl, sunDir: opts.sunDir, resolucion: opts.resolucion, adaptar: opts.adaptar, luces: { SpotLight: calidad === 'baja' ? 1 : 2, PointLight: 3 }, alCompilar: () => this.hud?.sinPintar(false) });
    marca('entorno'); yield;
    this.hull = yield* previo.casco.acaba();
    env.casco(this.hull); scene.add(this.hull.object); yield* env.adelanta(this.hull.object); marca('casco');
    this.room = yield* previo.sala.acaba();
    scene.add(this.room.object); yield* env.adelanta(this.room.object); marca('esclusa');
    this.eva = yield* prepararEVA({ scene, camera, dom: renderer.domElement, container, hull: this.hull,
      opts: { piezas: previo.traje, sunDir: sol, tether: { max: opts.cable ?? 90 }, oxygen: opts.oxigeno ?? 1200, calidad, movil: opts.movil ?? 'auto', invertY: !!opts.invertirY } });
    const h = this.hull.anchors.hatch;
    this.eva.teleport(h.inside.clone(), h.center.clone());
    marca('traje'); yield;
    this.tasks = yield* prepararTareas({ scene, camera, hull: this.hull, room: this.room, eva: this.eva, opts: { calidad, listo: () => this.listo } });
    marca('tareas'); yield;
    if (!this.hud) { visor(); yield; }
    this.audio = createAudio({ context: opts.audio?.context, destination: opts.audio?.destination, opts: { muted: opts.audio?.muted, musica: opts.audio?.musica } });
    yield;

    // ---------- avisos entre piezas
    const offs = this._offs;
    offs.push(this.tasks.on('mensaje', m => this.hud.message(m.texto, { de: m.de, ms: m.ms })));
    offs.push(this.tasks.on('sonido', s => this.audio.cue(s.nombre)));
    offs.push(this.tasks.on('tarea', d => { this.hud.toast(`Hecho: ${d.titulo}`); this.audio.cue('completado'); opts.onTarea?.(d); }));
    offs.push(this.tasks.on('fase', d => { if (d.phase === 'exterior') this.hud.guia(16000); opts.onFase?.(d.phase); }));
    offs.push(this.tasks.on('regreso', r => this._regreso(r)));
    offs.push(this.eva.on('bump', d => { if ((d?.fuerza ?? 0.3) > 0.12) this.audio.cue('golpe'); }));
    offs.push(this.eva.on('grab', () => this.audio.cue('agarre')));
    offs.push(this.eva.on('limite', () => this.audio.cue('alarma')));
    offs.push(this.eva.on('cable', d => { this.audio.cue('clic'); if (this.tasks.phase === 'fuera') this.hud.message(d?.enganchado ? 'Cable de seguridad enganchado a la anilla.' : 'Cable de seguridad suelto.', { de: 'Traje', ms: 3200 }); }));
    offs.push(this.eva.on('sinAsidero', () => this.hud.message('No hay ningún asidero al alcance. Acércate a una barra amarilla.', { de: 'Traje', ms: 3200 })));
    offs.push(this.eva.on('sinPropulsor', () => this.hud.message('Propulsor agotado. Muévete por los asideros o recoge el cable con ' + (this.eva.input?.touch ? '«Cable».' : 'R.'), { de: 'Traje' })));
    offs.push(this.eva.on('oxigenoBajo', () => { this.audio.cue('alarma'); this.hud.message('Oxígeno por debajo del 15 %. Vuelve a la esclusa.', { de: 'Traje' }); }));
    this.hud.onExit(() => this.salir());

    // ---------- teclado propio del modo (el del traje lo lleva traje.js)
    this._onKey = e => {
      if (e.ctrlKey || e.metaKey || e.altKey || /input|textarea|select/i.test(e.target?.tagName || '')) return;
      if (e.code === 'KeyH' && !e.repeat) { this.hud.toggleHelp(); }
      else if (e.code === 'Escape' && !this._capturado()) { this.salir(); }
    };
    this._onLock = () => this.hud.setLocked(this._capturado() || !!this.eva.input?.touch || !!this._libre);
    this._onGesture = () => { this.audio.resume?.(); };
    addEventListener('keydown', this._onKey);
    document.addEventListener('pointerlockchange', this._onLock);
    addEventListener('pointerdown', this._onGesture, true);
    addEventListener('keydown', this._onGesture, true);
    this._onLock(); marca('montado');

    // lo que falta: que la tarjeta acabe de preparar los programas, estrenarlos a oscuras y un primer fotograma entero
    this.compilado = env.compilar().then(async () => {
      if (this.disposed) return; this.tasks.startExit(); this._puede = true; this.update(0);
      await env.turno(); marca('primer fotograma'); if (!this.disposed && opts.telon !== false) this.hud.espera(null);
    });
    this.ready = Promise.all([env.ready.catch(() => false), this.compilado]).then(([v]) => { this.listo = true; return v; });
    return this;
  }

  /** Conmutadores del visor (con ratón o con el dedo; en teclado los lleva traje.js). */
  _conmutar(k) {
    const e = this.eva, s = e.state;
    if (k === 'linterna') e.setLamp(!s.lamp); else if (k === 'camara') e.setView(s.view === 'casco' ? 'exterior' : 'casco'); else s.assist = !s.assist;
    this.audio.cue('clic');
  }

  _capturado() { return document.pointerLockElement === this.renderer.domElement; }
  /** Captura el ratón (llámalo desde un clic). Si el navegador o el visor no lo permiten, se mira arrastrando. */
  capturar() {
    this.audio.resume?.(); if (this.eva.input?.touch || this._capturado()) return;
    const lienzo = this.renderer.domElement; let visto = false;
    const suelta = () => document.removeEventListener('pointerlockerror', falla);
    const falla = e => {
      suelta(); if (visto || this.disposed || this._capturado()) return; visto = true;
      this._fallos = (this._fallos || 0) + 1;   // el primero puede ser solo que acabas de soltarlo con Esc
      if (this._fallos > 1 || !lienzo.requestPointerLock || /sandbox|allow-pointer-lock|not supported/i.test(e?.message || '')) { this._libre = true; this._onLock(); this.hud.toast('Mantén pulsado y arrastra para mirar', { ms: 5000 }); }
    };
    if (!lienzo.requestPointerLock) return falla();
    document.addEventListener('pointerlockerror', falla);
    try { const p = lienzo.requestPointerLock(); if (p?.then) p.then(() => { suelta(); this._fallos = 0; this._libre = false; }, falla); else setTimeout(suelta, 2500); } catch (e) { falla(e); }
  }

  /** Vuelta rápida (botón «Volver a la nave» o Esc): cierra, presuriza y avisa. */
  salir() { if (!this.terminado) this.tasks.requestReturn(); }

  _regreso(r) {
    if (this.terminado) return; this.terminado = true;
    if (this._capturado()) document.exitPointerLock();
    const p = puntoDeRegreso(this.layout);
    this.opts.onReturn?.({ ...r, ...p });
  }

  get estado() {
    return { fase: this.tasks.phase, tareas: this.tasks.list.map(t => ({ id: t.id, titulo: t.titulo, estado: t.estado })), oxigeno: this.eva.state.oxygen, terminado: this.terminado };
  }

  update(dt = 1 / 60) {
    if (this.disposed || !this._puede) return;
    dt = Math.min(Math.max(dt, 0), 0.05); this.t += dt;
    const { eva, tasks, hull, room, env, hud, audio, camera } = this;
    eva.update(dt);
    tasks.update(dt, this.t);
    room.update?.(dt, this.t);
    hull.update?.(dt, this.t, camera);
    const s = eva.state;
    const visor = (tasks.arc || 0) > 0.05 && s.view === 'casco' ? 1 : 0;
    env.update(dt, this.t, { dentro: s.inside && s.view === 'casco', visor });
    const ubicacion = env.planetInfo?.nombre ? `Órbita alta de ${env.planetInfo.nombre}` : 'Órbita alta';
    hud.update(dt, { eva: s, tasks, camera, markers: tasks.markers, ubicacion, visor });
    const empuje = Math.min(1, s.thrust ? s.thrust.length() : 0);
    audio.update(dt, {
      thrust: empuje, exertion: Math.min(1, empuje * 0.6 + (s.grab ? 0.35 : 0) + (tasks.arc || 0) * 0.3),
      oxygen: s.oxygen, pressure: (tasks.pressure ?? 0) / 101.3, welding: tasks.arc || 0, reeling: !!s.reeling, tension: s.tether?.tension || 0,
    });
    if (this.opts.render !== false) env.render();
  }

  dispose() {
    if (this.disposed) return; this.disposed = true;
    removeEventListener('keydown', this._onKey);
    document.removeEventListener('pointerlockchange', this._onLock);
    removeEventListener('pointerdown', this._onGesture, true);
    removeEventListener('keydown', this._onGesture, true);
    if (this._capturado()) document.exitPointerLock();
    this._offs?.forEach(off => { try { off?.(); } catch {} });
    for (const k of ['tasks', 'eva', 'hud', 'audio', 'room', 'hull', 'env']) { try { this[k]?.dispose?.(); } catch (e) { console.warn('[paseo] dispose', k, e); } }
    const { renderer: r, scene: s, camera: c, _antes: a } = this;
    for (const x of [this.hull, this.room]) if (x) s.remove(x.object);
    r.toneMapping = a.toneMapping; r.toneMappingExposure = a.exposure; r.outputColorSpace = a.colorSpace;
    r.shadowMap.enabled = a.shadow; r.shadowMap.type = a.shadowType; r.autoClear = a.autoClear; r.setClearColor(a.clearColor, a.clearAlpha);
    s.background = a.background; s.environment = a.environment; s.fog = a.fog;
    c.fov = a.fov; c.near = a.near; c.far = a.far; c.updateProjectionMatrix();
    if (c.parent !== a.camParent) { c.parent?.remove(c); a.camParent?.add(c); }
  }
}

/**
 * Lo del paseo que no necesita a la tarjeta: el casco, la esclusa, el traje y el ruido del cielo. Se puede ir haciendo antes de salir, en ratos libres, con `avanza(hasta)`, y dárselo
 * a `preparar` en `opts.previo`, acabado o a medias. Vale para una sola salida. Las opciones, las mismas: calidad, layout, ventanas, pintura y sunDir.
 */
export function adelantar({ calidad = calidadPorDefecto(), layout = LAYOUT_POR_DEFECTO, ventanas, pintura, sunDir } = {}) {
  const casco = adelanto(tallarCasco(layout, { calidad, ventanas: ventanas || 'interior', pintura, sol: sunDir || SUN_DIR })), sala = adelanto(tallarEsclusa(layout, { paredes: true, luces: true, calidad })), traje = adelanto(tallarTraje(calidad));
  return { casco, sala, traje, avanza: hasta => casco.avanza(hasta) && sala.avanza(hasta) && traje.avanza(hasta) && ruidoPrevio().avanza(hasta) };
}

let actual = null;
function nuevo(...cosas) { if (actual && !actual.disposed) actual.dispose(); return actual = new Paseo(...cosas); }
/** Arranca el paseo en `scene` (vacía o no) con `renderer` y `camera` del anfitrión. Lo monta de una vez y devuelve la instancia; `compilado` avisa de cuándo empieza a pintar. */
export function init(renderer, scene, camera, opts = {}) { return deUnaVez(nuevo(renderer, scene, camera, opts).montar()); }
/**
 * Lo mismo sin parar la página: se resuelve con la instancia cuando está montada, con todo preparado en la tarjeta y el primer fotograma hecho.
 * Si `opts.vivo()` deja de ser cierto mientras tanto, lo suelta todo y se resuelve con null. `opts.telon: false` quita la pantalla negra del visor si ya tapa el anfitrión.
 */
export async function preparar(renderer, scene, camera, opts = {}) {
  const p = nuevo(renderer, scene, camera, opts), vivo = () => !p.disposed && (opts.vivo ? opts.vivo() : true);
  try { await letras(); if (vivo() && await porTandas(p.montar(), { ms: 6, vivo })) await p.compilado; if (vivo()) return p; } catch (e) { p.dispose(); throw e; }
  p.dispose(); return null;
}
/** Un paso: simula y renderiza (salvo `opts.render === false`). */
export function update(dt) { actual?.update(dt); }
/** Libera todo y devuelve renderer, escena y cámara como estaban. */
export function dispose() { actual?.dispose(); actual = null; }

/**
 * Mirador: la nave vista desde fuera, sin traje (pantalla de título, cinemáticas, «ver el exterior»).
 * crearMirador(renderer, scene, camera, { layout, calidad, planeta, interactivo, encuadre }) → { compilado, ready, update(dt), setInteractivo(b), setEncuadre(x, y), dispose() }
 * encuadre [x, y]: hacia dónde se aparta la nave del centro de la pantalla (−1…1), para dejar sitio a un panel.
 * Sin interacción, la cámara orbita despacio alrededor de la nave; con `interactivo` se maneja con el ratón o el dedo.
 */
export function crearMirador(renderer, scene, camera, opts = {}) {
  const calidad = opts.calidad || calidadPorDefecto();
  const layout = opts.layout || LAYOUT_POR_DEFECTO;
  const antes = { toneMapping: renderer.toneMapping, exposure: renderer.toneMappingExposure, colorSpace: renderer.outputColorSpace, shadow: renderer.shadowMap.enabled,
    shadowType: renderer.shadowMap.type, autoClear: renderer.autoClear, clearColor: renderer.getClearColor(new THREE.Color()), clearAlpha: renderer.getClearAlpha(),
    background: scene.background, environment: scene.environment, fov: camera.fov, near: camera.near, far: camera.far };
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = opts.exposicion ?? 0.80;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.shadowMap.enabled = calidad !== 'baja'; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.background = null;
  camera.fov = 50; camera.near = 0.1; camera.far = 6000; camera.updateProjectionMatrix();
  const hull = buildHull(layout, { calidad, ventanas: 'interior', pintura: opts.pintura, sol: opts.sunDir || SUN_DIR });
  scene.add(hull.object);
  const env = createEnvironment(renderer, scene, camera, { calidad, planeta: opts.planeta, hull, universoUrl: opts.universoUrl, resolucion: opts.resolucion, adaptar: opts.adaptar });
  let puede = false; const compilado = env.compilar().then(() => { if (disposed) return; puede = true; api.update(0); return env.turno(); });   // con el primer fotograma ya hecho
  const c = hull.bounds.getCenter(new THREE.Vector3());
  const L = hull.bounds.getSize(new THREE.Vector3()).x * 0.66;   // con el morro entero en cuadro
  let t = opts.t0 ?? 0, controls = null, disposed = false; const enc = { x: opts.encuadre?.[0] || 0, y: opts.encuadre?.[1] || 0, mx: opts.encuadre?.[0] || 0, my: opts.encuadre?.[1] || 0 };
  function setInteractivo(b) {
    if (b && !controls) {
      controls = new OrbitControls(camera, renderer.domElement);
      controls.target.copy(c); controls.enableDamping = true; controls.dampingFactor = 0.06;
      controls.minDistance = 12; controls.maxDistance = 260; controls.autoRotate = true; controls.autoRotateSpeed = 0.35;
      controls.enablePan = false;
    } else if (!b && controls) { controls.dispose(); controls = null; }
  }
  setInteractivo(!!opts.interactivo);
  const api = {
    hull, env, compilado, ready: Promise.all([env.ready.catch(() => false), compilado]).then(([v]) => v),
    get interactivo() { return !!controls; },
    setInteractivo,
    setEncuadre(x = 0, y = 0) { enc.mx = x; enc.my = y; },
    update(dt = 1 / 60) {
      if (disposed || !puede) return;
      dt = Math.min(Math.max(dt, 0), 0.05); t += dt;
      if (controls) controls.update();
      else {
        const a = (opts.angulo ?? -0.1) + t * 0.045, ale = Math.max(1, 1.5 * Math.sqrt(0.9 / camera.aspect)), R = L * ale * (1.05 + 0.18 * Math.sin(t * 0.07)) * (1 + 0.32 * Math.sin(a) ** 2), y = ale * (14 + 12 * Math.sin(t * 0.05 + 1));   // en vertical se aleja para que quepa
        camera.position.set(c.x + Math.cos(a) * R, c.y + y, c.z + Math.sin(a) * R);
        camera.lookAt(c.x + Math.cos(t * 0.03) * 6, c.y - 2, c.z);
      }
      { const k = 1 - Math.exp(-dt * 2.2); enc.x += (enc.mx - enc.x) * k; enc.y += (enc.my - enc.y) * k; const f = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); camera.rotateY(Math.atan(f * camera.aspect * enc.x)); camera.rotateX(-Math.atan(f * enc.y)); }
      hull.update?.(dt, t, camera);
      env.update(dt, t);
      if (opts.render !== false) env.render();
    },
    dispose() {
      if (disposed) return; disposed = true;
      setInteractivo(false); env.dispose(); hull.dispose(); scene.remove(hull.object);
      renderer.toneMapping = antes.toneMapping; renderer.toneMappingExposure = antes.exposure; renderer.outputColorSpace = antes.colorSpace;
      renderer.shadowMap.enabled = antes.shadow; renderer.shadowMap.type = antes.shadowType; renderer.autoClear = antes.autoClear; renderer.setClearColor(antes.clearColor, antes.clearAlpha);
      scene.background = antes.background; scene.environment = antes.environment;
      camera.fov = antes.fov; camera.near = antes.near; camera.far = antes.far; camera.updateProjectionMatrix();
    },
  };
  return api;
}

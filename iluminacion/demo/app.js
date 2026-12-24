// app.js · el comparador: dibuja la sala vieja a la izquierda de la línea y la nueva a la derecha.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { construirSala } from './sala.js';
import { setupPipeline, materiales, GRADACIONES, PERFILES_SALA, NIVELES } from './modulo/iluminacion.js';
import { vestirNave, planoNave, leerPuertas, SOL_NAVE } from './modulo/nave.js';
import { holograma, polvo } from './modulo/volumetricos.js';

const $ = id => document.getElementById(id);
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches, tactil = matchMedia('(pointer: coarse)').matches;
const paso = (t, f) => { $('paso').textContent = t; $('barra').style.width = f * 100 + '%'; return new Promise(r => setTimeout(r, 30)); };
const fallo = t => { $('carga').classList.remove('fin'); $('carga').classList.add('mal'); $('carga').firstElementChild.textContent = 'No se ha podido encender'; $('paso').textContent = t; };

/* ---------- botones a partir de listas ---------- */
const boton = (padre, id, texto, alPulsar, extra) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.id = id; b.textContent = texto; b.setAttribute('aria-pressed', 'false'); extra?.(b); b.addEventListener('click', () => alPulsar(id)); padre.append(b); return b; };
const marcar = (padre, id) => { for (const b of padre.children) b.setAttribute('aria-pressed', String(b.dataset.id === String(id))); };

const VISTAS = {
  sala: ['La sala', [6.75, 1.62, 10.7], [14.4, 1.1, 5.2]], holograma: ['Holograma', [9.55, 1.72, 8.35], [11.35, 1.42, 6.85]], ventanal: ['Ventanal', [14.7, 1.62, 8.0], [18.5, 1.62, 6.35]],
  metales: ['Metales y telas', [9.35, 1.28, 4.35], [9.35, .84, 1.9], [9.75, 1.42, 6.3]], cristales: ['Cristales', [14.75, 1.25, 4.0], [14.75, .86, 1.9], [15.05, 1.36, 4.9]], suelo: ['A ras de suelo', [7.6, .5, 9.5], [15.4, .52, 5.0]], puerta: ['La puerta', [10.6, 1.6, 9.0], [5.6, 1.1, 5.9]],
};
const QUE_NIVEL = [
  'Rebote de luz por salas y materiales nuevos, sin postproceso. Para móviles y gráficas integradas.',
  'Añade la sombra suave de una lámpara y fotos de cada sala para que lo pulido refleje de verdad.',
  'Imagen HDR, espejo en el suelo, sol con sombra, haces en el aire, oclusión y resplandor.',
  'Cuatro lámparas con sombra a la vez, más muestras en cada efecto y texturas al doble de tamaño.',
];
const RASGOS_UI = [
  ['rebote', 'Rebote de luz', 'Las cajas rojas tiñen la pared y el suelo ilumina el techo.', 0],
  ['sombras', 'Sombras suaves', 'Nítidas en la pata del sofá y borrosas al alejarse.', 1],
  ['reflejos', 'Reflejos', 'El suelo, los metales y el visor devuelven la sala.', 1],
  ['oclusion', 'Rincones', 'Oscurece donde las cosas se tocan.', 2],
  ['haces', 'Haces en el aire', 'El sol y las lámparas se ven al cruzar el polvo.', 2],
  ['resplandor', 'Resplandor', 'Lo que brilla se derrama un poco.', 2],
  ['sol', 'Sol por el ventanal', 'Entra recortado por los montantes.', 0],
];
const GRADA = { 'purpura-chill': 'Púrpura tranquilo', nebulosa: 'Nebulosa', reactor: 'Reactor', ambar: 'Ámbar', terminal: 'Terminal', cine: 'Cine', descanso: 'Descanso', frio: 'Frío', neutro: 'Sin retoque' };
const ENTRANAS = { final: 'Imagen final', ao: 'Rincones', aire: 'Aire', bloom: 'Resplandor', suelo: 'Espejo del suelo' };
const COLORES = [['Blanca', '#ffead9'], ['Lavanda', '#c3aeff'], ['Violeta', '#8f5bff'], ['Magenta', '#ff4fb4'], ['Cian', '#4fd2ff'], ['Ámbar', '#ffb45c']];

async function arrancar() {
  await paso('Levantando la sala', .08);
  const lienzo = $('lienzo'), caja = $('escena');
  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, powerPreference: 'high-performance' });
  if (!renderer.capabilities.isWebGL2) return fallo('Este navegador no tiene WebGL 2.');
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.setScissorTest(true);
  await Promise.race([Promise.allSettled([document.fonts?.load('700 20px Orbitron')]), new Promise(r => setTimeout(r, 1500))]);
  const camara = new THREE.PerspectiveCamera(60, 1, .05, 2000); camara.rotation.order = 'YXZ';

  /* --- la sala como estaba --- */
  const vieja = construirSala(SOL_NAVE.dir), nueva = construirSala(SOL_NAVE.dir);
  const compositor = new EffectComposer(renderer); compositor.addPass(new RenderPass(vieja.scene, camara)); compositor.addPass(new UnrealBloomPass(new THREE.Vector2(2, 2), .55, .5, .82)); compositor.addPass(new OutputPass());

  /* --- la misma sala con el módulo --- */
  await paso('Calculando el rebote de la luz', .2);
  const estado = { nivel: tactil ? 1 : 2, elegido: false, corte: 1, on: Object.fromEntries(RASGOS_UI.map(r => [r[0], true])), grad: 'purpura-chill', ver: 'final', color: 0, vista: 'sala' };
  const traje = vestirNave(nueva), plano = planoNave(nueva), puertas = leerPuertas(plano);
  const lib = [() => materiales.cascoMetal(), () => materiales.pinturaGastada({ color: 0xb8543f }), () => materiales.metalCepillado(), () => materiales.terciopelo({ color: 0x7a2f9e }), () => materiales.lacado(), () => materiales.laminado(), () => materiales.cristal({ tipo: 'grueso' }), () => materiales.cristal({ tipo: 'gema', color: 0xc48cff }), () => materiales.holoCristal()];
  nueva.reparto.piezas.forEach((o, i) => { if (lib[i]) o.material = lib[i](); });
  for (const o of nueva.reparto.alambre) o.visible = false;
  const holo = holograma({ radio: .36, haz: .3 }); nueva.reparto.holo.add(holo);
  const perfil = { ...PERFILES_SALA.defecto, exposicion: 1.06, gi: 1.4, aire: { densidad: .016, haz: 1.2, sol: 1 }, bloom: { ...PERFILES_SALA.defecto.bloom, intensidad: .36, radio: .8 } };
  const p = setupPipeline(renderer, nueva.scene, camara, estado.nivel, {
    plano, luces: nueva.luces, puertas, sol: SOL_NAVE, espejo: traje.suelos, sinRebote: traje.sinRebote, estructura: traje.estructura(),
    perfiles: { laboratorio: perfil }, sala: 'laboratorio', hornear: true,
  });
  const motas = polvo(p.motor, { cantidad: 500 }); nueva.scene.add(motas);

  /* --- tamaño --- */
  let ancho = 1, alto = 1;
  const medir = () => {
    const r = caja.getBoundingClientRect(); ancho = Math.max(1, Math.round(r.width)); alto = Math.max(1, Math.round(r.height));
    renderer.setPixelRatio(Math.min(devicePixelRatio, [1, 1.25, 1.5, 2][estado.nivel])); renderer.setSize(ancho, alto, false); compositor.setPixelRatio(renderer.getPixelRatio()); compositor.setSize(ancho, alto);
    camara.aspect = ancho / alto; camara.fov = camara.aspect < .8 ? 74 : camara.aspect < 1.3 ? 66 : 58; camara.updateProjectionMatrix(); colocarLinea();
  };
  function colocarLinea() { $('linea').style.left = estado.corte * 100 + '%'; $('tirador').setAttribute('aria-valuenow', Math.round((1 - estado.corte) * 100)); $('linea').classList.toggle('borde', estado.corte > .995 || estado.corte < .005); }

  /* --- ajustes --- */
  function aplicar() {
    const o = estado.on;
    p.set({ reflejoPlano: o.reflejos ? null : 0, sondasReflejo: o.reflejos ? null : false, ao: o.oclusion ? null : false, volumetricos: o.haces ? null : 'no', bloom: o.resplandor ? null : false }, estado.nivel);
    p.motor.sombras.activo = o.sombras && p.rasgos.sombras;
    p.perfiles.laboratorio.gi = o.rebote ? perfil.giBase : 0; p.setSala('laboratorio', true);
    p.motor.U.uSol.value.w = o.sol ? 1 : 0; for (const s of plano.salas) if (s) p.motor.luces.cambiadas.add(s.i);
    const n = estado.nivel;
    for (const [id, , , min] of RASGOS_UI) { const i = $('r-' + id); i.disabled = n < min; i.closest('label').classList.toggle('no', n < min); }
    for (const b of $('entranas').children) b.disabled = n < 2; $('soloalto').hidden = n >= 2;
    if (n < 2 && estado.ver !== 'final') { estado.ver = 'final'; marcar($('entranas'), 'final'); } p.setVista(estado.ver);
    marcar($('niveles'), n); $('quenivel').textContent = QUE_NIVEL[n];
  }
  perfil.giBase = perfil.gi;
  const ponerNivel = async (n, aMano = true) => { estado.nivel = +n; if (aMano) estado.elegido = true; aplicar(); medir(); lentos = 0; media = 0; };
  NIVELES.forEach((n, i) => boton($('niveles'), i, n[0].toUpperCase() + n.slice(1), ponerNivel));
  for (const [id, nombre, texto, min] of RASGOS_UI) {
    const l = document.createElement('label'); l.className = 'fila'; l.htmlFor = 'r-' + id; const s = document.createElement('span'), b = document.createElement('b'), i = document.createElement('input');
    b.textContent = nombre; s.append(b, texto + (min === 2 ? ' Desde Alto.' : min === 1 ? ' Desde Medio.' : '')); i.type = 'checkbox'; i.id = 'r-' + id; i.setAttribute('role', 'switch'); i.checked = true; i.addEventListener('change', () => { estado.on[id] = i.checked; aplicar(); }); l.append(s, i); $('rasgos').append(l);
  }
  const ponerColor = k => { estado.color = +k; const c = new THREE.Color(COLORES[k][1]); for (const s of [vieja, nueva]) for (const f of s.focos) f.l.color.copy(c); for (const f of vieja.focos) f.p.material.color.copy(c).multiplyScalar(.36); marcar($('colores'), k); };
  COLORES.forEach(([n, c], i) => boton($('colores'), i, '', ponerColor, b => { b.style.setProperty('--c', c); b.setAttribute('aria-label', 'Luz ' + n.toLowerCase()); b.title = n; }));
  $('fuerza').addEventListener('input', e => { for (const s of [vieja, nueva]) for (const f of s.focos) f.l.intensity = f.i * e.target.value; });
  $('puerta').addEventListener('change', e => { vieja.abrir(e.target.checked); nueva.abrir(e.target.checked); if (e.target.checked && estado.vista === 'sala') irA('puerta'); });
  for (const k in GRADA) if (GRADACIONES[k]) boton($('gradacion'), k, GRADA[k], id => { estado.grad = id; p.setGradacion(id); marcar($('gradacion'), id); });
  for (const k in ENTRANAS) boton($('entranas'), k, ENTRANAS[k], id => { estado.ver = id; p.setVista(id); marcar($('entranas'), id); });
  marcar($('gradacion'), estado.grad); marcar($('entranas'), 'final'); ponerColor(0);

  /* --- cámara --- */
  const cam = { pos: new THREE.Vector3(...VISTAS.sala[1]), yaw: 0, pitch: 0, vuelo: null }, tmp = new THREE.Vector3();
  const rumbo = (a, b) => { tmp.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); return [Math.atan2(-tmp.x, -tmp.z), Math.atan2(tmp.y, Math.hypot(tmp.x, tmp.z))]; };
  const giro = d => Math.atan2(Math.sin(d), Math.cos(d));
  function irA(id, ya = false) {
    const [, a0, b, lejos] = VISTAS[id], a = lejos && camara.aspect < 1 ? lejos : a0, [y, i] = rumbo(a, b); estado.vista = id; marcar($('vistas'), id); $('vistas').querySelector('[aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: quieto ? 'auto' : 'smooth' }); $('rotulos').classList.toggle('si', id === 'metales' || id === 'cristales');
    if (ya || quieto) { cam.pos.set(...a); cam.yaw = y; cam.pitch = i; cam.vuelo = null; } else cam.vuelo = { t: 0, d: cam.pos.clone(), h: new THREE.Vector3(...a), y0: cam.yaw, dy: giro(y - cam.yaw), p0: cam.pitch, p1: i };
  }
  for (const k in VISTAS) boton($('vistas'), k, VISTAS[k][0], id => irA(id)); irA('sala', true);
  const dedos = new Map();
  lienzo.addEventListener('pointerdown', e => { lienzo.setPointerCapture(e.pointerId); dedos.set(e.pointerId, [e.clientX, e.clientY]); cam.vuelo = null; });
  lienzo.addEventListener('pointermove', e => { const a = dedos.get(e.pointerId); if (!a) return; if (dedos.size === 1) { const k = .0028; cam.yaw += (e.clientX - a[0]) * k; cam.pitch = Math.max(-1.2, Math.min(1.2, cam.pitch + (e.clientY - a[1]) * k)); } else andar((a[1] - e.clientY) * -.012 / dedos.size); dedos.set(e.pointerId, [e.clientX, e.clientY]); });
  for (const t of ['pointerup', 'pointercancel']) lienzo.addEventListener(t, e => dedos.delete(e.pointerId));
  const andar = (m, l = 0) => { cam.vuelo = null; const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw); cam.pos.x = Math.max(6.35, Math.min(17.4, cam.pos.x - s * m + c * l)); cam.pos.z = Math.max(2.5, Math.min(11.6, cam.pos.z - c * m - s * l)); };
  lienzo.addEventListener('wheel', e => { e.preventDefault(); andar(-Math.sign(e.deltaY) * .3); }, { passive: false });
  const teclas = new Set(); addEventListener('keydown', e => { if (/^Key[WASD]$/.test(e.code) && !e.ctrlKey && !e.metaKey) teclas.add(e.code); }); addEventListener('keyup', e => teclas.delete(e.code)); addEventListener('blur', () => teclas.clear());

  /* --- la línea --- */
  const cortar = v => { estado.corte = Math.max(0, Math.min(1, v)); colocarLinea(); };
  const tir = $('tirador'); let arrastra = false, revela = null;
  tir.addEventListener('pointerdown', e => { arrastra = true; revela = null; tir.setPointerCapture(e.pointerId); });
  tir.addEventListener('pointermove', e => { if (arrastra) { const r = caja.getBoundingClientRect(); cortar((e.clientX - r.left) / r.width); } });
  for (const t of ['pointerup', 'pointercancel']) tir.addEventListener(t, () => { arrastra = false; });
  tir.addEventListener('keydown', e => { const d = { ArrowLeft: -.03, ArrowRight: .03, Home: -1, End: 1 }[e.key]; if (d) { e.preventDefault(); revela = null; cortar(estado.corte + d); } });
  tir.addEventListener('dblclick', () => cortar(.5));

  /* --- rótulos del muestrario --- */
  const rotulos = nueva.piezas.map((n, i) => { const b = document.createElement('b'); b.textContent = n; $('rotulos').append(b); return { b, p: nueva.reparto.piezas[i].getWorldPosition(new THREE.Vector3()).setY(1.36) }; });
  const v3 = new THREE.Vector3();
  function ponerRotulos() {
    if (!$('rotulos').classList.contains('si')) return;
    const fila = [-1e4, -1e4]; // si dos rótulos se pisan, el segundo sube un renglón
    for (const r of rotulos) {
      v3.copy(r.p).project(camara); const x = (v3.x * .5 + .5) * ancho, y = (.5 - v3.y * .5) * alto, a = (r.a ||= r.b.offsetWidth) / 2, si = v3.z < 1 && x > a + 4 && x < ancho - a - 4;
      r.b.style.visibility = si ? 'visible' : 'hidden'; if (!si) continue;
      const f = x - a > fila[0] + 6 ? 0 : 1; fila[f] = x + a; r.b.style.transform = `translate(${x}px, ${y - f * 32}px) translate(-50%, -100%)`;
    }
  }

  /* --- bucle --- */
  let t = 0, antes = 0, media = 0, lentos = 0, cuenta = 0;
  function pintar(dt) {
    vieja.update(t, dt); nueva.update(t, dt); holo.update(t); motas.update(t, camara, alto); motas.visible = p.rasgos.hdr && estado.on.haces; traje.actualizar(p.rasgos.hdr, p.nivel);
    const x = Math.round(estado.corte * ancho);
    if (x > 0) { renderer.setRenderTarget(null); renderer.setScissor(0, 0, x, alto); if (estado.nivel >= 2) compositor.render(dt); else renderer.render(vieja.scene, camara); }
    if (x < ancho) { renderer.setScissor(x, 0, ancho - x, alto); p.frame(dt); }
  }
  function mover(dt) {
    const f = cam.vuelo; if (f) { f.t = Math.min(1, f.t + dt / 1.5); const k = f.t * f.t * (3 - 2 * f.t); cam.pos.lerpVectors(f.d, f.h, k); cam.yaw = f.y0 + f.dy * k; cam.pitch = f.p0 + (f.p1 - f.p0) * k; if (f.t >= 1) cam.vuelo = null; }
    const m = (teclas.has('KeyW') - teclas.has('KeyS')) * dt * 2.4, l = (teclas.has('KeyD') - teclas.has('KeyA')) * dt * 2.4; if (m || l) andar(m, l);
    const s = quieto ? 0 : 1; camara.position.copy(cam.pos); camara.position.y += Math.sin(t * .5) * .012 * s; camara.rotation.set(cam.pitch + Math.sin(t * .31) * .004 * s, cam.yaw + Math.sin(t * .23) * .012 * s, 0); camara.updateMatrixWorld();
    if (revela !== null) { revela += dt; const k = Math.min(1, revela / 1.8); cortar(1 - .5 * (k * k * (3 - 2 * k))); if (k >= 1) revela = null; }
  }
  function cuadro(ms) {
    const dt = Math.min(.1, (ms - antes) / 1000 || .016), real = ms - antes; antes = ms; t += dt;
    mover(dt); pintar(dt); ponerRotulos();
    // si el equipo va justo, baja solo un nivel (hasta que alguien elija uno a mano)
    if (real < 1000) media = media ? media * .93 + real * .07 : real;
    if (++cuenta % 20 === 0 && media) $('ritmo').textContent = `${NIVELES[estado.nivel][0].toUpperCase() + NIVELES[estado.nivel].slice(1)} · ${Math.round(1000 / media)} imágenes/s`;
    if (!estado.elegido && estado.nivel > 0 && !document.hidden) { lentos = media > 38 ? lentos + 1 : 0; if (lentos > 70) ponerNivel(estado.nivel - 1, false); }
  }

  /* --- preparar todo antes de enseñarlo --- */
  medir(); aplicar(); addEventListener('resize', medir); new ResizeObserver(medir).observe(caja);
  const total = Math.max(1, materiales.pendientes), vigia = setInterval(() => paso('Fabricando las texturas', .3 + .4 * (1 - materiales.pendientes / total)), 150);
  await materiales.listas(); clearInterval(vigia);
  await paso('Preparando los efectos', .75);
  mover(0); traje.actualizar(p.rasgos.hdr, p.nivel); p.update(0);
  await Promise.race([Promise.all([p.preparar(), renderer.compile(vieja.scene, camara)]), new Promise(r => setTimeout(r, 25000))]);
  await paso('Haciendo las fotos de reflejo', .92);
  for (let i = 0; i < 26; i++) { p.frame(1 / 30); if (i % 6 === 5) await paso('Haciendo las fotos de reflejo', .92 + i / 330); }
  await paso('Lista', 1);
  estado.corte = quieto ? .5 : 1; colocarLinea(); antes = performance.now(); t = 0;
  renderer.setAnimationLoop(cuadro); $('carga').classList.add('fin'); if (!quieto) setTimeout(() => { if (estado.corte === 1) revela = 0; }, 900);
  Object.assign(window, { __demo: { p, vieja, nueva, estado, cam, cortar: v => { revela = null; cortar(v); }, irA, ponerNivel, renderer } });
}
arrancar().catch(e => { console.error(e); fallo(e.message); });

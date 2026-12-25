// demo.js · página suelta de la sala de máquinas. Reproduce la sala de la nave (medidas, materiales, luces y render de
// nave-3d/index.html) con su propio control en primera persona, para probar el módulo sin montar toda La Malkevnia.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { initPorPartes } from './sala-maquinas.js';

const $ = id => document.getElementById(id);
const S = 1.5, ALTO = 3, ALTO_PUERTA = 2.3, OJOS = 1.65, RADIO = 0.32, COLS = 45, FILAS = 16;     // la rejilla de la nave
const SALA = { x0: 1.5, x1: 10.5, z0: 1.5, z1: 22.5 }, PUERTA = { x: 11.25, z: 12 }, FIN_PASILLO = 19.5;
const TACTIL = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(hover: hover)').matches);
const SIN_MOVIMIENTO = matchMedia('(prefers-reduced-motion: reduce)').matches;

export async function arrancar(paso) {
  paso('Afinando las letras de los hologramas…', .55);
  await Promise.race([Promise.all(['700 40px Orbitron', '400 20px "JetBrains Mono"', '600 20px "JetBrains Mono"', '600 20px "Exo 2"', '400 20px "Exo 2"'].map(f => document.fonts.load(f))).catch(() => {}), new Promise(r => setTimeout(r, 2500))]);

  /* ---------- render: el mismo que la nave ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: false, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x05030c);
  const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 200); camera.rotation.order = 'YXZ';
  const destino = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: TACTIL ? 0 : 4 });
  const composer = new EffectComposer(renderer, destino);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.5, 0.82));
  composer.addPass(new OutputPass());

  /* ---------- calidad ---------- */
  const NIVELES = ['baja', 'media', 'alta'], RESOLUCION = { baja: 0.8, media: 1.1, alta: 1.6 };
  let modoCalidad = 'auto', nivel = TACTIL ? 'media' : 'alta';
  try { modoCalidad = localStorage.getItem('malkevnia.sala-maquinas.calidad') || 'auto'; } catch { /* sin almacenamiento */ }
  if (NIVELES.includes(modoCalidad)) nivel = modoCalidad; else modoCalidad = 'auto';
  let portada = true;
  function medir() {
    const w = innerWidth, h = innerHeight, pr = Math.min(devicePixelRatio, RESOLUCION[nivel]);
    camera.aspect = w / h;
    // en la portada el reactor queda a la derecha del texto (o encima, en el móvil)
    if (portada) { if (w > 640) camera.setViewOffset(w, h, -w * .2, 0, w, h); else camera.setViewOffset(w, h, 0, h * .2, w, h); } else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
    composer.setPixelRatio(pr); composer.setSize(w, h);
  }
  addEventListener('resize', medir);
  function ponerCalidad(m) {
    modoCalidad = m; if (m !== 'auto') nivel = m;
    try { localStorage.setItem('malkevnia.sala-maquinas.calidad', m); } catch { /* sin almacenamiento */ }
    medir(); pintarCalidad();
  }
  const pintarCalidad = () => { for (const b of document.querySelectorAll('[data-calidad]')) { b.setAttribute('aria-pressed', b.dataset.calidad === modoCalidad); if (b.dataset.calidad === 'auto') b.textContent = modoCalidad === 'auto' ? `Automática (${nivel})` : 'Automática'; } };
  // en automático baja un nivel cuando el equipo no llega a ~34 imágenes por segundo durante unos segundos
  let tMedida = 0, nMedida = 0;
  function vigilar(dt) {
    if (modoCalidad !== 'auto' || document.hidden) return;
    tMedida += dt; nMedida++;
    if (tMedida < 4) return;
    const fps = nMedida / tMedida; tMedida = nMedida = 0;
    const i = NIVELES.indexOf(nivel);
    if (fps < 34 && i > 0) { nivel = NIVELES[i - 1]; medir(); pintarCalidad(); }
  }

  /* ---------- la sala de la nave ---------- */
  const puerta = decorado(scene);

  /* ---------- jugador ---------- */
  const player = { x: 9.3, z: 12, yaw: Math.PI / 2, pitch: 0, bob: 0 };
  const teclas = {};
  let dentro = false, pausado = false, modal = false, arrastrar = false;

  paso('Montando el reactor…', .7);
  await new Promise(r => setTimeout(r, 30));
  const sala = await initPorPartes(scene, SALA, {
    renderer, camera, tactil: TACTIL, calidad: () => nivel,
    suspend: () => { modal = true; for (const k in teclas) teclas[k] = false; }, resume: () => { modal = false; },
  });
  const cajas = [...sala.colliders,
    [0, 0, 1.5, 24], [0, 0, 12, 1.5], [0, 22.5, 12, 24], [10.5, 0, 12, 10.5], [10.5, 13.5, 12, 24],          // paredes de la sala
    [12, 9, FIN_PASILLO, 10.5], [12, 13.5, FIN_PASILLO, 15], [FIN_PASILLO - 1.5, 9, FIN_PASILLO, 15]];           // tramo de pasillo
  const choca = (x, z) => {
    for (const [x0, z0, x1, z1] of cajas) { const qx = Math.max(x0, Math.min(x, x1)), qz = Math.max(z0, Math.min(z, z1)); if ((qx - x) ** 2 + (qz - z) ** 2 < RADIO * RADIO) return true; }
    return puerta.abierta < .8 && Math.abs(x - PUERTA.x) < .05 + RADIO && Math.abs(z - PUERTA.z) < 1.5;
  };

  /* ---------- entrada ---------- */
  const lienzo = $('c');
  const mirar = (dx, dy, k) => { player.yaw -= dx * k; player.pitch = Math.max(-1.45, Math.min(1.45, player.pitch - dy * k)); };
  const libre = () => dentro && !pausado && !modal;
  let usarCercano = () => {};
  const PROVOCAR = { Digit1: 'fuga', Digit2: 'sobrecalentamiento', Digit3: 'contencion' };
  addEventListener('keydown', e => {
    if (!dentro) return;
    if (e.code === 'Escape' && !modal && !document.pointerLockElement) { pausar(!pausado); return; }
    teclas[e.code] = true;
    if (!libre() || e.repeat) return;
    if (e.code === 'KeyE') usarCercano();
    if (PROVOCAR[e.code]) sala.forzarAveria(PROVOCAR[e.code]);
  });
  addEventListener('keyup', e => { teclas[e.code] = false; });
  addEventListener('blur', () => { for (const k in teclas) teclas[k] = false; });
  addEventListener('mousemove', e => {
    if (!libre()) return;
    if (document.pointerLockElement) mirar(e.movementX, e.movementY, .0022); else if (e.buttons & 1 && e.target === lienzo) mirar(e.movementX, e.movementY, .004);
  });
  const capturar = () => { if (TACTIL || document.pointerLockElement) return; try { lienzo.requestPointerLock()?.catch?.(sinCaptura); } catch { sinCaptura(); } };
  function sinCaptura() { arrastrar = true; $('ayuda').innerHTML = AYUDA.replace('Ratón mirar', 'Arrastra para mirar'); }
  lienzo.addEventListener('click', () => { if (libre() && !arrastrar) capturar(); });
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && dentro && !modal && !pausado) pausar(true); });
  const AYUDA = '<b>WASD</b> caminar · <b>Ratón mirar</b> · <b>E</b> usar · <b>1 2 3</b> averías · <b>Esc</b> menú';
  $('ayuda').innerHTML = AYUDA;

  // táctil: palanca a la izquierda, mirar arrastrando por el resto
  const palo = { id: null, x: 0, y: 0, vx: 0, vy: 0 }, vista = { id: null, x: 0, y: 0 }, pomo = $('palanca').querySelector('i');
  lienzo.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || !libre()) return;
    if (e.clientX < innerWidth * .45 && palo.id === null) { palo.id = e.pointerId; palo.x = e.clientX; palo.y = e.clientY; } else if (vista.id === null) { vista.id = e.pointerId; vista.x = e.clientX; vista.y = e.clientY; }
    lienzo.setPointerCapture(e.pointerId);
  });
  lienzo.addEventListener('pointermove', e => {
    if (e.pointerId === palo.id) {
      let dx = e.clientX - palo.x, dy = e.clientY - palo.y; const l = Math.hypot(dx, dy), m = 52;
      if (l > m) { dx *= m / l; dy *= m / l; }
      palo.vx = dx / m; palo.vy = dy / m; pomo.style.transform = `translate(${dx}px,${dy}px)`;
    } else if (e.pointerId === vista.id) { mirar(e.clientX - vista.x, e.clientY - vista.y, .005); vista.x = e.clientX; vista.y = e.clientY; }
  });
  const soltar = e => { if (e.pointerId === palo.id) { palo.id = null; palo.vx = palo.vy = 0; pomo.style.transform = ''; } if (e.pointerId === vista.id) vista.id = null; };
  lienzo.addEventListener('pointerup', soltar); lienzo.addEventListener('pointercancel', soltar);
  $('usar').addEventListener('click', () => { if (libre()) usarCercano(); });

  /* ---------- menús ---------- */
  let sonido = false;
  function ponerSonido(v) { sonido = v; if (v) sala.activarSonido(); sala.silenciar(!v); $('sonido').setAttribute('aria-pressed', v); $('sonido').textContent = v ? 'Sonido activado' : 'Sonido apagado'; }
  function pausar(v) {
    pausado = v; $('pausa').hidden = !v; sala.pausar(v); sala.suspenderSonido(v);
    if (v) { document.exitPointerLock?.(); $('seguir').focus(); } else if (!arrastrar) capturar();
  }
  $('menu').addEventListener('click', () => { if (!modal) pausar(true); });
  $('seguir').addEventListener('click', () => pausar(false));
  $('sonido').addEventListener('click', () => ponerSonido(!sonido));
  for (const b of document.querySelectorAll('[data-averia]')) b.addEventListener('click', () => { pausar(false); sala.forzarAveria(b.dataset.averia); });
  for (const b of document.querySelectorAll('[data-calidad]')) b.addEventListener('click', () => ponerCalidad(b.dataset.calidad));
  document.addEventListener('visibilitychange', () => { if (dentro && !pausado) sala.suspenderSonido(document.hidden); });
  if (TACTIL) $('controles').innerHTML = '<dt>Pulgar izquierdo</dt><dd>Caminar</dd><dt>Arrastrar</dt><dd>Mirar alrededor</dd><dt>Usar</dt><dd>Válvulas, bomba, consolas y juntas</dd><dt>Menú</dt><dd>Provocar averías, calidad y sonido</dd>';

  function entrar() {
    portada = false; dentro = true; $('portada').hidden = true;
    for (const id of ['mira', 'menu', 'ayuda']) $(id).hidden = false;
    if (TACTIL) { $('palanca').hidden = false; $('ayuda').hidden = true; }
    medir(); ponerSonido($('conSonido').checked); capturar();
  }
  $('entrar').addEventListener('click', entrar);

  /* ---------- bucle ---------- */
  const reloj = new THREE.Clock();
  let cercano = null, textoAviso = '', giro = .55;
  usarCercano = () => cercano?.run();
  function mover(dt) {
    let f = (teclas.KeyW || teclas.ArrowUp ? 1 : 0) - (teclas.KeyS || teclas.ArrowDown ? 1 : 0) - palo.vy, s = (teclas.KeyD || teclas.ArrowRight ? 1 : 0) - (teclas.KeyA || teclas.ArrowLeft ? 1 : 0) + palo.vx;
    const l = Math.hypot(f, s); if (l < .02) return;
    if (l > 1) { f /= l; s /= l; }
    const v = (teclas.ShiftLeft || teclas.ShiftRight ? 6 : 3.4) * dt, sen = Math.sin(player.yaw), cos = Math.cos(player.yaw);
    const dx = (-sen * f + cos * s) * v, dz = (-cos * f - sen * s) * v, atascado = choca(player.x, player.z);
    if (atascado || !choca(player.x + dx, player.z)) player.x += dx;
    if (atascado || !choca(player.x, player.z + dz)) player.z += dz;
    player.bob += v * 2.4;
  }
  function cuadro() {
    const real = reloj.getDelta(), dt = Math.min(real, .05), t = reloj.elapsedTime;
    vigilar(real);
    if (libre()) mover(dt);
    puerta.actualizar(dt, player);
    if (portada) {
      if (!SIN_MOVIMIENTO) giro += dt * .05;
      camera.position.set(6 + Math.cos(giro) * 3.7, 1.75 + Math.sin(t * .2) * .12, 12 + Math.sin(giro) * 4.6);
      camera.lookAt(6, 1.45, 12);
    } else { camera.position.set(player.x, OJOS + Math.sin(player.bob) * .035, player.z); camera.rotation.set(player.pitch, player.yaw, 0); }
    sala.update(dt, player);
    // interacción más cercana, igual que en la nave
    cercano = null; let mejor = 1e9;
    if (libre()) for (const it of sala.interactions) { const d = Math.hypot(player.x - it.x, player.z - it.z); if (d < it.r && d < mejor) { mejor = d; cercano = it; } }
    const texto = cercano ? cercano.label : '';
    if (texto !== textoAviso) { textoAviso = texto; const a = $('aviso'); a.hidden = !texto; a.textContent = texto; if (!TACTIL && texto) a.insertAdjacentHTML('afterbegin', '<kbd>E</kbd>'); }
    $('mira').classList.toggle('sobre', !!sala.apuntado);
    if (TACTIL) { $('usar').hidden = !cercano; $('palanca').hidden = !libre(); }
    composer.render();
  }

  paso('Compilando los shaders del plasma…', .85);
  medir(); pintarCalidad();
  camera.position.set(9.3, 1.75, 14); camera.lookAt(6, 1.45, 12); camera.updateMatrixWorld();
  renderer.setRenderTarget(composer.readBuffer);
  try { await renderer.compileAsync(scene, camera); } catch (e) { console.warn(e); }
  renderer.setRenderTarget(null);
  // todo dibujado una vez, también lo que aún no ha salido, para que ninguna avería pare la imagen a mitad del paseo
  await sala.lista; await Promise.race([sala.rotulada, new Promise(r => setTimeout(r, 3000))]);
  const recortes = []; scene.traverse(o => { if (o.frustumCulled) { recortes.push(o); o.frustumCulled = false; } });
  sala.estrenar(() => composer.render());
  for (const o of recortes) o.frustumCulled = true;
  renderer.setAnimationLoop(cuadro);
  paso('Reactor en línea.', 1);
  $('entrar').disabled = false; $('entrar').focus();
  globalThis.demo = { sala, player, camera, renderer, composer, scene, entrar, pausar, ponerCalidad, get nivel() { return nivel; }, get cercano() { return cercano; }, usar: () => usarCercano(), choca };
}

/* ---------- decorado: casco, puerta y luces de la nave ---------- */
function decorado(scene) {
  const textura = (w, h, dibujar, rep = [1, 1]) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; dibujar(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); t.anisotropy = 8; return t;
  };
  const brillo = (c, i = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), toneMapped: false });
  const mapaPared = textura(256, 512, (g, w, h) => {
    g.fillStyle = '#2a2244'; g.fillRect(0, 0, w, h);
    const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, 'rgba(255,255,255,.05)'); d.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = d; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#151027'; g.lineWidth = 4; [[6, 6, w - 12, 150], [6, 166, w - 12, 210], [6, 386, w - 12, 120]].forEach(r => g.strokeRect(...r));
    g.fillStyle = '#3a3060'; g.fillRect(16, 180, w - 32, 6); g.fillStyle = '#1b1530'; g.fillRect(0, 380, w, 4);
    g.fillStyle = '#4a3f78'; for (const [x, y] of [[16, 16], [w - 16, 16], [16, 140], [w - 16, 140]]) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  });
  const luzPared = textura(256, 512, (g, w, h) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#6b4fd8'; g.fillRect(0, 376, w, 3); g.fillStyle = '#8a74ff'; g.fillRect(28, 60, 6, 40); g.fillRect(40, 60, 6, 40); });
  const mapaSuelo = textura(256, 256, (g, w, h) => {
    g.fillStyle = '#1b1630'; g.fillRect(0, 0, w, h); g.strokeStyle = '#0d0a18'; g.lineWidth = 3; g.strokeRect(2, 2, w - 4, h - 4); g.strokeRect(w / 2, 2, .1, h);
    g.strokeStyle = '#2b2448'; g.lineWidth = 1; for (let i = 12; i < w; i += 12) { g.beginPath(); g.moveTo(i, 10); g.lineTo(i - 6, 22); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.03)'; g.fillRect(0, 128, w, 128);
  }, [COLS / 2, FILAS / 2]);
  const mapaTecho = textura(256, 256, (g, w, h) => {
    g.fillStyle = '#1d1736'; g.fillRect(0, 0, w, h); g.strokeStyle = '#0c0a18'; g.lineWidth = 6; g.strokeRect(0, 0, w, h); g.strokeStyle = '#2e2654'; g.lineWidth = 2; g.strokeRect(24, 24, w - 48, h - 48);
    g.fillStyle = '#120e24'; for (let i = 0; i < 6; i++) g.fillRect(52 + i * 26, 122, 14, 5);
  }, [COLS / 2, FILAS / 2]);
  const pared = new THREE.MeshStandardMaterial({ map: mapaPared, emissiveMap: luzPared, emissive: 0xffffff, emissiveIntensity: .7, roughness: .75, metalness: .35 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x3b3260, roughness: .45, metalness: .7 });
  const plano = (mat, y, rx) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(COLS * S, FILAS * S), mat); m.rotation.x = rx; m.position.set(COLS * S / 2, y, FILAS * S / 2); scene.add(m); };
  plano(new THREE.MeshStandardMaterial({ map: mapaSuelo, roughness: .55, metalness: .5 }), 0, -Math.PI / 2);
  plano(new THREE.MeshStandardMaterial({ map: mapaTecho, roughness: .9, metalness: .2, emissive: 0x1a1433 }), ALTO, Math.PI / 2);

  // paredes por losetas, como en la nave: sala, puerta y un tramo de pasillo cerrado
  const transitable = (x, z) => (x >= 1 && x <= 6 && z >= 1 && z <= 14) || (x >= 7 && x < FIN_PASILLO / S - 1 && (z === 7 || z === 8));
  const bloque = new THREE.BoxGeometry(1, 1, 1); bloque.translate(0, .5, 0);
  const piezas = [];
  for (let z = 0; z < FILAS; z++) for (let x = 0; x < 14; x++) {
    if (transitable(x, z)) { if (x === 7) piezas.push([x, ALTO_PUERTA, z, ALTO - ALTO_PUERTA]); }
    else if (transitable(x + 1, z) || transitable(x - 1, z) || transitable(x, z + 1) || transitable(x, z - 1)) piezas.push([x, 0, z, ALTO]);
  }
  const paredes = new THREE.InstancedMesh(bloque, pared, piezas.length), m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion();
  piezas.forEach(([x, y, z, h], i) => paredes.setMatrixAt(i, m4.compose(new THREE.Vector3((x + .5) * S, y, (z + .5) * S), q0, new THREE.Vector3(S, h, S))));
  scene.add(paredes);

  // puerta corredera con su marco y sus carteles
  const VIOLETA = 0x8f7bff, geoHoja = new THREE.BoxGeometry(.1, ALTO_PUERTA, S);
  const matHoja = new THREE.MeshStandardMaterial({ color: 0x4a3f78, roughness: .4, metalness: .7, emissive: VIOLETA, emissiveIntensity: .12 });
  const hojas = [-1, 1].map(s => {
    const p = new THREE.Mesh(geoHoja, matHoja); p.position.set(PUERTA.x, ALTO_PUERTA / 2, PUERTA.z); p.userData.s = s; scene.add(p);
    const tira = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.6, .06), brillo(VIOLETA, 1.2)); tira.position.z = -s * S / 2 + s * .08; p.add(tira); return p;
  });
  const marco = brillo(VIOLETA, .9);
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(S + .02, ALTO_PUERTA, .06), marco); p.position.set(PUERTA.x, ALTO_PUERTA / 2, PUERTA.z + s * (S - .03)); scene.add(p); }
  { const d = new THREE.Mesh(new THREE.BoxGeometry(S + .02, .06, 2 * S), marco); d.position.set(PUERTA.x, ALTO_PUERTA + .03, PUERTA.z); scene.add(d); }
  const cartel = (titulo, sub, color, x, rotY) => {
    const hex = '#' + new THREE.Color(color).getHexString();
    const t = textura(1024, 256, g => {
      g.fillStyle = 'rgba(10,6,22,.92)'; g.beginPath(); g.roundRect(6, 6, 1012, 244, 28); g.fill(); g.strokeStyle = hex; g.lineWidth = 5; g.stroke(); g.fillStyle = hex; g.fillRect(40, 78, 10, 100);
      g.fillStyle = '#f2ecff'; g.font = '700 78px Orbitron, sans-serif'; g.textBaseline = 'middle'; g.fillText(titulo.toUpperCase(), 80, 102, 904); g.fillStyle = hex; g.font = '400 40px "JetBrains Mono", monospace'; g.fillText(sub, 82, 180, 904);
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.2, .55), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false })); m.position.set(x, (ALTO_PUERTA + ALTO) / 2, PUERTA.z); m.rotation.y = rotY; scene.add(m);
  };
  cartel('Pasillo central', 'Cubierta principal', 0xa48bff, 10.49, -Math.PI / 2);
  cartel('Sala de máquinas', 'Reactor y soporte vital', VIOLETA, 12.01, Math.PI / 2);
  cartel('Puente de mando', 'El resto de la nave', 0x7fd6ff, FIN_PASILLO - 1.51, -Math.PI / 2);

  // luces de la nave que tocan esta sala (la del reactor la pone el módulo)
  scene.add(new THREE.HemisphereLight(0x9d8cff, 0x120c22, .55), new THREE.AmbientLight(0x6050a0, .35));
  for (const [color, x, z, i, mezcla] of [[VIOLETA, 6, 6, 10, .3], [0xa48bff, 16, 12, 13, .4]]) {
    const c = new THREE.Color(color).lerp(new THREE.Color(0xffffff), mezcla), l = new THREE.PointLight(c, i, 0, 1.6); l.position.set(x, ALTO - .35, z); scene.add(l);
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, .04, 1.2), brillo(c, .36)); p.position.set(x, ALTO - .02, z); scene.add(p);
  }
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(.18, ALTO, .14), metal); m.position.set(15, ALTO / 2, PUERTA.z + s * 1.43); scene.add(m); }

  let abierta = 0;
  return {
    get abierta() { return abierta; },
    actualizar(dt, p) {
      const cerca = Math.hypot(p.x - PUERTA.x, p.z - PUERTA.z) < 2.6;
      abierta += ((cerca ? 1 : 0) - abierta) * Math.min(1, dt * 6);
      for (const h of hojas) h.position.z = PUERTA.z + h.userData.s * (S / 2 + abierta * S * .92);
    },
  };
}

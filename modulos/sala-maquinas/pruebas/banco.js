// Banco de pruebas común para las piezas de la sala de máquinas.
// Reproduce el render de la nave (tono ACES 1.05, luces hemisférica + ambiente, bloom 0.55/0.5/0.82, fondo 0x05030c)
// dentro de una sala de 9 × 9 × 3 m, con cámara orbital, deslizadores y window.banco para Playwright.
//
// Uso:
//   import { crearBanco } from './banco.js';
//   const b = crearBanco({ camara: [3, 1.7, 3], objetivo: [0, 1.3, 0] });
//   b.scene.add(miGrupo);
//   b.deslizador('temperatura', 0, 1, 0.5, v => estado.temperatura = v);
//   b.alFrame((t, dt) => pieza.update(dt, t, estado));
// En Playwright: window.banco.set('temperatura', 0.9) mueve el deslizador; window.banco.listo es true tras 30 frames.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { crearEntorno } from '../comun.js';

export function crearBanco({ camara = [3.5, 1.8, 3.5], objetivo = [0, 1.3, 0], sala = true, bloom = true, luzReactor = true } = {}) {
  document.body.style.cssText = 'margin:0;overflow:hidden;background:#05030c;font-family:"Exo 2",system-ui,sans-serif;color:#e9e2ff';
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(innerWidth, innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  document.body.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05030c);
  const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 200);
  camera.position.set(...camara);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...objetivo); controls.enableDamping = true; controls.update();

  scene.add(new THREE.HemisphereLight(0x9d8cff, 0x120c22, .55));
  scene.add(new THREE.AmbientLight(0x6050a0, .35));
  let luz = null;
  if (luzReactor) { luz = new THREE.PointLight(0x9b7bff, 14, 12, 2); luz.position.set(0, 1.5, 0); scene.add(luz); }

  if (sala) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
    g.fillStyle = '#1b1630'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#0d0a18'; g.lineWidth = 3; g.strokeRect(2, 2, 252, 252);
    g.strokeStyle = '#2b2448'; g.lineWidth = 1; for (let i = 12; i < 256; i += 12) { g.beginPath(); g.moveTo(i, 10); g.lineTo(i - 6, 22); g.stroke(); }
    const ft = new THREE.CanvasTexture(cv); ft.colorSpace = THREE.SRGBColorSpace; ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(6, 6);
    const suelo = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshStandardMaterial({ map: ft, roughness: .55, metalness: .5 }));
    suelo.rotation.x = -Math.PI / 2; scene.add(suelo);
    const techo = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshStandardMaterial({ color: 0x141025, roughness: .9, metalness: .2 }));
    techo.rotation.x = Math.PI / 2; techo.position.y = 3; scene.add(techo);
    const pm = new THREE.MeshStandardMaterial({ color: 0x2a2244, roughness: .75, metalness: .35, emissive: 0x0a0618 });
    for (const [x, z, ry] of [[0, -4.5, 0], [-4.5, 0, Math.PI / 2], [4.5, 0, -Math.PI / 2], [0, 4.5, Math.PI]]) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(9, 3), pm); p.position.set(x, 1.5, z); p.rotation.y = ry; scene.add(p);
      const f = new THREE.Mesh(new THREE.BoxGeometry(9, .02, .04), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x6b4fd8).multiplyScalar(1.2), toneMapped: false }));
      f.position.set(x * .995, .35, z * .995); f.rotation.y = ry; scene.add(f);
    }
  }

  let composer = null;
  if (bloom) {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.55, 0.5, 0.82));
    composer.addPass(new OutputPass());
  }
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); composer?.setSize(innerWidth, innerHeight); });

  // panel de deslizadores
  const panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;top:10px;left:10px;background:rgba(18,12,36,.8);border:1px solid rgba(170,140,255,.3);border-radius:10px;padding:8px 10px;font:12px "JetBrains Mono",monospace;display:grid;gap:4px;max-height:90vh;overflow:auto;z-index:10';
  document.body.appendChild(panel);
  const ctl = {};
  const deslizador = (nombre, min, max, valor, fn, paso = 0.01) => {
    const fila = document.createElement('label'); fila.style.cssText = 'display:grid;grid-template-columns:130px 140px 40px;gap:6px;align-items:center';
    const i = document.createElement('input'); i.type = 'range'; i.min = min; i.max = max; i.step = paso; i.value = valor;
    const o = document.createElement('output'); o.textContent = (+valor).toFixed(2);
    i.oninput = () => { o.textContent = (+i.value).toFixed(2); fn(+i.value); };
    fila.append(nombre, i, o); panel.appendChild(fila); fn(+valor);
    ctl[nombre] = v => { i.value = v; i.oninput(); };
  };
  const boton = (nombre, fn) => { const b = document.createElement('button'); b.textContent = nombre; b.onclick = fn; panel.appendChild(b); ctl[nombre] = fn; };
  const ocultarPanel = (v = true) => { panel.style.display = v ? 'none' : 'grid'; };

  const hooks = [];
  const clock = new THREE.Clock();
  let frames = 0, tFijo = null;
  const banco = {
    THREE, scene, camera, renderer, composer, controls, luz, entorno: crearEntorno(renderer),
    deslizador, boton, ocultarPanel, alFrame: fn => hooks.push(fn),
    set: (n, v) => ctl[n]?.(v), pulsar: n => ctl[n]?.(),
    // fija el tiempo (para capturas deterministas) o lo libera con null
    fijarTiempo: t => { tFijo = t; },
    // mueve la cámara: [x,y,z] y objetivo [x,y,z]
    camara: (p, o) => { camera.position.set(...p); if (o) controls.target.set(...o); controls.update(); },
    listo: false, info: () => renderer.info.render,
  };
  window.banco = banco;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), .05), t = tFijo ?? clock.elapsedTime;
    controls.update();
    for (const f of hooks) f(t, dt);
    composer ? composer.render() : renderer.render(scene, camera);
    if (++frames === 30) banco.listo = true;
  });
  return banco;
}

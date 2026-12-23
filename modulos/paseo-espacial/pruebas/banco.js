// Banco de pruebas del paseo espacial: renderer, luces parecidas a las finales, cámara orbital y bucle.
// Uso: const B = await crearBanco({ casco: 'real' | 'stub', calidad: 'alta' });  window.__banco = B
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const SUN_DIR = new THREE.Vector3(0.62, 0.55, 0.56).normalize(); // hacia el sol (proa, arriba, estribor)

function estrellas(n = 6000, r = 2500) {
  const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3), c = new Float32Array(n * 3);
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    const u = rnd() * 2 - 1, a = rnd() * Math.PI * 2, q = Math.sqrt(1 - u * u);
    p.set([Math.cos(a) * q * r, u * r, Math.sin(a) * q * r], i * 3);
    const k = 0.4 + rnd() * 1.6, t = rnd(); c.set([k * (0.8 + t * 0.2), k * 0.82, k * (0.9 + (1 - t) * 0.3)], i * 3);
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const m = new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, depthWrite: false });
  const pts = new THREE.Points(g, m); pts.renderOrder = -10; pts.frustumCulled = false; return pts;
}

function cieloGradiente() {
  // esfera: arriba violeta muy oscuro, abajo resplandor azulado del planeta
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uSun: { value: SUN_DIR } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `varying vec3 vD; uniform vec3 uSun;
      void main(){ vec3 d = normalize(vD);
        vec3 c = mix(vec3(0.010,0.006,0.025), vec3(0.03,0.015,0.07), smoothstep(-0.2,0.6,d.y));
        float planet = smoothstep(-0.15,-0.45,d.y); c = mix(c, vec3(0.05,0.09,0.20), planet);
        c += vec3(1.0,0.85,0.7) * pow(max(dot(d,uSun),0.),400.)*30. + vec3(0.6,0.4,1.0)*pow(max(dot(d,uSun),0.),8.)*0.08;
        gl_FragColor = vec4(c,1.); }`,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(2800, 48, 24), m); s.renderOrder = -11; s.frustumCulled = false; return s;
}

export async function crearBanco({ casco = 'stub', calidad = 'alta', bloom = true, orbit = true, layoutUrl = '/nave-3d/layout.json', w, h } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(w || innerWidth, h || innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = calidad !== 'baja'; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, (w || innerWidth) / (h || innerHeight), 0.05, 6000);
  scene.add(camera);

  // entorno de reflejos (el definitivo será el PMREM del cielo de universo-3d y el planeta)
  const envScene = new THREE.Scene(); envScene.add(cieloGradiente());
  const pm = new THREE.PMREMGenerator(renderer); const envRT = pm.fromScene(envScene, 0.02, 0.1, 5000); pm.dispose();
  scene.environment = envRT.texture;
  const sky = cieloGradiente(), stars = estrellas(); scene.add(sky, stars);

  const sun = new THREE.DirectionalLight(0xfff1e0, 3.2);
  sun.castShadow = calidad !== 'baja';
  sun.shadow.mapSize.set(calidad === 'alta' ? 4096 : 2048, calidad === 'alta' ? 4096 : 2048);
  const sc = sun.shadow.camera; sc.left = -55; sc.right = 55; sc.top = 55; sc.bottom = -55; sc.near = 1; sc.far = 400;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(0x6a58b0, 0x1c3a6a, 0.35));

  const layout = await (await fetch(layoutUrl)).json();
  const L = layout.ship.width, W = layout.ship.depth;
  const center = new THREE.Vector3(L / 2, 1.5, W / 2);
  sun.position.copy(center).addScaledVector(SUN_DIR, 150); sun.target.position.copy(center);

  let hull = null;
  if (casco) {
    const mod = await import(casco === 'real' ? '/modulos/paseo-espacial/casco.js?v=' + Date.now() : '/pruebas/casco-stub.js');
    hull = mod.buildHull(layout, { calidad });
    scene.add(hull.object);
  }

  let composer = null;
  if (bloom && calidad !== 'baja') {
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(w || innerWidth, h || innerHeight), 0.55, 0.5, 0.85));
    composer.addPass(new OutputPass());
  }

  const controls = orbit ? new OrbitControls(camera, renderer.domElement) : null;
  if (controls) { controls.target.copy(center); controls.enableDamping = true; }
  camera.position.set(L * 0.85, 22, W + 60); camera.lookAt(center);

  const hooks = [];
  const clock = new THREE.Clock();
  let t = 0, paused = false;
  function vista(nombre) {
    const a = hull?.anchors || {};
    const set = (p, q) => { camera.position.copy(p); controls?.target.copy(q); camera.lookAt(q); };
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const pre = {
      general: () => set(V(L * 0.92, 26, W + 58), V(L * 0.45, 0, W / 2)),
      estribor: () => set(V(L / 2, 3, W + 72), V(L / 2, 1, W / 2)),
      babor: () => set(V(L / 2, 3, -72), V(L / 2, 1, W / 2)),
      popa: () => set(V(-48, 12, W / 2 + 26), V(L * 0.2, 0, W / 2)),
      proa: () => set(V(L + 42, 9, W / 2 - 20), V(L * 0.7, 1, W / 2)),
      dorsal: () => set(V(L / 2, 80, W / 2 + 0.01), V(L / 2, 0, W / 2)),
      ventral: () => set(V(L / 2, -55, W / 2 + 30), V(L / 2, 0, W / 2)),
      esclusa: () => a.hatch && set(a.hatch.center.clone().addScaledVector(a.hatch.outward, 9).add(V(-3, 2.5, 0)), a.hatch.center),
      dentro: () => a.hatch && set(a.hatch.inside.clone().add(V(0, 0.3, -1.5)), a.hatch.center),
      sensor: () => a.sensor && set(a.sensor.position.clone().addScaledVector(a.sensor.normal, 3).addScaledVector(a.sensor.up, 1.2).add(V(0, 0, 1.5)), a.sensor.position),
    };
    (a.welds || []).forEach((w, i) => { pre['soldadura-' + (i + 1)] = () => set(w.position.clone().addScaledVector(w.normal, 2.6).addScaledVector(w.tangent, -1), w.position); });
    (a.vistas || []).forEach(v => { pre[v.id] = () => set(v.position, v.target); });
    if (!pre[nombre]) return 'vistas: ' + Object.keys(pre).join(', ');
    pre[nombre](); render(); return nombre;
  }
  function render() { stars.position.copy(camera.position); sky.position.copy(camera.position); if (composer) composer.render(); else renderer.render(scene, camera); }
  function frame(dt = 1 / 60) { t += dt; controls?.update(); hull?.update?.(dt, t, camera); for (const f of hooks) f(dt, t); render(); }
  function loop() { requestAnimationFrame(loop); if (paused) return; frame(Math.min(clock.getDelta(), 0.05)); }
  loop();
  addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); composer?.setSize(innerWidth, innerHeight); });
  const B = { THREE, renderer, scene, camera, controls, hull, layout, sun, composer, SUN_DIR,
    onFrame: f => (hooks.push(f), () => hooks.splice(hooks.indexOf(f), 1)),
    vista, render, frame, pause: (b = true) => { paused = b; }, get t() { return t; } };
  window.__banco = B; window.__listo = true;
  return B;
}

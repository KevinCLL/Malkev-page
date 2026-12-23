// Paseo espacial · entorno: cielo, planeta de fondo, sol, destello, reflejos (IBL) y postproceso.
// Dos escenas: la de fondo (cielo de universo-3d + planeta, en su propia escala y con su propia cámara,
// que solo copia la orientación) y la escena del paseo (casco, traje, efectos). Se pintan una sobre otra.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

// Hacia el sol: proa, por encima y a estribor (ilumina el lomo y el flanco de la esclusa; el planeta queda en cuarto).
export const SUN_DIR = new THREE.Vector3(0.62, 0.55, 0.56).normalize();

// Paletas del cielo por planeta (las mismas que usa el viaje por el universo).
const CIELOS = {
  thalassa: [0x3b2bd0, 0x18a7d4, 0x9a4fff], verdalia: [0x6b26b8, 0x22c49a, 0xff5fb0], brasa: [0x7a1f6a, 0xd2602a, 0xff3d6e],
  gelida: [0x2a3fb0, 0x5fd8ff, 0xb18cff], opalia: [0x3a1890, 0x3ad0ff, 0xff7ae0], izaro: [0x4f22b0, 0x2fa6c9, 0xe07dff], abismo: [0x40136e, 0xb0502a, 0x7a2cff],
};

/** Pinta el fondo y después la escena del paseo encima (limpiando solo la profundidad). */
class DosEscenasPass extends Pass {
  constructor(env) { super(); this.env = env; this.needsSwap = false; }
  render(renderer, writeBuffer, readBuffer) {
    const ac = renderer.autoClear; renderer.autoClear = false;
    renderer.setRenderTarget(this.renderToScreen ? null : readBuffer);
    this.env.pintar(renderer);
    renderer.autoClear = ac;
  }
}

function lienzo(n, dibujar) {
  const c = document.createElement('canvas'); c.width = c.height = n; dibujar(c.getContext('2d'), n);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Cielo de reserva (si universo-3d no carga): estrellas con color, una banda galáctica y nebulosa lila.
function cieloReserva(scene, { radius = 900, palette = CIELOS.thalassa } = {}) {
  const group = new THREE.Group(); group.renderOrder = -10;
  const [a, b, c] = palette.map(h => new THREE.Color(h));
  const neb = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false,
    uniforms: { uA: { value: a }, uB: { value: b }, uC: { value: c } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vD; uniform vec3 uA, uB, uC;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
      float n(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float fbm(vec3 p){ float s=0., k=.5; for(int i=0;i<5;i++){ s+=k*n(p); p*=2.07; k*=.5; } return s; }
      void main(){ vec3 d = normalize(vD); float band = exp(-pow(dot(d, normalize(vec3(.25,1.,.35)))*3.2, 2.));
        float f = fbm(d*3.1), g = fbm(d*7.3+3.);
        vec3 col = vec3(.004,.003,.012) + uA*.05*band*f + uB*.03*band*g*g + uC*.025*pow(f,3.);
        gl_FragColor = vec4(col, 1.); }`,
  }));
  neb.renderOrder = -10; group.add(neb);
  const N = 9000, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
  let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) {
    const u = r() * 2 - 1, t = r() * Math.PI * 2, q = Math.sqrt(1 - u * u);
    pos.set([Math.cos(t) * q * radius * 0.95, u * radius * 0.95, Math.sin(t) * q * radius * 0.95], i * 3);
    const k = 0.35 + Math.pow(r(), 6) * 6, w = r(); col.set([k * (0.85 + 0.25 * w), k * 0.86, k * (1.05 - 0.2 * w)], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 1.5, sizeAttenuation: false, vertexColors: true, depthWrite: false, depthTest: false }));
  pts.renderOrder = -9; group.add(pts);
  scene.add(group);
  return { object: group, update(t, cam) { if (cam) cam.getWorldPosition(group.position); }, dispose() { scene.remove(group); neb.geometry.dispose(); neb.material.dispose(); g.dispose(); pts.material.dispose(); } };
}

// Planeta de reserva: océano violeta con nubes y atmósfera (si universo-3d/planets no carga).
function planetaReserva(sunDir) {
  const R = 60;
  const mat = new THREE.ShaderMaterial({
    uniforms: { uSun: { value: sunDir.clone() } },
    vertexShader: 'varying vec3 vN; varying vec3 vP; void main(){ vN = normalize(mat3(modelMatrix)*normal); vec4 w = modelMatrix*vec4(position,1.); vP = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform vec3 uSun; varying vec3 vN; varying vec3 vP;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
      float n(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float fbm(vec3 p){ float s=0., k=.5; for(int i=0;i<6;i++){ s+=k*n(p); p*=2.03; k*=.5; } return s; }
      void main(){ vec3 N = normalize(vN); float l = dot(N, normalize(uSun));
        float land = smoothstep(.55,.6, fbm(N*3.));
        vec3 sea = vec3(.02,.05,.16), ground = vec3(.16,.12,.24);
        float cl = smoothstep(.5,.8, fbm(N*6.+vec3(4.)));
        vec3 c = mix(mix(sea, ground, land), vec3(1.), cl*.85) * max(l, 0.) * 2.2;
        vec3 V = normalize(cameraPosition - vP); float rim = pow(1. - max(dot(N, V), 0.), 3.);
        c += vec3(.35,.45,1.) * rim * smoothstep(-.25,.4,l) * 1.6;
        gl_FragColor = vec4(c, 1.); }`,
  });
  const object = new THREE.Mesh(new THREE.SphereGeometry(R, 128, 64), mat);
  return { object, radius: R, info: { nombre: 'Thalassa', estrella: { color: 0xfff2e2 } }, update() {}, dispose() { object.geometry.dispose(); mat.dispose(); } };
}

/**
 * createEnvironment(renderer, scene, camera, opts) → env
 * opts: { calidad, planeta ('thalassa'|… ids de universo-3d | null), universoUrl, hull (para ajustar la sombra), sunDir }
 * env: { ready (Promise), bgScene, bgCamera, sun, sunDir, planetInfo, update(dt, t), render(), setSize(w, h), dispose() }
 */
export function createEnvironment(renderer, scene, camera, opts = {}) {
  const calidad = opts.calidad || 'alta';
  const sunDir = (opts.sunDir || SUN_DIR).clone().normalize();
  const planetaId = opts.planeta === undefined ? 'thalassa' : opts.planeta;
  const palette = CIELOS[planetaId] || CIELOS.thalassa;
  const base = opts.universoUrl ? new URL(opts.universoUrl, location.href) : new URL('../../universo-3d/universo.js', import.meta.url);

  // ---------- escena de fondo (cielo + planeta), con su propia cámara
  const bgScene = new THREE.Scene();   // planeta (y sus luces)
  const skyScene = new THREE.Scene();  // cielo: se pinta antes que el planeta (sus estrellas no usan profundidad)
  const bgCamera = new THREE.PerspectiveCamera(camera.fov, camera.aspect, 0.5, 6000);
  const bgSun = new THREE.DirectionalLight(0xffffff, 3); bgSun.position.copy(sunDir).multiplyScalar(100); bgScene.add(bgSun);
  bgScene.add(new THREE.AmbientLight(0x6a5aa0, 0.06));
  let sky = cieloReserva(skyScene, { radius: 900, palette });
  let planet = null, planetInfo = null;
  // el planeta, abajo (hacia el vientre de la nave), llenando medio cielo
  const planetDir = new THREE.Vector3(0.15, -1, 0.45).normalize();

  // ---------- luces de la escena del paseo
  const starColor = new THREE.Color(0xfff2e2);
  const sun = new THREE.DirectionalLight(starColor, 3.1);
  sun.castShadow = calidad !== 'baja';
  const sm = calidad === 'alta' ? 4096 : 2048;
  sun.shadow.mapSize.set(sm, sm);
  sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.035;
  sun.shadow.radius = 2;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(0x7a64c8, 0x284c88, 0.32); // cielo lila arriba, brillo azulado del planeta abajo
  scene.add(hemi);

  // ajusta la caja de sombra al casco visto desde el sol
  function ajustarSombra() {
    const b = opts.hull?.bounds ? opts.hull.bounds.clone() : new THREE.Box3(new THREE.Vector3(-15, -5, -3), new THREE.Vector3(76, 9, 27));
    b.expandByScalar(4);
    const c = b.getCenter(new THREE.Vector3());
    sun.target.position.copy(c); sun.position.copy(c).addScaledVector(sunDir, 160);
    sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
    const view = new THREE.Matrix4().lookAt(sun.position, c, Math.abs(sunDir.y) > 0.98 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0));
    const inv = new THREE.Matrix4().makeBasis(...[0, 1, 2].map(i => new THREE.Vector3().setFromMatrixColumn(view, i))).invert();
    const p = new THREE.Vector3(); let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (let i = 0; i < 8; i++) {
      p.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).sub(sun.position).applyMatrix4(inv);
      x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y);
    }
    const sc = sun.shadow.camera; sc.left = x0; sc.right = x1; sc.bottom = y0; sc.top = y1; sc.near = 1; sc.far = 340; sc.updateProjectionMatrix();
  }
  ajustarSombra();

  // ---------- destello del sol: capa en pantalla con fantasmas lila; se oculta si el casco tapa el sol (sdf)
  let flare = null;
  if (calidad !== 'baja') {
    const disco = lienzo(256, (g, n) => { const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); r.addColorStop(0, 'rgba(255,250,240,1)'); r.addColorStop(0.1, 'rgba(255,236,214,.8)'); r.addColorStop(0.32, 'rgba(200,170,255,.18)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, n, n); });
    const rayos = lienzo(256, (g, n) => { g.translate(n / 2, n / 2); for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 6 * (i ? 1 : 0.5)); const r = g.createLinearGradient(-n / 2, 0, n / 2, 0); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(0.5, 'rgba(255,245,235,.55)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(-n / 2, -1.2, n, 2.4); } });
    const anillo = lienzo(256, (g, n) => { const r = g.createRadialGradient(n / 2, n / 2, n * 0.3, n / 2, n / 2, n / 2); r.addColorStop(0, 'rgba(0,0,0,0)'); r.addColorStop(0.75, 'rgba(170,140,255,.30)'); r.addColorStop(0.86, 'rgba(120,220,255,.22)'); r.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = r; g.fillRect(0, 0, n, n); });
    const hexa = lienzo(128, (g, n) => { g.translate(n / 2, n / 2); g.beginPath(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * n * 0.42, Math.sin(a) * n * 0.42); } g.closePath(); const r = g.createRadialGradient(0, 0, 0, 0, 0, n * 0.45); r.addColorStop(0, 'rgba(190,160,255,.4)'); r.addColorStop(1, 'rgba(140,110,240,.1)'); g.fillStyle = r; g.fill(); });
    const fScene = new THREE.Scene(), fCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const geo = new THREE.PlaneGeometry(1, 1);
    // [textura, tamaño en px (a 1080 de alto), posición en la línea sol→centro (0 sol, 1 reflejo), color (HDR), intensidad]
    const defs = [[disco, 520, 0, 0xfff4e6, 1.25], [rayos, 760, 0, 0xfff0e0, 0.9], [anillo, 300, 0, 0xd8c8ff, 0.55],
      [hexa, 70, 0.42, 0xb89cf0, 0.5], [hexa, 110, 0.6, 0x7fe3ff, 0.35], [hexa, 46, 0.74, 0xff9ad5, 0.4], [hexa, 170, 0.9, 0xb89cf0, 0.28], [anillo, 240, 1.12, 0x9a7cff, 0.3]];
    const els = defs.map(([map, px, k, col, I]) => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, color: new THREE.Color(col).multiplyScalar(I), transparent: true, blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, toneMapped: false }));
      m.userData = { px, k, I, base: m.material.color.clone() }; m.frustumCulled = false; fScene.add(m); return m;
    });
    const ndc = new THREE.Vector3(), probe = new THREE.Vector3();
    let vis = 0;
    flare = {
      fScene, fCam,
      update(dt, cam, camPos) {
        ndc.copy(camPos).addScaledVector(sunDir, 1000).project(cam);
        const delante = ndc.z < 1 && Math.abs(ndc.x) < 1.6 && Math.abs(ndc.y) < 1.6;
        let tapado = !delante;
        if (!tapado && opts.hull?.sdf) { // trazado de esferas hacia el sol contra el casco
          probe.copy(camPos); let recorrido = 0;
          for (let i = 0; i < 72 && recorrido < 220; i++) { const d = opts.hull.sdf(probe); if (d < 0.04) { tapado = true; break; } const paso = Math.max(d, 0.06); probe.addScaledVector(sunDir, paso); recorrido += paso; }
        }
        vis += ((tapado ? 0 : 1) - vis) * Math.min(1, dt * 9);
        const h = renderer.domElement.height || 1080, w = renderer.domElement.width || 1920, esc = h / 1080;
        const borde = 1 - Math.min(1, Math.max(0, (Math.hypot(ndc.x, ndc.y) - 0.9) / 0.7));
        for (const m of els) {
          const { px, k, base } = m.userData;
          m.position.set(ndc.x * (1 - 2 * k), ndc.y * (1 - 2 * k), 0);
          const s = px * esc * 2; m.scale.set(s / w, s / h, 1);
          m.material.color.copy(base).multiplyScalar(vis * borde);
          m.visible = vis > 0.01;
        }
      },
      dispose() { geo.dispose(); els.forEach(m => m.material.dispose()); [disco, rayos, anillo, hexa].forEach(t => t.dispose()); },
    };
  }

  // ---------- reflejos: PMREM del fondo (cielo + planeta), se rehace cuando carga el cielo bueno
  let envRT = null;
  const pmrem = new THREE.PMREMGenerator(renderer);
  function rehacerReflejos() {
    const old = envRT;
    sky.update?.(0, null); sky.object?.position?.set(0, 0, 0);
    bgCamera.position.set(0, 0, 0);
    const so = sky.object; if (so) bgScene.add(so);   // cielo y planeta juntos solo para el mapa de reflejos
    envRT = pmrem.fromScene(bgScene, 0.035, 0.5, 5000);
    if (so) skyScene.add(so);
    scene.environment = envRT.texture;
    old?.dispose();
  }
  rehacerReflejos();

  // ---------- postproceso
  let composer = null, bloom = null;
  const size = renderer.getSize(new THREE.Vector2());
  if (calidad !== 'baja') {
    const rt = new THREE.WebGLRenderTarget(size.x * renderer.getPixelRatio(), size.y * renderer.getPixelRatio(), { type: THREE.HalfFloatType, samples: calidad === 'alta' ? 4 : 0 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new DosEscenasPass(api()));
    bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), calidad === 'alta' ? 0.62 : 0.5, 0.55, 0.86);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }

  // ---------- carga asíncrona del cielo y el planeta de universo-3d
  const ready = (async () => {
    try {
      const mod = await import(base.href);
      if (mod.createSkybox) {
        const nuevo = mod.createSkybox(skyScene, { radius: 900, starCount: calidad === 'baja' ? 6000 : 12000, palette, star: { dir: sunDir.toArray(), color: starColor.getHex(), intensity: 1 } });
        sky.dispose(); sky = nuevo;
      }
    } catch (e) { console.warn('[paseo] cielo de universo-3d no disponible, uso el de reserva', e); }
    if (planetaId) {
      try {
        const pm = await import(new URL('planets/' + planetaId + '.js', base).href);
        planet = (pm.default || pm.create)(THREE, { sunDir: sunDir.clone(), renderer });
      } catch (e) { console.warn('[paseo] planeta de universo-3d no disponible, uso uno de reserva', e); planet = planetaReserva(sunDir); }
      const ang = THREE.MathUtils.degToRad(42); // radio angular aparente
      planet.object.position.copy(planetDir).multiplyScalar(planet.radius / Math.sin(ang));
      bgScene.add(planet.object);
      planetInfo = planet.info || null;
      if (planetInfo?.estrella?.color != null) { starColor.setHex(planetInfo.estrella.color); sun.color.copy(starColor); }
    }
    rehacerReflejos();
    return true;
  })();

  const q = new THREE.Quaternion(), camPos = new THREE.Vector3();
  function pintar(r) {
    r.setClearColor(0x000000, 1); r.clear(true, true, true);
    r.render(skyScene, bgCamera);
    r.render(bgScene, bgCamera);
    r.clearDepth();
    r.render(scene, camera);
    if (flare) r.render(flare.fScene, flare.fCam);
  }
  function api() { return { pintar }; }
  const ctxPlaneta = { camera: bgCamera, sunDir, renderer, scene: bgScene };
  let t = 0;
  return {
    ready, bgScene, skyScene, bgCamera, sun, hemi, sunDir, composer, bloom,
    get planetInfo() { return planetInfo; },
    update(dt, tt) {
      t = tt ?? (t + dt);
      camera.updateMatrixWorld();
      camera.getWorldQuaternion(q); camera.getWorldPosition(camPos);
      bgCamera.quaternion.copy(q); bgCamera.position.set(0, 0, 0);
      if (bgCamera.fov !== camera.fov || bgCamera.aspect !== camera.aspect) { bgCamera.fov = camera.fov; bgCamera.aspect = camera.aspect; bgCamera.updateProjectionMatrix(); }
      bgCamera.updateMatrixWorld();
      sky.update(t, bgCamera);
      planet?.update?.(dt, t, ctxPlaneta);
      flare?.update(dt, camera, camPos);
    },
    render() {
      const w = renderer.domElement.width, h = renderer.domElement.height;
      if (composer && (composer._w !== w || composer._h !== h)) {
        const s = renderer.getSize(new THREE.Vector2());
        composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(s.x, s.y); composer._w = w; composer._h = h;
      }
      if (composer) composer.render();
      else { const ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(null); pintar(renderer); renderer.autoClear = ac; }
    },
    setBloom(on) { if (bloom) bloom.enabled = on; },
    dispose() {
      scene.remove(sun, sun.target, hemi); sun.dispose?.();
      flare?.dispose();
      sky?.dispose?.();
      if (planet) { bgScene.remove(planet.object); planet.dispose?.(); planet.object.traverse?.(o => { o.geometry?.dispose?.(); }); }
      if (scene.environment === envRT?.texture) scene.environment = null;
      envRT?.dispose(); pmrem.dispose();
      if (composer) { composer.renderTarget1.dispose(); composer.renderTarget2.dispose(); bloom?.dispose?.(); composer.passes.forEach(p => p.dispose?.()); }
    },
  };
}

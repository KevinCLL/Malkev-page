// Viaje por el universo · La Malkevnia
// Módulo autocontenido (three@0.160.0, importado como 'three').
// API: createUniverse({ canvas, container, onExit, intro }) y createSkybox(scene, opts). Ver README.md.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const BASE = new URL('.', import.meta.url);
const { clamp, lerp, smoothstep, degToRad, radToDeg } = THREE.MathUtils;

// ============================================================ shared GLSL
const NOISE = /* glsl */`
vec3 hash3(vec3 p){ p = vec3(dot(p,vec3(127.1,311.7,74.7)), dot(p,vec3(269.5,183.3,246.1)), dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5453123); }
float noise3(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f);
  vec3 a=hash3(i), b=hash3(i+vec3(1,0,0)), c=hash3(i+vec3(0,1,0)), d=hash3(i+vec3(1,1,0));
  vec3 e=hash3(i+vec3(0,0,1)), g=hash3(i+vec3(1,0,1)), h=hash3(i+vec3(0,1,1)), k=hash3(i+vec3(1,1,1));
  return mix(mix(mix(a.x,b.x,f.x),mix(c.x,d.x,f.x),f.y), mix(mix(e.x,g.x,f.x),mix(h.x,k.x,f.x),f.y), f.z); }
float fbm(vec3 p){ float s=0., a=.5; for(int i=0;i<6;i++){ s+=a*noise3(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
`;
const FS_VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const DIR_VERT = 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }';

// small seeded generator: the same sky on every visit
function seeded(a) { return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ============================================================ sky (nebula + stars + galaxies + star glare)
// Nebula fields (palette-independent), computed once into a cube map. abismo.js mirrors these formulas: change both or neither.
const NEBULA_FIELDS = /* glsl */`
  vec4 nebulaFields(vec3 d){
    vec3 gN = normalize(vec3(0.25, 1.0, 0.35));
    float bx = dot(d, gN) * 3.2;
    float band = exp(-bx * bx);
    vec3 q = d * 2.2;
    float w = fbm(q);
    vec3 r = q + 1.8 * vec3(fbm(q + w + 3.1), fbm(q + w + 7.7), fbm(q + w + 1.3));
    float n = fbm(r);
    float n2 = fbm(r * 2.7 + 11.0);
    float dust = smoothstep(0.42, 0.75, fbm(d * 6.0 + r * 0.6));
    float dk = 1.0 - dust * 0.75 * band;
    float dens = pow(smoothstep(0.3, 0.9, n), 1.6) * (0.25 + 1.2 * band);
    float b6 = band * band * band; b6 *= b6;
    return vec4(smoothstep(0.35, 0.75, n), smoothstep(0.55, 0.85, n2) * 0.7, dens * 0.55 * dk, b6 * n2 * n2 * 0.35 * dk);
  }`;
const NEBULA_SHADE = /* glsl */`
  vec3 nebulaShade(vec4 f, vec3 A, vec3 B, vec3 C, float warp){
    vec3 col = mix(mix(A, B, f.x), C, f.y);
    vec3 neb = col * f.z + vec3(1.0, 0.82, 0.95) * f.w + vec3(0.03, 0.015, 0.06) * (0.6 + 0.4 * f.x);
    return neb * (1.0 + warp * 0.25);
  }`;
// tone mapping + colour space chunks: no-ops when drawn into the engine's linear half-float target,
// correct when a host renders the skybox straight to its canvas
const SKY_OUT = `
        #include <tonemapping_fragment>
        #include <colorspace_fragment>`;

// `scene` holds the only program it needs, so whoever is in no hurry can have it compiled before asking for the bake.
function nebulaOven() {
  const scene = new THREE.Scene();
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, toneMapped: false, vertexShader: DIR_VERT,
    fragmentShader: NOISE + NEBULA_FIELDS + 'varying vec3 vDir; void main(){ gl_FragColor = nebulaFields(normalize(vDir)); }' });
  const geo = new THREE.SphereGeometry(10, 32, 16);
  scene.add(new THREE.Mesh(geo, mat));
  return { scene, dispose() { geo.dispose(); mat.dispose(); },
    bake(renderer, size) {
      const hf = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
      const rt = new THREE.WebGLCubeRenderTarget(size, { type: hf ? THREE.HalfFloatType : THREE.UnsignedByteType, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      const prevAutoClear = renderer.autoClear; renderer.autoClear = true;
      new THREE.CubeCamera(0.1, 100, rt).update(renderer, scene);
      renderer.autoClear = prevAutoClear;
      return rt;
    } };
}

// Builds a group of radius ~1500 meant to be drawn "at infinity" (no depth test/write, negative renderOrder,
// opaque queue so it is always drawn before the host's own geometry). Returns uniforms to drive it.
// The nebula is baked at once if there is a renderer, after the first frame if there isn't, and only when asked with `manual`.
function buildSky({ starCount = 26000, dpr = 0, renderer = null, manual = false, bakeSize = 512, halo = 1 } = {}) {
  const group = new THREE.Group();
  const rnd = seeded(20261106);
  const u = {
    uTime: { value: 0 }, uWarp: { value: 0 }, uPx: { value: dpr || 1 }, uDim: { value: 0 }, tNeb: { value: null },
    uA: { value: new THREE.Color(0x5a2bd0) }, uB: { value: new THREE.Color(0x1fb6c9) }, uC: { value: new THREE.Color(0xff4fa8) },
  };
  let cube = null, dead = false, oven = null;
  const nebulaScene = () => (oven || (oven = nebulaOven())).scene;
  function bake(r) {
    if (dead) return;
    const old = cube; nebulaScene();
    try { cube = oven.bake(r, bakeSize); u.tNeb.value = cube.texture; old?.dispose(); } catch (e) { console.warn('universo: no se pudo precalcular la nebulosa', e); }
    oven.dispose(); oven = null;
  }
  const nebula = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: u, vertexShader: DIR_VERT,
    fragmentShader: NEBULA_SHADE + `varying vec3 vDir; uniform float uWarp, uDim; uniform vec3 uA, uB, uC; uniform samplerCube tNeb;
      void main(){ gl_FragColor = vec4(nebulaShade(textureCube(tNeb, normalize(vDir)), uA, uB, uC, uWarp) * (1.0 - 0.6*uDim), 1.0);${SKY_OUT} }`,
  }));
  nebula.renderOrder = -10; nebula.frustumCulled = false;
  if (renderer) bake(renderer);
  let asked = !!renderer || manual;
  nebula.onBeforeRender = (r) => {
    if (!dpr) u.uPx.value = r.getPixelRatio();                               // stars keep their size at any resolution
    if (!asked) { asked = true; queueMicrotask(() => bake(r)); }            // no renderer given: bake right after the first frame
  };
  group.add(nebula);

  // stars: a power law of brightness (many faint, few bright), real star colours, a dusty milky-way band and some bright ones with soft spikes
  const TINT = [[0.62, 0.74, 1.0], [0.82, 0.88, 1.0], [1.0, 0.98, 0.95], [1.0, 0.9, 0.74], [1.0, 0.76, 0.54], [0.93, 0.74, 1.0]], CUM = [0.12, 0.42, 0.68, 0.85, 0.94, 1];
  const makeStars = (count, radius, bandBias, hero) => {
    const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), sz = new Float32Array(count), ph = new Float32Array(count);
    const gN = new THREE.Vector3(0.25, 1.0, 0.35).normalize(), v = new THREE.Vector3();
    const gauss = () => (rnd() + rnd() + rnd() + rnd() - 2) * 0.62;
    for (let i = 0; i < count; i++) {
      do v.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1); while (v.lengthSq() > 1 || v.lengthSq() < 0.01);
      v.normalize();
      const inBand = rnd() < bandBias;
      if (inBand) { v.addScaledVector(gN, -v.dot(gN)).normalize().addScaledVector(gN, gauss() * 0.26).normalize(); }
      v.multiplyScalar(radius); pos.set([v.x, v.y, v.z], i * 3);
      const t = rnd(), c = TINT[CUM.findIndex((k) => t <= k)];
      const f = hero ? 0.55 + 0.45 * Math.pow(rnd(), 2) : Math.min(3.4, 0.2 * Math.pow(1 - rnd() * 0.9995, -0.55)) * (inBand ? 0.8 : 1.1);
      col.set([c[0] * f, c[1] * f, c[2] * f], i * 3);
      sz[i] = hero ? 15 + 30 * Math.pow(rnd(), 2.2) : 2.1 + 0.55 * Math.min(2.4, f); ph[i] = rnd() * 100;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(sz, 1));
    g.setAttribute('phase', new THREE.BufferAttribute(ph, 1));
    const p = new THREE.Points(g, new THREE.ShaderMaterial({
      depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexColors: true,
      uniforms: { uTime: u.uTime, uPx: u.uPx, uDim: u.uDim },
      vertexShader: `attribute float size; attribute float phase; varying vec3 vC; uniform float uTime, uPx, uDim;
        void main(){ vC = color * (0.88 + 0.12*sin(uTime*(0.8+fract(phase)*1.8) + phase)) * (1.0 - 0.75*uDim);
          gl_PointSize = size * uPx; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: hero
        ? `varying vec3 vC;
        void main(){ vec2 p = gl_PointCoord*2.-1.; float r = length(p);
          float a = exp(-r*r*260.0)*7.0 + exp(-r*13.0)*0.55 + exp(-r*5.0)*0.045;
          vec2 q = abs(p); a += (exp(-q.x*85.0)*exp(-q.y*5.5) + exp(-q.y*85.0)*exp(-q.x*5.5)) * 0.30;
          gl_FragColor = vec4(mix(vC, vec3(dot(vC, vec3(0.34))), exp(-r*22.0)*0.6) * a * (1.0 - smoothstep(0.7, 1.0, r)), 1.0);${SKY_OUT} }`
        : `varying vec3 vC;
        void main(){ vec2 p = gl_PointCoord*2.-1.; float r = dot(p,p); gl_FragColor = vec4(vC * exp(-r*3.2), 1.0);${SKY_OUT} }`,
    }));
    p.renderOrder = -9; p.frustumCulled = false;
    return p;
  };
  group.add(makeStars(starCount, 1200, 0.55, false));
  group.add(makeStars(Math.round(starCount / 150), 1190, 0.35, true));

  const galaxyMat = (seed, tint) => new THREE.ShaderMaterial({
    depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uSeed: { value: seed }, uTint: { value: new THREE.Color(tint) }, uDim: u.uDim },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: NOISE + `varying vec2 vUv; uniform float uSeed, uDim; uniform vec3 uTint;
      void main(){ vec2 p = vUv; float r = length(p); float a = atan(p.y, p.x + 1e-6);
        float arms = 0.5+0.5*cos(2.0*(a - log(r+0.02)*3.2) + uSeed);
        float n = fbm(vec3(p*6.0, uSeed));
        float disk = exp(-r*4.0) * (0.35 + 0.9*arms*n);
        float core = exp(-r*r*90.0)*2.0;
        vec3 c = mix(uTint, vec3(1.0,0.9,0.8), exp(-r*6.0)) * (disk + core);
        gl_FragColor = vec4(c * (1.0 - smoothstep(0.6, 1.0, r)) * (1.0 - uDim), 1.0);${SKY_OUT} }`,
  });
  [[0.6, 0.3, -0.75, 0x9b7bff, 60, 0.6], [-0.7, -0.25, -0.4, 0x63d6ff, 45, 2.1], [0.2, -0.6, 0.77, 0xff86c8, 52, 4.0], [-0.3, 0.75, 0.6, 0xd2b0ff, 38, 5.3]].forEach(([x, y, z, c, s, seed]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), galaxyMat(seed, c));
    m.position.set(x, y, z).normalize().multiplyScalar(1100); m.lookAt(0, 0, 0);
    m.rotateZ(seed); m.rotateX(0.5 + (seed % 1.7) * 0.4);   // inclined, never edge-on
    m.renderOrder = -8; m.frustumCulled = false;
    group.add(m);
  });

  // the sun of the system: disc + halo. The engine draws most of the halo in its lens pass (halo < 1), over the worlds, as a real lens would.
  const starU = { uColor: { value: new THREE.Color(0xffe2b0) }, uTime: u.uTime, uI: { value: 1 }, uHalo: { value: halo } };
  const glare = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: starU,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform vec3 uColor; uniform float uTime, uI, uHalo;
      void main(){ vec2 p = vUv; float r = length(p);
        float core = (1.0 - smoothstep(0.02, 0.035, r)) * 30.0;
        float halo = exp(-r*9.0)*3.5*mix(0.35, 1.0, uHalo) + exp(-r*3.0)*0.5*uHalo;
        float a = atan(p.y, p.x + 1e-6);
        float rays = pow(abs(cos(a*3.0)), 60.0)*exp(-r*3.5)*2.5 + pow(abs(cos(a*2.0 + 0.4)), 120.0)*exp(-r*2.2)*1.2;
        rays *= (0.85 + 0.15*sin(uTime*0.7 + a*7.0)) * uHalo;
        vec3 c = mix(uColor, vec3(1.0), clamp(core*0.05 + exp(-r*20.0), 0.0, 1.0)) * (core + halo + rays);
        float win = max(0.0, 1.0 - r); win *= win*(1.0 + 2.0*r);
        gl_FragColor = vec4(c * win * uI, 1.0);${SKY_OUT} }`,
  }));
  glare.renderOrder = -7; glare.frustumCulled = false;
  glare.scale.setScalar(520);
  group.add(glare);

  const dirTmp = new THREE.Vector3();
  return {
    group, u, starU, glare, bake, nebulaScene,
    setPalette(a, b, c) { u.uA.value.copy(a); u.uB.value.copy(b); u.uC.value.copy(c); },
    setStar(dir, color, intensity = 1) { dirTmp.copy(dir).normalize(); glare.position.copy(dirTmp).multiplyScalar(1000); starU.uColor.value.copy(color); starU.uI.value = intensity; glare.visible = intensity > 0.002; },
    faceCamera(q) { glare.quaternion.copy(q); },
    fixPx(v) { dpr = v; if (v) u.uPx.value = v; },
    dispose() { dead = true; oven?.dispose(); group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); cube?.dispose(); },
  };
}

/**
 * Lightweight skybox for other scenes (e.g. the bridge windows of La Malkevnia).
 * Adds stars + nebula + galaxies + a distant star glare to `scene` and follows the camera every update.
 * The nebula is computed once into a cube map: now if `renderer` is given, otherwise right after the first frame.
 * opts: { renderer, radius = 1500 (keep below camera.far), starCount = 12000, pixelRatio (default: follows the renderer), palette: [hexA, hexB, hexC], star: { dir:[x,y,z], color, intensity } }
 */
export function createSkybox(scene, opts = {}) {
  const radius = opts.radius ?? 1500;
  const sky = buildSky({ starCount: opts.starCount ?? 12000, dpr: opts.pixelRatio || 0, renderer: opts.renderer || null });
  sky.group.scale.setScalar(radius / 1500);
  const pal = (opts.palette || [0x5a2bd0, 0x1fb6c9, 0xff4fa8]).map((h) => new THREE.Color(h));
  sky.setPalette(...pal);
  const st = opts.star || { dir: [0.85, 0.22, 0.48], color: 0xffe2b0, intensity: 1 };
  const dir = st.dir.isVector3 ? st.dir : new THREE.Vector3(...st.dir);
  sky.setStar(dir, new THREE.Color(st.color), st.intensity ?? 1);
  scene.add(sky.group);
  const q = new THREE.Quaternion();
  return {
    object: sky.group,
    update(t, camera) { sky.u.uTime.value = t; if (camera) { camera.getWorldPosition(sky.group.position); camera.getWorldQuaternion(q); sky.faceCamera(q); } },
    setPalette(a, b, c) { sky.setPalette(new THREE.Color(a), new THREE.Color(b), new THREE.Color(c)); },
    setPixelRatio(v) { sky.fixPx(v); },
    dispose() { scene.remove(sky.group); sky.dispose(); },
  };
}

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
  nebula.userData.hornear = (r, ya) => { if (ya && asked) return; asked ||= !!ya; bake(r); };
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

// ============================================================ warp path planning (pure, testable)
const _UP = new THREE.Vector3(0, 1, 0);
// rotate unit vector a toward unit vector b by at most maxAng radians
function rotateToward(a, b, maxAng) {
  const ang = Math.acos(THREE.MathUtils.clamp(a.dot(b), -1, 1));
  if (ang < 1e-5) return a.clone();
  let axis = new THREE.Vector3().crossVectors(a, b);
  if (axis.lengthSq() < 1e-10) { axis = new THREE.Vector3().crossVectors(a, Math.abs(a.y) < 0.9 ? _UP : new THREE.Vector3(1, 0, 0)); }
  return a.clone().applyAxisAngle(axis.normalize(), Math.min(ang, maxAng));
}
/**
 * Warp route from S (current camera) to A (arrival point of `to`), as an arc-length parametrised curve.
 * It first pulls away from `from` (sweeping around it if the destination lies behind it), cruises,
 * then swings around `to` so it never crosses a world, its rings or its disk.
 * to = { pos, viewDistance, viewDir }, from = { pos, viewDistance } | null. Returns THREE.CatmullRomCurve3.
 */
export function planWarpPath(S, A, to, from) {
  const pts = [S.clone()];
  if (from) {
    const s = S.clone().sub(from.pos), dS = s.length(), sh = s.clone().normalize();
    const g = A.clone().sub(from.pos).normalize();
    const e = rotateToward(sh, g, Math.PI / 2);
    pts.push(from.pos.clone().addScaledVector(e, Math.max(dS * 1.3, from.viewDistance * 1.25)));
  }
  const h = (from ? pts[1] : S).clone().sub(to.pos).normalize();
  const gdir = rotateToward(to.viewDir.clone().normalize(), h, Math.PI / 2);
  const G = to.pos.clone().addScaledVector(gdir, to.viewDistance * 1.7);
  const E = pts[pts.length - 1];
  const L = E.distanceTo(G);
  if (L > to.viewDistance * 2) {
    const dir = G.clone().sub(E).normalize();
    const side = new THREE.Vector3().crossVectors(dir, _UP); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize();
    pts.push(E.clone().lerp(G, 0.5).addScaledVector(side, L * 0.06).addScaledVector(_UP, L * 0.035));
  }
  pts.push(G, A.clone());
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  curve.arcLengthDivisions = 600;
  return curve;
}

// ============================================================ route (order of the tour)
// sun/view = directions of the star and of the arrival point; shine = light the world throws back at the ship; chord = semitones over A1 of its drone
export const ROUTE_IDS = ['thalassa', 'verdalia', 'brasa', 'gelida', 'opalia', 'izaro', 'abismo'];
const ROUTE_DEF = [
  { id: 'thalassa', ly: 4.2,  exp: 1.0,  sun: [0.85, 0.22, 0.48], view: [-0.25, 0.18, 1.0], sky: [0x3b2bd0, 0x18a7d4, 0x9a4fff], shine: 0x3f86e0, chord: [0, 7, 12, 19, 24, 28] },
  { id: 'verdalia', ly: 11.7, exp: 1.0, sun: [-0.6, 0.3, 0.75],  view: [0.55, 0.12, 0.85], sky: [0x6b26b8, 0x22c49a, 0xff5fb0], shine: 0xd0568e, chord: [-3, 4, 9, 16, 21, 24] },
  { id: 'brasa',    ly: 26.3, exp: 0.9, sun: [0.3, 0.15, -1.0],  view: [0.9, 0.2, -0.15],  sky: [0x7a1f6a, 0xd2602a, 0xff3d6e], shine: 0xff5a18, glow: 1, chord: [-7, 0, 5, 12, 17, 20] },
  { id: 'gelida',   ly: 38.9, exp: 1.0, sun: [-0.9, 0.35, -0.2], view: [0.25, 0.22, 1.0],  sky: [0x2a3fb0, 0x5fd8ff, 0xb18cff], shine: 0x8fd8ee, chord: [-5, 2, 7, 14, 23, 26] },
  { id: 'opalia',   ly: 57.0, exp: 1.0, sun: [0.7, -0.2, 0.7],   view: [-0.4, 0.25, 0.9],  sky: [0x3a1890, 0x3ad0ff, 0xff7ae0], shine: 0x8f62ff, glow: 0.5, chord: [2, 9, 14, 21, 26, 29] },
  { id: 'izaro',    ly: 81.5, exp: 1.0, sun: [1.0, 0.18, 0.15],  view: [-0.2, 0.32, 1.0],  sky: [0x4f22b0, 0x2fa6c9, 0xe07dff], shine: 0xffb48c, chord: [-2, 5, 10, 17, 22, 26] },
  { id: 'abismo',   ly: 1240, exp: 0.95, sun: [0.0, 1.0, 0.0],    view: [0.15, 0.16, 1.0],  sky: [0x40136e, 0xb0502a, 0x7a2cff], shine: 0xc070ff, glow: 1, chord: [-9, -2, 3, 6, 10, 14] },
];

// ============================================================ no broken pixels
// One sample that is not a number, or larger than a half float can hold, comes out as a black dot, and any glow turns the dot into a black square. The known sources are fixed
// where they were (pow of a base a hair below zero is NaN on Direct3D, and only there); this filter ends every material of the ship and the worlds, before multisampling averages the damage.
const SANE = 'vec4 uvSane(vec4 c){ return any(equal(floatBitsToUint(c) & 0x7f800000u, uvec4(0x7f800000u))) ? vec4(0.0) : vec4(clamp(c.rgb, 0.0, 64.0), c.a); }';
const BUMP = 'return normalize( abs( fDet ) * surf_norm - vGrad );';
function saneBuiltIn(shader) {   // three's own lit materials; its bump mapping normalizes a zero vector on slivers
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\n' + SANE)
    .replace('#include <bumpmap_pars_fragment>', THREE.ShaderChunk.bumpmap_pars_fragment.replace(BUMP, 'vec3 nb = abs( fDet ) * surf_norm - vGrad; float nl = dot( nb, nb ); return nl > 1e-20 ? nb * inversesqrt( nl ) : surf_norm;'))
    .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor = uvSane( gl_FragColor );');
}
function sane(object) {
  object.traverse((o) => { for (const m of [].concat(o.material || [])) {
    if (m.isShaderMaterial) { if (!m.fragmentShader.includes('uvSane')) m.fragmentShader = m.fragmentShader.replace(/void\s+main\s*\(\s*(void)?\s*\)/, SANE + '\nvoid uvMain()') + '\nvoid main(){ uvMain(); gl_FragColor = uvSane(gl_FragColor); }'; }
    else if (m.isMeshStandardMaterial) m.onBeforeCompile = saneBuiltIn;
  } });
  return object;
}

// ============================================================ post-processing
// Soft bloom: 13-tap downsample chain + tent upsample (round halos, no square kernels), with a soft threshold and firefly taming.
class GlowPass extends Pass {
  constructor(strength = 0.5, threshold = 0.85, knee = 0.4, spread = 0.9, levels = 7) {
    super();
    Object.assign(this, { strength, threshold, knee, spread, needsSwap: false });
    this.mips = Array.from({ length: levels }, () => new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false }));
    const TAPS = `
      vec3 a=T(-2.,2.), b=T(0.,2.), c=T(2.,2.), d=T(-2.,0.), e=T(0.,0.), f=T(2.,0.), g=T(-2.,-2.), h=T(0.,-2.), i=T(2.,-2.), j=T(-1.,1.), k=T(1.,1.), l=T(-1.,-1.), m=T(1.,-1.);`;
    const mk = (fragmentShader, uniforms, extra) => new THREE.ShaderMaterial({ vertexShader: FS_VERT, fragmentShader, depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, ...uniforms }, ...extra });
    this.first = mk(`varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel, uThr;
      vec3 T(float x, float y){ vec3 c = texture2D(tSrc, vUv + vec2(x, y)*uTexel).rgb;
        if (!(c.r + c.g + c.b < 1e5)) c = vec3(0.0);   // also drops NaN
        c = clamp(c, 0.0, 50.0);
        float b = mix(dot(c, vec3(0.2126, 0.7152, 0.0722)), max(c.r, max(c.g, c.b)), 0.4);   // saturated neon glows too
        float s = clamp(b - uThr.x + uThr.y, 0.0, 2.0*uThr.y); s = s*s/(4.0*uThr.y + 1e-4);
        return c * max(s, b - uThr.x) / max(b, 1e-4); }
      vec4 K(vec3 a, vec3 b, vec3 c, vec3 d){ vec3 s = (a + b + c + d)*0.25; return vec4(s, 1.0) / (1.0 + 0.35*max(s.r, max(s.g, s.b))); }
      void main(){ ${TAPS}
        vec4 o = K(j,k,l,m)*0.5 + (K(a,b,d,e) + K(b,c,e,f) + K(d,e,g,h) + K(e,f,h,i))*0.125;
        gl_FragColor = vec4(o.rgb / o.a, 1.0); }`, { uThr: { value: new THREE.Vector2(threshold, knee) } });
    this.down = mk(`varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel; vec3 T(float x, float y){ return texture2D(tSrc, vUv + vec2(x, y)*uTexel).rgb; }
      void main(){ ${TAPS} gl_FragColor = vec4(e*0.125 + (a+c+g+i)*0.03125 + (b+d+f+h)*0.0625 + (j+k+l+m)*0.125, 1.0); }`);
    this.up = mk(`varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uK; vec3 T(float x, float y){ return texture2D(tSrc, vUv + vec2(x, y)*uTexel).rgb; }
      void main(){ vec3 s = T(0.,0.)*4.0 + (T(-1.,0.)+T(1.,0.)+T(0.,-1.)+T(0.,1.))*2.0 + T(-1.,-1.)+T(1.,-1.)+T(-1.,1.)+T(1.,1.);
        gl_FragColor = vec4(s * uK / 16.0, 1.0); }`, { uK: { value: 1 } }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.quad = new FullScreenQuad(this.first);
  }
  get texture() { return this.mips[0].texture; }
  get materials() { return [this.first, this.down, this.up]; }
  setSize(w, h) { for (const m of this.mips) { w = Math.max(2, Math.round(w / 2)); h = Math.max(2, Math.round(h / 2)); m.setSize(w, h); } }
  render(renderer, writeBuffer, readBuffer) {
    const auto = renderer.autoClear, { mips, quad, first, down, up } = this;
    let src = readBuffer;
    first.uniforms.uThr.value.set(this.threshold, this.knee); renderer.autoClear = true;
    mips.forEach((rt, i) => {
      quad.material = i ? down : first; const u = quad.material.uniforms;
      u.tSrc.value = src.texture; u.uTexel.value.set(1 / src.width, 1 / src.height);
      renderer.setRenderTarget(rt); quad.render(renderer); src = rt;
    });
    quad.material = up; up.uniforms.uK.value = this.spread; renderer.autoClear = false;
    for (let i = mips.length - 1; i > 0; i--) {
      up.uniforms.tSrc.value = mips[i].texture; up.uniforms.uTexel.value.set(1 / mips[i].width, 1 / mips[i].height);
      renderer.setRenderTarget(mips[i - 1]); quad.render(renderer);
    }
    renderer.autoClear = auto;
  }
  dispose() { this.mips.forEach((m) => m.dispose()); this.first.dispose(); this.down.dispose(); this.up.dispose(); }
}

// Lens + bloom + tone mapping in a single full-screen pass, straight to the canvas. Named like three's last pass on purpose: modules that
// add their own effects look for an "OutputPass" and insert themselves before it, where the image is still linear HDR.
class OutputPass extends Pass {
  constructor(glow) {
    super();
    this.glow = glow;
    this.uniforms = { tDiffuse: { value: null }, tBloom: { value: null }, uBloom: { value: 0 }, uWarp: { value: 0 }, uFlash: { value: 0 }, uTime: { value: 0 }, uAspect: { value: 1 },
      uSun: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uSeed: { value: 0 } };
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: FS_VERT, depthTest: false, depthWrite: false,
      fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse, tBloom; uniform float uBloom, uWarp, uFlash, uTime, uAspect, uSeed; uniform vec3 uSun, uSunCol;
      float ign(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      float disc(vec2 p, float rad, float soft){ return 1.0 - smoothstep(rad*(1.0 - soft), rad, length(p)); }
      vec3 flare(vec2 uv, vec2 asp){
        vec2 d = (uv - uSun.xy)*asp; float r = length(d), a = atan(d.y, d.x + 1e-6);
        float veil = 0.30*exp(-r*7.5) + 0.028*exp(-r*1.8);
        float rays = pow(abs(cos(a*3.0 + 0.35)), 150.0)*exp(-r*5.8)*0.42 + pow(abs(cos(a*4.5 - 0.6)), 260.0)*exp(-r*4.6)*0.20;
        rays *= 0.85 + 0.15*sin(uTime*0.7 + a*7.0);
        float streak = exp(-abs(d.y)*150.0)*exp(-abs(d.x)*2.4)*0.22;
        vec3 c = mix(uSunCol, vec3(0.80, 0.78, 1.0), 0.35)*veil + uSunCol*rays + mix(uSunCol, vec3(0.5, 0.5, 1.0), 0.75)*streak;
        vec2 ax = 0.5 - uSun.xy; float off = smoothstep(0.03, 0.35, length(ax*asp));   // internal reflections, only with the sun off-centre
        #define GH(k, rad, soft, tint, amt) { vec2 q = (uv - uSun.xy - ax*(k))*asp; c += tint*disc(q, rad, soft)*(0.3 + 0.7*smoothstep(0.0, rad, length(q)))*(amt)*off; }
        GH(0.62, 0.030, 0.35, vec3(0.55, 0.85, 1.0), 0.060)
        GH(1.28, 0.062, 0.12, vec3(0.75, 0.50, 1.0), 0.026)
        GH(1.52, 0.020, 0.40, vec3(1.0, 0.72, 0.45), 0.075)
        GH(1.95, 0.125, 0.08, vec3(0.45, 0.62, 1.0), 0.013)
        GH(2.25, 0.046, 0.25, vec3(1.0, 0.48, 0.78), 0.030)
        return c*uSun.z;
      }
      void main(){
        vec2 asp = vec2(uAspect, 1.0), c = vUv - 0.5; float r = length(c*asp);
        float n = ign(gl_FragCoord.xy + uSeed*5.588238);
        float ab = 0.0016 + uWarp*0.012*r;
        vec3 col = clamp(vec3(texture2D(tDiffuse, vUv - c*ab).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + c*ab).b), 0.0, 64.0);
        if (uWarp > 0.01) {                                     // radial motion blur, jittered so 12 taps look continuous
          vec3 acc = vec3(0.0); float ws = 0.0, amt = uWarp*0.22*smoothstep(0.05, 0.6, r);
          for (int i = 0; i < 12; i++) { float k = (float(i) + n)/12.0, w = 1.0 - k*0.6; acc += clamp(texture2D(tDiffuse, 0.5 + c*(1.0 - k*amt)).rgb, 0.0, 24.0)*w; ws += w; }
          col = mix(col, acc/ws, smoothstep(0.0, 0.5, uWarp));
          col += vec3(0.35, 0.25, 0.9)*uWarp*uWarp*smoothstep(0.2, 0.9, r)*0.18;
        }
        col += texture2D(tBloom, vUv).rgb*uBloom;
        if (uSun.z > 0.002) col += flare(vUv, asp);
        col += vec3(0.75, 0.62, 1.0)*uFlash*(1.0 - smoothstep(0.0, 0.95, r))*1.4;
        col = mix(col, vec3(1.0, 0.96, 1.0)*1.2, uFlash*0.12);
        col *= 1.0 - smoothstep(0.55, 1.25, r)*0.5;
        col = max(mix(vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))), col, 1.06), 0.0);
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += (n - 0.5)*(2.2/255.0);              // dither: no banding in the dark nebula
      }` });
    this.quad = new FullScreenQuad(this.material);
  }
  get needsSwap() { return !this.renderToScreen; }
  set needsSwap(v) { /* derived */ }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.uniforms;
    u.tDiffuse.value = readBuffer.texture; u.tBloom.value = this.glow.texture; u.uBloom.value = this.glow.enabled ? this.glow.strength : 0;
    u.uSeed.value = (u.uSeed.value + 1) % 64;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer);
    this.quad.render(renderer);
  }
  dispose() { this.material.dispose(); }
}

// ============================================================ HUD (scoped DOM + CSS). Layout classes (uv-phone, uv-land, uv-short, uv-compact, uv-hint-up)
// are set from the size of the container, not of the window, so it also fits when embedded.
const CSS = `
.uv-root{position:absolute;inset:0;pointer-events:none;overflow:hidden;font-family:"Exo 2","Segoe UI",system-ui,sans-serif;color:#e9e2ff;-webkit-font-smoothing:antialiased;
  --uv-glass:rgba(18,12,36,.72);--uv-edge:rgba(170,140,255,.28);--uv-ink:#e9e2ff;--uv-dim:#a99cd6;--uv-lilac:#b59bff;--uv-cyan:#7fd6ff;--uv-dock-h:56px;
  --uv-display:"Orbitron","Exo 2","Segoe UI",system-ui,sans-serif;--uv-data:"JetBrains Mono",ui-monospace,Consolas,monospace;
  --uv-t:env(safe-area-inset-top,0px);--uv-b:env(safe-area-inset-bottom,0px);--uv-l:max(18px,env(safe-area-inset-left,0px));--uv-r:max(18px,env(safe-area-inset-right,0px))}
.uv-root *{box-sizing:border-box}
.uv-root[hidden],.uv-root [hidden]{display:none!important}
.uv-hud{position:absolute;inset:0;pointer-events:none;transition:opacity .6s ease,visibility 0s}
.uv-hud.uv-off{opacity:0;visibility:hidden;transition:opacity .6s ease,visibility 0s .6s}
.uv-hud>*{pointer-events:auto}
.uv-glass{background:var(--uv-glass);border:1px solid var(--uv-edge);backdrop-filter:blur(14px) saturate(1.3);-webkit-backdrop-filter:blur(14px) saturate(1.3);border-radius:14px}
.uv-brand{position:absolute;top:calc(18px + var(--uv-t));left:var(--uv-l);display:flex;flex-direction:column;gap:4px;pointer-events:none!important}
.uv-brand b{font-family:var(--uv-display);font-weight:700;font-size:13px;letter-spacing:.28em;text-shadow:0 0 18px rgba(185,156,255,.6)}
.uv-brand span{font-family:var(--uv-data);font-size:11px;color:var(--uv-dim);letter-spacing:.08em}
.uv-card{position:absolute;left:var(--uv-l);bottom:calc(34px + var(--uv-dock-h) + var(--uv-b));width:min(380px,calc(100% - 36px));padding:18px 20px 16px;transition:opacity .7s ease,transform .7s ease}
.uv-card.uv-hide{opacity:0;transform:translateY(14px);pointer-events:none;visibility:hidden;transition:opacity .7s ease,transform .7s ease,visibility 0s .7s}
.uv-tipo{font-family:var(--uv-data);font-weight:600;font-size:11px;letter-spacing:.22em;text-transform:uppercase;color:var(--uv-dim)}
.uv-card h1{font-family:var(--uv-display);font-weight:700;font-size:clamp(22px,3.2vw,34px);letter-spacing:.05em;margin:6px 0 8px;text-wrap:balance;text-shadow:0 0 30px rgba(185,156,255,.45)}
.uv-card p{margin:0 0 12px;font-size:15px;line-height:1.5;color:#d7cff0}
.uv-card dl{display:grid;grid-template-columns:auto 1fr;gap:4px 14px;margin:0;font-family:var(--uv-data);font-size:12px}
.uv-card dt{color:var(--uv-dim)}
.uv-card dd{margin:0;font-variant-numeric:tabular-nums}
.uv-star{margin-top:12px;display:flex;align-items:center;gap:8px;font-family:var(--uv-data);font-size:11px;color:var(--uv-dim);letter-spacing:.06em}
.uv-star i{width:9px;height:9px;border-radius:50%;box-shadow:0 0 10px currentColor;background:currentColor}
.uv-route{position:absolute;right:var(--uv-r);top:calc(18px + var(--uv-t));padding:12px 10px;display:flex;flex-direction:column;gap:2px;transition:opacity .8s ease}
.uv-route h2{font-family:var(--uv-data);font-weight:600;font-size:10px;letter-spacing:.22em;color:var(--uv-dim);margin:0 8px 6px;text-transform:uppercase}
.uv-route button{all:unset;box-sizing:border-box;width:100%;cursor:pointer;display:flex;align-items:center;gap:10px;padding:6px 8px;border-radius:8px;font-size:13px;color:var(--uv-dim);letter-spacing:.04em}
.uv-route button:hover{background:rgba(185,156,255,.1);color:var(--uv-ink)}
.uv-route button:focus-visible,.uv-dock button:focus-visible{outline:2px solid var(--uv-cyan);outline-offset:2px}
.uv-route button i{width:8px;height:8px;border-radius:50%;border:1px solid currentColor;flex:none}
.uv-route button.uv-on{color:var(--uv-ink)}
.uv-route button.uv-on i{background:var(--uv-lilac);border-color:var(--uv-lilac);box-shadow:0 0 10px var(--uv-lilac)}
.uv-route button.uv-next i{border-color:var(--uv-cyan);box-shadow:0 0 8px var(--uv-cyan)}
.uv-dock{position:absolute;left:0;right:0;margin:0 auto;width:max-content;max-width:calc(100% - 36px);bottom:calc(18px + var(--uv-b));display:flex;gap:6px;padding:7px;overflow:hidden;transition:opacity .8s ease}
.uv-dock button{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:40px;font:600 12px var(--uv-data);letter-spacing:.06em;padding:0 13px;border:1px solid transparent;border-radius:999px;color:var(--uv-ink);white-space:nowrap;flex:0 0 auto}
.uv-dock svg{width:18px;height:18px;flex:none;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
.uv-dock button:hover{background:rgba(181,155,255,.14);border-color:var(--uv-edge)}
.uv-dock button[aria-pressed="true"]{background:rgba(181,155,255,.16);border-color:var(--uv-lilac);color:var(--uv-cyan)}
.uv-dock button[aria-pressed="false"] .uv-wave{opacity:.25}
.uv-dock .uv-main{background:var(--uv-lilac);border-color:var(--uv-lilac);color:#07050f;box-shadow:0 0 18px rgba(181,155,255,.4);flex-direction:row-reverse}
.uv-dock .uv-main:hover{background:#c7b4ff;border-color:#c7b4ff}
.uv-warp{position:absolute;left:50%;top:16%;transform:translateX(-50%);width:max-content;max-width:calc(100% - 36px);text-align:center;pointer-events:none!important;opacity:0;transition:opacity .5s}
.uv-warp.uv-on{opacity:1}
.uv-warp::before{content:"";position:absolute;inset:-26px -70px;z-index:-1;background:radial-gradient(closest-side,rgba(8,4,22,.74),rgba(8,4,22,.5) 55%,transparent)}
.uv-warp .uv-k{font-family:var(--uv-data);font-weight:600;font-size:11px;letter-spacing:.3em;margin-right:-.3em;color:var(--uv-cyan)}
.uv-warp .uv-d{font-family:var(--uv-display);font-weight:700;font-size:clamp(18px,2.6vw,26px);letter-spacing:.12em;margin-top:8px;text-shadow:0 0 24px rgba(127,227,255,.6)}
.uv-warp .uv-s{font-family:var(--uv-data);font-size:12px;color:var(--uv-ink);opacity:.8;margin-top:6px;font-variant-numeric:tabular-nums}
.uv-hint{position:absolute;right:var(--uv-r);bottom:calc(24px + var(--uv-b));font-family:var(--uv-data);font-size:11px;color:var(--uv-dim);text-align:right;line-height:1.7;pointer-events:none!important;transition:opacity .8s ease}
.uv-intro{position:absolute;inset:0;display:grid;place-items:center;pointer-events:auto;background:radial-gradient(ellipse at 50% 55%,rgba(24,10,54,.28),rgba(8,4,20,.62) 55%,rgba(5,3,12,.92));transition:opacity 1.2s ease;padding:0 max(16px,env(safe-area-inset-right,0px)) 0 max(16px,env(safe-area-inset-left,0px))}
.uv-intro.uv-gone{opacity:0;pointer-events:none}
.uv-intro .uv-box{text-align:center;max-width:560px;display:flex;flex-direction:column;align-items:center;gap:18px}
.uv-intro .uv-k{font-family:var(--uv-data);font-weight:600;font-size:11px;letter-spacing:.3em;margin-right:-.3em;color:var(--uv-dim)}
.uv-intro h1{font-family:var(--uv-display);font-weight:700;font-size:clamp(28px,5.6vw,54px);letter-spacing:.06em;margin:0;line-height:1.1;text-wrap:balance;background:linear-gradient(180deg,#fff,#b9a6ff);-webkit-background-clip:text;background-clip:text;color:transparent}
.uv-intro p{margin:0;color:#dcd4f4;font-size:16px;line-height:1.55;text-wrap:balance}
.uv-bar{width:min(320px,80vw);height:2px;background:rgba(185,156,255,.15);border-radius:2px;overflow:hidden}
.uv-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,var(--uv-lilac),var(--uv-cyan));transition:width .3s;box-shadow:0 0 12px var(--uv-lilac)}
.uv-status{font-family:var(--uv-data);font-size:12px;color:var(--uv-dim);min-height:1.4em}
.uv-go{all:unset;cursor:pointer;font:700 14px var(--uv-display);letter-spacing:.14em;text-transform:uppercase;color:#07050f;background:var(--uv-lilac);padding:14px 26px;border-radius:999px;box-shadow:0 0 24px rgba(181,155,255,.5);transition:background .3s,box-shadow .3s,opacity .4s}
.uv-go:hover{background:#c7b4ff;box-shadow:0 0 30px rgba(181,155,255,.6)}
.uv-go:disabled{opacity:.3;cursor:default}
.uv-go:focus-visible{outline:2px solid var(--uv-cyan);outline-offset:3px}
.uv-compact .uv-dock{gap:2px;padding:5px}
.uv-compact .uv-dock button{padding:0;width:46px;min-width:32px;min-height:42px;flex:0 1 46px}
.uv-compact .uv-dock button span,.uv-compact .uv-hint{display:none}
.uv-compact .uv-dock svg{width:20px;height:20px}
.uv-phone .uv-route,.uv-land .uv-route{display:none}
.uv-short .uv-card{padding:14px 16px}
.uv-short .uv-card p{display:none}
.uv-more{display:none}
.uv-phone .uv-more,.uv-land .uv-more{all:unset;box-sizing:border-box;cursor:pointer;position:absolute;top:6px;right:6px;width:44px;height:44px;display:grid;place-items:center;border-radius:10px;color:var(--uv-lilac)}
.uv-more:focus-visible{outline:2px solid var(--uv-cyan)}
.uv-more svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;transition:transform .3s}
.uv-open .uv-more svg{transform:rotate(180deg)}
.uv-phone .uv-card,.uv-land .uv-card{overflow:auto;padding:14px 16px;scrollbar-width:none}
.uv-phone .uv-card{bottom:calc(30px + var(--uv-dock-h) + var(--uv-b));max-height:calc(100% - 112px - var(--uv-dock-h) - var(--uv-b) - var(--uv-t))}
.uv-land .uv-card{top:calc(56px + var(--uv-t));bottom:auto;width:min(330px,46%);max-height:calc(100% - 86px - var(--uv-dock-h) - var(--uv-b) - var(--uv-t))}
.uv-phone .uv-card h1,.uv-land .uv-card h1{font-size:22px;margin:4px 40px 6px 0}
.uv-phone .uv-tipo,.uv-land .uv-tipo{margin-right:44px}
.uv-phone .uv-card p,.uv-land .uv-card p{font-size:14px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;margin:0}
.uv-open.uv-phone .uv-card p,.uv-open.uv-land .uv-card p{-webkit-line-clamp:unset;margin:0 0 12px}
.uv-phone:not(.uv-open) .uv-card dl,.uv-phone:not(.uv-open) .uv-star,.uv-land:not(.uv-open) .uv-card dl,.uv-land:not(.uv-open) .uv-star{display:none}
.uv-warp .uv-bar{display:none;width:200px;margin:14px auto 0}
.uv-plot .uv-warp .uv-bar{display:block}
.uv-loading .uv-hint,.uv-loading .uv-route{opacity:0;visibility:hidden}
.uv-loading .uv-dock button:is([data-k="prev"],[data-k="next"],[data-k="auto"],[data-k="ship"]){opacity:.35;pointer-events:none}
.uv-hint-up .uv-hint{bottom:calc(36px + var(--uv-dock-h) + var(--uv-b))}
.uv-learned .uv-hint{opacity:0}
.uv-idle .uv-route:not(:focus-within),.uv-idle .uv-dock:not(:focus-within),.uv-idle .uv-hint{opacity:0}
@media (prefers-reduced-motion:reduce){.uv-card,.uv-hud,.uv-intro,.uv-dock,.uv-route{transition:none!important}}
`;
const ICON = {
  exit: '<path d="M10.5 6 4.5 12l6 6M5 12h14.5"/>',
  prev: '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
  next: '<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
  auto: '<circle cx="12" cy="12" r="8.5"/><path d="m10 8.6 5.4 3.4-5.4 3.4z" fill="currentColor"/>',
  ship: '<path d="M12 3c2.9 2.5 4.2 5.8 4.2 9.4L14.6 17H9.4l-1.6-4.6C7.8 8.8 9.1 5.5 12 3Z"/><path d="m7.9 12.6-3 3.2V19l4.3-1.8M16.1 12.6l3 3.2V19l-4.3-1.8M12 19.2V21"/><circle cx="12" cy="10" r="1.5"/>',
  snd: '<path d="M4.5 9.5v5h3.3L12 18V6L7.8 9.5H4.5Z"/><path class="uv-wave" d="M15.2 9.2a4 4 0 0 1 0 5.6M17.8 6.7a7.5 7.5 0 0 1 0 10.6"/>',
  fs: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',
};
const btn = (k, label, title, aria, extra = '') => `<button type="button" data-k="${k}" title="${title}" aria-label="${aria}"${extra}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg><span>${label}</span></button>`;
const HUD_HTML = (withExit, withIntro) => `
<div class="uv-hud${withIntro ? ' uv-off' : ''}" data-k="hud">
  <div class="uv-brand"><b>LA MALKEVNIA</b><span data-k="coords">Diario de navegación · rumbo libre</span></div>
  <nav class="uv-route uv-glass" aria-label="Ruta"><h2>Ruta de navegación</h2><div data-k="route"></div></nav>
  <section class="uv-card uv-glass uv-hide" data-k="card" aria-live="polite">
    <button type="button" class="uv-more" data-k="more" aria-expanded="false" aria-label="Ficha completa"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg></button>
    <div class="uv-tipo" data-k="tipo"></div><h1 data-k="nombre"></h1><p data-k="desc"></p><dl data-k="datos"></dl>
    <div class="uv-star" data-k="star"><i></i><span></span></div>
  </section>
  <div class="uv-warp" data-k="warp"><div class="uv-k" data-k="warpK">SALTO HIPERESPACIAL</div><div class="uv-d" data-k="warpTo"></div><div class="uv-s" data-k="warpS"></div><div class="uv-bar"><i data-k="lbar"></i></div></div>
  <div class="uv-dock uv-glass" role="toolbar" aria-label="Controles de vuelo" data-k="dock">
    ${withExit ? btn('exit', 'Volver a la nave', 'Volver a la nave (Esc)', 'Volver a la nave') : ''}
    ${btn('prev', 'Anterior', 'Mundo anterior (←)', 'Mundo anterior')}
    ${btn('next', 'Siguiente', 'Siguiente mundo (→)', 'Siguiente mundo', ' class="uv-main"')}
    ${btn('auto', 'Piloto automático', 'Recorrido automático (espacio)', 'Piloto automático', ' aria-pressed="false"')}
    ${btn('ship', 'Nave', 'Mostrar u ocultar la nave (N)', 'Nave', ' aria-pressed="true"')}
    ${btn('snd', 'Sonido', 'Sonido ambiente (M)', 'Sonido', ' aria-pressed="false"')}
    ${btn('fs', 'Pantalla completa', 'Pantalla completa (F)', 'Pantalla completa')}
  </div>
  <div class="uv-hint" data-k="hint">Arrastra para mirar · rueda para acercarte<br>← → cambia de rumbo · H oculta la interfaz</div>
</div>
${withIntro ? `<div class="uv-intro" data-k="intro"><div class="uv-box">
  <div class="uv-k">BITÁCORA DE LA MALKEVNIA</div>
  <h1>Viaje por el universo</h1>
  <p>Siete destinos del Atlas. Una nave pequeña, mucho silencio y ninguna prisa.</p>
  <div class="uv-bar"><i data-k="bar"></i></div>
  <div class="uv-status" data-k="status" role="status">Preparando la nave…</div>
  <button type="button" class="uv-go" data-k="go" disabled>Encender motores</button>
</div></div>` : ''}`;

function ensureFonts() {   // the ship already brings them when we are inside it
  if (document.querySelector('link[data-uv-fonts],link[href*="Orbitron"][href*="Exo+2"]')) return;
  const l = document.createElement('link');
  l.rel = 'stylesheet'; l.dataset.uvFonts = '1';
  l.href = 'https://fonts.googleapis.com/css2?family=Orbitron:wght@700&family=Exo+2:wght@400;600&family=JetBrains+Mono:wght@400;600&display=swap';
  document.head.appendChild(l);
}

// ============================================================ ambient sound: a slow drone whose chord changes with each world, plus engine noise
function startAudio() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  const ac = new AC();
  const master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.Q.value = 0.6; lp.connect(master);
  const delay = ac.createDelay(2); delay.delayTime.value = 0.9; const fb = ac.createGain(); fb.gain.value = 0.45;
  delay.connect(fb); fb.connect(delay); delay.connect(lp);
  const hz = (semi) => 55 * Math.pow(2, semi / 12);
  const voices = [0, 7, 12, 19, 24, 28].map((semi, i) => [-6, 6].map((det) => {
    const o = ac.createOscillator(); o.type = i < 2 ? 'sine' : 'triangle'; o.frequency.value = hz(semi); o.detune.value = det + i;
    const g = ac.createGain(); g.gain.value = 0.05 / (1 + i * 0.6);
    const lfo = ac.createOscillator(); lfo.frequency.value = 0.03 + i * 0.017; const lg = ac.createGain(); lg.gain.value = g.gain.value * 0.8;
    lfo.connect(lg); lg.connect(g.gain); lfo.start();
    o.connect(g); g.connect(lp); g.connect(delay); o.start();
    return o;
  }));
  const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = buf.getChannelData(0);
  let b = 0; for (let i = 0; i < d.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = b * 3; }
  const noise = ac.createBufferSource(); noise.buffer = buf; noise.loop = true;
  const nf = ac.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 300; nf.Q.value = 0.8;
  const ng = ac.createGain(); ng.gain.value = 0.0;
  noise.connect(nf); nf.connect(ng); ng.connect(master); noise.start();
  master.gain.setTargetAtTime(0.55, ac.currentTime, 2.0);
  return { ac, master, lp, nf, ng, setChord(semis) { voices.forEach((pair, i) => pair.forEach((o) => o.frequency.setTargetAtTime(hz(semis[i] ?? 0), ac.currentTime, 1.6))); } };
}

// ============================================================ the universe
const importOne = (path, base, pick = (m) => m.default) => import(new URL(path, base).href).then(pick, (e) => { console.error(path, e); return null; });
const fetchFiles = (baseUrl) => { const base = baseUrl ? new URL(baseUrl, location.href) : BASE; return Object.fromEntries([['ship', importOne('ship.js', base, (m) => m.createShipPorPartes || m.default)], ...ROUTE_IDS.map((id) => [id, importOne('planets/' + id + '.js', base)])]); };
/** Fetches the ship and the seven worlds without building anything, for a host with a quiet moment before the trip. */
export const preload = ({ baseUrl } = {}) => Promise.all(Object.values(fetchFiles(baseUrl))).then(() => {});

// The light of the nebula on the ship's metals and clearcoat: a lilac source above, a cyan one to the right and a rose one below, over a violet dome. It is computed here in the
// layout that three uses for blurred reflections (CubeUV): asking its PMREMGenerator means compiling three programs, and waiting for them, in the middle of the loading.
// One row per step of roughness: size of the tile, where it goes, how much is left of the dome's gradient, and strength and tightness of each source, fitted to what three gives.
const LIGHT_STEPS = [[32, 0, 0, 0.988, 0.991, 16.7, 0.984, 24.3, 0.983, 20.6], [16, 0, 64, 0.986, 0.943, 15.89, 0.907, 22.47, 0.94, 19.61], [16, 48, 64, 0.974, 0.825, 13.91, 0.698, 17.43, 0.766, 16.14],
  [16, 96, 64, 0.934, 0.597, 10.13, 0.456, 11.44, 0.58, 11.81], [16, 144, 64, 0.843, 0.349, 6.025, 0.253, 6.588, 0.345, 7.694], [16, 192, 64, 0.811, 0.26, 4.612, 0.189, 4.893, 0.244, 5.495],
  [16, 240, 64, 0.769, 0.197, 3.611, 0.149, 3.669, 0.179, 4.191], [16, 288, 64, 0.73, 0.171, 3.063, 0.127, 3.083, 0.146, 3.425]];
function shipLight() {
  const W = 336, H = 128, px = new Uint16Array(W * H * 4), half = THREE.DataUtils.toHalfFloat, one = half(1);
  const src = [[-0.5, 0.65, 0.4], [0.8, 0.1, -0.5], [0.1, -0.7, 0.6]].map((v) => new THREE.Vector3(...v).normalize()), col = [[1.275, 1.054, 2.295], [0.22, 0.935, 1.155], [0.5, 0.175, 0.325]];
  const mid = [0.09, 0.056, 0.1975], tilt = [0.06, 0.044, 0.1225], d = new THREE.Vector3();
  for (const [n, x0, y0, g, ...k] of LIGHT_STEPS) for (let f = 0; f < 6; f++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = (2 * i + 1 - n) / (n - 2), v = (2 * j + 1 - n) / (n - 2);                // each face carries a border of one texel, for the interpolation
    if (f === 0) d.set(1, v, u); else if (f === 1) d.set(-u, 1, -v); else if (f === 2) d.set(-u, v, 1); else if (f === 3) d.set(-1, v, -u); else if (f === 4) d.set(-u, -1, v); else d.set(u, v, -1);
    d.normalize(); const at = ((y0 + (f > 2 ? n : 0) + j) * W + x0 + (f % 3) * n + i) * 4, e = src.map((l, q) => k[q * 2] * Math.exp(k[q * 2 + 1] * (d.dot(l) - 1)));
    for (let c = 0; c < 3; c++) px[at + c] = half(mid[c] + tilt[c] * g * d.y + e[0] * col[0][c] + e[1] * col[1][c] + e[2] * col[2][c]);
    px[at + 3] = one;
  }
  const t = new THREE.DataTexture(px, W, H, THREE.RGBAFormat, THREE.HalfFloatType, THREE.CubeUVReflectionMapping, THREE.ClampToEdgeWrapping, THREE.ClampToEdgeWrapping, THREE.LinearFilter, THREE.LinearFilter);
  t.needsUpdate = true; return t;
}

/**
 * createUniverse({ canvas, container, onExit, intro, first, baseUrl, adaptive, onEvent })
 *  canvas    – <canvas> to render into (required). Sized from its own client box (ResizeObserver).
 *  container – element (position: relative/fixed) where the HUD is mounted; default canvas.parentElement.
 *  onExit    – if given, shows "Volver a la nave" and Esc calls it.
 *  intro     – show the title/loading screen with "Encender motores" (default: true when no onExit).
 *  first     – id of the world that will be flown to first: it is prepared before the others (default: the one named in the address, else the first of the route).
 *  baseUrl   – where planets/ and ship.js live (default: folder of this module).
 *  adaptive  – own adaptive resolution (default true); false if an external performance manager drives the renderer.
 *  quality   – where the adaptive quality starts: 'baja', 'media' or 'alta' (default: what worked last time on this device, else what the ship says).
 *  onEvent   – (type, detail) => {} for 'jump' and 'planet'.
 * See README.md for the returned API.
 */
export function createUniverse({ canvas, container, onExit, intro, first, baseUrl, adaptive = true, quality, onEvent } = {}) {
  if (!canvas) throw new Error('createUniverse: falta canvas');
  container = container || canvas.parentElement || document.body;
  const files = fetchFiles(baseUrl);                             // asked for before anything else: they travel while the scene is built
  const withIntro = intro ?? !onExit;
  const REDUCED = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  // ---------- DOM
  ensureFonts();
  const lettering = document.fonts?.load && Promise.all(['700 31px Orbitron', '600 17px "JetBrains Mono"'].map((f) => document.fonts.load(f))).catch(() => {});   // the name on the hull is painted only once
  if (!document.querySelector('style[data-uv]')) { const st = document.createElement('style'); st.dataset.uv = '1'; st.textContent = CSS; document.head.appendChild(st); }
  const root = document.createElement('div');
  root.className = 'uv-root'; root.hidden = true;                 // shown by start()
  root.innerHTML = HUD_HTML(!!onExit, withIntro);
  if (getComputedStyle(container).position === 'static') container.style.position = 'relative';
  container.appendChild(root);
  const el = Object.fromEntries([...root.querySelectorAll('[data-k]')].map((e) => [e.dataset.k, e]));
  // a canvas without CSS size takes its size from its own resolution and would grow on every resize: pin it to its container
  { const w = canvas.width; canvas.width = 17; if (canvas.clientWidth === 17) { canvas.style.width = '100%'; canvas.style.height = '100%'; canvas.style.display = 'block'; } canvas.width = w; }
  // events: u.on('planet'|'jump', fn), onEvent(type, detail) option, and DOM CustomEvent 'universo:<type>' on the container
  const listeners = { planet: new Set(), jump: new Set() };
  function emit(type, detail) {
    for (const fn of listeners[type] || []) { try { fn(detail); } catch (e) { console.error('universo listener', e); } }
    if (onEvent) { try { onEvent(type, detail); } catch (e) { console.error('universo onEvent', e); } }
    container.dispatchEvent(new CustomEvent('universo:' + type, { detail, bubbles: true }));
  }
  const starName = (s) => { const n = s.p.info?.estrella?.nombre; return n && n !== '—' ? n : null; };
  const nameOf = (s) => s.p?.info?.nombre || s.id;
  const describe = (s) => ({ id: s.id, name: nameOf(s), type: s.p.info?.tipo || '', system: starName(s) || nameOf(s) });

  // ---------- renderer
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: false, powerPreference: 'high-performance' });
  renderer.capabilities.getMaxAnisotropy();   // three remembers the answer: asked later, the page would wait for every program that the card has in its queue
  canvas.style.touchAction = 'none';
  const screenDPR = () => Math.min(window.devicePixelRatio || 1, 2);
  let DPR = screenDPR();
  renderer.setPixelRatio(DPR);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const size = () => ({ w: Math.max(1, canvas.clientWidth || container.clientWidth || innerWidth), h: Math.max(1, canvas.clientHeight || container.clientHeight || innerHeight) });
  let { w: W, h: H } = size();
  renderer.setSize(W, H, false);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(55, W / H, 0.5, 80000);
  const sunLight = new THREE.DirectionalLight(0xffffff, 3.0);
  // ambient: nebula light from one side, light thrown back by the nearest world from the other (its direction follows the world)
  const ambient = new THREE.HemisphereLight(0x7a6cff, 0x1a0b2a, 0.35);
  scene.add(sunLight, sunLight.target, ambient);
  // a dark point light keeps the seat warm: modules that join later (space weather) bring one, and a different number of lights would recompile every lit material
  const spareLight = new THREE.PointLight(0xffffff, 0, 1); let kids = -1;
  scene.add(spareLight);
  const seatLights = () => { kids = scene.children.length; let n = 0; scene.traverse((o) => { if (o.isPointLight && o !== spareLight && !o.userData.uv) n++; }); spareLight.visible = !n; };

  const coarse = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);
  const sky = buildSky({ starCount: 26000, dpr: DPR, manual: true, bakeSize: coarse || Math.max(W, H) * DPR < 1100 ? 512 : 1024, halo: 0.12 });
  scene.add(sky.group);

  // ---------- hyperspace tunnel: streaks in a conformal (angle, log tan θ/2) map around the direction of travel
  const tunnelU = { uT: { value: 0 }, uI: { value: 0 }, uA: sky.u.uA, uB: sky.u.uB, uC: sky.u.uC };
  const tunnel = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: tunnelU, vertexShader: DIR_VERT,
    fragmentShader: `varying vec3 vDir; uniform float uT, uI; uniform vec3 uA, uB, uC;
      float h1(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)))*43758.5453); }
      float vn(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0 - 2.0*f); vec2 e = vec2(0.0, 1.0);
        return mix(mix(mix(h1(i), h1(i+e.yxx), f.x), mix(h1(i+e.xyx), h1(i+e.yyx), f.x), f.y), mix(mix(h1(i+e.xxy), h1(i+e.yxy), f.x), mix(h1(i+e.xyy), h1(i+e.yyy), f.x), f.y), f.z); }
      void main(){
        vec3 d = normalize(vDir); float ct = clamp(-d.z, -0.99999, 0.99999);          // 1 = straight ahead
        float u = 0.5*log((1.0 - ct)/(1.0 + ct)); vec2 a = d.xy/max(length(d.xy), 1e-5);
        float n1 = vn(vec3(a*3.0, u*0.9 - uT*0.55)), n2 = vn(vec3(a*13.0 + 31.0, u*0.8 - uT*1.1)), n3 = vn(vec3(a*41.0 + 97.0, u*0.9 - uT*1.9)), n4 = vn(vec3(a*105.0 + 11.0, u*1.1 - uT*2.8));
        float lanes = smoothstep(0.35, 0.9, n1);
        vec3 c = mix(uA*1.3, uB*1.3, n2)*lanes*lanes*(0.15 + 0.85*n2)*0.42;
        c += mix(uA*1.2, uC, n1)*pow(n2, 5.0)*0.9;
        c += mix(vec3(0.62, 0.74, 1.0), uB*1.4, n1*0.8)*(pow(n3, 10.0)*2.3 + pow(n4, 17.0)*7.0);
        c *= smoothstep(-3.4, -0.9, u);
        float th2 = 2.0*(1.0 - ct);                                                    // soft light at the far end
        c += mix(vec3(0.95, 0.9, 1.0), uB, 0.3)*(exp(-th2*160.0)*1.2 + exp(-th2*18.0)*0.12);
        gl_FragColor = vec4(c*uI*smoothstep(-0.35, 0.2, ct), 1.0); }`,
  }));
  tunnel.renderOrder = -6; tunnel.frustumCulled = false; tunnel.visible = false;
  scene.add(tunnel);

  // ---------- dust: soft camera-facing ribbons that wrap around the camera; motes at rest, light streaks in the warp
  const DUST = coarse ? 1100 : 2000, BOX = 600;
  const dustU = { uCam: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector3() }, uWarp: { value: 0 }, uPix: { value: 0.001 } };
  const dustGeo = new THREE.InstancedBufferGeometry();
  {
    dustGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); dustGeo.setIndex([0, 1, 2, 0, 2, 3]);
    const p = new Float32Array(DUST * 4); for (let i = 0; i < DUST; i++) p.set([Math.random() * BOX, Math.random() * BOX, Math.random() * BOX, Math.random()], i * 4);
    dustGeo.setAttribute('aP', new THREE.InstancedBufferAttribute(p, 4)); dustGeo.instanceCount = DUST;
  }
  const dust = new THREE.Mesh(dustGeo, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true, uniforms: dustU,
    vertexShader: `attribute vec4 aP; uniform vec3 uCam, uVel; uniform float uWarp, uPix; varying float vA; varying float vR; varying vec2 vQ;
      void main(){ vec3 p = mod(aP.xyz - uCam, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)};                 // relative to the camera: no precision loss far from the origin
        vec3 tail = uVel*(0.02 + 0.05*uWarp)*(0.5 + aP.w); float L = length(tail); if (L > 420.0) tail *= 420.0/L;
        float d = length(p);
        vA = (1.0 - smoothstep(60.0, ${(BOX / 2).toFixed(1)}, d))*smoothstep(6.0, 40.0, d); vR = aP.w; vQ = position.xy;
        vec3 a = (viewMatrix*vec4(p, 0.0)).xyz, b = (viewMatrix*vec4(p + tail, 0.0)).xyz, dir = normalize(b - a + vec3(1e-5, 0.0, 0.0));
        float w = uPix*d*(0.9 + 0.7*aP.w + 0.5*uWarp);
        gl_Position = projectionMatrix*vec4(mix(a - dir*w, b + dir*w, position.y) + normalize(cross(dir, a))*w*position.x, 1.0); }`,
    fragmentShader: `uniform float uWarp; varying float vA; varying float vR; varying vec2 vQ;
      void main(){ float s = 1.0 - vQ.x*vQ.x; s *= s; float e = smoothstep(0.0, 0.12, vQ.y)*(1.0 - smoothstep(0.35, 1.0, vQ.y)*uWarp);
        gl_FragColor = vec4(mix(vec3(0.78, 0.64, 1.0), vec3(0.6, 0.94, 1.0), vR)*vA*s*mix(1.0, e, min(1.0, uWarp*4.0))*(0.3 + uWarp*1.5), 1.0); }`,
  }));
  dust.frustumCulled = false;
  scene.add(dust);

  // ---------- post: scene (multisampled on low-density screens) → bloom → lens + tone mapping
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new GlowPass(0.42, 0.85);
  composer.addPass(bloom);
  const lens = new OutputPass(bloom);
  lens.uniforms.uAspect.value = W / H;
  composer.addPass(lens);

  // every frame starts from the same pair of buffers, whatever extra passes other modules insert (an odd number of swaps would alternate them)
  const draw = (dt) => { composer.readBuffer = composer.renderTarget2; composer.writeBuffer = composer.renderTarget1; composer.render(dt); };

  // ---------- route
  const gate = () => { let ok; const when = new Promise((r) => { ok = r; }); return { when, ok }; };
  const ROUTE = ROUTE_DEF.map((d, i) => ({
    ...d,
    sunDir: new THREE.Vector3(...d.sun).normalize(),
    viewDir: new THREE.Vector3(...d.view).normalize(),
    pos: new THREE.Vector3(Math.sin(i * 1.35) * 4200, Math.cos(i * 0.9) * 900 - 300, -i * 5200),
    skyCols: d.sky.map((h) => new THREE.Color(h)), shineCol: new THREE.Color(d.shine), starCol: new THREE.Color(1, 1, 1),
    p: null, ctx: null, job: null, ready: false, told: gate(),
  }));
  const FIRST = ROUTE.find((s) => s.id === first) || ROUTE.find((s) => location.hash.toLowerCase().includes(s.id)) || ROUTE[0];
  let stopList = [];
  // a world that arrives late takes its place in the route without changing where anyone is going
  function refreshStops() {
    const old = stopList, at = (i) => (i == null || i < 0 ? i : stopList.indexOf(old[i]));
    stopList = ROUTE.filter((s) => s.p);
    current = at(current); pending = at(pending); waiting = at(waiting); if (travel) travel.i = at(travel.i);
  }

  // ---------- controls
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true; controls.dampingFactor = 0.06;
  controls.autoRotate = true; controls.autoRotateSpeed = 0.22;
  controls.rotateSpeed = 0.5; controls.zoomSpeed = 0.7; controls.enablePan = false;
  controls.enabled = false;
  controls.addEventListener('start', () => { lastInteract = T; });

  // ---------- state
  let shipApi = null, shipShown = true;
  let drawable = false, introUp = withIntro, running = false, disposed = false;
  let current = -1, travel = null, pending = null, waiting = null, wanted = null, nudge = null, warp = 0,   // pending: next jump, ordered during this one · waiting: the jump leaves as soon as that world is ready
     cruise = 0, tunnelI = 0, flash = 0;
  let T = 0, timeScale = 1, arrivedAt = 0, lastInteract = -999, lastInput = 0, autoPilot = false, audio = null, soundOn = false;
  let drift = 0, shiftX = 0, shiftY = 0, viewShift = 0, holeI = 1, warpShown = false, cardShown = false, warpTextAt = 0, audioAt = -1, learned = false, lastFrame = 0, landedAt = 0, jobAt = 0;
  const UP = new THREE.Vector3(0, 1, 0), tmpM = new THREE.Matrix4(), qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), tmpQ = new THREE.Quaternion();
  const tmpV = new THREE.Vector3(), tmpAhead = new THREE.Vector3(), eul = new THREE.Euler();
  const lookQ = (from, to, out = new THREE.Quaternion()) => { tmpM.lookAt(from, to, UP); return out.setFromRotationMatrix(tmpM); };
  const damp = (rate, dt) => 1 - Math.exp(-dt * rate);
  // trapezoid speed profile: returns [distance 0..1, speed 0..1 of the top speed]
  const RAMP = 0.26, VMAX = 1 / (1 - RAMP);
  const trap = (tau) => {
    if (tau < RAMP) return [VMAX * tau * tau / (2 * RAMP), tau / RAMP];
    if (tau < 1 - RAMP) return [VMAX * (RAMP / 2 + (tau - RAMP)), 1];
    const r = 1 - tau; return [1 - VMAX * r * r / (2 * RAMP), r / RAMP]; };
  const arrivalPos = (s) => s.pos.clone().addScaledVector(s.viewDir, s.p.viewDistance);

  // ---------- HUD helpers
  function buildRoute() {
    el.route.innerHTML = '';
    stopList.forEach((s, i) => {
      const b = document.createElement('button'); b.type = 'button';
      b.append(document.createElement('i'), Object.assign(document.createElement('span'), { textContent: nameOf(s) }));
      b.onclick = (e) => { setAuto(false); navigate(i); if (e.detail > 0) b.blur(); };
      el.route.appendChild(b);
    });
  }
  function markRoute() {
    const at = travel ? travel.i : current, next = pending ?? waiting;
    [...el.route.children].forEach((b, k) => { b.classList.toggle('uv-on', k === at); b.classList.toggle('uv-next', k === next); if (k === at) b.setAttribute('aria-current', 'location'); else b.removeAttribute('aria-current'); });
    if (warpShown) panel();
  }
  // the panel at the top: the jump under way, or its course being plotted while the world gets ready
  function panel() {
    const to = travel ? travel.to : stopList[waiting];
    root.classList.toggle('uv-plot', !travel);
    el.warpK.textContent = travel ? 'SALTO HIPERESPACIAL' : 'TRAZANDO RUMBO';
    el.warpTo.textContent = to ? 'Rumbo a ' + nameOf(to) + (pending != null ? ' · luego ' + nameOf(stopList[pending]) : '') : 'Preparando el salto';
    if (!travel) progress();
  }
  function progress() {
    const s = stopList[waiting] || FIRST, j = s.job, w = Math.round(100 * (s.ready ? 1 : j ? 1 - (2 * j.submit.length + j.link.length + j.draw.length) / j.total : 0));
    if (waiting != null) { el.warpS.textContent = `Cartografiando ${nameOf(s)} · ${w} %`; el.lbar.style.width = w + '%'; }
    if (el.go?.disabled) { el.bar.style.width = w + '%'; el.status.textContent = `Cartografiando ${nameOf(s)}…`; }
  }
  function showCard(s) {
    const inf = s.p.info || {};
    el.tipo.textContent = inf.tipo || '';
    el.nombre.textContent = nameOf(s);
    el.desc.textContent = inf.descripcion || '';
    el.datos.innerHTML = '';
    (inf.datos || []).forEach(([k, v]) => { const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); dd.textContent = v; el.datos.append(dt, dd); });
    const n = starName(s); el.star.hidden = !n;
    if (n) { el.star.style.color = '#' + s.starCol.getHexString(); el.star.querySelector('span').textContent = 'Estrella: ' + n; }
    el.card.classList.remove('uv-hide'); cardShown = true;
    measureCard();
    el.coords.textContent = 'Diario de navegación · ' + s.ly.toLocaleString('es-ES') + ' años luz de casa';
  }
  const hideCard = () => { el.card.classList.add('uv-hide'); cardShown = false; };
  // where the world should sit so the info card never covers it (layout box, unaffected by the card's transform)
  function measureCard() {
    const c = el.card; if (!c.offsetWidth) { shiftX = shiftY = 0; return; }
    if (W >= H) { shiftX = -clamp((c.offsetLeft + c.offsetWidth) / 2, 0, W * 0.3); shiftY = 0; }        // landscape: centred in the free space right of the card
    else { shiftY = clamp(H / 2 - (64 + c.offsetTop) / 2, 0, H * 0.3); shiftX = 0; }                     // portrait: in the free space above it
  }
  function layout() {
    if (root.hidden) return;
    const c = root.classList;
    c.toggle('uv-phone', W < 720); c.toggle('uv-land', H < 520 && W >= H); c.toggle('uv-short', H < 760);
    c.remove('uv-compact', 'uv-hint-up');
    const compact = W < 720 || H < 520 || el.dock.scrollWidth > el.dock.clientWidth + 1;
    c.toggle('uv-compact', compact);
    root.style.setProperty('--uv-dock-h', el.dock.offsetHeight + 'px');
    if (!compact) c.toggle('uv-hint-up', el.dock.offsetLeft + el.dock.offsetWidth + 20 > el.hint.offsetLeft);
    measureCard();
  }

  // ---------- travel
  /** Absolute route position (wraps around). During a warp the order is queued and flown on arrival. */
  function navigate(i) {
    const n = stopList.length; if (!drawable || !n) return false;
    i = ((i % n) + n) % n; wanted = null;
    if (travel) { pending = i === travel.i ? null : i; markRoute(); return true; }
    if (i === current) { waiting = null; markRoute(); return true; }
    depart(i); return true;
  }
  // leaves at once if that world can be drawn without a hitch; if not, as soon as it can (see step)
  function depart(i) {
    if (stopList[i].ready) { travelTo(i); return; }
    waiting = i; nudge?.(); markRoute();
  }
  function step1(dir) {
    const from = pending ?? (travel ? travel.i : waiting ?? current);
    navigate(from < 0 ? (dir > 0 ? 0 : stopList.length - 1) : from + dir);
  }
  function travelTo(i) {
    const to = stopList[i], from = stopList[current] || null;
    waiting = null; hideCard();
    controls.enabled = false;
    const S = camera.position.clone(), A = arrivalPos(to);
    const curve = planWarpPath(S, A, { pos: to.pos, viewDistance: to.p.viewDistance, viewDir: to.viewDir },
      from ? { pos: from.pos, viewDistance: from.p.viewDistance } : null);
    curve.updateArcLengths();
    travel = { to, from, i, A, curve, t: 0, turn: from ? 1.6 : 0.9, dur: from ? Math.min(10, 5.5 + curve.getLength() / 2800) : 7,
      q0: camera.quaternion.clone(), qStart: lookQ(S, curve.getPointAt(0.015)), ly: from ? Math.abs(to.ly - from.ly) : to.ly, entered: false, exited: false };
    to.p.object.visible = true;
    markRoute();
    audio?.setChord(to.chord);
    emit('jump', { from: from ? from.id : null, to: to.id });
  }
  function arrive(i) {
    const s = stopList[i];
    current = i; travel = null; landedAt = performance.now();
    controls.target.copy(s.pos);
    controls.minDistance = s.id === 'abismo' ? 420 : s.p.radius * 1.6;
    controls.maxDistance = s.p.viewDistance * 2.6;
    controls.enabled = running;
    controls.update(0);
    for (const o of stopList) o.p.object.visible = o === s;
    arrivedAt = T; lastInteract = Math.max(lastInteract, T - 3);
    emit('planet', describe(s));
    if (travel) return;                                   // a listener already ordered another jump
    const next = pending; pending = null;
    if (next != null && next !== current) { depart(next); if (travel) return; }
    showCard(s); markRoute();
  }
  function jumpTo(i) { // instant, no warp
    const s = stopList[i];
    travel = null; pending = waiting = null; warp = tunnelI = flash = 0; shipInit = false; viewShift = 1;
    camera.position.copy(arrivalPos(s)); camera.lookAt(s.pos); lastCam.copy(camera.position);
    audio?.setChord(s.chord);
    arrive(i);
    settle = true;
  }

  // ---------- ship: held in camera space (only its orientation lags a little), so no speed can leave it behind
  const offTravel = new THREE.Vector3(0, -2.4, -19), offOrbit = new THREE.Vector3(), offWant = new THREE.Vector3();
  const followQ = new THREE.Quaternion(), lagQ = new THREE.Quaternion(), MAX_LAG = 0.19;
  let shipBlend = 1, shipInit = false, bank = 0;
  function updateShip(dt, t) {
    if (!shipApi) return;
    const o = shipApi.object, cruising = !!travel && travel.t > travel.turn;
    o.visible = shipShown;
    shipBlend += ((cruising ? 0 : 1) - shipBlend) * damp(1.5, dt);
    if (!shipInit) { followQ.copy(camera.quaternion); bank = 0; shipInit = true; }
    followQ.slerp(camera.quaternion, damp(cruising ? 5 : 3, dt));
    const lag = followQ.angleTo(camera.quaternion);
    if (lag > MAX_LAG) followQ.rotateTowards(camera.quaternion, lag - MAX_LAG);
    lagQ.copy(followQ).invert().multiply(camera.quaternion);              // turn still to be made, in the ship's own frame
    const sg = lagQ.w < 0 ? -2 : 2, yaw = lagQ.y * sg, pitch = lagQ.x * sg;
    bank += (clamp(yaw * 3.4, -0.65, 0.65) - bank) * damp(2.6, dt);       // leans into the turn
    if (introUp) offWant.set(W >= H ? 12 : 3.5, W >= H ? -7.5 : -17, -31); else offWant.set(W >= H ? 8.4 : 5.4, W >= H ? -5.1 : -4.2, -31);   // lower right, clear of the title or of the world
    offOrbit.lerp(offWant, offOrbit.z ? damp(1.8, dt) : 1);
    tmpV.copy(offTravel).lerp(offOrbit, shipBlend);
    tmpV.y += Math.sin(t * 0.7) * 0.35; tmpV.x += Math.sin(t * 0.43) * 0.4;
    o.position.copy(tmpV).applyQuaternion(followQ).add(camera.position);
    eul.set(Math.sin(t * 0.5) * 0.03 + pitch * 0.6, 0.42 * shipBlend + yaw * 0.8, Math.sin(t * 0.6) * 0.05 - 0.1 * shipBlend + bank);
    o.quaternion.copy(followQ).multiply(tmpQ.setFromEuler(eul));
    try { shipApi.update(dt, t, { speed: Math.max(0.06, cruise), boost: warp }); } catch (e) { console.error('ship', e); shipApi.update = () => {}; }
  }

  // ---------- adaptive quality: a ladder of steps (multisampling first, then resolution), judged over ~1 s windows. If a step down gains
  // nothing, not even at the bottom (30 Hz cap, CPU limit), it goes back and waits longer each time; if a step up costs too much, it remembers the ceiling for a while
  let pr = DPR, prMax = DPR, adaptiveOn = adaptive, fixedPR = false, lad = [], lv = 0;
  const ad = { n: 0, sum: 0, skip: 0, hitch: 0, trial: null, lock: 0, wait: 20, ceil: 0, ceilUntil: 0, good: 0 };
  function buildLadder() {
    const min = Math.min(prMax, Math.max(0.6, prMax * 0.42)); lad = [];
    if (prMax < 1.75 && renderer.capabilities.isWebGL2) lad.push([prMax, 4]);
    for (let p = prMax; p > min * 1.05; p *= 0.85) lad.push([p, 0]);
    lad.push([min, 0]);
  }
  function setPR(v) { pr = v; renderer.setPixelRatio(pr); composer.setPixelRatio(pr); ad.skip = 4; ad.n = ad.sum = 0; }
  function setLevel(i) {
    lv = clamp(i, 0, lad.length - 1); const [p, msaa] = lad[lv], rt = composer.renderTarget2;   // the scene always lands in renderTarget2: no pass swaps
    if (rt.samples !== msaa) { rt.samples = msaa; rt.dispose(); }
    setPR(p);
  }
  buildLadder();
  const MEMORY = 'malkevnia.universo.calidad';
  function firstLevel() {
    let want = null;
    try { const m = JSON.parse(localStorage.getItem(MEMORY)); if (m?.p > 0) want = m; } catch (e) { /* no storage here */ }
    if (quality || !want) { let q = quality; try { q = q || window.Malkevnia?.calidad?.(); } catch (e) { /* no ship around */ } want = q === 'baja' ? { p: Math.min(1, prMax * 0.75), m: 0 } : q === 'media' ? { p: Math.min(1.25, prMax), m: 0 } : null; }
    if (!want) return 0;
    const i = lad.findIndex(([p, m]) => p <= want.p * 1.02 && m <= want.m); return i < 0 ? lad.length - 1 : i;
  }
  const rememberLevel = () => { if (!adaptiveOn || !drawable || T < 25) return; const [p, m] = lad[Math.max(0, lv - 1)]; try { localStorage.setItem(MEMORY, JSON.stringify({ p, m })); } catch (e) { /* no storage here */ } };   // one step better than it ended: a slow moment must not mark the device for good
  setLevel(adaptive ? firstLevel() : 0);
  function adapt(raw) {
    if (!drawable || document.hidden || performance.now() - jobAt < 90 || (raw > 0.25 && ++ad.hitch < 3)) { ad.n = ad.sum = 0; ad.skip = 3; return; }   // a lone hitch (tab switch, a world getting ready) says nothing
    if (raw <= 0.25) ad.hitch = 0;
    if (ad.skip > 0) { ad.skip--; return; }
    ad.n++; ad.sum += raw;
    if (ad.sum < 0.9 || (ad.n < 10 && ad.sum < 1.5)) return;
    const avg = ad.sum / ad.n, now = performance.now() / 1000, tr = ad.trial, floor = lad.length - 1;
    ad.n = ad.sum = 0; ad.trial = null;
    if (travel) { if (avg > 1 / 30 && lv < floor) setLevel(lv + 1); return; }   // changing level costs a frame or two: in a jump only if there is no other way
    if (tr?.up && avg > 1 / 50 && avg > tr.avg * 1.08) { ad.ceil = tr.from; ad.ceilUntil = now + 45; setLevel(tr.from); return; }
    if (tr && !tr.up) {
      if (avg > tr.avg * 0.94) {
        if (lv < floor) { ad.ceil = lv + 1; ad.ceilUntil = now + 45; ad.trial = tr; setLevel(floor); return; }   // frame times move in whole refreshes: ask the lowest step before giving up
        ad.lock = now + ad.wait; ad.wait = Math.min(900, ad.wait * 4); ad.ceilUntil = 0; setLevel(tr.from); return;
      }
      ad.wait = 20;
    }
    if (avg > 1 / 44) {
      ad.good = 0;
      if (lv < floor && now > ad.lock) { ad.trial = { from: lv, avg }; setLevel(lv + (avg > 1 / 26 ? 2 : 1)); }
    } else if (avg > 1 / 55) ad.good = 0;
    else if (lv > (now < ad.ceilUntil ? ad.ceil : 0) && ++ad.good >= 2) { ad.good = 0; ad.trial = { from: lv, avg, up: true }; setLevel(lv - 1); }
  }

  // ---------- one simulation step
  const camVel = new THREE.Vector3(), lastCam = new THREE.Vector3();
  const lightDir = new THREE.Vector3(0, 0, 1), lightCol = new THREE.Color(1, 1, 1), shineA = new THREE.Color(), sA = new THREE.Color(), sB = new THREE.Color(), sC = new THREE.Color();
  const forward = new THREE.Vector3(), NEB = new THREE.Color(0x7a6cff), DARK = new THREE.Color(0x1a0b2a);
  let settle = false;                                     // true = apply smoothed values at once (after a teleport)
  // how much of the star's disc is visible from the camera: worlds eclipse it and its flare
  function sunVisibility() {
    let v = holeI;
    for (const s of stopList) if (s.p.object.visible && s.id !== 'abismo') {
      tmpV.copy(s.pos).sub(camera.position); const d = tmpV.length(), R = s.p.radius * 1.004; if (d <= R) return 0;
      const ang = Math.asin(R / d);
      v *= smoothstep(Math.acos(clamp(tmpV.dot(lightDir) / d, -1, 1)), ang - 0.012, ang + 0.012);
    }
    return v;
  }
  function step(dt) {
    T += dt;
    if (waiting != null && !travel && stopList[waiting].ready) travelTo(waiting);
    let mix = 1, a = null, b = null, inTunnel = 0;
    if (travel) {
      const tr = travel;
      tr.t += dt; a = tr.from || tr.to; b = tr.to;
      if (tr.t < tr.turn) {
        const k = tr.t / tr.turn, e = k * k * (3 - 2 * k);
        camera.quaternion.slerpQuaternions(tr.q0, tr.qStart, e);
        warp *= Math.exp(-dt * 4); cruise = Math.max(cruise * Math.exp(-dt * 2), e * 0.35); mix = 0;
      } else {
        const tau = Math.min(1, (tr.t - tr.turn) / tr.dur), [u, v] = trap(tau), calm = REDUCED ? 0.35 : 1;
        tr.curve.getPointAt(u, camera.position);
        if (u < 0.985) tr.curve.getPointAt(Math.min(1, u + 0.015), tmpAhead); else tmpAhead.copy(tr.A).add(tr.curve.getTangentAt(1, tmpV));
        lookQ(camera.position, tmpAhead, qA); tunnel.quaternion.copy(qA);
        lookQ(camera.position, tr.to.pos, qB);
        camera.quaternion.slerpQuaternions(qA, qB, smoothstep(u, 0.55, 0.97));
        warp = smoothstep(v, 0.25, 1.0) * calm;
        inTunnel = smoothstep(v, 0.72, 1.0) * calm;
        cruise = Math.max(0.35 * (1 - tau), v);
        mix = u;
        if (T > warpTextAt) {   // light-years left and speed in multiples of c (light-years per second of the trip × seconds in a year)
          warpTextAt = T + 0.09;
          const rem = (1 - u) * tr.ly, c = v * VMAX / tr.dur * tr.ly * 31.5576;
          el.warpS.textContent = rem.toLocaleString('es-ES', { minimumFractionDigits: rem < 100 ? 1 : 0, maximumFractionDigits: rem < 100 ? 1 : 0 }) + ' años luz · ' + c.toLocaleString('es-ES', { maximumFractionDigits: 0 }) + ' millones × c';
        }
        // entering and dropping out of hyperspace: a flash, a jolt and (with sound on) a deep thump
        if (!tr.entered && v > 0.9 && tau < 0.5) { tr.entered = true; flash = Math.max(flash, REDUCED ? 0.12 : 0.45); }
        if (!tr.exited && tau > 0.6 && v < 0.55) { tr.exited = true; flash = REDUCED ? 0.25 : 1; thump(); }
        const sh = REDUCED ? 0 : 0.0032 * warp + 0.006 * flash;
        if (sh > 1e-5) { eul.set(Math.sin(T * 37.1) * sh + Math.sin(T * 61.7) * sh * 0.5, Math.sin(T * 43.3) * sh, Math.sin(T * 29.9) * sh * 0.6); camera.quaternion.multiply(tmpQ.setFromEuler(eul)); }
        if (tau >= 1) arrive(tr.i);
      }
    } else {
      warp *= Math.exp(-dt * 4);
      cruise += ((current < 0 ? 0.22 : 0.06) - cruise) * damp(1.5, dt);
      if (current < 0 && !REDUCED) { const k = Math.max(0, 1 - drift / 1100) * 24 * dt; drift += k; camera.getWorldDirection(forward); camera.position.addScaledVector(forward, k); }   // under way even before the first jump
      if (controls.enabled) { controls.autoRotate = !REDUCED && T - lastInteract > 6; controls.update(dt); }
      if (autoPilot && waiting == null && !introUp && (current < 0 || T - arrivedAt > 22)) step1(1);
    }
    if (warp < 1e-4) warp = 0;
    tunnelI += (inTunnel - tunnelI) * damp(inTunnel > tunnelI ? 5 : 9, dt);
    tunnel.visible = tunnelI > 0.004;
    if (tunnel.visible) { tunnel.position.copy(camera.position); tunnelU.uI.value = tunnelI * 0.72; tunnelU.uT.value += dt * (0.5 + cruise); }
    if (scene.children.length !== kids) seatLights();
    const warpOn = travel ? warp > 0.25 * (REDUCED ? 0.35 : 1) : waiting != null && !introUp;
    if (warpOn !== warpShown) { warpShown = warpOn; el.warp.classList.toggle('uv-on', warpOn); if (warpOn) { warpTextAt = 0; panel(); } }
    const quick = settle ? 1 : 0; settle = false;

    // light, sky palette and exposure blend from one system to the next
    const sa = a || stopList[current] || ROUTE[0], sb = b || sa, m = smoothstep(mix, 0.3, 0.8);
    lightDir.copy(sa.sunDir).lerp(sb.sunDir, m).normalize();
    lightCol.copy(sa.starCol).lerp(sb.starCol, m);
    sunLight.color.copy(lightCol);
    sunLight.position.copy(camera.position).addScaledVector(lightDir, 1000); sunLight.target.position.copy(camera.position);
    holeI += (((m < 0.5 ? sa : sb).id === 'abismo' ? 0 : 1) - holeI) * Math.max(quick, damp(2, dt));
    sky.group.position.copy(camera.position);
    sky.setStar(lightDir, lightCol, holeI * (1 - tunnelI));
    sky.faceCamera(camera.quaternion);
    sky.setPalette(sA.copy(sa.skyCols[0]).lerp(sb.skyCols[0], m), sB.copy(sa.skyCols[1]).lerp(sb.skyCols[1], m), sC.copy(sa.skyCols[2]).lerp(sb.skyCols[2], m));
    sky.u.uTime.value = T; sky.u.uWarp.value = warp; sky.u.uDim.value = tunnelI;
    sky.u.uPx.value = renderer.getPixelRatio() * clamp(H / 900, 0.85, 1.6);

    // light thrown back by the world you are at: strong when close and seen on its day side, always for the ones that glow
    shineA.setRGB(0, 0, 0); ambient.position.copy(UP);
    const near = m < 0.5 ? sa : sb;
    if (near.p?.object.visible) {
      tmpV.copy(camera.position).sub(near.pos); const d = tmpV.length(); tmpV.divideScalar(d);
      const lit = Math.max(near.glow || 0, 0.5 + 0.5 * tmpV.dot(near.sunDir)), k = clamp(Math.pow(near.p.viewDistance / d, 2), 0, 3);
      shineA.copy(near.shineCol).multiplyScalar(2.6 * lit * k); ambient.position.copy(tmpV);
    }
    ambient.color.copy(NEB); ambient.groundColor.copy(DARK).add(shineA);

    camVel.copy(camera.position).sub(lastCam).divideScalar(Math.max(dt, 1e-4)); lastCam.copy(camera.position);
    if (camVel.lengthSq() > 4e8) camVel.setLength(20000);
    dustU.uCam.value.copy(camera.position);
    dustU.uVel.value.copy(camVel).multiplyScalar(warp > 0.02 ? 1 : 0.15);
    dustU.uWarp.value = warp;

    // framing: right of the card on wide screens, above it on narrow ones; wider vertical FOV in portrait so a world still fits
    viewShift += ((!travel && current >= 0 && cardShown ? 1 : 0) - viewShift) * Math.max(quick, damp(1.2, dt));
    const sx = shiftX * viewShift, sy = shiftY * viewShift, aspect = W / H;
    camera.fov = (aspect >= 1 ? 55 : Math.min(84, 2 * radToDeg(Math.atan(Math.tan(degToRad(27.5)) / aspect * 0.8)))) + warp * 22;
    if (Math.abs(sx) > 0.5 || Math.abs(sy) > 0.5) camera.setViewOffset(W, H, sx, sy, W, H);
    else if (camera.view?.enabled) camera.clearViewOffset();
    else camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    dustU.uPix.value = 2 * Math.tan(degToRad(camera.fov / 2)) / H;

    flash *= Math.exp(-dt * 3.2);
    const lu = lens.uniforms, sun = lu.uSun.value;
    let vis = (sunVisibility()) * (1 - warp);
    if (vis > 0.002) {
      camera.getWorldDirection(forward);
      if (forward.dot(lightDir) > 0.05) {
        tmpV.copy(lightDir).multiplyScalar(1000).add(camera.position).project(camera);
        vis *= 1 - smoothstep(Math.max(Math.abs(tmpV.x), Math.abs(tmpV.y)), 1.0, 1.4);
        sun.set(tmpV.x * 0.5 + 0.5, tmpV.y * 0.5 + 0.5, vis);
      } else vis = 0;
    }
    sun.z = vis; lu.uSunCol.value.copy(lightCol);
    lu.uWarp.value = warp; lu.uFlash.value = flash; lu.uTime.value = T;

    let ex = lerp(sa.exp ?? 1, sb.exp ?? 1, m) * (1 - 0.1 * vis);      // the iris closes a little when the star is in frame
    if (sb.id === 'abismo' && sb.p) ex *= lerp(0.72, 1, smoothstep(camera.position.distanceTo(sb.pos), 420, 1000));   // the disc fills the view up close
    renderer.toneMappingExposure += (ex - renderer.toneMappingExposure) * Math.max(quick, damp(2.5, dt));

    for (const s of stopList) if (s.p.object.visible) { try { s.p.update(dt, T, s.ctx); } catch (e) { console.error(s.id, e); s.p.update = () => {}; } }
    updateShip(dt, T);
    if (audio && soundOn && Math.abs(T - audioAt) > 0.1) {
      audioAt = T; const at = audio.ac.currentTime;
      audio.lp.frequency.setTargetAtTime(500 + warp * 2600, at, 0.3);
      audio.ng.gain.setTargetAtTime(0.04 + warp * 0.5, at, 0.3);
      audio.nf.frequency.setTargetAtTime(220 + warp * 1600, at, 0.3);
    }
    if (!learned && current >= 0 && !travel && T - arrivedAt > 14) { learned = true; root.classList.add('uv-learned'); }   // the hint has done its job
    const idle = autoPilot && T - lastInput > 7 && !introUp;             // cinema mode: on autopilot the controls fade until you move
    if (idle !== root.classList.contains('uv-idle')) root.classList.toggle('uv-idle', idle);
  }
  // time comes from the browser's own frame clock: it runs even when the page is busy and the callback is late, and motion stays even.
  // A canvas is wiped when its size changes, so that goes before painting: done afterwards, the browser shows it black for one frame
  function frame(now) {
    if (!running) return;
    if (resized) { resized = false; resize(); }
    if (!drawable) return;
    const raw = lastFrame ? Math.max(0, (now - lastFrame) / 1000) : 0; lastFrame = now;
    if (adaptiveOn) adapt(raw);
    step(Math.min(raw, 0.05) * timeScale);
    draw(raw);
  }

  function thump() {
    if (!audio || !soundOn || audio.ac.state !== 'running') return;
    const ac = audio.ac, t0 = ac.currentTime;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(150, t0); o.frequency.exponentialRampToValueAtTime(34, t0 + 1.1);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.55, t0 + 0.04); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.4);
    o.connect(g); g.connect(audio.master); o.start(t0); o.stop(t0 + 1.5);
  }

  // ---------- input (only while running)
  function setAuto(on) { autoPilot = on; el.auto.setAttribute('aria-pressed', String(on)); if (on) { arrivedAt = T - 14; lastInput = T; } }
  function toggleSound() {
    if (!audio) { try { audio = startAudio(); } catch (e) { console.warn('universo: sin sonido', e); } if (!audio) return; soundOn = true; const s = travel ? travel.to : stopList[current]; if (s) audio.setChord(s.chord); }
    else soundOn = !soundOn;
    syncAudio();
    el.snd.setAttribute('aria-pressed', String(soundOn));
  }
  function syncAudio() { // browsers keep an AudioContext suspended until a gesture; hidden tabs and stopped engines stay silent
    if (!audio) return;
    const want = soundOn && running && !document.hidden;
    if (want && audio.ac.state === 'suspended') audio.ac.resume().catch(() => {}); else if (!want && audio.ac.state === 'running') audio.ac.suspend().catch(() => {});
  }
  const act = { next: () => step1(1), prev: () => { setAuto(false); step1(-1); }, auto: () => setAuto(!autoPilot),
    ship: () => { shipShown = !shipShown; el.ship.setAttribute('aria-pressed', String(shipShown)); }, snd: toggleSound,
    fs: () => { try { document.fullscreenElement ? document.exitFullscreen() : container.requestFullscreen().catch(() => {}); } catch (e) { /* not allowed here */ } },
    exit: () => onExit && onExit() };
  el.more.onclick = () => { el.more.setAttribute('aria-expanded', String(root.classList.toggle('uv-open'))); el.card.scrollTop = 0; measureCard(); };
  for (const k in act) if (el[k]) el[k].onclick = (e) => { act[k](); if (e.detail > 0) el[k].blur(); };   // after a mouse click the keyboard goes back to flying
  if (!document.fullscreenEnabled) el.fs.hidden = true;
  const KEYS = { ArrowRight: 'next', ArrowLeft: 'prev', ' ': 'auto', n: 'ship', m: 'snd', f: 'fs' };
  function onKey(e) {
    lastInput = T;
    const on = e.target && e.target.closest ? e.target : null;
    if (on && on.closest('input,textarea,select,[contenteditable]')) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if ((e.key === ' ' || e.key === 'Enter') && on && on.closest('button,a')) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (key === 'Escape') { if (onExit && !e.repeat) onExit(); return; }
    if (!(key in KEYS) && key !== 'h') return;
    e.preventDefault();
    if (e.repeat || !drawable || introUp) return;
    if (key === 'h') el.hud.classList.toggle('uv-off');
    else if (!el[KEYS[key]].hidden) act[KEYS[key]]();
  }
  const onPointer = () => { lastInput = T; };
  const onVisible = () => { lastFrame = 0; syncAudio(); };
  const onGesture = () => syncAudio();
  function resize() {
    const s = size(), d = screenDPR();
    if (d !== DPR) { DPR = prMax = d; buildLadder(); if (!fixedPR) setLevel(0); }   // zoom or another monitor
    if (s.w === W && s.h === H) return;
    W = s.w; H = s.h;
    camera.aspect = W / H;
    renderer.setSize(W, H, false); composer.setSize(W, H);
    lens.uniforms.uAspect.value = W / H; ad.skip = 4;
    layout();
  }
  let resized = false; const ro = new ResizeObserver(() => { resized = true; });   // it speaks after the frame has been painted: the next one sees to it
  document.fonts?.ready.then(() => { if (!disposed) layout(); });

  // the GPU can drop the context (driver reset, phone in the background): three restores its state, the baked nebula is ours to redo
  const onRestored = () => { try { sky.bake(renderer); } catch (e) { console.warn('universo: contexto recuperado a medias', e); } };
  canvas.addEventListener('webglcontextrestored', onRestored);

  // ---------- loading. Whatever would stop the page is done beforehand and in pieces: shaders compile in the driver's own threads, and each piece of a world is drawn once,
  // on a postage stamp, before anyone sees it (that is when its geometry travels to the card and the driver finishes its program).
  // `ready`: the ship under way can be drawn. From then on each world gets ready on its own, the one someone is waiting for first, and a jump leaves as soon as its
  // destination is. During a jump nothing is drawn or asked for, because it would show. `complete`: all seven.
  camera.position.set(-2600, 700, 3800);
  camera.lookAt(ROUTE[0].pos);
  lastCam.copy(camera.position);
  if (!withIntro) { root.classList.add('uv-loading', 'uv-plot'); el.warp.classList.add('uv-on'); warpShown = true; el.warpK.textContent = 'TRAZANDO RUMBO'; el.warpTo.textContent = 'Preparando la nave'; }
  const gl = renderer.getContext(), pause = (ms = 0) => new Promise((r) => setTimeout(r, ms));
  const nap = (ms) => new Promise((ok) => { const wake = () => { clearTimeout(t); nudge = null; ok(); }, t = setTimeout(wake, ms); nudge = wake; });   // a new order cuts it short
  // plenty of processors: as soon as the first picture has its programs, all the others are launched, and they are ready long before the first landing.
  // If not, world by world, so that the picture does not have to fight for them.
  const EAGER = renderer.extensions.has('KHR_parallel_shader_compile') && (navigator.hardwareConcurrency || 4) >= 8;
  const partsOf = (object) => { const list = []; object.traverse((o) => { if (o.material && o.geometry) list.push(o); }); return list; };
  // Launches the programs of these meshes and returns their materials. A program depends on where it will be drawn (tone mapping, colour space) and on how many lights
  // there are the first time: none for our own materials, which are drawn alone then.
  function launchPrograms(meshes, target, lit = null) {
    if (lit) seatLights();
    renderer.setRenderTarget(target);
    try { return [...renderer.compile({ traverse: (fn) => meshes.forEach(fn), traverseVisible() {} }, camera, lit)]; }
    catch (e) { console.warn('universo: compile', e); return []; } finally { renderer.setRenderTarget(null); }
  }
  // Asking whether a program is ready is a round trip to the graphics process, which may be busy: one at a time and with pauses.
  const checked = new Set();
  function linked(m) {
    for (const p of renderer.properties.get(m).programs?.values() ?? []) {
      if (checked.has(p)) continue;
      if (!p.isReady()) return false;
      checked.add(p);
      if (!gl.isContextLost() && !gl.getProgramParameter(p.program, gl.LINK_STATUS)) console.error('universo: sombreador que no enlaza', p.name, gl.getProgramInfoLog(p.program), gl.getShaderInfoLog(p.vertexShader), gl.getShaderInfoLog(p.fragmentShader));
    }
    return true;
  }
  async function whenLinked(mats, ms) { const until = performance.now() + ms; for (const m of mats) for (let t = 10; !disposed && !linked(m) && performance.now() < until; t = Math.min(60, t * 1.5)) await pause(t); }
  // resolves when the card has done all it has been asked for so far, or when that takes too long
  const cardDone = (ms = 3000) => new Promise((ok) => {
    const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), until = performance.now() + ms; gl.flush();
    (function look() { if (f && !disposed && performance.now() < until && gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED) setTimeout(look, 6); else { if (f) gl.deleteSync(f); ok(); } })();
  });
  // for programs already checked by `linked`: three would ask for their logs again, and wait for each answer
  const unchecked = (fn) => { const d = renderer.debug, was = d.checkShaderErrors; d.checkShaderErrors = false; try { fn(); } catch (e) { console.error('universo', e); } finally { d.checkShaderErrors = was; } };
  // the painted plates of the ship are a dozen big images: they go to the card one by one while its programs compile, instead of all together with the first picture
  async function sendImages(object) {
    const list = new Set(); for (const o of partsOf(object)) for (const m of [o.material].flat()) for (const v of Object.values(m)) if (v?.isCanvasTexture) list.add(v);
    for (const t of list) { await pause(); if (disposed) return; try { renderer.initTexture(t); } catch (e) { console.warn('universo: imagen', e); } }
  }
  let stamp = null;
  function drawOnce(o, cam) {
    const { visible, frustumCulled } = o; o.visible = true; o.frustumCulled = false;
    renderer.setRenderTarget(stamp || (stamp = new THREE.WebGLRenderTarget(64, 36, { type: THREE.HalfFloatType, samples: composer.renderTarget2.samples })));
    unchecked(() => renderer.render(o, cam));
    renderer.setRenderTarget(null);
    o.visible = visible; o.frustumCulled = frustumCulled; jobAt = performance.now();
  }
  async function build(s) {
    const make = await files[s.id]; if (disposed) return;
    if (make) try {
      const p = make(THREE, { sunDir: s.sunDir.clone(), renderer });
      p.object.position.copy(s.pos); p.object.visible = false;
      scene.add(sane(p.object));
      s.starCol.set(p.info?.estrella?.color ?? 0xffffff);
      s.ctx = { camera, sunDir: s.sunDir, renderer, scene };
      const parts = partsOf(p.object);
      s.job = { submit: parts.slice(), link: [], draw: parts, cam: null, at: 0, total: parts.length * 4 };
      s.p = p; refreshStops(); buildRoute(); markRoute();
    } catch (e) { console.error(s.id, e); }
    if (!s.p) s.told.ok(false);
  }
  function submit(s, all) {
    const j = s.job;
    while (j?.submit.length) { for (const m of launchPrograms([j.submit.shift()], composer.renderTarget2)) if (!j.link.includes(m)) j.link.push(m); j.at = performance.now(); if (!all) break; }
  }
  // who gets the next bit of work
  function pick() {
    if (wanted && !wanted.ready) return wanted;
    const left = stopList.filter((s) => !s.ready), n = stopList.length;
    if (travel) return tunnelI > 0.9 ? [stopList[pending], ...left].find((s) => s?.job?.submit.length) : null;
    const asked = [stopList[waiting], FIRST].find((s) => left.includes(s)); if (asked) return asked;
    if (running && performance.now() - landedAt < 900) return null;                       // an arrival has enough to do
    const far = (s) => (stopList.indexOf(s) - Math.max(0, current) + n) % n; return left.sort((a, b) => far(a) - far(b))[0];
  }
  // one small step towards having that world ready
  async function advance(s) {
    const j = s.job, seen = running && drawable, hurry = s === stopList[waiting] || s === wanted;
    if (j.submit.length) { submit(s); if (seen) await nap(hurry ? 0 : 60); }
    else if (j.link.length) { if (linked(j.link[0]) || performance.now() - j.at > 20000) { j.link.shift(); if (!j.link.length && performance.now() - j.at < 1200) j.at = performance.now(); } else await nap(seen ? 50 : 15); }
    else if (seen && performance.now() - j.at < 250) await nap(60);                         // fresh from the compiler: the driver goes on with its own part for a moment, and drawing now would have to wait for it
    else {
      if (!j.cam) {
        j.cam = new THREE.PerspectiveCamera(55, 16 / 9, camera.near, camera.far); j.cam.position.copy(arrivalPos(s)); j.cam.lookAt(s.pos); j.cam.updateMatrixWorld(); s.p.object.updateMatrixWorld(true);
        try { s.p.update(0.016, T, { ...s.ctx, camera: j.cam }); } catch (e) { console.error(s.id, e); }
      }
      if (j.draw.length) { drawOnce(j.draw.shift(), j.cam); await cardDone(); if (seen && !hurry) await nap(30); }
      if (!j.draw.length) { s.ready = true; s.told.ok(true); }
    }
    progress();
  }
  const mark = (name) => { try { performance.mark('universo:' + name); } catch (e) { /* only for whoever measures */ } };
  let readyOk, builtOk; const ready = new Promise((r) => { readyOk = r; }), built = new Promise((r) => { builtOk = r; });
  const complete = (async () => {
    // all that the first picture needs is launched together, and so is the world that will be flown to first
    const flat = new THREE.PlaneGeometry(2, 2), pane = (m) => new THREE.Mesh(flat, m), alone = [...partsOf(sky.group), dust, tunnel], to = composer.renderTarget2;
    const base = [...launchPrograms(partsOf(sky.nebulaScene()), to), ...launchPrograms(bloom.materials.map(pane), to), ...launchPrograms([pane(lens.material)], null), ...launchPrograms(alone, to)];
    mark('lanzado'); await build(FIRST); await pause(); submit(FIRST, true); if (disposed) return;
    mark('destino'); const makeShip = await files.ship; await Promise.race([lettering, pause(600)]); if (disposed) return;
    let images = null;
    try {
      const made = await makeShip(THREE); if (disposed) { made.object.userData.dispose?.(); return; }
      shipApi = made; const light = shipLight(); await pause(); if (disposed) return;
      sane(shipApi.object).traverse((o) => { if (o.isLight) o.userData.uv = true; if (o.material?.isMeshStandardMaterial) { o.material.envMap = light; o.material.envMapIntensity = 0.75; } });
      scene.add(shipApi.object); base.push(...launchPrograms(partsOf(shipApi.object), to, scene)); images = sendImages(shipApi.object);
    } catch (e) { console.error('ship', e); }
    mark('nave');
    // the others are built while the driver compiles; one that arrives late takes its place in the route then
    let spare = false; const rest = (async () => { for (const s of ROUTE) if (s !== FIRST) { await build(s); if (spare && !travel) submit(s, true); await pause(); } builtOk(); })();
    await Promise.all([Promise.race([rest, pause(1500)]), whenLinked(base, 15000), images]); if (disposed) return;
    mark('compilado'); if (EAGER) { spare = true; for (const s of stopList) submit(s, true); }
    sky.bake(renderer); for (const o of alone) drawOnce(o, camera);
    mark('cielo'); drawable = true; unchecked(() => { step(0); draw(0); }); flat.dispose(); mark('primer dibujo');
    await cardDone(150); if (disposed) return;                                              // the next question would stop the page until the card is through with all that; a slow one is not worth the wait
    // behind a curtain, the first world is worth a moment more: the trip starts with the jump
    if (!running && FIRST.job) for (const until = performance.now() + 800; !disposed && !FIRST.ready && (!FIRST.job.link.length || performance.now() < until);) await advance(FIRST);
    root.classList.remove('uv-loading'); layout(); mark('listo'); readyOk();
    for (;;) {
      if (el.go?.disabled && (FIRST.p ? FIRST.ready : stopList.some((s) => s.ready))) openIntro();
      if (disposed) return;
      const s = pick();
      if (s) await advance(s); else if (stopList.every((x) => x.ready) && (await Promise.race([built.then(() => true), pause(200)]))) break; else await nap(120);
    }
  })().catch((e) => console.error('universo', e)).finally(() => { readyOk(); builtOk(); stamp?.dispose(); stamp = null; for (const s of ROUTE) { s.told.ok(s.ready); s.job = null; } });
  function openIntro() {
    el.bar.style.width = '100%'; el.status.textContent = 'Todo listo, capitán.';
    el.go.disabled = false; el.go.onclick = () => { if (!audio) toggleSound(); launch(); };
    if (running && (document.activeElement === document.body || !document.activeElement)) el.go.focus({ preventScroll: true });
  }
  function hideIntro() {
    introUp = false; lastInput = T;
    el.hud.classList.remove('uv-off');
    if (!el.intro || el.intro.classList.contains('uv-gone')) return;
    el.intro.classList.add('uv-gone'); setTimeout(() => { el.intro.hidden = true; }, 1300);
  }
  function launch() {
    hideIntro();
    if (current < 0 && !travel && waiting == null) navigate(Math.max(0, stopList.indexOf(FIRST)));
  }

  // ---------- public API
  const api = {
    ready, complete,
    start() {
      if (running || disposed) return;
      running = true; root.hidden = false; lastFrame = 0;
      addEventListener('keydown', onKey);
      for (const t of ['pointermove', 'pointerdown', 'wheel']) container.addEventListener(t, onPointer, { passive: true });
      for (const t of ['pointerup', 'keyup']) addEventListener(t, onGesture);
      document.addEventListener('visibilitychange', onVisible);
      ro.observe(canvas); resize(); layout();
      controls.enabled = current >= 0 && !travel;
      syncAudio();
      renderer.setAnimationLoop(frame);
    },
    stop() {
      if (!running) return;
      rememberLevel();
      running = false;
      renderer.setAnimationLoop(null);
      removeEventListener('keydown', onKey);
      for (const t of ['pointermove', 'pointerdown', 'wheel']) container.removeEventListener(t, onPointer);
      for (const t of ['pointerup', 'keyup']) removeEventListener(t, onGesture);
      document.removeEventListener('visibilitychange', onVisible);
      ro.disconnect();
      controls.enabled = false;
      syncAudio();
      if (document.fullscreenElement && document.fullscreenElement === container) document.exitFullscreen().catch(() => {});
      root.hidden = true;
    },
    dispose() {
      if (disposed) return;
      api.stop(); disposed = true;
      controls.dispose();
      canvas.removeEventListener('webglcontextrestored', onRestored);
      audio?.ac.close().catch(() => {});
      const texs = new Set(), take = (v) => { if (v?.isTexture) texs.add(v); };
      scene.traverse((o) => {
        o.geometry?.dispose?.(); if (o.isInstancedMesh) o.dispose();
        for (const x of [].concat(o.material || [])) { Object.values(x).forEach(take); if (x.uniforms) Object.values(x.uniforms).forEach((n) => [].concat(n.value).forEach(take)); x.dispose(); }
      });
      texs.forEach((t) => t.dispose());
      try { shipApi?.object.userData.dispose?.(); } catch (e) { /* already gone */ }
      sky.dispose(); composer.passes.forEach((p) => p.dispose?.()); composer.dispose(); renderer.dispose(); renderer.forceContextLoss();
      root.remove();
    },
    /** Fly (warp) to a world by id ('izaro') or by its number in ROUTE_IDS. The jump leaves as soon as that world is ready; an order given during a warp is flown on arrival.
     *  `{ instant: true }` teleports, also as soon as it is ready. Resolves true when the order is accepted (or the teleport done), false if that world does not exist. */
    async goToPlanet(idOrIndex, { instant = false } = {}) {
      const id = typeof idOrIndex === 'number' ? ROUTE_IDS[idOrIndex] : String(idOrIndex).toLowerCase(), s = ROUTE.find((x) => x.id === id);
      if (instant && s) { wanted = s; nudge?.(); }
      await ready; if (s && !s.p) await built; if (disposed) return false;
      if (!s?.p) { console.warn('universo: mundo desconocido', idOrIndex); return false; }
      if (instant) {
        wanted = s; nudge?.(); await s.told.when; if (disposed || wanted !== s) return false;   // another order came in the meantime
        wanted = null; hideIntro(); jumpTo(stopList.indexOf(s));
      } else { hideIntro(); navigate(stopList.indexOf(s)); }
      return true;
    },
    /** Starts the tour (same as pressing "Encender motores"). */
    async launch() { await ready; if (!FIRST.p) await built; if (!disposed) launch(); },
    planets: () => stopList.map((s) => ({ id: s.id, nombre: s.p.info?.nombre, tipo: s.p.info?.tipo, info: s.p.info })),
    isRunning: () => running,
    /** For an external performance manager: { renderer, scene, camera, composer, bloom }. Pass adaptive:false to turn ours off. */
    renderContext: () => ({ renderer, scene, camera, composer, bloom }),
    /** Fixes the resolution (turns the adaptive one off); without a number, gives control back to it. */
    setPixelRatio(v) { fixedPR = v > 0; adaptiveOn = !fixedPR && adaptive; if (fixedPR) setPR(Math.min(v, 3)); else setLevel(0); },
    get scene() { return scene; },
    get camera() { return camera; },
    get renderer() { return renderer; },
    /** For modules that hang things on the flight (space weather…): the ship, the star of the system, the pass chain and whether a warp is on. */
    get ship() { return shipApi?.object ?? null; },
    get composer() { return composer; },
    get bloom() { return bloom; },
    sol: () => ({ direccion: lightDir, color: lightCol }),
    get enSalto() { return !!travel && travel.t > travel.turn; },
    /** Subscribe to 'planet' ({ id, name, type, system }, on arrival) or 'jump' ({ from, to }, when a warp starts). Returns an unsubscribe fn. */
    on(type, fn) { (listeners[type] || (listeners[type] = new Set())).add(fn); return () => listeners[type].delete(fn); },
    off(type, fn) { listeners[type]?.delete(fn); },
    get current() { return current; },
    // test hooks: deterministic stepping without the clock
    set _timeScale(v) { timeScale = +v || 1; },
    _step(dt = 1 / 60, paint = false) { step(dt); if (paint) draw(dt); },
    _state: () => ({ T, W, H, pr, current, pending, waiting, drawable, done: stopList.filter((s) => s.ready).map((s) => s.id), travel: travel && { i: travel.i, t: travel.t, turn: travel.turn, dur: travel.dur }, warp, cruise, tunnelI, viewShift, sun: lens.uniforms.uSun.value.toArray(), exposure: renderer.toneMappingExposure, ship: shipApi?.object, adaptive: { ...ad, lv, lad } }),
    _adapt: adapt, _controls: controls, _where: (id) => ROUTE.find((s) => s.id === id).pos,
  };
  return api;
}

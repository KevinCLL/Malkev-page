// intro.js · Cinemática de arranque de La Malkevnia (three@0.160.0 por import map)
//
//   import { playIntro } from './modulos/intro/intro.js';
//   const intro = playIntro(canvas, { onFinished: () => entrarEnElPuente() });
//   intro.skip();   // lo mismo que el botón «Saltar intro»
//
// Unos 37 s: la cámara flota en la nebulosa mirando a una estrella, La Malkevnia sale de la niebla y pasa
// por encima, el logo aparece con el golpe de la banda sonora, la cámara alcanza la nave, sobrevuela el anillo
// y entra por la cúpula del puente; al fundirse llama a onFinished y deja ver lo que haya debajo (el puente).
// La nave exterior es la de universo-3d/ship.js (si no la encuentra, usa una de reserva más sencilla).
// Ver README.md para la API completa y la integración con la nave unificada.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { crearPartitura, TIEMPOS, TIEMPOS_CORTOS } from './partitura.js';

export { loadingScreen, crearCarga, conCarga } from './carga.js';
export { preferenciaIntro, setPreferenciaIntro, introVista, marcarIntroVista, olvidarIntroVista, introEnURL, debeVerseIntro } from './preferencias.js';
export { TIEMPOS, TIEMPOS_CORTOS };
export const DURACION = TIEMPOS.duracion;

const SOL = new THREE.Vector3(-0.42, 0.22, -1).normalize();   // hacia la estrella (delante, a la izquierda, un poco arriba)

// ============================================================ textos (todos pasan por i18n si existe)
const TEXTOS = {
  'intro.aria': 'Cinemática de arranque de La Malkevnia',
  'intro.bitacora': 'Entrada de bitácora · {fecha}',
  'intro.t1': 'En algún lugar entre las estrellas…',
  'intro.t2': '…una nave cruza la nebulosa, sin prisa.',
  'intro.t3': 'A bordo viajan libros, películas, juegos… y una bitácora a medio escribir.',
  'intro.logo.eb': 'Nave de exploración · MKV-01',
  'intro.logo': 'La Malkevnia',
  'intro.url': 'malkevnia.com',
  'intro.t4': 'Ya estás a bordo, capitán.',
  'intro.saltar': 'Saltar intro',
  'intro.sonido.si': 'Sonido: sí',
  'intro.sonido.no': 'Sonido: no',
  'intro.sonido.activar': 'Activar sonido',
};

// ============================================================ utilidades
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
// Suelta la página un instante. Con un MessageChannel no se pierde el tiempo que se pierde encadenando relojes.
const respiro = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
// Espera al siguiente fotograma. Con la pestaña de fondo, o con la nave dormida detrás de otra página, no llega ninguno: entonces basta con un respiro.
const esperaFrame = () => (document.hidden ? respiro() : new Promise((r) => { const t = setTimeout(r, 400); requestAnimationFrame(() => { clearTimeout(t); r(); }); }));
function azar(semilla) {   // mulberry32
  let a = semilla >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Curva Hermite con tangentes Catmull-Rom (tiempos no uniformes). keys: [[t, v0, v1, …], …]
function curva(keys) {
  const n = keys.length, dim = keys[0].length - 1;
  const tan = keys.map((k, i) => {
    const a = keys[Math.max(0, i - 1)], b = keys[Math.min(n - 1, i + 1)];
    const dt = b[0] - a[0] || 1;
    return Array.from({ length: dim }, (_, d) => (b[d + 1] - a[d + 1]) / dt);
  });
  return (t, out = new Array(dim)) => {
    if (t <= keys[0][0]) { for (let d = 0; d < dim; d++) out[d] = keys[0][d + 1]; return out; }
    if (t >= keys[n - 1][0]) { for (let d = 0; d < dim; d++) out[d] = keys[n - 1][d + 1]; return out; }
    let i = 0;
    while (i < n - 2 && t > keys[i + 1][0]) i++;
    const k0 = keys[i], k1 = keys[i + 1], h = k1[0] - k0[0], s = (t - k0[0]) / h;
    const s2 = s * s, s3 = s2 * s;
    const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
    for (let d = 0; d < dim; d++) out[d] = h00 * k0[d + 1] + h10 * h * tan[i][d] + h01 * k1[d + 1] + h11 * h * tan[i + 1][d];
    return out;
  };
}
const curva1 = (keys) => { const f = curva(keys), o = [0]; return (t) => f(t, o)[0]; };
const curva3 = (keys) => { const f = curva(keys), o = [0, 0, 0]; return (t, v) => { f(t, o); return v.set(o[0], o[1], o[2]); }; };

// ============================================================ GLSL común (igual que universo-3d)
const RUIDO = /* glsl */`
vec3 hash3(vec3 p){ p = vec3(dot(p,vec3(127.1,311.7,74.7)), dot(p,vec3(269.5,183.3,246.1)), dot(p,vec3(113.5,271.9,124.6))); return fract(sin(p)*43758.5453123); }
float noise3(vec3 x){ vec3 i=floor(x); vec3 f=fract(x); f=f*f*(3.0-2.0*f);
  vec3 a=hash3(i), b=hash3(i+vec3(1,0,0)), c=hash3(i+vec3(0,1,0)), d=hash3(i+vec3(1,1,0));
  vec3 e=hash3(i+vec3(0,0,1)), g=hash3(i+vec3(1,0,1)), h=hash3(i+vec3(0,1,1)), k=hash3(i+vec3(1,1,1));
  return mix(mix(mix(a.x,b.x,f.x),mix(c.x,d.x,f.x),f.y), mix(mix(e.x,g.x,f.x),mix(h.x,k.x,f.x),f.y), f.z); }
float fbm(vec3 p){ float s=0., a=.5; for(int i=0;i<6;i++){ s+=a*noise3(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }
`;

// ============================================================ cielo: nebulosa + estrellas + galaxias + la estrella
// Derivado de buildSky() de universo-3d/universo.js para que el arranque y el viaje tengan el mismo cielo.
function construirCielo({ estrellas = 20000, dpr = 1, paleta = [0x5a2bd0, 0x2a9fc9, 0xff4fa8] } = {}) {
  const grupo = new THREE.Group();
  const u = { uTime: { value: 0 }, uA: { value: new THREE.Color(paleta[0]) }, uB: { value: new THREE.Color(paleta[1]) }, uC: { value: new THREE.Color(paleta[2]) }, uSol: { value: SOL.clone() } };
  const nebulosa = new THREE.Mesh(new THREE.SphereGeometry(1500, 64, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: u,
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: RUIDO + /* glsl */`
      varying vec3 vDir; uniform float uTime; uniform vec3 uA, uB, uC, uSol;
      void main(){
        vec3 d = normalize(vDir);
        vec3 gN = normalize(vec3(0.25, 1.0, 0.35));
        float band = exp(-pow(dot(d, gN) * 3.2, 2.0));
        vec3 q = d * 2.2;
        float w = fbm(q + vec3(0., 0., uTime*0.002));
        vec3 r = q + 1.8 * vec3(fbm(q + w + 3.1), fbm(q + w + 7.7), fbm(q + w + 1.3));
        float n = fbm(r);
        float n2 = fbm(r * 2.7 + 11.0);
        float dust = smoothstep(0.42, 0.75, fbm(d * 6.0 + r * 0.6));
        vec3 col = mix(uA, uB, smoothstep(0.35, 0.75, n));
        col = mix(col, uC, smoothstep(0.55, 0.85, n2) * 0.7);
        float dens = pow(smoothstep(0.3, 0.9, n), 1.6) * (0.25 + 1.2 * band);
        vec3 neb = col * dens * 0.55;
        neb += vec3(1.0, 0.82, 0.95) * pow(band, 6.0) * pow(n2, 2.0) * 0.35;
        neb *= 1.0 - dust * 0.75 * band;
        // caverna: nubes iluminadas alrededor de la estrella, más cálidas cerca y violetas lejos
        float cs = clamp(dot(d, uSol), -1.0, 1.0);
        float s = max(cs, 0.0);
        float ang = acos(cs);
        float anillo = smoothstep(0.06, 0.2, ang) * (1.0 - smoothstep(0.42, 0.95, ang));
        float nC = fbm(d * 3.2 + r * 0.7 + 2.0);
        float nD = fbm(d * 7.5 + r * 0.5 + 9.0);
        vec3 cavCol = mix(vec3(1.0, 0.5, 0.42), mix(vec3(0.72, 0.26, 0.85), vec3(0.3, 0.3, 0.95), smoothstep(0.35, 0.8, ang)), smoothstep(0.1, 0.45, ang));
        neb += cavCol * anillo * smoothstep(0.32, 0.78, nC) * (0.35 + 0.9 * n2) * 0.42;
        neb *= 1.0 - smoothstep(0.5, 0.78, nD) * anillo * 0.55;
        neb += vec3(1.0, 0.62, 0.55) * (pow(s, 24.0) * 0.45 + pow(s, 6.0) * 0.08) * (0.5 + n);
        neb += vec3(0.03, 0.015, 0.06) * (0.6 + 0.4 * n);
        gl_FragColor = vec4(neb, 1.0);
      }`,
  }));
  nebulosa.renderOrder = -10;
  grupo.add(nebulosa);

  const capaEstrellas = (count, radius, bandBias, rnd) => {
    const pos = new Float32Array(count * 3), col = new Float32Array(count * 3), sz = new Float32Array(count), ph = new Float32Array(count);
    const gN = new THREE.Vector3(0.25, 1.0, 0.35).normalize();
    const v = new THREE.Vector3(), c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      v.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize();
      if (rnd() < bandBias) { const h = v.dot(gN); v.addScaledVector(gN, -h * (0.85 + rnd() * 0.15)).normalize(); }
      v.multiplyScalar(radius); pos.set([v.x, v.y, v.z], i * 3);
      const t = rnd();
      if (t < 0.12) c.setRGB(0.62, 0.72, 1.0); else if (t < 0.5) c.setRGB(0.92, 0.92, 1.0);
      else if (t < 0.75) c.setRGB(1.0, 0.93, 0.8); else if (t < 0.9) c.setRGB(1.0, 0.78, 0.6); else c.setRGB(0.95, 0.7, 1.0);
      const m = Math.pow(rnd(), 6.0);
      c.multiplyScalar(0.5 + m * 5.0);
      col.set([c.r, c.g, c.b], i * 3);
      sz[i] = 1.0 + m * 4.5; ph[i] = rnd() * 100;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('size', new THREE.BufferAttribute(sz, 1));
    g.setAttribute('phase', new THREE.BufferAttribute(ph, 1));
    const p = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexColors: true,
      uniforms: { uTime: u.uTime, uPx: { value: dpr } },
      vertexShader: `attribute float size; attribute float phase; varying vec3 vC; varying float vTw; uniform float uTime, uPx;
        void main(){ vC = color; vTw = 0.75 + 0.25*sin(uTime*(1.5+fract(phase)*3.0) + phase);
          gl_PointSize = size * uPx; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 vC; varying float vTw;
        void main(){ vec2 p = gl_PointCoord*2.-1.; float r = dot(p,p); float a = exp(-r*5.0);
          float spike = max(0., 1.-abs(p.x)*12.)*max(0.,1.-abs(p.y)) + max(0., 1.-abs(p.y)*12.)*max(0.,1.-abs(p.x));
          gl_FragColor = vec4(vC * (a + spike*0.25) * vTw, 1.0); }`,
    }));
    p.renderOrder = -9; p.frustumCulled = false;
    return p;
  };
  const rnd = azar(20261106);
  grupo.add(capaEstrellas(estrellas, 1200, 0.55, rnd));
  grupo.add(capaEstrellas(Math.round(estrellas / 18), 1190, 0.2, rnd));

  const galaxia = (seed, tint) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    uniforms: { uSeed: { value: seed }, uTint: { value: new THREE.Color(tint) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: RUIDO + `varying vec2 vUv; uniform float uSeed; uniform vec3 uTint;
      void main(){ vec2 p = vUv; float r = length(p); float a = atan(p.y,p.x);
        float arms = 0.5+0.5*cos(2.0*(a - log(r+0.02)*3.2) + uSeed);
        float n = fbm(vec3(p*6.0, uSeed));
        float disk = exp(-r*4.0) * (0.35 + 0.9*arms*n);
        float core = exp(-r*r*90.0)*2.0;
        vec3 c = mix(uTint, vec3(1.0,0.9,0.8), exp(-r*6.0)) * (disk + core);
        gl_FragColor = vec4(c * smoothstep(1.0, 0.6, r), 1.0); }`,
  });
  [[0.6, 0.3, -0.75, 0x9b7bff, 60, 0.6], [-0.7, -0.25, -0.4, 0x63d6ff, 45, 2.1], [0.2, -0.6, 0.77, 0xff86c8, 52, 4.0], [-0.3, 0.75, 0.6, 0xd2b0ff, 38, 5.3]].forEach(([x, y, z, c, s, seed]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s), galaxia(seed, c));
    m.position.set(x, y, z).normalize().multiplyScalar(1100); m.lookAt(0, 0, 0);
    m.rotateZ(seed); m.rotateX(0.9 + seed * 0.2);
    m.renderOrder = -8;
    grupo.add(m);
  });

  const uSol = { uColor: { value: new THREE.Color(0xffe2b0) }, uTime: u.uTime, uI: { value: 0.72 } };
  const brillo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: uSol,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform vec3 uColor; uniform float uTime, uI;
      void main(){ vec2 p = vUv; float r = length(p);
        float core = smoothstep(0.035, 0.02, r) * 30.0;
        float halo = exp(-r*9.0)*3.5 + exp(-r*3.0)*0.5;
        float a = atan(p.y,p.x);
        float rays = pow(abs(cos(a*3.0)), 60.0)*exp(-r*3.5)*2.5 + pow(abs(cos(a*2.0 + 0.4)), 120.0)*exp(-r*2.2)*1.2;
        rays *= 0.85 + 0.15*sin(uTime*0.7 + a*7.0);
        vec3 c = mix(uColor, vec3(1.0), clamp(core*0.05 + exp(-r*20.0), 0.0, 1.0)) * (core + halo + rays);
        gl_FragColor = vec4(c * smoothstep(1.0, 0.7, r) * uI, 1.0); }`,
  }));
  brillo.renderOrder = -7;
  brillo.scale.setScalar(520);
  brillo.position.copy(SOL).multiplyScalar(1000);
  grupo.add(brillo);

  return {
    grupo, u, uSol, brillo,
    setSol(dir, color, intensidad = 1) { brillo.position.copy(dir).normalize().multiplyScalar(1000); u.uSol.value.copy(dir).normalize(); if (color != null) uSol.uColor.value.set(color); uSol.uI.value = intensidad; },
    setPaleta(a, b, c) { u.uA.value.set(a); u.uB.value.set(b); u.uC.value.set(c); },
    dispose() { grupo.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); },
  };
}

/**
 * Cielo de la intro para otras escenas (p. ej. el ventanal del puente después del fundido).
 * crearCielo(scene, { radio = 1500, estrellas = 12000, paleta: [a, b, c], sol: { dir:[x,y,z], color, intensidad } })
 * → { object, update(t, camera), dispose() }
 */
export function crearCielo(scene, opciones = {}) {
  const radio = opciones.radio ?? 1500;
  const cielo = construirCielo({ estrellas: opciones.estrellas ?? 12000, dpr: Math.min(window.devicePixelRatio || 1, 2), paleta: opciones.paleta });
  cielo.grupo.scale.setScalar(radio / 1500);
  cielo.grupo.traverse((o) => { if (o.material) o.material.depthTest = true; });   // que lo tapen las paredes y el techo
  if (opciones.sol) cielo.setSol(new THREE.Vector3(...opciones.sol.dir), opciones.sol.color, opciones.sol.intensidad ?? 1);
  scene.add(cielo.grupo);
  const q = new THREE.Quaternion();
  return {
    object: cielo.grupo,
    update(t, camera) { cielo.u.uTime.value = t; if (camera) { camera.getWorldPosition(cielo.grupo.position); camera.getWorldQuaternion(q); cielo.brillo.quaternion.copy(q); } },
    dispose() { scene.remove(cielo.grupo); cielo.dispose(); },
  };
}

// ============================================================ textura de nubes (se genera una vez en la GPU)
// 4 canales repetibles: R nubes, G filamentos, B remolinos (dominio deformado), A masas grandes.
// Devuelve el hueco ya listo para los materiales; `pintar()` lo llena, y `soltar()` tira lo que solo hacía falta para eso.
function texturaNubes(renderer, lado = 512) {
  const rt = new THREE.WebGLRenderTarget(lado, lado, { depthBuffer: false });
  rt.texture.wrapS = rt.texture.wrapT = THREE.RepeatWrapping;
  rt.texture.generateMipmaps = true;
  rt.texture.minFilter = THREE.LinearMipmapLinearFilter;
  rt.texture.magFilter = THREE.LinearFilter;
  rt.texture.colorSpace = THREE.NoColorSpace;
  const mat = new THREE.ShaderMaterial({
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv;
      vec2 h2(vec2 p){ p = vec2(dot(p,vec2(127.1,311.7)), dot(p,vec2(269.5,183.3))); return -1.0 + 2.0*fract(sin(p)*43758.5453123); }
      float pn(vec2 p, float per){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*f*(f*(f*6.0-15.0)+10.0);
        float a = dot(h2(mod(i, per)), f), b = dot(h2(mod(i+vec2(1.,0.), per)), f-vec2(1.,0.));
        float c = dot(h2(mod(i+vec2(0.,1.), per)), f-vec2(0.,1.)), d = dot(h2(mod(i+vec2(1.,1.), per)), f-vec2(1.,1.));
        return mix(mix(a,b,u.x), mix(c,d,u.x), u.y); }
      float fbm(vec2 p, float per){ float s = 0.0, a = 0.5; for (int i = 0; i < 7; i++){ s += a*pn(p, per); p *= 2.0; per *= 2.0; a *= 0.5; } return s; }
      float ridged(vec2 p, float per){ float s = 0.0, a = 0.55; for (int i = 0; i < 6; i++){ float n = 1.0 - abs(pn(p, per)*1.7); s += a*n*n; p *= 2.0; per *= 2.0; a *= 0.5; } return s; }
      void main(){
        float P = 4.0; vec2 p = vUv * P;
        float r = fbm(p, P) * 0.75 + 0.5;
        float g = ridged(p + 17.0, P) * 0.85;
        vec2 q = vec2(fbm(p + 3.1, P), fbm(p + 7.9, P));
        float b = fbm(p + 2.4 * q * P / 4.0, P) * 0.8 + 0.5;
        float a = fbm(vUv * 2.0 + 5.0, 2.0) * 0.8 + 0.5;
        gl_FragColor = vec4(clamp(vec4(r, g, b, a), 0.0, 1.0));
      }`,
    depthTest: false, depthWrite: false,
  });
  const quad = new FullScreenQuad(mat);
  return {
    texture: rt.texture,
    pintar() {
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(rt);
      quad.render(renderer);
      renderer.setRenderTarget(prev);
    },
    soltar() { quad.dispose(); mat.dispose(); },
    dispose() { rt.dispose(); },
  };
}

// ============================================================ nebulosa volumétrica (billboards instanciados y ordenados)
function crearNebulosa({ textura, puffs }) {
  const n = puffs.length;
  const base = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index;
  geo.setAttribute('position', base.getAttribute('position'));
  geo.setAttribute('uv', base.getAttribute('uv'));
  const A = (k, size) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); return a; };
  const aPos = A('iPos', 3), aSize = A('iSize', 1), aRot = A('iRot', 1), aCol = A('iCol', 3), aP = A('iP', 4), aMask = A('iMask', 4), aAsp = A('iAsp', 1);
  geo.instanceCount = n;
  const u = {
    uNoise: { value: textura }, uTime: { value: 0 }, uSunDir: { value: SOL.clone() }, uSunCol: { value: new THREE.Color(1.0, 0.72, 0.6) },
    uShipPos: { value: new THREE.Vector3(0, 0, 1e5) }, uShipCol: { value: new THREE.Color(0.55, 0.28, 1.5) }, uShipGlow: { value: 0 },
    uBright: { value: 1 }, uFar: { value: 2600 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, depthTest: true,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`
      attribute vec3 iPos; attribute float iSize; attribute float iRot; attribute vec3 iCol; attribute vec4 iP; attribute vec4 iMask; attribute float iAsp;
      uniform float uTime, uFar; uniform vec3 uSunDir;
      varying vec2 vUv; varying vec2 vTuv; varying vec3 vCol; varying vec4 vMask; varying float vFade; varying vec2 vSun2; varying float vPhase; varying vec3 vWp; varying float vThr; varying float vAbs;
      void main(){
        float rot = iRot + uTime * iP.w;
        float c = cos(rot), s = sin(rot);
        vec2 q = position.xy;
        vec2 qs = q * vec2(iAsp, 1.0);
        vec2 rq = vec2(qs.x*c - qs.y*s, qs.x*s + qs.y*c);
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        vec3 wp = iPos + (right * rq.x + up * rq.y) * iSize;
        vWp = wp;
        vUv = q * 2.0;
        vTuv = qs * 0.55 + vec2(iP.z, fract(iP.z * 7.31)) + vec2(uTime * 0.0035, uTime * 0.0021) * (0.5 + iP.z);
        vec2 s2 = vec2(dot(uSunDir, right), dot(uSunDir, up));
        vSun2 = vec2(s2.x*c + s2.y*s, -s2.x*s + s2.y*c);
        vec3 toP = iPos - cameraPosition; float dist = length(toP);
        vPhase = pow(max(dot(toP / max(dist, 1e-3), uSunDir), 0.0), 5.0);
        vFade = smoothstep(iSize * 0.16, iSize * 0.6, dist) * (1.0 - smoothstep(uFar * 0.75, uFar, dist));
        vCol = iCol; vMask = iMask; vThr = iP.x; vAbs = iP.y;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform vec3 uSunCol, uShipPos, uShipCol; uniform float uShipGlow, uBright;
      varying vec2 vUv; varying vec2 vTuv; varying vec3 vCol; varying vec4 vMask; varying float vFade; varying vec2 vSun2; varying float vPhase; varying vec3 vWp; varying float vThr; varying float vAbs;
      float densidad(vec2 uv, vec2 tuv){
        float r2 = dot(uv, uv);
        float b = dot(texture2D(uNoise, tuv), vMask);
        float d = smoothstep(vThr, vThr + 0.34, b - r2 * 0.55);
        return d * d * (3.0 - 2.0 * d) * (1.0 - smoothstep(0.6, 1.0, r2));
      }
      void main(){
        if (dot(vUv, vUv) > 1.0 || vFade < 0.002) discard;
        float d = densidad(vUv, vTuv);
        if (d < 0.004) discard;
        float d2 = densidad(vUv + vSun2 * 0.14, vTuv + vSun2 * 0.038);
        float lit = clamp(0.5 + (d - d2) * 2.8, 0.1, 1.7);
        vec3 col = mix(vCol, vec3(1.0, 0.42, 0.78) * dot(vCol, vec3(0.4)), smoothstep(0.7, 1.0, d) * 0.3);
        vec3 c = col * (0.08 + 0.42 * d) * uBright;
        c += uSunCol * lit * (0.02 + 0.3 * vPhase) * d;
        c += uShipCol * uShipGlow * d * exp(-length(vWp - uShipPos) * 0.075);
        float a = d * vFade;
        gl_FragColor = vec4(c * a, a * vAbs);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  const orden = puffs.map((_, i) => i), dist = new Float32Array(n);
  const escribe = () => {
    for (let k = 0; k < n; k++) {
      const p = puffs[orden[k]];
      aPos.setXYZ(k, p.pos.x, p.pos.y, p.pos.z); aSize.setX(k, p.size); aRot.setX(k, p.rot);
      aCol.setXYZ(k, p.col.r, p.col.g, p.col.b); aP.setXYZW(k, p.thr, p.abs, p.seed, p.spin);
      aMask.setXYZW(k, p.mask[0], p.mask[1], p.mask[2], p.mask[3]); aAsp.setX(k, p.asp);
    }
    for (const a of [aPos, aSize, aRot, aCol, aP, aMask, aAsp]) a.needsUpdate = true;
  };
  escribe();
  return {
    mesh, u,
    update(camPos, t) {
      u.uTime.value = t;
      for (let i = 0; i < n; i++) dist[i] = puffs[i].pos.distanceToSquared(camPos);
      orden.sort((a, b) => dist[b] - dist[a]);
      escribe();
    },
    dispose() { geo.dispose(); base.dispose(); mat.dispose(); },
  };
}

// ============================================================ polvo cerca de la cámara (paralaje)
function crearPolvo(n, caja = 70) {
  const rnd = azar(77);
  const pos = new Float32Array(n * 3), r = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos[i * 3] = rnd() * caja; pos[i * 3 + 1] = rnd() * caja; pos[i * 3 + 2] = rnd() * caja; r[i] = rnd(); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aR', new THREE.BufferAttribute(r, 1));
  const u = { uCam: { value: new THREE.Vector3() }, uBox: { value: caja }, uPx: { value: 1 }, uI: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float aR; uniform vec3 uCam; uniform float uBox, uPx; varying float vA; varying float vR;
      void main(){
        vec3 p = mod(position - uCam, uBox) - uBox * 0.5;
        vec4 mv = viewMatrix * vec4(uCam + p, 1.0);
        float d = -mv.z;
        vA = smoothstep(uBox * 0.5, uBox * 0.28, length(p)) * smoothstep(0.4, 2.2, d);
        vR = aR;
        gl_PointSize = uPx * (0.7 + aR * 1.5) * clamp(26.0 / max(d, 0.1), 1.0, 10.0);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uI; varying float vA; varying float vR;
      void main(){ vec2 p = gl_PointCoord * 2.0 - 1.0; float r = dot(p, p); if (r > 1.0) discard;
        float a = exp(-r * 3.2) * vA * uI;
        vec3 c = mix(vec3(0.78, 0.64, 1.0), vec3(0.62, 0.95, 1.0), vR);
        gl_FragColor = vec4(c * a * 0.5, 1.0); }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = 2;
  return { object: pts, u, dispose() { geo.dispose(); mat.dispose(); } };
}

// ============================================================ nave de reserva (si no se puede cargar universo-3d/ship.js)
function naveDeReserva() {
  const raiz = new THREE.Group();
  const tirar = [];
  const m = (mat) => { tirar.push(mat); return mat; };
  const casco = m(new THREE.MeshStandardMaterial({ color: 0xe9e6ef, roughness: 0.4, metalness: 0.15 }));
  const grafito = m(new THREE.MeshStandardMaterial({ color: 0x3c3a47, roughness: 0.45, metalness: 0.45 }));
  const brillo = m(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.45, 2.3) }));
  const add = (geo, mat, padre = raiz) => { const me = new THREE.Mesh(geo, mat); padre.add(me); tirar.push(geo); return me; };
  const perfil = [];
  for (let i = 0; i <= 32; i++) { const s = i / 32; const r = 0.94 * Math.sin(Math.min(1, s * 1.7) * Math.PI / 2) * (1 - 0.28 * s * s); perfil.push(new THREE.Vector2(Math.max(0.01, r), -5.75 + s * 10.3)); }
  const lg = new THREE.LatheGeometry(perfil, 64); lg.rotateX(Math.PI / 2);
  add(lg, casco).scale.set(1, 0.74, 1);
  const anillo = new THREE.Group(); anillo.position.z = 0.75; raiz.add(anillo);
  add(new THREE.TorusGeometry(2.3, 0.15, 14, 128), casco, anillo);
  add(new THREE.TorusGeometry(2.45, 0.012, 6, 128), brillo, anillo);
  for (let i = 0; i < 4; i++) { const r = add(new THREE.CylinderGeometry(0.05, 0.06, 1.5, 8), grafito, anillo); const a = i * Math.PI / 2 + Math.PI / 4; r.position.set(Math.cos(a) * 1.6, Math.sin(a) * 1.6, 0); r.rotation.z = a - Math.PI / 2; }
  const cupula = add(new THREE.SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), m(new THREE.MeshStandardMaterial({ color: 0x120c22, roughness: 0.1, metalness: 0.2, emissive: 0x6a3a20, emissiveIntensity: 0.6 })));
  cupula.scale.set(0.34, 0.24, 0.85); cupula.position.set(0, 0.52, -3.25);
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.3, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); tirar.push(t); return t; })();
  const motores = [];
  for (const [x, y, r] of [[0, 0, 0.46], [1.3, -0.22, 0.27], [-1.3, -0.22, 0.27]]) {
    const tob = add(new THREE.CylinderGeometry(r, r * 1.1, 1.2, 24), grafito); tob.rotation.x = Math.PI / 2; tob.position.set(x, y, 5.0);
    const sm = m(new THREE.SpriteMaterial({ map: glowTex, color: new THREE.Color(1.2, 0.6, 2.6), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    const sp = new THREE.Sprite(sm); sp.position.set(x, y, 5.7); sp.scale.setScalar(r * 4); sp.renderOrder = 11; raiz.add(sp); motores.push(sp);
  }
  return {
    object: raiz, length: 12.4,
    update(dt, t, { speed = 0.3 } = {}) {
      anillo.rotation.z += dt * 0.12;
      for (const sp of motores) sp.material.color.setRGB(0.8 + speed * 2, 0.4 + speed, 1.6 + speed * 3);
    },
    dispose() { for (const d of tirar) d.dispose?.(); },
  };
}

async function cargarNave(opcion) {
  if (typeof opcion === 'function') return opcion(THREE);
  if (opcion && typeof opcion === 'object' && opcion.object) return opcion;
  const candidatos = opcion ? [opcion] : [new URL('../../universo-3d/ship.js', import.meta.url).href, new URL('universo-3d/ship.js', document.baseURI).href];
  for (const url of candidatos) {
    try {
      const mod = await import(/* @vite-ignore */ url);
      const fn = mod.createShipPorPartes || mod.default || mod.createShip;   // por partes no para la página
      if (typeof fn === 'function') return await fn(THREE);
    } catch (e) { console.warn('[intro] no se pudo cargar la nave de', url, e?.message || e); }
  }
  return naveDeReserva();
}

// ============================================================ posproceso: rayos de luz, destello de lente y acabado
const VS_QUAD = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

class PasoRayos extends Pass {
  constructor({ muestras = 40, escala = 0.5 } = {}) {
    super();
    this.needsSwap = false;
    this.escala = escala;
    this.activo = muestras > 0;
    this.rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.rtOcl = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.u = { tDiffuse: { value: null }, uSun: { value: new THREE.Vector2(0.5, 0.5) }, uOn: { value: 0 }, uAspect: { value: 1 }, uThr: { value: 1.8 }, uDensity: { value: 0.9 }, uDecay: { value: 0.955 }, uWeight: { value: 0.62 } };
    this.mat = new THREE.ShaderMaterial({
      uniforms: this.u, defines: { TAPS: Math.max(8, muestras) }, depthTest: false, depthWrite: false,
      vertexShader: VS_QUAD,
      fragmentShader: /* glsl */`
        uniform sampler2D tDiffuse; uniform vec2 uSun; uniform float uOn, uAspect, uThr, uDensity, uDecay, uWeight; varying vec2 vUv;
        void main(){
          vec2 uv = vUv; vec2 d = (uv - uSun) * uDensity / float(TAPS);
          vec3 acc = vec3(0.0); float w = 1.0;
          for (int i = 0; i < TAPS; i++){
            uv -= d;
            vec3 s = min(texture2D(tDiffuse, uv).rgb, vec3(40.0));
            float l = dot(s, vec3(0.2126, 0.7152, 0.0722));
            acc += s * smoothstep(uThr, uThr * 3.0, l) * w; w *= uDecay;
          }
          float r = length((vUv - uSun) * vec2(uAspect, 1.0));
          gl_FragColor = vec4(acc * (uWeight / float(TAPS)) * uOn * exp(-r * 1.6), 1.0);
        }`,
    });
    this.uOcl = { tDiffuse: { value: null }, uSun: this.u.uSun, uAspect: this.u.uAspect };
    this.matOcl = new THREE.ShaderMaterial({
      uniforms: this.uOcl, depthTest: false, depthWrite: false,
      vertexShader: VS_QUAD,
      fragmentShader: /* glsl */`
        uniform sampler2D tDiffuse; uniform vec2 uSun; uniform float uAspect; varying vec2 vUv;
        void main(){ float acc = 0.0;
          for (int i = 0; i < 24; i++){ float fi = float(i); float a = fi * 2.39996; float rr = sqrt((fi + 0.5) / 24.0) * 0.0065;
            vec2 o = vec2(cos(a) / uAspect, sin(a)) * rr; vec3 s = texture2D(tDiffuse, clamp(uSun + o, 0.001, 0.999)).rgb;
            acc += min(dot(s, vec3(0.2126, 0.7152, 0.0722)), 40.0); }
          gl_FragColor = vec4(vec3(acc / 24.0), 1.0); }`,
    });
    this.quad = new FullScreenQuad(null);
  }
  setSize(w, h) { this.rt.setSize(Math.max(1, Math.round(w * this.escala)), Math.max(1, Math.round(h * this.escala))); }
  render(renderer, writeBuffer, readBuffer) {
    this.uOcl.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.rtOcl); this.quad.material = this.matOcl; this.quad.render(renderer);
    if (this.activo) {
      this.u.tDiffuse.value = readBuffer.texture;
      renderer.setRenderTarget(this.rt); this.quad.material = this.mat; this.quad.render(renderer);
    }
  }
  dispose() { this.rt.dispose(); this.rtOcl.dispose(); this.mat.dispose(); this.matOcl.dispose(); this.quad.dispose(); }
}

// El desenfoque de UnrealBloomPass corta la campana de Gauss muy pronto y los puntos brillantes (las estrellas) salen con
// un halo cuadrado. Con la campana más estrecha dentro del mismo núcleo, el halo queda redondo.
function redondearBloom(bloom) {
  for (const m of bloom.separableBlurMaterials || []) {
    const c = m.uniforms.gaussianCoefficients?.value, n = c?.length;
    if (!n) continue;
    const suma = (v) => v.reduce((s, x, i) => s + x * (i ? 2 : 1), 0);
    const antes = suma(c), sigma = n / 2.3;
    const nuevo = c.map((_, i) => Math.exp(-0.5 * (i * i) / (sigma * sigma)));
    const k = antes / suma(nuevo);
    m.uniforms.gaussianCoefficients.value = nuevo.map((x) => x * k);
  }
}

function pasoCine(rayos) {
  const paso = new ShaderPass({
    uniforms: {
      tDiffuse: { value: null }, tRays: { value: null }, tOcc: { value: null },
      uSun: { value: new THREE.Vector2(0.5, 0.5) }, uOn: { value: 0 }, uAspect: { value: 1 }, uTime: { value: 0 },
      uFlare: { value: 1 }, uRays: { value: rayos.activo ? 1 : 0 }, uExposure: { value: 0 }, uAberr: { value: 0.0022 }, uVig: { value: 0.42 },
      uGrain: { value: 0.014 }, uOccRef: { value: 11 }, uSunCol: { value: new THREE.Color(1.0, 0.86, 0.72) },
    },
    vertexShader: VS_QUAD,
    fragmentShader: /* glsl */`
      uniform sampler2D tDiffuse, tRays, tOcc; uniform vec2 uSun; uniform float uOn, uAspect, uTime, uFlare, uRays, uExposure, uAberr, uVig, uGrain, uOccRef; uniform vec3 uSunCol;
      varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float hexa(vec2 p){ p = abs(p); return max(p.x * 0.866025 + p.y * 0.5, p.y); }
      vec3 fantasma(vec2 uv, vec2 c, float rad, vec3 tinte, float hex){
        vec2 d = (uv - c) * vec2(uAspect, 1.0);
        float r = mix(length(d), hexa(d), hex);
        float disco = smoothstep(rad, rad * 0.78, r);
        float borde = smoothstep(rad * 0.6, rad, r) * disco;
        return tinte * (disco * 0.35 + borde * 0.65);
      }
      void main(){
        vec2 uv = vUv; vec2 cc = uv - 0.5;
        float r = length(cc * vec2(uAspect, 1.0));
        vec2 off = cc * uAberr * (0.4 + r);
        vec3 col = vec3(texture2D(tDiffuse, uv - off).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv + off).b);
        col += texture2D(tRays, uv).rgb * uRays;
        float occ = texture2D(tOcc, vec2(0.5)).r;
        float vis = smoothstep(0.06, 1.0, occ / uOccRef) * uOn * uFlare;
        if (vis > 0.001) {
          vec2 asp = vec2(uAspect, 1.0);
          vec2 d = (uv - uSun) * asp;
          float dl = length(d);
          vec3 f = vec3(0.0);
          // raya anamórfica
          f += vec3(0.55, 0.45, 1.0) * exp(-abs(d.y) * 240.0) * exp(-abs(d.x) * 1.7) * 0.5;
          f += vec3(0.6, 0.5, 1.0) * exp(-abs(d.y) * 55.0) * exp(-abs(d.x) * 4.5) * 0.1;
          // halo cromático alrededor de la estrella
          float hr = 0.34;
          f += vec3(exp(-pow((dl - hr) * 36.0, 2.0)), exp(-pow((dl - hr * 0.972) * 36.0, 2.0)), exp(-pow((dl - hr * 0.944) * 36.0, 2.0))) * 0.045;
          // fantasmas a lo largo del eje estrella → centro
          vec2 eje = vec2(1.0) - uSun;
          f += fantasma(uv, mix(uSun, eje, 0.30), 0.022, vec3(0.55, 0.35, 1.0), 1.0) * 0.18;
          f += fantasma(uv, mix(uSun, eje, 0.52), 0.05, vec3(0.3, 0.55, 1.0), 1.0) * 0.08;
          f += fantasma(uv, mix(uSun, eje, 0.78), 0.016, vec3(1.0, 0.55, 0.85), 0.0) * 0.22;
          f += fantasma(uv, mix(uSun, eje, 1.05), 0.085, vec3(0.45, 0.3, 0.95), 1.0) * 0.05;
          f += fantasma(uv, mix(uSun, eje, 1.3), 0.034, vec3(0.4, 0.9, 1.0), 0.0) * 0.1;
          f += fantasma(uv, mix(uSun, eje, -0.22), 0.03, vec3(1.0, 0.7, 0.4), 1.0) * 0.08;
          // velo de luz parásita
          f += vec3(0.016) * exp(-dl * 1.8);
          col += f * uSunCol * vis;
        }
        col *= 1.0 - uVig * smoothstep(0.42, 1.25, r);
        col *= uExposure;
        float g = h(uv * vec2(1931.7, 1213.3) + fract(uTime * 7.13));
        col += (g - 0.5) * uGrain * (0.35 + 0.65 * smoothstep(0.0, 0.6, dot(col, vec3(0.3333))));
        gl_FragColor = vec4(max(col, 0.0), 1.0);
      }`,
  });
  // ShaderPass clona los uniforms: las texturas de render target y el vector del sol hay que compartirlos a mano
  paso.uniforms.tRays.value = rayos.rt.texture;
  paso.uniforms.tOcc.value = rayos.rtOcl.texture;
  paso.uniforms.uSun.value = rayos.u.uSun.value;
  return paso;
}

// ============================================================ coreografía (posición de la nave y de la cámara en el tiempo)
function crearCoreografia(T) {
  const P = T.paso;
  const v = (t) => 9.0 + 8.5 * suave(16.5, 21.5, t);        // velocidad de la nave (u/s)
  const tabla = [], paso = 0.02;
  let z = 0;
  for (let t = 0; t <= 45; t += paso) { tabla.push(z); z += v(t + paso / 2) * paso; }
  const Z = (t) => { const f = clamp(t, 0, 44.99) / paso, i = Math.floor(f); return lerp(tabla[i], tabla[i + 1] ?? tabla[i], f - i); };
  const camMundo = curva3([
    [0, -3.6, -5.0, 41.0], [5, -3.4, -5.2, 31.0], [10, -3.25, -5.45, 20.8], [P, -3.2, -5.6, 12.0], [18, -3.1, -5.4, 4.6], [22, -3.0, -5.0, -3.4], [30, -2.8, -4.6, -19],
  ]);
  const zPaso = 12.0 - 1.0;
  const sx = curva1([[0, 0], [15, 0], [19, -0.6], [24, -3.5], [29, -4.2], [34, -3.2], [37, -3.0], [45, -3.0]]);
  const sy = curva1([[0, 0], [14, 0], [22, 1.2], [30, 1.8], [45, 1.8]]);
  const navePos = (t, out) => out.set(sx(t), sy(t), zPaso - (Z(t) - Z(P)));
  const naveRot = (t, out) => {
    const h = 0.05;
    const vx = (sx(t + h) - sx(t - h)) / (2 * h), vy = (sy(t + h) - sy(t - h)) / (2 * h);
    const ax = (sx(t + h) - 2 * sx(t) + sx(t - h)) / (h * h);
    const vel = v(t);
    return out.set(Math.atan2(vy, vel) * 0.8, Math.atan2(-vx, vel), clamp(-ax * 0.55, -0.22, 0.22) + Math.sin(t * 0.37) * 0.015, 'YXZ');
  };
  const objetivoMundo = curva3([[0, -10.0, -1.8, -10.0], [6, -9.0, -0.5, -22], [10.5, -6.5, 3.0, -28], [13.0, -3.0, 9.0, -20], [16, 0, 4, -30], [22, 0, 2, -60]]);

  // pose de la nave como matriz (para pasar de coordenadas de la nave a mundo)
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), uno = new THREE.Vector3(1, 1, 1);
  const matrizNave = (t, out = m4) => { navePos(t, p); naveRot(t, e); q.setFromEuler(e); return out.compose(p, q, uno); };

  const mirarNave = new THREE.Vector3(0, -0.4, -5.5);
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3(), inv = new THREE.Matrix4();
  // objetivo en mundo para las fases A/B (mezcla la curva libre con «mirar a la nave»)
  const objetivoAB = (t, out) => {
    objetivoMundo(t, out);
    const w = suave(12.4, 14.6, t);
    if (w > 0) { tmpA.copy(mirarNave).applyMatrix4(matrizNave(t)); out.lerp(tmpA, w); }
    return out;
  };
  // claves relativas a la nave (coordenadas locales: proa −Z, arriba +Y) para las fases C/D
  const relDe = (t, mundo) => { inv.copy(matrizNave(t)).invert(); return tmpB.copy(mundo).applyMatrix4(inv).toArray(); };
  const r17 = relDe(17, camMundo(17, new THREE.Vector3())), r19 = relDe(19, camMundo(19, new THREE.Vector3()));
  const o17 = relDe(17, objetivoAB(17, new THREE.Vector3())), o19 = relDe(19, objetivoAB(19, new THREE.Vector3()));
  const camRel = curva3([
    [17, ...r17], [19, ...r19],
    [23, -4.6, 2.2, 22], [26, -4.0, 2.8, 18.5], [29, -3.5, 4.6, 11.5], [31.5, -2.4, 4.0, 6.5],
    [33.4, -1.1, 3.1, 0.8], [35.2, -0.62, 1.6, -1.9], [36.5, -0.16, 1.0, -2.85], [37.6, 0, 0.8, -3.32],
  ]);
  const objRel = curva3([
    [17, ...o17], [19, ...o19],
    [23, -6.0, 1.6, -40], [26, -4.6, 1.6, -36], [29, -1.2, 0.5, -10], [31.5, 0, 0.5, -5.2],
    [33.4, 0, 0.6, -4.0], [35.2, 0, 0.62, -3.7], [36.5, 0, 0.48, -3.95], [37.6, 0, 0.3, -4.5],
  ]);
  const fov = curva1([[0, 46], [10, 48], [13.5, 56], [16.5, 52], [20, 44], [23, 40], [27, 42], [31, 48], [34.5, 54], [37.6, 66]]);
  const balanceo = curva1([[0, -2.0], [8, -0.8], [12.5, 0.5], [14.5, 2.5], [17, 0], [22, -1.2], [27, 0.6], [32, 0], [35.5, 2.5], [37.6, 5]]);
  const potencia = curva1([[0, 0.22], [15, 0.25], [19.5, 0.35], [20.6, 0.62], [24, 0.45], [30, 0.32], [37.6, 0.3]]);

  const mA = new THREE.Matrix4(), cA = new THREE.Vector3(), cB = new THREE.Vector3(), oA = new THREE.Vector3(), oB = new THREE.Vector3();
  return {
    navePos, naveRot, matrizNave, fov, potencia, velocidad: v,
    balanceo: (t) => THREE.MathUtils.degToRad(balanceo(t)),
    camara(t, pos, obj) {
      const w = suave(17, 21, t);
      if (w < 1) { camMundo(t, cA); objetivoAB(t, oA); }
      if (w > 0) {
        matrizNave(t, mA);
        camRel(t, cB).applyMatrix4(mA);
        objRel(t, oB).applyMatrix4(mA);
      }
      if (w <= 0) { pos.copy(cA); obj.copy(oA); }
      else if (w >= 1) { pos.copy(cB); obj.copy(oB); }
      else { pos.copy(cA).lerp(cB, w); obj.copy(oA).lerp(oB, w); }
    },
  };
}

// Nubes: caverna alrededor de la estrella, paredes a lo largo del camino, velos cerca de la cámara, estela de la nave y polvo oscuro.
function generarNubes(coreo, factor = 1) {
  const rnd = azar(4242);
  const out = [];
  const col = (r, g, b) => new THREE.Color(r, g, b);
  const PAL = [col(0.42, 0.16, 0.95), col(0.85, 0.2, 0.62), col(0.1, 0.52, 0.8), col(0.26, 0.22, 0.9), col(0.6, 0.16, 0.85)];
  const elige = () => PAL[Math.floor(rnd() * PAL.length)].clone();
  const mascara = (tipo) => {
    if (tipo === 'filamento') return [0.45, 0.38, 0.17, 0];
    if (tipo === 'remolino') return [0.25, 0, 0.75, 0];
    if (tipo === 'masa') return [0.35, 0, 0, 0.65];
    return [0.7, 0, 0.12, 0.18];
  };
  const tipos = ['nube', 'remolino', 'nube', 'filamento', 'masa'];
  const muestras = [];
  for (let t = 8; t <= 40; t += 0.5) muestras.push(coreo.navePos(t, new THREE.Vector3()));
  const lejosDeLaNave = (pos, size) => muestras.every((s) => s.distanceTo(pos) > size * 0.45 + 7);
  const push = (pos, size, c, thr, abs, tipo, brillo = 1, asp = 1) => {
    if (!lejosDeLaNave(pos, size * Math.max(1, asp * 0.8))) return false;
    out.push({ pos, size, col: c.multiplyScalar(brillo), thr, abs, seed: rnd(), spin: (rnd() - 0.5) * 0.01, rot: rnd() * 6.283, mask: mascara(tipo), asp });
    return true;
  };
  const n = (k) => Math.max(4, Math.round(k * factor));
  const perp = (dir) => { const a = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize(); const b = new THREE.Vector3().crossVectors(a, dir).normalize(); return [a, b]; };
  // 1) caverna luminosa alrededor de la estrella
  {
    const [a, b] = perp(SOL);
    const centro = new THREE.Vector3(-2, 0, -150);
    for (let i = 0; i < n(34); i++) {
      const ang = rnd() * 6.283, abre = THREE.MathUtils.degToRad(8 + rnd() * 34);
      const dir = SOL.clone().multiplyScalar(Math.cos(abre)).addScaledVector(a, Math.sin(abre) * Math.cos(ang)).addScaledVector(b, Math.sin(abre) * Math.sin(ang)).normalize();
      const dist = 700 + rnd() * 450;
      const cerca = 1 - abre / THREE.MathUtils.degToRad(40);
      const c = elige().lerp(col(1.0, 0.48, 0.58), 0.4 * cerca);
      push(centro.clone().addScaledVector(dir, dist), dist * (0.2 + rnd() * 0.24), c, 0.26 + rnd() * 0.12, 0.45, tipos[i % tipos.length], 0.6 + 0.55 * cerca, 1 + rnd() * 1.2);
    }
    // telón: masas enormes y tenues más allá de la caverna
    for (let i = 0; i < n(9); i++) {
      const ang = (i / 9) * 6.283 + rnd() * 0.5, abre = THREE.MathUtils.degToRad(16 + rnd() * 30);
      const dir = SOL.clone().multiplyScalar(Math.cos(abre)).addScaledVector(a, Math.sin(abre) * Math.cos(ang)).addScaledVector(b, Math.sin(abre) * Math.sin(ang)).normalize();
      push(centro.clone().addScaledVector(dir, 1500 + rnd() * 300), 650 + rnd() * 350, elige(), 0.24 + rnd() * 0.1, 0.35, rnd() < 0.5 ? 'masa' : 'remolino', 0.55, 1 + rnd() * 0.8);
    }
  }
  // 2) paredes a lo largo del camino
  for (let i = 0, intentos = 0; i < n(46) && intentos < 600; intentos++) {
    const z = 95 - rnd() * 520;
    const ang = rnd() * 6.283, rad = 30 + Math.pow(rnd(), 0.6) * 130;
    const pos = new THREE.Vector3(-2 + Math.cos(ang) * rad, -1 + Math.sin(ang) * rad * 0.8, z);
    const haciaSol = pos.clone().sub(new THREE.Vector3(-3, -5, 40)).normalize().dot(SOL);
    if (haciaSol > 0.975) continue;   // deja libre la línea de visión a la estrella
    if (push(pos, 34 + rnd() * 86, elige(), 0.34 + rnd() * 0.16, 0.4 + rnd() * 0.22, tipos[Math.floor(rnd() * tipos.length)], 0.45 + rnd() * 0.45, 1 + rnd() * 1.5)) i++;
  }
  // 3) velos cerca de la cámara al principio (paralaje suave)
  for (let i = 0; i < n(10); i++) {
    const z = 48 - rnd() * 52, ang = rnd() * 6.283, rad = 7 + rnd() * 12;
    push(new THREE.Vector3(-3.4 + Math.cos(ang) * rad, -5.2 + Math.sin(ang) * rad * 0.7, z), 14 + rnd() * 14, elige(), 0.46 + rnd() * 0.1, 0.3, 'filamento', 0.4, 1.6 + rnd() * 1.6);
  }
  // 4) estela: jirones junto a la ruta de la nave en la persecución
  for (let i = 0, intentos = 0; i < n(16) && intentos < 300; intentos++) {
    const t = 18 + rnd() * 20;
    const p = coreo.navePos(t, new THREE.Vector3());
    const ang = rnd() * 6.283, rad = 10 + rnd() * 24;
    if (push(p.add(new THREE.Vector3(Math.cos(ang) * rad, Math.sin(ang) * rad * 0.7, -rnd() * 30)), 16 + rnd() * 24, elige(), 0.44 + rnd() * 0.1, 0.35, rnd() < 0.6 ? 'filamento' : 'remolino', 0.55, 1.4 + rnd() * 1.8)) i++;
  }
  // 5) polvo oscuro (contraste)
  for (let i = 0, intentos = 0; i < n(12) && intentos < 300; intentos++) {
    const z = 60 - rnd() * 460, ang = rnd() * 6.283, rad = 40 + rnd() * 90;
    const pos = new THREE.Vector3(-2 + Math.cos(ang) * rad, -1 + Math.sin(ang) * rad * 0.8, z);
    if (pos.clone().sub(new THREE.Vector3(-3, -5, 40)).normalize().dot(SOL) > 0.9) continue;
    if (push(pos, 50 + rnd() * 80, col(0.035, 0.015, 0.07), 0.3 + rnd() * 0.1, 0.62, 'masa', 1, 1 + rnd())) i++;
  }
  return out;
}

// ============================================================ capa de interfaz (textos, logo, botones, bandas)
const CSS = `
.mki{position:absolute;inset:0;z-index:var(--mki-z,30);overflow:hidden;pointer-events:none;color:#f1ecff;-webkit-font-smoothing:antialiased;
  font-family:var(--mki-body);--mki-banda:0px;
  --mki-display:"Orbitron","Exo 2",system-ui,sans-serif;--mki-body:"Exo 2",system-ui,sans-serif;--mki-mono:"JetBrains Mono",ui-monospace,Consolas,monospace;
  --mki-lila:#b59bff;--mki-cian:#7fd6ff;--mki-tenue:#b3a8dc}
.mki.mki-fijo{position:fixed}
.mki *{box-sizing:border-box}
.mki-banda{position:absolute;left:0;right:0;height:0;background:#000;transition:height 2.4s cubic-bezier(.6,0,.2,1)}
.mki-banda.arriba{top:0}.mki-banda.abajo{bottom:0}
.mki.mki-cine .mki-banda{height:var(--mki-banda)}
.mki-tarjeta{position:absolute;left:50%;bottom:calc(var(--mki-banda) + 10vh);width:min(900px,88vw);transform:translate(-50%,10px);text-align:center;
  transition:transform 2.2s cubic-bezier(.2,.6,.2,1)}
.mki-tarjeta.mki-on{transform:translate(-50%,0)}
.mki-tarjeta::before{content:"";position:absolute;inset:-34px -60px;z-index:-1;
  background:radial-gradient(closest-side,rgba(7,5,15,.55),rgba(7,5,15,.28) 55%,transparent);pointer-events:none;opacity:0;transition:opacity 1.5s ease}
.mki-tarjeta.mki-on::before{opacity:1}
.mki-tarjeta.mki-izq{left:max(6vw,24px);transform:translate(0,10px);text-align:left;width:min(560px,80vw)}
.mki-tarjeta.mki-izq.mki-on{transform:translate(0,0)}
.mki-tarjeta.mki-sale{transform:translate(-50%,10px)}.mki-tarjeta.mki-izq.mki-sale{transform:translate(0,10px)}.mki-tarjeta.mki-sale::before{opacity:0}
/* Los textos entran y salen como al enfocar, pero sin animar filter:blur(): cada tamaño de desenfoque es otro programa que Chrome compila con la película en marcha.
   Son dos copias quietas, una borrosa y otra nítida, y solo cambia su opacidad. Las curvas imitan el desenfoque de verdad, comparado imagen a imagen. */
.mki-foco{position:relative}
.mki-foco span,.mki-foco::after{opacity:0;animation:1.5s linear both}
.mki-foco::after{content:attr(data-t);position:absolute;inset:0;color:transparent;text-shadow:0 0 7px var(--mki-luz,#f1ecff)}
.mki-on .mki-foco span{animation-name:mki-nitido}.mki-on .mki-foco::after{animation-name:mki-borroso}
.mki-sale .mki-foco span{animation-name:mki-nitido-va}.mki-sale .mki-foco::after{animation-name:mki-borroso-va}
@keyframes mki-nitido{0%,25%{opacity:0}30%{opacity:.07}40%{opacity:.28}50%{opacity:.56}60%{opacity:.77}70%{opacity:.9}80%{opacity:.96}to{opacity:1}}
@keyframes mki-borroso{0%,to{opacity:0}10%{opacity:.07}20%{opacity:.27}30%{opacity:.5}40%{opacity:.63}50%{opacity:.58}60%{opacity:.44}70%{opacity:.12}80%{opacity:.03}}
@keyframes mki-nitido-va{0%{opacity:1}5%{opacity:.95}10%{opacity:.8}20%{opacity:.32}30%{opacity:.06}38%,to{opacity:0}}
@keyframes mki-borroso-va{0%,85%,to{opacity:0}5%{opacity:.06}10%{opacity:.35}20%{opacity:.62}30%{opacity:.49}40%{opacity:.31}50%{opacity:.19}60%{opacity:.1}70%{opacity:.05}}
.mki-eb{--mki-luz:#d9cffa;font:500 11px/1.4 var(--mki-mono);letter-spacing:.34em;text-transform:uppercase;color:#d9cffa;margin-bottom:14px;text-shadow:0 0 3px rgba(7,5,15,.95),0 0 12px rgba(7,5,15,.9);text-wrap:balance}
.mki-tarjeta p{margin:0;font:300 clamp(19px,2.35vw,32px)/1.38 var(--mki-body);letter-spacing:.02em;text-wrap:balance;
  text-shadow:0 1px 2px rgba(0,0,0,.65),0 0 26px rgba(7,5,15,.9),0 0 46px rgba(110,70,230,.25)}
.mki-logo{position:absolute;left:50%;top:calc(var(--mki-banda) + 13vh);transform:translateX(-50%);width:min(1200px,94vw);text-align:center;
  opacity:0;transition:opacity 1.6s ease}
.mki-logo.mki-on{opacity:1}
.mki-logo::before{content:"";position:absolute;inset:-12% -6%;z-index:-1;pointer-events:none;
  background:radial-gradient(closest-side,rgba(7,5,15,.5),rgba(7,5,15,.22) 60%,transparent)}
.mki-logo.mki-sale{opacity:0}
.mki-logo-eb{font:500 clamp(10px,1vw,12px)/1 var(--mki-mono);letter-spacing:.5em;text-transform:uppercase;color:#efe8ff;opacity:0;
  transition:opacity 1.2s ease 1.6s;margin-bottom:clamp(14px,2vh,22px);text-shadow:0 0 3px rgba(7,5,15,.95),0 0 12px rgba(7,5,15,.85)}
.mki-logo.mki-on .mki-logo-eb{opacity:1}
.mki-nombre{position:relative;margin:0;font:700 clamp(25px,6.4vw,100px)/1.05 var(--mki-display);letter-spacing:.5em;white-space:nowrap;
  margin-right:-.18em;transition:letter-spacing 5.5s cubic-bezier(.12,.7,.2,1)}
.mki-logo.mki-on .mki-nombre{letter-spacing:.18em}
.mki-nombre .mki-l{position:relative;display:inline-block;color:#f3efff;transform:translateY(.1em) scale(1.06)}
.mki-l span,.mki-l::after{opacity:0;animation:1.7s linear calc(var(--i) * 75ms) both}
.mki-l span{text-shadow:0 0 18px rgba(181,155,255,.75),0 0 54px rgba(120,80,255,.55),0 0 2px rgba(255,255,255,.8)}
.mki-l::after{content:attr(data-t);position:absolute;left:0;top:0;color:transparent;text-shadow:0 0 16px #f3efff}
.mki-logo.mki-on .mki-nombre .mki-l{animation:mki-letra 1.7s cubic-bezier(.2,.7,.2,1) calc(var(--i) * 75ms) both}
.mki-logo.mki-on .mki-l span{animation-name:mki-letra-nitida}.mki-logo.mki-on .mki-l::after{animation-name:mki-letra-borrosa}
@keyframes mki-letra{to{transform:none}}
@keyframes mki-letra-nitida{0%,12%{opacity:0}20%{opacity:.2}25%{opacity:.42}30%{opacity:.6}35%{opacity:.71}40%{opacity:.8}50%{opacity:.9}60%{opacity:.96}to{opacity:1}}
@keyframes mki-letra-borrosa{0%,62%,to{opacity:0}5%{opacity:.2}10%{opacity:.45}15%{opacity:.65}20%{opacity:.72}25%{opacity:.62}30%{opacity:.49}35%{opacity:.42}40%{opacity:.29}50%{opacity:.16}}
.mki-nombre .mki-brillo{position:absolute;inset:0;color:transparent;pointer-events:none;white-space:nowrap;letter-spacing:inherit;
  background:linear-gradient(104deg,transparent 42%,rgba(255,255,255,.95) 50%,transparent 58%) no-repeat;background-size:250% 100%;background-position:130% 0;
  -webkit-background-clip:text;background-clip:text}
.mki-logo.mki-on .mki-nombre .mki-brillo{animation:mki-barrido 2.6s cubic-bezier(.4,0,.2,1) 1.5s both}
@keyframes mki-barrido{to{background-position:-30% 0}}
.mki-logo-pie{display:flex;align-items:center;justify-content:center;gap:16px;margin-top:clamp(14px,2.2vh,24px);opacity:0;transition:opacity 1.4s ease 2.3s}
.mki-logo.mki-on .mki-logo-pie{opacity:1}
.mki-logo-pie i{height:1px;width:min(120px,14vw);background:linear-gradient(90deg,transparent,rgba(127,214,255,.7))}
.mki-logo-pie i:last-child{transform:scaleX(-1)}
.mki-logo-pie span{font:500 clamp(13px,1.45vw,19px)/1 var(--mki-mono);letter-spacing:.42em;margin-right:-.42em;color:#e2f7ff;text-shadow:0 0 3px rgba(7,5,15,.95),0 0 10px rgba(7,5,15,.8),0 0 18px rgba(127,214,255,.7)}
.mki-ui{position:absolute;right:max(14px,env(safe-area-inset-right,0px));bottom:max(calc((var(--mki-banda) - 36px) / 2),calc(14px + env(safe-area-inset-bottom,0px)));
  display:flex;gap:8px;pointer-events:none;opacity:0;transition:opacity .8s ease}
.mki-ui.mki-on{opacity:1;pointer-events:auto}
.mki.mki-quieto .mki-ui.mki-on:not(:focus-within){opacity:.34}
.mki-btn{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 14px;border-radius:999px;
  font:600 12px/1 var(--mki-mono);letter-spacing:.08em;color:#e9e2ff;background:rgba(18,12,36,.55);border:1px solid rgba(181,155,255,.3);
  transition:background .25s,border-color .25s,color .25s}
.mki-btn:hover{background:rgba(70,45,140,.6);border-color:rgba(181,155,255,.6)}
.mki-btn:focus-visible{outline:2px solid var(--mki-cian);outline-offset:2px}
.mki-btn kbd{font:500 10px/1 var(--mki-mono);padding:3px 5px;border:1px solid rgba(181,155,255,.45);border-radius:4px;color:var(--mki-tenue)}
.mki-btn.mki-pide{border-color:var(--mki-cian);color:#dff6ff;animation:mki-pide 1.6s ease-in-out infinite}
@keyframes mki-pide{50%{box-shadow:0 0 18px rgba(127,214,255,.55)}}
.mki-tactil .mki-btn kbd{display:none}
.mki-fundido{position:fixed;inset:0;z-index:var(--mki-zf,80);pointer-events:none;opacity:1;background:var(--mki-color,#07050f)}
.mki-instante,.mki-instante *,.mki-instante *::before,.mki-instante *::after{transition:none!important;animation-duration:1ms!important;animation-delay:0s!important}
@media (max-width:640px){.mki-tarjeta.mki-izq{left:50%;transform:translate(-50%,10px);text-align:center;width:88vw}.mki-tarjeta.mki-izq.mki-on{transform:translate(-50%,0)}
  .mki-tarjeta{bottom:calc(var(--mki-banda) + 76px)}.mki-logo-eb{letter-spacing:.3em}
  .mki-nombre{font-size:8vw;letter-spacing:.32em}.mki-logo.mki-on .mki-nombre{letter-spacing:.16em}}
@media (prefers-reduced-motion:reduce){.mki-tarjeta,.mki-tarjeta::before,.mki-logo,.mki-nombre{transition-duration:.6s}.mki-foco span,.mki-foco::after{animation-duration:.6s}.mki-nombre .mki-l{transform:none}.mki-l::after{display:none}}
`;

function cargarFuentes() {
  if (!document.querySelector('link[data-mki-fuentes]') && !document.querySelector('link[href*="family=Orbitron"]')) {
    const l = document.createElement('link');
    l.rel = 'stylesheet'; l.dataset.mkiFuentes = '1';
    l.href = 'https://fonts.googleapis.com/css2?family=Orbitron:wght@500;700&family=Exo+2:wght@300;400;600&family=JetBrains+Mono:wght@400;500;600&display=swap';
    document.head.appendChild(l);
  }
  if (!document.fonts?.load) return Promise.resolve();
  const todas = Promise.all(['700 64px Orbitron', '300 24px "Exo 2"', '500 12px "JetBrains Mono"'].map((f) => document.fonts.load(f).catch(() => null)));
  return Promise.race([todas, new Promise((r) => setTimeout(r, 2500))]);
}

function crearCapa(contenedor, txt, { saltar, zIndex, color, tactil, corta }) {
  if (!document.querySelector('style[data-mki]')) { const s = document.createElement('style'); s.dataset.mki = '1'; s.textContent = CSS; document.head.appendChild(s); }
  const raiz = document.createElement('div');
  raiz.className = 'mki' + (contenedor === document.body ? ' mki-fijo' : '') + (tactil ? ' mki-tactil' : '');
  raiz.setAttribute('role', 'region');
  raiz.setAttribute('aria-label', txt('intro.aria'));
  if (zIndex != null) raiz.style.setProperty('--mki-z', String(zIndex));
  const letras = [...txt('intro.logo').toUpperCase()].map((ch, i) => (ch = ch === ' ' ? '&nbsp;' : ch.replace(/[<>&"]/g, ''), `<span class="mki-l" style="--i:${i}" data-t="${ch}"><span>${ch}</span></span>`)).join('');
  raiz.innerHTML = `
    <div class="mki-banda arriba"></div><div class="mki-banda abajo"></div>
    <div class="mki-tarjeta" data-k="tarjeta1" aria-hidden="true"><div class="mki-eb mki-foco" data-k="fecha"></div><p class="mki-foco" data-k="t1"></p></div>
    ${corta ? '' : '<div class="mki-tarjeta" data-k="tarjeta2" aria-hidden="true"><p class="mki-foco" data-k="t2"></p></div>'}
    ${corta ? '' : '<div class="mki-tarjeta mki-izq" data-k="tarjeta3" aria-hidden="true"><p class="mki-foco" data-k="t3"></p></div>'}
    <div class="mki-logo" data-k="logo" aria-hidden="true">
      <div class="mki-logo-eb" data-k="logoEb"></div>
      <h1 class="mki-nombre" data-k="nombre"><span aria-hidden="true">${letras}</span><span class="mki-brillo" aria-hidden="true" data-k="brillo"></span></h1>
      <div class="mki-logo-pie"><i></i><span data-k="url"></span><i></i></div>
    </div>
    <div class="mki-tarjeta" data-k="tarjeta4" aria-hidden="true"><p class="mki-foco" data-k="t4"></p></div>
    <div class="mki-ui" data-k="ui">
      <button type="button" class="mki-btn" data-k="snd" aria-pressed="true"></button>
      ${saltar ? '<button type="button" class="mki-btn" data-k="saltar"></button>' : ''}
    </div>`;
  const $ = (k) => raiz.querySelector(`[data-k="${k}"]`);
  const fecha = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
  const enfoca = (k, t) => { const e = $(k); if (e) e.dataset.t = e.appendChild(document.createElement('span')).textContent = t; };
  enfoca('fecha', txt('intro.bitacora', { fecha }));
  for (const k of ['t1', 't2', 't3', 't4']) enfoca(k, txt('intro.' + k));
  $('logoEb').textContent = txt('intro.logo.eb');
  $('url').textContent = txt('intro.url');
  $('brillo').textContent = txt('intro.logo').toUpperCase();
  $('nombre').setAttribute('aria-label', txt('intro.logo'));
  if (saltar) $('saltar').innerHTML = `${txt('intro.saltar')} <kbd>Esc</kbd>`;
  // anuncio accesible de cada texto (las tarjetas animadas van ocultas al lector)
  const vivo = document.createElement('div');
  vivo.setAttribute('aria-live', 'polite');
  vivo.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap';
  raiz.appendChild(vivo);
  const fundido = document.createElement('div');
  fundido.className = 'mki-fundido';
  fundido.style.setProperty('--mki-color', color);
  let montada = false;
  // la capa no se monta hasta que arranca (para no tapar nada mientras se prepara)
  const montar = (opaco) => {
    if (montada) return;
    montada = true;
    fundido.style.transition = 'none';
    fundido.style.opacity = opaco ? '1' : '0';
    contenedor.appendChild(raiz);
    document.body.appendChild(fundido);
  };
  return { raiz, $, vivo, fundido, montar, get montada() { return montada; } };
}

// ============================================================ calidad
// dpr: densidad máxima · min: densidad mínima (en alta se pinta algo más grande y se reduce: los bordes brillantes salen limpios)
// pixeles: tope de superficie, para monitores 4K
const CALIDADES = {
  alta: { dpr: 2, min: 1.4, pixeles: 3.7e6, bloom: true, rayos: 40, escalaRayos: 0.5, nubes: 1, polvo: 1600, estrellas: 22000, aa: true, entorno: true, grano: 0.014 },
  media: { dpr: 1.5, min: 1, pixeles: 2.1e6, bloom: true, rayos: 28, escalaRayos: 0.4, nubes: 0.72, polvo: 1100, estrellas: 14000, aa: true, entorno: true, grano: 0.012 },
  baja: { dpr: 1, min: 1, pixeles: 1.1e6, bloom: false, rayos: 0, escalaRayos: 0.33, nubes: 0.5, polvo: 600, estrellas: 8000, aa: false, entorno: false, grano: 0 },
};
function detectarCalidad(pedida) {
  if (CALIDADES[pedida]) return pedida;
  const M = window.Malkevnia;
  const deNave = typeof M?.calidad === 'function' ? M.calidad() : null;
  if (CALIDADES[deNave]) return deNave;
  const tactil = matchMedia?.('(pointer: coarse)').matches;
  const memoria = navigator.deviceMemory || 8, nucleos = navigator.hardwareConcurrency || 4;
  if (tactil && (memoria <= 3 || nucleos <= 4)) return 'baja';
  if (tactil || nucleos <= 4) return 'media';
  return 'alta';
}

// ============================================================ playIntro
/**
 * playIntro(canvas, opciones) → controlador
 * opciones:
 *  onFinished({ saltada })  se llama con la pantalla cubierta por el fundido; si devuelve una promesa, se espera antes de destapar.
 *  onProgress(p, texto)     progreso de la preparación (0..1). onStart(), onCue(nombre)
 *  container                dónde va la capa de textos y botones (por defecto canvas.parentElement)
 *  autoplay = true          false: prepara y espera a start() (llámalo dentro de un clic para que suene)
 *  audio = true             false sin música; { context, destino, volumen } para usar el audio compartido de la nave; o una función
 *                           (async) que devuelve una de esas cosas: se llama al arrancar, por si el contexto compartido nace con ese clic
 *  sonido                   interruptor externo para el botón «Sonido»: { on, alternar(), alCambiar(fn) → quitar() }
 *  calidad = 'auto'         'alta' | 'media' | 'baja' (la nave unificada: M.calidad())
 *  nave                     URL de ship.js o función createShip(THREE). Por defecto ../../universo-3d/ship.js
 *  colorFundido = '#07050f' color del fundido final (el del puente)  ·  fundidoSalida = 1100 (ms)
 *  saltar = true            botón «Saltar intro» (y Esc / Intro / espacio)
 *  movimientoReducido       por defecto según prefers-reduced-motion (versión corta y quieta)
 *  i18n                     { t(clave, porDefecto, vars) } (por defecto window.Malkevnia?.i18n)
 *  zIndex = 30              capa de los modos a pantalla completa (contrato de la nave)
 *  escala                   fija la escala de resolución (0,5 a 1) y quita el ajuste automático (capturas)
 *  renderer                 WebGLRenderer a compartir (no se libera al salir). Sin él, crea uno propio y lo libera.
 */
export function playIntro(canvas, opciones = {}) {
  const o = { autoplay: true, audio: true, calidad: 'auto', saltar: true, colorFundido: '#07050f', fundidoSalida: 1100, zIndex: 30, ...opciones };
  if (!canvas) throw new Error('playIntro: falta el canvas');
  const reducido = o.movimientoReducido ?? (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } })();
  const TT = reducido ? TIEMPOS_CORTOS : TIEMPOS;
  const calidad = detectarCalidad(o.calidad);
  const Q = CALIDADES[calidad];
  const conocida = calidad === 'alta' && o.calidad === 'alta';   // la nave ha reconocido la tarjeta y le sobra: no hace falta cronometrarla
  const i18n = o.i18n || window.Malkevnia?.i18n;
  const txt = (k, vars) => {
    let s = TEXTOS[k] ?? k;
    if (o.textos?.[k] != null) s = o.textos[k];
    else if (i18n?.t) { try { s = i18n.t(k, s, vars) ?? s; } catch { /* nada */ } }
    if (vars) s = s.replace(/\{(\w+)\}/g, (_, n) => vars[n] ?? '');
    return s;
  };
  const tactil = (() => { try { return matchMedia('(pointer: coarse)').matches; } catch { return false; } })();
  const contenedor = o.container || canvas.parentElement || document.body;
  if (contenedor !== document.body && getComputedStyle(contenedor).position === 'static') contenedor.style.position = 'relative';

  let estado = 'preparando';
  let resolverFin, resolverListo, rechazarListo;
  const finished = new Promise((r) => { resolverFin = r; });
  const ready = new Promise((r, j) => { resolverListo = r; rechazarListo = j; });
  ready.catch(() => {});
  let pedirInicio = false, pedirSalto = false;
  const progreso = (p, t) => { try { o.onProgress?.(p, t); } catch (e) { console.error(e); } };

  // ---- estado de la escena
  let renderer = null, propio = false, composer = null, rayos = null, cine = null, bloom = null, fxaa = null;
  let escena = null, camara = null, fondo = null, camFondo = null, cielo = null, nebulosa = null, polvo = null, nave = null, sol = null, entorno = null, texNubes = null;
  let capa = null, musica = null, coreo = null, ro = null;
  let raf = 0, tAnterior = 0, T = 0, pausado = false, saliendo = false, enSalto = false, ultimoCue = '', terminado = false;
  let escalaRes = 1, techoRes = 1, subida = 0, costePlano = 0, muestrasFrame = 0, sumaFrame = 0, atraso = 0, tMueve = 0, offSonido = null;
  const estadoRenderer = {};
  const vPos = new THREE.Vector3(), vObj = new THREE.Vector3(), vTmp = new THREE.Vector3(), vMotor = new THREE.Vector3(0, 0, 6.2), eNave = new THREE.Euler();

  // ---- capa de interfaz
  capa = crearCapa(contenedor, txt, { saltar: o.saltar, zIndex: o.zIndex, color: o.colorFundido, tactil, corta: reducido });
  if (o.autoplay) capa.montar(true);   // con autoplay, el fundido tapa la preparación
  const botonSonido = capa.$('snd');
  const botonSaltar = capa.$('saltar');
  const pintaSonido = () => {
    if (!botonSonido) return;
    if (o.sonido) {   // manda el interruptor de fuera (la nave unificada tiene uno solo para todo)
      const on = !!o.sonido.on;
      botonSonido.textContent = txt(on ? 'intro.sonido.si' : 'intro.sonido.no');
      botonSonido.setAttribute('aria-pressed', String(on));
      return;
    }
    const suena = musica && !musica.muted && musica.running;
    botonSonido.textContent = !musica ? txt('intro.sonido.no') : (!musica.running ? txt('intro.sonido.activar') : (musica.muted ? txt('intro.sonido.no') : txt('intro.sonido.si')));
    botonSonido.setAttribute('aria-pressed', String(!!suena));
    botonSonido.classList.toggle('mki-pide', !!musica && !musica.running);
    botonSonido.hidden = o.audio === false;
  };
  botonSonido?.addEventListener('click', () => {
    if (o.sonido) { o.sonido.alternar?.(); pintaSonido(); return; }
    if (!musica) return;
    if (!musica.running) { musica.unlock().then((ok) => { if (ok) { musica.setMuted(false); musica.start(T); } pintaSonido(); }); return; }
    musica.setMuted(!musica.muted); pintaSonido();
  });
  botonSaltar?.addEventListener('click', () => api.skip());

  // Música: con el contexto propio se crea al preparar; con `audio` como función, al arrancar (y entra a tiempo aunque llegue tarde).
  async function ponerMusica() {
    if (musica || o.audio === false) return;
    let cfg = o.audio;
    if (typeof cfg === 'function') { try { cfg = await cfg(); } catch (e) { console.warn('[intro] audio', e); cfg = null; } }
    if (!cfg || musica || terminado || saliendo) return;
    if (cfg === true) cfg = {};
    try { musica = crearPartitura({ context: cfg.context || cfg.contexto, destino: cfg.destino || cfg.destination, volumen: cfg.volumen, corta: reducido }); }
    catch (e) { console.warn('[intro] sin música', e); musica = null; }
  }

  // Mientras se ve, ninguna otra parte de la página se entera de las teclas (se escucha en la fase de captura).
  const teclas = (ev) => {
    if (estado !== 'reproduciendo' && estado !== 'saliendo') return;
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    ev.stopImmediatePropagation();
    const enBoton = ev.target instanceof HTMLButtonElement && capa.raiz.contains(ev.target);
    if (ev.repeat || !o.saltar || estado !== 'reproduciendo') return;
    if (ev.key === 'Escape' || (!enBoton && (ev.key === 'Enter' || ev.key === ' '))) { ev.preventDefault(); api.skip(); }
  };
  // botones y puntero se apartan si no se toca nada
  const mueve = () => { tMueve = T; capa.raiz.classList.remove('mki-quieto'); canvas.style.cursor = ''; };
  const visibilidad = () => {
    if (estado !== 'reproduciendo') return;
    if (document.hidden) { pausado = true; musica?.pause(); }
    else if (pausado) { pausado = false; tAnterior = performance.now(); if (musica?.running) musica.start(T); }
  };

  // ---- tamaño y letterbox
  function medir() {
    const w = Math.max(1, canvas.clientWidth || contenedor.clientWidth || innerWidth);
    const h = Math.max(1, canvas.clientHeight || contenedor.clientHeight || innerHeight);
    return { w, h };
  }
  const densidad = (w, h) => Math.min(Math.max(window.devicePixelRatio || 1, Q.min), Q.dpr, Math.sqrt(Q.pixeles / (w * h)));
  function redimensionar() {
    const { w, h } = medir();
    if (renderer) {
      const dpr = densidad(w, h) * escalaRes;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
      composer?.setPixelRatio(dpr);
      composer?.setSize(w, h);
      if (cine) cine.uniforms.uAspect.value = w / h;
      if (rayos) rayos.u.uAspect.value = w / h;
      if (polvo) polvo.u.uPx.value = dpr;
      bloom?.resolution?.set(w, h);
      fxaa?.uniforms.resolution.value.set(1 / (w * dpr), 1 / (h * dpr));
    }
    if (camara) camara.aspect = w / h;
    const ratio = w / h;
    const banda = ratio > 1.15 ? Math.min(h * 0.11, Math.max(0, (h - w / 2.39) / 2)) : 0;
    capa.raiz.style.setProperty('--mki-banda', `${Math.round(banda)}px`);
  }
  /** Pide a la tarjeta gráfica los programas de lo que pintaría `dibujar`, sin pintar nada ni esperarla. */
  const sujetos = [];
  function pedirProgramas(dibujar) {
    const pintar = renderer.render;
    renderer.render = (cosa, cam) => {
      // PMREMGenerator tira su material de fondo al acabar, y se llevaría el programa recién pedido: una copia lo sujeta hasta que haga falta
      if (cosa.material?.name === 'PMREM.Background') { cosa = new THREE.Mesh(cosa.geometry, cosa.material.clone()); sujetos.push(cosa.material); }
      renderer.compile(cosa, cam);
    };
    try { dibujar(); } finally { renderer.render = pintar; }
  }
  /** Se cumple cuando la tarjeta tiene hechos todos los programas pedidos. Usar uno antes de tiempo para la página hasta que los acabe todos. */
  const programasHechos = (tope = 30000) => new Promise((r) => {
    const fin = performance.now() + tope;
    (function mira() { if (terminado || performance.now() > fin || renderer.info.programs.every((p) => p.isReady())) r(); else setTimeout(mira, 20); })();
  });
  /** Se cumple cuando la tarjeta ha acabado todo lo que se le ha mandado, sin parar la página mientras. Da los ms que ha tardado. */
  async function tarjetaAlDia({ fino = false } = {}) {
    const gl = renderer.getContext(), t0 = performance.now(), aviso = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!aviso) return 0;
    gl.flush();
    do await (fino ? respiro() : new Promise((r) => setTimeout(r, 5))); while (!terminado && performance.now() - t0 < 5000 && gl.clientWaitSync(aviso, 0, 0) === gl.TIMEOUT_EXPIRED);
    if (!terminado) gl.deleteSync(aviso);
    return performance.now() - t0;
  }
  // Cronometra un plano pesado ya compilado y, si no llega a 60 fps, empieza con menos resolución. Así no se ven tirones mientras el
  // ajuste continuo del bucle encuentra su sitio. Una tarjeta potente que está en reposo va despacio y engaña, así que si la nave ya
  // la ha reconocido no se cronometra.
  async function ajustarResolucion() {
    if (o.escala) { escalaRes = o.escala; redimensionar(); return; }
    if (conocida) return;
    let ms = Infinity;
    for (let i = 0; i < 3 && (i < 2 || ms < 60); i++) {
      await tarjetaAlDia(); if (terminado) return;
      composer.render();
      ms = Math.min(ms, await tarjetaAlDia({ fino: true })); if (terminado) return;
    }
    costePlano = ms;
    if (ms > 12) { escalaRes = clamp(Math.sqrt(12 / ms), 0.5, 1); redimensionar(); }
  }
  // FOV vertical que mantiene el encuadre horizontal en pantallas estrechas
  const fovPara = (vfov, aspecto) => {
    const ref = 16 / 9;
    if (aspecto >= ref) return vfov;
    const h = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(vfov) / 2) * ref);
    const ajustado = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(h / 2) / aspecto));
    return Math.min(lerp(vfov, ajustado, 0.7), 88);
  };

  // ---- preparación
  async function preparar() {
    progreso(0.02, 'Cargando tipografías…');
    await cargarFuentes();
    progreso(0.08, 'Encendiendo el proyector…');
    await esperaFrame();
    try {
      if (o.renderer) {
        renderer = o.renderer; propio = false;
        Object.assign(estadoRenderer, { tm: renderer.toneMapping, exp: renderer.toneMappingExposure, cs: renderer.outputColorSpace, pr: renderer.getPixelRatio(), auto: renderer.autoClear, size: renderer.getSize(new THREE.Vector2()) });
      } else {
        renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
        propio = true;
      }
    } catch (e) {
      console.warn('[intro] sin WebGL: versión solo texto', e);
      return 'sin-webgl';
    }
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 1);
    const { w, h } = medir();
    escena = new THREE.Scene();
    camara = new THREE.PerspectiveCamera(46, w / h, 0.05, 6000);
    fondo = new THREE.Scene();
    camFondo = new THREE.PerspectiveCamera(46, w / h, 1, 3000);
    coreo = crearCoreografia(TIEMPOS);

    progreso(0.16, 'Pintando la nebulosa…');
    await esperaFrame();
    cielo = construirCielo({ estrellas: Q.estrellas, dpr: Math.min(window.devicePixelRatio || 1, Q.dpr) });
    fondo.add(cielo.grupo);

    progreso(0.26, 'Condensando las nubes…');
    await esperaFrame();
    texNubes = texturaNubes(renderer, calidad === 'baja' ? 256 : 512);
    nebulosa = crearNebulosa({ textura: texNubes.texture, puffs: generarNubes(coreo, Q.nubes) });
    escena.add(nebulosa.mesh);
    polvo = crearPolvo(Q.polvo);
    escena.add(polvo.object);

    // luces: la estrella, el relleno de la nebulosa y un contraluz violeta
    sol = new THREE.DirectionalLight(0xfff0e2, 3.0);
    escena.add(sol, sol.target);
    escena.add(new THREE.HemisphereLight(0x8a74ff, 0x2a0f3a, Q.entorno ? 0.55 : 1.7));   // en baja no hay mapa de entorno: más relleno
    const contra = new THREE.DirectionalLight(0x8a5cff, Q.entorno ? 0.9 : 1.8);
    contra.position.set(0.7, -0.35, 0.6);
    escena.add(contra);

    progreso(0.36, 'Llamando a La Malkevnia…');
    await esperaFrame();
    nave = await cargarNave(o.nave);
    escena.add(nave.object);
    if (terminado) return 'ok';
    progreso(0.7, 'Puliendo el casco…');
    await esperaFrame();

    // El mapa de entorno sale de pintar el cielo. Hasta entonces va un hueco con su misma forma, para que los programas del casco ya cuenten con él.
    const pm = Q.entorno ? new THREE.PMREMGenerator(renderer) : null;
    const hornear = () => {
      cielo.brillo.lookAt(0, 0, 0); cielo.uSol.uI.value = 0.2;
      try { return pm.fromScene(fondo, 0, 1, 3000); } finally { cielo.uSol.uI.value = 0.72; }
    };
    if (pm) { escena.environment = new THREE.Texture({ width: 768, height: 1024 }); escena.environment.mapping = THREE.CubeUVReflectionMapping; }

    // posproceso
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(fondo, camFondo));
    const principal = new RenderPass(escena, camara);
    principal.clear = false; principal.clearDepth = true;
    composer.addPass(principal);
    rayos = new PasoRayos({ muestras: Q.rayos, escala: Q.escalaRayos });
    composer.addPass(rayos);
    if (Q.bloom) { bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.52, 0.55, 0.86); redondearBloom(bloom); composer.addPass(bloom); }
    cine = pasoCine(rayos);
    cine.uniforms.uGrain.value = Q.grano;
    composer.addPass(cine);
    composer.addPass(new OutputPass());
    // antialias al final, ya con el color de pantalla: con luces tan intensas, el multimuestreo del lienzo no alisa los bordes
    if (Q.aa && densidad(w, h) < 1.45) { fxaa = new ShaderPass(FXAAShader); composer.addPass(fxaa); }
    redimensionar();
    ro = new ResizeObserver(() => redimensionar());
    ro.observe(canvas);

    // Se piden todos los programas de una vez (nubes, entorno, escena y cada paso del posproceso) y no se dibuja nada hasta que estén hechos.
    progreso(0.8, 'Compilando sombreadores…');
    await esperaFrame(); if (terminado) return 'ok';
    actualizar(0, 0);
    try {
      pedirProgramas(() => texNubes.pintar());
      if (pm) pedirProgramas(() => hornear().dispose());
      await respiro(); if (terminado) return 'ok';
      pedirProgramas(() => composer.render());
      await programasHechos();
      // Al estrenar un programa, three pregunta a la tarjeta por sus variables, y la respuesta espera a todo lo que haya en cola. Mejor ahora, que no hay nada.
      for (const q of [...renderer.info.programs]) { if (terminado) return 'ok'; q.getUniforms(); q.getAttributes(); await respiro(); }
    } catch (e) { if (terminado) return 'ok'; console.warn('[intro] los sombreadores compilarán al pintar', e); }
    if (terminado) return 'ok';
    texNubes.pintar(); texNubes.soltar();
    if (pm) {
      await esperaFrame(); if (terminado) return 'ok';
      try { entorno = hornear(); escena.environment = entorno.texture; } catch (e) { escena.environment = null; console.warn('[intro] sin mapa de entorno', e); }
      pm.dispose();
    }
    for (const m of sujetos.splice(0)) m.dispose();
    // las imágenes grandes del casco, de una en una: todas juntas en el primer dibujo eran un parón
    const imagenes = new Set();
    nave.object.traverse((n) => { for (const m of [n.material].flat()) for (const k in m || {}) if (m[k]?.isTexture && m[k].image?.width > 256) imagenes.add(m[k]); });
    for (const t of imagenes) { await respiro(); if (terminado) return 'ok'; renderer.initTexture(t); }
    // ensayo: se pintan los planos principales para que geometrías y texturas estén ya en la tarjeta gráfica
    const ensayo = reducido ? [0] : [13.8, 23, 33.6, 0];
    for (let i = 0; i < ensayo.length; i++) {
      progreso(0.88 + 0.1 * i / ensayo.length, 'Ensayando el plano…');
      await esperaFrame(); if (terminado) return 'ok';
      actualizar(ensayo[i], 0);
      composer.render();
      if (i === ensayo.length - 2 || ensayo.length === 1) { await ajustarResolucion(); if (terminado) return 'ok'; }
    }
    await tarjetaAlDia(); if (terminado) return 'ok';

    if (typeof o.audio !== 'function') await ponerMusica();
    pintaSonido();
    progreso(1, 'Lista');
    return 'ok';
  }

  // ---- un fotograma de la coreografía en el tiempo t
  function actualizar(t, dt) {
    const tc = reducido ? 23.4 + t * 0.16 : t;   // versión quieta: cámara casi fija en el plano del logo
    // nave
    coreo.navePos(tc, nave.object.position);
    coreo.naveRot(tc, eNave);
    nave.object.rotation.copy(eNave);
    nave.object.updateMatrixWorld();
    const pot = coreo.potencia(tc);
    try { nave.update(dt, t, { speed: pot }); } catch (e) { console.error('[intro] nave', e); nave.update = () => {}; }
    // cámara
    coreo.camara(tc, vPos, vObj);
    if (camara.aspect < 1) {   // en vertical, la nave se acerca al centro mientras está el logo
      const w = 0.5 * (1 - camara.aspect) * 2 * suave(19, 22, tc) * (1 - suave(27, 30, tc));
      if (w > 0) {
        const d = vObj.distanceTo(vPos);
        vTmp.copy(nave.object.position).sub(vPos).normalize().multiplyScalar(d).add(vPos);
        vObj.x += (vTmp.x - vObj.x) * w; vObj.z += (vTmp.z - vObj.z) * w;
      }
    }
    camara.position.copy(vPos);
    camara.up.set(0, 1, 0);
    camara.lookAt(vObj);
    camara.rotateZ(coreo.balanceo(tc));
    camara.fov = fovPara(coreo.fov(tc), camara.aspect);
    const dNave = camara.position.distanceTo(nave.object.position);
    camara.near = clamp(dNave * 0.012, 0.03, 0.6);
    camara.updateProjectionMatrix();
    camFondo.quaternion.copy(camara.quaternion);
    camFondo.fov = camara.fov; camFondo.aspect = camara.aspect; camFondo.updateProjectionMatrix();
    // sol: luz direccional siguiendo a la nave
    sol.target.position.copy(nave.object.position);
    sol.position.copy(nave.object.position).addScaledVector(SOL, 100);
    // cielo, nubes y polvo
    cielo.u.uTime.value = t;
    cielo.brillo.quaternion.copy(camara.quaternion);
    vTmp.copy(vMotor).applyMatrix4(nave.object.matrixWorld);
    nebulosa.u.uShipPos.value.copy(vTmp);
    nebulosa.u.uShipGlow.value = 0.6 + pot * 2.2;
    nebulosa.update(camara.position, t);
    polvo.u.uCam.value.copy(camara.position);
    // estrella en pantalla (rayos y destello)
    vTmp.copy(camara.position).addScaledVector(SOL, 1000).project(camara);
    const delante = vTmp.z < 1 && SOL.dot(camara.getWorldDirection(new THREE.Vector3())) > 0;
    const fuera = Math.max(Math.abs(vTmp.x), Math.abs(vTmp.y));
    const on = delante ? 1 - suave(0.95, 1.3, fuera) : 0;
    rayos.u.uSun.value.set((vTmp.x + 1) / 2, (vTmp.y + 1) / 2);
    rayos.u.uOn.value = on;
    cine.uniforms.uOn.value = on;
    cine.uniforms.uTime.value = t;
    // exposición: aparece desde negro al principio
    cine.uniforms.uExposure.value = Math.pow(suave(0.15, reducido ? 1.6 : 3.8, t), 1.6);
    // destello más intenso en el golpe del logo
    const golpe = TT.golpe ?? 1e9;
    cine.uniforms.uFlare.value = 1 + 0.9 * Math.exp(-Math.max(0, t - golpe) * 1.6) * (t >= golpe ? 1 : 0);
    if (bloom) bloom.strength = 0.52 + (t >= golpe ? 0.45 * Math.exp(-(t - golpe) * 1.4) : 0);
  }

  // ---- textos según el tiempo
  const intervalos = Object.entries(TT).filter(([k, v]) => Array.isArray(v) && k !== 'fundido');
  function pintaTextos(t) {
    for (const [k, [a, b]] of intervalos) {
      const el = capa.$(k);
      if (!el) continue;
      const on = t >= a && t < b;
      const sale = t >= b && el.classList.contains('mki-on');   // si un salto se la deja atrás sin haberse visto, no sale
      el.classList.toggle('mki-on', on || sale); el.classList.toggle('mki-sale', sale);
      if (on && ultimoCue !== k) {
        ultimoCue = k;
        capa.vivo.textContent = k === 'logo' ? `${txt('intro.logo')} · ${txt('intro.url')}` : (el.textContent || '').trim();
        try { o.onCue?.(k); } catch (e) { console.error(e); }
      }
    }
    capa.raiz.classList.toggle('mki-cine', !reducido && t > 0.2 && t < TT.fundido[0] - 0.4);
    capa.$('ui').classList.toggle('mki-on', t > 0.8 && !saliendo);
  }

  // ---- bucle
  function bucle(ahora) {
    raf = requestAnimationFrame(bucle);
    // El tiempo es el del reloj, para no separarse de la música. Un parón muy largo (equipo ocupado) se recorta y se recoloca la música.
    // En el primer segundo la imagen aún está en negro, y la nave lo aprovecha para preparar lo suyo (unificada/paneles.js). Ahí se recorta antes: si no,
    // en un equipo lento la imagen saldría de golpe.
    const real = Math.max(0, (ahora - tAnterior) / 1000), dt = Math.min(0.1, real);
    tAnterior = ahora;
    if (pausado) return;
    const cuenta = Math.min(real, T < 1 ? 0.35 : 2);
    T += cuenta; atraso += real - cuenta;
    if (atraso > 0.3 && T >= 1 && musica?.running && !saliendo) { atraso = 0; musica.start(T); }
    // resolución dinámica: si va justo, baja; si va bien, sube, y si esa subida le cuesta fotogramas, vuelve y se queda ahí
    // (una pantalla de 60 Hz nunca da menos de 16,7 ms: por eso «bien» son 17,2)
    if (T > 1.2) { sumaFrame += dt; muestrasFrame++; }   // por lo mismo, el primer segundo no cuenta para la resolución
    if (muestrasFrame >= 45 && !o.escala) {
      const media = sumaFrame / muestrasFrame;
      const antes = escalaRes;
      if (media > 0.027 && escalaRes > 0.55) { techoRes = Math.max(0.55, escalaRes * 0.93); escalaRes = Math.max(0.55, escalaRes * 0.85); subida = 0; }
      else if (subida && media > 0.0185) { techoRes = escalaRes = subida; subida = 0; }
      else if (media < 0.0172 && escalaRes < techoRes) { subida = escalaRes; escalaRes = Math.min(techoRes, escalaRes * 1.08); }
      if (antes !== escalaRes) redimensionar();
      sumaFrame = 0; muestrasFrame = 0;
    }
    if (capa.raiz.classList.contains('mki-instante')) capa.raiz.classList.remove('mki-instante');
    if (T - tMueve > 2.8 && T > 4.5 && !capa.raiz.classList.contains('mki-quieto')) { capa.raiz.classList.add('mki-quieto'); canvas.style.cursor = 'none'; }
    actualizar(T, dt);
    pintaTextos(T);
    composer.render(dt);
    if (!saliendo && T >= TT.fundido[0]) salir(false);
  }

  // ---- salida: fundido, liberar, onFinished y destapar
  function salir(saltada) {
    if (saliendo) return;
    saliendo = true; enSalto = saltada;
    estado = 'saliendo';
    const dur = saltada ? 0.7 : Math.max(0.3, TT.fundido[1] - T);
    capa.fundido.style.transition = `opacity ${dur}s ease-in`;
    requestAnimationFrame(() => { capa.fundido.style.opacity = '1'; });
    capa.$('ui').classList.remove('mki-on');
    musica?.fadeOut(saltada ? 0.9 : 2.6);
    setTimeout(terminar, dur * 1000 + 60);
  }

  function soltarEscuchas() {
    removeEventListener('keydown', teclas, true);
    removeEventListener('pointermove', mueve); removeEventListener('pointerdown', mueve);
    document.removeEventListener('visibilitychange', visibilidad);
    canvas.style.cursor = '';
    try { offSonido?.(); } catch { /* nada */ }
    offSonido = null;
  }

  async function terminar() {
    if (terminado) return;
    terminado = true;
    cancelAnimationFrame(raf); raf = 0;
    soltarEscuchas();
    ro?.disconnect();
    liberarGPU();
    capa.raiz.remove();
    estado = 'terminada';
    const saltada = enSalto;
    try { await o.onFinished?.({ saltada }); } catch (e) { console.error('[intro] onFinished', e); }
    const f = capa.fundido;
    f.style.transition = `opacity ${o.fundidoSalida}ms ease`;
    requestAnimationFrame(() => { f.style.opacity = '0'; });
    setTimeout(() => { f.remove(); musica?.dispose(); resolverFin({ saltada }); }, o.fundidoSalida + 80);
  }

  function liberarGPU() {
    try {
      nebulosa?.dispose(); polvo?.dispose(); cielo?.dispose(); texNubes?.dispose(); entorno?.dispose();
      rayos?.dispose(); bloom?.dispose?.(); composer?.dispose?.();
      if (nave) { nave.object.parent?.remove(nave.object); nave.dispose?.(); nave.object.userData?.dispose?.(); }
      if (renderer) {
        if (propio) { renderer.dispose(); renderer.forceContextLoss(); }
        else {
          renderer.setRenderTarget(null);
          renderer.toneMapping = estadoRenderer.tm; renderer.toneMappingExposure = estadoRenderer.exp; renderer.outputColorSpace = estadoRenderer.cs;
          renderer.setPixelRatio(estadoRenderer.pr); renderer.autoClear = estadoRenderer.auto; renderer.setSize(estadoRenderer.size.x, estadoRenderer.size.y, false);
        }
      }
    } catch (e) { console.warn('[intro] al liberar', e); }
    renderer = null; composer = null;
  }

  // ---- versión sin WebGL: solo textos sobre un degradado
  function sinWebGL() {
    capa.raiz.style.background = 'radial-gradient(ellipse 120% 90% at 50% 58%,#2a1658 0%,#120a2a 48%,#07050f 80%)';
    estado = 'reproduciendo';
    const t0 = performance.now();
    const paso = () => {
      if (terminado) return;
      T = (performance.now() - t0) / 1000;
      const t = T * (TIEMPOS_CORTOS.duracion / TT.duracion) * (TT === TIEMPOS_CORTOS ? 1 : TT.duracion / TIEMPOS_CORTOS.duracion);
      pintaTextos(t);
      if (!saliendo) capa.fundido.style.opacity = String(1 - suave(0, 1.2, T));
      if (!saliendo && T >= TT.fundido[0]) salir(false);
      raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
  }

  function arrancar() {
    if (estado !== 'lista') { pedirInicio = true; return; }
    estado = 'reproduciendo';
    T = 0; tAnterior = performance.now(); atraso = 0; tMueve = 0;
    addEventListener('keydown', teclas, true);
    addEventListener('pointermove', mueve); addEventListener('pointerdown', mueve);
    document.addEventListener('visibilitychange', visibilidad);
    capa.montar(false);
    try { o.onStart?.(); } catch (e) { console.error(e); }
    if (musica) musica.start(0);
    else ponerMusica().then(() => { if (musica && estado === 'reproduciendo') { if (!pausado) musica.start(T); pintaSonido(); } });
    try { offSonido = o.sonido?.alCambiar?.(pintaSonido) || null; } catch { /* sin avisos */ }
    pintaSonido();
    setTimeout(pintaSonido, 350);
    setTimeout(pintaSonido, 1200);
    if (modoSinWebGL) { capa.fundido.style.opacity = '1'; sinWebGL(); return; }
    capa.fundido.style.transition = 'opacity .5s ease';
    requestAnimationFrame(() => { capa.fundido.style.opacity = '0'; });
    raf = requestAnimationFrame(bucle);
  }

  let modoSinWebGL = false;
  preparar().then((r) => {
    modoSinWebGL = r === 'sin-webgl';
    if (terminado) return;
    estado = 'lista';
    resolverListo();
    if (pedirSalto) { salir(true); return; }
    if (o.autoplay || pedirInicio) arrancar();
  }).catch((e) => {
    if (terminado) return;   // la han descartado a media preparación
    console.error('[intro] no se pudo preparar', e);
    rechazarListo(e);
    estado = 'error';
    enSalto = true;
    terminar();
  });

  const api = {
    ready, finished,
    get state() { return estado; },
    get time() { return T; },
    get duration() { return TT.duracion; },
    get calidad() { return calidad; },
    /** Para medir: escala de resolución actual y milisegundos del plano de prueba. */
    get resolucion() { return { escala: escalaRes, plano: costePlano, densidad: renderer?.getPixelRatio() ?? 0 }; },
    /** Empieza la reproducción (si autoplay era false). Llamarlo dentro de un clic desbloquea el audio. */
    start() { if (musica && estado === 'lista') musica.unlock(); arrancar(); return api; },
    /** Salta al fundido final (como el botón «Saltar intro»). */
    skip() {
      if (estado === 'preparando') { pedirSalto = true; return api; }
      if (estado === 'lista') { estado = 'saliendo'; saliendo = true; enSalto = true; musica?.fadeOut(0.2); terminar(); return api; }
      if (estado === 'reproduciendo') salir(true);
      return api;
    },
    pause() { if (estado === 'reproduciendo' && !pausado) { pausado = true; musica?.pause(); } return api; },
    resume() { if (pausado) { pausado = false; tAnterior = performance.now(); if (musica?.running) musica.start(T); } return api; },
    setMuted(m) { musica?.setMuted(m); pintaSonido(); return api; },
    /** Para depurar: salta a un segundo concreto (y pinta ese fotograma aunque esté en pausa). */
    seek(t, { instante = true } = {}) {
      if (!composer) return api;
      capa.montar(false);
      T = clamp(t, 0, TT.duracion);
      capa.raiz.classList.toggle('mki-instante', instante);
      void capa.raiz.offsetWidth;
      if (estado === 'lista' || estado === 'reproduciendo') { capa.fundido.style.transition = 'none'; capa.fundido.style.opacity = String(suave(TT.fundido[0], TT.fundido[1], T)); }
      actualizar(T, 1 / 60);
      pintaTextos(T);
      void capa.raiz.offsetWidth;
      composer.render(1 / 60);
      // (el modo instante se quita al volver a reproducir: ver bucle)
      if (musica?.running && estado === 'reproduciendo' && !pausado) musica.start(T);
      return api;
    },
    /** Quita todo sin llamar a onFinished. */
    dispose() {
      if (terminado) return;
      terminado = true;
      cancelAnimationFrame(raf);
      soltarEscuchas();
      ro?.disconnect();
      liberarGPU();
      capa.raiz.remove(); capa.fundido.remove();
      musica?.dispose();
      estado = 'terminada';
      resolverFin({ saltada: true, descartada: true });
    },
  };
  return api;
}

/** Igual que playIntro pero sin arrancar: prepara y espera a start() (por ejemplo, desde el botón de la pantalla de carga). */
export function prepararIntro(canvas, opciones = {}) { return playIntro(canvas, { ...opciones, autoplay: false }); }

export default playIntro;

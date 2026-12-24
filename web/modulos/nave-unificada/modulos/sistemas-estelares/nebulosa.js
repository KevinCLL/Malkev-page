// nebulosa.js · Nebulosas con volumen: planetaria, burbuja de Wolf-Rayet y resto de supernova
//
//   const n = crearNebulosa({ tipo: 'planetaria'|'wolf-rayet'|'remanente', radio, semilla, calidad, tiempo, fuerza });
//   grupo.add(n.mesh);      // no hay que llamar a nada por fotograma
//   n.dispose();
//
// El gas se recorre a pasos por un volumen de ruido horneado una sola vez en la GPU (compartido por todas),
// a la mitad de resolución y con el grano suavizado al ampliarlo, así que cuesta poco y no salen anillos ni ruido.

import * as THREE from 'three';

const VERT_PANT = /* glsl */`varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

/* ---------------- Volumen de ruido que se repite sin costuras ---------------- */
// r = hilos (cruce de dos láminas) · g = nubes · b = láminas finas (velos) · a = nubes grandes

const FRAG_VOLUMEN = /* glsl */`
precision highp float; precision highp int;
varying vec2 vP; uniform float uZ; uniform int uCero;       // uCero siempre vale 0: los bucles que empiezan en él no los despliega el compilador de Windows (ver cielo.js)
vec3 grad(vec3 p){
  uvec3 q = uvec3(ivec3(p) + 7) * uvec3(1597334673U, 3812015801U, 2798796415U); uint n = q.x ^ q.y ^ q.z; n = (n ^ (n >> 15)) * 2246822519U; n ^= n >> 13;
  uvec3 r = n * uvec3(1597334673U, 3812015801U, 2798796415U); return -1.0 + 2.0 * vec3(r >> 1) * (1.0 / 2147483647.0);
}
// ruido de gradiente con periodo entero
float pn(vec3 x, float per, float sal){
  vec3 i = floor(x), f = x - i, u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  #define G(a,b,c) dot(grad(mod(i + vec3(a, b, c), per) + sal), f - vec3(a, b, c))
  return 1.35 * mix(mix(mix(G(0.,0.,0.), G(1.,0.,0.), u.x), mix(G(0.,1.,0.), G(1.,1.,0.), u.x), u.y),
             mix(mix(G(0.,0.,1.), G(1.,0.,1.), u.x), mix(G(0.,1.,1.), G(1.,1.,1.), u.x), u.y), u.z);
}
float nube(vec3 p, float per, float sal, int oct){
  float a = 0.5, s = 0.0;
  for (int i = uCero; i < oct; i++) { s += a * pn(p * per, per, sal + float(i) * 17.0); per *= 2.0; a *= 0.53; }
  return s;
}
void main(){
  vec3 p = vec3(vP * 0.5 + 0.5, uZ);
  // Nueve ruidos de una sentada, para que el código del ruido esté una sola vez. Los tres primeros (w) tuercen las coordenadas de los demás:
  // dos cruces de láminas (h), las nubes y las nubes grandes (N)
  vec3 w = vec3(0.0); vec4 h = vec4(0.0); vec2 N = vec2(0.0);
  for (int k = uCero; k < 9; k++) {
    bool t = k < 3, l = !t && k < 7; vec4 e = vec4(equal(ivec4(t ? k : l ? k - 3 : k - 7), ivec4(0, 1, 2, 3)));
    float per = t ? 3.0 : l ? (k < 5 ? 4.0 : 9.0) : k == 7 ? 4.0 : 2.0, sal = t ? dot(e.xyz, vec3(11.0, 53.0, 97.0)) : l ? dot(e, vec4(131.0, 211.0, 307.0, 401.0)) : k == 7 ? 503.0 : 601.0;
    vec3 x = t ? p : l ? (k < 5 ? p + w * 0.11 : p + w.yzx * 0.075) : k == 7 ? p + w * 0.05 : p;
    float v = nube(x, per, sal, l ? 1 : k == 7 ? 6 : 4);
    if (t) w += e.xyz * v; else if (l) h += e * abs(v * 2.0); else N += e.xy * v;       // nube() con una octava es medio ruido
  }
  float a1 = h.x, a2 = h.y, b1 = h.z, b2 = h.w;
  float hilo = exp(-(a1 * a1 + a2 * a2) * 170.0) + 0.65 * exp(-(b1 * b1 + b2 * b2) * 90.0);
  float velo = exp(-a1 * 24.0) * (0.5 + 0.5 * smoothstep(0.35, 0.05, a2)) + 0.45 * exp(-b1 * 15.0);
  float n = 0.5 + 1.05 * N.x, g = 0.5 + 1.15 * N.y;
  gl_FragColor = clamp(vec4(hilo, n, velo, g), 0.0, 1.0);
}`;

const volumenes = new WeakMap();
function volumenDe(renderer, lado) {
  let v = volumenes.get(renderer);
  if (!v) {
    const rt = new THREE.WebGL3DRenderTarget(lado, lado, lado, { depthBuffer: false });
    Object.assign(rt.texture, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping, generateMipmaps: false });
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT_PANT, fragmentShader: FRAG_VOLUMEN, uniforms: { uZ: { value: 0 } }, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    const tri = triangulo(mat); v = { rt, mat, tri, capa: 0, lado, listo: false, ultimo: -1 }; volumenes.set(renderer, v);
  }
  return v;
}
function triangulo(mat) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const s = new THREE.Scene(), m = new THREE.Mesh(g, mat); m.frustumCulled = false; s.add(m); return { escena: s, geo: g, cam: new THREE.Camera() };
}
function conDestino(renderer, rt, capa, pinta) {
  const p = renderer.getRenderTarget(), f = renderer.getActiveCubeFace(), m = renderer.getActiveMipmapLevel(), ac = renderer.autoClear;
  renderer.autoClear = false; renderer.setRenderTarget(rt, capa); pinta(); renderer.setRenderTarget(p, f, m); renderer.autoClear = ac;
}
// Hornea unas cuantas láminas por fotograma para no dar tirones
function hornearVolumen(renderer, v, laminas) {
  if (v.listo || v.ultimo === renderer.info.render.frame) return v.listo;
  v.ultimo = renderer.info.render.frame;
  for (let k = 0; k < laminas && v.capa < v.lado; k++, v.capa++) {
    v.mat.uniforms.uZ.value = (v.capa + 0.5) / v.lado;
    conDestino(renderer, v.rt, v.capa, () => renderer.render(v.tri.escena, v.tri.cam));
  }
  if (v.capa >= v.lado) {
    // three r160 no sabe reducir texturas 3D de un render target: se le pide a WebGL directamente
    const gl = renderer.getContext(); renderer.state.bindTexture(gl.TEXTURE_3D, renderer.properties.get(v.rt.texture).__webglTexture); gl.generateMipmap(gl.TEXTURE_3D); renderer.state.unbindTexture();
    v.listo = true; v.mat.dispose(); v.tri.geo.dispose();
  }
  return v.listo;
}

/* ---------------- Gas ---------------- */

const FRAG_GAS = /* glsl */`
precision highp float; precision highp sampler3D;
varying vec2 vP;
uniform sampler3D uVol; uniform mat4 uInvPV, uMundoAObj; uniform vec3 uCam, uSem, uColA, uColB, uColC, uLado;
uniform float uForma, uBip, uGrano; uniform int uCero;
vec4 V(vec3 p, float l){ return textureLod(uVol, p, l); }
vec3 gas(vec3 p){
  float rp = length(p);
#if TIPO == 0
  // Planetaria: barril hueco abierto por los polos. Dentro brilla el oxígeno (turquesa) y fuera el hidrógeno y el nitrógeno (rojo)
  float lat = abs(p.y) / (rp + 1e-4), l2 = lat * lat;
  vec4 g = V(p * 0.30 + uSem, 0.0), f = V(p * 0.95 + uSem.yzx, 0.4), e = V(p * 2.3 + uSem.zxy, 0.7);
  float R0 = 0.46 * (1.0 + uBip * l2 * l2), d = rp / R0 * (1.0 + 0.42 * (g.g - 0.5) + 0.16 * (f.g - 0.5));
  if (d > 2.6) return vec3(0.0);
  float polo = mix(1.0, 0.24, smoothstep(0.45, 0.95, lat));
  // radios: el viento peina el gas de fuera (nudos cometarios de la Hélice)
  vec4 h = V(p / rp * 0.62 + uSem.zxy, 0.0);
  float dentro = smoothstep(0.10, 0.78, d) * smoothstep(1.16, 0.80, d), anillo = smoothstep(0.74, 1.0, d) * smoothstep(1.34, 1.0, d);
  float rayos = smoothstep(1.0, 1.25, d) * smoothstep(2.4, 1.1, d);
  vec3 c = uColA * dentro * (0.06 + 0.62 * f.g * f.g + 0.30 * f.b * e.g + 0.25 * e.b * f.g) * polo;
  c += mix(uColC, uColB, smoothstep(0.86, 1.08, d)) * anillo * (0.04 + 1.15 * f.g * f.g * (0.45 + e.g) + 0.8 * f.b * f.g + 1.1 * f.r + 0.9 * e.r * f.g + 0.5 * e.b * f.g) * polo * 1.35;
  c += uColB * rayos * (0.03 + 0.42 * h.b * h.g + 0.25 * h.r) * (0.35 + f.g) * 0.42;
  return c;
#elif TIPO == 1
  // Burbuja de Wolf-Rayet: el viento barre el gas y lo deja en una cáscara grumosa con una piel azul de oxígeno
  vec4 g = V(p * 0.33 + uSem, 0.0), f = V(p * 0.92 + uSem.yzx, 0.3), e = V(p * 2.1 + uSem.zxy, 0.7);
  float d = length(p - uLado * 0.10) * (1.0 + 0.46 * (g.g - 0.5) + 0.12 * (f.g - 0.5)), lado = 0.22 + 0.95 * smoothstep(-0.7, 0.9, dot(p / rp, uLado));
  // El paréntesis de f.g * (f.g * f.g) no sobra: sin él, el compilador de Windows tarda medio segundo más en ordenar los factores
  float cas = smoothstep(0.50, 0.70, d) * smoothstep(0.86, 0.76, d), piel = smoothstep(0.74, 0.83, d) * smoothstep(0.93, 0.85, d);
  vec3 c = mix(uColB, uColC, smoothstep(0.35, 0.75, f.g)) * cas * (0.015 + 2.1 * f.r + 0.70 * f.b * e.b + 1.9 * e.r * f.g + 0.22 * f.g * (f.g * f.g)) * smoothstep(0.24, 0.62, g.a + 0.25 * (f.g - 0.5)) * lado * 1.35;
  c += uColA * piel * (0.06 + 0.90 * f.b + 0.22 * f.g) * (0.35 + 0.65 * lado) * 0.62;
  c += uColA * smoothstep(0.75, 0.0, d) * (0.3 + 0.7 * g.g) * 0.035;
  return c;
#else
  // Resto de supernova: hilos rojos y velos turquesa en una cáscara rota, con luz de sincrotrón en el centro
  vec4 g = V(p * 0.31 + uSem, 0.0), f = V(p * 0.88 + uSem.yzx, 0.2), e = V(p * 2.2 + uSem.zxy, 0.6);
  float d = rp * (1.0 + 0.40 * (g.g - 0.5) + 0.14 * (f.g - 0.5));
  float cas = smoothstep(0.42, 0.68, d) * smoothstep(0.92, 0.80, d), roto = smoothstep(0.34, 0.62, g.a + 0.35 * (f.g - 0.5));
  float mezcla = smoothstep(0.32, 0.70, g.g + 0.9 * (d - 0.68));
  vec3 c = mix(uColA, uColB, mezcla) * cas * (2.4 * f.r + 0.85 * f.b * (0.12 + e.b) + 2.2 * e.r * f.g + 0.025 * f.g) * (0.08 + 0.92 * roto) * 1.45;
  c += uColC * exp(-d * d * 10.0) * (0.35 + 0.9 * g.g + 0.8 * f.b) * 0.085;
  return c;
#endif
}
void main(){
  vec4 lejos = uInvPV * vec4(vP, 1.0, 1.0); vec3 dirM = lejos.xyz / lejos.w - uCam;
  vec3 ro = (uMundoAObj * vec4(uCam, 1.0)).xyz, rd = normalize((uMundoAObj * vec4(dirM, 0.0)).xyz);
  float b = dot(ro, rd), h = b * b - dot(ro, ro) + 1.0;
  if (h <= 0.0) { gl_FragColor = vec4(0.0); return; }
  h = sqrt(h); float t0 = max(-b - h, 0.0), t1 = -b + h;
  if (t1 <= t0) { gl_FragColor = vec4(0.0); return; }
  float dt = (t1 - t0) / float(PASOS), j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec3 c = vec3(0.0);
  for (int i = uCero; i < PASOS; i++) { vec3 p = ro + rd * (t0 + (float(i) + j) * dt); c += gas(p) * smoothstep(1.0, 0.9, length(p)); }
  gl_FragColor = vec4(c * dt, 1.0);
}`;

const FRAG_COMPONE = /* glsl */`
uniform sampler2D uGas; uniform vec2 uTexel; uniform float uFuerza;
varying vec4 vClip;
void main(){
  vec2 u = vClip.xy / vClip.w * 0.5 + 0.5; vec2 o = uTexel * 0.55;
  // cuatro lecturas en diagonal: funde el grano de los pasos sin emborronar los hilos
  vec3 c = (texture2D(uGas, u + o).rgb + texture2D(uGas, u - o).rgb + texture2D(uGas, u + vec2(o.x, -o.y)).rgb + texture2D(uGas, u + vec2(-o.x, o.y)).rgb) * 0.25;
  gl_FragColor = vec4(c * uFuerza, 1.0);
}`;

const COLORES = {
  'planetaria': [[0.16, 0.62, 0.66], [0.90, 0.20, 0.13], [0.95, 0.60, 0.26]],
  'wolf-rayet': [[0.20, 0.50, 0.86], [0.92, 0.20, 0.20], [1.00, 0.50, 0.30]],
  'remanente': [[0.95, 0.26, 0.14], [0.20, 0.62, 0.72], [0.36, 0.48, 0.95]],
};
const TIPOS = { 'planetaria': 0, 'wolf-rayet': 1, 'remanente': 2 };
const CAL = { alta: { pasos: 72, escala: 0.5, lado: 128, laminas: 16 }, media: { pasos: 52, escala: 0.5, lado: 128, laminas: 12 }, baja: { pasos: 30, escala: 0.34, lado: 96, laminas: 8 } };

export function crearNebulosa({ tipo = 'planetaria', radio = 60, rng = Math.random, calidad = 'media', fuerza = 1 } = {}) {
  const q = CAL[calidad] || CAL.media, al = (a, b) => a + (b - a) * rng(), cols = COLORES[tipo] || COLORES.remanente;
  const lado = new THREE.Vector3(al(-1, 1), al(-0.6, 0.6), al(-1, 1)).normalize();
  const gas = new THREE.ShaderMaterial({
    defines: { TIPO: TIPOS[tipo] ?? 2, PASOS: q.pasos }, vertexShader: VERT_PANT, fragmentShader: FRAG_GAS, depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    uniforms: {
      uVol: { value: null }, uInvPV: { value: new THREE.Matrix4() }, uMundoAObj: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() }, uSem: { value: new THREE.Vector3(rng(), rng(), rng()) },
      uColA: { value: new THREE.Color(...cols[0]) }, uColB: { value: new THREE.Color(...cols[1]) }, uColC: { value: new THREE.Color(...cols[2]) }, uLado: { value: lado },
      uForma: { value: rng() }, uBip: { value: al(0.15, 1.1) }, uGrano: { value: 1 },
    },
  });
  const tri = triangulo(gas);
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false });
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide, toneMapped: false,
    uniforms: { uGas: { value: rt.texture }, uTexel: { value: new THREE.Vector2() }, uFuerza: { value: 0 } },
    vertexShader: `varying vec4 vClip; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); vClip = gl_Position; }`, fragmentShader: FRAG_COMPONE,
  });
  const geo = new THREE.SphereGeometry(1.01, 40, 24), mesh = new THREE.Mesh(geo, mat); mesh.scale.setScalar(radio); mesh.renderOrder = 1; mesh.name = 'nebulosa-' + tipo;
  const vp = new THREE.Vector4(), camObj = new THREE.Vector3(); let ver = 0;
  mesh.onBeforeRender = (renderer, escena, camara) => {
    const v = volumenDe(renderer, q.lado); if (!hornearVolumen(renderer, v, q.laminas)) return;
    renderer.getCurrentViewport(vp);
    const w = Math.max(4, Math.round(vp.z * q.escala)), h = Math.max(4, Math.round(vp.w * q.escala));
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    const u = gas.uniforms; u.uVol.value = v.rt.texture; mat.uniforms.uTexel.value.set(1 / w, 1 / h);
    u.uInvPV.value.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse).invert(); u.uMundoAObj.value.copy(mesh.matrixWorld).invert(); u.uCam.value.setFromMatrixPosition(camara.matrixWorld);
    camObj.copy(u.uCam.value).applyMatrix4(u.uMundoAObj.value); const dc = camObj.length();
    ver = Math.min(1, ver + 0.05);
    // Desde dentro el gas apenas se nota, como en las de verdad: así no tapa el sistema
    mat.uniforms.uFuerza.value = fuerza * ver * THREE.MathUtils.lerp(0.36, 1, THREE.MathUtils.smoothstep(dc, 0.55, 1.7));
    conDestino(renderer, rt, 0, () => renderer.render(tri.escena, tri.cam));
  };
  mesh.userData.sombreadores = (renderer) => { const v = volumenDe(renderer, q.lado); return v.listo ? [[tri.escena, tri.cam]] : [[tri.escena, tri.cam], [v.tri.escena, v.tri.cam]]; };
  return { mesh, uniforms: gas.uniforms, radio, dispose() { mesh.parent?.remove(mesh); geo.dispose(); mat.dispose(); gas.dispose(); tri.geo.dispose(); rt.dispose(); } };
}

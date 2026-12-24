// rocas.js · Asteroides en 3D de verdad para cinturones y nubes troyanas
//
// Un cinturón son miles de puntos en órbita (baratos). Cuando la cámara se acerca, las rocas más
// próximas se dibujan además como mallas irregulares, con cráteres, girando y con luz de su estrella.
// Salen de los mismos datos orbitales que los puntos, así que cada roca está donde estaba su punto.
//
//   crearRocas({ datos: { aR, aPh, aW, aY, aS, aT }, tipo, semilla, max }) -> { group, update(t, real, camLocal, luzLocal, colorLuz), mayor, dispose }

import * as THREE from 'three';
import { makeRng } from './generador.js';
import { SEGURO_GLSL } from './seguro.js';

const VERT = /* glsl */`
attribute vec4 iOrb; attribute vec4 iGiro; attribute vec3 iForma;   // (r, fase, w, y) (eje, velocidad) (tamaño, tinte, fase del giro)
uniform float uT, uReal, uLejos; uniform vec3 uCamL;
varying vec3 vN, vP, vL; varying float vTinte, vVer;
mat3 giro(vec3 e, float a){ float c = cos(a), s = sin(a), k = 1.0 - c; return mat3(e.x*e.x*k+c, e.x*e.y*k+e.z*s, e.x*e.z*k-e.y*s, e.y*e.x*k-e.z*s, e.y*e.y*k+c, e.y*e.z*k+e.x*s, e.z*e.x*k+e.y*s, e.z*e.y*k-e.x*s, e.z*e.z*k+c); }
void main(){
  float a = iOrb.y + uT * iOrb.z; vec3 c = vec3(cos(a) * iOrb.x, iOrb.w, sin(a) * iOrb.x);
  float d = distance(c, uCamL), ver = 1.0 - smoothstep(uLejos * 0.72, uLejos, d);
  mat3 G = giro(iGiro.xyz, iForma.z + uReal * iGiro.w);
  vec3 p = G * (position * iForma.x * ver);
  vN = G * normal; vP = position; vL = c + p; vTinte = iForma.y; vVer = ver;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(c + p, 1.0);
}`;
const FRAG = /* glsl */`${SEGURO_GLSL}uniform vec3 uLuz, uColLuz, uColA, uColB, uCamL; uniform float uTipo, uReal; uniform int uCero;
varying vec3 vN, vP, vL; varying float vTinte, vVer;
float h13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(h13(i), h13(i+vec3(1,0,0)), f.x), mix(h13(i+vec3(0,1,0)), h13(i+vec3(1,1,0)), f.x), f.y), mix(mix(h13(i+vec3(0,0,1)), h13(i+vec3(1,0,1)), f.x), mix(h13(i+vec3(0,1,1)), h13(i+vec3(1,1,1)), f.x), f.y), f.z); }
float relieve(vec3 p){ return vn(p * 3.4) * 0.62 + vn(p * 8.5) * 0.26 + vn(p * 21.0) * 0.12; }
vec3 tono(float h){ return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
void main(){
  if (vVer < 0.02) discard;
  vec3 q = vP + vTinte * 13.0; float e = 0.02; vec4 R = vec4(0.0);          // la altura aquí y un poco más allá en cada eje, para la pendiente
  for (int k = uCero; k < 4; k++) { vec4 m = vec4(equal(ivec4(k), ivec4(0, 1, 2, 3))); R += m * relieve(q + m.yzw * e); }       // uCero siempre vale 0: ver cielo.js
  float h = R.x; vec3 N = normalize(vN), g = (R.yzw - h) / e;
  float fuerza = uTipo > 1.5 ? 0.04 : 0.15;
  N = normalize(N - fuerza * (g - N * dot(g, N)));
  vec3 L = normalize(uLuz - vL), V = normalize(uCamL - vL), H = normalize(L + V + 1e-5);
  float nl = max(dot(N, L), 0.0), nv = max(dot(N, V), 0.0);
  vec3 alb = mix(uColA, uColB, clamp(vTinte * 0.7 + h * 0.5, 0.0, 1.0)) * (0.55 + 0.75 * h);
  vec3 c = alb * uColLuz * smoothstep(0.0, 0.10, nl) * (nl / (nl + nv + 0.15)) * 2.6;                 // Lommel-Seeliger: polvo sin brillo, como la Luna
  if (uTipo > 0.5 && uTipo < 1.5) c += uColLuz * pow(max(dot(N, H), 0.0), 40.0) * 0.45 * nl + alb * 0.05;          // hielo
  if (uTipo > 1.5) {                                                      // cristal: refleja y descompone la luz
    float f = elev(1.0 - nv, 3.0); vec3 iris = tono(fract(vTinte + dot(N, V) * 1.3 + h * 0.2 + uReal * 0.01));
    c = c * 0.45 + iris * (0.10 + 0.55 * f) * (0.35 + nl) + uColLuz * pow(max(dot(N, H), 0.0), 90.0) * 2.4;
  }
  c += alb * vec3(0.10, 0.11, 0.16) * 0.35;
  gl_FragColor = vec4(c, 1.0);
}`;

function geometria(rng, tipo, detalle) {
  if (tipo === 'cristal') {
    const n = 5 + Math.floor(rng() * 2), g = new THREE.CylinderGeometry(0.34, 0.42, 1.15, n, 1), a = new THREE.ConeGeometry(0.34, 0.5, n), b = new THREE.ConeGeometry(0.42, 0.42, n);
    a.translate(0, 0.825, 0); b.rotateX(Math.PI); b.translate(0, -0.785, 0);
    const pos = []; for (const x of [g, a, b]) { const y = x.toNonIndexed(); pos.push(...y.attributes.position.array); y.dispose(); x.dispose(); }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); o.computeVertexNormals(); return o;
  }
  const g = new THREE.IcosahedronGeometry(1, detalle), P = g.attributes.position, v = new THREE.Vector3();
  const esc = new THREE.Vector3(0.75 + rng() * 0.6, 0.6 + rng() * 0.45, 0.7 + rng() * 0.5);
  const ondas = Array.from({ length: 9 }, (_, i) => { const f = 1.2 + i * 0.75; return [new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize().multiplyScalar(f), rng() * 6.28, 0.20 / f]; });
  const crat = Array.from({ length: 5 }, () => [new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize(), 0.25 + rng() * 0.45, 0.06 + rng() * 0.10]);
  const cortes = Array.from({ length: 3 }, () => [new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize(), 0.72 + rng() * 0.2]);
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i).normalize(); let k = 1;
    for (const [d, f, a] of ondas) k += Math.sin(v.dot(d) * 2.6 + f) * a;
    for (const [d, r, h] of crat) { const x = v.angleTo(d) / r; if (x < 1.35) k += x < 1 ? h * (x * x - 1) : h * 0.35 * (1.35 - x) / 0.35; }
    v.multiplyScalar(k); for (const [d, c] of cortes) { const s = v.dot(d) - c; if (s > 0) v.addScaledVector(d, -s * 0.85); }     // caras partidas por choques
    v.multiply(esc); P.setXYZ(i, v.x, v.y, v.z);
  }
  // normales suaves aunque la malla no comparta vértices
  const m = new Map(), clave = (i) => `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`;
  g.computeVertexNormals(); const N = g.attributes.normal;
  for (let i = 0; i < P.count; i++) { const c = clave(i), a = m.get(c) || m.set(c, [0, 0, 0]).get(c); a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); }
  for (let i = 0; i < P.count; i++) { const a = m.get(clave(i)), l = Math.hypot(...a) || 1; N.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); }
  return g;
}

export function crearRocas({ datos, tipo = 'asteroides', semilla = 'rocas', max = 360, alcance = 26, detalle = 3, formas = 3 }) {
  const { aR, aPh, aW, aY, aS, aT } = datos, N = aR.length, rng = makeRng(semilla, 'rocas');
  const T = { asteroides: 0, escombros: 0, hielo: 1, cristal: 2 }[tipo] ?? 0;
  const cols = { asteroides: [0x5d5249, 0xa2917f], escombros: [0x6e4f3c, 0xb08a68], hielo: [0x8fa6bd, 0xe6f0fa], cristal: [0x8d7fd0, 0xe9e2ff] }[tipo] || [0x5d5249, 0xa2917f];
  const u = { uT: { value: 0 }, uReal: { value: 0 }, uLejos: { value: alcance }, uCamL: { value: new THREE.Vector3() }, uLuz: { value: new THREE.Vector3() }, uColLuz: { value: new THREE.Color(1, 1, 1) }, uColA: { value: new THREE.Color(cols[0]) }, uColB: { value: new THREE.Color(cols[1]) }, uTipo: { value: T } };
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u });
  const group = new THREE.Group(); group.name = 'rocas-3d'; group.visible = false;
  const por = Math.ceil(max / formas), mallas = [];
  for (let k = 0; k < formas; k++) {
    const base = geometria(rng, tipo, detalle), g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', base.attributes.position); g.setAttribute('normal', base.attributes.normal);
    const o = new THREE.InstancedBufferAttribute(new Float32Array(por * 4), 4), r = new THREE.InstancedBufferAttribute(new Float32Array(por * 4), 4), f = new THREE.InstancedBufferAttribute(new Float32Array(por * 3), 3);
    for (const a of [o, r, f]) a.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iOrb', o); g.setAttribute('iGiro', r); g.setAttribute('iForma', f); g.instanceCount = 0;
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; group.add(m); mallas.push({ g, o, r, f, m });
  }
  // La roca más grande del cinturón: sirve de sitio donde pararse a mirar
  let mayor = 0; for (let i = 1; i < N; i++) if (aS[i] > aS[mayor]) mayor = i;
  const h = (i, s) => { const x = Math.sin(i * 12.9898 + s * 78.233) * 43758.5453; return x - Math.floor(x); };
  const tam = (i) => aS[i] * (i === mayor ? 2.6 : 1.15);
  let prox = 0, tBase = 0;
  const DOS_PI = Math.PI * 2, dist = new Float32Array(N), idx = [];
  function elegir(t, cam) {
    idx.length = 0; const lim = alcance * alcance;
    for (let i = 0; i < N; i++) { const a = aPh[i] + t * aW[i], dx = Math.cos(a) * aR[i] - cam.x, dz = Math.sin(a) * aR[i] - cam.z, dy = aY[i] - cam.y, d = dx * dx + dy * dy + dz * dz; if (d < lim) { dist[i] = d; idx.push(i); } }
    if (idx.length > max) { idx.sort((a, b) => dist[a] - dist[b]); idx.length = max; u.uLejos.value = Math.sqrt(dist[idx[max - 1]]); } else u.uLejos.value = alcance;
    const n = new Array(formas).fill(0); tBase = t;
    for (const i of idx) {
      const k = i % formas, M = mallas[k], j = n[k]; if (j >= por) continue; n[k]++;
      M.o.setXYZW(j, aR[i], (aPh[i] + t * aW[i]) % DOS_PI, aW[i], aY[i]);
      const x = h(i, 1) - 0.5, y = h(i, 2) - 0.5, z = h(i, 3) - 0.5, l = Math.hypot(x, y, z) || 1; M.r.setXYZW(j, x / l, y / l, z / l, (h(i, 4) - 0.3) * 0.5 / (0.6 + tam(i) * 2));
      M.f.setXYZ(j, tam(i), aT[i], h(i, 5) * 6.28);
    }
    mallas.forEach((M, k) => { M.g.instanceCount = n[k]; M.m.visible = n[k] > 0; M.o.needsUpdate = M.r.needsUpdate = M.f.needsUpdate = true; });
  }
  let rMin = Infinity, rMax = 0, yMax = 0; for (let i = 0; i < N; i++) { rMin = Math.min(rMin, aR[i]); rMax = Math.max(rMax, aR[i]); yMax = Math.max(yMax, Math.abs(aY[i])); }
  return {
    group,
    posMayor(t, out) { const a = aPh[mayor] + t * aW[mayor]; return out.set(Math.cos(a) * aR[mayor], aY[mayor], Math.sin(a) * aR[mayor]); }, radioMayor: tam(mayor),
    /** t: días simulados · real: segundos · cam y luz: en ejes del cinturón */
    update(t, real, dt, cam, luz, color) {
      const r = Math.hypot(cam.x, cam.z), cerca = r > rMin - alcance && r < rMax + alcance && Math.abs(cam.y) < yMax + alcance;
      group.visible = cerca; if (!cerca) { prox = 0; return; }
      u.uReal.value = real; u.uCamL.value.copy(cam); u.uLuz.value.copy(luz); if (color) u.uColLuz.value.copy(color);
      prox -= dt; if (prox <= 0 || Math.abs(t - tBase) > 400) { prox = 0.2; elegir(t, cam); }
      u.uT.value = t - tBase;
    },
    dispose() { group.removeFromParent(); mat.dispose(); for (const M of mallas) M.g.dispose(); },
  };
}

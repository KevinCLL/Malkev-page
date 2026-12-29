// musgo.js · Musgo que guarda la luz: se enciende donde se le alumbra y la va devolviendo un buen rato, primero verde y al final azul. Dos dibujos y un programa.
//   const m = crearMusgo({ matas: [{ x, y, z, n: [nx, ny, nz], r }], color, frio, guarda }, motor)  →  Group con .paso(dt), .alumbra(p, radio, fuerza), .carga (0..1 de media), .cargas (una por mata), .llena(k)
import * as THREE from 'three';
import { lineal } from './obra.js';
import { GLSL } from './materia.js';

const VERT = /* glsl */`attribute vec4 aSitio; attribute vec4 aLado; attribute float aK; uniform float uHalo; varying vec3 vW, vN, vL; varying float vK, vA; varying vec2 vU;
void main(){
  vec3 n = normalize(aLado.xyz), t = normalize(abs(n.y) > .98 ? vec3(1., 0., 0.) : cross(n, vec3(0., 1., 0.))), b = cross(t, n); float s = sin(aLado.w), c = cos(aLado.w); vec3 p = position; p.xz = mat2(c, s, -s, c)*p.xz; mat3 M = mat3(t, n, b);
  float e = mix(aSitio.w, aSitio.w*2.1 + .2, uHalo); vec3 w = aSitio.xyz + M*(p*e) + n*(uHalo*.045); vW = w; vec3 q = normal; q.xz = mat2(c, s, -s, c)*q.xz; vN = M*q; vL = position*(1. + aSitio.w*3.) + aSitio.xyz*3.7; vK = aK; vA = fract(aLado.w*7.31); vU = position.xz; gl_Position = projectionMatrix*viewMatrix*vec4(w, 1.);
}`;
const FRAG = /* glsl */`varying vec3 vW, vN, vL; varying float vK, vA; varying vec2 vU; uniform float uHalo; uniform sampler2D uRuido; uniform vec3 uCalido, uFrio, uBase;
${GLSL}
void main(){
  float k = clamp(vK, 0., 1.); vec3 luz = mix(uFrio, uCalido, smoothstep(.08, .6, k))*(k*k*.4 + k*.6);
  if (uHalo > .5) { float r = clamp(1. - dot(vU, vU), 0., 1.), q = clamp(abs(dot(normalize(vN), normalize(uCam - vW)))*2.2, 0., 1.); gl_FragColor = vec4(luz*(r*r*.085*q), 0.); return; }
  vec3 N = normalize(vN), V = normalize(uCam - vW); float f = texture2D(uRuido, vL.xz*1.9 + vL.y*.7).r, g = texture2D(uRuido, vL.zy*4.3 + vL.x*.4).r, pelo = smoothstep(.25, .85, f*.45 + g*.55), nv = clamp(dot(N, V), 0., 1.), bor = (1. - nv)*(1. - nv);
  vec3 b = uBase*(.55 + .75*vA)*(.35 + pelo*.9), E = uAmbCielo*(.5 + .5*N.y) + uAmbSuelo*(.5 - .5*N.y) + uAmbMin + uSolColor*clamp(dot(N, uSolDir)*.75 + .25, 0., 1.) + luzViva(vW, N) + linterna(vW, N) + luzFaro(vW, N);
  gl_FragColor = vec4(min(b*E*(1. + bor*1.1) + luz*(.1 + pelo*pelo*.95)*(.4 + bor*.75 + .35*clamp(vN.y, 0., 1.)), 48.), 1.);
}`;
/** Un cojín bajo y con bultos, de base abierta. */
function cojin() { const n = 14, m = 5, P = [0, 0.62, 0], N = [0, 1, 0], I = []; for (let j = 1; j <= m; j++) { const t = j / m, y = 0.62 * Math.sqrt(1 - Math.pow(t, 2.4)) - (j === m ? 0.12 : 0); for (let i = 0; i < n; i++) { const a = (i + (j % 2) / 2) / n * 6.2832, r = t * (1 + 0.1 * Math.sin(a * 3 + 1) + 0.06 * Math.sin(a * 5 + 2) + 0.05 * Math.sin(a * 7 + j * 2.1)); P.push(Math.sin(a) * r, y * (1 + 0.14 * Math.sin(a * 4 + j * 2)), Math.cos(a) * r); } } for (let i = 0; i < n; i++) I.push(0, 1 + i, 1 + (i + 1) % n); for (let j = 1; j < m; j++) for (let i = 0; i < n; i++) { const a = 1 + (j - 1) * n + i, b = 1 + (j - 1) * n + (i + 1) % n, c = a + n, d = b + n; j % 2 ? I.push(a, c, b, b, c, d) : I.push(a, c, d, a, d, b); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); void N; return g; }
export function crearMusgo({ matas, color = '#58f0b4', frio = '#3d5bff', base = '#5f827e', guarda = 17 }, motor) {
  const n = matas.length, S = new Float32Array(n * 4), L = new Float32Array(n * 4), K = new Float32Array(n), U = motor.uniformes, c3 = c => ({ value: new THREE.Vector3(...lineal(c)) }), com = { ...U, uRuido: { value: motor.ruido }, uCalido: c3(color), uFrio: c3(frio), uBase: c3(base) }; const caja = new THREE.Box3();
  matas.forEach((m, i) => { S.set([m.x, m.y, m.z, m.r], i * 4); L.set([...(m.n || [0, 1, 0]), (i * 2.399) % 6.2832], i * 4); caja.expandByPoint(new THREE.Vector3(m.x, m.y, m.z)); }); const aS = new THREE.InstancedBufferAttribute(S, 4), aL = new THREE.InstancedBufferAttribute(L, 4), aK = new THREE.InstancedBufferAttribute(K, 1).setUsage(THREE.DynamicDrawUsage), grupo = new THREE.Group(), quad = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), esfera = caja.getBoundingSphere(new THREE.Sphere()); esfera.radius += 3;
  const hacer = (g, halo) => { const q = new THREE.InstancedBufferGeometry(); q.setIndex(g.index); q.setAttribute('position', g.attributes.position); q.setAttribute('normal', g.attributes.normal); q.setAttribute('aSitio', aS); q.setAttribute('aLado', aL); q.setAttribute('aK', aK); q.instanceCount = n; q.boundingSphere = esfera;
    const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...com, uHalo: { value: halo } }, transparent: !!halo, depthWrite: !halo, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: halo ? THREE.OneFactor : THREE.ZeroFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: halo ? -3 : 0, polygonOffsetUnits: halo ? -3 : 0 }); const o = new THREE.Mesh(q, m); o.renderOrder = halo ? 4 : 1; grupo.add(o); return o; };
  hacer(cojin(), 0); hacer(quad, 1); grupo.cargas = K; grupo.matas = matas; grupo.carga = 0; const cae = guarda;
  const suma = (i, e) => { K[i] = Math.min(1, K[i] + e); };
  /** Una luz que lo alumbra un momento: p, hasta dónde llega y cuánto. */
  grupo.alumbra = (p, radio, fuerza = 1) => { for (let i = 0; i < n; i++) { const x = S[i * 4] - p.x, y = S[i * 4 + 1] - p.y, z = S[i * 4 + 2] - p.z, d = Math.hypot(x, y, z); if (d < radio) suma(i, fuerza * (1 - d / radio)); } }; grupo.llena = k => { K.fill(k); };
  grupo.paso = dt => {
    const p = U.uLinternaPos.value, d = U.uLinternaDir.value, c = U.uLinternaColor.value, co = U.uLinternaCono.value, si = c.x > 0.05, f = Math.exp(-dt / cae), l = dt * 0.006; let t = 0;
    for (let i = 0; i < n; i++) { let k = K[i]; if (k > 0) k = Math.max(0, k * f - l); if (si) { const x = S[i * 4] - p.x, y = S[i * 4 + 1] - p.y, z = S[i * 4 + 2] - p.z, q = x * x + y * y + z * z; if (q < 420) { const r = Math.sqrt(q) || 1e-3, a = (x * d.x + y * d.y + z * d.z) / r; if (a > co.x) { const s = Math.min(1, (a - co.x) / (co.y - co.x)); k = Math.min(1, k + s * s * c.x / (0.6 + q * 0.1) * dt * 1.5); } } } K[i] = k; t += k; }
    grupo.carga = n ? t / n : 0; aK.needsUpdate = true;
  }; return grupo;
}

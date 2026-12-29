// mundo.js · Un mundo que se ve crecer desde la cabina, y las motas que pasan a los lados. Un rayo contra una esfera por píxel: el borde sale limpio a cualquier tamaño y todo es un solo dibujo.
//   const w = crearMundo(S, cap.mundo)      w.pon(k)   k: 0 lejísimos · 0,78 delante · 1 encima, con el horizonte a media ventana
//   aspecto: { a, b, c, bandas, nubes, mar, hielo, luces, anillo, aire (color, o false si no tiene), relieve, crateres (cuántos, hasta 14), sol, giro }      modelo: THREE => Object3D de radio 1, si no es un mundo
import * as THREE from 'three';
import { ruidoTex } from './cielo.js';
import { lineal } from './obra.js';

const VERT = /* glsl */`varying vec3 vD; void main(){ vec4 v = inverse(projectionMatrix)*vec4(position.xy, 1., 1.); vD = transpose(mat3(viewMatrix))*(v.xyz/v.w); gl_Position = vec4(position.xy, 1., 1.); }`;
const FRAG = /* glsl */`
varying vec3 vD; uniform vec3 uC, uSol, uColA, uColB, uColC, uAire, uAro, uEje; uniform float uR, uBandas, uNubes, uMar, uHielo, uLuces, uAnillo, uT, uVe, uRelieve; uniform mat3 uMarco; uniform sampler2D uRuido;
#ifdef CRATERES
uniform vec4 uCr[14];
#endif
float ruido(vec3 d, float e){ vec3 w = d*d; w *= w; w /= w.x + w.y + w.z + 1e-6; return texture2D(uRuido, d.zy*e + .11).r*w.x + texture2D(uRuido, d.xz*e + .43).r*w.y + texture2D(uRuido, d.xy*e + .71).r*w.z; }
void main(){
  vec3 d = normalize(vD); float b = dot(d, uC), cc = dot(uC, uC) - uR*uR, q2 = max(dot(uC, uC) - b*b, 0.), cerca = sqrt(q2)/uR, disc = max(b*b - cc, 0.), t = b - sqrt(disc);   // cerca: a cuántos radios pasa el rayo
  vec3 n = normalize(d*t - uC), q = uMarco*n; float px = max(length(fwidth(vD))/length(vD)*length(uC)/uR, 1e-5), dentro = b > 0. ? clamp(.5 + (1. - cerca)/px, 0., 1.) : 0., sol = dot(n, uSol);
  float f = ruido(q, .46)*.52 + ruido(q.yzx, 1.21)*.29 + ruido(q.zxy, 3.3)*.19, lat = q.y + (f - .5)*.2, ba = texture2D(uRuido, vec2(.31, lat*.9 + .2)).r*.62 + texture2D(uRuido, vec2(.77, lat*3.1)).r*.38, v = mix(f, ba, uBandas);
  vec3 t1 = normalize(cross(q, vec3(.31, .9, .3))), t2 = cross(q, t1), sq = uMarco*uSol; float r0 = ruido(q, 1.7) + ruido(q.zxy, 5.1)*.4, fi = .012; float re = (ruido(q + t1*fi, 1.7) + ruido((q + t1*fi).zxy, 5.1)*.4 - r0)*dot(t1, sq) + (ruido(q + t2*fi, 1.7) + ruido((q + t2*fi).zxy, 5.1)*.4 - r0)*dot(t2, sq); float hoyo = 0.;
  #ifdef CRATERES
  for (int i = 0; i < 14; i++) { vec4 k = uCr[i]; vec3 o = q - k.xyz; float e = length(o)/max(k.w, .001), z = e - 1., g = exp(-z*z*22.); hoyo += smoothstep(1., .8, e)*.5 - g*.35; re += dot(o/(e*k.w + 1e-4), sq)*(z*g*6. - smoothstep(1., .7, e)*e*.35)*-.035; }
  #endif
  sol -= clamp(re*uRelieve*3.4, -.3, .3); float dia = smoothstep(-.13, .42, sol)*smoothstep(-.2, .05, dot(n, uSol));
  vec3 c = mix(uColA, uColB, smoothstep(.27, .52, v)); c = mix(c, uColC, smoothstep(.55, .8, v)); c *= (.82 + .36*ruido(q.xzy, 7.3))*(1. - clamp(hoyo, -.4, .6)*.5);
  float agua = smoothstep(.525, .495, f)*uMar; vec3 h = normalize(uSol - d); c = mix(c, uColA*.55 + uAire*.05, agua); c += vec3(1., .93, .8)*(agua*pow(clamp(dot(n, h), 0., 1.), 90.)*1.8);
  c = mix(c, vec3(.82, .9, 1.), smoothstep(1.02 - uHielo*.95, 1.1 - uHielo*.8, abs(q.y) + (f - .5)*.5)*step(.001, uHielo));
  vec3 m = q + vec3(uT*.004, 0., 0.); float nu = smoothstep(.47, .72, ruido(m, .71)*.56 + ruido(m.zxy, 2.3)*.3 + ruido(m.yzx, 6.1)*.14)*uNubes; c = mix(c, vec3(.93, .91, 1.), nu*.9);
  float an = 0.; vec3 ac = vec3(0.); float dn = dot(d, uEje); { float s = abs(dn) > 1e-4 ? dot(uC, uEje)/dn : -1.; vec3 x = (d*s - uC)/uR; float ra = length(x), g = texture2D(uRuido, vec2(ra*.83, .5)).r*.62 + texture2D(uRuido, vec2(ra*3.9, .2)).r*.5; an = uAnillo*step(0., s)*smoothstep(1.34, 1.38, ra)*smoothstep(2.32, 2.24, ra)*clamp(g*1.7 - .38, 0., 1.)*(1. - dentro*step(t, s)); float p = dot(x, uSol); vec3 so = x - uSol*p; float um = p < 0. ? smoothstep(.93, 1.05, length(so)) : 1.; ac = uAro*(.025 + .42*um); }
  { float p = dot(n, uEje)/max(abs(dot(uSol, uEje)), .05); c *= 1. - .45*uAnillo*smoothstep(.1, .5, abs(p))*smoothstep(1.1, .7, abs(p)); }
  float noche = 1. - smoothstep(-.16, .06, dot(n, uSol)), ci = pow(clamp(ruido(q, 9.7)*1.25 - .1, 0., 1.), 7.)*smoothstep(.5, .62, f)*(1. - nu*.8);
  float canto = pow(clamp(1. - max(dot(n, -d), 0.), 0., 1.), 2.4); c = c*(dia*.6 + .004) + vec3(1., .72, .38)*(ci*noche*uLuces*3.2) + uAire*(canto*(dia*.5 + .01));
  float fuera = b > 0. ? exp(-max(cerca - 1., 0.)*13.)*.26 + exp(-max(cerca - 1., 0.)*3.4)*.035 : 0.; vec3 lim = normalize(d*b - uC + 1e-5); vec3 halo = uAire*(fuera*(1. - dentro)*smoothstep(-.45, .55, dot(lim, uSol)));
  vec3 r = c*dentro + halo; float a = dentro; r = r*(1. - an) + ac*an; a = a + (1. - a)*an; gl_FragColor = vec4(min(max(r*uVe, 0.), 48.), a*uVe);
}`;
const v3 = c => new THREE.Vector3(...lineal(c)), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = x => { x = lim(x); return x * x * (3 - 2 * x); };

export function crearMundo(S, { aspecto: a = {}, modelo = null } = {}) {
  const LEJOS = 100, AIRE = a.aire === false ? '#000000' : a.aire || a.c || '#b9a6ff', dir = new THREE.Vector3(), centro = new THREE.Vector3(), grupo = new THREE.Group(), sol = new THREE.Vector3(...(a.sol || [-0.72, 0.42, 0.5])).normalize(); let k = 0, t = 0, u = null, pieza = null;
  if (modelo) { pieza = modelo(THREE); const l = new THREE.DirectionalLight(a.luz || '#fff1dc', 3.2); l.position.copy(sol).multiplyScalar(10); grupo.add(pieza, l, l.target, new THREE.HemisphereLight('#8f7bff', '#1a1230', 0.55)); S.propio(grupo, { zona: 'cabina' }); }
  else {
    const eje = new THREE.Vector3(...(a.eje || [0.28, 1, 0.22])).normalize(), U = value => ({ value }), ruido = ruidoTex(); u = { uC: U(centro), uR: U(1), uSol: U(sol), uColA: U(v3(a.a || '#2a2150')), uColB: U(v3(a.b || '#6f5cc0')), uColC: U(v3(a.c || '#a48bff')), uAire: U(v3(AIRE)), uRelieve: U(a.relieve ?? (a.bandas > 0.4 ? 0 : 0.6)), uAro: U(v3(typeof a.anillo === 'string' ? a.anillo : '#d9c8ff')), uEje: U(eje), uBandas: U(a.bandas || 0), uNubes: U(a.nubes || 0), uMar: U(a.mar || 0), uHielo: U(a.hielo || 0), uLuces: U(a.luces || 0), uAnillo: U(a.anillo ? 1 : 0), uT: U(0), uVe: U(1), uMarco: U(new THREE.Matrix3()), uRuido: U(ruido) };
    if (a.crateres) { const r = S.azar(`crateres${a.a}`); u.uCr = U(Array.from({ length: 14 }, (_, i) => { const y = r() * 2 - 1, g = r() * 6.283, s = Math.sqrt(1 - y * y); return new THREE.Vector4(s * Math.cos(g), y, s * Math.sin(g), i < a.crateres ? 0.05 + Math.pow(r(), 2.2) * 0.34 : 0); })); }
    const m = new THREE.ShaderMaterial({ defines: a.crateres ? { CRATERES: 1 } : {}, vertexShader: VERT, fragmentShader: FRAG, uniforms: u, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; grupo.add(q); S.propio(grupo, { cubre: true, zona: 'cabina' }); S.alAcabar(() => ruido.dispose());
    const Q = new THREE.Quaternion().setFromUnitVectors(eje, new THREE.Vector3(0, 1, 0)), G = new THREE.Matrix4(), R = new THREE.Matrix4(); S.cada(dt => { t += dt; u.uT.value = t; G.makeRotationY((a.vuelta ?? 0.8) + t * (a.giro ?? 0.012)); u.uMarco.value.setFromMatrix4(G.multiply(R.makeRotationFromQuaternion(Q))); });
  }
  const w = { grupo, sol, get k() { return k; }, pon(q) {
    k = lim(q); const ang = 0.017 * Math.pow(modelo ? 38 : 56, k), baja = suave((k - 0.78) / 0.22), az = -0.05 - 0.08 * suave(k / 0.7) * (1 - baja), el = 0.05 + 0.08 * suave((k - 0.2) / 0.55) - baja * (modelo ? 0.24 : 0.86); dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); const c = S.camara?.position || centro.set(0, 0, 0);
    if (pieza) { const D = 30; pieza.position.copy(c).addScaledVector(dir, D); pieza.scale.setScalar(D * Math.sin(ang)); pieza.visible = ang > 0.002; } else { u.uR.value = LEJOS * Math.sin(ang); centro.copy(dir).multiplyScalar(LEJOS); } } }; if (pieza) S.cada(dt => { t += dt; pieza.rotation.y = t * (a.giro ?? 0.05) + 0.5; }); w.pon(0); return w;
}

const EST_V = /* glsl */`attribute vec4 aO; attribute float aF; uniform float uS, uV; varying float vA; void main(){ float z = mod(aO.z + uS, 64.) - 54.; vA = smoothstep(-54., -24., z)*(1. - smoothstep(-2., 6., z))*(1. - aF*.9)*aO.w; gl_Position = projectionMatrix*modelViewMatrix*vec4(aO.xy, z - aF*(.25 + uV*1.5), 1.); }`;
const EST_F = 'varying float vA; uniform float uV; void main(){ gl_FragColor = vec4(vec3(.72, .78, 1.)*(vA*clamp(uV, 0., 1.6)*.5), 1.); }';
/** Motas que se quedan atrás. `v`: lo deprisa que se va (0, parados). */
export function crearEstelas(S, n = 210) {
  const O = new Float32Array(n * 8), F = new Float32Array(n * 2), r = S.azar('estelas'); for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, d = 2.6 + Math.pow(r(), 0.7) * 15, o = [Math.sin(a) * d, 1 + Math.cos(a) * d, r() * 64, 0.25 + r() * 0.75]; O.set(o, i * 8); O.set(o, i * 8 + 4); F[i * 2 + 1] = 1; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); g.setAttribute('aO', new THREE.BufferAttribute(O, 4)); g.setAttribute('aF', new THREE.BufferAttribute(F, 1)); const m = new THREE.ShaderMaterial({ vertexShader: EST_V, fragmentShader: EST_F, uniforms: { uS: { value: 0 }, uV: { value: 0 } }, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }), l = new THREE.LineSegments(g, m); l.frustumCulled = false; l.renderOrder = -40; S.propio(l, { zona: 'cabina' });
  const e = { v: 0, objeto: l }; S.cada(dt => { m.uniforms.uV.value += (e.v - m.uniforms.uV.value) * (1 - Math.exp(-dt * 1.4)); m.uniforms.uS.value += dt * m.uniforms.uV.value * 17; l.visible = m.uniforms.uV.value > 0.01; }); return e;
}

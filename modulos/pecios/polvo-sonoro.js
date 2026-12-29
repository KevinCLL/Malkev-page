// polvo-sonoro.js · El polvo que flota en una nave dormida, que se enciende al pasarle una nota por encima: así el sonido también se ve, y se sabe de dónde sale.
//   const P = crearPolvoSonoro(S, { cajas: [[[x0, y0, z0], [x1, y1, z1], cuántas], …], semilla })      en `preparar`
//   P.onda(punto, '#7fe3ff', fuerza)      una bola de luz que crece desde ahí · P.reposo = 0..1, lo que se ve cuando no suena nada
import * as THREE from 'three';
const N = 8, VERTICE = `
attribute vec3 aQ; uniform float uT, uAlto, uReposo; uniform vec4 uOnda[${N}], uTinte[${N}]; varying vec3 vC;
void main() {
  vec3 p = position + vec3(sin(uT * .11 * aQ.z + aQ.x * 6.3), sin(uT * .16 * aQ.z + aQ.x * 12.1), cos(uT * .13 * aQ.z + aQ.x * 9.7)) * .1, c = vec3(.72, .62, 1.) * uReposo * (.3 + .7 * fract(aQ.x * 7.13));
  for (int i = 0; i < ${N}; i++) {
    vec3 d = p - uOnda[i].xyz; float l = length(d), e = max(uT - uOnda[i].w, 0.), f = l - e * 3.4, b = (f > 0. ? exp(-f * f * 70.) : exp(max(f, -20.) * 1.5)) * exp(-l * .11 - e * .3) * uTinte[i].a;
    c += uTinte[i].rgb * b * (1.6 + 4.4 * fract(aQ.x * 3.71)); p += d / max(l, .01) * (f > -.6 ? .05 : .0) * b;
  }
  vC = c; vec4 m = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * m; float s = aQ.y * uAlto / max(-m.z, .08); vC *= min(1., s * s * .55); gl_PointSize = clamp(s, 1.5, 14.);
}`, FRAGMENTO = 'varying vec3 vC; void main() { vec2 q = gl_PointCoord - .5; float a = max(0., 1. - dot(q, q) * 4.); gl_FragColor = vec4(vC * a * a, 0.); }';

export function crearPolvoSonoro(S, { cajas, semilla = 'polvo-sonoro', reposo = 0.05 } = {}) {
  const az = S.azar(semilla), n = cajas.reduce((a, c) => a + c[2], 0), P = new Float32Array(n * 3), Q = new Float32Array(n * 3); let i = 0;
  for (const [a, b, cuantas] of cajas) for (let j = 0; j < cuantas; j++, i++) { for (let k = 0; k < 3; k++) P[i * 3 + k] = a[k] + (b[k] - a[k]) * az(); Q[i * 3] = az(); Q[i * 3 + 1] = 0.004 + 0.009 * az() ** 2; Q[i * 3 + 2] = 0.6 + az(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aQ', new THREE.BufferAttribute(Q, 3));
  const u = { uT: { value: 0 }, uAlto: { value: 500 }, uReposo: { value: reposo }, uOnda: { value: Array.from({ length: N }, () => new THREE.Vector4(0, 0, 0, -99)) }, uTinte: { value: Array.from({ length: N }, () => new THREE.Vector4(0, 0, 0, 0)) } };
  const m = new THREE.ShaderMaterial({ vertexShader: VERTICE, fragmentShader: FRAGMENTO, uniforms: u, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), o = new THREE.Points(g, m), c = new THREE.Color(); let k = 0;
  o.frustumCulled = false; o.renderOrder = 21; o.userData.alto = h => { u.uAlto.value = h * 0.5 / Math.tan(34 * Math.PI / 180); }; S.propio(o); S.cada(dt => { u.uT.value += dt; });
  return { grupo: o, get reposo() { return u.uReposo.value; }, set reposo(v) { u.uReposo.value = v; },
    onda(p, color, fuerza = 1) { c.set(color); u.uOnda.value[k].set(p.x, p.y, p.z, u.uT.value); u.uTinte.value[k].set(c.r, c.g, c.b, fuerza); k = (k + 1) % N; } };
}

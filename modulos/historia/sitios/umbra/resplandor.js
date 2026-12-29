// resplandor.js · Lo que se ve de su luz desde lejos: el polvo que flota sobre la hondonada, dorado, y que asoma por encima de la duna. De cerca no hay resplandor, solo motas sueltas que suben sin prisa.
import * as THREE from 'three';
import { ADITIVA } from './suelo.js';

const V = 'uniform vec3 uCam, uNidoEn; varying vec3 vW; varying vec2 vQ; void main(){ vec2 d = normalize(uCam.xz - uNidoEn.xz + vec2(1e-4, 0.)); vQ = position.xy; vW = uNidoEn + vec3(d.y, 0., -d.x)*position.x + vec3(0., position.y + 1.3, 0.); gl_Position = projectionMatrix*viewMatrix*vec4(vW, 1.); }';
const F = `varying vec3 vW; varying vec2 vQ; uniform float uNidoK;
//COMUN
void main(){
  if (mundo(vW) > .5) discard; vec2 q = vQ*vec2(.62, 1.); float h = vW.y - texture2D(tAlto, enMapa(vW)).r, d = distance(vW, uCam), n = texture2D(tGrano, vQ*vec2(.045, .07) + uTiempo*vec2(.0011, -.0016)).w;
  float a = exp(-dot(q, q)*.62)*smoothstep(0., 1., h)*smoothstep(4., 13., d)*(.55 + .9*n)*(1. - smoothstep(3.6, 4.9, abs(vQ.x)))*(1. - smoothstep(1.9, 2.9, abs(vQ.y))); gl_FragColor = vec4(vec3(1., .60, .19)*(a*uNidoK*.16), 0.);
}`;
const MV = 'attribute vec3 aSer; uniform vec3 uNidoEn; uniform float uTiempo, uPx, uNidoK; varying vec3 vW; varying float vA; void main(){ float k = fract(uTiempo*(.018 + .022*aSer.x) + aSer.y), g = uTiempo*(.05 + .07*aSer.z) + aSer.x*6.283; vec3 p = position + vec3(sin(g)*.16, mix(.04, 2.5, k), cos(g*.83)*.16); float q = length(p - vec3(0., .75, 0.)); vW = uNidoEn + p; vA = uNidoK*sin(k*3.14159)*(.6 + .4*sin(uTiempo*(.7 + aSer.z) + aSer.y*40.))*1.5/(1. + q*q*.9); vec4 c = projectionMatrix*viewMatrix*vec4(vW, 1.); gl_Position = c; gl_PointSize = clamp(uPx*.0052*(.7 + .6*aSer.z)/max(c.w, .1), 1., 6.); }';
const MF = `varying vec3 vW; varying float vA;
//COMUN
void main(){ if (mundo(vW) > .5) discard; vec2 q = gl_PointCoord - .5; gl_FragColor = vec4(vec3(1., .70, .30)*(vA*(1. - smoothstep(.10, .25, dot(q, q)))), 0.); }`;

/** `en`: el centro de la hondonada. Se sube y se baja con `pon(k)`. */
export function crearResplandor(S, suelo, en, n = 70) {
  const uNidoK = { value: 0 }, uNidoEn = { value: new THREE.Vector3(en.x, en.y, en.z) }, uPx = { value: 540 }, azar = S.azar('resplandor'), P = [], A = []; for (let i = 0; i < n; i++) { const a = azar() * 6.28319, r = 2.3 * Math.sqrt(azar()); P.push(Math.cos(a) * r, 0, Math.sin(a) * r); A.push(azar(), azar(), azar()); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aSer', new THREE.Float32BufferAttribute(A, 3)); const halo = new THREE.Mesh(new THREE.PlaneGeometry(10, 6), suelo.mat(V, F, { uNidoK, uNidoEn }, { ...ADITIVA, side: THREE.DoubleSide })), motas = new THREE.Points(g, suelo.mat(MV, MF, { uNidoK, uNidoEn, uPx }, { ...ADITIVA }));
  for (const m of [halo, motas]) { m.frustumCulled = false; m.renderOrder = 7; m.visible = false; S.propio(m); } motas.userData.alto = h => { uPx.value = h; };
  return { halo, motas, pon(k) { uNidoK.value = k; halo.visible = motas.visible = k > 0.01; } };
}

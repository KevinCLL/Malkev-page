// Cabos que se tensan, se aflojan y siguen a lo que atan: una malla y un programa para todos.
//   const c = crearCabos(S, 3, { radio: 0.036, color: '#5a4c26' });  S.propio(c.objeto, { zona });   c.pon(i, desde, hasta, panza)
import * as THREE from 'three';
import { TAU, V } from './formas.js';

const VERT = (glsl, n) => /* glsl */`
attribute vec3 aC; uniform vec3 uA[${n}]; uniform vec4 uB[${n}]; uniform float uRadio; varying vec3 vP,vN; varying vec2 vU;
${glsl}
void main(){ int k=int(aC.z+0.5); vec3 a=uA[k],d=uB[k].xyz-a; float t=aC.x,p=uB[k].w*4.0; vec3 c=a+d*t; c.y-=p*t*(1.0-t); vec3 T=normalize(d-vec3(0.0,p*(1.0-2.0*t),0.0)+vec3(1e-4,0.0,0.0)),W=normalize(cross(T,vec3(0.0,1.0,0.0))+vec3(0.0,0.0,1e-4)),U=cross(W,T); vec3 n=W*cos(aC.y)+U*sin(aC.y); float l=distance(uCam,c); vP=c+n*max(uRadio,l*0.0011); vN=n; vU=vec2(t*length(d)/uRadio,aC.y*0.1591549); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0); }`;
const FRAG = (glsl) => /* glsl */`
varying vec3 vP,vN; varying vec2 vU; uniform vec3 uColor; uniform float uSolK;
${glsl}
void main(){ float x=vU.x*0.17+vU.y*3.0,w=fwidth(x),s=abs(fract(x)-0.5)*2.0,f=clamp(w*1.6,0.0,1.0); vec3 N=normalize(vN); float surco=mix(smoothstep(1.0,0.55,s),0.75,f); vec3 c=uColor*(0.45+0.65*surco)*(0.92+0.16*mix(sin(vU.x*2.1+vU.y*40.0),0.0,f)); N=normalize(N+cross(N,vec3(0.0,1.0,0.0))*(fract(x)-0.5)*0.7*(1.0-f));
  vec3 L=mix(uAmbSuelo,uAmbCielo,N.y*0.5+0.5)+uSolColor*uSolK*max(dot(N,uSolDir),0.0)+luzViva(vP,N)+linterna(vP,N); gl_FragColor=vec4(clamp(niebla(c*L,vP),0.0,48.0),1.0); }`;

export function crearCabos(S, n, { radio = 0.036, color = '#6a5a2e', tramos = 30, lados = 6 } = {}) {
  const A = [], I = []; for (let k = 0; k < n; k++) { const o = A.length / 3; for (let i = 0; i <= tramos; i++) for (let j = 0; j <= lados; j++) A.push(i / tramos, j / lados * TAU, k); for (let i = 0; i < tramos; i++) for (let j = 0; j < lados; j++) { const a = o + i * (lados + 1) + j, b = a + lados + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(A.length), 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(I);
  const a = Array.from({ length: n }, () => V()), b = Array.from({ length: n }, () => new THREE.Vector4(1, 0, 0, 0)), u = { ...S.uniformes, uA: { value: a }, uB: { value: b }, uRadio: { value: radio }, uColor: { value: new THREE.Color(color) }, uSolK: { value: 1 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT(S.glsl, n), fragmentShader: FRAG(S.glsl), uniforms: u, side: THREE.DoubleSide })); m.frustumCulled = false; m.name = 'cabos'; return { objeto: m, uniformes: u, pon(i, desde, hasta, panza = 0) { a[i].copy(desde); b[i].set(hasta.x, hasta.y, hasta.z, panza); } };
}

// parpados.js · Los párpados del capitán: dos cortinas curvas que se juntan un poco por debajo de donde se mira. Cerrados no son negros del todo: si al otro lado hay luz, se nota.
//   const O = crearParpados(S)      en `preparar`
//   O.k = 0..1 (abiertos, cerrados) · O.luz = 0..1 (la que los atraviesa)
import * as THREE from 'three';
const FRAGMENTO = `uniform float uK, uLuz; varying vec2 v;
void main() {
  float h = mix(2.7, -.2, uK), a = 1. - v.x * v.x * .5, s = mix(.42, .07, uK), y = v.y + .12; float abre = smoothstep(-s, s, h * a - y) * smoothstep(-s, s, y + h * a * .82);
  vec3 c = mix(vec3(.006, .004, .012), vec3(.105, .026, .02) * (1.1 - .5 * dot(v, v) * .5), uLuz); gl_FragColor = vec4(c, 1. - abre);
}`;
export function crearParpados(S) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const u = { uK: { value: 0 }, uLuz: { value: 0 } }, m = new THREE.ShaderMaterial({ vertexShader: 'varying vec2 v; void main() { v = position.xy; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: FRAGMENTO, uniforms: u, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }), o = new THREE.Mesh(g, m);
  o.frustumCulled = false; o.renderOrder = 900; o.visible = false; S.propio(o);
  return { grupo: o, get k() { return u.uK.value; }, set k(v) { u.uK.value = v; o.visible = v > 0.002; }, get luz() { return u.uLuz.value; }, set luz(v) { u.uLuz.value = v; } };
}

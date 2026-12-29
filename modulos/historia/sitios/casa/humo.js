// humo.js · Humo y vaho: una cinta de aire que mira a la cámara, sube y se deshace. Un programa para todos.
//   const h = crearHumo(S, { x, y, z, alto, ancho, color, fuerza, vel }, { zona })   →   { malla, fuerza (0..1, se puede tocar) }
import * as THREE from 'three';

const V = /* glsl */`uniform vec3 uCam, uPie; uniform vec2 uTam; varying vec2 vU; varying float vK; void main(){ vec2 d = uCam.xz - uPie.xz; float l = max(length(d), 1e-3); d /= l; vU = uv; vK = clamp(l/uTam.x - .35, 0., 1.); vec3 p = uPie + vec3(d.y, 0., -d.x)*(position.x*uTam.x) + vec3(0., uv.y*uTam.y, 0.); gl_Position = projectionMatrix*viewMatrix*vec4(p, 1.); }`;
const F = /* glsl */`varying vec2 vU; varying float vK; uniform sampler2D uRuido; uniform vec3 uColor; uniform float uTiempo, uK, uVel, uSem;
void main(){ float y = clamp(vU.y, 0., 1.), t = uTiempo*uVel; float a = texture2D(uRuido, vec2(.13 + uSem, y*.55 - t)).r - .5, x = (vU.x - .5)*2. - a*2.1*y - .35*y*y; float an = .11 + .62*sqrt(y), b = clamp(1. - x*x/(an*an), 0., 1.);
  float n = texture2D(uRuido, vec2(x*.24 + uSem*3., y*.8 - t*1.7)).r*.62 + texture2D(uRuido, vec2(x*.6 + .4, y*1.9 - t*2.9 + uSem)).r*.38; float k = b*b*smoothstep(.24, .74, n)*smoothstep(0., .07, y)*(1. - y)*(1. - y*.3)*uK*vK; gl_FragColor = vec4(uColor*k, k*.55); }`;
const plano = new THREE.PlaneGeometry(1, 1);
export function crearHumo(S, { x, y, z, alto = 1, ancho = 0.4, color = '#cfc4e6', fuerza = 0.3, vel = 0.1 }, op = {}) {
  const h = { malla: null, get fuerza() { return this._f; }, set fuerza(v) { this._f = v; if (this.malla) { this.malla.material.uniforms.uK.value = v * fuerza; this.malla.visible = v > 0.005; } }, _f: 1, pon(X, Y, Z) { this.malla?.material.uniforms.uPie.value.set(X, Y, Z); } }; if (S.horno) return h;
  const m = new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: F, uniforms: { uCam: S.uniformes.uCam, uTiempo: S.uniformes.uTiempo, uRuido: { value: S.ruido }, uPie: { value: new THREE.Vector3(x, y, z) }, uTam: { value: new THREE.Vector2(ancho, alto) }, uColor: { value: new THREE.Vector3(...S.lineal(color)) }, uK: { value: fuerza }, uVel: { value: vel }, uSem: { value: (x * 7.3 + z * 3.1) % 1 } }, transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  h.malla = new THREE.Mesh(plano.clone(), m); h.malla.frustumCulled = false; h.malla.renderOrder = 12; S.propio(h.malla, op); return h;
}

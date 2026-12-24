// resplandor.js · Resplandor (bloom) redondo y suave para EffectComposer
//
// El UnrealBloomPass de three recorta sus gaussianas y deja halos cuadrados alrededor de los puntos
// muy brillantes. Este baja la imagen por niveles con un filtro de 13 muestras y la vuelve a subir con
// uno de tienda: el halo cae como 1/r², igual que el deslumbramiento de una lente, y cuesta menos.
// Si a la imagen le llega un píxel imposible (NaN, infinito), aquí se queda: no entra en el halo y se rellena con sus vecinos.
//
//   composer.addPass(new Resplandor({ fuerza: 0.8, umbral: 0.8, niveles: 6 }))

import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { SEGURO_GLSL } from './seguro.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

const BAJAR = /* glsl */`
uniform sampler2D tA; uniform vec2 uTx; uniform float uUmbral, uRodilla;
varying vec2 vUv;
#ifdef PRIMERO
${SEGURO_GLSL}
vec3 L(float x, float y){ return min(limpio(texture2D(tA, vUv + vec2(x, y) * uTx).rgb), vec3(40.0)); }
#else
vec3 L(float x, float y){ return texture2D(tA, vUv + vec2(x, y) * uTx).rgb; }
#endif
float peso(vec3 c){ return 1.0 / (1.0 + max(c.r, max(c.g, c.b)) * 0.25); }
void main(){
  vec3 a = L(-2.0, 2.0), b = L(0.0, 2.0), c = L(2.0, 2.0), d = L(-2.0, 0.0), e = L(0.0, 0.0), f = L(2.0, 0.0), g = L(-2.0, -2.0), h = L(0.0, -2.0), i = L(2.0, -2.0);
  vec3 j = L(-1.0, 1.0), k = L(1.0, 1.0), l = L(-1.0, -1.0), m = L(1.0, -1.0);
#ifdef PRIMERO
  // Media ponderada por brillo: un píxel suelto muy brillante no parpadea al moverse
  vec3 g0 = (j + k + l + m) * 0.25, g1 = (a + b + d + e) * 0.25, g2 = (b + c + e + f) * 0.25, g3 = (d + e + g + h) * 0.25, g4 = (e + f + h + i) * 0.25;
  float w0 = 0.5 * peso(g0), w1 = 0.125 * peso(g1), w2 = 0.125 * peso(g2), w3 = 0.125 * peso(g3), w4 = 0.125 * peso(g4);
  vec3 o = (g0 * w0 + g1 * w1 + g2 * w2 + g3 * w3 + g4 * w4) / (w0 + w1 + w2 + w3 + w4);
  float br = max(o.r, max(o.g, o.b)), s = clamp(br - uUmbral + uRodilla, 0.0, 2.0 * uRodilla);
  s = s * s / (4.0 * uRodilla + 1e-4);
  o *= max(s, br - uUmbral) / max(br, 1e-4);
#else
  vec3 o = e * 0.125 + (a + c + g + i) * 0.03125 + (b + d + f + h) * 0.0625 + (j + k + l + m) * 0.125;
#endif
  gl_FragColor = vec4(max(o, 0.0), 1.0);
}`;

const TIENDA = /* glsl */`
vec3 tienda(sampler2D t, vec2 uv, vec2 d){
  vec3 s = texture2D(t, uv).rgb * 4.0;
  s += (texture2D(t, uv + vec2(d.x, 0.0)).rgb + texture2D(t, uv - vec2(d.x, 0.0)).rgb + texture2D(t, uv + vec2(0.0, d.y)).rgb + texture2D(t, uv - vec2(0.0, d.y)).rgb) * 2.0;
  s += texture2D(t, uv + d).rgb + texture2D(t, uv - d).rgb + texture2D(t, uv + vec2(d.x, -d.y)).rgb + texture2D(t, uv + vec2(-d.x, d.y)).rgb;
  return s / 16.0;
}`;
const SUBIR = /* glsl */`uniform sampler2D tA; uniform vec2 uTx; uniform float uPeso; varying vec2 vUv; ${TIENDA}
void main(){ gl_FragColor = vec4(tienda(tA, vUv, uTx) * uPeso, 1.0); }`;
const JUNTAR = /* glsl */`uniform sampler2D tDiffuse, tA; uniform vec2 uTx, uPx; uniform float uFuerza; varying vec2 vUv; ${SEGURO_GLSL}${TIENDA}
vec4 vecino(float x, float y){ vec3 c = texture2D(tDiffuse, vUv + vec2(x, y) * uPx).rgb; return imposible(c) ? vec4(0.0) : vec4(max(c, 0.0), 1.0); }
void main(){
  vec4 c = texture2D(tDiffuse, vUv);
  if (imposible(c.rgb)) { vec4 s = vecino(2.0, 0.0) + vecino(-2.0, 0.0) + vecino(0.0, 2.0) + vecino(0.0, -2.0); c = vec4(s.rgb / max(s.a, 1.0), 1.0); }
  gl_FragColor = vec4(max(c.rgb, 0.0) + tienda(tA, vUv, uTx) * uFuerza, c.a);
}`;

export class Resplandor extends Pass {
  constructor({ fuerza = 0.8, umbral = 0.8, rodilla = 0.35, niveles = 6, anchura = 0.85, escala = 2 } = {}) {
    super();
    this.fuerza = fuerza; this.niveles = niveles; this.anchura = anchura; this.escala = escala;
    const m = (frag, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false, ...extra });
    const tx = () => ({ value: new THREE.Vector2() });
    this._primero = m(BAJAR, { tA: { value: null }, uTx: tx(), uUmbral: { value: umbral }, uRodilla: { value: rodilla } }, { defines: { PRIMERO: 1 } });
    this._bajar = m(BAJAR, { tA: { value: null }, uTx: tx(), uUmbral: { value: 0 }, uRodilla: { value: 0 } });
    this._subir = m(SUBIR, { tA: { value: null }, uTx: tx(), uPeso: { value: 1 } }, { transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    this._juntar = m(JUNTAR, { tDiffuse: { value: null }, tA: { value: null }, uTx: tx(), uPx: tx(), uFuerza: { value: 1 } });
    this._quad = new FullScreenQuad(); this._rt = [];
    this.setSize(4, 4);
  }
  /** Los materiales que usa, para compilarlos antes de estrenarlo */
  get materiales() { return [this._primero, this._bajar, this._subir, this._juntar]; }
  get umbral() { return this._primero.uniforms.uUmbral.value; }
  set umbral(v) { this._primero.uniforms.uUmbral.value = v; }
  setSize(w, h) {
    let n = 0, x = Math.max(1, Math.round(w / this.escala)), y = Math.max(1, Math.round(h / this.escala));
    for (; n < this.niveles; n++) {
      if (!this._rt[n]) this._rt[n] = new THREE.WebGLRenderTarget(x, y, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
      else this._rt[n].setSize(x, y);
      x = Math.max(1, x >> 1); y = Math.max(1, y >> 1);
    }
  }
  _pinta(renderer, mat, destino) { this._quad.material = mat; renderer.setRenderTarget(destino); this._quad.render(renderer); }
  render(renderer, writeBuffer, readBuffer) {
    const rt = this._rt, n = rt.length, ac = renderer.autoClear; renderer.autoClear = false;
    let u = this._primero.uniforms; u.tA.value = readBuffer.texture; u.uTx.value.set(this.escala / 2 / readBuffer.width, this.escala / 2 / readBuffer.height); this._pinta(renderer, this._primero, rt[0]);
    u = this._bajar.uniforms;
    for (let i = 1; i < n; i++) { u.tA.value = rt[i - 1].texture; u.uTx.value.set(1 / rt[i - 1].width, 1 / rt[i - 1].height); this._pinta(renderer, this._bajar, rt[i]); }
    u = this._subir.uniforms; u.uPeso.value = this.anchura; let suma = 1;
    for (let i = n - 2; i >= 0; i--) { u.tA.value = rt[i + 1].texture; u.uTx.value.set(1 / rt[i + 1].width, 1 / rt[i + 1].height); this._pinta(renderer, this._subir, rt[i]); }
    for (let i = 1, k = 1; i < n; i++) { k *= this.anchura; suma += k; }
    u = this._juntar.uniforms; u.tDiffuse.value = readBuffer.texture; u.tA.value = rt[0].texture; u.uTx.value.set(1 / rt[0].width, 1 / rt[0].height); u.uPx.value.set(1 / readBuffer.width, 1 / readBuffer.height); u.uFuerza.value = this.fuerza / suma;
    this._pinta(renderer, this._juntar, this.renderToScreen ? null : writeBuffer);
    renderer.autoClear = ac;
  }
  dispose() { for (const r of this._rt) r.dispose(); this._rt.length = 0; for (const m of this.materiales) m.dispose(); this._quad.dispose(); }
}

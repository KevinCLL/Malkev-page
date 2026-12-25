// revelado.js · Último paso de la imagen: suma el resplandor, la pasa a color de pantalla y limpia los bordes.
// El MSAA promedia en HDR, antes del tono, y donde el casco al sol corta con el vacío deja dientes de sierra. Aquí se
// suavizan ya en color de pantalla (FXAA) y solo donde hay casco: el cielo se pinta con alfa 0 y sus estrellas no se tocan.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

const FRAG_TONO = /* glsl */`
#include <tonemapping_pars_fragment>
uniform highp sampler2D tImagen, tHalo; uniform float uHalo; varying vec2 vUv;
void main(){
  vec4 t = max(texture2D(tImagen, vUv), 0.);
  vec3 c = sRGBTransferOETF(vec4(ACESFilmicToneMapping(t.rgb + texture2D(tHalo, vUv).rgb*uHalo), 1.)).rgb;
  float trama = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5;   // sin escalones en los degradados casi negros
  gl_FragColor = vec4(c + trama/255., clamp(t.a, 0., 1.));
}`;

const FRAG_BORDES = /* glsl */`
uniform sampler2D tImagen; uniform vec2 uTexel; uniform float uNitidez; varying vec2 vUv;
vec4 lee(vec2 p){ return textureLod(tImagen, p, 0.); }
float luz(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
void main(){
  vec4 M = lee(vUv), N = lee(vUv + vec2(0., uTexel.y)), S = lee(vUv - vec2(0., uTexel.y)), E = lee(vUv + vec2(uTexel.x, 0.)), O = lee(vUv - vec2(uTexel.x, 0.));
  float m = luz(M.rgb), n = luz(N.rgb), s = luz(S.rgb), e = luz(E.rgb), o = luz(O.rgb);
  float alto = max(m, max(max(n, s), max(e, o))), bajo = min(m, min(min(n, s), min(e, o))), rango = alto - bajo;
  float casco = max(M.a, max(max(N.a, S.a), max(E.a, O.a)));
  if (casco < .5 || rango < max(.0312, alto*.125)) {   // sin borde: solo devuelve la nitidez que quita ampliar la imagen
    vec3 c = M.rgb + (M.rgb - (N.rgb + S.rgb + E.rgb + O.rgb)*.25)*uNitidez;
    gl_FragColor = vec4(clamp(c, min(M.rgb, min(min(N.rgb, S.rgb), min(E.rgb, O.rgb))), max(M.rgb, max(max(N.rgb, S.rgb), max(E.rgb, O.rgb)))), 1.); return;
  }
  float ne = luz(lee(vUv + uTexel).rgb), so = luz(lee(vUv - uTexel).rgb), se = luz(lee(vUv + vec2(uTexel.x, -uTexel.y)).rgb), no = luz(lee(vUv + vec2(-uTexel.x, uTexel.y)).rgb);
  float sub = clamp(abs((2.*(n + s + e + o) + ne + no + se + so)/12. - m)/rango, 0., 1.); sub = sub*sub*(3. - 2.*sub); sub = sub*sub*.55;
  bool plano = 2.*abs(n + s - 2.*m) + abs(ne + se - 2.*e) + abs(no + so - 2.*o) >= 2.*abs(e + o - 2.*m) + abs(ne + no - 2.*n) + abs(se + so - 2.*s);
  float paso = plano ? uTexel.y : uTexel.x, l1 = plano ? n : e, l2 = plano ? s : o, g1 = abs(l1 - m), g2 = abs(l2 - m), corte = .25*max(g1, g2), media = .5*(l1 + m);
  if (g1 < g2) { paso = -paso; media = .5*(l2 + m); }
  vec2 a = vUv + (plano ? vec2(0., paso*.5) : vec2(paso*.5, 0.)), b = a, d = plano ? vec2(uTexel.x, 0.) : vec2(0., uTexel.y);
  a -= d; b += d; float la = luz(lee(a).rgb) - media, lb = luz(lee(b).rgb) - media; bool fa = abs(la) >= corte, fb = abs(lb) >= corte;
  for (int i = 0; i < 8; i++) {   // recorre el borde hacia los dos lados hasta donde acaba el escalón
    if (fa && fb) break; float k = i < 1 ? 1.5 : i < 5 ? 2. : i < 7 ? 4. : 8.;
    if (!fa) { a -= d*k; la = luz(lee(a).rgb) - media; fa = abs(la) >= corte; }
    if (!fb) { b += d*k; lb = luz(lee(b).rgb) - media; fb = abs(lb) >= corte; }
  }
  float da = plano ? vUv.x - a.x : vUv.y - a.y, db = plano ? b.x - vUv.x : b.y - vUv.y;
  float mueve = ((da < db ? la : lb) < 0.) != (m - media < 0.) ? .5 - min(da, db)/(da + db) : 0.; mueve = max(mueve, sub)*paso;
  gl_FragColor = vec4(lee(vUv + (plano ? vec2(0., mueve) : vec2(mueve, 0.))).rgb, 1.);
}`;

/** UnrealBloomPass (r160) corta la gaussiana a una sigma y deja un cuadrado alrededor de cada luz fuerte. Con estos pesos el halo sale redondo.
 *  Además pone techo a lo que entra en el resplandor (el disco del sol ronda 46): un píxel suelto disparado no enciende media pantalla. */
export function haloRedondo(bloom, corte = 2.3) {
  for (const m of bloom.separableBlurMaterials) { const c = m.uniforms.gaussianCoefficients.value, s = m.defines.KERNEL_RADIUS / corte; for (let i = 0; i < c.length; i++) c[i] = 0.39894 * Math.exp(-0.5 * i * i / (s * s)) / s; }
  const f = bloom.materialHighPassFilter; f.fragmentShader = f.fragmentShader.replace('vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = clamp( texture2D( tDiffuse, vUv ), 0., 48. );'); f.needsUpdate = true;
  return bloom;
}

/** Pasa a pantalla la imagen HDR con el resplandor de `bloom` ya sumado. `escala` (0–1) es la de la imagen respecto al lienzo. */
export class Revelado extends Pass {
  constructor(bloom) {
    super(); this.needsSwap = false; this.bloom = bloom; this.escala = 1;
    // el resplandor se suma aquí: su propia mezcla sobre la imagen costaría resolver otra vez el MSAA entero
    const q = bloom.fsQuad, pinta = q.render.bind(q); q.render = r => { if (q.material !== bloom.blendMaterial) pinta(r); };
    this.rt = new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, generateMipmaps: false });
    const base = { vertexShader: VERT, depthTest: false, depthWrite: false, toneMapped: false };
    this.tono = new THREE.ShaderMaterial({ ...base, fragmentShader: FRAG_TONO, uniforms: { tImagen: { value: null }, tHalo: { value: bloom.renderTargetsHorizontal[0].texture }, uHalo: { value: 1 }, toneMappingExposure: { value: 1 } } });
    this.bordes = new THREE.ShaderMaterial({ ...base, fragmentShader: FRAG_BORDES, uniforms: { tImagen: { value: this.rt.texture }, uTexel: { value: new THREE.Vector2() }, uNitidez: { value: 0 } } });
    this.quad = new FullScreenQuad(this.tono);
  }
  /** Los materiales de todos los pases, en escenas de mentira, para prepararlos por adelantado: [los que pintan en destinos, el que pinta en el lienzo]. */
  escenas() {
    const g = this._g ||= new THREE.PlaneGeometry(), b = this.bloom, con = ms => { const e = new THREE.Scene(); for (const m of ms) e.add(new THREE.Mesh(g, m)); return e; };
    return [con([b.materialHighPassFilter, ...b.separableBlurMaterials, b.compositeMaterial, this.tono]), con([this.bordes])];
  }
  setSize(w, h) { this.rt.setSize(w, h); this.bordes.uniforms.uTexel.value.set(1 / w, 1 / h); }
  render(renderer, _, lectura) {
    const ac = renderer.autoClear; renderer.autoClear = false;
    const u = this.tono.uniforms; u.tImagen.value = lectura.texture; u.uHalo.value = this.bloom.enabled ? 1 : 0; u.toneMappingExposure.value = renderer.toneMappingExposure;
    this.quad.material = this.tono; renderer.setRenderTarget(this.rt); this.quad.render(renderer);
    this.bordes.uniforms.uNitidez.value = Math.min(0.5, Math.max(0, 1 - this.escala) * 1.1);
    this.quad.material = this.bordes; renderer.setRenderTarget(null); this.quad.render(renderer);
    renderer.autoClear = ac;
  }
  dispose() { this._g?.dispose(); this.rt.dispose(); this.tono.dispose(); this.bordes.dispose(); this.quad.dispose(); }
}

/** Pinta varias escenas seguidas en un destino con MSAA sin resolverlo tras cada una (three lo hace siempre): basta con resolver en la última. */
export function sinResolver(renderer, pintar) {
  const gl = renderer.getContext(), antes = ['blitFramebuffer', 'invalidateFramebuffer'].map(k => [k, Object.getOwnPropertyDescriptor(gl, k)]);
  for (const [k] of antes) gl[k] = () => {};
  try { pintar(); } finally { for (const [k, d] of antes) { delete gl[k]; if (d) Object.defineProperty(gl, k, d); } }
}

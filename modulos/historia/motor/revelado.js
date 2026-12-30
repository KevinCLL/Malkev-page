// revelado.js · De la imagen en HDR a la pantalla: halo de luz, exposición, tono, viñeta, grano y bordes limpios. Cuatro programas cortos.
// Avisos aprendidos en la nave: un píxel roto o disparado se recorta antes de repartir el halo; el tamaño solo se cambia justo antes de pintar; el fundido a negro va aquí y no en una capa de la página.
import * as THREE from 'three';

const VERT = 'varying vec2 vUv; void main(){ vUv = position.xy*.5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
const SANO = 'vec3 sano(vec3 c){ if (any(isnan(c)) || any(isinf(c))) return vec3(0.); return clamp(c, 0., 48.); }';
const BAJA = /* glsl */`
uniform sampler2D tDe; uniform vec2 uTexel; uniform float uUmbral; varying vec2 vUv; ${SANO}
vec3 lee(vec2 d){ vec3 c = sano(texture2D(tDe, vUv + d*uTexel).rgb); if (uUmbral > 0.) { float l = max(c.r, max(c.g, c.b)), s = clamp(l - uUmbral + .5, 0., 1.); c *= max(s*s*.5, l - uUmbral)/max(l, 1e-4); c /= 1. + max(c.r, max(c.g, c.b))*.12; } return c; }
void main(){
  vec3 a = lee(vec2(-1.)) + lee(vec2(1., -1.)) + lee(vec2(-1., 1.)) + lee(vec2(1.)), b = lee(vec2(-2., 0.)) + lee(vec2(2., 0.)) + lee(vec2(0., -2.)) + lee(vec2(0., 2.)), c = lee(vec2(0.));
  gl_FragColor = vec4(a*.17 + b*.05 + c*.12, 1.);
}`;
const SUBE = /* glsl */`
uniform sampler2D tDe, tMas; uniform vec2 uTexel; uniform float uMezcla; varying vec2 vUv;
void main(){
  vec3 s = texture2D(tDe, vUv).rgb*4.; s += (texture2D(tDe, vUv + vec2(uTexel.x, 0.)).rgb + texture2D(tDe, vUv - vec2(uTexel.x, 0.)).rgb + texture2D(tDe, vUv + vec2(0., uTexel.y)).rgb + texture2D(tDe, vUv - vec2(0., uTexel.y)).rgb)*2.;
  s += texture2D(tDe, vUv + uTexel).rgb + texture2D(tDe, vUv - uTexel).rgb + texture2D(tDe, vUv + vec2(uTexel.x, -uTexel.y)).rgb + texture2D(tDe, vUv + vec2(-uTexel.x, uTexel.y)).rgb;
  gl_FragColor = vec4(texture2D(tMas, vUv).rgb + s/16.*uMezcla, 1.);
}`;
const TONO = /* glsl */`
uniform sampler2D tImagen, tHalo; uniform float uHalo, uExpo, uVelo, uVina, uGrano, uSat, uSemilla; uniform vec3 uTinte, uVeloColor; varying vec2 vUv; ${SANO}
vec3 aces(vec3 v){ v = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777)*(v/.6); vec3 a = v*(v + .0245786) - .000090537, b = v*(.983729*v + .4329510) + .238081; return mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602)*(a/b); }
void main(){
  vec3 c = sano(texture2D(tImagen, vUv).rgb) + texture2D(tHalo, vUv).rgb*uHalo; vec2 d = vUv - .5; float v = 1. - dot(d, d)*uVina; c *= uExpo*v*uTinte;
  c = clamp(aces(c), 0., 1.); float l = dot(c, vec3(.2126, .7152, .0722)); c = clamp(mix(vec3(l), c, uSat), 0., 1.);
  c = mix(c*12.92, 1.055*pow(max(c, vec3(1e-6)), vec3(.41666)) - .055, step(.0031308, c));
  float n = fract(52.9829189*fract(dot(gl_FragCoord.xy + uSemilla*vec2(47., 17.), vec2(.06711056, .00583715)))) - .5;
  c += n*(1./255. + uGrano*(1. - l)); gl_FragColor = vec4(mix(c, uVeloColor, uVelo), 1.);
}`;
const BORDES = /* glsl */`
uniform sampler2D tDe; uniform vec2 uTexel; varying vec2 vUv;
float luz(vec3 c){ return dot(c, vec3(.299, .587, .114)); }
void main(){
  vec3 M = texture2D(tDe, vUv).rgb; float m = luz(M), a = luz(texture2D(tDe, vUv + vec2(-uTexel.x, -uTexel.y)).rgb), b = luz(texture2D(tDe, vUv + vec2(uTexel.x, -uTexel.y)).rgb), c = luz(texture2D(tDe, vUv + vec2(-uTexel.x, uTexel.y)).rgb), d = luz(texture2D(tDe, vUv + uTexel).rgb);
  float lo = min(m, min(min(a, b), min(c, d))), hi = max(m, max(max(a, b), max(c, d)));
  if (hi - lo < max(.045, hi*.14)) { gl_FragColor = vec4(M, 1.); return; }
  vec2 g = vec2(-((a + b) - (c + d)), (a + c) - (b + d)); float r = max((a + b + c + d)*.03125, .0078); g = clamp(g/(min(abs(g.x), abs(g.y)) + r), -8., 8.)*uTexel;
  vec3 A = .5*(texture2D(tDe, vUv - g*.1666667).rgb + texture2D(tDe, vUv + g*.1666667).rgb), B = A*.5 + .25*(texture2D(tDe, vUv - g*.5).rgb + texture2D(tDe, vUv + g*.5).rgb); float lb = luz(B);
  gl_FragColor = vec4(lb < lo || lb > hi ? A : B, 1.);
}`;

/** three junta las muestras de la imagen y también las de su profundidad, que aquí no lee nadie. Con 1, solo las de la imagen. Con true, además le dice a la tarjeta que esa profundidad no hace falta ni guardarla: es lo que más ahorra en Safari, pero el 18.0 y el 18.1 se quedaban en negro (bugs.webkit.org, 280799), así que solo desde el 26. */
const SIN_FONDO = /Version\/(2[6-9]|[3-9]\d)[\d.]* (Mobile\/\w+ )?Safari/.test(globalThis.navigator?.userAgent) || 1;

export class Revelado {
  /** nivel: 'bajo' (sin halo, pero con los bordes suavizados: es una pasada corta y sin ella un teléfono enseña los dientes) | 'medio' | 'alto' | 'ultra' */
  constructor(renderer, nivel = 'alto') {
    this.r = renderer; this.nivel = nivel; this.halo = nivel !== 'bajo'; this.muestras = { bajo: 0, medio: 2, alto: 4, ultra: 4 }[nivel]; this.exposicion = 1; this.velo = 1; this.veloColor = new THREE.Vector3(0.012, 0.008, 0.022); this.fuerza = 0.9; this.t = 0;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); this.malla = new THREE.Mesh(g); this.malla.frustumCulled = false; this.escena = new THREE.Scene(); this.escena.add(this.malla);
    const m = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending }), u = value => ({ value }), v2 = () => u(new THREE.Vector2());
    this.mBaja = m(BAJA, { tDe: u(null), uTexel: v2(), uUmbral: u(0) }); this.mSube = m(SUBE, { tDe: u(null), tMas: u(null), uTexel: v2(), uMezcla: u(1) });
    this.mTono = m(TONO, { tImagen: u(null), tHalo: u(null), uHalo: u(0), uExpo: u(1), uVelo: u(0), uVina: u(0.55), uGrano: u(0.012), uSat: u(1.06), uSemilla: u(0), uTinte: u(new THREE.Vector3(1, 1, 1)), uVeloColor: u(this.veloColor) }); this.mBordes = m(BORDES, { tDe: u(null), uTexel: v2() });
    this.niveles = []; this.w = this.h = 0;
  }
  get materiales() { return this.halo ? [this.mBaja, this.mSube, this.mTono, this.mBordes] : [this.mTono, this.mBordes]; }
  medida(w, h) {
    w = Math.max(4, w | 0); h = Math.max(4, h | 0); if (w === this.w && h === this.h) return; this.w = w; this.h = h; const H = THREE.HalfFloatType, fl = { type: H, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(w, h, { type: H, samples: this.muestras, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    this.r.properties.get(this.rt).__ignoreDepthValues = SIN_FONDO; this.ldr?.dispose(); this.ldr = new THREE.WebGLRenderTarget(w, h, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
    for (const n of this.niveles) { n.a.dispose(); n.b?.dispose(); } this.niveles = []; if (this.halo) { let x = w, y = h; for (let i = 0; i < 6 && Math.min(x, y) > 8; i++) { x = Math.max(2, x >> 1); y = Math.max(2, y >> 1); this.niveles.push({ a: new THREE.WebGLRenderTarget(x, y, fl), b: null, x, y }); } this.niveles.forEach((n, i) => { if (i < this.niveles.length - 1) n.b = new THREE.WebGLRenderTarget(n.x, n.y, fl); }); }
  }
  _pinta(mat, a) { this.malla.material = mat; this.r.setRenderTarget(a); this.r.render(this.escena, this.cam); }
  /** Revela `this.rt` en el lienzo (o en `destino`). */
  pinta(destino = null) {
    const r = this.r, ac = r.autoClear; r.autoClear = false; const N = this.niveles;
    if (this.halo && N.length) {
      const b = this.mBaja.uniforms, s = this.mSube.uniforms; let de = this.rt, x = this.w, y = this.h;
      N.forEach((n, i) => { b.tDe.value = de.texture; b.uTexel.value.set(1 / x, 1 / y); b.uUmbral.value = i ? 0 : 0.9 / Math.max(this.exposicion, 0.05); this._pinta(this.mBaja, n.a); de = n.a; x = n.x; y = n.y; });
      let suma = N[N.length - 1].a; for (let i = N.length - 2; i >= 0; i--) { const n = N[i]; s.tDe.value = suma.texture; s.tMas.value = n.a.texture; s.uTexel.value.set(1 / N[i + 1].x, 1 / N[i + 1].y); s.uMezcla.value = 0.92; this._pinta(this.mSube, n.b); suma = n.b; } this.mTono.uniforms.tHalo.value = suma.texture; this.mTono.uniforms.uHalo.value = this.fuerza * 0.16;
    } else this.mTono.uniforms.uHalo.value = 0;
    const t = this.mTono.uniforms; t.tImagen.value = this.rt.texture; t.uExpo.value = this.exposicion; t.uVelo.value = this.velo; t.uSemilla.value = (this.t = (this.t + 1) % 64);
    this._pinta(this.mTono, this.ldr); this.mBordes.uniforms.tDe.value = this.ldr.texture; this.mBordes.uniforms.uTexel.value.set(1 / this.w, 1 / this.h); this._pinta(this.mBordes, destino);
    r.setRenderTarget(null); r.autoClear = ac;
  }
  dispose() { this.rt?.dispose(); this.ldr?.dispose(); for (const n of this.niveles) { n.a.dispose(); n.b?.dispose(); } for (const m of [this.mBaja, this.mSube, this.mTono, this.mBordes]) m.dispose(); this.g.dispose(); }
}

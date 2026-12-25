// nucleo.js · utilidades compartidas por los fenómenos de La Malkevnia (Three.js r160)
// Sin estado global salvo cachés de texturas compartidas (no las liberes desde un fenómeno).
import * as THREE from 'three';

/* ------------------------------------------------------------------ números */
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const suave = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Factor de suavizado independiente del framerate: x += (objetivo - x) * amortiguar(k, dt) */
export const amortiguar = (k, dt) => 1 - Math.exp(-k * dt);
/** Envolvente típica de un fenómeno: sube en `entrada` s, se mantiene y baja en `salida` s. */
export function envolvente(t, entrada, duracion, salida) {
  if (t < 0) return 0;
  if (t < entrada) return suave(0, entrada, t);
  if (t < entrada + duracion) return 1;
  return 1 - suave(entrada + duracion, entrada + duracion + salida, t);
}

/* ------------------------------------------------------------------ azar con semilla */
/** PRNG mulberry32. `azar(semilla)()` → [0, 1). Trae ayudas: rango, entero, signo, elegir, esfera, gauss. */
export function azar(semilla = (Math.random() * 2 ** 32) >>> 0) {
  let a = (semilla >>> 0) || 0x9e3779b9;
  const f = () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.semilla = semilla >>> 0;
  f.rango = (lo, hi) => lo + (hi - lo) * f();
  f.entero = (lo, hi) => Math.floor(lo + (hi - lo + 1) * f());
  f.signo = () => (f() < 0.5 ? -1 : 1);
  f.elegir = (arr) => arr[Math.floor(f() * arr.length) % arr.length];
  /** Punto uniforme en la esfera unidad (superficie). */
  f.esfera = (v = new THREE.Vector3()) => { const u = f() * 2 - 1, th = f() * Math.PI * 2, s = Math.sqrt(1 - u * u); return v.set(s * Math.cos(th), u, s * Math.sin(th)); };
  /** Punto uniforme dentro de la bola unidad. */
  f.bola = (v = new THREE.Vector3()) => f.esfera(v).multiplyScalar(Math.cbrt(f()));
  f.gauss = () => { let u = 0, w = 0; while (u === 0) u = f(); while (w === 0) w = f(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * w); };
  return f;
}

/* ------------------------------------------------------------------ colocación respecto a la nave */
const _v = new THREE.Vector3();
/** Punto del mundo delante de la nave: posicion + adelante·distancia + derecha·lateral + arriba·vertical. */
export function puntoDelante(nave, distancia, lateral = 0, vertical = 0, out = new THREE.Vector3()) {
  return out.copy(nave.posicion).addScaledVector(nave.adelante, distancia).addScaledVector(nave.derecha, lateral).addScaledVector(nave.arriba, vertical);
}
/** Distancia a la que hay que poner algo para que la nave llegue en `segundos` a su velocidad actual (mínimo `minimo`). */
export function distanciaDeLlegada(nave, segundos, minimo = 0) {
  return Math.max(minimo, nave.rapidez * segundos);
}
/** Base ortonormal (x, y, z) con z = dir. Útil para orientar cosas hacia una dirección. */
export function base(dir, x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3()) {
  z.copy(dir).normalize();
  _v.set(0, 1, 0); if (Math.abs(z.y) > 0.95) _v.set(1, 0, 0);
  x.crossVectors(_v, z).normalize(); y.crossVectors(z, x);
  return { x, y, z };
}

/* ------------------------------------------------------------------ GLSL compartido */
// Todo con prefijo fx_ para no chocar con los chunks de Three (pow2, rand, saturate, luminance...).
export const GLSL = {};

GLSL.hash = /* glsl */`
float fx_hash11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float fx_hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float fx_hash13(vec3 p3){ p3 = fract(p3 * .1031); p3 += dot(p3, p3.zyx + 31.32); return fract((p3.x + p3.y) * p3.z); }
vec3 fx_hash33(vec3 p3){ p3 = fract(p3 * vec3(.1031, .1030, .0973)); p3 += dot(p3, p3.yxz + 33.33); return fract((p3.xxy + p3.yxx) * p3.zyx); }
`;

// Simplex 3D: Ian McEwan, Ashima Arts / Stefan Gustavson. Licencia MIT. https://github.com/ashima/webgl-noise
GLSL.ruido = /* glsl */`
vec3 fx_mod289(vec3 x){ return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 fx_mod289(vec4 x){ return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec4 fx_permute(vec4 x){ return fx_mod289(((x * 34.0) + 10.0) * x); }
vec4 fx_taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }
float fx_snoise(vec3 v){
  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;
  i = fx_mod289(i);
  vec4 p = fx_permute(fx_permute(fx_permute(
             i.z + vec4(0.0, i1.z, i2.z, 1.0))
           + i.y + vec4(0.0, i1.y, i2.y, 1.0))
           + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = fx_taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
  m = m * m;
  return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
}
`;

/** fbm de simplex: fx_fbm(p, octavas) en [-1, 1] aprox. Requiere GLSL.ruido. */
GLSL.fbm = /* glsl */`
float fx_fbm(vec3 p, int oct){
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 8; i++) { if (i >= oct) break; s += a * fx_snoise(p); p = p * 2.03 + vec3(17.13, 3.71, 9.27); a *= 0.5; }
  return s;
}
float fx_turb(vec3 p, int oct){
  float a = 0.5, s = 0.0;
  for (int i = 0; i < 8; i++) { if (i >= oct) break; s += a * abs(fx_snoise(p)); p = p * 2.03 + vec3(5.31, 11.7, 2.93); a *= 0.5; }
  return s;
}
`;

/**
 * Muestreo de la textura de ruido 3D compartida (ver texturaRuido3D): canal R = fbm de Perlin (0..1, media ~0.5),
 * canal G = Worley invertido (0..1, "bolitas" de nube). Tileable con periodo 1.
 * Declara `uniform sampler3D tRuido3D;` y la precisión que WebGL2 exige para sampler3D.
 *
 * Dentro de un bucle hay que leer con textureLod (no hay mipmaps, así que da igual) y empezar en `uCero`, un uniform que nadie toca y vale
 * siempre 0: `for (int i = uCero; i < PASOS; i++)`. Con texture() y un bucle de vueltas conocidas, el compilador de Direct3D (Chrome en
 * Windows) copia el cuerpo una vez por paso y no puede salir antes: la nebulosa tardaba 44 s en compilar y la tormenta iónica 18; así, 0,07.
 */
GLSL.ruido3DTex = /* glsl */`
precision highp sampler3D;
uniform sampler3D tRuido3D;
uniform int uCero;
vec2 fx_tex3(vec3 p){ return textureLod(tRuido3D, p, 0.0).rg; }
`;

/**
 * Recordatorio: los ShaderMaterial DEBEN incluir los chunks de profundidad logarítmica (el vuelo libre la usa).
 * Three solo reconoce `#include` al principio de línea: por eso cada trozo trae sus propios saltos y se puede intercalar donde sea.
 */
GLSL.logdepth = {
  vertPars: '\n#include <common>\n#include <logdepthbuf_pars_vertex>\n',
  vert: '\n#include <logdepthbuf_vertex>\n',
  fragPars: '\n#include <logdepthbuf_pars_fragment>\n',
  frag: '\n#include <logdepthbuf_fragment>\n',
};

/* ------------------------------------------------------------------ trabajo repartido y caché */
// Lo que cuesta decenas de milisegundos (ruidos, rocas, el carguero) se escribe como generador que cede el paso con `yield` cada poco.
// fenomenos.js lo adelanta entre fotograma y fotograma; si al pedirlo aún está a medias, se termina de golpe lo que falte.
const cache = new Map(), aMedias = new Map();
/** Lo que devuelve el generador `hacer()`, una sola vez por `clave`. */
export function guardado(clave, hacer) {
  if (!cache.has(clave)) { const g = aMedias.get(clave) || hacer(); let r; do r = g.next(); while (!r.done); aMedias.delete(clave); cache.set(clave, r.value); }
  return cache.get(clave);
}
/** Como `guardado`, para lo de un solo uso: quien lo pide se lo lleva y es suyo. */
export function tomar(clave, hacer) { const v = guardado(clave, hacer); cache.delete(clave); return v; }
/** Adelanta por partes lo que luego pedirá `guardado` o `tomar`. */
export function* adelantar(clave, hacer) {
  if (!cache.has(clave) && !aMedias.has(clave)) aMedias.set(clave, hacer());
  for (let g; (g = aMedias.get(clave)); yield) { const r = g.next(); if (r.done) { aMedias.delete(clave); cache.set(clave, r.value); return; } }
}
/** Suelta de la tarjeta gráfica las texturas compartidas (los datos se quedan: si hacen falta otra vez, Three las sube de nuevo). */
export function soltarCompartidas() { for (const v of cache.values()) if (v?.isTexture) v.dispose(); }

/* ------------------------------------------------------------------ texturas compartidas */
/** Sprite de brillo radial blanco (CanvasTexture 128 px). Compartida: no la liberes. */
export function texturaBrillo() {
  if (cache.has('brillo')) return cache.get('brillo');
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.12, 'rgba(255,255,255,.75)');
  gr.addColorStop(0.35, 'rgba(255,255,255,.22)'); gr.addColorStop(0.7, 'rgba(255,255,255,.05)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.userData.compartida = true;
  cache.set('brillo', t); return t;
}

// --- ruido tileable en CPU (para generar texturas)
function permTabla(seed) {
  const r = azar(seed); const p = new Uint8Array(512); const a = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  for (let i = 0; i < 512; i++) p[i] = a[i & 255]; return p;
}
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
// los 16 gradientes de Perlin, por componentes
const GX = new Float64Array(16), GY = new Float64Array(16), GZ = new Float64Array(16);
for (let h = 0; h < 16; h++) { const G = [GX, GY, GZ]; G[h < 8 ? 0 : 1][h] += h & 1 ? -1 : 1; G[h < 4 ? 1 : h === 12 || h === 14 ? 0 : 2][h] += h & 2 ? -1 : 1; }

/** Suma a `fila` (N valores a lo largo de X) una octava de Perlin periódico de `per` celdas, con peso `a`. `y` y `z` van en celdas. A lo largo de la
 *  fila cada esquina aporta una recta, así que solo hay que buscar gradientes al cambiar de celda. */
function filaPerlin(fila, p, per, y, z, a, abs) {
  const N = fila.length, c = N / per, yi = Math.floor(y), zi = Math.floor(z), yf = y - yi, zf = z - zi, v = fade(yf), w = fade(zf);
  const Y0 = yi % per, Y1 = (Y0 + 1) % per, Z0 = zi % per, Z1 = (Z0 + 1) % per, w0 = (1 - v) * (1 - w), w1 = v * (1 - w), w2 = (1 - v) * w, w3 = v * w;
  let A = 0, B = 0, k = 0;
  const esquina = (X) => {
    const q = p[X], h0 = p[p[q + Y0] + Z0] & 15, h1 = p[p[q + Y1] + Z0] & 15, h2 = p[p[q + Y0] + Z1] & 15, h3 = p[p[q + Y1] + Z1] & 15;
    B = w0 * GX[h0] + w1 * GX[h1] + w2 * GX[h2] + w3 * GX[h3];
    A = w0 * (GY[h0] * yf + GZ[h0] * zf) + w1 * (GY[h1] * (yf - 1) + GZ[h1] * zf) + w2 * (GY[h2] * yf + GZ[h2] * (zf - 1)) + w3 * (GY[h3] * (yf - 1) + GZ[h3] * (zf - 1));
  };
  esquina(0);
  for (let X = 0; X < per; X++) {
    const A0 = A, B0 = B; esquina((X + 1) % per);
    for (let i = 0; i < c; i++, k++) { const f = i / c, g0 = A0 + B0 * f, s = g0 + fade(f) * (A + B * (f - 1) - g0); fila[k] += a * (abs ? Math.abs(s) : s); }
  }
}
const WX = new Float64Array(27), WQ = new Float64Array(27), WL = new Float64Array(27);
/** Deja en `fila` la distancia al punto más cercano (Worley periódico de `per` celdas). De los 27 puntos vecinos solo se miran los que pueden ganar en cada celda. */
function filaWorley(fila, pts, per, y, z) {
  const N = fila.length, c = N / per, yi = Math.floor(y), zi = Math.floor(z);
  for (let X = 0, k = 0; X < per; X++) {
    let tope = Infinity, n = 0, m = 0;
    for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++, n++) {
      const o = ((((zi + dz + per) % per) * per + ((yi + dy + per) % per)) * per + ((X + dx + per) % per)) * 3, ey = yi + dy + pts[o + 1] - y, ez = zi + dz + pts[o + 2] - z;
      const px = X + dx + pts[o], q = ey * ey + ez * ez, a = px - X, b = px - X - 1; WX[n] = px; WQ[n] = q; WL[n] = q + (a < 0 ? a * a : b > 0 ? b * b : 0); tope = Math.min(tope, q + Math.max(a * a, b * b));
    }
    for (let j = 0; j < 27; j++) if (WL[j] <= tope) { WX[m] = WX[j]; WQ[m++] = WQ[j]; }
    for (let i = 0; i < c; i++, k++) { const x = X + i / c; let d = 1e9; for (let j = 0; j < m; j++) { const e = WX[j] - x, t = e * e + WQ[j]; if (t < d) d = t; } fila[k] = Math.sqrt(d); }
  }
}
const puntos = (r, per) => { const p = new Float32Array(per * per * per * 3); for (let i = 0; i < p.length; i++) p[i] = r(); return p; };

function* hacerRuido3D(N) {
  const data = new Uint8Array(N * N * N * 2), perm = permTabla(1234), r = azar(777), wor = [4, 8, 16].map((per) => ({ per, pts: puntos(r, per) }));
  const s = new Float64Array(N), w = new Float64Array(N), d = new Float64Array(N);
  for (let z = 0, i = 0; z < N; z++, yield) for (let y = 0; y < N; y++) {
    s.fill(0); w.fill(0);
    for (let o = 0, a = 0.5, per = 4; o < 4; o++, a *= 0.5, per *= 2) filaPerlin(s, perm, per, y / N * per, z / N * per, a, false);
    let wa = 0.625; for (const W of wor) { filaWorley(d, W.pts, W.per, y / N * W.per, z / N * W.per); for (let x = 0; x < N; x++) w[x] += wa * (1 - Math.min(1, d[x])); wa *= 0.5; }
    for (let x = 0; x < N; x++) { data[i++] = Math.round(clamp(s[x] * 0.9 + 0.5, 0, 1) * 255); data[i++] = Math.round(clamp((w[x] - 0.35) / 0.75, 0, 1) * 255); }
  }
  const t = new THREE.Data3DTexture(data, N, N, N);
  t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType;
  t.minFilter = THREE.LinearFilter; t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true;
  t.userData.compartida = true; return t;
}
/**
 * Textura 3D tileable (Data3DTexture RG8, `tam`³, periodo 1, LinearFilter, RepeatWrapping). Compartida: no la liberes.
 * R = fbm de Perlin (4 octavas) remapeado a 0..1. G = Worley invertido en 3 octavas (formas de nube) 0..1.
 * Úsala con GLSL.ruido3DTex: `vec2 n = fx_tex3(pos * escala);`. Hacerla cuesta unos 40 ms; `previoRuido3D()` los reparte.
 */
export const texturaRuido3D = (tam = 64) => guardado('ruido3d' + tam, () => hacerRuido3D(tam));
export const previoRuido3D = (tam = 64) => adelantar('ruido3d' + tam, () => hacerRuido3D(tam));

function* hacerRuido2D(N) {
  const data = new Uint8Array(N * N * 4), per = 8, pts = puntos(azar(99), per);
  const f = [11, 29, 53].map((k) => ({ p: permTabla(k), v: new Float64Array(N) })), d = new Float64Array(N);
  for (let y = 0, i = 0; y < N; y++) {
    f.forEach(({ p, v }, k) => { v.fill(0); for (let o = 0, a = 0.5, pr = 4; o < 5; o++, a *= 0.5, pr *= 2) filaPerlin(v, p, pr, y / N * pr, 0.5, a, k === 2); });
    filaWorley(d, pts, per, y / N * per, 0.37);
    for (let x = 0; x < N; x++) {
      data[i++] = Math.round(clamp(f[0].v[x] * 0.9 + 0.5, 0, 1) * 255); data[i++] = Math.round(clamp(f[1].v[x] * 0.9 + 0.5, 0, 1) * 255);
      data[i++] = Math.round(clamp(f[2].v[x] * 1.6, 0, 1) * 255); data[i++] = Math.round((1 - Math.min(1, d[x])) * 255);
    }
    if (y % 16 === 15) yield;
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  t.userData.compartida = true; return t;
}
/**
 * Textura 2D tileable RGBA (`tam`², LinearFilter, RepeatWrapping, con mipmaps). Compartida: no la liberes.
 * R = fbm Perlin, G = fbm Perlin con otra semilla, B = turbulencia (|ruido|), A = Worley invertido. Todo 0..1.
 */
export const texturaRuido2D = (tam = 256) => guardado('ruido2d' + tam, () => hacerRuido2D(tam));
export const previoRuido2D = (tam = 256) => adelantar('ruido2d' + tam, () => hacerRuido2D(tam));

/* ------------------------------------------------------------------ ruido en CPU (para modelar geometría) */
function perlin(p, x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = x - xi, yf = y - yi, zf = z - zi, xg = xf - 1, yg = yf - 1, zg = zf - 1;
  const u = fade(xf), v = fade(yf), w = fade(zf), Y0 = yi & 255, Z0 = zi & 255, Y1 = (Y0 + 1) & 255, Z1 = (Z0 + 1) & 255, a = p[xi & 255], b = p[(xi + 1) & 255];
  const aa = p[a + Y0], ab = p[a + Y1], ba = p[b + Y0], bb = p[b + Y1];
  const h0 = p[aa + Z0] & 15, h1 = p[ba + Z0] & 15, h2 = p[ab + Z0] & 15, h3 = p[bb + Z0] & 15, h4 = p[aa + Z1] & 15, h5 = p[ba + Z1] & 15, h6 = p[ab + Z1] & 15, h7 = p[bb + Z1] & 15;
  const g0 = GX[h0] * xf + GY[h0] * yf + GZ[h0] * zf, g1 = GX[h1] * xg + GY[h1] * yf + GZ[h1] * zf, g2 = GX[h2] * xf + GY[h2] * yg + GZ[h2] * zf, g3 = GX[h3] * xg + GY[h3] * yg + GZ[h3] * zf;
  const g4 = GX[h4] * xf + GY[h4] * yf + GZ[h4] * zg, g5 = GX[h5] * xg + GY[h5] * yf + GZ[h5] * zg, g6 = GX[h6] * xf + GY[h6] * yg + GZ[h6] * zg, g7 = GX[h7] * xg + GY[h7] * yg + GZ[h7] * zg;
  const s0 = g0 + u * (g1 - g0), s1 = g2 + u * (g3 - g2), s2 = g4 + u * (g5 - g4), s3 = g6 + u * (g7 - g6), t0 = s0 + v * (s1 - s0), t1 = s2 + v * (s3 - s2);
  return t0 + w * (t1 - t0);
}
/** Ruido de Perlin 3D con semilla: `const r = ruido3(7); r(x, y, z)` → [-1, 1] aprox. Trae `.fbm(x, y, z, octavas)` y `.cresta(...)`. */
export function ruido3(semilla = 1) {
  const p = permTabla(semilla >>> 0 || 1);
  const f = (x, y, z) => perlin(p, x, y, z);
  f.fbm = (x, y, z, oct = 4) => { let s = 0, a = 0.5; for (let i = 0; i < oct; i++) { s += a * perlin(p, x, y, z); x = x * 2.03 + 17.1; y = y * 2.03 + 3.7; z = z * 2.03 + 9.2; a *= 0.5; } return s; };
  f.cresta = (x, y, z, oct = 4) => { let s = 0, a = 0.5; for (let i = 0; i < oct; i++) { s += a * (1 - Math.abs(perlin(p, x, y, z)) * 2); x = x * 2.03 + 5.3; y = y * 2.03 + 11.7; z = z * 2.03 + 2.9; a *= 0.5; } return s; };
  return f;
}

/* ------------------------------------------------------------------ geometría */
/**
 * Une geometrías en una sola (con índice, para no repetir vértices) con posición, normal, uv y color. Cada parte: { geo, matriz?, color? } o la
 * geometría. Libera las de entrada. Sirve para reducir llamadas de dibujo en modelos procedurales.
 */
export function unir(partes) {
  const lista = partes.map((p) => (p.isBufferGeometry ? { geo: p } : p)).filter((p) => p.geo); let n = 0, ni = 0;
  for (const p of lista) { const g = p.geo; if (p.matriz) g.applyMatrix4(p.matriz); if (!g.attributes.normal) g.computeVertexNormals(); n += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3), ix = new (n > 65535 ? Uint32Array : Uint16Array)(ni), c = new THREE.Color();
  let o = 0, q = 0;
  for (const p of lista) {
    const g = p.geo, k = g.attributes.position.count, I = g.index?.array, m = I ? g.index.count : k;
    pos.set(g.attributes.position.array.subarray(0, k * 3), o * 3); nor.set(g.attributes.normal.array.subarray(0, k * 3), o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array.subarray(0, k * 2), o * 2);
    if (g.attributes.color && !p.color) col.set(g.attributes.color.array.subarray(0, k * 3), o * 3);
    else { c.set(p.color ?? 0xffffff); for (let j = o * 3, f = j + k * 3; j < f;) { col[j++] = c.r; col[j++] = c.g; col[j++] = c.b; } }
    for (let j = 0; j < m; j++) ix[q++] = o + (I ? I[j] : j);
    o += k; g.dispose();
  }
  const r = new THREE.BufferGeometry();
  r.setAttribute('position', new THREE.BufferAttribute(pos, 3)); r.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  r.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); r.setAttribute('color', new THREE.BufferAttribute(col, 3)); r.setIndex(new THREE.BufferAttribute(ix, 1));
  r.computeBoundingBox(); r.computeBoundingSphere(); return r;
}

/** Distancia en kilómetros para el HUD (1 u canónica = 10 km), con separador de miles: «4.300 km». */
export function enKm(distancia, U = 1) {
  const km = distancia / U * 10; const r = km >= 10000 ? Math.round(km / 500) * 500 : km >= 1000 ? Math.round(km / 50) * 50 : Math.round(km / 10) * 10;
  return String(r).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' km';
}

/* ------------------------------------------------------------------ liberar */
/** Libera geometrías, materiales y texturas propias de un árbol de objetos (respeta las texturas compartidas). */
export function liberar(obj) {
  obj.traverse((o) => {
    o.geometry?.dispose?.();
    const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of ms) {
      for (const key in m) { const v = m[key]; if (v && v.isTexture && !v.userData?.compartida) v.dispose(); }
      if (m.uniforms) for (const key in m.uniforms) { const v = m.uniforms[key]?.value; if (v && v.isTexture && !v.userData?.compartida) v.dispose(); }
      m.dispose?.();
    }
  });
}

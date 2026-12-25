// sistemas-estelares.js · Sistemas estelares procedurales de La Malkevnia (escena Three.js)
// Depende de 'three' (probado con three@0.160.0) y de los módulos hermanos:
//   ./generador.js                          datos puros (systemSpec)
//   ./estrellas.js                          cuerpos estelares y lente gravitatoria
//   ./curvatura.js                          agujeros negros y de gusano (trazado de rayos)
//   ./cielo.js                              fondo: galaxia, nebulosas y estrellas lejanas
//   ./cometas.js · ./rocas.js               colas continuas y asteroides en 3D
//   ../planetas-procedurales/planetas.js    cuerpos planetarios
//
// API (ver README.md):
//   generateSystem(seed)                     -> spec (datos puros, sin GPU)
//   buildSystem(seedOrSpec, opts)            -> { group, spec, update(dt, camera), bodies, lenses, ... , dispose() }
//   createBackdrop(spec | {nebulosa})        -> fondo de estrellas y nebulosa que sigue a la cámara
//   pasosDeSemilla, pasosDelSistema, pasosDelFondo -> los tres de arriba en un generador, para montarlos entre fotograma y fotograma
//   LensingShader, lensUniformsFrom          -> reexportados de estrellas.js para el pase de lente

import * as THREE from 'three';
import { systemSpec, pasosDeSemilla, keplerPosition, anomaliaExcentrica, lagrangeOfPair, makeRng, escalaEscena, esGaseoso, periodDays } from './generador.js';
import { pasosDeEstrella, LensingShader, lensUniformsFrom } from './estrellas.js';
import { crearAgujeroDeGusano } from './curvatura.js';
import { createBackdrop, pasosDelFondo } from './cielo.js';
import { crearCometa, crearCola } from './cometas.js';
import { crearRocas } from './rocas.js';
import * as PL from '../planetas-procedurales/planetas.js';

export { systemSpec as generateSystem, systemSpec, pasosDeSemilla, LensingShader, lensUniformsFrom, createBackdrop, pasosDelFondo };
export { STAR_CLASSES, ARQUITECTURAS, ENTORNOS, keplerPosition, escalaEscena } from './generador.js';

/* ------------------------------------------------------------------ */
/*  GLSL comunes                                                        */
/* ------------------------------------------------------------------ */

const HASH_GLSL = /* glsl */`
float hash13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p){
  vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
  return mix(mix(mix(hash13(i), hash13(i+vec3(1,0,0)), f.x), mix(hash13(i+vec3(0,1,0)), hash13(i+vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i+vec3(0,0,1)), hash13(i+vec3(1,0,1)), f.x), mix(hash13(i+vec3(0,1,1)), hash13(i+vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm3(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }
`;

// El chorro de gas que cae en un agujero negro. La lente de curvatura.js dobla lo que ya está pintado como si viniera de lejísimos,
// y al chorro, que acaba tan cerca como el propio agujero, lo apartaría del disco. Por eso va en dos copias: lo que queda detrás se
// pinta antes, corrido hacia dentro justo lo que la lente va a sacarlo de más; lo demás, después y sin doblar.
const NEGRO_GLSL = /* glsl */`
uniform vec4 uNegro;      // en el eje del par, dónde está; radio de Schwarzschild; alcance de su lente; radio donde el chorro toca el disco
uniform vec3 uEje;        // eje del disco, en los ejes del par
uniform float uLado;      // 1: la copia de detrás; -1: la de delante
varying float vCopia;     // con el signo de la copia a la que le toca pintar el punto
vec3 cae(vec3 p){         // el disco está algo inclinado: al llegar, el gas baja o sube hasta él
  vec2 d = vec2(p.x - uNegro.x, p.z);
  p.y -= dot(uEje.xz, d) / uEje.y * (1.0 - smoothstep(uNegro.w, uNegro.w * 2.6, length(d)));
  return p;
}
float desvio(float a, float D){   // lo que la lente tuerce un rayo que pasa a ese ángulo del agujero (como en curvatura.js: se apaga hacia el borde)
  float h = max(D * sin(a), uNegro.y * 2.6), k = uNegro.y / h;
  return 2.0 * k * (1.0 + 1.47 * k) * (1.0 - smoothstep(0.5, 1.0, h / uNegro.z));
}
vec4 dobla(vec4 mv){
  vec3 c = (modelViewMatrix * vec4(uNegro.x, 0.0, 0.0, 1.0)).xyz; float D = -c.z, z = -mv.z, detras = z - D; vCopia = -1.0;
  if (D < 0.1 || z < 0.1) return mv;
  vec2 b = mv.xy / z - c.xy / D; float m = max(length(b), 1e-4), a = atan(m), q = max(detras, 0.0) / z, ve = a;
  for (int i = 0; i < 4; i++) ve = 0.5 * (a + sqrt(a * a + 4.0 * q * desvio(ve, D) * ve));   // dónde se ve, con lo cerca que está
  float s = desvio(ve, D);
  vCopia = min(detras / (0.05 * D), (ve - 1.7 * s) * 10.0);
  mv.xy = (c.xy / D + b / m * tan(uLado > 0.0 ? ve - s : ve)) * z;
  return mv;
}`;
const HILO_VERT = /* glsl */`${NEGRO_GLSL}
void main(){ gl_Position = projectionMatrix * dobla(modelViewMatrix * vec4(cae(position), 1.0)); }`;
const HILO_FRAG = /* glsl */`
uniform vec4 uColor; uniform float uLado; varying float vCopia;
void main(){ if (vCopia * uLado < 0.0) discard; gl_FragColor = vec4(uColor.rgb * uColor.a, uColor.a); }`;

// Puntos con tamaño en píxeles atenuado por distancia (uPx = altura_px / (2 tan(fov/2)))
const GLOW_POINTS_VERT = /* glsl */`
#ifdef NEGRO
${NEGRO_GLSL}
#endif
attribute float aSize; attribute vec3 aColor; attribute float aPhase;
uniform float uPx; uniform float uTime; uniform float uMax; uniform float uFino;
varying vec3 vColor; varying float vPhase;
void main(){
#ifdef NEGRO
  vec4 mv = dobla(modelViewMatrix * vec4(cae(position), 1.0));
#else
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
#endif
  float s = aSize * uPx / max(-mv.z, 0.001);
  // granos finos (polvo, meteoroides): de cerca se desvanecen en vez de volverse bolas borrosas
  vColor = aColor * mix(1.0, 1.0 - smoothstep(uMax * 2.5, uMax * 9.0, s), uFino); vPhase = aPhase;
#ifdef TENUE
  vColor *= min(1.0, s * s / 2.25);      // más lejos de lo que da de sí un punto, brilla menos: si no, dos mil granos juntos hacen una mancha
#endif
  gl_PointSize = clamp(s, 1.5, uMax);
  gl_Position = projectionMatrix * mv;
}`;
const GLOW_POINTS_FRAG = /* glsl */`
uniform float uTime; uniform float uBlink; uniform float uOpacity; uniform float uShape;
varying vec3 vColor; varying float vPhase;
#ifdef NEGRO
uniform float uLado; varying float vCopia;
#endif
void main(){
#ifdef NEGRO
  if (vCopia * uLado < 0.0) discard;
#endif
  vec2 q = gl_PointCoord * 2.0 - 1.0; float r = length(q);
  float a;
  if (uShape > 0.5) { // rombo hueco (marcadores de Lagrange)
    float d = abs(q.x) + abs(q.y);
    a = smoothstep(0.95, 0.8, d) * smoothstep(0.45, 0.62, d) + exp(-r * r * 30.0) * 0.8;
  } else {
    a = exp(-r * r * 5.0) + exp(-r * 18.0) * 0.6;
  }
  float blink = mix(1.0, 0.25 + 0.75 * step(0.6, fract(uTime * 0.7 + vPhase)), uBlink);
  if (a * blink < 0.01) discard;
  gl_FragColor = vec4(vColor * a * blink * uOpacity, a * blink * uOpacity);
}`;

function glowPointsMaterial({ blink = 0, opacity = 1, shape = 0, max = 96, fino = false, negro = null, tenue = false } = {}) {
  return new THREE.ShaderMaterial({
    vertexShader: GLOW_POINTS_VERT, fragmentShader: GLOW_POINTS_FRAG,
    uniforms: { uPx: { value: 600 }, uTime: { value: 0 }, uBlink: { value: blink }, uOpacity: { value: opacity }, uShape: { value: shape }, uMax: { value: max }, uFino: { value: fino ? 1 : 0 }, ...negro }, defines: { ...(negro && { NEGRO: 1 }), ...(tenue && { TENUE: 1 }) },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
}

function glowPoints(positions, colors, sizes, opts) {
  const n = positions.length / 3;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('aColor', new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1));
  const ph = new Float32Array(n); for (let i = 0; i < n; i++) ph[i] = (i * 0.6180339) % 1;
  g.setAttribute('aPhase', new THREE.Float32BufferAttribute(ph, 1));
  const m = glowPointsMaterial(opts);
  const p = new THREE.Points(g, m);
  p.frustumCulled = false;
  return p;
}

/* ---- Cinturones (rocas en órbita kepleriana calculada en GPU) ---- */
const BELT_VERT = /* glsl */`
attribute float aR; attribute float aPhase; attribute float aW; attribute float aY; attribute float aSize; attribute float aTint;
uniform float uTime; uniform float uPx;
varying float vTint; varying float vR;
void main(){
  float ang = aPhase + uTime * aW;
  vec3 p = vec3(cos(ang) * aR, aY, sin(ang) * aR);
  vTint = aTint; vR = aR;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_PointSize = clamp(aSize * uPx / max(-mv.z, 0.001), 1.0, 9.0);
  gl_Position = projectionMatrix * mv;
}`;
const BELT_FRAG = /* glsl */`
uniform vec3 uColorA; uniform vec3 uColorB; uniform float uOpacity; uniform float uCrystal; uniform float uReal;
varying float vTint; varying float vR;
vec3 hue(float h){ return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
void main(){
  vec2 q = gl_PointCoord * 2.0 - 1.0; float r2 = dot(q, q);
  if (r2 > 1.0) discard;
  vec3 c = mix(uColorA, uColorB, vTint);
  if (uCrystal > 0.5) c = mix(c, hue(fract(vTint * 3.0 + uReal * 0.05 + vR * 0.01)) * 1.6, 0.75) * (0.7 + 0.8 * pow(fract(vTint * 17.0 + uReal * 0.4), 8.0));
  float a = (1.0 - r2) * uOpacity;
  gl_FragColor = vec4(c * a, a);
}`;

/* ---- Luces de ciudades (civilización visible) ---- */
const CITY_VERT = /* glsl */`
varying vec3 vN; varying vec3 vP;
void main(){ vP = position; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const CITY_FRAG = /* glsl */`
#ifdef TERRENO
precision highp samplerCube;
uniform samplerCube uRelieve; uniform vec4 uNiveles; uniform float uListo;
#endif
uniform vec3 uLightDir; uniform vec3 uColor; uniform vec3 uColor2; uniform float uSeed; uniform float uDensity; uniform float uTime;
varying vec3 vN; varying vec3 vP;
${HASH_GLSL}
vec3 azar(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
// Núcleos de luz repartidos al azar, unos pocos grandes y muchos pequeños (x), y los caminos que los separan (y)
vec2 nucleos(vec3 p, float n){
  vec3 q = p * n, b = floor(q - 0.5); float luz = 0.0, d1 = 9.0, d2 = 9.0;
  for (int i = 0; i < 8; i++) {
    vec3 c = b + vec3(float(i & 1), float((i >> 1) & 1), float(i >> 2)), h = azar(c + floor(uSeed * 7.0));
    float d = length(q - c - 0.5 - (h - 0.5) * 0.75), t = h.x * h.x * h.y;
    luz += exp(-d * d / (0.012 + 0.16 * t)) * (0.35 + 1.9 * t) * step(1.0 - uDensity * 1.15, h.z);
    if (d < d1) { d2 = d1; d1 = d; } else d2 = min(d2, d);
  }
  return vec2(luz, smoothstep(0.045, 0.0, d2 - d1));
}
void main(){
  float night = smoothstep(0.12, -0.24, dot(normalize(vN), normalize(uLightDir)));
  if (night < 0.01) discard;
  vec3 p = normalize(vP);
#ifdef TERRENO
  // El relieve ya horneado del planeta (alfa = altura, uNiveles = alturas baja, media y alta, y nivel del mar o -9):
  // nadie construye en el agua ni en las cumbres. En un mundo de islas la altura media queda bajo el agua: se cuenta desde el mar
  float base = max(uNiveles.w, uNiveles.y), rango = max(uNiveles.z - base, (uNiveles.z - uNiveles.x) * 0.35 + 0.01);
  float alto = textureLod(uRelieve, p, 1.0).a, costa = 0.0;
  float land = uListo * (1.0 - smoothstep(0.75, 1.15, (alto - base) / rango));
  if (uNiveles.w > -8.0) { float h = (alto - uNiveles.w) / rango; land *= smoothstep(-0.01, 0.03, h); costa = exp(-h * h * 9.0); }
#else
  float land = smoothstep(0.48, 0.62, fbm3(p * 2.2 + uSeed)), costa = 0.0;
#endif
  if (land < 0.01) discard;
  float poblado = smoothstep(0.62 - uDensity * 0.5, 0.80 - uDensity * 0.4, fbm3(p * 2.6 + uSeed)) + costa * 0.8;
  vec2 a = nucleos(p, 15.0), b = nucleos(p, 41.0);
  float grano = 0.55 + 0.9 * hash13(floor(p * 240.0) + uSeed);
  float k = (a.x * 1.15 + b.x * 0.8 + (a.y * 0.10 + b.y * 0.05) * uDensity) * grano * poblado * land * night * (0.93 + 0.07 * sin(uTime * 1.7 + a.x * 40.0));
  if (k < 0.004) discard;
  gl_FragColor = vec4(mix(uColor, mix(uColor2, vec3(1.0), 0.4), smoothstep(0.55, 1.5, a.x)) * k * 2.4, k);
}`;

/* ---- Anillo orbital / megaestructuras emisivas ---- */
const RINGSTRUCT_FRAG = /* glsl */`
uniform vec3 uColor; uniform float uTime; varying vec2 vUv;
void main(){
  float seg = step(0.12, fract(vUv.x * 64.0));
  float lights = pow(fract(vUv.x * 256.0 - uTime * 0.6), 30.0) * 3.0;
  vec3 c = uColor * (0.35 * seg) + vec3(1.0, 0.85, 0.6) * lights;
  gl_FragColor = vec4(c, 1.0);
}`;
const UV_VERT = /* glsl */`varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/* ---- Zona habitable ---- */
const ZONE_VERT = /* glsl */`varying vec2 vXY; void main(){ vXY = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const ZONE_FRAG = /* glsl */`
uniform float uIn; uniform float uOut; uniform vec3 uColor; uniform float uOpacity; uniform float uTime;
varying vec2 vXY;
void main(){
  float r = length(vXY);
  float t = (r - uIn) / (uOut - uIn);
  float body = smoothstep(0.0, 0.18, t) * smoothstep(1.0, 0.82, t);
  float edge = exp(-t * t * 1600.0) + exp(-(t - 1.0) * (t - 1.0) * 1600.0);
  float waves = 0.75 + 0.25 * sin(atan(vXY.y, vXY.x) * 24.0 + uTime * 0.3 + r * 0.4);
  float a = (body * 0.22 * waves + edge * 0.7) * uOpacity;
  gl_FragColor = vec4(uColor * a, a);
}`;

/* ---- Disco protoplanetario ---- */
const DISK_FRAG = /* glsl */`
uniform float uIn; uniform float uOut; uniform float uGaps[8]; uniform int uGapCount; uniform float uTime; uniform vec3 uColA; uniform vec3 uColB;
varying vec2 vXY;
${HASH_GLSL}
void main(){
  float r = length(vXY);
  float t = (r - uIn) / (uOut - uIn);
  float ang = atan(vXY.y, vXY.x);
  float swirl = ang + uTime * 0.6 / sqrt(max(r, 1.0)) * 4.0 - log(r) * 2.0;
  float n = fbm3(vec3(cos(swirl) * 3.0, sin(swirl) * 3.0, r * 0.15));
  float d = smoothstep(0.0, 0.08, t) * smoothstep(1.0, 0.55, t) * (0.45 + 0.9 * n);
  for (int i = 0; i < 8; i++) { if (i >= uGapCount) break; float g = uGaps[i], k = (r - g) / (0.9 + g * 0.035); d *= 1.0 - 0.9 * exp(-k * k); }
  vec3 c = mix(uColA, uColB, smoothstep(0.0, 0.9, t)) * (1.6 - t);
  float a = clamp(d, 0.0, 1.0) * 0.75;
  gl_FragColor = vec4(c * a, a);
}`;

/* ---- Superficies de cristal (lóbulos de Roche, esferas de Hill) ---- */
const WORM_VERT = /* glsl */`varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main(){ vP = position; vec4 wp = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`;

/* ------------------------------------------------------------------ */
/*  Utilidades                                                          */
/* ------------------------------------------------------------------ */

const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const num = (x) => x.toLocaleString('es-ES', { maximumFractionDigits: 3 });
const UP = v3(0, 1, 0);
const _k = { x: 0, y: 0, z: 0 };

function ellipsePoints(orbita, segments = 256) {
  // Contorno de la órbita usando el mismo Kepler (puntos equiespaciados en anomalía excéntrica)
  const pts = [];
  const e = orbita.eEscena ?? orbita.e, a = orbita.aEscena;
  const cw = Math.cos(orbita.argPeri), sw = Math.sin(orbita.argPeri), ci = Math.cos(orbita.inclinacion), si = Math.sin(orbita.inclinacion), cn = Math.cos(orbita.nodo), sn = Math.sin(orbita.nodo);
  for (let i = 0; i < segments; i++) {
    const E = (i / segments) * Math.PI * 2;
    const x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E);
    let px = x * cw - y * sw, pz = x * sw + y * cw;
    const py = pz * si; pz = pz * ci;
    pts.push(new THREE.Vector3(px * cn - pz * sn, py, px * sn + pz * cn));
  }
  return pts;
}

// Órbita con estela: brilla justo por detrás del cuerpo y se apaga a lo largo de la vuelta, así se ve hacia dónde va
// sin llenar el cielo de rayas. uE: por dónde va (anomalía excéntrica). uAtenua: lo baja el visor al acercarse a algo.
const ORBITA_VERT = /* glsl */`attribute float aE; varying float vE; varying float vD; void main(){ vE = aE; vec4 mv = modelViewMatrix * vec4(position, 1.0); vD = -mv.z; gl_Position = projectionMatrix * mv; }`;
const ORBITA_FRAG = /* glsl */`uniform vec3 uColor; uniform float uOpac, uE, uAtenua; varying float vE; varying float vD;
void main(){
  float d = fract((uE - vE) / 6.2831853), a = uOpac * (0.20 + 1.15 * pow(max(1.0 - d, 0.0), 3.0)) * uAtenua * smoothstep(0.4, 5.0, vD);
  gl_FragColor = vec4(uColor * a, a);
}`;
function lineaOrbita(orbita, color, opacidad, atenua, escala = 1, seg = 256) {
  const pts = ellipsePoints(orbita, seg); pts.push(pts[0].clone());
  const g = new THREE.BufferGeometry().setFromPoints(escala === 1 ? pts : pts.map((p) => p.multiplyScalar(escala)));
  const e = new Float32Array(seg + 1); for (let i = 0; i <= seg; i++) e[i] = (i / seg) * Math.PI * 2;
  g.setAttribute('aE', new THREE.BufferAttribute(e, 1));
  const l = new THREE.Line(g, new THREE.ShaderMaterial({ vertexShader: ORBITA_VERT, fragmentShader: ORBITA_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uColor: { value: new THREE.Color(color) }, uOpac: { value: opacidad }, uE: { value: 0 }, uAtenua: atenua } }));
  l.userData.avanza = (t) => { l.material.uniforms.uE.value = anomaliaExcentrica(orbita, t); };
  return l;
}

function circlePoints(r, n = 160) {
  const pts = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * r, 0, Math.sin(a) * r)); }
  return pts;
}

function dashedCircle(r, color, opacity) {
  const pts = circlePoints(r, 200); pts.push(pts[0].clone());
  const g = new THREE.BufferGeometry().setFromPoints(pts);
  const m = new THREE.LineDashedMaterial({ color, transparent: true, opacity, dashSize: r * 0.03, gapSize: r * 0.025, depthWrite: false });
  const l = new THREE.Line(g, m); l.computeLineDistances();
  return l;
}

// Contorno del potencial de Roche (marching squares) en el sistema que rota con el par.
// Unidades: separación = 1; donante en x = -mu, acretor en x = 1 - mu.
// Son decenas de miles de cuentas por par, y la primera vez que se abre la cartografía corren sin optimizar: aquí no se crea un solo objeto por el camino
function rocheContour(mu, level, res = 200) {
  const x0 = -1.9, x1 = 1.9, y0 = -1.5, y1 = 1.5, nx = res, ny = Math.round(res * 0.8), W = nx + 1;
  const X = new Float64Array(W), Y = new Float64Array(ny + 1), F = new Float32Array(W * (ny + 1)), seg = [];
  for (let i = 0; i <= nx; i++) X[i] = x0 + (x1 - x0) * i / nx;
  for (let j = 0; j <= ny; j++) Y[j] = y0 + (y1 - y0) * j / ny;
  for (let j = 0, q = 0; j <= ny; j++) for (let i = 0, yy = Y[j] * Y[j]; i <= nx; i++, q++) {
    const x = X[i], a = x + mu, b = a - 1;
    F[q] = -(1 - mu) / Math.sqrt(a * a + yy) - mu / Math.sqrt(b * b + yy) - 0.5 * (x * x + yy) - level;
  }
  let n = 0; const pto = [0, 0, 0, 0, 0, 0, 0, 0];
  const corta = (xa, ya, xb, yb, fa, fb) => { const t = fa / (fa - fb); pto[n++] = xa + (xb - xa) * t; pto[n++] = ya + (yb - ya) * t; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const q = j * W + i, f00 = F[q], f10 = F[q + 1], f01 = F[q + W], f11 = F[q + W + 1], a = f00 < 0, b = f10 < 0, c = f11 < 0, d = f01 < 0;
    if (a === b && b === c && c === d) continue;
    n = 0; const xa = X[i], xb = X[i + 1], ya = Y[j], yb = Y[j + 1];
    if (a !== b) corta(xa, ya, xb, ya, f00, f10);
    if (b !== c) corta(xb, ya, xb, yb, f10, f11);
    if (c !== d) corta(xb, yb, xa, yb, f11, f01);
    if (d !== a) corta(xa, yb, xa, ya, f01, f00);
    for (let k = 0; k + 3 < n; k += 4) seg.push(pto[k], 0, pto[k + 1], pto[k + 2], 0, pto[k + 3]);
  }
  return seg;
}

// Superficie 3D de un lóbulo de Roche (equipotencial crítica por L1), como un torno
// de sección elíptica: en el plano orbital y fuera de él la anchura es distinta.
// Unidades: separación = 1; primera estrella en x = -mu, segunda en x = 1 - mu.
function rocheLobeGeometry(mu, L1x, which, segX = 72, segT = 48) {
  const crit = rocheEn(mu, L1x, 0, 0), cx = which === 0 ? -mu : 1 - mu;
  // Extremo exterior del lóbulo sobre el eje X
  const xOut = which === 0 ? primerCruce(mu, crit, 0, cx - 1e-4, -2.5, 0) : primerCruce(mu, crit, 0, cx + 1e-4, 2.5, 0);
  const x0 = Math.min(xOut, L1x), x1 = Math.max(xOut, L1x), W = segT + 1;
  const pos = new Float32Array((segX + 1) * W * 3), idx = new Uint16Array(segX * segT * 6);
  for (let i = 0, p = 0; i <= segX; i++) {
    const x = x0 + (x1 - x0) * (0.5 - 0.5 * Math.cos(Math.PI * i / segX));
    let wy = 0, wz = 0;
    if (i > 0 && i < segX && (Math.abs(x - cx) < 1e-4 || rocheEn(mu, x, 0, 0) < crit)) { wy = primerCruce(mu, crit, 1, 0, 1.2, x); wz = primerCruce(mu, crit, 2, 0, 1.2, x); }
    for (let j = 0; j <= segT; j++) { const a = (j / segT) * Math.PI * 2; pos[p++] = x; pos[p++] = Math.sin(a) * wz; pos[p++] = Math.cos(a) * wy; }
  }
  for (let i = 0, q = 0; i < segX; i++) for (let j = 0; j < segT; j++) {
    const a = i * W + j, b = a + W;
    idx[q++] = a; idx[q++] = b; idx[q++] = a + 1; idx[q++] = b; idx[q++] = b + 1; idx[q++] = a + 1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.setAttribute('normal', new THREE.BufferAttribute(normales(pos, idx), 3));
  return g;
}
// El potencial de Roche en un punto (z es la altura sobre el plano de la órbita)
function rocheEn(mu, x, y, z) {
  const a = x + mu, b = a - 1, r = y * y + z * z;
  return -(1 - mu) / Math.sqrt(a * a + r) - mu / Math.sqrt(b * b + r) - 0.5 * (x * x + y * y);
}
// Primer sitio donde el potencial pasa de `crit` caminando de a hacia b por un eje (0 x, 1 y, 2 z, estos dos a la altura x), afinado por bisección.
// Hace falta caminar: por la fuerza centrífuga el potencial vuelve a bajar lejos, así que
// una bisección a ciegas entre los extremos puede caer en el cruce equivocado.
function primerCruce(mu, crit, eje, a, b, x) {
  let lo = a, hi = b; const f = (v) => (eje === 0 ? rocheEn(mu, v, 0, 0) : eje === 1 ? rocheEn(mu, x, v, 0) : rocheEn(mu, x, 0, v));
  for (let i = 1; i <= 80; i++) {
    const v = a + (b - a) * (i / 80); if (f(v) <= crit) { lo = v; continue; }
    hi = v; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; if (f(m) > crit) hi = m; else lo = m; }
    return (lo + hi) / 2;
  }
  return b;
}
// Lo mismo que computeVertexNormals
function normales(pos, idx) {
  const N = new Float32Array(pos.length);
  for (let q = 0; q < idx.length; q += 3) {
    const a = idx[q] * 3, b = idx[q + 1] * 3, c = idx[q + 2] * 3;
    const cx = pos[c] - pos[b], cy = pos[c + 1] - pos[b + 1], cz = pos[c + 2] - pos[b + 2], ax = pos[a] - pos[b], ay = pos[a + 1] - pos[b + 1], az = pos[a + 2] - pos[b + 2];
    const x = cy * az - cz * ay, y = cz * ax - cx * az, z = cx * ay - cy * ax;
    N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z;
  }
  for (let k = 0; k < N.length; k += 3) { const l = Math.sqrt(N[k] * N[k] + N[k + 1] * N[k + 1] + N[k + 2] * N[k + 2]) || 1; N[k] /= l; N[k + 1] /= l; N[k + 2] /= l; }
  return N;
}

const LOBE_FRAG = /* glsl */`
uniform vec3 uColor; uniform float uTime; varying vec3 vN; varying vec3 vV; varying vec3 vP;
void main(){
  float f = max(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0);
  float rings = smoothstep(0.035, 0.0, abs(fract(vP.x * 14.0 - uTime * 0.15) - 0.5) - 0.46);
  float a = pow(f, 3.0) * 0.75 + 0.045 + rings * 0.10 * (0.4 + f);
  gl_FragColor = vec4(uColor * a, a);
}`;

// Trayectoria balística del chorro de masa desde L1 (problema restringido de tres cuerpos, RK4)
function massStreamPath(mu, L1x, stopR) {
  const acc = (x, y, vx, vy) => {
    const r1 = Math.hypot(x + mu, y) ** 3, r2 = Math.hypot(x - 1 + mu, y) ** 3;
    const ax = x - (1 - mu) * (x + mu) / r1 - mu * (x - 1 + mu) / r2 + 2 * vy;
    const ay = y - (1 - mu) * y / r1 - mu * y / r2 - 2 * vx;
    return [ax, ay];
  };
  let s = [L1x + 0.004, 0, 0.02, -0.004];
  const pts = [[s[0], s[1]]];
  const h = 0.0015;
  for (let k = 0; k < 6000; k++) {
    const f = (st) => { const [ax, ay] = acc(st[0], st[1], st[2], st[3]); return [st[2], st[3], ax, ay]; };
    const k1 = f(s), k2 = f(s.map((v, i) => v + k1[i] * h / 2)), k3 = f(s.map((v, i) => v + k2[i] * h / 2)), k4 = f(s.map((v, i) => v + k3[i] * h));
    s = s.map((v, i) => v + (h / 6) * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]));
    if (k % 6 === 0) pts.push([s[0], s[1]]);
    if (Math.hypot(s[0] - 1 + mu, s[1]) < stopR) break;
  }
  pts.push([s[0], s[1]]);
  return pts;
}

function luminosityWeight(L) { return Math.max(0.02, Math.log10(1 + L * 10)); }

/* ------------------------------------------------------------------ */
/*  Constructor de escena                                               */
/* ------------------------------------------------------------------ */

/**
 * @param {string|object} seedOrSpec  semilla o spec ya generado con generateSystem()
 * @param {{detail?:'alta'|'media'|'baja', timeScale?:number, lights?:boolean, planetDetail?:string, planetResolucion?:number, cielo?:{value:THREE.Texture}}} [opts]
 *   cielo: uniform con el cubo del fondo (createBackdrop().textura); los agujeros negros lo doblan también fuera de pantalla
 */
export function buildSystem(seedOrSpec, opts = {}) {
  const pasos = pasosDelSistema(seedOrSpec, opts); let r; do r = pasos.next(); while (!r.done);
  return r.value;
}

/**
 * Lo mismo, pieza a pieza: un generador que suelta la mano entre una y la siguiente y al acabar devuelve lo que buildSystem().
 * Así se monta un sistema con otro a la vista sin que la imagen se pare. Si no se va a terminar, hay que llamar a su return(): suelta lo que lleve hecho.
 */
export function* pasosDelSistema(seedOrSpec, opts = {}) {
  const obra = { soltar: null }; let hecho = null;
  try { return hecho = yield* construye(seedOrSpec, opts, obra); } finally { if (!hecho) obra.soltar?.(); }
}

function* construye(seedOrSpec, opts, obra) {
  const spec = typeof seedOrSpec === 'object' && seedOrSpec?.estrellas ? seedOrSpec : systemSpec(seedOrSpec);
  const root = spec._root;
  const nodes = spec._nodes;
  const detail = opts.detail ?? 'media';
  const planetDetail = opts.planetDetail ?? (spec.planetas.length > 14 && detail === 'alta' ? 'media' : detail);
  const rng = makeRng(spec.seed, 'escena');
  const cielo = opts.cielo || { value: null };
  const delante = [];      // planetas y lunas, para que los que pasen por delante de un agujero no salgan repetidos en su lente
  const hayAgujero = spec.estrellas.some((s) => s.clase === 'agujero-negro') || spec.anomalias.some((x) => x.tipo === 'agujero-de-gusano');
  const tiempoReal = { value: 0 };
  const atenua = { value: 1 };            // brillo de las órbitas (setAtenuacion)
  const orbitas = [];                     // líneas con estela que avanzan con el tiempo

  const group = new THREE.Group();
  group.name = `sistema:${spec.seed}`;
  group.userData.spec = spec;
  const layers = {
    orbitas: new THREE.Group(), zonas: new THREE.Group(), civilizacion: new THREE.Group(), cinturones: new THREE.Group(), etiquetasGravedad: [],
  };
  for (const k of ['orbitas', 'zonas', 'civilizacion', 'cinturones']) { layers[k].name = k; group.add(layers[k]); }

  const disposables = [];
  const track = (o) => { if (o) disposables.push(o); return o; };
  const trackObj = (obj) => { obj.traverse((o) => { if (o.geometry) track(o.geometry); if (o.material) [].concat(o.material).forEach(track); }); return obj; };
  const pxMaterials = [];        // materiales con uPx
  const realTimeUniforms = [];   // uTime en segundos reales
  const simTimeUniforms = [];    // uTime en días simulados
  const bodies = [];
  const updaters = [];
  const stars = [], planets = [];
  obra.soltar = dispose;

  // Estado de tiempo
  const state = { t: opts.t0 ?? 0, real: 0, timeScale: opts.timeScale ?? 2, paused: false };

  // Efemérides externas opcionales (p. ej. el módulo de órbitas con perturbaciones):
  // opts.efemerides.posicion(id, tDias, out) -> true si ha escrito en out la posición
  // relativa al padre en unidades de escena; si no, se usa Kepler.
  const eph = opts.efemerides && typeof opts.efemerides.posicion === 'function' ? opts.efemerides : null;
  function orbitPos(id, orbita, t, out) {
    if (eph) { try { if (eph.posicion(id, t, out)) return out; } catch (e) { /* respaldo kepleriano */ } }
    return keplerPosition(orbita, t, out);
  }

  // Posiciones de nodos
  for (const n of nodes) { n._pos = v3(); n._rel = v3(); n._vel = v3(); }
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const starNode = new Map(nodes.filter((n) => n.tipo === 'estrella').map((n) => [n.estrella.id, n]));

  function placeNodes(t) {
    (function walk(n, pos) {
      n._pos.copy(pos);
      if (n.tipo !== 'par') return;
      orbitPos(n.id, n.orbita, t, _k); n._rel.set(_k.x, _k.y, _k.z);
      const dtv = (n.orbita.periodoVisualDias || n.orbita.periodoDias) * 0.001;
      orbitPos(n.id, n.orbita, t + dtv, _k); n._vel.set(_k.x, _k.y, _k.z).sub(n._rel);
      const fa = n.b.M / n.M, fb = n.a.M / n.M;
      walk(n.a, v3().copy(pos).addScaledVector(n._rel, -fa));
      walk(n.b, v3().copy(pos).addScaledVector(n._rel, fb));
    })(root, v3());
  }
  placeNodes(state.t);

  // Centro luminoso de un nodo (para la luz de los planetas y las colas de cometa)
  const starsUnder = (n) => (n.tipo === 'estrella' ? [n.estrella] : [...starsUnder(n.a), ...starsUnder(n.b)]);
  function lightCenter(n, out) {
    const ss = starsUnder(n); let w = 0; out.set(0, 0, 0);
    for (const s of ss) { const k = luminosityWeight(s.luminosidadSol) + (s.clase === 'agujero-negro' && s.flags.discoAcrecion ? 1 : 0); out.addScaledVector(starNode.get(s.id)._pos, k); w += k; }
    return w > 0 ? out.multiplyScalar(1 / w) : out.copy(n._pos);
  }
  function lightColor(n) {
    const ss = starsUnder(n); const c = new THREE.Color(0, 0, 0); let w = 0;
    for (const s of ss) { const k = luminosityWeight(s.luminosidadSol); const sc = new THREE.Color(s.clase === 'agujero-negro' ? 0xffc080 : s.color); c.r += sc.r * k; c.g += sc.g * k; c.b += sc.b * k; w += k; }
    if (w) c.multiplyScalar(1 / w);
    return c.lerp(new THREE.Color(1, 1, 1), 0.45);
  }

  /* ---------------- Estrellas ---------------- */
  for (const s of spec.estrellas) {
    yield;
    const h = yield* pasosDeEstrella(s, { detail, escalaNebulosa: opts.escalaNebulosa ?? 0.6, cielo, delante });
    h.group.name = `estrella:${s.id}`;
    group.add(h.group);
    let light = null;
    if (opts.lights !== false && s.clase !== 'enana-marron') {
      const L = s.clase === 'agujero-negro' ? (s.flags.discoAcrecion ? 3e3 : 0) : s.luminosidadSol;
      const intensity = THREE.MathUtils.clamp(1.2 + Math.log10(Math.max(L, 1e-4)) * 0.45, 0.35, 4.5);
      light = new THREE.PointLight(s.clase === 'agujero-negro' ? 0xffc890 : s.color, intensity, 0, 0);
      h.group.add(light);
    }
    const node = starNode.get(s.id);
    stars.push({ star: s, handle: h, node, light });
    const disco = s.flags.discoAcrecion ? s.flags.discoAcrecion.exterior : 0;
    const b = { id: s.id, tipo: 'estrella', nombre: s.nombre, subtitulo: s.claseNombre, radio: Math.max(s.radio, h.coreRadius ?? 0), radioVista: s.clase === 'agujero-negro' ? h.lens.radius * 1.75 : undefined, position: v3(), datos: s, object3D: h.group,
      encuadre: Math.max(s.radio * 7, disco * 2.4, 5) + 6 };
    bodies.push(b);
    updaters.push(() => { h.group.position.copy(node._pos); b.position.copy(node._pos); });
  }
  const ambient = opts.lights !== false ? new THREE.AmbientLight(0x2a2048, 0.55) : null;
  if (ambient) group.add(ambient);

  /* ---------------- Órbitas de las estrellas ---------------- */
  for (const n of nodes) {
    if (n.tipo !== 'par') continue;
    yield;
    const orb = { ...n.orbita, eEscena: n.orbita.eEscena ?? n.orbita.e }, fa = n.b.M / n.M, fb = n.a.M / n.M;
    const la = lineaOrbita(orb, 0xffd9a0, 0.34, atenua, -fa), lb = lineaOrbita(orb, 0xffd9a0, 0.34, atenua, fb);
    orbitas.push(la, lb);
    const g = new THREE.Group(); g.add(la, lb); trackObj(g);
    layers.orbitas.add(g);
    updaters.push(() => g.position.copy(n._pos));
  }

  /* ---------------- Zonas: habitable y línea de hielo ---------------- */
  for (const n of nodes) {
    if (!n.zonaHabitable || !n.planetas.length) continue;
    yield;
    const zin = escalaEscena(spec, n.id, n.zonaHabitable.interiorUA), zout = escalaEscena(spec, n.id, n.zonaHabitable.exteriorUA);
    if (zout <= n.nucleo * 0.9) continue;
    const zi = Math.max(zin, n.nucleo * 0.85);
    const ring = new THREE.Mesh(new THREE.RingGeometry(zi, zout, 192, 1), new THREE.ShaderMaterial({
      vertexShader: ZONE_VERT, fragmentShader: ZONE_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uIn: { value: zi }, uOut: { value: zout }, uColor: { value: new THREE.Color(0x52f0b0) }, uOpacity: { value: 0.9 }, uTime: { value: 0 } },
    }));
    ring.rotation.x = -Math.PI / 2;
    realTimeUniforms.push(ring.material.uniforms.uTime);
    const g = new THREE.Group(); g.add(ring);
    if (n.lineaHieloUA) {
      const fr = escalaEscena(spec, n.id, n.lineaHieloUA);
      if (fr > n.nucleo) g.add(dashedCircle(fr, 0x9ad8ff, 0.45));
    }
    trackObj(g);
    layers.zonas.add(g);
    updaters.push(() => g.position.copy(n._pos));
  }

  /* ---------------- Lóbulos de Roche, puntos de Lagrange del par, transferencia ---------------- */
  const pairFrames = [];
  for (const n of nodes) {
    if (n.tipo !== 'par' || n.orbita.aUA > 2) continue;
    const tr = n.transferencia;
    // Marco: donante (o A) en -mu, compañera en 1-mu; eje X de la primera a la segunda
    const first = tr ? (n.a.tipo === 'estrella' && n.a.estrella.id === tr.donante ? n.a : n.b) : n.a;
    const second = first === n.a ? n.b : n.a;
    const mu = second.M / n.M;
    const L = lagrangeOfPair(mu);
    const phiAt = (x, y) => -(1 - mu) / Math.hypot(x + mu, y) - mu / Math.hypot(x - 1 + mu, y) - 0.5 * (x * x + y * y);
    const frame = new THREE.Group(); frame.matrixAutoUpdate = false; frame.name = `roche:${n.id}`;
    // Lóbulos de Roche como superficies de cristal (la donante, en tono cálido si cede masa)
    const lob = new THREE.Group();
    for (const w of [0, 1]) {
      yield;
      const m = new THREE.Mesh(rocheLobeGeometry(mu, L.L1[0], w), new THREE.ShaderMaterial({
        vertexShader: WORM_VERT, fragmentShader: LOBE_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { uColor: { value: new THREE.Color(tr && w === 0 ? 0xffa27a : 0x9e8cff) }, uTime: { value: 0 } },
      }));
      realTimeUniforms.push(m.material.uniforms.uTime);
      m.renderOrder = 3;
      lob.add(m);
    }
    yield;
    const lobLine = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(rocheContour(mu, phiAt(L.L1[0], 0) + 1e-4), 3)),
      new THREE.LineBasicMaterial({ color: 0xc8b8ff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
    lob.add(lobLine);
    yield;
    const outer = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(rocheContour(mu, phiAt(L.L2[0], 0) + 1e-4, 160), 3)),
      new THREE.LineBasicMaterial({ color: 0x6a5acd, transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending }));
    frame.add(lob, outer);
    const lp = [], lc = [], ls = [];
    for (const k of ['L1', 'L2', 'L3', 'L4', 'L5']) { lp.push(L[k][0], 0, L[k][1]); lc.push(1, 0.85, 0.45); ls.push(0.7); }
    const lpts = glowPoints(lp, lc, ls, { shape: 1, opacity: 0.9 });
    pxMaterials.push(lpts.material); realTimeUniforms.push(lpts.material.uniforms.uTime);
    frame.add(lpts);
    trackObj(frame);
    layers.zonas.add(frame);
    const marks = ['L1', 'L2', 'L3', 'L4', 'L5'].map((k) => {
      const b = { id: `${n.id}-${k}`, tipo: 'lagrange', etiqueta: `${k} · ${n.id}`, nombre: `${k} de ${spec.nombre} ${n.id}`, subtitulo: 'Punto de Lagrange del par de estrellas', radio: 0.5, position: v3(), local: new THREE.Vector3(L[k][0], 0, L[k][1]), capa: 'zonas' };
      bodies.push(b); return b;
    });
    // Chorro de transferencia de masa
    let stream = null;
    if (tr) {
      yield;
      const acc = second.estrella;
      const sep0 = n.orbita.aEscena;
      const stopR = (acc.flags.discoAcrecion?.exterior ?? 1) / sep0 * 0.8;
      const path = massStreamPath(mu, L.L1[0], stopR);
      const N = detail === 'baja' ? 900 : 1800, gas = 260;       // granos y, además, bocanadas grandes y tenues que le dan cuerpo
      const pos = new Float32Array((N + gas) * 3), col = new Float32Array((N + gas) * 3), size = new Float32Array(N + gas);
      const donorCol = new THREE.Color(first.estrella.color), hot = new THREE.Color(0xbfd4ff);
      const params = [];
      for (let i = 0; i < N; i++) { params.push([rng(), 0.04 + rng() * 0.05, (rng() - 0.5) * 0.026, (rng() - 0.5) * 0.016, 1]); size[i] = 0.1 + Math.pow(rng(), 3) * 0.25; }
      for (let i = N; i < N + gas; i++) { params.push([(i - N + 0.5) / gas, 0.05, Math.sin(i * 2.4) * 0.012, Math.sin(i * 1.7) * 0.008, 0.055 + 0.02 * Math.sin(i * 0.37)]); size[i] = (0.030 + 0.012 * Math.sin(i * 5.1)) * sep0; }
      // El gas acelera al caer: los granos se separan solos, pero las bocanadas se reparten por igual a lo largo del camino
      const largo = [0]; for (let k = 1; k < path.length; k++) largo.push(largo[k - 1] + Math.hypot(path[k][0] - path[k - 1][0], path[k][1] - path[k - 1][1]));
      const igual = Array.from({ length: 65 }, (_, i) => { const s = i / 64 * largo.at(-1); let k = 1; while (k < largo.length - 1 && largo[k] < s) k++; return (k - 1 + (s - largo[k - 1]) / (largo[k] - largo[k - 1])) / (path.length - 1); });
      // Con un agujero negro van en dos copias, una por detrás de él y otra por delante (ver NEGRO_GLSL)
      const negro = acc.clase === 'agujero-negro' ? stars.find((s) => s.star === acc).handle : null, uEje = { value: new THREE.Vector3(0, 1, 0) };
      const comunes = negro && { uNegro: { value: new THREE.Vector4(1 - mu, negro.lens.R, negro.lens.alcance, stopR) }, uEje };
      const copias = (hace) => (negro ? [1, -1] : [0]).forEach((lado) => { const o = hace(lado ? { ...comunes, uLado: { value: lado } } : null); if (lado < 0) o.renderOrder = 8; o.frustumCulled = false; frame.add(o); trackObj(o); });
      stream = glowPoints(pos, col, size, { opacity: 0.7 });
      // Hilo continuo del chorro
      const hilo = new THREE.BufferGeometry().setFromPoints(path.map(([x, y]) => new THREE.Vector3(x, 0, y)));
      copias((u) => new THREE.Line(hilo, u ? new THREE.ShaderMaterial({ vertexShader: HILO_VERT, fragmentShader: HILO_FRAG, uniforms: { ...u, uColor: { value: new THREE.Vector4(...new THREE.Color(0xffd0b0).toArray(), 0.55) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
        : new THREE.LineBasicMaterial({ color: 0xffd0b0, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })));
      const golpe = path[path.length - 1], hs = glowPoints([golpe[0], 0, golpe[1]], [1.4, 1.5, 2.2], [Math.min(1.2, sep0 * 0.04)], {}); // punto caliente donde el chorro choca con el disco
      for (const p of [stream, hs]) copias((u) => {
        const m = glowPointsMaterial({ opacity: p === hs ? 1 : 0.7, negro: u, tenue: true }); pxMaterials.push(m); if (p === hs) realTimeUniforms.push(m.uniforms.uTime);
        return new THREE.Points(p.geometry, m);
      });
      stream.material.dispose(); hs.material.dispose();
      // El chorro vive en la capa de estrellas (siempre visible), no en la de zonas
      layers.zonas.remove(frame);
      const fz = new THREE.Group(); fz.matrixAutoUpdate = false; fz.add(lob, outer, lpts); layers.zonas.add(fz);
      group.add(frame);
      pairFrames.push({ n, first, second, frame: fz, marks });
      stream.userData = { path, params, donorCol, hot, uEje, eje: negro?.eje, igual, granos: N };
    }
    pairFrames.push({ n, first, second, frame, marks, stream });
  }
  const _X = v3(), _Y = v3(), _Z = v3(), _M4 = new THREE.Matrix4(), _S = v3();
  function updatePairFrames() {
    for (const pf of pairFrames) {
      const a = pf.first._pos, b = pf.second._pos;
      _X.copy(b).sub(a); const sep = _X.length(); _X.normalize();
      _Z.copy(pf.n._vel); _Z.addScaledVector(_X, -_Z.dot(_X)); // dirección del movimiento de la segunda
      if (pf.second === pf.n.a) _Z.negate();
      if (_Z.lengthSq() < 1e-10) _Z.set(0, 0, 1); _Z.normalize();
      _Y.crossVectors(_Z, _X).normalize();
      _M4.makeBasis(_X.clone().multiplyScalar(sep), _Y.clone().multiplyScalar(sep), _Z.clone().multiplyScalar(sep));
      _M4.setPosition(pf.n._pos);
      pf.frame.matrix.copy(_M4); pf.frame.matrixWorldNeedsUpdate = true;
      if (pf.marks) for (const m of pf.marks) m.position.copy(m.local).applyMatrix4(_M4);
      if (pf.stream) {
        const { path, params, donorCol, hot, uEje, eje, igual, granos } = pf.stream.userData;
        if (eje) uEje.value.set(eje.dot(_X), eje.dot(_Y), eje.dot(_Z));
        const P = pf.stream.geometry.attributes.position.array, C = pf.stream.geometry.attributes.aColor.array;
        const last = path.length - 1;
        for (let i = 0; i < params.length; i++) {
          const [ph, sp, ox, oy, luz] = params[i];
          const u = (ph + state.real * sp) % 1, w = u * 64, j = Math.floor(w);
          const f = (i < granos ? u : igual[j] + (igual[j + 1] - igual[j]) * (w - j)) * last, k = Math.floor(f), t = f - k;
          const p0 = path[k], p1 = path[Math.min(k + 1, last)];
          P[i * 3] = p0[0] + (p1[0] - p0[0]) * t + ox * (1 - u);
          P[i * 3 + 1] = oy * (1 - u);
          P[i * 3 + 2] = p0[1] + (p1[1] - p0[1]) * t + ox * (1 - u);
          const br = (0.18 + u * 1.15) * luz;
          C[i * 3] = (donorCol.r + (hot.r - donorCol.r) * u) * br; C[i * 3 + 1] = (donorCol.g + (hot.g - donorCol.g) * u) * br; C[i * 3 + 2] = (donorCol.b + (hot.b - donorCol.b) * u) * br;
        }
        pf.stream.geometry.attributes.position.needsUpdate = true; pf.stream.geometry.attributes.aColor.needsUpdate = true;
      }
    }
  }

  /* ---------------- Planetas ---------------- */
  let marcoZona = null;
  for (const p of spec.planetas) {
    yield;
    const host = nodeById.get(p.orbita.alrededorDe);
    const popts = { radius: p.radio, detail: planetDetail, ...(opts.planetResolucion ? { resolucion: opts.planetResolucion } : {}), ...(p.planetOpts || {}) };
    let h;
    try { h = PL.pasosDe ? yield* PL.pasosDe(p.planetSeed, popts) : PL.generatePlanet(p.planetSeed, popts); } catch (e) {
      // un tipo de otro módulo que falla al montarse no deja sin abrir el sistema: en su lugar sale un mundo de roca
      console.warn(`sistemas-estelares: ${p.id} (${popts.tipo}) no se ha podido montar`, e);
      h = PL.generatePlanet(p.planetSeed, { ...popts, tipo: 'rocoso' });
    }
    h.group.name = `planeta:${p.id}`;
    group.add(h.group);
    if (typeof h.setLightColor === 'function') h.setLightColor(lightColor(host));
    const extras = new THREE.Group(); extras.name = 'extras'; // en radios del planeta
    h.group.add(extras);
    const entry = { p, h, host, extras, lightPos: v3(), tails: [], minor: null, spinners: [] };
    planets.push(entry);
    yield;

    // Órbita
    const orbitLine = lineaOrbita(p.orbita, p.zona === 'habitable' ? 0x6ff0c0 : p.civilizacion && !p.civilizacion.extinta ? 0xffd27a : 0xa48cff, p.zona === 'habitable' ? 0.46 : 0.36, atenua);
    trackObj(orbitLine); layers.orbitas.add(orbitLine); orbitas.push(orbitLine);
    entry.orbitLine = orbitLine;

    // Lunas menores (instanciadas)
    if (p.lunasMenores > 0) {
      const n = p.lunasMenores;
      const geo = track(new THREE.IcosahedronGeometry(1, 1));
      const mat = track(new THREE.MeshStandardMaterial({ color: 0x9a90a8, roughness: 0.95, metalness: 0, flatShading: true }));
      const im = new THREE.InstancedMesh(geo, mat, n);
      const mrng = makeRng(p.planetSeed, 'lunas-menores');
      const data = [];
      const inner = Math.max(2.2, p.hueco + 0.3), outer = Math.max(inner + 1, (p.alcanceEscena / p.radio) * 0.95);
      for (let i = 0; i < n; i++) {
        const d = inner + Math.pow(mrng(), 0.8) * (outer - inner);
        data.push({ d, ph: mrng() * 6.283, w: (2 * Math.PI) / (6 * Math.pow(d / 2, 1.5)) * (mrng() < 0.12 ? -1 : 1), inc: (mrng() - 0.5) * (mrng() < 0.2 ? 1.2 : 0.25), s: 0.025 + Math.pow(mrng(), 3) * 0.07 });
      }
      im.userData.data = data;
      extras.add(im);
      entry.minor = im;
    }

    // Esfera de Hill y límite de Roche (capa de zonas): la misma pieza en todos, cada uno a su tamaño
    {
      const Z = marcoZona ??= { esfera: track(new THREE.SphereGeometry(1, 48, 24)), aro: track(new THREE.BufferGeometry().setFromPoints(circlePoints(2.44, 96))), linea: track(new THREE.LineBasicMaterial({ color: 0xff7a9a, transparent: true, opacity: 0.55, depthWrite: false })),
        cristal: track(new THREE.ShaderMaterial({
          vertexShader: WORM_VERT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          uniforms: { uColor: { value: new THREE.Color(0x8f7bff) } },
          fragmentShader: /* glsl */`uniform vec3 uColor; varying vec3 vN; varying vec3 vV; varying vec3 vP;
            void main(){ float f = max(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0); float lat = abs(fract(atan(vP.z, vP.x) * 3.8197) - 0.5);
              float a = pow(f, 4.0) * 0.55 + smoothstep(0.03, 0.0, lat) * 0.06 * f; gl_FragColor = vec4(uColor * a, a); }`,
        })) };
      const hill = new THREE.Mesh(Z.esfera, Z.cristal), roche = new THREE.LineLoop(Z.aro, Z.linea);
      hill.scale.setScalar(Math.max(p.alcanceEscena / p.radio, 2.6));
      const zg = new THREE.Group(); zg.add(hill, roche); zg.userData.capa = 'zonas';
      extras.add(zg);
      entry.zoneGroup = zg;
    }

    // Anillos gigantes (anomalía)
    if (p.anomalia === 'anillo-gigante') {
      const rIn = Math.max(3, p.hueco + 0.4), rOut = rIn + p.alcanceEscena / p.radio * 0.8;
      const rg = new THREE.Mesh(track(new THREE.RingGeometry(rIn, rOut, 256, 1)), track(new THREE.ShaderMaterial({
        vertexShader: ZONE_VERT, fragmentShader: /* glsl */`
          uniform float uIn; uniform float uOut; varying vec2 vXY;
          float h(float x){ return fract(sin(x * 127.1) * 43758.5); }
          void main(){ float r = length(vXY); float t = (r - uIn) / (uOut - uIn);
            float b = 0.5 + 0.5 * sin(t * 90.0 + h(floor(t * 30.0)) * 6.0) * h(floor(t * 60.0));
            float a = smoothstep(0.0, 0.05, t) * smoothstep(1.0, 0.85, t) * b * 0.42;
            vec3 c = mix(vec3(0.85, 0.75, 1.0), vec3(1.0, 0.8, 0.6), t);
            gl_FragColor = vec4(c * a, a); }`,
        uniforms: { uIn: { value: rIn }, uOut: { value: rOut } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
      })));
      rg.rotation.x = -Math.PI / 2 + 0.35;
      extras.add(rg);
    }

    // Planeta desintegrándose: cola de roca evaporada
    if (p.anomalia === 'desintegrandose') {
      const tail = track(crearCola({ tipo: 'roca', color: 0xffa868, color2: 0x9a4a2c, semilla: makeRng(p.planetSeed, 'cola')() * 40, curva: 0.75, ancho0: p.radio * 1.15, ancho1: 0.16, segmentos: 56 }));
      group.add(tail.mesh);
      entry.tails.push({ cola: tail, len: 30 });
    }

    // Civilización visible: la del módulo de civilizaciones si nos lo pasan (opts.crearCivilizacion),
    // y si no, la propia (luces, estaciones, anillo orbital, ruinas…)
    const civ = p.civilizacion;
    if (civ) {
      yield;
      let externa = null;
      if (typeof opts.crearCivilizacion === 'function' && !civ.extinta) {
        try {
          const main = starsUnder(host).sort((a, b) => b.luminosidadSol - a.luminosidadSol)[0];
          externa = opts.crearCivilizacion(p.planetSeed, { ...p.meta, civilizacion: civ, contexto: p.planetOpts?.contexto },
            { star: { position: starNode.get(main.id)._pos, radius: main.radio } });
          externa?.attach?.(h, { scene: group });
        } catch (err) { console.warn('[sistemas-estelares] civilización externa falló, uso la propia', err); externa = null; }
      }
      if (externa) entry.civExterna = externa; else buildCivilization(entry, civ);
    }

    // De cerca se ve el planeta grande; si tiene compañeros, caben todos y la cámara no se mete entre ellos
    const junto = p.multiple?.alcance ?? 1;
    const b = { id: p.id, tipo: 'planeta', nombre: p.nombre, subtitulo: `${p.designacion} · ${p.tipoNombre}`, radio: p.radio, position: v3(), datos: p, object3D: h.group, alcance: p.alcanceEscena,
      asa: h, encuadre: p.radio * Math.max(p.anomalia === 'anillo-gigante' ? 11 : p.anomalia ? 9 : 6.2, junto * 2.6) + (p.anomalia ? 2 : 0.4), cerca: p.radio * junto };
    bodies.push(b);
    entry.body = b;
    if (hayAgujero) {
      const con = (nodo, abulta) => delante.push({ nodo, abulta, position: v3(), radio: 0 });
      const parejas = h.companions || [];   // en un planeta doble el grupo es el punto de equilibrio, no el planeta
      con(parejas.length ? h.mesh : h.group, Math.max(1.1, p.hueco > 1.05 && !parejas.length ? p.hueco * 1.04 : 0, civ?.rasgos.includes('anillo-orbital') ? 1.55 : 0));
      for (const c of parejas) con(c.group, 1.1);
      for (const l of h.moons || []) con(l.group || l, (l.radio ?? l.userData?.luna?.radio ?? 0.3) * 1.1);   // los mundos exóticos dan cada luna como malla suelta
    }
  }

  function buildCivilization(entry, civ) {
    const { p, h, extras } = entry;
    const crng = makeRng(p.planetSeed, 'civ');
    const civGroup = new THREE.Group(); civGroup.userData.capa = 'civilizacion';
    extras.add(civGroup);
    entry.civGroup = civGroup;
    const warm = new THREE.Color(crng.pick([0xffc46b, 0xffb35a, 0xfff0b0, 0xd8a0ff, 0x8fe0ff]));
    // Luces de ciudades: hija de la superficie para girar con ella
    if (civ.rasgos.includes('luces') || civ.rasgos.includes('ruinas')) {
      const pu = h.uniforms, terreno = !!(pu?.uRelieve && pu.uNiveles && pu.uListo);
      const m = new THREE.Mesh(track(new THREE.SphereGeometry(1.006, 96, 48)), track(new THREE.ShaderMaterial({
        vertexShader: CITY_VERT, fragmentShader: CITY_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        defines: terreno ? { TERRENO: 1 } : {},
        uniforms: {
          ...(terreno ? { uRelieve: pu.uRelieve, uNiveles: pu.uNiveles, uListo: pu.uListo } : {}),
          uLightDir: { value: h.lightDirection }, uColor: { value: warm }, uColor2: { value: new THREE.Color(0x9fe8ff) }, uSeed: { value: crng() * 50 },
          uDensity: { value: civ.extinta ? 0.08 : 0.25 + civ.nivel * 0.1 }, uTime: { value: 0 },
        },
      })));
      realTimeUniforms.push(m.material.uniforms.uTime);
      h.mesh.add(m);
      entry.cityMesh = m;
    }
    // Estaciones orbitales
    for (let i = 0; i < civ.estaciones; i++) {
      const st = new THREE.Group();
      const ringR = 0.05 + crng() * 0.03;
      const mat = track(new THREE.MeshStandardMaterial({ color: 0xcfc8e8, metalness: 0.7, roughness: 0.35, emissive: warm, emissiveIntensity: 0.12 }));
      const torus = new THREE.Mesh(track(new THREE.TorusGeometry(ringR, ringR * 0.18, 8, 32)), mat);
      const hub = new THREE.Mesh(track(new THREE.CylinderGeometry(ringR * 0.18, ringR * 0.18, ringR * 1.4, 10)), mat);
      hub.rotation.x = Math.PI / 2;
      const spoke = new THREE.Mesh(track(new THREE.BoxGeometry(ringR * 2, ringR * 0.06, ringR * 0.06)), mat);
      const spoke2 = spoke.clone(); spoke2.rotation.z = Math.PI / 2;
      st.add(torus, hub, spoke, spoke2);
      const blink = glowPoints([0, 0, 0], [warm.r * 2, warm.g * 2, warm.b * 2], [ringR * 1.6 * p.radio], { blink: 1 });
      track(blink.geometry); track(blink.material); pxMaterials.push(blink.material); realTimeUniforms.push(blink.material.uniforms.uTime);
      st.add(blink);
      const orbit = new THREE.Group();
      orbit.rotation.set((crng() - 0.5) * 1.2, crng() * 6.28, (crng() - 0.5) * 0.8);
      const d = Math.max(1.9, p.hueco + 0.35) + crng() * 1.3;
      st.position.set(d, 0, 0);
      orbit.add(st);
      civGroup.add(orbit);
      entry.spinners.push({ obj: orbit, w: 0.5 / Math.pow(d, 1.5) }, { obj: st, w: 0.6 });
    }
    // Anillo orbital + ascensores (giran con la superficie)
    if (civ.rasgos.includes('anillo-orbital')) {
      const ring = new THREE.Mesh(track(new THREE.TorusGeometry(1.5, 0.014, 6, 256)), track(new THREE.ShaderMaterial({
        vertexShader: UV_VERT, fragmentShader: RINGSTRUCT_FRAG, uniforms: { uColor: { value: warm.clone().multiplyScalar(1.2) }, uTime: { value: 0 } },
      })));
      realTimeUniforms.push(ring.material.uniforms.uTime);
      ring.rotation.x = Math.PI / 2;
      const ringHolder = new THREE.Group(); ringHolder.add(ring); ringHolder.userData.capa = 'civilizacion';
      const pts = [];
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.3; pts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), new THREE.Vector3(Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5)); }
      const lifts = new THREE.LineSegments(track(new THREE.BufferGeometry().setFromPoints(pts)), track(new THREE.LineBasicMaterial({ color: warm, transparent: true, opacity: 0.8 })));
      ringHolder.add(lifts);
      h.mesh.add(ringHolder);
      entry.ringHolder = ringHolder;
    }
    // Ruinas: arcos rotos a la deriva
    if (civ.rasgos.includes('ruinas')) {
      const mat = track(new THREE.MeshStandardMaterial({ color: 0x4a4458, metalness: 0.6, roughness: 0.7, emissive: 0x2a1840, emissiveIntensity: 0.3 }));
      for (let i = 0; i < 7; i++) {
        const arc = new THREE.Mesh(track(new THREE.TorusGeometry(Math.max(1.7, p.hueco + 0.3) + crng() * 0.5, 0.012, 5, 32, 0.3 + crng() * 0.7)), mat);
        arc.rotation.set(Math.PI / 2 + (crng() - 0.5) * 0.3, crng() * 6.28, (crng() - 0.5) * 0.3);
        civGroup.add(arc);
        entry.spinners.push({ obj: arc, w: (crng() - 0.5) * 0.05 });
      }
    }
    // Faro
    if (civ.rasgos.includes('faro')) {
      const f = glowPoints([0, 2.6, 0], [0.7, 1.4, 2.2], [0.6 * p.radio], { blink: 1 });
      track(f.geometry); track(f.material); pxMaterials.push(f.material); realTimeUniforms.push(f.material.uniforms.uTime);
      civGroup.add(f);
    }
  }

  /* ---------------- Megaestructuras de Dyson ---------------- */
  const dysons = [];
  for (const p of spec.planetas) {
    const civ = p.civilizacion;
    if (!civ || civ.nivel < 4) continue;
    if (planets.find((e) => e.p === p)?.civExterna) continue; // el módulo de civilizaciones pone su propio enjambre
    const host = nodeById.get(p.orbita.alrededorDe);
    const ss = starsUnder(host).filter((s) => !['agujero-negro', 'neutrones', 'pulsar', 'magnetar', 'estrella-quark'].includes(s.clase));
    if (!ss.length) continue;
    const target = ss.sort((a, b) => b.luminosidadSol - a.luminosidadSol)[0];
    if (dysons.some((d) => d.star === target)) continue;
    yield;
    const drng = makeRng(spec.seed, 'dyson-' + target.id);
    const R = target.radio * (civ.nivel >= 5 ? 2.4 : 2.0) + 0.8;
    const g = new THREE.Group(); g.userData.capa = 'civilizacion';
    const panelMat = track(new THREE.MeshStandardMaterial({ color: 0xa59fc4, metalness: 0.35, roughness: 0.42, emissive: 0x4a34c8, emissiveIntensity: 0.10, side: THREE.DoubleSide }));
    // Enjambre: anillos inclinados de paneles hexagonales
    const nRings = civ.nivel >= 5 ? 5 : drng.int(3, 6), perRing = 90;
    const im = new THREE.InstancedMesh(track(new THREE.CircleGeometry(1, 6)), panelMat, nRings * perRing);
    const rings = [];
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = v3(), sc = v3();
    for (let r = 0; r < nRings; r++) rings.push({ q: new THREE.Quaternion().setFromEuler(new THREE.Euler(drng.range(-1.2, 1.2), drng.range(0, 6.28), drng.range(-1.2, 1.2))), rad: R * drng.range(1.05, 1.35), w: drng.range(0.04, 0.09) * (drng() < 0.5 ? -1 : 1), ph: drng() * 6.28 });
    im.userData = { rings, perRing, m4, q, pos, sc, size: target.radio * 0.11 };
    g.add(im);
    // Esfera parcial (tipo II): armazón geodésico + paneles en la mitad de las caras
    if (civ.nivel >= 5) {
      const ico = track(new THREE.IcosahedronGeometry(R * 1.5, 3));
      const edges = new THREE.LineSegments(track(new THREE.EdgesGeometry(ico)), track(new THREE.LineBasicMaterial({ color: 0xb08cff, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })));
      const posA = ico.attributes.position.array; const keep = [];
      for (let f = 0; f < posA.length / 9; f++) {
        const cx = posA[f * 9] + posA[f * 9 + 3] + posA[f * 9 + 6], cy = posA[f * 9 + 1] + posA[f * 9 + 4] + posA[f * 9 + 7];
        if (Math.sin(cx * 0.7 / R) + Math.cos(cy * 0.9 / R) + drng() * 0.8 > 0.6) for (let k = 0; k < 9; k++) keep.push(posA[f * 9 + k]);
      }
      const shell = new THREE.Mesh(track(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(keep, 3))), panelMat);
      shell.geometry.computeVertexNormals();
      g.add(edges, shell);
      g.userData.rotW = 0.01;
    }
    trackObj(g);
    layers.civilizacion.add(g);
    dysons.push({ star: target, group: g, im, node: starNode.get(target.id), R: R * (civ.nivel >= 5 ? 1.55 : 1.3) });
  }
  function updateDysons(dt) {
    for (const d of dysons) {
      d.group.position.copy(d.node._pos);
      if (d.group.userData.rotW) d.group.rotation.y += d.group.userData.rotW * dt;
      const u = d.im.userData; let k = 0;
      for (const r of u.rings) {
        for (let i = 0; i < u.perRing; i++) {
          const a = r.ph + (i / u.perRing) * Math.PI * 2 + state.real * r.w;
          u.pos.set(Math.cos(a) * r.rad, Math.sin(i * 1.7) * 0.15, Math.sin(a) * r.rad).applyQuaternion(r.q);
          u.m4.lookAt(u.pos, new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
          u.sc.setScalar(u.size * (0.7 + 0.3 * Math.sin(i * 3.1)));
          u.m4.scale(u.sc); u.m4.setPosition(u.pos);
          d.im.setMatrixAt(k++, u.m4);
        }
      }
      d.im.instanceMatrix.needsUpdate = true;
    }
  }

  /* ---------------- Tráfico interplanetario ---------------- */
  let traffic = null;
  {
    const civs = planets.filter((e) => e.p.civilizacion && !e.p.civilizacion.extinta && e.p.civilizacion.nivel >= 3);
    const routes = [];
    for (const e of civs) {
      const others = planets.filter((o) => o !== e && o.host === e.host);
      const trng = makeRng(e.p.planetSeed, 'rutas');
      const n = Math.min(others.length, 1 + Math.floor(e.p.civilizacion.nivel / 2));
      const pool = [...others].sort(() => trng() - 0.5).slice(0, n);
      for (const o of pool) routes.push([e, o]);
    }
    if (routes.length) {
      yield;
      const R = routes.slice(0, 8);
      const N = 70 * R.length;
      const g = new THREE.BufferGeometry();
      const aRoute = new Float32Array(N), aPh = new Float32Array(N), aSp = new Float32Array(N), aOff = new Float32Array(N * 3);
      const trng = makeRng(spec.seed, 'trafico');
      for (let i = 0; i < N; i++) { aRoute[i] = i % R.length; aPh[i] = trng(); aSp[i] = (0.02 + trng() * 0.03) * (trng() < 0.5 ? 1 : -1); aOff.set([(trng() - 0.5), (trng() - 0.5) * 0.4, (trng() - 0.5)], i * 3); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
      g.setAttribute('aRoute', new THREE.Float32BufferAttribute(aRoute, 1));
      g.setAttribute('aPh', new THREE.Float32BufferAttribute(aPh, 1));
      g.setAttribute('aSp', new THREE.Float32BufferAttribute(aSp, 1));
      g.setAttribute('aOff', new THREE.Float32BufferAttribute(aOff, 3));
      const mat = new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uA: { value: R.map(() => v3()) }, uB: { value: R.map(() => v3()) }, uC: { value: R.map(() => v3()) }, uReal: { value: 0 }, uPx: { value: 600 } },
        vertexShader: /* glsl */`
          #define NR ${R.length}
          attribute float aRoute; attribute float aPh; attribute float aSp; attribute vec3 aOff;
          uniform vec3 uA[NR]; uniform vec3 uB[NR]; uniform vec3 uC[NR]; uniform float uReal; uniform float uPx;
          varying float vT; varying float vDir; varying float vCerca;
          void main(){
            int r = int(aRoute + 0.5);
            float t = fract(aPh + uReal * aSp);
            vec3 a = uA[r], b = uB[r], c = uC[r];
            vec3 p = mix(mix(a, c, t), mix(c, b, t), t) + aOff * sin(t * 3.14159) * 1.4;
            vT = t; vDir = sign(aSp);
            vec4 mv = modelViewMatrix * vec4(p, 1.0);
            float s = 0.16 * uPx / max(-mv.z, 0.001); vCerca = 1.0 - smoothstep(6.0, 22.0, s);
            gl_PointSize = clamp(s, 1.4, 2.6);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */`
          varying float vT; varying float vDir; varying float vCerca;
          void main(){ vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot(q, q); if (r > 1.0) discard;
            float fade = smoothstep(0.0, 0.08, vT) * smoothstep(1.0, 0.92, vT);
            vec3 c = vDir > 0.0 ? vec3(1.0, 0.82, 0.5) : vec3(0.55, 0.85, 1.0);
            float a = exp(-r * 2.0) * fade * vCerca * 0.62; gl_FragColor = vec4(c * a, a); }`,
      });
      const pts = new THREE.Points(g, mat); pts.frustumCulled = false; pts.userData.capa = 'civilizacion';
      track(g); track(mat); pxMaterials.push(mat);
      layers.civilizacion.add(pts);
      traffic = { pts, routes: R };
    }
  }
  function updateTraffic() {
    if (!traffic) return;
    const u = traffic.pts.material.uniforms;
    traffic.routes.forEach(([a, b], i) => {
      u.uA.value[i].copy(a.h.group.position); u.uB.value[i].copy(b.h.group.position);
      const mid = u.uC.value[i].copy(a.h.group.position).add(b.h.group.position).multiplyScalar(0.5);
      const off = v3().copy(b.h.group.position).sub(a.h.group.position);
      mid.add(v3(-off.z, off.length() * 0.08, off.x).multiplyScalar(0.18));
    });
    u.uReal.value = state.real;
  }

  /* ---------------- Cinturones y discos ---------------- */
  const belts = [];
  for (const c of spec.cinturones) {
    yield;
    const node = nodeById.get(c.alrededorDe);
    const crng = makeRng(spec.seed, 'belt-' + c.id);
    const g = new THREE.Group(); g.name = `cinturon:${c.id}`;
    if (c.tipo === 'disco-protoplanetario') {
      const inner = Math.max(c.interiorEscena, node.nucleo * 0.6), outer = Math.max(c.exteriorEscena, inner * 3);
      const gaps = c.huecosEscena.slice(0, 8); while (gaps.length < 8) gaps.push(-1000);
      const mesh = new THREE.Mesh(track(new THREE.RingGeometry(inner, outer, 256, 4)), track(new THREE.ShaderMaterial({
        vertexShader: ZONE_VERT, fragmentShader: DISK_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        uniforms: { uIn: { value: inner }, uOut: { value: outer }, uGaps: { value: gaps }, uGapCount: { value: c.huecosEscena.length }, uTime: { value: 0 }, uColA: { value: new THREE.Color(0xffa060) }, uColB: { value: new THREE.Color(0x6a3aa0) } },
      })));
      mesh.rotation.x = -Math.PI / 2;
      realTimeUniforms.push(mesh.material.uniforms.uTime);
      g.add(mesh);
    }
    const isDisk = c.tipo === 'disco-protoplanetario';
    const lo = c.interiorEscena, hi = Math.max(c.exteriorEscena, lo * 1.05);
    const area = (hi * hi - lo * lo);
    const N = Math.round(THREE.MathUtils.clamp(area * (c.tipo === 'hielo' ? 0.12 : isDisk ? 0.08 : 0.5), 1200, c.tipo === 'hielo' ? 9000 : 7000) * (detail === 'baja' ? 0.5 : 1));
    const aR = new Float32Array(N), aPh = new Float32Array(N), aW = new Float32Array(N), aY = new Float32Array(N), aS = new Float32Array(N), aT = new Float32Array(N);
    const gaps = c.huecosKirkwood ? c.huecosEscena : [];
    const gapW = (hi - lo) * 0.02;
    const thick = c.tipo === 'hielo' ? 0.06 : c.tipo === 'escombros' ? 0.02 : 0.025;
    for (let i = 0; i < N; i++) {
      let r;
      for (let tries = 0; tries < 8; tries++) {
        const u = crng();
        r = c.tipo === 'asteroides' || c.tipo === 'cristal' ? lo + (hi - lo) * (0.5 + 0.5 * Math.sin((u - 0.5) * Math.PI)) : lo + (hi - lo) * u;
        if (!gaps.some((gp) => Math.abs(r - gp) < gapW * (0.6 + crng() * 0.6))) break;
      }
      const f = (r - lo) / (hi - lo);
      const aUA = c.interiorUA + (c.exteriorUA - c.interiorUA) * f;
      aR[i] = r; aPh[i] = crng() * Math.PI * 2;
      aW[i] = (2 * Math.PI) / periodDays(aUA, node.M) * (0.97 + crng() * 0.06);
      aY[i] = (crng() + crng() + crng() - 1.5) * r * thick;
      aS[i] = (c.tipo === 'hielo' ? 0.16 : 0.12) * (0.4 + Math.pow(crng(), 4) * 2.4);
      aT[i] = crng();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
    for (const [k, arr] of [['aR', aR], ['aPhase', aPh], ['aW', aW], ['aY', aY], ['aSize', aS], ['aTint', aT]]) geo.setAttribute(k, new THREE.Float32BufferAttribute(arr, 1));
    const cols = { asteroides: [0x9a8a7a, 0xc8b8a8], hielo: [0x9ab8e8, 0xe0e8ff], escombros: [0xd09870, 0xa080c0], cristal: [0xc0b0ff, 0xffffff], 'disco-protoplanetario': [0xd08850, 0x8a60c0] }[c.tipo];
    const mat = new THREE.ShaderMaterial({
      vertexShader: BELT_VERT, fragmentShader: BELT_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPx: { value: 600 }, uColorA: { value: new THREE.Color(cols[0]) }, uColorB: { value: new THREE.Color(cols[1]) }, uOpacity: { value: c.tipo === 'hielo' ? 0.55 : 0.85 }, uCrystal: { value: c.tipo === 'cristal' ? 1 : 0 }, uReal: { value: 0 } },
    });
    const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
    track(geo); track(mat); pxMaterials.push(mat); realTimeUniforms.push(mat.uniforms.uReal);
    g.add(pts);
    trackObj(g);
    layers.cinturones.add(g);
    yield;
    const rocas = isDisk ? null : track(crearRocas({ datos: { aR, aPh, aW, aY, aS, aT }, tipo: c.tipo, semilla: spec.seed + c.id, max: detail === 'baja' ? 120 : detail === 'media' ? 300 : 420, detalle: detail === 'baja' ? 2 : 3, alcance: 24 }));
    if (rocas) g.add(rocas.group);
    belts.push({ c, g, node, rocas, uT: mat.uniforms.uTime, fases: { attr: geo.attributes.aPhase, aPh, aW, base: 0 } });
    bodies.push({ id: c.id, tipo: 'cinturon', nombre: c.tipoNombre, subtitulo: `${num(c.interiorUA)}–${num(c.exteriorUA)} UA`, radio: 0, radioVista: rocas ? rocas.radioMayor : 0, position: v3(), datos: c,
      encuadre: rocas ? rocas.radioMayor * 4.2 + 2.2 : undefined, rasante: !!rocas,
      ancla: (out) => (rocas ? rocas.posMayor(state.t, out).add(node._pos) : out.copy(node._pos).add(v3((lo + hi) / 2, 0, 0))) });
  }

  /* ---------------- Troyanos y puntos de Lagrange de planetas ---------------- */
  const trojans = [];
  for (const lg of spec.gravedad.lagrange) {
    const e = planets.find((x) => x.p.id === lg.planeta);
    if (!e) continue;
    yield;
    const d = e.p.orbita.aEscena;
    const hillVis = Math.max(e.p.alcanceEscena * 1.2, d * Math.cbrt(lg.mu / 3));
    // Marcadores L1..L5 en el marco que gira con el planeta (radio d, ángulo 0 = planeta)
    const L = { L1: [d - hillVis, 0], L2: [d + hillVis, 0], L3: [-d * (1 + 5 * lg.mu / 12), 0], L4: [d * 0.5, d * 0.866], L5: [d * 0.5, -d * 0.866] };
    const frame = new THREE.Group(); frame.name = `lagrange:${e.p.id}`;
    const lp = [], lc = [], ls = [];
    for (const k of Object.keys(L)) { lp.push(L[k][0], 0, L[k][1]); lc.push(1, 0.85, 0.45); ls.push(0.55); }
    const lpts = glowPoints(lp, lc, ls, { shape: 1, opacity: 0.9 });
    trackObj(lpts); pxMaterials.push(lpts.material); realTimeUniforms.push(lpts.material.uniforms.uTime);
    frame.add(lpts);
    const zf = new THREE.Group(); zf.add(frame); layers.zonas.add(zf);
    const marks = Object.keys(L).map((k) => { const b = { id: `${e.p.id}-${k}`, tipo: 'lagrange', etiqueta: `${k} · ${e.p.letra}`, nombre: `${k} de ${e.p.nombre}`, subtitulo: k === 'L4' || k === 'L5' ? 'Punto de Lagrange estable (troyanos)' : 'Punto de Lagrange inestable', radio: 0.4, position: v3(), local: new THREE.Vector3(L[k][0], 0, L[k][1]), capa: 'zonas' }; bodies.push(b); return b; });
    // Nubes troyanas en L4 y L5 (siempre visibles: son rocas de verdad)
    let swarm = null;
    if (lg.troyanos) {
      const trng = makeRng(e.p.planetSeed, 'troyanos');
      const N = 900; const pos = [], col = [], size = [];
      for (let i = 0; i < N; i++) {
        const side = i % 2 ? 1 : -1;
        const ang = side * (Math.PI / 3) + (trng() + trng() - 1) * 0.32;
        const r = d * (1 + (trng() + trng() - 1) * 0.045);
        pos.push(Math.cos(ang) * r, (trng() - 0.5) * d * 0.03, Math.sin(ang) * r);
        const b = 0.35 + trng() * 0.35; col.push(0.75 * b, 0.65 * b, 0.6 * b); size.push(0.12 + Math.pow(trng(), 4) * 0.25);
      }
      swarm = glowPoints(pos, col, size, { opacity: 0.8, max: 4.5, fino: true });
      trackObj(swarm); pxMaterials.push(swarm.material);
      const sg = new THREE.Group(); sg.add(swarm); layers.cinturones.add(sg);
      swarm.userData.holder = sg;
      // De cerca, rocas de verdad (quietas en el marco que gira con el planeta)
      const dt = { aR: new Float32Array(N), aPh: new Float32Array(N), aW: new Float32Array(N), aY: new Float32Array(N), aS: new Float32Array(N), aT: new Float32Array(N) };
      for (let i = 0; i < N; i++) { dt.aR[i] = Math.hypot(pos[i * 3], pos[i * 3 + 2]); dt.aPh[i] = Math.atan2(pos[i * 3 + 2], pos[i * 3]); dt.aY[i] = pos[i * 3 + 1]; dt.aS[i] = size[i]; dt.aT[i] = (i * 0.618034) % 1; }
      const rocas = track(crearRocas({ datos: dt, tipo: 'asteroides', semilla: e.p.planetSeed + '-tr', max: detail === 'baja' ? 60 : 150, detalle: detail === 'baja' ? 2 : 3, alcance: 22 }));
      sg.add(rocas.group); swarm.userData.rocas = rocas;
    }
    trojans.push({ e, frame: zf, marks, swarm });
  }
  const _ang = v3();
  function updateTrojans(dt, camera) {
    for (const tj of trojans) {
      const host = tj.e.host._pos;
      _ang.copy(tj.e.h.group.position).sub(host);
      const ang = Math.atan2(-_ang.z, _ang.x);
      tj.frame.position.copy(host); tj.frame.rotation.y = ang;
      tj.frame.updateMatrixWorld(true);
      for (const m of tj.marks) m.position.copy(m.local).applyAxisAngle(UP, ang).add(host);
      if (tj.swarm) {
        const hg = tj.swarm.userData.holder; hg.position.copy(host); hg.rotation.y = ang;
        if (camera && visible.cinturones) {
          const aLocal = (v) => v.sub(host).applyAxisAngle(UP, -ang);
          tj.swarm.userData.rocas.update(0, state.real, dt, aLocal(_tmp.copy(_camL)), aLocal(lightCenter(tj.e.host, _luzL)), (tj.luz ??= lightColor(tj.e.host)));
        }
      }
    }
  }

  /* ---------------- Cometas ---------------- */
  const comets = [];
  for (const c of spec.cometas) {
    yield;
    const node = nodeById.get(c.alrededorDe);
    const crng = makeRng(spec.seed, c.id);
    const com = track(crearCometa({ semilla: crng() * 60, rng: crng }));
    yield;
    const orbitLine = lineaOrbita(c.orbita, 0x7ab8ff, 0.20, atenua, 1, 360);
    trackObj(orbitLine); layers.orbitas.add(orbitLine); orbitas.push(orbitLine);
    group.add(com.group);
    const b = { id: c.id, tipo: 'cometa', nombre: c.nombre, subtitulo: `Cometa · e = ${num(c.orbita.e)}`, radio: 0.5, position: v3(), datos: c, object3D: com.cabeza, encuadre: 15 };
    bodies.push(b);
    yield;
    // Corriente de meteoroides: polvo que el cometa ha ido soltando a lo largo de su órbita
    const NS = detail === 'baja' ? 350 : 800;
    const sp = [], sc = [], ss = [], params = [];
    for (let i = 0; i < NS; i++) {
      const side = crng() < 0.62 ? -1 : 1; // más polvo detrás que delante
      const dM = side * Math.pow(crng(), 2.2) * Math.PI * 0.95;
      params.push({ dM, da: 1 + (crng() - 0.5) * 0.035, dy: (crng() - 0.5) * 0.6 });
      sp.push(0, 0, 0);
      const k = 0.25 + crng() * 0.35; sc.push(0.75 * k, 0.8 * k, 1.0 * k);
      ss.push(0.1 + Math.pow(crng(), 5) * 0.3);
    }
    const stream = glowPoints(sp, sc, ss, { opacity: 0.85, max: 3.2, fino: true });
    trackObj(stream); pxMaterials.push(stream.material);
    stream.userData.params = params;
    const sg = new THREE.Group(); sg.add(stream); layers.cinturones.add(sg);
    comets.push({ c, node, com, orbitLine, body: b, stream, streamGroup: sg });
  }

  /* ---------------- Anomalías ---------------- */
  const anomalies = [];
  for (const a of spec.anomalias) {
    if (a.tipo === 'agujero-de-gusano') {
      // Al otro lado se ve el cielo de verdad del sistema al que lleva (a.destino)
      const R = 3.2;
      yield;
      let destino = null; try { destino = yield* pasosDeSemilla(a.destino || spec.seed + '-gusano'); } catch (e) { /* sin destino: se ve oscuro */ }
      yield;
      const otro = destino ? track(yield* pasosDelFondo(destino, { stars: detail === 'baja' ? 1800 : 3600, resolucion: 512, estrellasEnCubo: true })) : null;
      const uOtro = { value: null };
      const ag = track(crearAgujeroDeGusano({ R, calidad: detail, tiempo: tiempoReal, cielo, delante, otroCielo: uOtro }));
      const pintar = ag.mesh.onBeforeRender;
      if (otro) ag.mesh.userData.sombreadores = otro.sombreadores;
      ag.mesh.onBeforeRender = (renderer, ...r) => { if (otro && !uOtro.value && otro.hornear(renderer, 1)) uOtro.value = otro.textura; pintar(renderer, ...r); };
      const g = new THREE.Group(); g.add(ag.mesh, ag.ocultador);
      g.position.set(Math.cos(a.fase) * a.distanciaEscena, a.distanciaEscena * 0.06, Math.sin(a.fase) * a.distanciaEscena);
      group.add(g);
      const b = { id: a.id, tipo: 'anomalia', nombre: a.nombre, subtitulo: 'Anomalía', radio: R, position: g.position.clone(), datos: a, object3D: g, encuadre: R * 4.6, destino };
      bodies.push(b); anomalies.push({ a, g, b });
    } else if (a.tipo === 'baliza-antigua') {
      const core = new THREE.Mesh(track(new THREE.OctahedronGeometry(0.5)), track(new THREE.MeshStandardMaterial({ color: 0x8a80a0, metalness: 0.9, roughness: 0.2, emissive: 0x40ffd0, emissiveIntensity: 0.5 })));
      const pulse = glowPoints([0, 0, 0], [0.4, 2.0, 1.6], [3], { opacity: 1 });
      trackObj(pulse); pxMaterials.push(pulse.material);
      const g = new THREE.Group(); g.add(core, pulse);
      g.position.set(Math.cos(a.fase) * a.distanciaEscena, -a.distanciaEscena * 0.04, Math.sin(a.fase) * a.distanciaEscena);
      group.add(g);
      const b = { id: a.id, tipo: 'anomalia', nombre: a.nombre, subtitulo: 'Señal desconocida', radio: 0.6, position: g.position.clone(), datos: a, object3D: g };
      bodies.push(b); anomalies.push({ a, g, b, core, pulse });
    }
  }

  /* ---------------- Encuadres: desde dónde luce más cada cuerpo ---------------- */
  // b.vista(out, actual) escribe la dirección (unitaria) desde el cuerpo hacia la cámara. `actual`: la dirección que
  // lleva ahora la cámara, para no dar la vuelta entera si el otro lado vale igual. En los planetas se puede pedir además
  // `abre` (ángulo entre la luz y la cámara; cerca de π queda a contraluz, con su estrella detrás) y `sube` (altura).
  const _lv = v3(), _ld = v3();
  function vistaConLuz(b, nodo, out, actual, abre, sube) {
    lightCenter(nodo, _lv).sub(b.position); if (_lv.lengthSq() < 1e-6) _lv.set(1, 0, 0); _lv.y = 0; _lv.normalize();
    _ld.crossVectors(UP, _lv).normalize(); if (actual && _ld.dot(actual) < 0) _ld.negate();
    return out.copy(_lv).multiplyScalar(Math.cos(abre)).addScaledVector(_ld, Math.sin(abre)).addScaledVector(UP, sube).normalize();
  }
  for (const b of bodies) {
    if (b.tipo === 'planeta') { const n = planets.find((e) => e.body === b).host; b.vista = (o, a, abre = 1.0, sube = 0.24) => vistaConLuz(b, n, o, a, abre, sube); }
    else if (b.tipo === 'cometa') { const n = comets.find((c) => c.body === b).node; b.vista = (o, a) => vistaConLuz(b, n, o, a, 1.38, 0.34); }
    else if (b.tipo === 'cinturon' && b.rasante) { const n = belts.find((x) => x.c === b.datos).node; b.vista = (o, a) => vistaConLuz(b, n, o, a, 1.05, 0.10); }
    else if (b.tipo === 'estrella') {
      const eje = stars.find((x) => x.star === b.datos)?.handle.eje, alto = b.datos.clase === 'agujero-negro' ? 0.15 : b.datos.clase === 'protoestrella' ? 0.42 : null;
      if (eje && alto !== null) b.vista = (o, a) => { o.copy(a || UP).addScaledVector(eje, -o.dot(eje)); if (o.lengthSq() < 1e-4) o.set(1, 0, 0).addScaledVector(eje, -eje.x); return o.normalize().addScaledVector(eje, alto).normalize(); };
    }
  }
  // La imagen de portada del sistema: lo más llamativo que tiene
  function portada() {
    const est = (f) => stars.find((x) => f(x.star, x.handle)), pl = (f) => planets.filter((e) => f(e.p)).sort((a, b) => b.p.radio - a.p.radio)[0];
    const an = anomalies.find((x) => x.a.tipo === 'agujero-de-gusano'); if (an) return { id: an.b.id };
    const bh = est((s) => s.clase === 'agujero-negro' && s.flags.discoAcrecion) || est((s) => s.clase === 'agujero-negro'); if (bh) return { id: bh.star.id };
    const proto = est((s) => s.clase === 'protoestrella'); if (proto) return { id: proto.star.id, dist: proto.star.radio * 14 + 14 };
    const dy = pl((p) => p.civilizacion && !p.civilizacion.extinta && p.civilizacion.nivel >= 4); if (dy) return dysons[0] ? { id: dysons[0].star.id, dist: dysons[0].R * 3.1 } : { id: dy.p.id };
    const neb = est((s, h) => h.nebulaRadius > 0); if (neb) return { id: neb.star.id, dist: neb.handle.nebulaRadius * 2.15 };
    const comp = est((s) => ['pulsar', 'magnetar', 'estrella-quark', 'neutrones'].includes(s.clase)); if (comp) return { id: comp.star.id };
    const sup = est((s) => /^supergigante/.test(s.clase)); if (sup) return { id: sup.star.id };
    const roto = pl((p) => p.anomalia === 'desintegrandose'); if (roto) return { id: roto.p.id };
    const gig = est((s) => /gigante|wolf|violeta/.test(s.clase)); if (gig) return { id: gig.star.id };
    const e = pl((p) => p.anomalia) || pl((p) => p.multiple) || pl((p) => p.tipo === 'ciudad' || p.meta?.familia === 'mineral') || pl((p) => p.civilizacion && !p.civilizacion.extinta && p.civilizacion.nivel >= 2) || pl(() => true);
    // Un mundo ciudad se ve mejor de noche, con su sol asomando por detrás
    return { id: e ? e.p.id : stars[0].star.id, contraluz: e?.p.tipo === 'ciudad' && !e.p.multiple && (e.p.orbita.periodoVisualDias ?? e.p.orbita.periodoDias) > 24 ? 0.6 : 0 };
  }

  /* ---------------- Visibilidad de capas ---------------- */
  const visible = { orbitas: true, zonas: false, civilizacion: true, cinturones: true };
  function applyVisibility() {
    layers.orbitas.visible = visible.orbitas;
    layers.zonas.visible = visible.zonas;
    layers.civilizacion.visible = visible.civilizacion;
    layers.cinturones.visible = visible.cinturones;
    for (const e of planets) {
      if (e.zoneGroup) e.zoneGroup.visible = visible.zonas;
      if (e.civGroup) e.civGroup.visible = visible.civilizacion;
      if (e.ringHolder) e.ringHolder.visible = visible.civilizacion;
      if (e.cityMesh) e.cityMesh.visible = visible.civilizacion;
    }
  }
  function setVisible(patch) { Object.assign(visible, patch); applyVisibility(); }
  applyVisibility();

  /* ---------------- Bucle ---------------- */
  const _lc = v3(), _tmp = v3(), _wp = v3(), _fuera = v3(), _vel = v3(), _camL = v3(), _luzL = v3();
  const _inv = new THREE.Matrix4();
  let pxScale = 600;
  const lenses = [];

  function update(dt = 1 / 60, camera = null) {
    dt = Math.min(dt, 0.1);
    state.real += dt;
    if (typeof opts.reloj === 'function') state.t = opts.reloj();
    else if (!state.paused) state.t += dt * state.timeScale;
    const t = state.t;
    if (camera && camera.isPerspectiveCamera && opts.viewportHeight) pxScale = opts.viewportHeight / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    placeNodes(t);
    for (const u of updaters) u();
    updatePairFrames();

    // Estrellas
    for (const s of stars) s.handle.update(dt, state.real, camera);

    // Planetas
    const spinDt = state.paused ? 0 : dt * THREE.MathUtils.clamp(state.timeScale / 2, 0.25, 6);
    for (const e of planets) {
      orbitPos(e.p.id, e.p.orbita, t, _k);
      e.h.group.position.set(_k.x, _k.y, _k.z).add(e.host._pos);
      e.orbitLine.position.copy(e.host._pos);
      e.h.update(spinDt);
      lightCenter(e.host, e.lightPos);
      e.h.lightDirection.copy(e.lightPos).sub(e.h.group.position).normalize();
      e.body.position.copy(e.h.group.position);
      if (e.minor) {
        const im = e.minor, data = im.userData.data, m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
        for (let i = 0; i < data.length; i++) {
          const d = data[i];
          d.cur = (d.cur ?? d.ph) + (state.paused ? 0 : dt * d.w * THREE.MathUtils.clamp(state.timeScale / 2, 0.3, 8));
          _tmp.set(Math.cos(d.cur) * d.d, Math.sin(d.cur) * d.d * d.inc, Math.sin(d.cur) * d.d);
          m4.compose(_tmp, q, _wp.setScalar(d.s));
          im.setMatrixAt(i, m4);
        }
        im.instanceMatrix.needsUpdate = true;
      }
      for (const sp of e.spinners) sp.obj.rotation.y += sp.w * spinDt;
      e.civExterna?.update?.(dt);
      for (const tl of e.tails) {
        _fuera.copy(e.h.group.position).sub(e.lightPos).normalize();
        keplerPosition(e.p.orbita, t + e.p.orbita.periodoDias * 0.01, _k);
        _vel.set(_k.x, _k.y, _k.z).add(e.host._pos).sub(e.h.group.position).normalize();
        tl.cola.poner({ cabeza: e.h.group.position, fuera: _fuera, vel: _vel, largo: tl.len * (e.p.radio + 0.5), opacidad: 0.8, real: state.real });
      }
    }

    // Cometas
    for (const c of comets) {
      orbitPos(c.c.id, c.c.orbita, t, _k);
      const pos = _tmp.set(_k.x, _k.y, _k.z).add(c.node._pos);
      c.orbitLine.position.copy(c.node._pos);
      c.body.position.copy(pos);
      lightCenter(c.node, _lc);
      const dist = pos.distanceTo(_lc);
      _fuera.copy(pos).sub(_lc).normalize();
      keplerPosition(c.c.orbita, t + c.c.orbita.periodoDias * 0.002, _k);
      _vel.set(_k.x, _k.y, _k.z).add(c.node._pos).sub(pos).normalize();
      const Lroot = Math.max(root.L, 0.05);
      c.com.poner({ cabeza: pos, fuera: _fuera, vel: _vel, dt, real: state.real,
        largo: THREE.MathUtils.clamp(900 * Math.sqrt(Lroot) / (dist + 20), 3, 70), actividad: THREE.MathUtils.clamp(80 / (dist + 10), 0.42, 1.25) });
      // Meteoroides: misma órbita, desfasados en anomalía media
      c.streamGroup.position.copy(c.node._pos);
      const P = c.stream.geometry.attributes.position.array, prm = c.stream.userData.params, o = c.c.orbita;
      const M0 = o.fase + (2 * Math.PI * t) / o.periodoDias, e = o.eEscena != null ? o.eEscena : o.e;
      // La elipse es la misma para todos: con sus dos semiejes ya puestos en su sitio, a cada grano solo le falta saber por dónde va
      const ej = c.semiejes ??= (() => { const eje = (fase) => keplerPosition({ aEscena: 1, e: 0, fase, periodoDias: 1, argPeri: o.argPeri, inclinacion: o.inclinacion, nodo: o.nodo }, 0, {}); return { a: eje(0), b: eje(Math.PI / 2) }; })(), be = Math.sqrt(1 - e * e);
      for (let i = 0; i < prm.length; i++) {
        const q = prm[i], M = M0 + q.dM;
        let E = M + (q.dE ?? e * Math.sin(M)), sE = 0, cE = 0;          // se empieza donde estaba: con dos vueltas sobra
        for (let k = 0; k < 6; k++) { sE = Math.sin(E); cE = Math.cos(E); const paso = (E - e * sE - M) / (1 - e * cE); E -= paso; if (Math.abs(paso) < 1e-5) break; }
        q.dE = E - M;
        const x = o.aEscena * q.da * (cE - e), y = o.aEscena * q.da * be * sE;
        P[i * 3] = x * ej.a.x + y * ej.b.x; P[i * 3 + 1] = x * ej.a.y + y * ej.b.y + q.dy; P[i * 3 + 2] = x * ej.a.z + y * ej.b.z;
      }
      c.stream.geometry.attributes.position.needsUpdate = true;
    }

    updateDysons(dt);
    if (camera) { camera.getWorldPosition(_wp); _camL.copy(_wp).applyMatrix4(_inv.copy(group.matrixWorld).invert()); }
    updateTrojans(dt, camera);
    updateTraffic();
    if (visible.orbitas) for (const o of orbitas) o.userData.avanza(t);
    for (const b of belts) {
      b.g.position.copy(b.node._pos);
      const f = b.fases;                      // cada mucho tiempo simulado se rehacen las fases en doble precisión
      if (Math.abs(t - f.base) > 20000) { const A = f.attr.array; for (let i = 0; i < A.length; i++) A[i] = (f.aPh[i] + t * f.aW[i]) % (Math.PI * 2); f.attr.needsUpdate = true; f.base = t; }
      b.uT.value = t - f.base;
      if (b.rocas && camera && visible.cinturones) { lightCenter(b.node, _luzL).sub(b.node._pos); b.rocas.update(t, state.real, dt, _tmp.copy(_camL).sub(b.node._pos), _luzL, (b.luz ??= lightColor(b.node))); }
    }
    for (const b of bodies) if (b.ancla) b.ancla(b.position);
    for (const an of anomalies) {
      if (an.core) an.g.rotation.y += dt * 0.1;
      if (an.pulse) { const ph = (state.real % 7.3) / 7.3; an.pulse.material.uniforms.uOpacity.value = Math.max(0, 1 - ph * 3) * 1.5 + 0.08; }
    }
    tiempoReal.value = state.real;
    for (const u of realTimeUniforms) u.value = state.real;
    for (const u of simTimeUniforms) u.value = t;
    for (const m of pxMaterials) m.uniforms.uPx.value = pxScale;

    // Lentes gravitatorias (posiciones en mundo)
    lenses.length = 0;
    group.updateMatrixWorld();
    for (const d of delante) { d.nodo.getWorldPosition(d.position); d.radio = d.nodo.getWorldScale(_tmp).x * d.abulta; }
    for (const s of stars) if (s.handle.lens) lenses.push({ position: s.handle.group.getWorldPosition(v3()), radius: s.handle.lens.radius, strength: s.handle.lens.strength, id: s.star.id });
    for (const an of anomalies) if (an.b.lens) lenses.push({ position: an.g.getWorldPosition(v3()), radius: an.b.lens.radius, strength: an.b.lens.strength, id: an.a.id });
  }

  function setTimeScale(daysPerSecond) { state.timeScale = daysPerSecond; }
  function setTime(tDias) { state.t = tDias; }
  function setPaused(p) { state.paused = !!p; }
  function setViewportHeight(h) { opts.viewportHeight = h; }
  function getBody(id) { return bodies.find((b) => b.id === id) || null; }

  function dispose() {
    group.removeFromParent();
    for (const s of stars) s.handle.dispose();
    for (const e of planets) { try { e.civExterna?.dispose?.(); } catch (err) { /* nada */ } e.h.dispose(); }
    for (const d of disposables) d.dispose?.();
    disposables.length = 0;
  }

  if (!opts.viewportHeight) opts.viewportHeight = 800;
  yield;
  update(0);

  return {
    group, spec, bodies, lenses, layers, state, cielo, portada,
    /** 0..1: baja el brillo de las órbitas (al acercarse a un cuerpo estorban) */
    setAtenuacion(k) { atenua.value = k; },
    setCielo(textura) { cielo.value = textura; },
    update, setTime, setTimeScale, setPaused, setVisible, visible, setViewportHeight, getBody, dispose,
    get time() { return state.t; }, set time(v) { state.t = v; },
    get timeScale() { return state.timeScale; },
    extension: spec.extensionEscena,
  };
}

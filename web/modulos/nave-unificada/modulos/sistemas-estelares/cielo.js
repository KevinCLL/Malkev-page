// cielo.js · El cielo de cada sistema: distinto en cada semilla y con aire de foto real.
// La Vía Láctea de turno (con sus carriles de polvo), nebulosas, galaxias lejanas y estrellas con
// brillos de verdad (pocas brillantes, muchas tenues). Todo se calcula en GPU una sola vez, a un
// cubo de textura, y después sale gratis en cada fotograma.
//
//   createBackdrop(spec | {seed, entorno, nebulosa}, { radius, stars, resolucion })
//     -> { group, textura, entorno, update(camera, pxScale), hornear(renderer), dispose() }
//
// `textura` es un samplerCube en HDR lineal: rgb = luz, a = transparencia del polvo.
// La usan los agujeros negros y de gusano para doblar también la luz que queda fuera de pantalla.

import * as THREE from 'three';
import { makeRng, elegirEntorno } from './generador.js';
import { SEGURO_GLSL } from './seguro.js';

export const RUIDO_GLSL = /* glsl */`
vec3 mod289(vec3 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
vec4 mod289(vec4 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
vec4 permute(vec4 x){ return mod289(((x*34.0)+1.0)*x); }
vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }
float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0); const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
  vec3 i = floor(v + dot(v, C.yyy)); vec3 x0 = v - i + dot(i, C.xxx);
  vec3 g = step(x0.yzx, x0.xyz); vec3 l = 1.0 - g; vec3 i1 = min(g.xyz, l.zxy); vec3 i2 = max(g.xyz, l.zxy);
  vec3 x1 = x0 - i1 + C.xxx; vec3 x2 = x0 - i2 + C.yyy; vec3 x3 = x0 - D.yyy;
  i = mod289(i);
  vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
  float n_ = 0.142857142857; vec3 ns = n_ * D.wyz - D.xzx;
  vec4 j = p - 49.0 * floor(p * ns.z * ns.z); vec4 x_ = floor(j * ns.z); vec4 y_ = floor(j - 7.0 * x_);
  vec4 x = x_ * ns.x + ns.yyyy; vec4 y = y_ * ns.x + ns.yyyy; vec4 h = 1.0 - abs(x) - abs(y);
  vec4 b0 = vec4(x.xy, y.xy); vec4 b1 = vec4(x.zw, y.zw);
  vec4 s0 = floor(b0)*2.0 + 1.0; vec4 s1 = floor(b1)*2.0 + 1.0; vec4 sh = -step(h, vec4(0.0));
  vec4 a0 = b0.xzyw + s0.xzyw*sh.xxyy; vec4 a1 = b1.xzyw + s1.xzyw*sh.zzww;
  vec3 p0 = vec3(a0.xy, h.x); vec3 p1 = vec3(a0.zw, h.y); vec3 p2 = vec3(a1.xy, h.z); vec3 p3 = vec3(a1.zw, h.w);
  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0); m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
// En Windows el navegador pasa los sombreadores a Direct3D, y su compilador copia cada función en cada sitio donde se llama y despliega
// los bucles que sabe cuánto duran: con el ruido llamado desde veinte sitios, el horno del cielo tardaba casi seis segundos. Por eso
// los bucles empiezan en uCero (un uniform que siempre vale 0: sin tocarlo ya es 0) y los ruidos se piden en tandas, desde un solo sitio.
uniform int uCero;
// fbm o, con crestas, multifractal de filamentos (de 0 a 1)
float ruido(vec3 p, int n, bool crestas){
  float a = crestas ? 0.55 : 0.5, s = 0.0, w = 1.0;
  for (int i = uCero; i < n; i++) {
    float v = snoise(p);
    if (crestas) { v = 1.0 - abs(v); v *= v * w; w = clamp(v * 1.8, 0.0, 1.0); }
    s += a * v; a *= crestas ? 0.52 : 0.5; p = crestas ? p * 2.07 + vec3(3.3, 1.1, 7.7) : p * 2.03 + vec3(1.7, 9.2, 3.1);
  }
  return s;
}
// Seis ruidos: los tres primeros, en p0 corrido des.x, des.y y des.z, dan w, que tuerce las coordenadas de los otros tres
// (columnas de P más w por las de F). El último sale con crestas. N: octavas de cada uno; con 0 no se calcula
vec3 seis(vec3 p0, vec3 des, int n0, mat3 P, mat3 F, ivec3 N, out vec3 w){
  vec3 r = vec3(0.0); w = r;
  for (int k = uCero; k < 6; k++) {
    int j = k < 3 ? k : k - 3; vec3 e = j == 0 ? vec3(1.0, 0.0, 0.0) : j == 1 ? vec3(0.0, 1.0, 0.0) : vec3(0.0, 0.0, 1.0);
    float v = ruido(k < 3 ? p0 + dot(des, e) : P * e + w * (F * e), k < 3 ? n0 : j == 0 ? N.x : j == 1 ? N.y : N.z, k == 5);
    if (k < 3) w += e * v; else r += e * v;
  }
  return r;
}
vec3 hash33(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
`;

const MAXN = 7;

const FRAG_HORNO = /* glsl */`
precision highp float; precision highp int;
varying vec2 vP;
uniform vec3 uF, uS, uT, uSem;
uniform mat3 uGal;
uniform float uBanda, uAncho, uBulbo, uPolvo, uGrano, uFondoBase;
uniform vec3 uColDisco, uColBulbo;
uniform int uNN;
uniform vec4 uNeb[${MAXN}], uNebA[${MAXN}], uNebB[${MAXN}], uNebC[${MAXN}];
uniform vec4 uGalaxia; uniform vec3 uGalN;
uniform vec4 uCumulo;
uniform vec4 uLej[6]; uniform vec4 uLejB[6];
${RUIDO_GLSL}${SEGURO_GLSL}

float grano(vec3 d, float f, float pot){
  vec3 p = d * f, i = floor(p), o = hash33(i);
  float r = length(fract(p) - 0.25 - 0.5 * o);
  return pow(fract(o.x * 7.13 + o.y * 3.7), pot) * smoothstep(0.42, 0.05, r);
}

// Nebulosa en coordenadas locales. C = (polvo, tipo: 0 emisión · 1 reflexión · 3 nube oscura, estirado, giro)
vec3 nebula(vec3 d, vec4 N, vec4 A, vec4 B, vec4 C, inout float tau){
  float cd = dot(d, N.xyz), tam = N.w;
  float th = acos(clamp(cd, -1.0, 1.0));
  if (th > tam * 1.9) return vec3(0.0);
  vec3 u = normalize(cross(N.xyz, abs(N.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), v = cross(N.xyz, u);
  vec2 p = vec2(dot(d, u), dot(d, v)); p *= th / max(length(p), 1e-5) / tam;
  float ca = cos(C.w), sa = sin(C.w); p = mat2(ca, -sa, sa, ca) * p; p.y *= C.z;
  float r = length(p);
  float corte = smoothstep(1.85, 1.2, th / tam);
  bool emite = C.y < 0.5, refleja = !emite && C.y < 1.5;
  // Los ruidos son los mismos para los tres tipos, cada uno con sus coordenadas. n: el gas · m: los hilos, o el polvo de delante · f: los filamentos
  vec3 q = vec3(p * (refleja ? 1.15 : 0.95), B.w), w;
  vec3 R = seis(q * (refleja ? 1.1 : emite ? 0.85 : 0.8), vec3(0.0, 7.7, 15.1), refleja ? 4 : 5,
    mat3(q * (refleja ? 1.8 : emite ? 1.25 : 1.15), refleja ? vec3(p.x * 0.9, p.y * 5.0, B.w) * 1.3 : q * 1.15 + 31.0, q * 2.6),
    mat3(vec3(refleja ? 1.0 : emite ? 0.75 : 0.9), refleja ? vec3(0.65, 1.82, 0.0) : vec3(1.05), vec3(0.8)),
    refleja ? ivec3(5, 6, 0) : emite ? ivec3(8, 8, 7) : ivec3(8, 0, 0), w);
  float n = R.x, m = R.y, f = R.z;
  vec3 c = vec3(0.0);
  if (emite) {
    // --- Emisión (tipo Orión o Carina): gas ionizado por un cúmulo central, con polvo por delante
    float env = smoothstep(1.35, 0.0, r + n * 0.95 + 0.35 * w.x);
    float nuc = exp(-cuad(max(r * 1.55 + 0.75 * n + 0.2 * w.y, 0.0)));
    float gas = env * env * (0.30 + 0.85 * smoothstep(-0.45, 0.55, n + 0.25 * w.z)) * (0.62 + 0.75 * f);
    c = A.rgb * gas * 0.80;
    c += mix(B.rgb, A.rgb, 0.25) * nuc * (0.30 + 0.85 * f) * 0.95;
    c += vec3(1.0, 0.90, 0.80) * pow(nuc, 3.0) * (0.25 + f) * 0.55;
    float dens = smoothstep(0.02, 0.62, m + 0.10 * (f - 0.45) + 0.12 * (r - 0.6)) * smoothstep(1.75, 0.5, r);
    float canto = smoothstep(-0.02, 0.10, m) * smoothstep(0.24, 0.10, m) * nuc;
    c += (A.rgb * 0.5 + vec3(0.42, 0.26, 0.14)) * canto * 0.22;
    float t = dens * C.x * 2.7 * corte;
    c *= exp(-t * vec3(0.75, 1.05, 1.35)); tau += t + 0.5 * env * corte;
  } else if (refleja) {
    // --- Reflexión (tipo Pléyades): polvo peinado que devuelve la luz azul de su estrella
    float hilos = 0.5 + 0.5 * m, gas = 0.5 + 0.6 * n;
    float luz = 1.0 / (0.03 + r * r * 5.0) * smoothstep(1.25, 0.2, r + 0.3 * w.z);
    c = A.rgb * luz * (0.25 + 0.9 * hilos * hilos) * gas * 0.09;
  } else {
    // --- Nube oscura: se ve porque tapa lo de detrás; el canto apenas brilla con luz ajena
    float dens = smoothstep(0.55, -0.35, r - 0.45 + n * 1.15);
    float t = dens * dens * C.x * 6.0 * corte;
    tau += t;
    c = A.rgb * smoothstep(0.02, 0.35, dens) * smoothstep(0.95, 0.35, dens) * (0.5 + 0.8 * n + 0.4 * w.x);
  }
  return max(c, 0.0) * A.a * corte;
}

#ifdef GALAXIA
// Una espiral entera vista desde fuera (para los sistemas del halo). Va aparte porque casi ningún cielo la lleva
vec3 galaxia(vec3 d, vec3 C, float tam, vec3 n){
  float cd = dot(d, C); if (cd < 0.1) return vec3(0.0);
  float k = 1.0 / tam;                                  // la galaxia mide 1 de radio y está a k
  float b = length(cross(d, C)) * k;
  vec3 e1 = normalize(cross(n, vec3(0.37, 0.61, 0.7))), e2 = cross(n, e1);
  vec3 bulbo = vec3(1.0, 0.80, 0.56) * (0.55 / (1.0 + pow(b / 0.055, 2.2)) + 0.05 * exp(-b * 5.0));
  vec3 acc = vec3(0.0); float T = 1.0;
  float dn = dot(d, n), cn = dot(C, n) * k;
  float sg = dn > 0.0 ? 1.0 : -1.0;
  for (int i = uCero; i < 9; i++) {
    float z = (float(i) - 4.0) / 4.0;
    float t = (cn + sg * z * 0.035) / (abs(dn) < 0.02 ? 0.02 * sg : dn);
    if (i == 4) { acc += T * bulbo * 0.6; }             // el bulbo queda a media altura
    if (t <= 0.0 || t > k * 3.0) continue;
    vec3 p = d * t - C * k;
    float x = dot(p, e1), y = dot(p, e2), r = length(vec2(x, y));
    if (r > 1.6) continue;
    float a = atan(y, x);
    vec3 q = vec3(x, y, 0.0) * 3.0 + uSem;
    vec4 R = vec4(0.0);                                 // lo que tuerce los brazos, sus grumos, el hidrógeno y el polvo
    for (int k = uCero; k < 4; k++) { vec4 e = vec4(equal(ivec4(k), ivec4(0, 1, 2, 3))); R += e * ruido(q * dot(e, vec4(1.0, 3.1, 7.0, 4.3)) + dot(e, vec4(0.0, 0.0, 9.0, 3.0)), k == 0 ? 4 : k == 2 ? 3 : 5, false); }
    float wa = R.x;
    float fase = 2.0 * (a - 3.4 * log(max(r, 0.03))) + wa * 1.6;
    float br = elev(0.5 + 0.5 * cos(fase), 1.7), br2 = elev(0.5 + 0.5 * cos(fase * 2.0 + 1.1), 3.0) * 0.35;
    float peso = exp(-z * z * 2.2);
    float dis = exp(-r * 3.6) * smoothstep(1.35, 0.7, r + 0.25 * wa);
    float grumo = 0.55 + 0.9 * max(R.y + 0.35, 0.0);
    vec3 vieja = vec3(1.0, 0.83, 0.62) * dis * 0.75, joven = vec3(0.62, 0.76, 1.0) * dis * (br + br2) * grumo * smoothstep(0.08, 0.3, r) * 2.2;
    float hii = cuad(max(R.z + 0.05, 0.0)) * br * dis * smoothstep(0.12, 0.3, r) * 6.0;
    acc += T * (vieja + joven + vec3(1.0, 0.36, 0.45) * hii) * peso * 0.22;
    // el polvo va por el canto interior de los brazos y en el plano medio
    float pol = elev(0.5 + 0.5 * cos(fase + 0.95), 3.0) * exp(-z * z * 14.0) * exp(-r * 2.1) * smoothstep(0.04, 0.16, r) * (0.4 + 1.2 * max(R.w + 0.4, 0.0));
    T *= exp(-pol * 2.4 / max(abs(dn), 0.22));
  }
  return acc + bulbo * 0.4 * T;
}
#endif

void main(){
  vec3 d = normalize(uF + vP.x * uS + vP.y * uT);
  vec3 g = uGal * d;
  float lat = asin(clamp(g.y, -1.0, 1.0)), lon = atan(g.z, g.x);
  float tau = 0.0;
  vec3 c = vec3(0.0);

  if (uBanda > 0.0) {
    vec3 w, R = seis(d * 2.3 + uSem, vec3(0.0, 17.3, 41.7), 4, mat3(d * 4.6 + uSem * 1.3, d * 3.7 + uSem * 0.7, d * 6.1 - uSem), mat3(vec3(0.8), vec3(1.15), vec3(1.6)), ivec3(7, 8, 6), w);
    float centro = 0.5 + 0.5 * cos(lon);
    float anch = uAncho * (0.7 + 0.6 * centro);
    float al = abs(lat + 0.035 * w.x);
    float disco = exp(-pow(al / anch, 1.25)) * (0.22 + 0.9 * centro * centro);
    float bul = uBulbo * exp(-1.7 * sqrt(cuad(lon / 0.5) + cuad(lat / 0.3)));
    float nubes = 0.75 + 1.1 * R.x;
    float L = disco * max(nubes, 0.08) + bul * (0.75 + 0.35 * nubes);
    // polvo: un carril central que serpentea y jirones que se descuelgan
    float lat2 = lat + 0.075 * w.y + 0.035 * w.z;
    float n1 = R.y, n2 = R.z;
    float carril = exp(-cuad(lat2 / (uAncho * 0.40)));
    tau += uPolvo * (carril * smoothstep(-0.30, 0.32, n1) * 2.6
         + exp(-al / (anch * 1.2)) * smoothstep(0.02, 0.55, n1 + 0.30 * (n2 - 0.45)) * 2.6);
    float gr = grano(d, 390.0, 9.0) * 1.5 + grano(d.zxy + 3.0, 610.0, 7.0) * 0.8;
    vec3 col = mix(uColDisco, uColBulbo, clamp(bul * 1.4 + 0.30 * centro, 0.0, 1.0));
    c += col * L * uBanda * (0.72 + gr * uGrano * 1.6);
  }
  if (uCumulo.w > 0.0) {   // resplandor de un cúmulo globular visto desde dentro
    float a = acos(clamp(dot(d, uCumulo.xyz), -1.0, 1.0));
    float gr = grano(d, 260.0, 3.5) + grano(d.zxy, 420.0, 3.0);
    c += vec3(1.0, 0.84, 0.62) * uCumulo.w * (exp(-a * 2.3) * 0.10 + exp(-a * 0.9) * 0.02) * (0.35 + 2.2 * gr);
  }
  c *= exp(-tau * vec3(0.72, 1.0, 1.38));
#ifdef GALAXIA
  c += galaxia(d, uGalaxia.xyz, uGalaxia.w, uGalN) * 0.34;
#endif
  for (int i = uCero; i < 6; i++) {      // galaxias lejanísimas: manchitas ovaladas
    if (uLej[i].w <= 0.0) break;
    float cd = dot(d, uLej[i].xyz); if (cd < 0.98) continue;
    vec3 u = normalize(cross(uLej[i].xyz, vec3(0.2, 0.9, 0.35))), v = cross(uLej[i].xyz, u);
    vec2 p = vec2(dot(d, u), dot(d, v)); float ca = cos(uLejB[i].x), sa = sin(uLejB[i].x);
    p = mat2(ca, -sa, sa, ca) * p; p.y /= uLejB[i].y;
    float r = length(p) / uLej[i].w;
    c += mix(vec3(1.0, 0.84, 0.66), vec3(0.7, 0.8, 1.0), uLejB[i].z) * (exp(-r * 2.6) * 0.10 + exp(-r * r * 40.0) * 0.16);
  }
  for (int i = uCero; i < uNN; i++) {
    float t0 = tau;
    vec3 e = nebula(d, uNeb[i], uNebA[i], uNebB[i], uNebC[i], tau);
    c = c * exp(-(tau - t0) * vec3(0.8, 1.0, 1.25)) + e;
  }
  c += uFondoBase * vec3(0.8, 0.85, 1.0);
  gl_FragColor = vec4(limpio(c), clamp(exp(-tau * 1.1), 0.0, 1.0));
}`;

const VERT_HORNO = /* glsl */`varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const VERT_CIELO = /* glsl */`varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }`;
const FRAG_CIELO = /* glsl */`
uniform samplerCube uCielo; uniform float uVer; varying vec3 vD;
float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){
  vec3 c = textureCube(uCielo, normalize(vD)).rgb * uVer;
  c += (h12(gl_FragCoord.xy) - 0.5) * 0.0013;      // tramado: sin escalones en los degradados oscuros
  gl_FragColor = vec4(max(c, 0.0), 1.0);
}`;

const VERT_ESTRELLAS = /* glsl */`
attribute vec3 aCol; attribute float aF; attribute float aLejos;
uniform samplerCube uCielo; uniform float uPx, uVer;
varying vec3 vC; varying float vR; varying float vF;
void main(){
  float T = mix(1.0, textureLod(uCielo, normalize(position), 0.0).a, aLejos * uVer);
  float F = aF * T;
  float e = clamp(uPx / 1000.0, 0.75, 2.6);
  vF = F; vC = mix(aCol, aCol * vec3(1.0, 0.8, 0.6), (1.0 - T) * 0.6);
  vR = 1.9 + 4.6 * pow(F, 0.40);                    // radio útil, en píxeles de referencia
  vR = min(vR, 26.0);
  gl_PointSize = 2.0 * vR * e;
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww;
}`;
const FRAG_ESTRELLAS = /* glsl */`
varying vec3 vC; varying float vR; varying float vF;
void main(){
  vec2 q = (gl_PointCoord * 2.0 - 1.0) * vR; float r2 = dot(q, q);
  if (r2 > vR * vR) discard;
  float s2 = 0.62 + 0.10 * min(vF, 8.0);
  float I = vF * (exp(-r2 / s2) + 0.030 / (1.0 + r2 * 0.9) * max(1.0 - r2 / (vR * vR), 0.0));
  I = min(I, 3.2);
  vec3 c = mix(vC, vec3(1.0), clamp((I - 0.9) * 0.45, 0.0, 0.8));
  gl_FragColor = vec4(c * I, I);
}`;

/* ------------------------------------------------------------------ */
/*  Recetas por entorno galáctico                                       */
/* ------------------------------------------------------------------ */

const lin = (r, g, b) => new THREE.Color(r, g, b);
// Paletas de gas: Hα rosado, OIII turquesa… poco saturadas, como en una foto larga
const GASES = [
  { a: [0.92, 0.27, 0.27], b: [0.36, 0.72, 0.78] },   // Orión
  { a: [0.88, 0.36, 0.42], b: [0.62, 0.70, 0.98] },   // rosa y azul
  { a: [0.86, 0.46, 0.24], b: [0.28, 0.66, 0.72] },   // cobre y turquesa (paleta Hubble)
  { a: [0.58, 0.34, 0.86], b: [0.50, 0.78, 0.96] },   // violeta
  { a: [0.30, 0.66, 0.58], b: [0.88, 0.80, 0.58] },   // verde agua
];

function kelvin(k) {
  const t = THREE.MathUtils.clamp(k, 1500, 40000) / 100; let r, g, b;
  if (t <= 66) { r = 1; g = (99.47 * Math.log(t) - 161.12) / 255; } else { r = 329.7 * Math.pow(t - 60, -0.1332) / 255; g = 288.12 * Math.pow(t - 60, -0.0755) / 255; }
  b = t >= 66 ? 1 : t <= 19 ? 0 : (138.52 * Math.log(t - 10) - 305.04) / 255;
  const f = (v) => Math.pow(THREE.MathUtils.clamp(v, 0, 1), 2.2 * 1.25);
  return [f(r), f(g), f(b)];
}

export function createBackdrop(specOrOpts = {}, opts = {}) { const pasos = pasosDelFondo(specOrOpts, opts); let r; do r = pasos.next(); while (!r.done); return r.value; }

/** Lo mismo, a ratos: un generador que suelta la mano a medio camino y al acabar devuelve lo que createBackdrop() */
export function* pasosDelFondo(specOrOpts = {}, opts = {}) {
  const seed = specOrOpts.seed ?? 'malkevnia';
  const rng = makeRng(seed, 'cielo');
  const entorno = opts.entorno ?? (typeof specOrOpts.entorno === 'string' ? specOrOpts.entorno : specOrOpts.entorno?.tipo) ?? elegirEntorno(seed, specOrOpts.estrellas || []).tipo;
  const R = opts.radius ?? 9000;
  const pedidas = opts.stars ?? 7000;
  const res = opts.resolucion ?? (pedidas < 4000 ? 512 : 1024);
  const group = new THREE.Group(); group.name = 'fondo-estelar';

  // La cámara del visor arranca mirando hacia -Z y un poco hacia abajo: lo más vistoso cae por ahí
  const haciaVista = (abrirAz, abrirEl, el0 = -0.36) => {
    const az = rng.range(-abrirAz, abrirAz), el = el0 + rng.range(-abrirEl, abrirEl);
    return new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
  };
  const alAzar = () => { const z = rng.range(-1, 1), a = rng.range(0, 6.2832), s = Math.sqrt(1 - z * z); return new THREE.Vector3(s * Math.cos(a), z, s * Math.sin(a)); };

  // Ejes galácticos: el centro cerca de la vista y la banda cruzando con inclinación propia
  const centro = haciaVista(entorno === 'nucleo' ? 0.35 : 0.9, 0.3);
  const inclin = rng.range(0.35, 1.25) * (rng() < 0.5 ? -1 : 1);
  const polo = new THREE.Vector3(0, 1, 0).addScaledVector(centro, -centro.y).normalize().applyAxisAngle(centro, inclin);
  const tercero = new THREE.Vector3().crossVectors(centro, polo);
  const uGal = new THREE.Matrix3().set(centro.x, centro.y, centro.z, polo.x, polo.y, polo.z, tercero.x, tercero.y, tercero.z);
  const enBanda = (sep = 0.12, cerca = 1.1) => { // dirección sobre el plano de la galaxia, cerca de la vista
    const lo = rng.range(-cerca, cerca), la = rng.range(-sep, sep);
    return new THREE.Vector3().addScaledVector(centro, Math.cos(lo) * Math.cos(la)).addScaledVector(tercero, Math.sin(lo) * Math.cos(la)).addScaledVector(polo, Math.sin(la)).normalize();
  };

  const P = { banda: 0, ancho: 0.14, bulbo: 0.3, polvo: 1, grano: 1, base: 0.0012, galaxia: 0, cumulo: 0, estrellas: 1, brillo: 1, conc: 0.4, lejanas: 1, frias: 0.3, nebs: [] };
  const gas = () => GASES[Math.min(GASES.length - 1, Math.floor(Math.pow(rng(), 1.5) * GASES.length))];
  const neb = (dir, tam, { tipo = 0, fuerza = 0.3, polvo = 1, g = gas(), estira = rng.range(1, 1.7) } = {}) => { if (P.nebs.length < MAXN) P.nebs.push({ dir, tam, tipo, fuerza, polvo, a: g.a, b: g.b, estira, giro: rng.range(0, 6.28), sem: rng.range(-40, 40) }); };

  if (entorno === 'disco') {
    Object.assign(P, { banda: rng.range(0.10, 0.17), ancho: rng.range(0.11, 0.17), bulbo: rng.range(0.15, 0.5), polvo: rng.range(0.8, 1.3) });
    neb(enBanda(), rng.range(0.10, 0.22), { fuerza: 0.24 });
    if (rng() < 0.5) neb(enBanda(0.2, 2), rng.range(0.06, 0.14), { fuerza: 0.26 });
  } else if (entorno === 'brazo') {
    Object.assign(P, { banda: rng.range(0.13, 0.19), ancho: rng.range(0.16, 0.22), bulbo: 0.12, polvo: rng.range(1.1, 1.6), estrellas: 1.25, conc: 0.5, frias: 0.18 });
    neb(enBanda(0.12, 0.6), rng.range(0.28, 0.48), { fuerza: 0.34 });
    neb(enBanda(0.18, 1.6), rng.range(0.12, 0.24), { fuerza: 0.30 });
    neb(enBanda(0.18, 2.6), rng.range(0.10, 0.22), { fuerza: 0.30 });
    neb(enBanda(0.2, 0.9), rng.range(0.05, 0.10), { fuerza: 0.42 });
  } else if (entorno === 'nucleo') {
    Object.assign(P, { banda: rng.range(0.17, 0.24), ancho: rng.range(0.22, 0.30), bulbo: rng.range(1.0, 1.5), polvo: rng.range(1.2, 1.7), grano: 1.8, estrellas: 1.9, conc: 0.6, frias: 0.55 });
    neb(enBanda(0.14, 0.5), rng.range(0.06, 0.13), { fuerza: 0.34 });
    neb(enBanda(0.2, 0.7), rng.range(0.35, 0.6), { tipo: 3, fuerza: 0.02, polvo: 0.7 });
  } else if (entorno === 'halo') {
    Object.assign(P, { base: 0.0005, estrellas: 0.16, brillo: 0.8, lejanas: 5, conc: 0, frias: 0.5, galaxia: rng.range(0.42, 0.62) });
  } else if (entorno === 'cumulo-globular') {
    Object.assign(P, { banda: 0.05, ancho: 0.12, estrellas: 1.7, brillo: 2.6, cumulo: 1, conc: 0, frias: 0.62, lejanas: 0 });
  } else if (entorno === 'vivero') {
    Object.assign(P, { banda: rng.range(0.05, 0.09), ancho: 0.2, bulbo: 0.05, polvo: 1.2, estrellas: 0.8, frias: 0.15, lejanas: 0 });
    const g = gas();
    neb(haciaVista(0.35, 0.16, -0.3), rng.range(0.75, 1.05), { fuerza: rng.range(0.13, 0.18), g, polvo: 1.15 });
    neb(haciaVista(1.4, 0.5, 0.1), rng.range(0.35, 0.6), { fuerza: 0.13, g });
    neb(alAzar(), rng.range(0.5, 0.8), { fuerza: 0.12, g });
  } else if (entorno === 'cumulo-abierto') {
    Object.assign(P, { banda: rng.range(0.07, 0.11), ancho: 0.13, polvo: 1, frias: 0.2, hermanas: rng.int(7, 11) });
  } else if (entorno === 'nube-oscura') {
    Object.assign(P, { banda: rng.range(0.20, 0.26), ancho: 0.24, bulbo: 0.5, polvo: 0.9, grano: 1.4, estrellas: 1.2 });
    neb(haciaVista(0.4, 0.15, -0.3), rng.range(0.65, 0.95), { tipo: 3, fuerza: 0.022, polvo: 1.3, estira: rng.range(1.2, 2.1), g: { a: [0.85, 0.48, 0.30], b: [0, 0, 0] } });
    neb(haciaVista(0.8, 0.3, -0.2), rng.range(0.10, 0.2), { fuerza: 0.30 });
  }

  /* ---------- Estrellas ---------- */
  const N = Math.round(pedidas * 0.6 * P.estrellas);
  const pos = [], col = [], flu = [], lej = [];
  const pon = (d, F, T, l) => { pos.push(d.x * R, d.y * R, d.z * R); col.push(...kelvin(T)); flu.push(F); lej.push(l); };
  const cumDir = P.cumulo ? haciaVista(0.5, 0.2) : null;
  const cu = new THREE.Vector3(), cv = new THREE.Vector3();
  if (cumDir) { cu.set(0.3, 0.9, 0.31).cross(cumDir).normalize(); cv.crossVectors(cumDir, cu); }
  const alrededor = (c, u, v, ang) => { const a = rng.range(0, 6.2832); return new THREE.Vector3().addScaledVector(c, Math.cos(ang)).addScaledVector(u, Math.sin(ang) * Math.cos(a)).addScaledVector(v, Math.sin(ang) * Math.sin(a)); };
  for (let i = 0; i < N; i++) {
    if (i % 1500 === 1499) yield;
    let d;
    if (P.conc && rng() < P.conc) {
      const lo = (rng() + rng() - 1) * Math.PI, la = P.ancho * 1.5 * Math.log(1 / Math.max(rng(), 1e-3)) * (rng() < 0.5 ? -1 : 1) * 0.6;
      d = new THREE.Vector3().addScaledVector(centro, Math.cos(lo) * Math.cos(la)).addScaledVector(tercero, Math.sin(lo) * Math.cos(la)).addScaledVector(polo, Math.sin(la));
    } else if (cumDir && rng() < 0.7) d = alrededor(cumDir, cu, cv, Math.min(Math.PI, 0.75 * Math.log(1 / Math.max(rng(), 1e-3))));
    else d = alAzar();
    // Flujos con la ley de verdad: por cada estrella brillante hay decenas de tenues
    const F = Math.min(0.055 * P.brillo * Math.pow(Math.max(rng(), 2e-5), -1 / 1.35), 9);
    const u = rng();
    const T = u < P.frias * 0.45 ? rng.range(3200, 4300) : u < P.frias ? rng.range(4300, 5600) : u < 0.75 ? rng.range(6000, 9500) : rng.range(9500, 22000);
    pon(d, F, T, F > 1.5 ? 0.15 : rng());
  }
  // Hermanas azules de un cúmulo abierto, cada una con su jirón de polvo iluminado
  if (P.hermanas) {
    const c0 = haciaVista(0.45, 0.14, -0.32);
    cu.set(0.3, 0.9, 0.31).cross(c0).normalize(); cv.crossVectors(c0, cu);
    for (let i = 0; i < P.hermanas; i++) {
      const d = alrededor(c0, cu, cv, 0.04 + 0.27 * Math.sqrt(rng())), F = rng.range(3.5, 11);
      pon(d, F, rng.range(11000, 19000), 0);
      if (i < 6) neb(d.clone(), rng.range(0.10, 0.22) * (0.7 + F * 0.05), { tipo: 1, fuerza: rng.range(0.5, 0.9), polvo: 0, g: { a: [0.42, 0.62, 1.0], b: [0, 0, 0] }, estira: 1 });
    }
    for (let i = 0; i < 90; i++) pon(alrededor(c0, cu, cv, 0.3 * Math.pow(rng(), 0.8)), Math.min(0.2 * Math.pow(rng(), -0.6), 3), rng.range(7000, 15000), 0);
  }
  if (entorno === 'vivero') { // el cúmulo joven que enciende la nebulosa
    const c0 = P.nebs[0].dir; cu.set(0.3, 0.9, 0.31).cross(c0).normalize(); cv.crossVectors(c0, cu);
    for (let i = 0; i < 46; i++) pon(alrededor(c0, cu, cv, 0.16 * Math.pow(rng(), 1.3)), Math.min(0.35 * Math.pow(rng(), -0.75), 7), rng.range(9000, 26000), 0.1);
  }

  yield;
  /* ---------- Horno: el cielo a un cubo de textura ---------- */
  const rt = new THREE.WebGLCubeRenderTarget(res, { type: THREE.HalfFloatType, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
  const v4 = (n) => Array.from({ length: n }, () => new THREE.Vector4());
  const uH = {
    uF: { value: new THREE.Vector3() }, uS: { value: new THREE.Vector3() }, uT: { value: new THREE.Vector3() },
    uSem: { value: new THREE.Vector3(rng.range(-30, 30), rng.range(-30, 30), rng.range(-30, 30)) }, uGal: { value: uGal },
    uBanda: { value: P.banda }, uAncho: { value: P.ancho }, uBulbo: { value: P.bulbo }, uPolvo: { value: P.polvo }, uGrano: { value: P.grano }, uFondoBase: { value: P.base },
    uColDisco: { value: lin(0.78, 0.84, 1.0) }, uColBulbo: { value: lin(1.0, 0.83, 0.62) },
    uNN: { value: P.nebs.length }, uNeb: { value: v4(MAXN) }, uNebA: { value: v4(MAXN) }, uNebB: { value: v4(MAXN) }, uNebC: { value: v4(MAXN) },
    uGalaxia: { value: new THREE.Vector4() }, uGalN: { value: new THREE.Vector3(0, 1, 0) }, uCumulo: { value: new THREE.Vector4() },
    uLej: { value: v4(6) }, uLejB: { value: v4(6) },
  };
  P.nebs.forEach((n, i) => {
    uH.uNeb.value[i].set(n.dir.x, n.dir.y, n.dir.z, n.tam); uH.uNebA.value[i].set(...n.a, n.fuerza);
    uH.uNebB.value[i].set(...n.b, n.sem); uH.uNebC.value[i].set(n.polvo, n.tipo, n.estira, n.giro);
  });
  if (P.galaxia) {
    const c = haciaVista(0.42, 0.14, -0.34);
    uH.uGalaxia.value.set(c.x, c.y, c.z, P.galaxia);
    // normal del disco: entre casi de canto y tres cuartos
    const lado = new THREE.Vector3(0, 1, 0).cross(c).normalize().applyAxisAngle(c, rng.range(0, 6.28));
    uH.uGalN.value.copy(c).applyAxisAngle(lado, rng.range(0.75, 1.32)).normalize();
  }
  if (cumDir) uH.uCumulo.value.set(cumDir.x, cumDir.y, cumDir.z, P.cumulo);
  for (let i = 0; i < Math.min(6, P.lejanas); i++) {
    const d = i === 0 ? haciaVista(0.8, 0.35) : alAzar();
    uH.uLej.value[i].set(d.x, d.y, d.z, rng.range(0.004, 0.012)); uH.uLejB.value[i].set(rng.range(0, 6.28), rng.range(0.25, 0.9), rng(), 0);
  }
  const matHorno = new THREE.ShaderMaterial({ vertexShader: VERT_HORNO, fragmentShader: FRAG_HORNO, uniforms: uH, defines: uH.uGalaxia.value.w > 0 ? { GALAXIA: 1 } : {}, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const escena = new THREE.Scene(), camH = new THREE.Camera(); const mh = new THREE.Mesh(tri, matHorno); mh.frustumCulled = false; escena.add(mh);
  // Bases de cada cara según el convenio de los cubos de OpenGL: dir = F + s·S + t·T
  const CARAS = [
    [[1, 0, 0], [0, 0, -1], [0, -1, 0]], [[-1, 0, 0], [0, 0, 1], [0, -1, 0]],
    [[0, 1, 0], [1, 0, 0], [0, 0, 1]], [[0, -1, 0], [1, 0, 0], [0, 0, -1]],
    [[0, 0, 1], [1, 0, 0], [0, -1, 0]], [[0, 0, -1], [-1, 0, 0], [0, -1, 0]],
  ];
  const orden = [5, 3, 0, 1, 2, 4];     // primero lo que se ve al entrar
  let cara = 0, matCubo = null;
  function hornearCara(renderer) {
    const f = CARAS[orden[cara]]; uH.uF.value.fromArray(f[0]); uH.uS.value.fromArray(f[1]); uH.uT.value.fromArray(f[2]);
    const prev = renderer.getRenderTarget(), pf = renderer.getActiveCubeFace(), pm = renderer.getActiveMipmapLevel();
    renderer.setRenderTarget(rt, orden[cara]); renderer.render(escena, camH); renderer.setRenderTarget(prev, pf, pm);
    if (opts.estrellasEnCubo) {      // también las estrellas, para verlas a través de un agujero de gusano
      const m = matCubo ??= new THREE.ShaderMaterial({ vertexShader: VERT_ESTRELLAS, fragmentShader: FRAG_ESTRELLAS, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uCielo: { value: null }, uVer: { value: 0 }, uPx: { value: 750 } } });
      const pt = new THREE.Points(ge, m); pt.frustumCulled = false; const e2 = new THREE.Scene(); e2.add(pt);
      const c = new THREE.PerspectiveCamera(90, 1, 0.1, R * 2);
      c.matrixAutoUpdate = false; c.matrix.makeBasis(new THREE.Vector3(...f[1]), new THREE.Vector3(...f[2]), new THREE.Vector3(...f[0]).negate()); c.matrixWorldNeedsUpdate = true;
      const ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(rt, orden[cara]); renderer.render(e2, c); renderer.autoClear = ac; renderer.setRenderTarget(prev, pf, pm);
    }
    if (++cara >= 6) { matHorno.dispose(); matCubo?.dispose(); matCubo = null; }
  }
  // Hornea `caras` caras pendientes (6 = todas de golpe). Devuelve true cuando el cubo está completo
  function hornear(renderer, caras = 6) { while (cara < 6 && caras-- > 0) hornearCara(renderer); if (cara >= 6 && caras >= 0) ver.value = 1; return cara >= 6; }

  const ver = { value: 0 }, uCielo = { value: rt.texture };
  const cielo = new THREE.Mesh(new THREE.BoxGeometry(R, R, R), new THREE.ShaderMaterial({ vertexShader: VERT_CIELO, fragmentShader: FRAG_CIELO, side: THREE.BackSide, depthWrite: false, transparent: true, blending: THREE.NoBlending, uniforms: { uCielo, uVer: ver } }));
  cielo.renderOrder = -10; cielo.frustumCulled = false; cielo.name = 'cielo';
  cielo.onBeforeRender = (renderer) => {
    if (cara < 6) hornearCara(renderer);
    else if (ver.value < 1) ver.value = Math.min(1, ver.value + 0.06);
  };
  cielo.userData.sombreadores = () => (cara < 6 ? [[escena, camH]] : []);   // lo que se pinta fuera de la escena, para compilarlo antes
  group.add(cielo);

  const ge = new THREE.BufferGeometry();
  ge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ge.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 3));
  ge.setAttribute('aF', new THREE.Float32BufferAttribute(flu, 1)); ge.setAttribute('aLejos', new THREE.Float32BufferAttribute(lej, 1));
  const estrellas = new THREE.Points(ge, new THREE.ShaderMaterial({ vertexShader: VERT_ESTRELLAS, fragmentShader: FRAG_ESTRELLAS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uCielo, uVer: ver, uPx: { value: 1000 } } }));
  estrellas.renderOrder = -9; estrellas.frustumCulled = false; estrellas.name = 'estrellas-de-fondo';
  group.add(estrellas);

  return {
    group, textura: rt.texture, entorno, hornear,
    get completo() { return cara >= 6; },
    sombreadores: cielo.userData.sombreadores,
    update(camera, pxScale) { if (camera) group.position.copy(camera.position); if (pxScale) estrellas.material.uniforms.uPx.value = pxScale; },
    dispose() {
      group.removeFromParent();
      cielo.geometry.dispose(); cielo.material.dispose(); ge.dispose(); estrellas.material.dispose();
      matHorno.dispose(); tri.dispose(); rt.dispose();
    },
  };
}

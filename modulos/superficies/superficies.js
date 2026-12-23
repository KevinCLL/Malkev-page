/* =====================================================================
   La Malkevnia · Superficies planetarias a pie
   Módulo ES autocontenido (Three.js r160): aterriza en cualquier planeta
   generado por semilla y explóralo andando. Terreno procedural con LOD
   (quadtree con geomorfismo), biomas a partir de los datos del planeta,
   cuevas, rocas y flora instanciadas, fauna con comportamiento, cielo y
   atmósfera con los colores del planeta, ciclo día/noche, gravedad propia,
   controles en primera persona y plataforma para volver a la nave.

   API:  const sup = init(renderer, scene, camera, planeta, { onReturn, ... })
         sup.update(dt) · sup.dispose()
         (más: sup.ready, sup.render(), sup.volver(), sup.setHora(h), sup.estado…)
   Requiere un importmap con "three" y "three/addons/" (ver README.md).
   ===================================================================== */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export const VERSION = '1.0.0';

/* ---------------------------------------------------------------------
   Utilidades
   --------------------------------------------------------------------- */
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
const fract = (x) => x - Math.floor(x);
const TAU = Math.PI * 2;
const now = () => (globalThis.performance?.now?.() ?? Date.now());
const sinNorm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const fmtNum = (x, d = 0) => Number(x).toLocaleString('es-ES', { maximumFractionDigits: d, minimumFractionDigits: d });

function bezier(p0, p1, p2, p3, t, out = V3()) {
  const u = 1 - t;
  return out.set(0, 0, 0).addScaledVector(p0, u * u * u).addScaledVector(p1, 3 * u * u * t)
    .addScaledVector(p2, 3 * u * t * t).addScaledVector(p3, t * t * t);
}

/** Color a partir de cualquier cosa razonable: número, '#hex', 'rgb()', THREE.Color, [r,g,b]. */
function toColor(c, fallback = 0x888888) {
  if (c == null || c === '') return new THREE.Color(fallback);
  if (c.isColor) return c.clone();
  if (Array.isArray(c)) return new THREE.Color(c[0] ?? 0, c[1] ?? 0, c[2] ?? 0);
  try { return new THREE.Color(c); } catch { return new THREE.Color(fallback); }
}
const hsl = (h, s, l) => new THREE.Color().setHSL(fract(h), clamp(s, 0, 1), clamp(l, 0, 1));
function colorHSL(c) { const o = {}; c.getHSL(o); return o; }
function shiftColor(c, dh = 0, ds = 0, dl = 0) { const o = colorHSL(c); return hsl(o.h + dh, o.s + ds, o.l + dl); }
function mixColor(a, b, t) { return a.clone().lerp(b, t); }
function lumi(c) { return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; }

/* ---------------------------------------------------------------------
   Aleatoriedad determinista (mismo algoritmo que planetas-procedurales)
   --------------------------------------------------------------------- */
function hashString(str) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h1 ^ h2) >>> 0;
}
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function makeRng(seed, salt = '') {
  const r = mulberry32(hashString(String(seed) + '|' + salt));
  const rng = () => r();
  rng.range = (a, b) => a + (b - a) * r();
  rng.int = (a, b) => Math.floor(a + (b - a + 1) * r());
  rng.pick = (arr) => arr[Math.floor(r() * arr.length)];
  rng.chance = (p) => r() < p;
  rng.weighted = (entries) => {
    const total = entries.reduce((s, e) => s + e[1], 0);
    let x = r() * total;
    for (const [v, w] of entries) { if ((x -= w) <= 0) return v; }
    return entries[entries.length - 1][0];
  };
  return rng;
}
/** Hash entero rápido de 2 enteros + sal → [0,1). Para colocar cosas por casilla. */
function hash2(ix, iz, salt = 0) {
  let h = Math.imul(ix | 0, 374761393) + Math.imul(iz | 0, 668265263) + Math.imul(salt | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const SILABAS_A = ['k', 'v', 'th', 'z', 's', 'm', 'n', 'l', 'r', 'd', 't', 'g', 'br', 'kr', 'x', 'y', 'f', 'h', 'qu', 'sh', 'b', 'p', 'tr', 'vr', 'ss'];
const SILABAS_V = ['a', 'e', 'i', 'o', 'u', 'a', 'e', 'o', 'ae', 'ia', 'io', 'ei', 'au', 'y'];
const SILABAS_C = ['', '', '', 'n', 'r', 's', 'l', 'th', 'x', 'm', 'nd', 'rn', 'sk'];
function makeWord(rng, a = 2, b = 3) {
  const n = rng.int(a, b); let w = '';
  for (let i = 0; i < n; i++) w += rng.pick(SILABAS_A) + rng.pick(SILABAS_V) + (i === n - 1 || rng.chance(0.3) ? rng.pick(SILABAS_C) : '');
  return w.charAt(0).toUpperCase() + w.slice(1);
}

/* ---------------------------------------------------------------------
   Ruido (CPU): simplex 2D/3D con permutación por semilla, fbm, crestas
   y celdas (Worley). Lo usa el terreno, la colocación de flora y fauna y
   las colisiones, así que todo lo que se ve coincide con lo que se pisa.
   --------------------------------------------------------------------- */
const GRAD3 = new Float64Array([1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1, 0, 1, 0, 1, -1, 0, 1, 1, 0, -1, -1, 0, -1, 0, 1, 1, 0, -1, 1, 0, 1, -1, 0, -1, -1]);
const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
const F3 = 1 / 3, G3 = 1 / 6;

function crearRuido(seed) {
  const rng = mulberry32(hashString('ruido|' + seed));
  const p = new Uint8Array(256);
  for (let i = 0; i < 256; i++) p[i] = i;
  for (let i = 255; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
  const perm = new Uint8Array(512), pm12 = new Uint8Array(512);
  for (let i = 0; i < 512; i++) { perm[i] = p[i & 255]; pm12[i] = perm[i] % 12; }

  function n2(xin, yin) {
    const s = (xin + yin) * F2;
    const i = Math.floor(xin + s), j = Math.floor(yin + s);
    const t = (i + j) * G2;
    const x0 = xin - (i - t), y0 = yin - (j - t);
    let i1, j1;
    if (x0 > y0) { i1 = 1; j1 = 0; } else { i1 = 0; j1 = 1; }
    const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2;
    const x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
    const ii = i & 255, jj = j & 255;
    let n0 = 0, n1 = 0, nn = 0;
    let t0 = 0.5 - x0 * x0 - y0 * y0;
    if (t0 > 0) { const g = pm12[ii + perm[jj]] * 3; t0 *= t0; n0 = t0 * t0 * (GRAD3[g] * x0 + GRAD3[g + 1] * y0); }
    let t1 = 0.5 - x1 * x1 - y1 * y1;
    if (t1 > 0) { const g = pm12[ii + i1 + perm[jj + j1]] * 3; t1 *= t1; n1 = t1 * t1 * (GRAD3[g] * x1 + GRAD3[g + 1] * y1); }
    let t2 = 0.5 - x2 * x2 - y2 * y2;
    if (t2 > 0) { const g = pm12[ii + 1 + perm[jj + 1]] * 3; t2 *= t2; nn = t2 * t2 * (GRAD3[g] * x2 + GRAD3[g + 1] * y2); }
    return 70 * (n0 + n1 + nn);
  }

  function n3(xin, yin, zin) {
    const s = (xin + yin + zin) * F3;
    const i = Math.floor(xin + s), j = Math.floor(yin + s), k = Math.floor(zin + s);
    const t = (i + j + k) * G3;
    const x0 = xin - (i - t), y0 = yin - (j - t), z0 = zin - (k - t);
    let i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) {
      if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
      else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
      else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
    } else {
      if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
      else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
      else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
    }
    const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3;
    const x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3;
    const x3 = x0 - 1 + 3 * G3, y3 = y0 - 1 + 3 * G3, z3 = z0 - 1 + 3 * G3;
    const ii = i & 255, jj = j & 255, kk = k & 255;
    let n = 0, tt, g;
    tt = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
    if (tt > 0) { g = pm12[ii + perm[jj + perm[kk]]] * 3; tt *= tt; n += tt * tt * (GRAD3[g] * x0 + GRAD3[g + 1] * y0 + GRAD3[g + 2] * z0); }
    tt = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
    if (tt > 0) { g = pm12[ii + i1 + perm[jj + j1 + perm[kk + k1]]] * 3; tt *= tt; n += tt * tt * (GRAD3[g] * x1 + GRAD3[g + 1] * y1 + GRAD3[g + 2] * z1); }
    tt = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
    if (tt > 0) { g = pm12[ii + i2 + perm[jj + j2 + perm[kk + k2]]] * 3; tt *= tt; n += tt * tt * (GRAD3[g] * x2 + GRAD3[g + 1] * y2 + GRAD3[g + 2] * z2); }
    tt = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
    if (tt > 0) { g = pm12[ii + 1 + perm[jj + 1 + perm[kk + 1]]] * 3; tt *= tt; n += tt * tt * (GRAD3[g] * x3 + GRAD3[g + 1] * y3 + GRAD3[g + 2] * z3); }
    return 32 * n;
  }

  /** fbm en [-1,1] aprox. */
  function fbm(x, y, oct = 5, lac = 2.03, gain = 0.5) {
    let a = 1, s = 0, n = 0;
    for (let i = 0; i < oct; i++) { s += a * n2(x, y); n += a; x = x * lac + 17.13; y = y * lac - 9.71; a *= gain; }
    return s / n;
  }
  /** Crestas afiladas en [0,1]: cada octava se pondera con la anterior (montañas alpinas). */
  function ridged(x, y, oct = 6, lac = 2.0, gain = 0.5, sharp = 2.0) {
    let a = 0.5, s = 0, w = 1, n = 0;
    for (let i = 0; i < oct; i++) {
      let r = 1 - Math.abs(n2(x, y)); r = Math.pow(r, sharp);
      r *= w; w = clamp(r * 2, 0, 1);
      s += r * a; n += a; x = x * lac + 31.7; y = y * lac + 11.3; a *= gain;
    }
    return s / n;
  }
  function billow(x, y, oct = 4) {
    let a = 1, s = 0, n = 0;
    for (let i = 0; i < oct; i++) { s += a * Math.abs(n2(x, y)); n += a; x = x * 2.1 + 5.3; y = y * 2.1 - 7.7; a *= 0.5; }
    return s / n;
  }
  /** Worley: { d1, d2, id, cx, cy } (celda de lado 1). */
  const _w = { d1: 0, d2: 0, id: 0, cx: 0, cy: 0 };
  function worley(x, y, salt = 0, jitter = 0.85) {
    const ix = Math.floor(x), iy = Math.floor(y);
    let d1 = 9, d2 = 9, id = 0, cx = 0, cy = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const gx = ix + i, gy = iy + j;
      const px = gx + 0.5 + (hash2(gx, gy, salt) - 0.5) * jitter, py = gy + 0.5 + (hash2(gx, gy, salt + 7) - 0.5) * jitter;
      const dx = px - x, dy = py - y, d = dx * dx + dy * dy;
      if (d < d1) { d2 = d1; d1 = d; id = hash2(gx, gy, salt + 13); cx = px; cy = py; } else if (d < d2) d2 = d;
    }
    _w.d1 = Math.sqrt(d1); _w.d2 = Math.sqrt(d2); _w.id = id; _w.cx = cx; _w.cy = cy;
    return _w;
  }
  return { n2, n3, fbm, ridged, billow, worley };
}

/* ---------------------------------------------------------------------
   Ruido (GPU): simplex 2D de Ashima (MIT) + fbm corto, para el detalle
   que no afecta a las colisiones (color, relieve fino, nubes, agua).
   --------------------------------------------------------------------- */
const GLSL_RUIDO = /* glsl */`
vec3 sp_m289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec2 sp_m289(vec2 x){return x-floor(x*(1.0/289.0))*289.0;}
vec3 sp_perm(vec3 x){return sp_m289(((x*34.0)+10.0)*x);}
float sn2(vec2 v){
  const vec4 C=vec4(0.211324865405187,0.366025403784439,-0.577350269189626,0.024390243902439);
  vec2 i=floor(v+dot(v,C.yy));
  vec2 x0=v-i+dot(i,C.xx);
  vec2 i1=(x0.x>x0.y)?vec2(1.0,0.0):vec2(0.0,1.0);
  vec4 x12=x0.xyxy+C.xxzz; x12.xy-=i1;
  i=sp_m289(i);
  vec3 p=sp_perm(sp_perm(i.y+vec3(0.0,i1.y,1.0))+i.x+vec3(0.0,i1.x,1.0));
  vec3 m=max(0.5-vec3(dot(x0,x0),dot(x12.xy,x12.xy),dot(x12.zw,x12.zw)),0.0);
  m=m*m; m=m*m;
  vec3 x=2.0*fract(p*C.www)-1.0;
  vec3 h=abs(x)-0.5;
  vec3 ox=floor(x+0.5);
  vec3 a0=x-ox;
  m*=1.79284291400159-0.85373472095314*(a0*a0+h*h);
  vec3 g;
  g.x=a0.x*x0.x+h.x*x0.y;
  g.yz=a0.yz*x12.xz+h.yz*x12.yw;
  return 130.0*dot(m,g);
}
float fbm2(vec2 p,int oct){
  float a=0.5,s=0.0,n=0.0;
  for(int i=0;i<6;i++){ if(i>=oct)break; s+=a*sn2(p); n+=a; p=p*2.03+vec2(17.13,-9.71); a*=0.5; }
  return s/n;
}
float sp_hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float sp_hash3(vec3 p){ p=fract(p*0.3183099+vec3(0.71,0.113,0.419)); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
`;

/* ---------------------------------------------------------------------
   Perfil del planeta: convierte cualquier descripción de planeta del
   proyecto (planetas-procedurales, mundos-exoticos, vuelo-libre,
   planetas-hobby, universo-3d o una semilla) en lo que necesita la
   superficie: arquetipo de bioma, paleta, líquido, cielo, gravedad…
   --------------------------------------------------------------------- */

// Arquetipos de superficie. Los valores son los de partida: la semilla y los datos del planeta los modulan.
const ARQ = {
  rocoso:       { nombre: 'Mundo rocoso', relieve: 0.6, rug: 0.65, liquido: null, flora: ['liquenes'], floraDens: 0.12, rocas: ['rocas', 'cantos', 'agujas', 'monolitos'], rocaDens: 1.0, fauna: ['reptantes'], vida: 0.12, part: ['polvo'], temp: -40, atmo: 0.25 },
  desierto:     { nombre: 'Mundo desértico', relieve: 0.5, rug: 0.45, liquido: null, flora: ['cactus', 'arbustos', 'globos'], floraDens: 0.3, rocas: ['rocas', 'arcos', 'pinaculos', 'cantos'], rocaDens: 0.7, fauna: ['reptantes', 'pastadores', 'voladores'], vida: 0.4, part: ['arena'], temp: 45, atmo: 0.6 },
  oceano:       { nombre: 'Mundo oceánico', relieve: 0.45, rug: 0.5, liquido: 'agua', flora: ['palmeras', 'helechos', 'hierba', 'flores', 'juncos'], floraDens: 0.85, rocas: ['rocas', 'cantos'], rocaDens: 0.5, fauna: ['voladores', 'marinos', 'reptantes', 'pastadores'], vida: 0.75, part: [], temp: 22, atmo: 1.0 },
  archipielago: { nombre: 'Mundo archipiélago', relieve: 0.45, rug: 0.5, liquido: 'agua', flora: ['palmeras', 'coral', 'hierba', 'flores', 'helechos'], floraDens: 0.95, rocas: ['rocas', 'arcos', 'cantos'], rocaDens: 0.5, fauna: ['voladores', 'marinos', 'pastadores', 'reptantes'], vida: 0.85, part: [], temp: 26, atmo: 1.0 },
  vergel:       { nombre: 'Vergel templado', relieve: 0.65, rug: 0.5, liquido: 'agua', flora: ['arboles', 'hierba', 'flores', 'arbustos', 'helechos', 'setas'], floraDens: 1.0, rocas: ['rocas', 'cantos', 'monolitos'], rocaDens: 0.55, fauna: ['pastadores', 'voladores', 'reptantes', 'flotantes', 'gigantes'], vida: 1.0, part: ['polen'], temp: 17, atmo: 1.0 },
  tundra:       { nombre: 'Mundo de tundra', relieve: 0.5, rug: 0.5, liquido: 'agua', flora: ['coniferas', 'hierba', 'liquenes', 'arbustos'], floraDens: 0.55, rocas: ['rocas', 'cantos', 'bloques'], rocaDens: 0.8, fauna: ['pastadores', 'voladores', 'reptantes'], vida: 0.55, part: ['nieve'], temp: -18, atmo: 0.8 },
  pantano:      { nombre: 'Mundo pantanoso', relieve: 0.18, rug: 0.4, liquido: 'agua', flora: ['manglar', 'juncos', 'setas', 'globos', 'tubos', 'flores', 'hierba'], floraDens: 1.0, rocas: ['cantos'], rocaDens: 0.25, fauna: ['flotantes', 'reptantes', 'voladores', 'pastadores'], vida: 0.85, part: ['esporas'], temp: 28, atmo: 1.25, niebla: 0.75 },
  volcan:       { nombre: 'Mundo volcánico', relieve: 0.85, rug: 0.75, liquido: 'lava', flora: [], floraDens: 0, rocas: ['columnas', 'rocas', 'agujas', 'cantos'], rocaDens: 1.0, fauna: ['reptantes'], vida: 0.08, part: ['ceniza', 'brasas'], temp: 320, atmo: 0.8 },
  hielo:        { nombre: 'Mundo helado', relieve: 0.5, rug: 0.4, liquido: 'hielo', flora: [], floraDens: 0, rocas: ['agujas', 'bloques', 'cristales'], rocaDens: 0.7, fauna: ['reptantes'], vida: 0.08, part: ['nieve'], temp: -150, atmo: 0.35 },
  cristal:      { nombre: 'Campos de cristal', relieve: 0.6, rug: 0.55, liquido: null, flora: ['cristales', 'liquenes'], floraDens: 0.6, rocas: ['cristales', 'agujas', 'rocas'], rocaDens: 1.0, fauna: ['flotantes', 'reptantes'], vida: 0.3, part: ['chispas'], temp: -10, atmo: 0.5 },
  hongos:       { nombre: 'Bosque fúngico', relieve: 0.5, rug: 0.5, liquido: 'agua', flora: ['setas', 'hongos', 'globos', 'tubos', 'hierba'], floraDens: 1.0, rocas: ['rocas', 'cantos'], rocaDens: 0.4, fauna: ['flotantes', 'reptantes', 'pastadores', 'voladores'], vida: 0.85, part: ['esporas', 'luciernagas'], temp: 20, atmo: 1.1, niebla: 0.5 },
  nubes:        { nombre: 'Mar de nubes', relieve: 0.3, rug: 0.2, liquido: null, flora: [], floraDens: 0, rocas: [], rocaDens: 0, fauna: ['flotantes', 'voladores'], vida: 0.6, part: [], temp: -80, atmo: 1.4 },
};

// Tipos del núcleo de planetas-procedurales
const TIPO_NUCLEO = { rocoso: 'rocoso', desertico: 'desierto', oceanico: 'oceano', archipielago: 'archipielago', vergel: 'vergel', tundra: 'tundra', pantanoso: 'pantano', volcanico: 'volcan', helado: 'hielo', gaseoso: 'gas', jupiter_caliente: 'gas', gigante_helado: 'gas', mini_neptuno: 'gas' };
// Tipos de vuelo-libre y planetas-hobby
const TIPO_VUELO = { oceano: 'oceano', bosque: 'vergel', hielo: 'hielo', lava: 'volcan', gas: 'gas', desierto: 'desierto', rock: 'rocoso', ice: 'hielo' };

const PALABRAS_ARQ = [
  [/agujero negro|singularidad|horizonte de sucesos|abismo|estrella de neutrones|pulsar|enana blanca/, 'ninguno'],
  [/gas|gigante|neptun|jupiter|joviano|nube densa|capa de nubes/, 'gas'],
  [/crist|gema|diamant|cuarzo|prism|vidri|espejo/, 'cristal'],
  [/hongo|fung|micel|espor|seta/, 'hongos'],
  [/lava|volc|magma|fuego|ceniza|brasa|azufre|ardient|igneo/, 'volcan'],
  [/hielo|helad|glacia|nieve|gelid|escarcha|congelad|criog/, 'hielo'],
  [/archip|isla|atolon|arrecife/, 'archipielago'],
  [/ocean|oceano|mar |marin|agua|thalass|abisal|acuat/, 'oceano'],
  [/pantan|cienag|marism|manglar|lodo|ciénaga|humedal|turber/, 'pantano'],
  [/tundra|estepa|taiga|permafrost/, 'tundra'],
  [/bosque|selva|jungla|verg|verd|prado|jardin|fertil|vivo|frondos/, 'vergel'],
  [/desiert|duna|arena|sal |salar|arid|seco/, 'desierto'],
  [/roca|rocos|crater|baldio|yerm|metal|ferro|basalt/, 'rocoso'],
];

function arqPorPalabras(texto) {
  const t = sinNorm(texto);
  if (!t.trim()) return null;
  for (const [re, a] of PALABRAS_ARQ) if (re.test(t)) return a;
  return null;
}

function parseNumero(s) {
  if (typeof s === 'number') return s;
  const m = String(s ?? '').replace(/\./g, '').replace(',', '.').match(/-?\d+(\.\d+)?/);
  return m ? parseFloat(m[0]) : NaN;
}

function datosDeInfo(datos) {
  // universo-3d: datos = [['Gravedad', '1,3 g'], ['Temperatura', '-40 °C'], ...]
  const out = {};
  if (!Array.isArray(datos)) return out;
  for (const d of datos) {
    if (!Array.isArray(d) || d.length < 2) continue;
    const k = sinNorm(d[0]), v = d[1];
    if (/graved/.test(k)) out.gravedad = parseNumero(v);
    else if (/temp/.test(k)) out.temperatura = parseNumero(v);
    else if (/dia|rotac/.test(k)) out.duracionDia = parseNumero(v);
    else if (/atmos/.test(k)) out.atmosfera = String(v);
    else if (/radio/.test(k)) out.radioKm = parseNumero(v);
  }
  return out;
}

/** Paleta de 4 tonos de tierra (bajo→cumbre) por interpolación de una lista cualquiera. */
function rampa4(lista) {
  const cs = lista.map((c) => toColor(c));
  if (cs.length === 0) return null;
  if (cs.length === 1) return [cs[0], shiftColor(cs[0], 0, 0, 0.08), shiftColor(cs[0], 0, -0.1, 0.16), shiftColor(cs[0], 0, -0.2, 0.3)];
  const out = [];
  for (let i = 0; i < 4; i++) {
    const t = (i / 3) * (cs.length - 1), a = Math.floor(t), b = Math.min(cs.length - 1, a + 1);
    out.push(cs[a].clone().lerp(cs[b], t - a));
  }
  return out;
}

/** Paleta inventada a partir de la semilla cuando el planeta no trae colores. */
function paletaPorSemilla(arq, rng) {
  const exot = rng.chance(0.25), hs = exot ? rng.range(0.55, 0.85) : 0;
  const H = (h) => h + hs;
  switch (arq) {
    case 'desierto': { const h = H(rng.range(0.04, 0.11)); return { tierra: [hsl(h, 0.5, 0.42), hsl(h + 0.02, 0.6, 0.55), hsl(h + 0.03, 0.5, 0.66), hsl(h + 0.04, 0.35, 0.8)], mar: [hsl(0.52, 0.5, 0.18), hsl(0.48, 0.5, 0.38)], atmo: hsl(h + 0.02, 0.6, 0.65) }; }
    case 'oceano': case 'archipielago': { const w = exot ? rng.range(0.68, 0.78) : rng.range(0.5, 0.6), l = H(rng.range(0.1, 0.32)); return { tierra: [hsl(0.12, 0.45, 0.72), hsl(l, 0.5, 0.32), hsl(l + 0.04, 0.45, 0.24), hsl(0.08, 0.2, 0.45)], mar: [hsl(w, 0.7, 0.16), hsl(w - 0.03, 0.75, 0.45)], atmo: hsl(w, 0.7, 0.66) }; }
    case 'vergel': case 'hongos': { const g = H(rng.range(0.22, 0.38)); return { tierra: [hsl(g - 0.1, 0.45, 0.6), hsl(g, 0.5, 0.3), hsl(g + 0.03, 0.35, 0.22), hsl(0.08, 0.15, 0.5)], mar: [hsl(0.6, 0.65, 0.16), hsl(0.56, 0.55, 0.38)], atmo: hsl(0.6, 0.7, 0.68) }; }
    case 'tundra': { const g = H(rng.range(0.1, 0.2)); return { tierra: [hsl(g, 0.22, 0.42), hsl(g + 0.06, 0.25, 0.33), hsl(g, 0.12, 0.5), hsl(0.6, 0.1, 0.85)], mar: [hsl(0.6, 0.35, 0.14), hsl(0.6, 0.3, 0.3)], atmo: hsl(0.6, 0.45, 0.75) }; }
    case 'pantano': { const g = H(rng.range(0.22, 0.3)); return { tierra: [hsl(g, 0.35, 0.3), hsl(g + 0.04, 0.45, 0.2), hsl(g - 0.05, 0.3, 0.26), hsl(g, 0.15, 0.4)], mar: [hsl(0.25, 0.35, 0.12), hsl(0.27, 0.3, 0.24)], atmo: hsl(0.3, 0.4, 0.65) }; }
    case 'volcan': { const h = H(rng.range(0, 0.05)); return { tierra: [hsl(h, 0.15, 0.1), hsl(h, 0.12, 0.16), hsl(h, 0.1, 0.22), hsl(h, 0.08, 0.3)], mar: [hsl(h, 0.1, 0.05), hsl(h, 0.1, 0.08)], atmo: hsl(0.05, 0.8, 0.5), emisivo: hsl(rng.range(0.02, 0.09), 1, 0.55) }; }
    case 'hielo': { const h = H(rng.range(0.52, 0.6)); return { tierra: [hsl(h, 0.3, 0.7), hsl(h, 0.25, 0.8), hsl(h - 0.02, 0.2, 0.88), hsl(h, 0.1, 0.96)], mar: [hsl(h, 0.5, 0.25), hsl(h, 0.45, 0.45)], atmo: hsl(h, 0.5, 0.75) }; }
    case 'cristal': { const h = rng.range(0.6, 0.9); return { tierra: [hsl(h, 0.3, 0.2), hsl(h + 0.05, 0.35, 0.3), hsl(h + 0.1, 0.3, 0.42), hsl(h + 0.15, 0.25, 0.65)], mar: [hsl(h, 0.6, 0.15), hsl(h, 0.6, 0.35)], atmo: hsl(h + 0.05, 0.6, 0.7), emisivo: hsl(h + 0.1, 0.9, 0.6) }; }
    case 'nubes': { const h = rng.range(0.03, 0.14); return { tierra: [hsl(h, 0.4, 0.55), hsl(h, 0.35, 0.68), hsl(h + 0.03, 0.3, 0.78), hsl(h, 0.2, 0.9)], mar: [hsl(h, 0.4, 0.4), hsl(h, 0.4, 0.5)], atmo: hsl(h, 0.5, 0.7) }; }
    default: { const h = H(rng.range(0.02, 0.12)); return { tierra: [hsl(h, 0.2, 0.25), hsl(h, rng.range(0.1, 0.3), 0.28), hsl(h + 0.02, 0.18, 0.4), hsl(h, 0.12, 0.55)], mar: [hsl(h, 0.2, 0.15), hsl(h, 0.2, 0.25)], atmo: hsl(H(0.6), 0.3, 0.7) }; }
  }
}

function densidadDeTexto(txt, base) {
  const t = sinNorm(txt);
  if (!t) return base;
  if (/inexistente|sin atmosfera|vacio/.test(t)) return 0.04;
  if (/casi inexistente/.test(t)) return 0.04;
  if (/tenue|fina|delgada|traza/.test(t)) return Math.min(base, 0.3);
  if (/espesa|densa|aplastante|brumosa/.test(t)) return Math.max(base, 1.25);
  return base;
}

function colorEstrellaPorSemilla(rng) {
  return rng.weighted([[0xfff3e0, 5], [0xffe0b8, 3], [0xffc590, 2], [0xff9f6e, 1], [0xdfe8ff, 1.5], [0xc9d6ff, 0.6]]);
}

/**
 * Normaliza el planeta. Acepta:
 *  - { meta, visual } de planetas-procedurales (planetSpec o el handle de generatePlanet)
 *  - meta de mundos-exoticos (con meta.superficie)
 *  - un planeta de vuelo-libre ({ id, nombre, tipo:'bosque', colores:[…], atmosfera })
 *  - un planeta de planetas-hobby ({ id, nombre, tipo:'rock', paleta:[…], atmo })
 *  - un planeta del universo-3d ({ id, nombre, tipo, info:{ datos, estrella } })
 *  - una cadena (semilla)
 */
function crearPerfil(entrada, opts = {}) {
  let src = entrada;
  if (typeof src === 'string' || typeof src === 'number') src = { seed: String(src) };
  if (!src || typeof src !== 'object') src = { seed: 'malkevnia' };
  // Desenvolver formas conocidas
  const meta = src.meta && typeof src.meta === 'object' ? src.meta : (src.info && !src.datos ? { ...src, ...src.info } : src);
  const visual = opts.visual || src.visual || meta.visual || null;
  const info = src.info || meta.info || null;
  const sup = meta.superficie || src.superficie || null;
  const datosInfo = datosDeInfo(info?.datos || meta.datos);

  const seed = String(meta.seed ?? meta.semilla ?? src.seed ?? src.semilla ?? meta.id ?? src.id ?? meta.nombre ?? 'malkevnia');
  const rng = makeRng(seed, 'superficie');
  const nombre = String(meta.nombre ?? src.nombre ?? makeWord(rng, 2, 3));
  const tipoCrudo = String(meta.tipo ?? src.tipo ?? '');
  const textoTipo = [tipoCrudo, meta.tipoNombre, meta.descripcion, info?.tipo, info?.descripcion, sup?.suelo, ...(sup?.biomas || []), sup?.plataforma, ...(meta.etiquetas || [])].filter(Boolean).join(' · ');

  // Arquetipo
  let arq = TIPO_NUCLEO[tipoCrudo] || TIPO_VUELO[tipoCrudo] || null;
  let origen = TIPO_NUCLEO[tipoCrudo] ? 'nucleo' : TIPO_VUELO[tipoCrudo] ? 'vuelo' : 'otro';
  if (sup) origen = 'registrado';
  if (!arq || sup) arq = arqPorPalabras([sup?.suelo, ...(sup?.biomas || []), sup?.plataforma].filter(Boolean).join(' ')) || arq || arqPorPalabras(textoTipo) || null;
  if (!arq && visual?.type != null) arq = ['rocoso', 'desierto', 'oceano', 'vergel', 'volcan', 'hielo', 'gas'][visual.type] || null;
  if (!arq) arq = rng.weighted([['vergel', 3], ['rocoso', 2], ['desierto', 2], ['oceano', 1.5], ['tundra', 1.5], ['hielo', 1.5], ['volcan', 1], ['pantano', 1], ['archipielago', 1], ['hongos', 0.8], ['cristal', 0.8]]);
  if (arq === 'ninguno') return null; // agujeros negros, estrellas...
  if (tipoCrudo === 'rock' && Array.isArray(src.paleta)) {
    // planetas-hobby: decidir por el color dominante de la paleta
    const c = toColor(src.paleta[1] ?? src.paleta[0]); const o = colorHSL(c);
    arq = o.s < 0.15 ? 'rocoso' : (o.h > 0.18 && o.h < 0.45) ? 'vergel' : (o.h < 0.15) ? 'desierto' : 'cristal';
  }
  if (sup && sup.caminable === false) arq = 'gas';

  // Gigantes gaseosos: se aterriza en su luna mayor o, si no tiene, en una plataforma flotante
  let padre = null, plataforma = false, esLuna = false, lunaMeta = null;
  const lunasVis = Array.isArray(visual?.moons) ? visual.moons : [];
  const lunasMeta = Array.isArray(meta.lunas) ? meta.lunas : [];
  if (arq === 'gas') {
    const padreColores = (visual?.colors || src.colores || src.paleta || sup?.paleta || []).map((c) => toColor(c));
    padre = {
      nombre, colores: padreColores.length ? padreColores : [hsl(0.08, 0.4, 0.35), hsl(0.07, 0.45, 0.5), hsl(0.1, 0.35, 0.65), hsl(0.06, 0.3, 0.75), hsl(0.09, 0.4, 0.45), hsl(0.1, 0.2, 0.85)],
      bandas: visual?.bands || rng.range(8, 20), atmo: toColor(visual?.atmoColor ?? src.atmosfera ?? src.atmo ?? 0xffd9a0),
      anillos: visual?.rings || (meta.anillos || src.anillos ? { inner: 1.35, outer: 2.3, opacity: 0.7, colorA: 0xd8c8a8, colorB: 0x8a7a6a, freq: 60, tilt: 0.1, g: [0.3, 0.6, 0.2, 0.8, 0.5, 0.4] } : null),
      tipo: tipoCrudo, emisivo: visual?.emissive ? toColor(visual.emissive) : null, termico: visual?.thermal || 0,
    };
    let mejor = -1;
    lunasVis.forEach((m, i) => { if (mejor < 0 || (m.radio || 0) > (lunasVis[mejor].radio || 0)) mejor = i; });
    if (mejor >= 0 && !sup) {
      const L = lunasVis[mejor];
      esLuna = true;
      lunaMeta = { ...L, meta: lunasMeta[mejor] || {} };
      padre.distancia = Math.max(1.6, L.distancia || 3);
      padre.radioAngular = Math.min(0.62, Math.asin(Math.min(0.9, 1 / padre.distancia)));
    } else {
      plataforma = sup?.plataforma || 'capa de nubes densa';
      padre.radioAngular = 0;
    }
  }

  // Datos físicos
  let gravedad = Number.isFinite(meta.gravedad) ? meta.gravedad : Number.isFinite(datosInfo.gravedad) ? datosInfo.gravedad : NaN;
  let temperatura = Number.isFinite(meta.temperatura) ? meta.temperatura : Number.isFinite(datosInfo.temperatura) ? datosInfo.temperatura : NaN;
  let radioKm = meta.radioKm ?? datosInfo.radioKm ?? NaN;
  let tipoNombre = meta.tipoNombre || info?.tipo || ARQ[arq]?.nombre || 'Mundo desconocido';
  let nombreSuperficie = nombre;
  let arqSup = arq;
  let visualSup = visual;
  if (esLuna) {
    const lm = lunaMeta;
    arqSup = TIPO_NUCLEO[lm.tipo] || 'rocoso';
    if (arqSup === 'gas') arqSup = 'rocoso';
    visualSup = lm.visual || null;
    nombreSuperficie = lm.meta?.nombre || lm.nombre || makeWord(rng, 2, 2);
    radioKm = lm.meta?.radioKm || Math.max(300, (meta.radioKm || 60000) * (lm.radio || 0.05));
    const dens = arqSup === 'helado' || arqSup === 'hielo' ? 1.9 : 3.2;
    gravedad = +((dens / 5.514) * (radioKm / 6371)).toFixed(2);
    temperatura = arqSup === 'volcan' ? 180 : arqSup === 'hielo' ? -170 : Number.isFinite(temperatura) ? temperatura - 30 : -120;
    tipoNombre = `Luna de ${nombre} · ${lm.meta?.tipoNombre || ARQ[arqSup]?.nombre || 'luna'}`;
  } else if (plataforma) {
    arqSup = 'nubes';
    tipoNombre = `${meta.tipoNombre || 'Gigante gaseoso'} · plataforma flotante`;
    gravedad = Number.isFinite(gravedad) ? gravedad : 2.2;
  }
  const A = ARQ[arqSup] || ARQ.rocoso;
  if (!Number.isFinite(gravedad)) gravedad = +(rng.range(0.55, 1.35)).toFixed(2);
  gravedad = clamp(gravedad, 0.04, 4.5);
  if (!Number.isFinite(temperatura)) temperatura = Math.round(A.temp + rng.range(-12, 12));
  if (!Number.isFinite(radioKm)) radioKm = Math.round(rng.range(2500, 9000));

  // Paleta
  let tierra = null, mar = null, atmo = null, emisivo = null, hielo = null;
  if (sup?.paleta?.length) tierra = rampa4(sup.paleta);
  if (!tierra && visualSup?.colors?.length >= 6) {
    const c = visualSup.colors.map((x) => toColor(x));
    tierra = [c[2], c[3], c[4], c[5]]; mar = [c[0], c[1]];
  }
  if (!tierra && Array.isArray(src.colores) && src.colores.length >= 4) {
    const c = src.colores.map((x) => toColor(x));
    if (arqSup === 'volcan') { tierra = [c[0], c[1], shiftColor(c[1], 0, -0.05, 0.06), shiftColor(c[1], 0, -0.1, 0.12)]; emisivo = c[2]; }
    else if (arqSup === 'hielo') { tierra = [c[2], c[1], c[0], c[3]]; mar = [shiftColor(c[2], 0, 0, -0.15), c[2]]; }
    else if (arqSup === 'desierto') { tierra = [c[2], c[0], c[1], c[3]]; }
    else { mar = [c[0], c[1]]; tierra = [c[2], c[3], shiftColor(c[3], 0, -0.05, -0.08), shiftColor(c[3], 0, -0.3, 0.15)]; }
  }
  if (!tierra && Array.isArray(src.paleta) && src.paleta.length >= 2) tierra = rampa4(src.paleta);
  const pSem = paletaPorSemilla(arqSup, rng);
  if (!tierra) tierra = pSem.tierra;
  if (!mar) mar = pSem.mar;
  if (visualSup?.atmoColor != null) atmo = toColor(visualSup.atmoColor);
  else if (src.atmosfera && /^#|^0x/.test(String(src.atmosfera))) atmo = toColor(src.atmosfera);
  else if (src.atmo) atmo = toColor(src.atmo);
  else atmo = pSem.atmo;
  if (visualSup?.emissive && visualSup.emissive !== 0) emisivo = toColor(visualSup.emissive);
  if (sup?.emisivo?.color) emisivo = toColor(sup.emisivo.color);
  if (!emisivo && pSem.emisivo) emisivo = pSem.emisivo;
  hielo = visualSup?.iceColor != null ? toColor(visualSup.iceColor) : shiftColor(atmo, 0, -0.35, 0.3).lerp(new THREE.Color(0xf2f6ff), 0.75);

  // Densidad de la atmósfera
  const atmTxt = String(meta.atmosfera ?? datosInfo.atmosfera ?? sup?.atmosfera ?? '');
  let densAtmo = Number.isFinite(visualSup?.atmoStrength) ? visualSup.atmoStrength : A.atmo;
  if (esLuna) densAtmo = Math.min(densAtmo, 0.12);
  densAtmo = densidadDeTexto(atmTxt, densAtmo);
  if (sup?.niebla && Number.isFinite(sup.niebla.densidad)) densAtmo = Math.max(densAtmo, 0.2 + sup.niebla.densidad);
  densAtmo = clamp(densAtmo, 0.02, 1.7);
  const respirable = /respirable/.test(sinNorm(atmTxt)) && !/casi respirable|no respirable/.test(sinNorm(atmTxt));

  // Líquido
  let liquido = null;
  const tipoLiq = A.liquido;
  if (sup) {
    if (sup.liquido && sup.liquido.tipo) liquido = { tipo: sinNorm(sup.liquido.tipo), color: toColor(sup.liquido.color ?? mar[1]), nivel: clamp(sup.liquido.nivel ?? 0.3, 0, 0.95) };
  } else if (tipoLiq === 'lava') {
    liquido = { tipo: 'lava', color: emisivo || hsl(0.05, 1, 0.55), nivel: 0.22 };
  } else if (visualSup && Number.isFinite(visualSup.sea) && visualSup.sea > 0) {
    const congelado = temperatura < -8;
    liquido = { tipo: congelado ? 'hielo' : 'agua', color: mar[1], nivel: clamp(visualSup.sea, 0.05, 0.9) };
  } else if (!visualSup && tipoLiq) {
    const congelado = tipoLiq === 'hielo' || temperatura < -8;
    liquido = { tipo: congelado ? 'hielo' : 'agua', color: mar[1], nivel: { oceano: 0.68, archipielago: 0.6, pantano: 0.5, vergel: 0.35, tundra: 0.3, hongos: 0.3, hielo: 0.25 }[arqSup] ?? 0.3 };
  }
  if (liquido && /lava|magma|fuego/.test(liquido.tipo)) liquido.tipo = 'lava';
  else if (liquido && /hielo|helad|congel/.test(liquido.tipo)) liquido.tipo = 'hielo';
  else if (liquido && liquido.tipo !== 'agua') liquido.tipo = /acid|tox|metano|amoni|mercur|plasma|ferro|nitr/.test(liquido.tipo) ? 'exotico' : 'agua';
  if (arqSup === 'helado' || (arqSup === 'hielo' && liquido && liquido.tipo === 'agua')) liquido.tipo = 'hielo';

  // Cielo
  const cielo = {
    atmo, densidad: densAtmo,
    dia: sup?.cielo?.dia != null ? toColor(sup.cielo.dia) : null,
    horizonte: sup?.cielo?.horizonte != null ? toColor(sup.cielo.horizonte) : null,
    noche: sup?.cielo?.noche != null ? toColor(sup.cielo.noche) : null,
    estrellasDeDia: sup?.cielo?.estrellasDeDia ?? densAtmo < 0.2,
    nubes: clamp(esLuna ? 0 : (visualSup?.clouds ?? (arqSup === 'pantano' ? 0.6 : arqSup === 'vergel' ? 0.4 : arqSup === 'oceano' ? 0.45 : 0.15)), 0, 0.85),
    colorNubes: toColor(visualSup?.cloudColor ?? 0xffffff),
    auroras: (visual?.aurora || 0) > 0 ? visual.aurora : (meta.auroras ? 0.7 : 0),
    colorAurora: toColor(visual?.auroraColor ?? 0x66ffaa),
    rayos: (visual?.lightning || 0) > 0 ? visual.lightning : (meta.tormentasElectricas ? 0.7 : 0),
    anillos: !esLuna && !plataforma ? (visual?.rings || null) : null,
    lunas: [], padre,
    estrella: { color: toColor(opts.estrella?.color ?? meta.contexto?.colorEstrella ?? meta.contexto?.estrellaColor ?? info?.estrella?.color ?? colorEstrellaPorSemilla(rng)), tam: opts.estrella?.tam ?? rng.range(0.8, 1.5) },
  };
  if (esLuna) { cielo.auroras = 0; cielo.rayos = 0; }
  // Lunas visibles en el cielo (de la superficie del planeta) o las hermanas (si estamos en una luna)
  const lunasCielo = esLuna ? lunasVis.filter((m) => m !== lunaMeta && m.seed !== lunaMeta.seed).slice(0, 4) : lunasVis.slice(0, 5);
  for (const m of lunasCielo) {
    const mc = (m.visual?.colors || []).map((x) => toColor(x));
    const d = esLuna ? Math.abs((m.distancia || 3) - (lunaMeta.distancia || 3)) + 0.4 : Math.max(1.4, (m.distancia || 3) - 1);
    cielo.lunas.push({ nombre: m.nombre, colores: mc.length >= 6 ? [mc[2], mc[3], mc[4], mc[5]] : [hsl(0.1, 0.1, 0.5), hsl(0.1, 0.1, 0.6), hsl(0.1, 0.1, 0.7), hsl(0.1, 0.1, 0.8)], radioAngular: clamp(Math.atan((m.radio || 0.1) / d), 0.008, 0.16), fase: m.fase ?? rng.range(0, TAU), incl: m.inclinacion || 0, periodo: m.periodo || 30, seed: m.seed || makeWord(rng, 2, 2) });
  }
  if (!lunasVis.length && Array.isArray(meta.lunas)) {
    for (const m of meta.lunas.slice(0, 4)) cielo.lunas.push({ nombre: m.nombre, colores: [hsl(0.1, 0.1, 0.5), hsl(0.08, 0.12, 0.6), hsl(0.1, 0.1, 0.68), hsl(0.1, 0.05, 0.8)], radioAngular: clamp(0.012 + rng.range(0, 0.03), 0.008, 0.08), fase: rng.range(0, TAU), incl: rng.range(-0.3, 0.3), periodo: m.periodoDias || 20, seed: m.nombre || makeWord(rng, 2, 2) });
  }
  if (src.luna && !cielo.lunas.length) cielo.lunas.push({ nombre: 'Luna', colores: [hsl(0.6, 0.05, 0.55), hsl(0.6, 0.05, 0.65), hsl(0.6, 0.05, 0.72), hsl(0.6, 0.05, 0.85)], radioAngular: 0.03, fase: 1, incl: 0.2, periodo: 25, seed: 'luna' });

  // Flora, rocas, fauna, partículas
  const norm = (arr) => (Array.isArray(arr) ? arr.map((x) => sinNorm(x)).filter(Boolean) : null);
  const habit = Number.isFinite(meta.habitabilidad) ? meta.habitabilidad : null;
  let vidaF = habit != null ? clamp(habit / 85, 0, 1.1) : A.vida;
  if (esLuna) vidaF = Math.min(vidaF, 0.12);
  if (Number.isFinite(sup?.vida)) vidaF = clamp(sup.vida, 0, 1.2);
  const flora = { tipos: norm(sup?.flora) || A.flora.slice(), densidad: A.floraDens * (habit != null ? clamp(0.35 + habit / 80, 0.2, 1.15) : 1) };
  if (flora.tipos.includes('ninguna')) { flora.tipos = []; flora.densidad = 0; }
  if (sup?.flora && flora.tipos.length && !flora.densidad) flora.densidad = 0.7;
  if (esLuna) { flora.tipos = arqSup === 'volcan' ? [] : ['liquenes']; flora.densidad = 0.08; }
  const rocas = { tipos: norm(sup?.rocas) || A.rocas.slice(), densidad: A.rocaDens * (0.7 + (sup?.rugosidad ?? 0.5) * 0.6) };
  const fauna = { tipos: norm(sup?.fauna) || A.fauna.slice(), vida: vidaF };
  if (fauna.tipos.includes('ninguna')) { fauna.tipos = []; fauna.vida = 0; }
  const particulas = norm(sup?.particulas) || A.part.slice();
  const clima = norm(sup?.clima) || [];
  if (cielo.rayos) clima.push('rayos');
  if (temperatura < -5 && !particulas.includes('nieve') && rng.chance(0.5) && densAtmo > 0.2) particulas.push('nieve');

  // Biolum. y cristales
  const textoFlora = [...flora.tipos, ...rocas.tipos, ...(sup?.biomas || []).map(sinNorm)].join(' ');
  let biolum = { hongos: 0.9, pantano: 0.6, cristal: 0.8, vergel: 0.35, oceano: 0.4, archipielago: 0.35, tundra: 0.2, desierto: 0.25 }[arqSup] ?? 0.1;
  if (/biolum|luminis|brill|fosfor/.test(textoFlora + ' ' + sinNorm(textoTipo))) biolum = Math.max(biolum, 0.85);
  if (sup?.emisivo?.intensidad) biolum = Math.max(biolum, clamp(sup.emisivo.intensidad, 0, 1));

  const relieve = clamp(sup?.relieve ?? A.relieve * rng.range(0.8, 1.2), 0.05, 1);
  const rug = clamp(sup?.rugosidad ?? A.rug * rng.range(0.85, 1.15), 0.05, 1);

  // Colores de la vegetación: a veces a juego con el suelo, a veces de otro mundo
  const hT = colorHSL(tierra[1]);
  const estiloV = rng.weighted([['natural', 4], ['vecino', 2.5], ['opuesto', 1.6], ['raro', 2.4]]);
  const hV = estiloV === 'natural' ? hT.h + rng.range(-0.03, 0.03) : estiloV === 'vecino' ? hT.h + rng.pick([-0.13, 0.13, -0.18, 0.18]) : estiloV === 'opuesto' ? hT.h + 0.5 + rng.range(-0.06, 0.06) : rng.pick([0.78, 0.86, 0.95, 0.02, 0.5, 0.56, 0.12, 0.33]);
  const sV = clamp(Math.max(hT.s, 0.32) * rng.range(1.0, 1.35), 0.3, 0.85), lV = clamp(hT.l * rng.range(0.8, 1.15), 0.16, 0.42);
  const florCol = {
    estilo: estiloV,
    hoja: [hsl(hV, sV, lV), hsl(hV + rng.range(-0.07, 0.07), sV * 0.95, lV * 1.3), hsl(hV + rng.pick([-0.12, 0.12, 0.2]), clamp(sV * 1.1, 0, 0.9), lV * 1.15)],
    tronco: hsl(rng.chance(0.7) ? rng.range(0.03, 0.10) : hV + 0.5, rng.range(0.15, 0.4), rng.range(0.13, 0.34)),
    flor: [hsl(hV + rng.range(0.3, 0.6), 0.85, 0.6), hsl(hV + rng.range(0.1, 0.9), 0.8, 0.62), hsl(rng(), 0.75, 0.7)],
    luz: emisivo ? emisivo.clone() : hsl(rng.pick([0.5, 0.46, 0.55, 0.78, 0.86, 0.32, 0.13]) + rng.range(-0.03, 0.03), 0.95, 0.58),
    luz2: hsl(rng.pick([0.9, 0.62, 0.74, 0.4, 0.08]) + rng.range(-0.03, 0.03), 0.95, 0.6),
  };

  // Latitud del sitio de aterrizaje, día y estaciones
  const latitud = rng.range(-0.95, 0.95) * (cielo.anillos ? 0.6 : 0.8);
  const inclinacion = visual?.tilt ?? rng.range(-0.4, 0.4);
  const P = {
    seed, nombre: nombreSuperficie, nombrePlaneta: nombre, designacion: meta.designacion || '', sector: meta.sector || '',
    tipoNombre, arq: arqSup, arqPlaneta: arq, origen, esLuna, plataforma, padre,
    gravedad, gravedadDesc: gravedad < 0.12 ? 'Casi ingrávido' : gravedad < 0.45 ? 'Ligera' : gravedad < 0.8 ? 'Suave' : gravedad < 1.25 ? 'Terrestre' : gravedad < 2 ? 'Intensa' : gravedad < 3.2 ? 'Aplastante' : 'Extrema',
    temperatura, radioKm, atmosferaTxt: atmTxt || (densAtmo < 0.1 ? 'casi inexistente' : densAtmo < 0.4 ? 'tenue' : densAtmo > 1.2 ? 'densa' : 'moderada'),
    densAtmo, respirable, habitabilidad: habit,
    duracionDia: clamp(Number(meta.duracionDia ?? datosInfo.duracionDia ?? rng.range(16, 40)) || 24, 2, 24 * 400), acopladoMarea: !!meta.acopladoMarea || esLuna,
    latitud, inclinacion, estacion: rng.range(0, TAU),
    pal: { tierra, mar, atmo, emisivo, hielo }, florCol,
    liquido, relieve, rug, cielo,
    niebla: { color: sup?.niebla?.color != null ? toColor(sup.niebla.color) : null, densidad: sup?.niebla?.densidad ?? A.niebla ?? 0.25 },
    luzAmbiente: sup?.luzAmbiente != null ? toColor(sup.luzAmbiente) : null,
    flora, rocas, fauna, particulas, clima, biolum,
    civilizacion: meta.civilizacion || null,
    etiquetas: meta.etiquetas || [], lore: meta.lore || info?.descripcion || src.descripcion || '',
    suelo: sup?.suelo || '', biomas: sup?.biomas || [], sonido: norm(sup?.sonido) || [], detalle: sup?.detalle || null, familia: meta.familia || '', anomalia: meta.anomaliaGravitatoria || '',
    variante: meta.extras?.Variante || '',
  };
  return P;
}

/* ---------------------------------------------------------------------
   Campo de alturas: la forma del terreno en metros (y = 0 es el nivel del
   líquido). Es la única fuente de verdad: la usan las mallas del LOD, la
   colocación de flora/fauna y las colisiones del jugador.
   --------------------------------------------------------------------- */
const ARQ_ID = { rocoso: 0, desierto: 1, oceano: 2, archipielago: 3, vergel: 4, tundra: 5, pantano: 6, volcan: 7, hielo: 8, cristal: 9, hongos: 10, nubes: 11 };

function crearCampo(P) {
  const N = crearRuido(P.seed + '|terreno');
  const NB = crearRuido(P.seed + '|bioma');
  const rng = makeRng(P.seed, 'campo');
  const arq = P.arq;
  const R = P.relieve, G = P.rug;
  const ang = rng.range(0, TAU), ca = Math.cos(ang), sa = Math.sin(ang); // dirección del viento dominante (dunas)
  const duneL = rng.range(55, 110), duneA = lerp(5, 16, R);
  const montEsc = rng.range(900, 1500), montAmp = lerp(90, 560, R);
  const colAmp = lerp(14, 70, R), colEsc = rng.range(320, 520);
  const craterDens = arq === 'rocoso' ? rng.range(0.45, 0.8) : arq === 'hielo' ? 0.15 : arq === 'cristal' ? 0.25 : 0;
  let ox = rng.range(-40000, 40000), oz = rng.range(-40000, 40000); // zona del mundo (se ajusta al elegir el sitio)
  let off = 0; // desplazamiento vertical para que el nivel del líquido sea y = 0

  function crater(x, z, celda, prof, sal) {
    const w = N.worley(x / celda, z / celda, sal, 0.9);
    if (w.id > craterDens) return 0;
    const rad = 0.18 + 0.22 * fract(w.id * 7.31);
    const r = w.d1 / rad;
    if (r > 1.7) return 0;
    const bowl = r < 1 ? r * r - 1 : 0;
    const rim = Math.exp(-((r - 1) * (r - 1)) / 0.045) * 0.32;
    const pico = celda > 300 && fract(w.id * 3.7) > 0.5 ? Math.exp(-(r * r) / 0.02) * 0.35 : 0;
    return prof * (0.4 + fract(w.id * 13.1)) * (bowl + rim + pico) * smooth(1.7, 1.2, r);
  }

  // Forma cruda por arquetipo (sin plataforma ni cuevas)
  function crudo(x, z) {
    x += ox; z += oz;
    // deformación del dominio (formas menos "ruido")
    const wx = N.n2(x * 0.0011 + 3.1, z * 0.0011 - 7.2) * 140, wz = N.n2(x * 0.0011 - 11.4, z * 0.0011 + 5.3) * 140;
    const X = x + wx, Z = z + wz;
    const C = N.fbm(X / 2600, Z / 2600, 3); // continentalidad
    const det = (N.fbm(x / 38, z / 38, 3) * 2.2 + N.n2(x / 8.5, z / 8.5) * 0.35) * G;
    let h = 0;
    switch (arq) {
      case 'oceano': case 'archipielago': {
        const isl = N.fbm(X / (arq === 'oceano' ? 1700 : 1100), Z / (arq === 'oceano' ? 1700 : 1100), 4);
        h = C * 50 + isl * (arq === 'oceano' ? 120 : 90);
        const m = N.ridged(X / montEsc, Z / montEsc, 5);
        h += Math.pow(m, 2.2) * montAmp * 0.45 * smooth(-0.1, 0.5, isl + C * 0.5);
        h += N.fbm(X / colEsc, Z / colEsc, 4) * colAmp * 0.6 + det;
        break;
      }
      case 'desierto': {
        h = C * 45 + N.fbm(X / 700, Z / 700, 4) * 34 * R;
        const u = x * ca + z * sa;
        const fase = u / duneL * Math.PI + N.n2(x / 260, z / 260) * 2.4 + N.n2(x / 90, z / 90) * 0.5;
        const duna = Math.pow(1 - Math.abs(Math.sin(fase)), 1.4);
        const campoDunas = smooth(-0.25, 0.4, N.fbm(X / 1000, Z / 1000, 2));
        h += duna * duneA * campoDunas;
        const mesa = N.fbm(X / 1500 + 9, Z / 1500 - 4, 3);
        const meseta = smooth(0.22, 0.27, mesa + N.n2(x / 60, z / 60) * 0.012);
        h += meseta * lerp(30, 95, R) * (1 - campoDunas * 0.6);
        h += Math.pow(N.ridged(X / montEsc, Z / montEsc, 5), 2.5) * montAmp * 0.35 * smooth(0.2, 0.6, C);
        h += det * 0.7;
        break;
      }
      case 'volcan': {
        h = C * 70 + N.fbm(X / 650, Z / 650, 4) * 45 * R;
        const w = N.worley(X / 2100, Z / 2100, 91, 0.8);
        const r = w.d1 / 0.5;
        if (r < 1) {
          const alt = lerp(180, 520, R) * (0.5 + w.id);
          h += Math.pow(1 - r, 1.6) * alt;
          if (r < 0.09) h -= (1 - r / 0.09) * alt * 0.18;
        }
        const canal = 1 - Math.abs(N.n2(X / 330, Z / 330));
        h -= smooth(0.9, 0.985, canal) * 7;
        h += Math.pow(N.ridged(X / 260, Z / 260, 3), 3) * 9 * G + det * 1.2;
        break;
      }
      case 'hielo': {
        h = C * 60 * R + N.fbm(X / 900, Z / 900, 4) * 40 * R;
        h += Math.pow(N.ridged(X / 320, Z / 320, 4, 2, 0.5, 3), 3.5) * 32 * R;
        h += Math.pow(N.ridged(X / montEsc, Z / montEsc, 5), 2.4) * montAmp * 0.6 * smooth(0.0, 0.6, C);
        const grieta = Math.abs(N.n2(X / 140, Z / 140));
        h -= smooth(0.03, 0.0, grieta) * 6 * smooth(-0.2, 0.3, C);
        if (craterDens) h += crater(x, z, 420, 28, 5);
        h += det * 0.5;
        break;
      }
      case 'tundra': {
        h = C * 55 + N.fbm(X / 600, Z / 600, 5) * 38 * R;
        h += Math.pow(N.ridged(X / montEsc, Z / montEsc, 5), 2.3) * montAmp * 0.5 * smooth(0.15, 0.7, C);
        const pol = N.worley(x / 7, z / 7, 33, 0.8);
        h -= smooth(0.12, 0.0, pol.d2 - pol.d1) * 0.35;
        h += det * 0.7;
        break;
      }
      case 'pantano': {
        h = C * 6 + N.fbm(X / 260, Z / 260, 4) * 3.2 + N.fbm(x / 55, z / 55, 3) * 1.1;
        h += Math.max(0, N.fbm(X / 900, Z / 900, 3) - 0.25) * 60 * R;
        h += det * 0.25;
        break;
      }
      case 'nubes': {
        h = N.fbm(x / 420, z / 420, 4) * 26 + N.billow(x / 140, z / 140, 3) * 14 - 70;
        return h;
      }
      case 'rocoso': case 'cristal': {
        h = C * 90 * R + N.fbm(X / 700, Z / 700, 5) * 45 * R;
        h += Math.pow(N.ridged(X / montEsc, Z / montEsc, 6), 2.2) * montAmp * smooth(-0.1, 0.6, C);
        if (craterDens) h += crater(x, z, 900, 70, 1) + crater(x, z, 230, 16, 2) + crater(x, z, 60, 3.5, 3);
        h += det * 1.3 + Math.pow(N.ridged(x / 45, z / 45, 2), 4) * 2.5 * G;
        break;
      }
      default: { // vergel, hongos
        h = C * 70 + N.fbm(X / colEsc, Z / colEsc, 5) * colAmp;
        const m = N.ridged(X / montEsc, Z / montEsc, 6);
        h += Math.pow(m, 2.0) * montAmp * smooth(0.05, 0.65, C);
        h += det;
      }
    }
    return h;
  }

  /* --- nivel del líquido: el cuantil del terreno que queda por debajo --- */
  const liq = P.liquido;
  const fraccion = liq ? liq.nivel * ({ vergel: 0.75, hongos: 0.7, tundra: 0.6, desierto: 0.45, hielo: 0.8, volcan: 0.8, rocoso: 0.6, cristal: 0.6 }[arq] ?? 1) : 0;
  function cuantil(frac) {
    const vals = [], r = makeRng(P.seed, 'cuantil');
    for (let i = 0; i < 700; i++) { const a = r() * TAU, d = Math.sqrt(r()) * 4500; vals.push(crudo(Math.cos(a) * d, Math.sin(a) * d)); }
    vals.sort((a, b) => a - b);
    return { q: vals[Math.floor(clamp(frac, 0, 0.98) * (vals.length - 1))], min: vals[0], max: vals[vals.length - 1], med: vals[vals.length >> 1] };
  }

  /* --- sitio de aterrizaje: buscar un lugar llano, seco y con vistas --- */
  const hayLiq = !!liq && arq !== 'nubes';
  let est = cuantil(fraccion);
  off = hayLiq ? est.q : est.med;
  const H0 = (x, z) => crudo(x, z) - off;
  let mejor = null;
  {
    const r = makeRng(P.seed, 'sitio');
    for (let i = 0; i < 90; i++) {
      const a = r() * TAU, d = i === 0 ? 0 : Math.sqrt(r()) * 4200;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      const h = H0(x, z);
      const e = 9;
      const sx = H0(x + e, z) - H0(x - e, z), sz = H0(x, z + e) - H0(x, z - e);
      const pend = Math.hypot(sx, sz) / (2 * e);
      let s = -pend * 60 + r() * 2;
      const margen = liq?.tipo === 'lava' ? 6 : 2.5;
      if (hayLiq && liq.tipo !== 'hielo' && h < margen) s -= 50 + (margen - h) * 4;
      // vistas: agua cerca (pero no encima) y algo de relieve alrededor
      if (hayLiq) {
        let agua = 0;
        for (let k = 0; k < 8; k++) { const b = k / 8 * TAU; if (H0(x + Math.cos(b) * 260, z + Math.sin(b) * 260) < 0) agua++; }
        s += agua > 0 && agua < 6 ? 6 : 0;
      }
      let rel = 0;
      for (let k = 0; k < 6; k++) { const b = k / 6 * TAU; rel = Math.max(rel, H0(x + Math.cos(b) * 900, z + Math.sin(b) * 900) - h); }
      s += clamp(rel / 60, 0, 3);
      if (arq === 'pantano') s -= Math.abs(h - 1.2) * 3;
      if (!mejor || s > mejor.s) mejor = { s, x, z, h };
    }
  }
  ox += mejor.x; oz += mejor.z;
  const H1 = (x, z) => crudo(x, z) - off;
  est = { min: est.min - off, max: est.max - off };

  /* --- plataforma de aterrizaje en el origen --- */
  const padR = 34;
  let padY = H1(0, 0);
  const margenPad = liq?.tipo === 'lava' ? 7 : 2.6;
  const islaExtra = hayLiq && liq.tipo !== 'hielo' && padY < margenPad ? margenPad - padY + 0.4 : 0;
  if (arq === 'nubes') padY = 0;
  else padY = Math.max(padY, hayLiq && liq.tipo !== 'hielo' ? margenPad : -1e9);
  // promedio de la zona para que la plataforma no quede en un pozo ni en un pico
  if (arq !== 'nubes') {
    let acc = 0, n = 0;
    for (let k = 0; k < 12; k++) { const b = k / 12 * TAU; acc += H1(Math.cos(b) * padR, Math.sin(b) * padR) + islaExtra; n++; }
    padY = Math.max(padY, lerp(padY, acc / n, 0.5));
  }

  const cuevas = []; // las añade el módulo de cuevas: { corredor: { x0,z0,dx,dz,largo,ancho,suelo0,suelo1 } }

  function altura(x, z) {
    if (arq === 'nubes') return crudo(x, z);
    let h = H1(x, z);
    const d = Math.hypot(x, z);
    if (islaExtra > 0) h += islaExtra * (1 - smooth(padR, padR + 380, d));
    if (d < padR + 60) h = lerp(padY, h, smooth(padR + 4, padR + 60, d));
    for (let i = 0; i < cuevas.length; i++) {
      const c = cuevas[i].corredor; if (!c) continue;
      const rx = x - c.x0, rz = z - c.z0;
      const u = rx * c.dx + rz * c.dz, v = -rx * c.dz + rz * c.dx;
      if (u < -c.largo - 8 || u > 1.5 || Math.abs(v) > c.ancho + 8) continue;
      const k = clamp((u + c.largo) / c.largo, 0, 1);
      const suelo = lerp(c.suelo1, c.suelo0, k);
      const wv = smooth(c.ancho + 6, c.ancho, Math.abs(v)) * smooth(-c.largo - 8, -c.largo + 2, u);
      if (h > suelo) h = lerp(h, suelo, wv);
    }
    return h;
  }

  /** Atributos de bioma: x humedad, y variante, z rasgo del arquetipo, w cueva cercana. */
  function bio(x, z, out) {
    const X = x + ox, Z = z + oz;
    out[0] = clamp(0.5 + 0.62 * NB.fbm(X / 850, Z / 850, 3), 0, 1);
    out[1] = clamp(0.5 + 0.6 * NB.n2(X / 150, Z / 150), 0, 1);
    let f = 0;
    if (arq === 'desierto') f = smooth(-0.42, -0.5, N.fbm((X + N.n2(X * 0.0011 + 3.1, Z * 0.0011 - 7.2) * 140) / 2600, (Z + N.n2(X * 0.0011 - 11.4, Z * 0.0011 + 5.3) * 140) / 2600, 3));
    else if (arq === 'vergel' || arq === 'hongos' || arq === 'oceano' || arq === 'archipielago') f = smooth(0.35, 0.65, NB.n2(X / 70 + 4, Z / 70 - 2));
    else if (arq === 'volcan') f = smooth(0.92, 0.99, 1 - Math.abs(N.n2(X / 330, Z / 330)));
    else f = smooth(0.3, 0.7, NB.n2(X / 90, Z / 90));
    out[2] = f;
    out[3] = 0;
    for (let i = 0; i < cuevas.length; i++) { const c = cuevas[i]; if (Math.hypot(x - c.cx, z - c.cz) < c.radio) { out[3] = 1; break; } }
    return out;
  }

  // altura exacta de la malla más fina (rejilla de `paso` m, diagonal (i,j)-(i+1,j+1))
  let pasoFino = 0.5;
  const cacheCelda = { i: 1e9, j: 1e9, h00: 0, h10: 0, h01: 0, h11: 0 };
  function suelo(x, z) {
    const p = pasoFino;
    const i = Math.floor(x / p), j = Math.floor(z / p);
    const c = cacheCelda;
    if (c.i !== i || c.j !== j) {
      c.i = i; c.j = j;
      c.h00 = altura(i * p, j * p); c.h10 = altura((i + 1) * p, j * p);
      c.h01 = altura(i * p, (j + 1) * p); c.h11 = altura((i + 1) * p, (j + 1) * p);
    }
    const u = x / p - i, v = z / p - j;
    return u > v ? c.h00 + u * (c.h10 - c.h00) + v * (c.h11 - c.h10) : c.h00 + u * (c.h11 - c.h01) + v * (c.h01 - c.h00);
  }
  function invalidarCache() { cacheCelda.i = 1e9; }
  function normal(x, z, out, e = 0.6) {
    const hx = altura(x + e, z) - altura(x - e, z), hz = altura(x, z + e) - altura(x, z - e);
    out.set(-hx / (2 * e), 1, -hz / (2 * e)).normalize();
    return out;
  }
  function pendiente(x, z, e = 1.2) {
    const hx = altura(x + e, z) - altura(x - e, z), hz = altura(x, z + e) - altura(x, z - e);
    return Math.hypot(hx, hz) / (2 * e);
  }

  // nivel de nieve: depende de la temperatura y del relieve
  const rango = Math.max(60, est.max - Math.max(0, est.min));
  const nieve = arq === 'hielo' ? -1e4 : arq === 'nubes' ? 1e5 : P.temperatura < -25 ? -1e4 : P.temperatura < -5 ? rango * 0.2 : P.temperatura > 35 ? 1e5 : lerp(rango * 0.35, rango * 1.2, smooth(-5, 30, P.temperatura));

  return {
    arq, arqId: ARQ_ID[arq] ?? 0, altura, bio, suelo, normal, pendiente, invalidarCache,
    get pasoFino() { return pasoFino; }, set pasoFino(v) { pasoFino = v; invalidarCache(); },
    nivelLiquido: hayLiq ? 0 : (arq === 'nubes' ? -1e5 : -1e5), liquido: hayLiq ? liq : null,
    hMin: est.min, hMax: est.max, nieve,
    pad: { x: 0, z: 0, y: padY, r: padR }, cuevas, viento: { x: ca, z: sa },
    ruido: N, ruidoBioma: NB, offset: () => ({ ox, oz }),
  };
}

/* ---------------------------------------------------------------------
   Atmósfera compartida: uniforms comunes, color del cielo, perspectiva
   aérea (niebla con altura) y curvatura del planeta. Todos los materiales
   de la escena pasan por `parchear()` para que el horizonte, el cielo y
   el terreno lejano se fundan con los mismos colores, y para que la
   linterna del casco y las luces de plantas y cristales bañen todo.
   --------------------------------------------------------------------- */
const MAX_PUNTOS = 6;
function crearUniformsComunes() {
  return {
    uT: { value: 0 },
    uSunDir: { value: V3(0.3, 0.6, -0.5).normalize() },
    uSunCol: { value: new THREE.Color(1, 1, 1) },
    uZenith: { value: new THREE.Color(0.2, 0.35, 0.8) },
    uHorizon: { value: new THREE.Color(0.7, 0.75, 0.9) },
    uSunGlow: { value: new THREE.Color(1, 0.9, 0.7) },
    uSunset: { value: new THREE.Color(0, 0, 0) },
    uFogDens: { value: 0.00012 },
    uFogFall: { value: 0.0015 },
    uFogBase: { value: 0 },
    uFogCueva: { value: new THREE.Vector4(0, 0, 0, 0) }, // color + densidad del polvo dentro de una cueva
    uViewDist: { value: 6000 },
    uCurv: { value: 1 / (2 * 800000) },
    uNight: { value: 0 },
    uDia: { value: 1 },
    uWind: { value: new THREE.Vector2(1, 0) },
    uWindK: { value: 0.5 },
    uPie: { value: V3(0, -1e4, 0) },
    uLampOn: { value: 0 },
    uLampPos: { value: V3() },
    uLampDir: { value: V3(0, 0, -1) },
    uLampCol: { value: new THREE.Color(1, 0.95, 0.85) },
    uTexN: { value: null },
    uCloudOff: { value: new THREE.Vector2() },
    uCloudH: { value: 1500 },
    uCloudCov: { value: 0 },
    uSombraNube: { value: 0 },
    uPtN: { value: 0 },
    uPtPos: { value: Array.from({ length: MAX_PUNTOS }, () => new THREE.Vector4(0, -1e5, 0, 1)) },
    uPtCol: { value: Array.from({ length: MAX_PUNTOS }, () => new THREE.Color(0, 0, 0)) },
  };
}

const GLSL_ATMO = /* glsl */`
uniform vec3 uSunDir;
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uSunGlow;
uniform vec3 uSunset;
uniform float uFogDens;
uniform float uFogFall;
uniform float uFogBase;
uniform vec4 uFogCueva;
uniform float uViewDist;
uniform float uNight;
vec3 spSky(vec3 dir){
  float h=dir.y;
  float hz=max(h,0.0);
  vec3 c=mix(uHorizon,uZenith,pow(hz,0.42));
  c=mix(c,uHorizon*0.82,clamp(-h*3.0,0.0,1.0));
  float mu=max(dot(dir,uSunDir),0.0);
  c+=uSunGlow*(pow(mu,5.0)*0.10+pow(mu,36.0)*0.16+pow(mu,420.0)*0.5);
  c+=uSunset*exp(-abs(h)*5.0)*pow(mu*0.5+0.5,3.5);
  return c;
}
float spFog(vec3 wp,out vec3 dir){
  vec3 v=wp-cameraPosition;
  float d=length(v);
  dir=v/max(d,1e-4);
  float b=uFogFall;
  float k=dir.y*b;
  float integ=abs(k)<1e-5?d:(1.0-exp(-d*k))/k;
  float oy=cameraPosition.y-uFogBase;
  float f=1.0-exp(-uFogDens*exp(-clamp(oy*b,-3.0,20.0))*integ);
  f=max(f,smoothstep(uViewDist*0.55,uViewDist*0.98,d));
  return clamp(f,0.0,1.0);
}
vec3 spAtmo(vec3 col,vec3 wp){
  vec3 dir;
  float f=spFog(wp,dir);
  col=mix(col,spSky(dir),f);
  if(uFogCueva.w>0.0)col=mix(col,uFogCueva.rgb,1.0-exp(-uFogCueva.w*distance(wp,cameraPosition)));
  return col;
}
`;

// Linterna del casco y luces puntuales baratas (plantas luminosas, cristales, balizas de la plataforma).
const GLSL_LAMPARA = /* glsl */`
uniform float uLampOn;
uniform vec3 uLampPos;
uniform vec3 uLampDir;
uniform vec3 uLampCol;
uniform int uPtN;
uniform vec4 uPtPos[${MAX_PUNTOS}];
uniform vec3 uPtCol[${MAX_PUNTOS}];
vec3 spLampara(vec3 wp,vec3 n,vec3 albedo){
  vec3 s=vec3(0.0);
  if(uLampOn>0.01){
    vec3 l=uLampPos-wp;
    float d=length(l); l/=max(d,1e-3);
    float ca=dot(-l,uLampDir);
    float cone=smoothstep(0.80,0.97,ca)*0.85+smoothstep(0.35,0.95,ca)*0.15;
    float att=1.0/(1.0+0.035*d*d);
    s+=uLampCol*uLampOn*cone*att*(max(dot(n,l),0.0)*0.85+0.15)*1.7;
  }
  for(int i=0;i<${MAX_PUNTOS};i++){
    if(i>=uPtN)break;
    vec3 l=uPtPos[i].xyz-wp;
    float r=uPtPos[i].w;
    float d2=dot(l,l);
    float f=clamp(1.0-d2/(r*r),0.0,1.0);
    if(f>0.0)s+=uPtCol[i]*f*f*(max(dot(n,l*inversesqrt(max(d2,1e-3))),0.0)*0.7+0.3)/(1.0+d2*0.12);
  }
  return s*albedo;
}
`;

// Sombra de las nubes sobre el paisaje (la misma densidad que se ve en el cielo).
const GLSL_SOMBRA_NUBE = /* glsl */`
uniform sampler2D uTexN;
uniform vec2 uCloudOff;
uniform float uCloudH;
uniform float uCloudCov;
uniform float uSombraNube;
float spSombraNube(vec3 wp){
  if(uSombraNube<0.01)return 1.0;
  vec2 p=(wp.xz-cameraPosition.xz+uSunDir.xz/max(uSunDir.y,0.15)*max(uCloudH-wp.y,60.0))*0.000105+uCloudOff;
  vec4 a=texture2D(uTexN,p);
  float n=a.r*0.56+a.g*0.30+texture2D(uTexN,p*4.7+0.31).g*0.14;
  float th=mix(0.80,0.40,uCloudCov);
  return 1.0-smoothstep(th-0.03,th+0.17,n)*uSombraNube;
}
`;

// Curvatura: cuanto más lejos de la cámara, más baja el suelo (horizonte de planeta).
const GLSL_CURVA_PARS = /* glsl */`
uniform float uCurv;
uniform float uT;
varying vec3 vSpWorld;
`;
const GLSL_PROJECT = /* glsl */`
vec4 spW=vec4(transformed,1.0);
#ifdef USE_INSTANCING
  spW=instanceMatrix*spW;
#endif
spW=modelMatrix*spW;
SP_WORLD_HOOK
vec2 spD=spW.xz-cameraPosition.xz;
spW.y-=dot(spD,spD)*uCurv;
vSpWorld=spW.xyz;
vec4 mvPosition=viewMatrix*spW;
gl_Position=projectionMatrix*mvPosition;
`;

/**
 * Parchea un material de Three para que use la atmósfera, la curvatura y las luces propias.
 * o = { uniforms, vertPars, vertNormal, vertBegin, mundo, vertFin, fragPars, color, rough, normal, emis, luz, final, sinLampara }
 * `clave` identifica el programa: tiene que ser única para cada parche distinto.
 */
function parchear(mat, U, clave, o = {}) {
  mat.fog = false;
  mat.onBeforeCompile = (sh) => {
    for (const k in U) sh.uniforms[k] = U[k];
    if (o.uniforms) for (const k in o.uniforms) sh.uniforms[k] = o.uniforms[k];
    let vs = sh.vertexShader, fs = sh.fragmentShader;
    vs = vs.replace('#include <common>', '#include <common>\n' + GLSL_CURVA_PARS + (o.vertPars || ''));
    vs = vs.replace('#include <project_vertex>', GLSL_PROJECT.replace('SP_WORLD_HOOK', o.mundo || ''));
    if (o.vertBegin) vs = vs.replace('#include <begin_vertex>', o.vertBegin);
    if (o.vertNormal) vs = vs.replace('#include <beginnormal_vertex>', o.vertNormal);
    if (o.vertFin) vs = vs.replace('#include <fog_vertex>', '#include <fog_vertex>\n' + o.vertFin);
    fs = fs.replace('#include <common>', '#include <common>\nvarying vec3 vSpWorld;\nuniform float uT;\nuniform float uDia;\n' + (o.ruido ? GLSL_RUIDO : '') + GLSL_ATMO + GLSL_SOMBRA_NUBE + GLSL_LAMPARA + (o.fragPars || ''));
    if (o.color) fs = fs.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.color);
    if (o.rough) fs = fs.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + o.rough);
    if (o.normal) fs = fs.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + o.normal);
    if (o.emis) fs = fs.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + o.emis);
    let luz = 'reflectedLight.directDiffuse*=spSombraNube(vSpWorld);reflectedLight.directSpecular*=spSombraNube(vSpWorld);\n' + (o.luz || '');
    if (!o.sinLampara) luz += '\nreflectedLight.directDiffuse+=spLampara(vSpWorld,inverseTransformDirection(normal,viewMatrix),diffuseColor.rgb);';
    fs = fs.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + luz);
    fs = fs.replace('#include <opaque_fragment>', (o.final || '') + '\noutgoingLight=spAtmo(outgoingLight,vSpWorld);\n#include <opaque_fragment>');
    sh.vertexShader = vs; sh.fragmentShader = fs;
    mat.userData.shader = sh;
  };
  mat.customProgramCacheKey = () => 'sp-' + clave;
  return mat;
}

/** Material de profundidad con la misma deformación de vértices (para que las sombras se animen igual). */
function profundidad(U, clave, o = {}) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = (sh) => {
    for (const k in U) sh.uniforms[k] = U[k];
    if (o.uniforms) for (const k in o.uniforms) sh.uniforms[k] = o.uniforms[k];
    let vs = sh.vertexShader;
    vs = vs.replace('#include <common>', '#include <common>\n' + GLSL_CURVA_PARS + (o.vertPars || ''));
    if (o.vertBegin) vs = vs.replace('#include <begin_vertex>', (o.vertNormal ? 'vec3 objectNormal=normal;\n' : '') + o.vertBegin);
    vs = vs.replace('#include <project_vertex>', GLSL_PROJECT.replace('SP_WORLD_HOOK', o.mundo || '').replace('spW.y-=dot(spD,spD)*uCurv;', '').replace('vec2 spD=spW.xz-cameraPosition.xz;', ''));
    sh.vertexShader = vs;
  };
  m.customProgramCacheKey = () => 'spd-' + clave;
  return m;
}

/* ---------------------------------------------------------------------
   Texturas procedurales horneadas en la GPU al aterrizar: ruido repetible
   (nubes, grietas, macrovariación), detalle del suelo y de la roca según
   el material del planeta, oleaje y la nebulosa del cielo nocturno. Con
   mipmaps, así que de lejos no centellean, y salen de la semilla.
   --------------------------------------------------------------------- */
const HORNO_VERT = 'varying vec2 vUv;\nvoid main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}';
const GLSL_TILE = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform float uSal;
float tH(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)+uSal); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 tH2(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)+uSal); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
vec2 tG(vec2 c){ float a=tH(c)*6.2831853; return vec2(cos(a),sin(a)); }
float tN(vec2 p,vec2 per){
  vec2 i=floor(p),f=fract(p); vec2 u=f*f*f*(f*(f*6.0-15.0)+10.0);
  vec2 a=mod(i,per),b=mod(i+1.0,per);
  float n00=dot(tG(a),f),n10=dot(tG(vec2(b.x,a.y)),f-vec2(1.0,0.0)),n01=dot(tG(vec2(a.x,b.y)),f-vec2(0.0,1.0)),n11=dot(tG(b),f-vec2(1.0));
  return mix(mix(n00,n10,u.x),mix(n01,n11,u.x),u.y)*1.5;
}
float tF2(vec2 uv,vec2 f,int oct){ float a=0.5,s=0.0,n=0.0; for(int i=0;i<8;i++){ if(i>=oct)break; s+=a*tN(uv*f,f); n+=a; f*=2.0; a*=0.5; } return s/n; }
float tF(vec2 uv,float f,int oct){ return tF2(uv,vec2(f),oct); }
vec3 tW(vec2 uv,float f,float jit){
  vec2 p=uv*f; vec2 i=floor(p),fr=fract(p); float d1=9.0,d2=9.0,id=0.0;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)); vec2 c=mod(i+g,f); vec2 o=0.5+(tH2(c)-0.5)*jit; vec2 r=g+o-fr; float d=dot(r,r); if(d<d1){d2=d1;d1=d;id=tH(c+7.7);}else if(d<d2)d2=d; }
  return vec3(sqrt(d1),sqrt(d2),id);
}
`;

const RUIDO_FRAG = GLSL_TILE + /* glsl */`
void main(){
  vec2 uv=vUv;
  float r=tF(uv,4.0,6)*0.62+0.5;
  float w=(1.0-tW(uv,6.0,0.95).x)*0.58+(1.0-tW(uv,12.0,0.95).x)*0.28+(1.0-tW(uv,24.0,0.95).x)*0.14;
  vec2 q=uv+vec2(tF(uv+0.31,5.0,4),tF(uv+0.77,5.0,4))*0.05;
  vec3 v=tW(q,7.0,0.95);
  float cr=1.0-smoothstep(0.0,0.10,v.y-v.x);
  vec3 v2=tW(q+0.13,19.0,0.95);
  cr=max(cr,(1.0-smoothstep(0.0,0.12,v2.y-v2.x))*0.5*smoothstep(0.35,0.75,r));
  float h=tF(uv+0.5,16.0,5)*0.62+0.5;
  gl_FragColor=clamp(vec4(r,w,cr,h),0.0,1.0);
}`;

// Detalle de materiales: alt(uv) = (altura, tono). Salida: normal.xz, altura, tono.
const MATERIAL_FRAG = GLSL_TILE + /* glsl */`
uniform int uModo;
uniform float uFuerza;
uniform float uTam;
float domo(vec3 w,float a,float b,float dens){ float s=a+b*fract(w.z*7.31); return step(1.0-dens,w.z)*sqrt(max(0.0,1.0-(w.x*w.x)/(s*s))); }
vec2 alt(vec2 uv){
  float f1=tF(uv,5.0,6)*0.5+0.5;
  float gr=tF(uv,72.0,3)*0.5+0.5;
  if(uModo==0){ // tierra con guijarros
    vec2 q=uv+vec2(tN(uv*9.0,vec2(9.0)),tN(uv*9.0+4.0,vec2(9.0)))*0.006;
    vec3 a=tW(q,15.0,0.9),b=tW(q+0.21,38.0,0.9),c=tW(uv,90.0,0.9);
    float p=domo(a,0.16,0.2,0.34),p2=domo(b,0.18,0.2,0.5),p3=domo(c,0.2,0.2,0.6);
    float h=f1*0.34+gr*0.10+max(p*0.42,max(p2*0.2,p3*0.08));
    float t=0.36+0.26*f1+0.14*gr+p*(fract(a.z*13.7)-0.35)*0.5+p2*(1.0-p)*(fract(b.z*13.7)-0.4)*0.4;
    return vec2(h,t);
  }
  if(uModo==1){ // arena con rizos
    float wv=tF(uv,3.0,4);
    float ph=fract((uv.y+wv*0.055)*23.0);
    float rz=ph<0.68?ph/0.68:(1.0-ph)/0.32; rz=rz*rz*(3.0-2.0*rz);
    float am=smoothstep(-0.35,0.45,tF(uv+0.37,3.0,3));
    return vec2(rz*(0.12+0.34*am)+gr*0.07+f1*0.22,0.40+0.12*rz*am+0.18*(gr-0.5)+0.12*f1);
  }
  if(uModo==2){ // nieve y escarcha
    float s=tF2(uv,vec2(3.0,9.0),5)*0.5+0.5;
    float c=pow(tH(floor(uv*512.0)),24.0);
    return vec2(s*0.42+f1*0.2+gr*0.05,0.46+0.12*s+c*0.35);
  }
  if(uModo==3){ // musgo y hierba corta
    vec3 a=tW(uv+tF(uv,8.0,3)*0.02,46.0,1.0),b=tW(uv+0.4,95.0,1.0);
    float m=(1.0-a.x)*0.6+(1.0-b.x)*0.4;
    float cl=tF(uv,7.0,4)*0.5+0.5;
    return vec2(m*0.5+cl*0.4,0.16+0.42*m+0.22*cl+0.12*(a.z-0.5));
  }
  if(uModo==4){ // costra volcánica
    vec2 q=uv+vec2(tF(uv,4.0,4),tF(uv+0.5,4.0,4))*0.05;
    vec3 a=tW(q,8.0,0.95),b=tW(uv,34.0,0.95);
    float e=smoothstep(0.0,0.16,a.y-a.x);
    float po=1.0-domo(b,0.12,0.22,0.55);
    float rg=pow(1.0-abs(tF(q,9.0,5)),2.0);
    return vec2(e*(0.26+0.22*a.z)+rg*0.26+po*0.14+gr*0.06,(0.24+0.2*rg+0.16*gr+0.16*a.z)*mix(0.45,1.0,e));
  }
  if(uModo==5){ // regolito con microcráteres
    float h=f1*0.3+gr*0.08,t=0.42+0.16*f1+0.12*(gr-0.5);
    for(int i=0;i<3;i++){
      float fi=float(i); float fr=fi<0.5?6.0:fi<1.5?15.0:37.0;
      vec3 a=tW(uv+0.17*fi,fr,0.9); float s=0.16+0.2*fract(a.z*5.7); float r=a.x/s;
      float on=step(0.45,a.z);
      float cr=(r<1.0?r*r-1.0:0.0)+exp(-(r-1.0)*(r-1.0)*18.0)*0.4;
      h+=on*cr*(0.17-0.045*fi); t+=on*exp(-(r-1.0)*(r-1.0)*12.0)*0.06;
    }
    vec3 c=tW(uv+0.63,48.0,0.9); float p=domo(c,0.14,0.2,0.22);
    return vec2(h+p*0.12+0.18,t+p*(fract(c.z*17.0)-0.5)*0.3);
  }
  if(uModo==6){ // roca fracturada con estratos
    vec2 q=uv+vec2(tF(uv,3.0,4),tF(uv+0.5,3.0,4))*0.06;
    float r=pow(1.0-abs(tF(q,4.0,6)),2.2);
    float st=tF2(vec2(uv.x,uv.y+tF(uv,2.0,3)*0.05),vec2(2.0,13.0),4)*0.5+0.5;
    vec3 a=tW(vec2(q.x,q.y),6.0,0.95),b=tW(q+0.3,17.0,0.95);
    float e=smoothstep(0.0,0.07,a.y-a.x),e2=smoothstep(0.0,0.09,b.y-b.x);
    float h=r*0.28+st*0.3+a.z*0.2+b.z*0.08+gr*0.05;
    return vec2(h*mix(0.5,1.0,e)*mix(0.8,1.0,e2),(0.2+0.26*r+0.3*st+0.1*gr+0.1*(a.z-0.5))*mix(0.45,1.0,e)*mix(0.75,1.0,e2));
  }
  if(uModo==7){ // oleaje
    float h=0.0;
    h+=tF2(uv,vec2(4.0,7.0),4)*0.5; h+=tF2(uv+0.37,vec2(9.0,6.0),4)*0.35;
    float c=1.0-abs(tF2(uv+0.71,vec2(6.0,11.0),4)); h+=c*c*0.35;
    return vec2(h*0.5+0.5,c);
  }
  if(uModo==8){ // barro y charcos
    float m=smoothstep(0.36,0.62,tF(uv,6.0,5)*0.5+0.5);
    vec3 a=tW(uv+tF(uv,5.0,3)*0.03,11.0,1.0);
    return vec2(m*0.45+(1.0-a.x)*0.12*m+gr*0.04*m,0.22+0.34*m+0.08*gr);
  }
  if(uModo==9){ // placas técnicas
    vec2 g=uv*8.0; vec2 c=floor(g); float k=tH(c);
    if(k>0.55){ g=uv*vec2(8.0,16.0); c=floor(g)+31.0; } else if(k>0.3){ g=uv*vec2(16.0,8.0); c=floor(g)+57.0; }
    vec2 f=abs(fract(g)-0.5); float b=smoothstep(0.5,0.455,max(f.x,f.y)); float id=tH(c);
    vec2 r=abs(f-0.40); float rv=smoothstep(0.035,0.02,length(r));
    float ln=step(0.72,id)*step(0.5,fract(uv.x*64.0))*step(max(f.x,f.y),0.36);
    return vec2(b*(0.35+0.35*id)+rv*0.12*b-ln*0.12,(0.3+0.34*id)*mix(0.35,1.0,b)+0.1*(gr-0.5)-ln*0.12);
  }
  if(uModo==10){ // facetas de cristal
    vec3 a=tW(uv,7.0,1.0),b=tW(uv+0.41,16.0,1.0);
    vec2 d=vec2(cos(a.z*6.283),sin(a.z*6.283)),d2=vec2(cos(b.z*6.283),sin(b.z*6.283));
    float h=a.x*0.7+a.z*0.5+b.x*0.16+b.z*0.1; float e=smoothstep(0.0,0.05,a.y-a.x);
    return vec2(h*mix(0.8,1.0,e),0.24+0.42*a.z+0.18*b.z+(1.0-e)*0.25);
  }
  if(uModo==11){ // copos de nube
    float w=(1.0-tW(uv,5.0,1.0).x)*0.6+(1.0-tW(uv,11.0,1.0).x)*0.3+(1.0-tW(uv,23.0,1.0).x)*0.12;
    return vec2(w*0.8,0.3+0.3*w);
  }
  if(uModo==12){ // baldosas y bloques
    vec2 g=uv*8.0; vec2 c=floor(g); vec2 f=abs(fract(g)-0.5); float b=smoothstep(0.5,0.44,max(f.x,f.y));
    float pr=mod(c.x+c.y,2.0);
    return vec2(b*(0.4+0.12*tH(c)),mix(0.3,mix(0.34,0.66,pr)+0.06*(tH(c)-0.5),b)+0.04*(gr-0.5));
  }
  // 13: hielo con vetas
  vec2 q=uv+vec2(tF(uv,3.0,4),tF(uv+0.5,3.0,4))*0.07;
  vec3 a=tW(q,5.0,0.95),b=tW(q+0.2,13.0,0.95);
  float e=1.0-smoothstep(0.0,0.045,a.y-a.x),e2=1.0-smoothstep(0.0,0.05,b.y-b.x);
  return vec2(f1*0.4+0.25-e*0.16-e2*0.06+gr*0.03,0.46+0.2*f1-e*0.2+e2*0.08);
}
void main(){
  float e=1.0/uTam;
  vec2 c=alt(vUv);
  float hx=alt(vUv+vec2(e,0.0)).x-alt(vUv-vec2(e,0.0)).x;
  float hy=alt(vUv+vec2(0.0,e)).x-alt(vUv-vec2(0.0,e)).x;
  vec3 n=normalize(vec3(-hx*uFuerza/(2.0*e),1.0,-hy*uFuerza/(2.0*e)));
  gl_FragColor=vec4(n.x*0.5+0.5,n.z*0.5+0.5,clamp(c.x,0.0,1.0),clamp(c.y,0.0,1.0));
}`;

const NEBULOSA_FRAG = /* glsl */`
precision highp float;
varying vec2 vUv;
uniform int uCara;
uniform float uSal;
uniform vec3 uGalN;
uniform vec3 uGalC;
uniform vec3 uNc[5];
uniform vec3 uNubeA;
uniform vec3 uNubeB;
float h3(vec3 p){ p=fract(p*vec3(0.1031,0.1030,0.0973)+uSal); p+=dot(p,p.yxz+33.33); return fract((p.x+p.y)*p.z); }
float n3(vec3 p){ vec3 i=floor(p),f=fract(p); f=f*f*f*(f*(f*6.0-15.0)+10.0);
  return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z); }
float f3(vec3 p,int o){ float a=0.5,s=0.0,n=0.0; for(int i=0;i<7;i++){ if(i>=o)break; s+=a*n3(p); n+=a; p=p*2.03+vec3(7.1,3.7,5.3); a*=0.52; } return s/n; }
vec3 dirCara(vec2 uv){ vec2 s=uv*2.0-1.0;
  if(uCara==0)return vec3(1.0,-s.y,-s.x); if(uCara==1)return vec3(-1.0,-s.y,s.x);
  if(uCara==2)return vec3(s.x,1.0,s.y); if(uCara==3)return vec3(s.x,-1.0,-s.y);
  if(uCara==4)return vec3(s.x,-s.y,1.0); return vec3(-s.x,-s.y,-1.0); }
void main(){
  vec3 d=normalize(dirCara(vUv));
  vec3 w=vec3(f3(d*2.1+3.0,5),f3(d*2.1+11.0,5),f3(d*2.1+19.0,5))-0.5;
  float b=dot(d,uGalN)+w.x*0.34;
  float nuc=pow(max(dot(d,uGalC),0.0),3.0);
  float n1=f3(d*3.2+w*1.6+5.0,6);
  float n2=f3(d*6.5+w*2.4+31.0,6);
  float banda=exp(-b*b*(11.0-5.0*nuc));
  float cuerpo=banda*(0.18+1.15*smoothstep(0.30,0.78,n1))*(0.55+0.9*nuc);
  float polvo=smoothstep(0.48,0.70,f3(d*4.6+w*2.2+53.0,6))*exp(-b*b*30.0);
  vec3 c=mix(uNc[0],uNc[1],smoothstep(0.25,0.72,n2))*cuerpo;
  c+=uNc[2]*pow(banda,3.0)*(0.25+nuc)*0.7*smoothstep(0.35,0.7,n1);
  c*=1.0-polvo*0.86;
  // dos nebulosas sueltas, con filamentos
  float r1=max(dot(d,uNubeA)+w.y*0.42,0.0),r2=max(dot(d,uNubeB)+w.z*0.42,0.0);
  float fil=pow(1.0-abs(f3(d*5.2+w*3.0+71.0,6)*2.0-1.0),3.0);
  c+=uNc[3]*smoothstep(0.80,1.05,r1)*(0.25+1.3*fil)*0.75;
  c+=uNc[4]*smoothstep(0.86,1.08,r2)*(0.25+1.3*fil)*0.7;
  // polvo de estrellas sin resolver
  vec3 g=floor(d*190.0); float s=h3(g+3.0);
  vec3 cf=fract(d*190.0)-0.5; float pt=smoothstep(0.42,0.05,length(cf));
  c+=vec3(0.85,0.85,1.0)*pt*step(0.955-0.05*banda,s)*(0.10+0.5*banda)*(1.0-polvo*0.8)*fract(s*91.7);
  gl_FragColor=vec4(sqrt(clamp(c*0.55,0.0,1.0)),1.0);
}`;

function crearHorno(renderer) {
  const esc = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
  quad.frustumCulled = false; esc.add(quad);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() || 1);
  const objetivos = [];
  function conEstado(fn) {
    const rt = renderer.getRenderTarget(), xr = renderer.xr.enabled, ac = renderer.autoClear, sm = renderer.shadowMap.autoUpdate;
    renderer.xr.enabled = false; renderer.autoClear = true; renderer.shadowMap.autoUpdate = false;
    try { fn(); } finally { renderer.setRenderTarget(rt); renderer.xr.enabled = xr; renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sm; }
  }
  function plana(frag, uniforms, tam, extra = {}) {
    const rt = new THREE.WebGLRenderTarget(tam, tam, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, colorSpace: THREE.NoColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso, depthBuffer: false, ...extra });
    const m = new THREE.ShaderMaterial({ vertexShader: HORNO_VERT, fragmentShader: frag, uniforms, depthTest: false, depthWrite: false });
    quad.material = m;
    conEstado(() => { renderer.setRenderTarget(rt); renderer.render(esc, cam); });
    m.dispose(); objetivos.push(rt);
    return rt.texture;
  }
  function cubo(frag, uniforms, tam) {
    const rt = new THREE.WebGLCubeRenderTarget(tam, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, colorSpace: THREE.NoColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    const m = new THREE.ShaderMaterial({ vertexShader: HORNO_VERT, fragmentShader: frag, uniforms: { ...uniforms, uCara: { value: 0 } }, depthTest: false, depthWrite: false });
    quad.material = m;
    conEstado(() => { for (let i = 0; i < 6; i++) { m.uniforms.uCara.value = i; m.uniformsNeedUpdate = true; rt.texture.generateMipmaps = i === 5; renderer.setRenderTarget(rt, i); renderer.render(esc, cam); } });
    m.dispose(); objetivos.push(rt);
    return rt.texture;
  }
  return { plana, cubo, dispose() { quad.geometry.dispose(); for (const o of objetivos) o.dispose(); objetivos.length = 0; } };
}

// Material del suelo y de la roca según el planeta (modo del horno, tamaño del mosaico en metros, relieve en metros).
const MODO_SUELO = {
  tierra: { m: 0, t: 2.8, a: 0.05 }, arena: { m: 1, t: 3.4, a: 0.05 }, nieve: { m: 2, t: 4.2, a: 0.06 }, musgo: { m: 3, t: 2.0, a: 0.035 },
  ceniza: { m: 4, t: 3.6, a: 0.09 }, regolito: { m: 5, t: 3.4, a: 0.07 }, roca: { m: 6, t: 7.0, a: 0.5 }, barro: { m: 8, t: 3.2, a: 0.05 },
  placas: { m: 9, t: 6.0, a: 0.05 }, facetas: { m: 10, t: 4.5, a: 0.22 }, nubes: { m: 11, t: 30, a: 3 }, baldosas: { m: 12, t: 8.0, a: 0.06 }, hielo: { m: 13, t: 6.0, a: 0.12 },
};
function materialSuelo(P) {
  const t = sinNorm([P.suelo, ...(P.biomas || [])].join(' '));
  if (/tablero|pixel|baldos|bloque|casilla|voxel|mosaic/.test(t)) return 'baldosas';
  if (/metal|placa|acero|panel|ciudad|urban|circuit|maquin|engran|tecno|asfalt|hormig|casco|chapa/.test(t)) return 'placas';
  if (/crist|gema|diamant|cuarzo|vidri|espejo|vitral|prisma|geoda|facet|obsidian/.test(t)) return 'facetas';
  if (/arena|duna|salar|\bsal\b/.test(t)) return 'arena';
  if (/nieve|escarcha|helad|hielo|glaciar/.test(t)) return 'nieve';
  if (/lava|basalt|ceniza|volc|escoria|brasa|magma/.test(t)) return 'ceniza';
  if (/barro|lodo|fango|turba|cienag|limo|pantan/.test(t)) return 'barro';
  if (/hierba|musgo|prado|micel|bosque|selva|follaje|raiz|hoja|pradera|jardin/.test(t)) return 'musgo';
  if (/regolit|polvo|crater/.test(t)) return 'regolito';
  return { rocoso: P.densAtmo < 0.35 ? 'regolito' : 'tierra', desierto: 'arena', oceano: 'musgo', archipielago: 'musgo', vergel: 'musgo', tundra: 'tierra', pantano: 'barro', volcan: 'ceniza', hielo: 'nieve', cristal: 'facetas', hongos: 'musgo', nubes: 'nubes' }[P.arq] || 'tierra';
}
function materialRoca(P, suelo) {
  if (suelo === 'placas' || suelo === 'baldosas') return suelo;
  if (suelo === 'facetas' || P.arq === 'cristal') return 'facetas';
  if (P.arq === 'hielo') return 'hielo';
  if (P.arq === 'nubes') return 'nubes';
  return 'roca';
}

function hornearTexturas(renderer, P, Q) {
  const horno = crearHorno(renderer);
  const rng = makeRng(P.seed, 'texturas');
  const T = Q.texturas || 1024;
  const sal = () => ({ value: rng() });
  const suelo = materialSuelo(P), roca = materialRoca(P, suelo);
  const mat = (nombre) => {
    const D = MODO_SUELO[nombre];
    return horno.plana(MATERIAL_FRAG, { uSal: sal(), uModo: { value: D.m }, uFuerza: { value: D.a / D.t }, uTam: { value: T } }, T);
  };
  const ruido = horno.plana(RUIDO_FRAG, { uSal: sal() }, Math.min(512, T));
  const tSuelo = mat(suelo), tRoca = mat(roca);
  const agua = !P.liquido || P.liquido.tipo === 'lava' ? null : P.liquido.tipo === 'hielo' ? mat('hielo') : horno.plana(MATERIAL_FRAG, { uSal: sal(), uModo: { value: 7 }, uFuerza: { value: 0.09 }, uTam: { value: Math.min(512, T) } }, Math.min(512, T));
  // nebulosa: colores por semilla, siempre vivos
  const h = rng.pick([0.74, 0.78, 0.83, 0.62, 0.9, 0.52, 0.02]) + rng.range(-0.03, 0.03);
  const dir = () => V3(rng.range(-1, 1), rng.range(-0.2, 1), rng.range(-1, 1)).normalize();
  const galN = V3(rng.range(-1, 1), rng.range(-0.25, 0.55), rng.range(-1, 1)).normalize();
  const galC = V3(rng.range(-1, 1), rng.range(0.1, 0.8), rng.range(-1, 1)); galC.addScaledVector(galN, -galC.dot(galN)).normalize();
  const nebulosa = horno.cubo(NEBULOSA_FRAG, {
    uSal: sal(), uGalN: { value: galN }, uGalC: { value: galC },
    uNc: { value: [hsl(h, 0.7, 0.34), hsl(h + rng.range(-0.2, 0.2), 0.75, 0.55), hsl(rng.range(0.02, 0.12), 0.8, 0.62), hsl(h + rng.range(0.25, 0.45), 0.85, 0.5), hsl(h - rng.range(0.12, 0.3), 0.85, 0.52)] },
    uNubeA: { value: dir() }, uNubeB: { value: dir() },
  }, Math.min(Q.nebulosa || 512, 1024));
  return { horno, ruido, suelo: tSuelo, roca: tRoca, agua, nebulosa, galN, nombreSuelo: suelo, nombreRoca: roca, tamSuelo: MODO_SUELO[suelo].t, tamRoca: MODO_SUELO[roca].t, dispose() { horno.dispose(); } };
}

/* ---------------------------------------------------------------------
   Mapa local: textura flotante con la altura y el bioma alrededor de la
   cámara (direccionamiento toroidal, solo se calculan las filas nuevas).
   La usan la hierba, la orilla del agua y las partículas, así que cada
   brizna nace justo en el triángulo que se ve.
   --------------------------------------------------------------------- */
const GLSL_MAPA = /* glsl */`
uniform highp sampler2D uMapa;
uniform vec4 uMapaP; // paso, lado, centro x, centro z
vec4 spMapaT(ivec2 c){ int n=int(uMapaP.y); return texelFetch(uMapa,ivec2(((c.x%n)+n)%n,((c.y%n)+n)%n),0); }
vec4 spMapa(vec2 p){
  vec2 g=p/uMapaP.x; vec2 i=floor(g),f=g-i; ivec2 c=ivec2(i);
  vec4 a=spMapaT(c),d=spMapaT(c+ivec2(1,1));
  if(f.x>f.y){ vec4 b=spMapaT(c+ivec2(1,0)); return a+f.x*(b-a)+f.y*(d-b); }
  vec4 e=spMapaT(c+ivec2(0,1)); return a+f.x*(d-e)+f.y*(e-a);
}
float spMapaBorde(vec2 p){ vec2 d=abs(p-uMapaP.zw); float r=uMapaP.x*uMapaP.y*0.5; return smoothstep(r*0.97,r*0.80,max(d.x,d.y)); }
`;

function crearMapaLocal(campo, n = 256) {
  const paso = campo.pasoFino;
  const data = new Float32Array(n * n * 4);
  for (let i = 0; i < n * n; i++) data[i * 4] = -1e4;
  const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.FloatType);
  tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
  const uP = { value: new THREE.Vector4(paso, n, 0, 0) };
  const uT = { value: tex };
  const mitad = n / 2;
  let ci = null, cj = null;
  const cola = []; // filas y columnas pendientes: { t: 'c'|'f', k }
  const b = [0, 0, 0, 0];
  const mod = (a) => ((a % n) + n) % n;
  function celda(i, j) {
    const x = i * paso, z = j * paso, o = (mod(j) * n + mod(i)) * 4;
    campo.bio(x, z, b);
    data[o] = campo.altura(x, z); data[o + 1] = b[0]; data[o + 2] = b[1]; data[o + 3] = b[3] > 0.5 ? -1 : b[2];
  }
  function update(cam, ms = 1.5) {
    const ni = Math.round(cam.x / paso), nj = Math.round(cam.z / paso);
    if (ci === null || Math.abs(ni - ci) > mitad || Math.abs(nj - cj) > mitad) {
      ci = ni; cj = nj; cola.length = 0;
      // de dentro afuera, para que lo cercano esté listo antes
      for (let r = 0; r < mitad; r++) { cola.push({ f: cj + r }); cola.push({ f: cj - r - 1 }); }
    } else {
      while (ci < ni) { ci++; cola.push({ c: ci + mitad - 1 }); }
      while (ci > ni) { ci--; cola.push({ c: ci - mitad }); }
      while (cj < nj) { cj++; cola.push({ f: cj + mitad - 1 }); }
      while (cj > nj) { cj--; cola.push({ f: cj - mitad }); }
    }
    if (cola.length) {
      const t0 = now(); let hechas = 0;
      while (cola.length) {
        const q = cola.shift();
        if (q.f !== undefined) { if (q.f >= cj - mitad && q.f < cj + mitad) for (let i = ci - mitad; i < ci + mitad; i++) celda(i, q.f); }
        else if (q.c >= ci - mitad && q.c < ci + mitad) for (let j = cj - mitad; j < cj + mitad; j++) celda(q.c, j);
        hechas++;
        if (now() - t0 > ms) break;
      }
      if (hechas) tex.needsUpdate = true;
    }
    uP.value.set(paso, n, ci * paso, cj * paso);
    return cola.length;
  }
  return { uniforms: { uMapa: uT, uMapaP: uP }, update, radio: mitad * paso, dispose() { tex.dispose(); }, get pendientes() { return cola.length; } };
}

/* ---------------------------------------------------------------------
   Terreno con LOD: quadtree de trozos (chunks) alineados a una rejilla
   global. Cada trozo lleva la altura del nivel padre por vértice y se
   "geomorfa" con la distancia, así que no hay saltos al cambiar de nivel.
   Faldones en los bordes tapan cualquier grieta residual. La generación
   va repartida entre fotogramas con un presupuesto de milisegundos.
   --------------------------------------------------------------------- */
// Color base de la tierra: lo comparten el terreno y la hierba, para que se fundan.
const GLSL_TIERRA = /* glsl */`
uniform float uSea;
uniform int uLiqTipo;
uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3;
uniform float uHMin; uniform float uHMax; uniform float uVeg;
vec3 spRamp4(vec3 a,vec3 b,vec3 c,vec3 d,float t){
  t=clamp(t,0.0,1.0);
  if(t<0.333)return mix(a,b,t*3.0);
  if(t<0.666)return mix(b,c,(t-0.333)*3.0);
  return mix(c,d,(t-0.666)*3.0);
}
vec3 spTierra(float h,vec4 bio,float nA){
  float base=uLiqTipo>0?max(uSea,uHMin):uHMin;
  float t=clamp((h-base)/max(uHMax-base,20.0),0.0,1.0);
  t=clamp(pow(t,0.8)+nA*0.16+(bio.y-0.5)*0.14,0.0,1.0);
  vec3 land=spRamp4(uC0,uC1,uC2,uC3,t);
  return mix(land,mix(uC0,uC1,0.55)*(0.88+0.24*bio.y),clamp((bio.x-0.42)*0.8*uVeg,0.0,0.6));
}
`;
const TERRENO_FRAG_PARS = GLSL_TIERRA + /* glsl */`
varying float vSpH;
varying vec3 vSpN;
varying vec4 vSpBio;
varying float vSpAO;
uniform sampler2D uTexS; uniform sampler2D uTexR;
uniform vec4 uEsc; // repeticiones por metro del suelo y de la roca, umbral de roca, nitidez
uniform vec3 uRoca; uniform vec3 uArena; uniform vec3 uNieve; uniform vec3 uMar0; uniform vec3 uMar1; uniform vec3 uBosque;
uniform vec3 uEmis; uniform float uEmisK; uniform float uBiolum;
uniform float uSnow; uniform int uArq; uniform float uRug;
uniform vec2 uLejos; // distancia a la que las plantas pasan a ser color
uniform vec4 uCapA[6]; uniform vec4 uCapB[6]; uniform int uNumCap;
vec3 spNW;
float spRoughK;
vec3 spEmisT;
`;

const TERRENO_COLOR = /* glsl */`
{
  // agujeros de las bocas de cueva (solo trozos marcados)
  if(vSpBio.w>0.5){
    vec3 P=vec3(vSpWorld.x,vSpH,vSpWorld.z);
    for(int i=0;i<6;i++){
      if(i>=uNumCap)break;
      vec3 a=uCapA[i].xyz,b=uCapB[i].xyz;
      vec3 ab=b-a;
      float tt=clamp(dot(P-a,ab)/dot(ab,ab),0.0,1.0);
      vec3 c=a+ab*tt;
      float r=uCapA[i].w;
      float suelo=mix(a.y,b.y,tt)-uCapB[i].w;
      if(distance(P,c)<r&&P.y>suelo+0.2)discard;
    }
  }
  vec2 q=vSpWorld.xz;
  vec3 wn=normalize(vSpN);
  float camD=distance(cameraPosition,vSpWorld);
  vec4 m1=texture2D(uTexN,q*0.00113+0.13);
  vec4 m2=texture2D(uTexN,q*0.0079+0.37);
  vec4 m3=texture2D(uTexN,q*0.063);
  float nA=m1.r*2.0-1.0,nB=m2.r*2.0-1.0,nC=m3.a*2.0-1.0;
  // detalle del suelo a dos escalas (la segunda girada, para que no se note la repetición)
  vec2 q2=mat2(0.83,-0.557,0.557,0.83)*q;
  vec4 s1=texture2D(uTexS,q*uEsc.x+nB*0.05);
  vec4 s2=texture2D(uTexS,q2*uEsc.x*0.143+0.5);
  // roca proyectada en las paredes
  vec3 aw=abs(wn);
  float wx=smoothstep(0.38,0.62,aw.x/(aw.x+aw.z+1e-3));
  vec2 ux=vec2(vSpWorld.z,vSpH),uz=vec2(vSpWorld.x,vSpH);
  vec4 r1=mix(texture2D(uTexR,uz*uEsc.y),texture2D(uTexR,ux*uEsc.y+0.41),wx);
  vec4 r2=mix(texture2D(uTexR,uz*uEsc.y*0.127+0.2),texture2D(uTexR,ux*uEsc.y*0.127+0.7),wx);
  float slope=1.0-clamp(wn.y,0.0,1.0);
  float rockK=smoothstep(uEsc.z,uEsc.z+0.15,slope+nB*0.05+(r2.b-0.5)*0.16-(s2.b-0.4)*0.08);
  vec3 land=spTierra(vSpH,vSpBio,nA);
  float tono=1.0+(s1.a-0.45)*1.15+(s2.a-0.45)*(0.25+0.6*uEsc.w);
  land*=max(tono,0.12)*(0.90+0.20*m2.g+0.12*nC);
  vec3 rock=uRoca*max(0.30,1.0+(r1.a-0.45)*1.2+(r2.a-0.45)*1.5)*(0.88+0.24*m2.g);
  rock=mix(rock,rock*land/max(dot(land,vec3(0.333)),0.05)*0.9,0.22);
  vec3 col=mix(land,rock,rockK);
  spRoughK=0.93;
  spEmisT=vec3(0.0);
  // normales de detalle en el mundo
  vec2 t1=s1.rg*2.0-1.0,t2=(s2.rg*2.0-1.0)*mat2(0.83,0.557,-0.557,0.83);
  vec3 nS=normalize(wn+vec3(t1.x,0.0,t1.y)*0.95+vec3(t2.x,0.0,t2.y)*uEsc.w);
  vec2 rt=(r1.rg*2.0-1.0)*0.85+(r2.rg*2.0-1.0)*0.9;
  vec3 nR=normalize(wn+mix(vec3(rt.x,rt.y,0.0),vec3(0.0,rt.y,rt.x),wx));
  spNW=normalize(mix(nS,nR,rockK));
  float cav=mix(mix(0.62,1.08,smoothstep(0.05,0.55,s1.b)),mix(0.55,1.1,smoothstep(0.05,0.6,r1.b)),rockK);
  // rasgos de cada arquetipo
  if(uArq==1){ // desierto: salares agrietados
    float sal=vSpBio.z*(1.0-rockK);
    col=mix(col,vec3(0.90,0.87,0.83)*(0.92-0.5*smoothstep(0.35,0.95,texture2D(uTexN,q*0.045).b)),sal*0.88);
  } else if(uArq==7){ // volcánico: grietas incandescentes por zonas y calor cerca de la lava
    float zona=smoothstep(0.02,0.42,nA+nB*0.35);
    float g1=smoothstep(0.32,0.95,texture2D(uTexN,q*0.021+vec2(nB*0.05)).b);
    float g2=smoothstep(0.45,1.0,texture2D(uTexN,q*0.083+0.2).b)*smoothstep(260.0,30.0,camD);
    float g=max(g1,g2*0.6)*zona*(1.0-rockK*0.7);
    float cerca=uLiqTipo==2?smoothstep(uSea+5.5,uSea+0.1,vSpH+nB*1.5):0.0;
    g=max(g,cerca*smoothstep(0.25,0.8,texture2D(uTexN,q*0.055+0.6).b+cerca*0.35));
    float lat=0.75+0.25*sin(uT*0.9+nC*5.0+nA*9.0);
    spEmisT=uEmis*g*g*(0.75+0.9*uNight)*uEmisK*lat*mix(0.35,1.0,smoothstep(1800.0,200.0,camD));
    col=mix(col,col*0.3,g);
    col=mix(col,vec3(0.72,0.60,0.20)*tono,smoothstep(0.55,0.8,m2.a+nA*0.2)*0.28*(1.0-g)); // azufre
  } else if(uArq==8){ // helado: vetas azules y reflejos fríos
    float cr=smoothstep(0.35,1.0,texture2D(uTexN,q*0.017+0.3).b)*(1.0-rockK);
    col=mix(col,mix(uMar1,uNieve,0.25)*0.62,cr*0.6);
    spRoughK=mix(0.62,0.30,cr);
  } else if(uArq==5){ // tundra: escarcha a manchas
    col=mix(col,uNieve*(0.75+0.5*s1.a),smoothstep(0.52,0.72,m2.g*0.6+m1.r*0.5+vSpBio.z*0.12-(s1.b-0.4)*0.2)*0.8*(1.0-rockK));
  } else if(uArq==9){ // cristal: vetas luminosas
    float v=smoothstep(0.4,1.0,texture2D(uTexN,q*0.026+0.7).b);
    spEmisT=uEmis*v*(0.12+0.75*uNight)*uEmisK*smoothstep(0.35,0.75,m1.g+nB*0.3);
    spRoughK=mix(0.5,0.25,rockK);
  } else if(uArq==4||uArq==10||uArq==2||uArq==3){ // vergel, hongos, islas: manchas de flores a lo lejos
    float fl=vSpBio.z*(1.0-rockK)*smoothstep(0.5,0.75,m3.a+nB*0.2);
    col=mix(col,mix(uArena,uEmis,0.55)*tono,fl*0.30);
    col=mix(col,uBosque*(0.55+0.95*m3.g)*(0.8+0.5*m2.a),smoothstep(uLejos.x,uLejos.y,camD)*smoothstep(0.44,0.62,vSpBio.x)*(1.0-rockK)*uVeg*0.72);
  } else if(uArq==6){ // pantano: charcos y musgo húmedo
    float ch=smoothstep(0.42,0.22,s1.b*0.5+s2.b*0.5+(vSpH-uSea)*0.10);
    col*=mix(1.0,0.45,ch); spRoughK=mix(0.9,0.14,ch);
    spNW=normalize(mix(spNW,wn,ch));
  } else if(uArq==11){ // mar de nubes
    col=mix(uC2,uC3,clamp(nA*0.5+0.5+slope,0.0,1.0))*(0.8+0.4*s2.b);
  }
  // bioluminiscencia: motas y venas en el suelo de noche, solo cerca
  if(uBiolum>0.05&&uArq!=11){
    float m=smoothstep(0.62,0.80,m3.a+0.12*vSpBio.x)*smoothstep(0.45,0.7,s1.b);
    float ven=smoothstep(0.45,1.0,texture2D(uTexN,q*0.031+0.11).b)*smoothstep(0.42,0.62,vSpBio.x);
    spEmisT+=mix(uEmis,uC3,0.25)*(m*0.55+ven*0.35)*(1.0-rockK)*uBiolum*uNight*smoothstep(220.0,25.0,camD);
  }
  // playa, espuma y arena mojada
  if(uLiqTipo==1||uLiqTipo==4){
    float b=1.0-smoothstep(uSea+0.5+nB*0.6,uSea+2.1+nB*1.2,vSpH+(s1.b-0.4)*0.5);
    col=mix(col,uArena*(0.62+0.85*s1.a),b*(1.0-rockK*0.75));
    float ola=sin(uT*0.55+q.x*0.035+q.y*0.028+nB*3.0);
    float linea=uSea+0.10+0.16*ola;
    float mojado=1.0-smoothstep(linea-0.05,linea+0.40,vSpH);
    col*=1.0-mojado*0.42;
    spRoughK=mix(spRoughK,0.18,mojado);
    spNW=normalize(mix(spNW,wn,mojado*0.6));
    float esp=smoothstep(0.17,0.0,abs(vSpH-linea))*smoothstep(0.30,0.62,m3.g+0.35*texture2D(uTexN,q*0.21+uT*0.01).a);
    if(uLiqTipo==1)col=mix(col,vec3(0.95),esp*0.75*(1.0-rockK)*smoothstep(500.0,60.0,camD));
  }
  // nieve: se acumula en lo alto y en lo llano, y rellena los huecos de la textura
  float sn=smoothstep(uSnow-16.0,uSnow+8.0,vSpH+nA*30.0+(s2.b-0.4)*10.0)*(1.0-smoothstep(0.30,0.46,slope+(r2.b-0.5)*0.15));
  col=mix(col,uNieve*(0.80+0.30*s1.a+0.08*nC),sn);
  spNW=normalize(mix(spNW,normalize(wn+vec3(t2.x,0.0,t2.y)*0.5),sn*0.8));
  cav=mix(cav,1.0,sn*0.8);
  spRoughK=mix(spRoughK,0.62,sn);
  // bajo el líquido: absorción y cáusticas
  if((uLiqTipo==1||uLiqTipo==4)&&vSpH<uSea){
    float dep=uSea-vSpH;
    float c1=texture2D(uTexN,q*0.11+vec2(uT*0.014,uT*0.009)).b,c2=texture2D(uTexN,q*0.13-vec2(uT*0.011,uT*0.015)+0.4).b;
    col=mix(col*vec3(0.72,0.90,1.0),mix(uMar1,uMar0,0.35)*0.45,1.0-exp(-dep*0.30));
    col+=uMar1*smoothstep(0.08,0.55,c1*c2*2.0+min(c1,c2))*1.1*exp(-dep*0.35)*uDia;
    spRoughK=0.6;
  }
  diffuseColor.rgb=max(col,0.0)*cav*mix(0.62,1.0,vSpAO);
}
`;

function crearMaterialTerreno(U, P, campo, perfilU) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.0 });
  parchear(mat, U, 'terreno', {
    uniforms: perfilU,
    vertPars: 'attribute vec4 aMorph;\nattribute vec3 aLod;\nattribute vec4 aBio;\nvarying float vSpH;\nvarying vec3 vSpN;\nvarying vec4 vSpBio;\nvarying float vSpAO;\nfloat spK;\n',
    vertNormal: /* glsl */`
      float spDist=distance(position,cameraPosition);
      spK=clamp((spDist-aLod.x)/max(aLod.y-aLod.x,1e-3),0.0,1.0);
      vec3 objectNormal=normalize(mix(normal,aMorph.yzw,spK));
      #ifdef USE_TANGENT
        vec3 objectTangent=vec3(tangent.xyz);
      #endif`,
    vertBegin: /* glsl */`
      vec3 transformed=vec3(position);
      transformed.y=mix(position.y,aMorph.x,spK);
      vSpH=transformed.y;
      vSpN=objectNormal;
      vSpBio=aBio;
      vSpAO=aLod.z;`,
    fragPars: TERRENO_FRAG_PARS,
    color: TERRENO_COLOR,
    rough: 'roughnessFactor=spRoughK;',
    normal: 'normal=normalize((viewMatrix*vec4(spNW,0.0)).xyz);',
    emis: 'totalEmissiveRadiance+=spEmisT;',
  });
  return mat;
}

/* --- generación de un trozo --- */
function generarTrozo(campo, x0, z0, size, res, mStart, mEnd, conBio = true) {
  const n = res + 1, B = 2, NS = n + 2 * B, step = size / res;
  const H = new Float32Array(NS * NS);
  for (let j = 0; j < NS; j++) {
    const z = z0 + (j - B) * step;
    for (let i = 0; i < NS; i++) H[j * NS + i] = campo.altura(x0 + (i - B) * step, z);
  }
  const nv = n * n, nSk = 4 * res;
  const total = nv + nSk;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), mor = new Float32Array(total * 4), lod = new Float32Array(total * 3), bio = new Float32Array(total * 4);
  const hAt = (i, j) => H[(j + B) * NS + (i + B)];
  let minY = Infinity, maxY = -Infinity;
  const tmpBio = [0, 0, 0, 0];
  const pn = new Float32Array(nv * 3); // normal del padre (paso doble)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i;
    const dx2 = hAt(i + 2, j) - hAt(i - 2, j), dz2 = hAt(i, j + 2) - hAt(i, j - 2);
    let ax = -dx2 / (4 * step), az = -dz2 / (4 * step); const l = Math.hypot(ax, 1, az);
    pn[k * 3] = ax / l; pn[k * 3 + 1] = 1 / l; pn[k * 3 + 2] = az / l;
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, x = x0 + i * step, z = z0 + j * step, y = hAt(i, j);
    pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    const dx = hAt(i + 1, j) - hAt(i - 1, j), dz = hAt(i, j + 1) - hAt(i, j - 1);
    let ax = -dx / (2 * step), az = -dz / (2 * step); const l = Math.hypot(ax, 1, az);
    nor[k * 3] = ax / l; nor[k * 3 + 1] = 1 / l; nor[k * 3 + 2] = az / l;
    // altura y normal del nivel padre (rejilla de paso doble, misma diagonal)
    const oi = i & 1, oj = j & 1;
    let mh, k1, k2;
    if (!oi && !oj) { mh = y; k1 = k; k2 = k; }
    else if (oi && !oj) { mh = (hAt(i - 1, j) + hAt(i + 1, j)) / 2; k1 = k - 1; k2 = k + 1; }
    else if (!oi && oj) { mh = (hAt(i, j - 1) + hAt(i, j + 1)) / 2; k1 = k - n; k2 = k + n; }
    else { mh = (hAt(i - 1, j - 1) + hAt(i + 1, j + 1)) / 2; k1 = k - n - 1; k2 = k + n + 1; }
    mor[k * 4] = mh;
    let mx = (pn[k1 * 3] + pn[k2 * 3]) / 2, my = (pn[k1 * 3 + 1] + pn[k2 * 3 + 1]) / 2, mz = (pn[k1 * 3 + 2] + pn[k2 * 3 + 2]) / 2;
    const ml = Math.hypot(mx, my, mz) || 1; mor[k * 4 + 1] = mx / ml; mor[k * 4 + 2] = my / ml; mor[k * 4 + 3] = mz / ml;
    // oclusión por concavidad: los valles y las grietas quedan más oscuros que las crestas
    const lap = (hAt(i - 2, j) + hAt(i + 2, j) + hAt(i, j - 2) + hAt(i, j + 2)) * 0.25 - y;
    lod[k * 3] = mStart; lod[k * 3 + 1] = mEnd; lod[k * 3 + 2] = clamp(0.92 - lap / (step * 2) * 0.9, 0, 1);
    if (conBio) campo.bio(x, z, tmpBio);
    bio[k * 4] = tmpBio[0]; bio[k * 4 + 1] = tmpBio[1]; bio[k * 4 + 2] = tmpBio[2]; bio[k * 4 + 3] = tmpBio[3];
  }
  // faldones: copia del borde hundida
  const sk = Math.max(1.2, step * 2.5);
  const borde = [];
  for (let i = 0; i < res; i++) borde.push(i);                       // z0 (j=0)
  for (let j = 0; j < res; j++) borde.push(j * n + res);             // x1
  for (let i = res; i > 0; i--) borde.push(res * n + i);             // z1
  for (let j = res; j > 0; j--) borde.push(j * n);                   // x0
  for (let b = 0; b < nSk; b++) {
    const s = borde[b], d = nv + b;
    pos[d * 3] = pos[s * 3]; pos[d * 3 + 1] = pos[s * 3 + 1] - sk; pos[d * 3 + 2] = pos[s * 3 + 2];
    for (let c = 0; c < 3; c++) nor[d * 3 + c] = nor[s * 3 + c];
    mor[d * 4] = mor[s * 4] - sk; for (let c = 1; c < 4; c++) mor[d * 4 + c] = mor[s * 4 + c];
    lod[d * 3] = mStart; lod[d * 3 + 1] = mEnd; lod[d * 3 + 2] = lod[s * 3 + 2];
    for (let c = 0; c < 4; c++) bio[d * 4 + c] = bio[s * 4 + c];
  }
  const idx = new (total > 65535 ? Uint32Array : Uint16Array)(res * res * 6 + nSk * 6);
  let t = 0;
  for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    idx[t++] = a; idx[t++] = d; idx[t++] = b;
    idx[t++] = a; idx[t++] = c; idx[t++] = d;
  }
  for (let b = 0; b < nSk; b++) {
    const s0 = borde[b], s1 = borde[(b + 1) % nSk], d0 = nv + b, d1 = nv + ((b + 1) % nSk);
    idx[t++] = s0; idx[t++] = s1; idx[t++] = d0;
    idx[t++] = s1; idx[t++] = d1; idx[t++] = d0;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aMorph', new THREE.BufferAttribute(mor, 4));
  g.setAttribute('aLod', new THREE.BufferAttribute(lod, 3));
  g.setAttribute('aBio', new THREE.BufferAttribute(bio, 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.boundingBox = new THREE.Box3(new THREE.Vector3(x0, minY - sk, z0), new THREE.Vector3(x0 + size, maxY, z0 + size));
  g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  // el radio crece con la curvatura (los trozos lejanos bajan): margen amplio para no recortarlos de más
  g.boundingSphere.radius += size * 0.15 + 30;
  return { geo: g, minY, maxY };
}

function crearTerreno(campo, mat, cfg) {
  const grupo = new THREE.Group(); grupo.name = 'sp-terreno';
  const nodos = new Map();
  const cola = new Set();
  const res = cfg.res, minSize = cfg.minSize, F = cfg.F ?? 1.6;
  const niveles = cfg.niveles;
  const rootSize = minSize * Math.pow(2, niveles);
  campo.pasoFino = minSize / res;
  let usados = 0, marca = 0, pendientes = 0, generados = 0;
  const clave = (s, ix, iz) => s + ':' + ix + ':' + iz;
  function nodo(size, ix, iz, padre) {
    const k = clave(size, ix, iz);
    let n = nodos.get(k);
    if (!n) {
      n = { k, size, ix, iz, x0: ix * size, z0: iz * size, mesh: null, minY: padre ? padre.minY : campo.hMin - 50, maxY: padre ? padre.maxY : campo.hMax + 50, uso: 0, prio: 0 };
      nodos.set(k, n);
    }
    return n;
  }
  const _c = V3();
  function distCaja(n, c) {
    const dx = Math.max(n.x0 - c.x, 0, c.x - (n.x0 + n.size));
    const dz = Math.max(n.z0 - c.z, 0, c.z - (n.z0 + n.size));
    const dy = Math.max(n.minY - c.y, 0, c.y - n.maxY);
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
  function pedir(n, d) { if (!n.mesh) { n.prio = d; cola.add(n); } }
  const visibles = [];
  function visitar(n, c) {
    const d = distCaja(n, c);
    if (d > cfg.vista) return;
    n.uso = marca;
    const partir = n.size > minSize && d < F * n.size;
    if (partir) {
      const h = n.size / 2, ix = n.ix * 2, iz = n.iz * 2;
      const hijos = [nodo(h, ix, iz, n), nodo(h, ix + 1, iz, n), nodo(h, ix, iz + 1, n), nodo(h, ix + 1, iz + 1, n)];
      if (hijos.every((x) => x.mesh)) { for (const x of hijos) visitar(x, c); return; }
      for (const x of hijos) { x.uso = marca; pedir(x, distCaja(x, c)); }
    }
    if (n.mesh) visibles.push(n); else pedir(n, d);
  }
  function construir(n) {
    const s = n.size;
    const mEnd = 2 * F * s * 0.985, mStart = mEnd * 0.72;
    const r = generarTrozo(campo, n.x0, n.z0, s, res, mStart, mEnd);
    const m = new THREE.Mesh(r.geo, mat);
    m.matrixAutoUpdate = false; m.updateMatrix();
    m.receiveShadow = true;
    m.castShadow = s <= minSize * 4;
    m.visible = false;
    m.userData.nodo = n;
    n.mesh = m; n.minY = r.minY; n.maxY = r.maxY;
    grupo.add(m);
    generados++;
  }
  let ultima = null;
  function update(c, presupuestoMs = cfg.presupuesto ?? 5) {
    marca++;
    visibles.length = 0;
    const R = Math.ceil(cfg.vista / rootSize) + 1;
    const cx = Math.floor(c.x / rootSize), cz = Math.floor(c.z / rootSize);
    for (let iz = cz - R; iz <= cz + R; iz++) for (let ix = cx - R; ix <= cx + R; ix++) visitar(nodo(rootSize, ix, iz, null), c);
    for (const ch of grupo.children) ch.visible = false;
    for (const n of visibles) n.mesh.visible = true;
    // generar por prioridad (cercanos primero; los niveles gruesos antes que sus hijos)
    pendientes = cola.size;
    let nuevos = 0;
    if (cola.size) {
      const lista = [...cola].sort((a, b) => (a.prio - b.prio) || (b.size - a.size));
      const t0 = now();
      for (const n of lista) {
        if (n.uso !== marca) { cola.delete(n); continue; }
        construir(n); cola.delete(n); nuevos++;
        if (now() - t0 > presupuestoMs) break;
      }
      pendientes = cola.size;
    }
    pendientes += nuevos;
    // liberar trozos que no se usan desde hace rato
    if (nodos.size > cfg.maxNodos) {
      const viejos = [...nodos.values()].filter((n) => n.mesh && marca - n.uso > 90).sort((a, b) => a.uso - b.uso);
      for (const n of viejos.slice(0, nodos.size - cfg.maxNodos)) { grupo.remove(n.mesh); n.mesh.geometry.dispose(); n.mesh = null; nodos.delete(n.k); }
      for (const [k, n] of nodos) if (!n.mesh && marca - n.uso > 90) nodos.delete(k);
    }
    ultima = c.clone();
    return pendientes;
  }
  function regenerarZona(x, z, radio) {
    // tras tallar cuevas: rehacer los trozos que tocan la zona
    for (const n of nodos.values()) {
      if (!n.mesh) continue;
      const dx = Math.max(n.x0 - x, 0, x - (n.x0 + n.size)), dz = Math.max(n.z0 - z, 0, z - (n.z0 + n.size));
      if (Math.hypot(dx, dz) < radio) { grupo.remove(n.mesh); n.mesh.geometry.dispose(); n.mesh = null; }
    }
  }
  function dispose() {
    for (const n of nodos.values()) if (n.mesh) n.mesh.geometry.dispose();
    nodos.clear(); cola.clear();
    grupo.clear();
  }
  return {
    grupo, update, dispose, regenerarZona,
    get pendientes() { return pendientes; }, get generados() { return generados; },
    get visibles() { return visibles.length; }, rootSize,
  };
}

/* ---------------------------------------------------------------------
   Cielo: cúpula con gradiente según la atmósfera del planeta, sol con
   corona, nubes en capa, auroras, relámpagos, vía láctea púrpura,
   anillos vistos desde dentro (con la sombra del planeta), el gigante
   gaseoso en el cielo si estamos en una de sus lunas, lunas con fases y
   estrellas que giran con la noche. Además calcula luces y niebla.
   --------------------------------------------------------------------- */
const CIELO_VERT = /* glsl */`
varying vec3 vDir;
void main(){
  vDir=normalize(position);
  vec4 p=modelViewMatrix*vec4(position,1.0);
  gl_Position=projectionMatrix*p;
  gl_Position.z=gl_Position.w*0.99999;
}`;

const GLSL_NUBES = /* glsl */`
uniform vec2 uCloudOff;
uniform float uCloudH;
uniform float uCloudCov;
float spNubeN(vec2 p){ vec4 a=texture2D(uTexN,p); vec4 b=texture2D(uTexN,p*4.7+0.31); return a.r*0.56+a.g*0.30+b.g*0.14; }
float spNubeD(float n){ float th=mix(0.80,0.40,uCloudCov); return smoothstep(th,th+0.16,n); }
`;
const CIELO_FRAG = /* glsl */`
varying vec3 vDir;
uniform float uT;
uniform vec3 uSunCol;
uniform float uSunCos;
uniform float uDensVis;
uniform float uStarK;
uniform float uNebK;
uniform samplerCube uNeb;
uniform mat3 uNebM;
uniform sampler2D uTexN;
uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
uniform float uCamY;
uniform float uCirro;
uniform float uAurora;
uniform vec3 uAuroraCol;
uniform float uFlash;
uniform vec2 uFlashDir;
uniform float uRingOn;
uniform vec3 uRingC;
uniform vec3 uRingN;
uniform float uRingIn;
uniform float uRingOut;
uniform float uRingOp;
uniform vec3 uRingA;
uniform vec3 uRingB;
uniform float uRingFreq;
uniform float uPadreOn;
uniform vec3 uPadreC;
uniform vec3 uPadreAxis;
uniform vec3 uPadreCols[6];
uniform float uPadreBands;
uniform vec3 uPadreAtmo;
uniform vec3 uPadreEmis;
uniform float uSombraOn;
${GLSL_RUIDO}
${GLSL_ATMO}
${GLSL_NUBES}
float spEsf(vec3 ro,vec3 rd,vec3 c,float r){
  vec3 oc=ro-c; float b=dot(oc,rd); float h=b*b-dot(oc,oc)+r*r;
  if(h<0.0)return -1.0; h=sqrt(h); float t=-b-h; if(t<0.0)t=-b+h; return t;
}
vec3 spRamp6(float t){
  t=clamp(t,0.0,1.0)*5.0; int i=int(floor(t)); float f=fract(t); f=f*f*(3.0-2.0*f);
  vec3 a=uPadreCols[0],b=uPadreCols[1];
  if(i==0){a=uPadreCols[0];b=uPadreCols[1];}
  else if(i==1){a=uPadreCols[1];b=uPadreCols[2];}
  else if(i==2){a=uPadreCols[2];b=uPadreCols[3];}
  else if(i==3){a=uPadreCols[3];b=uPadreCols[4];}
  else {a=uPadreCols[4];b=uPadreCols[5];}
  return mix(a,b,f);
}
void main(){
  vec3 d=normalize(vDir);
  vec3 col=spSky(d);
  float sobre=smoothstep(-0.03,0.02,d.y);
  // nebulosa y vía láctea (horneadas en un cubo que gira con la noche)
  vec3 neb=textureCube(uNeb,uNebM*d).rgb; neb*=neb;
  col+=neb*uNebK*sobre*smoothstep(-0.02,0.30,d.y+0.05);
  // sol
  float mu=dot(d,uSunDir);
  float r=acos(clamp(uSunCos,-1.0,1.0));
  float ang=acos(clamp(mu,-1.0,1.0));
  float disco=smoothstep(r*1.06,r*0.94,ang);
  float limbo=1.0-0.45*pow(clamp(ang/r,0.0,1.0),2.0);
  float corona=exp(-ang/(r*1.6))*0.50+exp(-ang/(r*5.5))*0.07;
  vec3 sol=uSunCol*(disco*limbo*16.0+corona*1.6)*sobre;
  // gigante gaseoso (si estamos en una de sus lunas)
  float tPadre=-1.0; vec4 padre=vec4(0.0);
  if(uPadreOn>0.5){
    tPadre=spEsf(vec3(0.0),d,uPadreC,1.0);
    vec3 pp=d*max(tPadre,0.0);
    vec3 n=normalize(pp-uPadreC);
    float lat=dot(n,uPadreAxis);
    vec3 e1=normalize(cross(uPadreAxis,vec3(0.31,0.12,0.94)));
    vec3 e2=cross(uPadreAxis,e1);
    float u0=atan(dot(n,e2),dot(n,e1))*0.15915494;
    float u1=fract(u0+0.5)-0.5; u0=fract(u0);
    float uu=fwidth(u0)<fwidth(u1)+1e-4?u0:u1;
    float lt=asin(clamp(lat,-1.0,1.0))*0.6366;
    float pol=sqrt(max(1.0-lat*lat,0.0));
    vec4 a1=texture2D(uTexN,vec2(uu*2.0+uT*0.0008,lt*0.9));
    vec4 a2=texture2D(uTexN,vec2(uu*3.0-uT*0.0005+a1.r*0.10,lt*2.4+a1.a*0.05));
    float la=lt+((a1.r-0.5)*0.07+(a2.r-0.5)*0.05)*pol;
    float bnd=0.5+0.5*sin(la*uPadreBands);
    float bnd2=0.5+0.5*sin(la*uPadreBands*2.37+1.7);
    float tt=clamp(bnd*0.62+bnd2*0.26+(a2.a-0.5)*0.5+0.04,0.0,1.0);
    vec3 pc=spRamp6(tt)*(0.82+0.36*a2.g);
    // tormenta ovalada
    vec2 tq=vec2(fract(uu-0.18+uT*0.0004)-0.5,lt+0.28); float td=length(tq*vec2(5.2,11.0));
    float gi=0.5+0.5*sin(td*16.0-atan(tq.y*2.0,tq.x)*2.0+a2.r*4.0);
    pc=mix(pc,mix(uPadreCols[0],uPadreCols[4],0.35+0.5*gi)*1.15,smoothstep(1.0,0.72,td)*0.85);
    float ndl=dot(n,uSunDir);
    float luz=smoothstep(-0.10,0.45,ndl)*0.95+0.025;
    vec3 c=pc*luz*uSunCol*1.15;
    c+=uPadreEmis*(1.0-smoothstep(-0.2,0.2,ndl))*(0.4+0.6*bnd)*(0.5+a2.g);
    float fres=pow(1.0-abs(dot(n,-d)),3.0);
    c+=uPadreAtmo*fres*smoothstep(-0.3,0.4,ndl)*0.8;
    if(uRingOn>0.5){ // sombra de los anillos sobre el gigante
      float den=dot(uSunDir,uRingN);
      if(abs(den)>1e-4){
        float ts=dot(uRingC-pp,uRingN)/den;
        if(ts>0.0){ float rr=length(pp+uSunDir*ts-uRingC); float bb=smoothstep(uRingIn,uRingIn+0.05,rr)*smoothstep(uRingOut,uRingOut-0.08,rr); c*=1.0-bb*uRingOp*0.6; }
      }
    }
    // borde suave
    float cosA=dot(d,normalize(uPadreC)); float sinR=1.0/length(uPadreC); float angD=acos(clamp(cosA,-1.0,1.0))-asin(clamp(sinR,0.0,1.0));
    float borde=smoothstep(0.0012,-0.0012,angD);
    padre=tPadre>0.0?vec4(c,borde):vec4(0.0);
    col+=uPadreAtmo*exp(-max(angD,0.0)*38.0)*0.10*smoothstep(-0.4,0.5,dot(normalize(d-uPadreC*dot(d,uPadreC)/dot(uPadreC,uPadreC)),uSunDir))*step(0.0,angD);
  }
  // anillos (del planeta o del gigante)
  vec4 anillo=vec4(0.0); float tAn=-1.0;
  if(uRingOn>0.5){
    float den=dot(d,uRingN);
    if(abs(den)>1e-5){
      float t=dot(uRingC,uRingN)/den;
      if(t>0.0){
        vec3 p=d*t;
        float rr=length(p-uRingC);
        if(rr>uRingIn&&rr<uRingOut){
          float x=(rr-uRingIn)/(uRingOut-uRingIn);
          float bands=0.55+0.25*sin(x*uRingFreq)+0.2*sin(x*uRingFreq*2.7+1.3)+0.22*sn2(vec2(x*60.0,0.5));
          float gaps=smoothstep(0.02,0.0,abs(x-0.62))*0.8+smoothstep(0.012,0.0,abs(x-0.33))*0.6;
          float op=clamp(bands-gaps,0.0,1.0)*uRingOp*smoothstep(0.0,0.04,x)*smoothstep(1.0,0.95,x);
          vec3 rc=mix(uRingA,uRingB,0.5+0.5*sin(x*uRingFreq*0.37));
          float lit=1.0;
          if(uSombraOn>0.5){ float ts=spEsf(p,uSunDir,uRingC,1.0); if(ts>0.0)lit=0.06; }
          float fw=pow(max(dot(d,uSunDir),0.0),6.0);
          vec3 c=rc*(lit*(0.62+0.9*fw))*uSunCol+rc*0.02;
          anillo=vec4(c,op*(0.55+0.45*max(lit,1.0-uDensVis)));
          tAn=t;
        }
      }
    }
  }
  vec3 fondo=col+sol*(1.0-padre.a);
  vec3 velo=spSky(d)*0.5*uDensVis;
  if(padre.a>0.0&&anillo.a>0.0){
    if(tAn<tPadre){ fondo=mix(mix(fondo,padre.rgb+velo,padre.a),anillo.rgb+velo,anillo.a*sobre); }
    else { fondo=mix(mix(fondo,anillo.rgb+velo,anillo.a*sobre),padre.rgb+velo,padre.a); }
  } else {
    fondo=mix(fondo,padre.rgb+velo,padre.a);
    fondo=mix(fondo,anillo.rgb+velo,anillo.a*sobre);
  }
  col=fondo;
  // auroras: cortinas plegadas con rayos verticales
  if(uAurora>0.01&&d.y>0.0){
    float hA=1.0/max(d.y+0.10,0.02);
    vec2 pa=d.xz*hA;
    vec3 ac=vec3(0.0);
    for(int i=0;i<3;i++){
      float fi=float(i);
      vec2 pq=pa*(0.42+fi*0.13)+vec2(fi*3.7,uT*0.006*(1.0+fi*0.4));
      float w=texture2D(uTexN,pq*0.16+vec2(uT*0.0011,0.0)).r;
      float cu=abs(fract(pq.y*0.55+w*1.9)-0.5)*2.0;
      float ln=pow(smoothstep(0.62,1.0,cu),2.2);
      float ry=0.45+0.75*texture2D(uTexN,vec2(pq.x*1.7+w*2.0,fi*0.31+uT*0.004)).a;
      ac+=mix(uAuroraCol,vec3(0.72,0.28,1.0),clamp(fi*0.42+(1.0-ry)*0.5,0.0,1.0))*ln*ry*(1.0-fi*0.22);
    }
    col+=ac*smoothstep(0.03,0.22,d.y)*(1.0-smoothstep(0.62,0.95,d.y)*0.7)*uAurora*0.85;
  }
  // nubes en dos capas sobre un casquete (curvas hacia el horizonte)
  if(d.y>0.0){
    float Rp=420000.0;
    float H=max(uCloudH-uCamY,60.0);
    float t=sqrt(Rp*Rp*d.y*d.y+2.0*Rp*H+H*H)-Rp*d.y;
    vec2 p=d.xz*t*0.000105+uCloudOff;
    float fw=pow(max(dot(d,uSunDir),0.0),5.0);
    vec3 lejos=spSky(d);
    if(uCirro>0.01){
      vec2 pc=vec2(p.x*0.62+p.y*0.25,p.y*2.1-p.x*0.3)*0.55+uCloudOff*0.6;
      float c=smoothstep(0.50,0.86,texture2D(uTexN,pc+(texture2D(uTexN,p*0.6).r-0.5)*0.16).a*0.65+texture2D(uTexN,p*0.33+0.4).r*0.42);
      vec3 cc=uCloudShade*1.1+uCloudLit*(0.75+1.1*fw)+uSunset*0.8;
      col=mix(col,cc,c*uCirro*smoothstep(0.02,0.25,d.y));
    }
    if(uCloudCov>0.01){
      float n=spNubeN(p);
      float dens=spNubeD(n);
      float nL=spNubeN(p+normalize(uSunDir.xz+1e-4)*0.022);
      float lit=clamp(0.62+(n-nL)*4.2-(n-0.5)*0.55,0.10,1.25);
      vec3 cc=uCloudShade*(1.15-0.45*dens)+uCloudLit*lit*(1.0+fw*1.5*(1.0-dens*0.7));
      cc+=uSunset*0.75*exp(-d.y*3.0)*lit;
      cc+=vec3(0.72,0.78,1.0)*uFlash*dens*2.6*exp(-length(d.xz-uFlashDir)*2.2);
      cc=mix(cc,lejos,clamp(1.0-exp(-t*0.000045*(0.4+uDensVis)),0.0,0.92));
      col=mix(col,cc,dens*smoothstep(0.0,0.06,d.y)*0.96);
    }
  }
  col+=vec3(0.55,0.62,1.0)*uFlash*0.12*sobre;
  gl_FragColor=vec4(max(col,0.0),1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const ESTRELLAS_VERT = /* glsl */`
attribute float aMag;
attribute vec3 aCol;
uniform float uStarK;
uniform float uT;
uniform float uTwinkle;
uniform float uPx;
uniform vec4 uTapa; // dirección y coseno del gigante gaseoso, que tapa las estrellas
uniform float uCamY;
uniform sampler2D uTexN;
varying vec3 vCol;
${GLSL_NUBES}
void main(){
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  gl_Position=projectionMatrix*mv;
  gl_Position.z=gl_Position.w*0.99998;
  vec3 wd=normalize((modelMatrix*vec4(position,0.0)).xyz);
  float alt=smoothstep(-0.02,0.14,wd.y);
  float tw=1.0+uTwinkle*0.45*sin(uT*(3.0+aMag*7.0)+position.x*0.01)*(1.0-alt*0.6);
  float b=aMag*uStarK*alt*tw*step(dot(wd,uTapa.xyz),uTapa.w);
  if(uCloudCov>0.01&&wd.y>0.0){
    float Rp=420000.0; float H=max(uCloudH-uCamY,60.0);
    float t=sqrt(Rp*Rp*wd.y*wd.y+2.0*Rp*H+H*H)-Rp*wd.y;
    b*=1.0-spNubeD(spNubeN(wd.xz*t*0.000105+uCloudOff))*0.96;
  }
  vCol=aCol*b;
  gl_PointSize=uPx*(1.0+min(aMag,2.2)*1.25);
  if(b<0.004)gl_Position=vec4(2.0,2.0,2.0,1.0);
}`;
const ESTRELLAS_FRAG = /* glsl */`
varying vec3 vCol;
void main(){
  vec2 c=gl_PointCoord-0.5;
  float d=length(c);
  float a=smoothstep(0.5,0.0,d);
  gl_FragColor=vec4(vCol*a*a*1.4,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const LUNA_VERT = /* glsl */`
varying vec3 vN;
varying vec3 vP;
varying vec3 vWD;
void main(){
  vN=normalize(mat3(modelMatrix)*normal);
  vP=position;
  vec4 w=modelMatrix*vec4(position,1.0);
  vWD=normalize(w.xyz-cameraPosition);
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const LUNA_FRAG = /* glsl */`
varying vec3 vN;
varying vec3 vP;
varying vec3 vWD;
uniform vec3 uCols[4];
uniform vec3 uSunCol;
uniform float uSeed;
uniform float uWash;
${GLSL_RUIDO}
${GLSL_ATMO}
void main(){
  vec3 n=normalize(vN);
  vec3 p=normalize(vP);
  float h=fbm2(p.xy*2.0+p.z*1.7+uSeed,5)*0.5+0.5;
  float cr=smoothstep(0.62,0.7,sn2(p.xz*6.0+uSeed))*0.25;
  vec3 c=mix(mix(uCols[0],uCols[1],h),mix(uCols[2],uCols[3],h),h)*(1.0-cr);
  float l=smoothstep(-0.05,0.25,dot(n,uSunDir));
  vec3 cielo=spSky(normalize(vWD));
  vec3 lit=c*l*uSunCol*1.1;
  vec3 col=cielo+lit*uWash;
  gl_FragColor=vec4(col,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

const NUBE_K = 0.000105; // escala horizontal de las nubes (la misma en el shader)

function crearCielo(P, U, cfg) {
  const rng = makeRng(P.seed, 'cielo');
  const grupo = new THREE.Group(); grupo.name = 'sp-cielo';
  const radio = cfg.radio, tex = cfg.tex;
  const ring = P.cielo.anillos;
  const padre = P.cielo.padre && P.esLuna ? P.cielo.padre : null;
  const padreCols = (padre?.colores || []).slice(0, 6);
  while (padreCols.length < 6) padreCols.push(padreCols[padreCols.length - 1]?.clone() || new THREE.Color(0.6, 0.5, 0.4));

  // ejes: latitud del sitio → eje de rotación del planeta en el marco local (norte = -Z, este = +X)
  const lat = P.latitud;
  const eje = V3(0, Math.sin(lat), -Math.cos(lat)).normalize();
  const nubeBase = new THREE.Vector2(rng.range(0, 50), rng.range(0, 50));
  U.uCloudCov.value = P.cielo.nubes;
  U.uCloudH.value = lerp(900, 2600, rng());

  const u = {
    uT: U.uT, uSunDir: U.uSunDir, uZenith: U.uZenith, uHorizon: U.uHorizon, uSunGlow: U.uSunGlow, uSunset: U.uSunset,
    uFogDens: U.uFogDens, uFogFall: U.uFogFall, uFogBase: U.uFogBase, uFogCueva: { value: new THREE.Vector4(0, 0, 0, 0) }, uViewDist: U.uViewDist, uNight: U.uNight,
    uTexN: U.uTexN, uCloudOff: U.uCloudOff, uCloudH: U.uCloudH, uCloudCov: U.uCloudCov,
    uNeb: { value: tex.nebulosa }, uNebM: { value: new THREE.Matrix3() }, uNebK: { value: 0 },
    uSunCol: { value: new THREE.Color(1, 1, 1) }, uSunCos: { value: Math.cos(0.0095 * P.cielo.estrella.tam) },
    uDensVis: { value: clamp(P.densAtmo, 0, 1) }, uStarK: { value: 0 },
    uCloudLit: { value: new THREE.Color() }, uCloudShade: { value: new THREE.Color() }, uCamY: { value: 0 },
    uCirro: { value: clamp(P.densAtmo * 0.8, 0, 0.6) * rng.range(0.3, 1) },
    uAurora: { value: 0 }, uAuroraCol: { value: P.cielo.colorAurora.clone() }, uFlash: { value: 0 }, uFlashDir: { value: new THREE.Vector2() },
    uRingOn: { value: 0 }, uRingC: { value: V3() }, uRingN: { value: V3(0, 1, 0) }, uRingIn: { value: 1.3 }, uRingOut: { value: 2.3 }, uRingOp: { value: 0.7 },
    uRingA: { value: new THREE.Color() }, uRingB: { value: new THREE.Color() }, uRingFreq: { value: 60 },
    uPadreOn: { value: padre ? 1 : 0 }, uPadreC: { value: V3(0, 0, -5) }, uPadreAxis: { value: V3(0, 1, 0) }, uPadreCols: { value: padreCols },
    uPadreBands: { value: padre?.bandas || 14 }, uPadreAtmo: { value: padre?.atmo?.clone() || new THREE.Color() }, uPadreEmis: { value: padre?.emisivo ? padre.emisivo.clone().multiplyScalar(0.6 * (padre.termico || 0.8)) : new THREE.Color(0, 0, 0) },
    uSombraOn: { value: 1 },
  };
  // anillos: del planeta en el que estamos, o del gigante si estamos en una luna
  const anillos = padre ? padre.anillos : ring;
  let padreDir = null;
  const tapa = new THREE.Vector4(0, 1, 0, 2);
  if (padre) {
    // el gigante cuelga fijo en el cielo (luna acoplada por marea)
    const az = rng.range(-1.1, 1.1), el = rng.range(0.24, 0.55);
    padreDir = V3(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)).normalize();
    const D = padre.distancia;
    u.uPadreC.value.copy(padreDir).multiplyScalar(D);
    u.uPadreAxis.value.set(rng.range(-0.45, 0.45), 1, rng.range(-0.3, 0.3)).normalize();
    tapa.set(padreDir.x, padreDir.y, padreDir.z, Math.cos(Math.asin(Math.min(0.999, 1 / D)) * 1.004));
  }
  if (anillos) {
    u.uRingOn.value = 1;
    u.uRingIn.value = anillos.inner || 1.4; u.uRingOut.value = anillos.outer || 2.4; u.uRingOp.value = clamp(anillos.opacity ?? 0.7, 0.15, 0.95);
    u.uRingA.value = toColor(anillos.colorA ?? 0xd8c8a8); u.uRingB.value = toColor(anillos.colorB ?? 0x8a7a6a); u.uRingFreq.value = anillos.freq || 60;
    if (padre) { u.uRingC.value.copy(u.uPadreC.value); u.uRingN.value.copy(u.uPadreAxis.value); }
    else { u.uRingC.value.set(0, -1, 0); u.uRingN.value.copy(eje); }
  }
  const mat = new THREE.ShaderMaterial({ vertexShader: CIELO_VERT, fragmentShader: CIELO_FRAG, uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: false });
  const domo = new THREE.Mesh(new THREE.SphereGeometry(radio, 48, 24), mat);
  domo.renderOrder = -1000; domo.frustumCulled = false;
  grupo.add(domo);

  // estrellas
  const nE = cfg.estrellas;
  const pos = new Float32Array(nE * 3), mag = new Float32Array(nE), cc = new Float32Array(nE * 3);
  const r2 = makeRng(P.seed, 'estrellas');
  const tmp = V3(), galN = tex.galN;
  for (let i = 0; i < nE; i++) {
    // concentración en la banda galáctica
    do { tmp.set(r2() * 2 - 1, r2() * 2 - 1, r2() * 2 - 1); } while (tmp.lengthSq() > 1 || tmp.lengthSq() < 0.01);
    tmp.normalize();
    if (r2() < 0.45) { const b = tmp.dot(galN); tmp.addScaledVector(galN, -b * 0.8).normalize(); }
    tmp.multiplyScalar(radio * 0.96);
    pos[i * 3] = tmp.x; pos[i * 3 + 1] = tmp.y; pos[i * 3 + 2] = tmp.z;
    const m = Math.pow(r2(), 9);
    mag[i] = 0.10 + 0.32 * Math.pow(r2(), 2) + m * 2.4;
    const tc = r2();
    const c = tc < 0.16 ? hsl(0.6, 0.6, 0.8) : tc < 0.28 ? hsl(0.08, 0.7, 0.75) : tc < 0.33 ? hsl(0.02, 0.8, 0.7) : tc < 0.40 ? hsl(0.78, 0.5, 0.8) : hsl(0.12, 0.15, 0.92);
    cc[i * 3] = c.r; cc[i * 3 + 1] = c.g; cc[i * 3 + 2] = c.b;
  }
  const gE = new THREE.BufferGeometry();
  gE.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  gE.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
  gE.setAttribute('aCol', new THREE.BufferAttribute(cc, 3));
  const uE = { uStarK: u.uStarK, uT: U.uT, uTwinkle: { value: clamp(P.densAtmo, 0, 1) }, uPx: { value: cfg.px || 1.6 }, uTapa: { value: tapa }, uCamY: u.uCamY, uTexN: U.uTexN, uCloudOff: U.uCloudOff, uCloudH: U.uCloudH, uCloudCov: U.uCloudCov };
  const matE = new THREE.ShaderMaterial({ vertexShader: ESTRELLAS_VERT, fragmentShader: ESTRELLAS_FRAG, uniforms: uE, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const estrellas = new THREE.Points(gE, matE);
  estrellas.frustumCulled = false; estrellas.renderOrder = -950;
  grupo.add(estrellas);

  // lunas
  const lunas = [];
  const gLuna = new THREE.SphereGeometry(1, 48, 24);
  for (const L of P.cielo.lunas) {
    const cols = L.colores.slice(0, 4);
    const um = { uSunDir: U.uSunDir, uZenith: U.uZenith, uHorizon: U.uHorizon, uSunGlow: U.uSunGlow, uSunset: U.uSunset, uFogDens: U.uFogDens, uFogFall: U.uFogFall, uFogBase: U.uFogBase, uFogCueva: u.uFogCueva, uViewDist: U.uViewDist, uNight: U.uNight, uT: U.uT,
      uCols: { value: cols }, uSunCol: u.uSunCol, uSeed: { value: hashString(String(L.seed)) % 97 }, uWash: { value: 1 } };
    const m = new THREE.Mesh(gLuna, new THREE.ShaderMaterial({ vertexShader: LUNA_VERT, fragmentShader: LUNA_FRAG, uniforms: um, depthWrite: false }));
    m.renderOrder = -900; m.frustumCulled = false;
    grupo.add(m);
    lunas.push({ L, m, um, dir: V3() });
  }

  /* --- sol, luces y colores según la hora --- */
  const sol = new THREE.DirectionalLight(0xffffff, 3);
  sol.castShadow = !!cfg.sombras;
  const extS = cfg.sombraExt || 60;
  if (sol.castShadow) {
    const sh = sol.shadow; sh.mapSize.set(cfg.sombras, cfg.sombras);
    sh.camera.left = -extS; sh.camera.right = extS; sh.camera.top = extS; sh.camera.bottom = -extS; sh.camera.near = 1; sh.camera.far = 900;
    sh.bias = -0.0005; sh.normalBias = 0.05;
  }
  const hemi = new THREE.HemisphereLight(0x8899cc, 0x332211, 0.6);
  grupo.add(sol, sol.target, hemi);

  const est = P.cielo.estrella.color.clone();
  const atmo = P.cielo.atmo.clone();
  const aH = colorHSL(atmo);
  const dens = P.densAtmo;
  const visDens = smooth(0.03, 0.55, dens);
  // colores del día: si el planeta los trae (mundos exóticos), mandan
  const zenDia = P.cielo.dia ? P.cielo.dia.clone().multiplyScalar(0.62) : hsl(aH.h, clamp(aH.s * 1.15 + 0.12, 0, 1), clamp(aH.l * 0.46, 0.12, 0.40));
  const horDia = P.cielo.horizonte ? P.cielo.horizonte.clone().multiplyScalar(0.82) : mixColor(hsl(aH.h, aH.s * 0.85, clamp(aH.l * 0.98 + 0.03, 0.42, 0.74)), new THREE.Color(0.8, 0.8, 0.82), 0.16);
  const nocheBase = P.cielo.noche ? P.cielo.noche.clone().multiplyScalar(0.8) : mixColor(hsl(0.74, 0.6, 0.030), hsl(aH.h, 0.5, 0.028), 0.35);
  // atardecer: en cielos azules/violetas, cálido; en cielos cálidos (tipo Marte), azul
  const huePuesta = aH.h > 0.4 && aH.h < 0.92 ? 0.03 + (aH.h - 0.4) * 0.12 : fract(aH.h + 0.5);
  const puesta = hsl(huePuesta, 0.85, 0.55);
  const niebla = P.niebla.color ? P.niebla.color.clone() : null;
  const sueloCol = P.pal.tierra[1].clone().multiplyScalar(0.55);
  const blanco = new THREE.Color(1, 1, 1);
  // luz de noche: la luna más clara, el gigante o el resplandor de la galaxia
  const luzGal = V3(rng.range(-0.6, 0.6), 1, rng.range(-0.7, 0.2)).normalize();
  const dirNoche = luzGal.clone();
  const colNoche = new THREE.Color(0.55, 0.60, 1.0);

  const _sd = V3(), _q = new THREE.Quaternion(), _m4 = new THREE.Matrix4(), _r = V3(), _up = V3(), _c = V3(), _luz = V3();
  const estado = { dia: 1, elev: 0, eclipse: 0, flash: 0, crep: 0, siguienteRayo: 4 + rng() * 10, exposicion: 1 };
  function direccionCuerpo(H, decl, out) {
    // H: ángulo horario (0 = mediodía). Sur en el meridiano: M = (0, cos lat, sin lat)
    const cH = Math.cos(H), sH = Math.sin(H), cD = Math.cos(decl);
    return out.set(-cD * sH, eje.y * Math.sin(decl) + Math.cos(lat) * cD * cH, eje.z * Math.sin(decl) + Math.sin(lat) * cD * cH).normalize();
  }
  function relampago(k = 1) {
    estado.flash = 0.6 + rng() * 0.6;
    const a = rng() * TAU, r = 0.35 + rng() * 0.6; u.uFlashDir.value.set(Math.cos(a) * r, Math.sin(a) * r);
    return { fuerza: k, ang: a, dist: 600 + rng() * 5200 };
  }
  function actualizar(hora, dt, cam, extra = {}) {
    // hora: 0..24 local
    const H = (hora / 24 - 0.5) * TAU;
    const decl = P.inclinacion * Math.sin(P.estacion);
    direccionCuerpo(H, decl, _sd);
    U.uSunDir.value.copy(_sd);
    const e = _sd.y;
    estado.elev = e;
    // eclipse por el gigante
    let ecl = 0;
    if (padreDir) {
      const ang = Math.acos(clamp(_sd.dot(padreDir), -1, 1));
      const rA = Math.asin(1 / padre.distancia);
      ecl = smooth(rA + 0.02, rA - 0.015, ang);
    }
    estado.eclipse = ecl;
    const dia = smooth(-0.16, 0.14, e) * (1 - ecl * 0.97);
    estado.dia = dia; U.uDia.value = dia;
    const crep = smooth(-0.24, -0.02, e) * (1 - smooth(0.04, 0.42, e)) * (1 - ecl);
    estado.crep = crep;
    U.uNight.value = Math.max(1 - smooth(-0.12, 0.08, e), ecl * 0.9);
    // cúpula
    const zen = U.uZenith.value.copy(zenDia).multiplyScalar(visDens); zen.lerpColors(nocheBase, zen.clone(), dia);
    const hor = U.uHorizon.value.copy(horDia).multiplyScalar(lerp(0.08, 1, visDens)); hor.lerpColors(nocheBase.clone().multiplyScalar(1.9).add(hsl(aH.h, 0.4, 0.018)), hor.clone(), dia);
    hor.lerp(puesta.clone().multiplyScalar(0.75), crep * 0.55 * visDens);
    zen.lerp(hsl(0.75, 0.55, 0.16), crep * 0.30 * visDens);
    if (niebla) hor.lerp(niebla.clone().multiplyScalar(lerp(0.12, 0.85, dia)), 0.45 * clamp(P.niebla.densidad, 0, 1));
    U.uSunset.value.copy(puesta).multiplyScalar(crep * 0.7 * visDens);
    // color del sol que llega al suelo (enrojece cerca del horizonte si hay atmósfera)
    const trans = mixColor(puesta, blanco, smooth(-0.02, 0.32, e));
    const solCol = est.clone().multiply(mixColor(blanco, trans, visDens));
    u.uSunCol.value.copy(solCol).multiplyScalar(1 - ecl);
    U.uSunGlow.value.copy(solCol).multiplyScalar((0.10 + 0.62 * visDens) * smooth(-0.2, 0.05, e) * (1 - ecl));
    U.uSunCol.value.copy(solCol);
    // luces: de día el sol, de noche la luna (la misma luz con sombras cambia de dueño cuando está apagada)
    const kSol = smooth(-0.04, 0.12, e) * (1 - ecl);
    let kNoche = 0;
    if (kSol < 0.004) {
      let mejor = 0.05; dirNoche.copy(luzGal);
      for (const l of lunas) { const v = Math.max(0, l.dir.y - 0.05) * l.L.radioAngular * 14 * (0.25 + 0.75 * clamp(0.5 - 0.5 * l.dir.dot(_sd), 0, 1)); if (v > mejor) { mejor = v; dirNoche.copy(l.dir); } }
      if (padreDir && mejor < 0.5) { mejor = 0.5; dirNoche.copy(padreDir); }
      kNoche = smooth(-0.04, -0.14, e - ecl) * clamp(0.28 + mejor * 0.5, 0.28, 0.75);
      dirNoche.y = Math.max(dirNoche.y, 0.22); dirNoche.normalize();
      _luz.copy(dirNoche);
      sol.color.copy(colNoche).lerp(padre ? padre.atmo : atmo, 0.28);
      sol.intensity = kNoche;
    } else {
      _luz.copy(_sd); _luz.y = Math.max(_luz.y, 0.035);
      sol.color.copy(solCol);
      sol.intensity = 3.3 * kSol;
    }
    hemi.color.copy(zen).lerp(hor, 0.55).multiplyScalar(1.25);
    if (P.luzAmbiente) hemi.color.lerp(P.luzAmbiente, 0.4 * dia);
    hemi.groundColor.copy(sueloCol).multiplyScalar(0.30 + 0.60 * dia);
    hemi.intensity = lerp(0.6, 1.35, dia) * lerp(0.42, 1, visDens) + (1 - dia) * 0.75;
    hemi.color.lerp(new THREE.Color(0.20, 0.20, 0.42), (1 - dia) * 0.75);
    if (padre) hemi.color.addScaledVector?.(padre.atmo, 0);
    // la luz sigue al jugador para las sombras, a saltos de un téxel para que no tiemblen
    _r.set(0, 1, 0).cross(_luz).normalize(); _up.copy(_luz).cross(_r).normalize();
    const texel = (2 * extS) / (cfg.sombras || 1024);
    const a = Math.round(cam.dot(_r) / texel) * texel, b = Math.round(cam.dot(_up) / texel) * texel, c = cam.dot(_luz);
    _c.set(0, 0, 0).addScaledVector(_r, a).addScaledVector(_up, b).addScaledVector(_luz, c);
    sol.position.copy(_c).addScaledVector(_luz, 420);
    sol.target.position.copy(_c);
    sol.target.updateMatrixWorld();
    // niebla
    const base = { pantano: 2.2, hongos: 1.4, oceano: 0.95, archipielago: 0.85, vergel: 0.85, tundra: 0.95, desierto: 0.85, volcan: 1.35, nubes: 0.7 }[P.arq] ?? 0.6;
    const clima = extra.niebla ?? 1;
    U.uFogDens.value = (0.00003 + 0.00019 * dens * base * (0.5 + P.niebla.densidad)) * (1 + crep * 0.7 + (1 - dia) * 0.2) * clima;
    U.uFogFall.value = P.arq === 'pantano' ? 0.02 : P.arq === 'nubes' ? 0.004 : 0.0035;
    U.uFogBase.value = extra.nivel ?? 0;
    // estrellas: de noche, o siempre si casi no hay atmósfera
    const noche = 1 - smooth(0.0, 0.5, dia * visDens + 0.03);
    u.uStarK.value = P.cielo.estrellasDeDia ? Math.max(noche, lerp(1, 0.4, dia * Math.max(visDens, 0.35))) : noche * (1 - crep * 0.3);
    u.uNebK.value = P.cielo.estrellasDeDia ? lerp(0.62, 0.16, dia) : noche * 0.62 * (1 - crep * 0.5);
    // nubes (con la posición del jugador, para que se queden en su sitio al andar)
    nubeBase.x += dt * 0.0032 * (0.4 + U.uWindK.value) * U.uWind.value.x; nubeBase.y += dt * 0.0032 * (0.4 + U.uWindK.value) * U.uWind.value.y;
    U.uCloudOff.value.set(nubeBase.x + cam.x * NUBE_K, nubeBase.y + cam.z * NUBE_K);
    U.uCloudCov.value = clamp(P.cielo.nubes + (extra.nubes ?? 0), 0, 0.95);
    U.uSombraNube.value = P.cielo.nubes > 0.04 ? 0.68 * smooth(0.05, 0.25, e) : 0;
    u.uCamY.value = cam.y;
    u.uCloudLit.value.copy(P.cielo.colorNubes).multiply(solCol).multiplyScalar(lerp(0.015, 0.82, dia));
    u.uCloudShade.value.copy(P.cielo.colorNubes).multiply(hor).multiplyScalar(lerp(0.35, 0.72, dia));
    // auroras de noche
    u.uAurora.value = P.cielo.auroras * U.uNight.value * (0.65 + 0.35 * Math.sin(U.uT.value * 0.13));
    // relámpagos
    estado.flash = Math.max(0, estado.flash - dt * 5);
    if (P.cielo.rayos > 0 && dt > 0) {
      estado.siguienteRayo -= dt;
      if (estado.siguienteRayo < 0) { estado.siguienteRayo = (3 + rng() * 14) / P.cielo.rayos; extra.onRayo?.(relampago()); }
      else if (estado.flash > 0.4 && rng() < 0.15) estado.flash *= 0.5;
    }
    u.uFlash.value = estado.flash * (P.cielo.nubes > 0.2 ? 1 : 0.3);
    if (estado.flash > 0) hemi.intensity += estado.flash * 1.6;
    // lunas: giran con el cielo
    const rot = (hora / 24) * TAU;
    for (const l of lunas) {
      const L = l.L;
      const Hl = H + L.fase + U.uT.value * TAU / (L.periodo * 60);
      direccionCuerpo(Hl, L.incl * 0.8 + decl * 0.3, l.dir);
      const d = radio * 0.82;
      l.m.position.copy(cam).addScaledVector(l.dir, d);
      l.m.scale.setScalar(Math.tan(L.radioAngular) * d);
      l.m.rotation.y = L.fase;
      l.um.uWash.value = lerp(1.0, 0.45, dia * visDens);
    }
    // estrellas y domo siguen a la cámara; las estrellas y la nebulosa giran con la noche
    domo.position.copy(cam);
    estrellas.position.copy(cam);
    _q.setFromAxisAngle(eje, -rot);
    estrellas.quaternion.copy(_q);
    u.uNebM.value.setFromMatrix4(_m4.makeRotationFromQuaternion(_q.invert()));
    // exposición recomendada: más alta de noche para que se vea por dónde se anda
    estado.exposicion = lerp(1.75, 1.0, dia) * (P.densAtmo < 0.15 ? 0.92 : 1);
    return estado;
  }
  function dispose() {
    domo.geometry.dispose(); mat.dispose(); gE.dispose(); matE.dispose(); gLuna.dispose();
    for (const l of lunas) l.m.material.dispose();
    sol.shadow?.map?.dispose?.(); sol.dispose?.(); hemi.dispose?.();
  }
  return { grupo, sol, hemi, domo, actualizar, relampago, dispose, estado, eje, uniforms: u, padreDir, lunas };
}

/* ---------------------------------------------------------------------
   Líquidos: agua (olas, reflejo del cielo, destello del sol), lava
   (corteza que se agrieta y brilla), hielo (mar helado transitable) y
   líquidos exóticos. Un disco que sigue a la cámara a nivel y = 0.
   --------------------------------------------------------------------- */
const LIQ_VERT = /* glsl */`
uniform float uCurv;
varying vec3 vW;
varying vec3 vF;
void main(){
  vec4 w=modelMatrix*vec4(position,1.0);
  vF=w.xyz;
  vec2 d=w.xz-cameraPosition.xz;
  w.y-=dot(d,d)*uCurv;
  vW=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const LIQ_FRAG = /* glsl */`
uniform float uT;
uniform int uTipo;
uniform vec3 uMar0;
uniform vec3 uMar1;
uniform vec3 uLiq;
uniform vec3 uSunCol;
uniform float uDia;
uniform vec3 uAmb;
uniform float uLuna;
uniform vec3 uLunaDir;
uniform sampler2D uTexA;
varying vec3 vW;
varying vec3 vF;
${GLSL_ATMO}
${GLSL_SOMBRA_NUBE}
${GLSL_LAMPARA}
${GLSL_MAPA}
void main(){
  vec2 p=vF.xz;
  vec3 V=normalize(cameraPosition-vW);
  float dist=distance(cameraPosition,vW);
  float borde=spMapaBorde(p);
  float hs=borde>0.0?spMapa(p).x:-60.0;
  float prof=mix(60.0,vF.y-hs,borde);
  vec3 col; float alpha=1.0;
  if(uTipo==2){ // lava: costra que se agrieta y manchas al rojo
    vec2 fl=vec2(uT*0.0021,uT*0.0013);
    vec4 a=texture2D(uTexN,p*0.0047+fl);
    vec4 b=texture2D(uTexN,p*0.0190+a.rg*0.10+fl*2.0);
    vec4 c=texture2D(uTexN,p*0.0710+b.rg*0.06-fl*3.0);
    float lat=0.8+0.2*sin(uT*0.8+a.r*21.0);
    float calor=smoothstep(0.52,0.70,a.r*0.7+b.g*0.42);
    float gr=max(smoothstep(0.25,0.95,b.b),smoothstep(0.35,1.0,c.b)*0.7);
    float g=clamp(calor*0.75+gr*(0.45+0.75*calor)+smoothstep(1.4,0.1,prof)*0.35,0.0,1.4)*lat;
    vec3 cor=vec3(0.040,0.026,0.024)*(0.5+1.1*c.a)*(uDia*uSunCol*1.2+uAmb*0.5+0.12);
    col=cor*(1.0-clamp(g,0.0,1.0))+uLiq*(g*g*2.4+g*0.35)+vec3(1.0,0.85,0.45)*pow(clamp(g,0.0,1.0),6.0)*0.9;
  } else if(uTipo==3){ // hielo: placa con vetas, nieve arrastrada y reflejo
    vec4 a=texture2D(uTexA,p*0.0525);
    vec4 b=texture2D(uTexA,p*0.0089+0.37);
    vec4 m=texture2D(uTexN,p*0.0026);
    vec2 t=(a.rg*2.0-1.0)*0.5+(b.rg*2.0-1.0)*0.4;
    vec3 n=normalize(vec3(t.x,1.0,t.y));
    float nieve=smoothstep(0.44,0.66,m.r*0.8+m.g*0.25+(b.b-0.4)*0.25);
    vec3 base=mix(mix(uMar0,uMar1,0.75)*(0.45+1.1*b.a*a.a*1.6),vec3(0.86,0.91,1.0)*(0.75+0.4*a.a),nieve*0.85);
    vec3 R=reflect(-V,normalize(mix(n,vec3(0.0,1.0,0.0),0.45))); R.y=abs(R.y)+0.01;
    float fres=0.03+0.62*pow(1.0-max(dot(n,V),0.0),5.0);
    float s=spSombraNube(vW);
    col=base*(uSunCol*max(dot(n,uSunDir),0.0)*uDia*s+uAmb*0.9+vec3(0.55,0.60,1.0)*uLuna*max(dot(n,uLunaDir),0.0)*0.32)+spSky(normalize(R))*fres*(1.0-nieve*0.75);
    col+=uSunCol*pow(max(dot(R,uSunDir),0.0),260.0)*5.0*(1.0-nieve)*uDia*s;
    col+=spLampara(vW,n,base);
  } else { // agua o líquido exótico
    vec2 v1=texture2D(uTexA,p*0.0190+uT*vec2(0.0062,0.0041)).rg*2.0-1.0;
    vec2 v2=texture2D(uTexA,vec2(p.y,-p.x)*0.0570-uT*vec2(0.0090,0.0130)).rg*2.0-1.0;
    vec2 v3=texture2D(uTexA,p*0.1930+uT*vec2(-0.0210,0.0160)).rg*2.0-1.0;
    float cer=exp(-dist/160.0);
    float calma=smoothstep(0.0,2.5,prof)*0.75+0.25;
    vec2 t=(v1*0.62+v2*0.55*(0.35+0.65*cer)+v3*0.42*cer)*calma*0.62;
    vec3 n=normalize(vec3(t.x,1.0,t.y));
    float ndv=max(dot(n,V),0.0);
    float fres=0.02+0.98*pow(1.0-ndv,5.0);
    vec3 R=reflect(-V,n); R.y=abs(R.y)+0.015; R=normalize(R);
    float s=spSombraNube(vW);
    vec3 hondo=uTipo==4?uLiq*0.55:uMar0;
    vec3 claro=uTipo==4?uLiq:uMar1;
    float ab=1.0-exp(-prof*0.22);
    vec3 luz=uSunCol*(0.18+0.82*max(uSunDir.y,0.0))*uDia*(0.35+0.65*s)+uAmb*0.75+vec3(0.55,0.60,1.0)*uLuna*0.10;
    vec3 cuerpo=mix(claro,hondo,ab)*luz;
    cuerpo+=claro*pow(max(dot(-V,uSunDir)*0.5+0.5,0.0),6.0)*max(t.x*uSunDir.x+t.y*uSunDir.z,0.0)*uSunCol*uDia*0.9;
    col=mix(cuerpo,spSky(R),fres);
    float ro=mix(900.0,140.0,smoothstep(0.0,900.0,dist));
    col+=uSunCol*(pow(max(dot(R,uSunDir),0.0),ro)*ro*0.035+pow(max(dot(R,uSunDir),0.0),28.0)*0.10)*uDia*s*step(-0.02,uSunDir.y);
    col+=vec3(0.75,0.80,1.0)*pow(max(dot(R,uLunaDir),0.0),180.0)*uLuna*1.6;
    if(uTipo==4)col+=uLiq*(0.10+0.26*uNight)*(0.4+texture2D(uTexN,p*0.013+uT*0.002).g);
    // espuma en la orilla y en las crestas
    float es=texture2D(uTexN,p*0.105+uT*vec2(0.006,-0.004)).g*0.6+texture2D(uTexN,p*0.31-uT*0.008).a*0.55;
    float or=smoothstep(1.15,0.0,prof+0.35*sin(uT*0.9+p.x*0.12+p.y*0.09))*borde;
    float fo=smoothstep(0.60,0.82,es*0.75+or*0.45)*or;
    col=mix(col,vec3(0.95)*luz*1.15,fo*0.85*(uTipo==4?0.4:1.0));
    col+=spLampara(vW,n,claro)*0.5;
    alpha=mix(0.30,0.96,1.0-exp(-prof*0.42));
    alpha=max(alpha,max(fres,fo))*smoothstep(0.0,0.10,prof);
    alpha=mix(alpha,1.0,smoothstep(120.0,700.0,dist));
  }
  col=spAtmo(max(col,0.0),vW);
  gl_FragColor=vec4(col,alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function crearLiquido(P, U, campo, cfg) {
  const liq = campo.liquido;
  if (!liq) return null;
  const tipo = { agua: 1, lava: 2, hielo: 3, exotico: 4 }[liq.tipo] || 1;
  // malla radial: anillos cada vez más separados
  const nr = cfg.anillos || 64, ns = cfg.sectores || 96, R = cfg.radio;
  const pos = [], idx = [];
  pos.push(0, 0, 0);
  for (let r = 1; r <= nr; r++) {
    const rad = R * Math.pow(r / nr, 2.2);
    for (let s = 0; s < ns; s++) { const a = s / ns * TAU; pos.push(Math.cos(a) * rad, 0, Math.sin(a) * rad); }
  }
  for (let s = 0; s < ns; s++) idx.push(0, 1 + ((s + 1) % ns), 1 + s);
  for (let r = 1; r < nr; r++) for (let s = 0; s < ns; s++) {
    const a = 1 + (r - 1) * ns + s, b = 1 + (r - 1) * ns + ((s + 1) % ns), c = 1 + r * ns + s, d = 1 + r * ns + ((s + 1) % ns);
    idx.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const u = {
    ...U, ...cfg.mapa.uniforms, uTexA: { value: cfg.tex.agua || cfg.tex.ruido }, uLuna: { value: 0 }, uLunaDir: { value: V3(0, 1, 0) },
    uTipo: { value: tipo }, uMar0: { value: P.pal.mar[0].clone() }, uMar1: { value: P.pal.mar[1].clone() }, uLiq: { value: liq.color.clone() },
    uAmb: { value: new THREE.Color(0.3, 0.35, 0.45) },
  };
  if (tipo === 2) u.uLiq.value = (P.pal.emisivo || liq.color).clone();
  const transparente = tipo === 1 || tipo === 4;
  const mat = new THREE.ShaderMaterial({ vertexShader: LIQ_VERT, fragmentShader: LIQ_FRAG, uniforms: u, transparent: transparente, depthWrite: !transparente || true });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = transparente ? 5 : 0;
  mesh.name = 'sp-liquido';
  function update(cam, cielo) {
    mesh.position.set(Math.round(cam.x / 4) * 4, campo.nivelLiquido, Math.round(cam.z / 4) * 4);
    u.uAmb.value.copy(cielo.hemi.color).multiplyScalar(cielo.hemi.intensity * 0.6);
    const noche = cielo.estado.dia < 0.5;
    u.uLuna.value = noche ? cielo.sol.intensity : 0;
    if (noche) u.uLunaDir.value.copy(cielo.sol.position).sub(cielo.sol.target.position).normalize();
  }
  return { mesh, update, tipo, dispose() { g.dispose(); mat.dispose(); } };
}

/* STUBS TEMPORALES */
function crearCuevas() { return null; }
function crearFlora() { return null; }
function crearFauna() { return null; }
function crearParticulas() { return null; }
function crearBase() { return { grupo: new THREE.Group(), update() {}, dispose() {} }; }
function crearHUD() { return null; }
function crearAudio() { return null; }
function crearJugador({ campo, camera, opts }) {
  const st = { x: opts.debugX ?? 0, z: opts.debugZ ?? 0, yaw: opts.debugYaw ?? 0, pitch: opts.debugPitch ?? -0.05, alt: opts.debugAlt ?? 1.7 };
  return {
    update() { camera.position.set(st.x, campo.suelo(st.x, st.z) + st.alt, st.z); camera.rotation.set(st.pitch, st.yaw, 0); return { estado: null }; },
    empezar() { return 'a-pie'; }, dispose() {}, pausar() {}, volver() {},
    teletransportar(x, z, yaw) { st.x = x; st.z = z; if (yaw != null) st.yaw = yaw; },
    estadoPublico() { return st; }, st,
  };
}

/* ---------------------------------------------------------------------
   init(): monta la superficie en la escena del anfitrión.
   --------------------------------------------------------------------- */
const CALIDADES = {
  alta:  { texturas: 1024, nebulosa: 768, mapa: 256, res: 32, minSize: 16, niveles: 9, vista: 7000, maxNodos: 1100, presupuesto: 6, sombras: 2048, sombraExt: 70, bloom: true, pr: 1.6, estrellas: 5200, flora: 1, hierba: 1, fauna: 1, particulas: 1, radioFlora: 520, radioHierba: 70 },
  media: { texturas: 1024, nebulosa: 512, mapa: 128, res: 24, minSize: 24, niveles: 8, vista: 5000, maxNodos: 700, presupuesto: 4, sombras: 1024, sombraExt: 50, bloom: true, pr: 1.25, estrellas: 3200, flora: 0.7, hierba: 0.55, fauna: 0.75, particulas: 0.6, radioFlora: 380, radioHierba: 48 },
  baja:  { texturas: 512, nebulosa: 256, mapa: 64, res: 16, minSize: 32, niveles: 7, vista: 3500, maxNodos: 450, presupuesto: 3, sombras: 0, sombraExt: 40, bloom: false, pr: 1, estrellas: 1800, flora: 0.45, hierba: 0, fauna: 0.5, particulas: 0.3, radioFlora: 260, radioHierba: 0 },
};
const esTactil = () => typeof matchMedia === 'function' && (matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(hover: hover)').matches));

/** Perfil del planeta sin montar nada (para fichas, listados o comprobar si se puede aterrizar). */
export function perfilSuperficie(planeta, opts = {}) { return crearPerfil(planeta, opts); }

export function init(renderer, scene, camera, planeta, opts = {}) {
  if (!renderer || !scene || !camera) throw new Error('superficies.init(renderer, scene, camera, planeta, opciones)');
  const calidad = CALIDADES[opts.calidad] ? opts.calidad : (esTactil() ? 'media' : 'alta');
  const Q = { ...CALIDADES[calidad], ...(opts.ajustes || {}) };
  const P = crearPerfil(planeta, opts);
  if (!P) throw new Error('Este destino no tiene superficie en la que aterrizar.');
  const U = crearUniformsComunes();
  const Rvis = clamp(P.radioKm * 1000 / 6, 120e3, 1.2e6);
  U.uCurv.value = 1 / (2 * Rvis);
  U.uViewDist.value = Q.vista;
  const t0 = now();
  const debug = { libre: null, exposicion: 1 };
  const campo = crearCampo(P);
  const raiz = new THREE.Group(); raiz.name = 'superficies';
  scene.add(raiz);

  // estado del anfitrión que se restaura en dispose()
  const guardado = {
    bg: scene.background, env: scene.environment, fog: scene.fog, tm: renderer.toneMapping, exp: renderer.toneMappingExposure,
    sombras: renderer.shadowMap.enabled, sombraTipo: renderer.shadowMap.type, near: camera.near, far: camera.far, fov: camera.fov, orden: camera.rotation.order,
    pos: camera.position.clone(), rot: camera.rotation.clone(),
  };
  scene.background = null; scene.fog = null;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = Q.sombras > 0;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  camera.near = 0.1; camera.far = Q.vista * 1.25 + 600; camera.fov = opts.fov || 72; camera.rotation.order = 'YXZ';
  camera.updateProjectionMatrix();

  /* --- uniforms del perfil (terreno) --- */
  const pal = P.pal;
  const roca = pal.tierra[2].clone().lerp(pal.tierra[3], 0.45).multiplyScalar(0.62).lerp(new THREE.Color(0.3, 0.28, 0.3), 0.18);
  const arena = P.liquido?.tipo === 'agua' || P.liquido?.tipo === 'exotico' ? mixColor(pal.tierra[0], new THREE.Color(0.93, 0.86, 0.68), 0.55) : pal.tierra[0].clone().multiplyScalar(1.1);
  const emis = (pal.emisivo || (P.biolum > 0.3 ? hsl(colorHSL(pal.atmo).h + 0.35, 0.9, 0.6) : hsl(0.78, 0.8, 0.6))).clone();
  const capA = Array.from({ length: 6 }, () => new THREE.Vector4()), capB = Array.from({ length: 6 }, () => new THREE.Vector4());
  const umbralRoca = { desierto: 0.25, vergel: 0.23, hongos: 0.25, oceano: 0.23, archipielago: 0.23, tundra: 0.19, pantano: 0.34, volcan: 0.20, hielo: 0.26, rocoso: 0.18, cristal: 0.16, nubes: 9 }[P.arq] ?? 0.22;
  const tex = hornearTexturas(renderer, P, Q);
  U.uTexN.value = tex.ruido;
  U.uWind.value.set(campo.viento.x, campo.viento.z);
  const uPerfil = {
    uTexS: { value: tex.suelo }, uTexR: { value: tex.roca }, uEsc: { value: new THREE.Vector4(1 / tex.tamSuelo, 1 / tex.tamRoca, umbralRoca, { musgo: 0.28, arena: 0.55, nieve: 0.5, nubes: 0.6, placas: 0.35, baldosas: 0.2 }[tex.nombreSuelo] ?? 0.62) },
    uBosque: { value: P.florCol.hoja[0].clone().lerp(P.florCol.hoja[1], 0.35).multiplyScalar(0.62) }, uLejos: { value: new THREE.Vector2(Q.radioFlora * 0.72, Q.radioFlora * 1.1) },
    uSea: { value: campo.liquido ? 0 : -1e5 }, uLiqTipo: { value: campo.liquido ? ({ agua: 1, lava: 2, hielo: 3, exotico: 4 })[campo.liquido.tipo] || 1 : 0 },
    uC0: { value: pal.tierra[0].clone() }, uC1: { value: pal.tierra[1].clone() }, uC2: { value: pal.tierra[2].clone() }, uC3: { value: pal.tierra[3].clone() },
    uRoca: { value: roca }, uArena: { value: arena }, uNieve: { value: pal.hielo.clone() }, uMar0: { value: pal.mar[0].clone() }, uMar1: { value: pal.mar[1].clone() },
    uEmis: { value: emis }, uEmisK: { value: P.arq === 'volcan' ? 1.6 : 1 }, uBiolum: { value: P.biolum },
    uHMin: { value: campo.hMin }, uHMax: { value: campo.hMax }, uSnow: { value: campo.nieve }, uArq: { value: campo.arqId }, uRug: { value: P.rug },
    uVeg: { value: P.flora.densidad }, uCapA: { value: capA }, uCapB: { value: capB }, uNumCap: { value: 0 },
  };
  const matTerreno = crearMaterialTerreno(U, P, campo, uPerfil);

  /* --- piezas --- */
  const cuevas = crearCuevas(P, U, campo, Q, uPerfil);
  const terreno = crearTerreno(campo, matTerreno, { res: Q.res, minSize: Q.minSize, niveles: Q.niveles, vista: Q.vista, maxNodos: Q.maxNodos, presupuesto: Q.presupuesto });
  raiz.add(terreno.grupo);
  if (cuevas) raiz.add(cuevas.grupo);
  const mapa = crearMapaLocal(campo, Q.mapa);
  const cielo = crearCielo(P, U, { tex, radio: camera.far * 0.9, estrellas: Q.estrellas, sombras: Q.sombras, sombraExt: Q.sombraExt, px: renderer.getPixelRatio() > 1.2 ? 2.0 : 1.6 });
  raiz.add(cielo.grupo);
  const liquido = crearLiquido(P, U, campo, { radio: Q.vista * 1.15, tex, mapa });
  if (liquido) raiz.add(liquido.mesh);
  const flora = crearFlora(P, U, campo, Q, cuevas);
  if (flora) raiz.add(flora.grupo);
  const fauna = crearFauna(P, U, campo, Q);
  if (fauna) raiz.add(fauna.grupo);
  const clima = crearParticulas(P, U, campo, Q);
  if (clima) raiz.add(clima.grupo);
  const base = crearBase(P, U, campo, opts);
  raiz.add(base.grupo);

  const listeners = [];
  const hud = opts.hud === false ? null : crearHUD(renderer.domElement, P, opts);
  const audio = opts.sonido === false ? null : crearAudio(P, opts);
  const jugador = crearJugador({ P, U, campo, camera, renderer, cuevas, flora, base, fauna, hud, audio, opts, Q });

  /* --- render --- */
  let composer = null, bloom = null;
  const tam = new THREE.Vector2();
  function montarComposer() {
    if (composer || opts.render === false || !Q.bloom) return;
    renderer.getSize(tam);
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(tam.clone(), 0.42, 0.6, 1.0);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }
  montarComposer();

  /* --- tiempo --- */
  let hora = Number.isFinite(opts.hora) ? opts.hora : 16.6;
  // horas locales por segundo real: un día ≈ 24 min, algo más corto o más largo según lo que dure en el planeta
  const escalaTiempo = opts.escalaTiempo ?? (24 / 1440) * clamp(Math.pow(24 / P.duracionDia, 0.35), 0.45, 2.2);
  let multTiempo = 1;
  let tiempo = 0;
  let pausado = false, destruido = false;
  let estado = 'cargando';
  const evento = (tipo, detalle = {}) => { try { opts.onEvento?.(tipo, detalle); } catch (e) { console.warn(e); } };

  let resolverListo;
  const ready = new Promise((r) => { resolverListo = r; });
  const camPos = V3();

  function update(dtIn, o = {}) {
    if (destruido) return;
    const dt = Math.min(Math.max(dtIn || 0, 0), 0.1);
    if (!pausado) {
      tiempo += dt;
      U.uT.value = tiempo;
      if (!P.acopladoMarea || P.esLuna) hora = (hora + dt * escalaTiempo * multTiempo * (P.esLuna ? 0.5 : 1)) % 24;
    }
    // jugador y cámara (o secuencia de aterrizaje)
    const j = jugador.update(pausado ? 0 : dt, estado);
    if (j && j.estado && j.estado !== estado) { estado = j.estado; evento('estado', { estado }); if (estado === 'fin') terminar(); }
    const L = debug.libre; // cámara libre (pruebas y modo foto)
    if (L) { camera.position.set(L.x, L.y ?? campo.suelo(L.x, L.z) + L.alt, L.z); camera.rotation.set(L.pitch, L.yaw, 0); camera.updateMatrixWorld(); }
    camPos.copy(camera.position);
    // terreno y cielo
    const cargando = estado === 'cargando';
    let pend = terreno.update(camPos, cargando ? 34 : Q.presupuesto);
    pend += mapa.update(camPos, cargando ? 14 : 1.5);
    const sombraCueva = cuevas ? cuevas.luzExterior(camPos) : 1;
    const ec = cielo.actualizar(hora, pausado ? 0 : dt, camPos, { sombraCueva, onRayo: (k) => audio?.trueno(k) });
    debug.exposicion = ec.exposicion * (opts.exposicion ?? 1) * (cuevas?.exposicion(camPos) ?? 1);
    renderer.toneMappingExposure = cargando ? debug.exposicion : lerp(renderer.toneMappingExposure, debug.exposicion, damp(2, dt));
    U.uLampPos.value.copy(camPos);
    camera.getWorldDirection(U.uLampDir.value);
    if (liquido) liquido.update(camPos, cielo);
    if (flora) flora.update(camPos, dt, pausado);
    if (fauna) fauna.update(camPos, pausado ? 0 : dt, jugador, ec);
    if (clima) clima.update(camPos, pausado ? 0 : dt, ec);
    if (cuevas) cuevas.update(camPos, dt);
    base.update(pausado ? 0 : dt, camPos, ec);
    if (hud) hud.update(dt, { P, hora, jugador, campo, base, cuevas, fauna, pend, ec, estado });
    if (audio) audio.update(dt, { jugador, ec, camPos, campo, estado, pausado });
    if (estado === 'cargando' && pend === 0) {
      estado = jugador.empezar();
      evento('listo', { ms: Math.round(now() - t0) });
      resolverListo({ ms: Math.round(now() - t0), perfil: P });
    }
    if (opts.render !== false && o.pintar !== false) render();
  }

  function render() {
    if (destruido) return;
    if (composer) {
      renderer.getSize(tam);
      if (composer._w !== tam.x || composer._h !== tam.y) { composer.setSize(tam.x, tam.y); composer._w = tam.x; composer._h = tam.y; }
      composer.render();
    } else renderer.render(scene, camera);
  }

  function terminar() {
    evento('regreso', { planeta: P.nombre });
    if (typeof opts.onReturn === 'function') { try { opts.onReturn({ perfil: P }); } catch (e) { console.error(e); } }
  }

  function dispose() {
    if (destruido) return;
    destruido = true;
    jugador.dispose(); hud?.dispose(); audio?.dispose();
    terreno.dispose(); cielo.dispose(); liquido?.dispose(); flora?.dispose(); fauna?.dispose(); clima?.dispose(); cuevas?.dispose(); base.dispose();
    matTerreno.dispose(); mapa.dispose(); tex.dispose();
    scene.remove(raiz);
    raiz.traverse((o) => { if (o.geometry && !o.geometry.disposed) o.geometry.dispose?.(); });
    composer?.dispose?.(); bloom?.dispose?.();
    scene.background = guardado.bg; scene.environment = guardado.env; scene.fog = guardado.fog;
    renderer.toneMapping = guardado.tm; renderer.toneMappingExposure = guardado.exp;
    renderer.shadowMap.enabled = guardado.sombras; renderer.shadowMap.type = guardado.sombraTipo;
    camera.near = guardado.near; camera.far = guardado.far; camera.fov = guardado.fov; camera.rotation.order = guardado.orden;
    camera.position.copy(guardado.pos); camera.rotation.copy(guardado.rot);
    camera.updateProjectionMatrix();
    for (const [o, t, f, c] of listeners) o.removeEventListener(t, f, c);
  }

  Object.assign(debug, { terreno, cielo, campo, U, jugador, flora, fauna, cuevas, base, liquido, mapa, tex, clima, P, uPerfil });
  const api = {
    ready, update, render, dispose, perfil: P, campo,
    get estado() { return estado; },
    get hora() { return hora; },
    setHora(h) { hora = ((Number(h) % 24) + 24) % 24; },
    setVelocidadTiempo(k) { multTiempo = clamp(Number(k) || 1, 0, 600); },
    pausar(v = true) { pausado = !!v; jugador.pausar(pausado); hud?.pausa(pausado); },
    get pausado() { return pausado; },
    volver() { jugador.volver(); },
    alturaEn: (x, z) => campo.suelo(x, z),
    teletransportar: (x, z, yaw) => jugador.teletransportar(x, z, yaw),
    get jugador() { return jugador.estadoPublico(); },
    calidad,
    debug,
  };
  return api;
}

export default init;

/* Acceso interno (pruebas y depuración). No forma parte de la API estable. */
export const _interno = { crearPerfil, crearCampo, crearTerreno, crearMaterialTerreno, crearUniformsComunes, generarTrozo, crearRuido, makeRng };

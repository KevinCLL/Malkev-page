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
    pal: { tierra, mar, atmo, emisivo, hielo },
    liquido, relieve, rug, cielo,
    niebla: { color: sup?.niebla?.color != null ? toColor(sup.niebla.color) : null, densidad: sup?.niebla?.densidad ?? A.niebla ?? 0.25 },
    luzAmbiente: sup?.luzAmbiente != null ? toColor(sup.luzAmbiente) : null,
    flora, rocas, fauna, particulas, clima, biolum,
    civilizacion: meta.civilizacion || null,
    etiquetas: meta.etiquetas || [], lore: meta.lore || info?.descripcion || src.descripcion || '',
    suelo: sup?.suelo || '', sonido: norm(sup?.sonido) || [],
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
   el terreno lejano se fundan con los mismos colores.
   --------------------------------------------------------------------- */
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
    uViewDist: { value: 6000 },
    uCurv: { value: 1 / (2 * 800000) },
    uNight: { value: 0 },
    uWind: { value: new THREE.Vector2(1, 0) },
    uWindK: { value: 0.5 },
    uLampOn: { value: 0 },
    uLampPos: { value: V3() },
    uLampDir: { value: V3(0, 0, -1) },
    uLampCol: { value: new THREE.Color(1, 0.95, 0.85) },
    uCloudCov: { value: 0 },
    uCloudK: { value: 0 },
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
uniform float uViewDist;
uniform float uNight;
vec3 spSky(vec3 dir){
  float h=dir.y;
  float hz=max(h,0.0);
  vec3 c=mix(uHorizon,uZenith,pow(hz,0.42));
  c=mix(c,uHorizon*0.82,clamp(-h*3.0,0.0,1.0));
  float mu=max(dot(dir,uSunDir),0.0);
  c+=uSunGlow*(pow(mu,9.0)*0.5+pow(mu,90.0)*1.4);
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
  float f=1.0-exp(-uFogDens*exp(-oy*b)*integ);
  f=max(f,smoothstep(uViewDist*0.55,uViewDist*0.98,d));
  return clamp(f,0.0,1.0);
}
vec3 spAtmo(vec3 col,vec3 wp){
  vec3 dir;
  float f=spFog(wp,dir);
  return mix(col,spSky(dir),f);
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
 * Parchea un material estándar de Three para que use la atmósfera y la curvatura.
 * o.vert / o.frag: { pars, ... } trozos extra; o.mundo: código GLSL que modifica spW (posición mundo) antes de curvar.
 */
function parchear(mat, U, clave, o = {}) {
  mat.fog = false;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    for (const k in U) sh.uniforms[k] = U[k];
    if (o.uniforms) for (const k in o.uniforms) sh.uniforms[k] = o.uniforms[k];
    let vs = sh.vertexShader, fs = sh.fragmentShader;
    vs = vs.replace('#include <common>', '#include <common>\n' + GLSL_CURVA_PARS + (o.vertPars || ''));
    vs = vs.replace('#include <project_vertex>', GLSL_PROJECT.replace('SP_WORLD_HOOK', o.mundo || ''));
    if (o.vertBegin) vs = vs.replace('#include <begin_vertex>', o.vertBegin);
    if (o.vertNormal) vs = vs.replace('#include <beginnormal_vertex>', o.vertNormal);
    if (o.vertFin) vs = vs.replace('#include <fog_vertex>', '#include <fog_vertex>\n' + o.vertFin);
    fs = fs.replace('#include <common>', '#include <common>\nvarying vec3 vSpWorld;\nuniform float uT;\n' + GLSL_RUIDO + GLSL_ATMO + (o.fragPars || ''));
    if (o.color) fs = fs.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.color);
    if (o.rough) fs = fs.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + o.rough);
    if (o.normal) fs = fs.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + o.normal);
    if (o.emis) fs = fs.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + o.emis);
    if (o.luz) fs = fs.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + o.luz);
    fs = fs.replace('#include <opaque_fragment>', (o.final || '') + '\noutgoingLight=spAtmo(outgoingLight,vSpWorld);\n#include <opaque_fragment>');
    sh.vertexShader = vs; sh.fragmentShader = fs;
    if (prev) prev(sh, r);
    mat.userData.shader = sh;
  };
  mat.customProgramCacheKey = () => 'sp-' + clave;
  return mat;
}

// Linterna del casco calculada a mano (para los shaders propios: cuevas y agua).
const GLSL_LAMPARA = /* glsl */`
uniform float uLampOn;
uniform vec3 uLampPos;
uniform vec3 uLampDir;
uniform vec3 uLampCol;
vec3 spLampara(vec3 wp,vec3 n,vec3 albedo){
  if(uLampOn<0.01)return vec3(0.0);
  vec3 l=uLampPos-wp;
  float d=length(l); l/=max(d,1e-3);
  float cone=smoothstep(0.82,0.95,dot(-l,uLampDir));
  float att=1.0/(1.0+0.09*d*d);
  return albedo*uLampCol*uLampOn*cone*att*max(dot(n,l),0.0)*9.0;
}
`;

/* ---------------------------------------------------------------------
   Terreno con LOD: quadtree de trozos (chunks) alineados a una rejilla
   global. Cada trozo lleva la altura del nivel padre por vértice y se
   "geomorfa" con la distancia, así que no hay saltos al cambiar de nivel.
   Faldones en los bordes tapan cualquier grieta residual. La generación
   va repartida entre fotogramas con un presupuesto de milisegundos.
   --------------------------------------------------------------------- */
const TERRENO_FRAG_PARS = /* glsl */`
varying float vSpH;
varying vec3 vSpN;
varying vec4 vSpBio;
uniform float uSea;
uniform int uLiqTipo;
uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3;
uniform vec3 uRoca; uniform vec3 uArena; uniform vec3 uNieve; uniform vec3 uMar0; uniform vec3 uMar1;
uniform vec3 uEmis; uniform float uEmisK; uniform float uBiolum;
uniform float uHMin; uniform float uHMax; uniform float uSnow; uniform int uArq; uniform float uRug; uniform float uVeg;
uniform vec4 uCapA[6]; uniform vec4 uCapB[6]; uniform int uNumCap;
vec3 spRamp4(vec3 a,vec3 b,vec3 c,vec3 d,float t){
  t=clamp(t,0.0,1.0);
  if(t<0.333)return mix(a,b,t*3.0);
  if(t<0.666)return mix(b,c,(t-0.333)*3.0);
  return mix(c,d,(t-0.666)*3.0);
}
vec3 spBumpN(vec3 pos,vec3 N,float h){
  vec3 dpx=dFdx(pos),dpy=dFdy(pos);
  float dhx=dFdx(h),dhy=dFdy(h);
  vec3 r1=cross(dpy,N),r2=cross(N,dpx);
  float det=dot(dpx,r1);
  if(abs(det)<1e-7)return N;
  vec3 g=(dhx*r1+dhy*r2)/det;
  return normalize(N-g);
}
float spDetalle;
float spRoughK;
vec3 spEmisT;
`;

const TERRENO_COLOR = /* glsl */`
{
  vec2 q=vSpWorld.xz+vec2(0.0);
  vec3 wn=normalize(vSpN);
  float camD=distance(cameraPosition,vSpWorld);
  float nA=fbm2(q*0.0045,3);
  float nB=sn2(q*0.06);
  float nC=sn2(q*0.47);
  float slope=1.0-clamp(wn.y,0.0,1.0);
  float sea=uLiqTipo>0?uSea:uHMin;
  float t=clamp((vSpH-max(sea,uHMin))/max(uHMax-max(sea,uHMin),20.0),0.0,1.0);
  t=clamp(pow(t,0.8)+nA*0.12+(vSpBio.y-0.5)*0.12,0.0,1.0);
  vec3 land=spRamp4(uC0,uC1,uC2,uC3,t);
  land=mix(land,mix(uC0,uC1,0.55)*(0.9+0.2*vSpBio.y),clamp((vSpBio.x-0.45)*0.6*uVeg,0.0,0.45));
  land*=0.86+0.26*(nB*0.5+0.5);
  float rockK=smoothstep(0.30,0.52,slope+nB*0.07);
  float strata=sin(vSpH*0.85+nA*6.0+sn2(q*0.02)*3.0)*0.5+0.5;
  vec3 rock=uRoca*(0.7+0.5*strata)*(0.88+0.24*(nC*0.5+0.5));
  vec3 col=mix(land,rock,rockK);
  spRoughK=0.92;
  spEmisT=vec3(0.0);
  spDetalle=1.0;
  // rasgos de cada arquetipo
  if(uArq==1){ // desierto: rizos de arena y salares
    float riz=sin(dot(q,vec2(0.83,0.56))*2.6+nB*3.0+nC*0.8)*0.5+0.5;
    col*=0.93+0.1*riz*(1.0-rockK);
    float sal=vSpBio.z;
    float grieta=smoothstep(0.08,0.0,abs(sn2(q*0.35)))*sal;
    col=mix(col,vec3(0.93,0.9,0.86)*(0.95-grieta*0.4),sal*0.9);
  } else if(uArq==7){ // volcánico: grietas incandescentes y calor cerca de la lava
    float cr=1.0-abs(sn2(q*0.05+vec2(sn2(q*0.013))*0.6));
    float cr2=1.0-abs(sn2(q*0.19+3.7));
    float g=pow(cr,26.0)*0.9+pow(cr2,40.0)*0.45;
    g*=(1.0-rockK*0.5);
    float cerca=uLiqTipo==2?smoothstep(uSea+4.5,uSea+0.2,vSpH):0.0;
    spEmisT=uEmis*(g*(0.55+0.9*uNight)+cerca*cerca*1.6)*uEmisK;
    col=mix(col,col*0.45,g);
    col=mix(col,vec3(0.86,0.78,0.3),smoothstep(0.62,0.9,vSpBio.y*nA+0.5)*0.25); // azufre
  } else if(uArq==8){ // helado: grietas azules y escarcha
    float cr=pow(1.0-abs(sn2(q*0.035)),34.0);
    col=mix(col,uMar1*0.6,cr*0.7);
    spEmisT=uEmis*cr*0.25*uEmisK;
    spRoughK=0.35+0.4*(nC*0.5+0.5);
  } else if(uArq==5){ // tundra: escarcha a manchas
    col=mix(col,uNieve,smoothstep(0.55,0.85,nA*0.5+0.5+vSpBio.z*0.2)*0.55);
  } else if(uArq==0||uArq==9){ // rocoso/cristal: polvo claro en lo llano, roca oscura en pendientes
    col=mix(col,col*1.18,smoothstep(0.2,0.0,slope)*0.4);
    if(uArq==9){
      float v=pow(1.0-abs(sn2(q*0.04+vec2(nA))),40.0);
      spEmisT=uEmis*v*(0.35+0.9*uNight)*uEmisK;
    }
  } else if(uArq==4||uArq==10||uArq==2||uArq==3){ // vergel, hongos, islas: praderas de flores
    float fl=vSpBio.z*(1.0-rockK)*smoothstep(0.55,0.95,nC*0.5+0.5+nB*0.3);
    col=mix(col,mix(uArena,uEmis,0.5)*1.1,fl*0.25);
  } else if(uArq==6){ // pantano: musgo húmedo
    col*=0.8+0.2*(nB*0.5+0.5);
  } else if(uArq==11){ // mar de nubes
    col=mix(uC2,uC3,clamp(nA*0.5+0.5+slope,0.0,1.0));
  }
  // bioluminiscencia: motas en el suelo de noche
  if(uBiolum>0.05&&uArq!=11){
    float m=smoothstep(0.82,0.97,sn2(q*0.9+7.1))*(0.4+vSpBio.x)*(1.0-rockK);
    spEmisT+=mix(uEmis,uC3,0.3)*m*uBiolum*uNight*0.9;
  }
  // playa
  if(uLiqTipo==1||uLiqTipo==4){
    float b=1.0-smoothstep(uSea+0.6+nB*0.5,uSea+2.0+nB*1.1,vSpH);
    col=mix(col,uArena*(0.92+0.14*nC),b*(1.0-rockK*0.7));
    float mojado=1.0-smoothstep(uSea-0.05,uSea+0.45+0.12*sin(uT*0.8+q.x*0.05),vSpH);
    col*=1.0-mojado*0.32;
    spRoughK=mix(spRoughK,0.28,mojado);
  }
  // nieve
  float sn=smoothstep(uSnow-18.0+nA*24.0,uSnow+6.0+nA*24.0,vSpH)*(1.0-smoothstep(0.42,0.68,slope));
  col=mix(col,uNieve*(0.92+0.1*nC),sn);
  spRoughK=mix(spRoughK,0.72,sn);
  // bajo el líquido
  if((uLiqTipo==1||uLiqTipo==4)&&vSpH<uSea){
    float dep=uSea-vSpH;
    float ca=pow(1.0-abs(sn2(q*0.32+vec2(uT*0.18,uT*0.11))),6.0)+pow(1.0-abs(sn2(q*0.5-vec2(uT*0.13,uT*0.2))),8.0);
    col=mix(col*vec3(0.78,0.92,1.0),uMar1*0.55,1.0-exp(-dep*0.28));
    col+=uMar1*ca*0.22*exp(-dep*0.22);
    spRoughK=0.5;
  }
  spDetalle=1.0-sn*0.6;
  diffuseColor.rgb=col;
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
      if(distance(P,c)<r&&P.y>suelo+0.15)discard;
    }
  }
}
`;

function crearMaterialTerreno(U, P, campo, perfilU) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.0 });
  const u = perfilU;
  parchear(mat, U, 'terreno', {
    uniforms: u,
    vertPars: 'attribute vec4 aMorph;\nattribute vec2 aLod;\nattribute vec4 aBio;\nvarying float vSpH;\nvarying vec3 vSpN;\nvarying vec4 vSpBio;\nfloat spK;\n',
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
      vSpBio=aBio;`,
    fragPars: TERRENO_FRAG_PARS,
    color: TERRENO_COLOR,
    rough: 'roughnessFactor=spRoughK;',
    normal: /* glsl */`
      {
        float camD=distance(cameraPosition,vSpWorld);
        float fade=smoothstep(38.0,5.0,camD)*spDetalle;
        if(fade>0.01){
          vec2 q=vSpWorld.xz;
          float hb=(sn2(q*0.55)*0.6+sn2(q*1.35)*0.25+sn2(q*3.1)*0.08)*uRug*0.09*fade;
          normal=spBumpN(-vViewPosition,normal,hb);
        }
      }`,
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
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), mor = new Float32Array(total * 4), lod = new Float32Array(total * 2), bio = new Float32Array(total * 4);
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
    lod[k * 2] = mStart; lod[k * 2 + 1] = mEnd;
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
    lod[d * 2] = mStart; lod[d * 2 + 1] = mEnd;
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
  g.setAttribute('aLod', new THREE.BufferAttribute(lod, 2));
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

const CIELO_FRAG = /* glsl */`
varying vec3 vDir;
uniform float uT;
uniform vec3 uSunCol;
uniform float uSunCos;
uniform float uDensVis;
uniform float uStarK;
uniform vec3 uGalN;
uniform vec3 uGalCol1;
uniform vec3 uGalCol2;
uniform float uCloudCov;
uniform vec3 uCloudCol;
uniform vec3 uCloudLit;
uniform vec3 uCloudShade;
uniform vec2 uCloudOff;
uniform float uCloudH;
uniform float uCamY;
uniform float uAurora;
uniform vec3 uAuroraCol;
uniform float uFlash;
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
float spEsf(vec3 ro,vec3 rd,vec3 c,float r){
  vec3 oc=ro-c; float b=dot(oc,rd); float h=b*b-dot(oc,oc)+r*r;
  if(h<0.0)return -1.0; h=sqrt(h); float t=-b-h; if(t<0.0)t=-b+h; return t;
}
vec3 spRamp6(float t){
  t=clamp(t,0.0,1.0)*5.0; int i=int(floor(t)); float f=fract(t);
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
  // vía láctea y nebulosa
  if(uStarK>0.01){
    float b=dot(d,uGalN);
    vec2 gp=vec2(atan(d.z,d.x)*3.0,b*6.0);
    float neb=fbm2(gp*1.3+3.0,4)*0.5+0.5;
    float band=exp(-b*b*9.0);
    float polvo=smoothstep(0.45,0.75,fbm2(gp*2.7-7.0,3)*0.5+0.5);
    vec3 g=mix(uGalCol1,uGalCol2,neb)*band*(0.35+0.9*neb)*(1.0-polvo*0.75);
    col+=g*uStarK*0.55*sobre;
  }
  // sol
  float mu=dot(d,uSunDir);
  float r=acos(clamp(uSunCos,-1.0,1.0));
  float ang=acos(clamp(mu,-1.0,1.0));
  float disco=smoothstep(r*1.08,r*0.92,ang);
  float limbo=1.0-0.45*pow(clamp(ang/r,0.0,1.0),2.0);
  float corona=exp(-ang/(r*2.2))*0.55+exp(-ang/(r*7.0))*0.18*(1.0-uDensVis*0.6);
  vec3 sol=uSunCol*(disco*limbo*28.0+corona*3.0)*sobre;
  // gigante gaseoso (si estamos en una de sus lunas)
  float tPadre=-1.0; vec4 padre=vec4(0.0);
  if(uPadreOn>0.5){
    tPadre=spEsf(vec3(0.0),d,uPadreC,1.0);
    if(tPadre>0.0){
      vec3 n=normalize(d*tPadre-uPadreC);
      float lat=dot(n,uPadreAxis);
      vec3 e1=normalize(cross(uPadreAxis,vec3(0.31,0.12,0.94)));
      vec3 e2=cross(uPadreAxis,e1);
      float lon=atan(dot(n,e2),dot(n,e1))+uT*0.004;
      float w=fbm2(vec2(lon*2.5,lat*9.0)+vec2(uT*0.002,0.0),5);
      float la=lat+w*0.06;
      float bnd=0.5+0.5*sin(la*uPadreBands);
      float bnd2=0.5+0.5*sin(la*uPadreBands*2.37+1.7);
      float tt=clamp(bnd*0.6+bnd2*0.3+w*0.25+0.05,0.0,1.0);
      vec3 pc=spRamp6(tt);
      float rem=fbm2(vec2(lon*5.0,lat*18.0)-vec2(uT*0.003,0.0),4);
      pc*=0.85+0.3*rem;
      float ndl=dot(n,uSunDir);
      float luz=smoothstep(-0.08,0.35,ndl)*0.95+0.04;
      vec3 c=pc*luz*uSunCol*1.6;
      c+=uPadreEmis*(1.0-smoothstep(-0.2,0.2,ndl))*(0.5+0.5*bnd);
      float fres=pow(1.0-abs(dot(n,-d)),3.0);
      c+=uPadreAtmo*fres*smoothstep(-0.3,0.4,ndl)*1.2;
      // sombra de los anillos sobre el gigante
      if(uRingOn>0.5){
        vec3 hp=d*tPadre;
        float den=dot(uSunDir,uRingN);
        if(abs(den)>1e-4){
          float ts=dot(uRingC-hp,uRingN)/den;
          if(ts>0.0){ float rr=length(hp+uSunDir*ts-uRingC); float bb=smoothstep(uRingIn,uRingIn+0.05,rr)*smoothstep(uRingOut,uRingOut-0.08,rr); c*=1.0-bb*uRingOp*0.6; }
        }
      }
      padre=vec4(c,1.0);
    }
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
          float bands=0.55+0.25*sin(x*uRingFreq)+0.2*sin(x*uRingFreq*2.7+1.3)+0.15*sn2(vec2(x*80.0,0.5));
          float gaps=smoothstep(0.02,0.0,abs(x-0.62))*0.8+smoothstep(0.012,0.0,abs(x-0.33))*0.6;
          float op=clamp(bands-gaps,0.0,1.0)*uRingOp*smoothstep(0.0,0.04,x)*smoothstep(1.0,0.95,x);
          vec3 rc=mix(uRingA,uRingB,0.5+0.5*sin(x*uRingFreq*0.37));
          float lit=1.0;
          if(uSombraOn>0.5){ float ts=spEsf(p,uSunDir,uRingC,1.0); if(ts>0.0)lit=0.08; }
          float fw=pow(max(dot(d,uSunDir),0.0),6.0);
          vec3 c=rc*(lit*(0.75+1.6*fw))*uSunCol*1.4+rc*0.02;
          anillo=vec4(c,op);
          tAn=t;
        }
      }
    }
  }
  // composición del gigante y los anillos por distancia
  vec3 fondo=col+sol*(1.0-padre.a);
  if(padre.a>0.0&&anillo.a>0.0){
    if(tAn<tPadre){ fondo=mix(mix(fondo,padre.rgb+col*0.15,padre.a),anillo.rgb,anillo.a*sobre); }
    else { fondo=mix(mix(fondo,anillo.rgb,anillo.a*sobre),padre.rgb+col*0.15,padre.a); }
  } else {
    fondo=mix(fondo,padre.rgb+col*0.15,padre.a);
    fondo=mix(fondo,anillo.rgb+col*0.3,anillo.a*sobre);
  }
  col=fondo;
  // auroras
  if(uAurora>0.01&&d.y>0.0){
    float az=atan(d.x,d.z);
    float cort=0.0;
    for(int i=0;i<3;i++){
      float fi=float(i);
      float off=sn2(vec2(az*1.6+fi*3.1,uT*0.05+fi))*0.9;
      float cint=sin(az*(3.0+fi*2.0)+off*3.0+uT*(0.07+fi*0.03));
      cint=pow(max(cint,0.0),3.0);
      cort+=cint*(0.6-fi*0.15);
    }
    float rayas=0.6+0.4*sin(az*90.0+sn2(vec2(az*12.0,uT*0.2))*6.0);
    float vert=smoothstep(0.04,0.2,d.y)*(1.0-smoothstep(0.3,0.75,d.y));
    vec3 ac=mix(uAuroraCol,vec3(0.75,0.35,1.0),smoothstep(0.15,0.55,d.y));
    col+=ac*cort*rayas*vert*uAurora*1.6;
  }
  // nubes
  if(uCloudCov>0.01&&d.y>0.0){
    float t=(uCloudH-uCamY)/max(d.y,0.03);
    vec2 p=d.xz*t*0.00045+uCloudOff;
    float n=fbm2(p,5)*0.5+0.5;
    float dens=smoothstep(1.0-uCloudCov,1.0-uCloudCov+0.32,n);
    float n2=fbm2(p+uSunDir.xz*0.08,4)*0.5+0.5;
    float lit=clamp(0.55+(n-n2)*3.0,0.15,1.2);
    float fw=pow(max(dot(d,uSunDir),0.0),5.0);
    vec3 cc=uCloudShade+uCloudLit*lit*(1.0+fw*1.8);
    cc+=uSunset*0.7*exp(-d.y*4.0);
    cc+=vec3(0.75,0.8,1.0)*uFlash*dens*3.0;
    float horiz=smoothstep(0.0,0.12,d.y);
    float a=dens*horiz*0.92;
    vec3 lejos=spSky(d);
    cc=mix(cc,lejos,clamp(1.0-exp(-t*0.00006*uDensVis),0.0,0.85));
    col=mix(col,cc,a);
  }
  col+=vec3(0.6,0.65,1.0)*uFlash*0.25*sobre;
  gl_FragColor=vec4(col,1.0);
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
varying vec3 vCol;
void main(){
  vec4 mv=modelViewMatrix*vec4(position,1.0);
  gl_Position=projectionMatrix*mv;
  gl_Position.z=gl_Position.w*0.99998;
  vec3 wd=normalize((modelMatrix*vec4(position,0.0)).xyz);
  float alt=smoothstep(-0.02,0.12,wd.y);
  float tw=1.0+uTwinkle*0.45*sin(uT*(3.0+aMag*7.0)+position.x*0.01)*(1.0-alt*0.6);
  float b=aMag*uStarK*alt*tw;
  vCol=aCol*b;
  gl_PointSize=uPx*(1.0+aMag*1.8);
}`;
const ESTRELLAS_FRAG = /* glsl */`
varying vec3 vCol;
void main(){
  vec2 c=gl_PointCoord-0.5;
  float d=length(c);
  float a=smoothstep(0.5,0.0,d);
  gl_FragColor=vec4(vCol*a*a,1.0);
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

function crearCielo(P, U, cfg) {
  const rng = makeRng(P.seed, 'cielo');
  const grupo = new THREE.Group(); grupo.name = 'sp-cielo';
  const radio = cfg.radio;
  const ring = P.cielo.anillos;
  const padre = P.cielo.padre && P.esLuna ? P.cielo.padre : null;
  const padreCols = (padre?.colores || []).slice(0, 6);
  while (padreCols.length < 6) padreCols.push(padreCols[padreCols.length - 1]?.clone() || new THREE.Color(0.6, 0.5, 0.4));

  // ejes: latitud del sitio → eje de rotación del planeta en el marco local (norte = -Z, este = +X)
  const lat = P.latitud;
  const eje = V3(0, Math.sin(lat), -Math.cos(lat)).normalize();
  const galN = V3(rng.range(-1, 1), rng.range(-0.3, 0.6), rng.range(-1, 1)).normalize();
  const galH = rng.range(0.68, 0.86);

  const u = {
    uT: U.uT, uSunDir: U.uSunDir, uZenith: U.uZenith, uHorizon: U.uHorizon, uSunGlow: U.uSunGlow, uSunset: U.uSunset,
    uFogDens: U.uFogDens, uFogFall: U.uFogFall, uFogBase: U.uFogBase, uViewDist: U.uViewDist, uNight: U.uNight,
    uSunCol: { value: new THREE.Color(1, 1, 1) }, uSunCos: { value: Math.cos(0.0095 * P.cielo.estrella.tam) },
    uDensVis: { value: clamp(P.densAtmo, 0, 1) }, uStarK: { value: 0 }, uGalN: { value: galN },
    uGalCol1: { value: hsl(galH, 0.55, 0.28) }, uGalCol2: { value: hsl(galH - 0.16, 0.5, 0.5) },
    uCloudCov: { value: P.cielo.nubes }, uCloudCol: { value: P.cielo.colorNubes.clone() }, uCloudLit: { value: new THREE.Color() }, uCloudShade: { value: new THREE.Color() },
    uCloudOff: { value: new THREE.Vector2(rng.range(0, 50), rng.range(0, 50)) }, uCloudH: { value: lerp(900, 2600, rng()) }, uCamY: { value: 0 },
    uAurora: { value: 0 }, uAuroraCol: { value: P.cielo.colorAurora.clone() }, uFlash: { value: 0 },
    uRingOn: { value: 0 }, uRingC: { value: V3() }, uRingN: { value: V3(0, 1, 0) }, uRingIn: { value: 1.3 }, uRingOut: { value: 2.3 }, uRingOp: { value: 0.7 },
    uRingA: { value: new THREE.Color() }, uRingB: { value: new THREE.Color() }, uRingFreq: { value: 60 },
    uPadreOn: { value: padre ? 1 : 0 }, uPadreC: { value: V3() }, uPadreAxis: { value: V3(0, 1, 0) }, uPadreCols: { value: padreCols },
    uPadreBands: { value: padre?.bandas || 14 }, uPadreAtmo: { value: padre?.atmo?.clone() || new THREE.Color() }, uPadreEmis: { value: padre?.emisivo ? padre.emisivo.clone().multiplyScalar(0.6 * (padre.termico || 0.8)) : new THREE.Color(0, 0, 0) },
    uSombraOn: { value: 1 },
  };
  // anillos: del planeta en el que estamos, o del gigante si estamos en una luna
  const anillos = padre ? padre.anillos : ring;
  let padreDir = null;
  if (padre) {
    // el gigante cuelga fijo en el cielo (luna acoplada por marea)
    const az = rng.range(0, TAU), el = rng.range(0.22, 0.62);
    padreDir = V3(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)).normalize();
    const D = padre.distancia;
    u.uPadreC.value.copy(padreDir).multiplyScalar(D);
    u.uPadreAxis.value.set(rng.range(-0.3, 0.3), 1, rng.range(-0.3, 0.3)).normalize();
  }
  if (anillos) {
    u.uRingOn.value = 1;
    u.uRingIn.value = anillos.inner || 1.4; u.uRingOut.value = anillos.outer || 2.4; u.uRingOp.value = clamp(anillos.opacity ?? 0.7, 0.15, 0.95);
    u.uRingA.value = toColor(anillos.colorA ?? 0xd8c8a8); u.uRingB.value = toColor(anillos.colorB ?? 0x8a7a6a); u.uRingFreq.value = anillos.freq || 60;
    if (padre) { u.uRingC.value.copy(u.uPadreC.value); u.uRingN.value.copy(u.uPadreAxis.value); }
    else { u.uRingC.value.set(0, -1, 0); u.uRingN.value.copy(eje); }
  }
  const mat = new THREE.ShaderMaterial({ vertexShader: CIELO_VERT, fragmentShader: CIELO_FRAG, uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: false });
  const domo = new THREE.Mesh(new THREE.SphereGeometry(radio, 64, 32), mat);
  domo.renderOrder = -1000; domo.frustumCulled = false;
  grupo.add(domo);

  // estrellas
  const nE = cfg.estrellas;
  const pos = new Float32Array(nE * 3), mag = new Float32Array(nE), cc = new Float32Array(nE * 3);
  const r2 = makeRng(P.seed, 'estrellas');
  const tmp = V3();
  for (let i = 0; i < nE; i++) {
    // concentración en la banda galáctica
    do { tmp.set(r2() * 2 - 1, r2() * 2 - 1, r2() * 2 - 1); } while (tmp.lengthSq() > 1 || tmp.lengthSq() < 0.01);
    tmp.normalize();
    if (r2() < 0.45) { const b = tmp.dot(galN); tmp.addScaledVector(galN, -b * 0.85).normalize(); }
    tmp.multiplyScalar(radio * 0.96);
    pos[i * 3] = tmp.x; pos[i * 3 + 1] = tmp.y; pos[i * 3 + 2] = tmp.z;
    const m = Math.pow(r2(), 5.5);
    mag[i] = 0.25 + m * 2.2;
    const tc = r2();
    const c = tc < 0.12 ? hsl(0.6, 0.6, 0.8) : tc < 0.25 ? hsl(0.08, 0.7, 0.75) : tc < 0.3 ? hsl(0.02, 0.8, 0.7) : tc < 0.36 ? hsl(0.78, 0.5, 0.8) : hsl(0.12, 0.15, 0.92);
    cc[i * 3] = c.r; cc[i * 3 + 1] = c.g; cc[i * 3 + 2] = c.b;
  }
  const gE = new THREE.BufferGeometry();
  gE.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  gE.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
  gE.setAttribute('aCol', new THREE.BufferAttribute(cc, 3));
  const uE = { uStarK: u.uStarK, uT: U.uT, uTwinkle: { value: clamp(P.densAtmo, 0, 1) }, uPx: { value: cfg.px || 1.6 } };
  const matE = new THREE.ShaderMaterial({ vertexShader: ESTRELLAS_VERT, fragmentShader: ESTRELLAS_FRAG, uniforms: uE, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
  const estrellas = new THREE.Points(gE, matE);
  estrellas.frustumCulled = false; estrellas.renderOrder = -950;
  grupo.add(estrellas);

  // lunas
  const lunas = [];
  for (const L of P.cielo.lunas) {
    const cols = L.colores.slice(0, 4);
    const um = { uSunDir: U.uSunDir, uZenith: U.uZenith, uHorizon: U.uHorizon, uSunGlow: U.uSunGlow, uSunset: U.uSunset, uFogDens: U.uFogDens, uFogFall: U.uFogFall, uFogBase: U.uFogBase, uViewDist: U.uViewDist, uNight: U.uNight, uT: U.uT,
      uCols: { value: cols }, uSunCol: u.uSunCol, uSeed: { value: hashString(String(L.seed)) % 97 }, uWash: { value: 1 } };
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ vertexShader: LUNA_VERT, fragmentShader: LUNA_FRAG, uniforms: um }));
    m.renderOrder = -900; m.frustumCulled = false;
    grupo.add(m);
    lunas.push({ L, m, um, dir: V3() });
  }

  /* --- sol, luces y colores según la hora --- */
  const sol = new THREE.DirectionalLight(0xffffff, 3);
  sol.castShadow = !!cfg.sombras;
  if (sol.castShadow) {
    const s = sol.shadow; s.mapSize.set(cfg.sombras, cfg.sombras);
    const ext = cfg.sombraExt || 60;
    s.camera.left = -ext; s.camera.right = ext; s.camera.top = ext; s.camera.bottom = -ext; s.camera.near = 1; s.camera.far = 900;
    s.bias = -0.0004; s.normalBias = 0.04;
  }
  const hemi = new THREE.HemisphereLight(0x8899cc, 0x332211, 0.6);
  grupo.add(sol, sol.target, hemi);

  const est = P.cielo.estrella.color.clone();
  const atmo = P.cielo.atmo.clone();
  const aH = colorHSL(atmo);
  const dens = P.densAtmo;
  const visDens = smooth(0.03, 0.55, dens);
  // colores del día: si el planeta los trae (mundos exóticos), mandan
  const zenDia = P.cielo.dia ? P.cielo.dia.clone() : hsl(aH.h, clamp(aH.s * 1.15 + 0.1, 0, 1), clamp(aH.l * 0.48, 0.12, 0.42));
  const horDia = P.cielo.horizonte ? P.cielo.horizonte.clone() : mixColor(hsl(aH.h, aH.s * 0.7, clamp(aH.l * 1.05 + 0.08, 0.5, 0.85)), new THREE.Color(1, 1, 1), 0.18);
  const nocheBase = P.cielo.noche ? P.cielo.noche.clone() : mixColor(hsl(0.74, 0.6, 0.035), hsl(aH.h, 0.5, 0.03), 0.35);
  // atardecer: en cielos azules/violetas, cálido; en cielos cálidos (tipo Marte), azul
  const huePuesta = aH.h > 0.4 && aH.h < 0.92 ? 0.03 + (aH.h - 0.4) * 0.12 : fract(aH.h + 0.5);
  const puesta = hsl(huePuesta, 0.85, 0.55);
  const niebla = P.niebla.color ? P.niebla.color.clone() : null;
  const sueloCol = P.pal.tierra[1].clone().multiplyScalar(0.5);

  const _sd = V3(), _q = new THREE.Quaternion();
  const estado = { dia: 1, elev: 0, eclipse: 0, flash: 0, siguienteRayo: 4 + rng() * 10, lunaLuz: 0 };
  function direccionCuerpo(H, decl, out) {
    // H: ángulo horario (0 = mediodía). Sur en el meridiano: M = (0, cos lat, sin lat)
    const M = V3(0, Math.cos(lat), Math.sin(lat));
    const E = V3(1, 0, 0);
    return out.copy(eje).multiplyScalar(Math.sin(decl)).addScaledVector(M, Math.cos(decl) * Math.cos(H)).addScaledVector(E, -Math.cos(decl) * Math.sin(H)).normalize();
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
    estado.dia = dia;
    const crep = smooth(-0.24, -0.02, e) * (1 - smooth(0.04, 0.42, e)) * (1 - ecl);
    U.uNight.value = 1 - smooth(-0.12, 0.08, e);
    // cúpula
    const zen = nocheBase.clone().lerp(zenDia.clone().multiplyScalar(visDens), dia);
    const hor = nocheBase.clone().multiplyScalar(1.8).add(hsl(aH.h, 0.4, 0.02)).lerp(horDia.clone().multiplyScalar(lerp(0.1, 1, visDens)), dia);
    hor.lerp(puesta.clone().multiplyScalar(0.9), crep * 0.55 * visDens);
    zen.lerp(hsl(0.75, 0.5, 0.18), crep * 0.25 * visDens);
    U.uZenith.value.copy(zen); U.uHorizon.value.copy(hor);
    U.uSunset.value.copy(puesta).multiplyScalar(crep * 0.85 * visDens);
    // color del sol que llega al suelo (enrojece cerca del horizonte si hay atmósfera)
    const trans = mixColor(puesta, new THREE.Color(1, 1, 1), smooth(-0.02, 0.32, e));
    const solCol = est.clone().multiply(mixColor(new THREE.Color(1, 1, 1), trans, visDens));
    u.uSunCol.value.copy(solCol).multiplyScalar(1 - ecl);
    U.uSunGlow.value.copy(solCol).multiplyScalar((0.18 + 0.55 * visDens) * smooth(-0.2, 0.05, e) * (1 - ecl));
    U.uSunCol.value.copy(solCol);
    // luces
    sol.color.copy(solCol);
    sol.intensity = 3.1 * smooth(-0.04, 0.12, e) * (1 - ecl) * (extra.sombraCueva ?? 1);
    hemi.color.copy(zen).lerp(hor, 0.5).multiplyScalar(1.1);
    if (P.luzAmbiente) hemi.color.lerp(P.luzAmbiente, 0.5);
    hemi.groundColor.copy(sueloCol).multiplyScalar(0.35 + 0.65 * dia);
    hemi.intensity = lerp(0.5, 1.15, dia) * lerp(0.55, 1, visDens);
    // la luz de luna y el brillo del gigante ayudan de noche
    let luzNoche = 0.0;
    for (const l of lunas) luzNoche += Math.max(0, l.dir.y) * l.L.radioAngular * 6;
    if (padre) luzNoche += 0.6;
    hemi.intensity += (1 - dia) * (0.32 + Math.min(0.45, luzNoche));
    hemi.color.lerp(new THREE.Color(0.42, 0.42, 0.75), (1 - dia) * 0.6);
    // sol direccional que sigue al jugador para las sombras
    sol.position.copy(cam).addScaledVector(_sd, 400);
    sol.target.position.copy(cam);
    sol.target.updateMatrixWorld();
    // niebla
    const base = { pantano: 2.4, hongos: 1.5, oceano: 1.1, archipielago: 1.0, vergel: 1.0, tundra: 1.0, desierto: 0.9, volcan: 1.4, nubes: 0.7 }[P.arq] ?? 0.6;
    U.uFogDens.value = (0.000045 + 0.00022 * dens * base * (0.5 + P.niebla.densidad)) * (1 + crep * 0.6 + (1 - dia) * 0.2);
    U.uFogFall.value = P.arq === 'pantano' ? 0.02 : P.arq === 'nubes' ? 0.004 : 0.0035;
    U.uFogBase.value = (P.arq === 'pantano' ? 0 : 0) + (extra.nivel ?? 0);
    if (niebla) { U.uHorizon.value.lerp(niebla.clone().multiplyScalar(lerp(0.15, 1, dia)), 0.3 * P.niebla.densidad); }
    // estrellas: de noche, o siempre si casi no hay atmósfera
    const sk = P.cielo.estrellasDeDia ? lerp(1, 0.55, dia * visDens) : 1 - smooth(0.0, 0.55, dia * visDens + 0.05);
    u.uStarK.value = sk * (1 - crep * 0.3);
    // nubes
    u.uCloudOff.value.x += dt * 0.0035 * (0.5 + U.uWindK.value);
    u.uCloudOff.value.y += dt * 0.0012;
    u.uCamY.value = cam.y;
    u.uCloudLit.value.copy(P.cielo.colorNubes).multiply(solCol).multiplyScalar(lerp(0.02, 1.25, dia));
    u.uCloudShade.value.copy(P.cielo.colorNubes).multiply(hor).multiplyScalar(lerp(0.15, 0.45, dia));
    // auroras de noche
    u.uAurora.value = P.cielo.auroras * U.uNight.value * (0.6 + 0.4 * Math.sin(U.uT.value * 0.13));
    // relámpagos
    estado.flash = Math.max(0, estado.flash - dt * 5);
    if (P.cielo.rayos > 0) {
      estado.siguienteRayo -= dt;
      if (estado.siguienteRayo < 0) {
        estado.flash = 0.6 + rng() * 0.6; estado.siguienteRayo = (3 + rng() * 14) / P.cielo.rayos;
        extra.onRayo?.(rng());
      } else if (estado.flash > 0.4 && rng() < 0.15) estado.flash *= 0.5;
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
      l.um.uWash.value = lerp(1.0, 0.55, dia * visDens);
    }
    // estrellas y domo siguen a la cámara; las estrellas giran con la noche
    domo.position.copy(cam);
    estrellas.position.copy(cam);
    _q.setFromAxisAngle(eje, -rot);
    estrellas.quaternion.copy(_q);
    u.uGalN.value.copy(galN).applyQuaternion(_q);
    // exposición recomendada: un poco más alta de noche para que se vea algo
    estado.exposicion = lerp(1.55, 0.95, dia) * (P.densAtmo < 0.15 ? 0.9 : 1);
    return estado;
  }
  function dispose() {
    domo.geometry.dispose(); mat.dispose(); gE.dispose(); matE.dispose();
    for (const l of lunas) { l.m.geometry.dispose(); l.m.material.dispose(); }
    sol.dispose?.(); hemi.dispose?.();
  }
  return { grupo, sol, hemi, actualizar, dispose, estado, eje, uniforms: u, padreDir };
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
varying vec3 vW;
varying vec3 vF;
${GLSL_RUIDO}
${GLSL_ATMO}
${GLSL_LAMPARA}
float olas(vec2 p,float k){
  return sn2(p*0.045+uT*vec2(0.021,0.013))*0.5+sn2(p*0.13-uT*vec2(0.03,0.05))*0.22*k+sn2(p*0.41+uT*vec2(0.09,-0.04))*0.08*k*k+sn2(p*1.3-uT*0.14)*0.025*k*k*k;
}
void main(){
  vec2 p=vF.xz;
  vec3 V=normalize(cameraPosition-vW);
  float dist=distance(cameraPosition,vW);
  vec3 col; float alpha=1.0;
  if(uTipo==2){ // lava
    vec2 fl=vec2(uT*0.35,uT*0.22);
    float w=fbm2(p*0.012+fl*0.01,3);
    float n1=fbm2(p*0.045+vec2(w*1.6)+fl*0.02,4)*0.5+0.5;
    float n2=sn2(p*0.18-fl*0.05)*0.5+0.5;
    float corteza=smoothstep(0.42,0.62,n1)*smoothstep(0.25,0.55,n2+0.2);
    float grieta=pow(1.0-abs(sn2(p*0.09+vec2(w))),10.0);
    vec3 cal=uLiq*(3.2+1.8*sin(uT*1.3+n1*9.0))*(0.6+0.6*n2);
    vec3 cor=vec3(0.035,0.02,0.018)*(0.6+0.8*n2)*(uDia*0.8+0.2);
    col=mix(cal,cor,corteza*(1.0-grieta*0.85));
    col+=uLiq*grieta*1.5*corteza;
  } else if(uTipo==3){ // hielo
    float e=0.6;
    float h0=sn2(p*0.02)*1.0+sn2(p*0.11)*0.2;
    vec3 n=normalize(vec3(-(sn2((p+vec2(e,0.0))*0.11)-sn2((p-vec2(e,0.0))*0.11))*0.08,1.0,-(sn2((p+vec2(0.0,e))*0.11)-sn2((p-vec2(0.0,e))*0.11))*0.08));
    float cr=pow(1.0-abs(sn2(p*0.05)),40.0)+pow(1.0-abs(sn2(p*0.17+3.0)),60.0)*0.6;
    float nieve=smoothstep(0.1,0.6,fbm2(p*0.01,3)*0.5+0.5);
    vec3 base=mix(uMar1*1.2,vec3(0.9,0.95,1.0),nieve*0.75);
    base=mix(base,uMar0*0.8,cr*0.6);
    float ndl=max(dot(n,uSunDir),0.0);
    vec3 R=reflect(-V,n); R.y=abs(R.y);
    float fres=0.04+0.5*pow(1.0-max(dot(n,V),0.0),5.0);
    col=base*(uSunCol*ndl*uDia*1.6+uAmb)+spSky(R)*fres*(1.0-nieve*0.7);
    col+=uSunCol*pow(max(dot(R,uSunDir),0.0),300.0)*8.0*(1.0-nieve)*uDia;
    col+=spLampara(vW,n,base);
  } else { // agua o exótico
    float k=exp(-dist/140.0);
    float amp=0.55*exp(-dist/900.0)+0.08;
    float e=0.35+dist*0.004;
    float hx=olas(p+vec2(e,0.0),k)-olas(p-vec2(e,0.0),k);
    float hz=olas(p+vec2(0.0,e),k)-olas(p-vec2(0.0,e),k);
    vec3 n=normalize(vec3(-hx/(2.0*e)*amp,1.0,-hz/(2.0*e)*amp));
    float ndv=max(dot(n,V),0.0);
    float fres=0.02+0.98*pow(1.0-ndv,5.0);
    vec3 R=reflect(-V,n); R.y=abs(R.y)+0.02;
    vec3 refl=spSky(normalize(R));
    vec3 cuerpo=(uTipo==4?uLiq:mix(uMar0,uMar1,0.35))*(uSunCol*max(uSunDir.y,0.0)*0.7*uDia+uAmb*0.8);
    float sss=pow(max(dot(-V,uSunDir),0.0),4.0)*0.0+pow(max(dot(n,uSunDir),0.0),2.0)*0.05;
    col=mix(cuerpo+uMar1*sss*uDia,refl,fres);
    float sp=pow(max(dot(R,uSunDir),0.0),900.0)*90.0+pow(max(dot(R,uSunDir),0.0),70.0)*0.8;
    col+=uSunCol*sp*uDia*step(0.0,uSunDir.y+0.05);
    col+=spLampara(vW,n,uMar1)*0.5;
    if(uTipo==4)col+=uLiq*0.25*(0.5+0.5*sn2(p*0.05+uT*0.1));
    alpha=mix(0.62,1.0,fres);
    alpha=mix(alpha,1.0,smoothstep(60.0,900.0,dist));
  }
  col=spAtmo(col,vW);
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
    uT: U.uT, uCurv: U.uCurv, uSunDir: U.uSunDir, uZenith: U.uZenith, uHorizon: U.uHorizon, uSunGlow: U.uSunGlow, uSunset: U.uSunset,
    uFogDens: U.uFogDens, uFogFall: U.uFogFall, uFogBase: U.uFogBase, uViewDist: U.uViewDist, uNight: U.uNight,
    uLampOn: U.uLampOn, uLampPos: U.uLampPos, uLampDir: U.uLampDir, uLampCol: U.uLampCol,
    uTipo: { value: tipo }, uMar0: { value: P.pal.mar[0].clone() }, uMar1: { value: P.pal.mar[1].clone() }, uLiq: { value: liq.color.clone() },
    uSunCol: U.uSunCol, uDia: { value: 1 }, uAmb: { value: new THREE.Color(0.3, 0.35, 0.45) },
  };
  if (tipo === 2) u.uLiq.value = (P.pal.emisivo || liq.color).clone();
  const transparente = tipo === 1 || tipo === 4;
  const mat = new THREE.ShaderMaterial({ vertexShader: LIQ_VERT, fragmentShader: LIQ_FRAG, uniforms: u, transparent: transparente, depthWrite: !transparente || true });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = transparente ? 5 : 0;
  mesh.name = 'sp-liquido';
  function update(cam, dia, amb) {
    mesh.position.set(Math.round(cam.x / 4) * 4, campo.nivelLiquido, Math.round(cam.z / 4) * 4);
    u.uDia.value = dia;
    u.uAmb.value.copy(amb);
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
  alta:  { res: 32, minSize: 16, niveles: 9, vista: 7000, maxNodos: 1100, presupuesto: 6, sombras: 2048, sombraExt: 70, bloom: true, pr: 1.6, estrellas: 5200, flora: 1, hierba: 1, fauna: 1, particulas: 1, radioFlora: 520, radioHierba: 70 },
  media: { res: 24, minSize: 24, niveles: 8, vista: 5000, maxNodos: 700, presupuesto: 4, sombras: 1024, sombraExt: 50, bloom: true, pr: 1.25, estrellas: 3200, flora: 0.7, hierba: 0.55, fauna: 0.75, particulas: 0.6, radioFlora: 380, radioHierba: 48 },
  baja:  { res: 16, minSize: 32, niveles: 7, vista: 3500, maxNodos: 450, presupuesto: 3, sombras: 0, sombraExt: 40, bloom: false, pr: 1, estrellas: 1800, flora: 0.45, hierba: 0, fauna: 0.5, particulas: 0.3, radioFlora: 260, radioHierba: 0 },
};
const esTactil = () => typeof matchMedia === 'function' && (matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(hover: hover)').matches));

/** Perfil del planeta sin montar nada (para fichas, listados o comprobar si se puede aterrizar). */
export function perfilSuperficie(planeta, opts = {}) { return crearPerfil(planeta, opts); }

export function init(renderer, scene, camera, planeta, opts = {}) {
  if (!renderer || !scene || !camera) throw new Error('superficies.init(renderer, scene, camera, planeta, opciones)');
  const calidad = CALIDADES[opts.calidad] ? opts.calidad : (esTactil() ? 'media' : 'alta');
  const Q = { ...CALIDADES[calidad] };
  const P = crearPerfil(planeta, opts);
  if (!P) throw new Error('Este destino no tiene superficie en la que aterrizar.');
  const U = crearUniformsComunes();
  const Rvis = clamp(P.radioKm * 1000 / 6, 120e3, 1.2e6);
  U.uCurv.value = 1 / (2 * Rvis);
  U.uViewDist.value = Q.vista;
  const t0 = now();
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
  const uPerfil = {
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
  const cielo = crearCielo(P, U, { radio: camera.far * 0.9, estrellas: Q.estrellas, sombras: Q.sombras, sombraExt: Q.sombraExt, px: renderer.getPixelRatio() > 1.2 ? 2.0 : 1.6 });
  raiz.add(cielo.grupo);
  const liquido = crearLiquido(P, U, campo, { radio: Q.vista * 1.15 });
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
    bloom = new UnrealBloomPass(tam.clone(), 0.55, 0.55, 0.86);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }
  montarComposer();

  /* --- tiempo --- */
  let hora = Number.isFinite(opts.hora) ? opts.hora : 16.6;
  const escalaTiempo = opts.escalaTiempo ?? (24 / Math.max(P.duracionDia, 0.5)) * (24 / 1500); // un día del planeta ≈ 25 min reales (escalado por su duración)
  let multTiempo = 1;
  let tiempo = 0;
  let pausado = false, destruido = false;
  let estado = 'cargando';
  const evento = (tipo, detalle = {}) => { try { opts.onEvento?.(tipo, detalle); } catch (e) { console.warn(e); } };

  let resolverListo;
  const ready = new Promise((r) => { resolverListo = r; });
  const camPos = V3();

  function update(dtIn) {
    if (destruido) return;
    const dt = Math.min(Math.max(dtIn || 0, 0), 0.1);
    if (!pausado) {
      tiempo += dt;
      U.uT.value = tiempo;
      if (!P.acopladoMarea || P.esLuna) hora = (hora + dt * escalaTiempo * multTiempo / 3600 * 24 * (P.acopladoMarea ? 0.15 : 1)) % 24;
    }
    // jugador y cámara (o secuencia de aterrizaje)
    const j = jugador.update(pausado ? 0 : dt, estado);
    if (j && j.estado && j.estado !== estado) { estado = j.estado; evento('estado', { estado }); if (estado === 'fin') terminar(); }
    camPos.copy(camera.position);
    // terreno y cielo
    const pend = terreno.update(camPos, estado === 'cargando' ? 40 : Q.presupuesto);
    const sombraCueva = cuevas ? cuevas.luzExterior(camPos) : 1;
    const ec = cielo.actualizar(hora, pausado ? 0 : dt, camPos, { sombraCueva, onRayo: (k) => audio?.trueno(k) });
    renderer.toneMappingExposure = lerp(renderer.toneMappingExposure, ec.exposicion * (opts.exposicion ?? 1) * (cuevas?.exposicion(camPos) ?? 1), damp(2, dt));
    U.uLampPos.value.copy(camPos);
    camera.getWorldDirection(U.uLampDir.value);
    if (liquido) liquido.update(camPos, ec.dia, cielo.hemi.color);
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
    if (opts.render !== false) render();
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
    matTerreno.dispose();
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
    bloom: { strength: 0.55, radius: 0.55, threshold: 0.86 },
    calidad,
    debug: { terreno, cielo, campo, U, jugador, flora, fauna, cuevas, base, P },
  };
  return api;
}

export default init;

/* Acceso interno (pruebas y depuración). No forma parte de la API estable. */
export const _interno = { crearPerfil, crearCampo, crearTerreno, crearMaterialTerreno, crearUniformsComunes, generarTrozo, crearRuido, makeRng };

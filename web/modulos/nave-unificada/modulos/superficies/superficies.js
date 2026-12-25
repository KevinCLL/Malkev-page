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
import * as canon from '../planetas-procedurales/nombres.js';
// El nombre del canon sale del viejo: así cada semilla gasta el mismo azar y da el mismo sitio.
const makeWord = (rng, a = 2, b = 3) => canon.makeWord(makeRng(palabraVieja(rng, a, b), 'palabra'), a, b);
function palabraVieja(rng, a, b) {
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

// Estilos con reglas propias (los mundos exóticos no se parecen a nada: aquí tampoco)
const ESTILO_TIPO = { ecumenopolis: 'ciudad', maquina: 'maquina', 'jaula-dyson': 'maquina', tablero: 'tablero', pixelado: 'pixel', origami: 'papel', acuarela: 'acuarela', vitral: 'vitral', tinta: 'tinta', prismatico: 'prisma', espejo: 'metal', ferrofluido: 'metal', 'lluvia-diamantes': 'diamante', 'colmena-basaltica': 'hexa', resonante: 'ondas', cuantico: 'cuantico' };
const ESTILO_PALABRAS = [[/ciudad|urban|metropoli|asfalto|rascaciel|ecumen/, 'ciudad'], [/engran|maquin|circuit|reloj/, 'maquina'], [/ajedrez|tablero|casilla/, 'tablero'], [/pixel|voxel/, 'pixel'], [/papel|origami|papiro|plegad/, 'papel'], [/vitral|vidriera/, 'vitral'], [/\btinta\b/, 'tinta'], [/acuarela|pigment/, 'acuarela'], [/prisma|arcoiris|iridisc/, 'prisma'], [/diamant/, 'diamante'], [/hexagon|colmena/, 'hexa'], [/chladni|resonan|sonora/, 'ondas'], [/cuantic/, 'cuantico'], [/metal|acero|cromo|mercurio|magnetita|\boro\b/, 'metal']];
const METALES = [[/\boro\b|dorad/, 0xffc658], [/cobre/, 0xf0966a], [/bronce|laton/, 0xdca050], [/\bplata\b|platino/, 0xe6ebf5]];
// Pistas de superficie para tipos exóticos que todavía no traen las suyas
const PISTAS_TIPO = {
  ecumenopolis: { arq: 'rocoso', suelo: 'asfalto de ciudad', paleta: [0x151722, 0x232738, 0x3a4058, 0x6a7090], flora: ['ninguna'], rocas: ['torres', 'cupulas', 'antenas'], particulas: ['lluvia'], clima: ['lluvia', 'niebla'], relieve: 0.1, rugosidad: 0.05, fauna: ['ninguna'], biomas: ['avenidas', 'azoteas'] },
  maquina: { arq: 'rocoso', suelo: 'placas de máquina', paleta: [0x231d1b, 0x5a4330, 0x96713f, 0xd3ad6c], flora: ['ninguna'], rocas: ['engranajes', 'torres', 'antenas', 'columnas'], particulas: ['chispas'], relieve: 0.3, rugosidad: 0.2, biomas: ['planchas de latón', 'pozos de engranajes'] },
  'jaula-dyson': { arq: 'rocoso', suelo: 'paneles de metal', paleta: [0x0f1420, 0x26304a, 0x4a5a80, 0x9fb4dc], flora: ['ninguna'], rocas: ['torres', 'antenas', 'arcos', 'engranajes'], particulas: ['chispas'], relieve: 0.25, rugosidad: 0.1, biomas: ['vigas orbitales'] },
  pixelado: { arq: 'vergel', suelo: 'bloques pixel', paleta: [0x5aa83c, 0x6cc24a, 0x8a6a3c, 0xe8f0f4], flora: ['arboles', 'flores'], rocas: ['bloques'], liquido: { tipo: 'agua', color: 0x3a78e0, nivel: 0.3 }, relieve: 0.5, rugosidad: 0.1, particulas: [], fauna: ['pastadores', 'voladores'], biomas: ['pradera de bloques'] },
  origami: { arq: 'vergel', suelo: 'papel plegado', paleta: [0xf2e8dc, 0xf6b8a8, 0xa8c8e8, 0xfaf6ee], flora: ['arboles'], rocas: ['rocas'], relieve: 0.6, rugosidad: 0.1, particulas: ['hojas'], fauna: ['bandadas'], biomas: ['colinas plegadas'] },
  acuarela: { arq: 'vergel', suelo: 'pigmento de acuarela', paleta: [0x7fb8d8, 0xe8a8c8, 0xf6d898, 0xfdf8f0], flora: ['arboles', 'flores', 'globos'], rocas: ['rocas', 'arcos'], liquido: { tipo: 'agua', color: 0x88b8e8, nivel: 0.3 }, relieve: 0.45, rugosidad: 0.2, particulas: ['burbujas'], fauna: ['flotantes', 'bandadas'], biomas: ['praderas lavadas'] },
  vitral: { arq: 'cristal', suelo: 'vitral', paleta: [0x4a1868, 0xb02860, 0xe89030, 0x38b0c8], flora: ['cristales', 'flores'], rocas: ['cristales', 'arcos', 'agujas'], relieve: 0.45, rugosidad: 0.2, particulas: ['chispas'], fauna: ['flotantes'], biomas: ['llanura de vidrieras'] },
  tinta: { arq: 'vergel', suelo: 'papel y tinta', paleta: [0x101014, 0x6a6a70, 0xd8d4c8, 0xf4f0e6], flora: ['arboles', 'juncos'], rocas: ['agujas', 'monolitos', 'arcos'], relieve: 0.8, rugosidad: 0.4, particulas: [], clima: ['niebla'], fauna: ['bandadas'], niebla: { color: 0xeae6dc, densidad: 0.8 }, cielo: { dia: 0xe8e4d8, horizonte: 0xf4f0e6, noche: 0x18181c }, biomas: ['montañas de tinta'] },
  prismatico: { arq: 'cristal', suelo: 'prismas', paleta: [0x5030c0, 0x20a0d0, 0xd040a0, 0xf8e060], flora: ['cristales', 'zarcillos'], rocas: ['cristales', 'columnas', 'arcos'], relieve: 0.55, rugosidad: 0.3, particulas: ['chispas'], fauna: ['flotantes', 'medusas'], biomas: ['llanura espectral'] },
  'colmena-basaltica': { arq: 'rocoso', suelo: 'basalto', paleta: [0x201c22, 0x3a333a, 0x5a4f55, 0xc08a40], flora: ['liquenes'], rocas: ['columnas', 'rocas', 'agujas'], relieve: 0.7, rugosidad: 0.5, particulas: ['polvo'], fauna: ['reptantes'], biomas: ['calzada hexagonal'] },
  capullo: { arq: 'hongos', suelo: 'seda', paleta: [0xd8c8b8, 0xc09098, 0x8a6078, 0xf0e4d8], flora: ['zarcillos', 'bulbos', 'globos', 'liquenes'], rocas: ['arcos', 'cupulas'], relieve: 0.35, rugosidad: 0.15, particulas: ['esporas'], fauna: ['reptantes', 'flotantes'], biomas: ['pliegues de seda'] },
  'islas-flotantes': { arq: 'vergel', suelo: 'hierba', paleta: [0xb8a878, 0x4a9850, 0x38784a, 0xd8d0c0], flora: ['arboles', 'hierba', 'flores', 'zarcillos'], rocas: ['islas', 'rocas', 'arcos'], relieve: 0.6, rugosidad: 0.4, particulas: ['hojas'], fauna: ['voladores', 'bandadas', 'gigantes'], biomas: ['prado bajo islas flotantes'] },
  toroidal: { arq: 'vergel', suelo: 'hierba violeta', paleta: [0xc8a880, 0x7a58a8, 0x503a80, 0xe0d0f0], flora: ['arboles', 'hierba', 'cristales'], rocas: ['arcos', 'rocas', 'monolitos'], liquido: { tipo: 'agua', color: 0x5878d8, nivel: 0.3 }, relieve: 0.5, rugosidad: 0.4, fauna: ['pastadores', 'voladores'], particulas: ['polen'], biomas: ['ladera interior'] },
  'enana-marron': { arq: 'volcan', suelo: 'costra de hierro', paleta: [0x180c10, 0x3a1418, 0x6a2018, 0xb84820], flora: ['ninguna'], rocas: ['agujas', 'columnas'], liquido: { tipo: 'lava', color: 0xff5a20, nivel: 0.35 }, relieve: 0.5, rugosidad: 0.6, particulas: ['brasas', 'ceniza'], clima: ['rayos', 'auroras'], fauna: ['ninguna'], biomas: ['costra incandescente'] },
  nebular: { arq: 'hongos', suelo: 'polvo de nebulosa', paleta: [0x2a1848, 0x6a2a78, 0xc04a90, 0xf8b0c8], flora: ['globos', 'cristales'], rocas: ['agujas', 'pinaculos', 'islas'], relieve: 0.5, rugosidad: 0.3, particulas: ['chispas', 'luciernagas'], clima: ['auroras', 'niebla'], fauna: ['medusas', 'flotantes'], biomas: ['pilares de polvo'] },
  resonante: { arq: 'desierto', suelo: 'arena sonora', paleta: [0x283048, 0x4a6078, 0xb09870, 0xf0e0b8], flora: ['tubos', 'liquenes'], rocas: ['columnas', 'monolitos', 'arcos'], relieve: 0.4, rugosidad: 0.2, particulas: ['polvo'], fauna: ['flotantes'], biomas: ['ondas de Chladni'] },
  cuantico: { arq: 'cristal', suelo: 'cristal cuántico', paleta: [0x081828, 0x105868, 0x40c8c0, 0xd8fff8], flora: ['cristales', 'globos'], rocas: ['cristales', 'cupulas', 'monolitos', 'islas'], relieve: 0.5, rugosidad: 0.3, particulas: ['chispas', 'luciernagas'], clima: ['auroras'], fauna: ['pastadores', 'medusas'], biomas: ['campo de probabilidades'] },
};

function arqPorPalabras(texto, veto) {
  const t = sinNorm(texto);
  if (!t.trim()) return null;
  for (const [re, a] of PALABRAS_ARQ) if (!veto?.includes(a) && re.test(t)) return a;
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
  let sup = meta.superficie || src.superficie || null;
  const pista = PISTAS_TIPO[String(meta.tipo ?? src.tipo ?? '')];
  if (pista && (!sup || (!(sup.rocas || []).length && !(sup.biomas || []).length))) sup = { ...pista };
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
  if (sup?.arq) arq = sup.arq;
  else if (!arq || sup) { // si el mundo se declara caminable, ni «gigante», ni «nube» ni «abismo» en sus textos lo convierten en gaseoso
    const veto = sup?.caminable === true ? ['gas', 'ninguno'] : null; arq = arqPorPalabras([sup?.suelo, ...(sup?.biomas || []), sup?.plataforma].filter(Boolean).join(' '), veto) || arq || arqPorPalabras(textoTipo, veto) || null;
    if (!arq && veto && veto.includes(arqPorPalabras(textoTipo))) arq = PISTAS_TIPO[tipoCrudo]?.arq || 'hongos';
  }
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
      bandas: Array.isArray(visual?.bands) ? 14 : visual?.bands || rng.range(8, 20), atmo: toColor(visual?.atmoColor ?? [src.atmosfera, src.atmo].find((c) => c != null && (typeof c !== 'string' || /^(#|0x|rgb|hsl)/i.test(c))) ?? 0xffd9a0), // «atmosfera» puede traer su color o su descripción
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
  // nada en la naturaleza es más oscuro que el carbón: con un suelo casi negro, en cuanto baja el sol no se ve por dónde se anda. La tinta y el ajedrez sí lo quieren negro
  if (!['tinta', 'tablero'].includes(ESTILO_TIPO[tipoCrudo])) tierra = tierra.map((c) => { const l = Math.max(1e-3, c.r * 0.3 + c.g * 0.59 + c.b * 0.11); return c.clone().multiplyScalar(Math.hypot(l, arqSup === 'volcan' ? 0.065 : 0.03) / l); });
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
    nubes: clamp(esLuna ? 0 : (Number.isFinite(visualSup?.clouds?.cover) ? visualSup.clouds.cover * 0.5 : visualSup?.clouds ?? (arqSup === 'pantano' ? 0.6 : arqSup === 'vergel' ? 0.4 : arqSup === 'oceano' ? 0.45 : 0.15)), 0, 0.85),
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
  if (ESTILO_TIPO[tipoCrudo] === 'maquina') for (const k of ['antenas', 'engranajes']) if (!rocas.tipos.includes(k)) rocas.tipos.unshift(k); // un planeta máquina sin engranajes no se entiende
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

  if (ESTILO_TIPO[tipoCrudo] === 'tinta') { // tinta china: negros, grises y un solo rojo
    florCol.hoja = [new THREE.Color(0.02, 0.02, 0.026), new THREE.Color(0.05, 0.05, 0.06), new THREE.Color(0.14, 0.14, 0.15)]; florCol.tronco = new THREE.Color(0.025, 0.025, 0.03);
    florCol.flor = [new THREE.Color(0.70, 0.03, 0.03), new THREE.Color(0.55, 0.02, 0.03), new THREE.Color(0.8, 0.12, 0.08)]; florCol.luz = new THREE.Color(0.95, 0.12, 0.08); florCol.luz2 = new THREE.Color(0.9, 0.3, 0.1);
  }

  // Latitud del sitio de aterrizaje, día y estaciones
  const latitud = rng.range(-0.95, 0.95) * (cielo.anillos ? 0.6 : 0.8);
  const inclinacion = visual?.tilt ?? rng.range(-0.4, 0.4);
  const tEst = sinNorm([sup?.suelo, ...(sup?.biomas || [])].join(' '));
  const estilo = ESTILO_TIPO[tipoCrudo] || (sup ? (ESTILO_PALABRAS.find(([re]) => re.test(tEst)) || [])[1] : null) || null;
  // metales con color propio (oro, cobre…): el suelo refleja teñido, como el metal de verdad
  const metal = estilo === 'metal' ? (METALES.find(([re]) => re.test(tEst + ' ' + sinNorm(tipoCrudo))) || [])[1] ?? null : null;
  const P = {
    metal: metal == null ? null : new THREE.Color(metal),
    seed, tipoCrudo, estilo, nombre: nombreSuperficie, nombrePlaneta: nombre, designacion: meta.designacion || '', sector: meta.sector || '',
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

  // Mundos con geometría propia: escalones, facetas, casillas, hexágonos…
  const E = P.estilo;
  function facetas(x, z, T) { // malla triangular gruesa: caras planas y aristas vivas
    const i = Math.floor(x / T), j = Math.floor(z / T), u = x / T - i, v = z / T - j, a = crudo0(i * T, j * T), d = crudo0((i + 1) * T, (j + 1) * T);
    if (hash2(i, j, 71) > 0.5) return u > v ? a + u * (crudo0((i + 1) * T, j * T) - a) + v * (d - crudo0((i + 1) * T, j * T)) : a + v * (crudo0(i * T, (j + 1) * T) - a) + u * (d - crudo0(i * T, (j + 1) * T));
    const b = crudo0((i + 1) * T, j * T), c = crudo0(i * T, (j + 1) * T); return u + v < 1 ? a + u * (b - a) + v * (c - a) : d + (1 - u) * (c - d) + (1 - v) * (b - d);
  }
  function crudo(x, z) {
    switch (E) {
      case 'pixel': { const B = 2; return Math.round(crudo0(Math.floor(x / B + 1e-4) * B + 1, Math.floor(z / B + 1e-4) * B + 1)); }
      case 'tablero': { const cx = Math.floor(x / 24 + 1e-4), cz = Math.floor(z / 24 + 1e-4), X = cx * 24 + 12 + ox, Z = cz * 24 + 12 + oz, d = Math.hypot(cx, cz) * 24; return Math.round(N.fbm(X / 620, Z / 620, 3) * 9) * 0.5 + Math.round(smooth(520, 2600, d) * Math.pow(N.ridged(X / 1500, Z / 1500, 4), 1.6) * 46) * 7; }
      case 'ciudad': return N.fbm((x + ox) / 1500, (z + oz) / 1500, 2) * 14 * (0.3 + R) + smooth(2400, 6500, Math.hypot(x, z)) * 60 * N.fbm((x + ox) / 1900, (z + oz) / 1900, 3);
      case 'maquina': { const L = 16, ci = Math.floor(x / L + 1e-4), cj = Math.floor(z / L + 1e-4), base = crudo0(ci * L + 8, cj * L + 8), u = Math.abs(x / L - ci - 0.5), v = Math.abs(z / L - cj - 0.5); return Math.round(base / 2) * 2 + Math.floor(hash2(ci, cj, 5) * 3) * 0.5 - (Math.max(u, v) > 0.47 ? 0.45 : 0); }
      case 'papel': return facetas(x, z, 17);
      case 'diamante': return facetas(x, z, 11);
      case 'hexa': { const a = 2.9, q = (x * 0.57735 - z / 3) / a, r = z * 2 / 3 / a; let rx = Math.round(q), rz = Math.round(r), ry = Math.round(-q - r); const dx = Math.abs(rx - q), dz = Math.abs(rz - r), dy = Math.abs(ry + q + r); if (dx > dy && dx > dz) rx = -ry - rz; else if (dz >= dy) rz = -rx - ry; const cx = a * 1.73205 * (rx + rz / 2), cz = a * 1.5 * rz; return Math.round((crudo0(cx, cz) + hash2(rx, rz, 9) * 1.5) / 0.45) * 0.45; }
      case 'ondas': return crudo0(x, z) * 0.55 + (1 - smooth(0, 0.30, Math.abs(chladni(x, z)))) * 1.1;
      default: if (arq === 'cristal') { const f = facetas(x, z, 13); return lerp(crudo0(x, z), f, 0.86); } return crudo0(x, z);
    }
  }
  const chladni = (x, z) => Math.sin(x * 0.11) * Math.sin(z * 0.073) + Math.sin(x * 0.047 + 1) * Math.sin(z * 0.131 + 2);
  // Forma cruda por arquetipo (sin plataforma ni cuevas)
  function crudo0(x, z) {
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
        h -= smooth(0.26, 0.02, grieta) * 4.2 * smooth(-0.2, 0.3, C); // más ancha que las celdas de la malla: si no, el borde sale en dientes de sierra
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
  else padY = Math.max(padY, !hayLiq ? -1e9 : liq.tipo === 'hielo' ? 0.35 : margenPad); // también sobre el hielo: si quedaba debajo, no se podía volver a subir a la nave
  // promedio de la zona para que la plataforma no quede en un pozo ni en un pico
  if (arq !== 'nubes') {
    let acc = 0, n = 0;
    for (let k = 0; k < 12; k++) { const b = k / 12 * TAU; acc += H1(Math.cos(b) * padR, Math.sin(b) * padR) + islaExtra; n++; }
    padY = Math.max(padY, lerp(padY, acc / n, 0.5));
  }

  const lomas = []; // cerros que levanta el módulo de cuevas donde el terreno es demasiado llano: { x, z, r, h }
  const cuevas = []; // las añade el módulo de cuevas: { corredor: { x0,z0,dx,dz,largo,ancho,suelo0,suelo1 } }

  function altura(x, z) {
    if (arq === 'nubes') return crudo(x, z);
    let h = H1(x, z);
    const d = Math.hypot(x, z);
    if (islaExtra > 0) h += islaExtra * (1 - smooth(padR, padR + 380, d));
    if (d < padR + 60) h = lerp(padY, h, smooth(padR + 4, padR + 60, d));
    for (let i = 0; i < lomas.length; i++) { const l = lomas[i], q = Math.hypot(x - l.x, z - l.z) + N.n2(x / 34, z / 34) * 7; if (q < l.r) { const w = smooth(l.r, l.r * 0.42, q); h = Math.max(h, lerp(h, l.h + N.n2(x / 21 + 7, z / 21) * 1.7 + N.n2(x / 6.5, z / 6.5 - 4) * 0.35, w)); } }
    for (let i = 0; i < cuevas.length; i++) {
      const c = cuevas[i].corredor; if (!c) continue;
      const rx = x - c.x0, rz = z - c.z0;
      const u = rx * c.dx + rz * c.dz, v = -rx * c.dz + rz * c.dx;
      if (u < -c.largo - 8 || u > 3.1 || Math.abs(v) > c.ancho + 8) continue;
      const k = clamp((u + c.largo) / c.largo, 0, 1);
      const suelo = lerp(c.suelo1, c.suelo0, k);
      const wv = smooth(c.ancho + 6, c.ancho, Math.abs(v)) * smooth(-c.largo - 8, -c.largo + 2, u) * smooth(3.1, 1.4, u);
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
  /** Sitios sin hierba por una cueva: el sendero de entrada y el borde de la sima. */
  function vetado(x, z) {
    for (const c of cuevas) { if (Math.hypot(x - c.cx, z - c.cz) < c.boca) return true; const k = c.corredor; if (!k) continue; const rx = x - k.x0, rz = z - k.z0, u = rx * k.dx + rz * k.dz, v = -rx * k.dz + rz * k.dx; if (u > -k.largo * 0.85 && u < 3.2 && Math.abs(v) < k.ancho - (u < -1 ? 1.3 : 0)) return true; }
    return false;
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
  const nieve = E && E !== 'metal' ? (E === 'pixel' ? rango * 0.45 : 1e5) : arq === 'hielo' ? -1e4 : arq === 'nubes' ? 1e5 : P.temperatura < -25 ? -1e4 : P.temperatura < -5 ? rango * 0.2 : P.temperatura > 35 ? 1e5 : lerp(rango * 0.35, rango * 1.2, smooth(-5, 30, P.temperatura));

  return {
    arq, arqId: ARQ_ID[arq] ?? 0, altura, bio, vetado, suelo, normal, pendiente, invalidarCache,
    get pasoFino() { return pasoFino; }, set pasoFino(v) { pasoFino = v; invalidarCache(); },
    nivelLiquido: hayLiq ? 0 : (arq === 'nubes' ? -1e5 : -1e5), liquido: hayLiq ? liq : null,
    hMin: est.min, hMax: est.max, nieve,
    pad: { x: 0, z: 0, y: padY, r: padR, cubierta: arq === 'nubes' ? 26 : 13 }, cuevas, lomas, viento: { x: ca, z: sa },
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
    uMojado: { value: 0 }, // suelo mojado por la lluvia
    uLluvia: { value: 0 },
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
    uSombraRel: { value: null }, uSombraRelP: { value: new THREE.Vector4(0, 0, 0, 1) }, uSombraRelQ: { value: new THREE.Vector2() }, // sombra del relieve (05-sombra.js)
    uFondo: { value: 0 }, // luz del cielo de más donde el relieve tapa el sol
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
  float mu=clamp(dot(dir,uSunDir),0.0,1.0); // con tope: con 1,05 elevado a 420 sale un destello infinito y el halo deja la pantalla en negro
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

// Sombra de las nubes (la misma densidad que se ve en el cielo) y del relieve lejano sobre el paisaje.
const GLSL_SOMBRA_NUBE = /* glsl */`
uniform sampler2D uTexN;
uniform vec2 uCloudOff;
uniform float uCloudH;
uniform float uCloudCov;
uniform float uSombraNube;
uniform sampler2D uSombraRel;
uniform vec4 uSombraRelP;
uniform vec2 uSombraRelQ;
uniform float uFondo;
float spSombraRelieve(vec3 wp){
  vec2 q=(wp.xz-uSombraRelP.xy)*uSombraRelP.z; float b=max(abs(q.x),abs(q.y));
  vec2 s=texture2D(uSombraRel,q+0.5).xy,d=wp.xz-cameraPosition.xz;
  float y=wp.y+dot(d,d)*uSombraRelQ.y-uSombraRelQ.x-mix(s.x,s.y,uSombraRelP.w);
  return mix(1.0,smoothstep(-4.0,-0.5,y),smoothstep(0.5,0.42,b));
}
float spNubes(vec3 wp){
  if(uSombraNube<0.01)return 1.0;
  vec2 p=(wp.xz-cameraPosition.xz+uSunDir.xz/max(uSunDir.y,0.15)*max(uCloudH-wp.y,60.0))*0.000105+uCloudOff;
  vec4 a=texture2D(uTexN,p);
  float n=a.r*0.56+a.g*0.30+texture2D(uTexN,p*4.7+0.31).g*0.14;
  float th=mix(0.80,0.40,uCloudCov);
  return 1.0-smoothstep(th-0.03,th+0.17,n)*uSombraNube;
}
float spSombraNube(vec3 wp){ return spSombraRelieve(wp)*spNubes(wp); }
`;

// reflejo barato del cielo en metales, cristales y agua tranquila
const GLSL_ESPEJO = /* glsl */`
uniform vec3 uSueloRef;
vec3 spEspejo(vec3 v,vec3 n,float rug){
  vec3 r=reflect(v,n);
  vec3 arriba=spSky(normalize(vec3(r.x,abs(r.y)+rug*0.25,r.z)));
  float nb=texture2D(uTexN,r.xz/(abs(r.y)+0.35)*0.10+uCloudOff*0.2).r;
  arriba+=uHorizon*smoothstep(0.52,0.75,nb)*0.35*(1.0-rug);
  return mix(uSueloRef*(0.10+0.90*uDia)+uHorizon*0.12,arriba,smoothstep(-0.25-rug*0.5,0.12+rug*0.5,r.y));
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

// el mapa de sombras cercano se apaga hacia su borde: si no, el corte se ve como un cuadrado que se mueve con la cámara
const LUCES_CON_BORDE = THREE.ShaderChunk.lights_fragment_begin.replace(/(directLight\.color \*= \( directLight\.visible && receiveShadow \) \? )(getShadow\( directionalShadowMap\[ i \][^;]*?\))( : 1\.0;)/, '$1mix(1.0,$2,spBordeSombra(vDirectionalShadowCoord[ i ]))$3');
const GLSL_BORDE_SOMBRA = 'float spBordeSombra(vec4 c){ vec2 q=abs(c.xy/c.w-0.5)*2.0; return smoothstep(1.0,0.72,max(q.x,q.y)); }\n';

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
    fs = fs.replace('#include <common>', '#include <common>\nvarying vec3 vSpWorld;\nuniform float uT;\nuniform float uDia;\n' + (o.ruido ? GLSL_RUIDO : '') + GLSL_ATMO + GLSL_SOMBRA_NUBE + GLSL_BORDE_SOMBRA + GLSL_LAMPARA + (o.fragPars || ''));
    fs = fs.replace('#include <lights_fragment_begin>', LUCES_CON_BORDE);
    if (o.color) fs = fs.replace('#include <color_fragment>', '#include <color_fragment>\n' + o.color);
    if (o.rough) fs = fs.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + o.rough);
    if (o.normal) fs = fs.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + o.normal);
    if (o.emis) fs = fs.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + o.emis);
    // spSo: sol que llega entre el relieve y las nubes (lo usan también los parches de cada material). En la sombra de una montaña se ve más el cielo, como cuando el ojo se acostumbra
    let luz = 'float spRe=spSombraRelieve(vSpWorld),spSo=spRe*spNubes(vSpWorld); reflectedLight.directDiffuse*=spSo; reflectedLight.indirectDiffuse*=1.0+uFondo*(1.0-spRe);\n{ vec3 es=reflectedLight.directSpecular*spSo; reflectedLight.directSpecular=es/(1.0+max(es.r,max(es.g,es.b))*0.11); }\n' + (o.luz || '');
    if (!o.sinLampara) luz += '\nreflectedLight.directDiffuse+=spLampara(vSpWorld,inverseTransformDirection(normal,viewMatrix),diffuseColor.rgb);';
    fs = fs.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + luz);
    fs = fs.replace('#include <opaque_fragment>', (o.final || '') + '\noutgoingLight=clamp(spAtmo(outgoingLight,vSpWorld),0.0,48.0);\n#include <opaque_fragment>');
    sh.vertexShader = vs; sh.fragmentShader = fs;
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

   En Windows, el compilador de Direct3D copia cada función donde se llama y
   despliega los bucles: un sombreador que aquí tarda nada allí puede tardar
   un minuto. Por eso cada material es un programa aparte (MODO se decide al
   compilar), la altura se calcula una sola vez por píxel y el relieve sale
   en una segunda pasada, y los bucles empiezan en uCero, que siempre vale 0
   pero el compilador no lo sabe. `pruebas/direct3d/` mide lo que tarda cada uno.
   --------------------------------------------------------------------- */
const HORNO_VERT = 'in vec3 position;\nout vec2 vUv;\nvoid main(){vUv=position.xy*0.5+0.5;gl_Position=vec4(position.xy,0.0,1.0);}';
const GLSL_TILE = /* glsl */`
precision highp float;
precision highp int;
in vec2 vUv;
out vec4 fSal;
uniform float uSal;
uniform int uCero;
float tH(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)+uSal); p3+=dot(p3,p3.yzx+33.33); return fract((p3.x+p3.y)*p3.z); }
vec2 tH2(vec2 p){ vec3 p3=fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)+uSal); p3+=dot(p3,p3.yzx+33.33); return fract((p3.xx+p3.yz)*p3.zy); }
vec2 tG(vec2 c){ float a=tH(c)*6.2831853; return vec2(cos(a),sin(a)); }
float tN(vec2 p,vec2 per){
  vec2 i=floor(p),f=fract(p); vec2 u=f*f*f*(f*(f*6.0-15.0)+10.0);
  vec2 a=mod(i,per),b=mod(i+1.0,per);
  float n00=dot(tG(a),f),n10=dot(tG(vec2(b.x,a.y)),f-vec2(1.0,0.0)),n01=dot(tG(vec2(a.x,b.y)),f-vec2(0.0,1.0)),n11=dot(tG(b),f-vec2(1.0));
  return mix(mix(n00,n10,u.x),mix(n01,n11,u.x),u.y)*1.5;
}
float tF2(vec2 uv,vec2 f,int oct){ float a=0.5,s=0.0,n=0.0; for(int i=uCero;i<oct;i++){ s+=a*tN(uv*f,f); n+=a; f*=2.0; a*=0.5; } return s/n; }
float tF(vec2 uv,float f,int oct){ return tF2(uv,vec2(f),oct); }
vec3 tW(vec2 uv,float f,float jit){
  vec2 p=uv*f; vec2 i=floor(p),fr=fract(p); float d1=9.0,d2=9.0,id=0.0;
  for(int y=uCero-1;y<=1;y++)for(int x=uCero-1;x<=1;x++){ vec2 g=vec2(float(x),float(y)); vec2 c=mod(i+g,f); vec2 o=0.5+(tH2(c)-0.5)*jit; vec2 r=g+o-fr; float d=dot(r,r); if(d<d1){d2=d1;d1=d;id=tH(c+7.7);}else if(d<d2)d2=d; }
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
  fSal=clamp(vec4(r,w,cr,h),0.0,1.0);
}`;

// Detalle de materiales: alt(uv) = (altura, tono). La altura va de -1 a 3, repartida en tres canales (24 bits), y el tono en el cuarto.
const materialFrag = (modo) => `#define MODO ${modo}\n` + GLSL_TILE + /* glsl */`
float domo(vec3 w,float a,float b,float dens){ float s=a+b*fract(w.z*7.31); return step(1.0-dens,w.z)*sqrt(max(0.0,1.0-(w.x*w.x)/(s*s))); }
vec2 alt(vec2 uv){
#if MODO!=3 && MODO!=7 && MODO!=10 && MODO!=11
  float f1=tF(uv,5.0,6)*0.5+0.5;
  float gr=tF(uv,72.0,3)*0.5+0.5;
#endif
#if MODO==0 // tierra con guijarros
    vec2 q=uv+vec2(tN(uv*9.0,vec2(9.0)),tN(uv*9.0+4.0,vec2(9.0)))*0.006;
    vec3 a=tW(q,15.0,0.9),b=tW(q+0.21,38.0,0.9),c=tW(uv,90.0,0.9);
    float p=domo(a,0.16,0.2,0.34),p2=domo(b,0.18,0.2,0.5),p3=domo(c,0.2,0.2,0.6);
    float h=f1*0.34+gr*0.10+max(p*0.42,max(p2*0.2,p3*0.08));
    float t=0.36+0.26*f1+0.14*gr+p*(fract(a.z*13.7)-0.35)*0.5+p2*(1.0-p)*(fract(b.z*13.7)-0.4)*0.4;
    return vec2(h,t);
#elif MODO==1 // arena con rizos
    float wv=tF(uv,3.0,4);
    float ph=fract((uv.y+wv*0.055)*23.0);
    float rz=ph<0.68?ph/0.68:(1.0-ph)/0.32; rz=rz*rz*(3.0-2.0*rz);
    float am=smoothstep(-0.35,0.45,tF(uv+0.37,3.0,3));
    return vec2(rz*(0.12+0.34*am)+gr*0.07+f1*0.22,0.40+0.12*rz*am+0.18*(gr-0.5)+0.12*f1);
#elif MODO==2 // nieve y escarcha
    float s=tF2(uv,vec2(3.0,9.0),5)*0.5+0.5;
    float c=pow(tH(floor(uv*512.0)),24.0);
    return vec2(s*0.42+f1*0.2+gr*0.05,0.46+0.12*s+c*0.35);
#elif MODO==3 // musgo y hierba corta
    vec3 a=tW(uv+tF(uv,8.0,3)*0.02,46.0,1.0),b=tW(uv+0.4,95.0,1.0);
    float m=(1.0-a.x)*0.6+(1.0-b.x)*0.4;
    float cl=tF(uv,7.0,4)*0.5+0.5;
    return vec2(m*0.5+cl*0.4,0.16+0.42*m+0.22*cl+0.12*(a.z-0.5));
#elif MODO==4 // costra volcánica
    vec2 q=uv+vec2(tF(uv,4.0,4),tF(uv+0.5,4.0,4))*0.05;
    vec3 a=tW(q,8.0,0.95),b=tW(uv,34.0,0.95);
    float e=smoothstep(0.0,0.16,a.y-a.x);
    float po=1.0-domo(b,0.12,0.22,0.55);
    float rg=pow(max(1.0-abs(tF(q,9.0,5)),0.0),2.0);
    return vec2(e*(0.26+0.22*a.z)+rg*0.26+po*0.14+gr*0.06,(0.24+0.2*rg+0.16*gr+0.16*a.z)*mix(0.45,1.0,e));
#elif MODO==5 // regolito con microcráteres
    float h=f1*0.3+gr*0.08,t=0.42+0.16*f1+0.12*(gr-0.5);
    for(int i=uCero;i<3;i++){
      float fi=float(i); float fr=fi<0.5?6.0:fi<1.5?15.0:37.0;
      vec3 a=tW(uv+0.17*fi,fr,0.9); float s=0.16+0.2*fract(a.z*5.7); float r=a.x/s;
      float on=step(0.45,a.z);
      float cr=(r<1.0?r*r-1.0:0.0)+exp(-(r-1.0)*(r-1.0)*18.0)*0.4;
      h+=on*cr*(0.17-0.045*fi); t+=on*exp(-(r-1.0)*(r-1.0)*12.0)*0.06;
    }
    vec3 c=tW(uv+0.63,48.0,0.9); float p=domo(c,0.14,0.2,0.22);
    return vec2(h+p*0.12+0.18,t+p*(fract(c.z*17.0)-0.5)*0.3);
#elif MODO==6 // roca fracturada con estratos
    vec2 q=uv+vec2(tF(uv,3.0,4),tF(uv+0.5,3.0,4))*0.06;
    float r=pow(max(1.0-abs(tF(q,4.0,6)),0.0),2.2);
    float st=tF2(vec2(uv.x,uv.y+tF(uv,2.0,3)*0.05),vec2(2.0,13.0),4)*0.5+0.5;
    vec3 a=tW(vec2(q.x,q.y),6.0,0.95),b=tW(q+0.3,17.0,0.95);
    float e=smoothstep(0.0,0.07,a.y-a.x),e2=smoothstep(0.0,0.09,b.y-b.x);
    float h=r*0.28+st*0.3+a.z*0.2+b.z*0.08+gr*0.05;
    return vec2(h*mix(0.5,1.0,e)*mix(0.8,1.0,e2),(0.2+0.26*r+0.3*st+0.1*gr+0.1*(a.z-0.5))*mix(0.45,1.0,e)*mix(0.75,1.0,e2));
#elif MODO==7 // oleaje
    float h=0.0;
    h+=tF2(uv,vec2(4.0,7.0),4)*0.5; h+=tF2(uv+0.37,vec2(9.0,6.0),4)*0.35;
    float c=1.0-abs(tF2(uv+0.71,vec2(6.0,11.0),4)); h+=c*c*0.35;
    return vec2(h*0.5+0.5,c);
#elif MODO==8 // barro y charcos
    float m=smoothstep(0.36,0.62,tF(uv,6.0,5)*0.5+0.5);
    vec3 a=tW(uv+tF(uv,5.0,3)*0.03,11.0,1.0);
    return vec2(m*0.45+(1.0-a.x)*0.12*m+gr*0.04*m,0.22+0.34*m+0.08*gr);
#elif MODO==9 // placas técnicas
    vec2 g=uv*8.0; vec2 c=floor(g); float k=tH(c);
    if(k>0.55){ g=uv*vec2(8.0,16.0); c=floor(g)+31.0; } else if(k>0.3){ g=uv*vec2(16.0,8.0); c=floor(g)+57.0; }
    vec2 f=abs(fract(g)-0.5); float b=smoothstep(0.5,0.455,max(f.x,f.y)); float id=tH(c);
    vec2 r=abs(f-0.40); float rv=smoothstep(0.035,0.02,length(r));
    float ln=step(0.72,id)*step(0.5,fract(uv.x*64.0))*step(max(f.x,f.y),0.36);
    return vec2(b*(0.35+0.35*id)+rv*0.12*b-ln*0.12,(0.3+0.34*id)*mix(0.35,1.0,b)+0.1*(gr-0.5)-ln*0.12);
#elif MODO==10 // facetas de cristal
    vec3 a=tW(uv,7.0,1.0),b=tW(uv+0.41,16.0,1.0);
    vec2 d=vec2(cos(a.z*6.283),sin(a.z*6.283)),d2=vec2(cos(b.z*6.283),sin(b.z*6.283));
    float h=a.x*0.7+a.z*0.5+b.x*0.16+b.z*0.1; float e=smoothstep(0.0,0.05,a.y-a.x);
    return vec2(h*mix(0.8,1.0,e),0.24+0.42*a.z+0.18*b.z+(1.0-e)*0.25);
#elif MODO==11 // copos de nube
    float w=(1.0-tW(uv,5.0,1.0).x)*0.6+(1.0-tW(uv,11.0,1.0).x)*0.3+(1.0-tW(uv,23.0,1.0).x)*0.12;
    return vec2(w*0.8,0.3+0.3*w);
#elif MODO==12 // baldosas y bloques
    vec2 g=uv*8.0; vec2 c=floor(g); vec2 f=abs(fract(g)-0.5); float b=smoothstep(0.5,0.44,max(f.x,f.y));
    float pr=mod(c.x+c.y,2.0);
    return vec2(b*(0.4+0.12*tH(c)),mix(0.3,mix(0.34,0.66,pr)+0.06*(tH(c)-0.5),b)+0.04*(gr-0.5));
#else // 13: hielo con vetas
  vec2 q=uv+vec2(tF(uv,3.0,4),tF(uv+0.5,3.0,4))*0.07;
  vec3 a=tW(q,5.0,0.95),b=tW(q+0.2,13.0,0.95);
  float e=1.0-smoothstep(0.0,0.045,a.y-a.x),e2=1.0-smoothstep(0.0,0.05,b.y-b.x);
  return vec2(f1*0.4+0.25-e*0.16-e2*0.06+gr*0.03,0.46+0.2*f1-e*0.2+e2*0.08);
#endif
}
void main(){
  vec2 c=alt(vUv); float h=clamp((c.x+1.0)*0.25,0.0,0.999999);
  vec3 p=fract(h*vec3(1.0,255.0,65025.0)); p.xy-=p.yz/255.0;
  fSal=vec4(p,clamp(c.y,0.0,1.0));
}`;
// Segunda pasada: del relieve de alrededor sale la normal. Salida: normal.xz, altura, tono.
const RELIEVE_FRAG = /* glsl */`
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uAlt;
uniform float uFuerza;
uniform int uTam;
out vec4 fSal;
vec4 lee(ivec2 p){ return texelFetch(uAlt,(p+uTam)&(uTam-1),0); }
float alto(vec4 c){ return dot(c.rgb,vec3(1.0,1.0/255.0,1.0/65025.0))*4.0-1.0; }
void main(){
  ivec2 p=ivec2(gl_FragCoord.xy); vec4 c=lee(p);
  float hx=alto(lee(p+ivec2(1,0)))-alto(lee(p-ivec2(1,0))),hy=alto(lee(p+ivec2(0,1)))-alto(lee(p-ivec2(0,1)));
  float k=uFuerza*float(uTam)*0.5; vec3 n=normalize(vec3(-hx*k,1.0,-hy*k));
  fSal=vec4(n.x*0.5+0.5,n.z*0.5+0.5,clamp(alto(c),0.0,1.0),c.a);
}`;

const NEBULOSA_FRAG = /* glsl */`
precision highp float;
precision highp int;
in vec2 vUv;
out vec4 fSal;
uniform int uCero;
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
float f3(vec3 p,int o){ float a=0.5,s=0.0,n=0.0; for(int i=uCero;i<o;i++){ s+=a*n3(p); n+=a; p=p*2.03+vec3(7.1,3.7,5.3); a*=0.52; } return s/n; }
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
  float fil=pow(max(1.0-abs(f3(d*5.2+w*3.0+71.0,6)*2.0-1.0),0.0),3.0);
  c+=uNc[3]*smoothstep(0.80,1.05,r1)*(0.25+1.3*fil)*0.75;
  c+=uNc[4]*smoothstep(0.86,1.08,r2)*(0.25+1.3*fil)*0.7;
  // polvo de estrellas sin resolver
  vec3 g=floor(d*190.0); float s=h3(g+3.0);
  vec3 cf=fract(d*190.0)-0.5; float pt=smoothstep(0.42,0.05,length(cf));
  c+=vec3(0.85,0.85,1.0)*pt*step(0.955-0.05*banda,s)*(0.10+0.5*banda)*(1.0-polvo*0.8)*fract(s*91.7);
  fSal=vec4(sqrt(clamp(c*0.55,0.0,1.0)),1.0);
}`;

/* Programas del horno: 'ruido', 'nebulosa', 'relieve' y 'm<modo>'. Se comparten por renderer para poder compilarlos antes y en paralelo. */
const HORNOS = new WeakMap();
function piezaHorno(renderer, clave) {
  let H = HORNOS.get(renderer); if (!H) HORNOS.set(renderer, H = new Map());
  let m = H.get(clave);
  if (!m) {
    const uniforms = { uCero: { value: 0 }, uSal: { value: 0 } };
    if (clave === 'relieve') Object.assign(uniforms, { uAlt: { value: null }, uFuerza: { value: 0 }, uTam: { value: 1 } });
    if (clave === 'nebulosa') Object.assign(uniforms, { uCara: { value: 0 }, uGalN: { value: null }, uGalC: { value: null }, uNc: { value: null }, uNubeA: { value: null }, uNubeB: { value: null } });
    m = new THREE.RawShaderMaterial({ name: 'sp-horno-' + clave, glslVersion: THREE.GLSL3, vertexShader: HORNO_VERT, uniforms, depthTest: false, depthWrite: false,
      fragmentShader: clave === 'ruido' ? RUIDO_FRAG : clave === 'nebulosa' ? NEBULOSA_FRAG : clave === 'relieve' ? RELIEVE_FRAG : materialFrag(clave.slice(1)) });
    H.set(clave, m);
  }
  return m;
}
/** Lo que necesita un planeta, para compilarlo sin parar la página antes de llamar a init(). */
function calentarHorno(renderer, P, vivo, alAvanzar) {
  const suelo = materialSuelo(P), claves = new Set(['ruido', 'relieve', 'nebulosa', 'm' + MODO_SUELO[suelo].m, 'm' + MODO_SUELO[materialRoca(P, suelo)].m]);
  if (P.liquido && P.liquido.tipo !== 'lava') claves.add(P.liquido.tipo === 'hielo' ? 'm' + MODO_SUELO.hielo.m : 'm7');
  const esc = new THREE.Scene(), g = new THREE.PlaneGeometry(2, 2); for (const k of claves) esc.add(new THREE.Mesh(g, piezaHorno(renderer, k)));
  const mats = renderer.compile(esc, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)); g.dispose(); return esperarProgramas(renderer, mats instanceof Set ? mats : [], vivo, alAvanzar);
}
function soltarHorno(renderer) { const H = HORNOS.get(renderer); if (H) { for (const m of H.values()) m.dispose(); HORNOS.delete(renderer); } }

function crearHorno(renderer) {
  const esc = new THREE.Scene();
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), null);
  quad.frustumCulled = false; esc.add(quad);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy?.() || 1);
  const objetivos = [];
  function pintar(clave, valores, rt, cara) {
    const m = piezaHorno(renderer, clave); for (const k in valores) m.uniforms[k].value = valores[k]; m.uniformsNeedUpdate = true; quad.material = m;
    const antes = renderer.getRenderTarget(), xr = renderer.xr.enabled, ac = renderer.autoClear, sm = renderer.shadowMap.autoUpdate;
    renderer.xr.enabled = false; renderer.autoClear = true; renderer.shadowMap.autoUpdate = false;
    try { renderer.setRenderTarget(rt, cara); renderer.render(esc, cam); } finally { renderer.setRenderTarget(antes); renderer.xr.enabled = xr; renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sm; }
  }
  const lienzo = (tam) => { const rt = new THREE.WebGLRenderTarget(tam, tam, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, colorSpace: THREE.NoColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso, depthBuffer: false }); objetivos.push(rt); return rt; };
  function plana(clave, valores, tam) { const rt = lienzo(tam); pintar(clave, valores, rt); return rt.texture; }
  /** Suelo, roca, agua…: una pasada con la altura y otra que saca de ella la normal. */
  function material(modo, sal, fuerza, tam) {
    const alt = new THREE.WebGLRenderTarget(tam, tam, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, colorSpace: THREE.NoColorSpace, generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
    pintar('m' + modo, { uSal: sal }, alt); const t = plana('relieve', { uAlt: alt.texture, uFuerza: fuerza, uTam: tam }, tam); piezaHorno(renderer, 'relieve').uniforms.uAlt.value = null; alt.dispose(); return t;
  }
  function cubo(clave, valores, tam) {
    const rt = new THREE.WebGLCubeRenderTarget(tam, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, colorSpace: THREE.NoColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    for (let i = 0; i < 6; i++) { rt.texture.generateMipmaps = i === 5; pintar(clave, { ...valores, uCara: i }, rt, i); }
    objetivos.push(rt); return rt.texture;
  }
  return { plana, material, cubo, dispose() { quad.geometry.dispose(); for (const o of objetivos) o.dispose(); objetivos.length = 0; } };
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
  const sal = () => rng();
  const suelo = materialSuelo(P), roca = materialRoca(P, suelo);
  const mat = (nombre) => { const D = MODO_SUELO[nombre]; return horno.material(D.m, sal(), D.a / D.t, T); };
  const ruido = horno.plana('ruido', { uSal: sal() }, Math.min(512, T));
  const tSuelo = mat(suelo), tRoca = mat(roca);
  const agua = !P.liquido || P.liquido.tipo === 'lava' ? null : P.liquido.tipo === 'hielo' ? mat('hielo') : horno.material(7, sal(), 0.09, Math.min(512, T));
  // nebulosa: colores por semilla, siempre vivos
  const h = rng.pick([0.74, 0.78, 0.83, 0.62, 0.9, 0.52, 0.02]) + rng.range(-0.03, 0.03);
  const dir = () => V3(rng.range(-1, 1), rng.range(-0.2, 1), rng.range(-1, 1)).normalize();
  const galN = V3(rng.range(-1, 1), rng.range(-0.25, 0.55), rng.range(-1, 1)).normalize();
  const galC = V3(rng.range(-1, 1), rng.range(0.1, 0.8), rng.range(-1, 1)); galC.addScaledVector(galN, -galC.dot(galN)).normalize();
  const nebulosa = horno.cubo('nebulosa', {
    uSal: sal(), uGalN: galN, uGalC: galC,
    uNc: [hsl(h, 0.7, 0.34), hsl(h + rng.range(-0.2, 0.2), 0.75, 0.55), hsl(rng.range(0.02, 0.12), 0.8, 0.62), hsl(h + rng.range(0.25, 0.45), 0.85, 0.5), hsl(h - rng.range(0.12, 0.3), 0.85, 0.52)],
    uNubeA: dir(), uNubeB: dir(),
  }, Math.min(Q.nebulosa || 512, 1024));
  soltarHorno(renderer);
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
vec4 spMapaT(ivec2 c){ return texelFetch(uMapa,c&(int(uMapaP.y)-1),0); } // el lado es potencia de dos: el resto con % son cuatro divisiones por téxel
vec4 spMapa(vec2 p){
  vec2 g=p/uMapaP.x; vec2 i=floor(g),f=g-i; ivec2 c=ivec2(i);
  bool x=f.x>f.y; vec4 a=spMapaT(c),d=spMapaT(c+ivec2(1,1)),b=spMapaT(c+(x?ivec2(1,0):ivec2(0,1))); // un solo return: con dos, Direct3D avisa de una variable sin valor
  return x?a+f.x*(b-a)+f.y*(d-b):a+f.x*(d-b)+f.y*(b-a);
}
float spMapaBorde(vec2 p){ vec2 d=abs(p-uMapaP.zw); float r=uMapaP.x*uMapaP.y*0.5; return smoothstep(r*0.97,r*0.80,max(d.x,d.y)); }
`;

function crearMapaLocal(campo, n = 256) { // n, potencia de dos: 256, 128 o 64 según la calidad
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
  const mod = (a) => a & (n - 1);
  function celda(i, j) {
    const x = i * paso, z = j * paso, o = (mod(j) * n + mod(i)) * 4;
    campo.bio(x, z, b);
    data[o] = campo.altura(x, z); data[o + 1] = b[0]; data[o + 2] = b[1]; data[o + 3] = b[3] > 0.5 && campo.vetado(x, z) ? -1 : b[2];
  }
  function update(cam, ms = 1.5) {
    const ni = Math.round(cam.x / paso), nj = Math.round(cam.z / paso);
    if (ci === null || Math.abs(ni - ci) > mitad || Math.abs(nj - cj) > mitad) {
      if (ci !== null) for (let i = 0; i < n * n; i++) data[i * 4] = -1e4; // al saltar lejos, lo de antes no vale: mejor «sin dato» (agua honda, sin hierba) que alturas de otro sitio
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
   Sombra del relieve: hasta qué altura tapa el paisaje la luz en cada
   punto, en un cuadro de unos tres kilómetros. El mapa de sombras de Three
   solo cubre cien metros alrededor de la cámara: sin esto, la sombra de
   una montaña se cortaba en línea recta y por el suelo se veía moverse un
   cuadrado oscuro. Se calcula de una pasada, desde el lado de la luz
   hacia el otro, y se rehace cuando el sol se ha movido un poco.
   --------------------------------------------------------------------- */
function crearSombraRelieve(campo, U, n = 192, paso = 16) {
  // dos estados, uno por canal: el sombreador pasa del uno al otro poco a poco mientras el sol avanza, y el nuevo siempre se calcula en el que no se ve
  let alt = null, ci = 0, cj = 0, v = 0, k = 1, dur = 1, lleva = 0, obra = null; const S = new Float32Array(n * n), luces = [V3(), V3()], y0 = Math.round(campo.suelo(0, 0));
  const datos = new Uint16Array(n * n * 2), tex = new THREE.DataTexture(datos, n, n, THREE.RGFormat, THREE.HalfFloatType); tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.generateMipmaps = false; U.uSombraRel.value = tex; U.uSombraRelQ.value.set(y0, U.uCurv.value);
  /** Las alturas de otro cuadro, por filas: conserva las que siguen dentro. */
  function alturas(o, limite) { while (o.j < n) { const j = o.j++, b = j + o.cj - cj; for (let i = 0; i < n; i++) { const a = i + o.ci - ci; o.H[j * n + i] = alt && a >= 0 && a < n && b >= 0 && b < n ? alt[b * n + a] : campo.altura((o.ci + i) * paso, (o.cj + j) * paso); } if (now() > limite) break; } return o.j >= n; }
  function poner(o) { alt = o.H; ci = o.ci; cj = o.cj; obra = null; }
  function barrer(luz, canal) { // cada línea se apoya en la anterior, la que está más cerca de la luz
    const porX = Math.abs(luz.x) >= Math.abs(luz.z), p = porX ? luz.x : luz.z, q = (porX ? luz.z : luz.x) / Math.max(1e-6, Math.abs(p)), sg = p >= 0 ? 1 : -1, baja = paso * Math.hypot(1, q) * luz.y / Math.max(1e-6, Math.hypot(luz.x, luz.z)), salto = Math.floor(q), f = q - salto, di = porX ? 1 : n, dj = porX ? n : 1;
    for (let a = 0; a < n; a++) { const i = sg > 0 ? n - 1 - a : a, u = (i + sg) * di;
      for (let j = 0; j < n; j++) { const o = i * di + j * dj, w = j + salto; if (!a || w < 0 || w > n - 2) { S[o] = -1e4; continue; } const o0 = u + w * dj, o1 = o0 + dj, x = Math.max(alt[o0], S[o0]), y = Math.max(alt[o1], S[o1]); S[o] = x + (y - x) * f - baja; } }
    for (let i = 0; i < n * n; i++) datos[i * 2 + canal] = THREE.DataUtils.toHalfFloat(clamp(S[i] - y0, -9000, 9000)); tex.needsUpdate = true; luces[canal].copy(luz);
  }
  /** c: centro del cuadro; luz: dirección hacia el sol o la luna. Con `ms`, el primer cuadro se hace por partes: devuelve 1 mientras no esté. */
  function update(c, luz, dt, ms = Infinity) {
    const ni = Math.round(c.x / paso) - n / 2, nj = Math.round(c.z / paso) - n / 2, lejos = alt ? Math.max(Math.abs(ni - ci), Math.abs(nj - cj)) : 1e9, giro = 1 - luz.dot(luces[v]); lleva += dt;
    if (lejos > n / 4 || giro > 6e-4) { // al llegar a otro sitio, o si han cambiado la hora (más de dos grados de golpe): entero y ya
      if (lejos > 0) { if (obra?.ci !== ni || obra.cj !== nj) obra = { ci: ni, cj: nj, j: 0, H: new Float32Array(n * n) }; if (!alturas(obra, now() + ms)) return 1; poner(obra); } barrer(luz, v); k = 1; lleva = 0;
    } else {
      if (!obra && lejos > 9) obra = { ci: ni, cj: nj, j: 0, H: new Float32Array(n * n) }; const lista = obra && (obra.j >= n || alturas(obra, now() + 0.6)); k = Math.min(1, k + dt / dur);
      if (k >= 1 && lista) { poner(obra); barrer(luces[v], v ^= 1); } // el mismo sol en el cuadro nuevo: no se nota el cambio
      else if (k >= 1 && giro > 5e-6) { barrer(luz, v ^= 1); dur = clamp(lleva, 0.05, 3); lleva = 0; k = 0; } // un paso más
    }
    U.uSombraRelP.value.set((ci + (n - 1) / 2) * paso, (cj + (n - 1) / 2) * paso, 1 / (n * paso), v ? k : 1 - k); return 0;
  }
  return { update, dispose() { tex.dispose(); U.uSombraRel.value = null; } };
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
uniform float uSnow; uniform float uNieveOn; uniform int uArq; uniform float uRug;
uniform float uMojado; uniform float uLluvia; uniform vec4 uMetal;
uniform vec2 uLejos; // distancia a la que las plantas pasan a ser color
uniform vec4 uCapA[6]; uniform vec4 uCapB[6]; uniform int uNumCap;
vec3 spNW;
float spRoughK;
float spRefK;
vec3 spEmisT;
float spH2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
// el mismo hash entero que hash2() de JavaScript: así el color sigue a la geometría
float spHE(ivec2 p,int s){uint h=uint(p.x)*374761393u+uint(p.y)*668265263u+uint(s)*2147483647u;h=(h^(h>>13))*1274126177u;h^=h>>16;return float(h>>8)/16777216.0;}
float spFaceta(vec2 q,float T){vec2 g=q/T;ivec2 i=ivec2(floor(g));vec2 f=g-floor(g);int k=spHE(i,71)>0.5?(f.x>f.y?1:2):(f.x+f.y<1.0?3:4);return spHE(i,90+k);}
`;

// Acabados de los mundos con reglas propias: solo se compila el del planeta actual.
const ESTILO_GLSL = {
  ciudad: /* glsl */`
  { vec2 dc=abs(fract(q/64.0+0.5)-0.5)*64.0; float dS=min(dc.x,dc.y); bool ejeZ=dc.x<dc.y;
    vec2 al=ejeZ?vec2(q.y,q.x-round(q.x/64.0)*64.0):vec2(q.x,q.y-round(q.y/64.0)*64.0); float ic=ejeZ?round(q.x/64.0):round(q.y/64.0)+37.0;
    float calle=smoothstep(9.3,9.1,dS),acera=smoothstep(12.6,12.4,dS)*(1.0-calle),cruce=smoothstep(9.4,9.0,max(dc.x,dc.y)); float hc=spH2(vec2(ic,3.0));
    vec3 plaza=mix(uC1,uC2,step(0.5,fract((floor(q.x/2.0)+floor(q.y/2.0))*0.5)))*(0.55+0.5*s1.a); vec3 asf=vec3(0.030,0.032,0.040)*(0.8+0.6*m3.a);
    col=mix(plaza,vec3(0.20,0.21,0.25)*(0.85+0.3*step(0.06,fract(al.x/3.0))),acera); col=mix(col,asf,calle);
    float raya=smoothstep(0.17,0.10,abs(al.y))*step(0.45,fract(al.x/7.0))*(1.0-cruce)*calle; float ceb=step(0.5,fract(al.y/1.3))*smoothstep(9.4,9.6,max(dc.x,dc.y))*smoothstep(12.4,12.2,max(dc.x,dc.y))*calle;
    col=mix(col,vec3(0.75,0.72,0.6),max(raya,ceb*0.8));
    float neon=smoothstep(0.24,0.12,abs(dS-9.7)); spEmisT+=mix(uEmis,uC3,step(0.5,hc))*neon*(0.12+1.5*uNight);
    float sen=sign(al.y),car=smoothstep(0.75,0.35,abs(abs(al.y)-4.3)); float s=al.x*sen+uT*-(13.0+9.0*hc); float ps=s/52.0+spH2(vec2(ic,sen)); float co=fract(ps),hay=step(0.35,spH2(vec2(floor(ps),ic+sen*9.0)));
    float cab=smoothstep(0.0,0.006,co)*smoothstep(0.045,0.004,co); spEmisT+=(sen>0.0?vec3(1.0,0.86,0.62):vec3(1.0,0.10,0.06))*car*cab*hay*calle*(0.5+2.2*uNight);
    float mj=smoothstep(0.50,0.62,m2.r*0.7+m1.g*0.4); spRoughK=mix(0.75,0.08,mj*(calle+acera*0.6)); spRefK=mj*(calle+acera*0.5)*0.9+0.06; spNW=normalize(mix(spNW,wn,max(calle,mj)*0.9)); }`,
  maquina: /* glsl */`
  { vec2 g=q/16.0,f=fract(g)-0.5,id=floor(g); float h1=spH2(id),h2=fract(h1*17.3),sm=max(abs(f.x),abs(f.y)); vec2 p4=f*16.0;
    col*=(0.75+0.5*h2)*mix(1.0,0.22,smoothstep(0.468,0.480,sm)); vec2 rm=abs(abs(p4)-7.0); col*=1.0-0.45*smoothstep(0.26,0.20,length(rm));
    float ln=h1<0.5?abs(p4.x-(h1*4.0-1.0)*5.0):abs(p4.y-(h1*4.0-3.0)*5.0); float tr=smoothstep(0.20,0.09,ln)*step(0.30,h2)*step(sm,0.468)*(1.0-rockK); float s=h1<0.5?q.y:q.x;
    float pul=pow(0.5+0.5*sin(s*0.20-uT*2.6+h1*30.0),18.0); spEmisT+=uEmis*tr*(0.30+3.0*pul)*(0.35+0.9*uNight); col=mix(col,vec3(0.02),tr*0.8);
    float rej=step(0.80,h2)*step(max(abs(p4.x),abs(p4.y)),5.0); float ba=step(0.5,fract(p4.x*1.4)); col=mix(col,vec3(0.015),rej*ba*0.9); spEmisT+=uEmis*rej*ba*0.22*(0.5+0.5*sin(uT*1.3+h1*9.0));
    spRoughK=mix(0.42,0.75,r1.b*0.5); spRefK=0.34; }`,
  tablero: /* glsl */`
  { vec2 id=floor(q/24.0+1e-4); float par=mod(id.x+id.y,2.0); vec2 f=abs(fract(q/24.0)-0.5); float vt=texture2D(uTexN,q*0.021+(m2.rg-0.5)*0.12+par*0.3).b,v2=texture2D(uTexN,q*0.083+m2.gr*0.08).b;
    vec3 cl=mix(vec3(0.80,0.77,0.70),vec3(0.42,0.37,0.33),smoothstep(0.30,0.95,vt)*0.75+smoothstep(0.55,1.0,v2)*0.2); vec3 os=mix(vec3(0.022,0.022,0.030),vec3(0.42,0.34,0.20),smoothstep(0.55,1.0,vt)*0.55+smoothstep(0.75,1.0,v2)*0.2);
    col=mix(cl,os,par); float fi=smoothstep(0.4915,0.4935,max(f.x,f.y))*step(0.9,wn.y); col=mix(col,vec3(0.83,0.57,0.20),fi); spEmisT+=vec3(1.0,0.62,0.22)*fi*(0.02+0.55*uNight);
    spRoughK=0.10; spRefK=0.50; spNW=wn; cav=1.0; }`,
  pixel: /* glsl */`
  { vec2 bq=floor(q*0.5+1e-3); vec2 px=floor(q*4.0); float hp=spH2(px),hb=spH2(bq); float lado=1.0-smoothstep(0.80,0.97,wn.y); vec3 tp=mix(land/max(tono,0.12),uNieve*0.95,step(uSnow,vSpH+hb*6.0))*(0.84+0.30*hp)*(0.92+0.16*hb); { vec3 fn=normalize(cross(dFdx(vSpWorld),dFdy(vSpWorld))+vec3(0.0,1e-12,0.0)); if(fn.y<0.0)fn=-fn; wn=normalize(mix(wn,fn,smoothstep(160.0,60.0,camD))); lado=1.0-smoothstep(0.90,0.985,wn.y); }
    float yb=floor(vSpH*4.0); vec2 lv=abs(wn.x)>abs(wn.z)?vec2(floor(q.y*4.0),yb):vec2(floor(q.x*4.0),yb); float hl=spH2(lv); vec3 dr=mix(vec3(0.36,0.23,0.13),uRoca*1.4,smoothstep(0.35,0.6,m1.r+vSpH*0.004))*(0.75+0.45*hl);
    float cesped=step(fract(vSpH+0.001),1.0)*smoothstep(0.62,0.66,fract(vSpH)+0.12*hl); col=mix(tp,mix(dr,tp*0.9,cesped),lado); vec2 fe=abs(fract(q*0.5)-0.5); col*=1.0-0.18*smoothstep(0.485,0.497,max(fe.x,fe.y))*(1.0-lado); spNW=wn; spRoughK=0.95; cav=1.0; }`,
  papel: /* glsl */`
  { vec3 fn=normalize(cross(dFdx(vSpWorld),dFdy(vSpWorld))+vec3(0.0,1e-12,0.0)); if(fn.y<0.0)fn=-fn; float hh=spFaceta(q,17.0);
    col=mix(mix(uC0,uC3,0.35+0.4*hh),hh>0.66?uC1:uC2,hh>0.45?0.62:0.0)*(0.94+0.10*m3.g+0.05*nC); col=mix(col,vec3(dot(col,vec3(0.333)))*1.15,0.12); spNW=normalize(fn+vec3(nC,0.0,m3.g-0.5)*0.05); spRoughK=0.88; cav=1.0; }`,
  vitral: /* glsl */`
  { vec2 p=vec2(q.x+vSpH*0.35,q.y-vSpH*0.25)/3.6,ip=floor(p),fp=p-ip; float d1=9.0,d2=9.0; vec2 im=vec2(0.0); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)); vec2 o=vec2(spH2(ip+g),spH2(ip+g+41.0)); float d=distance(g+o,fp); if(d<d1){d2=d1;d1=d;im=ip+g;}else if(d<d2)d2=d; }
    float hh=spH2(im+7.0),aw=fwidth(p.x)+fwidth(p.y); float vd=smoothstep(0.05,0.09+aw,d2-d1); vec3 cc=0.5+0.5*cos(6.2831*(hh*0.85+m1.r*0.6+vec3(0.0,0.33,0.67))); cc=mix(cc,spRamp4(uC0,uC1,uC2,uC3,hh)*1.6,0.45); cc*=0.75+0.5*m3.g;
    col=mix(vec3(0.018,0.016,0.022),cc*0.62,vd); spEmisT+=cc*vd*(0.05+0.42*uNight)*(0.6+0.4*sin(uT*0.4+hh*40.0)); spRoughK=mix(0.7,0.07,vd); spRefK=0.40*vd; spNW=normalize(mix(wn,normalize(wn+vec3(hh-0.5,0.0,fract(hh*7.0)-0.5)*0.25),vd)); cav=1.0; }`,
  tinta: /* glsl */`
  { float cur=vSpH/7.0+nB*0.22; float aw=fwidth(cur); float cont=smoothstep(0.05+aw,0.02,abs(fract(cur)-0.5)-0.0*aw); float an=atan(wn.z,wn.x+1e-7)*1.27324,i0=floor(an)*0.785398,i1=i0+0.785398,ond=nC*2.4+nB*3.0; float fq=max(length(dFdx(q)),length(dFdy(q)))*0.73; float tr=mix(sin(dot(q,vec2(-sin(i0),cos(i0)))*4.6+ond),sin(dot(q,vec2(-sin(i1),cos(i1)))*4.6+ond),smoothstep(0.35,0.65,fract(an)))*0.5+0.5; float som=clamp(0.34-dot(wn,uSunDir)*0.55+slope*1.25+(r2.b-0.5)*0.7,0.0,1.0);
    float tr2=smoothstep(som*1.15,som*1.15-0.25,tr)*step(0.12,som); float man=smoothstep(0.56,0.72,m1.r*0.55+m2.g*0.5+slope*0.4); vec3 pap=vec3(0.86,0.84,0.77)*(0.94+0.08*m3.g+0.03*nC); float tin=clamp(max(cont*0.42*smoothstep(700.0,60.0,camD),mix(som*0.55,tr2*0.72,smoothstep(0.42,0.16,fq)*smoothstep(170.0,50.0,camD)))+man*0.30+smoothstep(0.35,0.8,slope)*0.35,0.0,0.96);
    col=mix(pap,vec3(0.020,0.020,0.030),tin); spNW=wn; spRoughK=0.95; cav=1.0; }`,
  acuarela: /* glsl */`
  { float w=m1.r*0.55+m2.g*0.35+vSpH*0.0035+(s2.b-0.4)*0.06; float e=w*7.0,fe=fract(e),ce=floor(e); vec3 a=mix(spRamp4(uC0,uC1,uC2,uC3,fract(ce*0.381)),spRamp4(uC0,uC1,uC2,uC3,fract(ce*0.381+0.381)),smoothstep(0.80,1.0,fe)); float filo=smoothstep(0.72,0.93,fe)*smoothstep(1.0,0.95,fe);
    col=a*(1.0-filo*0.34)*(0.90+0.20*m3.g); col=mix(col,vec3(0.95,0.93,0.89),0.16+0.20*smoothstep(0.55,0.8,m2.a)); col*=1.0-0.10*smoothstep(0.35,0.9,m3.b); spNW=normalize(mix(spNW,wn,0.75)); spRoughK=0.95; cav=mix(cav,1.0,0.7); }`,
  prisma: /* glsl */`
  { vec3 vv=normalize(cameraPosition-vSpWorld); float ih=vSpH*0.010+nA*0.30+nB*0.10+dot(vv,wn)*0.55; vec3 ir=0.5+0.5*cos(6.2831*(ih+vec3(0.0,0.33,0.67))); col=mix(col,ir*tono*0.62,0.74); spEmisT+=ir*ir*(0.03+0.16*uNight); spRoughK=0.20; spRefK=0.30; }`,
  metal: /* glsl */`
  { float lm=dot(col,vec3(0.3,0.59,0.11)),mt=uMetal.w; col=mix(mix(col,vec3(lm)*vec3(0.95,0.98,1.06),0.45),uMetal.rgb*(0.35+1.05*lm),mt); float ox=smoothstep(0.56,0.74,m2.g*0.6+m1.r*0.5)*(1.0-0.75*mt); col=mix(col,uC2*vec3(0.95,0.62,0.42)*0.8,ox*0.35); spRoughK=mix(mix(0.34,0.30+0.22*s2.b,mt),0.7,ox); spRefK=mix(0.80,0.15,ox)*(0.55+0.45*s1.a); col*=mix(mix(0.34,0.95,mt),0.9,ox); spNW=normalize(mix(wn,spNW,mix(0.40,0.62,mt))); }`,
  diamante: /* glsl */`
  { vec3 fn=normalize(cross(dFdx(vSpWorld),dFdy(vSpWorld))+vec3(0.0,1e-12,0.0)); if(fn.y<0.0)fn=-fn; vec3 vv=normalize(vSpWorld-cameraPosition); spNW=normalize(fn+0.18*(spNW-wn)); float hh=spFaceta(q,11.0); vec3 dis=0.5+0.5*cos(6.2831*(hh+dot(fn,vv)*2.0+vec3(0.0,0.33,0.67)));
    col=mix(col,vec3(0.70,0.82,0.95),0.62)*(0.58+0.60*hh)+dis*0.10; vec2 ce=floor(q*6.0); float ch=spH2(ce); float gl=step(0.975,fract(ch*91.7+dot(vv,vec3(23.0,17.0,29.0))+uT*0.05))*smoothstep(0.30,0.05,length(fract(q*6.0)-0.5)); spEmisT+=mix(vec3(1.0),dis,0.5)*gl*4.0*(0.25+0.75*uDia)*smoothstep(70.0,4.0,camD); spRoughK=0.05; spRefK=0.80; }`,
  hexa: /* glsl */`
  { float a=2.9; vec2 h=vec2((q.x*0.57735-q.y/3.0)/a,q.y*2.0/3.0/a); vec3 c3=vec3(h.x,h.y,-h.x-h.y),rn=round(c3),df=abs(rn-c3); if(df.x>df.y&&df.x>df.z)rn.x=-rn.y-rn.z; else if(df.y>df.z)rn.y=-rn.x-rn.z; vec2 cn=vec2(a*1.73205*(rn.x+rn.y*0.5),a*1.5*rn.y); vec2 dl=abs(q-cn); float eh=max(dl.x,dl.x*0.5+dl.y*0.866)/(a*0.866); float hx=spH2(rn.xy);
    float arr=smoothstep(0.75,0.95,wn.y); col=mix(rock*(0.75+0.5*sin(vSpH*7.0+hx*9.0)*0.2),mix(uRoca,uC2,0.35)*(0.70+0.65*hx)*tono,arr); col*=1.0-0.65*smoothstep(0.93,0.985,eh)*arr; float mi=step(0.93,hx)*arr; col=mix(col,uC3*1.1,mi*0.7); spEmisT+=uC3*mi*(0.10+0.8*uNight)*(0.6+0.4*sin(uT+hx*50.0)); spNW=normalize(mix(spNW,wn,arr*0.55)); }`,
  ondas: /* glsl */`
  { float f=sin(q.x*0.11)*sin(q.y*0.073)+sin(q.x*0.047+1.0)*sin(q.y*0.131+2.0); float li=smoothstep(0.30,0.02,abs(f)); col=mix(col*0.55,uC3*tono,li*(1.0-rockK)); float on=pow(0.5+0.5*sin(abs(f)*13.0-uT*2.2),10.0); spEmisT+=uEmis*on*(1.0-li)*0.55*(0.15+0.85*uNight)*(1.0-rockK)*smoothstep(500.0,60.0,camD); }`,
  cuantico: /* glsl */`
  { float a=0.0; for(int i=0;i<4;i++){ vec2 c=(vec2(spH2(vec2(float(i),1.0)),spH2(vec2(float(i),2.0)))-0.5)*420.0; a+=sin(distance(q,c)*0.42-uT*1.6+float(i)); } a*=0.25; float aw=fwidth(a); float li=smoothstep(0.05+aw,0.0,abs(a-0.25))+smoothstep(0.05+aw,0.0,abs(a+0.25)); vec2 re=abs(fract(q/4.0)-0.5); float rj=smoothstep(0.488,0.497,max(re.x,re.y)); float pr=smoothstep(0.35,0.75,m1.r+a*0.2);
    col=mix(col*0.55,uC2*tono,pr*0.35); spEmisT+=mix(uC2,uC3,0.4)*(li*0.7*pr+rj*0.16)*(0.25+0.9*uNight)*smoothstep(420.0,40.0,camD); spRoughK=0.14; spRefK=0.42; }`,
};
const REFLEJO_ARQ = { hielo: 0.22, cristal: 0.22 };
const TERRENO_COLOR = /* glsl */`
{
  // agujeros de las bocas de cueva (solo trozos marcados)
  if(vSpBio.w>0.5){
    vec3 P=vec3(vSpWorld.x,vSpH,vSpWorld.z);
    for(int i=0;i<6;i++){
      if(i>=uNumCap)break;
      vec3 a=uCapA[i].xyz,b=uCapB[i].xyz;
      vec3 ab=b-a;
      float ts=dot(P-a,ab)/dot(ab,ab),tt=clamp(ts,0.0,1.0);
      vec3 c=a+ab*tt;
      float r=uCapA[i].w;
      float suelo=mix(a.y,b.y,tt)-uCapB[i].w;
      if(ts>0.0&&distance(P,c)<r&&P.y>suelo+0.2)discard;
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
  spRoughK=0.93; spRefK=0.0;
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
  /*ESTILO*/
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
  float sn=uNieveOn*smoothstep(uSnow-16.0,uSnow+8.0,vSpH+nA*30.0+(s2.b-0.4)*10.0)*(1.0-smoothstep(0.30,0.46,slope+(r2.b-0.5)*0.15));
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
  if(uMojado>0.01&&vSpH>uSea-0.02){ // lluvia: todo más oscuro y con charcos en lo llano
    float ex=uMojado*(1.0-step(0.5,vSpBio.w)); float hu=smoothstep(0.55,0.68,texture2D(uTexN,q*0.021+0.37).r*0.75+texture2D(uTexN,q*0.11).a*0.3); float ch=hu*smoothstep(0.93,0.985,wn.y)*smoothstep(0.35,0.95,ex)*(1.0-sn);
    col*=1.0-0.34*ex*(1.0-sn); spRoughK=mix(spRoughK,min(spRoughK,0.48),ex*(1.0-sn)); if(ch>0.01){ vec2 on=texture2D(uTexN,q*1.3+vec2(uT*0.7,-uT*0.5)).ga-0.5; spNW=normalize(mix(spNW,vec3(on.x*0.10*uLluvia,1.0,on.y*0.10*uLluvia),ch*0.96)); col*=1.0-0.45*ch; spRoughK=mix(spRoughK,0.05,ch); spRefK=max(spRefK,ch*0.95); }
  }
  diffuseColor.rgb=max(col,0.0)*cav*mix(0.62,1.0,vSpAO);
}
`;

function crearMaterialTerreno(U, P, campo, perfilU) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: P.metal ? 0.72 : 0.0 });
  const refl = REFLEJO_ARQ[P.arq] || 0, conEspejo = !!P.estilo || refl > 0 || tiemposDe(P, campo).has('lluvia') || tiemposDe(P, campo).has('tormenta');
  parchear(mat, U, 'terreno-' + (P.estilo || P.arq) + (P.metal ? '-m' : ''), {
    uniforms: { ...perfilU, uNieveOn: { value: P.estilo === 'pixel' ? 0 : 1 }, uSueloRef: { value: P.pal.tierra[1].clone().multiplyScalar(0.3) }, uMetal: { value: new THREE.Vector4(P.metal?.r || 1, P.metal?.g || 1, P.metal?.b || 1, P.metal ? 1 : 0) } },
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
    fragPars: TERRENO_FRAG_PARS + (conEspejo ? GLSL_ESPEJO : ''),
    color: TERRENO_COLOR.replace('/*ESTILO*/', ESTILO_GLSL[P.estilo] || (refl ? `spRefK=${refl.toFixed(2)}*(1.0-spRoughK);` : '')),
    rough: 'roughnessFactor=spRoughK;',
    normal: 'normal=normalize((viewMatrix*vec4(spNW,0.0)).xyz);',
    emis: 'totalEmissiveRadiance+=spEmisT;',
    luz: P.metal ? 'reflectedLight.directSpecular=reflectedLight.directSpecular/(1.0+dot(reflectedLight.directSpecular,vec3(0.18)));' : '', // el sol sobre el metal deslumbra, pero no tapa el paisaje
    final: conEspejo ? 'if(spRefK>0.01){vec3 tV=normalize(vSpWorld-cameraPosition);float tF=pow(clamp(1.0-abs(dot(spNW,tV)),0.0,1.0),4.0);outgoingLight+=spEspejo(tV,spNW,0.12)*spRefK*(' + (P.metal ? 'uMetal.rgb*(0.75+0.5*tF)' : '0.12+0.88*tF') + ');outgoingLight*=1.0-spRefK*0.25;}' : '',
  });
  return mat;
}

/* --- generación de un trozo --- */
function generarTrozo(campo, x0, z0, size, res, mStart, mEnd, conBio = true, dado = null) {
  const n = res + 1, B = 2, NS = n + 2 * B, step = size / res;
  const H = dado ? dado.H : new Float32Array(NS * NS);
  if (!dado) for (let j = 0; j < NS; j++) {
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
    if (dado) dado.bio(i, j, tmpBio); else if (conBio) campo.bio(x, z, tmpBio);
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
  return { geo: g, minY, maxY, H, bio };
}

/**
 * Alturas y biomas de los cuatro hijos de un trozo, en una sola rejilla: entre ellos comparten los bordes, y uno de cada cuatro puntos ya lo calculó el padre.
 * Son un tercio menos de cuentas que hacerlos sueltos, y calcular alturas es casi todo lo que cuesta un trozo.
 */
function crearFamilia(campo, p, res) {
  const paso = p.size / 2 / res, NS = res + 5, m = 2 * res + 5, mb = 2 * res + 1, n = res + 1, H = new Float32Array(m * m), bio = new Float32Array(mb * mb * 4), hecho = new Uint8Array(mb * mb), t = [0, 0, 0, 0];
  let fila = 0; // las alturas de los cuatro son mucho trabajo para un solo fotograma: van por filas, y se siguen en el siguiente
  return { quedan: 4, alturas(limite) { while (fila < m) { const j = fila++, z = p.z0 + (j - 2) * paso; for (let i = 0; i < m; i++) H[j * m + i] = p.H && !(i & 1) && !(j & 1) ? p.H[(1 + j / 2) * NS + 1 + i / 2] : campo.altura(p.x0 + (i - 2) * paso, z); if (now() > limite) break; } return fila >= m; }, de(cx, cz) {
    const h = new Float32Array(NS * NS), a = cx * res, b = cz * res; for (let j = 0; j < NS; j++) h.set(H.subarray((j + b) * m + a, (j + b) * m + a + NS), j * NS);
    return { H: h, bio(i, j, out) { i += a; j += b; const k = j * mb + i, o = k * 4;
      if (!hecho[k]) { hecho[k] = 1; if (p.bio && !(i & 1) && !(j & 1)) { const q = ((j >> 1) * n + (i >> 1)) * 4; for (let c = 0; c < 4; c++) bio[o + c] = p.bio[q + c]; } else { campo.bio(p.x0 + i * paso, p.z0 + j * paso, t); for (let c = 0; c < 4; c++) bio[o + c] = t[c]; } }
      out[0] = bio[o]; out[1] = bio[o + 1]; out[2] = bio[o + 2]; out[3] = bio[o + 3]; } };
  } };
}

function crearTerreno(campo, mat, cfg) {
  const grupo = new THREE.Group(); grupo.name = 'sp-terreno';
  const nodos = new Map();
  const cola = new Set();
  const res = cfg.res, minSize = cfg.minSize, F = cfg.F ?? 1.6;
  const niveles = cfg.niveles;
  const rootSize = minSize * Math.pow(2, niveles);
  campo.pasoFino = minSize / res;
  let marca = 0, pendientes = 0, generados = 0, tiempoTrozos = 0, montar1 = 0.5; // montar1: lo que tarda en montarse un trozo cuando ya tiene las alturas
  const clave = (s, ix, iz) => s + ':' + ix + ':' + iz;
  function nodo(size, ix, iz, padre) {
    const k = clave(size, ix, iz);
    let n = nodos.get(k);
    if (!n) {
      n = { k, size, ix, iz, x0: ix * size, z0: iz * size, padre, mesh: null, H: null, bio: null, familia: null, minY: padre ? padre.minY : campo.hMin - 50, maxY: padre ? padre.maxY : campo.hMax + 50, uso: 0, prio: 0, pedido: 0 };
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
  function pedir(n, d) { if (n.mesh) return; n.prio = n.pedido === marca ? Math.min(n.prio, d) : d; n.pedido = marca; cola.add(n); }
  const visibles = [];
  const RD = Math.ceil(cfg.vista / rootSize) + 1;
  function raices(c, fn) { const cx = Math.floor(c.x / rootSize), cz = Math.floor(c.z / rootSize); for (let iz = cz - RD; iz <= cz + RD; iz++) for (let ix = cx - RD; ix <= cx + RD; ix++) fn(nodo(rootSize, ix, iz, null), c); }
  const lejosDe = 1e6; // lo de `luego` va detrás de todo lo que se ve
  function visitar(n, c, extra = 0) {
    const d = distCaja(n, c);
    if (d > cfg.vista) return;
    n.uso = marca;
    const partir = n.size > minSize && d < F * n.size;
    if (partir) {
      const h = n.size / 2, ix = n.ix * 2, iz = n.iz * 2;
      const hijos = [nodo(h, ix, iz, n), nodo(h, ix + 1, iz, n), nodo(h, ix, iz + 1, n), nodo(h, ix + 1, iz + 1, n)];
      if (hijos.every((x) => x.mesh)) { for (const x of hijos) visitar(x, c, extra); return; }
      for (const x of hijos) { x.uso = marca; pedir(x, distCaja(x, c) + extra); }
    }
    if (n.mesh) visibles.push(n); else pedir(n, d + extra);
  }
  /** Trozos que faltan por hacer para ver el terreno entero desde `c`, con todo su detalle. */
  function faltan(c) {
    let s = 0; const mirar = (n, size, x0, z0, minY, maxY) => {
      if (n) ({ minY, maxY } = n); const dx = Math.max(x0 - c.x, 0, c.x - x0 - size), dz = Math.max(z0 - c.z, 0, c.z - z0 - size), dy = Math.max(minY - c.y, 0, c.y - maxY), d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > cfg.vista) return; if (!n?.mesh) s++; if (size > minSize && d < F * size) { const h = size / 2; for (let k = 0; k < 4; k++) { const x = x0 + (k & 1) * h, z = z0 + (k >> 1) * h; mirar(nodos.get(clave(h, Math.round(x / h), Math.round(z / h))), h, x, z, minY, maxY); } }
    };
    raices(c, (n) => mirar(n, n.size, n.x0, n.z0, n.minY, n.maxY)); return s;
  }
  /** Hace un trozo; devuelve false si no ha dado tiempo antes de `limite` y hay que seguir en el próximo fotograma. */
  function construir(n, limite) {
    const s = n.size;
    const mEnd = 2 * F * s * 0.985, mStart = mEnd * 0.72;
    const p = n.padre, f = p && (p.familia ||= crearFamilia(campo, p, res)); if (f && !f.alturas(limite)) return false;
    const t0 = now(), r = generarTrozo(campo, n.x0, n.z0, s, res, mStart, mEnd, true, f ? f.de(n.ix & 1, n.iz & 1) : null);
    if (f && !--f.quedan) p.familia = null; if (s > minSize) { n.H = r.H; n.bio = r.bio; }
    const m = new THREE.Mesh(r.geo, mat);
    m.matrixAutoUpdate = false; m.updateMatrix();
    m.receiveShadow = true;
    m.castShadow = s <= minSize * 4;
    m.visible = false;
    m.userData.nodo = n;
    n.mesh = m; n.minY = r.minY; n.maxY = r.maxY;
    grupo.add(m);
    generados++; montar1 = lerp(montar1, now() - t0, 0.1); return true;
  }
  function quitar(n) { grupo.remove(n.mesh); n.mesh.geometry.dispose(); n.mesh = n.H = n.bio = n.familia = null; }
  /** `luego`: otro sitio cuyos trozos conviene ir teniendo (la llegada, durante la bajada). Se hacen cuando ya no falta ninguno de los que se ven desde `c`. */
  function update(c, presupuestoMs = cfg.presupuesto ?? 5, luego = null) {
    marca++;
    visibles.length = 0;
    raices(c, visitar);
    for (const ch of grupo.children) ch.visible = false;
    for (const n of visibles) n.mesh.visible = true;
    if (luego) { const v = visibles.length; raices(luego, (n, l) => visitar(n, l, lejosDe)); visibles.length = v; }
    // generar por prioridad (cercanos primero; los niveles gruesos antes que sus hijos)
    let nuevos = 0;
    if (cola.size) {
      const lista = [...cola].sort((a, b) => (a.prio - b.prio) || (b.size - a.size));
      const t0 = now(), limite = t0 + presupuestoMs;
      for (const n of lista) {
        if (n.uso !== marca) { cola.delete(n); continue; }
        if (!construir(n, limite)) break; cola.delete(n); if (n.prio < lejosDe) nuevos++;
        if (now() + montar1 > limite) break; // el siguiente ya no cabe
      }
      tiempoTrozos += now() - t0;
    }
    pendientes = nuevos; for (const n of cola) if (n.prio < lejosDe) pendientes++;
    // liberar trozos que no se usan desde hace rato
    if (nodos.size > cfg.maxNodos) {
      const viejos = [...nodos.values()].filter((n) => n.mesh && marca - n.uso > 90).sort((a, b) => a.uso - b.uso);
      for (const n of viejos.slice(0, nodos.size - cfg.maxNodos)) { quitar(n); nodos.delete(n.k); }
      for (const [k, n] of nodos) if (!n.mesh && marca - n.uso > 90) nodos.delete(k);
    }
    return pendientes;
  }
  function dispose() {
    for (const n of nodos.values()) if (n.mesh) n.mesh.geometry.dispose();
    nodos.clear(); cola.clear();
    grupo.clear();
  }
  return {
    grupo, update, dispose, faltan,
    /** Lo que tarda de media un trozo en este equipo, en milisegundos. */
    get coste() { return generados ? tiempoTrozos / generados : 0; },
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
uniform float uVelo;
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
    float u0=atan(dot(n,e2),dot(n,e1)+1e-7)*0.15915494;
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
    float gi=0.5+0.5*sin(td*16.0-atan(tq.y*2.0,tq.x+1e-7)*2.0+a2.r*4.0);
    pc=mix(pc,mix(uPadreCols[0],uPadreCols[4],0.35+0.5*gi)*1.15,smoothstep(1.0,0.72,td)*0.85);
    float ndl=dot(n,uSunDir);
    float luz=smoothstep(-0.10,0.45,ndl)*0.95+0.025;
    vec3 c=pc*luz*uSunCol*1.15;
    c+=uPadreEmis*(1.0-smoothstep(-0.2,0.2,ndl))*(0.4+0.6*bnd)*(0.5+a2.g);
    float fres=pow(max(1.0-abs(dot(n,-d)),0.0),3.0);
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
  if(uVelo>0.001)col=mix(col,spSky(d),1.0-exp(-uVelo/max(d.y,0.02))); // niebla, nieve o arena entre el suelo y el cielo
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
    uAurora: { value: 0 }, uAuroraCol: { value: P.cielo.colorAurora.clone() }, uFlash: { value: 0 }, uVelo: { value: 0 }, uFlashDir: { value: new THREE.Vector2() },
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
  { const l = Math.max(est.r, est.g, est.b); est.lerp(new THREE.Color(l, l, l), 0.42); } // el ojo se acostumbra al color de la estrella: el suelo conserva el suyo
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

  const _sd = V3(), _q = new THREE.Quaternion(), _m4 = new THREE.Matrix4(), _r = V3(), _up = V3(), _c = V3(), _luz = V3(), _fo = V3(), _fd = V3(), _gr = new THREE.Color();
  const estado = { dia: 1, elev: 0, eclipse: 0, flash: 0, crep: 0, siguienteRayo: 4 + rng() * 10, exposicion: 1 };
  function direccionCuerpo(H, decl, out) {
    // H: ángulo horario (0 = mediodía). Sur en el meridiano: M = (0, cos lat, sin lat)
    const cH = Math.cos(H), sH = Math.sin(H), cD = Math.cos(decl);
    return out.set(-cD * sH, eje.y * Math.sin(decl) + Math.cos(lat) * cD * cH, eje.z * Math.sin(decl) + Math.sin(lat) * cD * cH).normalize();
  }
  const decl = P.inclinacion * Math.sin(P.estacion);
  /** Dirección hacia el sol a una hora local. */
  function haciaSol(hora, out) { return direccionCuerpo((hora / 24 - 0.5) * TAU, decl, out); }
  function relampago(k = 1) {
    estado.flash = 0.6 + rng() * 0.6;
    const a = rng() * TAU, r = 0.35 + rng() * 0.6; u.uFlashDir.value.set(Math.cos(a) * r, Math.sin(a) * r);
    return { fuerza: k, ang: a, dist: 600 + rng() * 5200 };
  }
  function actualizar(hora, dt, cam, extra = {}) {
    // hora: 0..24 local
    haciaSol(hora, _sd);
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
    const gr = extra.gris || 0, ti = extra.tinte?.k || 0, velo = (1 - 0.80 * gr) * (1 - 0.72 * ti); // cielo cubierto y polvo en el aire
    if (gr > 0) { const l = hor.r * 0.3 + hor.g * 0.5 + hor.b * 0.2; _gr.setRGB(l * 0.74, l * 0.77, l * 0.86); hor.lerp(_gr, gr * 0.62); zen.lerp(_gr.multiplyScalar(0.55), gr * 0.88); hor.multiplyScalar(1 - 0.46 * gr * gr); zen.multiplyScalar(1 - 0.5 * gr * gr); }
    if (ti > 0) { _gr.copy(extra.tinte.c).multiplyScalar(lerp(0.022, 0.74, dia)); hor.lerp(_gr, ti * 0.94); zen.lerp(_gr.multiplyScalar(0.9), ti * 0.86); }
    U.uSunset.value.copy(puesta).multiplyScalar(crep * 0.7 * visDens * velo);
    // color del sol que llega al suelo (enrojece cerca del horizonte si hay atmósfera)
    const trans = mixColor(puesta, blanco, smooth(-0.02, 0.32, e));
    const solCol = est.clone().multiply(mixColor(blanco, trans, visDens));
    u.uSunCol.value.copy(solCol).multiplyScalar((1 - ecl) * velo * velo);
    U.uSunGlow.value.copy(solCol).multiplyScalar((0.10 + 0.62 * visDens) * smooth(-0.2, 0.05, e) * (1 - ecl) * velo);
    U.uSunCol.value.copy(solCol).multiplyScalar(velo);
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
      sol.intensity = kNoche * velo;
    } else {
      _luz.copy(_sd); _luz.y = Math.max(_luz.y, 0.035);
      sol.color.copy(solCol);
      sol.intensity = 3.3 * kSol * velo;
    }
    hemi.color.copy(zen).lerp(hor, 0.55).multiplyScalar(1.25);
    if (P.luzAmbiente) hemi.color.lerp(P.luzAmbiente, 0.4 * dia);
    hemi.groundColor.copy(sueloCol).multiplyScalar(0.30 + 0.60 * dia);
    // con el sol bajo casi toda la luz del suelo viene del cielo, que sigue claro: sin esto, el paisaje se queda en silueta negra
    hemi.intensity = lerp(0.6, 1.35, dia) * lerp(0.42, 1, visDens) * (1 + 0.9 * visDens * smooth(0.42, 0.12, e) * smooth(-0.24, -0.05, e) * (1 - ecl)) + (1 - dia) * 0.75;
    hemi.color.lerp(new THREE.Color(0.20, 0.20, 0.42), (1 - dia) * 0.75);
    // y lo que tapa una montaña recibe algo más, pero nunca tanto como lo que está al sol
    { const l = (c) => c.r * 0.3 + c.g * 0.59 + c.b * 0.11; U.uFondo.value = visDens * Math.min(0.7, 0.7 * sol.intensity * _luz.y * l(sol.color) / Math.max(0.02, l(hemi.color) * hemi.intensity)); }
    if (padre) hemi.color.addScaledVector?.(padre.atmo, 0);
    // la luz sigue al jugador para las sombras, a saltos de un téxel para que no tiemblen
    _r.set(0, 1, 0).cross(_luz).normalize(); _up.copy(_luz).cross(_r).normalize();
    const texel = (2 * extS) / (cfg.sombras || 1024);
    _fo.copy(cam); if (extra.foco) { _fd.copy(extra.foco).sub(cam); _fd.addScaledVector(_luz, -_fd.dot(_luz)); _fo.addScaledVector(_fd, Math.min(1, 0.4 * extS / Math.max(1e-3, _fd.length()))); } // al bajar, corrida hacia la plataforma: caben la lanzadera y el sitio donde se posa
    const a = Math.round(_fo.dot(_r) / texel) * texel, b = Math.round(_fo.dot(_up) / texel) * texel, c = _fo.dot(_luz);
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
    if (extra.bruma?.k > 0.001) { const b = extra.bruma; U.uFogFall.value = lerp(U.uFogFall.value, b.caida, b.k); U.uFogDens.value += b.k / b.vis; U.uFogBase.value += b.suelo * b.k; u.uVelo.value = b.k / b.vis / b.caida * Math.exp(-Math.max(0, cam.y - b.suelo) * b.caida); } else u.uVelo.value = 0;
    // estrellas: de noche, o siempre si casi no hay atmósfera
    const noche = 1 - smooth(0.0, 0.5, dia * visDens + 0.03);
    u.uStarK.value = P.cielo.estrellasDeDia ? Math.max(noche, lerp(1, 0.4, dia * Math.max(visDens, 0.35))) : noche * (1 - crep * 0.3);
    u.uNebK.value = P.cielo.estrellasDeDia ? lerp(0.62, 0.16, dia) : noche * 0.62 * (1 - crep * 0.5);
    { const tapa2 = (1 - 0.97 * Math.max(gr, ti)) ** 2 * Math.exp(-u.uVelo.value); u.uStarK.value *= tapa2; u.uNebK.value *= tapa2; }
    // nubes (con la posición del jugador, para que se queden en su sitio al andar)
    nubeBase.x += dt * 0.0032 * (0.4 + U.uWindK.value) * U.uWind.value.x; nubeBase.y += dt * 0.0032 * (0.4 + U.uWindK.value) * U.uWind.value.y;
    U.uCloudOff.value.set(nubeBase.x + cam.x * NUBE_K, nubeBase.y + cam.z * NUBE_K);
    U.uCloudCov.value = clamp(P.cielo.nubes + (extra.nubes ?? 0), 0, 0.95);
    U.uSombraNube.value = P.cielo.nubes > 0.04 ? 0.68 * smooth(0.05, 0.25, e) : 0;
    u.uCamY.value = cam.y;
    u.uCloudLit.value.copy(P.cielo.colorNubes).multiply(solCol).multiplyScalar(lerp(0.015, 0.82, dia) * lerp(1, 0.30, gr) * lerp(1, 0.5, ti));
    u.uCloudShade.value.copy(P.cielo.colorNubes).multiply(hor).multiplyScalar(lerp(0.35, 0.72, dia) * lerp(1, 0.72, gr));
    // auroras de noche
    u.uAurora.value = P.cielo.auroras * U.uNight.value * (0.65 + 0.35 * Math.sin(U.uT.value * 0.13));
    // relámpagos
    estado.flash = Math.max(0, estado.flash - dt * 5);
    const kRayos = Math.max(P.cielo.rayos * 0.35, extra.rayos || 0);
    if (kRayos > 0.02 && dt > 0) {
      estado.siguienteRayo -= dt;
      if (estado.siguienteRayo < 0) { estado.siguienteRayo = (3 + rng() * 14) / kRayos; extra.onRayo?.(relampago()); }
      else if (estado.flash > 0.4 && rng() < 0.15) estado.flash *= 0.5;
    }
    u.uFlash.value = estado.flash * (U.uCloudCov.value > 0.2 ? 1 : 0.3);
    if (estado.flash > 0) hemi.intensity += estado.flash * 1.6;
    // lunas: giran con el cielo
    const rot = (hora / 24) * TAU;
    for (const l of lunas) {
      const L = l.L;
      const Hl = (hora / 24 - 0.5) * TAU + L.fase + U.uT.value * TAU / (L.periodo * 60);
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
  return { grupo, sol, hemi, domo, actualizar, haciaSol, relampago, dispose, estado, eje, uniforms: u, padreDir, lunas, luz: _luz };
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
    float fres=0.03+0.62*pow(1.0-clamp(dot(n,V),0.0,1.0),5.0);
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
    float ndv=clamp(dot(n,V),0.0,1.0);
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
  col=spAtmo(clamp(col,0.0,24.0),vW);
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

/* ---------------------------------------------------------------------
   Constructor de mallas: acumula primitivas orgánicas (tubos, bultos,
   hojas, prismas) en una sola geometría con color por vértice y cuatro
   datos de animación (aDat: balanceo, brillo, transluz, fase).
   --------------------------------------------------------------------- */
const _va = V3(), _vb = V3(), _vc = V3(), _vd = V3();
const _dir = V3(), _nor = V3(), _bin = V3();

class Malla {
  constructor() { this.p = []; this.c = []; this.d = []; this.i = []; this.nf = []; }
  get nv() { return this.p.length / 3; }
  v(x, y, z, col, sw = 0, em = 0, tr = 0, fa = 0) {
    this.p.push(x, y, z); this.c.push(col.r, col.g, col.b); this.d.push(sw, em, tr, fa); this.nf.push(0, 0, 0);
    return this.nv - 1;
  }
  /** Normal impuesta (hojas con normales de la copa). */
  n(k, x, y, z) { this.nf[k * 3] = x; this.nf[k * 3 + 1] = y; this.nf[k * 3 + 2] = z; }
  t(a, b, c) { this.i.push(a, b, c); }
  q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }

  /** Tubo por una lista de puntos. radio(t), color(t, u) y secc(ang, t) opcionales. */
  tubo(pts, radio, lados, color, o = {}) {
    const n = pts.length; const R = typeof radio === 'function' ? radio : () => radio; const C = typeof color === 'function' ? color : () => color;
    const sw = typeof o.sw === 'function' ? o.sw : () => o.sw || 0, em = typeof o.em === 'function' ? o.em : () => o.em || 0;
    const base = this.nv;
    _nor.set(0, 0, 1);
    for (let k = 0; k < n; k++) {
      const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)], p = pts[k], t = k / (n - 1);
      _dir.copy(b).sub(a).normalize();
      if (k === 0) { _nor.set(Math.abs(_dir.y) > 0.95 ? 1 : 0, Math.abs(_dir.y) > 0.95 ? 0 : 1, 0); }
      _bin.copy(_dir).cross(_nor); if (_bin.lengthSq() < 1e-6) _bin.set(0, 0, 1); _bin.normalize(); _nor.copy(_bin).cross(_dir).normalize();
      const r = R(t);
      for (let s = 0; s < lados; s++) {
        const an = s / lados * TAU, rr = r * (o.secc ? o.secc(an, t) : 1), ca = Math.cos(an) * rr, sa = Math.sin(an) * rr;
        this.v(p.x + _nor.x * ca + _bin.x * sa, p.y + _nor.y * ca + _bin.y * sa, p.z + _nor.z * ca + _bin.z * sa, C(t, s / lados), sw(t), em(t), o.tr || 0, o.fa || 0);
      }
    }
    for (let k = 0; k < n - 1; k++) for (let s = 0; s < lados; s++) {
      const s1 = (s + 1) % lados, a = base + k * lados + s, b = base + k * lados + s1, c = base + (k + 1) * lados + s1, d = base + (k + 1) * lados + s;
      if (o.dentro) this.q(a, d, c, b); else this.q(a, b, c, d);
    }
    if (o.tapa !== false && R(1) > 0.001) {
      const p = pts[n - 1]; const m = this.v(p.x + _dir.x * R(1) * (o.punta || 0.25), p.y + _dir.y * R(1) * (o.punta || 0.25), p.z + _dir.z * R(1) * (o.punta || 0.25), C(1, 0), sw(1), em(1), o.tr || 0, o.fa || 0);
      const k = base + (n - 1) * lados;
      for (let s = 0; s < lados; s++) { if (o.dentro) this.t(m, k + (s + 1) % lados, k + s); else this.t(m, k + s, k + (s + 1) % lados); }
    }
    return this;
  }

  /** Superficie de revolución: perfil [[r, y], …] de abajo arriba. */
  torno(cx, cy, cz, perfil, lados, color, o = {}) {
    const base = this.nv, n = perfil.length; const C = typeof color === 'function' ? color : () => color;
    const em = typeof o.em === 'function' ? o.em : () => o.em || 0, sw = typeof o.sw === 'function' ? o.sw : () => o.sw || 0;
    const inc = o.incl || { x: 0, z: 0 };
    for (let k = 0; k < n; k++) for (let s = 0; s < lados; s++) {
      const an = s / lados * TAU, w = o.onda ? 1 + o.onda * Math.sin(an * (o.ondas || 5) + k * (o.giro || 0)) * (k / (n - 1)) : 1, r = perfil[k][0] * w, y = perfil[k][1] + (o.alab ? o.alab(an, k / (n - 1)) : 0);
      this.v(cx + Math.cos(an) * r + inc.x * y, cy + y, cz + Math.sin(an) * r + inc.z * y, C(k / (n - 1), s / lados), sw(k / (n - 1)), em(k / (n - 1)), o.tr || 0, o.fa || 0);
    }
    for (let k = 0; k < n - 1; k++) for (let s = 0; s < lados; s++) {
      const s1 = (s + 1) % lados, a = base + k * lados + s, b = base + k * lados + s1, c = base + (k + 1) * lados + s1, d = base + (k + 1) * lados + s;
      this.q(a, d, c, b);
    }
    return this;
  }

  /** Icosfera deformada. f(dir) → radio relativo. */
  bulto(cx, cy, cz, rx, ry, rz, sub, color, o = {}) {
    const G = icosfera(sub), base = this.nv; const C = typeof color === 'function' ? color : () => color;
    for (let k = 0; k < G.v.length; k++) {
      const d = G.v[k]; const f = o.f ? o.f(d) : 1;
      this.v(cx + d.x * rx * f, cy + d.y * ry * f, cz + d.z * rz * f, C(d, f), typeof o.sw === 'function' ? o.sw(d) : o.sw || 0, typeof o.em === 'function' ? o.em(d) : o.em || 0, o.tr || 0, o.fa || 0);
    }
    for (let k = 0; k < G.i.length; k += 3) this.t(base + G.i[k], base + G.i[k + 1], base + G.i[k + 2]);
    return this;
  }

  /** Copa de hojas: rombos repartidos por un elipsoide, con la normal de la copa (sombreado suave). */
  copa(cx, cy, cz, rx, ry, rz, n, tam, rng, color, o = {}) {
    for (let k = 0; k < n; k++) {
      const y = 1 - 2 * (k + 0.5) / n, a = k * 2.399963 + rng() * 0.6, r = Math.sqrt(Math.max(0, 1 - y * y));
      if (o.plana && y < -0.2) continue;
      const dx = Math.cos(a) * r, dz = Math.sin(a) * r, prof = 0.72 + rng() * 0.36;
      const x = cx + dx * rx * prof, yy = cy + y * ry * prof, z = cz + dz * rz * prof;
      const t = tam * (0.7 + rng() * 0.6);
      // eje largo tangente y algo caído, eje corto perpendicular
      _va.set(dx, y * 0.8 + 0.15, dz).normalize();
      _vb.set(rng() * 2 - 1, rng() * 1.2 - 0.8, rng() * 2 - 1); _vb.addScaledVector(_va, -_vb.dot(_va) * 0.75).normalize();
      _vc.copy(_va).cross(_vb).normalize();
      const col = color(clamp(y * 0.5 + 0.5, 0, 1), rng(), prof).clone().multiplyScalar(lerp(0.5, 1.1, (prof - 0.72) / 0.36)), w = (o.ancho || 0.42) * t, sw = (o.sw ?? 0.5) * (0.6 + 0.4 * prof), em = o.em || 0, fa = rng();
      const a0 = this.v(x - _vb.x * t * 0.5, yy - _vb.y * t * 0.5, z - _vb.z * t * 0.5, col, sw, em, 1, fa);
      const b0 = this.v(x + _vc.x * w + _va.x * t * 0.08, yy + _vc.y * w + _va.y * t * 0.08, z + _vc.z * w + _va.z * t * 0.08, col, sw, em, 1, fa);
      const c0 = this.v(x + _vb.x * t * 0.62, yy + _vb.y * t * 0.62, z + _vb.z * t * 0.62, col, sw, em, 1, fa);
      const d0 = this.v(x - _vc.x * w + _va.x * t * 0.08, yy - _vc.y * w + _va.y * t * 0.08, z - _vc.z * w + _va.z * t * 0.08, col, sw, em, 1, fa);
      for (const q of [a0, b0, c0, d0]) this.n(q, _va.x, _va.y * 0.8 + 0.25, _va.z);
      this.q(a0, b0, c0, d0);
    }
    return this;
  }

  /** Cinta curvada (hojas largas, frondas, pétalos). ancho(t), con pliegue central en V. */
  cinta(pts, ancho, color, o = {}) {
    const n = pts.length, base = this.nv; const C = typeof color === 'function' ? color : () => color;
    const up = o.up || _vd.set(0, 1, 0);
    const lado = V3(), nr = V3();
    for (let k = 0; k < n; k++) {
      const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)], p = pts[k], t = k / (n - 1);
      _dir.copy(b).sub(a).normalize(); lado.copy(_dir).cross(up); if (lado.lengthSq() < 1e-5) lado.set(1, 0, 0); lado.normalize(); nr.copy(lado).cross(_dir).normalize();
      const w = ancho(t) * (o.dientes ? 0.55 + 0.45 * (k % 2) : 1), pl = (o.pliegue ?? 0.35) * w, sw = (o.sw || 0) * t * (o.sw0 ? 1 : 1) + (o.swBase || 0), em = typeof o.em === 'function' ? o.em(t) : o.em || 0, tr = o.tr ?? 0.8, fa = o.fa || 0;
      const c = C(t);
      this.v(p.x - lado.x * w + nr.x * pl, p.y - lado.y * w + nr.y * pl, p.z - lado.z * w + nr.z * pl, c, sw, em, tr, fa);
      this.v(p.x, p.y, p.z, c, sw, em, tr, fa);
      this.v(p.x + lado.x * w + nr.x * pl, p.y + lado.y * w + nr.y * pl, p.z + lado.z * w + nr.z * pl, c, sw, em, tr, fa);
    }
    for (let k = 0; k < n - 1; k++) { const a = base + k * 3; this.q(a, a + 3, a + 4, a + 1); this.q(a + 1, a + 4, a + 5, a + 2); }
    return this;
  }

  /** Prisma facetado con punta (vértices sin compartir: sombreado plano). */
  prisma(p, eje, largo, radio, lados, color, o = {}) {
    const e = _dir.copy(eje).normalize().clone(); const nn = V3(Math.abs(e.y) > 0.9 ? 1 : 0, Math.abs(e.y) > 0.9 ? 0 : 1, 0); const bb = V3().copy(e).cross(nn).normalize(); nn.copy(bb).cross(e).normalize();
    const C = typeof color === 'function' ? color : () => color; const em = o.em || 0, r1 = o.r1 ?? radio * 0.92, rot = o.rot || 0;
    const pt = (an, r, h) => V3(p.x + nn.x * Math.cos(an) * r + bb.x * Math.sin(an) * r + e.x * h, p.y + nn.y * Math.cos(an) * r + bb.y * Math.sin(an) * r + e.y * h, p.z + nn.z * Math.cos(an) * r + bb.z * Math.sin(an) * r + e.z * h);
    const hC = largo * (o.punta != null ? 1 - o.punta : 0.78);
    const cima = pt(rot, (o.desvio || 0) * radio, largo);
    const jit = (s) => 1 + (o.irreg || 0) * Math.sin(s * 12.9898 + rot * 7);
    for (let s = 0; s < lados; s++) {
      const a0 = rot + s / lados * TAU, a1 = rot + (s + 1) / lados * TAU, j0 = jit(s), j1 = jit((s + 1) % lados);
      const A = pt(a0, radio * j0, 0), B = pt(a1, radio * j1, 0), D = pt(a0, r1 * j0, hC), E = pt(a1, r1 * j1, hC);
      const f = this.nv; const c0 = C(0, s), c1 = C(0.8, s), c2 = C(1, s);
      this.v(A.x, A.y, A.z, c0, 0, em * 0.4, o.tr || 0, 0); this.v(D.x, D.y, D.z, c1, 0, em, o.tr || 0, 0); this.v(E.x, E.y, E.z, c1, 0, em, o.tr || 0, 0); this.v(B.x, B.y, B.z, c0, 0, em * 0.4, o.tr || 0, 0);
      this.q(f, f + 3, f + 2, f + 1);
      const g = this.nv; this.v(D.x, D.y, D.z, c1, 0, em, o.tr || 0, 0); this.v(cima.x, cima.y, cima.z, c2, 0, em * 1.2, o.tr || 0, 0); this.v(E.x, E.y, E.z, c1, 0, em, o.tr || 0, 0);
      this.t(g, g + 2, g + 1);
    }
    return this;
  }

  /** Caja con giro en Y e inclinación (edificios, ruinas, losas). */
  caja(cx, cy, cz, sx, sy, sz, color, o = {}) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)); m.setPosition(cx, cy, cz);
    const C = typeof color === 'function' ? color : () => color; const t = o.techo ?? 1;
    const caras = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const [nx, ny, nz] of caras) {
      if (o.sinBase && ny < 0) continue;
      const u = nx !== 0 ? [0, 0, -nx] : ny !== 0 ? [1, 0, 0] : [nz, 0, 0], w = nx !== 0 ? [0, 1, 0] : ny !== 0 ? [0, 0, -ny] : [0, 1, 0];
      const f = this.nv;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const lx = nx + u[0] * a + w[0] * b, ly = ny + u[1] * a + w[1] * b, lz = nz + u[2] * a + w[2] * b; const k = ly > 0 ? t : 1;
        _va.set(lx * sx * 0.5 * k, ly * sy * 0.5, lz * sz * 0.5 * k).applyMatrix4(m);
        this.v(_va.x, _va.y, _va.z, C(ly * 0.5 + 0.5, nx, ny), 0, o.em || 0, 0, o.fa || 0);
      }
      this.q(f, f + 1, f + 2, f + 3);
    }
    return this;
  }

  geo() {
    const nv = this.nv, pos = new Float32Array(this.p), nor = new Float32Array(nv * 3), idx = this.i;
    for (let k = 0; k < idx.length; k += 3) {
      const a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const q of [a, b, c]) { nor[q] += nx; nor[q + 1] += ny; nor[q + 2] += nz; }
    }
    for (let k = 0; k < nv; k++) {
      const f = k * 3; if (this.nf[f] || this.nf[f + 1] || this.nf[f + 2]) { nor[f] = this.nf[f]; nor[f + 1] = this.nf[f + 1]; nor[f + 2] = this.nf[f + 2]; }
      const l = Math.hypot(nor[f], nor[f + 1], nor[f + 2]) || 1; nor[f] /= l; nor[f + 1] /= l; nor[f + 2] /= l;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3));
    g.setAttribute('aDat', new THREE.BufferAttribute(new Float32Array(this.d), 4));
    g.setIndex(nv > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}

const _icos = [];
function icosfera(sub) {
  if (_icos[sub]) return _icos[sub];
  const g = new THREE.IcosahedronGeometry(1, 0); const pa = g.attributes.position; const mapa = new Map(); const v = [], i = [];
  const add = (p) => { const k = p.x.toFixed(4) + ',' + p.y.toFixed(4) + ',' + p.z.toFixed(4); let n = mapa.get(k); if (n === undefined) { n = v.length; v.push(p.clone()); mapa.set(k, n); } return n; };
  for (let k = 0; k < pa.count; k++) i.push(add(V3().fromBufferAttribute(pa, k)));
  let tri = i;
  for (let s = 0; s < sub; s++) {
    const nt = [];
    for (let k = 0; k < tri.length; k += 3) {
      const a = tri[k], b = tri[k + 1], c = tri[k + 2];
      const ab = add(v[a].clone().add(v[b]).normalize()), bc = add(v[b].clone().add(v[c]).normalize()), ca = add(v[c].clone().add(v[a]).normalize());
      nt.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
    }
    tri = nt;
  }
  g.dispose();
  return (_icos[sub] = { v, i: tri });
}

/** Puntos de una curva que arranca en p con dirección d y se dobla. */
function curva(p, d, largo, n, doblez = V3(), ruido = 0, rng = null) {
  const pts = [p.clone()]; const dir = d.clone().normalize(), q = p.clone(), paso = largo / n;
  for (let k = 0; k < n; k++) {
    dir.addScaledVector(doblez, 1 / n); if (ruido && rng) { dir.x += (rng() - 0.5) * ruido; dir.y += (rng() - 0.5) * ruido; dir.z += (rng() - 0.5) * ruido; }
    dir.normalize(); q.addScaledVector(dir, paso); pts.push(q.clone());
  }
  return pts;
}

/* ---------------------------------------------------------------------
   Especies: cada función devuelve la geometría de una planta, roca o
   edificio con dos o tres niveles de detalle (d = 0 cerca, 1 media, 2
   lejos). Todo sale de la semilla del planeta: dos mundos con «arboles»
   no tienen los mismos árboles.
   --------------------------------------------------------------------- */
const osc = (c, k) => c.clone().multiplyScalar(k);
const X0 = V3(0, 0, 0), ARR = V3(0, 1, 0);
const dirDe = (az, el) => V3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));

/* --- árboles ------------------------------------------------------- */
function arbolCopa(M, r, C, d, g) {
  // tronco que se ramifica; al final de cada rama, una nube de hojas
  const alto = g.alto, tr = C.tronco, nivelMax = d === 0 ? 3 : d === 1 ? 2 : 1, puntas = [];
  const rama = (p, dir, largo, radio, niv) => {
    const seg = d === 0 ? (niv ? 4 : 6) : 3, lad = d === 0 ? (niv ? 5 : 8) : 4;
    const pts = curva(p, dir, largo, seg, V3((r() - 0.5) * g.torsion, 0.25 + 0.2 * niv, (r() - 0.5) * g.torsion), 0.14, r);
    M.tubo(pts, (t) => radio * (1 - t * 0.42) * (niv === 0 ? 1 + 0.9 * Math.pow(1 - t, 7) : 1), lad, (t) => osc(tr, 0.75 + 0.35 * t), { sw: (t) => (niv + t) * 0.05, tapa: niv === nivelMax - 1, secc: niv === 0 && d === 0 ? (a) => 1 + 0.10 * Math.sin(a * 3 + 1) : null });
    const fin = pts[pts.length - 1];
    if (niv >= nivelMax - 1) { puntas.push(fin); return; }
    const n = niv === 0 ? g.ramas : 2 + (r() > 0.5 ? 1 : 0); const a0 = r() * TAU;
    for (let k = 0; k < n; k++) {
      const an = a0 + k / n * TAU + (r() - 0.5) * 0.7; const q = pts[Math.max(1, pts.length - 1 - (k % 2) * (r() > 0.4 ? 1 : 0))];
      rama(q, V3(Math.cos(an) * g.abre, 0.75 + r() * 0.3, Math.sin(an) * g.abre), largo * (0.5 + r() * 0.2), radio * 0.55, niv + 1);
    }
  };
  rama(X0, V3((r() - 0.5) * 0.15, 1, (r() - 0.5) * 0.15), alto * g.tronco, alto * 0.036, 0);
  const col = (y, k) => mixColor(osc(C.hoja[0], 0.55), k > 0.82 ? C.hoja[2] : C.hoja[1], clamp(y * 1.05, 0, 1));
  if (d === 0) { const nh = Math.round(g.hojas / puntas.length); for (const p of puntas) { const s = alto * g.copa * (0.75 + r() * 0.5); M.copa(p.x, p.y + s * 0.2, p.z, s, s * g.achate, s, nh, alto * g.hojaTam, r, col, { sw: 0.35, ancho: g.hojaAncho }); } }
  else {
    // de lejos la copa son bultos con el mismo tono
    const lista = d === 1 ? puntas : [V3(0, alto * 0.72, 0)]; const esc = d === 1 ? 1.12 : 2.1;
    for (const p of lista) { const s = alto * g.copa * esc * (0.8 + r() * 0.35); const f0 = r() * 9; M.bulto(p.x, p.y + s * 0.15, p.z, s, s * g.achate * (d === 2 ? 0.8 : 1), s, d === 1 ? 1 : 1, (n) => col(clamp(n.y * 0.5 + 0.55, 0, 1), 0.5), { f: (n) => 0.86 + 0.22 * Math.sin(n.x * 5 + f0) * Math.sin(n.y * 6 + f0) * Math.sin(n.z * 5), sw: 0.3 }); }
  }
}
function arbolParasol(M, r, C, d, g) {
  const alto = g.alto, tr = C.tronco; const pts = curva(X0, V3((r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3), alto * 0.82, d === 0 ? 7 : 3, V3((r() - 0.5) * 0.6, 0.2, (r() - 0.5) * 0.6), 0.1, r);
  M.tubo(pts, (t) => alto * 0.024 * (1.7 - t), d === 0 ? 7 : 4, (t) => osc(tr, 0.8 + 0.3 * t), { sw: (t) => t * 0.12 });
  const top = pts[pts.length - 1]; const discos = d === 2 ? 1 : 2 + (r() * 2.4 | 0);
  const col = (y, k) => mixColor(osc(C.hoja[0], 0.5), k > 0.8 ? C.hoja[2] : C.hoja[1], y);
  for (let k = 0; k < discos; k++) {
    const a = r() * TAU, sep = k ? alto * (0.10 + r() * 0.16) : 0, R = alto * g.copa * (k ? 0.55 + r() * 0.3 : 1.15), y = top.y - (k ? alto * (0.08 + r() * 0.16) : 0), x = top.x + Math.cos(a) * sep * 1.6, z = top.z + Math.sin(a) * sep * 1.6;
    if (k && d === 0) M.tubo([pts[pts.length - 3], V3(lerp(pts[pts.length - 3].x, x, 0.6), y - alto * 0.05, lerp(pts[pts.length - 3].z, z, 0.6)), V3(x, y, z)], (t) => alto * 0.010 * (1.4 - t), 5, tr, { sw: 0.1 });
    if (d === 0) {
      const nv = 9; for (let q = 0; q < nv; q++) { const b = q / nv * TAU; M.tubo([V3(x, y - alto * 0.05, z), V3(x + Math.cos(b) * R * 0.5, y - alto * 0.005, z + Math.sin(b) * R * 0.5), V3(x + Math.cos(b) * R * 0.92, y + alto * 0.012, z + Math.sin(b) * R * 0.92)], (t) => alto * 0.0055 * (1.2 - t), 3, tr, { sw: 0.15, tapa: false }); }
      M.copa(x, y + alto * 0.015, z, R, R * 0.13, R, Math.round(g.hojas * (k ? 0.22 : 0.62)), alto * g.hojaTam * 0.95, r, col, { sw: 0.3, ancho: g.hojaAncho });
    } else M.torno(x, y - alto * 0.02, z, [[0.01, 0], [R * 0.7, alto * 0.012], [R, alto * 0.035], [R * 0.75, alto * 0.065], [0.01, alto * 0.08]], d === 1 ? 12 : 7, (t) => col(t, 0.4), { onda: 0.10, sw: 0.2 });
  }
}
function arbolDragon(M, r, C, d, g) {
  // drago: ramas en horquilla que acaban en rosetas de hojas de espada
  const alto = g.alto, puntas = []; const nivMax = d === 0 ? 4 : d === 1 ? 3 : 1;
  const rama = (p, dir, largo, radio, niv) => {
    const pts = curva(p, dir, largo, d === 0 ? 3 : 2, V3(0, 0.55, 0), 0.05, r); M.tubo(pts, (t) => radio * (1 - 0.25 * t), d === 0 ? 6 : 4, (t) => osc(C.tronco, 0.8 + 0.3 * t), { sw: niv * 0.04, tapa: false });
    const f = pts[pts.length - 1]; if (niv >= nivMax - 1) { puntas.push([f, dir.clone()]); return; }
    const a0 = r() * TAU, n = niv === 0 ? 4 : 2; for (let k = 0; k < n; k++) { const an = a0 + k / n * TAU + (r() - 0.5) * 0.4; rama(f, V3(dir.x * 0.6 + Math.cos(an) * 0.72, 0.62, dir.z * 0.6 + Math.sin(an) * 0.72), largo * (niv === 0 ? 0.42 : 0.72), radio * 0.62, niv + 1); }
  };
  rama(X0, V3(0, 1, 0), alto * 0.46, alto * 0.045, 0);
  const s = alto * (d === 2 ? 0.55 : 0.15);
  if (d === 2) { M.torno(0, alto * 0.62, 0, [[0.05, 0], [alto * 0.5, alto * 0.16], [alto * 0.42, alto * 0.28], [0.05, alto * 0.34]], 8, (t) => mixColor(osc(C.hoja[0], 0.5), C.hoja[1], t), { sw: 0.1 }); return; }
  for (const [p] of puntas) {
    const n = d === 0 ? 13 : 5;
    for (let k = 0; k < n; k++) { const an = k / n * TAU + r(), el = 0.15 + r() * 1.1; const q = dirDe(an, el), L = s * (0.8 + r() * 0.5); M.cinta(curva(p, q, L, d === 0 ? 3 : 1, V3(0, -0.5, 0)), (t) => s * (d === 0 ? 0.075 : 0.2) * (1 - t * 0.95), (t) => mixColor(osc(C.hoja[0], 0.6), t > 0.7 ? C.hoja[2] : C.hoja[1], t), { sw: 0.25, pliegue: 0.5 }); }
  }
}
function arbolLloron(M, r, C, d, g) {
  const alto = g.alto; const pts = curva(X0, V3((r() - 0.5) * 0.2, 1, (r() - 0.5) * 0.2), alto * 0.8, d === 0 ? 6 : 3, V3((r() - 0.5) * 0.4, 0.1, (r() - 0.5) * 0.4), 0.12, r);
  M.tubo(pts, (t) => alto * 0.04 * (1.5 - t * 1.1), d === 0 ? 8 : 4, (t) => osc(C.tronco, 0.8 + 0.3 * t), { sw: (t) => t * 0.08 });
  const top = pts[pts.length - 1], n = d === 0 ? 26 : d === 1 ? 14 : 7;
  for (let k = 0; k < n; k++) {
    const an = k * 2.399963, rad = Math.sqrt((k + 0.5) / n), sal = V3(Math.cos(an) * rad * 1.1, 0.9 - rad * 0.7, Math.sin(an) * rad * 1.1), R = alto * g.copa * 1.25 * (0.5 + rad * 0.7);
    const p1 = V3(top.x + sal.x * R, top.y + sal.y * alto * 0.12, top.z + sal.z * R), caida = alto * (0.35 + r() * 0.42), fin = V3(p1.x + sal.x * R * 0.25, Math.max(alto * 0.05, p1.y - caida), p1.z + sal.z * R * 0.25);
    const med = V3(p1.x + sal.x * R * 0.2, lerp(p1.y, fin.y, 0.35), p1.z + sal.z * R * 0.2);
    M.cinta(d === 2 ? [top, p1, fin] : [V3(lerp(top.x, p1.x, 0.2), top.y, lerp(top.z, p1.z, 0.2)), V3(lerp(top.x, p1.x, 0.7), top.y + alto * 0.05, lerp(top.z, p1.z, 0.7)), p1, med, V3(lerp(med.x, fin.x, 0.6), lerp(med.y, fin.y, 0.55), lerp(med.z, fin.z, 0.6)), fin], (t) => alto * (d === 2 ? 0.07 : 0.026) * (t < 0.15 ? 0.5 : 1 - t * 0.55), (t) => mixColor(C.hoja[1], t > 0.75 ? C.luz : osc(C.hoja[0], 0.8), t), { sw: 1.1, em: (t) => Math.pow(t, 5) * g.brillo, up: V3(sal.x, 0.2, sal.z), pliegue: 0.6, fa: r(), dientes: d === 0 });
  }
  if (d < 2) M.bulto(top.x, top.y + alto * 0.02, top.z, alto * g.copa * 0.9, alto * 0.09, alto * g.copa * 0.9, d === 0 ? 2 : 1, (q) => mixColor(osc(C.hoja[0], 0.6), C.hoja[1], q.y * 0.5 + 0.5), { f: (q) => 0.9 + 0.16 * Math.sin(q.x * 6 + 1) * Math.sin(q.z * 7), sw: 0.15 });
}
function arbolBurbuja(M, r, C, d, g) {
  const alto = g.alto; const pts = curva(X0, V3((r() - 0.5) * 0.4, 1, (r() - 0.5) * 0.4), alto * 0.7, d === 0 ? 7 : 3, V3((r() - 0.5) * 1.2, 0.3, (r() - 0.5) * 1.2), 0.1, r);
  M.tubo(pts, (t) => alto * 0.03 * (1.5 - t), d === 0 ? 7 : 4, (t) => mixColor(C.tronco, C.hoja[2], t * 0.5), { sw: (t) => t * 0.2 });
  const n = d === 2 ? 1 : 4 + (r() * 4 | 0);
  for (let k = 0; k < n; k++) {
    const an = k * 2.4 + r(), q = pts[pts.length - 1 - (k % 3 === 0 ? 0 : Math.min(pts.length - 2, k % 3))], L = k === 0 ? 0 : alto * (0.10 + r() * 0.16), p = V3(q.x + Math.cos(an) * L, q.y + (k ? r() * alto * 0.12 : alto * 0.08), q.z + Math.sin(an) * L), s = alto * g.copa * (k === 0 ? 0.62 : 0.24 + r() * 0.26) * (d === 2 ? 1.4 : 1);
    if (k && d === 0) M.tubo([q, V3((q.x + p.x) / 2, (q.y + p.y) / 2 - alto * 0.02, (q.z + p.z) / 2), p], alto * 0.008, 4, C.tronco, { sw: 0.2 });
    M.bulto(p.x, p.y, p.z, s, s * 1.08, s, d === 0 ? 2 : 1, (n0) => mixColor(C.hoja[0], k % 2 ? C.hoja[2] : C.hoja[1], clamp(n0.y * 0.5 + 0.5, 0, 1)), { sw: 0.3, tr: 0.9, em: (n0) => g.brillo * 0.35 * (0.5 - 0.5 * n0.y), fa: r() });
  }
}
function arbolAbanico(M, r, C, d, g) {
  const alto = g.alto; const az = r() * TAU, lado = V3(Math.cos(az), 0, Math.sin(az)), tr = curva(X0, V3(0, 1, 0), alto * 0.38, 3, V3(), 0.05, r);
  M.tubo(tr, (t) => alto * 0.045 * (1.2 - t * 0.4), d === 0 ? 7 : 4, (t) => osc(C.tronco, 0.8 + 0.4 * t), {});
  const n = d === 0 ? 15 : d === 1 ? 9 : 5, top = tr[tr.length - 1];
  for (let k = 0; k < n; k++) {
    const u = (k / (n - 1)) * 2 - 1, an = u * 1.35, q = V3(lado.x * Math.sin(an), Math.cos(an) * 0.95 + 0.12, lado.z * Math.sin(an)), L = alto * (0.62 - 0.12 * Math.abs(u));
    const pts2 = curva(top, q, L, d === 0 ? 6 : 3, V3(lado.x * u * 0.5, -0.35 * Math.abs(u), lado.z * u * 0.5));
    M.cinta(pts2, (t) => alto * 0.075 * (t < 0.4 ? 0.12 : Math.sin((t - 0.4) / 0.6 * 2.9) * 0.95 + 0.05), (t) => (t < 0.4 ? C.tronco : mixColor(C.hoja[0], C.hoja[k % 3], t)), { sw: 0.4, up: V3(-lado.z, 0.1, lado.x), pliegue: 0.25, dientes: d === 0 });
  }
}
function arbolCandelabro(M, r, C, d, g) {
  const alto = g.alto; const col = (t) => mixColor(osc(C.hoja[0], 0.75), C.hoja[1], t), costil = d === 0 ? (a) => 0.84 + 0.16 * Math.abs(Math.cos(a * 4)) : null;
  M.tubo(curva(X0, ARR, alto * 0.45, 3, V3(), 0.04, r), (t) => alto * 0.05 * (1.2 - t * 0.4), d === 0 ? 16 : 5, (t) => mixColor(C.tronco, C.hoja[0], t), { secc: costil });
  const n = d === 2 ? 4 : 7 + (r() * 5 | 0);
  for (let k = 0; k < n; k++) {
    const an = k * 2.4, sal = alto * (0.10 + 0.22 * Math.sqrt(k / n)), y = alto * (0.32 + 0.12 * r()), cima = alto * (0.72 + 0.28 * r() * (1 - k / n * 0.5));
    const pts = [V3(Math.cos(an) * alto * 0.03, y, Math.sin(an) * alto * 0.03), V3(Math.cos(an) * sal * 0.75, y + alto * 0.03, Math.sin(an) * sal * 0.75), V3(Math.cos(an) * sal, y + alto * 0.12, Math.sin(an) * sal), V3(Math.cos(an) * sal * 1.06, (y + cima) / 2, Math.sin(an) * sal * 1.06), V3(Math.cos(an) * sal, cima, Math.sin(an) * sal)];
    M.tubo(pts, (t) => alto * 0.027 * (t > 0.9 ? 0.8 : 1), d === 0 ? 12 : 4, col, { secc: costil, sw: 0.04, punta: 0.9 });
    if (d === 0) M.copa(pts[4].x, cima + alto * 0.015, pts[4].z, alto * 0.034, alto * 0.02, alto * 0.034, 10, alto * 0.035, r, () => C.flor[k % 2], { sw: 0.1, em: g.brillo * 0.5 });
  }
}
const FORMAS_ARBOL = { copa: arbolCopa, parasol: arbolParasol, drago: arbolDragon, lloron: arbolLloron, burbuja: arbolBurbuja, abanico: arbolAbanico, candelabro: arbolCandelabro };

function palmera(M, r, C, d, g) {
  const alto = g.alto; const az = r() * TAU, inc = 0.15 + r() * 0.35; const pts = curva(X0, V3(Math.cos(az) * inc, 1, Math.sin(az) * inc), alto, d === 0 ? 9 : 4, V3(-Math.cos(az) * inc * 0.7, 0.3, -Math.sin(az) * inc * 0.7), 0.03, r);
  M.tubo(pts, (t) => alto * 0.022 * (1.5 - t * 0.8) * (1 + (d === 0 ? 0.07 * Math.sin(t * 60) : 0)), d === 0 ? 8 : 4, (t) => osc(C.tronco, 0.8 + 0.35 * t), { sw: (t) => t * t * 0.4 });
  const top = pts[pts.length - 1], n = d === 0 ? 13 : d === 1 ? 9 : 6;
  for (let k = 0; k < n; k++) { const an = k / n * TAU + r() * 0.3, el = 0.15 + (k % 3) * 0.32, L = alto * g.fronda * (0.85 + r() * 0.3); M.cinta(curva(top, dirDe(an, el), L, d === 0 ? 9 : 4, V3(0, -1.7, 0)), (t) => alto * 0.062 * Math.sin(Math.min(1, t * 1.15 + 0.08) * 2.9 + 0.1) * (d === 0 ? 1 : 1.1), (t) => mixColor(osc(C.hoja[0], 0.8), k % 4 === 0 ? C.hoja[2] : C.hoja[1], t), { sw: 0.9, swBase: 0.35, dientes: d === 0, pliegue: -0.35, fa: k / n }); }
  if (d === 0) for (let k = 0; k < 4; k++) { const an = r() * TAU; M.bulto(top.x + Math.cos(an) * alto * 0.03, top.y - alto * 0.02, top.z + Math.sin(an) * alto * 0.03, alto * 0.018, alto * 0.02, alto * 0.018, 1, C.flor[0], { sw: 0.35, em: g.brillo * 0.6 }); }
}
function conifera(M, r, C, d, g) {
  const alto = g.alto, capas = d === 0 ? g.capas : d === 1 ? Math.ceil(g.capas * 0.6) : 2; M.tubo([V3(0, 0, 0), V3(0, alto * 0.5, 0), V3(0, alto * 0.98, 0)], (t) => alto * 0.022 * (1.2 - t * 1.15), d === 0 ? 6 : 4, C.tronco, {});
  for (let k = 0; k < capas; k++) {
    const t = k / capas, y = alto * (0.13 + 0.83 * t), R = alto * g.copa * (1 - t * 0.93), h = alto * 0.92 / capas * 1.45, lad = d === 0 ? 18 : d === 1 ? 10 : 6, g0 = r() * TAU, base = M.nv;
    const c1 = osc(C.hoja[0], 0.55 + 0.2 * t), c2 = mixColor(C.hoja[0], C.hoja[1], 0.4 + 0.6 * t);
    const cima = M.v(0, y + h * 0.62, 0, c2, 0.12 * t + 0.05, 0, 0.4, 0);
    for (let s = 0; s < lad; s++) { const an = g0 + s / lad * TAU, rr = R * (s % 2 ? 0.66 : 1) * (0.9 + r() * 0.2); M.v(Math.cos(an) * rr, y - h * 0.38 * (s % 2 ? 0.55 : 1) * g.caida, Math.sin(an) * rr, s % 2 ? c1 : mixColor(c2, C.hoja[2], 0.25), 0.25 + 0.2 * t, 0, 0.4, 0); }
    const bajo = M.v(0, y + h * 0.05, 0, osc(c1, 0.4), 0.05, 0, 0, 0);
    for (let s = 0; s < lad; s++) { const a = base + 1 + s, b = base + 1 + (s + 1) % lad; M.t(cima, b, a); M.t(bajo, a, b); }
  }
}
function manglar(M, r, C, d, g) {
  const alto = g.alto, n = d === 0 ? 9 : 5, y0 = alto * 0.36;
  for (let k = 0; k < n; k++) { const an = k / n * TAU + r() * 0.4, R = alto * (0.16 + r() * 0.13); M.tubo([V3(Math.cos(an) * R, -0.5, Math.sin(an) * R), V3(Math.cos(an) * R * 0.86, alto * 0.12, Math.sin(an) * R * 0.86), V3(Math.cos(an) * R * 0.42, y0 * 0.86, Math.sin(an) * R * 0.42), V3(0, y0 * 1.1, 0)], (t) => alto * (0.010 + 0.012 * t), d === 0 ? 5 : 3, (t) => osc(C.tronco, 0.55 + 0.5 * t), { tapa: false }); }
  const M2 = new Malla(); arbolCopa(M2, r, C, d, { ...g, alto: alto * 0.72, tronco: 0.42, ramas: 4, abre: 1.0, copa: 0.26, achate: 0.6 });
  const b = M.nv; for (let k = 0; k < M2.nv; k++) { M.p.push(M2.p[k * 3], M2.p[k * 3 + 1] + y0, M2.p[k * 3 + 2]); }
  M.c.push(...M2.c); M.d.push(...M2.d); M.nf.push(...M2.nf); for (const q of M2.i) M.i.push(q + b);
  if (d === 0) for (let k = 0; k < 7; k++) { const an = r() * TAU, R = alto * (0.10 + r() * 0.2), y = alto * (0.72 + r() * 0.12), L = alto * (0.2 + r() * 0.3); M.tubo([V3(Math.cos(an) * R, y, Math.sin(an) * R), V3(Math.cos(an) * R * 1.05, y - L * 0.5, Math.sin(an) * R * 1.05), V3(Math.cos(an) * R, y - L, Math.sin(an) * R)], alto * 0.0035, 3, (t) => mixColor(C.hoja[1], C.luz, t), { sw: (t) => 0.3 + t * 0.9, em: (t) => t * t * g.brillo }); }
}

/* --- hongos ---------------------------------------------------------- */
function seta(M, r, C, d, g, px = 0, pz = 0, esc = 1) {
  const alto = g.alto * esc, R = g.R * esc, lad = d === 0 ? 22 : d === 1 ? 12 : 7; const inc = V3((r() - 0.5) * 0.35, 1, (r() - 0.5) * 0.35);
  const pts = curva(V3(px, -0.05 * alto, pz), inc, alto, d === 0 ? 6 : 3, V3(-inc.x, 0.3, -inc.z), 0.03, r), top = pts[pts.length - 1], tal = C.talo;
  M.tubo(pts, (t) => R * g.talloR * (1.25 - 0.55 * Math.sin(t * 2.6)), d === 0 ? 10 : 5, (t) => mixColor(osc(tal, 0.7), tal, t), { sw: (t) => t * 0.06, em: (t) => g.brillo * 0.12 * t, tapa: false });
  // sombrero: perfil según la forma
  const F = { cupula: [[1, 0], [0.99, 0.10], [0.90, 0.32], [0.66, 0.54], [0.34, 0.66], [0.02, 0.70]], plano: [[1, 0.02], [0.98, 0.09], [0.8, 0.16], [0.5, 0.21], [0.2, 0.24], [0.02, 0.25]], campana: [[1, -0.28], [0.95, 0.05], [0.72, 0.5], [0.45, 0.88], [0.2, 1.12], [0.02, 1.2]], copa: [[1, 0.52], [0.96, 0.56], [0.66, 0.36], [0.36, 0.18], [0.15, 0.10], [0.02, 0.08]], pico: [[1, -0.05], [0.7, 0.18], [0.36, 0.5], [0.16, 1.0], [0.06, 1.6], [0.01, 1.9]] }[g.forma];
  const col = (t, u) => { const man = g.motas && t > 0.12 && t < 0.86 && fract(Math.sin((Math.round(u * 11) * 12.9 + Math.round(t * 5) * 78.2)) * 43758.5) > 0.62; return man ? C.mota : mixColor(C.sombrero[0], C.sombrero[1], t); };
  M.torno(top.x, top.y, top.z, F.map(([a, b]) => [a * R, b * R * g.altoS]), lad, col, { em: (t) => g.brillo * 0.10 * (1 - t), onda: g.onda, ondas: 5, sw: 0.06, tr: 0.5 });
  // láminas por debajo, luminosas
  const bajo = F[0][1] * R * g.altoS; const base = M.nv;
  for (let k = 0; k < 3; k++) for (let s = 0; s < lad * (d === 0 ? 2 : 1); s++) { const n2 = lad * (d === 0 ? 2 : 1), an = s / n2 * TAU, u = [1, 0.55, 0.12][k], w = 1 + (g.onda || 0) * Math.sin(an * 5) * (k === 0 ? 0 : 0); M.v(top.x + Math.cos(an) * R * u * w, top.y + bajo + R * g.altoS * [0, 0.10, 0.02][k] * (g.forma === 'copa' ? -2.6 : 1) + (s % 2 ? 0 : R * 0.03 * (k < 2 ? 1 : 0)), top.z + Math.sin(an) * R * u * w, s % 2 ? C.lamina : osc(C.lamina, 0.6), 0.06, g.brillo * (0.9 - k * 0.2), 0.6, 0); }
  const n2 = lad * (d === 0 ? 2 : 1); for (let k = 0; k < 2; k++) for (let s = 0; s < n2; s++) { const s1 = (s + 1) % n2, a = base + k * n2 + s, b = base + k * n2 + s1, c = base + (k + 1) * n2 + s1, e = base + (k + 1) * n2 + s; M.q(a, b, c, e); }
}

/* --- plantas pequeñas y medianas ------------------------------------- */
function cristalesPlanta(M, r, C, d, g) {
  const n = d === 0 ? g.n : Math.ceil(g.n * 0.5);
  for (let k = 0; k < n; k++) { const an = k * 2.4 + r(), el = k === 0 ? 1.5 : 1.35 - r() * 0.75, L = g.alto * (k === 0 ? 1 : 0.35 + r() * 0.45), R = L * g.grosor * (0.8 + r() * 0.5); const p = k === 0 ? V3(0, -L * 0.1, 0) : V3(Math.cos(an) * R * 1.4, -L * 0.12, Math.sin(an) * R * 1.4); M.prisma(p, dirDe(an, el), L, R, g.lados, (t, s) => mixColor(osc(C.cristal[0], 0.55), C.cristal[1], clamp(t * 0.8 + (s % 2) * 0.25, 0, 1)), { em: g.brillo, rot: r() * 3, irreg: 0.14, desvio: 0.3, tr: 0.7 }); }
}
function cactus(M, r, C, d, g) {
  const alto = g.alto, lad = d === 0 ? 24 : 6, cost = d === 0 ? (a) => 0.8 + 0.2 * Math.abs(Math.cos(a * 5)) : null, col = (t) => mixColor(osc(C.hoja[0], 0.7), C.hoja[1], t);
  M.tubo(curva(V3(0, -0.1, 0), V3((r() - 0.5) * 0.1, 1, (r() - 0.5) * 0.1), alto, d === 0 ? 7 : 3, V3(), 0.02, r), (t) => alto * g.grosor * (t > 0.92 ? 0.72 : 0.85 + 0.25 * Math.sin(t * 2.6)), lad, col, { secc: cost, punta: 0.8 });
  const n = 1 + (r() * 4 | 0);
  for (let k = 0; k < n; k++) { const an = r() * TAU, y = alto * (0.3 + r() * 0.3), s = alto * (0.17 + r() * 0.08), h = alto * (0.2 + r() * 0.3); M.tubo([V3(0, y, 0), V3(Math.cos(an) * s * 0.7, y + s * 0.1, Math.sin(an) * s * 0.7), V3(Math.cos(an) * s, y + s * 0.45, Math.sin(an) * s), V3(Math.cos(an) * s, y + h, Math.sin(an) * s)], alto * g.grosor * 0.58, d === 0 ? 20 : 5, col, { secc: d === 0 ? (a) => 0.8 + 0.2 * Math.abs(Math.cos(a * 4)) : null, punta: 0.8 }); if (d === 0) M.copa(Math.cos(an) * s, y + h + alto * 0.03, Math.sin(an) * s, alto * 0.03, alto * 0.02, alto * 0.03, 9, alto * 0.05, r, () => C.flor[0], { em: g.brillo * 0.6, sw: 0.05 }); }
  if (d === 0) M.copa(0, alto * 1.03, 0, alto * 0.04, alto * 0.025, alto * 0.04, 12, alto * 0.06, r, () => C.flor[1], { em: g.brillo * 0.6, sw: 0.05 });
}
function coral(M, r, C, d, g) {
  const nivMax = d === 0 ? 4 : 3;
  const rama = (p, dir, L, R, niv) => { const pts = curva(p, dir, L, 2, V3(0, 0.25, 0), 0.12, r); M.tubo(pts, (t) => R * (1 - t * 0.3), d === 0 ? 6 : 4, (t) => mixColor(C.coral[0], C.coral[1], clamp((niv + t) / nivMax, 0, 1)), { sw: niv * 0.05, em: (t) => g.brillo * 0.5 * Math.pow((niv + t) / nivMax, 3), punta: 0.7 }); if (niv >= nivMax - 1) return; const n = 2 + (r() > 0.55 ? 1 : 0); for (let k = 0; k < n; k++) { const a = (k / n) * TAU + r() * 2; rama(pts[2], V3(dir.x + Math.cos(a) * g.abre, dir.y * 0.8 + 0.25, dir.z + Math.sin(a) * g.abre), L * (0.62 + r() * 0.2), R * 0.72, niv + 1); } };
  const n = 3 + (r() * 3 | 0); for (let k = 0; k < n; k++) { const a = k / n * TAU + r(); rama(V3(Math.cos(a) * 0.08 * g.alto, -0.05, Math.sin(a) * 0.08 * g.alto), dirDe(a, 0.75 + r() * 0.5), g.alto * 0.36, g.alto * 0.05, 0); }
}
function helecho(M, r, C, d, g) {
  const n = d === 0 ? g.n : Math.ceil(g.n * 0.55); for (let k = 0; k < n; k++) { const an = k * 2.4 + r() * 0.4, el = 0.75 + r() * 0.55, L = g.alto * (0.8 + r() * 0.4); M.cinta(curva(X0, dirDe(an, el), L, d === 0 ? 9 : 3, V3(0, -1.25, 0)), (t) => g.alto * g.ancho * Math.sin(Math.min(1, t * 1.05 + 0.10) * 2.95) * (d === 0 ? 1 : 0.8), (t) => mixColor(osc(C.hoja[0], 0.65), t > 0.8 ? C.hoja[2] : C.hoja[1], t), { sw: 0.7, dientes: d === 0, pliegue: -0.2, fa: k / n, em: (t) => g.brillo * 0.4 * Math.pow(t, 4) }); }
}
function junco(M, r, C, d, g) {
  const n = d === 0 ? g.n : Math.ceil(g.n * 0.5); for (let k = 0; k < n; k++) { const an = r() * TAU, R = r() * g.alto * 0.14, L = g.alto * (0.6 + r() * 0.5), p = V3(Math.cos(an) * R, -0.1, Math.sin(an) * R), pts = curva(p, V3(Math.cos(an) * 0.16, 1, Math.sin(an) * 0.16), L, d === 0 ? 4 : 2, V3(Math.cos(an) * 0.3, -0.1, Math.sin(an) * 0.3), 0.04, r); M.cinta(pts, (t) => g.alto * 0.012 * (1 - t * 0.8) * (d === 0 ? 1 : 1.8), (t) => mixColor(osc(C.hoja[0], 0.6), C.hoja[1], t), { sw: 0.8, pliegue: 0.3, fa: r() }); if (k % 3 === 0) { const f = pts[pts.length - 1]; M.bulto(f.x, f.y, f.z, g.alto * 0.018, g.alto * 0.07, g.alto * 0.018, d === 0 ? 1 : 0, k % 2 ? C.flor[0] : C.tronco, { sw: 0.8, em: g.brillo * (k % 2 ? 1 : 0.1), fa: 0 }); } }
}
function tubos(M, r, C, d, g) {
  const n = d === 0 ? g.n : Math.ceil(g.n * 0.6); for (let k = 0; k < n; k++) { const an = k * 2.4, R = g.alto * 0.09 * Math.sqrt(k) * 1.1, L = g.alto * (1 - k / n * 0.6) * (0.8 + r() * 0.35), rr = g.alto * g.grosor * (0.8 + r() * 0.5), pts = curva(V3(Math.cos(an) * R, -0.1, Math.sin(an) * R), V3(Math.cos(an) * 0.12, 1, Math.sin(an) * 0.12), L, d === 0 ? 5 : 2, V3(Math.cos(an) * 0.12, 0, Math.sin(an) * 0.12), 0.04, r), lad = d === 0 ? 12 : 6; const col = (t) => mixColor(osc(C.coral[0], 0.6), C.coral[1], t); const rad = (t) => rr * (0.8 + 0.12 * Math.sin(t * 25) * (d === 0 ? 1 : 0) + Math.pow(t, 8) * 0.55); M.tubo(pts, rad, lad, col, { tapa: false, sw: (t) => t * 0.08 }); M.tubo(pts.slice(-3), (t) => rad(0.6 + 0.4 * t) * 0.86, lad, (t) => mixColor(C.luz, C.coral[1], t), { tapa: false, dentro: true, em: (t) => g.brillo * (1.1 - t * 0.7), sw: 0.07 }); }
}
function globo(M, r, C, d, g) {
  const L = g.alto, pts = curva(V3(0, -0.1, 0), V3((r() - 0.5) * 0.3, 1, (r() - 0.5) * 0.3), L, d === 0 ? 7 : 3, V3((r() - 0.5) * 0.6, 0.4, (r() - 0.5) * 0.6), 0.08, r), f = pts[pts.length - 1], R = g.R; M.tubo(pts, L * 0.012, d === 0 ? 5 : 3, C.tronco, { sw: (t) => t * 0.9, tapa: false });
  M.bulto(f.x, f.y + R * 0.9, f.z, R, R * 1.12, R, d === 0 ? 3 : 1, (n) => { const g1 = 0.5 + 0.5 * Math.cos(Math.atan2(n.z, n.x) * 8); return mixColor(mixColor(C.hoja[2], C.flor[1], n.y * 0.5 + 0.5), C.luz, g1 * 0.35); }, { sw: 0.9, tr: 0.95, em: (n) => g.brillo * (0.25 + 0.35 * (0.5 - n.y * 0.5)), f: (n) => 1 + 0.05 * Math.cos(Math.atan2(n.z, n.x) * 8) * (1 - n.y * n.y) });
  if (d === 0) for (let k = 0; k < 5; k++) { const an = k / 5 * TAU; M.cinta(curva(V3(f.x + Math.cos(an) * R * 0.3, f.y + R * 0.1, f.z + Math.sin(an) * R * 0.3), V3(Math.cos(an) * 0.4, -1, Math.sin(an) * 0.4), R * (0.8 + r() * 0.8), 4, V3(0, -0.4, 0)), (t) => R * 0.04 * (1 - t), C.luz, { sw: 0.5, swBase: 0.9, em: g.brillo * 0.7 }); }
  for (let k = 0; k < (d === 0 ? 5 : 3); k++) { const an = k / 5 * TAU + r(); M.cinta(curva(X0, dirDe(an, 0.5), L * 0.35, d === 0 ? 4 : 2, V3(0, -0.9, 0)), (t) => L * 0.05 * Math.sin(t * 2.8 + 0.2), (t) => mixColor(C.hoja[0], C.hoja[1], t), { sw: 0.2 }); }
}
function bulbo(M, r, C, d, g) {
  const R = g.R, lad = d === 0 ? 20 : 8; M.torno(0, -R * 0.2, 0, [[R * 0.45, 0], [R * 0.95, R * 0.4], [R, R * 0.85], [R * 0.78, R * 1.35], [R * 0.4, R * 1.75], [R * 0.16, R * 2.1], [R * 0.1, R * 2.5]], lad, (t, u) => mixColor(mixColor(osc(C.hoja[0], 0.7), C.hoja[2], t), C.luz, (Math.round(u * 10) % 2) * 0.22), { onda: 0.05, ondas: 10, em: (t) => g.brillo * 0.5 * Math.pow(t, 2), tr: 0.6, sw: (t) => t * 0.05 });
  for (let k = 0; k < (d === 0 ? 7 : 4); k++) { const an = k / 7 * TAU + r() * 0.4; M.cinta(curva(V3(Math.cos(an) * R * 0.6, 0, Math.sin(an) * R * 0.6), dirDe(an, 0.9), R * 1.9, d === 0 ? 5 : 2, V3(Math.cos(an), -1.1, Math.sin(an))), (t) => R * 0.24 * Math.sin(Math.min(1, t + 0.12) * 2.95), (t) => mixColor(osc(C.hoja[0], 0.7), C.hoja[1], t), { sw: 0.25 }); }
}
function arbusto(M, r, C, d, g) {
  const n = 3 + (r() * 3 | 0), col = (y, k) => mixColor(osc(C.hoja[0], 0.5), k > 0.86 ? C.flor[0] : k > 0.7 ? C.hoja[2] : C.hoja[1], y);
  for (let k = 0; k < n; k++) { const an = k * 2.4, R = k ? g.alto * 0.42 : 0, s = g.alto * (k ? 0.34 + r() * 0.2 : 0.55), x = Math.cos(an) * R, z = Math.sin(an) * R; if (d === 0) M.copa(x, s * 0.62, z, s, s * 0.78, s, Math.round(g.hojas / n), g.alto * g.hojaTam, r, col, { sw: 0.35, ancho: g.hojaAncho }); else M.bulto(x, s * 0.55, z, s * 1.05, s * 0.8, s * 1.05, 1, (q) => col(clamp(q.y * 0.5 + 0.55, 0, 1), 0.4), { f: (q) => 0.9 + 0.15 * Math.sin(q.x * 7 + k) * Math.sin(q.z * 6), sw: 0.25 }); }
}
function flor(M, r, C, d, g) {
  const n = d === 0 ? g.n : Math.ceil(g.n / 2);
  for (let k = 0; k < n; k++) {
    const an = k * 2.4 + r(), R = Math.sqrt(k) * g.alto * 0.2, L = g.alto * (0.65 + r() * 0.5), pts = curva(V3(Math.cos(an) * R, -0.05, Math.sin(an) * R), V3((r() - 0.5) * 0.5, 1, (r() - 0.5) * 0.5), L, d === 0 ? 4 : 2, V3(0, 0.2, 0), 0.06, r), f = pts[pts.length - 1], c = C.flor[k % 3 === 2 ? 1 : 0], np = d === 0 ? g.petalos : 4, s = g.alto * g.petalo;
    M.tubo(pts, g.alto * 0.012, d === 0 ? 4 : 3, C.hoja[0], { sw: (t) => t * 0.8, tapa: false });
    for (let q = 0; q < np; q++) { const a = q / np * TAU + r() * 0.1; M.cinta(curva(f, dirDe(a, g.abierta), s, d === 0 ? 3 : 1, V3(0, g.cae, 0)), (t) => s * g.petAncho * Math.sin(Math.min(1, t * 0.9 + 0.18) * 2.95), (t) => mixColor(osc(c, 0.65), c, t), { swBase: 0.8, em: (t) => g.brillo * 0.35 * t, pliegue: 0.2, tr: 0.9 }); }
    M.bulto(f.x, f.y + s * 0.06, f.z, s * 0.16, s * 0.13, s * 0.16, d === 0 ? 1 : 0, C.luz, { em: g.brillo * 1.2 + 0.1, sw: 0.8 });
    if (d === 0) for (let q = 0; q < 2; q++) { const a = r() * TAU; M.cinta(curva(pts[1], dirDe(a, 0.5), L * 0.42, 3, V3(0, -0.6, 0)), (t) => L * 0.06 * Math.sin(t * 2.7 + 0.25), C.hoja[1], { sw: 0.3, swBase: 0.2 }); }
  }
}
function liquen(M, r, C, d, g) {
  const n = d === 0 ? 5 : 3; for (let k = 0; k < n; k++) { const an = k * 2.4, R = Math.sqrt(k) * g.alto * 0.7, s = g.alto * (0.4 + r() * 0.6), c = k % 2 ? C.hoja[1] : C.hoja[2]; M.torno(Math.cos(an) * R, 0, Math.sin(an) * R, [[s, -0.02], [s * 0.92, 0.05 * s + 0.02], [s * 0.6, 0.03 * s + 0.015], [s * 0.3, 0.07 * s + 0.02], [0.01, 0.04 * s + 0.02]], d === 0 ? 16 : 8, (t) => mixColor(mixColor(c, C.luz, 0.12), osc(c, 0.5), Math.abs(Math.sin(t * 6))), { onda: 0.24, ondas: 6, em: (t) => g.brillo * 0.35 * (1 - t) }); }
}
function zarcillo(M, r, C, d, g) {
  const n = d === 0 ? g.n : Math.ceil(g.n * 0.6); for (let k = 0; k < n; k++) { const an = k / n * TAU + r() * 0.6, L = g.alto * (0.7 + r() * 0.5), pts = [], N = d === 0 ? 16 : 7, gir = g.vueltas * TAU * (r() > 0.5 ? 1 : -1); for (let q = 0; q <= N; q++) { const t = q / N, sub = Math.min(1, t / 0.62), riz = Math.max(0, (t - 0.62) / 0.38), R = g.alto * (0.05 + 0.16 * sub), rr = g.alto * 0.12 * (1 - riz) * Math.min(1, riz * 5 + 0.0); const cx = Math.cos(an) * R, cz = Math.sin(an) * R, y = L * Math.sin(sub * 1.45); pts.push(V3(cx + Math.cos(an) * Math.sin(riz * gir * 0.6) * rr, -0.1 + y + (riz > 0 ? (Math.cos(riz * gir * 0.6) - 1) * rr * 0.9 : 0), cz + Math.sin(an) * Math.sin(riz * gir * 0.6) * rr)); } M.tubo(pts, (t) => g.alto * 0.026 * (1 - t * 0.85), d === 0 ? 6 : 3, (t) => mixColor(mixColor(C.tronco, C.hoja[0], 0.6), C.luz, Math.pow(t, 3)), { sw: (t) => t * 0.9, em: (t) => g.brillo * Math.pow(t, 3) }); }
}

/* ---------------------------------------------------------------------
   Rocas, minerales, ruinas y construcciones. Mismo sistema que las
   plantas: funciones que llenan una Malla con dos o tres niveles.
   --------------------------------------------------------------------- */
const BLANCO = new THREE.Color(1, 1, 1);
const gris = (k) => new THREE.Color(k, k, k);

/** Recorta un bulto con planos al azar: cantos vivos de roca partida. */
function tallar(r, n, prof = 0.72) {
  const pl = []; for (let k = 0; k < n; k++) { const d = V3(r() * 2 - 1, r() * 1.6 - 0.8, r() * 2 - 1).normalize(); pl.push([d, prof + r() * (1 - prof) * 0.9]); }
  return (p) => { let k = 1; for (const [d, o] of pl) { const c = p.dot(d); if (c > o) k = Math.min(k, o / c); } return k; };
}
function rocaSuelta(M, r, C, d, g) {
  const n = d === 0 ? g.piezas : Math.min(2, g.piezas);
  for (let q = 0; q < n; q++) {
    const s = q === 0 ? 1 : 0.28 + r() * 0.3, a = r() * TAU, R = q === 0 ? 0 : 0.95 + r() * 0.45, T = tallar(r, g.planos, g.corte), f1 = r() * 9, ay = g.ach * (0.8 + r() * 0.4);
    M.bulto(Math.cos(a) * R * g.R, (ay * s * 0.42 - 0.08) * g.R, Math.sin(a) * R * g.R, g.R * s, g.R * s * ay, g.R * s * (0.75 + r() * 0.4), d === 0 ? (q ? 2 : 3) : d === 1 ? 2 : 1, (n0) => gris(0.86 + 0.22 * n0.y + 0.1 * Math.sin(n0.x * 9 + f1)), { f: (p) => T(p) * (1 + g.rugo * Math.sin(p.x * 7 + f1) * Math.sin(p.y * 6 + f1 * 2) * Math.sin(p.z * 8)) });
  }
}
function cantosRodados(M, r, C, d, g) {
  const n = d === 0 ? g.n : Math.ceil(g.n / 2); for (let k = 0; k < n; k++) { const a = r() * TAU, R = Math.sqrt(r()) * g.R, s = g.tam * (0.35 + r() * r() * 1.2), f1 = r() * 9; M.bulto(Math.cos(a) * R, s * 0.25, Math.sin(a) * R, s, s * (0.5 + r() * 0.25), s * (0.7 + r() * 0.4), d === 0 ? 1 : 0, () => gris(0.8 + 0.3 * fract(f1)), { f: (p) => 0.94 + 0.08 * Math.sin(p.x * 4 + f1) }); }
}
function monolito(M, r, C, d, g) {
  const n = 1 + (g.grupo ? (r() * 3 | 0) : 0); for (let k = 0; k < n; k++) { const T = tallar(r, 12, 0.62), a = r() * TAU, R = k ? g.alto * 0.3 : 0, h = g.alto * (k ? 0.35 + r() * 0.35 : 1), an = h * g.ancho, inc = (r() - 0.5) * 0.35, f1 = r() * 9; M.bulto(Math.cos(a) * R + inc * h * 0.3, h * 0.42, Math.sin(a) * R, an, h * 0.6, an * (0.45 + r() * 0.35), d === 0 ? 3 : d === 1 ? 2 : 1, (n0) => gris(0.82 + 0.2 * n0.y + 0.08 * Math.sin(n0.y * 14 + f1)), { f: (p) => T(p) * (1 + 0.05 * Math.sin(p.y * 16 + f1)) }); }
}
function aguja(M, r, C, d, g) {
  const n = 1 + (r() * g.grupo | 0); for (let k = 0; k < n; k++) {
    const h = g.alto * (k ? 0.3 + r() * 0.45 : 1), a = r() * TAU, R = k ? g.alto * (0.12 + r() * 0.14) : 0, f1 = r() * 9, f2 = r() * 9, N = d === 0 ? 16 : d === 1 ? 8 : 4, L = d === 0 ? 14 : d === 1 ? 9 : 5, per = [];
    for (let q = 0; q <= N; q++) { const t = q / N, est = g.estratos ? 1 + 0.16 * Math.sin(t * 34 + f1) + 0.10 * Math.sin(t * 71) : 1; per.push([Math.max(0.001, h * g.ancho * Math.pow(1 - t, g.punta) * est * (q === N ? 0 : 1) * (1 + 0.12 * Math.sin(t * 9 + f2))), t * h - 0.06 * h]); }
    M.torno(Math.cos(a) * R, 0, Math.sin(a) * R, per, L, (t, u) => gris((g.estratos ? 0.82 + 0.2 * Math.sin(t * 34 + f1) : 0.88) + 0.1 * Math.sin(u * TAU * 3 + f2)), { onda: 0.22, ondas: 3, giro: 0.35, incl: { x: (r() - 0.5) * 0.18, z: (r() - 0.5) * 0.18 } });
  }
}
function pinaculo(M, r, C, d, g) {
  const n = 2 + (r() * 3 | 0); for (let k = 0; k < n; k++) {
    const h = g.alto * (k ? 0.45 + r() * 0.5 : 1), a = k * 2.4 + r(), R = k ? g.alto * (0.18 + r() * 0.2) : 0, f1 = r() * 9, N = d === 0 ? 20 : 8, L = d === 0 ? 14 : 7, w = h * 0.085 * (0.8 + r() * 0.5), per = [];
    for (let q = 0; q <= N; q++) { const t = q / N; let e = 1.9 - 1.25 * Math.min(1, t * 1.9) + 0.22 * Math.sin(t * 24 + f1); if (t > 0.84) e = 1.75 * Math.sqrt(Math.max(0, 1 - Math.pow((t - 0.92) / 0.09, 2))) + 0.25 * (1 - t); per.push([Math.max(0.01, w * e), t * h - 0.05 * h]); }
    M.torno(Math.cos(a) * R, 0, Math.sin(a) * R, per, L, (t) => (t > 0.84 ? gris(0.62) : mixColor(gris(1.02), new THREE.Color(1.1, 0.86, 0.72), 0.5 + 0.5 * Math.sin(t * 30 + f1))), { onda: 0.14, ondas: 4, giro: 0.2 });
  }
}
function cristalRoca(M, r, C, d, g) {
  const n = d === 0 ? g.n : d === 1 ? Math.ceil(g.n * 0.6) : 4; for (let k = 0; k < n; k++) { const an = k * 2.4 + r() * 0.8, u = k / n, L = g.alto * (k === 0 ? 1 : (1 - u * 0.75) * (0.45 + r() * 0.5)), R = L * g.grosor * (0.75 + r() * 0.5), el = 1.52 - Math.min(1.1, u * 1.2 * g.abre + (k ? 0.12 : 0)); M.prisma(V3(Math.cos(an) * R * 0.9, -L * 0.14, Math.sin(an) * R * 0.9), dirDe(an, el), L, R, g.lados, (t, s) => mixColor(osc(C.cristal[0], 0.7), C.cristal[1], clamp(t * 0.7 + (s % 3) * 0.17, 0, 1)), { em: g.brillo, rot: r() * 3, irreg: 0.18, desvio: 0.45, tr: 0.7, punta: 0.16 + r() * 0.16 }); }
  if (d === 0) for (let k = 0; k < 14; k++) { const an = r() * TAU, R = g.alto * (0.14 + r() * 0.28), L = g.alto * (0.05 + r() * 0.1); M.prisma(V3(Math.cos(an) * R, -L * 0.2, Math.sin(an) * R), dirDe(an, 0.8 + r() * 0.7), L, L * 0.2, 5, (t) => mixColor(C.cristal[0], C.cristal[1], t), { em: g.brillo, rot: r() * 3, tr: 0.7 }); }
}
function columnas(M, r, C, d, g) {
  const N = d === 0 ? g.n : d === 1 ? g.n - 1 : 2, a = g.a, f1 = r() * 9; for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) { const k = -i - j; if (Math.abs(k) > N) continue; const esc = d === 2 ? g.n / 2 : 1, x = a * esc * 1.732 * (i + j / 2), z = a * esc * 1.5 * j, dd = Math.hypot(x, z) / (a * 1.732 * g.n), h = g.alto * clamp((1.05 - dd * 0.85) * (0.75 + 0.5 * fract(Math.sin(i * 127.1 + j * 311.7 + f1) * 43758.5)), 0.04, 1.3); const to = 0.78 + 0.3 * fract(Math.sin(i * 269.5 + j * 183.3) * 43758.5); const base = M.nv; const lados = 6; const inc = (r() - 0.5) * 0.02; const cT = gris(to * 1.12), cL = gris(to * 0.86);
    for (let s = 0; s < lados; s++) { const a0 = s / 6 * TAU + Math.PI / 6, a1 = (s + 1) / 6 * TAU + Math.PI / 6, q = a * esc * 0.985; const b = M.nv; M.v(x + Math.cos(a0) * q, -0.8, z + Math.sin(a0) * q, gris(to * 0.7)); M.v(x + Math.cos(a1) * q, -0.8, z + Math.sin(a1) * q, gris(to * 0.7)); M.v(x + Math.cos(a1) * q + inc * h, h, z + Math.sin(a1) * q, cL); M.v(x + Math.cos(a0) * q + inc * h, h, z + Math.sin(a0) * q, cL); M.q(b, b + 3, b + 2, b + 1); }
    const c = M.v(x + inc * h, h + 0.02 * a, z, cT); const p0 = M.nv; for (let s = 0; s < 6; s++) { const a0 = s / 6 * TAU + Math.PI / 6; M.v(x + Math.cos(a0) * a * esc * 0.985 + inc * h, h, z + Math.sin(a0) * a * esc * 0.985, cT); } for (let s = 0; s < 6; s++) M.t(c, p0 + (s + 1) % 6, p0 + s); }
}
function arco(M, r, C, d, g) {
  const L = g.luz, H = g.alto, f1 = r() * 9, N = d === 0 ? 26 : d === 1 ? 14 : 8, pts = []; for (let k = 0; k <= N; k++) { const t = k / N, a = Math.PI * t; pts.push(V3(-Math.cos(a) * L * (1 + 0.08 * Math.sin(a * 3 + f1)), Math.pow(Math.sin(a), 0.72) * H - 1.4 * (1 - Math.sin(a)), Math.sin(a * 2 + f1) * L * 0.10)); }
  for (const q of [0.24, 0.52]) { const a = pts[0], b = pts[pts.length - 1]; pts.unshift(V3(a.x, -1.4 - L * q, a.z)); pts.push(V3(b.x, -1.4 - L * q, b.z)); } // las patas siguen bajo tierra: en una ladera, la de abajo no se queda en el aire
  M.tubo(pts, (t) => H * g.grosor * (1.55 - 1.0 * Math.sin(t * Math.PI) + 0.14 * Math.sin(t * 23 + f1) + 0.09 * Math.sin(t * 51)), d === 0 ? 14 : d === 1 ? 9 : 6, (t, u) => gris(0.84 + 0.16 * Math.sin(t * 28 + u * 3 + f1)), { secc: (a, t) => 1 + 0.16 * Math.sin(a * 2 + t * 5 + f1) + 0.07 * Math.sin(a * 5 + t * 17) });
}

/* --- ruinas y reliquias ---------------------------------------------- */
function columnaRota(M, r, x, z, h, R, d, tumbada = false) {
  const lad = d === 0 ? 16 : 8, col = (t) => gris(0.95 + 0.12 * Math.sin(t * 14)); const ac = d === 0 ? (a) => 0.94 + 0.06 * Math.abs(Math.cos(a * 5)) : null;
  if (tumbada) { const a = r() * TAU; M.tubo([V3(x, R * 0.7, z), V3(x + Math.cos(a) * h * 0.5, R * 0.8, z + Math.sin(a) * h * 0.5), V3(x + Math.cos(a) * h, R * 0.65, z + Math.sin(a) * h)], R, lad, col, { secc: ac, punta: 0.05 }); return; }
  M.caja(x, R * 0.3, z, R * 3, R * 1.2, R * 3, gris(0.9)); M.tubo([V3(x, 0, z), V3(x, h * 0.5, z), V3(x + (r() - 0.5) * R * 0.3, h, z + (r() - 0.5) * R * 0.3)], (t) => R * (1.06 - t * 0.12), lad, col, { secc: ac, punta: 0.35 });
}
function ruina(M, r, C, d, g) {
  const n = g.cols, R = g.R; for (let k = 0; k < n; k++) { const a = k / n * TAU, h = g.alto * (r() > 0.45 ? 1 : 0.2 + r() * 0.6); columnaRota(M, r, Math.cos(a) * R, Math.sin(a) * R, h, g.alto * 0.075, d, r() > 0.86); if (h === g.alto && k % 2 === 0) M.caja(Math.cos(a + Math.PI / n) * R * 0.98, h + g.alto * 0.05, Math.sin(a + Math.PI / n) * R * 0.98, g.alto * 0.2, g.alto * 0.13, R * TAU / n * 1.08, gris(1.0), { ry: -a - Math.PI / n }); }
  M.torno(0, -1.2, 0, [[R * 1.35, 0], [R * 1.35, 1.35], [R * 1.22, 1.36], [R * 1.22, 1.62], [0.01, 1.64]], d === 0 ? 40 : 16, (t) => gris(0.86 + 0.1 * t));
  M.torno(0, 0.4, 0, [[R * 0.30, 0], [R * 0.26, g.alto * 0.22], [R * 0.32, g.alto * 0.24], [0.01, g.alto * 0.25]], d === 0 ? 24 : 10, gris(0.95));
  M.bulto(0, g.alto * 0.46, 0, g.alto * 0.12, g.alto * 0.12, g.alto * 0.12, d === 0 ? 2 : 1, C.luz, { em: 1.6 });
}
function obelisco(M, r, C, d, g) {
  const h = g.alto, w = h * 0.075; M.caja(0, 0.1 * w, 0, w * 3.4, w * 2, w * 3.4, gris(0.8)); M.caja(0, h * 0.46, 0, w * 1.9, h * 0.94, w * 1.9, (t) => gris(0.75 + 0.25 * t), { techo: 0.68 }); M.caja(0, h * 0.965, 0, w * 1.9 * 0.68, w * 1.7, w * 1.9 * 0.68, gris(1.1), { techo: 0.02 });
  if (d < 2) for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2; for (let k = 0; k < (d === 0 ? 14 : 5); k++) { const y = h * (0.12 + 0.78 * (k + r() * 0.5) / 14 * (d === 0 ? 1 : 2.6)), ww = lerp(w * 0.955, w * 0.955 * 0.68, y / h) + 0.02, l = w * (0.15 + r() * 0.5); M.caja(Math.sin(a) * ww, y, Math.cos(a) * ww, l, h * (0.006 + (r() > 0.6 ? 0.02 : 0)), 0.05, C.luz, { ry: a, em: 1.7 }); } }
}
function estatua(M, r, C, d, g) {
  const h = g.alto, lad = d === 0 ? 22 : d === 1 ? 12 : 7, c = (t) => gris(0.82 + 0.25 * t); M.caja(0, h * 0.04, 0, h * 0.42, h * 0.12, h * 0.42, gris(0.8)); M.caja(0, h * 0.115, 0, h * 0.34, h * 0.05, h * 0.34, gris(0.95));
  if (g.pose === 'cabeza') {
    M.bulto(0, h * 0.52, 0, h * 0.19, h * 0.42, h * 0.20, d === 0 ? 4 : 2, (n) => gris(0.85 + 0.15 * n.y), { f: (p) => { const cara = Math.max(0, p.z); let k = tallar0(p); k += 0.20 * Math.exp(-(p.x * p.x) / 0.012) * smooth(-0.35, 0.05, p.y) * smooth(0.28, 0.12, p.y) * cara; k -= 0.15 * Math.exp(-(Math.pow(Math.abs(p.x) - 0.36, 2) / 0.022 + Math.pow(p.y - 0.2, 2) / 0.010)) * cara; k += 0.09 * Math.exp(-(Math.pow(p.y - 0.34, 2) / 0.006)) * cara; k += 0.06 * Math.exp(-(p.x * p.x / 0.05 + Math.pow(p.y + 0.5, 2) / 0.004)) * cara; return k; } });
    if (d < 2) for (const s of [-1, 1]) M.bulto(s * h * 0.066, h * 0.60, h * 0.155, h * 0.017, h * 0.010, h * 0.012, 1, C.luz, { em: 2 });
    return;
  }
  if (g.pose === 'ajedrez') {
    const P0 = { peon: [[0.2, 0], [0.2, 0.05], [0.13, 0.1], [0.08, 0.3], [0.07, 0.48], [0.13, 0.52], [0.07, 0.56], [0.12, 0.64], [0.14, 0.74], [0.11, 0.84], [0.01, 0.88]], torre: [[0.22, 0], [0.22, 0.07], [0.15, 0.12], [0.12, 0.35], [0.12, 0.6], [0.18, 0.68], [0.18, 0.86], [0.13, 0.86], [0.13, 0.8], [0.01, 0.8]], alfil: [[0.21, 0], [0.21, 0.06], [0.13, 0.12], [0.07, 0.35], [0.06, 0.58], [0.13, 0.62], [0.07, 0.66], [0.11, 0.76], [0.08, 0.9], [0.03, 0.96], [0.035, 1.0], [0.01, 1.03]], reina: [[0.23, 0], [0.23, 0.07], [0.14, 0.13], [0.08, 0.38], [0.07, 0.68], [0.15, 0.72], [0.08, 0.76], [0.14, 0.95], [0.10, 0.96], [0.05, 0.98], [0.05, 1.04], [0.01, 1.06]], rey: [[0.23, 0], [0.23, 0.07], [0.14, 0.13], [0.09, 0.38], [0.08, 0.68], [0.15, 0.72], [0.09, 0.76], [0.13, 0.96], [0.06, 1.0], [0.01, 1.02]] }[g.pieza];
    M.p.length = M.c.length = M.d.length = M.i.length = M.nf.length = 0; M.torno(0, 0, 0, P0.map(([a, b]) => [a * h, b * h]), d === 0 ? 40 : d === 1 ? 20 : 10, (t) => gris(0.9 + 0.15 * t)); if (g.pieza === 'rey') { M.caja(0, h * 1.09, 0, h * 0.03, h * 0.16, h * 0.03, gris(1)); M.caja(0, h * 1.1, 0, h * 0.1, h * 0.03, h * 0.03, gris(1)); } return;
  }
  M.torno(0, h * 0.13, 0, [[h * 0.13, 0], [h * 0.12, h * 0.1], [h * 0.085, h * 0.3], [h * 0.10, h * 0.42], [h * 0.115, h * 0.5], [h * 0.05, h * 0.56], [h * 0.035, h * 0.6]], lad, c, { onda: 0.12, ondas: 7 });
  M.bulto(0, h * 0.80, 0, h * 0.055, h * 0.075, h * 0.06, d === 0 ? 2 : 1, gris(1)); M.torno(0, h * 0.80, 0, [[h * 0.085, -h * 0.07], [h * 0.09, 0], [h * 0.065, h * 0.09], [0.01, h * 0.12]], lad, gris(0.85), {});
  for (const s of [-1, 1]) { const b = g.pose === 'ofrenda' ? [V3(s * h * 0.10, h * 0.6, 0), V3(s * h * 0.17, h * 0.5, h * 0.05), V3(s * h * 0.06, h * 0.54, h * 0.18)] : [V3(s * h * 0.10, h * 0.6, 0), V3(s * h * 0.20, h * 0.76, 0), V3(s * h * 0.07, h * 0.98, h * 0.02)]; M.tubo(curvaDe(b, d === 0 ? 8 : 3), (t) => h * 0.03 * (1.2 - t * 0.5), d === 0 ? 8 : 5, gris(0.95)); }
  const oy = g.pose === 'ofrenda' ? h * 0.57 : h * 1.02; M.bulto(0, oy, g.pose === 'ofrenda' ? h * 0.18 : h * 0.02, h * 0.05, h * 0.05, h * 0.05, d === 0 ? 2 : 1, C.luz, { em: 2 });
}
const tallar0 = (p) => 1 - 0.18 * Math.pow(Math.abs(p.x), 3) - 0.12 * Math.max(0, -p.z);
function curvaDe(ps, n) { const c = new THREE.CatmullRomCurve3(ps); return c.getPoints(n); }
function fosil(M, r, C, d, g) {
  const L = g.largo, n = d === 0 ? 11 : 6, hueso = (t) => mixColor(new THREE.Color(0.95, 0.90, 0.78), new THREE.Color(0.72, 0.64, 0.5), t), H = L * 0.24, sp = [];
  for (let k = 0; k <= 12; k++) { const t = k / 12; sp.push(V3((t - 0.5) * L, H * (0.35 + 0.75 * Math.sin(t * 2.7 + 0.2)) - (t > 0.75 ? (t - 0.75) * L * 0.35 : 0), Math.sin(t * 4) * L * 0.03)); }
  M.tubo(sp, (t) => L * 0.017 * (0.35 + Math.sin(t * 3) * 1.1) * (d === 0 ? 1 + 0.35 * Math.sin(t * 120) : 1), d === 0 ? 7 : 4, hueso);
  for (let k = 0; k < n; k++) { const t = 0.16 + 0.56 * k / (n - 1), i = Math.floor(t * 12), p = sp[i].clone().lerp(sp[i + 1], t * 12 - i), an = H * (0.55 + 0.75 * Math.sin((t - 0.1) / 0.7 * Math.PI)); if (r() < 0.12) continue; for (const s of [-1, 1]) { const corte = r() > 0.8 ? 0.55 : 1, q = []; for (let j = 0; j <= (d === 0 ? 8 : 4); j++) { const a = j / (d === 0 ? 8 : 4) * 2.5 * corte; q.push(V3(p.x + a * L * 0.008, p.y - (1 - Math.cos(a)) * an * 0.72, p.z + s * Math.sin(a) * an * 0.95)); } M.tubo(q, (u) => L * 0.0085 * (1.15 - u * 0.75), d === 0 ? 5 : 3, hueso); } }
  const c0 = sp[0]; M.bulto(c0.x - L * 0.075, c0.y - L * 0.012, c0.z, L * 0.10, L * 0.048, L * 0.05, d === 0 ? 3 : 1, (p) => hueso(0.5 - p.y * 0.5), { f: (p) => { let k = 1; k -= 0.30 * Math.exp(-(Math.pow(p.x + 0.05, 2) / 0.03 + Math.pow(Math.abs(p.z) - 0.75, 2) / 0.06 + Math.pow(p.y - 0.35, 2) / 0.05)); k -= 0.25 * smooth(-0.2, -0.9, p.x) * Math.abs(p.z); return k; } });
  M.bulto(c0.x - L * 0.085, c0.y - L * 0.055, c0.z, L * 0.082, L * 0.014, L * 0.034, d === 0 ? 2 : 1, hueso(0.6));
  if (d === 0) for (let k = 0; k < 9; k++) for (const s of [-1, 1]) M.torno(c0.x - L * (0.165 - k * 0.012), c0.y - L * 0.042, c0.z + s * L * (0.012 + k * 0.0024), [[L * 0.0035, 0], [0.001, -L * 0.016]], 5, hueso(0));
  if (g.cuernos) for (const s of [-1, 1]) M.tubo(curva(V3(c0.x - L * 0.03, c0.y + L * 0.02, s * L * 0.03), V3(0.6, 0.7, s * 0.6), L * 0.17, 7, V3(-1.6, 0.7, 0)), (t) => L * 0.012 * (1 - t), 6, hueso);
}

/* --- construcciones --------------------------------------------------- */
// El canal aDat.w ≥ 2 marca paredes con ventanas; el número de encima (2..3) elige la densidad.
function torre(M, r, C, d, g) {
  const h = g.alto, w = g.ancho, tipo = g.forma, cp = C.muro, ven = 2.0 + g.ventanas; const c = (k) => osc(cp, k);
  const cuerpo = (x, z, sx, sy, sz, y0, ry = 0, techo = 1) => { M.caja(x, y0 + sy / 2, z, sx, sy, sz, (t, nx, ny) => c(ny > 0 ? 0.6 : 0.85 + 0.2 * t), { ry, techo, fa: ven, sinBase: true }); };
  if (tipo === 'escalonada') { let y = -14, s = w, tot = h + 14; const n = 3 + (r() * 3 | 0); for (let k = 0; k < n; k++) { const hh = tot * (k === 0 ? 0.42 : 0.58 / (n - 1)); cuerpo(0, 0, s, hh, s * g.prop, y); y += hh; if (d < 2) M.caja(0, y + 0.25, 0, s * 1.02, 0.5, s * g.prop * 1.02, k % 2 ? C.luz : c(0.5), { em: k % 2 ? 1.4 : 0 }); s *= 0.72 + r() * 0.12; } if (d < 2) M.tubo([V3(0, y, 0), V3(0, y + h * 0.10, 0), V3(0, y + h * 0.2, 0)], (t) => w * 0.03 * (1 - t * 0.85), 5, c(0.7)); M.bulto(0, y + h * 0.2, 0, w * 0.03, w * 0.03, w * 0.03, 1, C.luz2, { em: 2.4 }); }
  else if (tipo === 'cilindro') { const lad = d === 0 ? 28 : d === 1 ? 16 : 8, R = w * 0.5, per = [[R, -14], [R, h * 0.86], [R * 1.12, h * 0.87], [R * 1.12, h * 0.92], [R * 0.75, h * 0.93], [R * 0.7, h], [0.1, h * 1.01]]; M.torno(0, 0, 0, per, lad, (t) => c(0.95 - 0.3 * (t > 0.6 ? 1 : 0)), { fa: ven }); for (let k = 0; k < (d === 0 ? 4 : d === 1 ? 2 : 0); k++) { const y = h * (0.2 + 0.18 * k); M.torno(0, y, 0, [[R * 1.0, 0], [R * 1.14, 0.4], [R * 1.14, 1.2], [R, 1.6]], lad, C.luz, { em: 1.3 }); } }
  else if (tipo === 'torsion') { const N = d === 0 ? 22 : d === 1 ? 10 : 4, gir = g.giro; const base = M.nv; for (let k = 0; k <= N; k++) { const t = k / N, y = -14 + (h + 14) * t, s = w * 0.5 * (1 - 0.45 * t * t), a = gir * t; for (let q = 0; q < 4; q++) for (const e of [0, 1]) { const an = a + (q + e) * Math.PI / 2 + Math.PI / 4; M.v(Math.cos(an) * s * 1.414, y, Math.sin(an) * s * 1.414, c(0.8 + 0.25 * t), 0, 0, 0, ven); } } for (let k = 0; k < N; k++) for (let q = 0; q < 4; q++) { const a = base + k * 8 + q * 2, b = a + 1, e = a + 8, f = b + 8; M.q(a, e, f, b); } const s2 = w * 0.55 * 0.5; M.caja(0, h + 0.4, 0, s2 * 1.6, 1, s2 * 1.6, C.luz, { em: 1.2, ry: -gir }); }
  else if (tipo === 'gemelas') { for (const s of [-1, 1]) { cuerpo(s * w * 0.36, 0, w * 0.42, h * (s > 0 ? 1 : 0.84) + 14, w * 0.6 * g.prop, -14, 0, 0.8); if (d < 2) M.caja(s * w * 0.36, h * (s > 0 ? 1 : 0.84) + 0.4, 0, w * 0.2, 0.8, w * 0.3, C.luz2, { em: 1.6 }); } for (let k = 0; k < (d === 2 ? 1 : 3); k++) M.caja(0, h * (0.3 + k * 0.2), 0, w * 0.55, w * 0.07, w * 0.16, k === 1 ? C.luz : c(0.7), { em: k === 1 ? 1.2 : 0, fa: 0 }); }
  else if (tipo === 'aguja') { const N = d === 0 ? 14 : d === 1 ? 8 : 5, lad = d === 0 ? 16 : 8, per = []; for (let k = 0; k <= N; k++) { const t = k / N; per.push([Math.max(0.05, w * 0.5 * (Math.pow(1 - t, 1.6) + 0.045) * (1 + 0.5 * Math.exp(-Math.pow((t - 0.62) / 0.05, 2)))), -14 + (h * 1.25 + 14) * t]); } M.torno(0, 0, 0, per, lad, (t) => c(0.75 + 0.4 * t), { fa: ven }); M.bulto(0, h * 0.68, 0, w * 0.24, w * 0.07, w * 0.24, d === 0 ? 2 : 1, C.luz, { em: 1.2 }); }
  else { // bloque con módulos salientes
    cuerpo(0, 0, w, h + 14, w * g.prop, -14); const n = d === 0 ? 9 : d === 1 ? 5 : 0; for (let k = 0; k < n; k++) { const f = r() * 4 | 0, y = h * (0.1 + r() * 0.8), hh = h * (0.05 + r() * 0.12), a = f * Math.PI / 2, s = f % 2 ? w * 0.5 : w * g.prop * 0.5; M.caja(Math.sin(a) * (f % 2 ? w * 0.5 : 0) + (f % 2 ? 0 : (r() - 0.5) * w * 0.5), y, Math.cos(a) * (f % 2 ? 0 : w * g.prop * 0.5) + (f % 2 ? (r() - 0.5) * w * 0.5 : 0), w * 0.3, hh, w * 0.3, (t, nx, ny) => c(ny > 0 ? 0.6 : 1.05), { fa: ven }); } if (d < 2) { M.caja(0, h + 0.7, 0, w * 1.02, 1.4, w * g.prop * 1.02, c(0.55)); M.caja(0, h * 0.72, 0, w * 1.012, 0.9, w * g.prop * 1.012, C.luz, { em: 1.5 }); } }
}
function cupula(M, r, C, d, g) {
  const R = g.R, lad = d === 0 ? 32 : d === 1 ? 18 : 10, per = [], N = d === 0 ? 10 : 5; for (let k = 0; k <= N; k++) { const a = k / N * Math.PI / 2; per.push([Math.max(0.02, Math.cos(a) * R), Math.sin(a) * R * g.alt]); }
  M.torno(0, -3, 0, [[R * 1.08, 0], [R * 1.08, 4.2], [R * 1.0, 4.3]], lad, osc(C.muro, 0.75)); M.torno(0, 1.3, 0, per, lad, (t, u) => mixColor(C.muro, C.luz, (Math.round(u * lad) % 4 === 0) ? 0.5 : 0.12), { fa: 3.6, em: 0.08 }); M.torno(0, 1.15, 0, [[R * 1.10, 0], [R * 1.10, 0.35], [R * 1.0, 0.4]], lad, C.luz, { em: 1.5 });
  if (d < 2) { M.torno(0, 1.2 + R * g.alt, 0, [[R * 0.13, -0.1], [R * 0.10, R * 0.10], [0.02, R * 0.12]], 12, C.luz2, { em: 1.6 }); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; M.caja(Math.cos(a) * R * 1.1, 1.4, Math.sin(a) * R * 1.1, R * 0.28, 2.8, R * 0.28, osc(C.muro, 0.9), { ry: -a }); M.caja(Math.cos(a) * R * 1.245, 1.2, Math.sin(a) * R * 1.245, 0.1, 1.9, R * 0.14, C.luz, { ry: -a, em: 1.2 }); } }
}
function antena(M, r, C, d, g) {
  const h = g.alto, w = h * 0.05, c = osc(C.muro, 1.05), lad = d === 0 ? 5 : 3; const pie = [0, 1, 2].map((k) => V3(Math.cos(k / 3 * TAU) * w * 1.6, -0.5, Math.sin(k / 3 * TAU) * w * 1.6)), top = V3(0, h, 0); for (const p of pie) M.tubo([p, p.clone().lerp(top, 0.5), p.clone().lerp(top, 0.97)], h * 0.006, lad, c);
  const n = d === 0 ? 12 : d === 1 ? 6 : 0; for (let k = 1; k < n; k++) { const t = k / n; for (let q = 0; q < 3; q++) { const a = pie[q].clone().lerp(top, t), b = pie[(q + 1) % 3].clone().lerp(top, t), e = pie[(q + 1) % 3].clone().lerp(top, Math.min(0.97, t + 1 / n)); M.tubo([a, a.clone().lerp(b, 0.5), b], h * 0.0032, 3, c, { tapa: false }); M.tubo([a, a.clone().lerp(e, 0.5), e], h * 0.0026, 3, c, { tapa: false }); } }
  if (d === 2) M.torno(0, 0, 0, [[w * 1.3, 0], [w * 0.1, h]], 4, c); const y = h * (0.55 + r() * 0.3), R = h * 0.12, az = r() * TAU, ej = V3(Math.cos(az) * 0.85, 0.5, Math.sin(az) * 0.85).normalize(), l1 = V3(-ej.z, 0, ej.x).normalize(), l2 = ej.clone().cross(l1), nn = d === 0 ? 20 : 9, b0 = M.nv, cen = ej.clone().multiplyScalar(R * 0.25).add(V3(0, y, 0));
  for (let k = 0; k <= 3; k++) for (let s = 0; s < nn; s++) { const a = s / nn * TAU, q = k / 3 * R, hh = q * q / R * 0.45; M.v(cen.x + l1.x * Math.cos(a) * q + l2.x * Math.sin(a) * q + ej.x * hh, cen.y + l1.y * Math.cos(a) * q + l2.y * Math.sin(a) * q + ej.y * hh, cen.z + l1.z * Math.cos(a) * q + l2.z * Math.sin(a) * q + ej.z * hh, gris(0.95)); } for (let k = 0; k < 3; k++) for (let s = 0; s < nn; s++) { const s1 = (s + 1) % nn; M.q(b0 + k * nn + s, b0 + k * nn + s1, b0 + (k + 1) * nn + s1, b0 + (k + 1) * nn + s); }
  M.bulto(cen.x + ej.x * R * 0.6, cen.y + ej.y * R * 0.6, cen.z + ej.z * R * 0.6, R * 0.07, R * 0.07, R * 0.07, 1, C.luz, { em: 1.6 }); M.bulto(0, h * 1.01, 0, h * 0.014, h * 0.014, h * 0.014, 1, C.luz2, { em: 3, fa: 1.5 });
}
/* --- piezas de los mundos con reglas propias -------------------------- */
function cubos(M, r, C, d, g) { // árbol y rocas de mundo pixelado
  const u = g.u, col = g.col; if (g.que === 'arbol') { const h = 4 + (r() * 3 | 0); for (let k = 0; k < h; k++) M.caja(0, (k + 0.5) * u, 0, u, u, u, osc(C.tronco, 0.8 + 0.3 * (k % 2))); for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) for (let y = 0; y < 4; y++) { const lim = [2, 2, 1, 1][y]; if (Math.abs(x) > lim || Math.abs(z) > lim) continue; if (Math.abs(x) === lim && Math.abs(z) === lim && r() > 0.45) continue; if (d > 0 && Math.abs(x) < lim && Math.abs(z) < lim && y < 3) continue; M.caja(x * u, (h - 1 + y + 0.5) * u, z * u, u, u, u, osc(C.hoja[(x + z + y + 9) % 3], 0.75 + 0.4 * r()), {}); } } else { const n = 2 + (r() * 4 | 0); for (let k = 0; k < n; k++) M.caja(((r() * 3 | 0) - 1) * u, ((k ? r() * 2 | 0 : 0) + 0.5) * u, ((r() * 3 | 0) - 1) * u, u, u, u, gris(0.7 + 0.5 * r())); if (g.brilla) M.caja(0, 1.5 * u, 0, u, u, u, C.luz, { em: 1.2 }); }
}
function papel(M, r, C, d, g) { // grullas y árboles de papel plegado
  const c = [C.hoja[0], C.hoja[1], C.hoja[2]].map((x) => mixColor(x, BLANCO, 0.45)); const tri = (a, b, e, col) => { const k = M.nv; for (const p of [a, b, e]) M.v(p.x, p.y, p.z, col); M.t(k, k + 1, k + 2); };
  if (g.que === 'arbol') { const n = 4, h = g.alto; M.prisma(V3(0, -0.3, 0), ARR, h * 0.4, h * 0.03, 4, mixColor(C.tronco, BLANCO, 0.3), {}); for (let k = 0; k < n; k++) { const y = h * (0.2 + k * 0.2), R = h * 0.26 * (1 - k * 0.2), H = h * 0.34; for (let s = 0; s < 6; s++) { const a0 = s / 6 * TAU + k * 0.5, am = a0 + TAU / 12, a1 = a0 + TAU / 6; const A = V3(Math.cos(a0) * R, y, Math.sin(a0) * R), B = V3(Math.cos(am) * R * 0.72, y + H * 0.10, Math.sin(am) * R * 0.72), D = V3(Math.cos(a1) * R, y, Math.sin(a1) * R), T = V3(0, y + H, 0); tri(A, T, B, osc(c[k % 3], 1.0)); tri(B, T, D, osc(c[k % 3], 0.72)); } } }
  else { const s = g.alto; const cu = V3(0, s * 0.5, 0), P1 = V3(s * 0.55, s * 0.95, 0), P2 = V3(-s * 0.6, s * 0.85, 0), B1 = V3(0.12 * s, 0, 0), B2 = V3(-0.12 * s, 0, 0), W1 = V3(0, s * 0.75, s * 0.85), W2 = V3(0, s * 0.75, -s * 0.85), cc = c[r() * 3 | 0]; for (const W of [W1, W2]) { tri(B1, W, cu, cc); tri(cu, W, B2, osc(cc, 0.75)); } tri(B1, cu, P1, osc(cc, 0.9)); tri(P1, V3(s * 0.75, s * 0.8, 0), V3(s * 0.5, s * 0.82, 0.02), osc(cc, 0.6)); tri(B2, P2, cu, osc(cc, 0.85)); tri(B1, B2, V3(0, 0.3 * s, 0.12 * s), osc(cc, 0.7)); tri(B2, B1, V3(0, 0.3 * s, -0.12 * s), osc(cc, 0.7)); }
}
function engranaje(M, r, C, d, g) {
  const R = g.R, n = g.dientes, gr = R * 0.16, y0 = R * g.asoma, t = r() * TAU, inc = g.incl; const c = C.muro, lad = n * 4; const e1 = V3(Math.cos(t), 0, Math.sin(t)), e2 = V3(-Math.sin(t) * Math.sin(inc), Math.cos(inc), Math.cos(t) * Math.sin(inc)), ej = e1.clone().cross(e2); const pt = (a, q, h) => V3(e1.x * Math.cos(a) * q + e2.x * Math.sin(a) * q + ej.x * h, y0 + e1.y * Math.cos(a) * q + e2.y * Math.sin(a) * q + ej.y * h, e1.z * Math.cos(a) * q + e2.z * Math.sin(a) * q + ej.z * h); const rad = (k) => ((k % 4) < 2 ? R : R * 0.86); const paso = d === 0 ? 1 : 2;
  for (let k = 0; k < lad; k += paso) { const a0 = k / lad * TAU, a1 = (k + paso) / lad * TAU, r0 = rad(k), r1 = rad(k + (paso === 1 ? 1 : 2)), ri = R * 0.55; for (const h of [gr, -gr]) { const f = M.nv; const k1 = osc(c, 1.0); for (const p of [pt(a0, ri, h), pt(a1, ri, h), pt(a1, r1, h), pt(a0, r0, h)]) M.v(p.x, p.y, p.z, k1); if (h > 0) M.q(f, f + 3, f + 2, f + 1); else M.q(f, f + 1, f + 2, f + 3); } let f = M.nv; for (const p of [pt(a0, r0, -gr), pt(a1, r1, -gr), pt(a1, r1, gr), pt(a0, r0, gr)]) M.v(p.x, p.y, p.z, osc(c, 0.75)); M.q(f, f + 1, f + 2, f + 3); f = M.nv; for (const p of [pt(a0, ri, -gr), pt(a1, ri, -gr), pt(a1, ri, gr), pt(a0, ri, gr)]) M.v(p.x, p.y, p.z, C.luz, 0, 0.9); M.q(f, f + 3, f + 2, f + 1); }
  for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; M.tubo([pt(a, 0, 0), pt(a, R * 0.3, 0), pt(a, R * 0.6, 0)], R * 0.06, 6, osc(c, 0.9)); } M.tubo([pt(0, 0, -gr * 2.2), pt(0, 0, 0), pt(0, 0, gr * 2.2)], R * 0.16, d === 0 ? 14 : 8, osc(c, 0.8));
}

function isla(M, r, C, d, g) { // isla flotante: prado arriba, raíz de roca abajo, árboles y cascada
  const R = g.R, lad = d === 0 ? 26 : d === 1 ? 14 : 8, f1 = r() * 9, H = R * (1.0 + r() * 0.7), N = d === 0 ? 9 : 5, on = (a, k) => 1 + 0.20 * Math.sin(a * 2 + f1) + 0.12 * Math.sin(a * 5 + f1 * 2) + 0.10 * Math.sin(a * 3 + k * 4), base = M.nv;
  const nivel = (k) => k / N; for (let k = 0; k <= N; k++) { const t = nivel(k), q = Math.pow(1 - t, 0.62) * (0.8 + 0.2 * Math.sin(t * 13 + f1)); for (let s = 0; s < lad; s++) { const a = s / lad * TAU, rr = R * q * on(a, t) * (0.93 + 0.14 * r()); M.v(Math.cos(a) * rr, -t * H, Math.sin(a) * rr, mixColor(osc(C.roca, 0.55 + 0.3 * r()), osc(C.roca, 1.15), 0.5 + 0.5 * Math.sin(t * 22))); } }
  for (let k = 0; k < N; k++) for (let s = 0; s < lad; s++) { const s1 = (s + 1) % lad, a = base + k * lad + s, b = base + k * lad + s1; M.q(a, b, b + lad, a + lad); }
  const b2 = M.nv; const top = [1, 0.7, 0.35]; top.forEach((q, k) => { for (let s = 0; s < lad; s++) { const a = s / lad * TAU; M.v(Math.cos(a) * R * q * on(a, 0), k * R * 0.05 + (k ? r() * R * 0.03 : 0), Math.sin(a) * R * q * on(a, 0), osc(C.hierba, 0.8 + 0.4 * r())); } }); const c = M.v(0, R * 0.13, 0, C.hierba);
  for (let k = 0; k < 2; k++) for (let s = 0; s < lad; s++) { const s1 = (s + 1) % lad, a = b2 + k * lad + s, b = b2 + k * lad + s1; M.q(a, a + lad, b + lad, b); } for (let s = 0; s < lad; s++) M.t(b2 + 2 * lad + s, c, b2 + 2 * lad + (s + 1) % lad);
  const na = d === 0 ? 5 : d === 1 ? 4 : 2; for (let k = 0; k < na; k++) { const a = k * 2.4 + f1, q = R * (0.15 + 0.5 * r()), M2 = new Malla(); FORMAS_ARBOL[g.arb](M2, r, C, Math.min(2, d + 1), { ...G_ISLA, alto: R * (0.35 + r() * 0.3) }); const o = M.nv, x = Math.cos(a) * q, z = Math.sin(a) * q; for (let i = 0; i < M2.nv; i++) M.p.push(M2.p[i * 3] + x, M2.p[i * 3 + 1] + R * 0.06, M2.p[i * 3 + 2] + z); M.c.push(...M2.c); M.d.push(...M2.d.map((v, i) => (i % 4 === 0 ? 0 : v))); M.nf.push(...M2.nf); for (const i of M2.i) M.i.push(i + o); }
  if (d < 2 && r() > 0.35) { const a = r() * TAU, rr = R * on(a, 0), w = R * 0.10; const pts = [V3(Math.cos(a) * rr * 0.8, R * 0.03, Math.sin(a) * rr * 0.8), V3(Math.cos(a) * rr * 1.03, -R * 0.02, Math.sin(a) * rr * 1.03), V3(Math.cos(a) * rr * 1.08, -H * 0.5, Math.sin(a) * rr * 1.08), V3(Math.cos(a) * rr * 1.09, -H * 1.3, Math.sin(a) * rr * 1.09), V3(Math.cos(a) * rr * 1.1, -H * 2.2, Math.sin(a) * rr * 1.1)]; M.cinta(pts, (t) => w * (1 + t * 1.6), (t) => mixColor(new THREE.Color(0.55, 0.8, 0.98), new THREE.Color(0.9, 0.97, 1), t), { up: V3(-Math.sin(a), 0, Math.cos(a)), em: (t) => 0.25 * (1 - t), pliegue: 0.1 }); }
}
const G_ISLA = { tronco: 0.42, ramas: 4, abre: 0.8, torsion: 0.4, copa: 0.24, achate: 0.8, hojas: 300, hojaTam: 0.09, hojaAncho: 0.4, brillo: 0.3 };

/* ---------------------------------------------------------------------
   Flora, rocas y construcciones: catálogo de especies del planeta y
   reparto por casillas. Cada casilla se calcula una vez a partir de la
   semilla (siempre igual), y las instancias visibles se vuelcan a unas
   pocas mallas instanciadas con tres niveles de detalle.
   --------------------------------------------------------------------- */
const EPITETOS = { planta: ['luminosa', 'gigantea', 'pendula', 'aurea', 'noctis', 'velutina', 'errans', 'minor', 'spinosa', 'caerulea', 'umbrarum', 'solitaria', 'cantans', 'mirabilis', 'malkeviae', 'tenebrarum', 'fulgens', 'serpentina', 'vagabunda', 'astralis'] };

function coloresEspecies(P, rng) {
  const F = P.florCol, h = colorHSL(F.luz).h, em = P.pal.emisivo;
  const hc = P.arq === 'cristal' || P.estilo === 'diamante' ? colorHSL(P.pal.tierra[2]).h : rng.pick([h, h + 0.1, 0.52, 0.78, 0.9, 0.45]);
  const bl = P.estilo === 'diamante';
  return {
    tronco: F.tronco, hoja: F.hoja, flor: F.flor, luz: F.luz, luz2: F.luz2,
    cristal: bl ? [hsl(0.56, 0.35, 0.62), hsl(0.58, 0.5, 0.95)] : [hsl(hc, 0.75, 0.30), hsl(hc + rng.range(-0.08, 0.08), 0.85, 0.66)],
    coral: [hsl(rng.pick([0.96, 0.03, 0.86, 0.08, 0.5]), 0.75, 0.46), hsl(rng.pick([0.05, 0.12, 0.92, 0.55, 0.78]), 0.85, 0.66)],
    sombrero: [hsl(colorHSL(F.flor[0]).h, 0.72, 0.40), hsl(colorHSL(F.flor[0]).h + rng.range(-0.08, 0.08), 0.78, 0.56)], sombrero2: [hsl(colorHSL(F.luz2).h, 0.62, 0.34), hsl(colorHSL(F.luz2).h + 0.06, 0.7, 0.55)],
    talo: hsl(rng.range(0.06, 0.16), rng.range(0.1, 0.35), rng.range(0.62, 0.82)), lamina: F.luz, mota: hsl(rng(), 0.3, 0.92),
    muro: P.estilo === 'ciudad' ? hsl(rng.pick([0.62, 0.68, 0.58, 0.08, 0.75]), rng.range(0.08, 0.3), rng.range(0.16, 0.42)) : P.estilo === 'maquina' ? mixColor(P.pal.tierra[2], hsl(0.09, 0.5, 0.45), 0.5) : mixColor(P.pal.tierra[2], new THREE.Color(0.55, 0.55, 0.6), 0.55),
    em,
  };
}

const G_COPA = (r) => ({ tronco: r.range(0.34, 0.5), ramas: r.int(3, 5), abre: r.range(0.6, 1.1), torsion: r.range(0.1, 0.9), copa: r.range(0.17, 0.25), achate: r.range(0.55, 1.05), hojas: r.int(420, 620), hojaTam: r.range(0.055, 0.085), hojaAncho: r.range(0.26, 0.5) });
/** Palabra del planeta → fichas de especies. dens = ejemplares por hectárea en su sitio ideal. */
const CATALOGO = {
  arboles(r, C, P) {
    const formas = r.weighted([['a', 1], ['b', 1]]) === 'a' ? ['copa', 'parasol', 'drago', 'lloron', 'burbuja', 'abanico', 'candelabro'] : ['parasol', 'copa', 'lloron', 'abanico', 'drago', 'burbuja'];
    const f1 = P.arq === 'desierto' ? r.pick(['candelabro', 'drago', 'parasol']) : r.weighted(formas.map((f) => [f, { copa: 2.2, parasol: 1.6, drago: 1.1, lloron: 1.4, burbuja: 1.0, abanico: 0.9, candelabro: 0.6 }[f]]));
    let f2 = r.pick(formas); if (f2 === f1) f2 = formas[(formas.indexOf(f1) + 2) % formas.length];
    const mega = /coloso|colosal|gigant|mega/.test(sinNorm((P.biomas || []).join(' ') + P.variante)) || P.tipoCrudo === 'megaflora';
    const base = (f, k) => { const g = { ...G_COPA(r), alto: r.range(7, 12.5) * (f === 'parasol' ? 1.25 : f === 'candelabro' ? 0.7 : f === 'drago' ? 0.85 : 1) / Math.pow(P.gravedad, 0.22), brillo: P.biolum * 0.9 }; return { nombre: 'Árbol ' + { copa: 'de copa', parasol: 'parasol', drago: 'dragón', lloron: 'llorón', burbuja: 'burbuja', abanico: 'abanico', candelabro: 'candelabro' }[f], clase: 'Árbol', hacer: (M, q, d) => FORMAS_ARBOL[f](M, q, C, d, g), var: 3, capa: 'g', dens: k ? 34 : 74, hum: k ? [0.42, 0.62] : [0.46, 0.60], pref: k ? 0.25 : 0.65, pend: 0.62, alt: [1.4, 1e4], esc: [0.65, 1.35], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.04 + 0.1, h: g.alto * 0.7 }], flex: g.alto * 0.075, luz: f === 'lloron' ? 0.7 : f === 'burbuja' ? 0.6 : 0 }; };
    const out = [base(f1, 0), base(f2, 1)];
    if (mega) { const g = { ...G_COPA(r), alto: r.range(95, 150), hojas: 1400, hojaTam: 0.026, copa: 0.2, brillo: P.biolum }; const fm = r.pick(['copa', 'parasol', 'lloron', 'drago']); out.push({ nombre: 'Árbol coloso', clase: 'Árbol', hacer: (M, q, d) => FORMAS_ARBOL[fm](M, q, C, d, g), var: 2, capa: 'x', dens: 0.9, hum: [0.35, 0.5], pend: 0.5, alt: [2, 1e4], esc: [0.7, 1.4], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.045, h: g.alto * 0.6 }], flex: g.alto * 0.012, hundir: 2.5 }); }
    return out;
  },
  bosque(r, C, P) { return CATALOGO.arboles(r, C, P).map((e) => ({ ...e, dens: e.dens * 1.35 })); },
  coniferas(r, C, P) { const mk = (k) => { const g = { alto: r.range(8, 15), capas: r.int(7, 12), copa: r.range(0.17, 0.27), caida: r.range(0.5, 1.6) }; return { nombre: 'Conífera ' + (k ? 'azul' : 'de escarcha'), clase: 'Árbol', hacer: (M, q, d) => conifera(M, q, C, d, g), var: 3, capa: 'g', dens: k ? 45 : 90, hum: [0.38, 0.56], pref: k ? 0.3 : 0.7, pend: 0.7, alt: [1.2, 1e4], esc: [0.5, 1.3], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.03 + 0.1, h: g.alto * 0.8 }], flex: g.alto * 0.05, nieve: 1 }; }; return [mk(0), mk(1)]; },
  palmeras(r, C, P) { const g = { alto: r.range(6, 11), fronda: r.range(0.32, 0.48), brillo: P.biolum }; return [{ nombre: 'Palmera de otro sol', clase: 'Árbol', hacer: (M, q, d) => palmera(M, q, C, d, g), var: 4, capa: 'g', dens: 46, hum: [0.2, 0.45], pend: 0.45, alt: [0.7, 16], esc: [0.6, 1.25], talla: g.alto, col: [{ t: 'cil', r: 0.28, h: g.alto * 0.5 }], flex: g.alto * 0.07 }]; },
  manglar(r, C, P) { const g = { ...G_COPA(r), alto: r.range(7, 12), brillo: Math.max(0.5, P.biolum) }; return [{ nombre: 'Manglar zancudo', clase: 'Árbol', hacer: (M, q, d) => manglar(M, q, C, d, g), var: 3, capa: 'g', dens: 62, hum: [0.2, 0.48], pend: 0.6, alt: [-1.1, 5], esc: [0.7, 1.35], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.16, h: g.alto * 0.4 }], flex: g.alto * 0.05, luz: 0.5 }]; },
  setas(r, C, P) {
    const f = ['cupula', 'plano', 'campana', 'copa', 'pico'], F1 = r.pick(f), F2 = r.pick(f.filter((x) => x !== F1)), gig = P.arq === 'hongos' || /gigant|torre|bosque/.test(sinNorm((P.biomas || []).join(' ')));
    const mk = (fo, alto, C2, capa, dens, var_, n) => { const g = { alto, R: alto * r.range(0.32, 0.6) * (fo === 'plano' ? 1.25 : 1), talloR: r.range(0.13, 0.22), forma: fo, altoS: r.range(0.7, 1.15), motas: r.chance(0.6), onda: r.chance(0.35) ? 0.07 : 0.02, brillo: 0.35 + P.biolum }; return { nombre: n, clase: 'Hongo', hacer: (M, q, d) => { seta(M, q, C2, d, g); if (capa !== 'x' && d < 2) for (let k = 0; k < 2; k++) { const a = q() * TAU; seta(M, q, C2, Math.min(2, d + 1), g, Math.cos(a) * g.R * 1.5, Math.sin(a) * g.R * 1.5, 0.35 + q() * 0.25); } }, var: var_, capa, dens, hum: [0.40, 0.56], pref: r(), pend: 0.6, alt: [0.6, 1e4], esc: [0.55, 1.4], talla: alto, col: alto > 1.5 ? [{ t: 'cil', r: g.R * g.talloR * 1.1, h: alto }, { t: 'disco', r: g.R * 0.92, y: alto + g.R * g.altoS * 0.42 * (fo === 'plano' ? 0.55 : 1), h: 0.5 }] : null, flex: alto * 0.03, luz: alto > 2 ? 0.8 : 0.25 }; };
    const C2 = { ...C, sombrero: C.sombrero2, lamina: C.luz2 };
    const out = [mk(F1, r.range(0.22, 0.4), C, 'c', 420, 3, 'Seta ' + F1)];
    if (gig) { out.push(mk(F1, r.range(6, 11), C, 'g', 44, 3, 'Seta gigante'), mk(F2, r.range(2.2, 4), C2, 'm', 90, 3, 'Seta de ' + F2), mk(F2, r.range(38, 60), C2, 'x', 1.4, 2, 'Seta coloso')); } else out.push(mk(F2, r.range(0.9, 1.7), C2, 'm', 60, 3, 'Seta de ' + F2));
    return out;
  },
  hongos(r, C, P) { return [{ ...CATALOGO.setas(makeRng(P.seed, 'hongos2'), { ...C, sombrero: C.sombrero2, lamina: C.luz2 }, P)[1], nombre: 'Hongo farol', dens: 34 }]; },
  cristales(r, C, P) { const mk = (alto, capa, dens, n) => { const g = { alto, n: r.int(6, 10), grosor: r.range(0.07, 0.12), lados: r.pick([4, 5, 6]), brillo: 0.35 + 0.5 * P.biolum }; return { nombre: n, clase: 'Mineral vivo', mat: 'cristal', hacer: (M, q, d) => cristalesPlanta(M, q, C, d, g), var: 3, capa, dens, hum: [0.25, 0.5], pref: 0.7, pend: 0.8, alt: [0.2, 1e4], esc: [0.5, 1.5], talla: alto, alinea: 0.6, col: alto > 1.2 ? [{ t: 'cil', r: alto * 0.2, h: alto * 0.7 }] : null, luz: 0.7 }; }; return [mk(r.range(0.5, 0.9), 'c', 150, 'Brote de cristal'), mk(r.range(1.8, 3.4), 'm', 46, 'Mata de cristal')]; },
  hierba(r, C, P) { const g = { alto: r.range(0.8, 1.4), n: 16 }; return [{ nombre: 'Penacho', clase: 'Planta', hacer: (M, q, d) => junco(M, q, { ...C, tronco: C.flor[2] }, d, { ...g, brillo: P.biolum * 0.6 }), var: 3, capa: 'c', dens: 160, hum: [0.38, 0.55], pref: 0.8, pend: 0.6, alt: [0.6, 1e4], esc: [0.6, 1.3], talla: g.alto, flex: g.alto * 0.2 }]; },
  pradera(r, C, P) { return [...CATALOGO.hierba(r, C, P), ...CATALOGO.flores(r, C, P)]; },
  cactus(r, C, P) { const g = { alto: r.range(2.4, 5), grosor: r.range(0.075, 0.12), brillo: P.biolum }; return [{ nombre: 'Cactus columnar', clase: 'Suculenta', hacer: (M, q, d) => cactus(M, q, C, d, g), var: 4, capa: 'g', dens: 24, hum: [0.0, 0.2], pend: 0.45, alt: [1, 1e4], esc: [0.55, 1.35], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.12, h: g.alto }], flex: 0.02 }]; },
  coral(r, C, P) { const g = { alto: r.range(1.1, 2.6), abre: r.range(0.5, 1.0), brillo: P.biolum }; return [{ nombre: 'Coral aéreo', clase: 'Colonia', hacer: (M, q, d) => coral(M, q, C, d, g), var: 4, capa: 'm', dens: 78, hum: [0.1, 0.4], pend: 0.7, alt: [-3.5, 9], esc: [0.5, 1.7], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.25, h: g.alto * 0.6 }], flex: 0.03 }]; },
  helechos(r, C, P) { const g = { alto: r.range(0.7, 1.6), n: r.int(8, 13), ancho: r.range(0.10, 0.18), brillo: P.biolum }; return [{ nombre: 'Helecho rizado', clase: 'Planta', hacer: (M, q, d) => helecho(M, q, C, d, g), var: 3, capa: g.alto > 1.1 ? 'm' : 'c', dens: 190, hum: [0.46, 0.60], pref: 0.35, pend: 0.7, alt: [0.7, 1e4], esc: [0.5, 1.35], talla: g.alto, flex: g.alto * 0.10 }]; },
  juncos(r, C, P) { const g = { alto: r.range(1.3, 2.4), n: 18, brillo: P.biolum }; return [{ nombre: 'Junco farolillo', clase: 'Planta', hacer: (M, q, d) => junco(M, q, C, d, g), var: 3, capa: 'm', dens: 210, hum: [0.15, 0.4], pend: 0.4, alt: [-0.5, 2.6], esc: [0.6, 1.3], talla: g.alto, flex: g.alto * 0.16 }]; },
  tubos(r, C, P) { const g = { alto: r.range(1.4, 3.2), n: r.int(5, 9), grosor: r.range(0.05, 0.085), brillo: 0.4 + P.biolum }; return [{ nombre: 'Órgano de tubos', clase: 'Colonia', hacer: (M, q, d) => tubos(M, q, C, d, g), var: 3, capa: 'm', dens: 52, hum: [0.3, 0.5], pref: 0.5, pend: 0.6, alt: [0, 1e4], esc: [0.6, 1.5], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.2, h: g.alto }], flex: 0.05, luz: 0.5 }]; },
  globos(r, C, P) { const g = { alto: r.range(1.6, 3.6), R: r.range(0.32, 0.6), brillo: 0.5 + P.biolum }; return [{ nombre: 'Planta globo', clase: 'Planta', hacer: (M, q, d) => globo(M, q, C, d, g), var: 3, capa: 'm', dens: 48, hum: [0.2, 0.42], pref: 0.2, pend: 0.5, alt: [0.4, 1e4], esc: [0.6, 1.4], talla: g.alto, flex: g.alto * 0.12, luz: 0.5 }]; },
  bulbos(r, C, P) { const g = { R: r.range(0.35, 0.8), brillo: 0.4 + P.biolum }; return [{ nombre: 'Bulbo latente', clase: 'Suculenta', hacer: (M, q, d) => bulbo(M, q, C, d, g), var: 3, capa: 'm', dens: 72, hum: [0.25, 0.48], pref: 0.6, pend: 0.6, alt: [0.4, 1e4], esc: [0.5, 1.8], talla: g.R * 2.5, col: [{ t: 'cil', r: g.R * 0.9, h: g.R * 1.7 }], flex: 0.05, luz: 0.4 }]; },
  arbustos(r, C, P) { const g = { alto: r.range(0.8, 1.7), hojas: 260, hojaTam: r.range(0.12, 0.2), hojaAncho: r.range(0.26, 0.5) }; return [{ nombre: 'Arbusto florido', clase: 'Planta', hacer: (M, q, d) => arbusto(M, q, C, d, g), var: 4, capa: 'm', dens: P.arq === 'desierto' ? 26 : 74, hum: P.arq === 'desierto' ? [0.1, 0.35] : [0.4, 0.55], pref: 0.45, pend: 0.65, alt: [0.7, 1e4], esc: [0.5, 1.5], talla: g.alto, flex: g.alto * 0.08 }]; },
  flores(r, C, P) { const mk = (k) => { const g = { alto: r.range(0.28, 0.75), n: r.int(4, 8), petalos: r.int(4, 8), petalo: r.range(0.16, 0.34), petAncho: r.range(0.16, 0.4), abierta: r.range(-0.1, 0.9), cae: r.range(-1.2, 0.2), brillo: P.biolum }; return { nombre: k ? 'Flor del alba' : 'Flor de luz', clase: 'Flor', hacer: (M, q, d) => flor(M, q, k ? { ...C, flor: [C.flor[2], C.flor[1], C.flor[0]] } : C, d, g), var: 3, capa: 'c', dens: 520, hum: [0.36, 0.5], pref: k ? 0.2 : 0.85, pend: 0.55, alt: [0.8, 1e4], esc: [0.6, 1.4], talla: g.alto, flex: g.alto * 0.12, luz: 0.15 }; }; return [mk(0), mk(1)]; },
  liquenes(r, C, P) { const g = { alto: r.range(0.18, 0.4), brillo: 0.3 + P.biolum }; return [{ nombre: 'Liquen', clase: 'Liquen', hacer: (M, q, d) => liquen(M, q, C, d, g), var: 3, capa: 'c', dens: 240, hum: [0.1, 0.5], pend: 1.1, alt: [0.3, 1e4], esc: [0.6, 2.2], talla: g.alto, alinea: 1, flex: 0 }]; },
  zarcillos(r, C, P) { const g = { alto: r.range(1.6, 4), n: r.int(4, 7), vueltas: r.range(1, 2.2), brillo: 0.5 + P.biolum }; return [{ nombre: 'Zarcillo curioso', clase: 'Planta', hacer: (M, q, d) => zarcillo(M, q, C, d, g), var: 3, capa: 'm', dens: 44, hum: [0.25, 0.5], pref: 0.5, pend: 0.6, alt: [0.3, 1e4], esc: [0.6, 1.5], talla: g.alto, flex: g.alto * 0.09, luz: 0.4 }]; },
  /* --- rocas --- */
  rocas(r, C, P) { const g1 = { R: r.range(1.1, 2.2), piezas: 3, planos: r.int(7, 14), corte: r.range(0.55, 0.78), ach: r.range(0.55, 0.95), rugo: r.range(0.02, 0.07) }, g2 = { ...g1, R: r.range(0.45, 0.8), piezas: 4 }, g3 = { ...g1, R: r.range(4.5, 8), piezas: 4 }; const mk = (g, capa, dens) => ({ nombre: 'Roca', clase: 'Roca', mat: 'roca', hacer: (M, q, d) => rocaSuelta(M, q, C, d, g), var: 4, capa, dens, pend: 0.95, alt: [-6, 1e4], esc: [0.5, 1.6], talla: g.R * 1.6, alinea: 0.7, col: [{ t: 'domo', r: g.R * 0.98, h: g.R * g.ach * 1.35 }], girar: true }); return [mk(g1, 'g', 13), mk(g2, 'm', 70), mk(g3, 'g', 1.6)]; },
  cantos(r, C, P) { const g = { n: 7, R: 0.8, tam: r.range(0.10, 0.2) }; return [{ nombre: 'Cantos', clase: 'Roca', mat: 'roca', hacer: (M, q, d) => cantosRodados(M, q, C, d, g), var: 4, capa: 'c', dens: 300, pend: 0.8, alt: [-3, 1e4], esc: [0.6, 1.7], talla: 0.4, alinea: 1 }]; },
  bloques(r, C, P) { const g = { R: r.range(1.4, 3.2), piezas: 3, planos: 6, corte: 0.5, ach: 0.9, rugo: 0.01 }; return [{ nombre: 'Bloque', clase: 'Roca', mat: 'roca', hacer: (M, q, d) => rocaSuelta(M, q, C, d, g), var: 4, capa: 'g', dens: 14, pend: 0.8, alt: [-4, 1e4], esc: [0.45, 1.8], talla: g.R * 1.6, alinea: 0.5, col: [{ t: 'domo', r: g.R, h: g.R * 1.3 }] }]; },
  monolitos(r, C, P) { const g = { alto: r.range(7, 15), ancho: r.range(0.12, 0.2), grupo: true }; return [{ nombre: 'Monolito', clase: 'Formación', mat: 'roca', hacer: (M, q, d) => monolito(M, q, C, d, g), var: 3, capa: 'x', dens: 0.9, pend: 0.5, alt: [0, 1e4], esc: [0.6, 1.8], talla: g.alto, col: [{ t: 'cil', r: g.alto * g.ancho * 0.8, h: g.alto * 0.95 }], hundir: 0.8 }]; },
  agujas(r, C, P) { const g = { alto: r.range(9, 24), ancho: r.range(0.08, 0.16), punta: r.range(0.7, 1.4), estratos: r.chance(0.4), grupo: 4 }; return [{ nombre: 'Aguja de roca', clase: 'Formación', mat: 'roca', hacer: (M, q, d) => aguja(M, q, C, d, g), var: 4, capa: 'x', dens: 1.5, pend: 0.8, alt: [-4, 1e4], esc: [0.4, 2.2], talla: g.alto, col: [{ t: 'cil', r: g.alto * g.ancho * 0.7, h: g.alto * 0.7 }], hundir: 1, grumo: true }]; },
  pinaculos(r, C, P) { const g = { alto: r.range(8, 20) }; return [{ nombre: 'Chimenea de hadas', clase: 'Formación', mat: 'roca', hacer: (M, q, d) => pinaculo(M, q, C, d, g), var: 4, capa: 'x', dens: 1.6, pend: 0.6, alt: [0, 1e4], esc: [0.5, 1.8], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.13, h: g.alto * 0.9 }], hundir: 0.8, grumo: true }]; },
  cristalesroca(r, C, P) { const mk = (alto, capa, dens, n, var_) => { const g = { alto, n: r.int(8, 14), grosor: r.range(0.07, 0.13), lados: r.pick([4, 5, 6, 6]), abre: r.range(0.7, 1.2), brillo: 0.22 + 0.4 * P.biolum }; return { nombre: n, clase: 'Mineral', mat: 'cristal', hacer: (M, q, d) => cristalRoca(M, q, C, d, g), var: var_, capa, dens, pend: 0.9, alt: [-3, 1e4], esc: [0.5, 1.8], talla: alto, alinea: 0.35, col: [{ t: 'cil', r: alto * 0.17, h: alto * 0.8 }], luz: 0.8, hundir: alto * 0.04, grumo: capa === 'x' }; }; return [mk(r.range(3, 6), 'g', 12, 'Drusa', 4), mk(r.range(18, 42), 'x', 1.0, 'Catedral de cristal', 3)]; },
  columnas(r, C, P) { const g = { alto: r.range(5, 13), a: r.range(0.45, 0.9), n: 4 }; return [{ nombre: 'Columnas de basalto', clase: 'Formación', mat: 'roca', hacer: (M, q, d) => columnas(M, q, C, d, g), var: 3, capa: 'g', dens: 3.4, pend: 0.6, alt: [-3, 1e4], esc: [0.6, 1.8], talla: g.alto, col: [{ t: 'cil', r: g.a * 5, h: g.alto * 0.45 }], hundir: 0.4, grumo: true }]; },
  arcos(r, C, P) { const g = { luz: r.range(9, 20), alto: r.range(9, 20), grosor: r.range(0.10, 0.17) }; return [{ nombre: 'Arco natural', clase: 'Formación', mat: 'roca', hacer: (M, q, d) => arco(M, q, C, d, g), var: 3, capa: 'x', dens: 0.5, pend: 0.42, alt: [-2, 1e4], esc: [0.6, 2.4], talla: g.alto, col: [-1, 1].map((k) => ({ t: 'cil', x: k * g.luz, y: -g.luz * 0.5, z: 0, r: g.alto * g.grosor * 1.6, h: g.alto * 0.6 + g.luz * 0.5 })), hundir: 1.2 }]; },
  ruinas(r, C, P) { const g = { alto: r.range(5, 9), R: r.range(7, 12), cols: r.int(7, 12) }; return [{ nombre: 'Templo en ruinas', clase: 'Ruina', mat: 'roca', hacer: (M, q, d) => ruina(M, q, C, d, g), var: 3, capa: 'x', dens: 0.28, pend: 0.24, alt: [0.6, 1e4], esc: [0.8, 1.5], talla: g.alto * 1.4, col: [{ t: 'disco', r: g.R * 1.28, y: 0.4, h: 2 }, ...Array.from({ length: g.cols }, (_, k) => ({ t: 'cil', x: Math.cos(k / g.cols * TAU) * g.R, z: Math.sin(k / g.cols * TAU) * g.R, r: g.alto * 0.09, h: g.alto * 0.6 })), { t: 'cil', r: g.R * 0.3, h: g.alto * 0.25 }], hundir: 0.3, luz: 0.9, hito: true }]; },
  obeliscos(r, C, P) { const g = { alto: r.range(10, 26) }; return [{ nombre: 'Obelisco', clase: 'Ruina', mat: 'roca', hacer: (M, q, d) => obelisco(M, q, C, d, g), var: 3, capa: 'x', dens: 0.35, pend: 0.35, alt: [0.6, 1e4], esc: [0.7, 1.5], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.11, h: g.alto }], hundir: 0.6, luz: 0.7, hito: true }]; },
  estatuas(r, C, P) { if (P.estilo === 'tablero') return ['peon', 'torre', 'alfil', 'reina', 'rey'].flatMap((pz, k) => [0, 1].map((neg) => { const alto = { peon: 13, torre: 16, alfil: 19, reina: 24, rey: 26 }[pz]; return { nombre: { peon: 'Peón', torre: 'Torre', alfil: 'Alfil', reina: 'Reina', rey: 'Rey' }[pz] + (neg ? ' negro' : ' blanco'), clase: 'Pieza', mat: 'marmol', tinte: neg ? new THREE.Color(0.05, 0.05, 0.07) : new THREE.Color(0.92, 0.89, 0.82), hacer: (M, q, d) => estatua(M, q, C, d, { alto, pose: 'ajedrez', pieza: pz }), var: 1, capa: 'x', dens: pz === 'peon' ? 1.4 : 0.42, pend: 2, alt: [-50, 1e4], esc: [1, 1], talla: alto, rejilla: 24, col: [{ t: 'cil', r: alto * 0.2, h: alto * 0.8 }], hito: pz === 'rey' }; })); const pose = r.pick(['ofrenda', 'cabeza', 'alzada']), g = { alto: r.range(9, 22), pose }; return [{ nombre: pose === 'cabeza' ? 'Cabeza vigilante' : 'Coloso con esfera', clase: 'Ruina', mat: 'roca', hacer: (M, q, d) => estatua(M, q, C, d, g), var: 2, capa: 'x', dens: 0.24, pend: 0.3, alt: [0.6, 1e4], esc: [0.7, 1.6], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.24, h: g.alto * 0.8 }], hundir: 0.5, luz: 0.8, hito: true }]; },
  fosiles(r, C, P) { const g = { largo: r.range(16, 34), cuernos: r.chance(0.6) }; return [{ nombre: 'Esqueleto de leviatán', clase: 'Fósil', mat: 'hueso', hacer: (M, q, d) => fosil(M, q, C, d, g), var: 2, capa: 'x', dens: 0.32, pend: 0.35, alt: [-1, 1e4], esc: [0.6, 1.8], talla: g.largo * 0.5, hundir: 0.6, alinea: 0.6, hito: true, col: [{ t: 'cil', x: -g.largo * 0.55, z: 0, r: g.largo * 0.07, h: g.largo * 0.2 }] }]; },
  islas(r, C, P) { const g = { R: r.range(12, 26), arb: r.pick(['copa', 'parasol', 'lloron', 'burbuja']) }, ro = mixColor(P.pal.tierra[2], P.pal.tierra[3], 0.4); return [{ nombre: 'Isla flotante', clase: 'Formación', mat: 'plano', hacer: (M, q, d) => isla(M, q, { ...C, roca: ro, hierba: P.pal.tierra[1] }, d, g), var: 4, capa: 'x', dens: 0.55, pend: 9, alt: [-1e4, 1e4], esc: [0.5, 2.6], talla: g.R * 2, vuelo: [45, 210] }]; },
  /* --- construcciones --- */
  torres(r, C, P) {
    const formas = ['escalonada', 'cilindro', 'torsion', 'gemelas', 'aguja', 'bloque'], ciudad = P.estilo === 'ciudad';
    if (!ciudad) { const g = { alto: r.range(26, 60), ancho: r.range(9, 15), forma: r.pick(formas), prop: r.range(0.7, 1), ventanas: 0.35, giro: r.range(0.8, 2.4) }; return [{ nombre: 'Torre', clase: 'Construcción', mat: 'obra', hacer: (M, q, d) => torre(M, q, C, d, g), var: 3, capa: 'x', dens: P.estilo === 'maquina' ? 0.9 : 0.35, pend: 0.35, alt: [0.5, 1e4], esc: [0.6, 1.6], talla: g.alto, col: [{ t: 'cil', r: g.ancho * 0.55, h: g.alto }], luz: 0.8, hito: true }]; }
    return formas.map((f, k) => { const g = { alto: r.range(46, 105) * (f === 'aguja' ? 1.5 : 1), ancho: r.range(26, 36), forma: f, prop: r.range(0.75, 1), ventanas: r.range(0.3, 0.7), giro: r.range(0.9, 2.6) }, C2 = { ...C, muro: shiftColor(C.muro, r.range(-0.06, 0.06), r.range(-0.1, 0.1), r.range(-0.08, 0.14)), luz: k % 2 ? C.luz2 : C.luz }; return { nombre: 'Rascacielos', clase: 'Construcción', mat: 'obra', hacer: (M, q, d) => torre(M, q, C2, d, g), var: 2, capa: 'x', dens: 1.05, pend: 9, alt: [-1e4, 1e4], esc: [0.55, 1.9], escY: true, talla: g.alto, rejilla: 64, col: [{ t: 'caja', hx: g.ancho * 0.5, hz: g.ancho * 0.5 * (f === 'cilindro' || f === 'torsion' || f === 'aguja' ? 1 : g.prop), h: g.alto }] }; });
  },
  cupulas(r, C, P) { const g = { R: r.range(6, 14), alt: r.range(0.7, 1.1) }; return [{ nombre: 'Cúpula', clase: 'Construcción', mat: 'obra', hacer: (M, q, d) => cupula(M, q, C, d, g), var: 2, capa: 'x', dens: P.estilo === 'ciudad' ? 0.35 : 0.45, pend: 0.35, alt: [0.5, 1e4], esc: [0.6, 1.5], talla: g.R * 2, rejilla: P.estilo === 'ciudad' ? 64 : 0, col: [{ t: 'domo', r: g.R * 1.08, h: g.R * g.alt + 1.2 }], luz: 0.9, hito: true }]; },
  antenas(r, C, P) { const g = { alto: r.range(18, 38) }; return [{ nombre: 'Antena', clase: 'Construcción', mat: 'obra', hacer: (M, q, d) => antena(M, q, C, d, g), var: 2, capa: 'x', dens: 0.5, pend: 0.5, alt: [0.5, 1e4], esc: [0.7, 1.5], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.07, h: g.alto }], hito: true }]; },
  engranajes(r, C, P) { return [0, 1].map((k) => { const g = { R: k ? r.range(3, 6) : r.range(12, 24), dientes: r.int(10, 18), asoma: r.range(0.1, 0.5), incl: r.range(0.0, 0.9) }; return { nombre: 'Engranaje', clase: 'Maquinaria', mat: 'metal', hacer: (M, q, d) => engranaje(M, q, C, d, g), var: 3, capa: k ? 'g' : 'x', dens: k ? 5 : 1.1, pend: 0.7, alt: [-10, 1e4], esc: [0.6, 1.7], talla: g.R * 1.5, col: [{ t: 'cil', r: g.R * 0.5, h: g.R * 0.7 }], luz: 0.5 }; }); },
  pixelarboles(r, C, P) { return [0, 1].map((k) => ({ nombre: 'Árbol de bloques', clase: 'Árbol', mat: 'plano', hacer: (M, q, d) => cubos(M, q, k ? { ...C, hoja: [C.flor[0], C.flor[1], C.hoja[2]] } : C, d, { que: 'arbol', u: 1 }), var: 3, capa: 'g', dens: k ? 20 : 60, hum: [0.4, 0.58], pend: 9, alt: [0.6, 1e4], esc: [1, 1], escalon: true, talla: 7, col: [{ t: 'cil', r: 0.7, h: 5 }] })); },
  pixelrocas(r, C, P) { return [0, 1].map((k) => ({ nombre: k ? 'Bloque de mineral' : 'Bloques', clase: 'Bloque', mat: 'plano', hacer: (M, q, d) => cubos(M, q, C, d, { que: 'roca', u: 1, brilla: k }), var: 4, capa: 'g', dens: k ? 9 : 16, pend: 9, alt: [-3, 1e4], esc: [1, 1], escalon: true, talla: 3, col: [{ t: 'cil', r: 1.3, h: 1 }], luz: k * 0.8 })); },
  papelarboles(r, C, P) { return [0, 1].map((k) => { const g = { que: 'arbol', alto: k ? r.range(3, 5) : r.range(8, 13) }; return { nombre: 'Abeto plegado', clase: 'Árbol', mat: 'plano', hacer: (M, q, d) => papel(M, q, C, d, g), var: 3, capa: 'g', dens: k ? 50 : 44, hum: [0.3, 0.5], pend: 0.7, alt: [0.6, 1e4], esc: [0.6, 1.5], talla: g.alto, col: [{ t: 'cil', r: g.alto * 0.05, h: g.alto * 0.6 }] }; }); },
  papelgrullas(r, C, P) { const g = { que: 'grulla', alto: r.range(1.2, 2.6) }; return [{ nombre: 'Grulla posada', clase: 'Figura', mat: 'plano', hacer: (M, q, d) => papel(M, q, C, d, g), var: 4, capa: 'm', dens: 26, pend: 0.5, alt: [0.3, 1e4], esc: [0.5, 2.6], talla: g.alto }]; },
};

function crearEspecies(P, rng) {
  const C = coloresEspecies(P, rng), out = [], usados = new Set();
  const meter = (palabra, k = 1) => {
    if (!palabra || usados.has(palabra) || !CATALOGO[palabra]) return; usados.add(palabra);
    for (const e of CATALOGO[palabra](makeRng(P.seed, 'esp-' + palabra), C, P)) {
      if (P.estilo === 'metal' && e.mat === 'roca') { e.mat = 'metal'; e.tinte = P.metal ? P.metal.clone() : mixColor(P.pal.tierra[2], new THREE.Color(0.7, 0.72, 0.78), 0.4); } else if (P.estilo === 'diamante' && e.mat === 'roca') e.mat = 'cristal', e.tinte = new THREE.Color(0.6, 0.78, 0.95); const r = makeRng(P.seed, 'nom-' + palabra + out.length); out.push({ ...e, palabra, dens: e.dens * k, rng: r, latin: ['Árbol', 'Planta', 'Flor', 'Hongo', 'Suculenta', 'Colonia', 'Liquen', 'Mineral vivo'].includes(e.clase) ? makeWord(r, 2, 3) + ' ' + r.pick(EPITETOS.planta) : e.nombre }); }
  };
  const fd = clamp(P.flora.densidad, 0, 1.25), rd = clamp(P.rocas.densidad, 0, 1.3), E = P.estilo;
  for (const t of P.flora.tipos) meter(E === 'pixel' && /arbol|bosque|conif|palm|setas|hongos/.test(t) ? 'pixelarboles' : E === 'papel' && /arbol|bosque|conif|palm/.test(t) ? 'papelarboles' : t, fd);
  for (const t of P.rocas.tipos) meter(E === 'pixel' && /roc|bloq|canto|agu|mono/.test(t) ? 'pixelrocas' : t === 'cristales' ? 'cristalesroca' : t, /torres|cupulas|antenas|ruinas|estatuas|obeliscos|fosiles|engranajes/.test(t) ? 1 : rd);
  if (E === 'papel') { meter('papelarboles', Math.max(0.6, fd)); meter('papelgrullas', 1); }
  if (E === 'pixel') { meter('pixelarboles', Math.max(0.5, fd)); meter('pixelrocas', 1); }
  // un toque de historia: alguna reliquia rara en mundos con pasado
  if (/ruina/i.test(P.civilizacion?.nombre || '') || (P.civilizacion && P.civilizacion.nivel === 1)) { meter('ruinas', 1.3); meter('obeliscos', 1); }
  else if (!E && !P.esLuna && P.arq !== 'nubes') { const r = makeRng(P.seed, 'reliquias'); if (r() < 0.55) meter(r.pick(['fosiles', 'obeliscos', 'estatuas', 'ruinas', 'arcos']), 0.8); }
  return { lista: out, C };
}

/* --- materiales --- */
const MUNDO_PLANTA = /* glsl */`
#ifdef USE_INSTANCING
 vec3 spO=(modelMatrix*vec4(instanceMatrix[3].xyz,1.0)).xyz;
 float spEs=length(instanceMatrix[1].xyz);
#else
 vec3 spO=modelMatrix[3].xyz; float spEs=1.0;
#endif
vSpH0=fract(sin(dot(floor(spO.xz*2.0),vec2(12.9898,78.233)))*43758.5453);
vSpAlt=spW.y-spO.y;
float spDI=distance(spO.xz,cameraPosition.xz);
spW.xyz=spO+(spW.xyz-spO)*smoothstep(uRad.x,uRad.x*0.86,spDI);
if(uFlex>0.0){
  float spRa=sin(uT*0.9+dot(spO.xz,uWind)*0.055+vSpH0*1.3)*0.5+0.5;
  float spOs=sin(uT*(1.7+vSpH0*1.2)+vSpH0*20.0+aDat.w*6.0+spW.y*0.5);
  float spA=aDat.x*uFlex*spEs*(0.25+uWindK*1.5);
  spW.xz+=uWind*spA*(0.30+0.75*spRa*uWindK+0.32*spOs)+vec2(-uWind.y,uWind.x)*spA*0.22*sin(uT*1.3+vSpH0*31.0+spW.y);
  spW.xyz+=vec3(sin(uT*6.0+aDat.w*41.0+spO.x),cos(uT*5.0+aDat.w*57.0),sin(uT*5.5+aDat.w*23.0+spO.z))*aDat.z*min(aDat.x,0.6)*uFlex*spEs*0.09*(0.3+uWindK);
  if(uRad.y>0.5){ vec2 spV=spO.xz-uPie.xz; float spL=length(spV); float spP=smoothstep(1.5,0.2,spL)*smoothstep(2.0,0.4,abs(spO.y-uPie.y)); spW.xz+=normalize(spV+1e-3)*spP*vSpAlt*0.75; spW.y-=spP*vSpAlt*0.45; }
}
`;
const PARS_OBJ_V = 'attribute vec4 aDat;\nvarying vec4 vSpDat;\nvarying vec3 vSpLoc;\nvarying vec3 vSpLN;\nvarying float vSpH0;\nvarying float vSpAlt;\nuniform vec2 uRad;\nuniform float uFlex;\nuniform vec2 uWind;\nuniform float uWindK;\nuniform vec3 uPie;\n';
const PARS_OBJ_F = 'varying vec4 vSpDat;\nvarying vec3 vSpLoc;\nvarying vec3 vSpLN;\nvarying float vSpH0;\nvarying float vSpAlt;\nuniform vec3 uTinte;\n';
const VERT_OBJ = 'vec3 transformed=vec3(position);\nvSpDat=aDat;vSpLoc=position;vSpLN=normal;';

function crearMateriales(P, U, uPerfil, mapa) {
  const suelo = P.pal.tierra[1].clone().multiplyScalar(0.35);
  const comunes = (e, rad, corto) => ({ uRad: { value: new THREE.Vector2(rad, corto ? 1 : 0) }, uFlex: { value: e.flex || 0 }, uTinte: { value: e.tinte || new THREE.Color(1, 1, 1) }, uSueloRef: { value: suelo }, uSnow: uPerfil.uSnow, uNieve: uPerfil.uNieve });
  const todos = [];
  const guardar = (m) => { todos.push(m); return m; };
  function planta(e, rad, corto) {
    const u = comunes(e, rad, corto); const nieve = e.nieve ? 1 : P.temperatura < -12 ? 0.6 : 0;
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0, side: THREE.DoubleSide });
    const o = { uniforms: { ...u, uNieveK: { value: nieve } }, vertPars: PARS_OBJ_V, vertBegin: VERT_OBJ, mundo: MUNDO_PLANTA, fragPars: PARS_OBJ_F + 'uniform float uNieveK;uniform vec3 uNieve;\nuniform vec3 uSunCol;\n',
      color: /* glsl */`
        float spG=texture2D(uTexN,vec2(vSpLoc.x+vSpLoc.z*0.7,vSpLoc.y*0.30)*0.55+vSpH0).a;
        float spG2=texture2D(uTexN,vSpLoc.xy*1.7+vSpLoc.zx*0.6).a;
        float hoja=step(0.5,vSpDat.z);
        diffuseColor.rgb*=uTinte*mix(0.62+0.76*spG,0.82+0.36*spG2,hoja);
        diffuseColor.rgb*=0.84+0.32*vSpH0;
        diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.16,1.02,0.78),(fract(vSpH0*7.3)-0.5)*0.9);
        diffuseColor.rgb*=mix(0.55,1.0,smoothstep(0.0,0.45,vSpAlt));
        float spNv=uNieveK*smoothstep(0.15,0.75,inverseTransformDirection(normalize(vNormal),viewMatrix).y+(spG2-0.5)*0.5);
        diffuseColor.rgb=mix(diffuseColor.rgb,uNieve,spNv);`,
      normal: 'if(vSpDat.z>0.97)normal=normalize(vNormal);',
      emis: 'totalEmissiveRadiance+=vColor*uTinte*vSpDat.y*(0.10+1.55*uNight)*(0.75+0.25*sin(uT*1.1+vSpH0*25.0+vSpLoc.y*1.5));',
      luz: /* glsl */`
        #if NUM_DIR_LIGHTS > 0
        { float spTr=max(dot(-normal,directLight.direction),0.0)*0.55+pow(max(dot(-geometryViewDir,directLight.direction),0.0),4.0)*0.6; reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(1.05,1.0,0.7)*spTr*vSpDat.z*RECIPROCAL_PI*1.25*spSo; }
        #endif` };
    parchear(m, U, 'planta', o); m.userData.prof = guardar(profundidad(U, 'planta', { uniforms: u, vertPars: PARS_OBJ_V, vertBegin: VERT_OBJ, mundo: MUNDO_PLANTA })); m.userData.prof.side = THREE.DoubleSide;
    return guardar(m);
  }
  const ROCA_COLOR = /* glsl */`
    vec3 spWN=inverseTransformDirection(normalize(vNormal),viewMatrix);
    vec3 bw=pow(abs(spWN),vec3(5.0)); bw/=bw.x+bw.y+bw.z;
    vec3 rp=vSpWorld*uEscR;
    vec4 tx=texture2D(uTexR,rp.zy),ty=texture2D(uTexR,rp.xz),tz=texture2D(uTexR,rp.xy);
    vec4 tr=tx*bw.x+ty*bw.y+tz*bw.z;
    vec3 rp2=vSpWorld*uEscR*0.19+0.37;
    vec4 tr2=texture2D(uTexR,rp2.zy)*bw.x+texture2D(uTexR,rp2.xz)*bw.y+texture2D(uTexR,rp2.xy)*bw.z;
    vec2 dx=tx.rg*2.0-1.0,dy=ty.rg*2.0-1.0,dz=tz.rg*2.0-1.0;
    spNR=normalize(spWN+(vec3(0.0,dx.y,dx.x)*bw.x+vec3(dy.x,0.0,dy.y)*bw.y+vec3(dz.x,dz.y,0.0)*bw.z)*0.85);
    float ton=1.0+(tr.a-0.45)*1.25+(tr2.a-0.45)*1.3;
    vec3 rc=diffuseColor.rgb*uRoca*uTinte*max(ton,0.35)*(0.80+0.40*vSpH0)*mix(0.6,1.1,smoothstep(0.05,0.55,tr.b));
    float arriba=smoothstep(0.62,0.90,spWN.y+(tr.b-0.4)*0.25+(tr2.b-0.5)*0.2);
    vec3 capa=mix(uC0,uC1,0.6)*(0.7+0.6*tr.a);
    rc=mix(rc,capa,arriba*uTapa);
    float sn=smoothstep(uSnow-6.0,uSnow+10.0,vSpWorld.y+(tr2.b-0.4)*12.0)*smoothstep(0.45,0.75,spWN.y+(tr.b-0.4)*0.3);
    rc=mix(rc,uNieve*(0.85+0.2*tr.a),sn);
    rc=mix(mix(uC0,uC1,0.5)*(0.55+0.5*tr.a),rc,smoothstep(-0.05,0.55,vSpAlt+(tr.b-0.4)*0.35));
    diffuseColor.rgb=rc;`;
  function roca(e, rad) {
    const hueso = e.mat === 'hueso'; const u = { ...comunes(e, rad, false), uTexR: uPerfil.uTexR, uEscR: { value: uPerfil.uEsc.value.y }, uRoca: hueso ? { value: new THREE.Color(1, 1, 1) } : uPerfil.uRoca, uC0: uPerfil.uC0, uC1: uPerfil.uC1, uTapa: { value: hueso ? 0.25 : ({ vergel: 0.85, hongos: 0.85, pantano: 0.9, tundra: 0.6, oceano: 0.7, archipielago: 0.7, desierto: 0.55 })[P.arq] ?? 0.3 } };
    if (!hueso) { const c = uPerfil.uRoca.value.clone(), l = lumi(c); u.uRoca = { value: c.multiplyScalar(Math.max(1.35, 0.17 / Math.max(l, 0.01))) }; }
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0 });
    if (mapa) Object.assign(u, mapa.uniforms); // cerca, la tierra de la base sigue el suelo de verdad y no la altura del centro de la pieza
    parchear(m, U, mapa ? 'rocaM' : 'roca', { uniforms: u, vertPars: (mapa ? GLSL_MAPA : '') + PARS_OBJ_V, vertBegin: VERT_OBJ, mundo: MUNDO_PLANTA + (mapa ? '{ float spB=spMapaBorde(spW.xz); if(spB>0.0){ float spS=spMapa(spW.xz).x; if(spS>-9e3)vSpAlt=mix(vSpAlt,spW.y-spS,spB); } }\n' : ''), fragPars: PARS_OBJ_F + 'uniform sampler2D uTexR;uniform float uEscR;uniform vec3 uRoca;uniform vec3 uC0;uniform vec3 uC1;uniform float uTapa;uniform float uSnow;uniform vec3 uNieve;\nvec3 spNR;\n', color: ROCA_COLOR, normal: 'normal=normalize((viewMatrix*vec4(spNR,0.0)).xyz);', emis: 'totalEmissiveRadiance+=vColor*vSpDat.y*(0.35+0.9*uNight);' });
    m.userData.prof = guardar(profundidad(U, 'roca', { uniforms: u, vertPars: PARS_OBJ_V, vertBegin: VERT_OBJ, mundo: MUNDO_PLANTA }));
    return guardar(m);
  }
  function cristal(e, rad) {
    const u = { ...comunes(e, rad, false), uVeta: { value: Math.min(1, 4.5 / Math.max(1, e.talla || 1)) } }; const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, metalness: 0.0, side: THREE.DoubleSide }); // uVeta: vetas proporcionadas al tamaño, que en los cristales grandes se veían como grano
    parchear(m, U, 'cristal', { uniforms: u, vertPars: PARS_OBJ_V, vertBegin: VERT_OBJ, mundo: MUNDO_PLANTA, fragPars: PARS_OBJ_F + GLSL_ESPEJO + 'uniform float uVeta;\n',
      color: 'float cg=texture2D(uTexN,vec2(vSpLoc.x+vSpLoc.z,vSpLoc.y*0.6)*0.35*uVeta+vSpH0).a;float cv=mix(0.3,texture2D(uTexN,(vSpLoc.xy*0.6+vSpLoc.zz*0.31)*uVeta).b,mix(0.5,1.0,uVeta));\ndiffuseColor.rgb*=uTinte*(0.55+0.7*cg)*(0.85+0.3*vSpH0);',
      rough: 'roughnessFactor=0.08+0.25*cg;',
      final: /* glsl */`
        vec3 cN=inverseTransformDirection(normal,viewMatrix); vec3 cV=normalize(vSpWorld-cameraPosition);
        float cF=pow(clamp(1.0-abs(dot(cN,cV)),0.0,1.0),4.0);
        vec3 dentro=vColor*uTinte*(0.30+0.9*pow(clamp(dot(refract(cV,cN,0.72),uSunDir),0.0,1.0),3.0)*uDia+0.55*cv);
        outgoingLight+=dentro*(spSky(normalize(vec3(cV.x,abs(cV.y)+0.2,cV.z)))*0.55+uHorizon*0.25);
        outgoingLight+=spEspejo(cV,cN,0.05)*(0.10+0.90*cF);
        outgoingLight+=vColor*uTinte*vSpDat.y*(0.12+1.5*uNight)*(0.45+1.1*cv);` });
    m.userData.prof = guardar(profundidad(U, 'cristal', { uniforms: u, vertPars: PARS_OBJ_V, vertBegin: VERT_OBJ, mundo: MUNDO_PLANTA }));
    return guardar(m);
  }
  function obra(e, rad) {
    const metal = e.mat === 'metal', marmol = e.mat === 'marmol', plano = e.mat === 'plano'; const u = { ...comunes(e, rad, false), uObra: { value: new THREE.Vector4(metal ? 1 : 0, marmol ? 1 : 0, plano ? 1 : 0, 0) }, uLuzA: { value: P.florCol.luz.clone() }, uLuzB: { value: new THREE.Color(1.0, 0.78, 0.48) } };
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: metal ? 0.34 : marmol ? 0.2 : plano ? 0.85 : 0.55, metalness: metal ? 0.75 : 0.0, side: plano ? THREE.DoubleSide : THREE.FrontSide, flatShading: plano });
    parchear(m, U, 'obra' + (plano ? 'p' : ''), { uniforms: u, vertPars: PARS_OBJ_V, vertBegin: VERT_OBJ, mundo: MUNDO_PLANTA, fragPars: PARS_OBJ_F + GLSL_ESPEJO + 'uniform vec4 uObra;uniform vec3 uLuzA;uniform vec3 uLuzB;\nvec3 spVen;float spVid;\nfloat spH3(vec3 p){return fract(sin(dot(p,vec3(12.9898,78.233,37.719)))*43758.5453);}\n',
      color: /* glsl */`
        spVen=vec3(0.0); spVid=0.0;
        float og=texture2D(uTexN,vec2(vSpLoc.x+vSpLoc.z,vSpLoc.y)*0.06+vSpH0).g,oh=texture2D(uTexN,vec2(vSpLoc.x-vSpLoc.z,vSpLoc.y*0.25)*0.21).a;
        diffuseColor.rgb*=uTinte*mix((0.72+0.40*og+0.22*oh)*(0.86+0.28*vSpH0),0.94+0.12*vSpH0,uObra.z);
        if(uObra.y>0.5){ float vt=texture2D(uTexN,vSpLoc.xy*0.05+vSpLoc.zz*0.031+og*0.12).b; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*0.45+0.12,smoothstep(0.35,0.95,vt)*0.55); }
        if(vSpDat.w>1.9&&abs(vSpLN.y)<0.5){
          // fachada: plantas de 3,4 m y ventanas de 2,2 m
          float lado=abs(vSpLN.x)>0.707?vSpLoc.z:vSpLoc.x; if(abs(abs(vSpLN.x)-0.5)<0.45&&abs(vSpLN.z)>0.1&&abs(vSpLN.x)>0.1)lado=atan(vSpLoc.z,vSpLoc.x+1e-7)*length(vSpLoc.xz);
          vec2 cu=vec2(lado/2.2,vSpAlt/3.4); vec2 ci=floor(cu),cf=fract(cu); vec2 aw=fwidth(cu);
          float ma=smoothstep(0.10-aw.x,0.10+aw.x,cf.x)*smoothstep(0.90+aw.x,0.90-aw.x,cf.x)*smoothstep(0.22-aw.y,0.22+aw.y,cf.y)*smoothstep(0.86+aw.y,0.86-aw.y,cf.y);
          float lejos=smoothstep(0.35,1.1,max(aw.x,aw.y)); ma=mix(ma,0.5,lejos);
          float al=spH3(vec3(ci,floor(vSpH0*97.0)+floor(vSpLN.x*2.0+2.5)*7.0)); float alZ=spH3(vec3(floor(ci.x/5.0),floor(ci.y/2.0),vSpH0*31.0));
          float dens=vSpDat.w-2.0; float on=step(1.0-dens*(0.35+0.9*alZ),al); on=mix(on,dens*0.55,lejos);
          vec3 tono=mix(uLuzB,uLuzA,step(0.72,fract(al*13.7)))*(0.55+0.9*fract(al*7.1));
          spVen=tono*on*ma*(0.10+1.05*uNight);
          spVid=ma; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.035,0.045,0.07),ma*0.85);
          diffuseColor.rgb*=1.0-0.35*smoothstep(0.06+aw.y,0.0,cf.y)*(1.0-lejos);
        }
        diffuseColor.rgb*=mix(0.55,1.0,smoothstep(0.0,3.0,vSpAlt)+uObra.z);`,
      rough: 'roughnessFactor=mix(roughnessFactor*(0.8+0.4*oh),0.08,spVid);',
      emis: 'float parp=vSpDat.w>1.2&&vSpDat.w<1.9?step(0.5,fract(uT*0.7+vSpH0*3.0)):1.0;\ntotalEmissiveRadiance+=spVen+vColor*uTinte*vSpDat.y*(0.30+0.95*uNight)*parp;',
      final: 'vec3 oN=inverseTransformDirection(normal,viewMatrix);vec3 oV=normalize(vSpWorld-cameraPosition);float oF=pow(clamp(1.0-abs(dot(oN,oV)),0.0,1.0),5.0);\noutgoingLight+=spEspejo(oV,oN,mix(0.35,0.03,max(spVid,uObra.y)))*mix(mix(vec3(0.0),diffuseColor.rgb*0.95+0.05*oF,uObra.x),vec3(0.05+0.75*oF),max(spVid,uObra.y))*(1.0-uObra.z);' });
    m.userData.prof = guardar(profundidad(U, 'obra', { uniforms: u, vertPars: PARS_OBJ_V, vertBegin: VERT_OBJ, mundo: MUNDO_PLANTA }));
    return guardar(m);
  }
  return {
    para(e, rad, corto) { const t = e.mat || 'planta'; return t === 'planta' ? planta(e, rad, corto) : t === 'roca' || t === 'hueso' ? roca(e, rad) : t === 'cristal' ? cristal(e, rad) : obra(e, rad); },
    dispose() { for (const m of todos) m.dispose(); },
  };
}

const SIN_SILUETA = /^(arcos|ruinas|fosiles|islas|manglar|torres|antenas)$/; // lo que tiene huecos por los que se pasa, o paredes con su propio choque
/* --- reparto por casillas --- */
function* crearFlora(P, U, campo, Q, cuevas, uPerfil, mapa) {
  const grupo = new THREE.Group(); grupo.name = 'sp-flora';
  const rng = makeRng(P.seed, 'flora');
  const { lista: especies, C } = crearEspecies(P, rng);
  const mats = crearMateriales(P, U, uPerfil, Q.nivelCueva === 'baja' ? null : mapa);
  const K = Q.flora;
  const CAPAS = {
    x: { lado: 128, radio: Math.min(P.estilo === 'ciudad' ? 2600 : 2200, Q.vista * 0.42), k: 1 },
    g: { lado: 48, radio: Q.radioFlora, k: lerp(0.5, 1, K) },
    m: { lado: 24, radio: Q.radioFlora * 0.36, k: lerp(0.4, 1, K) },
    c: { lado: 12, radio: Q.radioFlora * 0.155, k: K },
  };
  const lotes = []; // uno por especie·variante·nivel
  for (const [id, c] of Object.entries(CAPAS)) { c.id = id; c.sal = { x: 11, g: 22, m: 33, c: 44 }[id]; c.esp = []; c.casillas = new Map(); c.cola = []; c.listas = 0; }
  const libre = P.estilo === 'tablero' ? 1 : 0;
  for (const [i, e] of especies.entries()) {
    e.i = i; const c = CAPAS[e.capa]; const corto = e.capa === 'c' || e.capa === 'm'; const mat = mats.para(e, c.radio, corto && !['roca', 'cristal', 'obra', 'hueso', 'plano', 'metal', 'marmol'].includes(e.mat));
    const D0 = clamp(e.talla * 5.2, 11, 150) * lerp(0.6, 1, K); e.d0 = D0; e.d1 = D0 * 3.4; e.niveles = c.radio > e.d1 * 1.02 ? 3 : c.radio > D0 * 1.02 ? 2 : 1;
    e.lotes = [];
    for (let v = 0; v < e.var; v++) {
      const lod = [];
      for (let d = 0; d < e.niveles; d++) {
        const M = new Malla(); e.hacer(M, makeRng(P.seed, 'geo' + i + '-' + v), d); const geo = M.geo();
        const L = { e, v, d, geo, mat, mesh: null, n: 0, cap: 0, sombra: d === 0 || (d === 1 && e.talla > 6) }; crecer(L, 32); lod.push(L); lotes.push(L);
      }
      e.lotes.push(lod);
    }
    c.esp.push(e); yield;
  }
  function crecer(L, cap) {
    const viejo = L.mesh; const m = new THREE.InstancedMesh(L.geo, L.mat, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    if (viejo) { m.instanceMatrix.array.set(viejo.instanceMatrix.array.subarray(0, L.n * 16)); grupo.remove(viejo); viejo.dispose(); }
    m.frustumCulled = false; m.castShadow = L.sombra && Q.sombras > 0; m.receiveShadow = true; m.count = 0; m.visible = false; m.matrixAutoUpdate = false;
    if (L.mat.userData.prof) m.customDepthMaterial = L.mat.userData.prof;
    L.mesh = m; L.cap = cap; grupo.add(m);
  }

  const b = [0, 0, 0, 0], _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = V3(), _s = V3(), _n = V3(), _up = V3(0, 1, 0);
  function vetado(x, z, R) {
    if (Math.hypot(x, z) < (R < 0.9 ? campo.pad.cubierta + 5 : campo.pad.r + 5) + R) return true; // lo grande, más lejos: que no tape las vistas
    for (const c of campo.cuevas) { const k = c.corredor; if (Math.hypot(x - c.cx, z - c.cz) < (c.boca || 8) + R) return true; if (k) { const rx = x - k.x0, rz = z - k.z0, u = rx * k.dx + rz * k.dz, v = -rx * k.dz + rz * k.dx; if (u > -k.largo - 5 - R && u < 3 + R && Math.abs(v) < k.ancho + 1.5 + R) return true; } }
    return false;
  }
  const prefVar = (e, y) => (e.pref === undefined ? 1 : clamp(1.45 - Math.abs(y - e.pref) * 2.1, 0.06, 1));
  function construir(c, ix, iz) {
    const L = c.lado, x0 = ix * L, z0 = iz * L, cas = { ix, iz, x: x0 + L / 2, z: z0 + L / 2, y: 0, h: 0, it: [], n: 0 };
    let yMin = 1e9, yMax = -1e9; const ocup = [];
    campo.bio(cas.x, cas.z, b); const bh = b[0], bv = b[1];
    for (const e of c.esp) {
      const esperado = e.dens * c.k * L * L / 10000; let n;
      const lado = e.rejilla || 0; const nR = lado ? Math.max(1, Math.round(L / lado)) : 0;
      if (lado) n = nR * nR; else { n = Math.floor(esperado + hash2(ix, iz, c.sal * 100 + e.i)); if (!n) continue; }
      const grumo = e.grumo ? hash2(Math.floor(ix / 2), Math.floor(iz / 2), 900 + e.i) : 1; if (e.grumo) { if (grumo < 0.55) continue; n = Math.floor(n * 2.2 + hash2(ix, iz, 77)); }
      for (let k = 0; k < n; k++) {
        const s0 = (c.sal * 1009 + e.i * 131 + k * 17) | 0; let x, z, giro = hash2(ix, iz, s0 + 3) * TAU;
        if (lado) { const gx = k % nR, gz = (k / nR) | 0; x = x0 + (gx + 0.5) * lado; z = z0 + (gz + 0.5) * lado; const reparto = hash2(Math.round(x / lado * 2), Math.round(z / lado * 2), 5151) * especiesRejilla(c, lado).total; if (especiesRejilla(c, lado).elige(reparto) !== e) continue; giro = Math.round(giro / (Math.PI / 2)) * Math.PI / 2; }
        else { x = x0 + hash2(ix, iz, s0) * L; z = z0 + hash2(ix, iz, s0 + 1) * L; }
        let hum = bh, vr = bv; if (L > 30 && !lado) { campo.bio(x, z, b); hum = b[0]; vr = b[1]; }
        let p = 1; if (e.hum) p *= smooth(e.hum[0], e.hum[1], hum); p *= prefVar(e, vr); if (hash2(ix, iz, s0 + 2) > p) continue;
        const esc = lerp(e.esc[0], e.esc[1], Math.pow(hash2(ix, iz, s0 + 4), 1.6)); const huella = Math.max(0.2, (e.col ? Math.max(...e.col.map((q) => (q.r || Math.max(q.hx || 0, q.hz || 0)) + Math.hypot(q.x || 0, q.z || 0))) : e.talla * 0.12) * esc);
        if (vetado(x, z, huella)) continue;
        let y = campo.altura(x, z); if (y < e.alt[0] || y > e.alt[1]) { if (y < e.alt[0]) continue; if (y > e.alt[1]) continue; }
        if (campo.liquido && campo.liquido.tipo === 'lava' && y < 1.2) continue;
        const ep = clamp(huella * 0.6, 0.8, 12); const gx = (campo.altura(x + ep, z) - y) / ep, gz = (campo.altura(x, z + ep) - y) / ep, pend = Math.hypot(gx, gz); if (pend > e.pend) continue;
        // no amontonar lo grande
        if (e.col && c.id !== 'c') { let choca = false; for (const o of ocup) if (Math.hypot(o[0] - x, o[1] - z) < (o[2] + huella) * 0.85) { choca = true; break; } if (choca) continue; ocup.push([x, z, huella]); }
        if (e.escalon) { x = Math.floor(x) + 0.5; z = Math.floor(z) + 0.5; y = campo.altura(x, z); giro = 0; }
        if (lado && !e.escalon) { const R = huella * 0.8; y = Math.min(y, campo.altura(x + R, z), campo.altura(x - R, z), campo.altura(x, z + R), campo.altura(x, z - R)); }
        _q.setFromAxisAngle(_up, giro); if (e.alinea) { _n.set(-gx, 1, -gz).normalize(); _n.lerp(_up, 1 - e.alinea).normalize(); _q2.setFromUnitVectors(_up, _n); _q.premultiply(_q2); }
        const eY = e.escY ? lerp(0.5, 1.9, Math.pow(hash2(ix, iz, s0 + 5), 1.7)) * (1 + 0.9 * smooth(0.55, 0.9, bh)) : esc, eX = e.escY ? 1 : esc;
        if (e.vuelo) y = Math.max(y, 0) + lerp(e.vuelo[0], e.vuelo[1], hash2(ix, iz, s0 + 7));
        const hd = e.vuelo ? 0 : (e.hundir || 0) * eX + pend * huella * 0.35; _p.set(x, y - hd, z); _s.set(eX, eY, eX); _m.compose(_p, _q, _s);
        const v = Math.floor(hash2(ix, iz, s0 + 6) * e.var) % e.var; const key = e.i * 8 + v; let it = null; for (const q of cas.it) if (q.key === key) { it = q; break; } if (!it) { it = { key, e, v, m: [], p: [] }; cas.it.push(it); }
        for (let q = 0; q < 16; q++) it.m.push(_m.elements[q]); it.p.push(x, y - hd, z, eX, giro, eY); cas.n++;
        yMin = Math.min(yMin, y); yMax = Math.max(yMax, y + e.talla * eY * 1.4);
      }
    }
    for (const it of cas.it) { it.m = new Float32Array(it.m); it.p = new Float32Array(it.p); }
    if (cas.n) { cas.y = (yMin + yMax) / 2; cas.h = (yMax - yMin) / 2; }
    return cas;
  }
  const _rej = {}; function especiesRejilla(c, lado) { const k = c.id + lado; if (_rej[k]) return _rej[k]; const l = c.esp.filter((e) => e.rejilla === lado); const total = Math.max(P.estilo === 'ciudad' ? l.reduce((s, e) => s + e.dens, 0) * 1.12 : 10000 / (lado * lado) , l.reduce((s, e) => s + e.dens, 0)); return (_rej[k] = { total: 1, elige(u) { let x = u * total; for (const e of l) { if ((x -= e.dens) <= 0) return e; } return null; } }); }

  const clave = (ix, iz) => ix * 73856093 + iz * 19349663; const kk = (ix, iz) => ix + ':' + iz;
  const _fr = new THREE.Frustum(), _pm = new THREE.Matrix4(), _sph = new THREE.Sphere();
  const ult = { x: 1e9, y: 0, z: 1e9, dx: 0, dy: 0, dz: 0, gen: -1 }; const _dir = V3(); let gen = 0, camara = null;
  function pedir(c, cam) {
    const L = c.lado, R = c.radio + L; const ci = Math.floor(cam.x / L), cj = Math.floor(cam.z / L); if (c.ci === ci && c.cj === cj) return; c.ci = ci; c.cj = cj;
    const nR = Math.ceil(R / L); c.cola.length = 0;
    for (let j = -nR; j <= nR; j++) for (let i = -nR; i <= nR; i++) { const d = Math.hypot((ci + i + 0.5) * L - cam.x, (cj + j + 0.5) * L - cam.z); if (d > R) continue; if (!c.casillas.has(kk(ci + i, cj + j))) c.cola.push([d, ci + i, cj + j]); }
    c.cola.sort((a, z) => a[0] - z[0]);
    for (const [k, q] of c.casillas) if (Math.hypot(q.x - cam.x, q.z - cam.z) > R + L * 3) c.casillas.delete(k);
  }
  function volcar(cam) {
    for (const L of lotes) L.n = 0;
    _pm.multiplyMatrices(camara.projectionMatrix, camara.matrixWorldInverse); _fr.setFromProjectionMatrix(_pm);
    const Rsol = Q.sombras > 0 ? Q.sombraExt * 0.9 : 20;
    for (const c of Object.values(CAPAS)) {
      if (!c.esp.length) continue; const r2 = c.radio + c.lado * 0.71, dg = c.lado * 0.71;
      for (const q of c.casillas.values()) {
        if (!q.n) continue; const dx = q.x - cam.x, dz = q.z - cam.z, d = Math.hypot(dx, dz); if (d > r2) continue;
        if (d > Rsol + dg) { _sph.center.set(q.x, q.y - d * d * U.uCurv.value, q.z); _sph.radius = Math.hypot(dg, q.h) + 4; if (!_fr.intersectsSphere(_sph)) continue; }
        for (const it of q.it) {
          const e = it.e, n = it.p.length / 6; const lej = d - dg, cer = d + dg; const nivel = (x) => (x < e.d0 || e.niveles === 1 ? 0 : x < e.d1 || e.niveles === 2 ? 1 : 2);
          if (nivel(Math.max(0, lej)) === nivel(cer)) { const L = e.lotes[it.v][nivel(cer)]; if (L.n + n > L.cap) crecer(L, Math.max(L.cap * 2, L.n + n + 16)); L.mesh.instanceMatrix.array.set(it.m, L.n * 16); L.n += n; }
          else for (let k = 0; k < n; k++) { const dd = Math.hypot(it.p[k * 6] - cam.x, it.p[k * 6 + 2] - cam.z, (it.p[k * 6 + 1] - cam.y) * 0.5) / Math.max(0.6, it.p[k * 6 + 3]); const L = e.lotes[it.v][nivel(dd)]; if (L.n + 1 > L.cap) crecer(L, L.cap * 2); const o = L.n * 16, a = L.mesh.instanceMatrix.array; for (let w = 0; w < 16; w++) a[o + w] = it.m[k * 16 + w]; L.n++; }
        }
      }
    }
    for (const L of lotes) { const m = L.mesh; m.count = L.n; m.visible = L.n > 0; if (L.n) { if (m.instanceMatrix.addUpdateRange) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, L.n * 16); } m.instanceMatrix.needsUpdate = true; } }
  }
  function update(cam, dt, pausado, ms = 2.5, foco = null) {
    let pend = 0; const t0 = now();
    for (const c of [CAPAS.x, CAPAS.g, CAPAS.m, CAPAS.c]) { if (!c.esp.length) continue; pedir(c, foco || cam); }
    // primero lo cercano de todas las capas
    while (now() - t0 < ms) { let mejor = null; for (const c of Object.values(CAPAS)) if (c.cola.length && (!mejor || c.cola[0][0] / c.radio < mejor.cola[0][0] / mejor.radio)) mejor = c; if (!mejor) break; const [, ix, iz] = mejor.cola.shift(); const q = construir(mejor, ix, iz); mejor.casillas.set(kk(ix, iz), q); if (q.n) gen++; }
    for (const c of Object.values(CAPAS)) pend += c.cola.length;
    if (camara) {
      camara.getWorldDirection(_dir); const mov = Math.hypot(cam.x - ult.x, cam.y - ult.y, cam.z - ult.z), gi = _dir.x * ult.dx + _dir.y * ult.dy + _dir.z * ult.dz;
      if (mov > 1.6 || gi < 0.996 || (gen !== ult.gen && (pend === 0 || now() - (ult.t || 0) > 250))) { volcar(cam); ult.x = cam.x; ult.y = cam.y; ult.z = cam.z; ult.dx = _dir.x; ult.dy = _dir.y; ult.dz = _dir.z; ult.gen = gen; ult.t = now(); }
    }
    return pend;
  }

  /* --- consultas: colisiones y escáner --- */
  function cercanas(x, z, R, fn) { for (const c of Object.values(CAPAS)) { if (!c.esp.length) continue; const L = c.lado, a = Math.floor((x - R) / L), b2 = Math.floor((x + R) / L), d = Math.floor((z - R) / L), f = Math.floor((z + R) / L); for (let j = d; j <= f; j++) for (let i = a; i <= b2; i++) { const q = c.casillas.get(kk(i, j)); if (q) for (const it of q.it) fn(it, q, c); } } }
  /** Hasta dónde llega una planta o una roca en cada dirección, medido en cortes de su malla a varias alturas: con eso la cámara no se mete dentro. Lo que se mece mucho (hojas, lianas) no cuenta. */
  function silueta(e, v) {
    const g = e.lotes[v][0].geo, p = g.attributes.position.array, sw = g.attributes.aDat.array, ix = g.index.array, bb = g.boundingBox, blando = e.palabra === 'globos' ? 9 : 0.34;
    const n = clamp(Math.round(TAU * 2 * Math.hypot(Math.max(-bb.min.x, bb.max.x), Math.max(-bb.min.z, bb.max.z))), 24, 128), S = new Float32Array(25 * n), kl = 8 / Math.log(Math.max(4.4, bb.max.y) / 4); let rMax = 0;
    const nivel = (y) => (y < 4 ? y * 4 : 16 + Math.log(y / 4) * kl), altura = (i) => (i <= 16 ? i / 4 : 4 * Math.exp((i - 16) / kl)); // cada 25 cm hasta los 4 m, y luego cada vez más separados
    const marca = (i, x, z) => { const d = Math.hypot(x, z), s0 = Math.floor((Math.atan2(z, x) / TAU + 1) * n) % n, a = i * n + s0, b2 = i * n + (s0 + 1) % n; if (d > S[a]) S[a] = d; if (d > S[b2]) S[b2] = d; if (d > rMax) rMax = d; };
    for (let k = 0; k < ix.length; k += 3) {
      const t = [ix[k], ix[k + 1], ix[k + 2]]; if ((sw[t[0] * 4] + sw[t[1] * 4] + sw[t[2] * 4]) / 3 > blando) continue; const Y = t.map((q) => p[q * 3 + 1]);
      for (let q = 0; q < 3; q++) if (Y[q] > -0.1) marca(Math.min(24, Math.round(nivel(Math.max(0, Y[q])))), p[t[q] * 3], p[t[q] * 3 + 2]);
      for (let i = Math.ceil(nivel(Math.max(0, Math.min(...Y)))), fi = Math.min(24, nivel(Math.max(0, ...Y))); i <= fi; i++) {
        const y = altura(i); let x0 = 0, z0 = 0, m = 0; for (let q = 0; q < 3; q++) { const w = (q + 1) % 3; if ((Y[q] - y) * (Y[w] - y) > 0 || Y[q] === Y[w]) continue; const u = (y - Y[q]) / (Y[w] - Y[q]), a = t[q] * 3, c = t[w] * 3, x = p[a] + (p[c] - p[a]) * u, z = p[a + 2] + (p[c + 2] - p[a + 2]) * u; if (m++) for (let l = Math.ceil(Math.hypot(x - x0, z - z0) / 0.3), o = 0; o <= l; o++) marca(i, x0 + (x - x0) * o / (l || 1), z0 + (z - z0) * o / (l || 1)); x0 = x; z0 = z; }
      }
    }
    return { r: rMax, radio(x, y, z) { const f = nivel(y); if (y < 0 || f >= 24) return 0; const q = (Math.atan2(z, x) / TAU + 1) * n, a = Math.floor(f) * n, i = Math.floor(q) % n, j = (i + 1) % n; return lerp(Math.max(S[a + i], S[a + n + i]), Math.max(S[a + j], S[a + n + j]), q - Math.floor(q)); } };
  }
  function colisiones(x, z, R, out) { // cuerpos sólidos cerca: cilindros, domos, cajas y siluetas
    let nuevas = 0; out.length = 0; cercanas(x, z, R + 40, (it) => {
      if (!SIN_SILUETA.test(it.e.palabra)) { const e = it.e, bs = e.lotes[it.v][0].geo.boundingSphere, rb = Math.hypot(bs.center.x, bs.center.z) + bs.radius; let S = (e.sil ||= [])[it.v]; for (let k = 0; k < it.p.length; k += 6) { const s = it.p[k + 3], dd = Math.hypot(it.p[k] - x, it.p[k + 2] - z); if (dd > R + (S ? S.r : rb) * s) continue; if (!S) { if (nuevas++) break; S = e.sil[it.v] = silueta(e, it.v); } out.push({ t: 'silueta', x: it.p[k], y: it.p[k + 1], z: it.p[k + 2], S, s, sy: it.p[k + 5], cg: Math.cos(it.p[k + 4]), sg: Math.sin(it.p[k + 4]), e }); } }
      const cs = it.e.col; if (!cs) return; for (let k = 0; k < it.p.length; k += 6) { const px = it.p[k], py = it.p[k + 1], pz = it.p[k + 2], s = it.p[k + 3], g = it.p[k + 4], sy = it.p[k + 5]; const dd = Math.hypot(px - x, pz - z); if (dd > R + it.e.talla * s * 1.5 + 30) continue; const cg = Math.cos(g), sg = Math.sin(g); for (const c of cs) { const lx = (c.x || 0) * s, lz = (c.z || 0) * s, cx = px + lx * cg + lz * sg, cz = pz - lx * sg + lz * cg, r = (c.r || Math.hypot(c.hx, c.hz)) * s; if (Math.hypot(cx - x, cz - z) > R + r) continue; out.push({ t: c.t, x: cx, z: cz, y: py + (c.y || 0) * sy, r, h: c.h * sy, hx: (c.hx || 0) * s, hz: (c.hz || 0) * s, cg, sg, e: it.e }); } } }); return out;
  }
  function mirar(ori, dir, alcance) { // lo que hay en el punto de mira
    let mejor = null, nota = 1e9; cercanas(ori.x, ori.z, alcance, (it) => { const e = it.e; if (e.palabra === 'cantos') return; for (let k = 0; k < it.p.length; k += 6) { const s = it.p[k + 3], h = e.talla * it.p[k + 5]; const vx = it.p[k] - ori.x, vz = it.p[k + 2] - ori.z, vy0 = it.p[k + 1] - ori.y; const dh = Math.hypot(vx, vz); if (dh > alcance + h) continue; const yy = clamp(ori.y + dir.y / Math.max(0.05, Math.hypot(dir.x, dir.z)) * dh, it.p[k + 1] + h * 0.1, it.p[k + 1] + h * 0.95) - ori.y; const l = Math.hypot(vx, yy, vz) || 1, ca = (vx * dir.x + yy * dir.y + vz * dir.z) / l; const an = Math.acos(clamp(ca, -1, 1)), tam = Math.atan2(Math.max(0.35, h * 0.3), l); if (an > tam + 0.03) continue; const n = l * (0.6 + an / tam); if (n < nota) { nota = n; mejor = { e, x: it.p[k], y: it.p[k + 1] + h * 0.55, z: it.p[k + 2], alto: h, dist: l }; } } }); return mejor;
  }
  function luces(cam, n, out) { // plantas y cristales que más alumbran cerca de la cámara
    out.length = 0; cercanas(cam.x, cam.z, 26, (it) => { const e = it.e; if (!e.luz) return; for (let k = 0; k < it.p.length; k += 6) { const h = e.talla * it.p[k + 5], dx = it.p[k] - cam.x, dy = it.p[k + 1] + h * 0.6 - cam.y, dz = it.p[k + 2] - cam.z, d = Math.hypot(dx, dy, dz); if (d > 34) continue; const f = e.luz * Math.min(2.2, 0.5 + h * 0.16) / (1 + d * d * 0.012); out.push({ f, x: it.p[k], y: it.p[k + 1] + h * 0.6, z: it.p[k + 2], r: clamp(5 + h * 1.6, 5, 22), k: e.luz, c: (e.mat === 'cristal' ? C.cristal[1] : e.i % 2 ? C.luz2 : C.luz) }); } }); out.sort((a, b2) => b2.f - a.f); if (out.length > n) out.length = n; return out;
  }
  function dispose() { for (const L of lotes) { L.mesh.dispose(); L.geo.dispose(); } mats.dispose(); for (const c of Object.values(CAPAS)) c.casillas.clear(); }
  return { grupo, update, dispose, especies, colores: C, colisiones, mirar, luces, usarCamara(c) { camara = c; }, get pendientes() { return Object.values(CAPAS).reduce((s, c) => s + c.cola.length, 0); }, lotes, CAPAS, construir, materiales: mats, escala(k) { for (const c of Object.values(CAPAS)) { c.radio0 ??= c.radio; c.radio = c.radio0 * (c.id === 'x' ? Math.max(0.7, k) : k); c.ci = null; } ult.gen = -1; }, refrescar() { ult.gen = -1; ult.x = 1e9; } };
}

/* ---------------------------------------------------------------------
   Hierba: matas instanciadas que envuelven a la cámara (dos anillos, uno
   denso cerca y otro ralo lejos). La altura, el bioma y el color salen
   del mapa local, así que nace pegada al suelo y con su mismo tono.
   Según el planeta son briznas, hifas luminosas, púas de cristal…
   --------------------------------------------------------------------- */
function crearHierba(P, U, Q, uPerfil, mapa, campo) {
  const grupo = new THREE.Group(); grupo.name = 'sp-hierba';
  const F = P.flora.tipos, rng = makeRng(P.seed, 'hierba');
  const tiene = F.some((t) => /hierba|pradera|flores|arbol|bosque|helecho|arbusto|conif|setas|hongos|manglar|junco|palmer|bulbo|cristal/.test(t));
  if (!Q.hierba || !tiene || P.flora.densidad < 0.12 || ['tablero', 'ciudad', 'pixel', 'papel', 'maquina'].includes(P.estilo)) return null;
  const cris = P.arq === 'cristal' || (F.includes('cristales') && !F.some((t) => /hierba|pradera|arbol|bosque/.test(t)));
  const hifa = P.arq === 'hongos' || (/setas|hongos/.test(F.join(' ')) && !F.some((t) => /hierba|pradera/.test(t)));
  const seco = P.arq === 'desierto' || P.arq === 'tundra';
  const alto = cris ? rng.range(0.14, 0.26) : hifa ? rng.range(0.14, 0.3) : seco ? rng.range(0.18, 0.32) : rng.range(0.26, 0.62), ancho = cris ? 0.016 : hifa ? 0.008 : rng.range(0.010, 0.020);
  const forma = new THREE.Vector4(alto, ancho, cris ? 0.05 : hifa ? 0.25 : rng.range(0.35, 0.9), cris ? 0 : hifa ? 0.5 : 1);
  const punta = cris ? hsl(colorHSL(P.pal.tierra[2]).h, 0.6, 0.6) : hifa ? P.florCol.luz.clone() : P.florCol.hoja[1].clone().lerp(P.florCol.hoja[2], 0.35);
  const umbral = seco ? [0.42, 0.66] : P.arq === 'pantano' ? [0.2, 0.45] : [0.34, 0.52];
  const uC = { uTierraK: { value: 1 } };
  for (const k of ['uSea', 'uLiqTipo', 'uC0', 'uC1', 'uC2', 'uC3', 'uHMin', 'uHMax', 'uVeg', 'uSnow']) uC[k] = uPerfil[k];
  const mats = [], mallas = [];
  function anillo(S, n, hojas, seg, kAlto, kAncho, r0, r1) {
    const g = new THREE.InstancedBufferGeometry(); const pos = [], dat = [], idx = []; const r = makeRng(P.seed, 'mata' + S);
    for (let h = 0; h < hojas; h++) {
      const a = r() * TAU, d = Math.sqrt(r()) * 0.13 * (S > 60 ? 2.6 : 1), l = 0.6 + r() * 0.55, az = r() * TAU, b = pos.length / 3;
      for (let k = 0; k <= seg; k++) { const t = k / seg; if (k === seg) { pos.push(Math.cos(a) * d, t, Math.sin(a) * d); dat.push(0, l, az, r()); } else for (const s of [-1, 1]) { pos.push(Math.cos(a) * d, t, Math.sin(a) * d); dat.push(s * (1 - t * 0.72), l, az, 0); } }
      for (let k = 0; k < seg; k++) { const q = b + k * 2; if (k === seg - 1) idx.push(q, q + 1, q + 2); else idx.push(q, q + 1, q + 3, q, q + 3, q + 2); }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('aHoja', new THREE.Float32BufferAttribute(dat, 4)); g.setIndex(idx);
    const of = new Float32Array(n * 4), lado = Math.ceil(Math.sqrt(n)); for (let k = 0; k < n; k++) { of[k * 4] = ((k % lado) + r()) / lado * S; of[k * 4 + 1] = (Math.floor(k / lado) + r()) / lado * S; of[k * 4 + 2] = r(); of[k * 4 + 3] = r(); }
    g.setAttribute('aMata', new THREE.InstancedBufferAttribute(of, 4)); g.instanceCount = n;
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: cris ? 0.25 : 0.75, metalness: 0, side: THREE.DoubleSide });
    parchear(mat, U, 'hierba', { uniforms: { ...uC, ...mapa.uniforms, uForma: { value: forma }, uAnillo: { value: new THREE.Vector4(S, r0, r1, 1) }, uKh: { value: new THREE.Vector2(kAlto, kAncho) }, uPunta: { value: punta }, uUmb: { value: new THREE.Vector2(...umbral) }, uBrillo: { value: (hifa ? 0.9 : cris ? 0.45 : P.biolum * 0.22) }, uLuzH: { value: P.florCol.luz }, uPadR: { value: campo.pad.cubierta + 3.5 } },
      vertPars: GLSL_MAPA + GLSL_TIERRA + 'attribute vec4 aMata;attribute vec4 aHoja;\nuniform vec4 uForma;uniform vec4 uAnillo;uniform vec2 uKh;uniform vec2 uUmb;uniform vec2 uWind;uniform float uWindK;uniform vec3 uPie;uniform float uPadR;uniform float uSnow;\nvarying vec3 vHC;varying vec3 vHN;varying vec2 vHT;\n',
      vertBegin: 'vec3 transformed=position;',
      mundo: /* glsl */`
        vec2 c0=aMata.xy; float S=uAnillo.x;
        vec2 bp=c0+floor((cameraPosition.xz-c0)/S+0.5)*S;
        vec4 mp=spMapa(bp); vec4 mx=spMapa(bp+vec2(0.6,0.0)),mz=spMapa(bp+vec2(0.0,0.6));
        vec2 gr=vec2(mx.x-mp.x,mz.x-mp.x)/0.6; float pend=length(gr);
        float dC=distance(bp,cameraPosition.xz);
        float vive=smoothstep(uUmb.x,uUmb.y,mp.y+(aMata.z-0.5)*0.22)*smoothstep(0.85,0.55,pend)*smoothstep(uPadR,uPadR+5.0,length(bp)+aMata.w*4.0);
        vive*=uLiqTipo==0?1.0:smoothstep(uSea+0.55,uSea+1.7,mp.x);
        vive*=1.0-smoothstep(uSnow-10.0,uSnow+4.0,mp.x);
        vive*=step(-0.5,mp.w)*spMapaBorde(bp);
        vive*=smoothstep(uAnillo.z,uAnillo.z*0.72,dC+aMata.w*uAnillo.z*0.12)*smoothstep(uAnillo.y*0.72,uAnillo.y,dC+0.001+step(uAnillo.y,0.0));
        float zona=0.60+0.75*mp.z; float al=uForma.x*uKh.x*aHoja.y*(0.62+0.65*aMata.w)*zona*vive;
        if(vive<0.04||mp.x<-9000.0)al=0.0;
        float t=position.y; float giro=aMata.z*6.2831+aHoja.z; vec2 dr=vec2(cos(giro),sin(giro)); vec2 la=vec2(-dr.y,dr.x);
        vec3 pp=vec3(bp.x+position.x*uKh.y,mp.x,bp.y+position.z*uKh.y);
        pp.y=mp.x+gr.x*(pp.x-bp.x)+gr.y*(pp.z-bp.y)-0.03;
        float rafa=texture2D(uMapa,vec2(0.0)).x*0.0+sin(uT*1.5+dot(bp,uWind)*0.33+aMata.z*1.2)*0.5+0.5; rafa=rafa*rafa;
        float caer=uForma.z*(0.35+0.65*aMata.w)*t*t;
        vec2 dob=dr*caer+uWind*uForma.w*uWindK*(0.35+1.25*rafa+0.15*sin(uT*5.0+aMata.z*40.0))*t*t;
        vec2 vp=pp.xz-uPie.xz; float dp=length(vp); float pis=smoothstep(1.15,0.15,dp)*smoothstep(1.2,0.3,abs(uPie.y-mp.x)); dob+=normalize(vp+1e-3)*pis*1.6*t; 
        float arr=sqrt(max(1.0-min(dot(dob,dob)*0.55,0.9),0.08));
        pp.xz+=dob*al; pp.y+=al*t*arr*(1.0-pis*0.55);
        float an=uForma.y*uKh.y*(1.0+dC*0.045)*step(0.001,al);
        pp.xz+=la*aHoja.x*an;
        spW=vec4(pp,1.0);
        vec4 bio=vec4(mp.y,mp.z,max(mp.w,0.0),0.0);
        vHC=spTierra(mp.x,bio,0.0); vHT=vec2(t,aMata.z); vHN=normalize(vec3(-gr.x+dr.x*0.35-dob.x*0.2,1.0,-gr.y+dr.y*0.35-dob.y*0.2));`,
      fragPars: 'varying vec3 vHC;varying vec3 vHN;varying vec2 vHT;uniform vec3 uPunta;uniform float uBrillo;uniform vec3 uLuzH;\n',
      color: 'diffuseColor.rgb=mix(vHC*0.50,mix(vHC*1.25,uPunta*(0.75+0.6*vHT.y),0.62),smoothstep(0.0,0.85,vHT.x))*(0.85+0.3*fract(vHT.y*17.0));',
      normal: 'normal=normalize((viewMatrix*vec4(vHN,0.0)).xyz);',
      emis: 'totalEmissiveRadiance+=uLuzH*uBrillo*smoothstep(0.55,1.0,vHT.x)*(0.08+uNight)*(0.4+0.6*fract(vHT.y*7.0));',
      luz: `
        #if NUM_DIR_LIGHTS > 0
        reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*RECIPROCAL_PI*pow(max(dot(-geometryViewDir,directLight.direction),0.0),3.0)*1.1*vHT.x*spSo;
        #endif` });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; m.matrixAutoUpdate = false; grupo.add(m); mats.push(mat); mallas.push(m);
  }
  const k = Q.hierba, R = Q.radioHierba;
  anillo(34, Math.round(23000 * k), 5, 4, 1, 1, 0, 17);
  anillo(R * 2, Math.round(26000 * k), 4, 2, 1.12, 2.1, 15, R);
  return { grupo, dispose() { for (const m of mallas) m.geometry.dispose(); for (const m of mats) m.dispose(); }, alto };
}

/* ---------------------------------------------------------------------
   Anatomía de la fauna: cada función construye el cuerpo de una especie en
   una sola malla. Los «huesos» van en dos atributos por vértice (aA, aB) y
   el movimiento se calcula en la GPU: patas con rodilla, alas de dos
   tramos, cuellos que bajan a pastar, colas, tentáculos y campanas.
   Adelante es −Z, la altura 0 es el suelo (o el centro, en lo que vuela).
   --------------------------------------------------------------------- */
// aB.x: 0 rígido · 1 pata · 2 ala · 3 cola (lateral) · 4 tentáculo · 5 campana · 6 cuello y cabeza · 7 onda vertical · 8 pata lateral · 9 ala continua
const SIN_HUESO = [0, 0, 0, 0, 0, 0, 0, 0];
class Criatura extends Malla {
  constructor() { super(); this.a = []; this.b = []; this.hueso = null; }
  v(x, y, z, col, sw = 0, em = 0, tr = 0, fa = 0) {
    const h = !this.hueso ? SIN_HUESO : typeof this.hueso === 'function' ? this.hueso(x, y, z) : this.hueso;
    this.a.push(h[0], h[1], h[2], h[3]); this.b.push(h[4], h[5], h[6], h[7]); return super.v(x, y, z, col, sw, em, tr, fa);
  }
  geo() { const g = super.geo(); g.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(this.a), 4)); g.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(this.b), 4)); return g; }
}
const interp = (lista, t) => { const n = lista.length - 1, x = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i; return lerp(lista[i], lista[i + 1], f * f * (3 - 2 * f)); };

function ojosDe(M, r, C, d, x, y, z, R, g) { // uno o más pares de ojos en la cabeza
  if (d > 1) return; const pares = g.ojos || 1;
  for (let k = 0; k < pares; k++) for (const s of [-1, 1]) {
    const q = R * (k ? 0.13 : 0.2) * (g.ojoTam || 1), ox = x + s * R * (0.78 - k * 0.12), oy = y + R * (0.30 + k * 0.30), oz = z + k * R * 0.35;
    M.bulto(ox, oy, oz, q, q, q, d === 0 ? 1 : 0, g.ojoLuz ? C.luz : C.ojo, { em: g.ojoLuz ? 0.9 : 0.05, fa: 1 });
  }
}

/* --- cuadrúpedos y hexápodos: pastadores, corredores, gigantes ------ */
function bestia(M, r, C, d, g) {
  const lad = d === 0 ? 12 : d === 1 ? 8 : 5, seg = d === 0 ? 13 : d === 1 ? 8 : 5, L = g.L, R = g.R, H = g.H, yC = H + R * 0.42;
  const lomo = (t) => yC + R * ((g.joroba || 0) * Math.exp(-(((t - (g.jorobaT ?? 0.62)) / 0.17) ** 2)) + (g.cuesta || 0) * (t - 0.5) * 2);
  const zD = (t) => lerp(L * 0.5, -L * 0.5, t), perfil = (t) => Math.pow(Math.max(0, Math.sin(Math.PI * clamp(t * 0.88, 0, 1))), 0.55) * interp(g.perfil || [0.92, 0.98, 1.0, 1.08, 0.98], t);
  const colT = (t, u) => { const c = Math.cos(u * TAU); return mixColor(C.base, C.vientre, smooth(-0.15, -0.75, c)).multiplyScalar(0.92 + 0.08 * c); };
  const pts = []; for (let k = 0; k <= seg; k++) { const t = k / seg; pts.push(V3(0, lomo(t), zD(t))); }
  M.hueso = null; M.tubo(pts, (t) => Math.max(0.012, R * perfil(t)), lad, colT, { sw: 1, secc: (a) => 1 + (g.ancho || 0) * Math.sin(a) ** 2 - 0.10 * Math.max(0, Math.cos(a)) ** 3, punta: 0.1 });

  // cuello y cabeza: giran sobre la cruz
  const pN = V3(0, lomo(0.93) + R * 0.18, zD(0.93)), dirC = g.angC, Lc = g.cuello, nC = d === 0 ? 8 : d === 1 ? 5 : 3, pc = [];
  for (let k = 0; k <= nC; k++) { const t = k / nC, a = dirC * (1 - (g.curva ?? 0.45) * t * t); const p = k ? pc[k - 1].clone() : pN.clone(); if (k) p.add(V3(0, Math.sin(a), -Math.cos(a)).multiplyScalar(Lc / nC)); pc.push(p); }
  const hp = pc[nC], hs = g.cab, D = Math.hypot(hp.y - pN.y, hp.z - pN.z) + hs * 0.6, ang0 = Math.atan2(hp.y - pN.y, -(hp.z - pN.z)), baja = clamp(ang0 - Math.asin(clamp((hs * 0.45 - pN.y) / D, -0.98, 0.98)), 0.1, 2.3);
  const hC = (w) => (x, y, z) => [pN.y, pN.z, 0, 0, 6, 0, w ?? clamp(Math.hypot(y - pN.y, z - pN.z) / Math.max(0.01, Lc), 0, 1), baja];
  M.hueso = hC(); M.tubo(pc, (t) => lerp(R * 0.62, hs * 0.42, Math.pow(t, 0.75)), Math.max(5, lad - 2), (t, u) => colT(0, u), { sw: 1, tapa: false });
  M.hueso = hC(1); const lh = hs * g.hocico, hy = hp.y, hz = hp.z;
  { const pcab = []; const nH = d === 0 ? 7 : 4; for (let k = 0; k <= nH; k++) { const t = k / nH; pcab.push(V3(0, hy + hs * (0.10 - 0.28 * t * t), hz + hs * 0.42 - (lh + hs * 0.42) * t)); }
    M.tubo(pcab, (t) => hs * interp(g.morro === 'pico' ? [0.03, 0.46, 0.44, 0.24, 0.05] : g.morro === 'ancho' ? [0.03, 0.46, 0.42, 0.42, 0.40] : g.morro === 'trompa' ? [0.03, 0.48, 0.44, 0.18, 0.12] : [0.03, 0.47, 0.44, 0.31, 0.25], t), Math.max(5, lad - 2), (t, u) => mixColor(colT(0, u), g.morro === 'pico' ? C.cuerno : C.vientre, smooth(0.55, 0.95, t)), { sw: (t) => 1 - smooth(0.5, 0.8, t), secc: (a) => 1 - 0.18 * Math.abs(Math.sin(a)) * (g.morro === 'ancho' ? -1.6 : 1) }); }
  ojosDe(M, r, C, d, 0, hy + hs * 0.05, hz - hs * 0.12, hs * 0.5, g);
  if (g.trompa && d < 2) { const t0 = V3(0, hy - hs * 0.14, hz - lh * 0.95), q = []; for (let k = 0; k <= 6; k++) { const t = k / 6; q.push(V3(0, t0.y - hs * 0.9 * t * t * g.trompa, t0.z - hs * 0.8 * Math.sin(t * 2) * g.trompa)); } M.tubo(q, (t) => hs * lerp(0.14, 0.05, t), 6, C.vientre); }
  // cuernos, orejas y antenas
  if (g.cuernos && d < 2) { const n = g.cuernos.n || 1; for (let q = 0; q < n; q++) for (const s of [-1, 1]) { const c = g.cuernos, a = V3(s * hs * 0.24, hy + hs * 0.38, hz + hs * (0.02 + q * 0.2)), ps = []; const Lq = hs * c.largo * (1 - q * 0.3); for (let k = 0; k <= 6; k++) { const t = k / 6, w = c.vuelta * t; ps.push(V3(a.x + s * Lq * (c.abre * t + 0.12 * Math.sin(w * 2)), a.y + Lq * (Math.sin(Math.PI * 0.5 - w) * t * 0.9 + 0.1 * t), a.z + Lq * (Math.cos(Math.PI * 0.5 - w) * t * c.atras))); } M.tubo(ps, (t) => hs * 0.10 * (1 - t * 0.92) * c.grosor, d === 0 ? 6 : 4, (t) => mixColor(C.cuerno, c.luz ? C.luz : C.cuerno, t), { em: (t) => (c.luz ? smooth(0.4, 1, t) * 0.9 : 0), secc: d === 0 ? (an, t) => 1 + 0.12 * Math.sin(t * 40) : null }); if (c.ramas && d === 0) for (let k = 1; k <= 3; k++) { const p = ps[k + 1], e = V3(s * 0.4 * (k % 2 ? 1 : -0.4), 0.9, -0.5).normalize().multiplyScalar(Lq * 0.3); M.tubo([p, p.clone().addScaledVector(e, 0.6), p.clone().add(e)], (t) => hs * 0.05 * (1 - t * 0.9), 4, C.cuerno); } } }
  if (g.orejas && d < 2) for (const s of [-1, 1]) { const a = V3(s * hs * 0.34, hy + hs * 0.26, hz + hs * 0.16), q = []; for (let k = 0; k <= 4; k++) { const t = k / 4; q.push(V3(a.x + s * hs * g.orejas * t * 0.8, a.y + hs * g.orejas * (0.55 * t - 0.55 * t * t), a.z + hs * 0.35 * t)); } M.cinta(q, (t) => hs * 0.17 * Math.sin(Math.PI * clamp(t * 0.85 + 0.12, 0, 1)), C.vientre, { tr: 0.7, pliegue: 0.5 }); }
  if (g.antenas && d === 0) for (const s of [-1, 1]) { const q = []; for (let k = 0; k <= 5; k++) { const t = k / 5; q.push(V3(s * hs * (0.2 + 0.5 * t), hy + hs * (0.4 + 1.5 * t - 0.5 * t * t), hz - hs * 0.8 * t * t)); } M.tubo(q, (t) => hs * 0.035 * (1 - 0.5 * t), 4, C.base); const f = q[5]; M.bulto(f.x, f.y, f.z, hs * 0.10, hs * 0.10, hs * 0.10, 1, C.luz, { em: 1 }); }

  // patas
  const pares = g.pares || 2, lp = d === 0 ? 7 : d === 1 ? 5 : 4, rP = R * g.gros;
  for (let p = 0; p < pares; p++) for (const s of [-1, 1]) {
    const f = pares > 1 ? p / (pares - 1) : 0, zc = lerp(zD(0.86), zD(0.13), f), hy0 = lomo(lerp(0.86, 0.13, f)) - R * 0.12, atras = f > 0.5, dz = H * (atras ? 0.10 : -0.03), xh = s * R * 0.60 * (1 + (g.ancho || 0)), xf = s * R * (0.66 + (g.abre || 0)) * (1 + (g.ancho || 0));
    const cad = V3(xh, hy0, zc), rod = V3(lerp(xh, xf, 0.6), H * (g.rodilla ?? 0.52), zc + dz), pie = V3(xf, rP * 0.32, zc + dz * 0.25), fase = ((p + (s > 0 ? 1 : 0)) % 2) * 0.5 + f * 0.09;
    M.hueso = (x, y) => [cad.y, cad.z, rod.y, rod.z, 1, fase, smooth(rod.y + rP * 0.5, rod.y - rP * 0.5, y), g.zancada];
    const colP = (t) => mixColor(C.base, C.pata, smooth(0.25, 0.95, t)); const m1 = cad.clone().lerp(rod, 0.5); m1.z += atras ? -H * 0.03 : H * 0.02;
    M.tubo([cad, m1, rod], (t) => rP * lerp(1.55, 0.72, Math.pow(t, 0.8)), lp, (t) => colP(t * 0.5), { sw: (t) => 0.7 * (1 - t), tapa: false });
    M.tubo([rod, rod.clone().lerp(pie, 0.55), pie], (t) => rP * lerp(0.72, 0.42, t), lp, (t) => colP(0.5 + t * 0.5), { tapa: false });
    if (d < 2) { if (g.pie === 'garra') { for (let k = -1; k <= 1; k++) { const a = pie, b = V3(pie.x + k * rP * 0.5, 0.01, pie.z - rP * 1.15); M.tubo([a, a.clone().lerp(b, 0.6).setY(rP * 0.35), b], (t) => rP * 0.26 * (1 - t * 0.8), 4, C.cuerno); } } else M.torno(pie.x, 0, pie.z, [[rP * 0.62, 0], [rP * 0.56, rP * 0.32], [rP * 0.40, rP * 0.62]], lp, C.cuerno); }
  }

  // cola
  if (g.cola) { const pt = V3(0, lomo(0.08) + R * 0.1, zD(0.05)), q = [], n = d === 0 ? 9 : 4; for (let k = 0; k <= n; k++) { const t = k / n; q.push(V3(0, pt.y - g.cola * (g.colaCae ?? 0.5) * t * t + g.cola * (g.colaSube || 0) * t, pt.z + g.cola * t * 0.92)); }
    M.hueso = (x, y, z) => { const w = clamp((z - pt.z) / g.cola, 0, 1); return [1.6, 0.5, 0, 0, 3, w * 2.4, w, g.cola * 0.28]; }; M.tubo(q, (t) => R * (g.colaR || 0.34) * Math.pow(1 - t, 0.8) + R * 0.03, Math.max(4, lad - 4), (t, u) => colT(0, u), { sw: 1 });
    const f = q[n]; if (g.colaFin === 'mechon' && d < 2) for (let k = 0; k < 7; k++) { const a = k / 7 * TAU; M.cinta([f, V3(f.x + Math.cos(a) * R * 0.2, f.y - R * 0.25 + Math.sin(a) * R * 0.2, f.z + R * 0.3), V3(f.x + Math.cos(a) * R * 0.16, f.y - R * 0.7, f.z + R * 0.42)], (t) => R * 0.09 * (1 - t), C.dibujo, { tr: 0.5 }); } else if (g.colaFin === 'maza') M.bulto(f.x, f.y, f.z, R * 0.24, R * 0.2, R * 0.3, d === 0 ? 1 : 0, C.cuerno); else if (g.colaFin === 'farol') M.bulto(f.x, f.y, f.z, R * 0.16, R * 0.16, R * 0.2, 1, C.luz, { em: 1 }); }
  M.hueso = null;
  // vela, púas, placas o cristales en el lomo
  const sobre = (t) => V3(0, lomo(t) + R * perfil(t) * 0.86, zD(t));
  if (g.dorso === 'vela') { const n = d === 0 ? 14 : 6; let a0 = -1, b0 = -1; for (let k = 0; k <= n; k++) { const t = lerp(0.12, 0.90, k / n), p = sobre(t), h = R * g.dorsoAlto * Math.sin(Math.PI * k / n) ** 0.6 * (k % 2 ? 1 : 0.88); const a = M.v(0, p.y, p.z, C.dibujo, 0, 0, 0.6), b = M.v(0, p.y + h, p.z + h * 0.18, mixColor(C.dibujo, C.luz, 0.55), 0, 0.12, 1); M.n(a, 1, 0, 0); M.n(b, 1, 0, 0); if (k) M.q(a0, a, b, b0); a0 = a; b0 = b; } }
  else if (g.dorso === 'placas' && d < 2) { const n = d === 0 ? 11 : 6; for (let k = 0; k < n; k++) { const t = lerp(0.10, 0.92, k / (n - 1)), p = sobre(t), h = R * g.dorsoAlto * 0.75 * (0.35 + 0.65 * Math.sin(Math.PI * k / (n - 1))), s = k % 2 ? 1 : -1; M.prisma(V3(s * R * 0.16, p.y - R * 0.08, p.z), V3(s * 0.28, 1, 0.12), h, h * 0.42, 4, (y) => mixColor(C.cuerno, C.luz, y * 0.6), { r1: h * 0.36, punta: 0.45, em: 0.10 }); } }
  else if (g.dorso === 'puas' && d < 2) { const n = d === 0 ? 26 : 10; for (let k = 0; k < n; k++) { const t = lerp(0.10, 0.9, k / (n - 1)), p = sobre(t), a = (r() - 0.5) * 1.5, h = R * g.dorsoAlto * (0.4 + r() * 0.5); const b = V3(Math.sin(a) * R * 0.8 * perfil(t), p.y - R * 0.86 * perfil(t) * (1 - Math.cos(a)), p.z); M.tubo([b, b.clone().add(V3(Math.sin(a) * h, Math.cos(a) * h, h * 0.55))], (u) => R * 0.05 * (1 - u * 0.95), 3, (u) => mixColor(C.cuerno, C.luz, u * 0.5)); } }
  else if (g.dorso === 'cristales') { const n = d === 0 ? 9 : 4; for (let k = 0; k < n; k++) { const t = lerp(0.16, 0.86, (k + r() * 0.5) / n), p = sobre(t), a = (r() - 0.5) * 1.3, h = R * g.dorsoAlto * (0.5 + r() * 0.7); M.prisma(V3(Math.sin(a) * R * 0.6, p.y - R * 0.3 * Math.abs(a), p.z), V3(Math.sin(a), 1, (r() - 0.3) * 0.6), h, h * 0.16, 5, C.luz, { em: 0.55 }); } }
  else if (g.dorso === 'musgo' && d < 2) { M.copa(0, lomo(0.5) + R * 0.62, 0, R * 0.8, R * 0.42, L * 0.36, d === 0 ? 90 : 30, R * 0.34, r, (y, k) => mixColor(C.dibujo, C.vientre, k * 0.5), { sw: 0, plana: true }); }
  if (g.lunares && d < 2) for (let k = 0; k < (d === 0 ? 14 : 6); k++) { const t = 0.12 + 0.74 * (k / 14), s = k % 2 ? 1 : -1, R1 = R * perfil(t); const an = 1.05 + 0.25 * Math.sin(k * 2.1); M.bulto(s * R1 * Math.sin(an) * (1 + (g.ancho || 0) * Math.sin(an) ** 2) * 0.98, lomo(t) + R1 * Math.cos(an), zD(t), R * 0.075, R * 0.075, R * 0.075, 0, C.luz, { em: 1 }); }
}

/* --- artrópodos y babosas: reptantes -------------------------------- */
function artropodo(M, r, C, d, g) {
  const n = g.seg, sub = d === 0 ? 2 : d === 1 ? 1 : 0, R = g.R, tot = g.largo, y0 = R * g.alto;
  const forma = (t) => interp(g.perfil, t);
  for (let k = 0; k < n; k++) {
    const t = n > 1 ? k / (n - 1) : 0.5, z = lerp(-tot * 0.5, tot * 0.5, t), w = R * forma(t), y = y0 + (g.arco || 0) * R * Math.sin(Math.PI * t); const ph = t * 2.6;
    M.hueso = [1.2, 1, 0, 0, 3, ph, 0.25 + t * 0.5, g.serpea || 0];
    M.bulto(0, y, z, w * g.ancho, w * 0.62, tot / n * (n > 1 ? 0.78 : 0.5), sub, (nn) => mixColor(C.base, C.vientre, smooth(0.0, -0.6, nn.y)), { sw: 1, f: (nn) => 1 + 0.10 * Math.max(0, nn.y) * Math.sin(nn.z * 5) });
    if (g.placa && d < 2) M.bulto(0, y + w * 0.10, z - tot / n * 0.08, w * g.ancho * 1.16, w * 0.60, tot / n * 0.62, Math.max(0, sub - 1), (nn) => mixColor(C.dibujo, C.base, smooth(0.9, 0.1, nn.y)), { sw: 0.4, f: (nn) => (nn.y < 0.05 ? 0.86 : 1) });
    if (g.luces && d < 2) for (const s of [-1, 1]) M.bulto(s * w * g.ancho * 0.72, y + w * 0.42, z, R * 0.09, R * 0.09, R * 0.09, 0, C.luz, { em: 1 });
    // patas a los lados
    if (d < 2 || k % 2 === 0) if (t >= (g.patasDe ?? 0) && t <= (g.patasA ?? 1)) for (const s of [-1, 1]) {
      const x0 = w * g.ancho * 0.8, l = R * g.pata, ab = lerp(-0.5, 0.5, t) * (g.abanico || 0.5) * l, a = V3(s * x0, y, z), b = V3(s * (x0 + l * 0.46), y + l * (g.rodilla ?? 0.42), z + ab * 0.5), c = V3(s * (x0 + l), 0, z + ab), fase = (k * 0.5 + (s > 0 ? 0.5 : 0) + k * (n > 6 ? 0.13 : 0)) % 1;
      M.hueso = (x) => [x0, z, l * 0.32, 0, 8, fase, clamp((Math.abs(x) - x0) / l, 0, 1), 0.42]; M.tubo([a, b, c], (u) => R * 0.13 * (1 - u * 0.72) * (g.gros || 1), d === 0 ? 5 : 3, (u) => mixColor(C.pata, C.base, 1 - u));
    }
  }
  // cabeza: ojos, antenas y pinzas
  const zh = -tot * 0.5, w0 = R * forma(0); M.hueso = [1.2, 1, 0, 0, 3, 0, 0.25, g.serpea || 0];
  if (d < 2) {
    for (let k = 0; k < (g.ojos || 2); k++) for (const s of [-1, 1]) { const q = R * 0.12 * (g.ojoTam || 1), x = s * w0 * g.ancho * (0.28 + k * 0.2); if (g.pedunculo) M.tubo([V3(x, y0 + w0 * 0.4, zh), V3(x * 1.2, y0 + w0 * (0.6 + g.pedunculo), zh - R * 0.1)], R * 0.05, 4, C.base); M.bulto(x * (g.pedunculo ? 1.2 : 1), y0 + w0 * (g.pedunculo ? 0.65 + g.pedunculo : 0.35), zh - (g.pedunculo ? R * 0.1 : tot / n * 0.62 * (1 - k * 0.12)), q, q, q, 1, g.ojoLuz ? C.luz : C.ojo, { em: g.ojoLuz ? 1 : 0.05, fa: 1 }); }
    if (g.antenas) for (const s of [-1, 1]) { const q = []; for (let k = 0; k <= 5; k++) { const t = k / 5; q.push(V3(s * w0 * (0.3 + 0.9 * t), y0 + w0 * 0.4 + R * g.antenas * (t - 0.6 * t * t), zh - tot / n * 0.4 - R * g.antenas * t * 0.9)); } M.tubo(q, R * 0.035, 3, C.pata); if (g.luces) { const f = q[5]; M.bulto(f.x, f.y, f.z, R * 0.08, R * 0.08, R * 0.08, 0, C.luz, { em: 1 }); } }
    if (g.pinzas) for (const s of [-1, 1]) { const a = V3(s * w0 * g.ancho * 0.8, y0, zh + R * 0.2), b = V3(s * (w0 * g.ancho + R * g.pinzas * 0.6), y0 + R * 0.25, zh - R * g.pinzas * 0.5), c = V3(s * (w0 * g.ancho * 0.6 + R * g.pinzas * 0.35), y0 + R * 0.1, zh - R * g.pinzas * 1.25); M.tubo([a, b, c], (t) => R * lerp(0.13, 0.2, t), 5, C.base, { sw: 0.6 }); for (const u of [-1, 1]) M.tubo([c, c.clone().add(V3(u * R * 0.24, 0.02, -R * 0.3 * g.pinzas)), c.clone().add(V3(u * R * 0.03, 0, -R * 0.62 * g.pinzas))], (t) => R * 0.13 * (1 - t * 0.9), 4, C.cuerno); }
    if (g.aguijon) { // cola de escorpión: se arquea sobre el lomo y acaba en una gota de luz
      const rad = g.aguijon * R * 0.62, w = R * 0.62, zt = tot * 0.46, m = d === 0 ? 8 : 5, pt = (a) => V3(0, y0 + rad * (1 - Math.cos(a)), zt + Math.sin(a) * rad * 0.95); let f = null;
      for (let k = 0; k <= m; k++) { const t = k / m, p = pt(t * 3.55), q = w * lerp(0.78, 0.46, t); M.hueso = [1.2, 1, 0, 0, 3, 2.6 + t, 0.75 + t * 0.5, (g.serpea || 0) + R * 0.12]; M.bulto(p.x, p.y, p.z, q, q, q * 1.05, d === 0 ? 1 : 0, (nn) => mixColor(C.base, C.dibujo, smooth(0.1, 0.9, nn.y)), { sw: 0.6 }); f = p; }
      M.bulto(f.x, f.y + w * 0.1, f.z - w * 0.3, w * 0.62, w * 0.6, w * 0.7, 1, C.luz, { em: 0.85 }); M.tubo([V3(f.x, f.y, f.z - w * 0.6), V3(f.x, f.y - w * 0.25, f.z - w * 1.4), V3(f.x, f.y - w * 1.1, f.z - w * 1.7)], (t) => w * 0.30 * (1 - t * 0.92), 5, C.cuerno);
    }
  }
  M.hueso = null;
}
function babosa(M, r, C, d, g) { // cuerpo blando que avanza en ondas; concha o penachos
  const R = g.R, L = g.largo, n = d === 0 ? 14 : 7, lad = d === 0 ? 10 : 6, q = []; for (let k = 0; k <= n; k++) { const t = k / n; q.push(V3(0, R * 0.42, lerp(L * 0.5, -L * 0.5, t))); }
  M.hueso = (x, y, z) => [0, 0, 0, 0, 7, z / L * 9, y > R * 0.3 ? 1 : 0.15, R * 0.10]; M.tubo(q, (t) => Math.max(0.01, R * interp([0.02, 0.45, 0.8, 0.95, 0.9, 0.62], t)), lad, (t, u) => mixColor(C.base, C.vientre, smooth(-0.2, -0.8, Math.cos(u * TAU))), { sw: 1, secc: (a) => (Math.cos(a) < 0 ? 0.62 : 1) * (1 + 0.35 * Math.sin(a) ** 2) });
  if (d < 2) for (const s of [-1, 1]) { const a = V3(s * R * 0.25, R * 0.8, -L * 0.44), b = V3(s * R * 0.5, R * 1.7, -L * 0.62); M.hueso = [0, 0, 0, 0, 3, 1, 0.6, R * 0.22]; M.tubo([a, a.clone().lerp(b, 0.5), b], R * 0.07, 4, C.base); M.bulto(b.x, b.y, b.z, R * 0.14, R * 0.14, R * 0.14, 1, C.luz, { em: 0.9, fa: 1 }); }
  M.hueso = null;
  if (g.concha) { const nv = d === 0 ? 34 : 14, ps = [], rad = R * g.concha; for (let k = 0; k <= nv; k++) { const t = k / nv, a = t * TAU * 2.4 - 1.75, q2 = rad * Math.exp(-t * 1.9); ps.push(V3(R * 0.34 * t, R * 0.95 + rad * 0.55 + Math.sin(a) * q2 * 0.62, L * 0.08 + Math.cos(a) * q2 * 0.62)); } M.tubo(ps, (t) => rad * 0.56 * Math.exp(-t * 1.75), d === 0 ? 10 : 5, (t, u) => mixColor(C.dibujo, C.cuerno, 0.5 + 0.5 * Math.sin(t * 60 + u * 6)), { fa: 0.4, em: (t) => 0.10 * t }); }
  else for (let s = -1; s <= 1; s++) for (let k = 0; k < (d === 0 ? 11 : 5); k++) { const t = 0.12 + 0.7 * k / 10, z = lerp(L * 0.5, -L * 0.5, t), h = R * (0.7 + 0.5 * r()); const a = V3(s * R * 0.5, R * 0.95, z); M.hueso = [0, 0, 0, 0, 3, k, 0.5, R * 0.16]; M.tubo([a, V3(a.x * 1.5, a.y + h * 0.6, z + h * 0.1), V3(a.x * 1.7, a.y + h, z + h * 0.35)], (u) => R * 0.09 * (1 - u * 0.6), 4, (u) => mixColor(C.dibujo, C.luz, u), { em: (u) => u * 0.8 }); }
  M.hueso = null;
}

/* --- voladores ------------------------------------------------------- */
function volador(M, r, C, d, g) {
  const E = g.env, B = g.cuerpo, Rb = B * g.gordo, nS = d === 0 ? 9 : d === 1 ? 5 : 2, x0 = Rb * 0.7, plano = g.tipo === 'manta';
  // cuerpo de la cola (+Z) a la cabeza (−Z)
  if (!plano) { const q = [], n = d === 0 ? 9 : 4; for (let k = 0; k <= n; k++) { const t = k / n; q.push(V3(0, Math.sin(t * Math.PI) * B * 0.03, lerp(B * 0.5, -B * 0.5, t))); } M.tubo(q, (t) => Math.max(0.004, Rb * interp(g.tipo === 'insecto' ? [0.12, 0.3, 0.34, 0.5, 1.05, 0.7] : [0.10, 0.5, 0.95, 1.05, 0.72, 0.5], t)), d === 0 ? 8 : d === 1 ? 6 : 4, (t, u) => mixColor(C.base, C.vientre, smooth(-0.1, -0.7, Math.cos(u * TAU))), { sw: 1 });
    const hs = Rb * 0.95; M.bulto(0, B * 0.02, -B * 0.5 - hs * 0.35, hs * 0.72, hs * 0.66, hs * 0.85, d === 0 ? 2 : d === 1 ? 1 : 0, (n) => mixColor(C.base, C.vientre, smooth(0, -0.7, n.y)), { sw: 1 });
    if (d < 2) { ojosDe(M, r, C, d, 0, B * 0.02, -B * 0.5 - hs * 0.55, hs * 0.72, { ...g, ojoTam: g.tipo === 'insecto' ? 2.1 : 1.0 }); if (g.tipo !== 'insecto') M.prisma(V3(0, B * 0.01, -B * 0.5 - hs * 0.95), V3(0, -0.12, -1), hs * g.pico, hs * 0.26, 4, C.cuerno, { r1: hs * 0.16, punta: 0.6 }); }
    if (g.cresta && d < 2) for (let k = 0; k < 3; k++) M.cinta([V3(0, hs * 0.5, -B * 0.5 - hs * 0.3), V3((k - 1) * hs * 0.2, hs * (1.0 + k * 0.1), -B * 0.5 + hs * 0.4), V3((k - 1) * hs * 0.3, hs * (0.9 - k * 0.1), -B * 0.5 + hs * 1.3)], (t) => hs * 0.10 * Math.sin(Math.PI * clamp(t * 0.8 + 0.2, 0, 1)), C.luz, { tr: 0.6, em: 0.25 }); }
  else { M.tubo([V3(0, 0, B * 0.5), V3(0, B * 0.03, B * 0.15), V3(0, B * 0.03, -B * 0.25), V3(0, 0, -B * 0.5)], (t) => Math.max(0.01, Rb * interp([0.2, 0.9, 1, 0.35], t)), d === 0 ? 8 : 5, (t, u) => mixColor(C.base, C.vientre, smooth(-0.1, -0.7, Math.cos(u * TAU))), { sw: 1 }); if (d < 2) ojosDe(M, r, C, d, 0, 0, -B * 0.32, Rb * 1.1, g); }
  // alas
  const pares = g.alas || 1;
  for (let a = 0; a < pares; a++) for (const s of [-1, 1]) {
    const zA = lerp(-0.22, 0.18, pares > 1 ? a / (pares - 1) : 0.25) * B, env = E * (a ? 0.86 : 1), cu = g.cuerda * (a ? 0.9 : 1), fs = a * 0.32;
    const nC = d === 0 ? 3 : 1; let prev = null;
    for (let i = 0; i <= nS; i++) {
      const u = i / nS, x = s * (x0 + u * env), ch = cu * (plano ? Math.pow(1 - u, 0.75) + 0.02 : g.tipo === 'insecto' ? 0.35 + 0.65 * Math.sin(Math.PI * clamp(u * 0.86 + 0.10, 0, 1)) : (1 - Math.pow(u, g.punta || 2.2) * 0.86) * (1 + (d === 0 && i > nS * 0.45 && i % 2 ? 0.16 : 0))), zl = zA - cu * 0.42 + (g.flecha || 0) * u * env - Math.sin(Math.PI * u) * env * (g.codo ?? 0.10), y = plano ? 0 : Math.sin(Math.PI * u) * env * 0.03; const fila = [];
      const hu = plano ? [3.4 / env, 0, 0, 0, 9, fs, u, env * g.bate * 0.8] : [x0, 0, x0 + env * 0.46, 0, 2, fs, smooth(0.40, 0.56, u), g.bate]; M.hueso = hu;
      for (let j = 0; j <= nC; j++) { const w = j / nC, z = zl + ch * w, alza = plano ? (1 - u) * Rb * 0.6 * Math.sin(Math.PI * w) : Math.sin(Math.PI * w) * ch * 0.05; const c = mixColor(mixColor(C.base, C.ala, smooth(0.15, 0.95, u * 0.75 + w * 0.35)), C.dibujo, w < 0.12 && !plano ? 0.75 : 0); const k = M.v(x, y + alza, z, c, plano ? 0.9 : 0.35, g.alaLuz ? smooth(0.6, 1, u) * 0.4 : 0, g.membrana ?? 0.6, 0); fila.push(k); }
      if (prev) for (let j = 0; j < nC; j++) { if (s > 0) M.q(prev[j], prev[j + 1], fila[j + 1], fila[j]); else M.q(prev[j], fila[j], fila[j + 1], prev[j + 1]); } prev = fila;
    }
  }
  // cola: abanico, cintas o látigo
  if (g.cola && d < 2) { const z0 = B * 0.44, L = B * g.cola, hc = (x, y, z) => { const w = clamp((z - z0) / L, 0, 1); return [2.2, 0.6, 0, 0, 3, w * 3, w, L * 0.12]; }; M.hueso = hc;
    if (g.colaTipo === 'abanico') for (let k = -2; k <= 2; k++) M.cinta([V3(0, 0, z0), V3(k * L * 0.14, 0, z0 + L * 0.5), V3(k * L * 0.24, 0, z0 + L * (1 - Math.abs(k) * 0.08))], (t) => L * 0.12 * Math.sin(Math.PI * clamp(t * 0.7 + 0.18, 0, 1)), (t) => mixColor(C.ala, C.dibujo, t), { tr: 0.6, pliegue: 0.1 });
    else if (g.colaTipo === 'cintas') for (const s of [-1, 1]) { const q = []; for (let k = 0; k <= 7; k++) { const t = k / 7; q.push(V3(s * L * 0.12 * t, -L * 0.1 * t * t, z0 + L * t)); } M.cinta(q, (t) => B * 0.035 * (1 - t * 0.6) + (t > 0.85 ? B * 0.05 : 0), (t) => mixColor(C.ala, C.luz, t), { tr: 0.8, em: (t) => t * 0.6 }); }
    else { const q = []; for (let k = 0; k <= 6; k++) { const t = k / 6; q.push(V3(0, 0, z0 + L * t)); } M.tubo(q, (t) => Rb * 0.26 * (1 - t * 0.85), 4, C.base); const f = q[6]; M.bulto(f.x, f.y, f.z, Rb * 0.2, Rb * 0.2, Rb * 0.3, 0, C.luz, { em: 1 }); } }
  M.hueso = null;
}

/* --- medusas y globos de aire --------------------------------------- */
function medusa(M, r, C, d, g) {
  const lad = d === 0 ? 24 : d === 1 ? 14 : 8, n = d === 0 ? 11 : d === 1 ? 7 : 4, R = 1, A = g.alto; const forma = { campana: [1.0, 1.05, 1.0, 0.92, 0.78, 0.55, 0.0], globo: [0.42, 0.82, 1.02, 1.05, 0.95, 0.68, 0.0], disco: [1.0, 0.98, 0.9, 0.75, 0.55, 0.3, 0.0], seta: [0.9, 1.1, 1.0, 0.85, 0.68, 0.45, 0.0] }[g.forma];
  const perf = (t) => Math.max(0.012, interp(forma, t)); const pares = []; for (let k = 0; k <= n; k++) { const t = k / n; pares.push([perf(t) * R, A * (g.forma === 'disco' ? 1 - Math.pow(1 - t, 1.7) : Math.sin(t * Math.PI * 0.5))]); }
  const campana = (x, y) => [0, 0, 0, 0, 5, 0, 1 - clamp(y / A, 0, 1) * 0.8, 0.22]; M.hueso = campana;
  M.torno(0, 0, 0, pares, lad, (t, u) => { const f = 0.5 + 0.5 * Math.sin(u * TAU * g.gajos); return mixColor(mixColor(C.luz, C.base, t), C.dibujo, f * 0.5 * (1 - t)); }, { onda: g.onda || 0, ondas: g.gajos, tr: 1, em: (t) => 0.30 + 0.35 * (1 - t), alab: g.fleco ? (an, t) => -g.fleco * Math.max(0, 1 - t * 5) * (0.5 + 0.5 * Math.sin(an * g.gajos)) : undefined });
  // tripas que brillan dentro
  M.torno(0, A * 0.18, 0, [[0.06, 0], [0.30, A * 0.10], [0.36, A * 0.28], [0.22, A * 0.44], [0.02, A * 0.52]], d === 0 ? 10 : 6, C.luz2, { em: 1, onda: 0.16, ondas: 4 });
  const nt = d === 0 ? g.tent : d === 1 ? Math.ceil(g.tent / 2) : Math.min(4, g.tent), sg = d === 0 ? 9 : d === 1 ? 5 : 2;
  for (let k = 0; k < nt; k++) { const a = k / nt * TAU + r() * 0.2, L = g.largo * (0.65 + r() * 0.6), rr = (g.forma === 'globo' ? 0.36 : 0.82) * (0.9 + r() * 0.14), q = []; for (let i = 0; i <= sg; i++) { const t = i / sg; q.push(V3(Math.cos(a) * rr * (1 - t * 0.35), -L * t, Math.sin(a) * rr * (1 - t * 0.35))); } M.hueso = (x, y) => [0, 0, 0, 0, 4, a * 2, clamp(-y / g.largo, 0, 1.3), g.largo * 0.22]; M.tubo(q, (t) => 0.026 * g.grosor * (1 - t * 0.7), 3, (t) => mixColor(C.base, C.luz, t), { em: (t) => 0.25 + 0.6 * t, tr: 0.5 }); }
  if (g.brazos && d < 2) for (let k = 0; k < g.brazos; k++) { const a = k / g.brazos * TAU + 0.4, L = g.largo * 0.62, q = []; const m = d === 0 ? 11 : 5; for (let i = 0; i <= m; i++) { const t = i / m; q.push(V3(Math.cos(a + t * 1.6) * 0.18, A * 0.15 - L * t, Math.sin(a + t * 1.6) * 0.18)); } M.hueso = (x, y) => [0, 0, 0, 0, 4, a, clamp((A * 0.15 - y) / g.largo, 0, 1), g.largo * 0.16]; M.cinta(q, (t) => 0.16 * (1 - t * 0.75) * (1 + 0.3 * Math.sin(t * 22)), (t) => mixColor(C.luz2, C.dibujo, t * 0.6), { tr: 1, em: 0.35, up: V3(Math.cos(a), 0, Math.sin(a)) }); }
  M.hueso = null;
}

/* --- leviatanes ------------------------------------------------------ */
function leviatan(M, r, C, d, g) {
  const L = g.largo, R = L * g.gordo, n = d === 0 ? 20 : 9, lad = d === 0 ? 14 : 8, q = []; for (let k = 0; k <= n; k++) { const t = k / n; q.push(V3(0, R * 0.12 * Math.sin(t * 3), lerp(L * 0.5, -L * 0.5, t))); }
  const onda = (x, y, z) => { const w = clamp((z + L * 0.15) / (L * 0.65), 0, 1); return [0, 0, 0, 0, 7, z / L * 3.6, w * w, L * 0.085]; };
  M.hueso = onda; const col = (t, u) => { const c = Math.cos(u * TAU); return mixColor(C.base, C.vientre, smooth(0.0, -0.55, c)); };
  M.tubo(q, (t) => Math.max(0.05, R * interp(g.perfil || [0.10, 0.16, 0.34, 0.66, 0.92, 1.0, 0.96, 0.80, 0.42], t)), lad, col, { sw: 1, secc: (a) => 1 + 0.12 * Math.sin(a) ** 2, punta: 0.5 });
  // aleta caudal, dorsales y pectorales
  const zc = L * 0.5; for (const s of [-1, 1]) M.cinta([V3(0, 0, zc - L * 0.02), V3(s * R * 0.7, 0, zc + R * 0.25), V3(s * R * 1.5, 0, zc + R * 0.75)], (t) => R * 0.42 * (1 - t * 0.9), C.base, { tr: 0.15, pliegue: 0.05, up: V3(0, 1, 0) });
  for (let k = 0; k < g.dorsales; k++) { const t = 0.42 - k * 0.07, z = lerp(-L * 0.5, L * 0.5, 1 - t), p = V3(0, R * (0.8 - k * 0.12), z), h = R * g.aleta * (1 - k * 0.25); M.hueso = onda; M.cinta([p, V3(0, p.y + h * 0.6, z + h * 0.35), V3(0, p.y + h, z + h * 0.95)], (u) => h * 0.5 * (1 - u * 0.92), mixColor(C.base, C.dibujo, 0.5), { tr: 0.1, pliegue: 0, up: V3(1, 0, 0) }); }
  for (const s of [-1, 1]) { const z = -L * 0.20, x0 = R * 0.8; M.hueso = (x) => [x0, 0, x0 + R, 0, 2, 0.1, smooth(x0 + R * 0.5, x0 + R * 1.3, Math.abs(x)), 0.35]; M.cinta([V3(s * x0, -R * 0.25, z), V3(s * (x0 + R * 0.9), -R * 0.35, z + R * 0.5), V3(s * (x0 + R * 1.9), -R * 0.45, z + R * 1.3)], (t) => R * 0.34 * (1 - t * 0.85), C.base, { tr: 0.15, pliegue: 0.08 }); }
  M.hueso = null; ojosDe(M, r, C, d, 0, -R * 0.2, -L * 0.40, R * 0.95, { ojoTam: 0.42, ojoLuz: true });
  if (d < 2) for (let k = 0; k < (d === 0 ? 22 : 10); k++) { const t = 0.12 + 0.72 * k / 21, z = lerp(-L * 0.5, L * 0.5, t), s = k % 2 ? 1 : -1, rr = R * interp([0.42, 0.80, 0.96, 1.0, 0.92, 0.66, 0.34, 0.16, 0.10], t); M.hueso = onda; M.bulto(s * rr * 1.06, R * 0.06, z, R * 0.05, R * 0.05, R * 0.07, 0, C.luz, { em: 1 }); }
  if (g.cuerno) { M.hueso = null; M.tubo([V3(0, R * 0.35, -L * 0.46), V3(0, R * 0.75, -L * 0.56), V3(0, R * 0.9, -L * 0.68)], (t) => R * 0.12 * (1 - t * 0.95), 6, C.cuerno, { em: (t) => t * 0.4 }); }
  M.hueso = null;
}

/* --- mundos de bloques y de papel ------------------------------------ */
function bichoBloques(M, r, C, d, g) {
  const u = g.u, b = (x, y, z, sx, sy, sz, c, o) => M.caja(x * u, y * u, z * u, sx * u, sy * u, sz * u, c, o);
  M.hueso = null; b(0, g.pata + 2, 0, 4, 4, 7, C.base); b(0, g.pata + 4.2, 1, 3, 0.6, 4, C.dibujo); if (g.lana) b(0, g.pata + 2.1, 0.1, 4.8, 4.6, 6.4, C.vientre);
  const pN = [(g.pata + 3.4) * u, -3.4 * u]; M.hueso = [pN[0], pN[1], 0, 0, 6, 0, 1, 0.9]; b(0, g.pata + 4.4, -4.8, 3, 3, 3, C.base); b(0, g.pata + 3.7, -6.5, 2, 1.4, 0.8, C.vientre); for (const s of [-1, 1]) { b(s * 1.55, g.pata + 4.9, -5.3, 0.2, 0.9, 0.9, C.ojo, { fa: 1 }); if (g.cuernos) b(s * 1.2, g.pata + 6.4, -4.4, 0.6, 1.4, 0.6, C.cuerno); }
  for (const p of [0, 1]) for (const s of [-1, 1]) { const z = p ? 2.6 : -2.6, y = g.pata * u; M.hueso = [y, z * u, 0, 0, 1, ((p + (s > 0 ? 1 : 0)) % 2) * 0.5, 0, 0.6]; b(s * 1.3, g.pata / 2, z, 1.2, g.pata, 1.2, C.pata); }
  M.hueso = [1.6, 0.5, 0, 0, 3, 1, 0.8, u]; b(0, g.pata + 3, 4, 0.7, 0.7, 1.4, C.dibujo); M.hueso = null;
}
function aveBloques(M, r, C, d, g) {
  const u = g.u, b = (x, y, z, sx, sy, sz, c, o) => M.caja(x * u, y * u, z * u, sx * u, sy * u, sz * u, c, o);
  M.hueso = null; b(0, 0, 0, 1.6, 1.4, 3, C.base); b(0, 0.8, -2, 1.3, 1.3, 1.3, C.vientre); b(0, 0.6, -2.9, 0.5, 0.4, 0.7, C.cuerno); b(0, 0.1, 2.1, 1.2, 0.3, 1.4, C.dibujo); for (const s of [-1, 1]) { b(s * 0.68, 1.0, -2.2, 0.1, 0.35, 0.35, C.ojo, { fa: 1 }); M.hueso = [0.8 * u, 0, 2.8 * u, 0, 2, 0, 0, 0.75]; b(s * 1.8, 0.3, 0, 2, 0.3, 2, C.ala); M.hueso = [0.8 * u, 0, 2.8 * u, 0, 2, 0, 1, 0.75]; b(s * 3.8, 0.3, 0.1, 2, 0.28, 1.6, C.dibujo); M.hueso = null; }
}
function grulla(M, r, C, d, g) { // papel plegado
  const u = g.u, t3 = (a, b, c, col) => { const i = M.v(a[0] * u, a[1] * u, a[2] * u, col, 0, 0, 0.6), j = M.v(b[0] * u, b[1] * u, b[2] * u, col, 0, 0, 0.6), k = M.v(c[0] * u, c[1] * u, c[2] * u, col, 0, 0, 0.6); M.t(i, j, k); };
  M.hueso = null; for (const s of [-1, 1]) { t3([0, 0.5, -0.9], [s * 0.45, 0, 0], [0, 0.5, 0.9], C.base); t3([0, -0.45, 0], [s * 0.45, 0, 0], [0, 0.5, -0.9], C.vientre); t3([0, -0.45, 0], [0, 0.5, 0.9], [s * 0.45, 0, 0], C.vientre); }
  t3([0, 0.2, -0.7], [0.1, 0.5, -0.8], [0, 1.5, -2.0], C.base); t3([0, 0.2, -0.7], [0, 1.5, -2.0], [-0.1, 0.5, -0.8], C.base); t3([0.06, 1.42, -1.95], [0, 1.5, -2.0], [0, 1.05, -2.6], C.dibujo); M.hueso = [2, 0.4, 0, 0, 3, 1, 0.5, 0.2 * u]; t3([0, 0.2, 0.7], [0, 1.4, 2.2], [0.1, 0.5, 0.8], C.base); t3([0, 0.2, 0.7], [-0.1, 0.5, 0.8], [0, 1.4, 2.2], C.base);
  for (const s of [-1, 1]) { const A = [0.1 * u, 0.35 * u, 1.5 * u, 0.35 * u]; const w = (x) => (Math.abs(x) > 1.6 * u ? 1 : 0); M.hueso = (x) => [...A, 2, 0, w(x), 0.7]; t3([s * 0.1, 0.35, -0.75], [s * 1.5, 0.55, -0.35], [s * 0.1, 0.35, 0.75], C.ala); t3([s * 1.5, 0.55, -0.35], [s * 1.5, 0.5, 0.5], [s * 0.1, 0.35, 0.75], C.ala); t3([s * 1.5, 0.55, -0.35], [s * 3.1, 0.7, 0.35], [s * 1.5, 0.5, 0.5], C.dibujo); }
  M.hueso = null;
}

/* ---------------------------------------------------------------------
   Fauna: especies del planeta (salen de la semilla) y su comportamiento.
   Manadas que pastan, vigilan y huyen; reptantes; voladores que planean en
   círculos; bandadas; globos y medusas de aire; gigantes a lo lejos y
   leviatanes que saltan del agua. La CPU decide dónde va cada animal y la
   GPU mueve patas, alas y tentáculos.
   --------------------------------------------------------------------- */
const EPITETOS_BICHO = ['gregarius', 'placidus', 'cursor', 'noctivagus', 'malkeviae', 'curiosus', 'velifer', 'longicollis', 'radians', 'altivolans', 'mansuetus', 'umbrae', 'errabundus', 'silens', 'lucifer', 'imperator', 'tardus', 'saltator', 'celestis', 'minimus'];
const difAng = (a, b) => { const d = a - b; return Math.atan2(Math.sin(d), Math.cos(d)); };

function pielDe(P, r, k) { // tonos de cada especie: ni como el suelo ni como las demás
  const E = P.estilo, F = P.florCol, ht = colorHSL(P.pal.tierra[1]).h, luz = k % 2 ? F.luz2 : F.luz, luz2 = k % 2 ? F.luz : F.luz2, gris = (v) => new THREE.Color(v, v, v * 1.06);
  if (E === 'tinta') return { base: gris(0.018), vientre: gris(0.11), dibujo: gris(0.42), pata: gris(0.012), cuerno: gris(0.3), ala: gris(0.05), ojo: gris(0.8), luz: F.luz.clone(), luz2: F.luz2.clone() };
  if (E === 'tablero') { const n = k % 2; return { base: gris(n ? 0.03 : 0.72), vientre: gris(n ? 0.08 : 0.84), dibujo: gris(n ? 0.6 : 0.05), pata: gris(n ? 0.02 : 0.6), cuerno: new THREE.Color(0.7, 0.5, 0.18), ala: gris(n ? 0.06 : 0.8), ojo: gris(0.02), luz: luz.clone(), luz2: luz2.clone() }; }
  if (E === 'metal' || E === 'maquina' || E === 'ciudad') { const m = E === 'maquina' ? hsl(0.09, 0.55, 0.32) : gris(0.42); return { base: m, vientre: m.clone().multiplyScalar(1.4), dibujo: gris(0.06), pata: m.clone().multiplyScalar(0.6), cuerno: gris(0.6), ala: m.clone().multiplyScalar(1.2), ojo: luz.clone(), luz: luz.clone(), luz2: luz2.clone(), metal: 1 }; }
  if (E === 'papel') { const q = [hsl(0.02, 0.7, 0.62), hsl(0.58, 0.55, 0.62), hsl(0.13, 0.75, 0.62), hsl(0.42, 0.4, 0.6)][k % 4]; return { base: q, vientre: gris(0.82), dibujo: q.clone().multiplyScalar(0.55), pata: gris(0.7), cuerno: gris(0.8), ala: q.clone().lerp(gris(0.9), 0.35), ojo: gris(0.03), luz: luz.clone(), luz2: luz2.clone() }; }
  const frio = P.temperatura < -25 || P.arq === 'hielo' || P.arq === 'tundra', cristal = P.arq === 'cristal' || E === 'diamante';
  const tonos = [ht + 0.5 + r.range(-0.07, 0.07), colorHSL(F.flor[k % 3]).h, r.range(0.05, 0.11), r.range(0.70, 0.80), ht + r.range(0.08, 0.16), 0.55 + r.range(-0.05, 0.05)]; const h = tonos[(k * 2 + r.int(0, 2)) % tonos.length];
  const s = cristal ? r.range(0.4, 0.8) : frio ? r.range(0.06, 0.3) : r.range(0.24, 0.62), l = cristal ? r.range(0.28, 0.5) : frio ? r.range(0.26, 0.62) : r.range(0.14, 0.36), claro = r.chance(0.5);
  return {
    base: hsl(h, s, l), vientre: hsl(h + r.range(-0.05, 0.05), s * 0.5, clamp(l * 1.8 + 0.10, 0.2, 0.78)), dibujo: claro ? hsl(h + r.pick([0.5, 0.12, -0.12, 0.33]), Math.min(1, s * 1.4), clamp(l * 1.9, 0.24, 0.62)) : hsl(h + r.range(-0.08, 0.08), s * 0.9, l * 0.26),
    pata: hsl(h, s * 0.7, l * 0.4), cuerno: r.chance(0.6) ? hsl(0.10, 0.28, r.range(0.3, 0.55)) : hsl(h, 0.2, 0.06), ala: hsl(h + r.range(-0.12, 0.12), Math.min(1, s * 1.2), clamp(l * 1.5, 0.14, 0.6)), ojo: new THREE.Color(0.012, 0.010, 0.02), luz: luz.clone(), luz2: luz2.clone(),
  };
}

/** Fichas de especie: cuerpo, tamaño, velocidades y costumbres. */
const CRIA = {
  pastadores(r, P, k) {
    if (P.estilo === 'pixel') return { nombre: ['Bloquino', 'Cubeja'][k % 2], plan: 'tierra', hacer: (M, q, C, d) => bichoBloques(M, q, C, d, { u: 0.17, pata: k ? 2 : 3, lana: k % 2, cuernos: !(k % 2) }), alto: 1.3, largo: 1.6, radio: 0.6, grupos: 3, n: [3, 6], v: [1.1, 5.5], miedo: 8, paso: 1.0, bl: true };
    const forma = r.weighted([['vela', 1.1], ['cuello', 1.3], ['cornudo', 1.4], ['acorazado', 1], ['trompudo', 0.8], ['hexa', 1.1], ['musgoso', P.flora.densidad > 0.5 ? 0.9 : 0], ['cristalino', P.arq === 'cristal' ? 3 : 0.15]]);
    const chico = k % 2 === 1, e = chico ? r.range(0.5, 0.8) : r.range(1.15, 2.1), pares = forma === 'hexa' ? 3 : r.chance(0.12) ? 3 : 2;
    const g = { L: r.range(1.5, 2.1), R: r.range(0.36, 0.5), H: r.range(0.85, 1.25) * (forma === 'acorazado' ? 0.62 : 1), ancho: r.range(0.02, 0.22), joroba: r.chance(0.35) ? r.range(0.3, 0.7) : 0, cuesta: r.range(-0.12, 0.35), cuello: r.range(0.6, 1.0), angC: r.range(0.45, 0.95), curva: r.range(0.35, 0.75), cab: r.range(0.30, 0.42), hocico: r.range(0.9, 1.5), morro: r.pick(['recto', 'ancho', 'pico', 'recto']), ojos: r.weighted([[1, 3], [2, 1.2], [3, 0.4]]), ojoTam: r.range(0.8, 1.25), pares, gros: r.range(0.24, 0.36), rodilla: r.range(0.45, 0.58), zancada: 0.42, abre: r.range(0, 0.12), cola: r.range(0.5, 1.3), colaCae: r.range(0.2, 0.8), colaR: r.range(0.18, 0.42), colaFin: r.pick(['mechon', null, 'maza', 'farol']), pie: r.pick(['casco', 'casco', 'garra']), orejas: r.chance(0.6) ? r.range(0.6, 1.3) : 0, lunares: r.chance(0.2 + P.biolum * 0.6), perfil: [0.9, r.range(0.9, 1.1), r.range(0.95, 1.15), r.range(1.0, 1.15), 0.98] };
    if (forma === 'vela') { g.dorso = 'vela'; g.dorsoAlto = r.range(1.6, 2.8); } if (forma === 'cuello') { g.cuello = r.range(1.6, 2.6); g.angC = r.range(1.0, 1.3); g.curva = r.range(0.45, 0.7); g.cab *= 0.86; g.H *= 1.25; } if (forma === 'cornudo') g.cuernos = { n: r.chance(0.25) ? 2 : 1, largo: r.range(1.6, 3.4), vuelta: r.range(0.2, 2.4), abre: r.range(0.3, 0.9), atras: r.range(-0.4, 1), grosor: r.range(0.8, 1.4), ramas: r.chance(0.4), luz: r.chance(0.4) };
    if (forma === 'acorazado') { g.dorso = 'placas'; g.dorsoAlto = r.range(1.2, 2.0); g.ancho = r.range(0.25, 0.5); g.R *= 1.15; g.colaFin = 'maza'; g.gros *= 1.25; } if (forma === 'trompudo') { g.trompa = r.range(0.9, 1.6); g.morro = 'trompa'; g.orejas = r.range(1.2, 2.2); g.R *= 1.2; g.gros *= 1.35; } if (forma === 'hexa') { g.L *= 1.25; g.antenas = r.chance(0.6); g.dorso = r.pick([null, 'puas', 'vela']); g.dorsoAlto = r.range(0.7, 1.3); } if (forma === 'musgoso') g.dorso = 'musgo'; if (forma === 'cristalino') { g.dorso = 'cristales'; g.dorsoAlto = r.range(1.1, 1.9); }
    if (!g.cuernos && !g.dorso && r.chance(0.5)) g.cuernos = { n: 1, largo: r.range(0.7, 1.5), vuelta: r.range(0.1, 1.2), abre: r.range(0.1, 0.5), atras: r.range(-0.3, 0.8), grosor: 1.1 };
    const n = { vela: ['Velero de pradera', 'Dorsovela'], cuello: ['Cuellilargo', 'Oteador'], cornudo: ['Cornalunas', 'Astado errante'], acorazado: ['Lomoescudo', 'Placoide'], trompudo: ['Trompavaga', 'Sorbellanos'], hexa: ['Sexápodo', 'Seiscascos'], musgoso: ['Portamusgo', 'Loma andante'], cristalino: ['Lomocristal', 'Drusero'] }[forma][k % 2];
    return { nombre: n, plan: 'tierra', hacer: (M, q, C, d) => bestia(M, q, C, d, g), esc: e, alto: (g.H + g.R * 2 + (forma === 'cuello' ? g.cuello * 0.9 : 0.2)) * e, largo: g.L * e, radio: Math.max(g.R * 1.4, g.L * 0.42) * e, grupos: chico ? 3 : 2, n: chico ? [4, 7] : [2, 5], v: [r.range(0.7, 1.1) * Math.sqrt(e), r.range(5.5, 8.5) * (chico ? 1.1 : 1) * Math.sqrt(e)], miedo: chico ? 11 : 7, curioso: r.chance(0.45), paso: 4 * g.H * Math.sin(0.42) * e, pasta: true };
  },
  gigantes(r, P, k) {
    const g = { L: r.range(2.6, 3.4), R: r.range(0.62, 0.86), H: r.range(4.6, 6.6), ancho: 0.12, joroba: r.range(0, 0.7), cuesta: r.range(0, 0.35), cuello: r.range(2.4, 4.2), angC: r.range(0.75, 1.15), curva: r.range(0.45, 0.8), cab: r.range(0.42, 0.58), hocico: r.range(1.1, 1.7), morro: r.pick(['recto', 'trompa']), trompa: r.chance(0.5) ? r.range(1.5, 3) : 0, ojos: 2, ojoLuz: true, pares: r.pick([2, 3, 3]), gros: r.range(0.17, 0.24), rodilla: r.range(0.5, 0.62), zancada: 0.24, abre: r.range(0.3, 0.9), cola: r.range(1.6, 3), colaCae: 0.5, colaFin: 'farol', pie: 'casco', dorso: r.pick(['musgo', 'vela', 'puas', 'cristales']), dorsoAlto: r.range(0.8, 1.6), lunares: true, orejas: 0 };
    const e = r.range(3.4, 6.2); return { nombre: ['Zancudo colosal', 'Caminante de nubes'][k % 2], plan: 'tierra', gigante: true, hacer: (M, q, C, d) => bestia(M, q, C, d, g), esc: e, alto: (g.H + g.R * 2 + g.cuello * 0.8) * e, largo: g.L * e, radio: g.L * 0.5 * e, grupos: 1, n: [2, 3], v: [e * 0.62, e * 0.7], miedo: 0, paso: 4 * g.H * Math.sin(0.24) * e, pasta: true };
  },
  reptantes(r, P, k) {
    const forma = P.estilo === 'pixel' ? 'cangrejo' : r.weighted([['ciempies', 1.2], ['cangrejo', 1.3], ['babosa', P.temperatura > 60 || P.temperatura < -60 ? 0.2 : 1.2], ['aguijon', 0.9], ['corredor', 1.0]]), e = r.range(0.7, 1.25);
    if (forma === 'babosa') { const g = { R: r.range(0.26, 0.4), largo: r.range(1.2, 1.9), concha: r.chance(0.55) ? r.range(1.5, 2.3) : 0 }; return { nombre: g.concha ? 'Caracol farero' : 'Babosa de penachos', plan: 'tierra', reptil: true, hacer: (M, q, C, d) => babosa(M, q, C, d, g), esc: e, alto: g.R * (g.concha ? 3.2 : 2.2) * e, largo: g.largo * e, radio: g.R * 1.2 * e, grupos: 2, n: [2, 4], v: [0.16, 0.4], miedo: 0, paso: 0.9 * e, brilla: 0.5 }; }
    const g = forma === 'ciempies' ? { seg: r.int(8, 13), R: r.range(0.16, 0.24), largo: r.range(1.6, 2.6), alto: r.range(0.9, 1.3), ancho: 1.15, perfil: [0.8, 1.05, 1, 0.9, 0.5], serpea: r.range(0.12, 0.24), pata: r.range(1.5, 2.4), antenas: r.range(2, 3.4), placa: true, luces: r.chance(0.3 + P.biolum * 0.7), ojos: 2 }
      : forma === 'cangrejo' ? { seg: 2, R: r.range(0.32, 0.5), largo: r.range(0.5, 0.75), alto: r.range(1.0, 1.7), ancho: r.range(1.3, 1.9), perfil: [0.9, 1], pata: r.range(1.8, 2.8), rodilla: r.range(0.45, 0.8), pinzas: r.range(0.9, 1.6), pedunculo: r.range(0.4, 0.9), ojos: 1, ojoTam: 1.5, placa: true, abanico: 1.7, luces: r.chance(0.5) }
        : forma === 'aguijon' ? { seg: 7, R: r.range(0.22, 0.34), largo: r.range(1.4, 2), alto: 1.0, ancho: 1.25, perfil: [0.9, 1.1, 0.95, 0.6, 0.35], arco: 0.2, aguijon: r.range(1.6, 2.6), pata: r.range(1.7, 2.3), patasA: 0.62, pinzas: r.range(1, 1.7), ojos: 3, ojoLuz: true, placa: true, abanico: 1.2 }
          : { seg: 3, R: r.range(0.24, 0.36), largo: r.range(0.8, 1.1), alto: r.range(1.6, 2.4), ancho: 1, perfil: [0.75, 0.9, 1.15], pata: r.range(2.2, 3.4), rodilla: r.range(0.8, 1.2), ojos: 3, ojoTam: 1.2, ojoLuz: r.chance(0.5), antenas: r.range(1, 2), luces: true, abanico: 1.8, gros: 0.7 };
    if (forma === 'cangrejo' && r.chance(0.4)) g.seg = 3, g.perfil = [0.8, 1, 0.8]; const rapido = forma === 'corredor';
    return { nombre: { ciempies: 'Milpatas de cinta', cangrejo: 'Cangrejo de tierra', aguijon: 'Aguijonero', corredor: 'Corredor de zancos' }[forma], plan: 'tierra', reptil: true, hacer: (M, q, C, d) => artropodo(M, q, C, d, g), esc: e, alto: g.R * (g.alto + 1 + (g.aguijon || 0) * 0.6) * e, largo: g.largo * e, radio: (g.R * g.ancho + g.R * g.pata * 0.5) * e, grupos: 3, n: rapido ? [3, 6] : [1, 4], v: rapido ? [1.4, 7] : [0.7, 4.2], miedo: rapido ? 9 : 5, curioso: r.chance(0.3), paso: 4 * g.R * g.pata * Math.sin(0.42) * e, aRatos: true, brilla: g.luces ? 0.4 : 0 };
  },
  voladores(r, P, k) {
    if (P.estilo === 'pixel') return { nombre: 'Cubipájaro', plan: 'aire', hacer: (M, q, C, d) => aveBloques(M, q, C, d, { u: 0.16 }), alto: 0.8, largo: 1, radio: 0.7, grupos: 2, n: [3, 5], v: [6, 9], bate: 2.4, planea: 0.4, cota: [10, 26], vuelta: [16, 40], bl: true };
    if (P.estilo === 'papel') return { nombre: 'Grulla de papel', plan: 'aire', hacer: (M, q, C, d) => grulla(M, q, C, d, { u: 0.5 }), alto: 1, largo: 1.6, radio: 1.2, grupos: 2, n: [3, 6], v: [5, 8], bate: 1.5, planea: 0.6, cota: [8, 30], vuelta: [18, 46], bl: true };
    const tipo = r.weighted([['ave', 1.7], ['manta', 1.1], ['dragon', 1], ['insecto', P.temperatura > 0 ? 0.8 : 0.1]]), chico = k % 2 === 1, e = tipo === 'insecto' ? r.range(0.5, 0.9) : chico ? r.range(0.7, 1.1) : r.range(1.5, 3.0);
    const g = tipo === 'manta' ? { tipo, env: r.range(1.3, 1.9), cuerpo: r.range(1.2, 1.7), gordo: 0.16, cuerda: r.range(1.2, 1.7), bate: r.range(0.3, 0.45), cola: r.range(0.9, 1.7), colaTipo: 'latigo', membrana: 0.25, flecha: 0.25, alaLuz: true, ojos: 1, ojoLuz: true }
      : tipo === 'insecto' ? { tipo, env: r.range(1.0, 1.4), cuerpo: 1.3, gordo: 0.12, cuerda: r.range(0.26, 0.4), bate: 0.5, alas: 2, cola: 0, membrana: 1, ojos: 1, ojoTam: 2, alaLuz: r.chance(0.5) }
        : tipo === 'dragon' ? { tipo, env: r.range(1.5, 2.1), cuerpo: r.range(1.3, 1.7), gordo: 0.14, cuerda: r.range(0.6, 0.9), bate: r.range(0.55, 0.75), alas: r.pick([1, 2]), cola: r.range(1, 1.7), colaTipo: r.pick(['cintas', 'latigo']), membrana: 0.9, punta: 1.7, codo: 0.2, pico: r.range(0.8, 1.6), cresta: true, ojos: 2, ojoLuz: r.chance(0.5), alaLuz: r.chance(0.4) }
          : { tipo, env: r.range(1.2, 1.9), cuerpo: r.range(0.9, 1.2), gordo: 0.17, cuerda: r.range(0.42, 0.66), bate: r.range(0.6, 0.85), cola: r.range(0.5, 1.3), colaTipo: r.pick(['abanico', 'cintas', 'abanico']), membrana: 0.35, flecha: r.range(0.05, 0.3), codo: r.range(0.08, 0.2), pico: r.range(0.8, 2.2), cresta: r.chance(0.4), ojos: 1 };
    return { nombre: { ave: ['Planeador de cresta', 'Pico errante'], manta: ['Manta de cielo', 'Raya del viento'], dragon: ['Dragoncillo', 'Alacinta'], insecto: ['Libélula vidriera', 'Zumbador'] }[tipo][k % 2], plan: 'aire', hacer: (M, q, C, d) => volador(M, q, C, d, g), esc: e, alto: 0.7 * e, largo: g.cuerpo * e, radio: g.env * 0.7 * e, grupos: 2, n: chico || tipo === 'insecto' ? [3, 6] : [2, 4], v: tipo === 'insecto' ? [4, 7] : [6.5 * Math.sqrt(e), 9.5 * Math.sqrt(e)], bate: tipo === 'insecto' ? 11 : (tipo === 'manta' ? 0.6 : 1.9) / Math.sqrt(e), planea: tipo === 'insecto' ? 0 : tipo === 'manta' ? 0 : r.range(0.45, 0.8), cota: tipo === 'insecto' ? [2.2, 7] : [12, 46], vuelta: tipo === 'insecto' ? [5, 14] : [18, 60], brilla: g.alaLuz ? 0.35 : 0 };
  },
  bandadas(r, P) {
    const papel = P.estilo === 'papel', bl = P.estilo === 'pixel', g = { tipo: 'ave', env: r.range(0.42, 0.6), cuerpo: 0.42, gordo: 0.18, cuerda: r.range(0.16, 0.24), bate: 0.85, cola: 0.5, colaTipo: 'abanico', membrana: 0.4, pico: 1, ojos: 1, flecha: 0.2 };
    return { nombre: papel ? 'Mil grullas' : r.pick(['Nubecilla', 'Murmuradores', 'Vencejos de sombra']), plan: 'bandada', hacer: (M, q, C, d) => (papel ? grulla(M, q, C, d, { u: 0.24 }) : bl ? aveBloques(M, q, C, d, { u: 0.09 }) : volador(M, q, C, Math.max(1, d), g)), esc: 1, alto: 0.4, largo: 0.6, radio: 0.4, grupos: 1, n: [70, 90], v: [9, 15], bate: 5, planea: 0.3, cota: [14, 46], bl: papel || bl };
  },
  flotantes(r, P, k) {
    const g = { forma: r.pick(['globo', 'seta', 'globo', 'disco']), alto: r.range(0.9, 1.5), gajos: r.int(5, 9), onda: r.range(0.02, 0.07), fleco: 0, tent: r.int(5, 9), largo: r.range(1.6, 3.2), grosor: r.range(1, 1.8), brazos: r.chance(0.4) ? 3 : 0 }, e = k % 2 ? r.range(0.22, 0.4) : r.range(0.5, 1.0);
    return { nombre: { globo: 'Globo pastor', seta: 'Sombrerillo flotante', disco: 'Platillo dormido' }[g.forma], plan: 'flota', mat: 'gel', hacer: (M, q, C, d) => medusa(M, q, C, d, g), esc: e, alto: (g.alto + g.largo * 0.8) * e, largo: 2 * e, radio: 1.1 * e, grupos: 2, n: [3, 7], v: [0.5, 1.1], pulso: r.range(0.22, 0.4) / Math.sqrt(e), cota: [g.largo * e + 0.7, g.largo * e + 6], brilla: 0.9 };
  },
  medusas(r, P) {
    const g = { forma: r.pick(['campana', 'seta', 'campana']), alto: r.range(0.7, 1.2), gajos: r.int(6, 12), onda: 0.03, fleco: r.range(0.08, 0.2), tent: r.int(9, 16), largo: r.range(3, 5.5), grosor: r.range(0.8, 1.4), brazos: r.int(3, 5) }, e = r.range(1.7, 3.6);
    return { nombre: 'Medusa celeste', plan: 'flota', mat: 'gel', hacer: (M, q, C, d) => medusa(M, q, C, d, g), esc: e, alto: (g.alto + g.largo * 0.7) * e, largo: 2 * e, radio: 1.1 * e, grupos: 2, n: [3, 5], v: [0.8, 1.6], pulso: r.range(0.14, 0.24), cota: [g.largo * e * 0.9 + 4, g.largo * e * 0.9 + 34], brilla: 1.2 };
  },
  marinos(r, P) {
    const g = { largo: r.range(13, 24), gordo: r.range(0.10, 0.14), dorsales: r.int(1, 3), aleta: r.range(0.7, 1.5), cuerno: r.chance(0.4) }; return { nombre: r.pick(['Leviatán de bruma', 'Ballena de cristal', 'Lomo de tormenta']), plan: 'mar', hacer: (M, q, C, d) => leviatan(M, q, C, d, g), esc: 1, alto: g.largo * g.gordo * 2.4, largo: g.largo, radio: g.largo * 0.3, grupos: 1, n: [2, 3], v: [4.5, 6.5], paso: g.largo * 0.55, brilla: 0.3 };
  },
};

const GLSL_BICHO = /* glsl */`
attribute vec4 aDat; attribute vec4 aA; attribute vec4 aB; attribute vec4 iA; attribute vec4 iB;
varying vec4 vSpDat; varying vec3 vSpLoc; varying vec3 vSpLN; varying vec4 vSpI;
uniform float uBrinco;
void spGira(inout vec2 p,float a){ float c=cos(a),s=sin(a); p=vec2(p.x*c-p.y*s,p.x*s+p.y*c); }
void spViva(inout vec3 p,inout vec3 n){
  float T2=6.2831853,ti=aB.x,am=iA.y,f0=iA.x*T2,fa=(iA.x+aB.y)*T2,se=iA.w*40.0;
  if(ti<0.5){ p.xy*=1.0+0.012*sin(uT*1.7+se); }
  else if(ti<1.5){
    float k=-aB.z*(0.06+1.15*max(0.0,cos(fa)))*min(am,1.2); vec2 q=p.yz-aA.zw; spGira(q,k); p.yz=q+aA.zw; q=n.yz; spGira(q,k); n.yz=q;
    float h=sin(fa)*aB.w*am; q=p.yz-aA.xy; spGira(q,h); p.yz=q+aA.xy; q=n.yz; spGira(q,h); n.yz=q;
  }else if(ti<2.5){
    float sd=sign(position.x),A=aB.w*(0.10+0.90*am),f=(sin(fa)*A+0.10*(1.0-am))*sd,g=(sin(fa-1.25)*A*0.8-0.10*(1.0-am))*sd*aB.z; vec2 b=vec2(aA.z*sd,aA.w),q=p.xy-b; spGira(q,g); p.xy=q+b; q=n.xy; spGira(q,g); n.xy=q;
    b=vec2(aA.x*sd,aA.y); q=p.xy-b; spGira(q,f); p.xy=q+b; q=n.xy; spGira(q,f); n.xy=q;
  }else if(ti<3.5){ p.x+=(sin(uT*aA.x+se-aB.y)*0.6+sin(f0*aA.y-aB.y)*am*0.8)*aB.z*aB.w; }
  else if(ti<4.5){ float w=aB.z*(0.35+0.65*aB.z)*aB.w; p.x+=sin(uT*0.9+se+aB.y+aB.z*4.2)*w; p.z+=cos(uT*0.75+se*0.7+aB.y*1.7+aB.z*3.6)*w; p.y+=sin(f0-1.0-aB.z*2.0)*0.07; p.xz*=1.0-0.12*(0.5+0.5*sin(f0-0.7)); }
  else if(ti<5.5){ float c=pow(0.5+0.5*sin(f0),1.7); p.xz*=1.0-aB.w*c*aB.z; p.y+=c*0.10*(1.0-aB.z*0.5); }
  else if(ti<6.5){
    float a=-(iA.z*aB.w+0.035*sin(uT*0.9+se)+0.05*sin(f0*2.0)*am)*aB.z; vec2 q=p.yz-aA.xy; spGira(q,a); p.yz=q+aA.xy; q=n.yz; spGira(q,a); n.yz=q;
    float y=-iB.z*aB.z; q=vec2(p.x,p.z-aA.y); spGira(q,y); p.x=q.x; p.z=q.y+aA.y; q=n.xz; spGira(q,y); n.xz=q;
  }else if(ti<7.5){ p.y+=sin(f0-aB.y)*aB.z*aB.w*(0.35+0.65*min(am,1.0)); }
  else if(ti<8.5){ float sd=sign(position.x),a=-sin(fa)*aB.w*am*sd; vec2 b=vec2(aA.x*sd,aA.y),q=p.xz-b; spGira(q,a); p.xz=q+b; p.y+=max(0.0,cos(fa))*aB.z*aA.z*min(am,1.0); }
  else{ float w=aB.z*aB.z; p.y+=(sin(fa-abs(p.x)*aA.x)*(0.25+0.75*am)+0.12)*w*aB.w; }
  if(ti<0.5||(ti>2.5&&ti<3.5)||(ti>5.5&&ti<6.5))p.y+=uBrinco*min(am,1.3)*(0.5-0.5*cos(f0*2.0));
}
`;
const BICHO_NORMAL = 'vec3 objectNormal=vec3(normal);vec3 spP=vec3(position);spViva(spP,objectNormal);\n#ifdef USE_TANGENT\nvec3 objectTangent=vec3(tangent.xyz);\n#endif\n';
const BICHO_INICIO = 'vec3 transformed=spP;vSpDat=aDat;vSpLoc=position;vSpLN=normal;vSpI=vec4(iA.w,iB.x,iB.y,0.0);';

function crearFauna(P, U, campo, Q, flora) {
  if (!P.fauna.tipos.length || P.fauna.vida < 0.03 || Q.fauna <= 0) return null;
  const grupo = new THREE.Group(); grupo.name = 'sp-fauna'; const rng = makeRng(P.seed, 'fauna'), vida = clamp(P.fauna.vida, 0.2, 1.15), nubes = P.arq === 'nubes', especies = [], grupos = [], basura = [], agua = campo.liquido && (campo.liquido.tipo === 'agua' || campo.liquido.tipo === 'exotico');
  const plano = P.estilo === 'pixel' || P.estilo === 'papel' || P.estilo === 'diamante'; let kEsp = 0;
  const texSuelo = (x, z) => campo.altura(x, z);

  /* --- especies del planeta --- */
  const cuantas = { pastadores: vida > 0.5 ? 2 : 1, reptantes: vida > 0.55 ? 2 : 1, voladores: vida > 0.6 ? 2 : 1, bandadas: 1, flotantes: vida > 0.7 ? 2 : 1, medusas: 1, gigantes: 1, marinos: 1 };
  for (const t of P.fauna.tipos) {
    if (!CRIA[t] || (nubes && (t === 'pastadores' || t === 'reptantes' || t === 'gigantes' || t === 'marinos')) || (t === 'marinos' && !agua)) continue;
    for (let k = 0; k < cuantas[t]; k++) {
      const r = makeRng(P.seed, 'bicho-' + t + k), f = CRIA[t](r, P, k), C = pielDe(P, r, kEsp++); f.tipo = t; f.C = C; f.esc = f.esc || 1; f.i = especies.length;
      f.latin = makeWord(makeRng(P.seed, 'latin-' + t + k), 2, 3) + ' ' + rng.pick(EPITETOS_BICHO); f.clase = { tierra: f.gigante ? 'Coloso' : f.reptil ? 'Reptante' : 'Herbívoro', aire: 'Volador', bandada: 'Bandada', flota: 'Flotante', mar: 'Leviatán' }[f.plan];
      if (especies.some((o) => o.nombre === f.nombre)) f.nombre += ' ' + ['menor', 'pálido', 'del crepúsculo', 'errante'][especies.length % 4];
      especies.push(f);
    }
  }
  if (!especies.length) return null;

  /* --- materiales: el mismo programa, con los colores de cada especie --- */
  const suelo = P.pal.tierra[1].clone().multiplyScalar(0.35);
  function material(e, r) {
    const gel = e.mat === 'gel', C = e.C, pl = plano || e.bl; const u = { uBrinco: { value: e.plan === 'tierra' && !e.reptil ? 0.035 : 0 }, uPat: { value: new THREE.Vector4(r.int(0, 3), r.range(0.35, 0.9) / Math.sqrt(e.esc) * (e.gigante || e.plan === 'mar' ? 0.5 : 1), pl ? 0 : r.range(0.6, 1), r.chance(0.3 + P.biolum * 0.5) ? r.range(0.5, 1) : 0) }, uColB: { value: C.dibujo }, uColL: { value: C.luz }, uSueloRef: { value: suelo } };
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: C.metal ? 0.36 : gel ? 0.3 : 0.74, metalness: C.metal ? 0.7 : 0, side: THREE.DoubleSide, flatShading: !!pl, transparent: gel, depthWrite: !gel });
    parchear(m, U, 'bicho' + (gel ? 'g' : '') + (pl ? 'p' : ''), { uniforms: u, vertPars: GLSL_BICHO, vertNormal: BICHO_NORMAL, vertBegin: BICHO_INICIO, fragPars: 'varying vec4 vSpDat;varying vec3 vSpLoc;varying vec3 vSpLN;varying vec4 vSpI;uniform vec4 uPat;uniform vec3 uColB;uniform vec3 uColL;uniform vec3 uSunCol;float spDib;\n' + GLSL_ESPEJO,
      color: /* glsl */`
        { float lom=smoothstep(-0.35,0.45,vSpLN.y); vec2 pu=(abs(vSpLN.x)>0.6?vSpLoc.zy:vSpLoc.zx)*uPat.y*0.5+vSpI.x*7.3; vec4 pt=texture2D(uTexN,pu); float m=0.0;
          if(uPat.x<0.5)m=smoothstep(0.50,0.58,pt.g); else if(uPat.x<1.5)m=smoothstep(0.1,0.45,sin(vSpLoc.z*uPat.y*26.0+pt.r*8.0)); else if(uPat.x<2.5)m=smoothstep(0.15,0.6,pt.b); else m=smoothstep(0.46,0.58,pt.r);
          spDib=m*vSpDat.x*lom*uPat.z; diffuseColor.rgb=mix(diffuseColor.rgb,uColB,spDib); diffuseColor.rgb*=(0.80+0.40*pt.a)*(0.82+0.36*vSpI.y); }`,
      rough: 'roughnessFactor=mix(roughnessFactor,0.07,step(0.9,vSpDat.w));',
      emis: 'totalEmissiveRadiance+=vColor*vSpDat.y*(0.22+1.5*uNight+vSpI.z)*(0.8+0.2*sin(uT*1.4+vSpI.x*30.0+vSpLoc.z))+uColL*spDib*uPat.w*(uNight*0.55+vSpI.z*0.4)*(0.55+0.45*sin(uT*1.1+vSpLoc.z*2.5+vSpI.x*20.0));',
      luz: /* glsl */`
        #if NUM_DIR_LIGHTS > 0
        { float spTr=max(dot(-normal,directLight.direction),0.0)*0.6+pow(max(dot(-geometryViewDir,directLight.direction),0.0),4.0)*0.7; reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*spTr*vSpDat.z*RECIPROCAL_PI*1.2*spSo; }
        #endif`,
      final: gel ? /* glsl */`
        { vec3 gN=inverseTransformDirection(normal,viewMatrix),gV=normalize(vSpWorld-cameraPosition); float ri=pow(clamp(1.0-abs(dot(gN,gV)),0.0,1.0),1.5);
          outgoingLight+=vColor*(0.10+ri*0.9)*(0.16+0.9*uNight+vSpI.z*0.6)+spEspejo(gV,gN,0.2)*ri*0.35; diffuseColor.a=clamp(0.30+0.62*ri+vSpDat.y*0.45,0.0,1.0); }`
        : 'if(vSpDat.w>0.9){ vec3 gN=inverseTransformDirection(normal,viewMatrix),gV=normalize(vSpWorld-cameraPosition); outgoingLight+=spEspejo(gV,gN,0.05)*0.35; }' + (C.metal ? '\n{ vec3 gN=inverseTransformDirection(normal,viewMatrix),gV=normalize(vSpWorld-cameraPosition); outgoingLight+=spEspejo(gV,gN,0.3)*diffuseColor.rgb*0.7; }' : '') });
    m.customProgramCacheKey = () => 'sp-bicho' + (gel ? 'g' : '') + (pl ? 'p' : '') + (C.metal ? 'm' : ''); basura.push(m);
    let prof = null; if (!gel) { prof = profundidad(U, 'bicho', { uniforms: { uBrinco: u.uBrinco }, vertPars: GLSL_BICHO, vertBegin: 'vec3 objectNormal=vec3(normal);vec3 spP=vec3(position);spViva(spP,objectNormal);vec3 transformed=spP;vSpDat=aDat;vSpLoc=position;vSpLN=normal;vSpI=vec4(0.0);' }); prof.side = THREE.DoubleSide; basura.push(prof); }
    return { m, prof };
  }

  /* --- población --- */
  const K = vida * Q.fauna; const sello = (x) => fract(Math.sin(x * 127.1) * 43758.5453);
  for (const e of especies) {
    const r = makeRng(P.seed, 'pob-' + e.i); const nG = Math.max(1, Math.round(e.grupos * lerp(0.6, 1, K))); e.gs = []; let total = 0;
    for (let g = 0; g < nG; g++) { const n = Math.max(e.plan === 'bandada' ? 18 : 1, Math.round(r.int(e.n[0], e.n[1]) * (e.gigante || e.plan === 'mar' ? 1 : lerp(0.55, 1, K)))); const G = { e, m: [], x: 0, z: 0, y: 0, tx: 0, tz: 0, modo: 'dormido', reloj: r() * 2, voz: 4 + r() * 20, ang: r() * TAU, sal: r() };
      for (let i = 0; i < n; i++) G.m.push({ g: G, e, x: 0, y: -1e4, z: 0, yaw: r() * TAU, v: 0, vy: 0, esc: e.esc * (i === 0 || e.gigante ? 1 : r.range(0.72, 1.08)) * (e.plan === 'tierra' && !e.reptil && n > 3 && i === n - 1 ? 0.55 : 1), fase: r(), amp: 0, cab: 0, cabO: 0, gir: 0, girO: 0, cabeceo: 0, alabeo: 0, sem: r(), tono: r(), luz: 0, modo: 'pastar', reloj: r() * 6, tx: 0, tz: 0, sonda: r() * 0.3, desvio: 0, tDesvio: 0, a: r() * TAU, rad: r(), cota: r(), sent: r.chance(0.5) ? 1 : -1, bate: 1, vx: 0, vz: 0 }); total += n; e.gs.push(G); grupos.push(G); }
    e.total = total; const mt = material(e, r); e.mat3 = mt.m; const nd = e.plan === 'bandada' ? 1 : 2; e.lod = [];
    for (let d = 0; d < nd; d++) {
      const M = new Criatura(); e.hacer(M, makeRng(P.seed, 'cuerpo-' + e.i), e.C, d ? (e.gigante || e.plan === 'mar' ? 1 : 2) : 0); const geo = M.geo(); const iA = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4), iB = new THREE.InstancedBufferAttribute(new Float32Array(total * 4), 4); iA.setUsage(THREE.DynamicDrawUsage); iB.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iA', iA); geo.setAttribute('iB', iB);
      const mesh = new THREE.InstancedMesh(geo, mt.m, total); mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.count = 0; mesh.visible = false; mesh.matrixAutoUpdate = false; mesh.castShadow = Q.sombras > 0 && !!mt.prof && d === 0; mesh.receiveShadow = !e.mat; if (mt.prof) mesh.customDepthMaterial = mt.prof; if (e.mat === 'gel') mesh.renderOrder = 4;
      grupo.add(mesh); basura.push(geo); e.lod.push({ mesh, iA, iB, geo, n: 0 });
    }
  }

  /* --- sitio para cada grupo --- */
  const jug = { x: 0, y: 0, z: 0, dx: 0, dz: -1, corre: false, vuela: false };
  function pisable(e, x, z) { // ¿puede estar aquí un animal de tierra?
    if (Math.hypot(x, z) < campo.pad.r + 5 + e.radio) return false; const h = campo.altura(x, z); if (campo.liquido && h < (campo.liquido.tipo === 'hielo' ? -1e9 : campo.liquido.tipo === 'lava' ? 2.2 : e.gigante ? -e.alto * 0.12 : 0.35)) return false; const q = e.gigante ? 8 : 2.2; return Math.hypot(campo.altura(x + q, z) - h, campo.altura(x, z + q) - h) / q < (e.gigante ? 0.55 : e.reptil ? 0.85 : 0.5) || !!P.estilo;
  }
  function colocar(G, lejos) { // busca un sitio alrededor del jugador, mejor delante y sin que se vea aparecer
    const e = G.e, r0 = e.gigante ? 190 : e.plan === 'mar' ? 70 : e.plan === 'bandada' ? 60 : lejos ? 85 : 26, r1 = e.gigante ? 460 : e.plan === 'mar' ? 330 : e.plan === 'tierra' ? (lejos ? 150 : e.reptil ? 60 : 95) : 120;
    for (let k = 0; k < 14; k++) {
      const a = Math.atan2(jug.dx, jug.dz) + (lejos ? (Math.random() - 0.5) * 4.6 : (Math.random() - 0.5) * TAU), d = lerp(r0, r1, Math.random()), x = jug.x + Math.sin(a) * d, z = jug.z + Math.cos(a) * d;
      if (e.plan === 'tierra') { if (!pisable(e, x, z)) continue; } else if (e.plan === 'mar') { if (campo.altura(x, z) > -7 || campo.altura(x + 22, z) > -5 || campo.altura(x, z + 22) > -5 || campo.altura(x - 22, z) > -5 || campo.altura(x, z - 22) > -5) continue; }
      G.x = G.tx = x; G.z = G.tz = z; G.modo = 'pacer'; G.reloj = 8 + Math.random() * 20; const h = nubes ? -30 : Math.max(campo.altura(x, z), agua ? 0 : -1e9); G.y = h; G.ang = Math.random() * TAU;
      for (const i of G.m) {
        const ab = e.plan === 'tierra' ? (e.radio * 2.4 + 1) * Math.sqrt(G.m.length) : e.plan === 'flota' ? 5 + e.radio * 4 : e.plan === 'mar' ? 26 : 8, b = Math.random() * TAU, q = Math.sqrt(Math.random()) * ab; i.x = x + Math.cos(b) * q; i.z = z + Math.sin(b) * q; i.tx = i.x; i.tz = i.z; i.v = 0; i.nuevo = true; i.reloj = Math.random() * 5; i.modo = 'pastar';
        if (e.plan === 'tierra') { if (!pisable(e, i.x, i.z)) { i.x = x + (Math.random() - 0.5) * 2; i.z = z + (Math.random() - 0.5) * 2; } i.y = texSuelo(i.x, i.z); } else if (e.plan === 'mar') i.y = -3 - Math.random() * 3; else if (e.plan === 'flota') i.y = h + lerp(e.cota[0], e.cota[1], i.cota); else if (e.plan === 'aire') i.rad = lerp(e.vuelta[0], e.vuelta[1], Math.random()); else { i.y = h + 25 + Math.random() * 8; i.vx = Math.cos(G.ang) * 10 + (Math.random() - 0.5) * 4; i.vz = Math.sin(G.ang) * 10 + (Math.random() - 0.5) * 4; i.vy = 0; }
      }
      return true;
    }
    G.modo = 'dormido'; G.reloj = 1.5 + Math.random() * 2; return false;
  }

  /* --- animales de tierra --- */
  function andarHacia(i, tx, tz, vmax, dt, cerca) {
    const e = i.e; let dx = tx - i.x, dz = tz - i.z; const d = Math.hypot(dx, dz);
    for (const o of i.g.m) if (o !== i) { const ax = i.x - o.x, az = i.z - o.z, R = e.radio * 1.5 * (i.esc + o.esc) / e.esc * 0.5 + 0.2, q = ax * ax + az * az; if (q < R * R && q > 1e-5) { const l = Math.sqrt(q); dx += ax / l * (R - l) * 5; dz += az / l * (R - l) * 5; } }
    if (i.g.modo === 'huir') { const jx = i.x - jug.x, jz = i.z - jug.z, l = Math.hypot(jx, jz) || 1, q = 7 + e.radio * 2; if (l < q) { dx += jx / l * (q - l) * 9; dz += jz / l * (q - l) * 9; } } // nunca por encima del jugador
    if (i.tDesvio > 0) { i.tDesvio -= dt; const c = Math.cos(i.desvio), s = Math.sin(i.desvio), x = dx * c - dz * s; dz = dx * s + dz * c; dx = x; }
    const giro = difAng(Math.atan2(-dx, -dz), i.yaw), gm = (e.gigante ? 0.22 : e.reptil ? 3.2 : 2.0) * (vmax > e.v[0] * 2 ? 1.7 : 1) * dt; const obj = d < (e.gigante ? 6 : 0.5) ? 0 : Math.min(vmax, d * 1.3) * (Math.abs(giro) > 1.1 ? 0.3 : 1); if (obj > 0 || i.v > 0.2) i.yaw += clamp(giro, -gm, gm);
    i.v = lerp(i.v, obj, damp(e.gigante ? 0.6 : vmax > e.v[0] * 2 ? 4 : 2.2, dt)); if (obj === 0 && i.v < 0.02) i.v = 0;
    if (i.v > 0) {
      i.sonda -= dt; if (i.sonda <= 0) { i.sonda = 0.22 + Math.random() * 0.15; const m = e.radio + 0.8 + i.v * 0.45, px = i.x - Math.sin(i.yaw) * m, pz = i.z - Math.cos(i.yaw) * m; let mal = !pisable(e, px, pz) || (P.estilo === 'pixel' && Math.abs(campo.altura(px, pz) - i.y) > 1.6); if (!mal && cerca && flora && !e.gigante) { flora.colisiones(px, pz, e.radio, obst); for (const c of obst) if (c.h > 0.5 && c.t !== 'disco' && Math.hypot(c.x - px, c.z - pz) < c.r + e.radio) { mal = true; break; } } if (mal) { if (i.tDesvio <= 0) i.desvio = (Math.random() < 0.5 ? -1 : 1) * (1.0 + Math.random() * 0.9); i.tDesvio = 0.9 + Math.random() * 0.8; if (++i.mal > 6) { i.tx = i.g.x; i.tz = i.g.z; i.mal = 0; i.desvio = (Math.random() < 0.5 ? -1 : 1) * 2.4; i.tDesvio = 2.4; } } else i.mal = 0; }
      const nx = i.x - Math.sin(i.yaw) * i.v * dt, nz = i.z - Math.cos(i.yaw) * i.v * dt; if (pisable(e, nx, nz) || !pisable(e, i.x, i.z)) { i.x = nx; i.z = nz; } else i.v *= 0.5;
    }
    i.fase += i.v * dt / (e.paso * i.esc / e.esc) * 1; i.amp = lerp(i.amp, i.v > 0.02 ? clamp(0.45 + 0.75 * i.v / Math.max(0.3, e.v[1] * 0.6), 0, 1.25) : 0, damp(7, dt));
  }
  function posar(i, dt, cerca) { // a ras de suelo e inclinado con la cuesta
    const e = i.e, s = Math.sin(i.yaw), c = Math.cos(i.yaw), l = e.largo * 0.4 * i.esc / e.esc; let h, p = 0, a = 0; const col = e.gigante ? texSuelo : campo.suelo;
    if (cerca || e.gigante) { const f = col(i.x - s * l, i.z - c * l), b = col(i.x + s * l, i.z + c * l); h = e.gigante ? texSuelo(i.x, i.z) : (f + b) / 2; p = Math.atan2(f - b, 2 * l); if (!e.gigante && cerca) { const w = e.radio * 0.6, r = col(i.x + c * w, i.z - s * w), q = col(i.x - c * w, i.z + s * w); a = Math.atan2(r - q, 2 * w); } } else h = texSuelo(i.x, i.z);
    if (e.gigante) { p *= 0.4; h -= 0.02 * e.alto; } if (campo.liquido?.tipo === 'hielo') h = Math.max(h, 0); const k = i.nuevo ? 1 : damp(9, dt); i.y = lerp(i.y, h, i.nuevo ? 1 : damp(16, dt)); i.cabeceo = lerp(i.cabeceo, clamp(p, -0.7, 0.7), k); i.alabeo = lerp(i.alabeo, clamp(a, -0.5, 0.5), k); i.nuevo = false;
  }
  const obst = [];
  function tierra(G, dt) {
    const e = G.e, dj = Math.hypot(jug.x - G.x, jug.z - G.z); G.reloj -= dt; const lejos = e.gigante ? 900 : 230; if (dj > lejos) { if (G.reloj < 0) colocar(G, true); if (dj > lejos * 1.6) return; }
    const susto = e.miedo * (jug.corre ? 1.7 : 1) * (jug.vuela ? 1.5 : 1); let cercaJ = 1e9; for (const i of G.m) cercaJ = Math.min(cercaJ, Math.hypot(i.x - jug.x, i.z - jug.z));
    if (e.miedo && cercaJ < susto && G.modo !== 'huir' && !(e.curioso && !jug.corre && G.modo === 'mirar' && cercaJ > 3.2)) {
      if (e.curioso && !jug.corre && !jug.vuela && G.modo !== 'mirar' && cercaJ > susto * 0.45) { G.modo = 'mirar'; G.reloj = 6 + Math.random() * 7; }
      else { let a = Math.atan2(G.x - jug.x, G.z - jug.z), ok = false; for (let k = 0; k < 7 && !ok; k++) { const b = a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5, d = 45 + Math.random() * 25; const x = G.x + Math.sin(b) * d, z = G.z + Math.cos(b) * d; if (pisable(e, x, z)) { G.tx = x; G.tz = z; ok = true; } } if (!ok) { G.tx = G.x + Math.sin(a) * 30; G.tz = G.z + Math.cos(a) * 30; } G.modo = 'huir'; G.reloj = 5 + Math.random() * 3; for (const i of G.m) i.reloj = Math.random() * 0.35; voz(G, 'susto'); }
    }
    if (G.reloj < 0) {
      if (G.modo === 'huir') { G.modo = 'pacer'; G.reloj = 9 + Math.random() * 12; } else if (G.modo === 'mirar') { G.modo = 'pacer'; G.reloj = 12 + Math.random() * 12; }
      else { G.modo = 'pacer'; G.reloj = e.gigante ? 30 + Math.random() * 30 : 14 + Math.random() * 22; for (let k = 0; k < 8; k++) { const a = e.gigante ? G.ang + (Math.random() - 0.5) * 1.6 : Math.random() * TAU, d = e.gigante ? 90 + Math.random() * 120 : 14 + Math.random() * 38, x = G.x + Math.sin(a) * d, z = G.z + Math.cos(a) * d; if (pisable(e, x, z) && Math.hypot(x - jug.x, z - jug.z) < (e.gigante ? 640 : 190)) { G.tx = x; G.tz = z; G.ang = a; break; } } }
    }
    let mx = 0, mz = 0; const ab = (e.radio * 2.2 + 1.2) * Math.sqrt(G.m.length);
    for (const i of G.m) {
      const d2 = Math.hypot(i.x - jug.x, i.z - jug.z), cerca = d2 < 70; i.reloj -= dt;
      if (G.modo === 'huir') { if (i.reloj < 0) { if (i.modo !== 'huir') { i.modo = 'huir'; const a = Math.random() * TAU, q = Math.random() * ab; i.tx = G.tx + Math.cos(a) * q; i.tz = G.tz + Math.sin(a) * q; } i.cabO = -0.12; i.girO = 0; andarHacia(i, i.tx, i.tz, e.v[1], dt, cerca); } else { i.cabO = -0.15; andarHacia(i, i.x, i.z, 0, dt, cerca); } }
      else if (G.modo === 'mirar') { // curiosos: levantan la cabeza y se acercan un poco
        i.cabO = -0.1; i.girO = clamp(difAng(Math.atan2(-(jug.x - i.x), -(jug.z - i.z)), i.yaw), -1.1, 1.1); const quiere = d2 > 6.5 && i === G.m[0]; andarHacia(i, quiere ? jug.x : i.x, quiere ? jug.z : i.z, e.v[0] * 0.8, dt, cerca); if (!quiere && Math.abs(i.girO) > 0.9) i.yaw += Math.sign(i.girO) * dt * 0.9;
      } else {
        if (i.reloj < 0) { if (i.modo === 'pastar' || i.modo === 'huir') { i.modo = 'andar'; const a = Math.random() * TAU, q = Math.sqrt(Math.random()) * ab; i.tx = G.tx + Math.cos(a) * q; i.tz = G.tz + Math.sin(a) * q; i.reloj = 6 + Math.random() * 9; } else { i.modo = 'pastar'; i.reloj = (e.aRatos ? 1 : 4) + Math.random() * (e.aRatos ? 4 : 11); i.come = Math.random() < 0.72; } }
        if (i.modo === 'andar') { i.cabO = 0.05; i.girO = 0; andarHacia(i, i.tx, i.tz, e.v[0] * (e.aRatos ? 1.8 : 1), dt, cerca); if (Math.hypot(i.tx - i.x, i.tz - i.z) < (e.gigante ? 8 : 0.8)) i.reloj = Math.min(i.reloj, 0); }
        else { i.cabO = e.pasta && i.come ? 1 : 0; i.girO = i.come ? 0.22 * Math.sin(U.uT.value * 0.7 + i.sem * 30) : 0.7 * Math.sin(U.uT.value * 0.35 + i.sem * 50); andarHacia(i, i.x, i.z, 0, dt, cerca); }
      }
      i.cab = lerp(i.cab, i.cabO, damp(e.gigante ? 0.7 : i.cabO < i.cab ? 4 : 1.8, dt)); i.gir = lerp(i.gir, i.girO, damp(3, dt)); posar(i, dt, cerca); mx += i.x; mz += i.z;
    }
    G.x = mx / G.m.length; G.z = mz / G.m.length;
  }

  /* --- aves y mantas: círculos en las térmicas --- */
  function aire(G, dt) {
    const e = G.e; G.reloj -= dt; if (Math.hypot(jug.x - G.x, jug.z - G.z) > 260 || G.modo === 'dormido') { colocar(G, true); }
    if (G.reloj < 0) { G.reloj = 16 + Math.random() * 24; const a = Math.random() * TAU, d = Math.random() * (e.vuelta[0] < 10 ? 34 : 80); G.tx = jug.x + Math.cos(a) * d; G.tz = jug.z + Math.sin(a) * d; }
    G.x = lerp(G.x, G.tx, damp(0.06, dt)); G.z = lerp(G.z, G.tz, damp(0.06, dt)); const base = nubes ? 0 : Math.max(texSuelo(G.x, G.z), agua ? 0 : -1e9); G.y = lerp(G.y, base, damp(0.5, dt));
    for (const i of G.m) {
      const R = i.rad * (1 + 0.22 * Math.sin(U.uT.value * 0.13 + i.sem * 40)), v = lerp(e.v[0], e.v[1], i.cota); i.a += i.sent * v / Math.max(4, R) * dt; const y = G.y + lerp(e.cota[0], e.cota[1], i.cota) + Math.sin(U.uT.value * 0.21 + i.sem * 60) * (e.cota[1] - e.cota[0]) * 0.14, x = G.x + Math.cos(i.a) * R, z = G.z + Math.sin(i.a) * R * 0.8; const dx = x - i.x, dz = z - i.z, dy = y - i.y;
      if (i.y < -5e3) { i.x = x; i.y = y; i.z = z; continue; } if (dt > 0) { const yaw = Math.atan2(-dx, -dz), g = difAng(yaw, i.yaw); i.yaw += g * damp(6, dt); i.alabeo = lerp(i.alabeo, clamp(-g / dt * 0.55, -0.85, 0.85) || 0, damp(2.5, dt)); i.cabeceo = lerp(i.cabeceo, clamp(Math.atan2(dy, Math.hypot(dx, dz) || 1), -0.5, 0.6), damp(3, dt)); }
      i.x = x; i.z = z; i.y = y; i.reloj -= dt; if (i.reloj < 0) { i.bate = e.planea && Math.random() < e.planea ? 0.06 : 1; i.reloj = (i.bate < 0.5 ? 2.2 : 1.1) + Math.random() * 2.6; } i.amp = lerp(i.amp, i.bate, damp(4, dt)); i.fase += dt * e.bate * (0.35 + 0.65 * i.amp) * (0.9 + 0.2 * i.tono);
    }
  }

  /* --- bandadas: reglas de Reynolds alrededor de un punto que se pasea --- */
  function bandada(G, dt) {
    const e = G.e, m = G.m, n = m.length; if (Math.hypot(jug.x - G.x, jug.z - G.z) > 320 || G.modo === 'dormido') colocar(G, true); G.ang += dt * 0.11; const t = U.uT.value; G.tx = jug.x + Math.cos(G.ang + G.sal * 9) * (70 + 40 * Math.sin(t * 0.05)); G.tz = jug.z + Math.sin(G.ang * 1.3) * (80 + 35 * Math.sin(t * 0.041 + 2)); const sue = nubes ? 0 : Math.max(texSuelo(G.x, G.z), agua ? 0 : -1e9); G.y = lerp(G.y, sue, damp(0.6, dt)); const ty = G.y + lerp(e.cota[0], e.cota[1], 0.5 + 0.5 * Math.sin(t * 0.17 + G.sal * 7));
    let mx = 0, mz = 0; const paso = G.par = (G.par || 0) ^ 1;
    for (let a = 0; a < n; a++) {
      const i = m[a]; let ax = 0, ay = 0, az = 0;
      if ((a & 1) === paso) { let c = 0, sx = 0, sy = 0, sz = 0, vx = 0, vy = 0, vz = 0; for (let b = 0; b < n; b++) { if (a === b) continue; const o = m[b], dx = o.x - i.x, dy = o.y - i.y, dz = o.z - i.z, q = dx * dx + dy * dy + dz * dz; if (q > 64) continue; c++; sx += dx; sy += dy; sz += dz; vx += o.vx; vy += o.vy; vz += o.vz; if (q < 2.6) { const f = 5 / (q + 0.15); ax -= dx * f; ay -= dy * f; az -= dz * f; } } if (c) { ax += sx / c * 0.55 + (vx / c - i.vx) * 0.9; ay += sy / c * 0.55 + (vy / c - i.vy) * 0.9; az += sz / c * 0.55 + (vz / c - i.vz) * 0.9; } i.fx = ax; i.fy = ay; i.fz = az; } else { ax = i.fx || 0; ay = i.fy || 0; az = i.fz || 0; }
      const gx = G.tx - i.x, gy = ty - i.y, gz = G.tz - i.z, l = Math.hypot(gx, gy, gz) || 1; ax += gx / l * 3.4 + Math.sin(t * 0.9 + i.sem * 20) * 0.9; ay += gy / l * 3.0; az += gz / l * 3.4 + Math.cos(t * 0.8 + i.sem * 27) * 0.9; const hj = Math.hypot(i.x - jug.x, i.y - jug.y, i.z - jug.z); if (hj < 12) { ax += (i.x - jug.x) / hj * 14; ay += 9; az += (i.z - jug.z) / hj * 14; } if (i.y < G.y + 7) ay += (G.y + 7 - i.y) * 3;
      i.vx += ax * dt; i.vy += ay * dt; i.vz += az * dt; const v = Math.hypot(i.vx, i.vy, i.vz) || 1, vv = clamp(v, e.v[0], e.v[1]); i.vx *= vv / v; i.vy *= vv / v * 0.995; i.vz *= vv / v; i.x += i.vx * dt; i.y += i.vy * dt; i.z += i.vz * dt; const yaw = Math.atan2(-i.vx, -i.vz), g = difAng(yaw, i.yaw); i.yaw = yaw; i.alabeo = lerp(i.alabeo, clamp(-g / Math.max(dt, 0.004) * 0.35, -1, 1), damp(5, dt)); i.cabeceo = Math.asin(clamp(i.vy / vv, -0.8, 0.8)) * 0.8; i.amp = lerp(i.amp, i.vy > -0.8 ? 1 : 0.15, damp(5, dt)); i.fase += dt * e.bate * (0.85 + 0.3 * i.tono); mx += i.x; mz += i.z;
    }
    G.x = mx / n; G.z = mz / n;
  }

  /* --- globos y medusas: a la deriva, con pulsos --- */
  function flota(G, dt) {
    const e = G.e; G.reloj -= dt; const dj = Math.hypot(jug.x - G.x, jug.z - G.z); if (dj > 210 || G.modo === 'dormido') { if (G.modo !== 'dormido' || G.reloj < 0) colocar(G, true); if (G.modo === 'dormido') return; } if (G.reloj < 0) { G.reloj = 18 + Math.random() * 26; const a = Math.random() * TAU, d = 18 + Math.random() * 40; G.tx = G.x + Math.cos(a) * d + campo.viento.x * 8; G.tz = G.z + Math.sin(a) * d + campo.viento.z * 8; if (Math.hypot(G.tx, G.tz) < campo.pad.r + 10) { G.tx *= 2; G.tz *= 2; } }
    let mx = 0, mz = 0; const ab = 5 + e.radio * 4.5;
    for (const i of G.m) {
      const ox = Math.cos(i.a) * ab * (0.3 + i.cota), oz = Math.sin(i.a) * ab * (0.3 + i.sem); i.a += dt * 0.02 * i.sent; let dx = G.tx + ox - i.x, dz = G.tz + oz - i.z; const d = Math.hypot(dx, dz) || 1, empuje = Math.max(0, Math.sin(i.fase * TAU - 0.6)); let ax = dx / d * e.v[0] * Math.min(1, d / 6), az = dz / d * e.v[0] * Math.min(1, d / 6), ay; for (const o of G.m) if (o !== i) { const qx = i.x - o.x, qy = i.y - o.y, qz = i.z - o.z, q = Math.hypot(qx, qy, qz) || 1, R = e.radio * 3; if (q < R) { ax += qx / q * (R - q); az += qz / q * (R - q); } }
      const jx = i.x - jug.x, jz = i.z - jug.z, jd = Math.hypot(jx, jz) || 1, cj = smooth(9 + e.radio * 2, 3 + e.radio, Math.hypot(jd, (i.y - jug.y) * 0.6)); ax += jx / jd * cj * 1.6; az += jz / jd * cj * 1.6; i.luz = lerp(i.luz, cj, damp(1.5, dt)); if ((i.sonda -= dt) < 0) { i.sonda = 0.4 + Math.random() * 0.3; i.hs = nubes ? -14 : Math.max(texSuelo(i.x, i.z), agua ? 0 : -1e9); if (P.arq !== 'nubes' && P.flora.densidad > 0.3 && e.plan === 'flota') i.hs += 0; }
      const y = (i.hs ?? G.y) + lerp(e.cota[0], e.cota[1], i.cota) + Math.sin(U.uT.value * 0.23 + i.sem * 50) * 1.2 + cj * 2.5; ay = clamp((y - i.y) * 0.35, -1, 1.4) + empuje * 0.5 - 0.16; i.vx = lerp(i.vx, ax * (0.5 + empuje), damp(0.9, dt)); i.vz = lerp(i.vz, az * (0.5 + empuje), damp(0.9, dt)); i.vy = lerp(i.vy, ay, damp(1.4, dt)); i.x += i.vx * dt; i.y += i.vy * dt; i.z += i.vz * dt; i.fase += dt * e.pulso * (0.8 + 0.4 * i.tono + cj * 0.8); i.yaw += dt * 0.08 * i.sent; const c = Math.cos(i.yaw), s = Math.sin(i.yaw); i.cabeceo = lerp(i.cabeceo, clamp((i.vx * s + i.vz * c) * 0.22, -0.35, 0.35), damp(1.2, dt)); i.alabeo = lerp(i.alabeo, clamp(-(i.vx * c - i.vz * s) * 0.22, -0.35, 0.35), damp(1.2, dt)); mx += i.x; mz += i.z;
    }
    G.x = mx / G.m.length; G.z = mz / G.m.length;
  }

  /* --- leviatanes: nadan en aguas hondas, asoman el lomo y saltan --- */
  const salpica = agua && especies.some((e) => e.plan === 'mar') ? crearSalpicaduras(U, P) : null; if (salpica) grupo.add(salpica.grupo);
  function mar(G, dt) {
    const e = G.e; G.reloj -= dt; const dj = Math.hypot(jug.x - G.x, jug.z - G.z); if (dj > 480 || G.modo === 'dormido') { if (G.reloj < 0 || G.modo !== 'dormido') colocar(G, true); if (G.modo === 'dormido') { for (const i of G.m) i.y = -1e4; return; } }
    if (G.reloj < 0) { G.reloj = 9 + Math.random() * 14; const s = G.m[Math.floor(Math.random() * G.m.length)]; if (!s.salto && s.y > -9) { s.salto = { t: 0, vy: Math.sqrt(2 * 9.81 * P.gravedad * e.largo * lerp(0.30, 0.5, Math.random())), fase: 0 }; } }
    G.sonda = (G.sonda || 0) - dt; if (G.sonda < 0) { G.sonda = 0.5; const m = 46, px = G.x - Math.sin(G.ang) * m, pz = G.z - Math.cos(G.ang) * m; if (campo.altura(px, pz) > -6) { let mejor = null, hm = 1e9; for (let k = 0; k < 9; k++) { const a = G.ang + (k - 4) * 0.55, h = campo.altura(G.x - Math.sin(a) * m, G.z - Math.cos(a) * m) + Math.abs(k - 4) * 0.8; if (h < hm) { hm = h; mejor = a; } } G.rumbo = mejor; } else if (Math.random() < 0.06) G.rumbo = G.ang + (Math.random() - 0.5) * 1.4; } if (G.rumbo != null) G.ang += clamp(difAng(G.rumbo, G.ang), -0.22 * dt, 0.22 * dt); const v = e.v[0]; G.x -= Math.sin(G.ang) * v * dt; G.z -= Math.cos(G.ang) * v * dt; const g = 9.81 * P.gravedad;
    G.m.forEach((i, k) => {
      const lat = (k - (G.m.length - 1) / 2) * e.largo * 0.75, atr = Math.abs(k - (G.m.length - 1) / 2) * e.largo * 0.5, tx = G.x + Math.cos(G.ang) * lat + Math.sin(G.ang) * atr, tz = G.z - Math.sin(G.ang) * lat + Math.cos(G.ang) * atr;
      if (i.salto) { const s = i.salto; if (s.fase === 0) { s.t += dt; i.y -= dt * 3; i.cabeceo = lerp(i.cabeceo, 0.5, damp(1.5, dt)); if (s.t > 1.1) { s.fase = 1; s.v = s.vy; salpica?.soltar(i.x, i.z, e.largo * 0.55, U.uT.value); voz(G, 'salto', i); i.y = -e.largo * 0.16; } } else { s.v -= g * dt; i.y += s.v * dt; i.cabeceo = lerp(i.cabeceo, clamp(Math.atan2(s.v, v * 1.7), -1.1, 1.15), damp(5, dt)); i.alabeo += dt * 0.9 * i.sent; if (s.v < 0 && i.y < -e.largo * 0.10) { salpica?.soltar(i.x, i.z, e.largo * 0.95, U.uT.value); voz(G, 'caida', i); i.salto = null; } } const vv = v * (i.salto ? 1.7 : 1); i.x -= Math.sin(i.yaw) * vv * dt; i.z -= Math.cos(i.yaw) * vv * dt; i.fase += dt * 0.9; i.amp = 1; return; }
      const asoma = Math.sin(U.uT.value * 0.26 + i.sem * 30), y = lerp(-e.alto * 1.25, -e.alto * 0.12, smooth(-0.1, 0.85, asoma)); const yv = (y - i.y) * damp(0.8, dt); i.y += yv; i.cabeceo = lerp(i.cabeceo, clamp(yv / Math.max(dt, 0.004) * 0.10, -0.3, 0.3), damp(1.2, dt)); i.alabeo = lerp(i.alabeo, 0, damp(0.8, dt)); i.x = lerp(i.x, tx, damp(0.5, dt)); i.z = lerp(i.z, tz, damp(0.5, dt)); i.yaw += difAng(G.ang, i.yaw) * damp(0.9, dt); i.fase += dt * 0.32; i.amp = 0.7; if (asoma > 0.86 && !(i.soplo > U.uT.value)) { i.soplo = U.uT.value + 14; if (Math.random() < 0.7) { salpica?.soltar(i.x - Math.sin(i.yaw) * e.largo * 0.36, i.z - Math.cos(i.yaw) * e.largo * 0.36, 3.2, U.uT.value, true); voz(G, 'soplo', i); } }
    });
  }

  /* --- sonido, mirada y luces --- */
  let oir = null; const _o = { x: 0, y: 0, z: 0 };
  function voz(G, que, i = G.m[0]) { if (!oir || !i || i.y < -5e3) return; const d = Math.hypot(i.x - jug.x, i.y - jug.y, i.z - jug.z); if (d > (G.e.gigante || G.e.plan === 'mar' ? 700 : 130)) return; _o.x = i.x; _o.y = i.y + G.e.alto * 0.7; _o.z = i.z; oir(que, G.e, _o, d, G.sal); }
  const _m = new THREE.Matrix4(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion(), _p = V3(), _s = V3();
  const MOV = { tierra, aire, bandada, flota, mar }; let primera = true, seg = 0;
  function update(cam, dt, jugador, ec) {
    const pie = jugador?.modo === 'a-pie' && jugador.pos ? jugador.pos : cam, st = jugador?.st; jug.x = pie.x; jug.y = pie.y; jug.z = pie.z; if (st) { jug.dx = -Math.sin(st.yaw); jug.dz = -Math.cos(st.yaw); } jug.corre = !!st?.corriendo && jugador.modo === 'a-pie'; jug.vuela = (st?.propulsor || 0) > 0.3 || (jugador && jugador.modo !== 'a-pie'); if (jugador && jugador.modo !== 'a-pie' && jugador.modo !== 'desembarco') { jug.x = 0; jug.z = 0; jug.y = campo.pad.y; }
    if (primera) { primera = false; for (const G of grupos) colocar(G, false); }
    if (dt > 0) for (const G of grupos) { if (G.modo === 'dormido' && G.e.plan === 'tierra') { G.reloj -= dt; if (G.reloj < 0) colocar(G, true); continue; } MOV[G.e.plan](G, dt); if ((G.voz -= dt) < 0) { G.voz = (G.e.gigante ? 18 : 9) + Math.random() * 24; voz(G, 'llama', G.m[Math.floor(Math.random() * G.m.length)]); } }
    if (dt > 0) salpica?.update(cam);
    for (const e of especies) {
      for (const L of e.lod) L.n = 0; const lim = clamp(e.alto * 24, 24, 420) * lerp(0.6, 1, Q.fauna);
      for (const G of e.gs) { if (G.modo === 'dormido') continue; for (const i of G.m) {
        const d = Math.hypot(i.x - cam.x, i.y - cam.y, i.z - cam.z); if (i.y < -5e3) continue; const L = e.lod[e.lod.length > 1 && d > lim ? 1 : 0], n = L.n++; const c = i.nace == null ? (i.nace = 0) : (i.nace = Math.min(1, i.nace + dt * 0.8)), s = i.esc * (0.3 + 0.7 * easeOut(c));
        _e.set(i.cabeceo, i.yaw, i.alabeo); _m.compose(_p.set(i.x, i.y, i.z), _q.setFromEuler(_e), _s.set(s, s, s)); _m.toArray(L.mesh.instanceMatrix.array, n * 16); const a = L.iA.array, b = L.iB.array, k = n * 4; a[k] = i.fase % 1000; a[k + 1] = i.amp; a[k + 2] = i.cab; a[k + 3] = i.sem; b[k] = i.tono; b[k + 1] = i.luz; b[k + 2] = i.gir; b[k + 3] = 0;
      } }
      for (const L of e.lod) { L.mesh.count = L.n; L.mesh.visible = L.n > 0; if (L.n) { L.mesh.instanceMatrix.needsUpdate = true; L.iA.needsUpdate = true; L.iB.needsUpdate = true; } }
    }
  }
  const NOTAS = { pacer: 'Pasta tranquilo con los suyos', huir: 'Huye en manada', mirar: 'Te observa con curiosidad' };
  function mirar(ori, dir, alcance) {
    let mejor = null, nota = 1e9; for (const G of grupos) { if (G.modo === 'dormido') continue; const e = G.e, al = e.gigante || e.plan === 'mar' ? alcance * 7 : alcance; for (const i of G.m) { const k = i.esc / e.esc, hc = e.plan === 'tierra' ? e.alto * k * 0.5 : 0, dx = i.x - ori.x, dy = i.y + hc - ori.y, dz = i.z - ori.z, l = Math.hypot(dx, dy, dz) || 1; if (l > al) continue; const an = Math.acos(clamp((dx * dir.x + dy * dir.y + dz * dir.z) / l, -1, 1)), tam = Math.atan2(Math.max(e.alto, e.largo, 0.7) * k * 0.6, l) + (e.plan === 'aire' || e.plan === 'bandada' ? 0.03 : 0.012); if (an > tam) continue; const n = l * (0.5 + an / tam); if (n < nota) { nota = n; mejor = { e, x: i.x, y: i.y + hc, z: i.z, alto: Math.max(e.alto, e.largo * 0.6) * k, dist: l, nota: e.gigante ? 'Coloso apacible: no te ha visto' : e.plan === 'tierra' ? (e.reptil && G.modo === 'pacer' ? 'Rebusca entre las piedras' : NOTAS[G.modo] || NOTAS.pacer) : e.plan === 'flota' ? 'Se deja llevar por el viento' : e.plan === 'mar' ? 'Canta bajo el agua' : e.plan === 'bandada' ? `Bandada de ${G.m.length}` : 'Planea en las corrientes de aire' }; } } } return mejor;
  }
  function luces(cam, out) { for (const G of grupos) { const e = G.e; if (!e.brilla || e.plan === 'mar') continue; if (Math.hypot(G.x - cam.x, G.z - cam.z) > 60) continue; for (const i of G.m) { const h = e.plan === 'tierra' ? e.alto * 0.6 : 0, d = Math.hypot(i.x - cam.x, i.y - cam.y, i.z - cam.z); if (d > 30) continue; const k = e.brilla * (1 + i.luz); out.push({ f: k * Math.min(1.8, 0.4 + e.alto * 0.2) / (1 + d * d * 0.012), x: i.x, y: i.y + h, z: i.z, r: clamp(4 + e.alto * 1.2, 4, 18), k: k * 0.8, c: e.C.luz }); } } }
  return { grupo, especies, grupos, update, mirar, luces, set oir(f) { oir = f; }, get individuos() { return grupos.reduce((s, G) => s + (G.modo === 'dormido' ? 0 : G.m.length), 0); }, recolocar() { primera = true; }, material: basura, dispose() { for (const e of especies) for (const L of e.lod) L.mesh.dispose(); for (const b of basura) b.dispose(); salpica?.dispose(); } };
}

/* --- salpicaduras de los saltos: gotas balísticas en la GPU ---------- */
function crearSalpicaduras(U, P) {
  const grupo = new THREE.Group(), N = 220, geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); const s = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) s[i] = Math.random(); geo.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); geo.instanceCount = N;
  const lista = Array.from({ length: 4 }, () => {
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, uO: { value: new THREE.Vector4(0, -1e5, 0, 1) }, uT0: { value: -100 }, uG: { value: 9.81 * P.gravedad }, uFino: { value: 0 } },
      vertexShader: /* glsl */`attribute vec4 aS;uniform float uT,uT0,uG,uCurv,uFino;uniform vec4 uO;varying float vA;varying vec2 vQ;varying vec3 vSpWorld;
        void main(){ float t=uT-uT0,an=aS.x*6.2831853,ab=mix(0.55,0.10,uFino); float v=sqrt(uG*uO.w)*(0.45+0.75*aS.y); vec3 d=vec3(cos(an)*ab*(0.3+aS.z),1.0,sin(an)*ab*(0.3+aS.z)); vec3 p=uO.xyz+vec3(cos(an),0.0,sin(an))*uO.w*0.22*aS.z*(1.0-uFino)+d*v*t; p.y-=0.5*uG*t*t; float vida=2.2*v/uG; vA=step(0.0,t)*smoothstep(vida*1.05,vida*0.6,t)*smoothstep(-0.6,0.1,p.y);
          float ta=uO.w*(0.035+0.06*aS.w)*(0.5+t*0.9); vec4 mv=viewMatrix*vec4(p-vec3(0.0,dot(p.xz-cameraPosition.xz,p.xz-cameraPosition.xz)*uCurv,0.0),1.0); mv.xy+=position.xy*ta*step(0.001,vA); vQ=position.xy; vSpWorld=p; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: 'uniform float uT;uniform vec3 uSunCol;uniform float uDia;varying float vA;varying vec2 vQ;varying vec3 vSpWorld;\n' + GLSL_ATMO + 'void main(){ float r=length(vQ); float a=smoothstep(1.0,0.2,r)*vA*0.55; if(a<0.01)discard; vec3 c=uHorizon*0.9+uSunCol*0.22*uDia; gl_FragColor=vec4(spAtmo(c,vSpWorld),a); \n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' });
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 6; grupo.add(mesh); return { m, mesh };
  }); let k = 0;
  return { grupo, soltar(x, z, tam, t, fino) { const q = lista[k++ % lista.length]; q.m.uniforms.uO.value.set(x, 0, z, tam); q.m.uniforms.uT0.value = t; q.m.uniforms.uFino.value = fino ? 1 : 0; q.mesh.visible = true; }, update() { for (const q of lista) if (q.mesh.visible && U.uT.value - q.m.uniforms.uT0.value > 7) q.mesh.visible = false; }, dispose() { geo.dispose(); for (const q of lista) q.m.dispose(); } };
}

/* ---------------------------------------------------------------------
   La Libélula, la lanzadera de La Malkevnia (lore/01-nave.md): 6 m, dos
   asientos, cabina de burbuja partida en dos, cuatro alas translúcidas
   que en tierra hacen de sombrilla y cola violeta de siete segmentos que
   se encienden de uno en uno. Las medidas y el dibujo de las alas son los
   de la que cuelga bajo la panza en paseo-espacial/libelula.js.
   En metros, con el morro a −Z y el origen en el eje del fuselaje.
   --------------------------------------------------------------------- */
const LIB_EJE = 1.78; // altura del eje con las patas fuera

/** Un ala: nervios que nacen juntos en la raíz y se abren, celdas irregulares y la mancha violeta de la punta. */
function texturaAla() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'), n = 6, azar = (i, j) => fract(Math.sin(i * 127.1 + j * 311.7) * 43758.5453);
  g.fillStyle = 'rgba(207,232,255,.24)'; g.fillRect(0, 0, 512, 128);
  const nervio = (k, u) => { const f = k / (n - 1); return 5 + (f * 0.94) * 122 * (0.22 + 0.78 * smooth(0, 0.5, u)) + Math.sin(u * 3 + k) * 2.2 * f; };
  g.lineCap = 'round'; g.strokeStyle = 'rgba(226,241,255,.78)';
  for (let k = 0; k < n; k++) { g.lineWidth = k === 0 ? 8 : k < 3 ? 2.6 : 1.7; g.beginPath(); for (let i = 0; i <= 64; i++) g.lineTo(i * 8, nervio(k, i / 64)); g.stroke(); }
  g.strokeStyle = 'rgba(226,241,255,.5)'; g.lineWidth = 1.2;
  for (let k = 0; k < n - 1; k++) for (let x = 10; x < 512; x += 13 + azar(k, x) * 13) { const u = x / 512, d = (azar(x, k) - 0.5) * 9; g.beginPath(); g.moveTo(x, nervio(k, u)); g.lineTo(x + d, nervio(k + 1, u)); g.stroke(); }
  g.fillStyle = 'rgba(122,79,208,.9)'; g.fillRect(432, 3, 34, 11);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** Lo que se ve por el cristal, sin geometría: mamparo con su luz, dos respaldos y el salpicadero con los pilotos. */
const GLSL_CABINA = /* glsl */`
vec3 spCabina(vec3 p,vec3 d){
  float m=1e9,t; vec3 c=vec3(0.02,0.018,0.034);
  t=(-1.34-p.z)/d.z; if(t>0.0){ m=t; vec3 q=p+d*t; c=vec3(0.034,0.028,0.062)*(0.6+0.5*smoothstep(-0.5,0.5,q.y))+vec3(1.0,0.66,0.34)*(smoothstep(0.030,0.012,abs(q.y-0.43))*smoothstep(0.36,0.30,abs(q.x))*1.1+0.10*exp(-9.0*abs(q.y-0.43))); }
  t=(-0.44-p.y)/d.y; if(t>0.0&&t<m){ m=t; c=vec3(0.022,0.020,0.034); }
  t=(-1.60-p.z)/d.z; if(t>0.0&&t<m){ vec3 q=p+d*t; vec2 b=abs(vec2(abs(q.x)-0.28,q.y+0.10))-vec2(0.13,0.30); float r=length(max(b,0.0))+min(max(b.x,b.y),0.0)-0.07; if(r<0.0){ m=t; c=mix(vec3(0.030,0.018,0.075),vec3(0.105,0.070,0.205),smoothstep(-0.35,0.32,q.y))*(0.45+0.55*smoothstep(0.0,-0.04,r))*(1.0-0.45*smoothstep(0.010,0.004,abs(q.y-0.06))); } }
  t=(-0.14-p.y)/d.y; if(t>0.0&&t<m){ vec3 q=p+d*t; if(q.z<-2.0&&q.z>-2.5&&abs(q.x)<0.52){ vec2 g=vec2(q.x*15.0,(q.z+2.5)*17.0),k=floor(g),f=fract(g)-0.5; float h=fract(sin(dot(k,vec2(12.99,78.23)))*43758.5),on=step(0.42,h)*smoothstep(0.36,0.20,max(abs(f.x),abs(f.y)))*(0.65+0.35*sin(uT*(0.8+2.4*h)+h*40.0)); vec3 l=h>0.86?vec3(1.0,0.52,0.18):h>0.66?vec3(0.35,0.80,1.0):vec3(0.60,0.42,1.0); c=vec3(0.035,0.032,0.052)+l*on*1.1; } }
  return c;
}
`;

function crearLibelula(P, U, uP, Q) {
  const basura = [], guardar = (x) => { basura.push(x); return x; }; const objeto = new THREE.Group(); objeto.name = 'La Libélula';
  const M = new Malla(), fino = Q?.nivelCueva !== 'baja', sg = (n) => (fino ? n : Math.max(8, Math.round(n * 0.6))), C = (h) => new THREE.Color(h);
  const PERLA = C('#dcd8e4'), LAVANDA = C('#a79fc4'), GRAFITO = C('#454056'), VIOLETA = C('#7a4cc4'), METAL = C('#8f8b9c'), TOBERA = C('#4a4550'), AMBAR = C('#e9a94e'), LILA = C('#b89cf0'), CALIDA = C('#ffe2ba');
  // por vértice: sw = rugosidad · em = brillo · tr = metal · fa = qué pieza es (1 chapa, 2 a 8 anillos de la cola, 10 luz de posición, 11 faro, 12 tobera, 13 cristal, 14 pata)
  const liso = { sw: 0.42, tr: 0.06 }, graf = { sw: 0.5, tr: 0.12 }, acero = { sw: 0.34, tr: 0.9 };
  /** Revolución sobre el eje Z; perfil [[z, radio], …] de popa a proa. `pule` intercala puntos suavizados. */
  const revol = (perfil, n, col, o = {}) => {
    let p = perfil; if (o.pule && fino) { p = []; for (let k = 0; k < perfil.length - 1; k++) { const a = perfil[Math.max(0, k - 1)], b = perfil[k], c = perfil[k + 1], d = perfil[Math.min(perfil.length - 1, k + 2)]; for (let i = 0; i < 3; i++) { const t = i / 3, h = (q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t); p.push([h(0), h(1)]); } } p.push(perfil[perfil.length - 1]); }
    const b = M.nv; for (const [z, r] of p) for (let s = 0; s < n; s++) { const a = s / n * TAU; M.v((o.cx || 0) + Math.cos(a) * r, (o.cy || 0) + Math.sin(a) * r * (o.sy || 1), z, col, o.sw, o.em || 0, o.tr, o.fa || 0); }
    for (let k = 0; k < p.length - 1; k++) for (let s = 0; s < n; s++) { const A = b + k * n, s1 = (s + 1) % n; M.q(A + s, A + n + s, A + n + s1, A + s1); }
  };
  /** Cinta alrededor de un eje, estirada como la burbuja: los nervios del cristal. */
  const cinta = (eje, corre, r, w) => { const e = eje.clone().normalize(), u = Math.abs(e.y) > 0.9 ? V3(1, 0, 0) : V3(0, 1, 0), v = u.clone().cross(e), b = M.nv, n = sg(56), q = V3(); for (const [h, rr] of [[-w, r - 0.05], [-w, r], [w, r], [w, r - 0.05]]) for (let s = 0; s < n; s++) { const a = s / n * TAU; q.copy(e).multiplyScalar(h + corre).addScaledVector(u, Math.cos(a) * rr).addScaledVector(v, Math.sin(a) * rr); M.v(q.x * 1.08, 0.05 + q.y * 0.93, -1.84 + q.z * 1.06, PERLA, 0.42, 0, 0.06, 0); } for (let k = 0; k < 3; k++) for (let s = 0; s < n; s++) { const A = b + k * n, s1 = (s + 1) % n; M.q(A + s, A + n + s, A + n + s1, A + s1); } };
  const bloque = (x, y, z, hx, hy, hz, col, o) => M.bulto(x, y, z, hx, hy, hz, fino ? 3 : 2, col, { ...o, f: (d) => Math.pow(Math.abs(d.x) ** 6 + Math.abs(d.y) ** 6 + Math.abs(d.z) ** 6, -1 / 6) });

  /* --- tórax, vientre y cabina --- */
  revol([[1.02, 0.2], [0.9, 0.36], [0.5, 0.6], [-0.05, 0.75], [-0.62, 0.79], [-1.2, 0.72], [-1.66, 0.56], [-1.9, 0.4]], sg(48), PERLA, { ...liso, fa: 1, pule: true });
  const SILLA = [[0, 0.74], [-0.04, 0.782], [-0.5, 0.815], [-0.98, 0.79], [-1.03, 0.745]]; revol(SILLA, sg(48), LAVANDA, { sw: 0.46, tr: 0.12 });
  bloque(0, -0.62, -0.35, 0.36, 0.2, 0.95, GRAFITO, graf); bloque(0, -0.42, -1.45, 0.3, 0.14, 0.45, GRAFITO, graf);
  revol([[-1.3, 0.62], [-1.36, 0.715], [-1.5, 0.745], [-1.58, 0.7]], sg(48), PERLA, { ...liso, cy: 0.03 });
  M.bulto(0, 0.05, -1.84, 0.756, 0.651, 0.742, fino ? 4 : 3, C('#0a0912'), { sw: 0.05, tr: 0, fa: 13 });
  cinta(V3(1, 0, 0), 0, 0.716, 0.05); cinta(V3(0, 1, 0), -0.188, 0.686, 0.012); for (const s of [-1, 1]) cinta(V3(s * Math.cos(0.86), 0, -Math.sin(0.86)), 0, 0.709, 0.011);
  bloque(0, -0.52, -2.1, 0.2, 0.12, 0.3, PERLA, liso);
  for (const s of [-1, 1]) {
    M.bulto(s * 0.1, -0.5, -2.39, 0.055, 0.055, 0.035, 2, CALIDA, { sw: 0.2, tr: 0, em: 1, fa: 11 });
    M.tubo([V3(s * 0.16, -0.38, -2.4), V3(s * 0.22, -0.41, -2.6), V3(s * 0.3, -0.5, -2.78)], (t) => lerp(0.018, 0.007, t), 6, METAL, acero);
    M.tubo([V3(s * 0.695, 0.3, -1.05), V3(s * 0.678, 0.295, -1.18), V3(s * 0.65, 0.285, -1.31)], 0.016, 6, LILA, { sw: 0.4, tr: 0, em: 1.1 });
    // motores en la raíz de las alas
    bloque(s * 0.74, 0.12, 0.12, 0.13, 0.17, 0.42, GRAFITO, graf); revol([[0.84, 0.15], [0.7, 0.125], [0.5, 0.09]], sg(20), TOBERA, { ...acero, cx: s * 0.77, cy: 0.12 }); revol([[0.56, 0.06], [0.84, 0.143]], sg(20), TOBERA, { ...acero, cx: s * 0.77, cy: 0.12 }); M.bulto(s * 0.77, 0.12, 0.6, 0.085, 0.085, 0.03, 2, LILA, { sw: 0.4, tr: 0, em: 1.6, fa: 12 });
    M.bulto(s * 0.36, 0.72, 0.02, 0.035, 0.03, 0.05, 1, s > 0 ? C('#4dff9a') : C('#ff4d5e'), { sw: 0.3, tr: 0, em: 1, fa: 10 });
    bloque(s * 0.18, 0.62, -0.5, 0.1, 0.09, 0.16, GRAFITO, graf); bloque(s * 0.2, 0.5, 0.06, 0.1, 0.09, 0.15, GRAFITO, graf); // charnelas de las alas
  }
  /* --- cola: siete segmentos violeta con un anillo de luz detrás de cada uno --- */
  for (let k = 0; k < 7; k++) {
    const a = 1 + k * 0.345, r0 = 0.27 - k * 0.022, r1 = r0 - 0.018; revol([[a + 0.305, r1 * 0.8], [a + 0.285, r1], [a + 0.15, r0 * 1.01], [a + 0.02, r0], [a, r0 * 0.8]], sg(26), VIOLETA, { sw: 0.36, tr: 0.1, em: 0.10, cy: 0.02 });
    revol([[a + 0.36, r1 * 0.72], [a + 0.28, r1 * 0.72]], sg(20), GRAFITO, { ...graf, cy: 0.02 }); revol([[a + 0.343, r1 * 0.79], [a + 0.307, r1 * 0.79]], sg(20), C('#8a5cff'), { sw: 0.4, tr: 0, em: 1.5, fa: 2 + k, cy: 0.02 });
  }
  revol([[3.62, 0.115], [3.42, 0.07]], sg(16), TOBERA, { ...acero, cy: 0.02 }); revol([[3.45, 0.05], [3.62, 0.108]], sg(16), TOBERA, { ...acero, cy: 0.02 }); M.bulto(0, 0.02, 3.5, 0.06, 0.06, 0.02, 1, LILA, { sw: 0.4, tr: 0, em: 1.6, fa: 12 });

  const uL = { ...uP, uCamL: { value: V3(0, 0, -9) }, uCola: { value: 0 }, uVuelo: { value: 0 } };
  const mat = guardar(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.2 }));
  parchear(mat, U, 'libelula', { uniforms: uL, vertPars: 'attribute vec4 aDat;varying vec4 vDat;varying vec3 vSpLoc;\n', vertBegin: '#include <begin_vertex>\nvDat=aDat;vSpLoc=position;',
    fragPars: 'varying vec4 vDat;varying vec3 vSpLoc;uniform vec3 uCamL;uniform float uCola;uniform float uVuelo;\n' + GLSL_ESPEJO + GLSL_CABINA,
    color: /* glsl */`
      float pz=vDat.w,rug=vDat.x; vec4 cN=texture2D(uTexN,vSpLoc.xz*0.23+vSpLoc.y*0.13)*0.55+texture2D(uTexN,vSpLoc.zy*0.87+0.3)*0.45;
      float aw=length(fwidth(vSpLoc))*0.8;
      if(pz>0.5&&pz<1.5){ // chapa: anillos, costuras y remaches
        float rr=length(vSpLoc.xy),an=atan(vSpLoc.y,vSpLoc.x+1e-7);
        float dz=abs(fract(vSpLoc.z/0.47+0.11)-0.5)*0.47,da=abs(fract(an*1.2732395+0.5)-0.5)*0.7853982*rr;
        float cerca=1.0-smoothstep(0.012,0.05,aw),j=(1.0-smoothstep(0.004,0.005+aw*1.3,min(dz,da)))*cerca;
        float re=smoothstep(0.0065+aw,0.004,length(vec2((fract(an*rr/0.062)-0.5)*0.062,dz-0.026)))*(1.0-smoothstep(0.004,0.011,aw));
        diffuseColor.rgb*=(0.95+0.09*fract(sin(floor(vSpLoc.z/0.47+0.61)*7.7+floor(an*1.2732395+1.0)*13.3)*437.5))*(0.90+0.20*cN.r);
        diffuseColor.rgb*=1.0-0.62*j-0.3*re; rug+=0.18*j+0.12*(cN.g-0.5);
        float bajo=smoothstep(-0.18,-0.75,vSpLoc.y)*smoothstep(0.30,0.70,cN.b+0.15); diffuseColor.rgb=mix(diffuseColor.rgb,uSueloRef,bajo*0.42); rug+=bajo*0.25;
      }
      if(pz>13.5){ float q=smoothstep(-0.45,-1.12,vSpLoc.y)*(0.6+0.6*cN.r); diffuseColor.rgb=mix(diffuseColor.rgb,uSueloRef*0.95,clamp(q,0.0,0.85)); rug+=q*0.4; } // en las patas se queda el polvo de cada mundo
      if(pz>12.5&&pz<13.5)diffuseColor.rgb=vec3(0.004);`,
    normal: 'roughnessFactor=clamp(rug,0.04,1.0);metalnessFactor=vDat.z*(pz>13.5?1.0-smoothstep(-0.45,-1.0,vSpLoc.y)*0.8:1.0);',
    emis: /* glsl */`
      float e=vDat.y;
      if(pz>1.5&&pz<9.0){ float k=pz-2.0,corre=pow(0.5+0.5*sin(uT*1.1-k*0.75),4.0); e*=mix(0.25+0.95*corre,0.10+2.3*smoothstep(k-0.1,k+0.6,uCola*7.3),uVuelo); }
      else if(pz>9.5&&pz<10.5)e*=0.12+2.8*step(0.88,fract(uT*0.6));
      else if(pz>10.5&&pz<11.5)e*=0.35+2.4*max(uNight,uVuelo);
      else if(pz>11.5&&pz<12.5)e*=uVuelo*uCola*2.4;
      else e*=0.45+0.9*uNight;
      totalEmissiveRadiance+=vColor*e;
      if(pz>12.5&&pz<13.5)totalEmissiveRadiance+=spCabina(vSpLoc,normalize(vSpLoc-uCamL))*vec3(0.62,0.60,0.74)*(0.55+0.45*uDia);`,
    final: 'vec3 kN=inverseTransformDirection(normal,viewMatrix),kV=normalize(vSpWorld-cameraPosition);float kF=pow(clamp(1.0-abs(dot(kN,kV)),0.0,1.0),5.0);vec3 esp=spEspejo(kV,kN,roughnessFactor);\nif(pz>12.5&&pz<13.5)outgoingLight+=esp*(0.07+0.80*kF);else outgoingLight+=esp*(diffuseColor.rgb*(0.22+0.78*metalnessFactor)+0.32*kF*(1.0-roughnessFactor*0.7));' });
  const malla = (m, sombra = true) => { const o = new THREE.Mesh(guardar(m.geo()), mat); o.castShadow = sombra; o.receiveShadow = true; objeto.add(o); return o; };
  malla(M);

  /* --- tres pares de patas, de insecto: se recogen hacia atrás --- */
  const patas = [[-1.0, -0.26, 1.16], [-0.35, 0.05, 1.32], [0.35, 0.5, 1.12]].map(([z, dz, x]) => {
    const T = new Malla(), H = LIB_EJE - 0.6, pata = { ...acero, fa: 14 };
    for (const s of [-1, 1]) {
      const r = V3(s * 0.94, 0, dz * 0.6); T.tubo([V3(s * 0.28, 0, 0), V3(s * 0.62, 0.05, dz * 0.3), r], (t) => lerp(0.06, 0.042, t), 10, METAL, pata); T.bulto(r.x, r.y, r.z, 0.062, 0.062, 0.062, 1, AMBAR, { sw: 0.42, tr: 0.25, fa: 14 });
      T.tubo([r, V3(s * 1.03, -H * 0.45, dz * 0.82), V3(s * x, -H + 0.03, dz)], (t) => lerp(0.042, 0.024, t), 10, METAL, pata); T.torno(s * x, -H, dz, [[0.15, 0], [0.145, 0.03], [0.06, 0.055], [0.03, 0.1]], 14, GRAFITO, { sw: 0.6, tr: 0.2, fa: 14 });
    }
    const m = malla(T); m.position.set(0, -0.6, z); return m;
  });
  /* --- escalerilla telescópica, a estribor de la cabina --- */
  const E = new Malla(); for (const s of [-1, 1]) E.tubo([V3(0, 0, s * 0.17), V3(0.1, -0.34, s * 0.17), V3(0.36, -1.5, s * 0.17)], 0.018, 8, METAL, acero); for (let k = 1; k < 6; k++) { const t = k / 5.4, x = lerp(0.06, 0.36, t), y = -1.5 * t; E.tubo([V3(x, y, -0.18), V3(x, y, 0.18)], 0.015, 8, k % 2 ? AMBAR : METAL, { sw: 0.42, tr: 0.3 }); }
  const escala = malla(E); escala.position.set(0.65, -0.27, -1.68);

  /* --- alas --- */
  const nu = 20, nw = 5, L = 3.3, gA = guardar(new THREE.BufferGeometry()); { const p = [], uv = [], ix = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nw; j++) { const u = i / nu, t = j / nw, f = (0.2 + 0.8 * smooth(0, 0.42, u)) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.8) / 0.2), 2.2))); p.push(u * L, 0.055 * Math.sin(t * Math.PI) * f + 0.012 * Math.sin(t * 9 + u * 4) * f - 0.11 * u * u, t * f * 0.78 - 0.05 * Math.sin(u * Math.PI)); uv.push(u, 1 - t * f); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nw; j++) { const k = i * (nw + 1) + j; ix.push(k, k + 1, k + nw + 2, k, k + nw + 2, k + nw + 1); }
    gA.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); gA.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); gA.setIndex(ix); gA.computeVertexNormals(); }
  const tA = guardar(texturaAla()), matA = guardar(new THREE.MeshStandardMaterial({ map: tA, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, roughness: 0.3, metalness: 0 }));
  parchear(matA, U, 'ala', { uniforms: uL, fragPars: 'uniform float uVuelo;uniform vec3 uSunCol;\n' + GLSL_ESPEJO,
    emis: 'totalEmissiveRadiance+=diffuseColor.rgb*vec3(0.62,0.80,1.0)*(0.04+0.05*uNight+0.10*uVuelo)+diffuseColor.rgb*(uSunCol*uDia*0.10+uHorizon*0.22);', // la luz que atraviesa la membrana
    final: 'vec3 kN=inverseTransformDirection(normal,viewMatrix),kV=normalize(vSpWorld-cameraPosition);float kD=abs(dot(kN,kV)),kF=pow(max(1.0-kD,0.0),4.0);vec3 iris=0.5+0.5*cos(6.2831853*(kD*1.7+vMapUv.x*0.9)+vec3(0.0,2.1,4.2));outgoingLight+=spEspejo(kV,kN,0.15)*(0.10+0.55*kF)*mix(vec3(1.0),iris*1.5,0.6);diffuseColor.a=min(1.0,diffuseColor.a+0.45*kF);' });
  const profA = guardar(profundidad(U, 'ala')); { const antes = profA.onBeforeCompile; profA.side = THREE.DoubleSide; profA.onBeforeCompile = (sh) => { antes(sh); sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'void main() {\nif(mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.0)<0.5)discard;'); }; } // media sombra: la membrana deja pasar parte de la luz
  // abre de una en una, y la trasera izquierda llega siempre tarde
  const alas = [[1, 0.17, 0.68, -0.5, 1, 0.10, 0], [-1, 0.17, 0.70, -0.5, 1, 0.10, 0.14], [1, 0.2, 0.56, 0.06, 0.93, -0.30, 0.28], [-1, 0.2, 0.58, 0.06, 0.93, -0.30, 0.60]].map(([s, x, y, z, k, abre, tarde], i) => { const m = new THREE.Mesh(gA, matA); m.position.set(s * x, y, z); m.scale.set(s * k, k, k); m.rotation.order = 'YXZ'; m.renderOrder = 5; m.castShadow = true; m.customDepthMaterial = profA; m.receiveShadow = false; objeto.add(m); return { m, s, abre, tarde, i }; });

  /* --- nombre en los costados --- */
  { const c = document.createElement('canvas'); c.width = 1024; c.height = 192; const g = c.getContext('2d'); g.fillStyle = '#3b2a66'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 112px Orbitron, "Exo 2", sans-serif'; g.fillText('LIBÉLULA', 512, 82, 1000); g.font = '600 30px "Exo 2", sans-serif'; g.fillStyle = '#6a5a96'; g.fillText('ARRANCA A LA SEGUNDA', 512, 170); const t = guardar(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const p = [], uv = [], ix = [], n = 12, h = 4, rad = (z) => { let k = 0; while (k < SILLA.length - 2 && z < SILLA[k + 1][0]) k++; const a = SILLA[k], b = SILLA[k + 1]; return lerp(a[1], b[1], (z - a[0]) / (b[0] - a[0])) + 0.005; };
    for (const s of [-1, 1]) { const b = p.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= h; j++) { const u = i / n, v = j / h, z = -0.51 - s * (u - 0.5) * 0.92, y = -0.33 + v * 0.172, r = rad(z); p.push(s * Math.sqrt(r * r - y * y), y, z); uv.push(u, v); } for (let i = 0; i < n; i++) for (let j = 0; j < h; j++) { const k = b + i * (h + 1) + j; ix.push(k, k + h + 1, k + h + 2, k, k + h + 2, k + 1); } }
    const g2 = guardar(new THREE.BufferGeometry()); g2.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g2.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g2.setIndex(ix); g2.computeVertexNormals();
    const mR = guardar(new THREE.MeshStandardMaterial({ map: t, transparent: true, depthWrite: false, roughness: 0.55, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); parchear(mR, U, 'rotulo'); const o = new THREE.Mesh(g2, mR); o.renderOrder = 1; o.receiveShadow = true; objeto.add(o); }

  return {
    objeto, basura,
    /** alas y patas de 0 (recogidas) a 1 · rampa: escalerilla · cola: segmentos encendidos · vel: 0 posada */
    update(dt, t, est, cam) {
      uL.uCola.value = est.cola; uL.uVuelo.value = est.posada ? 0 : 1; if (cam) { objeto.updateWorldMatrix(true, false); objeto.worldToLocal(uL.uCamL.value.copy(cam)); }
      for (const a of alas) { const k = smooth(a.tarde, a.tarde + 0.38, est.alas), vib = est.posada ? 0.012 * Math.sin(t * 1.1 + a.i * 0.9) : 0.045 * Math.sin(t * 33 + a.i * 1.9) * (0.4 + 0.6 * k); a.m.rotation.set(lerp(0.04, 0.24, k), a.s * lerp(-1.2, a.abre, k), a.s * (lerp(0.16, 0.17, k) + vib)); }
      for (const p of patas) p.rotation.x = -1.2 * (1 - est.tren); escala.visible = est.rampa > 0.02; escala.scale.y = Math.max(0.02, est.rampa);
    },
    dispose() { for (const b of basura) b.dispose?.(); },
  };
}

/* ---------------------------------------------------------------------
   Base: plataforma de aterrizaje con la Libélula posada, el sitio desde el
   que se sube, balizas, focos y el haz para encontrarla desde lejos.
   --------------------------------------------------------------------- */
/** Rumbo con las mejores vistas desde el origen: agua o relieve a lo lejos y nada que tape de cerca. */
function mejorVista(campo) {
  let mejor = 0, nota = -1e9; const y0 = campo.pad.y + 2;
  for (let k = 0; k < 32; k++) {
    const a = k / 32 * TAU; let s = 0, corte = -9, ant = 0;
    for (const d of [70, 130, 220, 360, 600, 950, 1500, 2400]) for (const w of [-0.22, 0, 0.22]) {
      const h = campo.altura(-Math.sin(a + w) * d, -Math.cos(a + w) * d), an = (Math.max(h, campo.nivelLiquido) - y0) / d;
      if (d < 200 && an > 0.10) s -= an * 26; if (an > corte && w === 0) corte = an; if (d > 500) s += clamp(an, 0, 0.30) * 13; if (campo.liquido && h < 0 && d > 100) s += 0.42 * (d < 1000 ? 1 : 0.4); s += Math.min(1, Math.abs(an - ant) * 5) * 0.12; ant = an;
    }
    if (s > nota) { nota = s; mejor = a; }
  }
  return mejor;
}

function crearBase(P, U, campo, opts, uPerfil, Q) {
  const grupo = new THREE.Group(); grupo.name = 'sp-base'; const basura = []; const guardar = (x) => { basura.push(x); return x; };
  const flota = P.arq === 'nubes', R = campo.pad.cubierta, f = R / 26, yD = campo.pad.y + 0.5, EJE = LIB_EJE; // f: los dibujos de la cubierta están pensados para 26 m
  const ha = colorHSL(P.pal.atmo); const acento = hsl(ha.s < 0.08 ? 0.74 : ha.h, Math.max(0.55, ha.s), 0.62), lila = new THREE.Color(0.71, 0.61, 1);
  const vista = opts.vista ?? mejorVista(campo);
  const rumbo = vista + Math.PI / 2; // la nave queda de costado a las vistas

  const nevado = 0.92 * smooth(campo.nieve - 16, campo.nieve + 8, campo.pad.y), suelo = uPerfil.uC1.value.clone().lerp(uPerfil.uNieve.value, nevado); // el color de lo que rodea la plataforma

  /* --- cubierta --- */
  const W = Q.nivelCueva === 'baja' ? 1024 : 2048, lz = document.createElement('canvas'); lz.width = lz.height = W; const g = lz.getContext('2d'); const px = (m) => m / 53 * W;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, W); g.translate(W / 2, W / 2);
  g.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 72; k++) { g.save(); g.rotate(k / 72 * TAU); g.fillStyle = k % 6 === 0 ? '#f00' : '#700'; g.fillRect(px(20.4), -px(0.06), px(k % 6 === 0 ? 1.3 : 0.7), px(0.12)); g.restore(); }
  for (let k = 0; k < 4; k++) { g.save(); g.rotate(k * Math.PI / 2 + Math.PI / 4); g.fillStyle = '#c00'; for (let j = 0; j < 5; j++) { g.beginPath(); g.moveTo(px(12.4 + j * 1.5), -px(0.55)); g.lineTo(px(13.2 + j * 1.5), 0); g.lineTo(px(12.4 + j * 1.5), px(0.55)); g.lineTo(px(12.75 + j * 1.5), px(0.55)); g.lineTo(px(13.55 + j * 1.5), 0); g.lineTo(px(12.75 + j * 1.5), -px(0.55)); g.fill(); } g.restore(); }
  g.fillStyle = '#f00'; g.textAlign = 'center'; g.textBaseline = 'middle'; const letras = (t, r, tam, esp, a0) => { g.font = `700 ${px(tam)}px Orbitron, "Exo 2", sans-serif`; for (let i = 0; i < t.length; i++) { g.save(); g.rotate(a0 + (i - (t.length - 1) / 2) * esp / r); g.translate(0, -px(r)); g.fillText(t[i], 0, 0); g.restore(); } };
  letras('LA MALKEVNIA', 17.6, 1.7, 1.75, 0); letras('LA MALKEVNIA', 17.6, 1.7, 1.75, Math.PI); letras(sinNorm(P.nombre).toUpperCase().slice(0, 22), 14.7, 0.8, 0.9, 0); letras(sinNorm(P.nombre).toUpperCase().slice(0, 22), 14.7, 0.8, 0.9, Math.PI);
  const dec = guardar(new THREE.CanvasTexture(lz)); dec.anisotropy = 8; dec.generateMipmaps = true; dec.minFilter = THREE.LinearMipmapLinearFilter;
  const uC = { uDec: { value: dec }, uAcento: { value: acento }, uGiro: { value: new THREE.Vector2(Math.cos(rumbo), Math.sin(rumbo)) }, uSueloRef: { value: suelo }, uAct: { value: 0 }, uAsc: { value: new THREE.Vector3() } };
  const matC = guardar(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.3 }));
  parchear(matC, U, 'cubierta', { uniforms: uC, vertPars: 'varying vec3 vSpLoc;\n', vertBegin: '#include <begin_vertex>\nvSpLoc=position;',
    fragPars: 'varying vec3 vSpLoc;uniform sampler2D uDec;uniform vec3 uAcento;uniform vec2 uGiro;uniform float uAct;uniform vec3 uAsc;\nvec3 cDec;vec4 cN;\n' + GLSL_ESPEJO,
    color: /* glsl */`
      vec2 q=vec2(vSpLoc.x*uGiro.x-vSpLoc.z*uGiro.y,vSpLoc.x*uGiro.y+vSpLoc.z*uGiro.x);
      float cr=length(vSpLoc.xz);
      cDec=texture2D(uDec,q/${(53 * f).toFixed(3)}+0.5).rgb*step(0.5,vSpLoc.y+1.0);
      { float ac=fwidth(cr)*0.9; vec4 dr=abs(vec4(${[23.4, 10.6, 24.6, 22.2].map((r) => (r * f).toFixed(2)).join(',')})-cr),an2=vec4(${[0.17, 0.11, 0.06, 0.06].map((w) => (w * Math.sqrt(f)).toFixed(3)).join(',')}); vec4 li=(1.0-smoothstep(an2,an2+ac,dr))*min(vec4(1.0),an2*2.0/ac); cDec.g=max(cDec.g,max(li.x,li.y)); cDec.r=max(cDec.r,max(li.z,li.w)); } // aros, sin textura: nítidos de cerca y de lejos
      cN=texture2D(uTexN,vSpLoc.xz*0.043)*0.6+texture2D(uTexN,vSpLoc.zx*0.21+0.3)*0.4;
      // planchas: anillos y radios, con junta fina
      const float PL=${(flota ? 2.6 : R / 6).toFixed(4)},BORDE=${(R - 1.25 * Math.sqrt(f)).toFixed(3)};
      float an=atan(vSpLoc.z,vSpLoc.x+1e-7)/6.2831853; float ani=floor(cr/PL); float nr=max(6.0,floor(ani*6.0)); vec2 pl=vec2(fract(cr/PL)*PL,fract(an*nr+ani*0.37)*6.2831853*cr/nr); vec2 fin=vec2(PL,6.2831853*cr/nr)-pl; vec2 aw=fwidth(vSpLoc.xz)*1.2;
      float junta=1.0-smoothstep(0.012,0.028+aw.x+aw.y,min(min(pl.x,pl.y),min(fin.x,fin.y))); junta*=1.0-smoothstep(0.05,0.35,aw.x+aw.y);
      float idp=fract(sin(ani*17.3+floor(an*nr+ani*0.37)*7.7)*4375.5);
      vec3 base=mix(vec3(0.085,0.080,0.115),vec3(0.150,0.140,0.190),idp)*(0.65+0.7*cN.g);
      base=mix(base,vec3(0.02),junta*0.62);
      float bar=step(BORDE,cr)*step(0.5,fract(an*${flota ? 96 : 60}.0)); base=mix(base,mix(vec3(0.02),vec3(0.55,0.42,0.10),bar),step(BORDE,cr)*0.75);
      float dA=distance(vSpLoc.xz,uAsc.xz); float ba2=step(0.5,fract((atan(vSpLoc.z-uAsc.z,vSpLoc.x-uAsc.x+1e-7)/6.2831853)*24.0)); base=mix(base,mix(vec3(0.02),vec3(0.5,0.45,0.75),ba2),smoothstep(1.12,1.08,dA)*smoothstep(0.80,0.84,dA)*0.85);
      base=mix(base,vec3(0.62,0.60,0.72)*(0.6+0.5*cN.r),cDec.r*(0.55+0.45*smoothstep(0.25,0.5,cN.b)));
      base=mix(base,base*0.6+uZenith*0.02,smoothstep(${(9 * f).toFixed(1)},${(2 * f).toFixed(1)},cr)*0.4);
      diffuseColor.rgb=base;`,
    rough: 'roughnessFactor=mix(0.86,0.62,smoothstep(0.35,0.6,cN.g));',
    emis: 'float ond=0.55+0.45*sin(cr*1.1-uT*2.6); totalEmissiveRadiance+=uAcento*cDec.g*(0.55+0.9*uNight)*mix(0.65,1.0+0.8*ond,uAct);',
    final: 'vec3 kN=inverseTransformDirection(normal,viewMatrix),kV=normalize(vSpWorld-cameraPosition);float kF=pow(clamp(1.0-abs(dot(kN,kV)),0.0,1.0),4.0);\noutgoingLight+=spEspejo(kV,kN,roughnessFactor)*(diffuseColor.rgb*0.6+0.28*kF);' });
  const disco = new THREE.Mesh(guardar(new THREE.CircleGeometry(R, 96).rotateX(-Math.PI / 2)), matC); disco.position.y = yD; disco.receiveShadow = true; grupo.add(disco);
  // canto, faldón y, si flota, la panza de la plataforma
  const M = new Malla(), gris = new THREE.Color(0.16, 0.15, 0.2), osc = new THREE.Color(0.07, 0.065, 0.09), neg = new THREE.Color(0, 0, 0);
  if (flota) M.torno(0, 0, 0, [[0.4, -34], [1.1, -30], [1.4, -22], [2.6, -18], [2.8, -14], [6, -10.5], [6.4, -9.6], [14, -5.6], [15, -5], [22, -2.6], [26.6, -1.6], [27.2, -0.6], [26, 0.02]], 64, (t, u) => (Math.floor(u * 16) % 2 ? gris : osc));
  else M.torno(0, 0, 0, [[R + 3.4, -1.6], [R + 2.2, -0.46], [R + 1, -0.1], [R, 0]], 96, (t, u) => (Math.floor(u * 48) % 2 ? gris : osc));
  /* --- balizas --- */
  const nB = flota ? 16 : 12, rF = R - 2 * Math.sqrt(f), hF = flota ? 5.2 : 3.6;
  for (let k = 0; k < nB; k++) { const a = (k + 0.5) / nB * TAU, x = Math.cos(a) * (R - 0.7), z = Math.sin(a) * (R - 0.7); M.torno(x, 0, z, [[0.2, 0], [0.18, 0.36], [0.12, 0.46], [0.12, 0.66]], 10, gris); M.bulto(x, 0.75, z, 0.14, 0.14, 0.14, 2, acento, { em: 1, fa: k / nB }); }
  // cuatro focos altos con pie
  for (let k = 0; k < 4; k++) { const a = rumbo + Math.PI / 4 + k * Math.PI / 2, x = Math.cos(a) * rF, z = Math.sin(a) * rF; M.torno(x, 0, z, [[0.32, 0], [0.26, 0.24], [0.1, 0.4], [0.07, hF]], 10, gris); M.caja(x - Math.cos(a) * 0.24, hF + 0.08, z - Math.sin(a) * 0.24, 0.7, 0.14, 0.4, osc, { ry: -a }); M.caja(x - Math.cos(a) * 0.28, hF, z - Math.sin(a) * 0.28, 0.54, 0.05, 0.28, new THREE.Color(1, 0.9, 0.75), { ry: -a, em: 0.9, fa: 2 }); }
  const uP = { uSueloRef: uC.uSueloRef };
  const matP = guardar(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.6 }));
  parchear(matP, U, 'pieza', { uniforms: uP, vertPars: 'attribute vec4 aDat;varying vec4 vDat;\n', vertBegin: '#include <begin_vertex>\nvDat=aDat;', fragPars: 'varying vec4 vDat;\n' + GLSL_ESPEJO,
    emis: 'float par=vDat.w>1.5?uNight:0.35+0.65*pow(0.5+0.5*sin(uT*2.4-vDat.w*6.2831853*2.0),6.0)*1.6; totalEmissiveRadiance+=vColor*vDat.y*(0.5+2.2*uNight)*par;',
    final: 'vec3 kN=inverseTransformDirection(normal,viewMatrix),kV=normalize(vSpWorld-cameraPosition);float kF=pow(clamp(1.0-abs(dot(kN,kV)),0.0,1.0),4.0);\noutgoingLight+=spEspejo(kV,kN,0.4)*(diffuseColor.rgb*0.7+0.2*kF);' });
  const piezas = new THREE.Mesh(guardar(M.geo()), matP); piezas.position.y = yD; piezas.castShadow = true; piezas.receiveShadow = true; grupo.add(piezas);

  /* --- la Libélula y el sitio desde el que se sube, a estribor de la cabina --- */
  const lib = crearLibelula(P, U, uP, Q), nave = new THREE.Group(); nave.name = 'sp-nave'; nave.add(lib.objeto); grupo.add(nave);
  const giro = (x, z) => V3(x, 0, z).applyAxisAngle(V3(0, 1, 0), rumbo), pA = giro(2.35, -1.5); uC.uAsc.value.set(pA.x, 0, pA.z);

  /* --- haz de luz para encontrar la plataforma desde lejos --- */
  const matH = guardar(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uCol: { value: acento }, uK: { value: 0 } }, vertexShader: 'varying vec2 vU;varying float vF;void main(){vU=uv;vec4 mv=modelViewMatrix*vec4(position,1.0);vF=abs(dot(normalize(normalMatrix*normal),normalize(-mv.xyz)));gl_Position=projectionMatrix*mv;}', fragmentShader: 'varying vec2 vU;varying float vF;uniform vec3 uCol;uniform float uK;void main(){gl_FragColor=vec4(uCol*pow(clamp(1.0-vU.y,0.0,1.0),1.6)*smoothstep(0.0,0.9,min(vF,1.0))*uK,1.0);}' }));
  const haz = new THREE.Mesh(guardar(new THREE.CylinderGeometry(1.2, 1.2, 1100, 20, 1, true).translate(0, 550, 0)), matH); haz.position.y = yD + 3.4; haz.renderOrder = 7; haz.frustumCulled = false; grupo.add(haz);

  /* --- polvareda del aterrizaje --- */
  const nPol = 56, gP = guardar(new THREE.InstancedBufferGeometry()); gP.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); gP.setIndex([0, 1, 2, 0, 2, 3]); const aP = new Float32Array(nPol * 4); for (let k = 0; k < nPol; k++) { aP[k * 4] = k / nPol * TAU + hash2(k, 1, 3) * 0.3; aP[k * 4 + 1] = hash2(k, 2, 3); aP[k * 4 + 2] = hash2(k, 3, 3); aP[k * 4 + 3] = hash2(k, 4, 3); } gP.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 4)); gP.instanceCount = nPol;
  const matPol = guardar(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uK: { value: 0 }, uF: { value: 0 }, uCol: { value: mixColor(P.pal.tierra[1], P.pal.tierra[2], 0.4).lerp(uPerfil.uNieve.value, nevado) }, uTexN: U.uTexN, uDia: U.uDia, uHorizon: U.uHorizon, uT: U.uT }, vertexShader: 'attribute vec4 aP;uniform float uK,uT;varying vec2 vU;varying vec4 vP;void main(){vU=position.xy;vP=aP;float r=mix(1.6,16.0+aP.y*10.0,uK);float s=mix(1.0,4.2+aP.z*3.6,uK);vec3 c=vec3(cos(aP.x)*r,s*0.42*(0.4+aP.w*0.6),sin(aP.x)*r);vec4 mv=modelViewMatrix*vec4(c,1.0);float a=aP.w*6.28+uT*0.12;vec2 q=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy;mv.xy+=q*s;gl_Position=projectionMatrix*mv;}', fragmentShader: 'uniform sampler2D uTexN;uniform float uF,uDia;uniform vec3 uCol,uHorizon;varying vec2 vU;varying vec4 vP;void main(){float d=length(vU);float n=texture2D(uTexN,vU*0.16+vP.yz).r*0.6+texture2D(uTexN,vU*0.5+vP.zw).g*0.4;float a=smoothstep(1.0,0.2,d+(n-0.5)*0.9)*uF*0.42;gl_FragColor=vec4(uCol*(0.12+0.75*uDia)+uHorizon*0.25,a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  const polvo = new THREE.Mesh(gP, matPol); polvo.position.y = yD; polvo.frustumCulled = false; polvo.visible = false; polvo.renderOrder = 8; grupo.add(polvo);

  const est = { rampa: 1, tren: 1, alas: 1, cola: 0, vel: 0, posada: true, tPolvo: 9, act: 0 }; const _v = V3();
  const posada = () => { nave.position.set(0, yD + EJE, 0); nave.rotation.set(0, rumbo, 0, 'YXZ'); est.posada = true; est.vel = est.cola = 0; est.tren = est.rampa = est.alas = 1; };
  posada(); lib.update(0, 0, est); nave.updateMatrixWorld(true);
  const caja = (z, hx, hz, y, h) => { const q = giro(0, z); return { t: 'caja', x: q.x, z: q.z, y: yD + y, h, hx, hz, cg: Math.cos(rumbo), sg: Math.sin(rumbo) }; };
  const cols = [caja(-0.78, 0.74, 1.72, 0.95, 1.65), caja(2.3, 0.26, 1.35, 1.52, 0.55)]; // el cuerpo y la cola
  for (let k = 0; k < 4; k++) { const a = rumbo + Math.PI / 4 + k * Math.PI / 2; cols.push({ t: 'cil', x: Math.cos(a) * rF, z: Math.sin(a) * rF, y: yD, r: 0.28, h: hF }); }
  let tEx = 0;
  return {
    grupo, nave, est, R, yD, EJE, vista, rumbo, acento, puerta: { x: pA.x, z: pA.z }, colisionadores: cols, flota, posada,
    /** Altura de la cubierta en (x, z), o −Infinity si queda fuera. */
    suelo(x, z) { const d = Math.hypot(x, z); if (d <= R) return yD; if (flota || d > R + 2.6) return -Infinity; return yD - (d - R) / 2.6 * 0.95; },
    levantarPolvo() { est.tPolvo = 0; polvo.visible = !flota && P.densAtmo >= 0; },
    luces(cam, out) { const n = U.uNight.value; const d = Math.hypot(cam.x - pA.x, cam.z - pA.z); if (est.rampa > 0.1 && d < 40) out.push({ f: 3 / (1 + d * d * 0.004), x: pA.x, y: yD + 1.9, z: pA.z, r: 8, k: 0.35 + n * 0.8, c: lila }); if (!est.posada) out.push({ f: 4, x: nave.position.x, y: nave.position.y - 1.2, z: nave.position.z, r: 15, k: 1.6, c: lila }); if (n > 0.2) for (let k = 0; k < 4; k++) { const c = cols[2 + k], e = Math.hypot(cam.x - c.x, cam.z - c.z); if (e < 45) out.push({ f: 2 * n / (1 + e * e * 0.006), x: c.x * 0.97, y: yD + hF - 0.2, z: c.z * 0.97, r: flota ? 20 : 13, k: (flota ? 2.4 : 1.5) * n, c: est.calido || (est.calido = new THREE.Color(1, 0.86, 0.66)) }); } return out; },
    update(dt, cam, ec) {
      tEx += dt; lib.update(dt, tEx, est, cam); est.act = lerp(est.act, est.posada ? 0 : 1, damp(2, dt)); uC.uAct.value = est.act;
      const d = _v.set(cam.x, 0, cam.z).length(); matH.uniforms.uK.value = smooth(45, 170, d) * lerp(0.22, 0.5, U.uNight.value); haz.visible = matH.uniforms.uK.value > 0.005; haz.scale.x = haz.scale.z = clamp(d / 260, 0.6, 5);
      if (est.tPolvo < 5) { est.tPolvo += dt; const k = Math.min(1, est.tPolvo / 5); matPol.uniforms.uK.value = easeOut(k); matPol.uniforms.uF.value = smooth(0, 0.08, k) * Math.pow(1 - k, 1.4); } else polvo.visible = false;
    },
    dispose() { for (const b of basura) b.dispose?.(); lib.dispose(); },
  };
}

/* ---------------------------------------------------------------------
   Jugador: aterrizaje y despegue en la Libélula, y paseo en primera
   persona con la gravedad del planeta (andar, correr, saltar, propulsor
   dorsal, nadar, linterna y escáner). Mismas teclas que la nave.
   --------------------------------------------------------------------- */
function crearJugador({ P, U, campo, camera, renderer, cuevas, flora, base, fauna, hud, audio, opts, Q, evento }) {
  const el = renderer.domElement; const G = clamp(P.gravedad * 9.81, 0.9, 22), OJO = 1.65, RAD = 0.36, ALTO = 1.8;
  const ESC = P.estilo === 'pixel' ? 1.15 : 0.62, LIM = P.estilo ? Math.max(ESC, 0.78) : 0.78;
  const V_ANDAR = 3.9, V_CORRER = 8.2, V_NADAR = 2.6, V_SALTO = 3.5 + 1.1 * Math.min(1.6, Math.sqrt(G / 9.81));
  const liq = campo.liquido, agua = !!liq && (liq.tipo === 'agua' || liq.tipo === 'exotico'), lava = !!liq && liq.tipo === 'lava', helado = !!liq && liq.tipo === 'hielo';
  const pos = V3(base.puerta.x, base.yD, base.puerta.z), vel = V3(); // pos: los pies
  const st = { yaw: base.vista, pitch: -0.03, enSuelo: true, nadando: false, combustible: 1, propulsor: 0, linterna: null, ojo: pos.y, paso: 0, bob: 0, aire: 0, golpe: 0, corriendo: false, rapidez: 0, giro: 0, seguro: pos.clone(), rescates: 0, dentro: false, material: 'suelo' };
  let modo = 'cargando', t = 0, saltar = false, pausado = false, vivo = true, embarcar = false; const T = {}; // modo: fase de la secuencia
  const tecla = new Set(); const tactil = { x: 0, y: 0, salto: false, correr: false }; const cols = [], luz = []; const _a = V3(), _b = V3(), _c = V3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
  const descubiertos = new Map(); const memoria = 'malkevnia:superficies:' + P.seed; let totalEsp = 0;
  try { for (const n of JSON.parse(localStorage.getItem(memoria) || '[]')) descubiertos.set(n, { nombre: n, guardado: true }); } catch { /* sin almacenamiento */ }
  { const n = new Set(); for (const e of flora?.especies || []) if (e.palabra !== 'cantos') n.add(e.nombre); for (const e of fauna?.especies || []) n.add(e.nombre); totalEsp = n.size; }
  const terrenal = () => modo === 'a-pie';

  /* --- suelo y obstáculos --- */
  const sueloNat = (x, z) => { const h = campo.suelo(x, z); return helado ? Math.max(h, 0) : h; };
  function sueloEn(x, z, pie) { // lo más alto donde se puede apoyar el pie
    let h = P.arq === 'nubes' ? -1e4 : sueloNat(x, z); const d = base.suelo(x, z); st.material = d > h ? 'metal' : 'suelo'; if (d > h) h = d;
    if (cuevas?.suelo) { const c = cuevas.suelo(x, z, pie); if (c != null) { h = c; st.material = 'roca'; } }
    for (const c of cols) {
      const top = alturaCol(c, x, z); if (top > h && top <= pie + ESC && (c.t !== 'domo' || c._p < 1.35 || top - h < ESC)) { h = top; st.material = c.e?.mat === 'cristal' ? 'cristal' : c.e?.mat === 'planta' || !c.e?.mat ? 'blando' : 'roca'; }
    }
    return h;
  }
  function alturaCol(c, x, z) { // altura de la parte de arriba de un obstáculo en (x, z); −∞ si no está debajo
    if (c.t === 'silueta') return -Infinity; const dx = x - c.x, dz = z - c.z;
    if (c.t === 'caja') { const lx = dx * c.cg - dz * c.sg, lz = dx * c.sg + dz * c.cg; return Math.abs(lx) <= c.hx + 0.1 && Math.abs(lz) <= c.hz + 0.1 ? c.y + c.h : -Infinity; }
    const d = Math.hypot(dx, dz); if (d > c.r + (c.t === 'domo' ? 0 : 0.12)) return -Infinity;
    if (c.t === 'domo') { const k = d / c.r, s = Math.sqrt(Math.max(0, 1 - k * k)); c._p = c.h / c.r * k / Math.max(s, 0.05); return c.y + c.h * s; }
    return c.y + c.h;
  }
  function empujar(p) { // saca el cuerpo de los obstáculos que no se pueden pisar
    let toca = false;
    for (const c of cols) {
      if (c.t === 'silueta') { // la cámara, fuera de abetos, sombreros de seta y rocas que se abren por arriba; si se cae dentro desde arriba, sale poco a poco
        const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz) || 1e-3; if (d > c.S.r * c.s + 0.25) continue;
        const r = c.S.radio(dx * c.cg - dz * c.sg, (p.y + OJO - c.y) / c.sy, dx * c.sg + dz * c.cg) * c.s, hondo = r + 0.25 - d; if (r < 0.05 || hondo <= 0) continue;
        const m = hondo < 0.6 ? hondo : Math.max(0, Math.hypot(pos.x - c.x, pos.z - c.z) - d) + 0.045; p.x += dx / d * m; p.z += dz / d * m; toca = true; continue;
      }
      const arriba = c.y + (c.alto || c.h); if (c.t === 'disco' || arriba <= p.y + ESC && c.t !== 'domo' || c.y >= p.y + ALTO) continue;
      const dx = p.x - c.x, dz = p.z - c.z;
      if (c.t === 'caja') {
        let lx = dx * c.cg - dz * c.sg, lz = dx * c.sg + dz * c.cg; const px = c.hx + RAD - Math.abs(lx), pz = c.hz + RAD - Math.abs(lz); if (px <= 0 || pz <= 0) continue;
        if (px < pz) lx += Math.sign(lx || 1) * px; else lz += Math.sign(lz || 1) * pz; p.x = c.x + lx * c.cg + lz * c.sg; p.z = c.z - lx * c.sg + lz * c.cg; toca = true; continue;
      }
      let r = c.r; if (c.t === 'domo') { const k = (p.y + ESC * 0.8 - c.y) / c.h; if (k >= 1) continue; r = c.r * Math.sqrt(1 - Math.max(0, k) ** 2) - RAD * 0.5; const d0 = Math.hypot(dx, dz); alturaCol(c, p.x, p.z); if (d0 < c.r && c._p < 1.35 && c.y + c.h * Math.sqrt(Math.max(0, 1 - (d0 / c.r) ** 2)) <= p.y + ESC) continue; }
      const d = Math.hypot(dx, dz) || 1e-3, m = r + RAD; if (d < m) { p.x = c.x + dx / d * m; p.z = c.z + dz / d * m; toca = true; }
    }
    return toca;
  }
  let relojCol = 0; const refCol = V3(1e9, 0, 0);
  function buscarObstaculos() { if (Math.hypot(pos.x - refCol.x, pos.z - refCol.z) < 1.2 && relojCol-- > 0) return; relojCol = 20; refCol.copy(pos); if (flora) flora.colisiones(pos.x, pos.z, 4, cols); else cols.length = 0; if (Math.hypot(pos.x, pos.z) < base.R + 6) cols.push(...base.colisionadores); if (cuevas?.colisiones) cuevas.colisiones(pos.x, pos.z, 4, cols); }

  /* --- un paso de física --- */
  function paso(dt) {
    const sy = Math.sin(st.yaw), cy = Math.cos(st.yaw);
    let ade = (tecla.has('KeyW') || tecla.has('ArrowUp') ? 1 : 0) - (tecla.has('KeyS') || tecla.has('ArrowDown') ? 1 : 0) + tactil.y, lad = (tecla.has('KeyD') || tecla.has('ArrowRight') ? 1 : 0) - (tecla.has('KeyA') || tecla.has('ArrowLeft') ? 1 : 0) + tactil.x;
    const l = Math.hypot(ade, lad); if (l > 1) { ade /= l; lad /= l; }
    const prof = agua ? -pos.y : -1; const vadeo = agua && st.enSuelo ? smooth(0.1, 1.1, prof) : 0;
    st.corriendo = (tecla.has('ShiftLeft') || tecla.has('ShiftRight') || tactil.correr || Math.hypot(tactil.x, tactil.y) > 0.97) && l > 0.1;
    const vmax = st.nadando ? V_NADAR * (st.corriendo ? 1.5 : 1) : (st.corriendo ? V_CORRER : V_ANDAR) * (1 - vadeo * 0.5);
    let tx = (-sy * ade + cy * lad) * vmax, tz = (-cy * ade - sy * lad) * vmax;
    // cuestas: subir cuesta más, y en lo muy empinado se resbala
    if (st.enSuelo && !P.estilo && st.material === 'suelo' && P.arq !== 'nubes') {
      const e = 0.7, gx = (sueloNat(pos.x + e, pos.z) - sueloNat(pos.x - e, pos.z)) / (2 * e), gz = (sueloNat(pos.x, pos.z + e) - sueloNat(pos.x, pos.z - e)) / (2 * e), pe = Math.hypot(gx, gz); const sube = (tx * gx + tz * gz) / (Math.hypot(tx, tz) || 1);
      if (sube > 0) { const k = 1 - 0.5 * smooth(0.25, 1.0, sube); tx *= k; tz *= k; }
      if (pe > 1.05 && sube > 0) { const q = (tx * gx + tz * gz) / (pe * pe) * smooth(1.05, 1.5, pe); tx -= gx * q; tz -= gz * q; }
      if (pe > 1.35) { const s = Math.min(6, (pe - 1.35) * 9); tx -= gx / pe * s; tz -= gz / pe * s; }
    }
    const agarre = st.nadando ? 2.6 : st.enSuelo ? (helado && pos.y < 0.05 ? 2.2 : 11) : (st.propulsor > 0 ? 3.2 : 1.7); const k = damp(agarre, dt); vel.x = lerp(vel.x, tx, k); vel.z = lerp(vel.z, tz, k);
    // salto y propulsor
    const quiere = tecla.has('Space') || tactil.salto;
    if (saltar && (st.enSuelo || st.aire < 0.12) && !st.nadando) { vel.y = V_SALTO; st.enSuelo = false; st.aire = 0.2; audio?.salto?.(); }
    else if (saltar && st.nadando) { vel.y = 3.2; }
    saltar = false; let empuje = 0;
    if (quiere && !st.enSuelo && st.aire > 0.26 && st.combustible > 0) { empuje = 1; const vs = vel.y; vel.y += (G + 8.5) * dt * smooth(7.5, 4.5, vs); st.combustible = Math.max(0, st.combustible - dt / 3.4); if (st.nadando) st.nadando = false; }
    st.propulsor = lerp(st.propulsor, empuje, damp(empuje ? 14 : 7, dt)); if (st.propulsor < 0.01) st.propulsor = 0;
    if (st.enSuelo || st.nadando) st.combustible = Math.min(1, st.combustible + dt / 2.2); else if (cuevas?.enSima?.(pos)) st.combustible = Math.max(st.combustible, 0.4);
    // horizontal
    const vx = vel.x * dt, vz = vel.z * dt; const libre = (x, z) => { if (!st.enSuelo) return sueloEn(x, z, pos.y) <= pos.y + ESC; const m = Math.hypot(vel.x, vel.z) || 1, ax = x + vel.x / m * 0.55, az = z + vel.z / m * 0.55; const h = sueloEn(ax, az, pos.y), h0 = sueloEn(x, z, pos.y), g = cuevas?.dentro ? 0.45 : 0; return h - pos.y <= LIM + g && h0 - pos.y <= ESC + g; }; // en una cueva las paredes las pone el campo de distancias
    _a.set(pos.x + vx, pos.y, pos.z + vz);
    if (!libre(_a.x, _a.z)) { if (libre(pos.x + vx, pos.z)) { _a.set(pos.x + vx, pos.y, pos.z); vel.z *= 0.2; } else if (libre(pos.x, pos.z + vz)) { _a.set(pos.x, pos.y, pos.z + vz); vel.x *= 0.2; } else { _a.copy(pos); vel.x *= 0.1; vel.z *= 0.1; } }
    empujar(_a); if (cuevas?.empujar) cuevas.empujar(_a, RAD, ALTO);
    if (lava && P.arq !== 'nubes') { const h = sueloEn(_a.x, _a.z, pos.y); if (h < 0.25 && st.enSuelo) { hud?.aviso('El traje no aguanta la lava', 'lava'); _a.copy(pos); vel.x *= -0.4; vel.z *= -0.4; } }
    pos.x = _a.x; pos.z = _a.z;
    // vertical
    const h = sueloEn(pos.x, pos.z, pos.y);
    if (st.enSuelo && !empuje) { if (pos.y - h > 0.55 + Math.hypot(vel.x, vel.z) * dt * 1.6) { st.enSuelo = false; st.aire = 0; vel.y = 0; } else { pos.y = h; vel.y = 0; } }
    if (!st.enSuelo && !st.nadando) {
      st.aire += dt; vel.y -= G * dt; vel.y = Math.max(vel.y, -55); pos.y += vel.y * dt;
      if (vel.y > 0) for (const c of cols) if (c.t === 'disco' && Math.hypot(pos.x - c.x, pos.z - c.z) < c.r * 0.9 && pos.y + ALTO > c.y && pos.y < c.y) { pos.y = c.y - ALTO; vel.y = 0; }
      if (cuevas?.techo) { const te = cuevas.techo(pos.x, pos.z, pos.y); if (te != null && pos.y + ALTO + 0.1 > te) { pos.y = te - ALTO - 0.1; vel.y = Math.min(vel.y, 0); } }
      if (pos.y <= h) { const im = -vel.y; pos.y = h; vel.y = 0; st.enSuelo = true; st.aire = 0; st.golpe = Math.max(st.golpe, smooth(2.5, 16, im)); audio?.caida?.(smooth(2, 16, im), st.material); }
    }
    // agua: a partir de 1,25 m de fondo se nada
    if (agua) {
      if (!st.nadando && pos.y < -1.25 && h < -1.3) { st.nadando = true; st.enSuelo = false; if (vel.y < -4) audio?.chapuzon?.(); vel.y *= 0.3; hud?.aviso(liq.tipo === 'exotico' ? 'El traje flota en este líquido' : 'Al agua: el traje flota', 'nado'); }
      if (st.nadando) { const obj = -1.32 + Math.sin(U.uT.value * 1.7) * 0.05; vel.y += ((obj - pos.y) * 16 - vel.y * 5) * dt; pos.y += vel.y * dt; if (h > -1.22) { st.nadando = false; if (pos.y <= h + 0.15) { st.enSuelo = true; pos.y = h; } } }
    }
    if (lava && pos.y < 0.6 && h < 0.3) { vel.y = 7 + G * 0.45; const dx = st.seguro.x - pos.x, dz = st.seguro.z - pos.z, d = Math.hypot(dx, dz) || 1; vel.x = dx / d * 8; vel.z = dz / d * 8; st.enSuelo = false; st.aire = 0; hud?.aviso('Propulsores de emergencia', 'lava2'); hud?.golpe?.(); if (++st.rescates > 5) rescatar('El traje te ha devuelto a suelo firme'); }
    if (P.arq === 'nubes' && pos.y < base.yD - 75) rescatar('El arnés te ha devuelto a la plataforma', true);
    if (st.enSuelo && h > (liq ? 0.4 : -1e9)) { st.seguro.copy(pos); if (!lava || h > 1) st.rescates = 0; }
    st.rapidez = Math.hypot(vel.x, vel.z);
    if (st.enSuelo && st.rapidez > 0.4) { const antes = st.paso; st.paso += st.rapidez * dt / (st.corriendo ? 2.25 : 1.55); if (Math.floor(antes) !== Math.floor(st.paso)) audio?.pisada?.(st.material, vadeo > 0.05 ? 1 : 0, st.corriendo ? 1 : 0.6); }
    if (st.nadando && st.rapidez > 0.6) { const antes = st.paso; st.paso += dt * 0.8; if (Math.floor(antes) !== Math.floor(st.paso)) audio?.pisada?.('agua', 1, 0.8); }
  }
  function rescatar(txt, plataforma) { hud?.fundido?.(); if (plataforma) pos.set(base.puerta.x * 1.5, base.yD, base.puerta.z * 1.5); else pos.copy(st.seguro); vel.set(0, 0, 0); st.enSuelo = true; st.rescates = 0; st.ojo = pos.y; hud?.aviso(txt, 'rescate'); }

  /* --- mirar, usar y escanear --- */
  const mira = { obj: null, t: 0, dist: 0 }; let escaneo = null;
  function objetivo() {
    camera.getWorldDirection(_b); const o = camera.position; const c = []; const f = flora?.mirar(o, _b, 30); if (f) c.push({ clave: f.e.nombre, nombre: f.e.nombre, latin: f.e.latin, clase: f.e.clase, hito: !!f.e.hito, x: f.x, y: f.y, z: f.z, alto: f.alto, dist: f.dist, tipo: 'flora' });
    const a = fauna?.mirar?.(o, _b, 90); if (a) c.push({ clave: a.e.nombre, nombre: a.e.nombre, latin: a.e.latin, clase: a.e.clase, x: a.x, y: a.y, z: a.z, alto: a.alto, dist: a.dist, tipo: 'fauna', nota: a.nota, ref: a });
    const v = cuevas?.mirar?.(o, _b, 40); if (v) c.push({ ...v, tipo: 'cueva' }); c.sort((p, q) => p.dist * (p.tipo === 'fauna' ? 0.4 : 1) - q.dist * (q.tipo === 'fauna' ? 0.4 : 1)); return c[0] || null;
  }
  const juntoPuerta = () => Math.hypot(pos.x - base.puerta.x, pos.z - base.puerta.z) < 1.9 && Math.abs(pos.y - base.yD) < 1.5;
  function usar() {
    if (!terrenal() || pausado) return; if (juntoPuerta()) return subir();
    const o = mira.obj || objetivo(); if (!o) { hud?.aviso('Apunta a una planta, roca o animal', 'escaner'); audio?.pitido?.('nada'); return; }
    escaneo = { o, t: 0 }; audio?.pitido?.('escaneo');
  }
  function terminarEscaneo(o) {
    const nuevo = !descubiertos.has(o.clave); descubiertos.set(o.clave, o); if (nuevo) { try { localStorage.setItem(memoria, JSON.stringify([...descubiertos.keys()].slice(0, 200))); } catch { /* nada */ } evento('descubrimiento', { planeta: P.nombre, seed: P.seed, nombre: o.nombre, clase: o.clase, hito: !!o.hito, total: totalEsp, van: descubiertos.size }); }
    audio?.pitido?.(nuevo ? 'nuevo' : 'ok'); hud?.ficha(o, nuevo, descubiertos.size, Math.max(totalEsp, descubiertos.size));
  }

  /* --- entrada: teclado, ratón y táctil --- */
  let bloqueado = false, arrastre = null, sinCandado = false; const oir = []; const on = (o, ev, fn, op) => { o.addEventListener(ev, fn, op); oir.push([o, ev, fn, op]); };
  const girar = (dx, dy, k) => { st.yaw -= dx * k; st.pitch = clamp(st.pitch - dy * k, -1.45, 1.45); };
  function pedirRaton() { if (sinCandado || document.pointerLockElement === el || opts.controles?.isTouchDevice?.()) return; try { const p = el.requestPointerLock?.(); p?.catch?.(() => { sinCandado = true; hud?.ayudaArrastre?.(); }); } catch { sinCandado = true; hud?.ayudaArrastre?.(); } }
  on(document, 'pointerlockchange', () => { bloqueado = document.pointerLockElement === el; if (!bloqueado) tecla.clear(); hud?.raton?.(bloqueado || sinCandado); });
  on(document, 'pointerlockerror', () => { sinCandado = true; hud?.ayudaArrastre?.(); });
  on(el, 'pointerdown', (e) => { if (!vivo || pausado || e.pointerType === 'touch' && opts.controles) return; if (!terrenal() && modo !== 'desembarco') { T.saltar = true; return; } if (bloqueado) { if (e.button === 0) usar(); return; } arrastre = { x: e.clientX, y: e.clientY, d: 0 }; if (e.pointerType !== 'touch') pedirRaton(); });
  on(window, 'pointermove', (e) => { if (!vivo || pausado) return; if (bloqueado) { if (Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) girar(e.movementX, e.movementY, 0.0022 * (opts.sensibilidad || 1)); } else if (arrastre) { const dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y; arrastre.x = e.clientX; arrastre.y = e.clientY; arrastre.d += Math.abs(dx) + Math.abs(dy); girar(dx, dy, 0.004 * (opts.sensibilidad || 1)); } });
  on(window, 'pointerup', () => { arrastre = null; }); on(window, 'blur', () => { tecla.clear(); arrastre = null; });
  const PROPIAS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyE', 'KeyF', 'KeyL', 'KeyT', 'KeyH']);
  on(window, 'keydown', (e) => {
    if (!vivo || pausado || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '')) return; if (PROPIAS.has(e.code)) e.preventDefault(); if (e.repeat) return; tecla.add(e.code);
    if (!terrenal() && modo !== 'desembarco') { if (e.code === 'Space' || e.code === 'KeyE' || e.code === 'Enter') T.saltar = true; return; }
    if (e.code === 'Space') saltar = true; else if (e.code === 'KeyE') usar(); else if (e.code === 'KeyF') linterna(); else if (e.code === 'KeyL') volver(); else if (e.code === 'KeyT') { T.rapido = !T.rapido; opts._tiempo?.(T.rapido ? 60 : 1); hud?.aviso(T.rapido ? 'Tiempo acelerado: un día en segundos (T para volver)' : 'Tiempo normal', null); } else if (e.code === 'KeyH') hud?.ayuda?.();
  });
  on(window, 'keyup', (e) => tecla.delete(e.code));
  function linterna() { st.linterna = !(st.linterna ?? U.uNight.value > 0.55); audio?.pitido?.('clic'); }
  let mandos = null;
  if (opts.controles?.init && (opts.controles.isTouchDevice?.() || opts.tactil)) {
    mandos = opts.controles.init(el, { zIndex: opts.zTactil ?? 32, ui: opts.tactil ? true : 'auto', onMove: (x, y) => { tactil.x = x; tactil.y = y; }, onLook: (dy, dp) => { st.yaw += dy; st.pitch = clamp(st.pitch + dp, -1.45, 1.45); }, onTap: () => { if (!terrenal() && modo !== 'desembarco') T.saltar = true; else usar(); }, buttons: [
      { id: 'saltar', label: 'Saltar', ariaLabel: 'Saltar; mantener para el propulsor', onPress() { if (!terrenal()) { T.saltar = true; return; } saltar = true; tactil.salto = true; }, onRelease() { tactil.salto = false; } },
      { id: 'usar', label: 'Usar', ariaLabel: 'Usar o escanear', onPress() { usar(); } }, { id: 'luz', label: 'Luz', ariaLabel: 'Linterna', onPress() { linterna(); } }] });
    [...document.querySelectorAll('.cm-root')].pop()?.style.setProperty('z-index', opts.zTactil ?? 32);   // en la propia caja: la nave tiene una regla (html .cm-root) que los deja debajo del planeta
  }

  /* --- secuencias --- */
  const DE = V3(), PA = V3(), CAM0 = V3(), MIR = V3(); const lado = hash2(P.radioKm | 0, 7, 3) > 0.5 ? 1 : -1; const yB = base.yD + base.EJE;
  const adelante = V3(-Math.sin(base.rumbo), 0, -Math.cos(base.rumbo)), derecha = V3(-adelante.z, 0, adelante.x);
  const visAd = V3(-Math.sin(base.vista), 0, -Math.cos(base.vista));
  function mirarA(obj, k = 1) { _a.copy(obj).sub(camera.position); const yaw = Math.atan2(-_a.x, -_a.z), pi = Math.atan2(_a.y, Math.hypot(_a.x, _a.z)); if (k >= 1) camera.rotation.set(pi, yaw, 0); else { let d = yaw - camera.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); camera.rotation.set(lerp(camera.rotation.x, pi, k), camera.rotation.y + d * k, 0); } }
  const alt = (x, z, m) => Math.max(P.arq === 'nubes' ? -40 : campo.altura(x, z), liq ? 0 : -1e9) + m;
  function curvaEntrada(k, out) { // la nave llega en curva por detrás de la plataforma y se queda encima
    PA.copy(adelante).multiplyScalar(-900).addScaledVector(derecha, lado * 330); PA.y = yB + 330; DE.copy(adelante).multiplyScalar(-300).addScaledVector(derecha, lado * 40); DE.y = yB + 105; _c.copy(adelante).multiplyScalar(-60); _c.y = yB + 27; _b.set(0, yB + 19, 0); return bezier(PA, DE, _c, _b, k, out);
  }
  const p0 = V3(), p1 = V3();
  function poseEntrada(k) { curvaEntrada(k, p0); curvaEntrada(Math.min(1, k + 0.012), p1); if (k > 0.985) p1.copy(p0).add(adelante); const n = base.nave; n.position.copy(p0); _a.copy(p1).sub(p0).normalize(); const yaw = Math.atan2(-_a.x, -_a.z); let d = yaw - base.rumbo; d = Math.atan2(Math.sin(d), Math.cos(d)); const f = smooth(0.72, 1, k); n.rotation.set(lerp(Math.asin(clamp(_a.y, -1, 1)) * 0.8, 0.06, f), base.rumbo + d * (1 - f), d * 0.35 * (1 - f) + Math.sin(k * 9) * 0.04 * (1 - f), 'YXZ'); return n; }
  const TRAS = V3();
  function camEntrada(k, dt, ini) { // detrás y a un lado, a tres cuerpos de distancia; se suaviza el giro, no el avance
    const n = poseEntrada(k); _c.set(lado * lerp(3.6, 8.5, k), lerp(2.4, 4.2, k), lerp(13.5, 11.5, k)); _c.applyEuler(_e.set(0, n.rotation.y, 0)); if (ini) TRAS.copy(_c); else TRAS.lerp(_c, damp(3.2, dt)); camera.position.copy(n.position).add(TRAS); camera.position.y = Math.max(camera.position.y, alt(camera.position.x, camera.position.z, 3)); MIR.copy(n.position).addScaledVector(adelante, 7 * k); MIR.y -= 0.4 + 2.6 * k; mirarA(MIR);
  }
  const PUESTO = V3(); { let mejor = -1e9; for (let i = 0; i < 24; i++) { const a = base.rumbo + i / 24 * TAU, x = Math.cos(a) * 9.6, z = Math.sin(a) * 9.6; const n = -Math.abs(Math.cos(a) * adelante.x + Math.sin(a) * adelante.z) * 3 - (Math.cos(a) * visAd.x + Math.sin(a) * visAd.z) * 1.5; if (n > mejor) { mejor = n; PUESTO.set(x, base.yD + 1.25, z); } } }
  const OJO0 = V3(base.puerta.x, 0, base.puerta.z), CAB = V3(1.0, 0.1, -1.5).applyAxisAngle(V3(0, 1, 0), base.rumbo).add(V3(0, yB, 0)); // junto a la cabina: por ahí se sale y se entra
  const salta = () => T.saltar && (!opts._lista || opts._lista()); // el suelo de la llegada se hace durante la bajada: quien la salta espera a que esté
  function reglas(dt) {
    t += dt; const n = base.nave, e = base.est;
    if (modo === 'entrada') {
      const D = 6.4, k = clamp(t / D, 0, 1), kk = 1 - Math.pow(1 - k, 1.7); e.posada = false; e.tren = 0; e.rampa = 0; e.cola = 1; e.vel = lerp(0.55, 0.12, kk); e.alas = smooth(0.42, 0.98, k); camEntrada(kk, dt, t === dt); const calor = clamp(P.densAtmo, 0, 1) * smooth(0.02, 0.12, k) * (1 - smooth(0.32, 0.52, k)); hud?.cine({ texto: calor > 0.25 ? 'Entrada atmosférica' : `Piloto automático · aproximación a ${P.nombre}`, sub: calor > 0.25 ? `Casco a ${fmtNum(900 + 1400 * calor)} °C` : `Altitud ${fmtNum(Math.max(0, n.position.y - base.yD - base.EJE))} m`, calor });
      const sac = calor * 0.35 + 0.02; camera.position.x += (Math.random() - 0.5) * sac; camera.position.y += (Math.random() - 0.5) * sac; audio?.motor?.(0.5 + calor * 0.5); if (k >= 1 || salta()) return fase(salta() ? 'a-tierra' : 'descenso');
    } else if (modo === 'descenso') {
      const D = 4.4, k = clamp(t / D, 0, 1), kk = easeOut(k); e.posada = false; e.tren = smooth(0.12, 0.5, k); e.alas = 1; e.rampa = 0; e.cola = 1 - 0.55 * smooth(0.7, 1, k); e.vel = lerp(0.34, 0.04, k); n.position.set(0, yB + 19 * (1 - kk), 0); n.rotation.set(0.06 * (1 - k), base.rumbo + 0.5 * lado * (1 - ease(k)), Math.sin(t * 1.7) * 0.035 * (1 - k), 'YXZ'); if (k > 0.36 && !T.polvo) { T.polvo = true; base.levantarPolvo(); }
      camera.position.copy(PUESTO); camera.position.y += Math.sin(t * 0.7) * 0.03; MIR.copy(n.position); MIR.y -= 0.35; mirarA(MIR); hud?.cine({ texto: 'La Libélula saca las patas', sub: `Altitud ${fmtNum(19 * (1 - kk), 1)} m · ${P.nombre}` }); audio?.motor?.(0.75 * (1 - k * 0.6)); if (k >= 1 || salta()) return fase(salta() ? 'a-tierra' : 'desembarco');
    } else if (modo === 'desembarco') {
      const D = 2.8, k = clamp(t / D, 0, 1), kk = ease(k); e.rampa = smooth(0, 0.2, k); pos.set(OJO0.x, base.yD, OJO0.z); st.ojo = pos.y; _a.set(pos.x, pos.y + OJO, pos.z); camera.position.copy(CAB).lerp(_a, kk); camera.position.y += Math.sin(kk * Math.PI) * 0.22; camera.rotation.set(st.pitch, st.yaw, 0); hud?.cine({ texto: P.nombre, sub: P.tipoNombre, grande: true }); if (k >= 1 || (T.saltar && t > 0.3)) return fase('a-tierra');
    } else if (modo === 'embarque') { // por la escalerilla, hasta la cabina
      const D = 1.5, k = clamp(t / D, 0, 1), kk = ease(k); _a.set(pos.x, st.ojo + OJO, pos.z); camera.position.copy(_a).lerp(CAB, kk); camera.position.y += Math.sin(kk * Math.PI) * 0.22; camera.rotation.set(st.pitch, st.yaw, 0); hud?.cine({ texto: 'Subiendo a bordo', sub: P.nombre }); if (k >= 1 || T.saltar) return fase('despegue');
    } else if (modo === 'despegue') {
      // arranca al segundo intento: la cola se enciende, se apaga, y a la segunda sube
      const E = 1.9, A = 2.3, B = 4.0, v = t - E; e.posada = t < 0.15; e.rampa = Math.max(0, 1 - t * 3); e.cola = t < 0.75 ? smooth(0.1, 0.6, t) * 0.62 * (1 - smooth(0.62, 0.75, t)) : smooth(0.95, 1.8, t); e.alas = 1; e.tren = 1; if (!T.polvo2 && v > 0) { T.polvo2 = true; base.levantarPolvo(); }
      if (v < 0) { const r = e.cola * 0.012; n.position.set(0, yB + Math.sin(t * 41) * r, 0); n.rotation.set(0, base.rumbo, Math.sin(t * 37) * r * 0.5, 'YXZ'); e.vel = e.cola * 0.25; }
      else if (v < A) { const k = v / A; n.position.set(0, yB + k * k * 24, 0); n.rotation.set(0.03 * k, base.rumbo, Math.sin(t * 2.3) * 0.03, 'YXZ'); e.vel = 0.25 + k * 0.35; e.tren = 1 - smooth(0.45, 1, k); }
      else { const k = Math.min(1, (v - A) / B), q = k * k; n.position.set(0, yB + 24 + 60 * k + 520 * q, 0).addScaledVector(adelante, 30 * k + 780 * q); n.rotation.set(0.03 + 0.62 * smooth(0, 0.45, k), base.rumbo, Math.sin(t * 2.3) * 0.03 * (1 - k), 'YXZ'); e.vel = 0.6 + 0.4 * k; e.tren = 0; e.alas = 1 - smooth(0.12, 0.5, k); }
      if (t < 0.02 + dt) camera.position.copy(PUESTO); MIR.copy(n.position); MIR.y -= 0.3; mirarA(MIR, t < 0.05 ? 1 : damp(7, dt)); if (v > 0) camera.position.y += Math.random() * 0.012 * smooth(2.5, 0.5, v); hud?.cine(v < -0.95 ? { texto: 'Primer intento', sub: 'La Libélula siempre arranca al segundo' } : v < 0 ? { texto: 'Segundo intento', sub: P.nombre } : { texto: `Despegando de ${P.nombre}`, sub: `Altitud ${fmtNum(Math.max(0, n.position.y - yB))} m` }); audio?.motor?.(v < 0 ? e.cola * 0.6 : Math.min(1, 0.6 + v * 0.2) * (1 - smooth(4.6, 6.2, v))); if (v > A + B - 0.9 && !T.negro) { T.negro = true; hud?.negro?.(true); }
      if (v > A + B || T.saltar && t > 0.4) return fase('fin');
    }
    return null;
  }
  function fase(m) {
    t = 0; T.saltar = false; if (m === 'a-tierra') { base.posada(); pos.set(OJO0.x, base.yD, OJO0.z); vel.set(0, 0, 0); st.ojo = pos.y; st.enSuelo = true; st.golpe = 0; m = 'a-pie'; audio?.motor?.(0); hud?.cine(null); hud?.bienvenida?.(); evento('aterrizado', { planeta: P.nombre, seed: P.seed, tipo: P.tipoNombre }); }
    if (m === 'desembarco') { base.posada(); st.yaw = base.vista; st.pitch = -0.08; audio?.motor?.(0); } if (m === 'embarque') { T.polvo2 = false; audio?.pitido?.('ok'); if (document.pointerLockElement === el) document.exitPointerLock?.(); }
    if (m === 'despegue') { base.posada(); hud?.fundido?.(); } modo = m; return m;
  }
  function subir() { if (terrenal()) embarcar = true; }
  function volver() { if (!terrenal()) { T.saltar = true; return; } if (Math.hypot(pos.x, pos.z) < base.R + 8) embarcar = true; else hud?.aviso(`La Libélula te espera a ${fmtNum(Math.hypot(pos.x, pos.z))} m. Sigue el haz de luz`, 'lejos'); }

  /* --- cámara --- */
  let tMira = 0;
  function camaraPie(dt) {
    const dy = pos.y - st.ojo; st.ojo = st.enSuelo ? lerp(st.ojo, pos.y, damp(Math.abs(dy) > 0.9 ? 9 : 16, dt)) : pos.y; st.bob = lerp(st.bob, st.enSuelo ? clamp(st.rapidez / V_CORRER, 0, 1) : 0, damp(8, dt)); st.golpe = Math.max(0, st.golpe - dt * 2.6);
    const f = st.paso * Math.PI, y = st.ojo + OJO + Math.abs(Math.sin(f)) * 0.055 * st.bob - 0.03 * st.bob - Math.sin(st.golpe * Math.PI) * 0.28 * st.golpe; const lx = Math.sin(f) * 0.03 * st.bob; const lat = vel.x * Math.cos(st.yaw) - vel.z * Math.sin(st.yaw); st.giro = lerp(st.giro, clamp(-lat * 0.0022, -0.02, 0.02), damp(6, dt));
    camera.position.set(pos.x + Math.cos(st.yaw) * lx, y, pos.z - Math.sin(st.yaw) * lx); camera.rotation.set(st.pitch, st.yaw, st.giro + (st.propulsor > 0.2 ? (Math.random() - 0.5) * 0.002 : 0)); const fov = (opts.fov || 72) + (st.corriendo && st.rapidez > 5 ? 5 : 0) + st.propulsor * 3; if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = lerp(camera.fov, fov, damp(6, dt)); camera.updateProjectionMatrix(); }
  }
  function luces() {
    const cam = camera.position; luz.length = 0; if (flora) flora.luces(cam, 6, luz); base.luces(cam, luz); fauna?.luces?.(cam, luz); cuevas?.luces?.(cam, luz); if (st.propulsor > 0.05 && terrenal()) luz.push({ f: 1.2, x: pos.x, y: pos.y + 0.3, z: pos.z, r: 7, k: 1.6 * st.propulsor, c: T.cProp || (T.cProp = new THREE.Color(0.6, 0.55, 1)) });
    luz.sort((a, b) => b.f - a.f); const n = Math.min(MAX_PUNTOS, luz.length); U.uPtN.value = n; const noche = cuevas ? Math.max(U.uNight.value, 1 - cuevas.luzExterior(cam)) : U.uNight.value; for (let i = 0; i < n; i++) { const l = luz[i]; U.uPtPos.value[i].set(l.x, l.y, l.z, l.r); U.uPtCol.value[i].copy(l.c).multiplyScalar(l.k * (0.10 + 1.5 * noche) * smooth(0, 0.12, l.f)); }
    const auto = noche > 0.62; const enc = terrenal() || modo === 'desembarco' ? (st.linterna ?? auto) : false; U.uLampOn.value = lerp(U.uLampOn.value, enc ? 1 : 0, 0.12);
  }

  camEntrada(0, 0, true);
  const directo = opts.llegada === 'directa';
  return {
    st, pos, descubiertos,
    get modo() { return modo; }, get embarcado() { return !terrenal(); }, get mira() { return mira.obj; }, get escaneo() { return escaneo; }, get cercaNave() { return terrenal() && juntoPuerta(); }, get totalEspecies() { return Math.max(totalEsp, descubiertos.size); },
    /** Dónde interesa tener el detalle cargado (la plataforma, durante las secuencias). */
    sitio: V3(0, base.yD + 3, 0), directo, get prisa() { return T.saltar && !salta(); },
    enSecuencia: () => !terrenal() && modo !== 'desembarco',
    empezar() { if (directo) { fase('a-tierra'); return 'a-pie'; } if (hud) hud.cine({ texto: `Piloto automático · aproximación a ${P.nombre}`, sub: '' }); return fase('entrada'); },
    update(dt, estado) {
      if (estado === 'cargando') { if (directo) { camera.position.set(pos.x, pos.y + OJO, pos.z); camera.rotation.set(st.pitch, st.yaw, 0); } else camEntrada(0, 0, true); camera.updateMatrixWorld(); return null; }
      if (estado === 'fin') return { estado }; let nuevo = null;
      if (terrenal()) {
        if (embarcar) { embarcar = false; nuevo = fase('embarque'); }
        else {
          if (dt > 0) { buscarObstaculos(); const n = Math.max(1, Math.ceil(dt / 0.0168)); for (let i = 0; i < n; i++) paso(dt / n); }
          camaraPie(dt || 0.0001); U.uPie.value.set(pos.x, pos.y, pos.z); tMira -= dt; if (tMira <= 0) { tMira = 0.14; mira.obj = objetivo(); }
          if (escaneo) { escaneo.t += dt; if (escaneo.t > 0.55) { const o = escaneo.o; escaneo = null; terminarEscaneo(o); } }
        }
      } else { nuevo = reglas(dt); if (modo === 'desembarco') { camera.rotation.set(st.pitch, st.yaw, 0); } }
      luces(); camera.updateMatrixWorld(); return { estado: nuevo || modo };
    },
    get cols() { return cols; }, usar, subir, volver, linterna, pausar(v) { pausado = v; tecla.clear(); mandos?.setEnabled?.(!v); if (v && document.pointerLockElement === el) document.exitPointerLock?.(); },
    teletransportar(x, z, yaw) { pos.set(x, 0, z); refCol.x = 1e9; buscarObstaculos(); pos.y = sueloEn(x, z, 1e4); if (agua && pos.y < -1.3) pos.y = -1.3; vel.set(0, 0, 0); st.ojo = pos.y; st.enSuelo = true; if (yaw != null) st.yaw = yaw; if (modo !== 'a-pie') { base.posada(); hud?.cine(null); modo = 'a-pie'; } camaraPie(0.0001); return modo; },
    estadoPublico() { return { x: pos.x, y: pos.y, z: pos.z, yaw: st.yaw, pitch: st.pitch, enSuelo: st.enSuelo, nadando: st.nadando, combustible: st.combustible, linterna: U.uLampOn.value > 0.5, velocidad: st.rapidez, distanciaNave: Math.hypot(pos.x, pos.z), descubiertos: descubiertos.size, modo }; },
    pulsar(c, v = true) { if (v) { tecla.add(c); if (c === 'Space') saltar = true; } else tecla.delete(c); },
    dispose() { vivo = false; if (document.pointerLockElement === el) document.exitPointerLock?.(); for (const [o, ev, fn, op] of oir) o.removeEventListener(ev, fn, op); mandos?.dispose?.(); },
  };
}

/* ---------------------------------------------------------------------
   Interfaz: ficha del planeta, brújula, mira, avisos, escáner, barras de
   cine y ayuda. Usa las variables de estilo de la nave si existen.
   --------------------------------------------------------------------- */
const CSS_HUD = `
.sp-hud{position:absolute;inset:0;z-index:1;pointer-events:none;overflow:hidden;font-family:var(--f-body,"Exo 2",system-ui,sans-serif);color:var(--text,#e9e2ff);--sp-pan:var(--panel-denso,rgba(18,12,36,.9));--sp-lin:var(--line,rgba(170,140,255,.28));--sp-ap:var(--muted,#a99cd6);--sp-ac:var(--accent,#b59bff);--sp-gl:var(--glow,#7fd6ff);--sp-d:var(--f-display,"Orbitron","Exo 2",sans-serif);--sp-m:var(--f-mono,"JetBrains Mono",ui-monospace,monospace);-webkit-user-select:none;user-select:none;-webkit-text-size-adjust:100%;text-size-adjust:100%}
.sp-hud *{box-sizing:border-box}
.sp-juego{position:absolute;inset:0;transition:opacity .6s}
.sp-hud.sp-encine .sp-juego{opacity:0}
.sp-cab{position:absolute;left:max(18px,env(safe-area-inset-left,0px));top:calc(16px + env(safe-area-inset-top,0px));max-width:min(330px,calc(50% - min(190px,22vw) - 34px));padding:11px 16px 12px;border:1px solid var(--sp-lin);border-radius:12px;background:var(--sp-pan)}
.sp-cab h2{margin:0;font:700 19px/1.15 var(--sp-d);letter-spacing:.06em;color:#fff}
.sp-cab p{margin:5px 0 0;font:500 12px/1.55 var(--sp-m);color:var(--sp-ap)}
.sp-cab p b{font-weight:600;color:var(--text,#e9e2ff)}
.sp-bru{position:absolute;left:50%;top:calc(17px + env(safe-area-inset-top,0px));margin-top:-3px;transform:translateX(-50%);width:calc(min(380px,44vw) + 12px);height:52px;padding:2px 5px;border:1px solid var(--sp-lin);border-radius:12px;background:var(--sp-pan)}
.sp-bru canvas{width:100%;height:100%;display:block;-webkit-mask-image:linear-gradient(90deg,transparent,#000 18%,#000 82%,transparent);mask-image:linear-gradient(90deg,transparent,#000 18%,#000 82%,transparent)}
body:has(.sp-hud.sp-encine) .cm-root{display:none}
.sp-mira{position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:rgba(255,255,255,.75);box-shadow:0 0 0 1px rgba(10,5,25,.5);transition:transform .15s,background .15s}
.sp-mira.sp-on{transform:scale(1.5);background:var(--sp-gl)}
.sp-marco{position:absolute;left:0;top:0;opacity:0;transition:opacity .18s;will-change:transform}
.sp-marco i{position:absolute;width:12px;height:12px;border:2px solid var(--sp-gl)}
.sp-marco i:nth-child(1){left:0;top:0;border-right:0;border-bottom:0}.sp-marco i:nth-child(2){right:0;top:0;border-left:0;border-bottom:0}.sp-marco i:nth-child(3){left:0;bottom:0;border-right:0;border-top:0}.sp-marco i:nth-child(4){right:0;bottom:0;border-left:0;border-top:0}
.sp-marco span{position:absolute;left:0;top:100%;margin-top:7px;white-space:nowrap;font:600 12px var(--sp-m);color:#fff;text-shadow:0 1px 6px rgba(5,2,16,.95)}
.sp-marco em{display:block;height:2px;width:0;margin-top:4px;background:var(--sp-gl)}
.sp-prompt{position:absolute;left:50%;bottom:calc(92px + env(safe-area-inset-bottom,0px));transform:translate(-50%,8px);opacity:0;transition:opacity .2s,transform .2s;padding:9px 16px;border:1px solid var(--sp-lin);border-radius:999px;background:var(--sp-pan);font:600 13px var(--sp-m);white-space:nowrap}
.sp-prompt.sp-on{opacity:1;transform:translate(-50%,0)}
.sp-prompt kbd,.sp-ayu kbd{display:inline-block;min-width:20px;padding:2px 6px;margin-right:6px;border:1px solid var(--sp-lin);border-radius:5px;background:rgba(181,155,255,.14);font:600 11px var(--sp-m);color:#fff;text-align:center}
.sp-avisos{position:absolute;left:50%;bottom:calc(142px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:8px;width:max-content;max-width:calc(100vw - 32px)}
.sp-avisos div{max-width:min(520px,100%);padding:10px 16px;border:1px solid var(--sp-ac);border-radius:22px;background:var(--sp-pan);box-shadow:0 0 24px rgba(181,155,255,.25);font:600 13px/1.4 var(--sp-m);letter-spacing:.04em;text-align:center;text-wrap:balance;animation:sp-sube .3s ease both}
.sp-avisos div.sp-fuera{opacity:0;transition:opacity .4s}
@keyframes sp-sube{from{opacity:0;transform:translateY(8px)}}
.sp-prop{position:absolute;left:50%;bottom:calc(70px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);width:150px;height:5px;border-radius:3px;background:rgba(18,12,36,.6);box-shadow:0 0 0 1px var(--sp-lin);opacity:0;transition:opacity .3s}
.sp-prop i{display:block;height:100%;border-radius:3px;background:linear-gradient(90deg,var(--sp-ac),var(--sp-gl));transform-origin:0 50%}
.sp-ficha{position:absolute;right:max(18px,env(safe-area-inset-right,0px));top:calc(78px + env(safe-area-inset-top,0px));width:min(290px,calc(100vw - 36px));padding:14px 16px 15px;border:1px solid var(--sp-lin);border-radius:12px;background:var(--sp-pan);opacity:0;transform:translateX(16px);transition:opacity .3s,transform .3s}
.sp-ficha.sp-on{opacity:1;transform:none}
.sp-ficha small{font:600 11px var(--sp-m);letter-spacing:.08em;color:var(--sp-gl)}
.sp-ficha h3{margin:4px 0 0;font:700 17px/1.2 var(--sp-d);letter-spacing:.03em;color:#fff}
.sp-ficha em{display:block;margin-top:3px;font:italic 400 14px var(--f-body,"Exo 2",system-ui,sans-serif);color:var(--sp-ap)}
.sp-ficha dl{display:grid;grid-template-columns:auto 1fr;gap:3px 14px;margin:10px 0 0;font:500 12px/1.5 var(--sp-m)}
.sp-ficha dt,.sp-ficha dd{margin:0;font:inherit}.sp-ficha dt{color:var(--sp-ap)}.sp-ficha dd{text-align:right}
.sp-ayu{position:absolute;left:max(18px,env(safe-area-inset-left,0px));bottom:calc(18px + env(safe-area-inset-bottom,0px));display:flex;flex-wrap:wrap;gap:6px 16px;max-width:min(620px,calc(100vw - 36px));font:500 12px/1.9 var(--sp-m);color:var(--text,#e9e2ff);padding:9px 14px;border:1px solid var(--sp-lin);border-radius:12px;background:var(--sp-pan);opacity:0;transition:opacity .5s}
.sp-ayu.sp-on{opacity:1}
.sp-cine{position:absolute;inset:0;opacity:0;transition:opacity .5s}
.sp-hud.sp-encine .sp-cine{opacity:1}
.sp-cine::before,.sp-cine::after{content:"";position:absolute;left:0;right:0;height:0;background:#05030c;transition:height .7s cubic-bezier(.2,.7,.2,1)}
.sp-cine::before{top:0}.sp-cine::after{bottom:0}
.sp-hud.sp-encine .sp-cine::before,.sp-hud.sp-encine .sp-cine::after{height:min(11vh,96px)}
.sp-cine div{position:absolute;left:24px;right:24px;bottom:calc(min(11vh,96px) + 20px);text-align:center;text-shadow:0 2px 14px rgba(5,2,16,.9)}
.sp-cine b{display:block;font:700 clamp(16px,2.2vw,24px)/1.25 var(--sp-d);letter-spacing:.05em;color:#fff}
.sp-cine span{display:block;margin-top:6px;font:600 13px var(--sp-m);color:#ddd3ff}
.sp-cine.sp-gran b{font-size:clamp(26px,4.4vw,52px);letter-spacing:.08em}
.sp-cine u{position:absolute;right:max(20px,env(safe-area-inset-right,0px));bottom:calc(min(11vh,96px)/2 - 8px);z-index:1;font:500 12px var(--sp-m);color:var(--sp-ap);text-decoration:none}
.sp-calor{position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse at 50% 55%,transparent 32%,rgba(255,120,50,.34) 72%,rgba(255,190,120,.62) 100%);mix-blend-mode:screen}
.sp-negro{position:absolute;inset:0;background:#05030c;opacity:0;transition:opacity .75s}
.sp-golpe{position:absolute;inset:0;opacity:0;background:radial-gradient(ellipse at 50% 50%,transparent 40%,rgba(255,90,20,.65))}
.sp-raton{position:absolute;left:50%;top:calc(50% + 44px);transform:translateX(-50%);padding:8px 14px;border-radius:999px;background:var(--sp-pan);border:1px solid var(--sp-lin);font:500 12px var(--sp-m);white-space:nowrap;opacity:0;transition:opacity .4s}
.sp-raton.sp-on{opacity:1}
.sp-salir{position:absolute;pointer-events:auto;top:calc(14px + env(safe-area-inset-top,0px));right:max(16px,env(safe-area-inset-right,0px));z-index:3;padding:10px 16px;border-radius:999px;border:1px solid var(--sp-lin);background:var(--sp-pan);color:var(--text,#e9e2ff);font:600 13px var(--sp-m);cursor:pointer}
.sp-salir:hover{border-color:var(--sp-ac)}.sp-salir:focus-visible{outline:2px solid var(--sp-gl);outline-offset:2px}
@media (max-width:1000px){.sp-cab h2{font-size:16px}.sp-cab p{font-size:11px}}
@media (max-width:820px){.sp-cab{max-width:min(300px,calc(100% - 236px));padding:8px 13px 9px}.sp-cab h2{font-size:15px}.sp-cab p{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sp-cab .sp-extra,.sp-cab p:last-child{display:none}.sp-bru{width:calc(min(300px,70vw) + 12px);height:46px}.sp-ficha{width:min(250px,64vw)}}
/* ventana estrecha: tarjeta, brújula y ficha van una debajo de otra, así que un nombre de dos líneas empuja a las demás en vez de quedar debajo. */
@media (max-width:820px) and (min-height:481px){.sp-hud :is(.sp-cab,.sp-bru,.sp-ficha){position:static}.sp-cab{width:fit-content;margin:calc(16px + env(safe-area-inset-top,0px)) 0 0 max(18px,env(safe-area-inset-left,0px))}.sp-bru{margin:10px auto 0;transform:none}.sp-ficha{margin:9px max(18px,env(safe-area-inset-right,0px)) 0 auto}}
@media (pointer:coarse){.sp-ayu{display:none}.sp-prompt{bottom:calc(196px + env(safe-area-inset-bottom,0px))}.sp-avisos{bottom:calc(244px + env(safe-area-inset-bottom,0px))}.sp-prop{bottom:calc(178px + env(safe-area-inset-bottom,0px))}.sp-salir{min-height:44px}}
/* teléfono tumbado: no hay alto para apilarlas, pero caben las tres en fila; la ficha va compacta y a la izquierda de los botones, que si no tapan sus datos */
@media (max-height:480px){.sp-hud .sp-ficha{top:calc(70px + env(safe-area-inset-top,0px));padding:10px 14px 11px}.sp-ficha dl{margin-top:6px}}
@media (max-width:820px) and (max-height:480px){.sp-cab{max-width:calc(50% - min(150px,19vw) - 34px)}.sp-hud .sp-bru{top:calc(17px + env(safe-area-inset-top,0px));width:calc(min(300px,38vw) + 12px)}}
@media (pointer:coarse) and (max-height:480px){.sp-prompt{bottom:66px}.sp-avisos{bottom:112px}.sp-prop{bottom:50px}.sp-hud .sp-ficha{right:calc(90px + max(18px,env(safe-area-inset-right,0px)));width:min(290px,calc(50vw - 126px))}}
/* de pie, la indicación se parte en dos líneas antes que meterse debajo de los botones */
@media (pointer:coarse) and (max-width:480px){.sp-prompt{width:max-content;max-width:calc(100% - 204px);white-space:normal;text-align:center;text-wrap:balance;border-radius:18px}.sp-avisos{bottom:calc(264px + env(safe-area-inset-bottom,0px))}}
@media (prefers-reduced-motion:reduce){.sp-hud *{animation:none!important;transition-duration:.01s!important}}
`;

function crearHUD(lienzo, P, opts) {
  const padre = opts.contenedor || lienzo.parentElement || document.body; if (!document.getElementById('sp-css')) { const s = document.createElement('style'); s.id = 'sp-css'; s.textContent = CSS_HUD; document.head.appendChild(s); }
  const tactil = !!opts.controles?.isTouchDevice?.() || !!opts.tactil; const raiz = document.createElement('div'); raiz.className = 'sp-hud sp-encine'; const nodo = (t, c, p, h) => { const n = document.createElement(t); if (c) n.className = c; if (h != null) n.innerHTML = h; p.appendChild(n); return n; };
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const calor = nodo('div', 'sp-calor', raiz), golpe = nodo('div', 'sp-golpe', raiz), juego = nodo('div', 'sp-juego', raiz);
  const cab = nodo('div', 'sp-cab', juego); nodo('h2', '', cab).textContent = P.nombre; nodo('p', '', cab, `<b>${esc(P.tipoNombre)}</b>`); nodo('p', 'sp-extra', cab, `Gravedad <b>${fmtNum(P.gravedad, 2)} g</b> · <b>${fmtNum(P.temperatura)} °C</b><br>Atmósfera ${esc(P.atmosferaTxt)}`); const linea = nodo('p', '', cab);
  const bru = nodo('div', 'sp-bru', juego), cv = nodo('canvas', '', bru), cx = cv.getContext('2d'); cv.style.position = 'static'; /* la página puede tener una regla para sus lienzos */ const mira = nodo('div', 'sp-mira', juego); const marco = nodo('div', 'sp-marco', juego, '<i></i><i></i><i></i><i></i><span></span>'), rot = marco.querySelector('span');
  const ficha = nodo('div', 'sp-ficha', juego), prompt = nodo('div', 'sp-prompt', juego), avisos = nodo('div', 'sp-avisos', juego); avisos.setAttribute('role', 'status'); avisos.setAttribute('aria-live', 'polite'); const prop = nodo('div', 'sp-prop', juego, '<i></i>'), barra = prop.firstChild; const raton = nodo('div', 'sp-raton', juego); raton.textContent = 'Haz clic para mirar con el ratón';
  const ayu = nodo('div', 'sp-ayu', juego, [['W A S D', 'andar'], ['Mayús', 'correr'], ['Espacio', 'saltar; mantén para el propulsor'], ['E', 'usar y escanear'], ['F', 'linterna'], ['T', 'acelerar el tiempo'], ['L', 'despegar'], ['H', 'ayuda']].map(([k, t]) => `<span><kbd>${k}</kbd>${t}</span>`).join(''));
  const cine = nodo('div', 'sp-cine', raiz), caja = nodo('div', '', cine), cT = nodo('b', '', caja), cS = nodo('span', '', caja), cU = nodo('u', '', cine); cU.textContent = tactil ? 'Toca para saltar' : 'Espacio para saltar'; const negro = nodo('div', 'sp-negro', raiz);
  let salir = null; if (opts.botonVolver) { salir = nodo('button', 'sp-salir', raiz); salir.type = 'button'; salir.textContent = '⟵ Volver a la nave'; salir.onclick = () => opts._salir?.(); }
  padre.appendChild(raiz); if (getComputedStyle(padre).position === 'static' && padre !== document.body) padre.style.position = 'relative'; else if (padre === document.body) raiz.style.position = 'fixed';
  let enCine = true, tFicha = 0, tAyuda = 0, tNegro = 0, tHora = 0, tHola = 0, hola = '', ultimo = {}, conRaton = false, arrastra = false, ayudaVista = false; const vistos = new Map(); const _p = V3();
  const texto = (n, s) => { if (n._t !== s) { n._t = s; n.textContent = s; } }; const clase = (n, c, v) => { if (n['_' + c] !== v) { n['_' + c] = v; n.classList.toggle(c, v); } };
  // el mismo aviso no se repite en 2,6 s; con id null sale siempre (al pulsar T dos veces seguidas hay que decir que el tiempo vuelve a ser el normal)
  function aviso(s, id = s) { const t = now(); if (id && vistos.has(id) && t - vistos.get(id) < 2600) return; vistos.set(id, t); if (opts.avisar) { opts.avisar(s); return; } while (avisos.children.length > 2) avisos.firstChild.remove(); const d = nodo('div', '', avisos); d.textContent = s; setTimeout(() => { d.classList.add('sp-fuera'); setTimeout(() => d.remove(), 450); }, 3600); }
  const RUMBOS = [[0, 'N'], [45, 'NE'], [90, 'E'], [135, 'SE'], [180, 'S'], [225, 'SO'], [270, 'O'], [315, 'NO']];
  function brujula(j, campo, base) {
    const dpr = Math.min(2, globalThis.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight; if (!w) return; if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); } cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, w, h);
    const rumbo = -j.yaw * 180 / Math.PI, amp = 120, dif = (a) => { let d = (a - rumbo) % 360; if (d > 180) d -= 360; if (d < -180) d += 360; return d; }; const X = (d) => w / 2 + d / amp * w; cx.textAlign = 'center'; cx.shadowColor = 'rgba(5,2,16,.9)'; cx.shadowBlur = 4;
    for (let a = 0; a < 360; a += 15) { const d = dif(a); if (Math.abs(d) > amp / 2) continue; const r = RUMBOS.find((q) => q[0] === a); if (r) { cx.fillStyle = r[1].length === 1 ? '#fff' : '#cfc3f5'; cx.font = `600 ${r[1].length === 1 ? 14 : 11}px ${getFont()}`; cx.fillText(r[1], X(d), 14); } else { cx.fillStyle = 'rgba(200,185,255,.55)'; cx.fillRect(X(d) - 0.5, 6, 1, 6); } }
    // la cueva más cercana y la nave: si caen casi en el mismo sitio (las dos detrás, por ejemplo) se separan lo justo para leerse
    const tope = amp / 2 - 21, marcas = []; const marca = (x, z, col, forma) => { const dx = x - j.x, dz = z - j.z, d = dif(Math.atan2(dx, -dz) * 180 / Math.PI); marcas.push({ d, px: X(clamp(d, -tope, tope)), dist: Math.hypot(dx, dz), col, forma }); };
    const c = campo.cuevas.filter((q) => Math.hypot(q.cx - j.x, q.cz - j.z) < 900).sort((a, b) => Math.hypot(a.cx - j.x, a.cz - j.z) - Math.hypot(b.cx - j.x, b.cz - j.z))[0]; if (c) marca(c.ex ?? c.cx, c.ez ?? c.cz, '#7fd6ff', 'cueva'); if (j.distanciaNave > base.R * 0.7) marca(0, 0, '#e0d5ff', 'nave');
    if (marcas.length > 1) { const [a, b] = marcas, falta = 42 - Math.abs(a.px - b.px); if (falta > 0) { const q = a.d < b.d ? falta / 2 : -falta / 2; a.px -= q; b.px += q; const sobra = Math.max(0, Math.max(a.px, b.px) - X(tope)) + Math.min(0, Math.min(a.px, b.px) - X(-tope)); a.px -= sobra; b.px -= sobra; } }
    for (const { px, dist, col, forma } of marcas) { cx.fillStyle = col; cx.beginPath(); if (forma === 'nave') { cx.moveTo(px, 18); cx.lineTo(px + 5, 27); cx.lineTo(px, 24.5); cx.lineTo(px - 5, 27); } else { cx.arc(px, 23, 3.4, Math.PI, 0); cx.lineTo(px + 3.4, 27); cx.lineTo(px - 3.4, 27); } cx.fill(); cx.font = `500 10px ${getFont()}`; cx.fillText(dist < 1000 ? Math.round(dist) + ' m' : (dist / 1000).toFixed(1).replace('.', ',') + ' km', px, 38); }
  }
  let fuente = ''; const getFont = () => fuente || (fuente = getComputedStyle(raiz).getPropertyValue('--sp-m') || 'monospace');
  return {
    raiz, aviso,
    cine(o) { if (!o) { enCine = false; clase(raiz, 'sp-encine', false); calor.style.opacity = 0; return; } enCine = true; clase(raiz, 'sp-encine', true); clase(cine, 'sp-gran', !!o.grande); texto(cT, o.texto || ''); texto(cS, o.sub || ''); calor.style.opacity = (o.calor || 0).toFixed(2); },
    // a bordo, al aterrizar salen los avisos de la nave: el de la gravedad espera a que se vayan
    bienvenida() { if (!ayudaVista) { ayudaVista = true; tAyuda = 14; } hola = P.gravedad < 0.55 ? `Gravedad ${fmtNum(P.gravedad, 2)} g: se salta muy alto` : P.gravedad > 1.6 ? `Gravedad ${fmtNum(P.gravedad, 1)} g: el traje ayuda a andar` : ''; tHola = hola ? opts.avisar ? 5.5 : 0.6 : 0; },
    ayuda() { tAyuda = tAyuda > 0 ? 0 : 14; }, ayudaArrastre() { arrastra = true; raton.textContent = 'Arrastra para mirar'; },
    raton(v) { conRaton = v; }, negro(v) { negro.style.opacity = v ? 1 : 0; }, fundido() { negro.style.transition = 'none'; negro.style.opacity = 1; tNegro = 0.08; }, golpe() { golpe.style.transition = 'none'; golpe.style.opacity = 1; requestAnimationFrame(() => { golpe.style.transition = 'opacity .9s'; golpe.style.opacity = 0; }); },
    ficha(o, nuevo, van, total) { ficha.innerHTML = `<small>${nuevo ? 'Descubrimiento nuevo' : esc(o.clase)}</small><h3>${esc(o.nombre)}</h3>${o.latin ? `<em>${esc(o.latin)}</em>` : ''}<dl><dt>Clase</dt><dd>${esc(o.clase)}</dd><dt>Altura</dt><dd>${fmtNum(o.alto, o.alto < 10 ? 1 : 0)} m</dd>${o.nota ? `<dt>Conducta</dt><dd>${esc(o.nota)}</dd>` : ''}<dt>Catálogo</dt><dd>${van} de ${total}</dd></dl>`; clase(ficha, 'sp-on', true); tFicha = 7; },
    pausa() {},
    update(dt, c) {
      const j = c.jugador, e = j.estadoPublico(); if (tNegro > 0) { tNegro -= dt; if (tNegro <= 0) { negro.style.transition = ''; negro.style.opacity = 0; } } if (tFicha > 0) { tFicha -= dt; if (tFicha <= 0) clase(ficha, 'sp-on', false); } if (tAyuda > 0) tAyuda -= dt; clase(ayu, 'sp-on', tAyuda > 0); if (enCine) return; if (tHola > 0 && (tHola -= dt) <= 0) aviso(hola);
      tHora -= dt; if (tHora <= 0) { tHora = 0.5; const h = Math.floor(c.hora), m = Math.floor((c.hora - h) * 60); texto(linea, `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} hora local · catálogo ${e.descubiertos}/${j.totalEspecies}`); }
      brujula(e, c.campo, c.base); barra.style.transform = `scaleX(${e.combustible.toFixed(3)})`; prop.style.opacity = e.combustible < 0.99 ? 1 : 0; clase(raton, 'sp-on', !conRaton && !tactil && (!arrastra || tAyuda > 0));
      const o = j.escaneo?.o || j.mira, cerca = j.cercaNave; const cam = c.camara; let ver = false;
      if (o && !cerca && cam && o.dist < (o.tipo === 'fauna' ? 90 : 26)) { _p.set(o.ref?.x ?? o.x, o.ref?.y ?? o.y, o.ref?.z ?? o.z).project(cam); if (_p.z < 1) { ver = true; const W = raiz.clientWidth, H = raiz.clientHeight, s = clamp(o.alto / Math.max(1, o.dist) * H * 0.55 / Math.tan(cam.fov * Math.PI / 360) * 0.5, 34, H * 0.42), x = (_p.x * 0.5 + 0.5) * W, y = (0.5 - _p.y * 0.5) * H; marco.style.width = marco.style.height = s.toFixed(0) + 'px'; marco.style.transform = `translate(${(x - s / 2).toFixed(1)}px,${(y - s / 2).toFixed(1)}px)`; const ya = j.descubiertos.has(o.clave), txt = j.escaneo ? 'Escaneando…' : ya ? o.nombre : 'Sin catalogar'; texto(rot, txt); marco.style.opacity = j.escaneo ? 1 : ya ? 0.35 : 0.8; } }
      if (!ver) marco.style.opacity = 0; clase(mira, 'sp-on', ver || cerca); const pt = cerca ? 'Subir a la Libélula' : ver && !j.escaneo && !j.descubiertos.has(o.clave) ? 'Escanear' : ''; if (pt !== ultimo.pt) { ultimo.pt = pt; if (pt) prompt.innerHTML = tactil ? `Usar: ${pt[0].toLowerCase()}${pt.slice(1)}` : `<kbd>E</kbd>${pt}`; clase(prompt, 'sp-on', !!pt); }
    },
    dispose() { raiz.remove(); },
  };
}

/* ---------------------------------------------------------------------
   Clima: lluvia, nieve, ceniza, arena, esporas, luciérnagas… alrededor de
   la cámara (una llamada de dibujo por tipo, todo se mueve en la GPU),
   jirones de niebla y polvo, gotas que salpican y rayos ramificados.
   El tiempo cambia despacio: calma, temporal y otra vez calma.
   --------------------------------------------------------------------- */
const TIEMPOS = {
  calma:     { nombre: 'Despejado' },
  lluvia:    { nombre: 'Lluvia', aviso: 'Empieza a llover', lluvia: 0.7, nubes: 0.35, gris: 0.6, bruma: 0.75, vis: 1500, caida: 0.004, viento: 1.0 },
  tormenta:  { nombre: 'Tormenta', aviso: 'Se acerca una tormenta', lluvia: 1, nubes: 0.5, gris: 0.95, bruma: 1, vis: 850, caida: 0.004, viento: 1.7, rayos: 2.2, jirones: 0.25 },
  electrica: { nombre: 'Tormenta eléctrica', aviso: 'Tormenta eléctrica: el aire huele a chispa', nubes: 0.5, gris: 0.9, bruma: 0.6, vis: 1800, caida: 0.004, viento: 1.4, rayos: 2.8, chispas: 0.8 },
  nevada:    { nombre: 'Nevada', aviso: 'Está nevando', nieve: 0.8, nubes: 0.35, gris: 0.55, tinte: 0.25, color: 'nieve', bruma: 0.9, vis: 700, caida: 0.006, viento: 0.6 },
  ventisca:  { nombre: 'Ventisca', aviso: 'Se levanta una ventisca', nieve: 1, nubes: 0.45, gris: 0.6, tinte: 0.8, color: 'nieve', bruma: 1, vis: 105, caida: 0.016, viento: 2.2, jirones: 1 },
  arena:     { nombre: 'Tormenta de arena', aviso: 'Se acerca una tormenta de arena', arena: 1, gris: 0.35, tinte: 0.95, color: 'arena', bruma: 1, vis: 85, caida: 0.018, viento: 2.3, jirones: 1 },
  calima:    { nombre: 'Calima', aviso: 'La calima cubre el horizonte', polvo: 1, gris: 0.2, tinte: 0.6, color: 'arena', bruma: 1, vis: 420, caida: 0.010, viento: 0.5, jirones: 0.35 },
  niebla:    { nombre: 'Niebla', aviso: 'Baja la niebla', nubes: 0.15, gris: 0.5, tinte: 0.35, color: 'niebla', bruma: 1, vis: 115, caida: 0.028, viento: 0.2, jirones: 0.8 },
  ceniza:    { nombre: 'Lluvia de ceniza', aviso: 'Llueve ceniza', ceniza: 1, brasas: 0.7, nubes: 0.45, gris: 0.85, tinte: 0.45, color: 'ceniza', bruma: 1, vis: 420, caida: 0.007, viento: 0.9, rayos: 1.2, jirones: 0.5 },
  viento:    { nombre: 'Vendaval', aviso: 'Se levanta el viento', viento: 2.0, hojas: 1, polvo: 1, bruma: 0.5, vis: 1600, caida: 0.01, jirones: 0.2 },
  diamantes: { nombre: 'Lluvia de diamantes', aviso: 'Llueven diamantes', diamantes: 1, nubes: 0.2, gris: 0.3, bruma: 0.5, vis: 1600, caida: 0.004, viento: 0.7 },
};
const CAMPOS_TIEMPO = ['lluvia', 'nieve', 'ceniza', 'arena', 'polvo', 'brasas', 'chispas', 'hojas', 'diamantes', 'nubes', 'gris', 'tinte', 'bruma', 'viento', 'rayos', 'jirones'];

/** Qué tiempo puede hacer en este planeta, con pesos. */
function tiemposDe(P, campo) {
  const m = new Map(), pon = (t, p) => m.set(t, Math.max(m.get(t) || 0, p)), T = P.temperatura, A = P.densAtmo, hay = (x) => P.clima.includes(x), diam = P.estilo === 'diamante'; if (A < 0.18) return m;
  if (hay('lluvia')) pon(diam ? 'diamantes' : T < -8 && campo.liquido?.tipo !== 'agua' ? 'nevada' : 'lluvia', 3); if (hay('tormenta')) pon(campo.liquido?.tipo === 'agua' ? 'tormenta' : 'electrica', 3); if (hay('rayos')) pon(P.arq === 'volcan' ? 'ceniza' : campo.liquido?.tipo === 'agua' ? 'tormenta' : 'electrica', 2.4);
  if (hay('niebla')) pon('niebla', 2); if (hay('viento')) pon('viento', 2); if (hay('ventisca')) pon('ventisca', 3); if (hay('calima')) pon('calima', 3); if (hay('arena')) pon('arena', 3);
  if (!P.estilo && !m.size) {
    const agua = campo.liquido?.tipo === 'agua' && T > -6 && T < 95;
    if (P.arq === 'desierto') { pon('arena', 2); pon('calima', 1.4); pon('viento', 1); } else if (P.arq === 'volcan') { pon('ceniza', 3); pon('viento', 0.5); } else if (T < -6 && A > 0.22) { pon('nevada', 2.4); pon('ventisca', A > 0.4 ? 1.8 : 0.8); } else if (agua) { pon('lluvia', 2.4); pon('tormenta', 1.6); if (P.arq === 'pantano' || P.arq === 'hongos' || P.arq === 'vergel') pon('niebla', 1.2); } else if (P.arq === 'rocoso' && A > 0.25) { pon('calima', 1.2); pon('viento', 1); }
  }
  return m;
}

const GLSL_GOTA_V = /* glsl */`
attribute vec4 aS;attribute vec2 aQ;
uniform int uTipo;uniform float uT,uDia,uCant,uGris,uSea,uFuera,uPx;
uniform vec3 uCaja,uDesp,uVel,uCol,uCol2,uSunCol;uniform vec4 uF1,uF2;
varying vec2 vQ;varying vec4 vC;varying float vAd;varying float vH;varying vec3 vSpWorld;
void main(){
  vQ=aQ; float h1=fract(aS.w*7.13),h2=fract(aS.w*31.7),h3=fract(aS.w*117.3),v=0.75+0.5*h1; vH=h2; vec3 c=cameraPosition;
  vec3 p=aS.xyz*uCaja+uDesp*vec3(1.0,v,1.0)+uF1.z*vec3(sin(uT*uF1.w*(0.7+h1)+aS.x*40.0),0.6*cos(uT*uF1.w*(0.6+h2)+aS.y*50.0),cos(uT*uF1.w*(0.8+h3)+aS.z*45.0));
  vec3 r=mod(p-c+uCaja*0.5,uCaja)-uCaja*0.5; p=c+r; vec3 b=abs(r)/(uCaja*0.5); float lado=smoothstep(1.0,0.72,max(b.x,b.z)),a=lado*smoothstep(1.0,0.8,b.y);
  float en=spMapaBorde(p.xz),sue=max(spMapa(p.xz).x,uSea);
  if(uF2.x>0.5){ p.y=sue+0.12+aS.y*aS.y*uF2.y+uF1.z*0.35*(1.0+sin(uT*uF1.w*0.7+h2*30.0)); a=lado*en; }
  else a*=mix(1.0,smoothstep(-0.05,0.10,p.y-sue),en);
  a*=smoothstep(0.0,0.06,uCant-h3)*uFuera; float d=distance(p,c); a*=uTipo==0?smoothstep(0.6,2.6,d):smoothstep(0.30,1.1,d); vSpWorld=p;
  vec3 col=mix(uCol,uCol2,h1),luz=uHorizon*0.80+uZenith*0.30+uSunCol*uDia*0.55*(1.0-uGris);
  float par=mix(1.0,smoothstep(0.1,1.0,sin(uT*(1.3+3.0*h2)*(uTipo==5?2.4:1.0)+h1*40.0)),uF2.z); vAd=clamp(uF2.w*4.0,0.0,1.0);
  vec3 lam=spLampara(p,normalize(uLampPos-p),col)*1.4; vC=vec4(uF2.w>0.0?col*uF2.w*par*(0.45+0.75*uNight)+col*luz*0.25:col*luz+lam,a*(uF2.w>0.0?max(par,0.12):1.0));
  float t0=uF1.x*(0.6+0.8*h2),ta=max(t0,d*uPx); vC.a*=min(1.0,0.35+0.65*t0/ta);
  if(vC.a<0.004){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; }
  vec3 A=(viewMatrix*vec4(p,1.0)).xyz;
  if(uTipo<=1&&uF1.y>0.0){ vec3 B=(viewMatrix*vec4(p-uVel*vec3(1.0,v,1.0)*uF1.y,1.0)).xyz; vec2 di=B.xy/max(-B.z,0.1)-A.xy/max(-A.z,0.1); di/=max(length(di),1e-5); A=mix(A,B,aQ.y*0.5+0.5); A.xy+=vec2(di.y,-di.x)*aQ.x*ta+(uTipo==1?di*aQ.y*ta:vec2(0.0)); }
  else if(uTipo==3){ float g=uT*(1.0+2.0*h1)+h2*20.0,cg=cos(g),sg=sin(g); vec2 q=aQ*vec2(0.25+0.75*abs(cos(uT*(1.7+h3)+h1*9.0)),1.0); A.xy+=vec2(q.x*cg-q.y*sg,q.x*sg+q.y*cg)*ta; }
  else A.xy+=aQ*ta*(uTipo==5?2.6:1.0);
  gl_Position=projectionMatrix*vec4(A,1.0);
}`;
const GLSL_GOTA_F = /* glsl */`
uniform int uTipo;uniform float uT,uAlfa;varying vec2 vQ;varying vec4 vC;varying float vAd;varying float vH;varying vec3 vSpWorld;
void main(){
  float r=length(vQ),a;vec3 c=vC.rgb;
  if(uTipo==0)a=pow(max(1.0-vQ.x*vQ.x,0.0),1.5)*smoothstep(1.0,0.2,abs(vQ.y));
  else if(uTipo==1)a=smoothstep(1.0,0.25,r);
  else if(uTipo==2){ a=exp(-r*r*9.0)+exp(-r*r*2.6)*0.22-0.02; }
  else if(uTipo==3){ float w=0.55*(1.0-vQ.y*vQ.y); a=smoothstep(w,w-0.08,abs(vQ.x)); c*=0.8+0.4*smoothstep(0.02,0.07,abs(vQ.x)); }
  else if(uTipo==4){ float an=atan(vQ.y,vQ.x+1e-7); a=smoothstep(0.62,0.93,r)*smoothstep(1.0,0.95,r)*0.75+smoothstep(0.22,0.05,length(vQ-vec2(-0.35,0.4)))*0.9+smoothstep(1.0,0.9,r)*0.05; c*=0.55+0.75*(0.5+0.5*cos(6.2831*(r*1.6+an*0.25+uT*0.12+vH)+vec3(0.0,2.1,4.2))); }
  else { float x=abs(vQ.x),y=abs(vQ.y),ro=smoothstep(0.30,0.24,x+y*0.75); a=ro+exp(-(x*y)*160.0)*exp(-r*4.2)*0.8; c=mix(c,c*3.2,exp(-r*7.0)); }
  a*=vC.a*uAlfa; if(a<0.004)discard;
  gl_FragColor=vec4(mix(spAtmo(c,vSpWorld),c,vAd),1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.0-vAd));
}`;
const GLSL_JIRON_V = /* glsl */`
attribute vec4 aS;attribute vec2 aQ;uniform float uT,uCant,uSea,uFuera;uniform vec3 uCaja,uDesp;uniform vec3 uTam;
varying vec2 vQ;varying float vA;varying float vSue;varying vec3 vSpWorld;varying float vH;
void main(){
  float h1=fract(aS.w*7.13),h2=fract(aS.w*31.7),h3=fract(aS.w*117.3); vec3 c=cameraPosition,p=aS.xyz*uCaja+uDesp*(0.75+0.5*h1); vec2 r=mod(p.xz-c.xz+uCaja.xz*0.5,uCaja.xz)-uCaja.xz*0.5; p.xz=c.xz+r; vec2 b=abs(r)/(uCaja.xz*0.5);
  float en=spMapaBorde(p.xz),sue=mix(c.y-1.7,max(spMapa(p.xz).x,uSea),en); vSue=sue; p.y=sue+uTam.z*(0.10+0.9*aS.y*aS.y); float ta=mix(uTam.x,uTam.y,h2),g=(h3-0.5)*2.0+sin(uT*0.05+h1*30.0)*0.4; vec2 q=vec2(aQ.x*cos(g)-aQ.y*sin(g)*0.6,aQ.x*sin(g)*0.6+aQ.y*cos(g)*0.62);
  vec4 mv=viewMatrix*vec4(p,1.0); mv.xy+=q*ta; vA=smoothstep(1.0,0.65,max(b.x,b.y))*smoothstep(2.0,8.0,-mv.z)*smoothstep(0.0,0.1,uCant-h3*0.9)*uFuera; vQ=aQ; vH=h1; vSpWorld=(vec4(mv.xyz-viewMatrix[3].xyz,0.0)*viewMatrix).xyz; if(vA<0.004){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; } gl_Position=projectionMatrix*mv;
}`;
const GLSL_JIRON_F = /* glsl */`
uniform float uT,uAlfa,uDia,uGris;uniform vec3 uTinte,uSunCol;uniform sampler2D uTexN;varying vec2 vQ;varying float vA;varying float vSue;varying vec3 vSpWorld;varying float vH;
void main(){ float r=length(vQ),n=texture2D(uTexN,vQ*0.16+vH*7.0+uT*0.010).r,n2=texture2D(uTexN,vQ*0.42+vH*3.0-uT*0.021).a; float a=smoothstep(1.0,0.15,r)*smoothstep(0.34,0.74,n*0.6+n2*0.5)*vA*smoothstep(-0.1,1.5,vSpWorld.y-vSue)*uAlfa; if(a<0.004)discard; vec3 c=mix(uHorizon*1.05,uTinte*(uHorizon*0.9+uSunCol*uDia*0.35*(1.0-uGris)+0.012),0.6); gl_FragColor=vec4(c,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const GLSL_SALPICA_V = /* glsl */`
attribute vec4 aS;attribute vec2 aQ;uniform float uT,uCant,uSea,uFuera;varying vec2 vQ;varying float vA;varying float vF;varying vec3 vSpWorld;
float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
void main(){
  float per=0.32+0.4*aS.w,f=uT/per+aS.z*17.0,k=floor(f); vF=fract(f); vec2 base=vec2(hs(vec2(aS.x*91.0,mod(k,977.0))),hs(vec2(aS.y*83.0,mod(k,983.0)))); vec2 caja=vec2(22.0); vec2 r=mod(base*caja-cameraPosition.xz+caja*0.5,caja)-caja*0.5; vec2 q=cameraPosition.xz+r;
  float e=0.35,h=max(spMapa(q).x,uSea); vec3 n=normalize(vec3(max(spMapa(q-vec2(e,0.0)).x,uSea)-max(spMapa(q+vec2(e,0.0)).x,uSea),2.0*e,max(spMapa(q-vec2(0.0,e)).x,uSea)-max(spMapa(q+vec2(0.0,e)).x,uSea))); vec3 t=normalize(cross(n,vec3(0.0,0.0,1.0))),b=cross(n,t); float ag=step(h,uSea+0.01);
  float ta=(0.03+0.10*vF)*(0.7+0.6*aS.w)*mix(1.0,1.9,ag); vec3 p=vec3(q.x,h,q.y)+n*0.025+(t*aQ.x+b*aQ.y)*ta; vA=step(aS.z,uCant)*(1.0-vF)*smoothstep(1.0,0.7,length(r)/11.0)*spMapaBorde(q)*uFuera; vQ=aQ; vSpWorld=p; if(vA<0.01){ gl_Position=vec4(2.0,2.0,2.0,1.0); return; } gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);
}`;
const GLSL_SALPICA_F = /* glsl */`
uniform float uDia;uniform vec3 uSunCol;varying vec2 vQ;varying float vA;varying float vF;varying vec3 vSpWorld;
void main(){ float r=length(vQ),a=(smoothstep(0.62,0.85,r)*smoothstep(1.0,0.88,r)+smoothstep(0.35,0.0,r)*(1.0-vF)*(1.0-vF)*0.9)*vA*0.5; if(a<0.01)discard; vec3 c=uHorizon*1.15+uSunCol*uDia*0.12+spLampara(vSpWorld,vec3(0.0,1.0,0.0),vec3(0.5)); gl_FragColor=vec4(c,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;
const GLSL_RAYO_V = /* glsl */`
attribute vec4 aA;attribute vec4 aB;attribute vec3 aC;attribute vec2 aQ;uniform vec3 uO;uniform float uAncho,uCurv;varying float vX;varying float vT;varying float vR;varying vec3 vSpWorld;
void main(){ vec3 a=aA.xyz+uO,b=aB.xyz+uO; vec2 da=a.xz-cameraPosition.xz,db=b.xz-cameraPosition.xz; a.y-=dot(da,da)*uCurv; b.y-=dot(db,db)*uCurv; vec3 A=(viewMatrix*vec4(a,1.0)).xyz,B=(viewMatrix*vec4(b,1.0)).xyz; vec2 di=B.xy/max(-B.z,1.0)-A.xy/max(-A.z,1.0); float l=length(di); di=l>1e-6?di/l:vec2(0.0,1.0); float u=aQ.y*0.5+0.5; vec3 q=mix(A,B,u); float w=mix(aA.w,aB.w,u)*uAncho*max(-q.z,1.0); q.xy+=(vec2(-di.y,di.x)*aQ.x*5.0+di*aQ.y*0.45)*w; vX=aQ.x; vT=mix(aC.x,aC.y,u); vR=aC.z; vSpWorld=mix(a,b,u); gl_Position=projectionMatrix*vec4(q,1.0); if(A.z>-1.0||B.z>-1.0)gl_Position=vec4(2.0,2.0,2.0,1.0); }`;
const GLSL_RAYO_F = /* glsl */`
uniform vec3 uCol;uniform vec4 uE;varying float vX;varying float vT;varying float vR;varying vec3 vSpWorld;
void main(){ if(vT>uE.z)discard; float x=abs(vX),I=mix(uE.x,uE.y,step(0.5,vR))*(1.0-0.45*step(1.5,vR)); I+=uE.w*smoothstep(0.16,0.0,uE.z-vT); vec3 d; float f=spFog(vSpWorld,d); vec3 c=(mix(uCol,vec3(1.0),0.65)*smoothstep(0.24,0.06,x)*7.0+uCol*(exp(-x*x*16.0)*0.9+exp(-x*x*4.0)*0.16))*I*(1.0-f*0.82); if(max(c.r,c.b)<0.012)discard; gl_FragColor=vec4(c,1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function crearParticulas(P, U, campo, Q, mapa) {
  if (P.densAtmo < 0.12) return null;
  const grupo = new THREE.Group(); grupo.name = 'sp-clima'; const rng = makeRng(P.seed, 'clima'), basura = [], menu = tiemposDe(P, campo), K = Q.particulas, ladoMapa = Q.mapa * campo.pasoFino * 0.94, g = Math.sqrt(clamp(P.gravedad, 0.15, 3));
  const colores = { nieve: P.pal.hielo.clone().lerp(new THREE.Color(0.86, 0.90, 1.0), 0.6), arena: P.pal.tierra[1].clone().lerp(P.pal.tierra[2], 0.35).multiplyScalar(1.7), ceniza: new THREE.Color(0.30, 0.27, 0.27), niebla: P.niebla.color ? P.niebla.color.clone() : new THREE.Color(0.78, 0.80, 0.86) }; { const m = Math.max(colores.arena.r, colores.arena.g, colores.arena.b); if (m > 0.95) colores.arena.multiplyScalar(0.95 / m); }
  const comunes = { ...U, ...mapa.uniforms, uSea: { value: campo.liquido ? 0 : -1e5 }, uFuera: { value: 1 }, uGris: { value: 0 }, px: 0.0013 }; const quad = new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]);
  const { px: _px, ...soloU } = comunes;
  const vVel = V3(), pars = GLSL_ATMO;
  function malla(N, vert, frag, uniforms, semilla, extra = {}) { // un cuadrado repetido N veces con cuatro números al azar por copia
    const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); geo.setAttribute('aQ', new THREE.BufferAttribute(quad, 2)); geo.setIndex([0, 1, 2, 0, 2, 3]); const s = new Float32Array(N * 4), r = makeRng(P.seed, semilla); for (let i = 0; i < s.length; i++) s[i] = r(); geo.setAttribute('aS', new THREE.InstancedBufferAttribute(s, 4)); geo.instanceCount = N;
    const mat = new THREE.ShaderMaterial({ uniforms, transparent: true, depthWrite: false, vertexShader: GLSL_MAPA + pars + GLSL_LAMPARA + vert, fragmentShader: pars + GLSL_LAMPARA + frag, ...extra }); const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 7; grupo.add(mesh); basura.push(geo, mat); return mesh;
  }
  /* --- tipos de partícula --- */
  const F = P.florCol, C3 = (r, g2, b) => new THREE.Color(r, g2, b), blanco = C3(0.9, 0.95, 1);
  // tipo de dibujo, cantidad, caja, tamaño, exposición, vaivén y su ritmo, a ras de suelo y altura, parpadeo, brillo propio, alfa, caída (m/s), cuánto le puede el viento, colores
  const CLASES = {
    lluvia: { t: 0, n: 6200, caja: [30, 18, 30], tam: 0.0075, exp: 0.05, vai: [0, 0], alfa: 0.55, cae: 10.5 * g, vto: 1, c: [C3(1.5, 1.7, 2.0), C3(1.9, 2.0, 2.2)] },
    diamantes: { t: 5, n: 1500, caja: [34, 20, 34], tam: 0.022, exp: 0, vai: [0, 0], parp: 0.8, luz: 1.5, alfa: 1, cae: 6.5 * g, vto: 0.6, c: [C3(0.7, 0.9, 1), C3(1, 0.85, 0.95)] },
    nieve: { t: 1, n: 6800, caja: [30, 17, 30], tam: 0.021, exp: 0.012, vai: [0.32, 0.8], alfa: 0.95, cae: 1.15 * g, vto: 0.8, c: [C3(1.55, 1.6, 1.7), C3(1.8, 1.8, 1.85)] },
    ceniza: { t: 1, n: 2600, caja: [36, 20, 36], tam: 0.018, exp: 0, vai: [0.5, 0.6], alfa: 0.85, cae: 0.6 * g, vto: 0.6, c: [C3(0.10, 0.09, 0.10), C3(0.26, 0.24, 0.24)] },
    arena: { t: 0, n: 4800, caja: [30, 11, 30], tam: 0.008, exp: 0.04, vai: [0.4, 1.3], alfa: 0.62, cae: 0.5, vto: 1.15, c: [colores.arena.clone().multiplyScalar(2.1), colores.arena.clone().multiplyScalar(0.45)] },
    polvo: { t: 1, n: 900, caja: [22, 11, 22], tam: 0.009, exp: 0, vai: [0.7, 0.28], alfa: 0.42, cae: 0.03, vto: 0.35, c: [colores.arena.clone().multiplyScalar(1.8), C3(1.5, 1.5, 1.5)] },
    polen: { t: 2, n: 520, caja: [24, 11, 24], tam: 0.020, exp: 0, vai: [0.9, 0.3], luz: 0.35, parp: 0.3, alfa: 0.9, cae: 0.05, vto: 0.3, c: [F.flor[0].clone().lerp(C3(1, 0.9, 0.5), 0.5), C3(1, 0.95, 0.7)] },
    esporas: { t: 2, n: 800, caja: [30, 14, 30], tam: 0.034, exp: 0, vai: [1.1, 0.22], luz: 0.75, parp: 0.35, alfa: 0.9, cae: -0.07, vto: 0.25, c: [F.luz, F.luz2] },
    luciernagas: { t: 2, n: 380, caja: [38, 10, 38], tam: 0.05, exp: 0, vai: [1.5, 0.5], ras: 3.4, luz: 3.6, parp: 1, alfa: 1, cae: 0, vto: 0, noche: 1, c: [F.luz.clone().lerp(C3(0.9, 1, 0.4), 0.4), F.luz2] },
    chispas: { t: 2, n: 420, caja: [28, 13, 28], tam: 0.016, exp: 0, vai: [0.5, 2.0], luz: 2.8, parp: 0.95, alfa: 1, cae: -0.45, vto: 0.4, c: [F.luz, C3(0.85, 0.8, 1)] },
    brasas: { t: 2, n: 700, caja: [34, 16, 34], tam: 0.017, exp: 0, vai: [0.7, 1.1], luz: 3.4, parp: 0.5, alfa: 1, cae: -0.9, vto: 0.5, c: [C3(1, 0.30, 0.05), C3(1, 0.55, 0.12)] },
    burbujas: { t: 4, n: 170, caja: [30, 14, 30], tam: 0.085, exp: 0, vai: [0.5, 0.6], alfa: 0.75, cae: -0.32, vto: 0.35, c: [blanco, C3(1, 0.92, 0.98)] },
    hojas: { t: 3, n: 260, caja: [34, 16, 34], tam: 0.055, exp: 0, vai: [0.8, 0.9], alfa: 1, cae: 0.75 * g, vto: 0.9, c: P.estilo === 'papel' ? [C3(0.9, 0.5, 0.45), C3(0.5, 0.7, 0.9)] : [F.hoja[1], F.flor[1]] },
  };
  const base = {}; for (const p of P.particulas) if (CLASES[p]) base[p] = { nieve: 0.45, lluvia: 0.5, ceniza: 0.5, arena: 0.10, hojas: 0.55, polvo: 0.6 }[p] ?? 0.85; if (P.estilo === 'diamante') { delete base.nieve; base.diamantes = 0.25; }
  if (!P.estilo && P.biolum >= 0.3 && P.flora.densidad > 0.5 && !base.luciernagas) base.luciernagas = 0.5; const usa = new Set(Object.keys(base)); for (const t of menu.keys()) for (const c of Object.keys(CLASES)) if (TIEMPOS[t][c]) usa.add(c); if (!P.flora.tipos.length) usa.delete('hojas');
  const sistemas = [];
  for (const id of usa) {
    const c = CLASES[id], N = Math.max(40, Math.round(c.n * K)), caja = c.caja.slice(); if (c.ras) caja[0] = caja[2] = Math.min(caja[0], ladoMapa);
    const u = { ...soloU, uTipo: { value: c.t }, uCaja: { value: V3(...caja) }, uDesp: { value: V3(rng() * 50, rng() * 50, rng() * 50) }, uVel: { value: V3() }, uCant: { value: 0 }, uCol: { value: c.c[0] }, uCol2: { value: c.c[1] }, uF1: { value: new THREE.Vector4(c.tam, c.exp, c.vai[0], c.vai[1]) }, uF2: { value: new THREE.Vector4(c.ras ? 1 : 0, c.ras || 0, c.parp || 0, c.luz || 0) }, uAlfa: { value: c.alfa }, uPx: { value: 0.001 } };
    const mesh = malla(N, GLSL_GOTA_V, GLSL_GOTA_F, u, 'gotas-' + id, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation }); sistemas.push({ id, c, u, mesh, base: base[id] || 0 });
  }
  let jirones = null, salpica = null;
  if ([...menu.keys()].some((t) => TIEMPOS[t].jirones)) { const u = { ...soloU, uCaja: { value: V3(84, 1, 84) }, uDesp: { value: V3() }, uTam: { value: V3(6, 13, 4.5) }, uCant: { value: 0 }, uAlfa: { value: 0.30 }, uTinte: { value: colores.niebla.clone() } }; jirones = { u, mesh: malla(Math.max(10, Math.round(46 * K)), GLSL_JIRON_V, GLSL_JIRON_F, u, 'jirones') }; }
  if (usa.has('lluvia')) { const u = { ...soloU, uCant: { value: 0 } }; salpica = { u, mesh: malla(Math.round(620 * K), GLSL_SALPICA_V, GLSL_SALPICA_F, u, 'salpica', { side: THREE.DoubleSide }) }; salpica.mesh.renderOrder = 6; }
  const rayos = [...menu.keys()].some((t) => TIEMPOS[t].rayos) || P.cielo.rayos > 0 ? crearRayos(P, U, campo, Q, grupo, basura) : null;

  /* --- el tiempo que hace --- */
  const v = Object.fromEntries(CAMPOS_TIEMPO.map((c) => [c, 0])); v.viento = 0.5; const bruma = { k: 0, vis: 1500, caida: 0.004, suelo: 0 }, tinte = { c: colores.niebla.clone(), k: 0 }; let ahora = 'calma', reloj = 24 + rng() * 40, fijo = false, avisar = null, mojado = 0, cobijo = 1;
  const elegir = () => { let s = 0; for (const p of menu.values()) s += p; let q = rng() * s; for (const [t, p] of menu) if ((q -= p) <= 0) return t; return 'calma'; };
  function poner(t, avisa = true) { if (!TIEMPOS[t] || t === ahora) return; const antes = ahora; ahora = t; if (avisa) avisar?.(t === 'calma' ? { tipo: t, texto: { lluvia: 'Deja de llover', tormenta: 'La tormenta se aleja', electrica: 'La tormenta se aleja', nevada: 'Deja de nevar', ventisca: 'La ventisca amaina', arena: 'La tormenta de arena pasa', ceniza: 'La ceniza deja de caer', niebla: 'La niebla se levanta', diamantes: 'Dejan de caer diamantes' }[antes] || 'El tiempo se calma' } : { tipo: t, texto: TIEMPOS[t].aviso }); }
  const explicito = P.clima.length > 0; if (menu.size && (P.clima.includes('tormenta') || (explicito && rng.chance(0.5)))) { ahora = elegir(); reloj = 70 + rng() * 60; const o = TIEMPOS[ahora]; for (const c of CAMPOS_TIEMPO) v[c] = (o[c] || 0) || (c === 'viento' ? 0.5 : 0); bruma.k = o.bruma || 0; bruma.vis = o.vis || 1500; bruma.caida = o.caida || 0.004; mojado = o.lluvia ? 0.8 : 0; if (o.color) tinte.c.copy(colores[o.color]); }
  const extra = { niebla: 1, nubes: 0, gris: 0, bruma, tinte, rayos: 0, onRayo: null }, estado = { tipo: ahora, lluvia: 0, nieve: 0, arena: 0, viento: 0.5, tormenta: 0 };

  function update(cam, dt, ec, fuera = 1) {
    if (dt > 0) {
      if (menu.size && !fijo && (reloj -= dt) < 0) { if (ahora === 'calma') { poner(elegir()); reloj = 60 + rng() * 60; } else { poner('calma'); reloj = 55 + rng() * 110; } }
      const o = TIEMPOS[ahora], k = damp(0.16, dt), kr = damp(0.35, dt);
      for (const c of CAMPOS_TIEMPO) { if (c === 'bruma') continue; const q = c === 'viento' ? o.viento ?? 0.5 : o[c] || 0; v[c] = Math.abs(q - v[c]) < 0.003 ? q : lerp(v[c], q, c === 'nubes' || c === 'gris' || c === 'viento' ? kr : k); }
      bruma.k = lerp(bruma.k, o.bruma || 0, k); if (o.vis) { bruma.vis = 1 / lerp(1 / bruma.vis, 1 / o.vis, k); bruma.caida = lerp(bruma.caida, o.caida, k); } if (o.color) tinte.c.lerp(colores[o.color], tinte.k < 0.05 ? 1 : k);
      mojado = clamp(mojado + (v.lluvia > 0.12 ? v.lluvia * 0.07 : -0.010) * dt, 0, 1); bruma.suelo = lerp(bruma.suelo, P.arq === 'nubes' ? 0 : Math.max(0, campo.altura(cam.x, cam.z)), damp(0.7, dt)); cobijo = lerp(cobijo, fuera, damp(5, dt));
    }
    tinte.k = v.tinte * cobijo; U.uWindK.value = lerp(0.22, 1.25, clamp(v.viento / 2.2, 0, 1)); U.uMojado.value = mojado; U.uLluvia.value = v.lluvia; comunes.uFuera.value = cobijo; comunes.uGris.value = v.gris;
    const racha = 0.82 + 0.18 * Math.sin(U.uT.value * 0.45) + 0.12 * Math.sin(U.uT.value * 1.7), ms = (0.5 + 5.8 * v.viento) * racha, vx = campo.viento.x * ms, vz = campo.viento.z * ms;
    for (const s of sistemas) {
      const c = s.c; let q = Math.max(s.base * (s.id === 'nieve' || s.id === 'lluvia' ? 1 : 1 - v.gris * 0.3), v[s.id] || 0); if (c.noche) q *= smooth(0.35, 0.8, U.uNight.value) * (1 - v.lluvia); if (s.id === 'polen' || s.id === 'esporas') q *= 1 - v.lluvia * 0.8;
      s.u.uCant.value = q * 1.06; s.u.uPx.value = comunes.px * (c.t === 0 ? 0.62 : 0.95); s.mesh.visible = q > 0.01 && cobijo > 0.02; if (!s.mesh.visible) continue; vVel.set(vx * c.vto, -c.cae, vz * c.vto); s.u.uVel.value.copy(vVel); s.u.uDesp.value.addScaledVector(vVel, dt);
    }
    if (jirones) { jirones.mesh.visible = v.jirones > 0.02 && cobijo > 0.02; jirones.u.uCant.value = v.jirones; jirones.u.uTinte.value.copy(tinte.c); jirones.u.uAlfa.value = 0.16 + 0.22 * v.tinte; jirones.u.uDesp.value.x += vx * 0.85 * dt; jirones.u.uDesp.value.z += vz * 0.85 * dt; }
    if (salpica) { salpica.mesh.visible = v.lluvia > 0.05 && cobijo > 0.02; salpica.u.uCant.value = v.lluvia; }
    rayos?.update(dt, ec, cam);
    extra.nubes = v.nubes; extra.gris = v.gris; extra.rayos = v.rayos; estado.tipo = ahora; estado.nombre = TIEMPOS[ahora].nombre; estado.lluvia = v.lluvia * cobijo; estado.nieve = v.nieve; estado.arena = v.arena; estado.viento = v.viento; estado.cobijo = cobijo; estado.tormenta = v.rayos;
  }
  return {
    grupo, update, extra, estado, sistemas, set px(v2) { comunes.px = v2; }, tiempos: ['calma', ...menu.keys()], rayo: (k, cam) => rayos?.caer(k, cam), set avisar(f) { avisar = f; }, get mojado() { return mojado; },
    /** Fija el tiempo ('calma', 'tormenta'…) o lo deja otra vez a su aire (null). `ya` lo cambia de golpe. */
    fijar(t, ya) { fijo = t != null; if (t != null) poner(t, !ya); else reloj = 20; if (ya) { const o = TIEMPOS[ahora]; for (const c of CAMPOS_TIEMPO) v[c] = c === 'viento' ? o.viento ?? 0.5 : o[c] || 0; bruma.k = o.bruma || 0; if (o.vis) { bruma.vis = o.vis; bruma.caida = o.caida; } if (o.color) tinte.c.copy(colores[o.color]); mojado = o.lluvia ? 1 : 0; } },
    dispose() { for (const b of basura) b.dispose(); },
  };
}

/* --- rayos: descarga que baja quebrándose y ramificándose, con sus repeticiones --- */
function crearRayos(P, U, campo, Q, grupo, basura) {
  const MAX = 860, col = new THREE.Color(0.72, 0.62, 1).lerp(P.florCol.luz, 0.18), lista = [];
  for (let i = 0; i < 3; i++) {
    const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); geo.setAttribute('aQ', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); geo.setIndex([0, 1, 2, 0, 2, 3]);
    const aA = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), aB = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), aC = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); for (const a of [aA, aB, aC]) a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aA', aA); geo.setAttribute('aB', aB); geo.setAttribute('aC', aC); geo.instanceCount = 0;
    const u = { ...U, uO: { value: V3() }, uCol: { value: col }, uAncho: { value: 0.0011 }, uE: { value: new THREE.Vector4(0, 0, 0, 0) } }; const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: GLSL_RAYO_V, fragmentShader: GLSL_ATMO + GLSL_RAYO_F, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor });
    const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 3; grupo.add(mesh); basura.push(geo, mat); lista.push({ geo, aA, aB, aC, u, mesh, n: 0, t: 9, golpes: [] });
  }
  const _d = V3(), _e = V3();
  function quebrar(a, b, niveles, amp) { // desplaza puntos medios, cada vez menos
    let q = [a, b], k = a.distanceTo(b) * amp; for (let n = 0; n < niveles; n++) { const s = [q[0]]; for (let i = 1; i < q.length; i++) { const m = q[i - 1].clone().add(q[i]).multiplyScalar(0.5); m.x += (Math.random() - 0.5) * 2 * k; m.y += (Math.random() - 0.5) * k * 0.7; m.z += (Math.random() - 0.5) * 2 * k; s.push(m, q[i]); } q = s; k *= 0.54; } return q;
  }
  function tramo(R, q, w0, w1, t0, t1, nivel) { for (let i = 1; i < q.length && R.n < MAX; i++) { const a = q[i - 1], b = q[i], u0 = (i - 1) / (q.length - 1), u1 = i / (q.length - 1), n = R.n++; R.aA.setXYZW(n, a.x, a.y, a.z, lerp(w0, w1, u0)); R.aB.setXYZW(n, b.x, b.y, b.z, lerp(w0, w1, u1)); R.aC.setXYZ(n, lerp(t0, t1, u0), lerp(t0, t1, u1), nivel); } }
  function rama(R, o, dir, largo, w, t0, nivel) {
    const f = o.clone().addScaledVector(dir, largo), q = quebrar(o, f, nivel === 1 ? 5 : 3, 0.11), t1 = Math.min(1, t0 + 0.35 * largo / 900); tramo(R, q, w, w * 0.18, t0, t1, nivel);
    if (nivel < 2) for (let k = 0; k < 2; k++) { const i = Math.floor(lerp(0.2, 0.75, Math.random()) * (q.length - 1)); _d.copy(dir); const an = (Math.random() < 0.5 ? -1 : 1) * (0.4 + Math.random() * 0.6), x = _d.x * Math.cos(an) - _d.y * Math.sin(an), y = _d.x * Math.sin(an) + _d.y * Math.cos(an); rama(R, q[i], V3(x, Math.min(y, -0.15), _d.z + (Math.random() - 0.5) * 0.7).normalize(), largo * lerp(0.25, 0.5, Math.random()), w * 0.5, lerp(t0, t1, i / (q.length - 1)), 2); }
  }
  /** Cae un rayo en la dirección y a la distancia que marca el cielo. */
  function caer(k, cam) {
    const R = lista.reduce((a, b) => (b.t > a.t ? b : a)), dist = Math.min(k.dist, Q.vista * 0.72), x = cam.x + Math.cos(k.ang) * dist, z = cam.z + Math.sin(k.ang) * dist, s = P.arq === 'nubes' ? -400 : Math.max(campo.altura(x, z), campo.liquido ? 0 : -1e9), alto = Math.max(500, U.uCloudH.value * 0.92 - s);
    k.dist = dist; R.n = 0; R.t = 0; R.u.uO.value.set(x, s, z); const desvio = alto * 0.28, a = V3((Math.random() - 0.5) * 2 * desvio, alto, (Math.random() - 0.5) * 2 * desvio), q = quebrar(a, V3(0, 0, 0), 7, 0.10); tramo(R, q, 1, 0.8, 0, 1, 0); const dir = V3().sub(a).normalize(), nr = 6 + Math.floor(Math.random() * 6);
    for (let i = 0; i < nr; i++) { const t = lerp(0.08, 0.82, Math.random()), o = q[Math.floor(t * (q.length - 1))]; const an = Math.random() * TAU, ab = lerp(0.45, 1.25, Math.random()); _e.set(Math.cos(an) * ab, -1, Math.sin(an) * ab).add(dir).normalize(); rama(R, o, _e.clone(), alto * lerp(0.10, 0.36, Math.random()) * (1.15 - t * 0.6), 0.5, t, 1); }
    R.geo.instanceCount = R.n; R.aA.needsUpdate = R.aB.needsUpdate = R.aC.needsUpdate = true; R.golpes = [[0.06, 1]]; let t = 0.06; const rep = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < rep; i++) { t += 0.09 + Math.random() * 0.13; R.golpes.push([t, 0.45 + Math.random() * 0.45]); } R.fin = t + 0.4; R.mesh.visible = true; R.u.uAncho.value = lerp(0.0017, 0.0009, smooth(500, 4000, dist)) * (0.8 + 0.4 * Math.random());
  }
  function update(dt, ec) {
    for (const R of lista) {
      if (!R.mesh.visible) continue; const t0 = R.t; R.t += dt; const t = R.t; let a = 0, b = 0; for (const [i, [tg, f]] of R.golpes.entries()) { if (t >= tg) { const e = Math.exp(-(t - tg) / 0.085) * f; a = Math.max(a, e); if (i === 0) b = Math.exp(-(t - tg) / 0.12) * 0.8; if (t0 < tg && ec && i > 0) ec.flash = Math.max(ec.flash, f * 0.7); } }
      R.u.uE.value.set(a, Math.max(b, a * 0.25), t < 0.06 ? t / 0.06 : 2, t < 0.06 ? 0.5 : 0); if (t > R.fin) { R.mesh.visible = false; R.t = 9; }
    }
  }
  return { caer, update, lista };
}

/* ---------------------------------------------------------------------
   Sonido: todo sintetizado, sin ficheros. Viento, lluvia, orilla, lava,
   pisadas según el suelo, propulsor, motores, truenos que llegan tarde,
   escáner y voces de los animales. Dentro de la nave usa su contexto y sus
   canales; suelto, crea el suyo al primer gesto.
   --------------------------------------------------------------------- */
/** Ruidos de base y eco del valle, iguales para todos los planetas: se fabrican una vez por página, y a trozos, porque de golpe son 0,1 s de página parada. */
const CINTAS = new Map(); // por frecuencia: el eco solo vale para la de su contexto
function* prepararCintas(sr) {
  if (CINTAS.has(sr)) return CINTAS.get(sr); const TROZO = 24000, cinta = {};
  for (const [tipo, seg] of [['blanco', 3.1], ['pardo', 6.3], ['rosa', 5.2], ['gotas', 4.1]]) { // bucles sin costura
    const n = Math.floor(sr * seg), m = Math.floor(sr * 0.25), b = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: sr }), d = b.getChannelData(0), t = new Float32Array(n + m); let a = 0, b1 = 0, c = 0, p = 0;
    for (let i = 0; i < n + m;) { for (const f = Math.min(n + m, i + TROZO); i < f; i++) { const w = Math.random() * 2 - 1; if (tipo === 'blanco') t[i] = w * 0.5; else if (tipo === 'pardo') { a = (a + 0.02 * w) / 1.02; t[i] = a * 3.2; } else if (tipo === 'gotas') { if (Math.random() < 0.0011) p = (0.25 + Math.random() * 0.75) * (Math.random() < 0.5 ? -1 : 1); p *= 0.972; t[i] = p * w * 1.5; } else { b1 = 0.997 * b1 + 0.029 * w; c = 0.95 * c + 0.12 * w; t[i] = (b1 + c * 0.6 + w * 0.06) * 0.9; } } yield; }
    d.set(t.subarray(0, n)); for (let i = 0; i < m; i++) d[i] = t[i] * Math.sqrt(i / m) + t[n + i] * Math.sqrt(1 - i / m); cinta[tipo] = b; yield;
  }
  const L = Math.floor(sr * 2.6), ir = cinta.eco = new AudioBuffer({ length: L, numberOfChannels: 2, sampleRate: sr }); // el valle devuelve los truenos y las voces; dentro de una cueva, todo
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < L;) { for (const f = Math.min(L, i + TROZO); i < f; i++) { const t = i / L; lp += ((Math.random() * 2 - 1) - lp) * lerp(0.7, 0.12, t); d[i] = lp * Math.pow(1 - t, 2.6) * (i < 300 ? i / 300 : 1); } yield; } }
  CINTAS.set(sr, cinta); return cinta;
}
/** crearAudio por pasos. Con contexto prestado, o si ya se ha pulsado algo en la página (el navegador deja sonar), suena desde el principio de la bajada. */
function* montarAudio(P, opts) {
  const ext = opts.audio?.contexto; if (!ext && !globalThis.AudioContext) return null; let C = null, a = null, puesto = false;
  try {
    if (!ext && navigator.userActivation?.hasBeenActive) { try { C = new AudioContext(); } catch { /* se probará al primer gesto */ } yield; }
    yield* prepararCintas((ext || C)?.sampleRate || 48000); a = crearAudio(P, { ...opts, _contexto: C, _porPasos: true }); yield; a.ponerEco(); yield; puesto = true; return a;
  } finally { if (!puesto) { if (a) a.dispose(); else C?.close(); } } // si se cancela la carga aquí, que no quede sonando
}
function crearAudio(P, opts) {
  const AC = globalThis.AudioContext, ext = opts.audio?.contexto ? opts.audio : null; if (!ext && !AC) return null;
  let C = ext?.contexto || opts._contexto || null, propio = !ext, vivo = true, sal = null, bA, bE, bM, eco, cinta = {}, fin = []; const rng = makeRng(P.seed, 'audio');
  const aire = clamp(P.densAtmo, 0.05, 1.2), g = clamp(P.gravedad, 0.1, 3), ultimo = { viento: 0 }; const suelo = { tundra: 'nieve', hielo: 'nieve', desierto: 'arena', rocoso: 'grava', volcan: 'grava', cristal: 'cristal', nubes: 'metal', oceano: 'arena', archipielago: 'arena' }[P.arq] || 'hierba', blando = { pixel: 'grava', papel: 'papel', metal: 'metal', maquina: 'metal', ciudad: 'metal', diamante: 'cristal', tablero: 'metal', hexa: 'grava' }[P.estilo] || suelo;

  const nudo = (tipo, o = {}) => { const f = C.createBiquadFilter(); f.type = tipo; f.frequency.value = o.f ?? 1000; f.Q.value = o.q ?? 0.7; if (o.g != null) f.gain.value = o.g; return f; };
  const gan = (v = 0) => { const x = C.createGain(); x.gain.value = v; return x; };
  const serie = (...n) => { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n[n.length - 1]; };
  function bucle(tipo, ...cadena) { const s = C.createBufferSource(); s.buffer = cinta[tipo]; s.loop = true; s.playbackRate.value = 0.9 + Math.random() * 0.2; serie(s, ...cadena); s.start(0, Math.random() * 2); fin.push(s); return s; }
  const va = (p, v, t = 0.2) => p.setTargetAtTime(v, C.currentTime, t);
  const N = {};
  function montar() {
    sal = gan(0); if (ext) { bA = gan(1); bE = gan(2.2); bM = gan(1); const f = gan(1); fin.push(f); serie(bA, sal); const s2 = gan(0), s3 = gan(0); bE.connect(s2); bM.connect(s3); sal.connect(ext.ambiente || C.destination); s2.connect(ext.efectos || ext.ambiente || C.destination); s3.connect(ext.musica || ext.ambiente || C.destination); N.salidas = [sal, s2, s3]; }
    else { bA = gan(0.9); bE = gan(2.2); bM = gan(0.8); const lim = C.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 5; for (const b of [bA, bE, bM]) b.connect(sal); serie(sal, lim, C.destination); N.salidas = [sal]; }
    cinta = deUnTiron(prepararCintas(C.sampleRate));
    eco = C.createConvolver(); N.eco = gan(0.35); serie(eco, N.eco, bE); if (opts._porPasos) setTimeout(ponerEco, 1500); else ponerEco();
    // viento: cuerpo grave, silbido y racha
    N.vG = gan(); N.vF = nudo('lowpass', { f: 380, q: 0.4 }); bucle('rosa', N.vF, N.vG, bA); N.sG = gan(); N.sF = nudo('bandpass', { f: 700, q: 5 }); bucle('rosa', N.sF, N.sG, bA);
    N.lG = gan(); bucle('blanco', nudo('highpass', { f: 900 }), nudo('lowpass', { f: 6800 }), N.lG, bA); N.dG = gan(); bucle('gotas', nudo('bandpass', { f: 2600, q: 0.5 }), N.dG, bA); N.lB = gan(); bucle('rosa', nudo('bandpass', { f: 420, q: 0.4 }), N.lB, bA);
    N.aG = gan(); N.aM = gan(0.6); bucle('rosa', nudo('lowpass', { f: 1500, q: 0.2 }), nudo('highpass', { f: 170 }), N.aM, N.aG, bA); N.rG = gan(); bucle('pardo', nudo('lowpass', { f: 130 }), N.rG, bA);
    N.pG = gan(); N.pF = nudo('lowpass', { f: 700, q: 0.8 }); bucle('blanco', N.pF, N.pG, bE); N.pS = gan(); { const o = C.createOscillator(); o.type = 'triangle'; o.frequency.value = 62; serie(o, N.pS, bE); o.start(); fin.push(o); N.pO = o; }
    N.mG = gan(); N.mF = nudo('lowpass', { f: 220, q: 0.5 }); N.mS = gan(); { // la Libélula: motores pequeños y el batir de las alas, que va en una ganancia aparte para que el nivel pueda llegar a cero
      const a1 = gan(0.72), a2 = gan(0.72), al = C.createOscillator(), ak = gan(0.28); al.frequency.value = 12; al.connect(ak); ak.connect(a1.gain); ak.connect(a2.gain); al.start(); N.mA = al; bucle('pardo', N.mF, a1, N.mG, bE);
      const o = C.createOscillator(), o2 = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 73; o2.type = 'sawtooth'; o2.frequency.value = 74.1; const f = nudo('lowpass', { f: 330 }); o.connect(f); o2.connect(f); serie(f, a2, N.mS, bE); o.start(); o2.start(); fin.push(o, o2, al); }
    if (P.temperatura < 200 && P.biolum > 0.25 && P.flora.densidad > 0.4) { N.gG = gan(); const m = gan(0.5), o = C.createOscillator(), lf = C.createOscillator(), lg = gan(0.5); o.frequency.value = 3400 + rng() * 900; o.type = 'sine'; lf.type = 'square'; lf.frequency.value = 9 + rng() * 9; lf.connect(lg); lg.connect(m.gain); serie(o, m, nudo('lowpass', { f: 5200 }), N.gG, bA); o.start(); lf.start(); fin.push(o, lf); }
    // colchón: acorde muy suave del planeta, que respira despacio
    const raiz = 55 * Math.pow(2, Math.floor(rng() * 12) / 12), modoM = rng.pick([[1, 1.5, 2, 2.25, 3], [1, 1.5, 1.8, 2.4, 3], [1, 1.498, 2, 2.52, 3.36], [1, 1.335, 2, 2.67, 3.56]]); N.cG = gan(0); serie(N.cG, nudo('lowpass', { f: 900, q: 0.3 }), bM); N.voces = modoM.map((k, i) => { const m = gan(0); for (const d of [-1, 1]) { const o = C.createOscillator(); o.type = i % 2 ? 'sine' : 'triangle'; o.frequency.value = raiz * 2 * k; o.detune.value = d * (3 + i); o.connect(m); o.start(); fin.push(o); } m.connect(N.cG); return m; });
    va(sal.gain, 1, 0.8); for (const s of N.salidas) va(s.gain, 1, 0.8); listo = true;
  }
  const ponerEco = () => { if (vivo && eco && !eco.buffer) eco.buffer = cinta.eco; }; // unos 40 ms en la página, y no se puede partir: va en un paso suyo
  let listo = false; function arrancar() { if (!vivo) return; if (!C) { try { C = new AC(); } catch { return; } } if (C.state === 'suspended') C.resume?.().catch?.(() => {}); if (!listo) montar(); }
  const gesto = () => { arrancar(); if (C && C.state === 'running') quitar(); }, quitar = () => { for (const e of ['pointerdown', 'keydown', 'touchend']) removeEventListener(e, gesto, true); }; if (propio) for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, gesto, true); if (C) arrancar();
  const puede = () => listo && vivo && C.state === 'running' && !N.calla;

  /* --- sonidos sueltos --- */
  function lugar(pan, dist, humedo) { // destino con posición: panorama, distancia y eco
    const p = C.createStereoPanner ? C.createStereoPanner() : gan(1); if (p.pan) p.pan.value = clamp(pan, -0.9, 0.9); const v = gan(1 / (1 + dist * dist / 260)), f = nudo('lowpass', { f: clamp(16000 / (1 + dist / 22), 380, 16000) }); serie(p, f, v, bE); if (humedo) { const e = gan(humedo / (1 + dist / 60)); f.connect(e); e.connect(eco); } return p;
  }
  function env(gn, t, ata, v, cae) { gn.gain.setValueAtTime(0.0001, t); gn.gain.linearRampToValueAtTime(v, t + ata); gn.gain.exponentialRampToValueAtTime(0.0001, t + ata + cae); }
  function soplo(dest, { cinta: k = 'blanco', t = 0, f = 1000, f2 = f, q = 0.8, tipo = 'bandpass', v = 0.2, ata = 0.004, cae = 0.1, ritmo = 1 }) { const T = C.currentTime + t, s = C.createBufferSource(); s.buffer = cinta[k]; s.playbackRate.value = ritmo; const b = nudo(tipo, { f, q }), a = gan(0); b.frequency.setValueAtTime(f, T); b.frequency.exponentialRampToValueAtTime(Math.max(30, f2), T + ata + cae); env(a, T, ata, v, cae); serie(s, b, a, dest); s.start(T, Math.random() * 2); s.stop(T + ata + cae + 0.05); }
  function tono(dest, { t = 0, f = 440, f2 = f, tipo = 'sine', v = 0.1, ata = 0.005, cae = 0.2, fm = 0, fmr = 2, vib = 0, vibf = 6 }) { const T = C.currentTime + t, o = C.createOscillator(), a = gan(0); o.type = tipo; o.frequency.setValueAtTime(f, T); o.frequency.exponentialRampToValueAtTime(Math.max(15, f2), T + ata + cae); if (fm || vib) { const m = C.createOscillator(), mg = gan(fm ? f * fm : f * vib); m.frequency.value = fm ? f * fmr : vibf; serie(m, mg); mg.connect(o.frequency); m.start(T); m.stop(T + ata + cae + 0.05); } env(a, T, ata, v, cae); serie(o, a, dest); o.start(T); o.stop(T + ata + cae + 0.05); }
  const alterna = () => (N.pie = -(N.pie || 1)) * 0.16;
  function pisada(mat = 'suelo', agua = 0, k = 1) {
    if (!puede()) return; const m = mat === 'suelo' ? suelo : mat === 'blando' ? blando : mat, d = lugar(alterna(), 0, N.hueco * 0.8), a = 0.9 + Math.random() * 0.25, v = k * 0.30 * ({ hierba: 1.9, nieve: 1.7, arena: 1.9, roca: 2.3, papel: 1.5, grava: 1.25 }[m] || 1);
    if (agua) { soplo(d, { f: 700 * a, f2: 1700, q: 0.7, v: v * 1.1, ata: 0.02, cae: 0.22 }); soplo(d, { t: 0.09, f: 1900 * a, f2: 800, q: 1.2, v: v * 0.5, ata: 0.02, cae: 0.16 }); return; }
    if (m === 'metal') { soplo(d, { f: 320 * a, f2: 180, v: v * 1.2, cae: 0.06 }); for (const [f, z] of [[417, 0.10], [873, 0.06], [1391, 0.035]]) tono(d, { f: f * a, v: z * k, cae: 0.13 }); }
    else if (m === 'nieve') { for (let i = 0; i < 3; i++) soplo(d, { t: i * 0.035, f: (1500 + 900 * Math.random()) * a, f2: 2600, q: 2.2, v: v * (0.55 - i * 0.12), ata: 0.012, cae: 0.055 }); soplo(d, { f: 260, f2: 140, v: v * 0.7, cae: 0.08, tipo: 'lowpass' }); }
    else if (m === 'arena') soplo(d, { f: 900 * a, f2: 420, q: 0.4, v: v * 0.75, ata: 0.025, cae: 0.13, tipo: 'lowpass' });
    else if (m === 'grava' || m === 'roca') { soplo(d, { f: 240 * a, f2: 120, v: v, cae: 0.06, tipo: 'lowpass' }); const n = m === 'grava' ? 5 : 2; for (let i = 0; i < n; i++) soplo(d, { t: 0.008 + Math.random() * 0.07, f: 1800 + Math.random() * 3200, q: 3, v: v * 0.35, ata: 0.001, cae: 0.018 }); }
    else if (m === 'cristal') { soplo(d, { f: 3000 * a, q: 2, v: v * 0.35, cae: 0.04 }); for (let i = 0; i < 3; i++) tono(d, { t: i * 0.012, f: (2100 + Math.random() * 2600), v: 0.022 * k, cae: 0.35 }); }
    else if (m === 'papel') { soplo(d, { f: 2600 * a, f2: 1500, q: 0.9, v: v * 0.6, ata: 0.006, cae: 0.09 }); soplo(d, { t: 0.05, f: 4200, q: 1.5, v: v * 0.25, cae: 0.05 }); }
    else { soplo(d, { f: 1300 * a, f2: 700, q: 0.5, v: v * 0.55, ata: 0.018, cae: 0.10 }); soplo(d, { f: 200, f2: 110, v: v * 0.55, cae: 0.07, tipo: 'lowpass' }); soplo(d, { t: 0.05, f: 3600 * a, q: 0.8, v: v * 0.14, ata: 0.02, cae: 0.08 }); }
  }
  function trueno(k) { // primero el destello, luego el sonido: 340 m por segundo
    if (!puede() || aire < 0.15) return; const d = k.dist || 1500, t = Math.min(11, d / 340), cerca = smooth(1800, 350, d), v = clamp(1.15 - d / 7500, 0.18, 1) * (k.fuerza || 1) * 0.55, pan = Math.cos((k.ang || 0) + (N.yaw || 0)) * 0.6, p = C.createStereoPanner ? C.createStereoPanner() : gan(1); if (p.pan) p.pan.value = pan; p.connect(bE); const e = gan(0.5); p.connect(e); e.connect(eco);
    if (cerca > 0.05) { soplo(p, { t, f: 3400, f2: 500, q: 0.3, v: 0.32 * cerca, ata: 0.002, cae: 0.28 }); for (let i = 0; i < 5; i++) soplo(p, { t: t + 0.04 + Math.random() * 0.35, f: 1500 + Math.random() * 2500, f2: 300, q: 0.4, v: 0.18 * cerca * Math.random(), ata: 0.002, cae: 0.14 }); }
    const s = C.createBufferSource(); s.buffer = cinta.pardo; s.loop = true; s.playbackRate.value = 0.7 + Math.random() * 0.5; const f = nudo('lowpass', { f: lerp(130, 420, cerca), q: 0.4 }), a = gan(0), T = C.currentTime + t; a.gain.setValueAtTime(0, T); let u = T; const largo = lerp(5.5, 3.2, cerca), n = 5 + Math.floor(Math.random() * 5); for (let i = 0; i < n; i++) { const c = 1 - i / n; u += (0.05 + Math.random() * largo / n * 0.8); a.gain.linearRampToValueAtTime(v * (0.5 + 0.9 * Math.random()) * c * 1.5, u); u += 0.05 + Math.random() * largo / n * 0.6; a.gain.linearRampToValueAtTime(v * c * 0.35, u); } a.gain.linearRampToValueAtTime(0, u + 1.1); f.frequency.setValueAtTime(f.frequency.value, T); f.frequency.linearRampToValueAtTime(70, u + 1); serie(s, f, a, p); s.start(T, Math.random() * 3); s.stop(u + 1.2);
  }
  function pitido(q) {
    if (!puede()) return; const d = bE; if (q === 'escaneo') { for (let i = 0; i < 5; i++) tono(d, { t: i * 0.11, f: 880 + i * 110, f2: 980 + i * 120, v: 0.035, cae: 0.07 }); soplo(d, { f: 1200, f2: 4200, q: 6, v: 0.05, ata: 0.35, cae: 0.4 }); }
    else if (q === 'nuevo') [659, 880, 1109, 1319].forEach((f, i) => tono(d, { t: i * 0.085, f, v: 0.06, cae: 0.42, tipo: 'triangle' })); else if (q === 'ok') [740, 988].forEach((f, i) => tono(d, { t: i * 0.09, f, v: 0.05, cae: 0.2 })); else if (q === 'nada') tono(d, { f: 330, f2: 262, v: 0.08, cae: 0.16, tipo: 'triangle' }); else tono(d, { f: 1500, f2: 900, v: 0.07, cae: 0.04, tipo: 'triangle' });
  }
  /** Voz de un animal: el tono sale de su tamaño y el timbre, de su forma de vida. */
  function voz(que, e, p, dist, sal2, cam, yaw) {
    if (!puede()) return; const r = (a, b) => a + (b - a) * fract(Math.sin((e.i + 1) * 91.7 + a * 13.1 + b * 7.7) * 43758.5), dx = p.x - cam.x, dz = p.z - cam.z, l = Math.hypot(dx, dz) || 1, pan = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / l; const lejos = e.gigante || e.plan === 'mar', d = lugar(pan * Math.min(1, l / 6), lejos ? dist * 0.10 : dist * 0.7, lejos ? 0.9 : 0.35), f0 = clamp(520 / Math.pow(Math.max(0.15, e.alto), 0.85), 42, 1900) * (0.94 + 0.12 * Math.random()), w = que === 'susto' ? 1.35 : 1;
    if (e.plan === 'mar') { if (que === 'salto' || que === 'caida') { soplo(d, { cinta: 'rosa', f: 900, f2: 220, q: 0.2, tipo: 'lowpass', v: que === 'caida' ? 0.9 : 0.5, ata: 0.05, cae: 1.6 }); return; } if (que === 'soplo') { soplo(d, { f: 900, f2: 2600, q: 0.5, v: 0.5, ata: 0.15, cae: 0.9 }); return; } const n = 2 + Math.floor(Math.random() * 3); let t = 0; for (let i = 0; i < n; i++) { const a = r(90, 170) * [1, 1.5, 1.25, 2][Math.floor(Math.random() * 4)], cae = 0.9 + Math.random() * 1.3; tono(d, { t, f: a, f2: a * (Math.random() < 0.5 ? 1.7 : 0.62), v: 0.30, ata: 0.25, cae, vib: 0.02, vibf: 5 }); t += cae * 0.75; } return; }
    if (e.gigante) { const f = r(38, 58); for (const [m, v] of [[1, 0.5], [2, 0.26], [3, 0.12], [4.02, 0.05]]) tono(d, { f: f * m, f2: f * m * 0.86, tipo: 'sawtooth', v: v * 0.42, ata: 0.6, cae: 2.6, vib: 0.008, vibf: 4 }); return; }
    if (e.plan === 'aire') { const n = 1 + Math.floor(r(1, 5)), s = r(0.7, 1.7); for (let i = 0; i < n; i++) tono(d, { t: i * r(0.09, 0.2), f: f0 * s * 2.2, f2: f0 * s * (i % 2 ? 3.1 : 1.6), v: 0.10, ata: 0.012, cae: r(0.08, 0.2), fm: r(0, 0.35), fmr: r(0.5, 2) }); return; }
    if (e.plan === 'bandada') { for (let i = 0; i < 9; i++) tono(d, { t: Math.random() * 0.8, f: 2300 + Math.random() * 1500, f2: 3200 + Math.random() * 900, v: 0.02, cae: 0.05 }); return; }
    if (e.plan === 'flota') { const f = r(220, 440); for (const m of [1, 1.5, 2.01]) tono(d, { f: f * m, f2: f * m * 1.03, v: 0.05, ata: 0.5, cae: 1.8, vib: 0.006, vibf: 3 }); return; }
    if (e.reptil) { const n = 4 + Math.floor(r(2, 9)), dt = r(0.03, 0.075); for (let i = 0; i < n; i++) soplo(d, { t: i * dt, f: r(1300, 3800) * w, q: 5, v: 0.3, ata: 0.001, cae: 0.02 }); return; }
    const n = que === 'susto' ? 2 : 1 + Math.floor(Math.random() * 2), cu = r(0, 1); for (let i = 0; i < n; i++) { const t = i * 0.42, cae = que === 'susto' ? 0.28 : 0.55 + r(0, 0.5); tono(d, { t, f: f0 * w, f2: f0 * w * lerp(0.6, 1.35, cu), tipo: cu > 0.5 ? 'sawtooth' : 'square', v: 0.055, ata: 0.06, cae, fm: 0.16, fmr: r(0.4, 1), vib: 0 }); tono(d, { t, f: f0 * 2 * w, f2: f0 * 2 * lerp(0.7, 1.2, cu), v: 0.06, ata: 0.08, cae: cae * 0.8 }); soplo(d, { t, f: f0 * 3, q: 2, v: 0.03, ata: 0.05, cae }); }
  }

  /* --- lo continuo --- */
  let tO = 0, orilla = 0, motorK = 0, motorT = 0, acorde = 0; const camU = V3(); N.hueco = 0;
  function update(dt, { jugador, ec, camPos, campo, estado, pausado, clima, fauna }) {
    if (!listo || !vivo) return; if (fauna && !N.oye) { N.oye = true; fauna.oir = (q, e, p, d, s) => voz(q, e, p, d, s, camU, N.yaw); } camU.copy(camPos); N.yaw = jugador?.st?.yaw || 0; N.calla = pausado || estado === 'cargando'; for (const s of N.salidas) va(s.gain, N.calla ? 0 : 1, N.calla ? 0.12 : 0.5); if (N.calla) return;
    const t = C.currentTime, v = clima?.viento ?? 0.45, fuera = clima?.cobijo ?? 1, st = jugador?.st, alto = clamp((camPos.y - Math.max(0, campo.altura(camPos.x, camPos.z))) / 60, 0, 1), ra = 0.62 + 0.25 * Math.sin(t * 0.37) + 0.18 * Math.sin(t * 0.91 + 1) + 0.1 * Math.sin(t * 2.3), veloz = st ? clamp((st.rapidez || 0) / 26, 0, 0.6) : 0;
    const k = aire * (0.10 + 0.34 * v + alto * 0.22 + veloz * 0.3) * ra * lerp(0.25, 1, fuera); va(N.vG.gain, k * 0.62, 0.3); va(N.vF.frequency, 210 + 520 * k * lerp(0.4, 1, fuera), 0.4); va(N.sG.gain, clamp(v - 0.6, 0, 1.6) * 0.16 * ra * fuera * aire + (1 - fuera) * 0.03, 0.4); va(N.sF.frequency, 430 + 420 * ra + 120 * v, 0.5);
    const ll = clima?.lluvia || 0; va(N.lG.gain, ll * 0.085, 0.5); va(N.dG.gain, ll * 0.30, 0.5); va(N.lB.gain, ll * 0.10, 0.5); if (N.gG) va(N.gG.gain, 0.012 * smooth(0.4, 0.9, ec.dia < 0.5 ? 1 - ec.dia : 0) * (1 - ll) * fuera, 1);
    if ((tO -= dt) < 0 && campo.liquido) { tO = 0.5; let m = 1e9; for (let a = 0; a < 8; a++) for (const r of [4, 12, 26, 48]) { const h = campo.altura(camPos.x + Math.cos(a * 0.785) * r, camPos.z + Math.sin(a * 0.785) * r); if (h < 0) m = Math.min(m, r); } orilla = m > 90 ? 0 : 1 / (1 + m * m / 160); }
    const liq = campo.liquido?.tipo, ola = 0.55 + 0.45 * Math.sin(t * 0.55) * Math.sin(t * 0.21 + 1); if (liq === 'agua' || liq === 'exotico') { va(N.aG.gain, orilla * 0.34 * fuera, 0.8); va(N.aM.gain, 0.35 + 0.65 * ola, 0.5); } if (liq === 'lava') va(N.rG.gain, 0.25 + orilla * 0.9, 0.8);
    const pr = st?.propulsor || 0; va(N.pG.gain, pr * 0.15, 0.05); va(N.pF.frequency, 380 + 900 * pr, 0.08); va(N.pS.gain, pr * 0.05, 0.06); if (N.pO) va(N.pO.frequency, 52 + 26 * pr, 0.1);
    motorT += dt; if (motorT > 0.25) motorK = 0; N.mk = lerp(N.mk || 0, motorK, damp(3, dt)); va(N.mG.gain, N.mk * 0.62, 0.08); va(N.mF.frequency, 140 + 560 * N.mk, 0.1); va(N.mA.frequency, 8 + 9 * N.mk, 0.1); va(N.mS.gain, N.mk * 0.055, 0.08); N.hueco = 1 - fuera; va(N.eco.gain, lerp(0.30, 0.95, N.hueco), 0.4);
    if ((acorde -= dt) < 0) { acorde = 9 + Math.random() * 8; N.voces.forEach((m, i) => va(m.gain, Math.random() < (i === 0 ? 0.95 : 0.55) ? 0.10 + Math.random() * 0.12 : 0, 3.5)); } va(N.cG.gain, ext ? 0 : 0.058, 2); // en la nave ya suena su música
  }
  return {
    update, pisada, trueno, pitido, voz, arrancar, ponerEco, get contexto() { return C; },
    salto() { if (puede()) soplo(lugar(0, 0, 0), { f: 500, f2: 1300, q: 0.7, v: 0.10, ata: 0.05, cae: 0.18 }); },
    caida(k, m) { if (!puede()) return; pisada(m, 0, 0.9 + k); const d = lugar(0, 0, N.hueco); soplo(d, { cinta: 'rosa', f: 170, f2: 60, tipo: 'lowpass', v: 0.25 + 0.7 * k, ata: 0.004, cae: 0.16 + 0.2 * k }); },
    chapuzon() { if (!puede()) return; const d = lugar(0, 0, 0.2); soplo(d, { f: 700, f2: 2400, q: 0.3, v: 0.6, ata: 0.02, cae: 0.6 }); soplo(d, { t: 0.06, cinta: 'rosa', f: 400, f2: 120, tipo: 'lowpass', v: 0.7, ata: 0.02, cae: 0.5 }); for (let i = 0; i < 6; i++) tono(d, { t: 0.2 + Math.random() * 0.6, f: 300 + Math.random() * 500, f2: 700 + Math.random() * 700, v: 0.03, cae: 0.07 }); },
    motor(k) { motorK = clamp(k, 0, 1); motorT = 0; },
    dispose() { vivo = false; quitar(); if (!listo) { if (propio) C?.close?.(); return; } const T = C.currentTime; for (const s of N.salidas) { s.gain.cancelScheduledValues(T); s.gain.setTargetAtTime(0, T, 0.05); } setTimeout(() => { for (const f of fin) { try { f.stop?.(); } catch { /* ya parado */ } try { f.disconnect(); } catch { /* ya suelto */ } } for (const n of [bA, bE, bM, eco, N.eco, ...N.salidas]) { try { n.disconnect(); } catch { /* ya suelto */ } } if (propio) C.close?.().catch?.(() => {}); fin = []; cinta = {}; }, 350); },
  };
}
/* ---------------------------------------------------------------------
   Cuevas: una o dos por planeta. Cada una es un campo de distancias
   (túneles y salas que se funden, ruido, columnas y suelo) guardado en una
   rejilla: de ahí salen la malla y las colisiones, así que lo que se ve es
   lo que se pisa. La luz de cristales, setas, hilos y lava se hornea en los
   vértices, con sombras. El terreno se talla en la entrada y se recorta en
   la boca y en la sima. El lago es un espejo: el mundo dado la vuelta bajo
   el agua, sin pintar la escena dos veces.
   --------------------------------------------------------------------- */
const SIN_CUEVAS = new Set(['ciudad', 'maquina', 'tablero', 'pixel', 'papel', 'tinta', 'acuarela', 'cuantico']);
const NOMBRES_CUEVA = {
  gruta: ['Gruta de los Hilos de Luz', 'Cueva del Lago Quieto', 'Gruta del Eco', 'Caverna de las Columnas', 'Cueva de la Lluvia Lenta'],
  setas: ['Cueva de las Esporas', 'Gruta de los Faroles', 'Caverna de los Sombreros', 'Cueva del Bosque Ciego'],
  geoda: ['Geoda Mayor', 'Cueva de los Cristales', 'Gruta del Prisma', 'Vientre de Cuarzo', 'Sala de las Agujas'],
  hielo: ['Cueva Azul', 'Gruta del Hielo Antiguo', 'Garganta de Escarcha', 'Caverna del Aliento'],
  lava: ['Tubo del Dragón', 'Cueva del Fuego Lento', 'Gruta de la Fragua', 'Garganta de Basalto'],
};
const smaxK = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
const sminK = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

const GLSL_CUEVA_V = 'attribute vec3 aLuz;attribute vec4 aCue;varying vec3 vCL;varying vec4 vCD;\n';
const GLSL_CUEVA_F = /* glsl */`
varying vec3 vCL;varying vec4 vCD;
uniform vec2 uVuelta;uniform vec4 uPozaC;uniform vec3 uGloA;uniform vec3 uGloB;uniform float uVetaK;
vec3 cW,cWN,cN;float cHum;
void spPosCueva(vec3 nv){ cW=vSpWorld; cWN=normalize(inverseTransformDirection(normalize(nv),viewMatrix)); if(uVuelta.y>0.5){ cW.y=2.0*uVuelta.x-cW.y; cWN.y=-cWN.y; } if(vCD.w>0.0||(cW.y<uPozaC.w&&distance(cW.xz,uPozaC.xy)<uPozaC.z))discard; cN=cWN; cHum=0.0; }
vec3 spBrilloCueva(vec3 n,float hum){
  vec3 ojo=cameraPosition; if(uVuelta.y>0.5)ojo.y=2.0*uVuelta.x-ojo.y; vec3 V=normalize(ojo-cW); vec3 s=vec3(0.0);
  if(uLampOn>0.01){ vec3 L=uLampPos-cW; float d=length(L); L/=max(d,1e-3); float co=smoothstep(0.80,0.97,dot(-L,uLampDir)); s+=uLampCol*uLampOn*co/(1.0+0.035*d*d)*pow(max(dot(n,normalize(L+V)),0.0),mix(14.0,110.0,hum))*mix(0.05,1.3,hum); }
  s+=vCL*pow(1.0-clamp(dot(n,V),0.0,1.0),3.0)*hum*0.75; return s;
}
`;
const LUZ_CUEVA = /* glsl */`
reflectedLight.directDiffuse*=vCD.y;reflectedLight.directSpecular*=vCD.y;reflectedLight.indirectDiffuse*=vCD.y*mix(0.35,1.0,vCD.x);
{ float pu=0.90+0.10*sin(uT*0.7+cW.x*0.23+cW.z*0.19); reflectedLight.indirectDiffuse+=diffuseColor.rgb*(vCL*pu+vec3(0.010,0.010,0.016))*mix(0.35,1.0,vCD.x); reflectedLight.directDiffuse+=spLampara(cW,cN,diffuseColor.rgb)*mix(0.55,1.0,vCD.x); }
`;

/** Generador: cede el paso entre trozo y trozo para que la pantalla de carga no se quede quieta (ver montar() en 20-init.js). */
function* crearCuevas(P, U, campo, Q, uPerfil) {
  if (P.arq === 'nubes' || P.plataforma || SIN_CUEVAS.has(P.estilo)) return null;
  const cel = Q.minSize ? Q.minSize / Q.res : 0.5, uBoca = 1.4 - cel; // ancho de celda del terreno: la pared de la entrada ocupa una celda
  const N = campo.ruido, liq = campo.liquido, lim = liq ? 1.3 : -1e9;
  const grupo = new THREE.Group(); grupo.name = 'sp-cuevas';
  const temaBase = (r) => (P.estilo || P.arq === 'cristal' ? 'geoda' : P.arq === 'volcan' || P.temperatura > 180 ? 'lava' : P.arq === 'hielo' || P.arq === 'tundra' || P.temperatura < -45 ? 'hielo' : P.arq === 'hongos' || P.arq === 'pantano' ? 'setas' : P.arq === 'desierto' || P.arq === 'rocoso' ? (r() < 0.7 ? 'geoda' : 'gruta') : r.pick(['gruta', 'gruta', 'setas', 'geoda']));
  const temas = []; const temaDe = (r) => { let t = temaBase(r); if (temas.includes(t)) t = { lava: 'geoda', hielo: r() < 0.6 ? 'geoda' : 'gruta', geoda: P.estilo ? 'geoda' : P.temperatura > 110 ? 'lava' : 'gruta', setas: r() < 0.5 ? 'gruta' : 'geoda', gruta: r() < 0.5 ? 'geoda' : 'setas' }[t]; temas.push(t); return t; };

  /* ---------- dónde y con qué forma ---------- */
  function cubierta(pl) { // cuánta roca queda por encima en el peor punto
    let m = 1e9; const ve = (x, z, top) => { m = Math.min(m, campo.altura(x, z) - top); };
    for (const t of pl.tramos) for (let k = 0; k <= 3; k++) { const f = k / 3; if (t.s0 + (t.s1 - t.s0) * f < 6.5) continue; const x = lerp(t.ax, t.bx, f), z = lerp(t.az, t.bz, f), y = lerp(t.ay, t.by, f), r = lerp(t.ra, t.rb, f); ve(x, z, y + r); ve(x - pl.dz * r, z + pl.dx * r, y + r * 0.6); ve(x + pl.dz * r, z - pl.dx * r, y + r * 0.6); }
    for (const s of pl.salas) { ve(s.x, s.z, s.cy + s.ry); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; ve(s.x + Math.cos(a) * s.rx * 0.8, s.z + Math.sin(a) * s.rz * 0.8, s.cy + s.ry * 0.62); } }
    return m;
  }
  function trazar(r, x0, z0, dx, dz, f0, pen, corta) {
    const R = 2.45, pl = { x0, z0, dx, dz, f0, tramos: [], salas: [] }; let s = 0, x = x0 - dx * 1.6, z = z0 - dz * 1.6, f = f0, rad = R, ang = Math.atan2(dz, dx);
    const paso = (l, giro, rb, p) => { ang += giro; const nx = x + Math.cos(ang) * l, nz = z + Math.sin(ang) * l, nf = f - l * p; pl.tramos.push({ ax: x, ay: f + rad * 0.74, az: z, ra: rad, fa: f, bx: nx, by: nf + rb * 0.74, bz: nz, rb, fb: nf, s0: s, s1: s + l }); s += l; x = nx; z = nz; f = nf; rad = rb; };
    const lado = r.chance(0.5) ? 1 : -1, g = r.range(0.25, 0.5) * lado;
    paso(3.4, 0, 2.42, 0.005); paso(5.4, 0, 2.35, pen * 0.85); paso(r.range(7, 10), g, 2.05, pen); paso(r.range(7, 10), g, 2.7, pen);
    const A = { rx: r.range(10.5, 14), rz: r.range(9, 12), H: r.range(8, 11) }; const l1 = A.rx * 0.82; const ax = x + Math.cos(ang) * l1, az = z + Math.sin(ang) * l1, fA = f - l1 * pen * 0.5;
    pl.tramos.push({ ax: x, ay: f + rad * 0.74, az: z, ra: rad, fa: f, bx: x + Math.cos(ang) * l1 * 0.6, by: fA + 3.4, bz: z + Math.sin(ang) * l1 * 0.6, rb: 3.6, fb: fA, s0: s, s1: s + l1 * 0.6 }); s += l1;
    pl.salas.push({ x: ax, z: az, f: fA, rx: A.rx, rz: A.rz, ry: A.H * 0.62, cy: fA + A.H * 0.38, c: Math.cos(ang), s: Math.sin(ang), s0: s });
    if (!corta) { // galería estrecha y sala del fondo, algo más alta
      const a2 = ang + lado * r.range(0.75, 1.25); x = ax + Math.cos(a2) * A.rx * 0.7; z = az + Math.sin(a2) * A.rz * 0.7; f = fA + 0.4; rad = 2.1; ang = a2; paso(r.range(8, 10), r.range(-0.2, 0.2), 1.75, -0.10); paso(r.range(6, 9), r.range(-0.4, 0.4), 2.1, -0.10);
      const B = { rx: r.range(7, 9.5), rz: r.range(6.5, 8.5), H: r.range(6, 8.5) }, l2 = B.rx * 0.85, bx = x + Math.cos(ang) * l2, bz = z + Math.sin(ang) * l2, fB = f + 0.3; pl.tramos.push({ ax: x, ay: f + rad * 0.74, az: z, ra: rad, fa: f, bx: x + Math.cos(ang) * l2 * 0.6, by: fB + 2.4, bz: z + Math.sin(ang) * l2 * 0.6, rb: 2.6, fb: fB, s0: s, s1: s + l2 * 0.6 }); s += l2;
      pl.salas.push({ x: bx, z: bz, f: fB, rx: B.rx, rz: B.rz, ry: B.H * 0.62, cy: fB + B.H * 0.38, c: Math.cos(ang), s: Math.sin(ang), s0: s });
    }
    pl.fMin = Math.min(...pl.tramos.map((t) => t.fb), ...pl.salas.map((q) => q.f)); return pl;
  }
  function buscar(sal, dMin, dMax, otra, loma) {
    const r = makeRng(P.seed, 'cueva' + sal); let mejor = null, probadas = 0;
    for (let i = 0; i < 420 && probadas < 26; i++) {
      const a = r() * TAU, dd = lerp(dMin, dMax, Math.pow(r(), 0.8)), x0 = (loma ? loma.x : 0) + Math.cos(a) * dd, z0 = (loma ? loma.z : 0) + Math.sin(a) * dd, d = Math.hypot(x0, z0); if (d < campo.pad.r + 55) continue; if (otra && Math.hypot(x0 - otra.x0, z0 - otra.z0) < 240) continue;
      const h0 = campo.altura(x0, z0); if (h0 < lim + 3.5) continue; const e = 6, gx = (campo.altura(x0 + e, z0) - campo.altura(x0 - e, z0)) / (2 * e), gz = (campo.altura(x0, z0 + e) - campo.altura(x0, z0 - e)) / (2 * e), pe = Math.hypot(gx, gz); if (pe > 1.3) continue;
      const b = r() * TAU, dx = pe > 0.1 ? gx / pe : Math.cos(b), dz = pe > 0.1 ? gz / pe : Math.sin(b); let techo = 1e9; for (const v of [-3, 0, 3]) for (const u of [3.2, 5.6]) techo = Math.min(techo, campo.altura(x0 + dx * u - dz * v, z0 + dz * u + dx * v));
      const f0 = Math.min(h0 - 0.8, techo - 5.9), hondo = h0 - f0; if (f0 < lim + 0.6 || hondo > 8.2) continue; const largo = clamp(hondo * 3.3, 8, 27), hi = campo.altura(x0 - dx * largo, z0 - dz * largo); if ((hi - f0) / largo > 0.40 || (f0 - hi) / largo > 0.22) continue;
      let cuelga = 0; for (let k = 1; k <= 6; k++) { const u = k / 6 * largo; cuelga = Math.max(cuelga, lerp(f0, hi, k / 6) - campo.altura(x0 - dx * u, z0 - dz * u)); } if (cuelga > 0.45) continue;
      probadas++; for (const [pen, corta] of [[0.10, false], [0.18, false], [0.26, false], [0.34, false], [0.18, true], [0.32, true]]) {
        const pl = trazar(makeRng(P.seed, `traza${sal}:${i}`), x0, z0, dx, dz, f0, pen, corta); if (pl.fMin < lim) continue; if (cubierta(pl) < 2.4) continue; let choca = false; for (const s of pl.salas) if (Math.hypot(s.x, s.z) < campo.pad.r + 40) choca = true; if (choca) continue;
        const mira = (-dx * -x0 + -dz * -z0) / d; const n = -hondo * 0.7 - pen * 8 - (corta ? 6 : 0) + mira * 2.5 - Math.abs(d - 170) / 90 + r() * 1.5; if (!mejor || n > mejor.n) mejor = { n, ...pl, largo, hi }; break;
      }
    }
    return mejor;
  }

  /* ---------- el campo de distancias y su rejilla ---------- */
  function* construir(pl, k) {
    const r = makeRng(P.seed, 'dentro' + k), tema = temaDe(r), A = pl.salas[0], vox = { alta: 0.5, media: 0.62, baja: 0.85 }[Q.nivelCueva] || 0.55, amp = { hielo: 0.75, lava: 0.65, gruta: 1.15, setas: 1.1, geoda: 0.95 }[tema];
    const conLago = tema !== 'lava' && (tema === 'hielo' || (P.temperatura > -20 && P.temperatura < 110)) && P.estilo !== 'metal'; const pr = Math.min(A.rx, A.rz) * r.range(0.40, 0.52), pa = Math.atan2(A.s, A.c) + r.range(1.9, 4.3), poza = conLago || tema === 'lava' ? { x: A.x + Math.cos(pa) * A.rx * 0.36, z: A.z + Math.sin(pa) * A.rz * 0.36, r: pr, y: A.f - 0.22, lava: tema === 'lava' } : null;
    let sima = null; { const xs = A.x + (poza ? (poza.x - A.x) * 0.8 : r.range(-2, 2)), zs = A.z + (poza ? (poza.z - A.z) * 0.8 : r.range(-2, 2)), h = campo.altura(xs, zs), alto = A.cy + A.ry; if (h - alto < 17 && Math.hypot(xs - pl.x0, zs - pl.z0) > 14) sima = { x: xs, z: zs, r: r.range(1.7, 2.4), y0: A.cy, y1: h + 2.5, h }; }
    const cols = []; { const n = tema === 'hielo' ? 2 : r.int(3, 6); for (let i = 0; i < n * 4 && cols.length < n; i++) { const a = r() * TAU, d = r.range(0.45, 0.82), x = A.x + (Math.cos(a) * A.rx * A.c - Math.sin(a) * A.rz * A.s) * d, z = A.z + (Math.cos(a) * A.rx * A.s + Math.sin(a) * A.rz * A.c) * d; if (poza && Math.hypot(x - poza.x, z - poza.z) < poza.r + 0.6) continue; if (sima && Math.hypot(x - sima.x, z - sima.z) < sima.r + 1.6) continue; if (pl.tramos.some((t) => distSeg(x, z, t) < 2.6)) continue; if (cols.some((c) => Math.hypot(c.x - x, c.z - z) < 3.4)) continue; cols.push({ x, z, r: r.range(0.45, 0.95), f: A.f, h: A.ry * 1.2, w: r() * 9 }); } }
    function distSeg(x, z, t) { const ux = t.bx - t.ax, uz = t.bz - t.az, l = ux * ux + uz * uz || 1, h = clamp(((x - t.ax) * ux + (z - t.az) * uz) / l, 0, 1); return Math.hypot(x - t.ax - ux * h, z - t.az - uz * h); }
    // límites
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9; const mete = (x, y, z, q) => { x0 = Math.min(x0, x - q); x1 = Math.max(x1, x + q); y0 = Math.min(y0, y - q); y1 = Math.max(y1, y + q); z0 = Math.min(z0, z - q); z1 = Math.max(z1, z + q); };
    for (const t of pl.tramos) { mete(t.ax, t.ay, t.az, t.ra); mete(t.bx, t.by, t.bz, t.rb); } for (const s of pl.salas) { const m = Math.max(s.rx, s.rz); x0 = Math.min(x0, s.x - m); x1 = Math.max(x1, s.x + m); z0 = Math.min(z0, s.z - m); z1 = Math.max(z1, s.z + m); y0 = Math.min(y0, s.f - 1.6); y1 = Math.max(y1, s.cy + s.ry); } if (sima) y1 = Math.max(y1, sima.y1);
    const mg = amp + 1.4; x0 -= mg; y0 -= 0.8; z0 -= mg; x1 += mg; y1 += mg * (sima ? 0.3 : 1); z1 += mg; const nx = Math.ceil((x1 - x0) / vox) + 1, ny = Math.ceil((y1 - y0) / vox) + 1, nz = Math.ceil((z1 - z0) / vox) + 1;
    function hueco(x, y, z) { // distancia a la pared sin ruido (positiva en el aire)
      let a = -1e3; for (const t of pl.tramos) { const ux = t.bx - t.ax, uy = t.by - t.ay, uz = t.bz - t.az, h = clamp(((x - t.ax) * ux + (y - t.ay) * uy + (z - t.az) * uz) / (ux * ux + uy * uy + uz * uz), 0, 1), ex = x - t.ax - ux * h, ey = y - t.ay - uy * h, ez = z - t.az - uz * h; a = smaxK(a, t.ra + (t.rb - t.ra) * h - Math.sqrt(ex * ex + ey * ey + ez * ez), 1.5); }
      for (const s of pl.salas) { const ex = x - s.x, ez = z - s.z, lx = ex * s.c + ez * s.s, lz = -ex * s.s + ez * s.c, ly = y - s.cy, k0 = Math.sqrt((lx / s.rx) ** 2 + (ly / s.ry) ** 2 + (lz / s.rz) ** 2), k1 = Math.sqrt((lx / (s.rx * s.rx)) ** 2 + (ly / (s.ry * s.ry)) ** 2 + (lz / (s.rz * s.rz)) ** 2); a = smaxK(a, k0 < 1e-4 ? s.ry : k0 * (1 - k0) / k1, 2.4); }
      if (sima && y > sima.y0) a = smaxK(a, sima.r + 0.14 - Math.hypot(x - sima.x, z - sima.z), 1.3); return a;
    }
    // suelo: el del tramo o la sala más cercanos, fundidos, con el hueco del lago
    const piso = new Float32Array(nx * nz), sd = new Float32Array(nx * nz); for (let c = 0; c < nz; c++) for (let a = 0; a < nx; a++) { const x = x0 + a * vox, z = z0 + c * vox; let sw = 0, sf = 0, ss = 0; for (const t of pl.tramos) { const ux = t.bx - t.ax, uz = t.bz - t.az, h = clamp(((x - t.ax) * ux + (z - t.az) * uz) / (ux * ux + uz * uz || 1), 0, 1), d = Math.hypot(x - t.ax - ux * h, z - t.az - uz * h), w = 1 / Math.pow(0.35 + Math.max(0, d - 0.6), 4); sw += w; sf += w * lerp(t.fa, t.fb, h); ss += w * lerp(t.s0, t.s1, h); } for (const s of pl.salas) { const d = Math.max(0, Math.hypot(x - s.x, z - s.z) - Math.min(s.rx, s.rz) * 0.6), w = 1 / Math.pow(0.35 + d, 4); sw += w; sf += w * s.f; ss += w * s.s0; } const s = ss / sw, m = smooth(4, 9, s); let f = sf / sw + (N.n2(x / 3.3, z / 3.3) * 0.17 + N.n2(x / 1.15, z / 1.15) * 0.05) * m; if (poza) f -= 1.2 * smooth(poza.r, poza.r * 0.5, Math.hypot(x - poza.x, z - poza.z) + N.n2(x / 4.1 + 3, z / 4.1) * 1.3); piso[c * nx + a] = f; sd[c * nx + a] = s; }
    // por columnas de la planta: cuánto ruido se deja, lo lejos que cae la sima y si hay un pilar cerca
    const F = new Float32Array(nx * ny * nz).fill(-2), B = 5, rb = B * vox * 0.87, Qm = amp * 1.4 + 0.9, f3 = { hielo: 7.5, lava: 6.5, geoda: 4.6 }[tema] || 6.2, techoS = sima ? sima.h : 1e9;
    const mP = new Float64Array(nx * nz), dS = new Float64Array(nx * nz), mS = new Float64Array(nx * nz), hayCol = new Uint8Array(nx * nz); for (let c = 0; c < nz; c++) for (let a = 0; a < nx; a++) { const q = c * nx + a, x = x0 + a * vox, z = z0 + c * vox, u = (x - pl.x0) * pl.dx + (z - pl.z0) * pl.dz; mP[q] = u < 9 ? smooth(1.5, 8, Math.max(u, (sd[q] - 3) * 0.8)) : 1; if (sima) { dS[q] = Math.hypot(x - sima.x, z - sima.z); mS[q] = smooth(0.2, 3.2, dS[q] - sima.r); } for (const k of cols) if ((x - k.x) ** 2 + (z - k.z) ** 2 <= 9) hayCol[q] = 1; }
    // por bloques: los que quedan lejos de todo hueco son roca maciza, y en los demás solo cuentan los tramos que llegan hasta ellos
    const nT = pl.tramos.length, W = 14, T = new Float64Array(nT * W), cerca = new Int32Array(nT), enC = new Float64Array(nT); pl.tramos.forEach((t, i) => { const ux = t.bx - t.ax, uy = t.by - t.ay, uz = t.bz - t.az, uf = t.fb - t.fa, l2 = ux * ux + uy * uy + uz * uz; T.set([t.ax, t.ay, t.az, ux, uy, uz, l2, t.ra, t.rb - t.ra, t.fa, uf, ux * ux + uf * uf + uz * uz, rb * (1 + Math.abs(t.rb - t.ra) / Math.sqrt(l2))], i * W); });
    const nS = pl.salas.length, SL = new Float64Array(nS * 4);
    for (let kz = 0; kz < nz; kz += B, yield) for (let ky = 0; ky < ny; ky += B) for (let kx = 0; kx < nx; kx += B) {
      const cx = x0 + (kx + B / 2) * vox, cy = y0 + (ky + B / 2) * vox, cz = z0 + (kz + B / 2) * vox; if (hueco(cx, cy, cz) < -rb - Qm) continue; const X = Math.min(nx, kx + B), Y = Math.min(ny, ky + B), Z = Math.min(nz, kz + B);
      let alMenos = -1e3, n = 0; for (let i = 0, p = 0; i < nT; i++, p += W) { const ax = cx - T[p], ay = cy - T[p + 1], az = cz - T[p + 2], h = clamp((ax * T[p + 3] + ay * T[p + 4] + az * T[p + 5]) / T[p + 6], 0, 1), ex = ax - T[p + 3] * h, ey = ay - T[p + 4] * h, ez = az - T[p + 5] * h; enC[i] = T[p + 7] + T[p + 8] * h - Math.sqrt(ex * ex + ey * ey + ez * ez); alMenos = Math.max(alMenos, enC[i] - T[p + 12]); } for (let i = 0; i < nT; i++) if (enC[i] + T[i * W + 12] > alMenos - 3) cerca[n++] = i * W;
      for (let c = kz; c < Z; c++) for (let a = kx; a < X; a++) {
        const q = c * nx + a, x = x0 + a * vox, z = z0 + c * vox, f = piso[q], col = hayCol[q] === 1; for (let i = 0; i < nS; i++) { const s = pl.salas[i], ex = x - s.x, ez = z - s.z, lx = ex * s.c + ez * s.s, lz = -ex * s.s + ez * s.c; SL[i * 4] = (lx / s.rx) ** 2; SL[i * 4 + 1] = (lz / s.rz) ** 2; SL[i * 4 + 2] = (lx / (s.rx * s.rx)) ** 2; SL[i * 4 + 3] = (lz / (s.rz * s.rz)) ** 2; }
        for (let b = Math.max(ky, Math.ceil((f - 2 - y0) / vox)), o = (c * ny + b) * nx + a; b < Y; b++, o += nx) {
          const y = y0 + b * vox, yp = y - f, m = sima ? mP[q] * (smooth(0.2, 3, techoS - y) * (y > sima.y0 ? mS[q] : 1)) : mP[q]; let v = -1e3;
          for (let i = 0; i < n; i++) { const p = cerca[i], ax = x - T[p], ay = y - T[p + 1], az = z - T[p + 2]; let h = (ax * T[p + 3] + ay * T[p + 4] + az * T[p + 5]) / T[p + 6]; h = h < 0 ? 0 : h > 1 ? 1 : h; const ex = ax - T[p + 3] * h, ey = ay - T[p + 4] * h, ez = az - T[p + 5] * h; v = smaxK(v, T[p + 7] + T[p + 8] * h - Math.sqrt(ex * ex + ey * ey + ez * ez), 1.5); }
          for (let i = 0, j = 0; i < nS; i++, j += 4) { const s = pl.salas[i], ly = y - s.cy, k0 = Math.sqrt(SL[j] + (ly / s.ry) ** 2 + SL[j + 1]), k1 = Math.sqrt(SL[j + 2] + (ly / (s.ry * s.ry)) ** 2 + SL[j + 3]); v = smaxK(v, k0 < 1e-4 ? s.ry : k0 * (1 - k0) / k1, 2.4); }
          if (sima && y > sima.y0) v = smaxK(v, sima.r + 0.14 - dS[q], 1.3);
          if (!col && v - Qm > yp + 0.87) { F[o] = yp > 3 ? 3 : yp; continue; } // en medio del aire y pegado al suelo, manda el suelo
          if (v > -Qm) { // más adentro de la roca, el ruido ya no puede abrir nada
            let w = N.n3(x / f3, y / (f3 * 0.8), z / f3) * amp + N.n3(x / 2.3, y / 1.9, z / 2.3) * amp * 0.34; if (tema === 'geoda') w = w * 0.7 + (Math.abs(N.n3(x / 3.1, y / 3.1, z / 3.1)) - 0.3) * 0.9; else if (tema === 'lava') w += Math.sin(y * 3.1 + N.n2(x / 5, z / 5)) * 0.10; v += w * m;
            if (v < 1.4) { let d = -9; for (let i = 0; i < n; i++) { const p = cerca[i], ax = x - T[p], ay = y - T[p + 9] - 1.2, az = z - T[p + 2], h = clamp((ax * T[p + 3] + ay * T[p + 10] + az * T[p + 5]) / T[p + 11], 0, 1), ex = ax - T[p + 3] * h, ey = ay - T[p + 10] * h, ez = az - T[p + 5] * h; d = Math.max(d, 1.42 - Math.sqrt(ex * ex + ey * ey * 0.8 + ez * ez)); } v = smaxK(v, d, 0.5); } // por aquí siempre se cabe, diga lo que diga el ruido
          }
          v = sminK(v, yp, 0.12 + 0.75 * m); if (col) for (const k of cols) { const hx = x - k.x, hz = z - k.z, dd = hx * hx + hz * hz; if (dd > 9) continue; const t = clamp((y - k.f) / k.h, 0, 1), rc = k.r * (0.55 + 1.25 * Math.pow(Math.abs(2 * t - 1), 2.3)) + Math.sin(y * 4 + k.w) * 0.05 + N.n3(x / 1.3, y / 2.2, z / 1.3) * 0.13; v = sminK(v, Math.sqrt(dd) - rc, 0.7); }
          F[o] = clamp(v, -2, 3);
        }
      }
    }
    const en = (x, y, z) => { const gx = (x - x0) / vox, gy = (y - y0) / vox, gz = (z - z0) / vox, i = Math.floor(gx), j = Math.floor(gy), l = Math.floor(gz); if (i < 0 || j < 0 || l < 0 || i >= nx - 1 || j >= ny - 1 || l >= nz - 1) return -2; const fx = gx - i, fy = gy - j, fz = gz - l, o = (l * ny + j) * nx + i, p = o + nx, q = o + nx * ny, w = q + nx; return (((F[o] * (1 - fx) + F[o + 1] * fx) * (1 - fy) + (F[p] * (1 - fx) + F[p + 1] * fx) * fy) * (1 - fz) + ((F[q] * (1 - fx) + F[q + 1] * fx) * (1 - fy) + (F[w] * (1 - fx) + F[w + 1] * fx) * fy) * fz); };
    const grad = (x, y, z, out, e = 0.35) => { out.set(en(x + e, y, z) - en(x - e, y, z), en(x, y + e, z) - en(x, y - e, z), en(x, y, z + e) - en(x, y, z - e)); const l = out.length() || 1; return out.multiplyScalar(1 / l); };
    const senda = (x, z) => { const a = clamp(Math.round((x - x0) / vox), 0, nx - 1), c = clamp(Math.round((z - z0) / vox), 0, nz - 1); return sd[c * nx + a]; };
    return { k, tema, pl, A, B: pl.salas[1] || null, poza, sima, cols, F, nx, ny, nz, x0, y0, z0, vox, en, grad, senda, r, distSeg, caja: [x0, z0, x0 + (nx - 1) * vox, z0 + (nz - 1) * vox, y0, y0 + (ny - 1) * vox] };
  }

  /** Redes de superficie: un vértice por celda cortada, un cuadrado por arista que cambia de signo. */
  function* mallar(c) {
    const { F, nx, ny, nz, x0, y0, z0, vox, pl } = c, id = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [], sob = []; const S = nx * ny;
    const lado = (o) => (F[o] > 0 ? 1 : 0) + (F[o + nx] > 0 ? 1 : 0) + (F[o + S] > 0 ? 1 : 0) + (F[o + S + nx] > 0 ? 1 : 0); // cuántas de las cuatro esquinas de ese lado están en el aire
    for (let k = 0; k < nz - 1; k++, yield) for (let j = 0; j < ny - 1; j++) for (let i = 0, o = k * S + j * nx, der = lado(o); i < nx - 1; i++, o++) {
      const izq = der; der = lado(o + 1); if (izq + der === 0 || izq + der === 8) continue; const v = [F[o], F[o + 1], F[o + nx], F[o + nx + 1], F[o + S], F[o + S + 1], F[o + S + nx], F[o + S + nx + 1]]; let X = 0, Y = 0, Z = 0, n = 0;
      const ar = (a, b, ax, ay, az, bx, by, bz) => { if ((v[a] > 0) === (v[b] > 0)) return; const t = v[a] / (v[a] - v[b]); X += ax + (bx - ax) * t; Y += ay + (by - ay) * t; Z += az + (bz - az) * t; n++; };
      ar(0, 1, 0, 0, 0, 1, 0, 0); ar(2, 3, 0, 1, 0, 1, 1, 0); ar(4, 5, 0, 0, 1, 1, 0, 1); ar(6, 7, 0, 1, 1, 1, 1, 1); ar(0, 2, 0, 0, 0, 0, 1, 0); ar(1, 3, 1, 0, 0, 1, 1, 0); ar(4, 6, 0, 0, 1, 0, 1, 1); ar(5, 7, 1, 0, 1, 1, 1, 1); ar(0, 4, 0, 0, 0, 0, 0, 1); ar(1, 5, 1, 0, 0, 1, 0, 1); ar(2, 6, 0, 1, 0, 0, 1, 1); ar(3, 7, 1, 1, 0, 1, 1, 1);
      const x = x0 + (i + X / n) * vox, y = y0 + (j + Y / n) * vox, z = z0 + (k + Z / n) * vox; id[o] = pos.length / 3; pos.push(x, y, z); const u = (x - pl.x0) * pl.dx + (z - pl.z0) * pl.dz; let s = -5; if (u < 6) s = y - campo.altura(x + pl.dx * (cel + 0.4), z + pl.dz * (cel + 0.4)); else if (c.sima && y > c.sima.y0 + 2 && Math.hypot(x - c.sima.x, z - c.sima.z) < c.sima.r + 3) s = y - campo.altura(x, z) - 0.02; sob.push(u < -3.2 ? 5 : s);
    }
    const cara = (a, b, d, e, inv) => { const A = id[a], B = id[b], C = id[d], D = id[e]; if (A < 0 || B < 0 || C < 0 || D < 0) return; if (Math.min(sob[A], sob[B], sob[C], sob[D]) > 0.05) return; if (inv) idx.push(A, C, B, A, D, C); else idx.push(A, B, C, A, C, D); };
    for (let k = 1; k < nz - 1; k++, yield) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const o = k * S + j * nx + i, a = F[o] > 0; if (a !== F[o + 1] > 0) cara(o - nx - S, o - S, o, o - nx, a); if (a !== F[o + nx] > 0) cara(o - 1 - S, o - 1, o, o - S, a); if (a !== F[o + S] > 0) cara(o - 1 - nx, o - nx, o, o - 1, a); }
    return { pos: new Float32Array(pos), idx, sob };
  }

  /* ---------- lo que hay dentro ---------- */
  function colores(c) {
    const r = c.r, T = c.tema, roca = uPerfil.uRoca.value; const mz = (R, G, B, k) => roca.clone().multiplyScalar(1.35).lerp(new THREE.Color(R, G, B), k); let a, b, pared, suelo;
    if (T === 'gruta') { a = new THREE.Color(0.16, 0.62, 1.0); b = P.florCol.luz.clone(); pared = mz(0.40, 0.33, 0.27, 0.6); }
    else if (T === 'setas') { a = P.florCol.luz.clone(); b = P.florCol.luz2.clone(); pared = mz(0.20, 0.15, 0.24, 0.55); }
    else if (T === 'hielo') { a = new THREE.Color(0.16, 0.50, 1.0); b = P.cielo.auroras ? P.cielo.colorAurora.clone() : new THREE.Color(0.3, 1.0, 0.8); pared = new THREE.Color(0.26, 0.47, 0.66); }
    else if (T === 'lava') { a = new THREE.Color(1.0, 0.27, 0.04); b = new THREE.Color(1.0, 0.55, 0.12); pared = mz(0.075, 0.062, 0.066, 0.75); }
    else { const h = r.weighted([[0.755, 4], [0.82, 1.6], [0.92, 1.3], [0.52, 1.5], [0.11, 1.3], [0.38, 1]]); a = hsl(h, 0.92, 0.58); b = hsl(h + r.pick([0.10, -0.12, 0.16]), 0.9, 0.6); if (P.estilo === 'prisma' || P.estilo === 'vitral' || P.estilo === 'diamante') b = hsl(h + 0.33, 0.9, 0.6); pared = mz(0.20, 0.17, 0.24, 0.45).lerp(a, 0.06); }
    if (P.metal) { pared = P.metal.clone().multiplyScalar(0.62); const m = Math.max(P.metal.r, P.metal.g, P.metal.b, 0.01); a = P.metal.clone().multiplyScalar(1 / m).lerp(new THREE.Color(1, 0.75, 0.4), 0.25); b = hsl(r.pick([0.50, 0.56, 0.86]), 0.9, 0.6); } suelo = T === 'hielo' ? new THREE.Color(0.55, 0.70, 0.82) : uPerfil.uC0.value.clone().multiplyScalar(0.55).lerp(pared, 0.55); return { a, b, pared, suelo };
  }
  const _m4 = new THREE.Matrix4(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _va = V3(), _vb = V3(), _vn = V3(), _ar = V3(0, 1, 0);
  /** Añade a la malla lo que dibuje `hacer`, llevado a un punto y puesto en pie sobre la normal. */
  function poner(M, hacer, x, y, z, esc, giro, n) {
    const a = M.p.length; hacer(M); _qa.setFromAxisAngle(_ar, giro); if (n) { _qb.setFromUnitVectors(_ar, n); _qa.premultiply(_qb); } _m4.compose(_va.set(x, y, z), _qa, _vb.set(esc, esc, esc));
    for (let i = a; i < M.p.length; i += 3) { _va.set(M.p[i], M.p[i + 1], M.p[i + 2]).applyMatrix4(_m4); M.p[i] = _va.x; M.p[i + 1] = _va.y; M.p[i + 2] = _va.z; if (M.nf[i] || M.nf[i + 1] || M.nf[i + 2]) { _va.set(M.nf[i], M.nf[i + 1], M.nf[i + 2]).applyQuaternion(_qa); M.nf[i] = _va.x; M.nf[i + 1] = _va.y; M.nf[i + 2] = _va.z; } }
  }
  function amueblar(c, malla, nor, K) {
    const { r, tema, poza, sima, pl, A, B } = c, M = new Malla(), luces = [], cosas = [], solidos = [], usados = [], d = Q.nivelCueva === 'baja' ? 0.5 : Q.nivelCueva === 'media' ? 0.75 : 1; const nv = malla.pos.length / 3, sitios = { s: [], t: [], p: [] };
    for (let i = 0; i < nv; i++) { if (malla.sob[i] > -0.6) continue; const x = malla.pos[i * 3], y = malla.pos[i * 3 + 1], z = malla.pos[i * 3 + 2], s = c.senda(x, z); if (s < 9) continue; if (sima && Math.hypot(x - sima.x, z - sima.z) < sima.r + 0.8 && y > sima.y0) continue; const ny = nor[i * 3 + 1]; (ny > 0.8 ? sitios.s : ny < -0.55 ? sitios.t : Math.abs(ny) < 0.45 ? sitios.p : []).push(i); }
    const elige = (donde, sep, cond, clave = 'x') => { const L = sitios[donde]; for (let q = 0; q < 24 && L.length; q++) { const i = L[Math.floor(r() * L.length)], x = malla.pos[i * 3], y = malla.pos[i * 3 + 1], z = malla.pos[i * 3 + 2]; if (cond && !cond(x, y, z)) continue; let libre = true; for (const u of usados) if (u.k === clave && Math.hypot(u.x - x, u.y - y, u.z - z) < sep) { libre = false; break; } if (!libre) continue; usados.push({ k: clave, x, y, z }); return { x, y, z, n: _vn.set(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]).clone() }; } return null; };
    const enLago = (x, z, m = 0.2) => poza && Math.hypot(x - poza.x, z - poza.z) < poza.r + m, paso = (x, z, m) => pl.tramos.some((t) => c.distSeg(x, z, t) < m), alto = (x, y, z, dy) => { let t = 0.4; while (t < 14 && c.en(x, y + dy * t, z) > 0) t += 0.35; return t; };
    const foco = (x, y, z, col, k, R) => luces.push({ x, y, z, r: col.r * k, g: col.g * k, b: col.b * k, R2: R * R }); const cosa = (x, y, z, al, nombre, clase, nota) => cosas.push({ x, y, z, alto: al, nombre, clase, nota });
    const pal = K.pared, claro = pal.clone().multiplyScalar(1.35), osc2 = pal.clone().multiplyScalar(0.7), base2 = mixColor(K.suelo, pal, 0.35);

    // estalactitas y estalagmitas
    const aguja = (L, R, col, punta) => (m) => { const n = 5, pts = [], w = r() * 6; for (let i = 0; i <= n; i++) pts.push(V3(Math.sin(i * 1.3 + w) * R * 0.18 * i / n, i / n * L, Math.cos(i * 1.7 + w) * R * 0.18 * i / n)); m.tubo(pts, (t) => R * Math.pow(1 - t, 0.85) * (1 + 0.10 * Math.sin(t * 26 + w)) + 0.012, 6, (t) => mixColor(col, punta, t), { tapa: true }); };
    const hie = tema === 'hielo', nT = Math.round((tema === 'geoda' ? 22 : tema === 'lava' ? 40 : hie ? 130 : 105) * d); for (let i = 0; i < nT; i++) { const q = elige('t', 0.35, null, 'est'); if (!q) break; const h = alto(q.x, q.y - 0.3, q.z, -1), L = Math.min(h * 0.55, r.range(0.25, 1) * (1 + r() * r() * 3.2)); poner(M, aguja(L, clamp(L * r.range(0.07, 0.14), 0.035, 0.36), hie ? K.pared.clone().multiplyScalar(1.5) : claro, hie ? new THREE.Color(0.75, 0.9, 1.0) : pal), q.x, q.y + 0.12, q.z, 1, r() * TAU, V3(0, -1, 0)); }
    if (tema !== 'geoda') for (let i = 0; i < 44 * d; i++) { const q = elige('s', 0.7, (x, y, z) => !enLago(x, z, 0.1) && !paso(x, z, 1.35), 'esm'); if (!q) break; const L = r.range(0.2, 0.7) * (1 + r() * r() * 2.4); poner(M, aguja(L, clamp(L * r.range(0.16, 0.28), 0.06, 0.42), base2, claro), q.x, q.y - 0.08, q.z, 1, r() * TAU, null); if (L > 0.7) solidos.push({ x: q.x, y: q.y, z: q.z, r: clamp(L * 0.14, 0.12, 0.3), h: L }); }

    // hilos de luz en los techos
    const hilos = tema === 'gruta' ? 330 : tema === 'setas' ? 120 : hie ? 0 : 0; if (hilos) { let n = 0; for (let i = 0; i < hilos * d; i++) { const q = elige('t', 0.12, (x, y, z) => c.senda(x, z) > 20, 'hilo'); if (!q) break; const h = alto(q.x, q.y - 0.2, q.z, -1), L = Math.min(h * 0.4, r.range(0.15, 0.6) + r() * r() * 1.5), col = r() < 0.8 ? K.a : K.b; poner(M, (m) => m.tubo([V3(0, 0, 0), V3(0.01, L * 0.5, 0), V3(0, L, 0)], (t) => 0.005 + 0.013 * Math.pow(t, 6), 3, (t) => mixColor(osc2, col, t), { em: (t) => 0.25 + 3.4 * Math.pow(t, 3), tapa: false }), q.x, q.y + 0.05, q.z, 1, 0, V3(0, -1, 0)); if (n++ % 9 === 0) foco(q.x, q.y - 0.7, q.z, K.a, 0.55, 9); } if (n > 20) cosa(A.x, A.cy + A.ry * 0.62, A.z, 3.4, 'Hilos de luz', 'Colonia', 'Cuelgan del techo y brillan para atraer insectos'); }

    // setas
    const nS = Math.round((tema === 'setas' ? 40 : tema === 'gruta' ? 26 : 0) * d), Cs = { ...K.C }; const formas = ['cupula', 'plano', 'campana', 'copa', 'pico'], fo = r.pick(formas), fo2 = r.pick(formas); for (let i = 0; i < nS; i++) { const gran = tema === 'setas' && i < 7, q = elige('s', gran ? 3.2 : 0.8, (x, y, z) => !enLago(x, z, gran ? 0.9 : 0.15) && !paso(x, z, gran ? 2.5 : 1.3) && (!gran || c.senda(x, z) > 26), gran ? 'gran' : 'seta'); if (!q) continue; const al = gran ? Math.min(alto(q.x, q.y, q.z, 1) * 0.72, r.range(2.2, 4.6)) : r.range(0.16, 0.62), g = { alto: al, R: al * r.range(0.34, 0.58), talloR: r.range(0.13, 0.2), forma: gran ? fo : fo2, altoS: r.range(0.7, 1.1), motas: r() < 0.6, onda: 0.03, brillo: 1.15 }; poner(M, (m) => { seta(m, r, Cs, gran ? 0 : 1, g); if (!gran) for (let q2 = 0; q2 < 2; q2++) { const a = r() * TAU; seta(m, r, Cs, 2, g, Math.cos(a) * g.R * 1.5, Math.sin(a) * g.R * 1.5, 0.4 + r() * 0.3); } }, q.x, q.y - 0.04, q.z, 1, r() * TAU, null); foco(q.x, q.y + al * 0.72, q.z, r() < 0.5 ? Cs.lamina : K.a, gran ? 3.0 : 0.55 + al, gran ? 15 : 6.5); if (gran) { solidos.push({ x: q.x, y: q.y, z: q.z, r: g.R * g.talloR * 1.2, h: al * 0.8 }); cosa(q.x, q.y + al * 0.55, q.z, al, 'Seta farol de las profundidades', 'Hongo', 'Crece a oscuras y alumbra sola'); } }

    // cristales: racimos que salen de paredes, suelo y techo
    const nomC = P.metal ? 'Pepita gigante' : tema === 'lava' ? 'Obsidiana viva' : hie ? 'Hielo azul' : 'Cristal ' + (['de amatista', 'de cuarzo rosa', 'de aguamarina', 'de citrino', 'de esmeralda'][[0.755, 0.9, 0.52, 0.11, 0.38].reduce((m, h, i, L) => (hueco1(colorHSL(K.a).h, h) < hueco1(colorHSL(K.a).h, L[m]) ? i : m), 0)]);
    const racimo = (T, n, em) => (m) => { for (let i = 0; i < n; i++) { const az = r() * TAU, el = i === 0 ? 1.45 : r.range(0.55, 1.4), L = T * (i === 0 ? 1 : r.range(0.3, 0.78)), col = P.metal ? P.metal : mixColor(K.a, K.b, r() * 0.55), base = col.clone().multiplyScalar(0.22); m.prisma(V3(Math.cos(az) * T * 0.09 * (i ? 1 : 0), -T * 0.05, Math.sin(az) * T * 0.09 * (i ? 1 : 0)), V3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)), L, L * r.range(0.075, 0.13), r.pick([5, 6, 6]), (t) => mixColor(base, col, 0.25 + 0.75 * t), { em, rot: r() * TAU, punta: r.range(0.16, 0.34), desvio: r.range(-0.4, 0.4), irreg: 0.12, tr: 1 }); } };
    const nC = Math.round(({ geoda: 62, hielo: 20, lava: 9, gruta: 7, setas: 5 }[tema]) * d); for (let i = 0; i < nC; i++) { const w = r(), donde = tema === 'geoda' ? (w < 0.42 ? 's' : w < 0.75 ? 'p' : 't') : 's', gran = tema === 'geoda' ? i < 9 : i < 2; const q = elige(donde, gran ? 3.4 : 0.9, (x, y, z) => !enLago(x, z, gran ? 0.8 : 0) && !paso(x, z, gran ? 2.9 : donde === 's' ? 1.6 : 0) && c.senda(x, z) > (gran ? 24 : 12), gran ? 'gran' : 'cri'); if (!q) continue; const h = alto(q.x + q.n.x * 0.3, q.y + q.n.y * 0.3, q.z + q.n.z * 0.3, donde === 't' ? -1 : 1), T = Math.min(h * 0.7, gran ? r.range(1.9, 3.8) : r.range(0.28, 1.05)); const em = P.metal ? 0.05 : r.range(0.35, 0.9); q.n.lerp(_ar.clone().multiplyScalar(donde === 't' ? -1 : 1), donde === 'p' ? 0.15 : 0.5).normalize(); poner(M, racimo(T, gran ? r.int(7, 11) : r.int(3, 7), em), q.x, q.y, q.z, 1, r() * TAU, q.n); foco(q.x + q.n.x * T * 0.55, q.y + q.n.y * T * 0.55, q.z + q.n.z * T * 0.55, K.a, (gran ? 2.3 : 0.55) * (0.5 + em), gran ? 13 : 5.5); if (gran) { if (donde === 's') solidos.push({ x: q.x, y: q.y, z: q.z, r: T * 0.2, h: T * 0.8 }); cosa(q.x + q.n.x * T * 0.45, q.y + q.n.y * T * 0.45, q.z + q.n.z * T * 0.45, T, nomC, P.metal ? 'Metal nativo' : 'Mineral', 'Ha crecido un milímetro cada siglo'); } }

    // vigas: prismas enormes que cruzan la sala de lado a lado
    if (tema === 'geoda') for (let i = 0, puestas = 0; i < 40 && puestas < 6; i++) { const q = elige('s', 3.0, (x, y, z) => c.senda(x, z) > 24 && !paso(x, z, 2.2) && !enLago(x, z, 0.3), 'viga'); if (!q) break; const az = r() * TAU, el = r.range(0.55, 1.05), dx = Math.cos(az) * Math.cos(el), dy = Math.sin(el), dz = Math.sin(az) * Math.cos(el); let L = 0.6, mal = false; while (L < 19 && c.en(q.x + dx * L, q.y + dy * L, q.z + dz * L) > 0) { if (dy * L < 2.3 && paso(q.x + dx * L, q.z + dz * L, 1.7)) mal = true; L += 0.3; } if (mal || L < 4.5 || (sima && Math.hypot(q.x + dx * L - sima.x, q.z + dz * L - sima.z) < sima.r + 1.6)) continue; puestas++;
      const R = clamp(L * r.range(0.045, 0.07), 0.24, 0.62), col = P.metal ? P.metal : mixColor(K.a, K.b, r() * 0.35), osc3 = col.clone().multiplyScalar(0.35), em = P.metal ? 0.05 : r.range(0.28, 0.6); M.prisma(V3(q.x - dx * 0.5, q.y - dy * 0.5, q.z - dz * 0.5), V3(dx, dy, dz), L + 1.6, R, 6, (t) => mixColor(osc3, col, 0.35 + 0.65 * t), { em, rot: r() * TAU, punta: 0.06, irreg: 0.14, tr: 1 }); for (let k = 1; k < 5; k++) foco(q.x + dx * L * k / 5, q.y + dy * L * k / 5, q.z + dz * L * k / 5, K.a, 0.9 * (0.5 + em), 8.5); for (let k = 0; k * 0.45 * dy < 1.7; k++) solidos.push({ x: q.x + dx * k * 0.45, y: q.y + dy * k * 0.45 - R * 1.2, z: q.z + dz * k * 0.45, r: R * 0.9, h: R * 2.4 }); cosa(q.x + dx * L * 0.4, q.y + dy * L * 0.4, q.z + dz * L * 0.4, 3, P.metal ? 'Viga de metal nativo' : 'Viga de cristal', P.metal ? 'Metal nativo' : 'Mineral', 'Cruza la sala entera'); }

    // la sala del fondo guarda algo grande
    if (B) { const y = (() => { let q = B.cy; while (c.en(B.x, q, B.z) > 0 && q > B.f - 2) q -= 0.1; return q; })(), h = alto(B.x, y, B.z, 1), T = Math.min(h * 0.82, 5.2); if (tema === 'setas') { const g = { alto: T, R: T * 0.52, talloR: 0.16, forma: fo, altoS: 1, motas: true, onda: 0.04, brillo: 1.4 }; poner(M, (m) => seta(m, r, Cs, 0, g), B.x, y - 0.1, B.z, 1, 0, null); solidos.push({ x: B.x, y, z: B.z, r: 0.5, h: T * 0.8 }); cosas.push({ x: B.x, y: y + T * 0.5, z: B.z, alto: T, nombre: 'La Seta Madre', clase: 'Hongo', nota: 'Todas las de la cueva salen de ella', hito: true }); } else { poner(M, racimo(T, 15, P.metal ? 0.1 : 1.15), B.x, y - 0.1, B.z, 1, r() * TAU, null); solidos.push({ x: B.x, y, z: B.z, r: T * 0.24, h: T * 0.85 }); cosas.push({ x: B.x, y: y + T * 0.45, z: B.z, alto: T, nombre: tema === 'lava' ? 'Corazón de Obsidiana' : P.metal ? 'Filón Madre' : 'Corazón de ' + nomC.replace(/^Cristal de |^Hielo /, (s) => (s[0] === 'H' ? 'Hielo ' : '')).replace(/^./, (s) => s.toUpperCase()), clase: 'Hito', nota: 'Late muy despacio, como si respirara', hito: true }); } foco(B.x, y + T * 0.7, B.z, K.a, 4.2, 17); foco(B.x + 1.5, y + T * 0.35, B.z - 1, K.b, 2.0, 10); }

    // la lava alumbra su sala
    if (poza?.lava) { for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, d2 = i ? poza.r * 0.55 : 0; foco(poza.x + Math.cos(a) * d2, poza.y + 0.5, poza.z + Math.sin(a) * d2, K.a, 1.7, 19); } cosa(poza.x, poza.y, poza.z, 2, 'Pozo de lava', 'Formación', 'No se deja tocar'); } else if (poza) cosa(poza.x, poza.y, poza.z, 1.6, hie ? 'Lago helado' : 'Lago quieto', 'Agua', 'Tan inmóvil que refleja el techo entero');

    // pedruscos que cierran la boca por fuera
    const nEx = M.nv, rocaF = P.metal ? P.metal.clone().multiplyScalar(0.5) : uPerfil.uRoca.value.clone().multiplyScalar(Math.max(1.25, 0.15 / Math.max(lumi(uPerfil.uRoca.value), 0.01))); for (let i = 0; i < 15; i++) { const t = i / 14, a = lerp(-0.18, Math.PI + 0.18, t) + r.range(-0.07, 0.07), Rm = 2.55 + r.range(0.1, 0.7), v = Math.cos(a) * Rm, y = pl.f0 + 1.75 + Math.sin(a) * (Rm - 0.15), T = r.range(0.45, 0.95) * (i < 3 || i > 11 ? 1.45 : 1); let u = 1.0; while (u < 4.4 && campo.altura(pl.x0 + pl.dx * u - pl.dz * v, pl.z0 + pl.dz * u + pl.dx * v) < y - 0.25) u += 0.12; u += r.range(-0.25, 0.35); const x = pl.x0 + pl.dx * u - pl.dz * v, z = pl.z0 + pl.dz * u + pl.dx * v, w = r() * 40; M.bulto(x, y, z, T * r.range(0.85, 1.25), T * r.range(0.7, 1.0), T * r.range(0.85, 1.25), 2, (q) => rocaF.clone().multiplyScalar(0.75 + 0.5 * (0.5 + 0.5 * N.n3(q.x * 1.7 + w, q.y * 1.7, q.z * 1.7))), { f: (q) => 0.86 + 0.26 * N.n3(q.x * 1.3 + w, q.y * 1.3, q.z * 1.3) + 0.09 * N.n3(q.x * 3.7, q.y * 3.7 + w, q.z * 3.7) }); if (y < pl.f0 + 1.9) solidos.push({ x, y: y - T, z, r: T * 0.85, h: T * 1.9, fuera: true }); }
    for (let i = 0; i < 7; i++) { const lado = i % 2 ? 1 : -1, u = -r.range(1, Math.max(3, pl.largo * 0.7)), v = lado * (pl.ancho + r.range(0.4, 2.0)), x = pl.x0 + pl.dx * u - pl.dz * v, z = pl.z0 + pl.dz * u + pl.dx * v, y = campo.altura(x, z), T = r.range(0.25, 0.8), w = r() * 40; M.bulto(x, y + T * 0.2, z, T * 1.2, T * 0.8, T, 2, (q) => rocaF.clone().multiplyScalar(0.8 + 0.3 * N.n3(q.x * 2 + w, q.y * 2, q.z * 2)), { f: (q) => 0.88 + 0.24 * N.n3(q.x * 1.4 + w, q.y * 1.4, q.z * 1.4) }); }
    return { M, nEx, luces, cosas, solidos };
  }
  const hueco1 = (a, b) => { const d = Math.abs(a - b) % 1; return Math.min(d, 1 - d); };
  /** Luz de los focos en cada vértice, con dos tanteos de sombra a través de la roca. */
  function hornear(c, pos, nor, desde, hasta, luces, out, env = 0.22) {
    for (let i = desde; i < hasta; i++) { const x = pos[i * 3] + nor[i * 3] * 0.22, y = pos[i * 3 + 1] + nor[i * 3 + 1] * 0.22, z = pos[i * 3 + 2] + nor[i * 3 + 2] * 0.22; let R = 0, G = 0, B = 0; for (const l of luces) { const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz; if (d2 > l.R2) continue; const cae = 1 - d2 / l.R2, d = Math.sqrt(d2) + 1e-4; let f = cae * cae / (0.6 + d2 * 0.16) * (Math.max(0, (nor[i * 3] * dx + nor[i * 3 + 1] * dy + nor[i * 3 + 2] * dz) / d) * 0.70 + env); if (f < 0.006) continue; if (d2 > 1.5) { if (c.en(x + dx * 0.33, y + dy * 0.33, z + dz * 0.33) < -0.12) f *= 0.28; if (c.en(x + dx * 0.68, y + dy * 0.68, z + dz * 0.68) < -0.12) f *= 0.28; } R += l.r * f; G += l.g * f; B += l.b * f; } const k = 0.80 / (1 + Math.max(R, G, B) * 0.42); out[i * 3] = R * k; out[i * 3 + 1] = G * k; out[i * 3 + 2] = B * k; }
  }
  /** Cuánta luz de fuera llega a un punto: por la boca y por la sima. */
  function deFuera(c, x, y, z, nx, ny, nz) {
    const s = c.senda(x, z), pl = c.pl, u = (x - pl.x0) * pl.dx + (z - pl.z0) * pl.dz; let e = u < 1.2 ? 1 : Math.exp(-Math.max(0, Math.max(u, s - 2.5) - 1.2) / 4.6); if (c.sima) { const S = c.sima, dx = S.x - x, dy = S.h - 1 - y, dz = S.z - z, d2 = dx * dx + dy * dy + dz * dz, d = Math.sqrt(d2) || 1, h = Math.hypot(dx, dz); if (y < S.h + 1) { let k = S.r * S.r * 2.3 / (S.r * S.r + d2) * (0.25 + 0.75 * Math.max(0, (nx * dx + ny * dy + nz * dz) / d)) * (dy > 0 ? clamp(dy / d * 1.5 - 0.2, 0, 1) : 1); k += smooth(S.r * 1.35, S.r * 0.75, h) * Math.max(0, ny) * 0.55; if (h < S.r + 1.5 && y > S.h - 6) k = Math.max(k, smooth(-7, 0, y - S.h)); e = Math.max(e, k); } } return clamp(e, 0, 1.2);
  }

  /* ---------- montaje de cada cueva ---------- */
  const lista = [], mats = [], geos = [], tEsp = { mallar: 0, hornear: 0, rejilla: 0 };
  const uCom = { uEscC: { value: uPerfil.uEsc.value.y * 1.15 }, uTexR: uPerfil.uTexR };
  function materiales(c, K) {
    const u = { ...uCom, uGloA: { value: K.a }, uGloB: { value: K.b }, uRocaC: { value: K.pared }, uSueloC: { value: K.suelo }, uVetaK: { value: { lava: 2.6, hielo: 0.22, geoda: 0.35, setas: 0.18, gruta: 0.06 }[c.tema] }, uPozaC: { value: c.poza && c.espejoOk ? new THREE.Vector4(c.poza.x, c.poza.z, c.poza.r + 2.1, c.poza.y) : new THREE.Vector4(0, 0, 0, -1e9) }, uVuelta: { value: new THREE.Vector2(0, 0) }, uTipoC: { value: new THREE.Vector2(c.tema === 'hielo' ? 1 : 0, P.metal ? 1 : 0) } };
    const pared = (uu) => { const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, metalness: 0, side: THREE.DoubleSide }); parchear(m, U, 'cueva', { uniforms: uu, vertPars: GLSL_CUEVA_V, vertBegin: 'vec3 transformed=vec3(position);vCL=aLuz;vCD=aCue;', sinLampara: true, fragPars: GLSL_CUEVA_F + 'uniform sampler2D uTexR;uniform float uEscC;uniform vec3 uRocaC;uniform vec3 uSueloC;uniform vec2 uTipoC;\nfloat cVe;\n',
      color: /* glsl */`
        spPosCueva(gl_FrontFacing?vNormal:-vNormal);
        vec3 bw=pow(abs(cWN),vec3(4.0)); bw/=bw.x+bw.y+bw.z; vec3 rp=cW*uEscC,rp2=cW*uEscC*0.21+0.37;
        vec4 tx=texture2D(uTexR,rp.zy),ty=texture2D(uTexR,rp.xz),tz=texture2D(uTexR,rp.xy); vec4 tr=tx*bw.x+ty*bw.y+tz*bw.z; vec4 tr2=texture2D(uTexR,rp2.zy)*bw.x+texture2D(uTexR,rp2.xz)*bw.y+texture2D(uTexR,rp2.xy)*bw.z;
        vec2 dx=tx.rg*2.0-1.0,dy=ty.rg*2.0-1.0,dz=tz.rg*2.0-1.0; cN=normalize(cWN+(vec3(0.0,dx.y,dx.x)*bw.x+vec3(dy.x,0.0,dy.y)*bw.y+vec3(dz.x,dz.y,0.0)*bw.z)*mix(0.85,0.35,uTipoC.x));
        float n1=texture2D(uTexN,cW.xz*0.043+cW.y*0.021).r,n2=texture2D(uTexN,vec2(cW.x-cW.z,cW.y*1.7)*0.037+0.4).a; cHum=smoothstep(0.44,0.66,n1*0.7+n2*0.35); cHum=mix(cHum,0.55+0.45*cHum,uTipoC.x);
        float ton=1.0+(tr.a-0.45)*1.35+(tr2.a-0.45)*1.15; vec3 c=uRocaC*max(ton,0.25)*mix(0.50,1.12,smoothstep(0.05,0.55,tr.b)); c*=0.82+0.36*texture2D(uTexN,vec2(cW.y*0.13+n1*0.35,0.31)).r;
        c=mix(c,uSueloC*max(ton,0.3),smoothstep(0.60,0.90,cWN.y)*0.8); { float ori=smoothstep(0.55,0.02,cW.y-uPozaC.w+n1*0.25)*smoothstep(uPozaC.z+1.0,uPozaC.z-1.2,distance(cW.xz,uPozaC.xy)); c*=1.0-0.45*ori; cHum=max(cHum,ori); } c=mix(c,c*vec3(1.05,1.15,1.35)+vec3(0.01,0.03,0.05),uTipoC.x*n2); c*=1.0-0.35*cHum*(1.0-uTipoC.x);
        cVe=texture2D(uTexN,vec2(cW.x+cW.y*0.6,cW.z-cW.y*0.5)*0.052).b; diffuseColor.rgb=c;`,
      rough: 'roughnessFactor=mix(0.85,0.32,max(cHum,uTipoC.y*0.8));', normal: 'normal=normalize((viewMatrix*vec4(uVuelta.y>0.5?vec3(cN.x,-cN.y,cN.z):cN,0.0)).xyz);',
      emis: 'totalEmissiveRadiance+=mix(uGloA,uGloB,smoothstep(0.4,0.7,cHum))*smoothstep(0.50,0.98,cVe)*smoothstep(0.40,0.62,texture2D(uTexN,cW.zx*0.017+cW.y*0.02+0.2).r)*uVetaK*(1.0-min(vCD.y,1.0))*(0.75+0.25*sin(uT*0.6+cVe*20.0+cW.x*0.3));',
      luz: LUZ_CUEVA, final: 'outgoingLight+=spBrilloCueva(cN,max(cHum,uTipoC.y*0.7))*mix(vec3(1.0),diffuseColor.rgb*3.0,uTipoC.y)*mix(0.35,1.0,vCD.x);outgoingLight+=uTipoC.x*diffuseColor.rgb*vCL*0.5;' }); mats.push(m); return m; };
    const cosas = (uu) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, side: THREE.DoubleSide }); parchear(m, U, 'cuevacosa', { uniforms: uu, vertPars: GLSL_CUEVA_V + 'attribute vec4 aDat;varying vec4 vSpDat;\n', vertBegin: 'vec3 transformed=vec3(position);vCL=aLuz;vCD=aCue;vSpDat=aDat;', sinLampara: true, fragPars: GLSL_CUEVA_F + 'varying vec4 vSpDat;uniform vec2 uTipoC;\nfloat cCri;float cInt;\n',
      color: 'spPosCueva(gl_FrontFacing?vNormal:-vNormal);cCri=step(0.5,vCD.z);float cg=texture2D(uTexN,vec2(cW.x+cW.z,cW.y*0.8)*0.45).a;float cv=texture2D(uTexN,cW.xy*0.7+cW.zz*0.31).b;cN=normalize(cWN+(texture2D(uTexN,vec2(cW.x-cW.z,cW.y)*0.8).rga-0.5)*0.35*(1.0-cCri));diffuseColor.rgb*=mix(0.55+0.85*cg,0.45+0.6*cg,cCri);cHum=max(cCri,0.25);cInt=1.0;if(cCri>0.5){ vec3 ojo=cameraPosition; if(uVuelta.y>0.5)ojo.y=2.0*uVuelta.x-ojo.y; vec3 rd=refract(normalize(cW-ojo),cWN,0.62),a=cW+rd*0.18,b=cW+rd*0.62; float i1=texture2D(uTexN,vec2(a.x+a.z*0.7,a.y*0.45+a.z*0.3)*0.33).b,i2=texture2D(uTexN,vec2(b.x-b.z*0.8,b.y*0.4+b.x*0.2)*0.21).a; float fa=0.50+0.75*abs(dot(cWN,vec3(0.42,0.60,-0.68))); cInt=fa*(0.10+1.5*i2*i2+0.55*i1*i1); }',
      rough: 'roughnessFactor=mix(0.75,0.12,cCri);', normal: 'normal=normalize((viewMatrix*vec4(uVuelta.y>0.5?vec3(cN.x,-cN.y,cN.z):cN,0.0)).xyz);',
      emis: 'totalEmissiveRadiance+=vColor*vSpDat.y*(1.0-0.6*min(vCD.y,1.0))*(0.82+0.18*sin(uT*0.8+cW.x*0.9+cW.z*0.7))*mix(1.0,cInt*1.35,cCri);',
      luz: LUZ_CUEVA, final: 'outgoingLight+=spBrilloCueva(cN,cHum)*mix(vec3(0.6),vColor*1.4+0.25,cCri);if(cCri>0.5){ vec3 ojo=cameraPosition; if(uVuelta.y>0.5)ojo.y=2.0*uVuelta.x-ojo.y; vec3 V=normalize(ojo-cW); float cF=pow(max(1.0-abs(dot(cN,V)),0.0),4.0); outgoingLight+=vColor*(vCL*0.75+uGloA*0.05)*(0.25+0.95*cInt)+(vCL+uGloB*0.16)*cF*0.95; }' }); mats.push(m); return m; };
    return { u, pared: pared(u), cosas: cosas(u), espejo: c.espejoOk ? (() => { const v = { ...u, uVuelta: { value: new THREE.Vector2(c.poza.y, 1) } }; return { pared: pared(v), cosas: cosas(v) }; })() : null };
  }
  function* levantar(pl, k) {
    let t = now(); const c = yield* construir(pl, k), K = colores(c); K.C = { talo: new THREE.Color(0.50, 0.44, 0.52), sombrero: [K.b.clone().multiplyScalar(0.28), mixColor(K.b, new THREE.Color(0.6, 0.45, 0.6), 0.4).multiplyScalar(0.7)], mota: new THREE.Color(0.9, 0.86, 0.95), lamina: K.a.clone() }; c.espejoOk = !!c.poza && !c.poza.lava && Q.nivelCueva !== 'baja'; tEsp.rejilla += now() - t; yield; t = now();
    const g = yield* mallar(c); yield; const nv = g.pos.length / 3, nor = new Float32Array(nv * 3), cue = new Float32Array(nv * 4), luz = new Float32Array(nv * 3), v = V3(); for (let i = 0; i < nv; i++) { c.grad(g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2], v, c.vox * 0.8); nor[i * 3] = v.x; nor[i * 3 + 1] = v.y; nor[i * 3 + 2] = v.z; }
    tEsp.mallar += now() - t; yield; t = now(); const A = amueblar(c, g, nor, K); yield; for (let i = 0; i < nv; i++) { const x = g.pos[i * 3], y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2], nx = nor[i * 3], ny = nor[i * 3 + 1], nz = nor[i * 3 + 2]; const ao = clamp(0.28 + 0.36 * clamp(c.en(x + nx * 0.7, y + ny * 0.7, z + nz * 0.7) / 0.7, 0, 1) + 0.36 * clamp(c.en(x + nx * 1.9, y + ny * 1.9, z + nz * 1.9) / 1.7, 0, 1), 0, 1); cue[i * 4] = ao; cue[i * 4 + 1] = deFuera(c, x, y, z, nx, ny, nz); cue[i * 4 + 2] = 0; cue[i * 4 + 3] = g.sob[i]; } yield; for (let i = 0; i < nv; i += 3000) { hornear(c, g.pos, nor, i, Math.min(nv, i + 3000), A.luces, luz); yield; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(g.pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('aCue', new THREE.BufferAttribute(cue, 4)); geo.setAttribute('aLuz', new THREE.BufferAttribute(luz, 3)); geo.setIndex(nv > 65535 ? new THREE.BufferAttribute(new Uint32Array(g.idx), 1) : new THREE.BufferAttribute(new Uint16Array(g.idx), 1)); geo.computeBoundingSphere(); geos.push(geo);
    const go = A.M.geo(), n2 = A.M.nv, p2 = go.attributes.position.array, q2 = go.attributes.normal.array, dat = go.attributes.aDat.array, cu2 = new Float32Array(n2 * 4), lu2 = new Float32Array(n2 * 3); for (let i = 0; i < n2; i++) { const ex = i >= A.nEx; cu2[i * 4] = ex ? 0.9 : 0.85; cu2[i * 4 + 1] = ex ? 1 : deFuera(c, p2[i * 3], p2[i * 3 + 1], p2[i * 3 + 2], q2[i * 3], q2[i * 3 + 1], q2[i * 3 + 2]); cu2[i * 4 + 2] = !ex && dat[i * 4 + 2] > 0.9 ? 1 : 0; cu2[i * 4 + 3] = -5; } hornear(c, p2, q2, 0, A.nEx, A.luces, lu2, 0.52); go.setAttribute('aCue', new THREE.BufferAttribute(cu2, 4)); go.setAttribute('aLuz', new THREE.BufferAttribute(lu2, 3)); geos.push(go); tEsp.hornear += now() - t; yield;
    const mt = materiales(c, K), G = new THREE.Group(); G.name = 'sp-cueva-' + k; const pon = (gg, m, or = 0) => { const q = new THREE.Mesh(gg, m); q.renderOrder = or; q.matrixAutoUpdate = false; q.updateMatrix(); G.add(q); return q; }; pon(geo, mt.pared).receiveShadow = true; pon(go, mt.cosas).receiveShadow = true; const espejo = [];
    if (mt.espejo) for (const [gg, m] of [[geo, mt.espejo.pared], [go, mt.espejo.cosas]]) { const q = pon(gg, m); q.scale.y = -1; q.position.y = 2 * c.poza.y; q.updateMatrix(); q.frustumCulled = false; espejo.push(q); }
    if (c.poza) { const gd = new THREE.CircleGeometry(c.poza.r + 2.2, 48).rotateX(-Math.PI / 2); geos.push(gd); const m = new THREE.ShaderMaterial({ transparent: !c.poza.lava, depthWrite: !!c.poza.lava, uniforms: { ...U, uGloA: { value: K.a }, uGloB: { value: K.b }, uPz: { value: new THREE.Vector4(c.poza.x, c.poza.z, c.poza.r, c.tema === 'hielo' ? 1 : 0) }, uEsp: { value: c.espejoOk ? 1 : 0 }, uHondo: { value: c.tema === 'hielo' ? new THREE.Color(0.030, 0.085, 0.13) : new THREE.Color(0.004, 0.012, 0.022).lerp(K.a, 0.012) } }, vertexShader: 'uniform float uCurv;varying vec3 vSpWorld;void main(){vec4 w=modelMatrix*vec4(position,1.0);vSpWorld=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: c.poza.lava ? /* glsl */`
      uniform float uT;uniform sampler2D uTexN;uniform vec3 uGloA,uGloB;varying vec3 vSpWorld;void main(){ vec2 p=vSpWorld.xz; vec4 a=texture2D(uTexN,p*0.045+vec2(uT*0.004,uT*0.002)); float cr=texture2D(uTexN,p*0.10+a.rg*0.14-uT*0.003).b; float ca=smoothstep(0.25,0.85,a.r*0.55+cr*0.65+0.10*sin(uT*0.5+a.g*11.0)); vec3 c=mix(vec3(0.045,0.016,0.012)*(0.6+a.a),uGloA*2.6,ca)+uGloB*pow(cr,5.0)*3.6; gl_FragColor=vec4(c,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` : /* glsl */`
      uniform float uT;uniform sampler2D uTexN;uniform vec3 uGloA,uGloB,uHondo;uniform vec4 uPz;uniform float uEsp;varying vec3 vSpWorld;float h1(float n){return fract(sin(n*91.37)*43758.5453);}
      void main(){ vec2 p=vSpWorld.xz,g=vec2(0.0); float an=0.0; for(int i=0;i<3;i++){ float fi=float(i),t=uT/(3.4+fi)+fi*0.37,k=floor(t),f=fract(t); vec2 q=uPz.xy+(vec2(h1(k+fi*17.0),h1(k*1.7+fi*31.0))-0.5)*uPz.z*1.4; float d=distance(p,q),r=f*(3.4+fi)*0.85,w=exp(-(d-r)*(d-r)*25.0)*(1.0-f)*(1.0-f)*exp(-d*0.12); g+=(p-q)/max(d,0.05)*w*sin((d-r)*22.0); an+=w; }
      g*=1.0-uPz.w; an*=1.0-uPz.w; g+=(texture2D(uTexN,p*0.30+uT*0.010*(1.0-uPz.w)).ga-0.5)*mix(0.05,0.10,uPz.w); vec3 n=normalize(vec3(-g.x*0.35,1.0,-g.y*0.35)),V=normalize(cameraPosition-vSpWorld); float F=0.16+0.84*pow(1.0-clamp(dot(n,V),0.0,1.0),2.6); float cr=uPz.w*smoothstep(0.45,1.0,texture2D(uTexN,p*0.075).b); vec3 c=uHondo+uGloA*max(an,0.0)*0.22+cr*uGloA*0.10; F*=1.0-0.75*cr; if(uEsp>0.5)gl_FragColor=vec4(c/max(1.0-F,0.05)*0.6,1.0-F); else gl_FragColor=vec4(mix(c,uGloA*0.16+uHondo,F*0.8)+uGloA*0.05*smoothstep(0.45,0.8,texture2D(uTexN,p*0.06+g).r),0.96);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }); mats.push(m); const q = pon(gd, m, 2); q.position.set(c.poza.x, c.poza.y, c.poza.z); q.updateMatrix(); }
    if (c.sima) { // el rayo de luz que cae por la sima
      const S = c.sima, yF = Math.min(A0piso(c, S.x, S.z), S.h - 4), H = S.h + 0.5 - yF, gb = new THREE.CylinderGeometry(S.r * 0.92, S.r * 1.35, H, 28, 1, true); geos.push(gb); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...U, uAl: { value: new THREE.Vector3(yF, H, Q.bloom === false ? 0.20 : 0.46) } }, vertexShader: 'varying vec3 vSpWorld;varying vec3 vNo;varying vec2 vUv2;void main(){vec4 w=modelMatrix*vec4(position,1.0);vSpWorld=w.xyz;vNo=normal;vUv2=uv;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: /* glsl */`
      uniform float uT;uniform float uDia;uniform vec3 uSunCol;uniform vec3 uHorizon;uniform vec3 uZenith;uniform sampler2D uTexN;uniform vec3 uAl;varying vec3 vSpWorld;varying vec3 vNo;varying vec2 vUv2;void main(){ vec3 V=normalize(cameraPosition-vSpWorld); float b=pow(min(abs(dot(normalize(vNo+1e-5),normalize(vec3(V.x,1e-4,V.z)))),1.0),3.4),t=clamp((vSpWorld.y-uAl.x)/uAl.y,0.0,1.0); float ra=0.55+0.6*texture2D(uTexN,vec2(vUv2.x*1.7,0.2+uT*0.004)).r; float po=0.7+0.6*texture2D(uTexN,vec2(vUv2.x*3.0,t*0.9-uT*0.012)).a; vec3 c=(uSunCol*uDia*0.30+uHorizon*0.16+uZenith*0.10)*b*ra*po*smoothstep(0.0,0.22,t)*mix(0.55,1.0,t)*smoothstep(1.0,0.93,t); float mc=max(max(c.r,c.g),max(c.b,1e-4)); c=pow(c/mc,vec3(1.7))*mc; gl_FragColor=vec4(c*uAl.z,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }); mats.push(m); const q = pon(gb, m, 3); q.position.set(S.x, yF + H / 2, S.z); q.updateMatrix(); }
    { // motas en el aire
      const n = Math.round(({ lava: 150, setas: 190, gruta: 90, geoda: 110, hielo: 90 }[c.tema]) * (Q.particulas ?? 1)), p = new Float32Array(n * 3), s = new Float32Array(n), R = makeRng(P.seed, 'motas' + k); let i = 0; for (let q = 0; q < n * 14 && i < n; q++) { const sa = pl.salas[Math.floor(R() * pl.salas.length)], x = sa.x + (R() - 0.5) * 2 * sa.rx, z = sa.z + (R() - 0.5) * 2 * sa.rz, y = sa.f + R() * sa.ry * 1.5; if (c.en(x, y, z) < 0.5) continue; p[i * 3] = x; p[i * 3 + 1] = y; p[i * 3 + 2] = z; s[i++] = R(); }
      const gm = new THREE.BufferGeometry(); gm.setAttribute('position', new THREE.BufferAttribute(p.slice(0, i * 3), 3)); gm.setAttribute('aS', new THREE.BufferAttribute(s.slice(0, i), 1)); geos.push(gm); const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: U.uT, uGloA: { value: K.a }, uGloB: { value: K.b }, uPxC: { value: 600 }, uSube: { value: c.tema === 'lava' ? 0.5 : 0 } }, vertexShader: 'attribute float aS;uniform float uT,uPxC,uSube;varying float vS;varying float vB;void main(){ vec3 p=position; float a=aS*43.0; p+=vec3(sin(uT*0.31+a),sin(uT*0.23+a*1.7)*0.7,cos(uT*0.27+a*2.3))*(0.5+aS*0.6); p.y+=uSube*(fract(uT*0.12+aS*7.0)-0.5)*5.0; vS=aS; vB=max(0.45+0.55*sin(uT*(0.7+aS)+a*3.0),0.0); vec4 mv=viewMatrix*vec4(p,1.0); gl_PointSize=clamp(uPxC*(0.020+0.030*fract(aS*13.0))/max(-mv.z,0.3),1.5,26.0); gl_Position=projectionMatrix*mv; }', fragmentShader: `uniform vec3 uGloA,uGloB;varying float vS;varying float vB;void main(){ float r=length(gl_PointCoord-0.5)*2.0; float a=exp(-r*r*7.0)+0.25*exp(-r*r*2.0)-0.04; if(a<0.004||r>1.0)discard; gl_FragColor=vec4(mix(uGloA,uGloB,step(0.7,fract(vS*17.0)))*a*vB*1.7,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }` }); mats.push(m); const q = new THREE.Points(gm, m); q.frustumCulled = false; q.renderOrder = 4; G.add(q); c.motas = m; }
    G.visible = false; grupo.add(G); Object.assign(c, { G, espejo, luces: A.luces, cosas: A.cosas, solidos: A.solidos, tri: g.idx.length / 3, triCosas: go.index.count / 3 }); { const L = (P.metal && c.tema === 'geoda' ? ['Mina Madre', 'Veta del Fondo', 'Mina Vieja'] : NOMBRES_CUEVA[c.tema]).filter((n) => !lista.some((q) => q.nombre === n)); c.nombre = c.r.pick(L); } c.F2 = null; return c;
  }
  const A0piso = (c, x, z) => { let y = c.A.cy; while (c.en(x, y, z) > 0 && y > c.A.f - 3) y -= 0.15; return y; };

  /* ---------- buscar sitio y tallar la entrada (antes de que nazca el terreno) ---------- */
  /** Donde todo es llano se levanta un cerro, a la vista de la plataforma, y la cueva va dentro. */
  function conLoma() {
    const r = makeRng(P.seed, 'loma'), nada = !!liq && (liq.tipo === 'agua' || liq.tipo === 'exotico' || liq.tipo === 'hielo'); const L = [];
    for (let i = 0; i < 90; i++) { const a = r() * TAU, d = r.range(campo.pad.r + 95, campo.pad.r + 215), x = Math.cos(a) * d, z = Math.sin(a) * d, h = campo.altura(x, z); if (h < (nada ? -9 : 1.5)) continue; let seco = 1e9; for (let k = 1; k < 9; k++) seco = Math.min(seco, campo.altura(x * k / 9, z * k / 9)); if (seco < (nada ? -9 : 1)) continue; L.push({ x, z, r: r.range(66, 76), h: Math.max(h, 1.5) + r.range(17, 21), n: (seco < -0.9 ? 30 : 0) + Math.abs(d - campo.pad.r - 130) / 20 + (h < 0.5 ? 15 : 0) + r() * 4 }); }
    L.sort((a, b) => a.n - b.n); for (const l of L.slice(0, 5)) { campo.lomas.push(l); campo.invalidarCache(); const pl = buscar(0, 22, l.r + 2, null, l); if (pl) return pl; campo.lomas.pop(); } campo.invalidarCache(); return null;
  }
  const planes = []; { const a = buscar(0, campo.pad.r + 62, 330, null) || conLoma(); if (a) planes.push(a); yield; if (Q.nivelCueva !== 'baja') { const b = buscar(1, 380, 900, a); if (b) planes.push(b); } } yield;
  if (!planes.length) return null;
  const capA = uPerfil.uCapA.value, capB = uPerfil.uCapB.value; let nCap = 0;
  // primero se levantan (con el relieve sin tocar) y después se talla todo a la vez
  for (const p of planes) p.ancho = 3.1; const ficha = (p) => ({ cx: p.salas[0].x, cz: p.salas[0].z, radio: Math.hypot(p.salas[0].x - p.x0, p.salas[0].z - p.z0) + 20, boca: 0, ex: p.x0, ez: p.z0, corredor: { x0: p.x0, z0: p.z0, dx: p.dx, dz: p.dz, largo: p.largo, ancho: p.ancho, suelo0: p.f0, suelo1: p.hi } });
  planes.forEach((p, k) => { campo.cuevas.push(ficha(p)); campo.invalidarCache(); });
  for (const [k, p] of planes.entries()) {
    const c = yield* levantar(p, k), f = campo.cuevas[k], t0 = p.tramos[0]; lista.push(c); f.nombre = c.nombre; f.boca = c.sima ? c.sima.r + 2.2 : 0; if (c.sima) { f.cx = c.sima.x; f.cz = c.sima.z; f.radio = Math.hypot(c.sima.x - p.x0, c.sima.z - p.z0) + 16; }
    const t1 = p.tramos[1], k0 = (uBoca + 1.6) / 3.4; capA[nCap].set(lerp(t0.ax, t0.bx, k0), lerp(t0.ay, t0.by, k0), lerp(t0.az, t0.bz, k0), t0.ra); capB[nCap].set(t1.bx, t1.by, t1.bz, t0.ra * 0.74 + 0.36); nCap++; if (c.sima) { capA[nCap].set(c.sima.x, c.sima.y0, c.sima.z, c.sima.r); capB[nCap].set(c.sima.x, c.sima.y1 + 1, c.sima.z, 1e4); nCap++; }
  }
  uPerfil.uNumCap.value = nCap;

  /* ---------- consultas ---------- */
  let dentroJ = null, pisoJ = 0, luzS = 1, camD = null, luzQ = 1, avisada = null, hondo = false; const _g = V3();
  const enCaja = (c, x, z, m = 0) => x > c.caja[0] - m && x < c.caja[2] + m && z > c.caja[1] - m && z < c.caja[3] + m;
  /** El trecho de la boca, donde el talud aún no cubre el túnel. */
  function enBoca(c, x, y, z, u0) { const p = c.pl, u = (x - p.x0) * p.dx + (z - p.z0) * p.dz; return u > u0 && u < 3.6 && Math.abs(-(x - p.x0) * p.dz + (z - p.z0) * p.dx) < 2.35 && y < p.f0 + 4.4 && y > p.f0 - 1.2; }
  function bajoTierra(c, x, y, z) { // ¿está este punto en el aire de la cueva, por debajo del terreno?
    if (!enCaja(c, x, z) || y < c.caja[4] || y > c.caja[5]) return false; if (c.en(x, y, z) <= 0) return false; if (enBoca(c, x, y, z, Math.max(uBoca, 0.4))) return true; if (c.sima && Math.hypot(x - c.sima.x, z - c.sima.z) < c.sima.r + 0.1) return true; return y < campo.altura(x, z) - 0.05;
  }
  function suelo(x, z, pie) {
    for (const c of lista) { if (!enCaja(c, x, z)) continue; let y = pie + 1.0; const umbral = enBoca(c, x, pie + 0.5, z, uBoca - 0.1); if (!umbral && !bajoTierra(c, x, y, z)) { y = pie + 1.7; if (!bajoTierra(c, x, y, z)) { if (dentroJ === c && pie < campo.altura(x, z) - 1.2) return pisoJ; continue; } }
      let v = c.en(x, y, z), ant = v, ya = y; for (let i = 0; i < 900 && v > 0; i++) { ant = v; ya = y; y -= clamp(v * 0.7, 0.06, 0.5); if (y < c.caja[4]) return c.caja[4]; v = c.en(x, y, z); } const t = v > 0 ? 1 : ant / (ant - v || 1); y = ya + (y - ya) * t; if (dentroJ === c) pisoJ = y; return y; }
    return null;
  }
  function techo(x, z, y) { for (const c of lista) { if (!bajoTierra(c, x, y + 1.0, z)) continue; let h = y + 1.0; for (let i = 0; i < 60; i++) { const v = c.en(x, h, z); if (v <= 0) return h; h += clamp(v * 0.7, 0.05, 0.6); if (h > y + 8) return null; if (c.sima && h > c.sima.h) return null; } } return null; }
  function empujar(p, RAD, ALTO) {
    dentroJ = null; for (const c of lista) { if (!enCaja(c, p.x, p.z, 1)) continue; let dentro = false; for (const h of [0.6, 1.0, 1.5]) if (bajoTierra(c, p.x, p.y + h, p.z)) dentro = true; const u = (p.x - c.pl.x0) * c.pl.dx + (p.z - c.pl.z0) * c.pl.dz; if (!dentro && !(c.ultimoDentro && p.y < campo.altura(p.x, p.z) - 1.2)) { c.ultimoDentro = false; continue; } c.ultimoDentro = true; dentroJ = c; if (u < uBoca + 0.1 && c.senda(p.x, p.z) < 4) continue;
      for (let it = 0; it < 4; it++) { let mov = false; for (const h of [0.55, 1.05, ALTO - 0.15]) { const v = c.en(p.x, p.y + h, p.z); if (v >= RAD) continue; c.grad(p.x, p.y + h, p.z, _g); const l = Math.hypot(_g.x, _g.z); if (l < (h < 1 ? 0.78 : 0.3)) continue; /* una cuesta no es una pared */ const d = Math.min(0.3, (RAD - v) * 0.85); p.x += _g.x / l * d; p.z += _g.z / l * d; mov = true; } if (!mov) break; }
      if (c.poza?.lava) { const dx = p.x - c.poza.x, dz = p.z - c.poza.z, d = Math.hypot(dx, dz) || 1e-3; let r = c.poza.r + 0.1; if (d < r && p.y < c.poza.y + 1.5) { p.x = c.poza.x + dx / d * r; p.z = c.poza.z + dz / d * r; } } }
  }
  function colisiones(x, z, R, cols) { for (const c of lista) if (enCaja(c, x, z, 12)) for (const s of c.solidos) if (Math.hypot(s.x - x, s.z - z) < R + s.r + 1) cols.push(s.col || (s.col = { x: s.x, y: s.y, z: s.z, r: s.r, h: s.h, alto: s.h, e: { mat: 'roca' } })); }
  function mirar(o, dir, alcance) {
    let m = null; for (const c of lista) { if (!enCaja(c, o.x, o.z, 45)) continue; const dentro = bajoTierra(c, o.x, o.y, o.z);
      if (!dentro) { const ex = c.pl.x0 + c.pl.dx * 1.2 - o.x, ey = c.pl.f0 + 1.9 - o.y, ez = c.pl.z0 + c.pl.dz * 1.2 - o.z, d = Math.hypot(ex, ey, ez); if (d < alcance && d > 1 && (ex * dir.x + ey * dir.y + ez * dir.z) / d > 0.93) m = { clave: c.nombre, nombre: c.nombre, clase: 'Cueva', x: o.x + ex, y: o.y + ey, z: o.z + ez, alto: 4.4, dist: d, nota: 'La entrada baja hasta una sala grande', hito: true }; continue; }
      for (const q of c.cosas) { const vx = q.x - o.x, vy = q.y - o.y, vz = q.z - o.z, t = vx * dir.x + vy * dir.y + vz * dir.z; if (t < 0.4 || t > alcance || (m && t > m.dist)) continue; const pe = Math.hypot(vx - dir.x * t, vy - dir.y * t, vz - dir.z * t); if (pe > Math.min(q.alto * 0.45, 2.4) + 0.25) continue; if (c.en(o.x + vx * 0.5, o.y + vy * 0.5, o.z + vz * 0.5) < -0.1) continue; m = { clave: q.nombre, nombre: q.nombre, latin: '', clase: q.clase, x: q.x, y: q.y, z: q.z, alto: q.alto, dist: t, nota: q.nota, hito: !!q.hito }; } }
    return m;
  }
  function luzEn(p) { for (const c of lista) if (bajoTierra(c, p.x, p.y, p.z)) return clamp(deFuera(c, p.x, p.y, p.z, 0, 1, 0), 0, 1); return 1; }
  const oscuro = new THREE.Color();
  function update(cam, dt, ec, jug) {
    camD = null; hondo = false; for (const c of lista) { const d = Math.hypot(cam.x - c.pl.x0, cam.z - c.pl.z0), den = bajoTierra(c, cam.x, cam.y, cam.z); if (den) { camD = c; hondo = c.senda(cam.x, cam.z) > 23 && !(c.sima && Math.hypot(cam.x - c.sima.x, cam.z - c.sima.z) < c.sima.r + 1.5 && cam.y > c.sima.y0 + 1); } c.G.visible = den || d < 240 || (c.sima && Math.hypot(cam.x - c.sima.x, cam.z - c.sima.z) < 90); const lago = den && c.poza && cam.y > c.poza.y && c.senda(cam.x, cam.z) > 18 || (!den && c.sima && Math.hypot(cam.x - c.sima.x, cam.z - c.sima.z) < 25); for (const e of c.espejo) e.visible = !!lago; }
    luzQ = luzEn(cam); luzS = dt > 0 ? lerp(luzS, luzQ, damp(2.6, dt)) : luzQ; const w = U.uFogCueva.value; if (camD) { const K = camD.luces.length ? oscuro.setRGB(0.012, 0.012, 0.020) : oscuro.setRGB(0, 0, 0); w.set(K.r, K.g, K.b, 0.020 * (1 - luzS)); } else w.w = 0;
  }
  const api = {
    grupo, lista, update, suelo, techo, empujar, colisiones, mirar, luces() {}, tiempos: tEsp,
    /** En el pozo de la sima sopla el aire: el propulsor no se agota y siempre se puede salir volando. */
    enSima(p) { for (const c of lista) if (c.sima && p.y > c.A.f - 2 && p.y < c.sima.h + 3.5 && Math.hypot(p.x - c.sima.x, p.z - c.sima.z) < c.sima.r + 0.7) return true; return false; },
    luzExterior: () => luzS, medir(p) { luzS = luzEn(p); return luzS; },
    /** Los ojos se hacen a la oscuridad: dentro, la exposición deja de depender de la hora. */
    exposicion: (p, ec) => lerp(1.55 / Math.max(0.2, ec?.exposicion ?? 1), 1, smooth(0.05, 0.75, luzS)),
    get dentro() { return dentroJ; }, get hondo() { return hondo; }, get camaraDentro() { return camD; },
    set px(v) { for (const c of lista) if (c.motas) c.motas.uniforms.uPxC.value = v; },
    /** Cueva en la que se acaba de entrar (una vez por visita), para anunciarla. */
    novedad() { const c = dentroJ && dentroJ.senda && luzS < 0.5 ? dentroJ : null; if (!c) { if (!dentroJ) avisada = null; return null; } if (avisada === c) return null; avisada = c; return c; },
    dispose() { for (const g of geos) g.dispose(); for (const m of mats) m.dispose(); for (const c of lista) { c.F = null; } lista.length = 0; grupo.clear(); },
  };
  return api;
}

/* ---------------------------------------------------------------------
   init(): monta la superficie en la escena del anfitrión.
   --------------------------------------------------------------------- */
const CALIDADES = {
  alta:  { texturas: 1024, nebulosa: 768, mapa: 256, res: 32, minSize: 16, niveles: 9, vista: 7000, maxNodos: 1100, presupuesto: 6, sombras: 2048, sombraExt: 70, bloom: true, muestras: 4, pr: 1.6, estrellas: 5200, flora: 1, hierba: 1, fauna: 1, particulas: 1, radioFlora: 520, radioHierba: 70 },
  media: { texturas: 1024, nebulosa: 512, mapa: 128, res: 24, minSize: 24, niveles: 8, vista: 5000, maxNodos: 700, presupuesto: 4, sombras: 1024, sombraExt: 50, bloom: true, muestras: 2, pr: 1.25, estrellas: 3200, flora: 0.7, hierba: 0.55, fauna: 0.75, particulas: 0.6, radioFlora: 380, radioHierba: 48 },
  baja:  { texturas: 512, nebulosa: 256, mapa: 64, res: 16, minSize: 32, niveles: 7, vista: 3500, maxNodos: 450, presupuesto: 3, sombras: 0, sombraExt: 40, bloom: false, pr: 1, estrellas: 1800, flora: 0.45, hierba: 0, fauna: 0.5, particulas: 0.3, radioFlora: 260, radioHierba: 0 },
};
const esTactil = () => typeof matchMedia === 'function' && (matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && !matchMedia('(hover: hover)').matches));

/**
 * UnrealBloomPass de r160 corta la gaussiana en 1σ y deja un cuadrado alrededor de cada brillo: pesos para un halo redondo.
 * Además, un solo píxel roto (NaN o infinito) se convierte en un cuadrado negro de media pantalla al pasar por el desenfoque: aquí no entra ninguno.
 */
function haloRedondo(pase, corte = 2.3) {
  const f = pase.materialHighPassFilter; if (f) f.fragmentShader = f.fragmentShader.replace('texture2D( tDiffuse, vUv )', 'min( max( texture2D( tDiffuse, vUv ), vec4( 0.0 ) ), vec4( 256.0 ) )');
  for (const m of pase.separableBlurMaterials || []) { const c = m.uniforms?.gaussianCoefficients?.value, r = m.defines?.KERNEL_RADIUS; if (!Array.isArray(c) || !r) continue; const s = r / corte; for (let i = 0; i < c.length; i++) c[i] = 0.39894 * Math.exp(-0.5 * i * i / (s * s)) / s; }
  return pase;
}
const HILOS = () => navigator.hardwareConcurrency || 4;
const LADO_SOMBRA = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
/**
 * Lista, sin repetir, de los programas que va a pedir un fotograma: el terreno (que es el más caro), la escena, las sombras y el postproceso. Los encarga la función que devuelve.
 * En Windows el navegador los traduce a Direct3D y cada uno puede tardar medio segundo: si se piden al pintar, se para la página. Y si se encargan los cincuenta de golpe, ocupan todos los hilos
 * del procesador y la página se queda sin ninguno durante 0,2 s. Por eso se le dice cuántos puede tener en marcha: encarga hasta ahí, sin esperar, y devuelve qué parte lleva pedida (1, todos).
 */
function crearLanzador(renderer, scene, camera, composer, prof, suelo) {
  const cola = [], mats = new Set(), vistos = new Set(), antes = renderer.getRenderTarget(); let suelto = null, k = 0, enMarcha = [], donde = 0;
  const papel = (e) => { const luces = []; e.traverseVisible((o) => { if (o.isLight) luces.push(o); }); return { isScene: true, background: null, fog: e.fog ?? null, environment: e.environment ?? null, overrideMaterial: null, pieza: null, traverse(f) { f(this.pieza); }, traverseVisible: (f) => luces.forEach(f) }; }; // una escena con las luces de la de verdad y una sola pieza
  const apuntar = (o, m, h, c, pon) => { const q = [m.uuid, donde, o.isInstancedMesh ? (o.instanceColor ? 'c' : 'i') : o.type, o.geometry?.attributes.color?.itemSize, pon?.side, pon?.map?.uuid].join(); if (!vistos.has(q)) { vistos.add(q); cola.push({ o: Object.create(o, { material: { value: m } }), m, h, c, pon, d: renderer.getRenderTarget() }); } };
  const reunir = (e, c) => { donde = renderer.getRenderTarget() ? 1 : 0; const h = papel(e), mira = (o) => { if (o.material) for (const m of [].concat(o.material)) apuntar(o, m, h, c); }; if (e === scene) mira(suelo); e.traverse(mira); };
  try {
    renderer.compile({ traverse() {}, traverseVisible() {} }, camera, scene); // deja contadas las luces de la escena: three pinta las sombras antes de contarlas, y la primera vez pediría otro programa, para cero luces
    if (composer) { const pintar = renderer.render; renderer.render = reunir; try { composer.render(0); } finally { renderer.render = pintar; } } // cada pase pide lo suyo con el destino que de verdad usa
    else { renderer.setRenderTarget(null); reunir(scene, camera); }
    if (renderer.shadowMap.enabled) { // los de sombra: three los elige al pintar (WebGLShadowMap), según la cara y el mapa del material y el tipo de malla
      const L = [], clases = new Map(), lado = (m) => m.shadowSide ?? LADO_SOMBRA[m.side], mira = (o) => { if (!o.castShadow || !o.geometry || !o.material || Array.isArray(o.material)) return; L.push(o); if (!o.customDepthMaterial) clases.set(lado(o.material) + (o.material.map ? 'm' : ''), o.material); }; mira(suelo); scene.traverse(mira);
      for (const [q, m] of clases) prof[q] ||= new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: lado(m), map: m.map || null });
      renderer.setRenderTarget(composer ? composer.readBuffer : (suelto = new THREE.WebGLRenderTarget(1, 1))); donde = 2; const h = { ...papel(scene), fog: null, environment: null };
      for (const o of L) { const d = o.customDepthMaterial; if (d) apuntar(o, d, h, camera, { side: lado(o.material), map: o.material.map }); else for (const q of clases.keys()) apuntar(o, prof[q], h, camera); }
    }
  } finally { renderer.setRenderTarget(antes); }
  return { mats, encargar(aLaVez = Infinity) {
    const t = now(), L = renderer.info.programs, destino = renderer.getRenderTarget(); let n = L.length; if (aLaVez < Infinity) enMarcha = enMarcha.filter((p) => !p.isReady());
    try { while (k < cola.length && enMarcha.length < aLaVez && (aLaVez === Infinity || now() - t < 8)) { const { o, m, h, c, pon, d } = cola[k++]; if (pon) Object.assign(m, pon); renderer.setRenderTarget(d); h.pieza = o; for (const q of renderer.compile(h, c)) mats.add(q); while (n < L.length) enMarcha.push(L[n++]); } } finally { renderer.setRenderTarget(destino); }
    if (k < cola.length) return k / cola.length; suelto?.dispose(); suelto = null; return 1;
  } };
}
/** Espera a que terminen de compilarse sin parar la página. Hace lo que renderer.compileAsync, pero sin la excepción suelta de r160 si se cierra a medias. */
function esperarProgramas(renderer, mats, vivo, alAvanzar) {
  if (!renderer.properties || !renderer.extensions.has('KHR_parallel_shader_compile')) return Promise.resolve();
  const faltan = new Set(); for (const m of mats) for (const p of renderer.properties.get(m).programs?.values() || []) faltan.add(p);
  const limite = now() + 60000, total = faltan.size; return new Promise((r) => { const mirar = () => { if (!vivo()) return r(); for (const p of faltan) if (p.isReady()) faltan.delete(p); alAvanzar?.(total ? 1 - faltan.size / total : 1); if (!faltan.size || now() > limite) r(); else setTimeout(mirar, 12); }; mirar(); });
}

/**
 * Pregunta de una vez por las variables de todos los programas, con la tarjeta ya libre. Three lo hace al usar cada uno por primera vez, y entonces la página se
 * queda esperando a que la tarjeta acabe lo que se acaba de dibujar con el anterior, que también era nuevo.
 */
async function preguntar(renderer, mats, vivo) {
  const todos = new Set(); for (const m of mats) for (const p of renderer.properties?.get(m).programs?.values() || []) todos.add(p);
  await despejar(renderer, vivo); let t = now();
  for (const p of todos) { if (!vivo()) return; p.getUniforms(); p.getAttributes(); if (now() - t > 8) { await respiro(); t = now(); } }
}

/** Suelta la página para que pinte y atienda, y sigue enseguida: con setTimeout, el navegador añade 4 ms a cada vuelta, y en una carga son cuarenta. */
const respiro = () => new Promise((r) => { const { port1, port2 } = new MessageChannel(); port1.onmessage = () => { port1.close(); r(); }; port2.postMessage(0); });
/** Espera a que la tarjeta termine lo que tiene encargado, sin parar la página: así la pantalla de carga puede pintarse entre un encargo y otro. */
async function despejar(renderer, vivo) {
  const gl = renderer.getContext(), f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), limite = now() + 4000; gl.flush();
  do await new Promise((r) => setTimeout(r, 4)); while (f && vivo() && now() < limite && !gl.isContextLost() && gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED);
  if (f) gl.deleteSync(f);
}

/** Perfil del planeta sin montar nada (para fichas, listados o comprobar si se puede aterrizar). */
export function perfilSuperficie(planeta, opts = {}) { return crearPerfil(planeta, opts); }

const deUnTiron = (g) => { let p; do p = g.next(); while (!p.done); return p.value; };
export function init(renderer, scene, camera, planeta, opts = {}) { return deUnTiron(montar(renderer, scene, camera, planeta, opts)); }

/** init() por pasos: explorar() respira entre uno y otro para que la pantalla de carga no se quede quieta. */
function* montar(renderer, scene, camera, planeta, opts) {
  if (!renderer || !scene || !camera) throw new Error('superficies.init(renderer, scene, camera, planeta, opciones)');
  const calidad = CALIDADES[opts.calidad] ? opts.calidad : (esTactil() ? 'media' : 'alta');
  const Q = { ...CALIDADES[calidad], nivelCueva: calidad, ...(opts.ajustes || {}) };
  const P = opts._perfil || crearPerfil(planeta, opts);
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
    sombras: renderer.shadowMap.enabled, sombraTipo: renderer.shadowMap.type, sombraAuto: renderer.shadowMap.autoUpdate, near: camera.near, far: camera.far, fov: camera.fov, orden: camera.rotation.order,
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
  yield; const tex = hornearTexturas(renderer, P, Q); yield;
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
  const matTerreno = crearMaterialTerreno(U, P, campo, uPerfil); yield;

  /* --- piezas --- */
  const cuevas = opts.cuevas === false ? null : yield* crearCuevas(P, U, campo, Q, uPerfil); yield;
  const terreno = crearTerreno(campo, matTerreno, { res: Q.res, minSize: Q.minSize, niveles: Q.niveles, vista: Q.vista, maxNodos: Q.maxNodos, presupuesto: Q.presupuesto });
  raiz.add(terreno.grupo);
  if (cuevas) raiz.add(cuevas.grupo);
  const mapa = crearMapaLocal(campo, Q.mapa); yield; const sombraRel = crearSombraRelieve(campo, U); yield;
  const cielo = crearCielo(P, U, { tex, radio: camera.far * 0.9, estrellas: Q.estrellas, sombras: Q.sombras, sombraExt: Q.sombraExt, px: renderer.getPixelRatio() > 1.2 ? 2.0 : 1.6 });
  raiz.add(cielo.grupo); yield;
  const liquido = crearLiquido(P, U, campo, { radio: Q.vista * 1.15, tex, mapa });
  if (liquido) raiz.add(liquido.mesh); yield;
  const flora = yield* crearFlora(P, U, campo, Q, cuevas, uPerfil, mapa);
  if (flora) { raiz.add(flora.grupo); flora.usarCamara(camera); } yield;
  const hierba = crearHierba(P, U, Q, uPerfil, mapa, campo);
  if (hierba) raiz.add(hierba.grupo); yield;
  const fauna = crearFauna(P, U, campo, Q, flora);
  if (fauna) raiz.add(fauna.grupo); yield;
  const clima = crearParticulas(P, U, campo, Q, mapa);
  if (clima) raiz.add(clima.grupo); yield;
  const base = crearBase(P, U, campo, opts, uPerfil, Q);
  raiz.add(base.grupo); yield;

  const listeners = [];
  const audio = opts.sonido === false ? null : yield* montarAudio(P, opts); // el último paso que se puede dejar a medias: lo de aquí abajo pone cosas en la página
  const hud = opts.hud === false ? null : crearHUD(renderer.domElement, P, opts);
  const evento = (tipo, detalle = {}) => { try { opts.onEvento?.(tipo, detalle); } catch (e) { console.warn(e); } };
  opts._tiempo = (k) => { multTiempo = k; }; opts._salir = () => terminar(); opts._lista = () => terreno.faltan(jugador.sitio) === 0;
  const jugador = crearJugador({ P, U, campo, camera, renderer, cuevas, flora, base, fauna, hud, audio, opts, Q, evento });

  /* --- render --- */
  let composer = null, bloom = null; const matProf = {}; // matProf: los de profundidad que comparten programa con los de three
  const tam = new THREE.Vector2();
  function montarComposer() {
    if (composer || opts.render === false || !Q.bloom) return;
    renderer.getSize(tam);
    composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(Math.max(1, tam.x), Math.max(1, tam.y), { type: THREE.HalfFloatType, samples: Q.muestras ?? 4 }));
    composer.addPass(new RenderPass(scene, camera));
    bloom = haloRedondo(new UnrealBloomPass(tam.clone(), 0.42, 0.6, 1.0));
    composer.addPass(bloom);
    composer.addPass(new OutputPass());
  }
  montarComposer();

  /* --- tiempo --- */
  // horas locales por segundo real: un día ≈ 24 min, algo más corto o más largo según lo que dure en el planeta
  const escalaTiempo = opts.escalaTiempo ?? (24 / 1440) * clamp(Math.pow(24 / P.duracionDia, 0.35), 0.45, 2.2);
  let multTiempo = 1;
  let hora = Number.isFinite(opts.hora) ? opts.hora : horaDeLlegada();
  /** La última hora de la tarde, hasta las 16,6, en la que a la plataforma le queda un minuto de sol después de bajar. Con una montaña a poniente se llega antes, y así no se pisa el suelo ya a oscuras. */
  function horaDeLlegada() {
    const { x, z } = campo.pad, y = campo.suelo(x, z) + 1.6, L = V3(), ritmo = P.acopladoMarea && !P.esLuna ? 0 : escalaTiempo * (P.esLuna ? 0.5 : 1);
    const daElSol = (h) => { cielo.haciaSol(h, L); if (L.y < 0.05) return false; for (let d = 12; d < 4000; d = d * 1.04 + 2) if (campo.altura(x + L.x * d, z + L.z * d) - d * d * U.uCurv.value > y + L.y * d) return false; return true; };
    let h = 16.6; while (h > 12 && ![20, 45, 70].every((s) => daElSol(h + s * ritmo))) h -= 0.2; return h;
  }
  let tiempo = 0;
  let pausado = false, destruido = false, terminado = false;
  let estado = 'cargando', lento = false; // lento: el equipo no daría abasto a hacer durante la bajada el terreno de la llegada, y se hace antes de abrir

  let resolverListo;
  const ready = new Promise((r) => { resolverListo = r; });
  const camPos = V3(); let tapado = false, hierbaOn = true, tPie = 0;
  const extraC = clima ? clima.extra : { nubes: 0 }; extraC.onRayo = (k) => { clima?.rayo(k, camPos); audio?.trueno(k); };
  const extraCielo = (s, foco) => { extraC.sombraCueva = s; extraC.foco = foco; return extraC; };
  if (clima) clima.avisar = (a) => { if (estado === 'a-pie') hud?.aviso(a.texto, 'clima'); evento('clima', a); };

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
    const enCurso = !cargando && !L && jugador.enSecuencia(); // aterrizaje o despegue: el detalle, alrededor de la plataforma
    const sitio = (cargando || enCurso) && !L && !jugador.directo ? jugador.sitio : null; // al bajar, lo que rodea a la plataforma se va haciendo por el camino: para abrir basta con lo que se ve desde arriba
    const t1 = now(), resto = (ms) => (enCurso ? ms : cargando ? Math.max(1, 24 - now() + t1) : Math.max(0.4, Math.min(ms, Q.presupuesto - now() + t1))); // el terreno, el mapa y las plantas se reparten un solo presupuesto: si no, coincidían los tres y ese fotograma se notaba
    let pend = terreno.update(camPos, cargando ? 24 : enCurso ? (jugador.prisa ? 16 : Q.presupuesto * 1.1) : Q.presupuesto * (terreno.pendientes > 16 ? 1 : 0.5), cargando && !lento ? null : sitio);
    pend += mapa.update(sitio || camPos, resto(1.5));
    const sombraCueva = cuevas ? cuevas.luzExterior(camPos) : 1;
    const ec = cielo.actualizar(hora, pausado ? 0 : dt, camPos, extraCielo(sombraCueva, sitio)); pend += sombraRel.update(sitio || camPos, cielo.luz, pausado ? 0 : dt, cargando ? resto() : Infinity);
    debug.exposicion = ec.exposicion * (opts.exposicion ?? 1) * (cuevas?.exposicion(camPos, ec) ?? 1);
    renderer.toneMappingExposure = cargando ? debug.exposicion : lerp(renderer.toneMappingExposure, debug.exposicion, damp(2, dt));
    U.uLampPos.value.copy(camPos);
    camera.getWorldDirection(U.uLampDir.value);
    if (liquido) liquido.update(camPos, cielo);
    if (flora) pend += flora.update(camPos, dt, pausado, enCurso ? 5 : resto(2.2), sitio);
    if (cargando && sitio && !pend && (lento = terreno.faltan(sitio) * terreno.coste > 900)) pend = 1;
    if (cargando && pend && o.pintar === false) return; // cargando sin pintar, lo demás solo hace falta una vez, al final
    if (fauna) fauna.update(camPos, pausado ? 0 : dt, jugador, ec);
    if (clima) clima.px = 2 * Math.tan(camera.fov * Math.PI / 360) / Math.max(240, composer ? composer.renderTarget1.height : renderer.domElement.height);
    if (clima) clima.update(camPos, pausado ? 0 : dt, ec, sombraCueva);
    if (cuevas) { cuevas.update(camPos, dt); cuevas.px = (composer ? composer.renderTarget1.height : renderer.domElement.height) / (2 * Math.tan(camera.fov * Math.PI / 360)); const nv = estado === 'a-pie' ? cuevas.novedad() : null; if (nv) { hud?.aviso(nv.nombre, 'cueva'); evento('cueva', { nombre: nv.nombre, tema: nv.tema }); tPie = 1e9; }
      if (estado === 'a-pie' && !pausado && tPie < 1e8 && (tPie += dt) > 16) { // al rato de llegar, dónde está la más cercana
        tPie = 1e9; let c = null, d = 520; for (const q of cuevas.lista) { const k = Math.hypot(q.pl.x0 - camPos.x, q.pl.z0 - camPos.z); if (k < d) { d = k; c = q; } }
        if (c) hud?.aviso(`Hay una cueva a ${Math.round(d / 10) * 10} m, al ${['norte', 'noreste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste'][(Math.round(Math.atan2(c.pl.x0 - camPos.x, camPos.z - c.pl.z0) / (Math.PI / 4)) + 8) % 8]}. La brújula la marca.`, 'cueva0');
      } }
    base.update(pausado ? 0 : dt, camPos, ec);
    if (cuevas && cuevas.hondo !== tapado) { // en lo hondo de una cueva no se ve nada de fuera: ni se pinta ni proyecta sombras
      tapado = cuevas.hondo; for (const g of [terreno.grupo, flora?.grupo, hierba?.grupo, fauna?.grupo, clima?.grupo, base.grupo, liquido?.mesh]) if (g) g.visible = !tapado && (g !== hierba?.grupo || hierbaOn); renderer.shadowMap.autoUpdate = !tapado; if (!tapado) renderer.shadowMap.needsUpdate = true;
    }
    if (hud) hud.update(dt, { P, hora, jugador, campo, base, cuevas, fauna, pend, ec, estado, camara: camera });
    if (audio) audio.update(dt, { jugador, ec, camPos, campo, estado, pausado, clima: clima?.estado, fauna });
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
    if (terminado) return; terminado = true;
    evento('regreso', { planeta: P.nombre });
    if (typeof opts.onReturn === 'function') { try { opts.onReturn({ perfil: P }); } catch (e) { console.error(e); } }
  }

  function dispose() {
    if (destruido) return;
    destruido = true;
    jugador.dispose(); hud?.dispose(); audio?.dispose();
    terreno.dispose(); cielo.dispose(); liquido?.dispose(); flora?.dispose(); hierba?.dispose(); fauna?.dispose(); clima?.dispose(); cuevas?.dispose(); base.dispose();
    matTerreno.dispose(); mapa.dispose(); sombraRel.dispose(); tex.dispose();
    scene.remove(raiz);
    raiz.traverse((o) => { if (o.geometry && !o.geometry.disposed) o.geometry.dispose?.(); });
    composer?.dispose?.(); bloom?.dispose?.(); for (const m of Object.values(matProf)) m.dispose();
    scene.background = guardado.bg; scene.environment = guardado.env; scene.fog = guardado.fog;
    renderer.toneMapping = guardado.tm; renderer.toneMappingExposure = guardado.exp;
    renderer.shadowMap.enabled = guardado.sombras; renderer.shadowMap.type = guardado.sombraTipo; renderer.shadowMap.autoUpdate = guardado.sombraAuto;
    camera.near = guardado.near; camera.far = guardado.far; camera.fov = guardado.fov; camera.rotation.order = guardado.orden;
    camera.position.copy(guardado.pos); camera.rotation.copy(guardado.rot);
    camera.updateProjectionMatrix();
    for (const [o, t, f, c] of listeners) o.removeEventListener(t, f, c);
  }

  /**
   * Empieza a compilar los sombreadores sin esperar: así van saliendo mientras se levanta el terreno. Sin nada, los encarga todos y devuelve sus materiales.
   * Con un número, solo los que quepan para tener esos en marcha, y devuelve qué parte lleva pedida, de 0 a 1: se llama una vez por vuelta de la carga.
   */
  let lanzador = null;
  function adelantar(aLaVez) {
    if (destruido || opts.render === false) return aLaVez ? 1 : new Set();
    try {
      if (!aLaVez || !lanzador) { const suelo = new THREE.Mesh(new THREE.BufferGeometry(), matTerreno); suelo.castShadow = suelo.receiveShadow = true; lanzador = crearLanzador(renderer, scene, camera, composer, matProf, suelo); } // al principio aún no hay ningún trozo de terreno
      const parte = lanzador.encargar(aLaVez); return aLaVez ? parte : lanzador.mats;
    } catch (e) { console.warn('superficies: compilación previa', e); return aLaVez ? 1 : new Set(); }
  }
  /**
   * Pinta un objeto de cada programa en un cuadro de 4×4, de pocos en pocos. La tarjeta no termina de preparar un programa hasta que lo dibuja, así que lo que vive
   * escondido (cuevas, lluvia, rayos, la sombra de un animal) daría un tirón el día que saliera. Las capas esconden el resto sin tocar las luces.
   */
  async function estrenar(alAvanzar) {
    const uno = new Map(), todos = [], id = (m) => renderer.properties.get(m).currentProgram?.id ?? '-';
    scene.traverse((o) => { if (!o.isLight && o.material && o.geometry) { todos.push(o); if (!Array.isArray(o.material)) { const k = id(o.material) + (o.castShadow ? ':' + (o.customDepthMaterial ? id(o.customDepthMaterial) : 's') : ''); if (!uno.has(k)) uno.set(k, o); } } });
    const L = [...uno.values()], vista = new THREE.Vector4(), sombra = renderer.shadowMap.autoUpdate, destino = composer ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: composer.readBuffer.samples }) : null;
    for (let i = 0; i < L.length; i += 3) {
      const toca = new Set(L.slice(i, i + 3)), antes = []; if (destruido) break;
      const pon = (o, k, v) => { if (o[k] !== v) { antes.push([o, k, o[k]]); o[k] = v; } };
      for (const o of todos) if (!toca.has(o)) pon(o.layers, 'mask', 0); else { pon(o, 'frustumCulled', false); if (o.isInstancedMesh && !o.count) pon(o, 'count', 1); if (o.geometry.instanceCount === 0) pon(o.geometry, 'instanceCount', 1); for (let q = o; q; q = q.parent) pon(q, 'visible', true); }
      renderer.shadowMap.autoUpdate = true; renderer.setRenderTarget(destino); if (!destino) { renderer.getViewport(vista); renderer.setViewport(0, 0, 4, 4); }
      try { renderer.render(scene, camera); } finally { renderer.setRenderTarget(null); if (!destino) renderer.setViewport(vista); renderer.shadowMap.autoUpdate = sombra; for (const [o, k, v] of antes.reverse()) o[k] = v; }
      await despejar(renderer, () => !destruido); alAvanzar?.(Math.min(1, (i + 3) / L.length));
    }
    destino?.dispose();
  }
  /** Deja compilados los sombreadores y subidas las texturas antes de enseñar nada: sin tirones al empezar. `alAvanzar(0..1)` */
  async function precalentar(alAvanzar) {
    if (destruido || opts.render === false) return;
    for (let k; !destruido && (k = adelantar(Math.max(3, HILOS() - 1))) < 1;) { alAvanzar?.(k * 0.25); await new Promise((r) => setTimeout(r, 8)); } // los que no dio tiempo a pedir con el terreno
    const mats = adelantar(), vivo = () => !destruido; await esperarProgramas(renderer, mats, vivo, (k) => alAvanzar?.(0.25 + k * 0.25)); if (destruido) return;
    await preguntar(renderer, mats, vivo); if (destruido) return;
    await estrenar((k) => alAvanzar?.(0.5 + 0.35 * k)); if (destruido) return;
    const p0 = camera.position.clone(), r0 = camera.rotation.clone(); let n = 0;
    for (const a of [base.vista, base.vista + 2.1, base.vista + 4.2]) {
      if (destruido) return; const x = Math.sin(a) * 30, z = Math.cos(a) * 30; camera.position.set(x, (P.arq === 'nubes' ? base.yD : campo.altura(x, z)) + 3, z); camera.rotation.set(0, a, 0); camera.updateMatrixWorld(); if (flora) { flora.refrescar(); flora.update(camera.position, 0, true, 0); }
      render(); await despejar(renderer, () => !destruido); alAvanzar?.(0.85 + 0.05 * ++n);
    }
    camera.position.copy(p0); camera.rotation.copy(r0); camera.updateMatrixWorld(); flora?.refrescar();
  }

  Object.assign(debug, { terreno, cielo, campo, U, jugador, flora, hierba, fauna, cuevas, base, liquido, mapa, tex, clima, P, uPerfil });
  const api = {
    ready, update, render, dispose, adelantar, precalentar, perfil: P, campo, get composer() { return composer; }, get bloom() { return bloom; },
    /** Trabajo que falta para tener el paisaje listo (para barras de carga). */
    get pendiente() { return (terreno.pendientes || 0) + (flora?.pendientes || 0) + (mapa.pendientes ? 1 : 0); },
    /** Baja la cantidad de plantas y hierba cuando el equipo no llega (0,4 a 1). */
    densidad(k) { flora?.escala(k); hierbaOn = k > 0.65; if (hierba) hierba.grupo.visible = hierbaOn && !tapado; },
    get estado() { return estado; },
    get hora() { return hora; },
    setHora(h) { hora = ((Number(h) % 24) + 24) % 24; },
    /** Tiempo que hace: uno de `sup.climas` ('calma', 'lluvia', 'tormenta'…) o null para dejarlo a su aire. */
    setClima(t, ya = false) { clima?.fijar(t, ya); }, get climas() { return clima ? clima.tiempos : ['calma']; }, get clima() { return clima ? clima.estado : null; },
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

/**
 * Todo montado en un lienzo: renderer, bucle, tamaño, carga con progreso y resolución adaptable.
 * opts: las de init() más { onCarga(0..1, texto), contenedor, adaptar = true, cancelado() }. Si `cancelado()` da true durante la carga, lo suelta todo y devuelve null.
 * El lienzo puede estar aún fuera de la página: así se empieza a cargar antes de enseñarlo.
 * Devuelve { renderer, scene, camera, composer, bloom, superficie, rendimientoPropio, start, stop, dispose }.
 */
export async function explorar(canvas, planeta, opts = {}) {
  const calidad = CALIDADES[opts.calidad] ? opts.calidad : (esTactil() ? 'media' : 'alta'); const Q = { ...CALIDADES[calidad], nivelCueva: calidad, ...(opts.ajustes || {}) };
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: calidad !== 'baja' && !Q.bloom, powerPreference: 'high-performance' }); const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(opts.fov || 72, 1, 0.1, 1000);
  const caja = opts.contenedor || canvas.parentElement || document.body; let vivo = true, prMax = Math.min(globalThis.devicePixelRatio || 1, Q.pr), pr = prMax, W = 0, H = 0;
  const medir = () => { const w = Math.max(1, canvas.clientWidth || caja.clientWidth || innerWidth), h = Math.max(1, canvas.clientHeight || caja.clientHeight || innerHeight); if (w === W && h === H && renderer.getPixelRatio() === pr) return; W = w; H = h; renderer.setPixelRatio(pr); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); sup?.composer?.setPixelRatio?.(pr); };
  let sup = null, pasos = null, rodando = false; const alCambiar = () => { if (!rodando) medir(); }; medir(); let ro = null; try { ro = new ResizeObserver(alCambiar); ro.observe(caja); } catch { addEventListener('resize', alCambiar); } // rodando, el tamaño lo mira cada fotograma
  const perdido = (e) => { e.preventDefault(); opts.onError?.(new Error('El navegador ha cerrado el contexto 3D')); }; canvas.addEventListener('webglcontextlost', perdido);
  const cerrar = () => { if (!vivo) return; vivo = false; if (!sup) pasos?.return(); renderer.setAnimationLoop(null); ro?.disconnect(); removeEventListener('resize', alCambiar); canvas.removeEventListener('webglcontextlost', perdido); try { sup?.dispose(); } finally { renderer.dispose(); renderer.forceContextLoss(); } };
  const sigue = () => { if (vivo && opts.cancelado?.()) cerrar(); return vivo; }; let lleva = 0; const avisar = (k, texto) => opts.onCarga?.(lleva = Math.max(lleva, k), texto); // la barra nunca va hacia atrás
  try {
    avisar(0.02, 'Leyendo la superficie'); await new Promise((r) => setTimeout(r, 30)); if (!sigue()) return null; const P = crearPerfil(planeta, opts);
    if (P) await calentarHorno(renderer, P, sigue, (k) => avisar(0.02 + 0.06 * k, 'Leyendo la superficie')); if (!sigue()) return null;
    pasos = montar(renderer, scene, camera, planeta, { ...opts, calidad, contenedor: caja, _perfil: P }); let t = now(); const t0 = t;
    while (!sup) { const p = pasos.next(); if (p.done) sup = p.value; else if (now() - t > 14) { avisar(0.45 - 0.37 * Math.exp((t0 - now()) / 600), 'Leyendo la superficie'); await respiro(); if (!sigue()) return null; t = now(); } }
    const aLaVez = Math.max(3, Math.round(HILOS() / 2)); let pedidos = 0; // los sombreadores se compilan mientras sale el terreno, en la mitad de los hilos del procesador
    await respiro(); t = now(); let listo = false, maximo = 1; sup.ready.then(() => { listo = true; });
    while (!listo && sigue()) { if (pedidos < 1) pedidos = sup.adelantar(aLaVez); sup.update(1 / 60, { pintar: false }); if (now() - t > 14) { const p = sup.pendiente; maximo = Math.max(maximo, p); avisar(0.45 + 0.33 * (1 - p / maximo), 'Levantando el terreno'); await respiro(); t = now(); } }
    if (!vivo) return null; await sup.precalentar((k) => { if (sigue()) avisar(0.78 + 0.22 * k, 'Preparando la entrada'); }); if (!sigue()) return null; avisar(1, 'Listo');
  } catch (e) { cerrar(); throw e; }
  // resolución adaptable: baja si no se llega a 50 imágenes por segundo y vuelve a subir con prudencia
  let ant = 0, tanda = [], suma = 0, largos = 0, tCambio = 0, techo = prMax, dens = 1, subidas = 0;
  function adaptar(ms, t) {
    if (opts.adaptar === false || document.hidden) return; if (ms > 250 && ++largos < 3) return; if (ms <= 250) largos = 0; // un parón suelto no cuenta; varios seguidos son un equipo lento
    tanda.push(ms); suma += ms; if (tanda.length < 40 && suma < 1400) return; // la media, sin el quinto más lento: tres tirones en una tanda no dicen que la tarjeta no llegue, y bajar la resolución por ellos daba otro tirón más
    tanda.sort((a, b) => a - b); const k = Math.ceil(tanda.length * 0.8), m = tanda.slice(0, k).reduce((a, b) => a + b, 0) / k, holgada = tanda[Math.floor(tanda.length * 0.94)] < m * 1.5, desde = t - tCambio; tanda = []; suma = 0;
    if (m > 18.4 && desde > 900) { if (pr > prMax * 0.62 + 0.01 && pr > 0.6) { if (desde < 5000 && subidas) techo = pr * 0.93; pr = Math.max(0.6, prMax * 0.6, pr * (m > 60 ? 0.62 : m > 32 ? 0.78 : 0.88)); medir(); tCambio = t; } else if (m > 26 && dens > 0.45) { dens = Math.max(0.4, dens - 0.2); sup.densidad(dens); tCambio = t; } }
    else if (m < 17.6 && holgada && desde > 6000 && pr < techo - 0.02 && subidas < 4) { pr = Math.min(techo, pr * 1.1); subidas++; medir(); tCambio = t; }
  }
  const cuadro = (t) => { if (!vivo) return; const ms = ant ? t - ant : 16; ant = t; if (canvas.clientWidth !== W || canvas.clientHeight !== H) medir(); adaptar(ms, t); sup.update(Math.min(ms / 1000, 0.1)); }; // el tamaño, siempre antes de pintar: cambiarlo borra el lienzo y ese fotograma se vería negro
  return { renderer, scene, camera, superficie: sup, get composer() { return sup.composer; }, get bloom() { return sup.bloom; }, rendimientoPropio: true, get resolucion() { return pr; }, get densidad() { return dens; }, start() { ant = 0; tCambio = now(); rodando = true; renderer.setAnimationLoop(cuadro); }, stop() { rodando = false; renderer.setAnimationLoop(null); }, dispose: cerrar };
}

export default init;

/* Acceso interno (pruebas y depuración). No forma parte de la API estable. */
export const _interno = { crearCuevas: (...a) => deUnTiron(crearCuevas(...a)), crearPerfil, crearCampo, crearTerreno, crearMaterialTerreno, crearUniformsComunes, generarTrozo, crearSombraRelieve, crearRuido, makeRng, crearEspecies, crearAudio, Malla, V3, THREE };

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

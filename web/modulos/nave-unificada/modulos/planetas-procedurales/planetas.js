//# allFunctionsCalledOnLoad
// planetas.js · Generador de planetas procedurales de La Malkevnia (v3)
// Módulo ES autocontenido. Depende solo de 'three' (three@0.160.0 vía importmap).
// ARCHIVO GENERADO: se construye con `node construir.mjs` a partir de src/. No lo edites a mano.
//
// Determinista: la misma semilla (y las mismas opciones) da siempre el mismo planeta: nombre, lore, datos,
// relieve, biomas, nubes, anillos, lunas y anomalías.
//
// Cómo funciona: el relieve, el color y las nubes de cada planeta se calculan una sola vez en la GPU (se
// «hornean» en mapas cúbicos) y cada fotograma solo los ilumina. Por eso hay mucho más detalle que en la v2
// y a la vez va más ligero, también en el móvil y con muchos planetas a la vista.
//
// API pública (ver README.md):
//   planetSpec(seed, opts?)       -> { meta, visual }   datos puros, sin GPU
//   generatePlanet(seed, opts?)   -> { group, mesh, meta, visual, uniforms, companions, moons, listo, update, preparar, leerAlturas, encuadre,
//                                      setLightDirection, setSunPosition, setLightColor, lightDirection, lightColor, dispose }
//   pasosDe(seed, opts?)          -> generador que hace lo mismo cuerpo a cuerpo y al acabar devuelve ese handle
//   registerPlanetTypes(mod), listPlanetTypes(), randomSeed(), normalizeSeed(s), PLANET_TYPES
//   Utilidades: makeRng, makeWord, hashString, NOISE_GLSL, HEIGHT_GLSL

import * as THREE from 'three';

/* ================================================================== */
/*  Aleatoriedad determinista                                          */
/* ================================================================== */

export function hashString(str) {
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

/** Generador pseudoaleatorio con utilidades. `salt` separa flujos independientes. */
export function makeRng(seed, salt = '') {
  const r = mulberry32(hashString(String(seed) + '|' + salt));
  const rng = () => r();
  rng.range = (a, b) => a + (b - a) * r();
  rng.logRange = (a, b) => Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * r());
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

export function normalizeSeed(seed) {
  const s = String(seed ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
  return s || 'malkevnia';
}

export function randomSeed() {
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  const buf = new Uint32Array(7);
  if (globalThis.crypto?.getRandomValues) crypto.getRandomValues(buf);
  else for (let i = 0; i < buf.length; i++) buf[i] = Math.floor(Math.random() * 2 ** 32);
  let s = '';
  for (const v of buf) s += chars[v % chars.length];
  return s;
}

/* ================================================================== */
/*  Catálogo de tipos (núcleo)                                          */
/* ================================================================== */
// zonas: dónde encaja en un sistema ('interior' caliente, 'habitable', 'exterior' frío)
// familia: 'natural' | 'gas' | 'mineral' (mundos hechos de un solo material) | 'ciudad'

const ALL_ZONES = ['interior', 'habitable', 'exterior'];
export const PLANET_TYPES = {
  rocoso:           { nombre: 'Mundo rocoso',        peso: 10,  zonas: ALL_ZONES, gas: false, familia: 'natural' },
  desertico:        { nombre: 'Mundo desértico',     peso: 8,   zonas: ['interior', 'habitable'], gas: false, familia: 'natural' },
  oceanico:         { nombre: 'Mundo oceánico',      peso: 6,   zonas: ['habitable'], gas: false, familia: 'natural' },
  archipielago:     { nombre: 'Mundo archipiélago',  peso: 4,   zonas: ['habitable'], gas: false, familia: 'natural' },
  continental:      { nombre: 'Mundo continental',   peso: 6,   zonas: ['habitable'], gas: false, familia: 'natural' },
  vergel:           { nombre: 'Vergel templado',     peso: 5,   zonas: ['habitable'], gas: false, familia: 'natural' },
  tundra:           { nombre: 'Mundo de tundra',     peso: 5,   zonas: ['habitable', 'exterior'], gas: false, familia: 'natural' },
  pantanoso:        { nombre: 'Mundo pantanoso',     peso: 4,   zonas: ['habitable'], gas: false, familia: 'natural' },
  volcanico:        { nombre: 'Mundo volcánico',     peso: 6,   zonas: ['interior'], gas: false, familia: 'natural' },
  magma:            { nombre: 'Océano de magma',     peso: 3,   zonas: ['interior'], gas: false, familia: 'natural' },
  invernadero:      { nombre: 'Mundo invernadero',   peso: 4,   zonas: ['interior', 'habitable'], gas: false, familia: 'natural' },
  metano:           { nombre: 'Mundo de metano',     peso: 4,   zonas: ['exterior'], gas: false, familia: 'natural' },
  helado:           { nombre: 'Mundo helado',        peso: 8,   zonas: ['exterior'], gas: false, familia: 'natural' },
  gaseoso:          { nombre: 'Gigante gaseoso',     peso: 10,  zonas: ['exterior'], gas: true, familia: 'gas' },
  jupiter_caliente: { nombre: 'Júpiter caliente',    peso: 3,   zonas: ['interior'], gas: true, familia: 'gas' },
  gigante_helado:   { nombre: 'Gigante de hielo',    peso: 7,   zonas: ['exterior'], gas: true, familia: 'gas' },
  mini_neptuno:     { nombre: 'Mini-Neptuno',        peso: 5,   zonas: ['habitable', 'exterior'], gas: true, familia: 'gas' },
  hierro:           { nombre: 'Mundo de hierro',     peso: 1.4, zonas: ['interior', 'habitable'], gas: false, familia: 'mineral' },
  oro:              { nombre: 'Mundo de oro',        peso: 1.4, zonas: ['interior'], gas: false, familia: 'mineral' },
  cobre:            { nombre: 'Mundo de cobre',      peso: 1.4, zonas: ['interior', 'habitable'], gas: false, familia: 'mineral' },
  diamante:         { nombre: 'Mundo de diamante',   peso: 1.4, zonas: ['interior', 'exterior'], gas: false, familia: 'mineral' },
  obsidiana:        { nombre: 'Mundo de obsidiana',  peso: 1.4, zonas: ['interior'], gas: false, familia: 'mineral' },
  sal:              { nombre: 'Mundo de sal',        peso: 1.4, zonas: ['interior', 'habitable'], gas: false, familia: 'mineral' },
  azufre:           { nombre: 'Mundo de azufre',     peso: 1.4, zonas: ['interior', 'exterior'], gas: false, familia: 'mineral' },
  malaquita:        { nombre: 'Mundo de malaquita',  peso: 1.4, zonas: ['habitable', 'exterior'], gas: false, familia: 'mineral' },
  ambar:            { nombre: 'Mundo de ámbar',      peso: 1.4, zonas: ['habitable'], gas: false, familia: 'mineral' },
  amatista:         { nombre: 'Mundo de amatista',   peso: 1.4, zonas: ['habitable', 'exterior'], gas: false, familia: 'mineral' },
  opalo:            { nombre: 'Mundo de ópalo',      peso: 1.4, zonas: ['habitable', 'exterior'], gas: false, familia: 'mineral' },
  bismuto:          { nombre: 'Mundo de bismuto',    peso: 1.4, zonas: ['interior', 'habitable'], gas: false, familia: 'mineral' },
  marmol:           { nombre: 'Mundo de mármol',     peso: 1.4, zonas: ['interior', 'habitable'], gas: false, familia: 'mineral' },
  mercurio:         { nombre: 'Mundo de mercurio',   peso: 1.2, zonas: ['habitable'], gas: false, familia: 'mineral' },
  ciudad:           { nombre: 'Mundo ciudad',        peso: 5,   zonas: ['interior', 'habitable', 'exterior'], gas: false, familia: 'ciudad' },
};
// Ids estables de shader (uType). 6 = gigante gaseoso; el resto, superficie sólida.
const SHADER_ID = { rocoso: 0, desertico: 1, oceanico: 2, archipielago: 2, continental: 3, vergel: 3, tundra: 3, pantanoso: 3, volcanico: 4, magma: 4, invernadero: 1, metano: 5, helado: 5, gaseoso: 6, jupiter_caliente: 6, gigante_helado: 6, mini_neptuno: 6 };
for (const k in PLANET_TYPES) PLANET_TYPES[k].id = SHADER_ID[k] ?? 0;

/* ---------- Registro de tipos externos (mundos exóticos, etc.) ---------- */

const EXTERNAL = [];
const OWNER = {};
/** Proporción de semillas que caen en tipos registrados (si hay alguno). */
export const EXTERNAL_SHARE = 0.35;

/**
 * Registra tipos de otro módulo: mod = { tipos: { clave: { nombre, peso, zonas } }, planetSpec(seed, opts), generatePlanet(seed, opts) }, y si quiere pasosDe(seed, opts).
 * Después, planetSpec/generatePlanet(seed) pueden delegar en ese módulo (con opts.tipo forzado).
 * Para que una semilla sea reproducible hay que registrar siempre los mismos módulos y antes de generar.
 */
export function registerPlanetTypes(mod) {
  if (!mod || !mod.tipos || typeof mod.planetSpec !== 'function' || typeof mod.generatePlanet !== 'function') {
    throw new Error('registerPlanetTypes: se esperaba { tipos, planetSpec, generatePlanet }');
  }
  if (EXTERNAL.includes(mod)) return;
  EXTERNAL.push(mod);
  for (const k of Object.keys(mod.tipos)) {
    if (PLANET_TYPES[k]) { console.warn(`registerPlanetTypes: el tipo «${k}» ya existe en el núcleo; se ignora.`); continue; }
    OWNER[k] = mod;
  }
}

/** Catálogo completo: { clave: { nombre, peso, zonas, gas, familia, origen: 'nucleo'|'registrado' } } */
export function listPlanetTypes() {
  const out = {};
  for (const [k, t] of Object.entries(PLANET_TYPES)) out[k] = { ...t, origen: 'nucleo' };
  for (const [k, mod] of Object.entries(OWNER)) out[k] = { gas: false, zonas: ALL_ZONES, familia: 'exotico', ...mod.tipos[k], origen: 'registrado' };
  return out;
}

function resolveTipo(seed, opts) {
  if (opts.tipo) {
    if (PLANET_TYPES[opts.tipo] || OWNER[opts.tipo]) return opts.tipo;
    console.warn(`planetas: tipo desconocido «${opts.tipo}», se elige por semilla.`);
  }
  const zona = opts.zona;
  const fits = (t) => !zona || !t.zonas || t.zonas.includes(zona);
  const ext = Object.keys(OWNER).filter((k) => fits(OWNER[k].tipos[k]));
  if (ext.length && makeRng(seed, 'exotico')() < EXTERNAL_SHARE) {
    const r = makeRng(seed, 'tipo-ext');
    return r.weighted(ext.map((k) => [k, OWNER[k].tipos[k].peso ?? 1]));
  }
  const r = makeRng(seed, 'tipo');
  const core = Object.entries(PLANET_TYPES).filter(([, t]) => fits(t));
  return r.weighted((core.length ? core : Object.entries(PLANET_TYPES)).map(([k, t]) => [k, t.peso]));
}

/* ---------- Nombres de la versión anterior ---------- */
// Ya no se enseñan: gastan el azar de siempre y de ellos sale el nombre de ahora (src/12-nombres.js).

const ONSETS = ['k', 'v', 'th', 'z', 's', 'm', 'n', 'l', 'r', 'd', 't', 'g', 'br', 'kr', 'dr', 'x', 'y', 'f', 'h', 'qu', 'sh', 'c', 'b', 'p', 'tr', 'vr', 'ss', 'ç'];
const ONSETS_MID = ONSETS.filter((o) => o !== 'ç');
const VOWELS = ['a', 'e', 'i', 'o', 'u', 'a', 'e', 'o', 'ae', 'ia', 'io', 'ei', 'au', 'y'];
const CODAS = ['', '', '', '', 'n', 'r', 's', 'l', 'th', 'x', 'm', 'nd', 'rn', 'sk', 'z'];
const ROMAN = ['II', 'III', 'IV', 'V', 'VI', 'VII', 'IX'];

function palabraVieja(rng, minSyl = 2, maxSyl = 3) {
  const n = rng.int(minSyl, maxSyl);
  let w = '';
  for (let i = 0; i < n; i++) {
    const onset = i === 0 ? (rng.chance(0.85) ? rng.pick(ONSETS) : '') : rng.pick(ONSETS_MID);
    const coda = i === n - 1 ? rng.pick(CODAS) : (rng.chance(0.3) ? rng.pick(['n', 'r', 'l', 's']) : '');
    w += onset + rng.pick(VOWELS) + coda;
  }
  w = w.replace(/(.)\1\1+/g, '$1$1').replace(/^ç/, 's').replace(/yy/g, 'y');
  return w.charAt(0).toUpperCase() + w.slice(1);
}

function planetaViejo(rng) {
  const base = palabraVieja(rng, 2, 3);
  const suf = rng.weighted([['', 40], [' Prima', 9], ['roman', 18], [' Menor', 7], [' Mayor', 7], ['guion', 10], [' de los Vientos', 2], [' Silente', 2], [' del Confín', 2], [' del Alba', 2]]);
  if (suf === 'roman') return `${base} ${rng.pick(ROMAN)}`;
  if (suf === 'guion') return `${base}-${makeWord(rng, 1, 1)}`;
  return base + suf;
}

/* ================================================================== */
/*  Física aproximada                                                   */
/* ================================================================== */

// r: radio (km, muestreo logarítmico), d: densidad (g/cm³), t: °C, dia: horas, hab: habitabilidad base
const PHYS = {
  rocoso:           { r: [180, 13000],    d: [3.4, 6.0],   t: [-90, 140],   dia: [10, 90],  hab: 15, comp: 'Silicatos y hierro' },
  desertico:        { r: [2000, 11000],   d: [3.8, 5.6],   t: [15, 85],     dia: [12, 60],  hab: 35, comp: 'Silicatos y óxidos de hierro' },
  oceanico:         { r: [3500, 16000],   d: [2.4, 4.6],   t: [2, 34],      dia: [14, 40],  hab: 70, comp: 'Agua sobre un manto de roca' },
  archipielago:     { r: [4000, 12000],   d: [4.0, 5.8],   t: [18, 32],     dia: [16, 36],  hab: 85, comp: 'Roca volcánica y agua' },
  continental:      { r: [4500, 11000],   d: [4.4, 5.8],   t: [4, 24],      dia: [18, 40],  hab: 92, comp: 'Silicatos, agua y suelo vivo' },
  vergel:           { r: [4500, 11000],   d: [4.4, 5.8],   t: [8, 26],      dia: [18, 40],  hab: 95, comp: 'Silicatos, agua y suelo vivo' },
  tundra:           { r: [3000, 10000],   d: [4.0, 5.6],   t: [-45, 4],     dia: [14, 50],  hab: 45, comp: 'Silicatos y permafrost' },
  pantanoso:        { r: [4000, 11000],   d: [4.0, 5.6],   t: [16, 40],     dia: [16, 40],  hab: 60, comp: 'Silicatos, agua y turba' },
  volcanico:        { r: [1500, 13000],   d: [4.5, 8.0],   t: [180, 520],   dia: [8, 70],   hab: 3,  comp: 'Basalto y azufre' },
  magma:            { r: [2500, 14000],   d: [4.0, 6.5],   t: [900, 2000],  dia: [10, 80],  hab: 0,  comp: 'Silicatos fundidos' },
  invernadero:      { r: [4000, 11000],   d: [4.5, 5.6],   t: [380, 480],   dia: [200, 3000], hab: 1, comp: 'Basalto bajo nubes de ácido sulfúrico' },
  metano:           { r: [1800, 7000],    d: [1.6, 2.4],   t: [-185, -160], dia: [20, 400], hab: 6,  comp: 'Hielo de agua e hidrocarburos' },
  helado:           { r: [200, 9000],     d: [1.4, 2.6],   t: [-220, -60],  dia: [10, 80],  hab: 8,  comp: 'Hielo de agua sobre un océano oculto' },
  gaseoso:          { r: [35000, 95000],  d: [0.6, 1.6],   t: [-180, -90],  dia: [8, 16],   hab: 0,  comp: 'Hidrógeno y helio' },
  jupiter_caliente: { r: [55000, 150000], d: [0.2, 0.9],   t: [900, 2200],  dia: [20, 120], hab: 0,  comp: 'Hidrógeno con nubes de silicatos' },
  gigante_helado:   { r: [16000, 34000],  d: [1.1, 1.7],   t: [-220, -190], dia: [13, 20],  hab: 0,  comp: 'Agua, amoníaco y metano' },
  mini_neptuno:     { r: [9000, 22000],   d: [0.8, 2.5],   t: [-150, 60],   dia: [10, 30],  hab: 2,  comp: 'Roca bajo una envoltura de hidrógeno' },
  hierro:           { r: [250, 7000],     d: [7.2, 9.5],   t: [-50, 250],   dia: [6, 60],   hab: 4,  comp: 'Hierro y níquel' },
  oro:              { r: [600, 4000],     d: [12, 17],     t: [50, 400],    dia: [6, 60],   hab: 1,  comp: 'Oro nativo con plata' },
  cobre:            { r: [800, 6000],     d: [7.5, 8.9],   t: [-20, 200],   dia: [6, 60],   hab: 5,  comp: 'Cobre y malaquita' },
  diamante:         { r: [3000, 12000],   d: [3.2, 3.6],   t: [-150, 300],  dia: [10, 70],  hab: 1,  comp: 'Carbono: grafito y diamante' },
  obsidiana:        { r: [1500, 8000],    d: [2.4, 2.7],   t: [50, 400],    dia: [8, 70],   hab: 1,  comp: 'Vidrio volcánico' },
  sal:              { r: [1500, 8000],    d: [2.1, 2.3],   t: [0, 60],      dia: [10, 60],  hab: 10, comp: 'Halita y yeso' },
  azufre:           { r: [1200, 5000],    d: [1.9, 2.2],   t: [-150, 120],  dia: [10, 60],  hab: 1,  comp: 'Azufre y sulfatos' },
  malaquita:        { r: [1500, 7000],    d: [3.6, 4.0],   t: [-40, 30],    dia: [10, 60],  hab: 8,  comp: 'Malaquita y carbonatos de cobre' },
  ambar:            { r: [1000, 5000],    d: [1.0, 1.1],   t: [-20, 40],    dia: [10, 60],  hab: 12, comp: 'Resina fósil' },
  amatista:         { r: [900, 7000],     d: [2.6, 2.7],   t: [-80, 40],    dia: [10, 60],  hab: 4,  comp: 'Cuarzo con trazas de hierro' },
  opalo:            { r: [900, 6000],     d: [1.9, 2.2],   t: [-60, 40],    dia: [10, 60],  hab: 6,  comp: 'Sílice hidratada' },
  bismuto:          { r: [600, 4000],     d: [9.5, 9.8],   t: [-60, 180],   dia: [6, 60],   hab: 1,  comp: 'Bismuto nativo oxidado' },
  marmol:           { r: [1200, 8000],    d: [2.6, 2.9],   t: [-20, 120],   dia: [10, 60],  hab: 14, comp: 'Calcita recristalizada' },
  mercurio:         { r: [500, 3500],     d: [13.2, 13.6], t: [-30, 180],   dia: [6, 40],   hab: 0,  comp: 'Mercurio líquido' },
  ciudad:           { r: [2500, 9000],    d: [4.2, 5.8],   t: [6, 28],      dia: [18, 32],  hab: 88, comp: 'Roca, acero y hormigón' },
};

const ATMOS = {
  rocoso: ['tenue de dióxido de carbono', 'casi inexistente', 'fina de argón'],
  desertico: ['seca de nitrógeno y polvo', 'de dióxido de carbono con tormentas de arena', 'fina y anaranjada'],
  oceanico: ['húmeda de nitrógeno y oxígeno', 'densa y nubosa', 'de vapor de agua y nitrógeno'],
  archipielago: ['cálida y húmeda, respirable', 'de nitrógeno y oxígeno, salada', 'tropical y limpia'],
  continental: ['de nitrógeno y oxígeno, respirable', 'templada, con estaciones marcadas', 'limpia y rica en oxígeno'],
  vergel: ['de nitrógeno y oxígeno, respirable', 'templada y húmeda, casi respirable', 'rica en oxígeno'],
  tundra: ['fría y seca, respirable con abrigo', 'de nitrógeno con poco oxígeno', 'limpia y cortante'],
  pantanoso: ['espesa, húmeda y rica en metano', 'de nitrógeno, vapor y esporas', 'cálida y cargada de electricidad'],
  volcanico: ['de azufre y ceniza', 'tóxica de dióxido de azufre', 'densa y ardiente'],
  magma: ['de vapor de roca y sodio', 'incandescente, de silicatos vaporizados', 'tenue y abrasadora'],
  invernadero: ['aplastante de dióxido de carbono', 'de CO₂ con nubes de ácido sulfúrico', 'densa y abrasadora'],
  metano: ['espesa de nitrógeno con bruma naranja', 'de nitrógeno y metano', 'brumosa, de hidrocarburos'],
  helado: ['tenue de nitrógeno', 'de metano helado', 'casi inexistente'],
  gaseoso: ['de hidrógeno y helio', 'de hidrógeno, helio y metano', 'de hidrógeno con nubes de amoníaco'],
  jupiter_caliente: ['de hidrógeno con nubes de silicatos', 'abrasadora, con vapor de hierro', 'de hidrógeno y sodio ionizado'],
  gigante_helado: ['de hidrógeno, helio y metano', 'fría, con nubes de metano', 'de hidrógeno y hielos volátiles'],
  mini_neptuno: ['espesa de hidrógeno y vapor de agua', 'brumosa de hidrógeno y helio', 'de hidrógeno con neblina de hidrocarburos'],
  hierro: ['casi inexistente, con polvo metálico', 'inexistente', 'tenue de argón'],
  oro: ['inexistente', 'casi inexistente', 'tenue y seca'],
  cobre: ['tenue, con trazas de vapor de agua', 'fina de dióxido de carbono', 'casi inexistente'],
  diamante: ['de monóxido de carbono y metano', 'tenue de carbono', 'casi inexistente'],
  obsidiana: ['tenue y seca', 'casi inexistente', 'fina de azufre'],
  sal: ['seca, con brisas salinas', 'fina y luminosa', 'tenue de nitrógeno'],
  azufre: ['de dióxido de azufre en penachos', 'tenue y sulfurosa', 'casi inexistente'],
  malaquita: ['tenue de dióxido de carbono y vapor', 'fina y fría', 'casi inexistente'],
  ambar: ['densa y resinosa, con olor a pino', 'cálida y dorada', 'fina y perfumada'],
  amatista: ['tenue de nitrógeno', 'fina, con polvo de cuarzo', 'casi inexistente'],
  opalo: ['fina, de vapor de agua', 'tenue y nacarada', 'casi inexistente'],
  bismuto: ['tenue de argón', 'casi inexistente', 'inexistente'],
  marmol: ['fina de dióxido de carbono', 'tenue y limpia', 'seca y luminosa'],
  mercurio: ['de vapor metálico, venenosa', 'tenue y plateada', 'casi inexistente'],
  ciudad: ['regulada, respirable', 'filtrada barrio a barrio', 'artificial, con un leve olor a lluvia'],
};

function gravityLabel(g) {
  if (g < 0.12) return 'Casi ingrávido';
  if (g < 0.45) return 'Ligera';
  if (g < 0.8) return 'Suave';
  if (g < 1.25) return 'Terrestre';
  if (g < 2) return 'Intensa';
  if (g < 3.2) return 'Aplastante';
  return 'Extrema';
}

/* ================================================================== */
/*  Nombres                                                             */
/* ================================================================== */
// Copia de lore/nombres.js, el generador de nombres de toda la nave (el porqué de cada regla está en lore/07-nombres.md).
const NOMBRES = (() => {
const VOCAL = [...'aaaaeeeiiooou'], DIPTONGO = ['ia', 'ia', 'io', 'ei', 'au', 'ae'];
const SUAVE = [...'llllrrrrnnnmmddddttvvvszzbfpk'];
const ABRE = ['br', 'dr', 'tr', 'gr', 'gl', 'fl', 'cr'];
const UNE = ['nd', 'nd', 'rn', 'rv', 'lv', 'ld', 'rd', 'st', 'nt', 'rt', 'sm', 'rm', 'lm', 'mb', 'nv', 'dr', 'br', 'tr', 'x'];
const FINAL = ['', '', '', '', '', '', '', 'n', 'n', 'r', 'r', 's', 'l', 'l'];
const TILDE = { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú' };
const RESERVA = ['Zorela', 'Navela', 'Tornal', 'Ondira', 'Mirolda', 'Sovela', 'Darnel', 'Ruvena'];

/** Cuatro primeras letras de los mundos de la Hoja Conocida: ningún nombre generado empieza así. */
const RESERVADAS = 'malk izar thal nixa aure bras geli umbr verd carm ceni lume opal duna lira anfi albo veli viol resc cand fond abis cali vigi apsi briz corc fich nive esca crit pifi pabi'.split(' ');

// Trozos que no puede llevar un nombre, escritos como suenan: sin haches, b por v, s por z y ce/ci, k por c y qu, j por ge/gi.
const TROZOS = (
  'put mierd kag kak kul koj kono kona koni jod foll foia poll poia choch chup chumi chich pij pich pito nabo rabo teta teto tetu tetam ojet anal anus sex porn orgas orgi semen esperm pene penis falo bulb klitor peson berga fursi sorr perr guarr marran serd gorrin puerk kochin pedo peda peder meada mead meon mear pipi moko bomit nause diarr pustul sarna sobak baban gargaj eskup letrin orin bragas ladill piojo garrapat kukarach ratas gusan asko nalg kapad kastr bukak mastur korr kornu retret basur '
  + 'idiot imbesil tonto tonta bobo boba subnor retras mongol tarad mamon mamad mamel mamell kabro kapull marik jilip gilip negr sudak moro jitan gitan panchi charneg polak gabach estup kretin bastard bruja paleto kateto feo fea gorda gordo enano enana koger golf goli burr borrik asno besti dement '
  + 'merd kollon fotr fotu fotim titol tita pix figa faba parrus kard bagas meuk marfant gosa truj pork tanok babau totxo xona xoxo xup xarneg xin mamella mugr natja natges kabron ruka sapastr kaka pudent lladr brut putx fetor femer sodom '
  + 'fuk faku kunt bibrad kok nig fag rape slut krap puss dumb boob biatch '
  + 'muert mort matan matar matad sangr asesin suisid suiki kadab tumb funer kanser kanker sida ebola kobid pest plaga kolera lepr tumor abort abus akos agoni gerr bomba terror tortur odi esklab koka eroin porr farlop opio drog nasi arian itler gestap fasis frank gulag stalin satan diabl demon malar tifus rabi luto ataud mori pena krimen karsel lapid trombo emboli'
).trim().split(/\s+/);

// Palabras corrientes que no le harían un favor a un planeta.
const VETADOS = new Set((
  'liada liado liadas liados trola trolas trole troles lerda lerdas lerdo lerdos flato flatos fetal fetos fetus fetar ebria ebrias ebrio ebrios doler dolor letal fatal temer temor temen temes temido necia necias necio malas malos males rapar rapan rapas rapen robar roban robas robes robos ladra ladran ladras ladre ladro ladrado '
  + 'padre padres madre madres mozos mozas podre vicio vicios vicia vician viciar viril viral virus senes venal vendo vende venden vender vendes miasma miasmas mofar mofan mofen mofes miada miadas miado miados miara miare miaron dandi dandis lamer lamen lames lamerte pelma pelmas peludo sucia sucias sucio sucios sudan sudas sudor zafia zafias zafio zombi zombis '
  + 'trapo trapos venas vilos viles tedio tedios gripe gripes gripal fobia fobias lipoma edema enema glioma gliosa asmas asmar paria parias mafia mafias mulato kurda kurdo zamba zambas zambo zambos india indias indio indios indiana indiano romana romano rumano siria sirias sirio tibia toser tosen tosan toces biliar miope mentir sorda sordo taxis motel trauma traumas traumada sobra sobras sobar soban larva larvas larval '
  + 'nabal nabas tarta tortada revenda restara minio minar bidete lavabo velorio fosas fosan diana dianas marido maridos novia novias novio novios suegra lavar lavan lavado lavada tomba tombal venoma dropo favela fanta sapos sapor resal banda bando ostia ostias copia copias gratis porte postal dental dentar dentado dardo bedel erial arial tasador sudario penal'
).split(' '));

const llano = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const oido = (s) => llano(s).replace(/ch/g, '1').replace(/[^a-z1]|h/g, '').replace(/1/g, 'ch')
  .replace(/qu(?=[ei])/g, 'k').replace(/c(?=[ei])|z/g, 's').replace(/c(?!h)/g, 'k').replace(/g(?=[ei])/g, 'j').replace(/gu(?=[ei])/g, 'g')
  .replace(/v/g, 'b').replace(/y/g, 'i').replace(/([^lr])\1+/g, '$1');
const RESERVADAS_OIDAS = RESERVADAS.map(oido);
const ENLACE = new Set('de del la el los las alfa beta gamma delta epsilon zeta eta theta iota kappa lambda sigma tau omicron faro velo'.split(' '));
const ROMANO = /^[ivx]+$/;
const TARTAMUDEO = /([^aeiou])[aeiou]+\1/;
// Grupos que no se dicen a la primera en español.
const RARO = /[^c]h|y(?![aeiou])|[aeiou]{3}|([^lr])\1|[^aeiou]{2}[^aeioulr]|[^aeiou]{2}$|[^aeiounrslzdx]$|^[^aeiou](?=[^aeiou])(?!(?<=[bcdfgkpt])[lr]|(?<=c)h|(?<=l)l)/;

function nombreValido(nombre) {
  if (!nombre || /[çwü]/i.test(nombre)) return false;
  const piezas = llano(nombre).split(/[ -]/).filter((p) => p && !ENLACE.has(p) && !ROMANO.test(p) && !/^\d+$/.test(p));
  if (!piezas.length || (piezas.join('').match(/[kx]/g) || []).length > 1) return false;
  return piezas.every((p) => {
    const o = oido(p);
    return p !== 'nix' && !RESERVADAS_OIDAS.some((r) => o.startsWith(r)) && !VETADOS.has(p) && !RARO.test(p) && !TROZOS.some((t) => o.includes(t));
  });
}

function makeWord(rng, minSyl = 2, maxSyl = 3) {
  for (let intento = 0; intento < 40; intento++) {
    const n = rng.int(minSyl, maxSyl), grupo = rng.int(0, n + 1), dip = rng.int(0, n * 2), s = [];
    for (let i = 0; i < n; i++) {
      const vocalica = i === 0 && rng.chance(0.15);
      s.push((vocalica ? '' : rng.pick(i === grupo ? (i ? UNE : ABRE) : SUAVE)) + rng.pick(i === dip && !vocalica ? DIPTONGO : VOCAL));
    }
    if (n > 2 && rng.chance(0.15)) s[n - 3] = s[n - 3].replace(/[aeo]|[iu]$/, (v) => TILDE[v]);
    const w = (s.join('') + rng.pick(FINAL)).replace(/z(?=[eiéí])/g, 'c');
    if (w.length > 9 || w.length < (maxSyl > 1 ? 5 : 2)) continue;
    if (TARTAMUDEO.test(llano(w)) || /(au|ei|ae)[nrsl]?$|u$|itis$|osis$|emia$/.test(llano(w))) continue;   // ni tartamudeos, ni finales en «-au» o en «-u», ni nombres de enfermedad
    if (nombreValido(w)) return w.charAt(0).toUpperCase() + w.slice(1);
  }
  return rng.pick(RESERVA);
}

const SUFIJOS = [' Mayor', ' Menor', ' Prima', ' Austral', ' Boreal', ' del Alba', ' de los Vientos', ' Silente', ' del Confín'];
const ROMANOS = ['II', 'III', 'IV', 'V', 'VI', 'VII', 'IX'];

/** Cinco de cada diez, la palabra sola; tres, con apellido; dos, con número. Los epítetos del tipo de mundo son opcionales. */
function nombrePlaneta(rng, epitetos) {
  const base = makeWord(rng, 2, 3), d = rng.int(1, 10);
  if (d <= 5) return base;
  if (d <= 7) return `${base} ${rng.pick(ROMANOS)}`;
  return epitetos?.length && rng.chance(0.6) ? `${base} ${rng.pick(epitetos)}` : base + rng.pick(SUFIJOS);
}

const nombreLuna = (rng) => makeWord(rng, 2, 2);
return { makeWord, nombrePlaneta, nombreLuna };
})();

// Cada nombre sale del que daba la versión anterior: así cada semilla gasta el mismo azar y da el mismo planeta, y se llama igual que en la nave.
/** Palabra inventada que se dice a la primera. rng: el de makeRng. */
export const makeWord = (rng, min = 2, max = 3) => NOMBRES.makeWord(makeRng(palabraVieja(rng, min, max), 'palabra'), min, max);
const nombraPlaneta = (rng) => NOMBRES.nombrePlaneta(makeRng(planetaViejo(rng), 'nombre'));
const nombraLuna = (rng, planeta, i) => NOMBRES.nombreLuna(makeRng(rng.chance(0.5) ? palabraVieja(rng, 2, 2) : `${planeta} ${i}`, 'luna'));

/* ================================================================== */
/*  Textos de la ficha                                                  */
/* ================================================================== */
// Hechos y tono: lore/04-civilizaciones-y-eras.md y lore/08-estilo.md. Un dato antes que un adjetivo, sin sustos y el chiste al final.
// Lo que va {entre llaves} lo rellena redacta(). {lugar} puede empezar por «el»: fill() lo contrae detrás de «de» y de «a».

const NAVES = ['La Sobremesa', 'El Ovillo', 'La Regadera', 'El Quinto Pino', 'La Tostadora', 'El Paraguas', 'La Lupa', 'El Cuaderno Azul', 'La Merienda', 'El Domingo', 'La Siesta', 'El Botijo', 'La Mecedora', 'El Dedal', 'La Percha', 'El Rodeo', 'La Posdata', 'El Despiste'];

/** Cómo llegó al mapa. */
const ORIGEN = [
  'Lo apuntó la sonda Lirio en el ciclo {ciclo}, y su ficha empieza por cómo era la luz.',
  'En el ciclo {ciclo}, la sonda Lirio abrió aquí sus seis paneles y tardó tres días en volver a cerrarlos.',
  'La sonda Paciencia le tomó la temperatura en el ciclo {ciclo}. Once veces, por si acaso.',
  'La ficha es de Paciencia, ciclo {ciclo}: cuatro páginas de medidas y una sola opinión, «precioso».',
  'Farolillo, la sonda más pequeña, pasó en el ciclo {ciclo} por el lado de la noche con la bombilla encendida.',
  'Lo encontró Farolillo en el ciclo {ciclo}. En la foto salen el planeta y, en una esquina, su propia lucecita.',
  'La sonda Vigía-3 lo observó cuarenta días en el ciclo {ciclo} y resumió: «Es un planeta. Precioso.»',
  'La ficha es de Vigía-3, ciclo {ciclo}, y no contiene ninguna broma.',
  'La sonda Marea Lenta llegó en el ciclo {ciclo}, escuchó un rato y se fue sin hacer ruido.',
  'Según Marea Lenta, que pasó en el ciclo {ciclo}, lo mejor de este sitio es que todo tarda.',
  'Cometa Azul lo cruzó tan deprisa en el ciclo {ciclo} que la foto salió movida. Lo de «precioso» se lee bien.',
  'La sonda Cometa Azul llegó en el ciclo {ciclo}, antes de que nadie hubiera preguntado por él.',
  'La sonda Grulla repartió su hoja del Atlas en el ciclo {ciclo}, y todavía se nota por dónde iba doblada.',
  'Grulla apareció por aquí en el ciclo {ciclo} al desdoblarse. Iba a otro sitio, pero se quedó a verlo.',
  'La sonda Errante lo descubrió en el ciclo {ciclo} buscando otra cosa, como pasa con las mejores cosas.',
  'Errante lo ha descubierto tres veces, la primera en el ciclo {ciclo}. Las tres le pareció precioso.',
  'La ficha es de Duermevela, ciclo {ciclo}, así que hubo que venir a comprobar que existía.',
  'La sonda Duermevela lo apuntó en el ciclo {ciclo} entre dos cabezadas, y acertó hasta en el color.',
  'La sonda Linterna vino en el ciclo {ciclo} a ver qué tenía dentro. Se fue contenta y sin dar explicaciones.',
  'En el ciclo {ciclo}, Linterna lo alumbró de polo a polo y dejó escrito que faltaba por mirar debajo.',
  'La sonda Nana pasó por aquí en el ciclo {ciclo}. La radio todavía pilla a veces un trozo de su canción.',
  'Nana le cantó una órbita entera en el ciclo {ciclo}, y en la ficha pone que el planeta no se quejó.',
  'La sonda Polilla lo vio brillar desde dos sistemas más allá, y en el ciclo {ciclo} ya estaba dando vueltas alrededor.',
  'La ficha es de Polilla, ciclo {ciclo}, y habla sobre todo de la estrella.',
  'La sonda Sextante comprobó su posición en el ciclo {ciclo} y la dio por buena a la primera, que no es poco.',
  'En el ciclo {ciclo}, Sextante lo encontró a un palmo de donde ponía el mapa. Movió el mapa.',
  'En el Atlas lleva un círculo a lápiz y una nota al margen: «volver con calma».',
  'Su hoja del Atlas llevaba {doblada} ciclos sin desdoblarse. La abrimos buscando otra.',
  'En el margen de su panel hay dos letras distintas: una dice «bonito» y la otra, «muy bonito».',
  'Su nota del Atlas está escrita con la letra que pone lunas en lugar de puntos sobre las íes.',
  'Está en un panel del Atlas donde alguien apoyó una taza. El cerco le hace de órbita.',
  'Lo dibujaron dos veces en la misma hoja del Atlas, de frente y de perfil, como en los carnés.',
  'Venía en un mapa doblado dentro de una caja de juego de segunda mano, entre dos reglamentos.',
  'Apareció en el radar un martes cualquiera, mientras en el puente sonaba algo tranquilo.',
  'Su señal llegó antes que su luz: un pulso suave cada {pulso} segundos.',
  'Nadie recuerda quién le puso el nombre, pero MALK-OS no deja que se lo cambien.',
  'MALK-OS lo tenía apuntado desde el principio y esperaba a que alguien preguntara.',
  'Ada lo encontró en una ficha mal archivada, entre «nebulosas» y «natillas».',
  'Vega siguió una línea del mapa que resultó ser un doblez. El planeta estaba dentro.',
  'Tuerca lo vio por el ventanal, dijo «hmpf» y lo apuntó él mismo en la carta.',
  'Sputnik señaló el ventanal con la pata, y allí estaba. Luego se lavó la pata.',
  'Lo vimos de paso, a la salida de un salto, y hubo que dar la vuelta.',
  '{nave} nos pasó las coordenadas en el ciclo {reciente}, con una nota: «no se lo digáis a todo el mundo».',
  'Lo recomendó {nave} por radio en el ciclo {reciente}. Solo dijo: «Vosotros id».',
];

/** Qué se ve. Por variante o, en los mundos de un solo material, para todo el tipo. */
const RETRATO = {
  rocoso: {
    lunar: [
      'Los mares oscuros son lava antigua que se enfrió en silencio; los rayos claros, golpes recientes. «Recientes» son cien millones de años.',
      'No hay aire que borre nada: una pisada dura aquí más que la bota.',
    ],
    mercurio: [
      'Hay cráteres dentro de cráteres dentro de cráteres, y ninguno se ha borrado nunca.',
      'Tiene más cráteres que nombres de cráter. El último de la lista se llama «otro».',
    ],
    placas: [
      'Su corteza está rota en placas que crujen al amanecer, cuando el frío cede.',
      'Desde arriba parece una vajilla pegada con paciencia. Las juntas tienen kilómetros de hondo.',
    ],
    bicolor: [
      'Una mitad es clara como la ceniza y la otra, oscura como el café, y nadie sabe por qué.',
      'La frontera entre el lado claro y el oscuro es tan limpia que se puede tener un pie en cada uno.',
    ],
    montanoso: [
      'Cordilleras sin nieve ni lluvia, afiladas como el primer día, porque aquí nada las desgasta.',
      'Las cumbres pasan de los diez kilómetros. Lo único que sube por ellas es la luz de la mañana.',
    ],
    erosionado: [
      'Por estos valles corrió agua una vez. Ya no se acuerda nadie, salvo las piedras.',
      'Los cauces secos siguen bajando hacia un mar que ya no está. Quedan cantos rodados perfectos para hacer la rana, y ninguna orilla.',
    ],
  },
  desertico: {
    marciano: [
      'Un cañón más largo que un continente parte el óxido en dos, y los volcanes asoman por encima del polvo.',
      'El polvo es tan fino que los atardeceres salen azules. El resto del día, todo es del color de un ladrillo.',
    ],
    dunas: [
      'Las dunas cambian de sitio cada noche, y el viento no termina nunca de contar lo que sabe.',
      'Una duna normal mide aquí lo que una torre de treinta pisos y camina un metro al año, siempre hacia el mismo lado.',
    ],
    mesas: [
      'Cada estrato es un millón de años; las mesetas son estanterías llenas de tiempo.',
      'Todas las mesetas acaban a la misma altura, como si alguien hubiera pasado una regla y se hubiera llevado lo demás.',
    ],
    palido: [
      'Un desierto casi blanco, tan luminoso que la cabina se atenúa sola al acercarse.',
      'La arena es de yeso, blanca y fresca aunque pegue el sol. Se puede andar descalzo.',
    ],
    negro: [
      'Arena volcánica negra, con vetas de óxido que parecen brasas apagadas.',
      'La arena negra guarda el calor hasta bien entrada la noche. Sputnik preguntaría por el alquiler.',
    ],
    oasis: [
      'Alrededor de cada mar pequeño crece un anillo verde, y entre uno y otro hay días de camino.',
      'Desde la órbita, los oasis parecen botones cosidos a una manta de color arena.',
    ],
  },
  oceanico: {
    global: [
      'No hay orillas: solo horizonte, y alguna cima solitaria que asoma para tomar aire.',
      'Una ola puede dar la vuelta entera sin tropezar con nada. Las hay que van ya por la tercera.',
    ],
    plancton: [
      'El plancton florece en remolinos de miles de kilómetros y tiñe el mar como una acuarela.',
      'De noche el agua se enciende donde algo la mueve, así que todo lo que nada va firmando el camino.',
    ],
    tormentoso: [
      'Sus huracanes tienen nombre propio y llevan siglos dando vueltas sin prisa.',
      'Hay siempre cuatro o cinco huracanes a la vez. Se conocen, y procuran no coincidir.',
    ],
    banquisa: [
      'La mitad del año el mar se cierra en placas de hielo que se saludan al chocar.',
      'El hielo avanza en invierno y en verano lo devuelve todo, salvo algún iceberg que se ha aficionado a viajar.',
    ],
  },
  archipielago: {
    volcanico: [
      'Miles de islas volcánicas, cada una con su playa negra y su nube particular.',
      'Cada pocos años sale una isla nueva. Los mapas llevan un hueco al final, por si acaso.',
    ],
    atolones: [
      'Atolones y lagunas turquesa hasta donde alcanza la vista. El fondo se ve desde la órbita.',
      'Los atolones son volcanes que se hundieron despacio mientras el coral iba subiendo. Quedó la corona.',
    ],
    laberinto: [
      'Los canales se cruzan sin plan alguno: perderse aquí es parte del viaje.',
      'Entre dos islas cualesquiera hay al menos seis caminos por agua, y ninguno es recto.',
    ],
  },
  continental: {
    templado: [
      'Selvas, desiertos, praderas y glaciares conviven en un mismo planeta, como un atlas abierto.',
      'Se puede desayunar en la nieve, comer en la selva y ver ponerse el sol en un desierto, todo en el mismo vuelo.',
    ],
    pangea: [
      'Un único supercontinente: verde en las costas, y en el centro un desierto que no conoce el mar.',
      'Toda la tierra está junta en un lado y todo el mar en el otro, como una habitación a medio ordenar.',
    ],
    tectonico: [
      'Las cordilleras dibujan los bordes de las placas, como costuras de una colcha.',
      'Los continentes se separan dos dedos al año. Ninguno tiene prisa por llegar.',
    ],
    sabana: [
      'Hierba dorada hasta el horizonte y tardes que duran lo que uno quiera.',
      'Hay un árbol cada dos kilómetros y, debajo de cada uno, sombra para todo el que venga.',
    ],
  },
  vergel: {
    selva: [
      'La selva lo cubre casi todo, y los ríos son la única forma de orientarse.',
      'Las copas se tocan de costa a costa: en teoría se podría cruzar un continente sin bajar al suelo.',
    ],
    lagos: [
      'Tiene más lagos que nombres; los mapas se rinden y ponen números.',
      'La niebla del amanecer tapa los mil lagos y luego los va devolviendo uno a uno.',
    ],
    floral: [
      'Florece por continentes, y el planeta cambia de color según la estación.',
      'Cuando florece el norte descansa el sur, y a mitad de año se cambian el turno.',
    ],
  },
  tundra: {
    lagos: [
      'Lagos helados como espejos, y un sol que nunca sube del todo.',
      'El hielo de los lagos canta al partirse: una nota larga que baja hasta que se acaba el lago.',
    ],
    glaciar: [
      'Los glaciares avanzan un palmo al día, con toda la calma del mundo.',
      'Los glaciares bajan cargados de piedras de muy lejos y las dejan en fila al llegar, como quien vacía los bolsillos.',
    ],
    estepa: [
      'Hierba rala, viento constante y una luz dorada que dura horas en cada atardecer.',
      'El verano dura tres semanas, y en esas tres semanas florece todo a la vez.',
    ],
  },
  pantanoso: {
    cienaga: [
      'Agua oscura, juncos y un zumbido de vida que no cesa ni de noche.',
      'En medio planeta el agua no pasa de la rodilla. En la otra mitad, nadie lo ha comprobado.',
    ],
    manglar: [
      'Ríos lentos que se dividen y vuelven a juntarse, como si dudaran del camino.',
      'Los manglares andan: echan raíces hacia el mar y en un siglo han movido la costa.',
    ],
    niebla: [
      'La niebla no se levanta nunca. Si vive alguien debajo, no debe de saber que existen las estrellas.',
      'La niebla no se levanta nunca, así que aquí las distancias se miden de oído.',
    ],
  },
  volcanico: {
    calderas: [
      'Volcanes tan anchos que desde la cima no se ve la ladera, solo más volcán.',
      'Cada caldera tiene dentro otra más joven, y en la última todavía se mueve algo naranja.',
    ],
    coladas: [
      'Ríos de lava trazan su superficie como venas encendidas bajo una costra negra.',
      'La lava baja a paso de paseo. Se puede ir delante sin correr, pero no conviene pararse a atarse los cordones.',
    ],
    grietas: [
      'El suelo se abre en grietas ardientes que se ven a simple vista desde la órbita.',
      'De noche las grietas alumbran desde abajo, y se lee sin forzar la vista.',
    ],
    ceniza: [
      'Nieva ceniza, despacio y sin ruido, sobre un paisaje que parece dibujado a lápiz.',
      'Todo lo que se deja quieto una semana amanece gris. Pulcro ha pedido que no bajemos.',
    ],
  },
  magma: {
    oceano: [
      'Un océano de roca fundida cubre el planeta entero; de noche es una brasa suspendida en el vacío.',
      'Todavía no ha decidido dónde van los continentes. Cada semana prueba con uno y lo vuelve a fundir.',
    ],
    placas: [
      'Placas de costra negra flotan a la deriva, se rompen y se vuelven a soldar.',
      'Las placas se encuentran despacio, una pasa por debajo de la otra y al rato ya es mar otra vez.',
    ],
    hemisferio: [
      'Medio planeta es piedra y el otro medio, fuego. La frontera entre los dos no para quieta.',
      'En un lado se podría patinar y en el otro se funde el cobre. La temperatura media sale muy razonable.',
    ],
  },
  invernadero: {
    acido: [
      'Lo envuelven nubes espesas de ácido; debajo, el suelo hierve en silencio.',
      'La lluvia es de ácido, pero hace tanto calor que se evapora antes de llegar abajo. Nunca ha mojado a nadie.',
    ],
    coral: [
      'Desde la órbita parece un caramelo de coral; abajo, la presión arrugaría un submarino.',
      'Las nubes altas van mucho más deprisa que el suelo. Nadie le ha explicado al suelo adónde van.',
    ],
    verdoso: [
      'Su cielo es verde pálido y huele a piscina, según el sensor más optimista de la nave.',
      'Con tanto cloro en el aire no queda una mota en todo el planeta. Pulcro lo tiene en favoritos.',
    ],
    violeta: [
      'Capas de nubes violetas resbalan unas sobre otras, y nadie ha visto nunca lo que hay debajo.',
      'Hay siete capas de nubes, y entre la tercera y la cuarta se está francamente bien.',
    ],
  },
  metano: {
    bruma: [
      'Una bruma naranja lo tapa todo; por encima flota un velo violeta finísimo.',
      'El aire es tan espeso y se pesa tan poco que se podría volar con dos bandejas bien agarradas.',
    ],
    lagos: [
      'Llueve metano despacio sobre lagos negros y quietos como el aceite.',
      'Las gotas de lluvia son gordas y caen a la velocidad de la nieve. Da tiempo a apartarse.',
    ],
    dunas: [
      'Dunas de hollín oscuro rodean el planeta como líneas de pentagrama.',
      'Las dunas son de algo parecido al poso del café y huelen a gasolinera.',
    ],
  },
  helado: {
    europa: [
      'Grietas rojizas cruzan el hielo de lado a lado; debajo hay un mar que nunca ha visto el sol.',
      'Debajo de la costra hay un mar tibio y a oscuras, como un baño con la luz apagada.',
    ],
    encelado: [
      'Del polo sur salen géiseres de hielo que llegan al espacio y se quedan ahí, brillando.',
      'Lo que sueltan los géiseres vuelve a caer en forma de nieve. Lleva nevando agua de mar desde antes de los mapas.',
    ],
    pluton: [
      'Una llanura clara de hielo de nitrógeno se mueve muy despacio, bajo capas de bruma azul.',
      'Tiene una llanura clara con forma de algo. Cada cual ve una cosa; Sputnik, un cojín.',
    ],
    triton: [
      'El casquete rosado se arruga como la piel de un melón y suelta penachos oscuros al amanecer.',
      'El hielo rosa es nitrógeno con un poco de metano. A lo que más se parece es a un helado de fresa visto de muy cerca.',
    ],
    ganimedes: [
      'Terrenos viejos y oscuros, surcos claros y cráteres que salpican hielo limpio.',
      'Cada golpe destapa el hielo limpio de debajo, como quien rasca un boleto.',
    ],
    glaciar: [
      'Hay grietas tan profundas que el eco tarda minutos en volver.',
      'El hielo es tan viejo que se ha vuelto azul. Las burbujas que lleva dentro son aire de otra época.',
    ],
  },
  ciudad: {
    dorada: [
      'De noche, las avenidas de luz dorada se siguen con el dedo desde la órbita.',
      'Las luces se encienden por barrios, de este a oeste, y cuando acaban ya toca apagar las primeras.',
    ],
    neon: [
      'Los letreros de neón se ven desde el espacio, y alguno parece que nos guiña.',
      'Hay un letrero de setenta kilómetros que pone «abierto». Lleva encendido desde que hay registros.',
    ],
    jardin: [
      'Entre barrio y barrio dejaron bosques y embalses, y prometieron no tocarlos nunca.',
      'Cada azotea tiene su huerto, y en verano el planeta entero huele a tomatera.',
    ],
    industrial: [
      'Una bruma cobriza cubre las fábricas; dicen que cada tarde regala el mejor atardecer del sector.',
      'Las fábricas paran todas a la misma hora para merendar, y durante veinte minutos se ven las estrellas.',
    ],
  },
  gaseoso: {
    joviano: [
      'Bandas crema y canela que se empujan unas a otras, y una tormenta más vieja que cualquier idioma.',
      'La gran mancha da una vuelta cada seis días. Las demás nubes la rodean con educación.',
    ],
    saturnal: [
      'Un gigante pálido y sereno, con las bandas tan suaves que hay que mirarlo dos veces para encontrarlas.',
      'Va todo en tonos crema y sin levantar la voz. MALK-OS lo usa para probar los monitores.',
    ],
    tormenta: [
      'Nubes de color pizarra revueltas hasta el fondo; el radar solo devuelve truenos.',
      'Cada tormenta se come a la de al lado, y al terminar el día vuelve a haber las mismas.',
    ],
    pastel: [
      'Colores de helado que se mezclan sin prisa y nunca llegan a ser uno solo.',
      'Las bandas van del melocotón al pistacho. Es mejor no mirarlo antes de cenar.',
    ],
    purpura: [
      'Púrpura en todas sus versiones. Se votó cuál era el más bonito y ganó por unanimidad: votaba uno.',
      'Es del color de las paredes de la nave. Al acercarse no se sabe dónde acaba la ventana.',
    ],
    esmeralda: [
      'Verde musgo y oro viejo, como la tapa de un libro encuadernado en piel.',
      'Verde y dorado de polo a polo. Ada dice que, si tuviera lomo, sabría en qué balda ponerlo.',
    ],
    carbon: [
      'Casi negro: se lo traga todo salvo unas vetas de brasa que asoman entre las nubes.',
      'Refleja menos luz que el carbón, y por eso casi todo el mundo pasa de largo sin verlo.',
    ],
  },
  gigante_helado: {
    neptuniano: [
      'Azul profundo, con cirros blancos que corren más que el sonido.',
      'Los cirros dan sombra sobre el azul de debajo, y por ahí se nota lo altos que van.',
    ],
    uraniano: [
      'Gira tumbado, como si se hubiera cansado de estar de pie hace mucho.',
      'Como gira tumbado, cada polo pasa medio año al sol y el otro medio esperando turno.',
    ],
    lavanda: [
      'Un gigante lavanda que huele a silencio, o eso dice la nariz electrónica de a bordo.',
      'Es del color exacto del traje de Sputnik. Él sostiene que el planeta le copia.',
    ],
    marino: [
      'Remolinos verde mar que se abren y se cierran como si respirasen.',
      'Es verde mar por arriba y, doscientos kilómetros más abajo, también. No hay playa.',
    ],
  },
  jupiter_caliente: {
    brasa: [
      'Su cara nocturna brilla de puro calor, con nubes negras flotando sobre la brasa.',
      'Está tan cerca de su estrella que hasta la noche alumbra. Nadie ha encontrado todavía las persianas.',
    ],
    zafiro: [
      'Azul precioso y engañoso: allí llueve vidrio, y llueve de lado.',
      'El azul no es de agua, es de vidrio molido. El paraguas no ayuda.',
    ],
    hinchado: [
      'El calor lo ha inflado como un globo; tiene el tamaño de un gigante y el peso de casi nada.',
      'Ha subido como un bizcocho. Si alguien abriera el horno de golpe, se vendría abajo.',
    ],
  },
  mini_neptuno: {
    crema: [
      'Una neblina color crema difumina el sol en un halo enorme.',
      'Es crema por fuera y, hasta donde llega el radar, también por dentro.',
    ],
    celeste: [
      'Demasiado grande para ser rocoso y demasiado pequeño para ser gigante: un mundo de brumas celestes.',
      'Es el tipo de planeta más corriente de la galaxia, y en casa no teníamos ninguno.',
    ],
    malva: [
      'Bruma malva de arriba abajo; el horizonte es solo una opinión.',
      'La bruma sube tanto que el planeta no tiene borde, solo un sitio donde deja de haber planeta.',
    ],
    agua: [
      'Un océano caliente bajo kilómetros de vapor. Entre uno y otro no hay raya: se va bajando y en algún momento ya es agua.',
      'Es una olla con la tapa puesta desde hace mil millones de años. Por lo que se oye, va a fuego lento.',
    ],
  },
  hierro: [
    'Un núcleo desnudo: lo que queda de un planeta que perdió su manto, todo hierro y níquel.',
    'Sus llanuras de metal oxidado tienen reflejos violetas a la luz de las estrellas.',
    'La brújula de la nave da vueltas al pasar. Errante decía que por fin alguien la entendía.',
    'Un martillazo se oiría en las antípodas. Tuerca ha preguntado si se puede probar.',
  ],
  oro: [
    'Un planeta de oro nativo, pulido por el viento de su estrella durante millones de años.',
    'Hay tanto oro que no vale nada. Por eso sigue aquí.',
    'Es demasiado blando para tener montañas altas: el oro se pliega en ondas suaves.',
    'Con el sol bajo, el reflejo pinta de amarillo el techo del puente durante media órbita.',
  ],
  cobre: [
    'Cobre rojizo, con una pátina verde allí donde alguna vez hubo agua.',
    'Sus llanuras pasan del rojo al turquesa según la humedad de cada estación.',
    'Parece una moneda vieja olvidada en el bolsillo de un abrigo.',
    'Conduce tan bien que una chispa en un polo se nota en el otro. Tuerca lo llama «el enchufe».',
  ],
  diamante: [
    'Un planeta de carbono: costras de grafito negro sobre un manto de diamante.',
    'Cuando el sol lo alcanza en el ángulo justo, el suelo se enciende en miles de destellos de colores.',
    'La presión de dentro ordenó el carbono en cristales del tamaño de montañas.',
    'Está hecho de lo mismo que la mina de un lápiz, pero con más paciencia.',
  ],
  obsidiana: [
    'Vidrio volcánico negro hasta donde alcanza la vista, con reflejos de aceite.',
    'Sus llanuras de obsidiana son tan lisas que reflejan las estrellas como un lago en calma.',
    'Cada grieta tiene filo. Se mira todo y no se toca nada.',
    'La lava se enfrió tan deprisa que no le dio tiempo a hacerse piedra. Se quedó en vidrio.',
  ],
  sal: [
    'Salares blancos partidos en hexágonos, y lagunas de salmuera de colores.',
    'El suelo cruje como azúcar y el horizonte se confunde con el cielo.',
    'El océano se evaporó sin prisa y dejó puesta la sal.',
    'Cuando llueve, el salar se cubre con un dedo de agua y se anda sobre el cielo.',
  ],
  azufre: [
    'Amarillo, naranja y blanco: un mundo de azufre salpicado de volcanes que sueltan penachos azules.',
    'Huele a cerilla recién encendida incluso a través del casco.',
    'Las mareas lo amasan sin descanso y lo mantienen hirviendo por dentro.',
    'Parece una pizza, y no es una opinión: Ada ha encontrado tres fichas que dicen lo mismo.',
  ],
  malaquita: [
    'Bandas de verde y negro, como una piedra pulida a escala de planeta.',
    'Sus colinas tienen vetas como las ondas de un estanque que llevara un millón de años quieto.',
    'Los anillos verdes se cuentan como los de un árbol. Pulcro va por el 40.112.',
    'Si se partiera por la mitad, saldrían dos mesitas para un salón muy elegante.',
  ],
  ambar: [
    'Resina fósil de polo a polo, con burbujas, hojas y sombras quietas dentro.',
    'La luz lo atraviesa y sale cálida por el otro lado, como una lámpara de miel.',
    'Dicen que en su interior hay bosques enteros con la tarde parada.',
    'Frotándolo con un jersey se le pegarían los papelitos. Haría falta un jersey grande.',
  ],
  amatista: [
    'Una geoda abierta del tamaño de un mundo, con prismas violetas de kilómetros de alto.',
    'De cerca es un bosque de cristales; de lejos, una uva luminosa colgada en la oscuridad.',
    'Cuando sale el sol, todo el horizonte se enciende en violeta a la vez.',
    'Es del color de las paredes de la nave, y a bordo se le tiene cariño por eso.',
  ],
  opalo: [
    'Esconde fuegos de todos los colores, que cambian según desde dónde se mire.',
    'Agua y sílice en capas finísimas: el planeta entero juega con la luz.',
    'Nadie se pone de acuerdo sobre su color, y todos tienen razón.',
    'En cada órbita es de otro color. El parte de Pulcro ocupa ya cuatro páginas.',
  ],
  bismuto: [
    'Escaleras de metal que nadie construyó, oxidadas en todos los colores del arcoíris.',
    'Sus cristales crecen en espirales cuadradas, como dibujados con regla.',
    'Parece la maqueta de una ciudad imposible, pero solo es bismuto enfriándose muy despacio.',
    'Hay escaleras que suben, escaleras que bajan y un rellano de ochenta kilómetros.',
  ],
  marmol: [
    'Mármol pulido por el viento, con vetas que recorren continentes enteros.',
    'Una escultura sin terminar: valles lisos, cantos suaves y ninguna firma.',
    'Las cuevas son tan blancas que las linternas sobran.',
    'Está frío en verano y frío en invierno, como la encimera de una abuela.',
  ],
  mercurio: [
    'Un océano de metal líquido sin orillas, tan brillante que refleja la nave entera.',
    'Las olas son lentas y pesadas, y cada una lleva dentro una copia del cielo.',
    'No hay suelo: solo un espejo que tiembla.',
    'Un ancla flotaría. Costó mucho explicárselo a Tuerca.',
  ],
};

const LUGARES = {
  rocoso: ['el fondo de un cañón', 'el cráter más viejo', 'un cráter polar', 'una llanura sin nombre', 'la sombra de un risco'],
  desertico: ['las dunas del ecuador', 'una meseta solitaria', 'un cauce seco', 'la sombra de un arco de piedra', 'el llano más quieto'],
  oceanico: ['la isla más pequeña', 'un islote redondo', 'un arrecife luminoso', 'una playa sin estrenar', 'una roca con vistas'],
  archipielago: ['una isla sin nombre', 'el atolón del sur', 'una laguna turquesa', 'la última isla', 'una cala orientada al sur'],
  continental: ['la gran cordillera', 'el delta del río más largo', 'el desierto central', 'un valle con niebla', 'una costa de acantilados'],
  vergel: ['un bosque de copas altas', 'la desembocadura del gran río', 'un valle con niebla', 'una pradera en cuesta', 'un claro del bosque'],
  tundra: ['la orilla de un lago helado', 'la llanura de los vientos', 'una colina de piedras apiladas', 'el borde del glaciar', 'un valle de musgo'],
  pantanoso: ['el manglar más viejo', 'una isla de juncos', 'la ciénaga mayor', 'un recodo del río', 'una pasarela de raíces'],
  volcanico: ['la ladera del volcán mayor', 'una isla de roca fría', 'una cueva de obsidiana', 'el cráter dormido', 'un campo de ceniza'],
  magma: ['la placa de costra más grande', 'la única orilla que no quema', 'el polo menos caliente', 'una isla de piedra negra'],
  invernadero: ['una meseta bajo la niebla', 'el polo de las tormentas', 'la ladera de un volcán tapado', 'un llano que no ve el sol'],
  metano: ['la orilla de un lago negro', 'las dunas de hollín', 'una costa de hielo', 'la desembocadura de un río de metano', 'una isla con bruma'],
  helado: ['el casquete norte', 'una grieta azul', 'una llanura recién nevada', 'el pie de un glaciar', 'la orilla de un lago de hielo'],
  gaseoso: ['la banda ecuatorial', 'el borde de la noche', 'las nubes más altas', 'el polo sur', 'un claro entre dos bandas'],
  jupiter_caliente: ['la cara nocturna', 'el borde del amanecer', 'las nubes de hierro', 'el lado de sombra', 'el polo menos caliente'],
  gigante_helado: ['el polo que mira al sol', 'las nubes más altas', 'la banda más clara', 'el borde de la noche', 'un remolino del sur'],
  mini_neptuno: ['la capa de bruma alta', 'el borde del día', 'un claro entre brumas', 'el polo sur', 'el lado de la noche'],
  hierro: ['un cráter de metal', 'la llanura oxidada', 'una cresta pulida', 'un valle imantado', 'el risco más alto'],
  oro: ['una ladera dorada', 'el valle de los reflejos', 'una veta oscura', 'una loma de pepitas', 'un hoyuelo del ecuador'],
  cobre: ['un campo de pátina', 'la meseta roja', 'un antiguo lecho de río', 'la costa turquesa', 'una loma bruñida'],
  diamante: ['un risco de diamante', 'la llanura de grafito', 'una grieta luminosa', 'el prisma mayor', 'un valle de esquirlas'],
  obsidiana: ['un espejo de obsidiana', 'el campo de láminas', 'una colada antigua', 'la orilla de vidrio', 'una burbuja abierta'],
  sal: ['la orilla de una laguna rosa', 'el salar del ecuador', 'un hexágono perfecto', 'una isla de sal', 'la llanura más blanca'],
  azufre: ['el volcán azul', 'la orilla de un lago de azufre', 'la escarcha blanca del polo', 'una ladera naranja', 'el cráter amarillo'],
  malaquita: ['una colina veteada', 'el círculo verde', 'una cueva pulida', 'la banda más oscura', 'un valle en espiral'],
  ambar: ['una burbuja muy antigua', 'el bosque detenido', 'la zona más clara', 'una hoja del tamaño de un lago', 'el lado que da al sol'],
  amatista: ['el prisma más alto', 'una geoda sin abrir', 'el valle violeta', 'una cueva de cristales', 'la punta más clara'],
  opalo: ['una veta de fuego verde', 'la llanura más lisa', 'un charco de colores', 'una loma que cambia de color', 'la grieta azul'],
  bismuto: ['la escalera mayor', 'una espiral cuadrada', 'la terraza azul', 'el último peldaño', 'un patio sin puertas'],
  marmol: ['una cantera tranquila', 'la veta más larga', 'una columna a medio tallar', 'el valle pulido', 'una cueva fresca'],
  mercurio: ['el centro del espejo', 'una ola inmóvil', 'la gota más grande', 'la orilla que no existe'],
  ciudad: ['la azotea más alta', 'el barrio de los relojes', 'una estación de metro sin nombre', 'el mercado de los tejados', 'la plaza donde se cruzan todas las calles'],
};

/** Lo que se cuenta de él. 'todos' vale en cualquier sitio; lo demás, según haya suelo, nubes o calles. */
const LEYENDAS = {
  todos: [
    'Al pasar cerca, la radio pilla una canción de cuna cada 41\u00a0segundos. Es Nana, que anda por el barrio.',
    'Cada noche, siempre a la misma hora, sale un destello breve de {lugar}. Contestamos con las luces de navegación.',
    'Su órbita es tan regular que a bordo se usa para poner los relojes en hora.',
    'Una vieja guía de viaje lo describe como «ideal para leer sin prisa».',
    'Los sensores ven formas geométricas en {lugar}. MALK-OS las clasifica como «probablemente nada».',
    'En órbita hay una baliza farera que marca el compás cada 7,3\u00a0s. Nadie le ha dicho que pare, y mejor.',
    'Cada vez que pasamos, el tiempo mejora en {lugar}. MALK-OS dice que es estadística.',
    'Sputnik lo mira fijo en cada aproximación. No ha querido explicar por qué.',
    'En los Pliegues se dice que quien lo ve salir por el ventanal encuentra esa semana lo que había perdido.',
    'Pulcro ha contado {cuenta} manchas distintas en el disco. Pide que no se muevan.',
    'Vega dice su nombre en voz alta cada vez que salimos de su sombra. Por educación.',
    'Tuerca asegura que zumba en fa. Nadie más lo oye, pero nadie le lleva la contraria.',
    'Ada guarda tres descripciones suyas, de tres ciclos distintos, y las tres terminan en «habrá que volver».',
    'Alguien dibujó una tetera junto a su nombre en el Atlas. No consta el motivo.',
    'Su hoja del Atlas tiene una miga dentro del doblez. Se ha decidido no tocarla.',
    'En la carta lleva pegado un pósit: «preguntar por {lugar}». No pone a quién.',
    'Dicen que visto desde {lugar} el cielo dibuja una cara. Depende mucho de la cara que uno lleve.',
    'Errante pasa de vez en cuando, saluda y pregunta dónde está. Luego se va hacia el otro lado.',
    'Hay dos versiones de cómo consiguió su nombre, y las dos acaban con alguien tropezando.',
    'Figura en una lista titulada «sitios para cuando haya tiempo». Es una lista larga.',
    'Un cometa lo visita cada {rato} ciclos y siempre llega tarde.',
    'En el puente hay una apuesta abierta sobre lo que brilla en {lugar}. El premio es un café.',
    'Si se pone la oreja en el casco se oye un rumor. Puede ser el planeta o la cafetera.',
    'Por la radio llegan de vez en cuando tres notas y un silencio. Son los Fareros, o lo que dejaron puesto.',
    '{nave} paró aquí a descansar un rato en el ciclo {reciente} y tardó dos semanas en irse.',
    'En órbita hay una baliza con un recado de {nave}: «Guardadnos sitio».',
    '{nave} lo tiene de fondo en la cabina. Lo sabemos porque nos mandó la foto.',
  ],
  suelo: [
    'Un faro apagado en {lugar} sigue llevando el compás por radio: tres notas y un silencio.',
    'En {lugar} hay una biblioteca con la puerta entornada. El libro de visitas tiene una sola firma, y es la huella de un gato.',
    'Hay quien jura haber visto una sala de recreativas encendida en {lugar}. No llevaba cambio.',
    'Alguien dejó una partida a medias en {lugar}. Las fichas siguen en su casilla y le toca al azul.',
    'Aquí se proyectó una película al aire libre. La pantalla sigue en pie en {lugar}, y las sillas, plegadas.',
    'En {lugar} hay una baliza con un mensaje grabado: «Volved cuando queráis. La puerta está abierta.»',
    'Un pueblo entero se mudó de {lugar} hace {rato} ciclos. Barrieron antes de salir.',
    'En {lugar} hay un banco de piedra mirando al oeste. No hay otro en mil kilómetros a la redonda.',
    'Linterna asomó el foco en {lugar} y dejó escrito: «por dentro también es bonito».',
    'En {lugar} el suelo suena a hueco. Hay teorías; la de Sputnik es que debajo hay una caja.',
    'En {lugar} crece una sola flor, o algo que se le parece mucho. Nadie ha querido arrancarla para salir de dudas.',
    'Las piedras de {lugar} están puestas en fila, de menor a mayor. Pulcro dice que no ha sido él.',
    'Una tetera de barro espera boca abajo en {lugar}, como se dejan las teteras limpias.',
    'Unas huellas salen de {lugar}, dan un paseo y vuelven. Tienen {rato} ciclos y van sin prisa.',
    'El eco de {lugar} devuelve la voz con un poco más de ánimo.',
    'En {lugar} hay un buzón. Está vacío, pero con la banderita levantada.',
    'Grulla dejó en {lugar} una hoja doblada en forma de pájaro. Todavía no ha aprendido a volar.',
    'Un cartel en {lugar} avisa: «Precaución, paisaje». Le falta un tornillo, y Tuerca lo sabe.',
    'Dicen que en {lugar} el tiempo pasa más despacio. El reloj de la Libélula dice que no, pero poco convencido.',
    'Algunas noches, una hilera de faroles cruza {lugar}. Debe de ser una caravana que se ha ido lejos.',
    'Hay un columpio en {lugar}. Las cuerdas suben hasta donde no llega la linterna.',
    'En {lugar} hay un montón de piedras. Cada visita añade una, y ya van {piedras}.',
    'Hay una puerta sola, con su marco, en {lugar}. Está abierta por los dos lados.',
  ],
  gas: [
    'Una plataforma farera flota en {lugar}, con sus siete amarres libres.',
    'Quien ha bajado hasta {lugar} cuenta que el cielo sigue por debajo.',
    'Linterna bajó hasta donde dejó de verse la luz de arriba y avisó: «aquí también hay nubes».',
    'Algo muy grande y muy tranquilo sube a respirar en {lugar} de vez en cuando.',
    'Las sondas que cruzan {lugar} salen un poco más limpias. Pulcro ha pedido los planos.',
    'Una cometa de papel lleva {rato} ciclos volando en {lugar}. Nadie ha encontrado el otro extremo del hilo.',
    'En {lugar} se forma a veces una nube con forma de butaca. Dura lo que una película.',
    'El viento de {lugar} silba siempre las mismas cuatro notas. Vega las tiene apuntadas.',
    'Polilla se acercó a {lugar} persiguiendo un reflejo, y tuvo que esperar al siguiente.',
    'No hay suelo donde poner un buzón, así que el correo se suelta en {lugar} y llega cuando llega.',
    'Un globo de colores da vueltas por {lugar}. Dentro hay una cesta, una manta y nadie con prisa.',
  ],
  ciudad: [
    'En {lugar} hay una cafetería que no cierra. Nadie sabe dónde está la llave.',
    'El metro da la vuelta al planeta. La línea circular es, de verdad, circular.',
    'Todo el mundo sabe llegar a {lugar}; explicarlo es otra cosa.',
    'Hay una ventana que se apaga siempre la última. Desde la órbita se ve, y se le dan las buenas noches.',
    'El callejero ocupa {pulso} tomos, y el último está en blanco por si construyen.',
    'Las palomas, o lo que haga aquí de palomas, también cogen el metro.',
    'Una vez al ciclo apagan todas las luces durante un minuto para ver las estrellas. Luego aplauden.',
    'En {lugar} se alquilan sillas para ver pasar naves. Hoy han alquilado unas cuantas.',
    'Hay un cine en cada esquina y todos ponen la misma película a distinta hora, así que nadie llega tarde.',
    'Un ascensor de {lugar} tiene un botón que nadie ha pulsado. Pone «más arriba».',
  ],
};

/** Quien habla cambia: el capitán, el equipo, el gato y el ordenador. 'templado' pide poder bajar sin traje ignífugo; 'horno', lo contrario. */
const CONSEJOS = {
  todos: [
    'Nota del capitán: mirar el amanecer desde la órbita al menos una vez.',
    'Nota del capitán: apuntar las coordenadas y volver otro día.',
    'Nota del capitán: ideal para dar tres vueltas y no decidir nada.',
    'Nota del capitán: poner una película y dejar que el planeta gire de fondo.',
    'Vega sugiere apagar las luces del puente al pasar por la cara nocturna.',
    'Vega sugiere una órbita alta y ninguna prisa.',
    'Vega aconseja mirarlo primero por la claraboya.',
    'Tuerca pide que no se acelere cerca. No es por el planeta, es por el café.',
    'Pulcro solicita permiso para limpiar el ventanal antes de la foto.',
    'Ada recomienda acompañarlo con un poema corto.',
    'Ada ha dejado un libro en el sillón para la tercera vuelta.',
    'MALK-OS calcula un 98\u00a0% de probabilidades de querer quedarse.',
    'MALK-OS no ve motivos para marcharse. Los ha buscado.',
    'Sputnik lo ha inspeccionado desde la consola y lo aprueba con reservas.',
    'Sputnik informa de que en la cuarta vuelta es cuando mejor se duerme.',
    'Se ve mejor a media luz y con algo caliente en la mano.',
    'Mejor hora para la visita: la que sea.',
    'Conviene llegar sin planes.',
    'Conviene avisar en casa de que se va a llegar tarde.',
    'Sale bien en la foto desde cualquier lado. Aun así, haremos doce.',
  ],
  templado: [
    'Nota del capitán: traer termo y manta.',
    'Nota del capitán: bajar despacio y con música.',
    'Nota del capitán: no tocar nada que brille. Bueno, una cosa.',
    'Nota del capitán: dejarlo todo como estaba, y la puerta entornada.',
    'Para bajar: botas, chaqueta y un bolsillo libre para una piedra.',
    'Tuerca pone una condición para bajar: que la Libélula vuelva entera.',
    'Pulcro ruega sacudirse las botas a la vuelta. Por favor.',
    'Si se baja, que sea por la tarde: hay mejor luz y el café ya ha hecho efecto.',
  ],
  horno: [
    'Nota del capitán: este se mira desde arriba, que también es una manera de visitarlo.',
    'Tuerca ha escondido las llaves de la Libélula hasta que pasemos de largo.',
    'Sputnik ha pedido acercarse un poco más. Dice que da calorcito.',
  ],
  gas: [
    'Nota del capitán: no hay dónde posarse, así que se mira y se dan las gracias.',
    'Nota del capitán: acercarse hasta que el ventanal sea todo nube, y quedarse un rato.',
    'Tuerca recuerda que la Libélula no flota. Él tampoco.',
  ],
  ciudad: [
    'Nota del capitán: dejar la nave en órbita y bajar en ascensor.',
    'Nota del capitán: pedir lo mismo que la mesa de al lado.',
    'Para moverse, el metro. Para perderse, también.',
    'Tuerca pregunta si hay ferreterías. Hay cuatro mil.',
  ],
};

const RASGOS = {
  aurora: [
    'Sus auroras {aurora} se ven desde la órbita como cortinas lentas.',
    'De noche, los polos se encienden con auroras {aurora}.',
    'Las auroras {aurora} se mueven como una cortina con la ventana abierta.',
    'Cada vez que la estrella estornuda, los polos se llenan de auroras {aurora}.',
    'Las auroras de aquí son {aurora}. Empiezan sin avisar y nadie se ha quejado.',
  ],
  rayos: [
    'Hay tormenta: las nubes se encienden por dentro y se vuelven a apagar.',
    'Los relámpagos van de nube en nube y casi nunca bajan.',
    'De noche se cuentan los relámpagos desde la nave, como quien cuenta ovejas.',
    'Las tormentas se ven y no se oyen. El trueno se queda allí abajo.',
    'Cuando empieza una tormenta, la de al lado contesta.',
  ],
  anillos: [
    'Los anillos le dibujan encima una sombra fina, como la raya de una libreta.',
    'Los anillos lo rodean como un disco de vinilo. Suena la cara B.',
    'Los anillos miden {anillos}\u00a0km de ancho y, de grosor, lo que una casa de tres pisos.',
    'Cada piedra de los anillos lleva su propia órbita, y aun así no se empujan.',
    'Vistos de canto, los anillos desaparecen. Luego vuelven.',
  ],
  lunas: [
    'Lo acompaña un pequeño cortejo de {n} lunas.',
    'Tiene {n} lunas, y casi siempre hay alguna despierta.',
    'Con {n} lunas, siempre hay una tapando a otra.',
    'Sus {n} lunas solo se ponen en fila de vez en cuando. Es buen momento para la foto.',
  ],
  huracan: [
    'Un huracán del tamaño de un país gira sin salirse de su hemisferio.',
    'Desde la órbita se ven los ciclones enroscarse sobre el mar.',
    'El ojo del huracán está despejado, y por él se ve el mar, muy tranquilo.',
    'Hay un huracán en marcha. No va a ningún sitio en particular.',
  ],
  polvo: [
    'Una tormenta de polvo cubre ahora mismo una región entera.',
    'El polvo que levanta el viento tiñe el cielo durante semanas.',
    'Hay una tormenta de polvo del tamaño de un país. Pulcro no ha querido mirar.',
    'Cuando pasa la tormenta de polvo, el paisaje es otro y nadie lo comenta.',
  ],
  geiser: [
    'Los géiseres sueltan agua al espacio, y el hielo se queda en órbita una temporada.',
    'Los géiseres saltan cada pocas horas. Se podría poner una tetera en hora con ellos.',
  ],
  penacho: [
    'Los penachos de los volcanes suben cientos de kilómetros y caen abiertos como un paraguas.',
    'Los volcanes van dibujando un anillo de ceniza a su alrededor, como quien fuma en pipa.',
  ],
  bruma: [
    'Por encima flotan varias capas de bruma, finas como papel de calco.',
    'De perfil se cuentan las capas de bruma, una encima de otra.',
  ],
  caras: [
    'Siempre muestra la misma cara a su estrella: en un lado es de día y en el otro, de noche, y así llevan toda la vida.',
    'Una cara vive de día y la otra, de noche. No se han visto nunca.',
  ],
};

/* ---------- Frases calculadas con los datos de cada planeta ---------- */

// Un formateador por cada número de decimales: toLocaleString crea uno nuevo en cada llamada, y era media ficha
const FORMATOS = {};
const num = (x, dec = 0) => (FORMATOS[dec] ??= new Intl.NumberFormat('es-ES', { maximumFractionDigits: dec })).format(x);
const grados = (t) => `${t < 0 ? '−' : ''}${num(Math.abs(t))}\u00a0°C`;
const FIRMES = new Set(['rocoso', 'desertico', 'tundra', 'volcanico', 'helado', 'hierro', 'oro', 'cobre', 'diamante', 'obsidiana', 'sal', 'azufre', 'malaquita', 'ambar', 'amatista', 'opalo', 'bismuto', 'marmol']);
/** [peso, frase]. La función devuelve algo falso si no viene a cuento. Pesan menos las que valen para casi cualquier mundo. d: lo que recibe redacta(). */
const DATOS = [
  [3, (d) => !d.gas && d.g < 0.35 && `Con la gravedad que hay, un salto corriente sube a ${num(0.5 / d.g, 1)}\u00a0m. Bajar es otro rato.`],
  [3, (d) => !d.gas && d.g < 0.35 && `Un kilo de café pesa aquí ${num(Math.max(1, Math.round(d.g * 1000)))}\u00a0g y dura lo mismo.`],
  [3, (d) => !d.gas && d.g >= 0.35 && d.g < 0.86 && `Aquí todo pesa un ${Math.round((1 - d.g) * 100)}\u00a0% menos, también las cajas de la mudanza.`],
  [3, (d) => !d.gas && d.g > 0.92 && d.g < 1.08 && 'La gravedad es casi la de casa: una taza de café pesa lo que una taza de café.'],
  [3, (d) => !d.gas && d.g > 1.3 && `Aquí todo pesa ${num(d.g, 1)} veces lo que en casa. La siesta deja de ser opcional.`],
  [1, (d) => !d.gas && d.escape > 0.4 && d.escape < 14 && `Para despegar hacen falta ${num(d.escape, 1)}\u00a0km/s. La Libélula los da al segundo intento.`],
  [3, (d) => FIRMES.has(d.tipo) && d.radioKm >= 1700 && `Dar la vuelta a pie, sin parar a merendar, lleva ${num((2 * Math.PI * d.radioKm) / 120)} días.`],
  [3, (d) => FIRMES.has(d.tipo) && d.radioKm < 1700 && `El horizonte queda a ${num(Math.sqrt(2 * d.radioKm * 0.0017), 1)}\u00a0km. Da tiempo a ir a mirar qué hay detrás y volver con el café caliente.`],
  [3, (d) => d.tipo === 'ciudad' && `Cruzarla en metro de punta a punta son ${num((Math.PI * d.radioKm) / 1920)} días, sin contar los transbordos.`],
  [3, (d) => !d.fijo && d.dia < 16 && `Amanece cada ${num(d.dia, 1)}\u00a0h. A la segunda vez ya no pilla por sorpresa.`],
  [3, (d) => !d.fijo && d.dia >= 16 && d.dia < 22 && `El día dura ${num(d.dia, 1)}\u00a0h. Las que faltan se quitan de los recados.`],
  [3, (d) => !d.fijo && d.dia >= 22 && d.dia < 27 && `El día dura ${num(d.dia, 1)}\u00a0h, casi como en casa. Cuesta no quedarse.`],
  [2, (d) => !d.fijo && d.dia >= 27 && d.dia < 72 && `El día dura ${num(d.dia, 1)}\u00a0h, y las ${num(d.dia - 24, 1)} que sobran van enteras a la sobremesa.`],
  [3, (d) => !d.fijo && d.dia >= 72 && `Un día dura aquí ${num(d.dia / 24, 1)} de los de casa. Se madruga una vez y ya está hecho.`],
  [3, (d) => !d.gas && d.t <= -120 && `Hace ${grados(d.t)}. El aliento no hace nube: tintinea.`],
  [3, (d) => !d.gas && d.t > -120 && d.t < -8 && `Hace ${grados(d.t)}. Nada que no arreglen dos mantas y una sopa.`],
  [3, (d) => !d.gas && d.t >= 14 && d.t <= 27 && `Hace ${grados(d.t)}: manga corta, y una chaqueta por si refresca.`],
  [3, (d) => !d.gas && d.t > 48 && d.t <= 200 && `Hace ${grados(d.t)} a la sombra. Falta encontrar la sombra.`],
  [3, (d) => !d.gas && d.t > 330 && d.t < 800 && `Hace ${grados(d.t)}. El plomo sería aquí un refresco.`],
  [3, (d) => !d.gas && d.t >= 800 && `Hace ${grados(d.t)}. El pan se tuesta solo, y por los dos lados a la vez.`],
  [2, (d) => d.gas && d.t < 0 && `En lo alto de las nubes hace ${grados(d.t)}, y corre el aire.`],
  [3, (d) => /respirable/.test(d.aire) && !/casi/.test(d.aire) && 'El aire se respira sin casco. MALK-OS recomienda casco de todas formas.'],
  [3, (d) => d.gas && d.densidad < 1 && `Pesa tan poco para su tamaño que flotaría en una bañera. Habría que encontrar una de ${num(Math.ceil(d.radioKm / 4500) * 10000)}\u00a0km.`],
  [3, (d) => d.gas && d.radioKm > 30000 && `Dentro cabrían ${num(Math.round((d.radioKm / 6371) ** 3))} Tierras, y quedaría sitio para las llaves.`],
  [3, (d) => d.lunas.length === 1 && `Su única luna se llama ${d.lunas[0].nombre} y enseña siempre la misma cara, la buena.`],
  [3, (d) => d.lunas.length === 2 && `Sus dos lunas, ${d.lunas[0].nombre} y ${d.lunas[1].nombre}, se adelantan por turnos y ninguna lleva la cuenta.`],
  [3, (d) => {
    if (d.lunas.length < 3) return null;
    const mayor = d.lunas.reduce((a, b) => (b.radio > a.radio ? b : a)), veloz = d.lunas[0];
    return `De sus ${d.lunas.length} lunas, ${mayor.nombre} es la más grande ${mayor === veloz ? 'y también la que más corre' : `y ${veloz.nombre}, la que más corre`}.`;
  }],
  [2, (d) => !d.gas && d.tipo !== 'ciudad' && !d.lunas.length && !d.anillos && !d.acompanado && !d.fijo && 'No tiene lunas, así que la noche es noche de verdad y se ve todo lo demás.'],
];

function fill(tpl, vars) {
  return tpl.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '').replace(/(?<!\p{L})([Dd]e|[Aa]) el(?!\p{L})/gu, '$1l');
}

/**
 * Las frases de la ficha. Todo sale de un azar propio, para que cambiar un texto no cambie el planeta.
 * d: { tipo, variante, gas, g, escape, radioKm, densidad, t, dia, fijo, aire, lunas, anillos, anchoAnillos, acompanado, aurora, rasgos, anomalia, contexto }
 */
function redacta(seed, d) {
  const r = makeRng(seed, 'lore');
  const ciclo = r.int(212, 989);
  const v = {
    ciclo, doblada: 1026 - ciclo, reciente: r.int(1010, 1025), nave: r.pick(NAVES), pulso: r.int(3, 41), cuenta: num(r.int(1200, 98000)), rato: r.int(40, 700), piedras: r.int(12, 940),
    lugar: r.pick(LUGARES[d.tipo]), aurora: d.aurora, n: d.lunas.length, anillos: num(d.anchoAnillos),
  };
  const di = (lista) => fill(r.pick(lista), v);
  const donde = d.gas ? 'gas' : d.tipo === 'ciudad' ? 'ciudad' : 'suelo';
  const R = RETRATO[d.tipo];
  const origen = di(ORIGEN);
  const retrato = di(Array.isArray(R) ? R : R[d.variante] ?? Object.values(R)[0]);
  const rasgo = d.rasgos.length && r.chance(0.7) ? di(RASGOS[r.pick(d.rasgos)]) : null;
  const datos = DATOS.map(([peso, f]) => [f(d), peso]).filter(([frase]) => frase);
  const dato = datos.length ? r.weighted(datos) : null;
  // La mitad de las veces habla el sitio y la otra mitad, cualquiera
  const leyenda = di(LEYENDAS[r.chance(0.5) ? donde : 'todos']);
  const bajada = donde !== 'suelo' ? donde : d.t > 150 ? 'horno' : 'templado';
  const consejo = di(CONSEJOS[r.chance(0.4) ? bajada : 'todos']);
  // El final y el orden también cambian: con el mismo esqueleto, todas las fichas suenan igual
  const lleno = !!d.anomalia && !!rasgo;
  const final = r.weighted(lleno ? [[[leyenda], 4], [[dato], 3], [[consejo], 2]] : [[[dato, leyenda], 5], [[leyenda, consejo], 3], [[dato, consejo], 3], [[leyenda], 2]]);
  const orden = r();
  const frases = orden < 0.5 ? [origen, retrato, d.anomalia, rasgo, d.contexto, ...final]
    : orden < 0.8 || !d.anomalia ? [retrato, d.anomalia, rasgo, origen, d.contexto, ...final]
      : [d.anomalia, retrato, rasgo, origen, d.contexto, ...final];
  return frases.filter(Boolean);
}

/* ================================================================== */
/*  Aspecto: cada tipo tiene varias variantes bien distintas            */
/* ================================================================== */

// Tono, saturación y luz en sRGB, que es como se eligen los colores a ojo (three.js usaría el espacio lineal)
const col = (h, s, l) => new THREE.Color().setHSL(((h % 1) + 1) % 1, Math.min(1, Math.max(0, s)), Math.min(1, Math.max(0, l)), THREE.SRGBColorSpace).getHex();
const hsl = (hex) => new THREE.Color(hex).getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace);
/** Mueve un color: matiz, saturación (×) y luz (×). */
const tinte = (hex, dh = 0, ks = 1, kl = 1) => { const c = hsl(hex); return col(c.h + dh, c.s * ks, c.l * kl); };
const mezcla = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t).getHex();
const varia = (r, pal, dh = 0.012, ks = 0.15, kl = 0.08) => pal.map((c) => tinte(c, r.range(-dh, dh), 1 + r.range(-ks, ks), 1 + r.range(-kl, kl)));
const AURORAS = [
  { nombre: 'verdes', a: 0x3dffa0, b: 0x9a5bff }, { nombre: 'violetas', a: 0xa45bff, b: 0xff5bc8 }, { nombre: 'rosadas', a: 0xff5b9c, b: 0x7a5bff },
  { nombre: 'turquesas', a: 0x35f0e0, b: 0x4b7bff }, { nombre: 'doradas', a: 0xffc45b, b: 0xff5b5b },
];

function randomDir(rng, latMin = -1, latMax = 1) {
  const y = rng.range(latMin, latMax), lon = rng.range(0, Math.PI * 2), c = Math.sqrt(Math.max(0, 1 - y * y));
  return [c * Math.cos(lon), y, c * Math.sin(lon)];
}
/** n direcciones repartidas sin amontonarse. */
function reparte(r, n, sep, latMin = -0.85, latMax = 0.85) {
  const out = [];
  for (let k = 0; k < n * 14 && out.length < n; k++) {
    const d = randomDir(r, latMin, latMax);
    if (out.every((o) => (o[0] - d[0]) ** 2 + (o[1] - d[1]) ** 2 + (o[2] - d[2]) ** 2 > sep * sep)) out.push(d);
  }
  return out;
}

function base(tipo, r) {
  const f = r.range(1.2, 2.4), w = r.range(0.15, 0.6);
  return {
    type: SHADER_ID[tipo] ?? 0, variante: '', varianteNombre: '',
    seedOffset: [r.range(-100, 100), r.range(-100, 100), r.range(-100, 100)], freq: f, warp: w, octaves: 6, sea: -1,
    relieve: { base: [f, w, 9, 0.15] },
    suelo: {
      cuerpo: 'roca', pal: [0x3b3a3c, 0x67635f, 0x8d8780, 0xb9b2a8, 0x76685a, 0x585e68], tono: [r.range(0.8, 1.6), 0.55, 0.45, 0.22], tono2: [0, 40, 0.05, 0.45],
      agua: [0x06183a, 0x1f6f8f, 0x4fb08a], aguaP: [0, 0.4, 0, 0], bio: null, clima: null, hielo: [0, 1, 0.1, 0], hieloCol: 0xeef4ff, jovR: 0,
    },
    bump: r.range(0.045, 0.075), oceano: 0, brilloAgua: 1, expo: 1.3,
    nubes: null, atm: { color: 0x8fa8ff, fuerza: 0, H: 0.007, ocaso: 0xffa060, mie: 0.1, capas: [] },
    anillos: [], vol: null, rayos: null, auroras: null, penachos: null, trafico: null, metal: null, emisor: null, gasP: null,
    spin: r.range(0.025, 0.07), tilt: r.range(-0.45, 0.45), forma: 0, achatado: 0, colorMedio: 0x777777,
  };
}

/* ---------- Ingredientes ---------- */

const aire = (v, r, color, fuerza, { H = r.range(0.0055, 0.0085), ocaso = 0xff9448, mie = 0.10, mieColor, brillo = 0.35, g = 0.72, extF, opaca, ocasoF, ambiente } = {}) => {
  v.atm = { color, fuerza, H, ocaso, mie, mieColor: mieColor ?? mezcla(color, 0xffffff, 0.5), g, extF, opaca, ocasoF, ambiente, capas: v.atm.capas };
  // brillo nocturno: una línea finísima de luz propia en el borde de la noche
  if (r.chance(brillo)) { const c = r.pick([0x5dff9a, 0xff6a4a, 0xc070ff, 0x6ad8ff]); v.atm.capas.push({ h: H * r.range(3.2, 4.2), w: H * 0.55, i: r.range(0.10, 0.24), color: c, noche: true }); v.airglow = 1; }
};
/** Capas de bruma despegadas del suelo, como en Plutón o Titán. */
const brumas = (v, r, color, n, alto = 0.02) => {
  for (let i = 0; i < n && v.atm.capas.length < 4; i++) v.atm.capas.push({ h: alto * (0.6 + i * r.range(0.75, 1.1)), w: alto * r.range(0.10, 0.22), i: r.range(0.16, 0.36) / (1 + i * 0.5), color });
  v.brumaAlta = true;
};
const ciclones = (r, n, { rad = [0.10, 0.24], lat = [0.14, 0.55] } = {}) => reparte(r, n, 0.55, -1, 1).slice(0, n).map((d0) => {
  const s = r.chance(0.5) ? 1 : -1, y = r.range(lat[0], lat[1]) * s, l = Math.hypot(d0[0], d0[2]) || 1, c = Math.sqrt(1 - y * y);
  return [d0[0] / l * c, y, d0[2] / l * c, r.range(rad[0], rad[1]) * s];
});
const nubes = (v, r, { cob = 0.4, esc = r.range(1.6, 2.8), turb = r.range(0.7, 1.4), borde = r.range(0.20, 0.38), lat = 1, cel = 0, cir = r.range(0.2, 0.7), velo = 0, cic = 0, cicOpt, color = 0xffffff, color2, opac = 0.95, relieve = 1.5, alt = 0.0085, polvo = null, deriva, viento, sombra } = {}) => {
  v.nubes = { cob, esc, turb, borde, lat, cel, cir, velo, cic: cic ? ciclones(r, cic, cicOpt) : [], color, color2: color2 ?? tinte(color, 0, 1, 0.80), opac, relieve, alt, polvo, deriva, viento, sombra };
};
const polvo = (v, r, color, { global = false } = {}) => {
  if (!v.nubes) nubes(v, r, { cob: -0.6, cir: 0, color: 0xffffff });
  v.nubes.polvo = { dir: randomDir(r, -0.55, 0.55), r: r.range(0.55, 1.1), int: r.range(0.75, 1), global: global ? r.range(0.7, 1) : r.chance(0.3) ? 0.35 : 0, color };
};
const aurora = (v, r, int = 1, elige) => {
  const k = elige ?? r.pick(AURORAS), eje = randomDir(r, 0.93, 1);
  const gig = v.type === 6;
  const una = (s) => ({ eje: eje.map((x) => x * s), colat: r.range(0.26, 0.42) * (gig ? 0.75 : 1), onda: r.range(0.05, 0.12), alto: r.range(0.045, 0.09) * (gig ? 0.7 : 1), sem: r.range(0, 60), color: k.a, color2: k.b, int: int * r.range(0.7, 1.1), telones: r.int(2, 4) });
  v.auroras = [una(1), una(-1)]; v.auroraNombre = k.nombre;
};
const rayos = (v, r, { color, int = 1, n = r.int(4, 8), ritmo = r.range(0.5, 1.2), lat = 0.6, escala = 1 } = {}) => {
  v.rayos = { color: color ?? r.pick([0xbfd0ff, 0xcabdff, 0xdfe6ff, 0xb0c0ff]), int, ritmo, escala, celdas: reparte(r, n, 0.35, -lat, lat).map((d) => [...d, r.range(0.05, 0.16)]) };
};
/** Volcanes: [dirección, radio]. */
const volcanes = (v, r, n, rad, a, lat = 0.8) => { v.relieve.vol = { a, v: reparte(r, n, 0.35, -lat, lat).map((d) => [...d, r.range(rad[0], rad[1])]) }; };
const jovenes = (v, r, n, rad, rayo) => { v.relieve.jov = reparte(r, n, 0.5).map((d) => [...d, r.range(rad[0], rad[1])]); v.suelo.jovR = rayo; };
const granCanon = (v, r, largo = r.range(0.5, 1.0), ancho = r.range(0.035, 0.07)) => {
  const c = randomDir(r, -0.4, 0.4), h = Math.hypot(c[0], c[2]);
  // eje casi vertical, perpendicular al centro: el cañón corre de este a oeste
  const inc = r.range(-0.5, 0.5), n0 = [-c[0] * c[1] / h, h, -c[2] * c[1] / h], t = [-c[2] / h, 0, c[0] / h];
  const e = n0.map((x, i) => x * Math.cos(inc) + t[i] * Math.sin(inc));
  v.relieve.canG = { c: [...c, largo], e: [...e, ancho] };
};
const biomas = (r, veg, { arena = 0xc9a46a, sec = 0xb59a5c, roja = false, l = 1 } = {}) => {
  // 3×3: [frío, templado, cálido] × [seco, medio, húmedo]
  const V = hsl(veg), a = hsl(arena);
  return [
    col(0.09, 0.14, 0.40), col(V.h - 0.09, 0.22, 0.33 * l), col(V.h + 0.05, 0.32, 0.17 * l),
    col(a.h + 0.02, a.s * 0.7, a.l * 0.92), col(V.h - 0.05, V.s * 0.75, V.l * 1.25), col(V.h, V.s * 0.95, V.l * 0.78),
    roja ? col(0.045, 0.55, 0.42) : arena, col(V.h - 0.11, V.s * 0.75, V.l * 1.45), col(V.h + 0.02, V.s * 1.1, V.l * 0.62),
  ];
};
const VEGS = { verde: [0x4a6b2a, 0x3f6a34, 0x55702c], fantasia: [0x7a3f8f, 0x2f7f86, 0xa3493a, 0x8f7a2a, 0x9c3f6a, 0x3b5fa0] };
const MARES = { azul: [[0x04142e, 0x1c6a86], [0x061a3c, 0x2a7ea0], [0x03202e, 0x1f8f8a]], fantasia: [[0x1c0a3a, 0x6a3fa8], [0x062a22, 0x2f9f7a], [0x2a0a1c, 0xa83f6a], [0x0a0f2e, 0x4a5fd0], [0x2a1a04, 0xb0823a]] };
/** Mundo con mares, biomas por clima y vegetación. */
const vivo = (v, r, { mar, oceano, veg, clima, cont, plancton = r.range(0, 0.26), plataforma = r.range(0.2, 0.7), turbio = 0, rios = 1, fantasia = false, arena, roja, l } = {}) => {
  const s = v.suelo, m = mar ?? r.pick(fantasia ? MARES.fantasia : MARES.azul), g = veg ?? r.pick(fantasia ? VEGS.fantasia : VEGS.verde);
  s.cuerpo = 'clima'; v.oceano = oceano;
  s.agua = [tinte(m[0], r.range(-0.02, 0.02)), tinte(m[1], r.range(-0.03, 0.03), 1, r.range(0.85, 1.15)), fantasia ? tinte(m[1], 0.12, 1.1, 1.3) : r.pick([0x3f9f7a, 0x4fb0a0, 0x7fae5a])];
  s.aguaP = [plancton, plataforma, turbio, rios];
  s.bio = biomas(r, tinte(g, r.range(-0.025, 0.025), r.range(0.85, 1.15), r.range(0.85, 1.12)), { arena: arena ?? r.pick([0xc9a46a, 0xd8b98a, 0xb98a55, 0xcf9a5f]), roja: roja ?? r.chance(0.3), l });
  s.clima = clima; s.pal = [0x4b443c, 0x6b6156, 0x7c746a, 0xa39c92, 0x6a5a48, 0x4f5358]; s.tono2 = [0, 40, 0, 0.9];
  v.relieve.cont = cont === null ? undefined : (cont ?? [0, r.range(0.75, 1.15), (oceano - 0.5) * 0.55, r.range(0.25, 0.5)]);
  v.expo = 1.4; v.exotico = fantasia; v.biomas = true;
};

const PALETAS = {
  luna: [[0x3c3b3b, 0x66635f, 0x8b8782, 0xb8b3ab, 0x7d7063, 0x5a5f69], [0x35322f, 0x5f564c, 0x877a6b, 0xb7a994, 0x8b6f55, 0x4d4a4f], [0x3a3f49, 0x5f6673, 0x868e9b, 0xb5bcc7, 0x716a7c, 0x4b5b66], [0x40352f, 0x74594a, 0xa08069, 0xcab09a, 0x8e4f36, 0x5e5550]],
  marte: [[0x4e281a, 0x964f2c, 0xc07a48, 0xe3b486, 0x43342f, 0xd9a06a], [0x5a2a1c, 0xa8492a, 0xcf7440, 0xe8a878, 0x3a2f30, 0xe0b07c], [0x4a3220, 0x8a6238, 0xb78d56, 0xdcc090, 0x5a3a2c, 0xc9a26a]],
  estratos: [[0x6a2e1e, 0xb0603a, 0xd99a62, 0xf0d0a4, 0x8a3a2c, 0xe6c79a], [0x54343a, 0x9a5a52, 0xc98f78, 0xecc9ae, 0x6e4a5e, 0xd9b59c], [0x4a3a2a, 0x8f7048, 0xc4a068, 0xe9d3a2, 0x74543a, 0xb8a888], [0x3c2a4a, 0x7a5a8a, 0xb08ab4, 0xe0c4dc, 0x58406e, 0xc9a0b8]],
  arena: [[0x8a5a2a, 0xc08a48, 0xdcae6c, 0xf0d09a, 0x9a6a3a, 0xe8c080], [0x7a3a22, 0xb8683a, 0xd8905a, 0xecb888, 0x8a4a2e, 0xdca878], [0x7f7460, 0xb0a286, 0xd0c4a6, 0xece2ca, 0x958a70, 0xc4b694], [0x5a4a6a, 0x8f7aa0, 0xb8a0c4, 0xdccbe2, 0x6a527e, 0xa88ab8]],
  basalto: [[0x141214, 0x262226, 0x3c363a, 0x5a5254, 0x1c1a20, 0x4a3430], [0x15100e, 0x2a201c, 0x42342e, 0x62524a, 0x201a1c, 0x5a2c20], [0x10131a, 0x202632, 0x363e4c, 0x565f6e, 0x181a26, 0x3a3048]],
};

const VARIANTES = {
  rocoso: {
    lunar: [4, 'lunar, con mares de basalto', (v, r) => {
      v.suelo.pal = varia(r, r.pick(PALETAS.luna)); v.relieve.base = [r.range(1, 1.8), 0.3, 9, 0.1];
      v.relieve.crat = [r.range(3.6, 5.5), r.range(0.20, 0.30), 6, r.range(0.6, 0.85)]; v.relieve.mares = [r.range(0.05, 0.28), r.range(0.9, 1.6), r.range(-0.32, -0.18), 0];
      jovenes(v, r, r.int(2, 4), [0.035, 0.075], r.range(0.5, 0.85)); v.bump = r.range(0.05, 0.07); v.suelo.tono = [1.1, 0.35, 0.35, 0.2];
    }],
    mercurio: [3, 'acribillado de cráteres', (v, r) => {
      v.suelo.pal = varia(r, r.pick([PALETAS.luna[1], PALETAS.luna[3], PALETAS.luna[2]])); v.relieve.base = [r.range(1.4, 2.4), 0.2, 9, 0];
      v.relieve.crat = [r.range(3.2, 4.4), r.range(0.26, 0.36), 6, 0.92]; v.relieve.lin = [r.int(4, 8), 0.012, 0.10, 0.10];
      jovenes(v, r, r.int(4, 6), [0.025, 0.07], r.range(0.7, 1)); v.bump = r.range(0.05, 0.065); v.suelo.aguaP = [0, 0.4, 0, 0]; v.suelo.tono = [1.6, 0.5, 0.35, 0.22];
    }],
    placas: [2, 'partido en placas', (v, r) => {
      v.suelo.pal = varia(r, r.pick([PALETAS.luna[2], PALETAS.luna[3], PALETAS.basalto[1]])); v.relieve.plac = [r.range(2.2, 3.6), r.range(0.3, 0.5), r.range(0.8, 1.2), r.range(0.3, 0.5)];
      v.relieve.mont = [r.range(0.35, 0.6), r.range(2, 3), 2.2, 0.35]; v.relieve.eros = [0.05, 22, 5, 1.1]; v.relieve.crat = [6, 0.10, 4, 0.35]; v.bump = r.range(0.05, 0.075); v.suelo.tono2 = [0, 40, 0.06, 0.7];
    }],
    bicolor: [2, 'de dos caras', (v, r) => {
      const osc = r.pick([0x24160f, 0x1c1a20, 0x3a1a14]), cla = r.pick([0xd6cdbf, 0xcdd2da, 0xe0cbb0]);
      v.suelo.pal = varia(r, [mezcla(osc, cla, 0.35), mezcla(osc, cla, 0.65), cla, tinte(cla, 0, 1, 1.08), osc, tinte(osc, 0.02, 1, 1.5)]);
      v.suelo.tono = [r.range(0.42, 0.62), 1, 0.55, 0.16]; v.relieve.base = [r.range(1, 1.7), 0.3, 9, 0.1]; v.relieve.crat = [r.range(3.4, 5), 0.24, 6, 0.7]; v.bump = 0.055;
    }],
    montanoso: [3, 'de cordilleras', (v, r) => {
      v.suelo.pal = varia(r, r.pick([PALETAS.luna[0], PALETAS.luna[2], PALETAS.luna[1]])); v.relieve.base = [r.range(1.1, 1.9), r.range(0.4, 0.8), 9, 0.5];
      v.relieve.mont = [r.range(0.7, 1.05), r.range(1.3, 2.2), r.range(1.6, 2.6), r.range(0.65, 1)]; v.relieve.eros = [r.range(0.05, 0.08), r.range(16, 24), 5, 1.2];
      v.suelo.hielo = r.chance(0.6) ? [r.range(0.12, 0.3), 1, r.range(0.4, 0.8), 0] : [0, 1, 0, 0]; v.bump = r.range(0.06, 0.085); v.suelo.tono2 = [0, 40, -0.12, 0.9];
    }],
    erosionado: [2, 'de valles secos', (v, r) => {
      v.suelo.pal = varia(r, r.pick([PALETAS.luna[1], PALETAS.luna[3], PALETAS.estratos[2]])); v.relieve.can = [r.range(0.28, 0.45), r.range(0.9, 1.5), r.range(0.08, 0.14), 0];
      v.relieve.terr = [r.range(7, 11), 0.22, 0.6, 0.4]; v.relieve.eros = [r.range(0.06, 0.09), r.range(15, 22), 5, 0.9]; v.relieve.crat = [6, 0.10, 3, 0.3]; v.suelo.tono2 = [0.25, r.range(28, 48), -0.08, 0.8]; v.bump = 0.06;
    }],
  },
  desertico: {
    marciano: [4, 'de óxido, con volcanes y un gran cañón', (v, r) => {
      v.suelo.pal = varia(r, r.pick(PALETAS.marte)); v.suelo.tono = [r.range(0.7, 1.1), 0.85, 0.7, 0.16]; volcanes(v, r, r.int(2, 4), [0.16, 0.34], r.range(0.7, 1)); granCanon(v, r); v.relieve.can = [r.range(0.22, 0.34), r.range(0.8, 1.3), 0.05, 0];
      v.relieve.crat = [r.range(4.5, 6.5), 0.14, 5, r.range(0.35, 0.6)]; v.relieve.base = [r.range(1, 1.7), 0.4, 9, 0.2]; v.suelo.hielo = [r.range(0.06, 0.16), 1, 0.05, r.range(0.5, 1)]; v.bump = 0.05;
      aire(v, r, 0xd9a877, r.range(0.22, 0.42), { ocaso: 0x86b4ff, mie: 0.12, H: 0.0075 }); if (r.chance(0.55)) nubes(v, r, { cob: r.range(-0.05, 0.12), cir: r.range(0.3, 0.7), color: 0xf4e6d8, opac: 0.7 });
      if (r.chance(0.5)) polvo(v, r, 0xcf9562);
    }],
    dunas: [3, 'de dunas infinitas', (v, r) => {
      v.suelo.pal = varia(r, r.pick(PALETAS.arena)); v.relieve.dun = [r.range(0.10, 0.17), r.range(24, 40), r.range(0.75, 1), 0]; v.relieve.viento = randomDir(r, -0.4, 0.4); v.relieve.base = [r.range(0.9, 1.6), 0.5, 8, 0.4];
      v.relieve.mont = [r.range(0.2, 0.45), 2, 2.4, r.range(0.15, 0.35)]; v.suelo.tono = [0.9, 0.7, 0.6, 0.10]; v.suelo.tono2 = [0, 40, 0.10, 1.1]; v.bump = r.range(0.045, 0.06); v.expo = 1.2;
      aire(v, r, 0xe8c08a, r.range(0.35, 0.65), { ocaso: r.chance(0.5) ? 0xff7a3a : 0x9ac0ff, mie: 0.16 }); if (r.chance(0.65)) polvo(v, r, v.suelo.pal[2]);
    }],
    mesas: [3, 'de mesetas y estratos', (v, r) => {
      v.suelo.pal = varia(r, r.pick(PALETAS.estratos)); v.relieve.terr = [r.range(6, 11), r.range(0.08, 0.16), 0.92, r.range(0.25, 0.45)]; v.relieve.can = [r.range(0.25, 0.4), r.range(1, 1.7), r.range(0.06, 0.11), 0]; granCanon(v, r);
      v.relieve.eros = [0.035, 26, 4, 0.9]; v.suelo.tono2 = [r.range(0.35, 0.6), r.range(34, 60), 0.02, 0.7]; v.suelo.tono = [0.8, 0.5, 0.4, 0.12]; v.bump = r.range(0.055, 0.075);
      aire(v, r, 0xd8a888, r.range(0.25, 0.5), { ocaso: 0xff8a50 }); if (r.chance(0.4)) nubes(v, r, { cob: r.range(0, 0.18), color: 0xfff2e6 });
    }],
    palido: [2, 'pálido, casi blanco', (v, r) => {
      v.suelo.pal = varia(r, [0x8a7f70, 0xc4b8a2, 0xe0d8c6, 0xf4efe2, 0x4c4038, 0xd8c4a0]); v.suelo.tono = [0.9, 0.9, 0.5, 0.10]; v.relieve.mont = [0.5, r.range(1.6, 2.6), 2.4, 0.4]; v.relieve.eros = [0.05, 22, 5, 1]; v.relieve.dun = [0.06, 36, 0.6, 0];
      v.relieve.viento = randomDir(r, -0.4, 0.4); v.expo = 1.0; v.bump = 0.055; aire(v, r, 0xcfd8ff, r.range(0.25, 0.5)); if (r.chance(0.5)) nubes(v, r, { cob: 0.1, cir: 0.6 });
    }],
    negro: [2, 'de arena volcánica negra', (v, r) => {
      v.suelo.pal = varia(r, [0x171416, 0x2c2628, 0x4a3d3a, 0x7a5f50, 0xa8502a, 0x241c22]); v.suelo.tono = [0.8, 0.8, 0.8, 0.2]; v.relieve.dun = [0.12, r.range(26, 38), 0.7, 0]; v.relieve.viento = randomDir(r, -0.4, 0.4); volcanes(v, r, r.int(3, 6), [0.1, 0.24], 0.8);
      v.relieve.can = [0.25, 1.3, 0.05, 0]; v.expo = 1.75; v.bump = 0.06; aire(v, r, 0xb0a0c0, r.range(0.2, 0.4)); if (r.chance(0.4)) polvo(v, r, 0x5a4a48);
    }],
    oasis: [3, 'con oasis y mares pequeños', (v, r) => {
      vivo(v, r, { oceano: r.range(0.06, 0.16), clima: [r.range(0.78, 0.95), r.range(0.4, 0.65), 0.4, r.range(-0.32, -0.18)], plataforma: 0.8, cont: null, rios: 0.8 }); v.relieve.base = [r.range(1.3, 2), 0.5, 9, 0.4];
      v.relieve.mont = [0.55, 1.8, 2.2, 0.5]; v.relieve.eros = [0.06, 20, 5, 1]; v.relieve.dun = [0.07, 34, 0.6, 0]; v.relieve.viento = randomDir(r, -0.4, 0.4); v.bump = 0.055;
      aire(v, r, 0x9ab8f0, r.range(0.5, 0.8)); nubes(v, r, { cob: r.range(0.02, 0.2), cir: 0.5 });
    }],
  },
  oceanico: {
    global: [3, 'sin continentes', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.975, 0.993), clima: X.clima(r.range(0.55, 0.8), 0.7, 0.4, 0.1), plancton: r.range(0.3, 0.8), fantasia: X.fan, plataforma: 0.5 }); v.relieve.cont = undefined; volcanes(v, r, 8, [0.04, 0.1], 1.6); v.bump = 0.05;
      aire(v, r, 0x5f95ff, r.range(0.9, 1.15)); nubes(v, r, { cob: r.range(0.30, 0.48), cic: r.int(1, 3), cel: r.range(0.3, 0.8) });
    }],
    plancton: [3, 'teñido de plancton', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.9, 0.96), clima: X.clima(r.range(0.5, 0.75), 0.7, 0.4, 0.1), plancton: 1, plataforma: 0.9, mar: r.pick([[0x03222e, 0x1f9f9a], [0x052a3c, 0x36b0a8], [0x1a0c3a, 0x8a4fc0]]), fantasia: X.fan }); v.bump = 0.05;
      aire(v, r, 0x6aa8ff, r.range(0.8, 1.1)); nubes(v, r, { cob: r.range(0.16, 0.34), cic: r.int(0, 2), cir: 0.4 });
    }],
    tormentoso: [2, 'de huracanes permanentes', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.93, 0.98), clima: X.clima(0.75, 0.6, 0.4, 0.2), fantasia: X.fan }); aire(v, r, 0x6a8ff0, 1.1);
      nubes(v, r, { cob: r.range(0.40, 0.55), cic: 6, cicOpt: { rad: [0.14, 0.34], lat: [0.08, 0.6] }, color2: 0xa8b2c8, cir: 0.8 }); rayos(v, r, { n: 8, ritmo: 0.7 });
    }],
    banquisa: [2, 'medio helado', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.88, 0.95), clima: X.clima(r.range(0.28, 0.4), r.range(0.55, 0.8), 0.4, 0.1), fantasia: X.fan }); aire(v, r, 0x86b0ff, 0.9); nubes(v, r, { cob: r.range(0.25, 0.42), cic: r.int(0, 2), color: 0xf6f9ff });
    }],
  },
  archipielago: {
    volcanico: [3, 'de islas volcánicas', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.86, 0.93), clima: X.clima(r.range(0.65, 0.85), 0.55, 0.45, 0.2), plataforma: 0.75, plancton: r.range(0.2, 0.6), fantasia: X.fan, cont: null }); v.relieve.base = [r.range(2.2, 3.2), 0.4, 9, 0.2]; volcanes(v, r, 8, [0.07, 0.2], 1.3); v.relieve.mont = [0.5, 1.8, 2, 0.5];
      v.relieve.eros = [0.04, 26, 4, 1]; aire(v, r, 0x62a4ff, 1); nubes(v, r, { cob: r.range(0.18, 0.36), cic: r.int(0, 2) }); v.bump = 0.05;
    }],
    atolones: [3, 'de atolones y lagunas', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.9, 0.95), clima: X.clima(r.range(0.75, 0.9), 0.4, 0.3, 0.1), plataforma: 1, plancton: 0.3, mar: [0x052a4a, 0x3fd0c0], fantasia: X.fan, cont: null }); v.suelo.agua[1] = X.fan ? 0xb070e0 : tinte(0x46cfc4, r.range(-0.03, 0.03));
      v.relieve.base = [r.range(3, 4.4), 0.45, 8, 0]; v.relieve.terr = [r.range(5, 7), 0.2, 0.7, 0.3]; v.bump = 0.035; aire(v, r, 0x74b4ff, 0.9); nubes(v, r, { cob: r.range(0.12, 0.28), cir: 0.3 });
    }],
    laberinto: [2, 'de canales y estrechos', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.55, 0.68), clima: X.clima(r.range(0.6, 0.85), 0.6, 0.4, 0.15), plataforma: 0.6, fantasia: X.fan, cont: null }); v.relieve.base = [r.range(2.4, 3.2), 0.5, 9, 0.2]; v.relieve.can = [0.5, r.range(1.1, 1.6), 0.16, 0]; v.bump = 0.05;
      aire(v, r, 0x6aa0ff, 0.95); nubes(v, r, { cob: r.range(0.2, 0.38), cic: r.int(0, 1) });
    }],
  },
  continental: {
    templado: [4, 'con selvas, desiertos y hielos', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.55, 0.72), clima: X.clima(r.range(0.66, 0.78), r.range(0.72, 0.95), 0.6, r.range(-0.05, 0.1)), fantasia: X.fan }); v.relieve.mont = [r.range(0.5, 0.75), r.range(1.5, 2.2), 2, r.range(0.4, 0.6)]; v.relieve.eros = [0.05, 22, 5, 1];
      aire(v, r, 0x5f92ff, r.range(0.95, 1.15)); nubes(v, r, { cob: r.range(0.26, 0.42), cic: r.int(1, 4), cel: r.range(0, 0.6) });
    }],
    pangea: [2, 'con un supercontinente', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.55, 0.66), clima: X.clima(r.range(0.7, 0.82), 0.7, 0.6, -0.12), fantasia: X.fan, roja: true }); v.relieve.base = [r.range(0.62, 0.8), r.range(0.3, 0.5), 10, 0.3]; v.relieve.mont = [0.8, r.range(2.6, 3.6), 2, 0.55]; v.relieve.eros = [0.05, 22, 5, 1];
      aire(v, r, 0x6a96ff, 1); nubes(v, r, { cob: r.range(0.2, 0.36), cic: r.int(1, 3) });
    }],
    tectonico: [2, 'de cordilleras en los bordes', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.48, 0.62), clima: X.clima(r.range(0.6, 0.75), 0.8, 0.7, 0), fantasia: X.fan }); v.relieve.plac = [r.range(1.8, 2.6), 0.25, r.range(0.8, 1.2), 0.15]; v.relieve.mont = [0.7, r.range(2, 3), 2, 0.3]; v.relieve.eros = [0.05, 20, 5, 1.1];
      aire(v, r, 0x5f8cff, 1); nubes(v, r, { cob: r.range(0.24, 0.4), cic: r.int(0, 3) }); v.bump = 0.065;
    }],
    sabana: [2, 'de sabanas doradas', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.45, 0.6), clima: X.clima(r.range(0.75, 0.88), 0.6, 0.5, -0.1), veg: r.pick([0x8a7a2a, 0x9a6a2a, 0xa08038]), arena: 0xd8a860, fantasia: X.fan, roja: true }); v.relieve.mont = [0.5, 1.8, 2, 0.45]; v.relieve.eros = [0.045, 22, 4, 1];
      aire(v, r, 0x7aa0ff, 0.9, { ocaso: 0xff7a3a }); nubes(v, r, { cob: r.range(0.14, 0.3), cic: r.int(0, 2) });
    }],
  },
  vergel: {
    selva: [3, 'de selva casi total', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.35, 0.52), clima: X.clima(r.range(0.72, 0.86), 0.5, 0.4, r.range(0.22, 0.36)), fantasia: X.fan }); v.relieve.mont = [0.5, 1.9, 2, 0.4]; v.relieve.eros = [0.05, 20, 5, 1]; aire(v, r, 0x6aa8f0, 1.05); nubes(v, r, { cob: r.range(0.34, 0.5), cel: 0.5, cic: r.int(0, 2) });
    }],
    lagos: [3, 'de mil lagos', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.3, 0.42), clima: X.clima(r.range(0.58, 0.72), 0.6, 0.5, r.range(0.1, 0.25)), plataforma: 0.8, fantasia: X.fan, cont: null }); v.relieve.base = [r.range(2.6, 3.8), r.range(0.22, 0.36), 10, 0.1]; v.relieve.mont = [0.3, 1.4, 2, 0.3]; v.bump = 0.045;
      aire(v, r, 0x74a4ff, 1); nubes(v, r, { cob: r.range(0.24, 0.4), cic: r.int(0, 1) });
    }],
    floral: [2, 'cubierto de flores', (v, r) => {
      vivo(v, r, { oceano: r.range(0.4, 0.58), clima: [r.range(0.6, 0.75), 0.6, 0.45, 0.18], fantasia: true, veg: r.pick([0xb0487a, 0x8a4fb0, 0xc0683a, 0xa84a9a]) }); v.relieve.mont = [0.45, 1.8, 2, 0.4]; v.relieve.eros = [0.045, 22, 4, 1]; aire(v, r, r.pick([0xb08aff, 0x8ab0ff, 0xff9ac8]), 1); nubes(v, r, { cob: r.range(0.2, 0.38), cic: r.int(0, 2) });
    }],
  },
  tundra: {
    lagos: [3, 'de lagos helados', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.28, 0.42), clima: X.clima(r.range(0.30, 0.40), r.range(0.3, 0.5), 0.35, 0.05), fantasia: X.fan, cont: null }); v.relieve.base = [r.range(2.2, 3.2), r.range(0.2, 0.36), 10, 0.1]; v.relieve.mont = [0.35, 1.6, 2, 0.35]; aire(v, r, 0x8ab0ff, 0.8); nubes(v, r, { cob: r.range(0.2, 0.36), color: 0xf4f7ff });
    }],
    glaciar: [3, 'de glaciares en marcha', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.42, 0.58), clima: X.clima(r.range(0.24, 0.32), r.range(0.35, 0.5), 0.5, 0), fantasia: X.fan }); v.relieve.mont = [0.8, 1.7, 2, 0.65]; v.relieve.eros = [0.07, 18, 5, 1.1]; v.bump = 0.07; aire(v, r, 0x90b8ff, 0.8); nubes(v, r, { cob: r.range(0.22, 0.4), color: 0xf4f7ff, cic: r.int(0, 2) });
    }],
    estepa: [2, 'de estepas frías', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.2, 0.35), clima: X.clima(r.range(0.38, 0.48), r.range(0.35, 0.5), 0.4, -0.12), veg: r.pick([0x7a7038, 0x6a7048, 0x8a6a40]), fantasia: X.fan }); v.relieve.mont = [0.5, 1.8, 2, 0.45]; v.relieve.eros = [0.05, 20, 5, 1]; aire(v, r, 0x8aaeff, 0.8); nubes(v, r, { cob: r.range(0.15, 0.32), color: 0xf4f7ff });
    }],
  },
  pantanoso: {
    cienaga: [3, 'de ciénagas', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.42, 0.55), clima: X.clima(r.range(0.62, 0.8), 0.35, 0.3, 0.32), mar: X.fan ? null : r.pick([[0x10180c, 0x3a4a24], [0x161408, 0x4a4420]]), plancton: 0.7, turbio: 1, plataforma: 0.9, rios: 1, fantasia: X.fan, cont: null }); v.relieve.base = [r.range(2.8, 4), 0.38, 9, 0]; v.bump = 0.03; v.brilloAgua = 0.6;
      aire(v, r, 0xa8c89a, 1, { mie: 0.16 }); nubes(v, r, { cob: r.range(0.36, 0.5), color: 0xe8ecdc, cel: 0.7 }); if (r.chance(0.8)) rayos(v, r, {});
    }],
    manglar: [2, 'de manglares y ríos lentos', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.3, 0.42), clima: X.clima(r.range(0.72, 0.86), 0.3, 0.3, 0.34), plancton: 0.6, turbio: 0.8, rios: 1, fantasia: X.fan, cont: null }); v.relieve.base = [r.range(2, 3), 0.34, 9, 0.1]; v.relieve.can = [0.3, r.range(1.4, 2), 0.10, 0]; v.bump = 0.035;
      aire(v, r, 0x9ac8a8, 1, { mie: 0.15 }); nubes(v, r, { cob: r.range(0.3, 0.46), color: 0xeef0e4 }); if (r.chance(0.7)) rayos(v, r, {});
    }],
    niebla: [2, 'bajo niebla perpetua', (v, r, X) => {
      vivo(v, r, { oceano: r.range(0.4, 0.55), clima: X.clima(0.6, 0.3, 0.3, 0.35), turbio: 1, fantasia: X.fan, cont: null }); v.relieve.base = [r.range(2.4, 3.4), 0.36, 9, 0]; v.bump = 0.035; aire(v, r, 0xc0d0c0, 1.25, { mie: 0.2, H: 0.010 }); nubes(v, r, { cob: 0.42, velo: r.range(0.35, 0.55), color: 0xdfe6da, relieve: 1 }); if (r.chance(0.6)) rayos(v, r, { int: 0.9 });
    }],
  },
  volcanico: {
    calderas: [3, 'de calderas y volcanes escudo', (v, r, X) => {
      v.suelo.pal = varia(r, r.pick(PALETAS.basalto)); volcanes(v, r, r.int(5, 8), [0.12, 0.32], r.range(0.8, 1.1)); v.suelo.lava = [r.range(0.08, 0.16), r.range(0.45, 0.8), r.range(8, 13), 0]; X.lava(v, r); v.relieve.mont = [0.3, 2.2, 2, 0.4]; v.bump = 0.06; v.expo = 1.35;
      aire(v, r, X.fan ? 0xb06aff : 0xff9a6a, r.range(0.25, 0.5), { ocaso: 0xff5a2a, mie: 0.14 }); if (r.chance(0.6)) nubes(v, r, { cob: r.range(-0.02, 0.16), color: 0x6a5c58, color2: 0x3a322f, cir: 0.3 });
    }],
    coladas: [3, 'surcado de ríos de lava', (v, r, X) => {
      v.suelo.pal = varia(r, r.pick(PALETAS.basalto)); v.suelo.lava = [r.range(0.14, 0.26), 1, r.range(7, 11), 0]; X.lava(v, r); v.relieve.mont = [0.55, 1.7, 2, 0.55]; v.relieve.eros = [0.05, 20, 5, 1]; volcanes(v, r, r.int(2, 4), [0.08, 0.2], 0.9); v.bump = 0.065; v.expo = 1.35;
      aire(v, r, X.fan ? 0x9a6aff : 0xff8a5a, r.range(0.3, 0.6), { ocaso: 0xff5a2a, mie: 0.14 }); if (r.chance(0.4)) nubes(v, r, { cob: r.range(0, 0.18), color: 0x5a4e4a, color2: 0x2e2826 }); if (v.nubes && r.chance(0.5)) rayos(v, r, { color: 0xffc8a0 });
    }],
    grietas: [2, 'abierto por grietas ardientes', (v, r, X) => {
      v.suelo.pal = varia(r, r.pick(PALETAS.basalto)); v.relieve.plac = [r.range(2.4, 4), 0.35, 0.5, 0.9]; v.suelo.lava = [r.range(0.16, 0.24), 0.5, r.range(9, 14), 0]; X.lava(v, r); v.bump = 0.06; v.expo = 1.35; aire(v, r, X.fan ? 0xc06aff : 0xff7a4a, r.range(0.25, 0.5), { ocaso: 0xff5a2a, mie: 0.13 });
    }],
    ceniza: [2, 'cubierto de ceniza', (v, r, X) => {
      v.suelo.pal = varia(r, [0x2c2a2c, 0x4c484a, 0x716c6c, 0x9c9694, 0x3a3436, 0x5c4a44]); volcanes(v, r, r.int(4, 7), [0.1, 0.26], 1); v.suelo.lava = [r.range(0.05, 0.10), 0.35, 10, 0]; X.lava(v, r); v.relieve.eros = [0.05, 22, 4, 1]; v.bump = 0.06; v.expo = 1.5;
      aire(v, r, 0xb8a8a0, 0.7, { ocaso: 0xff6a3a, mie: 0.18 }); nubes(v, r, { cob: r.range(0.18, 0.34), color: 0x8a807c, color2: 0x4a4442, turb: 1.8 }); if (r.chance(0.7)) rayos(v, r, { color: 0xffd0b0 });
    }],
  },
  magma: {
    oceano: [3, 'casi todo fundido', (v, r, X) => { v.suelo.pal = varia(r, r.pick(PALETAS.basalto)); v.suelo.lava = [r.range(0.68, 0.85), 0.6, r.range(5, 9), 0]; X.lava(v, r, 1.25); v.relieve.base = [r.range(1.2, 2), 0.5, 7, 0]; v.bump = 0.03; v.expo = 1.25; aire(v, r, X.fan ? 0xc070ff : 0xff8a4a, r.range(0.7, 1), { ocaso: 0xff4a1a, mie: 0.16, brillo: 0 }); }],
    placas: [2, 'de placas flotantes', (v, r, X) => { v.suelo.pal = varia(r, r.pick(PALETAS.basalto)); v.relieve.plac = [r.range(3.5, 5.5), 0.5, 0.2, 0.7]; v.suelo.lava = [r.range(0.48, 0.62), 0.5, r.range(8, 12), 0]; X.lava(v, r, 1.2); v.bump = 0.045; v.expo = 1.25; aire(v, r, X.fan ? 0xa070ff : 0xff7a3a, r.range(0.5, 0.9), { ocaso: 0xff4a1a, mie: 0.15, brillo: 0 }); }],
    hemisferio: [2, 'con un hemisferio fundido', (v, r, X) => { v.suelo.pal = varia(r, r.pick(PALETAS.basalto)); v.relieve.base = [r.range(0.55, 0.7), 0.35, 9, 0]; v.suelo.lava = [r.range(0.5, 0.6), 0.7, r.range(6, 10), 0]; X.lava(v, r, 1.25); v.relieve.crat = [5, 0.1, 4, 0.3]; v.bump = 0.045; v.expo = 1.25; aire(v, r, X.fan ? 0xb070ff : 0xff8a4a, r.range(0.4, 0.8), { ocaso: 0xff4a1a, mie: 0.15, brillo: 0 }); }],
  },
  invernadero: {
    acido: [3, 'de nubes de ácido', (v, r, X) => { X.velo(v, r, r.pick([0xf0dcae, 0xead0a0, 0xf4e4c4]), 0xc99a5a); }],
    coral: [2, 'de nubes coral', (v, r, X) => { X.velo(v, r, 0xf4c0a4, 0xc06a58); }],
    verdoso: [2, 'de nubes de cloro', (v, r, X) => { X.velo(v, r, 0xdce8a8, 0x8a9a48); }],
    violeta: [1.5, 'de nubes violetas', (v, r, X) => { X.velo(v, r, 0xdcc4f0, 0x7a58a8); }],
  },
  metano: {
    bruma: [3, 'escondido en bruma naranja', (v, r) => {
      v.suelo.pal = varia(r, [0x3a2412, 0x6a4420, 0x96682f, 0xc89a58, 0x2a1a10, 0xb08040]); v.relieve.dun = [0.08, 30, 0.6, 0]; v.relieve.viento = [0, 1, 0]; v.bump = 0.03; v.expo = 1.35;
      aire(v, r, 0xf0a048, r.range(1.5, 1.9), { H: 0.017, ocaso: 0xff7a2a, mie: 0.12, extF: 0.09, opaca: 1.4, brillo: 0.2 }); nubes(v, r, { cob: 0.3, velo: r.range(0.8, 0.95), color: 0xe0983f, color2: 0xb06a26, relieve: 0.5, cir: 0, sombra: 0.3 }); brumas(v, r, 0x9a7aff, 1, 0.085);
    }],
    lagos: [3, 'de lagos de metano', (v, r) => {
      v.suelo.pal = varia(r, [0x4a3018, 0x7a5228, 0xa87a40, 0xd8b070, 0x33241a, 0xc09058]); v.suelo.agua = [0x050303, 0x1a100a, 0x3a2412]; v.oceano = r.range(0.12, 0.28); v.brilloAgua = 1.3; v.relieve.can = [0.2, 1.5, 0.07, 0]; v.relieve.eros = [0.05, 24, 5, 0.9]; v.relieve.mont = [0.35, 2, 2, 0.35]; v.bump = 0.05;
      aire(v, r, 0xf0a850, r.range(0.8, 1.1), { H: 0.014, ocaso: 0xff8030, mie: 0.10 }); nubes(v, r, { cob: r.range(0.08, 0.24), color: 0xf0c080, cir: 0.3 }); brumas(v, r, 0xa08aff, 2, 0.05); if (r.chance(0.3)) rayos(v, r, { int: 0.7, ritmo: 3 });
    }],
    dunas: [2, 'de dunas de hollín', (v, r) => {
      v.suelo.pal = varia(r, [0x2a1a12, 0x54361e, 0x8a5c30, 0xc48e54, 0x1c1210, 0x9a6a3a]); v.relieve.dun = [0.14, r.range(26, 36), 0.85, 0]; v.relieve.viento = [r.range(-0.3, 0.3), 1, 0]; v.suelo.tono = [0.7, 0.85, 0.5, 0.14]; v.bump = 0.05; v.expo = 1.5; aire(v, r, 0xf0984a, r.range(0.8, 1.2), { H: 0.014, ocaso: 0xff7a2a }); nubes(v, r, { cob: 0.05, color: 0xf0b870 }); brumas(v, r, 0x9a7aff, 2, 0.05);
    }],
  },
  helado: {
    europa: [3, 'de hielo agrietado', (v, r) => {
      const g = r.pick([0x9a5a34, 0x8a4a3a, 0x5a6a9a, 0x7a3a5a]); v.suelo.pal = varia(r, [0xb0b8c4, 0xd0d4da, 0xe6e8ea, 0xf6f8fa, mezcla(g, 0xe8e4e0, 0.45), g]); v.suelo.tono = [r.range(0.8, 1.3), 0.7, 0.10, 0.08]; v.suelo.aguaP = [0, 0, r.range(0.75, 1), 0];
      v.relieve.base = [r.range(1, 1.6), 0.3, 7, 0]; v.relieve.lin = [28, r.range(0.007, 0.012), r.range(0.13, 0.2), r.range(0.10, 0.22)]; v.relieve.can = [0.05, 2.6, 0.035, 0]; v.bump = 0.05; v.expo = 0.95; aire(v, r, 0xa8c8ff, r.range(0.02, 0.12), { brillo: 0.1 });
    }],
    encelado: [3, 'con géiseres en el polo sur', (v, r) => {
      v.suelo.pal = varia(r, [0xc0d4e4, 0xdce8f0, 0xf0f5f8, 0xfafcfd, 0xa8d0e0, 0x5aa8c8]); v.suelo.tono = [1.1, 0.5, 0.05, 0.05]; v.suelo.aguaP = [0, 0, 0.8, 0]; v.relieve.lin = [16, r.range(0.012, 0.02), 0.16, 0.12]; v.relieve.crat = [6, 0.12, 5, 0.4]; v.bump = 0.05; v.expo = 0.85;
      v.penachos = Array.from({ length: r.int(6, 10) }, () => ({ dir: randomDir(r, -1, -0.93), alto: r.range(0.28, 0.6), ancho: r.range(0.10, 0.2), tipo: 0, sem: r() })); v.penachoCol = 0xdfeeff; aire(v, r, 0xbfdcff, r.range(0.05, 0.14), { brillo: 0 }); v.geiseres = true;
    }],
    pluton: [3, 'con una llanura clara y brumas azules', (v, r) => {
      v.suelo.pal = varia(r, [0x6a4030, 0xa07a5c, 0xd0b898, 0xf0e4d0, 0x3a1c18, 0xf2e8d8]); v.suelo.tono = [r.range(0.55, 0.8), 1, 0.95, 0.12]; v.relieve.pol = [r.range(16, 26), 0.10, 0.07, r.range(0.4, 0.6)]; v.relieve.mont = [0.5, 2.4, 2.2, 0.35]; v.relieve.crat = [5, 0.13, 5, 0.4]; v.bump = 0.055; v.expo = 1.05;
      aire(v, r, 0x7aa8ff, 0.16, { ocaso: 0xffb080, brillo: 0 }); brumas(v, r, 0x6a9aff, 3, 0.024);
    }],
    triton: [2, 'de casquete rosado', (v, r) => {
      v.suelo.pal = varia(r, [0x8a8a92, 0xb0a8a8, 0xccc0bc, 0xe4d8d2, 0x9aa8b0, 0xd8a8a0]); v.suelo.tono = [1, 0.6, 0.6, 0.12]; v.relieve.can = [0.14, r.range(2.6, 3.4), 0.14, 0]; v.relieve.pol = [r.range(12, 18), 0.08, 0.12, 0.8]; v.suelo.hielo = [r.range(0.5, 0.75), 1.4, 0.1, 0]; v.suelo.hieloCol = 0xf0d4cc; v.bump = 0.05; v.expo = 1;
      v.penachos = Array.from({ length: r.int(2, 4) }, () => ({ dir: randomDir(r, -0.9, -0.5), alto: r.range(0.08, 0.14), ancho: r.range(0.04, 0.07), tipo: 0, sem: r() })); v.penachoCol = 0xb0a8b0; aire(v, r, 0xa8c0ff, 0.12, { brillo: 0 }); brumas(v, r, 0x8ab0ff, 1, 0.02);
    }],
    ganimedes: [2, 'de terreno surcado y cráteres claros', (v, r) => {
      v.suelo.pal = varia(r, [0x5a5048, 0x8a8078, 0xb4aca2, 0xe0dcd4, 0x463c36, 0xc4c8cc]); v.suelo.tono = [r.range(1, 1.5), 1, 0.9, 0.14]; v.relieve.lin = [22, 0.018, 0.10, 0.06]; v.relieve.crat = [r.range(4, 5.5), 0.18, 6, 0.6]; jovenes(v, r, r.int(3, 6), [0.025, 0.05], 1); v.bump = 0.05; aire(v, r, 0xa8c8ff, 0.03, { brillo: 0 });
    }],
    glaciar: [3, 'de glaciares azules', (v, r) => {
      const h = r.pick([0.55, 0.52, 0.60, 0.72]); v.suelo.pal = varia(r, [col(h, 0.6, 0.26), col(h, 0.5, 0.52), col(h, 0.35, 0.78), col(h, 0.25, 0.93), col(h + 0.02, 0.5, 0.42), col(h, 0.7, 0.34)]); v.suelo.tono = [1.1, 0.5, 0.35, 0.08]; v.relieve.mont = [0.5, 1.7, 1.8, 0.6]; v.relieve.can = [0.24, r.range(1.6, 2.4), 0.06, 0]; v.relieve.eros = [0.05, 20, 5, 1];
      v.suelo.aguaP = [0, 0, 0, 0]; v.suelo.tono2 = [0, 40, -0.12, 1.1]; v.bump = 0.06; v.expo = 1; aire(v, r, 0x9ac4ff, r.range(0.25, 0.6)); if (r.chance(0.6)) nubes(v, r, { cob: r.range(0.02, 0.2), color: 0xf4f8ff });
    }],
  },
  ciudad: {
    dorada: [3, 'de luces doradas', (v, r, X) => { X.urbe(v, r, { luzA: 0xffc27a, luzB: 0xffe9c8, casco: [0x4a463f, 0x6e675c, 0x8a5a3a] }); }],
    neon: [2, 'de neón', (v, r, X) => { X.urbe(v, r, { luzA: r.pick([0xff5ac8, 0xff6a5a]), luzB: 0x4fd8ff, casco: [0x26283a, 0x3e4058, 0x5a3a7a] }); }],
    jardin: [2, 'entre reservas naturales', (v, r, X) => { X.urbe(v, r, { luzA: 0xffd8a0, luzB: 0xdff0ff, casco: [0x54565a, 0x7c7f82, 0x9a8a6a], ext: r.range(0.35, 0.5), verde: true }); }],
    industrial: [2, 'industrial, bajo la bruma', (v, r, X) => { X.urbe(v, r, { luzA: 0xff9a4a, luzB: 0xffd090, casco: [0x3a3230, 0x5a4c46, 0x7a3a24], bruma: true }); }],
  },
};

/* ---------- Mundos de un solo material (colores en RGB lineal) ---------- */
const MINERALES = {
  hierro: (v, r) => {
    v.suelo.mat = [[0.56, 0.57, 0.61], [0.26, 0.075, 0.022], [0.44, 0.19, 0.065]]; v.suelo.matP = [r.range(20, 34), r.range(-0.18, 0.16), 0, 0]; v.suelo.patron = 0; v.metal = { a: [1, r.range(0.40, 0.52), 0, 0], b: [0, 0, 1.6, 0.85] };
    r.pick([() => { v.relieve.crat = [r.range(3.6, 5), 0.24, 6, 0.75]; v.varianteNombre = 'acribillado'; }, () => { v.relieve.plac = [r.range(2.4, 3.6), 0.45, 0.9, 0.5]; v.relieve.mont = [0.4, 2.2, 2, 0.4]; v.varianteNombre = 'de placas de metal'; }, () => { v.relieve.terr = [r.range(6, 9), 0.1, 0.9, 0.3]; v.relieve.crat = [6, 0.10, 4, 0.3]; v.varianteNombre = 'de terrazas de metal'; }])();
    v.bump = 0.06; v.expo = 1.5;
  },
  oro: (v, r) => {
    v.suelo.mat = [r.pick([[1, 0.70, 0.27], [1, 0.62, 0.22], [1, 0.78, 0.42]]), [0.78, 0.74, 0.68], [0.2, 0.1, 0.02]]; v.suelo.patron = 1; v.metal = { a: [1, r.range(0.30, 0.42), 0, 0], b: [0, 0, 1.6, 1.0] };
    r.pick([() => { v.relieve.base = [r.range(1, 1.5), 1.1, 5, 0]; v.relieve.mont = [0.6, 1.4, 1, 0.9]; v.varianteNombre = 'de pliegues suaves'; }, () => { v.relieve.crat = [4, 0.22, 5, 0.6]; v.varianteNombre = 'con cráteres'; }, () => { v.relieve.mont = [0.9, 2, 2.2, 0.8]; v.relieve.eros = [0.06, 20, 5, 1]; v.varianteNombre = 'en pepita'; }])(); v.bump = 0.07; v.expo = 1.3;
  },
  cobre: (v, r) => {
    v.suelo.mat = [[0.93, 0.52, 0.38], r.pick([[0.10, 0.42, 0.33], [0.08, 0.36, 0.42], [0.16, 0.46, 0.28]]), [0.30, 0.11, 0.055]]; v.suelo.matP = [0, r.range(-0.08, 0.2), 0, 0]; v.suelo.patron = 2; v.metal = { a: [1, r.range(0.36, 0.5), 0, 0], b: [0, 0, 1.5, 0.95] };
    r.pick([() => { v.relieve.can = [0.35, 1.2, 0.10, 0]; v.varianteNombre = 'de cauces verdes'; }, () => { v.relieve.mont = [0.7, 1.8, 2, 0.7]; v.relieve.eros = [0.05, 20, 5, 1]; v.varianteNombre = 'de crestas rojas'; }, () => { v.relieve.crat = [4, 0.22, 6, 0.7]; v.varianteNombre = 'de cráteres con pátina'; }])(); v.bump = 0.06; v.expo = 1.35;
  },
  diamante: (v, r) => {
    const t = r.pick([[[0.36, 0.44, 0.56], [0.80, 0.88, 0.96], [0.20, 0.28, 0.50], 'incoloro'], [[0.56, 0.26, 0.40], [0.98, 0.70, 0.82], [0.40, 0.14, 0.30], 'rosa'], [[0.56, 0.44, 0.12], [1, 0.88, 0.48], [0.45, 0.28, 0.05], 'ámbar'], [[0.16, 0.24, 0.62], [0.55, 0.70, 1], [0.08, 0.12, 0.45], 'azul']]);
    v.suelo.mat = t.slice(0, 3); v.varianteNombre = `de diamante ${t[3]}`; v.suelo.matP = [0, r.range(-0.28, -0.08), 0, 0]; v.suelo.patron = 3; const b = 0.75; v.relieve.fac = [r.range(5, 9), 1 / b, r.range(0.15, 0.35), 0]; v.relieve.base = [2, 0.4, 7, 0]; v.bump = b;
    v.metal = { a: [0.86, 0.16, 1, 0], b: [0.06, 0.08, 1.1, 0.22] }; v.expo = 1.35;
  },
  obsidiana: (v, r) => {
    v.suelo.mat = [[0.010, 0.009, 0.014], r.pick([[0.05, 0.022, 0.075], [0.06, 0.018, 0.012], [0.012, 0.045, 0.05]]), [0.10, 0.09, 0.10]]; v.suelo.matP = [r.range(8, 16), 0, 0, 0]; v.suelo.patron = 4; v.relieve.fac = [r.range(3.6, 6), 0.5, 0, 2]; v.bump = 0.16; v.metal = { a: [0, r.range(0.16, 0.26), 0, 0.2], b: [0, 0, 0.9, 0.55] }; v.expo = 1.5; v.varianteNombre = 'de vidrio negro';
  },
  sal: (v, r) => {
    v.suelo.mat = [[0.86, 0.80, 0.78], r.pick([[0.82, 0.60, 0.55], [0.70, 0.76, 0.86], [0.86, 0.74, 0.52]]), [0.5, 0.5, 0.5]]; v.suelo.patron = 5; v.relieve.pol = [r.range(13, 22), 0.12, 0.10, 1.15]; v.relieve.base = [r.range(1.2, 2), 0.4, 7, 0]; v.oceano = r.range(0.10, 0.26);
    v.suelo.agua = r.pick([[0xd0507a, 0x2fb0a8, 0xd8a030], [0xe07a9a, 0x7a50c0, 0x40b8c8], [0xc83a4a, 0x3a90b0, 0xe8a04a]]); v.bump = 0.05; v.metal = { a: [0, 0.55, 0, 0], b: [0.10, 0, 0.4, 0.2] }; v.expo = 0.82; aire(v, r, 0xb8c8ff, r.range(0.25, 0.5)); if (r.chance(0.3)) polvo(v, r, 0xf0e8e0); v.varianteNombre = 'de salares y lagunas de colores';
  },
  azufre: (v, r) => {
    v.suelo.mat = [[0.78, 0.60, 0.10], [0.70, 0.36, 0.06], [0.82, 0.80, 0.62]]; v.suelo.patron = 6; v.suelo.pal = [0x5a4a20, 0xb09030, 0xe0c050, 0xf0e8c0, r.pick([0xb03a1a, 0xc05a2a]), 0x8a6a2a]; v.suelo.hieloCol = 0xf4f0e0; v.relieve.base = [r.range(1.4, 2.2), 0.6, 8, 0]; volcanes(v, r, 8, [0.045, 0.10], 0.2, 0.8); v.relieve.mont = [0.35, 2.6, 2.4, 0.25]; v.bump = 0.05;
    v.emisor = { color: 0xff6a1a, int: 1.4, blanco: 1.2 }; v.penachos = v.relieve.vol.v.slice(0, r.int(3, 5)).map((k) => ({ dir: k.slice(0, 3), alto: r.range(0.10, 0.2), ancho: r.range(0.12, 0.22), tipo: 1, sem: r() })); v.penachoCol = 0x9ab8ff; v.expo = 1.15; aire(v, r, 0xb8c8ff, r.range(0.05, 0.16), { brillo: 0.5 }); v.varianteNombre = 'de volcanes de azufre';
  },
  malaquita: (v, r) => { v.suelo.mat = [[0.008, 0.075, 0.035], [0.05, 0.40, 0.20], [0.42, 0.72, 0.52]]; v.suelo.matP = [r.range(1.8, 3.2), 0, 0, 0]; v.suelo.patron = 7; v.relieve.base = [r.range(1, 1.6), 0.8, 5, 0]; v.bump = 0.035; v.metal = { a: [0, r.range(0.22, 0.34), 0, 0], b: [0, 0, 1.2, 0.5] }; v.expo = 1.35; v.varianteNombre = 'de bandas concéntricas'; },
  ambar: (v, r) => { v.suelo.mat = r.pick([[[0.55, 0.16, 0.012], [0.95, 0.46, 0.06], [0.22, 0.045, 0.006]], [[0.62, 0.10, 0.02], [0.95, 0.30, 0.05], [0.25, 0.02, 0.01]], [[0.40, 0.30, 0.03], [0.85, 0.70, 0.16], [0.15, 0.10, 0.01]]]); v.suelo.patron = 8; v.relieve.base = [r.range(0.9, 1.4), 0.5, 3, 0]; v.bump = 0.03; v.metal = { a: [0, 0.14, 0, 0], b: [0.9, 0, 1.4, 0.5] }; v.expo = 1.05; v.varianteNombre = 'de resina fósil'; },
  amatista: (v, r) => { v.suelo.mat = [[0.16, 0.035, 0.36], [0.60, 0.40, 0.92], [0.92, 0.55, 0.16]]; v.suelo.patron = 9; const b = 0.62; v.relieve.fac = [r.range(8, 13), 1 / b, r.range(0.35, 0.6), 0]; v.relieve.base = [2, 0.5, 6, 0]; v.bump = b; v.metal = { a: [0.45, 0.18, 0.9, 0], b: [0.45, 0, 1.8, 0.3] }; v.expo = 1.25; v.varianteNombre = 'de geodas abiertas'; },
  opalo: (v, r) => { const n = r.chance(0.5); v.suelo.mat = n ? [[0.03, 0.035, 0.06], [0.07, 0.06, 0.12], [0.02, 0.02, 0.03]] : [[0.62, 0.66, 0.72], [0.80, 0.74, 0.76], [0.60, 0.42, 0.34]]; v.suelo.patron = 10; v.relieve.base = [r.range(1, 1.6), 0.6, 4, 0]; v.bump = 0.03; v.metal = { a: [0, 0.2, 0, 0.12], b: [n ? 0.2 : 0.35, n ? 1.5 : 0.8, 1.2, 0.4] }; v.expo = n ? 1.6 : 0.84; v.varianteNombre = n ? 'de ópalo negro' : 'de ópalo lechoso'; },
  bismuto: (v, r) => { v.suelo.mat = [[0.62, 0.55, 0.60], [0.5, 0.5, 0.5], [0.5, 0.5, 0.5]]; v.suelo.patron = 11; v.relieve.fac = [r.range(3.6, 5.5), 0.42, r.range(7, 11), 1]; v.relieve.base = [2, 0.4, 5, 0]; v.bump = 0.22; v.metal = { a: [1, 0.30, 0, 0.35], b: [0, 0.12, 1.6, 1.0] }; v.expo = 1.35; v.varianteNombre = 'de cristales en escalera'; },
  marmol: (v, r) => { v.suelo.mat = r.pick([[[0.80, 0.78, 0.76], [0.16, 0.17, 0.20], [0.75, 0.55, 0.20]], [[0.03, 0.03, 0.035], [0.72, 0.70, 0.68], [0.80, 0.58, 0.20]], [[0.62, 0.40, 0.35], [0.20, 0.08, 0.07], [0.90, 0.84, 0.80]], [[0.16, 0.30, 0.24], [0.74, 0.82, 0.76], [0.80, 0.62, 0.24]]]); v.suelo.patron = 12; v.relieve.base = [r.range(1, 1.5), 0.5, 5, 0]; v.relieve.terr = r.chance(0.5) ? [r.range(4, 6), 0.06, 0.8, 0.2] : undefined; v.bump = 0.035; v.metal = { a: [0, 0.2, 0, 0], b: [0.12, 0, 1.1, 0.5] }; v.expo = 1.0; v.varianteNombre = 'veteado'; },
  mercurio: (v, r) => { v.suelo.mat = [r.pick([[0.76, 0.77, 0.80], [0.70, 0.74, 0.86], [0.82, 0.74, 0.78]]), [0.5, 0.5, 0.5], [0.5, 0.5, 0.5]]; v.suelo.patron = 13; v.relieve.base = [r.range(1.0, 1.7), 0.9, 3, 0]; v.bump = r.range(0.05, 0.08); v.metal = { a: [1, 0.13, 0, 0], b: [0, 0, 2.6, 0.9] }; v.expo = 1.25; v.varianteNombre = 'de metal líquido'; },
};

/* ---------- Gigantes ---------- */
const GASES = {
  joviano: [5, 'de bandas y gran mancha', (v, r) => { const h = r.range(-0.012, 0.012); v.gasP.pal = [0xe8dcc8, 0xc49a70, 0x9a6240, 0xb87a50, 0xf2ead8, 0xa8a49a].map((c) => tinte(c, h, r.range(0.85, 1.2))); v.gasP.ban = [r.range(13, 19), r.range(0.18, 0.34), r.range(0.6, 1), 0]; v.gasP.tur = [r.range(0.7, 1.1), r.range(3, 4.5), 0.9, 34]; v.gasP.ga2 = [1, 0.3, 0, 0]; return { roja: 0.85, n: [4, 7] }; }],
  saturnal: [3, 'pálido y sereno', (v, r) => { v.gasP.pal = varia(r, [0xe8d4a4, 0xdcc290, 0xceb07c, 0xe4cf9c, 0xf0e2bc, 0x9ab0b8]); v.gasP.ban = [r.range(16, 26), r.range(0.05, 0.14), 0.7, 0]; v.gasP.tur = [r.range(0.15, 0.35), 3, 0.35, 22]; v.gasP.ga2 = [0.7, 0.5, 0, 0.12]; if (r.chance(0.5)) v.gasP.hexa = [r.range(0.24, 0.34), 1, r.range(0, 6), 0]; return { n: [0, 2], achatado: 0.09, anillo: 'saturno' }; }],
  tormenta: [2, 'de tormentas oscuras', (v, r) => { const h = r.range(0.58, 0.76); v.gasP.pal = [col(h, 0.22, 0.44), col(h + 0.03, 0.28, 0.30), col(h - 0.04, 0.24, 0.22), col(h + 0.06, 0.20, 0.36), col(h, 0.18, 0.62), col(h + 0.1, 0.3, 0.5)]; v.gasP.ban = [r.range(8, 13), r.range(0.4, 0.7), 0.7, 0]; v.gasP.tur = [r.range(1.3, 1.9), r.range(2.4, 3.6), 1.1, 38]; v.gasP.ga2 = [1, 0.45, 0.25, 0]; return { n: [6, 8], rayos: 1 }; }],
  pastel: [2, 'en tonos pastel', (v, r) => { v.gasP.pal = varia(r, r.pick([[0xf4c8d4, 0xc8e4dc, 0xd8c8f0, 0xf4dcc0, 0xf8f0f0, 0xb0b8e0], [0xf0d0b8, 0xf4b8b0, 0xd8b0d0, 0xf8e4c8, 0xfff4ec, 0xc0a0d0], [0xc0e0e8, 0xd0c8f0, 0xe8d0e8, 0xb8d8d0, 0xf4f4fc, 0xa8b8e0]])); v.gasP.ban = [r.range(8, 14), r.range(0.3, 0.6), 0.8, 0]; v.gasP.tur = [r.range(0.7, 1.2), r.range(2.2, 3.4), 0.6, 34]; v.gasP.ga2 = [0.95, 0.5, 0.1, 0.05]; v.expo = 0.92; return { n: [1, 4] }; }],
  purpura: [2.5, 'púrpura', (v, r) => { const h = r.range(0.70, 0.80); v.gasP.pal = [col(h, 0.40, 0.62), col(h + 0.05, 0.45, 0.40), col(h - 0.05, 0.50, 0.30), col(h + 0.09, 0.45, 0.52), col(h, 0.35, 0.82), col(h - 0.1, 0.4, 0.6)]; v.gasP.ban = [r.range(10, 17), r.range(0.2, 0.5), 0.8, 0]; v.gasP.tur = [r.range(0.8, 1.3), 3.4, 0.9, 34]; v.gasP.ga2 = [1, 0.35, 0.15, 0]; return { n: [2, 6], roja: 0.3 }; }],
  esmeralda: [1.5, 'verde y dorado', (v, r) => { v.gasP.pal = varia(r, [0xb8c88a, 0x6a8a5a, 0x3a5a48, 0xc8a860, 0xe8ecc8, 0x8ab0a0]); v.gasP.ban = [r.range(10, 16), 0.3, 0.8, 0]; v.gasP.tur = [r.range(0.7, 1.2), 3.4, 0.9, 32]; v.gasP.ga2 = [1, 0.35, 0, 0]; return { n: [2, 5] }; }],
  carbon: [1.5, 'casi negro, con vetas de brasa', (v, r) => { v.gasP.pal = varia(r, [0x2c2422, 0x1a1618, 0x4a2c20, 0x120f12, 0x6a4430, 0x3a3436]); v.gasP.ban = [r.range(8, 14), 0.4, 0.8, 0]; v.gasP.tur = [1.2, 3, 1, 34]; v.gasP.ga2 = [1, 0.4, 0, 0]; v.expo = 2.1; v.gasP.termico = { color: 0xc03008, int: 0.14, blanco: 0 }; return { n: [2, 5], rayos: 0.6 }; }],
};
const HIELOS = {
  neptuniano: [4, 'azul profundo, con cirros blancos', (v, r) => { const h = r.range(0.585, 0.635); v.gasP.pal = [col(h, 0.72, 0.38), col(h - 0.015, 0.68, 0.42), col(h + 0.015, 0.76, 0.29), col(h - 0.02, 0.62, 0.47), col(h - 0.02, 0.55, 0.55), 0xe8f2ff]; v.gasP.ban = [r.range(6, 10), 0.2, 0.7, 0]; v.gasP.tur = [r.range(0.4, 0.8), 2.6, 0.5, 30]; v.gasP.ga2 = [0.8, 0.5, r.range(0.5, 0.95), 0.06]; return { oscura: 0.8, n: [1, 3] }; }],
  uraniano: [3, 'turquesa liso, tumbado', (v, r) => { const h = r.range(0.485, 0.53); v.gasP.pal = [col(h, 0.42, 0.66), col(h + 0.008, 0.40, 0.62), col(h - 0.008, 0.45, 0.69), col(h, 0.36, 0.64), col(h, 0.30, 0.78), 0xeaffff]; v.gasP.ban = [r.range(4, 7), 0.1, 0.4, 0]; v.gasP.tur = [0.15, 2.4, 0.2, 20]; v.gasP.ga2 = [0.55, 0.5, r.range(0, 0.25), 0.3]; v.gasP.polo = { color: col(h, 0.25, 0.82), int: r.range(0.5, 0.8) }; v.tumbado = true; v.expo = 1; return { n: [0, 1] }; }],
  lavanda: [2, 'lavanda', (v, r) => { const h = r.range(0.68, 0.76); v.gasP.pal = [col(h, 0.40, 0.62), col(h + 0.02, 0.38, 0.54), col(h - 0.03, 0.42, 0.46), col(h + 0.05, 0.34, 0.68), col(h, 0.28, 0.82), 0xf6f0ff]; v.gasP.ban = [r.range(6, 11), 0.25, 0.7, 0]; v.gasP.tur = [0.6, 2.6, 0.5, 30]; v.gasP.ga2 = [0.8, 0.5, 0.6, 0.1]; return { n: [1, 3], oscura: 0.5 }; }],
  marino: [2, 'verde mar, con remolinos', (v, r) => { const h = r.range(0.43, 0.48); v.gasP.pal = [col(h, 0.45, 0.42), col(h + 0.03, 0.5, 0.34), col(h - 0.02, 0.42, 0.52), col(h + 0.06, 0.5, 0.28), col(h, 0.3, 0.72), 0xf0fff8]; v.gasP.ban = [r.range(6, 10), 0.4, 0.8, 0]; v.gasP.tur = [1.1, 2.6, 0.8, 34]; v.gasP.ga2 = [0.9, 0.45, 0.4, 0.05]; return { n: [2, 5] }; }],
};
const CALIENTES = {
  brasa: [4, 'incandescente en su cara oculta', (v, r) => { v.gasP.pal = varia(r, [0x5a2a1a, 0x3a1812, 0x8a4422, 0x20100e, 0xc07a48, 0x6a3a28]); v.gasP.termico = { color: r.pick([0xff4a0c, 0xff6a14, 0xe83010]), int: r.range(0.6, 1), blanco: r.range(0.3, 0.7) }; v.expo = 1.7; return { n: [0, 3] }; }],
  zafiro: [2, 'azul, con lluvia de vidrio', (v, r) => { v.gasP.pal = varia(r, [0x24408a, 0x3a5cb8, 0x16244a, 0x5a7ad0, 0xb0c4f0, 0x8aa0e0]); v.gasP.termico = { color: r.pick([0xc03a7a, 0xff5a3a, 0x8a3aff]), int: r.range(0.4, 0.7), blanco: 0.15 }; return { n: [0, 2] }; }],
  hinchado: [2, 'hinchado y poco denso', (v, r) => { v.gasP.pal = varia(r, [0xd8b8a8, 0xc09a98, 0xe8d0b8, 0xb08a90, 0xf4e8dc, 0xd0b0b0]); v.gasP.termico = { color: 0xff5a28, int: r.range(0.35, 0.6), blanco: 0.1 }; return { n: [0, 2], hinchado: true }; }],
};
const BRUMOSOS = {
  crema: [2, 'de bruma crema', (v, r) => [0xd8cbb0, 0xcabb9e, 0xe4d9c2, 0xc2b294, 0xf0e8d6, 0xd0c8c0]],
  celeste: [3, 'de bruma celeste', (v, r) => { const h = r.range(0.54, 0.62); return [col(h, 0.30, 0.62), col(h + 0.02, 0.28, 0.55), col(h - 0.02, 0.32, 0.68), col(h, 0.26, 0.50), col(h, 0.22, 0.82), col(h, 0.2, 0.7)]; }],
  malva: [2, 'de bruma malva', (v, r) => { const h = r.range(0.74, 0.86); return [col(h, 0.24, 0.62), col(h + 0.03, 0.24, 0.52), col(h - 0.03, 0.26, 0.68), col(h, 0.22, 0.46), col(h, 0.2, 0.82), col(h, 0.2, 0.7)]; }],
  agua: [2, 'oceánico bajo vapor', (v, r) => { v.vapor = true; return [0x5a8aa8, 0x3a6a90, 0x8ab4c4, 0x2a5478, 0xe0eef2, 0xa0c8d0]; }],
};

/** Sortea una fila de la tabla; `pedida` la fuerza sin alterar el azar que viene después. */
function elige(r, tabla, pedida) {
  let k = r.weighted(Object.entries(tabla).map(([c, e]) => [c, e[0]]));
  if (tabla[pedida]) k = pedida;
  return [k, tabla[k]];
}

function anillo(r, clase) {
  const R = { inner: r.range(1.28, 1.55), outer: 0, opacity: 1, colorA: 0xd8c4a0, colorB: 0x6a5a48, freq: r.range(36, 90), tilt: r.range(-0.10, 0.10), yaw: 0, g: [r(), r(), r(), r(), r(), r()], estilo: 'mixto', huecos: [] };
  R.outer = R.inner + r.range(0.45, 1.1);
  for (let i = r.int(0, 3); i > 0; i--) R.huecos.push([r.range(0.15, 0.9), r.range(0.004, 0.02)]);
  if (clase === 'saturno') Object.assign(R, { estilo: 'saturno', inner: r.range(1.22, 1.32), outer: r.range(2.2, 2.45), opacity: r.range(1.1, 1.5), colorA: tinte(0xe0cba4, r.range(-0.02, 0.02)), colorB: 0x8a7458 });
  else if (clase === 'hielo') Object.assign(R, { colorA: 0xe4eef6, colorB: 0x7a90a8, opacity: r.range(0.9, 1.4), estilo: r.chance(0.5) ? 'saturno' : 'mixto' });
  else if (clase === 'oscuro') Object.assign(R, { estilo: 'hilos', colorA: 0x8a8486, colorB: 0x4a4648, opacity: r.range(0.9, 1.4), hilos: Array.from({ length: r.int(5, 11) }, () => [r.range(0.08, 0.95), r.range(0.003, 0.012), r.range(0.3, 1)]) });
  else if (clase === 'arcos') Object.assign(R, { estilo: 'hilos', colorA: 0xa09aa8, colorB: 0x5a5460, opacity: 1.2, hilos: [[0.25, 0.006, 0.5], [0.6, 0.006, 0.6], [0.92, 0.012, 1]], arcos: [r.range(0, 6), r.range(0, 6), r.range(0, 6)] });
  else if (clase === 'gema') Object.assign(R, { colorA: r.pick([0xb890ff, 0x7ad8e8, 0xff9ac0, 0xf0d070]), colorB: r.pick([0x5a3a9a, 0x2a6a8a, 0x9a3a5a, 0x8a5a2a]), opacity: r.range(0.8, 1.2) });
  else if (clase === 'polvo') Object.assign(R, { estilo: 'polvo', colorA: 0xc8a07a, colorB: 0x7a5a44, opacity: r.range(0.35, 0.6) });
  else Object.assign(R, { colorA: tinte(0xc8b090, r.range(-0.04, 0.04), r.range(0.5, 1.2)), colorB: 0x6a5c50, opacity: r.range(0.6, 1.1) });
  return R;
}

/** Aspecto completo de un planeta (datos puros). ctx: { temperatura, acoplado, radioKm, variante } */
function aspectoDe(tipo, r, esLuna = false, ctx = {}) {
  const v = base(tipo, r);
  const T = ctx.temperatura, fan = r.chance(esLuna ? 0.1 : 0.26);
  v.exotico = fan;
  const X = {
    fan,
    // clima base según la temperatura real si se conoce
    clima: (b, lat, alt, hum) => [Number.isFinite(T) ? Math.min(0.95, Math.max(0.08, (T + 34) / 76)) : b, lat, alt, hum],
    lava: (w, q, k = 1) => { const c = fan ? q.pick([0x8a2aff, 0x2a8aff, 0xff2a9a, 0x2affa0]) : q.pick([0xff4a0c, 0xff5a14, 0xff3a08, 0xff7a1a]); w.emisor = { color: c, int: q.range(1.0, 1.4) * k, blanco: q.range(1.1, 1.7) * k }; w.lavaFantasia = fan; },
    velo: (w, q, a, b) => {
      w.suelo.pal = varia(q, [0x5a3a22, 0x8a5c36, 0xa87a4a, 0xc8a070, 0x6a4a30, 0xb08a5a]); volcanes(w, q, 4, [0.1, 0.25], 0.7); w.expo = 1.05;
      aire(w, q, mezcla(a, 0xffffff, 0.2), q.range(1.2, 1.6), { H: 0.011, ocaso: mezcla(b, 0xff8a4a, 0.4), mie: 0.14, brillo: 0.6 });
      nubes(w, q, { cob: 0.6, velo: q.range(0.97, 1), esc: q.range(1.1, 1.8), turb: q.range(1.5, 2.6), color: a, color2: b, relieve: 0.9, cir: 0.2, cic: q.chance(0.4) ? 1 : 0, deriva: -0.02, viento: 0.03, alt: 0.012 }); if (q.chance(0.5)) rayos(w, q, { int: 0.8 });
    },
    urbe: (w, q, { luzA, luzB, casco, ext = q.range(0.72, 1), verde = false, bruma = false }) => {
      const s = w.suelo; s.cuerpo = 'ciudad'; s.urb = [q.range(2.1, 3.2), q.range(4, 6), q.range(0.10, 0.18), ext]; s.mat = casco; s.pal = [0x3a3a3c, 0x5a5a5e, 0x7a7a80, 0x9a9aa0, verde ? 0x4a6a34 : 0x4a5a3c, verde ? 0x34583a : 0x5a5a44]; s.agua = [0x0a2238, 0x1f5a74, 0x3a8a80]; s.tono2 = [0, 40, 0, 0.6];
      w.relieve.base = [1.6, 0.3, 5, 0]; w.bump = q.range(0.05, 0.075); w.ciudadA = luzA; w.ciudadB = luzB; w.expo = 1.35; w.trafico = { n: q.int(500, 900), rutas: q.int(10, 18), color: luzB, color2: luzA };
      aire(w, q, bruma ? 0xd0a078 : 0x7a9cf0, bruma ? 1.25 : q.range(0.7, 1), { ocaso: 0xff8a50, mie: bruma ? 0.2 : 0.11 }); nubes(w, q, { cob: bruma ? 0.3 : q.range(0.02, 0.24), color: bruma ? 0xd8b898 : 0xffffff, cir: 0.5 });
    },
  };

  if (VARIANTES[tipo]) {
    const [k, e] = elige(r, VARIANTES[tipo], ctx.variante);
    v.variante = k; v.varianteNombre = e[1];
    e[2](v, r, X);
    if (tipo === 'rocoso' && v.atm.fuerza === 0 && r.chance(0.55)) aire(v, r, r.pick([0xa8b8ff, 0xffd0a8, 0xd0c8ff]), r.range(0.06, 0.3), { brillo: 0.2, ocaso: r.pick([0xffa060, 0x9ac0ff]) });
  } else if (MINERALES[tipo]) {
    v.suelo.cuerpo = 'mineral'; v.variante = tipo;
    MINERALES[tipo](v, r);
    if (v.atm.fuerza === 0 && r.chance(0.6)) aire(v, r, r.pick([0xc8b8ff, 0xb0d0ff, 0xffd8b8]), r.range(0.05, 0.22), { brillo: 0.3 });
  } else {
    // Gigantes y mini-Neptunos
    v.type = 6;
    const G = (v.gasP = { ban: [12, 0.2, 0.7, 0], hexa: [0.3, 0, 0, 0], pal: [], tur: [0.8, 3, 0.8, 30], ga2: [1, 0.35, 0, 0], vort: [], polo: { color: 0x8a94a8, int: 0 }, termico: null, viento: r.range(0.03, 0.06), relieve: { gaseoso: 0.9, jupiter_caliente: 0.75, gigante_helado: 0.45, mini_neptuno: 0.35 }[tipo] ?? 0.7 });
    let extra = {};
    if (tipo === 'mini_neptuno') {
      const [k, e] = elige(r, BRUMOSOS, ctx.variante); v.variante = k; v.varianteNombre = e[1]; G.pal = varia(r, e[2](v, r));
      G.ban = [r.range(5, 9), 0.25, 0.6, 0]; G.tur = [r.range(0.3, 0.7), 2.4, 0.5, 26]; G.ga2 = [r.range(0.5, 0.8), 0.5, v.vapor ? 0.8 : r.range(0, 0.3), r.range(0.15, 0.4)]; v.expo = 1.05; extra = { n: [0, 2] };
    } else {
      const [k, e] = elige(r, tipo === 'gigante_helado' ? HIELOS : tipo === 'jupiter_caliente' ? CALIENTES : GASES, ctx.variante); v.variante = k; v.varianteNombre = e[1]; extra = e[2](v, r);
      if (tipo === 'jupiter_caliente') { G.ban = [r.range(5, 9), 0.35, 1, 0]; G.tur = [r.range(0.8, 1.3), 2.4, 0.9, 34]; G.ga2 = [1, 0.45, 0, 0]; }
    }
    G.ban[3] = r.range(0, 100);
    if (!G.polo.int && r.chance(0.5)) G.polo = { color: mezcla(G.pal[2], 0x7a8aa8, 0.5), int: r.range(0.25, 0.7) };
    // Vórtices: una gran mancha (roja u oscura) y óvalos menores
    const nV = r.int(...(extra.n ?? [0, 3])), lugares = reparte(r, 8, 0.42, -0.66, 0.66);
    if (extra.roja && r.chance(extra.roja)) { const y = r.range(-0.42, -0.28) * (r.chance(0.7) ? 1 : -1), a = r.range(0, 6.28), c = Math.sqrt(1 - y * y); G.vort.push({ dir: [c * Math.cos(a), y, c * Math.sin(a)], r: r.range(0.13, 0.2) * (y > 0 ? 1 : -1), color: tinte(tipo === 'gaseoso' && v.variante === 'joviano' ? 0xb4552e : G.pal[1], 0, 1.15), giro: 1 }); }
    if (extra.oscura && r.chance(extra.oscura)) { const y = r.range(-0.5, -0.2), a = r.range(0, 6.28), c = Math.sqrt(1 - y * y); G.vort.push({ dir: [c * Math.cos(a), y, c * Math.sin(a)], r: r.range(0.12, 0.18) * -1, color: tinte(G.pal[2], 0.01, 1.1, 0.5), giro: 1 }); }
    for (const d of lugares) { if (G.vort.length >= nV + (extra.roja || extra.oscura ? 1 : 0) || G.vort.length >= 8) break; if (G.vort.every((k) => Math.hypot(k.dir[0] - d[0], k.dir[1] - d[1], k.dir[2] - d[2]) > 0.42)) G.vort.push({ dir: d, r: r.range(0.045, 0.09) * (d[1] > 0 ? 1 : -1), color: r.chance(0.7) ? tinte(G.pal[4], 0, 0.8, 1.04) : tinte(G.pal[2], 0, 1.1, 0.8), giro: 1 }); }
    const m = mezcla(mezcla(G.pal[0], G.pal[1], 0.5), G.pal[4], 0.3);
    v.colorMedio = m; v.gasPal = G.pal.slice(0, 5); v.bands = G.ban[0];
    aire(v, r, tipo === 'jupiter_caliente' ? mezcla(m, 0x6a8aff, 0.35) : mezcla(m, 0xa8c0ff, 0.45), tipo === 'mini_neptuno' ? r.range(0.8, 1.1) : extra.hinchado ? 1 : r.range(0.4, 0.7), { H: extra.hinchado ? 0.016 : tipo === 'mini_neptuno' ? 0.010 : 0.0055, ocaso: mezcla(m, 0xff9a5a, 0.5), mie: 0.09, brillo: 0.15 });
    v.achatado = extra.achatado ?? (tipo === 'gaseoso' ? r.range(0.03, 0.065) : 0.018); v.spin = r.range(0.05, 0.11); v.claseAnillo = extra.anillo; v.probRayos = extra.rayos;
    v.bump = 0;
    if (v.tumbado) v.tilt = r.range(1.25, 1.65) * (r.chance(0.5) ? 1 : -1);
  }

  if (!v.gasP) {
    const c = v.suelo.mat ? C3(v.suelo.mat[0]).getHex() : v.suelo.cuerpo === 'clima' ? mezcla(v.suelo.agua[1], v.suelo.bio[4], 1 - v.oceano) : mezcla(v.suelo.pal[1], v.suelo.pal[2], 0.5);
    v.colorMedio = c;
    // Mundos enanos: demasiado pequeños para ser redondos
    if (ctx.radioKm && ctx.radioKm < 620 && tipo !== 'mercurio') v.forma = r.range(0.7, 1.15) * Math.min(1, 1.45 - ctx.radioKm / 620) * 0.42;
    if (v.forma) {
      v.relieve.irreg = [r.range(0.35, 0.8) * (r.chance(0.8) ? 1 : -0.6), r.range(0.8, 1.3), Math.min(0.5, v.bump / v.forma * 0.9), r.range(0, 1)];
      v.bump = v.forma; v.atm.fuerza = 0; v.atm.capas = []; v.nubes = null; v.penachos = null; v.brumaAlta = false;
    }
  }

  if (!esLuna) {
    const pA = { gaseoso: 0.6, gigante_helado: 0.5, jupiter_caliente: 0.2, mini_neptuno: 0.35, continental: 0.5, vergel: 0.45, oceanico: 0.5, archipielago: 0.35, tundra: 0.65, pantanoso: 0.3, helado: 0.2, desertico: 0.15, rocoso: 0.1, volcanico: 0.15, metano: 0.2, hierro: 0.5, ciudad: 0.3 }[tipo] ?? 0.06;
    if (r.chance(pA) && v.atm.fuerza > 0.05) aurora(v, r);
    const pR = v.probRayos ?? { gaseoso: 0.45, jupiter_caliente: 0.4, gigante_helado: 0.3, mini_neptuno: 0.25, oceanico: 0.45, continental: 0.5, vergel: 0.35, archipielago: 0.35, ciudad: 0.15 }[tipo] ?? 0;
    if (!v.rayos && (v.nubes || v.gasP) && r.chance(pR)) rayos(v, r, v.gasP ? { escala: 1.25, n: r.int(5, 9), color: r.pick([0xcfc0ff, 0xbfd8ff, 0xffe0c0]) } : {});
    const pAn = { gaseoso: 0.42, gigante_helado: 0.5, mini_neptuno: 0.14, helado: 0.14, diamante: 0.2, hierro: 0.12, amatista: 0.2, opalo: 0.15 }[tipo] ?? 0.07;
    if (v.claseAnillo === 'saturno' ? r.chance(0.92) : r.chance(pAn)) {
      v.anillos.push(anillo(r, v.claseAnillo ?? (tipo === 'gigante_helado' ? r.weighted([['oscuro', 5], ['arcos', 2], ['hielo', 2]]) : tipo === 'helado' ? 'hielo' : fan ? 'gema' : r.weighted([['roca', 5], ['hielo', 3], ['polvo', 2], ['gema', 1]]))));
    }
  }
  return v;
}

/** Campos de la v2 que siguen leyendo otros módulos. */
function compat(v) {
  const s = v.suelo;
  v.rings = v.anillos[0] ?? null;
  v.colors = v.gasP ? v.gasP.pal : s.cuerpo === 'clima' ? [s.agua[0], s.agua[1], s.bio[6], s.bio[4], s.bio[5], s.pal[3]] : [s.agua[0], s.agua[1], ...s.pal.slice(0, 4)];
  v.sea = v.oceano > 0 ? Math.min(0.72, Math.max(0.2, 0.28 + v.oceano * 0.45)) : -1;
  v.atmoColor = v.atm.color; v.atmoStrength = Math.min(1.6, v.atm.fuerza); v.clouds = v.nubes ? Math.max(0, Math.min(1, v.nubes.velo || v.nubes.cob + 0.1)) : 0; v.cloudColor = v.nubes?.color ?? 0xffffff;
  v.aurora = v.auroras ? 1 : 0; v.auroraColor = v.auroras?.[0].color ?? 0x66ffaa; v.lightning = v.rayos ? 1 : 0; v.lava = s.lava ? 1 : 0; v.ice = s.hielo[0]; v.emissive = v.emisor?.color ?? 0; v.dust = v.nubes?.polvo ? 1 : 0;
  v.gasPal ??= [0xccbbaa, 0xaa8866, 0x886644, 0xddccbb, 0xffeedd];
  return v;
}

/* ================================================================== */
/*  Pistas para bajar a pie (modulos/superficies)                       */
/* ================================================================== */
// `meta.superficie` dice qué hay en el suelo de los tipos que aquel módulo no conoce. Los colores salen del
// aspecto del planeta, así que al aterrizar se pisa lo mismo que se veía desde la nave. Los tipos clásicos no la
// llevan: allí ya se deduce todo de `visual.colors`.

const hexDe = (c) => C3(c).getHex();
const SUELOS = {
  continental: (v) => ({ arq: 'vergel', suelo: 'hierba y tierra', paleta: v.colors.slice(2, 6), agua: true, relieve: 0.65, rugosidad: 0.5, particulas: ['polen'], fauna: ['pastadores', 'bandadas', 'voladores'],
    flora: v.variante === 'sabana' ? ['hierba', 'arbustos', 'arboles'] : ['arboles', 'hierba', 'flores', 'arbustos', 'coniferas'], rocas: ['rocas', 'cantos', 'monolitos'],
    biomas: v.variante === 'sabana' ? ['sabana dorada', 'charcas'] : ['praderas', 'bosques', 'costa'] }),
  magma: (v) => ({ arq: 'volcan', suelo: 'costra de basalto', paleta: v.suelo.pal, lava: 0.46, relieve: 0.5, rugosidad: 0.7, particulas: ['brasas', 'ceniza'], flora: ['ninguna'], fauna: ['ninguna'], rocas: ['columnas', 'agujas', 'rocas'], biomas: ['orilla del océano de magma'] }),
  invernadero: (v) => ({ arq: 'desierto', suelo: 'roca comida por el ácido', paleta: v.suelo.pal, relieve: 0.4, rugosidad: 0.45, particulas: ['polvo'], clima: ['niebla'], flora: ['ninguna'], fauna: ['ninguna'], rocas: ['rocas', 'cantos', 'pinaculos'],
    niebla: { color: hexDe(v.nubes?.color ?? v.atm.color), densidad: 0.9 }, biomas: ['llanura bajo nubes de ácido'] }),
  metano: (v) => ({ arq: 'desierto', suelo: 'arena de hollín helado', paleta: v.suelo.pal, liquido: v.sea > 0 ? { tipo: 'metano', color: hexDe(v.suelo.agua[1]), nivel: v.sea } : null, relieve: 0.4, rugosidad: 0.3, particulas: ['polvo'], clima: ['niebla'],
    flora: ['ninguna'], fauna: ['flotantes'], rocas: ['cantos', 'bloques', 'rocas'], niebla: { color: hexDe(v.atm.color), densidad: 0.7 }, biomas: ['costa de metano', 'dunas de hollín'] }),
  ciudad: (v) => ({ arq: 'rocoso', suelo: 'asfalto de ciudad', paleta: [0x14161f, 0x262b3a, 0x40465a, 0x7a8098], relieve: 0.1, rugosidad: 0.05, fauna: ['ninguna'], rocas: ['torres', 'cupulas', 'antenas'],
    flora: v.variante === 'jardin' ? ['arboles', 'hierba'] : ['ninguna'], particulas: v.variante === 'neon' ? ['lluvia'] : [], clima: v.variante === 'industrial' ? ['niebla'] : v.variante === 'neon' ? ['lluvia', 'niebla'] : [],
    biomas: v.variante === 'jardin' ? ['avenidas', 'parques'] : ['avenidas', 'azoteas'] }),
  hierro: { arq: 'rocoso', suelo: 'placas de metal y óxido', rocas: ['agujas', 'bloques', 'columnas'], relieve: 0.55, rugosidad: 0.4, particulas: ['polvo'], biomas: ['planchas oxidadas'] },
  oro: { arq: 'rocoso', suelo: 'oro macizo', rocas: ['bloques', 'cantos', 'agujas'], relieve: 0.5, rugosidad: 0.25, particulas: ['chispas'], biomas: ['colinas de oro'] },
  cobre: { arq: 'rocoso', suelo: 'metal de cobre con verdín', rocas: ['bloques', 'arcos', 'agujas'], relieve: 0.55, rugosidad: 0.35, particulas: ['polvo'], biomas: ['cauces verdes'] },
  diamante: { arq: 'cristal', suelo: 'diamante', flora: ['cristales'], rocas: ['cristales', 'agujas'], relieve: 0.55, rugosidad: 0.35, particulas: ['chispas'], biomas: ['llanura de facetas'] },
  obsidiana: { arq: 'cristal', suelo: 'vidrio volcánico', rocas: ['agujas', 'cristales', 'bloques'], relieve: 0.6, rugosidad: 0.4, particulas: ['ceniza'], biomas: ['campo de cuchillas'] },
  sal: (v) => ({ arq: 'desierto', suelo: 'costra de sal', liquido: { tipo: 'agua', color: hexDe(v.suelo.agua[0]), nivel: 0.24 }, rocas: ['bloques', 'cantos'], relieve: 0.2, rugosidad: 0.2, particulas: ['polvo'], biomas: ['salar', 'lagunas de colores'] }),
  azufre: { arq: 'volcan', suelo: 'azufre', lava: 0.2, rocas: ['columnas', 'rocas', 'cantos'], relieve: 0.6, rugosidad: 0.5, particulas: ['ceniza'], biomas: ['fumarolas'] },
  malaquita: { arq: 'cristal', suelo: 'malaquita pulida', rocas: ['cantos', 'columnas', 'arcos'], relieve: 0.45, rugosidad: 0.25, biomas: ['anillos verdes'] },
  ambar: { arq: 'cristal', suelo: 'resina fósil', flora: ['cristales', 'bulbos'], rocas: ['cupulas', 'cantos', 'arcos'], relieve: 0.4, rugosidad: 0.2, particulas: ['chispas'], biomas: ['bichos atrapados en ámbar'] },
  amatista: { arq: 'cristal', suelo: 'amatista', flora: ['cristales'], rocas: ['cristales', 'agujas', 'arcos'], relieve: 0.55, rugosidad: 0.4, particulas: ['chispas'], biomas: ['geodas abiertas'] },
  opalo: { arq: 'cristal', suelo: 'ópalo iridiscente', flora: ['cristales'], rocas: ['cantos', 'cupulas', 'cristales'], relieve: 0.4, rugosidad: 0.2, particulas: ['chispas'], biomas: ['llanura lechosa'] },
  bismuto: { arq: 'cristal', suelo: 'escalones de bismuto iridiscente', rocas: ['bloques', 'cristales', 'columnas'], relieve: 0.6, rugosidad: 0.3, particulas: ['chispas'], biomas: ['escaleras de cristal'] },
  marmol: { arq: 'rocoso', suelo: 'mármol veteado', rocas: ['columnas', 'arcos', 'bloques', 'monolitos'], relieve: 0.5, rugosidad: 0.2, biomas: ['cantera infinita'] },
  mercurio: (v) => ({ arq: 'oceano', suelo: 'metal líquido', liquido: { tipo: 'mercurio', color: hexDe(v.suelo.mat[0]), nivel: 0.55 }, rocas: ['agujas', 'islas', 'cantos'], relieve: 0.3, rugosidad: 0.2, biomas: ['mar de mercurio'] }),
};

function pistasSuperficie(tipo, v) {
  const def = SUELOS[tipo];
  if (!def) return null;
  const s = { flora: ['ninguna'], fauna: ['ninguna'], particulas: [], clima: [], ...(typeof def === 'function' ? def(v) : def) };
  if (!s.paleta) { // de un solo material: su color en sombra, el suyo, el de las vetas y uno más claro
    const [a, b, c] = v.suelo.mat.map((x) => C3(x));
    const luz = new THREE.Color(1, 1, 1);
    s.paleta = tipo === 'diamante' // transparente: en el suelo manda el brillo, no el fondo
      ? [a.clone().lerp(luz, 0.10), a.clone().lerp(luz, 0.28), b.clone().lerp(luz, 0.45), b.clone().lerp(luz, 0.75)]
      : [a.clone().multiplyScalar(0.55), a, b.clone().lerp(c, 0.35), b.clone().lerp(luz, 0.18)];
  }
  s.paleta = s.paleta.slice(0, 4).map(hexDe);
  if (s.agua) s.liquido = v.sea > 0 ? { tipo: 'agua', color: hexDe(v.suelo.agua[1]), nivel: v.sea } : null;
  if (s.lava) { const color = hexDe(v.emisor?.color ?? 0xff6a1a); s.liquido = { tipo: 'lava', color, nivel: s.lava }; s.emisivo = { color, intensidad: 0.8 }; }
  delete s.agua; delete s.lava;
  if (!s.liquido) delete s.liquido;
  s.caminable = true;
  return s;
}

/* ================================================================== */
/*  Anomalías y sistemas múltiples                                       */
/* ================================================================== */

const OPUESTOS = {
  volcanico: ['helado', 'oceanico'], helado: ['volcanico', 'magma'], magma: ['helado', 'oceanico'], desertico: ['oceanico', 'vergel'],
  oceanico: ['desertico', 'volcanico'], vergel: ['desertico', 'sal'], continental: ['rocoso', 'desertico'], tundra: ['pantanoso', 'desertico'],
  pantanoso: ['tundra', 'sal'], rocoso: ['continental', 'vergel'], archipielago: ['desertico', 'helado'], invernadero: ['helado'], metano: ['volcanico'],
  gaseoso: ['gigante_helado'], gigante_helado: ['gaseoso', 'jupiter_caliente'], jupiter_caliente: ['gigante_helado'], mini_neptuno: ['gaseoso'],
  hierro: ['oro', 'sal'], oro: ['hierro', 'obsidiana'], cobre: ['malaquita'], diamante: ['obsidiana'], obsidiana: ['diamante', 'sal'],
  sal: ['obsidiana', 'oceanico'], azufre: ['helado'], malaquita: ['cobre', 'marmol'], ambar: ['obsidiana'], amatista: ['oro', 'marmol'], opalo: ['obsidiana'],
  bismuto: ['mercurio'], marmol: ['obsidiana', 'malaquita'], mercurio: ['bismuto', 'oro'], ciudad: ['vergel', 'rocoso'],
};

const ANOMALIAS = {
  binario: ['Planeta doble',
    'Orbita junto a {comp}, un compañero de tamaño parecido, alrededor de un centro común. Los dos se muestran siempre la misma cara.',
    '{comp} está siempre en el mismo punto de su cielo, muy grande y muy quieto.',
    'No es un planeta con luna: {comp} y él giran uno alrededor del otro, como quien baila agarrado.',
    'Es la mitad de una pareja. La otra mitad es {comp}, y ninguno de los dos se ha adelantado nunca.'],
  triple: ['Sistema triple',
    'Forma un trío con {comp} y {comp2}, en unas órbitas que en teoría no deberían ser estables.',
    '{comp} y {comp2} giran con él. MALK-OS recalcula las tres órbitas cada mañana, y cada mañana se sorprende.',
    'En su cielo hay dos mundos más, {comp} y {comp2}, y siempre se queda uno de guardia.'],
  roseta: ['Roseta de Klemperer',
    'Tres mundos casi gemelos giran en formación de triángulo perfecto, como un tiovivo.',
    'Él, {comp} y {comp2} giran en triángulo y siempre a la misma distancia. Ninguno ha alcanzado nunca a otro.'],
  contacto: ['Planetas en contacto',
    'Está fundido con {comp}: dos mundos que se tocan y comparten un cinturón de niebla.',
    '{comp} y él se tocan por el ecuador. Se podría ir de uno a otro sin nave, con calma y buenos zapatos.'],
  puente: ['Puente de materia',
    'Un río de materia fluye de {comp} hacia él a través del vacío.',
    'Un hilo de gas va de {comp} hasta él. Lleva tanto tiempo que ya parece un camino.'],
  cola: ['Cola de evaporación',
    'Su estrella le va soplando la atmósfera y la estira en una cola larga, como la de un cometa.',
    'Va dejando detrás una cola de gas, como quien pasea con una bufanda larga.'],
  anilloPolar: ['Anillo polar',
    'Sus anillos giran de polo a polo, algo que ningún modelo sabe explicar.',
    'Los anillos le pasan por los polos, como el aro de un llavero.'],
  dobleAnillo: ['Anillos cruzados',
    'Tiene dos sistemas de anillos con inclinaciones distintas que se cruzan en el cielo.',
    'Dos juegos de anillos se cruzan en ángulo. De lejos parece un átomo de los de los dibujos.'],
  impacto: ['Gran cuenca de impacto',
    'Una cuenca de impacto enorme, rodeada de anillos de montañas, ocupa buena parte de un hemisferio.',
    'Algo grande cayó aquí hace mucho, y las montañas siguen puestas en corro alrededor.'],
  // El mismo impacto en un mundo líquido
  ondas: ['Ondas de un impacto',
    'Algo grande cayó aquí hace mucho, y las ondas todavía no se han parado.',
    'Una vez cayó una piedra del tamaño de una isla. El planeta sigue haciendo círculos.'],
  lago: ['Lago de impacto',
    'Algo grande cayó aquí hace mucho. El hueco se llenó de lava y quedó un lago redondo.',
    'Tiene un lago de lava tan redondo que parece hecho con compás. Lo hizo una piedra, de un solo intento.'],
  hexagono: ['Hexágono polar',
    'Sobre su polo norte gira una corriente en chorro con forma de hexágono perfecto.',
    'Tiene un hexágono de nubes en el polo. En la sala de juegos se ha comentado mucho.'],
  retrogrado: ['Rotación retrógrada',
    'Gira al revés que casi todos sus vecinos: allí el sol sale por el oeste.',
    'Da vueltas al revés que los demás. Vega dice que es zurdo.',
    'El sol sale por el oeste y se pone por el este. Con el primer café no se nota.'],
  ojo: ['Mundo ojo',
    'Mira siempre a su estrella: un ojo de mar y desierto rodeado de hielo, con toda la vida en el borde del párpado.',
    'Una cara está siempre al sol y la otra, siempre de noche. En la raya entre las dos atardece desde que hay registros.'],
  informe: ['Mundo sin redondear',
    'Es tan pequeño que su gravedad no ha podido redondearlo: más patata que planeta, con todo el cariño.',
    'No llegó a hacerse redondo. A cambio tiene más esquinas donde apoyarse que ningún otro.'],
};
function anom(seed, clave, vars = {}, texto = clave) {
  const [nombre, ...frases] = ANOMALIAS[texto];
  return { clave, nombre, descripcion: fill(makeRng(seed, `anomalia-${clave}`).pick(frases), vars) };
}

function companionTipo(arng, tipo, gas) {
  const rel = arng.weighted([['gemelo', 3], ['opuesto', 4], ['libre', 4]]);
  if (rel === 'gemelo') return { tipo, rel };
  if (rel === 'opuesto' && OPUESTOS[tipo]) return { tipo: arng.pick(OPUESTOS[tipo]), rel };
  const pool = Object.entries(listPlanetTypes()).filter(([, t]) => !!t.gas === !!gas);
  return { tipo: arng.weighted(pool.map(([k, t]) => [k, t.peso ?? 1])), rel: 'libre' };
}

/** Alcance por defecto, en radios: nada de lo que acompaña al planeta (lunas, compañeros) se aleja más. */
const ALCANCE = 4.4;

function buildMultiple(modo, ctx) {
  const { seed, tipo, gas, radioKm, masaTierras, arng, opts, nombre, alcance } = ctx;
  const apretado = modo === 'triple' && alcance < 9;
  const nComp = modo === 'roseta' || modo === 'triple' ? 2 : 1;
  const comps = [];
  for (let i = 0; i < nComp; i++) {
    const { tipo: ct, rel } = companionTipo(arng, tipo, gas);
    const rr = modo === 'roseta' ? arng.range(0.82, 1.0) : modo === 'contacto' ? arng.range(0.5, 0.95) : i === 0 ? arng.range(0.4, apretado ? 0.58 : 1.0) : arng.range(0.25, apretado ? 0.34 : 0.7);
    const cseed = `${seed}-${String.fromCharCode(98 + i)}`;
    const copts = { tipo: ct, radioKm: Math.round(radioKm * rr), lunas: 0, _companero: true, acopladoMarea: true, contexto: opts.contexto ?? null };
    if (Number.isFinite(opts.temperatura)) copts.temperatura = opts.temperatura;
    const cs = planetSpec(cseed, copts);
    const realRatio = cs.meta?.radioKm ? cs.meta.radioKm / radioKm : rr;
    comps.push({ seed: cseed, tipo: ct, rel, opts: copts, spec: cs, escala: Math.min(1.2, Math.max(0.25, realRatio)), registrado: !!OWNER[ct] });
  }
  const c0 = comps[0];
  let geo;
  if (modo === 'contacto') {
    const d = (1 + c0.escala) * arng.range(0.84, 0.92);
    geo = [{ distancia: d, angulo: 0, orbita: 'interna' }];
  } else if (modo === 'roseta') {
    const d = (1 + Math.max(c0.escala, comps[1].escala)) * arng.range(1.9, 2.6);
    geo = [{ distancia: d, angulo: 0, orbita: 'interna' }, { distancia: d, angulo: Math.PI / 3, orbita: 'interna' }];
  } else if (modo === 'triple') {
    const d1 = (1 + c0.escala) * arng.range(1.7, 2.4);
    geo = [{ distancia: d1, angulo: 0, orbita: 'interna' }, { distancia: d1 * arng.range(1.9, 2.4) + comps[1].escala, angulo: arng.range(0, Math.PI * 2), orbita: 'externa' }];
  } else {
    geo = [{ distancia: (1 + c0.escala) * arng.range(1.7, 3.0), angulo: 0, orbita: 'interna' }];
  }
  // Que quepa en el hueco disponible sin que los mundos se toquen
  if (modo === 'triple') {
    const s1 = c0.escala, s2 = comps[1].escala;
    geo[1].distancia = Math.min(geo[1].distancia, Math.max(alcance - s2, (1 + s1) * 1.35 + s1 + s2 + 0.3));
    geo[0].distancia = Math.min(geo[0].distancia, Math.max((1 + s1) * 1.35, geo[1].distancia - s1 - s2 - 0.3));
  } else if (modo !== 'contacto') {
    const s = Math.max(...comps.map((c) => c.escala));
    for (const g of geo) g.distancia = Math.min(g.distancia, Math.max((1 + s) * 1.35, alcance - s));
  }
  comps.forEach((c, i) => Object.assign(c, geo[i]));

  const periodoInterno = modo === 'contacto' ? arng.range(110, 160) : modo === 'roseta' ? arng.range(70, 110) : arng.range(60, 110);
  const periodoExterno = arng.range(150, 240);
  const inclinacion = arng.range(-0.22, 0.22);
  const inclinacionExterna = arng.range(-0.4, 0.4);

  // Periodo físico del par interno (Kepler)
  const m1 = masaTierras * 5.972e24;
  const m2 = (c0.spec.meta?.masaTierras ?? masaTierras * c0.escala ** 3) * 5.972e24;
  const aKm = c0.distancia * radioKm;
  const periodoHoras = (2 * Math.PI * Math.sqrt(aKm ** 3 / (6.674e-20 * (m1 + m2)))) / 3600;

  // Los compañeros giran mirando al vecino: su día dura lo que una vuelta
  comps.forEach((c) => {
    if (!c.spec.meta || c.registrado) return;
    const h = c.orbita === 'externa' ? periodoHoras * (c.distancia / c0.distancia) ** 1.5 : periodoHoras;
    c.spec.meta.duracionDia = +h.toFixed(1); c.spec.meta.duracionDiaTexto = textoDia(c.spec.meta.duracionDia);
  });

  let puente = null;
  if ((modo === 'binario' && c0.distancia < (1 + c0.escala) * 2.5 && arng.chance(0.45)) || (modo === 'contacto' && arng.chance(0.3))) {
    const dv = c0.spec.visual;
    let color = 0x99ccff;
    if (dv) {
      if (dv.emissive) color = dv.emissive;
      else if (dv.type === 6) color = dv.gasPal?.[4] ?? dv.atmoColor;
      else if (dv.sea > 0) color = 0xa8dcff;
      else color = dv.atmoColor ?? color;
    }
    puente = { donante: 0, color, velocidad: arng.range(0.05, 0.10) };
  }

  const n0 = c0.spec.meta?.nombre ?? 'su gemelo';
  const n1 = comps[1]?.spec.meta?.nombre ?? '';
  const nombreSistema = modo === 'roseta' ? `Roseta de ${nombre}` : modo === 'triple' ? `Trío de ${nombre}` : modo === 'contacto' ? `${nombre.split(' ')[0]}-${n0.split(' ')[0]}` : `${nombre} y ${n0}`;
  return {
    meta: {
      modo, nombre: nombreSistema,
      separacionKm: Math.round(aKm), periodoHoras: +periodoHoras.toFixed(1),
      miembros: comps.map((c) => ({ ...c.spec.meta, relacion: c.rel, distanciaRadios: +c.distancia.toFixed(2) })),
      puenteDeMateria: !!puente,
    },
    visual: {
      modo, inclinacion, inclinacionExterna, periodoInterno, periodoExterno, puente,
      bloqueado: true,
      companeros: comps.map((c) => ({ seed: c.seed, tipo: c.tipo, opts: c.opts, visual: c.spec.visual ?? null, meta: c.spec.meta, registrado: c.registrado, escala: c.escala, distancia: c.distancia, angulo: c.angulo, orbita: c.orbita })),
    },
    vars: { comp: n0, comp2: n1 },
  };
}

/* ================================================================== */
/*  Especificación pura (meta + visual)                                 */
/* ================================================================== */

const MOON_COUNT = {
  gaseoso: [[0, 1], [1, 1], [2, 2], [3, 2], [4, 3], [5, 3], [6, 2], [7, 2], [8, 2]],
  gigante_helado: [[0, 1], [1, 2], [2, 2], [3, 3], [4, 2], [5, 2], [6, 1]],
  jupiter_caliente: [[0, 6], [1, 1]],
  mini_neptuno: [[0, 3], [1, 3], [2, 2], [3, 1]],
};
/** «Mundo de ópalo» + «de ópalo lechoso» -> «Mundo de ópalo lechoso»; «Mundo de metano» + «de lagos…» -> «con lagos…». */
function describe(tipo, variante) {
  if (!variante) return tipo;
  const base = tipo.split(' '), v = variante.split(' ');
  if (v[0] !== 'de' || !base.includes('de')) return `${tipo} ${variante}`;
  if (v[1] === base[base.length - 1]) return [tipo, ...v.slice(2)].join(' ');
  const resto = v.slice(1).join(' ');
  return /mercurio|obsidiana|ámbar/.test(tipo) ? `${tipo}, ${resto}` : `${tipo} con ${resto}`;
}

const textoDia = (h) => (h >= 72 ? `${num(h / 24, 1)} días` : `${num(h, 3)} h`);

function claseTamano(radioKm, gas) {
  if (gas) return radioKm > 90000 ? 'Supergigante' : radioKm > 40000 ? 'Gigante' : radioKm > 23000 ? 'Gigante menor' : 'Subneptuno';
  return radioKm < 620 ? 'Asteroide mayor' : radioKm < 1700 ? 'Mundo enano' : radioKm < 4200 ? 'Mundo menor' : radioKm < 8000 ? 'Tamaño terrestre' : 'Supertierra';
}

function moonSpec(rng, planetName, i, giant) {
  const tipo = rng.weighted([['rocoso', 6], ['helado', giant ? 7 : 2.5], ['volcanico', giant ? 1 : 0.5], ['desertico', 1], ['tundra', giant ? 0.5 : 0.3],
    ['oceanico', 0.3], ['azufre', giant ? 2 : 0.3], ['metano', giant ? 1 : 0.1], ['hierro', 0.4], ['sal', 0.3], ['diamante', 0.2], ['amatista', 0.2], ['ciudad', 0.15]]);
  const r = giant ? rng.range(0.04, 0.16) : rng.range(0.08, 0.27);
  const nombre = nombraLuna(rng, planetName, i);
  return { nombre, tipo, radio: r, distancia: 0, periodo: 0, inclinacion: rng.range(-0.3, 0.3) + (rng.chance(0.08) ? rng.range(0.5, 1.2) : 0), fase: rng.range(0, Math.PI * 2), seed: Math.floor(rng() * 1e9).toString(36) };
}

/**
 * Especificación de un planeta sin crear nada en GPU.
 * opts: { tipo, variante, zona, temperatura, radioKm, lunas, acopladoMarea, contexto, civilizacion, multiple, anomalias, alcance=4.4 }
 */
export function planetSpec(seedIn, opts = {}) {
  const seed = normalizeSeed(seedIn);
  const tipo = resolveTipo(seed, opts);
  if (OWNER[tipo]) return OWNER[tipo].planetSpec(seed, { ...opts, tipo });

  const T = PLANET_TYPES[tipo];
  const P = PHYS[tipo];
  const rng = makeRng(seed, 'meta');
  const nombre = nombraPlaneta(rng);
  const designacion = `MKV-${rng.int(1000, 9999)}${rng.pick(['b', 'c', 'd', 'e', 'f'])}`;
  const sector = `${makeWord(rng, 2, 2)}-${rng.int(1, 40)}`;
  const gas = T.gas;

  let radioKm = Math.round(rng.logRange(P.r[0], P.r[1]));
  if (Number.isFinite(opts.radioKm) && opts.radioKm > 0) radioKm = Math.round(opts.radioKm);
  const densidad = +rng.range(...P.d).toFixed(2);
  const rRel = radioKm / 6371;
  const masaRaw = (densidad / 5.514) * rRel ** 3;
  const masaTierras = +masaRaw.toFixed(masaRaw > 50 ? 0 : masaRaw < 0.01 ? 5 : 2);
  const gravedad = +((densidad / 5.514) * rRel).toFixed(2);
  const velocidadEscape = +(11.19 * Math.sqrt(masaRaw / rRel)).toFixed(1);
  const tRand = Math.round(rng.range(...P.t));
  const temperatura = Number.isFinite(opts.temperatura) ? Math.round(opts.temperatura) : tRand;
  let acopladoMarea = !!opts.acopladoMarea;
  const diaRand = +rng.range(...P.dia).toFixed(1);
  let nLunas = rng.weighted(MOON_COUNT[tipo] ?? [[0, 5], [1, 4], [2, 2], [3, 1]]);
  if (radioKm < 620) nLunas = Math.min(nLunas, 1);
  if (Number.isFinite(opts.lunas)) nLunas = Math.max(0, Math.min(8, Math.round(opts.lunas)));

  const habBase = P.hab + rng.range(-8, 8);
  const tempFactor = gas ? 1 : Math.exp(-(((temperatura - 15) / 38) ** 2));
  const gravFactor = gas ? 1 : Math.exp(-(((Math.log2(Math.max(gravedad, 0.05))) / 1.6) ** 2));
  const habitabilidad = gas ? rng.int(0, 2) : Math.max(0, Math.min(99, Math.round(habBase * tempFactor * gravFactor)));
  const estado = tipo === 'ciudad' ? rng.pick(['Habitado', 'Habitado', 'Habitado, con visita pendiente']) : rng.pick(['Sin explorar', 'Sin explorar', 'Observado desde órbita', 'Sondeado', 'Visitado una vez']);
  const atmosfera = rng.pick(ATMOS[tipo]);
  const giant = gas && tipo !== 'mini_neptuno';

  // Aspecto (flujo aleatorio propio)
  const vrng = makeRng(seed, 'visual');
  const visual = aspectoDe(tipo, vrng, false, { temperatura: Number.isFinite(opts.temperatura) ? temperatura : undefined, radioKm, variante: opts.variante });
  visual.rot0 = makeRng(seed, 'rot')() * Math.PI * 2;

  // Anomalías (flujo aleatorio propio)
  const alcance = opts.alcance > 1.5 ? +opts.alcance : ALCANCE;
  const anomalias = [];
  let multiple = null;
  let loreVars = {};
  const vivos = visual.suelo.cuerpo === 'clima' && !gas;
  if (!opts._companero && opts.anomalias !== false) {
    const arng = makeRng(seed, 'anomalia');
    const roll = arng();
    if (opts.multiple !== false && (radioKm >= 620 || opts.multiple)) {
      const forzado = ['contacto', 'roseta', 'triple', 'binario'].includes(opts.multiple) ? opts.multiple : null;
      const modo = forzado ?? (opts.multiple === true ? arng.weighted([['binario', 5], ['triple', 3], ['roseta', 2], ['contacto', 2]]) : roll < 0.02 ? 'contacto' : roll < 0.04 ? 'roseta' : roll < 0.07 ? 'triple' : roll < 0.18 ? 'binario' : null);
      if (modo) {
        multiple = buildMultiple(modo, { seed, tipo, gas, radioKm, masaTierras: masaRaw, arng, opts, nombre, alcance });
        loreVars = multiple.vars;
        anomalias.push(anom(seed, modo, loreVars));
        if (multiple.visual.puente) anomalias.push(anom(seed, 'puente', loreVars));
        acopladoMarea = true;
        visual.spin = 0;
      }
    }
    const tailChance = tipo === 'jupiter_caliente' ? 0.6 : tipo === 'magma' ? 0.35 : tipo === 'volcanico' ? 0.12 : temperatura > 450 ? 0.2 : 0;
    if (arng.chance(tailChance)) {
      const tc = arng.pick([0xffb347, 0xff7fbf, 0x9fd8ff, visual.atm.color]);
      visual.cola = { color: tc, longitud: Math.min(arng.range(4, 9), Math.max(3.5, alcance)), cantidad: arng.int(1000, 1700) };
      anomalias.push(anom(seed, 'cola'));
    }
    if (visual.anillos.length && arng.chance(0.06)) {
      visual.anillos[0].tilt = Math.PI / 2 + arng.range(-0.15, 0.15);
      anomalias.push(anom(seed, 'anilloPolar'));
    } else if (!visual.anillos.length && arng.chance(0.02)) {
      const R = anillo(arng, arng.pick(['gema', 'hielo', 'roca']));
      R.tilt = Math.PI / 2 + arng.range(-0.15, 0.15);
      visual.anillos.push(R);
      anomalias.push(anom(seed, 'anilloPolar'));
    }
    if (visual.anillos.length === 1 && arng.chance(0.08)) {
      const R0 = visual.anillos[0], R = anillo(arng, arng.pick(['gema', 'hielo', 'polvo', 'roca']));
      R.inner = R0.outer + arng.range(0.1, 0.4); R.outer = R.inner + arng.range(0.3, 0.8);
      R.tilt = R0.tilt + arng.range(0.5, 1.1) * (arng.chance(0.5) ? 1 : -1); R.yaw = arng.range(0, Math.PI);
      visual.anillos.push(R);
      anomalias.push(anom(seed, 'dobleAnillo'));
    }
    if (!gas && !vivos && visual.suelo.cuerpo !== 'ciudad' && !visual.relieve.fac && !visual.forma && arng.chance(0.09)) {
      visual.relieve.cuenca = [...randomDir(arng, -0.6, 0.6), arng.range(0.28, 0.5)];
      anomalias.push(anom(seed, 'impacto', {}, { mercurio: 'ondas', magma: 'lago' }[tipo]));
    }
    if (visual.gasP?.hexa[1]) anomalias.push(anom(seed, 'hexagono'));
    if (vivos && !multiple && !acopladoMarea && arng.chance(0.08)) acopladoMarea = true;
    if (!acopladoMarea && arng.chance(0.06)) {
      visual.spin = -Math.abs(visual.spin);
      anomalias.push(anom(seed, 'retrogrado'));
    }
  }
  // Mundos acoplados con clima: el punto que mira a la estrella es el más cálido
  if (acopladoMarea && vivos && !multiple && !opts._companero) {
    visual.suelo.ojo = [1, 0, 0, 1];
    visual.suelo.clima = [Math.max(0.5, visual.suelo.clima[0]), 0, visual.suelo.clima[2], visual.suelo.clima[3]];
    anomalias.push(anom(seed, 'ojo'));
  }
  if (visual.forma) anomalias.push(anom(seed, 'informe'));
  if (acopladoMarea) visual.spin = 0;
  if (multiple) nLunas = Math.min(nLunas, 2);
  // Sitio para las lunas: por fuera de los anillos y de los compañeros, y dentro del alcance
  let dist = visual.anillos.length ? Math.max(...visual.anillos.map((r) => r.outer)) + 0.35 : 1.75;
  if (multiple) dist = Math.max(dist, ...multiple.visual.companeros.map((c) => c.distancia + c.escala)) + 0.9;
  const hueco = alcance - dist;
  nLunas = hueco < 0.12 ? 0 : Math.min(nLunas, Math.max(1, Math.floor(hueco / 0.30)));
  compat(visual);

  const lunas = [];
  for (let i = 0; i < nLunas; i++) {
    const l = moonSpec(rng, nombre, i, giant);
    for (let k = 0; l.nombre === nombre || lunas.some((o) => o.nombre === l.nombre); k++) l.nombre = NOMBRES.nombreLuna(makeRng(`${seed} ${i} ${k}`, 'luna'));
    lunas.push(l);
  }

  const periodoOrbital = opts.contexto?.periodoDias;
  const duracionDia = multiple ? +multiple.meta.periodoHoras.toFixed(1)
    : acopladoMarea ? +((periodoOrbital ?? rng.range(3, 40)) * 24).toFixed(1) : diaRand;

  // Textos
  const rasgos = [];
  if (visual.auroras) rasgos.push('aurora');
  if (visual.rayos) rasgos.push('rayos');
  if (visual.anillos.length) rasgos.push('anillos');
  if (nLunas >= 4) rasgos.push('lunas');
  if (visual.nubes?.cic.length) rasgos.push('huracan');
  if (visual.nubes?.polvo) rasgos.push('polvo');
  if (visual.penachos) rasgos.push(visual.penachos[0].tipo ? 'penacho' : 'geiser');
  if (visual.brumaAlta) rasgos.push('bruma');
  const caraFija = acopladoMarea && !multiple && !opts._companero;
  let contexto = null;
  if (opts.contexto?.estrella) {
    const c = opts.contexto;
    const lejos = Number.isFinite(c.aUA) ? ` a ${num(c.aUA, 2)}\u00a0UA` : '';
    contexto = acopladoMarea && !multiple ? `Orbita ${c.estrella}${lejos} mostrándole siempre la misma cara.` : `Orbita ${c.estrella}${lejos}${c.periodoDias ? `, con un año de ${num(Math.round(c.periodoDias))} días` : ''}.`;
  } else if (caraFija && !visual.suelo.ojo) contexto = makeRng(seed, 'caras').pick(RASGOS.caras);
  const lore = redacta(seed, {
    tipo, variante: visual.variante, gas, g: gravedad, escape: velocidadEscape, radioKm, densidad, t: temperatura, dia: duracionDia, fijo: acopladoMarea, aire: atmosfera,
    lunas, anillos: visual.anillos.length > 0, anchoAnillos: visual.anillos.length ? Math.round((visual.anillos[0].outer - visual.anillos[0].inner) * radioKm / 100) * 100 : 0,
    acompanado: !!multiple || !!opts._companero, aurora: visual.auroraNombre, rasgos, anomalia: anomalias[0]?.descripcion, contexto,
  });

  const etiquetas = [];
  const clase = claseTamano(radioKm, gas);
  if (clase !== 'Tamaño terrestre' && clase !== 'Gigante') etiquetas.push(clase);
  if (acopladoMarea && !multiple && !opts._companero) etiquetas.push('Acoplado por marea');
  if (visual.anillos.length) etiquetas.push('Con anillos');
  if (visual.auroras) etiquetas.push(`Auroras ${visual.auroraNombre}`);
  if (visual.rayos) etiquetas.push('Tormentas eléctricas');
  if (visual.nubes?.cic.length) etiquetas.push('Huracanes');
  if (visual.nubes?.polvo) etiquetas.push('Tormentas de polvo');
  if (visual.penachos) etiquetas.push(visual.penachos[0].tipo ? 'Penachos volcánicos' : 'Géiseres');
  if (visual.brumaAlta) etiquetas.push('Capas de bruma');
  if (vivos) etiquetas.push('Varios biomas');

  const meta = {
    seed, nombre, designacion, sector, tipo, tipoNombre: T.nombre, familia: T.familia, origen: 'nucleo',
    variante: visual.variante, varianteNombre: visual.varianteNombre, descripcionTipo: visual.forma ? T.nombre.replace(/^Mundo/, 'Asteroide') : describe(T.nombre, visual.varianteNombre),
    composicion: P.comp, relieve: gas ? null : visual.varianteNombre,
    radioKm, radioTierras: +rRel.toFixed(rRel < 1 ? 3 : 2), escalaVisual: +Math.min(3.4, Math.max(0.28, rRel ** 0.42)).toFixed(3), claseTamano: clase,
    densidad, masaTierras, gravedad, gravedadDesc: gravityLabel(gravedad), velocidadEscape,
    temperatura, duracionDia, duracionDiaTexto: textoDia(duracionDia),
    acopladoMarea, rotacionRetrograda: visual.spin < 0, atmosfera, habitabilidad, estado,
    lunas: [], anillos: visual.anillos.length > 0, auroras: !!visual.auroras, tormentasElectricas: !!visual.rayos,
    anomalias, sistemaMultiple: multiple ? multiple.meta : null,
    etiquetas, lore: lore.join(' '), loreFrases: lore,
    contexto: opts.contexto ?? null,
    // Un mundo ciudad ya trae sus luces: el módulo de civilizaciones pone lo demás (órbita, nombre, historia)
    civilizacion: opts.civilizacion ?? (tipo === 'ciudad' ? { nivel: 4, nombre: null, superficiePropia: true } : null),
    superficie: pistasSuperficie(tipo, visual),
  };
  if (multiple) visual.multiple = multiple.visual;

  // Lunas: órbitas en radios del planeta (planeta = 1); con compañeros, por fuera de ellos
  const base = dist, saltos = lunas.map((m) => (dist += vrng.range(0.45, 0.85) + m.radio * 2));
  const prieto = saltos.length ? Math.min(1, (hueco - lunas[lunas.length - 1].radio) / (dist - base)) : 1;
  visual.moons = lunas.map((m, i) => {
    dist = base + (saltos[i] - base) * Math.max(0.1, prieto);
    m.distancia = +dist.toFixed(2);
    m.periodo = +(Math.pow(dist, 1.5) * vrng.range(9, 14)).toFixed(1); // segundos de animación por vuelta
    const mr = Math.round(radioKm * m.radio);
    const mv = aspectoDe(m.tipo, makeRng(m.seed, 'visual'), true, { radioKm: mr < 420 ? mr : 0 });
    mv.nubes = null; mv.rayos = null; mv.auroras = null; mv.trafico = null; mv.anillos = []; mv.atm.fuerza *= 0.35; mv.spin = 0.02; mv.tilt = 0;
    compat(mv);
    meta.lunas.push({ nombre: m.nombre, tipo: m.tipo, tipoNombre: PLANET_TYPES[m.tipo].nombre, descripcionTipo: describe(PLANET_TYPES[m.tipo].nombre, mv.varianteNombre), radioKm: mr, periodoDias: +(m.periodo * 0.9).toFixed(1), distanciaRadios: m.distancia });
    return { ...m, visual: mv };
  });
  return { meta, visual };
}

/* ================================================================== */
/*  GLSL · ruido y utilidades                                           */
/* ================================================================== */

/** Ruido simplex 3D (Ashima / Stefan Gustavson, MIT) + fbm. */
export const NOISE_GLSL = /* glsl */`
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+10.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);
  const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;
  vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;
  vec4 s1=floor(b1)*2.0+1.0;
  vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  m=m*m;
  return 105.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float fbm(vec3 p,int oct){
  float a=0.5,s=0.0,n=0.0;
  for(int i=0;i<8;i++){
    if(i>=oct)break;
    s+=a*snoise(p);n+=a;p=p*2.03+vec3(1.7,9.2,4.1);a*=0.5;
  }
  return s/n;
}
`;

/** Altura de la v2 (relieve continental), por compatibilidad. En la v3 el relieve real está en uniforms.uRelieve. */
export const HEIGHT_GLSL = /* glsl */`
float planetHeight(vec3 n,vec3 so,float freq,float warp,int oct){
  vec3 p=n*freq+so;
  vec3 wv=vec3(snoise(p+vec3(1.7)),snoise(p+vec3(8.3)),snoise(p+vec3(3.1)));
  float h=fbm(p+wv*warp,oct)*0.5+0.5;
  return clamp((h-0.5)*1.6+0.5,0.0,1.0);
}
`;

// Regla para todos los sombreadores del módulo: pow() con la base negativa, aunque sea por un redondeo de -0,0000001, da NaN en
// Windows, y en un destino HDR el resplandor convierte ese píxel en un cuadrado negro. El navegador de pruebas no lo enseña.
// Por eso las bases van con max(…,0.0) o clamp, los cosenos entre vectores unitarios se recortan a 1 y los cuadrados son cuad(x).

// Ruido del horno: simplex con gradiente analítico (webgl-noise, MIT) y familia de ayudas ph_*
//
// Cada sombreador llama a snG en UN solo sitio. En Windows cada llamada escrita aparte es otra copia entera del ruido, y compilar cada
// copia cuesta una décima de segundo. Por eso todos tienen la misma forma, dos bucles que empiezan en uCero (ver CUBO_GLSL):
//   for(int k=uCero;k<N;k++){               un ruido por vuelta; puede usar lo que dejaron las anteriores (con ingredientes, k=uVueltas[t])
//     vec3 x=…;int o=…;                     el punto y las octavas de la vuelta 0
//     RUIDO(1,punto,octavas) …              los de las demás; TRES pide tres ruidos sin relación entre sí, y 0 octavas, nada
//     ${OCTAVAS({ antes, luego, pide })}    deja el resultado en r
//     Z[k]=vec4(r,0.0);
//   }
// Lo que no es una suma de octavas se cuela dentro: `antes` puede cambiar x en cada octava (la i) y `luego` son ramas
// «else if(k==…){…}» que hacen algo con el ruido v y con su pendiente gd, que solo se calcula si se cumple `pide`.
const OCTAVAS = ({ antes = '', luego = '', pide = 'false' } = {}) => /* glsl */`
    vec3 r=vec3(0.0),gd=vec3(0.0);
    float s=0.0,a=0.5,nr=0.0;int N=o==TRES?3:o;
    for(int i=uCero;i<N;i++){${antes}
      float v=snG(o==TRES&&i>0?x+(i==1?vec3(31.4,17.2,8.3):vec3(-11.8,42.7,23.1)):x,${pide},gd);
      if(o==TRES){r=vec3(r.yz,v);x=x.yzx;}${luego}
      else{s+=a*v;nr+=a;x=GIRO*x*2.03+vec3(1.7,9.2,4.1);a*=0.5;}
    }
    if(nr>0.0)r=vec3(s/nr);`;

// Los ingredientes de un planeta: volcanes, cráteres, dunas… Los programas del relieve y de la roca saben hacer varios (un define I_*
// por cada uno, que es el bit que ocupa en uHay) y aquí se les dice cuáles usa el planeta que están pintando. Ver FAMILIAS, en 90-cuerpo.js.
const INGREDIENTES_GLSL = /* glsl */`
uniform int uHay;
#define HAY(i) ((uHay>>(i)&1)==1)
uniform ivec2 uCuantos; // volcanes y cráteres jóvenes
uniform int uVueltas[N_RUIDOS];uniform int uPide; // qué ruidos de la tabla hacen falta, por orden, y cuántos son`;
const RUIDO_HORNO = /* glsl */`
vec3 m289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 m289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 prm(vec4 x){return m289(((x*34.0)+10.0)*x);}
float snG(vec3 v,bool pide,out vec3 gr){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);
  const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-D.yyy;
  i=m289(i);
  vec4 p=prm(prm(prm(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;
  vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;
  vec4 s1=floor(b1)*2.0+1.0;
  vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 nr=1.79284291400159-0.85373472095314*vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3));
  p0*=nr.x;p1*=nr.y;p2*=nr.z;p3*=nr.w;
  vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  vec4 m2=m*m;vec4 m4=m2*m2;
  vec4 pd=vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3));
  vec4 t=m2*m*pd;
  gr=vec3(0.0);if(pide)gr=105.0*(-8.0*(t.x*x0+t.y*x1+t.z*x2+t.w*x3)+m4.x*p0+m4.y*p1+m4.z*p2+m4.w*p3);
  return 105.0*dot(m4,pd);
}
const mat3 GIRO=mat3(0.00,0.80,0.60,-0.80,0.36,-0.48,-0.60,-0.48,0.64);
#define TRES -1
#define RUIDO(vuelta,punto,octavas) if(k==vuelta){x=punto;o=octavas;}
vec3 ph_hash33(vec3 p3){
  p3=fract(p3*vec3(0.1031,0.1030,0.0973));
  p3+=dot(p3,p3.yxz+33.33);
  return fract((p3.xxy+p3.yxx)*p3.zyx);
}
float ph_hash13(vec3 p3){
  p3=fract(p3*0.1031);
  p3+=dot(p3,p3.zyx+31.32);
  return fract((p3.x+p3.y)*p3.z);
}
float ph_hash11(float p){p=fract(p*0.1031);p*=p+33.33;p*=p+p;return fract(p);}
// Dos semillas más cercanas proyectadas sobre la esfera (radio K). c1/c2 unitarios.
void semillas(vec3 n,float K,vec3 off,out vec3 c1,out vec3 c2,out vec3 h1,out vec3 h2,out float d1,out float d2){
  vec3 q=n*K+off;vec3 i=floor(q);
  d1=1e9;d2=1e9;c1=n;c2=n;h1=vec3(0.0);h2=vec3(0.0);
  for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec3 g=i+vec3(float(x),float(y),float(z));
    vec3 h=ph_hash33(g);
    vec3 c=normalize(g+h-off);
    vec3 r=c-n;float d=dot(r,r);
    if(d<d1){d2=d1;c2=c1;h2=h1;d1=d;c1=c;h1=h;}
    else if(d<d2){d2=d;c2=c;h2=h;}
  }
  d1=sqrt(d1);d2=sqrt(d2);
}
// Distancia (en radianes) al borde entre las dos celdas más cercanas
float bordeCelda(vec3 n,vec3 c1,vec3 c2){vec3 e=c2-c1;return dot((c1+c2)*0.5-n,e/max(length(e),1e-5));}
// Franjas orientadas: ondas perpendiculares a dir (tangente) que se bifurcan como dunas, surcos o cárcavas.
vec4 franjas(vec3 p,vec3 dir){
  vec3 ip=floor(p),fp=p-ip;vec4 va=vec4(0.0);float wt=0.0;
  for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec3 o=vec3(float(i),float(j),float(k));
    vec3 pp=fp-o-ph_hash33(ip+o);
    float w=exp(-dot(pp,pp)*3.2);
    float m=dot(pp,dir)*6.28318;
    va+=vec4(cos(m),-sin(m)*dir)*w;wt+=w;
  }
  return va/max(wt,1e-4);
}
float sat(float x){return clamp(x,0.0,1.0);}
float cuad(float x){return x*x;}
float lum(vec3 c){return dot(c,vec3(0.299,0.587,0.114));}
void base2(vec3 n,out vec3 t1,out vec3 t2){vec3 up=abs(n.y)>0.99?vec3(1.0,0.0,0.0):vec3(0.0,1.0,0.0);t1=normalize(cross(up,n));t2=cross(n,t1);}
vec3 rotY(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x*c+v.z*s,v.y,-v.x*s+v.z*c);}
vec3 rotEje(vec3 v,vec3 e,float a){float c=cos(a),s=sin(a);return v*c+cross(e,v)*s+e*dot(e,v)*(1.0-c);}
`;

const CUBO_GLSL = /* glsl */`
uniform int uCara;uniform float uTam;varying vec2 vUv;
// Siempre vale 0. En Windows los sombreadores pasan por Direct3D, que copia el cuerpo de un bucle tantas veces como
// vueltas sabe que da: un planeta tardaba hasta 16 s en compilar. Si el bucle empieza aquí, no lo sabe y lo mete una vez.
uniform int uCero;
vec3 dirCubo(int f,vec2 p){
  if(f==0)return vec3(1.0,-p.y,-p.x);
  if(f==1)return vec3(-1.0,-p.y,p.x);
  if(f==2)return vec3(p.x,1.0,p.y);
  if(f==3)return vec3(p.x,-1.0,-p.y);
  if(f==4)return vec3(p.x,-p.y,1.0);
  return vec3(-p.x,-p.y,-1.0);
}
`;
const HORNO_VERT = /* glsl */`varying vec2 vUv;void main(){vUv=position.xy;gl_Position=vec4(position.xy,0.0,1.0);}`;

/* ================================================================== */
/*  GLSL · relieve (se hornea una vez por planeta en un mapa cúbico)     */
/* ================================================================== */
// Cada programa sabe hacer los ingredientes de una familia (defines I_*, ver FAMILIAS en 90-cuerpo.js) y uHay dice cuáles usa
// el planeta: su código va entre #ifdef I_X e if(HAY(I_X)).
// Salida: rgb = gradiente tangencial de la altura (por radián), a = altura (sin normalizar, ~-1..1).

const ALTURA_GLSL = /* glsl */`
uniform vec3 uSem;
uniform vec4 uBase;   // frecuencia, deformación, octavas, suavidad de valles
uniform vec4 uCont;   // -, frecuencia relativa, sesgo (más = más mar), relieve interior
uniform vec4 uMont;   // amplitud, frecuencia, afilado, extensión
uniform vec4 uEros;   // amplitud, frecuencia, octavas, pendiente de referencia
uniform vec4 uPlac;   // densidad, desnivel, cordilleras, grietas
uniform vec4 uCrat;   // densidad, profundidad, escalas, proporción
uniform vec4 uMares;  // cantidad, frecuencia, nivel, -
uniform vec4 uCan;    // amplitud, frecuencia, anchura, -
uniform vec4 uCanG;   // cañón gigante: centro + media longitud
uniform vec4 uCanE;   // eje + anchura
uniform vec4 uTerr;   // escalones, suavidad, mezcla, ruido
uniform vec4 uDun;    // amplitud, frecuencia, extensión, -
uniform vec3 uViento;
uniform vec4 uLin;    // número, anchura, amplitud, ondulación
uniform vec4 uPol;    // densidad, grieta, abombado, extensión
uniform vec4 uFac;    // densidad, amplitud, segunda escala, modo
uniform vec4 uVol[8];uniform float uVolA;
uniform vec4 uCuenca; // gran impacto: dirección + radio angular
uniform vec4 uJov[6]; // cráteres jóvenes con rayos
uniform vec4 uIrreg;  // cuerpos sin redondear: alargamiento, frecuencia, detalle, semilla
${INGREDIENTES_GLSL}
#define TEXEL (1.6/uTam)  // ancho de un texel, en radianes: nada se dibuja más fino, o saldría a trazos
#ifdef I_CRAT
float crateres(vec3 nn,float mar){
  float H=0.0,K=uCrat.x,dp=uCrat.y;
  for(int s=0;s<6;s++){
    if(s>=int(uCrat.z))break;
    vec3 off=uSem*0.31+vec3(float(s)*17.3,float(s)*7.1,3.0);
    vec3 i=floor(nn*K+off);
    float pr=uCrat.w*(1.0-0.72*mar);
    for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec3 g=i+vec3(float(x),float(y),float(z));
      vec3 a=ph_hash33(g);vec3 b=fract(a.yzx*vec3(17.31,23.17,11.73)+a.zxy*3.7);
      if(b.x>pr)continue;
      vec3 c=g+a-off;float L=length(c);
      if(abs(L-K)>0.5)continue;
      float d=length(nn-c/L)*K;
      float rad=mix(0.10,0.42,b.y*b.y);
      float u=d/rad;
      if(u>2.4)continue;
      float viejo=b.z;
      float gr=smoothstep(0.2,0.4,rad);
      float piso=mix(1.0,0.55,gr);
      float cu=u*u-1.0;cu=u<1.0?max(cu,-piso)+0.12*gr*exp(-u*u*26.0)*2.2:0.0;
      float bo=exp(-(u-1.0)*(u-1.0)*mix(22.0,9.0,viejo))*0.34;
      float ey=u>1.0?0.10*pow(u,-3.0)*smoothstep(2.4,1.2,u):0.10*smoothstep(0.6,1.0,u);
      H+=(cu*0.8+bo+ey)*dp*(rad/0.42)*mix(1.0,0.35,viejo);
    }
    K*=1.95;dp*=0.62;
  }
  return H;
}
#endif
#ifdef I_CIUDAD
CIUDAD_AQUI
#endif
float altura(vec3 n){
  vec3 p=n*uBase.x+uSem,w=vec3(0.0),q=p,mi=n;
  vec3 Gt=vec3(0.0),gm=vec3(0.0);float hl=0.0; // pendientes del relieve de base y de las cordilleras; grietas
  vec4 R[N_RUIDOS]; // xyz = ruido, w = su pendiente (la de la última octava)
  for(int t=uCero;t<uPide;t++){
    int k=uVueltas[t];
    vec3 x=p*0.8+vec3(4.2,1.3,7.7);int o=TRES; // la primera vuelta es la deformación que comparten todos
    RUIDO(R_BASE,q,min(int(uBase.z),10))
#ifdef I_CONT
    RUIDO(R_CONT,q*uCont.y+vec3(13.0,5.0,2.0),6)
#endif
#ifdef I_PLAC
    RUIDO(R_PLAC1,p*2.6,TRES)
    RUIDO(R_PLAC2,p*7.0,TRES)
#endif
#ifdef I_MONT
    RUIDO(R_MONT,p*0.6+vec3(9.0,2.0,4.0),1)
    RUIDO(R_CRESTA,q*uMont.y+vec3(5.0),min(int(uBase.z),8))
#endif
#ifdef I_VOL
    RUIDO(R_VOL,n*24.0+uSem,1)
    if(k>=R_CONO&&k<R_CONO+8){vec4 v=uVol[k-R_CONO];vec3 dv=n-v.xyz;x=normalize(dv+1e-5)*5.0+v.xyz*9.0;o=length(dv)/v.w<1.35?1:0;}
#endif
#ifdef I_CAN
    RUIDO(R_CAN1,q*uCan.y*2.7,TRES)
    RUIDO(R_CAN2,q*uCan.y*8.0,TRES)
    RUIDO(R_CAN3,p*0.75+vec3(3.0,6.0,1.0),1)
    RUIDO(R_CAN4,p*2.9+vec3(1.0,4.0,9.0),1)
    RUIDO(R_CAN5,n*3.0+uSem,uCanG.w>0.0?1:0)
    RUIDO(R_CAN6,n*11.0+uSem,uCanG.w>0.0?4:0)
    if(k==R_CAN7||k==R_CAN8){
      vec3 xc=q+R[R_CAN1].xyz*0.10/uCan.y+R[R_CAN2].xyz*0.028/uCan.y;
      x=k==R_CAN7?xc*uCan.y+w*0.6:xc*uCan.y*2.3+vec3(7.0);o=1;
    }
#endif
#ifdef I_TERR
    RUIDO(R_TERR1,p*1.9,1)
    RUIDO(R_TERR2,p*6.0,3)
#endif
#ifdef I_DUN
    RUIDO(R_DUN1,n*2.1+uSem,TRES)
    RUIDO(R_DUN2,p*0.8+vec3(2.0,8.0,1.0),1)
#endif
#ifdef I_POL
    RUIDO(R_POL1,n*uPol.x*0.9+uSem,TRES)
    RUIDO(R_POL2,p*0.7+vec3(3.0,1.0,6.0),1)
#endif
#ifdef I_LIN
    RUIDO(R_LIN,n,3*min(int(uLin.x),28))
#endif
#ifdef I_CRAT
    RUIDO(R_CRAT1,n*9.0+uSem,TRES)
    RUIDO(R_CRAT2,n*3.1+uSem,TRES)
#endif
#ifdef I_MARES
    RUIDO(R_MARES,n*uMares.y+uSem*0.7,5)
#endif
#ifdef I_JOV
    RUIDO(R_JOV,n*30.0+uSem,TRES)
#endif
#ifdef I_CUENCA
    RUIDO(R_CUENCA,n*5.0+uSem,TRES)
#endif
#ifdef I_FAC
    RUIDO(R_FAC,p*3.0,uFac.w>1.5?TRES:0)
#endif
#ifdef I_CIUDAD
    RUIDO(R_CIUDAD,n*1.7+uSem*0.6,5)
#endif
#ifdef I_IRREG
    RUIDO(R_IRREG1,n*1.1+uSem*0.7,TRES)
    RUIDO(R_IRREG2,mi*uIrreg.y+uSem*1.7,3)
#endif
    vec3 G=vec3(0.0);mat3 M=mat3(1.0);float f=1.0,c=1.0;
${OCTAVAS({
  pide: 'o!=TRES',
  antes: `
#ifdef I_LIN
      int j=i%3;float fi=float(i/3);
      if(k==R_LIN)x=j==0?n*1.7+vec3(fi*5.0,0.0,uSem.x):j==1?n*6.0+vec3(fi*3.0):n*1.2+vec3(fi*9.1,uSem.z,0.0);
#endif`,
  luego: `
      else if(k==R_BASE){ // las laderas ya empinadas pierden detalle, como si las hubiera gastado el agua
        G+=gd*a;if(i<3)Gt+=(gd*M)*a*f;
        s+=a*v/(1.0+uBase.w*dot(G,G));nr+=a;x=GIRO*x*2.03+vec3(1.7,9.2,4.1);M=GIRO*M;a*=0.5;f*=2.03;
      }
#ifdef I_MONT
      else if(k==R_CRESTA){ // cresta afilada: cada octava pesa lo que deja la anterior
        float t=pow(max(1.0-abs(v),0.0),uMont.z)*c;
        if(i<2)gm+=-sign(v)*gd*a*c*f;
        c=clamp(t*1.9,0.0,1.0);
        s+=t*a;nr+=a;x=x*2.07+vec3(3.1,1.7,5.3);a*=0.5;f*=2.07;
      }
#endif
#ifdef I_LIN
      else if(k==R_LIN){ // una grieta cada tres ruidos: por dónde ondula, a lo ancho y a lo largo, y dónde se corta
        r=vec3(r.yz,v);
        if(j==2){
          vec3 e=normalize(ph_hash33(vec3(fi*3.7+0.5,uSem.x,uSem.y))-0.5);
          vec3 z=ph_hash33(vec3(fi*5.1+1.0,uSem.y,uSem.z));
          float L=dot(n,e)-(z.x-0.5)*1.3+r.x*uLin.w+r.y*uLin.w*0.12;
          float an=uLin.y*(0.35+1.3*z.y*z.y);
          float tr=smoothstep(0.38,0.55,r.z*0.5+0.5+z.z*0.25);
          float am=max(an,TEXEL*2.7);tr*=an/am;
          float u=abs(L)/am;
          if(u<4.0)hl+=tr*(exp(-(u-1.1)*(u-1.1)*5.0)-0.95*exp(-u*u*4.0))*(0.5+0.5*z.z);
        }
      }
#endif`,
})}
    R[k]=vec4(r,length(gd));
    if(k==0){w=r;q=p+w*uBase.y;}
#ifdef I_IRREG
    if(k==R_IRREG1)mi=normalize(n+r*0.10);
#endif
  }
  float h=R[R_BASE].x;
  vec3 gb=Gt*uBase.x;
  float tierra=1.0,cord=0.0;
#ifdef I_CONT
  if(HAY(I_CONT)){
    float c=R[R_CONT].x*1.25+h*0.25-uCont.z;
    tierra=smoothstep(-0.06,0.08,c);
    h=mix(c*0.7-0.07,0.03+0.15*sat(c*1.5)+h*uCont.w,tierra);
  }
#endif
#ifdef I_PLAC
  if(HAY(I_PLAC)){
    vec3 nw=normalize(n+w*0.10+R[R_PLAC1].xyz*0.035+R[R_PLAC2].xyz*0.01);
    vec3 c1,c2,h1,h2;float d1,d2;
    semillas(nw,uPlac.x,uSem*0.37,c1,c2,h1,h2,d1,d2);
    float bd=bordeCelda(nw,c1,c2)*uPlac.x;
    float conv=fract((h1.x+h2.x)*7.31+h1.y*h2.y*13.7)*2.0-1.0;
    h+=(mix((h1.z+h2.z)*0.5,h1.z,smoothstep(0.0,0.2,bd))-0.5)*uPlac.y;
    cord=exp(-bd*bd*42.0)*smoothstep(-0.1,0.5,conv);
    h+=cord*uPlac.z*0.4-exp(-bd*bd*700.0)*smoothstep(0.1,-0.4,conv)*uPlac.w;
  }
#endif
#ifdef I_MONT
  if(HAY(I_MONT)){
    float mk=smoothstep(1.0-uMont.w,1.3-uMont.w,R[R_MONT].x*0.5+0.5);
    mk=max(mk,cord);
    float r=R[R_CRESTA].x;
    h+=uMont.x*mk*(r-0.12)*(0.25+0.75*tierra);
    gb+=gm*uBase.x*uMont.y*uMont.x*mk;
  }
#endif
#ifdef I_EROS
  if(HAY(I_EROS)){
    vec3 gt=gb-n*dot(gb,n);float pe=length(gt);
    vec3 u=gt/max(pe,1e-4);float fz=smoothstep(0.0,uEros.w,pe);
    vec3 dir=cross(n,u)*fz;vec3 acc=u*fz;
    float ea=uEros.x,ef=uEros.y,he=0.0;
    for(int i=0;i<5;i++){
      if(i>=int(uEros.z))break;
      vec4 e=franjas(n*ef+uSem*1.3,dir);
      he+=e.x*ea;
      vec3 ge=e.yzw-n*dot(e.yzw,n);
      acc+=ge*0.7;
      float l=length(acc);
      dir=cross(n,acc)/max(l,1e-4)*min(l,1.0);
      ea*=0.5;ef*=1.93;
    }
    h+=he*(0.3+0.7*smoothstep(-0.25,0.35,h))*(0.15+0.85*tierra);
  }
#endif
#ifdef I_VOL
  for(int i=uCero;i<uCuantos.x;i++){
    vec4 v=uVol[i];vec3 dv=n-v.xyz;float d=length(dv)/v.w;
    if(d<1.35){
      float rg=R[R_CONO+i].x*0.5+R[R_VOL].x*0.25;
      float dd=d*(1.0+0.09*rg);
      float cono=pow(sat(1.0-dd*0.8),2.2)+0.12*sat(1.0-dd);
      float cal=smoothstep(0.17,0.125,dd);
      h+=uVolA*(v.w/0.3)*(mix(cono,0.52,cal)+0.035*rg*sat(1.0-dd)*(1.0-cal));
    }
  }
#endif
#ifdef I_CAN
  if(HAY(I_CAN)){
    // Cauces secos: anchura y hondura cambian a lo largo, y se pierden en vez de cerrar el círculo
    float F=uBase.x*uCan.y,mk=smoothstep(0.0,0.62,R[R_CAN3].x+0.42*R[R_CAN4].x);
    // distancia al cauce principal y a los afluentes
    float d1=abs(R[R_CAN7].x)/max(R[R_CAN7].w*F,0.4*F),d2=abs(R[R_CAN8].x)/max(R[R_CAN8].w*F*2.3,0.9*F);
    float a1=uCan.z*(0.10+0.95*mk)*0.62/F;
    float c1=smoothstep(1.0,0.35,d1/max(a1,TEXEL*2.0))*smoothstep(0.3,2.0,a1/TEXEL)*(0.25+0.75*mk);
    float ce=exp(-cuad(d1*F/(uCan.z*3.2)));
    float a2=a1*0.55*(0.3+0.7*ce);
    float c2=smoothstep(1.0,0.3,d2/max(a2,TEXEL*2.0))*smoothstep(0.3,2.0,a2/TEXEL)*ce*mk;
    h-=uCan.x*max(c1,c2*0.6);
    if(uCanG.w>0.0){
      vec3 e=uCanE.xyz,c=uCanG.xyz;
      float an=atan(dot(n,cross(e,c)),dot(n,c));
      float lt=dot(n,e)+R[R_CAN5].x*0.05+R[R_CAN6].x*0.035;
      float an2=uCanE.w*sqrt(sat(1.0-cuad(an/uCanG.w)));
      float u=abs(lt)/max(an2,1e-4);
      h-=uCan.x*1.6*smoothstep(1.0,0.72,u)*step(0.0001,an2)*(1.0-0.35*smoothstep(0.25,0.05,u));
    }
  }
#endif
#ifdef I_TERR
  if(HAY(I_TERR)){
    float ru=R[R_TERR1].x*uTerr.w+R[R_TERR2].x*uTerr.w*0.6;
    float ht=(h+1.0)*uTerr.x+ru;float fl=floor(ht);
    h=mix(h,(fl+smoothstep(0.5-uTerr.y,0.5+uTerr.y,ht-fl)-ru*0.85)/uTerr.x-1.0,uTerr.z);
  }
#endif
#ifdef I_DUN
  if(HAY(I_DUN)){
    vec3 vt=uViento-n*dot(uViento,n);
    vt=normalize(vt+(R[R_DUN1].xyz*0.45));
    vt=vt-n*dot(vt,n);
    float mk=smoothstep(1.0-uDun.z,1.25-uDun.z,R[R_DUN2].x*0.5+0.5)*smoothstep(0.55,-0.05,h);
    vec4 d=franjas(n*uDun.y+uSem,vt);
    float cre=max(d.x*0.5+0.5,0.0);
    h+=uDun.x*mk*(pow(cre,1.5)*1.3-0.4);
  }
#endif
#ifdef I_POL
  if(HAY(I_POL)){
    vec3 nw=normalize(n+R[R_POL1].xyz*0.10/uPol.x);
    vec3 c1,c2,h1,h2;float d1,d2;
    semillas(nw,uPol.x,uSem*0.53,c1,c2,h1,h2,d1,d2);
    float bd=bordeCelda(nw,c1,c2)*uPol.x;float ag=max(0.0488,TEXEL*1.5*uPol.x);
    float mk=smoothstep(1.0-uPol.w,1.12-uPol.w,R[R_POL2].x*0.5+0.5);
    h+=mk*(uPol.z*(smoothstep(0.0,0.45,bd)-0.5)-uPol.y*exp(-bd*bd/(ag*ag))*min(1.0,0.0488/ag)+(h1.z-0.5)*uPol.z*0.6);
  }
#endif
#ifdef I_LIN
  if(HAY(I_LIN))h+=hl*uLin.z;
#endif
#ifdef I_CRAT
  if(HAY(I_CRAT)){
    float mar=0.0;
#ifdef I_MARES
    if(HAY(I_MARES)){
      mar=smoothstep(0.0,0.16,R[R_MARES].x+uMares.x-0.5);
      h=mix(h,uMares.z+h*0.12,mar);
    }
#endif
    h+=crateres(normalize(n+R[R_CRAT1].xyz*0.006+R[R_CRAT2].xyz*0.012),mar);
  }
#endif
#ifdef I_JOV
  for(int i=uCero;i<uCuantos.y;i++){
    vec4 c=uJov[i];float u=length(n+R[R_JOV].xyz*0.05*c.w-c.xyz)/c.w;
    if(u<2.4){
      float pi=u<1.0?max(u*u-1.0,-0.62)+0.16*exp(-u*u*26.0):0.0;
      h=mix(h,h*0.6,smoothstep(1.2,0.6,u));
      h+=(pi*0.75+0.32*exp(-(u-1.0)*(u-1.0)*26.0)+(u>1.0?0.12*pow(u,-3.0)*smoothstep(2.4,1.2,u):0.12*smoothstep(0.6,1.0,u)))*c.w*2.6;
    }
  }
#endif
#ifdef I_CUENCA
  if(HAY(I_CUENCA)){
    vec3 nn=normalize(n+R[R_CUENCA].xyz*0.02);
    float d=length(nn-uCuenca.xyz)/uCuenca.w;
    float pi=d<1.0?max(d*d-1.0,-0.72):0.0;
    h=mix(h,h*0.35,smoothstep(1.05,0.75,d));
    h+=0.55*pi+0.26*exp(-(d-1.0)*(d-1.0)*60.0)+0.12*exp(-(d-1.42)*(d-1.42)*90.0)+0.07*exp(-(d-1.9)*(d-1.9)*90.0)+0.14*exp(-d*d*40.0);
  }
#endif
#ifdef I_FAC
  if(HAY(I_FAC)){
    vec3 c1,c2,h1,h2;float d1,d2;
    vec3 nw=n;
    if(uFac.w>1.5)nw=normalize(n+w*0.05+R[R_FAC].xyz*0.012);
    semillas(nw,uFac.x,uSem*0.77,c1,c2,h1,h2,d1,d2);
    if(uFac.w<0.5){
      // Gema tallada: cada celda es un plano tangente
      h=h*0.03+(1.0/max(dot(n,c1),0.2)-1.0)*uFac.y+(h1.z-0.5)*0.05;
      if(uFac.z>0.0){
        vec3 e1,e2,k1,k2;float f1,f2;
        semillas(n,uFac.x*2.7,uSem*0.19,e1,e2,k1,k2,f1,f2);
        h+=(1.0/max(dot(n,e1),0.2)-1.0)*uFac.y*uFac.z;
      }
    }else if(uFac.w<1.5){
      // Cristales en escalera (bismuto)
      vec3 t1,t2;base2(c1,t1,t2);
      float an=h1.x*1.5708;vec3 u1=t1*cos(an)+t2*sin(an),u2=cross(c1,u1);
      vec3 dv=(n-c1)*uFac.x;
      float d=max(abs(dot(dv,u1)),abs(dot(dv,u2)));
      float es=uFac.z;float fl=floor(d*es);float fr=d*es-fl;
      float bd=bordeCelda(n,c1,c2)*uFac.x;
      h=h*0.12-(fl+smoothstep(0.42,0.58,fr))/es*uFac.y+(h1.z-0.5)*0.35;
    }else{
      // Fractura concoidea (vidrio): cuencos lisos con aristas
      h=h*0.10+(d1*uFac.x)*(d1*uFac.x)*uFac.y+(h1.z-0.5)*uFac.y*0.4+0.014*sin(d1*uFac.x*13.0+h1.y*9.0)*smoothstep(0.1,0.4,h1.x);
    }
  }
#endif
#ifdef I_CIUDAD
  if(HAY(I_CIUDAD))h=alturaCiudad(n,h,R[R_CIUDAD].x);
#endif
#ifdef I_IRREG
  if(HAY(I_IRREG)){
    // Mundos enanos sin redondear: la forma manda y el relieve queda como detalle
    vec3 e=normalize(ph_hash33(vec3(uSem.x,uSem.y,uIrreg.w*91.0))-0.5);
    float el=dot(mi,e);
    float fo=uIrreg.x*(el*el-0.33)*1.25+0.55*R[R_IRREG2].x;
    for(int i=uCero;i<4;i++){
      vec3 c=normalize(ph_hash33(vec3(float(i)*7.3+1.0,uSem.z,uSem.x))-0.5);
      float A=mix(0.28,0.62,ph_hash11(float(i)*3.7+uSem.y));float d=length(mi-c)/A;
      fo-=0.34*smoothstep(1.0,0.0,d)-0.10*exp(-cuad((d-1.0)*4.0));
    }
    h=fo+h*uIrreg.z;
  }
#endif
  return h;
}
`;

const RELIEVE_FRAG = /* glsl */`
precision highp samplerCube;
${CUBO_GLSL}
${RUIDO_HORNO}
${ALTURA_GLSL}
void main(){
  vec3 n=normalize(dirCubo(uCara,vUv));
  vec3 t1,t2;base2(n,t1,t2);
  float e=max(1.7/uTam,0.0012);
  float h0=0.0;vec3 g=vec3(0.0);
  for(int k=uCero;k<3;k++){
    vec3 t=k==0?vec3(0.0):k==1?t1:t2;
    float h=altura(k==0?n:normalize(n+t*e));
    if(k==0)h0=h;
    g+=(h-h0)*t;
  }
  gl_FragColor=vec4(g/e,h0);
}`;

/* ================================================================== */
/*  GLSL · color de la superficie (horneado)                            */
/* ================================================================== */
// Salida: rgb = raíz del albedo lineal; a = máscara cuyo significado depende del planeta (ver ALFA_*):
//   brillo (agua = 1, hielo ~0.35, roca ~0), incandescencia (lava), luces nocturnas (ciudad) o metal (minerales).

const COLOR_COMUN = /* glsl */`
uniform highp samplerCube uRelieve;
uniform vec3 uSem;uniform vec4 uBase;uniform vec4 uPlac;
uniform vec4 uNiv;      // p03, p50, p97, nivel del mar (-9 si no hay)
uniform vec3 uPal[6];   // rampa bajo→alto (0-3) y dos provincias geológicas (4, 5)
uniform vec4 uTono;     // provincias: frecuencia, mezcla A, mezcla B, grano
uniform vec4 uTono2;    // estratos: cantidad y frecuencia; pendiente (+ clara, - oscura); cavidad
uniform vec3 uAgua[3];  // profunda, somera, plancton
uniform vec4 uAguaP;    // plancton, plataforma, turbidez, ríos
uniform vec3 uBio[9];uniform vec4 uClima; // base, caída con la latitud, con la altitud, humedad
uniform vec4 uOjo;      // punto subestelar + intensidad (mundos acoplados a su estrella)
uniform vec4 uHielo;    // extensión, borde irregular, altitud, espiral
uniform vec3 uHieloCol;
uniform vec4 uJov[6];uniform float uJovR;
uniform vec4 uVol[8];
uniform vec4 uLava;     // lagos, ríos, costra, -
uniform vec4 uCuenca;
uniform vec4 uMares;
vec3 rampa(float t){
  t=clamp(t,0.0,1.0);
  if(t<0.33)return mix(uPal[0],uPal[1],t/0.33);
  if(t<0.66)return mix(uPal[1],uPal[2],(t-0.33)/0.33);
  return mix(uPal[2],uPal[3],(t-0.66)/0.34);
}
`;

const COLOR_ROCA = /* glsl */`
${INGREDIENTES_GLSL}
// Rayos de un cráter joven; k es el ruido que da la vuelta a su alrededor
float rayosDe(vec3 n,vec4 c,float mancha,float k){
  float d=length(n-c.xyz)/c.w;
  if(d>17.0)return 0.0;
  float ray=smoothstep(0.1,0.8,k+0.25*exp(-d*0.4));
  float br=0.65+0.35*mancha;
  return sat((ray*exp(-d*0.2)*br+exp(-(d-1.0)*(d-1.0)*0.9)*0.85)*smoothstep(17.0,9.0,d));
}
void pinta(vec3 n,vec4 R,float cav,float alt,out vec3 col,out float m){
  vec3 p=n*uBase.x+uSem,wp=n*uTono.x+uSem*1.7,wq=wp;
  float h=R.a;
  vec4 Z[N_RUIDOS];
  for(int t=uCero;t<uPide;t++){
    int k=uVueltas[t];
    vec3 x=wp*1.3;int o=TRES; // la primera vuelta deforma las provincias geológicas
    RUIDO(1,n*26.0+uSem,5)
    RUIDO(2,n*90.0+uSem.zxy,1)
    RUIDO(3,wq,5)
    RUIDO(4,wq*1.3+vec3(19.0,3.0,7.0),5)
    RUIDO(5,p*2.2,uHielo.x>0.0?1:0)
    RUIDO(6,n*5.0+uSem,uHielo.x>0.0&&uHielo.w>0.0?1:0)
#ifdef I_TERR
    RUIDO(R_TERR,vec3(h*uTono2.y*0.7,1.0,uSem.x),1)
#endif
#ifdef I_MARES
    RUIDO(R_MARES,n*uMares.y+uSem*0.7,5)
#endif
#ifdef R_RAYOS
    RUIDO(R_RAYOS,n*22.0+uSem,1)
#endif
#ifdef I_LAVA
    RUIDO(R_LAVA1,p*2.0,TRES)
    RUIDO(R_LAVA2,p*3.0,TRES)
    RUIDO(R_LAVA3,p*1.7+Z[R_LAVA1].xyz*0.35,1)
    RUIDO(R_LAVA4,p*4.1+Z[R_LAVA2].xyz*0.3+vec3(5.0),1)
    RUIDO(R_LAVA5,n*11.0+uSem,TRES)
    RUIDO(R_LAVA6,n*4.0+uSem,TRES)
#endif
    // Lo que sale en todas direcciones de un punto: los rayos de cada cráter (dos ruidos) y las coladas de cada volcán
    vec3 y=x;bool rayo=false;vec4 c=vec4(0.0);
#ifdef I_JOV
    if(k>=R_RAYO&&k<R_RAYO+6){rayo=true;c=uJov[k-R_RAYO];}
#endif
#ifdef I_CUENCA
    if(k==R_RAYOC){rayo=true;c=vec4(uCuenca.xyz,uCuenca.w*0.33);}
#endif
#ifdef R_COLADA
    if(k>=R_COLADA&&k<R_COLADA+8)c=uVol[k-R_COLADA];
#endif
#if defined(I_JOV)||defined(I_CUENCA)||defined(R_COLADA)
    if(c.w>0.0){
      vec3 d3=n-c.xyz,t1,t2;float d=length(d3)/c.w;base2(c.xyz,t1,t2);
      float an=atan(dot(d3,t2),dot(d3,t1));vec3 ci=vec3(cos(an),sin(an),0.0);
      if(rayo){x=ci*3.3+c.xyz*40.0;y=ci*8.0+c.xyz*20.0;o=d>17.0?0:2;}
      else{x=ci*2.6+c.xyz*31.0+vec3(0.0,0.0,d*0.8)+n*7.0*0.35;o=d<1.6?1:0;}
    }
#endif
${OCTAVAS({ antes: `
      if(rayo&&i==1)x=y;`, luego: `
      else if(rayo)r.x+=v*(i==0?0.6:0.55);` })}
    Z[k]=vec4(r,0.0);
    if(k==0)wq=wp+r*0.45;
  }
  float gr=Z[1].x,gr2=Z[2].x;
  float t=alt+gr*0.10;
  float fl=0.0;
#ifdef I_TERR
  if(HAY(I_TERR))t+=Z[R_TERR].x*0.16;
#endif
  col=rampa(t);
  float pa=smoothstep(-0.02,0.24,Z[3].x+(alt-0.5)*0.35);
  float pb=smoothstep(0.02,0.26,Z[4].x-(alt-0.5)*0.4);
  col=mix(col,uPal[4]*(0.72+0.5*t),pa*uTono.y);
  col=mix(col,uPal[5]*(0.72+0.5*t),pb*uTono.z);
#ifdef I_MARES
  if(HAY(I_MARES)){
    float mar=smoothstep(0.0,0.16,Z[R_MARES].x+uMares.x-0.5);
    col=mix(col,uPal[0]*(0.9+0.25*gr),mar*0.9);
  }
#endif
  float pe=length(R.xyz);
  col*=1.0+uTono2.x*0.5*(sin(h*uTono2.y+gr*1.2)+0.5*sin(h*uTono2.y*2.7+1.0));
  col*=1.0+uTono2.z*smoothstep(0.8,4.5,pe);
  col*=clamp(1.0+cav*uTono2.w,0.55,1.6);
  col*=1.0+uTono.w*(gr*0.5+gr2*0.16);
  m=0.02;
#ifdef I_CUENCA
  if(HAY(I_CUENCA)){
    float d=length(n-uCuenca.xyz)/uCuenca.w;
    col=mix(col,col*0.62+uPal[4]*0.1,smoothstep(0.95,0.6,d)*0.8);
    float ry=rayosDe(n,vec4(uCuenca.xyz,uCuenca.w*0.33),Z[R_RAYOS].x,Z[R_RAYOC].x);
    col=mix(col,col*1.35+vec3(0.05),smoothstep(0.9,1.3,d)*ry*0.8);
  }
#endif
#ifdef I_JOV
  if(HAY(I_JOV)){
    float ry=0.0;
    for(int i=uCero;i<uCuantos.y;i++)ry=max(ry,rayosDe(n,uJov[i],Z[R_RAYOS].x,Z[R_RAYO+i].x));
    col=mix(col,uPal[3]*1.15+vec3(0.04),ry*uJovR);
  }
#endif
#ifdef I_LIN
  // las grietas dejan ver el material del interior
  if(HAY(I_LIN))col=mix(col,uPal[5],smoothstep(0.01,0.09,-cav)*uAguaP.z);
#endif
#ifdef I_MAR
  if(HAY(I_MAR)&&h<uNiv.w){
    float pr=sat((uNiv.w-h)/max(uNiv.w-uNiv.x,0.02));
    col=mix(uAgua[1],uAgua[0],smoothstep(0.0,0.4,pr));m=1.0;
  }else if(HAY(I_MAR)){
    col=mix(col,uAgua[2],smoothstep(0.03,0.0,h-uNiv.w)*0.5);
  }
#endif
  if(uHielo.x>0.0){
    float lt=abs(n.y)+(Z[5].x*0.07+gr*0.07)*uHielo.y+(alt-0.4)*uHielo.z;
    float cp=smoothstep(1.0-uHielo.x,1.0-uHielo.x+0.035,lt);
    vec3 hc=uHieloCol*(0.94+0.12*gr);
    if(uHielo.w>0.0){
      float co=acos(clamp(abs(n.y),0.0,1.0));float an=atan(n.z,n.x)*sign(n.y);
      float es=sin(an*4.0+co*46.0+Z[6].x*1.3);
      hc=mix(hc,mix(col,uHieloCol,0.35),smoothstep(0.35,0.95,es)*smoothstep(0.02,0.1,co)*0.6*uHielo.w);
    }
    col=mix(col,hc,cp);m=mix(m,0.3,cp);
  }
#ifdef I_LAVA
  if(HAY(I_LAVA)){
    float baja=smoothstep(0.62,0.12,alt);
    float r1=pow(max(1.0-abs(Z[R_LAVA3].x),0.0),11.0);
    float r2=pow(max(1.0-abs(Z[R_LAVA4].x),0.0),15.0);
    float rio=sat(r1*1.3+r2*0.8)*smoothstep(0.75,0.25,alt)*uLava.y;
    float lago=smoothstep(uLava.x,uLava.x-0.035,alt);
    vec3 c1,c2,h1,h2;float d1,d2;
    vec3 nw=normalize(n+Z[R_LAVA5].xyz*0.012+Z[R_LAVA6].xyz*0.03);
    semillas(nw,uLava.z,uSem*0.41,c1,c2,h1,h2,d1,d2);
    float bd=bordeCelda(nw,c1,c2)*uLava.z;
    float cost=smoothstep(0.02,0.17,bd+gr*0.05)*(0.75+0.25*h1.z);
    vec3 e1,e2,k1,k2;float f1,f2;
    semillas(nw,uLava.z*3.1,uSem*0.23,e1,e2,k1,k2,f1,f2);
    float bd2=bordeCelda(nw,e1,e2)*uLava.z*3.1;
    float fuego=mix(1.0,0.10+0.32*exp(-bd2*bd2*160.0)+0.16*k1.y,cost);
    float em=max(lago*fuego,rio);
#ifdef I_VOL
    for(int i=uCero;i<uCuantos.x;i++){
      vec4 v=uVol[i];float d=length(n-v.xyz)/v.w;
      if(d<1.6){
        float cal=smoothstep(0.16,0.10,d);
        float col2=pow(max(1.0-abs(Z[R_COLADA+i].x),0.0),10.0)*smoothstep(1.3,0.25,d)*smoothstep(0.1,0.17,d);
        em=max(em,max(cal*(0.55+0.45*fuego),col2*0.9));
      }
    }
#endif
    m=sat(em);
    col=mix(col,col*0.22,max(lago*0.8,sat(em*1.5)));
  }
#endif
}
`;

const COLOR_CLIMA = /* glsl */`
float tienda(float x){return max(0.0,1.0-abs(x));}
void pinta(vec3 n,vec4 R,float cav,float alt,out vec3 col,out float m){
  vec3 p=n*uBase.x+uSem,q=n*3.0+uSem;
  float h=R.a,lat=abs(n.y);
  bool agua=h<uNiv.w,plancton=agua&&uAguaP.x>0.0,rios=!agua&&uAguaP.w>0.0;
  vec4 Z[12];
  for(int k=uCero;k<12;k++){
    vec3 x=n*24.0+uSem;int o=5;
    RUIDO(1,n*85.0+uSem.yzx,1)
    RUIDO(2,n*3.1+uSem*1.3,4)
    RUIDO(3,n*2.1+uSem*0.9,5)
    RUIDO(4,q,plancton?14:0) // el plancton sigue los remolinos de la corriente, unos grandes y otros pequeños
    RUIDO(5,q*2.2,plancton?5:0)
    RUIDO(6,q*4.5,plancton?1:0)
    RUIDO(7,n*4.0+uSem,rios?TRES:0)
    RUIDO(8,n*13.0+uSem,rios?TRES:0)
    if(k==9&&rios)q=n*5.5+uSem+Z[7].xyz*0.45+Z[8].xyz*0.10;
    RUIDO(9,q,rios?1:0)
    RUIDO(10,q*2.1+vec3(4.0),rios?1:0)
    RUIDO(11,p*4.0,agua?0:1)
${OCTAVAS({ pide: 'k==4', antes: `
      bool gra=i%2==0;if(k==4)x=gra?q*0.9+vec3(3.0):q*2.3+vec3(9.0);`, luego: `
      else if(k==4)q+=cross(n,gd)*(gra?0.05:0.012);` })}
    Z[k]=vec4(r,0.0);
  }
  float gr=Z[0].x,gr2=Z[1].x,g3=Z[2].x;
  float al=agua?0.0:alt;
  // Temperatura: por latitud, o por distancia al punto subestelar en los mundos acoplados
  float te=uClima.x-pow(lat,1.7)*uClima.y;
  if(uOjo.w>0.0){float cz=dot(n,uOjo.xyz);te=mix(te,uClima.x*0.75+0.98*cz-0.55,uOjo.w);}
  te+=-al*sqrt(al)*uClima.z*0.92+g3*0.10+gr*0.05;
  // Humedad: selvas en el ecuador, cinturón seco subtropical, costas húmedas, sombra de lluvia
  float hu=Z[3].x*0.75+0.5+uClima.w;
  hu+=0.22*exp(-cuad(n.y*5.5))-0.26*exp(-cuad((lat-0.42)*6.5))+0.12*exp(-cuad((lat-0.78)*6.0));
  float cos_=smoothstep(0.16,0.0,h-uNiv.w);
  hu+=cos_*0.12-al*0.18+gr*0.12+cav*0.6;
  m=0.02;
  if(agua){
    float pr=sat((uNiv.w-h)/max(uNiv.w-uNiv.x,0.02));
    float so=exp(-pr*mix(26.0,7.0,uAguaP.y));
    col=mix(uAgua[0],uAgua[1],so);
    col=mix(col,uBio[6]*0.8,exp(-pr*90.0)*0.55*(1.0-uAguaP.z));
    if(plancton){
      float pl=Z[5].x;
      float fi=pow(max(1.0-abs(Z[6].x),0.0),3.0)*0.8;
      col=mix(col,uAgua[2],smoothstep(0.05,0.5,pl+fi*0.22)*uAguaP.x*smoothstep(0.02,0.3,te));
    }
    col*=1.0+gr*0.08;
    m=1.0;
    // Banquisa: placas que se sueltan en el borde
    float bq=te+g3*0.05;
    if(bq<0.14){
      vec3 c1,c2,h1,h2;float d1,d2;
      semillas(n,30.0,uSem*0.2,c1,c2,h1,h2,d1,d2);
      float bd=bordeCelda(n,c1,c2)*30.0;
      float k=smoothstep(0.14,0.03,bq);
      float pla=smoothstep(0.0,0.06,bd-(1.0-k)*0.42)*step(0.25*(1.0-k),h1.x);
      col=mix(col,uHieloCol*(0.88+0.12*h1.y),pla*(0.35+0.65*k));m=mix(m,0.3,pla);
    }
  }else{
    float tt=clamp(te,0.0,1.0)*2.0,mm=clamp(hu,0.0,1.0)*2.0;
    col=vec3(0.0);
    for(int i=0;i<3;i++){float wt=tienda(tt-float(i));if(wt<=0.0)continue;
      for(int j=0;j<3;j++){float wm=tienda(mm-float(j));if(wm<=0.0)continue;col+=uBio[i*3+j]*wt*wm;}}
    // textura de vegetación y suelos
    float veg=smoothstep(0.35,0.7,hu)*smoothstep(0.12,0.3,te);
    col*=1.0+gr*0.32+gr2*mix(0.07,0.14,veg);
    col*=clamp(1.0+cav*uTono2.w,0.6,1.5);
    float pe=length(R.xyz);
    float roca=max(smoothstep(0.55,0.85,al+gr*0.12),smoothstep(3.5,8.0,pe)*0.7);
    col=mix(col,mix(uPal[2],uPal[3],sat(al+gr))*(0.85+0.3*gr2*0.5),roca*0.85);
    // ríos
    if(rios){
      float r=abs(Z[9].x),r2=abs(Z[10].x);
      float an=mix(0.030,0.006,sat(al*2.2));
      float ri=max(smoothstep(an,an*0.3,r),0.7*smoothstep(an*1.3,an*0.4,r2));
      ri*=smoothstep(0.42,0.6,hu)*smoothstep(0.6,0.35,al)*smoothstep(0.1,0.2,te)*uAguaP.w;
      col=mix(col,mix(uAgua[1],uBio[5],0.35)*0.8,ri);m=max(m,ri*0.75);
      col=mix(col,uBio[8],smoothstep(an*5.0,0.0,r)*0.35*smoothstep(0.3,0.5,hu)*(1.0-ri)*step(al,0.6));
    }
    // playas
    col=mix(col,uBio[6]*1.12,smoothstep(0.02,0.0,h-uNiv.w)*0.75*smoothstep(0.1,0.3,te));
    // nieve
    float ni=smoothstep(0.17,0.07,te+Z[11].x*0.02+gr*0.05-pe*0.006);
    col=mix(col,uHieloCol*(0.92+0.12*gr),ni);m=mix(m,0.25,ni);
  }
}
`;

const COLOR_FRAG = (cuerpo) => /* glsl */`
precision highp samplerCube;
${CUBO_GLSL}
${RUIDO_HORNO}
${COLOR_COMUN}
${cuerpo}
void main(){
  vec3 n=normalize(dirCubo(uCara,vUv));
  vec4 R=textureLod(uRelieve,n,0.0);
  float rg=max(uNiv.z-max(uNiv.x,uNiv.w),0.03);
  float alt=(R.a-max(uNiv.x,uNiv.w))/rg;
  float lod=log2(max(uTam/64.0,1.0));
  float cav=(R.a-textureLod(uRelieve,n,lod+0.7).a)/rg;
  vec3 col;float m;
  pinta(n,R,cav,sat(alt),col,m);
  gl_FragColor=vec4(sqrt(clamp(col,0.0,1.0)),clamp(m,0.0,1.0));
}`;

/* ================================================================== */
/*  GLSL · mundos de un solo material y mundos ciudad (horneado)         */
/* ================================================================== */

const COLOR_MINERAL = /* glsl */`
uniform vec3 uMatA;uniform vec3 uMatB;uniform vec3 uMatC;uniform vec4 uMatP;uniform vec4 uFac;uniform vec4 uPol;uniform int uVolN;
vec3 tono(float t){return 0.5+0.5*cos(6.28318*(t+vec3(0.0,0.33,0.67)));}
// Cuántos ruidos pide cada material: los tres primeros son de todos
#if PATRON==1||PATRON==7||PATRON==10
#define N_MINERAL (PATRON==1?7:6)
#elif PATRON==6
#define N_MINERAL 9
#elif PATRON==4||PATRON==5||PATRON==8
#define N_MINERAL 5
#elif PATRON==0
#define N_MINERAL 4
#elif PATRON==12
#define N_MINERAL 11
#else
#define N_MINERAL 3
#endif
void pinta(vec3 n,vec4 R,float cav,float alt,out vec3 col,out float m){
  vec3 p=n*uBase.x+uSem,q=p;float h=R.a;
  vec4 Z[N_MINERAL];
  for(int k=uCero;k<N_MINERAL;k++){
    vec3 x=n*24.0+uSem;int o=5;
    RUIDO(1,n*88.0+uSem.zxy,1)
    RUIDO(2,n*2.6+uSem*1.4,5)
#if PATRON==0
    RUIDO(3,n*3.0+uSem,TRES)
#elif PATRON==1
    RUIDO(3,p*1.1,TRES)
    RUIDO(4,p*2.0,TRES)
    RUIDO(5,p*1.3+Z[3].xyz*0.7,1)
    RUIDO(6,p*3.4+Z[4].xyz*0.5+vec3(8.0),1)
#elif PATRON==4
    RUIDO(3,p*0.8,TRES)
    if(k==4)q=p+Z[3].xyz*0.8;
    RUIDO(4,q*1.5,4)
#elif PATRON==5
    RUIDO(3,n*uPol.x*0.9+uSem,TRES)
    RUIDO(4,n*3.1+uSem*1.9,h<uNiv.w?5:0)
#elif PATRON==6
    RUIDO(3,n*2.0+uSem,TRES)
    RUIDO(4,n*3.2+uSem+Z[3].xyz*0.4,6)
    RUIDO(5,n*5.0+uSem.yzx,5)
    RUIDO(6,n*16.0+uSem,TRES)
    RUIDO(7,n*40.0,1)
    RUIDO(8,n*30.0+uSem,1)
#elif PATRON==7
    RUIDO(3,n*2.0+uSem,TRES)
    RUIDO(4,n*6.0+uSem,TRES)
    RUIDO(5,n*7.0+uSem,3)
#elif PATRON==8
    RUIDO(3,n*1.6+uSem,TRES)
    RUIDO(4,n*2.0+uSem+Z[3].xyz*0.6,6)
#elif PATRON==10
    RUIDO(3,n*9.0+uSem,TRES)
    RUIDO(4,n*2.2+uSem,5)
    RUIDO(5,n*3.4+uSem.zxy,4)
#elif PATRON==12
    RUIDO(3,p*0.9,TRES)
    RUIDO(4,p*2.7,TRES)
    if(k==5)q=p+Z[3].xyz*0.9+Z[4].xyz*0.22;
    RUIDO(5,q*1.1,1)
    RUIDO(6,q*2.6+vec3(5.0),1)
    RUIDO(7,q*6.0+vec3(1.0),1)
    RUIDO(8,q*0.8,5)
    RUIDO(9,q*0.7+9.0,1)
    RUIDO(10,q*0.8+vec3(17.0),1)
#endif
${OCTAVAS()}
    Z[k]=vec4(r,0.0);
  }
  float gr=Z[0].x,g2=Z[1].x,g3=Z[2].x;
  vec3 c1,c2,h1,h2;float d1,d2;
  col=uMatA;m=1.0;
#if PATRON==0
  // Hierro meteorítico: láminas de Widmanstätten por granos + óxido en las tierras bajas
  vec3 nw=normalize(n+Z[3].xyz*0.05);
  semillas(nw,3.2,uSem*0.6,c1,c2,h1,h2,d1,d2);
  vec3 t1,t2;base2(c1,t1,t2);vec2 uv=vec2(dot(n-c1,t1),dot(n-c1,t2));
  float la=0.0;
  for(int i=0;i<3;i++){
    float a=h1.x*3.14159+float(i)*1.0472;
    float x=(uv.x*cos(a)+uv.y*sin(a))*uMatP.x;float y=(-uv.x*sin(a)+uv.y*cos(a))*uMatP.x;
    float id=floor(x);float hs=ph_hash11(id*3.1+float(i)*17.0+h1.y*91.0);
    float tr=smoothstep(0.1,0.3,sin(y*0.35+hs*40.0)*0.5+0.5);
    la=max(la,smoothstep(0.42,0.30,abs(fract(x)-0.5))*step(0.45,hs)*tr*(0.5+0.5*hs));
  }
  col=mix(uMatA,uMatA*0.52,la);
  col*=0.93+0.14*h1.z;
  float ox=smoothstep(0.02,0.38,g3*0.8-(alt-0.42)*1.1+gr*0.25-cav*0.8+uMatP.y);
  col=mix(col,mix(uMatB,uMatC,sat(gr*0.9+0.45)),ox*0.96);m=1.0-ox*0.94;
#elif PATRON==1
  // Oro nativo: pliegues, vetas de cuarzo y sombras de sulfuro
  float v=abs(Z[5].x),v2=abs(Z[6].x);
  float ve=max(smoothstep(0.045,0.01,v),smoothstep(0.03,0.008,v2)*0.8)*smoothstep(-0.1,0.25,g3);
  col=uMatA*(0.90+0.22*gr)*mix(vec3(1.0),vec3(1.0,0.86,0.72),smoothstep(0.1,0.5,-g3));
  col=mix(col,uMatB,ve);m=1.0-ve*0.95;
  col*=clamp(1.0+cav*1.6,0.45,1.25);
#elif PATRON==2
  // Cobre: rojo vivo en las crestas, óxido pardo y pátina verde donde hubo agua
  float pa=smoothstep(-0.02,0.30,g3*0.75-(alt-0.45)*1.35-cav*1.6+gr*0.22+uMatP.y);
  float ox=smoothstep(-0.25,0.2,g3*0.6+(0.55-alt)*0.6+gr*0.3);
  col=mix(uMatA,uMatC,ox*0.75);m=1.0-ox*0.35;
  col=mix(col,uMatB*(0.75+0.5*sat(gr+0.5)),pa*0.96);m=mix(m,0.0,pa);
#elif PATRON==3
  // Diamante: gema tallada con zonas de grafito
  semillas(n,uFac.x,uSem*0.77,c1,c2,h1,h2,d1,d2);
  float gf=smoothstep(0.08,0.2,g3+uMatP.y);
  float bd=bordeCelda(n,c1,c2)*uFac.x;
  {vec3 e1,e2,k1,k2;float f1,f2;semillas(n,uFac.x*2.7,uSem*0.19,e1,e2,k1,k2,f1,f2);
  col=mix(uMatA,uMatB,h1.y*h1.y)*(0.72+0.36*h1.z+0.20*k1.x);}
  col=mix(col,uMatC,exp(-bd*bd*900.0)*0.35);
  col=mix(col,vec3(0.018,0.018,0.022)*(1.0+gr*0.8+0.8*smoothstep(0.7,1.0,g2)),gf);m=1.0-gf;
#elif PATRON==4
  // Obsidiana: vidrio negro con bandas de flujo
  float fl=sin(dot(q,normalize(vec3(0.4,1.0,0.3)))*uMatP.x+Z[4].x*5.0);
  col=mix(uMatA,uMatB,smoothstep(0.2,1.0,fl)*0.8);
  float ce=smoothstep(0.18,0.34,g3+gr*0.12);col=mix(col,uMatC*(0.8+0.4*gr),ce*0.7);m=1.0-ce*0.85;
  col+=smoothstep(0.86,0.98,g2)*0.05*(1.0-ce);
#elif PATRON==5
  // Sal: polígonos blancos y lagunas de salmuera de colores
  semillas(normalize(n+Z[3].xyz*0.10/uPol.x),uPol.x,uSem*0.53,c1,c2,h1,h2,d1,d2);
  float bd=bordeCelda(n,c1,c2)*uPol.x;
  col=mix(uMatA,uMatB,smoothstep(0.0,0.6,g3+0.25)*0.6)*(0.93+0.12*h1.z+0.08*gr);
  col*=1.0-0.35*exp(-bd*bd*320.0);m=0.12;
  if(h<uNiv.w){
    float pr=sat((uNiv.w-h)/max(uNiv.w-uNiv.x,0.02));
    // Como en las fuentes termales, el color va por hondura: orilla, banda media y fondo, con orlas de sal
    float hs=h-cav*max(uNiv.z-max(uNiv.x,uNiv.w),0.03);
    float ho=sat(mix(pr,(uNiv.w-hs)/max(uNiv.w-uNiv.x,0.02),0.75));
    float z=sat(ho*1.25+Z[4].x*0.30+gr*0.07);
    vec3 sa=mix(uAgua[0],uAgua[2],smoothstep(0.08,0.30,z));
    sa=mix(sa,uAgua[1],smoothstep(0.30,0.56,z));
    sa*=1.0-0.62*smoothstep(0.55,1.0,z);
    float orla=smoothstep(0.55,1.0,sin(z*34.0+gr*3.0))*(1.0-smoothstep(0.10,0.42,z));
    col=mix(uMatA*1.02,sa,smoothstep(0.0,0.16,pr+ho*0.4));
    col=mix(col,mix(uMatA,sa,0.4),orla*0.5);m=1.0;
  }
#elif PATRON==6
  // Azufre (como Ío): depósitos amarillos, naranjas y blancos, calderas negras y anillos rojos
  float a=Z[4].x,b=Z[5].x;
  col=mix(uMatA,uMatB,smoothstep(-0.12,0.35,a+gr*0.15));
  col=mix(col,uMatC,smoothstep(0.08,0.4,b+gr*0.1+abs(n.y)*0.18-0.05));
  col=mix(col,uMatA*vec3(0.75,0.85,0.35),smoothstep(0.16,0.4,-a+b*0.3)*0.7);
  col*=1.0+gr*0.18+cav*0.8;m=0.0;
  vec3 nd=n+Z[6].xyz*0.012;float bn=Z[7].x,bm=Z[8].x;
  for(int i=uCero;i<uVolN;i++){
    vec4 v=uVol[i];vec3 dv=nd-v.xyz;float d=length(dv)/v.w;float hs=ph_hash13(v.xyz*50.0);
    if(d<5.0){
      col=mix(col,uPal[4],exp(-(d-1.9)*(d-1.9)*3.4)*step(0.35,hs)*0.85);
      col=mix(col,uHieloCol,exp(-(d-3.1)*(d-3.1)*2.2)*step(hs,0.5)*0.55);
      float cn=smoothstep(0.62,0.4,d+b*0.25);
      col=mix(col,vec3(0.03,0.02,0.018),cn*0.93);
      float br=smoothstep(0.2,0.08,d+0.05*bn);m=max(m,max(br,cn*smoothstep(0.75,0.95,1.0-abs(bm))*0.55)*step(0.25,hs));
    }
  }
#elif PATRON==7
  // Malaquita: bandas concéntricas alrededor de centros de crecimiento
  vec3 nw=normalize(n+Z[3].xyz*0.10+Z[4].xyz*0.018);
  semillas(nw,uMatP.x,uSem*0.7,c1,c2,h1,h2,d1,d2);
  float r=d1*uMatP.x*(6.0+7.0*h1.x)+h1.y*8.0+Z[5].x*0.5;
  float b=0.5+0.5*sin(r*2.6);b=mix(b,0.5+0.5*sin(r*6.1+1.0),0.35);
  float fi=pow(max(0.5+0.5*sin(r*1.13+h1.z*6.0),0.0),9.0);
  col=mix(uMatA,uMatB,smoothstep(0.15,0.9,b));col=mix(col,uMatC,fi*0.75);
  float bd=bordeCelda(nw,c1,c2)*uMatP.x;col*=0.72+0.28*smoothstep(0.0,0.10,bd);
  col*=1.0+gr*0.12;m=0.75;
#elif PATRON==8
  // Ámbar: miel translúcida con burbujas, hojas y astillas atrapadas
  float a=Z[4].x;
  col=mix(uMatA,uMatB,smoothstep(-0.35,0.4,a+gr*0.08));
  col=mix(col,uMatC,smoothstep(0.18,0.5,-a+0.15*sin(dot(n,vec3(0.3,1.0,0.2))*16.0+a*7.0)));
  semillas(n,17.0,uSem*0.9,c1,c2,h1,h2,d1,d2);
  float bu=d1*17.0;float rb=0.10+0.16*h1.x;
  float on=step(0.62,h1.y);
  col=mix(col,uMatB*1.25,on*smoothstep(rb,rb*0.8,bu)*0.6);col*=1.0-0.45*on*exp(-cuad((bu-rb)*26.0));
  semillas(n,7.0,uSem*0.37,c1,c2,h1,h2,d1,d2);
  vec3 t1,t2;base2(c1,t1,t2);float an=h1.x*6.283;vec2 uv=vec2(dot(n-c1,t1),dot(n-c1,t2))*7.0;
  uv=vec2(uv.x*cos(an)-uv.y*sin(an),uv.x*sin(an)+uv.y*cos(an));
  float ho=length(vec2(uv.x*(1.0+0.6*uv.x),uv.y*3.2+uv.x*uv.x*0.8))-0.30;
  float ne=smoothstep(0.02,0.0,abs(uv.y*3.2+uv.x*uv.x*0.8)*0.4)+smoothstep(0.35,0.5,abs(sin((uv.x+abs(uv.y)*1.4)*40.0)))*0.25;
  col=mix(col,vec3(0.10,0.035,0.008)*(1.0+ne*2.0),smoothstep(0.03,0.0,ho)*step(0.80,h1.z)*0.75);
  m=0.9;
#elif PATRON==9
  // Amatista: prismas violetas con puntas claras, matriz de cuarzo y toques de citrino
  semillas(n,uFac.x,uSem*0.77,c1,c2,h1,h2,d1,d2);
  vec3 e1,e2,k1,k2;float f1,f2;semillas(n,uFac.x*2.7,uSem*0.19,e1,e2,k1,k2,f1,f2);
  float pu=smoothstep(0.55,0.0,d1*uFac.x);
  col=mix(uMatA,uMatB,sat(pu*0.55+h1.y*0.35+k1.x*0.3-0.2));
  float bd=bordeCelda(n,c1,c2)*uFac.x;
  col=mix(col,uMatB*1.25,exp(-bd*bd*700.0)*0.5);
  float mz=smoothstep(0.14,0.3,g3);col=mix(col,vec3(0.80,0.76,0.84)*(0.85+0.2*gr),mz*0.85);
  float ci=smoothstep(0.22,0.4,-g3);col=mix(col,uMatC*(0.6+0.6*k1.y),ci*0.8);
  m=1.0-mz*0.5;
#elif PATRON==10
  // Ópalo: fondo lechoso con parches de colores que cambian con la luz (m = intensidad del juego de color)
  float a=Z[4].x;
  col=mix(uMatA,uMatB,smoothstep(-0.3,0.35,a));
  semillas(normalize(n+Z[3].xyz*0.02),13.0,uSem*0.9,c1,c2,h1,h2,d1,d2);
  float zo=smoothstep(-0.12,0.22,Z[5].x);
  vec3 e1,e2,k1,k2;float f1,f2;semillas(n,41.0,uSem*0.5,e1,e2,k1,k2,f1,f2);
  float hu=h1.x*0.8+k1.x*0.22;
  float ch=zo*(0.45+0.55*h1.y);
  col=mix(col,tono(hu)*0.85,ch*0.55);
  col=mix(col,uMatC,smoothstep(0.2,0.42,-a)*0.7);m=ch;
#elif PATRON==11
  // Bismuto: cada peldaño oxida en un color
  semillas(n,uFac.x,uSem*0.77,c1,c2,h1,h2,d1,d2);
  vec3 t1,t2;base2(c1,t1,t2);float an=h1.x*1.5708;vec3 u1=t1*cos(an)+t2*sin(an),u2=cross(c1,u1);
  vec3 dv=(n-c1)*uFac.x;float d=max(abs(dot(dv,u1)),abs(dot(dv,u2)));
  float pa=floor(d*uFac.z);
  float hu=h1.y+pa*0.085+g3*0.35;
  col=mix(vec3(0.62,0.55,0.60),tono(hu)*vec3(1.0,0.82,0.95),0.72)*(0.85+0.2*gr);
  float bo=smoothstep(0.42,0.58,fract(d*uFac.z));col*=0.80+0.28*bo;m=1.0;
#elif PATRON==12
  // Mármol: vetas finas sobre blanco
  float v=pow(max(1.0-abs(Z[5].x),0.0),13.0),v2=pow(max(1.0-abs(Z[6].x),0.0),17.0),v3=pow(max(1.0-abs(Z[7].x),0.0),18.0);
  float nb=smoothstep(-0.3,0.5,Z[8].x);
  col=mix(uMatA,uMatA*0.80,nb*0.7);
  col=mix(col,uMatB,sat(v*1.0*smoothstep(-0.25,0.3,g3+0.15)+v2*0.65*smoothstep(-0.2,0.2,Z[9].x)+v3*0.28));
  float au=pow(max(1.0-abs(Z[10].x),0.0),24.0)*smoothstep(0.0,0.3,g3);
  col=mix(col,uMatC,au*0.9);col*=1.0+gr*0.05;m=0.55;
#else
  // Mercurio: metal líquido, casi sin rasgos
  col=uMatA*(0.95+0.1*g3);m=1.0;
#endif
}
`;

const CIUDAD_COMUN = /* glsl */`
// Trama urbana: grandes centros con rondas y avenidas radiales, ciudades menores y manzanas.
// Devuelve x = altura de edificios, y = luz de calles y avenidas, z = densidad, w = identificador del barrio
uniform vec4 uUrb;   // densidad de centros, trazado, altura, extensión
float linU(float x,float w){return smoothstep(w,w*0.35,abs(x));}
// ex = dónde hay ciudad (extension); h1 vuelve con los números al azar de la manzana
float extension(float ruido){return smoothstep(0.0,0.16,ruido*0.8+uUrb.w-0.5);}
vec4 urbe(vec3 n,float ex,out vec3 h1){
  vec3 c1,c2,h2,t1,t2;float d1,d2;
  float luz=0.0,den=0.15,alt=0.0;
  float K=uUrb.x;float bar=0.0;
  for(int s=uCero;s<4;s++){ // tres tamaños de ciudad y, en la última vuelta, los barrios
    semillas(n,s<3?K:uUrb.x*uUrb.y,uSem*(s<3?0.4+0.21*float(s):0.83),c1,c2,h1,h2,d1,d2);
    base2(c1,t1,t2);
    if(s==3)break;
    float d=d1*K,an=atan(dot(n-c1,t2),dot(n-c1,t1));
    float on=s==0?1.0:step(0.25,h1.y);
    float R=0.34+0.3*h1.x;
    float nr=floor(4.0+h1.z*6.0);
    float cae=smoothstep(R*1.25,R*0.25,d);
    float an_=linU(fract(d/R*nr)-0.5,0.026*nr/4.0)*step(d,R*1.05);
    float na=floor(5.0+h1.y*9.0)*(d<R*0.5?1.0:2.0);
    float ra=linU((fract(an/6.28318*na)-0.5)*6.28318/na*d,0.0055*(1.0+0.6*h1.x))*step(0.02,d)*step(d,R*1.9)*smoothstep(R*1.9,R*0.9,d);
    float nu=exp(-d*d/(R*R*0.05));
    luz=max(luz,on*(an_*0.55*cae+ra*0.7+nu*0.9)*(s==0?1.0:s==1?0.8:0.6));
    float bd=bordeCelda(n,c1,c2)*K;
    luz=max(luz,linU(bd,s==0?0.009:0.010)*(s==0?0.95:0.7));
    den=max(den,on*cae*(s==0?1.0:0.85));
    if(s==1)bar=h1.x;
    K*=2.7;
  }
  float a=h1.x*1.5708;
  vec2 uv=vec2(dot(n-c1,t1),dot(n-c1,t2));uv=vec2(uv.x*cos(a)-uv.y*sin(a),uv.x*sin(a)+uv.y*cos(a));
  float G=uUrb.x*uUrb.y*(4.0+4.0*floor(h1.y*3.0));
  vec2 g=uv*G,ig=floor(g),fg=g-ig;
  float hs=ph_hash13(vec3(ig,h1.z*97.0));
  float hs2=ph_hash13(vec3(ig*1.7+3.0,h1.x*53.0));
  if(hs2>0.55){vec2 g2=fg*2.0;ig=ig*2.0+floor(g2)+100.0;fg=fract(g2);hs=ph_hash13(vec3(ig,h1.y*31.0));}
  float bo=min(min(fg.x,1.0-fg.x),min(fg.y,1.0-fg.y));
  float ma=smoothstep(0.04,0.12,bo);
  alt=ma*(0.15+0.85*pow(hs,2.2))*mix(0.25,1.0,den);
  luz=max(luz,(1.0-ma)*0.26*den);
  luz+=ma*(0.05+0.75*pow(hs,7.0)+0.10*step(0.6,hs2))*(0.2+0.8*den);
  return vec4(alt*ex,luz*ex,den*ex,bar);
}
`;

const ALTURA_CIUDAD = /* glsl */`
${CIUDAD_COMUN}
float alturaCiudad(vec3 n,float h,float ruido){
  vec3 h1;vec4 u=urbe(n,extension(ruido),h1);
  return h*0.35+u.x*uUrb.z+u.z*uUrb.z*0.5;
}
`;

const COLOR_CIUDAD = /* glsl */`
${CIUDAD_COMUN}
uniform vec3 uMatA;uniform vec3 uMatB;uniform vec3 uMatC;
void pinta(vec3 n,vec4 R,float cav,float alt,out vec3 col,out float m){
  vec4 Z[4];
  for(int k=uCero;k<4;k++){
    vec3 x=n*24.0+uSem;int o=5;
    RUIDO(1,n*2.2+uSem*1.6,5)
    RUIDO(2,n*1.7+uSem*0.6,5)
    RUIDO(3,n*2.9+uSem*0.9,5)
${OCTAVAS()}
    Z[k]=vec4(r,0.0);
  }
  float gr=Z[0].x,g3=Z[1].x,ex=extension(Z[2].x);
  vec3 h1;vec4 u=urbe(n,ex,h1);
  col=mix(uMatA,uMatB,sat(h1.y*0.8+g3*0.6))*(0.72+0.45*u.x+0.25*gr);
  col=mix(col,uMatC,step(0.86,h1.z)*0.55);
  // de día las grandes avenidas se ven como trazos oscuros
  col*=1.0-0.42*smoothstep(0.45,0.8,u.y);
  float pq=step(h1.z,0.10)*smoothstep(0.5,0.2,u.z);
  col=mix(col,uPal[4]*(0.8+0.6*gr),pq*0.85);
  col*=clamp(1.0+cav*0.7,0.55,1.35);
  // Zonas sin urbanizar: reservas naturales y embalses
  vec3 na=mix(uPal[5],uPal[4],smoothstep(-0.2,0.3,g3+gr*0.3))*(0.8+0.4*gr);
  float ag=smoothstep(0.10,0.13,Z[3].x);
  na=mix(na,uAgua[0],ag);
  col=mix(na,col,ex);
  m=sat(u.y*(1.0-pq*0.8));
}
`;

/* ================================================================== */
/*  GLSL · gigantes gaseosos y nubes (horneado)                          */
/* ================================================================== */

// Perfil de bandas compartido por el horno y la pantalla (los chorros mueven las bandas a distinta velocidad)
const BANDAS_GLSL = /* glsl */`
uniform vec4 uBan;    // nº de bandas, irregularidad, chorros, semilla
uniform vec4 uHexa;   // colatitud del hexágono, intensidad, fase, -
float bandaDe(vec3 n){
  float y=clamp(n.y,-1.0,1.0);float la=asin(y);
  if(uHexa.y>0.0&&y>0.0){
    float co=1.5708-la;float an=atan(n.z,n.x)+uHexa.z;
    float se=mod(an,1.0471976)-0.5235988;
    la+=(uHexa.x-uHexa.x*0.955/cos(se))*exp(-cuad((co-uHexa.x)/0.10))*uHexa.y;
  }
  float b=la/3.14159*uBan.x;
  return b+uBan.y*(0.55*sin(la*3.7+uBan.w)+0.35*sin(la*7.9+uBan.w*2.3)+0.18*sin(la*15.0+uBan.w*0.7));
}
float chorro(float b,float y){return sin(3.14159*b)*smoothstep(1.0,0.72,abs(y))+0.55*exp(-y*y*30.0);}
`;

const GAS_FRAG = /* glsl */`
${CUBO_GLSL}
${RUIDO_HORNO}
${BANDAS_GLSL}
uniform vec3 uSem;
uniform vec3 uGas[6];
uniform vec4 uTur;    // turbulencia, frecuencia, filamentos, pasos
uniform vec4 uGa2;    // contraste, borde de banda, cirros, bruma
uniform vec4 uVort[8];uniform vec4 uVortC[8];uniform int uVortN;
uniform vec4 uPolo;   // color + intensidad
float h1(float x){return fract(sin(x*127.1+uBan.w*31.7)*43758.5453);}
float r1(float x){float i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);return mix(h1(i),h1(i+1.0),f);}
vec3 color1(float i){return uGas[int(clamp(floor(h1(i*1.7+3.0)*4.999),0.0,4.0))];}
vec4 pinta(vec3 n){
  vec3 m=n; // de dónde viene lo que hay en n: se vuelve atrás a pasos cortos por donde ha soplado el viento
  bool cirros=uGa2.z>0.0;
  int pasos=min(int(uTur.w),40);
  vec4 Z[5];
  for(int t=uCero;t<pasos+5;t++){ // primero los pasos (k<0) y después los cinco ruidos
    int k=t-pasos;
    vec3 u=vec3(0.0),e=vec3(0.0);float re=0.0; // corriente en chorro, remolinos y cuánto pesan
    vec3 x=vec3(m.x,m.y*2.6,m.z)*uTur.y*1.6+uSem,y=x;int o=6;
    RUIDO(1,vec3(m.x*3.0,m.y*30.0,m.z*3.0)*(0.7+0.3*uTur.y)+uSem.yzx,5)
    RUIDO(2,vec3(m.x*7.0,m.y*16.0,m.z*7.0)+uSem.zxy,4)
    RUIDO(3,vec3(m.x*2.2,m.y*11.0,m.z*2.2)+uSem*1.9,cirros?6:0)
    RUIDO(4,n*1.5+uSem*0.8,cirros?3:0)
    if(k<0){
      float b=bandaDe(m),polo=smoothstep(0.72,0.94,abs(m.y));
      u=cross(vec3(0.0,1.0,0.0),m)*(chorro(b,m.y)*uBan.z);
      re=mix(0.45+0.55*abs(sin(3.14159*b)),2.4,polo);
      vec3 q=vec3(m.x,m.y*mix(1.9,1.0,polo),m.z)*uTur.y;
      x=q+uSem;y=q*2.4+uSem.zxy;o=2;
    }
${OCTAVAS({ pide: 'k<0', antes: `
      if(k<0&&i==1)x=y;`, luego: `
      else if(k<0)e+=cross(m,gd)*(i==0?0.050:0.036);` })}
    if(k>=0){Z[k]=vec4(r,0.0);continue;}
    e=e*uTur.x*re;
    for(int i=uCero;i<uVortN;i++){
      vec4 w=uVort[i];vec3 dv=m-w.xyz;float R=abs(w.w);
      float dl=dv.y/R;
      float d=sqrt(dot(dv-vec3(0.0,dv.y,0.0),dv-vec3(0.0,dv.y,0.0))*0.32+dv.y*dv.y)/R;
      u*=mix(1.0,smoothstep(0.6,1.5,d),1.0);
      u+=cross(w.xyz,m)*(w.w>0.0?1.0:-1.0)*uVortC[i].w*exp(-cuad(d-0.72)*6.0)*0.16/max(R,0.05)*R;
      // estela turbulenta a sotavento
      float lo=dot(dv,cross(vec3(0.0,1.0,0.0),w.xyz))*(w.w>0.0?1.0:-1.0);
      e*=1.0+2.2*exp(-dl*dl*1.2)*smoothstep(0.0,R*1.5,lo)*smoothstep(R*9.0,R*2.0,lo);
      e*=mix(0.25,1.0,smoothstep(0.7,1.3,d));
    }
    m=normalize(m-(u+e)*0.030);
  }
  float b=bandaDe(m)+Z[0].x*0.30*uTur.z;
  float i0=floor(b),f=b-i0;
  float w=uGa2.y;
  vec3 c=mix(color1(i0),color1(i0+1.0),smoothstep(1.0-w,1.0,f));
  c=mix(c,mix(color1(i0-1.0),color1(i0),0.5),smoothstep(w,0.0,f)*0.5);
  // subbandas y filamentos que siguen la corriente
  float su=r1(b*4.3)*0.6+r1(b*11.0+7.0)*0.4;
  float fi=Z[1].x,fi2=Z[2].x;
  vec3 cm=(uGas[0]+uGas[1]+uGas[2]+uGas[3]+uGas[4])*0.2;
  c=mix(cm,c,uGa2.x);
  c*=1.0+(su-0.5)*0.34*uGa2.x+fi*0.30*uTur.z+fi2*0.12*uTur.z;
  float al=sat(0.42+(lum(c)-lum(cm))*0.9+(su-0.5)*0.34+fi*0.36);
  float torm=smoothstep(0.12,0.45,fi2+0.3*uTur.x)*smoothstep(0.55,0.2,lum(c));
  // polos
  float po=smoothstep(0.62,0.95,abs(n.y)+fi2*0.05);
  c=mix(c,uPolo.rgb*(0.85+0.35*fi2+0.2*su),po*uPolo.w);
  if(uHexa.y>0.0&&n.y>0.0){
    float co=acos(clamp(n.y,-1.0,1.0));float an=atan(n.z,n.x)+uHexa.z;
    float hr=uHexa.x*0.955/cos(mod(an,1.0471976)-0.5235988);
    float x=co-hr;
    c=mix(c,uGas[5],exp(-x*x/0.0007)*0.75*uHexa.y);
    c=mix(c,uGas[5]*0.55,smoothstep(0.02,-0.02,x)*0.45*uHexa.y);
    c=mix(c,uGas[5]*0.22,smoothstep(0.075,0.03,co)*0.85*uHexa.y);
    c*=1.0+0.18*sin(co*150.0)*smoothstep(0.03,0.0,x)*uHexa.y;
  }
  for(int i=uCero;i<uVortN;i++){
    vec4 k=uVort[i];vec3 dv=n-k.xyz;float R=abs(k.w);
    float d=sqrt(dot(dv-vec3(0.0,dv.y,0.0),dv-vec3(0.0,dv.y,0.0))*0.32+dv.y*dv.y)/R;
    if(d<2.0){
      vec3 dm=m-k.xyz;float dd=length(dm)/R;
      vec3 ea=normalize(cross(vec3(0.0,1.0,0.0),k.xyz)+1e-5);
      float an=atan(dv.y,dot(dv,ea)*0.566);
      float es=sin(an*2.0-log(d+0.08)*7.0*sign(k.w)+fi2*1.5);
      float nu=smoothstep(1.0,0.72,d+fi*0.10);
      vec3 vc=uVortC[i].rgb*(0.86+0.16*es*smoothstep(0.05,0.4,d)+0.2*fi);
      vc*=1.0-0.28*exp(-cuad((d-0.62)*7.0));vc=mix(vc,uVortC[i].rgb*1.12,smoothstep(0.35,0.0,d)*0.5);
      c=mix(c,mix(cm,uGas[4],0.75),exp(-cuad((d-1.10)*5.5))*0.55);
      c=mix(c,vc,nu);al=mix(al,0.75,nu);torm*=1.0-nu;
    }
  }
  // cirros de metano, sombras incluidas
  if(cirros){
    float ci=Z[3].x,zo=smoothstep(0.05,0.35,Z[4].x);
    float k=smoothstep(0.24,0.50,ci)*zo*uGa2.z;
    c=mix(c,vec3(0.92,0.95,1.0),k);al=max(al,k);
  }
  c=mix(c,uGas[4],uGa2.w*0.5);
  return vec4(clamp(c,0.0,1.0),clamp(0.15+0.7*al-0.35*torm,0.0,1.0));
}
void main(){
  // en los mapas pequeños los filamentos caben en menos de un téxel: con una sola muestra salían granulados
  int N=uTam>300.0?1:4;
  vec4 s=vec4(0.0);
  for(int k=uCero;k<N;k++){
    vec2 o=N==1?vec2(0.0):k==0?vec2(-0.25,-0.75):k==1?vec2(0.75,-0.25):k==2?vec2(0.25,0.75):vec2(-0.75,0.25);
    s+=pinta(normalize(dirCubo(uCara,vUv+o/uTam)));
  }
  s/=float(N);
  gl_FragColor=vec4(sqrt(s.rgb),s.a);
}`;

const NUBES_FRAG = /* glsl */`
${CUBO_GLSL}
${RUIDO_HORNO}
uniform vec3 uSem;
uniform vec4 uNub;    // cobertura, escala, turbulencia, borde
uniform vec4 uNub2;   // peso de la latitud, células, cirros, velo
uniform vec4 uCic[6];uniform int uCicN; // ciclones: dirección + radio (signo = sentido)
uniform vec4 uPol2;   // tormenta de polvo: dirección + radio
uniform vec2 uPolI;   // polvo: intensidad, global
vec3 giro(vec3 n){
  vec3 m=n;
  for(int i=uCero;i<uCicN;i++){
    vec4 c=uCic[i];float R=abs(c.w);float d=length(m-c.xyz)/R;
    if(d<3.0){float th=sign(c.w)*(5.2*exp(-d*1.5)+0.9*exp(-d*0.7))*smoothstep(3.0,1.2,d);m=rotEje(m,c.xyz,th);}
  }
  return m;
}
void main(){
  vec3 n=normalize(dirCubo(uCara,vUv));
  float la=abs(n.y);
  vec3 g=giro(n),n7=rotY(n,0.7);
  bool celdas=uNub2.y>0.0,cirros=uNub2.z>0.0,velo=uNub2.w>0.0,polvo=uPolI.x>0.0;
  vec3 m=g,mc=n7,mp=n,mm=n,q=n;
  vec4 Z[14];
  for(int t=uCero;t<17;t++){
    int k=t-3; // las tres primeras vueltas son el viento, que arrastra por separado las nubes, los cirros y el polvo
    vec3 y=t==0?g:t==1?n7:n,tira=vec3(0.0);float amp=t==0?uNub.z:t==1?uNub.z*1.3:2.2;
    vec3 x=m*uNub.y+uSem*0.7;int o=k>=0?4:t==0||(t==1&&cirros)||(t==2&&polvo)?18:0;
    RUIDO(1,mm*uNub.y*2.3+uSem.zyx,3)
    RUIDO(2,mm*uNub.y*4.6+uSem.yzx,6)
    RUIDO(3,mm*uNub.y*13.0+uSem.zxy,4)
    RUIDO(4,n*90.0+uSem,1)
    RUIDO(5,n*190.0+uSem,1)
    RUIDO(6,n*9.0,celdas?TRES:0)
    RUIDO(7,n*1.9+uSem*1.1,celdas?1:0)
    RUIDO(8,vec3(q.x*2.4,q.y*7.5,q.z*2.4)+uSem*2.1,cirros?6:0)
    RUIDO(9,vec3(n.x*13.0,n.y*46.0,n.z*13.0)+uSem,cirros?1:0)
    RUIDO(10,n*1.4+uSem*1.6,cirros?1:0)
    RUIDO(11,vec3(m.x*1.6,m.y*4.2,m.z*1.6)+uSem*0.6,velo?6:0)
    RUIDO(12,mp*3.2+uSem*1.5,polvo?7:0)
    RUIDO(13,mp*11.0+uSem,polvo?4:0)
${OCTAVAS({ pide: 'k<0', antes: `
      bool gra=i%2==0;if(k<0)x=gra?y*1.7+uSem:y*4.3+uSem.zxy;`, luego: `
      else if(k<0){
        tira+=cross(y,gd)*(gra?0.016:0.0040);
        if(!gra){y=normalize(y+tira*amp*sign(y.y+0.02));tira=vec3(0.0);}
      }` })}
    if(k>=0)Z[k]=vec4(r,0.0);
    else if(t==0)m=y;
    else if(t==1)mc=y;
    else{mp=y;mm=normalize(mix(g,m,0.35));q=normalize(mix(n7,mc,0.7));}
  }
  float c=Z[0].x*0.86+0.20*Z[1].x;
  float gr=Z[2].x;
  // copos: cúmulos sueltos que muerden los bordes
  float cop=1.0-abs(Z[3].x)*2.2;
  float fina=Z[4].x*0.5+Z[5].x*0.3;
  float cov=uNub.x+uNub2.x*(0.17*exp(-cuad(n.y*6.5))-0.22*exp(-cuad((la-0.42)*5.5))+0.16*exp(-cuad((la-0.73)*5.0)));
  float th=0.62-cov*1.05;
  float x=c*0.84+gr*0.40+(cop-0.62)*0.12+fina*0.034;
  float de=smoothstep(th,th+uNub.w,x);
  // células convectivas (mar de nubes agrietado)
  if(celdas){
    vec3 c1,c2,h1,h2;float d1,d2;
    semillas(normalize(m+Z[6].xyz*0.008),34.0,uSem*0.8,c1,c2,h1,h2,d1,d2);
    float ce=smoothstep(0.02,0.24,bordeCelda(m,c1,c2)*34.0+gr*0.12);
    float zo=smoothstep(0.02,0.25,Z[7].x*0.5+0.25*c)*uNub2.y;
    de=mix(de,max(de*(0.35+0.65*ce),ce*0.62*smoothstep(th-0.42,th-0.05,x)),zo);
  }
  // cirros: velos finos estirados por el viento
  float ci=0.0;
  if(cirros)ci=smoothstep(0.06,0.55,Z[8].x+0.16*Z[9].x)*smoothstep(-0.2,0.35,Z[10].x)*uNub2.z;
  float tor=smoothstep(0.05,0.45,c+gr*0.5)*de;
  for(int i=uCero;i<uCicN;i++){
    vec4 k=uCic[i];float R=abs(k.w);vec3 dv=n-k.xyz;float d=length(dv)/R;
    if(d<2.6){
      vec3 t1,t2;base2(k.xyz,t1,t2);float an=atan(dot(dv,t2),dot(dv,t1));
      float ph=an*sign(k.w)-log(max(d,0.02))*2.9;
      float br=0.5+0.5*sin(ph*2.0+gr*2.2);float br2=0.5+0.5*sin(ph*5.0+gr*3.0+c*4.0);
      float den=smoothstep(0.52,0.22,d+gr*0.10);
      float ar=smoothstep(0.30,0.85,br*0.72+br2*0.30+gr*0.45)*smoothstep(1.55,0.55,d);
      float cu=max(den,ar*0.95);
      float ojo=smoothstep(0.045,0.085,d);
      float mu=exp(-cuad((d-0.12)*13.0))*0.25;
      float k2=smoothstep(2.1,0.9,d);
      de=mix(de,clamp(max(de*0.35*smoothstep(0.7,1.6,d),cu)+mu,0.0,1.0),k2)*mix(0.12,1.0,ojo);
      ci=max(ci*(1.0-k2),smoothstep(1.9,0.7,d)*smoothstep(0.25,0.8,br+gr*0.4)*0.55*ojo);
      tor=mix(tor,cu,k2*0.9);
    }
  }
  if(velo){
    // velo continuo: capa de nubes que cubre el planeta, con vetas y bandas
    float ve=0.55+0.45*Z[11].x+gr*0.12;
    de=mix(de,sat(ve),uNub2.w);tor=mix(tor,smoothstep(0.55,0.9,ve),uNub2.w);
  }
  float po=0.0;
  if(polvo){
    float f=Z[12].x*0.5+0.5;
    float d=length(n-uPol2.xyz)/uPol2.w+(f-0.5)*0.9;
    float zo=max(smoothstep(1.05,0.45,d),uPolI.y*smoothstep(0.35,0.75,f));
    po=zo*(0.55+0.6*f)*uPolI.x;
    po*=0.82+0.36*smoothstep(0.35,0.7,Z[13].x*0.5+0.5);
  }
  gl_FragColor=vec4(sat(de),sat(ci),sat(tor),sat(po));
}`;

/* ================================================================== */
/*  Horno: pinta cada planeta en mapas cúbicos                          */
/* ================================================================== */
// El relieve, el color y las nubes se calculan una sola vez en la GPU y se guardan en texturas cúbicas.
// Así el detalle puede ser enorme y después cada fotograma sale barato (móvil, realidad virtual, sistemas
// con muchos planetas). El horno trabaja a ratos, entre fotogramas, y afina la resolución según el tamaño
// con el que se ve el planeta. Un horno por renderer.

const HORNOS = new WeakMap();
const hornoDe = (renderer) => {
  let h = HORNOS.get(renderer);
  if (!h) { h = new Horno(renderer); HORNOS.set(renderer, h); }
  return h;
};
const NIVELES = [64, 128, 256, 512, 1024, 2048];
const MINIMO = 200 * 200;
const LADO = 64; // cara de la muestra con la que se miden las alturas de un relieve
const COSTE = { relieve: 3.2, color: 1.2, gas: 2.6, nubes: 1.6 };
const coste = (tipo, cara) => (COSTE[tipo] || 1) * (tipo === 'gas' && cara <= 256 ? 4 : 1); // el gas en pequeño lleva cuatro muestras por téxel

class Horno {
  constructor(renderer) {
    this.r = renderer;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.escena = new THREE.Scene();
    this.escena.matrixAutoUpdate = false;
    this.malla = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial());
    this.malla.frustumCulled = false;
    this.escena.add(this.malla);
    this.moldes = new Map(); // variante de shader -> material compartido
    this.cola = [];
    this.compilando = 0; // programas pedidos a la tarjeta que aún no están
    this.hilos = Math.max(3, Math.min(8, (globalThis.navigator?.hardwareConcurrency || 8) >> 1)); // cuántos a la vez
    this.presupuesto = MINIMO; // téxeles (ponderados) por paso; se adapta a la máquina
    this.techo = 1.6e6;
    this.pendiente = false;
    this.ultimo = 0;
    this.seguido = false; // ¿el paso anterior dejó trabajo para este fotograma?
    this.lecturas = [];
    this.antes = null; // la GPU avisa aquí de que le llega el turno al último paso...
    this.aviso = null; // ...y aquí de que lo ha acabado
    this.vueltas = 0; this.retraso = 0; // fotogramas esperando a que acabe, y de esos, los que ya estaba con él
    this.eco = null; this.calma = -1e9; this.espera = 0; // valla suelta para saber lo que tarda en contestar, cuándo contestó enseguida y desde cuándo hace falta
    this.latido = 0; this.hueco = 0; // hora del último latido (0 si no hay trabajo), y el hueco mayor desde el último paso
    this.tira = null;
    this.flotante = !!(renderer.extensions.get('EXT_color_buffer_float') || renderer.extensions.get('EXT_color_buffer_half_float'));
    this.mapas = new Set();
    renderer.domElement?.addEventListener?.('webglcontextrestored', () => { for (const m of this.mapas) m.perdidos(); });
  }

  molde(pase) {
    if (pase.molde) return pase.molde;
    const defs = { ...pase.defines };
    if (!this.flotante) defs.REL8 = 1;
    const clave = pase.tipo + '|' + Object.keys(defs).sort().map((k) => `${k}=${defs[k]}`).join(',') + '|' + (pase.variante || '');
    let m = this.moldes.get(clave);
    if (!m) {
      const uniforms = { uCara: { value: 0 }, uTam: { value: 64 }, uCero: { value: 0 } };
      for (const k in pase.params) uniforms[k] = { value: pase.params[k] };
      m = {
        clave, listo: false, espera: null, sabido: false, estrenado: false, // compilado, conocidas sus variables y dibujado alguna vez
        mat: new THREE.ShaderMaterial({ vertexShader: HORNO_VERT, fragmentShader: pase.frag, defines: defs, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false }),
      };
      m.mat.name = 'horno:' + pase.tipo;
      this.moldes.set(clave, m);
    }
    return (pase.molde = m);
  }

  nuevoCubo(cara, flotante) {
    const rt = new THREE.WebGLCubeRenderTarget(cara, {
      type: flotante && this.flotante ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RGBAFormat, colorSpace: THREE.NoColorSpace,
      minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false, stencilBuffer: false,
      anisotropy: Math.min(4, this.r.capabilities.getMaxAnisotropy?.() ?? 1),
    });
    return rt;
  }

  /**
   * Suelta un material, salvo que sea el último que usa su programa: three lo borraría con él, y el siguiente planeta parecido
   * tendría que compilarlo otra vez, con tirón. Ese se queda, sin sus texturas; hay uno por programa, así que no crecen.
   */
  jubila(m) {
    const programas = m.isShaderMaterial ? this.r.properties.get(m).programs : null;
    let ultimo = false;
    for (const p of programas?.values() ?? []) if (p.usedTimes < 2) ultimo = true;
    if (!ultimo) { m.dispose(); return; }
    for (const u in m.uniforms) { const v = m.uniforms[u].value; if (v?.isTexture || v?.[0]?.isTexture) m.uniforms[u] = { value: null }; }
  }

  // Guarda y repone el estado del renderer alrededor de un trabajo
  aparte(fn) {
    const r = this.r;
    const rt = r.getRenderTarget(), cf = r.getActiveCubeFace(), ml = r.getActiveMipmapLevel();
    const ac = r.autoClear, xr = r.xr.enabled, sa = r.shadowMap.autoUpdate;
    r.autoClear = false; r.xr.enabled = false; r.shadowMap.autoUpdate = false;
    try { return fn(); } finally {
      r.autoClear = ac; r.xr.enabled = xr; r.shadowMap.autoUpdate = sa;
      r.setRenderTarget(rt, cf, ml);
    }
  }

  encola(trabajo) {
    if (trabajo.urgente) this.cola.unshift(trabajo); else this.cola.push(trabajo);
    this.programa();
  }

  programa() {
    if (this.pendiente || !this.cola.length) return;
    this.pendiente = true;
    this.late();
    const sigue = () => { this.pendiente = false; this.paso(); };
    if (typeof requestAnimationFrame === 'function' && !(typeof document !== 'undefined' && document.hidden)) requestAnimationFrame(sigue);
    else setTimeout(sigue, 30);
  }

  /**
   * Mientras hay trabajo, un latido cada pocos milisegundos. Entre fotogramas atiende lo que la tarjeta tiene listo, y si falta
   * es que la página está ocupada con otra cosa: ese fotograma largo no es culpa del horno.
   */
  late() {
    if (this.latido) return;
    this.latido = reloj();
    const tic = () => {
      const t = reloj();
      this.hueco = Math.max(this.hueco, t - this.latido);
      this.atiende(t);
      this.latido = this.cola.length || this.lecturas.length ? t : 0;
      if (this.latido) setTimeout(tic, 4);
    };
    setTimeout(tic, 4);
  }

  /** ¿Sigue la tarjeta sin llegar a esta valla? */
  falta(valla) {
    const gl = this.r.getContext();
    return !!valla && !gl.isContextLost() && gl.clientWaitSync(valla, 0, 0) === gl.TIMEOUT_EXPIRED;
  }

  /**
   * Un paso entre fotogramas: gasta el presupuesto y vuelve a programarse si queda trabajo. Nunca manda un paso
   * antes de que la GPU haya terminado el anterior, así que en un equipo lento el horno tarda más, pero no atasca.
   */
  paso() {
    const gl = this.r.getContext(), ahora = reloj();
    const dt = ahora - this.ultimo, ocupada = this.hueco > 24; this.ultimo = ahora; this.hueco = 0;
    let tarde = this.seguido && dt > 36 && !ocupada;
    if (this.aviso) {
      if (this.antes && !this.falta(this.antes)) { gl.deleteSync(this.antes); this.antes = null; }
      if (this.falta(this.aviso) && this.vueltas++ < 240) { if (!this.antes) this.retraso++; this.programa(); return; }
      gl.deleteSync(this.aviso); gl.deleteSync(this.antes); this.aviso = this.antes = null;
      tarde ||= this.retraso > 2;
    }
    if (tarde) { // si se pierde un fotograma, baja y no vuelve a llegar tan arriba
      this.techo = Math.max(MINIMO, Math.min(this.techo, this.presupuesto * 0.85));
      this.presupuesto = Math.max(MINIMO, this.presupuesto * 0.6);
    } else if (this.seguido && dt < 21) this.presupuesto = Math.min(this.techo, this.presupuesto * 1.3);
    // Si la tarjeta está ocupada con lo de otros (al cargar), solo cabe un paso cada muchos fotogramas: que lleve el trabajo de todos ellos
    const ajenas = this.vueltas - this.retraso, tope = this.presupuesto * (ajenas > 4 ? Math.min(12, ajenas) : 1);
    this.vueltas = this.retraso = 0;
    if (gl.fenceSync) this.antes = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    let gastado = 0;
    this.aparte(() => {
      let vueltas = 0;
      while (gastado < tope && this.cola.length && vueltas++ < 64) {
        const t = this.siguiente(gastado > 0);
        if (!t) break;
        gastado += this.avanza(t, tope - gastado);
        if (t.hecho || t.cancelado) this.cola.splice(this.cola.indexOf(t), 1);
      }
    });
    if (gastado && gl.fenceSync) { this.aviso = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); }
    else { gl.deleteSync?.(this.antes); this.antes = null; }
    this.seguido = this.cola.length > 0;
    this.programa();
  }

  /** Pide a la tarjeta el programa de un pase, si nadie lo ha pedido aún. Solo entre fotogramas: three no deja compilar mientras dibuja. */
  compila(pase) {
    const m = this.molde(pase);
    if (m.listo || m.espera || this.compilando >= this.hilos) return;
    this.malla.material = m.mat;
    this.r.setRenderTarget(pase.destino, 0);
    this.compilando++;
    m.espera = (this.r.compileAsync ? this.r.compileAsync(this.escena, this.cam) : Promise.resolve())
      .catch(() => {}).then(() => { m.listo = true; m.sabido ||= !this.r.getContext().fenceSync; this.compilando--; this.programa(); });
  }

  // Primer trabajo de la cola que puede seguir: con el sombreador de su pase ya compilado y, si va a pintar el color, con las alturas
  // medidas. La tarjeta no termina de preparar un programa hasta que lo dibuja por primera vez, y eso puede llevarse un fotograma: los
  // nuevos se estrenan de uno en uno, cada uno al principio de un paso (con `conocidos` se dejan para el siguiente).
  // De paso pide los de los pases que vienen detrás. En Windows cada uno tarda, y a la vez se espera solo por el más lento.
  siguiente(conocidos) {
    let listo = null;
    for (const t of this.cola) {
      if (t.cancelado) { listo ??= t; continue; }
      for (let i = t.i; i < t.pases.length; i++) this.compila(t.pases[i]);
      const P = t.pases[t.i], m = P.molde;
      if (m.sabido && !(t.leyendo && P.tipo === 'color') && (m.estrenado || !conocidos)) listo ??= t;
      if (listo && this.compilando >= this.hilos) break;
    }
    return listo;
  }

  // Pinta la siguiente franja del trabajo; devuelve lo que ha costado
  avanza(t, tope, ya = false) {
    if (t.cancelado) return 0;
    const P = t.pases[t.i], S = P.muestra ? LADO : P.destino.width, peso = coste(P.tipo, S);
    const m = this.molde(P), u = m.mat.uniforms;
    m.listo = m.sabido = m.estrenado = true;
    if (t.f === 0 && t.y === 0) P.antes?.();
    for (const k in P.params) u[k].value = P.params[k];
    if (P.muestra) { // las seis caras de una vez, en fila
      this.malla.material = m.mat;
      u.uTam.value = S;
      for (let f = 0; f < 6; f++) {
        u.uCara.value = f; m.mat.uniformsNeedUpdate = true;
        P.destino.viewport.set(f * S, 0, S, S);
        this.r.setRenderTarget(P.destino);
        this.r.render(this.escena, this.cam);
      }
      t.i++; P.despues(t, ya);
      return 6 * S * S * peso;
    }
    u.uCara.value = t.f; u.uTam.value = S;
    const filas = Math.max(8, Math.min(S - t.y, Math.floor(tope / peso / S)));
    const ultima = t.f === 5 && t.y + filas >= S;
    P.destino.scissorTest = true;
    P.destino.scissor.set(0, t.y, S, filas);
    P.destino.texture.generateMipmaps = ultima;
    this.malla.material = m.mat;
    m.mat.uniformsNeedUpdate = true;
    this.r.setRenderTarget(P.destino, t.f);
    this.r.render(this.escena, this.cam);
    t.y += filas;
    if (t.y >= S) { t.y = 0; t.f++; }
    if (t.f >= 6) {
      t.f = 0; t.i++;
      P.destino.scissorTest = false;
      P.despues?.(t, ya);
      if (t.i >= t.pases.length) { t.hecho = true; t.alTerminar?.(); }
    }
    return filas * S * peso;
  }

  /** Hace un trabajo entero ahora mismo (miniaturas, capturas, pantallas de carga). */
  deUnaVez(t) {
    this.aparte(() => { while (!t.hecho && !t.cancelado) this.avanza(t, Infinity, true); });
  }

  /** Donde se pinta la muestra de un relieve para medirlo: seis caras pequeñas, una al lado de otra, y así se leen de una vez. */
  franja() {
    return (this.tira ||= new THREE.WebGLRenderTarget(6 * LADO, LADO, {
      type: this.flotante ? THREE.HalfFloatType : THREE.UnsignedByteType, format: THREE.RGBAFormat, colorSpace: THREE.NoColorSpace,
      minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false, depthBuffer: false, stencilBuffer: false,
    }));
  }

  /** Lee la muestra y saca sus alturas de referencia. Con prisa (`ya`) la página espera; si no, se copian a un búfer que recoge un latido. */
  mide(oceano, t, ya, listo) {
    const gl = this.r.getContext(), flota = this.flotante, tipo = flota ? gl.FLOAT : gl.UNSIGNED_BYTE;
    const datos = new (flota ? Float32Array : Uint8Array)(6 * LADO * LADO * 4);
    this.r.setRenderTarget(this.tira);
    if (ya || !gl.fenceSync) {
      gl.readPixels(0, 0, 6 * LADO, LADO, gl.RGBA, tipo, datos);
      listo(percentiles(datos, flota, oceano));
      return;
    }
    const pbo = gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, datos.byteLength, gl.STREAM_READ);
    gl.readPixels(0, 0, 6 * LADO, LADO, gl.RGBA, tipo, 0);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const aviso = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    t.leyendo = true;
    this.lecturas.push({ t, pbo, aviso, datos, fin: () => { t.leyendo = false; listo(percentiles(datos, flota, oceano)); } });
  }

  /**
   * Dos cosas paran la página hasta que Chrome ha despachado todo lo que la tarjeta tenga en cola, aunque el dato lleve rato listo: leer
   * las alturas y preguntar qué variables tiene un programa nuevo. Con la nave cargando es más de una décima. Se hacen aquí, de una en
   * una y cuando la tarjeta contesta enseguida; si no hay manera, a los tres segundos.
   */
  atiende(t) {
    const gl = this.r.getContext();
    if (gl.isContextLost()) { for (const l of this.lecturas) l.t.cancelado = true; this.lecturas.length = 0; this.eco = null; return; }
    this.lecturas = this.lecturas.filter((l) => { if (l.t.cancelado) { gl.deleteSync(l.aviso); gl.deleteBuffer(l.pbo); } return !l.t.cancelado; });
    const l = this.lecturas.find((x) => !this.falta(x.aviso));
    let nuevo = null;
    if (!l) for (const m of this.moldes.values()) if (m.listo && !m.sabido) { nuevo = m; break; }
    if (!l && !nuevo) { this.espera = 0; return; }
    this.espera ||= t;
    if (!this.responde(t, t - this.espera)) return;
    if (nuevo) {
      const p = this.r.properties.get(nuevo.mat).currentProgram;
      p?.getUniforms(); p?.getAttributes();
      nuevo.sabido = true;
      return;
    }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, l.pbo);
    gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, l.datos);
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    gl.deleteSync(l.aviso); gl.deleteBuffer(l.pbo);
    this.lecturas.splice(this.lecturas.indexOf(l), 1);
    l.fin();
  }

  /** ¿Contesta la tarjeta enseguida? Se le manda una valla suelta y se mira lo que tarda en volver: cuanto más se lleva esperando, más vale. */
  responde(t, espera) {
    const gl = this.r.getContext();
    if (t - this.calma < 20 || espera > 3000) return true;
    if (this.eco) {
      if (this.falta(this.eco.valla)) return false;
      const tardo = t - this.eco.t;
      gl.deleteSync(this.eco.valla); this.eco = null;
      if (tardo < 50 + espera / 20) { this.calma = t; return true; }
    }
    this.eco = { valla: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), t };
    gl.flush();
    return false;
  }
}

// Lo que pesa cada muestra de una cara: las de las esquinas del cubo cubren menos superficie. Es igual en las seis.
let PESOS = null;
function pesos() {
  if (!PESOS) {
    PESOS = new Float32Array(LADO * LADO);
    for (let l = 0; l < LADO; l++) for (let c = 0; c < LADO; c++) { const x = (c + 0.5) / LADO * 2 - 1, y = (l + 0.5) / LADO * 2 - 1; PESOS[l * LADO + c] = Math.pow(1 + x * x + y * y, -1.5); }
  }
  return PESOS;
}

/** Percentiles de altura de la muestra de un relieve, ponderados por la superficie real. */
function percentiles(datos, flota, oceano) {
  const N = LADO * LADO, total6 = N * 6, P = pesos();
  const val = new Float32Array(total6), bits = new Uint32Array(val.buffer), clave = new Uint32Array(total6);
  let orden = new Uint16Array(total6), otro = new Uint16Array(total6);
  for (let f = 0, i = 0; f < 6; f++) for (let l = 0; l < LADO; l++) for (let c = 0; c < LADO; c++, i++) {
    const a = datos[((l * 6 + f) * LADO + c) * 4 + 3];
    val[i] = (flota ? a : (a / 255 - 0.5) * 3.2) + 0;
    clave[i] = bits[i] >>> 31 ? ~bits[i] : bits[i] | 0x80000000; // los bits de un decimal, puestos para que se ordenen como enteros
    orden[i] = i;
  }
  // Son 24.576 alturas de una vez en el hilo de la página. Repartirlas en casillas, once bits cada vez, cuesta diez veces menos
  // que un sort con función de comparar, y deja el mismo orden.
  for (let d = 0; d < 33; d += 11) {
    const casilla = new Uint32Array(2049);
    for (let i = 0; i < total6; i++) casilla[((clave[i] >>> d) & 2047) + 1]++;
    for (let i = 1; i < 2048; i++) casilla[i] += casilla[i - 1];
    for (let n = 0; n < total6; n++) { const i = orden[n]; otro[casilla[(clave[i] >>> d) & 2047]++] = i; }
    [orden, otro] = [otro, orden];
  }
  let total = 0; for (let i = 0; i < total6; i++) total += P[i % N];
  const q = (f) => { let s = 0; for (let n = 0; n < total6; n++) { const i = orden[n]; s += P[i % N]; if (s >= f * total) return val[i]; } return val[orden[total6 - 1]]; };
  return new THREE.Vector4(q(0.03), q(0.5), q(0.97), oceano > 0 ? q(Math.min(0.995, oceano)) : -9);
}

/** Mapas de un cuerpo (planeta, compañero o luna) y su nivel de detalle. */
class Mapas {
  constructor(receta, { tope = 1024, alCambiar } = {}) {
    this.receta = receta; this.tope = tope; this.alCambiar = alCambiar;
    this.horno = null; this.actual = null; this.cara = 0; this.trabajo = null; this.pidiendo = 0;
    this.niv = null; this.chico = 0;
  }

  lista(cara, H) {
    const R = this.receta, d = {}, pases = [];
    if (R.relieve) {
      d.relieve = H.nuevoCubo(cara, true);
      const pase = { tipo: 'relieve', frag: R.relieve.frag, variante: R.relieve.variante, defines: R.relieve.defines, params: R.relieve.params };
      if (!this.niv) pases.push({ ...pase, destino: H.franja(), muestra: true,
        despues: (t, ya) => H.mide(R.oceano, t, ya, (niv) => { this.niv = niv; R.color.params.uNiv.copy(niv); this.alNivel?.(niv); }) });
      pases.push({ ...pase, destino: d.relieve });
    }
    if (R.nubes) { // antes que el color, que tiene que esperar a las alturas
      d.nubes = H.nuevoCubo(Math.min(cara, 1024), false);
      pases.push({ tipo: 'nubes', destino: d.nubes, frag: R.nubes.frag, variante: '', defines: R.nubes.defines, params: R.nubes.params });
    }
    if (R.relieve) {
      d.color = H.nuevoCubo(cara, false);
      pases.push({ tipo: 'color', destino: d.color, frag: R.color.frag, variante: R.color.variante, defines: R.color.defines, params: R.color.params, antes: () => { R.color.params.uRelieve = d.relieve.texture; } });
    }
    if (R.gas) {
      d.color = H.nuevoCubo(cara, false);
      pases.push({ tipo: 'gas', destino: d.color, frag: R.gas.frag, variante: '', defines: R.gas.defines, params: R.gas.params });
    }
    return { d, pases };
  }

  crea(cara, H, urgente) {
    const { d, pases } = this.lista(cara, H);
    const t = { pases, i: 0, f: 0, y: 0, hecho: false, cancelado: false, urgente };
    t.suelta = () => { for (const k in d) d[k].dispose(); };
    t.alTerminar = () => {
      const viejo = this.actual;
      this.actual = d; this.cara = cara; this.trabajo = null; this.pidiendo = 0;
      this.alCambiar?.(d, cara, viejo);
      if (viejo) for (const k in viejo) viejo[k].dispose();
    };
    return t;
  }

  /** Pide la resolución adecuada; el horno la irá haciendo entre fotogramas. */
  pide(renderer, cara) {
    const H = (this.horno ||= hornoDe(renderer));
    H.mapas.add(this);
    cara = Math.min(cara, this.tope);
    if (this.trabajo) { if (cara <= this.pidiendo || !this.actual) return; this.cancela(); }
    if (!this.actual) cara = Math.min(cara, H.presupuesto > 4e5 ? 256 : 128); // primero algo rápido que enseñar, más fino si el equipo ya ha demostrado que puede
    if (this.actual && cara <= this.cara) {
      // si lleva mucho rato viéndose pequeño, libera memoria
      if (cara * 4 <= this.cara && this.cara > 256) { if (++this.chico < 600) return; } else { this.chico = 0; return; }
    }
    this.chico = 0;
    this.pidiendo = cara;
    this.trabajo = this.crea(cara, H, !this.actual);
    H.encola(this.trabajo);
  }

  /** Hornea ya, sin repartir entre fotogramas. */
  ya(renderer, cara) {
    const H = (this.horno ||= hornoDe(renderer));
    H.mapas.add(this);
    cara = Math.min(cara, this.tope);
    if (this.actual && this.cara >= cara) return;
    this.cancela();
    H.deUnaVez(this.crea(cara, H));
  }

  cancela() { if (this.trabajo) { this.trabajo.cancelado = true; this.trabajo.suelta(); this.trabajo = null; this.pidiendo = 0; } }
  perdidos() { this.cancela(); this.actual = null; this.cara = 0; this.alCambiar?.(null, 0, null); }
  dispose() {
    this.cancela();
    if (this.actual) for (const k in this.actual) this.actual[k].dispose();
    this.actual = null; this.horno?.mapas.delete(this);
  }
}

/* ================================================================== */
/*  GLSL · lo que se dibuja en cada fotograma                           */
/* ================================================================== */
// Casi todo son lecturas de los mapas horneados. La luz se calcula en el espacio del propio planeta.

const PANT_VERT = /* glsl */`
precision highp samplerCube;
uniform vec3 uLightDir;uniform float uRadG;
varying vec3 vObj;varying vec3 vW;varying vec3 vCam;varying vec3 vLuz;
#ifdef FORMA
uniform samplerCube uRelieve;uniform vec4 uForma;
#endif
void main(){
  vObj=position/uRadG;vec3 p=position;
#ifdef FORMA
  p*=1.0+uForma.x*uForma.w*(textureLod(uRelieve,normalize(position),uForma.z).a-uForma.y);
#endif
  vLuz=uLightDir*mat3(modelMatrix);
  vCam=(inverse(modelMatrix)*vec4(cameraPosition,1.0)).xyz/uRadG;
  vec4 w=modelMatrix*vec4(p,1.0);vW=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;

const PANT_COMUN = /* glsl */`
precision highp samplerCube;
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;
uniform vec4 uOcc[6];uniform int uOccN;
uniform float uExpo;
varying vec3 vObj;varying vec3 vW;varying vec3 vCam;varying vec3 vLuz;
// Luz del sol tras cruzar el aire: neutra a mediodía, teñida al salir y al ponerse
#define OCASO(hz) exp(-uOcaso*uAire.x*(1.0/(max(hz,0.0)+0.06)-0.943))
float sat(float x){return clamp(x,0.0,1.0);}
float cuad(float x){return x*x;}
float lum(vec3 c){return dot(c,vec3(0.299,0.587,0.114));}
vec3 giraY(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x*c+v.z*s,v.y,-v.x*s+v.z*c);}
float azar(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 azar33(vec3 p){p=fract(p*vec3(0.1031,0.1030,0.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
// Sombra de lunas y compañeros
float eclipse(vec3 P){
  float s=0.0;vec3 Lw=normalize(uLightDir);
  for(int i=0;i<6;i++){
    if(i>=uOccN)break;
    vec4 o=uOcc[i];vec3 oc=o.xyz-P;float l2=dot(oc,oc);
    if(l2<o.w*o.w*1.07)continue;
    float t=dot(oc,Lw);if(t<=0.0)continue;
    float d=sqrt(max(l2-t*t,0.0));float pe=o.w*0.05+t*0.02;
    s=max(s,1.0-smoothstep(o.w-pe,o.w+pe,d));
  }
  return 1.0-s;
}
#ifdef ANILLOS
uniform sampler2D uAnT[ANILLOS];uniform vec3 uAnC;uniform vec3 uAnN[ANILLOS];uniform vec3 uAnR[ANILLOS];
float unAnillo(vec3 P,vec3 Lw,sampler2D T,vec3 nr,vec3 r){
  float de=dot(Lw,nr);if(abs(de)<2e-3)return 1.0;
  float t=dot(uAnC-P,nr)/de;
  float d=(length(P+Lw*t-uAnC)-r.x)/(r.y-r.x),w=max(fwidth(d),1e-4);
  // con el sol casi en el plano, el anillo entero cae en un píxel o dos: se pesa la parte que cubre, para que no haga escalones
  float cu=clamp((min(d+0.5*w,1.0)-max(d-0.5*w,0.0))/w,0.0,1.0);
  if(t<=0.0||cu<=0.0)return 1.0;
  float a=textureLod(T,vec2(clamp(d,0.0,1.0),0.5),log2(max(w*1024.0,1.0))).a*cu;
  return mix(1.0,exp(-a*r.z*1.5/max(abs(de),0.3)),smoothstep(0.012,0.075,abs(de)));
}
float sombraAnillos(vec3 P){
  vec3 Lw=normalize(uLightDir);
  float s=unAnillo(P,Lw,uAnT[0],uAnN[0],uAnR[0]);
#if ANILLOS>1
  s*=unAnillo(P,Lw,uAnT[1],uAnN[1],uAnR[1]);
#endif
  return s;
}
#else
float sombraAnillos(vec3 P){return 1.0;}
#endif
#ifdef RAYOS
// Relámpagos: luz difusa dentro de las nubes. Los destellos los programa JS (ver Tormentas).
uniform vec4 uRayo[6];uniform vec2 uRayoR[6];uniform vec3 uRayoCol;
vec2 relampago(vec3 n){
  vec2 s=vec2(0.0);
  for(int i=0;i<6;i++){
    float I=uRayo[i].w;if(I<=0.002)continue;
    vec3 d=n-uRayo[i].xyz;float q=dot(d,d)/(uRayoR[i].x*uRayoR[i].x);
    if(q>18.0)continue;
    s+=I*vec2(exp(-q*3.0),exp(-q*0.42));
  }
  return s;
}
#endif
// Revelado: exposición, hombro suave sin virar el tono y conversión al espacio de salida
vec3 revela(vec3 c){
  c*=uExpo;
  float l=max(max(c.r,max(c.g,c.b)),1e-5);
  float f=l<0.55?l:0.55+0.45*(1.0-exp(-(l-0.55)/0.45));
  c*=f/l;
  c=mix(c,vec3(f),smoothstep(1.0,5.0,l)*0.5);
  c=linearToOutputTexel(vec4(c,1.0)).rgb;
  return max(c+(azar(gl_FragCoord.xy)-0.5)/255.0,0.0);
}
`;

const SUPERFICIE_FRAG = /* glsl */`
${PANT_COMUN}
uniform samplerCube uRelieve;uniform samplerCube uColor;
uniform float uListo;uniform vec3 uColMedio;
uniform vec4 uRel;      // amplitud real del relieve, nivel del mar, téxeles por radián, nivel medio
uniform vec4 uAire;     // espesor óptico, penumbra, luz ambiente, brillo del agua
uniform vec3 uOcaso;    // extinción rasante (tiñe la luz del amanecer)
uniform vec3 uCielo;
uniform vec3 uEmis;uniform vec3 uEmis2;uniform vec2 uEmisP; // incandescencia: color templado, color caliente, intensidad de cada uno
uniform float uCity;uniform float uCityThr;uniform vec3 uCityColor;uniform vec3 uCiuB;
uniform vec4 uMetal;    // metal, rugosidad, centelleo, iridiscencia
uniform vec4 uMetal2;   // translucidez, juego de color, entorno, lóbulo ancho
uniform vec4 uCompa;    // luz reflejada por el compañero: dirección (mundo) e intensidad
uniform vec3 uCompaCol;
#ifdef NUBES
uniform samplerCube uNubes;uniform float uCloudRel;uniform vec2 uNubS;
#endif
uniform mat4 modelMatrix;
float ggx(float nh,float a){float a2=a*a;float d=nh*nh*(a2-1.0)+1.0;return a2/(3.14159*d*d);}
float visi(float nl,float nv,float a){float a2=a*a;return 0.5/(nl*sqrt(nv*nv*(1.0-a2)+a2)+nv*sqrt(nl*nl*(1.0-a2)+a2)+1e-4);}
vec3 arco(float t){return 0.5+0.5*cos(6.28318*(t+vec3(0.0,0.33,0.67)));}
// Entorno inventado para que los metales y vidrios tengan algo que reflejar
vec3 entorno(vec3 d){
  vec3 w=normalize(mat3(modelMatrix)*d);
  float b=exp(-cuad(dot(w,normalize(vec3(0.35,0.86,-0.36)))*2.4));
  float c=0.5+0.5*sin(w.x*5.0+sin(w.y*7.0)*1.3)*sin(w.z*4.0+w.y*3.0);
  return vec3(0.008,0.007,0.016)+vec3(0.20,0.155,0.29)*b*(0.30+0.95*c)+vec3(0.03,0.045,0.075)*smoothstep(0.0,1.0,w.y);
}
#ifdef DETALLE
// Ruido de gradiente barato para cuando la cámara se acerca más que los mapas
vec4 ruidoD(vec3 x){
  vec3 i=floor(x),f=fract(x);vec3 u=f*f*f*(f*(f*6.0-15.0)+10.0),du=30.0*f*f*(f*(f-2.0)+1.0);
  float a=azar33(i).x,b=azar33(i+vec3(1,0,0)).x,c=azar33(i+vec3(0,1,0)).x,d=azar33(i+vec3(1,1,0)).x;
  float e=azar33(i+vec3(0,0,1)).x,g=azar33(i+vec3(1,0,1)).x,h=azar33(i+vec3(0,1,1)).x,k=azar33(i+vec3(1,1,1)).x;
  float k0=a,k1=b-a,k2=c-a,k3=e-a,k4=a-b-c+d,k5=a-c-e+h,k6=a-b-e+g,k7=-a+b+c-d+e-g-h+k;
  return vec4(k0+k1*u.x+k2*u.y+k3*u.z+k4*u.x*u.y+k5*u.y*u.z+k6*u.z*u.x+k7*u.x*u.y*u.z,
    du*vec3(k1+k4*u.y+k6*u.z+k7*u.y*u.z,k2+k5*u.z+k4*u.x+k7*u.z*u.x,k3+k6*u.x+k5*u.y+k7*u.x*u.y));
}
#endif
void main(){
  vec3 n=normalize(vObj),L=normalize(vLuz),V=normalize(vCam-n);
  vec4 R=textureCube(uRelieve,n);vec4 C=textureCube(uColor,n);
  vec3 alb=mix(uColMedio,C.rgb*C.rgb,uListo);float m=C.a*uListo;
  float hz=dot(n,L);
  float agua=0.0;
#ifdef HAY_MAR
  agua=smoothstep(uRel.y+0.004,uRel.y-0.004,R.a)*uListo*step(0.6,m);
#endif
  vec3 g=R.xyz-n*dot(R.xyz,n);
  float am=uRel.x*uListo*(1.0-agua);
#ifdef DETALLE
  {
    float px=max(length(dFdx(n)),length(dFdy(n)));
    float k=smoothstep(1.1,0.35,px*uRel.z)*uListo;
    if(k>0.0){
      vec4 d1=ruidoD(n*uRel.z*0.55),d2=ruidoD(n*uRel.z*1.25+7.0);
      g+=(d1.yzw*0.55*1.0+d2.yzw*1.25*0.45)*uRel.z*k*0.010*(0.6+min(length(g)*0.15,1.6))/max(uRel.x*20.0,0.35);
      alb*=1.0+k*((d1.x-0.5)*0.30+(d2.x-0.5)*0.18)*(1.0-agua);
      g-=n*dot(g,n);
    }
  }
#endif
  vec3 N=normalize(n-g*am);
  float nl=max(dot(N,L),0.0),nv=clamp(dot(N,V),0.03,1.0);
  // Luz: extinción rasante y penumbra
  vec3 sol=uLightColor*OCASO(hz);
  float dia=smoothstep(-0.015-uAire.y,0.04+uAire.y,hz);
  float so=eclipse(vW)*sombraAnillos(vW);
#ifdef SOMBRAS
  if(hz>-0.02&&hz<0.72&&uListo>0.5){
    vec3 Lt=L-n*hz;float lt=max(length(Lt),1e-3);Lt/=lt;float ta=max(hz,0.0)/lt;
    float s=2.2/uRel.z+0.004,ss=1.0;float h0=max(R.a,uRel.y);
    for(int i=0;i<8;i++){
      float hq=textureLod(uRelieve,n+Lt*s,float(i)*0.35).a;
      float e=(max(hq,uRel.y)-h0)*uRel.x-(s*ta+0.5*s*s);
      ss=min(ss,1.0-smoothstep(-0.10,0.16,e/s));
      s*=1.52;
    }
    so*=mix(1.0,ss,smoothstep(0.72,0.5,hz));
  }
#endif
#ifdef NUBES
  {
    vec3 q=giraY(normalize(n+(L-n*hz)*uNubS.y/max(hz,0.25)),uCloudRel);
    vec4 cn=textureCube(uNubes,q);
    so*=1.0-uNubS.x*sat(cn.r*0.9+cn.g*0.25+cn.a*0.6)*smoothstep(-0.05,0.25,hz);
  }
#endif
  float luz=nl*dia*so;
  vec3 amb=uCielo*(uAire.z*smoothstep(-0.25,0.5,hz)*so)+vec3(0.0045,0.0045,0.0075);
  vec3 lit=alb*(sol*luz*1.12+amb);
  vec3 H=normalize(L+V);float nh=sat(dot(N,H)),vh=sat(dot(V,H));
  float noche=1.0-smoothstep(-0.14,0.10,hz);
#ifdef MINERAL
  {
    float met=uMetal.x*m;float ru=mix(0.92,uMetal.y,m);
    vec3 F0=mix(vec3(0.045),alb,met);
    float a1=max(ru*ru,0.003);
    float fv=pow(1.0-vh,5.0);
    vec3 sp=(F0+(1.0-F0)*fv)*ggx(nh,a1)*visi(max(nl,0.02),nv,a1)*3.14159;
    vec3 Rf=reflect(-V,N);
    float fe=pow(1.0-nv,5.0);
    // El reflejo: cielo inventado y el resplandor ancho de la estrella (es lo que hace que parezca metal)
    float rl=max(dot(Rf,L),0.0);float dentro=so*smoothstep(-0.22,0.16,hz);
    vec3 en=(entorno(Rf)*uMetal2.z*mix(1.0,0.45,ru)+sol*uMetal2.w*(pow(rl,mix(10.0,2.2,ru))*0.9+0.10*luz)*dentro)*(F0+(max(vec3(1.0-ru),F0)-F0)*fe)*mix(0.2,1.0,m);
    lit=alb*(1.0-met)*(sol*luz*1.12+amb)+min(sp,vec3(30.0))*sol*luz*1.12+en*(0.30+0.70*max(dia,0.25));
    if(uMetal2.x>0.0){
      // Translúcido: la luz entra, rebota y sale teñida por el borde
      float en2=sat((hz+0.55)/1.55);
      float bo=pow(1.0-sat(dot(n,V)),2.5);
      float tr=pow(max(dot(-V,L),0.0),3.0);
      lit+=alb*uLightColor*uMetal2.x*so*(en2*en2*0.55*mix(vec3(1.0),alb*1.6,0.6)+bo*(0.35*en2+1.6*tr));
    }
    if(uMetal2.y>0.0){
      // Juego de color: el tono depende de la faceta y del ángulo
      float an=dot(N,V)*2.3+dot(N,L)*1.3;
      lit+=arco(an+lum(C.rgb)*5.0)*(0.35+0.65*alb)*uMetal2.y*m*sol*(pow(nh,5.0)*0.9+0.30*luz);
    }
    if(uMetal.w>0.0)lit*=mix(vec3(1.0),0.45+1.1*arco(nv*1.25+lum(alb)*0.6),uMetal.w*m);
    if(uMetal.z>0.0){
      // Gema: cada faceta refleja por dentro en tres direcciones propias; las que apuntan a la estrella se encienden
      vec3 br=vec3(0.0),fu=vec3(0.0),am2=vec3(0.0);
      for(int i=0;i<3;i++){
        vec3 j=sin(N.yzx*(9.0+float(i)*4.0)+N.zxy*7.0+float(i)*2.1)*0.5;
        vec3 rf=reflect(-V,normalize(N+j*1.15));
        float q=max(dot(rf,L),0.0);
        br+=pow(q,6.0);am2+=entorno(rf);
        fu+=pow(max(vec3(dot(rf,normalize(L+j*0.12)),q,dot(rf,normalize(L-j*0.12))),0.0),vec3(90.0));
      }
      lit+=((alb*0.75+0.12)*br*0.60+fu*1.5)*uMetal.z*m*sol*(so*smoothstep(-0.25,0.08,hz))+am2*alb*uMetal.z*0.5*m*(0.35+0.65*dia);
    }
  }
#else
  {
    // Agua y hielo: brillo del sol y reflejo del cielo
    float a1=mix(0.30,0.105,agua);
    float F=0.02+0.98*pow(1.0-vh,5.0);
    float sp=F*ggx(nh,a1)*visi(max(nl,0.02),nv,a1)*3.14159*(agua>0.5?uAire.w:m*1.6);
    lit+=sol*min(sp,1.9)*luz*1.15;
    lit+=uCielo*agua*(0.02+0.6*pow(1.0-nv,4.0))*dia*so*uAire.z*6.0;
  }
#endif
#ifdef LAVA
  {
    float x=m*(0.90+0.10*sin(uTime*0.55+C.r*60.0+n.x*9.0+n.y*7.0));
    lit=mix(lit,lit*0.6,m);
    lit+=(uEmis*pow(x,1.6)*uEmisP.x+uEmis2*pow(x,4.0)*uEmisP.y)*(0.66+0.34*noche);
  }
#endif
#ifdef CIUDAD
  {
    // cada barrio tiene su color de farolas
    float t=0.5+0.5*sin(n.x*17.0+2.0*sin(n.y*13.0+n.z*5.0))*sin(n.z*15.0+2.0*sin(n.x*11.0-n.y*7.0));
    vec3 cc=mix(uCityColor,uCiuB,0.12+0.76*smoothstep(0.25,0.85,t+0.35*(m-0.5)));
    lit+=cc*(m*m*1.5+pow(m,6.0)*1.6)*uCity*(noche+0.015);
  }
#endif
  if(uCompa.w>0.0){
    vec3 Lc=normalize(uCompa.xyz*mat3(modelMatrix));
    lit+=alb*uCompaCol*uCompa.w*max(dot(N,Lc),0.0)*(1.0-0.8*dia);
  }
  gl_FragColor=vec4(revela(lit),1.0);
}`;

const GAS_PANT_FRAG = /* glsl */`
${PANT_COMUN}
${BANDAS_GLSL}
uniform samplerCube uColor;uniform float uListo;uniform vec3 uColMedio;
uniform vec4 uAire;uniform vec3 uOcaso;uniform vec3 uCielo;
uniform vec3 uEmis;uniform vec3 uEmis2;uniform vec2 uEmisP;
uniform vec4 uCompa;uniform vec3 uCompaCol;
uniform vec4 uGiro;     // amplitud y ritmo del viento zonal, relieve de nubes, -
uniform vec4 uVort[8];uniform int uVortN;
uniform mat4 modelMatrix;
vec4 capa(vec3 n){
#ifdef VIENTO
  float a=chorro(bandaDe(n),n.y)*uGiro.x;
  for(int i=0;i<8;i++){
    if(i>=uVortN)break;
    vec4 k=uVort[i];vec3 dv=n-k.xyz;float R=abs(k.w);
    a*=smoothstep(0.9,2.0,sqrt((dv.x*dv.x+dv.z*dv.z)*0.32+dv.y*dv.y)/R);
  }
  float T=uTime*uGiro.y,p0=fract(T),p1=fract(T+0.5);
  return mix(textureCube(uColor,giraY(n,a*(p1-0.5))),textureCube(uColor,giraY(n,a*(p0-0.5))),1.0-abs(2.0*p0-1.0));
#else
  return textureCube(uColor,n);
#endif
}
void main(){
  vec3 n=normalize(vObj),L=normalize(vLuz),V=normalize(vCam-n);
  vec4 C=capa(n);
  vec3 alb=mix(uColMedio,C.rgb*C.rgb,uListo);
  float hz=dot(n,L),nv=sat(dot(n,V));
  vec3 Lt=L-n*hz;
  // las nubes abultan poco y a lo grande: con el detalle fino el gas parecía de yeso
  float a1=textureCube(uColor,n,2.6).a,a2=textureCube(uColor,normalize(n+Lt*0.012)).a,a3=textureCube(uColor,normalize(n+Lt*0.045),2.6).a;
  float re=clamp((C.a-a2)*0.55+(a1-a3)*1.7,-0.6,0.6)*uGiro.z*uListo;
  vec3 sol=uLightColor*OCASO(hz);
  float so=eclipse(vW)*sombraAnillos(vW);
  float dia=smoothstep(-0.12,0.30,hz)*pow(max(hz*0.92+0.08,0.0),0.85);
  float li=dia*so*(1.0+re*smoothstep(0.0,0.35,hz)*(1.6-hz));
  vec3 lit=alb*(sol*li*0.88*mix(0.62,1.0,pow(nv,0.45))+uCielo*0.012*smoothstep(-0.3,0.3,hz)+vec3(0.004,0.004,0.007));
  float noche=1.0-smoothstep(-0.16,0.10,hz);
#ifdef TERMICO
  {
    // la noche brilla por los claros entre nubes oscuras
    float ca=smoothstep(0.66,0.26,C.a);
    lit+=(uEmis*(0.04+0.80*pow(ca,1.5))*uEmisP.x+uEmis2*pow(ca,4.0)*0.55*uEmisP.y)*(0.10+0.90*noche)*uListo;
  }
#endif
#ifdef RAYOS
  {
    vec2 r=relampago(n);
    float tx=0.35+1.3*sat(C.a+(C.a-a3)*2.0);
    lit+=uRayoCol*(r.x*1.5*tx+r.y*0.22*tx*tx)*(0.12+0.88*noche);
  }
#endif
  if(uCompa.w>0.0)lit+=alb*uCompaCol*uCompa.w*max(dot(n,normalize(uCompa.xyz*mat3(modelMatrix))),0.0)*noche;
  gl_FragColor=vec4(revela(lit),1.0);
}`;

const NUBES_PANT_FRAG = /* glsl */`
${PANT_COMUN}
uniform samplerCube uNubes;uniform float uListo;
uniform vec3 uNubA;uniform vec3 uNubB;uniform vec3 uPolvo;
uniform vec4 uNubP;     // opacidad, relieve, viento zonal, opacidad de cirros
uniform vec4 uAire;uniform vec3 uOcaso;uniform vec3 uCielo;
uniform vec4 uCompa;uniform vec3 uCompaCol;
uniform mat4 modelMatrix;
vec4 lee(vec3 n){
#ifdef VIENTO
  float a=uNubP.z*(1.0-2.4*exp(-n.y*n.y*9.0)+0.9*exp(-cuad((abs(n.y)-0.62)*5.0)));
  float T=uTime*0.021,p0=fract(T),p1=fract(T+0.5);
  return mix(textureCube(uNubes,giraY(n,a*(p1-0.5))),textureCube(uNubes,giraY(n,a*(p0-0.5))),1.0-abs(2.0*p0-1.0));
#else
  return textureCube(uNubes,n);
#endif
}
void main(){
  vec3 n=normalize(vObj),L=normalize(vLuz),V=normalize(vCam-n);
  vec4 A=lee(n)*uListo;
  float hz=dot(n,L),nv=sat(dot(n,V));
  vec3 Lt=L-n*hz;
  float d1=textureCube(uNubes,normalize(n+Lt*0.007)).r,d2=textureCube(uNubes,normalize(n+Lt*0.020)).r,d3=textureCube(uNubes,normalize(n+Lt*0.045)).r;
  float ab=(d1*0.45+d2*0.33+d3*0.22)*uListo-A.r;
  float re=clamp(1.0-ab*uNubP.y*(1.55-hz),0.35,1.45);
  vec3 sol=uLightColor*OCASO(hz+0.02);
  float so=eclipse(vW)*sombraAnillos(vW);
  float dia=smoothstep(-0.10,0.22,hz)*(0.25+0.75*pow(max(hz,0.0),0.7));
  vec3 base=mix(uNubA,uNubB,sat(A.b*0.75));
  float den=A.r*uNubP.x,cir=A.g*uNubP.w,pol=A.a;
  float a=1.0-(1.0-den)*(1.0-cir*0.55);
  vec3 c=mix(uNubA,base*re,den/max(a,0.02))*(sol*dia*so*0.95+uCielo*0.03*smoothstep(-0.25,0.3,hz)*so+vec3(0.004,0.004,0.007));
  if(pol>0.0){
    vec3 cp=uPolvo*(sol*dia*so*1.05+vec3(0.004));
    float ap=pol*0.88;
    c=(cp*ap+c*a*(1.0-ap*0.7))/max(ap+a*(1.0-ap*0.7),0.02);a=1.0-(1.0-a)*(1.0-ap);
  }
  a*=mix(1.0,1.0-pow(1.0-nv,3.0)*0.35,0.6);
  float noche=1.0-smoothstep(-0.14,0.08,hz);
  if(uCompa.w>0.0)c+=uNubA*uCompaCol*uCompa.w*max(dot(n,normalize(uCompa.xyz*mat3(modelMatrix))),0.0)*noche;
  vec3 o=revela(c)*a;
#ifdef RAYOS
  {
    vec2 r=relampago(n);
    float tx=(0.18+0.95*A.r)*(0.65+1.1*sat(0.4+(A.r-d2)*2.2));
    vec3 e=uRayoCol*(r.x*1.7*tx+r.y*0.26*tx)*(0.10+0.90*noche);
    o+=revela(e)*step(0.002,r.x+r.y);
    a=max(a,sat(lum(e))*0.6);
  }
#endif
  gl_FragColor=vec4(o,a);
}`;

/* ---------- Atmósfera: dispersión simple integrada por el rayo ---------- */

const AIRE_VERT = /* glsl */`
uniform vec3 uLightDir;
varying vec3 vP;varying vec3 vCam;varying vec3 vLuz;varying vec3 vW;
void main(){
  vP=position;vLuz=uLightDir*mat3(modelMatrix);
  vCam=(inverse(modelMatrix)*vec4(cameraPosition,1.0)).xyz;
  vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const AIRE_FRAG = /* glsl */`
uniform vec3 uLightColor;uniform float uExpo;
uniform vec3 uDisp;     // color de dispersión × intensidad
uniform vec3 uExt;      // extinción de la luz del sol por columna vertical (da el color del ocaso)
uniform vec3 uExtV;     // extinción hacia el ojo por columna vertical
uniform vec4 uAtm;      // 1/altura de escala, radio exterior, asimetría, opacidad
uniform vec3 uMie;      // halo hacia el sol
uniform vec4 uCapa[4];uniform vec3 uCapaC[4];uniform int uCapaN; // altura, grosor, intensidad, 0 bruma / 1 brillo nocturno
varying vec3 vP;varying vec3 vCam;varying vec3 vLuz;varying vec3 vW;
float azar(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// Columna de aire hacia el sol (aproximación de Chapman, C. Schüler)
float chap(float X,float h,float c){
  float k=sqrt(X+h);
  if(c>=0.0)return k/(k*c+1.0)*exp(-h);
  float x0=sqrt(max(1.0-c*c,0.0))*(X+h);float k0=sqrt(max(x0,0.0));
  return min(2.0*k0*exp(min(X-x0,40.0))-k/(1.0-k*c)*exp(-h),1e6);
}
// Sombra del propio planeta: el rayo de sol pasa si su punto más bajo queda por encima del suelo
float sombraP(float X,float h,float c){
  return smoothstep(-0.5,1.1,c>=0.0?h+0.5*c*c*X:sqrt(max(1.0-c*c,0.0))*(X+h)-X);
}
void main(){
  vec3 ro=vCam,rd=normalize(vP-vCam),L=normalize(vLuz);
  // Lo que mide un píxel en el borde del planeta: de lejos, el aire y sus capas son más finos que él y saldrían a puntos
  float bo=length(cross(ro,rd)),px=length(vec2(dFdx(bo),dFdy(bo)));
  float b=dot(ro,rd),r2=dot(ro,ro);
  float da=b*b-r2+uAtm.y*uAtm.y;if(da<=0.0)discard;
  float sa=sqrt(da);float t0=max(-b-sa,0.0),t1=-b+sa;
  float dp=b*b-r2+1.0;bool suelo=false;
  if(dp>0.0){float tp=-b-sqrt(dp);if(tp>0.0){t1=tp;suelo=true;}}
  float X=min(uAtm.x,1.0/max(px,1e-6)),Xn=X/(1.0-exp((1.0-uAtm.y)*X));float od=0.0;vec3 su=vec3(0.0);
  for(int i=0;i<PASOS;i++){
    float s=(float(i)+0.5)/float(PASOS);float t,dt;
    if(suelo){float u=1.0-s;t=t1-(t1-t0)*u*u;dt=(t1-t0)*2.0*u/float(PASOS);}
    else{float v=2.0*s-1.0;float ha=0.5*(t1-t0);t=t0+ha+ha*v*abs(v);dt=ha*4.0*abs(v)/float(PASOS);}
    vec3 p=ro+rd*t;float r=length(p);float h=max(r-1.0,0.0)*X;
    float de=exp(-h)*dt*Xn;float mu=dot(p,L)/r;
    vec3 vis=exp(-uExtV*(od+0.5*de));
    vec3 tr=exp(-uExt*chap(X,h,mu))*sombraP(X,h,mu);
    // luz de crepúsculo: algo de dispersión múltiple
    tr=(tr+0.05*smoothstep(-0.13,0.22,mu))*vis;
    su+=de*tr;od+=de;
  }
  // el rayo que pasa rozando cruza el doble de aire que el que toca suelo: en el píxel del borde se pasa de uno a otro sin salto
  float lej=clamp((bo-1.0)/max(px,1e-6)+0.5,0.0,1.0);lej=suelo?1.0+lej:0.5+0.5*lej;su*=lej;od*=lej;
  // mirando hacia abajo hay poco aire por medio: los colores del suelo llegan limpios y el velo queda para el borde
  float vel=suelo?mix(0.40,1.0,max(smoothstep(1.2,6.5,od),step(1.2,uAtm.w))):1.0;su*=vel;od*=vel;
  float cs=dot(rd,L);float g=uAtm.z;
  float pR=0.75*(1.0+cs*cs);float pM=(1.0-g*g)/pow(max(1.0+g*g-2.0*g*cs,1e-3),1.5)*0.16;
  vec3 c=uLightColor*su*(uDisp*pR+uMie*pM);
  float a=1.0-exp(-dot(uExtV,vec3(0.333))*od*uAtm.w);
  if(uCapaN>0){
    float rm=suelo?0.0:bo;
    vec3 pm=normalize(ro+rd*max(-b,0.0));float hz=dot(pm,L);
    float dia=smoothstep(-0.18,0.22,hz),noc=smoothstep(0.12,-0.22,hz);
    for(int i=0;i<4;i++){
      if(i>=uCapaN)break;
      vec4 k=uCapa[i];float an=sqrt(k.y*k.y+0.6*px*px),x=(rm-1.0-k.x)/an;
      float br=(exp(-x*x)+0.20*exp(x*0.16)*step(x,0.0)*step(0.5,rm))*k.y/an;
      c+=uCapaC[i]*k.z*br*(k.w>0.5?vec3(noc):uLightColor*dia*(0.5+pM*1.2));
    }
  }
  c*=uExpo;float l=max(max(c.r,max(c.g,c.b)),1e-5);
  float f=l<0.5?l:0.5+0.5*(1.0-exp(-(l-0.5)/0.5));c*=f/l;
  c=linearToOutputTexel(vec4(c,1.0)).rgb;
  c+=(azar(gl_FragCoord.xy)-0.5)/255.0*step(0.004,l);
  gl_FragColor=vec4(max(c,0.0),clamp(max(a,f*0.35),0.0,1.0));
}`;

/* ---------- Anillos ---------- */

const ANILLO_VERT = /* glsl */`
varying vec3 vLocal;varying vec3 vW;
void main(){vLocal=position;vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const ANILLO_FRAG = /* glsl */`
uniform sampler2D uT;uniform vec3 uR;uniform float uMitad;uniform vec3 uC;uniform float uRad;uniform vec3 uN;
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uExpo;uniform float uTime;uniform vec4 uArco;
varying vec3 vLocal;varying vec3 vW;
float azar(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ruido(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(azar(i),azar(i+vec2(1,0)),f.x),mix(azar(i+vec2(0,1)),azar(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec3 V=normalize(cameraPosition-vW);
  // Mitad de atrás antes que la atmósfera y mitad de delante después
  float lado=dot(vW-uC,normalize(cameraPosition-uC));
  if(lado*uMitad<0.0)discard;
  float r=length(vLocal.xy);float t=(r-uR.x)/(uR.y-uR.x);
  if(t<0.0||t>1.0)discard;
  vec4 T=texture2D(uT,vec2(t,0.5));
  float an=atan(vLocal.y,vLocal.x);
  float px=fwidth(r);
  float gr=mix(1.0,0.72+0.56*ruido(vec2(r*420.0,an*26.0)),smoothstep(0.004,0.0012,px));
  float ro=T.a*uR.z*gr;
  if(uArco.w>0.0){float k=0.0;for(int i=0;i<3;i++){float d=abs(mod(an-uArco[i]-uTime*0.01+3.14159,6.28318)-3.14159);k=max(k,smoothstep(0.42,0.0,d));}ro*=mix(1.0,0.12+1.3*k,uArco.w);}
  vec3 L=normalize(uLightDir);float cL=dot(uN,L),cV=dot(uN,V);
  float a=1.0-exp(-ro*1.6/max(abs(cV),0.18));
  // Mismo lado que el sol: refleja; al otro lado: la luz se filtra
  float tau=ro*1.6/max(abs(cL),0.12);
  float mismo=step(0.0,cL*cV);
  float cs=dot(-V,L);
  float re=(1.0-exp(-tau))*(0.62+0.38*max(-cs,0.0));
  float tr=exp(-tau*0.8)*(1.0-exp(-tau))*1.9;
  float fw=pow(max(cs,0.0),10.0)*1.5*exp(-ro);
  float li=mix(tr*0.85,re,mismo)*(0.45+0.55*smoothstep(0.0,0.35,abs(cL)))+fw;
  vec3 oc=vW-uC;float bb=dot(oc,L);float d=sqrt(max(dot(oc,oc)-bb*bb,0.0));
  float so=bb<0.0?smoothstep(uRad*0.97,uRad*1.03,d):1.0;
  vec3 c=T.rgb*T.rgb*uLightColor*(li*so*1.5+0.006);
  c*=uExpo;float l=max(max(c.r,max(c.g,c.b)),1e-5);float f=l<0.55?l:0.55+0.45*(1.0-exp(-(l-0.55)/0.45));c*=f/l;
  gl_FragColor=vec4(linearToOutputTexel(vec4(c,1.0)).rgb*a,a);
}`;

/* ---------- Auroras: cortinas alrededor de los polos ---------- */

const RUIDO_LIGERO = /* glsl */`
float hs(vec3 p){p=fract(p*0.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
// Se recorre el rayo por la cáscara de aire: así las cortinas tienen altura de verdad vistas desde cualquier lado
const AURORA_VERT = /* glsl */`
uniform vec3 uLightDir;
varying vec3 vO;varying vec3 vCam;varying vec3 vL;
void main(){
  vO=position;
  vCam=(inverse(modelMatrix)*vec4(cameraPosition,1.0)).xyz;
  vL=normalize(transpose(mat3(modelMatrix))*uLightDir);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
}`;
const AURORA_FRAG = /* glsl */`
uniform float uTime;uniform vec3 uColA;uniform vec3 uColB;uniform float uInt;
uniform vec4 uAur;      // colatitud, amplitud de las ondas, altura, semilla
varying vec3 vO;varying vec3 vCam;varying vec3 vL;
${RUIDO_LIGERO}
void main(){
  vec3 rd=vO-vCam;float px=max(length(dFdx(vO)),length(dFdy(vO)));float D=length(rd);rd/=D;
  float b=dot(vCam,rd),cc=dot(vCam,vCam),R1=1.0+uAur.z;
  float q=b*b-cc+R1*R1;if(q<=0.0)discard;q=sqrt(q);
  float t0=max(-b-q,0.0),t1=-b+q,s=b*b-cc+1.0;
  if(s>0.0){float g=-b-sqrt(s);if(g>0.0)t1=min(t1,g);}
  float dt=(t1-t0)/float(PASOS);
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
  vec3 sum=vec3(0.0);float se=uAur.w,t=uTime;
  for(int i=0;i<PASOS;i++){
    vec3 p=vCam+rd*(t0+dt*(float(i)+j));float r=length(p);vec3 d=p/r;
    float h=(r-1.0)/uAur.z;
    float noche=smoothstep(0.04,-0.24,dot(d,vL));
    float co=acos(clamp(d.y,-1.0,1.0)),z0=co-uAur.x;
    if(noche<=0.0||abs(z0)>uAur.y*1.7+0.16)continue;
    float a=atan(d.z,d.x);
    // pliegues: el propio óvalo se retuerce, y las cortinas se rizan sobre sí mismas
    float a2=a+0.10*sin(co*31.0+3.0*a+se+t*0.05)+0.045*sin(co*67.0-7.0*a+t*0.08);
    float w=0.62*sin(a2+se)+0.42*sin(2.0*a2+se*2.3+t*0.020)+0.28*sin(3.0*a2-se*1.7-t*0.031);
    float pl=0.5+0.5*sin(2.0*a2+se*3.1+t*0.013);
    w+=pl*(0.22*sin(7.0*a2+se*5.0+t*0.07)+0.15*sin(13.0*a2-se*2.0-t*0.11)+0.08*sin(23.0*a2+se+t*0.16));
    float x=z0-w*uAur.y;
    // ancho aparente: nunca más fino que el paso ni que el píxel, así no hay grano ni líneas sueltas
    float cv=dot(rd,d),la=dt*sqrt(max(1.0-cv*cv,0.0))*0.62;float e2=la*la+px*px;
    float P=0.0;
    for(int k=0;k<3;k++){
      float fk=float(k);
      float w0=0.0065+0.004*fk;float we=sqrt(w0*w0+e2);
      float xk=x-(fk-0.7)*(0.040+0.022*sin(3.0*a+se*4.0+fk*2.1+t*0.05));
      float br=smoothstep(0.15,0.75,0.5+0.5*sin(a*(2.0+fk)+se*(3.0+fk)+t*0.03*(1.0-fk)));
      P+=w0/we*exp(-xk*xk/(we*we))*br*(1.0-0.22*fk);
    }
    // rayos verticales que recorren las cortinas
    vec3 c3=vec3(cos(a2),sin(a2),0.0);
    float f1=smoothstep(0.030,0.008,la+px),f2=smoothstep(0.012,0.003,la+px);
    float ra=mix(0.5,vn(c3*26.0+vec3(se,t*0.12,x*9.0)),f1)*0.6+mix(0.5,vn(c3*78.0+vec3(t*0.25,se,x*14.0)),f2)*0.4;
    float alto=0.55+0.75*ra;
    float pe=smoothstep(0.10,0.17,h)*exp(-max(h-0.17,0.0)*4.2/alto)*smoothstep(1.0,0.75,h);
    float dif=exp(-x*x/0.0060)*0.030*smoothstep(0.08,0.25,h)*smoothstep(0.9,0.4,h);
    vec3 col=mix(uColA,uColB,smoothstep(0.24,0.72,h/alto*0.9));
    sum+=(col*P*pe*(0.25+1.7*ra*ra)+uColA*dif)*noche;
  }
  vec3 c=sum*dt*uInt*95.0;
  c=c/(1.0+0.35*max(c.r,max(c.g,c.b)));
  gl_FragColor=vec4(linearToOutputTexel(vec4(min(c,vec3(1.0)),1.0)).rgb,1.0);
}`;

/* ---------- Penachos de géiseres y volcanes ---------- */

// Tipos: 0 géiser y 2 columna de un volcán (láminas que miran a la cámara); 1 paraguas (una cúpula de verdad, que se ve bien desde cualquier lado)
const PENACHO_VERT = /* glsl */`
attribute vec4 aDir;attribute vec4 aP;  // dirección + semilla; alto, ancho, tipo, fase
uniform vec3 uLightDir;
varying vec2 vQ;varying vec4 vP;varying float vL;varying float vC;varying float vFw;varying vec3 vNp;varying vec3 vVp;
void main(){
  vec3 d=normalize(aDir.xyz);
  vec3 W0=(modelMatrix*vec4(d*0.996,1.0)).xyz;vec3 N=normalize(mat3(modelMatrix)*d);
  float s=length(modelMatrix[0].xyz);
  vec3 V=normalize(cameraPosition-W0);
  vec3 S=cross(N,V);float sl=length(S);S/=max(sl,1e-3);
  vec3 L=normalize(uLightDir);
  vL=smoothstep(-0.32,0.12,dot(N,L));vC=smoothstep(0.12,0.55,sl);
  vFw=pow(max(dot(-V,L),0.0),4.0);
  vec3 p;vNp=N;
  if(aP.z>0.5&&aP.z<1.5){
    // lo que sube y cae forma una parábola: position.x es la vuelta y position.y la distancia al centro
    float r=position.y;vec3 T=normalize(cross(N,abs(N.y)<0.9?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0))),R=T*cos(position.x)+cross(N,T)*sin(position.x);
    float rs=r*aP.y;p=W0+(N*((1.0-r*r)*aP.x-0.5*rs*rs)+R*rs)*s;vNp=normalize(N+R*(2.0*r*aP.x/aP.y));vC=mix(0.30,1.0,smoothstep(0.55,1.0,sl));
  }else p=W0+(N*position.y*aP.x+S*position.x*aP.y)*s;
  vQ=position.xy;vP=vec4(aDir.w,aP.z,aP.w,0.0);vVp=cameraPosition-p;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);
}`;
const PENACHO_FRAG = /* glsl */`
uniform float uTime;uniform vec3 uCol;uniform vec3 uLightColor;uniform float uInt;
varying vec2 vQ;varying vec4 vP;varying float vL;varying float vC;varying float vFw;varying vec3 vNp;varying vec3 vVp;
${RUIDO_LIGERO}
void main(){
  float x=vQ.x,y=clamp(vQ.y,0.0,1.0),i;float t=uTime*0.35+vP.z*9.0;
  if(vP.y<0.5){
    // Géiser: chorro estrecho que se abre y se deshace
    float w=0.05+0.62*pow(y,1.35),q=x/w;
    float n=vn(vec3(x*7.0/w*0.3,y*6.0-t*2.2,vP.x*50.0))*0.6+vn(vec3(x*20.0,y*15.0-t*4.0,vP.x*31.0))*0.4;
    i=exp(-q*q*2.4)*pow(1.0-y,1.5)*smoothstep(0.0,0.03,y)*(0.45+1.0*n);
  }else if(vP.y<1.5){
    // Paraguas: una cáscara fina de polvo. Brilla donde se mira de canto y se deshace antes de tocar el suelo
    float f=abs(dot(normalize(vNp),normalize(vVp)));vec2 c=vec2(cos(x),sin(x));
    float n=vn(vec3(c*4.5,y*2.6-t*1.5+vP.x*50.0))*0.6+vn(vec3(c*11.0,y*5.0-t*2.4+vP.x*31.0))*0.4;
    i=0.17*smoothstep(0.0,0.42,f)/(f+0.22)*(0.35+1.25*n)*smoothstep(1.0,0.50,y)*(0.45+0.55*smoothstep(0.0,0.45,y));
  }else{
    // Columna: el chorro que alimenta el paraguas
    float w=0.10+0.20*y,q=x/w,n=vn(vec3(x*9.0,y*7.0-t*3.0,vP.x*50.0));
    i=0.55*exp(-q*q*2.0)*smoothstep(0.0,0.10,y)*smoothstep(1.0,0.45,y)*(0.5+0.9*n);
  }
  i*=vC*uInt*(vL*(0.55+3.0*vFw)+0.015);
  gl_FragColor=vec4(linearToOutputTexel(vec4(min(uCol*uLightColor*i,vec3(1.0)),1.0)).rgb,1.0);
}`;

/* ---------- Efectos de los sistemas múltiples y las anomalías ---------- */

// Gas con forma: superficies huecas que se suman; de frente brillan y en el canto se deshacen
const GAS_VERT = /* glsl */`
attribute vec2 aU;      // avance a lo largo (0-1) y vuelta (radianes)
varying vec3 vN;varying vec3 vW;varying vec2 vU;varying vec3 vO;
void main(){vU=aU;vO=position;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const CORRIENTE_FRAG = /* glsl */`
uniform vec3 uColA;uniform vec3 uColB;uniform vec3 uLightColor;uniform float uTime;
uniform vec4 uFlu;      // intensidad, velocidad, filamentos, dureza del borde
uniform vec4 uPer;      // entrada (inicio, fin), caída, corte final
uniform float uSuelo;   // 1: el gas nace del planeta (centro en el origen, radio 1) y se funde con él
varying vec3 vN;varying vec3 vW;varying vec2 vU;varying vec3 vO;
${RUIDO_LIGERO}
void main(){
  float f=abs(dot(normalize(vN),normalize(cameraPosition-vW)));
  float u=vU.x;vec2 c=vec2(cos(vU.y),sin(vU.y));
  float t=uTime*uFlu.y;
  float a=vn(vec3(c*2.2,u*7.0-t))*0.55+vn(vec3(c*5.5,u*11.0-t*1.6+7.0))*0.30+vn(vec3(c*13.0,u*17.0-t*2.3))*0.15;
  a=mix(0.5,smoothstep(0.22,0.78,a),uFlu.z);
  float p=smoothstep(uPer.x,uPer.y,u)*exp(-max(u-uPer.y,0.0)*uPer.z)*smoothstep(1.0,uPer.w,u);
  vec3 col=mix(uColA,uColB,smoothstep(0.0,0.9,u));
  float i=pow(f,uFlu.w)*p*(0.35+1.3*a)*uFlu.x*mix(1.0,smoothstep(1.0,1.24,length(vO)),uSuelo);
  gl_FragColor=vec4(linearToOutputTexel(vec4(col*uLightColor*i,1.0)).rgb,1.0);
}`;
// Cinturón de nubes que comparten dos mundos en contacto
const CUELLO_FRAG = /* glsl */`
uniform vec3 uColA;uniform vec3 uColB;uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform float uExpo;
varying vec3 vN;varying vec3 vW;varying vec2 vU;varying vec3 vO;
${RUIDO_LIGERO}
void main(){
  vec3 N=normalize(vN);float f=dot(N,normalize(cameraPosition-vW));
  float x=vU.x*2.0-1.0;vec2 c=vec2(cos(vU.y+uTime*0.010),sin(vU.y+uTime*0.010));
  vec3 q=vec3(c*3.0,x*4.0);
  q+=(vec3(vn(q*1.3+3.0),vn(q*1.3+17.0),vn(q*1.3+31.0))-0.5)*1.4;
  float n=vn(q*vec3(1.0,1.0,1.6)+uTime*0.012)*0.5+vn(q*2.7)*0.27+vn(q*6.1)*0.15+vn(q*13.0)*0.08;
  float bor=1.0-abs(x);
  float a=smoothstep(0.30,0.62,n+0.60*bor-0.32)*smoothstep(0.0,0.30,bor);
  a*=mix(1.0,0.35,pow(1.0-clamp(f,0.0,1.0),3.0));
  float nl=dot(N,normalize(uLightDir));
  float li=smoothstep(-0.12,0.35,nl)*(0.30+0.70*max(nl,0.0));
  vec3 oc=mix(vec3(1.0,0.52,0.30),vec3(1.0),smoothstep(0.0,0.40,nl));
  vec3 col=mix(uColA,uColB,smoothstep(-0.7,0.7,x));
  vec3 l=col*uLightColor*oc*li*(0.62+0.55*n)*uExpo+col*0.004;
  l=l/(1.0+0.25*l);
  gl_FragColor=vec4(linearToOutputTexel(vec4(l,1.0)).rgb*a,a);
}`;
const DESTELLO_VERT = /* glsl */`
uniform float uPx;uniform float uTam;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=clamp(uTam*uPx*length(modelMatrix[0].xyz)/max(-mv.z,0.001),1.0,220.0);gl_Position=projectionMatrix*mv;}`;
const DESTELLO_FRAG = /* glsl */`
uniform vec3 uColor;uniform float uTime;
void main(){float r=length(gl_PointCoord-0.5)*2.0;if(r>1.0)discard;float a=exp(-r*r*7.0)*(1.0-r)*(0.42+0.05*sin(uTime*1.7));
  gl_FragColor=vec4(linearToOutputTexel(vec4(uColor*a,1.0)).rgb,1.0);}`;

/* ---------- Tráfico orbital de los mundos ciudad y estrellas fugaces ---------- */

const TRAFICO_VERT = /* glsl */`
attribute vec4 aO;attribute vec4 aP;   // eje de la órbita + radio; fase, velocidad, tamaño, tono
uniform float uTime;uniform float uPx;
varying float vT;varying float vB;
void main(){
  vec3 e=normalize(aO.xyz);vec3 u=normalize(cross(e,vec3(0.21,0.33,0.92))),w=cross(e,u);
  float a=aP.x+uTime*aP.y;
  vec3 p=(u*cos(a)+w*sin(a))*aO.w;
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  float s=aP.z*uPx*length(modelMatrix[0].xyz)/max(-mv.z,0.001);
  // de lejos todas las luces caen en los mismos píxeles: cada una pierde brillo para que juntas no quemen
  gl_PointSize=clamp(s,1.0,7.0);vB=(0.35+0.65*min(s,1.0))*min(1.0,s*s*8.2);vT=aP.w;
  gl_Position=projectionMatrix*mv;
}`;
const TRAFICO_FRAG = /* glsl */`
uniform vec3 uColA;uniform vec3 uColB;varying float vT;varying float vB;
void main(){
  float r=length(gl_PointCoord-0.5)*2.0;if(r>1.0)discard;
  gl_FragColor=vec4(mix(uColA,uColB,vT)*pow(max(1.0-r,0.0),1.4)*vB,1.0);
}`;

/* ================================================================== */
/*  Esferas                                                             */
/* ================================================================== */
// Las mismas de THREE.SphereGeometry, punto por punto, pero sin volver a calcular lo que no cambia: un planeta con
// nubes, aire y lunas lleva una docena, y construirlas era casi todo lo que tardaba en crearse.
// Los índices, las normales y las uv se comparten entre esferas iguales, así que nadie debe escribir en ellos.

const PLANTILLAS = new Map();

function plantilla(w, h, theta) {
  const k = `${w}|${h}|${theta}`;
  let p = PLANTILLAS.get(k);
  if (p) return p;
  const n = (w + 1) * (h + 1), entera = theta >= Math.PI;
  p = { n, entera, cp: new Float64Array(w + 1), sp: new Float64Array(w + 1), ct: new Float64Array(h + 1), st: new Float64Array(h + 1), unidad: null };
  for (let i = 0; i <= w; i++) { p.cp[i] = Math.cos((i / w) * Math.PI * 2); p.sp[i] = Math.sin((i / w) * Math.PI * 2); }
  for (let j = 0; j <= h; j++) { p.ct[j] = Math.cos((j / h) * theta); p.st[j] = Math.sin((j / h) * theta); }
  p.normal = new Float32Array(n * 3); p.uv = new Float32Array(n * 2);
  p.indice = new (n > 65535 ? Uint32Array : Uint16Array)(((h - 1) * 2 + (entera ? 0 : 1)) * w * 3);
  let a = 0, b = 0;
  for (let j = 0; j <= h; j++) {
    const du = j === 0 ? 0.5 / w : j === h && entera ? -0.5 / w : 0;
    for (let i = 0; i <= w; i++) {
      p.normal[a++] = -p.cp[i] * p.st[j]; p.normal[a++] = p.ct[j]; p.normal[a++] = p.sp[i] * p.st[j];
      p.uv[b++] = i / w + du; p.uv[b++] = 1 - j / h;
    }
  }
  a = 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const q = j * (w + 1) + i, r = q + w + 1;
    if (j !== 0) { p.indice[a++] = q + 1; p.indice[a++] = q; p.indice[a++] = r + 1; }
    if (j !== h - 1 || !entera) { p.indice[a++] = q; p.indice[a++] = r; p.indice[a++] = r + 1; }
  }
  // Las auroras traen cada una su ángulo: no se guardan
  if (entera) PLANTILLAS.set(k, p);
  return p;
}

/** Como `new THREE.SphereGeometry(radio, w, h, 0, 2π, 0, theta)`. */
function esfera(radio, w, h, theta = Math.PI) {
  const p = plantilla(w, h, theta), { cp, sp, ct, st } = p;
  let pos = radio === 1 ? p.unidad : null;
  if (!pos) {
    pos = new Float32Array(p.n * 3);
    for (let j = 0, a = 0; j <= h; j++) {
      const s = st[j], y = radio * ct[j];
      for (let i = 0; i <= w; i++) { pos[a++] = -radio * cp[i] * s; pos[a++] = y; pos[a++] = radio * sp[i] * s; }
    }
    if (radio === 1) p.unidad = pos;
  }
  const g = new THREE.SphereGeometry(radio, 3, 2); // la más pequeña, para que siga siendo una SphereGeometry; ahora se cambia por dentro
  Object.assign(g.parameters, { widthSegments: w, heightSegments: h, thetaLength: theta });
  g.setIndex(new THREE.BufferAttribute(p.indice, 1));
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(p.normal, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2));
  if (p.entera) g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), radio);
  return g;
}

/* ================================================================== */
/*  Cuerpos: del aspecto (datos) a mallas, mapas y efectos              */
/* ================================================================== */

const CALIDAD = {
  alta:  { seg: 160, tope: 1024, pasos: 11, detalle: true,  sombras: true,  viento: true,  parti: 1 },
  media: { seg: 96,  tope: 512,  pasos: 8,  detalle: false, sombras: true,  viento: true,  parti: 0.55 },
  baja:  { seg: 48,  tope: 256,  pasos: 5,  detalle: false, sombras: false, viento: false, parti: 0.25 },
};
const U = (value) => ({ value });
const C3 = (c) => (Array.isArray(c) ? new THREE.Color().setRGB(c[0], c[1], c[2]) : new THREE.Color(c ?? 0xffffff));
const V3 = (a) => new THREE.Vector3(a?.[0] ?? 0, a?.[1] ?? 0, a?.[2] ?? 0);
const V4 = (a) => new THREE.Vector4(a?.[0] ?? 0, a?.[1] ?? 0, a?.[2] ?? 0, a?.[3] ?? 0);
const lista4 = (arr, n) => Array.from({ length: n }, (_, i) => V4(arr?.[i] ?? [0, 1, 0, 0]));
const listaC = (arr, n) => Array.from({ length: n }, (_, i) => C3(arr?.[i] ?? arr?.[arr.length - 1] ?? 0x888888));

// Lo que puede llevar un planeta de los que se pisan. El orden es el bit que ocupa cada cosa en uHay.
const INGREDIENTES = ['CONT', 'PLAC', 'MONT', 'EROS', 'VOL', 'CAN', 'TERR', 'DUN', 'POL', 'LIN', 'CRAT', 'MARES', 'JOV', 'CUENCA', 'FAC', 'CIUDAD', 'IRREG', 'MAR', 'LAVA'];
// Con un programa por cada combinación, cuarenta planetas pedían cien, y en Windows cada uno tarda en compilar y da su tirón al
// estrenarse. Una familia es un solo programa que sabe hacer todo lo suyo. Cada planeta usa la primera que tenga lo que él lleva; si no
// hay ninguna, sale uno a su medida. Meterlo todo en una no compensa: compilarla cuesta más que compilar cinco.
const FAMILIAS_RELIEVE = [
  ['CRAT', 'MARES', 'JOV', 'LIN', 'CUENCA', 'IRREG'],
  ['CONT', 'PLAC', 'MONT', 'EROS', 'CUENCA', 'IRREG'],
  ['FAC', 'IRREG'],
  ['CIUDAD', 'IRREG'],
  ['VOL', 'MONT', 'EROS', 'CUENCA', 'IRREG'],
  ['DUN', 'MONT', 'EROS', 'CUENCA', 'IRREG'],
  ['CAN', 'TERR', 'MONT', 'EROS', 'LIN', 'CUENCA', 'IRREG'],
  ['CRAT', 'CAN', 'TERR', 'EROS', 'CUENCA', 'IRREG'],
  ['POL', 'CRAT', 'MONT', 'CAN', 'CUENCA', 'IRREG'],
  ['CRAT', 'PLAC', 'MONT', 'EROS', 'CUENCA', 'IRREG'],
  ['VOL', 'CAN', 'CRAT', 'DUN', 'CUENCA', 'IRREG'],
];
const FAMILIAS_ROCA = [
  ['TERR', 'MARES', 'JOV', 'LIN', 'CUENCA', 'MAR'],
  ['LAVA', 'VOL', 'CUENCA'],
];
// Ruidos sueltos de cada sombreador (los RUIDO(R_…) de 72-glsl-relieve.js y 73-glsl-color.js): cuántos son y qué ingredientes los piden.
const RUIDOS_RELIEVE = {
  BASE: [1], CONT: [1, 'CONT'], PLAC: [2, 'PLAC'], MONT: [1, 'MONT'], CRESTA: [1, 'MONT'], VOL: [1, 'VOL'], CAN: [8, 'CAN'], TERR: [2, 'TERR'], DUN: [2, 'DUN'], POL: [2, 'POL'], LIN: [1, 'LIN'],
  CRAT: [2, 'CRAT'], MARES: [1, 'MARES'], JOV: [1, 'JOV'], CUENCA: [1, 'CUENCA'], FAC: [1, 'FAC'], CIUDAD: [1, 'CIUDAD'], IRREG: [2, 'IRREG'], CONO: [8, 'VOL'],
};
const RUIDOS_ROCA = { TERR: [1, 'TERR'], MARES: [1, 'MARES'], RAYOS: [1, 'JOV', 'CUENCA'], LAVA: [6, 'LAVA'], RAYO: [6, 'JOV'], RAYOC: [1, 'CUENCA'], COLADA: [8, 'VOL'] };

/**
 * Elige el programa de un planeta que lleva los ingredientes `usa`: sus defines, y los uniforms que le dicen qué tiene que hacer.
 * Los ruidos se numeran seguidos a partir de `n`, que son los que el sombreador pide siempre.
 */
function programaDe(usa, familias, tabla, n, volcanes, crateres) {
  const F = familias.find((f) => usa.every((k) => f.includes(k))) ?? usa;
  const D = {}, vueltas = Array.from({ length: n }, (_, i) => i);
  const filas = { CONO: volcanes, COLADA: volcanes, RAYO: crateres }; // uno por volcán o por cráter: solo se da el número del primero
  for (const k of F) D['I_' + k] = INGREDIENTES.indexOf(k);
  for (const k in tabla) {
    const [num, ...de] = tabla[k], fila = k in filas;
    if (de.length && !de.some((i) => F.includes(i))) continue;
    const pide = de.length && !de.some((i) => usa.includes(i)) ? 0 : fila ? filas[k] : num;
    for (let i = 0; i < num; i++, n++) {
      if (!fila) D['R_' + k + (num > 1 ? i + 1 : '')] = n; else if (!i) D['R_' + k] = n;
      if (i < pide) vueltas.push(n);
    }
  }
  D.N_RUIDOS = n;
  return {
    defines: D,
    params: {
      uHay: usa.reduce((b, k) => b | (1 << INGREDIENTES.indexOf(k)), 0), uCuantos: [volcanes, crateres],
      uPide: vueltas.length, uVueltas: [...vueltas, ...Array(n - vueltas.length).fill(0)],
    },
  };
}

/** Traduce el aspecto de un planeta a los pases del horno. */
function recetaDe(v) {
  const uSem = V3(v.seedOffset);
  let R;
  if (v.gasP) {
    const G = v.gasP;
    R = {
      oceano: 0,
      gas: {
        frag: GAS_FRAG, defines: {},
        params: {
          uSem, uBan: V4(G.ban), uHexa: V4(G.hexa), uGas: listaC(G.pal, 6), uTur: V4(G.tur), uGa2: V4(G.ga2),
          uVort: lista4(G.vort.map((k) => [...k.dir, k.r]), 8), uVortN: Math.min(8, G.vort.length), uVortC: lista4(G.vort.map((k) => { const c = C3(k.color); return [c.r, c.g, c.b, k.giro ?? 1]; }), 8),
          uPolo: (() => { const c = C3(G.polo.color); return new THREE.Vector4(c.r, c.g, c.b, G.polo.int); })(),
        },
      },
    };
  } else {
    const r = v.relieve, s = v.suelo;
    const volcanes = Math.min(8, r.vol?.v.length ?? 0), crateres = Math.min(6, r.jov?.length ?? 0);
    const usa = INGREDIENTES.filter((k) => ({
      VOL: volcanes, JOV: crateres, MARES: !!(r.crat && r.mares), CIUDAD: s.cuerpo === 'ciudad', MAR: v.oceano > 0, LAVA: s.lava,
    }[k] ?? r[k.toLowerCase()]));
    const relieve = programaDe(usa.filter((k) => k !== 'MAR' && k !== 'LAVA'), FAMILIAS_RELIEVE, RUIDOS_RELIEVE, 1, volcanes, crateres);
    // En el color solo cuentan los ingredientes en la roca, y sus volcanes, si echan lava
    const color = s.cuerpo === 'roca' ? programaDe(usa.filter((k) => (k === 'VOL' ? s.lava : FAMILIAS_ROCA.flat().includes(k))), FAMILIAS_ROCA, RUIDOS_ROCA, 7, s.lava ? volcanes : 0, crateres)
      : s.cuerpo === 'mineral' ? { defines: { PATRON: s.patron }, params: { uVolN: volcanes } } : { defines: {}, params: {} };
    const comunes = {
      uSem, uBase: V4(r.base), uPlac: V4(r.plac), uCuenca: V4(r.cuenca), uMares: V4(r.mares), uFac: V4(r.fac), uPol: V4(r.pol), uUrb: V4(s.urb),
      uVol: lista4(r.vol?.v, 8), uJov: lista4(r.jov, 6),
    };
    const { uFac, uPol, uUrb, uPlac, uCuenca, uMares, uVol, uJov, uBase } = comunes;
    R = {
      oceano: v.oceano || 0,
      relieve: {
        frag: RELIEVE_FRAG.replace('CIUDAD_AQUI', ALTURA_CIUDAD), variante: '', defines: relieve.defines,
        params: {
          ...relieve.params, uSem, uBase, uPlac, uCuenca, uMares, uFac, uPol, uUrb, uVol, uJov,
          uCont: V4(r.cont), uMont: V4(r.mont), uEros: V4(r.eros), uCrat: V4(r.crat), uCan: V4(r.can), uCanG: V4(r.canG?.c), uCanE: V4(r.canG?.e ?? [0, 1, 0, 0.1]),
          uTerr: V4(r.terr), uDun: V4(r.dun), uViento: V3(r.viento ?? [1, 0, 0]), uLin: V4(r.lin), uVolA: r.vol?.a ?? 0, uIrreg: V4(r.irreg),
        },
      },
      color: {
        frag: COLOR_FRAG({ roca: COLOR_ROCA, clima: COLOR_CLIMA, mineral: COLOR_MINERAL, ciudad: COLOR_CIUDAD }[s.cuerpo]), variante: s.cuerpo, defines: color.defines,
        params: {
          ...color.params, uSem, uBase, uPlac, uCuenca, uMares, uFac, uPol, uUrb, uVol, uJov, uRelieve: null, uNiv: new THREE.Vector4(-0.5, 0, 0.5, -9),
          uPal: listaC(s.pal, 6), uTono: V4(s.tono), uTono2: V4(s.tono2), uAgua: listaC(s.agua, 3), uAguaP: V4(s.aguaP), uBio: listaC(s.bio, 9), uClima: V4(s.clima),
          uOjo: V4(s.ojo ?? [1, 0, 0, 0]), uHielo: V4(s.hielo), uHieloCol: C3(s.hieloCol ?? 0xeef4ff), uJovR: s.jovR ?? 0, uLava: V4(s.lava),
          uMatA: C3(s.mat?.[0]), uMatB: C3(s.mat?.[1]), uMatC: C3(s.mat?.[2]), uMatP: V4(s.matP),
        },
      },
    };
  }
  if (v.nubes) {
    const N = v.nubes;
    R.nubes = {
      frag: NUBES_FRAG, defines: {},
      params: {
        uSem: V3(v.seedOffset).multiplyScalar(0.7).addScalar(11.3), uNub: V4([N.cob, N.esc, N.turb, N.borde]), uNub2: V4([N.lat, N.cel, N.cir, N.velo]), uCic: lista4(N.cic, 6), uCicN: Math.min(6, N.cic?.length ?? 0),
        uPol2: V4(N.polvo ? [...N.polvo.dir, N.polvo.r] : [0, 1, 0, 1]), uPolI: new THREE.Vector2(N.polvo?.int ?? 0, N.polvo?.global ?? 0),
      },
    };
  }
  return R;
}

/* ---------- Relámpagos ---------- */
// Cada célula de tormenta suelta descargas de 1 a 5 golpes muy seguidos que iluminan la nube por dentro.
class Tormentas {
  constructor(semilla, P) {
    this.P = P;
    this.rng = makeRng(semilla, 'rayos');
    this.u = {
      uRayo: U(Array.from({ length: 6 }, () => new THREE.Vector4(0, 1, 0, 0))),
      uRayoR: U(Array.from({ length: 6 }, () => new THREE.Vector2(0.05, 0))),
      uRayoCol: U(C3(P.color)),
    };
    this.act = new Array(6).fill(null);
    this.espera = this.rng.range(0.1, 0.8);
    this.celda = 0;
  }
  nueva() {
    const i = this.act.indexOf(null);
    if (i < 0) return;
    const { rng, P } = this;
    if (rng.chance(0.4)) this.celda = rng.int(0, P.celdas.length - 1);
    const c = P.celdas[this.celda];
    const d = new THREE.Vector3(c[0] + rng.range(-1, 1) * c[3], c[1] + rng.range(-1, 1) * c[3], c[2] + rng.range(-1, 1) * c[3]).normalize();
    const golpes = [];
    let t = 0;
    const n = rng.weighted([[1, 4], [2, 4], [3, 3], [4, 1.5], [5, 0.7]]);
    const fuerza = rng.range(0.35, 1) * P.int;
    for (let k = 0; k < n; k++) {
      golpes.push({ t, a: fuerza * (k ? rng.range(0.35, 0.95) : 1), cae: rng.range(0.055, 0.17) });
      t += rng.range(0.045, 0.13);
    }
    this.u.uRayo.value[i].set(d.x, d.y, d.z, 0);
    this.u.uRayoR.value[i].set(rng.range(0.028, 0.080) * (P.escala ?? 1), 0);
    this.act[i] = { t: 0, golpes, fin: t + 0.9 };
  }
  update(dt) {
    this.espera -= dt;
    if (this.espera <= 0) {
      this.nueva();
      // ráfagas: a veces una descarga llama a otra cerca
      this.espera = this.rng.chance(0.3) ? this.rng.range(0.12, 0.5) : -Math.log(1 - this.rng() * 0.97) * this.P.ritmo + 0.3;
    }
    for (let i = 0; i < 6; i++) {
      const e = this.act[i];
      if (!e) continue;
      e.t += dt;
      let I = 0;
      for (const g of e.golpes) { const s = e.t - g.t; if (s > 0) I += g.a * Math.min(1, s / 0.014) * Math.exp(-s / g.cae); }
      if (e.t > e.fin) { this.act[i] = null; I = 0; }
      this.u.uRayo.value[i].w = I;
    }
  }
}

/* ---------- Anillos ---------- */
function texturaAnillo(R) {
  const N = 1024, px = new Uint8Array(N * 4);
  const rng = makeRng(R.g.join(','), 'anillo');
  const tabla = Array.from({ length: 512 }, () => rng());
  const vn = (x) => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return tabla[i & 511] * (1 - u) + tabla[(i + 1) & 511] * u; };
  const a = C3(R.colorA), b = C3(R.colorB), c = new THREE.Color();
  const ss = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
  const huecos = R.huecos ?? [];
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N;
    let d;
    if (R.estilo === 'hilos') {
      // anillos finos y separados
      d = 0.02;
      for (const h of R.hilos) d += h[2] * Math.exp(-(((t - h[0]) / h[1]) ** 2));
    } else {
      const base = vn(t * R.freq * 0.35 + 3) * 0.55 + vn(t * R.freq + 40) * 0.3 + vn(t * R.freq * 3.7 + 90) * 0.18 + vn(t * R.freq * 11 + 200) * 0.10;
      d = ss(0.18, 0.95, base) * 1.25;
      if (R.estilo === 'saturno') {
        // interior tenue, banda central densa, división ancha y banda exterior
        const g1 = R.g[2] * 0.08 + 0.24, g2 = R.g[3] * 0.06 + 0.66;
        d *= t < g1 ? 0.16 + 0.35 * (t / g1) ** 3 : t < g2 ? 1.25 : t < g2 + 0.055 ? 0.05 : 0.72;
        if (Math.abs(t - (g2 + 0.22)) < 0.006) d *= 0.05;
      } else if (R.estilo === 'polvo') d = d * 0.35 + 0.4 * Math.sin(Math.PI * t);
    }
    for (const h of huecos) d *= 1 - 0.95 * Math.exp(-(((t - h[0]) / h[1]) ** 2));
    d *= ss(0, 0.05, t) * ss(1, 0.93, t);
    c.copy(b).lerp(a, ss(0.15, 0.85, vn(t * R.freq * 0.22 + R.g[5] * 30) * 0.7 + 0.3 * vn(t * R.freq * 2.3 + 7)));
    const k = 0.8 + 0.4 * vn(t * R.freq * 5 + 300);
    px[i * 4] = 255 * Math.sqrt(Math.min(1, c.r * k)); px[i * 4 + 1] = 255 * Math.sqrt(Math.min(1, c.g * k)); px[i * 4 + 2] = 255 * Math.sqrt(Math.min(1, c.b * k));
    px[i * 4 + 3] = 255 * Math.min(1, Math.max(0, d));
  }
  const T = new THREE.DataTexture(px, N, 1, THREE.RGBAFormat);
  T.minFilter = THREE.LinearMipmapLinearFilter; T.magFilter = THREE.LinearFilter; T.generateMipmaps = true; T.wrapS = T.wrapT = THREE.ClampToEdgeWrapping;
  T.colorSpace = THREE.NoColorSpace; T.needsUpdate = true;
  return T;
}

function puntosPx(puntos, mat) {
  const t2 = new THREE.Vector2();
  puntos.onBeforeRender = (renderer, escena, camara) => {
    const rt = renderer.getRenderTarget();
    const h = camara.viewport?.w || (rt ? rt.height : renderer.getDrawingBufferSize(t2).y);
    mat.uniforms.uPx.value = h * camara.projectionMatrix.elements[5] * 0.5;
  };
  puntos.frustumCulled = false;
}

const PREMUL = { transparent: true, depthWrite: false, blending: THREE.NormalBlending, premultipliedAlpha: true };
// Suma luz sin tocar la opacidad del lienzo, que puede ser transparente
const SUMA = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

/* ---------- Un cuerpo completo ---------- */
/**
 * Planeta, compañero o luna: superficie horneada, nubes, atmósfera, anillos, auroras, penachos y rayos.
 * `com` son los uniforms compartidos por todo el sistema (luz, tiempo, ocultadores).
 */
class Cuerpo {
  constructor(v, com, q, { nombre = 'superficie', semilla = 'x', radio = 1, luna = false } = {}) {
    this.v = v; this.com = com; this.q = q; this.radio = radio;
    this.cosas = [];
    const guarda = (o) => { this.cosas.push(o); return o; };
    this.guarda = guarda;
    const gas = !!v.gasP;
    const marco = (this.frame = new THREE.Group());
    marco.rotation.z = v.tilt ?? 0;

    const seg = luna ? Math.max(32, q.seg >> 1) : q.seg;
    const A = v.atm;
    const cm = C3(v.colorMedio ?? 0x777777);
    const defs = {};
    this.uListo = U(0);
    if (v.anillos?.length) defs.ANILLOS = v.anillos.length;
    const uAn = v.anillos?.length ? {
      uAnT: U(v.anillos.map((R) => guarda(texturaAnillo(R)))), uAnC: U(new THREE.Vector3()), uAnN: U(v.anillos.map(() => new THREE.Vector3(0, 1, 0))),
      uAnR: U(v.anillos.map((R) => new THREE.Vector3(R.inner, R.outer, R.opacity))),
    } : {};
    this.uAn = uAn;
    this.rayos = v.rayos && !luna ? new Tormentas(semilla, v.rayos) : null;
    const uAire = U(new THREE.Vector4(A.ocasoF ?? Math.min(0.06, A.fuerza * 0.045), A.fuerza > 0.02 ? Math.min(0.08, 0.015 + (A.H ?? 0.007) * 3) : 0, A.ambiente ?? A.fuerza * 0.05, v.brilloAgua ?? 1));
    const uOcaso = U(extincion(A.ocaso)), uCielo = U(C3(A.color));
    const uCompa = (this.uCompa = U(new THREE.Vector4(1, 0, 0, 0))), uCompaCol = (this.uCompaCol = U(new THREE.Color(1, 1, 1)));
    const comunes = { ...com, uExpo: U(v.expo ?? 1.25), uListo: this.uListo, uRadG: U(radio), ...uAn, uAire, uOcaso, uCielo, uCompa, uCompaCol };

    // Superficie
    const geo = guarda(esfera(radio, seg, Math.max(12, Math.round(seg / 2))));
    let mat;
    if (gas) {
      const G = v.gasP;
      if (q.viento && !luna) defs.VIENTO = 1;
      if (G.termico) defs.TERMICO = 1;
      if (this.rayos && !v.nubes) defs.RAYOS = 1;
      mat = new THREE.ShaderMaterial({
        vertexShader: PANT_VERT, fragmentShader: GAS_PANT_FRAG, defines: { ...defs },
        uniforms: {
          ...comunes, uColor: U(null), uColMedio: U(cm), uBan: U(V4(G.ban)), uHexa: U(V4(G.hexa)), uEmis: U(C3(G.termico?.color ?? 0)), uEmis2: U(caliente(G.termico?.color ?? 0)), uEmisP: U(new THREE.Vector2(G.termico?.int ?? 0, G.termico?.blanco ?? 0)),
          uGiro: U(new THREE.Vector4(G.viento ?? 0.05, 0.016, G.relieve ?? 1, 0)), uVort: U(lista4(G.vort.map((k) => [...k.dir, k.r]), 8)), uVortN: U(Math.min(8, G.vort.length)),
          ...(defs.RAYOS ? this.rayos.u : {}),
        },
      });
    } else {
      const s = v.suelo, M = v.metal;
      if (v.oceano > 0) defs.HAY_MAR = 1;
      if (s.lava || v.emisor) defs.LAVA = 1;
      if (s.cuerpo === 'mineral') defs.MINERAL = 1;
      if (s.cuerpo === 'ciudad') defs.CIUDAD = 1;
      if (v.nubes) defs.NUBES = 1;
      if (q.detalle && !luna) defs.DETALLE = 1;
      if (q.sombras) defs.SOMBRAS = 1;
      if (v.forma) defs.FORMA = 1;
      if (defs.LAVA && s.cuerpo === 'mineral') delete defs.MINERAL;
      mat = new THREE.ShaderMaterial({
        vertexShader: PANT_VERT, fragmentShader: SUPERFICIE_FRAG, defines: { ...defs },
        uniforms: {
          ...comunes, uRelieve: U(null), uColor: U(null), uNubes: U(null), uColMedio: U(cm),
          uRel: U(new THREE.Vector4(v.bump, -9, 64, 0)), uNiveles: U(new THREE.Vector4(-1, 0, 1, -9)), uForma: U(new THREE.Vector4(v.forma ?? 0, 0, 2, 0)),
          uEmis: U(C3(v.emisor?.color ?? 0xff5a14)), uEmis2: U(caliente(v.emisor?.color ?? 0xff5a14)), uEmisP: U(new THREE.Vector2(v.emisor?.int ?? 1.6, v.emisor?.blanco ?? 1.2)),
          uCiuB: U(C3(v.ciudadB ?? 0xcfe0ff)), uMetal: U(V4(M?.a)), uMetal2: U(V4(M?.b)),
          uCloudRel: U(0), uNubS: U(new THREE.Vector2(v.nubes ? (v.nubes.sombra ?? 0.62) : 0, v.nubes?.alt ?? 0.01)),
          // Nombres de la v2, que leen otros módulos
          uType: U(v.type), uSeedOffset: U(V3(v.seedOffset)), uFreq: U(v.freq), uWarp: U(v.warp), uOctaves: U(v.octaves), uSea: U(v.sea),
          uCity: U(s.cuerpo === 'ciudad' ? 1 : 0), uCityThr: U(0.6), uCityColor: U(C3(v.ciudadA ?? 0xffc98a)),
        },
      });
    }
    if (gas) Object.assign(mat.uniforms, { uType: U(6), uSeedOffset: U(V3(v.seedOffset)), uFreq: U(v.freq), uWarp: U(v.warp), uOctaves: U(v.octaves), uSea: U(-1), uCity: U(0), uCityThr: U(0.6), uCityColor: U(C3(0xffc477)) });
    this.mat = guarda(mat);
    const malla = (this.mesh = new THREE.Mesh(geo, mat));
    malla.name = nombre;
    malla.rotation.y = v.rot0 ?? 0;
    if (v.achatado) malla.scale.y = 1 - v.achatado;
    marco.add(malla);

    // Nubes
    if (v.nubes && !luna) {
      const N = v.nubes, dn = {};
      if (defs.ANILLOS) dn.ANILLOS = defs.ANILLOS;
      if (q.viento) dn.VIENTO = 1;
      if (this.rayos) dn.RAYOS = 1;
      const mn = guarda(new THREE.ShaderMaterial({
        vertexShader: PANT_VERT, fragmentShader: NUBES_PANT_FRAG, defines: dn, ...PREMUL,
        uniforms: {
          ...comunes, uRadG: U(1 + (N.alt ?? 0.01)), uNubes: U(null), uNubA: U(C3(N.color)), uNubB: U(C3(N.color2 ?? N.color)), uPolvo: U(C3(N.polvo?.color ?? 0xc89a6a)),
          uNubP: U(new THREE.Vector4(N.opac ?? 0.95, N.relieve ?? 1.4, N.viento ?? 0.016, N.opacCir ?? 0.8)), ...(this.rayos ? this.rayos.u : {}),
        },
      }));
      this.nubes = new THREE.Mesh(guarda(esfera(1 + (N.alt ?? 0.01), seg, Math.round(seg / 2))), mn);
      this.nubes.name = 'nubes'; this.nubes.renderOrder = 1; this.nubes.rotation.y = malla.rotation.y;
      if (v.achatado) this.nubes.scale.y = 1 - v.achatado;
      marco.add(this.nubes);
    }

    // Atmósfera
    if (A.fuerza > 0.015 && !v.forma && !(luna && A.fuerza < 0.12)) {
      const H = A.H ?? 0.007, Ra = 1 + Math.min(0.30, H * 6.5 + (A.capas?.length ? Math.max(...A.capas.map((c) => c.h + c.w * 2.5)) * 0.8 : 0));
      const f = A.fuerza, col = C3(A.color), mie = C3(A.mieColor ?? A.color);
      const ma = guarda(new THREE.ShaderMaterial({
        vertexShader: AIRE_VERT, fragmentShader: AIRE_FRAG, defines: { PASOS: luna ? 5 : q.pasos }, ...PREMUL,
        uniforms: {
          uLightDir: com.uLightDir, uLightColor: com.uLightColor, uExpo: U((v.expo ?? 1.25) ** 0.5 * 1.1),
          uDisp: U(new THREE.Vector3(col.r, col.g, col.b).multiplyScalar(f * 0.075)), uExt: U(extincion(A.ocaso).multiplyScalar(A.extF ?? 0.012 + 0.034 * f)), uExtV: U(new THREE.Vector3(col.r, col.g, col.b).addScalar(0.04).multiplyScalar(f * 0.092)),
          uAtm: U(new THREE.Vector4(1 / H, Ra, A.g ?? 0.72, A.opaca ?? 1)), uMie: U(new THREE.Vector3(mie.r, mie.g, mie.b).multiplyScalar(f * (A.mie ?? 0.10))),
          uCapa: U(lista4((A.capas ?? []).map((c) => [c.h, c.w, c.i, c.noche ? 1 : 0]), 4)), uCapaC: U(listaC((A.capas ?? []).map((c) => c.color), 4)), uCapaN: U(Math.min(4, A.capas?.length ?? 0)),
        },
      }));
      this.aire = new THREE.Mesh(guarda(esfera(Ra, Math.max(48, seg >> 1), Math.max(24, seg >> 2))), ma);
      this.aire.name = 'atmosfera'; this.aire.renderOrder = 3;
      this.aire.scale.setScalar(radio);
      if (v.achatado) this.aire.scale.y *= 1 - v.achatado;
      const cam = new THREE.Vector3();
      this.aire.onBeforeRender = (r, e, camara) => {
        // Con la cámara dentro de la atmósfera se dibuja la cara interior. Sin `needsUpdate`: three elige la cara al dibujar,
        // y pedírselo obligaría a compilar otro programa justo al entrar, con su tirón.
        cam.setFromMatrixPosition(camara.matrixWorld);
        this.aire.worldToLocal(cam);
        const dentro = cam.length() < Ra * 1.01;
        ma.side = dentro ? THREE.BackSide : THREE.FrontSide; ma.depthTest = !dentro;
      };
      marco.add(this.aire);
    }

    // Anillos (mitad de atrás antes que la atmósfera, mitad de delante después)
    this.aros = (v.anillos ?? []).map((R, i) => {
      const geoA = guarda(new THREE.RingGeometry(R.inner, R.outer, 256, 1));
      const u = {
        uT: U(uAn.uAnT.value[i]), uR: U(new THREE.Vector3(R.inner, R.outer, R.opacity)), uC: uAn.uAnC, uRad: U(1), uN: U(uAn.uAnN.value[i]),
        uLightDir: com.uLightDir, uLightColor: com.uLightColor, uExpo: U(1.15), uTime: com.uTime, uArco: U(V4(R.arcos ? [...R.arcos, 1] : [0, 0, 0, 0])),
      };
      const g = new THREE.Group();
      g.name = i ? `anillos-${i + 1}` : 'anillos';
      g.rotation.set(-Math.PI / 2 + R.tilt, R.yaw || 0, 0, 'YXZ');
      for (const mitad of [-1, 1]) {
        const m = guarda(new THREE.ShaderMaterial({ vertexShader: ANILLO_VERT, fragmentShader: ANILLO_FRAG, side: THREE.DoubleSide, ...PREMUL, uniforms: { ...u, uMitad: U(mitad) } }));
        const me = new THREE.Mesh(geoA, m);
        me.name = 'anillo'; me.renderOrder = mitad < 0 ? 2 : 4;
        g.add(me);
      }
      marco.add(g);
      return { g, R, u };
    });

    // Auroras
    if (v.auroras && !luna) for (const a of v.auroras) malla.add(this.aurora(a));
    // Penachos
    if (v.penachos?.length) malla.add(this.penachos(v.penachos, v.penachoCol));
    // Tráfico orbital
    if (v.trafico && !luna) marco.add(this.trafico(v.trafico, semilla));

    // Mapas
    this.mapas = new Mapas(recetaDe(v), { tope: Math.min(q.tope, luna ? 512 : 4096), alCambiar: (d, cara) => this.alCambiar(d, cara) });
    this.mapas.alNivel = (niv) => this.alNivel(niv);
    const t2 = new THREE.Vector2(), pc = new THREE.Vector3(), po = new THREE.Vector3();
    this.tCambio = -1;
    malla.onBeforeRender = (renderer, escena, camara) => {
      if (this.uListo.value < 1 && this.tCambio >= 0) this.uListo.value = Math.min(1, (reloj() - this.tCambio) / 450);
      const rt = renderer.getRenderTarget();
      const h = camara.viewport?.w || (rt ? rt.height : renderer.getDrawingBufferSize(t2).y);
      const e = malla.matrixWorld.elements, R = Math.hypot(e[0], e[1], e[2]) * radio;
      const d = Math.max(pc.setFromMatrixPosition(camara.matrixWorld).distanceTo(po.setFromMatrixPosition(malla.matrixWorld)) - R, R * 0.02);
      const px = camara.isOrthographicCamera ? R * camara.zoom * h / Math.max(1e-6, camara.top - camara.bottom) : (R / d) * camara.projectionMatrix.elements[5] * h * 0.5;
      const cara = Math.max(64, Math.min(2048, 2 ** Math.ceil(Math.log2(Math.max(16, px * 1.35)))));
      this.mapas.pide(renderer, cara);
    };
    this.tq = new THREE.Quaternion(); this.tv = new THREE.Vector3();
  }

  alCambiar(d, cara) {
    const u = this.mat.uniforms;
    u.uColor.value = d?.color.texture ?? null;
    if (u.uRelieve) { u.uRelieve.value = d?.relieve?.texture ?? null; u.uRel.value.z = cara / 2; }
    if (this.nubes) { this.nubes.material.uniforms.uNubes.value = d?.nubes?.texture ?? null; }
    if (u.uNubes) u.uNubes.value = d?.nubes?.texture ?? null;
    if (u.uForma) { u.uForma.value.z = Math.max(0, Math.log2(cara / 40)); u.uForma.value.w = d ? 1 : 0; }
    if (!d) { this.uListo.value = 0; this.tCambio = -1; } else if (this.tCambio < 0) this.tCambio = reloj();
  }

  alNivel(niv) {
    const u = this.mat.uniforms;
    if (!u.uRel) return;
    u.uRel.value.y = niv.w; u.uRel.value.w = niv.y;
    u.uNiveles.value.copy(niv);
    if (u.uForma) u.uForma.value.y = niv.y;
  }

  aurora(a) {
    // Casquete de aire sobre el polo; el sombreador recorre el rayo por dentro
    const q = this.q.parti, seg = q > 0.4 ? 64 : 40;
    const g = this.guarda(esfera(1 + a.alto, seg, seg >> 1, Math.min(Math.PI, a.colat + a.onda * 1.7 + 0.16 + Math.acos(1 / (1 + a.alto)))));
    const m = this.guarda(new THREE.ShaderMaterial({
      vertexShader: AURORA_VERT, fragmentShader: AURORA_FRAG, side: THREE.FrontSide, ...SUMA, defines: { PASOS: q > 0.9 ? 16 : q > 0.4 ? 11 : 7 },
      uniforms: { uLightDir: this.com.uLightDir, uTime: this.com.uTime, uAur: U(new THREE.Vector4(a.colat, a.onda, a.alto, a.sem)), uColA: U(C3(a.color)), uColB: U(C3(a.color2)), uInt: U(a.int) },
    }));
    const o = new THREE.Mesh(g, m); o.name = 'aurora'; o.renderOrder = 5;
    o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), V3(a.eje).normalize());
    return o;
  }

  penachos(lista, color) {
    const n = lista.length, pos = [], dir = [], par = [], idx = [];
    lista.forEach((e, i) => {
      const pon = (x, y, tipo, ancho = e.ancho) => { pos.push(x, y, 0); dir.push(...e.dir, e.sem ?? i * 0.37); par.push(e.alto, ancho, tipo, (i * 0.618) % 1); };
      let k = pos.length / 3;
      for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) pon(x, y, e.tipo ? 2 : 0, e.tipo ? e.ancho * 0.5 : e.ancho);
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
      if (!e.tipo) return;
      // la cúpula del paraguas
      const VU = 40, AN = 12; k += 4;
      for (let a = 0; a <= AN; a++) for (let b = 0; b <= VU; b++) pon((b / VU) * Math.PI * 2, a / AN, 1);
      for (let a = 0; a < AN; a++) for (let b = 0; b < VU; b++) { const q = k + a * (VU + 1) + b; idx.push(q, q + 1, q + VU + 1, q + 1, q + VU + 2, q + VU + 1); }
    });
    const g = this.guarda(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 4)); g.setAttribute('aP', new THREE.Float32BufferAttribute(par, 4)); g.setIndex(idx);
    const m = this.guarda(new THREE.ShaderMaterial({
      vertexShader: PENACHO_VERT, fragmentShader: PENACHO_FRAG, side: THREE.DoubleSide, ...SUMA,
      uniforms: { uLightDir: this.com.uLightDir, uLightColor: this.com.uLightColor, uTime: this.com.uTime, uCol: U(C3(color ?? 0xdfeaff)), uInt: U(1) },
    }));
    const o = new THREE.Mesh(g, m); o.name = 'penachos'; o.frustumCulled = false; o.renderOrder = 5;
    o.scale.setScalar(this.radio); o.userData.n = n;
    return o;
  }

  trafico(T, semilla) {
    const n = Math.round(T.n * this.q.parti), rng = makeRng(semilla, 'trafico');
    const o4 = new Float32Array(n * 4), p4 = new Float32Array(n * 4);
    const rutas = Array.from({ length: T.rutas }, () => [randomDir(rng), 1.02 + rng() ** 2 * 0.16, rng.range(0.05, 0.16) * (rng.chance(0.5) ? 1 : -1)]);
    for (let i = 0; i < n; i++) {
      const [e, r, w] = rng.pick(rutas), j = 0.012;
      o4.set([e[0] + rng.range(-j, j), e[1] + rng.range(-j, j), e[2] + rng.range(-j, j), r + rng.range(-0.004, 0.004)], i * 4);
      p4.set([rng.range(0, Math.PI * 2), w * rng.range(0.92, 1.08), rng.range(0.0035, 0.008), rng() < 0.2 ? 1 : rng() * 0.35], i * 4);
    }
    const g = this.guarda(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aO', new THREE.BufferAttribute(o4, 4)); g.setAttribute('aP', new THREE.BufferAttribute(p4, 4));
    const m = this.guarda(new THREE.ShaderMaterial({ vertexShader: TRAFICO_VERT, fragmentShader: TRAFICO_FRAG, ...SUMA, uniforms: { uTime: this.com.uTime, uPx: U(500), uColA: U(C3(T.color ?? 0xffe2b0)), uColB: U(C3(T.color2 ?? 0x9fd4ff)) } }));
    const o = new THREE.Points(g, m); o.name = 'trafico-orbital'; o.renderOrder = 5; puntosPx(o, m);
    return o;
  }

  /** Prepara los mapas ya mismo (sincrono) o espera a que estén. */
  preparar(renderer, { cara = 512, sincrono = true } = {}) {
    if (sincrono) { this.mapas.ya(renderer, cara); if (this.tCambio >= 0) this.uListo.value = 1; return Promise.resolve(); }
    this.mapas.pide(renderer, cara);
    return new Promise((ok) => { const mira = () => (this.mapas.actual || this.muerto ? ok() : setTimeout(mira, 40)); mira(); });
  }

  update(dt) {
    const v = this.v;
    this.mesh.rotation.y += (v.spin || 0) * dt;
    if (this.nubes) {
      this.nubes.rotation.y += ((v.spin || 0) + (v.spin < 0 ? -1 : 1) * (v.nubes.deriva ?? 0.004)) * dt;
      this.mat.uniforms.uCloudRel.value = this.mesh.rotation.y - this.nubes.rotation.y;
    }
    this.rayos?.update(dt);
    if (this.aros.length) {
      this.frame.getWorldPosition(this.uAn.uAnC.value);
      const s = this.frame.getWorldScale(this.tv).x;
      this.aros.forEach((a, i) => {
        a.g.getWorldQuaternion(this.tq);
        this.uAn.uAnN.value[i].set(0, 0, 1).applyQuaternion(this.tq);
        this.uAn.uAnR.value[i].set(a.R.inner * s, a.R.outer * s, a.R.opacity);
        a.u.uRad.value = s;
      });
    }
  }

  dispose() {
    this.muerto = true;
    const H = this.mapas.horno;
    this.mapas.dispose();
    for (const c of this.cosas) if (H && c.isMaterial) H.jubila(c); else c.dispose?.();
    this.cosas.length = 0;
  }
}

const reloj = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Color de lo más caliente: amarillo para la lava normal, un tono claro del mismo color para la fantástica. */
function caliente(hex) {
  const c = C3(hex);
  return c.r > c.g * 1.5 && c.r > c.b * 6 ? new THREE.Color().setRGB(1, 0.50, 0.10) : c.lerp(new THREE.Color(1, 1, 1), 0.55);
}

/** Color del atardecer -> extinción por canal: lo que falta en ese color es lo que el aire se queda. */
function extincion(hex) {
  const c = C3(hex ?? 0xffb070);
  const m = Math.max(c.r, c.g, c.b, 0.01);
  const e = (x) => -Math.log(Math.min(0.985, Math.max(0.02, x / m)));
  return new THREE.Vector3(e(c.r), e(c.g), e(c.b));
}

/* ================================================================== */
/*  Planeta completo                                                    */
/* ================================================================== */

/** Superficie de revolución sobre un eje curvo: `pts` = [{ p, r }] con el centro y el radio de cada anillo. */
function tubo(pts, lados = 40) {
  const n = pts.length, pos = new Float32Array(n * (lados + 1) * 3), au = new Float32Array(n * (lados + 1) * 2), idx = new (n * (lados + 1) > 65535 ? Uint32Array : Uint16Array)((n - 1) * lados * 6);
  const T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), ref = new THREE.Vector3(0.13, 1, 0.07).normalize();
  for (let i = 0, a = 0, b = 0, q = 0; i < n; i++) {
    const { p, r } = pts[i];
    T.copy(pts[Math.min(n - 1, i + 1)].p).sub(pts[Math.max(0, i - 1)].p).normalize();
    A.crossVectors(T, Math.abs(T.dot(ref)) > 0.95 ? B.set(1, 0, 0) : ref).normalize(); B.crossVectors(T, A);
    for (let j = 0; j <= lados; j++) {
      const g = (j / lados) * Math.PI * 2, c = Math.cos(g) * r, s = Math.sin(g) * r, k = i * (lados + 1) + j;
      pos[a++] = p.x + A.x * c + B.x * s; pos[a++] = p.y + A.y * c + B.y * s; pos[a++] = p.z + A.z * c + B.z * s;
      au[b++] = i / (n - 1); au[b++] = g;
      if (i < n - 1 && j < lados) { idx[q++] = k; idx[q++] = k + 1; idx[q++] = k + lados + 1; idx[q++] = k + 1; idx[q++] = k + lados + 2; idx[q++] = k + lados + 1; }
    }
  }
  // Lo mismo que computeVertexNormals, diez veces más rápido
  const nor = new Float32Array(pos.length);
  for (let q = 0; q < idx.length; q += 3) {
    const a = idx[q] * 3, b = idx[q + 1] * 3, c = idx[q + 2] * 3;
    const cx = pos[c] - pos[b], cy = pos[c + 1] - pos[b + 1], cz = pos[c + 2] - pos[b + 2], ax = pos[a] - pos[b], ay = pos[a + 1] - pos[b + 1], az = pos[a + 2] - pos[b + 2];
    const x = cy * az - cz * ay, y = cz * ax - cx * az, z = cx * ay - cy * ax;
    nor[a] += x; nor[a + 1] += y; nor[a + 2] += z; nor[b] += x; nor[b + 1] += y; nor[b + 2] += z; nor[c] += x; nor[c + 1] += y; nor[c + 2] += z;
  }
  for (let k = 0; k < nor.length; k += 3) { const e = 1 / (Math.sqrt(nor[k] * nor[k] + nor[k + 1] * nor[k + 1] + nor[k + 2] * nor[k + 2]) || 1); nor[k] *= e; nor[k + 1] *= e; nor[k + 2] *= e; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aU', new THREE.BufferAttribute(au, 2)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1));
  // la costura comparte normal
  const N = g.attributes.normal;
  for (let i = 0; i < n; i++) {
    const a = i * (lados + 1), b = a + lados;
    T.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize();
    N.setXYZ(a, T.x, T.y, T.z); N.setXYZ(b, T.x, T.y, T.z);
  }
  return g;
}

function envuelveExterno(h) {
  if (!h.lightColor) h.lightColor = new THREE.Color(1, 1, 1);
  if (!h.setLightColor) h.setLightColor = (c) => h.lightColor.set(c);
  return h;
}

/**
 * Genera un planeta completo a partir de una semilla.
 * opts: { radius=1, detail='alta'|'media'|'baja', lightDirection, lightColor, moons=true, resolucion,
 *         tipo, variante, zona, temperatura, radioKm, lunas, acopladoMarea, contexto, civilizacion, multiple, anomalias=true,
 *         alcance=4.4 (en radios: hasta dónde pueden llegar lunas y compañeros) }
 */
export function generatePlanet(seedIn, opts = {}) { const pasos = pasosDe(seedIn, opts); let r; do r = pasos.next(); while (!r.done); return r.value; }

/**
 * Lo mismo, cuerpo a cuerpo: un generador que suelta la mano entre uno y otro, para montar un planeta con algo a la vista sin parar la imagen.
 * Al acabar devuelve lo mismo que generatePlanet(). Si se deja a medias no hay nada que liberar: todavía no ha tocado la tarjeta gráfica.
 */
export function* pasosDe(seedIn, opts = {}) {
  const seed = normalizeSeed(seedIn), tipo = resolveTipo(seed, opts), otro = OWNER[tipo];
  if (otro) return envuelveExterno(otro.pasosDe ? yield* otro.pasosDe(seed, { ...opts, tipo }) : otro.generatePlanet(seed, { ...opts, tipo }));
  return yield* monta(planetSpec(seed, { ...opts, tipo }), opts);
}

const EJE_X = new THREE.Vector3(1, 0, 0);

function* monta(spec, opts) {
  const { meta, visual } = spec; yield;
  const q = { ...(CALIDAD[opts.detail] || CALIDAD.alta) };
  if (Number.isFinite(opts.resolucion)) q.tope = Math.max(64, Math.min(2048, 2 ** Math.round(Math.log2(opts.resolucion))));
  const radius = opts.radius ?? 1;
  const luz = (opts.lightDirection ? opts.lightDirection.clone() : new THREE.Vector3(1, 0.3, 0.3)).normalize();
  const color = new THREE.Color(opts.lightColor ?? 0xffffff);
  const com = {
    uLightDir: U(luz), uLightColor: U(color), uTime: U(makeRng(meta.seed, 'reloj')() * 200),
    uOcc: U(Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0))), uOccN: U(0),
  };
  const sueltos = [];
  const guarda = (o) => { sueltos.push(o); return o; };

  const group = new THREE.Group();
  group.name = `planeta:${meta.seed}`;
  group.scale.setScalar(radius);
  group.userData.meta = meta;

  const mult = visual.multiple || null;
  const marcoPar = new THREE.Group(), pivoteInt = new THREE.Group(), pivoteExt = new THREE.Group();
  marcoPar.name = 'sistema-multiple';
  if (mult) {
    group.add(marcoPar);
    marcoPar.add(pivoteInt, pivoteExt);
    marcoPar.rotation.z = mult.inclinacion;
    pivoteExt.rotation.z = mult.inclinacionExterna - mult.inclinacion;
  }

  const primario = new Cuerpo(visual, com, q, { nombre: 'superficie', semilla: meta.seed });
  (mult ? pivoteInt : group).add(primario.frame);
  const tapan = [{ obj: primario.frame, r: 1 }];
  const cuerpos = [primario];

  // Compañeros (planetas dobles, triples, en contacto)
  const companeros = [];
  if (mult) {
    for (const c of mult.companeros) {
      yield;
      const sitio = new THREE.Group();
      sitio.name = 'companero';
      sitio.position.set(Math.cos(c.angulo) * c.distancia, 0, -Math.sin(c.angulo) * c.distancia);
      sitio.scale.setScalar(c.escala);
      (c.orbita === 'externa' ? pivoteExt : pivoteInt).add(sitio);
      if (c.registrado || !c.visual) {
        const h = envuelveExterno(yield* pasosDe(c.seed, { ...c.opts, detail: opts.detail, moons: false, multiple: false, anomalias: false }));
        sitio.add(h.group);
        companeros.push({ sitio, ext: h, meta: h.meta ?? c.meta, mesh: h.mesh, c });
      } else {
        const b = new Cuerpo(c.visual, com, q, { nombre: `companero:${c.meta?.nombre ?? c.seed}`, semilla: c.seed });
        sitio.add(b.frame);
        cuerpos.push(b);
        companeros.push({ sitio, cuerpo: b, meta: c.meta, mesh: b.mesh, c });
      }
      tapan.push({ obj: sitio, r: 1 });
    }
    const c0 = mult.companeros[0];
    const tonoAire = (v) => (v ? C3(v.atmoStrength > 0.1 ? mezcla(v.atmoColor, v.colorMedio, 0.4) : v.colorMedio) : C3(0xb8b0d8));
    // Cinturón de nubes compartido donde se tocan: envuelve las dos esferas con un cuello suave
    if (mult.modo === 'contacto') {
      yield;
      const d = c0.distancia, r2 = c0.escala, r1 = 1.016, s1 = r2 * 1.016, x0 = (d * d + 1 - r2 * r2) / (2 * d), k = 0.30 * r2, an = 0.40 * r2;
      const junta = (x, y) => { const a = Math.hypot(x, y) - r1, b = Math.hypot(x - d, y) - s1, h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
      const pts = [];
      for (let i = 0; i <= 44; i++) {
        const x = x0 + (i / 22 - 1) * an; let lo = 0, hi = 1.6;
        for (let t = 0; t < 26; t++) { const m = (lo + hi) / 2; if (junta(x, m) < 0) lo = m; else hi = m; }
        pts.push({ p: new THREE.Vector3(x, 0, 0), r: Math.max(0.01, hi) });
      }
      const g = new THREE.Mesh(guarda(tubo(pts, 96)), guarda(new THREE.ShaderMaterial({
        vertexShader: GAS_VERT, fragmentShader: CUELLO_FRAG, ...PREMUL,
        uniforms: { uColA: U(tonoAire(visual).lerp(C3(0xffffff), 0.45)), uColB: U(tonoAire(c0.visual).lerp(C3(0xffffff), 0.45)), uLightDir: com.uLightDir, uLightColor: com.uLightColor, uTime: com.uTime, uExpo: U(1.15) },
      })));
      g.name = 'niebla-compartida'; g.renderOrder = 2;
      pivoteInt.add(g);
    }
    // Puente de materia: el compañero cede gas al primario
    if (mult.puente && mult.modo !== 'contacto') {
      yield;
      const c = mult.companeros[mult.puente.donante], e = c.escala;
      const dx = Math.cos(c.angulo), dz = -Math.sin(c.angulo), phi = 0.62;
      const A = new THREE.Vector3(dx * (c.distancia - e * 0.97), 0, dz * (c.distancia - e * 0.97));
      const B = new THREE.Vector3(dx * Math.cos(phi) - dz * Math.sin(phi), 0, dz * Math.cos(phi) + dx * Math.sin(phi)).multiplyScalar(1.0);
      const M = new THREE.Vector3(dx * c.distancia * 0.46 - dz * c.distancia * 0.13, 0, dz * c.distancia * 0.46 + dx * c.distancia * 0.13);
      const col = C3(mult.puente.color), claro = col.clone().lerp(C3(0xffffff), 0.25);
      [[1, 0.085, 1.5], [0.55, 0.13, 1.3], [0.24, 0.19, 1.2]].forEach(([f, int, du], capa) => {
        const pts = [];
        for (let i = 0; i <= 60; i++) {
          const t = i / 60, u = 1 - t, p = new THREE.Vector3().addScaledVector(A, u * u).addScaledVector(M, 2 * u * t).addScaledVector(B, t * t);
          pts.push({ p, r: f * (0.34 * e * Math.exp(-t * 7) + 0.055 + 0.045 * u) });
        }
        const m = guarda(new THREE.ShaderMaterial({
          vertexShader: GAS_VERT, fragmentShader: CORRIENTE_FRAG, side: THREE.DoubleSide, ...SUMA,
          uniforms: { uColA: U(col), uColB: U(claro), uLightColor: com.uLightColor, uTime: com.uTime, uFlu: U(new THREE.Vector4(int, 0.55, 0.9, du)), uPer: U(new THREE.Vector4(0, 0.12, 0.35, 0.97)), uSuelo: U(0) },
        }));
        const o = new THREE.Mesh(guarda(tubo(pts, 28)), m); o.name = 'puente-de-materia'; o.renderOrder = 6 + capa; o.frustumCulled = false;
        pivoteInt.add(o);
      });
      const gp = guarda(new THREE.BufferGeometry()); gp.setAttribute('position', new THREE.BufferAttribute(new Float32Array(B.clone().multiplyScalar(1.015).toArray()), 3));
      const mp = guarda(new THREE.ShaderMaterial({ vertexShader: DESTELLO_VERT, fragmentShader: DESTELLO_FRAG, ...SUMA, uniforms: { uPx: U(500), uTam: U(0.42), uColor: U(claro), uTime: com.uTime } }));
      const hs = new THREE.Points(gp, mp); hs.name = 'puente-de-materia'; hs.renderOrder = 6; hs.frustumCulled = false; puntosPx(hs, mp);
      pivoteInt.add(hs);
    }
  }

  // Lunas
  const lunas = [];
  if (opts.moons !== false) {
    for (const m of visual.moons) {
      yield;
      const pivote = new THREE.Group(), orbita = new THREE.Group();
      pivote.rotation.z = m.inclinacion + visual.tilt * (visual.tumbado ? 1 : 0.5);
      orbita.rotation.y = m.fase;
      pivote.add(orbita);
      const b = new Cuerpo(m.visual, com, q, { nombre: `luna:${m.nombre}`, semilla: m.seed, radio: m.radio, luna: true });
      b.frame.position.x = m.distancia;
      orbita.add(b.frame);
      group.add(pivote);
      cuerpos.push(b);
      lunas.push({ orbita, cuerpo: b, vel: (Math.PI * 2) / m.periodo, r: m.radio });
    }
    [...lunas].sort((a, b) => b.r - a.r).forEach((m) => tapan.push({ obj: m.cuerpo.frame, r: m.r }));
  }
  const occ = tapan.slice(0, 6);
  com.uOccN.value = occ.length;

  // Cola de evaporación: apunta siempre lejos de la estrella
  let cola = null;
  if (visual.cola) {
    yield;
    cola = new THREE.Group(); cola.name = 'cola'; group.add(cola);
    const L = visual.cola.longitud, col = C3(visual.cola.color), fin = col.clone().multiply(col).multiplyScalar(0.8);
    [[1.05, 0.46, 0.060, 1.6], [0.80, 0.30, 0.055, 1.4], [0.46, 0.20, 0.050, 1.3]].forEach(([r0, abre, int, du], capa) => {
      const pts = [];
      for (let i = 0; i <= 80; i++) {
        const t = i / 80, x = -0.9 * r0 + t * t * (L + 0.9 * r0);
        pts.push({ p: new THREE.Vector3(x, 0, 0), r: x < 0 ? Math.sqrt(Math.max(1e-4, r0 * r0 - x * x)) : r0 * (1 + abre * (x / L) ** 1.2) });
      }
      const m = guarda(new THREE.ShaderMaterial({
        vertexShader: GAS_VERT, fragmentShader: CORRIENTE_FRAG, side: THREE.DoubleSide, ...SUMA,
        uniforms: { uColA: U(col), uColB: U(fin), uLightColor: com.uLightColor, uTime: com.uTime, uFlu: U(new THREE.Vector4(int, 0.22, 0.85, du)), uPer: U(new THREE.Vector4(0.12, 0.42, 3.6, 0.72)), uSuelo: U(1) },
      }));
      const o = new THREE.Mesh(guarda(tubo(pts, 48)), m); o.name = 'cola'; o.renderOrder = 6 + capa; o.frustumCulled = false;
      cola.add(o);
    });
  }

  let sol = null;
  const tC = new THREE.Vector3(), tS = new THREE.Vector3(), tQ = new THREE.Quaternion(), tV = new THREE.Vector3(), tW = new THREE.Vector3();
  const acoplado = meta.acopladoMarea && !mult;

  function update(dt = 1 / 60) {
    com.uTime.value += dt;
    if (mult) {
      pivoteInt.rotation.y += ((Math.PI * 2) / mult.periodoInterno) * dt;
      pivoteExt.rotation.y += ((Math.PI * 2) / mult.periodoExterno) * dt;
    }
    for (const m of lunas) m.orbita.rotation.y += m.vel * dt;
    if (sol) luz.copy(sol).sub(group.getWorldPosition(tC)).normalize();
    if (acoplado) {
      // Siempre la misma cara hacia la estrella (+X del planeta)
      primario.frame.getWorldQuaternion(tQ).invert();
      tV.copy(luz).applyQuaternion(tQ);
      primario.mesh.rotation.y = Math.atan2(-tV.z, tV.x);
    }
    for (const b of cuerpos) b.update(dt);
    for (const c of companeros) if (c.ext) { c.ext.setLightDirection(luz); c.ext.setLightColor(color); c.ext.update(dt); }
    occ.forEach((o, i) => { o.obj.getWorldPosition(tV); com.uOcc.value[i].set(tV.x, tV.y, tV.z, o.r * o.obj.getWorldScale(tS).x); });
    // Cada mundo ilumina un poco la noche de su compañero
    if (mult) {
      primario.frame.getWorldPosition(tC);
      companeros.forEach((c, i) => {
        c.sitio.getWorldPosition(tV); tW.copy(tV).sub(tC);
        const brillo = (dir, r2, d) => Math.min(0.10, 0.45 * (r2 / d) ** 2) * (0.5 + 0.5 * dir.dot(luz));
        const d = tW.length() / Math.max(1e-6, group.getWorldScale(tS).x); tW.normalize();
        if (i === 0) { primario.uCompa.value.set(tW.x, tW.y, tW.z, brillo(tW.clone().negate(), c.c.escala, d)); primario.uCompaCol.value.set(c.c.visual?.colorMedio ?? 0xffffff).lerp(color, 0.4); }
        if (c.cuerpo) { tW.negate(); c.cuerpo.uCompa.value.set(tW.x, tW.y, tW.z, brillo(tW.clone().negate(), 1, d)); c.cuerpo.uCompaCol.value.set(visual.colorMedio).lerp(color, 0.4); }
      });
    }
    if (cola) cola.quaternion.setFromUnitVectors(EJE_X, tV.copy(luz).negate().applyQuaternion(group.getWorldQuaternion(tQ).invert()).normalize());
  }
  update(0);

  /** Hornea los mapas. Con sincrono:false devuelve una promesa que se cumple cuando ya hay algo nítido que enseñar. */
  function preparar(renderer, o = {}) {
    const cara = o.cara ?? Math.min(q.tope, 512);
    const todo = cuerpos.map((b, i) => b.preparar(renderer, { sincrono: o.sincrono !== false, cara: i === 0 ? cara : Math.min(cara, 256) }));
    for (const c of companeros) if (c.ext?.preparar) todo.push(c.ext.preparar(renderer, o));
    return Promise.all(todo);
  }

  /**
   * Copia a la CPU el mapa de alturas (para poner cosas sobre el terreno). Devuelve { altura(dir), tierra(dir), nivelMar } o null si aún no está.
   * `dir` es una dirección en el espacio local de planet.mesh.
   */
  function leerAlturas(renderer) {
    const d = primario.mapas.actual;
    if (!d?.relieve) return null;
    const S = d.relieve.width, gl = renderer.getContext(), H = hornoDe(renderer), buf = new Float32Array(S * S * 4), caras = [];
    if (!H.flotante) return null;
    H.aparte(() => { for (let f = 0; f < 6; f++) { renderer.setRenderTarget(d.relieve, f); gl.readPixels(0, 0, S, S, gl.RGBA, gl.FLOAT, buf); const a = new Float32Array(S * S); for (let i = 0; i < S * S; i++) a[i] = buf[i * 4 + 3]; caras.push(a); } });
    const nivelMar = primario.mapas.niv?.w ?? -9;
    const altura = (n) => {
      const x = n.x, y = n.y, z = n.z, ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z);
      let f, sc, tc, m;
      if (ax >= ay && ax >= az) { m = ax; f = x > 0 ? 0 : 1; sc = x > 0 ? -z : z; tc = -y; } else if (ay >= az) { m = ay; f = y > 0 ? 2 : 3; sc = x; tc = y > 0 ? z : -z; } else { m = az; f = z > 0 ? 4 : 5; sc = z > 0 ? x : -x; tc = -y; }
      const i = Math.min(S - 1, Math.floor((sc / m * 0.5 + 0.5) * S)), j = Math.min(S - 1, Math.floor((tc / m * 0.5 + 0.5) * S));
      return caras[f][j * S + i];
    };
    return { altura, tierra: (n) => altura(n) > nivelMar, nivelMar, resolucion: S };
  }

  /** Esfera (en coordenadas de la escena) que abarca el planeta y sus compañeros: para encuadrar la cámara o no chocar. */
  function encuadre(o = { centro: new THREE.Vector3(), radio: 1 }) {
    group.updateWorldMatrix(true, true);
    const esc = group.getWorldScale(tS).x;
    primario.frame.getWorldPosition(o.centro); o.radio = esc;
    for (const c of companeros) {
      c.sitio.getWorldPosition(tV); const r = c.c.escala * esc, d = tV.distanceTo(o.centro);
      if (d + r <= o.radio) continue;
      if (d + o.radio <= r) { o.centro.copy(tV); o.radio = r; continue; }
      const R = (d + r + o.radio) / 2; o.centro.lerp(tV, (R - o.radio) / d); o.radio = R;
    }
    return o;
  }

  function dispose() {
    group.removeFromParent();
    for (const c of companeros) c.ext?.dispose?.();
    const H = primario.mapas.horno;
    for (const b of cuerpos) b.dispose();
    for (const d of sueltos) if (H && d.isMaterial) H.jubila(d); else d.dispose();
    sueltos.length = 0;
  }

  return {
    group, mesh: primario.mesh, meta, visual, uniforms: primario.mat.uniforms,
    companions: companeros.map((c) => ({ meta: c.meta, mesh: c.mesh, group: c.sitio })),
    moons: lunas.map((m, i) => ({ meta: meta.lunas[i], mesh: m.cuerpo.mesh, group: m.cuerpo.frame, radio: m.r })),
    get listo() { return cuerpos.every((b) => b.mapas.actual); },
    update, preparar, leerAlturas, encuadre,
    setLightDirection: (d) => { luz.copy(d).normalize(); }, setSunPosition: (p) => { sol = p ? p.clone() : null; }, setLightColor: (c) => { color.set(c); },
    lightDirection: luz, lightColor: color, dispose,
  };
}

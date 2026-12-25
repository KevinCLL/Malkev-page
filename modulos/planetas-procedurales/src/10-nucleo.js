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

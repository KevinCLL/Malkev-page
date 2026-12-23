// mundos-exoticos.js · Mundos exóticos y fantasiosos de La Malkevnia
// Módulo ES. Depende solo de 'three' (probado con three@0.160.0 vía importmap).
// Misma API que modulos/planetas-procedurales/planetas.js:
//   planetSpec(seed, opts?)        -> { meta, visual }   datos puros (sin GPU)
//   generatePlanet(seed, opts?)    -> { group, mesh, meta, update, setLightDirection, setSunPosition, dispose, lightDirection }
//   randomSeed(), normalizeSeed(s)
//   EXOTIC_TYPES                   -> catálogo { id: { id, nombre, familia, peso } }
//   PLANET_TYPES                   -> alias de EXOTIC_TYPES
//   pickExoticType(seed)           -> id del tipo que tocaría a esa semilla
// Todo es determinista: la misma semilla (y el mismo opts.tipo) da siempre el mismo mundo.

import * as THREE from 'three';
import { TIPOS } from './tipos/index.js';

/* ------------------------------------------------------------------ */
/*  Aleatoriedad determinista                                          */
/* ------------------------------------------------------------------ */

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
  rng.sign = () => (r() < 0.5 ? -1 : 1);
  rng.dir = () => { // vector unitario aleatorio
    const u = r() * 2 - 1, a = r() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    return [s * Math.cos(a), u, s * Math.sin(a)];
  };
  return rng;
}

export function normalizeSeed(seed) {
  const s = String(seed ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return s || 'malkevnia';
}
export function randomSeed() {
  let s = '';
  const chars = 'abcdefghijkmnpqrstuvwxyz23456789';
  const buf = new Uint32Array(7);
  if (globalThis.crypto?.getRandomValues) crypto.getRandomValues(buf);
  else for (let i = 0; i < buf.length; i++) buf[i] = Math.random() * 2 ** 32;
  for (const v of buf) s += chars[v % chars.length];
  return s;
}

const c01 = (x) => Math.min(1, Math.max(0, x));
// col: HSL en el espacio de trabajo lineal (sale más claro que en CSS). hsl: HSL como en CSS (sRGB), el que se ve en un selector de color.
const col = (h, s, l) => new THREE.Color().setHSL(((h % 1) + 1) % 1, c01(s), c01(l)).getHex();
const hsl = (h, s, l) => new THREE.Color().setHSL(((h % 1) + 1) % 1, c01(s), c01(l), THREE.SRGBColorSpace).getHex();

/* ------------------------------------------------------------------ */
/*  Catálogo                                                            */
/* ------------------------------------------------------------------ */

export const FAMILIAS = {
  mineral: 'Minerales y geológicos',
  vida: 'Mundos vivos',
  clima: 'Climas imposibles',
  cosmico: 'Rarezas cósmicas',
  artificial: 'Megaestructuras e imposibles',
  ludico: 'Mundos de juego y arte',
  extremo: 'Física imposible',
};

export const EXOTIC_TYPES = Object.fromEntries(TIPOS.map((t, i) => [t.id, {
  id: t.id, idx: i, nombre: t.nombre, familia: t.familia || 'cosmico', peso: t.peso ?? 10,
  zonas: t.zonas || ['habitable'], descripcionCorta: t.descripcionCorta || '',
}]));
export const PLANET_TYPES = EXOTIC_TYPES;
const BY_ID = Object.fromEntries(TIPOS.map(t => [t.id, t]));

export function pickExoticType(seedIn) {
  const rng = makeRng(normalizeSeed(seedIn), 'tipo');
  return rng.weighted(TIPOS.map(t => [t.id, t.peso ?? 10]));
}

/* ------------------------------------------------------------------ */
/*  Nombres y lore                                                      */
/* ------------------------------------------------------------------ */

const ONSETS = ['k', 'v', 'th', 'z', 's', 'm', 'n', 'l', 'r', 'd', 't', 'g', 'br', 'kr', 'dr', 'x', 'y', 'f', 'h', 'qu', 'sh', 'c', 'b', 'p', 'tr', 'vr', 'ss', 'ph', 'zh', 'ç'];
const VOWELS = ['a', 'e', 'i', 'o', 'u', 'a', 'e', 'o', 'ae', 'ia', 'io', 'ei', 'au', 'y', 'ü', 'oa'];
const CODAS = ['', '', '', '', 'n', 'r', 's', 'l', 'th', 'x', 'm', 'nd', 'rn', 'sk', 'z', 'ith', 'el'];
const ROMAN = ['II', 'III', 'IV', 'V', 'VI', 'VII', 'IX', 'XI', 'XIII'];

function makeWord(rng, minSyl = 2, maxSyl = 3) {
  let w = '';
  for (let intento = 0; intento < 6; intento++) {
    const n = rng.int(minSyl, maxSyl);
    w = '';
    for (let i = 0; i < n; i++) {
      const onset = i === 0 ? (rng.chance(0.85) ? rng.pick(ONSETS) : '') : rng.pick(ONSETS.filter(o => o !== 'ç'));
      const coda = i === n - 1 ? rng.pick(CODAS) : (rng.chance(0.3) ? rng.pick(['n', 'r', 'l', 's']) : '');
      w += onset + rng.pick(VOWELS) + coda;
    }
    w = w.replace(/(.)\1\1+/g, '$1$1').replace(/^ç/, 's');
    // nombres cortos y pronunciables: fuera los larguísimos y los grupos de 4 consonantes
    if (w.length <= 9 && !/[^aeiouyü]{4}/.test(w) && !/[aeiouyü]{4}/.test(w)) break;
  }
  return w.charAt(0).toUpperCase() + w.slice(1);
}
function makePlanetName(rng, epitetos) {
  const base = makeWord(rng, 2, 3);
  const suf = rng.weighted([['', 34], ['roman', 14], [' Prime', 6], [' Menor', 5], [' Mayor', 5], ['guion', 9], ['epiteto', 27]]);
  if (suf === 'roman') return `${base} ${rng.pick(ROMAN)}`;
  if (suf === 'guion') return `${base}-${makeWord(rng, 1, 1)}`;
  if (suf === 'epiteto' && epitetos?.length) return `${base} ${rng.pick(epitetos)}`;
  return base + (suf === 'epiteto' ? '' : suf);
}

const SONDAS = ['Lirio', 'Paciencia', 'Farolillo', 'Vigía-3', 'Marea Lenta', 'Cometa Azul', 'Grulla', 'Errante', 'Nana', 'Polilla', 'Sextante'];
const ORIGEN = [
  'Catalogado por primera vez en el ciclo {ciclo} por la sonda {sonda}, que tardó tres días en creerse sus propias lecturas.',
  'Las cartas estelares de La Malkevnia lo marcan con un círculo doble y una nota a lápiz: «esto no debería existir».',
  'Apareció en el radar un martes cualquiera, y el ordenador de a bordo pidió permiso para mirarlo un rato más.',
  'Nadie sabe quién le puso nombre; el ordenador de a bordo se niega a cambiarlo y se pone nervioso si insistes.',
  'Su señal llegó antes que su luz: un pulso suave cada {pulso} segundos, como un corazón dormido.',
  'Figura en un mapa antiguo encontrado dentro de una caja de juego de segunda mano, entre las instrucciones y una ficha perdida.',
  'Los astrónomos de tres civilizaciones distintas lo descubrieron el mismo día, y ninguna se puso de acuerdo en el nombre.',
  'La sonda {sonda} pasó a su lado y volvió con la memoria llena de fotos y una sola palabra en el registro: «guau».',
];
const LEYENDAS = [
  'Se dice que, al pasar cerca, la radio de la nave capta una canción de cuna en un idioma desconocido.',
  'Un faro abandonado en {lugar} sigue emitiendo tres notas y un silencio.',
  'Los viejos registros hablan de una biblioteca enterrada en {lugar}, con libros que se leen solos.',
  'Hay quien jura haber visto una sala de recreativas encendida en {lugar}, sin nadie dentro y con récords recientes.',
  'Cuenta la bitácora que alguien dejó aquí una partida a medias, y que la ficha sigue en la casilla.',
  'Las lecturas muestran estructuras geométricas en {lugar}; el ordenador las clasifica como «probablemente nada (seguramente algo)».',
  'Aquí se proyectó una película al aire libre hace siglos; la pantalla aún sigue en pie en {lugar}.',
  'Nadie ha aterrizado todavía. Quizá sea mejor así.',
  'Los gatos de la tripulación se sientan frente a la ventana cada vez que pasamos cerca, y no se mueven hasta que se pierde de vista.',
  'En {lugar} hay una puerta sin pared. Nadie se ha atrevido a llamar.',
  'Dicen que si miras {lugar} durante mucho tiempo, {lugar} también te mira a ti, con cariño.',
];
const CONSEJOS = [
  'Recomendación del capitán: bajar despacio y con música.',
  'Recomendación del capitán: mirar el amanecer desde órbita al menos una vez.',
  'Recomendación del capitán: no tocar nada que brille. Ni nada que cante.',
  'Recomendación del capitán: traer termo, manta y una libreta.',
  'Recomendación del capitán: apuntar las coordenadas y volver otro día, con más tiempo.',
  'Recomendación del capitán: ideal para una partida larga en la sala de juegos mientras orbitamos.',
];
function fill(tpl, vars) { return tpl.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? ''); }

/* ------------------------------------------------------------------ */
/*  Civilización y gravedad                                             */
/* ------------------------------------------------------------------ */

export const CIVILIZACIONES = [
  { nivel: 0, nombre: 'Ninguna', desc: 'Ni rastro de vida inteligente.' },
  { nivel: 1, nombre: 'Ruinas', desc: 'Restos de una civilización que se fue (o que se esconde).' },
  { nivel: 2, nombre: 'Incipiente', desc: 'Hogueras, aldeas y caminos; aún miran al cielo con curiosidad.' },
  { nivel: 3, nombre: 'Planetaria', desc: 'Ciudades que se ven de noche desde la órbita.' },
  { nivel: 4, nombre: 'Orbital', desc: 'Estaciones, satélites y tráfico constante alrededor del planeta.' },
  { nivel: 5, nombre: 'Ascendida', desc: 'Megaestructuras que nadie sabe para qué sirven.' },
];
const ANOMALIAS_GRAV = [
  'Gravedad estable y aburrida, gracias a los dioses.',
  'Zonas de gravedad invertida sobre {lugar}: la lluvia cae hacia arriba.',
  'Bolsas de microgravedad que se desplazan con las mareas; las piedras flotan a ratos.',
  'La gravedad oscila un 8 % cada pocas horas: el planeta "respira".',
  'Un pozo gravitatorio anómalo en {lugar} curva la luz de las estrellas.',
  'Gravedad más fuerte en los polos que en el ecuador, mucho más de lo que dicta la física.',
  'Corredores gravitatorios que unen la superficie con sus lunas; algo los usa.',
];

/* ------------------------------------------------------------------ */
/*  Especificación pura                                                 */
/* ------------------------------------------------------------------ */

/* ------------------------------------------------------------------ */
/*  Superficie: normalización al vocabulario del módulo de superficies  */
/* ------------------------------------------------------------------ */

// Los tipos describen su superficie con palabras libres ('setas gigantes', 'prismas hexagonales'…).
// modulos/superficies reconoce un vocabulario fijo: aquí se traduce cada lista a ese vocabulario y
// las frases originales se guardan en superficie.detalle para textos y fichas.
const VOCAB_SUPERFICIE = {
  flora: {
    arboles: ['arbol', 'tronco', 'sauce', 'cerezo', 'bonsai', 'baobab', 'secuoya', 'copa'], bosque: ['bosque', 'selva', 'jungla', 'arboleda'],
    hongos: ['hongo', 'micelio', 'moho'], setas: ['seta', 'champi', 'sombrero'], cristales: ['cristal', 'cuarzo', 'geoda', 'amatista', 'prisma', 'gema'],
    hierba: ['hierba', 'cesped', 'pasto'], pradera: ['pradera', 'prado'], cactus: ['cactus', 'cacto'], coral: ['coral', 'arrecife', 'anemona', 'esponja'],
    helechos: ['helecho'], juncos: ['junco', 'cana', 'carrizo'], tubos: ['tubo', 'chimenea'], globos: ['globo', 'vejiga'], bulbos: ['bulbo'],
    arbustos: ['arbusto', 'matorral', 'zarza'], flores: ['flor', 'petalo', 'loto', 'orquidea', 'floracion'], manglar: ['manglar', 'mangle'],
    coniferas: ['conifera', 'pino', 'abeto'], palmeras: ['palmera'], liquenes: ['liquen', 'musgo'],
    zarcillos: ['zarcillo', 'enredadera', 'liana', 'raiz', 'raices', 'filamento', 'hilo', 'seda'], ninguna: ['ninguna', 'nada'],
  },
  rocas: {
    rocas: ['roca', 'pena', 'piedra', 'risco'], cantos: ['canto', 'guijarro', 'grava'], bloques: ['bloque', 'cubo', 'voxel', 'losa', 'placa', 'panel'],
    monolitos: ['monolito', 'menhir'], agujas: ['aguja', 'espina', 'pua', 'estalagmita', 'estalactita', 'pico'], pinaculos: ['pinaculo'],
    cristales: ['cristal', 'prisma', 'geoda', 'cuarzo', 'gema', 'diamante', 'faceta', 'vidrio'], columnas: ['columna', 'hexagon', 'basalto', 'pilar'],
    arcos: ['arco'], ruinas: ['ruina', 'resto', 'escombro', 'fragmento'], torres: ['torre', 'rascacielos', 'edificio', 'ciudad', 'faro', 'ascensor'],
    cupulas: ['cupula', 'domo'], antenas: ['antena', 'mastil', 'repetidor'], obeliscos: ['obelisco'],
    estatuas: ['estatua', 'escultura', 'ficha', 'peon', 'pieza', 'dado'], fosiles: ['fosil', 'hueso', 'esqueleto'],
  },
  particulas: {
    nieve: ['nieve', 'escarcha', 'copo'], ceniza: ['ceniza', 'hollin'], esporas: ['espora'], polen: ['polen', 'semilla', 'vilano'], polvo: ['polvo'],
    arena: ['arena'], lluvia: ['lluvia', 'gota', 'rocio', 'llovizna'], chispas: ['chispa', 'destello', 'purpurina', 'diamante', 'brillo', 'centella', 'estrella'],
    brasas: ['brasa', 'ascua', 'pavesa'], burbujas: ['burbuja', 'pompa'], luciernagas: ['luciernaga', 'farolillo', 'luz flotante'],
    hojas: ['hoja', 'petalo', 'papel', 'confeti', 'grulla'],
  },
  clima: {
    viento: ['viento', 'brisa', 'vendaval', 'rafaga'], tormenta: ['tormenta', 'huracan', 'ciclon', 'tifon', 'vortice'], rayos: ['rayo', 'relampago', 'electric'],
    niebla: ['niebla', 'bruma', 'neblina', 'vapor'], auroras: ['aurora'], calima: ['calima'], ventisca: ['ventisca', 'nevada'], lluvia: ['lluvia', 'diluvio', 'llovizna', 'monzon'],
  },
  fauna: {
    pastadores: ['pastador', 'rebano', 'herbivoro', 'manada'], reptantes: ['reptante', 'reptil', 'gusano', 'oruga', 'babosa', 'insecto', 'cangrejo'],
    voladores: ['volador', 'ave', 'pajaro', 'mariposa', 'polilla', 'murcielago', 'grulla'], bandadas: ['bandada', 'enjambre', 'banco'],
    flotantes: ['flotante', 'globo', 'aerostat', 'dirigible'], medusas: ['medusa'], gigantes: ['gigante', 'coloso', 'leviatan', 'titan'],
    marinos: ['marino', 'pez', 'peces', 'ballena', 'pulpo', 'cetaceo'], ninguna: ['ninguna', 'nada'],
  },
};
const sinTildes = (t) => String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function aVocabulario(lista, vocab) {
  const out = [];
  for (const entrada of lista || []) {
    const e = sinTildes(entrada);
    for (const [canon, raices] of Object.entries(vocab)) {
      if (out.includes(canon)) continue;
      if (e === canon || raices.some(r => e.includes(r))) out.push(canon);
    }
  }
  return out;
}
function normalizarSuperficie(S0, meta, T, rng) {
  const S = { ...(S0 || {}) };
  const detalle = {};
  // valores por defecto razonables si el tipo no da algo
  S.caminable = S.caminable !== false;
  if (!S.caminable && !S.plataforma) S.plataforma = 'plataforma flotante';
  S.suelo = S.suelo || 'roca';
  if (!Array.isArray(S.paleta) || S.paleta.length < 2) S.paleta = [0x2a2438, 0x4d4466, 0x7d73a0, 0xb9b0d8];
  S.rugosidad = Math.max(0, Math.min(1, S.rugosidad ?? 0.5));
  S.relieve = Math.max(0, Math.min(1, S.relieve ?? 0.5));
  S.biomas = S.biomas || [];
  S.liquido = S.liquido ?? null;
  S.cielo = { dia: 0x6a5a9a, horizonte: 0xb8a8e0, noche: 0x07060d, estrellasDeDia: false, ...(S.cielo || {}) };
  S.niebla = { color: S.cielo.horizonte, densidad: 0.2, ...(S.niebla || {}) };
  S.luzAmbiente = S.luzAmbiente ?? 0x3a3450;
  S.emisivo = S.emisivo ?? null;
  for (const k of ['flora', 'rocas', 'particulas', 'clima', 'fauna']) {
    const orig = Array.isArray(S[k]) ? S[k].slice() : [];
    detalle[k] = orig;
    let canon = aVocabulario(orig, VOCAB_SUPERFICIE[k]);
    if ((k === 'flora' || k === 'fauna') && canon.length > 1) canon = canon.filter(c => c !== 'ninguna');
    S[k] = canon;
  }
  // vida (densidad de criaturas 0..1) y fauna, si el tipo no los da
  if (!Number.isFinite(S.vida)) {
    const base = meta.habitabilidad / 100 * 0.6 + (T.familia === 'vida' ? 0.35 : 0);
    S.vida = +Math.max(0, Math.min(1, base + rng.range(-0.08, 0.08))).toFixed(2);
  }
  S.vida = Math.max(0, Math.min(1, S.vida));
  if (!S.fauna.length) {
    if (S.vida < 0.08) S.fauna = ['ninguna'];
    else {
      const f = [];
      if (S.liquido && /agua|mar|oce/.test(sinTildes(S.liquido.tipo || ''))) f.push('marinos');
      f.push(rng.pick(['voladores', 'reptantes', 'pastadores', 'flotantes']));
      if (S.vida > 0.5) f.push(rng.pick(['bandadas', 'gigantes', 'medusas']));
      S.fauna = [...new Set(f)];
    }
  }
  if (!S.flora.length) S.flora = ['ninguna'];
  S.detalle = detalle;
  return S;
}

const LUNA_TIPOS = {
  rocosa:   { nombre: 'Luna rocosa',     peso: 8 },
  helada:   { nombre: 'Luna helada',     peso: 5 },
  volcanica:{ nombre: 'Luna volcánica',  peso: 2 },
  cristal:  { nombre: 'Luna de cristal', peso: 2 },
  exotica:  { nombre: 'Luna violeta',    peso: 2 },
  metalica: { nombre: 'Luna artificial', peso: 1 },
  oceano:   { nombre: 'Luna oceánica',   peso: 1 },
};

/**
 * @param {string} seedIn
 * @param {{tipo?: string, temperatura?: number, lunas?: number, acopladoMarea?: boolean, contexto?: any, civilizacion?: number|{nivel:number}}} [opts]
 *   tipo: fuerza un tipo concreto (id de EXOTIC_TYPES). El resto lo usa un generador de sistemas
 *   (p. ej. planetas.js v2) para imponer datos que dependen de la estrella y la órbita.
 */
export function planetSpec(seedIn, opts = {}) {
  const seed = normalizeSeed(seedIn);
  const tipoId = opts.tipo && BY_ID[opts.tipo] ? opts.tipo : pickExoticType(seed);
  const T = BY_ID[tipoId];
  const rng = makeRng(seed, 'meta:' + tipoId);

  const nombre = makePlanetName(rng, T.epitetos);
  const designacion = `MKX-${rng.int(1000, 9999)}${rng.pick(['b', 'c', 'd', 'e', 'f', 'g', 'ω', 'Δ'])}`;
  const sector = `${makeWord(rng, 2, 2)}-${rng.int(1, 40)}`;
  const base = {
    seed, nombre, tipo: tipoId, makeWord: (a, b) => makeWord(rng, a, b), col, hsl,
    temperatura: Number.isFinite(opts.temperatura) ? opts.temperatura : null, // pista opcional para la paleta
  };

  // El tipo decide sus datos y su aspecto (con su propio rng, aislado del resto)
  const ts = T.spec(makeRng(seed, 'tipo:' + tipoId), base) || {};
  const tm = ts.meta || {}; const visual = ts.visual || {};

  const radioKm = Math.round(tm.radioKm ?? rng.range(...(T.radioKm || [2000, 12000])));
  const gravedad = +(tm.gravedad ?? (radioKm / 6371) * rng.range(0.6, 1.3)).toFixed(2);
  const tempTipo = Math.round(tm.temperatura ?? rng.range(-120, 120));
  const temperatura = Number.isFinite(opts.temperatura) ? Math.round(opts.temperatura) : tempTipo;
  const duracionDia = +(tm.duracionDia ?? rng.range(6, 90)).toFixed(1);
  const habitabilidad = Math.max(0, Math.min(99, Math.round(tm.habitabilidad ?? rng.range(0, 40))));
  const atmosfera = tm.atmosfera ?? 'desconocida';
  const estado = rng.pick(['Sin explorar', 'Sin explorar', 'Observado desde órbita', 'Sondeado', 'Visitado una vez', 'En cuarentena poética']);
  const lugares = tm.lugares?.length ? tm.lugares : ['el ecuador', 'el polo norte', 'la cara oculta'];

  // Civilización: el tipo da pesos [n0..n5]; si no, valores por defecto. opts.civilizacion manda.
  const civW = tm.civilizacion ?? T.civilizacion ?? [50, 20, 10, 10, 6, 4];
  let civNivel = typeof civW === 'number' ? civW : rng.weighted(civW.map((w, i) => [i, w]));
  const civOpt = opts.civilizacion;
  if (Number.isFinite(civOpt)) civNivel = civOpt;
  else if (civOpt && Number.isFinite(civOpt.nivel)) civNivel = civOpt.nivel;
  civNivel = Math.max(0, Math.min(5, Math.round(civNivel)));
  const civ = CIVILIZACIONES[civNivel];
  let civilizacion = { nivel: civ.nivel, nombre: civ.nombre, descripcion: tm.civDescripcion?.[civNivel] ?? civ.desc };
  if (civOpt && typeof civOpt === 'object') civilizacion = { ...civilizacion, ...civOpt, nivel: civNivel };
  // Los tipos pintan sus propias luces de superficie (modulos/civilizaciones se salta su capa de superficie)
  civilizacion.superficiePropia = T.civSuperficiePropia !== false;

  const vars = { ciclo: rng.int(212, 989), sonda: rng.pick(SONDAS), pulso: rng.int(3, 41), lugar: rng.pick(lugares), nombre };
  const anomaliaGravitatoria = fill(rng.weighted(ANOMALIAS_GRAV.map((a, i) => [a, i === 0 ? 4 : 1])), vars);

  // Lunas (cantidad variable; el tipo puede fijar un rango; opts.lunas manda)
  const [lmin, lmax] = tm.lunas ?? T.lunas ?? [0, 4];
  const nLunasRng = Math.round(lmin + (lmax - lmin) * Math.pow(rng(), 1.6));
  const nLunas = Number.isFinite(opts.lunas) ? Math.max(0, Math.min(24, Math.round(opts.lunas))) : nLunasRng;
  const acopladoMarea = typeof opts.acopladoMarea === 'boolean' ? opts.acopladoMarea : !!(tm.acopladoMarea ?? T.acopladoMarea);

  const lore = [fill(rng.pick(ORIGEN), vars)];
  const descr = tm.descripcion?.length ? tm.descripcion : [`Un ${T.nombre.toLowerCase()} de los que no salen en los libros.`];
  lore.push(fill(rng.pick(descr), vars));
  if (civNivel >= 1 && tm.civFrases?.length) lore.push(fill(rng.pick(tm.civFrases), vars));
  else if (civNivel >= 1) lore.push(civilizacion.descripcion);
  lore.push(fill(rng.pick(tm.leyendas?.length && rng.chance(0.6) ? tm.leyendas : LEYENDAS), vars));
  if (rng.chance(0.55)) lore.push(rng.pick(CONSEJOS));

  const meta = {
    seed, nombre, designacion, sector, tipo: tipoId, tipoNombre: T.nombre, familia: T.familia || 'exótico', exotico: true,
    radioKm, gravedad, temperatura, duracionDia: acopladoMarea ? null : duracionDia, atmosfera, habitabilidad, estado,
    civilizacion, anomaliaGravitatoria, acopladoMarea,
    lunas: [], anillos: false, lore: lore.join(' '), loreFrases: lore,
    extras: tm.extras || {},
  };
  meta.superficie = normalizarSuperficie(tm.superficie, meta, T, makeRng(seed, 'superficie:' + tipoId));
  if (opts.contexto !== undefined) meta.contexto = opts.contexto;

  // Visual común
  const vrng = makeRng(seed, 'visual-core');
  visual.tilt = visual.tilt ?? vrng.range(-0.45, 0.45);
  visual.spin = visual.spin ?? vrng.range(0.03, 0.12);
  visual.acopladoMarea = acopladoMarea;
  if (acopladoMarea) visual.tilt *= 0.25;
  if (visual.atmo === undefined) visual.atmo = { color: col(vrng.range(0.6, 0.85), 0.6, 0.65), strength: 0.6 };
  visual.civ = civNivel;
  // Con una capa de civilización externa (modulos/civilizaciones), sin satélites ni anillo habitado del núcleo
  if (civOpt && typeof civOpt === 'object' && civOpt.capaExterna === true) visual.noOrbitalCiv = true;
  visual.civColor = visual.civColor ?? col(vrng.pick([0.12, 0.5, 0.8, 0.95]), 0.9, 0.65);

  // Anillos: el tipo pone visual.rings = true | false | número (probabilidad) | objeto
  let rings = visual.rings ?? 0.15;
  if (typeof rings === 'number') rings = vrng.chance(rings);
  if (rings === true) {
    const rh = visual.ringHue ?? (vrng.chance(0.4) ? vrng.range(0.7, 0.9) : vrng.range(0.0, 0.6));
    rings = {
      inner: vrng.range(1.3, 1.7), outer: vrng.range(1.9, 2.8), opacity: vrng.range(0.5, 0.9),
      colorA: col(rh, vrng.range(0.2, 0.6), vrng.range(0.55, 0.78)), colorB: col(rh + vrng.range(-0.1, 0.1), vrng.range(0.1, 0.4), vrng.range(0.28, 0.45)),
      freq: vrng.range(30, 90), tilt: vrng.range(-0.2, 0.2), g: [vrng(), vrng(), vrng(), vrng(), vrng(), vrng()],
      glow: vrng.chance(0.25) ? 1 : 0,
    };
    if (vrng.chance(0.2)) rings.second = { inner: rings.outer + 0.15, outer: rings.outer + vrng.range(0.4, 0.9) };
  }
  visual.rings = rings || null;
  meta.anillos = !!visual.rings;

  // Lunas visuales
  const extent = visual.extent ?? 1; // radio visual máximo del cuerpo (fragmentos, discos…)
  let dist = Math.max(visual.rings ? (visual.rings.second?.outer ?? visual.rings.outer) + 0.4 : 1.8, extent + 0.6);
  visual.moons = [];
  const tiposLuna = Object.entries(T.lunaPesos || {}).length ? Object.entries(T.lunaPesos) : Object.entries(LUNA_TIPOS).map(([k, v]) => [k, v.peso]);
  for (let i = 0; i < nLunas; i++) {
    const lt = rng.weighted(tiposLuna);
    const r = rng.range(0.05, nLunas > 6 ? 0.12 : 0.2);
    const ln = rng.chance(0.5) ? makeWord(rng, 2, 2) : `${nombre.split(' ')[0]} ${String.fromCharCode(98 + (i % 24))}`;
    dist += vrng.range(0.35, nLunas > 6 ? 0.6 : 1.0) + r * 2;
    const periodo = +(Math.pow(dist, 1.5) * vrng.range(5, 8)).toFixed(1);
    const mh = vrng();
    visual.moons.push({
      nombre: ln, tipo: lt, radio: r, distancia: +dist.toFixed(2), periodo,
      inclinacion: vrng.range(-0.4, 0.4) * (vrng.chance(0.1) ? 3 : 1), fase: vrng.range(0, Math.PI * 2),
      retro: vrng.chance(0.12), hue: mh, seedOffset: [vrng.range(-50, 50), vrng.range(-50, 50), vrng.range(-50, 50)],
    });
    meta.lunas.push({ nombre: ln, tipo: lt, tipoNombre: (LUNA_TIPOS[lt] || { nombre: 'Luna' }).nombre, radioKm: Math.round(radioKm * r), periodoDias: +(periodo * 1.7).toFixed(1) });
  }
  visual.tipoId = tipoId;
  return { meta, visual };
}

/* ------------------------------------------------------------------ */
/*  GLSL compartido                                                     */
/* ------------------------------------------------------------------ */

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
float ridged(vec3 p,int oct){
  float a=0.5,s=0.0,n=0.0;
  for(int i=0;i<8;i++){
    if(i>=oct)break;
    float r=1.0-abs(snoise(p));s+=a*r*r;n+=a;p=p*2.07+vec3(3.1,1.3,7.7);a*=0.5;
  }
  return s/n;
}
vec3 hash33(vec3 p){
  p=vec3(dot(p,vec3(127.1,311.7,74.7)),dot(p,vec3(269.5,183.3,246.1)),dot(p,vec3(113.5,271.9,124.6)));
  return fract(sin(p)*43758.5453123);
}
float hash13(vec3 p){p=fract(p*0.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
// Voronoi 3D: x = distancia al punto más cercano, y = al segundo, z = id del celda
vec3 voronoi(vec3 p){
  vec3 b=floor(p),f=fract(p);float d1=8.0,d2=8.0;float id=0.0;
  for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec3 g=vec3(float(i),float(j),float(k));vec3 o=hash33(b+g);vec3 r=g+o-f;float d=dot(r,r);
    if(d<d1){d2=d1;d1=d;id=hash13(b+g);}else if(d<d2){d2=d;}
  }
  return vec3(sqrt(d1),sqrt(d2),id);
}
vec3 hsv2rgb(vec3 c){vec3 p=abs(fract(c.xxx+vec3(0.0,2.0/3.0,1.0/3.0))*6.0-3.0);return c.z*mix(vec3(1.0),clamp(p-1.0,0.0,1.0),c.y);}
`;

// Vértice estándar para superficies esféricas: vObj (dirección en objeto), vNormalV, vViewPos, vWorldPos, vWorldN
export const SPHERE_VERT = /* glsl */`
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
void main(){
  vObj=position;
  vNormalV=normalize(normalMatrix*normal);
  vWorldN=normalize(mat3(modelMatrix)*normal);
  vec4 w=modelMatrix*vec4(position,1.0);vWorldPos=w.xyz;
  vec4 mv=viewMatrix*w;vViewPos=mv.xyz;
  gl_Position=projectionMatrix*mv;
}`;

// Iluminación común. Convención: uLightDir = dirección HACIA el sol en coordenadas de MUNDO;
// uLightColor = color de la estrella (blanco por defecto; multiplica toda la luz directa).
export const LIGHT_GLSL = /* glsl */`
float lambertTerm(vec3 Nw,vec3 Lw){float d=dot(normalize(Nw),normalize(Lw));return max(d,0.0);}
float nightTerm(vec3 Nw,vec3 Lw){return 1.0-smoothstep(-0.12,0.12,dot(normalize(Nw),normalize(Lw)));}
float fresnelTerm(vec3 Nw,vec3 Vw,float p){return pow(1.0-max(dot(normalize(Nw),normalize(Vw)),0.0),p);}
`;

// Utilidades opcionales (no necesitan nada antes). Nombres con prefijo mx para no chocar con los de cada tipo.
export const UTIL_GLSL = /* glsl */`
// Normal perturbada por una altura escalar, sin tangentes. N y Pw en mundo; h = altura (≈ radios); k = fuerza.
vec3 mxRelieve(vec3 N,vec3 Pw,float h,float k){
  vec3 dx=dFdx(Pw),dy=dFdy(Pw);vec3 r1=cross(dy,N),r2=cross(N,dx);float det=dot(dx,r1);
  vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(det)*N-k*g);
}
// Línea suavizada: d = distancia (con signo o no) al centro; nunca más fina que un píxel, y se apaga de lejos en vez de parpadear.
float mxLinea(float d,float ancho){float w=max(fwidth(d),1e-6);float a=max(ancho,w*0.75);return smoothstep(a+w,a-w*0.5,abs(d))*min(1.0,1.2*ancho/a);}
// 1 → 0 cuando un detalle de frecuencia f sobre la esfera unidad (p) baja del tamaño del píxel. Multiplica por esto el detalle fino.
float mxDetalle(vec3 p,float f){return 1.0-smoothstep(0.35,0.9,length(fwidth(p))*f);}
`;

// Luces de civilización (requiere NOISE_GLSL antes). n: dirección unitaria en espacio objeto;
// level: nivel de civilización 0..5 (visual.civ); seed: desplazamiento. Devuelve intensidad ~0..1.5.
// Uso típico: lit += uCivColor * civLights(n, uCiv, uSeedOffset) * landMask * nightTerm(N, L);
export const CITY_GLSL = /* glsl */`
float civLights(vec3 n,float level,vec3 seed){
  if(level<0.5)return 0.0;
  vec3 p=n*6.0+seed;
  float regions=smoothstep(0.35,0.65,snoise(p*0.5)*0.5+0.5);
  if(level<1.5){vec3 v=voronoi(n*42.0+seed);return smoothstep(0.09,0.0,v.x)*step(0.9,v.z)*0.4;}
  if(level<2.5){vec3 v=voronoi(n*60.0+seed);return smoothstep(0.12,0.0,v.x)*step(0.72,v.z)*regions*0.7;}
  float cn=snoise(p*1.3)*0.5+0.5;
  float cn2=snoise(p*7.0)*0.5+0.5;
  float city=smoothstep(0.5,0.72,cn)*smoothstep(0.4,0.75,cn2);
  vec3 v=voronoi(n*26.0+seed);
  float roads=smoothstep(0.04,0.0,v.y-v.x)*smoothstep(0.35,0.6,cn);
  float k=city+roads*0.45;
  if(level>3.5)k=k*1.35+smoothstep(0.025,0.0,v.y-v.x)*0.2;
  return k;
}
`;

// Atmósfera volumétrica: se integra la densidad a lo largo del rayo de visión en espacio local
// (planeta = esfera de radio 1), con cuerpo delante del disco, halo en el limbo, terminador cálido y
// dispersión hacia delante cuando la estrella queda detrás. Se dibuja sumando luz.
const ATMO_VERT = /* glsl */`
uniform vec3 uLightDir;varying vec3 vP;varying vec3 vCam;varying vec3 vL;
void main(){
  mat4 inv=inverse(modelMatrix);
  vP=position;vCam=(inv*vec4(cameraPosition,1.0)).xyz;vL=normalize((inv*vec4(uLightDir,0.0)).xyz);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
}`;
const ATMO_FRAG = /* glsl */`
uniform vec3 uAtmoColor;uniform vec3 uAtmoWarm;uniform float uAtmoStrength;uniform vec3 uLightColor;uniform float uShell;uniform float uNightGlow;
varying vec3 vP;varying vec3 vCam;varying vec3 vL;
vec2 esfera(vec3 o,vec3 d,float r){float b=dot(o,d);float c=dot(o,o)-r*r;float h=b*b-c;if(h<0.0)return vec2(1.0,-1.0);h=sqrt(h);return vec2(-b-h,-b+h);}
void main(){
  vec3 rd=normalize(vP-vCam);vec3 L=normalize(vL);
  vec2 a=esfera(vCam,rd,uShell);if(a.y<=0.0)discard;
  vec2 g=esfera(vCam,rd,0.998);
  float t0=max(a.x,0.0);float t1=(g.y>g.x&&g.x>0.0)?g.x:a.y;
  float H=(uShell-1.0)*0.2;float ds=(t1-t0)/float(PASOS);
  float cosT=dot(rd,L);
  float fase=0.75*(1.0+cosT*cosT)*0.72+pow(max(cosT,0.0),10.0)*1.6;
  vec3 suma=vec3(0.0);
  for(int i=0;i<PASOS;i++){
    vec3 p=vCam+rd*(t0+(float(i)+0.5)*ds);float r=length(p);
    float d=exp(-max(r-1.0,0.0)/H);float mu=dot(p/r,L);
    float luz=smoothstep(-0.22,0.28,mu);
    vec3 c=mix(uAtmoWarm,uAtmoColor,smoothstep(-0.08,0.34,mu));
    suma+=d*(c*uLightColor*luz*fase+uAtmoColor*uNightGlow*0.7);
  }
  suma*=ds/sqrt(6.2832*H);
  vec3 col=1.0-exp(-suma*uAtmoStrength*1.55);
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}`;

const RING_VERT = /* glsl */`
varying vec3 vLocal;varying vec3 vWorld;
void main(){
  vLocal=position;
  vec4 w=modelMatrix*vec4(position,1.0);vWorld=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const RING_FRAG = /* glsl */`
uniform float uInner;uniform float uOuter;uniform float uOpacity;uniform vec3 uColorA;uniform vec3 uColorB;uniform float uGlow;uniform float uTime;
uniform float uFreq;uniform float uG[6];uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uCenter;uniform float uRadius;uniform vec3 uNormalW;
varying vec3 vLocal;varying vec3 vWorld;
float h1(float x){return fract(sin(x*127.1)*43758.5453);}
float vn(float x){float i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);return mix(h1(i),h1(i+1.0),f);}
void main(){
  float r=length(vLocal.xy);
  float t=(r-uInner)/(uOuter-uInner);
  if(t<0.0||t>1.0)discard;
  float d=vn(t*uFreq+uG[0]*50.0)*0.6+vn(t*uFreq*3.1+uG[1]*50.0)*0.3+vn(t*uFreq*9.0)*0.1;
  float gaps=1.0;
  gaps*=1.0-0.85*smoothstep(0.012,0.0,abs(t-(0.25+uG[2]*0.5)));
  gaps*=1.0-0.7*smoothstep(0.02,0.0,abs(t-(0.15+uG[3]*0.7)));
  gaps*=1.0-0.5*smoothstep(0.008,0.0,abs(t-(0.1+uG[4]*0.8)));
  float edge=smoothstep(0.0,0.06,t)*smoothstep(1.0,0.9,t);
  float a=clamp(d*1.3-0.15,0.0,1.0)*gaps*edge*uOpacity;
  vec3 c=mix(uColorB,uColorA,smoothstep(0.2,0.8,vn(t*uFreq*0.35+uG[5]*30.0)));
  vec3 L=normalize(uLightDir);
  vec3 oc=vWorld-uCenter;
  float b=dot(oc,L);float cc=dot(oc,oc)-uRadius*uRadius;float disc=b*b-cc;
  float shadow=(disc>0.0&&b<0.0)?smoothstep(0.0,uRadius*uRadius*0.08,disc):0.0;
  float lit=0.35+0.65*abs(dot(normalize(uNormalW),L));
  c*=lit*(1.0-0.85*shadow)*uLightColor;
  if(uGlow>0.0){float ang=atan(vLocal.y,vLocal.x);c+=uColorA*0.6*pow(vn(t*uFreq*0.5+ang*3.0-uTime*0.3),3.0);}
  gl_FragColor=vec4(c,a);
  #include <colorspace_fragment>
}`;

const MOON_FRAG = /* glsl */`
uniform int uKind;uniform float uHue;uniform vec3 uSeedOffset;uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
${NOISE_GLSL}
void main(){
  vec3 n=normalize(vObj);vec3 p=n*2.2+uSeedOffset;
  float h=fbm(p,4)*0.5+0.5;
  vec3 v=voronoi(p*2.0);float crater=smoothstep(0.25,0.05,v.x)*0.25;
  vec3 c;vec3 emis=vec3(0.0);float spec=0.0;
  if(uKind==0){c=mix(vec3(0.22,0.2,0.21),vec3(0.62,0.58,0.56),h)-crater;}
  else if(uKind==1){c=mix(vec3(0.55,0.68,0.8),vec3(0.95,0.97,1.0),h);c=mix(c,vec3(0.35,0.5,0.7),pow(1.0-abs(snoise(p*3.0)),12.0));spec=0.4;}
  else if(uKind==2){c=mix(vec3(0.08,0.05,0.05),vec3(0.25,0.2,0.18),h);float r=pow(1.0-abs(snoise(p*2.5)),10.0);emis=vec3(1.0,0.35,0.05)*r*1.4*(0.8+0.2*sin(uTime+h*10.0));}
  else if(uKind==3){c=hsv2rgb(vec3(fract(uHue+v.z*0.15),0.45,0.75))*(0.6+0.6*smoothstep(0.0,0.6,v.y-v.x));spec=1.0;emis=hsv2rgb(vec3(uHue,0.6,0.5))*smoothstep(0.08,0.0,v.y-v.x)*0.6;}
  else if(uKind==4){c=hsv2rgb(vec3(0.72+uHue*0.15,0.45,0.25+0.45*h))-crater*0.6;emis=vec3(0.6,0.3,1.0)*pow(1.0-abs(snoise(p*4.0)),16.0)*0.6;}
  else if(uKind==5){vec3 a=abs(n);float panel=step(0.96,fract(n.x*8.0))+step(0.96,fract(n.y*8.0))+step(0.96,fract(n.z*8.0));c=vec3(0.45,0.47,0.52)*(0.8+0.2*hash13(floor(n*8.0)))-panel*0.15;spec=1.0;emis=vec3(0.4,0.9,1.0)*step(0.985,hash13(floor(n*24.0)))*(0.6+0.4*sin(uTime*3.0+n.x*20.0));emis+=vec3(0.5,0.8,1.0)*smoothstep(0.03,0.0,abs(n.y))*0.8;}
  else {c=h<0.55?mix(vec3(0.03,0.12,0.3),vec3(0.1,0.35,0.55),h/0.55):mix(vec3(0.3,0.45,0.3),vec3(0.8,0.8,0.75),(h-0.55)/0.45);spec=h<0.55?1.0:0.0;}
  vec3 N=normalize(vWorldN);vec3 L=normalize(uLightDir);vec3 V=normalize(cameraPosition-vWorldPos);
  float d=max(dot(N,L),0.0);
  vec3 lit=c*(d*1.1*uLightColor+0.02)+uLightColor*pow(max(dot(N,normalize(L+V)),0.0),40.0)*spec*0.4*step(0.0,dot(N,L));
  lit+=emis*(0.5+0.5*(1.0-d));
  gl_FragColor=vec4(lit,1.0);
  #include <colorspace_fragment>
}`;
const MOON_KIND = { rocosa: 0, helada: 1, volcanica: 2, cristal: 3, exotica: 4, metalica: 5, oceano: 6 };

// Civilización orbital: satélites parpadeantes
const SAT_VERT = /* glsl */`
attribute float aPhase;attribute float aSpeed;attribute vec3 aAxis;uniform float uTime;uniform float uSize;varying float vBlink;
vec3 rot(vec3 v,vec3 k,float a){return v*cos(a)+cross(k,v)*sin(a)+k*dot(k,v)*(1.0-cos(a));}
void main(){
  vec3 p=rot(position,normalize(aAxis),uTime*aSpeed);
  vBlink=0.45+0.55*step(0.5,fract(uTime*0.7+aPhase));
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  gl_PointSize=uSize*(30.0/-mv.z);
  gl_Position=projectionMatrix*mv;
}`;
const SAT_FRAG = /* glsl */`
uniform vec3 uColor;varying float vBlink;
void main(){vec2 d=gl_PointCoord-0.5;float a=smoothstep(0.5,0.0,length(d));gl_FragColor=vec4(uColor*vBlink*1.5,a);
#include <colorspace_fragment>
}`;
const HABRING_FRAG = /* glsl */`
uniform vec3 uColor;uniform float uTime;uniform vec3 uLightDir;uniform vec3 uLightColor;varying vec2 vUv;varying vec3 vWorldN;
float h(float x){return fract(sin(x*91.7)*4375.85);}
void main(){
  float seg=floor(vUv.x*180.0);float panel=step(0.08,fract(vUv.x*180.0));
  float lights=step(0.55,h(seg+floor(uTime*0.2)))*step(0.35,abs(vUv.y-0.5));
  vec3 base=vec3(0.32,0.33,0.38)*panel*(0.35+0.65*max(dot(normalize(vWorldN),normalize(uLightDir)),0.0)*uLightColor);
  gl_FragColor=vec4(base+uColor*lights*0.9,1.0);
  #include <colorspace_fragment>
}`;
const HABRING_VERT = /* glsl */`
varying vec2 vUv;varying vec3 vWorldN;
void main(){vUv=uv;vWorldN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;

/* ------------------------------------------------------------------ */
/*  Construcción                                                        */
/* ------------------------------------------------------------------ */

const DETAIL = { alta: { seg: 128, oct: 7, nivel: 'alta' }, media: { seg: 64, oct: 5, nivel: 'media' }, baja: { seg: 32, oct: 3, nivel: 'baja' } };

/**
 * Genera un mundo exótico completo.
 * @param {string|number} seed
 * @param {{radius?:number, detail?:'alta'|'media'|'baja', lightDirection?:THREE.Vector3, moons?:boolean, tipo?:string}} [opts]
 */
export function generatePlanet(seed, opts = {}) {
  const { meta, visual } = planetSpec(seed, opts);
  const T = BY_ID[meta.tipo];
  const detail = DETAIL[opts.detail] || DETAIL.alta;
  const radius = opts.radius ?? 1;
  const lightDir = (opts.lightDirection ? opts.lightDirection.clone() : new THREE.Vector3(1, 0.3, 0.3)).normalize();
  const disposables = [];
  const track = (o) => { if (o && o.dispose) disposables.push(o); return o; };
  const uTime = { value: 0 };
  const uLightDir = { value: lightDir };
  const lightColor = new THREE.Color(opts.lightColor ?? 0xffffff);
  const uLightColor = { value: lightColor };

  const group = new THREE.Group();
  group.name = `mundo:${meta.seed}`;
  group.scale.setScalar(radius);
  group.userData.meta = meta;

  const tilt = new THREE.Group();
  tilt.rotation.z = visual.tilt;
  group.add(tilt);
  const spinner = new THREE.Group(); // rota con el día del planeta
  spinner.rotation.y = makeRng(meta.seed, 'rot')() * Math.PI * 2;
  tilt.add(spinner);

  const ctx = {
    THREE, NOISE_GLSL, SPHERE_VERT, LIGHT_GLSL, CITY_GLSL, lightDir, lightColor, uTime, uLightDir, uLightColor, detail, track,
    UTIL_GLSL, rng: makeRng(meta.seed, 'build:' + meta.tipo), col, hsl, meta, radius, tilt, group,
  };
  const built = T.build(visual, ctx) || {};
  const root = built.root || new THREE.Group();
  if (built.fixed) tilt.add(built.fixed); // partes que no giran con el día (p. ej. sol interior, tormentas fijas)
  spinner.add(root);
  const mainMesh = built.mesh || root;
  mainMesh.name = mainMesh.name || 'superficie';

  // Atmósfera
  if (visual.atmo) {
    const shell = visual.atmo.shell ?? 1.12;
    const aGeo = track(new THREE.SphereGeometry(shell, Math.max(48, detail.seg / 1.4), Math.max(24, detail.seg / 2.8)));
    const cAtmo = new THREE.Color(visual.atmo.color);
    // color del terminador: el del tipo o el mismo tono llevado hacia el atardecer
    const cWarm = visual.atmo.warm !== undefined ? new THREE.Color(visual.atmo.warm) : cAtmo.clone().lerp(new THREE.Color(1.0, 0.42, 0.22), 0.55);
    const aMat = track(new THREE.ShaderMaterial({
      vertexShader: ATMO_VERT, fragmentShader: ATMO_FRAG, side: THREE.FrontSide, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, defines: { PASOS: { alta: 10, media: 7, baja: 4 }[detail.nivel] },
      uniforms: {
        uAtmoColor: { value: cAtmo }, uAtmoWarm: { value: cWarm }, uAtmoStrength: { value: visual.atmo.strength ?? 0.6 },
        uLightDir, uLightColor, uShell: { value: shell }, uNightGlow: { value: visual.atmo.nightGlow ?? 0 },
      },
    }));
    const atmo = new THREE.Mesh(aGeo, aMat);
    atmo.name = 'atmosfera';
    atmo.renderOrder = 3;
    // con la cámara dentro de la capa se pintan las caras interiores (cielo) en vez de las exteriores
    const camL = new THREE.Vector3();
    atmo.onBeforeRender = (_r, _s, camera) => {
      atmo.worldToLocal(camL.setFromMatrixPosition(camera.matrixWorld));
      aMat.side = camL.length() < shell * 1.001 ? THREE.BackSide : THREE.FrontSide;
    };
    tilt.add(atmo);
  }

  // Anillos
  const ringMats = [];
  const ringMeshes = [];
  if (visual.rings) {
    const R = visual.rings;
    const parts = [{ inner: R.inner, outer: R.outer, g: R.g }];
    if (R.second) parts.push({ inner: R.second.inner, outer: R.second.outer, g: R.g.map(x => (x * 7.3) % 1) });
    for (const P of parts) {
      const rGeo = track(new THREE.RingGeometry(P.inner, P.outer, 192, 1));
      const m = track(new THREE.ShaderMaterial({
        vertexShader: RING_VERT, fragmentShader: RING_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        uniforms: {
          uInner: { value: P.inner }, uOuter: { value: P.outer }, uOpacity: { value: R.opacity },
          uColorA: { value: new THREE.Color(R.colorA) }, uColorB: { value: new THREE.Color(R.colorB) }, uGlow: { value: R.glow || 0 }, uTime,
          uFreq: { value: R.freq }, uG: { value: P.g }, uLightDir, uLightColor,
          uCenter: { value: new THREE.Vector3() }, uRadius: { value: radius }, uNormalW: { value: new THREE.Vector3(0, 1, 0) },
        },
      }));
      const mesh = new THREE.Mesh(rGeo, m);
      mesh.name = 'anillos';
      mesh.rotation.x = -Math.PI / 2 + R.tilt;
      mesh.renderOrder = 2;
      tilt.add(mesh);
      ringMats.push(m); ringMeshes.push(mesh);
    }
  }

  // Civilización orbital (nivel >= 4): satélites y, a veces, un anillo habitado
  let habRing = null;
  if (visual.civ >= 4 && !visual.noOrbitalCiv) {
    const crng = makeRng(meta.seed, 'civ');
    const N = visual.civ === 5 ? 260 : 120;
    const pos = new Float32Array(N * 3), ph = new Float32Array(N), sp = new Float32Array(N), ax = new Float32Array(N * 3);
    const ext = visual.extent ?? 1;
    for (let i = 0; i < N; i++) {
      const d = crng.dir(); const r = ext * crng.range(1.15, 1.6);
      // eje perpendicular a la posición
      const a = new THREE.Vector3(...crng.dir()).cross(new THREE.Vector3(...d)).normalize();
      pos.set([d[0] * r, d[1] * r, d[2] * r], i * 3); ax.set([a.x, a.y, a.z], i * 3);
      ph[i] = crng(); sp[i] = crng.range(0.05, 0.35) * crng.sign();
    }
    const g = track(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aPhase', new THREE.BufferAttribute(ph, 1));
    g.setAttribute('aSpeed', new THREE.BufferAttribute(sp, 1));
    g.setAttribute('aAxis', new THREE.BufferAttribute(ax, 3));
    const m = track(new THREE.ShaderMaterial({ vertexShader: SAT_VERT, fragmentShader: SAT_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime, uSize: { value: 0.5 }, uColor: { value: new THREE.Color(visual.civColor) } } }));
    const sats = new THREE.Points(g, m);
    sats.name = 'satelites';
    tilt.add(sats);
    if (crng.chance(visual.civ === 5 ? 0.85 : 0.45)) {
      const rr = (visual.extent ?? 1) * crng.range(1.35, 1.7);
      const hg = track(new THREE.TorusGeometry(rr, 0.012, 6, 256));
      const hm = track(new THREE.ShaderMaterial({ vertexShader: HABRING_VERT, fragmentShader: HABRING_FRAG, uniforms: { uTime, uLightDir, uLightColor, uColor: { value: new THREE.Color(visual.civColor) } } }));
      habRing = new THREE.Mesh(hg, hm);
      habRing.name = 'anillo-habitado';
      habRing.rotation.x = Math.PI / 2 + crng.range(-0.3, 0.3);
      tilt.add(habRing);
    }
  }

  // Lunas
  const moons = [];
  if (opts.moons !== false) {
    for (const m of visual.moons) {
      const pivot = new THREE.Group();
      pivot.rotation.z = m.inclinacion + visual.tilt * 0.5;
      const orbit = new THREE.Group();
      orbit.rotation.y = m.fase;
      pivot.add(orbit);
      const mGeo = track(new THREE.SphereGeometry(m.radio, Math.max(20, detail.seg / 3), Math.max(10, detail.seg / 6)));
      const mMat = track(new THREE.ShaderMaterial({ vertexShader: SPHERE_VERT, fragmentShader: MOON_FRAG, uniforms: {
        uKind: { value: MOON_KIND[m.tipo] ?? 0 }, uHue: { value: m.hue }, uSeedOffset: { value: new THREE.Vector3(...m.seedOffset) }, uLightDir, uLightColor, uTime } }));
      const mesh = new THREE.Mesh(mGeo, mMat);
      mesh.name = `luna:${m.nombre}`;
      mesh.position.x = m.distancia;
      orbit.add(mesh);
      group.add(pivot);
      moons.push({ orbit, mesh, speed: (Math.PI * 2) / m.periodo * (m.retro ? -1 : 1) });
    }
  }

  let time = 0;
  let sunPosition = null;
  const tmpC = new THREE.Vector3(), tmpS = new THREE.Vector3(), tmpN = new THREE.Vector3(), tmpQ = new THREE.Quaternion();

  function setLightDirection(dir) { lightDir.copy(dir).normalize(); }
  function setSunPosition(pos) { sunPosition = pos ? pos.clone() : null; }
  function setLightColor(c) { lightColor.set(c); }
  const lockOffset = visual.lockAngle ?? 0;

  function update(dt = 1 / 60) {
    time += dt;
    uTime.value = time;
    group.getWorldPosition(tmpC);
    if (sunPosition) lightDir.copy(sunPosition).sub(tmpC).normalize();
    if (visual.acopladoMarea) {
      // Acoplado por marea: el +X local del cuerpo mira siempre al sol (cara diurna fija)
      tilt.getWorldQuaternion(tmpQ).invert();
      tmpN.copy(lightDir).applyQuaternion(tmpQ);
      spinner.rotation.y = Math.atan2(-tmpN.z, tmpN.x) + lockOffset;
    } else {
      spinner.rotation.y += visual.spin * dt;
    }
    if (habRing) habRing.rotation.z += dt * 0.02;
    for (const m of moons) { m.orbit.rotation.y += m.speed * dt; m.mesh.rotation.y += dt * 0.05; }
    if (ringMats.length) {
      group.getWorldScale(tmpS);
      ringMats.forEach((rm, i) => {
        rm.uniforms.uCenter.value.copy(tmpC);
        rm.uniforms.uRadius.value = tmpS.x;
        ringMeshes[i].getWorldQuaternion(tmpQ);
        rm.uniforms.uNormalW.value.copy(tmpN.set(0, 0, 1).applyQuaternion(tmpQ));
      });
    }
    if (built.update) built.update(dt, time);
  }
  update(0);

  function dispose() {
    group.removeFromParent();
    if (built.dispose) built.dispose();
    for (const d of disposables) d.dispose();
    disposables.length = 0;
  }

  return { group, mesh: mainMesh, meta, update, setLightDirection, setSunPosition, setLightColor, dispose, lightDirection: lightDir, lightColor };
}

/* ------------------------------------------------------------------ */
/*  Registro para generadores externos (planetas.js v2)                 */
/* ------------------------------------------------------------------ */

const SUMA_PESOS = TIPOS.reduce((s, t) => s + (t.peso ?? 10), 0);

/** Tipos con pesos reescalados para que sumen `pesoTotal` (54 ≈ 35 % si el núcleo suma 100). */
export function registroExoticos(pesoTotal = 54) {
  return {
    origen: 'mundos-exoticos',
    tipos: Object.fromEntries(TIPOS.map(t => [t.id, {
      nombre: t.nombre, familia: t.familia || 'cosmico', zonas: t.zonas || ['habitable'], exotico: true,
      peso: +(((t.peso ?? 10) * pesoTotal) / SUMA_PESOS).toFixed(3),
    }])),
    planetSpec, generatePlanet,
  };
}
export const REGISTRO_EXOTICOS = registroExoticos(54);

/** Atajo: registrarEn(registerPlanetTypes) o registrarEn(registerPlanetTypes, { pesoTotal: 40 }). */
export function registrarEn(registerPlanetTypes, { pesoTotal = 54 } = {}) {
  return registerPlanetTypes(registroExoticos(pesoTotal));
}

// planetas.js · Generador de planetas procedurales de La Malkevnia (v3)
// Módulo ES autocontenido. Depende solo de 'three' (three@0.160.0 vía importmap).
// Determinista: la misma semilla (y las mismas opciones) da siempre el mismo
// planeta: nombre, lore, datos, relieve, biomas, nubes, anillos, lunas y anomalías.
//
// API pública (ver README.md):
//   planetSpec(seed, opts?)       -> { meta, visual }   datos puros, sin GPU
//   generatePlanet(seed, opts?)   -> handle { group, mesh, meta, visual, uniforms, companions, update, setLightDirection,
//                                             setSunPosition, setLightColor, lightDirection, lightColor, dispose }
//   sampleHeight(planet, x, y, z) -> { altura, tierra, mar }  la misma altura que pinta el shader, en CPU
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
// familia: 'natural' | 'gas' | 'mineral' (mundos hechos de un solo material)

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
 * Registra tipos de otro módulo: mod = { tipos: { clave: { nombre, peso, zonas } }, planetSpec(seed, opts), generatePlanet(seed, opts) }.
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

/* ================================================================== */
/*  Nombres                                                             */
/* ================================================================== */

const ONSETS = ['k', 'v', 'th', 'z', 's', 'm', 'n', 'l', 'r', 'd', 't', 'g', 'br', 'kr', 'dr', 'x', 'y', 'f', 'h', 'qu', 'sh', 'c', 'b', 'p', 'tr', 'vr', 'ss', 'ç'];
const ONSETS_MID = ONSETS.filter((o) => o !== 'ç');
const VOWELS = ['a', 'e', 'i', 'o', 'u', 'a', 'e', 'o', 'ae', 'ia', 'io', 'ei', 'au', 'y'];
const CODAS = ['', '', '', '', 'n', 'r', 's', 'l', 'th', 'x', 'm', 'nd', 'rn', 'sk', 'z'];
const ROMAN = ['II', 'III', 'IV', 'V', 'VI', 'VII', 'IX'];

/** Palabra inventada pronunciable y capitalizada. */
export function makeWord(rng, minSyl = 2, maxSyl = 3) {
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

function makePlanetName(rng) {
  const base = makeWord(rng, 2, 3);
  const suf = rng.weighted([['', 40], [' Prime', 9], ['roman', 18], [' Menor', 7], [' Mayor', 7], ['guion', 10], [' de los Vientos', 2], [' Silente', 2], [' Lejano', 2], [' del Alba', 2]]);
  if (suf === 'roman') return `${base} ${rng.pick(ROMAN)}`;
  if (suf === 'guion') return `${base}-${makeWord(rng, 1, 1)}`;
  return base + suf;
}

/* ================================================================== */
/*  Lore                                                                */
/* ================================================================== */

const SONDAS = ['Lirio', 'Paciencia', 'Farolillo', 'Vigía-3', 'Marea Lenta', 'Cometa Azul', 'Grulla', 'Errante', 'Duermevela', 'Linterna'];
const ORIGEN = [
  'Catalogado por primera vez en el ciclo {ciclo} por la sonda {sonda}.',
  'Las cartas estelares de La Malkevnia lo marcan con un círculo y una nota a lápiz: «volver con calma».',
  'Apareció en el radar un martes cualquiera, mientras sonaba algo tranquilo en el puente.',
  'Nadie recuerda quién le puso nombre, pero el ordenador de a bordo se niega a cambiarlo.',
  'Su señal llegó antes que su luz: un pulso suave cada {pulso} segundos.',
  'Figura en un mapa antiguo encontrado dentro de una caja de juego de segunda mano.',
  'La sonda {sonda} pasó a su lado sin detenerse y solo dejó una foto borrosa y una palabra: «precioso».',
  'Lo encontró la tripulación buscando otra cosa, como pasa con las mejores cosas.',
];

const DESCR = {
  rocoso: [
    'Es un mundo de mesetas grises y cañones que se pierden en sombra.',
    'Su corteza está rota en placas que crujen al amanecer, cuando el frío cede.',
    'Llanuras de basalto y cráteres antiguos, quietos desde hace millones de años.',
  ],
  desertico: [
    'Dunas que cambian de forma cada noche y un cielo que nunca termina de estar limpio.',
    'Un océano de arena teñida de óxido donde el viento escribe y borra caminos.',
    'Sus desiertos guardan ruinas cristalizadas que brillan cuando el sol está bajo.',
  ],
  oceanico: [
    'Un único océano lo cubre casi todo, con un puñado de islas como migas en un mantel.',
    'Mareas lentas y enormes recorren su superficie, empujadas por {lunasTxt}.',
    'Bajo el agua hay luz: algo allí abajo brilla en tonos que no tienen nombre.',
  ],
  archipielago: [
    'Miles de islas salpican mares poco profundos de color turquesa.',
    'Un rosario de islas volcánicas, playas claras y arrecifes que se ven desde la órbita.',
    'Aquí el mar nunca está lejos: ninguna isla es más grande que un país pequeño.',
  ],
  continental: [
    'Selvas, desiertos, praderas y glaciares conviven en un mismo planeta, como un atlas abierto.',
    'Cada continente tiene su propio clima: se puede pasar de la nieve a la jungla en un solo vuelo.',
    'Un mundo variado y generoso, con estaciones marcadas y océanos que lo templan todo.',
  ],
  vergel: [
    'Bosques templados, ríos anchos y un clima que invita a quedarse una temporada.',
    'Continentes verdes y mares tranquilos; de noche el silencio es casi total.',
    'Huele a lluvia incluso desde la órbita, o eso dice siempre la tripulación.',
  ],
  tundra: [
    'Llanuras frías de musgo y liquen bajo un sol que nunca sube del todo.',
    'Un mundo de veranos cortos, lagos helados y glaciares que bajan casi hasta el ecuador.',
    'Viento constante, hierba rala y una luz dorada que dura horas en cada atardecer.',
  ],
  pantanoso: [
    'Ciénagas, manglares y nieblas que no se levantan nunca del todo.',
    'Agua tibia y poco profunda por todas partes, y un zumbido de vida que no cesa.',
    'Sus nubes bajas descargan tormentas eléctricas casi cada tarde.',
  ],
  volcanico: [
    'Ríos de lava trazan su superficie como venas encendidas bajo una costra negra.',
    'Volcanes en erupción perpetua iluminan su cara nocturna como brasas.',
    'La roca aquí está viva: se agrieta, se funde y vuelve a cerrarse en horas.',
  ],
  magma: [
    'Un océano de roca fundida cubre el planeta entero; solo flotan placas de costra que se rompen y se vuelven a soldar.',
    'Brilla por sí mismo: de noche se ve como una brasa suspendida en el vacío.',
    'Aquí todavía no ha terminado de formarse nada: todo es fuego lento y corrientes de magma.',
  ],
  invernadero: [
    'Nubes espesas de ácido lo envuelven por completo; bajo ellas, el suelo hierve en silencio.',
    'Un efecto invernadero desbocado convirtió este mundo en un horno amable solo desde lejos.',
    'Desde la órbita parece un caramelo de nubes; abajo, la presión aplastaría un submarino.',
  ],
  metano: [
    'Una bruma naranja esconde lagos negros de metano y dunas de hielo y hollín.',
    'Llueve metano despacio sobre ríos que nunca se congelan del todo.',
    'Su cielo es de color miel y sus mares, oscuros y quietos como el aceite.',
  ],
  helado: [
    'Una capa de hielo de kilómetros cubre un mar escondido que nunca ha visto el sol.',
    'Glaciares azules y grietas tan profundas que el eco tarda minutos en volver.',
    'Escarcha fina como azúcar y un silencio que se puede oír desde la cápsula.',
  ],
  gaseoso: [
    'Un gigante de bandas lentas y tormentas del tamaño de continentes.',
    'Sus nubes giran en franjas de color que nunca se repiten del todo.',
    'Más que un planeta, un cielo sin suelo que se hunde en presión y calor.',
  ],
  jupiter_caliente: [
    'Un gigante que orbita pegado a su estrella; su cara nocturna brilla de puro calor.',
    'Vientos de miles de kilómetros por hora arrastran nubes de hierro vaporizado.',
    'Está tan cerca de su sol que su atmósfera se escapa poco a poco al espacio.',
  ],
  gigante_helado: [
    'Un gigante azul y sereno, de agua, amoníaco y metano bajo nubes altas.',
    'Su color frío esconde vientos supersónicos y un manto de hielos calientes.',
    'Desde lejos parece una canica de vidrio; de cerca, un océano de nubes sin fin.',
  ],
  mini_neptuno: [
    'Demasiado grande para ser rocoso y demasiado pequeño para ser gigante: un mundo de brumas.',
    'Una envoltura espesa de hidrógeno y vapor cubre lo que sea que haya debajo.',
    'Su cielo es una neblina pálida que difumina el sol en un halo enorme.',
  ],
  hierro: [
    'Un núcleo desnudo: lo que queda de un planeta que perdió su manto, todo hierro y níquel.',
    'Llanuras de metal oxidado brillan con reflejos violetas bajo la luz de las estrellas.',
    'La brújula de la nave se vuelve loca cada vez que pasamos cerca.',
  ],
  oro: [
    'Un planeta de oro nativo, pulido por el viento estelar durante millones de años.',
    'Toda su superficie refleja la luz como una joya; los mineros de la galaxia lo consideran una leyenda.',
    'Demasiado blando para tener montañas altas: el oro se pliega en ondas suaves.',
  ],
  cobre: [
    'Cobre rojizo cubierto de pátina verde allí donde alguna vez hubo agua.',
    'Sus llanuras metálicas pasan del rojo al turquesa según la humedad de cada estación.',
    'Un mundo que parece una moneda vieja olvidada en el bolsillo del cosmos.',
  ],
  diamante: [
    'Un planeta de carbono: costras de grafito negro sobre un manto de diamante.',
    'Cuando el sol lo alcanza en el ángulo justo, la superficie se enciende con miles de destellos de colores.',
    'Bajo la presión de su interior, el carbono se ordenó en cristales del tamaño de montañas.',
  ],
  obsidiana: [
    'Vidrio volcánico negro hasta donde alcanza la vista, con reflejos de aceite.',
    'Sus llanuras de obsidiana son tan lisas que reflejan las estrellas como un lago en calma.',
    'Un mundo afilado: cada grieta es un borde de cristal.',
  ],
  sal: [
    'Salares blancos infinitos, partidos en hexágonos perfectos, y lagunas de salmuera de colores.',
    'El suelo cruje como azúcar y el horizonte se confunde con el cielo.',
    'Lo que fue un océano se evaporó y dejó atrás un desierto de sal deslumbrante.',
  ],
  azufre: [
    'Amarillo, naranja y blanco: un mundo de azufre salpicado de volcanes que escupen penachos azules.',
    'Huele a cerilla recién encendida incluso a través del casco.',
    'Las mareas lo amasan sin descanso y lo mantienen hirviendo por dentro.',
  ],
  malaquita: [
    'Bandas de verde y negro, como una piedra pulida a escala planetaria.',
    'Sus colinas tienen vetas que parecen ondas en el agua congeladas en piedra.',
    'Los geólogos de la nave lo llaman «el planeta joya» y se niegan a explicar por qué.',
  ],
  ambar: [
    'Resina fósil dorada a escala planetaria, con sombras de cosas atrapadas dentro.',
    'La luz lo atraviesa y sale cálida por el otro lado, como una lámpara de miel.',
    'Dicen que en su interior hay bosques enteros detenidos en el tiempo.',
  ],
};

const LEYENDAS = [
  'Se dice que, al pasar cerca, la radio de la nave capta una canción de cuna en un idioma desconocido.',
  'Un faro abandonado en {lugar} sigue emitiendo tres notas y un silencio.',
  'Los viejos registros hablan de una biblioteca enterrada en {lugar}, con libros que nadie ha abierto.',
  'Hay quien jura haber visto una sala de recreativas encendida en {lugar}, sin nadie dentro.',
  'Cuenta la bitácora que alguien dejó aquí una partida a medias, y que la ficha sigue en la casilla.',
  'Las lecturas muestran estructuras geométricas en {lugar}; el ordenador las clasifica como «probablemente nada».',
  'Su órbita es tan regular que la tripulación la usa para poner los relojes en hora.',
  'Aquí se proyectó una película al aire libre hace siglos; la pantalla, gigantesca, aún sigue en pie en {lugar}.',
  'Nadie ha aterrizado todavía. Quizá sea mejor así.',
  'En {lugar} hay una baliza con un mensaje grabado: «Volved cuando queráis. La puerta está abierta».',
  'Los sensores detectan cada noche, siempre a la misma hora, un destello breve en {lugar}.',
  'Una vieja guía de viaje lo describe como «ideal para leer sin prisa».',
];

const LUGARES = {
  rocoso: ['el fondo de un cañón', 'la cara oculta', 'un cráter polar'],
  desertico: ['las dunas del ecuador', 'un oasis de cristal', 'una meseta solitaria'],
  oceanico: ['la isla más pequeña', 'una fosa abisal', 'un arrecife luminoso'],
  archipielago: ['una isla sin nombre', 'el atolón del sur', 'una laguna turquesa'],
  continental: ['la gran cordillera', 'un delta selvático', 'el desierto central'],
  vergel: ['un bosque de copas violetas', 'la desembocadura del gran río', 'un valle con niebla'],
  tundra: ['un lago helado', 'la llanura de los vientos', 'una colina de piedras apiladas'],
  pantanoso: ['un manglar sin fondo', 'una isla de juncos', 'la ciénaga mayor'],
  volcanico: ['la ladera del volcán mayor', 'una isla de roca fría', 'una cueva de obsidiana'],
  magma: ['la placa de costra más grande', 'un remolino de lava', 'el polo menos caliente'],
  invernadero: ['la capa alta de nubes', 'una meseta bajo la niebla', 'el polo de las tormentas'],
  metano: ['un lago negro del norte', 'las dunas de hollín', 'una costa de hielo'],
  helado: ['el casquete norte', 'una grieta azul', 'un lago bajo el hielo'],
  gaseoso: ['la gran tormenta', 'la banda ecuatorial', 'una de sus lunas'],
  jupiter_caliente: ['el punto más caliente', 'la cara nocturna', 'su cola de gas'],
  gigante_helado: ['el polo que mira al sol', 'la mancha oscura', 'uno de sus anillos'],
  mini_neptuno: ['la capa de bruma alta', 'el borde del día', 'su luna mayor'],
  hierro: ['un cráter de metal', 'la llanura oxidada', 'una cresta pulida'],
  oro: ['una ladera dorada', 'el valle de los reflejos', 'una veta oscura'],
  cobre: ['un campo de pátina', 'la meseta roja', 'un antiguo lecho de río'],
  diamante: ['un risco de diamante', 'la llanura de grafito', 'una grieta luminosa'],
  obsidiana: ['un espejo de obsidiana', 'el campo de cuchillas', 'una colada antigua'],
  sal: ['una laguna rosa', 'el salar del ecuador', 'un hexágono perfecto'],
  azufre: ['el volcán azul', 'un lago de azufre fundido', 'la escarcha blanca del polo'],
  malaquita: ['una colina veteada', 'el círculo verde', 'una cueva pulida'],
  ambar: ['una burbuja atrapada', 'el bosque detenido', 'la zona más clara'],
};

const CONSEJOS = [
  'Recomendación del capitán: bajar despacio y con música.',
  'Recomendación del capitán: mirar el amanecer desde órbita al menos una vez.',
  'Recomendación del capitán: no tocar nada que brille.',
  'Recomendación del capitán: traer termo y manta.',
  'Recomendación del capitán: apuntar las coordenadas y volver otro día.',
  'Recomendación del capitán: ideal para una partida larga en la sala de juegos mientras orbitamos.',
  'Recomendación del capitán: poner una peli en la sala de proyección y dejar que el planeta gire de fondo.',
];

const RASGO_AURORA = ['Sus auroras {aurora} se ven desde la órbita como cortinas lentas.', 'De noche, los polos se encienden con auroras {aurora}.'];
const RASGO_RAYOS = ['Las tormentas eléctricas encienden sus nubes en destellos breves.', 'Desde la nave se ven relámpagos recorriendo la cara nocturna.'];
const RASGO_ANILLOS = ['Sus anillos proyectan una sombra fina sobre la superficie.', 'Un sistema de anillos lo rodea como un disco de vinilo.'];
const RASGO_MUCHAS_LUNAS = ['Lo acompaña un pequeño cortejo de {n} lunas.', 'Tiene {n} lunas, y cada una cuenta su propia historia.'];
const RASGO_HURACAN = ['Un huracán del tamaño de un continente gira sobre uno de sus hemisferios.', 'Desde la órbita se ven ciclones enroscándose sobre el océano.'];
const RASGO_POLVO = ['Una tormenta de polvo cubre ahora mismo una región entera.', 'El polvo levantado por el viento tiñe el cielo durante semanas.'];

function fill(tpl, vars) { return tpl.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? ''); }

/* ================================================================== */
/*  Física aproximada                                                   */
/* ================================================================== */

// r: radio (km, muestreo logarítmico), d: densidad (g/cm³), t: °C, dia: horas, hab: habitabilidad base
const PHYS = {
  rocoso:           { r: [500, 13000],    d: [3.4, 6.0],   t: [-90, 140],   dia: [10, 90],  hab: 15, comp: 'Silicatos y hierro' },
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
  helado:           { r: [600, 9000],     d: [1.4, 2.6],   t: [-220, -60],  dia: [10, 80],  hab: 8,  comp: 'Hielo de agua sobre un océano oculto' },
  gaseoso:          { r: [35000, 95000],  d: [0.6, 1.6],   t: [-180, -90],  dia: [8, 16],   hab: 0,  comp: 'Hidrógeno y helio' },
  jupiter_caliente: { r: [55000, 150000], d: [0.2, 0.9],   t: [900, 2200],  dia: [20, 120], hab: 0,  comp: 'Hidrógeno con nubes de silicatos' },
  gigante_helado:   { r: [16000, 34000],  d: [1.1, 1.7],   t: [-220, -190], dia: [13, 20],  hab: 0,  comp: 'Agua, amoníaco y metano' },
  mini_neptuno:     { r: [9000, 22000],   d: [0.8, 2.5],   t: [-150, 60],   dia: [10, 30],  hab: 2,  comp: 'Roca bajo una envoltura de hidrógeno' },
  hierro:           { r: [800, 7000],     d: [7.2, 9.5],   t: [-50, 250],   dia: [6, 60],   hab: 4,  comp: 'Hierro y níquel' },
  oro:              { r: [600, 4000],     d: [12, 17],     t: [50, 400],    dia: [6, 60],   hab: 1,  comp: 'Oro nativo con plata' },
  cobre:            { r: [800, 6000],     d: [7.5, 8.9],   t: [-20, 200],   dia: [6, 60],   hab: 5,  comp: 'Cobre y malaquita' },
  diamante:         { r: [3000, 12000],   d: [3.2, 3.6],   t: [-150, 300],  dia: [10, 70],  hab: 1,  comp: 'Carbono: grafito y diamante' },
  obsidiana:        { r: [1500, 8000],    d: [2.4, 2.7],   t: [50, 400],    dia: [8, 70],   hab: 1,  comp: 'Vidrio volcánico' },
  sal:              { r: [1500, 8000],    d: [2.1, 2.3],   t: [0, 60],      dia: [10, 60],  hab: 10, comp: 'Halita y yeso' },
  azufre:           { r: [1200, 5000],    d: [1.9, 2.2],   t: [-150, 120],  dia: [10, 60],  hab: 1,  comp: 'Azufre y sulfatos' },
  malaquita:        { r: [1500, 7000],    d: [3.6, 4.0],   t: [-40, 30],    dia: [10, 60],  hab: 8,  comp: 'Malaquita y carbonatos de cobre' },
  ambar:            { r: [1000, 5000],    d: [1.0, 1.1],   t: [-20, 40],    dia: [10, 60],  hab: 12, comp: 'Resina fósil' },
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
/*  Parámetros visuales                                                  */
/* ================================================================== */

const col = (h, s, l) => new THREE.Color().setHSL(((h % 1) + 1) % 1, Math.min(1, Math.max(0, s)), Math.min(1, Math.max(0, l))).getHex();
const lin = (r, g, b) => new THREE.Color().setRGB(r, g, b).getHex(); // valores lineales (para metales)
const AURORA_HUES = [[0.36, 'verdes'], [0.78, 'violetas'], [0.92, 'rosadas'], [0.5, 'turquesas']];
const RELIEF_NOMBRE = ['continental', 'montañoso', 'en terrazas', 'craterizado', 'de cañones', 'de placas tectónicas'];

function baseVisual(tipo, rng) {
  return {
    type: SHADER_ID[tipo] ?? 0,
    seedOffset: [rng.range(-100, 100), rng.range(-100, 100), rng.range(-100, 100)],
    freq: rng.range(1.2, 2.4), octaves: 6, warp: rng.range(0.15, 0.6),
    relief: 0, reliefP: [0, 0, 0, 0], impact: [0, 1, 0, 0], impactRays: 0,
    sea: -1, colors: [0x223355, 0x335577, 0x887766, 0x665544, 0x998877, 0xdddddd],
    ice: 0, iceColor: col(0.58, 0.25, 0.92), emissive: 0x000000, lava: 0, magma: 0, dunes: 0, iceCracks: 0,
    biomes: 0, biome: new Array(9).fill(0x557744), rock: col(0.07, 0.1, 0.42), climate: [0.6, 0.8, 0.6, 0],
    material: null,
    bands: 12, bandWarp: 0.1, bandSharp: 0.25, gasPal: [0xccbbaa, 0xaa8866, 0x886644, 0xddccbb, 0xffeedd], gasSeed: 0,
    vortices: [], hex: 0, hexR: 0.26, hexColor: 0x8899aa, poleColor: col(0.62, 0.2, 0.4), poleAmt: 0, thermal: 0, haze: 0,
    bump: rng.range(0.6, 1.4), spec: 0.6, ambient: 0.02,
    atmoColor: 0x8899ff, atmoStrength: 0.6, sunsetColor: col(0.06, 0.85, 0.58), airglow: 0, airglowColor: col(0.33, 0.8, 0.55),
    clouds: 0, cloudColor: 0xffffff, cloudColor2: 0xdde4f0, cloudScale: 2.5, cloudStyle: 0, cyclones: [],
    dust: 0, dustColor: 0xc89a6a, dustStorm: [0, 1, 0, 0.5],
    aurora: 0, auroraColor: 0x66ffaa, auroraNombre: '', lightning: 0, lightningColor: col(0.62, 0.6, 0.86), stormRate: 0.9,
    rings: [], spin: rng.range(0.03, 0.12), tilt: rng.range(-0.45, 0.45),
  };
}

function randomDir(rng, latMin = -1, latMax = 1) {
  const y = rng.range(latMin, latMax), lon = rng.range(0, Math.PI * 2), c = Math.sqrt(Math.max(0, 1 - y * y));
  return [c * Math.cos(lon), y, c * Math.sin(lon)];
}

function pickRelief(v, rng, weights) {
  const r = rng.weighted(Object.entries(weights).map(([k, w]) => [Number(k), w]));
  v.relief = r;
  if (r === 1) v.reliefP = [0, rng.range(0.55, 1.0), 0, 0];
  else if (r === 2) v.reliefP = [rng.range(5, 12), rng.range(0.06, 0.24), 0, 0];
  else if (r === 3) v.reliefP = [rng.range(2.5, 6), rng.range(0.12, 0.32), 0, 0];
  else if (r === 4) v.reliefP = [rng.range(0.8, 2.0), rng.range(0.15, 0.38), 0, 0];
  else if (r === 5) v.reliefP = [rng.range(2.5, 6), rng.range(0.1, 0.28), 0, 0];
  else v.reliefP = [0, 0, 0, 0];
}

function waterColors(rng, exotic) {
  const h = exotic ? rng.pick([0.72, 0.78, 0.45, 0.9, 0.33]) : rng.range(0.53, 0.62);
  return [col(h, 0.7, rng.range(0.11, 0.18)), col(h - 0.03, 0.62, rng.range(0.32, 0.42))];
}

/** Paleta 3×3 de biomas: [frío, templado, cálido] × [seco, medio, húmedo]. */
function biomePalette(rng, exotic) {
  const veg = exotic ? rng.pick([0.45, 0.5, 0.78, 0.86, 0.98, 0.06, 0.6]) : rng.weighted([[rng.range(0.25, 0.36), 8], [rng.range(0.4, 0.48), 1], [rng.range(0.78, 0.86), 1]]);
  const sand = exotic ? rng.pick([0.03, 0.95, 0.12, 0.6]) : rng.weighted([[0.1, 6], [0.06, 2], [0.03, 1]]);
  const sandL = rng.range(0.5, 0.68);
  return [
    col(0.08, 0.12, 0.42), col(veg - 0.1, 0.2, 0.36), col(veg + 0.04, 0.35, 0.2),
    col(sand + 0.05, 0.35, 0.5), col(veg - 0.03, 0.45, 0.32), col(veg + 0.02, 0.55, 0.22),
    col(sand, 0.55, sandL), col(veg - 0.12, 0.45, 0.4), col(veg + 0.05, 0.65, 0.18),
  ];
}

function setBiomes(v, rng, exotic, climate) {
  v.biomes = 1;
  v.biome = biomePalette(rng, exotic);
  v.climate = climate;
  v.rock = col(rng.range(0.04, 0.1), rng.range(0.06, 0.18), rng.range(0.32, 0.46));
}

function setClouds(v, rng, { cover, color = 0xffffff, color2, cyclones = [0, 0], style }) {
  v.clouds = cover;
  v.cloudColor = color;
  v.cloudColor2 = color2 ?? color;
  v.cloudStyle = style ?? rng.weighted([[0, 6], [1, 2], [2, 1]]);
  v.cloudScale = rng.range(1.8, 3.4);
  const nC = rng.int(cyclones[0], cyclones[1]);
  v.cyclones = [];
  for (let i = 0; i < Math.min(4, nC); i++) {
    const north = rng.chance(0.5);
    const d = randomDir(rng, 0.15, 0.6);
    if (!north) d[1] = -d[1];
    v.cyclones.push([d[0], d[1], d[2], rng.range(0.1, 0.22) * (north ? 1 : -1)]);
  }
}

function setAtmosphere(v, rng, color, strength, { sunset, airglow = 0.5 } = {}) {
  v.atmoColor = color;
  v.atmoStrength = strength;
  v.sunsetColor = sunset ?? col(rng.range(0.03, 0.09), 0.85, 0.58);
  if (rng.chance(airglow)) {
    v.airglow = rng.range(0.35, 0.9);
    v.airglowColor = rng.pick([col(0.33, 0.8, 0.55), col(0.0, 0.75, 0.55), col(0.78, 0.7, 0.6)]);
  }
}

function setDust(v, rng, color) {
  v.dust = rng.range(0.6, 1.0);
  v.dustColor = color;
  const d = randomDir(rng, -0.6, 0.6);
  v.dustStorm = [d[0], d[1], d[2], rng.range(0.35, 0.8)];
}

function setLightning(v, rng, chance) {
  if (!rng.chance(chance)) return;
  v.lightning = rng.range(0.75, 1.0);
  v.stormRate = rng.range(0.6, 1.2);
  v.lightningColor = rng.chance(0.8) ? col(0.62, 0.55, 0.88) : col(rng.range(0.75, 0.9), 0.8, 0.78);
}

function gasPalette(style, rng) {
  switch (style) {
    case 'jupiter': { const h = rng.range(0.06, 0.1); return [col(h + 0.03, 0.3, 0.86), col(h, 0.45, 0.62), col(h - 0.02, 0.55, 0.4), col(h - 0.04, 0.65, 0.52), col(h + 0.04, 0.18, 0.92)]; }
    case 'saturno': { const h = rng.range(0.1, 0.13); return [col(h, 0.45, 0.72), col(h - 0.01, 0.5, 0.66), col(h + 0.01, 0.38, 0.78), col(h - 0.02, 0.42, 0.6), col(h + 0.02, 0.3, 0.84)]; }
    case 'tormenta': { const h = rng.range(0.6, 0.8); return [col(h, 0.25, 0.22), col(h + 0.04, 0.3, 0.3), col(h - 0.03, 0.2, 0.4), col(h, 0.35, 0.16), col(h + 0.1, 0.3, 0.5)]; }
    case 'pastel': return [col(0.92, 0.55, 0.84), col(0.42, 0.45, 0.82), col(0.75, 0.45, 0.82), col(0.08, 0.6, 0.84), col(0.55, 0.4, 0.86)];
    case 'neptuno': { const h = rng.range(0.6, 0.66); return [col(h, 0.65, 0.42), col(h - 0.02, 0.6, 0.5), col(h + 0.02, 0.7, 0.36), col(h - 0.04, 0.5, 0.58), col(h, 0.4, 0.72)]; }
    case 'urano': { const h = rng.range(0.48, 0.53); return [col(h, 0.45, 0.7), col(h + 0.01, 0.42, 0.68), col(h - 0.01, 0.48, 0.72), col(h, 0.4, 0.66), col(h, 0.35, 0.76)]; }
    case 'caliente': { const h = rng.range(0.0, 0.05); return [col(h, 0.5, 0.12), col(h + 0.02, 0.7, 0.24), col(h + 0.05, 0.8, 0.4), col(h, 0.4, 0.08), col(h + 0.07, 0.85, 0.55)]; }
    case 'bruma': { const h = rng.pick([0.55, 0.62, 0.75, 0.12, 0.42]); const s = rng.range(0.15, 0.3); return [col(h, s, 0.6), col(h + 0.02, s, 0.67), col(h - 0.02, s, 0.55), col(h, s * 0.8, 0.73), col(h + 0.03, s, 0.64)]; }
    default: {
      const h = rng(); const s = rng.range(0.35, 0.7); const k = rng.pick([0.5, 0.33, 0.08, 0.15]);
      return [col(h, s, 0.7), col(h + k, s, 0.45), col(h + 0.04, s * 0.8, 0.58), col(h + k * 0.5, s, 0.35), col(h - 0.05, s * 0.5, 0.85)];
    }
  }
}

function addVortices(v, rng, n, { red = false, dark = false } = {}) {
  for (let i = 0; i < n && v.vortices.length < 6; i++) {
    const d = randomDir(rng, -0.6, 0.6);
    const big = i === 0 && (red || dark);
    const R = big ? rng.range(0.14, 0.24) : rng.range(0.04, 0.1);
    const color = big && red ? col(rng.range(0.0, 0.04), 0.6, 0.45) : big && dark ? col(0.64, 0.6, 0.18) : col(0.1, 0.15, 0.92);
    v.vortices.push({ dir: d, r: R * (d[1] > 0 ? 1 : -1), color });
  }
}

function makeRing(rng, kind = 'polvo') {
  const icy = kind === 'hielo', dark = kind === 'oscuro';
  const rh = icy ? rng.range(0.52, 0.62) : dark ? rng.range(0.05, 0.12) : rng.chance(0.3) ? rng.range(0.7, 0.9) : rng.range(0.05, 0.14);
  const inner = rng.range(1.25, 1.6);
  return {
    inner, outer: inner + rng.range(0.35, 1.2), opacity: dark ? rng.range(0.25, 0.45) : rng.range(0.5, 0.9),
    colorA: col(rh, rng.range(0.1, 0.4), dark ? 0.3 : rng.range(0.55, 0.8)), colorB: col(rh + 0.04, rng.range(0.1, 0.3), dark ? 0.18 : rng.range(0.3, 0.45)),
    freq: rng.range(30, 90), tilt: rng.range(-0.12, 0.12), yaw: 0, g: [rng(), rng(), rng(), rng(), rng(), rng()],
  };
}

// Materiales de los mundos de un solo elemento. Colores en RGB lineal (F0 reales en los metales).
const MATERIALES = {
  hierro: (r) => ({ pattern: 0, base: [0.56, 0.57, 0.6], alt: [0.25, 0.06, 0.015], altAmt: r.range(0.45, 0.9), metal: 1, rough: r.range(0.3, 0.55), bands: 3, sparkle: 0, sparkleScale: 60, trans: 0, irid: 0, emis: [0, 0, 0] }),
  oro: (r) => ({ pattern: 1, base: [1.0, 0.766, 0.336], alt: [0.3, 0.15, 0.03], altAmt: r.range(0.2, 0.45), metal: 1, rough: r.range(0.12, 0.3), bands: r.range(1.5, 3), sparkle: 0, sparkleScale: 60, trans: 0, irid: 0, emis: [0, 0, 0] }),
  cobre: (r) => ({ pattern: 0, base: [0.955, 0.638, 0.538], alt: [0.05, 0.3, 0.22], altAmt: r.range(0.6, 1.0), metal: 1, rough: r.range(0.3, 0.5), bands: 3, sparkle: 0, sparkleScale: 60, trans: 0, irid: 0, emis: [0, 0, 0] }),
  diamante: (r) => ({ pattern: 4, base: [0.02, 0.02, 0.025], alt: [0.6, 0.7, 0.85], altAmt: 1, metal: 0, rough: 0.55, bands: 3, sparkle: r.range(1.0, 1.6), sparkleScale: r.range(45, 90), trans: 0, irid: 0, emis: [0, 0, 0] }),
  obsidiana: (r) => ({ pattern: 1, base: [0.012, 0.01, 0.016], alt: [0.05, 0.02, 0.08], altAmt: 1, metal: 0, rough: r.range(0.05, 0.15), bands: r.range(4, 9), sparkle: 0, sparkleScale: 60, trans: 0, irid: r.range(0.6, 1.0), emis: [0, 0, 0] }),
  sal: (r) => ({ pattern: 2, base: [0.9, 0.82, 0.8], alt: [0.35, 0.3, 0.3], altAmt: 0.8, metal: 0, rough: 0.85, bands: r.range(18, 40), sparkle: 0.25, sparkleScale: 140, trans: 0, irid: 0, emis: [0, 0, 0] }),
  azufre: (r) => ({ pattern: 3, base: [0.85, 0.65, 0.08], alt: [0.35, 0.08, 0.01], altAmt: 1, metal: 0, rough: 0.75, bands: r.range(5, 9), sparkle: 0, sparkleScale: 60, trans: 0, irid: 0, emis: [1.0, 0.35, 0.06] }),
  malaquita: (r) => ({ pattern: 1, base: [0.03, 0.3, 0.12], alt: [0.005, 0.05, 0.02], altAmt: 1, metal: 0, rough: 0.2, bands: r.range(6, 12), sparkle: 0, sparkleScale: 60, trans: 0, irid: 0, emis: [0, 0, 0] }),
  ambar: (r) => ({ pattern: 1, base: [0.8, 0.3, 0.02], alt: [1.0, 0.62, 0.15], altAmt: 0.6, metal: 0, rough: 0.08, bands: r.range(1.5, 3), sparkle: 0, sparkleScale: 60, trans: 1.0, irid: 0, emis: [0, 0, 0] }),
};
const RELIEF_MINERAL = {
  hierro: { 5: 3, 3: 3, 2: 2, 1: 2 }, oro: { 0: 2, 2: 3, 1: 2, 3: 1 }, cobre: { 0: 2, 1: 2, 4: 2, 5: 1 },
  diamante: { 1: 3, 3: 2, 5: 2 }, obsidiana: { 2: 2, 5: 3, 4: 2 }, sal: { 5: 5, 0: 2 }, azufre: { 0: 4, 3: 1 },
  malaquita: { 0: 3, 1: 2, 2: 2 }, ambar: { 0: 4, 2: 1 },
};

function visualFor(tipo, rng, isMoon = false, ctx = {}) {
  const v = baseVisual(tipo, rng);
  const exotic = rng.chance(0.28); // paletas fantasiosas (púrpuras, mares violetas…)
  const hShift = exotic ? rng.range(0.55, 0.85) : 0;
  const H = (h) => h + hShift;
  const T = ctx.temperatura;
  const climX = (def) => (Number.isFinite(T) ? Math.min(0.95, Math.max(0.05, (T + 30) / 75)) : def);
  v.exotico = exotic;

  switch (tipo) {
    case 'rocoso': {
      const h = H(rng.range(0.02, 0.12));
      v.colors = [col(h, 0.2, 0.15), col(h, 0.2, 0.25), col(h, rng.range(0.1, 0.3), 0.28), col(h + 0.02, 0.18, 0.4), col(h, 0.12, 0.55), col(h, 0.06, 0.72)];
      pickRelief(v, rng, { 0: 2, 1: 3, 2: 1, 3: 5, 4: 2, 5: 2 });
      v.ice = rng.chance(0.4) ? rng.range(0.05, 0.15) : 0;
      setAtmosphere(v, rng, col(H(0.6), 0.3, 0.7), rng.range(0.1, 0.35), { airglow: 0.15, sunset: col(0.58, 0.6, 0.62) });
      v.freq = rng.range(1.6, 3.2); v.bump = rng.range(1.2, 2.0);
      if (rng.chance(0.15)) setDust(v, rng, col(h + 0.02, 0.4, 0.6));
      break;
    }
    case 'desertico': {
      const h = H(rng.range(0.04, 0.11));
      v.colors = [col(0.52, 0.5, 0.18), col(0.48, 0.5, 0.38), col(h, 0.55, 0.42), col(h + 0.02, 0.6, 0.55), col(h + 0.03, 0.5, 0.66), col(h + 0.04, 0.35, 0.8)];
      pickRelief(v, rng, { 0: 3, 1: 2, 2: 2, 3: 1, 4: 3 });
      v.sea = rng.chance(0.25) ? rng.range(0.18, 0.3) : -1;
      if (v.sea > 0 && rng.chance(0.6)) setBiomes(v, rng, exotic, [climX(rng.range(0.78, 0.95)), rng.range(0.4, 0.6), rng.range(0.4, 0.6), rng.range(-0.4, -0.2)]);
      v.ice = rng.chance(0.3) ? rng.range(0.03, 0.08) : 0;
      setAtmosphere(v, rng, col(h + 0.02, 0.6, 0.65), rng.range(0.5, 0.9), { sunset: rng.chance(0.5) ? col(0.58, 0.6, 0.62) : undefined, airglow: 0.25 });
      if (rng.chance(0.35)) setClouds(v, rng, { cover: rng.range(0.12, 0.28), color: col(h, 0.35, 0.86) });
      v.dunes = 1;
      if (rng.chance(0.5)) setDust(v, rng, col(h + 0.02, 0.55, 0.62));
      break;
    }
    case 'oceanico': {
      const [w0, w1] = waterColors(rng, exotic);
      const l = H(rng.range(0.08, 0.35));
      v.sea = rng.range(0.62, 0.74);
      v.colors = [w0, w1, col(l, 0.35, 0.55), col(l, 0.45, 0.35), col(l, 0.3, 0.45), col(l, 0.1, 0.85)];
      pickRelief(v, rng, { 0: 5, 1: 2, 5: 1 });
      if (rng.chance(0.6)) setBiomes(v, rng, exotic, [climX(rng.range(0.45, 0.8)), rng.range(0.6, 1.0), rng.range(0.4, 0.7), rng.range(0.0, 0.25)]);
      else v.ice = rng.range(0.08, 0.2);
      setAtmosphere(v, rng, col(0.58, 0.7, 0.65), rng.range(0.8, 1.2));
      setClouds(v, rng, { cover: rng.range(0.35, 0.6), color: 0xffffff, color2: col(0.6, 0.15, 0.82), cyclones: [0, 3] });
      v.spec = 1;
      break;
    }
    case 'archipielago': {
      const hw = exotic ? rng.range(0.66, 0.74) : rng.range(0.48, 0.53);
      v.sea = rng.range(0.56, 0.64); v.freq = rng.range(2.6, 4.2); v.warp = rng.range(0.1, 0.3);
      v.colors = [col(hw + 0.06, 0.7, 0.2), col(hw, 0.75, 0.5), col(0.12, 0.45, 0.72), col(H(0.28), 0.55, 0.32), col(H(0.3), 0.45, 0.24), col(0.08, 0.2, 0.45)];
      pickRelief(v, rng, { 0: 6, 1: 2 });
      setBiomes(v, rng, exotic, [climX(rng.range(0.65, 0.88)), rng.range(0.5, 0.8), rng.range(0.5, 0.7), rng.range(0.05, 0.25)]);
      setAtmosphere(v, rng, col(0.55, 0.7, 0.68), rng.range(0.8, 1.1));
      setClouds(v, rng, { cover: rng.range(0.3, 0.48), color: 0xffffff, cyclones: [0, 2] });
      v.spec = 1.1;
      break;
    }
    case 'continental': {
      const [w0, w1] = waterColors(rng, exotic);
      v.sea = rng.range(0.44, 0.58); v.freq = rng.range(1.1, 2.0); v.warp = rng.range(0.3, 0.7);
      v.colors = [w0, w1, col(0.12, 0.4, 0.7), col(0.08, 0.2, 0.4), col(0.07, 0.12, 0.5), col(0.6, 0.1, 0.9)];
      pickRelief(v, rng, { 0: 5, 1: 3, 5: 2 });
      setBiomes(v, rng, exotic, [climX(rng.range(0.5, 0.72)), rng.range(0.75, 1.05), rng.range(0.5, 0.8), rng.range(-0.1, 0.15)]);
      setAtmosphere(v, rng, col(0.6, 0.7, 0.66), rng.range(0.9, 1.2));
      setClouds(v, rng, { cover: rng.range(0.35, 0.55), color: 0xffffff, color2: col(0.62, 0.12, 0.8), cyclones: [1, 4] });
      v.spec = 1;
      break;
    }
    case 'vergel': {
      const [w0, w1] = waterColors(rng, exotic);
      v.sea = rng.range(0.42, 0.56);
      v.colors = [w0, w1, col(0.12, 0.4, 0.66), col(0.3, 0.5, 0.3), col(0.33, 0.35, 0.22), col(0.08, 0.15, 0.5)];
      pickRelief(v, rng, { 0: 5, 1: 3, 5: 1 });
      setBiomes(v, rng, exotic, [climX(rng.range(0.55, 0.75)), rng.range(0.55, 0.85), rng.range(0.4, 0.7), rng.range(0.12, 0.32)]);
      setAtmosphere(v, rng, col(0.58, 0.7, 0.68), rng.range(0.8, 1.1));
      setClouds(v, rng, { cover: rng.range(0.4, 0.6), color: 0xffffff, cyclones: [0, 2] });
      v.spec = 0.9;
      break;
    }
    case 'tundra': {
      const w = exotic ? rng.range(0.66, 0.74) : rng.range(0.56, 0.62);
      v.sea = rng.range(0.3, 0.45);
      v.colors = [col(w, 0.35, 0.14), col(w, 0.3, 0.3), col(0.1, 0.2, 0.45), col(0.12, 0.25, 0.33), col(0.1, 0.12, 0.5), col(0.6, 0.1, 0.85)];
      pickRelief(v, rng, { 0: 4, 1: 3, 3: 1 });
      setBiomes(v, rng, exotic, [climX(rng.range(0.22, 0.38)), rng.range(0.4, 0.7), rng.range(0.4, 0.7), rng.range(-0.1, 0.15)]);
      setAtmosphere(v, rng, col(0.6, 0.45, 0.75), rng.range(0.6, 0.9));
      setClouds(v, rng, { cover: rng.range(0.3, 0.5), color: 0xf4f6ff, cyclones: [0, 1] });
      v.spec = 0.6;
      break;
    }
    case 'pantanoso': {
      const w = exotic ? rng.range(0.8, 0.88) : rng.range(0.2, 0.3);
      v.sea = rng.range(0.47, 0.55); v.freq = rng.range(2.2, 3.4);
      v.colors = [col(w, 0.35, 0.12), col(w + 0.02, 0.3, 0.24), col(0.2, 0.3, 0.32), col(0.26, 0.45, 0.2), col(0.21, 0.3, 0.26), col(0.24, 0.15, 0.4)];
      pickRelief(v, rng, { 0: 6, 2: 1 });
      setBiomes(v, rng, exotic, [climX(rng.range(0.62, 0.85)), rng.range(0.3, 0.6), rng.range(0.3, 0.5), rng.range(0.25, 0.45)]);
      setAtmosphere(v, rng, col(0.3, 0.4, 0.65), rng.range(0.8, 1.2));
      setClouds(v, rng, { cover: rng.range(0.5, 0.7), color: col(0.25, 0.08, 0.82), color2: col(0.3, 0.1, 0.62), cyclones: [0, 1] });
      v.spec = 0.45; v.bump = rng.range(0.4, 0.9);
      break;
    }
    case 'volcanico': {
      const h = H(rng.range(0.0, 0.05));
      v.colors = [col(h, 0.1, 0.05), col(h, 0.1, 0.08), col(h, 0.15, 0.1), col(h, 0.12, 0.16), col(h, 0.1, 0.22), col(h, 0.08, 0.3)];
      v.emissive = exotic ? col(rng.range(0.75, 0.9), 1, 0.55) : col(rng.range(0.02, 0.09), 1, 0.55);
      v.lava = rng.range(1.0, 2.2);
      pickRelief(v, rng, { 0: 3, 1: 2, 5: 2, 3: 1 });
      setAtmosphere(v, rng, exotic ? col(0.82, 0.7, 0.5) : col(0.05, 0.8, 0.5), rng.range(0.4, 0.8), { sunset: col(0.02, 0.9, 0.5), airglow: 0.2 });
      v.freq = rng.range(1.6, 2.6); v.bump = rng.range(1.0, 1.8);
      if (rng.chance(0.5)) setClouds(v, rng, { cover: rng.range(0.1, 0.28), color: 0x5a4a48, color2: 0x3a302e, style: 0 });
      break;
    }
    case 'magma': {
      const h = H(rng.range(0.0, 0.04));
      v.colors = [col(h, 0.2, 0.06), col(h, 0.2, 0.08), col(h, 0.15, 0.1), col(h, 0.12, 0.14), col(h, 0.1, 0.18), col(h, 0.08, 0.24)];
      v.relief = 5; v.reliefP = [rng.range(3, 7), rng.range(0.05, 0.15), 0, 0];
      v.magma = rng.range(0.9, 1.4);
      v.emissive = exotic ? col(rng.range(0.75, 0.9), 1, 0.55) : col(rng.range(0.02, 0.08), 1, 0.55);
      setAtmosphere(v, rng, exotic ? col(0.85, 0.8, 0.55) : col(0.05, 0.9, 0.55), rng.range(0.8, 1.2), { sunset: col(0.03, 1, 0.5), airglow: 0 });
      v.bump = rng.range(0.6, 1.0); v.spec = 0.2;
      break;
    }
    case 'invernadero': {
      const h = H(rng.range(0.1, 0.14));
      v.colors = [col(h, 0.2, 0.15), col(h, 0.2, 0.2), col(0.05, 0.3, 0.3), col(0.06, 0.3, 0.38), col(0.07, 0.25, 0.45), col(0.08, 0.2, 0.55)];
      pickRelief(v, rng, { 0: 1, 1: 1, 3: 1 });
      v.octaves = 3;
      setClouds(v, rng, { cover: rng.range(0.94, 1.0), color: col(h, 0.45, 0.82), color2: col(h - 0.03, 0.5, 0.68), style: rng.chance(0.5) ? 1 : 2, cyclones: [0, 1] });
      v.cloudScale = rng.range(1.2, 2.0);
      setAtmosphere(v, rng, col(h, 0.6, 0.7), rng.range(1.2, 1.6), { sunset: col(0.05, 0.8, 0.55), airglow: 0.6 });
      setLightning(v, rng, 0.55);
      break;
    }
    case 'metano': {
      v.colors = [col(0.08, 0.3, 0.06), col(0.06, 0.3, 0.12), col(0.08, 0.35, 0.3), col(0.07, 0.4, 0.38), col(0.09, 0.3, 0.45), col(0.1, 0.2, 0.6)];
      v.sea = rng.range(0.25, 0.4);
      pickRelief(v, rng, { 0: 4, 4: 2, 1: 1 });
      v.dunes = 0.6;
      setAtmosphere(v, rng, col(0.08, 0.8, 0.55), rng.range(1.4, 1.9), { sunset: col(0.05, 0.9, 0.5), airglow: 0.2 });
      setClouds(v, rng, { cover: rng.range(0.55, 0.75), color: col(0.09, 0.6, 0.6), color2: col(0.07, 0.55, 0.5), style: 2 });
      v.spec = 0.8;
      break;
    }
    case 'helado': {
      const h = H(rng.range(0.52, 0.6));
      v.colors = [col(h, 0.5, 0.25), col(h, 0.45, 0.45), col(h, 0.3, 0.7), col(h, 0.25, 0.8), col(h - 0.02, 0.2, 0.88), col(h, 0.1, 0.96)];
      v.sea = rng.chance(0.3) ? rng.range(0.2, 0.3) : -1;
      pickRelief(v, rng, { 0: 3, 3: 3, 5: 2, 4: 1 });
      v.ice = rng.range(0.2, 0.4); v.iceColor = col(h, 0.15, 0.95);
      setAtmosphere(v, rng, col(h, 0.5, 0.75), rng.range(0.25, 0.6), { airglow: 0.2 });
      v.spec = 0.5; v.bump = rng.range(0.5, 1.0); v.iceCracks = 1;
      break;
    }
    case 'gaseoso': {
      const style = exotic ? rng.weighted([['exotico', 4], ['pastel', 2], ['tormenta', 2]]) : rng.weighted([['jupiter', 5], ['saturno', 3], ['tormenta', 1]]);
      v.gasStyle = style;
      v.gasPal = gasPalette(style, rng);
      v.bands = style === 'saturno' ? rng.range(14, 26) : rng.range(8, 20);
      v.bandWarp = style === 'pastel' ? rng.range(0.25, 0.45) : rng.range(0.06, 0.2);
      v.bandSharp = rng.range(0.08, 0.4);
      v.gasSeed = rng.range(0, 100);
      addVortices(v, rng, style === 'tormenta' ? rng.int(4, 6) : rng.int(0, 4), { red: style === 'jupiter' && rng.chance(0.7) });
      v.hex = style === 'saturno' ? (rng.chance(0.5) ? 1 : 0) : (rng.chance(0.08) ? 1 : 0);
      v.hexR = rng.range(0.2, 0.34); v.hexColor = col(rng.range(0.55, 0.65), 0.25, 0.55);
      v.poleColor = col(rng.range(0.55, 0.65), 0.2, 0.4); v.poleAmt = rng.range(0.15, 0.55);
      setAtmosphere(v, rng, new THREE.Color(v.gasPal[0]).lerp(new THREE.Color(0x99aaff), 0.3).getHex(), rng.range(0.6, 1.0), { airglow: 0.2 });
      v.spec = 0; v.bump = 0;
      v.spin = rng.range(0.08, 0.2); v.freq = rng.range(1.2, 2.2);
      break;
    }
    case 'jupiter_caliente': {
      const style = exotic ? 'exotico' : 'caliente';
      v.gasStyle = style;
      v.gasPal = gasPalette(style, rng);
      v.bands = rng.range(6, 12); v.bandWarp = rng.range(0.1, 0.3); v.bandSharp = rng.range(0.2, 0.45); v.gasSeed = rng.range(0, 100);
      addVortices(v, rng, rng.int(0, 2));
      v.thermal = rng.range(0.8, 1.6); v.emissive = exotic ? col(rng.range(0.78, 0.9), 1, 0.5) : col(rng.range(0.03, 0.07), 1, 0.5);
      setAtmosphere(v, rng, exotic ? col(0.85, 0.8, 0.55) : col(0.05, 0.9, 0.55), rng.range(1.0, 1.5), { sunset: col(0.02, 1, 0.5), airglow: 0 });
      v.spec = 0; v.bump = 0;
      v.spin = rng.range(0.02, 0.05); v.freq = rng.range(1.2, 2.0);
      break;
    }
    case 'gigante_helado': {
      const style = exotic ? 'exotico' : rng.weighted([['neptuno', 4], ['urano', 3]]);
      v.gasStyle = style;
      v.gasPal = gasPalette(style, rng);
      v.bands = style === 'urano' ? rng.range(3, 6) : rng.range(5, 12);
      v.bandWarp = style === 'urano' ? rng.range(0.02, 0.05) : rng.range(0.04, 0.1);
      v.bandSharp = rng.range(0.3, 0.5); v.gasSeed = rng.range(0, 100);
      addVortices(v, rng, style === 'neptuno' ? rng.int(1, 4) : rng.int(0, 1), { dark: style === 'neptuno' && rng.chance(0.6) });
      v.poleColor = col(0.55, 0.35, 0.7); v.poleAmt = style === 'urano' ? rng.range(0.2, 0.4) : 0.1;
      setAtmosphere(v, rng, new THREE.Color(v.gasPal[0]).lerp(new THREE.Color(0xaaccff), 0.4).getHex(), rng.range(0.8, 1.2), { airglow: 0.15 });
      v.spec = 0; v.bump = 0;
      v.spin = rng.range(0.07, 0.14); v.freq = rng.range(1.2, 2.0);
      v.tilt = style === 'urano' || rng.chance(0.15) ? rng.range(1.2, 1.6) * (rng.chance(0.5) ? 1 : -1) : v.tilt;
      break;
    }
    case 'mini_neptuno': {
      v.gasStyle = exotic ? 'exotico' : 'bruma';
      v.gasPal = gasPalette(v.gasStyle, rng);
      v.bands = rng.range(4, 9); v.bandWarp = rng.range(0.06, 0.16); v.bandSharp = rng.range(0.3, 0.5); v.gasSeed = rng.range(0, 100);
      v.haze = rng.range(0.15, 0.35);
      setAtmosphere(v, rng, new THREE.Color(v.gasPal[3]).lerp(new THREE.Color(0xffffff), 0.2).getHex(), rng.range(1.2, 1.6), { airglow: 0.15 });
      v.spec = 0; v.bump = 0;
      v.spin = rng.range(0.05, 0.1);
      break;
    }
    default: { // minerales
      const M = MATERIALES[tipo](rng);
      v.material = M;
      pickRelief(v, rng, RELIEF_MINERAL[tipo]);
      v.bump = rng.range(0.9, 1.6);
      v.colors = [col(0.6, 0.3, 0.2), col(0.6, 0.3, 0.35), 0x777777, 0x888888, 0x999999, 0xaaaaaa];
      if (tipo === 'sal') {
        v.sea = rng.range(0.22, 0.38);
        const bh = rng.pick([0.95, 0.5, 0.08, 0.8]);
        v.colors[0] = col(bh, 0.55, 0.4); v.colors[1] = col(bh, 0.6, 0.66); v.spec = 0.9;
        if (rng.chance(0.2)) setDust(v, rng, 0xf0eae6);
        setAtmosphere(v, rng, col(0.6, 0.4, 0.8), rng.range(0.3, 0.6), { airglow: 0.2 });
      } else if (tipo === 'azufre') {
        v.ice = rng.range(0.08, 0.16); v.iceColor = col(0.14, 0.25, 0.92);
        setAtmosphere(v, rng, col(0.6, 0.6, 0.65), rng.range(0.15, 0.35), { airglow: 0.1 });
      } else if (tipo === 'ambar') {
        setAtmosphere(v, rng, col(0.09, 0.8, 0.6), rng.range(0.6, 0.9), { sunset: col(0.06, 0.9, 0.55), airglow: 0.2 });
      } else if (tipo === 'malaquita' || tipo === 'cobre') {
        setAtmosphere(v, rng, col(0.45, 0.5, 0.65), rng.range(0.2, 0.45), { airglow: 0.2 });
      } else {
        setAtmosphere(v, rng, col(rng.range(0.7, 0.8), 0.35, 0.65), rng.range(0.08, 0.25), { airglow: 0.1 });
      }
      break;
    }
  }

  if (!isMoon) {
    const gasType = v.type === 6;
    // Auroras (necesitan atmósfera y magnetosfera)
    const auroraChance = { gaseoso: 0.6, gigante_helado: 0.55, jupiter_caliente: 0.2, mini_neptuno: 0.35, continental: 0.45, vergel: 0.45, oceanico: 0.45, archipielago: 0.35, tundra: 0.55, pantanoso: 0.3, helado: 0.25, desertico: 0.15, rocoso: 0.1, volcanico: 0.15, metano: 0.2, hierro: 0.5, invernadero: 0.2 }[tipo] ?? 0.05;
    if (rng.chance(auroraChance)) {
      const [ah, an] = rng.pick(AURORA_HUES);
      v.aurora = rng.range(0.5, 1.0); v.auroraColor = col(ah, 0.9, 0.6); v.auroraNombre = an;
    }
    // Tormentas eléctricas (solo con nubes o en gigantes)
    const lightningChance = { gaseoso: 0.5, jupiter_caliente: 0.35, gigante_helado: 0.25, mini_neptuno: 0.25, pantanoso: 0.75, oceanico: 0.35, continental: 0.35, vergel: 0.25, archipielago: 0.35, volcanico: 0.4, tundra: 0.1 }[tipo] ?? 0;
    if (!v.lightning && (v.clouds > 0 || gasType)) setLightning(v, rng, lightningChance);
    // Anillos
    const ringChance = { gaseoso: 0.55, gigante_helado: 0.45, mini_neptuno: 0.15, helado: 0.15, jupiter_caliente: 0.02, diamante: 0.2, hierro: 0.12 }[tipo] ?? 0.07;
    if (rng.chance(ringChance)) {
      const kind = tipo === 'gigante_helado' ? (rng.chance(0.6) ? 'oscuro' : 'hielo') : tipo === 'helado' ? 'hielo' : 'polvo';
      v.rings.push(makeRing(rng, kind));
      if (kind === 'oscuro') v.rings[0].outer = v.rings[0].inner + rng.range(0.25, 0.6);
    }
  }
  return v;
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
  sal: ['obsidiana', 'oceanico'], azufre: ['helado'], malaquita: ['cobre'], ambar: ['obsidiana'],
};

const ANOMALIAS = {
  binario: { nombre: 'Planeta doble', descr: 'Orbita junto a {comp}, un compañero de tamaño parecido, alrededor de un centro común. Los dos se muestran siempre la misma cara.' },
  triple: { nombre: 'Sistema triple', descr: 'Forma un trío con {comp} y {comp2}, encajados en órbitas que en teoría no deberían ser estables.' },
  roseta: { nombre: 'Roseta de Klemperer', descr: 'Tres mundos casi gemelos giran en formación de triángulo perfecto, como un tiovivo celeste.' },
  contacto: { nombre: 'Planetas en contacto', descr: 'Está fundido con {comp}: dos mundos que se tocan y comparten un cinturón de niebla.' },
  puente: { nombre: 'Puente de materia', descr: 'Un río de materia fluye de {comp} hacia él a través del vacío.' },
  cola: { nombre: 'Cola de evaporación', descr: 'Su estrella le arranca la atmósfera y la estira en una cola larga, como la de un cometa.' },
  anilloPolar: { nombre: 'Anillo polar', descr: 'Sus anillos giran de polo a polo, algo que ningún modelo sabe explicar.' },
  dobleAnillo: { nombre: 'Anillos cruzados', descr: 'Tiene dos sistemas de anillos con inclinaciones distintas que se cruzan en el cielo.' },
  impacto: { nombre: 'Gran cráter de impacto', descr: 'Una cuenca de impacto gigantesca, rodeada de rayos de material eyectado, domina un hemisferio.' },
  hexagono: { nombre: 'Hexágono polar', descr: 'Sobre su polo norte gira una corriente en chorro con forma de hexágono perfecto.' },
  retrogrado: { nombre: 'Rotación retrógrada', descr: 'Gira al revés que casi todos sus vecinos: allí el sol sale por el oeste.' },
};
const anom = (k, vars = {}) => ({ clave: k, nombre: ANOMALIAS[k].nombre, descripcion: fill(ANOMALIAS[k].descr, vars) });

function companionTipo(arng, tipo, gas) {
  const rel = arng.weighted([['gemelo', 4], ['opuesto', 3], ['libre', 3]]);
  if (rel === 'gemelo') return { tipo, rel };
  if (rel === 'opuesto' && OPUESTOS[tipo]) return { tipo: arng.pick(OPUESTOS[tipo]), rel };
  const pool = Object.entries(listPlanetTypes()).filter(([, t]) => !!t.gas === !!gas);
  return { tipo: arng.weighted(pool.map(([k, t]) => [k, t.peso ?? 1])), rel: 'libre' };
}

function buildMultiple(modo, ctx) {
  const { seed, tipo, gas, radioKm, masaTierras, arng, opts, nombre } = ctx;
  const nComp = modo === 'roseta' || modo === 'triple' ? 2 : 1;
  const comps = [];
  for (let i = 0; i < nComp; i++) {
    const { tipo: ct, rel } = companionTipo(arng, tipo, gas);
    const rr = modo === 'roseta' ? arng.range(0.82, 1.0) : modo === 'contacto' ? arng.range(0.5, 0.95) : i === 0 ? arng.range(0.4, 1.0) : arng.range(0.25, 0.7);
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
    const d = (1 + c0.escala) * arng.range(0.82, 0.9);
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
  comps.forEach((c, i) => Object.assign(c, geo[i]));

  const periodoInterno = modo === 'contacto' ? arng.range(70, 110) : modo === 'roseta' ? arng.range(40, 70) : arng.range(28, 55);
  const periodoExterno = arng.range(80, 130);
  const inclinacion = arng.range(-0.15, 0.15);
  const inclinacionExterna = arng.range(-0.4, 0.4);

  // Periodo físico del par interno (Kepler)
  const m1 = masaTierras * 5.972e24;
  const m2 = (c0.spec.meta?.masaTierras ?? masaTierras * c0.escala ** 3) * 5.972e24;
  const aKm = c0.distancia * radioKm;
  const periodoHoras = (2 * Math.PI * Math.sqrt(aKm ** 3 / (6.674e-20 * (m1 + m2)))) / 3600;

  let puente = null;
  if ((modo === 'binario' || modo === 'contacto') && arng.chance(0.4)) {
    const dv = c0.spec.visual;
    let color = 0x99ccff;
    if (dv) {
      if (dv.emissive && dv.emissive !== 0) color = dv.emissive;
      else if (dv.type === 6) color = dv.atmoColor;
      else if (dv.sea > 0) color = dv.colors[1];
      else color = dv.atmoColor ?? color;
    }
    puente = { donante: 0, color, velocidad: arng.range(0.08, 0.16) };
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

function moonSpec(rng, planetName, i, giant) {
  const tipo = rng.weighted([['rocoso', 6], ['helado', giant ? 6 : 2], ['volcanico', giant ? 1.5 : 0.6], ['desertico', 1], ['tundra', giant ? 0.5 : 0.3],
    ['oceanico', 0.25], ['azufre', giant ? 1.5 : 0.2], ['metano', giant ? 0.8 : 0.1], ['hierro', 0.4], ['sal', 0.3], ['diamante', 0.2]]);
  const r = giant ? rng.range(0.04, 0.16) : rng.range(0.08, 0.27);
  const nombre = rng.chance(0.5) ? makeWord(rng, 2, 2) : `${planetName.split(' ')[0]} ${String.fromCharCode(98 + i)}`;
  return { nombre, tipo, radio: r, distancia: 0, periodo: 0, inclinacion: rng.range(-0.3, 0.3) + (rng.chance(0.08) ? rng.range(0.5, 1.2) : 0), fase: rng.range(0, Math.PI * 2), seed: Math.floor(rng() * 1e9).toString(36) };
}

/**
 * Especificación de un planeta sin crear nada en GPU.
 * opts: { tipo, zona, temperatura, radioKm, lunas, acopladoMarea, contexto, civilizacion, multiple, anomalias }
 */
export function planetSpec(seedIn, opts = {}) {
  const seed = normalizeSeed(seedIn);
  const tipo = resolveTipo(seed, opts);
  if (OWNER[tipo]) return OWNER[tipo].planetSpec(seed, { ...opts, tipo });

  const T = PLANET_TYPES[tipo];
  const P = PHYS[tipo];
  const rng = makeRng(seed, 'meta');
  const nombre = makePlanetName(rng);
  const designacion = `MKV-${rng.int(1000, 9999)}${rng.pick(['b', 'c', 'd', 'e', 'f'])}`;
  const sector = `${makeWord(rng, 2, 2)}-${rng.int(1, 12)}`;
  const gas = T.gas;

  let radioKm = Math.round(rng.logRange(P.r[0], P.r[1]));
  if (Number.isFinite(opts.radioKm) && opts.radioKm > 0) radioKm = Math.round(opts.radioKm);
  const densidad = +rng.range(...P.d).toFixed(2);
  const rRel = radioKm / 6371;
  const masaRaw = (densidad / 5.514) * rRel ** 3;
  const masaTierras = +masaRaw.toFixed(masaRaw > 50 ? 0 : masaRaw < 0.01 ? 4 : 2);
  const gravedad = +((densidad / 5.514) * rRel).toFixed(2);
  const velocidadEscape = +(11.19 * Math.sqrt(masaRaw / rRel)).toFixed(1);
  const tRand = Math.round(rng.range(...P.t));
  const temperatura = Number.isFinite(opts.temperatura) ? Math.round(opts.temperatura) : tRand;
  let acopladoMarea = !!opts.acopladoMarea;
  const diaRand = +rng.range(...P.dia).toFixed(1);
  let nLunas = rng.weighted(MOON_COUNT[tipo] ?? [[0, 5], [1, 4], [2, 2], [3, 1]]);
  if (Number.isFinite(opts.lunas)) nLunas = Math.max(0, Math.min(8, Math.round(opts.lunas)));

  const habBase = P.hab + rng.range(-8, 8);
  const tempFactor = gas ? 1 : Math.exp(-(((temperatura - 15) / 38) ** 2));
  const gravFactor = gas ? 1 : Math.exp(-(((Math.log2(Math.max(gravedad, 0.05))) / 1.6) ** 2));
  const habitabilidad = gas ? rng.int(0, 2) : Math.max(0, Math.min(99, Math.round(habBase * tempFactor * gravFactor)));
  const estado = rng.pick(['Sin explorar', 'Sin explorar', 'Observado desde órbita', 'Sondeado', 'Visitado una vez']);
  const atmosfera = rng.pick(ATMOS[tipo]);
  const giant = gas && tipo !== 'mini_neptuno';

  // Aspecto (flujo aleatorio propio)
  const vrng = makeRng(seed, 'visual');
  const visual = visualFor(tipo, vrng, false, { temperatura: Number.isFinite(opts.temperatura) ? temperatura : undefined });
  visual.rot0 = makeRng(seed, 'rot')() * Math.PI * 2;

  // Anomalías (flujo aleatorio propio)
  const anomalias = [];
  let multiple = null;
  let loreVars = {};
  if (!opts._companero && opts.anomalias !== false) {
    const arng = makeRng(seed, 'anomalia');
    const roll = arng();
    if (opts.multiple !== false) {
      const modo = roll < 0.015 ? 'contacto' : roll < 0.035 ? 'roseta' : roll < 0.055 ? 'triple' : roll < 0.155 ? 'binario' : null;
      if (modo) {
        multiple = buildMultiple(modo, { seed, tipo, gas, radioKm, masaTierras: masaRaw, arng, opts, nombre });
        loreVars = multiple.vars;
        anomalias.push(anom(modo, loreVars));
        if (multiple.visual.puente) anomalias.push(anom('puente', loreVars));
        acopladoMarea = true;
        visual.spin = 0;
      }
    }
    const tailChance = tipo === 'jupiter_caliente' ? 0.55 : tipo === 'magma' ? 0.35 : tipo === 'volcanico' ? 0.12 : temperatura > 450 ? 0.25 : 0;
    if (arng.chance(tailChance)) {
      const tc = arng.pick([0xffb347, 0xff7fbf, 0x9fd8ff, visual.atmoColor]);
      visual.cola = { color: tc, longitud: arng.range(4, 9), cantidad: arng.int(900, 1600) };
      anomalias.push(anom('cola'));
    }
    if (visual.rings.length && arng.chance(0.06)) {
      visual.rings[0].tilt = Math.PI / 2 + arng.range(-0.15, 0.15);
      anomalias.push(anom('anilloPolar'));
    } else if (!visual.rings.length && arng.chance(0.015)) {
      const R = makeRing(arng);
      R.tilt = Math.PI / 2 + arng.range(-0.15, 0.15);
      visual.rings.push(R);
      anomalias.push(anom('anilloPolar'));
    }
    if (visual.rings.length === 1 && arng.chance(0.07)) {
      const R0 = visual.rings[0];
      const R = makeRing(arng);
      R.inner = R0.outer + arng.range(0.2, 0.5); R.outer = R.inner + arng.range(0.3, 0.8);
      R.tilt = R0.tilt + arng.range(0.5, 1.1) * (arng.chance(0.5) ? 1 : -1); R.yaw = arng.range(0, Math.PI);
      visual.rings.push(R);
      anomalias.push(anom('dobleAnillo'));
    }
    if (!gas && arng.chance(0.08)) {
      const d = randomDir(arng, -0.7, 0.7);
      visual.impact = [d[0], d[1], d[2], arng.range(0.25, 0.5)];
      visual.impactRays = arng.chance(0.7) ? 1 : 0;
      anomalias.push(anom('impacto'));
    }
    if (visual.hex) anomalias.push(anom('hexagono'));
    if (!acopladoMarea && arng.chance(0.06)) {
      visual.spin = -Math.abs(visual.spin);
      anomalias.push(anom('retrogrado'));
    }
  }
  if (acopladoMarea) visual.spin = 0;
  if (multiple) nLunas = Math.min(nLunas, 2);

  const lunas = [];
  for (let i = 0; i < nLunas; i++) lunas.push(moonSpec(rng, nombre, i, giant));

  const periodoOrbital = opts.contexto?.periodoDias;
  const duracionDia = multiple ? +multiple.meta.periodoHoras.toFixed(1)
    : acopladoMarea ? +((periodoOrbital ?? rng.range(3, 40)) * 24).toFixed(1) : diaRand;

  // Lore
  const lunasTxt = nLunas === 0 ? 'nada que se vea' : nLunas === 1 ? 'su única luna' : `sus ${nLunas} lunas`;
  const vars = { ciclo: rng.int(212, 989), sonda: rng.pick(SONDAS), pulso: rng.int(3, 41), lugar: rng.pick(LUGARES[tipo]), lunasTxt, aurora: visual.auroraNombre, n: nLunas, ...loreVars };
  const lore = [fill(rng.pick(ORIGEN), vars), fill(rng.pick(DESCR[tipo]), vars)];
  if (anomalias.length) lore.push(anomalias[0].descripcion);
  const rasgos = [];
  if (visual.aurora) rasgos.push(RASGO_AURORA);
  if (visual.lightning) rasgos.push(RASGO_RAYOS);
  if (visual.rings.length) rasgos.push(RASGO_ANILLOS);
  if (nLunas >= 4) rasgos.push(RASGO_MUCHAS_LUNAS);
  if (visual.cyclones.length) rasgos.push(RASGO_HURACAN);
  if (visual.dust) rasgos.push(RASGO_POLVO);
  if (rasgos.length && rng.chance(0.75)) lore.push(fill(rng.pick(rng.pick(rasgos)), vars));
  if (opts.contexto?.estrella) {
    const c = opts.contexto;
    const dist = Number.isFinite(c.aUA) ? ` a ${c.aUA.toLocaleString('es-ES', { maximumFractionDigits: 2 })} UA` : '';
    lore.push(acopladoMarea && !multiple ? `Orbita ${c.estrella}${dist} mostrándole siempre la misma cara.` : `Orbita ${c.estrella}${dist}${c.periodoDias ? `, con un año de ${Math.round(c.periodoDias).toLocaleString('es-ES')} días` : ''}.`);
  } else if (acopladoMarea && !multiple && !opts._companero) lore.push('Siempre muestra la misma cara a su estrella: un lado de día eterno y otro de noche sin fin.');
  lore.push(fill(rng.pick(LEYENDAS), vars));
  if (rng.chance(0.55)) lore.push(rng.pick(CONSEJOS));

  const etiquetas = [];
  if (!gas && masaRaw > 2 && masaRaw < 10) etiquetas.push('Supertierra');
  if (!gas && masaRaw < 0.05) etiquetas.push('Mundo enano');
  if (gas && masaRaw > 600) etiquetas.push('Supergigante');
  if (acopladoMarea && !multiple) etiquetas.push('Acoplado por marea');
  if (visual.rings.length) etiquetas.push('Con anillos');
  if (visual.aurora) etiquetas.push('Auroras');
  if (visual.lightning) etiquetas.push('Tormentas eléctricas');
  if (visual.cyclones.length) etiquetas.push('Huracanes');
  if (visual.dust) etiquetas.push('Tormentas de polvo');
  if (visual.biomes) etiquetas.push('Varios biomas');

  const meta = {
    seed, nombre, designacion, sector, tipo, tipoNombre: T.nombre, familia: T.familia, origen: 'nucleo',
    composicion: P.comp, relieve: gas ? null : RELIEF_NOMBRE[visual.relief],
    radioKm, radioTierras: +rRel.toFixed(rRel < 1 ? 3 : 2), escalaVisual: +Math.min(3.4, Math.max(0.28, rRel ** 0.42)).toFixed(3),
    densidad, masaTierras, gravedad, gravedadDesc: gravityLabel(gravedad), velocidadEscape,
    temperatura, duracionDia, duracionDiaTexto: duracionDia >= 72 ? `${(duracionDia / 24).toLocaleString('es-ES', { maximumFractionDigits: 1 })} días` : `${duracionDia.toLocaleString('es-ES')} h`,
    acopladoMarea, rotacionRetrograda: visual.spin < 0, atmosfera, habitabilidad, estado,
    lunas: [], anillos: visual.rings.length > 0, auroras: !!visual.aurora, tormentasElectricas: !!visual.lightning,
    anomalias, sistemaMultiple: multiple ? multiple.meta : null,
    etiquetas, lore: lore.join(' '), loreFrases: lore,
    contexto: opts.contexto ?? null, civilizacion: opts.civilizacion ?? null,
  };
  if (multiple) visual.multiple = multiple.visual;

  // Lunas: órbitas en radios del planeta (planeta = 1); con compañeros, por fuera de ellos
  let dist = visual.rings.length ? Math.max(...visual.rings.map((r) => r.outer)) + 0.45 : 1.75;
  if (multiple) dist = Math.max(dist, ...multiple.visual.companeros.map((c) => c.distancia + c.escala)) + 0.9;
  visual.moons = lunas.map((m) => {
    dist += vrng.range(0.45, 0.85) + m.radio * 2;
    m.distancia = +dist.toFixed(2);
    m.periodo = +(Math.pow(dist, 1.5) * vrng.range(5, 8)).toFixed(1); // segundos de animación por vuelta
    const mv = visualFor(m.tipo, makeRng(m.seed, 'visual'), true);
    mv.clouds = 0; mv.dust = 0; mv.atmoStrength *= 0.25; mv.octaves = 3; mv.bump *= 0.6; mv.freq *= 0.75; mv.spin = 0.02; mv.rings = []; mv.biomes = 0;
    meta.lunas.push({ nombre: m.nombre, tipo: m.tipo, tipoNombre: PLANET_TYPES[m.tipo].nombre, radioKm: Math.round(radioKm * m.radio), periodoDias: +(m.periodo * 1.7).toFixed(1), distanciaRadios: m.distancia });
    return { ...m, visual: mv };
  });
  return { meta, visual };
}

/* ================================================================== */
/*  GLSL                                                                */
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

// Ayudas con prefijo ph_ para no chocar con las de otros módulos
const PH_GLSL = /* glsl */`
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
vec4 ph_voronoi(vec3 x){
  vec3 i=floor(x);vec3 f=fract(x);
  float f1=8.0,f2=8.0,id1=0.0,id2=0.0;
  for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int l=-1;l<=1;l++){
    vec3 b=vec3(float(l),float(j),float(k));
    vec3 h=ph_hash33(i+b);
    vec3 r=b+h-f;
    float d=dot(r,r);
    if(d<f1){f2=f1;id2=id1;f1=d;id1=h.x;}
    else if(d<f2){f2=d;id2=h.x;}
  }
  return vec4(sqrt(f1),sqrt(f2),id1,id2);
}
float ph_ridged(vec3 p,int oct){
  float s=0.0,a=0.5,w=1.0,nrm=0.0;
  for(int i=0;i<8;i++){
    if(i>=oct)break;
    float r=1.0-abs(snoise(p));
    r*=r;r*=w;
    w=clamp(r*2.0,0.0,1.0);
    s+=r*a;nrm+=a;
    p=p*2.07+vec3(3.1,1.7,5.3);a*=0.5;
  }
  return s/nrm;
}
float ph_craters(vec3 n,vec3 off,float density,float depth,int scales){
  float h=0.0;float sc=density;float dp=depth;
  for(int s=0;s<3;s++){
    if(s>=scales)break;
    vec3 x=n*sc+off+vec3(float(s)*17.3);
    vec3 i=floor(x);vec3 f=fract(x);
    for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int l=-1;l<=1;l++){
      vec3 b=vec3(float(l),float(j),float(k));
      vec3 hh=ph_hash33(i+b);
      if(hh.z>0.5)continue;
      float d=length(b+hh-f);
      float rad=0.16+0.3*hh.y;
      float q=d/rad;
      if(q<1.7){
        float rim=exp(-(q-1.0)*(q-1.0)*14.0)*0.3;
        float prof=q<1.0?(q*q-1.0)*0.75+rim:rim*smoothstep(1.7,1.0,q);
        h+=prof*dp;
      }
    }
    sc*=2.3;dp*=0.5;
  }
  return h;
}
`;

const HEIGHT_CORE = /* glsl */`
float planetHeightStyled(vec3 n,vec3 so,float freq,float warp,int oct,int relief,vec4 rp,vec4 impact){
  vec3 p=n*freq+so;
  vec3 wv=vec3(snoise(p+vec3(1.7)),snoise(p+vec3(8.3)),snoise(p+vec3(3.1)));
  vec3 q=p+wv*warp;
  float h=fbm(q,oct)*0.5+0.5;
  if(relief==1){
    float r=ph_ridged(q*0.9+vec3(5.0),oct);
    h=h*0.55+0.1+r*rp.y*0.75;
  }else if(relief==2){
    float hs=h*rp.x;
    float fl=floor(hs);
    h=(fl+smoothstep(0.5-rp.y,0.5+rp.y,hs-fl))/rp.x;
  }else if(relief==3){
    h=h*0.75+0.12+ph_craters(n,so*0.37,rp.x,rp.y,oct>=6?3:(oct>=4?2:1));
  }else if(relief==4){
    float c=1.0-abs(snoise(p*rp.x+wv*0.8));
    float c2=1.0-abs(snoise(p*rp.x*2.3+wv*1.3+vec3(7.0)));
    h-=(pow(c,12.0)+pow(c2,16.0)*0.6)*rp.y;
  }else if(relief==5){
    vec4 v=ph_voronoi(n*rp.x+so*0.05);
    h=0.22+v.z*0.55+(h-0.5)*0.45;
    h+=smoothstep(0.12,0.0,v.y-v.x)*rp.y*(0.6+0.4*snoise(p*3.0));
  }
  if(impact.w>0.0){
    float d=acos(clamp(dot(n,impact.xyz),-1.0,1.0))/impact.w;
    float bowl=d<1.0?(d*d-1.0)*0.32:0.0;
    float rim=exp(-(d-1.0)*(d-1.0)*22.0)*0.16;
    float peak=exp(-d*d*36.0)*0.12;
    h+=bowl+rim+peak;
  }
  return clamp((h-0.5)*1.6+0.5,0.0,1.0);
}
float planetHeight(vec3 n,vec3 so,float freq,float warp,int oct){
  return planetHeightStyled(n,so,freq,warp,oct,0,vec4(0.0),vec4(0.0));
}
`;

/**
 * Altura del terreno (0..1) en el punto unitario n. Requiere NOISE_GLSL antes.
 * planetHeightStyled(n, uSeedOffset, uFreq, uWarp, uOctaves, uRelief, uReliefP, uImpact) es exactamente la que
 * pinta la superficie (tierra = h > uSea). planetHeight(n, so, freq, warp, oct) es la de la v2 (relieve continental).
 */
export const HEIGHT_GLSL = PH_GLSL + HEIGHT_CORE;

const CLOUD_UNIFORMS = /* glsl */`
uniform float uCloudCover;uniform float uCloudScale;uniform float uCloudStyle;uniform vec3 uCloudSeed;
uniform vec4 uCyclones[4];uniform int uCycloneN;
`;
const CLOUD_GLSL = /* glsl */`
vec3 cloudSwirl(vec3 n){
  vec3 m=n;
  for(int i=0;i<4;i++){
    if(i>=uCycloneN)break;
    vec4 c=uCyclones[i];
    vec3 cd=normalize(c.xyz);
    float R=abs(c.w);
    float d=length(m-cd);
    float th=sign(c.w)*6.0*exp(-d/(R*0.6))*smoothstep(R*2.2,R*0.6,d);
    float cs=cos(th),sn=sin(th);
    m=m*cs+cross(cd,m)*sn+cd*dot(cd,m)*(1.0-cs);
  }
  return m;
}
float cloudDensity(vec3 n,float t,int oct){
  vec3 m=cloudSwirl(n);
  vec3 p=m*uCloudScale+uCloudSeed+vec3(0.0,0.0,t*0.01);
  vec3 w=vec3(snoise(p*0.7),snoise(p*0.7+5.2),snoise(p*0.7+9.1));
  vec3 q=p+w*0.35;
  if(uCloudStyle>0.5&&uCloudStyle<1.5)q=vec3(q.x*0.55,q.y*4.0,q.z*0.55);
  float c=fbm(q,oct)*0.5+0.5;
  float a=smoothstep(1.0-uCloudCover,1.0-uCloudCover+0.22,c);
  if(uCloudStyle>1.5)a=mix(a,clamp((0.45+0.55*c)*uCloudCover*1.15,0.0,1.0),0.75);
  for(int i=0;i<4;i++){
    if(i>=uCycloneN)break;
    vec4 cc=uCyclones[i];
    vec3 cd=normalize(cc.xyz);
    float R=abs(cc.w);
    float d=length(n-cd);
    a=max(a,smoothstep(0.38,0.72,c)*exp(-d/(R*1.1))*1.25);
    a*=smoothstep(R*0.04,R*0.12,d);
  }
  return clamp(a,0.0,1.0);
}
`;

// Relámpagos: células de tormenta con su propia fase; destello rápido, re-golpes y caída suave
const FLASH_GLSL = /* glsl */`
float flashAt(vec3 n,float t,float rate){
  vec3 x=n*5.0;
  vec3 i=floor(x);
  float best=0.0;
  for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int l=-1;l<=1;l++){
    vec3 g=i+vec3(float(l),float(j),float(k));
    vec3 h=ph_hash33(g+vec3(13.1,7.7,3.3));
    vec3 cdir=normalize(g+h);
    float d=length(n-cdir);
    if(d>0.25)continue;
    float tt=t*rate*(0.6+0.8*h.z)+h.y*17.0;
    float slot=floor(tt);
    float f=tt-slot;
    float on=step(ph_hash13(g+vec3(slot*1.7,slot*0.31,slot*2.9)),0.16);
    float env=exp(-f*24.0)+0.55*exp(-(f-0.09)*28.0)*step(0.09,f)+0.3*exp(-(f-0.21)*32.0)*step(0.21,f);
    float rad=0.03+0.035*h.x;
    best=max(best,on*env*exp(-d*d/(rad*rad)));
  }
  return best;
}
`;

const SURFACE_VERT = /* glsl */`
varying vec3 vObj;
varying vec3 vNormalV;
varying vec3 vViewPos;
varying vec3 vWorld;
varying vec3 vT1;
varying vec3 vT2;
void main(){
  vObj=normalize(position);
  vec3 up=abs(vObj.y)>0.99?vec3(1.0,0.0,0.0):vec3(0.0,1.0,0.0);
  vec3 t1=normalize(cross(up,vObj));
  vec3 t2=cross(vObj,t1);
  vT1=normalMatrix*t1;
  vT2=normalMatrix*t2;
  vNormalV=normalize(normalMatrix*normal);
  vec4 w=modelMatrix*vec4(position,1.0);
  vWorld=w.xyz;
  vec4 mv=viewMatrix*w;
  vViewPos=mv.xyz;
  gl_Position=projectionMatrix*mv;
}`;

const SURFACE_FRAG = /* glsl */`
uniform int uType;
uniform vec3 uSeedOffset;uniform float uFreq;uniform int uOctaves;uniform float uWarp;
uniform int uRelief;uniform vec4 uReliefP;uniform vec4 uImpact;uniform float uImpactRays;
uniform float uSea;uniform vec3 uColors[6];
uniform float uIce;uniform vec3 uIceColor;
uniform vec3 uEmissive;uniform float uLava;uniform float uMagma;uniform float uDunes;uniform float uIceCracks;
uniform float uBiomes;uniform vec3 uBiome[9];uniform vec3 uRock;uniform vec4 uClimate;
uniform float uMatOn;uniform int uMatPattern;uniform vec3 uMatBase;uniform vec3 uMatAlt;uniform float uMatAltAmt;
uniform float uMatMetal;uniform float uMatRough;uniform float uMatBands;uniform float uMatSparkle;uniform float uMatSparkleScale;
uniform float uMatTrans;uniform float uMatIrid;uniform vec3 uMatEmissive;uniform vec3 uEnvLow;uniform vec3 uEnvHigh;
uniform float uCity;uniform float uCityThr;uniform vec3 uCityColor;
uniform float uBands;uniform float uBandWarp;uniform float uBandSharp;uniform vec3 uGasPal[5];uniform float uGasSeed;
uniform vec4 uVort[6];uniform vec3 uVortCol[6];uniform int uVortN;
uniform float uHex;uniform float uHexR;uniform vec3 uHexColor;uniform vec3 uPoleColor;uniform float uPoleAmt;
uniform float uThermal;uniform float uHaze;
uniform float uBump;uniform float uSpec;uniform float uAmbient;
uniform vec3 uAtmoColor;uniform float uAtmoStrength;uniform vec3 uSunsetColor;
uniform float uAurora;uniform vec3 uAuroraColor;
uniform float uLightning;uniform vec3 uLightningColor;uniform float uStormRate;
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uLightObj;uniform float uTime;
uniform float uRingOn;uniform vec3 uRingCenter;uniform vec3 uRingNormal;uniform float uRingInner;uniform float uRingOuter;uniform float uRingOpacity;
uniform float uCloudRel;
uniform vec4 uOcc[6];uniform int uOccN;
${CLOUD_UNIFORMS}
varying vec3 vObj;
varying vec3 vNormalV;
varying vec3 vViewPos;
varying vec3 vWorld;
varying vec3 vT1;
varying vec3 vT2;
${NOISE_GLSL}
${PH_GLSL}
${HEIGHT_CORE}
${CLOUD_GLSL}
${FLASH_GLSL}
vec3 ramp4(vec3 a,vec3 b,vec3 c,vec3 d,float t){
  t=clamp(t,0.0,1.0);
  if(t<0.33)return mix(a,b,t/0.33);
  if(t<0.66)return mix(b,c,(t-0.33)/0.33);
  return mix(c,d,(t-0.66)/0.34);
}
float tent(float x){return max(0.0,1.0-abs(x));}
float biomeTemp(vec3 n,vec3 p,float h){
  float sl=max(uSea,0.0);
  float alt=max(h-sl,0.0)/max(1.0-sl,0.05);
  return uClimate.x-pow(abs(n.y),1.5)*uClimate.y-alt*uClimate.z+snoise(p*0.9+vec3(4.0))*0.07;
}
vec3 biomeColor(vec3 n,vec3 p,float h,float temp){
  float sl=max(uSea,0.0);
  float lat=abs(n.y);
  float alt=max(h-sl,0.0)/max(1.0-sl,0.05);
  float moist=fbm(p*0.55+vec3(11.0,3.0,7.0),3)*0.5+0.5+uClimate.w;
  if(uSea>0.0)moist+=(1.0-smoothstep(0.0,0.12,h-uSea))*0.18;
  moist-=exp(-pow((lat-0.42)*5.0,2.0))*0.2;
  float tt=clamp(temp,0.0,1.0)*2.0;
  float mm=clamp(moist,0.0,1.0)*2.0;
  vec3 c=vec3(0.0);
  for(int ti=0;ti<3;ti++){
    float wt=tent(tt-float(ti));
    if(wt<=0.0)continue;
    for(int mi=0;mi<3;mi++){
      float wm=tent(mm-float(mi));
      if(wm<=0.0)continue;
      c+=uBiome[ti*3+mi]*wt*wm;
    }
  }
  c=mix(c,uRock,smoothstep(0.5,0.85,alt)*0.85);
  c*=0.9+0.2*(snoise(p*6.0)*0.5+0.5);
  return c;
}
vec3 gasSwirl(vec3 n){
  vec3 m=n;
  for(int i=0;i<6;i++){
    if(i>=uVortN)break;
    vec4 v=uVort[i];vec3 c=normalize(v.xyz);float R=abs(v.w);
    float d=length(m-c);
    float th=sign(v.w)*4.0*exp(-d/(R*0.7))*smoothstep(R*1.6,R*0.4,d);
    float cs=cos(th),sn=sin(th);
    m=m*cs+cross(c,m)*sn+c*dot(c,m)*(1.0-cs);
  }
  return m;
}
vec3 gasBand(float i){
  float hsh=fract(sin(i*12.9898+uGasSeed*78.233)*43758.5453);
  int k=int(floor(hsh*5.0));
  vec3 c=uGasPal[0];
  for(int j=0;j<5;j++){if(j==k)c=uGasPal[j];}
  return c;
}
float ringShadowAt(vec3 P,vec3 Lw){
  if(uRingOn<0.5)return 0.0;
  float den=dot(Lw,uRingNormal);
  if(abs(den)<1e-4)return 0.0;
  float tt=dot(uRingCenter-P,uRingNormal)/den;
  if(tt<=0.0)return 0.0;
  float rr=length(P+Lw*tt-uRingCenter);
  float w=uRingOuter-uRingInner;
  float band=smoothstep(uRingInner,uRingInner+0.05*w,rr)*smoothstep(uRingOuter,uRingOuter-0.08*w,rr);
  return band*uRingOpacity*(0.55+0.25*sin(rr*60.0));
}
float occluderShadow(vec3 P,vec3 Lw){
  float s=0.0;
  for(int i=0;i<6;i++){
    if(i>=uOccN)break;
    vec4 o=uOcc[i];
    vec3 oc=o.xyz-P;
    if(length(oc)<o.w*1.03)continue;
    float t=dot(oc,Lw);
    if(t<=0.0)continue;
    float d=sqrt(max(dot(oc,oc)-t*t,0.0));
    float pen=o.w*0.08+t*0.012;
    s=max(s,1.0-smoothstep(o.w-pen,o.w+pen,d));
  }
  return s;
}
void main(){
  vec3 n=normalize(vObj);
  vec3 p=n*uFreq+uSeedOffset;
  vec3 N=normalize(vNormalV);
  vec3 V=normalize(-vViewPos);
  vec3 Lw=normalize(uLightDir);
  vec3 L=normalize((viewMatrix*vec4(Lw,0.0)).xyz);
  float ndl=dot(N,L);
  float night=1.0-smoothstep(-0.12,0.12,ndl);
  vec3 col=vec3(0.5);vec3 emis=vec3(0.0);
  float h=0.5,specMask=0.0,land=0.0,cap=0.0,temp=0.5,stormMask=0.0,lum=0.5,metal=0.0,rough=0.6;
  vec3 Nb=N;
  bool gas=uType==6;
  float sl=max(uSea,0.0);
  if(gas){
    vec3 m=gasSwirl(n);
    vec3 q=vec3(m.x*1.3,m.y*5.0,m.z*1.3)*uFreq+uSeedOffset+vec3(uTime*0.004,0.0,0.0);
    float w=fbm(q,5);
    float shear=fbm(vec3(m.x*3.0,m.y*14.0,m.z*3.0)*uFreq+uSeedOffset*1.3+vec3(0.0,0.0,uTime*0.006),3);
    float lat=asin(clamp(m.y,-1.0,1.0));
    float bc=lat/3.14159*uBands+w*uBandWarp*4.0+shear*uBandWarp*1.5;
    float bi=floor(bc);float bf=bc-bi;
    col=mix(gasBand(bi),gasBand(bi+1.0),smoothstep(1.0-uBandSharp,1.0,bf));
    col*=0.93+0.1*snoise(vec3(m.x*4.0,m.y*60.0,m.z*4.0)+uSeedOffset);
    lum=dot(col,vec3(0.299,0.587,0.114));
    stormMask=smoothstep(0.6,0.25,lum)*smoothstep(0.0,0.35,abs(shear));
    float pol=smoothstep(0.72,0.95,abs(n.y));
    col=mix(col,uPoleColor*(0.85+0.3*(fbm(n*9.0+uSeedOffset,3)*0.5+0.5)),pol*uPoleAmt);
    for(int i=0;i<6;i++){
      if(i>=uVortN)break;
      vec4 vv=uVort[i];vec3 c=normalize(vv.xyz);float R=abs(vv.w);
      vec3 east=normalize(cross(vec3(0.0,1.0,0.0),c)+vec3(0.0001,0.0,0.0));
      vec3 north=cross(c,east);
      vec3 dv=n-c;
      float d=length(vec2(dot(dv,east)*0.55,dot(dv,north)));
      float core=smoothstep(R,R*0.55,d);
      float ring=clamp(smoothstep(R*1.25,R,d)-core,0.0,1.0);
      float inner=fbm(m*9.0+uSeedOffset,3)*0.5+0.5;
      col=mix(col,uVortCol[i]*(0.8+0.35*inner),core*0.9);
      col=mix(col,col*0.78,ring*0.5);
    }
    if(uHex>0.0&&n.y>0.0){
      float colat=acos(clamp(n.y,-1.0,1.0));
      float ang=atan(n.z,n.x)+uTime*0.003;
      float sector=mod(ang,1.0471976)-0.5235988;
      float hr=uHexR/cos(sector);
      float edge=smoothstep(0.03,0.0,abs(colat-hr));
      float inside=smoothstep(hr+0.01,hr-0.01,colat);
      col=mix(col,uHexColor,inside*0.45*uHex);
      col=mix(col,uHexColor*1.3,edge*0.75*uHex);
    }
    if(uHaze>0.0)col=mix(col,uGasPal[4],uHaze*0.45);
    if(uThermal>0.0)emis+=uEmissive*uThermal*(0.35+0.65*(1.0-lum))*(0.85+0.15*sin(uTime*0.3+lat*20.0));
    h=lum;
  }else{
    h=planetHeightStyled(n,uSeedOffset,uFreq,uWarp,uOctaves,uRelief,uReliefP,uImpact);
    bool water=uSea>0.0&&h<uSea;
    if(water){
      float depth=(uSea-h)/max(uSea,0.001);
      col=mix(uColors[1],uColors[0],smoothstep(0.0,0.35,depth));
      specMask=1.0;
    }else{
      land=1.0;
      col=ramp4(uColors[2],uColors[3],uColors[4],uColors[5],(h-sl)/(1.0-sl));
    }
    if(uBiomes>0.5){
      temp=biomeTemp(n,p,h);
      if(water){
        float si=smoothstep(0.1,0.03,temp+snoise(p*4.0)*0.03);
        col=mix(col,uIceColor*0.95,si);specMask*=1.0-si;cap=si;
      }else{
        col=biomeColor(n,p,h,temp);
        float sn=smoothstep(0.13,0.05,temp+snoise(p*3.0)*0.04);
        col=mix(col,uIceColor,sn);cap=sn;
        if(uSea>0.0)col=mix(col,uColors[2],smoothstep(0.016,0.0,h-uSea)*0.75*(1.0-sn));
      }
    }else if(uIce>0.0){
      float lt=abs(n.y)+snoise(p*2.5)*0.06+(land*(h-sl))*0.25;
      cap=smoothstep(1.0-uIce,1.0-uIce+0.03,lt);
      col=mix(col,uIceColor,cap);
      specMask*=1.0-cap;
    }
    if(uMatOn>0.5&&land>0.5){
      vec3 alb=uMatBase;metal=uMatMetal;rough=uMatRough;
      float rn=snoise(p*5.0)*0.5+0.5;
      if(uMatPattern==0){
        float mk=smoothstep(0.55,0.25,h+(rn-0.5)*0.3);
        mk=max(mk,smoothstep(0.62,0.95,snoise(p*2.2+vec3(3.0))*0.5+0.5)*0.6);
        mk*=uMatAltAmt;
        alb=mix(alb,uMatAlt,mk);metal*=1.0-mk;rough=mix(rough,0.85,mk);
      }else if(uMatPattern==1){
        float b=sin((fbm(p*0.7+vec3(2.0),4)*7.0+h*3.0)*uMatBands);
        alb=mix(uMatAlt,alb,mix(1.0,smoothstep(-0.2,0.6,b),uMatAltAmt));
        alb*=0.88+0.24*smoothstep(0.7,1.0,b);
      }else if(uMatPattern==2){
        vec4 vc=ph_voronoi(n*uMatBands+uSeedOffset*0.03);
        float edge=smoothstep(0.05,0.0,vc.y-vc.x);
        alb=mix(alb*(0.92+0.16*vc.z),uMatAlt,edge*uMatAltAmt);
      }else if(uMatPattern==3){
        vec4 vc=ph_voronoi(n*uMatBands+uSeedOffset*0.03);
        float isV=step(0.7,vc.z);
        float spot=smoothstep(0.3,0.1,vc.x)*isV;
        float ring=clamp(smoothstep(0.45,0.3,vc.x)*isV-spot,0.0,1.0);
        alb=mix(alb,uMatAlt,ring*0.85*uMatAltAmt);
        alb=mix(alb,uMatAlt*0.25,spot*uMatAltAmt);
        emis+=uMatEmissive*spot*step(0.88,vc.z)*(0.6+0.4*sin(uTime*1.3+vc.w*20.0));
      }else{
        float cr=smoothstep(0.55,0.8,h+(rn-0.5)*0.2);
        alb=mix(alb,uMatAlt,cr*uMatAltAmt);
        rough=mix(rough,0.1,cr);
      }
      col=alb*(0.9+0.2*rn);
      col=mix(col,uIceColor,cap);
    }
    if(uDunes>0.0&&land>0.5){
      float d=sin(dot(n,normalize(vec3(0.3,1.0,0.2)))*90.0+snoise(p*3.0)*4.0);
      col*=1.0-uDunes*(0.07-0.07*d);
    }
    if(uLava>0.0){
      vec3 wv=vec3(snoise(p+vec3(1.7)),snoise(p+vec3(8.3)),snoise(p+vec3(3.1)));
      float r=pow(1.0-abs(snoise(p*1.8+wv*0.6)),9.0);
      float r2=pow(1.0-abs(snoise(p*4.5+vec3(5.0))),14.0);
      float c=clamp(max(r,r2*0.8)*smoothstep(0.75,0.35,h)*1.4,0.0,1.0);
      emis+=uEmissive*c*uLava*(0.85+0.15*sin(uTime*0.8+h*20.0));
      col=mix(col,col*0.3,c);
    }
    if(uMagma>0.0){
      vec4 vm=ph_voronoi(n*uReliefP.x+uSeedOffset*0.05);
      float crust=smoothstep(0.02,0.09,vm.y-vm.x)*step(0.35,vm.z);
      float flow=fbm(p*2.0+vec3(uTime*0.02),4)*0.5+0.5;
      emis+=uEmissive*(1.0-crust)*(0.6+0.8*flow)*uMagma;
      col=mix(uEmissive*0.12,col,crust);
    }
    if(uIceCracks>0.0){
      float r=pow(1.0-abs(snoise(p*3.0+vec3(2.0,5.0,1.0))),14.0);
      col=mix(col,uColors[1],r*0.7*uIceCracks);
    }
    if(uImpactRays>0.0&&uImpact.w>0.0){
      vec3 ic=normalize(uImpact.xyz);
      float d=acos(clamp(dot(n,ic),-1.0,1.0));
      vec3 east=normalize(cross(abs(ic.y)>0.99?vec3(1.0,0.0,0.0):vec3(0.0,1.0,0.0),ic));
      vec3 north=cross(ic,east);
      float ang=atan(dot(n,north),dot(n,east));
      float rays=pow(abs(sin(ang*13.0+snoise(n*8.0)*1.5)),18.0)+pow(abs(sin(ang*7.0+2.0)),30.0);
      float fall=smoothstep(uImpact.w*3.5,uImpact.w*1.05,d)*step(uImpact.w*0.95,d);
      col=mix(col,col*1.45+0.06,clamp(rays*fall,0.0,1.0)*uImpactRays);
    }
    if(uBump>0.0){
      vec3 up=abs(n.y)>0.99?vec3(1.0,0.0,0.0):vec3(0.0,1.0,0.0);
      vec3 t1=normalize(cross(up,n));vec3 t2=cross(n,t1);
      int bo=max(uOctaves-2,2);
      float e=0.0022;
      float hb0=max(planetHeightStyled(n,uSeedOffset,uFreq,uWarp,bo,uRelief,uReliefP,uImpact),sl);
      float hb1=max(planetHeightStyled(normalize(n+t1*e),uSeedOffset,uFreq,uWarp,bo,uRelief,uReliefP,uImpact),sl);
      float hb2=max(planetHeightStyled(normalize(n+t2*e),uSeedOffset,uFreq,uWarp,bo,uRelief,uReliefP,uImpact),sl);
      vec2 g=vec2(hb1-hb0,hb2-hb0)/e;
      Nb=normalize(N-uBump*0.035*(g.x*normalize(vT1)+g.y*normalize(vT2)));
    }
  }
  float diff=max(dot(Nb,L),0.0)*smoothstep(-0.05,0.2,ndl);
  float shadow=max(ringShadowAt(vWorld,Lw),occluderShadow(vWorld,Lw));
  if(uCloudCover>0.0&&!gas){
    vec3 lo=normalize(uLightObj);
    float cl=dot(n,lo);
    if(cl>0.0){
      vec3 ns=normalize(n+(lo-n*cl)*0.012/max(cl,0.2));
      float ca=cos(uCloudRel),sa=sin(uCloudRel);
      vec3 nc=vec3(ns.x*ca+ns.z*sa,ns.y,-ns.x*sa+ns.z*ca);
      shadow=max(shadow,cloudDensity(nc,uTime,3)*0.55);
    }
  }
  float sh=1.0-0.82*shadow;
  vec3 lit;
  if(uMatOn>0.5&&land>0.5){
    vec3 F0=mix(vec3(0.04),col,metal);
    float NdV=max(dot(Nb,V),0.001);
    vec3 F=F0+(vec3(1.0)-F0)*pow(1.0-NdV,5.0);
    float spw=exp2(mix(10.0,2.0,rough));
    vec3 Hm=normalize(L+V);
    float specM=pow(max(dot(Nb,Hm),0.0),spw)*(spw+2.0)/32.0*smoothstep(-0.05,0.2,ndl);
    vec3 Rv=reflect(-V,Nb);
    vec3 Rw=normalize((vec4(Rv,0.0)*viewMatrix).xyz);
    vec3 env=mix(uEnvLow,uEnvHigh,0.5+0.5*Rw.y)*(1.0-rough*0.7);
    lit=col*(1.0-metal)*(diff*1.05*sh*uLightColor+uAmbient)+F*(specM*sh*uLightColor+env*0.6);
    if(uMatSparkle>0.0){
      vec4 vs=ph_voronoi(n*uMatSparkleScale+uSeedOffset*0.1);
      vec3 jn=ph_hash33(vec3(vs.z*91.7,vs.w*37.3,vs.z*13.1))-0.5;
      vec3 fn=normalize(Nb+(jn.x*normalize(vT1)+jn.y*normalize(vT2))*1.1);
      float gl=pow(max(dot(reflect(-V,fn),L),0.0),280.0)*step(0.0,ndl)*sh;
      vec3 rainbow=0.5+0.5*cos(6.2831*(vs.z*3.0+vec3(0.0,0.33,0.67)));
      lit+=rainbow*gl*uMatSparkle*3.0*uLightColor*(0.3+0.7*smoothstep(0.5,0.8,h));
    }
    if(uMatTrans>0.0){
      float wrap=max((ndl+0.7)/1.7,0.0);
      lit+=col*col*wrap*uMatTrans*0.55*uLightColor*sh;
    }
    if(uMatIrid>0.0){
      vec3 ir=0.5+0.5*cos(6.2831*(NdV*1.4+vec3(0.0,0.33,0.67)));
      lit+=ir*uMatIrid*0.14*(diff*sh+0.12);
    }
  }else{
    lit=col*(diff*1.1*sh*uLightColor+uAmbient);
    vec3 Hh=normalize(L+V);
    float spw=pow(max(dot(N,Hh),0.0),70.0)*specMask*uSpec*step(0.0,ndl)*sh;
    lit+=uLightColor*spw*0.55;
  }
  if(uCity>0.0&&!gas){
    float cn=snoise(p*9.0)*0.5+0.5;
    float cn2=snoise(p*38.0)*0.5+0.5;
    float cm=smoothstep(uCityThr,uCityThr+0.15,cn)*smoothstep(0.5,0.75,cn2)*land*(1.0-cap)*smoothstep(0.0,0.08,h-sl);
    lit+=uCityColor*cm*night*uCity;
  }
  lit+=emis*(0.45+0.75*night);
  if(uLightning>0.0&&gas){
    float fl=flashAt(n,uTime,uStormRate)*stormMask;
    lit+=uLightningColor*fl*(0.2+1.4*night)*uLightning*1.6;
  }
  if(uAurora>0.0){
    float al=abs(n.y);
    float ang=atan(n.z,n.x);
    float band=smoothstep(0.72,0.84,al)*smoothstep(0.98,0.88,al);
    float wav=0.55+0.45*sin(ang*7.0+uTime*0.5+snoise(n*4.0+vec3(uTime*0.08))*3.0);
    lit+=uAuroraColor*uAurora*band*wav*(0.15+0.85*night)*0.9;
  }
  float fres=pow(1.0-max(dot(N,V),0.0),3.0);
  float term=exp(-ndl*ndl/0.08);
  vec3 rim=mix(uAtmoColor,uSunsetColor,term*0.8);
  lit+=rim*fres*uAtmoStrength*smoothstep(-0.25,0.5,ndl)*uLightColor;
  lit=min(lit,vec3(6.0));
  gl_FragColor=vec4(lit,1.0);
  #include <colorspace_fragment>
}`;

const ATMO_VERT = /* glsl */`
varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldN;varying vec3 vObjN;
void main(){
  vObjN=normalize(normal);
  vNormalV=normalize(normalMatrix*normal);
  vWorldN=normalize(mat3(modelMatrix)*normal);
  vec4 mv=modelViewMatrix*vec4(position,1.0);vViewPos=mv.xyz;
  gl_Position=projectionMatrix*mv;
}`;
const ATMO_FRAG = /* glsl */`
uniform vec3 uAtmoColor;uniform float uAtmoStrength;uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uLimb;
uniform float uAurora;uniform vec3 uAuroraColor;uniform float uTime;uniform vec3 uSunsetColor;uniform float uAirglow;uniform vec3 uAirglowColor;
varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldN;varying vec3 vObjN;
void main(){
  vec3 V=normalize(-vViewPos);
  float x=-dot(normalize(vNormalV),V);
  float xr=x/uLimb;
  float i=pow(clamp(xr,0.0,1.0),2.2)*smoothstep(1.25,0.9,xr);
  float ld=dot(normalize(vWorldN),normalize(uLightDir));
  float light=smoothstep(-0.35,0.55,ld);
  float term=exp(-(ld-0.05)*(ld-0.05)/0.09);
  vec3 base=mix(uAtmoColor,uSunsetColor,term*0.75);
  vec3 c=base*uLightColor*i*light*uAtmoStrength;
  if(uAirglow>0.0){
    float line=exp(-(xr-0.93)*(xr-0.93)/0.004);
    c+=uAirglowColor*uAirglow*line*(1.0-light)*0.35;
  }
  if(uAurora>0.0){
    float al=abs(normalize(vObjN).y);
    float band=smoothstep(0.7,0.85,al)*smoothstep(1.0,0.9,al);
    float wav=0.6+0.4*sin(atan(vObjN.z,vObjN.x)*6.0+uTime*0.7);
    c+=uAuroraColor*uAurora*band*wav*i*(1.0-0.6*light)*1.3;
  }
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`;

const CLOUD_FRAG = /* glsl */`
uniform vec3 uCloudColor;uniform vec3 uCloudColor2;uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;
uniform float uLightning;uniform vec3 uLightningColor;uniform float uStormRate;
uniform float uDust;uniform vec3 uDustColor;uniform vec4 uDustStorm;uniform vec3 uSunsetColor;
${CLOUD_UNIFORMS}
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;
${NOISE_GLSL}
${PH_GLSL}
${CLOUD_GLSL}
${FLASH_GLSL}
void main(){
  vec3 n=normalize(vObj);
  float a=uCloudCover>0.0?cloudDensity(n,uTime,5):0.0;
  float tone=snoise(n*3.0+uCloudSeed)*0.5+0.5;
  vec3 base=mix(uCloudColor,uCloudColor2,tone*0.6);
  vec3 N=normalize(vNormalV);
  vec3 L=normalize((viewMatrix*vec4(uLightDir,0.0)).xyz);
  float d=dot(N,L);
  float lit=max(d,0.0)*0.95+0.03;
  float term=exp(-d*d/0.05);
  vec3 colr=base*lit*uLightColor;
  colr=mix(colr,uSunsetColor*0.8*uLightColor,term*0.5*smoothstep(-0.15,0.05,d));
  float night=1.0-smoothstep(-0.15,0.1,d);
  float dayA=smoothstep(-0.35,0.1,d)*0.9+0.1;
  if(uDust>0.0){
    vec3 sd=normalize(uDustStorm.xyz);
    float dd=length(n-sd);
    float dm=smoothstep(uDustStorm.w,uDustStorm.w*0.3,dd)*(fbm(n*6.0+uCloudSeed*1.7+vec3(uTime*0.02,0.0,0.0),4)*0.5+0.5);
    dm=smoothstep(0.25,0.7,dm)*uDust;
    colr=mix(colr,uDustColor*lit*uLightColor,dm*(1.0-a*0.5));
    a=max(a,dm*0.85);
  }
  float outA=a*0.92*dayA;
  if(uLightning>0.0&&a>0.05){
    float storm=smoothstep(0.15,0.55,snoise(n*1.7+uCloudSeed*0.3)*0.5+0.5)*(0.5+0.5*exp(-n.y*n.y*6.0));
    float fl=flashAt(n,uTime,uStormRate)*storm*smoothstep(0.45,0.85,a);
    vec3 lc=uLightningColor*fl*(0.25+1.4*night)*uLightning*1.8*(0.6+0.4*a);
    colr=colr*outA+lc;
    outA=clamp(outA+fl*a*0.9,0.0,1.0);
    colr/=max(outA,0.001);
  }
  gl_FragColor=vec4(colr,outA);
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
uniform float uInner;uniform float uOuter;uniform float uOpacity;uniform vec3 uColorA;uniform vec3 uColorB;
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
  gl_FragColor=vec4(c,a);
  #include <colorspace_fragment>
}`;

const GLOW_FRAG = /* glsl */`
uniform vec3 uColor;uniform vec3 uLightDir;uniform vec3 uLightColor;
varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldN;varying vec3 vObjN;
void main(){
  float f=pow(1.0-abs(dot(normalize(vNormalV),normalize(-vViewPos))),1.5);
  float light=0.3+0.7*smoothstep(-0.3,0.6,dot(normalize(vWorldN),normalize(uLightDir)));
  gl_FragColor=vec4(uColor*uLightColor*(0.35+0.65*f)*light*0.8,1.0);
  #include <colorspace_fragment>
}`;

const STREAM_VERT = /* glsl */`
attribute vec4 aP;
uniform float uTime;uniform float uPx;uniform vec3 uA;uniform vec3 uB;uniform vec3 uC;
varying float vT;varying float vA;
void main(){
  float t=fract(aP.x+uTime*aP.y);
  vec3 p=(1.0-t)*(1.0-t)*uA+2.0*(1.0-t)*t*uC+t*t*uB;
  vec3 d=normalize(uB-uA);
  vec3 side=normalize(cross(d,vec3(0.0,1.0,0.0)));
  vec3 up=cross(side,d);
  float wob=sin(t*3.14159);
  p+=(side*cos(aP.z*6.2831)+up*sin(aP.z*6.2831))*wob*0.07*(0.4+aP.z);
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  float sc=length(modelMatrix[0].xyz);
  gl_PointSize=aP.w*uPx*sc/max(-mv.z,0.001);
  gl_Position=projectionMatrix*mv;
  vT=t;vA=smoothstep(0.0,0.08,t)*smoothstep(1.0,0.85,t);
}`;
const STREAM_FRAG = /* glsl */`
uniform vec3 uColA;uniform vec3 uColB;varying float vT;varying float vA;
void main(){
  vec2 c=gl_PointCoord-0.5;
  float a=smoothstep(0.5,0.0,length(c));
  gl_FragColor=vec4(mix(uColA,uColB,vT)*a*vA,1.0);
  #include <colorspace_fragment>
}`;
const TAIL_VERT = /* glsl */`
attribute vec4 aP;attribute vec3 aDir;
uniform float uTime;uniform float uPx;uniform vec3 uAway;uniform float uLen;
varying float vA;
void main(){
  float t=fract(aP.x+uTime*aP.y);
  vec3 s=normalize(aDir+uAway*1.3);
  vec3 side=normalize(cross(uAway,abs(uAway.y)>0.9?vec3(1.0,0.0,0.0):vec3(0.0,1.0,0.0)));
  vec3 up=cross(uAway,side);
  vec3 p=s*1.04+uAway*t*uLen+(side*(aP.z-0.5)+up*(aP.w-0.5))*t*uLen*0.35+side*t*t*uLen*0.12;
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  float sc=length(modelMatrix[0].xyz);
  gl_PointSize=(0.05+0.09*t)*uPx*sc/max(-mv.z,0.001);
  gl_Position=projectionMatrix*mv;
  vA=pow(1.0-t,1.6)*smoothstep(0.0,0.05,t);
}`;
const TAIL_FRAG = /* glsl */`
uniform vec3 uColor;varying float vA;
void main(){
  vec2 c=gl_PointCoord-0.5;
  float a=smoothstep(0.5,0.0,length(c));
  gl_FragColor=vec4(uColor*a*vA*0.55,1.0);
  #include <colorspace_fragment>
}`;

/* ================================================================== */
/*  Materiales                                                          */
/* ================================================================== */

const DETAIL = { alta: { seg: 128, oct: 7 }, media: { seg: 64, oct: 5 }, baja: { seg: 32, oct: 3 } };
const U = (value) => ({ value });
const C3 = (hex) => new THREE.Color(hex);
const CL = (arr) => new THREE.Color().setRGB(arr[0], arr[1], arr[2]);
const V3 = (arr) => new THREE.Vector3(arr[0], arr[1], arr[2]);

function cloudUniforms(v) {
  const cyc = Array.from({ length: 4 }, (_, i) => (v.cyclones?.[i] ? new THREE.Vector4(...v.cyclones[i]) : new THREE.Vector4(0, 1, 0, 0.1)));
  return {
    uCloudCover: U(v.clouds || 0), uCloudScale: U(v.cloudScale || 2.5), uCloudStyle: U(v.cloudStyle || 0),
    uCloudSeed: U(V3(v.seedOffset).multiplyScalar(0.7)), uCyclones: U(cyc), uCycloneN: U(Math.min(4, v.cyclones?.length || 0)),
  };
}

function surfaceMaterial(v, shared, octaves) {
  const M = v.material;
  const vort = Array.from({ length: 6 }, (_, i) => (v.vortices?.[i] ? new THREE.Vector4(...v.vortices[i].dir, v.vortices[i].r) : new THREE.Vector4(0, 1, 0, 0.1)));
  const vortCol = Array.from({ length: 6 }, (_, i) => C3(v.vortices?.[i]?.color ?? 0xffffff));
  return new THREE.ShaderMaterial({
    vertexShader: SURFACE_VERT,
    fragmentShader: SURFACE_FRAG,
    uniforms: {
      uType: U(v.type), uSeedOffset: U(V3(v.seedOffset)), uFreq: U(v.freq), uOctaves: U(Math.max(2, Math.min(octaves, v.octaves + 1))), uWarp: U(v.warp),
      uRelief: U(v.relief || 0), uReliefP: U(new THREE.Vector4(...v.reliefP)), uImpact: U(new THREE.Vector4(...v.impact)), uImpactRays: U(v.impactRays || 0),
      uSea: U(v.sea), uColors: U(v.colors.map(C3)),
      uIce: U(v.ice), uIceColor: U(C3(v.iceColor)),
      uEmissive: U(C3(v.emissive)), uLava: U(v.lava || 0), uMagma: U(v.magma || 0), uDunes: U(v.dunes || 0), uIceCracks: U(v.iceCracks || 0),
      uBiomes: U(v.biomes || 0), uBiome: U(v.biome.map(C3)), uRock: U(C3(v.rock)), uClimate: U(new THREE.Vector4(...v.climate)),
      uMatOn: U(M ? 1 : 0), uMatPattern: U(M?.pattern ?? 0), uMatBase: U(CL(M?.base ?? [0.5, 0.5, 0.5])), uMatAlt: U(CL(M?.alt ?? [0.3, 0.3, 0.3])),
      uMatAltAmt: U(M?.altAmt ?? 0), uMatMetal: U(M?.metal ?? 0), uMatRough: U(M?.rough ?? 0.6), uMatBands: U(M?.bands ?? 3),
      uMatSparkle: U(M?.sparkle ?? 0), uMatSparkleScale: U(M?.sparkleScale ?? 60), uMatTrans: U(M?.trans ?? 0), uMatIrid: U(M?.irid ?? 0),
      uMatEmissive: U(CL(M?.emis ?? [0, 0, 0])), uEnvLow: U(CL([0.006, 0.004, 0.015])), uEnvHigh: U(CL([0.08, 0.06, 0.16])),
      uCity: U(0), uCityThr: U(0.6), uCityColor: U(C3(0xffc477)),
      uBands: U(v.bands), uBandWarp: U(v.bandWarp), uBandSharp: U(v.bandSharp), uGasPal: U(v.gasPal.map(C3)), uGasSeed: U(v.gasSeed),
      uVort: U(vort), uVortCol: U(vortCol), uVortN: U(Math.min(6, v.vortices?.length || 0)),
      uHex: U(v.hex || 0), uHexR: U(v.hexR), uHexColor: U(C3(v.hexColor)), uPoleColor: U(C3(v.poleColor)), uPoleAmt: U(v.poleAmt || 0),
      uThermal: U(v.thermal || 0), uHaze: U(v.haze || 0),
      uBump: U(v.bump), uSpec: U(v.spec), uAmbient: U(v.ambient),
      uAtmoColor: U(C3(v.atmoColor)), uAtmoStrength: U(v.atmoStrength), uSunsetColor: U(C3(v.sunsetColor)),
      uAurora: U(v.aurora || 0), uAuroraColor: U(C3(v.auroraColor)),
      uLightning: U(v.lightning || 0), uLightningColor: U(C3(v.lightningColor)), uStormRate: U(v.stormRate || 0.9),
      uLightDir: U(shared.lightDir), uLightColor: U(shared.lightColor), uLightObj: U(new THREE.Vector3(1, 0, 0)), uTime: shared.time,
      uRingOn: U(0), uRingCenter: U(new THREE.Vector3()), uRingNormal: U(new THREE.Vector3(0, 1, 0)), uRingInner: U(1), uRingOuter: U(2), uRingOpacity: U(0),
      uCloudRel: U(0), uOcc: U(shared.occ), uOccN: shared.occN,
      ...cloudUniforms(v),
    },
  });
}

function cloudMaterial(v, shared) {
  return new THREE.ShaderMaterial({
    vertexShader: SURFACE_VERT, fragmentShader: CLOUD_FRAG, transparent: true, depthWrite: false,
    uniforms: {
      uCloudColor: U(C3(v.cloudColor)), uCloudColor2: U(C3(v.cloudColor2)), uLightDir: U(shared.lightDir), uLightColor: U(shared.lightColor), uTime: shared.time,
      uLightning: U(v.lightning || 0), uLightningColor: U(C3(v.lightningColor)), uStormRate: U(v.stormRate || 0.9),
      uDust: U(v.dust || 0), uDustColor: U(C3(v.dustColor)), uDustStorm: U(new THREE.Vector4(...v.dustStorm)), uSunsetColor: U(C3(v.sunsetColor)),
      ...cloudUniforms(v),
    },
  });
}

function ringMaterial(R, shared) {
  return new THREE.ShaderMaterial({
    vertexShader: RING_VERT, fragmentShader: RING_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: {
      uInner: U(R.inner), uOuter: U(R.outer), uOpacity: U(R.opacity), uColorA: U(C3(R.colorA)), uColorB: U(C3(R.colorB)),
      uFreq: U(R.freq), uG: U(R.g), uLightDir: U(shared.lightDir), uLightColor: U(shared.lightColor),
      uCenter: U(new THREE.Vector3()), uRadius: U(1), uNormalW: U(new THREE.Vector3(0, 1, 0)),
    },
  });
}

function pointsPx(points, mat) {
  const v2 = new THREE.Vector2();
  points.onBeforeRender = (renderer, scene, camera) => {
    renderer.getDrawingBufferSize(v2);
    mat.uniforms.uPx.value = v2.y * camera.projectionMatrix.elements[5] * 0.5;
  };
  points.frustumCulled = false;
}

/* ================================================================== */
/*  Construcción Three.js                                               */
/* ================================================================== */

// Un cuerpo: inclinación axial + superficie + nubes + atmósfera + anillos
function buildBody(visual, shared, detail, track, name = 'superficie') {
  const frame = new THREE.Group();
  frame.rotation.z = visual.tilt;
  const seg = detail.seg;
  const bodyMat = track(surfaceMaterial(visual, shared, detail.oct));
  const body = new THREE.Mesh(track(new THREE.SphereGeometry(1, seg, Math.round(seg / 2))), bodyMat);
  body.name = name;
  body.rotation.y = visual.rot0 ?? 0;
  frame.add(body);

  let clouds = null;
  if (visual.clouds > 0 || visual.dust > 0) {
    clouds = new THREE.Mesh(track(new THREE.SphereGeometry(1.012, seg, Math.round(seg / 2))), track(cloudMaterial(visual, shared)));
    clouds.name = 'nubes';
    clouds.renderOrder = 1;
    clouds.rotation.y = body.rotation.y;
    frame.add(clouds);
  }

  const shellR = visual.type === 6 ? 1.08 : 1.1 + Math.min(0.06, visual.atmoStrength * 0.03);
  const atmo = new THREE.Mesh(track(new THREE.SphereGeometry(shellR, 64, 32)), track(new THREE.ShaderMaterial({
    vertexShader: ATMO_VERT, fragmentShader: ATMO_FRAG, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: {
      uAtmoColor: U(C3(visual.atmoColor)), uAtmoStrength: U(visual.atmoStrength * 1.4), uLightDir: U(shared.lightDir), uLightColor: U(shared.lightColor),
      uLimb: U(Math.sqrt(1 - 1 / (shellR * shellR))), uAurora: U(visual.aurora || 0), uAuroraColor: U(C3(visual.auroraColor)), uTime: shared.time,
      uSunsetColor: U(C3(visual.sunsetColor)), uAirglow: U(visual.airglow || 0), uAirglowColor: U(C3(visual.airglowColor)),
    },
  })));
  atmo.name = 'atmosfera';
  frame.add(atmo);

  const rings = (visual.rings || []).map((R, i) => {
    const mat = track(ringMaterial(R, shared));
    const mesh = new THREE.Mesh(track(new THREE.RingGeometry(R.inner, R.outer, 192, 1)), mat);
    mesh.name = i ? `anillos-${i + 1}` : 'anillos';
    mesh.rotation.set(-Math.PI / 2 + R.tilt, R.yaw || 0, 0, 'YXZ');
    mesh.renderOrder = 2;
    frame.add(mesh);
    return { mesh, mat, R };
  });
  if (rings.length) {
    bodyMat.uniforms.uRingOn.value = 1;
    bodyMat.uniforms.uRingOpacity.value = rings[0].R.opacity;
  }

  const tq = new THREE.Quaternion(), tc = new THREE.Vector3(), ts = new THREE.Vector3(), tn = new THREE.Vector3();
  function update(dt) {
    body.rotation.y += visual.spin * dt;
    if (clouds) {
      clouds.rotation.y += (visual.spin * 1.25 + (visual.spin < 0 ? -0.004 : 0.004)) * dt;
      bodyMat.uniforms.uCloudRel.value = body.rotation.y - clouds.rotation.y;
    }
    body.getWorldQuaternion(tq).invert();
    bodyMat.uniforms.uLightObj.value.copy(shared.lightDir).applyQuaternion(tq);
    if (rings.length) {
      frame.getWorldPosition(tc);
      frame.getWorldScale(ts);
      rings.forEach((r, i) => {
        r.mesh.getWorldQuaternion(tq);
        tn.set(0, 0, 1).applyQuaternion(tq);
        r.mat.uniforms.uCenter.value.copy(tc);
        r.mat.uniforms.uRadius.value = ts.x;
        r.mat.uniforms.uNormalW.value.copy(tn);
        if (i === 0) {
          const u = bodyMat.uniforms;
          u.uRingCenter.value.copy(tc);
          u.uRingNormal.value.copy(tn);
          u.uRingInner.value = r.R.inner * ts.x;
          u.uRingOuter.value = r.R.outer * ts.x;
        }
      });
    }
  }
  return { frame, body, bodyMat, clouds, atmo, rings, update };
}

function wrapExternal(h) {
  if (!h.lightColor) h.lightColor = new THREE.Color(1, 1, 1);
  if (!h.setLightColor) h.setLightColor = (c) => h.lightColor.set(c);
  return h;
}

/**
 * Genera un planeta completo a partir de una semilla.
 * opts: { radius=1, detail='alta'|'media'|'baja', lightDirection, lightColor, moons=true,
 *         tipo, zona, temperatura, radioKm, lunas, acopladoMarea, contexto, civilizacion, multiple=true, anomalias=true }
 */
export function generatePlanet(seedIn, opts = {}) {
  const seed = normalizeSeed(seedIn);
  const tipo = resolveTipo(seed, opts);
  if (OWNER[tipo]) return wrapExternal(OWNER[tipo].generatePlanet(seed, { ...opts, tipo }));
  return assemble(planetSpec(seed, { ...opts, tipo }), opts);
}

function assemble(spec, opts) {
  const { meta, visual } = spec;
  const detail = DETAIL[opts.detail] || DETAIL.alta;
  const radius = opts.radius ?? 1;
  const shared = {
    lightDir: (opts.lightDirection ? opts.lightDirection.clone() : new THREE.Vector3(1, 0.3, 0.3)).normalize(),
    lightColor: new THREE.Color(opts.lightColor ?? 0xffffff),
    time: { value: 0 },
    occ: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)),
    occN: { value: 0 },
  };
  const disposables = [];
  const track = (o) => { disposables.push(o); return o; };

  const group = new THREE.Group();
  group.name = `planeta:${meta.seed}`;
  group.scale.setScalar(radius);
  group.userData.meta = meta;

  const mult = visual.multiple || null;
  const pairFrame = new THREE.Group();
  pairFrame.name = 'sistema-multiple';
  group.add(pairFrame);
  const innerPivot = new THREE.Group();
  const outerPivot = new THREE.Group();
  pairFrame.add(innerPivot);
  if (mult) {
    pairFrame.rotation.z = mult.inclinacion;
    outerPivot.rotation.z = mult.inclinacionExterna - mult.inclinacion;
    pairFrame.add(outerPivot);
  }

  // Primario (dentro del pivote si está acoplado a su compañero)
  const primary = buildBody(visual, shared, detail, track, 'superficie');
  (mult ? innerPivot : group).add(primary.frame);
  const occluders = [{ obj: primary.frame, r: 1 }];

  // Compañeros (planetas dobles, triples, en contacto)
  const companions = [];
  if (mult) {
    for (const c of mult.companeros) {
      const holder = new THREE.Group();
      holder.name = 'companero';
      holder.position.set(Math.cos(c.angulo) * c.distancia, 0, -Math.sin(c.angulo) * c.distancia);
      holder.scale.setScalar(c.escala);
      (c.orbita === 'externa' ? outerPivot : innerPivot).add(holder);
      if (c.registrado || !c.visual) {
        const h = wrapExternal(generatePlanet(c.seed, { ...c.opts, detail: opts.detail, moons: false, multiple: false, anomalias: false }));
        holder.add(h.group);
        companions.push({ holder, ext: h, meta: h.meta ?? c.meta, mesh: h.mesh });
      } else {
        const b = buildBody(c.visual, shared, detail, track, `companero:${c.meta?.nombre ?? c.seed}`);
        holder.add(b.frame);
        companions.push({ holder, body: b, meta: c.meta, mesh: b.body });
      }
      occluders.push({ obj: holder, r: 1 });
    }
    // Cinturón de niebla donde se tocan (planetas en contacto)
    if (mult.modo === 'contacto') {
      const c = mult.companeros[0];
      const d = c.distancia, s = c.escala;
      const x0 = (d * d + 1 - s * s) / (2 * d);
      const rc = Math.sqrt(Math.max(0.01, 1 - x0 * x0));
      const glow = new THREE.Mesh(track(new THREE.TorusGeometry(rc, 0.07 + 0.06 * s, 20, 96)), track(new THREE.ShaderMaterial({
        vertexShader: ATMO_VERT, fragmentShader: GLOW_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uColor: U(C3(visual.atmoColor).lerp(C3(c.visual?.atmoColor ?? visual.atmoColor), 0.5)), uLightDir: U(shared.lightDir), uLightColor: U(shared.lightColor) },
      })));
      glow.name = 'niebla-compartida';
      glow.rotation.y = Math.PI / 2;
      glow.position.x = x0;
      innerPivot.add(glow);
    }
    // Puente de materia del compañero al primario
    if (mult.puente) {
      const c = mult.companeros[mult.puente.donante];
      const N = detail === DETAIL.baja ? 350 : 800;
      const geo = track(new THREE.BufferGeometry());
      const aP = new Float32Array(N * 4);
      const prng = makeRng(meta.seed, 'puente');
      for (let i = 0; i < N; i++) aP.set([prng(), mult.puente.velocidad * (0.7 + 0.6 * prng()), prng(), 0.03 + 0.05 * prng()], i * 4);
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      geo.setAttribute('aP', new THREE.BufferAttribute(aP, 4));
      const dx = Math.cos(c.angulo), dz = -Math.sin(c.angulo);
      const A = new THREE.Vector3(dx * (c.distancia - c.escala * 0.98), 0, dz * (c.distancia - c.escala * 0.98));
      const phi = 0.45;
      const B = new THREE.Vector3(dx * Math.cos(phi) - dz * Math.sin(phi), 0, dz * Math.cos(phi) + dx * Math.sin(phi)).multiplyScalar(1.01);
      const Cc = new THREE.Vector3(dx * c.distancia * 0.5 - dz * c.distancia * 0.18, 0, dz * c.distancia * 0.5 + dx * c.distancia * 0.18);
      const mat = track(new THREE.ShaderMaterial({
        vertexShader: STREAM_VERT, fragmentShader: STREAM_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uTime: shared.time, uPx: U(500), uA: U(A), uB: U(B), uC: U(Cc), uColA: U(C3(mult.puente.color)), uColB: U(C3(mult.puente.color).lerp(C3(0xffffff), 0.5)) },
      }));
      const pts = new THREE.Points(geo, mat);
      pts.name = 'puente-de-materia';
      pointsPx(pts, mat);
      innerPivot.add(pts);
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
      const seg = Math.max(24, detail.seg / 2);
      const mesh = new THREE.Mesh(track(new THREE.SphereGeometry(m.radio, seg, Math.max(12, seg / 2))), track(surfaceMaterial(m.visual, shared, Math.min(detail.oct, 4))));
      mesh.name = `luna:${m.nombre}`;
      mesh.position.x = m.distancia;
      orbit.add(mesh);
      group.add(pivot);
      moons.push({ orbit, mesh, speed: (Math.PI * 2) / m.periodo, r: m.radio });
    }
    [...moons].sort((a, b) => b.r - a.r).forEach((m) => occluders.push({ obj: m.mesh, r: m.r }));
  }
  const occ = occluders.slice(0, 6);
  shared.occN.value = occ.length;

  // Cola de evaporación (apunta siempre lejos de la estrella)
  let tail = null;
  if (visual.cola) {
    const N = detail === DETAIL.baja ? Math.round(visual.cola.cantidad * 0.4) : visual.cola.cantidad;
    const geo = track(new THREE.BufferGeometry());
    const aP = new Float32Array(N * 4), aDir = new Float32Array(N * 3);
    const trng = makeRng(meta.seed, 'cola');
    for (let i = 0; i < N; i++) {
      aP.set([trng(), trng.range(0.05, 0.12), trng(), trng()], i * 4);
      const d = randomDir(trng);
      aDir.set(d, i * 3);
    }
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
    geo.setAttribute('aP', new THREE.BufferAttribute(aP, 4));
    geo.setAttribute('aDir', new THREE.BufferAttribute(aDir, 3));
    const mat = track(new THREE.ShaderMaterial({
      vertexShader: TAIL_VERT, fragmentShader: TAIL_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: shared.time, uPx: U(500), uAway: U(new THREE.Vector3(-1, 0, 0)), uLen: U(visual.cola.longitud), uColor: U(C3(visual.cola.color)) },
    }));
    tail = new THREE.Points(geo, mat);
    tail.name = 'cola';
    pointsPx(tail, mat);
    group.add(tail);
  }

  let sunPosition = null;
  const tmpC = new THREE.Vector3(), tmpS = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), tmpV = new THREE.Vector3();

  function setLightDirection(dir) { shared.lightDir.copy(dir).normalize(); }
  function setSunPosition(pos) { sunPosition = pos ? pos.clone() : null; }
  function setLightColor(c) { shared.lightColor.set(c); }

  function update(dt = 1 / 60) {
    shared.time.value += dt;
    if (mult) {
      innerPivot.rotation.y += ((Math.PI * 2) / mult.periodoInterno) * dt;
      outerPivot.rotation.y += ((Math.PI * 2) / mult.periodoExterno) * dt;
    }
    group.getWorldPosition(tmpC);
    if (sunPosition) shared.lightDir.copy(sunPosition).sub(tmpC).normalize();
    primary.update(dt);
    for (const c of companions) {
      if (c.body) c.body.update(dt);
      else { c.ext.setLightDirection(shared.lightDir); c.ext.setLightColor(shared.lightColor); c.ext.update(dt); }
    }
    for (const m of moons) { m.orbit.rotation.y += m.speed * dt; m.mesh.rotation.y += dt * 0.05; }
    occ.forEach((o, i) => {
      o.obj.getWorldPosition(tmpV);
      o.obj.getWorldScale(tmpS);
      shared.occ[i].set(tmpV.x, tmpV.y, tmpV.z, o.r * tmpS.x);
    });
    if (tail) {
      group.getWorldQuaternion(tmpQ).invert();
      tail.material.uniforms.uAway.value.copy(shared.lightDir).negate().applyQuaternion(tmpQ).normalize();
    }
  }
  update(0);

  function dispose() {
    group.removeFromParent();
    for (const c of companions) c.ext?.dispose?.();
    for (const d of disposables) d.dispose();
    disposables.length = 0;
  }

  return {
    group, mesh: primary.body, meta, visual, uniforms: primary.bodyMat.uniforms,
    companions: companions.map((c) => ({ meta: c.meta, mesh: c.mesh, group: c.holder })),
    update, setLightDirection, setSunPosition, setLightColor,
    lightDirection: shared.lightDir, lightColor: shared.lightColor, dispose,
  };
}

/* ================================================================== */
/*  Altura en CPU (mismo ruido que el shader)                            */
/* ================================================================== */

const m289 = (x) => x - Math.floor(x * (1 / 289)) * 289;
const perm = (x) => m289(((x * 34) + 10) * x);
const tis = (r) => 1.79284291400159 - 0.85373472095314 * r;
const fract = (x) => x - Math.floor(x);

function snoiseJS(vx, vy, vz) {
  const C0 = 1 / 6, C1 = 1 / 3;
  const s = (vx + vy + vz) * C1;
  let ix = Math.floor(vx + s), iy = Math.floor(vy + s), iz = Math.floor(vz + s);
  const t = (ix + iy + iz) * C0;
  const x0x = vx - ix + t, x0y = vy - iy + t, x0z = vz - iz + t;
  const gx = x0x >= x0y ? 1 : 0, gy = x0y >= x0z ? 1 : 0, gz = x0z >= x0x ? 1 : 0;
  const lx = 1 - gx, ly = 1 - gy, lz = 1 - gz;
  const i1x = Math.min(gx, lz), i1y = Math.min(gy, lx), i1z = Math.min(gz, ly);
  const i2x = Math.max(gx, lz), i2y = Math.max(gy, lx), i2z = Math.max(gz, ly);
  const X = [
    [x0x, x0y, x0z],
    [x0x - i1x + C0, x0y - i1y + C0, x0z - i1z + C0],
    [x0x - i2x + C1, x0y - i2y + C1, x0z - i2z + C1],
    [x0x - 0.5, x0y - 0.5, x0z - 0.5],
  ];
  ix = m289(ix); iy = m289(iy); iz = m289(iz);
  const pz = [perm(iz), perm(iz + i1z), perm(iz + i2z), perm(iz + 1)];
  const py = [perm(pz[0] + iy), perm(pz[1] + iy + i1y), perm(pz[2] + iy + i2y), perm(pz[3] + iy + 1)];
  const p = [perm(py[0] + ix), perm(py[1] + ix + i1x), perm(py[2] + ix + i2x), perm(py[3] + ix + 1)];
  const n_ = 0.142857142857;
  const nsx = n_ * 2, nsy = n_ * 0.5 - 1, nsz = n_;
  let sum = 0;
  for (let k = 0; k < 4; k++) {
    const j = p[k] - 49 * Math.floor(p[k] * nsz * nsz);
    const xr = Math.floor(j * nsz);
    const yr = Math.floor(j - 7 * xr);
    const x = xr * nsx + nsy, y = yr * nsx + nsy;
    const h = 1 - Math.abs(x) - Math.abs(y);
    const sh = h <= 0 ? -1 : 0;
    let ax = x + (Math.floor(x) * 2 + 1) * sh, ay = y + (Math.floor(y) * 2 + 1) * sh, az = h;
    const nr = tis(ax * ax + ay * ay + az * az);
    ax *= nr; ay *= nr; az *= nr;
    const [a, b, c] = X[k];
    let m = Math.max(0.5 - (a * a + b * b + c * c), 0);
    m *= m;
    sum += m * m * (ax * a + ay * b + az * c);
  }
  return 105 * sum;
}
function fbmJS(x, y, z, oct) {
  let a = 0.5, s = 0, n = 0;
  for (let i = 0; i < oct; i++) { s += a * snoiseJS(x, y, z); n += a; x = x * 2.03 + 1.7; y = y * 2.03 + 9.2; z = z * 2.03 + 4.1; a *= 0.5; }
  return s / n;
}
function ridgedJS(x, y, z, oct) {
  let s = 0, a = 0.5, w = 1, n = 0;
  for (let i = 0; i < oct; i++) {
    let r = 1 - Math.abs(snoiseJS(x, y, z)); r *= r; r *= w;
    w = Math.min(1, Math.max(0, r * 2)); s += r * a; n += a;
    x = x * 2.07 + 3.1; y = y * 2.07 + 1.7; z = z * 2.07 + 5.3; a *= 0.5;
  }
  return s / n;
}
function hash33JS(x, y, z) {
  let px = fract(x * 0.1031), py = fract(y * 0.1030), pz = fract(z * 0.0973);
  const d = px * (py + 33.33) + py * (px + 33.33) + pz * (pz + 33.33);
  px += d; py += d; pz += d;
  return [fract((px + py) * pz), fract((px + px) * py), fract((py + px) * px)];
}
function voronoiJS(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = x - ix, fy = y - iy, fz = z - iz;
  let f1 = 8, f2 = 8, id1 = 0, id2 = 0;
  for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let l = -1; l <= 1; l++) {
    const h = hash33JS(ix + l, iy + j, iz + k);
    const rx = l + h[0] - fx, ry = j + h[1] - fy, rz = k + h[2] - fz;
    const d = rx * rx + ry * ry + rz * rz;
    if (d < f1) { f2 = f1; id2 = id1; f1 = d; id1 = h[0]; } else if (d < f2) { f2 = d; id2 = h[0]; }
  }
  return [Math.sqrt(f1), Math.sqrt(f2), id1, id2];
}
function cratersJS(nx, ny, nz, off, density, depth, scales) {
  let h = 0, sc = density, dp = depth;
  for (let s = 0; s < Math.min(3, scales); s++) {
    const x = nx * sc + off[0] + s * 17.3, y = ny * sc + off[1] + s * 17.3, z = nz * sc + off[2] + s * 17.3;
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    const fx = x - ix, fy = y - iy, fz = z - iz;
    for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let l = -1; l <= 1; l++) {
      const hh = hash33JS(ix + l, iy + j, iz + k);
      if (hh[2] > 0.5) continue;
      const d = Math.hypot(l + hh[0] - fx, j + hh[1] - fy, k + hh[2] - fz);
      const q = d / (0.16 + 0.3 * hh[1]);
      if (q < 1.7) {
        const rim = Math.exp(-(q - 1) * (q - 1) * 14) * 0.3;
        const ss = Math.min(1, Math.max(0, (q - 1.7) / (1.0 - 1.7)));
        h += (q < 1 ? (q * q - 1) * 0.75 + rim : rim * ss * ss * (3 - 2 * ss)) * dp;
      }
    }
    sc *= 2.3; dp *= 0.5;
  }
  return h;
}
const sstep = (e0, e1, x) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };

function heightJS(nx, ny, nz, v, oct) {
  const so = v.seedOffset, f = v.freq, rp = v.reliefP || [0, 0, 0, 0], imp = v.impact || [0, 1, 0, 0];
  const px = nx * f + so[0], py = ny * f + so[1], pz = nz * f + so[2];
  const wx = snoiseJS(px + 1.7, py + 1.7, pz + 1.7), wy = snoiseJS(px + 8.3, py + 8.3, pz + 8.3), wz = snoiseJS(px + 3.1, py + 3.1, pz + 3.1);
  const qx = px + wx * v.warp, qy = py + wy * v.warp, qz = pz + wz * v.warp;
  let h = fbmJS(qx, qy, qz, oct) * 0.5 + 0.5;
  const rel = v.relief || 0;
  if (rel === 1) h = h * 0.55 + 0.1 + ridgedJS(qx * 0.9 + 5, qy * 0.9 + 5, qz * 0.9 + 5, oct) * rp[1] * 0.75;
  else if (rel === 2) { const hs = h * rp[0], fl = Math.floor(hs); h = (fl + sstep(0.5 - rp[1], 0.5 + rp[1], hs - fl)) / rp[0]; }
  else if (rel === 3) h = h * 0.75 + 0.12 + cratersJS(nx, ny, nz, [so[0] * 0.37, so[1] * 0.37, so[2] * 0.37], rp[0], rp[1], oct >= 6 ? 3 : oct >= 4 ? 2 : 1);
  else if (rel === 4) {
    const c = 1 - Math.abs(snoiseJS(px * rp[0] + wx * 0.8, py * rp[0] + wy * 0.8, pz * rp[0] + wz * 0.8));
    const c2 = 1 - Math.abs(snoiseJS(px * rp[0] * 2.3 + wx * 1.3 + 7, py * rp[0] * 2.3 + wy * 1.3 + 7, pz * rp[0] * 2.3 + wz * 1.3 + 7));
    h -= (c ** 12 + c2 ** 16 * 0.6) * rp[1];
  } else if (rel === 5) {
    const vr = voronoiJS(nx * rp[0] + so[0] * 0.05, ny * rp[0] + so[1] * 0.05, nz * rp[0] + so[2] * 0.05);
    h = 0.22 + vr[2] * 0.55 + (h - 0.5) * 0.45;
    h += sstep(0.12, 0, vr[1] - vr[0]) * rp[1] * (0.6 + 0.4 * snoiseJS(px * 3, py * 3, pz * 3));
  }
  if (imp[3] > 0) {
    const d = Math.acos(Math.min(1, Math.max(-1, nx * imp[0] + ny * imp[1] + nz * imp[2]))) / imp[3];
    h += (d < 1 ? (d * d - 1) * 0.32 : 0) + Math.exp(-(d - 1) * (d - 1) * 22) * 0.16 + Math.exp(-d * d * 36) * 0.12;
  }
  return Math.min(1, Math.max(0, (h - 0.5) * 1.6 + 0.5));
}

/**
 * Altura del terreno en CPU, igual que la del shader. (x, y, z) es una dirección en el espacio local
 * de la superficie (planet.mesh.worldToLocal(punto)). Acepta el handle, la spec o el objeto visual.
 * Devuelve { altura 0..1, tierra, mar, gas }.
 */
export function sampleHeight(target, x, y, z, octaves) {
  const v = target?.visual ?? target;
  if (!v || !v.seedOffset || v.type === 6) return { altura: 0.5, tierra: false, mar: false, gas: true };
  const l = Math.hypot(x, y, z) || 1;
  const h = heightJS(x / l, y / l, z / l, v, octaves ?? Math.min(7, (v.octaves ?? 6) + 1));
  const mar = v.sea > 0 && h < v.sea;
  return { altura: h, tierra: !mar, mar, gas: false };
}

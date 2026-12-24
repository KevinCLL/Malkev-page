// planetas.js · Generador de planetas procedurales de La Malkevnia (v3)
// Módulo ES autocontenido. Depende solo de 'three' (three@0.160.0 vía importmap).
// ARCHIVO GENERADO: se construye con `node construir.mjs` a partir de src/. No lo edites a mano.
//
// Determinista: la misma semilla (y las mismas opciones) da siempre el mismo planeta: nombre, lore, datos,
// relieve, biomas, nubes, anillos, lunas y anomalías.
//
// Cómo funciona: el relieve, el color y las nubes de cada planeta se calculan una sola vez en la GPU (se
// «hornean» en mapas cúbicos) y cada fotograma solo los ilumina. Por eso hay mucho más detalle que en la v2
// y a la vez va más ligero en móvil, en realidad virtual y con muchos planetas a la vista.
//
// API pública (ver README.md):
//   planetSpec(seed, opts?)       -> { meta, visual }   datos puros, sin GPU
//   generatePlanet(seed, opts?)   -> { group, mesh, meta, visual, uniforms, companions, update, preparar, leerAlturas,
//                                      setLightDirection, setSunPosition, setLightColor, lightDirection, lightColor, dispose }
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
  amatista: [
    'Una geoda abierta del tamaño de un mundo, con prismas violetas que se alzan kilómetros.',
    'De cerca es un bosque de cristales; de lejos, una uva luminosa colgada en la oscuridad.',
    'Cuando sale el sol, todo el horizonte se enciende en violeta a la vez.',
  ],
  opalo: [
    'Su superficie lechosa esconde fuegos de todos los colores que cambian según desde dónde se mire.',
    'Agua y sílice en capas finísimas: el planeta entero juega con la luz.',
    'Nadie se pone de acuerdo sobre su color, y todos tienen razón.',
  ],
  bismuto: [
    'Escaleras de metal que nadie construyó, oxidadas en todos los colores del arcoíris.',
    'Sus cristales crecen en espirales cuadradas, como si el planeta hubiera sido diseñado con regla.',
    'Parece la maqueta de una ciudad imposible, pero solo es bismuto enfriándose muy despacio.',
  ],
  marmol: [
    'Mármol pulido por el viento, con vetas que recorren continentes enteros.',
    'Una escultura sin terminar: valles lisos, cantos suaves y venas de oro.',
    'Las cuevas son tan blancas que las linternas sobran.',
  ],
  mercurio: [
    'Un océano de metal líquido sin orillas, tan brillante que refleja la nave entera.',
    'Las olas son lentas y pesadas, y cada una lleva dentro una copia del cielo.',
    'No hay suelo: solo un espejo que tiembla.',
  ],
  ciudad: [
    'No queda ni un metro sin tejado: la ciudad da la vuelta al planeta y se encuentra consigo misma.',
    'De noche es más brillante que de día. Las avenidas se siguen con el dedo desde la órbita.',
    'Tiene tantos barrios que nadie ha vivido lo suficiente para verlos todos.',
  ],
};

/** Una frase para cada variante: el lore cuenta lo que se ve. */
const LORE_VARIANTE = {
  rocoso: {
    lunar: 'Los mares oscuros son lava antigua que se enfrió en silencio; los rayos claros, cicatrices recientes.',
    mercurio: 'Hay cráteres dentro de cráteres dentro de cráteres, y ninguno se ha borrado nunca.',
    placas: 'Su corteza está rota en placas que crujen al amanecer, cuando el frío cede.',
    bicolor: 'Una mitad es clara como la ceniza y la otra oscura como el café, y nadie sabe por qué.',
    montanoso: 'Cordilleras sin aire ni nieve, afiladas como el primer día, porque aquí nada las desgasta.',
    erosionado: 'Por estos valles corrió agua una vez. Ya no se acuerda nadie, salvo las piedras.',
  },
  desertico: {
    marciano: 'Un cañón más largo que un continente parte el óxido en dos, y los volcanes asoman por encima del polvo.',
    dunas: 'Dunas que cambian de forma cada noche y un viento que nunca termina de contar lo que sabe.',
    mesas: 'Cada estrato es un millón de años; las mesetas son estanterías llenas de tiempo.',
    palido: 'Un desierto casi blanco, tan luminoso que la cabina se atenúa sola al acercarse.',
    negro: 'Arena volcánica negra, tibia al tacto, con vetas de óxido que parecen brasas apagadas.',
    oasis: 'Alrededor de cada mar pequeño crece un anillo verde, y entre uno y otro, días de camino.',
  },
  oceanico: {
    global: 'No hay orillas: solo horizonte, y alguna cima solitaria que asoma para tomar aire.',
    plancton: 'El plancton florece en remolinos de miles de kilómetros y tiñe el mar como una acuarela.',
    tormentoso: 'Sus huracanes tienen nombre propio y llevan siglos dando vueltas sin prisa.',
    banquisa: 'La mitad del año el mar se cierra en placas de hielo que se saludan al chocar.',
  },
  archipielago: {
    volcanico: 'Miles de islas volcánicas, cada una con su playa negra y su nube particular.',
    atolones: 'Atolones y lagunas turquesa hasta donde alcanza la vista; el fondo se ve desde la órbita.',
    laberinto: 'Canales y estrechos que se cruzan sin plan alguno: perderse aquí es parte del viaje.',
  },
  continental: {
    templado: 'Selvas, desiertos, praderas y glaciares conviven en un mismo planeta, como un atlas abierto.',
    pangea: 'Un único supercontinente: verde en las costas, y en el centro un desierto que no conoce el mar.',
    tectonico: 'Las cordilleras dibujan los bordes de las placas, como costuras de una colcha.',
    sabana: 'Hierba dorada hasta el horizonte y tardes que duran lo que uno quiera.',
  },
  vergel: {
    selva: 'La selva lo cubre casi todo, y los ríos son la única forma de orientarse.',
    lagos: 'Tiene más lagos que nombres; los mapas se rinden y ponen números.',
    floral: 'La vegetación florece por continentes, y el planeta cambia de color según la estación.',
  },
  tundra: {
    lagos: 'Lagos helados como espejos rotos, y un sol que nunca sube del todo.',
    glaciar: 'Los glaciares avanzan un palmo al día, con toda la calma del mundo.',
    estepa: 'Hierba rala, viento constante y una luz dorada que dura horas en cada atardecer.',
  },
  pantanoso: {
    cienaga: 'Agua oscura, juncos y un zumbido de vida que no cesa ni de noche.',
    manglar: 'Ríos lentos que se dividen y vuelven a juntarse, como si dudaran del camino.',
    niebla: 'La niebla no se levanta nunca; sus habitantes, si los hay, no deben de saber que existen las estrellas.',
  },
  volcanico: {
    calderas: 'Volcanes escudo tan anchos que desde la cima no se ve la ladera, solo más volcán.',
    coladas: 'Ríos de lava trazan su superficie como venas encendidas bajo una costra negra.',
    grietas: 'El suelo se abre en grietas ardientes que se ven a simple vista desde la órbita.',
    ceniza: 'Nieva ceniza, despacio y sin ruido, sobre un paisaje que parece dibujado a lápiz.',
  },
  magma: {
    oceano: 'Un océano de roca fundida cubre el planeta entero; de noche es una brasa suspendida en el vacío.',
    placas: 'Placas de costra negra flotan a la deriva, se rompen y se vuelven a soldar.',
    hemisferio: 'Media cara es piedra y la otra media, fuego. La frontera entre las dos no para quieta.',
  },
  invernadero: {
    acido: 'Nubes espesas de ácido lo envuelven por completo; bajo ellas, el suelo hierve en silencio.',
    coral: 'Desde la órbita parece un caramelo de coral; abajo, la presión aplastaría un submarino.',
    verdoso: 'Su cielo es verde pálido y huele a piscina, según el sensor más optimista de la nave.',
    violeta: 'Capas de nubes violetas resbalan unas sobre otras, y nadie ha visto nunca lo que hay debajo.',
  },
  metano: {
    bruma: 'Una bruma naranja lo tapa todo; por encima flota un velo violeta finísimo.',
    lagos: 'Llueve metano despacio sobre lagos negros y quietos como el aceite.',
    dunas: 'Dunas de hollín oscuro rodean el planeta como líneas de pentagrama.',
  },
  helado: {
    europa: 'Grietas rojizas cruzan el hielo de lado a lado; debajo hay un mar que nunca ha visto el sol.',
    encelado: 'Del polo sur salen géiseres de hielo que llegan al espacio y se quedan ahí, brillando.',
    pluton: 'Una llanura clara de hielo de nitrógeno late muy despacio, bajo capas de bruma azul.',
    triton: 'El casquete rosado se arruga como la piel de un melón y suelta penachos oscuros al amanecer.',
    ganimedes: 'Terrenos viejos y oscuros, surcos claros y cráteres que salpican hielo limpio.',
    glaciar: 'Glaciares azules y grietas tan profundas que el eco tarda minutos en volver.',
  },
  ciudad: {
    dorada: 'De noche, las avenidas de luz dorada se siguen con el dedo desde la órbita.',
    neon: 'Los letreros de neón se ven desde el espacio, y alguno parece que nos guiña.',
    jardin: 'Entre barrio y barrio dejaron bosques y embalses, y juraron no tocarlos nunca.',
    industrial: 'Una bruma cobriza cubre las fábricas; dicen que cada tarde regala el mejor atardecer del sector.',
  },
  gaseoso: {
    joviano: 'Bandas crema y canela que se empujan unas a otras, y una tormenta más vieja que cualquier idioma.',
    saturnal: 'Un gigante pálido y sereno, tan ligero que flotaría en una bañera lo bastante grande.',
    tormenta: 'Nubes de color pizarra revueltas hasta el fondo; el radar solo devuelve truenos.',
    pastel: 'Colores de helado que se mezclan sin prisa y nunca llegan a ser uno solo.',
    purpura: 'Púrpura en todas sus versiones. La tripulación votó, y es el favorito de la nave.',
    esmeralda: 'Verde musgo y oro viejo, como la tapa de un libro encuadernado en piel.',
    carbon: 'Casi negro: se lo traga todo salvo unas vetas de brasa que asoman entre las nubes.',
  },
  gigante_helado: {
    neptuniano: 'Azul profundo, con cirros blancos que corren más que el sonido.',
    uraniano: 'Gira tumbado, como si se hubiera cansado de estar de pie hace mucho.',
    lavanda: 'Un gigante lavanda que huele a silencio, o eso dice la nariz electrónica de a bordo.',
    marino: 'Remolinos verde mar que se abren y se cierran como si respirasen.',
  },
  jupiter_caliente: {
    brasa: 'Su cara nocturna brilla de puro calor, con nubes negras flotando sobre la brasa.',
    zafiro: 'Azul precioso y engañoso: allí llueve vidrio, y llueve de lado.',
    hinchado: 'El calor lo ha inflado como un globo; tiene el tamaño de un gigante y el peso de casi nada.',
  },
  mini_neptuno: {
    crema: 'Una neblina color crema difumina el sol en un halo enorme.',
    celeste: 'Demasiado grande para ser rocoso y demasiado pequeño para ser gigante: un mundo de brumas celestes.',
    malva: 'Bruma malva de arriba abajo; el horizonte es solo una opinión.',
    agua: 'Un océano hirviente bajo kilómetros de vapor; no hay superficie, solo un punto en el que dejas de caer.',
  },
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
  amatista: ['el prisma más alto', 'una geoda sin abrir', 'el valle violeta'],
  opalo: ['una veta de fuego verde', 'la llanura lechosa', 'el charco de colores'],
  bismuto: ['la escalera mayor', 'una espiral cuadrada', 'la terraza azul'],
  marmol: ['una cantera olvidada', 'la veta de oro', 'la columna caída'],
  mercurio: ['el centro del espejo', 'una ola inmóvil', 'la gota más grande'],
  ciudad: ['la azotea más alta', 'el barrio de los relojes', 'una estación de metro sin nombre'],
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
    const G = (v.gasP = { ban: [12, 0.2, 0.7, 0], hexa: [0.3, 0, 0, 0], pal: [], tur: [0.8, 3, 0.8, 30], ga2: [1, 0.35, 0, 0], vort: [], polo: { color: 0x8a94a8, int: 0 }, termico: null, viento: r.range(0.03, 0.06), relieve: 1 });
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
  binario: { nombre: 'Planeta doble', descr: 'Orbita junto a {comp}, un compañero de tamaño parecido, alrededor de un centro común. Los dos se muestran siempre la misma cara.' },
  triple: { nombre: 'Sistema triple', descr: 'Forma un trío con {comp} y {comp2}, encajados en órbitas que en teoría no deberían ser estables.' },
  roseta: { nombre: 'Roseta de Klemperer', descr: 'Tres mundos casi gemelos giran en formación de triángulo perfecto, como un tiovivo celeste.' },
  contacto: { nombre: 'Planetas en contacto', descr: 'Está fundido con {comp}: dos mundos que se tocan y comparten un cinturón de niebla.' },
  puente: { nombre: 'Puente de materia', descr: 'Un río de materia fluye de {comp} hacia él a través del vacío.' },
  cola: { nombre: 'Cola de evaporación', descr: 'Su estrella le arranca la atmósfera y la estira en una cola larga, como la de un cometa.' },
  anilloPolar: { nombre: 'Anillo polar', descr: 'Sus anillos giran de polo a polo, algo que ningún modelo sabe explicar.' },
  dobleAnillo: { nombre: 'Anillos cruzados', descr: 'Tiene dos sistemas de anillos con inclinaciones distintas que se cruzan en el cielo.' },
  impacto: { nombre: 'Gran cuenca de impacto', descr: 'Una cuenca de impacto gigantesca, rodeada de anillos de montañas, domina un hemisferio.' },
  hexagono: { nombre: 'Hexágono polar', descr: 'Sobre su polo norte gira una corriente en chorro con forma de hexágono perfecto.' },
  retrogrado: { nombre: 'Rotación retrógrada', descr: 'Gira al revés que casi todos sus vecinos: allí el sol sale por el oeste.' },
  ojo: { nombre: 'Mundo ojo', descr: 'Mira siempre a su estrella: un ojo de mar y desierto rodeado de hielo, con toda la vida en el borde del párpado.' },
  informe: { nombre: 'Mundo sin redondear', descr: 'Es tan pequeño que su gravedad no ha podido redondearlo: más patata que planeta, con todo el cariño.' },
};
const anom = (k, vars = {}) => ({ clave: k, nombre: ANOMALIAS[k].nombre, descripcion: fill(ANOMALIAS[k].descr, vars) });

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
/** Clases de tamaño con nombre propio. */
/** «Mundo de ópalo» + «de ópalo lechoso» -> «Mundo de ópalo lechoso»; «Mundo de metano» + «de lagos…» -> «con lagos…». */
function describe(tipo, variante) {
  if (!variante) return tipo;
  const base = tipo.split(' '), v = variante.split(' ');
  if (v[0] !== 'de' || !base.includes('de')) return `${tipo} ${variante}`;
  if (v[1] === base[base.length - 1]) return [tipo, ...v.slice(2)].join(' ');
  const resto = v.slice(1).join(' ');
  return /mercurio|obsidiana|ámbar/.test(tipo) ? `${tipo}, ${resto}` : `${tipo} con ${resto}`;
}

const textoDia = (h) => (h >= 72 ? `${(h / 24).toLocaleString('es-ES', { maximumFractionDigits: 1 })} días` : `${h.toLocaleString('es-ES')} h`);

function claseTamano(radioKm, gas) {
  if (gas) return radioKm > 90000 ? 'Supergigante' : radioKm > 40000 ? 'Gigante' : radioKm > 23000 ? 'Gigante menor' : 'Subneptuno';
  return radioKm < 620 ? 'Asteroide mayor' : radioKm < 1700 ? 'Mundo enano' : radioKm < 4200 ? 'Mundo menor' : radioKm < 8000 ? 'Tamaño terrestre' : 'Supertierra';
}

function moonSpec(rng, planetName, i, giant) {
  const tipo = rng.weighted([['rocoso', 6], ['helado', giant ? 7 : 2.5], ['volcanico', giant ? 1 : 0.5], ['desertico', 1], ['tundra', giant ? 0.5 : 0.3],
    ['oceanico', 0.3], ['azufre', giant ? 2 : 0.3], ['metano', giant ? 1 : 0.1], ['hierro', 0.4], ['sal', 0.3], ['diamante', 0.2], ['amatista', 0.2], ['ciudad', 0.15]]);
  const r = giant ? rng.range(0.04, 0.16) : rng.range(0.08, 0.27);
  const nombre = rng.chance(0.5) ? makeWord(rng, 2, 2) : `${planetName.split(' ')[0]} ${String.fromCharCode(98 + i)}`;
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
  const nombre = makePlanetName(rng);
  const designacion = `MKV-${rng.int(1000, 9999)}${rng.pick(['b', 'c', 'd', 'e', 'f'])}`;
  const sector = `${makeWord(rng, 2, 2)}-${rng.int(1, 12)}`;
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
        anomalias.push(anom(modo, loreVars));
        if (multiple.visual.puente) anomalias.push(anom('puente', loreVars));
        acopladoMarea = true;
        visual.spin = 0;
      }
    }
    const tailChance = tipo === 'jupiter_caliente' ? 0.6 : tipo === 'magma' ? 0.35 : tipo === 'volcanico' ? 0.12 : temperatura > 450 ? 0.2 : 0;
    if (arng.chance(tailChance)) {
      const tc = arng.pick([0xffb347, 0xff7fbf, 0x9fd8ff, visual.atm.color]);
      visual.cola = { color: tc, longitud: Math.min(arng.range(4, 9), Math.max(3.5, alcance)), cantidad: arng.int(1000, 1700) };
      anomalias.push(anom('cola'));
    }
    if (visual.anillos.length && arng.chance(0.06)) {
      visual.anillos[0].tilt = Math.PI / 2 + arng.range(-0.15, 0.15);
      anomalias.push(anom('anilloPolar'));
    } else if (!visual.anillos.length && arng.chance(0.02)) {
      const R = anillo(arng, arng.pick(['gema', 'hielo', 'roca']));
      R.tilt = Math.PI / 2 + arng.range(-0.15, 0.15);
      visual.anillos.push(R);
      anomalias.push(anom('anilloPolar'));
    }
    if (visual.anillos.length === 1 && arng.chance(0.08)) {
      const R0 = visual.anillos[0], R = anillo(arng, arng.pick(['gema', 'hielo', 'polvo', 'roca']));
      R.inner = R0.outer + arng.range(0.1, 0.4); R.outer = R.inner + arng.range(0.3, 0.8);
      R.tilt = R0.tilt + arng.range(0.5, 1.1) * (arng.chance(0.5) ? 1 : -1); R.yaw = arng.range(0, Math.PI);
      visual.anillos.push(R);
      anomalias.push(anom('dobleAnillo'));
    }
    if (!gas && !vivos && visual.suelo.cuerpo !== 'ciudad' && !visual.relieve.fac && !visual.forma && arng.chance(0.09)) {
      visual.relieve.cuenca = [...randomDir(arng, -0.6, 0.6), arng.range(0.28, 0.5)];
      anomalias.push(anom('impacto'));
    }
    if (visual.gasP?.hexa[1]) anomalias.push(anom('hexagono'));
    if (vivos && !multiple && !acopladoMarea && arng.chance(0.08)) acopladoMarea = true;
    if (!acopladoMarea && arng.chance(0.06)) {
      visual.spin = -Math.abs(visual.spin);
      anomalias.push(anom('retrogrado'));
    }
  }
  // Mundos acoplados con clima: el punto que mira a la estrella es el más cálido
  if (acopladoMarea && vivos && !multiple && !opts._companero) {
    visual.suelo.ojo = [1, 0, 0, 1];
    visual.suelo.clima = [Math.max(0.5, visual.suelo.clima[0]), 0, visual.suelo.clima[2], visual.suelo.clima[3]];
    anomalias.push(anom('ojo'));
  }
  if (visual.forma) anomalias.push(anom('informe'));
  if (acopladoMarea) visual.spin = 0;
  if (multiple) nLunas = Math.min(nLunas, 2);
  // Sitio para las lunas: por fuera de los anillos y de los compañeros, y dentro del alcance
  let dist = visual.anillos.length ? Math.max(...visual.anillos.map((r) => r.outer)) + 0.35 : 1.75;
  if (multiple) dist = Math.max(dist, ...multiple.visual.companeros.map((c) => c.distancia + c.escala)) + 0.9;
  const hueco = alcance - dist;
  nLunas = hueco < 0.12 ? 0 : Math.min(nLunas, Math.max(1, Math.floor(hueco / 0.30)));
  compat(visual);

  const lunas = [];
  for (let i = 0; i < nLunas; i++) lunas.push(moonSpec(rng, nombre, i, giant));

  const periodoOrbital = opts.contexto?.periodoDias;
  const duracionDia = multiple ? +multiple.meta.periodoHoras.toFixed(1)
    : acopladoMarea ? +((periodoOrbital ?? rng.range(3, 40)) * 24).toFixed(1) : diaRand;

  // Lore
  const lunasTxt = nLunas === 0 ? 'nada que se vea' : nLunas === 1 ? 'su única luna' : `sus ${nLunas} lunas`;
  const vars = { ciclo: rng.int(212, 989), sonda: rng.pick(SONDAS), pulso: rng.int(3, 41), lugar: rng.pick(LUGARES[tipo]), lunasTxt, aurora: visual.auroraNombre, n: nLunas, ...loreVars };
  const generica = fill(rng.pick(DESCR[tipo]), vars);
  const lore = [fill(rng.pick(ORIGEN), vars), LORE_VARIANTE[tipo]?.[visual.variante] ?? generica];
  if (anomalias.length) lore.push(anomalias[0].descripcion);
  const rasgos = [];
  if (visual.auroras) rasgos.push(RASGO_AURORA);
  if (visual.rayos) rasgos.push(RASGO_RAYOS);
  if (visual.anillos.length) rasgos.push(RASGO_ANILLOS);
  if (nLunas >= 4) rasgos.push(RASGO_MUCHAS_LUNAS);
  if (visual.nubes?.cic.length) rasgos.push(RASGO_HURACAN);
  if (visual.nubes?.polvo) rasgos.push(RASGO_POLVO);
  if (rasgos.length && rng.chance(0.75)) lore.push(fill(rng.pick(rng.pick(rasgos)), vars));
  if (opts.contexto?.estrella) {
    const c = opts.contexto;
    const dist = Number.isFinite(c.aUA) ? ` a ${c.aUA.toLocaleString('es-ES', { maximumFractionDigits: 2 })} UA` : '';
    lore.push(acopladoMarea && !multiple ? `Orbita ${c.estrella}${dist} mostrándole siempre la misma cara.` : `Orbita ${c.estrella}${dist}${c.periodoDias ? `, con un año de ${Math.round(c.periodoDias).toLocaleString('es-ES')} días` : ''}.`);
  } else if (acopladoMarea && !multiple && !opts._companero && !visual.suelo.ojo) lore.push('Siempre muestra la misma cara a su estrella: un lado de día eterno y otro de noche sin fin.');
  lore.push(fill(rng.pick(LEYENDAS), vars));
  if (rng.chance(0.55)) lore.push(rng.pick(CONSEJOS));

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

// Ruido del horno: simplex con gradiente analítico (webgl-noise, MIT) y familia de ayudas ph_*
const RUIDO_HORNO = /* glsl */`
vec3 m289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 m289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 prm(vec4 x){return m289(((x*34.0)+10.0)*x);}
float snG(vec3 v,out vec3 gr){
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
  gr=105.0*(-8.0*(t.x*x0+t.y*x1+t.z*x2+t.w*x3)+m4.x*p0+m4.y*p1+m4.z*p2+m4.w*p3);
  return 105.0*dot(m4,pd);
}
float sn(vec3 v){vec3 g;return snG(v,g);}
const mat3 GIRO=mat3(0.00,0.80,0.60,-0.80,0.36,-0.48,-0.60,-0.48,0.64);
float fbm(vec3 p,int oct){
  float a=0.5,s=0.0,n=0.0;
  for(int i=0;i<9;i++){if(i>=oct)break;s+=a*sn(p);n+=a;p=GIRO*p*2.03+vec3(1.7,9.2,4.1);a*=0.5;}
  return s/n;
}
vec3 sn3(vec3 p){return vec3(sn(p),sn(p.yzx+vec3(31.4,17.2,8.3)),sn(p.zxy+vec3(-11.8,42.7,23.1)));}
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
float ridged(vec3 p,int oct,float afil,out vec3 g){
  float s=0.0,a=0.5,w=1.0,nr=0.0,f=1.0;vec3 gd;g=vec3(0.0);
  for(int i=0;i<8;i++){
    if(i>=oct)break;
    float v=snG(p,gd);
    float r=1.0-abs(v);
    r=pow(r,afil)*w;
    if(i<2)g+=-sign(v)*gd*a*w*f;
    w=clamp(r*1.9,0.0,1.0);
    s+=r*a;nr+=a;p=p*2.07+vec3(3.1,1.7,5.3);a*=0.5;f*=2.07;
  }
  return s/nr;
}
float sat(float x){return clamp(x,0.0,1.0);}
float lum(vec3 c){return dot(c,vec3(0.299,0.587,0.114));}
void base2(vec3 n,out vec3 t1,out vec3 t2){vec3 up=abs(n.y)>0.99?vec3(1.0,0.0,0.0):vec3(0.0,1.0,0.0);t1=normalize(cross(up,n));t2=cross(n,t1);}
vec3 rotY(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x*c+v.z*s,v.y,-v.x*s+v.z*c);}
vec3 rotEje(vec3 v,vec3 e,float a){float c=cos(a),s=sin(a);return v*c+cross(e,v)*s+e*dot(e,v)*(1.0-c);}
`;

const CUBO_GLSL = /* glsl */`
uniform int uCara;uniform float uTam;varying vec2 vUv;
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
// Cada ingrediente se compila solo si el planeta lo usa (defines I_*).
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
#define TEXEL (1.6/uTam)  // ancho de un texel, en radianes: nada se dibuja más fino, o saldría a trazos
#ifdef I_CRAT
float crateres(vec3 n,float mar){
  float H=0.0,K=uCrat.x,dp=uCrat.y;
  vec3 nn=normalize(n+sn3(n*9.0+uSem)*0.006+sn3(n*3.1+uSem)*0.012);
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
  vec3 p=n*uBase.x+uSem;
  vec3 w=sn3(p*0.8+vec3(4.2,1.3,7.7));
  vec3 q=p+w*uBase.y;
  vec3 gd,G=vec3(0.0),Gt=vec3(0.0),x=q;mat3 M=mat3(1.0);
  float s=0.0,a=0.5,nr=0.0,f=1.0;
  for(int i=0;i<10;i++){
    if(i>=int(uBase.z))break;
    float v=snG(x,gd);
    G+=gd*a;
    if(i<3)Gt+=(gd*M)*a*f;
    s+=a*v/(1.0+uBase.w*dot(G,G));nr+=a;
    x=GIRO*x*2.03+vec3(1.7,9.2,4.1);M=GIRO*M;a*=0.5;f*=2.03;
  }
  float h=s/nr;
  vec3 gb=Gt*uBase.x;
  float tierra=1.0,cord=0.0;
#ifdef I_CONT
  {
    float c=fbm(q*uCont.y+vec3(13.0,5.0,2.0),6)*1.25+h*0.25-uCont.z;
    tierra=smoothstep(-0.06,0.08,c);
    h=mix(c*0.7-0.07,0.03+0.15*sat(c*1.5)+h*uCont.w,tierra);
  }
#endif
#ifdef I_PLAC
  {
    vec3 nw=normalize(n+w*0.10+sn3(p*2.6)*0.035+sn3(p*7.0)*0.01);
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
  {
    vec3 gm;
    float mk=smoothstep(1.0-uMont.w,1.3-uMont.w,sn(p*0.6+vec3(9.0,2.0,4.0))*0.5+0.5);
    mk=max(mk,cord);
    float r=ridged(q*uMont.y+vec3(5.0),int(uBase.z),uMont.z,gm);
    h+=uMont.x*mk*(r-0.12)*(0.25+0.75*tierra);
    gb+=gm*uBase.x*uMont.y*uMont.x*mk;
  }
#endif
#ifdef I_EROS
  {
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
  for(int i=0;i<I_VOL;i++){
    vec4 v=uVol[i];vec3 dv=n-v.xyz;float d=length(dv)/v.w;
    if(d<1.35){
      float rg=sn(normalize(dv+1e-5)*5.0+v.xyz*9.0)*0.5+sn(n*24.0+uSem)*0.25;
      float dd=d*(1.0+0.09*rg);
      float cono=pow(sat(1.0-dd*0.8),2.2)+0.12*sat(1.0-dd);
      float cal=smoothstep(0.17,0.125,dd);
      h+=uVolA*(v.w/0.3)*(mix(cono,0.52,cal)+0.035*rg*sat(1.0-dd)*(1.0-cal));
    }
  }
#endif
#ifdef I_CAN
  {
    // Cauces secos: anchura y hondura cambian a lo largo, y se pierden en vez de cerrar el círculo
    vec3 gv,xc=q+sn3(q*uCan.y*2.7)*0.10/uCan.y+sn3(q*uCan.y*8.0)*0.028/uCan.y;
    float F=uBase.x*uCan.y,mk=smoothstep(0.0,0.62,sn(p*0.75+vec3(3.0,6.0,1.0))+0.42*sn(p*2.9+vec3(1.0,4.0,9.0)));
    float v1=snG(xc*uCan.y+w*0.6,gv);float d1=abs(v1)/max(length(gv)*F,0.4*F);
    float a1=uCan.z*(0.10+0.95*mk)*0.62/F;
    float c1=smoothstep(1.0,0.35,d1/max(a1,TEXEL*2.0))*smoothstep(0.3,2.0,a1/TEXEL)*(0.25+0.75*mk);
    float v2=snG(xc*uCan.y*2.3+vec3(7.0),gv);float d2=abs(v2)/max(length(gv)*F*2.3,0.9*F);
    float ce=exp(-pow(d1*F/(uCan.z*3.2),2.0));
    float a2=a1*0.55*(0.3+0.7*ce);
    float c2=smoothstep(1.0,0.3,d2/max(a2,TEXEL*2.0))*smoothstep(0.3,2.0,a2/TEXEL)*ce*mk;
    h-=uCan.x*max(c1,c2*0.6);
    if(uCanG.w>0.0){
      vec3 e=uCanE.xyz,c=uCanG.xyz;
      float an=atan(dot(n,cross(e,c)),dot(n,c));
      float lt=dot(n,e)+sn(n*3.0+uSem)*0.05+fbm(n*11.0+uSem,4)*0.035;
      float an2=uCanE.w*sqrt(sat(1.0-pow(an/uCanG.w,2.0)));
      float u=abs(lt)/max(an2,1e-4);
      h-=uCan.x*1.6*smoothstep(1.0,0.72,u)*step(0.0001,an2)*(1.0-0.35*smoothstep(0.25,0.05,u));
    }
  }
#endif
#ifdef I_TERR
  {
    float ru=sn(p*1.9)*uTerr.w+fbm(p*6.0,3)*uTerr.w*0.6;
    float ht=(h+1.0)*uTerr.x+ru;float fl=floor(ht);
    h=mix(h,(fl+smoothstep(0.5-uTerr.y,0.5+uTerr.y,ht-fl)-ru*0.85)/uTerr.x-1.0,uTerr.z);
  }
#endif
#ifdef I_DUN
  {
    vec3 vt=uViento-n*dot(uViento,n);
    vt=normalize(vt+(sn3(n*2.1+uSem)*0.45));
    vt=vt-n*dot(vt,n);
    float mk=smoothstep(1.0-uDun.z,1.25-uDun.z,sn(p*0.8+vec3(2.0,8.0,1.0))*0.5+0.5)*smoothstep(0.55,-0.05,h);
    vec4 d=franjas(n*uDun.y+uSem,vt);
    float cre=d.x*0.5+0.5;
    h+=uDun.x*mk*(pow(cre,1.5)*1.3-0.4);
  }
#endif
#ifdef I_POL
  {
    vec3 nw=normalize(n+sn3(n*uPol.x*0.9+uSem)*0.10/uPol.x);
    vec3 c1,c2,h1,h2;float d1,d2;
    semillas(nw,uPol.x,uSem*0.53,c1,c2,h1,h2,d1,d2);
    float bd=bordeCelda(nw,c1,c2)*uPol.x;float ag=max(0.0488,TEXEL*1.5*uPol.x);
    float mk=smoothstep(1.0-uPol.w,1.12-uPol.w,sn(p*0.7+vec3(3.0,1.0,6.0))*0.5+0.5);
    h+=mk*(uPol.z*(smoothstep(0.0,0.45,bd)-0.5)-uPol.y*exp(-bd*bd/(ag*ag))*min(1.0,0.0488/ag)+(h1.z-0.5)*uPol.z*0.6);
  }
#endif
#ifdef I_LIN
  {
    float hl=0.0;
    for(int i=0;i<28;i++){
      if(i>=int(uLin.x))break;
      float fi=float(i);
      vec3 e=normalize(ph_hash33(vec3(fi*3.7+0.5,uSem.x,uSem.y))-0.5);
      vec3 r=ph_hash33(vec3(fi*5.1+1.0,uSem.y,uSem.z));
      float L=dot(n,e)-(r.x-0.5)*1.3+sn(n*1.7+vec3(fi*5.0,0.0,uSem.x))*uLin.w+sn(n*6.0+vec3(fi*3.0))*uLin.w*0.12;
      float an=uLin.y*(0.35+1.3*r.y*r.y);
      float tr=smoothstep(0.38,0.55,sn(n*1.2+vec3(fi*9.1,uSem.z,0.0))*0.5+0.5+r.z*0.25);
      float am=max(an,TEXEL*2.7);tr*=an/am;
      float u=abs(L)/am;
      if(u<4.0)hl+=tr*(exp(-(u-1.1)*(u-1.1)*5.0)-0.95*exp(-u*u*4.0))*(0.5+0.5*r.z);
    }
    h+=hl*uLin.z;
  }
#endif
#ifdef I_CRAT
  {
    float mar=0.0;
#ifdef I_MARES
    mar=smoothstep(0.0,0.16,fbm(n*uMares.y+uSem*0.7,5)+uMares.x-0.5);
    h=mix(h,uMares.z+h*0.12,mar);
#endif
    h+=crateres(n,mar);
  }
#endif
#ifdef I_JOV
  for(int i=0;i<I_JOV;i++){
    vec4 c=uJov[i];float u=length(n+sn3(n*30.0+uSem)*0.05*c.w-c.xyz)/c.w;
    if(u<2.4){
      float pi=u<1.0?max(u*u-1.0,-0.62)+0.16*exp(-u*u*26.0):0.0;
      h=mix(h,h*0.6,smoothstep(1.2,0.6,u));
      h+=(pi*0.75+0.32*exp(-(u-1.0)*(u-1.0)*26.0)+(u>1.0?0.12*pow(u,-3.0)*smoothstep(2.4,1.2,u):0.12*smoothstep(0.6,1.0,u)))*c.w*2.6;
    }
  }
#endif
#ifdef I_CUENCA
  {
    vec3 nn=normalize(n+sn3(n*5.0+uSem)*0.02);
    float d=length(nn-uCuenca.xyz)/uCuenca.w;
    float pi=d<1.0?max(d*d-1.0,-0.72):0.0;
    h=mix(h,h*0.35,smoothstep(1.05,0.75,d));
    h+=0.55*pi+0.26*exp(-(d-1.0)*(d-1.0)*60.0)+0.12*exp(-(d-1.42)*(d-1.42)*90.0)+0.07*exp(-(d-1.9)*(d-1.9)*90.0)+0.14*exp(-d*d*40.0);
  }
#endif
#ifdef I_FAC
  {
    vec3 c1,c2,h1,h2;float d1,d2;
    vec3 nw=n;
    if(uFac.w>1.5)nw=normalize(n+w*0.05+sn3(p*3.0)*0.012);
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
  h=alturaCiudad(n,h);
#endif
#ifdef I_IRREG
  {
    // Mundos enanos sin redondear: la forma manda y el relieve queda como detalle
    vec3 e=normalize(ph_hash33(vec3(uSem.x,uSem.y,uIrreg.w*91.0))-0.5);
    vec3 m=normalize(n+sn3(n*1.1+uSem*0.7)*0.10);
    float el=dot(m,e);
    float fo=uIrreg.x*(el*el-0.33)*1.25+0.55*fbm(m*uIrreg.y+uSem*1.7,3);
    for(int i=0;i<4;i++){
      vec3 c=normalize(ph_hash33(vec3(float(i)*7.3+1.0,uSem.z,uSem.x))-0.5);
      float R=mix(0.28,0.62,ph_hash11(float(i)*3.7+uSem.y));float d=length(m-c)/R;
      fo-=0.34*smoothstep(1.0,0.0,d)-0.10*exp(-pow((d-1.0)*4.0,2.0));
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
  float H[3];
  for(int k=0;k<3;k++){
    vec3 m=n;if(k==1)m=normalize(n+t1*e);if(k==2)m=normalize(n+t2*e);
    H[k]=altura(m);
  }
  gl_FragColor=vec4(((H[1]-H[0])*t1+(H[2]-H[0])*t2)/e,H[0]);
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
float rayosDe(vec3 n,vec4 c){
  vec3 d3=n-c.xyz;float d=length(d3)/c.w;
  if(d>17.0)return 0.0;
  vec3 t1,t2;base2(c.xyz,t1,t2);
  float an=atan(dot(d3,t2),dot(d3,t1));vec3 ci=vec3(cos(an),sin(an),0.0);
  float k=sn(ci*3.3+c.xyz*40.0)*0.6+sn(ci*8.0+c.xyz*20.0)*0.55;
  float ray=smoothstep(0.1,0.8,k+0.25*exp(-d*0.4));
  float br=0.65+0.35*sn(n*22.0+uSem);
  return sat((ray*exp(-d*0.2)*br+exp(-(d-1.0)*(d-1.0)*0.9)*0.85)*smoothstep(17.0,9.0,d));
}
`;

const COLOR_ROCA = /* glsl */`
void pinta(vec3 n,vec4 R,float cav,float alt,out vec3 col,out float m){
  vec3 p=n*uBase.x+uSem;
  float h=R.a;float gr=fbm(n*26.0+uSem,5);float gr2=sn(n*90.0+uSem.zxy);
  float t=alt+gr*0.10;
  float fl=0.0;
#ifdef I_TERR
  t+=sn(vec3(h*uTono2.y*0.7,1.0,uSem.x))*0.16;
#endif
  col=rampa(t);
  vec3 wp=n*uTono.x+uSem*1.7;vec3 wq=wp+sn3(wp*1.3)*0.45;
  float pa=smoothstep(-0.02,0.24,fbm(wq,5)+(alt-0.5)*0.35);
  float pb=smoothstep(0.02,0.26,fbm(wq*1.3+vec3(19.0,3.0,7.0),5)-(alt-0.5)*0.4);
  col=mix(col,uPal[4]*(0.72+0.5*t),pa*uTono.y);
  col=mix(col,uPal[5]*(0.72+0.5*t),pb*uTono.z);
#ifdef I_MARES
  {
    float mar=smoothstep(0.0,0.16,fbm(n*uMares.y+uSem*0.7,5)+uMares.x-0.5);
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
  {
    float d=length(n-uCuenca.xyz)/uCuenca.w;
    col=mix(col,col*0.62+uPal[4]*0.1,smoothstep(0.95,0.6,d)*0.8);
    float ry=rayosDe(n,vec4(uCuenca.xyz,uCuenca.w*0.33));
    col=mix(col,col*1.35+vec3(0.05),smoothstep(0.9,1.3,d)*ry*0.8);
  }
#endif
#ifdef I_JOV
  {
    float ry=0.0;
    for(int i=0;i<I_JOV;i++)ry=max(ry,rayosDe(n,uJov[i]));
    col=mix(col,uPal[3]*1.15+vec3(0.04),ry*uJovR);
  }
#endif
#ifdef I_LIN
  // las grietas dejan ver el material del interior
  col=mix(col,uPal[5],smoothstep(0.01,0.09,-cav)*uAguaP.z);
#endif
#ifdef HAY_MAR
  if(h<uNiv.w){
    float pr=sat((uNiv.w-h)/max(uNiv.w-uNiv.x,0.02));
    col=mix(uAgua[1],uAgua[0],smoothstep(0.0,0.4,pr));m=1.0;
  }else{
    col=mix(col,uAgua[2],smoothstep(0.03,0.0,h-uNiv.w)*0.5);
  }
#endif
  if(uHielo.x>0.0){
    float lt=abs(n.y)+(sn(p*2.2)*0.07+gr*0.07)*uHielo.y+(alt-0.4)*uHielo.z;
    float cp=smoothstep(1.0-uHielo.x,1.0-uHielo.x+0.035,lt);
    vec3 hc=uHieloCol*(0.94+0.12*gr);
    if(uHielo.w>0.0){
      float co=acos(clamp(abs(n.y),0.0,1.0));float an=atan(n.z,n.x)*sign(n.y);
      float es=sin(an*4.0+co*46.0+sn(n*5.0+uSem)*1.3);
      hc=mix(hc,mix(col,uHieloCol,0.35),smoothstep(0.35,0.95,es)*smoothstep(0.02,0.1,co)*0.6*uHielo.w);
    }
    col=mix(col,hc,cp);m=mix(m,0.3,cp);
  }
#ifdef ALFA_LAVA
  {
    float baja=smoothstep(0.62,0.12,alt);
    float r1=pow(1.0-abs(sn(p*1.7+sn3(p*2.0)*0.35)),11.0);
    float r2=pow(1.0-abs(sn(p*4.1+sn3(p*3.0)*0.3+vec3(5.0))),15.0);
    float rio=sat(r1*1.3+r2*0.8)*smoothstep(0.75,0.25,alt)*uLava.y;
    float lago=smoothstep(uLava.x,uLava.x-0.035,alt);
    vec3 c1,c2,h1,h2;float d1,d2;
    vec3 nw=normalize(n+sn3(n*11.0+uSem)*0.012+sn3(n*4.0+uSem)*0.03);
    semillas(nw,uLava.z,uSem*0.41,c1,c2,h1,h2,d1,d2);
    float bd=bordeCelda(nw,c1,c2)*uLava.z;
    float cost=smoothstep(0.02,0.17,bd+gr*0.05)*(0.75+0.25*h1.z);
    vec3 e1,e2,k1,k2;float f1,f2;
    semillas(nw,uLava.z*3.1,uSem*0.23,e1,e2,k1,k2,f1,f2);
    float bd2=bordeCelda(nw,e1,e2)*uLava.z*3.1;
    float fuego=mix(1.0,0.10+0.32*exp(-bd2*bd2*160.0)+0.16*k1.y,cost);
    float em=max(lago*fuego,rio);
#ifdef I_VOL
    for(int i=0;i<I_VOL;i++){
      vec4 v=uVol[i];vec3 dv=n-v.xyz;float d=length(dv)/v.w;
      if(d<1.6){
        vec3 t1,t2;base2(v.xyz,t1,t2);float an=atan(dot(dv,t2),dot(dv,t1));vec3 ci=vec3(cos(an),sin(an),0.0);
        float cal=smoothstep(0.16,0.10,d);
        float col2=pow(1.0-abs(sn(ci*2.6+v.xyz*31.0+vec3(0.0,0.0,d*0.8)+n*7.0*0.35)),10.0)*smoothstep(1.3,0.25,d)*smoothstep(0.1,0.17,d);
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
  vec3 p=n*uBase.x+uSem;
  float h=R.a,lat=abs(n.y);
  float gr=fbm(n*24.0+uSem,5);float gr2=sn(n*85.0+uSem.yzx);
  float g3=fbm(n*3.1+uSem*1.3,4);
  bool agua=h<uNiv.w;
  float al=agua?0.0:alt;
  // Temperatura: por latitud, o por distancia al punto subestelar en los mundos acoplados
  float te=uClima.x-pow(lat,1.7)*uClima.y;
  if(uOjo.w>0.0){float cz=dot(n,uOjo.xyz);te=mix(te,uClima.x*0.75+0.98*cz-0.55,uOjo.w);}
  te+=-al*sqrt(al)*uClima.z*0.92+g3*0.10+gr*0.05;
  // Humedad: selvas en el ecuador, cinturón seco subtropical, costas húmedas, sombra de lluvia
  float hu=fbm(n*2.1+uSem*0.9,5)*0.75+0.5+uClima.w;
  hu+=0.22*exp(-pow(n.y*5.5,2.0))-0.26*exp(-pow((lat-0.42)*6.5,2.0))+0.12*exp(-pow((lat-0.78)*6.0,2.0));
  float cos_=smoothstep(0.16,0.0,h-uNiv.w);
  hu+=cos_*0.12-al*0.18+gr*0.12+cav*0.6;
  m=0.02;
  if(agua){
    float pr=sat((uNiv.w-h)/max(uNiv.w-uNiv.x,0.02));
    float so=exp(-pr*mix(26.0,7.0,uAguaP.y));
    col=mix(uAgua[0],uAgua[1],so);
    col=mix(col,uBio[6]*0.8,exp(-pr*90.0)*0.55*(1.0-uAguaP.z));
    if(uAguaP.x>0.0){
      vec3 q=n*3.0+uSem;vec3 g;
      for(int i=0;i<7;i++){snG(q*0.9+vec3(3.0),g);vec3 v=cross(n,g);q+=v*0.05;snG(q*2.3+vec3(9.0),g);q+=cross(n,g)*0.012;}
      float pl=fbm(q*2.2,5);
      float fi=pow(1.0-abs(sn(q*4.5)),3.0)*0.8;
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
    if(uAguaP.w>0.0){
      vec3 q=n*5.5+uSem+sn3(n*4.0+uSem)*0.45+sn3(n*13.0+uSem)*0.10;
      float r=abs(sn(q)),r2=abs(sn(q*2.1+vec3(4.0)));
      float an=mix(0.030,0.006,sat(al*2.2));
      float ri=max(smoothstep(an,an*0.3,r),0.7*smoothstep(an*1.3,an*0.4,r2));
      ri*=smoothstep(0.42,0.6,hu)*smoothstep(0.6,0.35,al)*smoothstep(0.1,0.2,te)*uAguaP.w;
      col=mix(col,mix(uAgua[1],uBio[5],0.35)*0.8,ri);m=max(m,ri*0.75);
      col=mix(col,uBio[8],smoothstep(an*5.0,0.0,r)*0.35*smoothstep(0.3,0.5,hu)*(1.0-ri)*step(al,0.6));
    }
    // playas
    col=mix(col,uBio[6]*1.12,smoothstep(0.02,0.0,h-uNiv.w)*0.75*smoothstep(0.1,0.3,te));
    // nieve
    float ni=smoothstep(0.17,0.07,te+sn(p*4.0)*0.02+gr*0.05-pe*0.006);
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
uniform vec3 uMatA;uniform vec3 uMatB;uniform vec3 uMatC;uniform vec4 uMatP;uniform vec4 uFac;uniform vec4 uPol;
vec3 tono(float t){return 0.5+0.5*cos(6.28318*(t+vec3(0.0,0.33,0.67)));}
void pinta(vec3 n,vec4 R,float cav,float alt,out vec3 col,out float m){
  vec3 p=n*uBase.x+uSem;float h=R.a;
  float gr=fbm(n*24.0+uSem,5),g2=sn(n*88.0+uSem.zxy),g3=fbm(n*2.6+uSem*1.4,5);
  vec3 c1,c2,h1,h2;float d1,d2;
  col=uMatA;m=1.0;
#if PATRON==0
  // Hierro meteorítico: láminas de Widmanstätten por granos + óxido en las tierras bajas
  vec3 nw=normalize(n+sn3(n*3.0+uSem)*0.05);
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
  float v=abs(sn(p*1.3+sn3(p*1.1)*0.7));float v2=abs(sn(p*3.4+sn3(p*2.0)*0.5+vec3(8.0)));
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
  vec3 q=p+sn3(p*0.8)*0.8;
  float fl=sin(dot(q,normalize(vec3(0.4,1.0,0.3)))*uMatP.x+fbm(q*1.5,4)*5.0);
  col=mix(uMatA,uMatB,smoothstep(0.2,1.0,fl)*0.8);
  float ce=smoothstep(0.18,0.34,g3+gr*0.12);col=mix(col,uMatC*(0.8+0.4*gr),ce*0.7);m=1.0-ce*0.85;
  col+=smoothstep(0.86,0.98,g2)*0.05*(1.0-ce);
#elif PATRON==5
  // Sal: polígonos blancos y lagunas de salmuera de colores
  semillas(normalize(n+sn3(n*uPol.x*0.9+uSem)*0.10/uPol.x),uPol.x,uSem*0.53,c1,c2,h1,h2,d1,d2);
  float bd=bordeCelda(n,c1,c2)*uPol.x;
  col=mix(uMatA,uMatB,smoothstep(0.0,0.6,g3+0.25)*0.6)*(0.93+0.12*h1.z+0.08*gr);
  col*=1.0-0.35*exp(-bd*bd*320.0);m=0.12;
  if(h<uNiv.w){
    float pr=sat((uNiv.w-h)/max(uNiv.w-uNiv.x,0.02));
    // Como en las fuentes termales, el color va por hondura: orilla, banda media y fondo, con orlas de sal
    float hs=h-cav*max(uNiv.z-max(uNiv.x,uNiv.w),0.03);
    float ho=sat(mix(pr,(uNiv.w-hs)/max(uNiv.w-uNiv.x,0.02),0.75)),q=fbm(n*3.1+uSem*1.9,5);
    float z=sat(ho*1.25+q*0.30+gr*0.07);
    vec3 sa=mix(uAgua[0],uAgua[2],smoothstep(0.08,0.30,z));
    sa=mix(sa,uAgua[1],smoothstep(0.30,0.56,z));
    sa*=1.0-0.62*smoothstep(0.55,1.0,z);
    float orla=smoothstep(0.55,1.0,sin(z*34.0+gr*3.0))*(1.0-smoothstep(0.10,0.42,z));
    col=mix(uMatA*1.02,sa,smoothstep(0.0,0.16,pr+ho*0.4));
    col=mix(col,mix(uMatA,sa,0.4),orla*0.5);m=1.0;
  }
#elif PATRON==6
  // Azufre (como Ío): depósitos amarillos, naranjas y blancos, calderas negras y anillos rojos
  float a=fbm(n*3.2+uSem+sn3(n*2.0+uSem)*0.4,6),b=fbm(n*5.0+uSem.yzx,5);
  col=mix(uMatA,uMatB,smoothstep(-0.12,0.35,a+gr*0.15));
  col=mix(col,uMatC,smoothstep(0.08,0.4,b+gr*0.1+abs(n.y)*0.18-0.05));
  col=mix(col,uMatA*vec3(0.75,0.85,0.35),smoothstep(0.16,0.4,-a+b*0.3)*0.7);
  col*=1.0+gr*0.18+cav*0.8;m=0.0;
#ifdef I_VOL
  for(int i=0;i<I_VOL;i++){
    vec4 v=uVol[i];vec3 dv=n+sn3(n*16.0+uSem)*0.012-v.xyz;float d=length(dv)/v.w;float hs=ph_hash13(v.xyz*50.0);
    if(d<5.0){
      col=mix(col,uPal[4],exp(-(d-1.9)*(d-1.9)*3.4)*step(0.35,hs)*0.85);
      col=mix(col,uHieloCol,exp(-(d-3.1)*(d-3.1)*2.2)*step(hs,0.5)*0.55);
      float cn=smoothstep(0.62,0.4,d+b*0.25);
      col=mix(col,vec3(0.03,0.02,0.018),cn*0.93);
      float br=smoothstep(0.2,0.08,d+0.05*sn(n*40.0));m=max(m,max(br,cn*smoothstep(0.75,0.95,1.0-abs(sn(n*30.0+uSem)))*0.55)*step(0.25,hs));
    }
  }
#endif
#elif PATRON==7
  // Malaquita: bandas concéntricas alrededor de centros de crecimiento
  vec3 nw=normalize(n+sn3(n*2.0+uSem)*0.10+sn3(n*6.0+uSem)*0.018);
  semillas(nw,uMatP.x,uSem*0.7,c1,c2,h1,h2,d1,d2);
  float r=d1*uMatP.x*(6.0+7.0*h1.x)+h1.y*8.0+fbm(n*7.0+uSem,3)*0.5;
  float b=0.5+0.5*sin(r*2.6);b=mix(b,0.5+0.5*sin(r*6.1+1.0),0.35);
  float fi=pow(0.5+0.5*sin(r*1.13+h1.z*6.0),9.0);
  col=mix(uMatA,uMatB,smoothstep(0.15,0.9,b));col=mix(col,uMatC,fi*0.75);
  float bd=bordeCelda(nw,c1,c2)*uMatP.x;col*=0.72+0.28*smoothstep(0.0,0.10,bd);
  col*=1.0+gr*0.12;m=0.75;
#elif PATRON==8
  // Ámbar: miel translúcida con burbujas, hojas y astillas atrapadas
  float a=fbm(n*2.0+uSem+sn3(n*1.6+uSem)*0.6,6);
  col=mix(uMatA,uMatB,smoothstep(-0.35,0.4,a+gr*0.08));
  col=mix(col,uMatC,smoothstep(0.18,0.5,-a+0.15*sin(dot(n,vec3(0.3,1.0,0.2))*16.0+a*7.0)));
  semillas(n,17.0,uSem*0.9,c1,c2,h1,h2,d1,d2);
  float bu=d1*17.0;float rb=0.10+0.16*h1.x;
  float on=step(0.62,h1.y);
  col=mix(col,uMatB*1.25,on*smoothstep(rb,rb*0.8,bu)*0.6);col*=1.0-0.45*on*exp(-pow((bu-rb)*26.0,2.0));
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
  float a=fbm(n*2.2+uSem,5);
  col=mix(uMatA,uMatB,smoothstep(-0.3,0.35,a));
  semillas(normalize(n+sn3(n*9.0+uSem)*0.02),13.0,uSem*0.9,c1,c2,h1,h2,d1,d2);
  float zo=smoothstep(-0.12,0.22,fbm(n*3.4+uSem.zxy,4));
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
  vec3 q=p+sn3(p*0.9)*0.9+sn3(p*2.7)*0.22;
  float v=pow(1.0-abs(sn(q*1.1)),13.0),v2=pow(1.0-abs(sn(q*2.6+vec3(5.0))),17.0),v3=pow(1.0-abs(sn(q*6.0+vec3(1.0))),18.0);
  float nb=smoothstep(-0.3,0.5,fbm(q*0.8,5));
  col=mix(uMatA,uMatA*0.80,nb*0.7);
  col=mix(col,uMatB,sat(v*1.0*smoothstep(-0.25,0.3,g3+0.15)+v2*0.65*smoothstep(-0.2,0.2,sn(q*0.7+9.0))+v3*0.28));
  float au=pow(1.0-abs(sn(q*0.8+vec3(17.0))),24.0)*smoothstep(0.0,0.3,g3);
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
vec4 urbe(vec3 n){
  vec3 c1,c2,h1,h2;float d1,d2;
  float ex=smoothstep(0.0,0.16,fbm(n*1.7+uSem*0.6,5)*0.8+uUrb.w-0.5);
  float luz=0.0,den=0.15,alt=0.0;
  float K=uUrb.x;float bar=0.0;
  for(int s=0;s<3;s++){
    semillas(n,K,uSem*(0.4+0.21*float(s)),c1,c2,h1,h2,d1,d2);
    vec3 t1,t2;base2(c1,t1,t2);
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
  semillas(n,uUrb.x*uUrb.y,uSem*0.83,c1,c2,h1,h2,d1,d2);
  vec3 t1,t2;base2(c1,t1,t2);float a=h1.x*1.5708;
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
float alturaCiudad(vec3 n,float h){
  vec4 u=urbe(n);
  return h*0.35+u.x*uUrb.z+u.z*uUrb.z*0.5;
}
`;

const COLOR_CIUDAD = /* glsl */`
${CIUDAD_COMUN}
uniform vec3 uMatA;uniform vec3 uMatB;uniform vec3 uMatC;
void pinta(vec3 n,vec4 R,float cav,float alt,out vec3 col,out float m){
  vec4 u=urbe(n);
  float gr=fbm(n*24.0+uSem,5),g3=fbm(n*2.2+uSem*1.6,5);
  vec3 c1,c2,h1,h2;float d1,d2;
  semillas(n,uUrb.x*uUrb.y,uSem*0.83,c1,c2,h1,h2,d1,d2);
  col=mix(uMatA,uMatB,sat(h1.y*0.8+g3*0.6))*(0.72+0.45*u.x+0.25*gr);
  col=mix(col,uMatC,step(0.86,h1.z)*0.55);
  // de día las grandes avenidas se ven como trazos oscuros
  col*=1.0-0.42*smoothstep(0.45,0.8,u.y);
  float pq=step(h1.z,0.10)*smoothstep(0.5,0.2,u.z);
  col=mix(col,uPal[4]*(0.8+0.6*gr),pq*0.85);
  col*=clamp(1.0+cav*0.7,0.55,1.35);
  // Zonas sin urbanizar: reservas naturales y embalses
  float ex=smoothstep(0.0,0.16,fbm(n*1.7+uSem*0.6,5)*0.8+uUrb.w-0.5);
  vec3 na=mix(uPal[5],uPal[4],smoothstep(-0.2,0.3,g3+gr*0.3))*(0.8+0.4*gr);
  float ag=smoothstep(0.10,0.13,fbm(n*2.9+uSem*0.9,5));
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
    la+=(uHexa.x-uHexa.x*0.955/cos(se))*exp(-pow((co-uHexa.x)/0.10,2.0))*uHexa.y;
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
uniform vec4 uVort[8];uniform vec4 uVortC[8];
uniform vec4 uPolo;   // color + intensidad
float h1(float x){return fract(sin(x*127.1+uBan.w*31.7)*43758.5453);}
float r1(float x){float i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);return mix(h1(i),h1(i+1.0),f);}
vec3 color1(float i){int k=int(floor(h1(i*1.7+3.0)*4.999));for(int j=0;j<5;j++){if(j==k)return uGas[j];}return uGas[0];}
vec3 vel(vec3 n){
  float ay=abs(n.y);
  float b=bandaDe(n);
  float u=chorro(b,n.y)*uBan.z;
  vec3 v=cross(vec3(0.0,1.0,0.0),n)*u;
  float borde=0.45+0.55*abs(sin(3.14159*b));
  float polo=smoothstep(0.72,0.94,ay);
  vec3 g1,g2;
  vec3 q=vec3(n.x,n.y*mix(1.9,1.0,polo),n.z)*uTur.y;
  snG(q+uSem,g1);snG(q*2.4+uSem.zxy,g2);
  vec3 e=(cross(n,g1)*0.050+cross(n,g2)*0.036)*uTur.x*mix(borde,2.4,polo);
#ifdef I_VORT
  for(int i=0;i<I_VORT;i++){
    vec4 k=uVort[i];vec3 dv=n-k.xyz;float R=abs(k.w);
    float dl=dv.y/R;float d2=(dot(dv,dv)-dv.y*dv.y*0.0)/(R*R);
    float d=sqrt(dot(dv-vec3(0.0,dv.y,0.0),dv-vec3(0.0,dv.y,0.0))*0.32+dv.y*dv.y)/R;
    v*=mix(1.0,smoothstep(0.6,1.5,d),1.0);
    v+=cross(k.xyz,n)*(k.w>0.0?1.0:-1.0)*uVortC[i].w*exp(-pow(d-0.72,2.0)*6.0)*0.16/max(R,0.05)*R;
    // estela turbulenta a sotavento
    float lo=dot(dv,cross(vec3(0.0,1.0,0.0),k.xyz))*(k.w>0.0?1.0:-1.0);
    e*=1.0+2.2*exp(-dl*dl*1.2)*smoothstep(0.0,R*1.5,lo)*smoothstep(R*9.0,R*2.0,lo);
    e*=mix(0.25,1.0,smoothstep(0.7,1.3,d));
  }
#endif
  return v+e;
}
void main(){
  vec3 n=normalize(dirCubo(uCara,vUv));
  vec3 m=n;
  for(int i=0;i<40;i++){if(i>=int(uTur.w))break;m=normalize(m-vel(m)*0.030);}
  float b=bandaDe(m)+fbm(vec3(m.x,m.y*2.6,m.z)*uTur.y*1.6+uSem,6)*0.30*uTur.z;
  float i0=floor(b),f=b-i0;
  float w=uGa2.y;
  vec3 c=mix(color1(i0),color1(i0+1.0),smoothstep(1.0-w,1.0,f));
  c=mix(c,mix(color1(i0-1.0),color1(i0),0.5),smoothstep(w,0.0,f)*0.5);
  // subbandas y filamentos que siguen la corriente
  float su=r1(b*4.3)*0.6+r1(b*11.0+7.0)*0.4;
  float fi=fbm(vec3(m.x*3.0,m.y*30.0,m.z*3.0)*(0.7+0.3*uTur.y)+uSem.yzx,5);
  float fi2=fbm(vec3(m.x*7.0,m.y*16.0,m.z*7.0)+uSem.zxy,4);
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
#ifdef I_VORT
  for(int i=0;i<I_VORT;i++){
    vec4 k=uVort[i];vec3 dv=n-k.xyz;float R=abs(k.w);
    float d=sqrt(dot(dv-vec3(0.0,dv.y,0.0),dv-vec3(0.0,dv.y,0.0))*0.32+dv.y*dv.y)/R;
    if(d<2.0){
      vec3 dm=m-k.xyz;float dd=length(dm)/R;
      vec3 ea=normalize(cross(vec3(0.0,1.0,0.0),k.xyz)+1e-5);
      float an=atan(dv.y,dot(dv,ea)*0.566);
      float es=sin(an*2.0-log(d+0.08)*7.0*sign(k.w)+fi2*1.5);
      float nu=smoothstep(1.0,0.72,d+fi*0.10);
      vec3 vc=uVortC[i].rgb*(0.86+0.16*es*smoothstep(0.05,0.4,d)+0.2*fi);
      vc*=1.0-0.28*exp(-pow((d-0.62)*7.0,2.0));vc=mix(vc,uVortC[i].rgb*1.12,smoothstep(0.35,0.0,d)*0.5);
      c=mix(c,mix(cm,uGas[4],0.75),exp(-pow((d-1.10)*5.5,2.0))*0.55);
      c=mix(c,vc,nu);al=mix(al,0.75,nu);torm*=1.0-nu;
    }
  }
#endif
  // cirros de metano, sombras incluidas
  if(uGa2.z>0.0){
    float ci=fbm(vec3(m.x*2.2,m.y*11.0,m.z*2.2)+uSem*1.9,6);
    float zo=smoothstep(0.05,0.35,fbm(n*1.5+uSem*0.8,3));
    float k=smoothstep(0.24,0.50,ci)*zo*uGa2.z;
    c=mix(c,vec3(0.92,0.95,1.0),k);al=max(al,k);
  }
  c=mix(c,uGas[4],uGa2.w*0.5);
  gl_FragColor=vec4(sqrt(clamp(c,0.0,1.0)),sat(al*0.62+torm*0.0+0.0)+0.0);
  gl_FragColor.a=clamp(0.15+0.7*al-0.35*torm,0.0,1.0);
}`;

const NUBES_FRAG = /* glsl */`
${CUBO_GLSL}
${RUIDO_HORNO}
uniform vec3 uSem;
uniform vec4 uNub;    // cobertura, escala, turbulencia, borde
uniform vec4 uNub2;   // peso de la latitud, células, cirros, velo
uniform vec4 uCic[6]; // ciclones: dirección + radio (signo = sentido)
uniform vec4 uPol2;   // tormenta de polvo: dirección + radio
uniform vec2 uPolI;   // polvo: intensidad, global
vec3 giro(vec3 n){
  vec3 m=n;
#ifdef I_CIC
  for(int i=0;i<I_CIC;i++){
    vec4 c=uCic[i];float R=abs(c.w);float d=length(m-c.xyz)/R;
    if(d<3.0){float th=sign(c.w)*(5.2*exp(-d*1.5)+0.9*exp(-d*0.7))*smoothstep(3.0,1.2,d);m=rotEje(m,c.xyz,th);}
  }
#endif
  return m;
}
vec3 arrastre(vec3 m,float amp){
  for(int i=0;i<9;i++){
    vec3 g1,g2;snG(m*1.7+uSem,g1);snG(m*4.3+uSem.zxy,g2);
    m=normalize(m+(cross(m,g1)*0.016+cross(m,g2)*0.0040)*amp*sign(m.y+0.02));
  }
  return m;
}
void main(){
  vec3 n=normalize(dirCubo(uCara,vUv));
  float la=abs(n.y);
  vec3 g=giro(n);
  vec3 m=arrastre(g,uNub.z);
  vec3 mm=normalize(mix(g,m,0.35));
  float c=fbm(m*uNub.y+uSem*0.7,4)*0.86+0.20*fbm(mm*uNub.y*2.3+uSem.zyx,3);
  float gr=fbm(mm*uNub.y*4.6+uSem.yzx,6);
  // copos: cúmulos sueltos que muerden los bordes
  float cop=1.0-abs(fbm(mm*uNub.y*13.0+uSem.zxy,4))*2.2;
  float fina=sn(n*90.0+uSem)*0.5+sn(n*190.0+uSem)*0.3;
  float cov=uNub.x+uNub2.x*(0.17*exp(-pow(n.y*6.5,2.0))-0.22*exp(-pow((la-0.42)*5.5,2.0))+0.16*exp(-pow((la-0.73)*5.0,2.0)));
  float th=0.62-cov*1.05;
  float x=c*0.84+gr*0.40+(cop-0.62)*0.12+fina*0.034;
  float de=smoothstep(th,th+uNub.w,x);
  // células convectivas (mar de nubes agrietado)
  if(uNub2.y>0.0){
    vec3 c1,c2,h1,h2;float d1,d2;
    semillas(normalize(m+sn3(n*9.0)*0.008),34.0,uSem*0.8,c1,c2,h1,h2,d1,d2);
    float ce=smoothstep(0.02,0.24,bordeCelda(m,c1,c2)*34.0+gr*0.12);
    float zo=smoothstep(0.02,0.25,sn(n*1.9+uSem*1.1)*0.5+0.25*c)*uNub2.y;
    de=mix(de,max(de*(0.35+0.65*ce),ce*0.62*smoothstep(th-0.42,th-0.05,x)),zo);
  }
  // cirros: velos finos estirados por el viento
  float ci=0.0;
  if(uNub2.z>0.0){
    vec3 q=normalize(mix(rotY(n,0.7),arrastre(rotY(n,0.7),uNub.z*1.3),0.7));
    float f=fbm(vec3(q.x*2.4,q.y*7.5,q.z*2.4)+uSem*2.1,6)+0.16*sn(vec3(n.x*13.0,n.y*46.0,n.z*13.0)+uSem);
    ci=smoothstep(0.06,0.55,f)*smoothstep(-0.2,0.35,sn(n*1.4+uSem*1.6))*uNub2.z;
  }
  float tor=smoothstep(0.05,0.45,c+gr*0.5)*de;
#ifdef I_CIC
  for(int i=0;i<I_CIC;i++){
    vec4 k=uCic[i];float R=abs(k.w);vec3 dv=n-k.xyz;float d=length(dv)/R;
    if(d<2.6){
      vec3 t1,t2;base2(k.xyz,t1,t2);float an=atan(dot(dv,t2),dot(dv,t1));
      float ph=an*sign(k.w)-log(max(d,0.02))*2.9;
      float br=0.5+0.5*sin(ph*2.0+gr*2.2);float br2=0.5+0.5*sin(ph*5.0+gr*3.0+c*4.0);
      float den=smoothstep(0.52,0.22,d+gr*0.10);
      float ar=smoothstep(0.30,0.85,br*0.72+br2*0.30+gr*0.45)*smoothstep(1.55,0.55,d);
      float cu=max(den,ar*0.95);
      float ojo=smoothstep(0.045,0.085,d);
      float mu=exp(-pow((d-0.12)*13.0,2.0))*0.25;
      float k2=smoothstep(2.1,0.9,d);
      de=mix(de,clamp(max(de*0.35*smoothstep(0.7,1.6,d),cu)+mu,0.0,1.0),k2)*mix(0.12,1.0,ojo);
      ci=max(ci*(1.0-k2),smoothstep(1.9,0.7,d)*smoothstep(0.25,0.8,br+gr*0.4)*0.55*ojo);
      tor=mix(tor,cu,k2*0.9);
    }
  }
#endif
  if(uNub2.w>0.0){
    // velo continuo: capa de nubes que cubre el planeta, con vetas y bandas
    float ve=0.55+0.45*fbm(vec3(m.x*1.6,m.y*4.2,m.z*1.6)+uSem*0.6,6)+gr*0.12;
    de=mix(de,sat(ve),uNub2.w);tor=mix(tor,smoothstep(0.55,0.9,ve),uNub2.w);
  }
  float po=0.0;
  if(uPolI.x>0.0){
    vec3 q=arrastre(n,2.2);
    float f=fbm(q*3.2+uSem*1.5,7)*0.5+0.5;
    float d=length(n-uPol2.xyz)/uPol2.w+(f-0.5)*0.9;
    float zo=max(smoothstep(1.05,0.45,d),uPolI.y*smoothstep(0.35,0.75,f));
    po=zo*(0.55+0.6*f)*uPolI.x;
    po*=0.82+0.36*smoothstep(0.35,0.7,fbm(q*11.0+uSem,4)*0.5+0.5);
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
const COSTE = { relieve: 3.2, color: 1.2, gas: 2.6, nubes: 1.6 };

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
    this.presupuesto = MINIMO; // téxeles (ponderados) por paso; se adapta a la máquina
    this.techo = 1.6e6;
    this.pendiente = false;
    this.ultimo = 0;
    this.seguido = false; // ¿el paso anterior dejó trabajo para este fotograma?
    this.lecturas = [];
    this.jubilados = new Map(); // un material de cada clase, para que three no borre su programa
    this.aviso = null; // la GPU avisa aquí de que ha acabado el paso anterior
    this.retraso = 0;
    this.flotante = !!(renderer.extensions.get('EXT_color_buffer_float') || renderer.extensions.get('EXT_color_buffer_half_float'));
    this.mapas = new Set();
    renderer.domElement?.addEventListener?.('webglcontextrestored', () => { for (const m of this.mapas) m.perdidos(); });
  }

  molde(pase) {
    const defs = { ...pase.defines };
    if (!this.flotante) defs.REL8 = 1;
    const clave = pase.tipo + '|' + Object.keys(defs).sort().map((k) => `${k}=${defs[k]}`).join(',') + '|' + (pase.variante || '');
    let m = this.moldes.get(clave);
    if (!m) {
      const uniforms = { uCara: { value: 0 }, uTam: { value: 64 } };
      for (const k in pase.params) uniforms[k] = { value: pase.params[k] };
      m = {
        clave, listo: false, espera: null,
        mat: new THREE.ShaderMaterial({ vertexShader: HORNO_VERT, fragmentShader: pase.frag, defines: defs, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, toneMapped: false }),
      };
      m.mat.name = 'horno:' + pase.tipo;
      this.moldes.set(clave, m);
    }
    return m;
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
   * Suelta un material, pero guarda uno de cada clase: al soltar el último, three borra el programa y el siguiente
   * planeta parecido tendría que compilarlo otra vez, con tirón.
   */
  jubila(m) {
    const usado = (x) => !!x && (this.r.properties.get(x).programs?.size ?? 0) > 0;
    const k = `${JSON.stringify(m.defines ?? {})}|${m.side}|${m.fragmentShader?.length}|${m.vertexShader?.length}`, v = this.jubilados.get(k);
    if (!m.isShaderMaterial || !usado(m) || usado(v)) { m.dispose(); return; }
    v?.dispose();
    this.jubilados.set(k, m);
    for (const u in m.uniforms) if (m.uniforms[u].value?.isTexture) m.uniforms[u] = { value: null };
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
    const sigue = () => { this.pendiente = false; this.paso(); };
    if (typeof requestAnimationFrame === 'function' && !(typeof document !== 'undefined' && document.hidden)) requestAnimationFrame(sigue);
    else setTimeout(sigue, 30);
  }

  /**
   * Un paso entre fotogramas: gasta el presupuesto y vuelve a programarse si queda trabajo. Nunca manda un paso
   * antes de que la GPU haya terminado el anterior, así que en un equipo lento el horno tarda más, pero no atasca.
   */
  paso() {
    const gl = this.r.getContext(), ahora = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const dt = ahora - this.ultimo; this.ultimo = ahora;
    this.recoge();
    let tarde = this.seguido && dt > 36;
    if (this.aviso) {
      if (!gl.isContextLost() && gl.clientWaitSync(this.aviso, 0, 0) === gl.TIMEOUT_EXPIRED && this.retraso++ < 240) { this.programa(); return; }
      gl.deleteSync(this.aviso); this.aviso = null;
      tarde ||= this.retraso > 2;
    }
    if (tarde) { // si se pierde un fotograma, baja y no vuelve a llegar tan arriba
      this.techo = Math.max(MINIMO, Math.min(this.techo, this.presupuesto * 0.85));
      this.presupuesto = Math.max(MINIMO, this.presupuesto * 0.6);
    } else if (this.seguido && dt < 21) this.presupuesto = Math.min(this.techo, this.presupuesto * 1.3);
    this.retraso = 0;
    let gastado = 0;
    this.aparte(() => {
      let vueltas = 0;
      while (gastado < this.presupuesto && this.cola.length && vueltas++ < 64) {
        const t = this.siguiente();
        if (!t) break;
        gastado += this.avanza(t, this.presupuesto - gastado);
        if (t.hecho || t.cancelado) this.cola.splice(this.cola.indexOf(t), 1);
      }
    });
    if (gastado && gl.fenceSync) { this.aviso = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); }
    this.seguido = this.cola.length > 0;
    this.programa();
  }

  // Primer trabajo de la cola cuyo shader ya esté compilado
  siguiente() {
    for (const t of this.cola) {
      if (t.cancelado) return t;
      if (t.leyendo) continue;
      const m = this.molde(t.pases[t.i]);
      if (m.listo) return t;
      if (!m.espera) {
        this.malla.material = m.mat;
        this.r.setRenderTarget(t.pases[t.i].destino, 0);
        m.espera = (this.r.compileAsync ? this.r.compileAsync(this.escena, this.cam) : Promise.resolve())
          .catch(() => {}).then(() => { m.listo = true; this.programa(); });
      }
    }
    return null;
  }

  // Pinta la siguiente franja del trabajo; devuelve lo que ha costado
  avanza(t, tope, ya = false) {
    if (t.cancelado) return 0;
    const P = t.pases[t.i], S = P.destino.width, peso = COSTE[P.tipo] || 1;
    const m = this.molde(P), u = m.mat.uniforms;
    if (t.f === 0 && t.y === 0) P.antes?.();
    for (const k in P.params) u[k].value = P.params[k];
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

  /**
   * Percentiles de altura de un mapa de relieve pequeño, ponderados por la superficie real.
   * Leer de la GPU la obliga a terminar todo lo que tenga pendiente: con prisa se espera (`ya`), y si no se copia a
   * un búfer y se recoge unos fotogramas después, cuando la GPU avisa de que ha llegado.
   */
  calibra(rt, oceano, t, ya, listo) {
    const S = rt.width, gl = this.r.getContext(), n = S * S * 4, flota = this.flotante;
    const tipo = flota ? gl.FLOAT : gl.UNSIGNED_BYTE, bytes = flota ? n * 4 : n;
    const datos = flota ? new Float32Array(n * 6) : new Uint8Array(n * 6);
    if (ya || !gl.fenceSync) {
      for (let f = 0; f < 6; f++) { this.r.setRenderTarget(rt, f); gl.readPixels(0, 0, S, S, gl.RGBA, tipo, datos.subarray(f * n, (f + 1) * n)); }
      listo(percentiles(datos, S, flota, oceano));
      return;
    }
    const pbo = gl.createBuffer();
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, pbo);
    gl.bufferData(gl.PIXEL_PACK_BUFFER, bytes * 6, gl.STREAM_READ);
    for (let f = 0; f < 6; f++) { this.r.setRenderTarget(rt, f); gl.readPixels(0, 0, S, S, gl.RGBA, tipo, f * bytes); }
    gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    const aviso = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    t.leyendo = true;
    this.lecturas.push({ t, pbo, aviso, datos, fin: () => { t.leyendo = false; listo(percentiles(datos, S, flota, oceano)); } });
  }

  /** Recoge las lecturas que ya han llegado. */
  recoge() {
    if (!this.lecturas.length) return;
    const gl = this.r.getContext();
    this.lecturas = this.lecturas.filter((l) => {
      if (gl.isContextLost()) { l.t.cancelado = true; return false; }
      const e = l.t.cancelado ? gl.WAIT_FAILED : gl.clientWaitSync(l.aviso, 0, 0);
      if (e === gl.TIMEOUT_EXPIRED) return true;
      if (!l.t.cancelado) {
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, l.pbo);
        gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, l.datos);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        l.fin();
      }
      gl.deleteSync(l.aviso); gl.deleteBuffer(l.pbo);
      return false;
    });
  }
}

function percentiles(datos, S, flota, oceano) {
  const k = S > 64 ? S >> 6 : 1, M = S / k, N = M * M;
  const val = new Float32Array(N * 6), peso = new Float32Array(N * 6);
  for (let f = 0; f < 6; f++) {
    for (let i = 0; i < N; i++) {
      const c = (i % M) * k, l = Math.floor(i / M) * k, a = datos[(f * S * S + l * S + c) * 4 + 3];
      val[f * N + i] = flota ? a : (a / 255 - 0.5) * 3.2;
      const x = (c + 0.5) / S * 2 - 1, y = (l + 0.5) / S * 2 - 1;
      peso[f * N + i] = Math.pow(1 + x * x + y * y, -1.5);
    }
  }
  const idx = Array.from(val.keys()).sort((a, b) => val[a] - val[b]);
  let total = 0; for (const p of peso) total += p;
  const q = (f) => { let s = 0; for (const i of idx) { s += peso[i]; if (s >= f * total) return val[i]; } return val[idx[idx.length - 1]]; };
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
      pases.push({ tipo: 'relieve', destino: d.relieve, frag: R.relieve.frag, variante: R.relieve.variante, defines: R.relieve.defines, params: R.relieve.params,
        despues: (t, ya) => { if (!this.niv) H.calibra(d.relieve, R.oceano, t, ya, (niv) => { this.niv = niv; R.color.params.uNiv.copy(niv); this.alNivel?.(niv); }); } });
      d.color = H.nuevoCubo(cara, false);
      pases.push({ tipo: 'color', destino: d.color, frag: R.color.frag, variante: R.color.variante, defines: R.color.defines, params: R.color.params, antes: () => { R.color.params.uRelieve = d.relieve.texture; } });
    }
    if (R.gas) {
      d.color = H.nuevoCubo(cara, false);
      pases.push({ tipo: 'gas', destino: d.color, frag: R.gas.frag, variante: '', defines: R.gas.defines, params: R.gas.params });
    }
    if (R.nubes) {
      d.nubes = H.nuevoCubo(Math.min(cara, 1024), false);
      pases.push({ tipo: 'nubes', destino: d.nubes, frag: R.nubes.frag, variante: '', defines: R.nubes.defines, params: R.nubes.params });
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
    if (!this.actual && cara > 128) cara = 128; // primero algo rápido que enseñar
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
    if (!this.niv && this.receta.relieve && cara > 128) H.deUnaVez(this.crea(64, H)); // calibra en pequeño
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
  float t=dot(uAnC-P,nr)/de;if(t<=0.0)return 1.0;
  float d=(length(P+Lw*t-uAnC)-r.x)/(r.y-r.x);
  if(d<0.0||d>1.0)return 1.0;
  return mix(1.0,exp(-texture2D(T,vec2(d,0.5)).a*r.z*1.5/max(abs(de),0.3)),smoothstep(0.012,0.075,abs(de)));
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
  return c+(azar(gl_FragCoord.xy)-0.5)/255.0;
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
  float b=exp(-pow(dot(w,normalize(vec3(0.35,0.86,-0.36)))*2.4,2.0));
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
  float nl=max(dot(N,L),0.0),nv=max(dot(N,V),0.03);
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
  vec3 H=normalize(L+V);float nh=max(dot(N,H),0.0),vh=max(dot(V,H),0.0);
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
      float bo=pow(1.0-max(dot(n,V),0.0),2.5);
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
  float hz=dot(n,L),nv=max(dot(n,V),0.0);
  vec3 Lt=L-n*hz;
  float a2=textureCube(uColor,normalize(n+Lt*0.012)).a,a3=textureCube(uColor,normalize(n+Lt*0.034)).a;
  float re=clamp((C.a-a2)*1.6+(C.a-a3)*0.7,-0.6,0.6)*uGiro.z*uListo;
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
  float a=uNubP.z*(1.0-2.4*exp(-n.y*n.y*9.0)+0.9*exp(-pow((abs(n.y)-0.62)*5.0,2.0)));
  float T=uTime*0.021,p0=fract(T),p1=fract(T+0.5);
  return mix(textureCube(uNubes,giraY(n,a*(p1-0.5))),textureCube(uNubes,giraY(n,a*(p0-0.5))),1.0-abs(2.0*p0-1.0));
#else
  return textureCube(uNubes,n);
#endif
}
void main(){
  vec3 n=normalize(vObj),L=normalize(vLuz),V=normalize(vCam-n);
  vec4 A=lee(n)*uListo;
  float hz=dot(n,L),nv=max(dot(n,V),0.0);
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
  float b=dot(ro,rd),r2=dot(ro,ro);
  float da=b*b-r2+uAtm.y*uAtm.y;if(da<=0.0)discard;
  float sa=sqrt(da);float t0=max(-b-sa,0.0),t1=-b+sa;
  float dp=b*b-r2+1.0;bool suelo=false;
  if(dp>0.0){float tp=-b-sqrt(dp);if(tp>0.0){t1=tp;suelo=true;}}
  float X=uAtm.x;float od=0.0;vec3 su=vec3(0.0);
  for(int i=0;i<PASOS;i++){
    float s=(float(i)+0.5)/float(PASOS);float t,dt;
    if(suelo){float u=1.0-s;t=t1-(t1-t0)*u*u;dt=(t1-t0)*2.0*u/float(PASOS);}
    else{float v=2.0*s-1.0;float ha=0.5*(t1-t0);t=t0+ha+ha*v*abs(v);dt=ha*4.0*abs(v)/float(PASOS);}
    vec3 p=ro+rd*t;float r=length(p);float h=max(r-1.0,0.0)*X;
    float de=exp(-h)*dt*X;float mu=dot(p,L)/r;
    vec3 vis=exp(-uExtV*(od+0.5*de));
    vec3 tr=exp(-uExt*chap(X,h,mu))*sombraP(X,h,mu);
    // luz de crepúsculo: algo de dispersión múltiple
    tr=(tr+0.05*smoothstep(-0.13,0.22,mu))*vis;
    su+=de*tr;od+=de;
  }
  // mirando hacia abajo hay poco aire por medio: los colores del suelo llegan limpios y el velo queda para el borde
  float vel=suelo?mix(0.40,1.0,max(smoothstep(1.2,6.5,od),step(1.2,uAtm.w))):1.0;su*=vel;od*=vel;
  float cs=dot(rd,L);float g=uAtm.z;
  float pR=0.75*(1.0+cs*cs);float pM=(1.0-g*g)/pow(max(1.0+g*g-2.0*g*cs,1e-3),1.5)*0.16;
  vec3 c=uLightColor*su*(uDisp*pR+uMie*pM);
  float a=1.0-exp(-dot(uExtV,vec3(0.333))*od*uAtm.w);
  if(uCapaN>0){
    float rm=suelo?0.0:sqrt(max(r2-b*b,0.0));
    vec3 pm=normalize(ro+rd*max(-b,0.0));float hz=dot(pm,L);
    float dia=smoothstep(-0.18,0.22,hz),noc=smoothstep(0.12,-0.22,hz);
    for(int i=0;i<4;i++){
      if(i>=uCapaN)break;
      vec4 k=uCapa[i];float x=(rm-1.0-k.x)/k.y;
      float br=exp(-x*x)+0.20*exp(x*0.16)*step(x,0.0)*step(0.5,rm);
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
    float la=dt*sqrt(max(0.0,1.0-pow(dot(rd,d),2.0)))*0.62;float e2=la*la+px*px;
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

const PENACHO_VERT = /* glsl */`
attribute vec4 aDir;attribute vec4 aP;  // dirección + semilla; alto, ancho, tipo, fase
uniform vec3 uLightDir;
varying vec2 vQ;varying vec4 vP;varying float vL;varying float vC;varying float vFw;
void main(){
  vec3 d=normalize(aDir.xyz);
  vec3 W0=(modelMatrix*vec4(d*0.996,1.0)).xyz;vec3 N=normalize(mat3(modelMatrix)*d);
  float s=length(modelMatrix[0].xyz);
  vec3 V=normalize(cameraPosition-W0);
  vec3 S=cross(N,V);float sl=length(S);S/=max(sl,1e-3);
  vec3 p=W0+(N*position.y*aP.x+S*position.x*aP.y)*s;
  vQ=position.xy;vP=vec4(aDir.w,aP.z,aP.w,0.0);
  vec3 L=normalize(uLightDir);
  vL=smoothstep(-0.32,0.12,dot(N,L));vC=smoothstep(0.12,0.55,sl);
  vFw=pow(max(dot(-V,L),0.0),4.0);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);
}`;
const PENACHO_FRAG = /* glsl */`
uniform float uTime;uniform vec3 uCol;uniform vec3 uLightColor;uniform float uInt;
varying vec2 vQ;varying vec4 vP;varying float vL;varying float vC;varying float vFw;
${RUIDO_LIGERO}
void main(){
  float x=vQ.x,y=vQ.y,i;float t=uTime*0.35+vP.z*9.0;
  if(vP.y<0.5){
    // Géiser: chorro estrecho que se abre y se deshace
    float w=0.05+0.62*pow(y,1.35);
    float n=vn(vec3(x*7.0/w*0.3,y*6.0-t*2.2,vP.x*50.0))*0.6+vn(vec3(x*20.0,y*15.0-t*4.0,vP.x*31.0))*0.4;
    i=exp(-pow(x/w,2.0)*2.4)*pow(1.0-y,1.5)*smoothstep(0.0,0.03,y)*(0.45+1.0*n);
  }else{
    // Penacho en paraguas: sube, se frena y cae
    float col=exp(-pow(x/0.07,2.0))*(1.0-smoothstep(0.55,0.95,y));
    float r=length(vec2(x*0.95,y*1.02));
    float n=vn(vec3(atan(x,y)*7.0,r*5.0-t*1.5,vP.x*50.0));
    float cu=smoothstep(0.55,0.86,r)*smoothstep(1.0,0.9,r);
    float re=smoothstep(1.0,0.2,r)*0.32;
    i=(col*0.55+cu*0.75+re)*(0.55+0.8*n)*smoothstep(0.0,0.05,y+0.02);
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
varying vec3 vN;varying vec3 vW;varying vec2 vU;
${RUIDO_LIGERO}
void main(){
  float f=abs(dot(normalize(vN),normalize(cameraPosition-vW)));
  float u=vU.x;vec2 c=vec2(cos(vU.y),sin(vU.y));
  float t=uTime*uFlu.y;
  float a=vn(vec3(c*2.2,u*7.0-t))*0.55+vn(vec3(c*5.5,u*11.0-t*1.6+7.0))*0.30+vn(vec3(c*13.0,u*17.0-t*2.3))*0.15;
  a=mix(0.5,smoothstep(0.22,0.78,a),uFlu.z);
  float p=smoothstep(uPer.x,uPer.y,u)*exp(-max(u-uPer.y,0.0)*uPer.z)*smoothstep(1.0,uPer.w,u);
  vec3 col=mix(uColA,uColB,smoothstep(0.0,0.9,u));
  float i=pow(f,uFlu.w)*p*(0.35+1.3*a)*uFlu.x;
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
  a*=mix(1.0,0.35,pow(1.0-max(f,0.0),3.0));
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
  gl_PointSize=clamp(s,1.0,7.0);vB=min(s,1.0);vT=aP.w;
  gl_Position=projectionMatrix*mv;
}`;
const TRAFICO_FRAG = /* glsl */`
uniform vec3 uColA;uniform vec3 uColB;varying float vT;varying float vB;
void main(){
  float r=length(gl_PointCoord-0.5)*2.0;if(r>1.0)discard;
  gl_FragColor=vec4(mix(uColA,uColB,vT)*pow(1.0-r,1.4)*(0.35+0.65*vB),1.0);
}`;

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

/** Traduce el aspecto de un planeta a los pases del horno. */
function recetaDe(v) {
  const uSem = V3(v.seedOffset);
  let R;
  if (v.gasP) {
    const G = v.gasP, D = {};
    if (G.vort.length) D.I_VORT = Math.min(8, G.vort.length);
    R = {
      oceano: 0,
      gas: {
        frag: GAS_FRAG, defines: D,
        params: {
          uSem, uBan: V4(G.ban), uHexa: V4(G.hexa), uGas: listaC(G.pal, 6), uTur: V4(G.tur), uGa2: V4(G.ga2),
          uVort: lista4(G.vort.map((k) => [...k.dir, k.r]), 8), uVortC: lista4(G.vort.map((k) => { const c = C3(k.color); return [c.r, c.g, c.b, k.giro ?? 1]; }), 8),
          uPolo: (() => { const c = C3(G.polo.color); return new THREE.Vector4(c.r, c.g, c.b, G.polo.int); })(),
        },
      },
    };
  } else {
    const r = v.relieve, s = v.suelo, D = {}, DC = {};
    const si = (k, d) => { if (r[k]) D[d] = 1; };
    si('cont', 'I_CONT'); si('plac', 'I_PLAC'); si('mont', 'I_MONT'); si('eros', 'I_EROS'); si('can', 'I_CAN'); si('terr', 'I_TERR'); si('dun', 'I_DUN');
    si('pol', 'I_POL'); si('lin', 'I_LIN'); si('crat', 'I_CRAT'); si('fac', 'I_FAC'); si('cuenca', 'I_CUENCA'); si('irreg', 'I_IRREG');
    if (r.crat && r.mares) D.I_MARES = 1;
    if (r.vol?.v.length) D.I_VOL = Math.min(8, r.vol.v.length);
    if (r.jov?.length) D.I_JOV = Math.min(6, r.jov.length);
    if (s.cuerpo === 'ciudad') D.I_CIUDAD = 1;
    for (const k of ['I_TERR', 'I_MARES', 'I_CUENCA', 'I_JOV', 'I_LIN', 'I_VOL']) if (D[k]) DC[k] = D[k];
    if (v.oceano > 0) DC.HAY_MAR = 1;
    if (s.lava) DC.ALFA_LAVA = 1;
    if (s.cuerpo === 'mineral') DC.PATRON = s.patron;
    const comunes = {
      uSem, uBase: V4(r.base), uPlac: V4(r.plac), uCuenca: V4(r.cuenca), uMares: V4(r.mares), uFac: V4(r.fac), uPol: V4(r.pol), uUrb: V4(s.urb),
      uVol: lista4(r.vol?.v, 8), uJov: lista4(r.jov, 6),
    };
    const { uFac, uPol, uUrb, uPlac, uCuenca, uMares, uVol, uJov, uBase } = comunes;
    R = {
      oceano: v.oceano || 0,
      relieve: {
        frag: RELIEVE_FRAG.replace('CIUDAD_AQUI', ALTURA_CIUDAD), variante: '', defines: D,
        params: {
          uSem, uBase, uPlac, uCuenca, uMares, uFac, uPol, uUrb, uVol, uJov,
          uCont: V4(r.cont), uMont: V4(r.mont), uEros: V4(r.eros), uCrat: V4(r.crat), uCan: V4(r.can), uCanG: V4(r.canG?.c), uCanE: V4(r.canG?.e ?? [0, 1, 0, 0.1]),
          uTerr: V4(r.terr), uDun: V4(r.dun), uViento: V3(r.viento ?? [1, 0, 0]), uLin: V4(r.lin), uVolA: r.vol?.a ?? 0, uIrreg: V4(r.irreg),
        },
      },
      color: {
        frag: COLOR_FRAG({ roca: COLOR_ROCA, clima: COLOR_CLIMA, mineral: COLOR_MINERAL, ciudad: COLOR_CIUDAD }[s.cuerpo]), variante: s.cuerpo, defines: DC,
        params: {
          uSem, uBase, uPlac, uCuenca, uMares, uFac, uPol, uUrb, uVol, uJov, uRelieve: null, uNiv: new THREE.Vector4(-0.5, 0, 0.5, -9),
          uPal: listaC(s.pal, 6), uTono: V4(s.tono), uTono2: V4(s.tono2), uAgua: listaC(s.agua, 3), uAguaP: V4(s.aguaP), uBio: listaC(s.bio, 9), uClima: V4(s.clima),
          uOjo: V4(s.ojo ?? [1, 0, 0, 0]), uHielo: V4(s.hielo), uHieloCol: C3(s.hieloCol ?? 0xeef4ff), uJovR: s.jovR ?? 0, uLava: V4(s.lava),
          uMatA: C3(s.mat?.[0]), uMatB: C3(s.mat?.[1]), uMatC: C3(s.mat?.[2]), uMatP: V4(s.matP),
        },
      },
    };
  }
  if (v.nubes) {
    const N = v.nubes, D = {};
    if (N.cic?.length) D.I_CIC = Math.min(6, N.cic.length);
    R.nubes = {
      frag: NUBES_FRAG, defines: D,
      params: {
        uSem: V3(v.seedOffset).multiplyScalar(0.7).addScalar(11.3), uNub: V4([N.cob, N.esc, N.turb, N.borde]), uNub2: V4([N.lat, N.cel, N.cir, N.velo]), uCic: lista4(N.cic, 6),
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
const SUMA = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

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
    const geo = guarda(new THREE.SphereGeometry(radio, seg, Math.max(12, Math.round(seg / 2))));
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
      this.nubes = new THREE.Mesh(guarda(new THREE.SphereGeometry(1 + (N.alt ?? 0.01), seg, Math.round(seg / 2))), mn);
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
      this.aire = new THREE.Mesh(guarda(new THREE.SphereGeometry(Ra, Math.max(48, seg >> 1), Math.max(24, seg >> 2))), ma);
      this.aire.name = 'atmosfera'; this.aire.renderOrder = 3;
      this.aire.scale.setScalar(radio);
      if (v.achatado) this.aire.scale.y *= 1 - v.achatado;
      const cam = new THREE.Vector3();
      this.aire.onBeforeRender = (r, e, camara) => {
        // con la cámara dentro de la atmósfera se dibuja la cara interior
        cam.setFromMatrixPosition(camara.matrixWorld);
        this.aire.worldToLocal(cam);
        const dentro = cam.length() < Ra * 1.01;
        if (dentro !== (ma.side === THREE.BackSide)) { ma.side = dentro ? THREE.BackSide : THREE.FrontSide; ma.depthTest = !dentro; ma.needsUpdate = true; }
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
    const g = this.guarda(new THREE.SphereGeometry(1 + a.alto, seg, seg >> 1, 0, Math.PI * 2, 0, Math.min(Math.PI, a.colat + a.onda * 1.7 + 0.16 + Math.acos(1 / (1 + a.alto)))));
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
      for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(x, y, 0); dir.push(...e.dir, e.sem ?? i * 0.37); par.push(e.alto, e.ancho, e.tipo ?? 0, (i * 0.618) % 1); }
      idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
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
  const n = pts.length, pos = new Float32Array(n * (lados + 1) * 3), au = new Float32Array(n * (lados + 1) * 2), idx = [];
  const T = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), ref = new THREE.Vector3(0.13, 1, 0.07).normalize();
  for (let i = 0; i < n; i++) {
    T.copy(pts[Math.min(n - 1, i + 1)].p).sub(pts[Math.max(0, i - 1)].p).normalize();
    A.crossVectors(T, Math.abs(T.dot(ref)) > 0.95 ? B.set(1, 0, 0) : ref).normalize(); B.crossVectors(T, A);
    for (let j = 0; j <= lados; j++) {
      const a = (j / lados) * Math.PI * 2, c = Math.cos(a) * pts[i].r, s = Math.sin(a) * pts[i].r, k = i * (lados + 1) + j, p = pts[i].p;
      pos.set([p.x + A.x * c + B.x * s, p.y + A.y * c + B.y * s, p.z + A.z * c + B.z * s], k * 3);
      au.set([i / (n - 1), a], k * 2);
      if (i < n - 1 && j < lados) idx.push(k, k + 1, k + lados + 1, k + 1, k + lados + 2, k + lados + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aU', new THREE.BufferAttribute(au, 2)); g.setIndex(idx);
  g.computeVertexNormals();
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
export function generatePlanet(seedIn, opts = {}) {
  const seed = normalizeSeed(seedIn);
  const tipo = resolveTipo(seed, opts);
  if (OWNER[tipo]) return envuelveExterno(OWNER[tipo].generatePlanet(seed, { ...opts, tipo }));
  return monta(planetSpec(seed, { ...opts, tipo }), opts);
}

const EJE_X = new THREE.Vector3(1, 0, 0);

function monta(spec, opts) {
  const { meta, visual } = spec;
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
      const sitio = new THREE.Group();
      sitio.name = 'companero';
      sitio.position.set(Math.cos(c.angulo) * c.distancia, 0, -Math.sin(c.angulo) * c.distancia);
      sitio.scale.setScalar(c.escala);
      (c.orbita === 'externa' ? pivoteExt : pivoteInt).add(sitio);
      if (c.registrado || !c.visual) {
        const h = envuelveExterno(generatePlanet(c.seed, { ...c.opts, detail: opts.detail, moons: false, multiple: false, anomalias: false }));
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
          uniforms: { uColA: U(col), uColB: U(claro), uLightColor: com.uLightColor, uTime: com.uTime, uFlu: U(new THREE.Vector4(int, 0.55, 0.9, du)), uPer: U(new THREE.Vector4(0, 0.12, 0.35, 0.97)) },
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
        uniforms: { uColA: U(col), uColB: U(fin), uLightColor: com.uLightColor, uTime: com.uTime, uFlu: U(new THREE.Vector4(int, 0.22, 0.85, du)), uPer: U(new THREE.Vector4(0.12, 0.42, 3.6, 0.72)) },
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

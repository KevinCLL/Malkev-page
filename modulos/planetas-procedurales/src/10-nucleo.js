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

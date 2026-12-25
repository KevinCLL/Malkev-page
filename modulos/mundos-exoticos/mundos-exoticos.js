// mundos-exoticos.js · Mundos exóticos y fantasiosos de La Malkevnia
// Módulo ES. Depende solo de 'three' (probado con three@0.160.0 vía importmap).
// Misma API que modulos/planetas-procedurales/planetas.js:
//   planetSpec(seed, opts?)        -> { meta, visual }   datos puros (sin GPU)
//   generatePlanet(seed, opts?)    -> { group, mesh, meta, update, setLightDirection, setSunPosition, dispose, lightDirection }
//   randomSeed(), normalizeSeed(s)
//   EXOTIC_TYPES                   -> catálogo { id: { id, nombre, familia, peso } }
//   PLANET_TYPES                   -> alias de EXOTIC_TYPES
//   pickExoticType(seed)           -> id del tipo que tocaría a esa semilla
//   gravedadEn(meta, dir, t?)      -> { g, direccion, zona } gravedad local (para saltar, volar o aterrizar)
// Además, el handle trae handle.gravedad (capa visible de zonas gravitatorias): mostrar(true|false), zonas, posicion(i).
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
  'Sputnik se sienta frente a la ventana cada vez que pasamos cerca, y no se mueve hasta que se pierde de vista.',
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

// Zonas gravitatorias: regiones de la superficie donde la gravedad se comporta de otra manera.
export const CLASES_GRAVEDAD = {
  densa:     { nombre: 'Zona densa', plural: 'densas', color: 0xff9a5c, sitios: ['Sima', 'Pozo', 'Yunque', 'Cuenca'] },
  ligera:    { nombre: 'Zona ligera', plural: 'ligeras', color: 0x7fd8ff, sitios: ['Claro', 'Meseta', 'Balcón', 'Colchón'] },
  invertida: { nombre: 'Gravedad invertida', plural: 'invertidas', color: 0xff7ad9, sitios: ['Techo', 'Envés', 'Cielo bajo', 'Cascada'] },
  oscilante: { nombre: 'Zona que respira', plural: 'que respiran', color: 0xb59cff, sitios: ['Columpio', 'Pulmón', 'Marea', 'Vaivén'] },
  remolino:  { nombre: 'Remolino gravitatorio', plural: 'en remolino', color: 0x8ff0c8, sitios: ['Caracola', 'Remolino', 'Rosca', 'Sumidero'] },
  corredor:  { nombre: 'Corredor a una luna', plural: 'corredores', color: 0xffe08a, sitios: ['Escalera', 'Ascensor', 'Cuerda', 'Puente'] },
};
const TEXTO_GRAVEDAD = {
  densa: ['Todo pesa {x} veces más: cuesta levantar los brazos y las siestas son profundísimas.', 'Las piedras se hunden solas y las conversaciones se vuelven serias.', 'Aquí hasta las sombras parecen apoyarse en el suelo.'],
  ligera: ['Un salto dura lo que una canción corta.', 'Lanzas un dado y te da tiempo a leer un capítulo antes de saber el resultado.', 'El polvo tarda una tarde entera en volver a posarse.'],
  invertida: ['La lluvia cae hacia arriba y conviene atarse las botas al suelo.', 'El techo de la tienda de campaña hace de suelo; el café, de problema.', 'Las hojas caen hacia el cielo y forman nubes de otoño.'],
  oscilante: ['La gravedad sube y baja cada {min} minutos, como si el planeta respirara.', 'Con un poco de ritmo se cruza el valle en tres saltos: hay que salir justo en la bajada.'],
  remolino: ['Las cosas caen de lado, en espiral; un barquito de papel tarda años en llegar al centro.', 'Los péndulos bailan y las fichas de dominó caen en círculo.'],
  corredor: ['Una columna de ingravidez une la superficie con {luna}: se sube flotando en {min} minutos.', 'Si te sueltas aquí, acabas en {luna}. Mejor llevar merienda.'],
};
function zonasGravitatorias(rng, meta, T) {
  const base = meta.gravedad;
  const extra = T.familia === 'extremo' ? 1.5 : 0;
  const n = Array.isArray(T.zonasGravedad) ? T.zonasGravedad.length : Math.round(Math.min(7, rng.weighted([[0, 7], [2, 18], [3, 30], [4, 25], [5, 13], [6, 7]]) * (1 + extra * 0.2)));
  const pesos = [['densa', 24], ['ligera', 26], ['invertida', 16], ['oscilante', 14], ['remolino', 12], ['corredor', meta.lunas.length ? 14 : 0]];
  const zonas = [], dirs = [], lunasUsadas = new Set();
  for (let i = 0; i < n; i++) {
    let clase = T.zonasGravedad?.[i] ?? rng.weighted(pesos);
    let luna = null;
    if (clase === 'corredor') {
      const libres = meta.lunas.map((_, k) => k).filter(k => !lunasUsadas.has(k));
      if (libres.length) { luna = libres[Math.min(libres.length - 1, Math.floor(rng() * Math.min(3, libres.length)))]; lunasUsadas.add(luna); } else clase = 'ligera';
    }
    // separadas entre sí para que no se pisen
    let d = rng.dir(), mejor = -1;
    for (let k = 0; k < 9; k++) {
      const c = rng.dir(); c[1] *= 0.85; const m = Math.hypot(...c); const u = c.map(v => v / m);
      const sep = dirs.length ? Math.min(...dirs.map(o => Math.acos(Math.max(-1, Math.min(1, o[0] * u[0] + o[1] * u[1] + o[2] * u[2]))))) : 3;
      if (sep > mejor) { mejor = sep; d = u; }
    }
    dirs.push(d);
    const f = { densa: rng.range(1.5, 2.8), ligera: rng.range(0.08, 0.45), invertida: -rng.range(0.1, 0.6), oscilante: 1, remolino: rng.range(0.5, 0.9), corredor: 0.02 }[clase];
    const min = rng.int(3, 44), C = CLASES_GRAVEDAD[clase];
    const z = {
      clase, claseNombre: C.nombre, color: C.color,
      nombre: clase === 'corredor' ? `${rng.pick(C.sitios)} de ${meta.lunas[luna].nombre}` : `${rng.pick(C.sitios)} de ${makeWord(rng, 2, 2)}`,
      dir: d.map(v => +v.toFixed(4)), lat: +(Math.asin(d[1]) * 180 / Math.PI).toFixed(1), lon: +(Math.atan2(d[2], d[0]) * 180 / Math.PI).toFixed(1),
      radioGrados: +(clase === 'corredor' ? rng.range(6, 11) : rng.range(13, 30)).toFixed(1),
      g: +(base * f).toFixed(2),
      descripcion: fill(rng.pick(TEXTO_GRAVEDAD[clase]), { x: f.toFixed(1).replace('.', ','), min, luna: luna !== null ? meta.lunas[luna].nombre : '' }),
    };
    if (clase === 'oscilante') { z.amplitud = +(base * rng.range(0.3, 0.75)).toFixed(2); z.periodoMin = min; }
    if (clase === 'remolino') z.giro = rng.sign();
    if (luna !== null) { z.luna = luna; z.minutos = min; }
    zonas.push(z);
  }
  return zonas;
}
function resumenGravedad(zonas) {
  if (!zonas.length) return 'Gravedad estable y aburrida, gracias a los dioses.';
  const n = {}; for (const z of zonas) n[z.clase] = (n[z.clase] || 0) + 1;
  const una = { densa: 'una densa', ligera: 'una ligera', invertida: 'una invertida', oscilante: 'una que respira', remolino: 'un remolino', corredor: 'un corredor a una luna' };
  const partes = Object.entries(n).map(([k, v]) => v === 1 ? una[k] : k === 'remolino' ? `${v} remolinos` : k === 'corredor' ? `${v} corredores a sus lunas` : `${v} ${CLASES_GRAVEDAD[k].plural}`);
  const lista = partes.length > 1 ? partes.slice(0, -1).join(', ') + ' y ' + partes[partes.length - 1] : partes[0];
  return `${zonas.length} zonas: ${lista}.`;
}
/**
 * Gravedad local. dir = dirección unitaria [x,y,z] o Vector3 en el sistema local del suelo (el de handle.mesh/root, que gira con el día).
 * t = segundos (para las zonas que respiran). Devuelve { g, lateral:[x,y,z], zona, peso }: g < 0 tira hacia el cielo.
 */
export function gravedadEn(meta, dir, t = 0) {
  const x = dir.x ?? dir[0], y = dir.y ?? dir[1], z = dir.z ?? dir[2], m = Math.hypot(x, y, z) || 1;
  const n = [x / m, y / m, z / m];
  let g = meta.gravedad, zona = null, peso = 0; const lateral = [0, 0, 0];
  for (const Z of meta.zonasGravitatorias || []) {
    const c = Math.max(-1, Math.min(1, n[0] * Z.dir[0] + n[1] * Z.dir[1] + n[2] * Z.dir[2]));
    const a = Math.acos(c) / (Z.radioGrados * Math.PI / 180), w = Math.exp(-1.4 * a * a);
    const gz = Z.clase === 'oscilante' ? Z.g + Z.amplitud * Math.sin(t / (Z.periodoMin * 60) * Math.PI * 2) : Z.g;
    g += (gz - g) * w;
    if (Z.clase === 'remolino') { // empuja en círculo alrededor del centro
      const f = w * Math.min(1, a * 1.5) * meta.gravedad * 0.6 * Z.giro;
      lateral[0] += (Z.dir[1] * n[2] - Z.dir[2] * n[1]) * f; lateral[1] += (Z.dir[2] * n[0] - Z.dir[0] * n[2]) * f; lateral[2] += (Z.dir[0] * n[1] - Z.dir[1] * n[0]) * f;
    }
    if (w > peso) { peso = w; zona = Z; }
  }
  return { g: +g.toFixed(3), lateral, zona: peso > 0.2 ? zona : null, peso };
}
function etiquetaGravedad(g) {
  return g < 0.12 ? 'Casi ingrávido' : g < 0.45 ? 'Ligera' : g < 0.8 ? 'Suave' : g < 1.25 ? 'Terrestre' : g < 2 ? 'Intensa' : g < 3.2 ? 'Aplastante' : 'Extrema';
}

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
  const designacion = `MKX-${rng.int(1000, 9999)}${rng.pick(['b', 'c', 'd', 'e', 'f'])}`;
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

  const rRel = radioKm / 6371, masaTierras = gravedad * rRel * rRel;
  const meta = {
    seed, nombre, designacion, sector, tipo: tipoId, tipoNombre: T.nombre, origen: 'registrado', familia: T.familia || 'cosmico', exotico: true,
    radioKm, densidad: +(gravedad * 5.514 / rRel).toFixed(2), masaTierras: +masaTierras.toFixed(masaTierras > 50 ? 0 : 2),
    gravedad, gravedadDesc: etiquetaGravedad(gravedad), velocidadEscape: +(11.19 * Math.sqrt(gravedad * rRel)).toFixed(1),
    temperatura, duracionDia: acopladoMarea ? null : duracionDia,
    duracionDiaTexto: acopladoMarea ? 'Eterno (acoplado por marea)' : duracionDia >= 72 ? `${(duracionDia / 24).toLocaleString('es-ES', { maximumFractionDigits: 1 })} días` : `${duracionDia.toLocaleString('es-ES')} h`,
    atmosfera, habitabilidad, estado,
    civilizacion, anomaliaGravitatoria, zonasGravitatorias: [], acopladoMarea,
    lunas: [], anillos: false, lore: lore.join(' '), loreFrases: lore, etiquetas: [],
    extras: tm.extras || {}, contexto: null,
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
    const luna = {
      nombre: ln, tipo: lt, radio: r, distancia: +dist.toFixed(2), periodo,
      inclinacion: vrng.range(-0.4, 0.4) * (vrng.chance(0.1) ? 3 : 1), fase: vrng.range(0, Math.PI * 2),
      retro: vrng.chance(0.12), hue: mh, seedOffset: [vrng.range(-50, 50), vrng.range(-50, 50), vrng.range(-50, 50)],
    };
    // Rasgos propios (con su rng, para no mover el resto): forma irregular, anillo, compañera, colonia
    const lr = makeRng(seed, 'luna:' + i);
    luna.irregular = r < 0.075 && lr.chance(0.7) ? +lr.range(0.16, 0.34).toFixed(2) : 0;
    luna.anillo = r > 0.085 && lr.chance(0.13) ? { inner: +lr.range(1.45, 1.7).toFixed(2), outer: +lr.range(2.1, 2.7).toFixed(2), hue: lr(), tilt: lr.range(-0.6, 0.6) } : null;
    luna.companera = !luna.anillo && r > 0.07 && lr.chance(0.1) ? { radio: +(r * lr.range(0.22, 0.4)).toFixed(3), distancia: +(r * lr.range(2.1, 2.9)).toFixed(3), vel: lr.range(0.5, 1.1) * lr.sign() } : null;
    luna.colonia = civNivel >= 3 && lt !== 'metalica' && lr.chance(civNivel === 3 ? 0.25 : civNivel === 4 ? 0.55 : 0.8) ? civNivel - 2 : 0;
    visual.moons.push(luna);
    const rasgos = [];
    if (luna.irregular) rasgos.push('irregular');
    if (luna.anillo) rasgos.push('con anillo');
    if (luna.companera) rasgos.push('con luna propia');
    if (luna.colonia) rasgos.push('habitada');
    meta.lunas.push({
      nombre: ln, tipo: lt, tipoNombre: (LUNA_TIPOS[lt] || { nombre: 'Luna' }).nombre, radioKm: Math.round(radioKm * r),
      periodoDias: +(periodo * 1.7).toFixed(1), distanciaRadios: +dist.toFixed(2), retrograda: luna.retro, rasgos,
    });
  }
  visual.tipoId = tipoId;

  meta.zonasGravitatorias = zonasGravitatorias(makeRng(seed, 'gravedad:' + tipoId), meta, T);
  meta.anomaliaGravitatoria = resumenGravedad(meta.zonasGravitatorias);
  const E = meta.etiquetas;
  E.push(T.nombre);
  if (masaTierras > 2 && masaTierras < 10) E.push('Supertierra');
  if (masaTierras < 0.05) E.push('Mundo enano');
  if (acopladoMarea) E.push('Acoplado por marea');
  if (meta.anillos) E.push('Con anillos');
  if (nLunas >= 6) E.push('Muchas lunas');
  if (civNivel >= 2) E.push(`Civilización ${CIVILIZACIONES[civNivel].nombre.toLowerCase()}`);
  if (meta.zonasGravitatorias.some(z => z.clase === 'invertida')) E.push('Gravedad invertida');
  return { meta, visual };
}

/* ------------------------------------------------------------------ */
/*  GLSL compartido                                                     */
/* ------------------------------------------------------------------ */

// uMxCero siempre vale 0 (nadie le da valor). Direct3D, el compilador de Chrome en Windows, copia una función en cada sitio donde se llama y despliega
// los bucles cuyas vueltas conoce; un bucle que empieza en uMxCero se queda en una sola copia. Con dos o tres llamadas a una función larga,
// `for(int i=uMxCero;i<3;i++)` compila varias veces más rápido y da lo mismo.
export const CERO_GLSL = '\n#ifndef MX_CERO\n#define MX_CERO\nuniform int uMxCero;\n#endif\n'; // el salto del principio, para poder pegarlo detrás de otra línea
export const NOISE_GLSL = CERO_GLSL + /* glsl */`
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
// fbm (cresta = false) o ridged (cresta = true) con una sola copia de snoise, para pedir los dos desde el mismo bucle. Con oct = 1, mxRuido(p,1,false) es snoise(p).
float mxRuido(vec3 p,int oct,bool cresta){
  float a=0.5,s=0.0,n=0.0;
  for(int i=0;i<8;i++){
    if(i>=oct)break;
    float r=snoise(p);if(cresta){r=1.0-abs(r);r*=r;}
    s+=a*r;n+=a;p=cresta?p*2.07+vec3(3.1,1.3,7.7):p*2.03+vec3(1.7,9.2,4.1);a*=0.5;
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
  vec3 b=floor(p),f=fract(p),m=vec3(0.0);float d1=8.0,d2=8.0;
  for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec3 g=vec3(float(i),float(j),float(k));vec3 o=hash33(b+g);vec3 r=g+o-f;float d=dot(r,r);
    if(d<d1){d2=d1;d1=d;m=g;}else if(d<d2){d2=d;}
  }
  return vec3(sqrt(d1),sqrt(d2),hash13(b+m));
}
vec3 hsv2rgb(vec3 c){vec3 p=abs(fract(c.xxx+vec3(0.0,2.0/3.0,1.0/3.0))*6.0-3.0);return c.z*mix(vec3(1.0),clamp(p-1.0,0.0,1.0),c.y);}
`;

// Direct3D (Chrome en Windows) copia cada función en cada sitio donde se llama: con quince ruidos sueltos, un sombreador tarda segundos en compilar.
// ruidosGLSL escribe un solo bucle que los hace todos, uno por vuelta, con una sola copia de snoise, y deja cada uno en su variable.
//   lista: [nombre, punto, octavas = 1, 'cresta' (ridged) o '' (fbm), condición]. Con una octava es snoise tal cual.
//   El punto y la condición pueden usar los ruidos de más arriba. Con la condición falsa no se calcula y vale 0.
//   Un nombre con punto («w.x») no se declara: el vector tiene que existir ya.
const declara = (tipo, cero, l) => { const n = [...new Set(l.map((r) => r[0]))].filter((x) => !x.includes('.')); return n.length ? `${tipo} ${n.map((x) => `${x}=${cero}`).join(',')};` : ''; };
const elige = (l, f) => l.map((r, i) => `${i ? 'else ' : ''}if(mxJ==${i})${f(r)}`).join('');
export function ruidosGLSL(lista) {
  const cr = lista.some((r) => r[3] === 'cresta'), oc = cr || lista.some((r) => (r[2] ?? 1) !== 1);
  return `${declara('float', '0.0', lista)}for(int mxJ=uMxCero;mxJ<${lista.length};mxJ++){vec3 mxP=vec3(0.0);${oc ? 'int mxO=1;' : ''}${cr ? 'bool mxC=false;' : ''}${elige(lista, ([, p, o = 1, t, si]) => `{${si ? `if(!(${si}))continue;` : ''}mxP=${p};${o !== 1 ? `mxO=${o};` : ''}${t === 'cresta' ? 'mxC=true;' : ''}}`)}float mxR=${cr ? 'mxRuido(mxP,mxO,mxC)' : oc ? 'fbm(mxP,mxO)' : 'snoise(mxP)'};${elige(lista, ([n]) => `${n}=mxR;`)}}`;
}
// Lo mismo con voronoi: [nombre, punto, condición]. Sin calcular vale vec3(1.0).
export function celdasGLSL(lista) {
  return `${declara('vec3', 'vec3(1.0)', lista)}for(int mxJ=uMxCero;mxJ<${lista.length};mxJ++){vec3 mxP=vec3(0.0);${elige(lista, ([, p, si]) => `{${si ? `if(!(${si}))continue;` : ''}mxP=${p};}`)}vec3 mxR=voronoi(mxP);${elige(lista, ([n]) => `${n}=mxR;`)}}`;
}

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
float fresnelTerm(vec3 Nw,vec3 Vw,float p){return pow(max(1.0-max(dot(normalize(Nw),normalize(Vw)),0.0),0.0),p);}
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
  bool aldeas=level<1.5,pueblos=level<2.5;vec3 p=n*6.0+seed;
  vec3 v=voronoi(n*(aldeas?42.0:pueblos?60.0:26.0)+seed);
  if(aldeas)return smoothstep(0.09,0.0,v.x)*step(0.9,v.z)*0.4;
  float cn=0.0,cn2=0.0;for(int i=uMxCero;i<2;i++){float r=snoise(p*(i==1?7.0:pueblos?0.5:1.3))*0.5+0.5;if(i==0)cn=r;else cn2=r;if(pueblos)break;}
  if(pueblos)return smoothstep(0.12,0.0,v.x)*step(0.72,v.z)*smoothstep(0.35,0.65,cn)*0.7;
  float k=smoothstep(0.5,0.72,cn)*smoothstep(0.4,0.75,cn2)+smoothstep(0.04,0.0,v.y-v.x)*smoothstep(0.35,0.6,cn)*0.45;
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
  if(uGlow>0.0){float ang=atan(vLocal.y,vLocal.x+1e-7);c+=uColorA*0.6*pow(max(vn(t*uFreq*0.5+ang*3.0-uTime*0.3),0.0),3.0);}
  gl_FragColor=vec4(c,a);
  #include <colorspace_fragment>
}`;

const MOON_FRAG = /* glsl */`
// CLASE (define) = tipo de luna, y COLONIA solo si está habitada: un programa corto por clase. En Windows, Direct3D copia cada función en cada
// sitio donde se llama, y las siete clases juntas tardaban cuatro segundos en compilar. Los bucles que empiezan en uMxCero evitan más copias.
uniform float uHue;uniform vec3 uSeedOffset;uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;
uniform mat4 modelMatrix;uniform vec4 uPlaneta;uniform vec3 uBrilloPlaneta;uniform float uColonia;uniform vec3 uCivColor;uniform float uFrec;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
${NOISE_GLSL}
${UTIL_GLSL}
// cráteres a una escala: hueco hundido con borde levantado (0 = llano)
float crater(vec3 p,float densidad){
  vec3 v=voronoi(p);if(v.z>densidad)return 0.0;
  float r=0.16+0.3*fract(v.z*17.3);float d=v.x/r;
  return (smoothstep(1.0,0.35,d)*-1.0+exp(-(d-1.05)*(d-1.05)*26.0)*0.55)*r*smoothstep(0.0,0.14,v.y-v.x);
}
// altura del suelo según la clase de luna. aux: x = ruido base, y = cráter, zw = distancia a las dos familias de grietas
float suelo(vec3 n,vec2 d,out vec4 aux){
  vec3 p=n*2.2*uFrec+uSeedOffset;float h=fbm(p,4)*0.5+0.5;aux=vec4(h,0.0,0.0,0.0);float r=h*0.5;
#if CLASE==0||CLASE==4
  for(int j=uMxCero;j<3;j++){vec4 k=j==0?vec4(0.9,0.0,1.0,0.55):j==1?vec4(2.1,3.7,0.55*d.x,0.5):vec4(4.6,9.1,0.28*d.y,0.5);if(k.z>0.0)aux.y+=crater(p*k.x+k.y,k.w)*k.z;}
  r+=aux.y;
#elif CLASE==1
  for(int j=uMxCero;j<2;j++){vec4 k=j==0?vec4(0.85,0.0,0.6,0.45):vec4(1.9,5.0,0.4,0.9);float g=snoise(p*k.x+k.y+k.z*snoise(p*k.w));if(j==0)aux.z=g;else aux.w=g;}
  r+=crater(p*1.3+2.0,0.28)*0.6-(smoothstep(0.24,0.0,abs(aux.z))+smoothstep(0.22,0.0,abs(aux.w))*0.5*d.x)*0.10;
#elif CLASE==2
  r+=crater(p*1.6,0.4)*0.8;
#elif CLASE==6
  float m=h+0.12*snoise(p*3.0)*d.y;aux.y=m;r=smoothstep(0.55,0.57,m)*(m-0.55)*1.5;
#endif
  return r;
}
void main(){
  vec3 n=normalize(vObj);vec3 p=n*2.2*uFrec+uSeedOffset;
  vec3 N0=normalize(vWorldN);vec3 L=normalize(uLightDir);vec3 Lo=normalize(transpose(mat3(modelMatrix))*uLightDir);float paso=max(0.012,length(fwidth(n))*1.2);
  vec2 det=vec2(mxDetalle(n,5.0),mxDetalle(n,9.0));vec4 ax=vec4(0.0);float rel=0.0,rel2=0.0;vec3 faceta=vec3(0.0);
#if CLASE!=3&&CLASE!=5
  // relieve: se compara la altura con la de un punto un poco más hacia la luz (sin derivadas, que dejan bloques)
  for(int i=uMxCero;i<2;i++){vec4 a;float r=suelo(i==0?n:normalize(n+Lo*paso),det,a);if(i==0){rel=r;ax=a;}else rel2=r;}
#endif
  float h=ax.x,cr=ax.y;vec3 c=vec3(0.5);vec3 emis=vec3(0.0);float spec=0.0;float k=0.16;
#if CLASE==0
  float mar=smoothstep(0.42,0.62,fbm(p*0.6+11.0,3)*0.5+0.5);
  c=mix(vec3(0.44,0.41,0.39),vec3(0.2,0.19,0.21),mar)*(0.75+0.5*h);c=mix(c,c*vec3(1.12,0.98,0.88),fract(uHue*7.0));
  c+=vec3(0.2)*smoothstep(0.05,0.2,cr);
#elif CLASE==1
  float g1=ax.z,g2=ax.w;
  float grieta=mxLinea(g1,0.045)+mxLinea(g2,0.035)*0.55*det.x;
  c=mix(vec3(0.5,0.62,0.74),vec3(0.86,0.9,0.95),smoothstep(0.3,0.7,h));c=mix(c,mix(vec3(0.3,0.42,0.62),vec3(0.62,0.38,0.3),step(0.6,fract(uHue*3.0))),clamp(grieta,0.0,1.0)*0.75);
  spec=0.55;k=0.11;
#elif CLASE==2
  c=mix(vec3(0.05,0.035,0.04),vec3(0.22,0.17,0.15),h);float r=1.0-abs(snoise(p*0.85+snoise(p*0.5)*0.5));float rio=smoothstep(0.9,1.0,r)*smoothstep(0.35,0.6,h+0.1);
  float caldera=1.0-smoothstep(0.0,0.22,voronoi(p*0.55).x);
  emis=mix(vec3(1.0,0.2,0.03),vec3(1.0,0.62,0.2),rio*rio)*(rio*1.3+caldera*1.7)*(0.8+0.2*sin(uTime*0.7+h*10.0));
#elif CLASE==3
  // cristal: cada celda es una faceta con su propia inclinación
  vec3 v=voronoi(p*1.5);float ar=smoothstep(0.0,0.06,v.y-v.x);
  c=hsv2rgb(vec3(fract(uHue+v.z*0.12),0.5,0.42+0.3*v.z))*(0.65+0.35*ar);faceta=(hash33(vec3(v.z*91.7,v.z*37.1,v.z*13.3))-0.5)*0.95;spec=1.5;
  emis=hsv2rgb(vec3(uHue,0.55,1.0))*(1.0-ar)*0.55;
#elif CLASE==4
  c=hsv2rgb(vec3(0.72+uHue*0.15,0.42,0.16+0.3*h));float v=smoothstep(0.92,1.0,1.0-abs(snoise(p*1.4+snoise(p*0.6))));
  emis=hsv2rgb(vec3(0.74+uHue*0.16,0.55,1.0))*v*(0.7+0.3*sin(uTime*0.5+h*8.0));
#elif CLASE==5
  // luna artificial: placas hexagonales, muelles y luces de trabajo
  vec3 v,q;for(int i=uMxCero;i<2;i++){vec3 w=voronoi(n*(i==0?7.0:19.0)+uSeedOffset);if(i==0)v=w;else q=w;}float jun=smoothstep(0.03,0.08,v.y-v.x);
  c=mix(vec3(0.16,0.17,0.2),vec3(0.4,0.41,0.46),v.z)*(0.45+0.55*jun)*(0.85+0.15*q.z);faceta=(hash33(vec3(v.z*51.7,v.z*77.1,v.z*23.3))-0.5)*0.16;spec=1.1;
  emis=mix(vec3(1.0,0.72,0.38),vec3(0.45,0.85,1.0),step(0.5,fract(uHue*5.0)))*(smoothstep(0.16,0.05,q.x)*step(0.72,q.z)*1.4+(1.0-jun)*step(0.7,v.z)*0.7);
#else
  float m=ax.y;float t=smoothstep(0.55,0.57,m);
  c=mix(mix(vec3(0.02,0.08,0.22),vec3(0.06,0.3,0.42),smoothstep(0.3,0.56,m)),mix(vec3(0.24,0.3,0.16),vec3(0.55,0.5,0.4),smoothstep(0.57,0.8,m)),t);
  spec=1.2*(1.0-t);float nub=smoothstep(0.52,0.75,fbm(p*0.9+vec3(uTime*0.01,4.0,0.0),4)*0.5+0.5);c=mix(c,vec3(0.72,0.74,0.8),nub*0.8);k*=1.0-0.8*nub;spec*=1.0-nub;
#endif
#if CLASE==3||CLASE==5
  float pen=0.0;
#else
  float pen=clamp((rel-rel2)/paso*k,-0.7,0.7);
#endif
  vec3 N=normalize(N0+L*pen*0.8+mat3(modelMatrix)*faceta/max(length(modelMatrix[0].xyz),1e-6));
  vec3 V=normalize(cameraPosition-vWorldPos);
#if CLASE==3||CLASE==5
  float d0=dot(N0,L);float d=clamp(dot(N,L),0.0,1.2)*smoothstep(-0.05,0.12,d0);
#else
  float d0=dot(N0,L);float d=clamp(d0+pen,0.0,1.2)*smoothstep(-0.05,0.12,d0);
#endif
  // eclipse: el planeta tapa la estrella (penumbra cobriza)
  vec3 aP=uPlaneta.xyz-vWorldPos;float b=dot(aP,L);float lejos=length(aP-L*b)/uPlaneta.w;
  float ecl=step(0.0,b)*(1.0-smoothstep(0.86,1.08,lejos));
  vec3 luz=uLightColor*mix(vec3(1.0),vec3(0.16,0.05,0.03),ecl);
  vec3 lit=c*(d*1.15*luz+0.012);
  lit+=luz*pow(max(dot(N,normalize(L+V)),0.0),46.0)*spec*0.45*step(0.0,d0)*(1.0-ecl);
  // luz que devuelve el planeta sobre la cara que lo mira
  lit+=c*uBrilloPlaneta*max(dot(N,normalize(aP)),0.0)*0.16;
  lit+=emis*(0.35+0.65*(1.0-smoothstep(-0.1,0.5,d0)));
#ifdef COLONIA
  {
    vec3 w,z;for(int i=uMxCero;i<2;i++){vec3 q=voronoi(n*(i==0?13.0:31.0)+uSeedOffset);if(i==0)w=q;else z=q;}
    float zona=smoothstep(0.1,0.5,snoise(n*1.8+uSeedOffset*0.3)+0.12*uColonia);
    float lu=smoothstep(0.17,0.04,w.x)*step(0.35,w.z)*1.5+smoothstep(0.2,0.06,z.x)*step(0.55,z.z)*0.8+smoothstep(0.05,0.0,w.y-w.x)*0.25;
    lit+=uCivColor*lu*zona*(1.0-smoothstep(-0.12,0.16,d0))*mix(0.25,1.7,mxDetalle(n,16.0));
  }
#endif
  gl_FragColor=vec4(lit,1.0);
  #include <colorspace_fragment>
}`;
const MOON_KIND = { rocosa: 0, helada: 1, volcanica: 2, cristal: 3, exotica: 4, metalica: 5, oceano: 6 };

// Civilización orbital: constelaciones de satélites en planos ordenados, estaciones y tráfico de lanzaderas
const SAT_VERT = /* glsl */`
attribute vec4 aOrb;attribute vec3 aU;attribute vec3 aV;attribute float aTam;uniform float uTime;uniform float uPx;uniform vec3 uLightDir;varying float vA;varying float vK;
void main(){
  float a=aOrb.x+uTime*aOrb.y;vec3 p=(aU*cos(a)+aV*sin(a))*aOrb.z;
  if(aOrb.w>1.5){float s=fract(aOrb.x*0.159+uTime*aOrb.y*0.35);p*=mix(0.985/aOrb.z*1.0,1.0,smoothstep(0.0,0.5,s)*(1.0-smoothstep(0.5,1.0,s)));}
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  vK=aOrb.w;vA=aOrb.w>0.5&&aOrb.w<1.5?1.0:0.55+0.45*step(0.35,fract(uTime*0.45+aOrb.x*3.7));
  mxPunto(aTam*uPx*projectionMatrix[1][1]/-mv.z,1.6,26.0);
  gl_Position=projectionMatrix*mv;
}`;
const SAT_FRAG = /* glsl */`
uniform vec3 uColor;varying float vA;varying float vK;
void main(){
  vec2 q=gl_PointCoord-0.5;float d=length(q);float nuc=smoothstep(0.22,0.05,d);float halo=pow(max(1.0-d*2.0,0.0),2.6);
  float cruz=vK>0.5&&vK<1.5?(smoothstep(0.05,0.0,abs(q.y))*smoothstep(0.5,0.1,abs(q.x))):0.0;
  float a=(nuc+halo*0.45+cruz*0.9)*vA;if(a<0.01)discard;
  gl_FragColor=vec4(mix(uColor,vec3(1.0),nuc*0.5)*a*1.5,a);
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

// Capa de sombras: eclipses de las lunas y sombra de los anillos sobre el planeta (oscurece, no ilumina)
const SOMBRA_FRAG = /* glsl */`
uniform vec4 uLunas[4];uniform vec3 uLightDir;uniform vec3 uCentro;uniform float uRadio;
uniform vec4 uAnillo;uniform vec3 uAnilloN;uniform float uAnilloFrec;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
float h1(float x){return fract(sin(x*127.1)*43758.5453);}
float vn(float x){float i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);return mix(h1(i),h1(i+1.0),f);}
void main(){
  vec3 N=normalize(vWorldN);vec3 L=normalize(uLightDir);float dia=smoothstep(-0.02,0.22,dot(N,L));if(dia<=0.001)discard;
  float s=0.0;
  for(int i=0;i<4;i++){
    if(uLunas[i].w<=0.0)continue;
    vec3 d=uLunas[i].xyz-vWorldPos;float b=dot(d,L);if(b<=0.0)continue;
    float e=length(d-L*b),r=uLunas[i].w,pen=r*0.3+b*0.012;
    s=max(s,1.0-smoothstep(r-pen,r+pen,e));
  }
  if(uAnillo.z>0.0){
    float den=dot(L,uAnilloN);
    if(abs(den)>0.015){
      float k=dot(uCentro-vWorldPos,uAnilloN)/den;
      if(k>0.0){float r=length(vWorldPos+L*k-uCentro)/uRadio;float t=(r-uAnillo.x)/(uAnillo.y-uAnillo.x);
        if(t>0.0&&t<1.0){float d=vn(t*uAnilloFrec*0.6)*0.65+0.35;s=max(s,d*uAnillo.z*smoothstep(0.0,0.08,t)*smoothstep(1.0,0.9,t)*0.85);}}
    }
  }
  if(s<=0.004)discard;
  gl_FragColor=vec4(0.012,0.006,0.03,s*dia*0.78);
  #include <colorspace_fragment>
}`;

// Capa de gravedad: una malla de meridianos y paralelos que se hunde en las zonas densas y se abomba en las ligeras,
// con anillos de nivel alrededor de cada zona; partículas que caen, flotan o suben, y corredores a las lunas.
const GRAV_CAMPO = /* glsl */`
uniform vec4 uZ[NZ];uniform vec4 uZC[NZ];uniform vec4 uZX[NZ];uniform float uTime;
float pesoZona(int i,vec3 n){float a=acos(clamp(dot(n,uZ[i].xyz),-1.0,1.0))/uZ[i].w;return exp(-1.4*a*a);}
float ampZona(int i){return uZC[i].w*((uZX[i].x>0.5&&uZX[i].x<1.5)?0.35+0.65*sin(uTime*0.9+uZX[i].y):1.0);}
`;
const GRAV_VERT = /* glsl */`
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;
${GRAV_CAMPO}
void main(){
  vec3 n=normalize(position);float f=0.0;
  for(int i=0;i<NZ;i++){if(uZ[i].w<=0.0)continue;f+=pesoZona(i,n)*ampZona(i);}
  vObj=n;vec3 p=position*(1.0-clamp(f,-1.4,1.0)*0.04);
  vWorldN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(p,1.0);vWorldPos=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const GRAV_FRAG = /* glsl */`
uniform float uVis;varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;
${GRAV_CAMPO}
float reja(float x,float g){float w=max(fwidth(x),1e-5);if(w>0.45)return 0.0;float d=abs(fract(x-0.5)-0.5)/w;return (1.0-smoothstep(g,g+1.1,d))*(1.0-smoothstep(0.2,0.45,w));}
void main(){
  vec3 n=normalize(vObj);vec3 m=n;float pw=0.0,mx=0.0,an=0.0;vec3 tin=vec3(0.0);
  for(int i=0;i<NZ;i++){
    if(uZ[i].w<=0.0)continue;
    float w=pesoZona(i,n);float amp=ampZona(i);
    m+=(n-uZ[i].xyz)*amp*w*0.55;                       // densas: la malla se aprieta hacia el centro; ligeras: se abre
    if(uZX[i].x>1.5){float g=w*1.9*uZX[i].z;vec3 k=uZ[i].xyz;m=m*cos(g)+cross(k,m)*sin(g)+k*dot(k,m)*(1.0-cos(g));}
    tin+=uZC[i].rgb*w;pw+=w;
    float a=acos(clamp(dot(n,uZ[i].xyz),-1.0,1.0))/uZ[i].w;
    float an1=reja(a*4.0+uTime*0.22*sign(amp),0.5)*smoothstep(1.35,0.75,a);
    an=max(an,an1);mx=max(mx,smoothstep(1.4,0.4,a));
  }
  m=normalize(m);
  float lat=asin(clamp(m.y,-1.0,1.0))*(12.0/3.14159265);float lon=atan(m.z,m.x+1e-7)*(12.0/3.14159265);
  float ml=fwidth(lon)>1.0?0.0:reja(lon,0.0)*(1.0-smoothstep(0.93,0.985,abs(m.y)));
  float malla=max(reja(lat,0.0),ml);
  vec3 base=vec3(0.5,0.42,0.95);vec3 col=mix(base,tin/max(pw,1e-3),mx);
  vec3 V=normalize(cameraPosition-vWorldPos);float fr=pow(max(1.0-abs(dot(normalize(vWorldN),V)),0.0),3.0);
  float a=malla*mix(0.2,0.42,mx)+an*0.75+mx*0.07+fr*0.07;
  gl_FragColor=vec4(col*a*1.2*uVis,1.0);
  #include <colorspace_fragment>
}`;
const GRAV_P_VERT = /* glsl */`
attribute vec3 aDir;attribute vec4 aRnd;attribute vec4 aCfg;attribute vec3 aColor;
uniform float uTime;uniform float uPx;uniform float uR0;uniform float uVis;uniform vec3 uLunaL[4];varying vec3 vC;varying float vA;
void main(){
  vec3 e=normalize(cross(aDir,abs(aDir.y)>0.92?vec3(1.0,0.0,0.0):vec3(0.0,1.0,0.0)));vec3 q=cross(aDir,e);
  float cl=aCfg.x;float rad=aCfg.y;float gir=aCfg.z;
  float ro=sqrt(aRnd.y);float az=aRnd.z*6.28318;float h=0.0;float vel=0.06+0.05*aRnd.w;float p=fract(uTime*vel+aRnd.x);float a=1.0;float tam=1.0;
  vec3 pos;
  if(cl<0.5){h=0.42*(1.0-p*p);ro*=mix(1.0,0.55,p);a=smoothstep(0.0,0.2,p)*smoothstep(1.0,0.85,p);tam=0.8+p*0.7;}
  else if(cl<1.5){p=fract(uTime*vel*0.35+aRnd.x);h=0.05+0.3*p+0.03*sin(uTime*0.6+aRnd.w*20.0);az+=0.15*sin(uTime*0.23+aRnd.x*9.0);a=smoothstep(0.0,0.25,p)*smoothstep(1.0,0.6,p)*0.85;}
  else if(cl<2.5){h=0.5*p*p;ro*=mix(0.7,1.05,p);a=smoothstep(0.0,0.12,p)*smoothstep(1.0,0.7,p);}
  else if(cl<3.5){float w=sin(uTime*0.9+aCfg.w);h=(0.05+0.2*aRnd.x)*(1.15+0.85*w);a=0.75;}
  else if(cl<4.5){ro=mix(1.05,0.05,p);az=aRnd.z*6.28318+gir*(p*p*9.0+uTime*0.12);h=0.26*(1.0-p)*(1.0-p)+0.015;a=smoothstep(0.0,0.15,p)*smoothstep(1.0,0.9,p);}
  if(cl<4.5){
    float an=ro*rad;vec3 d=normalize(aDir*cos(an)+(e*cos(az)+q*sin(az))*sin(an));pos=d*(uR0+h);
  }else{
    // corredor: sube en espiral amplia desde la superficie hasta la luna sin atravesar el planeta
    int li=int(aCfg.w+0.5);vec3 M=li==0?uLunaL[0]:li==1?uLunaL[1]:li==2?uLunaL[2]:uLunaL[3];float dm=length(M);vec3 md=M/max(dm,1e-4);
    p=fract(uTime*0.05*gir+aRnd.x);float c=clamp(dot(aDir,md),-0.9999,0.9999);float om=acos(c);float so=max(sin(om),1e-3);float sp=smoothstep(0.0,1.0,p);
    vec3 d=normalize((sin((1.0-sp)*om)*aDir+sin(sp*om)*md)/so+vec3(1e-5));
    vec3 u=normalize(cross(d,vec3(0.21,0.95,0.17)));vec3 v=cross(d,u);float w=(0.012+0.03*aRnd.y)*(0.5+sin(p*3.14159));float g=aRnd.z*6.28318+p*14.0;
    pos=d*mix(uR0,dm,p*(0.55+0.45*p))+(u*cos(g)+v*sin(g))*w;a=smoothstep(0.0,0.06,p)*smoothstep(1.0,0.93,p);tam=0.9;
  }
  vec4 mv=modelViewMatrix*vec4(pos,1.0);
  mxPunto(0.013*tam*uPx*projectionMatrix[1][1]/-mv.z,1.3,9.0);vC=aColor;vA=a*uVis;
  gl_Position=projectionMatrix*mv;
}`;
const GRAV_P_FRAG = 'varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-0.5);float a=smoothstep(0.5,0.0,d)*vA;if(a<0.01)discard;gl_FragColor=vec4(vC*a*1.7,1.0);\n#include <colorspace_fragment>\n}';
const LINEA_FRAG = 'uniform vec3 uColor;uniform float uVis;void main(){gl_FragColor=vec4(uColor*uVis,1.0);\n#include <colorspace_fragment>\n}';
const LINEA_VERT = 'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';

/* ------------------------------------------------------------------ */
/*  Construcción                                                        */
/* ------------------------------------------------------------------ */

// Geometría de una luna: esfera, o patata si es pequeña (deformación suave y determinista)
function geometriaLuna(m, detail) {
  const g = new Esfera(m.radio, Math.max(20, Math.round(detail.seg / 2.6)), Math.max(12, Math.round(detail.seg / 5.2)));
  if (m.irregular) {
    const p = g.attributes.position, [a, b, c] = m.seedOffset, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).divideScalar(m.radio);
      const h = Math.sin(v.x * 2.1 + a) * Math.sin(v.y * 1.9 + b) + 0.6 * Math.sin(v.z * 3.3 + c) * Math.sin(v.x * 2.7 - b) + 0.35 * Math.sin(v.y * 5.1 + a) * Math.sin(v.z * 4.7 + b);
      v.multiplyScalar(m.radio * (1 + m.irregular * h)); v.y *= 1 - m.irregular * 0.7;
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
  }
  return g;
}

/* ------------------------------------------------------------------ */
/*  Geometrías: las de three, número a número, hechas sin listas intermedias */
/* ------------------------------------------------------------------ */
// Las de three guardan cada número en una lista que luego copian; la primera vez que se usan, una esfera de 128×64 para la página más de 10 ms.
const indice = (n, k) => (n > 65535 ? new Uint32Array(k) : new Uint16Array(k));
class Esfera extends THREE.BufferGeometry {
  constructor(r = 1, w = 32, h = 16, p0 = 0, pl = Math.PI * 2, t0 = 0, tl = Math.PI) {
    super(); this.type = 'SphereGeometry'; this.parameters = { radius: r, widthSegments: w, heightSegments: h, phiStart: p0, phiLength: pl, thetaStart: t0, thetaLength: tl };
    w = Math.max(3, Math.floor(w)); h = Math.max(2, Math.floor(h));
    const fin = Math.min(t0 + tl, Math.PI), n = (w + 1) * (h + 1), arriba = t0 > 0, abajo = fin < Math.PI, co = new Float64Array(w + 1), se = new Float64Array(w + 1);
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), T = new Float32Array(n * 2), X = indice(n, 6 * w * h - (arriba ? 0 : 3 * w) - (abajo ? 0 : 3 * w)); let k = 0, q = 0;
    for (let i = 0; i <= w; i++) { const u = p0 + (i / w) * pl; co[i] = -r * Math.cos(u); se[i] = r * Math.sin(u); }
    for (let j = 0; j <= h; j++) {
      const v = j / h, s = Math.sin(t0 + v * tl), y = r * Math.cos(t0 + v * tl), polo = j === 0 && t0 === 0 ? 0.5 / w : j === h && fin === Math.PI ? -0.5 / w : 0;
      for (let i = 0; i <= w; i++, k++) {
        const x = co[i] * s, z = se[i] * s, l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1), a = k * 3;
        P[a] = x; P[a + 1] = y; P[a + 2] = z; N[a] = x * l; N[a + 1] = y * l; N[a + 2] = z * l; T[k * 2] = i / w + polo; T[k * 2 + 1] = 1 - v;
        if (i === w || j === h) continue;
        const b = k, c = k + w + 1; if (j || arriba) { X[q++] = b + 1; X[q++] = b; X[q++] = c + 1; } if (j !== h - 1 || abajo) { X[q++] = b; X[q++] = c; X[q++] = c + 1; }
      }
    }
    this.setIndex(new THREE.BufferAttribute(X, 1)); this.setAttribute('position', new THREE.BufferAttribute(P, 3)); this.setAttribute('normal', new THREE.BufferAttribute(N, 3)); this.setAttribute('uv', new THREE.BufferAttribute(T, 2));
  }
}
class Toro extends THREE.BufferGeometry {
  constructor(r = 1, t = 0.4, m = 12, n = 48, arco = Math.PI * 2) {
    super(); this.type = 'TorusGeometry'; this.parameters = { radius: r, tube: t, radialSegments: m, tubularSegments: n, arc: arco }; m = Math.floor(m); n = Math.floor(n);
    const nv = (m + 1) * (n + 1), P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), T = new Float32Array(nv * 2), X = indice(nv, 6 * m * n), co = new Float64Array(n + 1), se = new Float64Array(n + 1); let k = 0, q = 0;
    for (let i = 0; i <= n; i++) { const u = (i / n) * arco; co[i] = Math.cos(u); se[i] = Math.sin(u); }
    for (let j = 0; j <= m; j++) {
      const v = (j / m) * Math.PI * 2, g = r + t * Math.cos(v), z = t * Math.sin(v);
      for (let i = 0; i <= n; i++, k++) {
        const x = g * co[i], y = g * se[i], nx = x - r * co[i], ny = y - r * se[i], l = 1 / (Math.sqrt(nx * nx + ny * ny + z * z) || 1), a = k * 3;
        P[a] = x; P[a + 1] = y; P[a + 2] = z; N[a] = nx * l; N[a + 1] = ny * l; N[a + 2] = z * l; T[k * 2] = i / n; T[k * 2 + 1] = j / m;
        if (i && j) { const b = k - n - 1; X[q++] = k - 1; X[q++] = b - 1; X[q++] = k; X[q++] = b - 1; X[q++] = b; X[q++] = k; }
      }
    }
    this.setIndex(new THREE.BufferAttribute(X, 1)); this.setAttribute('position', new THREE.BufferAttribute(P, 3)); this.setAttribute('normal', new THREE.BufferAttribute(N, 3)); this.setAttribute('uv', new THREE.BufferAttribute(T, 2));
  }
}
class Corona extends THREE.BufferGeometry {
  constructor(r0 = 0.5, r1 = 1, n = 32, m = 1, t0 = 0, tl = Math.PI * 2) {
    super(); this.type = 'RingGeometry'; this.parameters = { innerRadius: r0, outerRadius: r1, thetaSegments: n, phiSegments: m, thetaStart: t0, thetaLength: tl }; n = Math.max(3, n); m = Math.max(1, m);
    if (n % 1 || m % 1) return new THREE.RingGeometry(r0, r1, n, m, t0, tl);
    const nv = (m + 1) * (n + 1), P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), T = new Float32Array(nv * 2), X = indice(nv, 6 * m * n), paso = (r1 - r0) / m; let k = 0, q = 0, r = r0;
    for (let j = 0; j <= m; j++, r += paso) for (let i = 0; i <= n; i++, k++) {
      const s = t0 + i / n * tl, x = r * Math.cos(s), y = r * Math.sin(s); P[k * 3] = x; P[k * 3 + 1] = y; N[k * 3 + 2] = 1; T[k * 2] = (x / r1 + 1) / 2; T[k * 2 + 1] = (y / r1 + 1) / 2;
      if (i < n && j < m) { const b = k + n + 1; X[q++] = k; X[q++] = b; X[q++] = k + 1; X[q++] = b; X[q++] = b + 1; X[q++] = k + 1; }
    }
    this.setIndex(new THREE.BufferAttribute(X, 1)); this.setAttribute('position', new THREE.BufferAttribute(P, 3)); this.setAttribute('normal', new THREE.BufferAttribute(N, 3)); this.setAttribute('uv', new THREE.BufferAttribute(T, 2));
  }
}
/** El THREE que reciben los tipos: el de siempre, con la esfera, el toro y la corona de aquí. */
export const TRES = Object.freeze({ ...THREE, SphereGeometry: Esfera, TorusGeometry: Toro, RingGeometry: Corona });

/** THREE.IcosahedronGeometry(r, d), número a número y sin uv, por pasos: `yield* ctx.icoesfera(r, d)`. Unas siete veces más rápida (con d = 48 son 860.000 números). */
export function* icoesfera(r, d) {
  const t = (1 + Math.sqrt(5)) / 2, V = [-1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, 0, 0, -1, t, 0, 1, t, 0, -1, -t, 0, 1, -t, t, 0, -1, t, 0, 1, -t, 0, -1, -t, 0, 1];
  const I = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  const n = d + 1, P = new Float32Array(180 * n * n), N = new Float32Array(P.length), fila = [], W = new Float64Array(3 * (n + 1) * (n + 2) / 2); let o = 0;
  for (let i = 0, k = 0; i <= n; i++) { fila.push(k); k += n - i + 1; }
  const pon = (i, j) => {
    const w = (fila[i] + j) * 3; P[o] = W[w]; P[o + 1] = W[w + 1]; P[o + 2] = W[w + 2]; // la normal sale de la posición ya redondeada, como en three
    const X = P[o], Y = P[o + 1], Z = P[o + 2], l = 1 / (Math.sqrt(X * X + Y * Y + Z * Z) || 1);
    N[o] = X * l; N[o + 1] = Y * l; N[o + 2] = Z * l; o += 3;
  };
  for (let c = 0; c < 60; c += 3) {
    if (c && c % 15 === 0 && d > 20) yield 'icoesfera';
    const A = I[c] * 3, B = I[c + 1] * 3, C = I[c + 2] * 3;
    for (let i = 0; i <= n; i++) for (let j = 0, f = n - i, s = i / n; j <= f; j++) {
      let x = V[A] + (V[C] - V[A]) * s, y = V[A + 1] + (V[C + 1] - V[A + 1]) * s, z = V[A + 2] + (V[C + 2] - V[A + 2]) * s;
      if (f) { const q = j / f; x += (V[B] + (V[C] - V[B]) * s - x) * q; y += (V[B + 1] + (V[C + 1] - V[B + 1]) * s - y) * q; z += (V[B + 2] + (V[C + 2] - V[B + 2]) * s - z) * q; }
      const l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1), w = (fila[i] + j) * 3; W[w] = x * l * r; W[w + 1] = y * l * r; W[w + 2] = z * l * r;
    }
    for (let i = 0; i < n; i++) for (let j = 0; j < 2 * (n - i) - 1; j++) { const k = j >> 1, m = j & 1; pon(i, k + 1); pon(i + 1, k + m); if (m) pon(i + 1, k); else pon(i, k); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g;
}

/** computeVertexNormals de una malla con índice, por pasos y con los mismos números: `yield* ctx.normales(geo)`. */
export function* normales(g) {
  const p = g.attributes.position.array, ix = g.index.array, n = new Float32Array(p.length);
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3, bx = p[b], by = p[b + 1], bz = p[b + 2];
    const cx = p[c] - bx, cy = p[c + 1] - by, cz = p[c + 2] - bz, ax = p[a] - bx, ay = p[a + 1] - by, az = p[a + 2] - bz;
    const x = cy * az - cz * ay, y = cz * ax - cx * az, z = cx * ay - cy * ax;
    n[a] += x; n[a + 1] += y; n[a + 2] += z; n[b] += x; n[b + 1] += y; n[b + 2] += z; n[c] += x; n[c + 1] += y; n[c + 2] += z;
    if (i % 45000 === 44997) yield 'normales';
  }
  for (let i = 0; i < n.length; i += 3) { const x = n[i], y = n[i + 1], z = n[i + 2], l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); n[i] = x * l; n[i + 1] = y * l; n[i + 2] = z * l; }
  g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); yield 'normales'; return g;
}

const DETAIL = { alta: { seg: 128, oct: 7, nivel: 'alta' }, media: { seg: 64, oct: 5, nivel: 'media' }, baja: { seg: 32, oct: 3, nivel: 'baja' } };

// Red de seguridad de todos los materiales: un solo píxel infinito o NaN se convierte en una mancha enorme al pasar por el bloom.
// Mira los bits del exponente (a tope = infinito o NaN) en vez de usar isnan: con isnan, Chrome en Windows compila todo el sombreador en modo estricto, un 20 % más
// largo. Un max(color, 0.0) no basta: si Direct3D ve que el color no puede ser negativo, lo quita, y el NaN sale convertido en un punto a tope de brillo.
const SALIDA = /#include <colorspace_fragment>/, GUARDIA = `/*red*/{vec4 q=gl_FragColor;if(any(equal(floatBitsToUint(q)&0x7f800000u,uvec4(0x7f800000u))))q=vec4(0.0);q=vec4(max(q.rgb,0.0),clamp(q.a,0.0,1.0));gl_FragColor=vec4(q.rgb*min(1.0,12.0/max(max(q.r,max(q.g,q.b)),1e-3)),q.a);}/*/red*/
  #include <colorspace_fragment>`;
// Un punto no puede medir menos de un píxel: al alejarse, los de una nube dejan de encoger y su luz se amontona hasta hacer una mancha blanca. Con
// `mxPunto(tamaño, mínimo, máximo)` en vez de `gl_PointSize=`, lo que un punto no puede encoger se le quita de brillo, y la nube vista de lejos brilla lo suyo.
const PUNTO = 'varying float mxTenue;\n', PUNTO_VERT = PUNTO + 'void mxPunto(float s,float m,float M){gl_PointSize=clamp(s,m,M);mxTenue=min(1.0,s*s/(m*m));}\n';
function asegura(m) {
  if (!m?.isShaderMaterial || m.userData.seguro) return m; m.userData.seguro = true; let tenue = '';
  if (m.vertexShader.includes('mxPunto(')) {
    m.vertexShader = PUNTO_VERT + m.vertexShader; m.fragmentShader = PUNTO + m.fragmentShader;
    tenue = `gl_FragColor${m.blending === THREE.AdditiveBlending ? '.rgb' : m.blending === THREE.CustomBlending && m.blendSrc === THREE.OneFactor ? '' : '.a'}*=mxTenue;\n  `; // en las mezclas con alfa ya aplicado, las dos cosas
  }
  m.fragmentShader = m.fragmentShader.replace(SALIDA, tenue + GUARDIA); return m;
}

/**
 * Genera un mundo exótico completo.
 * @param {string|number} seed
 * @param {{radius?:number, detail?:'alta'|'media'|'baja', lightDirection?:THREE.Vector3, moons?:boolean, tipo?:string}} [opts]
 */
export function generatePlanet(seed, opts = {}) { const g = montar(seed, opts); let p; do p = g.next(); while (!p.done); return p.value; }

/**
 * Lo mismo que generatePlanet, repartido en ratos de unos `ms` milisegundos para no parar la imagen: la geometría de algunos mundos (la geoda, los
 * de bloques) lleva entre 50 y 300 ms de cálculo. Resuelve en null si `sigue` devuelve false a medio camino. `respiro` es lo que se espera entre
 * rato y rato (una función que devuelve una promesa): sin prisa, por ejemplo, un requestIdleCallback. Si la promesa da un número, son los ms del rato siguiente.
 */
export async function generatePlanetPorPasos(seed, opts = {}, { ms = 6, sigue = () => true, respiro = () => new Promise((r) => setTimeout(r)) } = {}) {
  const g = montar(seed, opts); let t = performance.now(), rato = ms;
  for (;;) {
    const p = g.next(); if (p.done) return p.value;
    if (performance.now() - t > rato) { const r = await respiro(); if (!sigue()) return null; rato = typeof r === 'number' ? r : ms; t = performance.now(); }
  }
}

/** Los pasos de generatePlanetPorPasos, para quien quiera repartirlos a su manera (`next()` hasta que `done`). */
export const pasosDe = (seed, opts = {}) => montar(seed, opts);

// Cada `yield` es un sitio donde se puede parar a respirar. El `build` de un tipo puede ser una función corriente o, si calcula mucho, una generadora.
function* montar(seed, opts) {
  const { meta, visual } = planetSpec(seed, opts); yield;
  const T = BY_ID[meta.tipo];
  const detail = DETAIL[opts.detail] || DETAIL.alta;
  const radius = opts.radius ?? 1;
  const lightDir = (opts.lightDirection ? opts.lightDirection.clone() : new THREE.Vector3(1, 0.3, 0.3)).normalize();
  const disposables = [];
  const track = (o) => { if (o && o.dispose) disposables.push(o); return asegura(o); };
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
    THREE: TRES, NOISE_GLSL, CERO_GLSL, ruidosGLSL, celdasGLSL, SPHERE_VERT, LIGHT_GLSL, CITY_GLSL, lightDir, lightColor, uTime, uLightDir, uLightColor, detail, track,
    UTIL_GLSL, icoesfera, normales, rng: makeRng(meta.seed, 'build:' + meta.tipo), col, hsl, meta, radius, tilt, group,
  };
  const hecho = T.build(visual, ctx), built = (typeof hecho?.next === 'function' ? yield* hecho : hecho) || {}; yield;
  const root = built.root || new THREE.Group();
  if (built.fixed) tilt.add(built.fixed); // partes que no giran con el día (p. ej. sol interior, tormentas fijas)
  spinner.add(root);
  const mainMesh = built.mesh || root;
  mainMesh.name = mainMesh.name || 'superficie';

  // Atmósfera
  if (visual.atmo) {
    const shell = visual.atmo.shell ?? 1.12;
    const aGeo = track(new Esfera(shell, Math.max(48, detail.seg / 1.4), Math.max(24, detail.seg / 2.8)));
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
      const rGeo = track(new Corona(P.inner, P.outer, 192, 1));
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

  // Civilización orbital (nivel >= 4): constelaciones de satélites, estaciones y, a veces, un anillo habitado
  let habRing = null;
  if (visual.civ >= 4 && !visual.noOrbitalCiv) {
    const crng = makeRng(meta.seed, 'civ');
    const bajo = detail.nivel === 'baja' ? 0.5 : 1;
    const planos = visual.civ === 5 ? 5 : 3, porPlano = Math.round((visual.civ === 5 ? 30 : 20) * bajo), estaciones = visual.civ === 5 ? 7 : 3, naves = Math.round((visual.civ === 5 ? 60 : 22) * bajo);
    const ext = visual.extent ?? 1;
    const orb = [], us = [], vs = [], tam = [];
    const plano = () => { // base ortonormal de un plano orbital inclinado
      const nrm = new THREE.Vector3(...crng.dir()); nrm.y = Math.abs(nrm.y) + 0.35; nrm.normalize();
      const u = new THREE.Vector3(1, 0, 0).cross(nrm).normalize(), v = nrm.clone().cross(u); return [u, v];
    };
    for (let k = 0; k < planos; k++) {
      const [u, v] = plano(), r = ext * crng.range(1.16, 1.42), vel = crng.range(0.05, 0.11) * crng.sign(), f0 = crng() * 6.283;
      for (let i = 0; i < porPlano; i++) { orb.push(f0 + (i / porPlano) * 6.28318, vel, r, 0); us.push(u.x, u.y, u.z); vs.push(v.x, v.y, v.z); tam.push(0.016); }
    }
    for (let k = 0; k < estaciones; k++) {
      const [u, v] = plano(); orb.push(crng() * 6.283, crng.range(0.02, 0.05) * crng.sign(), ext * crng.range(1.2, 1.55), 1); us.push(u.x, u.y, u.z); vs.push(v.x, v.y, v.z); tam.push(crng.range(0.05, 0.085));
    }
    for (let k = 0; k < naves; k++) { // lanzaderas que suben y bajan
      const [u, v] = plano(); orb.push(crng() * 6.283, crng.range(0.12, 0.24) * crng.sign(), ext * crng.range(1.15, 1.5), 2); us.push(u.x, u.y, u.z); vs.push(v.x, v.y, v.z); tam.push(0.011);
    }
    const g = track(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tam.length * 3), 3));
    g.setAttribute('aOrb', new THREE.BufferAttribute(new Float32Array(orb), 4));
    g.setAttribute('aU', new THREE.BufferAttribute(new Float32Array(us), 3));
    g.setAttribute('aV', new THREE.BufferAttribute(new Float32Array(vs), 3));
    g.setAttribute('aTam', new THREE.BufferAttribute(new Float32Array(tam), 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), ext * 1.7);
    const uPx = { value: 400 };
    const m = track(new THREE.ShaderMaterial({ vertexShader: SAT_VERT, fragmentShader: SAT_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime, uPx, uLightDir, uColor: { value: new THREE.Color(visual.civColor) } } }));
    const sats = new THREE.Points(g, m);
    sats.name = 'satelites';
    sats.renderOrder = 5;
    const tamLienzo = new THREE.Vector2();
    sats.onBeforeRender = (r) => { const rt = r.getRenderTarget(); uPx.value = (rt ? rt.height : r.getDrawingBufferSize(tamLienzo).y) * 0.5 * group.scale.x; };
    tilt.add(sats);
    if (crng.chance(visual.civ === 5 ? 0.85 : 0.45)) {
      const rr = (visual.extent ?? 1) * crng.range(1.35, 1.7);
      const hg = track(new Toro(rr, 0.012, 6, 256));
      const hm = track(new THREE.ShaderMaterial({ vertexShader: HABRING_VERT, fragmentShader: HABRING_FRAG, uniforms: { uTime, uLightDir, uLightColor, uColor: { value: new THREE.Color(visual.civColor) } } }));
      habRing = new THREE.Mesh(hg, hm);
      habRing.name = 'anillo-habitado';
      habRing.rotation.x = Math.PI / 2 + crng.range(-0.3, 0.3);
      tilt.add(habRing);
    }
  }

  // Lunas
  const moons = [];
  const uPlaneta = { value: new THREE.Vector4(0, 0, 0, radius) };
  const uBrilloPlaneta = { value: new THREE.Color(visual.atmo ? visual.atmo.color : 0x8f86c8).multiplyScalar(0.8) };
  if (opts.moons !== false) {
    for (const m of visual.moons) {
      yield; const pivot = new THREE.Group();
      pivot.rotation.z = m.inclinacion + visual.tilt * 0.5;
      const orbit = new THREE.Group();
      orbit.rotation.y = m.fase;
      pivot.add(orbit);
      const mGeo = track(geometriaLuna(m, detail));
      const uLuna = {
        uHue: { value: m.hue }, uSeedOffset: { value: new THREE.Vector3(...m.seedOffset) }, uLightDir, uLightColor, uTime,
        uPlaneta, uBrilloPlaneta, uColonia: { value: m.colonia || 0 }, uCivColor: { value: new THREE.Color(visual.civColor) }, uFrec: { value: m.irregular ? 0.7 : 1 },
      };
      const mMat = track(new THREE.ShaderMaterial({ vertexShader: SPHERE_VERT, fragmentShader: MOON_FRAG, uniforms: uLuna, defines: { CLASE: MOON_KIND[m.tipo] ?? 0, ...(m.colonia ? { COLONIA: 1 } : {}) } }));
      const mesh = new THREE.Mesh(mGeo, mMat);
      mesh.name = `luna:${m.nombre}`;
      mesh.userData.luna = m;
      mesh.position.x = m.distancia;
      orbit.add(mesh);
      const luna = { orbit, mesh, pivot, m, speed: (Math.PI * 2) / m.periodo * (m.retro ? -1 : 1), companera: null };
      if (m.anillo && detail.nivel !== 'baja') {
        const A = m.anillo, ag = track(new THREE.RingGeometry(A.inner * m.radio, A.outer * m.radio, 72, 1));
        const am = track(new THREE.ShaderMaterial({
          vertexShader: RING_VERT, fragmentShader: RING_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
          uniforms: {
            uInner: { value: A.inner * m.radio }, uOuter: { value: A.outer * m.radio }, uOpacity: { value: 0.8 }, uColorA: { value: new THREE.Color(hsl(A.hue, 0.35, 0.78)) }, uColorB: { value: new THREE.Color(hsl(A.hue + 0.08, 0.3, 0.45)) },
            uGlow: { value: 0 }, uTime, uFreq: { value: 14 }, uG: { value: [0.1, 0.4, 0.7, 0.2, 0.9, 0.5] }, uLightDir, uLightColor, uCenter: { value: new THREE.Vector3() }, uRadius: { value: radius * m.radio }, uNormalW: { value: new THREE.Vector3(0, 1, 0) },
          },
        }));
        const am3 = new THREE.Mesh(ag, am);
        am3.name = 'anillo-luna'; am3.position.x = m.distancia; am3.rotation.x = -Math.PI / 2 + A.tilt; am3.renderOrder = 2;
        orbit.add(am3); luna.anillo = am3;
      }
      if (m.companera) {
        const cg = track(geometriaLuna({ radio: m.companera.radio, irregular: 0.24, seedOffset: m.seedOffset.map(v => v + 7) }, detail));
        const cm = track(new THREE.ShaderMaterial({ vertexShader: SPHERE_VERT, fragmentShader: MOON_FRAG, uniforms: uLuna, defines: { CLASE: m.tipo === 'helada' ? 0 : 1 } }));
        const cGrupo = new THREE.Group(); cGrupo.position.x = m.distancia; cGrupo.rotation.x = 0.35;
        const cMesh = new THREE.Mesh(cg, cm); cMesh.name = 'luna-de-luna'; cMesh.position.x = m.companera.distancia; cGrupo.add(cMesh); orbit.add(cGrupo);
        luna.companera = { grupo: cGrupo, vel: m.companera.vel };
      }
      group.add(pivot);
      moons.push(luna);
    }
  }

  // Sombras de lunas y anillos sobre el planeta (solo cuerpos esféricos con atmósfera, salvo que el tipo diga otra cosa)
  let sombras = null;
  if (detail.nivel !== 'baja' && (visual.sombras ?? (!!visual.atmo && (visual.extent ?? 1) <= 1.35)) && (moons.length || visual.rings)) {
    const sg = track(new Esfera(visual.radioSombras ?? 1.014, 64, 32));
    const sm = track(new THREE.ShaderMaterial({
      vertexShader: SPHERE_VERT, fragmentShader: SOMBRA_FRAG, transparent: true, depthWrite: false,
      uniforms: {
        uLunas: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) }, uLightDir, uCentro: { value: new THREE.Vector3() }, uRadio: { value: radius },
        uAnillo: { value: new THREE.Vector4(visual.rings?.inner ?? 0, visual.rings?.outer ?? 0, visual.rings?.opacity ?? 0, 0) }, uAnilloN: { value: new THREE.Vector3(0, 1, 0) }, uAnilloFrec: { value: visual.rings?.freq ?? 40 },
      },
    }));
    const sMesh = new THREE.Mesh(sg, sm);
    sMesh.name = 'sombras'; sMesh.renderOrder = 1;
    tilt.add(sMesh);
    // las cuatro lunas que más sombra pueden dar
    sombras = { mat: sm, lunas: moons.slice().sort((a, b) => b.m.radio / b.m.distancia - a.m.radio / a.m.distancia).slice(0, 4) };
  }

  let time = 0;
  let sunPosition = null;
  const tmpC = new THREE.Vector3(), tmpS = new THREE.Vector3(), tmpN = new THREE.Vector3(), tmpQ = new THREE.Quaternion();

  /* ---------- capa de zonas gravitatorias (se construye la primera vez que se enseña) ---------- */
  let capaG = null, gVisible = false, gVis = 0;
  const zonas = meta.zonasGravitatorias || [];
  const extG = visual.extent ?? 1;
  const radioG = visual.radioGravedad ?? (extG <= 1.35 ? Math.max(1.045, Math.min(extG, 1.12) + 0.02) : extG * 0.98);
  function crearCapaGravedad() {
    const nz = Math.max(1, zonas.length), uVis = { value: 0 }, uPx = { value: 400 };
    const gGrupo = new THREE.Group(); gGrupo.name = 'zonas-gravitatorias';
    const amp = { densa: 1, ligera: -0.75, invertida: -1.35, oscilante: 0.8, remolino: 0.55, corredor: -1 };
    const vacio = () => new THREE.Vector4(0, 0, 0, 0);
    const Z = Array.from({ length: nz }, vacio), ZC = Array.from({ length: nz }, vacio), ZX = Array.from({ length: nz }, vacio);
    zonas.forEach((z, i) => {
      const c = new THREE.Color(z.color);
      Z[i].set(...z.dir, z.radioGrados * Math.PI / 180); ZC[i].set(c.r, c.g, c.b, amp[z.clase]);
      ZX[i].set(z.clase === 'oscilante' ? 1 : z.clase === 'remolino' ? 2 : 0, i * 1.7, z.giro || 1, 0);
    });
    const sg = track(new Esfera(radioG + 0.012, Math.max(64, detail.seg), Math.max(32, detail.seg / 2)));
    const sm = track(new THREE.ShaderMaterial({ vertexShader: GRAV_VERT, fragmentShader: GRAV_FRAG, defines: { NZ: nz }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uZ: { value: Z }, uZC: { value: ZC }, uZX: { value: ZX }, uTime, uVis } }));
    const capa = new THREE.Mesh(sg, sm); capa.renderOrder = 6; gGrupo.add(capa);
    // partículas
    const uLunaL = { value: Array.from({ length: 4 }, () => new THREE.Vector3(3, 0, 0)) };
    const corredores = zonas.filter(z => z.clase === 'corredor' && moons[z.luna]).slice(0, 4);
    const por = { alta: 240, media: 150, baja: 70 }[detail.nivel];
    const orden = { densa: 0, ligera: 1, invertida: 2, oscilante: 3, remolino: 4, corredor: 5 };
    const D = [], R = [], C = [], K = [], grng = makeRng(meta.seed, 'gravedad-particulas');
    zonas.forEach((z, i) => {
      const li = corredores.indexOf(z); if (z.clase === 'corredor' && li < 0) return;
      const c = new THREE.Color(z.color), n = z.clase === 'corredor' ? por * 1.6 : por;
      for (let k = 0; k < n; k++) {
        D.push(...z.dir); R.push(grng(), grng(), grng(), grng());
        C.push(orden[z.clase], z.radioGrados * Math.PI / 180, z.clase === 'corredor' ? (k % 5 === 0 ? -1 : 1) : (z.giro || 1), z.clase === 'corredor' ? li : i * 1.7); K.push(c.r, c.g, c.b);
      }
    });
    if (D.length) {
      const g = track(new THREE.BufferGeometry()), N = D.length / 3;
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      g.setAttribute('aDir', new THREE.BufferAttribute(new Float32Array(D), 3)); g.setAttribute('aRnd', new THREE.BufferAttribute(new Float32Array(R), 4));
      g.setAttribute('aCfg', new THREE.BufferAttribute(new Float32Array(C), 4)); g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(K), 3));
      const m = track(new THREE.ShaderMaterial({ vertexShader: GRAV_P_VERT, fragmentShader: GRAV_P_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime, uPx, uR0: { value: Math.min(radioG, 1.05) }, uVis, uLunaL } }));
      const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 7;
      const tam = new THREE.Vector2();
      pts.onBeforeRender = (r) => { const rt = r.getRenderTarget(); uPx.value = (rt ? rt.height : r.getDrawingBufferSize(tam).y) * 0.5 * group.scale.x; };
      gGrupo.add(pts);
    }
    spinner.add(gGrupo);
    // órbitas de las lunas
    const lineas = [];
    const lm = track(new THREE.ShaderMaterial({ vertexShader: LINEA_VERT, fragmentShader: LINEA_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uColor: { value: new THREE.Color(0x8f7fe0).multiplyScalar(0.42) }, uVis } }));
    for (const L of moons) {
      const g = track(new THREE.BufferGeometry()), n = 160, a = new Float32Array(n * 3);
      for (let k = 0; k < n; k++) { const t = k / n * Math.PI * 2; a.set([Math.cos(t) * L.m.distancia, 0, Math.sin(t) * L.m.distancia], k * 3); }
      g.setAttribute('position', new THREE.BufferAttribute(a, 3));
      const l = new THREE.LineLoop(g, lm); l.name = 'orbita'; L.pivot.add(l); lineas.push(l);
    }
    return { grupo: gGrupo, uVis, uLunaL, corredores, lineas };
  }
  const gravedad = {
    zonas,
    get visible() { return gVisible; },
    /** Hace la capa sin enseñarla, para poder compilarla antes. */
    preparar() { if (!capaG) { capaG = crearCapaGravedad(); capaG.grupo.visible = false; for (const l of capaG.lineas) l.visible = false; } },
    /** Enseña u oculta la capa (aparece y se va con un fundido). */
    mostrar(v = true) { gVisible = !!v; if (gVisible && !capaG) capaG = crearCapaGravedad(); return gVisible; },
    /** Posición en mundo del centro de la zona i, un poco por encima del suelo (para etiquetas). */
    posicion(i, destino = new THREE.Vector3(), altura = 0.06) {
      const z = zonas[i]; if (!z) return null;
      return spinner.localToWorld(destino.set(...z.dir).multiplyScalar(radioG + altura));
    },
    en: (dirLocal, t = uTime.value) => gravedadEn(meta, dirLocal, t),
  };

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
    group.getWorldScale(tmpS);
    uPlaneta.value.set(tmpC.x, tmpC.y, tmpC.z, tmpS.x);
    for (const m of moons) {
      m.orbit.rotation.y += m.speed * dt; m.mesh.rotation.y += dt * 0.05;
      if (m.companera) m.companera.grupo.rotation.y += m.companera.vel * dt;
      if (m.anillo) {
        const u = m.anillo.material.uniforms;
        m.anillo.getWorldPosition(u.uCenter.value); m.anillo.getWorldQuaternion(tmpQ); u.uNormalW.value.set(0, 0, 1).applyQuaternion(tmpQ); u.uRadius.value = tmpS.x * m.m.radio;
      }
    }
    if (sombras) {
      const u = sombras.mat.uniforms;
      sombras.lunas.forEach((m, i) => { m.mesh.getWorldPosition(tmpN); u.uLunas.value[i].set(tmpN.x, tmpN.y, tmpN.z, m.m.radio * tmpS.x); });
      u.uCentro.value.copy(tmpC); u.uRadio.value = tmpS.x;
      if (ringMeshes.length) { ringMeshes[0].getWorldQuaternion(tmpQ); u.uAnilloN.value.set(0, 0, 1).applyQuaternion(tmpQ); }
    }
    if (capaG) {
      gVis += ((gVisible ? 1 : 0) - gVis) * Math.min(1, dt * 3.5);
      const v = gVis > 0.004;
      capaG.grupo.visible = v; for (const l of capaG.lineas) l.visible = v;
      if (v) {
        capaG.uVis.value = gVis;
        capaG.corredores.forEach((z, i) => { moons[z.luna].mesh.getWorldPosition(tmpN); capaG.uLunaL.value[i].copy(spinner.worldToLocal(tmpN)); });
      }
    }
    if (ringMats.length) {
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
  group.traverse(o => [].concat(o.material || []).forEach(asegura)); // los que no pasaron por track

  function dispose() {
    group.removeFromParent();
    if (built.dispose) built.dispose();
    for (const d of disposables) d.dispose();
    disposables.length = 0;
  }

  return {
    group, mesh: mainMesh, meta, visual, uniforms: mainMesh.material?.uniforms ?? {}, gravedad, moons: moons.map(m => m.mesh),
    update, setLightDirection, setSunPosition, setLightColor, dispose, lightDirection: lightDir, lightColor,
  };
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
    planetSpec,
    // en un sistema se ven muchos planetas a la vez y casi todos pequeños: el nivel medio usa las mallas ligeras
    generatePlanet: (seed, opts = {}) => generatePlanet(seed, { ...opts, detail: opts.detail === 'alta' ? 'alta' : 'baja' }),
    pasosDe: (seed, opts = {}) => montar(seed, { ...opts, detail: opts.detail === 'alta' ? 'alta' : 'baja' }),   // el mismo mundo, a trozos
  };
}
export const REGISTRO_EXOTICOS = registroExoticos(54);

/** Atajo: registrarEn(registerPlanetTypes) o registrarEn(registerPlanetTypes, { pesoTotal: 40 }). */
export function registrarEn(registerPlanetTypes, { pesoTotal = 54 } = {}) {
  return registerPlanetTypes(registroExoticos(pesoTotal));
}

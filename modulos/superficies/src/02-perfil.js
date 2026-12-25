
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

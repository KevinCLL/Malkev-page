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


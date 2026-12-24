// Mundo geoda · equipo A (mineral)
// Un pedrusco por fuera, una lámpara por dentro. Cinco maneras de enseñar el interior:
//   · Cañones: red de cañones de verdad (malla refinada donde hace falta) con el fondo forrado de cristales que brillan.
//   · Bocas: burbujas de geoda reventadas, cuencos llenos de cristal.
//   · Partido / Gajo: el planeta cortado por uno o dos planos: tapa pulida con bandas de ágata y cavidad de cristales.
//   · Abierto en dos: las dos mitades gemelas, una al lado de la otra, como las geodas de las ferias de minerales.
// Todo se ilumina en el espacio del cuerpo (vLo = luz, vCo = cámara), así que sirve también para la mitad espejada.

const CRISTALES = {
  amatista: { nombre: 'Amatista', peso: 3.0, h: 0.768, hs: 0.018, s: 0.62, l: [0.17, 0.44, 0.84], glow: [0.775, 0.95, 0.66],
    bandas: [0xeae2f2, 0xb7a6d0, 0x8a76b4, 0xf7f2fb, 0x5b4688, 0xd8cbbd, 0xa98f9c, 0x3c2c66], roca: [0x3d3530, 0x7a6c60, 0xb39f8a, 0x8a5c48], dura: 'basalto' },
  agata: { nombre: 'Ágata azul', peso: 2.4, h: 0.585, hs: 0.015, s: 0.55, l: [0.2, 0.52, 0.9], glow: [0.55, 0.95, 0.64],
    bandas: [0xeaf4fb, 0x96c2e6, 0x4f8cc6, 0x25579c, 0xcfe2f2, 0x163668, 0xf7fbff, 0x6fa9d8], roca: [0x4a3a2f, 0x94785f, 0xcdb18e, 0xa8623e], dura: 'arenisca' },
  citrino: { nombre: 'Citrino', peso: 2.0, h: 0.095, hs: 0.012, s: 0.88, l: [0.2, 0.5, 0.84], glow: [0.09, 1.0, 0.58],
    bandas: [0xfbecd0, 0xf0b85e, 0xd9802c, 0xa84f1c, 0xfff6e4, 0x6a2c14, 0xe8a040, 0xc9b49a], roca: [0x33292c, 0x64504f, 0x9a8078, 0x54405e], dura: 'riolita' },
  celestina: { nombre: 'Celestina', peso: 1.6, h: 0.56, hs: 0.02, s: 0.5, l: [0.32, 0.68, 0.94], glow: [0.53, 0.85, 0.74],
    bandas: [0xfafcff, 0xcfe0ea, 0xa8c4d4, 0xe9dfce, 0xd8c6a8, 0xf4efe6, 0x8fb4c8, 0xb9a88c], roca: [0x7a6e5c, 0xb8aa90, 0xe2d8c2, 0xae8a64], dura: 'caliza' },
  malaquita: { nombre: 'Malaquita', peso: 2.0, h: 0.44, hs: 0.015, s: 0.8, l: [0.12, 0.34, 0.74], glow: [0.44, 0.95, 0.52], ojos: 1,
    bandas: [0x0a4a36, 0x138058, 0x33b483, 0x86e4b6, 0x06302a, 0x1f9a6c, 0x0f6248, 0x5accA0], roca: [0x3a2a22, 0x82583a, 0xb98656, 0x4a9a80], dura: 'cobre viejo' },
  rodocrosita: { nombre: 'Rodocrosita', peso: 1.5, h: 0.945, hs: 0.015, s: 0.7, l: [0.24, 0.56, 0.88], glow: [0.93, 0.95, 0.66], ojos: 0.45,
    bandas: [0xfbe6e6, 0xf0a3ae, 0xd9607c, 0xfdf4f2, 0xb0365c, 0xf6c9c4, 0x7c1f44, 0xe88096], roca: [0x393142, 0x6e617a, 0xa698b2, 0x8a5474], dura: 'gneis' },
  medianoche: { nombre: 'Medianoche', peso: 1.4, h: 0.7, hs: 0.025, s: 0.66, l: [0.14, 0.42, 0.86], glow: [0.72, 1.0, 0.7],
    bandas: [0x17113c, 0x2c2470, 0x5646b4, 0x0d0a24, 0xe2b65c, 0x8672dc, 0x1f1a52, 0xc8b8f6], roca: [0x262333, 0x4d4766, 0x857d9c, 0x9c7c40], dura: 'pizarra negra' },
};
const MODOS = {
  canones: { nombre: 'Cañones', peso: 30 },
  bocas: { nombre: 'Bocas', peso: 16 },
  partido: { nombre: 'Partido', peso: 26 },
  gajo: { nombre: 'Gajo', peso: 13 },
  libro: { nombre: 'Abierto en dos', peso: 15 },
};

const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const paso = (a, b, x) => { const t = lim((x - a) / (b - a)); return t * t * (3 - 2 * t); };
// azar propio a partir de un número: cada parte del mundo tira de su hilo y no cambia con el nivel de detalle
const azar = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

function hacerRuido(r) { // ruido de gradiente 3D (−1..1)
  const p = new Uint8Array(512), q = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = q[i]; q[i] = q[j]; q[j] = t; }
  for (let i = 0; i < 512; i++) p[i] = q[i & 255];
  const g = (h, x, y, z) => { h &= 15; const a = h < 8 ? x : y, b = h < 4 ? y : (h === 12 || h === 14) ? x : z; return ((h & 1) ? -a : a) + ((h & 2) ? -b : b); };
  return (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z;
    const a = X & 255, b = Y & 255, c = Z & 255;
    const u = x * x * x * (x * (x * 6 - 15) + 10), v = y * y * y * (y * (y * 6 - 15) + 10), w = z * z * z * (z * (z * 6 - 15) + 10);
    const A = p[a] + b, B = p[a + 1] + b, AA = p[A] + c, AB = p[A + 1] + c, BA = p[B] + c, BB = p[B + 1] + c;
    const L = (s, m, n) => m + s * (n - m);
    return L(w, L(v, L(u, g(p[AA], x, y, z), g(p[BA], x - 1, y, z)), L(u, g(p[AB], x, y - 1, z), g(p[BB], x - 1, y - 1, z))),
      L(v, L(u, g(p[AA + 1], x, y, z - 1), g(p[BA + 1], x - 1, y, z - 1)), L(u, g(p[AB + 1], x, y - 1, z - 1), g(p[BB + 1], x - 1, y - 1, z - 1))));
  };
}
const fib = (i, n) => { const y = 1 - 2 * (i + 0.5) / n, a = i * 2.399963229728653, s = Math.sqrt(1 - y * y); return [Math.cos(a) * s, y, Math.sin(a) * s]; };

export default {
  id: 'geoda',
  nombre: 'Mundo geoda',
  familia: 'mineral',
  zonas: ['habitable', 'exterior'],
  peso: 8,
  descripcionCorta: 'Un pedrusco por fuera; por dentro, una catedral de cristal con la luz encendida.',
  epitetos: ['Entreabierto', 'el Tímido', 'de Ágata', 'Doble Fondo', 'el Cofre', 'Rendija', 'Cáscara', 'el Guardado'],
  radioKm: [2200, 8200],
  lunas: [0, 3],
  lunaPesos: { cristal: 5, rocosa: 5, helada: 1 },
  civilizacion: [36, 20, 18, 14, 8, 4],

  spec(rng, base) {
    const hsl = base.hsl;
    const cid = rng.weighted(Object.entries(CRISTALES).map(([k, c]) => [k, c.peso]));
    const K = CRISTALES[cid];
    const modo = rng.weighted(Object.entries(MODOS).map(([k, m]) => [k, m.peso]));
    const cortado = modo === 'partido' || modo === 'gajo' || modo === 'libro';
    const h = K.h + rng.range(-K.hs, K.hs), s = K.s * rng.range(0.9, 1.1);
    const pal = {
      c0: hsl(h + 0.012, s, K.l[0]), c1: hsl(h, s, K.l[1]), c2: hsl(h - 0.008, Math.min(1, s * 1.1), K.l[2]),
      glow: hsl(K.glow[0] + rng.range(-0.012, 0.012), K.glow[1], K.glow[2]),
      roca: K.roca,
    };
    // bandas de ágata de la corteza a la cavidad: [color, ancho relativo, translucidez]
    const bandas = [[K.roca[0], 0.018, 0], [K.roca[3], 0.02, 0.05], [K.bandas[0], 0.012, 0.3]];
    let ant = -1, tot = 0.05;
    const ritmo = rng.range(0.6, 1.5); // piedras de rayas finas o de bandas anchas
    while (tot < 0.96 && bandas.length < 46) {
      let i; do { i = rng.int(0, K.bandas.length - 1); } while (i === ant);
      ant = i;
      const w = (rng.chance(0.42) ? rng.range(0.005, 0.014) : rng.range(0.016, 0.075)) * ritmo;
      bandas.push([K.bandas[i], +w.toFixed(4), +rng.range(0.15, 0.9).toFixed(2)]);
      tot += w;
    }
    const radioKm = Math.round(rng.range(2200, 8200) / 10) * 10;
    const ancho = rng.range(0.062, 0.115), hondo = rng.range(0.11, 0.18);
    const rc = modo === 'libro' ? rng.range(0.4, 0.56) : rng.range(0.4, 0.54);
    const cristalMax = rng.range(0.3, 0.55);
    const civ = rng.weighted([[0, 36], [1, 20], [2, 18], [3, 14], [4, 8], [5, 4]]);
    const calido = cid === 'citrino';
    const civColor = calido ? hsl(0.53, 0.9, 0.72) : cid === 'medianoche' ? hsl(0.115, 1, 0.64) : hsl(rng.range(0.09, 0.125), 1, 0.62);
    const nPlacas = rng.int(14, 34);
    const nBocas = modo === 'bocas' ? rng.int(9, 22) : modo === 'canones' ? rng.int(0, 2) : 0;

    const mod = MODOS[modo];
    const nombreC = K.nombre.toLowerCase();
    const hondoKm = modo === 'canones' ? hondo * radioKm : cortado ? rc * radioKm * 2 : hondo * 1.7 * radioKm;
    const rocas = ['cristales gigantes de ' + nombreC, 'columnas de cuarzo', rng.pick(['arcos de roca hueca', 'bloques de ' + K.dura, 'agujas en drusa'])];
    if (civ >= 2) rocas.push(cortado ? 'torres colgadas del borde de la cavidad' : 'puentes y torres sobre los cañones');
    if (civ === 1) rocas.push('ruinas de escaleras talladas');
    const fauna = rng.chance(0.5) ? [rng.pick(['reptantes de caparazón rugoso', 'pastadores de musgo mineral']), rng.pick(['voladores que cuelgan boca abajo', 'bandadas de polillas de cuarzo'])] : ['ninguna'];

    return {
      meta: {
        temperatura: Math.round(rng.range(-70, 24)),
        gravedad: +rng.range(0.35, 0.95).toFixed(2),
        duracionDia: +rng.range(14, 74).toFixed(1),
        habitabilidad: Math.round(rng.range(6, 34)),
        radioKm, civilizacion: civ,
        atmosfera: cortado ? rng.pick(['casi ninguna; dentro de la cavidad queda un aire quieto que huele a lluvia guardada', 'una gasa fina que se remansa en la cavidad']) : rng.pick(['fina y seca, con polvo de cuarzo en suspensión', 'de argón tranquilo; en los cañones se vuelve densa y luminosa', 'tenue, con olor a piedra recién partida']),
        descripcion: [
          'De lejos parece un pedrusco cualquiera, de los que uno aparta con el pie. Y entonces {nombre} gira un poco y enseña lo que guarda dentro.',
          cortado ? 'Alguien, o algo, lo cortó con un pulso perfecto. La cara pulida tiene tantos anillos que el ordenador de a bordo lleva dos días contándolos y pide que nadie le hable.'
            : 'Por sus grietas asoma una luz de ' + nombreC + ', como la rendija de la puerta de un cuarto donde alguien se ha quedado leyendo hasta tarde.',
          'Cada banda de piedra de {nombre} es una época: las finas fueron años tranquilos; las anchas, siglos en los que no pasó nada y se agradeció.',
          'El interior está forrado de cristales de ' + nombreC + ' del tamaño de cordilleras. El eco de un estornudo tarda diez minutos en marcharse.',
          'Es un mundo tímido: feo por fuera a propósito, para que solo se queden los curiosos.',
          'Desde {lugar} se ve la luz subir por las paredes de roca y teñir las nubes bajas, como si el planeta tuviera una lamparita de noche.',
          'Los geólogos lo llaman «el cofre». Sputnik, a juzgar por cómo lo mira, lo llama «caja», que es un elogio mayor.',
        ],
        lugares: cortado
          ? ['el Borde Pulido', 'la Cavidad Mayor', 'la Banda Blanca', 'el Jardín de Puntas', 'la Cornisa de Ágata', 'el Balcón del Corte', 'los Anillos Viejos']
          : ['el Cañón de la Rendija', 'la Boca Grande', 'el Desfiladero Encendido', 'el Fondo de Cuarzo', 'el Mirador de la Grieta', 'la Meseta Sorda', 'el Paso de las Agujas'],
        leyendas: [
          'Dicen que en {lugar} hay un cristal hueco con otra geoda dentro, y dentro otra, y que la más pequeña cabe en la mano y pesa lo mismo que la primera.',
          'Un coleccionista de juegos de mesa quiso llevarse una rodaja de {lugar} para usarla de tablero. Todavía está allí, escribiendo el reglamento.',
          'Se cuenta que las bandas de {lugar} se pueden leer como un disco, y que la canción dura once mil años y tiene un estribillo muy pegadizo.',
          'En {lugar} hay una inscripción antiquísima. Tras décadas de estudio se ha traducido: «frágil, este lado hacia arriba».',
          'Los mineros viejos aseguran que los cristales crecen más deprisa si se les cuenta el final de una buena película.',
        ],
        civFrases: cortado ? [
          'Han tallado sus calles siguiendo las bandas de ágata: vivir en la banda azul o en la blanca es casi una cuestión de carácter.',
          'Sus ciudades cuelgan del borde del corte, con balcones a la cavidad y una cola eterna para el ascensor panorámico.',
          'Cruzan la cavidad en teleféricos de cuerda y luz, despacio, porque la gracia está en el paisaje.',
          'La biblioteca central ocupa un solo cristal. Los libros se leen al trasluz.',
          'Pulen el borde del planeta por turnos, un milímetro al año, silbando la misma canción que sus bisabuelos.',
        ] : [
          'Viven en el fondo de los cañones, donde siempre es de noche y nunca está oscuro.',
          'Sus puentes cruzan de borde a borde sobre la luz; por costumbre, a mitad de camino hay un banco y alguien jugando a las cartas.',
          'Encienden faroles en los bordes solo por cortesía, para que los que miran desde la órbita sepan que hay gente.',
          'Se orientan por el color: cada desfiladero brilla de un tono distinto y todos los niños saben volver a casa por el suyo.',
          'Celebran la fiesta de la Rendija, en la que cada familia abre una geoda pequeña y pide que por dentro se parezca al planeta.',
        ],
        extras: {
          'Variante': `${K.nombre} · ${mod.nombre}`,
          [cortado ? 'Diámetro de la cavidad' : 'Profundidad máxima']: `${fmt(hondoKm / 10) * 1 ? fmt(Math.round(hondoKm / 10) * 10) : fmt(hondoKm)} km`,
          'Bandas de ágata': `${fmt(bandas.length * rng.int(90, 240))} contadas (el recuento sigue)`,
          'Cáscara': K.dura,
        },
        superficie: {
          caminable: true, plataforma: null,
          suelo: cortado ? 'ágata pulida' : 'roca y cristal',
          paleta: [pal.c0, pal.c1, K.roca[1], K.roca[2], pal.c2],
          rugosidad: +rng.range(0.5, 0.8).toFixed(2),
          relieve: +rng.range(0.55, 0.9).toFixed(2),
          biomas: cortado ? ['llanura de ágata pulida', 'cavidad de cristales', 'borde del corte', 'meseta de cáscara'] : ['cañón de cristal', 'meseta de roca mate', 'boca de geoda', 'desfiladero luminoso'],
          liquido: rng.chance(0.25) ? { tipo: 'agua mineral luminosa', color: pal.c1, nivel: 0.12 } : null,
          cielo: { dia: hsl(h, 0.22, 0.42), horizonte: hsl(h, 0.4, 0.68), noche: hsl(h + 0.02, 0.5, 0.05), estrellasDeDia: cortado },
          niebla: { color: hsl(h, 0.35, 0.6), densidad: +rng.range(0.1, 0.3).toFixed(2) },
          luzAmbiente: hsl(h, 0.35, 0.28),
          emisivo: { color: pal.glow, intensidad: 0.8 },
          flora: rng.chance(0.5) ? ['cristales que crecen como arbustos', 'liquenes de sombra'] : ['cristales que crecen como arbustos'],
          rocas, particulas: ['chispas de cuarzo', 'polvo mineral'],
          clima: [rng.pick(['niebla luminosa en los cañones', 'viento que silba en las cavidades', 'calima de polvo de cuarzo'])],
          sonido: ['eco larguísimo', rng.pick(['goteo lento sobre cristal', 'campanillas muy lejanas'])],
          fauna, vida: fauna[0] === 'ninguna' ? 0 : +rng.range(0.08, 0.28).toFixed(2),
        },
      },
      visual: {
        cristal: cid, modo, pal, bandas,
        ojos: K.ojos || 0,
        ancho, hondo, nPlacas, nBocas,
        rc, cristalMax,
        corteD: modo === 'partido' ? rng.range(0.08, 0.34) : modo === 'gajo' ? rng.range(-0.06, 0.1) : rng.range(0.0, 0.07),
        gajoAng: rng.range(1.85, 2.5),
        cavOff: [rng.range(-0.13, 0.13), rng.range(-0.11, 0.11), rng.range(-0.1, 0.05)],
        corazon: cortado && rng.chance(0.62),
        semilla: rng.int(1, 2000000000),
        seedOff: [rng.range(-30, 30), rng.range(-30, 30), rng.range(-30, 30)],
        civColor,
        atmo: cortado ? null : { color: hsl(K.glow[0], 0.55, 0.62), strength: 0.42, shell: 1.09 },
        rings: modo === 'libro' ? false : cortado ? 0.1 : 0.16,
        ringHue: h,
        extent: modo === 'libro' ? 1.36 : 1,
        ...(modo === 'libro' ? { radioGravedad: 1.5 } : {}),
        radioSombras: 1.022,
        spin: cortado ? 0 : rng.range(0.03, 0.06),
        tilt: cortado ? rng.range(-0.22, 0.22) : rng.range(-0.4, 0.4),
      },
    };
  },

  *build(v, ctx) { // los yield reparten la construcción en trozos cortos (generatePlanetPorPasos)
    const { THREE, track } = ctx;
    const nivel = ctx.detail.nivel, alta = nivel === 'alta', baja = nivel === 'baja';
    const C = (h) => new THREE.Color(h);
    const cortado = v.modo === 'partido' || v.modo === 'gajo' || v.modo === 'libro';
    const P = v.pal, civ = v.civ | 0;

    /* ================= forma: red de cañones, bocas y cavidad (CPU) ================= */
    const rRed = azar(v.semilla), n3 = hacerRuido(azar(v.semilla + 7));
    const N = cortado ? Math.min(20, v.nPlacas) : v.nPlacas;
    const S = new Float64Array(N * 3);
    for (let i = 0; i < N; i++) {
      const f = fib(i, N), j = 1.15 / Math.sqrt(N);
      const x = f[0] + (rRed() - 0.5) * 2 * j, y = f[1] + (rRed() - 0.5) * 2 * j, z = f[2] + (rRed() - 0.5) * 2 * j, l = Math.hypot(x, y, z);
      S[i * 3] = x / l; S[i * 3 + 1] = y / l; S[i * 3 + 2] = z / l;
    }
    const DIS = new Float64Array(N * N), ANC = new Float64Array(N * N);
    const pCerrado = v.modo === 'canones' ? 0.2 : v.modo === 'bocas' ? 0.88 : 0.72;
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      const d = Math.hypot(S[i * 3] - S[j * 3], S[i * 3 + 1] - S[j * 3 + 1], S[i * 3 + 2] - S[j * 3 + 2]);
      const w = rRed() < pCerrado ? 0 : v.ancho * (0.5 + 0.95 * Math.pow(rRed(), 1.4)) * (v.modo === 'canones' ? 1 : 0.7);
      DIS[i * N + j] = DIS[j * N + i] = d; ANC[i * N + j] = ANC[j * N + i] = w;
    }
    const bocas = [], aBoca = rRed() * 6.28318;
    for (let i = 0, g = 0; i < v.nBocas && g < 400; g++) {
      // tres grandes repartidas en longitud (siempre se ve alguna) y el resto donde quepan
      const gr = v.modo === 'bocas' && i < 3, u = gr ? (rRed() - 0.5) * 1.1 : rRed() * 2 - 1, a = gr ? (i + 0.3 * rRed()) * 2.0944 + aBoca : rRed() * 6.28318, s = Math.sqrt(1 - u * u);
      const c = [s * Math.cos(a), u, s * Math.sin(a)], r = gr ? 0.34 + rRed() * 0.17 : 0.09 + 0.22 * Math.pow(rRed(), 1.5);
      const l = Math.hypot(...c); c[0] /= l; c[1] /= l; c[2] /= l;
      if (bocas.some(b => Math.hypot(b.c[0] - c[0], b.c[1] - c[1], b.c[2] - c[2]) < (b.r + r) * 1.02)) continue;
      bocas.push({ c, r, D: r * (0.62 + rRed() * 0.2) }); i++;
    }
    const crateres = Array.from({ length: 16 }, () => { const u = rRed() * 2 - 1, a = rRed() * 6.28318, s = Math.sqrt(1 - u * u); return { c: [s * Math.cos(a), u, s * Math.sin(a)], r: 0.05 + 0.13 * rRed() * rRed() }; });

    // campo(x,y,z): deja en o el radio y los datos del cañón o boca que manda en esa dirección
    const o = { r: 1, d: 0, e: 9, W: 1, gx: 0, gy: 0, gz: 0 };
    const campo = (x, y, z) => {
      const px = x + 0.1 * n3(x * 2.1 + 3.1, y * 2.1, z * 2.1) + 0.034 * n3(x * 5.7, y * 5.7 + 9.2, z * 5.7);
      const py = y + 0.1 * n3(x * 2.1, y * 2.1 + 7.7, z * 2.1) + 0.034 * n3(x * 5.7 + 4.4, y * 5.7, z * 5.7);
      const pz = z + 0.1 * n3(x * 2.1, y * 2.1, z * 2.1 + 5.3) + 0.034 * n3(x * 5.7, y * 5.7, z * 5.7 + 2.6);
      const mella = 0.0085 * n3(x * 15, y * 15, z * 15) + 0.0045 * n3(x * 34, y * 34, z * 34);
      let ia = 0, da = -9;
      for (let i = 0; i < N; i++) { const t = px * S[i * 3] + py * S[i * 3 + 1] + pz * S[i * 3 + 2]; if (t > da) { da = t; ia = i; } }
      const kw = 0.86 + 0.5 * n3(x * 3.1 + 11, y * 3.1, z * 3.1);
      let xx = 9, e = 9, W = 1, ib = -1;
      for (let j = 0; j < N; j++) {
        const w0 = ANC[ia * N + j]; if (j === ia || w0 === 0) continue;
        const w = w0 * Math.max(0.35, kw), q = (da - (px * S[j * 3] + py * S[j * 3 + 1] + pz * S[j * 3 + 2])) / DIS[ia * N + j] + mella, k = Math.max(q, 0) / w;
        if (k < xx) { xx = k; e = Math.max(q, 0); W = w; ib = j; }
      }
      let d = 0, gx = 0, gy = 0, gz = 0;
      if (ib >= 0) {
        d = v.hondo * lim(W / v.ancho * 1.15, 0.45, 1.15) * (1 - paso(0.5, 1, xx));
        gx = S[ia * 3] - S[ib * 3]; gy = S[ia * 3 + 1] - S[ib * 3 + 1]; gz = S[ia * 3 + 2] - S[ib * 3 + 2];
      }
      for (const b of bocas) {
        const bx = px - b.c[0], by = py - b.c[1], bz = pz - b.c[2], l = Math.hypot(bx, by, bz) + mella * 1.6, k = l / b.r;
        if (k < 1.5) {
          const db = k < 1 ? b.D * Math.pow(1 - k * k, 0.62) : 0;
          if (db > d || (d === 0 && k < xx)) { d = db; xx = k; e = l; W = b.r; gx = bx; gy = by; gz = bz; }
        }
      }
      // relieve de la meseta: suave, con cráteres viejos y un labio en el borde
      const m = paso(1.02, 0.8, xx);
      let h = 0;
      if (m < 1) {
        h = 0.012 * n3(x * 2.6 + 20, y * 2.6, z * 2.6) + 0.008 * n3(x * 6.3, y * 6.3 + 20, z * 6.3) + 0.004 * n3(x * 14, y * 14, z * 14 + 20) + 0.007 * Math.exp(-Math.pow((xx - 1.12) / 0.16, 2));
        for (const c of crateres) {
          const k = Math.hypot(x - c.c[0], y - c.c[1], z - c.c[2]) / c.r;
          if (k < 1.6) h += k < 1 ? 0.1 * c.r * (k * k - 1) + 0.04 * c.r : 0.04 * c.r * (1 - paso(1, 1.6, k));
        }
      }
      const t = gx * x + gy * y + gz * z; gx -= t * x; gy -= t * y; gz -= t * z; const l = Math.hypot(gx, gy, gz) || 1;
      o.r = 1 + h * (1 - m) - d; o.d = d; o.e = e; o.W = W; o.gx = gx / l; o.gy = gy / l; o.gz = gz / l;
      return o;
    };

    // cavidad: poliedro de esquinas suaves (como las ágatas «de fortificación»); la misma fórmula está en el shader
    const rCav = azar(v.semilla + 31), NCAV = 10, CAV = [];
    for (let i = 0; i < NCAV; i++) {
      const f = fib(i, NCAV), j = 0.42, x = f[0] + (rCav() - 0.5) * j, y = f[1] + (rCav() - 0.5) * j, z = f[2] + (rCav() - 0.5) * j, l = Math.hypot(x, y, z);
      CAV.push([x / l, y / l, z / l, 1 / (0.82 + 0.36 * rCav())]);
    }
    const rc = v.rc;
    const cav = (x, y, z) => { let s = 0; for (const c of CAV) { let q = (x * c[0] + y * c[1] + z * c[2]) * c[3]; if (q > 0) { q *= q; q *= q; q *= q; s += q; } } return Math.pow(s, -0.125) * rc; };

    // planos del corte: (n, d); la parte que falta es donde los dos dan positivo
    let p1 = [0, 0, 1, 9], p2 = p1;
    if (v.modo === 'partido' || v.modo === 'libro') { p1 = p2 = [0, 0, 1, v.corteD]; }
    else if (v.modo === 'gajo') { const a = v.gajoAng / 2, s = Math.sin(a), c = Math.cos(a); p1 = [-c, 0, s, v.corteD * s]; p2 = [c, 0, s, v.corteD * s]; }
    const fCorte = (x, y, z) => Math.min(p1[0] * x + p1[1] * y + p1[2] * z - p1[3], p2[0] * x + p2[1] * y + p2[2] * z - p2[3]);
    const CEN = [v.cavOff[0], v.cavOff[1], (v.modo === 'gajo' ? v.corteD : Math.min(v.corteD, 0.12)) - 0.1 + v.cavOff[2]];

    /* ---- malla de la corteza: icosfera compartida que se refina junto a los cañones ---- */
    const dir = [], dat = [];
    const nuevo = (x, y, z, borde = 0) => {
      let l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
      let q = campo(x, y, z);
      if (borde > 0 && Math.abs(q.e - q.W) < borde && q.W < 0.5) { // engancha el vértice al borde exacto
        const k = q.W - q.e; x += q.gx * k; y += q.gy * k; z += q.gz * k; l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; q = campo(x, y, z);
      }
      dir.push(x, y, z); dat.push(q.r, q.d, q.e, q.W, q.gx, q.gy, q.gz);
      return dir.length / 3 - 1;
    };
    let T = [];
    {
      const f = cortado ? (alta ? 44 : baja ? 14 : 26) : (alta ? 34 : baja ? 13 : 17), t = (1 + Math.sqrt(5)) / 2;
      const B = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
      const F = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
      const mapa = new Map();
      for (let c = 0; c < 60; c += 3) {
        const [a, b, d] = [F[c], F[c + 1], F[c + 2]], A = B[a], Bb = B[b], D = B[d], fila = [];
        for (let i = 0; i <= f; i++) {
          fila.push([]);
          for (let j = 0; j <= f - i; j++) {
            const k = f - i - j;
            const w = [[a, k], [b, i], [d, j]].filter(q => q[1] > 0).sort((p, q) => p[0] - q[0]), key = w.join(';');
            let id = mapa.get(key);
            if (id === undefined) { id = nuevo(A[0] * k + Bb[0] * i + D[0] * j, A[1] * k + Bb[1] * i + D[1] * j, A[2] * k + Bb[2] * i + D[2] * j); mapa.set(key, id); }
            fila[i].push(id);
          }
          if (i & 1) yield 'corteza';
        }
        for (let i = 0; i < f; i++) for (let j = 0; j < f - i; j++) {
          T.push(fila[i][j], fila[i + 1][j], fila[i][j + 1]);
          if (j < f - i - 1) T.push(fila[i + 1][j], fila[i + 1][j + 1], fila[i][j + 1]);
        }
      }
      let lado = 1.2 / f;
      const niveles = baja ? 1 : 2;
      for (let nv = 0; nv < niveles; nv++) {
        lado /= 2;
        const med = new Map(), clave = (a, b) => (a < b ? a * 4194304 + b : b * 4194304 + a);
        const mitad = (a, b) => { const k = clave(a, b); if (!med.has(k)) med.set(k, nuevo(dir[a * 3] + dir[b * 3], dir[a * 3 + 1] + dir[b * 3 + 1], dir[a * 3 + 2] + dir[b * 3 + 2], nv === niveles - 1 ? lado * 0.42 : 0)); };
        const n0 = T.length; let hechos = 0;
        for (let i = 0; i < n0; i += 3) {
          let marca = false;
          for (let q = 0; q < 3 && !marca; q++) {
            const k = T[i + q] * 7, e = dat[k + 2], W = dat[k + 3], xx = e / W;
            marca = nv === 0 ? e < W * 1.1 + lado : (xx > 0.4 && e < W * 1.08 + lado * 0.8);
          }
          if (marca && cortado) { const a = T[i] * 3; if (fCorte(dir[a], dir[a + 1], dir[a + 2]) > 0.25) marca = false; }
          if (marca) { mitad(T[i], T[i + 1]); mitad(T[i + 1], T[i + 2]); mitad(T[i + 2], T[i]); }
          if (med.size > hechos + 90) { hechos = med.size; yield 'refinado'; }
        }
        yield 'refinado';
        const T2 = [];
        for (let i = 0; i < n0; i += 3) {
          const a = T[i], b = T[i + 1], c = T[i + 2], x = med.get(clave(a, b)), y = med.get(clave(b, c)), z = med.get(clave(c, a));
          const X = x !== undefined, Y = y !== undefined, Z = z !== undefined;
          if (X && Y && Z) T2.push(a, x, z, x, b, y, z, y, c, x, y, z);
          else if (X && Y) T2.push(x, b, y, a, x, y, a, y, c);
          else if (Y && Z) T2.push(z, y, c, a, b, y, a, y, z);
          else if (X && Z) T2.push(a, x, z, x, b, c, x, c, z);
          else if (X) T2.push(a, x, c, x, b, c);
          else if (Y) T2.push(a, b, y, a, y, c);
          else if (Z) T2.push(a, b, z, z, b, c);
          else T2.push(a, b, c);
          if (i % 9000 === 8997) yield 'triángulos';
        }
        T = T2; yield 'triángulos';
      }
      if (cortado) { // fuera los triángulos que caen enteros en la parte que falta
        const T2 = [];
        for (let i = 0; i < T.length; i += 3) {
          let dentro = false;
          for (let q = 0; q < 3; q++) { const a = T[i + q], r = dat[a * 7]; if (fCorte(dir[a * 3] * r, dir[a * 3 + 1] * r, dir[a * 3 + 2] * r) < 0.02) dentro = true; }
          if (dentro) T2.push(T[i], T[i + 1], T[i + 2]);
          if (i % 24000 === 23997) yield 'corte';
        }
        T = T2; yield 'corte';
      }
    }
    const nV = dir.length / 3;
    const pos = new Float32Array(nV * 3), aA = new Float32Array(nV * 3), aG = new Float32Array(nV * 3);
    for (let i = 0; i < nV; i++) {
      const r = dat[i * 7];
      pos[i * 3] = dir[i * 3] * r; pos[i * 3 + 1] = dir[i * 3 + 1] * r; pos[i * 3 + 2] = dir[i * 3 + 2] * r;
      aA[i * 3] = dat[i * 7 + 1]; aA[i * 3 + 1] = Math.min(2, dat[i * 7 + 2]); aA[i * 3 + 2] = dat[i * 7 + 3];
      aG[i * 3] = dat[i * 7 + 4]; aG[i * 3 + 1] = dat[i * 7 + 5]; aG[i * 3 + 2] = dat[i * 7 + 6];
      if (i % 12000 === 11999) yield 'vértices';
    }
    yield 'vértices';
    const gRoca = track(new THREE.BufferGeometry());
    gRoca.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    gRoca.setAttribute('aA', new THREE.BufferAttribute(aA, 3));
    gRoca.setAttribute('aG', new THREE.BufferAttribute(aG, 3));
    gRoca.setIndex(new THREE.BufferAttribute(nV > 65535 ? new Uint32Array(T) : new Uint16Array(T), 1));
    yield* ctx.normales(gRoca);

    /* ================= uniforms y GLSL común ================= */
    const U = {
      uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime,
      uSeed: { value: new THREE.Vector3(...v.seedOff) },
      uC0: { value: C(P.c0) }, uC1: { value: C(P.c1) }, uC2: { value: C(P.c2) }, uGlow: { value: C(P.glow) },
      uRoca: { value: P.roca.map(C) },
      uP1: { value: new THREE.Vector4(...p1) }, uP2: { value: new THREE.Vector4(...p2) },
      uCen: { value: new THREE.Vector3(...CEN) }, uCav: { value: CAV.map(c => new THREE.Vector4(...c)) }, uRc: { value: rc },
      uCiv: { value: civ }, uCivColor: { value: C(v.civColor) }, uOjos: { value: v.ojos }, uLumbre: { value: v.corazon ? 1 : 0.45 },
    };
    const defines = { ...(cortado ? { CORTADO: 1 } : {}), OCT: alta ? 5 : baja ? 3 : 4, ...(alta ? { ALTA: 1 } : {}), ...(baja ? { BAJA: 1 } : {}) };
    // luz y cámara llevadas al espacio del cuerpo (vale también para la mitad espejada)
    const LOCAL = /* glsl */`
uniform vec3 uLightDir;varying vec3 vObj;varying vec3 vLo;varying vec3 vCo;
void aLocal(){
  vec3 a=modelMatrix[0].xyz,b=modelMatrix[1].xyz,c=modelMatrix[2].xyz;float s2=dot(a,a);
  vec3 q=cameraPosition-modelMatrix[3].xyz;
  vLo=vec3(dot(a,uLightDir),dot(b,uLightDir),dot(c,uLightDir));vCo=vec3(dot(a,q),dot(b,q),dot(c,q))/s2;
}`;
    const COMUN = /* glsl */`
uniform vec3 uLightColor;uniform float uTime;uniform vec3 uSeed;
uniform vec3 uC0;uniform vec3 uC1;uniform vec3 uC2;uniform vec3 uGlow;uniform vec3 uRoca[4];
uniform vec4 uP1;uniform vec4 uP2;uniform vec3 uCen;uniform vec4 uCav[${NCAV}];uniform float uRc;
uniform float uCiv;uniform vec3 uCivColor;uniform float uLumbre;
varying vec3 vObj;varying vec3 vLo;varying vec3 vCo;
float corte(vec3 p){return min(dot(p,uP1.xyz)-uP1.w,dot(p,uP2.xyz)-uP2.w);}
float cav(vec3 u){float s=0.0;for(int i=0;i<${NCAV};i++){float x=max(dot(u,uCav[i].xyz)*uCav[i].w,0.0);x*=x;x*=x;x*=x;s+=x;}return pow(max(s,1e-6),-0.125)*uRc;}
// ¿le llega el sol a un punto de la cavidad? sale por el hueco del corte o choca con la pared
float solDentro(vec3 p,vec3 L){
  vec3 q=p-uCen;float b=dot(q,L);float t=-b+sqrt(max(b*b-dot(q,q)+uRc*uRc*1.05,0.0));
  return smoothstep(-0.015,0.05,corte(p+L*max(t,0.0)));
}
float h1(float x){return fract(sin(x*127.1)*43758.5453);}
`;

    /* ================= corteza de roca ================= */
    const mRoca = track(new THREE.ShaderMaterial({
      uniforms: U, defines,
      vertexShader: /* glsl */`
${LOCAL}
attribute vec3 aA;attribute vec3 aG;varying vec3 vNo;varying vec3 vA;varying vec3 vG;
void main(){vObj=position;vNo=normal;vA=aA;vG=aG;aLocal();gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
      fragmentShader: /* glsl */`
${ctx.NOISE_GLSL}
${ctx.UTIL_GLSL}
${ctx.CITY_GLSL}
${COMUN}
varying vec3 vNo;varying vec3 vA;varying vec3 vG;
// bultos de geoda: ruido plegado (lomas redondas con surcos finos). b: los ruidos de cada tamaño en ese punto
float rug(vec3 b,float f){b=abs(b);return 1.7*b.x-0.4+(0.62*b.y-0.16)*f
  #ifdef ALTA
  +(0.26*b.z-0.07)*f*f
  #endif
  ;}
void main(){
  #ifdef CORTADO
  if(corte(vObj)>0.0)discard;
  #endif
  vec3 u=normalize(vObj),L=normalize(vLo),V=normalize(vCo-vObj);
  float d=vA.x,W=max(vA.z,1e-3),x=vA.y/W;
  float dentro=smoothstep(1.04,0.93,x);           // paredes y fondo
  float fondo=smoothstep(0.72,0.38,x)*step(0.001,d);
  // roca mate: manchas grandes, grano y grietas viejas
  float fino=mxDetalle(u,24.0);
  // relieve por diferencias: la altura en el punto y en dos vecinos (como mínimo a un píxel de distancia)
  vec3 Nn=normalize(vNo);vec3 t1=normalize(cross(Nn,abs(Nn.y)<0.9?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0)));vec3 t2=cross(Nn,t1);
  float ep=max(0.0035,length(fwidth(u))*0.8);
  vec3 b0=vec3(0.0),b1=b0,b2=b0;
  ${ctx.ruidosGLSL([['m', 'u*2.3+uSeed', 'OCT'], ...(baja ? ['vObj'] : ['vObj', '(vObj+t1*ep)', '(vObj+t2*ep)']).flatMap((p, k) => [[`b${k}.x`, `${p}*5.5+uSeed.zxy`], [`b${k}.y`, `${p}*13.0+uSeed`], ...(alta ? [[`b${k}.z`, `${p}*31.0-uSeed`]] : [])]),
    ['m4', 'u*3.4-uSeed'], ['est', 'vec3(d*46.0+uSeed.x,u.xz*1.4+uSeed.yz)'], ['est2', 'vec3(d*120.0,u.yx*2.0)'], ['on', 'u*2.6+vec3(0.0,uTime*0.05,0.0)+uSeed.yzx'], ['reg', 'u*1.9+uSeed*0.31', 1, '', 'uCiv>0.5'], ['barrio', 'u*8.5+uSeed*0.7', 1, '', 'uCiv>0.5']])}
  m=m*0.5+0.5;est=est*0.5+0.5;est2=est2*0.5+0.5;
  float r0=rug(b0,fino);
  #ifndef BAJA
  vec3 Nr=normalize(Nn-(0.0165-0.005*dentro)*((rug(b1,fino)-r0)*t1+(rug(b2,fino)-r0)*t2)/ep);
  #else
  vec3 Nr=Nn;
  #endif
  float g=clamp(r0*0.55+0.42,0.0,1.0);
  vec3 col=mix(uRoca[0],uRoca[1],smoothstep(0.28,0.62,m));
  col=mix(col,uRoca[2],smoothstep(0.55,0.85,m*0.65+g*0.4));
  col=mix(col,uRoca[3],smoothstep(0.58,0.78,m4*0.5+0.5)*0.55);
  col*=0.52+0.8*g;
  // estratos en las paredes
  vec3 pared=mix(uRoca[0]*0.8,uRoca[2]*1.1,smoothstep(0.25,0.8,est));
  pared=mix(pared,uRoca[3],smoothstep(0.62,0.8,est2)*0.6);
  pared=mix(pared,mix(uC1,uC2,0.35)*0.75,smoothstep(0.72,0.9,est*0.6+est2*0.4)*0.5);
  col=mix(col,pared,dentro);
  float nl=dot(Nr,L),ndl=max(nl,0.0);
  float sl=dot(u,L);
  // sombra del sol dentro del cañón: altura de la pared del lado del sol frente a la elevación
  float se=max(sl,0.0);vec3 lt=L-u*sl;float ll=max(length(lt),1e-3);float c=dot(lt/ll,vG);
  float libre=(c>0.0?(W-vA.y)/max(c,0.05):(W+vA.y)/max(-c,0.05));
  float sombra=mix(1.0,smoothstep(0.55,1.25,max(libre,0.0)*(se/ll)/max(d,1e-3)),smoothstep(0.004,0.02,d));
  float ao=mix(1.0,0.32+0.68*smoothstep(0.35,1.05,x),smoothstep(0.0,0.03,d));
  vec3 lit=col*(ndl*sombra*1.3*uLightColor+0.026*ao)*mix(1.0,ao,0.5);
  // brillo raso en el borde del día (roca seca)
  lit+=col*uLightColor*pow(max(1.0-max(dot(Nr,V),0.0),0.0),4.0)*smoothstep(-0.05,0.3,sl)*0.35;
  // drusa del fondo y luz que sube por las paredes
  float noche=1.0-smoothstep(-0.18,0.2,sl);
  float onda=0.72+0.28*on;
  vec3 emis=vec3(0.0);
  ${ctx.celdasGLSL([...(baja ? [] : [['vd', 'u*42.0']]), ['vc', 'u*82.0+uSeed', 'uCiv>0.5']])}
  #ifndef BAJA
  float gema=pow(max(1.0-clamp(vd.x,0.0,1.0),0.0),3.0);
  #else
  vec3 vd=vec3(0.4,0.6,0.5);float gema=0.35;
  #endif
  vec3 dr=mix(uC0,uC1,0.25+0.75*vd.z);
  vec3 Nd=normalize(u+(hash33(vec3(vd.z*91.0,vd.z*37.0,3.0))-0.5)*1.3);
  lit=mix(lit,dr*(0.1+0.9*max(dot(Nd,L),0.0)*sombra)*uLightColor*0.8+dr*0.03,fondo);
  emis+=mix(uGlow,uC2,gema*0.35)*fondo*(0.05+0.24*max(dot(Nd,V),0.0)*vd.z+1.5*gema*vd.z*vd.z)*onda*(0.55+0.6*noche);
  float w=clamp((x-0.42)/0.62,0.0,1.4);
  float sube=exp(-w*3.1)*dentro*smoothstep(0.01,0.05,d);
  emis+=uGlow*(col*2.2+0.05)*sube*onda*(0.85+0.75*noche);
  emis+=uGlow*exp(-max(x-1.0,0.0)*W*26.0)*step(1.0,x)*0.05*onda*(0.4+noche);  // halo en el borde
  // civilización: faroles en los bordes, luces en la meseta
  if(uCiv>0.5){
    reg=reg*0.5+0.5;float thr=0.74-uCiv*0.07;float zona=smoothstep(thr,thr+0.2,reg);
    float rim=(x-1.0)*W;
    // pueblos en la meseta: granos de luz, más juntos en el centro y en la orilla de los cañones
    float orilla=smoothstep(-0.006,0.004,rim)*smoothstep(0.034,0.004,rim);
    barrio=barrio*0.5+0.5;
    float dens=zona*clamp((uCiv<1.5?0.12:0.85)*orilla+step(2.5,uCiv)*smoothstep(0.52,0.95,barrio)*(0.35+0.11*uCiv),0.0,0.9);
    float af=mxDetalle(u,60.0);
    float luz=mix(0.16,smoothstep(0.42,0.1,vc.x)*1.7,af)*step(1.0-dens,vc.z)*(1.0-dentro);
    // casas en las paredes: ventanas en hileras, como las ciudades de los acantilados
    vec3 q=vObj*150.0;vec3 cq=abs(fract(q)-0.5);float ve=step(max(cq.x,max(cq.y,cq.z)),0.36)*step(1.0-0.09*uCiv*zona,hash13(floor(q)+7.0));
    luz+=ve*dentro*(1.0-fondo)*step(1.5,uCiv)*smoothstep(0.55,0.75,x)*1.2;
    emis+=uCivColor*luz*(0.06+0.94*noche)*1.5+uCivColor*zona*orilla*0.05*noche*step(1.5,uCiv);
  }
  gl_FragColor=vec4(lit+emis,1.0);
  #include <colorspace_fragment>
}`,
    }));
    const roca = new THREE.Mesh(gRoca, mRoca);
    roca.name = 'corteza-geoda';

    /* ================= cristales (prismas con punta, normales por derivadas) ================= */
    const gPrisma = track(new THREE.BufferGeometry());
    {
      const p = [], k = [], put = (c, t) => { const a = c * Math.PI / 3; p.push(Math.cos(a), t, Math.sin(a)); k.push(c % 6); };
      for (let i = 0; i < 6; i++) {
        put(i, 0); put(i, 1); put(i + 1, 0); put(i + 1, 0); put(i, 1); put(i + 1, 1);
        put(i, 1); put(i, 2); put(i + 1, 1);
      }
      gPrisma.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      gPrisma.setAttribute('aK', new THREE.Float32BufferAttribute(k, 1));
    }
    const mCristal = track(new THREE.ShaderMaterial({
      uniforms: U, defines, side: cortado ? THREE.DoubleSide : THREE.FrontSide,
      vertexShader: /* glsl */`
${LOCAL}
attribute float aK;attribute vec4 aI;attribute vec3 aGi;
varying vec3 vPl;varying vec3 vCl;varying vec4 vI;varying vec3 vGi;varying float vY;varying vec3 vRel;
float h1(float x){return fract(sin(x*127.1)*43758.5453);}
void main(){
  vec3 X=instanceMatrix[0].xyz,Y=instanceMatrix[1].xyz,Z=instanceMatrix[2].xyz;
  float r=length(X),l=length(Y);
  vec3 p=position;float pt=clamp(1.25*r/l,0.12,0.62);
  if(p.y>1.5)p=vec3((h1(aI.x*91.0+3.0)-0.5)*0.55,1.0,(h1(aI.x*91.0+5.0)-0.5)*0.55);
  else if(p.y>0.5)p.y=1.0-pt*(0.68+0.62*h1(aI.x*57.0+aK*3.1));
  vRel=mat3(instanceMatrix)*p;vec4 q=vec4(vRel+instanceMatrix[3].xyz,1.0);vObj=q.xyz;vPl=p;vI=aI;vGi=aGi;vY=p.y;aLocal();
  vec3 dq=vCo-instanceMatrix[3].xyz;vCl=vec3(dot(X,dq)/(r*r),dot(Y,dq)/(l*l),dot(Z,dq)/(r*r));
  gl_Position=projectionMatrix*modelViewMatrix*q;
}`,
      fragmentShader: /* glsl */`
${ctx.NOISE_GLSL}
${COMUN}
varying vec3 vPl;varying vec3 vCl;varying vec4 vI;varying vec3 vGi;varying float vY;varying vec3 vRel; // vI: azar, (profundidad, eje, semiancho) del cañón
void main(){
  float alt=clamp(vY,0.0,1.0); // el MSAA extrapola fuera de las agujas finas
  #ifdef CORTADO
  if(corte(vObj)>0.0)discard;
  #endif
  vec3 L=normalize(vLo),V=normalize(vCo-vObj);
  vec3 N=normalize(cross(dFdx(vRel)*64.0,dFdy(vRel)*64.0));if(dot(N,V)<0.0)N=-N; // relativo a la raíz: más precisión
  float s=(floor(vI.x*2048.0)+0.5)/2048.0; // cuantizada: un varying constante trae error de redondeo y el hash lo amplifica
  // sol: en la cavidad entra por el corte; en los cañones, según la pared del lado del sol
  vec3 u=normalize(vObj);float sl=dot(u,L);float sol,noche,abierto;
  #ifdef CORTADO
  sol=solDentro(vObj,L);noche=1.0-sol;abierto=0.5;
  #else
  {float prof=max(1.0-length(vObj),0.0);
   float se=max(sl,0.0);vec3 lt=L-u*sl;float ll=max(length(lt),1e-3);float c=dot(lt/ll,vGi);
   float libre=(c>0.0?(vI.w-vI.z)/max(c,0.05):(vI.w+vI.z)/max(-c,0.05));
   sol=smoothstep(-0.02,0.1,sl)*mix(1.0,smoothstep(0.5,1.3,max(libre,0.0)*(se/ll)/max(prof,1e-3)),smoothstep(0.0,0.03,prof));
   noche=1.0-smoothstep(-0.18,0.2,sl);abierto=1.0;}
  #endif
  // corte a ras: por dentro se ve la sección maciza
  bool seccion=!gl_FrontFacing;
  if(seccion){N=(dot(vObj,uP1.xyz)-uP1.w<dot(vObj,uP2.xyz)-uP2.w)?uP1.xyz:uP2.xyz;}
  float ndl=max(dot(N,L),0.0),ndv=max(dot(N,V),0.0);
  // color: lechoso en la raíz, saturado en el cuerpo, claro en la punta
  vec3 cu=mix(uC0,uC1,smoothstep(0.05,0.65,alt));cu=mix(cu,uC2,smoothstep(0.55,1.0,alt)*0.55+0.12*h1(s*7.0));
  // facetas del fondo vistas a través (cruce con las seis caras en el espacio del prisma)
  float fac=0.5,ar=0.0;
  #ifdef ALTA
  {vec2 dd=normalize((vPl-vCl).xz+1e-4);vec2 pp=vPl.xz*0.98;float t1=9.0,t2=9.0,id=0.0;
   for(int k=0;k<3;k++){float a=0.5236+1.0472*float(k);vec2 h=vec2(cos(a),sin(a));float de=dot(dd,h);
     float t=(0.866*sign(de)-dot(pp,h))/(abs(de)<1e-3?1e-3:de);if(t<t1){t2=t1;t1=t;id=float(k)+3.0*step(0.0,de);}else t2=min(t2,t);}
   fac=h1(s*31.0+id*7.7);ar=smoothstep(0.16,0.0,t2-t1);}
  #endif
  vec3 dentro=cu*(0.3+0.95*fac)+uC2*ar*0.22;
  float raiz=mix(0.2,1.0,smoothstep(0.0,0.7,alt));   // abajo, entre los vecinos, llega poca luz
  vec3 col=dentro*(0.05+(0.16+0.95*ndl)*sol*0.92)*uLightColor*raiz;
  // reflejo: un entorno oscuro con vetas del propio color y el sol
  vec3 R=reflect(-V,N);float F=0.05+0.95*pow(max(1.0-ndv,0.0),5.0);
  float er=snoise(R*2.3+s*3.0)*0.5+0.5;
  vec3 env=mix(uC0*0.35,uC2*0.9,er*er*er)*(0.35+0.65*sol)+uLightColor*pow(max(dot(R,L),0.0),42.0)*sol*2.6;
  col+=env*(F*0.9+0.06)*raiz;
  col+=uLightColor*mix(vec3(1.0),uC2,0.4)*pow(max(dot(N,normalize(L+V)),0.0),64.0)*sol*0.9;
  // luz propia: sube desde la raíz y se queda en las aristas y la punta
  float late=0.82+0.18*sin(uTime*0.45+s*39.0);
  vec3 emis=uGlow*(exp(-alt*3.4)*0.62+0.09+0.45*pow(max(1.0-ndv,0.0),2.6))*(0.42+0.7*noche)*late*(0.55+0.75*fac);
  emis+=mix(uGlow,uC2,0.6)*(ar*0.3+smoothstep(0.86,1.0,alt)*0.5)*(0.35+0.75*noche)*late;
  #ifdef CORTADO
  // la lumbre del centro de la cavidad
  {vec3 q=uCen-vObj;float l2=dot(q,q);vec3 Lc=normalize(q);
   float k=max(dot(N,Lc),0.0)*1.1+0.05+pow(max(dot(R,Lc),0.0),18.0)*2.6;
   emis+=mix(uGlow,uC2,0.45)*(cu+0.08)*k*uLumbre*0.17/(l2+0.05);}
  if(seccion){col=mix(uC1,uC2,0.5)*(0.05+0.62*ndl)*uLightColor*(0.75+0.35*h1(s*3.0));emis=uGlow*(0.2+0.2*noche)*(0.7+0.5*h1(s*5.0));}
  #endif
  // ventanas en los cristales habitados
  if(uCiv>1.5){
    float hab=step(h1(s*13.7),0.05+0.055*uCiv);
    float a=atan(vPl.z,vPl.x)*2.8648;float fila=alt*26.0;
    float ven=step(0.5,fract(fila))*step(0.42,fract(a))*step(alt,0.72)*step(0.08,alt)*step(0.35,hash13(vec3(floor(fila),floor(a),s*50.0)));
    emis+=uCivColor*ven*hab*(0.35+1.3*noche);
  }
  gl_FragColor=vec4(col+emis,1.0);
  #include <colorspace_fragment>
}`,
    }));

    yield 'materiales'; const rCri = azar(v.semilla + 101);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Qy = new THREE.Quaternion(), E = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), eje = new THREE.Vector3(), po = new THREE.Vector3();
    const inst = [];
    const planta = (x, y, z, ax, ay, az, len, rad, extra) => inst.push([x, y, z, ax, ay, az, len, rad, ...extra]);
    if (cortado) {
      const n = alta ? 1700 : baja ? 230 : 760;
      const focos = Array.from({ length: 9 }, () => { const u = rCri() * 2 - 1, a = rCri() * 6.28318, s = Math.sqrt(1 - u * u); return [s * Math.cos(a), u, s * Math.sin(a), 0.6 + 0.4 * rCri()]; });
      for (let i = 0; i < n; i++) {
        const f = fib(i, n), j = 1.6 / Math.sqrt(n);
        let x = f[0] + (rCri() - 0.5) * j, y = f[1] + (rCri() - 0.5) * j, z = f[2] + (rCri() - 0.5) * j; const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
        const R = cav(x, y, z), qx = CEN[0] + x * R * 1.02, qy = CEN[1] + y * R * 1.02, qz = CEN[2] + z * R * 1.02;
        const az1 = rCri(), az2 = rCri(), az3 = rCri(), az4 = rCri(), az5 = rCri();
        if (fCorte(qx, qy, qz) > -0.004) continue;
        let foco = 0; for (const c of focos) foco = Math.max(foco, paso(0.86, 0.985, x * c[0] + y * c[1] + z * c[2]) * c[3]);
        const len = R * lim(0.12 + 0.2 * az1 * az1 + v.cristalMax * foco * (0.35 + 0.75 * az2), 0.1, 0.72);
        planta(qx, qy, qz, -x + (az3 - 0.5) * 0.62, -y + (az4 - 0.5) * 0.62, -z + (az5 - 0.5) * 0.62, len, Math.min(0.07, len * (0.15 + 0.1 * rCri())) + 0.004, [0, 0, 0, 0, 0, 0]);
      }
    } else {
      // en el fondo de cañones y bocas, sobre los propios vértices de la malla
      const cand = [];
      for (let i = 0; i < nV; i++) if (dat[i * 7 + 1] > 0.03 && dat[i * 7 + 2] / dat[i * 7 + 3] < 0.93) cand.push(i);
      const n = Math.min(cand.length, alta ? 3000 : baja ? 420 : 1000);
      yield 'sitios';
      for (let k = 0; k < n; k++) {
        if (k % 700 === 699) yield 'sitios';
        const j = k + Math.floor(rCri() * (cand.length - k)); const i = cand[j]; cand[j] = cand[k];
        const a = i * 7, r = dat[a], d = dat[a + 1], e = dat[a + 2], W = dat[a + 3], xx = e / W, g = [dat[a + 4], dat[a + 5], dat[a + 6]];
        const x = dir[i * 3], y = dir[i * 3 + 1], z = dir[i * 3 + 2];
        const boca = W > v.ancho * 1.9 ? 1 : 0;
        // las raíces de la pared se inclinan hacia el eje del cañón (en las bocas, hacia el centro del cuenco)
        const inc = (boca ? 1.25 : 1.05) * xx, t = 0.34;
        const ax = x - g[0] * inc + (rCri() - 0.5) * t, ay = y - g[1] * inc + (rCri() - 0.5) * t, az = z - g[2] * inc + (rCri() - 0.5) * t;
        const grande = Math.pow(rCri(), 2.6);
        const len = boca ? W * (0.12 + 0.62 * grande) * (1 - 0.45 * xx) : d * (0.3 + 1.0 * grande) * (1 - 0.35 * xx);
        planta(x * (r - 0.006), y * (r - 0.006), z * (r - 0.006), ax, ay, az, len, Math.max(0.0042, len * (0.13 + 0.09 * rCri())), [d, e, W, g[0], g[1], g[2]]);
      }
    }
    yield 'cristales'; const cristales = new THREE.InstancedMesh(gPrisma, mCristal, inst.length);
    const aI = new Float32Array(inst.length * 4), aGi = new Float32Array(inst.length * 3);
    for (let i = 0; i < inst.length; i++) {
      const q = inst[i]; if (i % 800 === 799) yield 'cristales';
      eje.set(q[3], q[4], q[5]).normalize(); Q.setFromUnitVectors(Y, eje); Qy.setFromAxisAngle(Y, rCri() * 6.28318); Q.multiply(Qy);
      M.compose(po.set(q[0], q[1], q[2]), Q, E.set(q[7], q[6], q[7])); cristales.setMatrixAt(i, M);
      aI[i * 4] = (Math.floor(rCri() * 2048) + 0.5) / 2048; aI[i * 4 + 1] = q[8]; aI[i * 4 + 2] = q[9]; aI[i * 4 + 3] = q[10]; aGi[i * 3] = q[11]; aGi[i * 3 + 1] = q[12]; aGi[i * 3 + 2] = q[13];
    }
    gPrisma.setAttribute('aI', new THREE.InstancedBufferAttribute(aI, 4));
    gPrisma.setAttribute('aGi', new THREE.InstancedBufferAttribute(aGi, 3));
    cristales.name = 'cristales'; cristales.frustumCulled = false; track(cristales);

    /* ================= tapa de ágata y pared de la cavidad ================= */
    yield 'tapa';
    const cuerpo = new THREE.Group();
    cuerpo.add(roca, cristales);
    if (cortado) {
      // bandas en una textura de una fila: color y translucidez
      const ANCHO = 1024, px = new Uint8Array(ANCHO * 4), suma = v.bandas.reduce((s, b) => s + b[1], 0), rB = azar(v.semilla + 55);
      { let b = 0, fin = v.bandas[0][1] / suma, ini = 0, g1 = 1;
        for (let i = 0; i < ANCHO; i++) {
          const t = (i + 0.5) / ANCHO;
          while (t > fin && b < v.bandas.length - 1) { ini = fin; b++; fin += v.bandas[b][1] / suma; }
          const [c, , al] = v.bandas[b], q = (t - ini) / Math.max(fin - ini, 1e-5);
          if (i % 3 === 0) g1 = 0.9 + 0.2 * rB();
          const k = g1 * (0.86 + 0.18 * Math.sin(Math.PI * lim(q)));
          px[i * 4] = lim(((c >> 16) & 255) * k, 0, 255); px[i * 4 + 1] = lim(((c >> 8) & 255) * k, 0, 255); px[i * 4 + 2] = lim((c & 255) * k, 0, 255); px[i * 4 + 3] = al * 255;
        } }
      const tex = track(new THREE.DataTexture(px, ANCHO, 1, THREE.RGBAFormat, THREE.UnsignedByteType));
      tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 4;
      tex.wrapS = THREE.ClampToEdgeWrapping; tex.needsUpdate = true;
      const mTapa = (pl, otro) => track(new THREE.ShaderMaterial({
        uniforms: { ...U, uBandas: { value: tex }, uPl: { value: new THREE.Vector4(...pl) }, uOtro: { value: new THREE.Vector4(...otro) } },
        defines: { ...defines, ...(v.modo === 'gajo' ? { GAJO: 1 } : {}) },
        vertexShader: /* glsl */`
${LOCAL}
void main(){vObj=position;aLocal();gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
        fragmentShader: /* glsl */`
uniform sampler2D uBandas;uniform vec4 uPl;uniform vec4 uOtro;uniform float uOjos;
${ctx.NOISE_GLSL}
${ctx.UTIL_GLSL}
${COMUN}
void main(){
  #ifdef GAJO
  if(dot(vObj,uOtro.xyz)-uOtro.w<-0.0006)discard;
  #endif
  vec3 p=vObj,N=uPl.xyz,L=normalize(vLo),V=normalize(vCo-vObj);
  vec3 q=p-uCen;float ro=length(q);vec3 u=q/ro;
  float Rc=cav(u);float b=dot(u,uCen);float Ro=-b+sqrt(b*b-dot(uCen,uCen)+1.0);
  float gr=max(Ro-Rc,0.05);
  float s0=(Ro-ro)/gr;                               // 0 corteza … 1 cavidad
  // bandas: ondas anchas, festones junto a la corteza y esquinas junto a la cavidad
  float medio=smoothstep(0.0,0.18,s0)*smoothstep(1.02,0.7,s0);
  ${ctx.celdasGLSL([['vf', 'normalize(p)*5.2+uSeed'], ['vo', 'p*3.1+uSeed.yzx', 'uOjos>0.0'], ['vq', 'u*21.0+uSeed.zxy']])}
  ${ctx.ruidosGLSL([['n1', 'p*1.9+uSeed'], ['n2', 'p*5.1+uSeed.zxy'], ['n3', 'u*4.0+uSeed'], ['n4', 'p*16.0'], ['n5', 'p*3.0'], ['n6', 'p*3.0+7.0'], ['ci', 'reflect(-V,normalize(N+0.012*vec3(n5,n6,0.0)))*1.5+uSeed*0.1'],
    ['reg', 'p*2.3+uSeed*0.7', 1, '', 'uCiv>0.5'], ['n9', 'p*2.0', 1, '', 'uCiv>0.5']])}
  float s=s0+medio*(n1*0.085+n2*0.022);
  s+=(0.42-vf.x)*0.17*smoothstep(0.02,0.1,s0)*(1.0-smoothstep(0.12,0.55,s0));
  float sc=s; // las calles siguen las bandas anchas, no los ojos
  if(uOjos>0.0){ // malaquita: nódulos con anillos propios que se empujan
    s=mix(s,0.08+vo.x*0.95,uOjos*smoothstep(0.03,0.2,s0)*smoothstep(0.95,0.7,s0)*smoothstep(0.75,0.45,vo.x*(1.0+0.6*(1.0-uOjos))));
  }
  float fs=fwidth(s)+1e-5;
  // dos capas: la superficie y otra un poco más honda, desplazada por la refracción
  vec3 rd=refract(-V,N,0.65);float dz=0.045;vec3 p2=p+rd*(dz/max(-dot(rd,N),0.35));
  float s2=s-(length(p2-uCen)-ro)/gr;
  vec4 B=texture2D(uBandas,vec2(clamp(s,0.0,1.0),0.5));
  vec4 B2=texture2D(uBandas,vec2(clamp(s2,0.0,1.0),0.5));
  float ray=0.5+0.5*sin(s*330.0+vf.z*3.0);ray=mix(0.5,ray,1.0-smoothstep(0.004,0.011,fs));
  vec3 col=mix(B.rgb,B2.rgb*B.rgb*1.5+B2.rgb*0.12,B.a*0.62);
  col*=0.9+0.2*ray;
  float tr=B.a;
  // franja de cuarzo en peine: columnas radiales que acaban en dientes
  float kq=smoothstep(0.0,0.02,s0-(0.83+0.05*vq.x+0.025*n3));
  vec3 cq=mix(vec3(0.86,0.86,0.9),uC1,smoothstep(0.82,1.02,s0)*0.75)*(0.52+0.6*vq.z);
  cq+=0.25*smoothstep(0.07,0.0,vq.y-vq.x);
  col=mix(col,cq,kq);tr=mix(tr,0.85,kq);
  // corteza al canto
  float pi=1.0-smoothstep(0.012,0.03,s0+0.008*n4);
  col=mix(col,uRoca[0]*(0.8+0.5*vf.z),pi);tr*=1.0-pi;
  float ndl=max(dot(N,L),0.0);
  vec3 lit=col*(0.018+0.72*ndl)*uLightColor;
  lit+=col*tr*0.16*smoothstep(-0.7,0.5,dot(N,L))*uLightColor;
  // pulido: brillo del sol ancho y nítido, y un barrido de cielo
  vec3 Np=normalize(N+0.012*vec3(n5,n6,0.0));
  vec3 H=normalize(L+V),R=reflect(-V,Np);float nh=max(dot(Np,H),0.0);float F=min(0.04+0.96*pow(max(1.0-max(dot(N,V),0.0),0.0),5.0),0.3);
  lit+=uLightColor*(pow(max(nh,0.0),9000.0)*3.0+pow(max(nh,0.0),420.0)*0.16+pow(max(nh,0.0),30.0)*0.035)*smoothstep(0.0,0.25,dot(N,L));
  ci=ci*0.5+0.5;
  lit+=mix(uC2,vec3(1.0),0.5)*F*(0.12+0.8*ci*ci)*(0.25+0.75*smoothstep(-0.4,0.4,dot(N,L)));
  // contraluz: la lámpara de la cavidad se filtra por las bandas más claras
  float dc=max(ro-Rc,0.0);float noche=1.0-smoothstep(-0.2,0.35,dot(N,L));
  float late=0.9+0.1*sin(uTime*0.4);
  vec3 emis=uGlow*(exp(-dc/0.02)*0.62+exp(-dc/0.085)*0.26)*(0.3+0.8*tr)*mix(1.0,0.3+1.0*vq.z*vq.z+0.5*smoothstep(0.1,0.0,vq.y-vq.x),kq)*(0.5+0.6*noche)*late;
  emis+=(col+B2.rgb*0.35)*mix(uGlow,vec3(1.0),0.25)*exp(-dc/0.24)*tr*(0.12+1.05*noche)*late;
  emis+=col*mix(uGlow,vec3(1.0),0.35)*tr*0.10*noche;
  // civilización: calles que siguen las bandas y avenidas que bajan al borde de la cavidad
  if(uCiv>0.5){
    vec3 e1=normalize(cross(N,vec3(0.0,1.0,0.03)));vec3 e2=cross(N,e1);float an=atan(dot(q,e2),dot(q,e1));
    reg=smoothstep(0.62-uCiv*0.09,0.86-uCiv*0.09,reg*0.5+0.5);
    float cal=0.0;
    float px1=length(fwidth(p))*0.75;
    for(int i=uMxCero;i<4;i++){float fi=float(i);float sk=0.2+0.17*fi+0.03*h1(fi+uSeed.x);
      float nk=floor(120.0+90.0*fi);float al=an/6.28318*nk;float lon=6.28318*mix(0.95,0.45,sk)/nk;
      float dd=length(vec2((fract(al)-0.5)*lon,(sc-sk)*gr*0.8));float rr=max(0.0052,px1);
      cal+=(1.0-smoothstep(rr*0.45,rr*1.25,dd))*min(1.0,0.0052/rr*1.2)*step(0.22,h1(floor(al)+fi*7.0))*step(fi+0.5,uCiv*1.4);
      cal+=exp(-pow(abs((sc-sk)*gr/0.016),2.0))*0.04*step(fi+0.5,uCiv*1.4);}
    float pueblo=smoothstep(0.7,0.98,s0)*step(0.55,hash13(floor(p*95.0)))*smoothstep(1.03,0.95,s0);
    float av=(1.0-smoothstep(0.004,0.004+fwidth(an)*ro*1.5,abs(fract(an*1.2732+0.13*n9)-0.5)*ro*0.785))*step(2.5,uCiv)*step(0.1,s0)*step(0.4,fract(ro*60.0));
    float k=uCiv<1.5?pueblo*0.25*reg:(cal*1.7+pueblo*0.6+av*0.5)*reg;
    emis+=uCivColor*k*(0.25+1.1*noche);
  }
  gl_FragColor=vec4(lit+emis,1.0);
  #include <colorspace_fragment>
}`,
      }));
      const nT = alta ? 288 : baja ? 72 : 160;
      const tapa = function* (pl) { // corona plana entre la corteza real y el hueco de la cavidad
        const n = new THREE.Vector3(pl[0], pl[1], pl[2]), e1 = new THREE.Vector3(0, 1, 0).cross(n).normalize(), e2 = n.clone().cross(e1);
        const h = pl[3] - n.dot(po.set(...CEN)), c0 = new THREE.Vector3(...CEN).addScaledVector(n, h), vs = [], ix = [], d = new THREE.Vector3(), u = new THREE.Vector3();
        for (let i = 0; i <= nT; i++) {
          if (i % 48 === 47) yield 'tapa';
          const a = i / nT * Math.PI * 2; d.copy(e1).multiplyScalar(Math.cos(a)).addScaledVector(e2, Math.sin(a));
          const b = c0.dot(d), cc = c0.lengthSq(); let R = 1, ro = 1;
          for (let k = 0; k < 6; k++) { ro = -b + Math.sqrt(Math.max(b * b - cc + R * R, 0)); u.copy(c0).addScaledVector(d, ro).normalize(); R = campo(u.x, u.y, u.z).r; }
          let lo = 0, hi = ro;
          const den = (r) => { u.copy(n).multiplyScalar(h).addScaledVector(d, r); const l = u.length() || 1e-4; return l < cav(u.x / l, u.y / l, u.z / l); };
          if (den(0.0001)) for (let k = 0; k < 16; k++) { const m = (lo + hi) / 2; if (den(m)) lo = m; else hi = m; }
          for (const r of [lo * 0.985, (lo + ro) / 2, ro * 0.9995]) { u.copy(c0).addScaledVector(d, r); vs.push(u.x, u.y, u.z); }
          if (i < nT) for (let k = 0; k < 2; k++) { const q = i * 3 + k; ix.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); }
        }
        const g = track(new THREE.BufferGeometry());
        g.setAttribute('position', new THREE.Float32BufferAttribute(vs, 3)); g.setIndex(ix);
        return g;
      };
      const pon = function* (pl, otro) { const m = new THREE.Mesh(yield* tapa(pl), mTapa(pl, otro)); m.name = 'tapa-de-agata'; cuerpo.add(m); };
      yield* pon(p1, p2); if (v.modo === 'gajo') yield* pon(p2, p1);

      yield 'pared'; const pared = new THREE.Mesh(track(yield* ctx.icoesfera(1, alta ? 26 : baja ? 8 : 16)), track(new THREE.ShaderMaterial({
        uniforms: U, defines, side: THREE.BackSide,
        vertexShader: /* glsl */`
${LOCAL}
uniform vec3 uCen;uniform vec4 uCav[${NCAV}];uniform float uRc;
float cav(vec3 u){float s=0.0;for(int i=0;i<${NCAV};i++){float x=max(dot(u,uCav[i].xyz)*uCav[i].w,0.0);x*=x;x*=x;x*=x;s+=x;}return pow(max(s,1e-6),-0.125)*uRc;}
void main(){vec3 u=normalize(position);vObj=uCen+u*cav(u)*1.012;aLocal();gl_Position=projectionMatrix*modelViewMatrix*vec4(vObj,1.0);}`,
        fragmentShader: /* glsl */`
${ctx.NOISE_GLSL}
${COMUN}
void main(){
  if(corte(vObj)>0.004)discard;
  vec3 L=normalize(vLo),V=normalize(vCo-vObj),u=normalize(vObj-uCen);
  vec3 vd=voronoi(u*17.0);vec3 t=hash33(vec3(vd.z*91.0,vd.z*37.0,3.0))-0.5;vec3 N=normalize(-u+t*1.1);
  float sol=solDentro(vObj,L);
  vec3 cu=mix(uC0*0.7,uC1,0.15+0.6*vd.z);
  vec3 col=cu*(0.05+0.8*max(dot(N,L),0.0)*sol)*uLightColor;
  col+=uLightColor*pow(max(dot(reflect(-L,N),V),0.0),30.0)*sol*0.8;
  float gema=pow(abs(1.0-clamp(vd.x*1.2,0.0,1.0)),2.0);
  vec3 emis=uGlow*(0.10+0.5*gema*vd.z)*(0.6+0.5*(1.0-sol))*(0.85+0.15*sin(uTime*0.4+vd.z*30.0));
  gl_FragColor=vec4(col+emis,1.0);
  #include <colorspace_fragment>
}`,
      })));
      pared.name = 'cavidad'; pared.frustumCulled = false;
      cuerpo.add(pared);
    }

    /* ================= extras: corazón, motas de luz, puentes ================= */
    yield 'extras';
    let corazon = null;
    if (v.corazon) {
      corazon = new THREE.Group(); corazon.position.set(...CEN);
      const gema = new THREE.Mesh(track(new THREE.OctahedronGeometry(1, 0)), track(new THREE.ShaderMaterial({
        uniforms: U, vertexShader: `${LOCAL}\nvoid main(){vObj=position;aLocal();gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
        fragmentShader: /* glsl */`
uniform vec3 uGlow;uniform vec3 uC2;uniform float uTime;varying vec3 vObj;varying vec3 vLo;varying vec3 vCo;
void main(){
  vec3 N=normalize(cross(dFdx(vObj),dFdy(vObj)));vec3 V=normalize(vCo-vObj);if(dot(N,V)<0.0)N=-N;
  float f=dot(N,V);vec3 c=mix(uGlow,uC2,0.55+0.45*f)*(1.0+0.75*f)*(0.92+0.08*sin(uTime*0.7));
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}` })));
      gema.scale.set(0.034, 0.075, 0.034);
      const halo = new THREE.Mesh(track(new THREE.PlaneGeometry(2, 2)), track(new THREE.ShaderMaterial({
        uniforms: { uGlow: U.uGlow, uTime: ctx.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec2 vQ;void main(){vQ=position.xy;vec4 m=modelViewMatrix*vec4(0.0,0.0,0.0,1.0);m.xy+=position.xy*0.36*length(modelMatrix[0].xyz);m.z+=0.05*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*m;}',
        fragmentShader: /* glsl */`
uniform vec3 uGlow;uniform float uTime;varying vec2 vQ;
void main(){float d=length(vQ);if(d>1.0)discard;float a=pow(max(1.0-d,0.0),3.0)*0.42+exp(-d*d*90.0)*0.5;gl_FragColor=vec4(uGlow*a*(0.92+0.08*sin(uTime*0.7)),1.0);
  #include <colorspace_fragment>
}` })));
      halo.renderOrder = 4; halo.frustumCulled = false;
      corazon.add(gema, halo); cuerpo.add(corazon);
      corazon.userData.gema = gema;
    }
    { // motas: suben de los cañones o flotan en la cavidad
      const rM = azar(v.semilla + 203), n = cortado ? (alta ? 150 : baja ? 30 : 80) : (alta ? 520 : baja ? 90 : 260);
      const a = new Float32Array(n * 3), b = new Float32Array(n * 4);
      for (let i = 0; i < n; i++) {
        if (cortado) {
          const u = rM() * 2 - 1, t = rM() * 6.28318, s = Math.sqrt(1 - u * u), r = rc * 0.8 * Math.cbrt(rM());
          a.set([CEN[0] + s * Math.cos(t) * r, CEN[1] + u * r, CEN[2] + s * Math.sin(t) * r], i * 3); b.set([rM(), 0, rM(), rM()], i * 4);
        } else {
          const q = inst[Math.floor(rM() * inst.length)] || [0, 1, 0]; a.set([q[0], q[1], q[2]], i * 3); b.set([rM(), 0.1 + 0.12 * rM(), rM(), rM()], i * 4);
        }
      }
      const g = track(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('aB', new THREE.BufferAttribute(b, 4));
      const motas = new THREE.Points(g, track(new THREE.ShaderMaterial({
        uniforms: U, defines, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: /* glsl */`
uniform float uTime;uniform vec4 uP1;uniform vec4 uP2;attribute vec4 aB;varying float vK;
void main(){
  vec3 p=position;float f=fract(uTime*(0.018+0.02*aB.z)+aB.x);
  #ifdef CORTADO
  p+=0.045*vec3(sin(uTime*0.21+aB.x*40.0),sin(uTime*0.17+aB.z*40.0),cos(uTime*0.19+aB.w*40.0));
  vK=(0.4+0.6*sin(uTime*0.5+aB.x*60.0))*0.9*step(min(dot(p,uP1.xyz)-uP1.w,dot(p,uP2.xyz)-uP2.w),0.06);
  #else
  p=normalize(p)*(length(p)+f*(0.10+aB.y))+0.012*vec3(sin(uTime*0.3+aB.x*50.0),0.0,cos(uTime*0.27+aB.z*50.0));vK=sin(f*3.14159)*0.85;
  #endif
  vec4 m=modelViewMatrix*vec4(p,1.0);gl_PointSize=clamp((0.5+aB.w)*length(modelMatrix[0].xyz)*13.0/-m.z,1.0,7.0);gl_Position=projectionMatrix*m;
}`,
        fragmentShader: /* glsl */`
uniform vec3 uGlow;uniform vec3 uC2;varying float vK;
void main(){float d=length(gl_PointCoord-0.5)*2.0;float a=exp(-d*d*4.0)*max(vK,0.0);gl_FragColor=vec4(mix(uGlow,uC2,0.5)*a,1.0);
  #include <colorspace_fragment>
}` })));
      motas.name = 'motas'; motas.renderOrder = 4; motas.frustumCulled = false;
      cuerpo.add(motas);
    }
    yield 'puentes';
    if (civ >= 2) { // puentes de borde a borde (cañones) o teleféricos de luz (cavidad)
      const rP = azar(v.semilla + 307), lista = [], q1 = new THREE.Vector3(), q2 = new THREE.Vector3();
      const cuantos = [0, 0, 9, 24, 44, 70][civ];
      if (!cortado) {
        for (let g = 0; g < 9000 && lista.length < cuantos; g++) {
          const i = Math.floor(rP() * nV), a = i * 7, xx = dat[a + 2] / dat[a + 3], W = dat[a + 3];
          if (xx > 0.09 || dat[a + 1] < 0.05 || W > 0.3) continue;
          const g3 = [dat[a + 4], dat[a + 5], dat[a + 6]], L2 = W * 1.12 + 0.012;
          q1.set(dir[i * 3] + g3[0] * L2, dir[i * 3 + 1] + g3[1] * L2, dir[i * 3 + 2] + g3[2] * L2).normalize(); q2.set(dir[i * 3] - g3[0] * L2, dir[i * 3 + 1] - g3[1] * L2, dir[i * 3 + 2] - g3[2] * L2).normalize();
          if (campo(q1.x, q1.y, q1.z).d > 0.012) continue; const r1 = o.r; if (campo(q2.x, q2.y, q2.z).d > 0.012) continue; const r2 = o.r;
          if (lista.some(p => p.m.distanceTo(q1) < 0.09)) continue;
          lista.push({ a: q1.clone().multiplyScalar(r1 + 0.004), b: q2.clone().multiplyScalar(r2 + 0.004), m: q1.clone(), g: 0.0042 });
        }
      } else {
        const n = new THREE.Vector3(p1[0], p1[1], p1[2]), e1 = new THREE.Vector3(0, 1, 0).cross(n).normalize(), e2 = n.clone().cross(e1), h = p1[3] - n.dot(po.set(...CEN));
        const borde = (a, hond) => { // punto de la pared de la cavidad a cierta profundidad bajo el corte
          const d = e1.clone().multiplyScalar(Math.cos(a)).addScaledVector(e2, Math.sin(a)); let r = 0.1;
          for (let k = 0; k < 26; k++) { q1.copy(n).multiplyScalar(h - hond).addScaledVector(d, r); const l = q1.length(); if (l > cav(q1.x / l, q1.y / l, q1.z / l)) break; r += 0.03; }
          return q1.clone().add(po.set(...CEN));
        };
        for (let i = 0; i < Math.round(cuantos * 0.42); i++) {
          const a = rP() * 6.28318, b = a + Math.PI * (0.45 + 0.5 * rP()), ho = 0.02 + 0.13 * rP();
          const A = borde(a, ho), B = borde(b, ho + (rP() - 0.5) * 0.08);
          lista.push({ a: A, b: B, m: A, g: 0.0026 });
        }
      }
      if (lista.length) {
        const im = new THREE.InstancedMesh(track(new THREE.BoxGeometry(1, 1, 1)), track(new THREE.ShaderMaterial({
          uniforms: U, defines, vertexShader: /* glsl */`
${LOCAL}
varying float vT;varying float vLar;varying vec3 vNo;
void main(){vT=position.y+0.5;vLar=length(instanceMatrix[1].xyz);vNo=normalize(mat3(instanceMatrix)*(normal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz))));
  vec4 q=instanceMatrix*vec4(position,1.0);vObj=q.xyz;aLocal();gl_Position=projectionMatrix*modelViewMatrix*q;}`,
          fragmentShader: /* glsl */`
${COMUN}
varying float vT;varying float vLar;varying vec3 vNo;
void main(){
  #ifdef CORTADO
  if(corte(vObj)>0.0)discard;
  #endif
  vec3 L=normalize(vLo);float sl=dot(normalize(vObj),L);float dia=smoothstep(-0.1,0.2,sl);
  float faro=pow(0.5+0.5*cos(vT*6.28318*floor(vLar*70.0+1.0)),5.0);
  vec3 c=uRoca[2]*1.2*(0.03+0.8*max(dot(normalize(vNo),L),0.0)*dia)*uLightColor;
  c+=uCivColor*(0.12+faro*1.5)*mix(1.25,0.3,dia);
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}` })), lista.length);
        lista.forEach((p, i) => {
          q1.copy(p.b).sub(p.a); const l = q1.length(); q1.normalize(); Q.setFromUnitVectors(Y, q1);
          M.compose(po.copy(p.a).add(p.b).multiplyScalar(0.5), Q, E.set(p.g, l, p.g)); im.setMatrixAt(i, M);
        });
        im.name = 'puentes'; im.frustumCulled = false; track(im); cuerpo.add(im);
      }
    }

    /* ================= composición y giro ================= */
    const root = new THREE.Group();
    root.name = 'geoda';
    if (!cortado) { root.add(cuerpo); return { root, mesh: roca }; }

    // cortado: marco propio que se demora con la cara pulida hacia delante y pasa deprisa por la espalda
    const fixed = new THREE.Group(), giro = new THREE.Group(); fixed.add(giro);
    const r0 = azar(v.semilla + 409), fase = (r0() - 0.5) * 0.7, sentido = r0() < 0.5 ? -1 : 1, balA = -0.66 - 0.2 * r0(), balB = -0.12 + 0.36 * r0();
    let mitades = null;
    if (v.modo === 'libro') {
      const espejo = cuerpo.clone(); // comparte geometrías y materiales
      const A = new THREE.Group(), B = new THREE.Group();
      A.add(cuerpo); B.add(espejo); espejo.scale.x = -1;
      mitades = [A, B]; giro.add(A, B);
      fixed.rotation.x = -0.46;
    } else {
      const base = new THREE.Group(); base.rotation.set(balA, balB, 0); base.add(cuerpo); giro.add(base);
    }
    let t = 0;
    const update = (dt) => {
      t += dt;
      const f = fase + t * 0.055 * sentido; // despacio de cara, deprisa de espaldas
      giro.rotation.y = f - 0.82 * Math.sin(f);
      if (corazon) corazon.userData.gema.rotation.y = t * 0.25;
      if (mitades) {
        const ab = 0.56 + 0.1 * Math.sin(t * 0.13), k = 0.8;
        mitades[0].scale.setScalar(k); mitades[1].scale.setScalar(k);
        mitades[0].rotation.y = ab; mitades[1].rotation.y = -ab;
        const x = 0.76 + 0.015 * Math.sin(t * 0.13); mitades[0].position.set(-x, 0, 0); mitades[1].position.set(x, 0, 0);
      }
    };
    update(0);
    return { root, mesh: roca, fixed, update };
  },
};

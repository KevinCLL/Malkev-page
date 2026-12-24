// Gigante de vórtices · equipo C (clima)
// Gigante gaseoso visto como un fluido de verdad: cada píxel se lleva hacia atrás por el flujo (hexágono polar,
// mancha, cadenas de vórtices entre corrientes, remolinos menores y ondulación) y solo entonces se mira de qué
// banda viene y qué veta le toca. Así los filamentos se enrollan solos y quedan nítidos sin gastar ruido.
// El planeta va inclinado hacia quien mira para que el hexágono del polo se vea de frente.
export default {
  id: 'vortices',
  nombre: 'Gigante de vórtices',
  familia: 'clima',
  zonas: ['habitable', 'exterior'],
  peso: 10,
  descripcionCorta: 'Un gigante de gas con el polo hexagonal y collares de remolinos que se pasan los colores unos a otros.',
  epitetos: ['Hexagonal', 'de los Remolinos', 'Espiral', 'de Seis Lados', 'Trenzado', 'Giratorio', 'de Vetas', 'Caracola'],
  radioKm: [42000, 96000],
  lunas: [5, 16],
  lunaPesos: { helada: 5, rocosa: 5, volcanica: 2, cristal: 2, exotica: 2, oceano: 2 },
  civilizacion: [38, 14, 16, 16, 10, 6],

  spec(rng, base) {
    const { hsl } = base;
    // cl: bandas claras · os: bandas oscuras · hx: tapa del hexágono (fondo, vetas) · ch: línea de la corriente en chorro · lz: brillo nocturno
    const VARS = {
      neon: {
        nombre: 'Neón', brillo: 1, pals: [
          { n: 'neón violeta', cl: [0xff3fae, 0x9a3cff, 0x25d2ee, 0xc84dff], os: [0x1a0850, 0x2a0f78, 0x120638, 0x3c1496], hx: [0x0c0430, 0x27e0ff], ch: 0xff6ae4, lz: 0xb45cff, a: 0x8a5cff, civ: 0xffe08a },
          { n: 'neón marino', cl: [0x1fe0c0, 0x2a9cff, 0x9cff5a, 0x4a6cff], os: [0x04243c, 0x06344e, 0x021a30, 0x0a4660], hx: [0x031426, 0xb8ff5a], ch: 0x5affd8, lz: 0x2affd0, a: 0x2ab4e0, civ: 0xffc27a },
          { n: 'neón de medianoche', cl: [0xff6a4a, 0xff3f8a, 0xffb04a, 0x9a4cff], os: [0x1c0a3c, 0x2c1058, 0x12062c, 0x44186a], hx: [0x14062c, 0xff9a5a], ch: 0xffd06a, lz: 0xff5a8a, a: 0xc050a0, civ: 0x9ff0ff },
        ],
      },
      pastel: {
        nombre: 'Pastel', brillo: 0.22, pals: [
          { n: 'sorbete', cl: [0xffd9c0, 0xffc2c8, 0xfff0d0, 0xd8f0dc], os: [0xb8a0dc, 0xe09ab4, 0x9cc4dc, 0xd4a8d0], hx: [0x9a86cc, 0xfff2d8], ch: 0xffffff, lz: 0xe8b4ff, a: 0xd0a8e8, civ: 0xffd48a },
          { n: 'algodón de azúcar', cl: [0xffd0e6, 0xe4ddff, 0xcfeaff, 0xfff0f6], os: [0x8fb0e8, 0xc49ae0, 0xe88cc0, 0x9f9cdc], hx: [0x7f8cd8, 0xffe0f0], ch: 0xffffff, lz: 0xffa8e0, a: 0xb8a4f0, civ: 0xffe0a0 },
          { n: 'macaron', cl: [0xe8f4d0, 0xfde6c8, 0xf8d8e4, 0xe0f0ec], os: [0x8cbc9c, 0xd8a080, 0xb090c4, 0x78aab0], hx: [0x5f9a8c, 0xfff4d4], ch: 0xfffbe8, lz: 0xa8f0c8, a: 0xa0ccb8, civ: 0xffc890 },
        ],
      },
      tinta: {
        nombre: 'Tinta', brillo: 0.35, pals: [
          { n: 'tinta china', cl: [0xe6e9f0, 0xaab4c8, 0xf4f4f0, 0x76829c], os: [0x07080f, 0x10131f, 0x1a1f30, 0x05060a], hx: [0x050509, 0xf4f0e6], ch: 0xffffff, lz: 0x8fb0ff, a: 0x7f90b8, civ: 0xffb45a },
          { n: 'tinta violeta', cl: [0xe8dcfa, 0xa892d8, 0xf6f0ff, 0x7a62b8], os: [0x0c0620, 0x180c38, 0x261450, 0x070314], hx: [0x080316, 0xe8d8ff], ch: 0xf0e4ff, lz: 0xa07cff, a: 0x8c6cd8, civ: 0xffd48a },
          { n: 'sepia', cl: [0xf2e2c4, 0xc4a274, 0xfbf3e2, 0x96704a], os: [0x160c06, 0x26150b, 0x382012, 0x0e0703], hx: [0x120904, 0xf6e6c8], ch: 0xfff2d8, lz: 0xffb070, a: 0xb08a60, civ: 0xa8ecff },
        ],
      },
      arco: { nombre: 'Arcoíris', brillo: 0.4, pals: [{ n: 'espectro', s: 0.62, l: 0.55 }, { n: 'vidriera', s: 0.75, l: 0.42 }] },
      crema: {
        nombre: 'Crema y cacao', brillo: 0.14, pals: [
          { n: 'crema y cacao', cl: [0xf6e8d0, 0xe4c49a, 0xfff6e6, 0xd2a878], os: [0x4a2614, 0x6e3c20, 0x32170b, 0x8a5430], hx: [0x3a1c0e, 0xfff0d8], ch: 0xfff4e0, lz: 0xff9a50, a: 0xd8a878, civ: 0xa8ecff },
          { n: 'caramelo salado', cl: [0xffe2b4, 0xf0b870, 0xfff2dc, 0xe09a50], os: [0x7a3a12, 0x9c5620, 0x54240a, 0xb87434], hx: [0x5a280c, 0xffe8bc], ch: 0xfff0d0, lz: 0xffa040, a: 0xe0a868, civ: 0xb8f4ff },
          { n: 'té matcha con leche', cl: [0xf2f4dc, 0xc8d89a, 0xfbfaf0, 0xa8c078], os: [0x3a5226, 0x54703a, 0x26381a, 0x6c8a4c], hx: [0x2a401c, 0xf6f6dc], ch: 0xfffff0, lz: 0xc8ff8a, a: 0xb0c890, civ: 0xffc48a },
        ],
      },
    };
    const vk = rng.weighted([['neon', 26], ['pastel', 21], ['tinta', 18], ['arco', 16], ['crema', 19]]);
    const V = VARS[vk];
    let P = rng.pick(V.pals);
    const TAU = Math.PI * 2;

    // --- Bandas: bordes de latitud irregulares; la tapa norte es el hexágono y la sur, otro polígono ---
    const rhN = rng.range(0.40, 0.56), rhS = rng.range(0.30, 0.42);
    const ladosS = rng.pick([3, 5, 5, 7, 8]);
    const bordes = [-Math.PI / 2 + rhS];
    const fin = Math.PI / 2 - rhN;
    while (true) {
      const lat = bordes[bordes.length - 1];
      const anc = rng.range(0.13, 0.36) * (1 - 0.28 * Math.abs(lat));
      if (lat + anc > fin - 0.11 || bordes.length >= 11) break;
      bordes.push(lat + anc);
    }
    bordes.push(fin);
    const nb = bordes.length + 1; // con las dos tapas
    const h0 = rng(), sentido = rng.sign();
    if (vk === 'arco') {
      const c = (h, s, l) => hsl(h, s, l);
      P = {
        ...P, hx: [c(h0 + 0.62, P.s, P.l * 0.42), c(h0 + 0.12, 0.8, 0.78)], ch: c(h0 + 0.1, 0.9, 0.86), lz: c(h0 + 0.7, 0.9, 0.65), a: c(h0 + 0.7, 0.55, 0.68), civ: 0xffe6b0,
      };
    }
    const colA = [], colB = [], ban = [];
    let ult = -1;
    const elegir = (arr) => { let i; do i = rng.int(0, arr.length - 1); while (i === ult && arr.length > 1); ult = i; return arr[i]; };
    const vel = rng.range(0.006, 0.012), kv = rng.range(5, 8), fv = rng.range(0, TAU);
    for (let i = 0; i < nb; i++) {
      const l0 = i === 0 ? -1.57 : bordes[i - 1], l1 = i === nb - 1 ? 1.57 : bordes[i];
      const claro = i % 2 === 0;
      if (vk === 'arco') {
        const h = h0 + sentido * (i / nb) * 0.86;
        colA.push(hsl(h, P.s, P.l * (claro ? 1.12 : 0.62))); colB.push(hsl(h + 0.05 * sentido, P.s * 0.9, Math.min(0.86, P.l * (claro ? 1.55 : 1.1))));
      } else { colA.push(elegir(claro ? P.cl : P.os)); colB.push(rng.pick(rng.chance(0.72) ? (claro ? P.os : P.cl) : (claro ? P.cl : P.os))); }
      ban.push([Math.sin(((l0 + l1) / 2) * kv + fv) * vel, rng.range(0, 40), rng.range(0, 1), rng.range(0.3, 1)]);
    }
    colA[nb - 1] = P.hx[0]; colB[nb - 1] = P.hx[1];
    const velHex = rng.range(0.012, 0.022) * rng.sign();
    ban[nb - 1] = [velHex, rng.range(0, 40), 0.4, 0.8];
    ban[0] = [-velHex * 0.7, rng.range(0, 40), 0.4, 0.8];

    // --- Cadenas de vórtices en los bordes entre corrientes ---
    const cad = [];
    for (let j = 0; j < bordes.length; j++) {
      const lat = bordes[j];
      const abajo = lat - (j === 0 ? -1.2 : bordes[j - 1]), arriba = (j === bordes.length - 1 ? 1.2 : bordes[j + 1]) - lat;
      const w = Math.min(abajo, arriba);
      const extremo = j === 0 || j === bordes.length - 1;
      const R = Math.min(0.17, w * rng.range(0.62, 0.92));
      const hay = !extremo && R > 0.055 && (rng.chance(0.68) || j === Math.round(bordes.length / 2));
      const n = Math.max(3, Math.round((TAU * Math.cos(lat)) / (R * rng.range(2.3, 3.6))));
      const s = Math.sign(ban[j + 1][0] - ban[j][0]) || 1;
      cad.push([hay ? n : 0, R, s * rng.range(4.6, 8.6), rng.range(0, TAU), (ban[j][0] + ban[j + 1][0]) * 0.5]);
    }
    if (!cad.some(c => c[0] > 0)) { const j = Math.floor(cad.length / 2); cad[j][0] = 9; cad[j][1] = 0.1; }

    // --- Mancha gigante: un óvalo con su propia espiral ---
    let mancha = null;
    if (rng.chance(0.55)) {
      const cand = [];
      for (let i = 1; i < nb - 1; i++) { const a = bordes[i - 1], b = bordes[i]; if (Math.abs((a + b) / 2) < 0.75) cand.push([(a + b) / 2, b - a, i]); }
      if (cand.length) { const [lat, w, i] = cand.sort((x, y) => y[1] - x[1])[0]; mancha = { lat, lon: rng.range(0, TAU), r: Math.min(0.30, Math.max(0.17, w * rng.range(0.8, 1.05))), giro: rng.range(5.5, 8.5) * rng.sign(), vel: ban[i][0], col: rng.pick([P.hx[1], P.ch, vk === 'arco' ? hsl(h0 + 0.5, 0.7, 0.6) : rng.pick(P.cl)]) }; }
    }

    // --- Anillos con los colores del planeta ---
    let anillos = false;
    const inclinacion = rng.range(0.46, 0.68);
    if (rng.chance(0.4)) {
      const inner = rng.range(1.42, 1.7), outer = inner + rng.range(0.4, 0.9);
      anillos = { inner, outer, opacity: rng.range(0.45, 0.75), colorA: P.a, colorB: vk === 'arco' ? hsl(h0 + 0.4, 0.4, 0.4) : P.os[1], freq: rng.range(40, 90), tilt: rng.range(-0.05, 0.05), g: [rng(), rng(), rng(), rng(), rng(), rng()], glow: vk === 'neon' ? 1 : 0 };
    }

    const civ = rng.weighted([[0, 38], [1, 14], [2, 16], [3, 16], [4, 10], [5, 6]]);
    const radioKm = Math.round(rng.range(42000, 96000));
    const fmt = (x) => String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const nV = cad.reduce((s, c) => s + c[0], 0);
    const POLI = { 3: 'un triángulo', 5: 'un pentágono', 7: 'un heptágono', 8: 'un octógono' };
    // rutas tranquilas para las ciudades globo: centros de banda sin mancha, los más anchos
    const rutas = [];
    for (let i = 1; i < nb - 1; i++) { const a = bordes[i - 1], b = bordes[i]; if (!mancha || Math.abs((a + b) / 2 - mancha.lat) > 0.02) rutas.push([+((a + b) / 2).toFixed(4), ban[i][0], b - a]); }
    rutas.sort((x, y) => y[2] - x[2]);

    const oscuro = colA.slice().sort((a, b) => ((a >> 8) & 255) - ((b >> 8) & 255));
    const rocas = ['arcos de nube', 'columnas de vapor'];
    if (civ === 1) rocas.push('ruinas de una plataforma hexagonal');
    if (civ >= 2) rocas.push('torres faro flotantes');
    if (civ >= 3) rocas.push('cúpulas de ciudad globo');

    return {
      meta: {
        temperatura: Math.round(rng.range(-165, -45)),
        gravedad: +rng.range(0.9, 3.1).toFixed(2),
        duracionDia: +rng.range(8.5, 17).toFixed(1),
        habitabilidad: Math.round(rng.range(0, 6)),
        radioKm,
        civilizacion: civ,
        atmosfera: { neon: 'de hidrógeno y helio con trazas de neón, literalmente', pastel: 'de hidrógeno, helio y amoníaco en tonos de heladería', tinta: 'de hidrógeno, helio y hollín finísimo', arco: 'de hidrógeno, helio y siete clases de sales de colores', crema: 'de hidrógeno, helio y sulfuros que huelen, contra todo pronóstico, a merienda' }[vk],
        descripcion: [
          'En el polo de {nombre} gira un hexágono perfecto del tamaño de varios mundos. Nadie ha encontrado todavía la llave que lo aprieta.',
          'Las corrientes de {nombre} se deslizan unas contra otras y, donde se rozan, dejan collares de remolinos como quien garabatea mientras habla por teléfono.',
          'Mirado un rato, {nombre} funciona como una película lenta: los vórtices se enrollan, se pasan los colores y nunca repiten el dibujo.',
          'Desde órbita parece que alguien removió el planeta con una cuchara y se marchó antes de probarlo.',
          'El ordenador de a bordo intentó numerar los remolinos de {lugar}; cuando iba por el treinta, los primeros ya se habían mudado.',
          'Cada banda de {nombre} viaja a su propia velocidad, así que aquí adelantar por la derecha es cuestión de latitud.',
          'En {lugar} dos corrientes llevan siglos dándose la mano: la espiral que forman cabe en un póster, pero el póster tendría que ser del tamaño de un continente.',
        ],
        lugares: ['el Hexágono', 'el Collar de Remolinos', 'la Corriente del Norte', 'el Ojo de la Caracola', 'la Costura del Ecuador', 'el Carril Lento', 'la Gran Cuchara'],
        leyendas: [
          'Dicen que el hexágono de {nombre} es una casilla, y que el resto del tablero está repartido por la galaxia.',
          'Hay quien baja a {lugar} con una brújula solo para verla marearse.',
          'Cuentan que cada remolino guarda una conversación entera, y que en {lugar} se oye a dos capitanes discutir sobre el reglamento de un juego de losetas.',
          'Un dibujante de manga pasó aquí tres años copiando espirales para el pelo de su protagonista. Dejó una nota: «imposible, demasiado bien peinado».',
          'Los viejos navegantes tiran un botón a {lugar} al pasar. Si vuelve a asomar por el otro lado, trae suerte.',
        ],
        civFrases: [
          'Viven en ciudades globo encadenadas que derivan por las bandas tranquilas; mudarse de barrio consiste en soltar un mosquetón.',
          'En el ojo de cada tormenta mantienen un faro encendido, y los fareros se escriben cartas que tardan una vuelta entera en llegar.',
          'Su deporte nacional es surfear la frontera entre dos corrientes; se puntúa el estilo y, sobre todo, volver.',
          'Las calles no tienen número, sino velocidad: «vivo en la de cuatrocientos por hora, segundo globo».',
          'Una vez al año todas las ciudades coinciden en la misma longitud y se organiza una partida de rol de varios millones de jugadores.',
        ],
        extras: {
          Variante: V.nombre,
          'Lado del hexágono': fmt(rhN * radioKm / 100) + '00 km',
          'Polo sur': POLI[ladosS] + ', para compensar',
          'Vórtices en cadena': String(nV),
        },
        superficie: {
          caminable: false,
          plataforma: civ >= 2 ? 'cubierta de una ciudad globo' : 'banco de nubes densas en una banda tranquila',
          suelo: 'nube',
          paleta: [oscuro[0], oscuro[Math.floor(nb * 0.35)], oscuro[Math.floor(nb * 0.7)], oscuro[nb - 1]],
          rugosidad: +rng.range(0.15, 0.35).toFixed(2), relieve: +rng.range(0.2, 0.45).toFixed(2),
          biomas: ['mar de nubes en vetas', 'pared de remolino', rng.pick(['corriente en chorro', 'ojo en calma', 'cañón de vapor'])],
          liquido: null,
          cielo: { dia: P.a, horizonte: vk === 'arco' ? P.ch : P.cl[0], noche: oscuro[0], estrellasDeDia: vk === 'tinta' || vk === 'neon' },
          niebla: { color: P.a, densidad: +rng.range(0.4, 0.65).toFixed(2) },
          luzAmbiente: P.a,
          emisivo: vk === 'neon' || vk === 'tinta' ? { color: P.lz, intensidad: vk === 'neon' ? 0.6 : 0.25 } : null,
          flora: rng.chance(0.4) ? ['globos vegetales a la deriva'] : [],
          rocas,
          particulas: [rng.pick(['polvo de hielo', 'chispas de amoníaco', 'burbujas de gas'])],
          clima: ['viento constante', 'vórtices de tormenta'],
          sonido: ['viento grave', 'zumbido de seis notas'],
          fauna: rng.chance(0.7) ? ['flotantes en espiral', 'bandadas de mantas de gas'] : ['medusas de gas'],
          vida: +rng.range(0.06, 0.26).toFixed(2),
        },
      },
      visual: {
        variante: vk, paleta: P.n, brillo: V.brillo,
        bordes, colA, colB, ban, cad, mancha, rutas: rutas.slice(0, 5),
        hexN: [rhN, velHex, 6, rng.range(3.5, 6.5) * rng.sign()], hexS: [rhS, -velHex * 0.7, ladosS, rng.range(3, 5.5) * rng.sign()],
        chorro: P.ch, luz: P.lz, nubes: vk === 'neon' ? rng.range(0.1, 0.35) : rng.range(0.35, 0.75), nubeCol: vk === 'neon' ? P.a : vk === 'crema' ? 0xfff4e2 : 0xffffff,
        remolinos: rng.range(0.35, 0.62), onda: rng.range(0.03, 0.055), vetas: rng.range(0.85, 1.25),
        offs: [rng.range(-60, 60), rng.range(-60, 60), rng.range(-60, 60)], sem: rng.range(1, 90),
        inclinacion,
        atmo: { color: P.a, warm: vk === 'neon' ? P.lz : vk === 'tinta' ? P.a : undefined, strength: rng.range(0.42, 0.58), shell: rng.range(1.045, 1.065), nightGlow: vk === 'neon' ? 0.07 : 0.03 },
        rings: anillos,
        tilt: rng.range(-0.3, 0.3),
        spin: rng.range(0.03, 0.055),
        civColor: P.civ,
      },
    };
  },

  build(v, ctx) {
    const { THREE } = ctx;
    const nivel = ctx.detail.nivel, baja = nivel === 'baja', alta = nivel === 'alta';
    const seg = ctx.detail.seg;
    const col = (h) => new THREE.Color(h);
    const V4 = (a, b, c, d) => new THREE.Vector4(a, b, c, d);
    const NB = v.colA.length, NC = v.bordes.length;
    if (ctx.tilt) ctx.tilt.rotation.x = v.inclinacion;

    const uCamO = { value: new THREE.Vector3(0, 0, 5) }, uSolO = { value: new THREE.Vector3(1, 0, 0) };
    const M = v.mancha;
    const uniforms = {
      uTime: ctx.uTime, uLightColor: ctx.uLightColor, uCamO, uSolO,
      uBor: { value: v.bordes.slice() }, uBan: { value: v.ban.map(b => V4(...b)) },
      uColA: { value: v.colA.map(col) }, uColB: { value: v.colB.map(col) },
      uCad: { value: v.cad.map(c => V4(c[0], c[1], c[2], c[3])) }, uCadV: { value: v.cad.map(c => c[4]) },
      uHexN: { value: V4(...v.hexN) }, uHexS: { value: V4(...v.hexS) },
      uMan: { value: M ? V4(M.lon, M.lat, M.r, M.giro) : V4(0, 0, 0, 0) }, uManV: { value: M ? M.vel : 0 }, uManC: { value: col(M ? M.col : 0xffffff) },
      uChorro: { value: col(v.chorro) }, uLuz: { value: col(v.luz) }, uNubeC: { value: col(v.nubeCol) },
      uBrillo: { value: v.brillo }, uNubes: { value: v.nubes }, uRem: { value: v.remolinos }, uOnda: { value: v.onda }, uVetas: { value: v.vetas },
      uSeed: { value: new THREE.Vector3(...v.offs) }, uSem: { value: v.sem },
      uCiv: { value: v.civ || 0 }, uCivCol: { value: col(v.civColor) },
    };
    const frag = /* glsl */`
#define NB ${NB}
#define NC ${NC}
uniform float uTime;uniform vec3 uLightColor;uniform vec3 uCamO;uniform vec3 uSolO;
uniform float uBor[NC];uniform vec4 uBan[NB];uniform vec3 uColA[NB];uniform vec3 uColB[NB];uniform vec4 uCad[NC];uniform float uCadV[NC];
uniform vec4 uHexN;uniform vec4 uHexS;uniform vec4 uMan;uniform float uManV;uniform vec3 uManC;
uniform vec3 uChorro;uniform vec3 uLuz;uniform vec3 uNubeC;uniform float uBrillo;uniform float uNubes;uniform float uRem;uniform float uOnda;uniform float uVetas;
uniform vec3 uSeed;uniform float uSem;uniform float uCiv;uniform vec3 uCivCol;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
${ctx.NOISE_GLSL}
${ctx.UTIL_GLSL}
const float PI=3.14159265;const float TAU=6.2831853;
float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn1(float x){float i=floor(x),f=x-i;f=f*f*(3.0-2.0*f);return mix(hs(vec2(i,uSem)),hs(vec2(i+1.0,uSem)),f);}
vec2 giro(vec2 d,float a){float c=cos(a),s=sin(a);return vec2(c*d.x-s*d.y,s*d.x+c*d.y);}
vec3 aDir(vec2 P){float c=cos(P.y);return vec3(c*cos(P.x),sin(P.y),c*sin(P.x));}
int banda(float f){int k=0;for(int i=0;i<NC;i++){if(f>uBor[i])k=i+1;}return k;}
// Tapa polar: polígono de corriente en chorro (métrica de lado recto con esquinas suaves), un vórtice por esquina y otro central
vec2 polo(vec2 P,float sg,vec4 X,inout float ojo,inout float jet){
  float rho=PI*0.5-P.y*sg;
  if(rho>X.x*2.1)return P;
  float s=TAU/X.z;float lam=P.x-uTime*X.y;
  vec2 q=rho*vec2(cos(lam),sin(lam));
  float k=floor(lam/s);float ce=(k+0.5)*s;
  vec2 c=0.67*X.x*vec2(cos(ce),sin(ce));
  float R=0.31*X.x*min(1.0,6.0/X.z);
  vec2 d=q-c;float r2=dot(d,d)/(R*R);
  if(r2<1.0){float f=(1.0-r2);f*=f*f;d=giro(d,-X.w*1.35*f);q=c+d;ojo=max(ojo,smoothstep(0.045,0.0,r2)*0.8);}
  float Rc=0.42*X.x;float rc=dot(q,q)/(Rc*Rc);
  float brazo=0.0;
  if(rc<1.0){float f=(1.0-rc);f*=f*f;q=giro(q,X.w*1.8*f);brazo=f;ojo=max(ojo,smoothstep(0.035,0.0,rc));}
  float rr=length(q);float la=atan(q.y,q.x+1e-7);
  float a=mod(la,s)-0.5*s;            // esquinas en a=0 de cada sector desplazado medio lado
  float b=0.5*s-abs(a);               // ángulo hasta la normal del lado más cercano
  float H=rr*pow(max(pow(max(cos(b),0.0),16.0)+pow(max(cos(s-b),0.0),16.0),0.0),1.0/16.0);
  float x=rr/X.x;
  float win=smoothstep(0.18,0.62,x)*(1.0-smoothstep(1.35,2.05,x));
  float rf=mix(rr,H*1.035,win)+0.016*brazo*cos(3.0*la);
  float dj=(rf-X.x)/X.x;
  jet=max(jet,exp(-dj*dj*900.0));
  return vec2(la+uTime*X.y,(PI*0.5-rf)*sg);
}
vec2 cadena(vec2 P,int j,inout float ojo,inout float muro){
  vec4 C=uCad[j];if(C.x<0.5)return P;
  float lat=uBor[j];float dy=P.y-lat;
  if(abs(dy)>C.y*1.3)return P;
  float cl=cos(lat);
  float u=(P.x-C.w-uCadV[j]*uTime)/TAU*C.x;
  float on=exp(-dy*dy/(C.y*C.y)*2.2);
  float k=floor(u+0.5);
  float h=hs(vec2(mod(k,C.x),float(j)*7.0+uSem)),h2=hs(vec2(mod(k,C.x)+31.0,float(j)*5.0+uSem));
  vec2 d=vec2((u-k-(h2-0.5)*0.16)/C.x*TAU*cl,dy);
  float R=C.y*(0.66+0.42*h);
  vec2 e=vec2(d.x*0.86,d.y);
  float q=dot(e,e)/(R*R);
  if(q<1.0){
    float f=(1.0-q);f*=f*f;
    e=giro(e,C.z*(0.9+0.6*h2)*f*(1.0+0.10*sin(uTime*0.09+h*20.0)));
    P=vec2(P.x+(e.x/0.86-d.x)/cl,lat+e.y);
    ojo=max(ojo,smoothstep(0.03,0.0,q)*step(0.35,h));
    muro=max(muro,exp(-pow(abs((sqrt(q)-0.24)*9.0),2.0)));
  }
  P.y-=sign(C.z)*C.y*0.30*sin(TAU*u)*on*smoothstep(0.3,1.0,q);
  return P;
}
// remolinos menores: una rejilla de celdas de área parecida, cada fila deriva a su velocidad
vec2 remolinos(vec2 P){
  const float S=0.155;float fila=floor(P.y/S);
  vec2 P0=P;
  for(int j=-1;j<=1;j++){
    float f=fila+float(j);float la=(f+0.5)*S;float cl=cos(la);if(cl<0.30)continue;
    float nc=floor(TAU*cl/S);float w=0.010*sin(f*2.7+uSem);
    float u=(P0.x-w*uTime)/TAU*nc;float k0=floor(u);
    for(int i=-1;i<=1;i++){
      float k=k0+float(i);vec2 id=vec2(mod(k,nc),f+uSem);
      float h=hs(id);if(h>uRem)continue;
      float hx=hs(id+17.0),hy=hs(id+51.0);
      vec2 d=vec2((u-k-0.25-0.5*hx)/nc*TAU*cl,P0.y-(f+0.25+0.5*hy)*S);
      float R=S*(0.34+0.42*hs(id+83.0));float q=dot(d,d)/(R*R);
      if(q<1.0){float g=(1.0-q);g*=g;vec2 e=giro(d,(hx>0.5?1.0:-1.0)*(2.4+4.0*hy)*g);P+=vec2((e.x-d.x)/cl,e.y-d.y);}
    }
  }
  return P;
}
float veta(float f,float fw,out float gr){
  gr=vn1(f*19.0)*0.40+mix(0.14,vn1(f*47.0+9.0)*0.28,1.0-smoothstep(0.3,0.9,fw*47.0));
  float a=gr;
  a+=mix(0.10,vn1(f*113.0+5.0)*0.20,1.0-smoothstep(0.3,0.9,fw*113.0));
#ifdef FINO
  a+=mix(0.06,vn1(f*271.0+3.0)*0.12,1.0-smoothstep(0.3,0.9,fw*271.0));
#else
  a+=0.06;
#endif
  return a;
}
// ruido estirado a lo largo de la corriente; cada octava se apaga cuando ya no cabe en un píxel
float hebras(vec3 p,float fw){
  float a=0.5,s=0.0,n=0.0,f=21.0;
  for(int i=0;i<OCT;i++){s+=a*snoise(p)*(1.0-smoothstep(0.35,1.1,fw*f));n+=a;a*=0.56;p=p*2.03+vec3(1.7,9.2,4.1);f*=2.03;}
  return s/n;
}
vec3 enNubes(vec2 P){return aDir(P)*vec3(3.4,10.0,3.4)+uSeed*0.7+vec3(0.0,uTime*0.004,0.0);}
void main(){
  vec3 n=normalize(vObj);
  vec2 P=vec2(atan(n.z,n.x+1e-7),asin(clamp(n.y,-1.0,1.0)));
  float ojo=0.0,muro=0.0,jet=0.0,man=0.0;
  for(int j=uMxCero;j<2;j++)P=polo(P,j==0?1.0:-1.0,j==0?uHexN:uHexS,ojo,jet);
  if(uMan.z>0.0){
    float cl=cos(uMan.y);
    vec2 d=vec2((mod(P.x-uMan.x-uManV*uTime+PI,TAU)-PI)*cl*0.62,P.y-uMan.y);
    float q=dot(d,d)/(uMan.z*uMan.z);
    if(q<1.6){float f=max(0.0,1.0-q/1.6);f*=f;vec2 e=giro(d,uMan.w*f);man=smoothstep(1.0,0.72,q+0.12*sin(atan(e.y,e.x+1e-7)*2.0+q*9.0));P+=vec2((e.x-d.x)/(cl*0.62),e.y-d.y);ojo=max(ojo,smoothstep(0.02,0.0,q)*0.6);}
  }
  int b0=banda(P.y);
  for(int j=uMxCero;j<2;j++){int k=b0-1+j;if(k>=0&&k<NC)P=cadena(P,k,ojo,muro);}
  vec2 P1=P;
  P=remolinos(P);
  vec3 m=aDir(P);
  // nubes altas (nu) y su sombra (nus), desplazada hacia el lado contrario al sol
  float ndl0=dot(n,uSolO);
  vec3 este=normalize(vec3(-n.z,0.0,n.x)+vec3(1e-4,0.0,0.0)),norte=cross(este,n)*-1.0;
  vec2 sh=vec2(dot(uSolO,este)/max(cos(P1.y),0.2),dot(uSolO,norte))*0.030/max(ndl0,0.35);
  vec3 w=vec3(0.0);
  ${ctx.ruidosGLSL([['w.x', 'm*vec3(3.0,6.0,3.0)+uSeed'], ['w.y', 'm*vec3(8.0,16.0,8.0)+uSeed*1.3'], ['nu', 'enNubes(P1)', 'OCN'], ...(baja ? [] : [['nus', 'enNubes(P1+sh)', 'OCN']])])}
  P.y+=uOnda*w.x+uOnda*0.32*w.y;
  // banda de origen y vetas
  float dB=10.0;int iB=0;
  for(int i=0;i<NC;i++){float d=P.y-uBor[i];if(abs(d)<abs(dB)){dB=d;iB=i;}}
  int b=dB>0.0?iB+1:iB,vec=dB>0.0?iB:iB+1;vec4 B=uBan[b];
  float fw=length(vec2(dFdx(P.y),dFdy(P.y)));
  vec3 mm=aDir(vec2(P.x-B.x*uTime+B.y,P.y));
  float hilo=hebras(vec3(mm.x*2.6,P.y*21.0+B.y,mm.z*2.6)+uSeed,fw)*0.5+0.5;
  float gr;float ve=veta(P.y,fw,gr);
  float s=clamp((ve*0.62+hilo*0.55-0.56)*2.1*uVetas+0.5,0.0,1.0);
  float ab=0.5-0.5*clamp(abs(dB)/max(fw*0.8,1e-5),0.0,1.0); // borde suavizado a un píxel
  vec3 cA=mix(uColA[b],uColA[vec],ab),cB=mix(uColB[b],uColB[vec],ab);
  vec3 c=mix(cA,cB,smoothstep(0.42,1.0,s)*(0.35+0.5*B.w));
  c*=0.72+0.5*s;
  // costura entre corrientes: fina, clara por un lado y oscura por el otro
  float an=sqrt(1.9e-4+fw*fw*0.6),kf=0.0138/an;
  float cost=exp(-dB*dB/(an*an))*kf;
  c=mix(c,uChorro,cost*0.30*smoothstep(-an*0.4,an*0.4,dB));c*=1.0-0.32*kf*exp(-pow(abs((dB+0.012)/an),2.0));
  // hebras claras: solo donde la veta se afila
  float heb=smoothstep(0.80,0.98,vn1(P.y*61.0+w.x*1.5+B.y))*(1.0-smoothstep(0.25,0.7,fw*61.0));
  c=mix(c,mix(cB,uChorro,0.5),heb*0.45*B.w);
  c=mix(c,mix(uManC,uManC*0.45,s),man*0.72);
  c=mix(c,uChorro,jet*0.65);
  c*=1.0-0.62*ojo;

  vec3 V=normalize(uCamO-n);float mu=max(dot(n,V),0.0);
  // relieve de las cimas: sigue la pendiente de la veta en pantalla
  vec3 N=mxRelieve(n,vObj,(gr*0.0062+muro*0.006+jet*0.007-ojo*0.006)*smoothstep(0.10,0.45,mu)*(1.0-smoothstep(0.008,0.024,fw)),0.8);
  float lam=max(dot(N,uSolO)*0.86+0.14*ndl0,0.0)*smoothstep(-0.06,0.16,ndl0);
  float um=0.62-uNubes*0.42;
  float alto=smoothstep(um,um+0.34,nu)*(1.0-ojo);
  float somb=0.0;
#ifndef BAJA
  somb=smoothstep(um,um+0.34,nus)*(1.0-alto)*smoothstep(0.0,0.2,ndl0);
#endif
  c=mix(c,uNubeC*(0.80+0.2*nu),alto*0.62);
  c*=1.0-0.42*somb;
  vec3 lit=c*lam*uLightColor*0.92;
  lit+=c*smoothstep(-0.25,0.7,ndl0)*0.045*uLightColor;
  float noche=1.0-smoothstep(-0.14,0.12,ndl0);
  // brillo propio: el calor de abajo asoma por las costuras; en neón, las corrientes encienden de verdad
  float br=cost*0.55+jet*1.1+heb*0.35+muro*0.30;
  lit+=mix(uLuz,uChorro,jet*0.6)*br*uBrillo*(0.10+0.95*noche)*(1.0-0.7*alto);
  lit+=(c*0.045+uLuz*0.012*s)*noche;
  // relámpagos perezosos dentro de los remolinos
  vec3 vr=voronoi(aDir(P1)*vec3(5.0,7.0,5.0)+uSeed*2.0);
  float ti=uTime*0.11+vr.z*37.0;float ci=fract(ti);
  float rayo=step(0.62,hs(vec2(floor(ti),vr.z*91.0)))*smoothstep(0.0,0.02,ci)*exp(-ci*16.0)*(0.7+0.3*cos(ci*160.0));
  lit+=mix(uLuz,vec3(1.0),0.45)*rayo*exp(-vr.x*vr.x*9.0)*smoothstep(0.0,0.35,vr.y-vr.x)*noche*(0.4+0.8*s)*1.1;
  gl_FragColor=vec4(lit,1.0);
  #include <colorspace_fragment>
}`;
    const geo = ctx.track(new THREE.SphereGeometry(1, seg, Math.max(16, seg / 2)));
    const mat = ctx.track(new THREE.ShaderMaterial({
      vertexShader: ctx.SPHERE_VERT, fragmentShader: frag, uniforms,
      defines: { OCT: alta ? 5 : baja ? 2 : 3, OCN: alta ? 4 : baja ? 2 : 3, ...(alta ? { FINO: 1 } : {}), ...(baja ? { BAJA: 1 } : {}) },
    }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'gigante-vortices';
    const giros = [];

    // ---------- Civilización: ciudades globo encadenadas, faros en los ojos de las tormentas y la Tuerca ----------
    const civ = v.civ || 0;
    if (civ >= 1) {
      const rng = ctx.rng;
      // mismas cuentas que hs() en el shader: los faros caen justo en el ojo de cada vórtice
      const fr = (x) => x - Math.floor(x);
      const hs = (x, y) => { let a = fr(x * 0.1031), b = fr(y * 0.1031), c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fr((a + b) * c); };
      const POS = /* glsl */`
vec3 aD(float la,float lo){float c=cos(la);return vec3(c*cos(lo),sin(la),c*sin(lo));}`;
      // --- ciudades globo ---
      const nR = Math.min(v.rutas.length, [0, 1, 2, 3, 4, 5][civ]);
      const porRuta = Math.round([0, 5, 14, 22, 30, 38][civ] * (baja ? 0.5 : 1));
      if (nR && porRuta) {
        const perfil = [[0.02, 1.0], [0.40, 0.93], [0.68, 0.68], [0.72, 0.42], [0.50, 0.14], [0.20, -0.02], [0.18, -0.16], [0.42, -0.20], [0.40, -0.34], [0.05, -0.46]];
        const L = baja ? 5 : alta ? 9 : 7, p = [], nn = [], uv = [], ix = [];
        perfil.forEach(([r, y], i) => {
          const a = perfil[Math.max(0, i - 1)], b = perfil[Math.min(perfil.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          for (let j = 0; j <= L; j++) { const g = (j / L) * Math.PI * 2, c = Math.cos(g), s = Math.sin(g); p.push(r * c, y, r * s); nn.push(-(b[1] - a[1]) / l * c, (b[0] - a[0]) / l, -(b[1] - a[1]) / l * s); uv.push(j / L, i / (perfil.length - 1)); }
        });
        for (let i = 0; i < perfil.length - 1; i++) for (let j = 0; j < L; j++) { const a = i * (L + 1) + j; ix.push(a, a + 1, a + L + 1, a + 1, a + L + 2, a + L + 1); }
        const g = ctx.track(new THREE.InstancedBufferGeometry());
        g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
        const A = [], cab = [], cabB = [];
        for (let i = 0; i < nR; i++) {
          const [lat, vel] = v.rutas[i], f0 = rng.range(0, 6.283);
          // en los niveles bajos la cadena no da la vuelta entera: es un collar con dos cabos sueltos
          const arco = civ >= 4 ? 1 : civ === 3 ? 0.86 : civ === 2 ? 0.55 : 0.2;
          for (let k = 0; k < porRuta; k++) A.push(lat + rng.range(-0.006, 0.006), f0 + (k / porRuta) * Math.PI * 2 * arco, vel, rng.range(0.7, 1.25) * (k % 7 === 0 ? 1.45 : 1));
          const m = baja ? 60 : 180;
          for (let k = 0; k < m; k++) for (const e of [0, 1]) { const u = (k + e) / m; cab.push(lat, f0 + u * Math.PI * 2 * arco * (1 - 1 / porRuta * (arco < 1 ? 1 : 0)), vel); cabB.push(u * porRuta); }
        }
        g.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(A), 4));
        g.instanceCount = A.length / 4;
        const globos = new THREE.Mesh(g, ctx.track(new THREE.ShaderMaterial({
          uniforms: { uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uCivCol: { value: col(v.civColor) }, uTela: { value: col(v.nubeCol) }, uVivo: { value: civ > 1 ? 1 : 0 } },
          vertexShader: /* glsl */`
attribute vec4 aI;uniform float uTime;varying vec3 vN;varying vec2 vUv;varying float vH;varying vec3 vW;
${POS}
void main(){
  float lo=aI.y+aI.z*uTime;vec3 up=aD(aI.x,lo);vec3 e=normalize(vec3(-up.z,0.0,up.x)),no=cross(e,up);
  float h=0.034+0.004*sin(uTime*0.35+aI.y*9.0);
  mat3 B=mat3(e,up,no);vec3 q=up*(1.0+h)+B*(position*0.021*aI.w);
  vN=normalize(mat3(modelMatrix)*(B*normal));vUv=uv;vH=fract(aI.y*7.31);
  vec4 w=modelMatrix*vec4(q,1.0);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;
}`,
          fragmentShader: /* glsl */`
uniform float uTime;uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uCivCol;uniform vec3 uTela;uniform float uVivo;varying vec3 vN;varying vec2 vUv;varying float vH;varying vec3 vW;
void main(){
  vec3 N=normalize(vN),V=normalize(cameraPosition-vW);float d=dot(N,normalize(uLightDir));
  float gajo=step(0.5,fract(vUv.x*4.0+vH));float tela=step(vUv.y,0.53);
  vec3 c=mix(vec3(0.16,0.12,0.13),mix(uTela*0.72,uCivCol*0.62,gajo),tela);
  if(uVivo<0.5)c*=0.45;
  vec3 lit=c*(max(d,0.0)*uLightColor*0.95+0.05);
  float noche=1.0-smoothstep(-0.15,0.35,d);
  float farol=tela*(0.30+0.75*pow(max(dot(N,V),0.0),1.5))*(0.35+0.65*smoothstep(0.0,0.5,vUv.y));
  float vent=step(0.62,vUv.y)*step(0.45,fract(vUv.x*8.0));
  lit+=uCivCol*uVivo*(farol*(0.16+0.85*noche)+vent*(0.5+1.2*noche));
  gl_FragColor=vec4(lit,1.0);
  #include <colorspace_fragment>
}`,
        })));
        globos.name = 'ciudades-globo'; globos.frustumCulled = false; mesh.add(globos);
        if (civ > 1) {
          const lg = ctx.track(new THREE.BufferGeometry());
          lg.setAttribute('position', new THREE.Float32BufferAttribute(cab, 3)); lg.setAttribute('aU', new THREE.Float32BufferAttribute(cabB, 1));
          const cables = new THREE.LineSegments(lg, ctx.track(new THREE.ShaderMaterial({
            uniforms: { uTime: ctx.uTime, uCivCol: { value: col(v.civColor) }, uSolO },
            vertexShader: /* glsl */`
attribute float aU;uniform float uTime;uniform vec3 uSolO;varying float vU;varying float vK;
${POS}
void main(){vec3 up=aD(position.x,position.y+position.z*uTime);float f=abs(fract(aU)-0.5)*2.0;
  vec4 mv=modelViewMatrix*vec4(up*(1.021+0.006*f*f),1.0);vU=aU;vK=clamp(3.2/-mv.z,0.0,1.0)*(1.0-0.6*smoothstep(-0.1,0.4,dot(up,uSolO)));gl_Position=projectionMatrix*mv;}`,
            fragmentShader: /* glsl */`
uniform float uTime;uniform vec3 uCivCol;varying float vU;varying float vK;
void main(){float a=fract(vU*0.5-uTime*0.11),b=fract(-vU*0.5-uTime*0.09+0.3);
  float k=0.16+0.9*exp(-pow(abs((a-0.5)*16.0),2.0))+0.7*exp(-pow(abs((b-0.5)*18.0),2.0));gl_FragColor=vec4(uCivCol*k*vK,1.0);
  #include <colorspace_fragment>
}`,
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
          })));
          cables.name = 'cables'; cables.frustumCulled = false; cables.renderOrder = 4; mesh.add(cables);
        }
      }
      // --- faros ---
      if (civ >= 2) {
        const F = [];
        const esq = (X, sg, cuantos, alto) => { for (let k = 0; k < cuantos; k++) F.push(sg * (Math.PI / 2 - 0.67 * X[0]), ((k + 0.5) / X[2]) * Math.PI * 2, X[1], alto); };
        F.push(Math.PI / 2 - 0.002, 0, v.hexN[1], 0.34);
        esq(v.hexN, 1, civ >= 3 ? 6 : 3, 0.2);
        if (civ >= 4) { F.push(-Math.PI / 2 + 0.002, 0, v.hexS[1], 0.3); esq(v.hexS, -1, v.hexS[2], 0.17); }
        const cads = v.cad.map((c, j) => [c, j]).filter(([c]) => c[0] > 0).sort((a, b) => b[0][1] - a[0][1]).slice(0, [0, 0, 1, 2, 3, 6][civ]);
        for (const [c, j] of cads) for (let k = 0; k < c[0] && F.length < 4 * (baja ? 20 : 64); k++) F.push(v.bordes[j], c[3] + ((k + (hs(k + 31, j * 5 + v.sem) - 0.5) * 0.16) / c[0]) * Math.PI * 2, c[4], 0.13 + 0.06 * hs(k, j));
        // cada faro: columna vertical (dos caras hacia la cámara) + dos haces horizontales que barren
        const p = [], ix = [];
        const quad = (t) => { const o = p.length / 3; p.push(-1, 0, t, 1, 0, t, 1, 1, t, -1, 1, t); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); };
        quad(0); quad(1); quad(2);
        const fg = ctx.track(new THREE.InstancedBufferGeometry());
        fg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); fg.setIndex(ix);
        fg.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(F), 4)); fg.instanceCount = F.length / 4;
        const faros = new THREE.Mesh(fg, ctx.track(new THREE.ShaderMaterial({
          uniforms: { uTime: ctx.uTime, uCamO, uSolO, uCivCol: { value: col(v.civColor) } },
          vertexShader: /* glsl */`
attribute vec4 aI;uniform float uTime;uniform vec3 uCamO;uniform vec3 uSolO;varying vec3 vQ;varying float vK;
${POS}
void main(){
  float lo=aI.y+aI.z*uTime;vec3 up=aD(aI.x,lo);vec3 b=up*1.012;vec3 V=normalize(uCamO-b);vec3 q;
  float noche=1.0-smoothstep(-0.2,0.35,dot(up,uSolO));
  if(position.z<0.5){vec3 s=normalize(cross(up,V));q=b+up*position.y*aI.w+s*position.x*0.020*(1.0-0.35*position.y);}
  else{
    vec3 e=normalize(cross(vec3(0.02,1.0,0.03),up)),no=cross(up,e);float a=uTime*0.45+aI.y*3.0+(position.z-1.0)*3.14159;
    vec3 h=e*cos(a)+no*sin(a);b=up*1.03;vec3 s=normalize(cross(h,V));
    q=b+h*position.y*aI.w*0.62+s*position.x*(0.004+0.020*position.y);
  }
  vQ=vec3(position.xy,position.z);vK=0.40+0.60*noche;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.0);
}`,
          fragmentShader: /* glsl */`
uniform vec3 uCivCol;varying vec3 vQ;varying float vK;
void main(){
  float x=vQ.x,y=vQ.y;vec3 c;
  if(vQ.z<0.5){
    float nuc=exp(-x*x*60.0)*(1.0-y)*(1.0-y)*1.5+exp(-x*x*7.0)*pow(max(1.0-y,0.0),3.0)*0.35;
    float base=exp(-(x*x*9.0+y*y*160.0))*2.2;
    c=mix(uCivCol,vec3(1.0),0.35*exp(-x*x*40.0))*(nuc+base);
  }else c=uCivCol*exp(-x*x*4.5)*(1.0-y)*(1.0-y)*0.42*smoothstep(1.0,0.75,abs(x));
  gl_FragColor=vec4(c*vK,1.0);
  #include <colorspace_fragment>
}`,
          transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
        })));
        faros.name = 'faros'; faros.frustumCulled = false; faros.renderOrder = 5; mesh.add(faros);
      }
      // --- La Tuerca: un marco hexagonal del tamaño del polo que gira con él ---
      if (civ >= 5) {
        const caja = ctx.track(new THREE.BoxGeometry(1, 1, 1));
        const R = 1.17 * Math.sin(v.hexN[0] * 1.1547), alt = 1.17 * Math.cos(v.hexN[0] * 1.1547);
        const tuerca = ctx.track(new THREE.InstancedMesh(caja, ctx.track(new THREE.ShaderMaterial({
          uniforms: { uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uCivCol: { value: col(v.civColor) }, uLuz: { value: col(v.chorro) } },
          vertexShader: /* glsl */`varying vec3 vN;varying vec3 vP;varying vec3 vS;void main(){mat4 m=modelMatrix*instanceMatrix;vN=normalize(mat3(m)*normal);vS=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vP=position*vS;gl_Position=projectionMatrix*viewMatrix*(m*vec4(position,1.0));}`,
          fragmentShader: /* glsl */`
uniform float uTime;uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uCivCol;uniform vec3 uLuz;varying vec3 vN;varying vec3 vP;varying vec3 vS;
float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
void main(){
  float d=max(dot(normalize(vN),normalize(uLightDir)),0.0);
  vec2 g=vec2(vP.x*130.0,(vP.y+vP.z)*260.0);float ve=mix(0.12,step(0.72,h1(floor(g)))*step(0.25,fract(g.x))*step(0.3,fract(g.y)),1.0-smoothstep(0.4,1.2,fwidth(g.x)));
  float junta=smoothstep(0.03,0.0,abs(fract(vP.x*16.0)-0.5));
  vec3 c=vec3(0.13,0.125,0.16)*(d*uLightColor+0.06)*(1.0-0.5*junta)+uCivCol*ve*0.9;
  float bor=smoothstep(0.42,0.5,max(abs(vP.y)/vS.y,abs(vP.z)/vS.z));
  c+=uLuz*bor*(0.07+1.0*exp(-pow(abs((fract(vP.x*0.9-uTime*0.06)-0.5)*7.0),2.0)));
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`,
        })), 30));
        const O = new THREE.Object3D(); let k = 0;
        for (const [dr, dy, g] of [[1.0, 0, 0.024], [1.16, 0.075, 0.013]]) for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2, rr = R * dr, ap = rr * Math.cos(Math.PI / 6);
          O.position.set(Math.cos(a) * ap, alt + dy, Math.sin(a) * ap); O.rotation.set(0, Math.PI / 2 - a, 0); O.scale.set(rr + g * 0.6, g, g * 0.8); O.updateMatrix(); tuerca.setMatrixAt(k++, O.matrix);
        }
        const A0 = new THREE.Vector3(), B0 = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0);
        for (let i = 0; i < 6; i++) for (const w of [-0.5, 0, 0.5]) {
          const a = ((i + 0.5) / 6) * Math.PI * 2, b = a + w * 0.4;
          A0.set(Math.cos(b) * R * (w ? 0.93 : 1), alt, Math.sin(b) * R * (w ? 0.93 : 1)); B0.set(Math.cos(a) * R * 1.16, alt + 0.075, Math.sin(a) * R * 1.16);
          O.position.copy(A0).add(B0).multiplyScalar(0.5); O.quaternion.setFromUnitVectors(X, B0.clone().sub(A0).normalize()); O.scale.set(A0.distanceTo(B0), 0.007, 0.007); O.updateMatrix(); tuerca.setMatrixAt(k++, O.matrix);
        }
        tuerca.count = k; tuerca.name = 'la-tuerca'; tuerca.frustumCulled = false;
        // las esquinas del marco caen sobre las esquinas de la corriente en chorro
        const eje = new THREE.Group(); eje.add(tuerca); mesh.add(eje);
        giros.push((t) => { eje.rotation.y = -(v.hexN[1] * t); });
      }
    }

    mesh.onBeforeRender = (_r, _s, camera) => { mesh.worldToLocal(uCamO.value.setFromMatrixPosition(camera.matrixWorld)); };
    const q = new THREE.Quaternion();
    function update(dt, t) {
      for (const f of giros) f(t || 0);
      mesh.getWorldQuaternion(q).invert();
      uSolO.value.copy(ctx.lightDir).applyQuaternion(q).normalize();
    }
    return { root: mesh, mesh, update };
  },
};

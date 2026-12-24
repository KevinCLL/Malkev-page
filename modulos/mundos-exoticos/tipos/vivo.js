// Planeta vivo · equipo B ("vida")
// Una criatura del tamaño de un mundo: piel de melocotón con luz bajo la superficie, venas que laten,
// respiración lenta y ojos de verdad (globo, córnea que refracta, iris con fibras y profundidad, párpados
// con pliegue y pestañas) que buscan a quien mira. La cara vive en `fixed` y se desliza hacia la cámara;
// la piel (`root`) gira despacio por debajo. Todo se ilumina en el marco fijo del planeta (uCam, uL).

const PALETAS = [
  { id: 'lavanda', nombre: 'lavanda', peso: 14, piel: [0x6c50ad, 0xa78bdf, 0xdccbf8], sub: 0xff7fa6, vena: 0x7a4fc4, glow: [0xb48aff, 0x7cecff], mof: 0xff7fb0, pest: 0x24143f, atmo: 0xa98cff, warm: 0xff8f8a, iris: ['miel', 'laguna', 'menta'] },
  { id: 'indigo', nombre: 'anochecer', peso: 11, piel: [0x2a2368, 0x4d43a0, 0x8b80d8], sub: 0xc45cf0, vena: 0x7a6cff, glow: [0x7f9bff, 0xff8fe6], mof: 0xe070e8, pest: 0x0e0a28, atmo: 0x7a7cff, warm: 0xd878e8, iris: ['miel', 'laguna', 'frambuesa'] },
  { id: 'coral', nombre: 'coral', peso: 15, piel: [0xc05262, 0xff9480, 0xffdcc4], sub: 0xff8a70, vena: 0xe0607a, glow: [0xffb27c, 0xff86c6], mof: 0xff5f74, pest: 0x431522, atmo: 0xff9c8c, warm: 0xffb060, iris: ['laguna', 'menta', 'violeta'] },
  { id: 'menta', nombre: 'menta', peso: 14, piel: [0x2f8a7c, 0x7fd0b4, 0xd2f5de], sub: 0xffa07c, vena: 0x2f9c98, glow: [0x6cffd0, 0xfff09a], mof: 0xff9f8c, pest: 0x0f3a38, atmo: 0x86efc8, warm: 0xffc08a, iris: ['violeta', 'miel', 'frambuesa'] },
  { id: 'crema', nombre: 'crema', peso: 14, piel: [0xc98a68, 0xf6d3ac, 0xfff3e0], sub: 0xff9a7c, vena: 0xd89a80, glow: [0xffcf8a, 0xff9ab0], mof: 0xff8a7a, pest: 0x4a2a20, atmo: 0xffdcb0, warm: 0xff9468, iris: ['violeta', 'laguna', 'menta'] },
  { id: 'cielo', nombre: 'cielo de verano', peso: 12, piel: [0x3a6fb8, 0x86bcea, 0xdaf0ff], sub: 0xff9ac0, vena: 0x4a84d8, glow: [0x86d8ff, 0xffb8f0], mof: 0xff9cc0, pest: 0x142a52, atmo: 0x8cc8ff, warm: 0xffa890, iris: ['miel', 'frambuesa', 'violeta'] },
  { id: 'chicle', nombre: 'orquídea', peso: 10, piel: [0x9a3f92, 0xe088cc, 0xffd4ee], sub: 0xff5a94, vena: 0xb04cc0, glow: [0xff8fe8, 0x9ad0ff], mof: 0xff6a9c, pest: 0x3a1038, atmo: 0xf09ae0, warm: 0xff9a8c, iris: ['menta', 'laguna', 'miel'] },
  { id: 'mandarina', nombre: 'mandarina', peso: 10, piel: [0xb4541e, 0xf6a04c, 0xffe0a4], sub: 0xff8a50, vena: 0xe87a3c, glow: [0xffcc6c, 0xff92a4], mof: 0xff5a4a, pest: 0x42200c, atmo: 0xffb878, warm: 0xff6a50, iris: ['laguna', 'violeta', 'menta'] },
];

const IRIS = {
  miel: { nombre: 'miel con motas de sol', c: [0xffe28a, 0xd07a1e, 0x4a1f10] },
  laguna: { nombre: 'azul laguna', c: [0xc4fbff, 0x1f86d8, 0x0c2258] },
  menta: { nombre: 'verde menta', c: [0xe6ffb4, 0x24a878, 0x083a34] },
  violeta: { nombre: 'violeta nebulosa', c: [0xffb0ea, 0x7440d8, 0x220c54] },
  frambuesa: { nombre: 'frambuesa con chispas', c: [0xffd09a, 0xd63a70, 0x4c0c2c] },
};

const VARIANTES = [
  { id: 'ciclope', nombre: 'Un solo ojo', peso: 34 },
  { id: 'ojitos', nombre: 'Ojitos curiosos', peso: 24 },
  { id: 'dormido', nombre: 'Dormilón', peso: 20 },
  { id: 'sonrisa', nombre: 'Sonrisa luminosa', peso: 22 },
];

const APENDICES = {
  terciopelo: 'solo pelusa de melocotón', cilios: 'pradera de cilios', ajolote: 'branquias de ajolote',
  antenas: 'dos antenas con farol', flequillo: 'flequillo de anémona',
};
const MOTIVOS = ['pecas', 'lunares', 'rayas de siesta', 'constelaciones'];

export default {
  id: 'vivo',
  nombre: 'Planeta vivo',
  familia: 'vida',
  zonas: ['habitable', 'exterior'],
  peso: 5,
  descripcionCorta: 'Respira, late y te mira: un mundo que es, él mismo, alguien.',
  epitetos: ['el Curioso', 'de Ojos Grandes', 'Pestañeante', 'el Tierno', 'de la Mirada Lenta', 'el Dormilón', 'de los Mofletes', 'Palpitante', 'el Bonachón'],
  radioKm: [2200, 7600],
  lunas: [0, 3],
  lunaPesos: { exotica: 4, rocosa: 3, oceano: 2, helada: 1 },
  civilizacion: [34, 12, 20, 16, 11, 7],
  zonasGravedad: ['oscilante', 'ligera', 'oscilante'], // respira: la gravedad también

  spec(rng, base) {
    const VA = rng.weighted(VARIANTES.map(x => [x, x.peso]));
    let P = rng.weighted(PALETAS.map(x => [x, x.peso]));
    const t0 = base.temperatura;
    if (t0 != null && t0 < -25 && rng.chance(0.6)) { const id = rng.pick(['cielo', 'indigo', 'lavanda']); P = PALETAS.find(p => p.id === id); } // la tirada va fuera: dentro del find saldría otra por paleta
    if (t0 != null && t0 > 45 && rng.chance(0.6)) { const id = rng.pick(['mandarina', 'coral', 'crema']); P = PALETAS.find(p => p.id === id); } // la tirada va fuera: dentro del find saldría otra por paleta
    const irisId = rng.pick(P.iris);
    const ap = rng.weighted({
      ciclope: [['terciopelo', 26], ['cilios', 24], ['ajolote', 18], ['antenas', 16], ['flequillo', 16]],
      ojitos: [['terciopelo', 34], ['cilios', 34], ['flequillo', 14], ['antenas', 18]],
      dormido: [['terciopelo', 30], ['cilios', 22], ['ajolote', 24], ['flequillo', 24]],
      sonrisa: [['terciopelo', 24], ['cilios', 18], ['ajolote', 28], ['antenas', 18], ['flequillo', 12]],
    }[VA.id]);
    const motivo = rng.weighted([[0, 32], [1, 26], [2, 20], [3, 22]]);

    // ---- ojos: posición en la cara (yaw, pitch en rad), radio, saliente, aperturas (rad), forma ----
    const ojos = [];
    const ojo = (yaw, pitch, a, extra = {}) => ojos.push({
      yaw, pitch, a, sal: a * rng.range(0.27, 0.33) + 0.012, ti: rng.range(0.6, 0.68),
      up: rng.range(0.86, 0.98), lo: rng.range(0.44, 0.52), xc: rng.range(0.80, 0.86), f0: -0.24, cur: rng.range(0.05, 0.18), inc: 0,
      pes: 0, lp: rng.range(0.36, 0.5), iris: irisId, fase: rng.range(3.4, 6.2), per: rng.range(4.2, 7.5), ...extra,
    });
    let boca = null;
    const lado = rng.sign();
    if (VA.id === 'ciclope') {
      ojo(0, 0.04, rng.range(0.47, 0.56), { pes: rng.int(9, 13), ti: rng.range(0.62, 0.7) });
      if (rng.chance(0.5)) boca = { w: rng.range(0.1, 0.16), y: -0.66, c: rng.range(1.2, 2.2), g: 0.012, ab: 0 };
    } else if (VA.id === 'ojitos') {
      ojo(0, 0.02, rng.range(0.25, 0.31), { pes: rng.int(5, 7), ti: 0.72 });
      const n = rng.int(5, 8);
      let guard = 0;
      while (ojos.length < n && guard++ < 400) {
        const a = rng.range(0.1, 0.22), be = rng.range(0.35, 1.35), ga = rng() * Math.PI * 2;
        const yaw = be * Math.cos(ga), pitch = be * Math.sin(ga) * 0.95;
        if (Math.abs(pitch) > 1.15) continue;
        const ok = ojos.every(o => {
          const c = Math.sin(o.pitch) * Math.sin(pitch) + Math.cos(o.pitch) * Math.cos(pitch) * Math.cos(o.yaw - yaw);
          return Math.acos(Math.min(1, c)) > (o.a + a) * 1.42;
        });
        if (ok) ojo(yaw, pitch, a, { sal: a * rng.range(0.5, 0.85) + 0.02, tor: 0.42, pes: a > 0.16 ? rng.int(3, 5) : 0, ti: rng.range(0.72, 0.82), up: rng.range(1.0, 1.16), lo: rng.range(0.5, 0.62), xc: 0.88, iris: rng.chance(0.3) ? rng.pick(P.iris) : irisId });
      }
    } else if (VA.id === 'dormido') {
      const dos = rng.chance(0.55);
      const cerrado = { f0: rng.range(-0.46, -0.36), cur: rng.range(0.85, 1.1), pes: rng.int(8, 11), lp: rng.range(0.42, 0.52), cerrado: 1 };
      if (dos) { const a = rng.range(0.27, 0.33), s = rng.range(0.42, 0.5); ojo(-s, 0.06, a, { ...cerrado, sal: a * 0.24 }); ojo(s, 0.06, a, { ...cerrado, sal: a * 0.24, fase: ojos[0].fase, per: ojos[0].per }); }
      else ojo(0, 0.04, rng.range(0.44, 0.52), { ...cerrado, pes: rng.int(10, 14) });
      boca = { w: rng.range(0.07, 0.11), y: dos ? -0.3 : -0.62, c: rng.range(1.8, 3.0), g: 0.011, ab: 0 };
    } else {
      const a = rng.range(0.23, 0.30), s = rng.range(0.42, 0.52), feliz = rng.chance(0.3);
      const e = feliz ? { up: 0.80, lo: 0.62, f0: 0.20, cur: -0.95, pes: rng.int(4, 6), ti: 0.74, lp: 0.42, cerrado: 2 } : { pes: rng.int(3, 6), ti: 0.74, up: 1.0, lo: 0.44, cur: rng.range(-0.1, 0.1) };
      ojo(-s, 0.2, a, { ...e }); ojo(s, 0.2, a, { ...e, fase: ojos[0].fase, per: ojos[0].per, ti: ojos[0].ti, up: ojos[0].up, lo: ojos[0].lo, xc: ojos[0].xc, cur: ojos[0].cur, sal: ojos[0].sal, lp: ojos[0].lp });
      boca = rng.chance(0.62) ? { w: rng.range(0.28, 0.42), y: rng.range(-0.38, -0.3), c: rng.range(0.7, 1.15), g: 0.012, ab: 0, cuentas: rng.int(9, 15) }
        : { w: rng.range(0.15, 0.22), y: rng.range(-0.27, -0.22), c: rng.range(0.7, 1.2), g: 0.012, ab: rng.range(0.11, 0.16) };
    }
    const dosOjos = ojos.length === 2;
    const mof = VA.id === 'ojitos' ? { x: 0.52, y: -0.42, r: 0.17 } : dosOjos ? { x: Math.sin(ojos[1].yaw) + ojos[1].a * 0.75, y: ojos[1].pitch - ojos[1].a * 1.15 - 0.06, r: 0.16 } : { x: ojos[0].a * 1.12, y: -ojos[0].a * 1.08, r: 0.17 };
    mof.manga = rng.chance(0.45) ? 1 : 0;

    const respira = +rng.range(6, 9).toFixed(1), latidos = Math.round(rng.range(18, 42));
    const estado = VA.id === 'dormido' ? rng.pick(['soñando con el mar', 'roncando en voz muy baja', 'en el tercer sueño, el bueno'])
      : rng.pick(['curioso', 'de buen humor', 'intrigado contigo', 'contento sin motivo', 'tímido, pero se le pasa', 'con ganas de jugar']);
    const desc = [
      '{nombre} respira. Una vez cada pocos segundos el horizonte sube un palmo y vuelve a bajar, como un gato dormido al sol.',
      'No es que haya vida en {nombre}: es que {nombre} está vivo, y te ha visto llegar.',
      'La piel de {nombre} es suave como la de un melocotón y sigue tibia toda la noche. En {lugar} se oye un corazón del tamaño de una montaña, despacito.',
      'Cuando la nave pasa por delante, la pupila se ensancha. El ordenador de a bordo lo llama «fototropismo»; Tuerca, «caerle bien a alguien».',
      'En {lugar} hay pecas luminosas que se encienden cuando el planeta está contento. Casi siempre están encendidas.',
      'Los mapas de {nombre} incluyen una cordillera de pestañas, dos mofletes y una nota al margen: «por favor, limpiarse los pies antes de aterrizar».',
      'Los geólogos se rindieron pronto con {nombre} y mandaron a un pediatra, a un filósofo y a alguien que sabe silbar.',
    ];
    if (VA.id === 'ciclope') desc.push('Tiene un solo ojo, enorme y amable, y lo usa para mirar una cosa cada vez, con toda la atención del mundo. Hoy te ha tocado a ti.');
    if (VA.id === 'ojitos') desc.push('Los ojitos de {nombre} se pelean por verte primero: unos se asoman al horizonte, otros se ponen de puntillas y uno, siempre el mismo, parpadea tarde.');
    if (VA.id === 'dormido') desc.push('Duerme desde hace siglos con una sonrisa pequeña, y sus sueños salen flotando como pompas de luz. Se ruega orbitar en zapatillas.');
    if (VA.id === 'sonrisa') desc.push('Sonríe con una luz que se ve desde tres sistemas de distancia. Los pilotos cansados cambian de ruta solo para pasar por delante.');

    const civDescripcion = [
      'Nadie vive encima; con el planeta ya sois dos.',
      'Quedan casitas vacías y algún farolillo que el propio planeta procura no apagar al parpadear.',
      'Aldeas de cúpulas pequeñas en los mofletes, unidas por caminos de farolillos.',
      'Ciudades cálidas alrededor de los ojos y un farol colgado en la punta de cada pestaña.',
      VA.id === 'dormido' ? 'Flotas de barcas-farol y, en órbita, un móvil de cuna a medio montar.' : 'Flotas de barcas-farol y, en órbita, unas gafas a medio construir.',
      VA.id === 'dormido' ? 'Un móvil de cuna orbital, con estrellas del tamaño de islas, gira para que no se despierte.' : 'Han construido unas gafas orbitales para su planeta, y le quedan estupendas.',
    ];

    const lugares = ['el Valle del Párpado', 'la Cordillera de las Pestañas', 'el Moflete Norte', 'la Llanura de las Pecas', 'la Comisura del Alba', 'el Lago Lagrimal', 'la Colina del Hoyuelo'];
    const pal = P;
    const vari = VA.id;
    const superficie = {
      caminable: true, plataforma: null, suelo: 'carne suave',
      paleta: [P.piel[0], P.piel[1], P.piel[2], P.sub, P.glow[0]],
      rugosidad: 0.16, relieve: +rng.range(0.18, 0.34).toFixed(2),
      biomas: ['colinas que respiran', 'pradera de pelusa', ap === 'cilios' ? 'bosque de cilios' : 'valle de los pliegues', 'charcas lagrimales'],
      liquido: { tipo: 'agua salada y tibia', color: IRIS[irisId].c[1], nivel: 0.14 },
      cielo: { dia: P.atmo, horizonte: P.piel[2], noche: 0x0c0818, estrellasDeDia: false },
      niebla: { color: P.piel[2], densidad: 0.22 }, luzAmbiente: P.piel[0],
      emisivo: { color: P.glow[0], intensidad: 0.45 },
      flora: ap === 'flequillo' ? ['zarcillos de anémona', 'flores de pestaña'] : ap === 'cilios' ? ['juncos de cilio con punta luminosa', 'bulbos tibios'] : ['hierba de pelusa', 'bulbos tibios', 'flores de pestaña'],
      rocas: ['cantos de lunar', 'arcos de pestaña', 'cúpulas de las aldeas cosquilleras', 'torres farol'],
      particulas: vari === 'dormido' ? ['burbujas de sueño', 'luciérnagas'] : ['polen', 'luciérnagas'],
      clima: ['brisa que entra y sale', 'niebla de aliento tibio'],
      sonido: ['latido lento', 'respiración del horizonte', vari === 'dormido' ? 'ronquido muy suave' : 'ronroneo subterráneo'],
      fauna: ['pastadores de pelusa', 'voladores pequeños', 'reptantes con cosquillas'],
      vida: +rng.range(0.45, 0.7).toFixed(2),
    };

    return {
      meta: {
        temperatura: Math.round(t0 ?? rng.range(16, 37)), gravedad: +rng.range(0.4, 0.95).toFixed(2), duracionDia: +rng.range(20, 60).toFixed(1),
        habitabilidad: Math.round(rng.range(46, 82)),
        atmosfera: rng.pick(['tibia y húmeda, con olor a siesta', 'de nitrógeno y oxígeno, templada como un aliento', 'suave, con polen y un poco de ronroneo']),
        descripcion: desc, lugares, civDescripcion,
        leyendas: [
          'Dicen que si le cuentas un secreto en {lugar}, el planeta lo guarda; y que si es gracioso, esa noche hay un temblor muy pequeño, de risa contenida.',
          'Cuenta la bitácora que una vez estornudó, y que por eso hay una piedra en órbita donde antes no había ninguna.',
          'Hay quien le ha echado un concurso de miradas a {nombre}. El récord está en once horas; ganó el planeta, y luego pidió la revancha con un parpadeo.',
          'Alguien le proyectó una película en la niebla de {lugar}. Solo parpadeó en los créditos.',
          'En {lugar} alguien dejó abierto un libro del tamaño de un campo de fútbol; cada mañana aparece una página más adelante.',
        ],
        civFrases: [
          'Sus habitantes se llaman a sí mismos «cosquilleros»: rascan la espalda del mundo en turnos de ocho horas, y el mundo se lo agradece con buen tiempo.',
          'Cuelgan farolillos de las pestañas en las fiestas y los apagan uno a uno cuando el planeta bosteza.',
          'El mayor proyecto de su historia son unas gafas. Tardaron tres siglos en graduarlas, y la primera noche el planeta vio nítidas las estrellas y lloró un lago.',
          'En las aldeas del moflete la temperatura sube cuando alguien le dice un piropo al planeta; por eso en invierno organizan recitales.',
          'Su juego de mesa nacional se juega sobre un tablero que respira: hay que mover justo antes de que se inclinen las fichas.',
        ],
        extras: {
          'Variante': VA.nombre,
          'Color de ojos': IRIS[irisId].nombre + (vari === 'dormido' ? ' (lo sabemos por una siesta mal calculada)' : ''),
          'Ritmo': `${latidos} latidos por hora y una respiración cada ${String(respira).replace('.', ',')} s`,
          'Estado de ánimo': estado,
        },
        superficie,
      },
      visual: {
        variante: vari, pal, ap, motivo, ojos, boca, mof, iris: IRIS, estrellas: rng.chance(0.5) ? 1 : 0,
        ox: lado * (vari === 'ciclope' || vari === 'dormido' ? rng.range(0.1, 0.24) : rng.range(0.04, 0.16)), oy: vari === 'ciclope' ? rng.range(-0.02, 0.1) : rng.range(-0.04, 0.06),
        giro: lado * rng.range(-0.05, 0.2), respira, latido: rng.range(0.5, 0.64), ventas: rng.range(0.7, 1.2),
        seed3: [rng.range(-30, 30), rng.range(-30, 30), rng.range(-30, 30)],
        atmo: null, // el halo va detrás del cuerpo: delante velaría el brillo húmedo de los ojos
        radioGravedad: 1.2,
        rings: ap === 'terciopelo' ? 0.05 : 0, ringHue: 0.8,
        extent: { terciopelo: 1.1, cilios: 1.12, ajolote: 1.32, antenas: 1.36, flequillo: 1.22 }[ap],
        spin: rng.range(0.008, 0.016) * rng.sign(), tilt: rng.range(-0.18, 0.18),
        civColor: rng.pick([0xffc46b, 0xffd98a, 0xffb070]), noOrbitalCiv: true,
      },
    };
  },

  *build(v, ctx) { // los yield reparten la construcción en trozos cortos (generatePlanetPorPasos)
    const { THREE, track, rng, detail } = ctx;
    const baja = detail.nivel === 'baja', media = detail.nivel === 'media';
    const P = v.pal, NE = v.ojos.length, civ = v.civ | 0;
    const C = (h) => new THREE.Color(h);
    const V3 = THREE.Vector3;
    const root = new THREE.Group(), fixed = new THREE.Group();
    fixed.name = 'cara';
    const GR = 0.105; // grosor del párpado (en radios del globo)

    // ------------------------------------------------------------------ uniforms compartidos
    const U = {
      uTime: ctx.uTime, uLightColor: ctx.uLightColor,
      uCam: { value: new V3(0, 0, 4) }, uL: { value: new V3(1, 0, 0) }, uCDer: { value: new V3(1, 0, 0) }, uCArr: { value: new V3(0, 1, 0) },
      uR2F: { value: new THREE.Matrix3() }, uCara: { value: new THREE.Matrix3() },
      uMarco: { value: v.ojos.map(() => new THREE.Matrix3()) }, uMarcoB: { value: v.ojos.map(() => new THREE.Matrix3()) }, uCentro: { value: v.ojos.map(() => new V3()) },
      uOjo: { value: v.ojos.map(o => new THREE.Vector4(1 + o.sal - o.a, o.a, o.up, o.lo)) },
      uForma: { value: v.ojos.map(o => new THREE.Vector4(o.xc, o.f0, o.cur, o.inc)) },
      uMira: { value: v.ojos.map(() => new THREE.Vector4(0, 0, 1, 0.4)) },
      uCuenca: { value: v.ojos.map(o => {
        const a = o.a, d = 1 + o.sal - a, b = a * (1 + GR + 0.015);
        const ai = Math.acos(Math.min(1, Math.max(-1, (1 + d * d - b * b) / (2 * d))));   // donde el párpado corta la esfera
        const gi = Math.atan2(Math.sin(ai), Math.cos(ai) - d);                            // lo mismo, visto desde el centro del globo
        const am = Math.asin(Math.min(0.99, b / d)), sa = Math.min(1, Math.max(0, (o.sal / a - 0.32) / 0.4));
        const mx = 1.12 + 0.5 * sa;                                                            // en los saltones el párpado asoma más
        return new THREE.Vector4(Math.min(mx, gi * 0.95), Math.min(mx, gi * (0.86 + 0.08 * sa)), Math.min(mx, gi * 0.93), Math.max(ai * 1.3, am * 0.9) + 0.06 + a * (0.1 + 0.7 * sa));
      }) },
      uSeed: { value: new V3(...v.seed3) },
      uP0: { value: C(P.piel[0]) }, uP1: { value: C(P.piel[1]) }, uP2: { value: C(P.piel[2]) }, uSub: { value: C(P.sub) }, uVena: { value: C(P.vena) },
      uGlowA: { value: C(P.glow[0]) }, uGlowB: { value: C(P.glow[1]) }, uMofC: { value: C(P.mof) },
      uMof: { value: new THREE.Vector4(v.mof.x, v.mof.y, v.mof.r, v.mof.manga) },
      uBoca: { value: v.boca ? new THREE.Vector4(v.boca.w, v.boca.y, v.boca.c, v.boca.g) : new THREE.Vector4(0, 0, 0, 0) }, uBocaAb: { value: v.boca ? v.boca.ab : 0 }, uCuentas: { value: v.boca?.cuentas || 0 },
      uLatido: { value: v.latido }, uVenas: { value: v.ventas }, uCiv: { value: civ }, uCivColor: { value: C(v.civColor) },
      uIrisGlow: { value: C(IRIS[v.ojos[0].iris].c[1]) }, uPx: { value: 300 }, uAtmo: { value: C(P.atmo) }, uWarm: { value: C(P.warm) },
      uSuave: { value: v.ojos.map(o => { const sa = Math.min(1, Math.max(0, (o.sal / o.a - 0.32) / 0.4)); return new THREE.Vector2(o.a * (0.26 + 0.5 * sa), o.cerrado === 2 ? 0.12 : 1 - 0.85 * sa); }) },
    };

    // ------------------------------------------------------------------ GLSL común
    const OJOS_GLSL = /* glsl */`
      #define NE ${NE}
      #define GR ${GR.toFixed(4)}
      uniform mat3 uMarco[NE]; uniform mat3 uMarcoB[NE]; uniform vec3 uCentro[NE]; uniform vec4 uOjo[NE]; uniform vec4 uForma[NE]; uniform vec4 uMira[NE]; uniform vec4 uCuenca[NE]; uniform vec2 uSuave[NE];
    `;
    // ángulo (alrededor del eje horizontal del ojo) de los bordes superior e inferior en la columna x
    const BORDES_GLSL = /* glsl */`
      vec2 bordes(vec4 F, vec2 ap, float x){
        float k = x / F.x; float c = pow(max(1.0 - k * k, 0.0), 0.42);
        float f0 = F.y + F.z * x * x + F.w * x;
        return vec2(f0 + ap.x * c, f0 - ap.y * c);
      }`;
    const PIEL_DECL = /* glsl */`
      uniform vec3 uCam; uniform vec3 uL; uniform vec3 uLightColor; uniform float uTime; uniform vec3 uSeed;
      uniform vec3 uP0; uniform vec3 uP1; uniform vec3 uP2; uniform vec3 uSub; uniform vec3 uVena; uniform vec3 uGlowA; uniform vec3 uGlowB; uniform vec3 uMofC;
      uniform vec4 uMof; uniform vec4 uBoca; uniform float uBocaAb; uniform float uCuentas; uniform float uLatido; uniform float uVenas; uniform mat3 uCara; uniform vec3 uIrisGlow;
      uniform float uCiv; uniform vec3 uCivColor;
      varying vec3 vF; varying vec3 vNf; varying vec3 vR; varying vec4 vPl;
    `;
    const PIEL_GLSL = /* glsl */`
      ${ctx.NOISE_GLSL}
      float mxDetalle(vec3 p, float f){ return 1.0 - smoothstep(0.35, 0.9, length(fwidth(p)) * f); }
      float latido(float x){ float f = fract(x); return smoothstep(0.0, 0.16, f) * exp(-f * 5.0) * 1.9 + smoothstep(0.18, 0.32, f) * exp(-(f - 0.18) * 7.0) * 1.0; }  // pum… pum
      void main(){
        vec3 n = normalize(vR), dF = normalize(vF), Ng = normalize(vNf), N = Ng, V = normalize(uCam - vF), L = uL;
        vec3 fc = dF * uCara;                                    // x derecha, y arriba, z hacia fuera de la cara
        float dc = acos(clamp(fc.z, -1.0, 1.0));
        vec3 p = n * 1.35 + uSeed;
        // w1 y w2: deformación; tono: manchas; r1 y r2: venas; pel: pelusa; vm: dibujo de la piel; vp: pecas
        ${ctx.ruidosGLSL([['w1', 'p'], ['w2', 'p+vec3(7.3,2.1,4.4)'], ['tono', 'p*0.9+0.12*vec3(w2,w1,w2)+2.0', 'OCT'], ['r1', '(p+0.30*vec3(w1,w2,w1*w2))*1.35+3.0'], ['r2', '(p+0.30*vec3(w1,w2,w1*w2))*2.8-5.0'], ['pel', 'n*60.0']])}
        ${ctx.celdasGLSL([['vm', 'MOTIVO==1?n*2.7+uSeed*0.3+0.16*vec3(w2,w1,w2):vec3(n.x,n.y*1.5,n.z)*4.6+0.35*vec3(w1,w2,w1)+uSeed*0.3', 'MOTIVO==1||MOTIVO==3'], ['vp', 'n*15.0+uSeed']])}
        tono = tono * 0.5 + 0.5;

        // ---- venas bajo la piel, con el latido viajando desde la cara ----
        float vena = exp(-r1 * r1 * 95.0) + 0.55 * exp(-r2 * r2 * 60.0) * exp(-r1 * r1 * 7.0) * smoothstep(-0.5, 0.3, w2);
        vena *= uVenas;
        float pulso = latido(uTime * uLatido - dc * 0.42);

        // ---- color base ----
        vec3 alb = mix(uP1, uP2, smoothstep(0.40, 0.95, tono + 0.10 * w1) * 0.85);
        alb = mix(alb, mix(uP0, uP1, 0.45), smoothstep(0.50, 0.12, tono) * 0.70);
        float brillo = 0.0;                                      // bioluminiscencia (0..1+)
        vec3 cBri = uGlowA;
        #if MOTIVO == 1
          float lun = smoothstep(0.40, 0.33, vm.x) * step(0.42, vm.z) * smoothstep(0.25, 0.75, dc);
          alb = mix(alb, mix(uP0, uVena, 0.35), lun * 0.62);
          brillo += lun * 0.10 + smoothstep(0.045, 0.0, abs(vm.x - 0.385)) * step(0.42, vm.z) * smoothstep(0.25, 0.75, dc) * 0.4;
        #elif MOTIVO == 2
          float ra = sin((n.y * 7.0 + 1.6 * w1 + 0.5 * w2) * 2.2);
          float ry = smoothstep(0.12, 0.7, ra) * smoothstep(0.45, 1.0, dc);
          alb = mix(alb, mix(uP0, uVena, 0.25), ry * 0.5);
          brillo += smoothstep(0.90, 1.0, ra) * smoothstep(0.45, 1.0, dc) * 0.32;
        #elif MOTIVO == 3
          float tam = 0.10 + 0.13 * fract(vm.z * 7.1), est = smoothstep(tam, tam * 0.62, vm.x) * step(0.22, vm.z);
          float halo = exp(-vm.x * vm.x * 26.0) * step(0.22, vm.z);
          alb = mix(alb, mix(uP2, uGlowA, 0.25), est * 0.75);
          brillo += est * (0.42 + 0.8 * step(0.7, vm.z)) + halo * 0.12; cBri = mix(uGlowA, uGlowB, step(0.62, vm.z));
        #endif
        // pecas: sobre los mofletes y salpicadas
        vec2 mj = (vec2(abs(fc.x), fc.y) - uMof.xy) / vec2(1.25, 0.9);
        float dm = length(mj) / uMof.z;
        float frente = smoothstep(-0.05, 0.25, fc.z);
        float moflete = (1.0 - smoothstep(0.15, 1.25, dm)) * frente;
        float peca = smoothstep(0.27, 0.12, vp.x) * step(0.45, vp.z) * clamp((1.0 - smoothstep(0.8, 1.9, dm)) * frente + smoothstep(0.35, 0.75, w1) * 0.7, 0.0, 1.0) * mxDetalle(n, 15.0);
        alb = mix(alb, mix(uP0, uSub, 0.4), peca * 0.5);
        alb = mix(alb, uMofC, moflete * 0.55);
        // rayitas de rubor de manga
        if (uMof.w > 0.5) {
          vec2 h = mj * mat2(0.94, 0.34, -0.34, 0.94);
          float ray = smoothstep(0.16, 0.05, abs(fract(h.x / uMof.z * 1.55 + 0.5) - 0.5)) * step(abs(h.x) / uMof.z, 0.95) * smoothstep(0.62, 0.45, abs(h.y) / uMof.z) * frente;
          alb = mix(alb, uMofC * vec3(0.85, 0.55, 0.62), ray * 0.6); brillo += ray * 0.0;
        }
        alb = mix(alb, uVena, clamp(vena, 0.0, 1.0) * 0.20);

        // ---- relieve suave: abombado del moflete y surco de la boca ----
        float surco = 0.0, dentro = 0.0, orilla = 0.0, cuenta = 0.0, lengua = 0.0;
        if (uBoca.x > 0.0 && fc.z > 0.0) {
          float xk = clamp(fc.x, -uBoca.x, uBoca.x), u = xk / uBoca.x;
          float ys = uBoca.y + uBoca.z * xk * xk;
          float yi = ys - uBocaAb * (1.0 - u * u);
          float pend = sqrt(1.0 + 4.0 * uBoca.z * uBoca.z * xk * xk);
          float dx = fc.x - xk;
          float dSup = length(vec2(dx, (fc.y - ys) / pend)), dInf = length(vec2(dx, (fc.y - yi) / pend));
          if (uBocaAb > 0.0) dentro = smoothstep(-0.004, 0.006, min(ys - fc.y, fc.y - yi)) * step(abs(fc.x), uBoca.x);
          float g = uBoca.w * (1.0 - 0.45 * u * u);
          float dLin = min(dSup, dInf);
          surco = exp(-dLin * dLin / (g * g));
          orilla = exp(-dLin * dLin / (g * g * 9.0));
          if (uCuentas > 0.5) {                                  // sonrisa de cuentas de luz, como las de un calamar luciérnaga
            float kc = floor((fc.x / uBoca.x * 0.5 + 0.5) * (uCuentas - 1.0) + 0.5), uc = clamp(kc / (uCuentas - 1.0) * 2.0 - 1.0, -1.0, 1.0);
            vec2 pc = vec2(uc * uBoca.x, uBoca.y + uBoca.z * uc * uc * uBoca.x * uBoca.x);
            float rc = uBoca.x / uCuentas * (0.95 - 0.42 * uc * uc), dcu = length(fc.xy - pc) / rc;
            cuenta = (smoothstep(1.0, 0.55, dcu) + 0.35 * exp(-dcu * dcu * 0.55)) * (0.72 + 0.28 * sin(uTime * 1.1 - kc * 0.55));
            surco *= 0.35;
          }
          if (uBocaAb > 0.0) { vec2 le = (fc.xy - vec2(0.0, uBoca.y - uBocaAb * 1.02)) / vec2(uBoca.x * 0.62, uBocaAb * 0.52); lengua = smoothstep(1.0, 0.75, length(le)); }
          // hoyuelos en las comisuras
          vec2 co = vec2(abs(fc.x) - uBoca.x, fc.y - (uBoca.y + uBoca.z * uBoca.x * uBoca.x));
          float ho = exp(-dot(co, co) / 0.0011); surco = max(surco, ho);
        }
        vec3 cm = uCara * normalize(vec3(sign(fc.x) * uMof.x, uMof.y, sqrt(max(1.0 - dot(uMof.xy, uMof.xy), 0.05))));
        N = normalize(N + (dF - cm) * 2.6 * (1.0 - smoothstep(0.0, 1.6, dm)) * frente);

        // ---- oclusión de pliegues y párpados ----
        float ao = 1.0;
        #ifdef CUENCA
          ao = mix(mix(1.0, 0.55, vPl.y), 1.0, smoothstep(0.02, 0.20, vPl.x));
          alb = mix(alb, mix(uSub, uP1, 0.55), (1.0 - smoothstep(0.0, 0.55, vPl.x)) * 0.28 * vPl.y);
        #endif
        #ifdef PARPADO
          float bo = vPl.x;                                      // 0 en el filo … 1 fondo
          ao = mix(0.55, 1.0, smoothstep(0.02, 0.22, bo)) * mix(1.0, 0.72, smoothstep(0.62, 0.95, bo) * step(0.0, vPl.w));
          alb = mix(alb, mix(uP1, uSub, 0.55), (1.0 - smoothstep(0.12, 0.70, bo)) * 0.38);
          alb = mix(alb, mix(uP1, uMofC, 0.6) * 0.82, (1.0 - smoothstep(0.03, 0.15, bo)) * (0.25 + 0.75 * vPl.y));
          brillo *= 0.35; vena *= 0.55;
        #endif

        // ---- luz ----
        float ndl = dot(N, L), ndg = dot(Ng, L), nv = clamp(dot(N, V), 0.0, 1.0);
        float d0 = max(ndl, 0.0), d1 = max((ndl + 0.32) / 1.32, 0.0), d2 = max((ndl + 0.72) / 1.72, 0.0);
        float pelusa = 0.8 + 0.4 * pel * mxDetalle(n, 60.0);
        vec3 col = alb * (d0 * 0.60 + d1 * d1 * 0.40) * ao * uLightColor * 1.22;
        col += uSub * mix(vec3(1.0), alb, 0.5) * max(d2 * d2 - d0 * 0.85, 0.0) * 0.50 * ao * uLightColor;    // luz bajo la piel
        float borde = pow(max(1.0 - nv,0.0), 2.6);
        col += mix(alb, vec3(1.0), 0.35) * borde * d1 * 0.36 * pelusa * ao * uLightColor;                    // pelusa de melocotón
        float detras = pow(max(dot(-V, L), 0.0), 3.0);
        col += uSub * (pow(max(1.0 - nv,0.0), 2.2) * smoothstep(-0.7, 0.05, ndg) * (1.0 - smoothstep(0.1, 0.75, ndg)) * 0.5 + pow(max(1.0 - nv,0.0), 1.7) * detras * smoothstep(-0.9, -0.1, ndg) * 1.5) * uLightColor;
        vec3 H = normalize(L + V);
        col += uLightColor * pow(max(dot(N, H), 0.0), 18.0) * 0.07 * smoothstep(0.0, 0.2, ndl) * ao;
        col += alb * vec3(0.026, 0.021, 0.044) * ao;

        // ---- luz propia ----
        float noche = 1.0 - smoothstep(-0.16, 0.22, ndg);
        float vis = 0.05 + 0.95 * noche;
        vec3 cv = mix(uGlowA, uGlowB, 0.25 + 0.25 * w2); cv = mix(cv, cv * cv, 0.45);
        col += cv * clamp(vena, 0.0, 1.2) * (0.14 + 0.86 * pulso) * vis * 0.50;
        col += cBri * brillo * vis * (0.65 + 0.35 * sin(uTime * 0.7 + w1 * 5.0));
        col += mix(uGlowB, uGlowA, vp.z) * peca * vis * (0.45 + 0.55 * sin(uTime * 0.9 + vp.z * 40.0) * 0.5 + 0.25) * 1.1;
        col += uMofC * moflete * noche * 0.22;
        col += alb * uGlowA * noche * 0.035 * (0.6 + 0.6 * pulso);
        // boca
        vec3 cb = mix(uGlowB, uGlowA, 0.35);
        col = mix(col, col * mix(vec3(0.42), uSub, 0.25), surco * (1.0 - dentro) * 0.75);
        if (uBocaAb > 0.0) {
          float yy = clamp((uBoca.y + uBoca.z * fc.x * fc.x - fc.y) / uBocaAb, 0.0, 1.0);
          vec3 cav = mix(uP0 * 0.10, uSub * 0.30, yy) * (0.25 + 0.75 * d1 * uLightColor);
          cav = mix(cav, uMofC * (0.10 + 0.62 * d1 * uLightColor), lengua * 0.85);
          cav += mix(cb, vec3(1.0, 0.82, 0.55), 0.35) * (0.10 + 0.55 * noche) * smoothstep(0.1, 1.0, yy) * (0.85 + 0.15 * pulso);
          col = mix(col, cav, dentro);
          col += cb * orilla * (1.0 - dentro) * 0.30 * noche;
        } else col += cb * surco * noche * 0.45;
        col += mix(cb, vec3(1.0), 0.18) * cuenta * (0.50 + 0.95 * noche);
        #ifdef PARPADO
          col += uIrisGlow * exp(-bo * 7.0) * noche * 0.22 * vPl.y;
          col += mix(uGlowB, uGlowA, clamp(vPl.z, 0.0, 1.0)) * vPl.z * smoothstep(0.1, 0.35, bo) * (0.05 + 0.34 * noche);
        #endif
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`;
    const defs = { OCT: baja ? 2 : media ? 3 : 4, MOTIVO: v.motivo };
    const matPiel = (vertexShader, extra = {}, side = THREE.FrontSide) => track(new THREE.ShaderMaterial({
      vertexShader, fragmentShader: PIEL_DECL + PIEL_GLSL, uniforms: U, defines: { ...defs, ...extra }, side,
    }));

    // El gancho de mirada: antes de pintar cada malla se conocen la cámara y las matrices del cuadro.
    const mallas = [];
    const poner = (m, padre, nombre) => { m.name = nombre; m.frustumCulled = false; m.onBeforeRender = alPintar; padre.add(m); mallas.push(m); return m; };

    // ------------------------------------------------------------------ piel (esfera que gira)
    const mesh = new THREE.Mesh(track(new THREE.SphereGeometry(1, detail.seg, Math.max(16, detail.seg / 2))), matPiel(/* glsl */`
      uniform mat3 uR2F; varying vec3 vF; varying vec3 vNf; varying vec3 vR; varying vec4 vPl;
      void main(){
        vR = position; vF = uR2F * position; vNf = uR2F * normalize(position); vPl = vec4(1.0, 0.0, 0.0, 0.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`));
    poner(mesh, root, 'superficie');

    // halo detrás del cuerpo: distancia del rayo de visión al centro
    {
      const h = poner(new THREE.Mesh(track(new THREE.SphereGeometry(1.34, 48, 32)), track(new THREE.ShaderMaterial({
        uniforms: U, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: 'varying vec3 vF; void main(){ vF = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: /* glsl */`
          uniform vec3 uCam; uniform vec3 uL; uniform vec3 uLightColor; uniform vec3 uAtmo; uniform vec3 uWarm; varying vec3 vF;
          void main(){
            vec3 rd = normalize(vF - uCam), pc = uCam - rd * dot(uCam, rd); float b = length(pc), mu = dot(pc / max(b, 1e-3), uL);
            float d = (exp(-max(b - 1.0, 0.0) / 0.036) * 0.75 + exp(-max(b - 1.0, 0.0) / 0.11) * 0.25) * smoothstep(1.34, 1.12, b);
            float tras = pow(max(dot(rd, uL), 0.0), 5.0);
            vec3 c = mix(uWarm, uAtmo, smoothstep(-0.15, 0.45, mu)) * uLightColor * smoothstep(-0.45, 0.5, mu) * (0.62 + 1.3 * tras) + uAtmo * 0.07;
            gl_FragColor = vec4(c * d, 1.0);
            #include <colorspace_fragment>
          }`,
      }))), fixed, 'halo');
      h.renderOrder = 1;
    }
    // pelusa de melocotón: unas pocas capas de pelillos cortos que solo se notan hacia el borde
    if (v.ap === 'terciopelo' && !baja) {
      const N = media ? 4 : 7, largo = 0.034, gp = track(new THREE.SphereGeometry(1, media ? 48 : 88, media ? 24 : 44));
      for (let k = 1; k <= N; k++) {
        const f = k / N, h = poner(new THREE.Mesh(gp, track(new THREE.ShaderMaterial({
          uniforms: { ...U, uH: { value: f }, uR: { value: 1 + largo * f } }, transparent: true, depthWrite: false,
          vertexShader: /* glsl */`
            uniform mat3 uR2F; uniform float uR; uniform float uH; uniform float uTime; varying vec3 vF; varying vec3 vR;
            void main(){ vR = position; vec3 p = position + 0.010 * uH * uH * vec3(sin(uTime * 0.7 + position.y * 5.0), 0.0, cos(uTime * 0.6 + position.x * 5.0)); vF = uR2F * normalize(p) * uR; gl_Position = projectionMatrix * modelViewMatrix * vec4(normalize(p) * uR, 1.0); }`,
          fragmentShader: /* glsl */`
            uniform vec3 uCam; uniform vec3 uL; uniform vec3 uLightColor; uniform vec3 uP1; uniform vec3 uP2; uniform vec3 uSub; uniform float uH; varying vec3 vF; varying vec3 vR;
            ${ctx.NOISE_GLSL}
            void main(){
              vec3 n = normalize(vF), V = normalize(uCam - vF); float nv = clamp(dot(n, V), 0.0, 1.0), bor = smoothstep(0.18, 0.95, 1.0 - nv);
              if (bor < 0.01) discard;
              vec3 g = normalize(vR) * 64.0, id = floor(g), h = hash33(id); float d = length(fract(g) - 0.5 - (h - 0.5) * 0.55), fino = length(fwidth(g));
              float r = 0.46 * (1.0 - 0.72 * uH * (0.65 + 0.5 * h.x)); float a = smoothstep(r, r - 0.10 - fino * 0.5, d) * step(uH, 0.55 + 0.45 * h.y + 0.02);
              a = mix(a, 0.35 * (1.0 - uH), smoothstep(0.8, 2.2, fino)) * bor;
              float nl = dot(n, uL), dif = max((nl + 0.45) / 1.45, 0.0);
              vec3 c = mix(uP1, uP2, 0.35 + 0.6 * uH) * (dif * dif * 0.82 + 0.02) * uLightColor + uSub * exp(-(nl + 0.05) * (nl + 0.05) * 9.0) * 0.30 * uLightColor + uSub * pow(max(dot(-V, uL), 0.0), 3.0) * 0.8 * uLightColor;
              gl_FragColor = vec4(c, a * 0.9 * clamp(0.12 + 1.6 * max(c.r, max(c.g, c.b)), 0.0, 1.0));
              #include <colorspace_fragment>
            }`,
        }))), root, 'pelusa');
        h.renderOrder = 2 + k * 0.01;
      }
    }

    // malla (u,v) en 0..1 que cada shader dobla a su gusto
    const rejilla = (nu, nv) => {
      const pos = [], idx = [];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(i / nu, j / nv, 0);
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, b, d, a, d, c); }
      const g = new THREE.InstancedBufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      return track(g);
    };
    const inst = (g, nombre, datos, k) => { g.setAttribute(nombre, new THREE.InstancedBufferAttribute(new Float32Array(datos), k)); return g; };
    const muchos = NE > 2 ? 0.62 : 1, fino = (n) => Math.max(8, Math.round(n * muchos * (baja ? 0.45 : media ? 0.72 : 1)));

    // ------------------------------------------------------------------ cuencas: la piel que sube y se dobla sobre el párpado
    {
      const g = rejilla(fino(96), fino(20)); g.instanceCount = NE;
      inst(g, 'aId', v.ojos.map((_, i) => i), 1);
      poner(new THREE.Mesh(g, matPiel(/* glsl */`
        ${OJOS_GLSL}
        uniform mat3 uR2F; attribute float aId; varying vec3 vF; varying vec3 vNf; varying vec3 vR; varying vec4 vPl;
        vec3 cuenca(int i, float ps, float w){
          vec4 O = uOjo[i], K = uCuenca[i]; float d = O.x, a = O.y, b = a * (1.0 + GR + 0.015);
          float cs = cos(ps), sn = sin(ps), gy = mix(K.z, K.y, smoothstep(-0.3, 0.3, sn));
          float ga = 1.0 / sqrt(cs * cs / (K.x * K.x) + sn * sn / (gy * gy));
          float ai = atan(b * sin(ga), d + b * cos(ga) + 1e-7);
          float al = ai + (K.w - ai) * pow(max(w,0.0), 1.3);
          float sa = sin(al), ca = cos(al);
          float R = d * ca + sqrt(max(b * b - d * d * sa * sa, 0.0));
          float k = uSuave[i].x, h = max(k - abs(R - 1.0), 0.0) / k;
          float r = max(R, 1.0) + h * h * k * 0.25;
          r = mix(r, 1.0003, smoothstep(0.7, 1.0, w));
          float pl = smoothstep(-0.25, 0.6, sn) * uSuave[i].y * (0.3 + 0.7 * smoothstep(0.1, 0.9, O.z + O.w));   // arriba hay pliegue; abajo la piel continúa en el párpado
          r += a * 0.034 * pl * exp(-(w - 0.10) * (w - 0.10) / 0.007) - a * 0.11 * pl * (1.0 - smoothstep(0.0, 0.08, w));
          return vec3(sa * cs, sa * sn, ca) * r;
        }
        void main(){
          int i = int(aId + 0.5); float ps = position.x * 6.2831853, w = position.y;
          vec3 p = cuenca(i, ps, w), a = cuenca(i, ps + 0.01, w), b = cuenca(i, ps, w + 0.006);
          vec3 nr = normalize(cross(b - p, a - p)); if (dot(nr, p) < 0.0) nr = -nr;
          nr = normalize(mix(nr, normalize(p), smoothstep(0.75, 1.0, w)));
          vF = uMarcoB[i] * p; vNf = uMarcoB[i] * nr; vR = vF * uR2F; vPl = vec4(w, smoothstep(-0.25, 0.6, sin(ps)) * uSuave[i].y * (0.3 + 0.7 * smoothstep(0.1, 0.9, uOjo[i].z + uOjo[i].w)), 0.0, 0.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(vF, 1.0);
        }`, { CUENCA: 1 }, THREE.DoubleSide)), fixed, 'cuencas');
    }

    // ------------------------------------------------------------------ párpados
    const PARPADO_VERT = /* glsl */`
      ${OJOS_GLSL}
      ${BORDES_GLSL}
      float columna(vec4 F, float s){ float as = abs(s); return as < 1.0 ? F.x * sin(s * 1.5707963) : sign(s) * min(F.x + (as - 1.0) * 2.6 * (1.0 - F.x), 0.985); }
      vec3 parpado(int i, float s, float t, float sg){
        vec4 F = uForma[i], O = uOjo[i];
        float x = columna(F, s); vec2 b = bordes(F, O.zw, x);
        float bo = sg > 0.0 ? b.x : b.y, fin = sg * 1.5;
        float an = min(t / 0.24, 1.0) * 1.5707963, u = max(t - 0.24, 0.0) / 0.76;
        float fi = bo + sg * GR * 0.85 * (1.0 - cos(an));
        fi += (fin - fi) * pow(max(u,0.0), 1.35);
        float r = 0.985 + (GR + 0.015) * sin(an), db = abs(fi - bo);
        r += (sg > 0.0 ? 0.028 : 0.006) * exp(-(db - 0.34) * (db - 0.34) / 0.05);
        float yz = sqrt(max(1.0 - x * x, 0.0));
        vec3 q = vec3(x, yz * sin(fi), yz * cos(fi));
        r += 0.06 * smoothstep(0.80, 1.0, dot(q, uMira[i].xyz));
        return q * r;
      }`;
    {
      const g = rejilla(fino(64), fino(26)); g.instanceCount = NE * 2;
      const d = []; for (let i = 0; i < NE; i++) d.push(i, 1, i, -1);
      inst(g, 'aOjo', d, 2);
      poner(new THREE.Mesh(g, matPiel(/* glsl */`
        ${PARPADO_VERT}
        uniform mat3 uR2F; uniform float uTime; attribute vec2 aOjo; varying vec3 vF; varying vec3 vNf; varying vec3 vR; varying vec4 vPl;
        void main(){
          int i = int(aOjo.x + 0.5); float s = position.x * 2.7 - 1.35, t = position.y;
          vec3 p = parpado(i, s, t, aOjo.y), a = parpado(i, s + 0.01, t, aOjo.y), b = parpado(i, s, t + 0.01, aOjo.y);
          vec3 nr = normalize(cross(a - p, b - p)); if (dot(nr, p) < 0.0 && t > 0.1) nr = -nr;
          nr *= t <= 0.1 ? sign(dot(nr, vec3(0.0, -aOjo.y, 1.2)) + 1e-5) : 1.0;
          vec4 O = uOjo[i];
          vF = uMarco[i] * (p * O.y) + uCentro[i]; vNf = uMarco[i] * nr; vR = vF * uR2F;
          // luces de sueño: tres manchas que se mueven bajo el párpado
          float sue = 0.0;
          #ifdef SUENO
            for (int k = 0; k < 3; k++) {
              float f = float(k) * 2.1 + float(i) * 1.3; vec3 c = normalize(vec3(sin(uTime * 0.21 + f) * 0.7, 0.22 + 0.42 * sin(uTime * 0.27 + f * 1.7), 1.0));
              float e = max(dot(normalize(p), c), 0.0); sue += pow(max(e,0.0), 46.0) * (0.55 + 0.45 * sin(uTime * 0.5 + f * 3.0));
            }
          #endif
          float ab = clamp((O.z + O.w) * 0.8, 0.0, 1.0);
          vPl = vec4(t, ab, sue, aOjo.y);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(vF, 1.0);
        }`, { PARPADO: 1, ...(v.variante === 'dormido' ? { SUENO: 1 } : {}) }, THREE.DoubleSide)), fixed, 'parpados');
    }

    // ------------------------------------------------------------------ globos oculares
    {
      const nu = fino(64), nv = fino(40), pos = [], idx = [];
      for (let j = 0; j <= nv; j++) {
        const th = Math.PI * 0.72 * Math.pow(j / nv, 1.12), s = Math.sin(th), c = Math.cos(th);
        for (let i = 0; i <= nu; i++) { const a = (i / nu) * Math.PI * 2; pos.push(s * Math.cos(a), s * Math.sin(a), c); }
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
      const g = track(new THREE.InstancedBufferGeometry());
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.instanceCount = NE;
      const iris = (k) => v.ojos.flatMap(o => C(IRIS[o.iris].c[k]).toArray());
      inst(g, 'aId', v.ojos.map((o, i) => [i, o.ti]).flat(), 2);
      inst(g, 'aI0', iris(0), 3); inst(g, 'aI1', iris(1), 3); inst(g, 'aI2', iris(2), 3);
      poner(new THREE.Mesh(g, track(new THREE.ShaderMaterial({
        uniforms: U, defines: { ESTRELLAS: v.estrellas },
        vertexShader: /* glsl */`
          ${OJOS_GLSL}
          uniform vec3 uCam; uniform vec3 uL; uniform vec3 uCDer; uniform vec3 uCArr;
          attribute vec2 aId; attribute vec3 aI0; attribute vec3 aI1; attribute vec3 aI2;
          varying vec3 vE; varying vec3 vO; varying vec3 vCE; varying vec3 vLE; varying vec3 vDE; varying vec3 vUE; varying vec4 vFo; varying vec4 vAp;
          varying vec3 vI0; varying vec3 vI1; varying vec3 vI2; varying float vTi;
          void main(){
            int i = int(aId.x + 0.5); mat3 M = uMarco[i]; vec4 O = uOjo[i]; vec3 g = uMira[i].xyz;
            vec3 gx = normalize(cross(vec3(0.0, 1.0, 0.0), g)); mat3 G = mat3(gx, cross(g, gx), g);
            vec3 p = position; float x = min(acos(clamp(p.z, -1.0, 1.0)) / (aId.y * 1.16), 1.0);
            p *= 1.0 + 0.075 * (1.0 - x * x) * (1.0 - x * x);
            vE = p; vO = G * p;
            vec3 pf = M * (vO * O.y) + uCentro[i];
            mat3 A = M * G;                                       // mirada -> marco fijo (ortonormal)
            vCE = (uCam - uCentro[i]) * A / O.y; vLE = uL * A; vDE = uCDer * A; vUE = uCArr * A;
            vFo = uForma[i]; vAp = vec4(O.zw, uMira[i].w, aId.x); vTi = aId.y; vI0 = aI0; vI1 = aI1; vI2 = aI2;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(pf, 1.0);
          }`,
        fragmentShader: /* glsl */`
          uniform vec3 uLightColor; uniform float uTime; uniform vec3 uSub; uniform vec3 uGlowA;
          varying vec3 vE; varying vec3 vO; varying vec3 vCE; varying vec3 vLE; varying vec3 vDE; varying vec3 vUE; varying vec4 vFo; varying vec4 vAp;
          varying vec3 vI0; varying vec3 vI1; varying vec3 vI2; varying float vTi;
          ${ctx.NOISE_GLSL}
          ${BORDES_GLSL}
          float gau(float x){ return exp(-x * x); }
          void main(){
            vec3 p = normalize(vE), L = normalize(vLE);
            float th = acos(clamp(p.z, -1.0, 1.0)), tc = vTi * 1.16, x = min(th / tc, 1.0), sp = max(length(p.xy), 1e-4);
            float h = 0.075 * (1.0 - x * x) * (1.0 - x * x), dh = -0.3 * x * (1.0 - x * x) / tc;
            vec3 et = vec3(p.xy / sp * p.z, -sp);
            vec3 N = normalize(p * (1.0 + h) - et * dh), Q = p * (1.0 + h), V = normalize(vCE - Q);
            float ndl = dot(N, L), dia = smoothstep(-0.35, 0.75, ndl), noche = 1.0 - smoothstep(-0.25, 0.35, L.z);

            // sombra de los párpados y línea húmeda
            vec3 o = normalize(vO); vec2 b = bordes(vFo, vAp.xy, o.x);
            float fi = atan(o.y, o.z+1e-7), du = b.x - fi, dl = fi - b.y;
            float som = mix(0.30, 1.0, smoothstep(-0.04, 0.42, du)) * mix(0.62, 1.0, smoothstep(-0.03, 0.22, dl));
            som *= mix(0.72, 1.0, smoothstep(1.0, 0.72, abs(o.x) / vFo.x));

            // blanco del ojo
            vec3 col = vec3(0.80, 0.755, 0.76) * (uLightColor * dia * 0.9 + vec3(0.040, 0.034, 0.062));
            col += uSub * 0.10 * gau((ndl + 0.05) / 0.28) * uLightColor;
            col = mix(col, col * mix(vec3(1.0), uSub, 0.55), (1.0 - som) * 0.75);
            col += vI1 * 0.20 * exp(-max(th - vTi, 0.0) * 5.0) * noche;

            // iris: el rayo se refracta en la córnea y cae sobre un disco hundido
            vec3 R = refract(-V, N, 0.76); float rz = min(R.z, -0.06), ri = sin(vTi) * 0.985, zi = cos(vTi) * 0.985;
            vec2 q = (Q.xy + R.xy * (zi - Q.z) / rz) / ri; float rh = length(q); vec2 dq = q / max(rh, 1e-3);
            vec2 q2 = (Q.xy + R.xy * (zi - 0.11 - Q.z) / rz) / ri; float rh2 = length(q2); vec2 d2 = q2 / max(rh2, 1e-3);
            float s = vAp.w * 7.3, pu = vAp.z;
            float fa = snoise(vec3(dq * 4.2, rh * 1.0 + s)), fb = snoise(vec3(dq * 11.0 + fa * 0.5, rh * 1.7 - s)), fc = snoise(vec3(d2 * 7.5, rh2 * 1.3 + s + 9.0));
            float k = clamp((rh - pu) / (1.0 - pu), 0.0, 1.0);
            vec3 ir = mix(vI0, vI1, smoothstep(0.02, 0.6, k + 0.15 * fa));
            ir *= mix(0.40, 1.25, smoothstep(-0.45, 0.85, fb + 0.45 * fa));
            ir += vI0 * 0.55 * pow(max(fc, 0.0), 1.5) * smoothstep(0.02, 0.25, k) * (1.0 - k);
            ir = mix(ir, vI0 * 1.15, gau((k - 0.13 - 0.04 * fb) / 0.055) * 0.55);
            ir = mix(ir, vI2, smoothstep(0.66, 0.98, k + 0.05 * fb));
            float lz = smoothstep(-0.25, 0.6, L.z), ll = length(L.xy);
            float caus = pow(max(dot(dq, -L.xy / max(ll, 1e-3)), 0.0), 1.8) * smoothstep(0.12, 0.75, rh) * ll;
            vec3 ci = ir * (uLightColor * lz * (0.62 + 1.25 * caus) + 0.05);
            ci += ir * (0.10 + 0.72 * noche) * (0.72 + 0.28 * fa) * (0.92 + 0.08 * sin(uTime * 0.8 + rh * 3.0));
            #if ESTRELLAS == 1
              vec2 gq = q2 * 8.5; vec3 hs = hash33(vec3(floor(gq), 3.0 + s)); vec2 dg = fract(gq) - 0.5 - (hs.xy - 0.5) * 0.6;
              float es = step(0.62, hs.z) * exp(-dot(dg, dg) * 90.0) * smoothstep(pu + 0.05, pu + 0.2, rh2) * smoothstep(1.0, 0.8, rh2);
              ci += mix(vI0, vec3(1.0), 0.5) * es * (0.5 + 0.5 * sin(uTime * 1.3 + hs.x * 40.0)) * (0.7 + 0.8 * noche);
            #endif
            float mp = smoothstep(pu + 0.03, pu - 0.02, rh + 0.014 * fb);
            vec3 cp = vec3(0.010, 0.005, 0.018) + vI1 * 0.05 * smoothstep(-0.2, 0.9, -dot(dq, vUE.xy) * rh / max(pu, 0.1)) * (0.5 + noche);
            ci = mix(ci, cp, mp);
            float mi = smoothstep(vTi * 1.045, vTi * 0.965, th);
            col = mix(col, ci, mi) * mix(1.0, som, mix(1.0, 0.72, mi));

            // brillos: sol, dos reflejos de estudio que siguen a la cámara y la línea de lágrima
            vec3 H = normalize(L + V); float sol = smoothstep(-0.02, 0.15, ndl);
            float vs = smoothstep(-0.02, 0.10, du) * smoothstep(-0.02, 0.06, dl);
            col += uLightColor * (pow(max(dot(N, H), 0.0), 320.0) * 2.0 + pow(max(dot(N, H), 0.0), 36.0) * 0.10) * sol * vs;
            vec2 nv = vec2(dot(N, normalize(vDE)), dot(N, normalize(vUE)));
            float hx = 0.30 * (dot(L, vDE) < 0.0 ? -1.0 : 1.0);
            float b1 = smoothstep(0.156, 0.112, length((nv - vec2(hx, 0.33)) * vec2(1.0, 0.86)));
            float b2 = smoothstep(0.066, 0.046, length(nv - vec2(-hx * 0.62, -0.27)));
            float b3 = smoothstep(0.034, 0.020, length(nv - vec2(hx * 1.55, 0.06)));
            col += mix(mix(vec3(1.0), uLightColor, 0.6), mix(uGlowA, vec3(1.0), 0.5), noche) * (b1 * (0.70 + 0.9 * nv.y) + b2 * 0.42 + b3 * 0.34) * vs * mix(1.0, 0.48, noche);
            float fr = pow(max(1.0 - clamp(dot(N, V), 0.0, 1.0),0.0), 4.0);
            col += mix(uGlowA, vec3(1.0), 0.4) * fr * (0.05 + 0.35 * dia * uLightColor) * vs;
            col += (uLightColor * (0.1 + 0.6 * sol) + vI1 * 0.3 * noche) * gau((dl - 0.055) / 0.020) * 0.55 * smoothstep(1.0, 0.75, abs(o.x) / vFo.x);
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }`,
      }))), fixed, 'globos');
    }

    // ------------------------------------------------------------------ pestañas (y faroles en sus puntas)
    const pes = [];
    v.ojos.forEach((o, i) => {
      const n = baja ? Math.min(o.pes, 7) : o.pes;
      for (let k = 0; k < n; k++) { const s = n === 1 ? 0 : -0.86 + (1.72 * k) / (n - 1); pes.push(i, 1, s, o.lp * (1 - 0.32 * Math.abs(s)) * rng.range(0.92, 1.08)); }
      if (!baja && v.variante === 'ciclope') for (let k = 0; k < n - 3; k++) { const s = -0.66 + (1.32 * k) / (n - 4); pes.push(i, -1, s, o.lp * 0.42 * rng.range(0.85, 1.1)); }
    });
    const PES_GLSL = /* glsl */`
      attribute vec4 aPes; uniform float uTime;
      // punto de la pestaña t (0 raíz … 1 punta) en el marco del ojo (radio del globo = 1)
      vec3 pestana(int i, float t, out vec3 tang){
        vec4 F = uForma[i], O = uOjo[i]; float sg = aPes.y, x = columna(F, aPes.z); vec2 b = bordes(F, O.zw, x);
        float fi = (sg > 0.0 ? b.x : b.y) + sg * 0.035, yz = sqrt(max(1.0 - x * x, 0.0));
        vec3 nu = vec3(x, yz * sin(fi), yz * cos(fi)), ta = vec3(0.0, cos(fi), -sin(fi)) * sg, xi = vec3(aPes.z, 0.0, 0.0);
        float ci = 1.0 - smoothstep(0.05, 0.6, O.z);
        vec3 d0 = normalize(nu * mix(0.85, 0.55, ci) - ta * mix(0.42, 1.15, ci) * (aPes.y > 0.0 ? 1.0 : mix(1.0, -0.4, ci)) + xi * mix(0.32, 0.55, ci)), d1 = ta * mix(0.95, 0.30, ci) + nu * mix(0.10, 0.30, ci) + xi * mix(0.55, 0.5, ci);
        float vai = 0.05 * sin(uTime * 0.9 + aPes.z * 4.0);
        tang = d0 + 2.0 * d1 * t * (1.0 + vai);
        return nu * (1.0 + GR * 0.55) + aPes.w * (d0 * t + d1 * t * t * (1.0 + vai));
      }`;
    if (pes.length) {
      const g = rejilla(5, baja ? 5 : 8); g.instanceCount = pes.length / 4; inst(g, 'aPes', pes, 4);
      poner(new THREE.Mesh(g, track(new THREE.ShaderMaterial({
        uniforms: { ...U, uPest: { value: C(P.pest) } }, side: THREE.DoubleSide,
        vertexShader: /* glsl */`
          ${PARPADO_VERT}
          ${PES_GLSL}
          varying vec3 vF; varying vec3 vNf; varying float vT;
          void main(){
            int i = int(aPes.x + 0.5); vec3 tg; float t = position.y; vec3 c = pestana(i, t, tg); tg = normalize(tg);
            vec3 e1 = normalize(cross(tg, vec3(0.03, 0.2, 1.0))), e2 = cross(tg, e1); float an = position.x * 6.2831853;
            vec3 nr = e1 * cos(an) + e2 * sin(an); vec4 O = uOjo[i];
            float r = (aPes.y > 0.0 ? 0.034 : 0.017) * (0.35 + 0.65 * smoothstep(0.0, 0.12, t)) * pow(max(1.0 - t, 0.0), 0.75) + 0.0008;
            vF = uMarco[i] * ((c + nr * r) * O.y) + uCentro[i]; vNf = uMarco[i] * nr; vT = t;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(vF, 1.0);
          }`,
        fragmentShader: /* glsl */`
          uniform vec3 uCam; uniform vec3 uL; uniform vec3 uLightColor; uniform vec3 uPest; uniform vec3 uGlowA;
          varying vec3 vF; varying vec3 vNf; varying float vT;
          void main(){
            vec3 N = normalize(vNf), V = normalize(uCam - vF); if (dot(N, V) < 0.0) N = -N;
            float d = max(dot(N, uL) * 0.7 + 0.3, 0.0), noche = 1.0 - smoothstep(-0.2, 0.25, dot(normalize(vF), uL));
            vec3 col = uPest * (d * uLightColor + 0.05) + uLightColor * pow(max(dot(N, normalize(uL + V)), 0.0), 30.0) * 0.22;
            col += uGlowA * noche * (0.04 + 0.35 * vT * vT);
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }`,
      }))), fixed, 'pestanas');
    }

    // ------------------------------------------------------------------ apéndices: antenas, branquias, flequillo, cilios
    // Un tentáculo = curva cuadrática + vaivén. Los filamentos de las branquias heredan el vaivén de su tallo (aMadre).
    const TENT_VERT = /* glsl */`
      ${OJOS_GLSL}
      attribute vec3 aBase; attribute vec3 aDir; attribute vec3 aCur; attribute vec4 aPar; attribute vec4 aMadre; attribute vec2 aTono;
      uniform mat3 uMarcoT; uniform mat3 uCara; uniform float uTime; uniform float uEsconde;
      varying vec3 vF; varying vec3 vNf; varying float vT; varying vec2 vTo; varying vec3 vRaiz;
      void main(){
        float t = position.y, an = position.x * 6.2831853;
        vec3 bas = normalize(aBase); float esc = 1.0;
        if (uEsconde > 0.5) { vec3 bf = uMarcoT * bas; for (int i = 0; i < NE; i++) { float a = acos(clamp(dot(bf, uMarcoB[i][2]), -1.0, 1.0)); esc *= smoothstep(uCuenca[i].w * 0.92, uCuenca[i].w * 1.35, a); } if (uEsconde > 1.5) esc *= smoothstep(0.72, 1.12, acos(clamp(dot(bf, normalize(uCara * vec3(0.0, -0.18, 1.0))), -1.0, 1.0))); }
        vec3 lat = normalize(cross(bas, aDir + vec3(0.013, 0.02, 0.007)));
        float f = uTime * (0.55 + 0.25 * fract(aPar.w)) + aPar.w * 6.2831853;
        vec3 vai = lat * sin(f - t * 1.7) + cross(lat, bas) * 0.6 * cos(f * 0.8 - t * 1.4);
        float len = aPar.x * esc;
        vec3 c = aBase + len * (aDir * t + aCur * t * t + vai * 0.13 * t * t) + aMadre.xyz * sin(uTime * 0.62 + aMadre.w);
        vec3 tg = normalize(aDir + 2.0 * aCur * t + vai * 0.26 * t);
        vec3 e1 = normalize(cross(tg, vec3(0.31, 0.83, 0.46))), e2 = cross(tg, e1), nr = e1 * cos(an) + e2 * sin(an);
        float tb = (t - 0.93) / 0.07, bul = aPar.z * sqrt(max(1.0 - tb * tb, 0.0));
        float r = max(aPar.y * (1.25 - 0.85 * t) * (t > 0.995 ? 0.0 : 1.0), bul) * (0.2 + 0.8 * esc);
        vF = uMarcoT * (c + nr * r); vNf = uMarcoT * normalize(nr + tg * (aPar.z > 0.0 ? (t - 0.93) * 12.0 * step(0.86, t) : 0.25)); vT = t; vTo = aTono; vRaiz = uMarcoT * bas;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(vF, 1.0);
      }`;
    const TENT_FRAG = /* glsl */`
      uniform vec3 uCam; uniform vec3 uL; uniform vec3 uLightColor; uniform vec3 uP0; uniform vec3 uP1; uniform vec3 uP2; uniform vec3 uSub; uniform vec3 uGlowA; uniform vec3 uGlowB; uniform float uTime;
      varying vec3 vF; varying vec3 vNf; varying float vT; varying vec2 vTo; varying vec3 vRaiz;
      void main(){
        vec3 N = normalize(vNf), V = normalize(uCam - vF), L = uL; if (dot(N, V) < 0.0) N = -N;
        float ndl = dot(N, L), nv = clamp(dot(N, V), 0.0, 1.0), sr = smoothstep(-0.25, 0.3, dot(vRaiz, L));
        vec3 g = mix(uGlowA, uGlowB, vTo.x);
        vec3 alb = mix(mix(uP1, uP0, 0.25), mix(uSub, uP2, 0.35), clamp(smoothstep(0.1, 0.9, vT) * vTo.y + max(vTo.y - 1.0, 0.0), 0.0, 1.0));
        float d = max((ndl + 0.5) / 1.5, 0.0);
        vec3 col = alb * (d * d * 0.85 + 0.22) * uLightColor * (0.12 + 0.88 * sr) + alb * vec3(0.026, 0.021, 0.044);
        col += mix(uSub, alb, 0.4) * pow(abs(1.0 - nv), 2.0) * 0.42 * sr * uLightColor;                          // se transparenta por el borde
        col += uSub * pow(max(dot(-V, L), 0.0), 3.0) * pow(max(1.0 - nv,0.0), 1.2) * 0.9 * uLightColor;
        float pu = 0.75 + 0.25 * sin(uTime * 0.8 + vRaiz.x * 9.0 + vRaiz.y * 7.0);
        col += g * smoothstep(PUNTA, 1.0, vT) * (0.22 + 1.15 * (1.0 - sr)) * pu * LUZ;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`;
    function tentaculos(lista, { marco, esconde = false, radial = 6, tramos = 12, punta = 0.55, luz = 1, nombre }) {
      if (!lista.length) return;
      const g = rejilla(radial, tramos);
      // más anillos cerca de la punta para que la bolita salga redonda
      const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const t = p.getY(i); p.setY(i, 1 - Math.pow(1 - t, 1.7)); }
      g.instanceCount = lista.length;
      inst(g, 'aBase', lista.flatMap(l => l.b), 3); inst(g, 'aDir', lista.flatMap(l => l.d), 3); inst(g, 'aCur', lista.flatMap(l => l.c), 3);
      inst(g, 'aPar', lista.flatMap(l => [l.len, l.r, l.bola || 0, l.f ?? rng()]), 4); inst(g, 'aMadre', lista.flatMap(l => l.m || [0, 0, 0, 0]), 4); inst(g, 'aTono', lista.flatMap(l => [l.t0 ?? rng(), l.t1 ?? 1]), 2);
      poner(new THREE.Mesh(g, track(new THREE.ShaderMaterial({
        uniforms: { ...U, uMarcoT: marco, uEsconde: { value: esconde ? (v.boca || NE === 2 ? 2 : 1) : 0 } }, vertexShader: TENT_VERT, fragmentShader: TENT_FRAG, side: THREE.DoubleSide,
        defines: { PUNTA: punta.toFixed(3), LUZ: luz.toFixed(3) },
      }))), fixed, nombre);
    }
    const dirCara = (yaw, pitch) => new V3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    const arr = (x) => [x.x, x.y, x.z];
    yield 'cara';
    if (v.ap === 'antenas') {
      const L0 = rng.range(0.42, 0.56), yw = rng.range(0.3, 0.5);
      tentaculos([-1, 1].map(s => {
        const b = dirCara(s * yw, 1.02), d = b.clone().add(new V3(s * 0.35, 0.25, -0.1)).normalize();
        return { b: arr(b.multiplyScalar(0.985)), d: arr(d), c: [s * 0.45, 0.02, 0.42], len: L0 * rng.range(0.94, 1.06), r: 0.017, bola: rng.range(0.042, 0.055), t0: 0.15, t1: 0.6, f: rng() };
      }), { marco: U.uCara, radial: 12, tramos: baja ? 14 : 26, punta: 0.86, luz: 1.35, nombre: 'antenas' });
    } else if (v.ap === 'flequillo') {
      const n = baja ? 16 : 34, l = [];
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), yaw = (u * 2 - 1) * 1.25 + rng.range(-0.06, 0.06), pit = 1.02 + rng.range(0, 0.34) - 0.22 * Math.abs(u * 2 - 1);
        const b = dirCara(yaw, pit), d = b.clone().add(new V3(rng.range(-0.3, 0.3), 0.35, rng.range(-0.2, 0.3))).normalize();
        l.push({ b: arr(b.multiplyScalar(0.985)), d: arr(d), c: [(u * 2 - 1) * 0.5 + rng.range(-0.15, 0.15), -0.25, rng.range(0.15, 0.5)], len: rng.range(0.16, 0.30) * (1.1 - 0.35 * Math.abs(u * 2 - 1)), r: rng.range(0.011, 0.016), bola: rng.range(0.014, 0.021) });
      }
      tentaculos(l, { marco: U.uCara, radial: baja ? 5 : 8, tramos: baja ? 9 : 16, punta: 0.72, luz: 1.0, nombre: 'flequillo' });
    } else if (v.ap === 'ajolote') {
      const tallos = [], fil = [], nf = baja ? 6 : media ? 13 : 22;
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
        const yaw = s * rng.range(1.18, 1.26), pit = 0.52 - k * 0.42, b = dirCara(yaw, pit);
        const d = b.clone().add(new V3(s * 0.2, 0.28 - k * 0.12, -0.05)).normalize(), len = rng.range(0.34, 0.42) * (k === 1 ? 1.08 : 0.94);
        const c = new V3(s * 0.05, 0.34 - k * 0.3, 0.22), f = rng();
        const bb = b.clone().multiplyScalar(0.985);
        tallos.push({ b: arr(bb), d: arr(d), c: arr(c), len, r: 0.028, t0: 0.4, t1: 1.45, f });
                const nn = nf * 3;
        for (let j = 0; j < nn; j++) {
          const t = Math.min(1, 0.12 + 0.9 * ((j + rng()) / nn)), e = j % 2 ? 1 : -1;
          const pt = bb.clone().addScaledVector(d, len * t).addScaledVector(c, len * t * t), tg = d.clone().addScaledVector(c, 2 * t).normalize();
          const la = new V3(0, 0, 1).cross(tg).normalize(), fr = tg.clone().cross(la), an = rng.range(-0.85, 0.85);
          const sal = la.multiplyScalar(e * Math.cos(an)).addScaledVector(fr, Math.sin(an)).addScaledVector(tg, rng.range(0.35, 0.8)).normalize();
          fil.push({ b: arr(pt), d: arr(sal), c: arr(tg.clone().multiplyScalar(rng.range(0.25, 0.7)).add(new V3(rng.range(-0.15, 0.15), rng.range(-0.25, 0.1), rng.range(-0.15, 0.25)))),
            len: (0.15 - 0.10 * Math.abs(t - 0.42)) * rng.range(0.65, 1.15), r: rng.range(0.0058, 0.0085), bola: rng.chance(0.35) ? 0.0095 : 0, t0: rng.range(0.2, 0.9), t1: 1.6, f: rng() });
        }
      }
      tentaculos(tallos, { marco: U.uCara, radial: baja ? 6 : 10, tramos: baja ? 8 : 16, punta: 0.75, luz: 0.35, nombre: 'branquias' });
      tentaculos(fil, { marco: U.uCara, radial: 4, tramos: baja ? 3 : 7, punta: 0.45, luz: 0.85, nombre: 'filamentos' });
    } else if (v.ap === 'cilios') {
      const n = baja ? 170 : media ? 520 : 1050, l = [], largo = rng.range(0.06, 0.1), g = Math.PI * (3 - Math.sqrt(5));
      for (let i = 0; i < n; i++) {
        const y = 1 - (2 * (i + 0.5)) / n, a = i * g + rng.range(-0.25, 0.25), s = Math.sqrt(1 - y * y);
        const b = new V3(s * Math.cos(a), y + rng.range(-0.02, 0.02), s * Math.sin(a)).normalize();
        const m = Math.sin(b.x * 4.1 + v.seed3[0]) * Math.sin(b.y * 3.7 + v.seed3[1]) * Math.sin(b.z * 4.4 + v.seed3[2]);
        const len = largo * (0.72 + 0.55 * m) * rng.range(0.8, 1.15); if (len < 0.03) continue;
        const d = b.clone().add(new V3(...rng.dir()).multiplyScalar(0.25)).normalize();
        l.push({ b: arr(b.clone().multiplyScalar(0.99)), d: arr(d), c: arr(new V3(...rng.dir()).multiplyScalar(0.3)), len, r: 0.0055, bola: rng.range(0.0085, 0.0125), t1: 0.9 });
      }
      tentaculos(l, { marco: U.uR2F, esconde: true, radial: baja ? 3 : 5, tramos: baja ? 5 : 8, punta: 0.78, luz: 1.0, nombre: 'cilios' });
    }

    // ------------------------------------------------------------------ puntos: burbujas de sueño, faroles, barcas
    const puntos = (vertexShader, fragmentShader, datos, nombre, extra = {}, orden = 4) => {
      const g = track(new THREE.BufferGeometry());
      for (const [k, d, n] of datos) g.setAttribute(k, new THREE.Float32BufferAttribute(d, n));
      const m = new THREE.Points(g, track(new THREE.ShaderMaterial({ uniforms: { ...U, ...extra }, vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
      m.renderOrder = orden; return poner(m, fixed, nombre);
    };
    const FAROL_FRAG = /* glsl */`
      uniform vec3 uCivColor; varying vec2 vA;
      void main(){
        float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;
        float a = smoothstep(0.42, 0.16, d) * 1.5 + pow(max(1.0 - d,0.0), 2.4) * 0.55;
        gl_FragColor = vec4(mix(uCivColor, vec3(1.0, 0.95, 0.85), smoothstep(0.35, 0.0, d) * 0.5) * a * vA.x, 1.0);
        #include <colorspace_fragment>
      }`;
    const PUNTO_FIN = /* glsl */`
      vec4 mv = modelViewMatrix * vec4(pf, 1.0); float px = tam * projectionMatrix[1][1] * uPx / -mv.z;
      vA.x *= clamp(px / 2.0, 0.0, 1.0) * min(1.0, px); gl_PointSize = max(px, 2.0); gl_Position = projectionMatrix * mv;`;
    if (v.variante === 'dormido') {
      const n = baja ? 26 : 64, d = [];
      for (let i = 0; i < n; i++) d.push(rng(), rng(), rng(), rng());
      puntos(/* glsl */`
        attribute vec4 aS; uniform float uTime; uniform float uPx; uniform mat3 uCara; varying vec2 vA; varying float vH;
        void main(){
          float u = fract(uTime * (0.018 + 0.016 * aS.y) + aS.x), an = aS.z * 6.2831853;
          vec3 b = normalize(vec3(sin(an) * 0.75, 0.35 + 0.55 * aS.w, 0.55 + 0.35 * cos(an)));
          vec3 p = b * (1.03 + 0.62 * u) + vec3(0.10 * sin(uTime * 0.35 + aS.x * 30.0) * u, 0.30 * u * u, 0.07 * cos(uTime * 0.3 + aS.z * 20.0) * u);
          vec3 pf = uCara * p; float tam = (0.014 + 0.034 * aS.y * aS.y) * smoothstep(0.0, 0.25, u);
          vA = vec2(smoothstep(0.0, 0.1, u) * smoothstep(1.0, 0.78, u), aS.w); vH = aS.w;
          ${PUNTO_FIN}
        }`, /* glsl */`
        uniform vec3 uGlowA; uniform vec3 uGlowB; uniform vec3 uSub; varying vec2 vA; varying float vH;
        void main(){
          vec2 q = gl_PointCoord - 0.5; float d = length(q) * 2.0; if (d > 1.0) discard;
          float aro = smoothstep(0.62, 0.9, d) * smoothstep(1.0, 0.92, d), bri = smoothstep(0.2, 0.05, length(q - vec2(-0.17, -0.18)));
          vec3 c = vH < 0.4 ? uGlowA : vH < 0.8 ? uGlowB : mix(uSub, vec3(1.0, 0.9, 0.6), 0.5);
          gl_FragColor = vec4(c * (aro * 0.75 + 0.12 + 0.75 * exp(-d * d * 14.0)) * vA.x + vec3(bri * 0.7 * vA.x), 1.0);
          #include <colorspace_fragment>
        }`, [['position', new Float32Array(n * 3), 3], ['aS', d, 4]], 'suenos');
    }

    // ------------------------------------------------------------------ civilización (en el marco de la cara)
    if (civ >= 1) {
      const lejosDeOjos = (d, m = 1) => v.ojos.every(o => d.angleTo(dirCara(o.yaw, o.pitch)) > (o.a * 1.32 + 0.05) * m) && !(v.boca && Math.abs(d.x) < v.boca.w + 0.06 && Math.abs(d.y - v.boca.y) < 0.14);
      const nAl = [0, 2, 4, 7, 9, 12][civ], aldeas = [];
      // las dos primeras, en los mofletes
      for (const s of [-1, 1]) { const x = s * (v.mof.x + 0.05), y = v.mof.y - 0.05; aldeas.push(new V3(x, y, Math.sqrt(Math.max(0.05, 1 - x * x - y * y))).normalize()); }
      let guard = 0;
      while (aldeas.length < nAl && guard++ < 500) { const d = dirCara(rng.range(-1.35, 1.35), rng.range(-1.05, 1.0)); if (lejosDeOjos(d) && aldeas.every(a => a.angleTo(d) > 0.3)) aldeas.push(d); }
      const casas = [], luces = [];
      const tA = new V3(), tB = new V3();
      const junto = (c, ang, a) => { tA.set(0, 1, 0).cross(c).normalize(); tB.crossVectors(c, tA); return c.clone().multiplyScalar(Math.cos(ang)).addScaledVector(tA, Math.sin(ang) * Math.cos(a)).addScaledVector(tB, Math.sin(ang) * Math.sin(a)).normalize(); };
      for (const al of aldeas.slice(0, nAl)) {
        const n = Math.round((baja ? 5 : 9) * (0.7 + 0.18 * civ));
        for (let i = 0; i < n; i++) {
          const d = junto(al, 0.02 + 0.10 * Math.sqrt(i / n) * rng.range(0.8, 1.2), i * 2.4), torre = i === 0 && civ >= 3;
          casas.push(...arr(d), torre ? 0.012 : rng.range(0.009, 0.016), torre ? rng.range(0.05, 0.08) : rng.range(0.010, 0.020), rng());
          if (torre) luces.push(d.x * 1.085, d.y * 1.085, d.z * 1.085, 0.030, rng());
        }
        if (civ >= 2) for (let i = 0; i < 4; i++) { const d = junto(al, rng.range(0.03, 0.13), rng() * 6.28).multiplyScalar(1.016); luces.push(...arr(d), rng.range(0.010, 0.016), rng()); }
      }
      // guirnaldas de farolillos entre aldeas vecinas
      if (civ >= 2) aldeas.slice(0, nAl).forEach((a, i) => {
        const v1 = aldeas.map((b, j) => [a.angleTo(b), j]).filter(x => x[1] > i).sort((x, y) => x[0] - y[0]).slice(0, civ >= 3 ? 2 : 1);
        for (const [an, j] of v1) {
          if (an > 1.2) continue;
          const n = Math.round(an / (baja ? 0.07 : 0.042));
          for (let k = 1; k < n; k++) { const u = k / n, d = a.clone().lerp(aldeas[j], u).normalize(); if (!lejosDeOjos(d, 0.95)) continue; const h = 1.012 + 0.016 * Math.abs(Math.sin(u * Math.PI * Math.round(n / 5))); luces.push(d.x * h, d.y * h, d.z * h, 0.0088, rng()); }
        }
      });
      const g = track(new THREE.InstancedBufferGeometry());
      const dome = new THREE.SphereGeometry(1, baja ? 6 : 9, baja ? 3 : 5, 0, Math.PI * 2, 0, Math.PI / 2);
      g.setAttribute('position', dome.attributes.position); g.setIndex(dome.index); dome.dispose();
      const pc = [], ps = []; for (let i = 0; i < casas.length; i += 6) { pc.push(casas[i], casas[i + 1], casas[i + 2]); ps.push(casas[i + 3], casas[i + 4], casas[i + 5]); }
      g.instanceCount = pc.length / 3; inst(g, 'aP', pc, 3); inst(g, 'aS', ps, 3);
      poner(new THREE.Mesh(g, track(new THREE.ShaderMaterial({
        uniforms: U, vertexShader: /* glsl */`
          attribute vec3 aP; attribute vec3 aS; uniform mat3 uCara; varying vec3 vF; varying vec3 vNf; varying vec3 vLoc; varying float vH; varying vec3 vRaiz;
          void main(){
            vec3 u = normalize(aP), e1 = normalize(cross(vec3(0.02, 1.0, 0.03), u)), e2 = cross(u, e1);
            vec3 q = vec3(position.x * aS.x, position.y * aS.y, position.z * aS.x), nq = normalize(vec3(position.x / aS.x, position.y / aS.y, position.z / aS.x));
            vF = uCara * (aP * 0.998 + e1 * q.x + u * q.y + e2 * q.z); vNf = uCara * (e1 * nq.x + u * nq.y + e2 * nq.z); vLoc = position; vH = aS.z; vRaiz = uCara * u;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(vF, 1.0);
          }`, fragmentShader: /* glsl */`
          uniform vec3 uCam; uniform vec3 uL; uniform vec3 uLightColor; uniform vec3 uP2; uniform vec3 uP0; uniform vec3 uCivColor; uniform float uCiv;
          varying vec3 vF; varying vec3 vNf; varying vec3 vLoc; varying float vH; varying vec3 vRaiz;
          void main(){
            float d = max(dot(normalize(vNf), uL), 0.0), noche = 1.0 - smoothstep(-0.15, 0.25, dot(vRaiz, uL)), an = atan(vLoc.x, vLoc.z+1e-7);
            vec3 alb = mix(uP2, vH < 0.33 ? vec3(0.85, 0.42, 0.36) : vH < 0.66 ? vec3(0.36, 0.45, 0.78) : vec3(0.88, 0.72, 0.42), 0.55);
            vec3 col = alb * (d * uLightColor * 0.8 + 0.03);
            float ven = smoothstep(0.35, 0.2, abs(fract(an * 0.955 + vH) - 0.5)) * smoothstep(0.12, 0.22, vLoc.y) * smoothstep(0.72, 0.6, vLoc.y) * step(1.5, uCiv);
            col = mix(col, uCivColor * (0.35 + 1.5 * noche), ven);
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }`,
      }))), fixed, 'aldeas');
      const lp = [], ls = []; for (let i = 0; i < luces.length; i += 5) { lp.push(luces[i], luces[i + 1], luces[i + 2]); ls.push(luces[i + 3], luces[i + 4]); }
      if (lp.length) puntos(/* glsl */`
        attribute vec2 aS; uniform float uTime; uniform float uPx; uniform mat3 uCara; uniform vec3 uL; varying vec2 vA;
        void main(){
          vec3 pf = uCara * position; float tam = aS.x * 2.4;
          vA = vec2(mix(0.12, 1.0, 1.0 - smoothstep(-0.2, 0.3, dot(normalize(pf), uL))) * (0.85 + 0.15 * sin(uTime * 2.0 + aS.y * 40.0)), 0.0);
          ${PUNTO_FIN}
        }`, FAROL_FRAG, [['position', lp, 3], ['aS', ls, 2]], 'faroles');
      // un farol en la punta de cada pestaña
      if (civ >= 3 && pes.length) {
        const n = pes.length / 4;
        puntos(/* glsl */`
          ${PARPADO_VERT}
          ${PES_GLSL}
          uniform float uPx; uniform vec3 uL; varying vec2 vA;
          void main(){
            int i = int(aPes.x + 0.5); vec3 tg; vec3 c = pestana(i, 1.0, tg); vec4 O = uOjo[i];
            vec3 pf = uMarco[i] * (c * O.y) + uCentro[i]; float tam = O.y * 0.115;
            vA = vec2(mix(0.45, 1.1, 1.0 - smoothstep(-0.2, 0.3, dot(normalize(pf), uL))) * (0.85 + 0.15 * sin(uTime * 1.7 + aPes.z * 9.0)), 0.0);
            ${PUNTO_FIN}
          }`, FAROL_FRAG, [['position', new Float32Array(n * 3), 3], ['aPes', pes, 4]], 'faroles-pestana', {}, 5);
      }
      // barcas-farol en órbita
      if (civ >= 4) {
        const n = (baja ? 40 : 90) * (civ - 3), e = [], s = [];
        for (let i = 0; i < n; i++) { const a = rng.dir(); e.push(...a); s.push(rng.range(1.12, 1.55), rng() * 6.283, rng.range(0.03, 0.09) * rng.sign(), rng.range(0.008, 0.014)); }
        puntos(/* glsl */`
          attribute vec4 aS; uniform float uTime; uniform float uPx; uniform vec3 uL; varying vec2 vA;
          void main(){
            vec3 e = normalize(position), a = normalize(cross(e, vec3(0.21, 0.93, 0.31))), b = cross(e, a); float an = aS.y + uTime * aS.z;
            vec3 pf = (a * cos(an) + b * sin(an)) * (aS.x + 0.01 * sin(uTime * 0.5 + aS.y * 5.0)); float tam = aS.w * 2.2;
            vA = vec2(0.55 + 0.45 * sin(uTime * 1.1 + aS.y * 11.0) * 0.4, 0.0);
            ${PUNTO_FIN}
          }`, FAROL_FRAG, [['position', e, 3], ['aS', s, 4]], 'barcas');
      }
      if (civ >= 4) { yield 'gafas'; yield* gafas(); yield 'gafas'; }
    }

    // Gafas orbitales (o un móvil de cuna si duerme). En el nivel 4 están a medio construir.
    function* gafas() {
      const matS = (extra = {}, { fs, ...o } = {}) => track(new THREE.ShaderMaterial({
        uniforms: { ...U, uHecho: { value: civ >= 5 ? 1.01 : 0.62 }, ...extra }, side: THREE.DoubleSide, ...o,
        vertexShader: /* glsl */`
          attribute vec3 aCara; uniform mat3 uCara; uniform float uGiro; varying vec3 vF; varying vec3 vNf; varying vec2 vUv; varying vec3 vCa;
          void main(){
            vec3 p = position, nr = normal; float c = cos(uGiro), s = sin(uGiro); mat3 G = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
            p = G * p; nr = G * nr; vCa = position;
            vF = uCara * (p + aCara); vNf = uCara * nr; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(vF, 1.0);
          }`,
        fragmentShader: fs || /* glsl */`
          uniform vec3 uCam; uniform vec3 uL; uniform vec3 uLightColor; uniform vec3 uCivColor; uniform float uTime; uniform float uHecho; uniform vec3 uMetal;
          varying vec3 vF; varying vec3 vNf; varying vec2 vUv; varying vec3 vCa;
          float h(float x){ return fract(sin(x * 91.7) * 4375.85); }
          void main(){
            float u = fract(vUv.x + 0.25), borde = step(uHecho, u);
            if (borde > 0.5 && (fract(u * 46.0) > 0.16 && abs(fract(vUv.y * 4.0) - 0.5) > 0.16)) discard;     // andamio de lo que falta
            vec3 N = normalize(vNf), V = normalize(uCam - vF); if (dot(N, V) < 0.0) N = -N;
            float d = max(dot(N, uL), 0.0), panel = 0.86 + 0.14 * step(0.08, fract(u * 72.0));
            vec3 col = uMetal * (d * 0.62 * uLightColor + 0.05) * panel + uLightColor * pow(max(dot(N, normalize(uL + V)), 0.0), 40.0) * 0.5;
            float seg = floor(u * 144.0), v4 = abs(fract(vUv.y * 2.0) - 0.5);
            float luz = step(0.42, h(seg)) * smoothstep(0.34, 0.22, abs(fract(u * 144.0) - 0.5)) * smoothstep(0.09, 0.05, abs(v4 - 0.25)) * (1.0 - borde);
            col += uCivColor * luz * 1.25 + uCivColor * borde * 0.10;
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
          }`,
      }));
      const cero = (g, c) => { const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(c, i * 3); g.setAttribute('aCara', new THREE.BufferAttribute(a, 3)); return track(g); };
      const metal = { uMetal: { value: C(rng.pick([0xe8c88a, 0xd8d4f0, 0xf0b8a0])) }, uGiro: { value: 0 } };
      if (v.variante !== 'dormido') {
        const sel = v.variante === 'sonrisa' ? v.ojos.slice(0, 2) : [v.ojos[0]];
        const mm = matS(metal);
        const z = 1.0 + Math.max(...sel.map(o => o.sal + o.a * 0.36)) + 0.05;
        const cs = sel.map(o => { const d = dirCara(o.yaw, o.pitch); return new V3(d.x * 1.04, d.y * 1.04, z - 0.12 * Math.abs(o.yaw)); });
        sel.forEach((o, i) => {
          const R = o.a * (sel.length > 1 ? 1.16 : 1.1);
          poner(new THREE.Mesh(cero(new THREE.TorusGeometry(R, 0.021, baja ? 6 : 10, baja ? 48 : 110), arr(cs[i])), mm), fixed, 'gafas');
          const lente = matS({ ...metal }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fs: /* glsl */`
            uniform vec3 uCam; uniform vec3 uL; uniform vec3 uLightColor; uniform vec3 uGlowB; uniform float uTime; uniform float uHecho; varying vec3 vF; varying vec3 vNf; varying vec2 vUv; varying vec3 vCa;
            void main(){
              vec2 q = vUv * 2.0 - 1.0; float r = length(q); if (uHecho < 1.0) discard;
              float ban = smoothstep(0.10, 0.0, abs(q.x + q.y * 0.55 + 0.30)) * 0.5 + smoothstep(0.035, 0.0, abs(q.x + q.y * 0.55 + 0.08)) * 0.35;
              vec3 col = uLightColor * ban * 0.10 * smoothstep(1.0, 0.8, r) + mix(uGlowB, vec3(1.0), 0.5) * pow(max(r,0.0), 6.0) * 0.16;
              gl_FragColor = vec4(col, 1.0);
              #include <colorspace_fragment>
            }` });
          const m = poner(new THREE.Mesh(cero(new THREE.CircleGeometry(R, baja ? 32 : 64), arr(cs[i])), lente), fixed, 'lente'); m.renderOrder = 6;
        });
        yield 'gafas'; // puente, patillas o cadenita de luces
        const curva = (pts, r) => poner(new THREE.Mesh(cero(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), baja ? 14 : 34, r, 6), [0, 0, 0]), mm), fixed, 'montura');
        if (sel.length > 1) {
          const R0 = sel[0].a * 1.16;
          curva([new V3(cs[0].x + R0 * 0.93, cs[0].y + R0 * 0.3, cs[0].z), new V3(0, cs[0].y + R0 * 0.52, z + 0.03), new V3(cs[1].x - R0 * 0.93, cs[1].y + R0 * 0.3, cs[1].z)], 0.017);
          for (const i of [0, 1]) { const s = i ? 1 : -1; curva([new V3(cs[i].x + s * R0, cs[i].y + 0.03, cs[i].z), new V3(s * 1.06, cs[i].y + 0.05, 0.62), new V3(s * 1.12, cs[i].y + 0.02, 0.05), new V3(s * 1.05, cs[i].y - 0.12, -0.3)], 0.015); }
        } else {
          const R0 = sel[0].a * 1.1, l = [], n = baja ? 26 : 60, s = v.ox > 0 ? -1 : 1;
          const c = new THREE.CatmullRomCurve3([new V3(cs[0].x + s * R0 * 0.86, cs[0].y - R0 * 0.52, z), new V3(s * 0.72, -0.72, 0.62), new V3(s * 1.02, -0.62, 0.1), new V3(s * 1.1, -0.1, -0.25), new V3(s * 0.9, 0.35, -0.6)]);
          for (let i = 0; i <= n; i++) l.push(...arr(c.getPoint(i / n)));
          puntos(/* glsl */`
            uniform float uPx; uniform mat3 uCara; varying vec2 vA;
            void main(){ vec3 pf = uCara * position; float tam = 0.026; vA = vec2(0.8, 0.0); ${PUNTO_FIN} }`, FAROL_FRAG, [['position', l, 3]], 'cadenita', {}, 5);
        }
      } else {
        // móvil de cuna: aro inclinado sobre la frente con estrellas, lunas y planetas que giran despacio
        const c = [0, 1.27, 0.48], R = 0.42, giro = { value: 0 }; metal.uGiro = giro;
        const mm = matS(metal), aro = new THREE.TorusGeometry(R, 0.012, baja ? 5 : 8, baja ? 40 : 90); aro.rotateX(Math.PI / 2);
        poner(new THREE.Mesh(cero(aro, c), mm), fixed, 'movil');
        const forma = (puntas, r0, r1) => { const s = new THREE.Shape(); for (let i = 0; i <= puntas * 2; i++) { const a = (i / (puntas * 2)) * Math.PI * 2 + Math.PI / 2, r = i % 2 ? r1 : r0; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } return s; };
        const luna = () => { const s = new THREE.Shape(); s.absarc(0, 0, 0.062, 0.6, Math.PI * 2 - 0.6, false); s.absarc(0.034, 0, 0.044, Math.PI * 2 - 0.95, 0.95, true); return s; };
        const n = civ >= 5 ? 7 : 4, glow = track(new THREE.ShaderMaterial({ uniforms: { ...U, uGiro: giro }, side: THREE.DoubleSide, vertexShader: mm.vertexShader, fragmentShader: /* glsl */`
          uniform vec3 uCam; uniform vec3 uL; uniform vec3 uLightColor; uniform vec3 uCivColor; uniform vec3 uGlowB; varying vec3 vF; varying vec3 vNf; varying vec2 vUv; varying vec3 vCa;
          void main(){ vec3 N = normalize(vNf); float d = abs(dot(N, uL)); float an = atan(vCa.x, vCa.z+1e-7);
            vec3 c = mix(uCivColor, uGlowB, 0.5 + 0.5 * sin(an * 3.0)); gl_FragColor = vec4(c * (0.75 + 0.35 * d * uLightColor), 1.0);
            #include <colorspace_fragment>
          }` }));
        for (let i = 0; i < n; i++) {
          const a = (i / 7) * Math.PI * 2, x = Math.cos(a) * R, zz = Math.sin(a) * R, baj = 0.13 + 0.07 * (i % 3);
          const g = i % 3 === 0 ? new THREE.ExtrudeGeometry(forma(5, 0.068, 0.031), { depth: 0.012, bevelEnabled: false }) : i % 3 === 1 ? new THREE.ExtrudeGeometry(luna(), { depth: 0.012, bevelEnabled: false, curveSegments: 10 }) : new THREE.SphereGeometry(0.036, 14, 10);
          g.rotateY(rng.range(-0.4, 0.4)); g.translate(x, -baj, zz);
          poner(new THREE.Mesh(cero(g, c), glow), fixed, 'colgante');
          const h = new THREE.CylinderGeometry(0.0022, 0.0022, baj, 4, 1, true); h.translate(x, -baj / 2, zz); poner(new THREE.Mesh(cero(h, c), mm), fixed, 'hilo');
        }
        v._giro = giro;
      }
    }

    // ------------------------------------------------------------------ mirada, parpadeo y respiración
    const inv = new THREE.Matrix4(), rel = new THREE.Matrix4(), camF = new V3(), der = new V3(), arrC = new V3(), luz = new V3(), Z = new V3(), X = new V3(), Y = new V3(), tY = new V3();
    const qObj = new THREE.Quaternion(), qCara = new THREE.Quaternion(), qR = new THREE.Quaternion(), mB = new THREE.Matrix4(), ejeZ = new V3(0, 0, 1), tmp = new V3(), v2 = new THREE.Vector2();
    const est = v.ojos.map((o, i) => { const d = dirCara(o.yaw, o.pitch), x = new V3(0, 1, 0).cross(d).normalize(), y = d.clone().cross(x); return { d, x, y, g: new V3(0, 0, 1), pu: 0.4, i, o, ab: 1 }; });
    let visto = false, pend = 0, tiempo = 0;
    const azar = (n) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
    const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

    function parpadeo(o, t) { // 0 abierto … 1 cerrado
      const u = t - o.fase; if (u < 0) return 0;
      const n = Math.floor(u / o.per), f = u - n * o.per, r = azar(n + o.fase * 13);
      const uno = (x) => suave(0, 0.13, x) * (1 - suave(0.17, 0.42, x));
      if (r < 0.2) return Math.max(uno(f), uno(f - 0.5));                      // doble
      if (r > 0.86) return suave(0, 0.8, f) * (1 - suave(1.1, 2.0, f));        // parpadeo lento, como los gatos
      return uno(f);
    }
    function alPintar(renderer, _s, camera) {
      // cámara, luz y piel, en el marco fijo (siempre al día)
      inv.copy(fixed.matrixWorld).invert();
      camF.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inv); U.uCam.value.copy(camF);
      U.uL.value.copy(ctx.lightDir).transformDirection(inv);
      der.setFromMatrixColumn(camera.matrixWorld, 0).transformDirection(inv); arrC.setFromMatrixColumn(camera.matrixWorld, 1).transformDirection(inv);
      U.uCDer.value.copy(der); U.uCArr.value.copy(arrC);
      U.uR2F.value.setFromMatrix4(rel.multiplyMatrices(inv, root.matrixWorld));
      const rt = renderer.getRenderTarget(); U.uPx.value = (rt ? rt.height : renderer.getDrawingBufferSize(v2).y) * 0.5;
      if (visto && pend <= 0) return;
      const dt = Math.min(pend, 0.1), t = tiempo; pend = 0;
      // la cara busca la cámara, un poco ladeada, y se desliza hacia ella sin prisa
      Z.copy(camF).normalize(); X.crossVectors(arrC, Z).normalize(); Y.crossVectors(Z, X);
      const dormido = v.variante === 'dormido';
      const ox = v.ox + 0.03 * Math.sin(t * 0.21), oy = v.oy + 0.02 * Math.sin(t * 0.29 + 1.0);
      tmp.copy(Z).addScaledVector(X, ox).addScaledVector(Y, oy).normalize();
      X.crossVectors(Y, tmp).normalize(); Y.crossVectors(tmp, X); mB.makeBasis(X, Y, tmp); qObj.setFromRotationMatrix(mB);
      qR.setFromAxisAngle(ejeZ, v.giro * (dormido ? 1.6 : 1) + 0.035 * Math.sin(t * 0.33)); qObj.multiply(qR);
      if (!visto) qCara.copy(qObj); else { const an = qCara.angleTo(qObj); if (an > 1e-5) qCara.slerp(qObj, Math.min(1 - Math.exp(-dt * 0.85), (0.55 * dt) / an)); }
      mB.makeRotationFromQuaternion(qCara); U.uCara.value.setFromMatrix4(mB);
      for (const e of est) {
        const o = e.o, O = U.uOjo.value[e.i], M = U.uMarco.value[e.i], m = U.uMira.value[e.i];
        X.copy(e.x).applyQuaternion(qCara); Y.copy(e.y).applyQuaternion(qCara); Z.copy(e.d).applyQuaternion(qCara);
        M.set(X.x, Y.x, Z.x, X.y, Y.y, Z.y, X.z, Y.z, Z.z); U.uMarcoB.value[e.i].copy(M); U.uCentro.value[e.i].copy(Z).multiplyScalar(O.x);
        const luzOjo = suave(-0.35, 0.65, Z.dot(U.uL.value));
        // mirada en el marco del ojo: hacia la cámara, con microsaltos y alguna distracción
        tmp.copy(camF).addScaledVector(Z, -O.x).normalize();
        if (o.tor) { // los saltones se estiran hacia quien mira, como los de un caracol
          Z.lerp(tmp, o.tor).normalize(); tY.set(0, 1, 0).applyQuaternion(qCara); X.crossVectors(tY, Z).normalize(); Y.crossVectors(Z, X);
          M.set(X.x, Y.x, Z.x, X.y, Y.y, Z.y, X.z, Y.z, Z.z);
        }
        let gx = tmp.dot(X), gy = tmp.dot(Y), gz = Math.max(tmp.dot(Z), 0.05);
        const k = Math.floor(t / 2.7 + e.i * 0.37); gx += (azar(k + e.i * 7) - 0.5) * 0.09; gy += (azar(k * 1.7 + 3 + e.i) - 0.5) * 0.07;
        const c = (t + e.i * 5.3 * (v.variante === 'ojitos' ? 1 : 0)) % 17; if (c > 12.5 && c < 14.6) { const kk = Math.floor(t / 17); gx += (azar(kk + e.i * 3) - 0.5) * 1.1; gy += (azar(kk * 3 + 1 + e.i) - 0.35) * 0.6; }
        if (dormido) { gx = 0.42 * Math.sin(t * 0.5 + e.i * 0.2) * Math.sin(t * 0.13); gy = 0.12 * Math.sin(t * 0.37); gz = 1; }
        const lim = o.tor ? 0.85 : 0.62, l = Math.hypot(gx, gy) / gz; if (l > lim) { gx *= lim / l; gy *= lim / l; }
        tmp.set(gx, gy, gz).normalize();
        if (!visto) e.g.copy(tmp); else e.g.lerp(tmp, 1 - Math.exp(-dt * 8)).normalize();
        // pupila: se abre en la sombra y un poco más si te acercas (le caes bien)
        const cerca = 1 - suave(1.8, 3.2, camF.length());
        const pu = 0.66 - 0.27 * luzOjo + 0.06 * cerca + 0.012 * Math.sin(t * 1.7 + e.i);
        e.pu = visto ? e.pu + (pu - e.pu) * (1 - Math.exp(-dt * 1.6)) : pu;
        m.set(e.g.x, e.g.y, e.g.z, e.pu);
        // párpados
        let ab = 1 - parpadeo(o, t);
        if (o.cerrado === 1) { const s = (t + 6) % 34; ab = 0.34 * suave(24, 26.5, s) * (1 - suave(29, 31, s)); }                 // cada medio minuto entreabre un poco
        else if (o.cerrado === 2) { const s = t % 19; ab = suave(10, 10.7, s) * (1 - suave(17.6, 18.3, s)) * ab; }            // cierra los ojos de contento y los abre a ratos
        const baja2 = e.g.y * 0.35; O.z = Math.max(0, (o.up + baja2) * ab); O.w = Math.max(0, (o.lo - baja2 * 0.6) * ab);
      }
      visto = true;
    }

    return {
      root, mesh, fixed,
      update(dt, t) {
        pend += dt; tiempo = t;
        const s = 1 + 0.011 * Math.sin((t / v.respira) * Math.PI * 2) + 0.0035 * Math.sin((t / v.respira) * Math.PI * 4 + 0.6);
        root.scale.setScalar(s); fixed.scale.setScalar(s);
        if (v._giro) v._giro.value = t * 0.16;
      },
    };
  },
};

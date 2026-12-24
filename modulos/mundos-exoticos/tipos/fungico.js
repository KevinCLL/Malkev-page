// Mundo fúngico · equipo B ("vida")
// Superficie violeta oscura cruzada por redes de micelio que laten, setas gigantes instanciadas
// (tallo + sombrero, visibles en el limbo), anillos de hadas, halos y deriva de esporas.
// De noche el planeta entero se enciende: cian, magenta, verde ácido o ámbar según la paleta.

const PALETAS = [
  { id: 'violeta-cian', nombre: 'Violeta y cian', peso: 24,
    suelo: [0x0d0719, 0x241238, 0x45285f], musgo: 0x3c2a6e, glowA: 0x3ff3ff, glowB: 0xff4fd8,
    cap: 0xa98cf2, cap2: 0x6a4bc4, tallo: 0xe3d8f5, atmo: 0x8064ff, cielo: [0x4b3a8a, 0xc79cff, 0x0a0618] },
  { id: 'acido', nombre: 'Musgo ácido', peso: 18,
    suelo: [0x100a1a, 0x261a36, 0x3e2e4c], musgo: 0x3f4c1e, glowA: 0xa8ff3a, glowB: 0xf2ff74,
    cap: 0xff8b3d, cap2: 0xb84a1f, tallo: 0xf2e6c8, atmo: 0x9bd860, cielo: [0x3f5a3a, 0xd8f59a, 0x060b06] },
  { id: 'magenta', nombre: 'Magenta nocturno', peso: 13,
    suelo: [0x16061a, 0x34103a, 0x5a2056], musgo: 0x5e1f4f, glowA: 0xff3fc6, glowB: 0xffa8f0,
    cap: 0xff7fae, cap2: 0xb83a78, tallo: 0xf7dbe8, atmo: 0xff6ad5, cielo: [0x5c2a5c, 0xffa6de, 0x10040f] },
  { id: 'ambar', nombre: 'Ámbar de gruta', peso: 15,
    suelo: [0x160a0c, 0x33191c, 0x52302c], musgo: 0x4a3a1a, glowA: 0xffb347, glowB: 0xffe58a,
    cap: 0xd8433a, cap2: 0x8e1f1c, tallo: 0xf3e3c6, atmo: 0xe0a060, cielo: [0x5a3e28, 0xffcf8a, 0x0c0704] },
  { id: 'abisal', nombre: 'Azul abisal', peso: 15,
    suelo: [0x060a18, 0x12203e, 0x22385e], musgo: 0x1d3a5a, glowA: 0x4fb4ff, glowB: 0x9ffcff,
    cap: 0x3fd6c2, cap2: 0x1f7f8a, tallo: 0xd8eef5, atmo: 0x5aa0ff, cielo: [0x24406a, 0x9fd8ff, 0x03060f] },
  { id: 'coral', nombre: 'Coral y menta', peso: 15,
    suelo: [0x100c14, 0x2a1d26, 0x4a3240], musgo: 0x2f4a40, glowA: 0x5cffc4, glowB: 0xff8a7a,
    cap: 0xff9a7a, cap2: 0xc2505a, tallo: 0xf6e8dc, atmo: 0xff9a8a, cielo: [0x4a3346, 0xffc2b0, 0x0b070b] },
];

const VARIANTES = [
  { id: 'bosque', nombre: 'Bosque de sombreros', peso: 32, setas: 1.0, gigante: 1.0, micelio: 0.8, anillos: 0.5, esporas: 0.8, bejines: 0.2 },
  { id: 'red', nombre: 'Red de micelio', peso: 26, setas: 0.45, gigante: 0.7, micelio: 1.35, anillos: 0.4, esporas: 0.7, bejines: 0.15 },
  { id: 'hadas', nombre: 'Anillos de hadas', peso: 22, setas: 0.8, gigante: 0.85, micelio: 0.75, anillos: 1.4, esporas: 0.8, bejines: 0.25 },
  { id: 'esporada', nombre: 'Gran esporada', peso: 20, setas: 0.7, gigante: 0.9, micelio: 0.9, anillos: 0.5, esporas: 1.6, bejines: 0.75 },
];

const pickW = (rng, arr) => rng.weighted(arr.map(x => [x, x.peso]));

export default {
  id: 'fungico',
  nombre: 'Mundo fúngico',
  familia: 'vida',
  zonas: ['habitable', 'exterior'],
  peso: 10,
  descripcionCorta: 'Setas del tamaño de montañas y un micelio que se enciende cada noche.',
  epitetos: ['de las Esporas', 'Micelial', 'Luminiscente', 'de los Mil Sombreros', 'Somnoliento', 'de Terciopelo', 'del Anillo'],
  radioKm: [2600, 8800],
  lunas: [0, 4],
  lunaPesos: { exotica: 4, rocosa: 3, helada: 2, oceano: 1 },
  civilizacion: [30, 18, 18, 16, 11, 7],

  spec(rng, base) {
    const V = pickW(rng, VARIANTES);
    let P = pickW(rng, PALETAS);
    if (base.temperatura != null && base.temperatura < -30 && rng.chance(0.6)) P = PALETAS.find(p => p.id === 'abisal');
    if (base.temperatura != null && base.temperatura > 45 && rng.chance(0.6)) P = PALETAS.find(p => p.id === 'ambar');
    const alturaSeta = Math.round(rng.range(3, 14) * V.gigante * 10) / 10;
    const temperatura = Math.round(base.temperatura ?? rng.range(4, 26));
    const nAnillos = V.id === 'hadas' ? rng.int(5, 8) : rng.int(2, 5);

    const desc = [
      'Bajo un cielo de color uva, {nombre} late despacio: una red de micelio del tamaño de un continente que se enciende como una ciudad cuando cae la noche.',
      'Las setas de {lugar} son tan altas que tienen clima propio: llueve debajo del sombrero y hace sol encima.',
      'Cada noche {nombre} brilla en tonos que no salen en ninguna caja de rotuladores. El ordenador de a bordo dice «bioluminiscencia»; Tuerca, que el planeta sueña en voz alta.',
      'Un mundo húmedo y silencioso donde todo está conectado por hilos: si pisas una seta en {lugar}, otra estornuda en las antípodas.',
      'Desde órbita parece un plano de metro dibujado con tiza luminosa: las líneas de micelio unen anillos de hadas como si fueran estaciones.',
      'El suelo de {nombre} es blando como una alfombra de terciopelo y cruje un poco al pisarlo, como las páginas de un libro viejo.',
      'Las esporas flotan sobre {lugar} como polvo de estrellas a cámara lenta. Huelen a pan recién hecho, y eso es precisamente lo sospechoso.',
    ];
    if (V.id === 'bosque') desc.push('Un bosque de sombreros cubre medio planeta; desde arriba parece un tablero lleno de fichas redondas esperando a que alguien mueva.');
    if (V.id === 'red') desc.push('El micelio de {nombre} es una sola criatura con mil millones de kilómetros de hilo. Piensa despacio, pero piensa bonito.');
    if (V.id === 'hadas') desc.push('Los anillos de hadas de {nombre} se ven desde el espacio: círculos perfectos de setas, como si alguien hubiera apoyado vasos gigantes en la mesa del sistema solar.');
    if (V.id === 'esporada') desc.push('Durante la gran esporada, {nombre} suelta tantas esporas que la atmósfera entera brilla; los pilotos lo llaman «la nevada al revés».');

    const lugares = ['el Anillo de las Mil Lámparas', 'el Bosque de los Sombreros Altos', 'la Llanura del Micelio Dormido', 'las Grutas de la Esporada', 'el Círculo de las Siete Setas', 'la Charca del Estornudo', 'el Valle del Pan Recién Hecho'];
    const leyendas = [
      'Dicen que en {lugar} hay un anillo de hadas perfecto donde, si te sientas en el centro, el micelio te cuenta los sueños de todo el planeta. Dura tres segundos y luego te entra hambre.',
      'Una vieja historia asegura que la seta más alta de {lugar} es una antena, y que lleva siglos intentando sintonizar una emisora de música para estudiar.',
      'Los registros de la sonda hablan de un círculo de setas que avanza medio metro cada siglo, como una partida de ajedrez jugada con muchísima calma.',
      'Cuentan que unas esporas se posaron sobre una consola abandonada en {lugar} y que desde entonces crece allí un bosque con forma de mando.',
      'Hay quien jura que, vistas desde órbita, las líneas de micelio escriben «hola». El ordenador de a bordo opina que pone «hoja». La caligrafía fúngica no es su fuerte.',
    ];
    const civFrases = [
      'Sus habitantes cuelgan farolillos de los sombreros y viven en aldeas dentro de los anillos de hadas, donde nadie llega tarde porque todos se despiertan con el mismo «pop».',
      'Una cultura paciente que se comunica a través del micelio: un mensaje tarda una semana en cruzar {lugar}, pero llega oliendo a bosque.',
      'Sus ciudades no se construyen, se cultivan: se plantan en primavera y se mudan en otoño.',
      'Organizan torneos de juegos de mesa que duran una estación entera; las fichas son esporas y el tablero, un anillo de hadas.',
      'Sus bibliotecas son setas huecas: cada laminilla guarda una página, y hay que leer muy bajito para no despertar al libro.',
    ];

    const extras = {
      'Variante': V.nombre,
      'Paleta': P.nombre,
      'Seta más alta': `${alturaSeta} km`,
      'Anillos de hadas visibles': String(nAnillos),
    };

    const superficie = {
      caminable: true, plataforma: null,
      suelo: 'micelio esponjoso',
      paleta: [P.suelo[0], P.suelo[1], P.suelo[2], P.musgo, P.cap],
      rugosidad: +(0.45 + rng.range(-0.1, 0.1)).toFixed(2),
      relieve: +(V.id === 'red' ? 0.25 : 0.38 + rng.range(-0.1, 0.12)).toFixed(2),
      biomas: V.id === 'hadas' ? ['anillos de hadas', 'pradera de terciopelo', 'bosque de sombreros']
        : V.id === 'red' ? ['llanura de micelio luminoso', 'nudos de hifas', 'charcas de rocío']
        : V.id === 'esporada' ? ['campos de bejines', 'niebla de esporas', 'grutas húmedas']
        : ['bosque de setas gigantes', 'sotobosque de laminillas', 'claros de musgo'],
      liquido: { tipo: 'rocío luminoso', color: P.glowA, nivel: 0.12 },
      cielo: { dia: P.cielo[0], horizonte: P.cielo[1], noche: P.cielo[2], estrellasDeDia: false },
      niebla: { color: P.atmo, densidad: +(0.3 + 0.25 * V.esporas).toFixed(2) },
      luzAmbiente: P.suelo[2],
      emisivo: { color: P.glowA, intensidad: +(0.55 + 0.25 * V.micelio).toFixed(2) },
      flora: V.id === 'esporada' ? ['setas bejín gigantes', 'setas de sombrero', 'hongos de micelio luminoso', 'líquenes de terciopelo']
        : ['setas gigantes', 'hongos de micelio luminoso', 'líquenes de terciopelo', 'setas bejín'],
      rocas: ['tocones fósiles', 'rocas con liquen'],
      rocasCiv: ['faroles de seta', 'cúpulas-seta de las aldeas', 'torres de laminillas'],
      particulas: V.id === 'esporada' ? ['esporas', 'polvo luminoso', 'luciernagas'] : ['esporas', 'luciernagas'],
      clima: ['niebla de esporas', 'lluvia tibia'],
      sonido: ['goteo suave', 'pop de sombreros', 'zumbido grave del micelio'],
      fauna: ['reptantes de concha luminosa', 'voladores con alas de polilla', 'pastadores de esporas'],
      vida: +(0.4 + rng.range(0, 0.2)).toFixed(2),
    };

    const glowHue = rng();
    return {
      meta: {
        temperatura, gravedad: +rng.range(0.55, 1.05).toFixed(2), duracionDia: +rng.range(18, 64).toFixed(1),
        habitabilidad: Math.round(rng.range(38, 72)),
        atmosfera: rng.pick(['húmeda, de nitrógeno y esporas dulces', 'templada, con niebla de esporas y olor a pan', 'densa y quieta, cargada de polvo luminoso']),
        descripcion: desc, lugares, leyendas, civFrases, extras, superficie,
      },
      visual: {
        variante: V.id, pal: P, V,
        seed3: [rng.range(-40, 40), rng.range(-40, 40), rng.range(-40, 40)],
        nAnillos, glowHue,
        atmo: { color: P.atmo, strength: 0.3 + 0.08 * V.esporas, shell: 1.09, nightGlow: 0.06 + 0.05 * V.esporas },
        rings: 0.08, ringHue: 0.78,
        spin: rng.range(0.025, 0.06),
        civColor: rng.pick([0xffc46b, 0xffd98a, 0xff9e5e, P.glowB]),
      },
    };
  },

  build(v, ctx) {
    const { THREE, track, rng, detail } = ctx;
    const P = v.pal, V = v.V;
    const baja = detail.nivel === 'baja', media = detail.nivel === 'media';
    const C = (hex) => new THREE.Color(hex);
    const root = new THREE.Group();
    const seed3 = new THREE.Vector3(...v.seed3);

    // ---------- anillos de hadas (compartidos por la superficie y las setas) ----------
    const rings = [];
    for (let i = 0; i < 8; i++) {
      if (i < v.nAnillos) {
        const d = new THREE.Vector3(...rng.dir());
        const r = i === 0 && V.id === 'hadas' ? rng.range(0.28, 0.42) : rng.range(0.07, 0.26) * (V.id === 'hadas' ? 1.2 : 1);
        rings.push(new THREE.Vector4(d.x, d.y, d.z, r));
      } else rings.push(new THREE.Vector4(0, 1, 0, -1));
    }

    // ---------- superficie ----------
    const NOISE = ctx.NOISE_GLSL, LIGHT = ctx.LIGHT_GLSL, CITY = ctx.CITY_GLSL;
    const surfFrag = /* glsl */`
      uniform vec3 uLightDir; uniform vec3 uLightColor; uniform float uTime;
      uniform vec3 uSeed; uniform vec3 uG0; uniform vec3 uG1; uniform vec3 uG2; uniform vec3 uMoss;
      uniform vec3 uGlowA; uniform vec3 uGlowB; uniform vec3 uCap; uniform vec3 uCap2;
      uniform float uMyc; uniform float uRingAmt; uniform vec4 uRings[8];
      uniform float uCiv; uniform vec3 uCivColor;
      varying vec3 vObj; varying vec3 vNormalV; varying vec3 vViewPos; varying vec3 vWorldPos; varying vec3 vWorldN;
      ${NOISE}
      ${LIGHT}
      ${CITY}
      vec3 bumpN(vec3 pos, vec3 N, float h){
        vec3 dpx = dFdx(pos), dpy = dFdy(pos);
        float dhx = dFdx(h), dhy = dFdy(h);
        vec3 r1 = cross(dpy, N), r2 = cross(N, dpx);
        float det = dot(dpx, r1);
        vec3 g = sign(det) * (dhx * r1 + dhy * r2);
        return normalize(abs(det) * N - g);
      }
      float lineAA(float e, float w){ float fw = max(fwidth(e), 1e-5); return clamp((w - e) / fw + 0.5, 0.0, 1.0) * clamp(w / fw * 2.0, 0.2, 1.0); }
      void main(){
        vec3 n = normalize(vObj);
        vec3 p = n * 1.7 + uSeed;
        vec3 w = vec3(0.0);
        // h: altura; reg: bosques; dens: densidad del micelio; hy: hifas; dots: puntos de los anillos; capsN: sombreros; mu: musgo; gm: mezcla del brillo
        ${ctx.ruidosGLSL([['w.x', 'p*1.3'], ['w.y', 'p*1.3+vec3(5.2,1.3,2.8)'], ['w.z', 'p*1.3+vec3(9.1,4.7,7.3)'], ['h', 'p*1.6+w*0.5', 'OCT'], ['reg', 'p*0.9-w*0.35+11.0', 3], ['dens', 'p*0.8+w*0.4+4.0'],
    ['hy', 'n*15.0+w*1.5+uSeed'], ['dots', 'n*72.0+uSeed'], ['capsN', 'n*36.0+w*2.0'], ['mu', 'n*4.5-w+3.0'], ['gm', 'n*1.4+uSeed*0.21']])}
        h = h * 0.5 + 0.5;
        reg = smoothstep(0.45, 0.62, reg * 0.5 + 0.5);
        dens = smoothstep(0.35, 0.75, dens * 0.5 + 0.5);

        // micelio fractal: aristas de voronoi (ramas) a dos escalas + hifas finas
        vec3 q = n * 3.4 + w * 0.22 + uSeed * 0.37;
        ${ctx.celdasGLSL([['v1', 'q'], ['v2', 'q*2.9+3.7+w*0.3']])}
        float vein1 = lineAA(v1.y - v1.x, 0.02) * (0.35 + 0.65 * smoothstep(0.1, 0.6, dens + 0.25 * reg));
        float vein2 = lineAA(v2.y - v2.x, 0.04) * dens;
        hy = 1.0 - abs(hy);
        float hyph = smoothstep(0.94, 0.99, hy) * dens * 0.6;
        float node = smoothstep(0.08, 0.0, v1.x) * step(0.5, v1.z);
        float myc = clamp(vein1 * (0.65 + 0.35 * dens) + vein2 * 0.7 + hyph + node, 0.0, 1.5) * uMyc;

        // anillos de hadas
        float ring = 0.0, inner = 0.0;
        for (int i = uMxCero; i < 8; i++) {
          vec4 R = uRings[i];
          if (R.w < 0.0) continue;
          float d = acos(clamp(dot(n, R.xyz), -1.0, 1.0));
          float rr = R.w * (1.0 + 0.05 * snoise(n * 9.0 + float(i)));
          ring += lineAA(abs(d - rr), 0.005);
          inner += smoothstep(rr, rr * 0.5, d);
        }
        inner = clamp(inner, 0.0, 1.0);
        dots = smoothstep(0.0, 0.5, dots);
        float ringGlow = ring * (0.3 + 0.7 * dots) * uRingAmt;

        // alfombra de sombreros diminutos en los bosques, musgo y claros polvorientos
        float carpet = smoothstep(0.15, 0.6, capsN) * reg;
        float moss = smoothstep(0.05, 0.55, mu) * (1.0 - reg * 0.6);

        vec3 alb = mix(uG0, uG1, smoothstep(0.2, 0.62, h));
        alb = mix(alb, uG2, smoothstep(0.55, 0.85, h) * 0.85);
        alb = mix(alb, uMoss, moss * 0.6);
        alb = mix(alb, mix(uCap2, uCap, smoothstep(0.45, 0.9, capsN)) * 0.75, carpet * 0.45);
        alb = mix(alb, uMoss * 0.7, inner * 0.4);
        float glowMix = smoothstep(0.25, 0.85, gm * 0.5 + 0.5);
        vec3 glowCol = mix(uGlowA, uGlowB, glowMix * 0.7 + node * 0.4);
        alb = mix(alb, mix(uG2 * 1.4 + 0.05, glowCol, 0.35), clamp(vein1 + node, 0.0, 1.0) * 0.3 * uMyc);
        alb = mix(alb, uCap * 0.9, ring * dots * 0.6);

        vec3 Nw = normalize(vWorldN);
        vec3 N = bumpN(vWorldPos, Nw, h * 0.03 + carpet * 0.0025);
        vec3 L = normalize(uLightDir);
        vec3 V = normalize(cameraPosition - vWorldPos);
        float ndl = dot(N, L);
        float diff = max(ndl, 0.0);
        float wrap = max((ndl + 0.3) / 1.3, 0.0);
        float night = nightTerm(Nw, L);

        vec3 col = alb * (mix(diff, wrap, 0.4) * uLightColor * 1.6 + vec3(0.014, 0.011, 0.026));
        float fr = fresnelTerm(N, V, 2.5);
        col += alb * fr * 0.45 * wrap * uLightColor;                       // brillo de terciopelo
        col += uLightColor * glowCol * 0.06 * smoothstep(-0.05, 0.2, ndl) * smoothstep(0.45, 0.0, ndl); // terminador

        float phase = dot(n, normalize(uSeed + vec3(0.3, 1.0, 0.2))) * 8.0 + v1.z * 6.283 - uTime * 0.8;
        float pulse = 0.5 + 0.5 * sin(phase);
        pulse = 0.35 + 0.65 * pulse * pulse;
        float breath = 0.85 + 0.15 * sin(uTime * 0.35 + h * 6.0);
        vec3 emis = glowCol * myc * pulse * breath * (0.035 + 1.5 * night);
        emis += mix(uGlowB, uGlowA, 0.3) * ringGlow * (0.08 + 1.6 * night);
        emis += mix(uCap, uGlowB, 0.5) * carpet * smoothstep(0.55, 0.8, capsN) * 0.35 * night;
        emis += glowCol * 0.035 * dens * night;                               // resplandor difuso
        col += emis;

        // civilización: aldeas en los anillos de hadas y en los nudos del micelio
        if (uCiv > 0.5) {
          float c = civLights(n * 0.8, uCiv, uSeed * 0.05);
          float nodes = smoothstep(0.06, 0.0, v2.x) * step(0.55, v2.z) * step(1.5, uCiv) * (0.4 + reg);
          float villages = inner * smoothstep(0.09, 0.0, v2.x) * step(1.5, uCiv);
          float k = c * (0.2 + 0.35 * reg) * (0.6 + 0.4 * dens) + nodes * 0.5 + villages * 1.1 + ring * dots * step(2.5, uCiv) * 0.7;
          col += uCivColor * k * night * 1.3;
        }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`;
    const surfMat = track(new THREE.ShaderMaterial({
      vertexShader: ctx.SPHERE_VERT, fragmentShader: surfFrag,
      defines: { OCT: detail.oct },
      uniforms: {
        uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime,
        uSeed: { value: seed3 }, uG0: { value: C(P.suelo[0]) }, uG1: { value: C(P.suelo[1]) }, uG2: { value: C(P.suelo[2]) },
        uMoss: { value: C(P.musgo) }, uGlowA: { value: C(P.glowA) }, uGlowB: { value: C(P.glowB) },
        uCap: { value: C(P.cap) }, uCap2: { value: C(P.cap2) },
        uMyc: { value: V.micelio }, uRingAmt: { value: V.anillos }, uRings: { value: rings },
        uCiv: { value: v.civ }, uCivColor: { value: C(v.civColor) },
      },
    }));
    const surfGeo = track(new THREE.SphereGeometry(1, detail.seg, Math.max(16, detail.seg / 2)));
    const mesh = new THREE.Mesh(surfGeo, surfMat);
    mesh.name = 'superficie';
    root.add(mesh);

    // ---------- setas gigantes (InstancedMesh: tallo + sombrero en una sola geometría) ----------
    const radial = baja ? 7 : media ? 10 : 14;
    function lathe(prof) {
      const Pn = prof.length, pos = [], nor = [], part = [], idx = [];
      const n2 = prof.map((p, j) => {
        const a = j > 0 && prof[j - 1].k === p.k ? prof[j - 1] : p;
        const b = j < Pn - 1 && prof[j + 1].k === p.k ? prof[j + 1] : p;
        const dx = b.r - a.r, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
        return [dy / l, -dx / l];
      });
      for (let i = 0; i <= radial; i++) {
        const ph = (i / radial) * Math.PI * 2, s = Math.sin(ph), c = Math.cos(ph);
        for (let j = 0; j < Pn; j++) {
          const p = prof[j];
          pos.push(p.r * s, p.y, p.r * c);
          nor.push(n2[j][0] * s, n2[j][1], n2[j][0] * c);
          part.push(p.k);
        }
      }
      for (let i = 0; i < radial; i++) for (let j = 0; j < Pn - 1; j++) {
        if (prof[j].k !== prof[j + 1].k) continue;
        const a = i * Pn + j, b = (i + 1) * Pn + j, c = (i + 1) * Pn + j + 1, d = i * Pn + j + 1;
        idx.push(a, b, d, c, d, b);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
      g.setIndex(idx);
      return track(g);
    }
    // perfil: k=0 tallo (y 0..1), k=1 laminillas (debajo), k=2 sombrero (encima)
    const agaric = lathe([
      { r: 1.35, y: 0.0, k: 0 }, { r: 1.2, y: 0.05, k: 0 }, { r: 1.0, y: 0.16, k: 0 }, { r: 0.9, y: 0.45, k: 0 }, { r: 0.82, y: 0.78, k: 0 }, { r: 0.78, y: 1.02, k: 0 },
      { r: 0.04, y: 0.12, k: 1 }, { r: 0.4, y: 0.1, k: 1 }, { r: 0.75, y: 0.04, k: 1 }, { r: 0.97, y: -0.04, k: 1 },
      { r: 1.0, y: -0.04, k: 2 }, { r: 1.02, y: 0.08, k: 2 }, { r: 0.94, y: 0.3, k: 2 }, { r: 0.8, y: 0.55, k: 2 }, { r: 0.58, y: 0.78, k: 2 }, { r: 0.3, y: 0.94, k: 2 }, { r: 0.0, y: 1.0, k: 2 },
    ]);
    const puff = lathe([
      { r: 1.1, y: 0.0, k: 0 }, { r: 0.95, y: 0.4, k: 0 }, { r: 0.85, y: 1.02, k: 0 },
      { r: 0.0, y: -0.02, k: 2 }, { r: 0.45, y: 0.04, k: 2 }, { r: 0.78, y: 0.2, k: 2 }, { r: 0.96, y: 0.45, k: 2 }, { r: 0.98, y: 0.62, k: 2 }, { r: 0.85, y: 0.82, k: 2 }, { r: 0.55, y: 0.96, k: 2 }, { r: 0.0, y: 1.0, k: 2 },
    ]);

    const mushVert = /* glsl */`
      attribute float aPart; attribute vec4 aShape; attribute vec4 aVar;
      uniform float uTime;
      varying vec3 vN; varying vec3 vWP; varying vec3 vLoc; varying float vPart; varying vec4 vVar; varying vec3 vUp; varying float vK;
      void main(){
        vec3 p = position; vec3 nr = normal; vec3 sc;
        if (aPart < 0.5) { sc = vec3(aShape.x, aShape.y, aShape.x); p *= sc; }
        else { sc = vec3(aShape.z, aShape.w, aShape.z); p *= sc; p.y += aShape.y * 0.98; }
        nr = normalize(nr / sc);
        float tot = aShape.y + aShape.w;
        float k = clamp(p.y / tot, 0.0, 1.2);
        vec2 ld = vec2(cos(aVar.z), sin(aVar.z));
        float sway = aVar.w + 0.025 * sin(uTime * 0.45 + aVar.y * 6.283);
        p.xz += ld * k * k * aShape.y * sway;
        vLoc = vec3(position.x, position.y, position.z);
        vPart = aPart; vVar = aVar; vK = k;
        mat3 im = mat3(instanceMatrix);
        vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.0);
        vWP = wp.xyz;
        vN = normalize(mat3(modelMatrix) * im * nr);
        vUp = normalize(mat3(modelMatrix) * im * vec3(0.0, 1.0, 0.0));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`;
    const mushFrag = /* glsl */`
      uniform vec3 uLightDir; uniform vec3 uLightColor; uniform float uTime;
      uniform vec3 uCap; uniform vec3 uCap2; uniform vec3 uStem; uniform vec3 uGlowA; uniform vec3 uGlowB; uniform float uSpots;
      varying vec3 vN; varying vec3 vWP; varying vec3 vLoc; varying float vPart; varying vec4 vVar; varying vec3 vUp; varying float vK;
      ${NOISE}
      ${LIGHT}
      void main(){
        vec3 N = normalize(vN);
        vec3 L = normalize(uLightDir);
        vec3 V = normalize(cameraPosition - vWP);
        if (!gl_FrontFacing) N = -N;
        float night = nightTerm(vUp, L);
        float hue = vVar.x;
        vec3 capC = mix(uCap2, uCap, 0.35 + 0.65 * smoothstep(0.2, 1.0, vLoc.y)) * (0.8 + 0.4 * hue);
        capC = mix(capC, capC.gbr * 0.9 + 0.05, step(0.82, hue) * 0.5);
        vec3 alb; vec3 emis = vec3(0.0);
        float pulse = 0.65 + 0.35 * sin(uTime * 0.8 + vVar.y * 6.283);
        if (vPart < 0.5) {
          alb = uStem * (0.55 + 0.3 * vLoc.y);
          alb *= 0.9 + 0.1 * snoise(vLoc * vec3(8.0, 30.0, 8.0));
          emis = uGlowA * 0.18 * smoothstep(0.6, 1.0, vLoc.y) * night;
        } else if (vPart < 1.5) {
          float gills = 0.5 + 0.5 * sin(atan(vLoc.x, vLoc.z+1e-7) * 48.0);
          alb = mix(uStem * 0.6, uGlowB * 0.6, 0.4) * (0.7 + 0.3 * gills);
          emis = mix(uGlowA, uGlowB, 0.35) * (0.35 + 0.65 * gills) * (0.25 + 1.4 * night) * pulse;
        } else {
          float y = vLoc.y;
          alb = capC * (0.55 + 0.45 * smoothstep(-0.05, 0.75, y));
          vec3 vs = voronoi(vLoc * 5.0 + vVar.y * 17.0);
          float sp = smoothstep(0.3, 0.16, vs.x) * step(0.4, vs.z) * uSpots * smoothstep(0.12, 0.5, y);
          float streak = 0.5 + 0.5 * sin(atan(vLoc.x, vLoc.z+1e-7) * 22.0 + snoise(vLoc * 3.0) * 2.0);
          alb *= 0.9 + 0.1 * streak;
          alb = mix(alb, vec3(0.97, 0.94, 0.9), sp * 0.85);
          float rim = smoothstep(0.14, 0.0, y);
          alb = mix(alb, mix(uGlowB, vec3(1.0), 0.5), rim * 0.25);
          emis = mix(uGlowB, uGlowA, hue) * (sp * 0.9 + rim * 0.7 + 0.1) * (0.06 + 1.25 * night) * pulse;
        }
        float ndl = dot(N, L);
        float diff = max(ndl, 0.0);
        float wrap = max((ndl + 0.35) / 1.35, 0.0);
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 24.0) * 0.18 * step(1.5, vPart);
        vec3 col = alb * (mix(diff, wrap, 0.5) * uLightColor + vec3(0.02, 0.018, 0.035)) + spec * uLightColor;
        col += alb * fresnelTerm(N, V, 3.0) * 0.25 * wrap * uLightColor;
        col += emis;
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`;
    const mushMat = track(new THREE.ShaderMaterial({
      vertexShader: mushVert, fragmentShader: mushFrag,
      uniforms: {
        uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime,
        uCap: { value: C(P.cap) }, uCap2: { value: C(P.cap2) }, uStem: { value: C(P.tallo) },
        uGlowA: { value: C(P.glowA) }, uGlowB: { value: C(P.glowB) }, uSpots: { value: P.id === 'ambar' ? 1.0 : 0.55 },
      },
    }));

    // colocación: grupos (bosques) + setas a lo largo de los anillos de hadas
    const nBase = Math.round((baja ? 36 : media ? 140 : 280) * V.setas);
    const clusters = [];
    const nCl = rng.int(5, 9);
    for (let i = 0; i < nCl; i++) clusters.push({ d: new THREE.Vector3(...rng.dir()), r: rng.range(0.12, 0.38) });
    const up = new THREE.Vector3(0, 1, 0), tmpQ = new THREE.Quaternion(), twist = new THREE.Quaternion(), m4 = new THREE.Matrix4();
    const tmpV = new THREE.Vector3(), tA = new THREE.Vector3(), tB = new THREE.Vector3();
    function offsetDir(center, ang) {
      // dirección a un ángulo 'ang' del centro, en una dirección aleatoria
      tA.set(1, 0, 0); if (Math.abs(center.x) > 0.9) tA.set(0, 1, 0);
      tA.cross(center).normalize(); tB.crossVectors(center, tA);
      const a = rng() * Math.PI * 2;
      return new THREE.Vector3().copy(center).multiplyScalar(Math.cos(ang))
        .addScaledVector(tA, Math.sin(ang) * Math.cos(a)).addScaledVector(tB, Math.sin(ang) * Math.sin(a)).normalize();
    }
    const items = [];
    for (let i = 0; i < nBase; i++) {
      const cl = rng.pick(clusters);
      const d = rng.chance(0.82) ? offsetDir(cl.d, cl.r * Math.sqrt(rng())) : new THREE.Vector3(...rng.dir());
      const giant = rng.chance(0.08 * V.gigante);
      const s = giant ? rng.range(0.11, 0.2) * V.gigante : 0.024 + 0.07 * Math.pow(rng(), 2.0);
      items.push({ d, s, puff: rng.chance(V.bejines * 0.6) });
    }
    // anillos de hadas formados por setas de verdad (los más grandes)
    const ringMush = baja ? 10 : media ? 18 : 28;
    for (let k = 0; k < Math.min(rings.length, V.id === 'hadas' ? 3 : 1); k++) {
      const R = rings[k]; if (R.w < 0.12) continue;
      const c = new THREE.Vector3(R.x, R.y, R.z);
      tA.set(1, 0, 0); if (Math.abs(c.x) > 0.9) tA.set(0, 1, 0);
      tA.cross(c).normalize(); tB.crossVectors(c, tA);
      const n = Math.round(ringMush * Math.min(1.4, R.w / 0.25));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + rng.range(-0.05, 0.05);
        const ang = R.w * (1 + rng.range(-0.03, 0.03));
        const d = new THREE.Vector3().copy(c).multiplyScalar(Math.cos(ang))
          .addScaledVector(tA, Math.sin(ang) * Math.cos(a)).addScaledVector(tB, Math.sin(ang) * Math.sin(a)).normalize();
        items.push({ d, s: rng.range(0.03, 0.055), puff: rng.chance(0.3), ring: true });
      }
    }
    const agItems = items.filter(it => !it.puff), pfItems = items.filter(it => it.puff);
    const capTops = [];
    function makeInst(geo, list, isPuff) {
      if (!list.length) return null;
      const im = track(new THREE.InstancedMesh(geo, mushMat, list.length));
      const shape = new Float32Array(list.length * 4), vr = new Float32Array(list.length * 4);
      list.forEach((it, i) => {
        tmpQ.setFromUnitVectors(up, it.d);
        twist.setFromAxisAngle(up, rng() * Math.PI * 2);
        tmpQ.multiply(twist);
        tmpV.copy(it.d).multiplyScalar(0.997);
        m4.compose(tmpV, tmpQ, new THREE.Vector3(it.s, it.s, it.s));
        im.setMatrixAt(i, m4);
        let stemR, stemH, capR, capH;
        if (isPuff) { stemR = rng.range(0.12, 0.2); stemH = rng.range(0.12, 0.3); capR = rng.range(0.38, 0.6); capH = capR * rng.range(1.3, 1.9); }
        else {
          const kind = rng();
          stemH = rng.range(0.7, 1.1); stemR = rng.range(0.06, 0.11);
          if (kind < 0.45) { capR = rng.range(0.45, 0.8); capH = capR * rng.range(0.22, 0.42); }        // parasol
          else if (kind < 0.8) { capR = rng.range(0.32, 0.5); capH = capR * rng.range(0.6, 0.95); }     // campana
          else { capR = rng.range(0.22, 0.32); capH = capR * rng.range(1.2, 1.8); stemH *= 0.8; }       // cónica
        }
        shape.set([stemR, stemH, capR, capH], i * 4);
        vr.set([rng(), rng(), rng() * Math.PI * 2, rng.range(0, 0.35)], i * 4);
        capTops.push({ d: it.d, h: it.s * (stemH + capH * 0.6), r: it.s * capR, big: it.s > 0.06 });
      });
      geo.setAttribute('aShape', new THREE.InstancedBufferAttribute(shape, 4));
      geo.setAttribute('aVar', new THREE.InstancedBufferAttribute(vr, 4));
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false;
      im.name = isPuff ? 'bejines' : 'setas';
      root.add(im);
      return im;
    }
    makeInst(agaric, agItems, false);
    makeInst(puff, pfItems, true);

    // ---------- puntos: esporas a la deriva, halos y faroles ----------
    const ptsVert = /* glsl */`
      attribute vec3 aAxis; attribute vec4 aPar;
      uniform float uTime; uniform float uSize; uniform vec3 uLightDir; uniform float uDrift; uniform float uDay; uniform float uPx;
      varying float vA; varying float vMix;
      vec3 rotA(vec3 v, vec3 k, float a){ return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a)); }
      void main(){
        vec3 p = position;
        if (uDrift > 0.0) p = rotA(p, normalize(aAxis), uTime * aPar.x * uDrift);
        p *= 1.0 + 0.012 * sin(uTime * 0.6 + aPar.y * 6.283) * uDrift;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float l = dot(normalize(wp.xyz - c), normalize(uLightDir));
        float night = 1.0 - smoothstep(-0.2, 0.25, l);
        float tw = 0.65 + 0.35 * sin(uTime * (0.7 + aPar.x * 3.0) + aPar.y * 40.0);
        vA = mix(uDay, 1.0, night) * tw;
        vMix = aPar.w;
        vec4 mv = viewMatrix * wp;
        float sz = uSize * aPar.z * projectionMatrix[1][1] * uPx / -mv.z;
        vA *= clamp(sz / 1.5, 0.0, 1.0) * clamp(sz / 0.75, 0.0, 1.0);
        gl_PointSize = max(sz, 1.5);
        gl_Position = projectionMatrix * mv;
      }`;
    const ptsFrag = /* glsl */`
      uniform vec3 uColA; uniform vec3 uColB; uniform float uSoft; uniform float uAlpha;
      varying float vA; varying float vMix;
      void main(){
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float a = uSoft > 0.5 ? pow(max(1.0 - d, 0.0), 2.2) : smoothstep(1.0, 0.2, d);
        vec3 c = mix(uColA, uColB, vMix);
        gl_FragColor = vec4(c * a * vA * uAlpha, 1.0);
        #include <colorspace_fragment>
      }`;
    const uPx = { value: 300 };
    const v2 = new THREE.Vector2();
    let pxHook = null;
    function points(list, opts) {
      const n = list.length; if (!n) return null;
      const pos = new Float32Array(n * 3), ax = new Float32Array(n * 3), par = new Float32Array(n * 4);
      list.forEach((it, i) => { pos.set(it.p, i * 3); ax.set(it.ax || [0, 1, 0], i * 3); par.set(it.par, i * 4); });
      const g = track(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('aAxis', new THREE.BufferAttribute(ax, 3));
      g.setAttribute('aPar', new THREE.BufferAttribute(par, 4));
      const m = track(new THREE.ShaderMaterial({
        vertexShader: ptsVert, fragmentShader: ptsFrag, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: {
          uTime: ctx.uTime, uLightDir: ctx.uLightDir, uPx, uSize: { value: opts.size }, uDrift: { value: opts.drift },
          uDay: { value: opts.day }, uColA: { value: C(opts.a) }, uColB: { value: C(opts.b) }, uSoft: { value: opts.soft ? 1 : 0 }, uAlpha: { value: opts.alpha },
        },
      }));
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false;
      pts.renderOrder = opts.order || 3;
      if (!pxHook) { pxHook = pts; pts.onBeforeRender = (r) => { r.getDrawingBufferSize(v2); uPx.value = v2.y * 0.5; }; }
      root.add(pts);
      return pts;
    }
    // esporas
    const nSp = Math.round((baja ? 260 : media ? 800 : 1500) * V.esporas);
    const spores = [];
    for (let i = 0; i < nSp; i++) {
      const d = rng.dir();
      const r = 1.012 + Math.pow(rng(), 2.2) * 0.2;
      spores.push({ p: [d[0] * r, d[1] * r, d[2] * r], ax: rng.dir(), par: [rng.range(0.004, 0.02) * rng.sign(), rng(), rng.range(0.006, 0.016), rng()] });
    }
    points(spores, { size: 1, drift: 1, day: 0.1, a: P.glowA, b: P.glowB, alpha: 0.9, order: 4 });
    // halos de esporas alrededor de los sombreros grandes
    const halos = capTops.filter(c => c.big || rng.chance(0.15)).map(c => {
      const r = 1 + c.h;
      return { p: [c.d.x * r, c.d.y * r, c.d.z * r], par: [0, rng(), c.r * 5.0, rng()] };
    });
    points(halos, { size: 1, drift: 0, day: 0.12, a: P.glowA, b: P.glowB, alpha: 0.32, soft: true, order: 3 });
    // faroles de la civilización en tallos y sombreros
    if (v.civ >= 2) {
      const lan = [];
      const nL = Math.min(capTops.length, Math.round(capTops.length * (v.civ >= 3 ? 0.7 : 0.4)));
      for (let i = 0; i < nL; i++) {
        const c = capTops[i];
        const k = rng.int(1, 3);
        for (let j = 0; j < k; j++) {
          const r = 1 + c.h * rng.range(0.35, 0.9);
          const off = offsetDir(c.d, c.r * rng.range(0.3, 1.1));
          lan.push({ p: [off.x * r, off.y * r, off.z * r], par: [0, rng(), rng.range(0.008, 0.014), rng() * 0.4] });
        }
      }
      points(lan, { size: 1, drift: 0, day: 0.05, a: v.civColor, b: 0xfff2d0, alpha: 1.2, order: 5 });
    }

    return {
      root, mesh,
      update(dt, t) { /* las animaciones van en los shaders con uTime */ },
    };
  },
};

// Mundo coralino · equipo B ("vida")
// Mares someros turquesa que brillan, arrecifes con patrones fractales de coral, atolones con lagunas,
// y medusas del cielo (campanas translúcidas instanciadas con tentáculos) que flotan despacio y brillan de noche.

const VARIANTES = [
  { id: 'tropical', nombre: 'Arrecife tropical', peso: 26, shelf: 0.64, atolones: [3, 6], medusas: 1.0, nubes: 0.22,
    hondo: [0x05224a, 0x0b4a7a], somero: 0x2fd6d0, arena: 0xf3e6c0, tierra: 0x5aa04a,
    coral: [0xff6f91, 0xffa53d, 0xffe14d, 0xb06cff], bio: 0x4ffff0, campana: 0xbfe8ff, brillo: 0x8ff6ff, atmo: 0x7fd8ff,
    cielo: [0x7fd0ff, 0xe0fbff, 0x061226] },
  { id: 'atolones', nombre: 'Archipiélago de atolones', peso: 22, shelf: 0.68, atolones: [8, 12], medusas: 0.8, nubes: 0.18,
    hondo: [0x041640, 0x08306e], somero: 0x3ff0e0, arena: 0xfff2d2, tierra: 0x6ab84a,
    coral: [0xff7aa8, 0xff9a4a, 0xfff07a, 0x6cf0b0], bio: 0x5ffff6, campana: 0xd8f4ff, brillo: 0xa0ffff, atmo: 0x6ab8ff,
    cielo: [0x5aa8f0, 0xd8f4ff, 0x040a1e] },
  { id: 'neon', nombre: 'Laguna de neón', peso: 18, shelf: 0.63, atolones: [3, 6], medusas: 1.1, nubes: 0.15,
    hondo: [0x0e0630, 0x261060], somero: 0x6a3cff, arena: 0xe8d8ff, tierra: 0x3a6a8a,
    coral: [0xff3cd2, 0x9b5cff, 0x3cf0ff, 0xff8ae8], bio: 0xff5cf0, campana: 0xe6c8ff, brillo: 0xff8cff, atmo: 0xb08cff,
    cielo: [0x8a6ae8, 0xf4d0ff, 0x0a0420] },
  { id: 'medusas', nombre: 'Mar de medusas', peso: 16, shelf: 0.64, atolones: [2, 5], medusas: 2.0, nubes: 0.2,
    hondo: [0x0c2a5a, 0x1a5a90], somero: 0x7ae6e0, arena: 0xf6eadc, tierra: 0x7ab88a,
    coral: [0xffb0c8, 0xc8a8ff, 0xa8f0d0, 0xffd8a0], bio: 0x9ff6ff, campana: 0xf0d8ff, brillo: 0xffc8f0, atmo: 0xa8d8ff,
    cielo: [0x9ad8ff, 0xfff0fa, 0x081428] },
  { id: 'fuego', nombre: 'Coral de fuego', peso: 18, shelf: 0.64, atolones: [3, 7], medusas: 0.9, nubes: 0.2,
    hondo: [0x062a3a, 0x0c5a66], somero: 0x2ac8b0, arena: 0xffe2b0, tierra: 0x8aa040,
    coral: [0xff3a2a, 0xff8a1a, 0xffcc33, 0xff5a8a], bio: 0xffb84a, campana: 0xffe0c0, brillo: 0xffc070, atmo: 0x8ae0e0,
    cielo: [0x80d8e0, 0xfff0d0, 0x06141a] },
];
const pickW = (rng, arr) => rng.weighted(arr.map(x => [x, x.peso]));

export default {
  id: 'coralino',
  nombre: 'Mundo coralino',
  familia: 'vida',
  zonas: ['habitable'],
  peso: 9,
  descripcionCorta: 'Mares someros que brillan, arrecifes de mil colores y medusas que flotan en el cielo.',
  epitetos: ['de los Arrecifes', 'Turquesa', 'Coralino', 'de las Medusas', 'Somero', 'de la Laguna', 'Marino'],
  radioKm: [3000, 9500],
  lunas: [0, 5],
  lunaPesos: { oceano: 4, helada: 3, rocosa: 3, cristal: 1 },
  civilizacion: [28, 17, 20, 18, 11, 6],

  spec(rng, base) {
    const V = pickW(rng, VARIANTES);
    const nAt = rng.int(V.atolones[0], V.atolones[1]);
    const temperatura = Math.round(base.temperatura ?? rng.range(22, 34));
    const profundidad = Math.round(rng.range(4, 30));
    const desc = [
      'Visto desde órbita, {nombre} es un caramelo de menta: mares turquesa tan poco profundos que se ven los colores del fondo.',
      'Los arrecifes de {lugar} dibujan fractales que harían llorar a un matemático, y lo hacen sin calculadora.',
      'Sobre los mares de {nombre} flotan medusas del tamaño de catedrales. No pican: solo saludan, muy despacio.',
      'Un mundo donde el agua brilla por dentro. De noche, el planeta entero parece una lámpara de lava en tonos azules.',
      'En {lugar} el agua llega por la rodilla durante kilómetros; los barcos de la zona son, en realidad, sillas con remos.',
      'Los atolones de {nombre} parecen anillos que alguien olvidó sobre una mesa azul. Nadie los reclama; todos los admiran.',
      'Cada marea baja descubre jardines de coral de colores imposibles, como si alguien hubiera volcado una caja de acuarelas.',
    ];
    if (V.id === 'atolones') desc.push('Cientos de atolones salpican el océano como donuts de arena; en cada laguna cabe una ciudad o una siesta.');
    if (V.id === 'neon') desc.push('Las lagunas de {nombre} brillan en violeta y magenta; los astrónomos lo llaman «el planeta discoteca», pero en voz baja.');
    if (V.id === 'medusas') desc.push('El cielo de {nombre} está lleno de medusas: suben al amanecer, bajan al anochecer y nunca chocan entre sí.');
    if (V.id === 'fuego') desc.push('Los corales de {lugar} son rojos y dorados como brasas; de noche parecen hogueras bajo el agua.');
    const lugares = ['la Laguna de los Mil Azules', 'el Atolón de la Siesta', 'el Arrecife del Abanico', 'el Bajío de las Medusas', 'la Barrera Cantarina', 'el Jardín de Coral Dormido', 'la Isla del Faro Rosa'];
    const leyendas = [
      'Dicen que una medusa del cielo lleva siglos siguiendo a un barco de vela por {lugar}, sin atreverse a decirle hola.',
      'En {lugar} hay un coral con forma de tablero de ajedrez; las caracolas juegan partidas que duran mareas enteras.',
      'Los pescadores juran que, en luna llena, el arrecife de {lugar} toca una melodía de videojuego antiguo. Siempre la misma. Siempre el nivel del agua.',
      'Una vieja historia cuenta que las medusas del cielo son las nubes que aprendieron a nadar.',
      'Se dice que quien encuentre la perla del centro de {lugar} podrá pedir un deseo, siempre que sea pequeño y no moleste a nadie.',
    ];
    const civFrases = [
      'Sus ciudades crecen sobre los arrecifes como castillos de arena que nunca se deshacen; las calles son canales de un palmo de profundidad.',
      'Viajan en globos tirados por medusas del cielo, con mucha paciencia y sin ningún horario fijo.',
      'Cultivan coral como quien cuida un bonsái: una rama al año, con tijeras de nácar y música suave.',
      'Sus faros son medusas domesticadas que se encienden al anochecer y guían a los barcos entre los atolones.',
      'Cada atolón es un barrio y cada laguna, una plaza mayor: las fiestas se celebran con el agua por los tobillos.',
    ];
    const extras = {
      'Variante': V.nombre,
      'Profundidad media': `${profundidad} m`,
      'Atolones principales': String(nAt),
      'Medusas del cielo': V.medusas > 1.5 ? 'Bancos enormes' : V.medusas > 1 ? 'Abundantes' : 'Algunas',
    };
    const superficie = {
      caminable: true, plataforma: null,
      suelo: 'coral y arena blanca',
      paleta: [V.hondo[0], V.somero, V.coral[0], V.coral[1], V.arena],
      rugosidad: +(0.6 + rng.range(-0.1, 0.1)).toFixed(2),
      relieve: +(0.12 + rng.range(0, 0.1)).toFixed(2),
      biomas: V.id === 'atolones' ? ['atolones de arena', 'lagunas turquesa', 'barreras de coral'] : ['arrecifes de coral', 'bajíos turquesa', 'islotes de arena', 'praderas marinas'],
      liquido: { tipo: 'agua turquesa y templada', color: V.somero, nivel: 0.62 },
      cielo: { dia: V.cielo[0], horizonte: V.cielo[1], noche: V.cielo[2], estrellasDeDia: false },
      niebla: { color: V.atmo, densidad: 0.15 },
      luzAmbiente: V.somero,
      emisivo: { color: V.bio, intensidad: V.id === 'neon' ? 0.9 : 0.6 },
      flora: ['coral ramificado', 'coral cerebro', 'palmeras de los islotes', 'algas como helechos'],
      rocas: ['rocas de coral fósil', 'arcos de coral', 'conchas gigantes como cupulas'],
      rocasCiv: ['torres de coral cultivado', 'faros de medusa', 'pasarelas sobre los arrecifes'],
      particulas: ['burbujas', 'destellos de plancton'],
      clima: ['brisa marina', 'lluvia tibia'],
      sonido: ['olas suaves', 'chasquido de gambas', 'campanas lejanas de medusa'],
      fauna: ['medusas flotantes del cielo', 'marinos de arrecife', 'bandadas de peces voladores'],
      vida: +(0.7 + rng.range(0, 0.25)).toFixed(2),
    };
    return {
      meta: {
        temperatura, gravedad: +rng.range(0.6, 1.05).toFixed(2), duracionDia: +rng.range(14, 40).toFixed(1),
        habitabilidad: Math.round(rng.range(55, 85)),
        atmosfera: rng.pick(['húmeda y salina, con olor a verano', 'templada, de oxígeno y brisa marina', 'cálida y luminosa, cargada de sal']),
        descripcion: desc, lugares, leyendas, civFrases, extras, superficie,
      },
      visual: {
        V, nAt,
        seed3: [rng.range(-40, 40), rng.range(-40, 40), rng.range(-40, 40)],
        atmo: { color: V.atmo, strength: 0.6, shell: 1.1, nightGlow: V.id === 'neon' ? 0.1 : 0.04 },
        extent: 1.12,
        rings: 0.1,
        spin: rng.range(0.02, 0.05),
        civColor: rng.pick([0xffd28a, 0xfff0c0, 0xff9ec8]),
      },
    };
  },

  build(v, ctx) {
    const { THREE, track, rng, detail } = ctx;
    const V = v.V;
    const baja = detail.nivel === 'baja', media = detail.nivel === 'media';
    const C = (hex) => new THREE.Color(hex);
    const root = new THREE.Group();
    const seed3 = new THREE.Vector3(...v.seed3);
    const NOISE = ctx.NOISE_GLSL, LIGHT = ctx.LIGHT_GLSL, CITY = ctx.CITY_GLSL;

    // atolones
    const NA = 12;
    const atolls = [];
    for (let i = 0; i < NA; i++) {
      if (i < v.nAt) { const d = rng.dir(); atolls.push(new THREE.Vector4(d[0], d[1], d[2], rng.range(0.05, 0.12) * (i === 0 ? 1.5 : 1))); }
      else atolls.push(new THREE.Vector4(0, 1, 0, -1));
    }

    // ---------- superficie: mar, arrecifes, atolones ----------
    const surfFrag = /* glsl */`
      uniform vec3 uLightDir; uniform vec3 uLightColor; uniform float uTime;
      uniform vec3 uSeed; uniform float uShelf;
      uniform vec3 uDeep0; uniform vec3 uDeep1; uniform vec3 uShal; uniform vec3 uSand; uniform vec3 uLand;
      uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3; uniform vec3 uBio; uniform vec3 uSky;
      uniform vec4 uAt[${NA}];
      uniform float uCiv; uniform vec3 uCivColor;
      varying vec3 vObj; varying vec3 vNormalV; varying vec3 vViewPos; varying vec3 vWorldPos; varying vec3 vWorldN;
      ${NOISE}
      ${LIGHT}
      ${CITY}
      vec3 coralCol(float id){
        return id < 0.25 ? uC0 : id < 0.5 ? uC1 : id < 0.75 ? uC2 : uC3;
      }
      void main(){
        vec3 n = normalize(vObj);
        vec3 p = n * 1.4 + uSeed;
        vec3 w = vec3(0.0), ola = vec3(0.0); // todos los ruidos en un solo bucle: Direct3D copia snoise en cada sitio donde se llama
        ${ctx.ruidosGLSL([['w.x', 'p*1.2'], ['w.y', 'p*1.2+vec3(3.3,7.1,1.7)'], ['w.z', 'p*1.2+vec3(6.2,2.4,8.8)'], ['fondo', 'p*1.1+w*0.5', 'OCT2'], ['grano', 'n*40.0+w*2.0'],
          ['cresta1', 'n*1.9+w*0.7+uSeed*0.2'], ['cresta2', 'n*4.3-w*0.9+7.0'], ['punto1', 'n*70.0+w*3.0'], ['punto2', 'n*150.0-w*4.0'], ['surco', 'n*55.0+w*2.0'],
          ['cubre', 'n*8.0-w*2.0'], ['verde', 'n*60.0'], ['ola.x', 'n*90.0+uTime*0.2'], ['ola.y', 'n*90.0+4.0-uTime*0.2'], ['ola.z', 'n*90.0+8.0'], ['deriva', 'n*10.0+w*2.0+uTime*0.01']])}
        ${ctx.celdasGLSL([['vc', 'n*24.0+w*1.5'], ['cv', 'n*150.0+vec3(0.0,uTime*0.12,uTime*0.07)+w']])}
        float h = fondo * 0.5 + 0.5 + 0.03 * grano;
        // cadenas de arrecife: crestas largas que suben el fondo hasta la plataforma
        float ridge = pow(max(1.0 - abs(cresta1),0.0), 6.0);
        float ridge2 = pow(max(1.0 - abs(cresta2),0.0), 10.0);
        h += ridge * 0.11 + ridge2 * 0.05 * smoothstep(0.35, 0.6, h);
        // atolones: anillos de arena con laguna, elevan el fondo a su alrededor
        float ringLand = 0.0, lagoon = 0.0;
        for (int i = 0; i < ${NA}; i++) {
          vec4 A = uAt[i];
          if (A.w < 0.0) continue;
          float d = acos(clamp(dot(n, A.xyz), -1.0, 1.0));
          float r = 0.0, hueco = 0.0;
          for (int j = uMxCero; j < 2; j++) { float q = snoise(j == 0 ? n * 11.0 + float(i) * 3.1 : n * 30.0 + float(i)); if (j == 0) r = A.w * (1.0 + 0.14 * q); else hueco = q; }
          h = max(h, mix(h, uShelf + 0.03, smoothstep(r * 1.7, r * 1.08, d)));
          float band = abs(d - r) / (r * 0.12);
          float gaps = smoothstep(0.2, 0.55, hueco * 0.5 + 0.65);
          ringLand = max(ringLand, smoothstep(1.0, 0.4, band) * gaps);
          lagoon = max(lagoon, smoothstep(r * 0.95, r * 0.7, d));
        }
        float shallow = smoothstep(uShelf - 0.05, uShelf + 0.015, h);
        float crest = smoothstep(uShelf + 0.02, uShelf + 0.07, h);
        float island = smoothstep(uShelf + 0.15, uShelf + 0.16, h);
        float landM = max(island, ringLand);
        float water = 1.0 - landM;

        // coral fractal: especies por celdas, encaje de ruido crestado dentro
        float lace = 1.0 - abs(punto1);
        float lace2 = 1.0 - abs(punto2);
        float encaje = pow(max(lace,0.0), 5.0) * 0.8 + pow(max(lace2,0.0), 7.0) * 0.5;
        float brain = 0.5 + 0.5 * sin(surco * 9.0);
        vec3 cc = coralCol(vc.z);
        vec3 cc2 = coralCol(fract(vc.z * 7.31));
        float coverN = cubre * 0.5 + 0.5;
        float cover = smoothstep(0.42, 0.62, coverN + crest * 0.25) * shallow * (1.0 - lagoon * 0.7);
        vec3 coral = mix(cc, cc2, step(0.55, fract(vc.z * 3.7)) * 0.6) * (0.6 + 0.55 * mix(encaje, brain, step(0.5, fract(vc.z * 5.3))));
        coral *= 0.8 + 0.3 * smoothstep(0.0, 0.2, vc.y - vc.x);

        // agua: color por profundidad; en lo somero se ve el fondo casi sin filtrar
        float deepT = smoothstep(uShelf - 0.05, uShelf - 0.3, h);
        vec3 deep = mix(uDeep1, uDeep0, deepT);
        vec3 sandW = mix(uShal, uSand, 0.22 + 0.25 * crest) * (0.9 + 0.15 * encaje);
        vec3 bottom = mix(sandW, coral, cover * (0.75 + 0.25 * crest));
        vec3 col0 = mix(deep, bottom, shallow);
        col0 = mix(col0, mix(uShal * 1.1, uSand, 0.3), lagoon * (1.0 - cover) * water * 0.6);
        float drop = smoothstep(uShelf - 0.09, uShelf - 0.04, h) * (1.0 - shallow);    // talud: azul intenso
        col0 = mix(col0, mix(deep, uShal, 0.45), drop * 0.7);
        float caus = smoothstep(0.1, 0.0, cv.y - cv.x) * shallow * water * (1.0 - cover * 0.7);
        // tierra: arena y palmeras en islas y anillos
        float veg = smoothstep(0.35, 0.7, verde * 0.5 + 0.5) * smoothstep(uShelf + 0.17, uShelf + 0.21, h + ringLand * 0.03);
        vec3 landC = mix(uSand, uLand, veg * 0.85);
        vec3 alb = mix(col0, landC, landM);

        vec3 Nw = normalize(vWorldN);
        vec3 L = normalize(uLightDir);
        vec3 Vv = normalize(cameraPosition - vWorldPos);
        float ndl = dot(Nw, L);
        float diff = max(ndl, 0.0);
        float night = nightTerm(Nw, L);
        vec3 col = alb * (diff * uLightColor * 1.12 + vec3(0.01, 0.014, 0.022));
        col += uLightColor * caus * 0.2 * diff;
        // superficie del agua: olas suaves, brillo y reflejo del cielo
        vec3 wn = normalize(Nw + 0.05 * ola * water);
        vec3 H = normalize(L + Vv);
        float sp = pow(max(dot(wn, H), 0.0), 160.0) * 0.7 + pow(max(dot(Nw, H), 0.0), 20.0) * 0.05;
        col += water * sp * uLightColor * step(0.0, ndl);
        col += water * fresnelTerm(Nw, Vv, 5.0) * uSky * 0.22 * smoothstep(-0.2, 0.4, ndl);
        // los mares someros brillan con luz propia (más fuerte de noche)
        float pulse = 0.65 + 0.35 * sin(uTime * 0.6 + vc.z * 12.0 + h * 20.0);
        col += uShal * shallow * water * 0.06;
        col += uBio * shallow * water * night * (0.06 + 0.42 * cover * (0.4 + 0.6 * encaje)) * pulse;
        col += uBio * drop * night * 0.25 * water;                                   // borde del arrecife
        float plank = smoothstep(0.93, 1.0, 1.0 - abs(deriva)) * (1.0 - shallow) * water;
        col += uBio * plank * night * 0.16;
        if (uCiv > 0.5) {
          float c = civLights(n, uCiv, uSeed * 0.05);
          float k = c * (landM + crest * water * 0.7) + landM * smoothstep(0.08, 0.0, vc.x) * step(1.5, uCiv) * 0.8;
          col += uCivColor * k * night * 1.2;
        }
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`;
    const surfMat = track(new THREE.ShaderMaterial({
      vertexShader: ctx.SPHERE_VERT, fragmentShader: surfFrag,
      defines: { OCT: detail.oct, OCT2: Math.min(5, detail.oct) },
      uniforms: {
        uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime,
        uSeed: { value: seed3 }, uShelf: { value: V.shelf },
        uDeep0: { value: C(V.hondo[0]) }, uDeep1: { value: C(V.hondo[1]) }, uShal: { value: C(V.somero) }, uSand: { value: C(V.arena) }, uLand: { value: C(V.tierra) },
        uC0: { value: C(V.coral[0]) }, uC1: { value: C(V.coral[1]) }, uC2: { value: C(V.coral[2]) }, uC3: { value: C(V.coral[3]) },
        uBio: { value: C(V.bio) }, uSky: { value: C(V.cielo[1]) }, uAt: { value: atolls },
        uCiv: { value: v.civ }, uCivColor: { value: C(v.civColor) },
      },
    }));
    const surfGeo = track(new THREE.SphereGeometry(1, detail.seg, Math.max(16, detail.seg / 2)));
    const mesh = new THREE.Mesh(surfGeo, surfMat);
    mesh.name = 'superficie';
    root.add(mesh);

    // ---------- nubes ligeras ----------
    let clouds = null;
    if (!baja) {
      const cloudFrag = /* glsl */`
        uniform vec3 uLightDir; uniform vec3 uLightColor; uniform float uTime; uniform vec3 uSeed; uniform float uCover;
        varying vec3 vObj; varying vec3 vNormalV; varying vec3 vViewPos; varying vec3 vWorldPos; varying vec3 vWorldN;
        ${NOISE}
        void main(){
          vec3 n = normalize(vObj);
          vec3 p = n * 3.0 + uSeed * 0.3;
          float c = fbm(p + 0.6 * vec3(snoise(p * 0.6), snoise(p * 0.6 + 2.0), 0.0), 4) * 0.5 + 0.5;
          float th = 0.66 - uCover * 0.35;
          float a = smoothstep(th, th + 0.12, c);
          float ndl = dot(normalize(vWorldN), normalize(uLightDir));
          vec3 col = vec3(1.0) * (smoothstep(-0.1, 0.5, ndl) * uLightColor * (0.75 + 0.25 * c) + 0.01);
          gl_FragColor = vec4(col, a * 0.85 * smoothstep(-0.25, 0.1, ndl));
          #include <colorspace_fragment>
        }`;
      const cMat = track(new THREE.ShaderMaterial({
        vertexShader: ctx.SPHERE_VERT, fragmentShader: cloudFrag, transparent: true, depthWrite: false,
        uniforms: { uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uSeed: { value: seed3 }, uCover: { value: V.nubes } },
      }));
      clouds = new THREE.Mesh(track(new THREE.SphereGeometry(1.02, Math.max(24, detail.seg * 0.75), Math.max(12, detail.seg * 0.375))), cMat);
      clouds.renderOrder = 2;
      clouds.name = 'nubes';
      root.add(clouds);
    }

    // ---------- medusas del cielo ----------
    const radial = baja ? 10 : media ? 14 : 20;
    function lathe(prof) {
      const Pn = prof.length, pos = [], nor = [], part = [], idx = [], ts = [];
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
          pos.push(p.r * s, p.y, p.r * c); nor.push(n2[j][0] * s, n2[j][1], n2[j][0] * c); part.push(p.k); ts.push(0);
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
    // campana: exterior (k=0) del borde al ápice, interior (k=1) del ápice al borde
    const bellGeo = lathe([
      { r: 1.0, y: -0.02, k: 0 }, { r: 1.0, y: 0.1, k: 0 }, { r: 0.94, y: 0.3, k: 0 }, { r: 0.8, y: 0.5, k: 0 }, { r: 0.58, y: 0.66, k: 0 }, { r: 0.3, y: 0.75, k: 0 }, { r: 0.0, y: 0.78, k: 0 },
      { r: 0.0, y: 0.5, k: 1 }, { r: 0.35, y: 0.46, k: 1 }, { r: 0.68, y: 0.32, k: 1 }, { r: 0.88, y: 0.14, k: 1 }, { r: 0.94, y: 0.0, k: 1 },
    ]);
    // tentáculos: cintas finas desde el borde y brazos orales desde el centro
    const tentGeo = (() => {
      const pos = [], nor = [], tt = [], idx = [];
      const nT = baja ? 8 : 14, segs = baja ? 5 : 9;
      const addRibbon = (x0, z0, ang, len, wid, phase) => {
        const base = pos.length / 3;
        const tx = -Math.sin(ang), tz = Math.cos(ang);
        for (let j = 0; j <= segs; j++) {
          const t = j / segs, y = -len * t;
          for (const sgn of [-1, 1]) {
            pos.push(x0 + tx * wid * sgn * (1 - t * 0.6), y, z0 + tz * wid * sgn * (1 - t * 0.6));
            nor.push(Math.cos(ang), 0, Math.sin(ang)); tt.push(t + phase * 0.0);
          }
        }
        for (let j = 0; j < segs; j++) { const a = base + j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      };
      for (let i = 0; i < nT; i++) {
        const a = (i / nT) * Math.PI * 2;
        addRibbon(Math.cos(a) * 0.88, Math.sin(a) * 0.88, a, rng.range(1.6, 2.8), 0.025, i);
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        addRibbon(Math.cos(a) * 0.12, Math.sin(a) * 0.12, a + Math.PI / 2, rng.range(1.1, 1.7), 0.11, i);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('aT', new THREE.Float32BufferAttribute(tt, 1));
      g.setIndex(idx);
      return track(g);
    })();

    const nJ = Math.round((baja ? 14 : media ? 30 : 48) * V.medusas);
    const jVar = new Float32Array(nJ * 4), jCol = new Float32Array(nJ);
    const up = new THREE.Vector3(0, 1, 0), q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
    const mats = [];
    for (let i = 0; i < nJ; i++) {
      const d = new THREE.Vector3(...rng.dir());
      const big = rng.chance(0.15);
      const r = big ? rng.range(0.055, 0.085) : rng.range(0.022, 0.05);
      const alt = 1.06 + rng.range(0, 0.13) + (big ? 0.05 : 0);
      q.setFromUnitVectors(up, d);
      m4.compose(d.clone().multiplyScalar(alt), q, new THREE.Vector3(r, r * rng.range(0.85, 1.2), r));
      mats.push(m4.clone());
      jVar.set([rng.range(0.006, 0.02) * rng.sign(), rng() * 6.283, rng.range(0.5, 0.9), rng()], i * 4);
    }
    const DRIFT = /* glsl */`
      attribute vec4 aJ;
      uniform float uTime; uniform vec3 uLightDir;
      vec3 rotY(vec3 v, float a){ float c = cos(a), s = sin(a); return vec3(c * v.x + s * v.z, v.y, -s * v.x + c * v.z); }
      float sunVis(vec3 wp){
        vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        float R = length(modelMatrix[0].xyz);
        vec3 P = (wp - c) / R; vec3 L = normalize(uLightDir);
        float t = dot(P, L); float d = length(P - t * L);
        return t > 0.0 ? 1.0 : smoothstep(0.99, 1.04, d);
      }
      float pulseOf(){ float x = fract(uTime * 0.11 * (0.8 + aJ.z) + aJ.w); return smoothstep(0.0, 0.18, x) * (1.0 - smoothstep(0.18, 0.75, x)); }
    `;
    const bellVert = /* glsl */`
      attribute float aPart;
      ${DRIFT}
      varying vec3 vN; varying vec3 vWP; varying vec3 vLoc; varying float vPart; varying float vSun; varying vec4 vJ;
      void main(){
        float pu = pulseOf();
        vec3 p = position;
        float ang = atan(p.x, p.z+1e-7);
        float scal = 1.0 + 0.06 * sin(ang * 8.0) * smoothstep(0.3, 0.0, p.y);   // borde festoneado
        p.xz *= (1.0 - 0.16 * pu) * scal;
        p.y *= 1.0 + 0.12 * pu;
        vec4 ip = instanceMatrix * vec4(p, 1.0);
        float a = uTime * aJ.x + aJ.y * 0.02;
        ip.xyz = rotY(ip.xyz, a);
        ip.xyz *= 1.0 + 0.006 * sin(uTime * 0.25 + aJ.y);
        vec4 wp = modelMatrix * ip;
        vWP = wp.xyz;
        vN = normalize(mat3(modelMatrix) * rotY(mat3(instanceMatrix) * normal, a));
        vLoc = position; vPart = aPart; vSun = sunVis(wp.xyz); vJ = aJ;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`;
    const bellFrag = /* glsl */`
      uniform vec3 uLightDir; uniform vec3 uLightColor; uniform float uTime;
      uniform vec3 uBell; uniform vec3 uGlow; uniform vec3 uGlow2;
      varying vec3 vN; varying vec3 vWP; varying vec3 vLoc; varying float vPart; varying float vSun; varying vec4 vJ;
      ${LIGHT}
      void main(){
        vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vWP); vec3 L = normalize(uLightDir);
        if (!gl_FrontFacing) N = -N;
        float fr = fresnelTerm(N, V, 2.0);
        float ndl = dot(N, L);
        float night = 1.0 - vSun;
        vec3 gcol = mix(uGlow, uGlow2, vJ.w);
        float rimBand = smoothstep(0.25, 0.0, vLoc.y) * step(vPart, 0.5);
        float canals = smoothstep(0.85, 1.0, abs(sin(atan(vLoc.x, vLoc.z+1e-7) * 4.0))) * step(0.2, vLoc.y);
        vec3 col = uBell * (0.25 + 0.75 * max(ndl * 0.5 + 0.5, 0.0) * vSun) * uLightColor;
        col += uBell * pow(max(dot(-V, L), 0.0), 4.0) * 0.6 * vSun * uLightColor;       // luz que la atraviesa
        col += gcol * (fr * 0.55 + rimBand * 0.6 + canals * 0.25 + vPart * 0.25) * (0.35 + 1.4 * night);
        float a = clamp(0.18 + fr * 0.6 + rimBand * 0.25 + vPart * 0.12, 0.0, 0.9);
        gl_FragColor = vec4(col, a);
        #include <colorspace_fragment>
      }`;
    const tentVert = /* glsl */`
      attribute float aT;
      ${DRIFT}
      varying float vT; varying float vSun; varying vec4 vJ; varying vec3 vWP;
      void main(){
        float pu = pulseOf();
        vec3 p = position;
        p.xz *= 1.0 - 0.12 * pu * (1.0 - aT);
        float sw = aT * aT;
        p.x += sin(uTime * 0.7 + aJ.y * 3.0 + aT * 5.0) * 0.18 * sw;
        p.z += cos(uTime * 0.55 + aJ.y * 2.0 + aT * 4.0) * 0.15 * sw;
        p.y *= 1.0 - 0.1 * pu;
        vec4 ip = instanceMatrix * vec4(p, 1.0);
        float a = uTime * aJ.x + aJ.y * 0.02;
        ip.xyz = rotY(ip.xyz, a);
        ip.xyz *= 1.0 + 0.006 * sin(uTime * 0.25 + aJ.y);
        vec4 wp = modelMatrix * ip;
        vWP = wp.xyz;
        vT = aT; vSun = sunVis(wp.xyz); vJ = aJ;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`;
    const tentFrag = /* glsl */`
      uniform vec3 uBell; uniform vec3 uGlow; uniform vec3 uGlow2; uniform vec3 uLightColor; uniform float uTime;
      varying float vT; varying float vSun; varying vec4 vJ; varying vec3 vWP;
      void main(){
        vec3 g = mix(uGlow, uGlow2, vJ.w);
        float night = 1.0 - vSun;
        float t = clamp(vT, 0.0, 1.0);
        float beads = 0.6 + 0.4 * sin(vT * 40.0 - uTime * 2.0 + vJ.y);
        vec3 col = uBell * 0.5 * vSun * uLightColor + g * (0.3 + 1.2 * night) * beads;
        float a = (1.0 - t) * (0.45 + 0.3 * clamp(night, 0.0, 1.0));
        gl_FragColor = vec4(col, a);
        #include <colorspace_fragment>
      }`;
    const jU = { uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uBell: { value: C(V.campana) }, uGlow: { value: C(V.brillo) }, uGlow2: { value: C(V.bio) } };
    const bellMat = track(new THREE.ShaderMaterial({ vertexShader: bellVert, fragmentShader: bellFrag, uniforms: jU, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    const tentMat = track(new THREE.ShaderMaterial({ vertexShader: tentVert, fragmentShader: tentFrag, uniforms: jU, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    bellGeo.setAttribute('aJ', new THREE.InstancedBufferAttribute(jVar, 4));
    tentGeo.setAttribute('aJ', new THREE.InstancedBufferAttribute(jVar, 4));
    const bells = track(new THREE.InstancedMesh(bellGeo, bellMat, nJ));
    const tents = track(new THREE.InstancedMesh(tentGeo, tentMat, nJ));
    mats.forEach((m, i) => { bells.setMatrixAt(i, m); tents.setMatrixAt(i, m); });
    for (const im of [bells, tents]) { im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; }
    bells.renderOrder = 6; tents.renderOrder = 5;
    bells.name = 'medusas'; tents.name = 'tentaculos';
    root.add(tents, bells);

    // ---------- destellos de plancton sobre el agua (de noche) ----------
    const uPx = { value: 300 }, v2 = new THREE.Vector2();
    {
      const n = baja ? 150 : media ? 400 : 700;
      const pos = new Float32Array(n * 3), par = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) { const d = rng.dir(), r = 1.004 + rng() * 0.02; pos.set([d[0] * r, d[1] * r, d[2] * r], i * 3); par.set([rng(), rng.range(0.004, 0.009)], i * 2); }
      const g = track(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('aP', new THREE.BufferAttribute(par, 2));
      const m = track(new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uTime: ctx.uTime, uLightDir: ctx.uLightDir, uPx, uCol: { value: C(V.bio) } },
        vertexShader: `attribute vec2 aP; uniform float uTime; uniform vec3 uLightDir; uniform float uPx; varying float vA;
          void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vec3 c = (modelMatrix * vec4(0.0,0.0,0.0,1.0)).xyz;
            float night = 1.0 - smoothstep(-0.2, 0.15, dot(normalize(wp.xyz - c), normalize(uLightDir)));
            vA = night * (0.4 + 0.6 * pow(0.5 + 0.5 * sin(uTime * 0.9 + aP.x * 60.0), 3.0));
            vec4 mv = viewMatrix * wp; float sz = aP.y * projectionMatrix[1][1] * uPx / -mv.z; vA *= clamp(sz / 1.5, 0.0, 1.0) * clamp(sz / 0.75, 0.0, 1.0);
            gl_PointSize = max(sz, 1.5); gl_Position = projectionMatrix * mv; }`,
        fragmentShader: `uniform vec3 uCol; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(uCol * pow(max(1.0 - d, 0.0), 2.0) * vA, 1.0);
          #include <colorspace_fragment>
          }`,
      }));
      const pts = new THREE.Points(g, m);
      pts.frustumCulled = false; pts.renderOrder = 4;
      pts.onBeforeRender = (r) => { r.getDrawingBufferSize(v2); uPx.value = v2.y * 0.5; };
      root.add(pts);
    }

    return {
      root, mesh,
      update(dt) { if (clouds) clouds.rotation.y += dt * 0.008; },
    };
  },
};

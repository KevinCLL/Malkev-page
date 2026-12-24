// Mundo de auroras · equipo C (clima)
// Planeta helado u oceánico envuelto en cortinas de aurora de geometría propia: cintas translúcidas que
// siguen curvas con meandros alrededor de los polos magnéticos (corona, flor, espiral), en un cinturón o
// en velos por todo el globo. Rayos verticales finos, borde inferior nítido y más brillo donde la cinta se
// ve de canto. La misma función de curva sirve para las cintas, para su reflejo en el hielo (la imagen
// virtual proyectada sobre la esfera) y para la luz que cae sobre el suelo.
export default {
  id: 'aurora',
  nombre: 'Mundo de auroras',
  familia: 'clima',
  zonas: ['habitable', 'exterior'],
  peso: 10,
  descripcionCorta: 'Cortinas de luz más altas que el cielo ondean sobre un mar helado que las copia boca abajo.',
  epitetos: ['Boreal', 'de las Cortinas', 'del Fuego Frío', 'Coronado', 'de la Noche Clara', 'del Telar de Luz', 'Austral', 'Resplandeciente'],
  radioKm: [4200, 13500],
  lunas: [0, 4],
  lunaPesos: { helada: 6, cristal: 2, exotica: 2, rocosa: 2 },
  civilizacion: [34, 20, 18, 14, 8, 6],

  spec(rng, base) {
    // Luz: franja inferior, cuerpo, altura media y punta de los rayos
    const LUCES = {
      verde: { n: 'verde boreal', a: 0x2fbfb4, r: [0xff7ab8, 0x35ff84, 0x1fd6b4, 0x6c4cff], civ: 0xffc27a, s: ['azul', 'petroleo', 'basalto'] },
      turquesa: { n: 'turquesa', a: 0x3f9cff, r: [0xd4fff4, 0x2cf0dc, 0x2a9cff, 0x5a48ff], civ: 0xffb870, s: ['azul', 'basalto', 'violeta'] },
      violeta: { n: 'violeta', a: 0x7c5cff, r: [0x86ecff, 0xa858ff, 0x7434ff, 0xff4cc4], civ: 0xffdc98, s: ['violeta', 'azul', 'ciruela'] },
      rosa: { n: 'rosa', a: 0xb452b4, r: [0xfff2cc, 0xff62b0, 0xf0368e, 0x8842ff], civ: 0xa8f0ff, s: ['ciruela', 'violeta', 'rosado'] },
      dorada: { n: 'dorada', a: 0xb46a9a, r: [0xfff8d8, 0xffbe3e, 0xff7434, 0xe03a78], civ: 0x9fe8ff, s: ['basalto', 'rosado', 'petroleo'] },
      jade: { n: 'jade y oro', a: 0x45b088, r: [0xffe48c, 0x4cff74, 0xa6ee44, 0xffa236], civ: 0xffe0b0, s: ['petroleo', 'basalto', 'azul'] },
      indigo: { n: 'índigo', a: 0x5a62ff, r: [0x9cf8ff, 0x4a78ff, 0x5a32ff, 0xd048ff], civ: 0xffc98a, s: ['azul', 'violeta', 'basalto'] },
    };
    // Suelo: mar profundo, hielo en sombra, hielo, nieve
    const SUELOS = {
      azul: [0x03101f, 0x0f3d66, 0x4f93c8, 0xdcedfa],
      violeta: [0x0a0726, 0x2e2370, 0x7a6cc8, 0xe6defc],
      petroleo: [0x02151a, 0x0a4450, 0x48a0a6, 0xd6f2f0],
      basalto: [0x070a12, 0x222c42, 0x6880a4, 0xe0e6f0],
      ciruela: [0x130620, 0x4a1c56, 0xa066b0, 0xf4e0f4],
      rosado: [0x0c1022, 0x3c3666, 0xb088b8, 0xfae6ea],
    };
    const VARS = {
      corona: 'Corona doble', flor: 'Flor de luz', cinturon: 'Cinturón de fuego frío', espiral: 'Espiral boreal', velo: 'Velo total',
    };
    const vk = rng.weighted([['corona', 26], ['flor', 18], ['cinturon', 20], ['espiral', 20], ['velo', 16]]);
    const lk = rng.weighted([['verde', 24], ['turquesa', 17], ['violeta', 16], ['rosa', 13], ['dorada', 12], ['jade', 9], ['indigo', 9]]);
    const Lz = LUCES[lk];
    const sk = rng.pick(Lz.s);
    const suelo = SUELOS[sk];
    const terreno = rng.weighted([['hielo', 36], ['mar', 36], ['tundra', 28]]);

    // --- Cortinas (datos planos) ---
    const TAU = Math.PI * 2;
    const norm = (d) => { const l = Math.hypot(...d); return d.map(x => x / l); };
    const ladeo = rng.range(0.08, 0.34), azim = rng.range(0, TAU);
    const eje = norm([Math.sin(ladeo) * Math.cos(azim), Math.cos(ladeo), Math.sin(ladeo) * Math.sin(azim)]);
    const sur = norm([-eje[0] + rng.range(-0.12, 0.12), -eje[1], -eje[2] + rng.range(-0.12, 0.12)]);
    const cortinas = [];
    const pliegues = (th) => Math.max(4, Math.round(Math.sin(th) * TAU / rng.range(0.27, 0.36)));
    const anillo = (e, th0, o = {}) => cortinas.push({
      eje: e, th0, dth: 0, vueltas: 1, fase: rng.range(0, TAU), petA: 0, petN: 0, plA: rng.range(0.05, 0.08), plN: pliegues(th0),
      alto: rng.range(0.34, 0.52), brillo: 1, tono: 0, onda: rng.range(0.02, 0.05), abre: rng.range(0.35, 0.75), ...o,
    });
    let detalleForma = '';
    if (vk === 'corona') {
      const n = rng.chance(0.4) ? 3 : 2;
      for (const e of [eje, sur]) {
        const th = rng.range(0.42, 0.56);
        anillo(e, th, { alto: rng.range(0.4, 0.58) });
        anillo(e, th * rng.range(0.46, 0.58), { alto: rng.range(0.28, 0.42), brillo: 0.85, tono: 0.16, plA: rng.range(0.035, 0.05) });
        if (n === 3) anillo(e, th + rng.range(0.2, 0.28), { alto: rng.range(0.16, 0.24), brillo: 0.6, tono: 0.05 });
      }
      detalleForma = n === 3 ? 'triple en cada polo' : 'doble en cada polo';
    } else if (vk === 'flor') {
      const k = rng.int(5, 8);
      for (const e of [eje, sur]) {
        const th = rng.range(0.46, 0.6), f = rng.range(0, TAU);
        anillo(e, th, { petA: th * rng.range(0.36, 0.48), petN: k, fase: f, plA: rng.range(0.012, 0.02), onda: 0.01, alto: rng.range(0.36, 0.52), abre: rng.range(0.7, 1.1) });
        anillo(e, th * 0.55, { petA: th * 0.2, petN: k, fase: f + Math.PI, plA: 0.014, onda: 0.008, alto: rng.range(0.3, 0.44), brillo: 0.85, tono: 0.2, abre: rng.range(0.4, 0.7) });
      }
      detalleForma = `${k} pétalos por polo`;
    } else if (vk === 'cinturon') {
      const inc = rng.range(0.25, 0.8), a = rng.range(0, TAU);
      const b = norm([Math.sin(inc) * Math.cos(a), Math.cos(inc), Math.sin(inc) * Math.sin(a)]);
      const h = rng.range(0.24, 0.36);
      anillo(b, Math.PI / 2, { alto: h, onda: rng.range(0.05, 0.1), plA: rng.range(0.055, 0.08), abre: 0 });
      anillo(b, Math.PI / 2 + rng.range(0.1, 0.15), { alto: h * 0.72, onda: rng.range(0.05, 0.09), plA: 0.05, brillo: 0.7, tono: 0.14, abre: 0.4 });
      if (rng.chance(0.6)) anillo(b, Math.PI / 2 - rng.range(0.1, 0.15), { alto: h * 0.62, onda: rng.range(0.05, 0.09), plA: 0.05, brillo: 0.6, tono: 0.08, abre: -0.4 });
      for (const e of [eje, sur]) anillo(e, rng.range(0.24, 0.34), { alto: rng.range(0.24, 0.36), brillo: 0.8, tono: 0.1, plA: 0.04 });
      detalleForma = `inclinado ${Math.round(inc * 57.3)}°`;
    } else if (vk === 'espiral') {
      const brazos = rng.int(1, 2), vueltas = brazos === 1 ? rng.range(2.6, 3.6) : rng.range(1.3, 2.0);
      const fin = rng.range(1.0, 1.3), giro = rng.sign();
      for (const e of [eje, sur]) for (let i = 0; i < brazos; i++) {
        anillo(e, 0.1, { dth: fin - 0.1, vueltas: vueltas * giro, giro0: (i / brazos), fase: rng.range(0, TAU), plA: rng.range(0.035, 0.055), plN: rng.int(5, 7), onda: 0.02, alto: rng.range(0.3, 0.44), abre: rng.range(0.3, 0.6), tono: i * 0.12 });
      }
      detalleForma = `${brazos === 1 ? 'un brazo' : 'dos brazos'}, ${vueltas.toFixed(1).replace('.', ',')} vueltas`;
    } else {
      const n = rng.int(4, 5);
      for (let i = 0; i < n; i++) {
        const e = i === 0 ? eje : i === 1 ? sur : norm(rng.dir());
        const th = i < 2 ? rng.range(0.5, 0.8) : rng.range(0.9, 1.45);
        anillo(e, th, { alto: rng.range(0.17, 0.3), onda: rng.range(0.1, 0.2), plA: rng.range(0.05, 0.075), brillo: rng.range(0.6, 0.85), tono: rng.range(0, 0.25), abre: rng.range(0, 0.4) });
      }
      detalleForma = `${n} velos entrelazados`;
    }
    const altoMax = Math.max(...cortinas.map(c => c.alto));
    // Grietas que cruzan medio mundo: arcos casi rectos (normal del plano, desplazamiento) y su tramo visible
    const arcos = [];
    for (let i = 0; i < 12; i++) arcos.push([...norm(rng.dir()), rng.range(-0.45, 0.45), ...norm(rng.dir()), rng.range(-0.35, 0.35)]);
    // Dónde se plantan las arpas: un anillo justo por fuera de la cortina principal
    const arpas = vk === 'cinturon'
      ? [{ eje: cortinas[0].eje, th: Math.PI / 2 + 0.27 }, { eje: cortinas[0].eje, th: Math.PI / 2 - 0.27 }]
      : [eje, sur].map((e, i) => ({ eje: e, th: vk === 'corona' ? cortinas[i * (cortinas.length / 2)].th0 + (cortinas.length > 4 ? 0.4 : 0.17) : vk === 'flor' ? cortinas[i * 2].th0 + cortinas[i * 2].petA + 0.1 : vk === 'espiral' ? 1.36 : cortinas[i].th0 + 0.3 }));

    const civ = rng.weighted([[0, 34], [1, 20], [2, 18], [3, 14], [4, 8], [5, 6]]);
    const radioKm = Math.round(rng.range(4200, 13500));
    const fmt = (x) => String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const tMin = { hielo: -95, mar: -38, tundra: -52 }[terreno];
    const SUELO_TXT = { hielo: 'banquisa de punta a punta', mar: 'mar negro con témpanos', tundra: 'montañas nevadas y lagos quietos' };

    const rocas = { hielo: ['bloques de hielo azul', 'arcos de hielo'], mar: ['témpanos en bloques', 'agujas de hielo'], tundra: ['columnas de basalto nevado', 'cantos con escarcha'] }[terreno];
    if (civ === 1) rocas.push('ruinas de arpas gigantes');
    if (civ >= 2) rocas.push('torres arpa que cosechan luz');
    if (civ >= 3) rocas.push('cúpulas de cristal');

    return {
      meta: {
        temperatura: Math.round(tMin + rng.range(0, 34)),
        gravedad: +rng.range(0.55, 1.35).toFixed(2),
        duracionDia: +rng.range(18, 74).toFixed(1),
        habitabilidad: Math.round(terreno === 'tundra' ? rng.range(28, 55) : terreno === 'mar' ? rng.range(20, 46) : rng.range(8, 26)),
        radioKm,
        civilizacion: civ,
        atmosfera: rng.pick(['fina y limpia, de nitrógeno y oxígeno, siempre a medio encender', 'de nitrógeno y neón, fría como un cristal de invierno', 'transparente, con oxígeno de sobra para teñir el cielo entero']),
        descripcion: [
          'Las auroras de {nombre} no son un fenómeno: son el clima. El parte de cada mañana solo dice de qué color va a ser la noche.',
          'Cortinas de luz más altas que la propia atmósfera ondean sobre {lugar}, y el hielo de abajo las copia boca abajo para no perderse nada.',
          'Desde órbita, {nombre} parece llevar corona. De cerca se ve que la corona está hecha de rayos tan finos como cuerdas de arpa.',
          'Aquí la noche ilumina más que el día: el sol calienta poco, pero en cuanto se pone el cielo entero se enciende.',
          'El viento solar llega a {nombre} cansado del viaje y se deja caer por los polos como quien se sienta en un sillón. De ahí sale toda esta luz.',
          'En {lugar} se puede leer un libro entero a la luz de la aurora, siempre que no te importe que las páginas cambien de color con cada capítulo.',
          'Las sondas miden cortinas de cientos de kilómetros de alto que se doblan despacio, como si alguien sacudiera una sábana al otro lado del cielo.',
        ],
        lugares: ['el Telón del Norte', 'la Corona Austral', 'el Espejo Helado', 'la Bahía de los Reflejos', 'el Palco de los Faroleros', 'la Llanura de las Cuerdas', 'el Polo que Canta'],
        leyendas: [
          'Dicen que la aurora de {lugar} es un telón de verdad, y que algún día se abrirá y empezará la función.',
          'En {lugar} hay butacas talladas en el hielo, miles, todas orientadas al polo. La primera fila nunca tiene nieve.',
          'Si silbas en {lugar}, la cortina más cercana se inclina a escuchar. Los pilotos lo niegan, pero todos llevan una melodía preparada.',
          'Cuentan que un tejedor quiso copiar el dibujo de las cortinas de {nombre}; lleva nueve siglos en el telar y dice que ya casi está.',
          'Una tripulación antigua montó aquí un cine al aire libre. Nadie recuerda la película: todo el mundo miraba hacia arriba.',
        ],
        civFrases: [
          'Cosechan la aurora con arpas de cobre de kilómetros de alto; la luz que sobra la regalan en tarros a los viajeros.',
          'Sus casas no tienen lámparas, solo tejados de cristal y muchísimas mantas.',
          'El calendario local no cuenta días, sino colores: hoy es «verde tirando a menta» y mañana, si todo va bien, violeta.',
          'Cada poblado afina su arpa a una nota distinta; cuando baja la aurora, el planeta entero suena a acorde.',
          'Vuelan cometas dentro de las cortinas y juran que algunas vuelven teñidas.',
        ],
        extras: {
          Variante: VARS[vk],
          'Dibujo de la aurora': detalleForma,
          'Altura de las cortinas': fmt(altoMax * radioKm / 10) + '0 km',
          'Luz dominante': Lz.n,
          'Índice geomagnético': 'Kp 9 todos los días (la escala acaba en 9)',
        },
        superficie: {
          caminable: true, plataforma: null,
          suelo: { hielo: 'hielo', mar: 'hielo marino', tundra: 'nieve y basalto' }[terreno],
          paleta: suelo.slice(),
          rugosidad: +(terreno === 'tundra' ? rng.range(0.5, 0.7) : rng.range(0.25, 0.45)).toFixed(2),
          relieve: +(terreno === 'tundra' ? rng.range(0.55, 0.8) : terreno === 'hielo' ? rng.range(0.2, 0.4) : rng.range(0.08, 0.25)).toFixed(2),
          biomas: { hielo: ['banquisa infinita', 'glaciar de espejo', 'grietas azules'], mar: ['témpanos a la deriva', 'mar negro en calma', 'costa helada'], tundra: ['tundra iluminada', 'lagos espejo', 'cordillera nevada'] }[terreno],
          liquido: { tipo: terreno === 'tundra' ? 'agua helada' : 'agua', color: suelo[0], nivel: { hielo: 0.12, mar: 0.55, tundra: 0.28 }[terreno] },
          cielo: { dia: suelo[2], horizonte: Lz.r[2], noche: suelo[0], estrellasDeDia: true },
          niebla: { color: Lz.r[2], densidad: +rng.range(0.08, 0.2).toFixed(2) },
          luzAmbiente: Lz.r[2],
          emisivo: { color: Lz.r[1], intensidad: 0.45 },
          flora: terreno === 'tundra' ? ['coníferas escarchadas', 'líquenes que brillan'] : ['líquenes que brillan'],
          rocas,
          particulas: ['nieve fina', 'chispas de luz'],
          clima: rng.chance(0.4) ? ['auroras permanentes', 'ventisca'] : ['auroras permanentes'],
          sonido: ['cuerdas lejanas', 'hielo que cruje', 'silencio de nieve'],
          fauna: { hielo: ['voladores de plumas blancas'], mar: ['ballenas bajo el hielo', 'bandadas blancas'], tundra: ['pastadores lanudos', 'bandadas blancas'] }[terreno],
          vida: +(terreno === 'hielo' ? rng.range(0.08, 0.2) : rng.range(0.22, 0.45)).toFixed(2),
        },
      },
      visual: {
        variante: vk, luz: Lz.r, suelo, terreno, cortinas, eje, sur, arpas, arcos,
        thLluvia: vk === 'cinturon' ? 0.3 : 0.45,
        escala: rng.range(1.2, 1.9), placa: terreno === 'hielo' ? rng.range(4.5, 7) : rng.range(8, 13), banquisa: { hielo: 1.6, mar: rng.range(0.25, 0.5), tundra: 0.35 }[terreno],
        mar: { hielo: rng.range(0.02, 0.2), mar: rng.range(0.22, 0.34), tundra: rng.range(-0.12, 0.04) }[terreno],
        montes: { hielo: 0.45, mar: 0.6, tundra: 1 }[terreno], lineas: { hielo: 1, mar: 0.25, tundra: 0.35 }[terreno], canal: { hielo: rng.range(0.07, 0.13), mar: 0.12, tundra: 0.08 }[terreno],
        offs: [rng.range(-60, 60), rng.range(-60, 60), rng.range(-60, 60)],
        atmo: { color: Lz.a, strength: rng.range(0.34, 0.46), shell: rng.range(1.07, 1.1), nightGlow: 0.05, warm: Lz.r[3] },
        extent: 1 + altoMax * 0.55,
        inclinacion: rng.range(0.16, 0.44), // el polo norte se asoma hacia quien mira
        rings: 0.06,
        spin: rng.range(0.02, 0.045),
        civColor: Lz.civ,
      },
    };
  },

  *build(v, ctx) { // los yield reparten la construcción en trozos cortos (generatePlanetPorPasos)
    const { THREE } = ctx;
    const nivel = ctx.detail.nivel, baja = nivel === 'baja', alta = nivel === 'alta';
    const seg = ctx.detail.seg;
    const col = (h) => new THREE.Color(h);
    const V4 = (a, b, c, d) => new THREE.Vector4(a, b, c, d);
    const NC = v.cortinas.length;
    if (ctx.tilt) ctx.tilt.rotation.x = v.inclinacion;
    const K = v.cortinas;

    const comunes = {
      uTime: ctx.uTime,
      uKE: { value: K.map(c => V4(...c.eje, c.abre)) },
      uKA: { value: K.map(c => V4(c.th0, c.dth, c.vueltas, c.fase)) },
      uKB: { value: K.map(c => V4(c.petA, c.petN, c.plA, c.plN)) },
      uKC: { value: K.map(c => V4(c.alto, c.brillo, c.tono, c.onda)) },
      uKD: { value: K.map(c => c.giro0 || 0) },
      uR0: { value: col(v.luz[0]) }, uR1: { value: col(v.luz[1]) }, uR2: { value: col(v.luz[2]) }, uR3: { value: col(v.luz[3]) },
      uCamO: { value: new THREE.Vector3(0, 0, 5) }, uSolO: { value: new THREE.Vector3(1, 0, 0) },
    };

    // Curvas de las cortinas, ruido barato y rampa de color: lo comparten todos los shaders de aquí
    const CURVA = /* glsl */`
#define NC ${NC}
uniform float uTime;
uniform vec4 uKE[NC];uniform vec4 uKA[NC];uniform vec4 uKB[NC];uniform vec4 uKC[NC];uniform float uKD[NC];
uniform vec3 uR0;uniform vec3 uR1;uniform vec3 uR2;uniform vec3 uR3;
float hs(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// ruido de valor 2D, periódico en x con período P (entero)
float vnp(float x,float y,float P){
  float xi=floor(x),yi=floor(y);vec2 f=vec2(x-xi,y-yi);f=f*f*(3.0-2.0*f);
  float a=mod(xi,P),b=mod(xi+1.0,P);
  return mix(mix(hs(vec2(a,yi)),hs(vec2(b,yi)),f.x),mix(hs(vec2(a,yi+1.0)),hs(vec2(b,yi+1.0)),f.x),f.y);
}
void marco(vec3 a,out vec3 e1,out vec3 e2){e1=normalize(cross(abs(a.y)<0.99?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0),a));e2=cross(a,e1);}
float lento(float ph,float s,vec4 A,vec4 B,vec4 C){
  return A.x+A.y*s+B.x*cos(B.y*ph+A.w)+C.w*(0.6*sin(2.0*ph+A.w*1.7+uTime*0.05)+0.4*sin(3.0*ph-A.w*2.3-uTime*0.037));
}
// (theta, phi) alrededor del eje: onda lenta + meandros que llegan a montarse, como una tela
vec2 curva(float s,float d,vec4 A,vec4 B,vec4 C){
  float ph=6.2831853*(s*A.z+d);
  float th=lento(ph,s,A,B,C);
  float env=0.5+0.5*sin(2.0*ph+A.w*5.0+uTime*0.021)*sin(3.0*ph+A.w*2.0-uTime*0.017);
  float a=B.z*(0.4+0.85*env);
  float m=B.w*ph+1.9*sin(3.0*ph+A.w*3.1+uTime*0.03)+1.1*sin(5.0*ph+A.w*1.3-uTime*0.05)+uTime*0.07;
  float m2=(B.w*3.0+1.0)*ph+1.5*sin(4.0*ph+A.w*0.7)-uTime*0.1;
  float inv=1.0/max(sin(th),0.22);
  th+=a*(sin(m)+0.28*sin(m2));
  ph+=a*(1.2*sin(2.0*m+0.5)+0.3*sin(2.0*m2+1.0))*inv;
  return vec2(th,ph);
}
// zonas de la cortina que se encienden y se apagan despacio
float actividad(float u,float i){float a=vnp(u*7.0+uTime*0.03+i*3.0,uTime*0.045+i*7.7,7.0);return 0.22+0.95*smoothstep(0.22,0.72,a);}
vec3 rampa(float x){vec3 c=mix(uR0,uR1,smoothstep(0.0,0.07,x));c=mix(c,uR2,smoothstep(0.14,0.52,x));return mix(c,uR3,smoothstep(0.42,0.92,x));}
`;

    // ---------- Suelo ----------
    const TERRENO = /* glsl */`
uniform vec3 uSeed;uniform float uEsc;uniform float uMar;
#ifdef BAJA
vec3 deforma(vec3 p){float a=snoise(p*1.1);return vec3(a,-a*0.8,a*0.6);}
#else
vec3 deforma(vec3 p){return vec3(snoise(p*1.1),snoise(p*1.1+vec3(7.3,2.1,4.4)),snoise(p*1.1+vec3(3.1,8.2,6.7)));}
#endif
`;
    const NA = v.arpas.length;
    const uTerr = { uSeed: { value: new THREE.Vector3(...v.offs) }, uEsc: { value: v.escala }, uMar: { value: v.mar } };
    const uniforms = {
      ...comunes, ...uTerr, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor,
      uC0: { value: col(v.suelo[0]) }, uC1: { value: col(v.suelo[1]) }, uC2: { value: col(v.suelo[2]) }, uC3: { value: col(v.suelo[3]) },
      uPlaca: { value: v.placa }, uBanq: { value: v.banquisa }, uMont: { value: v.montes }, uLineas: { value: v.lineas }, uCanal: { value: v.canal },
      uCiv: { value: v.civ || 0 }, uCivCol: { value: col(v.civColor) },
      uArpa: { value: v.arpas.map(a => V4(...a.eje, a.th)) },
      uGA: { value: v.arcos.slice(0, baja ? 6 : 12).map(a => V4(a[0], a[1], a[2], a[3])) }, uGB: { value: v.arcos.slice(0, baja ? 6 : 12).map(a => V4(a[4], a[5], a[6], a[7])) },
    };
    const frag = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uC0;uniform vec3 uC1;uniform vec3 uC2;uniform vec3 uC3;
uniform float uPlaca;uniform float uBanq;uniform float uMont;uniform float uLineas;uniform float uCiv;uniform vec3 uCivCol;uniform vec3 uCamO;uniform vec3 uSolO;uniform float uCanal;
uniform vec4 uArpa[${NA}];
#define NG ${baja ? 6 : 12}
uniform vec4 uGA[NG];uniform vec4 uGB[NG];
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
${ctx.NOISE_GLSL}
${ctx.LIGHT_GLSL}
${ctx.UTIL_GLSL}
${CURVA}
${TERRENO}
// luz que derraman las cortinas sobre el suelo: distancia a la curva lenta de cada una
vec3 luzAurora(vec3 n){
  vec3 acc=vec3(0.0);
  for(int i=0;i<NC;i++){
    vec4 A=uKA[i];vec4 B=uKB[i];vec4 C=uKC[i];vec3 a=uKE[i].xyz;vec3 e1,e2;marco(a,e1,e2);
    float ang=acos(clamp(dot(n,a),-1.0,1.0));
    float vuelta=atan(dot(n,e2),dot(n,e1)+1e-7)/6.2831853;
    float s=fract((vuelta-uKD[i])*sign(A.z));float fin=1.0;
    if(abs(A.y)>0.001){ // espiral: la vuelta más cercana
      float N=abs(A.z);float k=floor((ang-A.x)/A.y*N-s+0.5);s=(s+k)/N;
      fin=smoothstep(-0.12,0.05,s)*smoothstep(1.12,0.9,s);s=clamp(s,0.0,1.0);
    }
    float ph=6.2831853*(s*A.z+uKD[i]);
    float d=ang-lento(ph,s,A,B,C);
    float w=C.x*0.26+B.z;
    float g=exp(-d*d/(w*w))+0.2*exp(-abs(d)/(w*1.6));
    acc+=rampa(0.1+C.z+abs(d)*0.6)*g*C.y*fin*actividad(s*abs(A.z),float(i));
  }
  return acc;
}
void main(){
  vec3 n=normalize(vObj);
  vec3 p=n*uEsc+uSeed;
  vec3 t1=normalize(cross(vec3(0.012,1.0,0.0),n)),t2=cross(n,t1),w=vec3(0.0);
  const float EPS=0.011;
  // h: relieve de base; r, r1 y r2: crestas, y a un paso hacia cada lado para la pendiente; ciu: dónde hay pueblos
  ${ctx.ruidosGLSL([['w.x', 'p*1.1'], ...(baja ? [] : [['w.y', 'p*1.1+vec3(7.3,2.1,4.4)'], ['w.z', 'p*1.1+vec3(3.1,8.2,6.7)']]), ['h', `p+${baja ? 'w.x*vec3(1.0,-0.8,0.6)' : 'w'}*0.4`, 'OCT'], ['r', `p*2.3+${baja ? 'w.x*vec3(1.0,-0.8,0.6)' : 'w'}*0.45`, 'OCR', 'cresta'],
    ...(baja ? [] : [['r1', 'p*2.3+w*0.45+t1*EPS*uEsc*2.3', 'OCR', 'cresta'], ['r2', 'p*2.3+w*0.45+t2*EPS*uEsc*2.3', 'OCR', 'cresta']]), ['ciu', 'n*2.3+uSeed*0.3', 1, '', 'uCiv>0.5']])}
  ${baja ? 'w=w.x*vec3(1.0,-0.8,0.6);' : ''}
  ${ctx.celdasGLSL([['v', 'n*uPlaca+w*0.55+uSeed'], ...(alta ? [['v2', 'n*uPlaca*3.1+w*1.3+uSeed*1.7']] : []), ['vc', 'n*46.0+uSeed*2.0', 'uCiv>0.5']])}
  float tierra=smoothstep(uMar-0.012,uMar+0.018,h);
  float costa=exp(-pow(abs((h-uMar)/0.05),2.0));
  // banquisa: placas con grietas; cada placa está o no según la latitud y el ruido
  float bd=v.y-v.x;
  float cobertura=uBanq+0.75*(abs(n.y)-0.55)+0.3*w.x;
  float hay=smoothstep(v.z-0.03,v.z+0.03,cobertura);
  float ancho=mix(0.010,uCanal,smoothstep(0.05,0.7,w.z)); // casi todas son finas; algunas, canales navegables
  float canal=smoothstep(ancho*0.4,ancho+fwidth(bd)*1.3,bd);
  float placa=hay*canal;
  float fisura=0.0;
#ifdef FINO
  float dt2=mxDetalle(n,uPlaca*4.5);float bd2=v2.y-v2.x;
  float cob2=cobertura*0.9+0.12;
  float trozos=mix(clamp(cob2,0.0,1.0)*0.6,smoothstep(v2.z-0.05,v2.z+0.05,cob2)*smoothstep(0.02,0.1,bd2),dt2);
  placa=max(placa,trozos*(1.0-hay)*0.8);
  fisura=mxLinea(bd2,0.022)*dt2*hay*smoothstep(-0.25,0.35,w.x+0.3*fract(v.z*3.7));
#endif
  // grietas larguísimas, casi rectas, que cruzan el hielo de lado a lado (dobles, como raíles)
  float lin=0.0,aura=0.0;
  vec3 ng=n+w*0.045;
  for(int i=0;i<NG;i++){
    float d=dot(ng,uGA[i].xyz)-uGA[i].w;
    float tr=smoothstep(uGB[i].w,uGB[i].w+0.35,dot(n,uGB[i].xyz));
    if(tr>0.0&&abs(d)<0.09){
      float an=0.0045+0.003*tr;
      lin=max(lin,(mxLinea(d,an)+0.6*mxLinea(abs(d)-an*3.4,an*0.35))*tr);
      aura=max(aura,exp(-abs(d)*48.0)*tr);
    }
  }
  lin*=uLineas;aura*=uLineas;
  // relieve por diferencias finitas en espacio local: limpio, sin los bloques de las derivadas de pantalla
  vec2 gr=${baja ? 'vec2(0.0)' : '(vec2(r1,r2)-r)/EPS'};
  float nieve=clamp(0.25+1.1*(r-0.35)+0.5*(h-uMar),0.0,1.0);
  vec3 mar=mix(uC0,uC1,0.30*smoothstep(-0.5,0.2,h-uMar)+costa*0.30);
  vec3 hielo=mix(mix(uC1,uC2,0.75),mix(uC2,uC3,0.62),clamp(0.25+0.5*fract(v.z*7.3)+0.35*w.y+0.4*(r-0.4),0.0,1.0));
  hielo=mix(mix(uC1,uC2,0.35),hielo,0.45+0.55*smoothstep(0.0,0.30,bd));
  hielo=mix(hielo,uC3,0.55*exp(-abs(bd-ancho*1.5)*34.0)*mxDetalle(n,uPlaca*4.0)); // crestas de presión
  hielo=mix(hielo,mix(uC0,uC1,0.8),fisura*0.75);
  vec3 alb=mix(mar,hielo,placa);
  vec3 roca=mix(uC1*0.45,uC1*1.1,r);
  vec3 campo=mix(mix(uC1,uC2,0.75),uC3,clamp(0.35+0.5*w.z+0.7*(r-0.45),0.0,1.0));
  vec3 suelo=mix(roca,campo,smoothstep(0.5-uMont*0.12,0.62,nieve+0.6*(1.0-uMont)));
  alb=mix(alb,suelo,tierra);
  alb=mix(alb,mix(uC0,uC1,0.45),max(lin*0.85,aura*0.22));
  float agua=(1.0-tierra)*(1.0-placa);
  float brillante=agua+(1.0-tierra)*placa*0.22;

  // toda la luz, en el espacio local del planeta
  vec3 Nw=n;vec3 V=normalize(uCamO-n);vec3 L=uSolO;
  float mu=max(dot(Nw,V),0.0);
  float masa=smoothstep(uMar-0.02,uMar+0.10,h);
  vec3 N=normalize(n-(t1*gr.x+t2*gr.y)*masa*(0.010+0.030*uMont));
  float ndl0=dot(Nw,L);
  float lam=max(dot(N,L),0.0)*smoothstep(-0.05,0.15,ndl0);
  vec3 c=alb*lam*uLightColor*0.98;
  c+=alb*uC2*smoothstep(-0.2,0.6,ndl0)*0.10*uLightColor;
  vec3 H=normalize(L+V);
  float nh=max(dot(mix(N,Nw,0.75),H),0.0);
  c+=uLightColor*(pow(max(nh,0.0),360.0)*0.9+pow(max(nh,0.0),60.0)*0.07)*brillante*step(0.0,ndl0);

  // la aurora ilumina el suelo (de noche es casi la única luz) y se cuela por las grietas del hielo
  float dia=smoothstep(-0.12,0.35,ndl0);
  vec3 la=luzAurora(n);
  float relAur=clamp(1.0+3.0*dot(N-Nw,V),0.5,1.6);
  c+=(alb*0.8+0.015)*la*(0.55-0.36*dia)*relAur;
  float rendija=max(lin,(hay*(1.0-canal)*0.6+fisura*0.3)*(1.0-tierra));
  c+=(la*0.5+mix(uR1,uR2,0.5)*(0.10+0.10*w.y))*rendija*(0.9-0.75*dia);
  c+=mix(uR2,uR1,0.3)*aura*0.035*(1.0-dia);
  c+=alb*uR2*0.03*(1.0-dia);
  float fr=pow(max(1.0-mu,0.0),3.0);
  c+=uR2*fr*(0.04+0.08*dia)*0.6;

  // pueblos de costa y de grieta, faroles y las carreteras que rodean cada corona
  if(uCiv>0.5){
    float noche=nightTerm(Nw,L);
    float reg=smoothstep(0.74-uCiv*0.075,0.86-uCiv*0.07,ciu*0.5+0.5);
    float franja=max(exp(-pow(abs((h-uMar-0.03)/0.045),2.0))*(1.0-0.6*uLineas),aura*0.8);
    float dc=mxDetalle(n,46.0);
    float puntos=mix(0.13,smoothstep(0.34,0.06,vc.x)*step(0.62-uCiv*0.09,vc.z),dc);
    float ci=reg*franja*(puntos*1.9+0.10)*(uCiv<1.5?0.16:0.7+0.12*uCiv);
    if(uCiv>1.5)for(int k=0;k<${NA};k++){
      vec3 e1,e2;marco(uArpa[k].xyz,e1,e2);
      float ang=acos(clamp(dot(n,uArpa[k].xyz),-1.0,1.0));
      float d=ang-uArpa[k].w;
      float farol=0.45+0.9*smoothstep(0.62,0.95,vnp(atan(dot(n,e2),dot(n,e1)+1e-7)/6.2831853*160.0,3.0,160.0));
      ci+=mxLinea(d,0.0035)*farol*(uCiv>2.5?1.1:0.55)+exp(-d*d*900.0)*0.035;
      if(uCiv>2.5){ // segunda ronda y calles radiales
        ci+=mxLinea(d-0.11,0.0025)*farol*0.7;
        float rad=fract(atan(dot(n,e2),dot(n,e1)+1e-7)/6.2831853*24.0)-0.5;
        ci+=mxLinea(rad*sin(ang)*0.2618,0.002)*0.6*smoothstep(-0.005,0.0,d)*smoothstep(0.115,0.11,d);
      }
    }
    c+=uCivCol*ci*(0.10+0.95*noche);
  }
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`;
    const geo = ctx.track(new THREE.SphereGeometry(1, seg, Math.max(16, seg / 2)));
    const mat = ctx.track(new THREE.ShaderMaterial({
      vertexShader: ctx.SPHERE_VERT, fragmentShader: frag, uniforms,
      defines: { OCT: alta ? 6 : baja ? 3 : 4, OCR: alta ? 4 : 2, ...(alta ? { FINO: 1 } : {}), ...(baja ? { BAJA: 1 } : {}) },
    }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'mundo-aurora';

    // ---------- Cortinas ----------
    const filas = alta ? 9 : baja ? 3 : 6;
    const pos = [], idx = [];
    let nv = 0;
    for (const [i, c] of K.entries()) {
      yield 'cortinas';
      const largo = Math.abs(c.vueltas) * Math.sin(Math.min(1.57, c.th0 + c.dth * 0.55));
      const cols = Math.round((alta ? 620 : baja ? 150 : 320) * Math.min(2.2, 0.55 + largo));
      for (let a = 0; a <= cols; a++) for (let b = 0; b <= filas; b++) pos.push(i, a / cols, b / filas);
      for (let a = 0; a < cols; a++) for (let b = 0; b < filas; b++) {
        const q = nv + a * (filas + 1) + b, r = q + filas + 1;
        idx.push(q, r, q + 1, q + 1, r, r + 1);
      }
      nv += (cols + 1) * (filas + 1);
    }
    yield 'cortinas';
    const cg = ctx.track(new THREE.BufferGeometry());
    cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    cg.setIndex(idx);
    cg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
    const cortVert = /* glsl */`
uniform vec3 uCamO;uniform vec3 uSolO;
varying float vU;varying float vV;varying float vNV;varying float vI;varying float vQ;varying float vS;
${ctx.NOISE_GLSL}
${CURVA}
#ifdef REFLEJO
${TERRENO}
#endif
void main(){
  int i=int(position.x+0.5);float s=position.y;float vv=position.z;
  vec4 A=uKA[i];vec4 B=uKB[i];vec4 C=uKC[i];vec3 a=uKE[i].xyz;float abre=uKE[i].w;
  vec3 e1,e2;marco(a,e1,e2);
  vec2 c=curva(s,uKD[i],A,B,C);vec2 c2=curva(s+0.0008/max(abs(A.z),1.0),uKD[i],A,B,C);
  vec3 rad=e1*cos(c.y)+e2*sin(c.y);
  vec3 n=a*cos(c.x)+rad*sin(c.x);vec3 eq=rad*cos(c.x)-a*sin(c.x);
  vec3 n2=a*cos(c2.x)+(e1*cos(c2.y)+e2*sin(c2.y))*sin(c2.x);
  float u=s*abs(A.z);
  float alto=C.x*(0.62+0.5*vnp(u*11.0+uTime*0.02,uTime*0.05+vI,11.0)+0.18*vnp(u*37.0-uTime*0.04,uTime*0.08,37.0));
  float hh=vv*alto;
  vec3 up=n+eq*abre*(0.4+2.0*hh);
  vec3 T=normalize(n2-n+vec3(0.0,1e-7,0.0));
  vec3 q=n*(1.012+hh)+eq*abre*hh*(0.4+hh);
  vNV=abs(dot(normalize(cross(T,up)),normalize(uCamO-q)));
  vU=u;vV=vv;vI=float(i);vS=s;
  float dia=smoothstep(-0.1,0.5,dot(n,uSolO));
  vQ=1.0-0.42*dia;
#ifdef REFLEJO
  // imagen virtual en un espejo esférico y su proyección sobre la superficie a lo largo del rayo de visión
  vec3 im=n*(1.0-hh/(1.0+2.0*hh))+eq*abre*hh*(0.4+hh)*0.6;
  vec3 rd=normalize(im-uCamO);
  float b=dot(uCamO,rd);float dis=b*b-dot(uCamO,uCamO)+1.0;
  q=uCamO+rd*(-b-sqrt(max(dis,0.0)));
  vec3 qn=normalize(q);q=qn*1.0025;
  float fr=1.0-max(dot(qn,-rd),0.0);
  vec3 p=qn*uEsc+uSeed;
  float hT=fbm(p+deforma(p)*0.4,3);
  float liso=1.0-0.85*smoothstep(uMar-0.03,uMar+0.03,hT);
  vQ*=smoothstep(0.02,0.16,dot(n,normalize(uCamO-n)))*step(0.0,dis)*liso*(0.22+0.78*fr*fr);
  vNV=max(vNV,0.45);
#endif
  gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.0);
}`;
    const cortFrag = /* glsl */`
uniform float uFuerza;
varying float vU;varying float vV;varying float vNV;varying float vI;varying float vQ;varying float vS;
${CURVA}
float capa(float N,float f1,float f2){
  float x=vU*N+uTime*f1+floor(vI*17.0);
  float k=1.0-smoothstep(0.45,1.1,fwidth(vU*N));
  return mix(0.5,vnp(x,uTime*f2+vI*3.1,N),k);
}
void main(){
  if(vQ<0.003)discard;
  int i=int(vI+0.5);
  float ra=capa(46.0,0.16,0.18)*0.42+capa(131.0,-0.3,0.3)*0.34+capa(367.0,0.5,0.4)*0.24;
  ra=smoothstep(0.26,0.78,ra);
  float act=actividad(vU,vI);
  float v=vV;
  float borde=0.012+0.03*vnp(vU*29.0+uTime*0.05,uTime*0.07,29.0);
#ifdef REFLEJO
  float pie=smoothstep(0.0,0.10,v);
  float cuerpo=pie*(0.5*exp(-v*4.0)+ra*exp(-v*(2.4+2.5*(1.0-ra))))*0.8;
#else
  float pie=smoothstep(borde-0.012,borde+0.012,v);
  float cuerpo=pie*(0.95*exp(-(v-borde)*13.0)+0.16*exp(-v*3.0)+1.05*ra*exp(-v*(1.7+3.6*(1.0-ra))));
#endif
  cuerpo*=1.0-smoothstep(0.62,1.0,v);
  if(abs(uKA[i].y)>0.001)cuerpo*=smoothstep(0.0,0.05,vS)*smoothstep(1.0,0.86,vS);
  float canto=clamp(0.42/max(vNV,0.09),0.55,3.4);
  float I=cuerpo*act*canto*uKC[i].y*vQ*uFuerza;
  vec3 c=rampa(clamp(v*1.05+uKC[i].z*smoothstep(0.02,0.2,v),0.0,1.0));
  gl_FragColor=vec4(c*I,1.0);
  #include <colorspace_fragment>
}`;
    const nuevoMat = (reflejo) => ctx.track(new THREE.ShaderMaterial({
      uniforms: { ...comunes, ...uTerr, uFuerza: { value: reflejo ? 0.95 : 1.0 } }, vertexShader: cortVert, fragmentShader: cortFrag,
      defines: { ...(reflejo ? { REFLEJO: 1 } : {}), ...(baja ? { BAJA: 1 } : {}) }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    }));
    const cortinas = new THREE.Mesh(cg, nuevoMat(false));
    cortinas.name = 'cortinas-aurora'; cortinas.renderOrder = 4; cortinas.frustumCulled = false;
    mesh.add(cortinas);
    if (!baja) {
      const reflejo = new THREE.Mesh(cg, nuevoMat(true));
      reflejo.name = 'reflejo-aurora'; reflejo.renderOrder = 1; reflejo.frustumCulled = false;
      mesh.add(reflejo);
    }
    // ---------- Viento solar: partículas que bajan en embudo por las líneas del campo magnético ----------
    const NP = alta ? 900 : baja ? 160 : 450;
    const rng = ctx.rng;
    const pp = new Float32Array(NP * 3), pr = new Float32Array(NP * 3);
    for (let i = 0; i < NP; i++) {
      pp.set([rng.range(0, 6.2832), v.thLluvia * rng.range(0.72, 1.18), i % 2], i * 3);
      pr.set([rng(), rng.range(0.035, 0.075), Math.pow(rng(), 3)], i * 3);
    }
    const pg = ctx.track(new THREE.BufferGeometry());
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    pg.setAttribute('aR', new THREE.BufferAttribute(pr, 3));
    pg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2.4);
    const lluvia = new THREE.Points(pg, ctx.track(new THREE.ShaderMaterial({
      uniforms: { uTime: ctx.uTime, uN: { value: new THREE.Vector3(...v.eje) }, uS: { value: new THREE.Vector3(...v.sur) }, uA: { value: col(v.luz[1]) }, uB: { value: col(v.luz[3]) }, uTam: { value: baja ? 1.5 : 1.0 } },
      vertexShader: /* glsl */`
attribute vec3 aR;uniform float uTime;uniform vec3 uN;uniform vec3 uS;uniform vec3 uA;uniform vec3 uB;uniform float uTam;varying vec3 vC;
void main(){
  vec3 a=position.z<0.5?uN:uS;
  vec3 e1=normalize(cross(vec3(0.31,0.0,0.95),a)),e2=cross(a,e1);
  float q=fract(aR.x+uTime*aR.y);
  float r=mix(2.35,1.03,1.0-pow(max(1.0-q,0.0),1.7));
  float st=min(sqrt(r)*sin(position.y),0.99),ct=sqrt(1.0-st*st);
  float ph=position.x+0.15*sin(uTime*0.2+position.x*5.0);
  vec4 mv=modelViewMatrix*vec4((a*ct+(e1*cos(ph)+e2*sin(ph))*st)*r,1.0);
  float vis=smoothstep(0.0,0.3,q)*(1.0-smoothstep(0.88,1.0,q));
  vC=mix(uB,uA,smoothstep(0.25,0.95,q))*vis*(0.22+1.0*aR.z);
  mxPunto(uTam*(1.5+2.6*aR.z)*(4.6/-mv.z),1.0,1e3);
  gl_Position=projectionMatrix*mv;
}`,
      fragmentShader: /* glsl */`
varying vec3 vC;
void main(){vec2 d=gl_PointCoord*2.0-1.0;float k=exp(-dot(d,d)*3.5)-0.03;if(k<=0.0)discard;gl_FragColor=vec4(vC*k,1.0);
#include <colorspace_fragment>
}`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    })));
    lluvia.name = 'viento-solar'; lluvia.renderOrder = 5; lluvia.frustumCulled = false;
    mesh.add(lluvia);

    // ---------- Arpas que cosechan la aurora (civilización) y el Telar de los niveles altos ----------
    const civ = v.civ || 0;
    if (civ >= 1) {
      const M = [], N = [], Q = [], I = [];
      let k = 0;
      // tubo de sección triangular o cuadrada a lo largo de una polilínea plana (z = 0)
      const tubo = (pts, r0, r1, lados = 4) => {
        const ini = k;
        pts.forEach((p, i) => {
          const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
          const r = r0 + (r1 - r0) * (i / (pts.length - 1));
          for (let j = 0; j < lados; j++) { const g = (j / lados) * Math.PI * 2, c = Math.cos(g), s = Math.sin(g); M.push(p[0] + nx * c * r, p[1] + ny * c * r, s * r); N.push(nx * c, ny * c, s); Q.push(p[1]); k++; }
        });
        for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < lados; j++) { const a = ini + i * lados + j, b = ini + i * lados + (j + 1) % lados; I.push(a, b, a + lados, b, b + lados, a + lados); }
      };
      const cuello = (t) => { const u = 1 - t; return [-0.36 * u * u + 2 * u * t * 0.0 + 0.34 * t * t, 1.0 * u * u + 2 * u * t * 1.16 + 0.60 * t * t]; };
      const pasos = baja ? 4 : 8;
      tubo([[-0.30, -0.05], [-0.33, 0.5], [-0.36, 1.0]], 0.040, 0.026);
      tubo(Array.from({ length: pasos + 1 }, (_, i) => cuello(i / pasos)), 0.030, 0.030);
      tubo([[0.34, 0.60], [0.05, 0.26], [-0.26, -0.05]], 0.030, 0.045);
      const ag = ctx.track(new THREE.BufferGeometry());
      ag.setAttribute('position', new THREE.Float32BufferAttribute(M, 3)); ag.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      ag.setAttribute('aY', new THREE.Float32BufferAttribute(Q, 1)); ag.setIndex(I);
      // cuerdas: una membrana aditiva que dibuja las cuerdas en el shader
      const cp = [], cu = [], ci = [];
      for (let i = 0; i <= pasos; i++) { const t = i / pasos, a = cuello(t), x = a[0]; const b = Math.max(-0.05, (x + 0.26) * (0.65 / 0.60) - 0.05); cp.push(x, b, 0, x, a[1], 0); cu.push(t, 0, t, 1); if (i < pasos) { const q = i * 2; ci.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
      const cgeo = ctx.track(new THREE.BufferGeometry());
      cgeo.setAttribute('position', new THREE.Float32BufferAttribute(cp, 3)); cgeo.setAttribute('uv', new THREE.Float32BufferAttribute(cu, 2)); cgeo.setIndex(ci);

      const porAnillo = [0, 5, 9, 16, 24, 32][civ];
      const total = porAnillo * v.arpas.length;
      const aMat = ctx.track(new THREE.ShaderMaterial({
        uniforms: { uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uCivCol: { value: col(v.civColor) }, uLuz: { value: col(v.luz[1]) }, uVivo: { value: civ > 1 ? 1 : 0 } },
        vertexShader: /* glsl */`
attribute float aY;varying vec3 vN;varying float vY;varying float vF;
void main(){mat4 m=modelMatrix*instanceMatrix;vN=normalize(mat3(m)*normal);vY=aY;vF=fract(instanceMatrix[3].x*37.0+instanceMatrix[3].z*91.0);gl_Position=projectionMatrix*viewMatrix*(m*vec4(position,1.0));}`,
        fragmentShader: /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform vec3 uCivCol;uniform vec3 uLuz;uniform float uVivo;varying vec3 vN;varying float vY;varying float vF;
void main(){
  float d=max(dot(normalize(vN),normalize(uLightDir)),0.0);
  vec3 c=vec3(0.34,0.21,0.13)*(d*uLightColor*0.9+0.05)+uLuz*0.05;
  c+=uCivCol*uVivo*(smoothstep(0.90,1.02,vY)*(1.3+0.4*sin(uTime*0.8+vF*6.28))+smoothstep(0.06,-0.05,vY)*0.7);
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`,
      }));
      const cMat = ctx.track(new THREE.ShaderMaterial({
        uniforms: { uTime: ctx.uTime, uA: { value: col(v.luz[1]) }, uB: { value: col(v.luz[2]) } },
        vertexShader: /* glsl */`varying vec2 vUv;varying float vF;void main(){vUv=uv;vF=fract(instanceMatrix[3].x*37.0+instanceMatrix[3].z*91.0);gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.0);}`,
        fragmentShader: /* glsl */`
uniform float uTime;uniform vec3 uA;uniform vec3 uB;varying vec2 vUv;varying float vF;
void main(){
  float x=vUv.x*8.0;float w=max(fwidth(x),1e-4);
  float cu=smoothstep(0.10+w,0.05,abs(fract(x)-0.5))*(1.0-smoothstep(0.35,0.9,w))+0.25*smoothstep(0.35,0.9,w);
  float id=floor(x);
  float pul=pow(0.5+0.5*sin(uTime*(0.7+0.35*fract(id*0.618))+id*2.1+vF*20.0),6.0);
  float sube=exp(-pow(abs((fract(uTime*0.12+fract(id*0.37)+vF)-vUv.y)*7.0),2.0));
  vec3 c=mix(uA,uB,vUv.y)*(cu*(0.55+1.1*pul+1.4*sube)+0.05);
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`,
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      }));
      const marcos = ctx.track(new THREE.InstancedMesh(ag, aMat, total));
      const cuerdas = civ > 1 ? ctx.track(new THREE.InstancedMesh(cgeo, cMat, total)) : null;
      const O = new THREE.Object3D(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), mt = new THREE.Matrix4();
      let j = 0;
      for (const A of v.arpas) {
        const e = new THREE.Vector3(...A.eje), e1 = new THREE.Vector3(0, 1, 0).cross(e), e2 = new THREE.Vector3();
        if (e1.lengthSq() < 1e-4) e1.set(1, 0, 0); e1.normalize(); e2.crossVectors(e, e1);
        for (let i = 0; i < porAnillo; i++) {
          const ph = ((i + rng.range(-0.18, 0.18)) / porAnillo) * Math.PI * 2, th = A.th + rng.range(-0.012, 0.012);
          const rad = e1.clone().multiplyScalar(Math.cos(ph)).addScaledVector(e2, Math.sin(ph));
          Y.copy(e).multiplyScalar(Math.cos(th)).addScaledVector(rad, Math.sin(th)).normalize();
          X.crossVectors(e, Y).normalize(); Z.crossVectors(X, Y);
          const esc = rng.range(0.10, 0.15) * (civ === 1 ? 0.85 : 1);
          mt.makeBasis(X, Y, Z);
          O.quaternion.setFromRotationMatrix(mt);
          if (civ === 1) { O.rotateZ(rng.range(-0.35, 0.35)); O.rotateX(rng.range(-0.3, 0.3)); }
          else if (rng.chance(0.5)) O.rotateY(Math.PI);
          O.position.copy(Y).multiplyScalar(civ === 1 ? 0.985 : 1.0); O.scale.setScalar(esc); O.updateMatrix();
          marcos.setMatrixAt(j, O.matrix); if (cuerdas) cuerdas.setMatrixAt(j, O.matrix); j++;
        }
      }
      marcos.name = 'arpas'; marcos.frustumCulled = false; mesh.add(marcos);
      if (cuerdas) { cuerdas.name = 'cuerdas'; cuerdas.frustumCulled = false; cuerdas.renderOrder = 4; mesh.add(cuerdas); }

      // El Telar: un aro sobre cada polo del que cuelgan los hilos de luz
      if (civ >= 5) {
        const tMat = ctx.track(new THREE.ShaderMaterial({
          uniforms: { uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uCivCol: { value: col(v.civColor) }, uLuz: { value: col(v.luz[1]) } },
          vertexShader: /* glsl */`varying vec3 vN;varying vec2 vUv;void main(){vUv=uv;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
          fragmentShader: /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform vec3 uCivCol;uniform vec3 uLuz;varying vec3 vN;varying vec2 vUv;
void main(){
  float d=max(dot(normalize(vN),normalize(uLightDir)),0.0);
  float s=vUv.x*48.0;float vent=step(0.55,fract(s))*step(0.3,fract(vUv.y*4.0));
  vec3 c=vec3(0.30,0.26,0.34)*(d*uLightColor*0.8+0.06)+uCivCol*vent*0.9;
  c+=uLuz*exp(-pow(abs((fract(vUv.x*3.0-uTime*0.04)-0.5)*9.0),2.0))*1.3;
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`,
        }));
        const hMat = ctx.track(new THREE.ShaderMaterial({
          uniforms: { uTime: ctx.uTime, uA: { value: col(v.luz[1]) }, uB: { value: col(v.luz[3]) } },
          vertexShader: /* glsl */`attribute float aS;varying float vY;varying float vS;void main(){vY=uv.y;vS=aS;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
          fragmentShader: /* glsl */`
uniform float uTime;uniform vec3 uA;uniform vec3 uB;varying float vY;varying float vS;
void main(){float p=exp(-pow(abs((fract(uTime*0.09+vS*7.13)-vY)*6.0),2.0));vec3 c=mix(uA,uB,vY)*(0.16+0.9*p);gl_FragColor=vec4(c,1.0);
#include <colorspace_fragment>
}`,
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        }));
        for (const e0 of [v.eje, v.sur]) {
          const g = new THREE.Group();
          g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...e0));
          const R = 0.5, yy = 1.42;
          const aro = new THREE.Mesh(ctx.track(new THREE.TorusGeometry(R, 0.012, baja ? 5 : 8, baja ? 48 : 128)), tMat);
          aro.rotation.x = Math.PI / 2; aro.position.y = yy; g.add(aro);
          const aro2 = new THREE.Mesh(ctx.track(new THREE.TorusGeometry(R * 0.55, 0.007, baja ? 4 : 6, baja ? 32 : 96)), tMat);
          aro2.rotation.x = Math.PI / 2; aro2.position.y = yy + 0.1; g.add(aro2);
          // hilos del aro al suelo y del aro grande al pequeño
          const hp = [], hu = [], hs = [], nh = baja ? 16 : 36;
          for (let i = 0; i < nh; i++) {
            const a = (i / nh) * Math.PI * 2, b = a + 0.35, thp = 0.42;
            const P0 = [Math.sin(thp) * Math.cos(b), Math.cos(thp), Math.sin(thp) * Math.sin(b)], P1 = [R * Math.cos(a), yy, R * Math.sin(a)], P2 = [R * 0.55 * Math.cos(a + 0.5), yy + 0.1, R * 0.55 * Math.sin(a + 0.5)];
            hp.push(...P0, ...P1, ...P1, ...P2); hu.push(0, 0, 0, 0.85, 0, 0.85, 0, 1); const s = i / nh; hs.push(s, s, s, s);
          }
          const hg = ctx.track(new THREE.BufferGeometry());
          hg.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); hg.setAttribute('uv', new THREE.Float32BufferAttribute(hu, 2)); hg.setAttribute('aS', new THREE.Float32BufferAttribute(hs, 1));
          const hilos = new THREE.LineSegments(hg, hMat); hilos.renderOrder = 4; g.add(hilos);
          g.name = 'telar'; mesh.add(g);
        }
      }
    }

    // cámara y sol en el espacio local del cuerpo
    mesh.onBeforeRender = (_r, _s, camera) => { mesh.worldToLocal(comunes.uCamO.value.setFromMatrixPosition(camera.matrixWorld)); };
    const q = new THREE.Quaternion();
    function update() {
      mesh.getWorldQuaternion(q).invert();
      comunes.uSolO.value.copy(ctx.lightDir).applyQuaternion(q).normalize();
    }
    return { root: mesh, mesh, update };
  },
};

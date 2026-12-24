// Mundo de tormentas eternas · equipo C (clima)
// Nubes de tinta en remolino con celdas que se iluminan por dentro y rayos de geometría que
// trepan por las cimas de las nubes, con preferencia por el terminador vespertino.
export default {
  id: 'tormentas',
  nombre: 'Mundo de tormentas eternas',
  familia: 'clima',
  zonas: ['interior', 'habitable', 'exterior'],
  peso: 12,
  descripcionCorta: 'Nubes de tinta que giran sin descanso y se encienden por dentro, relámpago a relámpago.',
  epitetos: ['Tronante', 'de los Mil Rayos', 'Tempestuoso', 'Insomne', 'del Ojo Quieto', 'Eléctrico', 'de Granizo', 'Centelleante'],
  radioKm: [4000, 15000],
  lunas: [0, 3],
  lunaPesos: { rocosa: 5, helada: 3, exotica: 2, volcanica: 1 },
  civilizacion: [40, 22, 15, 12, 7, 4],

  spec(rng, base) {
    const { col } = base;
    const VARS = {
      violeta: {
        nombre: 'Violeta eléctrico', atmos: 'densa, de nitrógeno y ozono crepitante',
        pals: [
          { n: 'índigo', c: [0x0a0820, 0x1f1748, 0x4b3c8c, 0xb7aaf0], f: 0xc4a2ff, h: 0x7b5cff, civ: 0xffc47e },
          { n: 'ciruela', c: [0x12061a, 0x341443, 0x6d3080, 0xdcaaee], f: 0xff9cf2, h: 0xb25cff, civ: 0xfff0b0 },
          { n: 'pizarra lavanda', c: [0x0c0e1e, 0x272b50, 0x5a6098, 0xc8caf2], f: 0xaec6ff, h: 0x8f8cff, civ: 0xffb36b },
        ],
      },
      verde: {
        nombre: 'Tormenta verde', atmos: 'húmeda, de nitrógeno, vapor y un toque de cloro',
        pals: [
          { n: 'jade', c: [0x04130f, 0x0f3429, 0x2f6d57, 0xaadcbe], f: 0xb4ffcc, h: 0x3fd6a0, civ: 0xffd27a },
          { n: 'oliva', c: [0x0f1206, 0x2c3416, 0x5e6d30, 0xd4dca6], f: 0xe6ff9a, h: 0xa6d65a, civ: 0xffe2a8 },
          { n: 'turquesa oscura', c: [0x031418, 0x0d3641, 0x2a6e7c, 0xa4e2e8], f: 0x9ffcff, h: 0x35c6d6, civ: 0xffc98a },
        ],
      },
      huracan: {
        nombre: 'Huracán eterno', atmos: 'espesa y salada, con vientos que no paran desde hace eras',
        pals: [
          { n: 'acero', c: [0x070b14, 0x1b2539, 0x4b6282, 0xe2ebf6], f: 0xb8d4ff, h: 0x6f9cff, civ: 0xffcf86 },
          { n: 'malva', c: [0x0f0a16, 0x2d2342, 0x685b82, 0xefe5f6], f: 0xe2b8ff, h: 0xa487ff, civ: 0xfff0c0 },
          { n: 'cobre', c: [0x120806, 0x3b1d15, 0x7f4c39, 0xf2dac8], f: 0xffd2a2, h: 0xff9a6a, civ: 0xaee8ff },
        ],
      },
      arena: {
        nombre: 'Tormenta de arena eléctrica', atmos: 'seca y polvorienta, cargada de electricidad estática',
        pals: [
          { n: 'ocre', c: [0x1a0e05, 0x4b2b11, 0x9c6532, 0xeec78e], f: 0x8fe9ff, h: 0xffb060, civ: 0xbfefff },
          { n: 'óxido', c: [0x180805, 0x4b1b0f, 0x96452c, 0xeaa886], f: 0x9fd0ff, h: 0xff7a50, civ: 0xd8f4ff },
          { n: 'rosa desierto', c: [0x170a10, 0x462131, 0x915262, 0xeab7bb], f: 0xc0f0ff, h: 0xff8fb0, civ: 0xfff3c4 },
        ],
      },
    };
    const vk = rng.weighted([['violeta', 30], ['verde', 22], ['huracan', 26], ['arena', 22]]);
    const V = VARS[vk];
    const pal = rng.pick(V.pals);
    const hurr = vk === 'huracan';

    // Ciclones (datos planos): dirección, radio angular, giro, velocidad, ojo y brazos
    const cyc = [];
    const dirAt = (lat, lon) => [Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon)];
    if (hurr) {
      const lat = rng.range(0.15, 0.55) * rng.sign();
      const s = lat > 0 ? 1 : -1;
      cyc.push({ d: dirAt(lat, rng.range(0, 6.283)), r: 2.6, tw: s * rng.range(6, 9), sp: s * rng.range(0.03, 0.05), eye: rng.range(0.11, 0.17), arms: rng.int(2, 3) });
    } else {
      const n = rng.int(2, vk === 'arena' ? 3 : 5);
      for (let i = 0; i < n; i++) {
        let lat, lon, ok = false, tries = 0;
        while (!ok && tries++ < 12) {
          lat = rng.range(0.18, 1.15) * rng.sign(); lon = rng.range(0, 6.283);
          const d = dirAt(lat, lon);
          ok = cyc.every(c => (c.d[0] * d[0] + c.d[1] * d[1] + c.d[2] * d[2]) < 0.72);
        }
        const s = (lat > 0 ? 1 : -1) * (rng.chance(0.2) ? -1 : 1);
        const big = i === 0;
        cyc.push({
          d: dirAt(lat, lon), r: big ? rng.range(0.75, 1.05) : rng.range(0.28, 0.55), tw: s * (big ? rng.range(5, 7.5) : rng.range(4, 8)), sp: s * rng.range(0.03, 0.06),
          eye: big ? rng.range(0.045, 0.075) : rng.chance(0.6) ? rng.range(0.03, 0.055) : 0, arms: big ? rng.int(2, 3) : rng.chance(0.6) ? rng.int(2, 3) : 0,
        });
      }
    }

    // remolinos menores: a veces en cadenas a lo largo de una latitud (calles de vórtices)
    const edd = [];
    const nEdd = hurr ? rng.int(3, 7) : rng.int(8, 16);
    let chainLat = rng.range(-0.9, 0.9), chainLon = rng.range(0, 6.283), chainSign = rng.sign();
    for (let i = 0; i < nEdd; i++) {
      let lat, lon;
      if (!hurr && i % 5 !== 4 && i < 12) { chainLon += rng.range(0.35, 0.6); lat = chainLat + (i % 2 ? 0.07 : -0.07); chainSign *= -1; lon = chainLon; if (i % 5 === 3) { chainLat = rng.range(-1.0, 1.0); chainLon = rng.range(0, 6.283); } }
      else { lat = rng.range(-1.2, 1.2); lon = rng.range(0, 6.283); }
      const d = dirAt(lat, lon);
      edd.push([d[0], d[1], d[2], rng.range(0.07, 0.17) * (i < 12 && !hurr ? chainSign : rng.sign())]);
    }
    const civ = rng.weighted([[0, 40], [1, 22], [2, 15], [3, 12], [4, 7], [5, 4]]);
    const radioKm = Math.round(rng.range(4000, 15000));
    const rayosMin = Math.round(rng.range(9, 90)) * 1000;
    const viento = Math.round(rng.range(hurr ? 1400 : 600, hurr ? 3200 : 2200) / 10) * 10;
    const temp = vk === 'arena' ? rng.range(25, 85) : rng.range(-55, 35);
    const fmt = (x) => String(x).replace(/\B(?=(\d{3})+(?!\d))/g, '.');

    const rocas = ['fulguritas', vk === 'arena' ? 'arcos de arenisca' : 'losas pulidas por la lluvia', 'agujas pararrayos naturales'];
    if (civ === 1) rocas.push('torres de cobre en ruinas');
    if (civ >= 2) rocas.push(civ >= 4 ? 'torres pararrayos habitadas' : 'casas con pararrayos de cobre');
    if (civ >= 3) rocas.push('granjas de relámpagos');
    const lp = pal.c;
    const superficie = vk === 'arena' ? {
      caminable: true, plataforma: null, suelo: 'arena',
      paleta: [lp[0], lp[1], lp[2], lp[3]], rugosidad: +rng.range(0.3, 0.55).toFixed(2), relieve: +rng.range(0.25, 0.6).toFixed(2),
      biomas: ['mar de dunas', 'llanura de fulguritas', rng.pick(['cañón de arenisca', 'meseta azotada', 'salar eléctrico'])],
      liquido: null,
      cielo: { dia: col(0.07, 0.45, 0.42), horizonte: pal.h, noche: 0x0a0604, estrellasDeDia: false },
      niebla: { color: lp[2], densidad: +rng.range(0.55, 0.8).toFixed(2) }, luzAmbiente: lp[1],
      emisivo: { color: pal.f, intensidad: 0.55 },
      flora: rng.chance(0.5) ? ['cactus de cobre'] : [], rocas,
      particulas: ['polvo', 'chispas'], clima: ['tormentas de arena', 'rayos secos'], sonido: ['viento que silba', 'truenos secos'],
      fauna: rng.chance(0.6) ? ['reptantes bajo la arena', 'bandadas de cometas de polvo'] : ['reptantes bajo la arena'], vida: +rng.range(0.08, 0.25).toFixed(2),
    } : {
      caminable: true, plataforma: null, suelo: hurr ? 'roca pulida por el viento' : 'basalto mojado',
      paleta: [lp[0], lp[1], lp[2], lp[3]], rugosidad: +rng.range(0.45, 0.75).toFixed(2), relieve: +rng.range(0.35, 0.75).toFixed(2),
      biomas: hurr ? ['ojo en calma', 'costa batida', 'llanura de granizo'] : ['páramo empapado', 'ríos de tormenta', rng.pick(['bosque de pararrayos', 'acantilados de pizarra', 'pantano eléctrico'])],
      liquido: { tipo: 'agua de lluvia', color: col(vk === 'verde' ? 0.45 : 0.62, 0.35, 0.18), nivel: +rng.range(0.25, 0.45).toFixed(2) },
      cielo: { dia: lp[1], horizonte: pal.h, noche: lp[0], estrellasDeDia: false },
      niebla: { color: lp[2], densidad: +rng.range(0.45, 0.7).toFixed(2) }, luzAmbiente: lp[1],
      emisivo: { color: pal.f, intensidad: 0.6 },
      flora: vk === 'verde' ? ['musgo fosforescente', 'helechos de tormenta'] : ['líquenes eléctricos', 'juncos de cobre'], rocas,
      particulas: ['lluvia', 'chispas'], clima: hurr ? ['viento huracanado', 'rayos'] : ['rayos', 'lluvia torrencial'], sonido: ['truenos lejanos', 'lluvia sobre piedra'],
      fauna: hurr ? ['voladores que planean el vendaval', 'reptantes de roca'] : ['bandadas de rayas de tormenta', 'reptantes de cobre', rng.pick(['pastadores de musgo', 'medusas de nube'])], vida: +rng.range(hurr ? 0.12 : 0.2, hurr ? 0.3 : 0.45).toFixed(2),
    };

    return {
      meta: {
        temperatura: Math.round(temp),
        gravedad: +rng.range(0.7, 1.6).toFixed(2),
        duracionDia: +rng.range(8, 40).toFixed(1),
        habitabilidad: Math.round(rng.range(3, vk === 'arena' ? 10 : 22)),
        radioKm,
        civilizacion: civ,
        atmosfera: V.atmos,
        descripcion: [
          'Un mundo que lleva tanto tiempo tronando que sus habitantes cuentan los años en relámpagos.',
          'Las nubes de {nombre} giran en remolinos del tamaño de continentes; la sonda que bajó a mirar sigue dando vueltas, feliz.',
          'Desde órbita, {nombre} parece un mar de tinta que alguien enciende y apaga para leer a escondidas.',
          'Llueve hacia abajo, hacia los lados y, los domingos, hacia arriba. Nadie ha visto el suelo de {lugar} sin paraguas.',
          'Cada pocos segundos un relámpago ilumina {lugar}, como una linterna que busca algo que se le cayó hace siglos.',
          'Sus tormentas no se disipan: se heredan. Algunas tienen nombre propio y son más viejas que la nave.',
          'El trueno tarda tanto en apagarse que se solapa con el siguiente: {nombre} suena como una orquesta afinando para siempre.',
        ],
        lugares: ['el Ojo Quieto', 'la Pared del Huracán', 'los Yunques de Plata', 'el Mar de Granizo', 'la Espiral de Medianoche', 'el Pasillo de los Truenos', 'las Torres Pararrayos'],
        leyendas: [
          'En {lugar} cae un rayo cada noche en el mismo sitio y a la misma hora; en el pueblo de al lado han empezado a ponerle la mesa.',
          'Dicen que en el centro de {lugar} hay un faro que nadie construyó, y que los relámpagos lo encienden por turnos.',
          'Una partida de cartas se juega en {lugar} desde hace mil años; el trueno marca el final de cada turno y nadie se atreve a hacer trampas.',
          'Los pilotos aseguran que, si sobrevuelas {lugar} con la radio encendida, los truenos llevan el compás de tu canción favorita.',
          'Según un manga antiquísimo hallado a bordo, aquí nació el primer dragón de tormenta. El manga no tiene final; las tormentas, tampoco.',
        ],
        civFrases: [
          'Sus habitantes viven en ciudades colgadas dentro de los ojos de los huracanes, donde siempre hace buen tiempo.',
          'Cosechan relámpagos en torres de cobre y los guardan en tarros de cristal para alumbrar las fiestas.',
          'Tienen cuarenta palabras para la lluvia y ninguna para el sol, que solo conocen por los libros ilustrados.',
          'Sus dirigibles surcan los frentes de tormenta como quien surfea olas; el campeonato anual se retransmite en toda la nave.',
        ],
        extras: {
          Variante: V.nombre,
          'Rayos por minuto': '≈ ' + fmt(rayosMin),
          'Viento máximo': fmt(viento) + ' km/h',
          [hurr ? 'Diámetro del ojo' : 'Ciclones activos']: hurr ? fmt(Math.round(cyc[0].eye * radioKm * 2 / 10) * 10) + ' km' : String(cyc.length),
        },
        superficie,
      },
      visual: {
        variante: vk, paleta: pal.n,
        c: pal.c, flash: pal.f, haze: pal.h,
        cyc, hurr, edd, eddTwist: rng.range(2.5, 5),
        scale: vk === 'arena' ? rng.range(1.5, 2.2) : rng.range(1.8, 2.6),
        warp: vk === 'arena' ? rng.range(0.9, 1.4) : rng.range(0.45, 0.85),
        streak: vk === 'arena' ? rng.range(0.7, 0.95) : hurr ? rng.range(0.45, 0.7) : rng.range(0.35, 0.65),
        zonal: vk === 'arena' ? rng.range(2.0, 3.2) : hurr ? rng.range(1.0, 1.3) : rng.range(1.2, 2.2),
        clusterDen: vk === 'arena' ? rng.range(0.15, 0.3) : rng.range(0.3, 0.55),
        cover: vk === 'arena' ? rng.range(0.0, 0.15) : rng.range(0.0, 0.22),
        bump: vk === 'arena' ? rng.range(0.0015, 0.003) : rng.range(0.002, 0.0035),
        armAmp: hurr ? rng.range(0.38, 0.5) : rng.range(0.22, 0.38),
        flashDen: rng.range(0.18, 0.32),
        flashAmt: rng.range(0.9, 1.4),
        cellK: rng.range(6.5, 10),
        bolt: rng.range(0.8, 1.2),
        offs: [rng.range(-60, 60), rng.range(-60, 60), rng.range(-60, 60)],
        atmo: { color: pal.h, strength: rng.range(0.55, 0.8), shell: rng.range(1.06, 1.1), nightGlow: 0.06 },
        rings: 0.1,
        spin: rng.range(0.025, 0.055),
        civColor: pal.civ,
      },
    };
  },

  build(v, ctx) {
    const { THREE } = ctx;
    const nivel = ctx.detail.nivel;
    const low = nivel === 'baja';
    const seg = ctx.detail.seg;
    const NB = low ? 5 : nivel === 'media' ? 10 : 14;

    const cycA = [], cycB = [];
    for (let i = 0; i < 6; i++) {
      const c = v.cyc[i];
      if (c) {
        cycA.push(new THREE.Vector4(c.d[0], c.d[1], c.d[2], c.r));
        cycB.push(new THREE.Vector4(c.tw, low ? 0 : c.sp, c.eye, c.arms));
      } else { cycA.push(new THREE.Vector4(0, 1, 0, 0.01)); cycB.push(new THREE.Vector4()); }
    }
    const edd = [];
    for (let i = 0; i < 16; i++) { const e = v.edd[i]; edd.push(e ? new THREE.Vector4(e[0], e[1], e[2], e[3]) : new THREE.Vector4(0, 1, 0, 0.01)); }
    const boltPos = [], boltI = new Float32Array(NB), boltProg = new Float32Array(NB);
    const boltQ = [];
    for (let i = 0; i < NB; i++) { boltPos.push(new THREE.Vector3(0, 1, 0)); boltQ.push(new THREE.Vector4(0, 0, 0, 1)); }

    const uniforms = {
      uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor,
      uSeed: { value: new THREE.Vector3(...v.offs) },
      uC0: { value: new THREE.Color(v.c[0]) }, uC1: { value: new THREE.Color(v.c[1]) },
      uC2: { value: new THREE.Color(v.c[2]) }, uC3: { value: new THREE.Color(v.c[3]) },
      uFlashCol: { value: new THREE.Color(v.flash) }, uHaze: { value: new THREE.Color(v.haze) },
      uCivCol: { value: new THREE.Color(v.civColor) }, uCiv: { value: v.civ || 0 },
      uCycA: { value: cycA }, uCycB: { value: cycB }, uCycN: { value: v.cyc.length }, uMode: { value: v.hurr ? 1 : 0 },
      uScale: { value: v.scale }, uWarp: { value: v.warp }, uZonal: { value: v.zonal }, uClusterDen: { value: v.clusterDen },
      uEdd: { value: edd }, uEddN: { value: low ? Math.min(6, v.edd.length) : v.edd.length }, uEddTwist: { value: v.eddTwist },
      uCover: { value: v.cover }, uBump: { value: v.bump }, uArmAmp: { value: v.armAmp }, uStreak: { value: v.streak },
      uFlashDen: { value: v.flashDen }, uFlashAmt: { value: v.flashAmt }, uCellK: { value: v.cellK },
      uBoltPos: { value: boltPos }, uBoltI: { value: boltI },
      uOct: { value: ctx.detail.oct }, uWOct: { value: low ? 2 : 3 },
    };

    const frag = /* glsl */`
#define NB ${NB}
uniform float uTime;uniform vec3 uLightDir;uniform vec3 uLightColor;
uniform vec3 uSeed;uniform vec3 uC0;uniform vec3 uC1;uniform vec3 uC2;uniform vec3 uC3;
uniform vec3 uFlashCol;uniform vec3 uHaze;uniform vec3 uCivCol;uniform float uCiv;
uniform vec4 uCycA[6];uniform vec4 uCycB[6];uniform int uCycN;uniform float uMode;
uniform float uScale;uniform float uWarp;uniform float uZonal;uniform float uClusterDen;uniform vec4 uEdd[16];uniform int uEddN;uniform float uEddTwist;
uniform float uCover;uniform float uBump;uniform float uArmAmp;uniform float uStreak;
uniform float uFlashDen;uniform float uFlashAmt;uniform float uCellK;
uniform vec3 uBoltPos[NB];uniform float uBoltI[NB];
uniform int uOct;uniform int uWOct;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
${ctx.NOISE_GLSL}
${ctx.LIGHT_GLSL}
${ctx.CITY_GLSL}
vec3 rotAx(vec3 v,vec3 k,float a){float c=cos(a),s=sin(a);return v*c+cross(k,v)*s+k*dot(k,v)*(1.0-c);}
// fbm (k = desplazamiento y escala entre octavas) o, con abs, su versión de bultos: una sola copia de snoise
float capas(vec3 p,int oct,vec4 k,bool bultos){float a=0.5,s=0.0,n=0.0;for(int i=0;i<8;i++){if(i>=oct)break;float r=snoise(p);s+=a*(bultos?abs(r):r);n+=a;p=p*k.w+k.xyz;a*=0.5;}return s/n;}
vec3 eddies(vec3 n){
  for(int i=0;i<16;i++){
    if(i>=uEddN)break;
    vec4 E=uEdd[i];
    float r=abs(E.w);
    float c=dot(n,E.xyz);
    if(c>cos(r)){
      float d=acos(clamp(c,-1.0,1.0));
      float f=1.0-d/r;
      n=rotAx(n,E.xyz,sign(E.w)*uEddTwist*f*f);
    }
  }
  return n;
}
vec2 field(vec3 p){
  p=eddies(p);
  vec3 s=vec3(p.x,p.y*uZonal,p.z)*uScale+uSeed+vec3(0.0,0.0,uTime*0.004);
  // j: 0 a 2, la deformación; 3, las masas grandes; 4, los bultos; 5, las vetas
  vec3 w=vec3(0.0),s2=s;float large=0.0,puff=0.0,streak=0.0;
  for(int j=uMxCero;j<6;j++){
    vec3 q=s*0.5;int o=uWOct;
    if(j==1)q+=vec3(5.2,1.3,2.8);else if(j==2)q+=vec3(1.7,9.2,3.3);else if(j==3){s2=s+w*uWarp;q=s2;o=min(uOct,5);}else if(j==4){q=s2*2.2+2.7;o=2;}else if(j==5){q=vec3(s2.x,s2.y*3.5,s2.z)*1.4+w*1.5;o=3;}
    float r=capas(q,o,j==4?vec4(4.3,2.1,7.9,2.11):vec4(1.7,9.2,4.1,2.03),j==4);
    if(j==0)w.x=r;else if(j==1)w.y=r;else if(j==2)w.z=r;else if(j==3)large=r;else if(j==4)puff=r;else streak=r*0.5+0.35;
  }
  return vec2(large,mix(puff,streak,uStreak));
}
float flashEnv(float lt){
  float e=smoothstep(0.0,0.07,lt)*exp(-lt*1.7);
  float fk=mix(0.55+0.45*cos(lt*14.0),1.0,smoothstep(0.4,0.9,lt));
  return e*fk;
}
// suma el resplandor de las 27 celdas vecinas: sin cortes poligonales
float flashField(vec3 p,float den,float cden,float t,float sk,float k){
  vec3 b=floor(p),f=fract(p);
  float acc=0.0;
  for(int kk=-1;kk<=1;kk++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec3 g=vec3(float(i),float(j),float(kk));
    vec3 r=g+hash33(b+g)-f;
    float d2=dot(r,r);
    float id=hash13(b+g);
    float act=step(1.0-den,fract(id*91.7+sk*0.37))*step(1.0-cden,fract(id*53.1));
    if(act>0.0&&d2<2.2){
      float per=mix(3.2,8.5,fract(id*37.3+sk));
      float lt=fract(t/per+id*7.13)*per;
      acc+=flashEnv(lt)*exp(-d2*k);
    }
  }
  return acc;
}
vec3 bumpN(vec3 pos,vec3 nrm,float h){
  vec3 dpx=dFdx(pos),dpy=dFdy(pos);
  float dhx=dFdx(h),dhy=dFdy(h);
  vec3 r1=cross(dpy,nrm),r2=cross(nrm,dpx);
  float det=dot(dpx,r1);
  vec3 g=sign(det)*(dhx*r1+dhy*r2);
  return normalize(abs(det)*nrm-g);
}
void main(){
  vec3 n=normalize(vObj);
  float eye=0.0,wall=0.0;
  vec2 dn=vec2(0.0);bool unico=uMode>0.5;
  // vuelta −1: las nubes de fondo (si no hay un ciclón que ocupe el planeta entero); las demás, un ciclón cada una
  for(int i=uMxCero-1;i<6;i++){
    bool base=i<0;if(unico?i>0:i>=uCycN)break;if(base&&unico)continue;
    float m=1.0,d=0.0,ang=0.0;vec3 q=n;vec4 A=vec4(0.0),B=vec4(0.0);
    if(!base){
      A=uCycA[i];B=uCycB[i];d=acos(clamp(dot(n,A.xyz),-1.0,1.0));
      if(!unico){m=1.0-smoothstep(A.w*0.45,A.w,d);if(m<=0.001)continue;}
      float f=max(0.0,1.0-d/A.w);ang=B.x*f*f*f+B.y*uTime;q=rotAx(n,A.xyz,ang);
    }
    vec2 val=field(q);
    if(B.w>0.5){
      vec3 e1=normalize(cross(A.xyz,abs(A.y)<0.9?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0)));
      vec3 e2=cross(A.xyz,e1);
      float phi=atan(dot(n,e2),dot(n,e1)+1e-7);
      float arm=cos(B.w*(phi+ang));
      float env=smoothstep(B.z*1.3,B.z*3.5+0.05,d)*(1.0-smoothstep(A.w*0.3,A.w*0.9,d));
      val.x+=arm*uArmAmp*env;
    }
    if(B.z>0.0){
      eye=max(eye,1.0-smoothstep(B.z*0.55,B.z*1.05,d));
      float x=(d-B.z*1.25)/(B.z*0.55);
      wall=max(wall,exp(-x*x));
    }
    dn=mix(dn,val,m);
  }
  // cumulonimbos: celdas convectivas redondas (son también las que relampaguean)
  vec3 vc=voronoi(vec3(n.x,n.y*1.3,n.z)*uCellK+uSeed);
  float cact=step(1.0-uClusterDen,fract(vc.z*53.1))*smoothstep(-0.3,0.2,dn.x+uCover);
  float cluster=cact*(1.0-smoothstep(0.05,0.45,vc.x+(0.35-dn.y)*0.4))*smoothstep(0.0,0.22,vc.y-vc.x);
  float x=dn.x+uCover;
  float hi=smoothstep(-0.12,0.38,x+cluster*0.75);
  hi=max(hi*(1.0-eye),wall*0.95);
  float lo=smoothstep(-0.7,-0.15,x)*(1.0-eye*0.9);
  float puff=clamp((dn.y-0.1)*2.0,0.0,1.0);
  puff=max(puff,cluster*0.85);
  float h=lo*0.3+hi*(0.45+0.55*puff)+wall*0.3;
  vec3 alb=mix(uC0,uC1,lo);
  alb=mix(alb,uC2,hi*(0.55+0.45*puff));
  alb=mix(alb,uC3,clamp(hi*smoothstep(0.3,1.0,puff)+wall*0.4,0.0,1.0));
  alb=mix(alb,uC0*0.55,eye*0.8);

  vec3 Nw=normalize(vWorldN);
  vec3 V=normalize(cameraPosition-vWorldPos);
  vec3 L=normalize(uLightDir);
  float mu=max(dot(Nw,V),0.0);
  vec3 N=bumpN(vWorldPos,Nw,h*uBump*smoothstep(0.05,0.3,mu));
  float ndl0=dot(Nw,L);
  float ndl=dot(N,L);
  float dayMask=smoothstep(-0.07-h*0.1,0.2,ndl0);
  float lam=clamp(ndl*0.85+0.15,0.0,1.0)*dayMask;
  vec3 col=alb*lam*uLightColor*1.35;
  float term=exp(-ndl0*ndl0/0.02);
  col+=uHaze*term*0.12*hi*uLightColor;
  col+=alb*0.012;
  float fr=pow(max(1.0-mu,0.0),3.0);
  col+=uHaze*fr*smoothstep(-0.25,0.6,ndl0)*uLightColor*0.3;
  float night=nightTerm(Nw,L);

  // relámpagos dentro de las nubes
  vec3 pc=vec3(n.x,n.y*1.3,n.z)*uCellK+uSeed;
  float fl=0.0;
  for(int k=uMxCero;k<2;k++){bool a=k==0;fl+=flashField(a?pc:n*uCellK*2.6+uSeed*2.0,a?uFlashDen*2.2:uFlashDen,a?uClusterDen:1.0,a?uTime:uTime*1.09+3.0,a?1.0:2.0,a?3.2:5.0)*(a?smoothstep(-0.3,0.2,dn.x+uCover):0.5*smoothstep(0.3,0.8,hi));}
  fl*=1.0+wall*1.5;
  float bg=0.0;
  for(int i=0;i<NB;i++){vec3 dd=n-uBoltPos[i];bg+=uBoltI[i]*exp(-dot(dd,dd)*110.0);}
  float ft=fl*uFlashAmt+bg*1.6;
  col+=uFlashCol*ft*(0.2+1.25*night)*(0.5+0.5*h);
  col+=mix(uHaze,uFlashCol,0.5)*night*h*h*0.016;

  // civilización: ciudades entre las nubes y en los ojos de los ciclones
  if(uCiv>0.5){
    // asentamientos en las zonas de calma (ojos) y en algunas regiones resguardadas
    float lv=uCiv;
    float reg=smoothstep(0.62-lv*0.05,0.82-lv*0.05,snoise(n*2.1+uSeed*0.21)*0.5+0.5);
    reg=max(reg,eye);
    vec3 vs=vec3(1.0),vt=vec3(1.0);for(int k=uMxCero;k<2;k++){vec3 y=voronoi(k==0?n*(16.0+lv*5.0)+uSeed*0.7:n*34.0+uSeed);if(k==0)vs=y;else vt=y;}
    float on=step(0.62-lv*0.08,vs.z);
    float cv=(smoothstep(0.17,0.0,vs.x)+exp(-vs.x*vs.x*14.0)*0.22)*on*reg*(0.6+0.4*fract(vs.z*13.7));
    if(lv<1.5)cv*=0.35;
    if(lv>2.5)cv+=civLights(n,lv,uSeed*0.37)*reg*0.7;
    float gap=(1.0-hi)*(1.0-0.45*lo);
    float vis=0.35+0.65*gap+eye*1.2;
    col+=uCivCol*cv*vis*night*1.6;
    if(uCiv>1.5){
      float tower=smoothstep(0.06,0.0,vt.x)*step(0.86,vt.z);
      col+=uFlashCol*tower*(0.3+1.5*fl)*(0.2+0.8*night)*(uCiv>2.5?1.0:0.6);
    }
  }
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}`;

    const geo = ctx.track(new THREE.SphereGeometry(1, seg, Math.max(16, seg / 2)));
    const mat = ctx.track(new THREE.ShaderMaterial({ vertexShader: ctx.SPHERE_VERT, fragmentShader: frag, uniforms }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'nubes-tormenta';

    // ---------- Rayos de geometría (cintas orientadas a cámara) ----------
    const rng = ctx.rng;
    const P = [], T = [], SIDE = [], BOLT = [], S = [], W = [], IDX = [];
    let vcount = 0;
    const pushStrip = (pts, ss, bi, w0, w1) => {
      const base = vcount;
      for (let j = 0; j < pts.length; j++) {
        const a = pts[Math.max(0, j - 1)], b = pts[Math.min(pts.length - 1, j + 1)];
        const t = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const w = w0 + (w1 - w0) * (j / (pts.length - 1));
        for (const sd of [-1, 1]) { P.push(...pts[j]); T.push(...t); SIDE.push(sd); BOLT.push(bi); S.push(ss[j]); W.push(w); vcount++; }
        if (j < pts.length - 1) { const k = base + j * 2; IDX.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      }
    };
    const toSphere = (u, wv, h) => { const l = Math.hypot(u, 1, wv); const r = (1.006 + h) / l; return [u * r, r, wv * r]; };
    const NP = low ? 9 : 18;
    for (let b = 0; b < NB; b++) {
      const len = rng.range(0.1, 0.26) * v.bolt;
      const hgt = rng.range(0.006, 0.022);
      // camino principal con desplazamiento a saltos
      const lat = [0];
      for (let j = 1; j < NP; j++) lat.push(lat[j - 1] + rng.range(-1, 1) * len * 0.09 + (rng.chance(0.15) ? rng.range(-1, 1) * len * 0.12 : 0));
      const drift = lat[NP - 1];
      const main = [], ms = [];
      for (let j = 0; j < NP; j++) {
        const s = j / (NP - 1);
        const u = (s - 0.5) * len;
        const wv = lat[j] - drift * s;
        main.push(toSphere(u, wv, hgt * Math.pow(Math.sin(Math.PI * s), 0.7) + rng.range(0, 0.002)));
        ms.push(s * 0.75);
      }
      pushStrip(main, ms, b, 0.012, 0.008);
      // ramas
      const nbr = low ? 1 : rng.int(2, 4);
      for (let k = 0; k < nbr; k++) {
        const j0 = rng.int(2, NP - 4);
        const s0 = j0 / (NP - 1);
        const u0 = (s0 - 0.5) * len, w0 = lat[j0] - drift * s0;
        const ang = rng.range(0.5, 1.2) * rng.sign();
        const bl = len * rng.range(0.25, 0.5);
        const nb = low ? 4 : 7;
        const pts = [], bs = [];
        let ww = 0;
        for (let j = 0; j < nb; j++) {
          const s = j / (nb - 1);
          ww += j ? rng.range(-1, 1) * bl * 0.12 : 0;
          const du = Math.cos(ang) * s * bl, dw = Math.sin(ang) * s * bl + ww;
          pts.push(toSphere(u0 + du, w0 + dw, hgt * Math.pow(Math.sin(Math.PI * s0), 0.7) * (1 - s * 0.8)));
          bs.push(s0 * 0.75 + s * 0.25);
        }
        pushStrip(pts, bs, b, 0.008, 0.004);
      }
    }
    const bg = ctx.track(new THREE.BufferGeometry());
    bg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    bg.setAttribute('aTan', new THREE.Float32BufferAttribute(T, 3));
    bg.setAttribute('aSide', new THREE.Float32BufferAttribute(SIDE, 1));
    bg.setAttribute('aBolt', new THREE.Float32BufferAttribute(BOLT, 1));
    bg.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1));
    bg.setAttribute('aW', new THREE.Float32BufferAttribute(W, 1));
    bg.setIndex(IDX);
    bg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.1);
    const boltMat = ctx.track(new THREE.ShaderMaterial({
      uniforms: { uQ: { value: boltQ }, uI: { value: boltI }, uProg: { value: boltProg }, uColor: { value: new THREE.Color(v.flash) } },
      vertexShader: /* glsl */`
#define NB ${NB}
attribute vec3 aTan;attribute float aSide;attribute float aBolt;attribute float aS;attribute float aW;
uniform vec4 uQ[NB];uniform float uI[NB];uniform float uProg[NB];
varying float vI;varying float vSide;varying float vW;
vec3 qrot(vec4 q,vec3 v){return v+2.0*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){
  int b=int(aBolt+0.5);
  vec4 q=uQ[b];
  vec3 p=qrot(q,position);
  vec3 tn=qrot(q,aTan);
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  vec3 tv=(modelViewMatrix*vec4(tn,0.0)).xyz;
  vec3 side=cross(normalize(tv+vec3(1e-6)),normalize(-mv.xyz));
  float sl=length(side);
  side=sl>1e-5?side/sl:vec3(0.0);
  mv.xyz+=side*aSide*aW;
  float on=smoothstep(aS,aS+0.04,uProg[b]);
  vI=uI[b]*on;vSide=aSide;vW=aW;
  gl_Position=projectionMatrix*mv;
}`,
      fragmentShader: /* glsl */`
uniform vec3 uColor;varying float vI;varying float vSide;varying float vW;
void main(){
  if(vI<0.002)discard;
  float x=abs(vSide);
  float core=exp(-x*x*45.0);
  float glow=exp(-x*x*3.5)*0.45;
  vec3 c=mix(uColor,vec3(1.0),core*0.75);
  float a=clamp((core+glow)*vI,0.0,1.0);
  gl_FragColor=vec4(c*(1.0+core),a);
  #include <colorspace_fragment>
}`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }));
    const bolts = new THREE.Mesh(bg, boltMat);
    bolts.name = 'rayos';
    bolts.renderOrder = 3;
    bolts.frustumCulled = false;
    mesh.add(bolts);

    // ---------- Temporización determinista de los rayos ----------
    const seedInt = Math.floor(rng() * 2147483647);
    const slots = [];
    for (let i = 0; i < NB; i++) slots.push({ per: rng.range(3.2, 7.5), off: rng.range(0, 8), cyc: -1 });
    // garantiza un rayo visible en torno a t≈2 s (el instante de la galería)
    if (slots.length) slots[0].off = slots[0].per - 1.75;
    if (slots.length > 1) slots[1].off = slots[1].per * 2 - 1.95;
    const hr = (a, b, c) => {
      let h = (Math.imul(a ^ 0x9e3779b9, 73856093) ^ Math.imul(b + 1, 19349663) ^ Math.imul(c + 7, 83492791)) >>> 0;
      return () => { h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    };
    const Y = new THREE.Vector3(0, 1, 0), tq = new THREE.Quaternion(), tq2 = new THREE.Quaternion(), tw = new THREE.Quaternion();
    const Lloc = new THREE.Vector3(), cand = new THREE.Vector3(), vel = new THREE.Vector3();
    const cycDirs = v.cyc.map(c => new THREE.Vector3(...c.d));
    const DUR = 1.3;
    function place(i, cyc) {
      const r = hr(seedInt, i, cyc);
      let best = null, bestS = -1;
      for (let k = 0; k < 8; k++) {
        if (cycDirs.length && r() < 0.55) {
          const cd = cycDirs[Math.floor(r() * cycDirs.length)];
          const spread = v.hurr ? 0.9 : 0.35;
          cand.set(cd.x + (r() * 2 - 1) * spread, cd.y + (r() * 2 - 1) * spread, cd.z + (r() * 2 - 1) * spread).normalize();
        } else {
          const u = r() * 2 - 1, a = r() * 6.2832, s = Math.sqrt(1 - u * u);
          cand.set(s * Math.cos(a), u, s * Math.sin(a));
        }
        const dl = cand.dot(Lloc);
        vel.crossVectors(Y, cand);
        const evening = vel.dot(Lloc) < 0 ? 1 : 0.45;
        const sc = Math.exp(-Math.pow((dl + 0.12) / 0.42, 2)) * evening + r() * 0.15;
        if (sc > bestS) { bestS = sc; best = cand.clone(); }
      }
      tw.setFromAxisAngle(Y, r() * 6.2832);
      tq2.setFromUnitVectors(Y, best);
      tq.copy(tq2).multiply(tw);
      boltQ[i].set(tq.x, tq.y, tq.z, tq.w);
      boltPos[i].copy(best);
    }
    function update(dt, t) {
      // luz en el espacio local del cuerpo (para preferir el atardecer)
      mesh.getWorldQuaternion(tq).invert();
      Lloc.copy(ctx.lightDir).applyQuaternion(tq).normalize();
      for (let i = 0; i < NB; i++) {
        const s = slots[i];
        const u = t + s.off;
        const cyc = Math.floor(u / s.per);
        const lt = u - cyc * s.per;
        if (cyc !== s.cyc) { s.cyc = cyc; place(i, cyc); }
        let I = 0;
        if (lt < DUR) {
          I = Math.min(1, lt / 0.05) * Math.exp(-lt * 2.1) * (0.6 + 0.4 * Math.cos(lt * 16));
          I += 0.55 * Math.exp(-Math.pow((lt - 0.42) / 0.05, 2));
        }
        boltI[i] = I * v.bolt;
        boltProg[i] = Math.min(1, lt / 0.16);
      }
    }
    update(0, 0);
    return { root: mesh, mesh, update };
  },
};

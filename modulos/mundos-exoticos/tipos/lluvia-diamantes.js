// Gigante de lluvia de diamantes · equipo C (clima)
// Gigante helado con bandas suaves, destellos de diamante que titilan y caen despacio por la
// alta atmósfera (shader + Points con estrella de cuatro puntas) y anillos de cristal centelleantes.
export default {
  id: 'lluvia-diamantes',
  nombre: 'Gigante de lluvia de diamantes',
  familia: 'clima',
  zonas: ['exterior'],
  peso: 11,
  descripcionCorta: 'Un gigante helado donde llueven diamantes que titilan al caer.',
  epitetos: ['de Diamante', 'Centelleante', 'Joyero', 'de la Lluvia Lenta', 'Facetado', 'Azul Profundo', 'de Cristal Fino'],
  radioKm: [22000, 62000],
  lunas: [3, 12],
  lunaPesos: { helada: 6, cristal: 4, rocosa: 2, oceano: 1, exotica: 1 },
  civilizacion: [55, 15, 12, 9, 5, 4],

  spec(rng, base) {
    const { col } = base;
    const VARS = {
      zafiro: {
        nombre: 'Zafiro',
        pals: [
          { n: 'zafiro', b: [0x0b1a4a, 0x1c3b8c, 0x2f63c9, 0x6fa3ef, 0xc9e2ff], h: 0x5f9cff, g: 0xdfefff, civ: 0xffd59a },
          { n: 'zafiro estrella', b: [0x101848, 0x24308a, 0x3d55c4, 0x7d97e8, 0xd7e1ff], h: 0x7a8dff, g: 0xffffff, civ: 0xffe2b0 },
          { n: 'azul cobalto', b: [0x081238, 0x123076, 0x2152b8, 0x4f8be0, 0xa9d0ff], h: 0x4f86ff, g: 0xd8f0ff, civ: 0xffc98a },
        ],
      },
      amatista: {
        nombre: 'Amatista',
        pals: [
          { n: 'amatista', b: [0x1d0b3d, 0x3f1d78, 0x6b3ab3, 0xa77de0, 0xe6d4ff], h: 0xa070ff, g: 0xf4e8ff, civ: 0xfff0c0 },
          { n: 'lila', b: [0x2a1240, 0x55307a, 0x8458ad, 0xbb94d8, 0xf0e2ff], h: 0xc08cff, g: 0xffffff, civ: 0xbff6ff },
        ],
      },
      turquesa: {
        nombre: 'Turquesa',
        pals: [
          { n: 'turquesa', b: [0x06283a, 0x0e5368, 0x1b8a9a, 0x5cc8c8, 0xc8f5ef], h: 0x5ce0e0, g: 0xeafffb, civ: 0xffd08a },
          { n: 'aguamarina', b: [0x0a2440, 0x164f78, 0x2a86ad, 0x6ec4dc, 0xd4f2ff], h: 0x66d0ff, g: 0xf0fbff, civ: 0xffe0a0 },
        ],
      },
      medianoche: {
        nombre: 'Medianoche',
        pals: [
          { n: 'medianoche', b: [0x04061a, 0x0c1438, 0x1b2a66, 0x34509a, 0x7c96dc], h: 0x4a66d8, g: 0xffffff, civ: 0xffcf8a },
          { n: 'medianoche violeta', b: [0x07041a, 0x170c38, 0x2c1a66, 0x4d3696, 0x9a82dc], h: 0x7a5cff, g: 0xfff4ff, civ: 0xa8f0ff },
        ],
      },
    };
    const vk = rng.weighted([['zafiro', 30], ['amatista', 26], ['turquesa', 24], ['medianoche', 20]]);
    const V = VARS[vk];
    const pal = rng.pick(V.pals);
    const dark = vk === 'medianoche';

    const storms = [];
    const nS = rng.weighted([[0, 2], [1, 4], [2, 3], [3, 1]]);
    for (let i = 0; i < nS; i++) {
      const lat = rng.range(-0.9, 0.9), lon = rng.range(0, 6.283);
      storms.push([Math.cos(lat) * Math.cos(lon), Math.sin(lat), Math.cos(lat) * Math.sin(lon), rng.range(0.1, 0.22) * (rng.chance(0.75) ? 1 : -1)]);
    }

    // Anillos de cristal: frecuentes, con colores de la paleta y brillo propio
    const mixHex = (a, c, t) => { const ch = (x, k) => (x >> k) & 255; let o = 0; for (const k of [16, 8, 0]) o |= Math.round(ch(a, k) + (ch(c, k) - ch(a, k)) * t) << k; return o; };
    let rings = false;
    if (rng.chance(0.68)) {
      const inner = rng.range(1.35, 1.6), outer = inner + rng.range(0.55, 1.05);
      rings = {
        inner, outer, opacity: rng.range(0.5, 0.8),
        colorA: mixHex(0xffffff, pal.h, 0.35), colorB: pal.b[3], freq: rng.range(40, 100), tilt: rng.range(-0.15, 0.15),
        g: [rng(), rng(), rng(), rng(), rng(), rng()], glow: 1,
      };
      if (rng.chance(0.25)) rings.second = { inner: outer + 0.12, outer: outer + rng.range(0.3, 0.6) };
    }

    const civ = rng.weighted([[0, 55], [1, 15], [2, 12], [3, 9], [4, 5], [5, 4]]);
    const radioKm = Math.round(rng.range(22000, 62000));
    const prof = Math.round(rng.range(5, 11)) * 1000;
    const quilates = rng.pick(['≈ 3 quilates', '≈ 40 quilates', 'del tamaño de un puño', 'como granizo', 'icebergs de diamante de varios km']);
    const fmt = (x) => String(x).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const b = pal.b;
    const rocas = ['cristales de diamante flotantes', 'icebergs de diamante'];
    if (civ === 1) rocas.push('ruinas de plataformas de cristal');
    if (civ >= 2) rocas.push(civ >= 4 ? 'torres colgantes de cristal' : 'plataformas-globo de diamante');

    return {
      meta: {
        temperatura: Math.round(rng.range(-225, -160)),
        gravedad: +rng.range(1.0, 2.6).toFixed(2),
        duracionDia: +rng.range(11, 22).toFixed(1),
        habitabilidad: Math.round(rng.range(0, 4)),
        radioKm,
        civilizacion: civ,
        atmosfera: 'de hidrógeno, helio y metano, con lluvia de diamantes a ' + fmt(prof) + ' km de profundidad',
        descripcion: [
          'En {nombre} llueven diamantes: nacen del metano a miles de kilómetros de profundidad y caen despacio, titilando, hacia un océano que nadie ha visto.',
          'Visto desde órbita, {nombre} parece un joyero entreabierto: bandas de terciopelo azul y, entre ellas, destellos que se encienden y se apagan.',
          'El ordenador de a bordo ha dejado de dar el parte de {nombre}: siempre dice lo mismo, «chubascos de diamante con intervalos de más diamante».',
          'Cada destello de su atmósfera es una piedra preciosa en caída libre. El ordenador las contó durante una semana y luego pidió vacaciones.',
          'En {lugar} los diamantes caen tan despacio que dan tiempo a pedir un deseo por cada uno. Hay quien ha pedido tantos que ya no se acuerda.',
          'Sus anillos y sus nubes centellean como si alguien hubiera volcado una caja de purpurina sobre un mapa estelar.',
          'El viento de {nombre} suena a cristal fino: millones de gemas chocando entre sí, como una lámpara de araña que no deja de afinarse.',
        ],
        lugares: ['la Banda de Terciopelo', 'el Pozo de los Quilates', 'la Mancha Oscura', 'el Velo de Metano', 'la Cascada Lenta', 'el Mirador del Joyero', 'el Mar Profundo de Carbono'],
        leyendas: [
          'Dicen que en el fondo de {lugar} hay un océano de diamante líquido donde flotan icebergs de diamante sólido. Nadie ha bajado a comprobarlo, por si acaso es verdad.',
          'Una visita perdió una ficha de un juego de mesa al asomarse a {lugar}; hoy, según la leyenda, es la gema más grande del planeta.',
          'Los viejos mapas marcan {lugar} con una nota: «aquí caen deseos». Alguien añadió debajo, a lápiz: «y algún paraguas».',
          'Hay quien asegura que una nave pirata de cuento se quedó a vivir en {lugar} para siempre, porque no supo elegir con qué diamante quedarse.',
          'Según una vieja novela de aventuras que circula por la nave, el primer joyero del universo aprendió el oficio mirando llover sobre {lugar}.',
        ],
        civFrases: [
          'Viven en ciudades-globo que navegan entre las bandas y pescan diamantes con redes de seda.',
          'Para ellos los diamantes son como la arena: los usan para pulir el suelo y para construir castillos los domingos.',
          'Su moneda no son las gemas, que caen del cielo, sino las historias: una buena historia vale una ciudad entera.',
          'Sus faroles de cristal cuelgan bajo las nubes y se ven desde órbita como collares de luz siguiendo las bandas.',
        ],
        extras: {
          Variante: V.nombre,
          'Profundidad de la lluvia': fmt(prof) + ' km',
          'Tamaño de las gemas': quilates,
          'Anillos de cristal': rings ? (rings.second ? 'dobles' : 'sí') : 'no',
        },
        superficie: {
          caminable: false,
          plataforma: 'plataforma de cristal flotando sobre las nubes de metano',
          suelo: 'cristal',
          paleta: [b[0], b[1], b[2], b[3], b[4]],
          rugosidad: +rng.range(0.15, 0.35).toFixed(2), relieve: +rng.range(0.05, 0.2).toFixed(2),
          biomas: ['mar de nubes', 'cascada de diamantes', rng.pick(['bancos de niebla azul', 'banda de terciopelo', 'remolino oscuro'])],
          liquido: null,
          cielo: { dia: b[3], horizonte: b[4], noche: b[0], estrellasDeDia: dark },
          niebla: { color: b[3], densidad: +rng.range(0.35, 0.6).toFixed(2) },
          luzAmbiente: b[2],
          emisivo: { color: pal.g, intensidad: 0.35 },
          flora: [],
          rocas,
          particulas: ['chispas de diamante', 'nieve de metano'],
          clima: ['lluvia de diamantes', 'viento helado'],
          sonido: ['tintineo de cristales', 'viento profundo'],
          fauna: rng.chance(0.6) ? ['medusas de gas', 'flotantes de seda'] : ['medusas de gas'],
          vida: +rng.range(0.06, 0.22).toFixed(2),
        },
      },
      visual: {
        variante: vk, paleta: pal.n,
        bands: b, haze: pal.h, glint: pal.g, dark,
        storms,
        bandK: rng.range(7, 15), turb: rng.range(0.04, 0.12), streak: rng.range(0.08, 0.2),
        bandPh: [rng.range(0, 6.28), rng.range(0, 6.28), rng.range(0, 6.28), rng.range(0, 6.28)],
        glitK: rng.range(48, 72), glit: dark ? rng.range(1.3, 1.8) : rng.range(0.8, 1.3),
        rain: rng.range(0.7, 1.3), rainH: rng.range(0.05, 0.1), fire: rng.range(0.25, 0.6),
        offs: [rng.range(-60, 60), rng.range(-60, 60), rng.range(-60, 60)],
        atmo: { color: pal.h, strength: rng.range(0.6, 0.85), shell: rng.range(1.05, 1.08), nightGlow: dark ? 0.12 : 0.05 },
        rings,
        spin: rng.range(0.04, 0.08),
        civColor: pal.civ,
      },
    };
  },

  build(v, ctx) {
    const { THREE } = ctx;
    const nivel = ctx.detail.nivel;
    const low = nivel === 'baja';
    const seg = ctx.detail.seg;
    const rng = ctx.rng;

    const storms = [];
    for (let i = 0; i < 3; i++) { const s = v.storms[i]; storms.push(s ? new THREE.Vector4(...s) : new THREE.Vector4(0, 1, 0, 0)); }
    const uniforms = {
      uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor,
      uP0: { value: new THREE.Color(v.bands[0]) }, uP1: { value: new THREE.Color(v.bands[1]) }, uP2: { value: new THREE.Color(v.bands[2]) },
      uP3: { value: new THREE.Color(v.bands[3]) }, uP4: { value: new THREE.Color(v.bands[4]) },
      uHaze: { value: new THREE.Color(v.haze) }, uGlint: { value: new THREE.Color(v.glint) },
      uSeed: { value: new THREE.Vector3(...v.offs) },
      uBandK: { value: v.bandK }, uTurb: { value: v.turb }, uStreak: { value: v.streak },
      uBandPh: { value: new THREE.Vector4(...v.bandPh) },
      uStorm: { value: storms }, uStormN: { value: v.storms.length },
      uGlitK: { value: v.glitK }, uGlit: { value: v.glit }, uFire: { value: v.fire },
      uCiv: { value: v.civ || 0 }, uCivCol: { value: new THREE.Color(v.civColor) },
      uOct: { value: ctx.detail.oct },
    };
    const frag = /* glsl */`
uniform float uTime;uniform vec3 uLightDir;uniform vec3 uLightColor;
uniform vec3 uP0;uniform vec3 uP1;uniform vec3 uP2;uniform vec3 uP3;uniform vec3 uP4;
uniform vec3 uHaze;uniform vec3 uGlint;uniform vec3 uSeed;
uniform float uBandK;uniform float uTurb;uniform float uStreak;uniform vec4 uBandPh;
uniform vec4 uStorm[3];uniform int uStormN;
uniform float uGlitK;uniform float uGlit;uniform float uFire;
uniform float uCiv;uniform vec3 uCivCol;uniform int uOct;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
${ctx.NOISE_GLSL}
${ctx.LIGHT_GLSL}
${ctx.CITY_GLSL}
vec3 pal(float t){
  t=clamp(t,0.0,1.0)*4.0;
  vec3 c=mix(uP0,uP1,clamp(t,0.0,1.0));
  c=mix(c,uP2,clamp(t-1.0,0.0,1.0));
  c=mix(c,uP3,clamp(t-2.0,0.0,1.0));
  return mix(c,uP4,clamp(t-3.0,0.0,1.0));
}
vec3 rotAx(vec3 v,vec3 k,float a){float c=cos(a),s=sin(a);return v*c+cross(k,v)*s+k*dot(k,v)*(1.0-c);}
void main(){
  vec3 n=normalize(vObj);
  // tormentas oscuras (giran sobre sí mismas) con nubes brillantes de compañía
  float spot=0.0,comp=0.0;
  vec3 m=n;
  for(int i=uMxCero;i<3;i++){
    if(i>=uStormN)break;
    vec4 S=uStorm[i];
    float r=abs(S.w);
    vec3 e=normalize(cross(vec3(0.0,1.0,0.0),S.xyz)+vec3(1e-4,0.0,0.0));
    vec3 no=cross(S.xyz,e);
    vec3 dd=n-S.xyz;
    vec2 lc=vec2(dot(dd,e)/r,dot(dd,no)/(r*0.6));
    float d=length(lc);
    if(d<1.6){
      float f=max(0.0,1.0-d/1.6);
      m=rotAx(m,S.xyz,f*f*3.0*sign(S.w));
      if(S.w>0.0)spot=max(spot,smoothstep(1.0,0.55,d));
      else comp=max(comp,smoothstep(1.0,0.3,d)*0.8);
      vec2 cc=lc-vec2(0.75,0.85);
      comp=max(comp,smoothstep(0.55,0.0,length(cc*vec2(0.8,1.6)))*(S.w>0.0?1.0:0.0));
    }
  }
  float lat=m.y;
  vec3 q=vec3(m.x,m.y*3.2,m.z);
  ${ctx.ruidosGLSL([['w', 'q*1.7+uSeed+vec3(0.0,0.0,uTime*0.003)', 'uOct'], ['w2', 'vec3(m.x*2.2,m.y*18.0,m.z*2.2)+uSeed*1.7', 3], ['co', 'n*9.0+uSeed*2.3', 3]])}
  float bb=lat+w*uTurb;
  float band=0.52+0.2*sin(bb*uBandK+uBandPh.x)+0.13*sin(bb*uBandK*2.13+uBandPh.y)+0.09*sin(bb*uBandK*0.47+uBandPh.z)+w2*uStreak;
  vec3 col=pal(band);
  col=mix(col,mix(uP1,uP2,0.5),smoothstep(0.78,0.97,abs(n.y))*0.55);
  col=mix(col,uP0*0.8,spot*0.85);
  float puffs=smoothstep(0.1,0.5,co*0.5+0.5);
  col=mix(col,uP4*1.05,comp*puffs);

  vec3 Nw=normalize(vWorldN);
  vec3 V=normalize(cameraPosition-vWorldPos);
  vec3 L=normalize(uLightDir);
  float ndl=dot(Nw,L);
  float mu=max(dot(Nw,V),0.0);
  float lam=max(ndl,0.0);
  float wrap=smoothstep(-0.25,0.9,ndl);
  vec3 lit=col*(lam*0.85+wrap*0.2)*uLightColor*1.15;
  // velo de metano en el limbo
  float fr=pow(max(1.0-mu,0.0),2.5);
  lit+=uHaze*fr*smoothstep(-0.3,0.6,ndl)*uLightColor*0.45;
  // brillo suave de la neblina de diamante
  vec3 H=normalize(L+V);
  float sh=pow(max(dot(Nw,H),0.0),18.0)*step(0.0,ndl);
  lit+=uGlint*sh*0.12*uLightColor;
  float night=nightTerm(Nw,L);

  // destellos de diamante: titilan y derivan despacio hacia el sur
  vec3 gp=n*uGlitK+uSeed*3.0+vec3(0.0,uTime*0.05,0.0);
  vec3 vg=voronoi(gp);
  float tw=pow(0.5+0.5*sin(uTime*(0.7+vg.z*2.0)+vg.z*80.0),8.0);
  float g=smoothstep(0.16,0.0,vg.x)*step(0.45,vg.z)*tw;
  vec3 gc=mix(uGlint,hsv2rgb(vec3(fract(vg.z*9.7),0.55,1.0)),uFire*step(0.8,fract(vg.z*5.3)));
  float spec=pow(max(dot(Nw,H),0.0),5.0);
  lit+=gc*g*uGlit*(lam*(0.5+2.0*spec)*uLightColor+0.22*night)*smoothstep(0.08,0.3,mu);
  // triboluminiscencia: la lluvia brilla tenue en la cara nocturna
  lit+=mix(uHaze,uP3,0.5)*night*(0.012+0.03*smoothstep(0.45,0.85,band));
  // ciudades-globo: collares de luz que siguen las bandas y navegan despacio con el viento
  if(uCiv>0.5){
    float k=uBandK*0.5;
    float u=(bb*k+uBandPh.w)/3.14159;
    float mI=floor(u+0.5);
    float dLat=(u-mI)*3.14159/k;
    float lineOn=step(fract(sin(mI*41.37+uSeed.x)*4375.85),0.25+uCiv*0.15);
    float latA=asin(clamp(n.y,-1.0,1.0));
    float lon=atan(n.z,n.x+1e-7);
    float spc=0.05-uCiv*0.005;
    float ls=lon*cos(latA)/spc+fract(mI*0.618)*7.0+uTime*0.03*(fract(mI*0.37)-0.5);
    float j=floor(ls+0.5);
    float dLon=(ls-j)*spc;
    float on=step(0.45-uCiv*0.06,fract(sin(j*12.9898+mI*78.233)*43758.5453));
    float dd=length(vec2(dLat,dLon));
    float cv=lineOn*on*(smoothstep(0.0065,0.0015,dd)+exp(-dd*dd/0.00025)*0.25)*(uCiv>1.5?1.5:0.45);
    if(uCiv>2.5)cv+=civLights(n,uCiv,uSeed*0.3)*lineOn*smoothstep(0.035,0.0,abs(dLat))*0.9;
    lit+=uCivCol*cv*night*1.3;
  }
  gl_FragColor=vec4(lit,1.0);
  #include <colorspace_fragment>
}`;
    const geo = ctx.track(new THREE.SphereGeometry(1, seg, Math.max(16, seg / 2)));
    const mat = ctx.track(new THREE.ShaderMaterial({ vertexShader: ctx.SPHERE_VERT, fragmentShader: frag, uniforms }));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.name = 'gigante-diamante';

    // ---------- Lluvia de diamantes (Points que caen radialmente) ----------
    const N = low ? 450 : nivel === 'media' ? 1400 : 2600;
    const dir = new Float32Array(N * 3), rnd = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) {
      const u = rng() * 2 - 1, a = rng() * Math.PI * 2, s = Math.sqrt(1 - u * u);
      dir.set([s * Math.cos(a), u, s * Math.sin(a)], i * 3);
      rnd.set([rng(), rng.range(0.015, 0.04), rng(), rng()], i * 4);
    }
    const pg = ctx.track(new THREE.BufferGeometry());
    pg.setAttribute('position', new THREE.BufferAttribute(dir, 3));
    pg.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 4));
    pg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.2);
    const SPARK_FRAG = /* glsl */`
varying float vB;varying vec3 vCol;
void main(){
  vec2 d=gl_PointCoord*2.0-1.0;
  float r2=dot(d,d);
  float core=exp(-r2*12.0);
  float sp=exp(-abs(d.x)*16.0)*exp(-abs(d.y)*2.6)+exp(-abs(d.y)*16.0)*exp(-abs(d.x)*2.6);
  float a=(core+sp*0.85)*vB;
  if(a<0.004)discard;
  gl_FragColor=vec4(vCol,clamp(a,0.0,1.0));
  #include <colorspace_fragment>
}`;
    const rainMat = ctx.track(new THREE.ShaderMaterial({
      uniforms: {
        uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor,
        uH: { value: v.rainH }, uSize: { value: low ? 1.6 : 1.25 }, uRain: { value: v.rain },
        uGlint: { value: new THREE.Color(v.glint) }, uHaze: { value: new THREE.Color(v.haze) }, uFire: { value: v.fire },
      },
      vertexShader: /* glsl */`
attribute vec4 aRnd;
uniform float uTime;uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uH;uniform float uSize;uniform float uRain;
uniform vec3 uGlint;uniform vec3 uHaze;uniform float uFire;
varying float vB;varying vec3 vCol;
vec3 hsv(float h,float s,float v){vec3 p=abs(fract(vec3(h)+vec3(0.0,2.0/3.0,1.0/3.0))*6.0-3.0);return v*mix(vec3(1.0),clamp(p-1.0,0.0,1.0),s);}
void main(){
  float ph=fract(aRnd.x+uTime*aRnd.y);
  float h=uH*(1.0-ph);
  vec3 p=position*(1.006+h);
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  float fade=smoothstep(0.0,0.12,ph)*smoothstep(1.0,0.7,ph);
  float tw=pow(0.5+0.5*sin(uTime*(1.2+aRnd.z*2.6)+aRnd.x*40.0),5.0);
  vec3 wn=normalize(mat3(modelMatrix)*position);
  float ndl=dot(wn,normalize(uLightDir));
  float lit=smoothstep(-0.12,0.35,ndl);
  vB=fade*(0.2+0.8*tw)*(lit*1.1+0.22)*uRain;
  vec3 fire=hsv(fract(aRnd.w*3.7+uTime*0.02),0.5,1.0);
  vCol=mix(uGlint,fire,uFire*step(0.72,aRnd.w))*mix(vec3(1.0),uLightColor,lit);
  vCol=mix(mix(uHaze,uGlint,0.5),vCol,lit);
  mxPunto(uSize*(0.55+pow(max(aRnd.z,0.0),3.0)*2.4)*(0.7+0.9*tw)*(22.0/-mv.z),1.0,1e3);
  gl_Position=projectionMatrix*mv;
}`,
      fragmentShader: SPARK_FRAG,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    const rain = new THREE.Points(pg, rainMat);
    rain.name = 'lluvia-diamantes';
    rain.renderOrder = 3;
    mesh.add(rain);

    // ---------- Destellos en los anillos de cristal ----------
    let fixed = null, ringMat = null;
    const R = v.rings;
    if (R && typeof R === 'object') {
      const NR = low ? 300 : nivel === 'media' ? 900 : 1700;
      const rp = new Float32Array(NR * 3), rr = new Float32Array(NR * 4);
      const oMax = R.second ? R.second.outer : R.outer;
      for (let i = 0; i < NR; i++) {
        const t = rng();
        const rad = R.second && rng.chance(0.25) ? R.second.inner + (R.second.outer - R.second.inner) * t : R.inner + (R.outer - R.inner) * t;
        const a = rng() * Math.PI * 2;
        rp.set([Math.cos(a) * rad, Math.sin(a) * rad, (rng() - 0.5) * 0.01], i * 3);
        rr.set([rng(), rad, rng(), rng()], i * 4);
      }
      const rg = ctx.track(new THREE.BufferGeometry());
      rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
      rg.setAttribute('aRnd', new THREE.BufferAttribute(rr, 4));
      rg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), oMax + 0.2);
      ringMat = ctx.track(new THREE.ShaderMaterial({
        uniforms: {
          uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor,
          uGlint: { value: new THREE.Color(v.glint) }, uHaze: { value: new THREE.Color(v.haze) }, uFire: { value: v.fire },
          uCenter: { value: new THREE.Vector3() }, uRadius: { value: 1 }, uSize: { value: low ? 1.5 : 1.1 },
        },
        vertexShader: /* glsl */`
attribute vec4 aRnd;
uniform float uTime;uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uCenter;uniform float uRadius;uniform float uSize;
uniform vec3 uGlint;uniform vec3 uHaze;uniform float uFire;
varying float vB;varying vec3 vCol;
vec3 hsv(float h,float s,float v){vec3 p=abs(fract(vec3(h)+vec3(0.0,2.0/3.0,1.0/3.0))*6.0-3.0);return v*mix(vec3(1.0),clamp(p-1.0,0.0,1.0),s);}
void main(){
  float a=uTime*0.12/pow(max(aRnd.y,0.0),1.5);
  float c=cos(a),s=sin(a);
  vec3 p=vec3(c*position.x-s*position.y,s*position.x+c*position.y,position.z);
  vec4 w=modelMatrix*vec4(p,1.0);
  vec3 L=normalize(uLightDir);
  vec3 oc=w.xyz-uCenter;
  float b=dot(oc,L);float cc=dot(oc,oc)-uRadius*uRadius;
  float shadow=(b<0.0&&b*b-cc>0.0)?1.0:0.0;
  float tw=pow(0.5+0.5*sin(uTime*(0.9+aRnd.z*2.4)+aRnd.x*50.0),7.0);
  vB=(0.15+0.85*tw)*(1.0-0.92*shadow);
  vec3 fire=hsv(fract(aRnd.w*5.1+uTime*0.03),0.5,1.0);
  vCol=mix(uGlint,fire,uFire*step(0.7,aRnd.w))*uLightColor;
  vec4 mv=viewMatrix*w;
  mxPunto(uSize*(0.5+aRnd.z)*(0.6+1.0*tw)*(22.0/-mv.z),1.0,1e3);
  gl_Position=projectionMatrix*mv;
}`,
        fragmentShader: SPARK_FRAG,
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      }));
      const sparks = new THREE.Points(rg, ringMat);
      sparks.name = 'destellos-anillo';
      sparks.rotation.x = -Math.PI / 2 + (R.tilt || 0);
      sparks.renderOrder = 4;
      fixed = new THREE.Group();
      fixed.add(sparks);
    }

    const tmpV = new THREE.Vector3(), tmpS = new THREE.Vector3();
    function update() {
      if (ringMat) {
        (ctx.group || mesh).getWorldPosition(tmpV);
        (ctx.group || mesh).getWorldScale(tmpS);
        ringMat.uniforms.uCenter.value.copy(tmpV);
        ringMat.uniforms.uRadius.value = tmpS.x;
      }
    }
    return { root: mesh, mesh, fixed, update };
  },
};

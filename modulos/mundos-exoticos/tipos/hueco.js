// Mundo hueco · equipo E (artificial / mundos imposibles)
// Un cascarón delgado con un sol pequeño en el centro. Por las aberturas (polos, ventanas, grietas o una gran
// rotura) se ve la cara interior, con tierra, mares y nubes iluminados desde dentro, y sale la luz en haces.
// Render: cascarón exterior + cascarón interior (BackSide = paisaje interior), con discard en las aberturas.
export default {
  id: 'hueco',
  nombre: 'Mundo hueco',
  familia: 'artificial',
  zonas: ['habitable', 'exterior'],
  peso: 6,
  descripcionCorta: 'Un cascarón con un sol dentro: la vida está en la cara de adentro.',
  epitetos: ['Hueco', 'del Sol Dentro', 'Farol', 'Abierto', 'de Adentro', 'Cascarón', 'Interior', 'Luminoso'],
  radioKm: [3000, 8000],
  lunas: [0, 3],
  lunaPesos: { helada: 3, rocosa: 3, cristal: 1, exotica: 1 },
  civilizacion: [16, 18, 24, 22, 12, 8],

  spec(rng, base) {
    const hsl = (c) => {
      const r = ((c >> 16) & 255) / 255, g = ((c >> 8) & 255) / 255, b = (c & 255) / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
      let h = 0, s = 0;
      if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
      return [h, s, l];
    };
    const hex = (h, s, l) => {
      h = ((h % 1) + 1) % 1; s = Math.min(1, Math.max(0, s)); l = Math.min(1, Math.max(0, l));
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
      const f = (t) => { t = ((t % 1) + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
      return (Math.round(f(h + 1 / 3) * 255) << 16) | (Math.round(f(h) * 255) << 8) | Math.round(f(h - 1 / 3) * 255);
    };
    const jit = (c, dh = 0.015, ds = 0.05, dl = 0.04) => { const [h, s, l] = hsl(c); return hex(h + rng.range(-dh, dh), s + rng.range(-ds, ds), l + rng.range(-dl, dl)); };
    const shade = (c, k, sk = 1) => { const [h, s, l] = hsl(c); return hex(h, s * sk, l * k); };

    const EXT = {
      helado: { nombre: 'helado', suelo: 'hielo', base: [0xcfe0ee, 0x8fb0cc], grieta: 0x2a4a6a, spec: 0.8, temp: [-90, -30] },
      basalto: { nombre: 'de basalto', suelo: 'basalto', base: [0x4a4644, 0x24211f], grieta: 0x120f0e, spec: 0.25, temp: [-60, 10] },
      arenisca: { nombre: 'de arenisca', suelo: 'arenisca', base: [0xc49a6a, 0x8a5e3e], grieta: 0x3a2618, spec: 0.1, temp: [-30, 30] },
      amatista: { nombre: 'de amatista', suelo: 'cristal violeta', base: [0x8a6abf, 0x3e2a66], grieta: 0x1a0f2e, spec: 0.9, temp: [-70, -10] },
    };
    const INT = {
      selva: { nombre: 'Selva interior', suelo: 'tierra húmeda', tierra: [0x6f9a46, 0x2f5e2c, 0x7a6a52, 0xd8d0b8], mar: [0x2aa0b8, 0x0d3a5e], sol: 0xfff0c8, cielo: 0xbfe0ff, civ: 0xffc870,
        biomas: ['selva cóncava', 'ríos que suben', 'mares colgantes', 'praderas del ecuador'], flora: ['árboles colosales', 'helechos gigantes', 'lianas que cuelgan hacia el sol'], fauna: ['bandadas de aves del cielo de tierra', 'pastadores gigantes'], vida: 0.75 },
      otono: { nombre: 'Otoño interior', suelo: 'hojarasca', tierra: [0xc0823e, 0x93402a, 0x6e5a48, 0xe6d6b8], mar: [0x2e7f88, 0x0c2e3e], sol: 0xffe2b0, cielo: 0xffdcb8, civ: 0xffb060,
        biomas: ['bosques rojos', 'colinas ocres', 'lagos de cobre', 'viñedos cóncavos'], flora: ['árboles de hoja roja', 'arbustos dorados', 'setas de otoño'], fauna: ['manadas de ciervos', 'voladores de alas anchas'], vida: 0.55 },
      lavanda: { nombre: 'Jardín lavanda', suelo: 'pradera lila', tierra: [0xa080d0, 0x5e3a8e, 0x8a7aa8, 0xf0e6ff], mar: [0x5f86e0, 0x1c1a5a], sol: 0xffd6f4, cielo: 0xe0c8ff, civ: 0xff9ff0,
        biomas: ['praderas lila', 'bosques violeta', 'lagos índigo', 'jardines suspendidos'], flora: ['árboles lavanda', 'flores campana', 'hierba plateada'], fauna: ['mariposas voladoras', 'medusas de aire flotantes'], vida: 0.6 },
      turquesa: { nombre: 'Mar turquesa', suelo: 'arena blanca', tierra: [0xe6dcb4, 0x6aa060, 0x3a7a4a, 0xc8c0a8], mar: [0x30d0c8, 0x0a4a7a], sol: 0xf0fbff, cielo: 0xc0f0ff, civ: 0x8ff0ff,
        biomas: ['archipiélagos cóncavos', 'playas blancas', 'arrecifes', 'lagunas'], flora: ['palmeras', 'manglares', 'coral de colores'], fauna: ['peces marinos de colores', 'aves marinas'], vida: 0.65 },
      ambar: { nombre: 'Llanuras de ámbar', suelo: 'hierba dorada', tierra: [0xd8b860, 0xa08a3a, 0x8a5a36, 0xf2e0b0], mar: [0x4ab0a0, 0x16506a], sol: 0xffd890, cielo: 0xffe6b0, civ: 0xffd38a,
        biomas: ['sabana dorada', 'mesetas', 'oasis', 'ríos lentos'], flora: ['hierba alta dorada', 'árboles parasol', 'arbustos'], fauna: ['manadas de pastadores', 'bandadas de aves'], vida: 0.5 },
    };
    const modo = rng.weighted([['Polos abiertos', 32], ['Farol de ventanas', 26], ['Cascarón agrietado', 18], ['Cáscara rota', 24]]);
    let extId = rng.weighted([['helado', 32], ['basalto', 26], ['arenisca', 20], ['amatista', 22]]);
    const t0 = base.temperatura;
    if (Number.isFinite(t0)) { if (t0 < -40 && rng.chance(0.6)) extId = 'helado'; else if (t0 > 20 && extId === 'helado') extId = 'arenisca'; }
    const intId = rng.weighted([['selva', 26], ['otono', 16], ['lavanda', 22], ['turquesa', 18], ['ambar', 18]]);
    const E = EXT[extId], I = INT[intId];

    // aberturas
    const wins = [];
    let capCos = 0.8, crackScale = 3, crackW = 0.05;
    const randDir = () => { const u = rng() * 2 - 1, a = rng() * Math.PI * 2, s = Math.sqrt(1 - u * u); return [s * Math.cos(a), u, s * Math.sin(a)]; };
    if (modo === 'Polos abiertos') capCos = Math.cos(rng.range(0.5, 0.72));
    else if (modo === 'Farol de ventanas') {
      const n = rng.int(3, 6);
      // la primera mira hacia delante (+Z local): se ve en la vista de galería
      wins.push({ d: [rng.range(-0.25, 0.25), rng.range(0.1, 0.4), 1], r: rng.range(0.36, 0.5) });
      let guard = 0;
      while (wins.length < n && guard++ < 200) {
        const d = randDir();
        const rr = rng.range(0.22, 0.42);
        if (wins.every(w => { const l = Math.hypot(...w.d); return Math.acos((w.d[0] * d[0] + w.d[1] * d[1] + w.d[2] * d[2]) / l) > w.r + rr + 0.25; })) wins.push({ d, r: rr });
      }
    } else if (modo === 'Cáscara rota') {
      wins.push({ d: [rng.range(-0.5, 0.5), rng.range(0.3, 0.8), 1], r: rng.range(0.85, 1.15) });
    } else { crackScale = rng.range(2.4, 3.6); crackW = rng.range(0.05, 0.085); }
    for (const w of wins) { const l = Math.hypot(...w.d); w.d = w.d.map(x => x / l); }

    const tierra = I.tierra.map(c => jit(c));
    const mar = I.mar.map(c => jit(c, 0.012, 0.05, 0.035));
    const sol = jit(I.sol, 0.01, 0.05, 0.02);
    const radioKm = Math.round(rng.range(3000, 8000) / 10) * 10;
    const bifronte = rng.chance(0.45);

    const visual = {
      atmo: null, rings: rng.chance(0.12) ? true : false, ringHue: hsl(E.base[0])[0], extent: 1.1, spin: 0, tilt: rng.range(-0.2, 0.2), noOrbitalCiv: false,
      civColor: jit(I.civ, 0.01, 0.05, 0.03),
      modo, modoId: { 'Polos abiertos': 0, 'Farol de ventanas': 1, 'Cascarón agrietado': 2, 'Cáscara rota': 3 }[modo],
      extId, intId,
      tiltX: modo === 'Polos abiertos' ? rng.range(0.55, 0.82) : rng.range(-0.15, 0.2),
      spinSpeed: rng.range(0.025, 0.05) * rng.sign(),
      capCos, wins, crackScale, crackW, thick: rng.range(0.03, 0.045),
      extA: jit(E.base[0]), extB: jit(E.base[1]), grieta: E.grieta, extSpec: E.spec,
      leak: modo === 'Cascarón agrietado' ? rng.range(0.7, 1.0) : rng.range(0.3, 0.7),
      tierra, mar, sol, cielo: jit(I.cielo), seaLevel: rng.range(0.44, 0.56), nubes: rng.range(0.2, 0.5),
      bifronte, sunR: rng.range(0.09, 0.14),
      seedOff: [rng.range(-40, 40), rng.range(-40, 40), rng.range(-40, 40)],
    };

    const fmt = (n) => n.toLocaleString('es-ES');
    return {
      meta: {
        radioKm, temperatura: Math.round(rng.range(E.temp[0], E.temp[1])),
        gravedad: +rng.range(0.25, 0.6).toFixed(2), duracionDia: +rng.range(16, 50).toFixed(1),
        habitabilidad: Math.round(rng.range(45, 80)),
        atmosfera: 'fuera, casi nada; dentro, aire templado que huele a lluvia y a pan recién hecho',
        descripcion: [
          '{nombre} parece por fuera una roca ' + E.nombre + ' sin gracia, pero está hueco: dentro brilla un sol pequeño y la vida entera cuelga de la cara interior.',
          'En {nombre} el horizonte sube en vez de bajar, y al mirar arriba no se ve cielo, sino mares y bosques del otro lado del mundo.',
          'Por las aberturas de {nombre} sale una luz cálida que se ve desde muy lejos, como la ventana de una casa donde siempre hay alguien despierto.',
          'Dentro de {nombre} nunca anochece del todo; los habitantes duermen con antifaz y cuentan historias sobre un lugar llamado «fuera» donde el cielo es negro.',
          'Las nubes de {nombre} flotan alrededor del sol interior como ovejas alrededor de una hoguera.',
          'Desde {lugar} se puede ver, justo encima de la cabeza, el pueblo de enfrente, y hay quien se saluda con espejos a miles de kilómetros.',
          'La gravedad de {nombre} empuja hacia fuera, hacia los pies, así que todo el mundo vive pegado al techo de su propio planeta y le parece lo más normal.',
        ],
        lugares: ['el Borde de la Abertura', 'el Mar Colgante', 'la Llanura del Sol Quieto', 'la Escalera del Cascarón', 'el Bosque Invertido', 'la Grieta de los Faroleros', 'el Mirador de Fuera'],
        leyendas: [
          'Se cuenta que en {lugar} vive un ermitaño que fue el primero en salir fuera, volvió a los diez minutos y dijo: «demasiado espacio».',
          'Los niños de {nombre} creen que las estrellas son agujeros diminutos en un cascarón mucho más grande. Nadie ha conseguido demostrarles lo contrario.',
          'Una vez al año, alguien sube a {lugar} y tapa el sol interior con un paraguas gigante para celebrar la Noche Única.',
          'Dicen que si dejas caer una moneda desde {lugar} llega al sol, y que el sol guarda todas las monedas como un dragón con muy buen carácter.',
          'En {lugar} hay una cueva que atraviesa el cascarón; sus paredes están cubiertas de partidas de tres en raya que nadie terminó.',
        ],
        civFrases: [
          'Sus astrónomos estudian el sol interior con la misma paciencia con la que otros pueblos miran la luna; tienen un nombre para cada mancha.',
          'Las ciudades del borde viven a dos luces: el sol de dentro les calienta la espalda y las estrellas de fuera les llenan los ojos.',
          'Han tendido puentes colgantes a través de las aberturas, y cruzarlos es la prueba de valor de cada generación.',
          'Su calendario no tiene noches: lo marcan las lluvias, que caen hacia arriba en el centro y hacia abajo en todas partes.',
          'Fabrican farolillos que, soltados en el centro, flotan hacia el sol y vuelven al día siguiente un poco más dorados.',
        ],
        civDescripcion: [
          'Nadie vive dentro; solo nubes, bosques y un sol que alumbra para nadie.',
          'Ruinas de escaleras y miradores en el borde de las aberturas.',
          'Aldeas en la cara interior y senderos que suben hasta el borde.',
          'Ciudades en la cara interior y faros en el borde de las aberturas.',
          'Puertos en el borde y naves que entran y salen por las aberturas.',
          'Han aprendido a encender y apagar el sol interior a voluntad.',
        ],
        extras: {
          'Variante': `${modo} · ${I.nombre}`,
          'Cascarón': `${E.nombre.replace('de ', '')}, ${fmt(Math.round(visual.thick * radioKm / 10) * 10)} km de grosor`,
          'Sol interior': bifronte ? 'de dos caras (día y noche dentro)' : 'siempre encendido',
          'Aberturas': modo === 'Polos abiertos' ? '2 polares' : modo === 'Farol de ventanas' ? `${wins.length} ventanas` : modo === 'Cáscara rota' ? '1 gran rotura' : 'grietas por todo el cascarón',
        },
        superficie: {
          caminable: true, plataforma: null, suelo: I.suelo,
          paleta: [mar[0], ...tierra],
          rugosidad: 0.45, relieve: 0.4,
          biomas: I.biomas,
          liquido: { tipo: 'agua', color: mar[0], nivel: +((visual.seaLevel - 0.3) / 0.4).toFixed(2) },
          cielo: { dia: visual.cielo, horizonte: tierra[0], noche: shade(visual.cielo, 0.15), estrellasDeDia: false },
          niebla: { color: visual.cielo, densidad: 0.3 },
          luzAmbiente: shade(sol, 0.45, 0.7),
          emisivo: null,
          flora: I.flora,
          rocas: ['rocas del cascarón', 'arcos de piedra en el borde', 'torres de los faroleros', 'columnas que sostienen los puentes'],
          particulas: intId === 'otono' ? ['hojas'] : intId === 'lavanda' ? ['pétalos', 'polen'] : ['polen', 'luciérnagas'],
          clima: ['lluvia que sube hacia el sol', 'niebla en el borde'],
          sonido: ['eco lejano del otro lado del mundo', 'viento que entra por las aberturas'],
          fauna: I.fauna, vida: I.vida,
        },
      },
      visual,
    };
  },

  build(v, ctx) {
    const { THREE } = ctx;
    const track = ctx.track;
    const D = ctx.detail;
    const nivel = D.nivel;
    const low = nivel === 'baja';
    const seg = nivel === 'alta' ? 160 : nivel === 'media' ? 96 : 48;
    const C = (h) => new THREE.Color(h);
    const civ = v.civ | 0;
    const r = ctx.rng;

    const fixed = new THREE.Group();
    fixed.name = 'hueco-marco';
    const incl = new THREE.Group();
    incl.rotation.set(v.tiltX, 0, 0);
    fixed.add(incl);
    const body = new THREE.Group();
    body.name = 'hueco';
    incl.add(body);
    const root = new THREE.Group();

    const winArr = [];
    for (let i = 0; i < 6; i++) {
      const w = v.wins[i];
      winArr.push(w ? new THREE.Vector4(w.d[0], w.d[1], w.d[2], Math.cos(w.r)) : new THREE.Vector4(0, 1, 0, 2));
    }
    const uSunDir = { value: new THREE.Vector3(1, 0, 0) };
    const HU = {
      uMode: { value: v.modoId }, uCapCos: { value: v.capCos }, uWin: { value: winArr }, uNWin: { value: v.wins.length },
      uSeedH: { value: new THREE.Vector3(...v.seedOff) }, uCrackS: { value: v.crackScale }, uCrackW: { value: v.crackW },
    };
    const LU = { uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime };
    const uSunCol = { value: C(v.sol) };
    const uCiv = { value: civ };
    const uCivColor = { value: C(v.civColor) };

    const HOLE = /* glsl */`
uniform int uMode;uniform float uCapCos;uniform vec4 uWin[6];uniform int uNWin;uniform vec3 uSeedH;uniform float uCrackS;uniform float uCrackW;
// > 0 dentro de una abertura
float holeField(vec3 n){
  ${ctx.ruidosGLSL([['e1', 'n*5.0+uSeedH', 1, '', 'uMode!=2'], ['e2', 'n*13.0+uSeedH.zxy', 1, '', 'uMode!=2'], ['rg', 'n*1.6+uSeedH.yzx', 1, '', 'uMode==2']])}
  float e=e1*0.028+e2*0.012;
  if(uMode==0){return abs(n.y)-uCapCos+e;}
  if(uMode==2){
    vec3 vv=voronoi(n*uCrackS+uSeedH);
    float reg=smoothstep(0.35,0.6,rg*0.5+0.5);
    return (uCrackW*reg-(vv.y-vv.x))*1.5;
  }
  float m=-2.0;
  for(int i=0;i<6;i++){if(i>=uNWin)break;m=max(m,dot(n,uWin[i].xyz)-uWin[i].w);}
  return m+e*(uMode==3?3.0:1.0);
}
`;
    const NOISE = ctx.NOISE_GLSL;

    /* ---------- cascarón exterior ---------- */
    const OUT_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;
uniform vec3 uExtA;uniform vec3 uExtB;uniform vec3 uGrieta;uniform float uSpec;uniform float uLeak;uniform vec3 uSunCol;uniform float uCiv;uniform vec3 uCivColor;uniform int uOct;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
${NOISE}
${HOLE}
${ctx.CITY_GLSL}
void main(){
  vec3 n=normalize(vObj);
  float f=holeField(n);
  if(f>0.0)discard;
  if(!gl_FrontFacing){gl_FragColor=vec4(uExtB*0.25,1.0);
    #include <colorspace_fragment>
    return;}
  float h=fbm(n*3.0+uSeedH,uOct)*0.5+0.5;
  vec3 c=mix(uExtB,uExtA,smoothstep(0.3,0.75,h));
  ${ctx.celdasGLSL([['vv', 'n*7.0+uSeedH.zxy'], ['v2', 'n*4.5+uSeedH.yzx']])}
  float cr=smoothstep(0.05,0.0,vv.y-vv.x);
  c=mix(c,uGrieta,cr*0.6);
  vec3 N=normalize(vWorldN);vec3 L=normalize(uLightDir);vec3 V=normalize(cameraPosition-vWorldPos);
  float ndl=max(dot(N,L),0.0);
  float sp=pow(max(dot(N,normalize(L+V)),0.0),40.0)*uSpec*(0.5+0.5*h);
  vec3 col=c*(ndl*uLightColor*1.05+0.02)+uLightColor*sp*0.35*step(0.0,dot(N,L));
  float night=1.0-smoothstep(-0.1,0.25,dot(N,L));
  // luz del sol interior que se escapa: borde de las aberturas y grietas finas
  float rim=smoothstep(-0.07,0.0,f);
  col+=uSunCol*rim*rim*(0.5+0.6*night);
  float leak=smoothstep(0.03,0.0,v2.y-v2.x)*step(0.55,fract(v2.z*7.13))*uLeak;
  col+=uSunCol*leak*(0.25+0.9*night)*(0.8+0.2*sin(uTime*0.6+v2.z*20.0));
  // ciudades del borde y del exterior
  float nearRim=smoothstep(-0.32,-0.04,f);
  float city=civLights(n,uCiv,uSeedH*0.1)*(nearRim+step(3.5,uCiv)*0.5);
  col+=uCivColor*city*night*1.3;
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}`;
    const outMat = track(new THREE.ShaderMaterial({
      vertexShader: ctx.SPHERE_VERT, fragmentShader: OUT_FRAG, side: THREE.DoubleSide,
      uniforms: {
        ...LU, ...HU, uExtA: { value: C(v.extA) }, uExtB: { value: C(v.extB) }, uGrieta: { value: C(v.grieta) }, uSpec: { value: v.extSpec },
        uLeak: { value: v.leak }, uSunCol, uCiv, uCivColor, uOct: { value: Math.min(D.oct, 5) },
      },
    }));
    const outer = new THREE.Mesh(track(new THREE.SphereGeometry(1, seg, seg / 2)), outMat);
    outer.name = 'cascaron';
    body.add(outer);

    /* ---------- cara interior (paisaje) ---------- */
    const IN_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;
uniform vec3 uL0;uniform vec3 uL1;uniform vec3 uL2;uniform vec3 uL3;uniform vec3 uS0;uniform vec3 uS1;uniform vec3 uSky;uniform vec3 uSunCol;uniform vec3 uRock;
uniform float uSea;uniform float uClouds;uniform float uCiv;uniform vec3 uCivColor;uniform float uBif;uniform vec3 uSunDir;uniform int uOct;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
${NOISE}
${HOLE}
${ctx.CITY_GLSL}
void main(){
  vec3 n=normalize(vObj);
  float f=holeField(n);
  if(f>0.0)discard;
  if(gl_FrontFacing){gl_FragColor=vec4(uRock*0.3,1.0);
    #include <colorspace_fragment>
    return;}
  vec3 p=n*2.1+uSeedH;
  vec3 w=vec3(0.0);
  ${ctx.ruidosGLSL([['w.x', 'p*0.7'], ['w.y', 'p*0.7+5.1'], ['w.z', 'p*0.7+9.3'], ['h', 'p+w*0.4', 'uOct'], ['moist', 'p*1.4+3.0'], ['cl', 'n*3.2+uSeedH.zxy+vec3(uTime*0.004,0.0,0.0)', 4]])}
  h=h*0.5+0.5;moist=moist*0.5+0.5;cl=cl*0.5+0.5;
  float land=smoothstep(uSea-0.005,uSea+0.005,h);
  float e=clamp((h-uSea)/(1.0-uSea)*2.5,0.0,1.0);
  vec3 lc=mix(mix(uL0,uL1,smoothstep(0.3,0.7,moist)),uL2,smoothstep(0.45,0.75,e));
  lc=mix(lc,uL3,smoothstep(0.82,0.96,e));
  float dep=clamp((uSea-h)*7.0,0.0,1.0);
  vec3 sc=mix(uS0,uS1,smoothstep(0.0,0.7,dep));
  vec3 base=mix(sc,lc,land);
  // ciudades de día: trama clara
  float city=civLights(n,uCiv,uSeedH*0.13)*land;
  base=mix(base,vec3(0.55,0.52,0.48),clamp(city,0.0,1.0)*0.35);
  // nubes
  float clouds=smoothstep(0.62-uClouds*0.2,0.78-uClouds*0.16,cl);
  // luz del sol interior (desde el centro): siempre arriba; si es de dos caras, gira
  float day=1.0;
  if(uBif>0.5){day=smoothstep(-0.25,0.35,dot(n,uSunDir));}
  vec3 lit=base*uSunCol*(day*1.05+0.02)+base*vec3(0.25,0.3,0.5)*0.03*(1.0-day);
  lit=mix(lit,uSunCol*(day*0.95+0.02),clouds*0.85);
  lit+=uCivColor*city*(1.0-day)*1.4*(1.0-clouds*0.7);
  // aire interior: neblina luminosa
  lit=mix(lit,uSky*uSunCol*(0.35+0.65*day),0.22);
  gl_FragColor=vec4(lit,1.0);
  #include <colorspace_fragment>
}`;
    const inMat = track(new THREE.ShaderMaterial({
      vertexShader: ctx.SPHERE_VERT, fragmentShader: IN_FRAG, side: THREE.DoubleSide,
      uniforms: {
        ...LU, ...HU,
        uL0: { value: C(v.tierra[0]) }, uL1: { value: C(v.tierra[1]) }, uL2: { value: C(v.tierra[2]) }, uL3: { value: C(v.tierra[3]) },
        uS0: { value: C(v.mar[0]) }, uS1: { value: C(v.mar[1]) }, uSky: { value: C(v.cielo) }, uSunCol, uRock: { value: C(v.extB) },
        uSea: { value: v.seaLevel }, uClouds: { value: v.nubes }, uCiv, uCivColor, uBif: { value: v.bifronte ? 1 : 0 }, uSunDir, uOct: { value: D.oct },
      },
    }));
    const inner = new THREE.Mesh(track(new THREE.SphereGeometry(1 - v.thick, seg, seg / 2)), inMat);
    inner.name = 'cara-interior';
    body.add(inner);

    /* ---------- sol interior ---------- */
    const SUN_FRAG = /* glsl */`
uniform vec3 uSunCol;uniform float uTime;uniform float uBif;uniform vec3 uSunDir;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
${NOISE}
void main(){
  vec3 n=normalize(vObj);
  vec3 V=normalize(cameraPosition-vWorldPos);
  float mu=max(dot(normalize(vWorldN),V),0.0);
  float g=fbm(n*6.0+vec3(0.0,uTime*0.05,0.0),3)*0.5+0.5;
  vec3 c=uSunCol*(0.75+0.45*g)*(0.6+0.4*pow(max(mu,0.0),0.5));
  c=mix(c,vec3(1.0),0.4*pow(max(mu,0.0),1.5));
  if(uBif>0.5){c*=0.25+0.75*smoothstep(-0.2,0.2,dot(n,uSunDir));}
  gl_FragColor=vec4(c*1.2,1.0);
  #include <colorspace_fragment>
}`;
    const sunMesh = new THREE.Mesh(track(new THREE.SphereGeometry(v.sunR, low ? 16 : 32, low ? 12 : 24)), track(new THREE.ShaderMaterial({
      vertexShader: ctx.SPHERE_VERT, fragmentShader: SUN_FRAG, uniforms: { uTime: ctx.uTime, uSunCol, uBif: { value: v.bifronte ? 1 : 0 }, uSunDir },
    })));
    sunMesh.name = 'sol-interior';
    body.add(sunMesh);
    const HALO_VERT = /* glsl */`
uniform float uSize;varying vec2 vUv;
void main(){
  vUv=position.xy;
  float sc=length(modelMatrix[0].xyz);
  vec4 mv=modelViewMatrix*vec4(0.0,0.0,0.0,1.0);
  mv.xy+=position.xy*uSize*sc;
  gl_Position=projectionMatrix*mv;
}`;
    const HALO_FRAG = /* glsl */`
uniform vec3 uColor;uniform float uStrength;uniform float uCore;varying vec2 vUv;
void main(){
  float d=length(vUv);if(d>1.0)discard;
  float g=pow(max(1.0-d,0.0),2.4)*0.5+exp(-d*d/(uCore*uCore))*0.8;
  gl_FragColor=vec4(uColor*g*uStrength,1.0);
  #include <colorspace_fragment>
}`;
    const halo = new THREE.Mesh(track(new THREE.PlaneGeometry(2, 2)), track(new THREE.ShaderMaterial({
      vertexShader: HALO_VERT, fragmentShader: HALO_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uColor: uSunCol, uSize: { value: 0.6 }, uStrength: { value: 0.8 }, uCore: { value: v.sunR / 0.6 * 1.5 } },
    })));
    halo.name = 'halo-sol';
    halo.frustumCulled = false;
    halo.renderOrder = 3;
    body.add(halo);

    /* ---------- haces de luz que salen por las aberturas ---------- */
    const BEAM_VERT = /* glsl */`
varying float vV;varying vec3 vWN;varying vec3 vWP;varying float vAng;
void main(){
  vV=uv.y;vAng=uv.x*6.2831853;
  vWN=normalize(mat3(modelMatrix)*normal);
  vec4 w=modelMatrix*vec4(position,1.0);vWP=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
    const BEAM_FRAG = /* glsl */`
uniform vec3 uColor;uniform float uStrength;uniform float uTime;
varying float vV;varying vec3 vWN;varying vec3 vWP;varying float vAng;
void main(){
  vec3 V=normalize(cameraPosition-vWP);
  float facing=pow(abs(dot(normalize(vWN),V)),1.4);
  float rays=0.7+0.3*sin(vAng*7.0+uTime*0.15)*sin(vAng*13.0-uTime*0.1);
  float a=pow(max(1.0-vV,0.0),1.8)*facing*rays*smoothstep(0.0,0.06,vV);
  gl_FragColor=vec4(uColor*a*uStrength,1.0);
  #include <colorspace_fragment>
}`;
    const beams = [];
    {
      const list = [];
      if (v.modoId === 0) { const s = Math.sqrt(1 - v.capCos * v.capCos); list.push({ d: [0, 1, 0], c: v.capCos, s }, { d: [0, -1, 0], c: v.capCos, s }); }
      else if (v.modoId === 1 || v.modoId === 3) for (const w of v.wins) list.push({ d: w.d, c: Math.cos(w.r), s: Math.sin(w.r) });
      const bMat = track(new THREE.ShaderMaterial({
        vertexShader: BEAM_VERT, fragmentShader: BEAM_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        uniforms: { uColor: uSunCol, uStrength: { value: v.modoId === 3 ? 0.35 : 0.5 }, uTime: ctx.uTime },
      }));
      for (const b of list) {
        const len = v.modoId === 3 ? 0.7 : 0.55 + b.s * 0.9;
        const g = track(new THREE.CylinderGeometry(b.s * 1.55 + 0.05, b.s * 0.98, len, low ? 24 : 48, 1, true));
        g.translate(0, b.c + len / 2, 0);
        const m = new THREE.Mesh(g, bMat);
        m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...b.d));
        m.name = 'haz';
        m.renderOrder = 4;
        body.add(m);
        beams.push(m);
      }
    }

    /* ---------- fragmentos del cascarón (cáscara rota) ---------- */
    let shards = null;
    const shardData = [];
    if (v.modoId === 3) {
      const n = low ? 10 : 22;
      const sg = track(new THREE.IcosahedronGeometry(1, 0));
      const SH_VERT = /* glsl */`
varying vec3 vWN;varying vec3 vWP;
void main(){
  vec4 lp=vec4(position,1.0);vec3 nn=normal;
  #ifdef USE_INSTANCING
  lp=instanceMatrix*lp;nn=mat3(instanceMatrix)*nn;
  #endif
  vec4 wp=modelMatrix*lp;vWP=wp.xyz;vWN=normalize(mat3(modelMatrix)*nn);
  gl_Position=projectionMatrix*viewMatrix*wp;
}`;
      const SH_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uCol;uniform vec3 uSunCol;
varying vec3 vWN;varying vec3 vWP;
void main(){
  vec3 N=normalize(vWN);vec3 L=normalize(uLightDir);
  vec3 col=uCol*(max(dot(N,L),0.0)*uLightColor+0.03)+uSunCol*0.04;
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}`;
      shards = track(new THREE.InstancedMesh(sg, track(new THREE.ShaderMaterial({ vertexShader: SH_VERT, fragmentShader: SH_FRAG, uniforms: { ...LU, uCol: { value: C(v.extA) }, uSunCol } })), n));
      const w = v.wins[0];
      const ax = new THREE.Vector3(...w.d);
      const tmpV = new THREE.Vector3();
      for (let i = 0; i < n; i++) {
        tmpV.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1).normalize();
        const dir = ax.clone().multiplyScalar(Math.cos(w.r * 0.7)).add(tmpV.sub(ax.clone().multiplyScalar(tmpV.dot(ax))).normalize().multiplyScalar(Math.sin(w.r * 0.7) * r.range(0.4, 1.0))).normalize();
        shardData.push({ dir, dist: r.range(1.08, 1.5), s: r.range(0.025, 0.06), rot: [r() * 6, r() * 6, r() * 6], spd: r.range(0.05, 0.2) });
      }
      shards.name = 'fragmentos';
      body.add(shards);
    }
    const dmy = new THREE.Object3D();
    const placeShards = (t) => {
      if (!shards) return;
      shardData.forEach((s, i) => {
        const d = s.dist + 0.03 * Math.sin(t * 0.2 + i);
        dmy.position.copy(s.dir).multiplyScalar(d);
        dmy.rotation.set(s.rot[0] + t * s.spd, s.rot[1] + t * s.spd * 0.7, s.rot[2]);
        dmy.scale.set(s.s, s.s * 0.35, s.s * 0.8);
        dmy.updateMatrix();
        shards.setMatrixAt(i, dmy.matrix);
      });
      shards.instanceMatrix.needsUpdate = true;
    };

    body.rotation.y = v.modoId === 1 || v.modoId === 3 ? r.range(-0.3, 0.3) : r() * Math.PI * 2;
    let t = 0;
    const update = (dt) => {
      t += dt;
      body.rotation.y += v.spinSpeed * dt * (v.modoId === 1 || v.modoId === 3 ? 0.35 : 1);
      if (v.bifronte) { const a = t * 0.05; uSunDir.value.set(Math.cos(a), 0.25, Math.sin(a)).normalize(); }
      placeShards(t);
    };
    update(0);
    return { root, mesh: outer, fixed, update };
  },
};

// Mundo disco · equipo E (artificial / mundos imposibles)
// Un mundo plano: cara superior con continentes, mar y nubes en disposición radial (corona, diana o espiral),
// borde por el que el mar cae en cascadas que se deshacen en niebla, y cara inferior rocosa de la que cuelgan
// raíces, cristales, carámbanos o goterones de magma. A veces lo rodea una pequeña luna-farol.
export default {
  id: 'disco',
  nombre: 'Mundo disco',
  familia: 'artificial',
  zonas: ['habitable'],
  peso: 6,
  descripcionCorta: 'Un mundo plano cuyos mares se despiden por el borde en cascadas de niebla.',
  epitetos: ['del Borde', 'Plano', 'de las Cascadas', 'Redondo', 'Colgante', 'Sin Esquinas', 'de la Niebla', 'Llano'],
  radioKm: [3000, 9000],
  lunas: [0, 2],
  lunaPesos: { rocosa: 3, helada: 2, cristal: 2, exotica: 1 },
  civilizacion: [14, 16, 24, 24, 13, 9],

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

    const BIOMAS = {
      esmeralda: {
        nombre: 'Esmeralda', suelo: 'hierba y roca', temp: [10, 24], hab: [70, 92],
        tierra: [0x86ad58, 0x3c7034, 0x7c705e, 0xf4f4f2], mar: [0x2f9cc0, 0x0c3466], espuma: 0xeaf6ff, caida: 0xdcefff, niebla: 0xeef6ff,
        roca: [0x4f453d, 0x8a7a68], cuelga: 'raices', punta: 0x7ff0ff, vetas: 0x6fe8ff, vetasK: 0.25, emisMar: 0, costa: 0, civ: 0xffc870, cielo: 0x9ccfff,
        liquido: 'agua', caidaTipo: 'agua',
        biomas: ['valles radiales', 'bosque templado', 'costa exterior', 'cumbres nevadas del Eje'],
        flora: ['árboles de copa redonda', 'praderas de flores', 'helechos de la costa'], fauna: ['bandadas de aves del borde', 'manadas de pastadores'], vida: 0.55,
        particulas: ['gotas de la niebla de las cascadas', 'polen'], clima: ['niebla del borde', 'brisa radial'],
      },
      dorado: {
        nombre: 'Mar de arena', suelo: 'arena dorada', temp: [28, 46], hab: [35, 60],
        tierra: [0xc9a868, 0x8f8a44, 0xa0603a, 0xf2e2c4], mar: [0xe7cf96, 0xb8925a], espuma: 0xfff1cf, caida: 0xf0d090, niebla: 0xf6dca8,
        roca: [0x6a4a34, 0xb08058], cuelga: 'estalactitas', punta: 0xffd27a, vetas: 0xffc46a, vetasK: 0.3, emisMar: 0, costa: 0, civ: 0xffd38a, cielo: 0xffd9a8,
        liquido: 'arena fluida', caidaTipo: 'arena',
        biomas: ['mar de dunas', 'sabana', 'mesetas rojas', 'oasis'],
        flora: ['cactus columnares', 'palmeras de oasis', 'arbustos secos'], fauna: ['reptiles de duna', 'escarabajos reptantes'], vida: 0.3,
        particulas: ['arena fina', 'polvo dorado'], clima: ['calima', 'viento del borde'],
      },
      glaciar: {
        nombre: 'Glaciar', suelo: 'hielo y nieve', temp: [-38, -8], hab: [20, 45],
        tierra: [0xdfe9f2, 0xa9c4dc, 0x6f7f90, 0xffffff], mar: [0xa8d8ee, 0x4f8fc0], espuma: 0xffffff, caida: 0xe6f6ff, niebla: 0xf2fbff,
        roca: [0x4a5260, 0x8a96a8], cuelga: 'carambanos', punta: 0xbff4ff, vetas: 0x8ff0ff, vetasK: 0.3, emisMar: 0, costa: 0, civ: 0x9fe8ff, cielo: 0xcfe8ff,
        liquido: 'agua helada', caidaTipo: 'hielo',
        biomas: ['campos de hielo', 'glaciares radiales', 'mar helado', 'cascadas congeladas'],
        flora: ['coníferas enanas', 'líquenes azules'], fauna: ['manadas de pastadores lanudos', 'aves blancas voladoras'], vida: 0.25,
        particulas: ['nieve', 'escarcha'], clima: ['ventisca', 'auroras del borde'],
      },
      lavanda: {
        nombre: 'Lavanda', suelo: 'pradera lila', temp: [12, 26], hab: [62, 88],
        tierra: [0xa58ad6, 0x5e3d94, 0x8a7ca8, 0xf6eeff], mar: [0x7f8ee6, 0x1f1858], espuma: 0xffe6fa, caida: 0xffd8f6, niebla: 0xf5dcff,
        roca: [0x3a2c4a, 0x6e5a86], cuelga: 'cristales', punta: 0xd08cff, vetas: 0xff7ae6, vetasK: 0.6, emisMar: 0, costa: 1, civ: 0xff9ff0, cielo: 0xd9bcff,
        liquido: 'agua rosada', caidaTipo: 'agua',
        biomas: ['praderas lila', 'bosques violeta', 'playas luminosas', 'colinas de amatista'],
        flora: ['árboles lavanda', 'flores campana', 'cristales de amatista'], fauna: ['mariposas nocturnas voladoras', 'medusas de costa'], vida: 0.5,
        particulas: ['pétalos', 'luciérnagas'], clima: ['niebla rosada', 'brisa radial'],
      },
      brasa: {
        nombre: 'Brasa', suelo: 'basalto y ceniza', temp: [60, 140], hab: [3, 15],
        tierra: [0x2a2426, 0x3d302c, 0x5a4a44, 0x8a7a70], mar: [0xff8a2a, 0xc0301a], espuma: 0xffd070, caida: 0xff7a20, niebla: 0xff9a50,
        roca: [0x1e1a1c, 0x4a3a36], cuelga: 'goterones', punta: 0xff7a20, vetas: 0xff6a1a, vetasK: 0.9, emisMar: 1, costa: 0, civ: 0xffb070, cielo: 0x7a4a3a,
        liquido: 'lava', caidaTipo: 'lava',
        biomas: ['campos de basalto', 'ríos de lava', 'volcán del Eje', 'llanuras de ceniza'],
        flora: ['líquenes de ceniza'], fauna: ['salamandras reptantes'], vida: 0.08,
        particulas: ['brasas', 'ceniza'], clima: ['tormenta de ceniza', 'calima'],
      },
    };
    let bid = rng.weighted([['esmeralda', 27], ['lavanda', 22], ['dorado', 18], ['glaciar', 15], ['brasa', 18]]);
    const t0 = base.temperatura;
    if (Number.isFinite(t0)) { if (t0 < -25 && rng.chance(0.7)) bid = 'glaciar'; else if (t0 > 70 && rng.chance(0.7)) bid = 'brasa'; }
    const B = BIOMAS[bid];
    const layout = rng.weighted([['Corona', 40], ['Diana', 28], ['Espiral', 32]]);
    const Rd = rng.range(1.18, 1.3);
    const rimH = rng.range(0.05, 0.085);
    const depth = rng.range(1.1, 1.45);
    const farol = rng.chance(0.65);
    const fallLen = rng.range(0.18, 0.32);
    const tierra = B.tierra.map(c => jit(c));
    const mar = B.mar.map(c => jit(c, 0.012, 0.05, 0.035));
    const nombreFarol = base.makeWord(2, 2);
    const diam = Math.round(rng.range(6000, 18000) / 100) * 100;
    const farolCol = bid === 'glaciar' ? 0xbfe6ff : bid === 'lavanda' ? 0xffc8f0 : bid === 'brasa' ? 0xffe0a0 : 0xffd890;

    const visual = {
      atmo: null, rings: false, extent: 1.6, spin: 0, tilt: rng.range(-0.18, 0.18), noOrbitalCiv: true,
      civColor: jit(B.civ, 0.01, 0.05, 0.03), bioma: bid, layout,
      tiltX: rng.range(0.1, 0.24), az: rng.range(0, Math.PI * 2),
      Rd, rimH, depth, fallLen,
      layoutId: layout === 'Corona' ? 0 : layout === 'Diana' ? 1 : 2,
      k: layout === 'Corona' ? rng.int(3, 7) : layout === 'Diana' ? rng.range(2.2, 3.4) : rng.int(2, 4),
      twist: rng.range(0.6, 1.4) * rng.sign(),
      sea: rng.range(-0.06, 0.06) + (bid === 'dorado' ? 0.04 : bid === 'brasa' ? -0.1 : 0),
      amp: rng.range(0.035, 0.06), peak: rng.range(0.1, 0.19), peakW: rng.range(0.1, 0.16),
      rivers: bid === 'brasa' ? 0.6 : bid === 'dorado' ? 0.25 : 1,
      tierra, mar, espuma: B.espuma, caida: jit(B.caida, 0.01, 0.04, 0.02), niebla: B.niebla,
      roca: B.roca.map(c => jit(c, 0.01, 0.04, 0.03)), cuelga: B.cuelga, punta: B.punta, vetas: B.vetas, vetasK: B.vetasK,
      emisMar: B.emisMar, costa: B.costa, caidaTipo: B.caidaTipo,
      nubes: bid === 'brasa' ? rng.range(0.1, 0.3) : bid === 'dorado' ? rng.range(0.0, 0.18) : rng.range(0.15, 0.42),
      nubeCol: bid === 'brasa' ? 0x6a5a58 : 0xffffff, nubeTwist: rng.range(0.25, 0.7) * rng.sign(),
      shapeA: rng.range(0.9, 1.7), shapeB: rng.range(0.85, 1.25), spike: rng.range(0.25, 0.45),
      farol, farolR: rng.range(1.48, 1.66), farolIncl: rng.range(0.2, 0.55) * rng.sign(), farolCol, farolSpeed: rng.range(0.05, 0.09),
      spinSpeed: rng.range(0.015, 0.035) * rng.sign(),
      seedOff: [rng.range(-30, 30), rng.range(-30, 30), rng.range(-30, 30)],
    };

    const fmt = (n) => n.toLocaleString('es-ES');
    const cuelgaTxt = { raices: 'raíces', estalactitas: 'estalactitas', carambanos: 'carámbanos', cristales: 'cristales', goterones: 'goterones de magma' }[B.cuelga];
    return {
      meta: {
        radioKm: Math.round(diam / 2), temperatura: Math.round(rng.range(B.temp[0], B.temp[1])),
        gravedad: +rng.range(0.6, 1.05).toFixed(2), duracionDia: +rng.range(18, 40).toFixed(1),
        habitabilidad: Math.round(rng.range(B.hab[0], B.hab[1])),
        atmosfera: bid === 'brasa' ? 'densa, con ceniza y olor a hierro' : bid === 'glaciar' ? 'fría y limpia, pegada al suelo como una manta' : 'fina pero respirable; se escapa un poco por el borde',
        descripcion: [
          '{nombre} es plano como una mesa de juego bien nivelada: si caminas en línea recta acabas asomándote al borde, donde el mar se despide en cascadas que no llegan a tocar nada.',
          'En {nombre} el mar no termina en una orilla, termina en un borde. El agua cae durante kilómetros y se deshace en una niebla que brilla al atardecer como un velo.',
          'Visto de canto, {nombre} parece una moneda que alguien lanzó al aire y se olvidó de recoger; por debajo le cuelgan ' + cuelgaTxt + ' como flecos de una alfombra antigua.',
          'Los niños de {nombre} aprenden pronto la regla de oro: no se juega a la pelota cerca del borde.',
          'Todos los ríos de {nombre} corren hacia fuera, desde la montaña del Eje hasta las cascadas, como radios de una rueda que gira muy despacio.',
          'Desde {lugar} se ve la curva del borde y, debajo, un vacío lleno de estrellas; los poetas locales escriben sentados con los pies colgando.',
          'Nadie sabe bien qué hay debajo de {nombre}. Los que bajaron por las ' + (B.cuelga === 'raices' ? 'raíces' : 'grietas') + ' volvieron con frío, con hambre y con una sonrisa que no supieron explicar.',
        ],
        lugares: ['el Borde de las Cascadas', 'la Montaña del Eje', 'el Mar Circular', 'el Mirador de los Pies Colgando', 'las Raíces de Abajo', 'la Bahía del Último Faro', 'la Costa Exterior'],
        leyendas: [
          'Dicen que en {lugar} empieza una escalera tallada en la roca que baja por el canto del mundo y sube por el otro lado, si tienes paciencia.',
          'Una vez cada siglo, la luna-farol se detiene sobre {lugar} y todos los relojes del disco se ponen de acuerdo.',
          'Los pescadores de {lugar} juran que a veces vuelven peces de abajo: pequeños, plateados y con cara de haber visto mucho mundo.',
          'Alguien lanzó una botella con un mensaje desde {lugar}; volvió tres años después, con respuesta.',
          'En {lugar} hay un faro sin luz cuyo guardián vigila el borde para que nadie se caiga mientras lee.',
        ],
        civFrases: [
          'Sus mapas son redondos y sin norte ni sur: solo existen «hacia el centro» y «hacia el borde».',
          'En la costa exterior viven los guardafaros, que encienden luces para avisar a los barcos de que el mundo se acaba justo ahí.',
          'Organizan regatas a favor de la corriente; gana quien frena más cerca del borde sin caerse.',
          'Han construido norias gigantes en las cascadas: el mundo entero funciona con la energía de su propio mar despidiéndose.',
          'Todos sus juegos de mesa son redondos, y discuten durante horas sobre quién empieza.',
        ],
        civDescripcion: [
          'Nadie vive en el disco; solo el agua, que no deja de irse.',
          'Faros apagados en el borde y ruinas de molinos de cascada.',
          'Aldeas en los valles radiales y faros de leña en la costa exterior.',
          'Ciudades a lo largo de los ríos que bajan del Eje y norias en cada cascada.',
          'Puertos aéreos en el borde y naves que entran y salen por debajo del disco.',
          'Han domesticado la luna-farol y la mueven para alumbrar cosechas y verbenas.',
        ],
        extras: {
          'Variante': `${layout} · ${B.nombre}`,
          'Diámetro': `${fmt(diam)} km`,
          'Caída del borde': `${fmt(Math.round(fallLen * diam * 0.35 / 10) * 10)} km`,
          'Luna-farol': farol ? `Farol de ${nombreFarol}` : 'apagada hace siglos',
        },
        superficie: {
          caminable: true, plataforma: null, suelo: B.suelo,
          paleta: [mar[0], ...tierra],
          rugosidad: bid === 'brasa' ? 0.7 : bid === 'glaciar' ? 0.35 : 0.45,
          relieve: +(0.3 + visual.peak * 1.5).toFixed(2),
          biomas: B.biomas,
          liquido: { tipo: B.liquido, color: mar[0], nivel: +Math.min(0.8, Math.max(0.15, 0.4 - visual.sea * 2)).toFixed(2) },
          cielo: { dia: B.cielo, horizonte: shade(B.niebla, 0.95), noche: bid === 'brasa' ? 0x1a0a08 : 0x0a0b1c, estrellasDeDia: bid === 'glaciar' },
          niebla: { color: B.niebla, densidad: bid === 'brasa' ? 0.45 : 0.25 },
          luzAmbiente: shade(B.cielo, 0.4, 0.6),
          emisivo: bid === 'brasa' ? { color: B.mar[0], intensidad: 0.9 } : bid === 'lavanda' ? { color: B.vetas, intensidad: 0.4 } : null,
          flora: B.flora,
          rocas: ['rocas del borde', 'agujas de ' + (B.cuelga === 'cristales' ? 'cristal' : 'piedra') + ' que cuelgan por debajo', 'faros de la costa exterior', 'arcos de roca junto a las cascadas'],
          particulas: B.particulas,
          clima: B.clima,
          sonido: ['rumor constante de las cascadas', 'viento que silba en el borde'],
          fauna: B.fauna, vida: B.vida,
        },
      },
      visual,
    };
  },

  *build(v, ctx) { // los yield reparten la construcción en trozos cortos (generatePlanetPorPasos)
    const { THREE } = ctx;
    const track = ctx.track;
    const D = ctx.detail;
    const nivel = D.nivel;
    const low = nivel === 'baja';
    const NS = nivel === 'alta' ? 256 : nivel === 'media' ? 160 : 96;
    const NR = nivel === 'alta' ? 80 : nivel === 'media' ? 48 : 22;
    const C = (h) => new THREE.Color(h);
    const civ = v.civ | 0;
    const r = ctx.rng;

    const fixed = new THREE.Group();
    fixed.name = 'disco-marco';
    const incl = new THREE.Group();
    incl.rotation.set(v.tiltX, v.az, 0);
    incl.position.y = 0.32;
    fixed.add(incl);
    const disk = new THREE.Group();
    disk.name = 'disco';
    incl.add(disk);
    const root = new THREE.Group();

    const uLantPos = { value: new THREE.Vector3(0, 10, 0) };
    const uLantColor = { value: C(v.farolCol) };
    const uLantOn = { value: v.farol ? 1 : 0 };
    const TU = {
      uRd: { value: v.Rd }, uLayout: { value: v.layoutId }, uK: { value: v.k }, uTwist: { value: v.twist }, uSea: { value: v.sea },
      uSeedD: { value: new THREE.Vector3(...v.seedOff) }, uAmp: { value: v.amp }, uPeak: { value: v.peak }, uPeakW: { value: v.peakW },
    };
    const LU = { uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime };

    const TERRAIN = /* glsl */`
uniform float uRd;uniform float uLayout;uniform float uK;uniform float uTwist;uniform float uSea;uniform vec3 uSeedD;
uniform float uAmp;uniform float uPeak;uniform float uPeakW;
float relieve(vec2 p,float n,float w){ // n y w: los dos ruidos del punto, ver enDisco
  float r=length(p)/uRd;
  float th=atan(p.y,p.x+1e-7);
  float s;
  if(uLayout<0.5){s=cos(uK*th+w*1.3)*smoothstep(0.1,0.42,r);}
  else if(uLayout<1.5){s=cos(r*uK*6.2831853+w*1.6);}
  else{s=cos(uK*th+uTwist*r*6.2831853+w*1.2)*smoothstep(0.06,0.32,r);}
  return n*0.8+s*0.33+0.3*(1.0-smoothstep(0.0,0.28,r))-0.5*smoothstep(0.7,0.93,r)-uSea+0.04;
}
vec3 enDisco(vec2 p){return vec3(p*1.7,0.0)+uSeedD;}
float terrain(vec2 p,int oct){
  ${ctx.ruidosGLSL([['n', 'enDisco(p)', 'oct'], ['w', 'enDisco(p)*0.6+3.0']])}
  return relieve(p,n,w);
}
float heightAt(vec2 p,float t){
  float r=length(p)/uRd;
  float h=max(t,0.0)*uAmp*2.2+uPeak*exp(-r*r/(uPeakW*uPeakW));
  return h*(1.0-0.75*smoothstep(0.94,1.0,r));
}
`;
    const NOISE = ctx.NOISE_GLSL;

    /* ---------- cara superior ---------- */
    const TOP_VERT = /* glsl */`
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;varying float vH;varying vec3 vN;
${NOISE}
${TERRAIN}
void main(){
  vec2 p=position.xz;
  float e=0.006,h=0.0,hx=0.0,hz=0.0; // la altura aquí y a un paso hacia cada lado
  for(int j=uMxCero;j<3;j++){vec2 a=p+(j==1?vec2(e,0.0):j==2?vec2(0.0,e):vec2(0.0));float b=heightAt(a,terrain(a,4));if(j==0)h=b;else if(j==1)hx=b;else hz=b;}
  vec3 n=normalize(vec3(-(hx-h)/e,1.0,-(hz-h)/e));
  vec3 pos=vec3(p.x,h,p.y);
  vObj=pos;vH=h;vN=n;
  vec4 w=modelMatrix*vec4(pos,1.0);vWorldPos=w.xyz;
  vWorldN=normalize(mat3(modelMatrix)*n);
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
    const TOP_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;
uniform vec3 uL0;uniform vec3 uL1;uniform vec3 uL2;uniform vec3 uL3;uniform vec3 uS0;uniform vec3 uS1;uniform vec3 uFoam;
uniform float uRivers;uniform float uEmisMar;uniform float uCosta;uniform vec3 uVetas;uniform int uOct;
uniform float uCiv;uniform vec3 uCivColor;uniform vec3 uLantPos;uniform vec3 uLantColor;uniform float uLantOn;
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;varying float vH;varying vec3 vN;
${NOISE}
${TERRAIN}
${ctx.CITY_GLSL}
void main(){
  vec2 p=vObj.xz;float r=length(p)/uRd;float th=atan(p.y,p.x+1e-7);
  // moist: humedad; gra: grano; rio: ríos; esp: espuma; lva: lava; vet: vetas
  ${ctx.ruidosGLSL([['n1', 'enDisco(p)', 'uOct'], ['n2', 'enDisco(p)*0.6+3.0'], ['moist', 'vec3(p*2.2,5.0)+uSeedD'], ['gra', 'vec3(p*9.0,2.0)'], ['rio', 'vec3(p*2.4,9.0)+uSeedD*0.5'], ['esp', 'vec3(th*70.0,r*50.0-uTime*0.9,1.0)'],
    ['lva', 'vec3(p*6.0,uTime*0.06)', 1, '', 'uEmisMar>0.0'], ['vet', 'vec3(p*7.0,4.0)+uSeedD', 1, '', 'uEmisMar>0.0']])}
  moist=moist*0.5+0.5;
  float t=relieve(p,n1,n2);
  float land=smoothstep(-0.004,0.004,t);
  float e=clamp(vH/(uAmp*0.9+uPeak*0.55),0.0,1.0);
  vec3 veg=mix(uL0,uL1,smoothstep(0.3,0.7,moist));
  float slope=1.0-normalize(vN).y;
  vec3 lc=mix(veg,uL2,clamp(smoothstep(0.42,0.72,e)+smoothstep(0.25,0.55,slope),0.0,1.0));
  lc=mix(lc,uL3,smoothstep(0.78,0.95,e)*(1.0-smoothstep(0.35,0.7,slope)));
  lc*=0.92+0.16*gra;
  float rv=smoothstep(0.03,0.0,abs(rio))*land*smoothstep(0.6,0.25,e)*uRivers*smoothstep(0.98,0.9,r);
  float dep=clamp(-t*3.5,0.0,1.0);
  vec3 sc=mix(uS0,uS1,smoothstep(0.0,0.75,dep));
  float flow=smoothstep(0.935,0.998,r)*(1.0-land);
  float foam=flow*smoothstep(0.45,0.8,esp*0.5+0.5);
  sc=mix(sc,uFoam,foam*0.7+flow*0.1);
  vec3 base=mix(sc,lc,land);
  base=mix(base,uS0*1.1,rv*0.85);
  vec3 N=normalize(vWorldN);vec3 L=normalize(uLightDir);vec3 V=normalize(cameraPosition-vWorldPos);
  float ndl=max(dot(N,L),0.0);
  float spec=pow(max(dot(N,normalize(L+V)),0.0),60.0)*(1.0-land)*step(0.0,dot(N,L))*(1.0-uEmisMar);
  vec3 col=base*(ndl*uLightColor*1.05+0.02)+uLightColor*spec*0.4;
  vec3 dl=uLantPos-vWorldPos;float dd=length(dl);
  col+=base*uLantColor*max(dot(N,dl/dd),0.0)*uLantOn*1.1/(1.0+dd*dd*5.0);
  float night=1.0-smoothstep(-0.05,0.25,dot(N,L));
  // lava (mar de magma) y ríos encendidos
  float lava=(1.0-land)*uEmisMar;
  float lv=0.65+0.35*lva;
  col=mix(col,sc*(1.1+0.5*lv),lava);
  col+=uS0*rv*uEmisMar*1.2;
  col+=uVetas*smoothstep(0.02,0.0,abs(vet))*land*uEmisMar*0.6;
  // costas bioluminiscentes
  col+=uVetas*smoothstep(0.03,0.0,abs(t))*uCosta*(0.25+night*0.9)*(0.6+0.4*sin(uTime*0.8+th*9.0));
  // ciudades y faros del borde
  float city=civLights(vec3(p.x,0.37,p.y)*0.85+uSeedD*0.05,uCiv,uSeedD*0.1)*land*smoothstep(0.9,0.5,e);
  col+=uCivColor*city*(0.15+night*1.3);
  float lip=smoothstep(0.972,0.99,r)*land*step(1.5,uCiv)*smoothstep(0.3,0.0,abs(fract(th*30.0)-0.5));
  col+=uCivColor*lip*(0.4+night*1.2);
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}`;
    yield 'tapa'; const topGeo = track(new THREE.RingGeometry(0.0005, v.Rd, NS, NR));
    yield 'tapa'; topGeo.rotateX(-Math.PI / 2); yield 'tapa';
    const topMat = track(new THREE.ShaderMaterial({
      vertexShader: TOP_VERT, fragmentShader: TOP_FRAG,
      uniforms: {
        ...LU, ...TU,
        uL0: { value: C(v.tierra[0]) }, uL1: { value: C(v.tierra[1]) }, uL2: { value: C(v.tierra[2]) }, uL3: { value: C(v.tierra[3]) },
        uS0: { value: C(v.mar[0]) }, uS1: { value: C(v.mar[1]) }, uFoam: { value: C(v.espuma) },
        uRivers: { value: v.rivers }, uEmisMar: { value: v.emisMar }, uCosta: { value: v.costa }, uVetas: { value: C(v.vetas) }, uOct: { value: D.oct },
        uCiv: { value: civ }, uCivColor: { value: C(v.civColor) }, uLantPos, uLantColor, uLantOn,
      },
    }));
    const top = new THREE.Mesh(topGeo, topMat);
    top.name = 'cara-superior';
    disk.add(top);

    /* ---------- canto (pared del borde) ---------- */
    const RIM_VERT = /* glsl */`
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;varying float vSea;
${NOISE}
${TERRAIN}
void main(){
  vec3 pos=position;
  float th=atan(pos.z,pos.x+1e-7);
  vec2 pe=vec2(cos(th),sin(th))*uRd;
  float t=terrain(pe,4);
  vSea=1.0-smoothstep(-0.03,0.0,t);
  if(pos.y>-0.0005)pos.y=heightAt(pe,t);
  vObj=pos;
  vec4 w=modelMatrix*vec4(pos,1.0);vWorldPos=w.xyz;
  vWorldN=normalize(mat3(modelMatrix)*normal);
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
    const RIM_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform vec3 uRock0;uniform vec3 uRock1;uniform vec3 uFall;uniform vec3 uWater;
uniform float uFallSpeed;uniform float uFallEmis;uniform vec3 uSeedD;
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;varying float vSea;
${NOISE}
void main(){
  float th=atan(vObj.z,vObj.x+1e-7);float y=vObj.y;
  float st=snoise(vec3(th*4.0,y*30.0,1.0)+uSeedD)*0.5+0.5;
  vec3 rock=mix(uRock0,uRock1,smoothstep(0.25,0.75,st*0.6+0.4*(sin(y*110.0+st*3.0)*0.5+0.5)));
  float s1=snoise(vec3(th*160.0,(y+uTime*uFallSpeed)*9.0,3.0))*0.5+0.5;
  float s2=snoise(vec3(th*45.0,(y+uTime*uFallSpeed)*3.0,6.0))*0.5+0.5;
  float streak=smoothstep(0.45,0.85,s1*0.6+s2*0.4);
  vec3 wet=mix(rock*0.55,uWater,0.35);
  vec3 water=mix(wet,uFall,streak);
  vec3 N=normalize(vWorldN);vec3 L=normalize(uLightDir);
  float ndl=max(dot(N,L),0.0);
  vec3 c=mix(rock,water,vSea);
  vec3 col=c*(ndl*uLightColor+0.025)+uFall*streak*vSea*uFallEmis;
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}`;
    const fallSpeed = v.caidaTipo === 'hielo' ? 0.0 : v.caidaTipo === 'lava' ? 0.12 : v.caidaTipo === 'arena' ? 0.25 : 0.45;
    const fallEmis = v.caidaTipo === 'lava' ? 0.9 : 0.04;
    const rimGeo = track(new THREE.CylinderGeometry(v.Rd, v.Rd, v.rimH, NS, 2, true));
    rimGeo.translate(0, -v.rimH / 2, 0);
    const rimMat = track(new THREE.ShaderMaterial({
      vertexShader: RIM_VERT, fragmentShader: RIM_FRAG,
      uniforms: { ...LU, ...TU, uRock0: { value: C(v.roca[0]) }, uRock1: { value: C(v.roca[1]) }, uFall: { value: C(v.caida) }, uWater: { value: C(v.mar[0]).multiplyScalar(0.75) }, uFallSpeed: { value: fallSpeed }, uFallEmis: { value: fallEmis } },
    }));
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.name = 'canto';
    disk.add(rim);

    /* ---------- cascadas: cortina que se abre hacia fuera ---------- */
    const CUR_VERT = /* glsl */`
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;varying float vSea;varying float vU;
${NOISE}
${TERRAIN}
void main(){
  vec3 pos=position;
  float th=atan(pos.z,pos.x+1e-7);
  vec2 pe=vec2(cos(th),sin(th))*uRd;
  float t=terrain(pe,4);
  vSea=1.0-smoothstep(-0.03,0.0,t);
  vU=uv.y;
  vObj=pos;
  vec4 w=modelMatrix*vec4(pos,1.0);vWorldPos=w.xyz;
  vWorldN=normalize(mat3(modelMatrix)*normal);
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
    const CUR_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform vec3 uFall;uniform vec3 uMist;uniform float uFallSpeed;uniform float uFallEmis;
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;varying float vSea;varying float vU;
${NOISE}
void main(){
  float th=atan(vObj.z,vObj.x+1e-7);
  float s1=snoise(vec3(th*80.0,vU*6.0-uTime*uFallSpeed*3.0,5.0))*0.5+0.5;
  float s2=snoise(vec3(th*26.0,vU*2.2-uTime*uFallSpeed*1.4,8.0))*0.5+0.5;
  float a=clamp(vSea,0.0,1.0)*smoothstep(0.0,0.03,vU)*(1.0-smoothstep(0.25,0.95,vU));
  a*=smoothstep(0.38,0.72,s1*0.5+s2*0.5+0.1-vU*0.2);
  vec3 c=mix(uFall,uMist,smoothstep(0.2,0.9,vU));
  vec3 N=normalize(vWorldN);vec3 L=normalize(uLightDir);
  float ndl=abs(dot(N,L))*0.25+max(dot(N,L),0.0)*0.75;
  vec3 col=c*(ndl*uLightColor*0.85+0.12)+c*uFallEmis*(1.0-vU*0.6);
  gl_FragColor=vec4(col,a*0.92);
  #include <colorspace_fragment>
}`;
    {
      const pts = [];
      const m = 16;
      for (let j = 0; j <= m; j++) {
        const u = j / m;
        pts.push(new THREE.Vector2(v.Rd + 0.006 + 0.11 * Math.pow(u, 0.5), -(v.rimH + v.fallLen) * Math.pow(u, 1.4) + 0.002));
      }
      const cGeo = track(new THREE.LatheGeometry(pts, NS));
      const cMat = track(new THREE.ShaderMaterial({
        vertexShader: CUR_VERT, fragmentShader: CUR_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        uniforms: { ...LU, ...TU, uFall: { value: C(v.caida) }, uMist: { value: C(v.niebla) }, uFallSpeed: { value: fallSpeed + 0.05 }, uFallEmis: { value: fallEmis } },
      }));
      const curtain = new THREE.Mesh(cGeo, cMat);
      curtain.name = 'cascadas';
      curtain.renderOrder = 2;
      disk.add(curtain);
    }

    /* ---------- niebla de las cascadas (partículas) ---------- */
    const MIST_VERT = /* glsl */`
attribute vec3 aD;uniform float uTime;uniform float uSize;uniform float uY0;uniform float uFallLen;uniform float uRise;
varying float vA;varying float vLit;
uniform vec3 uLightDir;
${NOISE}
${TERRAIN}
void main(){
  float th=aD.x;
  vec2 pe=vec2(cos(th),sin(th))*uRd;
  float sea=1.0-smoothstep(-0.03,0.0,terrain(pe,3));
  float u=fract(aD.y+uTime*0.035*(0.7+0.6*aD.z));
  float rr=uRd+0.07+0.16*u*aD.z+0.02*sin(aD.y*40.0);
  float y=uY0-uFallLen*0.55-0.18*u*(1.0-2.0*uRise)+0.06*(aD.z-0.5);
  vec3 p=vec3(cos(th)*rr,y,sin(th)*rr);
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  float sc=length(modelMatrix[0].xyz);
  mxPunto(uSize*sc*(0.6+1.4*u)*(30.0/-mv.z),1.0,1e3);
  vA=sea*sin(3.14159*u)*(0.5+0.5*aD.z);
  vec3 wn=normalize(mat3(modelMatrix)*vec3(cos(th),0.2,sin(th)));
  vLit=0.3+0.7*max(dot(wn,normalize(uLightDir)),0.0);
  gl_Position=projectionMatrix*mv;
}`;
    const MIST_FRAG = /* glsl */`
uniform vec3 uColor;uniform vec3 uLightColor;uniform float uEmis;varying float vA;varying float vLit;
void main(){
  vec2 d=gl_PointCoord-0.5;float a=smoothstep(0.5,0.0,length(d));
  vec3 c=uColor*(vLit*uLightColor*(1.0-uEmis)+uEmis*1.2);
  gl_FragColor=vec4(c,a*vA*0.3);
  #include <colorspace_fragment>
}`;
    {
      const n = nivel === 'alta' ? 1600 : nivel === 'media' ? 900 : 280;
      const pos = new Float32Array(n * 3), dd = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        if (i % 500 === 499) yield 'cascada';
        const th = r() * Math.PI * 2;
        pos.set([Math.cos(th) * v.Rd, -v.rimH - v.fallLen * 0.6, Math.sin(th) * v.Rd], i * 3);
        dd.set([th, r(), r()], i * 3);
      }
      const g = track(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('aD', new THREE.BufferAttribute(dd, 3));
      const lava = v.caidaTipo === 'lava';
      const m = track(new THREE.ShaderMaterial({
        vertexShader: MIST_VERT, fragmentShader: MIST_FRAG, transparent: true, depthWrite: false,
        blending: lava ? THREE.AdditiveBlending : THREE.NormalBlending,
        uniforms: {
          ...LU, ...TU, uSize: { value: lava ? 0.9 : 1.6 }, uY0: { value: -v.rimH }, uFallLen: { value: v.fallLen }, uRise: { value: lava ? 1 : 0 },
          uColor: { value: C(v.niebla) }, uEmis: { value: lava ? 1 : 0 },
        },
      }));
      const mist = new THREE.Points(g, m);
      mist.name = 'niebla-cascadas';
      mist.frustumCulled = false;
      mist.renderOrder = 3;
      disk.add(mist);
    }

    /* ---------- cara inferior ---------- */
    const UND_VERT = /* glsl */`
uniform vec3 uSeedD;uniform float uRimH;
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;
${NOISE}
void main(){
  vec3 pos=position;
  float below=smoothstep(0.0,0.1,-(pos.y+uRimH));
  float d=(fbm(pos*3.2+uSeedD,3)*0.06+ridged(pos*6.0+uSeedD,2)*0.035)*below;
  pos+=normal*d;
  vObj=pos;
  vec4 w=modelMatrix*vec4(pos,1.0);vWorldPos=w.xyz;
  vWorldN=normalize(mat3(modelMatrix)*normal);
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
    const UND_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform vec3 uRock0;uniform vec3 uRock1;uniform vec3 uVetas;uniform float uVetasK;uniform vec3 uSeedD;
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;
${NOISE}
void main(){
  float y=vObj.y;
  vec3 re=vec3(0.0);
  ${ctx.ruidosGLSL([['n', 'vObj*4.0+uSeedD'], ['gra', 'vObj*9.0'], ['re.x', 'vObj*14.0'], ['re.y', 'vObj*14.0+3.0'], ['re.z', 'vObj*14.0+7.0'], ['vet', 'vObj*3.5+uSeedD.zxy', 1, '', 'uVetasK>0.0']])}
  float layer=sin(y*48.0+n*2.5)*0.5+0.5;
  vec3 rock=mix(uRock0,uRock1,layer*0.7+0.3*(gra*0.5+0.5));
  rock*=0.8+0.2*smoothstep(-1.6,-0.1,y);
  vec3 N=normalize(vWorldN+0.35*re);
  vec3 L=normalize(uLightDir);vec3 V=normalize(cameraPosition-vWorldPos);
  float ndl=max(dot(N,L),0.0);
  float rimL=pow(max(1.0-max(dot(normalize(vWorldN),V),0.0),0.0),3.0);
  vec3 col=rock*(ndl*uLightColor*1.15+0.04)+rock*uLightColor*rimL*0.35;
  float vein=smoothstep(0.035,0.0,abs(vet))*uVetasK;
  float night=1.0-smoothstep(-0.1,0.3,dot(normalize(vWorldN),L));
  col+=uVetas*vein*(0.35+0.65*night)*(0.75+0.25*sin(uTime*0.7+y*12.0));
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}`;
    const profile = (u) => [v.Rd * Math.pow(Math.cos(u * Math.PI / 2), v.shapeA) * (1 - 0.15 * u), -v.rimH - v.depth * Math.pow(u, v.shapeB)];
    {
      const pts = [];
      const m = low ? 14 : 30;
      for (let j = 0; j <= m; j++) { const [x, y] = profile(j / m); pts.push(new THREE.Vector2(Math.max(x, 0.0001), y)); }
      pts.reverse(); // de abajo arriba para que las normales miren hacia fuera
      const uGeo = track(new THREE.LatheGeometry(pts, Math.round(NS / 2)));
      const uMat = track(new THREE.ShaderMaterial({
        vertexShader: UND_VERT, fragmentShader: UND_FRAG,
        uniforms: { ...LU, uSeedD: TU.uSeedD, uRimH: { value: v.rimH }, uRock0: { value: C(v.roca[0]) }, uRock1: { value: C(v.roca[1]) }, uVetas: { value: C(v.vetas) }, uVetasK: { value: v.vetasK } },
      }));
      const under = new THREE.Mesh(uGeo, uMat);
      under.name = 'cara-inferior';
      disk.add(under);
    }

    /* ---------- lo que cuelga: raíces, cristales, carámbanos… ---------- */
    const HANG_VERT = /* glsl */`
attribute float aRnd;varying vec3 vWN;varying vec3 vWP;varying float vTip;varying float vRnd;
void main(){
  vec4 lp=vec4(position,1.0);vec3 nn=normal;
  #ifdef USE_INSTANCING
  lp=instanceMatrix*lp;nn=mat3(instanceMatrix)*nn;
  #endif
  vTip=clamp(-position.y,0.0,1.0);vRnd=aRnd;
  vec4 wp=modelMatrix*lp;vWP=wp.xyz;vWN=normalize(mat3(modelMatrix)*nn);
  gl_Position=projectionMatrix*viewMatrix*wp;
}`;
    const HANG_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform vec3 uBase;uniform vec3 uTipC;uniform float uGlow;uniform float uSpec;
varying vec3 vWN;varying vec3 vWP;varying float vTip;varying float vRnd;
void main(){
  vec3 N=normalize(vWN);vec3 L=normalize(uLightDir);vec3 V=normalize(cameraPosition-vWP);
  float ndl=max(dot(N,L),0.0);
  vec3 c=uBase*(0.8+0.4*vRnd);
  float sp=pow(max(dot(N,normalize(L+V)),0.0),40.0)*uSpec;
  vec3 col=c*(ndl*uLightColor+0.03)+uLightColor*sp*0.5;
  float g=pow(max(vTip,0.0),2.5)*uGlow*(0.6+0.4*sin(uTime*0.9+vRnd*30.0));
  col+=uTipC*g;
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}`;
    {
      const kind = v.cuelga;
      const cfg = {
        raices: { base: 0x4a3626, glow: 0.35, spec: 0.0, seg: 5, wMul: 0.06, lMul: [0.08, 0.32], n: 150 },
        estalactitas: { base: 0x8a6a4c, glow: 0.25, spec: 0.1, seg: 6, wMul: 0.12, lMul: [0.05, 0.2], n: 130 },
        carambanos: { base: 0xcfeaf8, glow: 0.45, spec: 1.0, seg: 6, wMul: 0.09, lMul: [0.06, 0.28], n: 150 },
        cristales: { base: 0x6a4a9a, glow: 1.1, spec: 1.0, seg: 4, wMul: 0.16, lMul: [0.05, 0.22], n: 120 },
        goterones: { base: 0x241a18, glow: 1.2, spec: 0.3, seg: 6, wMul: 0.12, lMul: [0.04, 0.18], n: 110 },
      }[kind];
      const n = Math.round(cfg.n * (nivel === 'alta' ? 1 : nivel === 'media' ? 0.65 : 0.3)) + 1;
      const cg = track(new THREE.ConeGeometry(1, 1, cfg.seg, 1, false));
      cg.rotateX(Math.PI);
      cg.translate(0, -0.5, 0);
      const rnd = new Float32Array(n);
      const hm = track(new THREE.InstancedMesh(cg, track(new THREE.ShaderMaterial({
        vertexShader: HANG_VERT, fragmentShader: HANG_FRAG,
        uniforms: { ...LU, uBase: { value: C(cfg.base) }, uTipC: { value: C(v.punta) }, uGlow: { value: cfg.glow }, uSpec: { value: cfg.spec } },
      })), n));
      const dmy = new THREE.Object3D();
      for (let i = 0; i < n; i++) {
        let x, y, z, L, w;
        if (i === 0) { // gran aguja central
          const [, yb] = profile(1);
          x = 0; z = 0; y = yb + 0.02; L = v.spike; w = 0.05;
        } else {
          const u = Math.pow(r(), 0.8) * 0.93 + 0.04;
          const th = r() * Math.PI * 2;
          const [pr, py] = profile(u);
          x = Math.cos(th) * pr * 0.96; z = Math.sin(th) * pr * 0.96; y = py + 0.035;
          L = r.range(cfg.lMul[0], cfg.lMul[1]) * (0.55 + 1.3 * u * u);
          w = L * cfg.wMul * r.range(0.7, 1.4) + 0.006;
        }
        dmy.position.set(x, y, z);
        dmy.rotation.set(r.range(-0.12, 0.12), r() * 6.283, r.range(-0.12, 0.12));
        dmy.scale.set(w, L, w);
        dmy.updateMatrix();
        hm.setMatrixAt(i, dmy.matrix);
        rnd[i] = r();
      }
      cg.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 1));
      hm.name = 'colgantes';
      disk.add(hm);
    }

    /* ---------- nubes en espiral ---------- */
    const CLOUD_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform float uRd;uniform float uAmt;uniform float uTw;uniform vec3 uSeedD;uniform vec3 uCol;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
${NOISE}
void main(){
  vec2 p=vObj.xy;
  float r=length(p)/uRd;float th=atan(p.y,p.x+1e-7);
  float th2=th+uTw*r*6.2831853-uTime*0.012;
  vec2 q=vec2(cos(th2),sin(th2))*r*2.6;
  float c=fbm(vec3(q,3.0)+uSeedD,5)*0.5+0.5;
  c+=0.18*snoise(vec3(p*5.0,7.0)+uSeedD);
  float cl=smoothstep(0.6-uAmt*0.22,0.8-uAmt*0.18,c)*smoothstep(1.0,0.84,r);
  vec3 N=normalize(vWorldN);vec3 L=normalize(uLightDir);
  float ndl=max(dot(N,L),0.0);
  vec3 col=uCol*(ndl*uLightColor*1.05+0.03);
  gl_FragColor=vec4(col,cl*0.72);
  #include <colorspace_fragment>
}`;
    const cloudG = new THREE.Group();
    disk.add(cloudG);
    {
      const cg = track(new THREE.CircleGeometry(v.Rd * 0.985, NS));
      const cm = track(new THREE.ShaderMaterial({
        vertexShader: ctx.SPHERE_VERT, fragmentShader: CLOUD_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        uniforms: { ...LU, uRd: TU.uRd, uAmt: { value: v.nubes }, uTw: { value: v.nubeTwist }, uSeedD: { value: new THREE.Vector3(...v.seedOff).multiplyScalar(-1.3) }, uCol: { value: C(v.nubeCol) } },
      }));
      const clouds = new THREE.Mesh(cg, cm);
      clouds.rotation.x = -Math.PI / 2;
      clouds.position.y = Math.max(0.055, v.peak * 0.55);
      clouds.name = 'nubes';
      clouds.renderOrder = 1;
      cloudG.add(clouds);
    }

    /* ---------- luna-farol ---------- */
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
uniform vec3 uColor;uniform float uStrength;varying vec2 vUv;
void main(){
  float d=length(vUv);if(d>1.0)discard;
  float g=pow(max(1.0-d,0.0),3.0)*0.6+exp(-d*d*40.0)*0.8;
  gl_FragColor=vec4(uColor*g*uStrength,1.0);
  #include <colorspace_fragment>
}`;
    const LANT_FRAG = /* glsl */`
uniform vec3 uColor;uniform float uTime;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
${NOISE}
void main(){
  vec3 V=normalize(cameraPosition-vWorldPos);
  float mu=max(dot(normalize(vWorldN),V),0.0);
  float f=snoise(normalize(vObj)*4.0+vec3(0.0,uTime*0.2,0.0))*0.5+0.5;
  vec3 c=uColor*(0.8+0.4*f)*(0.6+0.5*mu);
  gl_FragColor=vec4(min(c*1.3,vec3(1.0)),1.0);
  #include <colorspace_fragment>
}`;
    let lantPivot = null, lantern = null;
    if (v.farol) {
      const lg = new THREE.Group();
      lg.rotation.set(v.farolIncl, 0, v.farolIncl * 0.5);
      incl.add(lg);
      lantPivot = new THREE.Group();
      lantPivot.rotation.y = r() * Math.PI * 2;
      lg.add(lantPivot);
      lantern = new THREE.Mesh(track(new THREE.SphereGeometry(0.05, low ? 12 : 24, low ? 8 : 16)),
        track(new THREE.ShaderMaterial({ vertexShader: ctx.SPHERE_VERT, fragmentShader: LANT_FRAG, uniforms: { uTime: ctx.uTime, uColor: uLantColor } })));
      lantern.position.x = v.farolR;
      lantern.name = 'luna-farol';
      lantPivot.add(lantern);
      const halo = new THREE.Mesh(track(new THREE.PlaneGeometry(2, 2)), track(new THREE.ShaderMaterial({
        vertexShader: HALO_VERT, fragmentShader: HALO_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uColor: uLantColor, uSize: { value: 0.32 }, uStrength: { value: 0.75 } },
      })));
      halo.frustumCulled = false;
      halo.renderOrder = 4;
      lantern.add(halo);
    }

    /* ---------- tráfico orbital propio (civ 4-5) ---------- */
    let traffic = null;
    if (civ >= 4) {
      const PTS_VERT = /* glsl */`
attribute vec2 aD;uniform float uTime;uniform float uSize;varying float vA;
void main(){
  float ang=aD.x*uTime;float c=cos(ang),s=sin(ang);
  vec3 p=vec3(c*position.x+s*position.z,position.y,-s*position.x+c*position.z);
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  mxPunto(uSize*length(modelMatrix[0].xyz)*(30.0/-mv.z),1.0,1e3);
  vA=0.55+0.45*sin(uTime*1.9+aD.y*50.0);
  gl_Position=projectionMatrix*mv;
}`;
      const PTS_FRAG = /* glsl */`
uniform vec3 uColor;varying float vA;
void main(){vec2 d=gl_PointCoord-0.5;float a=smoothstep(0.5,0.05,length(d));gl_FragColor=vec4(uColor*vA*a*1.4,1.0);
#include <colorspace_fragment>
}`;
      const n = Math.round((civ === 5 ? 420 : 200) * (low ? 0.4 : 1));
      const pos = new Float32Array(n * 3), dd = new Float32Array(n * 2);
      for (let i = 0; i < n; i++) {
        const th = r() * Math.PI * 2;
        const rr = r.range(v.Rd * 1.08, v.Rd * 1.32);
        pos.set([Math.cos(th) * rr, r.range(-0.08, 0.1) + (r() < 0.3 ? -v.rimH - 0.1 : 0), Math.sin(th) * rr], i * 3);
        dd.set([r.range(0.05, 0.16) * (r() < 0.5 ? -1 : 1), r()], i * 2);
      }
      const g = track(new THREE.BufferGeometry());
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('aD', new THREE.BufferAttribute(dd, 2));
      traffic = new THREE.Points(g, track(new THREE.ShaderMaterial({ vertexShader: PTS_VERT, fragmentShader: PTS_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uTime: ctx.uTime, uSize: { value: 0.45 }, uColor: { value: C(v.civColor) } } })));
      traffic.name = 'trafico';
      traffic.frustumCulled = false;
      incl.add(traffic);
    }

    const tmp = new THREE.Vector3();
    disk.rotation.y = r() * Math.PI * 2;
    const update = (dt) => {
      disk.rotation.y += v.spinSpeed * dt;
      cloudG.rotation.y += v.spinSpeed * 0.4 * dt;
      if (lantPivot) {
        lantPivot.rotation.y += v.farolSpeed * dt;
        lantern.getWorldPosition(tmp);
        uLantPos.value.copy(tmp);
      }
    };
    update(0);
    return { root, mesh: top, fixed, update };
  },
};

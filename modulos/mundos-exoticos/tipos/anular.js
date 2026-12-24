// Mundo anillo · equipo E (artificial / mundos imposibles)
// Una banda cilíndrica enorme alrededor de su propia estrella. La cara interior (tierra, mares, nubes)
// la ilumina la estrella central y la cortan franjas de noche que proyectan las pantallas de sombra;
// la cara exterior es casco oscuro con luces (iluminado por el sol externo).
// Subvariantes estructurales: Clásico, Inacabado (un tramo es solo andamiaje) y Armilar (dos anillos cruzados).
export default {
  id: 'anular',
  nombre: 'Mundo anillo',
  familia: 'artificial',
  zonas: ['habitable'],
  peso: 6,
  descripcionCorta: 'Una cinta de tierra, mares y nubes que abraza a su propia estrella.',
  epitetos: ['del Arco', 'de la Cinta', 'Circular', 'Anular', 'Infinito', 'del Sol Fijo', 'Sin Fin', 'Eterno'],
  radioKm: [60000, 240000],
  lunas: [0, 2],
  lunaPesos: { metalica: 3, rocosa: 3, helada: 2, cristal: 1 },
  civilizacion: [6, 18, 22, 26, 16, 12],

  spec(rng, base) {
    const hsl = (hex) => {
      const r = ((hex >> 16) & 255) / 255, g = ((hex >> 8) & 255) / 255, b = (hex & 255) / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
      let h = 0, s = 0;
      if (mx !== mn) {
        const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
        h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6;
      }
      return [h, s, l];
    };
    // HSL en espacio sRGB (base.col trabaja en espacio lineal y aclara los colores)
    const hex = (h, s, l) => {
      h = ((h % 1) + 1) % 1; s = Math.min(1, Math.max(0, s)); l = Math.min(1, Math.max(0, l));
      const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
      const f = (t) => { t = ((t % 1) + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
      return (Math.round(f(h + 1 / 3) * 255) << 16) | (Math.round(f(h) * 255) << 8) | Math.round(f(h - 1 / 3) * 255);
    };
    const jit = (c, dh = 0.018, ds = 0.06, dl = 0.045) => { const [h, s, l] = hsl(c); return hex(h + rng.range(-dh, dh), s + rng.range(-ds, ds), l + rng.range(-dl, dl)); };

    const BIOMAS = {
      jardin: {
        nombre: 'Jardín templado', suelo: 'hierba y tierra', tierra: [0x86a052, 0x3d6f35, 0x7a6e60, 0xf2f2ee], mar: [0x2a7fb0, 0x0a2a58],
        nube: 0xffffff, cielo: 0x9cc9ff, estrella: 0xfff0d6, civ: 0xffc46e, casco: 0x343842, mar0: [0.46, 0.53], nubes: [0.35, 0.6],
        biomas: ['praderas', 'bosque templado', 'costas suaves', 'montañas nevadas'], flora: ['árboles enormes', 'praderas altas', 'setos de flores'], particulas: ['polen'], fauna: ['bandadas de aves migratorias', 'manadas de pastadores'], vida: 0.55,
      },
      archipielago: {
        nombre: 'Archipiélago', suelo: 'arena y hierba', tierra: [0xd8cf9e, 0x5f9a45, 0x2e6a35, 0xb9b2a0], mar: [0x2ac2c8, 0x0a3a6e],
        nube: 0xf4fbff, cielo: 0xa8e4ff, estrella: 0xe6f0ff, civ: 0x7fe8ff, casco: 0x2c3440, mar0: [0.55, 0.6], nubes: [0.3, 0.55],
        biomas: ['playas', 'islas volcánicas', 'arrecifes', 'lagunas'], flora: ['palmeras de copa ancha', 'manglares', 'helechos'], particulas: ['burbujas de espuma'], fauna: ['peces de arrecife', 'aves marinas'], vida: 0.5,
      },
      dunas: {
        nombre: 'Dunas de cobre', suelo: 'arena', tierra: [0xd9b07a, 0xc08048, 0x8e5a3c, 0xf2e2c4], mar: [0x3f9fa0, 0x184c60],
        nube: 0xfff3e6, cielo: 0xffd0a0, estrella: 0xffc285, civ: 0xffd38a, casco: 0x3c3532, mar0: [0.36, 0.42], nubes: [0.12, 0.3],
        biomas: ['dunas', 'mesetas', 'salinas', 'oasis'], flora: ['cactus columnares', 'palmeras de oasis'], particulas: ['arena fina'], fauna: ['reptiles de duna', 'escarabajos reptantes'], vida: 0.28,
      },
      lavanda: {
        nombre: 'Praderas lavanda', suelo: 'pradera lila', tierra: [0x9a7ad0, 0x5a3a8e, 0x3a2a5e, 0xe6dcf6], mar: [0x4a3aa8, 0x140f42],
        nube: 0xfbf0ff, cielo: 0xd6b8ff, estrella: 0xffd6f2, civ: 0xff8ff0, casco: 0x352f44, mar0: [0.45, 0.52], nubes: [0.3, 0.55],
        biomas: ['praderas lila', 'bosques violeta', 'lagos índigo', 'colinas de cuarzo'], flora: ['árboles lavanda', 'flores campana', 'hierba plateada'], particulas: ['pétalos'], fauna: ['mariposas lavanda', 'pastadores lanudos'], vida: 0.5,
      },
      otono: {
        nombre: 'Otoño perpetuo', suelo: 'hojarasca', tierra: [0xb98a4a, 0x9a4a2c, 0x6e5446, 0xeee2c8], mar: [0x2f6f8a, 0x0d2a40],
        nube: 0xfff6ea, cielo: 0xffd8b0, estrella: 0xfff2dc, civ: 0xffb060, casco: 0x3a3436, mar0: [0.45, 0.52], nubes: [0.3, 0.5],
        biomas: ['bosque de arces', 'colinas ocres', 'ríos lentos', 'viñedos'], flora: ['bosque de arces rojos', 'árboles castaños', 'arbustos de calabaza'], particulas: ['hojas secas'], fauna: ['manadas de ciervos', 'bandadas de grullas'], vida: 0.5,
      },
    };
    const biomaId = rng.weighted([['jardin', 26], ['archipielago', 19], ['dunas', 17], ['lavanda', 23], ['otono', 15]]);
    const B = BIOMAS[biomaId];
    const variante = rng.weighted([['Clásico', 50], ['Inacabado', 25], ['Armilar', 25]]);

    const tierra = B.tierra.map(c => jit(c));
    const mar = B.mar.map(c => jit(c, 0.02, 0.05, 0.04));
    const seaLevel = rng.range(B.mar0[0], B.mar0[1]);
    const nubes = rng.range(B.nubes[0], B.nubes[1]);
    const estrella = jit(B.estrella, 0.01, 0.05, 0.02);
    const R = rng.range(2.38, 2.55);
    const W = rng.range(0.32, 0.46);
    const nSq = variante === 'Armilar' ? rng.int(4, 6) : rng.int(4, 9);
    const anchoKm = Math.round(rng.range(4000, 16000) / 100) * 100;
    const radioKm = Math.round(rng.range(60000, 240000) / 1000) * 1000;
    const ring2 = variante === 'Armilar' ? {
      R: R * rng.range(0.84, 0.9), W: W * rng.range(0.7, 0.9), incl: rng.range(0.95, 1.35) * rng.sign(), az: rng.range(-0.6, 0.6),
      nSq: rng.int(3, 5), duty: rng.range(0.35, 0.5), speed: rng.range(0.012, 0.022) * rng.sign(), sqSpeed: rng.range(0.03, 0.05),
    } : null;
    const gap = variante === 'Inacabado' ? { start: rng.range(0, Math.PI * 2), len: rng.range(0.7, 1.5) } : null;

    const visual = {
      atmo: null, rings: false, extent: 2.6, spin: 0, tilt: rng.range(-0.2, 0.2),
      noOrbitalCiv: true, civColor: jit(B.civ, 0.01, 0.05, 0.03),
      biomaId, variante,
      tiltX: rng.range(0.28, 0.48), az: rng.range(0, Math.PI * 2),
      R, W, wallH: W * rng.range(0.16, 0.24), hullT: 0.035,
      tierra, mar, nube: jit(B.nube, 0.01, 0.03, 0.02), cielo: jit(B.cielo), estrella, casco: jit(B.casco, 0.02, 0.04, 0.02),
      seaLevel, nubes, rough: rng.range(0.6, 1.0), scale: rng.range(0.75, 1.15),
      nSq, duty: rng.range(0.4, 0.55), sqR: rng.range(1.08, 1.4), speed: rng.range(0.012, 0.022), sqSpeed: rng.range(0.03, 0.05) * (rng.chance(0.25) ? -1 : 1),
      starR: rng.range(0.15, 0.21), halo: rng.range(0.8, 1.05),
      ring2, gap,
      seedOff: [rng.range(-40, 40), rng.range(-40, 40), rng.range(-40, 40)],
    };

    const fmt = (n) => n.toLocaleString('es-ES');
    const tipoEstrella = { jardin: 'enana amarilla', archipielago: 'enana blanca azulada', dunas: 'enana naranja', lavanda: 'enana rosada', otono: 'enana amarilla pálida' }[biomaId];
    return {
      meta: {
        radioKm, temperatura: Math.round(biomaId === 'dunas' ? rng.range(32, 48) : rng.range(12, 26)),
        gravedad: +rng.range(0.82, 1.1).toFixed(2), duracionDia: +rng.range(20, 34).toFixed(1),
        habitabilidad: Math.round(rng.range(78, 96)),
        atmosfera: biomaId === 'dunas' ? 'seca y templada, retenida por los muros del borde' : 'respirable, sujeta por muros de mil kilómetros',
        descripcion: [
          '{nombre} es una cinta de tierra que da la vuelta completa a su propia estrella: aquí el horizonte no cae, sube, y se convierte en el Arco que cruza el cielo.',
          'Sobre {nombre} siempre es mediodía, salvo cuando pasa por delante una pantalla de sombra; entonces la noche llega deslizándose por el suelo como una alfombra lenta.',
          'Desde {lugar} se ve el resto del mundo colgando del cielo: mares, nubes y ciudades enteras, del revés y a la vez del derecho.',
          'Alguien construyó {nombre} con muros de mil kilómetros para que el aire no se escapara. Nadie construyó un cartel explicando por qué.',
          'En {nombre} se puede caminar en línea recta durante siglos y volver al punto de partida sin haber girado nunca; los cartógrafos lo llaman «la broma del Arquitecto».',
          'La estrella de {nombre} no sale ni se pone: está siempre encima, pequeña y fiel, como una lámpara de lectura que alguien olvidó apagar.',
          'Las sombras de las pantallas recorren {nombre} a la velocidad de un tren antiguo; hay quien vive persiguiendo el atardecer y no se acuesta nunca.',
        ],
        lugares: ['los Muros del Borde', 'la Llanura del Mediodía', 'el Mar Cartográfico', 'el Puerto de Espín', 'la Costura', 'el Mirador del Arco', 'la Cuenca de las Sombras'],
        leyendas: [
          'Dicen que en {lugar} hay una compuerta de mantenimiento que da al vacío, y que cada siglo alguien la abre para comprobar que el universo sigue ahí.',
          'Los mares de {nombre} tienen forma de continentes de otros mundos: alguien quiso llevarse sus mapas favoritos de recuerdo.',
          'Una de las pantallas de sombra va siempre un poco tarde; los niños le dejan notas de ánimo escritas en los tejados.',
          'En {lugar} se guarda el plano original del anillo, dibujado a mano sobre una servilleta del tamaño de una ciudad.',
          'Cuentan que el Arquitecto dejó una partida de go a medias en {lugar}: las fichas son lagos, y nadie se atreve a mover la siguiente.',
        ],
        civFrases: [
          'Sus habitantes miden las distancias en «pantallas» y los años en vueltas de sombra; nadie ha visto nunca un amanecer de verdad.',
          'Hay trenes que recorren el anillo entero sin parar; una vuelta completa dura lo mismo que leerse una biblioteca mediana.',
          'Las ciudades se encienden en las franjas de noche y se apagan al paso del día, como un dominó de luz que nunca termina de caer.',
          'En los Muros del Borde viven los guardianes del aire, que revisan cada grieta con la paciencia de quien pinta miniaturas.',
          'Su deporte favorito consiste en lanzar cometas desde lo alto del muro y esperar semanas a que vuelvan.',
        ],
        civDescripcion: [
          'Los constructores se fueron hace eones; la banda funciona sola y la naturaleza ha ocupado cada rincón.',
          'Ciudades del Arco en ruinas y estaciones de mantenimiento apagadas en los muros.',
          'Pueblos dispersos que siguen el paso de la sombra; aún no saben subir a los muros.',
          'Ciudades a lo largo de toda la banda, unidas por trenes que no paran nunca.',
          'Puertos en los muros, naves que entran y salen por el borde y tráfico constante por la cara exterior.',
          'Han aprendido a mover las pantallas de sombra a voluntad: deciden ellos cuándo es de noche.',
        ],
        extras: {
          'Variante': `${variante} · ${B.nombre}`,
          'Anchura de la banda': `${fmt(anchoKm)} km`,
          'Pantallas de sombra': String(nSq + (ring2 ? ring2.nSq : 0)),
          'Estrella central': tipoEstrella,
        },
        superficie: {
          caminable: true, plataforma: null, suelo: B.suelo,
          paleta: tierra.slice(),
          rugosidad: +(0.3 + visual.rough * 0.2).toFixed(2), relieve: biomaId === 'dunas' ? 0.25 : 0.35,
          biomas: B.biomas,
          liquido: { tipo: 'agua', color: mar[0], nivel: +Math.min(0.9, Math.max(0.1, (seaLevel - 0.3) / 0.4)).toFixed(2) },
          cielo: { dia: visual.cielo, horizonte: tierra[0], noche: 0x0b0d1c, estrellasDeDia: false },
          niebla: { color: visual.cielo, densidad: biomaId === 'archipielago' ? 0.35 : 0.22 },
          luzAmbiente: (() => { const [h, s2, l] = hsl(B.cielo); return hex(h, s2 * 0.6, l * 0.45); })(),
          emisivo: null,
          flora: B.flora,
          rocas: ['torres de mantenimiento', 'pilares del muro del borde', 'rocas de relleno', 'arcos de compuerta'].concat(gap ? ['ruinas de andamios'] : []),
          particulas: B.particulas,
          clima: ['brisa larga de las pantallas de sombra', 'lluvia puntual como un reloj'],
          sonido: ['viento largo sin eco', 'zumbido lejano de la estructura'],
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
    const low = D.nivel === 'baja';
    const radSeg = D.nivel === 'alta' ? 384 : D.nivel === 'media' ? 256 : 128;
    const C = (h) => new THREE.Color(h);
    const civ = v.civ | 0;

    const fixed = new THREE.Group();
    fixed.name = 'anillo-marco';
    const incl = new THREE.Group();
    incl.rotation.set(v.tiltX, v.az, 0);
    fixed.add(incl);
    const root = new THREE.Group();

    const uStarPos = { value: new THREE.Vector3() };
    const uStarColor = { value: C(v.estrella) };
    const uCiv = { value: civ };
    const uCivColor = { value: C(v.civColor) };

    /* ---------------- shaders ---------------- */
    const FLOOR_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;
uniform vec3 uStarPos;uniform vec3 uStarColor;uniform float uSqPhase;uniform float uSqP;uniform float uDuty;uniform float uSqOn;
uniform float uR;uniform float uW;uniform vec3 uL0;uniform vec3 uL1;uniform vec3 uL2;uniform vec3 uL3;uniform vec3 uS0;uniform vec3 uS1;
uniform vec3 uCloud;uniform vec3 uHaze;uniform float uSea;uniform float uClouds;uniform float uCiv;uniform vec3 uCivColor;uniform vec3 uSeed;
uniform float uGapS;uniform float uGapL;uniform float uRough;uniform float uScale;uniform int uOct;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
${ctx.NOISE_GLSL}
${ctx.CITY_GLSL}
void main(){
  float phi=atan(vObj.z,vObj.x+1e-7);
  float yv=vObj.y/(uW*0.5);
  float bare=0.0,ga=1e3;
  if(uGapL>0.0){ga=mod(phi-uGapS,6.2831853);if(ga<uGapL)discard;}
  vec3 p=vec3(vObj.x,vObj.y*1.25,vObj.z)*uScale+uSeed,wv=vec3(0.0);
  float ca=uTime*0.004;
  vec3 q=vec3(cos(ca)*vObj.x-sin(ca)*vObj.z,vObj.y*3.2,sin(ca)*vObj.x+cos(ca)*vObj.z)*uScale*1.6+uSeed.zxy;
  // bo: borde del tramo sin acabar; h, hf y mtn: relieve; tn: tono de la tierra; c1, c2 y cl: nubes
  ${ctx.ruidosGLSL([['bo', 'vObj*9.0', 1, '', 'uGapL>0.0'], ['wv.x', 'p*0.55'], ['wv.y', 'p*0.55+vec3(5.2,1.3,2.8)'], ['wv.z', 'p*0.55+vec3(9.1,4.7,7.3)'], ['h', 'p+wv*0.5', 'min(uOct,5)'], ['hf', 'p*6.0', 3], ['mtn', 'p*2.2+wv', 3, 'cresta'],
    ['moist', 'p*1.5+vec3(3.0,7.0,1.0)'], ['tn', 'p*4.0+3.1'], ['c1', 'q*0.8'], ['c2', 'q*0.8+4.0'], ['cl', 'q+vec3(c1,0.0,c2)*0.35', 'min(uOct,5)']])}
  if(uGapL>0.0)bare=1.0-smoothstep(0.04,0.32,min(ga-uGapL,6.2831853-ga)+0.06*bo);
  h=h*0.5+0.5+0.035*hf;
  h+=0.08*uRough*(mtn-0.5)*smoothstep(uSea-0.02,uSea+0.1,h);
  moist=moist*0.5+0.5;
  float land=smoothstep(uSea-0.004,uSea+0.004,h);
  float e=clamp((h-uSea)/(1.0-uSea)*2.6,0.0,1.0);
  vec3 veg=mix(uL0,uL1,smoothstep(0.3,0.7,moist));
  vec3 lc=mix(veg,uL2,smoothstep(0.42,0.75,e));
  lc=mix(lc,uL3,smoothstep(0.84,0.97,e));
  lc*=0.94+0.12*tn;
  float dep=clamp((uSea-h)*9.0,0.0,1.0);
  vec3 sc=mix(uS0,uS1,smoothstep(0.0,0.65,dep));
  vec3 base=mix(sc,lc,land);
  // chapa desnuda (tramo inacabado)
  vec2 pg=vec2(phi*uR*14.0,vObj.y*14.0);vec2 pf=abs(fract(pg)-0.5);
  vec3 plate=vec3(0.32,0.33,0.36)*(0.8+0.3*hash13(vec3(floor(pg),1.0)))*(1.0-0.45*smoothstep(0.42,0.5,max(pf.x,pf.y)));
  base=mix(base,plate,bare);land=mix(land,1.0,bare);
  // nubes que derivan despacio a lo largo de la banda
  cl=cl*0.5+0.5;
  float clouds=smoothstep(0.62-uClouds*0.22,0.76-uClouds*0.18,cl)*(1.0-bare);
  // luz de la estrella central y franjas de noche de las pantallas
  vec3 N=-normalize(vWorldN);
  vec3 Ls=normalize(uStarPos-vWorldPos);
  vec3 V=normalize(cameraPosition-vWorldPos);
  float ndl=max(dot(N,Ls),0.0);
  float u=fract((phi-uSqPhase)/uSqP+0.5)-0.5;
  float hw=uDuty*0.5;
  float pen=0.045;
  float sh=(1.0-smoothstep(hw-pen,hw+pen,abs(u)))*uSqOn;
  float day=1.0-sh;
  float twi=smoothstep(pen*2.6,0.0,abs(abs(u)-hw))*uSqOn;
  vec3 lc2=uStarColor*mix(vec3(1.0),vec3(1.0,0.52,0.3),twi*0.75);
  vec3 col=base*lc2*(ndl*day*1.2+0.008)+base*vec3(0.3,0.36,0.6)*0.03*(1.0-day);
  float spec=pow(max(dot(N,normalize(Ls+V)),0.0),30.0)*(1.0-land)*day;
  col+=lc2*spec*0.3;
  col=mix(col,uCloud*(lc2*day*0.95+vec3(0.012,0.014,0.025)),clouds*0.9);
  // luces de civilización en la noche
  vec3 cn=vec3(cos(phi),vObj.y/uR*1.4,sin(phi))*1.5;
  float city=civLights(cn,uCiv,uSeed*0.1)*land*(1.0-bare*0.6)*(1.0-clouds*0.75)*smoothstep(0.35,0.95,1.0-day);
  col+=uCivColor*city*1.7;
  // neblina del aire atrapado (rasante)
  float g=1.0-abs(dot(V,N));
  col=mix(col,uHaze*lc2*(day*0.85+0.02),pow(max(g,0.0),3.0)*0.45*(1.0-bare));
  // borde junto a los muros: penumbra suave
  col*=0.78+0.22*smoothstep(1.0,0.82,abs(yv));
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}`;

    const HULL_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform vec3 uHull;uniform float uR;uniform float uW;
uniform float uCiv;uniform vec3 uCivColor;uniform float uGapS;uniform float uGapL;uniform vec3 uSeed;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
${ctx.NOISE_GLSL}
void main(){
  float phi=atan(vObj.z,vObj.x+1e-7);
  if(uGapL>0.0){float ga=mod(phi-uGapS,6.2831853);if(ga<uGapL)discard;}
  float s=phi*uR;float yn=vObj.y/(uW*0.5);
  vec2 g=vec2(s*7.0,(yn*0.5+0.5)*5.0);vec2 f=abs(fract(g)-0.5);vec2 id=floor(g);
  float seam=clamp(smoothstep(0.44,0.5,f.y)+smoothstep(0.46,0.5,f.x)*0.6,0.0,1.0);
  float hh=hash13(vec3(id,7.0)+uSeed);
  float bh=hash13(vec3(id.y,2.0,1.0)+uSeed);
  vec3 c=uHull*(0.7+0.35*hh+0.25*bh)*(1.0-0.5*seam);
  float rib=smoothstep(0.02,0.0,abs(fract(s*1.5)-0.5)-0.47);
  c*=1.0+0.7*rib;
  vec3 N=normalize(vWorldN);vec3 L=normalize(uLightDir);vec3 V=normalize(cameraPosition-vWorldPos);
  float ndl=max(dot(N,L),0.0);
  float sp=pow(max(dot(N,normalize(L+V)),0.0),36.0)*(0.3+0.7*hh);
  vec3 col=c*(ndl*uLightColor*1.1+0.015)+uLightColor*sp*0.08*step(0.0,dot(N,L));
  float night=1.0-smoothstep(-0.1,0.25,dot(N,L));
  // ojos de buey en filas
  float ports=0.0;
  for(int k=0;k<3;k++){
    float ry=float(k-1)*0.55;
    float cell=floor(s*22.0);
    float on=step(mix(0.97,0.15,clamp(uCiv/4.0,0.0,1.0)),hash13(vec3(cell,float(k),5.0)+uSeed));
    ports+=on*smoothstep(0.36,0.1,length(vec2(fract(s*22.0)-0.5,(yn-ry)*2.2)));
  }
  // barrios iluminados
  float reg=smoothstep(0.58,0.78,snoise(vec3(s*0.7,yn*0.6,4.0)+uSeed)*0.5+0.5)*step(2.5,uCiv);
  vec2 wg=vec2(s*48.0,(yn*0.5+0.5)*9.0);vec2 wf=fract(wg)-0.5;
  float win=step(0.55,hash13(vec3(floor(wg),3.0)+uSeed))*smoothstep(0.4,0.15,abs(wf.x))*smoothstep(0.35,0.1,abs(wf.y))*reg;
  float strip=smoothstep(0.06,0.0,abs(abs(yn)-0.8))*step(0.55,fract(s*5.0-uTime*0.22))*step(3.5,uCiv);
  float beacon=smoothstep(0.045,0.0,length(vec2(fract(s*0.6+0.5)-0.5,(abs(yn)-0.93)*0.14)))*(0.35+0.65*step(0.55,fract(uTime*0.45+floor(s*0.6)*0.37)));
  float lv=uCiv<0.5?0.0:0.65+0.1*uCiv;
  vec3 em=uCivColor*(ports*lv*(0.6+0.4*night)+win*(0.5+0.5*night)+strip*0.9)+vec3(1.0,0.3,0.22)*beacon*0.9;
  col+=em;
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}`;

    const WALL_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform vec3 uHull;uniform float uR;uniform float uWallTop;
uniform vec3 uStarColor;uniform float uCiv;uniform vec3 uCivColor;uniform float uGapS;uniform float uGapL;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
${ctx.NOISE_GLSL}
void main(){
  float phi=atan(vObj.z,vObj.x+1e-7);
  if(uGapL>0.0){float ga=mod(phi-uGapS,6.2831853);if(ga<uGapL)discard;}
  float r=length(vObj.xz);
  float s=phi*uR;
  vec3 n=normalize(vWorldN);vec3 N=gl_FrontFacing?n:-n;
  float inner=step(0.0,(gl_FrontFacing?1.0:-1.0)*(-sign(vObj.y)));
  vec3 L=normalize(uLightDir);
  float strata=0.85+0.15*sin(r*260.0)+0.1*snoise(vec3(s*3.0,r*30.0,1.0));
  vec3 c=uHull*1.1*strata;
  float ndl=max(dot(N,L),0.0);
  vec3 col=c*(ndl*uLightColor+0.015)+c*uStarColor*0.14*inner;
  float top=smoothstep(0.014,0.0,r-uWallTop);
  float dots=smoothstep(0.32,0.0,abs(fract(s*16.0)-0.5))*top;
  float lv=uCiv<0.5?0.25:0.5+0.12*uCiv;
  col+=mix(vec3(0.9,0.95,1.0),uCivColor,0.55)*dots*lv*(0.75+0.25*sin(uTime*1.3+s*2.0));
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}`;

    const SQ_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uStarColor;uniform float uP;uniform float uDuty;uniform float uH;uniform float uTime;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
void main(){
  float phi=atan(vObj.z,vObj.x+1e-7);
  float u=fract(phi/uP+0.5)-0.5;
  float hw=uDuty*0.5-0.012;
  if(abs(u)>hw)discard;
  vec3 n=normalize(vWorldN);vec3 N=gl_FrontFacing?n:-n;
  float toStar=gl_FrontFacing?0.0:1.0;
  vec3 L=normalize(uLightDir);
  float ndl=max(dot(N,L),0.0);
  vec2 g=vec2(u*40.0,vObj.y*40.0);vec2 f=abs(fract(g)-0.5);
  float cell=1.0-0.4*smoothstep(0.42,0.5,max(f.x,f.y));
  vec3 c=mix(vec3(0.008,0.009,0.012),vec3(0.01,0.013,0.03),toStar)*cell;
  vec3 col=c*(ndl*uLightColor*1.5+0.03)+c*uStarColor*0.4*toStar;
  float edge=max(smoothstep(hw-0.008,hw,abs(u)),smoothstep(uH*0.5-0.005,uH*0.5,abs(vObj.y)));
  col+=uStarColor*edge*0.1;
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}`;

    const STAR_FRAG = /* glsl */`
uniform vec3 uStarColor;uniform float uTime;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
${ctx.NOISE_GLSL}
void main(){
  vec3 n=normalize(vObj);
  vec3 V=normalize(cameraPosition-vWorldPos);
  float mu=max(dot(normalize(vWorldN),V),0.0);
  float gr=fbm(n*7.0+vec3(0.0,uTime*0.04,0.0),3)*0.5+0.5;
  vec3 c=uStarColor*(0.7+0.5*gr)*(0.6+0.4*pow(max(mu,0.0),0.6));
  c=mix(c,vec3(1.0),0.45*pow(max(mu,0.0),1.5));
  gl_FragColor=vec4(c*1.25,1.0);
  #include <colorspace_fragment>
}`;

    const AIR_FRAG = /* glsl */`
uniform vec3 uHaze;uniform vec3 uStarColor;uniform float uSqPhase;uniform float uSqP;uniform float uDuty;uniform float uW;uniform float uGapS;uniform float uGapL;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
void main(){
  float phi=atan(vObj.z,vObj.x+1e-7);
  if(uGapL>0.0){float ga=mod(phi-uGapS,6.2831853);if(ga<uGapL)discard;}
  vec3 N=-normalize(vWorldN);vec3 V=normalize(cameraPosition-vWorldPos);
  float g=1.0-abs(dot(V,N));
  float u=fract((phi-uSqPhase)/uSqP+0.5)-0.5;
  float day=smoothstep(uDuty*0.5-0.06,uDuty*0.5+0.06,abs(u));
  float yv=abs(vObj.y)/(uW*0.5);
  float a=(pow(max(g,0.0),2.5)*0.75+0.08)*(0.25+0.75*day)*smoothstep(1.0,0.7,yv);
  gl_FragColor=vec4(uHaze*uStarColor*a*0.6,1.0);
  #include <colorspace_fragment>
}`;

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
uniform vec3 uColor;uniform float uCore;uniform float uStrength;uniform float uTime;varying vec2 vUv;
void main(){
  float d=length(vUv);
  if(d>1.0)discard;
  float a=atan(vUv.y,vUv.x+1e-7);
  float rays=0.75+0.25*sin(a*6.0+uTime*0.05)*sin(a*11.0-uTime*0.03);
  float g=pow(max(1.0-d,0.0),2.6)*0.55*rays+exp(-d*d/(uCore*uCore))*0.9+pow(max(1.0-d,0.0),8.0)*0.4;
  gl_FragColor=vec4(uColor*g*uStrength,1.0);
  #include <colorspace_fragment>
}`;

    const SKEL_VERT = /* glsl */`
varying vec3 vWN;varying vec3 vWP;varying vec3 vLoc;
void main(){
  vec4 lp=vec4(position,1.0);
  vec3 nn=normal;
  #ifdef USE_INSTANCING
  lp=instanceMatrix*lp;nn=mat3(instanceMatrix)*nn;
  #endif
  vLoc=lp.xyz;
  vec4 wp=modelMatrix*lp;vWP=wp.xyz;
  vWN=normalize(mat3(modelMatrix)*nn);
  gl_Position=projectionMatrix*viewMatrix*wp;
}`;
    const SKEL_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uHull;uniform float uTime;uniform vec3 uStarColor;
varying vec3 vWN;varying vec3 vWP;varying vec3 vLoc;
void main(){
  vec3 N=normalize(vWN);vec3 L=normalize(uLightDir);vec3 V=normalize(cameraPosition-vWP);
  float ndl=max(dot(N,L),0.0);
  float sp=pow(max(dot(N,normalize(L+V)),0.0),20.0);
  vec3 c=uHull*1.6;
  vec3 col=c*(ndl*uLightColor+0.03)+uLightColor*sp*0.25+c*uStarColor*0.12;
  float phi=atan(vLoc.z,vLoc.x+1e-7);
  float bl=step(0.93,fract(phi*40.0))*step(0.5,fract(uTime*0.7+phi*3.0));
  col+=vec3(1.0,0.75,0.3)*bl*0.8;
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}`;

    const PTS_VERT = /* glsl */`
attribute vec2 aD;uniform float uTime;uniform float uSize;varying float vA;
void main(){
  float ang=aD.x*uTime;
  float c=cos(ang),s=sin(ang);
  vec3 p=vec3(c*position.x+s*position.z,position.y,-s*position.x+c*position.z);
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  float sc=length(modelMatrix[0].xyz);
  mxPunto(uSize*sc*(30.0/-mv.z),1.0,1e3);
  vA=0.55+0.45*sin(uTime*1.7+aD.y*40.0);
  gl_Position=projectionMatrix*mv;
}`;
    const PTS_FRAG = /* glsl */`
uniform vec3 uColor;varying float vA;
void main(){
  vec2 d=gl_PointCoord-0.5;float a=smoothstep(0.5,0.05,length(d));
  gl_FragColor=vec4(uColor*vA*a*1.4,1.0);
  #include <colorspace_fragment>
}`;

    const sharedL = { uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime };
    const matSphere = (frag, uniforms, extra = {}) => track(new THREE.ShaderMaterial({ vertexShader: ctx.SPHERE_VERT, fragmentShader: frag, uniforms: { ...sharedL, ...uniforms }, ...extra }));

    /* ---------------- construcción de un anillo ---------------- */
    const rings = [];
    let mainMesh = null;
    const makeRing = function* (P, parent, idx) {
      const g = new THREE.Group();
      g.name = 'anillo-' + idx;
      parent.add(g);
      const spinG = new THREE.Group();
      g.add(spinG);
      const sqG = new THREE.Group();
      g.add(sqG);
      const gapS = P.gap ? P.gap.start : 0, gapL = P.gap ? P.gap.len : 0;
      const seed = new THREE.Vector3(...v.seedOff).addScalar(idx * 17.3);
      const uSqPhase = { value: 0 };
      yield 'aro'; // suelo interior
      const fGeo = track(new THREE.CylinderGeometry(P.R, P.R, P.W, radSeg, 1, true));
      const fMat = matSphere(FLOOR_FRAG, {
        uStarPos, uStarColor, uSqPhase, uSqP: { value: Math.PI * 2 / P.nSq }, uDuty: { value: P.duty }, uSqOn: { value: 1 },
        uR: { value: P.R }, uW: { value: P.W },
        uL0: { value: C(v.tierra[0]) }, uL1: { value: C(v.tierra[1]) }, uL2: { value: C(v.tierra[2]) }, uL3: { value: C(v.tierra[3]) },
        uS0: { value: C(v.mar[0]) }, uS1: { value: C(v.mar[1]) }, uCloud: { value: C(v.nube) }, uHaze: { value: C(v.cielo) },
        uSea: { value: v.seaLevel }, uClouds: { value: v.nubes }, uCiv, uCivColor, uSeed: { value: seed },
        uGapS: { value: gapS }, uGapL: { value: gapL }, uRough: { value: v.rough }, uScale: { value: v.scale }, uOct: { value: D.oct },
      }, { side: THREE.BackSide });
      const floor = new THREE.Mesh(fGeo, fMat);
      floor.name = 'suelo-interior';
      spinG.add(floor);
      if (!mainMesh) mainMesh = floor;
      // aire atrapado: brillo rasante sobre la cara interior
      const aGeo = track(new THREE.CylinderGeometry(P.R - 0.012, P.R - 0.012, P.W * 0.96, radSeg, 1, true));
      const air = new THREE.Mesh(aGeo, track(new THREE.ShaderMaterial({
        vertexShader: ctx.SPHERE_VERT, fragmentShader: AIR_FRAG, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uHaze: { value: C(v.cielo) }, uStarColor, uSqPhase, uSqP: { value: Math.PI * 2 / P.nSq }, uDuty: { value: P.duty }, uW: { value: P.W }, uGapS: { value: gapS }, uGapL: { value: gapL } },
      })));
      air.name = 'aire';
      air.renderOrder = 2;
      spinG.add(air);
      // casco exterior
      const hGeo = track(new THREE.CylinderGeometry(P.R + v.hullT, P.R + v.hullT, P.W, radSeg, 1, true));
      const hull = new THREE.Mesh(hGeo, matSphere(HULL_FRAG, {
        uHull: { value: C(v.casco) }, uR: { value: P.R }, uW: { value: P.W }, uCiv, uCivColor, uGapS: { value: gapS }, uGapL: { value: gapL }, uSeed: { value: seed },
      }));
      hull.name = 'casco';
      spinG.add(hull);
      yield 'aro'; // muros del borde (anillos planos a ambos lados)
      const wallTop = P.R - P.wallH;
      const wMat = matSphere(WALL_FRAG, {
        uHull: { value: C(v.casco) }, uR: { value: P.R }, uWallTop: { value: wallTop }, uStarColor, uCiv, uCivColor, uGapS: { value: gapS }, uGapL: { value: gapL },
      }, { side: THREE.DoubleSide });
      for (const sgn of [1, -1]) {
        const wg = track(new THREE.RingGeometry(wallTop, P.R + v.hullT, radSeg, 1));
        wg.rotateX(-Math.PI / 2);
        wg.translate(0, sgn * P.W / 2, 0);
        const wall = new THREE.Mesh(wg, wMat);
        wall.name = 'muro';
        spinG.add(wall);
      }
      yield 'aro'; // pantallas de sombra
      const sqH = P.W * (P.sqR / P.R) * 1.25;
      const sGeo = track(new THREE.CylinderGeometry(P.sqR, P.sqR, sqH, low ? 64 : 160, 1, true));
      const sq = new THREE.Mesh(sGeo, matSphere(SQ_FRAG, {
        uStarColor, uP: { value: Math.PI * 2 / P.nSq }, uDuty: { value: P.duty }, uH: { value: sqH },
      }, { side: THREE.DoubleSide }));
      sq.name = 'pantallas-de-sombra';
      sqG.add(sq);
      // andamiaje del tramo inacabado
      if (P.gap) {
        const skMat = track(new THREE.ShaderMaterial({ vertexShader: SKEL_VERT, fragmentShader: SKEL_FRAG, uniforms: { ...sharedL, uHull: { value: C(v.casco) }, uStarColor } }));
        for (const sgn of [1, -1]) for (const rr of [P.R + v.hullT * 0.5, P.R - P.wallH * 0.6]) {
          const tg = track(new THREE.TorusGeometry(rr, 0.007, 5, low ? 24 : 64, gapL));
          tg.rotateX(Math.PI / 2);
          tg.rotateY(-gapS);
          tg.translate(0, sgn * P.W / 2, 0);
          const rail = new THREE.Mesh(tg, skMat);
          rail.name = 'andamio';
          spinG.add(rail);
        }
        const nRib = Math.max(6, Math.round(gapL / (low ? 0.08 : 0.04)));
        const bGeo = track(new THREE.BoxGeometry(1, 1, 1));
        const ribs = track(new THREE.InstancedMesh(bGeo, skMat, nRib * 3));
        const dmy = new THREE.Object3D();
        let k = 0;
        yield 'aro';
        for (let i = 0; i < nRib; i++) {
          const ph = gapS + (i + 0.5) / nRib * gapL;
          const along = (i % 4 === 0);
          // travesaño bajo el suelo
          dmy.position.set(Math.cos(ph) * (P.R + v.hullT * 0.5), 0, Math.sin(ph) * (P.R + v.hullT * 0.5));
          dmy.rotation.set(0, -ph, 0);
          dmy.scale.set(v.hullT * 0.8, P.W, 0.012);
          dmy.updateMatrix(); ribs.setMatrixAt(k++, dmy.matrix);
          // postes de los muros
          for (const sgn of [1, -1]) {
            const rr = P.R - P.wallH * 0.5 + v.hullT * 0.5;
            dmy.position.set(Math.cos(ph) * rr, sgn * P.W / 2, Math.sin(ph) * rr);
            dmy.rotation.set(0, -ph, 0);
            dmy.scale.set(P.wallH + v.hullT, along ? 0.016 : 0.01, 0.01);
            dmy.updateMatrix(); ribs.setMatrixAt(k++, dmy.matrix);
          }
        }
        ribs.count = k;
        ribs.name = 'costillas';
        spinG.add(ribs);
      }
      rings.push({ g, spinG, sqG, uSqPhase, speed: P.speed, sqSpeed: P.sqSpeed });
      return g;
    };

    yield* makeRing({ R: v.R, W: v.W, wallH: v.wallH, nSq: v.nSq, duty: v.duty, sqR: v.sqR, speed: v.speed, sqSpeed: v.sqSpeed, gap: v.gap }, incl, 0);
    if (v.ring2) {
      const r2 = v.ring2;
      const holder = new THREE.Group();
      holder.rotation.set(r2.incl, r2.az, 0, 'YXZ');
      incl.add(holder);
      yield* makeRing({ R: r2.R, W: r2.W, wallH: r2.W * 0.2, nSq: r2.nSq, duty: r2.duty, sqR: v.sqR * 0.72, speed: r2.speed, sqSpeed: r2.sqSpeed, gap: null }, holder, 1);
    }

    /* ---------------- estrella central ---------------- */
    const star = new THREE.Mesh(track(new THREE.SphereGeometry(v.starR, low ? 24 : 48, low ? 16 : 32)), matSphere(STAR_FRAG, { uStarColor }));
    star.name = 'estrella-central';
    incl.add(star);
    const haloMat = track(new THREE.ShaderMaterial({
      vertexShader: HALO_VERT, fragmentShader: HALO_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: ctx.uTime, uColor: uStarColor, uSize: { value: v.halo }, uCore: { value: v.starR / v.halo * 1.6 }, uStrength: { value: 0.85 } },
    }));
    const halo = new THREE.Mesh(track(new THREE.PlaneGeometry(2, 2)), haloMat);
    halo.name = 'halo';
    halo.renderOrder = 3;
    halo.frustumCulled = false;
    incl.add(halo);

    /* ---------------- tráfico orbital (civ 4-5) ---------------- */
    if (civ >= 4) {
      const n = Math.round((civ === 5 ? 700 : 320) * (low ? 0.35 : 1));
      const pos = new Float32Array(n * 3), dd = new Float32Array(n * 2);
      const r = ctx.rng;
      for (let i = 0; i < n; i++) {
        const ph = r() * Math.PI * 2;
        const lane = r();
        let rr, yy;
        if (lane < 0.55) { rr = v.R + v.hullT + r.range(0.03, 0.22); yy = r.range(-v.W * 0.6, v.W * 0.6); }
        else { rr = v.R - v.wallH * r.range(0.2, 1.4); yy = (r() < 0.5 ? -1 : 1) * v.W * r.range(0.55, 0.9); }
        pos.set([Math.cos(ph) * rr, yy, Math.sin(ph) * rr], i * 3);
        dd[i * 2] = r.range(0.02, 0.09) * (r() < 0.5 ? -1 : 1);
        dd[i * 2 + 1] = r();
      }
      const pg = track(new THREE.BufferGeometry());
      pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      pg.setAttribute('aD', new THREE.BufferAttribute(dd, 2));
      const pm = track(new THREE.ShaderMaterial({ vertexShader: PTS_VERT, fragmentShader: PTS_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        uniforms: { uTime: ctx.uTime, uSize: { value: 0.55 }, uColor: uCivColor } }));
      const pts = new THREE.Points(pg, pm);
      pts.name = 'trafico';
      pts.frustumCulled = false;
      rings[0].spinG.add(pts);
    }

    const tmp = new THREE.Vector3();
    const update = (dt) => {
      for (const R of rings) {
        R.spinG.rotation.y += R.speed * dt;
        R.sqG.rotation.y += R.sqSpeed * dt;
        R.uSqPhase.value = R.spinG.rotation.y - R.sqG.rotation.y;
      }
      star.getWorldPosition(tmp);
      uStarPos.value.copy(tmp);
    };
    // fase inicial distinta por semilla
    rings.forEach((R, i) => { R.spinG.rotation.y = ctx.rng() * 6.283; R.sqG.rotation.y = ctx.rng() * 6.283 + i; });
    update(0);

    return { root, mesh: mainMesh, fixed, update };
  },
};

// Mundo cristalino · equipo A (mineral)
// Corteza de facetas planas gigantes (voronoi con plano propio por celda, también en la silueta),
// destellos, iridiscencia de película fina, aristas que brillan por dentro, vetas internas con paralaje
// y drusas de prismas hexagonales instanciados, algunos más altos que la atmósfera.
// De noche devuelve la luz guardada; con civilización, ciudades de cristal y torres-prisma iluminadas.

const VARIANTES = {
  amatista:      { nombre: 'Amatista',      peso: 3.0, h: 0.765, hs: 0.025, s: 0.62, lb: 0.40, ld: 0.13, gh: 0.83, eh: 0.86, irid: 0.35, dark: 0 },
  'cuarzo-rosa': { nombre: 'Cuarzo rosa',   peso: 2.0, h: 0.955, hs: 0.020, s: 0.48, lb: 0.60, ld: 0.30, gh: 0.97, eh: 0.02, irid: 0.30, dark: 0 },
  esmeralda:     { nombre: 'Esmeralda',     peso: 2.0, h: 0.385, hs: 0.030, s: 0.70, lb: 0.34, ld: 0.09, gh: 0.46, eh: 0.33, irid: 0.25, dark: 0 },
  zafiro:        { nombre: 'Zafiro',        peso: 2.0, h: 0.625, hs: 0.020, s: 0.78, lb: 0.38, ld: 0.11, gh: 0.55, eh: 0.58, irid: 0.30, dark: 0 },
  citrino:       { nombre: 'Citrino',       peso: 1.6, h: 0.105, hs: 0.020, s: 0.86, lb: 0.50, ld: 0.18, gh: 0.07, eh: 0.13, irid: 0.25, dark: 0 },
  obsidiana:     { nombre: 'Obsidiana',     peso: 1.6, h: 0.75,  hs: 0.300, s: 0.15, lb: 0.07, ld: 0.02, gh: 0.00, eh: 0.00, irid: 1.00, dark: 1 },
  ametrino:      { nombre: 'Ametrino',      peso: 1.0, h: 0.775, hs: 0.020, s: 0.60, lb: 0.42, ld: 0.14, gh: 0.11, eh: 0.12, irid: 0.30, dark: 0, bi: 0.115 },
  diamante:      { nombre: 'Diamante',      peso: 0.8, h: 0.62,  hs: 0.100, s: 0.10, lb: 0.40, ld: 0.10, gh: 0.60, eh: 0.60, irid: 0.85, dark: 0 },
};

const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const NOTAS = ['do', 'do sostenido', 're', 'mi bemol', 'mi', 'fa', 'fa sostenido', 'sol', 'la bemol', 'la', 'si bemol', 'si'];

export default {
  id: 'cristalino',
  nombre: 'Mundo cristalino',
  familia: 'mineral',
  zonas: ['interior', 'habitable', 'exterior'],
  peso: 12,
  descripcionCorta: 'Facetas de cristal del tamaño de países y agujas que atraviesan el cielo.',
  epitetos: ['de Cuarzo', 'Facetado', 'Resonante', 'Prismático', 'de las Mil Caras', 'Centelleante', 'el Tallado', 'Vidriera'],
  radioKm: [2500, 9000],
  lunas: [0, 4],
  lunaPesos: { cristal: 6, helada: 2, rocosa: 2, exotica: 1 },
  civilizacion: [38, 22, 16, 12, 8, 4],

  spec(rng, base) {
    const vid = rng.weighted(Object.entries(VARIANTES).map(([k, v]) => [k, v.peso]));
    const V = VARIANTES[vid];
    const col = base.col;
    const h = V.h + rng.range(-V.hs, V.hs);
    const dark = V.dark;
    // obsidiana y diamante eligen un tono de brillo propio
    const glowH = vid === 'obsidiana' ? rng.pick([0.04, 0.08, 0.78, 0.83, 0.5, 0.92])
      : vid === 'diamante' ? rng.pick([0.55, 0.62, 0.8, 0.9, 0.12]) : V.gh + rng.range(-0.02, 0.02);
    const edgeH = dark || vid === 'diamante' ? glowH + rng.range(-0.04, 0.04) : V.eh + rng.range(-0.02, 0.02);
    const s = V.s * rng.range(0.85, 1.1);
    const pal = {
      deep: col(h + 0.02, s * 0.9, V.ld),
      base: col(h, s, V.lb),
      light: col(h - 0.01, s * 0.7, Math.min(0.92, V.lb + 0.3)),
      alt: V.bi ? col(V.bi + rng.range(-0.02, 0.0), 0.9, 0.42) : col(h + rng.range(-0.05, 0.05), s, V.lb * rng.range(0.8, 1.15)),
      glow: col(glowH, dark ? 0.95 : 0.85, dark ? 0.55 : 0.62),
      edge: col(edgeH, dark ? 0.9 : 0.55, dark ? 0.62 : 0.82),
      skyA: col(rng.chance(0.5) ? 0.78 : glowH, 0.6, 0.6),
      skyB: col(rng.chance(0.5) ? 0.58 : h + 0.1, 0.55, 0.45),
    };

    const facetas = rng.range(3.0, 6.2);
    const prismas = rng.range(0.6, 1.25);
    const maxLen = rng.range(0.18, 0.42);
    const clusters = rng.int(6, 16);
    const nota = rng.pick(NOTAS);
    const radioKm = Math.round(rng.range(2500, 9000));
    const agujaKm = Math.round(maxLen * radioKm * 0.9);
    const nFacetas = Math.round(facetas * facetas * 12.6 * rng.range(0.9, 1.1));

    // Civilización (la tiramos aquí para poder describir sus estructuras en superficie)
    const civ = rng.weighted([[0, 38], [1, 22], [2, 16], [3, 12], [4, 8], [5, 4]]);
    const warm = vid === 'citrino' || vid === 'ametrino' || (dark && (glowH < 0.15));
    const civC = warm ? rng.pick([col(0.52, 0.9, 0.66), col(0.58, 0.85, 0.7), 0xe8f4ff]) : rng.pick([col(0.12, 1.0, 0.6), col(0.095, 1.0, 0.58), col(0.14, 0.95, 0.62)]);

    const sueloNombre = vid === 'obsidiana' ? 'vidrio volcánico' : vid === 'diamante' ? 'diamante' : 'cristal de ' + V.nombre.toLowerCase();
    const rocas = ['agujas de cristal hexagonales', 'cristales en drusa', rng.pick(['monolitos facetados', 'pinaculos de cuarzo', 'arcos de vidrio'])];
    if (civ >= 2) rocas.push(civ >= 4 ? 'torres de cristal habitadas' : 'cupulas talladas en cristal');
    if (civ === 1) rocas.push('ruinas de vidrio');
    const fauna = rng.chance(0.55) ? [rng.pick(['reptantes de cuarzo', 'pastadores de líquen mineral']), rng.pick(['voladores de alas de mica', 'bandadas de polillas de vidrio'])] : ['ninguna'];

    const atmoCol = col(glowH, 0.55, 0.6);
    return {
      meta: {
        temperatura: Math.round(rng.range(-90, 35)),
        gravedad: +rng.range(0.55, 1.35).toFixed(2),
        duracionDia: +rng.range(9, 70).toFixed(1),
        habitabilidad: Math.round(rng.range(4, 32)),
        radioKm,
        civilizacion: civ,
        atmosfera: rng.pick(['fina, de argón y polvo de cuarzo', 'de neón tenue que zumba entre las facetas', 'tenue y seca, con destellos en suspensión', 'de nitrógeno frío y silicio en suspensión']),
        descripcion: [
          'Un mundo tallado en facetas del tamaño de países: cuando sale el sol, {nombre} se enciende como una lámpara de araña olvidada en el espacio.',
          'Sus llanuras son espejos de ' + V.nombre.toLowerCase() + ' que devuelven el cielo a pedazos; pasear por {lugar} es como caminar por dentro de un caleidoscopio.',
          'Agujas hexagonales más altas que las nubes sobresalen de la corteza. Las mayores atraviesan la atmósfera y se escarchan de estrellas.',
          'El viento solar hace vibrar las facetas y todo el planeta zumba en ' + nota + ', una nota que el ordenador de a bordo tararea sin darse cuenta.',
          'De noche, los cristales devuelven despacio la luz que guardaron durante el día, como quien cuenta una historia antes de dormir.',
          'Visto de cerca, cada faceta tiene vetas, burbujas y pequeños arcoíris atrapados desde hace millones de años.',
          'Aquí las sombras no son negras sino de colores: la luz atraviesa los prismas y pinta el suelo como una vidriera.',
        ],
        lugares: ['el Bosque de Agujas', 'la Faceta Mayor', 'el Valle de los Ecos', 'el Prisma Solitario', 'la Llanura del Espejo Roto', 'las Torres de Cuarzo Viejo', 'el Cráter Caleidoscopio'],
        leyendas: [
          'Dicen que en {lugar} hay un cristal que guarda la luz de una estrella que ya no existe, y que de noche se la enseña a quien sabe esperar.',
          'Una expedición olvidó un tablero de ajedrez en {lugar}; las piezas, de cuarzo, han crecido tanto que ya nadie recuerda a quién le toca mover.',
          'Si golpeas con suavidad la aguja más alta de {lugar}, todo el planeta responde con un acorde. Nadie ha conseguido que suene desafinado.',
          'Los cartógrafos juran que {lugar} tiene una faceta más cada vez que la cuentan.',
          'En {lugar} la luz rebota tantas veces que, según la leyenda, todavía están llegando amaneceres de hace un siglo.',
        ],
        civFrases: [
          'Sus habitantes viven dentro de prismas huecos y se hablan con destellos, como un código morse de colores.',
          'Las ciudades de cristal de {lugar} se encienden al anochecer, y desde órbita parecen una constelación que se ha caído.',
          'Su deporte nacional consiste en hacer rebotar un rayo de sol por veinte facetas hasta una diana. Las finales duran semanas.',
          'Afinan sus casas como instrumentos: cada barrio vibra en su propia nota y la capital suena en ' + nota + '.',
          'Guardan sus archivos grabados dentro de los cristales; leerlos requiere una linterna, paciencia y buena vista.',
        ],
        extras: {
          'Variante': V.nombre,
          'Altura de las agujas': `${fmt(agujaKm)} km`,
          'Facetas catalogadas': fmt(nFacetas),
          'Nota de resonancia': nota.charAt(0).toUpperCase() + nota.slice(1),
        },
        superficie: {
          caminable: true,
          plataforma: null,
          suelo: sueloNombre,
          paleta: [pal.deep, pal.base, pal.alt, pal.light, pal.edge],
          rugosidad: +rng.range(0.45, 0.7).toFixed(2),
          relieve: +(0.3 + maxLen * 1.2).toFixed(2),
          biomas: ['llanura facetada', 'bosque de agujas', rng.pick(['valle de ecos', 'campo de drusas', 'cañón de espejos']), rng.pick(['meseta prismática', 'lago de vidrio'])],
          liquido: rng.chance(0.3) ? { tipo: 'agua cristalina', color: col(h + 0.05, 0.5, 0.45), nivel: 0.15 } : null,
          cielo: { dia: col(glowH, 0.35, 0.55), horizonte: col(glowH + 0.04, 0.5, 0.8), noche: col(0.72, 0.5, 0.05), estrellasDeDia: true },
          niebla: { color: col(glowH, 0.3, 0.78), densidad: +rng.range(0.08, 0.25).toFixed(2) },
          luzAmbiente: col(h, 0.4, 0.3),
          emisivo: { color: pal.glow, intensidad: +(dark ? 0.8 : 0.5).toFixed(2) },
          flora: rng.chance(0.45) ? ['liquenes de cuarzo', 'cristales que crecen como arbustos'] : ['cristales que crecen como arbustos'],
          rocas,
          particulas: ['chispas de luz (destellos)', 'polvo de cuarzo'],
          clima: [rng.pick(['viento que canta entre las agujas', 'niebla irisada al amanecer', 'calima de arcoíris rotos'])],
          sonido: ['zumbido cristalino', rng.pick(['campanillas lejanas', 'ecos que tardan en volver'])],
          fauna,
          vida: fauna[0] === 'ninguna' ? 0 : +rng.range(0.08, 0.3).toFixed(2),
        },
      },
      visual: {
        variante: vid,
        pal,
        dark,
        irid: V.irid * rng.range(0.8, 1.2),
        bi: V.bi ? 1 : 0,
        facetas,
        tiltF: rng.range(0.14, 0.32),
        alturaF: rng.range(0.018, 0.045),
        prismas,
        maxLen,
        clusters,
        glowK: rng.range(0.8, 1.25),
        civColor: civC,
        atmo: { color: atmoCol, strength: dark ? 0.35 : rng.range(0.45, 0.65), shell: 1.1 },
        rings: 0.18,
        ringHue: glowH,
        spin: rng.range(0.035, 0.075),
        seedOff: [rng.range(-40, 40), rng.range(-40, 40), rng.range(-40, 40)],
      },
    };
  },

  *build(v, ctx) { // los yield reparten la construcción en trozos cortos (generatePlanetPorPasos)
    const { THREE } = ctx;
    const rng = ctx.rng;
    const nivel = ctx.detail.nivel;
    const C = (h) => new THREE.Color(h);
    const P = v.pal;

    // ---------- GLSL común de facetas ----------
    const FACET = /* glsl */`
uniform vec3 uSeed;uniform float uScale;uniform float uTilt;uniform float uH;
vec3 vorNear(vec3 p){
  vec3 b=floor(p),f=fract(p);vec3 mg=vec3(0.0);float md=8.0;
  for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec3 g=vec3(float(i),float(j),float(k));vec3 r=g+hash33(b+g)-f;float d=dot(r,r);
    if(d<md){md=d;mg=g;}
  }
  return b+mg+hash33(b+mg);
}
vec3 facetN(vec3 cc,out float R0){
  vec3 dc=normalize(cc-uSeed);
  vec3 tl=hash33(cc*1.37+3.1)*2.0-1.0;tl-=dc*dot(tl,dc);
  R0=1.0+uH*(hash13(cc*2.11+1.7)-0.5);
  return normalize(dc+uTilt*tl);
}`;

    const VERT = /* glsl */`
${ctx.NOISE_GLSL}
${FACET}
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vM0;varying vec3 vM1;varying vec3 vM2;
void main(){
  vec3 d=normalize(position);
  vec3 cc=vorNear(d*uScale+uSeed);
  float R0;vec3 np=facetN(cc,R0);
  vec3 dc=normalize(cc-uSeed);
  float t=R0*dot(dc,np)/max(dot(d,np),0.6);
  vObj=d;
  vM0=modelMatrix[0].xyz;vM1=modelMatrix[1].xyz;vM2=modelMatrix[2].xyz;
  vec4 w=modelMatrix*vec4(d*t,1.0);vWorldPos=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;

    const FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;
uniform vec3 uDeep;uniform vec3 uBase;uniform vec3 uLight;uniform vec3 uAlt;uniform vec3 uGlow;uniform vec3 uEdge;uniform vec3 uSkyA;uniform vec3 uSkyB;
uniform float uIrid;uniform float uDark;uniform float uBi;uniform float uGlowK;uniform float uCiv;uniform vec3 uCivColor;uniform float uFire;
uniform vec3 uClD[16];uniform float uClR[16];uniform int uNCl;
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vM0;varying vec3 vM1;varying vec3 vM2;
${ctx.NOISE_GLSL}
${ctx.LIGHT_GLSL}
${ctx.CITY_GLSL}
${FACET}
vec3 vorB(vec3 p,out vec3 cc){
  vec3 b=floor(p),f=fract(p);vec3 mr=vec3(0.0),mg=vec3(0.0);float md=8.0;
  for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec3 g=vec3(float(i),float(j),float(k));vec3 r=g+hash33(b+g)-f;float d=dot(r,r);
    if(d<md){md=d;mr=r;mg=g;}
  }
  float bd=8.0;
  for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec3 g=mg+vec3(float(i),float(j),float(k));vec3 r=g+hash33(b+g)-f;vec3 dr=r-mr;
    if(dot(dr,dr)>1e-5)bd=min(bd,dot(0.5*(mr+r),normalize(dr)));
  }
  cc=b+mg+hash33(b+mg);
  return vec3(sqrt(md),bd,hash13(b+mg));
}
vec3 film(float x){return 0.5+0.5*cos(6.28318*(x+vec3(0.0,0.33,0.67)));}
vec3 skyEnv(vec3 R,vec3 L,float n,float n2){
  float s=max(dot(R,L),0.0);n=n*0.5+0.5;n2=n2*0.5+0.5;
  vec3 c=mix(uSkyB,uSkyA,smoothstep(0.3,0.8,n))*(0.02+0.42*n*n*n)*(0.6+0.8*n2);
  c+=uLightColor*(pow(max(s,0.0),8.0)*0.08+pow(max(s,0.0),60.0)*0.5+pow(max(s,0.0),900.0)*4.0);
  return c;
}
void main(){
  vec3 n=normalize(vObj);
  vec3 cc;vec3 vb=vorB(n*uScale+uSeed,cc);
  float id=vb.z;
  float R0;vec3 np=facetN(cc,R0);
  mat3 M=mat3(vM0,vM1,vM2);
  vec3 N=normalize(M*np);
  vec3 Ns=normalize(M*n);
  vec3 L=normalize(uLightDir);
  vec3 V=normalize(cameraPosition-vWorldPos);
  float NdL=dot(N,L);float ndl=max(NdL,0.0);
  float NdV=max(dot(N,V),0.0);
  float sl=dot(Ns,L);
  float day=smoothstep(-0.10,0.20,sl);
  float night=1.0-smoothstep(-0.22,0.05,sl);

  // drusas: campos luminosos donde brotan los cúmulos de agujas
  float druse=0.0;
  for(int i=0;i<16;i++){
    if(i>=uNCl)break;
    druse=max(druse,smoothstep(cos(uClR[i]*1.7),cos(uClR[i]*0.25),dot(n,uClD[i])));
  }

  // rdo: vista refractada hacia dentro, en espacio objeto; R: reflejo
  vec3 rd=refract(-V,N,0.66),rdo=normalize(vec3(dot(vM0,rd),dot(vM1,rd),dot(vM2,rd))),R=reflect(-V,N),sd=uSeed*0.37;
  // zo: zonas de dos colores; ve: velos; ci1 y ci2: cielo reflejado; re: dónde hay ciudades
  ${ctx.ruidosGLSL([['zo', 'n*1.5+uSeed*0.11', 1, '', 'uBi>0.5'], ['ve', 'n*uScale*1.4+rdo*0.35', 3], ['ci1', 'R*1.6+uSeed*0.05'], ['ci2', 'R*4.1-uSeed*0.03'], ['re', 'n*2.1+sd', 1, '', 'uCiv>0.5']])}
  ${ctx.celdasGLSL([['vi', '(n+rdo*0.07)*uScale*2.3+uSeed*1.7'], ['vd', 'n*40.0+sd', 'uCiv>0.5']])}

  // cuerpo del cristal
  float hId=hash13(cc*5.3+0.7);
  vec3 body=mix(uDeep,uBase,0.12+0.88*hId);
  if(uBi>0.5){float zone=smoothstep(-0.12,0.12,zo+0.4*(hId-0.5));body=mix(body,uAlt*mix(0.55,1.1,hId),zone);}
  else body=mix(body,uAlt,step(0.84,hash13(cc*3.7))*0.7);
  float zoning=(0.5+0.5*sin(vb.y*42.0+hId*6.28))*smoothstep(0.02,0.1,vb.y);
  body*=0.9+0.2*zoning;
  body=mix(body,uLight,druse*0.3);

  // vetas internas vistas con paralaje
  float inner=smoothstep(0.08,0.0,vi.y-vi.x);
  float veil=ve*0.5+0.5;

  // luz transmitida: las facetas de cara al sol se encienden por dentro
  vec3 trans=body*(0.04+1.0*ndl)*day;
  trans+=mix(body,uLight,0.55)*pow(max(ndl,0.0),5.0)*0.45*day;
  trans+=mix(body,uLight,0.4)*inner*0.10*day*(0.25+ndl);
  trans*=uLightColor*(1.0-0.9*uDark);

  // reflejo del cielo (cada faceta, un color) y destello del sol
  float F0=mix(0.05,0.10,uDark);
  float F=F0+(1.0-F0)*pow(max(1.0-NdV,0.0),5.0);
  vec3 fl=film(id*2.7+NdV*1.3+veil*0.6);
  vec3 env=skyEnv(R,L,ci1,ci2)*max(mix(vec3(1.0),fl*1.5,uIrid),0.0);
  float up=smoothstep(-0.1,0.25,dot(R,Ns));
  env=mix(body*0.25*day,env,up);
  vec3 refl=env*(F*1.1+0.05+0.35*uDark)*mix(0.45,1.0,day);
  vec3 H=normalize(L+V);
  vec3 tg=normalize(cross(N,Ns+vec3(0.0,0.001,0.0)));
  float nh=max(dot(N,H),0.0);
  float nhR=max(dot(normalize(N+tg*uFire),H),0.0),nhB=max(dot(normalize(N-tg*uFire),H),0.0);
  vec3 lobe=vec3(pow(max(nhR,0.0),180.0),pow(max(nh,0.0),180.0),pow(max(nhB,0.0),180.0))*1.5+vec3(pow(max(nhR,0.0),30.0),pow(max(nh,0.0),30.0),pow(max(nhB,0.0),30.0))*0.10;
  vec3 flash=mix(vec3(1.0),uLight*1.3,0.35)*uLightColor*lobe*mix(vec3(1.0),fl*1.4,0.6*uIrid)*step(0.0,NdL)*day;
  vec3 gc=floor(n*380.0);vec3 gn=normalize(Ns+(hash33(gc)-0.5)*1.2);
  float glint=pow(max(dot(reflect(-L,gn),V),0.0),40.0)*step(0.94,hash13(gc+7.0))*day*1.4;

  // aristas que brillan por dentro y luz guardada del día
  float edge=smoothstep(0.035,0.0,vb.y);
  float edgeW=smoothstep(0.15,0.0,vb.y);
  float pulse=0.6+0.4*sin(uTime*0.35+id*37.0);
  vec3 eCol=mix(uGlow,uEdge,edge*edge);
  vec3 emis=eCol*edge*(0.14+0.8*night)*uGlowK;
  emis+=uGlow*edgeW*(0.03+0.16*night)*uGlowK;
  emis+=mix(uGlow,uLight,0.5)*uLightColor*edge*0.12*day*(0.3+ndl);
  emis+=uGlow*inner*(0.02+0.18*night)*uGlowK;
  float store=0.03+0.10*hId+0.35*step(0.88,hash13(cc*7.7));
  emis+=mix(uGlow,body*2.0,0.35)*store*night*pulse*uGlowK*(0.6+0.8*veil);
  emis+=uGlow*druse*(0.06+0.45*night)*uGlowK*(0.7+0.3*sin(uTime*0.6+id*11.0));
  // ciudades de cristal: guirnaldas de luz a lo largo de las aristas y salones encendidos
  float city=0.0;
  if(uCiv>0.5){
    float reg=re*0.5+0.5;
    float thr=0.74-uCiv*0.06;
    float area=smoothstep(thr,thr+0.10,reg);
    float dots=smoothstep(0.36,0.08,vd.x)*step(0.4,vd.z);
    float along=smoothstep(0.12,0.0,vb.y);
    if(uCiv<1.5){city=dots*step(0.9,vd.z)*area*0.5;}
    else{
      city=area*(dots*along*2.2+dots*0.45);
      city+=area*along*0.25*step(2.5,uCiv);
      city+=civLights(n,uCiv,sd)*0.35*step(2.5,uCiv)*area;
      city*=1.0+0.4*step(3.5,uCiv);
    }
  }
  emis+=uCivColor*city*night*1.6;

  vec3 col=trans+refl+flash+uLightColor*glint+emis+body*0.012;
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}`;

    const seedOff = new THREE.Vector3(...v.seedOff);
    const clusters = [];
    for (let i = 0; i < Math.min(16, v.clusters); i++) clusters.push({ d: new THREE.Vector3(...rng.dir()), r: rng.range(0.06, 0.22), k: rng.range(0.6, 1.6) });
    const totK = clusters.reduce((s, c) => s + c.k, 0);
    const clD = [], clR = [];
    for (let i = 0; i < 16; i++) { const c = clusters[i]; clD.push(c ? c.d.clone() : new THREE.Vector3(0, 1, 0)); clR.push(c ? c.r : 0.001); }
    const uniSurf = {
      uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime,
      uSeed: { value: seedOff }, uScale: { value: v.facetas }, uTilt: { value: v.tiltF }, uH: { value: v.alturaF },
      uDeep: { value: C(P.deep) }, uBase: { value: C(P.base) }, uLight: { value: C(P.light) }, uAlt: { value: C(P.alt) },
      uGlow: { value: C(P.glow) }, uEdge: { value: C(P.edge) }, uSkyA: { value: C(P.skyA) }, uSkyB: { value: C(P.skyB) },
      uIrid: { value: v.irid }, uDark: { value: v.dark }, uBi: { value: v.bi }, uGlowK: { value: v.glowK },
      uCiv: { value: v.civ }, uCivColor: { value: C(v.civColor) },
      uClD: { value: clD }, uClR: { value: clR }, uNCl: { value: clusters.length }, uFire: { value: v.variante === 'diamante' ? 0.09 : v.dark ? 0.05 : 0.025 },
    };
    yield 'superficie'; const icoDetail = nivel === 'alta' ? 48 : nivel === 'media' ? 26 : 12;
    const geo = ctx.track(yield* ctx.icoesfera(1, icoDetail));
    const mat = ctx.track(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: uniSurf }));
    const surf = new THREE.Mesh(geo, mat);
    surf.name = 'superficie-cristal';

    const root = new THREE.Group();
    root.add(surf);

    yield 'drusas';
    // ---------- Drusas de prismas hexagonales ----------
    const prismGeo = (() => {
      const pos = [], nor = [], up = [];
      const tip = 0.24, Hb = 1 - tip, y0 = -0.06;
      const tri = (a, b, c, out) => {
        const ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ac = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        let nx = ab[1] * ac[2] - ab[2] * ac[1], ny = ab[2] * ac[0] - ab[0] * ac[2], nz = ab[0] * ac[1] - ab[1] * ac[0];
        if (nx * out[0] + ny * out[1] + nz * out[2] < 0) { [b, c] = [c, b]; nx = -nx; ny = -ny; nz = -nz; }
        const l = Math.hypot(nx, ny, nz) || 1;
        for (const p of [a, b, c]) { pos.push(p[0], p[1], p[2]); nor.push(nx / l, ny / l, nz / l); }
      };
      for (let k = 0; k < 6; k++) {
        const a0 = k * Math.PI / 3, a1 = (k + 1) * Math.PI / 3, am = (a0 + a1) / 2;
        const p0 = [Math.cos(a0), y0, Math.sin(a0)], p1 = [Math.cos(a1), y0, Math.sin(a1)];
        const q0 = [Math.cos(a0), Hb, Math.sin(a0)], q1 = [Math.cos(a1), Hb, Math.sin(a1)];
        const out = [Math.cos(am), 0, Math.sin(am)];
        tri(p0, p1, q1, out); tri(p0, q1, q0, out);
        tri(q0, q1, [0, 1, 0], [Math.cos(am), 0.9, Math.sin(am)]);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      return g;
    })();
    ctx.track(prismGeo);

    const baseCount = nivel === 'alta' ? 820 : nivel === 'media' ? 460 : 120;
    const count = Math.max(40, Math.round(baseCount * v.prismas));
    const PVERT = /* glsl */`
attribute float aSeed;
varying vec3 vN;varying vec3 vWP;varying vec3 vLoc;varying float vSeed;varying vec3 vCW;varying float vRad;varying vec3 vAxis;
void main(){
  mat3 m=mat3(instanceMatrix);
  vec3 nn=normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
  vN=normalize(mat3(modelMatrix)*(m*nn));
  vAxis=normalize(mat3(modelMatrix)*m[1]);
  vec4 w=modelMatrix*instanceMatrix*vec4(position,1.0);
  vWP=w.xyz;vLoc=position;vSeed=aSeed;
  vCW=(modelMatrix*vec4(0.0,0.0,0.0,1.0)).xyz;vRad=length(modelMatrix[0].xyz);
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
    const PFRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;
uniform vec3 uDeep;uniform vec3 uBase;uniform vec3 uLight;uniform vec3 uAlt;uniform vec3 uGlow;uniform vec3 uEdge;uniform vec3 uSkyA;uniform vec3 uSkyB;
uniform float uIrid;uniform float uDark;uniform float uBi;uniform float uGlowK;uniform float uCiv;uniform vec3 uCivColor;uniform vec3 uSeed;
varying vec3 vN;varying vec3 vWP;varying vec3 vLoc;varying float vSeed;varying vec3 vCW;varying float vRad;varying vec3 vAxis;
${ctx.NOISE_GLSL}
vec3 film(float x){return 0.5+0.5*cos(6.28318*(x+vec3(0.0,0.33,0.67)));}
float shadowP(vec3 P,vec3 L){vec3 d=P-vCW;float t=dot(d,L);float r=length(d-t*L)/vRad;return t<0.0?smoothstep(0.93,1.06,r):1.0;}
vec3 skyEnv(vec3 R,vec3 L){
  float s=max(dot(R,L),0.0);
  float n=snoise(R*1.6+uSeed*0.05)*0.5+0.5;
  vec3 c=mix(uSkyB,uSkyA,smoothstep(0.3,0.8,n))*(0.06+0.32*n*n);
  c+=uLightColor*(pow(max(s,0.0),8.0)*0.08+pow(max(s,0.0),60.0)*0.5+pow(max(s,0.0),900.0)*4.0);
  return c;
}
void main(){
  vec3 N=normalize(vN);vec3 L=normalize(uLightDir);vec3 V=normalize(cameraPosition-vWP);
  float y=clamp(vLoc.y,0.0,1.0);
  float lit=shadowP(vWP,L);
  float NdL=dot(N,L);float NdV=max(dot(N,V),0.0);
  vec3 body=mix(uBase,uLight,0.15+0.45*y*y);
  if(uBi>0.5)body=mix(body,uAlt*(0.6+0.6*y),step(0.5,fract(vSeed*7.3)));
  body=mix(body,uLight,0.25*step(0.85,vSeed));
  float a=atan(vLoc.z,vLoc.x+1e-7)/1.0471976;float e=abs(fract(a)-0.5)*2.0;
  float edgeV=smoothstep(0.86,0.99,e)*step(vLoc.y,0.755);
  float tipLine=smoothstep(0.03,0.0,abs(vLoc.y-0.76));
  float ndl=max(NdL,0.0);
  vec3 diff=(body*(0.10+0.95*ndl)+mix(body,uLight,0.5)*pow(max(ndl,0.0),4.0)*0.4)*lit*uLightColor*(1.0-0.85*uDark);
  diff+=body*0.10*lit*uLightColor*(1.0-uDark);
  vec3 R=reflect(-V,N);
  float F=0.08+0.92*pow(max(1.0-NdV,0.0),4.0);
  vec3 fl=film(vSeed*3.1+NdV*1.2+y*0.4);
  vec3 env=skyEnv(R,L)*max(mix(vec3(1.0),fl*1.4,uIrid),0.0);
  vec3 refl=env*(F*1.2+0.12+0.25*uDark)*mix(0.35,1.0,lit);
  vec3 H=normalize(L+V);float nh=max(dot(N,H),0.0);
  vec3 spec=uLightColor*(pow(max(nh,0.0),90.0)*2.4+pow(max(nh,0.0),14.0)*0.15)*lit*step(0.0,NdL)*mix(vec3(1.0),fl*1.3,0.5*uIrid);
  float night=1.0-lit;
  float pulse=0.7+0.3*sin(uTime*0.5+vSeed*40.0);
  vec3 emis=uGlow*(0.04+pow(abs(y),2.0))*(0.22+1.0*night)*pulse*uGlowK;
  emis+=mix(uGlow,uEdge,0.5)*(edgeV+tipLine)*(0.25+0.9*night)*0.8*uGlowK;
  emis+=uGlow*pow(max(1.0-NdV,0.0),3.0)*0.45*uGlowK;
  // torres habitadas: ventanas en franjas
  float inhab=step(vSeed,0.08*uCiv)*step(1.5,uCiv);
  float win=step(0.55,fract(vLoc.y*46.0))*step(0.35,fract(a*2.0+0.25))*step(vLoc.y,0.72)*step(0.04,vLoc.y);
  win*=step(0.35,hash13(floor(vec3(vLoc.y*46.0,a*2.0,vSeed*100.0))));
  emis+=uCivColor*win*inhab*(0.2+1.4*night);
  gl_FragColor=vec4(diff+refl+spec+emis,1.0);
  #include <colorspace_fragment>
}`;
    const pMat = ctx.track(new THREE.ShaderMaterial({ vertexShader: PVERT, fragmentShader: PFRAG, uniforms: uniSurf }));
    const im = new THREE.InstancedMesh(prismGeo, pMat, count);
    const aSeed = new Float32Array(count);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qt = new THREE.Quaternion(), sc = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    const tmp = new THREE.Vector3(), tA = new THREE.Vector3(), tB = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      if (i % 250 === 249) yield 'drusas';
      let d, axis, len;
      if (rng() < 0.12) { // agujas sueltas
        d = new THREE.Vector3(...rng.dir());
        axis = d.clone().add(tmp.set(...rng.dir()).multiplyScalar(0.25)).normalize();
        len = v.maxLen * (0.06 + 0.18 * Math.pow(rng(), 2));
      } else {
        let x = rng() * totK, c = clusters[0];
        for (const cl of clusters) { if ((x -= cl.k) <= 0) { c = cl; break; } }
        // punto dentro del casquete del cúmulo
        tA.set(...rng.dir()).cross(c.d).normalize();
        const ang = c.r * Math.sqrt(rng());
        d = c.d.clone().applyAxisAngle(tA, ang).normalize();
        const off = ang / c.r; // 0 centro … 1 borde
        tB.copy(d).sub(c.d);
        axis = d.clone().addScaledVector(tB, rng.range(2.0, 5.0)).add(tmp.set(...rng.dir()).multiplyScalar(0.18)).normalize();
        len = v.maxLen * (0.10 + 0.90 * Math.pow(rng(), 1.9)) * (1.0 - 0.6 * off) * (0.55 + 0.45 * c.k / 1.6) + 0.015;
      }
      const rad = Math.max(0.005, len * rng.range(0.09, 0.15));
      q.setFromUnitVectors(Y, axis);
      qt.setFromAxisAngle(Y, rng() * Math.PI);
      q.multiply(qt);
      m4.compose(d.multiplyScalar(0.985), q, sc.set(rad, len, rad));
      im.setMatrixAt(i, m4);
      aSeed[i] = rng();
    }
    im.instanceMatrix.needsUpdate = true;
    prismGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(aSeed, 1));

    im.name = 'agujas';
    im.frustumCulled = false;
    ctx.track(im);
    root.add(im);

    // ---------- Destellos: estrellitas de cuatro puntas donde una faceta pilla el sol ----------
    const nSp = nivel === 'alta' ? 700 : nivel === 'media' ? 400 : 90;
    const spPos = new Float32Array(nSp * 3), spN = new Float32Array(nSp * 3), spPh = new Float32Array(nSp);
    for (let i = 0; i < nSp; i++) {
      const d = new THREE.Vector3(...rng.dir());
      const nn = d.clone().add(tmp.set(...rng.dir()).multiplyScalar(0.45)).normalize();
      spPos.set([d.x * (1 + v.alturaF * 0.55 + 0.006), d.y * (1 + v.alturaF * 0.55 + 0.006), d.z * (1 + v.alturaF * 0.55 + 0.006)], i * 3);
      spN.set([nn.x, nn.y, nn.z], i * 3);
      spPh[i] = rng();
    }
    const spGeo = ctx.track(new THREE.BufferGeometry());
    spGeo.setAttribute('position', new THREE.BufferAttribute(spPos, 3));
    spGeo.setAttribute('aN', new THREE.BufferAttribute(spN, 3));
    spGeo.setAttribute('aPh', new THREE.BufferAttribute(spPh, 1));
    const spMat = ctx.track(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uTint: { value: C(P.light) }, uSize: { value: 0.32 } },
      vertexShader: /* glsl */`
uniform vec3 uLightDir;uniform float uTime;uniform float uSize;
attribute vec3 aN;attribute float aPh;varying float vI;
void main(){
  vec4 w=modelMatrix*vec4(position,1.0);
  vec3 Nw=normalize(mat3(modelMatrix)*aN);
  vec3 rad=normalize(mat3(modelMatrix)*position);
  vec3 L=normalize(uLightDir);vec3 V=normalize(cameraPosition-w.xyz);
  float sp=pow(max(dot(reflect(-L,Nw),V),0.0),28.0);
  float day=smoothstep(0.02,0.25,dot(rad,L))*step(0.05,dot(rad,V));
  float tw=0.55+0.45*sin(uTime*(0.8+aPh)+aPh*40.0);
  vI=sp*day*tw;
  vec4 mv=viewMatrix*w;
  mxPunto(vI>0.02?uSize*(0.45+0.8*vI)*(300.0/-mv.z):0.0,1.0,1e3);
  gl_Position=projectionMatrix*mv;
}`,
      fragmentShader: /* glsl */`
uniform vec3 uLightColor;uniform vec3 uTint;varying float vI;
void main(){
  vec2 d=abs(gl_PointCoord-0.5);
  float a=exp(-d.x*70.0)*exp(-d.y*7.0)+exp(-d.y*70.0)*exp(-d.x*7.0)+exp(-dot(d,d)*160.0)*0.9;
  vec3 c=mix(vec3(1.0),uTint,0.35)*uLightColor*a*vI*1.6;
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`,
    }));
    const sparks = new THREE.Points(spGeo, spMat);
    sparks.name = 'destellos';
    sparks.renderOrder = 3;
    sparks.frustumCulled = false;
    root.add(sparks);

    return { root, mesh: surf };
  },
};

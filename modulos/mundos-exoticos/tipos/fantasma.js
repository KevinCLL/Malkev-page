// Planeta fantasma · equipo D (rarezas cósmicas)
// Un mundo de materia oscura: casi invisible. Solo se ve un borde de Fresnel, volutas que giran dentro
// (raymarching dentro del propio fragment), las estrellas de detrás a través del cuerpo, un anillo de
// destellos y arcos de lente gravitatoria alrededor del limbo y un ciclo lento de aparición.
// Subvariantes: Espectral azul, Neblina violeta, Eclipse (disco negro con corona) y Espejismo (casi solo lente).
export default {
  id: 'fantasma',
  nombre: 'Planeta fantasma',
  familia: 'cosmico',
  zonas: ['interior', 'habitable', 'exterior'],
  peso: 7,
  descripcionCorta: 'Materia oscura con forma de mundo: solo se le ve el borde y las estrellas que dobla a su alrededor.',
  epitetos: ['Invisible', 'de Bruma', 'Espectral', 'del Umbral', 'Translúcido', 'del Eco', 'Tenue', 'Callado'],
  radioKm: [3000, 11000],
  lunas: [0, 3],
  lunaPesos: { exotica: 4, helada: 3, cristal: 2, rocosa: 1 },
  civilizacion: [58, 18, 10, 7, 4, 3],

  spec(rng, base) {
    const col = base.col;
    const variante = rng.weighted([['espectral', 4], ['neblina', 3], ['eclipse', 3], ['espejismo', 2]]);
    const NOMBRE = { espectral: 'Espectral azul', neblina: 'Neblina violeta', eclipse: 'Eclipse', espejismo: 'Espejismo' };
    const civW = [58, 18, 10, 7, 4, 3];
    const civNivel = rng.weighted(civW.map((w, i) => [i, w]));

    // ---------- Paleta ----------
    let h, colA, colB, rim, ring, arc, corona, civColor, mode;
    if (variante === 'espectral') {
      h = rng.pick([0.5, 0.53, 0.56, 0.58, 0.61, 0.66, 0.72]);
      colA = col(h, 0.8, 0.55); colB = col(h + rng.range(0.03, 0.1), 0.65, 0.74); rim = col(h - 0.015, 0.85, 0.66);
      ring = col(h + 0.02, 0.45, 0.86); arc = col(h + 0.06, 0.3, 0.9); corona = col(h, 0.75, 0.6);
      civColor = col(rng.pick([0.13, 0.5, 0.45]), 0.85, 0.7);
      mode = rng.weighted([[0, 3], [1, 4], [2, 2]]);
    } else if (variante === 'neblina') {
      h = rng.pick([0.71, 0.74, 0.77, 0.8, 0.84, 0.88]);
      colA = col(h, 0.7, 0.56); colB = col(h + rng.range(0.05, 0.12), 0.6, 0.72); rim = col(h - 0.04, 0.65, 0.74);
      ring = col(h - 0.05, 0.35, 0.86); arc = col(h + 0.1, 0.3, 0.88); corona = col(h, 0.7, 0.62);
      civColor = col(rng.pick([0.12, 0.92, 0.5]), 0.8, 0.72);
      mode = rng.weighted([[2, 5], [1, 3], [0, 2]]);
    } else if (variante === 'eclipse') {
      h = rng.pick([0.09, 0.11, 0.06, 0.0, 0.52, 0.78, 0.14]);
      const sat = rng.chance(0.2) ? 0.15 : 0.85;
      colA = col(h, sat * 0.8, 0.45); colB = col(h + 0.05, sat * 0.6, 0.6); rim = col(h, sat, 0.7);
      ring = col(h + 0.02, sat * 0.6, 0.86); arc = col(h + 0.04, 0.25, 0.9); corona = col(h, sat, 0.6);
      civColor = col(h + 0.05, 0.7, 0.75);
      mode = 1;
    } else { // espejismo
      h = rng.pick([0.58, 0.62, 0.55, 0.75, 0.66, 0.1]);
      colA = col(h, 0.7, 0.5); colB = col(h + 0.08, 0.6, 0.68); rim = col(h, 0.6, 0.75);
      ring = col(h, 0.3, 0.88); arc = col(h + 0.03, 0.2, 0.92); corona = col(h, 0.5, 0.65);
      civColor = col(0.14, 0.8, 0.72);
      mode = rng.weighted([[0, 3], [1, 2]]);
    }

    const fadePeriod = rng.range(45, 95);
    const visual = {
      variante,
      colA, colB, rim, ring, arc, corona,
      mode,
      dens: variante === 'neblina' ? rng.range(0.6, 0.85) : variante === 'eclipse' ? rng.range(0.5, 0.8) : variante === 'espejismo' ? rng.range(0.12, 0.2) : rng.range(0.9, 1.35),
      freq: rng.range(1.6, 3.0),
      sharp: variante === 'neblina' ? rng.range(2.6, 3.6) : rng.range(5.0, 7.0),
      twist: rng.range(1.5, 4.5) * rng.sign(),
      spinIn: rng.range(0.05, 0.13) * rng.sign(),
      arms: rng.int(2, 4),
      wind: rng.range(2.0, 4.5),
      rimPow: variante === 'neblina' ? rng.range(1.8, 2.6) : rng.range(2.4, 3.6),
      rimI: variante === 'espejismo' ? rng.range(0.5, 0.8) : rng.range(0.9, 1.3),
      alpha: variante === 'eclipse' ? 1 : variante === 'espejismo' ? rng.range(0.55, 0.75) : variante === 'neblina' ? rng.range(0.18, 0.3) : rng.range(0.1, 0.2),
      ringR: rng.range(1.05, 1.12),
      ringW: rng.range(0.01, 0.022),
      ringI: variante === 'espejismo' ? rng.range(1.1, 1.5) : variante === 'eclipse' ? rng.range(0.5, 0.8) : rng.range(0.45, 0.75),
      arcI: variante === 'espejismo' ? rng.range(1.2, 1.7) : rng.range(0.6, 1.0),
      arcP: variante === 'espejismo' ? 0.75 : rng.range(0.35, 0.6),
      sparkP: rng.range(0.25, 0.5),
      sparkI: rng.range(0.8, 1.3),
      coronaI: variante === 'eclipse' ? rng.range(0.8, 1.2) : variante === 'neblina' ? rng.range(0.25, 0.4) : rng.range(0.12, 0.25),
      coronaFall: variante === 'eclipse' ? rng.range(4.5, 7.0) : rng.range(9.0, 13.0),
      glowI: variante === 'neblina' ? rng.range(0.35, 0.55) : rng.range(0.18, 0.32),
      arcRot: rng.range(0.0015, 0.004) * rng.sign(),
      stars: variante === 'espejismo' ? 1 : variante === 'espectral' ? 0.6 : 0.3,
      fadePeriod, fadePhase: rng.range(0, Math.PI * 2), fadeDepth: rng.range(0.22, 0.38),
      seedOff: [rng.range(-40, 40), rng.range(-40, 40), rng.range(-40, 40)],
      atmo: null,
      rings: variante === 'eclipse' ? 0 : 0.08,
      ringHue: h,
      extent: 1.15,
      spin: rng.range(0.02, 0.05),
      civColor,
      noOrbitalCiv: false,
    };

    // ---------- Textos ----------
    const ATMOS = {
      espectral: ['de bruma fría que no refleja la luz', 'indetectable (pero huele a lluvia)', 'de neblina azulada sin peso'],
      neblina: ['de niebla violeta sin partículas', 'de vaho lila que no proyecta sombra', 'indetectable salvo por el olor a lavanda'],
      eclipse: ['ninguna medible: solo un borde de luz', 'de oscuridad perfectamente educada', 'de vacío con corona dorada'],
      espejismo: ['ninguna: la luz se curva y sigue de largo', 'de lente pura, sin aire', 'indetectable (los espejos discrepan)'],
    };
    const visib = rng.int(3, 14);
    const meta = {
      temperatura: Math.round(rng.range(-262, -195)),
      gravedad: +rng.range(1.3, 3.4).toFixed(2),
      duracionDia: +rng.range(18, 160).toFixed(1),
      habitabilidad: rng.int(1, 7),
      radioKm: Math.round(rng.range(3000, 11000)),
      atmosfera: rng.pick(ATMOS[variante]),
      civilizacion: civNivel,
      descripcion: [
        '{nombre} está hecho casi por completo de materia oscura: la luz lo atraviesa como si llegara tarde a una cita. Solo su borde, fino como un trazo de tinta, delata que ahí hay un mundo.',
        'Al mirarlo de frente se ven las estrellas de detrás, un poco temblorosas, como reflejadas en un estanque. Dentro giran volutas pálidas que nadie ha conseguido tocar.',
        'Aparece y se desvanece con una paciencia de siglos. Los cartógrafos de la nave lo dibujan a lápiz, por si acaso.',
        'Su gravedad es mucho mayor de lo que aparenta: dobla la luz de las estrellas lejanas y las convierte en un anillo de destellos, como chispas alrededor de una vela que no se ve.',
        'Los instrumentos dicen que tiene masa, temperatura y hasta estaciones. Los ojos dicen que no hay nada. Ambos tienen razón, y eso pone de mal humor al ordenador de a bordo.',
        'Hay quien lo compara con la última página de un libro que todavía no se ha escrito: está ahí, pesa, pero aún no se puede leer.',
        'En {lugar} la niebla interior se arremolina tan despacio que parece una partida de go jugada por dos fantasmas muy educados.',
      ],
      lugares: ['el Velo Norte', 'la Espiral Callada', 'el Mar de Nadie', 'la Orilla del Borde', 'el Ojo Pálido', 'las Corrientes de Eco', 'el Umbral de las Estrellas'],
      leyendas: [
        'Dicen que en {lugar} se oyen pasos sobre un suelo que no existe; si los sigues, te llevan siempre de vuelta a la nave.',
        'Una vieja sonda juró haber aterrizado aquí. Sus registros solo muestran niebla, una partida de solitario a medias y la palabra «hola».',
        'Cada vez que el planeta reaparece, las estrellas de su anillo cambian de sitio, como si alguien reordenara las fichas de un tablero en silencio.',
        'Tuerca jura que, si apagas todas las luces, desde {lugar} alguien saluda con una linterna.',
        'Hay quien cree que es un planeta normal que se quedó dormido y soñó que era transparente.',
      ],
      civFrases: [
        'Sus habitantes encienden faroles de fuego fatuo que aparecen y desaparecen con el planeta: es una ciudad fantasma en el sentido más literal y más simpático.',
        'Se han detectado luces ordenadas en {lugar}: calles, plazas y, curiosamente, algo muy parecido a un cine de verano.',
        'La civilización local se comunica cambiando su propia opacidad. Un saludo cortés dura unos cuarenta minutos.',
        'Nadie ha visto nunca a sus constructores, pero alguien deja las luces encendidas cada noche, como en una casa donde se espera visita.',
        'Sus bibliotecas guardan libros de páginas transparentes; para leerlos hay que ponerlos a contraluz de una estrella.',
      ],
      civDescripcion: [
        'Ni rastro de nadie. Ni siquiera de fantasmas.',
        'Ruinas que solo se ven cuando el planeta está en su punto más visible.',
        'Faroles sueltos que se encienden y se apagan, como si alguien practicara.',
        'Ciudades de luz pálida que flotan dentro de la niebla.',
        'Satélites que orbitan algo que casi no está.',
        'Han aprendido a ser invisibles a voluntad. A veces saludan.',
      ],
      extras: {
        Variante: NOMBRE[variante],
        Visibilidad: `${visib} %`,
        'Ciclo de aparición': `${Math.round(fadePeriod)} min`,
        'Materia oscura': `${rng.range(92, 99.6).toFixed(1)} %`,
      },
    };

    // ---------- Superficie (para explorar a pie) ----------
    const oscuro = col(h, 0.4, 0.06), medio = col(h, 0.45, 0.2), claro = col(h + 0.04, 0.5, 0.45), borde = col(h, 0.6, 0.72);
    const estructuras = ['torres de faroles fatuos', 'cúpulas de bruma', 'arcos de niebla sólida'];
    meta.superficie = {
      caminable: false,
      plataforma: variante === 'eclipse' ? 'disco de sombra compacta que cede al pisar' : 'bruma de materia oscura que se deja pisar',
      suelo: variante === 'eclipse' ? 'sombra sólida' : 'bruma',
      paleta: [oscuro, medio, claro, borde],
      rugosidad: 0.15,
      relieve: variante === 'neblina' ? 0.3 : 0.15,
      biomas: variante === 'eclipse' ? ['llanura de sombra', 'borde de corona', 'pozo de silencio']
        : ['velos de niebla', 'remolinos callados', 'orilla de estrellas'],
      liquido: null,
      cielo: { dia: col(h, 0.35, 0.05), horizonte: borde, noche: col(h, 0.4, 0.02), estrellasDeDia: true },
      niebla: { color: claro, densidad: variante === 'neblina' ? 0.75 : 0.55 },
      luzAmbiente: medio,
      emisivo: { color: rim, intensidad: variante === 'espejismo' ? 0.35 : 0.55 },
      flora: [],
      rocas: ['monolitos de volutas solidificadas', 'arcos de luz curvada', 'piedras que solo se ven de reojo'].concat(civNivel >= 2 ? estructuras.slice(0, 2) : []),
      particulas: ['destellos de lente', 'luces flotantes'],
      clima: ['niebla que aparece y se desvanece', 'auroras pálidas'],
      sonido: ['silencio con eco', 'campanillas lejanas'],
      fauna: ['medusas espectrales', 'bandadas de luces tímidas'],
      vida: +rng.range(0.06, 0.18).toFixed(2),
      civEstructuras: estructuras,
    };
    return { meta, visual };
  },

  build(v, ctx) {
    const { THREE } = ctx;
    const nivel = ctx.detail.nivel;
    const seg = ctx.detail.seg;
    const STEPS = nivel === 'alta' ? 26 : nivel === 'media' ? 16 : 7;
    const eclipse = v.variante === 'eclipse';
    const root = new THREE.Group();
    const C = (hex) => new THREE.Color(hex);
    const uFade = { value: 1 };
    const uSeed = { value: new THREE.Vector3(...v.seedOff) };

    const VERT = /* glsl */`
      varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;varying vec3 vCamObj;varying vec3 vViewPos;varying vec3 vCenterV;varying float vScale;
      void main(){
        vObj=position;
        vCenterV=(modelViewMatrix*vec4(0.0,0.0,0.0,1.0)).xyz;
        vScale=length(modelMatrix[0].xyz);
        vViewPos=(modelViewMatrix*vec4(position,1.0)).xyz;
        vWorldN=normalize(mat3(modelMatrix)*normal);
        vec4 w=modelMatrix*vec4(position,1.0);vWorldPos=w.xyz;
        vec3 d=cameraPosition-modelMatrix[3].xyz;
        float s2=dot(modelMatrix[0].xyz,modelMatrix[0].xyz);
        vCamObj=vec3(dot(modelMatrix[0].xyz,d),dot(modelMatrix[1].xyz,d),dot(modelMatrix[2].xyz,d))/s2;
        gl_Position=projectionMatrix*viewMatrix*w;
      }`;

    const FRAG = /* glsl */`
      uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform float uFade;uniform vec3 uSeed;
      uniform vec3 uColA;uniform vec3 uColB;uniform vec3 uRim;uniform vec3 uCivColor;
      uniform float uMode;uniform float uDens;uniform float uFreq;uniform float uTwist;uniform float uSpinIn;
      uniform float uArms;uniform float uWind;uniform float uRimPow;uniform float uRimI;uniform float uAlpha;
      uniform float uEclipse;uniform float uCiv;uniform float uStars;uniform float uSharp;uniform vec3 uArcCol;uniform float uArcRot;
      varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;varying vec3 vCamObj;varying vec3 vViewPos;varying vec3 vCenterV;varying float vScale;
      ${ctx.NOISE_GLSL}
      ${ctx.LIGHT_GLSL}
      ${ctx.CITY_GLSL}
      mat2 rot2(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
      float hh(float x){return fract(sin(x*127.1+311.7)*43758.5453);}
      // estrellas "fantasma": imágenes de lente dentro del disco (rejilla polar en espacio de vista)
      float lensStars(){
        vec3 D=normalize(vViewPos);
        float tc=dot(vCenterV,D);
        vec3 off=D*tc-vCenterV;
        float b=length(off)/vScale;
        float ang=atan(off.y,off.x+1e-7)/6.2831853+0.5-uTime*uArcRot*1.5;
        float rr=sqrt(b);
        float nr=12.0;
        float ri=floor(rr*nr);
        float fr=fract(rr*nr);
        float na=floor(10.0+ri*7.0);
        float ai=floor(ang*na);
        float fa=fract(ang*na);
        float id=ri*131.0+mod(ai,na);
        float h1=hh(id+3.7),h2=hh(id*1.9+1.3),h3=hh(id*0.7+9.1);
        if(h3>0.42)return 0.0;
        vec2 d=vec2((fa-(0.3+0.4*h1))*6.2831853*b/na,(fr-(0.3+0.4*h2))/nr*2.0*rr);
        float s=0.0045;
        float tw=0.55+0.45*sin(uTime*(0.4+h2)+h1*20.0);
        return exp(-dot(d,d)/(s*s))*tw*(0.35+0.65*h3/0.42);
      }
      float dens(vec3 p){
        float r=length(p);
        vec3 q=p;
        q.xz=rot2(uTime*uSpinIn+uTwist*(1.0-r))*q.xz;
        float d;vec3 u=vec3(0.0);int nu=uMode<0.5?1:uMode<1.5?2:3;
        for(int j=uMxCero;j<nu;j++){float x=snoise(q*uFreq*(j==0?1.0:nu==2?0.45:j==1?2.1:1.6)+(j==0?uSeed:j==1&&nu==3?uSeed.yzx:uSeed.zxy));if(j==0)u.x=x;else if(j==1)u.y=x;else u.z=x;}
        if(uMode<0.5){
          // espiral: un disco con brazos, como una galaxia dormida dentro
          float rr=length(q.xz)+0.001;
          float th=atan(q.z,q.x+1e-7);
          float arms=pow(0.5+0.5*cos(uArms*th-uWind*log(rr)),3.0);
          float th2=0.04+0.13*rr;
          float disc=exp(-(q.y*q.y)/(th2*th2));
          float n=u.x*0.5+0.5;
          d=disc*(0.12+arms)*(0.35+0.9*n)*smoothstep(1.0,0.5,rr)*1.4+exp(-r*r*26.0)*2.2;
        }else if(uMode<1.5){
          // velos: filamentos finos en una cáscara
          float fil=pow(max(1.0-abs(u.x),0.0),uSharp);
          float n2=u.y*0.5+0.5;
          d=fil*(0.25+n2)*smoothstep(0.2,0.7,r)*smoothstep(1.0,0.86,r)*1.9;
        }else{
          // núcleo: una nebulosa central con hebras
          float n=u.x*0.65+u.y*0.35;
          float hebras=pow(max(1.0-abs(u.z),0.0),5.0);
          d=smoothstep(-0.2,0.6,n)*exp(-r*r*2.6)*(0.45+hebras)*1.5;
        }
        return d;
      }
      void main(){
        vec3 N=normalize(vWorldN);
        vec3 V=normalize(cameraPosition-vWorldPos);
        vec3 L=normalize(uLightDir);
        vec3 n=normalize(vObj);
        float ndv=clamp(dot(N,V),0.0,1.0);
        float edge=1.0-ndv;
        float sunSide=smoothstep(-0.25,0.85,dot(N,L));
        float fwd=pow(max(dot(-V,L),0.0),3.0);
        vec3 ru=vec3(0.0); // x, cómo va y viene; con civilización, y: motas de los faroles; z: su parpadeo
        for(int j=uMxCero;j<3;j++){if(j>0&&uCiv<=0.5)break;float x=snoise(j==0?n*1.3+uSeed+vec3(0.0,uTime*0.015,0.0):n*(j==1?58.0:9.0)+uSeed);if(j==0)ru.x=x;else if(j==1)ru.y=x;else ru.z=x;}
        float faros=0.0;if(uCiv>0.5)faros=civLights(n,uCiv,uSeed)*(0.15+0.85*pow(max(ru.y,0.0),1.3));
        float pres=0.6+0.4*smoothstep(-0.5,0.6,ru.x);
        float fade=uFade*pres;
        // interior: raymarching dentro de la esfera (espacio objeto)
        vec3 ro=vObj;vec3 rd=normalize(vObj-vCamObj);
        float bb=dot(ro,rd);float cc=dot(ro,ro)-1.0;
        float tFar=max(-bb+sqrt(max(bb*bb-cc,0.0)),0.0);
        float dt=tFar/float(STEPS);
        float jit=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
        float t=dt*jit;
        vec3 acc=vec3(0.0);
        for(int i=uMxCero;i<STEPS;i++){
          vec3 p=ro+rd*t;
          acc+=mix(uColA,uColB,smoothstep(0.15,0.95,length(p)))*dens(p);
          t+=dt;
        }
        acc*=dt*uDens;
        vec3 col=acc*(0.55+0.35*sunSide+0.9*fwd)+acc*uLightColor*0.25*sunSide;
        // borde de Fresnel: emisivo propio + brillo de la estrella al rozar el limbo
        float rim=pow(max(edge,0.0),uRimPow);
        col+=uRim*rim*uRimI*(0.55+0.45*sunSide+1.3*fwd);
        col+=uLightColor*pow(max(edge,0.0),uRimPow*2.2)*sunSide*0.45;
        // faroles de fuego fatuo (civilización)
        if(uCiv>0.5){
          float flick=0.65+0.35*sin(uTime*0.9+ru.z*6.0);
          col+=uCivColor*faros*flick*(0.22+0.78*nightTerm(N,L))*1.5;
        }
        if(uStars>0.0){col+=mix(uArcCol,vec3(1.0),0.4)*lensStars()*uStars*0.9;}
        float a=uAlpha*(0.55+0.45*rim);
        if(uEclipse>0.5){
          // eclipse: disco negro que tapa las estrellas, con un limbo finísimo
          col=acc*0.04+uRim*pow(max(edge,0.0),9.0)*1.6*(0.5+0.5*sunSide+1.5*fwd);
          if(uCiv>0.5){col+=uCivColor*faros*1.2*(0.4+0.6*nightTerm(N,L));}
          a=1.0;
        }else{
          col*=fade;
          a*=fade;
        }
        gl_FragColor=vec4(col,a);
        #include <colorspace_fragment>
      }`;

    const bodyMat = ctx.track(new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG,
      defines: { STEPS },
      uniforms: {
        uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uFade, uSeed,
        uColA: { value: C(v.colA) }, uColB: { value: C(v.colB) }, uRim: { value: C(v.rim) }, uCivColor: { value: C(v.civColor) },
        uMode: { value: v.mode }, uDens: { value: v.dens }, uFreq: { value: v.freq }, uTwist: { value: v.twist }, uSpinIn: { value: v.spinIn },
        uArms: { value: v.arms }, uWind: { value: v.wind }, uRimPow: { value: v.rimPow }, uRimI: { value: v.rimI }, uAlpha: { value: v.alpha },
        uEclipse: { value: eclipse ? 1 : 0 }, uCiv: { value: v.civ || 0 },
        uStars: { value: eclipse ? 0 : v.stars }, uSharp: { value: v.sharp }, uArcCol: { value: C(v.arc) }, uArcRot: { value: v.arcRot },
      },
      transparent: !eclipse,
      depthWrite: eclipse,
      blending: eclipse ? THREE.NormalBlending : THREE.CustomBlending,
      blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    }));
    const bodyGeo = ctx.track(new THREE.SphereGeometry(1, seg, Math.max(16, seg / 2)));
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.name = 'fantasma';
    body.renderOrder = 1;
    root.add(body);

    // Halo: anillo de Einstein, arcos y destellos de lente, corona. Todo calculado en espacio de vista.
    const HALO_VERT = /* glsl */`
      varying vec3 vViewPos;varying vec3 vCenterV;varying float vScale;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.0);
        vViewPos=mv.xyz;
        vCenterV=(modelViewMatrix*vec4(0.0,0.0,0.0,1.0)).xyz;
        vScale=length(modelMatrix[0].xyz);
        gl_Position=projectionMatrix*mv;
      }`;
    const HALO_FRAG = /* glsl */`
      uniform float uTime;uniform float uFade;uniform vec3 uSeed;uniform vec3 uLightDir;uniform vec3 uLightColor;
      uniform float uRingR;uniform float uRingW;uniform float uRingI;uniform float uArcI;uniform float uArcP;
      uniform float uSparkP;uniform float uSparkI;uniform float uCoronaI;uniform float uCoronaFall;uniform float uGlowI;
      uniform float uArcRot;uniform float uEclipse;
      uniform vec3 uRingCol;uniform vec3 uArcCol;uniform vec3 uCorona;
      varying vec3 vViewPos;varying vec3 vCenterV;varying float vScale;
      ${ctx.NOISE_GLSL}
      float hh(float x){return fract(sin(x*127.1+311.7)*43758.5453);}
      void main(){
        vec3 D=normalize(vViewPos);
        vec3 Cc=vCenterV;
        float tc=dot(Cc,D);
        vec3 off=D*tc-Cc;
        float b=length(off)/vScale;
        float px=max(fwidth(b),0.0005);
        float outside=smoothstep(1.0-px,1.0+px,b);
        float ang=atan(off.y,off.x+1e-7);
        vec3 Lv=(viewMatrix*vec4(normalize(uLightDir),0.0)).xyz;
        vec2 o2=off.xy/max(length(off.xy),1e-5);
        float sunSide=0.5+0.5*dot(o2,Lv.xy);
        float back=max(dot(normalize(Cc),Lv),0.0);
        float fwdk=pow(abs(back),2.0);
        // anillo de Einstein
        float w=max(uRingW,px*1.5);
        float ringN=0.5+0.5*snoise(vec3(cos(ang)*2.2,sin(ang)*2.2,uTime*0.03)+uSeed);
        float ring=exp(-pow(abs((b-uRingR)/w),2.0))*(0.08+1.25*pow(max(ringN,0.0),2.2));
        // arcos tangenciales (galaxias lejanas estiradas por la lente)
        float arcs=0.0;
        {
          float na=ARCS;
          float a2=ang/6.2831853+0.5+uTime*uArcRot;
          float cell=floor(a2*na);
          float idx=mod(cell,na);
          float u=fract(a2*na);
          float h1=hh(idx+uSeed.x),h2=hh(idx*1.7+uSeed.y),h3=hh(idx*3.1+uSeed.z);
          if(h3<uArcP){
            float ar=uRingR+(h1-0.5)*0.12;
            float len=0.12+0.26*h2;
            float du=abs(u-0.5)/len;
            float aw=max(0.004+0.007*h1,px*1.2);
            float tw=0.65+0.35*sin(uTime*(0.3+h2)+h1*40.0);
            arcs=smoothstep(1.0,0.2,du)*exp(-pow(abs((b-ar)/aw),2.0))*tw*(0.5+0.5*h3/uArcP);
          }
        }
        // destellos puntuales en tres filas
        float sp=0.0;
        {
          float ns=SPARKS;
          float a3=ang/6.2831853+0.5+uTime*uArcRot*0.6;
          float cell=floor(a3*ns);
          float idx=mod(cell,ns);
          float fu=fract(a3*ns);
          float s=max(0.0035,px*1.1);
          for(int k=0;k<3;k++){
            float fk=float(k);
            float h1=hh(idx*1.31+fk*17.7+uSeed.x);
            float h2=hh(idx*2.17+fk*29.3+uSeed.y);
            float h3=hh(idx*0.73+fk*41.9+uSeed.z);
            if(h3<uSparkP){
              float br=uRingR+(h1-0.5)*0.15*(1.0+fk*0.8);
              float cu=0.32+0.36*h2;
              float dta=(fu-cu)*6.2831853*b/ns;
              float dr=b-br;
              float core=exp(-(dta*dta+dr*dr)/(s*s));
              float flare=exp(-abs(dta)/(s*1.8))*exp(-abs(dr)/(s*0.3))+exp(-abs(dr)/(s*1.8))*exp(-abs(dta)/(s*0.3));
              float tw=0.45+0.55*sin(uTime*(0.5+h1*1.3)+h2*30.0);
              sp+=(core+flare*0.4)*max(tw,0.0)*(0.4+0.6*h3/uSparkP);
            }
          }
        }
        // corona y resplandor
        float s1=snoise(vec3(cos(ang)*3.0,sin(ang)*3.0,uTime*0.02)+uSeed*2.0);
        float s2=snoise(vec3(cos(ang)*9.0,sin(ang)*9.0,uTime*0.03)+uSeed*3.0);
        float streak=pow(abs(0.5+0.5*s1),2.0)*0.7+pow(max(0.5+0.5*s2,0.0),4.0)*0.8;
        float x=max(b-1.0,0.0);
        float cor=exp(-x*uCoronaFall)*(0.25+streak);
        float glow=exp(-x*9.0);
        float lim=exp(-x/max(0.01,px*1.5));
        vec3 col=uRingCol*ring*uRingI+uArcCol*arcs*uArcI+mix(uArcCol,vec3(1.0),0.5)*sp*uSparkI;
        col+=uCorona*cor*uCoronaI*(0.45+0.55*sunSide+1.6*fwdk);
        col+=uCorona*glow*uGlowI*(0.5+0.5*sunSide+1.2*fwdk)*mix(vec3(1.0),uLightColor,0.6);
        col+=uRingCol*lim*uEclipse*(0.9+1.2*fwdk);
        col*=outside*smoothstep(1.5,1.3,b)*mix(uFade,1.0,uEclipse);
        float a=uEclipse*(1.0-outside);
        gl_FragColor=vec4(col,a);
        #include <colorspace_fragment>
      }`;
    const haloMat = ctx.track(new THREE.ShaderMaterial({
      vertexShader: HALO_VERT, fragmentShader: HALO_FRAG,
      defines: { ARCS: '30.0', SPARKS: nivel === 'baja' ? '90.0' : '140.0' },
      uniforms: {
        uTime: ctx.uTime, uFade, uSeed, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor,
        uRingR: { value: v.ringR }, uRingW: { value: v.ringW }, uRingI: { value: v.ringI }, uArcI: { value: v.arcI }, uArcP: { value: v.arcP },
        uSparkP: { value: v.sparkP }, uSparkI: { value: v.sparkI }, uCoronaI: { value: v.coronaI }, uCoronaFall: { value: v.coronaFall },
        uGlowI: { value: v.glowI }, uArcRot: { value: v.arcRot }, uEclipse: { value: eclipse ? 1 : 0 },
        uRingCol: { value: C(v.ring) }, uArcCol: { value: C(v.arc) }, uCorona: { value: C(v.corona) },
      },
      side: THREE.BackSide,
      transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      extensions: { derivatives: true },
    }));
    const hs = nivel === 'baja' ? 24 : 48;
    const halo = new THREE.Mesh(ctx.track(new THREE.SphereGeometry(1.5, hs, hs / 2)), haloMat);
    halo.name = 'lente';
    halo.renderOrder = 3;
    root.add(halo);

    const TAU = Math.PI * 2;
    return {
      root,
      mesh: body,
      update(dt, t) {
        uFade.value = 1 - v.fadeDepth * (0.5 + 0.5 * Math.sin(t * TAU / v.fadePeriod + v.fadePhase));
      },
    };
  },
};

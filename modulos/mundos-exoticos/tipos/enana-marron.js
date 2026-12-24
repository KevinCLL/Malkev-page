// Estrella fallida (enana marrón) · clima
// No refleja: brilla con su propio calor. Bandas incandescentes que se ven por los huecos de unas nubes de hierro,
// bucles de plasma que nacen, crecen y se apagan sobre las regiones activas, auroras magnéticas y una corona propia.
// Las civilizaciones que se atreven viven en parasoles suspendidos sobre las nubes: luz fría contra el rojo.

const VARS = [
  {
    id: 'rescoldo', nombre: 'Rescoldo', peso: 30, brillo: [0.95, 1.15], temp: [1050, 1500], corona: 0.9,
    pals: [
      { c: [0x14040a, 0x6e1410, 0xe8541c, 0xffc46a], aur: 0x6cf0c8, m: 0 },
      { c: [0x12030c, 0x7a1020, 0xf03a2a, 0xffa870], aur: 0x7ab8ff, m: 0 },
      { c: [0x160606, 0x5c2010, 0xd06a2a, 0xffd890], aur: 0xc08cff, m: 0 },
    ],
  },
  {
    id: 'magenta', nombre: 'Magenta', peso: 28, brillo: [0.9, 1.1], temp: [480, 950], corona: 0.8,
    pals: [
      { c: [0x12031a, 0x6a0f52, 0xea3f96, 0xffb4d8], aur: 0x74f4ff, m: 1 },
      { c: [0x0c0420, 0x4a1478, 0xc04cf0, 0xf4c4ff], aur: 0x8affc4, m: 1 },
      { c: [0x18040e, 0x861840, 0xff5a7c, 0xffd0c0], aur: 0xb49cff, m: 1 },
    ],
  },
  {
    id: 'fria', nombre: 'Enana fría', peso: 18, brillo: [0.62, 0.8], temp: [-20, 160], corona: 0.45,
    pals: [
      { c: [0x05040f, 0x1e1a56, 0x5a5cd8, 0xb8ccff], aur: 0xff8ae0, m: 1 },
      { c: [0x040a10, 0x0f3450, 0x2f8cb8, 0xb4f0ff], aur: 0xc49cff, m: 0 },
      { c: [0x0a0612, 0x33205e, 0x7c5cc8, 0xd8c4ff], aur: 0x7cf8d0, m: 1 },
    ],
  },
  {
    id: 'dorada', nombre: 'A punto de encenderse', peso: 24, brillo: [1.1, 1.3], temp: [1800, 2300], corona: 1.25,
    pals: [
      { c: [0x1c0902, 0x92380a, 0xffa22c, 0xfff0b4], aur: 0xff9ad8, m: 0 },
      { c: [0x1a0508, 0x9c2a14, 0xff7c38, 0xffe6a0], aur: 0x9cd8ff, m: 0 },
    ],
  },
];

// Cinta que mira a cámara: el vértice trae el parámetro del arco y aquí se le da anchura
const BUCLE_VERT = /* glsl */`
attribute vec3 aBase;attribute vec3 aLado;attribute vec4 aForma;attribute vec3 aCfg;
uniform float uTime;varying float vS;varying float vK;varying float vVida;varying float vF;
vec3 arco(float s,float g){
  float a=s*3.14159265;vec3 pie=normalize(aBase+aLado*cos(a)*aForma.x);
  vec3 atras=cross(aBase,aLado);
  return pie*(0.992+aForma.y*g*pow(max(sin(a),0.0),0.85))+atras*sin(a)*aForma.z*g;
}
void main(){
  float s=aCfg.x;vF=aForma.w;
  float ciclo=0.5+0.5*sin(uTime*(0.07+0.06*fract(aForma.w*7.3))+aForma.w*6.2831);
  float g=0.42+0.58*ciclo;vVida=smoothstep(0.0,0.45,ciclo);
  vec3 p=arco(s,g);vec3 t=normalize(arco(min(s+0.02,1.0),g)-arco(max(s-0.02,0.0),g));
  vec3 w=(modelMatrix*vec4(p,1.0)).xyz;vec3 tw=mat3(modelMatrix)*t;
  vec3 lado=normalize(cross(tw,cameraPosition-w));
  w+=lado*aCfg.y*aCfg.z*(0.75+0.5*sin(s*3.14159))*length(modelMatrix[0].xyz);
  vS=s;vK=aCfg.y;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.0);
}`;
const BUCLE_FRAG = /* glsl */`
uniform vec3 uA;uniform vec3 uB;uniform float uTime;uniform float uI;varying float vS;varying float vK;varying float vVida;varying float vF;
void main(){
  float perfil=exp(-vK*vK*4.2)*0.42+exp(-vK*vK*34.0);
  float baja=vS<0.5?vS:1.0-vS;                        // el plasma cae por los dos lados
  float gota=0.5+0.5*sin(baja*34.0-uTime*(0.9+vF)+vF*20.0+vK*0.7);
  float flujo=0.5+0.75*gota*gota*gota;
  float fina=mix(1.25,0.55,smoothstep(0.0,0.5,baja));
  float a=perfil*flujo*fina*vVida*uI*(1.0-smoothstep(0.82,1.0,abs(vK)));
  gl_FragColor=vec4(mix(uA,uB,clamp(perfil*0.75*gota+0.15,0.0,1.0))*a,1.0);
  #include <colorspace_fragment>
}`;

const CORONA_VERT = /* glsl */`
varying vec3 vQ;varying vec3 vCen;varying float vR;
void main(){
  vec4 c=modelViewMatrix*vec4(0.0,0.0,0.0,1.0);vR=length(modelMatrix[0].xyz);vCen=c.xyz;
  c.xy+=position.xy*3.0*vR;vQ=c.xyz;gl_Position=projectionMatrix*c;
}`;
const CORONA_FRAG = /* glsl */`
uniform vec3 uA;uniform vec3 uB;uniform float uI;uniform float uTime;varying vec3 vQ;varying vec3 vCen;varying float vR;
#RUIDO
void main(){
  vec3 rd=normalize(vQ);float b=length(cross(rd,vCen))/vR;       // distancia del rayo al centro, en radios
  vec3 cer=(rd*dot(vCen,rd)-vCen)/vR;vec3 d=normalize(cer+1e-5);
  float h=max(b-1.0,0.0);if(h>1.75)discard;
  #MANCHAS
  float n=0.6+0.4*co1;float ra=0.5+0.5*co2;
  float i=exp(-h*11.0)*0.62+exp(-h*3.1)*0.2*(0.55+0.45*n)+exp(-h*1.7)*0.09*ra*n;
  i*=smoothstep(1.75,0.9,h);
  gl_FragColor=vec4(mix(uA,uB,exp(-h*7.0)*0.7)*i*uI,1.0);
  #include <colorspace_fragment>
}`;

// Los ruidos en un solo bucle (ver ruidosGLSL). w1 y w2: bandas; nf: nubes; on y rr: cortina y rayos de la aurora
const RUIDOS = [['w1', 'p', 'OA'], ['w2', 'p*2.3+vec3(w1*1.5,uTime*0.01,-w1)+5.0', 'OB'], ['nf', 'q*vec3(1.9,uBanda*0.95,1.9)+uOff*1.7+vec3(w2*0.8,0.0,uTime*0.008)', 'OB'], ['on', 'tg*2.2+vec3(0.0,uTime*0.05,0.0)', 1, '', 'polar'], ['rr', 'tg*11.0+vec3(uTime*0.12,am*5.0,0.0)', 1, '', 'polar']];
const RUIDOS_CORONA = [['co1', 'd*2.6+vec3(0.0,0.0,uTime*0.03)'], ['co2', 'd*7.0+vec3(uTime*0.02)']];
const CUERPO_FRAG = /* glsl */`
uniform vec3 uC0;uniform vec3 uC1;uniform vec3 uC2;uniform vec3 uC3;uniform vec3 uAur;uniform vec3 uMag;uniform vec3 uOff;uniform vec3 uLightDir;uniform vec3 uLightColor;
uniform vec4 uTor[NT];uniform vec4 uAct[NA];uniform float uTime;uniform float uBanda;uniform float uTurb;uniform float uNube;uniform float uBri;uniform float uCiv;uniform vec3 uCivColor;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
#RUIDO
#LUZ
#CIUDAD
#UTIL
vec3 gira(vec3 p,vec3 k,float a){float c=cos(a),s=sin(a);return p*c+cross(k,p)*s+k*dot(k,p)*(1.0-c);}
void main(){
  vec3 n=normalize(vObj);vec3 q=n;float ojo=0.0;
  // óvalos: las bandas se enroscan alrededor de cada tormenta
  for(int i=0;i<NT;i++){
    vec3 k=uTor[i].xyz;float r=abs(uTor[i].w);float d=acos(clamp(dot(q,k),-1.0,1.0))/r;
    if(d<2.4){q=gira(q,k,sign(uTor[i].w)*3.4*exp(-d*d*1.3)+0.05*uTime*sign(uTor[i].w)*exp(-d*d*3.0));ojo=max(ojo,exp(-pow(abs((d-0.62)*3.2),2.0))-0.8*exp(-d*d*9.0));}
  }
  float lat=q.y;float gi=0.42*sin(uTime*0.011+lat*7.0)+0.22*sin(lat*17.0+2.0);float cs=cos(gi),sn=sin(gi);
  q=vec3(q.x*cs-q.z*sn,q.y,q.x*sn+q.z*cs);
  vec3 p=q*vec3(1.3,uBanda*0.62,1.3)+uOff;
  float am=acos(clamp(abs(dot(n,uMag)),0.0,1.0));bool polar=am<0.72;vec3 tg=polar?normalize(n-uMag*dot(n,uMag)+1e-7):n;
  #MANCHAS
  float fr=sin(lat*uBanda*2.1+w1*uTurb*2.4+w2*0.7);
  float calor=0.47+0.24*fr+0.42*w2+0.22*ojo;
  float act=0.0;
  for(int i=0;i<NA;i++){float d=acos(clamp(dot(n,uAct[i].xyz),-1.0,1.0));act+=exp(-d*d*42.0)*(0.55+1.6*pow(max(sin(uTime*0.09+uAct[i].w),0.0),10.0));}
  // granulación: células de convección que hierven despacio
  float det=mxDetalle(n,16.0);float gr=0.5;
  #if GRANO
  vec3 v=voronoi(q*13.0+w2*0.7+vec3(0.0,uTime*0.035,0.0));gr=mix(0.5,1.0-smoothstep(0.12,0.8,v.x),det);
  #endif
  calor+=(gr-0.5)*0.28+act*0.6;
  vec3 c=mix(uC0*0.7,uC1,smoothstep(0.02,0.36,calor));c=mix(c,uC2,smoothstep(0.32,0.66,calor));c=mix(c,uC3,smoothstep(0.68,1.08,calor));
  vec3 e=c*(0.34+1.35*smoothstep(0.2,1.0,calor))*uBri;
  // nubes de hierro y silicatos: tapan el calor, con el canto encendido
  nf=nf*0.5+0.5;
  nf+=0.16*sin(lat*uBanda*2.1+1.9+w1*2.0)-act*0.22;
  float nub=smoothstep(uNube-0.03,uNube+0.13,nf);float canto=nub*(1.0-nub)*4.0;
  float rel=smoothstep(uNube,uNube+0.35,nf)+0.1*w2;
  vec3 N=normalize(vWorldN);vec3 V=normalize(cameraPosition-vWorldPos);vec3 L=normalize(uLightDir);
  vec3 techo=mix(uC1*0.30,uC0*0.55,smoothstep(0.1,0.8,rel))*uBri;
  techo+=(uC1*0.16+uC0)*uLightColor*max(dot(N,L),0.0)*0.55;   // la estrella vecina apenas la toca
  e=mix(e,techo,nub*0.9);e+=mix(uC2,uC3,0.35)*canto*0.30*uBri;
  // limbo oscurecido y enrojecido
  float mu=max(dot(N,V),0.0);e*=mix(0.30,1.0,pow(max(mu,0.0),0.55));e+=uC1*pow(max(1.0-mu,0.0),3.0)*0.42*uBri;
  // auroras alrededor de los polos magnéticos
  if(polar){
    float ra=0.5+0.5*rr;
    float ani=am-0.36-0.07*on;float cor=exp(-ani*ani*(ani>0.0?900.0:120.0));
    e+=uAur*cor*(0.25+0.95*ra*ra)*0.95;
  }
  if(uCiv>1.5)e+=uCivColor*min(civLights(n,min(uCiv,3.0),uOff),1.0)*smoothstep(0.45,0.95,nub)*mix(0.05,0.30,mxDetalle(n,22.0));
  gl_FragColor=vec4(e,1.0);
  #include <colorspace_fragment>
}`;

const PARASOL_VERT = /* glsl */`
attribute vec2 aR;varying vec3 vL;varying vec3 vNo;varying float vF;
void main(){vL=position;vF=aR.x;mat4 m=modelMatrix*instanceMatrix;vNo=normalize(mat3(m)*normal);gl_Position=projectionMatrix*viewMatrix*m*vec4(position,1.0);}`;
const PARASOL_FRAG = /* glsl */`
uniform vec3 uCalor;uniform vec3 uCivColor;uniform float uTime;uniform float uViva;uniform vec3 uLightDir;uniform vec3 uLightColor;varying vec3 vL;varying vec3 vNo;varying float vF;
void main(){
  float r=length(vL.xz);float bajo=step(vL.y,0.02);
  vec3 c=vec3(0.035,0.03,0.045)+uCalor*0.5*bajo*(0.35+0.65*r)+uLightColor*0.06*max(dot(normalize(vNo),normalize(uLightDir)),0.0);
  float an=atan(vL.z,vL.x+1e-7);float vent=step(0.45,fract(an*5.0+vF*7.0))*smoothstep(0.55,0.62,r)*smoothstep(0.93,0.86,r);
  float faro=smoothstep(0.24,0.0,r)*step(0.02,vL.y);
  c+=uCivColor*uViva*(vent*1.5+faro*(1.6+0.6*sin(uTime*0.8+vF*30.0))+smoothstep(0.93,1.0,r)*0.8);
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`;

export default {
  id: 'enana-marron',
  nombre: 'Estrella fallida',
  familia: 'clima',
  zonas: ['exterior'],
  peso: 7,
  descripcionCorta: 'Quiso ser estrella y se quedó en rescoldo: brilla sola, sin que nadie la ilumine.',
  epitetos: ['la Casi Estrella', 'del Rescoldo', 'Incandescente', 'la Brasa', 'del Plasma Lento', 'Encendida', 'la Tibia', 'del Hierro Llovido'],
  radioKm: [62000, 78000],
  lunas: [3, 11],
  lunaPesos: { rocosa: 4, helada: 2, volcanica: 4, exotica: 2, oceano: 1 },
  civilizacion: [46, 16, 12, 13, 8, 5],

  spec(rng, base) {
    const V = rng.weighted(VARS.map(v => [v, v.peso]));
    const pal = rng.pick(V.pals);
    const temp = Math.round(rng.range(...V.temp));
    const nT = rng.int(1, 3), tor = [], act = [];
    for (let i = 0; i < 3; i++) {
      const la = rng.range(0.15, 0.85) * rng.sign(), lo = rng.range(0, 6.283);
      tor.push([Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo), (i < nT ? rng.range(0.13, 0.34) : 0.02) * rng.sign()]);
    }
    const nA = 5;
    for (let i = 0; i < nA; i++) {
      const la = rng.range(0.05, 0.8) * (i % 2 ? 1 : -1), lo = i * 6.283 / nA + rng.range(-0.45, 0.45);
      act.push([Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo), rng.range(0, 6.283)]);
    }
    const conDisco = rng.chance(V.id === 'fria' ? 0.25 : 0.4);
    const mt = rng.range(0.12, 0.5), ma = rng.range(0, 6.283);
    const [c0, c1, c2, c3] = pal.c;
    const vientos = Math.round(rng.range(9, 38)) * 100;
    const frio = V.id === 'fria';
    return {
      meta: {
        temperatura: temp, gravedad: +rng.range(8, 34).toFixed(1), duracionDia: +rng.range(1.6, 9).toFixed(1), habitabilidad: frio ? rng.int(4, 12) : rng.int(0, 5),
        radioKm: Math.round(rng.range(62000, 78000)),
        atmosfera: frio ? 'de hidrógeno, metano y nubes de agua helada' : 'de hidrógeno espeso, con nubes de hierro y polvo de roca',
        descripcion: [
          'Le faltó un poco de masa para ser estrella, y lo lleva bastante bien: calienta lo justo y no molesta a nadie.',
          'No necesita sol. Brilla con el calor que guardó al nacer, como una brasa a la que nadie sopla.',
          'Llueve hierro fundido sobre {lugar}, y aun así la vista desde arriba da sueño del bueno.',
          'Sus bucles de plasma suben, se lo piensan y vuelven a bajar. Se tarda una taza de té en ver uno entero.',
          'Tiene más lunas que visitas. Todas orbitan cerca, como quien arrima la silla a la chimenea.',
          'De lejos parece una estrella tímida; de cerca, un planeta con mucho mundo interior.',
          'El ordenador de a bordo la archivó como «estrella», luego como «planeta» y al final como «buena compañía».',
        ],
        lugares: ['el Óvalo de la Lumbre', 'las Bandas del Fuelle', 'el Polo de las Auroras', 'la Fosa del Hierro', 'el Arco de las Nueve', 'las Nubes de Granate', 'la Grieta Encendida'],
        leyendas: [
          'Dicen que cada noche intenta encenderse una vez, por si acaso, y que el resplandor que se ve en {lugar} es eso.',
          'Las estrellas de verdad le mandan postales. Ella las guarda bajo las nubes, donde no se queman.',
          'Quien escucha su radio oye crepitar una hoguera. Hay grabaciones de ocho horas que ayudan a leer.',
          'En las cartas de juego de los antiguos navegantes era el comodín: valía por estrella o por planeta, según hiciera falta.',
          'Un bucle de plasma se quedó quieto once días sobre {lugar}. Los cartógrafos lo usaron de marcapáginas.',
        ],
        civFrases: [
          'Sus habitantes viven en parasoles suspendidos sobre las nubes: la sombra es allí el bien más preciado.',
          'Pescan hierro líquido con redes de cerámica y hacen con él campanas que suenan a otoño.',
          'Las ciudades siguen las bandas frías, mudándose sin prisa cuando el viento cambia de color.',
          'Las luces azules son bibliotecas: el único sitio fresco donde apetece sentarse.',
          'Han construido balcones para mirar los bucles de plasma, con entradas numeradas y todo.',
        ],
        extras: { Variante: V.nombre, 'Calor propio': `${temp.toLocaleString('es-ES')} °C en las nubes altas`, 'Vientos': `${vientos.toLocaleString('es-ES')} km/h`, 'Le faltó para ser estrella': `${rng.int(6, 60)} masas de Júpiter` },
        superficie: {
          caminable: false, plataforma: 'parasol suspendido sobre las nubes de hierro', suelo: frio ? 'nube helada' : 'metal templado',
          paleta: [c0, c1, c2, c3], rugosidad: 0.35, relieve: 0.55,
          biomas: ['mar de nubes de hierro', 'claros incandescentes', frio ? 'cúmulos de agua helada' : 'cortinas de lluvia metálica'],
          liquido: frio ? null : { tipo: 'hierro fundido', color: c2, nivel: 0.2 },
          cielo: { dia: c1, horizonte: c2, noche: c0, estrellasDeDia: true }, niebla: { color: c1, densidad: 0.55 }, luzAmbiente: c1,
          emisivo: { color: c2, intensidad: frio ? 0.5 : 1 }, flora: [], rocas: ['columnas de nube oscura', 'arcos de plasma', 'torres de los parasoles'],
          particulas: frio ? ['copos de nieve tibia'] : ['chispas', 'brasas que suben'], clima: ['auroras magnéticas', frio ? 'niebla violeta' : 'tormenta de hierro'],
          sonido: ['crepitar de hoguera lejana', 'zumbido grave'], fauna: ['flotantes de cristal templado'], vida: frio ? 0.12 : 0.05,
        },
      },
      visual: {
        v: V.id, pal: pal.c, aur: pal.aur, bri: rng.range(...V.brillo), corona: V.corona, tor, act,
        banda: rng.range(4.2, 9.5), turb: rng.range(0.5, 1.5), nube: rng.range(0.5, 0.66), off: [rng.range(-40, 40), rng.range(-40, 40), rng.range(-40, 40)],
        mag: [Math.sin(mt) * Math.cos(ma), Math.cos(mt), Math.sin(mt) * Math.sin(ma)], arcos: rng.range(0.75, 1.25),
        atmo: null, extent: 1.12, radioGravedad: 1.05, spin: rng.range(0.07, 0.13), civColor: rng.pick([0x9fe8ff, 0xc8f4ff, 0xb8c8ff]),
        rings: conDisco ? { inner: rng.range(1.75, 1.95), outer: rng.range(2.4, 2.9), opacity: 0.62, colorA: base.hsl(pal.m ? 0.9 : 0.06, 0.4, 0.5), colorB: base.hsl(pal.m ? 0.78 : 0.02, 0.35, 0.22), freq: rng.range(18, 40), tilt: rng.range(-0.15, 0.15), g: [rng(), rng(), rng(), rng(), rng(), rng()], glow: 1 } : false,
        sombras: false,
      },
    };
  },

  build(v, ctx) {
    const { THREE, track, rng, detail } = ctx, C = (h) => new THREE.Color(h);
    const N = { alta: 0, media: 1, baja: 2 }[detail.nivel];
    const root = new THREE.Group();
    const inc = (s) => s.replace('#RUIDO', ctx.NOISE_GLSL).replace('#LUZ', ctx.LIGHT_GLSL).replace('#CIUDAD', ctx.CITY_GLSL).replace('#UTIL', ctx.UTIL_GLSL);
    const col = v.pal.map(C);
    const mat = track(new THREE.ShaderMaterial({
      vertexShader: ctx.SPHERE_VERT, fragmentShader: inc(CUERPO_FRAG.replace('#MANCHAS', () => ctx.ruidosGLSL(RUIDOS))),
      defines: { NT: 3, NA: v.act.length, OA: [4, 3, 2][N], OB: [5, 4, 2][N], GRANO: N < 2 ? 1 : 0 },
      uniforms: {
        uC0: { value: col[0] }, uC1: { value: col[1] }, uC2: { value: col[2] }, uC3: { value: col[3] }, uAur: { value: C(v.aur) }, uMag: { value: new THREE.Vector3(...v.mag) },
        uOff: { value: new THREE.Vector3(...v.off) }, uTor: { value: v.tor.map(t => new THREE.Vector4(...t)) }, uAct: { value: v.act.map(t => new THREE.Vector4(...t)) },
        uBanda: { value: v.banda }, uTurb: { value: v.turb }, uNube: { value: v.nube }, uBri: { value: v.bri }, uCiv: { value: v.civ }, uCivColor: { value: C(v.civColor) },
        uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor,
      },
    }));
    const cuerpo = new THREE.Mesh(track(new THREE.SphereGeometry(1, detail.seg, detail.seg / 2)), mat);
    root.add(cuerpo);

    // Bucles de plasma: haces de arcos encajados sobre cada región activa
    const SEG = [40, 28, 16][N], porHaz = [8, 6, 3][N];
    const P = { b: [], l: [], f: [], c: [], i: [] };
    let nv = 0;
    for (const a of v.act) {
      const n = new THREE.Vector3(a[0], a[1], a[2]);
      const lado0 = new THREE.Vector3(...rng.dir()); lado0.addScaledVector(n, -lado0.dot(n)).normalize();
      const nb = Math.max(2, Math.round(porHaz * rng.range(0.6, 1.2))), esc = rng.range(0.7, 1.25) * v.arcos;
      for (let k = 0; k < nb; k++) {
        const t = (k + 0.5) / nb, giro = rng.range(-0.16, 0.16) + (t - 0.5) * 0.35;
        const lado = lado0.clone().applyAxisAngle(n, giro);
        const cen = n.clone().addScaledVector(new THREE.Vector3().crossVectors(n, lado0), (t - 0.5) * 0.24 * esc + rng.range(-0.02, 0.02)).normalize();
        lado.addScaledVector(cen, -lado.dot(cen)).normalize();
        const sep = rng.range(0.07, 0.17) * esc, alt = sep * rng.range(1.0, 1.7), caida = (t - 0.5) * 0.12 + rng.range(-0.02, 0.02), id = rng(), an = rng.range(0.011, 0.024);
        for (let s = 0; s <= SEG; s++) for (const sg of [-1, 1]) {
          P.b.push(cen.x, cen.y, cen.z); P.l.push(lado.x, lado.y, lado.z); P.f.push(sep, alt, caida, id); P.c.push(s / SEG, sg, an);
        }
        for (let s = 0; s < SEG; s++) { const o = nv + s * 2; P.i.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
        nv += (SEG + 1) * 2;
      }
    }
    const bg = track(new THREE.BufferGeometry());
    bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
    bg.setAttribute('aBase', new THREE.BufferAttribute(new Float32Array(P.b), 3)); bg.setAttribute('aLado', new THREE.BufferAttribute(new Float32Array(P.l), 3));
    bg.setAttribute('aForma', new THREE.BufferAttribute(new Float32Array(P.f), 4)); bg.setAttribute('aCfg', new THREE.BufferAttribute(new Float32Array(P.c), 3));
    bg.setIndex(P.i); bg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.6);
    const bm = track(new THREE.ShaderMaterial({ vertexShader: BUCLE_VERT, fragmentShader: BUCLE_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { uA: { value: col[2] }, uB: { value: col[3] }, uTime: ctx.uTime, uI: { value: 1.15 * Math.min(1.1, v.bri) } } }));
    const bucles = new THREE.Mesh(bg, bm); bucles.name = 'bucles'; bucles.renderOrder = 4; root.add(bucles);

    // Corona propia (tarjeta que mira a cámara; la intensidad sale de la distancia del rayo al centro)
    const cm = track(new THREE.ShaderMaterial({ vertexShader: CORONA_VERT, fragmentShader: inc(CORONA_FRAG.replace('#MANCHAS', () => ctx.ruidosGLSL(RUIDOS_CORONA))), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uA: { value: col[1].clone().lerp(col[2], 0.35) }, uB: { value: col[2].clone().lerp(col[3], 0.3) }, uI: { value: v.corona }, uTime: ctx.uTime } }));
    const cg = track(new THREE.PlaneGeometry(2, 2)); cg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3);
    const corona = new THREE.Mesh(cg, cm); corona.name = 'corona'; corona.renderOrder = 2;

    // Parasoles habitados
    const nP = Math.round([0, 9, 16, 60, 120, 210][v.civ] * [1, 0.7, 0.4][N]);
    if (nP) {
      const g = track(new THREE.ConeGeometry(1, 0.42, 10, 1)); const r = new Float32Array(nP * 2);
      const m = track(new THREE.ShaderMaterial({ vertexShader: PARASOL_VERT, fragmentShader: PARASOL_FRAG, uniforms: { uCalor: { value: col[2] }, uCivColor: { value: C(v.civColor) }, uViva: { value: v.civ === 1 ? 0 : 1 }, uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor } }));
      const im = track(new THREE.InstancedMesh(g, m, nP)), M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), s = new THREE.Vector3();
      const cumulos = Array.from({ length: 5 }, () => { const d = rng.dir(); d[1] *= 0.6; return new THREE.Vector3(...d).normalize(); });
      for (let i = 0; i < nP; i++) {
        p.copy(rng.pick(cumulos)).addScaledVector(new THREE.Vector3(...rng.dir()), rng.range(0.05, 0.5)).normalize(); q.setFromUnitVectors(up, p);
        const t = rng.range(0.008, 0.02) * (rng.chance(0.08) ? 2.1 : 1); s.set(t, t, t); r[i * 2] = rng(); r[i * 2 + 1] = 0;
        M.compose(p.clone().multiplyScalar(rng.range(1.018, 1.055)), q, s); im.setMatrixAt(i, M);
      }
      g.setAttribute('aR', new THREE.InstancedBufferAttribute(r, 2)); im.frustumCulled = false; im.name = 'parasoles'; root.add(im);
    }
    return { root, mesh: cuerpo, fixed: corona };
  },
};

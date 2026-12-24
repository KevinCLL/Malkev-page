// Mundo cuántico · extremo
// Varias versiones del mismo mundo existen a la vez, desplazadas y translúcidas, y sus luces interfieren como ondas de verdad
// (se suman amplitudes, no colores): de ahí salen las franjas irisadas. Alrededor flota la nube de probabilidad, con forma de
// orbital. Cada medio minuto alguien mira, y el mundo elige una versión, nítida, unos segundos. Luego vuelve a dudar, despacio.
// Todo el cuerpo se dibuja en un solo pase: cada píxel corta con su rayo hasta cuatro esferas.

const VARS = [
  { id: 'doble', k: 0, nombre: 'Superposición doble', peso: 28, n: 2, rs: 0.76, rc: 0.95, D: 0.225 },
  { id: 'triple', k: 1, nombre: 'Superposición triple', peso: 24, n: 3, rs: 0.68, rc: 0.95, D: 0.285 },
  { id: 'orbital', k: 2, nombre: 'Dentro de un orbital', peso: 25, n: 2, rs: 0.50, rc: 0.58, D: 0.085 },
  { id: 'entrelazado', k: 3, nombre: 'Mundos entrelazados', peso: 23, n: 2, rs: 0.42, rc: 0.47, D: 0.070 },
];
const ESTADOS = [ // m mar, c costa, t tierra, a alturas, u nubes, l luz propia (halo y nube), p = nivel del mar, nubes, brasas
  { id: 'vivo', nombre: 'verde y habitado', m: 0x0e4c80, c: 0xc8b878, t: 0x3a7a3e, a: 0x8c8078, u: 0xf4f8ff, l: 0x5cb8ff, p: [0.02, 0.52, 0] },
  { id: 'desierto', nombre: 'de arena y siesta', m: 0x9c5a34, c: 0xdc9c5c, t: 0xc07840, a: 0x74402e, u: 0xf0d8b8, l: 0xffa458, p: [-0.24, 0.24, 0] },
  { id: 'hielo', nombre: 'de hielo tranquilo', m: 0x346898, c: 0xa8d0e8, t: 0xe0ecfa, a: 0xb4c4e4, u: 0xffffff, l: 0xa8e4ff, p: [0.08, 0.42, 0] },
  { id: 'violeta', nombre: 'violeta de arriba abajo', m: 0x2c1c70, c: 0xc48cdc, t: 0x783a9c, a: 0xd4b4ec, u: 0xffe8ff, l: 0xb878ff, p: [0.00, 0.46, 0] },
  { id: 'oceano', nombre: 'todo mar', m: 0x0c5870, c: 0x58d0c0, t: 0x2c8c6c, a: 0xd8e8b0, u: 0xffffff, l: 0x4cf0d4, p: [0.26, 0.56, 0] },
  { id: 'ascua', nombre: 'de brasas mansas', m: 0x1c0a10, c: 0x4c2028, t: 0x34181e, a: 0x584048, u: 0x8c6c74, l: 0xff6a40, p: [-0.02, 0.22, 1] },
  { id: 'dorado', nombre: 'de trigo sin fin', m: 0x5c3418, c: 0xf0c060, t: 0xc88c30, a: 0xf8e0a0, u: 0xfff4d8, l: 0xffd468, p: [-0.05, 0.36, 0] },
  { id: 'rosa', nombre: 'de coral y siesta', m: 0x782a5a, c: 0xffb0c8, t: 0xd46490, a: 0xffd4e0, u: 0xfff0f4, l: 0xff88bc, p: [0.05, 0.46, 0] },
];

const VERT = /* glsl */`
varying vec3 vP;varying vec3 vCo;varying vec3 vLo;uniform vec3 uLightDir;
void main(){vP=position;mat4 inv=inverse(modelMatrix);vCo=(inv*vec4(cameraPosition,1.0)).xyz;vLo=(inv*vec4(uLightDir,0.0)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;
// Los ruidos de cada versión en un solo bucle (ver ruidosGLSL). w: deformación; h y hb: altura; h2 y hb2: la misma un paso hacia la luz; nb: nubes
const RUIDOS = [['w', 'p*0.75'], ['h', 'p+0.42*w', 'OCT'], ['hb', 'p*0.9'], ['h2', 'p+0.42*w+L*0.045', 'OCT-1'], ['hb2', 'p*0.9+L*0.045'], ['nb', 'n*2.3+vec3(uTime*0.010,uSem,0.35*w)', 3]];
const FRAG = /* glsl */`
uniform vec4 uCen[NE];uniform float uPeso[NE];uniform vec3 uMar[NE];uniform vec3 uCos[NE];uniform vec3 uTie[NE];uniform vec3 uAlt[NE];uniform vec3 uNub[NE];uniform vec3 uTono[NE];uniform vec3 uPar[NE];
uniform vec3 uLightColor;uniform vec3 uCivColor;uniform float uCiv;uniform float uTime;uniform float uSem;uniform float uNit;uniform float uBlur;uniform float uK;uniform float uKh;uniform float uOnda;uniform float uHalo;varying vec3 vP;varying vec3 vCo;varying vec3 vLo;
#RUIDO
#CIUDAD
// una versión del mundo: mismos continentes para todas, distinto mar, distinto clima. lz = lo que brilla solo (no interfiere)
vec3 version(int i,vec3 n,vec3 V,vec3 L,out vec3 lz){
  vec3 p=n*1.55+uSem;float d=mix(0.62,1.0,uNit);
  #MANCHAS
  h=h*d+hb*(1.0-d)-uPar[i].x;h2=h2*d+hb2*(1.0-d)-uPar[i].x;
  float ra=dot(n,L);float dia=smoothstep(-0.10,0.24,ra);float ti=smoothstep(0.0,0.035,h);vec3 c=mix(uMar[i]*0.75,mix(uMar[i],uCos[i],0.35),smoothstep(-0.30,0.0,h));vec3 t=mix(uCos[i],uTie[i],smoothstep(0.03,0.13,h+0.06*w));t=mix(t,uAlt[i],smoothstep(0.24,0.44,h));c=mix(c,t*0.80,ti);
  float nd=clamp(ra+clamp((h-h2)*2.6,-0.35,0.35)*ti,0.0,1.1);float nu=smoothstep(0.62,0.98,nb*0.5+0.5+0.46*uPar[i].y);c=mix(c,uNub[i]*0.80,nu*0.86);nd=mix(nd,max(ra,0.0),nu);
  vec3 r=c*(uLightColor*nd*0.92+0.024);float mu=max(dot(n,V),0.0);r+=uLightColor*pow(max(dot(reflect(-V,n),L),0.0),70.0)*(1.0-ti)*(1.0-nu)*(1.0-uPar[i].z)*0.6;
  lz=uTono[i]*uPar[i].z*(1.0-nu*0.7)*smoothstep(0.05,-0.12,h)*(0.55+0.45*sin(uTime*0.6+h*30.0))*0.85;
  if(uCiv>0.5&&dia<0.7)lz+=uCivColor*civLights(n,uCiv,vec3(uSem))*ti*(1.0-nu*0.8)*(1.0-dia/0.7)*0.95;
  return r+mix(uTono[i],vec3(0.7,0.8,1.0),0.30)*pow(clamp(1.0-mu,0.0,1.0),3.2)*(0.05+0.62*dia);
}
void main(){
  vec3 D=normalize(vP-vCo),L=normalize(vLo);vec3 re[2],im[2],su[2],lu[2];float ta[2];float zp[2];for(int g=0;g<2;g++){re[g]=vec3(0.0);im[g]=vec3(0.0);su[g]=vec3(0.0);lu[g]=vec3(0.0);ta[g]=1.0;zp[g]=1e4;}vec2 ha=vec2(0.0);vec3 ht=vec3(0.0);float hs=1e-4;vec3 on=vec3(0.0);vec3 K=uK*vec3(0.965,1.0,1.045);
  for(int i=uMxCero;i<NE;i++){
    int g=GRUPO(i);vec3 m=vCo-uCen[i].xyz;float r=uCen[i].w;float tc=-dot(m,D);vec3 q=m+D*tc;float b=length(q);float bl=max(uBlur,fwidth(b)*0.8);float a=smoothstep(r+bl,r-bl,b)*uPeso[i]*step(0.0,tc);
    if(a>0.003){vec3 n=normalize(q-D*sqrt(max(r*r-b*b,0.0))),lz;vec3 co=max(version(i,n,-D,L,lz),0.0)*a,am=sqrt(co),ph=K*b;re[g]+=am*cos(ph);im[g]+=am*sin(ph);su[g]+=co;lu[g]+=lz*a;}
    ta[g]*=1.0-a*mix(1.08,1.0,uNit);zp[g]=min(zp[g],tc);
    float f=max(b-r,0.0),e=uPeso[i]*exp(-f/0.105),x=(b-r-uOnda*AMP)/0.042,fa=uKh*b-uTime*0.45;ha+=sqrt(e)*vec2(cos(fa),sin(fa));ht+=uTono[i]*e;hs+=e;on+=uTono[i]*uPeso[i]*exp(-x*x);
  }
  // cada mundo es |suma de amplitudes|² a medias con la suma corriente: franjas suaves, nunca negras. Si hay dos mundos, el de delante tapa
  float gan=mix(1.36,1.0,uNit);vec3 c0=mix(su[0],re[0]*re[0]+im[0]*im[0],0.62)*gan+lu[0]*gan,c1=mix(su[1],re[1]*re[1]+im[1]*im[1],0.62)*gan+lu[1]*gan;float a0=clamp(1.0-ta[0],0.0,1.0),a1=clamp(1.0-ta[1],0.0,1.0);vec3 c=zp[0]<zp[1]?c0+c1*(1.0-a0):c1+c0*(1.0-a1);float al=1.0-(1.0-a0)*(1.0-a1);
  // halo: las mismas ondas, ya sin mundo debajo, se cruzan y se apagan
  float I=dot(ha,ha);float an=0.76+0.24*ha.x/sqrt(I+1e-4);c+=ht/hs*(mix(hs,I,0.62)*an*uHalo*mix(0.42,0.16,uNit))*(1.0-al)+on*(1.0-uOnda)*(1.0-uOnda)*step(0.001,uOnda)*0.42*(1.0-al*0.5);
  gl_FragColor=vec4(max(c,0.0),al);
  #include <colorspace_fragment>
}`;
// Orbitales reales: parte angular de los armónicos p, d y f
const ORB = /* glsl */`
float orb(vec3 n,float o){float z=n.y;if(o<0.5)return z;if(o<1.5)return (3.0*z*z-1.0)*0.5;if(o<2.5)return n.x*n.z*2.0;if(o<3.5)return (n.x*n.x-n.z*n.z);if(o<4.5)return (5.0*z*z*z-3.0*z)*0.5;if(o<5.5)return n.x*n.y*n.z*5.196;return n.x*(n.x*n.x-3.0*n.z*n.z);}`;
const N_VERT = /* glsl */`
attribute vec4 aB;attribute vec4 aR;uniform float uTime;uniform float uPx;uniform float uNit;uniform float uOrb;uniform float uRc;uniform vec3 uT1;uniform vec3 uT2;uniform vec4 uCen[NE];varying vec4 vC;varying float vB;
void main(){vec3 a=position,b=aB.xyz;float sg=mix(aR.w,aB.w,step(0.5,uOrb));vec3 p=mix(a,b,step(0.5,uOrb));vec3 n=normalize(p);p+=0.030*vec3(sin(uTime*0.5+aR.x*40.0),sin(uTime*0.43+aR.y*40.0),sin(uTime*0.47+aR.z*40.0));
  #if VAR==3
    vec3 c=(aR.x<0.5?uCen[0].xyz+uCen[1].xyz:uCen[2].xyz+uCen[3].xyz)*0.5;p=c+p*0.5;n=normalize(p-c);p=mix(p,c+n*uRc*1.01,uNit*uNit);
  #else
    p=mix(p,n*uRc*1.01,uNit*uNit);
  #endif
  float bo=step(0.80,aR.x);float vi=fract(uTime*(0.05+0.08*aR.y)+aR.z);float f=smoothstep(0.0,0.3,vi)*smoothstep(1.0,0.55,vi);vC=vec4(sg>0.0?uT1:uT2,f*(1.0-0.92*uNit)*mix(0.45+0.70*aR.x,0.050,bo));vB=bo;vec4 mv=modelViewMatrix*vec4(p,1.0);gl_PointSize=clamp(mix(0.0090+0.0110*aR.y*aR.y,0.150+0.17*aR.y,bo)*uPx*projectionMatrix[1][1]/-mv.z,1.3,200.0);gl_Position=projectionMatrix*mv;}`;
const N_FRAG = /* glsl */`
varying vec4 vC;varying float vB;void main(){float d=length(gl_PointCoord-0.5);if(d>0.5)discard;float x=1.0-d*2.0;float a=mix(smoothstep(0.20,0.04,d)*0.9+x*x*x*0.55,x*x*x,vB);gl_FragColor=vec4(mix(vC.rgb,vec3(1.0),0.16*(1.0-vB))*a*vC.a,1.0);
  #include <colorspace_fragment>
}`;
// Lóbulos translúcidos del orbital
const L_VERT = /* glsl */`
uniform float uNit;uniform float uOrb;uniform float uO1;uniform float uO2;uniform float uTime;attribute float aE;varying vec3 vN;varying vec3 vV;varying float vY;varying float vE;varying float vR;
#ORB
vec3 forma(vec3 n,float o){float y=abs(orb(n,o));float r=1.42*pow(max(y+1e-4,0.0),0.62)*(1.0-0.55*uNit);r*=1.0+0.012*sin(uTime*0.9+n.y*6.0);return n*r*aE;}
void main(){vE=aE;vec3 n=normalize(position);float o=uOrb<0.5?uO1:uO2;vec3 t=normalize(cross(n,abs(n.y)>0.9?vec3(1.0,0.0,0.0):vec3(0.0,1.0,0.0))),b=cross(n,t);vec3 p=forma(n,o),p1=forma(normalize(n+t*0.02),o)-p,p2=forma(normalize(n+b*0.02),o)-p;vR=length(p);vY=orb(n,o);vN=mat3(modelViewMatrix)*(cross(p1,p2)*sign(dot(cross(p1,p2),n)+1e-9));vec4 mv=modelViewMatrix*vec4(p,1.0);vV=-mv.xyz;gl_Position=projectionMatrix*mv;}`;
const L_FRAG = /* glsl */`
uniform vec3 uT1;uniform vec3 uT2;uniform float uNit;uniform float uTime;varying vec3 vN;varying vec3 vV;varying float vY;varying float vE;varying float vR;
void main(){float ln=length(vN);if(ln<1e-9)discard;float mu=abs(dot(vN/ln,normalize(vV)));float f=pow(clamp(1.0-mu,0.0,1.0),3.4);float y=abs(vY);float g=0.5+0.5*cos(y*26.0-uTime*0.6);g*=g;float a=(f*(0.34+0.16*g)+0.010+0.012*g)*smoothstep(0.52,1.02,vR/vE)*mix(0.45,1.0,vE*vE)*(1.0-0.9*uNit);gl_FragColor=vec4((vY>0.0?uT1:uT2)*a,1.0);
  #include <colorspace_fragment>
}`;
// Hilos entre los mundos gemelos: el pulso nace en medio y llega a los dos a la vez
const H_VERT = /* glsl */`
attribute vec4 aH;uniform vec4 uCen[NE];uniform float uTime;varying vec2 vS;varying float vR;varying float vF;
vec3 hilo(float s){vec3 a=(uCen[0].xyz+uCen[1].xyz)*0.5,b=(uCen[2].xyz+uCen[3].xyz)*0.5;vec3 d=normalize(b-a);vec3 u=normalize(cross(d,vec3(0.12,0.97,0.21))),w=cross(d,u);float g=aH.x+0.10*uTime*(aH.w>0.5?1.0:-1.0);vec3 e=u*cos(g)+w*sin(g);float ap=aH.y;vec3 A=a+(d*cos(ap)+e*sin(ap))*uCen[0].w*0.985,B=b+(-d*cos(ap)+e*sin(ap))*uCen[2].w*0.985;float k=sin(s*3.14159265);return mix(A,B,s)+e*k*(aH.z+0.018*sin(uTime*0.7+aH.x*5.0+s*9.0));}
void main(){float s=position.x;vec3 p=hilo(s),t=hilo(s+0.01)-hilo(s-0.01);float R=length(modelMatrix[0].xyz);vec4 w=modelMatrix*vec4(p,1.0);vec3 T=normalize(mat3(modelMatrix)*t),V=cameraPosition-w.xyz;float di=length(V);vec3 l=normalize(cross(T,V)+1e-5);float an=0.0060*R;float px=di/(projectionMatrix[1][1]*430.0);vR=min(1.0,an/(px*0.62));an=max(an,px*0.62);w.xyz+=l*position.y*an;vS=vec2(s,position.y);vF=aH.w;gl_Position=projectionMatrix*viewMatrix*w;}`;
const H_FRAG = /* glsl */`
uniform vec3 uT1;uniform vec3 uT2;uniform float uTime;uniform float uNit;uniform float uOnda;varying vec2 vS;varying float vR;varying float vF;
void main(){float x=clamp(vS.y,-1.0,1.0);float m=abs(vS.x-0.5)*2.0;float a=exp(-x*x*3.2)*vR;float pu=0.0;for(int i=0;i<2;i++){float q=fract(uTime*0.11+vF+float(i)*0.5)*1.15;pu+=exp(-pow(abs((m-q)/0.055),2.0))*smoothstep(1.15,0.85,q);}float fl=uOnda>0.001?exp(-pow(abs((m-uOnda*1.3)/0.10),2.0))*2.2:0.0;vec3 c=mix(uT1,uT2,smoothstep(0.15,0.85,vS.x));
  gl_FragColor=vec4(mix(c,vec3(1.0),clamp(0.22*pu,0.0,0.35))*a*(0.26+0.08*sin(vS.x*40.0-uTime*1.2)+1.25*pu+fl),1.0);
  #include <colorspace_fragment>
}`;

const orbJS = (n, o) => { const z = n.y; return [z, (3 * z * z - 1) / 2, n.x * n.z * 2, n.x * n.x - n.z * n.z, (5 * z * z * z - 3 * z) / 2, n.x * n.y * n.z * 5.196, n.x * (n.x * n.x - 3 * n.z * n.z)][o]; };

export default {
  id: 'cuantico',
  nombre: 'Mundo cuántico',
  familia: 'extremo',
  zonas: ['interior', 'habitable', 'exterior'],
  peso: 5,
  descripcionCorta: 'Está aquí y también un poco más allá, y no ve la prisa en decidirse.',
  epitetos: ['el Indeciso', 'el Quizás', 'de las Dos Verdades', 'el Superpuesto', 'del Gato', 'el Probable', 'la Duda Amable', 'el Entreabierto'],
  radioKm: [1500, 9000],
  lunas: [0, 3],
  lunaPesos: { cristal: 4, helada: 3, rocosa: 2, exotica: 2 },
  civilizacion: [26, 22, 18, 15, 11, 8],

  spec(rng, base) {
    const V = rng.weighted(VARS.map(v => [v, v.peso])), k = V.k, baraja = ESTADOS.map((e, i) => [rng(), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]), est = baraja.slice(0, k === 1 ? 3 : 2), E = est.map(i => ESTADOS[i]), prob = rng.int(41, 99);
    const desc = [
      `Es ${E[0].nombre} y ${E[1].nombre}, las dos cosas a la vez, y lo lleva con mucha naturalidad.`,
      'No lo mires fijamente: se pone nervioso y elige.',
      'En {lugar} hay un gato. O no lo hay. El gato opina que las dos cosas y se vuelve a dormir.',
      'Sus mapas se venden en paquetes: uno por cada mundo que podría ser.',
      'Las franjas de colores son el sitio exacto en el que el planeta se cruza consigo mismo y se saluda.',
      'Cada medio minuto se decide, se queda muy quieto, le parece demasiado y vuelve a dudar.',
    ];
    if (k === 1) desc.push('Son tres versiones. Dos están de acuerdo y la tercera prefiere consultarlo.');
    if (k === 2) desc.push('La nube de puntos es donde podría estar todo lo demás. Es más amplio que un trastero, y más bonito.');
    if (k === 3) desc.push('Si uno estornuda, el otro dice salud, y todavía no ha llegado el sonido.', 'Son dos mundos con una sola opinión, que van a medias.');
    return {
      meta: {
        temperatura: Math.round(rng.range(-20, 38)), gravedad: +rng.range(0.4, 1.3).toFixed(2), duracionDia: +rng.range(8, 44).toFixed(1), habitabilidad: rng.int(28, 74), radioKm: Math.round(rng.range(1500, 9000)), atmosfera: 'probable, con claros',
        descripcion: desc,
        lugares: ['la Franja', 'el Cruce de Versiones', 'la Costa Quizás', 'el Otro Lado del Mismo Sitio', 'la Caja', 'el Valle Probable', 'el Pueblo de Ambas'],
        leyendas: [
          'Dicen que quien se pierde en {lugar} llega a casa por los dos caminos.',
          'Una vez alguien lo midió con cuidado. El planeta se lo tomó como algo personal durante un siglo.',
          'En {lugar} hay una puerta que solo se abre a quien no sabe si quiere entrar.',
          'Cuentan que las versiones se dejan notas en la nevera, y que casi siempre se contestan.',
          'Si pides un deseo aquí, se cumple y no se cumple. Lo raro es que compensa.',
        ],
        civFrases: [
          'Nunca llegan tarde: llegan en otra versión.',
          'Votan todo dos veces y se quedan con la media.',
          'Sus casas tienen una habitación de más para cuando el planeta se decide.',
          'Saludan con un «hola o adiós» que sirve para todo.',
          'Han inventado el sofá en superposición: siempre hay sitio.',
        ],
        extras: { Variante: V.nombre, 'Versiones conocidas': E.map(e => e.nombre).join(' · '), 'Probabilidad de existir': `${prob} %`, 'Última decisión': rng.pick(['hace un momento', 'pendiente', 'sí y no', 'cuando nadie miraba']) },
        superficie: {
          caminable: true, plataforma: null, suelo: ['hierba', 'arena', 'hielo', 'hierba violeta', 'arena mojada', 'basalto tibio', 'pradera dorada', 'coral'][est[0]], paleta: [E[0].m, E[0].c, E[0].t, E[0].a, E[1].t], rugosidad: 0.45, relieve: 0.4,
          biomas: ['costa doble', 'franja de interferencia', `paisaje ${E[1].nombre}`], liquido: est[0] === 1 || est[0] === 5 ? null : { tipo: 'agua', color: E[0].m, nivel: 0.4 }, cielo: { dia: E[0].l, horizonte: E[1].l, noche: 0x0c0a1c, estrellasDeDia: true }, niebla: { color: E[1].l, densidad: 0.28 }, luzAmbiente: E[1].l,
          emisivo: { color: E[1].l, intensidad: 0.45 }, flora: ['árboles a medio decidir', 'flores dobles'], rocas: ['arcos', 'monolitos translúcidos'], particulas: ['luciérnagas', 'polvo de probabilidad'], clima: ['niebla de franjas'], sonido: ['campanillas', 'eco que llega antes'], fauna: ['pastadores en dos sitios', 'flotantes'], vida: 0.45,
        },
      },
      visual: {
        k, est, sem: +rng.range(1, 80).toFixed(2), K: rng.range(34, 46), orb: k === 3 ? [0, 1] : rng.pick([[0, 3], [1, 5], [4, 2], [3, 4], [6, 1], [5, 0]]), tonos: [E[0].l, E[1].l],
        atmo: null, extent: [1.38, 1.38, 1.62, 1.42][k], radioGravedad: 1.05, rings: 0, spin: rng.range(0.015, 0.032) * rng.sign(), tilt: rng.range(-0.35, 0.35), civColor: rng.pick([0xffe0b0, 0xffd090, 0xffc8a0]), sombras: false,
      },
    };
  },

  *build(v, ctx) { // los yield reparten la construcción en trozos cortos (generatePlanetPorPasos)
    const { THREE, track, rng, detail } = ctx, C = (h) => new THREE.Color(h), N = { alta: 0, media: 1, baja: 2 }[detail.nivel], root = new THREE.Group(), k = v.k, V = VARS[k], par = k === 3, NE = par ? 4 : V.n;
    const E = Array.from({ length: NE }, (_, i) => ESTADOS[v.est[i % V.n]]), U = {
      uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uCivColor: { value: C(v.civColor) }, uCiv: { value: v.civ }, uSem: { value: v.sem }, uK: { value: k === 2 || par ? v.K * 1.9 : v.K }, uKh: { value: k === 2 || par ? 66 : 46 }, uNit: { value: 0 }, uBlur: { value: 0.05 }, uOnda: { value: 0 }, uHalo: { value: [1, 1, 0.55, 0.8][k] }, uRc: { value: V.rc }, uPx: { value: 400 }, uOrb: { value: 0 }, uO1: { value: v.orb[0] }, uO2: { value: v.orb[1] },
      uCen: { value: E.map(() => new THREE.Vector4(0, 0, 0, V.rs)) }, uPeso: { value: E.map(() => 1 / V.n) }, uMar: { value: E.map(e => C(e.m)) }, uCos: { value: E.map(e => C(e.c)) }, uTie: { value: E.map(e => C(e.t)) }, uAlt: { value: E.map(e => C(e.a)) }, uNub: { value: E.map(e => C(e.u)) }, uTono: { value: E.map(e => C(e.l)) }, uPar: { value: E.map(e => new THREE.Vector3(...e.p)) }, uT1: { value: C(v.tonos[0]) }, uT2: { value: C(v.tonos[1]) },
    };
    const def = { NE, VAR: k, OCT: [5, 4, 3][N], 'GRUPO(i)': par ? '(i<2?0:1)' : '0', AMP: par ? '0.48' : '0.85' }, inc = (s) => s.replace('#MANCHAS', () => ctx.ruidosGLSL(RUIDOS)).replace('#RUIDO', ctx.NOISE_GLSL).replace('#CIUDAD', ctx.CITY_GLSL).replace('#ORB', ORB), mat = (vs, fs, o = {}) => track(new THREE.ShaderMaterial({ vertexShader: inc(vs), fragmentShader: inc(fs), uniforms: U, defines: def, ...o })), suma = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    // cuerpo: se pinta la cara de dentro de una esfera grande y cada píxel resuelve el resto
    const cu = new THREE.Mesh(track(new THREE.SphereGeometry(1.62, 32, 16)), mat(VERT, FRAG, { side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor })); cu.name = 'mundos'; cu.renderOrder = 2; root.add(cu);
    const mesh = new THREE.Mesh(track(new THREE.SphereGeometry(0.95, 24, 12)), track(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }))); mesh.name = 'señalar'; root.add(mesh); // solo para señalar y aterrizar

    // nube de probabilidad: puntos sorteados según |ψ|² en dos orbitales
    {
      const n = Math.round([9000, 5000, 1800][N] * [0.7, 0.75, 1.3, 0.8][k]), p = new Float32Array(n * 3), b = new Float32Array(n * 4), r = new Float32Array(n * 4), d = new THREE.Vector3(), r0 = k === 2 ? 0.62 : 0.96, sor = (o) => { for (let t = 0; t < 60; t++) { d.set(...rng.dir()); const y = orbJS(d, o); if (rng() < y * y) { const a = Math.abs(y), ra = r0 + (k === 2 ? 0.92 : 0.50) * Math.pow(a, 0.8) * (0.62 + 0.38 * (rng() + rng() - 1)) - (1 - a) * 0.05 * rng(); return [d.x * ra, d.y * ra, d.z * ra, Math.sign(y) || 1]; } } return [0, r0, 0, 1]; };
      for (let i = 0; i < n; i++) { if (i % 500 === 499) yield 'nube'; const A = sor(v.orb[0]), B = sor(v.orb[1]); p.set(A.slice(0, 3), i * 3); b.set(B, i * 4); r.set([rng(), rng(), rng(), A[3]], i * 4); }
      const g = track(new THREE.BufferGeometry()), tam = new THREE.Vector2(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aB', new THREE.BufferAttribute(b, 4)); g.setAttribute('aR', new THREE.BufferAttribute(r, 4));
      const o = new THREE.Points(g, mat(N_VERT, N_FRAG, suma)); o.onBeforeRender = (rr) => { const rt = rr.getRenderTarget(); U.uPx.value = (rt ? rt.height : rr.getDrawingBufferSize(tam).y) * 0.5 * ctx.group.scale.x; }; o.name = 'nube'; o.frustumCulled = false; o.renderOrder = 3; root.add(o);
    }
    if (k === 2) { const b = track(new THREE.SphereGeometry(1, [96, 64, 40][N], [48, 32, 20][N])), g = track(new THREE.InstancedBufferGeometry()); g.setIndex(b.index); g.setAttribute('position', b.attributes.position); g.setAttribute('aE', new THREE.InstancedBufferAttribute(new Float32Array([1, 0.82, 0.64]), 1)); g.instanceCount = [3, 3, 2][N]; const o = new THREE.Mesh(g, mat(L_VERT, L_FRAG, { ...suma, side: THREE.DoubleSide })); o.name = 'lobulos'; o.frustumCulled = false; o.renderOrder = 4; root.add(o); }
    if (par) { // hilos de luz entre los gemelos
      const seg = [48, 36, 20][N], nh = [34, 24, 14][N], b = [], idx = [], a = []; for (let i = 0; i <= seg; i++) b.push(i / seg, -1, 0, i / seg, 1, 0); for (let i = 0; i < seg; i++) { const j = i * 2; idx.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); } for (let i = 0; i < nh; i++) { const f = Math.sqrt((i + 0.5) / nh); a.push(i * 2.39996, 0.12 + 1.15 * f, 0.02 + 0.30 * f * f, rng()); }
      const g = track(new THREE.InstancedBufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b), 3)); g.setIndex(idx); g.setAttribute('aH', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.instanceCount = nh; const o = new THREE.Mesh(g, mat(H_VERT, H_FRAG, { ...suma, side: THREE.DoubleSide })); o.name = 'hilos'; o.frustumCulled = false; o.renderOrder = 5; root.add(o);
    }

    // ciclo: duda 17 s, se decide en 2,4, se queda nítido unos segundos y vuelve a abrirse
    const CI = 28, elige = Array.from({ length: 16 }, () => rng.int(0, V.n - 1)), suave = (x) => x * x * x * (x * (x * 6 - 15) + 10), eje = new THREE.Vector3(...rng.dir()), e1 = new THREE.Vector3(), e2 = new THREE.Vector3(), c = new THREE.Vector3(); let tm = rng.range(2, 9);
    if (Math.abs(eje.y) < 0.35) eje.y = Math.sign(eje.y || 1) * 0.6; eje.normalize(); e1.crossVectors(eje, new THREE.Vector3(0.3, 0.1, 0.95)).normalize(); e2.crossVectors(eje, e1);
    const paso = (dt) => {
      tm += dt; const i = Math.floor(tm / CI), x = tm - i * CI, s = x < 17 ? 0 : x < 19.4 ? suave((x - 17) / 2.4) : x < 24.5 ? 1 : 1 - suave((x - 24.5) / 3.5), el = elige[i % 16], on = x > 18.6 && x < 22.2 ? (x - 18.6) / 3.6 : 0;
      U.uNit.value = s; U.uBlur.value = 0.0035 + (par || k === 2 ? 0.030 : 0.058) * (1 - s) * (0.85 + 0.15 * Math.sin(tm * 0.6)); U.uOnda.value = on; U.uOrb.value = (i + (x > 21 ? 1 : 0)) % 2; // la forma de la nube cambia cuando está recogida
      const th = tm * 0.085, r = V.rs + (V.rc - V.rs) * s;
      for (let j = 0; j < NE; j++) {
        const q = j % V.n, a = th * (par ? 2.2 : 1) + q / V.n * 6.2831853, D = V.D * (1 - s) * (0.92 + 0.08 * Math.sin(tm * 0.37)); c.copy(e1).multiplyScalar(Math.cos(a) * D).addScaledVector(e2, Math.sin(a) * D); if (par) { const w = th * 0.6, z = j < 2 ? 1 : -1; c.multiplyScalar(z).addScaledVector(e1, Math.cos(w) * 0.66 * z).addScaledVector(e2, Math.sin(w) * 0.66 * z); }
        U.uCen.value[j].set(c.x, c.y, c.z, r); const sup = 1 / V.n + (k === 1 ? 0.11 : 0.18) * Math.cos(tm * 0.29 + q / V.n * 6.2831853), gan = par && j >= 2 ? (q + 1) % V.n : q; U.uPeso.value[j] = (par && j >= 2 ? 1 / V.n - 0.18 * Math.cos(tm * 0.29 + q * Math.PI) : sup) * (1 - s) + (gan === el ? 1 : 0) * s;
      }
    }; paso(0);
    return { root, mesh, update: paso };
  },
};

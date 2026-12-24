// Mundo capullo · vida
// Un planeta envuelto en hilo de seda. Cada hilo es una cinta de verdad que da la vuelta entera por encima de unos y por
// debajo de otros, con el brillo alargado de la seda; por los huecos se escapa la luz tibia de dentro. Hay gotas de
// rocío, hebras sueltas que se mecen en el espacio y, si vive alguien, casitas-capullo y farolillos que van y vienen
// por los hilos como teleféricos.

const VARS = [
  {
    id: 'dorada', v: 0, nombre: 'Seda dorada', peso: 28, hilos: 270, ancho: [0.0045, 0.0125], rocio: 90, sueltas: 16,
    pals: [ // seda, seda en sombra, luz de dentro, hilo especial
      { s: 0xf0c46a, o: 0x8a5a24, l: 0xff9a3c, e: 0xfff0c0 },
      { s: 0xe8b48c, o: 0x7a4438, l: 0xff7a5a, e: 0xffe4c8 },
      { s: 0xd9c6ea, o: 0x5a467e, l: 0xffa66a, e: 0xfff0e0 },
    ],
  },
  {
    id: 'telarana', v: 1, nombre: 'Telaraña con rocío', peso: 24, hilos: 60, ancho: [0.0032, 0.0055], rocio: 620, sueltas: 20,
    pals: [
      { s: 0xd4dcf0, o: 0x4a5478, l: 0x7a8cff, e: 0xffffff },
      { s: 0xd8cdf0, o: 0x54427e, l: 0xb07cff, e: 0xfff0ff },
      { s: 0xc8e4e0, o: 0x3a6468, l: 0x4ae0c8, e: 0xf0fffa },
    ],
  },
  {
    id: 'rojo', v: 2, nombre: 'Hilo rojo', peso: 24, hilos: 240, ancho: [0.0045, 0.0115], rocio: 60, sueltas: 12,
    pals: [
      { s: 0xeee4da, o: 0x7c6a72, l: 0xff8a7a, e: 0xff2038 },
      { s: 0xcdbfe4, o: 0x5c4c84, l: 0xf08ac8, e: 0xff2a5a },
      { s: 0x3c3448, o: 0x17131f, l: 0xc85070, e: 0xff3040 },
    ],
  },
  {
    id: 'crisalida', v: 3, nombre: 'Crisálida', peso: 24, hilos: 105, ancho: [0.0040, 0.0120], rocio: 70, sueltas: 8,
    pals: [
      { s: 0x9ad0a8, o: 0x2c5c4c, l: 0xffe07a, e: 0xf8ffd8, a: 0xff7a2e },
      { s: 0xc0a0e8, o: 0x50347c, l: 0xffb4e4, e: 0xfff0fa, a: 0x5a6cff },
      { s: 0x90b8e8, o: 0x2c4478, l: 0x9af0ff, e: 0xf0fcff, a: 0xc850ff },
    ],
  },
];

// Recorrido de un hilo: s va de 0 a 1. aC: radio, separación del ecuador del hilo, amplitud y frecuencia del vaivén arriba-abajo.
// aD: tipo (0 vuelta, 1 hebra suelta), fase, largo o número de festones, comba de los festones.
const CAMINO = /* glsl */`
uniform float uTime;uniform float uAlarga;
vec3 camino(vec3 e,vec3 u,vec4 c,vec4 d,float s){
  vec3 v=cross(e,u);vec3 p;
  if(d.x<0.5){
    float a=s*6.2831853;float del=clamp(c.y+d.w*(1.0-abs(cos(a*d.z*0.5))),-0.999,0.999);
    p=((u*cos(a)+v*sin(a))*sqrt(1.0-del*del)+e*del)*(c.x+c.z*sin(a*c.w+d.y));
  }else{
    float t=uTime*0.22+d.y;float l=d.z*s;float m=s*s;
    p=u*(0.985+l*(0.62-0.12*s))+e*(0.55*l*s+0.16*m*sin(t+s*3.4)+0.05*m*sin(t*2.3+s*8.0))+v*(0.15*m*cos(t*0.8+s*2.8)+0.35*l*s*sin(d.y*3.0));
  }
  p.y*=uAlarga;return p;
}`;
const HILO_VERT = /* glsl */`
attribute vec3 aE;attribute vec3 aU;attribute vec4 aC;attribute vec4 aD;attribute vec4 aX;varying vec3 vT;varying vec3 vLado;varying vec3 vRad;varying vec3 vW;varying vec2 vS;varying vec4 vX;varying float vR;
#CAMINO
void main(){
  float s=position.x;vec3 p=camino(aE,aU,aC,aD,s);vec3 t=camino(aE,aU,aC,aD,s+0.004)-camino(aE,aU,aC,aD,s-0.004);
  float R=length(modelMatrix[0].xyz);vec4 w=modelMatrix*vec4(p,1.0);vT=normalize(mat3(modelMatrix)*t);vec3 V=cameraPosition-w.xyz;float di=length(V);vLado=normalize(cross(vT,V));
  float an=aX.x*R*(aD.x>0.5?(1.0-0.75*s):1.0);float px=di/(projectionMatrix[1][1]*430.0);vR=min(1.0,an/(px*0.62));an=max(an,px*0.62);
  w.xyz+=vLado*position.y*an;vRad=normalize(mat3(modelMatrix)*p);vW=w.xyz;vS=vec2(s,position.y);vX=aX;gl_Position=projectionMatrix*viewMatrix*w;
}`;
const HILO_FRAG = /* glsl */`
uniform vec3 uSeda;uniform vec3 uOsc;uniform vec3 uLuz;uniform vec3 uEsp;uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform float uTela;varying vec3 vT;varying vec3 vLado;varying vec3 vRad;varying vec3 vW;varying vec2 vS;varying vec4 vX;varying float vR;
void main(){
  vec3 V=normalize(cameraPosition-vW);vec3 L=normalize(uLightDir);vec3 T=normalize(vT);float x=clamp(vS.y,-1.0,1.0); // con MSAA la coordenada se sale en los hilos finos
  vec3 N=normalize(normalize(vLado)*x+V*sqrt(max(1.0-x*x,0.05)));
  float hebra=0.5+0.5*sin(vS.x*900.0*vX.w+x*3.0);
  T=normalize(T+vLado*(hebra-0.5)*0.22);
  float ra=dot(vRad,L);float dia=smoothstep(-0.18,0.30,ra);float tl=dot(T,L);float di=sqrt(max(1.0-tl*tl,0.0))*(0.35+0.65*max(dot(N,L),0.0));
  vec3 H=normalize(L+V);float th=dot(T,H);float sp=pow(max(1.0-th*th,0.0),46.0);float sp2=pow(max(1.0-th*th,0.0),9.0);
  vec3 c=mix(uOsc,uSeda,vX.y);c*=0.80+0.20*hebra;c*=1.0-0.35*x*x;
  vec3 r=c*(uLightColor*(di*0.78+sp2*0.16)*dia+0.030)+uLightColor*mix(uSeda,vec3(1.0),0.45)*sp*0.55*dia*vX.y;
  // luz de dentro: los hilos hondos la cogen de lleno y los de arriba solo por los cantos
  float ab=1.0-vX.y;float lam=0.5+0.5*sin(dot(vRad,vec3(3.1,2.3,-2.7))+uTime*0.10);
  r+=(c*0.55+uLuz*0.10)*uLuz*(0.05+1.35*ab*ab+0.34*x*x)*(0.30+0.95*lam)*(1.0-0.70*dia);
  r+=(uLuz*0.6+uSeda*0.4)*uTela*(0.05+0.13*lam)*(1.0-dia);
  float fr=pow(clamp(1.0-max(dot(vRad,V),0.0),0.0,1.0),2.5);r+=c*uLightColor*fr*0.30*smoothstep(-0.5,0.1,ra);
  if(vX.z>0.5){float pu=0.5+0.5*sin(vS.x*18.0-uTime*0.7);float pul=pu*pu*pu*pu;r=uEsp*(0.42+0.55*di*dia+1.25*pul*(0.55+0.45*(1.0-dia)))+uLightColor*sp*0.35*dia;}
  r=mix(r,uOsc*0.25*(dia+0.12),(1.0-vR)*0.55*step(vX.z,0.5));
  gl_FragColor=vec4(r,1.0);
  #include <colorspace_fragment>
}`;

const NUCLEO_VERT = /* glsl */`
varying vec3 vVo;varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;uniform float uAlarga;
void main(){vVo=(inverse(modelMatrix)*vec4(cameraPosition,1.0)).xyz-position;vObj=position;vec3 p=position;p.y*=uAlarga;vec3 n=normalize(vec3(position.x,position.y/uAlarga,position.z));vWorldN=normalize(mat3(modelMatrix)*n);vec4 w=modelMatrix*vec4(p,1.0);vWorldPos=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
// Los ruidos del núcleo en un solo bucle (ver ruidosGLSL). w1 y w2: ondulación de la seda; re: respiración de la luz; ca a ce: la costura, solo en el que está a punto de abrirse
const RUIDOS = (k) => [['w1', 'n*2.2+uOff'], ['w2', 'n*3.1+uOff.yzx'], ['re', 'n*1.3+uOff+vec3(0.0,uTime*0.03,0.0)'],
  ...(k === 3 ? [['ca', 'vec3(n.y*2.4,uOff.x,0.0)'], ['cb', 'vec3(n.y*8.0,uOff.y,3.0)'], ['cc', 'vec3(n.y*23.0,uOff.z,7.0)'], ['cd', 'vec3(n.y*11.0,uOff)'], ['ce', 'vec3(an*7.0,n.y*5.0,uOff.x)']] : [])];
const NUCLEO_FRAG = /* glsl */`
uniform vec3 uSeda;uniform vec3 uOsc;uniform vec3 uLuz;uniform vec3 uEsp;uniform vec3 uEje[5];uniform vec3 uOff;uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform vec3 uCivColor;uniform float uCiv;uniform vec3 uAla;
varying vec3 vVo;varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;
#RUIDO
#UTIL
void main(){
  vec3 n=normalize(vObj);vec3 N=normalize(vWorldN);vec3 V=normalize(cameraPosition-vWorldPos);vec3 L=normalize(uLightDir);
  float an=0.0;
  #if VAR==3
    an=atan(n.x*sign(n.z+1e-5),abs(n.z)+1e-7); // una costura delante y otra detrás
  #endif
  #MANCHAS
  // borra de seda: madejas en cinco direcciones, unas tapan a otras
  float tapa=0.0;float br=0.0;vec3 Tm=uEje[0];float de=mxDetalle(n,42.0);
  for(int i=uMxCero;i<HEBRAS;i++){
    vec3 e=uEje[i];float a=asin(clamp(dot(n,e),-1.0,1.0));float f=a*FREC+w1*1.5+float(i)*3.7;float h=0.5+0.5*sin(f)*0.6+0.4*sin(f*2.7+w2*3.0)*0.5;
    float m=smoothstep(CUBRE,CUBRE+0.32,h+0.28*snoise(n*1.7+float(i)*9.0+uOff));float fino=0.72+0.28*sin(a*330.0+w2*6.0)*de;
    if(m>0.01){br=mix(br,fino*(0.55+0.09*float(i)),m);Tm=mix(Tm,cross(e,n),m);tapa=max(tapa,m*(0.82+0.18*fino));}
  }
  vec3 T=normalize(mat3(1.0)*Tm+1e-4);float ra=dot(N,L);float dia=smoothstep(-0.18,0.30,ra);
  vec3 c=mix(uOsc*0.8,uSeda*0.72,br);
  vec3 r=c*(uLightColor*max(ra+0.10,0.0)*0.62+0.022);
  // luz interior: respira despacio y se cuela por los huecos
  float mu=max(dot(N,V),0.0);float res=0.86+0.14*sin(uTime*0.42);float lam=0.5+0.5*sin(dot(N,vec3(3.1,2.3,-2.7))+uTime*0.10);float lu=(0.25+0.75*lam)*(0.62+0.38*re);
  float hue=1.0-tapa;vec3 den=mix(uLuz,vec3(1.0),0.18*lu)*(0.18+1.75*lu)*res;
  #if VAR==3
    // al trasluz, algo más adentro: alas plegadas a los lados de la costura, que se mueven apenas
    vec3 ni=normalize(n-normalize(vVo)*0.34);float ai=atan(ni.x*sign(ni.z+1e-5),abs(ni.z)+1e-7);vec2 q=vec2(max(abs(ai)*0.62-0.04,0.0),ni.y*0.84+0.02);float te=atan(q.y,q.x+1e-7)+0.035*sin(uTime*0.35)*sign(q.y),ro=length(q);
    float r1=0.94*sqrt(max(sin((te+0.10)*2.05),0.0))*(0.80+0.20*cos((te-0.72)*3.0)),r2=0.70*sqrt(max(sin((0.04-te)*1.95),0.0))*(1.0+0.035*cos(te*34.0));float rm=te>0.0?r1:r2;float d=ro/max(rm,0.02);
    float al=smoothstep(1.02,0.97,d)*step(0.04,rm);float ner=mxLinea(sin(te*(te>0.0?10.5:12.5))*0.095*ro,0.0055)*smoothstep(0.05,0.2,ro);ner=max(ner,mxLinea(d-0.50-0.05*sin(te*21.0),0.012));
    float mar=smoothstep(0.80,0.87,d);float pu=smoothstep(0.42,0.20,length(vec2(fract(te*(te>0.0?6.7:8.0))-0.5,(d-0.925)*9.0)));float oj=length(vec2((te-(te>0.0?0.78:-0.80))*ro,ro-(te>0.0?0.52:0.44)*1.05));
    vec3 ala=mix(uAla*0.42,uAla*1.05,smoothstep(0.05,0.75,d));ala=mix(ala,uLuz*1.1,smoothstep(0.105,0.085,oj));ala=mix(ala,uOsc*0.03,smoothstep(0.075,0.060,oj));ala=mix(ala,uEsp*1.3,smoothstep(0.030,0.018,oj));
    ala=mix(ala,uOsc*0.05,clamp(mar+ner,0.0,1.0)*0.92);ala=mix(ala,uEsp*1.1,pu*mar);
    den*=0.26+0.34*mu*mu;den=mix(den,ala*(0.8+0.2*res),al);float cu=smoothstep(0.075,0.05,abs(ai)*0.74+0.30*max(abs(ni.y)-0.34,0.0));den=mix(den,uOsc*0.05,cu);
    // la costura por la que va a abrirse: una grieta de luz con ramas cortas
    float s1=0.10*ca+0.045*cb+0.018*cc;float cr=abs(an-s1);
    float largo=smoothstep(0.86,0.30,abs(n.y-0.16));float gri=smoothstep(1.0,0.35,cr/(0.010+0.040*largo*(0.7+0.3*cd))) *step(0.02,largo);
    float rama=mxLinea(ce,0.028)*smoothstep(0.42*largo,0.02,cr)*largo;gri=max(gri,rama*0.8);
    float halo=exp(-cr*6.5)*largo;r=mix(r,r*0.55,smoothstep(0.10,0.03,cr)*largo);r+=uLuz*halo*0.34*res*(1.0-0.5*dia);r+=mix(uLuz,vec3(1.0),0.55)*gri*2.3*res;hue=max(hue,0.86);
  #elif VAR==1
    hue=0.30+0.45*hue;den*=0.055*(0.30+0.70*mu*mu);
    float lu2=step(0.42,v.z)*(0.6+0.4*sin(uTime*0.5+v.z*30.0));den+=uLuz*lu2*(0.30*pow(clamp(1.0-v.x*1.9,0.0,1.0),2.0)+1.1*pow(clamp(1.0-v.x*3.6,0.0,1.0),3.0)); // candiles dentro
  #endif
  r+=den*hue*(1.0-0.45*dia)*(0.45+0.55*mu);r+=uSeda*uLuz*(0.02+0.10*lu)*tapa*(1.0-0.6*dia);
  if(uCiv>1.5){r+=uCivColor*smoothstep(0.17,0.05,z.x)*step(1.0-0.11*uCiv,z.z)*(1.0-0.8*dia)*1.3*mix(0.35,1.0,mxDetalle(n,18.0));}
  gl_FragColor=vec4(r,1.0);
  #include <colorspace_fragment>
}`;

// Rocío y farolillos: puntos colocados sobre un hilo (los farolillos avanzan por él)
const GOTA_VERT = /* glsl */`
attribute vec3 aE;attribute vec3 aU;attribute vec4 aC;attribute vec4 aD;attribute vec4 aG;uniform float uPx;uniform vec3 uLightDir;varying vec4 vG;varying float vB;varying float vDia;
#CAMINO
void main(){
  float s=fract(aG.x+uTime*aG.y);vec3 p=camino(aE,aU,aC,aD,s);p*=1.0+aG.z*0.35;vec4 w=modelMatrix*vec4(p,1.0);vec3 N=normalize(mat3(modelMatrix)*p);vec3 V=normalize(cameraPosition-w.xyz);vec3 L=normalize(uLightDir);
  vDia=smoothstep(-0.15,0.2,dot(N,L));vec3 f=normalize(N+0.55*vec3(sin(aG.w*61.0),sin(aG.w*37.0),sin(aG.w*83.0)));vB=pow(max(dot(f,normalize(L+V)),0.0),16.0);vG=aG;
  vec4 mv=viewMatrix*w;mxPunto(aG.z*uPx*projectionMatrix[1][1]/-mv.z*(aG.y==0.0?2.6:3.4),1.5,30.0);gl_Position=projectionMatrix*mv;
}`;
const GOTA_FRAG = /* glsl */`
uniform vec3 uEsp;uniform vec3 uLuz;uniform vec3 uCivColor;uniform vec3 uLightColor;uniform float uTime;varying vec4 vG;varying float vB;varying float vDia;
void main(){
  vec2 q=gl_PointCoord-0.5;float d=length(q);if(d>0.5)discard;
  if(vG.y!=0.0){float a=smoothstep(0.17,0.08,d)*1.7+pow(max(1.0-d*2.0,0.0),2.4)*0.6;gl_FragColor=vec4(uCivColor*a*mix(1.0,0.45,vDia),a);}
  else{ // gota: borde, brillo arriba y un destello en cruz cuando pilla la luz
    float cu=smoothstep(0.20,0.17,d);float bo=smoothstep(0.10,0.18,d)*cu;float br=smoothstep(0.07,0.02,length(q-vec2(-0.05,-0.06)));
    vec2 a=abs(q);float es=(exp(-a.y*90.0)*exp(-a.x*8.0)+exp(-a.x*90.0)*exp(-a.y*8.0))*smoothstep(0.5,0.25,d)*vB*1.6;
    vec3 c=mix(uLuz*0.25,uEsp*uLightColor,vDia)*(bo*0.35+cu*0.10)+uEsp*uLightColor*(br*0.9*vDia+es*1.4);gl_FragColor=vec4(c,1.0);
  }
  #include <colorspace_fragment>
}`;

const CASA_VERT = /* glsl */`
varying vec3 vN;varying vec3 vL2;varying vec3 vRad;varying vec3 vW;
void main(){mat4 m=modelMatrix*instanceMatrix;vL2=position;vN=normalize(mat3(m)*normal);vec4 w=m*vec4(position,1.0);vW=w.xyz;vRad=normalize(w.xyz-modelMatrix[3].xyz);gl_Position=projectionMatrix*viewMatrix*w;}`;
const CASA_FRAG = /* glsl */`
uniform vec3 uSeda;uniform vec3 uOsc;uniform vec3 uCivColor;uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uViva;varying vec3 vN;varying vec3 vL2;varying vec3 vRad;varying vec3 vW;
void main(){
  vec3 L=normalize(uLightDir);float dia=smoothstep(-0.12,0.25,dot(vRad,L));float an=atan(vL2.z,vL2.x+1e-7);float hi=0.75+0.25*sin(vL2.y*42.0+an*2.0);
  vec3 c=mix(uOsc,uSeda,hi)*(max(dot(normalize(vN),L),0.0)*uLightColor*dia*0.8+0.04);
  float ve=smoothstep(0.30,0.24,length(vec2(fract(an*0.4775)-0.5,(vL2.y-0.05)*0.62)));c+=uCivColor*uViva*(ve*mix(1.9,0.7,dia)+hi*0.22*(1.0-dia));
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`;

export default {
  id: 'capullo',
  nombre: 'Mundo capullo',
  familia: 'vida',
  zonas: ['interior', 'habitable', 'exterior'],
  peso: 6,
  descripcionCorta: 'Envuelto en seda hasta las cejas, con una luz tibia que se cuela entre los hilos.',
  epitetos: ['de Seda', 'el Arropado', 'del Ovillo', 'de la Madeja', 'de los Mil Hilos', 'el Tejido', 'de la Rueca', 'del Rocío'],
  radioKm: [1500, 5600],
  lunas: [0, 4],
  lunaPesos: { rocosa: 5, helada: 3, exotica: 3 },
  civilizacion: [26, 12, 24, 20, 11, 7],

  spec(rng, base) {
    const V = rng.weighted(VARS.map(v => [v, v.peso])), pal = rng.pick(V.pals);
    const hilos = rng.int(2, 90), km = rng.int(3, 98) * 1000, cri = V.id === 'crisalida', tela = V.id === 'telarana', rojo = V.id === 'rojo';
    const desc = [
      'Alguien, o algo, lo envolvió con mucho cuidado y luego se fue sin hacer ruido.',
      'Los hilos pasan por encima y por debajo unos de otros, y no hay un solo nudo mal hecho.',
      'La luz de dentro no es lava ni fuego: es más bien como dejar encendida la lámpara del pasillo.',
      'En {lugar} el viento toca los hilos y el planeta entero afina antes de dormir.',
      'Si tiras de una hebra suelta, se mueve algo muy lejos, y ese algo te devuelve el tirón con educación.',
      'Es el sitio más silencioso del sector. Las botas ni suenan: se hunden un poco, como en una manta.',
    ];
    if (cri) desc.push('Dentro hay alas. Se mueven poco, lo justo para saber que falta menos que ayer.', 'La grieta de {lugar} ha crecido un palmo este siglo. Nadie tiene prisa, y menos quien está dentro.');
    if (tela) desc.push('Cada mañana amanece con una gota en cada cruce. Se las conoce por el nombre.');
    if (rojo) desc.push('Entre tantos hilos pálidos hay uno rojo. No empieza ni acaba aquí: solo pasa.');
    return {
      meta: {
        temperatura: Math.round(rng.range(12, 34)), gravedad: +rng.range(0.15, 0.7).toFixed(2), duracionDia: +rng.range(20, 52).toFixed(1), habitabilidad: rng.int(38, 82),
        radioKm: Math.round(rng.range(1500, 5600)),
        atmosfera: 'tibia y mullida, con pelusa en suspensión',
        descripcion: desc,
        lugares: ['el Ovillo Mayor', 'el Hilo que Falta', 'el Cruce de las Gotas', 'la Madeja del Sur', 'el Telar Quieto', 'el Hueco de la Lámpara', 'la Hebra Suelta'],
        leyendas: [
          'Dicen que si dos personas pisan el mismo hilo en lados opuestos del planeta, se acuerdan la una de la otra.',
          'En {lugar} hay un botón cosido. Nadie sabe de qué abrigo.',
          'La polilla que hiló este mundo volvía cada mil años a comprobar los nudos. Va con retraso.',
          'Los viejos marinos remendaban aquí las velas; el remiendo duraba más que la nave.',
          'Quien duerme en {lugar} sueña el final de un libro que todavía no ha empezado.',
        ],
        civFrases: [
          'Viven en casitas colgadas de la seda y se visitan deslizándose por los hilos en farolillo.',
          'Su correo es un tirón: uno, buenos días; dos, hay sopa; tres, ven cuando puedas.',
          'Tejen sus mapas en vez de dibujarlos, y se los ponen de bufanda.',
          'Las ciudades se mudan soltando un nudo y atándolo en otro sitio.',
          'Tienen prohibidas las tijeras en todo el hemisferio norte. En el sur, solo mal vistas.',
        ],
        extras: { Variante: V.nombre, Hilo: `${km.toLocaleString('es-ES')} millones de km de seda`, 'Capas': `${hilos}`, [cri ? 'Falta para salir' : 'Nudos encontrados']: cri ? rng.pick(['poco', 'tres siglos o una tarde', 'lo que haga falta', 'ya casi']) : rng.pick(['ninguno', 'uno, y muy bonito', 'dos (uno es un lazo)']) },
        superficie: {
          caminable: true, plataforma: null, suelo: 'seda', paleta: [pal.o, base.hsl(rng.range(0.05, 0.9), 0.2, 0.5), pal.s, pal.e === 0xff2038 ? 0xffffff : pal.e], rugosidad: 0.35, relieve: 0.3,
          biomas: ['llanura de hilos', 'madejas colgantes', tela ? 'telas con rocío' : 'claro de luz interior'], liquido: tela ? { tipo: 'rocío', color: 0xb8d0ff, nivel: 0.08 } : null,
          cielo: { dia: pal.s, horizonte: pal.l, noche: 0x140e20, estrellasDeDia: false }, niebla: { color: pal.s, densidad: 0.35 }, luzAmbiente: pal.o,
          emisivo: { color: pal.l, intensidad: 0.7 }, flora: ['hilos que cuelgan', 'bulbos de seda'], rocas: ['columnas de hilo trenzado', 'arcos de seda', 'cupulas capullo'],
          particulas: ['esporas de pelusa', tela ? 'gotas de rocio' : 'destellos tibios'], clima: ['brisa que afina los hilos'], sonido: ['cuerdas muy suaves', 'viento entre hilos'],
          fauna: ['polillas voladoras', 'orugas reptantes'], vida: 0.5,
        },
      },
      visual: {
        k: V.v, pal, hilos: Math.round(V.hilos * rng.range(0.8, 1.15)), ancho: V.ancho, rocio: V.rocio, sueltas: V.sueltas, alarga: cri ? rng.range(1.12, 1.24) : 1,
        rojos: rojo ? rng.int(5, 11) : V.v === 0 ? 2 : 0, telas: rng.int(5, 8), capas: rng.range(0.03, 0.06), off: [rng.range(-30, 30), rng.range(-30, 30), rng.range(-30, 30)],
        atmo: { color: pal.l, strength: [0.20, 0.12, 0.18, 0.22][V.v], shell: 1.14, nightGlow: [0.10, 0.04, 0.10, 0.16][V.v] }, extent: 1.3, radioGravedad: 1.12, rings: 0.05, spin: rng.range(0.025, 0.055), tilt: rng.range(-0.35, 0.35), civColor: rng.pick([0xffd08a, 0xffe0a0, 0xffb878]), sombras: false,
      },
    };
  },

  build(v, ctx) {
    const { THREE, track, rng, detail } = ctx, C = (h) => new THREE.Color(h), V3 = () => new THREE.Vector3(...rng.dir());
    const N = { alta: 0, media: 1, baja: 2 }[detail.nivel], root = new THREE.Group(), mult = [1, 0.55, 0.28][N];
    const inc = (s) => s.replace('#RUIDO', ctx.NOISE_GLSL).replace('#UTIL', ctx.UTIL_GLSL).replace('#CAMINO', CAMINO);
    const com = {
      uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uSeda: { value: C(v.pal.s) }, uOsc: { value: C(v.pal.o) }, uLuz: { value: C(v.pal.l) }, uEsp: { value: C(v.pal.e) }, uAlarga: { value: v.alarga }, uTela: { value: v.k === 1 ? 1 : 0 }, uCivColor: { value: C(v.civColor) },
    };
    const ejes = [], eje0 = V3();
    for (let i = 0; i < 5; i++) ejes.push(v.k === 3 ? new THREE.Vector3(rng.range(-0.5, 0.5), rng.range(0.6, 1), rng.range(-0.5, 0.5)).normalize() : i === 0 ? eje0 : V3());
    const nuc = track(new THREE.ShaderMaterial({
      vertexShader: NUCLEO_VERT, fragmentShader: inc(NUCLEO_FRAG.replace('#MANCHAS', () => ctx.ruidosGLSL(RUIDOS(v.k)) + ctx.celdasGLSL([...(v.k === 1 ? [['v', 'n*3.4+uOff']] : []), ['z', 'n*19.0+uOff', 'uCiv>1.5']]))), defines: { VAR: v.k, HEBRAS: v.k === 1 ? 2 : [5, 4, 3][N], FREC: v.k === 1 ? '9.0' : '15.0', CUBRE: ['0.42', '0.86', '0.42', '0.50'][v.k] },
      uniforms: { ...com, uEje: { value: ejes }, uOff: { value: new THREE.Vector3(...v.off) }, uAla: { value: C(v.pal.a ?? v.pal.l) }, uCiv: { value: v.civ } },
    }));
    const mesh = new THREE.Mesh(track(new THREE.SphereGeometry(0.985, Math.round(detail.seg * 0.75), Math.round(detail.seg * 0.375))), nuc); root.add(mesh);

    // Lista de hilos: [eje, arranque, C, D, X] con X = ancho, claridad, especial, torsión
    const H = [];
    const hilo = (e, C4, D4, X4) => { const a = V3(); const u = a.addScaledVector(e, -a.dot(e)).normalize(); H.push([e, u, C4, D4, X4]); return H[H.length - 1]; };
    if (v.k === 1) { // telarañas: radios y anillos con comba alrededor de varios centros
      const cen = []; for (let i = 0; i < v.telas; i++) { let b = V3(), m = -1; for (let k = 0; k < 7; k++) { const d = V3(), s = cen.length ? Math.min(...cen.map(c => 1 - c.dot(d))) : 1; if (s > m) { m = s; b = d; } } cen.push(b); }
      for (const c of cen) {
        const K = rng.int(7, 10), alto = rng.range(1.012, 1.05), base = V3().addScaledVector(c, 0); base.addScaledVector(c, -base.dot(c)).normalize();
        for (let k = 0; k < K; k++) { const e = base.clone().applyAxisAngle(c, k / K * Math.PI); hilo(e, [alto, 0, 0.004, 3, 0], [0, rng() * 6, 0, 0], [rng.range(...v.ancho), 0.9, 0, 0.4]); }
        const R = Math.round(rng.int(13, 20) * (N === 2 ? 0.6 : 1)), abre = rng.range(0.55, 0.85), u = base.clone().applyAxisAngle(c, Math.PI / 2);
        for (let r = 1; r <= R; r++) { const a = abre * Math.pow(r / R, 0.85); H.push([c, u, [alto + 0.002, Math.cos(a), 0.0, 1], [0, 0, 2 * K, (1 - Math.cos(a)) * 0.16], [v.ancho[0] * rng.range(0.7, 1), 0.85, 0, 0.3]]); }
      }
      for (let i = 0; i < Math.round(v.hilos * mult); i++) hilo(V3(), [rng.range(1.0, 1.05), rng.range(-0.5, 0.5), 0.006, rng.int(2, 5)], [0, rng() * 6, 0, 0], [rng.range(...v.ancho) * 0.8, 0.6, 0, 0.3]);
    } else {
      const n = Math.round(v.hilos * mult);
      for (let i = 0; i < n; i++) {
        const q = i / n, junto = v.k === 3 && rng.chance(0.74), e = junto ? new THREE.Vector3(1, rng.range(-0.3, 0.3) + rng.range(-0.2, 0.2), rng.range(-0.3, 0.3) + rng.range(-0.2, 0.2)).normalize() : v.k === 3 ? new THREE.Vector3(rng.range(-0.9, 0.9), rng.range(0.35, 1) * rng.sign(), rng.range(-0.9, 0.9)).normalize() : rng.chance(0.55) ? rng.pick(ejes).clone().addScaledVector(V3(), 0.42).normalize() : V3();
        hilo(e, [0.992 + q * v.capas, junto ? rng.range(0.24, 0.93) * rng.sign() : rng.range(-0.72, 0.72) * Math.sqrt(rng()), rng.range(0.003, 0.010), rng.int(2, 7)], [0, rng() * 6.283, 0, 0], [rng.range(...v.ancho) * (N === 2 ? 1.6 : N === 1 ? 1.25 : 1), 0.45 + 0.55 * q, 0, rng.range(0.6, 1.4)]);
      }
      for (let i = 0; i < v.rojos; i++) hilo(V3(), [1.0 + v.capas + rng.range(0.012, 0.05), rng.range(-0.6, 0.6), rng.range(0.006, 0.02), rng.int(2, 5)], [0, rng() * 6.283, 0, 0], [v.ancho[1] * rng.range(0.62, 0.95), 1, 1, 1]);
    }
    const vueltas = H.length;
    for (let i = 0; i < Math.round(v.sueltas * [1, 0.7, 0.5][N]); i++) hilo(V3(), [1, 0, 0, 0], [1, rng() * 6.283, rng.range(0.32, 0.8), 0], [v.ancho[1] * rng.range(0.4, 0.75), 0.95, v.k === 2 && i % 2 === 0 ? 1 : 0, 0.8]);
    const SEG = [112, 72, 40][N], g = track(new THREE.InstancedBufferGeometry()), pos = new Float32Array((SEG + 1) * 6), ix = [];
    for (let s = 0; s <= SEG; s++) { pos.set([s / SEG, -1, 0, s / SEG, 1, 0], s * 6); if (s < SEG) { const o = s * 2; ix.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
    const attr = (lista) => { const n = lista.length, a = { aE: new Float32Array(n * 3), aU: new Float32Array(n * 3), aC: new Float32Array(n * 4), aD: new Float32Array(n * 4) }; lista.forEach((h, i) => { a.aE.set(h[0].toArray(), i * 3); a.aU.set(h[1].toArray(), i * 3); a.aC.set(h[2].slice(0, 4), i * 4); a.aD.set(h[3], i * 4); }); return a; };
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(ix); g.instanceCount = H.length;
    const A = attr(H); for (const k in A) g.setAttribute(k, new THREE.InstancedBufferAttribute(A[k], k === 'aE' || k === 'aU' ? 3 : 4));
    g.setAttribute('aX', new THREE.InstancedBufferAttribute(new Float32Array(H.flatMap(h => h[4])), 4)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
    const hm = new THREE.Mesh(g, track(new THREE.ShaderMaterial({ vertexShader: inc(HILO_VERT), fragmentShader: HILO_FRAG, side: THREE.DoubleSide, uniforms: com }))); hm.name = 'hilos'; hm.frustumCulled = false; root.add(hm);

    // rocío (quieto) y farolillos (recorren los hilos altos)
    const altos = H.slice(Math.floor(vueltas * (v.k === 1 ? 0 : 0.7)), vueltas), sel = [], G4 = [];
    for (let i = 0; i < Math.round(v.rocio * mult); i++) { sel.push(rng.pick(altos)); G4.push(rng(), 0, rng.range(0.0045, 0.010), rng()); }
    for (let i = 0; i < Math.round([0, 0, 34, 90, 160, 260][v.civ] * mult); i++) { sel.push(rng.pick(altos)); G4.push(rng(), rng.range(0.002, 0.007) * rng.sign(), rng.range(0.008, 0.013), rng()); }
    if (sel.length) {
      const pg = track(new THREE.BufferGeometry()), B = attr(sel); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sel.length * 3), 3));
      for (const k in B) pg.setAttribute(k, new THREE.BufferAttribute(B[k], k === 'aE' || k === 'aU' ? 3 : 4)); pg.setAttribute('aG', new THREE.BufferAttribute(new Float32Array(G4), 4)); pg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.4);
      const uPx = { value: 400 }, tam = new THREE.Vector2(), pts = new THREE.Points(pg, track(new THREE.ShaderMaterial({ vertexShader: inc(GOTA_VERT), fragmentShader: GOTA_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...com, uPx } })));
      pts.onBeforeRender = (r) => { const rt = r.getRenderTarget(); uPx.value = (rt ? rt.height : r.getDrawingBufferSize(tam).y) * 0.5 * ctx.group.scale.x; }; pts.name = 'gotas'; pts.renderOrder = 4; root.add(pts);
    }
    // casitas-capullo
    const nC = Math.round([0, 5, 22, 52, 84, 120][v.civ] * mult);
    if (nC) {
      const cg = track(new THREE.SphereGeometry(1, 10, 8)), im = track(new THREE.InstancedMesh(cg, track(new THREE.ShaderMaterial({ vertexShader: CASA_VERT, fragmentShader: CASA_FRAG, uniforms: { ...com, uViva: { value: v.civ > 1 ? 1 : 0 } } })), nC));
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(), p = new THREE.Vector3(), foc = Array.from({ length: 2 + v.civ }, V3);
      for (let i = 0; i < nC; i++) { p.copy(rng.pick(foc)).addScaledVector(V3(), rng.range(0.05, 0.42)).normalize(); Q.setFromUnitVectors(Y, p); const t = rng.range(0.013, 0.024); S.set(t * 0.72, t * 1.25, t * 0.72); p.multiplyScalar(1.0 + v.capas + 0.012); p.y *= v.alarga; M.compose(p, Q, S); im.setMatrixAt(i, M); }
      im.name = 'casitas'; im.frustumCulled = false; root.add(im);
    }
    return { root, mesh };
  },
};

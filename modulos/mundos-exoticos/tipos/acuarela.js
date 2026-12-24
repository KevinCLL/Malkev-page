// Mundo acuarela · juego y arte
// Un planeta pintado a mano. El color se calcula como pigmento sobre papel (cuanto más pigmento, más oscuro y más
// saturado), con bordes donde se acumula, floraciones de agua y grano fijo al papel, no al planeta. Alrededor asoma
// el borde rasgado de la hoja con salpicaduras y lápiz, y sobre él crecen árboles, casas y globos de cuento.
// Cuatro técnicas: acuarela, gouache, lápices de colores y pastel.

const VARS = [
  {
    id: 'acuarela', t: 0, nombre: 'Acuarela clásica', peso: 34, tecnica: 'mojado sobre mojado',
    pals: [ // mar hondo, mar claro, tierra, bosque, cumbre · sombra · acento
      { c: [0x2f62c8, 0x4fb6d8, 0xe0a94a, 0x5c9c50, 0xb06a9a], s: 0x3c3f96, a: 0xe85a6a, papel: 0xf6efe0 },
      { c: [0x5a48c0, 0xa88ae8, 0xf0a0b4, 0x8a5cb0, 0xf0c070], s: 0x3a2f86, a: 0xff7a9a, papel: 0xf8eff2 },
      { c: [0x1f7f92, 0x72cfc0, 0xf0b070, 0xd86a5a, 0x7a5a9a], s: 0x2f4488, a: 0xf2c040, papel: 0xf5f0e2 },
    ],
  },
  {
    id: 'gouache', t: 1, nombre: 'Gouache', peso: 24, tecnica: 'capas opacas y pincel plano',
    pals: [
      { c: [0x274f8c, 0x3f8cb4, 0xf0c27a, 0x4f8f68, 0xf4ead4], s: 0x2a2a66, a: 0xf0643c, papel: 0xf2e8d2 },
      { c: [0x3d2f78, 0x7259b8, 0xf2a6b8, 0xb24f8a, 0xffe9d8], s: 0x241a56, a: 0xffc04a, papel: 0xf4e8ea },
      { c: [0x1f5a5c, 0x3f9a8c, 0xe8a65a, 0xc05a44, 0xf8e6c4], s: 0x1c2c58, a: 0xf4e07a, papel: 0xf4ead6 },
    ],
  },
  {
    id: 'lapices', t: 2, nombre: 'Lápices de colores', peso: 22, tecnica: 'trazo a trazo, sin prisa',
    pals: [
      { c: [0x2f56c0, 0x3fa0d0, 0xe88a3c, 0x3f9a4c, 0xa04a8c], s: 0x33348c, a: 0xe03a4a, papel: 0xf7f1e4 },
      { c: [0x6a3cc0, 0xb060d8, 0xf0608a, 0x4a7ac8, 0xe8a030], s: 0x3a2480, a: 0x2fa88a, papel: 0xf8f1ee },
    ],
  },
  {
    id: 'pastel', t: 3, nombre: 'Pastel', peso: 20, tecnica: 'polvo de color y la yema del dedo',
    pals: [
      { c: [0x6f86d8, 0x9cc8e8, 0xf4b8a0, 0xa8cf9a, 0xfff0d8], s: 0x4a4694, a: 0xf08ab0, papel: 0xb8a6b4 },
      { c: [0x8f70cc, 0xc8a8ec, 0xf8b8d0, 0xf0c890, 0xfff2e4], s: 0x3f3480, a: 0xffe08a, papel: 0x8a7fa4 },
      { c: [0x4f9aa0, 0x98d4c8, 0xf6c88c, 0xe08c84, 0xfff4dc], s: 0x32406e, a: 0xf4a45c, papel: 0x9aa8a4 },
    ],
  },
];

const VERT = /* glsl */`
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;varying vec3 vVista;varying vec4 vCen;
void main(){
  vObj=position;vWorldN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.0);vWorldPos=w.xyz;vec4 mv=viewMatrix*w;vVista=mv.xyz;
  vCen=vec4((viewMatrix*modelMatrix*vec4(0.0,0.0,0.0,1.0)).xyz,length(modelMatrix[0].xyz));gl_Position=projectionMatrix*mv;
}`;

// Coordenadas del papel: pegadas a la pantalla, con el planeta en el centro y radio 1
const PINTURA = /* glsl */`
uniform vec3 uPapel;uniform vec3 uSombra;
vec2 enPapel(vec3 v,vec4 c){return (v.xy/-v.z-c.xy/-c.z)*(-c.z)/c.w;}
vec3 pig(vec3 c,float d){return pow(clamp(c,vec3(0.012),vec3(1.0)),vec3(clamp(d,0.0,8.0)));}      // pigmento transparente: d = carga
float cu(float x){return x*x;}
float raya(float x,float dens){float w=fwidth(x);float t=abs(fract(x)-0.5)*2.0;return mix(smoothstep(1.0-dens-w,1.0-dens+w,t),dens,smoothstep(0.35,0.8,w));}
`;

// Todos los ruidos de la bola en un solo bucle (ver ruidosGLSL). g1 y g2: grano del papel; w: deformación; h y a: tierra y manchas; tc: el propio de cada técnica;
// nb1 y nb2: nubes; te y tf: temblor del contorno; to1: trozos de costa repasados
const RUIDOS = (t, fino) => [
  ['g1', 'vec3(pa*30.0,1.7)'], ...(fino ? [['g2', 'vec3(pa*78.0,4.1)']] : []), ['w.x', 'p*0.9+3.1'], ['w.y', 'p*0.9+17.7'], ['h', 'p+vec3(w*0.55,w.x*0.3)', 'OA'], ['a', 'p*1.8+11.0+vec3(w.yx*0.45,0.0)', 'OB'],
  ...(t === 0 ? [] : [['tc', ['', 'n*vec3(3.0,24.0,3.0)+vec3(w*1.4,0.0)', 'n*5.0+uOff', 'n*vec3(7.0,15.0,7.0)+vec3(w*2.0,1.0)'][t]]]),
  ['nb1', '(q+vec3(0.0,0.05*w.x,0.0))*vec3(1.5,4.4,1.5)+uOff.zxy'], ['nb2', '(q+vec3(0.0,0.05*w.x,0.0))*vec3(4.0,38.0,4.0)+uOff'],
  ['te', 'vec3(an*2.6,7.0+uOff.x)'], ['tf', 'vec3(an*9.0,2.0)'], ...(t === 1 ? [] : [['to1', 'n*3.0+4.0']]),
];
// y los de la hoja. ro, r2a y r2b: borde rasgado; g: grano; ma1, ma2 y ti1: manchas; zo1: dónde hay salpicaduras
const RUIDOS_HOJA = [['ro', 'vec3(d.xy*1.7,uOff.x)'], ['r2a', 'vec3(d.xy*7.0,uOff.y)'], ['r2b', 'vec3(pa*24.0,3.0)'], ['g', 'vec3(pa*30.0,1.7)'], ['ma1', 'vec3(pa*2.4,uOff.z)'], ['ma2', 'vec3(pa*7.0,uOff.x)'],
  ['ti1', 'vec3(pa*0.9,uOff.y)'], ['zo1', 'vec3(d.xy*1.3,uOff.z+5.0)']];

const FRAG = /* glsl */`
uniform vec3 uC0;uniform vec3 uC1;uniform vec3 uC2;uniform vec3 uC3;uniform vec3 uC4;uniform vec3 uAc;uniform vec3 uOff;uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uCivColor;
uniform float uTime;uniform float uEsc;uniform float uMar;uniform float uCas;uniform float uNub;uniform float uCiv;
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;varying vec3 vVista;varying vec4 vCen;
#RUIDO
#UTIL
#CIUDAD
#PINTURA
void main(){
  vec3 n=normalize(vObj);vec3 N=normalize(vWorldN);vec3 V=normalize(cameraPosition-vWorldPos);vec3 L=normalize(uLightDir);
  vec2 pa=enPapel(vVista,vCen);float fp=length(fwidth(pa));
  float gi=uTime*0.012;float cs=cos(gi),sn=sin(gi);vec3 q=vec3(n.x*cs-n.z*sn,n.y,n.x*sn+n.z*cs);
  vec3 p=n*uEsc+uOff;vec2 w=vec2(0.0),an=normalize(pa+1e-5);
  #MANCHAS
  #if FINO>0
    g2*=1.0-smoothstep(0.004,0.012,fp);
  #else
    float g2=0.0;
  #endif
  float gr=g1*0.55+g2*0.6;h=h+0.018*g1-uMar;               // h > 0: tierra
  float casq=smoothstep(uCas-0.05,uCas+0.02,abs(n.y)+0.10*a);
  float ti=smoothstep(-0.008,0.008,h);
  vec3 cM=mix(uC0,uC1,smoothstep(-0.38,0.02,h+a*0.25));vec3 cT=mix(uC2,uC3,smoothstep(-0.12,0.22,a+w.x*0.18));cT=mix(cT,uC4,smoothstep(0.24,0.42,h+a*0.1));
  vec3 c=mix(cM,cT,ti);
  // luz: aguadas de sombra con el borde mojado, nunca negro
  float dl=dot(N,L)+0.10*w.y+0.045*g1;
  float s1=smoothstep(0.34,0.20,dl);float s2=smoothstep(0.02,-0.12,dl+0.10*a);
  vec3 r;vec3 luz=mix(uLightColor,vec3(0.86,0.88,1.0),s2);
  float som=s1*0.55+s2*0.80;
  #if TEC==0
    // floraciones: el agua empuja el pigmento y lo deja en un cerco
    vec3 v=voronoi(n*2.3+uOff+vec3(w*0.22,0.0)+0.055*g1);float rr=v.x+0.05*a;float fl=step(0.42,v.z);
    float D=0.56+0.55*a+fl*(0.62*exp(-cu((rr-0.40)*15.0))-0.34*smoothstep(0.42,0.08,rr));
    D+=0.95*exp(-abs(h)*30.0)*smoothstep(0.0,0.02,abs(h));                 // el pigmento se acumula en la orilla
    float ve=a-0.10;D+=ti*(smoothstep(0.0,0.012,ve)*0.26+0.36*exp(-ve*46.0)*step(0.0,ve));   // segunda capa, ya seca la primera
    float hueco=smoothstep(0.004,0.016,abs(h)+0.004*g2)*(1.0-casq);
    D*=(1.0+0.42*gr);D=max(D,0.10);
    r=uPapel*mix(vec3(1.0),pig(c,D*0.86),hueco);
    r=mix(r,uPapel*pig(uC1,0.22+0.2*gr),casq);
    float Ds=som+0.42*exp(-cu((dl-0.20)*20.0))+0.38*exp(-cu((dl+0.12+0.10*a)*17.0));
    r*=pig(uSombra,Ds*(0.72+0.22*gr));
  #elif TEC==1
    // gouache: planos opacos, cerdas del pincel y tres luces
    float ce=tc,hh=h+0.030*ce;float aa=0.010;
    c=uC0;c=mix(c,uC1,smoothstep(-0.20-aa,-0.20+aa,hh));c=mix(c,mix(uC1,vec3(1.0),0.55),smoothstep(-0.045-aa,-0.045+aa,hh));
    c=mix(c,uC2,smoothstep(-aa,aa,hh));c=mix(c,uC3,smoothstep(0.11-aa,0.11+aa,hh+0.10*a));c=mix(c,mix(uC3,uC2,0.45)*0.86,smoothstep(0.24-aa,0.24+aa,hh+0.08*a));c=mix(c,uC4,smoothstep(0.36-aa,0.36+aa,hh));
    c=mix(c,uC4,casq);float dd=dl+0.07*ce;
    float b1=smoothstep(0.40,0.36,dd),b2=smoothstep(0.08,0.04,dd),b3=smoothstep(-0.20,-0.25,dd);
    r=c*(0.80+0.11*ce+0.05*g1);r=mix(r,r*pig(uSombra,0.26),b1);r=mix(r,r*pig(uSombra,0.46),b2);r=mix(r,r*pig(uSombra,0.34),b3);
    float luces=smoothstep(0.80,0.84,dd+0.05*ce);r=mix(r,min(c*1.16+0.08,vec3(0.9)),luces*0.6);
  #elif TEC==2
    // lápices: tres tramas que siguen la forma; la presión manda
    float to=clamp(0.52+0.42*a+0.34*exp(-abs(h)*22.0)+som*0.55,0.12,1.0)*(1.0-casq*0.75);
    float t1=0.55*tc;float x1=dot(n,normalize(vec3(0.25,1.0,0.3)))*58.0+t1;float x2=dot(n,normalize(vec3(1.0,0.35,-0.4)))*54.0-t1;float x3=dot(n,normalize(vec3(-0.5,0.7,1.0)))*50.0+t1*0.7;
    float gg=0.72+0.55*gr;
    float k1=raya(x1,clamp(to*1.05,0.0,0.92));float k2=raya(x2,clamp((to-0.30)*1.15,0.0,0.85));float k3=raya(x3,clamp((to-0.62)*1.3,0.0,0.8));
    vec3 c2=mix(cT.gbr*0.5+cT*0.5,cM.brg*0.35+cM*0.65,1.0-ti);
    r=uPapel*pig(c,0.20+0.10*gr);r*=mix(vec3(1.0),pig(c,1.0),k1*gg);r*=mix(vec3(1.0),pig(c2,0.72),k2*gg);r*=mix(vec3(1.0),pig(mix(c,uSombra,0.65),0.9),k3*gg);
    r*=pig(uSombra,s2*(0.52+0.2*k2)+s1*0.16*k2);
  #else
    // pastel: polvo de color que solo se agarra al relieve del papel
    float ci=0.5+0.5*tc;
    c=mix(cM,cT,smoothstep(-0.05,0.05,h+0.03*g2));c=mix(c,uC4,casq);c=mix(c,c*1.12+0.05,ci*0.5);
    float ag=smoothstep(-0.62,0.18,gr+0.55+0.30*a-0.22*ci);
    r=mix(uPapel*0.52,c*0.84,ag);r=mix(r,r*pig(uSombra,0.62),s1*0.75);r=mix(r,mix(uSombra*0.55,r*pig(uSombra,0.9),0.62),s2*(0.75+0.25*ag));
    r+=uAc*0.10*exp(-cu((dl-0.16)*5.5))*ag;                           // un difuminado cálido en el terminador
  #endif
  // nubes: pinceladas de blanco con las cerdas marcadas
  float nb=nb1+0.34*nb2;
  float nu=smoothstep(uNub,uNub+(TEC==1?0.05:0.20),nb);float bo=smoothstep(uNub-0.16,uNub,nb)*(1.0-nu);
  vec3 bl=uPapel*(TEC==3?1.25:1.06);r*=1.0-0.16*bo;
  r=mix(r,bl*pig(uSombra,som*0.66)*(1.0+0.05*gr),nu*(TEC==2?0.72:0.9)*(TEC==0?0.92+0.2*gr:1.0));
  // lápiz: contorno que tiembla, repasado a trozos, y costas insinuadas
  float b=sqrt(max(1.0-cu(max(dot(N,V),0.0)),0.0));
  float la=mxLinea(b-0.984-0.006*te-0.002*tf,0.0032)+mxLinea(b-0.962+0.010*tf,0.0020)*smoothstep(0.05,0.35,te);
  #if TEC!=1
    la+=mxLinea(h,0.0045)*smoothstep(0.0,0.4,to1)*0.55;
  #endif
  r*=mix(vec3(1.0),vec3(0.30,0.27,0.36),clamp(la,0.0,1.0)*(0.62+0.25*g2)*(TEC==1?0.4:1.0));
  r*=luz*(0.80+0.10*clamp(dl,0.0,1.0));
  if(uCiv>1.5){float ci=min(civLights(n,min(uCiv,3.0),uOff),1.0)*ti*(1.0-nu);r=mix(r,uCivColor*1.25,ci*s2*0.75);}
  gl_FragColor=vec4(r,1.0);
  #include <colorspace_fragment>
}`;

// La hoja: borde rasgado, manchas que se salieron y salpicaduras
const HOJA_VERT = /* glsl */`
varying vec3 vVista;varying vec4 vCen;
void main(){
  vec4 c=modelViewMatrix*vec4(0.0,0.0,0.0,1.0);float R=length(modelMatrix[0].xyz);vCen=vec4(c.xyz,R);
  c.xy+=position.xy*1.75*R;vVista=c.xyz;gl_Position=projectionMatrix*c;
}`;
const HOJA_FRAG = /* glsl */`
uniform vec3 uC0;uniform vec3 uC2;uniform vec3 uC3;uniform vec3 uAc;uniform vec3 uOff;uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uGrosor;varying vec3 vVista;varying vec4 vCen;
#RUIDO
#PINTURA
void main(){
  vec3 rd=normalize(vVista);vec3 ce=rd*dot(vCen.xyz,rd)-vCen.xyz;float b=length(ce)/vCen.w;vec3 d=ce/(b*vCen.w+1e-5);
  if(b>1.62)discard;
  vec2 pa=enPapel(vVista,vCen);float fb=fwidth(b)+0.002;
  #MANCHAS
  float r2=r2a*0.5+r2b*0.5;
  float an=1.0+uGrosor*(1.0+0.62*ro)+0.014*r2;                             // borde rasgado
  float hoja=smoothstep(fb,-fb,b-an);float fibra=smoothstep(0.022,0.0,an-b);
  vec3 L=normalize((viewMatrix*vec4(uLightDir,0.0)).xyz);float dl=dot(d,L);float s=smoothstep(0.25,-0.25,dl+0.06*r2);
  // color que se salió de la línea
  float m=ma1+0.25*ma2;float ma=smoothstep(0.30,0.36,m-(b-1.0)*2.2);float mb=exp(-abs(m-(b-1.0)*2.2-0.34)*26.0);
  vec3 tin=mix(uC0,uC2,smoothstep(-0.3,0.3,ti1));
  vec3 c=uPapel*mix(vec3(1.0),pig(tin,0.55+0.7*mb+0.25*g),ma*step(1.0,b));
  c=mix(c,uPapel*1.05,fibra*0.7);
  float al=hoja;
  // salpicaduras: gotas sueltas, unas en el papel y otras flotando
  float zo=smoothstep(0.05,0.75,zo1+0.15)*smoothstep(1.60,1.10,b);
  vec3 v=voronoi(vec3(pa*7.5,uOff.x));float ra=0.05+0.20*fract(v.z*7.3)*fract(v.z*3.1);float gd=v.x-ra-0.35*abs(uOff.z-floor(uOff.z)-0.5)*0.05;
  float go=smoothstep(fb*7.5,-fb*7.5,gd)*step(1.0-zo*0.72,v.z)*zo;vec3 gc=v.z*7.0-floor(v.z*7.0)<0.4?uC3:v.z*7.0-floor(v.z*7.0)<0.7?uAc:uC0;
  vec3 gotas=uPapel*pig(gc,0.75+0.8*exp(gd*30.0));
  if(TEC!=2){c=mix(c,gotas,go);al=max(al,go*0.95);}
  c*=pig(uSombra,s*0.95)*mix(uLightColor,vec3(0.86,0.88,1.0),s)*0.86;
  if(al<0.01)discard;
  gl_FragColor=vec4(c,al);
  #include <colorspace_fragment>
}`;

// Recortables: árboles, casas, faros, flores y globos, dibujados en un cuadrado que mira a cámara
const REC_VERT = /* glsl */`
attribute vec3 aDir;attribute vec4 aQ;attribute vec3 aCol;attribute vec2 aE;uniform float uTime;varying vec2 vU;varying vec4 vQ;varying vec3 vCol;varying vec3 vRad;
void main(){
  vU=aE;vQ=aQ;vCol=aCol;float R=length(modelMatrix[0].xyz);vec3 d=aDir;float alt=0.985;
  if(aQ.y>4.5){float a=uTime*0.012*(0.6+aQ.z)+aQ.z*40.0;float c=cos(a),s=sin(a);d=vec3(d.x*c-d.z*s,d.y,d.x*s+d.z*c);alt=1.13+0.09*fract(aQ.z*7.7)+0.008*sin(uTime*0.5+aQ.z*30.0);}
  vec3 up=normalize(mat3(modelMatrix)*d);vec3 b=(modelMatrix*vec4(d*alt,1.0)).xyz;vRad=up;
  vec3 V=normalize(cameraPosition-b);vec3 camUp=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  if(aQ.y>4.5)up=normalize(up*0.25+camUp);else up=normalize(up+camUp*0.30);
  vec3 si=normalize(cross(up,V));float me=aQ.y<4.5?0.05*sin(uTime*0.7+aQ.z*50.0)*aE.y*step(aQ.y,1.5):0.0;
  b+=(si*(aE.x+me)+up*aE.y)*aQ.x*R;gl_Position=projectionMatrix*viewMatrix*vec4(b,1.0);
}`;
const REC_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uCivColor;uniform vec3 uAc;varying vec2 vU;varying vec4 vQ;varying vec3 vCol;varying vec3 vRad;
#RUIDO
#PINTURA
float caja(vec2 p,vec2 c,vec2 h){vec2 d=abs(p-c)-h;return max(d.x,d.y);}
void main(){
  vec2 u=vU;float t=vQ.y;float az=vQ.z*37.0;float tr=0.035*snoise(vec3(u*3.0,az));float d=1.0;float d2=1.0;vec3 c2=uAc;float luz=0.0;float lin=1.0;
  if(t<0.5){float an=atan(u.y-0.86,u.x+1e-7);d=length((u-vec2(0.0,0.86))*vec2(1.0,1.06))-0.46-0.05*sin(an*5.0+az)-tr;d2=caja(u,vec2(0.0,0.28),vec2(0.045,0.28));c2=vec3(0.32,0.2,0.14);}
  else if(t<1.5){float y=clamp((u.y-0.18)/1.25,0.0,1.0);d=max(abs(u.x)-0.42*(1.0-y)*(0.72+0.28*fract(y*3.0+0.001))-tr*0.6,max(0.18-u.y,u.y-1.43));d2=caja(u,vec2(0.0,0.1),vec2(0.05,0.12));c2=vec3(0.32,0.2,0.14);}
  else if(t<2.5){ // casa con tejado
    d=caja(u,vec2(0.0,0.30),vec2(0.40,0.32))-tr*0.4;float y=(u.y-0.58)/0.42;d2=max(abs(u.x)-0.56*(1.0-y)-0.02,max(-y*0.42,(y-1.0)*0.42));c2=vCol*vec3(0.9,0.45,0.4)+vec3(0.12,0.0,0.0);
    luz=max(step(caja(u,vec2(-0.17,0.34),vec2(0.09,0.10)),0.0),step(caja(u,vec2(0.18,0.24),vec2(0.09,0.20)),0.0));lin=min(abs(caja(u,vec2(-0.17,0.34),vec2(0.09,0.10))),abs(caja(u,vec2(0.18,0.24),vec2(0.09,0.20))));
  }else if(t<3.5){ // faro o torre
    float an=mix(0.22,0.13,clamp(u.y/1.15,0.0,1.0));d=max(abs(u.x)-an-tr*0.4,max(-u.y,u.y-1.15));d2=max(abs(u.x)-0.20*(1.0-max((u.y-1.32)/0.22,0.0)),max(1.15-u.y,u.y-1.52));
    luz=step(caja(u,vec2(0.0,1.24),vec2(0.12,0.08)),0.0)+step(length(u-vec2(0.0,0.62))-0.055,0.0)+step(length(u-vec2(0.0,0.30))-0.055,0.0);lin=abs(fract(u.y*2.6)-0.5)*0.4+0.02;
  }else if(t<4.5){float an=atan(u.y-0.72,u.x+1e-7);float r=length(u-vec2(0.0,0.72));d=r-0.23-0.12*cos(an*5.0+az)-tr;d2=caja(u,vec2(0.02*sin(u.y*6.0),0.26),vec2(0.028,0.27));c2=vec3(0.2,0.42,0.2);luz=step(r,0.09)*0.35;}
  else{ // globo
    float r=length((u-vec2(0.0,0.95))*vec2(1.0,0.88));d=r-0.44;d=min(d,max(abs(u.x)-0.10-0.5*max(u.y-0.45,0.0),max(0.44-u.y,u.y-0.72)));d2=caja(u,vec2(0.0,0.20),vec2(0.10,0.07));c2=vec3(0.42,0.26,0.16);
    float cu=min(abs(abs(u.x)-0.09),1.0);if(u.y<0.46&&u.y>0.26&&cu<0.014)d2=-0.01;luz=0.25*smoothstep(0.5,0.0,length(u-vec2(0.0,0.56)));
  }
  float df=min(d,d2);float w=fwidth(df)+0.004;if(df>0.055)discard;                 // reborde de papel, como un recortable
  float dia=dot(vRad,normalize(uLightDir));float s=smoothstep(0.22,-0.12,dia+tr);
  vec3 c=uPapel*1.02;
  float lad=0.72+0.5*smoothstep(-0.4,0.5,u.x*sign(viewMatrix[0][0]*uLightDir.x+0.001)*-1.0)+0.4*snoise(vec3(u*2.2,az+4.0));
  vec3 f1=uPapel*pig(vCol,TEC==1?0.9:lad+0.8*exp(d*26.0)),f2=uPapel*pig(c2,0.8+0.5*exp(d2*26.0));
  if(t>4.5&&t<5.5&&d<0.0&&u.y>0.5)f1=mix(f1,uPapel*pig(uAc,0.8),step(0.5,fract(u.x*3.4/(0.35+sqrt(max(0.2-cu(u.y-0.95),0.02)))+0.25)));
  c=mix(c,f1,smoothstep(w,-w,d));c=mix(c,f2,smoothstep(w,-w,d2));
  float lz=min(abs(d),abs(d2));if(d2<0.0)lz=abs(d2);c*=mix(1.0,0.36,smoothstep(0.022+w,0.010,min(lz,lin)));
  c*=pig(uSombra,s*1.0)*mix(uLightColor,vec3(0.86,0.88,1.0),s)*0.88;
  c=mix(c,uCivColor*mix(0.62,1.45,s),clamp(luz,0.0,1.0)*step(0.5,vQ.w));
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`;

export default {
  id: 'acuarela',
  nombre: 'Mundo acuarela',
  familia: 'ludico',
  zonas: ['habitable'],
  peso: 6,
  descripcionCorta: 'Pintado a mano, con el lápiz todavía asomando y alguna gota fuera de la línea.',
  epitetos: ['de Acuarela', 'el Pintado', 'de los Bordes Mojados', 'a Mano Alzada', 'de Cuento', 'del Papel en Blanco', 'el Abocetado', 'de la Segunda Capa'],
  radioKm: [900, 4200],
  lunas: [0, 3],
  lunaPesos: { rocosa: 4, helada: 3, oceano: 2, exotica: 2 },
  civilizacion: [22, 10, 30, 22, 10, 6],

  spec(rng, base) {
    const V = rng.weighted(VARS.map(v => [v, v.peso]));
    const pal = rng.pick(V.pals), [c0, c1, c2, c3, c4] = pal.c;
    const mar = rng.range(-0.12, 0.13), capas = rng.int(3, 14), agua = rng.pick(['un vaso', 'dos vasos y medio', 'un bote de mermelada', 'una tetera entera']);
    return {
      meta: {
        temperatura: Math.round(rng.range(6, 26)), gravedad: +rng.range(0.18, 0.7).toFixed(2), duracionDia: +rng.range(16, 34).toFixed(1), habitabilidad: rng.int(45, 88),
        radioKm: Math.round(rng.range(900, 4200)),
        atmosfera: 'húmeda y limpia, con olor a papel mojado',
        descripcion: [
          'Todavía se ve el lápiz por debajo. Nadie se ha atrevido a borrarlo.',
          'El cielo se moja, el color corre y a la mañana siguiente hay una bahía nueva cerca de {lugar}.',
          'Aquí no hay fronteras: hay bordes donde el pigmento se paró a descansar.',
          'Si te acercas mucho, se nota el grano del papel. Si te acercas más, alguien te pide que no toques, que está fresco.',
          'Las sombras son azules porque el negro, dicen, es de mala educación.',
          'Tiene el tamaño justo para caber en una página doble de un cuento.',
          'Le cayó una gota fuera de la línea y decidieron que era un archipiélago.',
        ],
        lugares: ['la Bahía Sin Secar', 'el Bosque de Dos Verdes', 'la Página de al Lado', 'el Cerco del Vaso', 'las Colinas del Boceto', 'el Cabo de la Gota', 'el Margen Izquierdo'],
        leyendas: [
          'Dicen que en {lugar} hay una firma pequeñita, abajo a la derecha, y que cambia cada vez que alguien la encuentra.',
          'Los viajeros que se duermen en {lugar} se despiertan un poco más coloridos.',
          'Un pintor lo empezó un domingo por la tarde; el planeta sigue esperando a que se decida con el cielo.',
          'En {lugar} hay un hueco blanco que nadie pinta: es para quien venga después.',
          'Quien moja un dedo en su mar puede corregir una sola cosa del paisaje. Casi todos corrigen una nube.',
        ],
        civFrases: [
          'Sus pueblos son de cuento: tejados torcidos, chimeneas con humo y siempre alguien en la ventana.',
          'Viajan en globo porque así se ve mejor el dibujo.',
          'El ayuntamiento reparte agua limpia para los pinceles los lunes, miércoles y viernes.',
          'Su farero enciende la luz con una pincelada amarilla y la apaga con un vaso de agua.',
          'Resuelven las discusiones pintando encima. La isla ya va por la séptima capa.',
        ],
        extras: { Variante: V.nombre, 'Técnica': V.tecnica, Capas: `${capas}`, 'Agua gastada': agua },
        superficie: {
          caminable: true, plataforma: null, suelo: 'papel', paleta: [c1, c2, c3, c4, pal.papel], rugosidad: 0.3, relieve: 0.35,
          biomas: ['pradera aguada', 'bosque de manchas', 'playa sin pintar'], liquido: { tipo: 'agua de aclarar pinceles', color: c0, nivel: +(0.42 + mar).toFixed(2) },
          cielo: { dia: base.hsl(0.57, 0.5, 0.8), horizonte: pal.papel, noche: pal.s, estrellasDeDia: false }, niebla: { color: pal.papel, densidad: 0.22 }, luzAmbiente: c1,
          emisivo: null, flora: ['arboles redondos', 'flores a brochazos', 'pradera de trazos'], rocas: ['cantos difuminados', 'torres de faro', 'cupulas torcidas'],
          particulas: ['gotas de color'], clima: ['lluvia fina que corre los colores', 'niebla blanca'], sonido: ['pincel en un vaso', 'grillos'],
          fauna: ['bandadas de trazos', 'pastadores de cuento'], vida: 0.55,
        },
      },
      visual: {
        t: V.t, pal: pal.c, som: pal.s, ac: pal.a, papel: pal.papel, mar, esc: rng.range(1.25, 2.1), cas: rng.range(0.8, 1.02), nub: rng.range(0.42, 0.66), off: [rng.range(-30, 30), rng.range(-30, 30), rng.range(-30, 30)],
        grosor: rng.range(0.028, 0.06), arboles: rng.int(60, 130), pinos: rng.range(0.1, 0.8),
        atmo: null, extent: 1.14, radioGravedad: 1.06, rings: 0.1, ringHue: rng(), spin: rng.range(0.03, 0.06), civColor: rng.pick([0xffd070, 0xffe08a, 0xffb868]), sombras: false,
      },
    };
  },

  build(v, ctx) {
    const { THREE, track, rng, detail } = ctx, C = (h) => new THREE.Color(h);
    const N = { alta: 0, media: 1, baja: 2 }[detail.nivel];
    const inc = (s, ruidos = []) => s.replace('#MANCHAS', () => ctx.ruidosGLSL(ruidos)).replace('#RUIDO', ctx.NOISE_GLSL).replace('#UTIL', ctx.UTIL_GLSL).replace('#CIUDAD', ctx.CITY_GLSL).replace('#PINTURA', PINTURA);
    const root = new THREE.Group(), [c0, c1, c2, c3, c4] = v.pal.map(C);
    const papel = C(v.papel).multiplyScalar(0.92), comunes = {
      uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uCivColor: { value: C(v.civColor) }, uPapel: { value: papel }, uSombra: { value: C(v.som) }, uAc: { value: C(v.ac) }, uOff: { value: new THREE.Vector3(...v.off) },
      uC0: { value: c0 }, uC1: { value: c1 }, uC2: { value: c2 }, uC3: { value: c3 }, uC4: { value: c4 },
    };
    const mat = track(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: inc(FRAG, RUIDOS(v.t, N < 2)), defines: { TEC: v.t, OA: [5, 4, 3][N], OB: [4, 3, 2][N], FINO: N < 2 ? 1 : 0 },
      uniforms: { ...comunes, uEsc: { value: v.esc }, uMar: { value: v.mar }, uCas: { value: v.cas }, uNub: { value: v.nub }, uCiv: { value: v.civ } } }));
    const mesh = new THREE.Mesh(track(new THREE.SphereGeometry(1, detail.seg, detail.seg / 2)), mat); root.add(mesh);

    const hg = track(new THREE.PlaneGeometry(2, 2)); hg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.8);
    const hoja = new THREE.Mesh(hg, track(new THREE.ShaderMaterial({ vertexShader: HOJA_VERT, fragmentShader: inc(HOJA_FRAG, RUIDOS_HOJA), defines: { TEC: v.t }, transparent: true, depthWrite: false, uniforms: { ...comunes, uGrosor: { value: v.grosor } } })));
    hoja.name = 'hoja'; hoja.renderOrder = 1;

    // recortables de cuento
    const G = { d: [], q: [], c: [], e: [], i: [] }; let nq = 0;
    const pon = (dir, tam, tipo, col, viva = 1) => {
      const z = rng(); for (const [x, y] of [[-0.72, -0.12], [0.72, -0.12], [0.72, 1.62], [-0.72, 1.62]]) { G.d.push(dir.x, dir.y, dir.z); G.q.push(tam, tipo, z, viva); G.c.push(col.r, col.g, col.b); G.e.push(x, y); }
      const o = nq * 4; G.i.push(o, o + 1, o + 2, o, o + 2, o + 3); nq++;
    };
    const mult = [1, 0.65, 0.35][N], t = new THREE.Vector3(), bosques = Array.from({ length: 7 }, () => new THREE.Vector3(...rng.dir()));
    const cerca = (lista, r) => t.copy(rng.pick(lista)).addScaledVector(new THREE.Vector3(...rng.dir()), rng.range(0.05, r)).normalize().clone();
    const verdes = [c3, c3, c2, C(v.ac)];
    for (let i = 0; i < Math.round(v.arboles * mult); i++) pon(cerca(bosques, 0.55), rng.range(0.05, 0.095), rng.chance(v.pinos) ? 1 : 0, rng.pick(verdes));
    for (let i = 0; i < Math.round(34 * mult); i++) pon(new THREE.Vector3(...rng.dir()), rng.range(0.05, 0.085), 4, rng.pick([C(v.ac), c4, c2]), 1);
    const nC = Math.round([0, 5, 26, 54, 84, 120][v.civ] * mult), pueblos = Array.from({ length: Math.max(1, Math.min(9, 2 + v.civ)) }, () => new THREE.Vector3(...rng.dir()));
    for (let i = 0; i < nC; i++) pon(cerca(pueblos, 0.34), rng.range(0.055, 0.09), rng.chance(0.14) ? 3 : 2, rng.pick([C(v.papel), c2, C(v.ac), c4]), v.civ === 1 ? 0 : 1);
    for (let i = 0; i < Math.round([0, 0, 4, 11, 18, 28][v.civ] * mult); i++) { const d = rng.dir(); d[1] *= 0.7; pon(new THREE.Vector3(...d).normalize(), rng.range(0.07, 0.115), 5, rng.pick([C(v.papel), c2, c1])); }
    const rg = track(new THREE.BufferGeometry());
    rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nq * 12), 3)); rg.setAttribute('aDir', new THREE.BufferAttribute(new Float32Array(G.d), 3)); rg.setAttribute('aQ', new THREE.BufferAttribute(new Float32Array(G.q), 4));
    rg.setAttribute('aCol', new THREE.BufferAttribute(new Float32Array(G.c), 3)); rg.setAttribute('aE', new THREE.BufferAttribute(new Float32Array(G.e), 2)); rg.setIndex(G.i); rg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.4);
    const rec = new THREE.Mesh(rg, track(new THREE.ShaderMaterial({ vertexShader: REC_VERT, fragmentShader: inc(REC_FRAG), defines: { TEC: v.t }, side: THREE.DoubleSide, uniforms: comunes })));
    rec.name = 'recortables'; rec.renderOrder = 2; root.add(rec);
    return { root, mesh, fixed: hoja };
  },
};

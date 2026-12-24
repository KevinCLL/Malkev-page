// Jaula de Dyson · artificial
// Una celosía geodésica de verdad (poliedro de Goldberg: vigas, nodos y celdas de seis lados, con sus doce pentágonos)
// alrededor de una estrella diminuta o de un mundo jardín. Los paneles se abren por oleadas, la luz escapa en haces por
// los huecos y, según la semilla, está terminada, en obras con grúas y soldaduras, abandonada con hiedra o suelta en enjambre.

const VARS = [
  { id: 'completa', k: 0, nombre: 'Completa', peso: 20, f: [6, 7], rn: 0.42 },
  { id: 'obras', k: 1, nombre: 'En construcción', peso: 20, f: [5, 6], rn: 0.38 },
  { id: 'abandonada', k: 2, nombre: 'Abandonada', peso: 16, f: [5, 6], rn: 0.30 },
  { id: 'jardin', k: 3, nombre: 'Un mundo dentro', peso: 17, f: [5, 6], rn: 0.62 },
  { id: 'estrella', k: 4, nombre: 'Una estrella dentro', peso: 14, f: [4, 5], rn: 0.46 },
  { id: 'enjambre', k: 5, nombre: 'Enjambre', peso: 13, f: [0, 0], rn: 0.44 },
];
const PALS = [
  { n: 'champán y azul noche', m: 0xd8c4a0, m2: 0x8a7048, p: 0x141c44, p2: 0x2c2868, l: 0xffb458, s: 0xffbe68 },
  { n: 'porcelana y violeta', m: 0xd4d6e8, m2: 0x747a98, p: 0x1e1448, p2: 0x42206a, l: 0xb478ff, s: 0xc896ff },
  { n: 'grafito y ámbar', m: 0x6a6e80, m2: 0x343848, p: 0x2e1c10, p2: 0x54341a, l: 0xff9c3c, s: 0xff8440 },
  { n: 'cobre y turquesa', m: 0xcc9070, m2: 0x744a38, p: 0x0c2c38, p2: 0x145058, l: 0x4ce4d8, s: 0x9ae4ff },
  { n: 'marfil y granate', m: 0xe6dce4, m2: 0x907c98, p: 0x3c1032, p2: 0x641c4a, l: 0xff6eb0, s: 0xff9cc0 },
];
const JARDINES = [ // mar, playa y pradera, bosque, montaña, nube
  { a: 0x0e3c6c, b: 0xb8a868, c: 0x2c6a3c, d: 0x8c7c74, e: 0xf4f6ff }, { a: 0x1c4c6c, b: 0xc89cc0, c: 0x6c3c88, d: 0xb09cc8, e: 0xffeef8 }, { a: 0x0c5058, b: 0xd8b070, c: 0xb06030, d: 0x7c5048, e: 0xfff2e0 },
];

const LUZ = /* glsl */`
uniform vec3 uLightColor;uniform float uTime;uniform vec3 uNuc;uniform float uNucI;uniform float uAbierto;uniform vec3 uLuz;uniform vec3 uCivColor;uniform float uCiv;
varying vec3 vO;varying vec3 vN;varying vec3 vLo;varying vec3 vCo;
vec3 entorno(vec3 r,vec3 L){float d=dot(r,L);float v=smoothstep(0.02,0.10,abs(fract(r.y*1.25+r.x*0.35+0.3)-0.5));vec3 c=mix(vec3(0.024,0.022,0.052),vec3(0.22,0.21,0.30),smoothstep(-0.6,1.0,d));
  c+=uLightColor*(0.50*smoothstep(0.20,0.62,d)*v+2.6*smoothstep(0.982,0.997,d))+vec3(0.08,0.07,0.16)*smoothstep(0.35,1.0,r.y);return c;}
// la luz de la estrella de fuera atraviesa la jaula y llega a medias al otro lado
float paso(vec3 p,vec3 L){return mix(uAbierto,1.0,smoothstep(-0.22,0.10,dot(normalize(p),L)));}
vec3 nucleo(vec3 p,vec3 N,vec3 R){vec3 d=-p;float r2=max(dot(d,d),0.25);d/=sqrt(r2);return uNuc*uNucI*(max(dot(N,d),0.0)*0.62+0.9*smoothstep(0.86,0.99,dot(R,d)))/r2;}`;
const GIRA = /* glsl */`
vec3 giraE(vec3 p,vec3 e,float a){float c=cos(a),s=sin(a);return p*c+cross(e,p)*s+e*dot(e,p)*(1.0-c);}
float h11(float x){return fract(sin(x*91.7)*4375.85);}`;
const OLA = /* glsl */`uniform vec3 uOla;uniform float uMov;float abre(vec3 c,float az){return uMov*smoothstep(0.35,1.0,sin(uTime*0.26+dot(c,uOla)*3.4+az*0.7));}`;
const VAR_V = `varying vec3 vO;varying vec3 vN;varying vec3 vLo;varying vec3 vCo;uniform vec3 uLightDir;uniform float uTime;`;
const FIN_V = `mat4 inv=inverse(modelMatrix);vLo=(inv*vec4(uLightDir,0.0)).xyz;vCo=(inv*vec4(cameraPosition,1.0)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(vO,1.0);`;

// Paneles: prismas con la forma exacta de su celda; giran sobre su eje al abrirse y los sueltos van a la deriva
const PAN_VERT = /* glsl */`
attribute vec3 aC;attribute vec3 aE;attribute vec4 aD;attribute vec2 aQ;varying vec4 vD;varying vec2 vQ;varying vec3 vQo;
${VAR_V}
#GIRA
#OLA
void main(){
  float s=abre(aC,aD.x);vec3 p=position-aC,c=aC;float a=aD.y+s*1.05;vec3 e=aE;vQo=p;
  if(aD.z>0.0){a+=aD.x*6.0+uTime*(aD.x-0.5)*0.22;e=normalize(vec3(aD.x-0.5,fract(aD.x*7.0)-0.5,fract(aD.x*13.0)-0.5)+0.001);c*=1.0+aD.z*(0.75+0.25*sin(uTime*0.10+aD.x*20.0));}
  vN=giraE(normal,e,a);vO=c*(1.0+0.035*s)+giraE(p,e,a);vD=vec4(aD.x,s,aD.zw);vQ=aQ;${FIN_V}
}`;
const PAN_FRAG = /* glsl */`
uniform vec3 uPan;uniform vec3 uPan2;uniform vec3 uMet;varying vec4 vD;varying vec2 vQ;varying vec3 vQo;
#LUZ
#RUIDO
#UTIL
void main(){
  vec3 N=normalize(vN),V=normalize(vCo-vO),L=normalize(vLo);if(dot(N,V)<0.0)N=-N;float az=vD.x;float ed=clamp(vQ.x,0.0,1.0);float pa=paso(vO,L);vec3 R=reflect(-V,N);float mu=max(dot(N,V),0.0);float F=pow(max(1.0-mu,0.0),5.0);vec3 r;
  float an=1.0/6.0;float ani=fract(ed*5.0);float w=max(fwidth(ed)*5.0,1e-4);float li=smoothstep(0.09+w,0.09,min(ani,1.0-ani))*clamp(0.35/w,0.0,1.0);
  if(vQ.y>0.5){ // cara de fuera: célula solar, hojalata dorada o espejo
    vec3 c=mix(uPan,uPan2,az*0.8+0.2*step(0.5,fract(ed*2.5)));vec3 e=entorno(R,L);
    if(vD.w<0.5){float ir=mu*5.0+az*2.0+ed*1.5;c=c*(0.92+0.25*vec3(sin(ir),sin(ir+2.1),sin(ir+4.2)));r=c*(uLightColor*max(dot(N,L),0.0)*pa*0.85+0.035)+e*(0.16+0.8*F)*(0.35+0.65*pa)*mix(vec3(1.0),c*3.0+0.2,0.6);r=mix(r,uMet*(e*0.8*pa+uLightColor*max(dot(N,L),0.0)*pa*0.35+0.02),li*0.55);}
    else{vec3 a=vQo*34.0+az*40.0;vec3 Nh=normalize(N+0.16*vec3(snoise(a),snoise(a+7.0),snoise(a+13.0))*mxDetalle(vQo,30.0));r=mix(uMet,uLuz,0.25)*(entorno(reflect(-V,Nh),L)*(0.25+0.75*pa)+uLightColor*max(dot(Nh,L),0.0)*pa*0.35+0.02);}
    float bo=smoothstep(0.10,0.045,ed);float pul=0.45+0.55*sin(uTime*0.5+az*9.0+dot(vO,vec3(3.0,2.0,4.0)));r=mix(r,uMet*0.25*(e+0.05),smoothstep(0.17,0.12,ed));r+=uLuz*bo*(0.30+0.75*pul*pul+1.6*vD.y)*mix(1.0,0.55,pa*max(dot(N,L),0.0));
    if(uCiv>1.5){float on=step(1.0-0.14*uCiv,fract(az*17.3));float pu=smoothstep(0.055,0.03,abs(ed-0.55))*step(0.5,fract(length(vQo)*90.0+az*5.0));r+=uCivColor*pu*on*(1.0-0.8*pa*max(dot(N,L),0.0))*1.1;}
  }else if(vQ.y<-0.5){ // cara de dentro: bañada por el núcleo
    vec3 c=mix(vec3(0.52,0.47,0.44),uMet,0.4)*(0.82+0.18*step(0.5,fract(ed*2.5)));r=c*(nucleo(vO,N,R)*0.85+uLightColor*max(dot(N,L),0.0)*pa*0.55+0.02);r*=1.0-0.45*li;r+=c*entorno(R,L)*0.12*pa;r=mix(r,r*0.35,smoothstep(0.12,0.06,ed));
  }else r=uMet*(nucleo(vO,N,R)*0.6+uLightColor*max(dot(N,L),0.0)*pa*0.5+0.02)+uLuz*(0.35+1.3*vD.y);
  #ifdef VIEJO
    float ox=smoothstep(-0.1,0.45,snoise(vO*7.0+az*9.0));r=mix(r,vec3(0.20,0.11,0.075)*(uLightColor*max(dot(N,L),0.0)*pa*0.9+nucleo(vO,N,R)*0.5+0.02),ox*0.6);r*=0.75;
  #endif
  gl_FragColor=vec4(max(r,0.0),1.0);
  #include <colorspace_fragment>
}`;
// Metal: vigas de celosía, nodos, grúas y almacenes
const MET_VERT = /* glsl */`
attribute vec4 aX;varying vec3 vP;varying vec3 vS;varying float vA;
${VAR_V}
#GIRA
void main(){
  vec3 p=position,n=normal;vP=position;vA=aX.x;
  #ifdef GRUA
    float g=sin(uTime*aX.y+aX.x*6.283)*1.4;p=giraE(p,vec3(0.0,1.0,0.0),g);n=giraE(n,vec3(0.0,1.0,0.0),g);
  #endif
  mat3 I=mat3(instanceMatrix);vec3 q=I*p;n/=vec3(dot(I[0],I[0]),dot(I[1],I[1]),dot(I[2],I[2]));n=normalize(I*n);vec3 c=instanceMatrix[3].xyz;
  vS=vec3(position.x*length(I[0])/length(I[1]),abs(normal.y)>0.5?position.z:position.y,abs(normal.x));
  if(aX.z>0.0){vec3 e=normalize(vec3(h11(aX.x),h11(aX.x+3.0),h11(aX.x+5.0))-0.5+0.001);float a=aX.x*6.0+uTime*(aX.x-0.5)*0.3;q=giraE(q,e,a);n=giraE(n,e,a);c*=1.0+aX.z*(0.75+0.25*sin(uTime*0.09+aX.x*17.0));}
  vO=c+q;vN=n;${FIN_V}
}`;
const MET_FRAG = /* glsl */`
uniform vec3 uMet;uniform vec3 uMet2;uniform float uLampara;varying vec3 vP;varying vec3 vS;varying float vA;
#LUZ
#RUIDO
#UTIL
void main(){
  vec3 N=normalize(vN),V=normalize(vCo-vO),L=normalize(vLo);if(dot(N,V)<0.0)N=-N;float pa=paso(vO,L);vec3 R=reflect(-V,N);float mu=max(dot(N,V),0.0);vec3 c=mix(uMet,uMet2,0.25+0.5*step(0.6,fract(vA*7.3)));vec3 nu=nucleo(vO,N,R);
  #ifdef VIEJO
    float ox=smoothstep(-0.25,0.4,snoise(vO*8.0));c=mix(c,vec3(0.26,0.13,0.08),ox*0.75);
  #endif
  vec3 r=c*(entorno(R,L)*0.85*(0.15+0.85*pa)+uLightColor*max(dot(N,L),0.0)*pa*0.50+0.022+nu);r=mix(r,entorno(R,L)*pa,pow(max(1.0-mu,0.0),5.0)*0.5);
  #ifdef VIGA
    float u=vS.x*0.62;float z=abs(fract(u)-0.5)*2.0;float de=mxDetalle(vec3(u,0.0,0.0),1.1);float ba=max(smoothstep(0.20,0.12,abs(z-(vS.y+0.5))),smoothstep(0.30,0.35,abs(vS.y)));float hu=(1.0-ba)*(1.0-step(0.5,vS.z))*de;
    r=mix(r,c*0.05*(0.3+pa)+uNuc*uNucI*0.16,hu*0.85);float id=floor(u)+floor(vA*900.0)*31.0;
    if(uCiv>0.5)r+=uCivColor*step(1.0-0.085*uCiv,hash13(vec3(id,vA*50.0,3.0)))*smoothstep(0.17,0.09,abs(vS.y))*smoothstep(0.36,0.2,abs(fract(u)-0.5))*de*1.7*(1.0-0.75*pa*max(dot(N,L),0.0));
  #endif
  #ifdef NODO
    float q=length(vP.xz);float ce=step(0.5,abs(vP.y)*2.0);r*=1.0-0.5*smoothstep(0.62,0.70,q)*smoothstep(0.86,0.78,q)*ce;r+=uLuz*smoothstep(0.50,0.36,q)*ce*(0.45+0.75*(0.5+0.5*sin(uTime*0.7+vA*30.0)))*uLampara;
  #endif
  #ifdef GRUA
    r+=uLuz*step(0.40,fract(uTime*0.6+vA))*step(0.985,vP.y*4.6)*2.0;
  #endif
  gl_FragColor=vec4(max(r,0.0),1.0);
  #include <colorspace_fragment>
}`;
// Haces: las paredes de la luz que sale por cada hueco
const HAZ_VERT = /* glsl */`
attribute vec3 aC;attribute vec4 aD;attribute vec2 aR;varying vec2 vR;varying float vI;varying vec3 vNo;varying vec3 vVi;uniform float uTime;
#OLA
void main(){float s=aD.y>0.0?aD.y:abre(aC,aD.x)*0.75;s*=0.82+0.18*sin(uTime*0.6+aD.x*40.0);vI=s;vR=aR;mat3 m=mat3(modelViewMatrix);vNo=m*normal;vec4 mv=modelViewMatrix*vec4(position,1.0);vVi=-mv.xyz;gl_Position=s<0.004?vec4(2.0,2.0,2.0,1.0):projectionMatrix*mv;}`;
const HAZ_FRAG = /* glsl */`
uniform vec3 uNuc;uniform float uHaz;varying vec2 vR;varying float vI;varying vec3 vNo;varying vec3 vVi;
void main(){float x=clamp(1.0-vR.x,0.0,1.0);float k=abs(dot(normalize(vNo),normalize(vVi)));float a=x*x*(0.35+0.65*x)*smoothstep(0.02,0.62,k)*vI*uHaz;a*=0.75+0.25*smoothstep(0.0,0.35,min(vR.y,1.0-vR.y));gl_FragColor=vec4(mix(uNuc*mix(uNuc,vec3(1.0),0.45),vec3(1.0),0.18*x*x)*a,1.0);
  #include <colorspace_fragment>
}`;
// Estrella: granos, manchas y borde encendido
const EST_VERT = /* glsl */`varying vec3 vObj;varying vec3 vCo;void main(){vObj=position;vCo=(inverse(modelMatrix)*vec4(cameraPosition,1.0)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;
const EST_FRAG = /* glsl */`
uniform vec3 uNuc;uniform float uNucI;uniform float uTime;uniform float uSem;uniform float uRn;varying vec3 vObj;varying vec3 vCo;
#RUIDO
void main(){vec3 n=normalize(vObj),V=normalize(vCo-vObj);float mu=max(dot(n,V),0.0);float t=uTime*0.05;vec3 p=n*3.4+uSem;float w=snoise(p*0.7-t);float g=snoise(p+0.7*w+vec3(0.0,t,0.0));vec3 v=voronoi(n*10.0+0.35*w+vec3(0.0,t*1.6,uSem));float gr=smoothstep(0.70,0.08,v.x);float hi=1.0-abs(snoise(p*0.8+0.5*g+t));hi*=hi;hi*=hi;
  float ma=smoothstep(0.42,0.78,snoise(n*1.5+uSem*3.0+t*0.3));float I=(0.42+0.58*mu)*(0.42+0.52*gr+0.30*g)*(1.0-0.70*ma)+hi*0.55;vec3 c=mix(uNuc*uNuc*0.8,uNuc,smoothstep(0.15,0.85,I));c=mix(c,vec3(1.0),smoothstep(0.75,1.6,I)*0.55);
  #ifdef VIEJO
    float co=smoothstep(-0.15,0.35,g+0.4*w);c=mix(c*1.1,vec3(0.10,0.04,0.035),co*0.85);
  #endif
  gl_FragColor=vec4(max(c*I*(0.55+1.35*uNucI)+uNuc*pow(max(1.0-mu,0.0),3.0)*0.7*uNucI,0.0),1.0);
  #include <colorspace_fragment>
}`;
const COR_VERT = /* glsl */`uniform float uRn;varying vec2 vU;void main(){vU=position.xy;vec4 c=modelViewMatrix*vec4(0.0,0.0,0.0,1.0);float e=length(modelMatrix[0].xyz);c.xy+=position.xy*uRn*2.5*e;gl_Position=projectionMatrix*c;}`;
const COR_FRAG = /* glsl */`
uniform vec3 uNuc;uniform float uNucI;uniform float uTime;uniform float uSem;varying vec2 vU;
#RUIDO
void main(){float d=length(vU)*2.5;if(d>2.5||d<0.90)discard;vec2 u=vU/max(length(vU),1e-4);float n=snoise(vec3(u*2.6,d*0.55-uTime*0.09+uSem))*0.5+0.5;float n2=snoise(vec3(u*7.0,d*0.8-uTime*0.14))*0.5+0.5;float x=max(d-0.95,0.0);float a=exp(-x*3.8)*(0.35+0.75*n*n2)+exp(-x*1.7)*0.11;a*=smoothstep(2.5,1.7,d);gl_FragColor=vec4(uNuc*a*uNucI,1.0);
  #include <colorspace_fragment>
}`;
// Niebla luminosa de dentro de la jaula; también es la esfera que se señala con el ratón
const NIE_FRAG = /* glsl */`
uniform vec3 uNuc;uniform float uNucI;uniform float uNie;varying vec3 vObj;varying vec3 vCo;
void main(){vec3 D=normalize(vObj-vCo);float b=length(cross(vCo,D));float x=clamp(1.0-b,0.0,1.0);float a=x*x/(0.35+1.8*b*b)*uNie*uNucI;gl_FragColor=vec4(uNuc*a,1.0);
  #include <colorspace_fragment>
}`;
// Mundo jardín: la sombra de la celosía cae sobre mares y nubes
const JAR_VERT = /* glsl */`uniform vec3 uLightDir;varying vec3 vObj;varying vec3 vLo;varying vec3 vCo;void main(){vObj=position;mat4 inv=inverse(modelMatrix);vLo=(inv*vec4(uLightDir,0.0)).xyz;vCo=(inv*vec4(cameraPosition,1.0)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;
const JAR_FRAG = /* glsl */`
uniform vec3 uLightColor;uniform float uTime;uniform float uSem;uniform vec3 uMar;uniform vec3 uPra;uniform vec3 uBos;uniform vec3 uMon;uniform vec3 uNub;uniform vec3 uLuz;uniform vec3 uCivColor;uniform float uCiv;uniform float uRn;uniform float uGiro;uniform sampler2D uMapa;varying vec3 vObj;varying vec3 vLo;varying vec3 vCo;
#RUIDO
#UTIL
#CIUDAD
vec3 gy(vec3 p){float c=cos(uGiro),s=sin(uGiro);return vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);}
float tapa(vec3 q){q=normalize(q);return texture2D(uMapa,vec2(atan(q.z,q.x)*0.15915494+0.5,acos(clamp(q.y,-1.0,1.0))*0.31830989)).r;}
void main(){
  vec3 n=normalize(vObj),L=normalize(vLo),V=normalize(vCo-vObj);vec3 p=n*1.7+uSem;vec3 w=vec3(snoise(p*1.1),snoise(p*1.1+9.0),snoise(p*1.1+21.0));float h=fbm(p+0.35*w,5);float h2=fbm(p+0.35*w+L*0.035,5);float ti=smoothstep(0.00,0.035,h);float lat=abs(n.y);
  vec3 mar=mix(uMar*1.5+vec3(0.0,0.05,0.05),uMar,smoothstep(0.0,-0.22,h));vec3 tie=mix(uPra,uBos,smoothstep(0.04,0.16,h+0.10*w.x));tie=mix(tie,uMon,smoothstep(0.22,0.42,h));tie=mix(tie,vec3(0.90,0.92,1.0),smoothstep(0.42,0.52,h+0.16*smoothstep(0.7,1.0,lat)));vec3 c=mix(mar,tie*0.72,ti);c=mix(c,vec3(0.80,0.85,0.95),smoothstep(0.86,0.93,lat+0.05*w.y));
  float ndl=dot(n,L)+clamp((h-h2)*2.4,-0.35,0.35)*ti;vec3 P=gy(n)*uRn,Lj=gy(L);float b=dot(P,Lj);float tt=-b+sqrt(max(b*b-dot(P,P)+1.0,0.0));vec3 Q=P+Lj*tt;vec3 e1=normalize(cross(Lj,vec3(0.21,0.93,0.3))),e2=cross(Lj,e1);
  float so=(tapa(Q)*2.0+tapa(Q+e1*0.018)+tapa(Q-e1*0.018)+tapa(Q+e2*0.018)+tapa(Q-e2*0.018))/6.0;float dia=smoothstep(-0.06,0.24,dot(n,L));vec3 lu=uLightColor*max(ndl,0.0)*mix(1.45,0.34,so);
  float nu=smoothstep(0.08,0.46,fbm(n*2.6+0.4*w+vec3(uTime*0.012,uSem,0.0),4)+0.08*sin(n.y*9.0));c=mix(c,uNub*0.86,nu*0.88);lu=mix(lu,uLightColor*max(dot(n,L),0.0)*mix(1.12,0.36,so),nu);
  vec3 r=c*(lu+uLuz*0.075+0.020);float esp=pow(max(dot(reflect(-V,n),L),0.0),60.0)*(1.0-ti)*(1.0-nu)*(1.0-so);r+=uLightColor*esp*0.8;
  float ci=civLights(n,uCiv,vec3(uSem))*ti*(1.0-nu*0.8);r+=uCivColor*ci*(1.0-0.92*dia)*1.4;float mu=max(dot(n,V),0.0);r+=mix(vec3(0.24,0.42,0.85),uLuz,0.25)*pow(max(1.0-mu,0.0),2.6)*(0.10+0.85*dia*(1.0-0.4*so));
  gl_FragColor=vec4(max(r,0.0),1.0);
  #include <colorspace_fragment>
}`;
// Puntos: faroles, drones que van y vienen, soldaduras y sus chispas. aK = tipo, fase, velocidad, tamaño
const PUN_VERT = /* glsl */`
attribute vec3 aB;attribute vec4 aK;varying vec4 vC;varying float vT;uniform float uTime;uniform float uPx;uniform vec3 uLuz;uniform vec3 uCivColor;
#GIRA
void main(){
  vec3 p=position;float a=1.0;vec3 c=uLuz;float t=aK.w;float sol=step(0.42,h11(floor(uTime*0.35+aK.y*9.0)+aK.y*7.0));
  if(aK.x<0.5){a=0.60+0.40*sin(uTime*aK.z+aK.y*6.283);c=mix(uCivColor,uLuz,0.4);}
  else if(aK.x<1.5){float s=fract(aK.y+uTime*aK.z);float k=s<0.5?s*2.0:2.0-s*2.0;k=k*k*(3.0-2.0*k);p=normalize(mix(position,aB,k))*mix(length(position),length(aB),k)*(1.0+0.09*sin(k*3.14159));c=mix(uCivColor,vec3(1.0),0.3);a=0.9;}
  else if(aK.x<2.5){float u=uTime*11.0+aK.y*70.0;a=sol*step(0.35,h11(floor(u)))*(0.6+0.8*h11(floor(u)+0.5));c=vec3(0.62,0.80,1.0)*1.9;}
  else{float s=fract(aK.y+uTime*aK.z);p+=aB*s*(1.2-0.4*s);a=sol*(1.0-s)*(1.0-s)*1.4;c=mix(vec3(1.0,0.55,0.20),vec3(1.0,0.92,0.75),1.0-s);}
  vC=vec4(c,a);vT=aK.x;vec4 mv=modelViewMatrix*vec4(p,1.0);gl_PointSize=clamp(t*uPx*projectionMatrix[1][1]/-mv.z,1.2,46.0);gl_Position=a<0.01?vec4(2.0,2.0,2.0,1.0):projectionMatrix*mv;
}`;
const PUN_FRAG = /* glsl */`
varying vec4 vC;varying float vT;void main(){vec2 q=gl_PointCoord-0.5;float d=length(q);if(d>0.5)discard;float x=max(1.0-d*2.0,0.0);float a=smoothstep(0.15,0.05,d)*1.5+x*x*x*0.7;if(vT>1.5&&vT<2.5){float cr=max(smoothstep(0.030,0.0,abs(q.y))*(1.0-abs(q.x)*2.0),smoothstep(0.030,0.0,abs(q.x))*(1.0-abs(q.y)*2.0));a+=max(cr,0.0)*x*1.3;}gl_FragColor=vec4(vC.rgb*a*vC.a,1.0);
  #include <colorspace_fragment>
}`;
// Hiedra: matas de hojas y flores que trepan por las vigas
const HOJ_VERT = /* glsl */`
attribute vec4 aX;varying vec3 vCol;
${VAR_V}
void main(){mat3 I=mat3(instanceMatrix);vec3 q=(instanceMatrix*vec4(position,1.0)).xyz;q+=normalize(q)*0.006*sin(uTime*0.8+aX.w*30.0)*length(position);vO=q;vN=normalize(I*normal);vCol=aX.rgb;${FIN_V}}`;
const HOJ_FRAG = /* glsl */`
varying vec3 vCol;
#LUZ
void main(){vec3 N=normalize(vN),V=normalize(vCo-vO),L=normalize(vLo);if(dot(N,V)<0.0)N=-N;float pa=paso(vO,L);float nl=dot(N,L);vec3 r=vCol*(uLightColor*pa*(max(nl,0.0)*0.85+max(-nl,0.0)*0.40+0.10)+0.035)+vCol*nucleo(vO,N,N)*0.9;gl_FragColor=vec4(r,1.0);
  #include <colorspace_fragment>
}`;
// Enjambre: paneles sueltos en anillos, siempre de cara a la estrella
const ENJ_VERT = /* glsl */`
attribute vec3 aU;attribute vec3 aW;attribute vec4 aK;varying vec3 vP;varying float vA;
${VAR_V}
void main(){float a=aK.x+uTime*aK.y;vec3 e=aU*cos(a)+aW*sin(a),t=normalize(aW*cos(a)-aU*sin(a)),b=cross(t,e);mat3 M=mat3(t,e,b);float g=0.25*sin(uTime*0.3+aK.w*40.0);vec3 p=position,n=normal;p.yz=mat2(cos(g),sin(g),-sin(g),cos(g))*p.yz;n.yz=mat2(cos(g),sin(g),-sin(g),cos(g))*n.yz;vP=position;vA=aK.w;vO=e*aK.z+M*p;vN=M*n;${FIN_V}}`;
const ENJ_FRAG = /* glsl */`
uniform vec3 uPan;uniform vec3 uPan2;uniform vec3 uMet;varying vec3 vP;varying float vA;
#LUZ
#UTIL
void main(){
  vec3 N=normalize(vN),V=normalize(vCo-vO),L=normalize(vLo);if(dot(N,V)<0.0)N=-N;vec3 R=reflect(-V,N);float pa=paso(vO,L);vec3 q=vP/TAM;float hx=max(abs(q.x),max(abs(q.x*0.5+q.z*0.8660254),abs(q.x*0.5-q.z*0.8660254)));float mu=max(dot(N,V),0.0);vec3 nu=nucleo(vO,N,R);vec3 r;
  float re=max(max(smoothstep(0.10,0.05,abs(fract(hx*4.0)-0.5)),smoothstep(0.06,0.02,abs(q.z))),0.0)*mxDetalle(q,6.0);float bo=smoothstep(0.76,0.82,hx);float inn=step(vP.y,0.0);
  if(inn>0.5){vec3 c=mix(uPan,uPan2,vA)*2.2+0.10;r=c*(nu*1.05+uLightColor*max(dot(N,L),0.0)*pa*0.7+0.02);r=mix(r,uMet*(nu+0.02),re*0.45);r+=uNuc*uNucI*pow(max(dot(R,normalize(-vO)),0.0),12.0)*0.35;}
  else{r=mix(uPan,uPan2,vA)*(uLightColor*max(dot(N,L),0.0)*pa*0.85+0.03)+entorno(R,L)*(0.13+0.7*pow(max(1.0-mu,0.0),5.0))*(0.3+0.7*pa);r=mix(r,uMet*(entorno(R,L)*0.8*pa+uLightColor*max(dot(N,L),0.0)*pa*0.4+0.03),max(re*0.6,step(0.10,vP.y/TAM)));
    float on=step(1.0-0.17*uCiv,fract(vA*13.7));r+=uCivColor*on*smoothstep(0.17,0.10,length(q.xz-vec2(0.42,0.0)))*(0.6+0.8*step(0.5,fract(uTime*0.5+vA*9.0)));}
  r+=uLuz*bo*(0.35+0.65*(0.5+0.5*sin(uTime*0.6+vA*40.0)));gl_FragColor=vec4(max(r,0.0),1.0);
  #include <colorspace_fragment>
}`;

function cuerpo(THREE) { // triángulos sueltos con normal de cara
  const P = [], N = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), o = {
    tri(p, q, r) { a.set(...p); b.set(...q).sub(a); c.set(...r).sub(a); b.cross(c).normalize(); P.push(...p, ...q, ...r); for (let i = 0; i < 3; i++) N.push(b.x, b.y, b.z); return o; }, quad(p, q, r, s) { return o.tri(p, q, r).tri(p, r, s); },
    barra(p, q, w, h = w) { const A = new THREE.Vector3(...p), B = new THREE.Vector3(...q), d = B.clone().sub(A).normalize(), u = Math.abs(d.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), s = new THREE.Vector3().crossVectors(d, u).normalize().multiplyScalar(w), t = new THREE.Vector3().crossVectors(s, d).normalize().multiplyScalar(h), v = (E, i, j) => E.clone().addScaledVector(s, i).addScaledVector(t, j).toArray(), k = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let i = 0; i < 4; i++) { const m = k[i], n = k[(i + 1) % 4]; o.quad(v(A, ...m), v(B, ...m), v(B, ...n), v(A, ...n)); } o.quad(v(A, -1, -1), v(A, 1, -1), v(A, 1, 1), v(A, -1, 1)); return o.quad(v(B, -1, -1), v(B, -1, 1), v(B, 1, 1), v(B, 1, -1)); },
    placa(n, r, y0, y1) { const f = (i, y) => { const g = i / n * 6.2831853; return [Math.cos(g) * r, y, Math.sin(g) * r]; }; for (let i = 0; i < n; i++) o.tri([0, y1, 0], f(i + 1, y1), f(i, y1)).tri([0, y0, 0], f(i, y0), f(i + 1, y0)).quad(f(i, y0), f(i, y1), f(i + 1, y1), f(i + 1, y0)); return o; },
    fin() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); return g; },
  }; return o;
}
// Poliedro de Goldberg: se parte un icosaedro f veces; cada vértice es una celda, cada triángulo un nodo y cada lado una viga
function goldberg(THREE, f) {
  const t = (1 + Math.sqrt(5)) / 2, V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(p => new THREE.Vector3(...p).normalize());
  const F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]], celdas = [], nodos = [], ix = new Map(), ari = new Map();
  const celda = (p) => { p.normalize(); const k = [p.x, p.y, p.z].map(x => Math.round(x * 1e4)).join(); if (!ix.has(k)) { ix.set(k, celdas.length); celdas.push({ c: p, n: [], on: false }); } return ix.get(k); };
  const tri = (a, b, c) => { const i = nodos.length; nodos.push(celdas[a].c.clone().add(celdas[b].c).add(celdas[c].c).normalize()); for (const k of [a, b, c]) celdas[k].n.push(i); for (const [x, y] of [[a, b], [b, c], [c, a]]) { const k = x < y ? `${x}_${y}` : `${y}_${x}`; if (ari.has(k)) ari.get(k).b = i; else ari.set(k, { a: i, b: -1, c: [x, y] }); } };
  for (const [a, b, c] of F) { const P = (i, j) => celda(V[a].clone().multiplyScalar(f - i - j).addScaledVector(V[b], i).addScaledVector(V[c], j)); for (let i = 0; i < f; i++) for (let j = 0; j < f - i; j++) { tri(P(i, j), P(i + 1, j), P(i, j + 1)); if (i + j < f - 1) tri(P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)); } }
  const u = new THREE.Vector3(), w = new THREE.Vector3(), ang = (q, i) => { const d = nodos[i]; return Math.atan2(d.dot(w), d.dot(u)); };
  for (const q of celdas) { u.copy(nodos[q.n[0]]).addScaledVector(q.c, -nodos[q.n[0]].dot(q.c)).normalize(); w.crossVectors(q.c, u); q.n = q.n.map(i => [ang(q, i), i]).sort((x, y) => x[0] - y[0]).map(x => x[1]); }
  return { celdas, nodos, aristas: [...ari.values()] };
}

export default {
  id: 'jaula-dyson',
  nombre: 'Jaula de Dyson',
  familia: 'artificial',
  zonas: ['interior', 'habitable'],
  peso: 5,
  descripcionCorta: 'Una estrella guardada en una jaula, con la puerta abierta por educación.',
  epitetos: ['la Jaula', 'el Farol', 'del Millar de Paneles', 'la Celosía', 'de las Persianas', 'la Linterna', 'del Andamio Eterno', 'el Invernadero'],
  radioKm: [2200, 14000],
  lunas: [0, 3],
  lunaPesos: { metalica: 6, rocosa: 3, helada: 1 },
  civilizacion: [6, 8, 14, 22, 26, 24],

  spec(rng, base) {
    const V = rng.weighted(VARS.map(v => [v, v.peso])), pal = rng.pick(PALS), k = V.k, jar = rng.pick(JARDINES), ab = k === 2, paneles = rng.int(180, 9400);
    const desc = [
      'Una estrella pequeña con persianas. Los domingos las bajan a media mañana y nadie protesta.',
      'Los paneles se abren por oleadas, como un campo de girasoles que se ha puesto de acuerdo.',
      'De cada hueco sale un haz de luz. Hay quien ha puesto el sofá justo en {lugar} por eso.',
      'La jaula no es para que no salga nada: es para que la luz no se vaya sin despedirse.',
      'Cada celda tiene seis vecinas, menos doce, que tienen cinco y lo llevan con mucha dignidad.',
      'Vista de cerca es un andamio. Vista de lejos, un farol que alguien dejó encendido para ti.',
    ];
    if (k === 0) desc.push('Está terminada. Los ingenieros vienen los jueves a mirarla en silencio y con café.');
    if (k === 1) desc.push('Lleva en obras tres mil años y va según lo previsto.', 'Las grúas saludan al pasar. Una de ellas lo hace mejor que las demás.');
    if (ab) desc.push('La dejaron a medias y la hiedra ha decidido terminarla a su manera.', 'Todavía da luz. Poca, templada, como quien lee en la cama.');
    if (k === 3) desc.push('Dentro hay un mundo entero con mares y tardes de sol a cuadros.');
    if (k === 5) desc.push('No es una jaula: es un baile muy lento de paneles que nunca se pisan.');
    return {
      meta: {
        temperatura: Math.round(k === 3 ? rng.range(12, 27) : ab ? rng.range(-60, 5) : rng.range(18, 90)), gravedad: +(k === 3 ? rng.range(0.7, 1.1) : rng.range(0.05, 0.5)).toFixed(2), duracionDia: +rng.range(10, 60).toFixed(1), habitabilidad: k === 3 ? rng.int(74, 95) : ab ? rng.int(18, 44) : rng.int(30, 66),
        radioKm: Math.round(rng.range(2200, 14000)), atmosfera: k === 3 ? 'fresca, con olor a invernadero' : 'solo dentro de las vigas',
        descripcion: desc,
        lugares: ['la Puerta Pentagonal', 'el Nodo Mayor', 'la Persiana 40', 'el Mirador de Vigas', 'la Grúa Vieja', 'el Paseo de los Haces', 'la Celda Vacía'],
        leyendas: [
          'Dicen que falta un panel a propósito, para que la estrella pueda asomarse.',
          'En {lugar} hay una llave de apagado. Nadie la ha tocado, pero todos saben dónde está.',
          'Quien cruza {lugar} con los ojos cerrados sale con una sombra a rayas para toda la semana.',
          'Los primeros constructores grabaron su nombre en la cara de dentro, donde siempre es de día.',
          'Cuentan que la última viga se pondrá sola cuando nadie esté mirando.',
        ],
        civFrases: [
          'Viven dentro de las vigas, en pisos largos y estrechos con unas vistas buenísimas.',
          'Orientan los paneles a mano los días de fiesta, y hacen dibujos que se ven desde tres sistemas.',
          'Miden el tiempo en oleadas de persianas: quedamos en dos, no llegues en tres.',
          'Sus drones de obra tienen nombre, horario y un sindicato muy tranquilo.',
          'Si te invitan a merendar, llevarán la luz justa: es su manera de decir que les caes bien.',
        ],
        extras: { Variante: V.nombre, Paneles: k === 5 ? `${rng.int(3, 90) * 100} sueltos` : `${paneles.toLocaleString('es-ES')} millones`, 'Avance de la obra': k === 1 ? `${rng.int(38, 71)} % (desde hace siglos)` : ab ? 'pausada' : k === 5 ? 'no aplica, es un baile' : '100 %, dicen', Acabado: pal.n },
        superficie: {
          caminable: true, plataforma: k === 5 ? 'panel solar' : 'viga', suelo: k === 3 ? 'hierba' : 'metal', paleta: [pal.m2, pal.m, pal.p2, pal.l], rugosidad: 0.35, relieve: k === 3 ? 0.4 : 0.15,
          biomas: k === 3 ? ['pradera a cuadros de sol', 'costa bajo la celosía', 'bosque de invernadero'] : ab ? ['vigas con hiedra', 'celdas rotas', 'jardín salvaje'] : ['pasarelas', 'campo de paneles', 'nodo con farol'], liquido: k === 3 ? { tipo: 'agua', color: jar.a, nivel: 0.4 } : null,
          cielo: { dia: k === 3 ? 0x7ab0e0 : pal.s, horizonte: pal.l, noche: 0x0c0a18, estrellasDeDia: k !== 3 }, niebla: { color: pal.s, densidad: ab ? 0.3 : 0.15 }, luzAmbiente: pal.s,
          emisivo: { color: pal.l, intensidad: ab ? 0.25 : 0.7 }, flora: ab ? ['hiedra', 'flores de viga'] : k === 3 ? ['árboles frutales', 'helechos'] : ['macetas'], rocas: ['nodos hexagonales', 'columnas de viga'], particulas: [ab ? 'polen' : 'chispas', 'motas en los haces'], clima: ['haces de luz que pasan'], sonido: ['zumbido grave', 'metal que se dilata'], fauna: ab || k === 3 ? ['pájaros de jaula abierta'] : ['drones voladores'], vida: k === 3 ? 0.8 : ab ? 0.5 : 0.25,
        },
      },
      visual: {
        k, pal, jar, sem: +rng.range(1, 60).toFixed(2), f: rng.int(...V.f), rn: V.rn * rng.range(0.94, 1.06), nucI: ab ? 0.34 : k === 3 ? 0.0 : 1.0, mov: k === 0 ? 1 : k === 4 ? 0.7 : 0, cub: rng.range(0.80, 0.90),
        atmo: null, extent: k === 5 ? 1.42 : k === 1 ? 1.45 : 1.34, radioGravedad: 1.1, rings: k === 5 ? 0 : 0.05, spin: rng.range(0.018, 0.04) * rng.sign(), tilt: rng.range(-0.4, 0.4), civColor: rng.pick([0xffd890, 0xffe2b0, 0xe8f0ff]), sombras: false,
      },
    };
  },

  *build(v, ctx) { // los yield reparten la construcción en trozos cortos (generatePlanetPorPasos)
    const { THREE, track, rng, detail } = ctx, C = (h) => new THREE.Color(h), N = { alta: 0, media: 1, baja: 2 }[detail.nivel], root = new THREE.Group(), P = v.pal, k = v.k, ab = k === 2, V3 = () => new THREE.Vector3(...rng.dir());
    const inc = (s) => s.replace('#LUZ', LUZ).replace('#GIRA', GIRA).replace('#OLA', OLA).replace('#RUIDO', ctx.NOISE_GLSL).replace('#UTIL', ctx.UTIL_GLSL).replace('#CIUDAD', ctx.CITY_GLSL);
    const U = {
      uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uNuc: { value: C(P.s) }, uNucI: { value: v.nucI }, uAbierto: { value: [0.10, 0.45, 0.55, 0.62, 0.70, 0.65][k] }, uLuz: { value: C(P.l) }, uCivColor: { value: C(v.civColor) }, uCiv: { value: ab ? Math.min(v.civ, 1) : v.civ },
      uPan: { value: C(P.p) }, uPan2: { value: C(P.p2) }, uMet: { value: C(P.m) }, uMet2: { value: C(P.m2) }, uOla: { value: V3() }, uMov: { value: v.mov }, uHaz: { value: [0.46, 0.19, 0.13, 0, 0.10, 0][k] }, uSem: { value: v.sem }, uRn: { value: v.rn }, uNie: { value: [0.35, 0.24, 0.50, 0, 0.22, 0.16][k] }, uPx: { value: 400 }, uGiro: { value: 0 }, uLampara: { value: ab ? 0.12 : 1 }, uMapa: { value: null },
      uMar: { value: C(v.jar.a) }, uPra: { value: C(v.jar.b) }, uBos: { value: C(v.jar.c) }, uMon: { value: C(v.jar.d) }, uNub: { value: C(v.jar.e) },
    };
    const viejo = ab ? { VIEJO: 1 } : {}, mat = (vs, fs, o = {}, defines = {}) => track(new THREE.ShaderMaterial({ vertexShader: inc(vs), fragmentShader: inc(fs), uniforms: U, defines, ...o })), suma = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    const malla = (g, m, nombre, orden) => { const o = new THREE.Mesh(track(g), m); o.name = nombre; if (orden) o.renderOrder = orden; root.add(o); return o; };

    // núcleo: estrella con corona o mundo jardín
    let mundo = null; const sg = new THREE.SphereGeometry(v.rn, Math.round(detail.seg * 0.6), Math.round(detail.seg * 0.3));
    if (k === 3) mundo = malla(sg, mat(JAR_VERT, JAR_FRAG), 'mundo');
    else { malla(sg, mat(EST_VERT, EST_FRAG, {}, viejo), 'estrella'); const c = malla(new THREE.PlaneGeometry(2, 2), mat(COR_VERT, COR_FRAG, suma), 'corona', 2); c.frustumCulled = false; }
    const mesh = malla(new THREE.SphereGeometry(0.975, 48, 24), mat(EST_VERT, NIE_FRAG, suma), 'niebla', 3);

    // piezas con matriz propia y aX = azar, velocidad, suelto, w
    const M4 = (x, y, z, p, s) => { const m = new THREE.Matrix4().makeBasis(x, y, z); m.setPosition(p); if (s) m.scale(s); return m; }, tan = (n) => { const a = new THREE.Vector3().crossVectors(n, Math.abs(n.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0)).normalize(); return [a, new THREE.Vector3().crossVectors(a, n)]; };
    const piezas = (g, L, nombre, m) => { if (!L.length) return; track(g); const im = track(new THREE.InstancedMesh(g, m, L.length)), a = new Float32Array(L.length * 4); L.forEach(([mm, x], i) => { im.setMatrixAt(i, mm); a.set(x, i * 4); }); g.setAttribute('aX', new THREE.InstancedBufferAttribute(a, 4)); im.name = nombre; im.frustumCulled = false; root.add(im); };
    const pun = [], punto = (p, b, tipo, fase, vel, tam) => pun.push([p, b, [tipo, fase, vel, tam]]), cero = new THREE.Vector3(), grua = () => cuerpo(THREE).barra([0, 0, 0], [0, 0.19, 0], 0.0065).barra([-0.055, 0.165, 0], [0.18, 0.165, 0], 0.0050, 0.0065).barra([-0.060, 0.152, 0], [-0.030, 0.152, 0], 0.012, 0.012).barra([0, 0.215, 0], [0.165, 0.170, 0], 0.0018).barra([0, 0.215, 0], [-0.05, 0.170, 0], 0.0018).barra([0, 0.19, 0], [0, 0.218, 0], 0.0035).barra([0.155, 0.16, 0], [0.155, 0.075, 0], 0.0014).placa(6, 0.048, 0.066, 0.074).fin();

    if (k === 5) { // enjambre: anillos inclinados de paneles
      const T = N === 2 ? 0.078 : 0.062, g = cuerpo(THREE).placa(6, T, -T * 0.09, T * 0.03).barra([-T * 0.26, T * 0.14, 0], [T * 0.26, T * 0.14, 0], T * 0.13, T * 0.11).barra([0, T * 0.14, T * 0.1], [0, T * 0.5, T * 0.1], T * 0.02).fin(), ig = track(new THREE.InstancedBufferGeometry()), a = [[], [], []], eje = V3(); let n = 0; ig.setAttribute('position', g.attributes.position); ig.setAttribute('normal', g.attributes.normal);
      const an = [16, 14, 10][N]; for (let i = 0; i < an; i++) { const r = 0.68 + 0.66 * (i / (an - 1)) + rng.range(-0.012, 0.012), e = eje.clone().addScaledVector(V3(), rng.range(0.2, 0.95)).normalize(), [x, y] = tan(e), num = Math.round(6.283 * r / (T * rng.range(2.15, 3.4))), w = 0.055 / Math.pow(r, 1.5) * (i % 3 ? 1 : -1), hueco = rng.chance(0.5) ? rng.range(0.1, 0.3) : 0; for (let j = 0; j < num; j++) { if (j / num < hueco) continue; a[0].push(...x.toArray()); a[1].push(...y.toArray()); a[2].push(j / num * 6.283, w, r, rng()); n++; } }
      ig.setAttribute('aU', new THREE.InstancedBufferAttribute(new Float32Array(a[0]), 3)); ig.setAttribute('aW', new THREE.InstancedBufferAttribute(new Float32Array(a[1]), 3)); ig.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(a[2]), 4)); ig.instanceCount = n; g.dispose();
      const o = new THREE.Mesh(ig, mat(ENJ_VERT, ENJ_FRAG, {}, { TAM: T.toFixed(4) })); o.name = 'enjambre'; o.frustumCulled = false; root.add(o);
      for (let i = 0; i < [70, 45, 24][N]; i++) { const p = V3().multiplyScalar(rng.range(0.72, 1.32)), b = p.clone().addScaledVector(V3(), 0.7).normalize().multiplyScalar(rng.range(0.72, 1.32)); punto(p, b, 1, rng(), rng.range(0.012, 0.04), 0.011); }
    } else {
      yield 'celosía'; const { celdas, nodos, aristas } = goldberg(THREE, Math.max(4, v.f - (N === 2 ? 2 : 0))), eje = V3(), o1 = V3(), o2 = V3(), f1 = rng() * 6, ru = (p) => 0.5 * Math.sin(p.dot(o1) * 4.3 + f1) + 0.5 * Math.sin(p.dot(o2) * 6.1 + f1 * 2), campo = (p) => p.dot(eje) + 0.16 * ru(p), corte = k === 1 ? rng.range(-0.08, 0.22) : 0.58, centros = Array.from({ length: k === 3 ? 7 : 6 }, V3), rc = 1.35 / v.f;
      yield 'celosía'; const hay = (p) => k === 1 ? campo(p) < corte + 0.42 : ab ? campo(p) < corte : true; // ¿hay celosía aquí?
      for (const q of celdas) { q.pent = q.n.length === 5; const x = campo(q.c); q.on = k === 0 ? !q.pent && rng() < v.cub : k === 1 ? x < corte + rng.range(-0.06, 0.05) : ab ? x < corte - 0.12 && rng() < 0.36 : k === 3 ? centros.some(c => c.angleTo(q.c) < rc * 1.1) : !q.pent && centros.some(c => c.angleTo(q.c) < rc * 0.95); q.az = rng(); q.suelto = ab && x > corte - 0.25 && x < corte + 0.30 && rng.chance(0.55) ? rng.range(0.03, 0.34) : 0; if (q.suelto) q.on = true; }

      yield 'vigas'; // vigas y nodos
      const vigas = [], tn = new THREE.Vector3(), an = 0.030 * 5.5 / v.f, vis = new Set(), arN = nodos.map(() => []);
      for (const e of aristas) { const A = nodos[e.a], B = nodos[e.b], m = A.clone().add(B).multiplyScalar(0.5), h = hay(m.clone().normalize()), su = ab && !h && campo(m) < corte + 0.30 && rng.chance(0.4) ? rng.range(0.02, 0.30) : 0; if (!h && !su || ab && h && rng.chance(0.05)) continue; const d = B.clone().sub(A), l = d.length(); d.normalize(); const u = m.clone().normalize(); u.addScaledVector(d, -u.dot(d)).normalize(); vigas.push([M4(d, u, tn.clone().crossVectors(d, u), m, new THREE.Vector3(l * 0.985, an, an * 0.62)), [rng(), 0, su, 0]]); if (!su) { vis.add(e.a); vis.add(e.b); arN[e.a].push(e.b); arN[e.b].push(e.a); } }
      piezas(new THREE.BoxGeometry(1, 1, 1), vigas, 'vigas', mat(MET_VERT, MET_FRAG, {}, { VIGA: 1, ...viejo }));
      const nod = [...vis].map(i => { const n = nodos[i], [x, z] = tan(n); return [M4(x, n, z, n.clone().multiplyScalar(1.003), new THREE.Vector3(an * 0.86, an * 1.5, an * 0.86)), [rng(), 0, 0, 0]]; });
      piezas(new THREE.CylinderGeometry(0.86, 1, 1, N === 2 ? 6 : 8), nod, 'nodos', mat(MET_VERT, MET_FRAG, {}, { NODO: 1, ...viejo }));

      // paneles con la forma exacta de cada celda y haces de luz por los huecos
      const g = { p: [], n: [], c: [], e: [], d: [], q: [] }, hz = { p: [], n: [], c: [], d: [], r: [] }, mete = (o, p, n, c, resto) => { o.p.push(p.x, p.y, p.z); o.n.push(n.x, n.y, n.z); o.c.push(c.x, c.y, c.z); for (const [kk, val] of resto) o[kk].push(...val); };
      yield 'paneles';
      for (const [w, q] of celdas.entries()) {
        if (w % 60 === 59) yield 'paneles';
        const c = q.c, K = q.n.length, pl = q.n.map(i => nodos[i].clone().addScaledVector(c, -nodos[i].dot(c))), en = (i, s, h) => pl[(i + K) % K].clone().multiplyScalar(s).addScaledVector(c, h);
        if (q.on) {
          const e = tn.clone().crossVectors(c, U.uOla.value).normalize().toArray(), tipo = rng() < (k === 3 ? 0.5 : 0.10) ? 1 : 0, D = [q.az, ab ? rng.range(-0.5, 0.5) * rng() : k === 4 || k === 3 ? rng.range(-0.12, 0.12) : 0, q.suelto, tipo], s = 0.90, h1 = 1.0 + an * 0.62, h0 = h1 - 0.012, R = (ed, cara) => [['e', e], ['d', D], ['q', [ed, cara]]], ab2 = c.clone().negate();
          for (let i = 0; i < K; i++) { const a1 = en(i, s, h1), b1 = en(i + 1, s, h1), a0 = en(i, s, h0), b0 = en(i + 1, s, h0), n = b1.clone().sub(a1).cross(c).normalize(), ce = c.clone().multiplyScalar(h1), c0 = c.clone().multiplyScalar(h0); mete(g, ce, c, c, R(1, 1)); mete(g, a1, c, c, R(0, 1)); mete(g, b1, c, c, R(0, 1)); mete(g, c0, ab2, c, R(1, -1)); mete(g, b0, ab2, c, R(0, -1)); mete(g, a0, ab2, c, R(0, -1)); for (const x of [a1, a0, b0, a1, b0, b1]) mete(g, x, n, c, R(0, 0)); }
        }
        const lib = q.on ? (v.mov ? 0 : -1) : k === 1 && campo(c) > corte + 0.36 || ab && !hay(c) ? -1 : q.pent && k === 0 ? 2.2 : 0.75 + 0.5 * q.az; if (lib < 0 || !U.uHaz.value) continue;
        const largo = q.pent && k === 0 ? 0.62 : 0.26 + 0.16 * q.az; for (let i = 0; i < K; i++) { const a = en(i, 0.86, 1.0), b = en(i + 1, 0.86, 1.0), a1 = en(i, 0.86 * (1 + largo) * 1.1, 1 + largo), b1 = en(i + 1, 0.86 * (1 + largo) * 1.1, 1 + largo), n = b.clone().sub(a).cross(a1.clone().sub(a)).normalize(), D = [q.az, lib, largo, 0]; for (const [x, r] of [[a, [0, 0]], [b, [0, 1]], [b1, [1, 1]], [a, [0, 0]], [b1, [1, 1]], [a1, [1, 0]]]) mete(hz, x, n, c, [['d', D], ['r', r]]); }
      }
      const geo = (o, l) => { const b = new THREE.BufferGeometry(); for (const [nom, kk, n] of l) b.setAttribute(nom, new THREE.BufferAttribute(new Float32Array(o[kk]), n)); return b; };
      if (g.p.length) malla(geo(g, [['position', 'p', 3], ['normal', 'n', 3], ['aC', 'c', 3], ['aE', 'e', 3], ['aD', 'd', 4], ['aQ', 'q', 2]]), mat(PAN_VERT, PAN_FRAG, {}, viejo), 'paneles').frustumCulled = false;
      if (hz.p.length) malla(geo(hz, [['position', 'p', 3], ['normal', 'n', 3], ['aC', 'c', 3], ['aD', 'd', 4], ['aR', 'r', 2]]), mat(HAZ_VERT, HAZ_FRAG, { ...suma, side: THREE.DoubleSide }), 'haces', 5).frustumCulled = false;

      const vivos = [...vis]; // faroles, drones, grúas y soldaduras
      if (k === 1) {
        const bord = vivos.filter(i => Math.abs(campo(nodos[i]) - corte) < 0.10), fin = vivos.filter(i => campo(nodos[i]) > corte + 0.30), L = [], dep = eje.clone().multiplyScalar(1.30), [dx, dz] = tan(eje);
        for (let i = 0; i < [12, 9, 6][N] && bord.length; i++) { const j = bord.splice(rng.int(0, bord.length - 1), 1)[0], n = nodos[j], [x, z] = tan(n); L.push([M4(x, n, z, n.clone().multiplyScalar(1.01)), [rng(), rng.range(0.10, 0.22), 0, 0]]); } piezas(grua(), L, 'gruas', mat(MET_VERT, MET_FRAG, { side: THREE.DoubleSide }, { GRUA: 1 }));
        for (let i = 0; i < [20, 14, 8][N] && fin.length; i++) { const p = nodos[rng.pick(fin)], f = rng(); punto(p.clone().multiplyScalar(1.012), cero, 2, f, 1, 0.085); for (let j = 0; j < [9, 6, 3][N]; j++) punto(p.clone().multiplyScalar(1.012), V3().multiplyScalar(0.09).addScaledVector(p, 0.05), 3, f, rng.range(0.7, 1.6), 0.009); }
        const al = []; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.035 * Math.sqrt(i); al.push([M4(dx, eje, dz, dep.clone().addScaledVector(dx, Math.cos(a) * r * 2.2).addScaledVector(dz, Math.sin(a) * r * 2.2).addScaledVector(eje, (i % 3) * 0.02), new THREE.Vector3(0.050 + 0.02 * (i % 2), 0.030, 0.034)), [rng(), 0, 0, 0]]); } piezas(new THREE.BoxGeometry(1, 1, 1), al, 'almacen', mat(MET_VERT, MET_FRAG, {}, { VIGA: 1 }));
        for (let i = 0; i < [70, 45, 22][N]; i++) { const b = nodos[rng.pick(vivos.filter(j => campo(nodos[j]) > corte - 0.1))] ?? eje; punto(dep.clone().addScaledVector(V3(), 0.05), b.clone().multiplyScalar(1.03), 1, rng(), rng.range(0.02, 0.05), 0.012); }
      } else if (!ab) for (let i = 0; i < [44, 28, 14][N] * (0.4 + v.civ * 0.2); i++) { const a = nodos[rng.pick(vivos)], b = a.clone().addScaledVector(V3(), 0.8).normalize(); punto(a.clone().multiplyScalar(1.03), b.multiplyScalar(1.03), 1, rng(), rng.range(0.012, 0.035), 0.0105); }
      if (k === 3 || k === 4) for (const i of vivos) if (rng.chance(k === 3 ? 0.55 : 0.2)) punto(nodos[i].clone().multiplyScalar(0.965), cero, 0, rng(), rng.range(0.3, 0.9), 0.016);

      // sombra de la celosía sobre el mundo jardín, calculada una vez
      if (mundo) {
        const W = [256, 192, 128][N], H = W / 2, da = new Uint8Array(W * H * 4), cx = new Float32Array(celdas.length * 3); celdas.forEach((q, i) => cx.set(q.c.toArray(), i * 3));
        for (let j = 0; j < H; j++) { const th = (j + 0.5) / H * Math.PI, sy = Math.sin(th), y = Math.cos(th); for (let i = 0; i < W; i++) { const ph = ((i + 0.5) / W - 0.5) * 2 * Math.PI, x = sy * Math.cos(ph), z = sy * Math.sin(ph); let a = -2, b = -2, ia = 0; for (let q = 0, m = 0; q < cx.length; q += 3, m++) { const d = cx[q] * x + cx[q + 1] * y + cx[q + 2] * z; if (d > a) { b = a; a = d; ia = m; } else if (d > b) b = d; } const bo = (a - b) * v.f * 0.85, o = (j * W + i) * 4; da[o] = Math.max(celdas[ia].on && bo > 0.05 ? 255 : 0, 255 * Math.max(0, 1 - bo / 0.11)); da[o + 3] = 255; } }
        const tx = track(new THREE.DataTexture(da, W, H, THREE.RGBAFormat)); tx.wrapS = THREE.RepeatWrapping; tx.magFilter = tx.minFilter = THREE.LinearFilter; tx.needsUpdate = true; U.uMapa.value = tx;
      }
      // hiedra que trepa por las vigas de la jaula abandonada
      if (ab) {
        const g2 = cuerpo(THREE); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + (i % 2) * 0.3, r = 0.8 + 0.35 * (i % 3), y = 0.25 + 0.3 * (i % 2), p = (d, s, h) => [Math.cos(a) * d - Math.sin(a) * s, h, Math.sin(a) * d + Math.cos(a) * s]; g2.tri(p(0, 0, 0), p(r * 0.55, 0.26, y), p(r * 0.6, 0, y * 0.75)).tri(p(0, 0, 0), p(r * 0.6, 0, y * 0.75), p(r * 0.55, -0.26, y)).tri(p(r * 0.6, 0, y * 0.75), p(r * 0.55, 0.26, y), p(r, 0, y * 0.5)).tri(p(r * 0.6, 0, y * 0.75), p(r, 0, y * 0.5), p(r * 0.55, -0.26, y)); }
        const L = [], ver = [C(0x3c7a34), C(0x5a9a3c), C(0x2c6a48), C(0x86a844)], flo = [C(0xffb0d0), C(0xfff0c8), C(0xc8a0ff)], mata = (p, e) => { const n = p.clone().normalize().addScaledVector(V3(), 0.5).normalize(), [x, z] = tan(n), f = rng.chance(0.14), c = f ? rng.pick(flo) : rng.pick(ver).clone().multiplyScalar(rng.range(0.7, 1.15)); e *= f ? 0.7 : 1; L.push([M4(x, n, z, p, new THREE.Vector3(e, e, e)), [c.r, c.g, c.b, rng()]]); };
        for (let i = 0; i < [44, 30, 16][N] && vivos.length; i++) { if (i % 12 === 11) yield 'hiedra'; let a = rng.pick(vivos); const pasos = rng.int(3, 8); for (let s = 0; s < pasos; s++) { const v2 = arN[a]; if (!v2.length) break; const b = rng.pick(v2), A = nodos[a], B = nodos[b], n = N === 2 ? 3 : 5; for (let j = 0; j < n; j++) mata(A.clone().lerp(B, j / n).multiplyScalar(1.012).addScaledVector(V3(), 0.010), rng.range(0.018, 0.036) * (1 - s / pasos * 0.4)); a = b; } }
        for (let i = 0; i < [16, 10, 6][N] && vivos.length; i++) { const p = nodos[rng.pick(vivos)].clone(), d = p.clone().addScaledVector(V3(), 0.8).normalize(); for (let j = 0; j < 9; j++) { mata(p, 0.030 * (1 - j / 11)); d.addScaledVector(V3(), 0.35).normalize(); p.addScaledVector(d, 0.026); } } // zarcillos sueltos
        yield 'hiedra'; piezas(g2.fin(), L, 'hiedra', mat(HOJ_VERT, HOJ_FRAG, { side: THREE.DoubleSide }));
        for (let i = 0; i < [60, 36, 18][N] && vivos.length; i++) { const p = nodos[rng.pick(vivos)]; punto(p.clone().multiplyScalar(rng.range(1.0, 1.05)), p.clone().addScaledVector(V3(), 0.25).multiplyScalar(1.06), 1, rng(), rng.range(0.006, 0.014), 0.008); }
      }
    }
    if (pun.length) {
      const g = track(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pun.flatMap(p => p[0].toArray())), 3)); g.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(pun.flatMap(p => p[1].toArray())), 3)); g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(pun.flatMap(p => p[2])), 4));
      const o = new THREE.Points(g, mat(PUN_VERT, PUN_FRAG, suma)), tam = new THREE.Vector2(); o.onBeforeRender = (r) => { const rt = r.getRenderTarget(); U.uPx.value = (rt ? rt.height : r.getDrawingBufferSize(tam).y) * 0.5 * ctx.group.scale.x; }; o.name = 'luces'; o.frustumCulled = false; o.renderOrder = 6; root.add(o);
    }
    return { root, mesh, update: mundo ? (dt) => { mundo.rotation.y -= dt * v.spin * 0.55; U.uGiro.value = mundo.rotation.y; } : undefined };
  },
};

// Mundo prismático · cósmico
// Luz partida en colores. La iridiscencia sale de la interferencia en una película fina de verdad (los colores de Newton:
// dependen del grosor, que fluye en remolinos, y del ángulo con el que miras), más un entorno inventado que se refleja.
// Pompa de jabón, nácar, ópalo con fuego dentro, aceite sobre agua negra y un prisma que abre la luz en abanico.

const VARS = [
  { id: 'pompa', v: 0, nombre: 'Pompa de jabón', peso: 25, g: [330, 210, 250], pals: [{ b: 0x2a2450, t: 0xffffff, e: 0xd8c8ff }, { b: 0x1c3050, t: 0xeafcff, e: 0xc0f0ff }, { b: 0x40204a, t: 0xffeefa, e: 0xffc8ec }] },
  { id: 'nacar', v: 1, nombre: 'Nácar', peso: 21, g: [270, 60, 210], pals: [{ b: 0xf0e6ea, t: 0xfff6f0, e: 0xffd8e8 }, { b: 0x2c5a68, t: 0x9ae0d0, e: 0xb08cff }, { b: 0xe4d8f0, t: 0xf6f0ff, e: 0xd0c0ff }, { b: 0x3a3450, t: 0xa098c8, e: 0xff9ad0 }] },
  { id: 'opalo', v: 2, nombre: 'Ópalo', peso: 22, g: [380, 0, 160], pals: [{ b: 0xcfd6e4, t: 0xf4f0f8, e: 0xffffff }, { b: 0x0e1224, t: 0x2c3c6c, e: 0x7ad8ff }, { b: 0xd8602a, t: 0xffb45a, e: 0xffe08a }] },
  { id: 'aceite', v: 3, nombre: 'Aceite sobre agua negra', peso: 17, g: [260, 40, 420], pals: [{ b: 0x05060c, t: 0x141a2c, e: 0xb8a0ff }, { b: 0x070510, t: 0x20143c, e: 0xff90d8 }] },
  { id: 'prisma', v: 4, nombre: 'Prisma tallado', peso: 15, g: [300, 0, 0], pals: [{ b: 0xb8c4f0, t: 0xffffff, e: 0xffffff }, { b: 0xd0b8f0, t: 0xfff0ff, e: 0xf4e0ff }, { b: 0xa8e0e4, t: 0xf0ffff, e: 0xd8fff8 }] },
];

const PELI = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;
// Interferencia en película fina: d = grosor en nm, ct = coseno del ángulo de visión, n = índice. Los órdenes altos se lavan a pastel.
vec3 pelicula(float d,float ct,float n){float st=(1.0-ct*ct)/(n*n);vec3 m=2.0*n*max(d,0.0)*sqrt(max(1.0-st,0.0))/vec3(645.0,530.0,452.0);return 0.5-0.5*cos(6.2831853*m)*exp(-m*m*0.028);}
// Mármol: una suma de senos que se doblan unos a otros. Da remolinos largos sin gastar ruido.
float remolino(vec3 p,float t){for(int i=1;i<7;i++){float k=float(i);p+=0.66/k*sin(p.yzx*k*1.32+t*(0.7+0.3*k)+vec3(0.0,1.7,3.1)*k);}return sin(p.x*1.3+p.y*1.1+p.z*0.9);}
// Entorno inventado: nebulosa violeta, dos claros de luz y la estrella
vec3 cielo(vec3 r,vec3 L){
  float a=sin(r.x*2.1+r.y*3.3+1.0)*sin(r.z*2.7-r.y*1.3+2.0),b=sin(r.y*4.1+r.x*1.7)*sin(r.z*3.1+r.x*2.3+4.0);vec3 c=mix(vec3(0.030,0.024,0.080),vec3(0.105,0.075,0.225),r.y*0.5+0.5);
  c+=vec3(0.20,0.08,0.28)*smoothstep(0.15,0.95,a)+vec3(0.03,0.15,0.22)*smoothstep(0.2,0.95,b);float s=max(dot(r,L),0.0);float s2=s*s,s8=s2*s2*s2*s2;
  return c+uLightColor*(0.36*s2*s2+1.1*s8*s8*s8+9.0*smoothstep(0.9975,0.9992,s));
}`;
const V_BASE = /* glsl */`
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;varying vec3 vCo;varying vec3 vLo;uniform vec3 uLightDir;uniform float uTime;uniform float uOnda;
void main(){
  vec3 n=normalize(position);float o=uOnda*(0.55*sin(n.y*3.0+uTime*0.9)*cos(n.x*2.0+uTime*0.7)+0.45*(n.x*n.z*2.0)*sin(uTime*1.13+1.0)+0.35*(3.0*n.y*n.y-1.0)*0.5*sin(uTime*0.61));
  vec3 p=position*(1.0+o);mat4 inv=inverse(modelMatrix);vCo=(inv*vec4(cameraPosition,1.0)).xyz;vLo=(inv*vec4(uLightDir,0.0)).xyz;
  vObj=p;vWorldN=normalize(mat3(modelMatrix)*normalize(n-vec3(0.0,o*n.y*2.0,0.0)));vec4 w=modelMatrix*vec4(p,1.0);vWorldPos=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;
}`;
const F_BASE = /* glsl */`
uniform vec3 uBase;uniform vec3 uTono;uniform vec3 uBrillo;uniform vec3 uG;uniform vec3 uOff;uniform vec3 uCivColor;uniform float uCiv;
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;varying vec3 vCo;varying vec3 vLo;
#PELI
#RUIDO
#CIUDAD
#UTIL
vec3 fold(vec3 p){const vec3 nc=vec3(-0.5,-0.809017,0.309017);for(int i=0;i<5;i++){p.xy=abs(p.xy);p-=2.0*min(0.0,dot(p,nc))*nc;}return p;}
void main(){
  vec3 n=normalize(vObj);vec3 L=normalize(vLo);vec3 rd=normalize(vObj-vCo);vec3 V=-rd;vec3 Lw=normalize(uLightDir);vec3 col=vec3(0.0);float al=1.0;float t=uTime*0.06;
  #if VAR==4
    vec3 Nw=normalize(cross(dFdx(vWorldPos),dFdy(vWorldPos)));vec3 Vw=normalize(cameraPosition-vWorldPos);if(dot(Nw,Vw)<0.0)Nw=-Nw;vec3 e1=normalize(cross(vec3(0.31,0.9,0.2),n)),e2=cross(n,e1);
    vec3 Ng=normalize(vWorldN);vec3 N=normalize(n+(e1*dot(Nw-Ng,normalize(cross(vec3(0.31,0.9,0.2),Ng)))+e2*dot(Nw-Ng,cross(Ng,normalize(cross(vec3(0.31,0.9,0.2),Ng))))));
  #else
    vec3 N=n;
  #endif
  float mu=clamp(dot(N,V),0.0,1.0);float F=0.04+0.96*pow(max(1.0-mu,0.0),5.0);float ra=dot(n,L);float dia=smoothstep(-0.20,0.30,ra);
  #if VAR==0
    // pompa: la cara de delante y, a través, la de atrás
    float tt=-2.0*dot(n,rd);vec3 nb=normalize(n+rd*max(tt,0.0));
    float g1=uG.x+uG.y*(-n.y)+uG.z*(remolino(n*1.5+uOff,t)*0.62+0.30*snoise(vec3(n.x*2.0,n.y*5.0+t*2.0,n.z*2.0)+uOff));
    float g2=uG.x+uG.y*(-nb.y)+uG.z*remolino(nb*1.5+uOff,t)*0.8;
    vec3 f1=pelicula(g1,mu,1.33),f2=pelicula(g2,mu,1.33);vec3 R1=reflect(rd,n),R2=reflect(rd,-nb);
    float bo=pow(max(1.0-mu,0.0),2.6);vec3 am=mix(uBrillo,vec3(1.0),0.6)*(0.10+0.20*smoothstep(-0.7,0.8,ra));
    col=f1*(cielo(R1,L)*(0.26+1.0*bo)+am*(0.17+2.3*bo))+f2*(cielo(R2,L)*(0.18+0.6*bo)+am*(0.09+1.0*bo))*0.8;
    col+=uLightColor*(smoothstep(0.990,0.9985,dot(R1,L))*1.6+smoothstep(0.986,0.997,dot(R2,L))*0.7); // los dos soles: el de fuera y el del revés
    al=clamp(0.03+bo*0.40+dot(col,vec3(0.13)),0.0,0.85);
  #elif VAR==1
    // nácar: láminas de crecimiento; cada una un poco más gruesa que la anterior
    float w=remolino(n*0.85+uOff,0.0);float w2=snoise(n*2.4+uOff);float c=w*3.1+w2*0.9+n.y*2.2;float fc=fract(c);float lam=smoothstep(0.0,0.10,fc)*(1.0-0.55*smoothstep(0.10,1.0,fc));float px=1.0/max(fwidth(c)*6.0,1.0);
    float fino=sin(c*46.0+w2*3.0)*mxDetalle(n,70.0);vec3 Nr=normalize(N+0.10*(fc-0.5)*px*normalize(cross(n,vec3(0.3,1.0,0.2)))+0.012*fino);
    float mr=clamp(dot(Nr,V),0.0,1.0);float g=uG.x+uG.z*(0.5*sin(c*1.7)+0.35*fc+0.06*fino)+130.0*(1.0-mr);vec3 f=pelicula(g,mr,1.53);
    vec3 cu=mix(uBase,uTono,0.5+0.5*w)*(0.86+0.14*lam);vec3 iri=mix(vec3(dot(f,vec3(0.33))),f,0.80);float di=clamp(dot(Nr,L)*0.75+0.25,0.0,1.0)*dia;
    float cl=smoothstep(0.35,0.8,dot(uBase,vec3(0.33)));                       // el claro es pastel; el oscuro, encendido
    col=mix(cu*(0.30+0.95*iri),cu*(0.62+0.62*iri),cl)*uLightColor*di*0.80;
    vec3 R=reflect(rd,Nr);col+=mix(iri,vec3(1.0),0.25)*cielo(R,L)*(0.10+0.55*F)*(0.35+0.65*dia);float sp=max(dot(R,L),0.0);col+=uLightColor*mix(vec3(1.0),iri*1.4,0.5)*(pow(max(sp,0.0),14.0)*0.24+pow(max(sp,0.0),120.0)*0.7)*dia;
    col+=cu*iri*uBrillo*(0.045+0.16*pow(abs(1.0-mu),2.0))*(1.0-0.7*dia);
  #elif VAR==2
    // ópalo: lascas de color a varias profundidades, que se encienden según cómo les dé la luz
    vec3 d=refract(rd,n,1.0/1.45);vec3 fu=vec3(0.0);float ba=dot(uBase,vec3(0.33));vec3 H=normalize(L+V);
    for(int k=0;k<CAPAS;k++){float kk=float(k);vec3 p=n+d*(0.03+0.12*kk);float fz=k==0?3.6:k==1?8.5:k==2?5.6:15.0;vec3 q=p*fz*vec3(1.0,1.35,1.0)+uOff+kk*7.0+0.55*vec3(snoise(p*2.6+uOff),snoise(p*2.6+uOff+5.0),0.0);vec3 v=voronoi(q);
      vec3 fn=normalize(vec3(sin(v.z*91.0),sin(v.z*57.0+1.0),sin(v.z*131.0+2.0)));float an=dot(fn,H*0.70+V*0.30);float en=pow(smoothstep(0.55,1.0,abs(sin(an*3.4+v.z*20.0+uTime*0.04))),1.6);
      float gd=dot(q-floor(q),fn);vec3 c=pelicula(215.0+330.0*v.z+150.0*an+60.0*gd,0.70+0.30*abs(an),1.45);c=mix(vec3(dot(c,vec3(0.3333))),c,1.35);c=max(c,0.0);float bo=smoothstep(0.0,0.42,v.y-v.x);float gr=0.80+0.20*sin(dot(q,fn)*17.0)*mxDetalle(p,40.0);
      fu+=c*en*bo*gr*(0.55+0.85*smoothstep(0.3,0.9,gd+0.5))/(1.0+0.35*kk);}
    float le=0.5+0.5*snoise(n*1.6+uOff);float tr=clamp(dot(n,L)*0.6+0.4,0.0,1.0);vec3 cu=mix(uBase,uTono,le);
    col=cu*uLightColor*(tr*tr*0.62)+fu*uLightColor*(0.10+0.80*dia)*mix(1.0,0.55,ba)+fu*uBrillo*0.12*(1.0-dia)+cu*0.030;
    vec3 R=reflect(rd,n);col+=cielo(R,L)*(0.05+0.8*F);col+=uLightColor*pow(max(dot(R,L),0.0),220.0)*1.3;col+=uTono*uLightColor*pow(max(1.0-mu,0.0),3.0)*0.26*smoothstep(-0.6,0.4,ra);
  #elif VAR==3
    // aceite: agua negra que hace de espejo, con la mancha estirándose encima
    float w=remolino(n*1.25+uOff,t*1.3),w3=remolino(n.zxy*2.3+uOff+w*0.35,t);float ma=smoothstep(-0.75,0.10,w+0.45*w3);float g=ma*(uG.x+uG.z*(0.5+0.5*w3)*(0.55+0.45*w)+uG.y);
    float o1=snoise(n*26.0+vec3(uTime*0.12,0.0,0.0)),o2=snoise(n*9.0-vec3(0.0,uTime*0.08,0.0));float de=mxDetalle(n,26.0);vec3 Nr=normalize(n+0.010*de*vec3(o1,-o1,o2)+0.016*vec3(o2,o1*de,-o2));
    float mr=clamp(dot(Nr,V),0.0,1.0);vec3 f=pelicula(g,mr,1.42);f=mix(vec3(dot(f,vec3(0.3333))),f,1.08);f=max(f,0.0);vec3 R=reflect(rd,Nr);float Fr=0.04+0.96*pow(max(1.0-mr,0.0),5.0);
    vec3 en=min(cielo(R,L),4.0)+uBrillo*0.05;float li=smoothstep(-0.35,0.55,ra);
    col=uBase*0.5+uTono*0.05*dia+en*Fr*0.8+f*f*ma*(en*1.05+uLightColor*li*0.30+uBrillo*0.040);float sp=max(dot(R,L),0.0);col+=uLightColor*(pow(max(sp,0.0),60.0)*0.35+smoothstep(0.9965,0.9992,sp)*2.2)*mix(vec3(1.0),f*1.6,ma*0.6);
    col+=f*ma*pow(max(1.0-mu,0.0),3.0)*0.30*(0.35+0.65*li);
  #else
    // prisma: cada color se dobla distinto al entrar; dentro, espejos en simetría de icosaedro
    vec3 su=vec3(0.0);
    for(int k=0;k<3;k++){float ior=1.46+0.055*float(k);vec3 d=refract(rd,N,1.0/ior);float tt=-2.0*dot(n,d);vec3 p2=normalize(n+d*max(tt,0.05));vec3 q=fold(p2),dq=fold(d);vec3 r=reflect(d,-normalize(q*0.55+p2));
      float fa=0.5+0.5*sin(dot(q,vec3(9.0,13.0,7.0))+float(k)*0.55);float ch=pow(clamp(0.5+0.5*dot(r,L),0.0,1.0),5.0);vec3 ci=cielo(normalize(r+dq*0.35),L)+vec3(0.05,0.045,0.07);
      float x=ci[k]*(0.55+0.7*fa)+ch*(0.16+0.42*fa)*uLightColor[k]+smoothstep(0.93,0.985,dot(normalize(q+0.2*dq),normalize(vec3(0.32,0.18,0.93))))*0.55*(0.25+0.75*ch);if(k==0)su.r=x;else if(k==1)su.g=x;else su.b=x;}
    vec3 R=reflect(rd,N);    su=min(su,1.25);su=su*su*1.75+su*0.24;col=mix(uBase,vec3(1.0),0.35)*su*0.85+cielo(R,L)*(0.10+0.9*F)+uLightColor*smoothstep(0.955,0.9995,dot(R,L))*0.75;
    vec3 ar=pelicula(uG.x+260.0*(0.5+0.5*dot(N,vec3(0.6,0.5,0.3)))+120.0*mu,mu,1.4);col+=ar*(0.05+0.30*pow(abs(1.0-mu),2.0))*(0.35+0.65*dia);
  #endif
  #if VAR==1 || VAR==2 || VAR==3
    if(uCiv>0.5)col+=uCivColor*civLights(n,uCiv,uOff)*(1.0-dia)*(VAR==3?0.30:0.50);
  #endif
  gl_FragColor=vec4(max(col,0.0),al);
  #include <colorspace_fragment>
}`;

// Pompas sueltas y cúpulas: la misma película en pequeño
const POMPA_VERT = /* glsl */`
attribute vec4 aB;attribute vec4 aO;varying vec3 vN;varying vec3 vW;varying float vS;varying float vLuz;uniform float uTime;
void main(){
  vec3 c=aO.xyz;float a=uTime*aB.y;c.xz=mat2(cos(a),-sin(a),sin(a),cos(a))*c.xz;c+=normalize(c+1e-4)*0.018*sin(uTime*0.4+aB.z*40.0)*step(0.0001,abs(aB.y));
  vec4 w=modelMatrix*vec4(c+position*aB.x,1.0);vN=normalize(mat3(modelMatrix)*position);vW=w.xyz;vS=aB.z;vLuz=aB.w;gl_Position=projectionMatrix*viewMatrix*w;
}`;
const POMPA_FRAG = /* glsl */`
uniform vec3 uBrillo;uniform vec3 uCivColor;varying vec3 vN;varying vec3 vW;varying float vS;varying float vLuz;
#PELI
void main(){
  vec3 N=normalize(vN),V=normalize(cameraPosition-vW),L=normalize(uLightDir);float mu=clamp(dot(N,V),0.0,1.0);float bo=pow(max(1.0-mu,0.0),2.2);vec3 f=pelicula(240.0+420.0*fract(vS*7.0)-150.0*N.y+90.0*sin(N.x*3.0+uTime*0.3+vS*30.0),mu,1.33);
  vec3 R=reflect(-V,N);vec3 c=f*(cielo(R,L)*(0.35+bo)+uBrillo*(0.05+0.55*bo));c+=uLightColor*smoothstep(0.975,0.996,dot(R,L))*1.3;float lu=pow(max(mu,0.0),3.0);c+=uCivColor*vLuz*(lu*0.35+smoothstep(0.90,0.985,mu)*1.4);
  gl_FragColor=vec4(c,clamp(0.05+0.45*bo+0.25*vLuz*lu,0.0,0.9));
  #include <colorspace_fragment>
}`;
const PERLA_VERT = /* glsl */`
varying vec3 vN;varying vec3 vW;varying vec3 vC;varying float vS;
void main(){mat4 m=modelMatrix*instanceMatrix;vN=normalize(mat3(m)*normal);vec4 w=m*vec4(position,1.0);vW=w.xyz;vC=modelMatrix[3].xyz;vS=fract(instanceMatrix[3].x*37.0+instanceMatrix[3].z*19.0);gl_Position=projectionMatrix*viewMatrix*w;}`;
const PERLA_FRAG = /* glsl */`
uniform vec3 uBase;uniform vec3 uTono;varying vec3 vN;varying vec3 vW;varying vec3 vC;varying float vS;uniform float uRad;
#PELI
void main(){
  vec3 N=normalize(vN),V=normalize(cameraPosition-vW),L=normalize(uLightDir);vec3 q=vW-vC;float b=dot(q,L);float som=b<0.0?smoothstep(uRad*0.97,uRad*1.03,length(q-L*b)):1.0;float mu=clamp(dot(N,V),0.0,1.0);
  vec3 f=pelicula(300.0+260.0*vS+240.0*(1.0-mu),mu,1.5);vec3 c=mix(uBase,uTono,vS)*(0.55+0.65*f);float di=clamp(dot(N,L)*0.8+0.2,0.0,1.0)*som;vec3 R=reflect(-V,N);
  vec3 r=c*(uLightColor*di*0.72+0.035)+uLightColor*pow(max(dot(R,L),0.0),70.0)*0.9*som+cielo(R,L)*0.10*(0.3+0.7*som);gl_FragColor=vec4(r,1.0);
  #include <colorspace_fragment>
}`;

// Halo irisado: un anillo de luz alrededor, como el que se ve con niebla fina
const HALO_VERT = /* glsl */`
varying vec3 vP;varying vec3 vC;varying float vR;
void main(){vC=modelMatrix[3].xyz;vR=length(modelMatrix[0].xyz);vec3 z=normalize(cameraPosition-vC),x=normalize(cross(vec3(0.0,1.0,0.0001),z)),y=cross(z,x);vec3 w=vC+(x*position.x+y*position.y)*1.9*vR;vP=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.0);}`;
const HALO_FRAG = /* glsl */`
uniform float uFuerza;varying vec3 vP;varying vec3 vC;varying float vR;
#PELI
void main(){
  vec3 rd=normalize(vP-cameraPosition),oc=vC-cameraPosition;vec3 q=cameraPosition+rd*dot(oc,rd)-vC;float b=length(q)/vR;if(b<0.99)discard;vec3 L=normalize(uLightDir);float s=dot(q/(b*vR),L);
  float x=(b-1.20)/0.20;float ani=smoothstep(0.0,0.18,x)*smoothstep(1.0,0.82,x);vec3 h=clamp(abs(fract(vec3(mix(0.0,0.76,1.0-x))+vec3(0.0,0.6667,0.3333))*6.0-3.0)-1.0,0.0,1.0);
  float ar=smoothstep(0.35,0.98,s)*0.62+smoothstep(0.55,1.0,-s)*0.30;vec3 c=mix(vec3(1.0),h,0.72)*ani*0.26*ar+vec3(0.55,0.5,0.9)*exp(-(b-1.0)*11.0)*0.11*(0.3+0.7*smoothstep(-0.6,0.8,s));
  gl_FragColor=vec4(c*uLightColor*uFuerza,1.0);
  #include <colorspace_fragment>
}`;
// Abanico del prisma: entra un rayo blanco y sale abierto en colores por el lado contrario a la estrella
const ABA_VERT = /* glsl */`
uniform vec3 uLightDir;varying vec2 vC;varying float vF;
void main(){
  vec3 c=modelMatrix[3].xyz;float R=length(modelMatrix[0].xyz);vec3 L=normalize(uLightDir),V=normalize(cameraPosition-c);vec3 k=cross(L,V);float s=length(k);k=s>1e-3?k/s:vec3(0.0,1.0,0.0);float e=position.y,t=position.x;
  vec3 w;if(position.z<0.5){float an=mix(0.05,0.80,e*0.5+0.5);vec3 d=normalize(-L*cos(an)+k*sin(an));w=d*R*(0.70+t*2.15);}else w=L*R*(0.86+t*2.6)+k*e*R*0.040+(-k*0.02*R);
  vC=vec2(t,e);vF=smoothstep(0.10,0.55,s);gl_Position=projectionMatrix*viewMatrix*vec4(c+w,1.0);
}`;
const ABA_FRAG = /* glsl */`
uniform vec3 uLightColor;uniform float uTime;uniform float uRayo;varying vec2 vC;varying float vF;
void main(){
  float t=clamp(vC.x,0.0,1.0),e=clamp(vC.y,-1.0,1.0);vec3 c;float a;
  if(uRayo<0.5){float x=e*0.5+0.5;vec3 h=clamp(abs(fract(vec3(x*0.80)+vec3(0.0,0.6667,0.3333))*6.0-3.0)-1.0,0.0,1.0);h=mix(vec3(dot(h,vec3(0.3333))),h,0.92);
    float ra=0.72+0.18*sin(x*47.0+uTime*0.13)+0.10*sin(x*113.0-uTime*0.21);a=smoothstep(0.0,0.10,x)*smoothstep(1.0,0.90,x)*pow(max(1.0-t,0.0),1.7)*smoothstep(0.0,0.06,t)*ra*0.85;c=h*(1.0+0.6*(1.0-t));}
  else{a=smoothstep(1.0,0.2,abs(e))*pow(max(1.0-t,0.0),1.3)*0.55;c=vec3(1.0);}
  gl_FragColor=vec4(c*uLightColor*a*vF,1.0);
  #include <colorspace_fragment>
}`;

export default {
  id: 'prismatico',
  nombre: 'Mundo prismático',
  familia: 'cosmico',
  zonas: ['interior', 'habitable', 'exterior'],
  peso: 8,
  descripcionCorta: 'La luz entra blanca y sale contando todo lo que llevaba dentro.',
  epitetos: ['de los Siete Colores', 'el Irisado', 'del Prisma', 'de la Pompa', 'el Tornasol', 'de Nácar', 'del Reflejo', 'el Leve'],
  radioKm: [1800, 7600],
  lunas: [0, 5],
  lunaPesos: { cristal: 4, helada: 3, exotica: 3, rocosa: 2 },
  civilizacion: [34, 12, 22, 16, 9, 7],

  spec(rng, base) {
    const V = rng.weighted(VARS.map(v => [v, v.peso])), pal = rng.pick(V.pals), id = V.id, nm = rng.int(180, 640);
    const desc = [
      'Cambia de color según desde dónde lo mires, y nunca discute con nadie por eso.',
      'La luz llega blanca de la estrella, da una vuelta por aquí y se va con recuerdos.',
      'En {lugar} hay un verde que no existe en ningún otro sitio. Está en la lista de cosas pendientes de nombrar.',
      'Los mapas se hacen por colores y caducan a los veinte minutos.',
      'No es que brille: es que no sabe guardarse nada.',
      'De cerca se oye un tintineo muy flojito. Son los colores altos.',
    ];
    if (id === 'pompa') desc.push(`La pared mide ${nm} nanómetros. Lleva así desde siempre y nadie se atreve a estornudar.`, 'Es una pompa. Por dentro no hay nada, y es una nada muy bien iluminada.');
    if (id === 'nacar') desc.push('Una capa por cada año tranquilo. Las capas son muchísimas.');
    if (id === 'opalo') desc.push('Tiene fuego dentro, pero del que no quema: del que se queda mirándote.');
    if (id === 'aceite') desc.push('El mar es negro y liso, con una mancha de colores encima que nadie ha querido limpiar.');
    if (id === 'prisma') desc.push('Por un lado entra un rayo y por el otro sale un arcoíris de cuarenta mil kilómetros.');
    return {
      meta: {
        temperatura: Math.round(rng.range(-30, 30)), gravedad: +(id === 'pompa' ? rng.range(0.02, 0.12) : rng.range(0.2, 1.0)).toFixed(2), duracionDia: +rng.range(9, 36).toFixed(1), habitabilidad: id === 'pompa' ? rng.int(5, 28) : rng.int(12, 60),
        radioKm: Math.round(rng.range(1800, 7600)), atmosfera: 'finísima, con polvo de luz',
        descripcion: desc,
        lugares: ['la Costa del Tornasol', 'el Séptimo Color', 'la Orilla que Cambia', 'el Mirador del Violeta', 'la Lámina Quieta', 'el Remolino Claro', 'el Borde del Arcoíris'],
        leyendas: [
          'Cuentan que el primer arcoíris se escapó de {lugar} y que por eso siempre se le ve de lejos.',
          'Quien pide un deseo aquí lo recibe en el color de al lado.',
          'Hay un octavo color en {lugar}. Los que lo han visto vuelven contentos y no saben explicarlo.',
          'Dicen que una niña sopló y salió este mundo. Y que aún está apuntando.',
          'Los faros de {lugar} no avisan de las rocas: avisan de que hoy el azul está especialmente bien.',
        ],
        civFrases: [
          'Viven en cúpulas finas como pompas y llaman antes de entrar, con mucho cuidado.',
          'Su alfabeto son tonos; una carta de amor es un degradado.',
          'Dan la hora por el color de la pared: quedamos en el naranja.',
          'Tienen treinta y dos palabras para "brilla" y ninguna para "deslumbra".',
          'Nadie viste de gris, salvo en las bodas, para que se note.',
        ],
        extras: { Variante: V.nombre, 'Grosor de la película': `${nm} nm`, 'Color dominante hoy': rng.pick(['turquesa', 'magenta', 'verde limón', 'violeta', 'oro rosa', 'azul cobalto', 'uno sin nombre']), 'Fragilidad': id === 'pompa' ? 'mucha, no soplar' : rng.pick(['engaña', 'ninguna', 'moderada']) },
        superficie: {
          caminable: id !== 'pompa', plataforma: id === 'pompa' ? 'película de jabón' : null, suelo: id === 'nacar' ? 'nácar' : id === 'aceite' ? 'espejo líquido' : id === 'opalo' ? 'ópalo' : 'cristal', paleta: [pal.b, base.hsl(rng(), 0.45, 0.6), pal.t, pal.e], rugosidad: id === 'prisma' ? 0.5 : 0.12, relieve: id === 'prisma' ? 0.55 : 0.2,
          biomas: ['llanura irisada', 'bancos de color', 'espejos tranquilos'], liquido: id === 'aceite' ? { tipo: 'aceite', color: 0x120c20, nivel: 0.6 } : null,
          cielo: { dia: 0x8a78d8, horizonte: 0xf0c8ff, noche: 0x0c0a20, estrellasDeDia: true }, niebla: { color: pal.t, densidad: 0.12 }, luzAmbiente: 0x5a4c90,
          emisivo: null, flora: ['juncos de cristal', 'burbujas'], rocas: [id === 'prisma' ? 'prismas tallados' : 'laminas curvas', 'arcos irisados', 'cupulas transparentes'], particulas: ['destellos', 'burbujas'], clima: ['halos de arcoiris'], sonido: ['copas de cristal', 'tintineo'], fauna: ['medusas de luz', 'peces voladores'], vida: 0.3,
        },
      },
      visual: {
        k: V.v, pal, g: [V.g[0] * rng.range(0.85, 1.2), V.g[1], V.g[2] * rng.range(0.85, 1.15)], off: [rng.range(-9, 9), rng.range(-9, 9), rng.range(-9, 9)], onda: id === 'pompa' ? rng.range(0.012, 0.022) : 0, halo: { pompa: 0.75, nacar: 0.42, opalo: 0.40, aceite: 0.28, prisma: 0.14 }[id] * rng.range(0.7, 1.1), perlas: id === 'nacar' ? rng.int(90, 170) : 0,
        atmo: id === 'pompa' || id === 'prisma' ? null : { color: id === 'opalo' ? pal.e : 0xb8a0ff, strength: 0.28, shell: 1.09, nightGlow: 0.05 }, extent: V.v === 1 ? 1.35 : 1.12, radioGravedad: 1.06, rings: id === 'nacar' ? false : 0.1, spin: rng.range(0.03, 0.07), tilt: rng.range(-0.4, 0.4), civColor: rng.pick([0xffe0a8, 0xfff0d0, 0xffd0a0]), sombras: false,
      },
    };
  },

  build(v, ctx) {
    const { THREE, track, rng, detail } = ctx, C = (h) => new THREE.Color(h), N = { alta: 0, media: 1, baja: 2 }[detail.nivel], root = new THREE.Group(), fixed = new THREE.Group(), mult = [1, 0.6, 0.35][N];
    const inc = (s) => s.replace('#PELI', PELI).replace('#RUIDO', ctx.NOISE_GLSL).replace('#CIUDAD', ctx.CITY_GLSL).replace('#UTIL', ctx.UTIL_GLSL);
    const U = { uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uBase: { value: C(v.pal.b) }, uTono: { value: C(v.pal.t) }, uBrillo: { value: C(v.pal.e) }, uG: { value: new THREE.Vector3(...v.g) }, uOff: { value: new THREE.Vector3(...v.off) }, uCivColor: { value: C(v.civColor) }, uCiv: { value: v.civ }, uOnda: { value: v.onda }, uFuerza: { value: v.halo }, uRad: { value: ctx.radius ?? 1 } };
    let geo;
    if (v.k === 4) { // tallado: icosfera con los vértices un poco movidos, para que cada faceta mire a un sitio
      geo = new THREE.IcosahedronGeometry(1, 1); const p = geo.attributes.position, mapa = new Map(), t = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) { t.fromBufferAttribute(p, i); const k = t.toArray().map(x => Math.round(x * 500)).join(); if (!mapa.has(k)) mapa.set(k, t.clone().add(new THREE.Vector3(...rng.dir()).multiplyScalar(0.13)).normalize().multiplyScalar(rng.range(0.96, 1.05))); t.copy(mapa.get(k)); p.setXYZ(i, t.x, t.y, t.z); }
    } else geo = new THREE.SphereGeometry(1, detail.seg, detail.seg / 2);
    const transp = v.k === 0, mesh = new THREE.Mesh(track(geo), track(new THREE.ShaderMaterial({ vertexShader: V_BASE, fragmentShader: inc(F_BASE), defines: { VAR: v.k, CAPAS: [4, 3, 2][N] }, uniforms: U, transparent: transp, depthWrite: !transp, ...(transp ? { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } : {}) })));
    mesh.name = 'pelicula'; if (transp) mesh.renderOrder = 3; root.add(mesh);

    // pompas: por dentro y por fuera en la pompa; en los demás, cúpulas habitadas en el suelo y alguna suelta
    const B = [], O = [], nC = Math.round([0, 5, 22, 54, 90, 140][v.civ] * mult), nS = Math.round((v.k === 0 ? 46 : v.k === 3 ? 22 : 10) * mult), foc = Array.from({ length: 2 + v.civ }, () => rng.dir());
    for (let i = 0; i < nS; i++) { const d = rng.dir(), dentro = v.k === 0 && rng.chance(0.55), r = dentro ? 0.80 * Math.cbrt(rng()) : rng.range(1.10, 1.42), e = dentro ? rng.range(0.012, 0.075) * (1.05 - r) * 2 : rng.range(0.008, 0.04); O.push(d[0] * r, d[1] * r, d[2] * r, 0); B.push(e, rng.range(0.02, 0.09) * rng.sign(), rng(), 0); }
    for (let i = 0; i < nC; i++) { const f = rng.pick(foc), q = rng.dir(), k = rng.range(0.1, 0.55), d = new THREE.Vector3(f[0] + q[0] * k, f[1] + q[1] * k, f[2] + q[2] * k).normalize(), r = v.k === 0 ? rng.range(0.30, 0.86) : 1.0, e = rng.range(0.012, 0.03); O.push(d.x * r, d.y * r, d.z * r, 0); B.push(e, v.k === 0 ? rng.range(0.01, 0.05) * rng.sign() : 0, rng(), v.civ === 1 ? 0.12 : rng.range(0.6, 1)); }
    if (B.length) {
      const s = new THREE.SphereGeometry(1, N ? 12 : 18, N ? 8 : 12), g = track(new THREE.InstancedBufferGeometry()); g.setIndex(s.index); g.setAttribute('position', s.attributes.position); g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4)); g.setAttribute('aO', new THREE.InstancedBufferAttribute(new Float32Array(O), 4)); g.instanceCount = B.length / 4;
      const m = new THREE.Mesh(g, track(new THREE.ShaderMaterial({ vertexShader: POMPA_VERT, fragmentShader: inc(POMPA_FRAG), uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }))); m.name = 'pompas'; m.frustumCulled = false; m.renderOrder = v.k === 0 ? 2 : 4; root.add(m);
    }
    // collar de perlas
    if (v.perlas) {
      const n = Math.round(v.perlas * [1, 0.8, 0.5][N]), im = track(new THREE.InstancedMesh(track(new THREE.SphereGeometry(1, N ? 10 : 14, N ? 7 : 10)), track(new THREE.ShaderMaterial({ vertexShader: PERLA_VERT, fragmentShader: inc(PERLA_FRAG), uniforms: U })), n)), M = new THREE.Matrix4();
      for (let i = 0; i < n; i++) { const a = (i + rng.range(-0.3, 0.3)) / n * 6.283, o = rng.chance(0.72), r = o ? 1.42 + rng.range(-0.012, 0.012) : rng.range(1.30, 1.66), e = o ? rng.range(0.018, 0.030) : rng.range(0.006, 0.016); M.makeScale(e, e, e).setPosition(Math.cos(a) * r, rng.range(-0.02, 0.02) * (o ? 0.4 : 2), Math.sin(a) * r); im.setMatrixAt(i, M); }
      im.name = 'perlas'; im.frustumCulled = false; root.add(im);
    }
    const plano = track(new THREE.PlaneGeometry(2, 2)), halo = new THREE.Mesh(plano, track(new THREE.ShaderMaterial({ vertexShader: HALO_VERT, fragmentShader: inc(HALO_FRAG), uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))); halo.name = 'halo'; halo.frustumCulled = false; halo.renderOrder = 1; fixed.add(halo);
    if (v.k === 4) for (const ray of [0, 1]) {
      const n = 30, w = ray ? 1 : 24, p = [], ix = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= w; j++) { p.push(i / n, j / w * 2 - 1, ray); if (i < n && j < w) { const o = i * (w + 1) + j; ix.push(o, o + 1, o + w + 1, o + 1, o + w + 2, o + w + 1); } }
      const g = track(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setIndex(ix);
      const m = new THREE.Mesh(g, track(new THREE.ShaderMaterial({ vertexShader: ABA_VERT, fragmentShader: ABA_FRAG, uniforms: { ...U, uRayo: { value: ray } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }))); m.name = ray ? 'rayo' : 'abanico'; m.frustumCulled = false; m.renderOrder = 2; fixed.add(m);
    }
    return { root, mesh, fixed };
  },
};

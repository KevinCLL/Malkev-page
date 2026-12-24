// Mundo toroidal · cósmico
// Un planeta con agujero. El relieve usa ruido en la posición real del toro, así que no hay costuras; las nubes giran
// alrededor del cuerpo y pasan por el agujero, igual que las lunitas y las naves. La sombra del planeta sobre sí mismo se
// calcula marchando por el toro, la cara interior recibe la luz que rebota enfrente y la atmósfera tiene forma de rosquilla.

const RM = 0.86, RN = 0.36;
const VARS = [
  { id: 'templado', v: 0, nombre: 'Templado', peso: 26, mar: [-0.02, 0.14], rel: 0.055, frec: 1.9, haz: 0.25, pals: [
    { p: [0x0c2a5c, 0x2a8ab0, 0xe0cc98, 0x5c9a48, 0x2f6a3c, 0x8a7c6c, 0xf4f6ff], a: 0x7ab4ff, w: 0xff9a6a, nu: 0xffffff, l: 0x9ac8ff },
    { p: [0x142a64, 0x3a7cc8, 0xf0d8b0, 0x8ab05a, 0x4a7c50, 0x9a8a90, 0xffffff], a: 0x9aa8ff, w: 0xff8a90, nu: 0xfff4f8, l: 0xc0b0ff }] },
  { id: 'desertico', v: 1, nombre: 'Desértico', peso: 16, mar: [-0.52, -0.40], rel: 0.05, frec: 1.6, haz: 0.35, pals: [
    { p: [0x1c5c64, 0x4ab0a0, 0x8a9a50, 0xe0a860, 0xc87a48, 0x8c4c38, 0xf4d8a8], a: 0xffc890, w: 0xff7a5a, nu: 0xffe8cc, l: 0xffd090 },
    { p: [0x24506c, 0x5aa8c0, 0xb09a6c, 0xf0c0a0, 0xd08a80, 0x904c5c, 0xffe4d8], a: 0xffb0a0, w: 0xff6a8a, nu: 0xffe8e8, l: 0xffb8c0 }] },
  { id: 'helado', v: 2, nombre: 'Helado', peso: 16, mar: [0.0, 0.16], rel: 0.05, frec: 2.0, haz: 0.75, pals: [
    { p: [0x3a7cb8, 0x9ad4f0, 0xd8f0ff, 0xe8f4ff, 0xc0d8f0, 0x8aa8d0, 0xffffff], a: 0x9ad8ff, w: 0xffb0c8, nu: 0xffffff, l: 0x7af0e0 },
    { p: [0x4a5cb0, 0xa8b8f4, 0xe0e4ff, 0xf0eeff, 0xccc8f0, 0x9a90cc, 0xffffff], a: 0xb8b8ff, w: 0xffa0d0, nu: 0xffffff, l: 0xb890ff }] },
  { id: 'violeta', v: 3, nombre: 'Violeta alienígena', peso: 20, mar: [-0.04, 0.14], rel: 0.06, frec: 2.0, haz: 0.7, pals: [
    { p: [0x2a1064, 0x8a4ad8, 0xffc0e8, 0x2a8c8c, 0x1c5c74, 0x5c4c94, 0xffd8f8], a: 0xb47aff, w: 0xff7ac0, nu: 0xf4e0ff, l: 0x6affe0 },
    { p: [0x4c0c4c, 0xd048a0, 0xffe0c0, 0x6a5cd0, 0x3c3c98, 0x2c6c88, 0xe0fff8], a: 0xff90d0, w: 0xffa060, nu: 0xffe8f4, l: 0xffa0f0 }] },
  { id: 'volcanico', v: 4, nombre: 'Volcánico', peso: 14, mar: [-0.14, 0.02], rel: 0.065, frec: 2.2, haz: 0.8, pals: [
    { p: [0xff3a0c, 0xffb03a, 0x3a2420, 0x4a3a3c, 0x2e2628, 0x5c5054, 0x8a7c7c], a: 0xff7a4a, w: 0xff4a2a, nu: 0x6a5a60, l: 0xffa050 },
    { p: [0xe01c4c, 0xff8a5a, 0x34202c, 0x443848, 0x2a2434, 0x584c60, 0x90809a], a: 0xff5a7a, w: 0xff3a5a, nu: 0x5c5068, l: 0xff80a0 }] },
  { id: 'rosquilla', v: 5, nombre: 'Rosquilla glaseada', peso: 8, mar: [0, 0], rel: 0.0, frec: 2.4, haz: 0, pals: [
    { p: [0xc87c3c, 0xe8a860, 0xf4cc90, 0xff8ac0, 0xffb4dc, 0xffffff, 0xffffff], a: 0xffc0e0, w: 0xffa080, nu: 0xffffff, l: 0xfff0f8 },
    { p: [0xb87038, 0xdc9c58, 0xf0c488, 0x8a5cd8, 0xb490f4, 0xffffff, 0xffffff], a: 0xc8b0ff, w: 0xffa0a0, nu: 0xffffff, l: 0xf4f0ff },
    { p: [0xc88448, 0xe8b070, 0xf4d09c, 0x4a2418, 0x7a4430, 0xffffff, 0xffffff], a: 0xffd0a8, w: 0xff9a70, nu: 0xffffff, l: 0xfff4e8 }] },
];

const TORO = /* glsl */`
#define RM 0.86
#define RN 0.36
float sdToro(vec3 p){return length(vec2(length(p.xz)-RM,p.y))-RN;}
vec3 nToro(vec3 p){float l=max(length(p.xz),1e-4);vec2 q=vec2(l-RM,p.y);q/=max(length(q),1e-4);return vec3(p.x/l*q.x,q.y,p.z/l*q.x);}
// da vueltas alrededor del cuerpo: lo que se mueve así pasa por el agujero
vec3 vuelta(vec3 p,float a){float l=max(length(p.xz),1e-4);vec2 q=vec2(l-RM,p.y);float c=cos(a),s=sin(a);q=vec2(c*q.x-s*q.y,s*q.x+c*q.y);float m=RM+q.x;return vec3(p.x/l*m,q.y,p.z/l*m);}
float sombraT(vec3 p,vec3 L){float t=0.03,r=1.0;for(int i=uMxCero;i<SOMBRA;i++){float d=sdToro(p+L*t);r=min(r,9.0*d/t);t+=clamp(d*0.9,0.03,0.35);if(r<0.01||t>2.4)break;}return clamp(r,0.0,1.0);}`;
const ALTURA = /* glsl */`
uniform vec3 uOff;uniform float uFrec;uniform float uMar;
// vueltas −3 a −1: la deformación; las demás, octavas
float altura(vec3 p,int oct){vec3 b=p*uFrec+uOff,q=b,w=vec3(0.0);float a=0.5,s=0.0,n=0.0;for(int i=uMxCero-3;i<7;i++){if(i>=oct)break;float r=snoise(i<0?b*0.62+(i==-3?0.0:i==-2?9.0:21.0):q);if(i==-3)w.x=r;else if(i==-2)w.y=r;else if(i==-1){w.z=r;q=b+0.42*w;}else{s+=a*r;n+=a;q=q*2.07+vec3(1.7,9.2,4.1);a*=0.5;}}return s/n*1.25-uMar;}
float glas(vec3 p){vec3 u=normalize(vec3(p.x,0.0,p.z));float g=0.0;for(int i=uMxCero;i<2;i++)g+=(i==0?0.55:0.35)*snoise(u*(i==0?4.2:9.0)+uOff);return smoothstep(-0.025,0.025,p.y-0.035-0.075*g);}`;
const S_VERT = /* glsl */`
uniform vec3 uLightDir;uniform float uRel;uniform float uTime;varying vec3 vObj;varying vec3 vPos;varying vec3 vCo;varying vec3 vLo;varying vec3 vWorldPos;
#RUIDO
#ALTURA
void main(){
  vObj=position;float h;
  #if VAR==5
    h=glas(position)*0.016;
  #else
    h=uRel*max(altura(position,4),VAR==4?-0.05:0.0);
  #endif
  vec3 p=position+normal*h;vPos=p;mat4 inv=inverse(modelMatrix);vCo=(inv*vec4(cameraPosition,1.0)).xyz;vLo=(inv*vec4(uLightDir,0.0)).xyz;vec4 w=modelMatrix*vec4(p,1.0);vWorldPos=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;
}`;
const S_FRAG = /* glsl */`
uniform vec3 uLightColor;uniform vec3 uP[7];uniform vec3 uCielo;uniform vec3 uCalido;uniform vec3 uLuzV;uniform vec3 uCivColor;uniform float uCiv;uniform float uTime;uniform float uRel;varying vec3 vObj;varying vec3 vPos;varying vec3 vCo;varying vec3 vLo;varying vec3 vWorldPos;
#RUIDO
#CIUDAD
#UTIL
#TORO
#ALTURA
#NUBE
void main(){
  vec3 p=vObj,n=nToro(p),L=normalize(vLo),V=normalize(vCo-vPos);float qx=(length(p.xz)-RM)/RN;float dentro=smoothstep(0.15,-0.95,qx);
  float ndl=dot(n,L);float som=sombraT(p+n*0.012,L);float dia=smoothstep(-0.12,0.22,ndl)*som;vec3 Lt=L-n*ndl;float lt=max(length(Lt),1e-3);
  float mu=clamp(dot(n,V),0.0,1.0);vec3 oc=mix(vec3(1.0),uCalido*1.25,smoothstep(0.42,0.04,ndl)*0.75);vec3 sol=uLightColor*oc;
  vec3 pe=vec3(-p.x,p.y,-p.z);float reb=dentro*max(dot(nToro(pe),L),0.0)*0.20;                 // luz que devuelve la pared de enfrente
  float ao=mix(1.0,0.70,dentro);vec3 r;vec3 H=normalize(L+V);float ti=0.0;
  // ruidos sueltos, uno por vuelta: ra.x, detalle fino; ra.y, reparto de las ciudades; el resto, lo que pida cada variante
  vec4 ra=vec4(0.0),rb=vec4(0.0);
  #if VAR==4
    float t=uTime*0.05;vec3 qv=vec3(0.0);
  #endif
  for(int j=uMxCero;j<(VAR==5?8:VAR==4?7:VAR==1?5:VAR==3?4:3);j++){
    if(j==1&&uCiv<=0.5)continue;vec3 a=j==1?p*1.9+uOff+30.0:p*(VAR==5?26.0:17.0)+(VAR==5?vec3(0.0):uOff);
    #if VAR==5
      if(j==2)a=p*3.0+uOff;else if(j==3)a=p*2.2+uOff+4.0;else if(j==4)a=vec3(p.x*7.0,p.y*3.0,p.z*7.0);else if(j>4)a=p*5.0+(j==5?uOff:vec3(j==6?7.0:13.0));
    #elif VAR==1
      if(j==2)a=p*2.6+uOff;else if(j==3)a=p*6.0;else if(j==4)a=p*1.4+uOff+5.0;
    #elif VAR==4
      if(j==2)a=p*2.0+t;else if(j==3)a=p*2.0+7.0-t;else if(j==4){qv=p*4.2+uOff+0.5*vec3(ra.z,ra.w,0.0);a=qv+vec3(0.0,t,0.0);}else if(j==5)a=qv*2.3-vec3(t,0.0,0.0);else if(j==6)a=p*3.3+uOff+3.0;
    #else
      if(j==2)a=p*4.0;else if(j==3)a=p*2.7+uOff+8.0;
    #endif
    float x=snoise(a);if(j==0)ra.x=x;else if(j==1)ra.y=x;else if(j==2)ra.z=x;else if(j==3)ra.w=x;else if(j==4)rb.x=x;else if(j==5)rb.y=x;else if(j==6)rb.z=x;else rb.w=x;
  }
  #if VAR==5
    float g=0.0,g2=0.0;for(int k=uMxCero;k<2;k++){float y=glas(k==0?p:p+Lt/lt*0.02);if(k==0)g=y;else g2=y;}float miga=ra.x*mxDetalle(p,26.0);float banda=smoothstep(0.62,0.95,qx)*smoothstep(0.20,0.05,abs(p.y+0.02));
    vec3 masa=mix(uP[0],uP[1],0.5+0.35*ra.z+0.15*miga);masa=mix(masa,uP[2],banda*0.85);masa*=0.92+0.10*miga;vec3 gl=mix(uP[3],uP[4],0.35+0.45*ra.w*0.5+0.12*rb.x);
    vec3 c=mix(masa,gl,g);float bor=g*(1.0-g)*4.0;c*=1.0-0.30*bor;float lam=clamp(ndl+(g-g2)*0.55*lt,0.0,1.0);r=c*(sol*lam*som*0.80+uLightColor*reb*c+uCielo*0.030+0.014)*ao;
    vec3 nb=normalize(n+0.05*rb.yzw);float sp=max(dot(nb,H),0.0);r+=g*sol*(pow(max(sp,0.0),130.0)*0.95+pow(max(sp,0.0),16.0)*0.13)*dia;r+=c*uLightColor*pow(max(1.0-mu,0.0),3.0)*0.20*smoothstep(-0.4,0.3,ndl)*som;ti=1.0-g*0.6;
  #else
    float h=0.0,hl=0.0;for(int k=uMxCero;k<2;k++){float y=altura(k==0?p:p+Lt/lt*0.016,k==0?OCT:OCT-1);if(k==0)h=y;else hl=y;}float det=ra.x*mxDetalle(p,17.0);
    float ti0=smoothstep(-0.006,0.006,h);ti=ti0;float frio=dentro*0.30+0.06*det;vec3 mar=mix(uP[0],uP[1],smoothstep(-0.34,0.0,h));vec3 c;float em=0.0;vec3 emc=vec3(0.0);float brillo=1.0;
    vec3 tie=mix(uP[2],uP[3],smoothstep(0.004,0.045,h+0.012*det));
    #if VAR==1
      float du=sin(dot(p,vec3(23.0,9.0,31.0))+6.0*ra.z+2.2*ra.w)*mxDetalle(p,42.0);tie=mix(tie,uP[4],smoothstep(0.10,0.52,h+0.05*det));tie*=0.93+0.10*du;tie=mix(tie,uP[5],smoothstep(0.42,0.75,h+0.08*det));tie=mix(tie,uP[6],smoothstep(0.35,0.75,rb.x)*0.5);
      h+=0.010*du;
    #elif VAR==2
      vec3 vo=voronoi(p*5.5+uOff+0.25*ra.z);float gr=mxLinea((vo.y-vo.x),0.035);mar=mix(mar,uP[2],0.35+0.35*vo.z);mar=mix(mar,uP[0]*0.75,gr*(1.0-ti0));emc=uLuzV*gr*(1.0-ti0);em=0.42;brillo=0.55;tie=mix(tie,uP[4],smoothstep(0.12,0.42,h+0.06*det));tie=mix(tie,uP[5],smoothstep(0.35,0.62,h+0.10*det)*0.8);tie=mix(tie,uP[6],smoothstep(0.58,0.72,h));
    #elif VAR==4
      float cos1=1.0-abs(rb.x),cos2=1.0-abs(rb.y);float cal=clamp(pow(max(cos1,0.0),3.0)*0.75+pow(max(cos2,0.0),5.0)*0.45,0.0,1.0);
      mar=uP[2]*0.5*(1.0-cal);float hon=smoothstep(0.05,-0.12,h);emc=mix(uP[0]*0.55,uP[1],cal*cal)*(0.10+2.1*cal*cal)*(1.0-ti0)*(0.65+0.35*hon);em=1.0;tie=mix(tie,uP[4],smoothstep(0.06,0.40,h+0.10*det));tie=mix(tie,uP[5],smoothstep(0.35,0.60,h+0.12*det));tie=mix(tie,uP[6],smoothstep(0.62,0.80,h)*0.6);
      float gt=mxLinea(rb.z*0.5+0.06*det,0.012)*smoothstep(0.30,0.02,h)*ti0;emc+=mix(uP[0],uP[1],0.4)*gt*1.5;emc+=uP[0]*exp(-max(h,0.0)*26.0)*ti0*0.55;brillo=0.12;
    #else
      tie=mix(tie,uP[4],smoothstep(0.06,0.34,h+0.12*det+0.10*ra.z));tie=mix(tie,uP[5],smoothstep(0.32,0.52,h+0.08*det));tie=mix(tie,uP[6],smoothstep(0.52,0.62,h+0.10*det+frio));
      #if VAR==3
        vec3 vo=voronoi(p*13.0+uOff);float br=smoothstep(0.34,0.05,vo.x)*step(0.45,vo.z)*smoothstep(-0.1,0.5,ra.w);emc=uLuzV*br*ti0*(0.75+0.25*sin(uTime*0.8+vo.z*40.0));emc+=uP[1]*smoothstep(-0.05,0.0,h)*(1.0-ti0)*0.55;em=0.9;
      #endif
    #endif
    c=mix(mar,tie,ti0);float pen=(h-hl)*lt*mix(0.0,2.6,ti0);float lam=clamp(ndl+pen,0.0,1.0);
    float nub=0.0;
    #if NIVEL<2
      nub=nubes(p+Lt/lt*0.03);
    #endif
    float sn=1.0-0.55*nub;r=c*(sol*lam*som*0.82*sn+uLightColor*reb*mix(vec3(1.0),uP[3],0.5)*sn+uCielo*0.032+0.010)*ao;
    r+=emc*em*(VAR==4?1.0:mix(1.0,0.10,dia));
    float sp=max(dot(n,H),0.0);r+=(1.0-ti0)*sol*brillo*(pow(max(sp,0.0),190.0)*1.5+pow(max(sp,0.0),22.0)*0.13)*dia*sn;r+=(1.0-ti0)*uCielo*uLightColor*pow(max(1.0-mu,0.0),4.0)*0.35*brillo*dia;
  #endif
  if(uCiv>0.5)r+=uCivColor*civLights(p*1.25,min(uCiv,3.4),uOff)*ti*(1.0-dia)*0.9*smoothstep(0.30-0.13*uCiv,0.75-0.13*uCiv,ra.y);
  gl_FragColor=vec4(max(r,0.0),1.0);
  #include <colorspace_fragment>
}`;
const NUBE = /* glsl */`
float nubes(vec3 p){vec3 u=normalize(vec3(p.x,0.0,p.z));vec3 q=u;float w=0.0,d=0.0;
  for(int i=uMxCero;i<(NIVEL<2?5:4);i++){float r=snoise(i==0?u*1.7+3.0:i==1?q*1.7+uOff.yzx:i==2?q*vec3(2.6,2.6,2.6)+uOff.zxy+0.7*w:i==3?q*5.6+w*1.3:q*12.0+w);if(i==0)q=vuelta(p,uTime*0.045+0.35*r);else if(i==1)w=r;else d+=r*(i==2?0.60:i==3?0.30:0.14);}
  return smoothstep(CUBRE,CUBRE+0.50,d+0.12*w);}`;
const N_VERT = /* glsl */`
uniform vec3 uLightDir;varying vec3 vObj;varying vec3 vCo;varying vec3 vLo;
void main(){vObj=position;mat4 inv=inverse(modelMatrix);vCo=(inv*vec4(cameraPosition,1.0)).xyz;vLo=(inv*vec4(uLightDir,0.0)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`;
const N_FRAG = /* glsl */`
uniform vec3 uLightColor;uniform vec3 uNubeC;uniform vec3 uCalido;uniform vec3 uCielo;uniform vec3 uOff;uniform float uTime;varying vec3 vObj;varying vec3 vCo;varying vec3 vLo;
#RUIDO
#TORO
#NUBE
void main(){
  vec3 n=nToro(vObj);vec3 p=vObj-n*0.02;vec3 L=normalize(vLo);float ndl=dot(n,L);float a=0.0,a2=0.0;for(int k=uMxCero;k<2;k++){if(k==1&&a<0.004)break;float y=nubes(k==0?p:p+(L-n*ndl)*0.035);if(k==0)a=y;else a2=y;}if(a<0.004)discard;float som=sombraT(p+n*0.03,L);
  float dentro=smoothstep(0.15,-0.95,(length(p.xz)-RM)/RN);float lz=clamp(ndl*0.8+0.2,0.0,1.0)*smoothstep(-0.18,0.10,ndl)*som*(1.0-0.45*a2);
  vec3 c=uNubeC*(uLightColor*mix(vec3(1.0),uCalido*1.25,smoothstep(0.42,0.03,ndl)*0.8)*(lz*0.86+dentro*0.10*max(dot(nToro(vec3(-p.x,p.y,-p.z)),L),0.0))+uCielo*0.030+0.010);
  float mu=abs(dot(n,normalize(vCo-vObj)));gl_FragColor=vec4(c,a*0.88*smoothstep(0.0,0.20,mu));
  #include <colorspace_fragment>
}`;
// Atmósfera: se marcha por la rosquilla sumando aire hasta tocar suelo o salir
const A_FRAG = /* glsl */`
uniform vec3 uLightColor;uniform vec3 uCielo;uniform vec3 uCalido;uniform float uFuerza;uniform float uNoche;varying vec3 vObj;varying vec3 vCo;varying vec3 vLo;
#TORO
void main(){
  vec3 rd=normalize(vObj-vCo),L=normalize(vLo);float adentro=step(sdToro(vCo),0.155);vec3 p=mix(vObj,vCo,adentro);p+=rd*0.030*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));vec3 s=vec3(0.0);float ct=dot(rd,L); // arranque salteado: sin escalones
  float fase=0.70+0.35*ct*ct+1.3*pow(max(ct,0.0),9.0);
  for(int i=uMxCero;i<PASOS;i++){float d=sdToro(p);if(d<0.004||d>0.165)break;float dt=max(0.022,d*0.55);vec3 q=p+rd*dt*0.5;float e=exp(-max(sdToro(q),0.0)/0.034);vec3 n=nToro(q);float m=dot(n,L);
    s+=e*dt*(mix(uCalido*0.75,uCielo,smoothstep(-0.12,0.17,m))*uLightColor*smoothstep(-0.20,0.26,m)*fase+uCielo*uNoche);p+=rd*dt;}
  vec3 c=1.0-exp(-s*uFuerza*7.5);gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`;
// Haz de luz que atraviesa el agujero
const H_VERT = /* glsl */`
varying vec2 vC;void main(){vec3 c=modelMatrix[3].xyz;float R=length(modelMatrix[0].xyz);vec3 A=normalize(mat3(modelMatrix)*vec3(0.0,1.0,0.0));vec3 la=cross(A,cameraPosition-c);la/=max(length(la),1e-4);vC=position.xy;gl_Position=projectionMatrix*viewMatrix*vec4(c+(A*position.y*1.55+la*position.x*0.30)*R,1.0);}`;
const H_FRAG = /* glsl */`
uniform vec3 uLuzV;uniform float uTime;uniform float uHaz;varying vec2 vC;
#RUIDO
void main(){float y=abs(vC.y),x=vC.x;float an=0.16+0.55*y;float a=exp(-x*x/(an*an))*pow(max(1.0-y,0.0),1.6);float n=0.62+0.38*snoise(vec3(x*5.0,vC.y*1.6-uTime*0.12,uTime*0.05));float nu=exp(-x*x/(an*an*0.05))*pow(max(1.0-y,0.0),2.2);
  gl_FragColor=vec4((uLuzV*a*n*0.42+mix(uLuzV,vec3(1.0),0.6)*nu*0.55)*uHaz*smoothstep(1.0,0.75,abs(x)),1.0);
  #include <colorspace_fragment>
}`;
// Lo que pasa por el agujero: lunitas (malla) y tráfico (puntos)
const LAZO = /* glsl */`
uniform float uTime;vec3 lazo(vec4 k){float a=k.w*6.2831853+uTime*k.z;vec3 e=vec3(cos(k.x),0.0,sin(k.x));return e*(0.86+k.y*cos(a))+vec3(0.0,1.0,0.0)*k.y*sin(a);}`;
const L_VERT = /* glsl */`
attribute vec4 aK;attribute vec2 aT;varying vec3 vN;varying vec3 vP;varying float vS;varying vec3 vC;
#LAZO
void main(){vec3 c=lazo(aK);float d=1.0+0.16*sin(position.x*3.0+aT.y*9.0)*sin(position.y*4.0+aT.y*5.0)+0.08*sin(position.z*9.0);vP=position*2.0+aT.y*30.0;vS=aT.y;vN=normalize(mat3(modelMatrix)*position);vC=c;gl_Position=projectionMatrix*modelViewMatrix*vec4(c+position*d*aT.x,1.0);}`;
const L_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uRoca;uniform vec3 uLo;varying vec3 vN;varying vec3 vP;varying float vS;varying vec3 vC;
#RUIDO
#TORO
void main(){float h=0.0;for(int i=uMxCero;i<2;i++)h+=snoise(i==0?vP:vP*2.7)*(i==0?0.6:0.4);float s=sombraT(vC,normalize(uLo));vec3 c=uRoca*(0.75+0.35*h);float l=max(dot(normalize(vN+0.22*h),normalize(uLightDir)),0.0);gl_FragColor=vec4(c*(uLightColor*l*s*0.85+0.025),1.0);
  #include <colorspace_fragment>
}`;
const T_VERT = /* glsl */`
attribute vec4 aK;attribute vec2 aT;uniform float uPx;varying float vT;varying float vA;
#LAZO
void main(){vec3 p;vA=1.0;if(aT.y<1.5)p=lazo(aK);else{float k=fract(aK.w+uTime*aK.z);k=abs(k*2.0-1.0);p=mix(vec3(aK.x,aK.y,position.x),vec3(0.0,position.y,0.0),k*0.93);vA=0.9;}vT=aT.y;vec4 mv=modelViewMatrix*vec4(p,1.0);gl_PointSize=clamp(aT.x*uPx*projectionMatrix[1][1]/-mv.z,1.3,22.0);gl_Position=projectionMatrix*mv;}`;
const T_FRAG = /* glsl */`
uniform vec3 uCivColor;uniform vec3 uLuzV;varying float vT;varying float vA;
void main(){float d=length(gl_PointCoord-0.5);if(d>0.5)discard;float a=smoothstep(0.16,0.06,d)*1.7+pow(max(1.0-d*2.0,0.0),2.6)*0.6;gl_FragColor=vec4(mix(uCivColor,uLuzV,vT<0.5?0.0:vT<1.5?0.8:0.2)*a*vA,1.0);
  #include <colorspace_fragment>
}`;
const M_VERT = /* glsl */`
attribute vec3 aCol;varying vec3 vN;varying vec3 vP;varying vec3 vC;varying vec3 vCol;varying vec3 vQ;
void main(){mat4 m=instanceMatrix;vec4 q=m*vec4(position,1.0);vQ=q.xyz;mat3 I=mat3(m);vec3 n=normal/vec3(dot(I[0],I[0]),dot(I[1],I[1]),dot(I[2],I[2]));vN=normalize(mat3(modelMatrix)*(I*n));vP=position;vCol=aCol;vec4 w=modelMatrix*q;vC=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const M_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uLo;uniform vec3 uCivColor;varying vec3 vN;varying vec3 vP;varying vec3 vC;varying vec3 vCol;varying vec3 vQ;
#TORO
void main(){vec3 N=normalize(vN),L=normalize(uLightDir),V=normalize(cameraPosition-vC);float s=sombraT(vQ+0.03*(sdToro(vQ)<0.05?nToro(vQ):vec3(0.0)),normalize(uLo));float l=max(dot(N,L),0.0);float sp=pow(max(dot(N,normalize(L+V)),0.0),40.0);
  vec3 r=vCol*(uLightColor*l*s*0.80+0.045)+uLightColor*sp*0.5*s;
  #ifdef LUCES
    float f=step(0.80,fract(vP.y*LUCES+0.4))*step(0.35,fract(atan(vP.z,vP.x)*1.9099));r+=uCivColor*f*mix(1.5,0.6,s*l);
  #endif
  gl_FragColor=vec4(r,1.0);
  #include <colorspace_fragment>
}`;

export default {
  id: 'toroidal',
  nombre: 'Mundo toroidal',
  familia: 'cosmico',
  zonas: ['interior', 'habitable', 'exterior'],
  peso: 7,
  descripcionCorta: 'Un planeta con agujero: se puede dar la vuelta al mundo de dos maneras.',
  epitetos: ['del Agujero', 'el Anillado', 'de las Dos Vueltas', 'el Toro', 'de la Rosca', 'el Hueco por Dentro', 'del Horizonte Doble', 'el Redondo a su Manera'],
  radioKm: [3000, 9800],
  lunas: [0, 3],
  lunaPesos: { rocosa: 5, helada: 3, oceano: 2, exotica: 2 },
  civilizacion: [18, 12, 22, 24, 14, 10],
  zonasGravedad: ['corredor', 'ligera', 'invertida', 'remolino'],

  spec(rng, base) {
    const V = rng.weighted(VARS.map(v => [v, v.peso])), pal = rng.pick(V.pals), id = V.id, dona = id === 'rosquilla';
    const desc = [
      'En la cara de dentro, si miras hacia arriba, ves los tejados de enfrente.',
      'Hay dos vueltas al mundo: la larga, que lleva años, y la corta, que se hace antes de cenar.',
      'Los geógrafos lo llaman toro. Los marineros, rosca. El planeta no contesta a ninguna de las dos.',
      'En {lugar} amanece dos veces: una por el horizonte y otra por el agujero.',
      'Las nubes entran por arriba, salen por abajo y llegan al otro lado un poco despeinadas.',
      'El centro del planeta es un sitio al que se puede ir. No hay nada, pero las vistas son estupendas.',
      'La gravedad hace lo que puede, que en {lugar} es bastante original.',
    ];
    if (dona) desc.push('La comisión lleva once años reunida para decidir si es un planeta o un desayuno.', 'Es una rosquilla. Se ha comprobado tres veces, y dos de las muestras se perdieron en circunstancias dulces.');
    if (id === 'volcanico') desc.push('La lava da la vuelta por dentro y vuelve a salir por donde empezó, como quien ha olvidado las llaves.');
    if (id === 'helado') desc.push('El agujero canta cuando pasa el viento frío. Es una nota larga, un poco triste y muy bonita.');
    return {
      meta: {
        temperatura: Math.round({ templado: rng.range(8, 24), desertico: rng.range(34, 58), helado: rng.range(-70, -20), violeta: rng.range(10, 38), volcanico: rng.range(180, 620), rosquilla: rng.range(18, 40) }[id]), gravedad: +rng.range(0.35, 1.2).toFixed(2), duracionDia: +rng.range(3.5, 9).toFixed(1), habitabilidad: { templado: rng.int(72, 96), desertico: rng.int(25, 50), helado: rng.int(14, 40), violeta: rng.int(45, 82), volcanico: rng.int(1, 12), rosquilla: rng.int(50, 90) }[id],
        radioKm: Math.round(rng.range(3000, 9800)), atmosfera: { templado: 'respirable, con corriente de aire permanente', desertico: 'seca y dorada', helado: 'limpia y cortante', violeta: 'densa, con aroma a uva', volcanico: 'humo tibio y ceniza fina', rosquilla: 'azucarada, no apta para ayunos' }[id],
        descripcion: desc,
        lugares: ['el Ecuador de Dentro', 'la Orilla del Agujero', 'los Balcones de Enfrente', 'el Paso del Medio', 'la Cara de Abajo', 'el Mirador del Vacío', 'la Vuelta Corta'],
        leyendas: [
          'Dicen que el agujero lo hizo alguien muy grande para poder colgarse el planeta del dedo.',
          'Quien lanza una botella por {lugar} la recibe por detrás a la semana siguiente, contestada.',
          'Hubo dos pueblos enemistados, uno enfrente del otro. Hicieron las paces a voces, por comodidad.',
          'Las lunas pequeñas pasan por el agujero para presumir. Alguna se atascó en su día y le da vergüenza contarlo.',
          'En {lugar} hay una puerta sin pared. Se abre igual y da a otro sitio.',
        ],
        civFrases: [
          'Cruzan el agujero en ascensor. Si se pasa de parada, se llega a las antípodas.',
          'La estación del medio no pertenece a ningún país; allí se firman los tratados y se come muy bien.',
          'Sus relojes tienen dos esferas: una para cada vuelta.',
          'Ponen la ropa a secar de un lado al otro del agujero, y es la bandera más larga conocida.',
          'Sus globos terráqueos son complicados de fabricar y muy cómodos de llevar.',
        ],
        extras: { Variante: V.nombre, 'Diámetro del agujero': `${rng.int(18, 66) * 100} km`, 'Vuelta corta': `${rng.int(3, 28)} días a pie`, 'Tráfico por el agujero': rng.pick(['fluido', 'moderado', 'una luna, a ratos', 'prohibido los martes']) },
        superficie: {
          caminable: true, plataforma: null, suelo: { templado: 'hierba', desertico: 'arena', helado: 'hielo', violeta: 'musgo violeta', volcanico: 'basalto', rosquilla: 'caramelo' }[id], paleta: dona ? [pal.p[0], pal.p[1], pal.p[3], pal.p[4]] : [pal.p[2], pal.p[3], pal.p[4], pal.p[5], pal.p[6]], rugosidad: dona ? 0.2 : 0.5, relieve: dona ? 0.2 : 0.5,
          biomas: dona ? ['llanura glaseada', 'colinas de masa', 'bosque de virutas'] : ['el horizonte que sube', 'costa interior', id === 'volcanico' ? 'mar de lava' : 'valle del agujero'],
          liquido: dona ? { tipo: 'sirope', color: pal.p[3], nivel: 0.12 } : { tipo: id === 'volcanico' ? 'lava' : id === 'helado' ? 'hielo' : 'agua', color: pal.p[1], nivel: id === 'desertico' ? 0.08 : 0.35 },
          cielo: { dia: pal.a, horizonte: pal.w, noche: 0x0c0a1c, estrellasDeDia: false }, niebla: { color: pal.nu, densidad: 0.25 }, luzAmbiente: base.hsl(rng.range(0.6, 0.8), 0.3, 0.35),
          emisivo: id === 'volcanico' ? { color: pal.p[0], intensidad: 0.9 } : id === 'violeta' ? { color: pal.l, intensidad: 0.5 } : null,
          flora: { templado: ['arboles', 'hierba'], desertico: ['cactus'], helado: ['cristales de escarcha'], violeta: ['helechos violetas', 'hongos luminosos'], volcanico: [], rosquilla: ['arboles de caramelo'] }[id], rocas: ['arcos de roca', id === 'volcanico' ? 'columnas de basalto' : 'agujas de roca'],
          particulas: [{ templado: 'polen', desertico: 'arena', helado: 'nieve', violeta: 'esporas', volcanico: 'ceniza', rosquilla: 'azúcar' }[id]], clima: ['nubes que cruzan el agujero'], sonido: ['viento largo'], fauna: id === 'volcanico' ? ['ninguna'] : ['aves voladoras'], vida: id === 'volcanico' ? 0 : 0.45,
        },
      },
      visual: {
        k: V.v, pal, mar: rng.range(...V.mar), rel: V.rel * rng.range(0.85, 1.2), frec: V.frec * rng.range(0.85, 1.2), off: [rng.range(-30, 30), rng.range(-30, 30), rng.range(-30, 30)], haz: rng.chance(V.haz) ? rng.range(0.7, 1.1) : 0, cubre: V.v === 1 ? 0.38 : V.v === 4 ? 0.20 : rng.range(-0.04, 0.14), lunitas: rng.int(1, 3), inclinacion: rng.range(0.62, 0.95),
        atmo: null, extent: 1.32, radioGravedad: 1.27, rings: false, spin: rng.range(0.05, 0.09), tilt: rng.range(-0.32, 0.32), civColor: id === 'violeta' ? 0xa0ffe8 : rng.pick([0xffd090, 0xffe0a8, 0xffc070]), sombras: false,
      },
    };
  },

  *build(v, ctx) { // los yield reparten la construcción en trozos cortos (generatePlanetPorPasos)
    const { THREE, track, rng, detail } = ctx, C = (h) => new THREE.Color(h), N = { alta: 0, media: 1, baja: 2 }[detail.nivel], root = new THREE.Group(), fixed = new THREE.Group(), mult = [1, 0.6, 0.35][N], P = v.pal;
    if (ctx.tilt) ctx.tilt.rotation.x = v.inclinacion;
    const inc = (s) => s.replace('#RUIDO', ctx.NOISE_GLSL).replace('#CIUDAD', ctx.CITY_GLSL).replace('#UTIL', ctx.UTIL_GLSL).replace('#TORO', ctx.CERO_GLSL + TORO).replace('#ALTURA', ALTURA).replace('#NUBE', NUBE).replace('#LAZO', LAZO);
    const U = {
      uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uP: { value: P.p.map(C) }, uCielo: { value: C(P.a) }, uCalido: { value: C(P.w) }, uNubeC: { value: C(P.nu) }, uLuzV: { value: C(P.l) }, uCivColor: { value: C(v.civColor) }, uCiv: { value: v.civ },
      uOff: { value: new THREE.Vector3(...v.off) }, uFrec: { value: v.frec }, uMar: { value: v.mar }, uRel: { value: v.rel }, uFuerza: { value: v.k === 5 ? 0.28 : v.k === 4 ? 0.55 : 0.72 }, uNoche: { value: v.k === 4 ? 0.16 : v.k === 3 ? 0.08 : 0.025 }, uHaz: { value: v.haz }, uLo: { value: new THREE.Vector3(1, 0, 0) }, uRoca: { value: C(P.p[5]).lerp(C(0xb0a8b8), 0.5) }, uPx: { value: 400 },
    };
    const D = { VAR: v.k, NIVEL: N, OCT: [6, 5, 4][N], SOMBRA: [14, 10, 7][N], CUBRE: v.cubre.toFixed(3) }, toro = function* (r, a, b) { yield 'toro'; const g = track(new THREE.TorusGeometry(RM, r, b, a)); yield 'toro'; return g.rotateX(Math.PI / 2); };
    const mesh = new THREE.Mesh(yield* toro(RN, [260, 180, 100][N], [110, 76, 44][N]), track(new THREE.ShaderMaterial({ vertexShader: inc(S_VERT), fragmentShader: inc(S_FRAG), defines: D, uniforms: U }))); mesh.name = 'superficie'; root.add(mesh);
    if (v.k !== 5) { const nu = new THREE.Mesh(yield* toro(RN + 0.02 + v.rel * 0.45, [160, 110, 64][N], [64, 44, 28][N]), track(new THREE.ShaderMaterial({ vertexShader: N_VERT, fragmentShader: inc(N_FRAG), defines: D, uniforms: U, transparent: true, depthWrite: false }))); nu.name = 'nubes'; nu.renderOrder = 2; root.add(nu); }
    const at = new THREE.Mesh(yield* toro(RN + 0.15, 96, 40), track(new THREE.ShaderMaterial({ vertexShader: N_VERT, fragmentShader: inc(A_FRAG), defines: { ...D, PASOS: [22, 16, 10][N] }, uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))); at.name = 'atmosfera'; at.renderOrder = 3; fixed.add(at);
    if (v.haz) { const h = new THREE.Mesh(track(new THREE.PlaneGeometry(2, 2, 1, 1)), track(new THREE.ShaderMaterial({ vertexShader: H_VERT, fragmentShader: inc(H_FRAG), uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }))); h.name = 'haz'; h.renderOrder = 1; h.frustumCulled = false; fixed.add(h); }

    // lunitas que pasan por el agujero
    { const n = v.lunitas, g0 = new THREE.SphereGeometry(1, N ? 14 : 22, N ? 10 : 16), g = track(new THREE.InstancedBufferGeometry()); g.setIndex(g0.index); g.setAttribute('position', g0.attributes.position); const K = [], T = []; for (let i = 0; i < n; i++) { K.push(rng() * 6.283, rng.range(0.56, 0.64), rng.range(0.16, 0.30) * rng.sign(), rng()); T.push(rng.range(0.022, 0.052), rng()); }
      g.setAttribute('aK', new THREE.InstancedBufferAttribute(new Float32Array(K), 4)); g.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(T), 2)); g.instanceCount = n; const m = new THREE.Mesh(g, track(new THREE.ShaderMaterial({ vertexShader: inc(L_VERT), fragmentShader: inc(L_FRAG), defines: D, uniforms: U }))); m.name = 'lunitas'; m.frustumCulled = false; fixed.add(m); }

    // piezas sólidas: virutas de la rosquilla, estación del centro y ascensores
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(), p = new THREE.Vector3();
    const solido = (g, L, nombre, defs) => { if (!L.length) return; track(g); const im = track(new THREE.InstancedMesh(g, track(new THREE.ShaderMaterial({ vertexShader: M_VERT, fragmentShader: inc(M_FRAG), defines: { ...D, ...defs }, uniforms: U })), L.length)), c = new Float32Array(L.length * 3); L.forEach(([m, col], i) => { im.setMatrixAt(i, m); c.set([col.r, col.g, col.b], i * 3); }); g.setAttribute('aCol', new THREE.InstancedBufferAttribute(c, 3)); im.name = nombre; im.frustumCulled = false; root.add(im); };
    if (v.k === 5) {
      const L = [], col = [0xff5a8a, 0x5ad0ff, 0xffe05a, 0x7ae87a, 0xffffff, 0xb07aff, 0xff9a4a].map(C); for (let i = 0; i < Math.round(420 * mult); i++) { const f = rng() * 6.283, t = rng.range(0.32, 2.82), n = new THREE.Vector3(Math.cos(f) * Math.cos(t), Math.sin(t), Math.sin(f) * Math.cos(t)); p.set(Math.cos(f) * RM, 0, Math.sin(f) * RM).addScaledVector(n, RN + 0.020); if (p.y < 0.13) continue; const d = new THREE.Vector3(...rng.dir()); d.addScaledVector(n, -d.dot(n)).normalize(); Q.setFromUnitVectors(Y, d); const e = rng.range(0.85, 1.2); L.push([new THREE.Matrix4().compose(p, Q, S.set(e, e, e)), rng.pick(col)]); }
      solido(new THREE.CapsuleGeometry(0.0095, 0.034, N ? 2 : 4, N ? 6 : 8), L, 'virutas', {});
    }
    const pts = { p: [], k: [], t: [] };
    if (v.civ >= 2) {
      const nR = [0, 0, 3, 5, 6, 8][v.civ], f0 = rng() * 6.283, cab = [], metal = C(v.k === 5 ? 0xfff0f8 : 0xc8c4d8), ri = RM - RN - 0.004;
      for (let i = 0; i < nR; i++) { const f = f0 + i / nR * 6.283, a = new THREE.Vector3(Math.cos(f) * ri, 0, Math.sin(f) * ri); if (v.civ >= 3) { const l = ri - 0.03; Q.setFromUnitVectors(Y, a.clone().normalize()); cab.push([new THREE.Matrix4().compose(a.clone().multiplyScalar(0.5 + 0.015 / ri), Q, S.set(0.0042, l, 0.0042)), metal]); for (let j = 0; j < 3; j++) { pts.p.push(a.z, 0, 0); pts.k.push(a.x, 0, rng.range(0.02, 0.05), rng()); pts.t.push(0.012, 2); } }
        else { const g = f + Math.PI * rng.range(0.55, 0.8), b = new THREE.Vector3(Math.cos(g) * ri, 0, Math.sin(g) * ri), d = b.clone().sub(a); Q.setFromUnitVectors(Y, d.clone().normalize()); cab.push([new THREE.Matrix4().compose(a.clone().addScaledVector(d, 0.5), Q, S.set(0.0036, d.length(), 0.0036)), metal]); } }
      solido(new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), cab, 'ascensores', { LUCES: '26.0' });
      if (v.civ >= 3) { const e = [0, 0, 0, 0.05, 0.07, 0.09][v.civ], perf = [[0, -1.5], [0.10, -1.3], [0.13, -0.7], [0.42, -0.55], [0.5, -0.42], [0.46, -0.28], [0.30, -0.2], [0.62, -0.12], [1.0, -0.06], [1.0, 0.06], [0.62, 0.12], [0.34, 0.2], [0.42, 0.42], [0.36, 0.62], [0.13, 0.75], [0.07, 1.5], [0, 1.7]].map(([x, y]) => new THREE.Vector2(x, y)); solido(new THREE.LatheGeometry(perf, N ? 14 : 24), [[new THREE.Matrix4().makeScale(e, e, e), metal]], 'estacion', { LUCES: '9.0' }); }
      for (let i = 0, n = Math.round([0, 0, 26, 90, 160, 260][v.civ] * mult); i < n; i++) { pts.p.push(0, 0, 0); pts.k.push(rng() * 6.283, rng.range(0.43, 0.60), rng.range(0.10, 0.28) * rng.sign(), rng()); pts.t.push(rng.range(0.008, 0.013), rng.chance(0.3) ? 1 : 0); }
    }
    if (pts.k.length) {
      const g = track(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts.p), 3)); g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(pts.k), 4)); g.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(pts.t), 2));
      const tam = new THREE.Vector2(), m = new THREE.Points(g, track(new THREE.ShaderMaterial({ vertexShader: inc(T_VERT), fragmentShader: T_FRAG, uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))); m.onBeforeRender = (r) => { const rt = r.getRenderTarget(); U.uPx.value = (rt ? rt.height : r.getDrawingBufferSize(tam).y) * 0.5 * ctx.group.scale.x; }; m.name = 'trafico'; m.frustumCulled = false; m.renderOrder = 4; root.add(m);
    }
    const q = new THREE.Quaternion(), update = () => { U.uLo.value.copy(ctx.uLightDir.value).normalize().applyQuaternion(root.getWorldQuaternion(q).invert()); }; update();
    return { root, mesh, fixed, update };
  },
};

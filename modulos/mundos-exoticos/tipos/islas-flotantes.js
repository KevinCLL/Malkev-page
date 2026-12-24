// Islas flotantes · vida
// Un mar de nubes sin fondo y, encima, un archipiélago que nadie sujeta: rocas en cono invertido con prado, árboles, lago
// y cascadas que se deshacen antes de llegar abajo. Las islas se mecen, dan sombra a las nubes y se unen con arcoíris; si
// hay vecinos, también con puentes colgantes, molinos, farolillos que suben y barcos de vela que van por el aire.

const VARS = [
  {
    id: 'esmeralda', v: 0, nombre: 'Esmeralda', peso: 26, arbol: 'copa',
    pals: [
      { n: 0xf4f6ff, so: 0x7c86c8, fo: 0x4c5ab0, oc: 0xffa27a, h1: 0x4e8f3a, h2: 0x9cc453, r1: 0x6e5a4e, r2: 0xb09a84, ag: 0x3fc0c8, a: [0x2f7a3c, 0x5fa83e, 0x8cc04a], ci: 0x8fb8ff },
      { n: 0xf2f0ff, so: 0x8a78c8, fo: 0x5a48a8, oc: 0xff8fa0, h1: 0x2f8a5c, h2: 0x86d08a, r1: 0x4e4a64, r2: 0x948cb0, ag: 0x4ad0e0, a: [0x1f7a5a, 0x3fa878, 0xa0d870], ci: 0xa89aff },
    ],
  },
  {
    id: 'cerezo', v: 1, nombre: 'Cerezo en flor', peso: 24, arbol: 'copa',
    pals: [
      { n: 0xffeef2, so: 0xb487c0, fo: 0x7a4c9c, oc: 0xff9a86, h1: 0x6a9a4e, h2: 0xb6cf72, r1: 0x5c4a58, r2: 0xa08a98, ag: 0x7ac8e0, a: [0xff9ec4, 0xffc4da, 0xf87ab0], ci: 0xffb4d8 },
      { n: 0xf6f0ff, so: 0x9a86cc, fo: 0x5c4c9c, oc: 0xffb08a, h1: 0x5c9468, h2: 0xa8d49a, r1: 0x524c60, r2: 0x968ea8, ag: 0x86d0f0, a: [0xffffff, 0xffd4e8, 0xffa8d0], ci: 0xd8b8ff },
    ],
  },
  {
    id: 'cristal', v: 2, nombre: 'Islas de cristal', peso: 18, arbol: 'cristal',
    pals: [
      { n: 0xc8b4ff, so: 0x4c3a94, fo: 0x8a4cff, oc: 0xff7ad0, h1: 0x2c5c74, h2: 0x4aa8a0, r1: 0x2a2244, r2: 0x5c4c8c, ag: 0x8af0ff, a: [0xb07aff, 0x7ae8ff, 0xff8ae0], ci: 0x9a7aff },
      { n: 0xa8d4f4, so: 0x2c4c8c, fo: 0x2ad0d8, oc: 0xffa0c0, h1: 0x2a4c6c, h2: 0x5c8cc0, r1: 0x1e2a44, r2: 0x4c648c, ag: 0xb0fff0, a: [0x6affd8, 0x8ac0ff, 0xd8a0ff], ci: 0x6ac8ff },
    ],
  },
  {
    id: 'ruinas', v: 3, nombre: 'Ruinas flotantes', peso: 18, arbol: 'cipres',
    pals: [
      { n: 0xffeed0, so: 0x9a7494, fo: 0x6a4a80, oc: 0xff9450, h1: 0x7c8a3e, h2: 0xc8b85c, r1: 0x8c7058, r2: 0xd8c09a, ag: 0x4ab8a8, a: [0x3c6a3c, 0x5c8040, 0x8a9a48], ci: 0xffd09a },
      { n: 0xf0f0ea, so: 0x6c84a4, fo: 0x40607c, oc: 0xffa078, h1: 0x5c8260, h2: 0xa8b878, r1: 0x787470, r2: 0xc4c0b4, ag: 0x58b8c8, a: [0x2c5c4c, 0x4c7c58, 0x7c9c5c], ci: 0xb0d0e0 },
    ],
  },
  {
    id: 'otono', v: 4, nombre: 'Otoño', peso: 18, arbol: 'copa',
    pals: [
      { n: 0xfff2e2, so: 0x8c80b4, fo: 0x5c5090, oc: 0xff8c5c, h1: 0x64862f, h2: 0xc8b044, r1: 0x5c4a44, r2: 0xa08874, ag: 0x4aa8c8, a: [0xe8702a, 0xf2b03a, 0xc83c34], ci: 0xffc890 },
      { n: 0xeef2ff, so: 0x7488bc, fo: 0x485c98, oc: 0xffa06a, h1: 0x5a8048, h2: 0xb8b05c, r1: 0x4c4850, r2: 0x928a90, ag: 0x5cb8d8, a: [0xd84a3a, 0xf08a3a, 0xf8cc58], ci: 0xb8ccff },
    ],
  },
];

const NUBES = /* glsl */`
uniform vec3 uOff;uniform float uTime;
vec2 mar(vec3 n,int oct){ // cúmulos: lomos redondos y valles marcados. x = altura, y = la misma sin el detalle fino
  vec3 q=n*1.7+uOff.zxy;float w=snoise(q);vec3 p=n*2.5+uOff+vec3(uTime*0.006,0.0,uTime*0.004)+0.24*vec3(w,snoise(q+5.3),0.0);float s=0.0,g=0.0,a=0.56*(0.50+0.50*smoothstep(-0.45,0.35,w)); // unas zonas llanas y otras de cúmulos
  
  for(int i=0;i<5;i++){if(i>=oct)break;g=s;s+=a*abs(snoise(p));p=p*2.17+vec3(1.7,9.2,4.1);a*=0.47;}
  return vec2(s,g);
}`;
const MAR_VERT = /* glsl */`
#RUIDO
#NUBES
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;varying float vEsc;
void main(){float h=mar(position,2).x;vObj=position;vec3 p=position*(0.976+0.066*h);vWorldN=normalize(mat3(modelMatrix)*position);vEsc=length(modelMatrix[0].xyz);vec4 w=modelMatrix*vec4(p,1.0);vWorldPos=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const MAR_FRAG = /* glsl */`
uniform vec3 uNube;uniform vec3 uSombra;uniform vec3 uFondo;uniform vec3 uOcaso;uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uLo;uniform vec4 uSom[NS];uniform float uLumi;
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;varying float vEsc;
#RUIDO
#UTIL
#NUBES
void main(){
  vec3 n=normalize(vObj);vec3 N=normalize(vWorldN);vec3 V=normalize(cameraPosition-vWorldPos);vec3 L=normalize(uLightDir);float mu=max(dot(N,V),0.0);
  vec2 hh=mar(n,OCT);float h=hh.x;float hl=mar(normalize(n+uLo*0.035),OCT-1).x;
  float ra=dot(N,L);float dia=smoothstep(-0.20,0.30,ra);float cu=(hh.y-hl)*sqrt(max(1.0-ra*ra,0.0));float tapa=clamp(-cu*3.4,0.0,1.0);
  float lam=clamp((ra+cu*3.6)*0.62+0.38,0.0,1.0);float lz=clamp(lam*(1.0-0.62*tapa)*(0.50+0.95*h),0.0,1.0);
  float som=0.0;for(int i=0;i<NS;i++){vec4 s=uSom[i];if(s.w>0.0){float d=distance(n,s.xyz);som=max(som,smoothstep(s.w*1.22,s.w*0.55,d));}}
  lz*=1.0-0.60*som;
  vec3 oc=mix(vec3(1.0),uOcaso*1.18,smoothstep(0.52,0.05,ra)*0.85);
  vec3 c=mix(uSombra*0.60,uNube*0.74,smoothstep(0.06,0.86,lz))*oc*uLightColor*dia;
  float hondo=smoothstep(0.34,0.02,h);                                    // luz que sube por los valles entre nubes
  c+=uFondo*(0.030+uLumi*(0.10+0.62*hondo*hondo)*(0.75+0.25*sin(uTime*0.3+h*9.0)))*(1.0-0.80*dia);
  c+=uSombra*0.045*(0.5+h)*(1.0-dia);
  float bor=1.0-mu;c+=uNube*uOcaso*uLightColor*bor*bor*bor*0.34*smoothstep(-0.35,0.25,ra);
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`;
const VELO_FRAG = /* glsl */`
uniform vec3 uNube;uniform vec3 uSombra;uniform vec3 uFondo;uniform vec3 uOcaso;uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uOff;uniform float uTime;uniform float uLumi;
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
#RUIDO
void main(){
  vec3 n=normalize(vObj);vec3 N=normalize(vWorldN);vec3 V=normalize(cameraPosition-vWorldPos);float mu=max(dot(N,V),0.0);float ra=dot(N,normalize(uLightDir));float dia=smoothstep(-0.20,0.30,ra);
  vec3 p=n*vec3(2.1,3.4,2.1)+uOff.yzx+vec3(uTime*0.012,0.0,-uTime*0.008);float w=snoise(p);float a=snoise(p*2.4+w*0.6)*0.55+w*0.55+snoise(p*5.3+w)*0.22;
  float al=smoothstep(0.10,0.85,a)*0.80*smoothstep(0.0,0.16,mu);
  vec3 c=mix(uSombra*0.7,uNube*0.82,smoothstep(0.1,0.9,a))*mix(vec3(1.0),uOcaso*1.15,smoothstep(0.5,0.05,ra)*0.85)*uLightColor*dia+uFondo*0.10*uLumi*(1.0-dia)+uSombra*0.03;
  gl_FragColor=vec4(c,al*mix(0.45,1.0,dia));
  #include <colorspace_fragment>
}`;

const MECE = /* glsl */`
uniform float uTime;float mece(float f){return 0.0065*sin(uTime*0.45+f)+0.0025*sin(uTime*0.83+f*2.3);}`;
const ISLA_VERT = /* glsl */`
attribute float aAgua;attribute vec4 aIsla;attribute vec2 aSem;varying vec3 vP;varying vec3 vNl;varying vec3 vNw;varying vec3 vUp;varying vec3 vW;varying float vAgua;varying vec2 vSem;varying float vEsc;
#MECE
void main(){
  vec4 q=instanceMatrix*vec4(position,1.0);q.xyz+=aIsla.xyz*mece(aIsla.w);vP=position;vNl=normal;vAgua=aAgua;vSem=aSem;vEsc=length(modelMatrix[0].xyz);
  mat3 I=mat3(instanceMatrix);vec3 n=normal/vec3(dot(I[0],I[0]),dot(I[1],I[1]),dot(I[2],I[2]));vNw=normalize(mat3(modelMatrix)*(I*n));vUp=normalize(mat3(modelMatrix)*aIsla.xyz);
  vec4 w=modelMatrix*q;vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;
}`;
const ISLA_FRAG = /* glsl */`
uniform vec3 uH1;uniform vec3 uH2;uniform vec3 uR1;uniform vec3 uR2;uniform vec3 uAgua;uniform vec3 uNube;uniform vec3 uSombra;uniform vec3 uOcaso;uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uCima;uniform float uTime;uniform vec3 uCivColor;uniform float uCiv;
varying vec3 vP;varying vec3 vNl;varying vec3 vNw;varying vec3 vUp;varying vec3 vW;varying float vAgua;varying vec2 vSem;varying float vEsc;
#RUIDO
#UTIL
void main(){
  vec3 L=normalize(uLightDir),V=normalize(cameraPosition-vW),U=normalize(vUp);float s=vSem.x;float agu=clamp(vAgua,0.0,1.0);vec3 q=vP*2.6+s*31.0;float px=mxDetalle(vP,9.0);
  float n1=snoise(q),n2=snoise(q*vec3(3.4,4.6,3.4)+7.0)*px;float ny=normalize(vNl).y;
  float arriba=smoothstep(0.22,0.50,ny+0.16*n1+0.10*n2)*step(-0.16,vP.y);
  vec3 N=mxRelieve(normalize(vNw),vW,(mix(n2*0.07+n1*0.12,n1*0.010,arriba))*vSem.y*vEsc,0.8*(1.0-agu)*mxDetalle(vP,5.0));
  float ra=dot(U,L);float dia=smoothstep(-0.17,0.16,ra);
  float est=sin(vP.y*21.0+n1*2.2+s*9.0);vec3 roca=mix(uR1,uR2,clamp(0.46+0.26*est+0.34*n2,0.0,1.0));roca*=mix(0.62,1.0,smoothstep(-1.15,-0.10,vP.y));
  roca=mix(roca,uH1*0.8,smoothstep(-0.42,-0.06,vP.y+0.16*n1+0.14*n2)*0.75);                          // musgo que cuelga del borde
  vec3 hier=mix(uH1,uH2,smoothstep(0.18,0.82,0.5+0.62*n1+0.10*n2));hier=mix(hier,mix(uR1,uR2,0.6+0.4*n2),smoothstep(0.94,0.76,ny+0.05*n2)*smoothstep(0.10,0.18,vP.y));hier=mix(hier,uCima,smoothstep(0.33,0.38,vP.y+0.035*n2));
  vec3 c=mix(roca,hier,arriba);c=mix(c,uAgua*0.55,agu*arriba);
  float dif=max(dot(N,L),0.0);vec3 oc=mix(vec3(1.0),uOcaso*1.15,smoothstep(0.45,0.03,ra)*0.8);
  float reb=max(-dot(N,U),0.0)*0.55+0.18;                                                            // las nubes devuelven luz por debajo
  vec3 r=c*(uLightColor*oc*dif*smoothstep(-0.22,0.05,ra)*0.86+uNube*uLightColor*oc*reb*0.42*dia+uSombra*0.075+0.012);
  float ag=agu*arriba;if(ag>0.01){vec3 Na=normalize(U+0.05*vec3(snoise(q*6.0+uTime*0.5),snoise(q*6.0-uTime*0.4+9.0),0.0));float sp=pow(max(dot(Na,normalize(L+V)),0.0),90.0);float fr=pow(clamp(1.0-max(dot(Na,V),0.0),0.0,1.0),3.0);r+=ag*(uLightColor*sp*1.7*dia+uNube*uLightColor*fr*0.40*dia+uAgua*0.05);}
  #ifdef BRILLA
    float ve=mxLinea(snoise(vP*2.1+s*13.0),0.035);r+=uAgua*ve*(1.0-arriba)*(0.16+0.95*(1.0-dia))*(0.75+0.25*sin(uTime*0.6+vP.y*5.0));
  #endif
  if(uCiv>1.5&&arriba>0.5){vec3 z=voronoi(vP*vec3(7.0,2.0,7.0)+s*17.0);r+=uCivColor*smoothstep(0.16,0.03,z.x)*step(1.0-0.13*uCiv,z.z)*(1.0-dia)*(1.0-agu)*1.1*px*step(0.05,vSem.y);}
  gl_FragColor=vec4(r,1.0);
  #include <colorspace_fragment>
}`;

// Árboles, casas, molinos, columnas: una pieza por instancia, posada en su isla
const FIG_VERT = /* glsl */`
attribute float aM;attribute vec4 aIsla;attribute vec4 aCol;varying vec3 vN;varying vec3 vUp;varying vec3 vP;varying vec3 vW;varying vec4 vCol;varying float vM;
#MECE
void main(){
  vec3 p=position;
  #ifdef ASPAS
    float g=uTime*0.7+aIsla.w*5.0;float cg=cos(g),sg=sin(g);p.xy=vec2(p.x*cg-p.y*sg,p.x*sg+p.y*cg)+vec2(0.0,1.62);
  #endif
  #ifdef VIENTO
    p.xz+=vec2(sin(uTime*0.9+aIsla.w*3.0+aCol.a*20.0),cos(uTime*0.7+aCol.a*30.0))*0.035*p.y*p.y;
  #endif
  mat3 I=mat3(instanceMatrix);vec4 q=instanceMatrix*vec4(p,1.0);q.xyz+=aIsla.xyz*mece(aIsla.w);
  vec3 n=normal/vec3(dot(I[0],I[0]),dot(I[1],I[1]),dot(I[2],I[2]));vN=normalize(mat3(modelMatrix)*(I*n));vUp=normalize(mat3(modelMatrix)*aIsla.xyz);vP=position;vCol=aCol;vM=aM;
  vec4 w=modelMatrix*q;vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;
}`;
const FIG_FRAG = /* glsl */`
uniform vec3 uMat[3];uniform vec3 uNube;uniform vec3 uSombra;uniform vec3 uOcaso;uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uCivColor;uniform float uTime;
varying vec3 vN;varying vec3 vUp;varying vec3 vP;varying vec3 vW;varying vec4 vCol;varying float vM;
void main(){
  vec3 L=normalize(uLightDir),N=normalize(vN),V=normalize(cameraPosition-vW);float ra=dot(normalize(vUp),L);float dia=smoothstep(-0.17,0.16,ra);
  vec3 c=vM<0.5?vCol.rgb:vM<1.5?uMat[0]:vM<2.5?uMat[1]:uMat[2];
  vec3 oc=mix(vec3(1.0),uOcaso*1.15,smoothstep(0.45,0.03,ra)*0.8);float dl=dot(N,L);
  vec3 r=c*(uLightColor*oc*(max(dl,0.0)*0.72+0.16+0.10*clamp(vP.y,0.0,1.0))*dia+uSombra*0.08+0.012);
  #ifdef CRISTAL
    float fr=1.0-max(dot(N,V),0.0);r+=c*(0.24+0.9*fr*fr+0.5*clamp(vP.y,0.0,1.0))*mix(1.25,0.45,dia)*(0.85+0.15*sin(uTime*0.7+vCol.a*40.0));r+=uLightColor*pow(max(dot(N,normalize(L+V)),0.0),40.0)*0.8*dia;
  #endif
  #ifdef VENTANAS
    if(vM>0.5&&vM<1.5){vec2 q=vec2(abs(vP.x)>abs(vP.z)?vP.z:vP.x,vP.y);vec2 f=abs(fract(q*vec2(2.3,2.6)+vec2(0.5,0.2))-0.5);r+=uCivColor*step(f.x,0.17)*step(f.y,0.22)*step(0.08,vP.y)*vCol.a*mix(2.0,0.25,dia);}
  #endif
  gl_FragColor=vec4(r,1.0);
  #include <colorspace_fragment>
}`;

const CASC_VERT = /* glsl */`
attribute vec3 aP;attribute vec3 aUp;attribute vec3 aOut;attribute vec4 aW;varying vec2 vC;varying float vS;varying float vRa;uniform vec3 uLightDir;
#MECE
void main(){
  float s=position.x;float l=aW.y;vec3 p=aP+aUp*mece(aW.w)+aOut*l*0.16*(1.0-exp(-5.0*s))-aUp*l*s;vec3 t=aOut*l*0.8*exp(-5.0*s)-aUp*l;
  vec4 w=modelMatrix*vec4(p,1.0);float R=length(modelMatrix[0].xyz);vec3 T=normalize(mat3(modelMatrix)*t);vec3 la=normalize(cross(T,cameraPosition-w.xyz));
  w.xyz+=la*position.y*aW.x*R*(1.0+0.5*s+3.4*s*s*s);vC=vec2(s,position.y);vS=aW.z;vRa=dot(normalize(mat3(modelMatrix)*aUp),normalize(uLightDir));gl_Position=projectionMatrix*viewMatrix*w;
}`;
const CASC_FRAG = /* glsl */`
uniform vec3 uAgua;uniform vec3 uNube;uniform vec3 uOcaso;uniform vec3 uLightColor;uniform float uTime;uniform float uLumi;varying vec2 vC;varying float vS;varying float vRa;
#RUIDO
void main(){
  float x=clamp(vC.y,-1.0,1.0),s=vC.x;float t=s*4.0-uTime*0.75;float n=snoise(vec3(x*2.4+vS*9.0,t,vS*31.0))*0.6+snoise(vec3(x*6.0+vS*5.0,t*1.9,vS*17.0))*0.4;
  float dia=smoothstep(-0.17,0.16,vRa);float nie=smoothstep(0.45,0.95,s);float a=(0.62+0.38*n)*smoothstep(1.0,0.45-0.35*nie,abs(x))*smoothstep(0.0,0.03,s);a*=mix(1.0,0.55*(0.6+0.4*n),nie)*smoothstep(1.0,0.62,s);
  vec3 c=mix(uAgua,vec3(1.0),clamp(0.52+0.42*n+0.3*nie,0.0,1.0))*(uLightColor*mix(vec3(1.0),uOcaso,smoothstep(0.45,0.03,vRa)*0.7)*dia*0.80+0.05)+uAgua*uLumi*(0.55+0.45*n)*(1.0-0.75*dia);
  gl_FragColor=vec4(c,a*0.92);
  #include <colorspace_fragment>
}`;

const ARCO_VERT = /* glsl */`
varying vec2 vUv2;varying float vRa;uniform vec3 uLightDir;
void main(){vUv2=uv;vec4 w=modelMatrix*vec4(position,1.0);vRa=dot(normalize(mat3(modelMatrix)*position),normalize(uLightDir));gl_Position=projectionMatrix*viewMatrix*w;}`;
const ARCO_FRAG = /* glsl */`
uniform vec3 uLightColor;uniform float uTime;varying vec2 vUv2;varying float vRa;
void main(){
  float t=vUv2.x,v=clamp(vUv2.y,0.0,1.0);vec3 p=abs(fract(vec3(mix(0.80,0.0,v))+vec3(0.0,2.0/3.0,1.0/3.0))*6.0-3.0);vec3 c=mix(vec3(1.0),clamp(p-1.0,0.0,1.0),0.80);
  float a=smoothstep(0.0,0.16,v)*smoothstep(1.0,0.84,v)*smoothstep(0.0,0.10,t)*smoothstep(1.0,0.90,t);a*=0.75+0.25*sin(t*9.0-uTime*0.35);
  gl_FragColor=vec4(c*uLightColor*a*(0.03+0.20*smoothstep(-0.12,0.25,vRa)),1.0);
  #include <colorspace_fragment>
}`;
const PUENTE_VERT = /* glsl */`
attribute vec2 aV;varying vec2 vV;varying float vRa;uniform vec3 uLightDir;
void main(){vV=aV;vec4 w=modelMatrix*vec4(position,1.0);vRa=dot(normalize(mat3(modelMatrix)*position),normalize(uLightDir));gl_Position=projectionMatrix*viewMatrix*w;}`;
const PUENTE_FRAG = /* glsl */`
uniform vec3 uMat[3];uniform vec3 uLightColor;uniform vec3 uCivColor;varying vec2 vV;varying float vRa;
void main(){float dia=smoothstep(-0.17,0.16,vRa);float y=abs(vV.y);float ta=step(0.32,fract(vV.x));if(y<0.72&&ta<0.5)discard;
  vec3 c=uMat[0]*(y>0.72?0.7:1.0)*(uLightColor*dia*0.7+0.05);float f=step(0.86,fract(vV.x*0.142))*step(0.72,y);c+=uCivColor*f*mix(1.7,0.25,dia);gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`;

// Lo que vuela en órbita: barcos de vela y pájaros
const VUELO_VERT = /* glsl */`
attribute float aM;attribute vec3 aEje;attribute vec3 aIni;attribute vec4 aCfg;attribute vec4 aCol;varying vec3 vN;varying vec3 vUp;varying vec3 vP;varying vec3 vW;varying vec4 vCol;varying float vM;uniform float uTime;
void main(){
  vec3 p=position,n=normal;float f=aCfg.x*6.2831853;
  #ifdef AVE
    float al=sin(uTime*5.5+f*7.0)*0.55;p.y+=abs(p.x)*al;
  #endif
  float a=f+uTime*aCfg.z;vec3 J=cross(aEje,aIni);vec3 up=aIni*cos(a)+J*sin(a),fw=(J*cos(a)-aIni*sin(a))*sign(aCfg.z),la=cross(up,fw);
  vec3 q=up*(aCfg.y+0.007*sin(uTime*0.5+f*3.0))+(la*p.x+up*p.y+fw*p.z)*aCfg.w;vec4 w=modelMatrix*vec4(q,1.0);
  vN=normalize(mat3(modelMatrix)*(la*n.x+up*n.y+fw*n.z));vUp=normalize(mat3(modelMatrix)*up);vP=position;vW=w.xyz;vCol=aCol;vM=aM;gl_Position=projectionMatrix*viewMatrix*w;
}`;
const LUZ_VERT = /* glsl */`
attribute vec4 aIsla;attribute vec4 aG;uniform float uPx;varying float vA;varying float vT;uniform vec3 uLightDir;
#MECE
void main(){
  vec3 p=position+aIsla.xyz*mece(aIsla.w);vA=1.0;vT=aG.x;vec3 up=normalize(position);
  if(aG.x>0.5){float k=fract(uTime*aG.y+aG.z);p+=up*k*0.20+0.012*vec3(sin(uTime*0.4+aG.z*50.0),cos(uTime*0.31+aG.z*31.0),sin(uTime*0.27+aG.z*77.0));vA=smoothstep(0.0,0.08,k)*smoothstep(1.0,0.6,k);}
  float dia=smoothstep(-0.15,0.2,dot(normalize(mat3(modelMatrix)*up),normalize(uLightDir)));if(aG.x<1.5)vA*=mix(1.0,0.35,dia);
  vec4 mv=viewMatrix*modelMatrix*vec4(p,1.0);gl_PointSize=clamp(aG.w*uPx*projectionMatrix[1][1]/-mv.z,1.2,26.0);gl_Position=projectionMatrix*mv;
}`;
const LUZ_FRAG = /* glsl */`
uniform vec3 uCivColor;uniform vec3 uPetalo;uniform vec3 uLightColor;varying float vA;varying float vT;
void main(){float d=length(gl_PointCoord-0.5);if(d>0.5)discard;
  if(vT>1.5){float a=smoothstep(0.30,0.18,d)*vA*0.9;gl_FragColor=vec4(uPetalo*a*0.75,a);}
  else{float a=smoothstep(0.18,0.08,d)*1.8+pow(max(1.0-d*2.0,0.0),2.6)*0.7;gl_FragColor=vec4(uCivColor*a*vA,0.0);}
  #include <colorspace_fragment>
}`;

const paso = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Una isla de radio 1: prado arriba con colinas y un lago pegado al borde, y roca que se afila hacia abajo
function crearIsla(THREE, rng, S, T, B) {
  const F = Array.from({ length: 4 }, (_, k) => [rng.range(0.05, 0.13) / (1 + k * 0.4), rng() * 6.283, k + 2]), borde = (a) => 1 + F.reduce((s, [m, f, k]) => s + m * Math.sin(a * k + f), 0);
  const la = rng() * 6.283, lb = borde(la) * 0.70, lx = Math.cos(la) * lb, lz = Math.sin(la) * lb, lr = rng.range(0.22, 0.31);
  const col = Array.from({ length: 3 }, () => { const a = la + Math.PI + rng.range(-1.4, 1.4), d = rng.range(0.12, 0.46); return [Math.cos(a) * d, Math.sin(a) * d, rng.range(0.20, 0.36), rng.range(0.08, 0.46)]; });
  const agua = (x, z) => 1 - paso(lr * 0.84, lr * 1.02, Math.hypot(x - lx, z - lz));
  const alto = (x, z) => {
    const r = Math.hypot(x, z) / borde(Math.atan2(z, x)); let h = 0.05 + 0.025 * Math.sin(x * 7 + F[0][1]) * Math.sin(z * 6 + F[1][1]);
    for (const [cx, cz, cr, ch] of col) { const g = Math.atan2(z - cz, x - cx); h += ch * Math.exp(-Math.pow(((x - cx) ** 2 + (z - cz) ** 2) / (cr * cr), 0.72) * (1 + 0.30 * Math.sin(g * 5 + F[2][1]) + 0.16 * Math.sin(g * 9 + F[3][1]))); }
    h *= 1 - paso(0.70, 1, r); const w = 1 - paso(lr * 0.95, lr * 1.5, Math.hypot(x - lx, z - lz)); return h * (1 - w) + 0.012 * w;
  };
  const P = [0, alto(0, 0), 0], A = [agua(0, 0)], I = [];
  const anillo = (f) => { for (let j = 0; j < S; j++) { const [x, y, z, w] = f(j / S * 6.283185); P.push(x, y, z); A.push(w); } };
  for (let t = 1; t <= T; t++) anillo((a) => { const r = Math.pow(t / T, 0.9) * borde(a), x = Math.cos(a) * r, z = Math.sin(a) * r; return [x, t === T ? 0 : alto(x, z), z, agua(x, z)]; });
  for (let b = 1; b <= B; b++) anillo((a) => {
    const t = b / B, k = b === 1 ? 1.03 : Math.pow(1 - t, 0.72) * (1 + 0.15 * Math.sin(a * 5 + b * 1.7 + F[2][1]) + 0.09 * Math.sin(a * 9 + b * 3.1 + F[3][1])) + 0.012, r = borde(a) * k;
    return [Math.cos(a) * r, b === 1 ? -0.075 : -1.25 * Math.pow(t, 0.92) * (0.84 + 0.17 * Math.sin(a * 3 + F[1][1]) * (1 - t)), Math.sin(a) * r, 0];
  });
  for (let j = 0; j < S; j++) I.push(0, 1 + (j + 1) % S, 1 + j);
  for (let k = 0; k < T + B - 1; k++) for (let j = 0; j < S; j++) { const i = 1 + k * S + j, i2 = 1 + k * S + (j + 1) % S; I.push(i, i2 + S, i + S, i, i2, i2 + S); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aAgua', new THREE.BufferAttribute(new Float32Array(A), 1)); g.setIndex(I); g.computeVertexNormals();
  return { g, borde, alto, agua, la };
}
// Piezas pequeñas: triángulos sueltos con índice de material
function pieza(THREE) {
  const P = [], N = [], M = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const o = {
    tri(p, q, r, m, centro) { a.set(...q).sub(b.set(...p)); c.set(...r).sub(b); const n = a.clone().cross(c).normalize(); for (const v of [p, q, r]) { P.push(...v); const w = centro ? new THREE.Vector3(v[0] - centro[0], v[1] - centro[1], v[2] - centro[2]).normalize() : n; N.push(w.x, w.y, w.z); M.push(m); } return o; },
    quad(p, q, r, s, m) { return o.tri(p, q, r, m).tri(p, r, s, m); },
    tubo(n, r0, r1, y0, y1, m, tapa) { for (let i = 0; i < n; i++) { const u = i / n * 6.28318, w = (i + 1) / n * 6.28318, f = (g, r, y) => [Math.cos(g) * r, y, Math.sin(g) * r]; o.tri(f(u, r0, y0), f(u, r1, y1), f(w, r0, y0), m); if (r1 > 1e-4) o.tri(f(w, r0, y0), f(u, r1, y1), f(w, r1, y1), m); if (tapa && r1 > 1e-4) o.tri([0, y1, 0], f(w, r1, y1), f(u, r1, y1), m); } return o; },
    bola(geo, x, y, z, sx, sy, sz, m) { const q = geo.attributes.position, v = (i) => [q.getX(i) * sx + x, q.getY(i) * sy + y, q.getZ(i) * sz + z]; for (let i = 0; i < q.count; i += 3) o.tri(v(i), v(i + 1), v(i + 2), m, [x, y - sy * 0.25, z]); return o; },
    caja(x0, x1, y0, y1, z0, z1, m) { const v = (i, j, k) => [i ? x1 : x0, j ? y1 : y0, k ? z1 : z0]; o.quad(v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1), m).quad(v(1, 0, 0), v(0, 0, 0), v(0, 1, 0), v(1, 1, 0), m).quad(v(1, 0, 1), v(1, 0, 0), v(1, 1, 0), v(1, 1, 1), m).quad(v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0), m).quad(v(0, 1, 1), v(1, 1, 1), v(1, 1, 0), v(0, 1, 0), m); return o.quad(v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1), m); },
    fin() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); g.setAttribute('aM', new THREE.BufferAttribute(new Float32Array(M), 1)); return g; },
  };
  return o;
}

export default {
  id: 'islas-flotantes',
  nombre: 'Islas flotantes',
  familia: 'vida',
  zonas: ['habitable', 'interior', 'exterior'],
  peso: 9,
  descripcionCorta: 'Un archipiélago sin mar: islas verdes que se mecen sobre las nubes.',
  epitetos: ['del Aire', 'de las Islas', 'el Ingrávido', 'de la Cascada Alta', 'del Archipiélago', 'sin Suelo', 'de los Arcoíris', 'el Colgado'],
  radioKm: [3200, 8200],
  lunas: [0, 5],
  lunaPesos: { rocosa: 5, oceano: 3, helada: 2, exotica: 2 },
  civilizacion: [14, 12, 24, 26, 14, 10],
  zonasGravedad: ['invertida', 'ligera', 'corredor', 'ligera'],

  spec(rng, base) {
    const V = rng.weighted(VARS.map(v => [v, v.peso])), pal = rng.pick(V.pals);
    const n = rng.int(180, 9400), cr = V.id === 'cristal', ce = V.id === 'cerezo', ru = V.id === 'ruinas', ot = V.id === 'otono';
    const desc = [
      'No hay suelo. Se ha buscado con mucho interés y una cuerda muy larga, y no hay suelo.',
      'Las islas suben y bajan un poco, todas a su ritmo, como si respiraran cada una por su cuenta.',
      'Las cascadas caen, caen, y a medio camino se lo piensan mejor y se hacen nube.',
      'En {lugar} se puede ver llover hacia los lados. Nadie se queja: riega igual.',
      'Los pájaros anidan en la cara de abajo, donde dan más sombra y menos conversación.',
      'De noche se oye la roca crujir muy bajito. Es la isla buscando postura.',
      'Hay un arcoíris fijo sobre {lugar}. Han intentado moverlo y siempre vuelve.',
    ];
    if (ce) desc.push('En primavera los pétalos no caen: se quedan a la altura de los ojos, esperando a que pase alguien.');
    if (cr) desc.push('Las islas de cristal suenan cuando se rozan, y las nubes guardan la nota un buen rato.');
    if (ru) desc.push('Las columnas ya no sujetan ningún techo, pero siguen de pie por educación.');
    if (ot) desc.push('Aquí siempre es la última semana de octubre, la de las hojas y el jersey bueno.');
    return {
      meta: {
        temperatura: Math.round(ot ? rng.range(8, 16) : rng.range(14, 25)), gravedad: +rng.range(0.28, 0.72).toFixed(2), duracionDia: +rng.range(18, 40).toFixed(1), habitabilidad: rng.int(66, 97),
        radioKm: Math.round(rng.range(3200, 8200)), atmosfera: cr ? 'clara, con polvo de cuarzo en suspensión' : 'respirable de verdad, con olor a hierba mojada',
        descripcion: desc,
        lugares: ['la Isla del Medio', 'el Salto Largo', 'los Tres Escalones', 'la Isla que se Aleja', 'el Puente de Vuelta', 'la Roca del Bostezo', 'el Mirador de Abajo'],
        leyendas: [
          'Dicen que las islas flotan porque una vez alguien les dijo que no podían, y se lo tomaron a pecho.',
          'Cada cien años, {lugar} baja a beber a las nubes. Los vecinos recogen la ropa la noche antes.',
          'Una isla se marchó hace siglos detrás de una cometa. Aún mandan postales.',
          'Si dejas caer una piedra en {lugar}, tres días después te la devuelven, limpia.',
          'El primer puente se hizo con una carta que no llegaba. La carta sigue en medio, por respeto.',
        ],
        civFrases: [
          'Sus barcos llevan velas y ninguna prisa; el puerto es una barandilla con vistas.',
          'Cuando dos islas se acercan, tienden un puente; cuando se separan, lo dejan puesto por si acaso.',
          'Los molinos no muelen nada desde hace mucho. Giran porque queda bonito.',
          'Al anochecer sueltan farolillos para que las otras islas sepan que están bien.',
          'Miden las distancias en meriendas, y el precio de las casas en vistas.',
        ],
        extras: { Variante: V.nombre, 'Islas censadas': n.toLocaleString('es-ES'), 'Isla más alta': `${rng.int(4, 19)} km sobre las nubes`, 'Fondo': rng.pick(['no consta', 'más nubes', 'en estudio', 'nadie ha vuelto a preguntar']) },
        superficie: {
          caminable: true, plataforma: 'islas de roca con prado', suelo: cr ? 'cristal' : 'hierba', paleta: [pal.r1, pal.r2, pal.h1, pal.h2], rugosidad: 0.55, relieve: 0.75,
          biomas: [cr ? 'bosque de cristales' : ce ? 'bosque de cerezos' : ot ? 'bosque de otoño' : 'pradera colgante', 'acantilados sobre las nubes', 'lagos con cascada'], liquido: { tipo: 'agua', color: pal.ag, nivel: 0.22 },
          cielo: { dia: pal.ci, horizonte: pal.oc, noche: 0x141030, estrellasDeDia: false }, niebla: { color: pal.n, densidad: 0.35 }, luzAmbiente: pal.so,
          emisivo: cr ? { color: pal.a[0], intensidad: 0.6 } : null, flora: cr ? ['cristales', 'hierba azul'] : [ce ? 'arboles de cerezo' : 'arboles', 'hierba', 'flores'], rocas: ['islas flotantes', 'arcos de piedra', ru ? 'columnas en ruinas' : 'agujas de roca'],
          particulas: [ce ? 'petalos' : ot ? 'hojas secas' : cr ? 'destellos' : 'polen'], clima: ['arcoiris', 'niebla de cascada'], sonido: ['agua que cae lejos', 'viento'], fauna: ['pajaros voladores', 'mariposas voladoras'], vida: 0.75,
        },
      },
      visual: {
        k: V.v, pal, arbol: V.arbol, gigantes: rng.int(3, 5), medianas: rng.int(20, 27), pequenas: rng.int(64, 90), off: [rng.range(-30, 30), rng.range(-30, 30), rng.range(-30, 30)], lumi: cr ? 1 : rng.range(0.28, 0.48),
        arcos: rng.int(2, 5), atmo: { color: pal.ci, strength: 0.42, shell: 1.18, nightGlow: cr ? 0.10 : 0.05, warm: pal.oc }, extent: 1.42, radioGravedad: 1.3, rings: 0.08, spin: rng.range(0.02, 0.045), tilt: rng.range(-0.3, 0.3),
        civColor: cr ? rng.pick([0xffe0a0, 0xffc8f0]) : rng.pick([0xffc070, 0xffd890, 0xffb060]), sombras: false,
      },
    };
  },

  *build(v, ctx) { // los yield reparten la construcción en trozos cortos (generatePlanetPorPasos)
    const { THREE, track, rng, detail } = ctx, C = (h) => new THREE.Color(h), N = { alta: 0, media: 1, baja: 2 }[detail.nivel], mult = [1, 0.6, 0.3][N], root = new THREE.Group(), P = v.pal;
    const inc = (s) => s.replace('#RUIDO', ctx.NOISE_GLSL).replace('#UTIL', ctx.UTIL_GLSL).replace('#NUBES', NUBES).replace('#MECE', MECE);
    const Y = new THREE.Vector3(0, 1, 0), V3 = () => new THREE.Vector3(...rng.dir()), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), NS = [14, 12, 8][N];
    const U = {
      uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uCivColor: { value: C(v.civColor) }, uCiv: { value: v.civ }, uNube: { value: C(P.n) }, uSombra: { value: C(P.so) }, uFondo: { value: C(P.fo) }, uOcaso: { value: C(P.oc) },
      uH1: { value: C(P.h1) }, uH2: { value: C(P.h2) }, uR1: { value: C(P.r1) }, uR2: { value: C(P.r2) }, uAgua: { value: C(P.ag) }, uCima: { value: C(v.k === 2 ? P.a[1] : v.k === 3 ? P.r2 : 0xf4f4ff) }, uLumi: { value: v.lumi }, uOff: { value: new THREE.Vector3(...v.off) },
      uLo: { value: new THREE.Vector3(1, 0, 0) }, uSom: { value: Array.from({ length: NS }, () => new THREE.Vector4()) }, uPetalo: { value: C(P.a[0]) }, uMat: { value: [C(v.k === 3 ? 0xd8c8a8 : 0xf0e6d8), C(v.k === 2 ? 0x5a48a0 : v.k === 1 ? 0x6a4a78 : v.k === 0 ? 0xc05a44 : 0x7a4638), C(P.r2)] }, uPx: { value: 400 },
    };
    // 1 · mar de nubes y jirones
    const mesh = new THREE.Mesh(track(new THREE.SphereGeometry(1, Math.round(detail.seg * 1.25), Math.round(detail.seg * 0.62))), track(new THREE.ShaderMaterial({ vertexShader: inc(MAR_VERT), fragmentShader: inc(MAR_FRAG), defines: { OCT: [5, 5, 4][N], NS }, uniforms: U }))); mesh.name = 'nubes'; root.add(mesh);
    if (N < 2) { const ve = new THREE.Mesh(track(new THREE.SphereGeometry(1.075, 72, 40)), track(new THREE.ShaderMaterial({ vertexShader: ctx.SPHERE_VERT, fragmentShader: inc(VELO_FRAG), uniforms: U, transparent: true, depthWrite: false }))); ve.name = 'jirones'; ve.renderOrder = 3; root.add(ve); }

    // 2 · archipiélago
    const formas = [], formitas = [], islas = []; for (let i = 0; i < 3; i++) { yield 'islas'; formas.push(crearIsla(THREE, rng, [28, 20, 14][N], [8, 6, 4][N], [8, 6, 5][N])); } yield 'islas'; for (let i = 0; i < 2; i++) formitas.push(crearIsla(THREE, rng, N ? 7 : 9, 2, 4));
    const pon = (d, h, s, ys, f, ch) => { const q = new THREE.Quaternion().setFromUnitVectors(Y, d).multiply(new THREE.Quaternion().setFromAxisAngle(Y, rng() * 6.283)); islas.push({ d, h, s, ys, f, ch, q, pos: d.clone().multiplyScalar(h), fase: rng() * 6.283, sem: rng() }); };
    const cabe = (d, s, sep, h) => islas.every(o => Math.abs(o.h - h) > 0.09 && o.s < 0.05 || o.d.angleTo(d) > (o.s + s) * sep);
    for (let i = 0, t = 0; i < v.gigantes && t < 90; t++) { const d = V3(); d.y *= 0.8; d.normalize(); const s = i === 0 ? rng.range(0.30, 0.36) : rng.range(0.2, 0.29); if (cabe(d, s, 1.7, 0)) { pon(d, 1.05 + s * rng.range(0.58, 0.74), s, rng.range(0.56, 0.70), i % 3, 0); i++; } }
    for (let i = 0, t = 0; i < v.medianas && t < 500; t++) { const d = rng.chance(0.6) ? rng.pick(islas).d.clone().addScaledVector(V3(), rng.range(0.3, 0.75)).normalize() : V3(), s = rng.range(0.065, 0.15) * rng.range(0.8, 1); if (cabe(d, s, 1.28, 0)) { pon(d, 1.035 + s * 0.85 + rng.range(0.02, 0.15), s, rng.range(0.75, 1.05), rng.int(0, 2), 0); i++; } }
    const grandes = islas.length;
    for (let i = 0, t = 0; i < v.pequenas * Math.max(mult, 0.5) && t < 900; t++) { const o = islas[Math.floor(rng() * grandes)], d = rng.chance(0.8) ? o.d.clone().addScaledVector(V3(), o.s * rng.range(1.2, 2.4)).normalize() : V3(), s = rng.range(0.018, 0.05), h = rng.range(1.06, 1.28); if (cabe(d, s, 1.1, h)) { pon(d, h, s, rng.range(0.9, 1.4), rng.int(0, 1), 1); i++; } }
    const chinas = Math.round(150 * mult); for (let i = 0; i < chinas; i++) { const o = islas[Math.floor(rng() * grandes)], d = o.d.clone().addScaledVector(V3(), o.s * rng.range(0.7, 1.7)).normalize(); pon(d, o.h + rng.range(-0.5, 0.35) * o.s, rng.range(0.004, 0.012), rng.range(0.7, 1.2), rng.int(0, 1), 1); }
    const local = (o, x, y, z) => new THREE.Vector3(x * o.s, y * o.s * o.ys, z * o.s).applyQuaternion(o.q).add(o.pos), forma = (o) => (o.ch ? formitas : formas)[o.f];
    yield 'islas'; const matI = track(new THREE.ShaderMaterial({ vertexShader: inc(ISLA_VERT), fragmentShader: inc(ISLA_FRAG), defines: v.k === 2 ? { BRILLA: 1 } : {}, uniforms: U }));
    for (const ch of [0, 1]) (ch ? formitas : formas).forEach((fo, f) => {
      const L = islas.filter(o => o.ch === ch && o.f === f); if (!L.length) { track(fo.g); return; }
      const im = track(new THREE.InstancedMesh(track(fo.g), matI, L.length)), a = new Float32Array(L.length * 4), b = new Float32Array(L.length * 2);
      L.forEach((o, i) => { M.compose(o.pos, o.q, S.set(o.s, o.s * o.ys, o.s)); im.setMatrixAt(i, M); a.set([o.d.x, o.d.y, o.d.z, o.fase], i * 4); b.set([o.sem, o.s], i * 2); });
      fo.g.setAttribute('aIsla', new THREE.InstancedBufferAttribute(a, 4)); fo.g.setAttribute('aSem', new THREE.InstancedBufferAttribute(b, 2)); im.name = 'islas'; im.frustumCulled = false; root.add(im);
    });

    // 3 · lo que se posa en ellas. L = [isla, x, z, escala, estirón, color, luz]
    const posar = (g, L, nombre, defs, hundir = 0) => {
      if (!L.length) return; track(g); const im = track(new THREE.InstancedMesh(g, track(new THREE.ShaderMaterial({ vertexShader: inc(FIG_VERT), fragmentShader: FIG_FRAG, defines: defs, uniforms: U, side: defs.ASPAS ? THREE.DoubleSide : THREE.FrontSide })), L.length)), a = new Float32Array(L.length * 4), c = new Float32Array(L.length * 4);
      L.forEach(([o, x, z, e, y, col, luz], i) => { const p = local(o, x, forma(o).alto(x, z) - 0.004, z).addScaledVector(o.d, -hundir * e); Q.copy(o.q).multiply(new THREE.Quaternion().setFromAxisAngle(Y, ((x * 91 + z * 57) % 1) * 6.283)); M.compose(p, Q, S.set(e, e * y, e)); im.setMatrixAt(i, M); a.set([o.d.x, o.d.y, o.d.z, o.fase], i * 4); c.set([col.r, col.g, col.b, luz], i * 4); });
      g.setAttribute('aIsla', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aCol', new THREE.InstancedBufferAttribute(c, 4)); im.name = nombre; im.frustumCulled = false; root.add(im);
    };
    const sitio = (o, rmax = 0.84) => { const f = forma(o); for (let t = 0; t < 8; t++) { const a = rng() * 6.283, r = Math.sqrt(rng()) * rmax * f.borde(a), x = Math.cos(a) * r, z = Math.sin(a) * r; if (f.agua(x, z) < 0.01 && f.alto(x, z) < 0.22) return [x, z]; } return null; };
    const conSuelo = islas.filter(o => o.s > 0.015), ico = new THREE.IcosahedronGeometry(1, 0), arb = [], cols = P.a.map(C);
    for (const [q, o] of conSuelo.entries()) { if (q % 6 === 5) yield 'arboleda'; const bosque = rng.range(0.35, 1); for (let i = 0, n = Math.round((o.s > 0.18 ? 900 : 1500) * o.s * o.s * bosque * mult + (o.s > 0.03 ? 2 : 0.6)); i < n; i++) { const s = sitio(o); if (!s) continue; const c = rng.pick(cols).clone().offsetHSL(rng.range(-0.015, 0.015), 0, rng.range(-0.05, 0.05)); arb.push([o, s[0], s[1], Math.min(rng.range(0.016, 0.032), o.s * 0.42), v.arbol === 'cipres' ? rng.range(1.7, 2.5) : v.arbol === 'cristal' ? rng.range(1, 2.4) : rng.range(0.85, 1.25), c, rng()]); } }
    const ga = pieza(THREE);
    if (v.arbol === 'cristal') { ga.tubo(5, 0.16, 0.24, 0, 0.7, 0).tubo(5, 0.24, 0, 0.7, 1.15, 0); for (const [x, z, h] of [[0.26, 0.1, 0.6], [-0.2, 0.2, 0.45]]) for (let i = 0; i < 4; i++) { const a = i * 1.5708, b = a + 1.5708, f = (g, r) => [x + Math.cos(g) * r, 0, z + Math.sin(g) * r]; ga.tri(f(a, 0.11), [x * 1.5, h, z * 1.5], f(b, 0.11), 0); } }
    else if (v.arbol === 'cipres') ga.tubo(3, 0.05, 0.04, 0, 0.25, 1).bola(ico, 0, 0.62, 0, 0.24, 0.5, 0.24, 0);
    else { ga.tubo(3, 0.075, 0.05, 0, 0.5, 1).bola(ico, 0, 0.78, 0, 0.42, 0.36, 0.42, 0); if (N < 2) ga.bola(ico, 0.26, 0.62, 0.12, 0.27, 0.22, 0.27, 0); }
    yield 'posar'; posar(ga.fin(), arb, 'arboles', v.arbol === 'cristal' ? { CRISTAL: 1 } : { VIENTO: 1 }, 0.05); ico.dispose();

    // ruinas: corros de columnas, algunas rotas
    const pilares = [], piedra = C(P.r2).lerp(C(0xffffff), 0.35);
    if (v.k === 3 || v.civ === 1) for (const o of islas.slice(0, grandes)) if (rng.chance(o.s > 0.18 ? 1 : 0.5)) for (let c = 0, nc = o.s > 0.18 ? 3 : 1; c < nc; c++) { const s = sitio(o, 0.6); if (!s) continue; const n = rng.int(5, 9), r = rng.range(0.018, 0.03) / o.s; for (let i = 0; i < n; i++) { const a = i / n * 6.283, x = s[0] + Math.cos(a) * r, z = s[1] + Math.sin(a) * r; if (Math.hypot(x, z) < 0.86) pilares.push([o, x, z, rng.range(0.016, 0.019), rng.chance(0.35) ? rng.range(0.25, 0.6) : 1.25, piedra, 0]); } }
    yield 'posar'; posar(pieza(THREE).tubo(6, 0.17, 0.13, 0, 0.92, 0).caja(-0.2, 0.2, 0.92, 1.0, -0.2, 0.2, 0).fin(), pilares, 'columnas', {}, 0.05);

    // vecinos: casas, molinos, puentes, barcos y luces
    const luces = [], LI = [], LG = [], luz = (p, o, g) => { luces.push(p.x, p.y, p.z); LI.push(o ? o.d.x : 0, o ? o.d.y : 0, o ? o.d.z : 0, o ? o.fase : 0); LG.push(...g); };
    if (v.civ >= 2) {
      const casas = [], moli = [], nC = Math.round([0, 0, 46, 130, 190, 270][v.civ] * mult), viv = islas.slice(0, grandes).filter(o => rng.chance([0, 0, 0.4, 0.7, 0.85, 1][v.civ])); if (!viv.length) viv.push(islas[0]);
      const peso = viv.map(o => [o, o.s * o.s + 0.004]);
      for (let i = 0; i < nC; i++) { const o = rng.weighted(peso), s = sitio(o, 0.8); if (!s) continue; const e = rng.range(0.0085, 0.0135); casas.push([o, s[0], s[1], e, rng.range(0.9, 1.7), C(0xffffff), rng.range(0.4, 1)]); if (rng.chance(0.5)) luz(local(o, s[0] + 0.03, forma(o).alto(...s), s[1] + 0.03).addScaledVector(o.d, 0.006), o, [0, 0, rng(), rng.range(0.010, 0.016)]); }
      const ca = pieza(THREE).caja(-0.5, 0.5, 0, 0.75, -0.62, 0.62, 1); ca.quad([-0.62, 0.7, 0.75], [0.0, 1.3, 0.75], [0.0, 1.3, -0.75], [-0.62, 0.7, -0.75], 2).quad([0.62, 0.7, -0.75], [0.0, 1.3, -0.75], [0.0, 1.3, 0.75], [0.62, 0.7, 0.75], 2).tri([-0.6, 0.7, 0.62], [0.6, 0.7, 0.62], [0, 1.28, 0.62], 1).tri([0.6, 0.7, -0.62], [-0.6, 0.7, -0.62], [0, 1.28, -0.62], 1);
      posar(ca.fin(), casas, 'casas', { VENTANAS: 1 }, 0.08);
      for (let i = 0, n = Math.round([0, 0, 5, 10, 13, 16][v.civ] * Math.max(mult, 0.5)); i < n; i++) { const o = rng.weighted(peso), s = sitio(o, 0.62); if (s) moli.push([o, s[0], s[1], rng.range(0.016, 0.022), 1, C(0xffffff), rng.range(0.6, 1)]); }
      posar(pieza(THREE).tubo(7, 0.42, 0.27, 0, 1.5, 1).tubo(7, 0.34, 0, 1.45, 1.95, 2).fin(), moli, 'molinos', { VENTANAS: 1 }, 0.05);
      const asp = pieza(THREE); for (let i = 0; i < 4; i++) { const a = i * 1.5708, f = (r, l) => [Math.cos(a) * r - Math.sin(a) * l, Math.sin(a) * r + Math.cos(a) * l, 0.44]; asp.quad(f(0.06, -0.03), f(1.15, -0.03), f(1.15, 0.24), f(0.22, 0.2), 1); } posar(asp.fin(), moli, 'aspas', { ASPAS: 1 }, 0.05);
      // puentes colgantes entre islas cercanas
      const pp = [], pv = [], pi = [], hechos = new Set(), top = islas.slice(0, grandes); let np = 0;
      for (const o of viv) {
        const r = top.filter(q => q !== o && !hechos.has(islas.indexOf(o) + '-' + islas.indexOf(q))).map(q => [q, q.pos.distanceTo(o.pos) - (q.s + o.s) * 0.85]).filter(([q, d]) => d > 0.03 && d < 0.30).sort((a, b) => a[1] - b[1])[0]; if (!r || np >= [0, 0, 6, 12, 16, 20][v.civ]) continue;
        const q = r[0]; hechos.add(islas.indexOf(q) + '-' + islas.indexOf(o)); hechos.add(islas.indexOf(o) + '-' + islas.indexOf(q)); np++;
        const ext = (a, b) => { const t = b.pos.clone().sub(a.pos); t.addScaledVector(a.d, -t.dot(a.d)).normalize(); const l = t.clone().applyQuaternion(a.q.clone().invert()), an = Math.atan2(l.z, l.x), rr = forma(a).borde(an) * 0.95; return local(a, Math.cos(an) * rr, 0.02, Math.sin(an) * rr); };
        const A = ext(o, q), B = ext(q, o), l = A.distanceTo(B), n = 20, w = new THREE.Vector3().subVectors(B, A).cross(A).normalize().multiplyScalar(0.0048), b0 = pp.length / 3, up = A.clone().add(B).normalize();
        for (let k = 0; k <= n; k++) { const t = k / n, p = A.clone().lerp(B, t).addScaledVector(up, -l * 0.42 * t * (1 - t)); pp.push(p.x + w.x, p.y + w.y, p.z + w.z, p.x - w.x, p.y - w.y, p.z - w.z); pv.push(t * l * 210, 1, t * l * 210, -1); if (k < n) { const j = b0 + k * 2; pi.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); } if (v.civ > 2 && k % 5 === 2) luz(p.clone().addScaledVector(up, 0.004), null, [0, 0, rng(), 0.010]); }
      }
      if (pi.length) { const g = track(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pp), 3)); g.setAttribute('aV', new THREE.BufferAttribute(new Float32Array(pv), 2)); g.setIndex(pi); const m = new THREE.Mesh(g, track(new THREE.ShaderMaterial({ vertexShader: PUENTE_VERT, fragmentShader: PUENTE_FRAG, uniforms: U, side: THREE.DoubleSide }))); m.name = 'puentes'; root.add(m); }
      // farolillos que suben
      for (let i = 0, n = Math.round([0, 0, 40, 130, 220, 360][v.civ] * mult); i < n; i++) { const o = rng.pick(viv), a = rng() * 6.283, r = rng.range(0.2, 1.1); luz(local(o, Math.cos(a) * r, 0.12, Math.sin(a) * r), null, [1, rng.range(0.012, 0.03), rng(), rng.range(0.009, 0.016)]); }
    }
    // pétalos, hojas o destellos alrededor de las islas
    if (v.k === 1 || v.k === 4 || v.k === 2) for (let i = 0, n = Math.round(520 * mult); i < n; i++) { const o = islas[Math.floor(rng() * grandes)], a = rng() * 6.283, r = rng.range(0.3, 1.5); luz(local(o, Math.cos(a) * r, rng.range(-0.3, 0.3), Math.sin(a) * r), null, [2, rng.range(0.01, 0.03) * (v.k === 2 ? 1 : 0.7), rng(), rng.range(0.007, 0.012)]); }
    if (luces.length) {
      const g = track(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(luces), 3)); g.setAttribute('aIsla', new THREE.BufferAttribute(new Float32Array(LI), 4)); g.setAttribute('aG', new THREE.BufferAttribute(new Float32Array(LG), 4));
      const tam = new THREE.Vector2(), pts = new THREE.Points(g, track(new THREE.ShaderMaterial({ vertexShader: inc(LUZ_VERT), fragmentShader: LUZ_FRAG, uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })));
      pts.onBeforeRender = (r) => { const rt = r.getRenderTarget(); U.uPx.value = (rt ? rt.height : r.getDrawingBufferSize(tam).y) * 0.5 * ctx.group.scale.x; }; pts.name = 'luces'; pts.renderOrder = 5; pts.frustumCulled = false; root.add(pts);
    }

    // 4 · cascadas: del lago de cada isla y, en las grandes, alguna más
    const K = [];
    for (const o of islas.slice(0, grandes)) { const f = forma(o), n = o.s > 0.18 ? 4 : o.s > 0.09 && rng.chance(0.5) ? 2 : 1; for (let i = 0; i < n; i++) { const a = i === 0 ? f.la + rng.range(-0.04, 0.04) : f.la + rng.range(0.7, 5.5), r = f.borde(a) * 1.0, p = local(o, Math.cos(a) * r, 0.004, Math.sin(a) * r), out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)).applyQuaternion(o.q); K.push([p, o.d, out, [o.s * rng.range(0.05, 0.10) * (i ? 0.55 : 1) + 0.0015, Math.max(0.05, Math.min(o.h - 0.992, o.s * rng.range(1.2, 2.0))), rng(), o.fase]]); } }
    const ns = [18, 12, 8][N], cg = track(new THREE.InstancedBufferGeometry()), cp = [], ci = []; for (let s = 0; s <= ns; s++) { cp.push(s / ns, -1, 0, s / ns, 1, 0); if (s < ns) { const j = s * 2; ci.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); } }
    cg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cp), 3)); cg.setIndex(ci); cg.instanceCount = K.length; ['aP', 'aUp', 'aOut'].forEach((k, j) => cg.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(K.flatMap(x => x[j].toArray())), 3))); cg.setAttribute('aW', new THREE.InstancedBufferAttribute(new Float32Array(K.flatMap(x => x[3])), 4));
    const cas = new THREE.Mesh(cg, track(new THREE.ShaderMaterial({ vertexShader: inc(CASC_VERT), fragmentShader: inc(CASC_FRAG), uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide }))); cas.name = 'cascadas'; cas.frustumCulled = false; cas.renderOrder = 2; root.add(cas);

    // 5 · arcoíris entre islas
    { const p = [], uv = [], ix = [], top = islas.slice(0, grandes); let n = 0;
      for (let t = 0; t < 60 && n < v.arcos; t++) { const A = rng.pick(top), B = rng.pick(top), an = A.d.angleTo(B.d); if (A === B || an < 0.35 || an > 1.0) continue; n++; const b0 = p.length / 3, H = an * rng.range(0.30, 0.42), w = rng.range(0.075, 0.115), seg = 40; for (let k = 0; k <= seg; k++) { const u = k / seg, d = A.d.clone().multiplyScalar(Math.sin((1 - u) * an)).addScaledVector(B.d, Math.sin(u * an)).normalize(), r = A.h + (B.h - A.h) * u + H * Math.pow(Math.sin(Math.PI * u), 0.75); for (const s of [0, 1]) { const q = d.clone().multiplyScalar(r + (s - 0.5) * w); p.push(q.x, q.y, q.z); uv.push(u, s); } if (k < seg) { const j = b0 + k * 2; ix.push(j, j + 1, j + 2, j + 1, j + 3, j + 2); } } }
      if (ix.length) { const g = track(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix); const m = new THREE.Mesh(g, track(new THREE.ShaderMaterial({ vertexShader: ARCO_VERT, fragmentShader: ARCO_FRAG, uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }))); m.name = 'arcoiris'; m.renderOrder = 4; root.add(m); } }

    // 6 · barcos de vela y bandadas
    const vuelo = (g, L, nombre, defs) => {
      if (!L.length) return; track(g); const n = L.length, a = [[], [], [], []]; for (const [e, i0, cfg, col] of L) { a[0].push(e.x, e.y, e.z); a[1].push(i0.x, i0.y, i0.z); a[2].push(...cfg); a[3].push(...col); }
      const ig = track(new THREE.InstancedBufferGeometry()); for (const k of ['position', 'normal', 'aM']) ig.setAttribute(k, g.attributes[k]); ['aEje', 'aIni', 'aCfg', 'aCol'].forEach((k, j) => ig.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(a[j]), j < 2 ? 3 : 4))); ig.instanceCount = n;
      const m = new THREE.Mesh(ig, track(new THREE.ShaderMaterial({ vertexShader: VUELO_VERT, fragmentShader: FIG_FRAG, defines: defs, uniforms: U, side: THREE.DoubleSide }))); m.name = nombre; m.frustumCulled = false; root.add(m);
    };
    const orb = () => { const e = V3(); e.y += 0.5 * Math.sign(e.y || 1); e.normalize(); const i = V3(); return [e, i.addScaledVector(e, -i.dot(e)).normalize()]; };
    const nB = Math.round([0, 0, 4, 12, 18, 26][v.civ] * Math.max(mult, 0.5));
    if (nB) {
      const b = pieza(THREE), el = new THREE.SphereGeometry(1, N ? 7 : 10, N ? 5 : 7).toNonIndexed(); b.bola(el, 0, 0.62, 0, 0.30, 0.30, 0.78, 0); el.dispose();
      b.quad([-0.16, 0.12, -0.45], [-0.16, 0.12, 0.4], [-0.07, -0.08, 0.34], [-0.07, -0.08, -0.4], 1).quad([0.16, 0.12, 0.4], [0.16, 0.12, -0.45], [0.07, -0.08, -0.4], [0.07, -0.08, 0.34], 1).quad([-0.07, -0.08, 0.34], [0.07, -0.08, 0.34], [0.07, -0.08, -0.4], [-0.07, -0.08, -0.4], 1).tri([-0.16, 0.12, 0.4], [0, 0.14, 0.62], [-0.07, -0.08, 0.34], 1).tri([0.16, 0.12, 0.4], [0.07, -0.08, 0.34], [0, 0.14, 0.62], 1).quad([-0.16, 0.12, 0.4], [-0.16, 0.12, -0.45], [0.16, 0.12, -0.45], [0.16, 0.12, 0.4], 1);
      b.tri([0.28, 0.62, 0.35], [0.95, 0.95, -0.35], [0.28, 0.5, -0.45], 0).tri([-0.28, 0.62, 0.35], [-0.28, 0.5, -0.45], [-0.95, 0.95, -0.35], 0).tri([0, 0.9, -0.45], [0, 1.25, -0.95], [0, 0.62, -0.78], 0);
      vuelo(b.fin(), Array.from({ length: nB }, () => { const [e, i] = orb(), c = rng.pick([C(0xfff0dc), C(P.a[1]), C(P.a[0]), C(P.oc)]); return [e, i, [rng(), rng.range(1.14, 1.38), rng.range(0.02, 0.045) * rng.sign(), rng.range(0.028, 0.044)], [c.r, c.g, c.b, 1]]; }), 'barcos', { VENTANAS: 1 });
    }
    const av = []; for (let b = 0; b < Math.round(7 * Math.max(mult, 0.5)); b++) { const [e, i] = orb(), vel = rng.range(0.05, 0.09) * rng.sign(), al = rng.range(1.12, 1.3), c = rng.chance(0.5) ? C(0xffffff) : C(P.r1); for (let k = 0; k < 9; k++) { const l = k ? (k % 2 ? 1 : -1) : 0, f = Math.ceil(k / 2), d = i.clone().applyAxisAngle(e, -Math.sign(vel) * f * 0.03).addScaledVector(e, l * f * 0.026).normalize(); av.push([e, d, [0, al + rng.range(-0.006, 0.006), vel, rng.range(0.012, 0.016)], [c.r, c.g, c.b, rng()]]); } }
    vuelo(pieza(THREE).tri([0, 0, 0.35], [1, 0.02, -0.15], [0, 0, -0.2], 0).tri([0, 0, 0.35], [0, 0, -0.2], [-1, 0.02, -0.15], 0).fin(), av, 'pajaros', { AVE: 1 });

    // sombras de las islas mayores sobre las nubes
    const mayores = islas.slice().sort((a, b) => b.s - a.s).slice(0, NS), q = new THREE.Quaternion(), c = new THREE.Vector3(), Rc = 1.0;
    const update = () => {
      const L = U.uLo.value.copy(ctx.uLightDir.value).normalize().applyQuaternion(root.getWorldQuaternion(q).invert());
      mayores.forEach((o, i) => { const s = U.uSom.value[i], b = o.pos.dot(L), D = b * b - o.h * o.h + Rc * Rc; if (b <= 0.05 || D <= 0) { s.w = 0; return; } c.copy(o.pos).addScaledVector(L, -(b - Math.sqrt(D))).normalize(); s.set(c.x, c.y, c.z, o.s * 1.05); });
    };
    update();
    return { root, mesh, update };
  },
};

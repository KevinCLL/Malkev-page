/* ================================================================== */
/*  GLSL · lo que se dibuja en cada fotograma                           */
/* ================================================================== */
// Casi todo son lecturas de los mapas horneados. La luz se calcula en el espacio del propio planeta.

const PANT_VERT = /* glsl */`
precision highp samplerCube;
uniform vec3 uLightDir;uniform float uRadG;
varying vec3 vObj;varying vec3 vW;varying vec3 vCam;varying vec3 vLuz;
#ifdef FORMA
uniform samplerCube uRelieve;uniform vec4 uForma;
#endif
void main(){
  vObj=position/uRadG;vec3 p=position;
#ifdef FORMA
  p*=1.0+uForma.x*uForma.w*(textureLod(uRelieve,normalize(position),uForma.z).a-uForma.y);
#endif
  vLuz=uLightDir*mat3(modelMatrix);
  vCam=(inverse(modelMatrix)*vec4(cameraPosition,1.0)).xyz/uRadG;
  vec4 w=modelMatrix*vec4(p,1.0);vW=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;

const PANT_COMUN = /* glsl */`
precision highp samplerCube;
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;
uniform vec4 uOcc[6];uniform int uOccN;
uniform float uExpo;
varying vec3 vObj;varying vec3 vW;varying vec3 vCam;varying vec3 vLuz;
// Luz del sol tras cruzar el aire: neutra a mediodía, teñida al salir y al ponerse
#define OCASO(hz) exp(-uOcaso*uAire.x*(1.0/(max(hz,0.0)+0.06)-0.943))
float sat(float x){return clamp(x,0.0,1.0);}
float cuad(float x){return x*x;}
float lum(vec3 c){return dot(c,vec3(0.299,0.587,0.114));}
vec3 giraY(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x*c+v.z*s,v.y,-v.x*s+v.z*c);}
float azar(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec3 azar33(vec3 p){p=fract(p*vec3(0.1031,0.1030,0.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
// Sombra de lunas y compañeros
float eclipse(vec3 P){
  float s=0.0;vec3 Lw=normalize(uLightDir);
  for(int i=0;i<6;i++){
    if(i>=uOccN)break;
    vec4 o=uOcc[i];vec3 oc=o.xyz-P;float l2=dot(oc,oc);
    if(l2<o.w*o.w*1.07)continue;
    float t=dot(oc,Lw);if(t<=0.0)continue;
    float d=sqrt(max(l2-t*t,0.0));float pe=o.w*0.05+t*0.02;
    s=max(s,1.0-smoothstep(o.w-pe,o.w+pe,d));
  }
  return 1.0-s;
}
#ifdef ANILLOS
uniform sampler2D uAnT[ANILLOS];uniform vec3 uAnC;uniform vec3 uAnN[ANILLOS];uniform vec3 uAnR[ANILLOS];
float unAnillo(vec3 P,vec3 Lw,sampler2D T,vec3 nr,vec3 r){
  float de=dot(Lw,nr);if(abs(de)<2e-3)return 1.0;
  float t=dot(uAnC-P,nr)/de;
  float d=(length(P+Lw*t-uAnC)-r.x)/(r.y-r.x),w=max(fwidth(d),1e-4);
  // con el sol casi en el plano, el anillo entero cae en un píxel o dos: se pesa la parte que cubre, para que no haga escalones
  float cu=clamp((min(d+0.5*w,1.0)-max(d-0.5*w,0.0))/w,0.0,1.0);
  if(t<=0.0||cu<=0.0)return 1.0;
  float a=textureLod(T,vec2(clamp(d,0.0,1.0),0.5),log2(max(w*1024.0,1.0))).a*cu;
  return mix(1.0,exp(-a*r.z*1.5/max(abs(de),0.3)),smoothstep(0.012,0.075,abs(de)));
}
float sombraAnillos(vec3 P){
  vec3 Lw=normalize(uLightDir);
  float s=unAnillo(P,Lw,uAnT[0],uAnN[0],uAnR[0]);
#if ANILLOS>1
  s*=unAnillo(P,Lw,uAnT[1],uAnN[1],uAnR[1]);
#endif
  return s;
}
#else
float sombraAnillos(vec3 P){return 1.0;}
#endif
#ifdef RAYOS
// Relámpagos: luz difusa dentro de las nubes. Los destellos los programa JS (ver Tormentas).
uniform vec4 uRayo[6];uniform vec2 uRayoR[6];uniform vec3 uRayoCol;
vec2 relampago(vec3 n){
  vec2 s=vec2(0.0);
  for(int i=0;i<6;i++){
    float I=uRayo[i].w;if(I<=0.002)continue;
    vec3 d=n-uRayo[i].xyz;float q=dot(d,d)/(uRayoR[i].x*uRayoR[i].x);
    if(q>18.0)continue;
    s+=I*vec2(exp(-q*3.0),exp(-q*0.42));
  }
  return s;
}
#endif
// Revelado: exposición, hombro suave sin virar el tono y conversión al espacio de salida
vec3 revela(vec3 c){
  c*=uExpo;
  float l=max(max(c.r,max(c.g,c.b)),1e-5);
  float f=l<0.55?l:0.55+0.45*(1.0-exp(-(l-0.55)/0.45));
  c*=f/l;
  c=mix(c,vec3(f),smoothstep(1.0,5.0,l)*0.5);
  c=linearToOutputTexel(vec4(c,1.0)).rgb;
  return max(c+(azar(gl_FragCoord.xy)-0.5)/255.0,0.0);
}
`;

const SUPERFICIE_FRAG = /* glsl */`
${PANT_COMUN}
uniform samplerCube uRelieve;uniform samplerCube uColor;
uniform float uListo;uniform vec3 uColMedio;
uniform vec4 uRel;      // amplitud real del relieve, nivel del mar, téxeles por radián, nivel medio
uniform vec4 uAire;     // espesor óptico, penumbra, luz ambiente, brillo del agua
uniform vec3 uOcaso;    // extinción rasante (tiñe la luz del amanecer)
uniform vec3 uCielo;
uniform vec3 uEmis;uniform vec3 uEmis2;uniform vec2 uEmisP; // incandescencia: color templado, color caliente, intensidad de cada uno
uniform float uCity;uniform float uCityThr;uniform vec3 uCityColor;uniform vec3 uCiuB;
uniform vec4 uMetal;    // metal, rugosidad, centelleo, iridiscencia
uniform vec4 uMetal2;   // translucidez, juego de color, entorno, lóbulo ancho
uniform vec4 uCompa;    // luz reflejada por el compañero: dirección (mundo) e intensidad
uniform vec3 uCompaCol;
#ifdef NUBES
uniform samplerCube uNubes;uniform float uCloudRel;uniform vec2 uNubS;
#endif
uniform mat4 modelMatrix;
float ggx(float nh,float a){float a2=a*a;float d=nh*nh*(a2-1.0)+1.0;return a2/(3.14159*d*d);}
float visi(float nl,float nv,float a){float a2=a*a;return 0.5/(nl*sqrt(nv*nv*(1.0-a2)+a2)+nv*sqrt(nl*nl*(1.0-a2)+a2)+1e-4);}
vec3 arco(float t){return 0.5+0.5*cos(6.28318*(t+vec3(0.0,0.33,0.67)));}
// Entorno inventado para que los metales y vidrios tengan algo que reflejar
vec3 entorno(vec3 d){
  vec3 w=normalize(mat3(modelMatrix)*d);
  float b=exp(-cuad(dot(w,normalize(vec3(0.35,0.86,-0.36)))*2.4));
  float c=0.5+0.5*sin(w.x*5.0+sin(w.y*7.0)*1.3)*sin(w.z*4.0+w.y*3.0);
  return vec3(0.008,0.007,0.016)+vec3(0.20,0.155,0.29)*b*(0.30+0.95*c)+vec3(0.03,0.045,0.075)*smoothstep(0.0,1.0,w.y);
}
#ifdef DETALLE
// Ruido de gradiente barato para cuando la cámara se acerca más que los mapas
vec4 ruidoD(vec3 x){
  vec3 i=floor(x),f=fract(x);vec3 u=f*f*f*(f*(f*6.0-15.0)+10.0),du=30.0*f*f*(f*(f-2.0)+1.0);
  float a=azar33(i).x,b=azar33(i+vec3(1,0,0)).x,c=azar33(i+vec3(0,1,0)).x,d=azar33(i+vec3(1,1,0)).x;
  float e=azar33(i+vec3(0,0,1)).x,g=azar33(i+vec3(1,0,1)).x,h=azar33(i+vec3(0,1,1)).x,k=azar33(i+vec3(1,1,1)).x;
  float k0=a,k1=b-a,k2=c-a,k3=e-a,k4=a-b-c+d,k5=a-c-e+h,k6=a-b-e+g,k7=-a+b+c-d+e-g-h+k;
  return vec4(k0+k1*u.x+k2*u.y+k3*u.z+k4*u.x*u.y+k5*u.y*u.z+k6*u.z*u.x+k7*u.x*u.y*u.z,
    du*vec3(k1+k4*u.y+k6*u.z+k7*u.y*u.z,k2+k5*u.z+k4*u.x+k7*u.z*u.x,k3+k6*u.x+k5*u.y+k7*u.x*u.y));
}
#endif
void main(){
  vec3 n=normalize(vObj),L=normalize(vLuz),V=normalize(vCam-n);
  vec4 R=textureCube(uRelieve,n);vec4 C=textureCube(uColor,n);
  vec3 alb=mix(uColMedio,C.rgb*C.rgb,uListo);float m=C.a*uListo;
  float hz=dot(n,L);
  float agua=0.0;
#ifdef HAY_MAR
  agua=smoothstep(uRel.y+0.004,uRel.y-0.004,R.a)*uListo*step(0.6,m);
#endif
  vec3 g=R.xyz-n*dot(R.xyz,n);
  float am=uRel.x*uListo*(1.0-agua);
#ifdef DETALLE
  {
    float px=max(length(dFdx(n)),length(dFdy(n)));
    float k=smoothstep(1.1,0.35,px*uRel.z)*uListo;
    if(k>0.0){
      vec4 d1=ruidoD(n*uRel.z*0.55),d2=ruidoD(n*uRel.z*1.25+7.0);
      g+=(d1.yzw*0.55*1.0+d2.yzw*1.25*0.45)*uRel.z*k*0.010*(0.6+min(length(g)*0.15,1.6))/max(uRel.x*20.0,0.35);
      alb*=1.0+k*((d1.x-0.5)*0.30+(d2.x-0.5)*0.18)*(1.0-agua);
      g-=n*dot(g,n);
    }
  }
#endif
  vec3 N=normalize(n-g*am);
  float nl=max(dot(N,L),0.0),nv=clamp(dot(N,V),0.03,1.0);
  // Luz: extinción rasante y penumbra
  vec3 sol=uLightColor*OCASO(hz);
  float dia=smoothstep(-0.015-uAire.y,0.04+uAire.y,hz);
  float so=eclipse(vW)*sombraAnillos(vW);
#ifdef SOMBRAS
  if(hz>-0.02&&hz<0.72&&uListo>0.5){
    vec3 Lt=L-n*hz;float lt=max(length(Lt),1e-3);Lt/=lt;float ta=max(hz,0.0)/lt;
    float s=2.2/uRel.z+0.004,ss=1.0;float h0=max(R.a,uRel.y);
    for(int i=0;i<8;i++){
      float hq=textureLod(uRelieve,n+Lt*s,float(i)*0.35).a;
      float e=(max(hq,uRel.y)-h0)*uRel.x-(s*ta+0.5*s*s);
      ss=min(ss,1.0-smoothstep(-0.10,0.16,e/s));
      s*=1.52;
    }
    so*=mix(1.0,ss,smoothstep(0.72,0.5,hz));
  }
#endif
#ifdef NUBES
  {
    vec3 q=giraY(normalize(n+(L-n*hz)*uNubS.y/max(hz,0.25)),uCloudRel);
    vec4 cn=textureCube(uNubes,q);
    so*=1.0-uNubS.x*sat(cn.r*0.9+cn.g*0.25+cn.a*0.6)*smoothstep(-0.05,0.25,hz);
  }
#endif
  float luz=nl*dia*so;
  vec3 amb=uCielo*(uAire.z*smoothstep(-0.25,0.5,hz)*so)+vec3(0.0045,0.0045,0.0075);
  vec3 lit=alb*(sol*luz*1.12+amb);
  vec3 H=normalize(L+V);float nh=sat(dot(N,H)),vh=sat(dot(V,H));
  float noche=1.0-smoothstep(-0.14,0.10,hz);
#ifdef MINERAL
  {
    float met=uMetal.x*m;float ru=mix(0.92,uMetal.y,m);
    vec3 F0=mix(vec3(0.045),alb,met);
    float a1=max(ru*ru,0.003);
    float fv=pow(1.0-vh,5.0);
    vec3 sp=(F0+(1.0-F0)*fv)*ggx(nh,a1)*visi(max(nl,0.02),nv,a1)*3.14159;
    vec3 Rf=reflect(-V,N);
    float fe=pow(1.0-nv,5.0);
    // El reflejo: cielo inventado y el resplandor ancho de la estrella (es lo que hace que parezca metal)
    float rl=max(dot(Rf,L),0.0);float dentro=so*smoothstep(-0.22,0.16,hz);
    vec3 en=(entorno(Rf)*uMetal2.z*mix(1.0,0.45,ru)+sol*uMetal2.w*(pow(rl,mix(10.0,2.2,ru))*0.9+0.10*luz)*dentro)*(F0+(max(vec3(1.0-ru),F0)-F0)*fe)*mix(0.2,1.0,m);
    lit=alb*(1.0-met)*(sol*luz*1.12+amb)+min(sp,vec3(30.0))*sol*luz*1.12+en*(0.30+0.70*max(dia,0.25));
    if(uMetal2.x>0.0){
      // Translúcido: la luz entra, rebota y sale teñida por el borde
      float en2=sat((hz+0.55)/1.55);
      float bo=pow(1.0-sat(dot(n,V)),2.5);
      float tr=pow(max(dot(-V,L),0.0),3.0);
      lit+=alb*uLightColor*uMetal2.x*so*(en2*en2*0.55*mix(vec3(1.0),alb*1.6,0.6)+bo*(0.35*en2+1.6*tr));
    }
    if(uMetal2.y>0.0){
      // Juego de color: el tono depende de la faceta y del ángulo
      float an=dot(N,V)*2.3+dot(N,L)*1.3;
      lit+=arco(an+lum(C.rgb)*5.0)*(0.35+0.65*alb)*uMetal2.y*m*sol*(pow(nh,5.0)*0.9+0.30*luz);
    }
    if(uMetal.w>0.0)lit*=mix(vec3(1.0),0.45+1.1*arco(nv*1.25+lum(alb)*0.6),uMetal.w*m);
    if(uMetal.z>0.0){
      // Gema: cada faceta refleja por dentro en tres direcciones propias; las que apuntan a la estrella se encienden
      vec3 br=vec3(0.0),fu=vec3(0.0),am2=vec3(0.0);
      for(int i=0;i<3;i++){
        vec3 j=sin(N.yzx*(9.0+float(i)*4.0)+N.zxy*7.0+float(i)*2.1)*0.5;
        vec3 rf=reflect(-V,normalize(N+j*1.15));
        float q=max(dot(rf,L),0.0);
        br+=pow(q,6.0);am2+=entorno(rf);
        fu+=pow(max(vec3(dot(rf,normalize(L+j*0.12)),q,dot(rf,normalize(L-j*0.12))),0.0),vec3(90.0));
      }
      lit+=((alb*0.75+0.12)*br*0.60+fu*1.5)*uMetal.z*m*sol*(so*smoothstep(-0.25,0.08,hz))+am2*alb*uMetal.z*0.5*m*(0.35+0.65*dia);
    }
  }
#else
  {
    // Agua y hielo: brillo del sol y reflejo del cielo
    float a1=mix(0.30,0.105,agua);
    float F=0.02+0.98*pow(1.0-vh,5.0);
    float sp=F*ggx(nh,a1)*visi(max(nl,0.02),nv,a1)*3.14159*(agua>0.5?uAire.w:m*1.6);
    lit+=sol*min(sp,1.9)*luz*1.15;
    lit+=uCielo*agua*(0.02+0.6*pow(1.0-nv,4.0))*dia*so*uAire.z*6.0;
  }
#endif
#ifdef LAVA
  {
    float x=m*(0.90+0.10*sin(uTime*0.55+C.r*60.0+n.x*9.0+n.y*7.0));
    lit=mix(lit,lit*0.6,m);
    lit+=(uEmis*pow(x,1.6)*uEmisP.x+uEmis2*pow(x,4.0)*uEmisP.y)*(0.66+0.34*noche);
  }
#endif
#ifdef CIUDAD
  {
    // cada barrio tiene su color de farolas
    float t=0.5+0.5*sin(n.x*17.0+2.0*sin(n.y*13.0+n.z*5.0))*sin(n.z*15.0+2.0*sin(n.x*11.0-n.y*7.0));
    vec3 cc=mix(uCityColor,uCiuB,0.12+0.76*smoothstep(0.25,0.85,t+0.35*(m-0.5)));
    lit+=cc*(m*m*1.5+pow(m,6.0)*1.6)*uCity*(noche+0.015);
  }
#endif
  if(uCompa.w>0.0){
    vec3 Lc=normalize(uCompa.xyz*mat3(modelMatrix));
    lit+=alb*uCompaCol*uCompa.w*max(dot(N,Lc),0.0)*(1.0-0.8*dia);
  }
  gl_FragColor=vec4(revela(lit),1.0);
}`;

const GAS_PANT_FRAG = /* glsl */`
${PANT_COMUN}
${BANDAS_GLSL}
uniform samplerCube uColor;uniform float uListo;uniform vec3 uColMedio;
uniform vec4 uAire;uniform vec3 uOcaso;uniform vec3 uCielo;
uniform vec3 uEmis;uniform vec3 uEmis2;uniform vec2 uEmisP;
uniform vec4 uCompa;uniform vec3 uCompaCol;
uniform vec4 uGiro;     // amplitud y ritmo del viento zonal, relieve de nubes, -
uniform vec4 uVort[8];uniform int uVortN;
uniform mat4 modelMatrix;
vec4 capa(vec3 n){
#ifdef VIENTO
  float a=chorro(bandaDe(n),n.y)*uGiro.x;
  for(int i=0;i<8;i++){
    if(i>=uVortN)break;
    vec4 k=uVort[i];vec3 dv=n-k.xyz;float R=abs(k.w);
    a*=smoothstep(0.9,2.0,sqrt((dv.x*dv.x+dv.z*dv.z)*0.32+dv.y*dv.y)/R);
  }
  float T=uTime*uGiro.y,p0=fract(T),p1=fract(T+0.5);
  return mix(textureCube(uColor,giraY(n,a*(p1-0.5))),textureCube(uColor,giraY(n,a*(p0-0.5))),1.0-abs(2.0*p0-1.0));
#else
  return textureCube(uColor,n);
#endif
}
void main(){
  vec3 n=normalize(vObj),L=normalize(vLuz),V=normalize(vCam-n);
  vec4 C=capa(n);
  vec3 alb=mix(uColMedio,C.rgb*C.rgb,uListo);
  float hz=dot(n,L),nv=sat(dot(n,V));
  vec3 Lt=L-n*hz;
  // las nubes abultan poco y a lo grande: con el detalle fino el gas parecía de yeso
  float a1=textureCube(uColor,n,2.6).a,a2=textureCube(uColor,normalize(n+Lt*0.012)).a,a3=textureCube(uColor,normalize(n+Lt*0.045),2.6).a;
  float re=clamp((C.a-a2)*0.55+(a1-a3)*1.7,-0.6,0.6)*uGiro.z*uListo;
  vec3 sol=uLightColor*OCASO(hz);
  float so=eclipse(vW)*sombraAnillos(vW);
  float dia=smoothstep(-0.12,0.30,hz)*pow(max(hz*0.92+0.08,0.0),0.85);
  float li=dia*so*(1.0+re*smoothstep(0.0,0.35,hz)*(1.6-hz));
  vec3 lit=alb*(sol*li*0.88*mix(0.62,1.0,pow(nv,0.45))+uCielo*0.012*smoothstep(-0.3,0.3,hz)+vec3(0.004,0.004,0.007));
  float noche=1.0-smoothstep(-0.16,0.10,hz);
#ifdef TERMICO
  {
    // la noche brilla por los claros entre nubes oscuras
    float ca=smoothstep(0.66,0.26,C.a);
    lit+=(uEmis*(0.04+0.80*pow(ca,1.5))*uEmisP.x+uEmis2*pow(ca,4.0)*0.55*uEmisP.y)*(0.10+0.90*noche)*uListo;
  }
#endif
#ifdef RAYOS
  {
    vec2 r=relampago(n);
    float tx=0.35+1.3*sat(C.a+(C.a-a3)*2.0);
    lit+=uRayoCol*(r.x*1.5*tx+r.y*0.22*tx*tx)*(0.12+0.88*noche);
  }
#endif
  if(uCompa.w>0.0)lit+=alb*uCompaCol*uCompa.w*max(dot(n,normalize(uCompa.xyz*mat3(modelMatrix))),0.0)*noche;
  gl_FragColor=vec4(revela(lit),1.0);
}`;

const NUBES_PANT_FRAG = /* glsl */`
${PANT_COMUN}
uniform samplerCube uNubes;uniform float uListo;
uniform vec3 uNubA;uniform vec3 uNubB;uniform vec3 uPolvo;
uniform vec4 uNubP;     // opacidad, relieve, viento zonal, opacidad de cirros
uniform vec4 uAire;uniform vec3 uOcaso;uniform vec3 uCielo;
uniform vec4 uCompa;uniform vec3 uCompaCol;
uniform mat4 modelMatrix;
vec4 lee(vec3 n){
#ifdef VIENTO
  float a=uNubP.z*(1.0-2.4*exp(-n.y*n.y*9.0)+0.9*exp(-cuad((abs(n.y)-0.62)*5.0)));
  float T=uTime*0.021,p0=fract(T),p1=fract(T+0.5);
  return mix(textureCube(uNubes,giraY(n,a*(p1-0.5))),textureCube(uNubes,giraY(n,a*(p0-0.5))),1.0-abs(2.0*p0-1.0));
#else
  return textureCube(uNubes,n);
#endif
}
void main(){
  vec3 n=normalize(vObj),L=normalize(vLuz),V=normalize(vCam-n);
  vec4 A=lee(n)*uListo;
  float hz=dot(n,L),nv=sat(dot(n,V));
  vec3 Lt=L-n*hz;
  float d1=textureCube(uNubes,normalize(n+Lt*0.007)).r,d2=textureCube(uNubes,normalize(n+Lt*0.020)).r,d3=textureCube(uNubes,normalize(n+Lt*0.045)).r;
  float ab=(d1*0.45+d2*0.33+d3*0.22)*uListo-A.r;
  float re=clamp(1.0-ab*uNubP.y*(1.55-hz),0.35,1.45);
  vec3 sol=uLightColor*OCASO(hz+0.02);
  float so=eclipse(vW)*sombraAnillos(vW);
  float dia=smoothstep(-0.10,0.22,hz)*(0.25+0.75*pow(max(hz,0.0),0.7));
  vec3 base=mix(uNubA,uNubB,sat(A.b*0.75));
  float den=A.r*uNubP.x,cir=A.g*uNubP.w,pol=A.a;
  float a=1.0-(1.0-den)*(1.0-cir*0.55);
  vec3 c=mix(uNubA,base*re,den/max(a,0.02))*(sol*dia*so*0.95+uCielo*0.03*smoothstep(-0.25,0.3,hz)*so+vec3(0.004,0.004,0.007));
  if(pol>0.0){
    vec3 cp=uPolvo*(sol*dia*so*1.05+vec3(0.004));
    float ap=pol*0.88;
    c=(cp*ap+c*a*(1.0-ap*0.7))/max(ap+a*(1.0-ap*0.7),0.02);a=1.0-(1.0-a)*(1.0-ap);
  }
  a*=mix(1.0,1.0-pow(1.0-nv,3.0)*0.35,0.6);
  float noche=1.0-smoothstep(-0.14,0.08,hz);
  if(uCompa.w>0.0)c+=uNubA*uCompaCol*uCompa.w*max(dot(n,normalize(uCompa.xyz*mat3(modelMatrix))),0.0)*noche;
  vec3 o=revela(c)*a;
#ifdef RAYOS
  {
    vec2 r=relampago(n);
    float tx=(0.18+0.95*A.r)*(0.65+1.1*sat(0.4+(A.r-d2)*2.2));
    vec3 e=uRayoCol*(r.x*1.7*tx+r.y*0.26*tx)*(0.10+0.90*noche);
    o+=revela(e)*step(0.002,r.x+r.y);
    a=max(a,sat(lum(e))*0.6);
  }
#endif
  gl_FragColor=vec4(o,a);
}`;

/* ---------- Atmósfera: dispersión simple integrada por el rayo ---------- */

const AIRE_VERT = /* glsl */`
uniform vec3 uLightDir;
varying vec3 vP;varying vec3 vCam;varying vec3 vLuz;varying vec3 vW;
void main(){
  vP=position;vLuz=uLightDir*mat3(modelMatrix);
  vCam=(inverse(modelMatrix)*vec4(cameraPosition,1.0)).xyz;
  vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const AIRE_FRAG = /* glsl */`
uniform vec3 uLightColor;uniform float uExpo;
uniform vec3 uDisp;     // color de dispersión × intensidad
uniform vec3 uExt;      // extinción de la luz del sol por columna vertical (da el color del ocaso)
uniform vec3 uExtV;     // extinción hacia el ojo por columna vertical
uniform vec4 uAtm;      // 1/altura de escala, radio exterior, asimetría, opacidad
uniform vec3 uMie;      // halo hacia el sol
uniform vec4 uCapa[4];uniform vec3 uCapaC[4];uniform int uCapaN; // altura, grosor, intensidad, 0 bruma / 1 brillo nocturno
varying vec3 vP;varying vec3 vCam;varying vec3 vLuz;varying vec3 vW;
float azar(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// Columna de aire hacia el sol (aproximación de Chapman, C. Schüler)
float chap(float X,float h,float c){
  float k=sqrt(X+h);
  if(c>=0.0)return k/(k*c+1.0)*exp(-h);
  float x0=sqrt(max(1.0-c*c,0.0))*(X+h);float k0=sqrt(max(x0,0.0));
  return min(2.0*k0*exp(min(X-x0,40.0))-k/(1.0-k*c)*exp(-h),1e6);
}
// Sombra del propio planeta: el rayo de sol pasa si su punto más bajo queda por encima del suelo
float sombraP(float X,float h,float c){
  return smoothstep(-0.5,1.1,c>=0.0?h+0.5*c*c*X:sqrt(max(1.0-c*c,0.0))*(X+h)-X);
}
void main(){
  vec3 ro=vCam,rd=normalize(vP-vCam),L=normalize(vLuz);
  // Lo que mide un píxel en el borde del planeta: de lejos, el aire y sus capas son más finos que él y saldrían a puntos
  float bo=length(cross(ro,rd)),px=length(vec2(dFdx(bo),dFdy(bo)));
  float b=dot(ro,rd),r2=dot(ro,ro);
  float da=b*b-r2+uAtm.y*uAtm.y;if(da<=0.0)discard;
  float sa=sqrt(da);float t0=max(-b-sa,0.0),t1=-b+sa;
  float dp=b*b-r2+1.0;bool suelo=false;
  if(dp>0.0){float tp=-b-sqrt(dp);if(tp>0.0){t1=tp;suelo=true;}}
  float X=min(uAtm.x,1.0/max(px,1e-6)),Xn=X/(1.0-exp((1.0-uAtm.y)*X));float od=0.0;vec3 su=vec3(0.0);
  for(int i=0;i<PASOS;i++){
    float s=(float(i)+0.5)/float(PASOS);float t,dt;
    if(suelo){float u=1.0-s;t=t1-(t1-t0)*u*u;dt=(t1-t0)*2.0*u/float(PASOS);}
    else{float v=2.0*s-1.0;float ha=0.5*(t1-t0);t=t0+ha+ha*v*abs(v);dt=ha*4.0*abs(v)/float(PASOS);}
    vec3 p=ro+rd*t;float r=length(p);float h=max(r-1.0,0.0)*X;
    float de=exp(-h)*dt*Xn;float mu=dot(p,L)/r;
    vec3 vis=exp(-uExtV*(od+0.5*de));
    vec3 tr=exp(-uExt*chap(X,h,mu))*sombraP(X,h,mu);
    // luz de crepúsculo: algo de dispersión múltiple
    tr=(tr+0.05*smoothstep(-0.13,0.22,mu))*vis;
    su+=de*tr;od+=de;
  }
  // el rayo que pasa rozando cruza el doble de aire que el que toca suelo: en el píxel del borde se pasa de uno a otro sin salto
  float lej=clamp((bo-1.0)/max(px,1e-6)+0.5,0.0,1.0);lej=suelo?1.0+lej:0.5+0.5*lej;su*=lej;od*=lej;
  // mirando hacia abajo hay poco aire por medio: los colores del suelo llegan limpios y el velo queda para el borde
  float vel=suelo?mix(0.40,1.0,max(smoothstep(1.2,6.5,od),step(1.2,uAtm.w))):1.0;su*=vel;od*=vel;
  float cs=dot(rd,L);float g=uAtm.z;
  float pR=0.75*(1.0+cs*cs);float pM=(1.0-g*g)/pow(max(1.0+g*g-2.0*g*cs,1e-3),1.5)*0.16;
  vec3 c=uLightColor*su*(uDisp*pR+uMie*pM);
  float a=1.0-exp(-dot(uExtV,vec3(0.333))*od*uAtm.w);
  if(uCapaN>0){
    float rm=suelo?0.0:bo;
    vec3 pm=normalize(ro+rd*max(-b,0.0));float hz=dot(pm,L);
    float dia=smoothstep(-0.18,0.22,hz),noc=smoothstep(0.12,-0.22,hz);
    for(int i=0;i<4;i++){
      if(i>=uCapaN)break;
      vec4 k=uCapa[i];float an=sqrt(k.y*k.y+0.6*px*px),x=(rm-1.0-k.x)/an;
      float br=(exp(-x*x)+0.20*exp(x*0.16)*step(x,0.0)*step(0.5,rm))*k.y/an;
      c+=uCapaC[i]*k.z*br*(k.w>0.5?vec3(noc):uLightColor*dia*(0.5+pM*1.2));
    }
  }
  c*=uExpo;float l=max(max(c.r,max(c.g,c.b)),1e-5);
  float f=l<0.5?l:0.5+0.5*(1.0-exp(-(l-0.5)/0.5));c*=f/l;
  c=linearToOutputTexel(vec4(c,1.0)).rgb;
  c+=(azar(gl_FragCoord.xy)-0.5)/255.0*step(0.004,l);
  gl_FragColor=vec4(max(c,0.0),clamp(max(a,f*0.35),0.0,1.0));
}`;

/* ---------- Anillos ---------- */

const ANILLO_VERT = /* glsl */`
varying vec3 vLocal;varying vec3 vW;
void main(){vLocal=position;vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const ANILLO_FRAG = /* glsl */`
uniform sampler2D uT;uniform vec3 uR;uniform float uMitad;uniform vec3 uC;uniform float uRad;uniform vec3 uN;
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uExpo;uniform float uTime;uniform vec4 uArco;
varying vec3 vLocal;varying vec3 vW;
float azar(vec2 p){vec3 q=fract(vec3(p.xyx)*0.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float ruido(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(azar(i),azar(i+vec2(1,0)),f.x),mix(azar(i+vec2(0,1)),azar(i+vec2(1,1)),f.x),f.y);}
void main(){
  vec3 V=normalize(cameraPosition-vW);
  // Mitad de atrás antes que la atmósfera y mitad de delante después
  float lado=dot(vW-uC,normalize(cameraPosition-uC));
  if(lado*uMitad<0.0)discard;
  float r=length(vLocal.xy);float t=(r-uR.x)/(uR.y-uR.x);
  if(t<0.0||t>1.0)discard;
  vec4 T=texture2D(uT,vec2(t,0.5));
  float an=atan(vLocal.y,vLocal.x);
  float px=fwidth(r);
  float gr=mix(1.0,0.72+0.56*ruido(vec2(r*420.0,an*26.0)),smoothstep(0.004,0.0012,px));
  float ro=T.a*uR.z*gr;
  if(uArco.w>0.0){float k=0.0;for(int i=0;i<3;i++){float d=abs(mod(an-uArco[i]-uTime*0.01+3.14159,6.28318)-3.14159);k=max(k,smoothstep(0.42,0.0,d));}ro*=mix(1.0,0.12+1.3*k,uArco.w);}
  vec3 L=normalize(uLightDir);float cL=dot(uN,L),cV=dot(uN,V);
  float a=1.0-exp(-ro*1.6/max(abs(cV),0.18));
  // Mismo lado que el sol: refleja; al otro lado: la luz se filtra
  float tau=ro*1.6/max(abs(cL),0.12);
  float mismo=step(0.0,cL*cV);
  float cs=dot(-V,L);
  float re=(1.0-exp(-tau))*(0.62+0.38*max(-cs,0.0));
  float tr=exp(-tau*0.8)*(1.0-exp(-tau))*1.9;
  float fw=pow(max(cs,0.0),10.0)*1.5*exp(-ro);
  float li=mix(tr*0.85,re,mismo)*(0.45+0.55*smoothstep(0.0,0.35,abs(cL)))+fw;
  vec3 oc=vW-uC;float bb=dot(oc,L);float d=sqrt(max(dot(oc,oc)-bb*bb,0.0));
  float so=bb<0.0?smoothstep(uRad*0.97,uRad*1.03,d):1.0;
  vec3 c=T.rgb*T.rgb*uLightColor*(li*so*1.5+0.006);
  c*=uExpo;float l=max(max(c.r,max(c.g,c.b)),1e-5);float f=l<0.55?l:0.55+0.45*(1.0-exp(-(l-0.55)/0.45));c*=f/l;
  gl_FragColor=vec4(linearToOutputTexel(vec4(c,1.0)).rgb*a,a);
}`;

/* ---------- Auroras: cortinas alrededor de los polos ---------- */

const RUIDO_LIGERO = /* glsl */`
float hs(vec3 p){p=fract(p*0.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);
  return mix(mix(mix(hs(i),hs(i+vec3(1,0,0)),f.x),mix(hs(i+vec3(0,1,0)),hs(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hs(i+vec3(0,0,1)),hs(i+vec3(1,0,1)),f.x),mix(hs(i+vec3(0,1,1)),hs(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
// Se recorre el rayo por la cáscara de aire: así las cortinas tienen altura de verdad vistas desde cualquier lado
const AURORA_VERT = /* glsl */`
uniform vec3 uLightDir;
varying vec3 vO;varying vec3 vCam;varying vec3 vL;
void main(){
  vO=position;
  vCam=(inverse(modelMatrix)*vec4(cameraPosition,1.0)).xyz;
  vL=normalize(transpose(mat3(modelMatrix))*uLightDir);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
}`;
const AURORA_FRAG = /* glsl */`
uniform float uTime;uniform vec3 uColA;uniform vec3 uColB;uniform float uInt;
uniform vec4 uAur;      // colatitud, amplitud de las ondas, altura, semilla
varying vec3 vO;varying vec3 vCam;varying vec3 vL;
${RUIDO_LIGERO}
void main(){
  vec3 rd=vO-vCam;float px=max(length(dFdx(vO)),length(dFdy(vO)));float D=length(rd);rd/=D;
  float b=dot(vCam,rd),cc=dot(vCam,vCam),R1=1.0+uAur.z;
  float q=b*b-cc+R1*R1;if(q<=0.0)discard;q=sqrt(q);
  float t0=max(-b-q,0.0),t1=-b+q,s=b*b-cc+1.0;
  if(s>0.0){float g=-b-sqrt(s);if(g>0.0)t1=min(t1,g);}
  float dt=(t1-t0)/float(PASOS);
  float j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))));
  vec3 sum=vec3(0.0);float se=uAur.w,t=uTime;
  for(int i=0;i<PASOS;i++){
    vec3 p=vCam+rd*(t0+dt*(float(i)+j));float r=length(p);vec3 d=p/r;
    float h=(r-1.0)/uAur.z;
    float noche=smoothstep(0.04,-0.24,dot(d,vL));
    float co=acos(clamp(d.y,-1.0,1.0)),z0=co-uAur.x;
    if(noche<=0.0||abs(z0)>uAur.y*1.7+0.16)continue;
    float a=atan(d.z,d.x);
    // pliegues: el propio óvalo se retuerce, y las cortinas se rizan sobre sí mismas
    float a2=a+0.10*sin(co*31.0+3.0*a+se+t*0.05)+0.045*sin(co*67.0-7.0*a+t*0.08);
    float w=0.62*sin(a2+se)+0.42*sin(2.0*a2+se*2.3+t*0.020)+0.28*sin(3.0*a2-se*1.7-t*0.031);
    float pl=0.5+0.5*sin(2.0*a2+se*3.1+t*0.013);
    w+=pl*(0.22*sin(7.0*a2+se*5.0+t*0.07)+0.15*sin(13.0*a2-se*2.0-t*0.11)+0.08*sin(23.0*a2+se+t*0.16));
    float x=z0-w*uAur.y;
    // ancho aparente: nunca más fino que el paso ni que el píxel, así no hay grano ni líneas sueltas
    float cv=dot(rd,d),la=dt*sqrt(max(1.0-cv*cv,0.0))*0.62;float e2=la*la+px*px;
    float P=0.0;
    for(int k=0;k<3;k++){
      float fk=float(k);
      float w0=0.0065+0.004*fk;float we=sqrt(w0*w0+e2);
      float xk=x-(fk-0.7)*(0.040+0.022*sin(3.0*a+se*4.0+fk*2.1+t*0.05));
      float br=smoothstep(0.15,0.75,0.5+0.5*sin(a*(2.0+fk)+se*(3.0+fk)+t*0.03*(1.0-fk)));
      P+=w0/we*exp(-xk*xk/(we*we))*br*(1.0-0.22*fk);
    }
    // rayos verticales que recorren las cortinas
    vec3 c3=vec3(cos(a2),sin(a2),0.0);
    float f1=smoothstep(0.030,0.008,la+px),f2=smoothstep(0.012,0.003,la+px);
    float ra=mix(0.5,vn(c3*26.0+vec3(se,t*0.12,x*9.0)),f1)*0.6+mix(0.5,vn(c3*78.0+vec3(t*0.25,se,x*14.0)),f2)*0.4;
    float alto=0.55+0.75*ra;
    float pe=smoothstep(0.10,0.17,h)*exp(-max(h-0.17,0.0)*4.2/alto)*smoothstep(1.0,0.75,h);
    float dif=exp(-x*x/0.0060)*0.030*smoothstep(0.08,0.25,h)*smoothstep(0.9,0.4,h);
    vec3 col=mix(uColA,uColB,smoothstep(0.24,0.72,h/alto*0.9));
    sum+=(col*P*pe*(0.25+1.7*ra*ra)+uColA*dif)*noche;
  }
  vec3 c=sum*dt*uInt*95.0;
  c=c/(1.0+0.35*max(c.r,max(c.g,c.b)));
  gl_FragColor=vec4(linearToOutputTexel(vec4(min(c,vec3(1.0)),1.0)).rgb,1.0);
}`;

/* ---------- Penachos de géiseres y volcanes ---------- */

// Tipos: 0 géiser y 2 columna de un volcán (láminas que miran a la cámara); 1 paraguas (una cúpula de verdad, que se ve bien desde cualquier lado)
const PENACHO_VERT = /* glsl */`
attribute vec4 aDir;attribute vec4 aP;  // dirección + semilla; alto, ancho, tipo, fase
uniform vec3 uLightDir;
varying vec2 vQ;varying vec4 vP;varying float vL;varying float vC;varying float vFw;varying vec3 vNp;varying vec3 vVp;
void main(){
  vec3 d=normalize(aDir.xyz);
  vec3 W0=(modelMatrix*vec4(d*0.996,1.0)).xyz;vec3 N=normalize(mat3(modelMatrix)*d);
  float s=length(modelMatrix[0].xyz);
  vec3 V=normalize(cameraPosition-W0);
  vec3 S=cross(N,V);float sl=length(S);S/=max(sl,1e-3);
  vec3 L=normalize(uLightDir);
  vL=smoothstep(-0.32,0.12,dot(N,L));vC=smoothstep(0.12,0.55,sl);
  vFw=pow(max(dot(-V,L),0.0),4.0);
  vec3 p;vNp=N;
  if(aP.z>0.5&&aP.z<1.5){
    // lo que sube y cae forma una parábola: position.x es la vuelta y position.y la distancia al centro
    float r=position.y;vec3 T=normalize(cross(N,abs(N.y)<0.9?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0))),R=T*cos(position.x)+cross(N,T)*sin(position.x);
    float rs=r*aP.y;p=W0+(N*((1.0-r*r)*aP.x-0.5*rs*rs)+R*rs)*s;vNp=normalize(N+R*(2.0*r*aP.x/aP.y));vC=mix(0.30,1.0,smoothstep(0.55,1.0,sl));
  }else p=W0+(N*position.y*aP.x+S*position.x*aP.y)*s;
  vQ=position.xy;vP=vec4(aDir.w,aP.z,aP.w,0.0);vVp=cameraPosition-p;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0);
}`;
const PENACHO_FRAG = /* glsl */`
uniform float uTime;uniform vec3 uCol;uniform vec3 uLightColor;uniform float uInt;
varying vec2 vQ;varying vec4 vP;varying float vL;varying float vC;varying float vFw;varying vec3 vNp;varying vec3 vVp;
${RUIDO_LIGERO}
void main(){
  float x=vQ.x,y=clamp(vQ.y,0.0,1.0),i;float t=uTime*0.35+vP.z*9.0;
  if(vP.y<0.5){
    // Géiser: chorro estrecho que se abre y se deshace
    float w=0.05+0.62*pow(y,1.35),q=x/w;
    float n=vn(vec3(x*7.0/w*0.3,y*6.0-t*2.2,vP.x*50.0))*0.6+vn(vec3(x*20.0,y*15.0-t*4.0,vP.x*31.0))*0.4;
    i=exp(-q*q*2.4)*pow(1.0-y,1.5)*smoothstep(0.0,0.03,y)*(0.45+1.0*n);
  }else if(vP.y<1.5){
    // Paraguas: una cáscara fina de polvo. Brilla donde se mira de canto y se deshace antes de tocar el suelo
    float f=abs(dot(normalize(vNp),normalize(vVp)));vec2 c=vec2(cos(x),sin(x));
    float n=vn(vec3(c*4.5,y*2.6-t*1.5+vP.x*50.0))*0.6+vn(vec3(c*11.0,y*5.0-t*2.4+vP.x*31.0))*0.4;
    i=0.17*smoothstep(0.0,0.42,f)/(f+0.22)*(0.35+1.25*n)*smoothstep(1.0,0.50,y)*(0.45+0.55*smoothstep(0.0,0.45,y));
  }else{
    // Columna: el chorro que alimenta el paraguas
    float w=0.10+0.20*y,q=x/w,n=vn(vec3(x*9.0,y*7.0-t*3.0,vP.x*50.0));
    i=0.55*exp(-q*q*2.0)*smoothstep(0.0,0.10,y)*smoothstep(1.0,0.45,y)*(0.5+0.9*n);
  }
  i*=vC*uInt*(vL*(0.55+3.0*vFw)+0.015);
  gl_FragColor=vec4(linearToOutputTexel(vec4(min(uCol*uLightColor*i,vec3(1.0)),1.0)).rgb,1.0);
}`;

/* ---------- Efectos de los sistemas múltiples y las anomalías ---------- */

// Gas con forma: superficies huecas que se suman; de frente brillan y en el canto se deshacen
const GAS_VERT = /* glsl */`
attribute vec2 aU;      // avance a lo largo (0-1) y vuelta (radianes)
varying vec3 vN;varying vec3 vW;varying vec2 vU;varying vec3 vO;
void main(){vU=aU;vO=position;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const CORRIENTE_FRAG = /* glsl */`
uniform vec3 uColA;uniform vec3 uColB;uniform vec3 uLightColor;uniform float uTime;
uniform vec4 uFlu;      // intensidad, velocidad, filamentos, dureza del borde
uniform vec4 uPer;      // entrada (inicio, fin), caída, corte final
uniform float uSuelo;   // 1: el gas nace del planeta (centro en el origen, radio 1) y se funde con él
varying vec3 vN;varying vec3 vW;varying vec2 vU;varying vec3 vO;
${RUIDO_LIGERO}
void main(){
  float f=abs(dot(normalize(vN),normalize(cameraPosition-vW)));
  float u=vU.x;vec2 c=vec2(cos(vU.y),sin(vU.y));
  float t=uTime*uFlu.y;
  float a=vn(vec3(c*2.2,u*7.0-t))*0.55+vn(vec3(c*5.5,u*11.0-t*1.6+7.0))*0.30+vn(vec3(c*13.0,u*17.0-t*2.3))*0.15;
  a=mix(0.5,smoothstep(0.22,0.78,a),uFlu.z);
  float p=smoothstep(uPer.x,uPer.y,u)*exp(-max(u-uPer.y,0.0)*uPer.z)*smoothstep(1.0,uPer.w,u);
  vec3 col=mix(uColA,uColB,smoothstep(0.0,0.9,u));
  float i=pow(f,uFlu.w)*p*(0.35+1.3*a)*uFlu.x*mix(1.0,smoothstep(1.0,1.24,length(vO)),uSuelo);
  gl_FragColor=vec4(linearToOutputTexel(vec4(col*uLightColor*i,1.0)).rgb,1.0);
}`;
// Cinturón de nubes que comparten dos mundos en contacto
const CUELLO_FRAG = /* glsl */`
uniform vec3 uColA;uniform vec3 uColB;uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform float uExpo;
varying vec3 vN;varying vec3 vW;varying vec2 vU;varying vec3 vO;
${RUIDO_LIGERO}
void main(){
  vec3 N=normalize(vN);float f=dot(N,normalize(cameraPosition-vW));
  float x=vU.x*2.0-1.0;vec2 c=vec2(cos(vU.y+uTime*0.010),sin(vU.y+uTime*0.010));
  vec3 q=vec3(c*3.0,x*4.0);
  q+=(vec3(vn(q*1.3+3.0),vn(q*1.3+17.0),vn(q*1.3+31.0))-0.5)*1.4;
  float n=vn(q*vec3(1.0,1.0,1.6)+uTime*0.012)*0.5+vn(q*2.7)*0.27+vn(q*6.1)*0.15+vn(q*13.0)*0.08;
  float bor=1.0-abs(x);
  float a=smoothstep(0.30,0.62,n+0.60*bor-0.32)*smoothstep(0.0,0.30,bor);
  a*=mix(1.0,0.35,pow(1.0-clamp(f,0.0,1.0),3.0));
  float nl=dot(N,normalize(uLightDir));
  float li=smoothstep(-0.12,0.35,nl)*(0.30+0.70*max(nl,0.0));
  vec3 oc=mix(vec3(1.0,0.52,0.30),vec3(1.0),smoothstep(0.0,0.40,nl));
  vec3 col=mix(uColA,uColB,smoothstep(-0.7,0.7,x));
  vec3 l=col*uLightColor*oc*li*(0.62+0.55*n)*uExpo+col*0.004;
  l=l/(1.0+0.25*l);
  gl_FragColor=vec4(linearToOutputTexel(vec4(l,1.0)).rgb*a,a);
}`;
const DESTELLO_VERT = /* glsl */`
uniform float uPx;uniform float uTam;
void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=clamp(uTam*uPx*length(modelMatrix[0].xyz)/max(-mv.z,0.001),1.0,220.0);gl_Position=projectionMatrix*mv;}`;
const DESTELLO_FRAG = /* glsl */`
uniform vec3 uColor;uniform float uTime;
void main(){float r=length(gl_PointCoord-0.5)*2.0;if(r>1.0)discard;float a=exp(-r*r*7.0)*(1.0-r)*(0.42+0.05*sin(uTime*1.7));
  gl_FragColor=vec4(linearToOutputTexel(vec4(uColor*a,1.0)).rgb,1.0);}`;

/* ---------- Tráfico orbital de los mundos ciudad y estrellas fugaces ---------- */

const TRAFICO_VERT = /* glsl */`
attribute vec4 aO;attribute vec4 aP;   // eje de la órbita + radio; fase, velocidad, tamaño, tono
uniform float uTime;uniform float uPx;
varying float vT;varying float vB;
void main(){
  vec3 e=normalize(aO.xyz);vec3 u=normalize(cross(e,vec3(0.21,0.33,0.92))),w=cross(e,u);
  float a=aP.x+uTime*aP.y;
  vec3 p=(u*cos(a)+w*sin(a))*aO.w;
  vec4 mv=modelViewMatrix*vec4(p,1.0);
  float s=aP.z*uPx*length(modelMatrix[0].xyz)/max(-mv.z,0.001);
  // de lejos todas las luces caen en los mismos píxeles: cada una pierde brillo para que juntas no quemen
  gl_PointSize=clamp(s,1.0,7.0);vB=(0.35+0.65*min(s,1.0))*min(1.0,s*s*8.2);vT=aP.w;
  gl_Position=projectionMatrix*mv;
}`;
const TRAFICO_FRAG = /* glsl */`
uniform vec3 uColA;uniform vec3 uColB;varying float vT;varying float vB;
void main(){
  float r=length(gl_PointCoord-0.5)*2.0;if(r>1.0)discard;
  gl_FragColor=vec4(mix(uColA,uColB,vT)*pow(max(1.0-r,0.0),1.4)*vB,1.0);
}`;

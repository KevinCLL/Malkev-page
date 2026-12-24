// VERDALIA — mundo vivo exótico bajo una estrella dorada doble.
// Módulo procedural (Three.js r160). Sin imports: THREE se recibe como parámetro.
// Salida en HDR lineal (el tonemapping ACES + sRGB y el bloom los pone main).

// Direct3D (Chrome en Windows) copia el cuerpo de una función en cada sitio donde se llama, y el ruido es largo: aquí cada sombreador lo llama una sola vez, dentro de un
// bucle que recorre todos los puntos que necesita. Los bucles empiezan en uCero, un uniforme que siempre vale 0, para que el compilador no los despliegue.
const NOISE = /* glsl */`
uniform int uCero;
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float sq(float x){return x*x;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
// mismo ruido con gradiente analítico (evita 3 evaluaciones por diferencias finitas)
float snoiseG(vec3 v,out vec3 grad){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  vec4 m2=m*m; vec4 m4=m2*m2;
  vec4 px=vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3));
  vec4 tq=m2*m*px;
  grad=42.0*(-8.0*(tq.x*x0+tq.y*x1+tq.z*x2+tq.w*x3)+m4.x*p0+m4.y*p1+m4.z*p2+m4.w*p3);
  return 42.0*dot(m4,px);
}
vec3 uno3(int i){ return vec3(i==0,i==1,i==2); }
vec4 uno4(int i){ return vec4(i==0,i==1,i==2,i==3); }
// nº de octavas que el píxel puede resolver (con fundido suave de la última)
float lodOct(float freq,float pix,float omin,float omax){return clamp(log2(0.5/(freq*pix))+1.0,omin,omax);}
float hash13(vec3 p){p=fract(p*0.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 hash33(vec3 p){p=fract(p*vec3(0.1031,0.1030,0.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
// sombra suave de una esfera (centro c, radio r) sobre el punto p iluminado en dirección L
float sphereShadow(vec3 p,vec3 L,vec3 c,float r){
  vec3 v=c-p; float tca=dot(v,L); if(tca<0.0) return 1.0;
  float d=length(v-L*tca); float w=r*0.06+tca*0.0093;
  return smoothstep(r-w,r+w,d);
}
`;

// Campo de nubes compartido (superficie lo usa para sombras, la capa de nubes para dibujarlas)
const CLOUDS = /* glsl */`
const vec3 EJE[4]=vec3[4](vec3(0.7685,0.5206,0.3719),vec3(-0.5598,-0.3868,0.7328),vec3(-0.2768,0.5734,-0.7711),vec3(0.3707,-0.6567,-0.6567));
const vec2 GIRO[4]=vec2[4](vec2(4.2,34.0),vec2(-3.8,30.0),vec2(3.4,40.0),vec2(-3.0,36.0));   // fuerza y caída de cada ciclón
// densidad (sin recortar): ciclones con giro según hemisferio, flujo zonal y bandas climáticas
float cloudField(vec3 p,float t,float oct){
  vec3 q=p;
  for(int i=uCero;i<4;i++){ vec3 ax=EJE[i]; float a=GIRO[i].x*exp(-(1.0-dot(q,ax))*GIRO[i].y), co=cos(a), si=sin(a); q=q*co+cross(ax,q)*si+ax*dot(ax,q)*(1.0-co); }
  vec3 wv=vec3(0.0), s=q; float n=0.0,am=0.5;
  // 0-2: deformación · después, octavas bajas: sistemas nubosos; altas: turbulencia (bordes en coliflor, celdas de cúmulos)
  for(int i=uCero;i<11;i++){float fi=float(i-3); if(fi>=oct) break;
    if(i<3) s=q*1.7+(i==0?vec3(t,0.0,0.0):i==1?vec3(13.0,t,0.0):vec3(0.0,27.0,t)); else if(i==3) s=q*vec3(2.4,4.0,2.4)+0.38*wv;
    float v=snoise(s); if(i<3){ wv+=v*uno3(i); continue; }
    float k=am*clamp(oct-fi,0.0,1.0);
    n+=fi<0.5? k*v : k*(abs(v)*1.7-0.46);
    s=s*2.03+vec3(1.7,9.2,3.1); am*=0.5;}
  float al=abs(q.y);
  // ZCIT estrecha y nubosa, subtrópicos despejados, borrascas de latitudes medias
  float clim=0.24*exp(-sq(al/0.10))-0.17*exp(-sq((al-0.40)/0.13))+0.12*exp(-sq((al-0.70)/0.15));
  return n+clim+0.10*wv.x-0.09;
}
float cloudAlpha(vec3 p,float t,float oct){return smoothstep(0.05,0.21,cloudField(p,t,oct));}
`;

const ATMO_VERT = /* glsl */`
varying vec3 vWorld; varying vec3 vCenter;
void main(){
  vec4 w=modelMatrix*vec4(position,1.0); vWorld=w.xyz; vCenter=modelMatrix[3].xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;

const ATMO_FRAG = /* glsl */`
uniform vec3 uSun; uniform vec3 uSunCol;
uniform float uR,uRa,uH,uInt,uMie,uMieG,uIri,uTime;
uniform vec3 uScat,uCyan,uViolet,uPink,uAirglow;
varying vec3 vWorld; varying vec3 vCenter;
vec2 raySphere(vec3 ro,vec3 rd,float r){
  float b=dot(ro,rd); float c=dot(ro,ro)-r*r; float h=b*b-c;
  if(h<0.0) return vec2(-1.0); h=sqrt(h); return vec2(-b-h,-b+h);
}
void main(){
  vec3 ro=cameraPosition-vCenter; vec3 rd=normalize(vWorld-cameraPosition);
  vec2 ta=raySphere(ro,rd,uRa); if(ta.y<=0.0) discard;
  float t0=max(ta.x,0.0), t1=ta.y;
  vec2 tp=raySphere(ro,rd,uR);
  bool hit=tp.x>0.0;
  if(hit) t1=min(t1,tp.x);
  const int N=12; float ds=max(t1-t0,0.0)/float(N);
  float invH=1.0/uH, R2a=uR*uR*0.97, R2b=uR*uR*1.06;
  vec3 sum=vec3(0.0); float odV=0.0, glow=0.0;
  for(int i=0;i<N;i++){
    vec3 pos=ro+rd*(t0+ds*(float(i)+0.5));
    float r2=dot(pos,pos); float r=sqrt(r2); float hgt=max(r-uR,0.0);
    float dens=exp(-hgt*invH);
    float dd=dens*ds;
    odV+=dd*0.5;
    float mu=dot(pos,uSun)/r;
    // sombra del propio planeta (suave)
    float tca=-dot(pos,uSun); float sh=1.0;
    if(tca>0.0) sh=smoothstep(R2a,R2b,r2-tca*tca);
    float odL=dens*uH/(max(mu,0.0)*0.92+0.08);
    sum+=dd*sh*exp(-uScat*(odV+odL));
    odV+=dd*0.5;
    float x=hgt*invH-1.6; glow+=dd*(1.0-sh)*exp(-x*x);
  }
  float nu=dot(rd,uSun);
  float pR=0.0597*(1.0+nu*nu);
  float g=uMieG; float pM=0.1194*((1.0-g*g)*(1.0+nu*nu))/((2.0+g*g)*pow(max(1.0+g*g-2.0*g*nu,1e-4),1.5));
  vec3 col=uSunCol*uInt*sum*(uScat*pR+uMie*pM);
  // iridiscencia por capas: sobre el disco lavanda; en el limbo cian (bajo) -> violeta -> rosa (alto)
  float b=length(cross(ro,rd));
  float hue=hit? mix(0.40,0.12,pow(clamp(b/uR,0.0,1.0),6.0)) : 0.12+0.88*pow(clamp((b-uR)/(uRa-uR),0.0,1.0),0.7);
  hue=clamp(hue+0.14*nu+0.06*sin(uTime*0.05+b*0.05),0.0,1.0);
  vec3 tint=hue<0.5?mix(uCyan,uViolet,hue*2.0):mix(uViolet,uPink,hue*2.0-1.0);
  col*=mix(vec3(1.0),tint,uIri);
  // resplandor nocturno (airglow) en el lado oscuro
  col+=uAirglow*glow;
  float trans=exp(-dot(uScat,vec3(0.3333))*odV);
  gl_FragColor=vec4(max(col,vec3(0.0)),clamp(trans,0.0,1.0));
}`;

const PLANET_VERT = /* glsl */`
uniform vec3 uSun; uniform vec3 uMoonPos;
varying vec3 vPos; varying vec3 vSunObj; varying vec3 vCamObj; varying vec3 vMoonObj;
void main(){
  vPos=position; mat3 R=mat3(modelMatrix); vec3 T=modelMatrix[3].xyz; mat3 Ri=transpose(R);
  vSunObj=normalize(Ri*uSun); vCamObj=Ri*(cameraPosition-T); vMoonObj=Ri*(uMoonPos-T);
  gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.0);
}`;

// bases de los seis ascensores (espacio del planeta, ecuador): ciudades nocturnas
const BASES = Array.from({ length: 6 }, (_, i) => {
  const a = (i / 6) * Math.PI * 2 + 0.3;
  return `city+=cityAt(p,vec3(${Math.cos(a).toFixed(5)},0.0,${Math.sin(a).toFixed(5)}),n1);`;
}).join('\n    ');

const PLANET_FRAG = /* glsl */`
uniform float uTime; uniform float uCloudT; uniform mat3 uP2C; uniform float uMoonR; uniform vec3 uSunCol;
varying vec3 vPos; varying vec3 vSunObj; varying vec3 vCamObj; varying vec3 vMoonObj;
${NOISE}
${CLOUDS}
float ggx(float NdH,float a){float a2=a*a;float d=NdH*NdH*(a2-1.0)+1.0;return a2/(3.14159*d*d);}
float cityAt(vec3 p,vec3 b,float n){
  float d=1.0-dot(p,b);
  return exp(-d*650.0)*(0.35+0.65*smoothstep(-0.2,0.6,n))+exp(-d*9000.0)*2.0;
}
void main(){
  vec3 p=normalize(vPos);
  float pix=max(max(length(dFdx(p)),length(dFdy(p))),2e-5);
  vec3 L=normalize(vSunObj); vec3 V=normalize(vCamObj-vPos);
  float muG=dot(p,L);
  float night=1.0-smoothstep(-0.16,0.08,muG);

  // ---------- todos los ruidos sin gradiente
  // 0-2 deformación w · 3-4 placas · 5-10 cinturón tectónico, bordes de bioma, plataforma, mares rosados y plancton (2) · 11-13 solo de noche: claros, venas y costa
  // 14-20 costa fractal (7 octavas) · 21-24 textura de dosel (4) · 25-26 humedad (2)
  vec3 w=vec3(0.0), nN=vec3(0.0), x=p; vec4 nA=vec4(0.0), nB=vec4(0.0); float cDet=0.0, tex=0.0, hum=0.0, am=0.5;
  float ocD=lodOct(4.2,pix,1.0,7.0), ocT=lodOct(34.0,pix,0.0,4.0);
  for(int i=uCero;i<27;i++){
    int k=i<21?i-14:i<25?i-21:i-25; float oc=i<21?ocD:i<25?ocT:2.0;
    if(i>10 && i<14 && night<=0.001 || i>13 && float(k)>=oc) continue;
    if(i<3) x=p*1.3+(i==0?vec3(3.1,0.0,0.0):i==1?vec3(0.0,7.7,0.0):vec3(0.0,0.0,1.9));
    else if(i<7) x=i==3?p*0.85+0.38*w+vec3(2.0):i==4?p*1.9+0.30*w+vec3(7.3,1.1,4.2):i==5?p*1.6+0.55*w+vec3(11.0,3.0,5.0):p*8.5+0.8*w;
    else if(i<11) x=i==7?p*5.0+w:i==8?p*1.4+vec3(21.0,4.0,9.0):i==9?p*2.4+vec3(31.0):p*16.0+w*2.5;
    else if(i<14) x=i==11?p*15.0+vec3(2.0,5.0,1.0):i==12?p*11.0+w*1.5:p*30.0+vec3(uTime*0.03);
    else if(k==0){ x=i==14?p*4.2+0.45*w:i==21?p*34.0+vec3(5.0):p*2.6+vec3(11.0); am=0.5; }
    float v=snoise(x);
    if(i<3) w+=v*uno3(i); else if(i<7) nA+=v*uno4(i-3); else if(i<11) nB+=v*uno4(i-7); else if(i<14) nN+=v*uno3(i-11);
    else { v*=am*clamp(oc-float(k),0.0,1.0); if(i<21) cDet+=v; else if(i<25) tex+=v; else hum+=v; x=x*2.03+vec3(1.7,9.2,3.1); am*=0.5; }
  }

  // ---------- continentes: pocas placas grandes y coherentes, costas fractales
  float cBase=0.62*nA.x+0.30*nA.y;
  float c=cBase+0.22*cDet+0.10;
  float cw=max(fwidth(c)*0.8,2e-4);
  float land=smoothstep(-cw,cw,c);

  // ---------- cinturones tectónicos -> cordilleras largas
  float beltN=nA.z;
  float mm=(1.0-smoothstep(0.03,0.17,abs(beltN)))*smoothstep(0.012,0.10,c);
  mm=max(mm,0.28*smoothstep(0.22,0.45,c));
  float hM=0.0; vec3 gM=vec3(0.0), gH=vec3(0.0), g1=vec3(0.0), g2=vec3(0.0);
  // ruidos con gradiente: 0-6 crestas de las cordilleras · 7-11 colinas · 12-13 olas (solo donde el píxel las resuelve)
  float ocM=lodOct(5.0,pix,1.0,7.0), ocH=lodOct(30.0,pix,0.0,5.0), rw=1.0, fr=1.0;
  for(int i=uCero;i<14;i++){
    int k=i<7?i:i-7; float oc=i<7?ocM:ocH;
    if(i<7 && (c<=-0.01 || mm<=0.002) || i>6 && i<12 && (c<=-0.01 || ocH<=0.05) || i<12 && float(k)>=oc || i>11 && (land>=0.999 || pix>=0.004)) continue;
    if(i==0) x=p*5.0+0.3*w; else if(i==7) x=p*30.0+vec3(3.0); else if(i==12) x=p*240.0+vec3(uTime*0.03); else if(i==13) x=p*90.0+vec3(5.0,-uTime*0.015,8.0);
    if(k==0){ am=0.5; fr=1.0; }
    vec3 gi; float n=snoiseG(x,gi), kk=am*clamp(oc-float(k),0.0,1.0);
    if(i<7){ float r=1.0-abs(n), r2=r*r*rw; hM+=kk*r2; gM+=(kk*rw*-2.0*r*sign(n)*fr)*gi; rw=clamp(r2*1.6,0.0,1.0); x=x*2.11+vec3(4.1,1.3,7.7); fr*=2.11; am*=0.5; }
    else if(i<12){ gH+=(kk*fr)*gi; x=x*2.03+vec3(1.7,9.2,3.1); fr*=2.03; am*=0.5; }
    else if(i==12) g1=gi; else g2=gi;
  }
  gM*=5.0*mm; hM*=mm; gH*=30.0;
  vec3 gT=(0.020*gM+0.0032*gH)*land; gT-=p*dot(gT,p);
  vec3 N=normalize(p-gT);
  float slope=clamp(1.0-dot(N,p),0.0,1.0);

  // ---------- clima: latitud + células de Hadley + continentalidad
  float lat=abs(p.y);
  float rag=nA.w;                                      // bordes de bioma irregulares
  float latW=clamp(lat+0.06*w.x+0.025*rag,0.0,1.0);
  float T=1.0-1.3*pow(latW,1.6)-max(c,0.0)*0.45-hM*1.1+0.05*w.y;
  float hadley=0.85*exp(-sq(latW/0.20))+0.55*exp(-sq((latW-0.66)/0.15))-0.05;
  float M=hadley+0.38*(1.0-smoothstep(0.0,0.22,c))-0.30*smoothstep(0.15,0.50,c)+0.45*hum+0.10*rag+0.12;
  float hot=smoothstep(0.52,0.70,T+0.035*rag);
  float cold=1.0-smoothstep(0.20,0.36,T+0.035*rag);
  float wet=smoothstep(0.16,0.46,M);
  float tv=clamp(0.5+0.9*tex+0.28*rag,0.0,1.0);
  // selva: carmesí-magenta / orquídea según región; dosel oscuro con claros
  vec3 cMagenta=mix(mix(vec3(0.075,0.004,0.032),vec3(0.205,0.012,0.085),tv),mix(vec3(0.065,0.005,0.060),vec3(0.165,0.014,0.165),tv),smoothstep(-0.3,0.4,w.z));
  vec3 cViolet =mix(vec3(0.036,0.012,0.110),vec3(0.105,0.036,0.250),tv);
  vec3 cEmerald=mix(vec3(0.005,0.065,0.034),vec3(0.020,0.170,0.085),tv);
  vec3 cDesert =mix(vec3(0.30,0.095,0.034),vec3(0.50,0.20,0.072),0.5+0.5*sin(dot(p,vec3(70.0,30.0,55.0))+rag*5.0+tex*3.0));
  vec3 cSteppe =mix(vec3(0.20,0.085,0.065),vec3(0.31,0.145,0.105),tv);
  vec3 cTundra =mix(vec3(0.11,0.095,0.12),vec3(0.20,0.17,0.20),tv);
  vec3 cRock   =mix(vec3(0.09,0.075,0.08),vec3(0.23,0.18,0.19),clamp(0.5+0.6*rag,0.0,1.0));
  vec3 cSnow=vec3(0.82,0.85,0.95);
  vec3 forest=mix(mix(cViolet,cMagenta,hot),cEmerald,cold);
  vec3 dry=mix(mix(cSteppe,cDesert,hot),cTundra,cold);
  vec3 col=mix(dry,forest,wet);
  float rockW=clamp(smoothstep(0.10,0.32,hM)+smoothstep(0.05,0.14,slope)*0.7,0.0,1.0);
  col=mix(col,cRock,rockW*0.9);
  float snow=1.0-smoothstep(0.02,0.13,T+0.04*rag+0.05*tex);
  snow*=1.0-0.6*smoothstep(0.12,0.28,slope);
  col=mix(col,cSnow,snow);

  // ---------- océanos: profundos y saturados, plataformas finas, mares rosados cálidos
  float depth=max(-c,0.0);
  float shelfW=max(0.022+0.018*nB.x,0.004);
  float shelf=1.0-smoothstep(0.0,shelfW,depth);
  float warm=smoothstep(0.45,0.80,T);
  float rose=smoothstep(0.05,0.45,nB.y+0.3*warm-0.15);
  vec3 deepA=mix(vec3(0.002,0.026,0.060),vec3(0.016,0.008,0.058),rose);
  vec3 sea=mix(deepA,vec3(0.001,0.006,0.024),smoothstep(0.03,0.30,depth));
  vec3 shallow=mix(vec3(0.010,0.17,0.17),vec3(0.26,0.06,0.13),rose*warm);
  sea=mix(sea,shallow,shelf*shelf);
  // floraciones de plancton: filamentos que giran cerca de las costas
  float bloom=(1.0-smoothstep(0.0,0.35,depth))*smoothstep(0.2,0.7,nB.z)*smoothstep(-0.1,0.5,nB.w);
  sea=mix(sea,mix(vec3(0.02,0.11,0.12),vec3(0.16,0.04,0.10),rose),bloom*0.5);
  float ice=1.0-smoothstep(-0.03,0.06,T+0.04*rag+0.03*tex);
  sea=mix(sea,vec3(0.70,0.76,0.86),ice);

  // ---------- luz
  vec3 pc=uP2C*normalize(p+L*0.012);
  float cs=cloudAlpha(pc,uCloudT,lodOct(4.6,pix,2.0,4.0));
  float sh=(1.0-0.62*cs)*sphereShadow(vPos,L,vMoonObj,uMoonR);
  vec3 trans=exp(-vec3(0.025,0.10,0.075)/(max(muG,0.0)+0.10)); // luz oro-rosa en el terminador
  float term=smoothstep(-0.08,0.10,muG);
  vec3 sunL=uSunCol*trans*(term*sh);
  vec3 skyA=vec3(0.28,0.28,0.60)*0.05*smoothstep(-0.2,0.5,muG);
  vec3 landC=col*(sunL*max(dot(N,L),0.0)+skyA);
  // agua: olas solo donde el píxel las resuelve; lejos, rugosidad mayor (brillo solar ancho)
  vec3 Nw=p;
  float rough=mix(0.07,0.21,smoothstep(0.0005,0.006,pix));
  if(land<0.999 && pix<0.004){
    float wk=1.0-smoothstep(0.0015,0.004,pix);
    vec3 gw=(g1*0.022+g2*0.03)*wk; gw-=p*dot(gw,p);
    Nw=normalize(p-gw);
  }
  vec3 H=normalize(L+V);
  float NdV=clamp(dot(Nw,V),1e-3,1.0), NdH=clamp(dot(Nw,H),0.0,1.0), VdH=clamp(dot(V,H),0.0,1.0), NdLw=max(dot(Nw,L),0.0);
  float F=0.02+0.98*pow(1.0-VdH,5.0);
  float Fv=0.02+0.98*pow(1.0-NdV,5.0);
  float D=0.65*ggx(NdH,rough)+0.35*ggx(NdH,rough*0.3);
  float spec=D*F*NdLw*1.0/max(VdH*VdH,0.15);
  vec3 skyR=mix(vec3(0.10,0.22,0.45),vec3(0.45,0.25,0.55),Fv)*0.30;
  vec3 seaC=sea*(sunL*max(muG,0.0)+skyA)*(1.0-Fv)+Fv*skyR*(term*sh)+sunL*spec*(1.0-ice*0.85);
  vec3 outC=mix(seaC,landC,land);

  // ---------- noche: bosques bioluminiscentes, plancton costero y ciudades de los ascensores
  if(night>0.001){
    float forestK=land*wet*(1.0-snow)*(1.0-rockW*0.85);
    float n1=nN.x;
    float clus=smoothstep(-0.1,0.9,n1*0.8+0.25*tex);
    // red de venas luminosas (micelio) que recorre los bosques
    float vein=1.0-abs(nN.y); vein*=vein; vein*=vein; vein*=vein;
    float wave=0.5+0.5*sin(uTime*0.45-dot(p,vec3(14.0,6.0,-9.0))+n1*2.5);
    float pulse=0.35+0.65*wave*wave;
    vec3 bio=mix(mix(vec3(0.42,0.12,1.0),vec3(0.95,0.10,0.70),hot),vec3(0.10,1.0,0.45),cold);
    vec3 em=bio*forestK*(0.08+0.6*clus+1.6*vein*(0.35+0.65*clus))*pulse;
    float shoreK=(1.0-land)*(1.0-smoothstep(0.0,0.05,depth))*smoothstep(-0.2,0.6,nN.z);
    em+=vec3(0.05,0.85,0.95)*shoreK*(0.4+0.6*(1.0-wave))*0.8;
    float city=0.0;
    ${BASES}
    em+=vec3(1.0,0.66,0.32)*city*(0.25+0.75*land)*1.2;
    outC+=em*(night*1.4);
  }
  gl_FragColor=vec4(max(outC,vec3(0.0)),1.0);
}`;

const CLOUD_VERT = PLANET_VERT;
const CLOUD_FRAG = /* glsl */`
uniform float uCloudT; uniform float uMoonR; uniform vec3 uSunCol;
varying vec3 vPos; varying vec3 vSunObj; varying vec3 vCamObj; varying vec3 vMoonObj;
${NOISE}
${CLOUDS}
void main(){
  vec3 p=normalize(vPos);
  float pix=max(max(length(dFdx(p)),length(dFdy(p))),2e-5);
  vec3 L=normalize(vSunObj); vec3 V=normalize(vCamObj-vPos);
  float oct=lodOct(4.6,pix,2.0,7.0);
  float d=cloudField(p,uCloudT,oct);
  float a=smoothstep(0.05,0.21,d);
  if(a<0.004) discard;
  float a2=cloudAlpha(normalize(p+L*0.02),uCloudT,min(oct,3.0));
  float mu=dot(p,L);
  vec3 trans=exp(-vec3(0.025,0.10,0.075)/(max(mu,0.0)+0.10));
  float lit=smoothstep(-0.12,0.18,mu);
  float thick=smoothstep(0.08,0.55,d);
  float self=1.0-0.6*a2*(0.4+0.6*thick);
  float ms=sphereShadow(vPos,L,vMoonObj,uMoonR);
  float fw=pow(max(dot(-V,L),0.0),6.0)*(1.0-a)*0.8; // borde plateado a contraluz
  vec3 shade=mix(vec3(0.30,0.26,0.48),vec3(1.0,0.98,0.96),self)*mix(0.72,1.0,thick);
  vec3 col=shade*uSunCol*trans*(lit*ms)*(0.18+0.82*max(mu*0.7+0.3,0.0))*0.82;
  col+=uSunCol*trans*(lit*fw);
  col+=vec3(0.30,0.28,0.55)*0.025*lit;
  // tenue resplandor violeta desde abajo en la noche
  float night=1.0-smoothstep(-0.2,0.05,mu);
  col+=vec3(0.18,0.05,0.35)*0.05*night*(1.0-a2);
  float edge=smoothstep(0.0,0.25,dot(p,V));
  gl_FragColor=vec4(max(col,vec3(0.0)),a*mix(0.55,0.95,thick)*mix(0.75,1.0,edge));
}`;

const MOON_FRAG = /* glsl */`
uniform vec3 uSunCol; uniform float uPlanetR;
varying vec3 vPos; varying vec3 vSunObj; varying vec3 vCamObj; varying vec3 vMoonObj; // vMoonObj = planeta aquí
${NOISE}
float craterLayer(vec3 p,float sc){
  vec3 g=p*sc; vec3 i=floor(g); vec3 f=fract(g); float h=0.0;
  for(int k=uCero;k<27;k++){
    vec3 o=vec3(float(k%3),float(k/3%3),float(k/9))-1.0; vec3 r=hash33(i+o);
    if(r.z>0.55) continue;
    vec3 cpos=o+0.15+0.7*r-f; float d=length(cpos);
    float rad=0.18+0.32*hash13(i+o+7.0);
    float xx=d/rad;
    float bowl=xx<1.0?(xx*xx-1.0)*0.7:0.0;
    float rim=exp(-sq((xx-1.0)*3.5))*0.3;
    h+=(bowl+rim)*rad;
  }
  return h;
}
void main(){
  vec3 p=normalize(vPos);
  float pix=max(max(length(dFdx(p)),length(dFdy(p))),2e-5);
  float fine=1.0-smoothstep(0.004,0.012,pix);
  vec3 L=normalize(vSunObj); vec3 V=normalize(vCamObj-vPos);
  vec3 up=abs(p.y)<0.99?vec3(0.0,1.0,0.0):vec3(1.0,0.0,0.0);
  vec3 t1=normalize(cross(up,p)); vec3 t2=cross(p,t1);
  float e=0.0015;
  // altura en el punto y en dos vecinos; la capa fina de cráteres, solo cuando el píxel la resuelve
  vec3 hh=vec3(0.0); int capas=fine>0.0?9:6;
  for(int i=uCero;i<capas;i++){ int j=i%3, k=i/3; hh+=craterLayer(j==0?p:normalize(p+(j==1?t1:t2)*e),k==0?5.0:k==1?13.0:31.0)*(k==0?0.9:k==1?0.4:0.15*fine)*uno3(j); }
  // y con una sola llamada al ruido: mares (5 octavas), moteado del suelo y rugosidad fina de las tres alturas (3 octavas cada una)
  float maria=0.0, mota=0.0, am=0.5; vec3 x=p*1.6+vec3(4.0); int fin=fine>0.0?15:6;
  for(int i=uCero;i<fin;i++){ int j=(i-6)/3;
    if(i==5) x=p*20.0; else if(i>5 && i%3==0){ x=(j==0?p:normalize(p+(j==1?t1:t2)*e))*40.0; am=0.5; }
    float v=snoise(x); if(i==5){ mota=v; continue; }
    if(i<5) maria+=am*v; else hh+=am*v*0.03*fine*uno3(j); x=x*2.03+vec3(1.7,9.2,3.1); am*=0.5; }
  float h0=hh.x, h1=hh.y, h2=hh.z;
  vec3 N=normalize(p-0.028*((h1-h0)/e*t1+(h2-h0)/e*t2));
  maria=smoothstep(0.0,0.35,maria);
  vec3 alb=mix(vec3(0.36,0.33,0.40),vec3(0.13,0.12,0.22),maria);
  alb*=0.85+0.3*mota;
  alb+=vec3(0.15,0.17,0.2)*smoothstep(0.1,0.3,h0)*0.6; // eyecta brillante
  float mu=dot(p,L);
  float sh=sphereShadow(vPos,L,vMoonObj,uPlanetR);
  float diff=max(dot(N,L),0.0)*smoothstep(-0.05,0.08,mu);
  // reflejo del planeta (luz violácea-turquesa)
  vec3 toP=normalize(vMoonObj-vPos);
  vec3 ps=vec3(0.25,0.22,0.45)*0.04*max(dot(N,toP),0.0);
  vec3 col=alb*(uSunCol*diff*sh+ps);
  gl_FragColor=vec4(max(col,vec3(0.0)),1.0);
}`;

const STATION_VERT = /* glsl */`
varying vec3 vWorld; varying vec3 vN; varying vec2 vUv;
void main(){
  vec4 w=modelMatrix*vec4(position,1.0); vWorld=w.xyz; vN=normalize(mat3(modelMatrix)*normal); vUv=uv;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const STATION_FRAG = /* glsl */`
uniform vec3 uSun; uniform vec3 uSunCol; uniform vec3 uPlanetPos; uniform float uPlanetR; uniform float uTime; uniform float uKind;
uniform vec3 uMoonPos; uniform float uMoonR;
varying vec3 vWorld; varying vec3 vN; varying vec2 vUv;
float hash21(vec2 p){vec3 p3=fract(vec3(p.xyx)*0.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float sphereShadow(vec3 p,vec3 L,vec3 c,float r){
  vec3 v=c-p; float tca=dot(v,L); if(tca<0.0) return 1.0;
  float d=length(v-L*tca); float w=r*0.04+tca*0.0093;
  return smoothstep(r-w,r+w,d);
}
void main(){
  vec3 N=normalize(vN); if(!gl_FrontFacing) N=-N;
  vec3 L=uSun; vec3 V=normalize(cameraPosition-vWorld);
  float sh=sphereShadow(vWorld,L,uPlanetPos,uPlanetR*1.02)*sphereShadow(vWorld,L,uMoonPos,uMoonR);
  float seg=uKind<0.5?1400.0:(uKind<1.5?24.0:1.0);
  float pu=vUv.x*seg;
  float panel=1.0-0.35*(1.0-smoothstep(0.0,0.06,abs(fract(pu)-0.5)*2.0-0.9+0.06));
  vec3 base=vec3(0.11,0.10,0.14)*panel;
  if(uKind>1.5) base=vec3(0.09,0.09,0.12);
  vec3 H=normalize(L+V);
  float diff=max(dot(N,L),0.0);
  float spec=pow(max(dot(N,H),0.0),90.0)*0.6;
  vec3 col=(base*diff+vec3(0.9,0.85,0.8)*spec*0.25)*uSunCol*sh;
  vec3 toP=normalize(uPlanetPos-vWorld);
  col+=base*vec3(0.35,0.25,0.6)*0.08*max(dot(N,toP),0.0);
  // ventanas
  vec3 em=vec3(0.0);
  if(uKind<1.5){
    float rows=uKind<0.5?8.0:10.0;
    vec2 g=vec2(vUv.x*seg*2.0,vUv.y*rows);
    vec2 id=floor(g); vec2 f=fract(g);
    float r=hash21(id);
    float on=step(0.42,r)*(0.85+0.15*sin(uTime*(0.5+r*2.0)+r*40.0));
    float win=(1.0-smoothstep(0.25,0.35,abs(f.x-0.5)))*(1.0-smoothstep(0.22,0.32,abs(f.y-0.5)));
    vec2 fw=fwidth(g);
    float aa=smoothstep(0.25,0.9,max(fw.x,fw.y));
    float lightV=mix(win*on,0.06,aa);
    vec3 wc=mix(vec3(1.0,0.78,0.48),vec3(0.45,0.85,1.0),step(0.86,r));
    em+=wc*lightV*2.6;
    // franja luminosa y pulsos que recorren el anillo
    if(uKind<0.5){
      float vv=abs(fract(vUv.y+0.25)-0.5);
      float strip=1.0-smoothstep(0.0,0.035,abs(vv-0.25));
      float chase=pow(max(0.5+0.5*sin((vUv.x*24.0-uTime*0.08)*6.28318),0.0),24.0);
      em+=vec3(0.65,0.45,1.0)*strip*(0.6+2.5*chase);
    }
  } else {
    em+=vec3(0.45,0.6,1.0)*0.35;
  }
  // las luces de la cara nocturna destacan más
  float dayK=smoothstep(-0.1,0.3,dot(normalize(vWorld-uPlanetPos),L))*sh;
  em*=mix(1.25,0.7,dayK);
  gl_FragColor=vec4(col+em,1.0);
}`;

const POINTS_VERT = /* glsl */`
attribute float aSeed; attribute float aType;
uniform float uTime; uniform float uScale; uniform float uR0; uniform float uR1;
varying vec3 vCol; varying float vI;
void main(){
  vec3 pos=position;
  if(aType<0.5){
    float f=fract(aSeed*7.13+uTime*0.0045*(0.6+aSeed));
    if(fract(aSeed*91.7)>0.5) f=1.0-f;
    pos=position*(uR0+f*(uR1-uR0));
    vCol=mix(vec3(1.0,0.8,0.45),vec3(0.5,0.95,1.0),step(0.5,fract(aSeed*13.1)));
    vI=2.2;
  } else {
    float b=step(0.82,fract(uTime*0.35+aSeed));
    vCol=mix(vec3(1.0,0.25,0.35),vec3(1.0,1.0,1.0),step(0.5,fract(aSeed*5.3)));
    vI=b*5.0+0.15;
  }
  vec4 mv=modelViewMatrix*vec4(pos,1.0);
  gl_PointSize=clamp(0.9*uScale/max(-mv.z,0.1),2.0,22.0);
  gl_Position=projectionMatrix*mv;
}`;
const POINTS_FRAG = /* glsl */`
varying vec3 vCol; varying float vI;
void main(){
  vec2 d=gl_PointCoord-0.5; float r=dot(d,d);
  float a=exp(-r*28.0);
  gl_FragColor=vec4(vCol*vI*a,1.0);
}`;

export default function create(THREE, { sunDir, renderer }) {
  const R = 60;
  const ATMO_R = R * 1.07;
  const RING_R = 96;
  const MOON_R = 14;
  const MOON_ORBIT = 138;
  const sun = sunDir.clone().normalize();
  const sunCol = new THREE.Vector3(1.0, 0.86, 0.62).multiplyScalar(1.7);

  const root = new THREE.Group();
  root.name = 'Verdalia';

  const tilt = new THREE.Group();
  tilt.rotation.set(0.12, 0, 0.36);
  root.add(tilt);
  const spin = new THREE.Group();
  tilt.add(spin);

  const moonPos = new THREE.Vector3();
  const planetPos = new THREE.Vector3();
  const P2C = new THREE.Matrix3();
  const DERIV = { derivatives: true }; // solo afecta a WebGL1; en WebGL2 las derivadas son nativas

  // ---------------- planeta
  const planetU = {
    uSun: { value: sun }, uSunCol: { value: sunCol }, uTime: { value: 0 }, uCloudT: { value: 0 },
    uP2C: { value: P2C }, uMoonPos: { value: moonPos }, uMoonR: { value: MOON_R },
  };
  const planetMat = new THREE.ShaderMaterial({ uniforms: planetU, vertexShader: PLANET_VERT, fragmentShader: PLANET_FRAG });
  planetMat.extensions = DERIV;
  const planet = new THREE.Mesh(new THREE.SphereGeometry(R, 256, 160), planetMat);
  spin.add(planet);

  // ---------------- nubes
  const cloudU = {
    uSun: { value: sun }, uSunCol: { value: sunCol }, uCloudT: { value: 0 },
    uMoonPos: { value: moonPos }, uMoonR: { value: MOON_R },
  };
  const cloudMat = new THREE.ShaderMaterial({
    uniforms: cloudU, vertexShader: CLOUD_VERT, fragmentShader: CLOUD_FRAG,
    transparent: true, depthWrite: false,
  });
  cloudMat.extensions = DERIV;
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(R * 1.012, 192, 128), cloudMat);
  clouds.renderOrder = 1;
  tilt.add(clouds);

  // ---------------- atmósfera (shader genérico reutilizado para la luna)
  function makeAtmo(params) {
    const u = {
      uSun: { value: sun }, uSunCol: { value: sunCol }, uTime: { value: 0 },
      uR: { value: params.R }, uRa: { value: params.Ra }, uH: { value: params.H },
      uInt: { value: params.int }, uMie: { value: params.mie }, uMieG: { value: 0.76 },
      uIri: { value: params.iri }, uScat: { value: params.scat },
      uCyan: { value: params.cyan }, uViolet: { value: params.violet }, uPink: { value: params.pink },
      uAirglow: { value: params.airglow },
    };
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(params.Ra, 128, 64),
      new THREE.ShaderMaterial({
        uniforms: u, vertexShader: ATMO_VERT, fragmentShader: ATMO_FRAG,
        transparent: true, depthWrite: false, side: THREE.FrontSide,
        blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor,
        blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
      })
    );
    m.renderOrder = 2;
    m.userData.Ra = params.Ra;
    return m;
  }
  const atmo = makeAtmo({
    R, Ra: ATMO_R, H: 1.0, int: 4.6, mie: 0.009, iri: 0.85,
    scat: new THREE.Vector3(0.026, 0.038, 0.054),
    cyan: new THREE.Vector3(0.35, 1.05, 1.25), violet: new THREE.Vector3(0.85, 0.55, 1.35), pink: new THREE.Vector3(1.45, 0.5, 0.95),
    airglow: new THREE.Vector3(0.10, 0.22, 0.12).multiplyScalar(0.05),
  });
  root.add(atmo);

  // ---------------- anillo orbital + ascensores espaciales
  const stationU = (kind) => ({
    uSun: { value: sun }, uSunCol: { value: sunCol }, uPlanetPos: { value: planetPos }, uPlanetR: { value: R },
    uTime: { value: 0 }, uKind: { value: kind }, uMoonPos: { value: moonPos }, uMoonR: { value: MOON_R },
  });
  const stationMats = [];
  const mkStationMat = (kind) => {
    const m = new THREE.ShaderMaterial({ uniforms: stationU(kind), vertexShader: STATION_VERT, fragmentShader: STATION_FRAG, side: kind > 1.5 ? THREE.FrontSide : THREE.DoubleSide });
    m.extensions = DERIV;
    stationMats.push(m); return m;
  };
  const ringGeo = new THREE.TorusGeometry(RING_R, 0.55, 14, 900);
  ringGeo.rotateX(Math.PI / 2);
  const ring = new THREE.Mesh(ringGeo, mkStationMat(0));
  spin.add(ring);
  // anillo secundario fino (estructura de soporte)
  const ring2Geo = new THREE.TorusGeometry(RING_R + 2.2, 0.14, 6, 900);
  ring2Geo.rotateX(Math.PI / 2);
  spin.add(new THREE.Mesh(ring2Geo, mkStationMat(2)));

  const NT = 6;
  const hubMat = mkStationMat(1);
  const tetherMat = mkStationMat(2);
  const tetherLen = RING_R - R + 0.4;
  const tetherGeo = new THREE.CylinderGeometry(0.16, 0.22, tetherLen, 8, 1, true);
  const hubGeo = new THREE.CylinderGeometry(2.6, 2.6, 1.6, 48, 1, false);
  const hubGeo2 = new THREE.SphereGeometry(1.5, 32, 16);
  const pPos = [], pSeed = [], pType = [];
  for (let i = 0; i < NT; i++) {
    const a = (i / NT) * Math.PI * 2 + 0.3;
    const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const tether = new THREE.Mesh(tetherGeo, tetherMat);
    tether.position.copy(dir).multiplyScalar(R + tetherLen / 2 - 0.2);
    tether.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    spin.add(tether);
    const hub = new THREE.Mesh(hubGeo, hubMat);
    hub.position.copy(dir).multiplyScalar(RING_R);
    spin.add(hub);
    const hub2 = new THREE.Mesh(hubGeo2, hubMat);
    hub2.position.copy(dir).multiplyScalar(RING_R + 2.4);
    spin.add(hub2);
    // escaladores (suben y bajan por el cable)
    for (let k = 0; k < 5; k++) { pPos.push(dir.x, dir.y, dir.z); pSeed.push(Math.random()); pType.push(0); }
    // balizas
    const b1 = dir.clone().multiplyScalar(RING_R + 4.1);
    pPos.push(b1.x, b1.y, b1.z); pSeed.push(i * 0.17); pType.push(1);
    const b2 = dir.clone().multiplyScalar(RING_R).add(new THREE.Vector3(0, 1.0, 0));
    pPos.push(b2.x, b2.y, b2.z); pSeed.push(i * 0.17 + 0.5); pType.push(1);
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
  pGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(pSeed, 1));
  pGeo.setAttribute('aType', new THREE.Float32BufferAttribute(pType, 1));
  const pointsU = { uTime: { value: 0 }, uScale: { value: 600 }, uR0: { value: R + 0.6 }, uR1: { value: RING_R - 0.8 } };
  const points = new THREE.Points(pGeo, new THREE.ShaderMaterial({
    uniforms: pointsU, vertexShader: POINTS_VERT, fragmentShader: POINTS_FRAG,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  points.frustumCulled = false;
  points.renderOrder = 3;
  spin.add(points);

  // ---------------- lunilla Brizna
  const moonPivot = new THREE.Group();
  moonPivot.rotation.set(0.16, 0, -0.08);
  root.add(moonPivot);
  const moonOrbit = new THREE.Group();
  moonPivot.add(moonOrbit);
  const moonU = { uSun: { value: sun }, uSunCol: { value: sunCol }, uMoonPos: { value: planetPos }, uPlanetR: { value: R * 1.02 } };
  const moonMat = new THREE.ShaderMaterial({ uniforms: moonU, vertexShader: PLANET_VERT, fragmentShader: MOON_FRAG });
  moonMat.extensions = DERIV;
  const moon = new THREE.Mesh(new THREE.SphereGeometry(MOON_R, 160, 96), moonMat);
  moon.position.set(MOON_ORBIT, 0, 0);
  moonOrbit.add(moon);
  const moonAtmo = makeAtmo({
    R: MOON_R, Ra: MOON_R * 1.07, H: 0.32, int: 3.5, mie: 0.002, iri: 0.6,
    scat: new THREE.Vector3(0.05, 0.065, 0.085),
    cyan: new THREE.Vector3(0.4, 1.0, 1.2), violet: new THREE.Vector3(0.7, 0.6, 1.3), pink: new THREE.Vector3(1.2, 0.6, 1.0),
    airglow: new THREE.Vector3(0, 0, 0),
  });
  moonAtmo.position.copy(moon.position);
  moonOrbit.add(moonAtmo);
  let moonAngle = 0.59;
  moonOrbit.rotation.y = moonAngle;

  let spinAngle = 0.0, cloudAngle = 0.0;
  const tmpM = new THREE.Matrix4(), tmpV = new THREE.Vector3();
  const atmos = [atmo, moonAtmo];
  const sizeV = new THREE.Vector2();

  function update(dt, t, ctx) {
    dt = Number.isFinite(dt) ? dt : 0;
    t = Number.isFinite(t) ? t : 0;
    spinAngle += dt * 0.006;
    cloudAngle += dt * 0.0078;
    moonAngle += dt * 0.0035;
    spin.rotation.y = spinAngle;
    clouds.rotation.y = cloudAngle;
    moonOrbit.rotation.y = moonAngle;

    root.updateMatrixWorld(true);
    planetPos.setFromMatrixPosition(planet.matrixWorld);
    moonPos.setFromMatrixPosition(moon.matrixWorld);
    // matriz espacio-planeta -> espacio-nubes (solo rotación)
    tmpM.copy(clouds.matrixWorld).invert().multiply(planet.matrixWorld);
    P2C.setFromMatrix4(tmpM);

    planetU.uTime.value = t;
    planetU.uCloudT.value = t * 0.004;
    cloudU.uCloudT.value = t * 0.004;
    for (let i = 0; i < stationMats.length; i++) stationMats[i].uniforms.uTime.value = t;
    pointsU.uTime.value = t;
    const cam = ctx && ctx.camera;
    const r = ctx && ctx.renderer ? ctx.renderer : renderer;
    if (r && cam) {
      r.getDrawingBufferSize(sizeV);
      pointsU.uScale.value = sizeV.y * 0.5 * cam.projectionMatrix.elements[5];
    }
    for (let i = 0; i < atmos.length; i++) {
      const a = atmos[i];
      a.material.uniforms.uTime.value = t;
      if (cam) {
        tmpV.setFromMatrixPosition(a.matrixWorld);
        const inside = cam.position.distanceTo(tmpV) < a.userData.Ra * 1.002;
        const side = inside ? THREE.BackSide : THREE.FrontSide;
        if (a.material.side !== side) { a.material.side = side; a.material.needsUpdate = true; }
      }
    }
  }

  update(0, 0, null);

  return {
    object: root,
    radius: R,
    viewDistance: 300,
    info: {
      nombre: 'Verdalia',
      tipo: 'Mundo vivo · luna jardín de Verdanza',
      descripcion: 'Selvas magenta y bosques violeta se derraman hacia mares rosados y turquesa bajo la luz dorada de una estrella doble. Al caer la noche, continentes enteros respiran en luz: los bosques bioluminiscentes laten despacio, como si el planeta soñara. Sobre su ecuador, un anillo orbital sostenido por seis ascensores espaciales brilla con las ventanas de quienes eligieron vivir mirándolo.',
      datos: [
        ['Gravedad', '0,94 g'],
        ['Día', '31 h 12 min'],
        ['Atmósfera', 'N₂, O₂ y neón iridiscente'],
        ['Temperatura media', '19 °C'],
        ['Lunilla', 'Brizna, con atmósfera tenue'],
        ['Anillo orbital', 'Corona de Vidrio · 6 ascensores'],
      ],
      estrella: { nombre: 'Áurea Gémina', color: 0xffd98a },
    },
    update,
  };
}


/* ---------------------------------------------------------------------
   Terreno con LOD: quadtree de trozos (chunks) alineados a una rejilla
   global. Cada trozo lleva la altura del nivel padre por vértice y se
   "geomorfa" con la distancia, así que no hay saltos al cambiar de nivel.
   Faldones en los bordes tapan cualquier grieta residual. La generación
   va repartida entre fotogramas con un presupuesto de milisegundos.
   --------------------------------------------------------------------- */
// Color base de la tierra: lo comparten el terreno y la hierba, para que se fundan.
const GLSL_TIERRA = /* glsl */`
uniform float uSea;
uniform int uLiqTipo;
uniform vec3 uC0; uniform vec3 uC1; uniform vec3 uC2; uniform vec3 uC3;
uniform float uHMin; uniform float uHMax; uniform float uVeg;
vec3 spRamp4(vec3 a,vec3 b,vec3 c,vec3 d,float t){
  t=clamp(t,0.0,1.0);
  if(t<0.333)return mix(a,b,t*3.0);
  if(t<0.666)return mix(b,c,(t-0.333)*3.0);
  return mix(c,d,(t-0.666)*3.0);
}
vec3 spTierra(float h,vec4 bio,float nA){
  float base=uLiqTipo>0?max(uSea,uHMin):uHMin;
  float t=clamp((h-base)/max(uHMax-base,20.0),0.0,1.0);
  t=clamp(pow(t,0.8)+nA*0.16+(bio.y-0.5)*0.14,0.0,1.0);
  vec3 land=spRamp4(uC0,uC1,uC2,uC3,t);
  return mix(land,mix(uC0,uC1,0.55)*(0.88+0.24*bio.y),clamp((bio.x-0.42)*0.8*uVeg,0.0,0.6));
}
`;
const TERRENO_FRAG_PARS = GLSL_TIERRA + /* glsl */`
varying float vSpH;
varying vec3 vSpN;
varying vec4 vSpBio;
varying float vSpAO;
uniform sampler2D uTexS; uniform sampler2D uTexR;
uniform vec4 uEsc; // repeticiones por metro del suelo y de la roca, umbral de roca, nitidez
uniform vec3 uRoca; uniform vec3 uArena; uniform vec3 uNieve; uniform vec3 uMar0; uniform vec3 uMar1; uniform vec3 uBosque;
uniform vec3 uEmis; uniform float uEmisK; uniform float uBiolum;
uniform float uSnow; uniform float uNieveOn; uniform int uArq; uniform float uRug;
uniform float uMojado; uniform float uLluvia; uniform vec4 uMetal;
uniform vec2 uLejos; // distancia a la que las plantas pasan a ser color
uniform vec4 uCapA[6]; uniform vec4 uCapB[6]; uniform int uNumCap;
vec3 spNW;
float spRoughK;
float spRefK;
vec3 spEmisT;
float spH2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
// el mismo hash entero que hash2() de JavaScript: así el color sigue a la geometría
float spHE(ivec2 p,int s){uint h=uint(p.x)*374761393u+uint(p.y)*668265263u+uint(s)*2147483647u;h=(h^(h>>13))*1274126177u;h^=h>>16;return float(h>>8)/16777216.0;}
float spFaceta(vec2 q,float T){vec2 g=q/T;ivec2 i=ivec2(floor(g));vec2 f=g-floor(g);int k=spHE(i,71)>0.5?(f.x>f.y?1:2):(f.x+f.y<1.0?3:4);return spHE(i,90+k);}
`;

// Acabados de los mundos con reglas propias: solo se compila el del planeta actual.
const ESTILO_GLSL = {
  ciudad: /* glsl */`
  { vec2 dc=abs(fract(q/64.0+0.5)-0.5)*64.0; float dS=min(dc.x,dc.y); bool ejeZ=dc.x<dc.y;
    vec2 al=ejeZ?vec2(q.y,q.x-round(q.x/64.0)*64.0):vec2(q.x,q.y-round(q.y/64.0)*64.0); float ic=ejeZ?round(q.x/64.0):round(q.y/64.0)+37.0;
    float calle=smoothstep(9.3,9.1,dS),acera=smoothstep(12.6,12.4,dS)*(1.0-calle),cruce=smoothstep(9.4,9.0,max(dc.x,dc.y)); float hc=spH2(vec2(ic,3.0));
    vec3 plaza=mix(uC1,uC2,step(0.5,fract((floor(q.x/2.0)+floor(q.y/2.0))*0.5)))*(0.55+0.5*s1.a); vec3 asf=vec3(0.030,0.032,0.040)*(0.8+0.6*m3.a);
    col=mix(plaza,vec3(0.20,0.21,0.25)*(0.85+0.3*step(0.06,fract(al.x/3.0))),acera); col=mix(col,asf,calle);
    float raya=smoothstep(0.17,0.10,abs(al.y))*step(0.45,fract(al.x/7.0))*(1.0-cruce)*calle; float ceb=step(0.5,fract(al.y/1.3))*smoothstep(9.4,9.6,max(dc.x,dc.y))*smoothstep(12.4,12.2,max(dc.x,dc.y))*calle;
    col=mix(col,vec3(0.75,0.72,0.6),max(raya,ceb*0.8));
    float neon=smoothstep(0.24,0.12,abs(dS-9.7)); spEmisT+=mix(uEmis,uC3,step(0.5,hc))*neon*(0.12+1.5*uNight);
    float sen=sign(al.y),car=smoothstep(0.75,0.35,abs(abs(al.y)-4.3)); float s=al.x*sen+uT*-(13.0+9.0*hc); float ps=s/52.0+spH2(vec2(ic,sen)); float co=fract(ps),hay=step(0.35,spH2(vec2(floor(ps),ic+sen*9.0)));
    float cab=smoothstep(0.0,0.006,co)*smoothstep(0.045,0.004,co); spEmisT+=(sen>0.0?vec3(1.0,0.86,0.62):vec3(1.0,0.10,0.06))*car*cab*hay*calle*(0.5+2.2*uNight);
    float mj=smoothstep(0.50,0.62,m2.r*0.7+m1.g*0.4); spRoughK=mix(0.75,0.08,mj*(calle+acera*0.6)); spRefK=mj*(calle+acera*0.5)*0.9+0.06; spNW=normalize(mix(spNW,wn,max(calle,mj)*0.9)); }`,
  maquina: /* glsl */`
  { vec2 g=q/16.0,f=fract(g)-0.5,id=floor(g); float h1=spH2(id),h2=fract(h1*17.3),sm=max(abs(f.x),abs(f.y)); vec2 p4=f*16.0;
    col*=(0.75+0.5*h2)*mix(1.0,0.22,smoothstep(0.468,0.480,sm)); vec2 rm=abs(abs(p4)-7.0); col*=1.0-0.45*smoothstep(0.26,0.20,length(rm));
    float ln=h1<0.5?abs(p4.x-(h1*4.0-1.0)*5.0):abs(p4.y-(h1*4.0-3.0)*5.0); float tr=smoothstep(0.20,0.09,ln)*step(0.30,h2)*step(sm,0.468)*(1.0-rockK); float s=h1<0.5?q.y:q.x;
    float pul=pow(0.5+0.5*sin(s*0.20-uT*2.6+h1*30.0),18.0); spEmisT+=uEmis*tr*(0.30+3.0*pul)*(0.35+0.9*uNight); col=mix(col,vec3(0.02),tr*0.8);
    float rej=step(0.80,h2)*step(max(abs(p4.x),abs(p4.y)),5.0); float ba=step(0.5,fract(p4.x*1.4)); col=mix(col,vec3(0.015),rej*ba*0.9); spEmisT+=uEmis*rej*ba*0.22*(0.5+0.5*sin(uT*1.3+h1*9.0));
    spRoughK=mix(0.42,0.75,r1.b*0.5); spRefK=0.34; }`,
  tablero: /* glsl */`
  { vec2 id=floor(q/24.0+1e-4); float par=mod(id.x+id.y,2.0); vec2 f=abs(fract(q/24.0)-0.5); float vt=texture2D(uTexN,q*0.021+(m2.rg-0.5)*0.12+par*0.3).b,v2=texture2D(uTexN,q*0.083+m2.gr*0.08).b;
    vec3 cl=mix(vec3(0.80,0.77,0.70),vec3(0.42,0.37,0.33),smoothstep(0.30,0.95,vt)*0.75+smoothstep(0.55,1.0,v2)*0.2); vec3 os=mix(vec3(0.022,0.022,0.030),vec3(0.42,0.34,0.20),smoothstep(0.55,1.0,vt)*0.55+smoothstep(0.75,1.0,v2)*0.2);
    col=mix(cl,os,par); float fi=smoothstep(0.4915,0.4935,max(f.x,f.y))*step(0.9,wn.y); col=mix(col,vec3(0.83,0.57,0.20),fi); spEmisT+=vec3(1.0,0.62,0.22)*fi*(0.02+0.55*uNight);
    spRoughK=0.10; spRefK=0.50; spNW=wn; cav=1.0; }`,
  pixel: /* glsl */`
  { vec2 bq=floor(q*0.5+1e-3); vec2 px=floor(q*4.0); float hp=spH2(px),hb=spH2(bq); float lado=1.0-smoothstep(0.80,0.97,wn.y); vec3 tp=mix(land/max(tono,0.12),uNieve*0.95,step(uSnow,vSpH+hb*6.0))*(0.84+0.30*hp)*(0.92+0.16*hb); { vec3 fn=normalize(cross(dFdx(vSpWorld),dFdy(vSpWorld))+vec3(0.0,1e-12,0.0)); if(fn.y<0.0)fn=-fn; wn=normalize(mix(wn,fn,smoothstep(160.0,60.0,camD))); lado=1.0-smoothstep(0.90,0.985,wn.y); }
    float yb=floor(vSpH*4.0); vec2 lv=abs(wn.x)>abs(wn.z)?vec2(floor(q.y*4.0),yb):vec2(floor(q.x*4.0),yb); float hl=spH2(lv); vec3 dr=mix(vec3(0.36,0.23,0.13),uRoca*1.4,smoothstep(0.35,0.6,m1.r+vSpH*0.004))*(0.75+0.45*hl);
    float cesped=step(fract(vSpH+0.001),1.0)*smoothstep(0.62,0.66,fract(vSpH)+0.12*hl); col=mix(tp,mix(dr,tp*0.9,cesped),lado); vec2 fe=abs(fract(q*0.5)-0.5); col*=1.0-0.18*smoothstep(0.485,0.497,max(fe.x,fe.y))*(1.0-lado); spNW=wn; spRoughK=0.95; cav=1.0; }`,
  papel: /* glsl */`
  { vec3 fn=normalize(cross(dFdx(vSpWorld),dFdy(vSpWorld))+vec3(0.0,1e-12,0.0)); if(fn.y<0.0)fn=-fn; float hh=spFaceta(q,17.0);
    col=mix(mix(uC0,uC3,0.35+0.4*hh),hh>0.66?uC1:uC2,hh>0.45?0.62:0.0)*(0.94+0.10*m3.g+0.05*nC); col=mix(col,vec3(dot(col,vec3(0.333)))*1.15,0.12); spNW=normalize(fn+vec3(nC,0.0,m3.g-0.5)*0.05); spRoughK=0.88; cav=1.0; }`,
  vitral: /* glsl */`
  { vec2 p=vec2(q.x+vSpH*0.35,q.y-vSpH*0.25)/3.6,ip=floor(p),fp=p-ip; float d1=9.0,d2=9.0; vec2 im=vec2(0.0); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 g=vec2(float(i),float(j)); vec2 o=vec2(spH2(ip+g),spH2(ip+g+41.0)); float d=distance(g+o,fp); if(d<d1){d2=d1;d1=d;im=ip+g;}else if(d<d2)d2=d; }
    float hh=spH2(im+7.0),aw=fwidth(p.x)+fwidth(p.y); float vd=smoothstep(0.05,0.09+aw,d2-d1); vec3 cc=0.5+0.5*cos(6.2831*(hh*0.85+m1.r*0.6+vec3(0.0,0.33,0.67))); cc=mix(cc,spRamp4(uC0,uC1,uC2,uC3,hh)*1.6,0.45); cc*=0.75+0.5*m3.g;
    col=mix(vec3(0.018,0.016,0.022),cc*0.62,vd); spEmisT+=cc*vd*(0.05+0.42*uNight)*(0.6+0.4*sin(uT*0.4+hh*40.0)); spRoughK=mix(0.7,0.07,vd); spRefK=0.40*vd; spNW=normalize(mix(wn,normalize(wn+vec3(hh-0.5,0.0,fract(hh*7.0)-0.5)*0.25),vd)); cav=1.0; }`,
  tinta: /* glsl */`
  { float cur=vSpH/7.0+nB*0.22; float aw=fwidth(cur); float cont=smoothstep(0.05+aw,0.02,abs(fract(cur)-0.5)-0.0*aw); float an=atan(wn.z,wn.x+1e-7)*1.27324,i0=floor(an)*0.785398,i1=i0+0.785398,ond=nC*2.4+nB*3.0; float fq=max(length(dFdx(q)),length(dFdy(q)))*0.73; float tr=mix(sin(dot(q,vec2(-sin(i0),cos(i0)))*4.6+ond),sin(dot(q,vec2(-sin(i1),cos(i1)))*4.6+ond),smoothstep(0.35,0.65,fract(an)))*0.5+0.5; float som=clamp(0.34-dot(wn,uSunDir)*0.55+slope*1.25+(r2.b-0.5)*0.7,0.0,1.0);
    float tr2=smoothstep(som*1.15,som*1.15-0.25,tr)*step(0.12,som); float man=smoothstep(0.56,0.72,m1.r*0.55+m2.g*0.5+slope*0.4); vec3 pap=vec3(0.86,0.84,0.77)*(0.94+0.08*m3.g+0.03*nC); float tin=clamp(max(cont*0.42*smoothstep(700.0,60.0,camD),mix(som*0.55,tr2*0.72,smoothstep(0.42,0.16,fq)*smoothstep(170.0,50.0,camD)))+man*0.30+smoothstep(0.35,0.8,slope)*0.35,0.0,0.96);
    col=mix(pap,vec3(0.020,0.020,0.030),tin); spNW=wn; spRoughK=0.95; cav=1.0; }`,
  acuarela: /* glsl */`
  { float w=m1.r*0.55+m2.g*0.35+vSpH*0.0035+(s2.b-0.4)*0.06; float e=w*7.0,fe=fract(e),ce=floor(e); vec3 a=mix(spRamp4(uC0,uC1,uC2,uC3,fract(ce*0.381)),spRamp4(uC0,uC1,uC2,uC3,fract(ce*0.381+0.381)),smoothstep(0.80,1.0,fe)); float filo=smoothstep(0.72,0.93,fe)*smoothstep(1.0,0.95,fe);
    col=a*(1.0-filo*0.34)*(0.90+0.20*m3.g); col=mix(col,vec3(0.95,0.93,0.89),0.16+0.20*smoothstep(0.55,0.8,m2.a)); col*=1.0-0.10*smoothstep(0.35,0.9,m3.b); spNW=normalize(mix(spNW,wn,0.75)); spRoughK=0.95; cav=mix(cav,1.0,0.7); }`,
  prisma: /* glsl */`
  { vec3 vv=normalize(cameraPosition-vSpWorld); float ih=vSpH*0.010+nA*0.30+nB*0.10+dot(vv,wn)*0.55; vec3 ir=0.5+0.5*cos(6.2831*(ih+vec3(0.0,0.33,0.67))); col=mix(col,ir*tono*0.62,0.74); spEmisT+=ir*ir*(0.03+0.16*uNight); spRoughK=0.20; spRefK=0.30; }`,
  metal: /* glsl */`
  { float lm=dot(col,vec3(0.3,0.59,0.11)),mt=uMetal.w; col=mix(mix(col,vec3(lm)*vec3(0.95,0.98,1.06),0.45),uMetal.rgb*(0.35+1.05*lm),mt); float ox=smoothstep(0.56,0.74,m2.g*0.6+m1.r*0.5)*(1.0-0.75*mt); col=mix(col,uC2*vec3(0.95,0.62,0.42)*0.8,ox*0.35); spRoughK=mix(mix(0.34,0.30+0.22*s2.b,mt),0.7,ox); spRefK=mix(0.80,0.15,ox)*(0.55+0.45*s1.a); col*=mix(mix(0.34,0.95,mt),0.9,ox); spNW=normalize(mix(wn,spNW,mix(0.40,0.62,mt))); }`,
  diamante: /* glsl */`
  { vec3 fn=normalize(cross(dFdx(vSpWorld),dFdy(vSpWorld))+vec3(0.0,1e-12,0.0)); if(fn.y<0.0)fn=-fn; vec3 vv=normalize(vSpWorld-cameraPosition); spNW=normalize(fn+0.18*(spNW-wn)); float hh=spFaceta(q,11.0); vec3 dis=0.5+0.5*cos(6.2831*(hh+dot(fn,vv)*2.0+vec3(0.0,0.33,0.67)));
    col=mix(col,vec3(0.70,0.82,0.95),0.62)*(0.58+0.60*hh)+dis*0.10; vec2 ce=floor(q*6.0); float ch=spH2(ce); float gl=step(0.975,fract(ch*91.7+dot(vv,vec3(23.0,17.0,29.0))+uT*0.05))*smoothstep(0.30,0.05,length(fract(q*6.0)-0.5)); spEmisT+=mix(vec3(1.0),dis,0.5)*gl*4.0*(0.25+0.75*uDia)*smoothstep(70.0,4.0,camD); spRoughK=0.05; spRefK=0.80; }`,
  hexa: /* glsl */`
  { float a=2.9; vec2 h=vec2((q.x*0.57735-q.y/3.0)/a,q.y*2.0/3.0/a); vec3 c3=vec3(h.x,h.y,-h.x-h.y),rn=round(c3),df=abs(rn-c3); if(df.x>df.y&&df.x>df.z)rn.x=-rn.y-rn.z; else if(df.y>df.z)rn.y=-rn.x-rn.z; vec2 cn=vec2(a*1.73205*(rn.x+rn.y*0.5),a*1.5*rn.y); vec2 dl=abs(q-cn); float eh=max(dl.x,dl.x*0.5+dl.y*0.866)/(a*0.866); float hx=spH2(rn.xy);
    float arr=smoothstep(0.75,0.95,wn.y); col=mix(rock*(0.75+0.5*sin(vSpH*7.0+hx*9.0)*0.2),mix(uRoca,uC2,0.35)*(0.70+0.65*hx)*tono,arr); col*=1.0-0.65*smoothstep(0.93,0.985,eh)*arr; float mi=step(0.93,hx)*arr; col=mix(col,uC3*1.1,mi*0.7); spEmisT+=uC3*mi*(0.10+0.8*uNight)*(0.6+0.4*sin(uT+hx*50.0)); spNW=normalize(mix(spNW,wn,arr*0.55)); }`,
  ondas: /* glsl */`
  { float f=sin(q.x*0.11)*sin(q.y*0.073)+sin(q.x*0.047+1.0)*sin(q.y*0.131+2.0); float li=smoothstep(0.30,0.02,abs(f)); col=mix(col*0.55,uC3*tono,li*(1.0-rockK)); float on=pow(0.5+0.5*sin(abs(f)*13.0-uT*2.2),10.0); spEmisT+=uEmis*on*(1.0-li)*0.55*(0.15+0.85*uNight)*(1.0-rockK)*smoothstep(500.0,60.0,camD); }`,
  cuantico: /* glsl */`
  { float a=0.0; for(int i=0;i<4;i++){ vec2 c=(vec2(spH2(vec2(float(i),1.0)),spH2(vec2(float(i),2.0)))-0.5)*420.0; a+=sin(distance(q,c)*0.42-uT*1.6+float(i)); } a*=0.25; float aw=fwidth(a); float li=smoothstep(0.05+aw,0.0,abs(a-0.25))+smoothstep(0.05+aw,0.0,abs(a+0.25)); vec2 re=abs(fract(q/4.0)-0.5); float rj=smoothstep(0.488,0.497,max(re.x,re.y)); float pr=smoothstep(0.35,0.75,m1.r+a*0.2);
    col=mix(col*0.55,uC2*tono,pr*0.35); spEmisT+=mix(uC2,uC3,0.4)*(li*0.7*pr+rj*0.16)*(0.25+0.9*uNight)*smoothstep(420.0,40.0,camD); spRoughK=0.14; spRefK=0.42; }`,
};
const REFLEJO_ARQ = { hielo: 0.22, cristal: 0.22 };
const TERRENO_COLOR = /* glsl */`
{
  // agujeros de las bocas de cueva (solo trozos marcados)
  if(vSpBio.w>0.5){
    vec3 P=vec3(vSpWorld.x,vSpH,vSpWorld.z);
    for(int i=0;i<6;i++){
      if(i>=uNumCap)break;
      vec3 a=uCapA[i].xyz,b=uCapB[i].xyz;
      vec3 ab=b-a;
      float ts=dot(P-a,ab)/dot(ab,ab),tt=clamp(ts,0.0,1.0);
      vec3 c=a+ab*tt;
      float r=uCapA[i].w;
      float suelo=mix(a.y,b.y,tt)-uCapB[i].w;
      if(ts>0.0&&distance(P,c)<r&&P.y>suelo+0.2)discard;
    }
  }
  vec2 q=vSpWorld.xz;
  vec3 wn=normalize(vSpN);
  float camD=distance(cameraPosition,vSpWorld);
  vec4 m1=texture2D(uTexN,q*0.00113+0.13);
  vec4 m2=texture2D(uTexN,q*0.0079+0.37);
  vec4 m3=texture2D(uTexN,q*0.063);
  float nA=m1.r*2.0-1.0,nB=m2.r*2.0-1.0,nC=m3.a*2.0-1.0;
  // detalle del suelo a dos escalas (la segunda girada, para que no se note la repetición)
  vec2 q2=mat2(0.83,-0.557,0.557,0.83)*q;
  vec4 s1=texture2D(uTexS,q*uEsc.x+nB*0.05);
  vec4 s2=texture2D(uTexS,q2*uEsc.x*0.143+0.5);
  // roca proyectada en las paredes
  vec3 aw=abs(wn);
  float wx=smoothstep(0.38,0.62,aw.x/(aw.x+aw.z+1e-3));
  vec2 ux=vec2(vSpWorld.z,vSpH),uz=vec2(vSpWorld.x,vSpH);
  vec4 r1=mix(texture2D(uTexR,uz*uEsc.y),texture2D(uTexR,ux*uEsc.y+0.41),wx);
  vec4 r2=mix(texture2D(uTexR,uz*uEsc.y*0.127+0.2),texture2D(uTexR,ux*uEsc.y*0.127+0.7),wx);
  float slope=1.0-clamp(wn.y,0.0,1.0);
  float rockK=smoothstep(uEsc.z,uEsc.z+0.15,slope+nB*0.05+(r2.b-0.5)*0.16-(s2.b-0.4)*0.08);
  vec3 land=spTierra(vSpH,vSpBio,nA);
  float tono=1.0+(s1.a-0.45)*1.15+(s2.a-0.45)*(0.25+0.6*uEsc.w);
  land*=max(tono,0.12)*(0.90+0.20*m2.g+0.12*nC);
  vec3 rock=uRoca*max(0.30,1.0+(r1.a-0.45)*1.2+(r2.a-0.45)*1.5)*(0.88+0.24*m2.g);
  rock=mix(rock,rock*land/max(dot(land,vec3(0.333)),0.05)*0.9,0.22);
  vec3 col=mix(land,rock,rockK);
  spRoughK=0.93; spRefK=0.0;
  spEmisT=vec3(0.0);
  // normales de detalle en el mundo
  vec2 t1=s1.rg*2.0-1.0,t2=(s2.rg*2.0-1.0)*mat2(0.83,0.557,-0.557,0.83);
  vec3 nS=normalize(wn+vec3(t1.x,0.0,t1.y)*0.95+vec3(t2.x,0.0,t2.y)*uEsc.w);
  vec2 rt=(r1.rg*2.0-1.0)*0.85+(r2.rg*2.0-1.0)*0.9;
  vec3 nR=normalize(wn+mix(vec3(rt.x,rt.y,0.0),vec3(0.0,rt.y,rt.x),wx));
  spNW=normalize(mix(nS,nR,rockK));
  float cav=mix(mix(0.62,1.08,smoothstep(0.05,0.55,s1.b)),mix(0.55,1.1,smoothstep(0.05,0.6,r1.b)),rockK);
  // rasgos de cada arquetipo
  if(uArq==1){ // desierto: salares agrietados
    float sal=vSpBio.z*(1.0-rockK);
    col=mix(col,vec3(0.90,0.87,0.83)*(0.92-0.5*smoothstep(0.35,0.95,texture2D(uTexN,q*0.045).b)),sal*0.88);
  } else if(uArq==7){ // volcánico: grietas incandescentes por zonas y calor cerca de la lava
    float zona=smoothstep(0.02,0.42,nA+nB*0.35);
    float g1=smoothstep(0.32,0.95,texture2D(uTexN,q*0.021+vec2(nB*0.05)).b);
    float g2=smoothstep(0.45,1.0,texture2D(uTexN,q*0.083+0.2).b)*smoothstep(260.0,30.0,camD);
    float g=max(g1,g2*0.6)*zona*(1.0-rockK*0.7);
    float cerca=uLiqTipo==2?smoothstep(uSea+5.5,uSea+0.1,vSpH+nB*1.5):0.0;
    g=max(g,cerca*smoothstep(0.25,0.8,texture2D(uTexN,q*0.055+0.6).b+cerca*0.35));
    float lat=0.75+0.25*sin(uT*0.9+nC*5.0+nA*9.0);
    spEmisT=uEmis*g*g*(0.75+0.9*uNight)*uEmisK*lat*mix(0.35,1.0,smoothstep(1800.0,200.0,camD));
    col=mix(col,col*0.3,g);
    col=mix(col,vec3(0.72,0.60,0.20)*tono,smoothstep(0.55,0.8,m2.a+nA*0.2)*0.28*(1.0-g)); // azufre
  } else if(uArq==8){ // helado: vetas azules y reflejos fríos
    float cr=smoothstep(0.35,1.0,texture2D(uTexN,q*0.017+0.3).b)*(1.0-rockK);
    col=mix(col,mix(uMar1,uNieve,0.25)*0.62,cr*0.6);
    spRoughK=mix(0.62,0.30,cr);
  } else if(uArq==5){ // tundra: escarcha a manchas
    col=mix(col,uNieve*(0.75+0.5*s1.a),smoothstep(0.52,0.72,m2.g*0.6+m1.r*0.5+vSpBio.z*0.12-(s1.b-0.4)*0.2)*0.8*(1.0-rockK));
  } else if(uArq==9){ // cristal: vetas luminosas
    float v=smoothstep(0.4,1.0,texture2D(uTexN,q*0.026+0.7).b);
    spEmisT=uEmis*v*(0.12+0.75*uNight)*uEmisK*smoothstep(0.35,0.75,m1.g+nB*0.3);
    spRoughK=mix(0.5,0.25,rockK);
  } else if(uArq==4||uArq==10||uArq==2||uArq==3){ // vergel, hongos, islas: manchas de flores a lo lejos
    float fl=vSpBio.z*(1.0-rockK)*smoothstep(0.5,0.75,m3.a+nB*0.2);
    col=mix(col,mix(uArena,uEmis,0.55)*tono,fl*0.30);
    col=mix(col,uBosque*(0.55+0.95*m3.g)*(0.8+0.5*m2.a),smoothstep(uLejos.x,uLejos.y,camD)*smoothstep(0.44,0.62,vSpBio.x)*(1.0-rockK)*uVeg*0.72);
  } else if(uArq==6){ // pantano: charcos y musgo húmedo
    float ch=smoothstep(0.42,0.22,s1.b*0.5+s2.b*0.5+(vSpH-uSea)*0.10);
    col*=mix(1.0,0.45,ch); spRoughK=mix(0.9,0.14,ch);
    spNW=normalize(mix(spNW,wn,ch));
  } else if(uArq==11){ // mar de nubes
    col=mix(uC2,uC3,clamp(nA*0.5+0.5+slope,0.0,1.0))*(0.8+0.4*s2.b);
  }
  /*ESTILO*/
  // bioluminiscencia: motas y venas en el suelo de noche, solo cerca
  if(uBiolum>0.05&&uArq!=11){
    float m=smoothstep(0.62,0.80,m3.a+0.12*vSpBio.x)*smoothstep(0.45,0.7,s1.b);
    float ven=smoothstep(0.45,1.0,texture2D(uTexN,q*0.031+0.11).b)*smoothstep(0.42,0.62,vSpBio.x);
    spEmisT+=mix(uEmis,uC3,0.25)*(m*0.55+ven*0.35)*(1.0-rockK)*uBiolum*uNight*smoothstep(220.0,25.0,camD);
  }
  // playa, espuma y arena mojada
  if(uLiqTipo==1||uLiqTipo==4){
    float b=1.0-smoothstep(uSea+0.5+nB*0.6,uSea+2.1+nB*1.2,vSpH+(s1.b-0.4)*0.5);
    col=mix(col,uArena*(0.62+0.85*s1.a),b*(1.0-rockK*0.75));
    float ola=sin(uT*0.55+q.x*0.035+q.y*0.028+nB*3.0);
    float linea=uSea+0.10+0.16*ola;
    float mojado=1.0-smoothstep(linea-0.05,linea+0.40,vSpH);
    col*=1.0-mojado*0.42;
    spRoughK=mix(spRoughK,0.18,mojado);
    spNW=normalize(mix(spNW,wn,mojado*0.6));
    float esp=smoothstep(0.17,0.0,abs(vSpH-linea))*smoothstep(0.30,0.62,m3.g+0.35*texture2D(uTexN,q*0.21+uT*0.01).a);
    if(uLiqTipo==1)col=mix(col,vec3(0.95),esp*0.75*(1.0-rockK)*smoothstep(500.0,60.0,camD));
  }
  // nieve: se acumula en lo alto y en lo llano, y rellena los huecos de la textura
  float sn=uNieveOn*smoothstep(uSnow-16.0,uSnow+8.0,vSpH+nA*30.0+(s2.b-0.4)*10.0)*(1.0-smoothstep(0.30,0.46,slope+(r2.b-0.5)*0.15));
  col=mix(col,uNieve*(0.80+0.30*s1.a+0.08*nC),sn);
  spNW=normalize(mix(spNW,normalize(wn+vec3(t2.x,0.0,t2.y)*0.5),sn*0.8));
  cav=mix(cav,1.0,sn*0.8);
  spRoughK=mix(spRoughK,0.62,sn);
  // bajo el líquido: absorción y cáusticas
  if((uLiqTipo==1||uLiqTipo==4)&&vSpH<uSea){
    float dep=uSea-vSpH;
    float c1=texture2D(uTexN,q*0.11+vec2(uT*0.014,uT*0.009)).b,c2=texture2D(uTexN,q*0.13-vec2(uT*0.011,uT*0.015)+0.4).b;
    col=mix(col*vec3(0.72,0.90,1.0),mix(uMar1,uMar0,0.35)*0.45,1.0-exp(-dep*0.30));
    col+=uMar1*smoothstep(0.08,0.55,c1*c2*2.0+min(c1,c2))*1.1*exp(-dep*0.35)*uDia;
    spRoughK=0.6;
  }
  if(uMojado>0.01&&vSpH>uSea-0.02){ // lluvia: todo más oscuro y con charcos en lo llano
    float ex=uMojado*(1.0-step(0.5,vSpBio.w)); float hu=smoothstep(0.55,0.68,texture2D(uTexN,q*0.021+0.37).r*0.75+texture2D(uTexN,q*0.11).a*0.3); float ch=hu*smoothstep(0.93,0.985,wn.y)*smoothstep(0.35,0.95,ex)*(1.0-sn);
    col*=1.0-0.34*ex*(1.0-sn); spRoughK=mix(spRoughK,min(spRoughK,0.48),ex*(1.0-sn)); if(ch>0.01){ vec2 on=texture2D(uTexN,q*1.3+vec2(uT*0.7,-uT*0.5)).ga-0.5; spNW=normalize(mix(spNW,vec3(on.x*0.10*uLluvia,1.0,on.y*0.10*uLluvia),ch*0.96)); col*=1.0-0.45*ch; spRoughK=mix(spRoughK,0.05,ch); spRefK=max(spRefK,ch*0.95); }
  }
  diffuseColor.rgb=max(col,0.0)*cav*mix(0.62,1.0,vSpAO);
}
`;

function crearMaterialTerreno(U, P, campo, perfilU) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: P.metal ? 0.72 : 0.0 });
  const refl = REFLEJO_ARQ[P.arq] || 0, conEspejo = !!P.estilo || refl > 0 || tiemposDe(P, campo).has('lluvia') || tiemposDe(P, campo).has('tormenta');
  parchear(mat, U, 'terreno-' + (P.estilo || P.arq) + (P.metal ? '-m' : ''), {
    uniforms: { ...perfilU, uNieveOn: { value: P.estilo === 'pixel' ? 0 : 1 }, uSueloRef: { value: P.pal.tierra[1].clone().multiplyScalar(0.3) }, uMetal: { value: new THREE.Vector4(P.metal?.r || 1, P.metal?.g || 1, P.metal?.b || 1, P.metal ? 1 : 0) } },
    vertPars: 'attribute vec4 aMorph;\nattribute vec3 aLod;\nattribute vec4 aBio;\nvarying float vSpH;\nvarying vec3 vSpN;\nvarying vec4 vSpBio;\nvarying float vSpAO;\nfloat spK;\n',
    vertNormal: /* glsl */`
      float spDist=distance(position,cameraPosition);
      spK=clamp((spDist-aLod.x)/max(aLod.y-aLod.x,1e-3),0.0,1.0);
      vec3 objectNormal=normalize(mix(normal,aMorph.yzw,spK));
      #ifdef USE_TANGENT
        vec3 objectTangent=vec3(tangent.xyz);
      #endif`,
    vertBegin: /* glsl */`
      vec3 transformed=vec3(position);
      transformed.y=mix(position.y,aMorph.x,spK);
      vSpH=transformed.y;
      vSpN=objectNormal;
      vSpBio=aBio;
      vSpAO=aLod.z;`,
    fragPars: TERRENO_FRAG_PARS + (conEspejo ? GLSL_ESPEJO : ''),
    color: TERRENO_COLOR.replace('/*ESTILO*/', ESTILO_GLSL[P.estilo] || (refl ? `spRefK=${refl.toFixed(2)}*(1.0-spRoughK);` : '')),
    rough: 'roughnessFactor=spRoughK;',
    normal: 'normal=normalize((viewMatrix*vec4(spNW,0.0)).xyz);',
    emis: 'totalEmissiveRadiance+=spEmisT;',
    luz: P.metal ? 'reflectedLight.directSpecular=reflectedLight.directSpecular/(1.0+dot(reflectedLight.directSpecular,vec3(0.18)));' : '', // el sol sobre el metal deslumbra, pero no tapa el paisaje
    final: conEspejo ? 'if(spRefK>0.01){vec3 tV=normalize(vSpWorld-cameraPosition);float tF=pow(clamp(1.0-abs(dot(spNW,tV)),0.0,1.0),4.0);outgoingLight+=spEspejo(tV,spNW,0.12)*spRefK*(' + (P.metal ? 'uMetal.rgb*(0.75+0.5*tF)' : '0.12+0.88*tF') + ');outgoingLight*=1.0-spRefK*0.25;}' : '',
  });
  return mat;
}

/* --- generación de un trozo --- */
function generarTrozo(campo, x0, z0, size, res, mStart, mEnd, conBio = true, dado = null) {
  const n = res + 1, B = 2, NS = n + 2 * B, step = size / res;
  const H = dado ? dado.H : new Float32Array(NS * NS);
  if (!dado) for (let j = 0; j < NS; j++) {
    const z = z0 + (j - B) * step;
    for (let i = 0; i < NS; i++) H[j * NS + i] = campo.altura(x0 + (i - B) * step, z);
  }
  const nv = n * n, nSk = 4 * res;
  const total = nv + nSk;
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), mor = new Float32Array(total * 4), lod = new Float32Array(total * 3), bio = new Float32Array(total * 4);
  const hAt = (i, j) => H[(j + B) * NS + (i + B)];
  let minY = Infinity, maxY = -Infinity;
  const tmpBio = [0, 0, 0, 0];
  const pn = new Float32Array(nv * 3); // normal del padre (paso doble)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i;
    const dx2 = hAt(i + 2, j) - hAt(i - 2, j), dz2 = hAt(i, j + 2) - hAt(i, j - 2);
    let ax = -dx2 / (4 * step), az = -dz2 / (4 * step); const l = Math.hypot(ax, 1, az);
    pn[k * 3] = ax / l; pn[k * 3 + 1] = 1 / l; pn[k * 3 + 2] = az / l;
  }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, x = x0 + i * step, z = z0 + j * step, y = hAt(i, j);
    pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    const dx = hAt(i + 1, j) - hAt(i - 1, j), dz = hAt(i, j + 1) - hAt(i, j - 1);
    let ax = -dx / (2 * step), az = -dz / (2 * step); const l = Math.hypot(ax, 1, az);
    nor[k * 3] = ax / l; nor[k * 3 + 1] = 1 / l; nor[k * 3 + 2] = az / l;
    // altura y normal del nivel padre (rejilla de paso doble, misma diagonal)
    const oi = i & 1, oj = j & 1;
    let mh, k1, k2;
    if (!oi && !oj) { mh = y; k1 = k; k2 = k; }
    else if (oi && !oj) { mh = (hAt(i - 1, j) + hAt(i + 1, j)) / 2; k1 = k - 1; k2 = k + 1; }
    else if (!oi && oj) { mh = (hAt(i, j - 1) + hAt(i, j + 1)) / 2; k1 = k - n; k2 = k + n; }
    else { mh = (hAt(i - 1, j - 1) + hAt(i + 1, j + 1)) / 2; k1 = k - n - 1; k2 = k + n + 1; }
    mor[k * 4] = mh;
    let mx = (pn[k1 * 3] + pn[k2 * 3]) / 2, my = (pn[k1 * 3 + 1] + pn[k2 * 3 + 1]) / 2, mz = (pn[k1 * 3 + 2] + pn[k2 * 3 + 2]) / 2;
    const ml = Math.hypot(mx, my, mz) || 1; mor[k * 4 + 1] = mx / ml; mor[k * 4 + 2] = my / ml; mor[k * 4 + 3] = mz / ml;
    // oclusión por concavidad: los valles y las grietas quedan más oscuros que las crestas
    const lap = (hAt(i - 2, j) + hAt(i + 2, j) + hAt(i, j - 2) + hAt(i, j + 2)) * 0.25 - y;
    lod[k * 3] = mStart; lod[k * 3 + 1] = mEnd; lod[k * 3 + 2] = clamp(0.92 - lap / (step * 2) * 0.9, 0, 1);
    if (dado) dado.bio(i, j, tmpBio); else if (conBio) campo.bio(x, z, tmpBio);
    bio[k * 4] = tmpBio[0]; bio[k * 4 + 1] = tmpBio[1]; bio[k * 4 + 2] = tmpBio[2]; bio[k * 4 + 3] = tmpBio[3];
  }
  // faldones: copia del borde hundida
  const sk = Math.max(1.2, step * 2.5);
  const borde = [];
  for (let i = 0; i < res; i++) borde.push(i);                       // z0 (j=0)
  for (let j = 0; j < res; j++) borde.push(j * n + res);             // x1
  for (let i = res; i > 0; i--) borde.push(res * n + i);             // z1
  for (let j = res; j > 0; j--) borde.push(j * n);                   // x0
  for (let b = 0; b < nSk; b++) {
    const s = borde[b], d = nv + b;
    pos[d * 3] = pos[s * 3]; pos[d * 3 + 1] = pos[s * 3 + 1] - sk; pos[d * 3 + 2] = pos[s * 3 + 2];
    for (let c = 0; c < 3; c++) nor[d * 3 + c] = nor[s * 3 + c];
    mor[d * 4] = mor[s * 4] - sk; for (let c = 1; c < 4; c++) mor[d * 4 + c] = mor[s * 4 + c];
    lod[d * 3] = mStart; lod[d * 3 + 1] = mEnd; lod[d * 3 + 2] = lod[s * 3 + 2];
    for (let c = 0; c < 4; c++) bio[d * 4 + c] = bio[s * 4 + c];
  }
  const idx = new (total > 65535 ? Uint32Array : Uint16Array)(res * res * 6 + nSk * 6);
  let t = 0;
  for (let j = 0; j < res; j++) for (let i = 0; i < res; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    idx[t++] = a; idx[t++] = d; idx[t++] = b;
    idx[t++] = a; idx[t++] = c; idx[t++] = d;
  }
  for (let b = 0; b < nSk; b++) {
    const s0 = borde[b], s1 = borde[(b + 1) % nSk], d0 = nv + b, d1 = nv + ((b + 1) % nSk);
    idx[t++] = s0; idx[t++] = s1; idx[t++] = d0;
    idx[t++] = s1; idx[t++] = d1; idx[t++] = d0;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aMorph', new THREE.BufferAttribute(mor, 4));
  g.setAttribute('aLod', new THREE.BufferAttribute(lod, 3));
  g.setAttribute('aBio', new THREE.BufferAttribute(bio, 4));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.boundingBox = new THREE.Box3(new THREE.Vector3(x0, minY - sk, z0), new THREE.Vector3(x0 + size, maxY, z0 + size));
  g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
  // el radio crece con la curvatura (los trozos lejanos bajan): margen amplio para no recortarlos de más
  g.boundingSphere.radius += size * 0.15 + 30;
  return { geo: g, minY, maxY, H, bio };
}

/**
 * Alturas y biomas de los cuatro hijos de un trozo, en una sola rejilla: entre ellos comparten los bordes, y uno de cada cuatro puntos ya lo calculó el padre.
 * Son un tercio menos de cuentas que hacerlos sueltos, y calcular alturas es casi todo lo que cuesta un trozo.
 */
function crearFamilia(campo, p, res) {
  const paso = p.size / 2 / res, NS = res + 5, m = 2 * res + 5, mb = 2 * res + 1, n = res + 1, H = new Float32Array(m * m), bio = new Float32Array(mb * mb * 4), hecho = new Uint8Array(mb * mb), t = [0, 0, 0, 0];
  let fila = 0; // las alturas de los cuatro son mucho trabajo para un solo fotograma: van por filas, y se siguen en el siguiente
  return { quedan: 4, alturas(limite) { while (fila < m) { const j = fila++, z = p.z0 + (j - 2) * paso; for (let i = 0; i < m; i++) H[j * m + i] = p.H && !(i & 1) && !(j & 1) ? p.H[(1 + j / 2) * NS + 1 + i / 2] : campo.altura(p.x0 + (i - 2) * paso, z); if (now() > limite) break; } return fila >= m; }, de(cx, cz) {
    const h = new Float32Array(NS * NS), a = cx * res, b = cz * res; for (let j = 0; j < NS; j++) h.set(H.subarray((j + b) * m + a, (j + b) * m + a + NS), j * NS);
    return { H: h, bio(i, j, out) { i += a; j += b; const k = j * mb + i, o = k * 4;
      if (!hecho[k]) { hecho[k] = 1; if (p.bio && !(i & 1) && !(j & 1)) { const q = ((j >> 1) * n + (i >> 1)) * 4; for (let c = 0; c < 4; c++) bio[o + c] = p.bio[q + c]; } else { campo.bio(p.x0 + i * paso, p.z0 + j * paso, t); for (let c = 0; c < 4; c++) bio[o + c] = t[c]; } }
      out[0] = bio[o]; out[1] = bio[o + 1]; out[2] = bio[o + 2]; out[3] = bio[o + 3]; } };
  } };
}

function crearTerreno(campo, mat, cfg) {
  const grupo = new THREE.Group(); grupo.name = 'sp-terreno';
  const nodos = new Map();
  const cola = new Set();
  const res = cfg.res, minSize = cfg.minSize, F = cfg.F ?? 1.6;
  const niveles = cfg.niveles;
  const rootSize = minSize * Math.pow(2, niveles);
  campo.pasoFino = minSize / res;
  let marca = 0, pendientes = 0, generados = 0, tiempoTrozos = 0, montar1 = 0.5; // montar1: lo que tarda en montarse un trozo cuando ya tiene las alturas
  const clave = (s, ix, iz) => s + ':' + ix + ':' + iz;
  function nodo(size, ix, iz, padre) {
    const k = clave(size, ix, iz);
    let n = nodos.get(k);
    if (!n) {
      n = { k, size, ix, iz, x0: ix * size, z0: iz * size, padre, mesh: null, H: null, bio: null, familia: null, minY: padre ? padre.minY : campo.hMin - 50, maxY: padre ? padre.maxY : campo.hMax + 50, uso: 0, prio: 0, pedido: 0 };
      nodos.set(k, n);
    }
    return n;
  }
  const _c = V3();
  function distCaja(n, c) {
    const dx = Math.max(n.x0 - c.x, 0, c.x - (n.x0 + n.size));
    const dz = Math.max(n.z0 - c.z, 0, c.z - (n.z0 + n.size));
    const dy = Math.max(n.minY - c.y, 0, c.y - n.maxY);
    return Math.sqrt(dx * dx + dy * dy + dz * dz);
  }
  function pedir(n, d) { if (n.mesh) return; n.prio = n.pedido === marca ? Math.min(n.prio, d) : d; n.pedido = marca; cola.add(n); }
  const visibles = [];
  const RD = Math.ceil(cfg.vista / rootSize) + 1;
  function raices(c, fn) { const cx = Math.floor(c.x / rootSize), cz = Math.floor(c.z / rootSize); for (let iz = cz - RD; iz <= cz + RD; iz++) for (let ix = cx - RD; ix <= cx + RD; ix++) fn(nodo(rootSize, ix, iz, null), c); }
  const lejosDe = 1e6; // lo de `luego` va detrás de todo lo que se ve
  function visitar(n, c, extra = 0) {
    const d = distCaja(n, c);
    if (d > cfg.vista) return;
    n.uso = marca;
    const partir = n.size > minSize && d < F * n.size;
    if (partir) {
      const h = n.size / 2, ix = n.ix * 2, iz = n.iz * 2;
      const hijos = [nodo(h, ix, iz, n), nodo(h, ix + 1, iz, n), nodo(h, ix, iz + 1, n), nodo(h, ix + 1, iz + 1, n)];
      if (hijos.every((x) => x.mesh)) { for (const x of hijos) visitar(x, c, extra); return; }
      for (const x of hijos) { x.uso = marca; pedir(x, distCaja(x, c) + extra); }
    }
    if (n.mesh) visibles.push(n); else pedir(n, d + extra);
  }
  /** Trozos que faltan por hacer para ver el terreno entero desde `c`, con todo su detalle. */
  function faltan(c) {
    let s = 0; const mirar = (n, size, x0, z0, minY, maxY) => {
      if (n) ({ minY, maxY } = n); const dx = Math.max(x0 - c.x, 0, c.x - x0 - size), dz = Math.max(z0 - c.z, 0, c.z - z0 - size), dy = Math.max(minY - c.y, 0, c.y - maxY), d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d > cfg.vista) return; if (!n?.mesh) s++; if (size > minSize && d < F * size) { const h = size / 2; for (let k = 0; k < 4; k++) { const x = x0 + (k & 1) * h, z = z0 + (k >> 1) * h; mirar(nodos.get(clave(h, Math.round(x / h), Math.round(z / h))), h, x, z, minY, maxY); } }
    };
    raices(c, (n) => mirar(n, n.size, n.x0, n.z0, n.minY, n.maxY)); return s;
  }
  /** Hace un trozo; devuelve false si no ha dado tiempo antes de `limite` y hay que seguir en el próximo fotograma. */
  function construir(n, limite) {
    const s = n.size;
    const mEnd = 2 * F * s * 0.985, mStart = mEnd * 0.72;
    const p = n.padre, f = p && (p.familia ||= crearFamilia(campo, p, res)); if (f && !f.alturas(limite)) return false;
    const t0 = now(), r = generarTrozo(campo, n.x0, n.z0, s, res, mStart, mEnd, true, f ? f.de(n.ix & 1, n.iz & 1) : null);
    if (f && !--f.quedan) p.familia = null; if (s > minSize) { n.H = r.H; n.bio = r.bio; }
    const m = new THREE.Mesh(r.geo, mat);
    m.matrixAutoUpdate = false; m.updateMatrix();
    m.receiveShadow = true;
    m.castShadow = s <= minSize * 4;
    m.visible = false;
    m.userData.nodo = n;
    n.mesh = m; n.minY = r.minY; n.maxY = r.maxY;
    grupo.add(m);
    generados++; montar1 = lerp(montar1, now() - t0, 0.1); return true;
  }
  function quitar(n) { grupo.remove(n.mesh); n.mesh.geometry.dispose(); n.mesh = n.H = n.bio = n.familia = null; }
  /** `luego`: otro sitio cuyos trozos conviene ir teniendo (la llegada, durante la bajada). Se hacen cuando ya no falta ninguno de los que se ven desde `c`. */
  function update(c, presupuestoMs = cfg.presupuesto ?? 5, luego = null) {
    marca++;
    visibles.length = 0;
    raices(c, visitar);
    for (const ch of grupo.children) ch.visible = false;
    for (const n of visibles) n.mesh.visible = true;
    if (luego) { const v = visibles.length; raices(luego, (n, l) => visitar(n, l, lejosDe)); visibles.length = v; }
    // generar por prioridad (cercanos primero; los niveles gruesos antes que sus hijos)
    let nuevos = 0;
    if (cola.size) {
      const lista = [...cola].sort((a, b) => (a.prio - b.prio) || (b.size - a.size));
      const t0 = now(), limite = t0 + presupuestoMs;
      for (const n of lista) {
        if (n.uso !== marca) { cola.delete(n); continue; }
        if (!construir(n, limite)) break; cola.delete(n); if (n.prio < lejosDe) nuevos++;
        if (now() + montar1 > limite) break; // el siguiente ya no cabe
      }
      tiempoTrozos += now() - t0;
    }
    pendientes = nuevos; for (const n of cola) if (n.prio < lejosDe) pendientes++;
    // liberar trozos que no se usan desde hace rato
    if (nodos.size > cfg.maxNodos) {
      const viejos = [...nodos.values()].filter((n) => n.mesh && marca - n.uso > 90).sort((a, b) => a.uso - b.uso);
      for (const n of viejos.slice(0, nodos.size - cfg.maxNodos)) { quitar(n); nodos.delete(n.k); }
      for (const [k, n] of nodos) if (!n.mesh && marca - n.uso > 90) nodos.delete(k);
    }
    return pendientes;
  }
  function dispose() {
    for (const n of nodos.values()) if (n.mesh) n.mesh.geometry.dispose();
    nodos.clear(); cola.clear();
    grupo.clear();
  }
  return {
    grupo, update, dispose, faltan,
    /** Lo que tarda de media un trozo en este equipo, en milisegundos. */
    get coste() { return generados ? tiempoTrozos / generados : 0; },
    get pendientes() { return pendientes; }, get generados() { return generados; },
    get visibles() { return visibles.length; }, rootSize,
  };
}

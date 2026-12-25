/* ================================================================== */
/*  GLSL · mundos de un solo material y mundos ciudad (horneado)         */
/* ================================================================== */

const COLOR_MINERAL = /* glsl */`
uniform vec3 uMatA;uniform vec3 uMatB;uniform vec3 uMatC;uniform vec4 uMatP;uniform vec4 uFac;uniform vec4 uPol;
vec3 tono(float t){return 0.5+0.5*cos(6.28318*(t+vec3(0.0,0.33,0.67)));}
// Cuántos ruidos pide cada material: los tres primeros son de todos
#if PATRON==1||PATRON==7||PATRON==10
#define N_MINERAL (PATRON==1?7:6)
#elif PATRON==6&&defined(I_VOL)
#define N_MINERAL 9
#elif PATRON==6
#define N_MINERAL 6
#elif PATRON==4||PATRON==5||PATRON==8
#define N_MINERAL 5
#elif PATRON==0
#define N_MINERAL 4
#elif PATRON==12
#define N_MINERAL 11
#else
#define N_MINERAL 3
#endif
void pinta(vec3 n,vec4 R,float cav,float alt,out vec3 col,out float m){
  vec3 p=n*uBase.x+uSem,q=p;float h=R.a;
  vec4 Z[N_MINERAL];
  for(int k=uCero;k<N_MINERAL;k++){
    vec3 x=n*24.0+uSem;int o=5;
    RUIDO(1,n*88.0+uSem.zxy,1)
    RUIDO(2,n*2.6+uSem*1.4,5)
#if PATRON==0
    RUIDO(3,n*3.0+uSem,TRES)
#elif PATRON==1
    RUIDO(3,p*1.1,TRES)
    RUIDO(4,p*2.0,TRES)
    RUIDO(5,p*1.3+Z[3].xyz*0.7,1)
    RUIDO(6,p*3.4+Z[4].xyz*0.5+vec3(8.0),1)
#elif PATRON==4
    RUIDO(3,p*0.8,TRES)
    if(k==4)q=p+Z[3].xyz*0.8;
    RUIDO(4,q*1.5,4)
#elif PATRON==5
    RUIDO(3,n*uPol.x*0.9+uSem,TRES)
    RUIDO(4,n*3.1+uSem*1.9,h<uNiv.w?5:0)
#elif PATRON==6
    RUIDO(3,n*2.0+uSem,TRES)
    RUIDO(4,n*3.2+uSem+Z[3].xyz*0.4,6)
    RUIDO(5,n*5.0+uSem.yzx,5)
#ifdef I_VOL
    RUIDO(6,n*16.0+uSem,TRES)
    RUIDO(7,n*40.0,1)
    RUIDO(8,n*30.0+uSem,1)
#endif
#elif PATRON==7
    RUIDO(3,n*2.0+uSem,TRES)
    RUIDO(4,n*6.0+uSem,TRES)
    RUIDO(5,n*7.0+uSem,3)
#elif PATRON==8
    RUIDO(3,n*1.6+uSem,TRES)
    RUIDO(4,n*2.0+uSem+Z[3].xyz*0.6,6)
#elif PATRON==10
    RUIDO(3,n*9.0+uSem,TRES)
    RUIDO(4,n*2.2+uSem,5)
    RUIDO(5,n*3.4+uSem.zxy,4)
#elif PATRON==12
    RUIDO(3,p*0.9,TRES)
    RUIDO(4,p*2.7,TRES)
    if(k==5)q=p+Z[3].xyz*0.9+Z[4].xyz*0.22;
    RUIDO(5,q*1.1,1)
    RUIDO(6,q*2.6+vec3(5.0),1)
    RUIDO(7,q*6.0+vec3(1.0),1)
    RUIDO(8,q*0.8,5)
    RUIDO(9,q*0.7+9.0,1)
    RUIDO(10,q*0.8+vec3(17.0),1)
#endif
${OCTAVAS()}
    Z[k]=vec4(r,0.0);
  }
  float gr=Z[0].x,g2=Z[1].x,g3=Z[2].x;
  vec3 c1,c2,h1,h2;float d1,d2;
  col=uMatA;m=1.0;
#if PATRON==0
  // Hierro meteorítico: láminas de Widmanstätten por granos + óxido en las tierras bajas
  vec3 nw=normalize(n+Z[3].xyz*0.05);
  semillas(nw,3.2,uSem*0.6,c1,c2,h1,h2,d1,d2);
  vec3 t1,t2;base2(c1,t1,t2);vec2 uv=vec2(dot(n-c1,t1),dot(n-c1,t2));
  float la=0.0;
  for(int i=0;i<3;i++){
    float a=h1.x*3.14159+float(i)*1.0472;
    float x=(uv.x*cos(a)+uv.y*sin(a))*uMatP.x;float y=(-uv.x*sin(a)+uv.y*cos(a))*uMatP.x;
    float id=floor(x);float hs=ph_hash11(id*3.1+float(i)*17.0+h1.y*91.0);
    float tr=smoothstep(0.1,0.3,sin(y*0.35+hs*40.0)*0.5+0.5);
    la=max(la,smoothstep(0.42,0.30,abs(fract(x)-0.5))*step(0.45,hs)*tr*(0.5+0.5*hs));
  }
  col=mix(uMatA,uMatA*0.52,la);
  col*=0.93+0.14*h1.z;
  float ox=smoothstep(0.02,0.38,g3*0.8-(alt-0.42)*1.1+gr*0.25-cav*0.8+uMatP.y);
  col=mix(col,mix(uMatB,uMatC,sat(gr*0.9+0.45)),ox*0.96);m=1.0-ox*0.94;
#elif PATRON==1
  // Oro nativo: pliegues, vetas de cuarzo y sombras de sulfuro
  float v=abs(Z[5].x),v2=abs(Z[6].x);
  float ve=max(smoothstep(0.045,0.01,v),smoothstep(0.03,0.008,v2)*0.8)*smoothstep(-0.1,0.25,g3);
  col=uMatA*(0.90+0.22*gr)*mix(vec3(1.0),vec3(1.0,0.86,0.72),smoothstep(0.1,0.5,-g3));
  col=mix(col,uMatB,ve);m=1.0-ve*0.95;
  col*=clamp(1.0+cav*1.6,0.45,1.25);
#elif PATRON==2
  // Cobre: rojo vivo en las crestas, óxido pardo y pátina verde donde hubo agua
  float pa=smoothstep(-0.02,0.30,g3*0.75-(alt-0.45)*1.35-cav*1.6+gr*0.22+uMatP.y);
  float ox=smoothstep(-0.25,0.2,g3*0.6+(0.55-alt)*0.6+gr*0.3);
  col=mix(uMatA,uMatC,ox*0.75);m=1.0-ox*0.35;
  col=mix(col,uMatB*(0.75+0.5*sat(gr+0.5)),pa*0.96);m=mix(m,0.0,pa);
#elif PATRON==3
  // Diamante: gema tallada con zonas de grafito
  semillas(n,uFac.x,uSem*0.77,c1,c2,h1,h2,d1,d2);
  float gf=smoothstep(0.08,0.2,g3+uMatP.y);
  float bd=bordeCelda(n,c1,c2)*uFac.x;
  {vec3 e1,e2,k1,k2;float f1,f2;semillas(n,uFac.x*2.7,uSem*0.19,e1,e2,k1,k2,f1,f2);
  col=mix(uMatA,uMatB,h1.y*h1.y)*(0.72+0.36*h1.z+0.20*k1.x);}
  col=mix(col,uMatC,exp(-bd*bd*900.0)*0.35);
  col=mix(col,vec3(0.018,0.018,0.022)*(1.0+gr*0.8+0.8*smoothstep(0.7,1.0,g2)),gf);m=1.0-gf;
#elif PATRON==4
  // Obsidiana: vidrio negro con bandas de flujo
  float fl=sin(dot(q,normalize(vec3(0.4,1.0,0.3)))*uMatP.x+Z[4].x*5.0);
  col=mix(uMatA,uMatB,smoothstep(0.2,1.0,fl)*0.8);
  float ce=smoothstep(0.18,0.34,g3+gr*0.12);col=mix(col,uMatC*(0.8+0.4*gr),ce*0.7);m=1.0-ce*0.85;
  col+=smoothstep(0.86,0.98,g2)*0.05*(1.0-ce);
#elif PATRON==5
  // Sal: polígonos blancos y lagunas de salmuera de colores
  semillas(normalize(n+Z[3].xyz*0.10/uPol.x),uPol.x,uSem*0.53,c1,c2,h1,h2,d1,d2);
  float bd=bordeCelda(n,c1,c2)*uPol.x;
  col=mix(uMatA,uMatB,smoothstep(0.0,0.6,g3+0.25)*0.6)*(0.93+0.12*h1.z+0.08*gr);
  col*=1.0-0.35*exp(-bd*bd*320.0);m=0.12;
  if(h<uNiv.w){
    float pr=sat((uNiv.w-h)/max(uNiv.w-uNiv.x,0.02));
    // Como en las fuentes termales, el color va por hondura: orilla, banda media y fondo, con orlas de sal
    float hs=h-cav*max(uNiv.z-max(uNiv.x,uNiv.w),0.03);
    float ho=sat(mix(pr,(uNiv.w-hs)/max(uNiv.w-uNiv.x,0.02),0.75));
    float z=sat(ho*1.25+Z[4].x*0.30+gr*0.07);
    vec3 sa=mix(uAgua[0],uAgua[2],smoothstep(0.08,0.30,z));
    sa=mix(sa,uAgua[1],smoothstep(0.30,0.56,z));
    sa*=1.0-0.62*smoothstep(0.55,1.0,z);
    float orla=smoothstep(0.55,1.0,sin(z*34.0+gr*3.0))*(1.0-smoothstep(0.10,0.42,z));
    col=mix(uMatA*1.02,sa,smoothstep(0.0,0.16,pr+ho*0.4));
    col=mix(col,mix(uMatA,sa,0.4),orla*0.5);m=1.0;
  }
#elif PATRON==6
  // Azufre (como Ío): depósitos amarillos, naranjas y blancos, calderas negras y anillos rojos
  float a=Z[4].x,b=Z[5].x;
  col=mix(uMatA,uMatB,smoothstep(-0.12,0.35,a+gr*0.15));
  col=mix(col,uMatC,smoothstep(0.08,0.4,b+gr*0.1+abs(n.y)*0.18-0.05));
  col=mix(col,uMatA*vec3(0.75,0.85,0.35),smoothstep(0.16,0.4,-a+b*0.3)*0.7);
  col*=1.0+gr*0.18+cav*0.8;m=0.0;
#ifdef I_VOL
  vec3 nd=n+Z[6].xyz*0.012;float bn=Z[7].x,bm=Z[8].x;
  for(int i=uCero;i<I_VOL;i++){
    vec4 v=uVol[i];vec3 dv=nd-v.xyz;float d=length(dv)/v.w;float hs=ph_hash13(v.xyz*50.0);
    if(d<5.0){
      col=mix(col,uPal[4],exp(-(d-1.9)*(d-1.9)*3.4)*step(0.35,hs)*0.85);
      col=mix(col,uHieloCol,exp(-(d-3.1)*(d-3.1)*2.2)*step(hs,0.5)*0.55);
      float cn=smoothstep(0.62,0.4,d+b*0.25);
      col=mix(col,vec3(0.03,0.02,0.018),cn*0.93);
      float br=smoothstep(0.2,0.08,d+0.05*bn);m=max(m,max(br,cn*smoothstep(0.75,0.95,1.0-abs(bm))*0.55)*step(0.25,hs));
    }
  }
#endif
#elif PATRON==7
  // Malaquita: bandas concéntricas alrededor de centros de crecimiento
  vec3 nw=normalize(n+Z[3].xyz*0.10+Z[4].xyz*0.018);
  semillas(nw,uMatP.x,uSem*0.7,c1,c2,h1,h2,d1,d2);
  float r=d1*uMatP.x*(6.0+7.0*h1.x)+h1.y*8.0+Z[5].x*0.5;
  float b=0.5+0.5*sin(r*2.6);b=mix(b,0.5+0.5*sin(r*6.1+1.0),0.35);
  float fi=pow(max(0.5+0.5*sin(r*1.13+h1.z*6.0),0.0),9.0);
  col=mix(uMatA,uMatB,smoothstep(0.15,0.9,b));col=mix(col,uMatC,fi*0.75);
  float bd=bordeCelda(nw,c1,c2)*uMatP.x;col*=0.72+0.28*smoothstep(0.0,0.10,bd);
  col*=1.0+gr*0.12;m=0.75;
#elif PATRON==8
  // Ámbar: miel translúcida con burbujas, hojas y astillas atrapadas
  float a=Z[4].x;
  col=mix(uMatA,uMatB,smoothstep(-0.35,0.4,a+gr*0.08));
  col=mix(col,uMatC,smoothstep(0.18,0.5,-a+0.15*sin(dot(n,vec3(0.3,1.0,0.2))*16.0+a*7.0)));
  semillas(n,17.0,uSem*0.9,c1,c2,h1,h2,d1,d2);
  float bu=d1*17.0;float rb=0.10+0.16*h1.x;
  float on=step(0.62,h1.y);
  col=mix(col,uMatB*1.25,on*smoothstep(rb,rb*0.8,bu)*0.6);col*=1.0-0.45*on*exp(-cuad((bu-rb)*26.0));
  semillas(n,7.0,uSem*0.37,c1,c2,h1,h2,d1,d2);
  vec3 t1,t2;base2(c1,t1,t2);float an=h1.x*6.283;vec2 uv=vec2(dot(n-c1,t1),dot(n-c1,t2))*7.0;
  uv=vec2(uv.x*cos(an)-uv.y*sin(an),uv.x*sin(an)+uv.y*cos(an));
  float ho=length(vec2(uv.x*(1.0+0.6*uv.x),uv.y*3.2+uv.x*uv.x*0.8))-0.30;
  float ne=smoothstep(0.02,0.0,abs(uv.y*3.2+uv.x*uv.x*0.8)*0.4)+smoothstep(0.35,0.5,abs(sin((uv.x+abs(uv.y)*1.4)*40.0)))*0.25;
  col=mix(col,vec3(0.10,0.035,0.008)*(1.0+ne*2.0),smoothstep(0.03,0.0,ho)*step(0.80,h1.z)*0.75);
  m=0.9;
#elif PATRON==9
  // Amatista: prismas violetas con puntas claras, matriz de cuarzo y toques de citrino
  semillas(n,uFac.x,uSem*0.77,c1,c2,h1,h2,d1,d2);
  vec3 e1,e2,k1,k2;float f1,f2;semillas(n,uFac.x*2.7,uSem*0.19,e1,e2,k1,k2,f1,f2);
  float pu=smoothstep(0.55,0.0,d1*uFac.x);
  col=mix(uMatA,uMatB,sat(pu*0.55+h1.y*0.35+k1.x*0.3-0.2));
  float bd=bordeCelda(n,c1,c2)*uFac.x;
  col=mix(col,uMatB*1.25,exp(-bd*bd*700.0)*0.5);
  float mz=smoothstep(0.14,0.3,g3);col=mix(col,vec3(0.80,0.76,0.84)*(0.85+0.2*gr),mz*0.85);
  float ci=smoothstep(0.22,0.4,-g3);col=mix(col,uMatC*(0.6+0.6*k1.y),ci*0.8);
  m=1.0-mz*0.5;
#elif PATRON==10
  // Ópalo: fondo lechoso con parches de colores que cambian con la luz (m = intensidad del juego de color)
  float a=Z[4].x;
  col=mix(uMatA,uMatB,smoothstep(-0.3,0.35,a));
  semillas(normalize(n+Z[3].xyz*0.02),13.0,uSem*0.9,c1,c2,h1,h2,d1,d2);
  float zo=smoothstep(-0.12,0.22,Z[5].x);
  vec3 e1,e2,k1,k2;float f1,f2;semillas(n,41.0,uSem*0.5,e1,e2,k1,k2,f1,f2);
  float hu=h1.x*0.8+k1.x*0.22;
  float ch=zo*(0.45+0.55*h1.y);
  col=mix(col,tono(hu)*0.85,ch*0.55);
  col=mix(col,uMatC,smoothstep(0.2,0.42,-a)*0.7);m=ch;
#elif PATRON==11
  // Bismuto: cada peldaño oxida en un color
  semillas(n,uFac.x,uSem*0.77,c1,c2,h1,h2,d1,d2);
  vec3 t1,t2;base2(c1,t1,t2);float an=h1.x*1.5708;vec3 u1=t1*cos(an)+t2*sin(an),u2=cross(c1,u1);
  vec3 dv=(n-c1)*uFac.x;float d=max(abs(dot(dv,u1)),abs(dot(dv,u2)));
  float pa=floor(d*uFac.z);
  float hu=h1.y+pa*0.085+g3*0.35;
  col=mix(vec3(0.62,0.55,0.60),tono(hu)*vec3(1.0,0.82,0.95),0.72)*(0.85+0.2*gr);
  float bo=smoothstep(0.42,0.58,fract(d*uFac.z));col*=0.80+0.28*bo;m=1.0;
#elif PATRON==12
  // Mármol: vetas finas sobre blanco
  float v=pow(max(1.0-abs(Z[5].x),0.0),13.0),v2=pow(max(1.0-abs(Z[6].x),0.0),17.0),v3=pow(max(1.0-abs(Z[7].x),0.0),18.0);
  float nb=smoothstep(-0.3,0.5,Z[8].x);
  col=mix(uMatA,uMatA*0.80,nb*0.7);
  col=mix(col,uMatB,sat(v*1.0*smoothstep(-0.25,0.3,g3+0.15)+v2*0.65*smoothstep(-0.2,0.2,Z[9].x)+v3*0.28));
  float au=pow(max(1.0-abs(Z[10].x),0.0),24.0)*smoothstep(0.0,0.3,g3);
  col=mix(col,uMatC,au*0.9);col*=1.0+gr*0.05;m=0.55;
#else
  // Mercurio: metal líquido, casi sin rasgos
  col=uMatA*(0.95+0.1*g3);m=1.0;
#endif
}
`;

const CIUDAD_COMUN = /* glsl */`
// Trama urbana: grandes centros con rondas y avenidas radiales, ciudades menores y manzanas.
// Devuelve x = altura de edificios, y = luz de calles y avenidas, z = densidad, w = identificador del barrio
uniform vec4 uUrb;   // densidad de centros, trazado, altura, extensión
float linU(float x,float w){return smoothstep(w,w*0.35,abs(x));}
// ex = dónde hay ciudad (extension); h1 vuelve con los números al azar de la manzana
float extension(float ruido){return smoothstep(0.0,0.16,ruido*0.8+uUrb.w-0.5);}
vec4 urbe(vec3 n,float ex,out vec3 h1){
  vec3 c1,c2,h2,t1,t2;float d1,d2;
  float luz=0.0,den=0.15,alt=0.0;
  float K=uUrb.x;float bar=0.0;
  for(int s=uCero;s<4;s++){ // tres tamaños de ciudad y, en la última vuelta, los barrios
    semillas(n,s<3?K:uUrb.x*uUrb.y,uSem*(s<3?0.4+0.21*float(s):0.83),c1,c2,h1,h2,d1,d2);
    base2(c1,t1,t2);
    if(s==3)break;
    float d=d1*K,an=atan(dot(n-c1,t2),dot(n-c1,t1));
    float on=s==0?1.0:step(0.25,h1.y);
    float R=0.34+0.3*h1.x;
    float nr=floor(4.0+h1.z*6.0);
    float cae=smoothstep(R*1.25,R*0.25,d);
    float an_=linU(fract(d/R*nr)-0.5,0.026*nr/4.0)*step(d,R*1.05);
    float na=floor(5.0+h1.y*9.0)*(d<R*0.5?1.0:2.0);
    float ra=linU((fract(an/6.28318*na)-0.5)*6.28318/na*d,0.0055*(1.0+0.6*h1.x))*step(0.02,d)*step(d,R*1.9)*smoothstep(R*1.9,R*0.9,d);
    float nu=exp(-d*d/(R*R*0.05));
    luz=max(luz,on*(an_*0.55*cae+ra*0.7+nu*0.9)*(s==0?1.0:s==1?0.8:0.6));
    float bd=bordeCelda(n,c1,c2)*K;
    luz=max(luz,linU(bd,s==0?0.009:0.010)*(s==0?0.95:0.7));
    den=max(den,on*cae*(s==0?1.0:0.85));
    if(s==1)bar=h1.x;
    K*=2.7;
  }
  float a=h1.x*1.5708;
  vec2 uv=vec2(dot(n-c1,t1),dot(n-c1,t2));uv=vec2(uv.x*cos(a)-uv.y*sin(a),uv.x*sin(a)+uv.y*cos(a));
  float G=uUrb.x*uUrb.y*(4.0+4.0*floor(h1.y*3.0));
  vec2 g=uv*G,ig=floor(g),fg=g-ig;
  float hs=ph_hash13(vec3(ig,h1.z*97.0));
  float hs2=ph_hash13(vec3(ig*1.7+3.0,h1.x*53.0));
  if(hs2>0.55){vec2 g2=fg*2.0;ig=ig*2.0+floor(g2)+100.0;fg=fract(g2);hs=ph_hash13(vec3(ig,h1.y*31.0));}
  float bo=min(min(fg.x,1.0-fg.x),min(fg.y,1.0-fg.y));
  float ma=smoothstep(0.04,0.12,bo);
  alt=ma*(0.15+0.85*pow(hs,2.2))*mix(0.25,1.0,den);
  luz=max(luz,(1.0-ma)*0.26*den);
  luz+=ma*(0.05+0.75*pow(hs,7.0)+0.10*step(0.6,hs2))*(0.2+0.8*den);
  return vec4(alt*ex,luz*ex,den*ex,bar);
}
`;

const ALTURA_CIUDAD = /* glsl */`
${CIUDAD_COMUN}
float alturaCiudad(vec3 n,float h,float ruido){
  vec3 h1;vec4 u=urbe(n,extension(ruido),h1);
  return h*0.35+u.x*uUrb.z+u.z*uUrb.z*0.5;
}
`;

const COLOR_CIUDAD = /* glsl */`
${CIUDAD_COMUN}
uniform vec3 uMatA;uniform vec3 uMatB;uniform vec3 uMatC;
void pinta(vec3 n,vec4 R,float cav,float alt,out vec3 col,out float m){
  vec4 Z[4];
  for(int k=uCero;k<4;k++){
    vec3 x=n*24.0+uSem;int o=5;
    RUIDO(1,n*2.2+uSem*1.6,5)
    RUIDO(2,n*1.7+uSem*0.6,5)
    RUIDO(3,n*2.9+uSem*0.9,5)
${OCTAVAS()}
    Z[k]=vec4(r,0.0);
  }
  float gr=Z[0].x,g3=Z[1].x,ex=extension(Z[2].x);
  vec3 h1;vec4 u=urbe(n,ex,h1);
  col=mix(uMatA,uMatB,sat(h1.y*0.8+g3*0.6))*(0.72+0.45*u.x+0.25*gr);
  col=mix(col,uMatC,step(0.86,h1.z)*0.55);
  // de día las grandes avenidas se ven como trazos oscuros
  col*=1.0-0.42*smoothstep(0.45,0.8,u.y);
  float pq=step(h1.z,0.10)*smoothstep(0.5,0.2,u.z);
  col=mix(col,uPal[4]*(0.8+0.6*gr),pq*0.85);
  col*=clamp(1.0+cav*0.7,0.55,1.35);
  // Zonas sin urbanizar: reservas naturales y embalses
  vec3 na=mix(uPal[5],uPal[4],smoothstep(-0.2,0.3,g3+gr*0.3))*(0.8+0.4*gr);
  float ag=smoothstep(0.10,0.13,Z[3].x);
  na=mix(na,uAgua[0],ag);
  col=mix(na,col,ex);
  m=sat(u.y*(1.0-pq*0.8));
}
`;

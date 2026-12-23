/* ================================================================== */
/*  GLSL · color de la superficie (horneado)                            */
/* ================================================================== */
// Salida: rgb = raíz del albedo lineal; a = máscara cuyo significado depende del planeta (ver ALFA_*):
//   brillo (agua = 1, hielo ~0.35, roca ~0), incandescencia (lava), luces nocturnas (ciudad) o metal (minerales).

const COLOR_COMUN = /* glsl */`
uniform highp samplerCube uRelieve;
uniform vec3 uSem;uniform vec4 uBase;uniform vec4 uPlac;
uniform vec4 uNiv;      // p03, p50, p97, nivel del mar (-9 si no hay)
uniform vec3 uPal[6];   // rampa bajo→alto (0-3) y dos provincias geológicas (4, 5)
uniform vec4 uTono;     // provincias: frecuencia, mezcla A, mezcla B, grano
uniform vec4 uTono2;    // estratos: cantidad y frecuencia; pendiente (+ clara, - oscura); cavidad
uniform vec3 uAgua[3];  // profunda, somera, plancton
uniform vec4 uAguaP;    // plancton, plataforma, turbidez, ríos
uniform vec3 uBio[9];uniform vec4 uClima; // base, caída con la latitud, con la altitud, humedad
uniform vec4 uOjo;      // punto subestelar + intensidad (mundos acoplados a su estrella)
uniform vec4 uHielo;    // extensión, borde irregular, altitud, espiral
uniform vec3 uHieloCol;
uniform vec4 uJov[6];uniform float uJovR;
uniform vec4 uVol[8];
uniform vec4 uLava;     // lagos, ríos, costra, -
uniform vec4 uCuenca;
uniform vec4 uMares;
vec3 rampa(float t){
  t=clamp(t,0.0,1.0);
  if(t<0.33)return mix(uPal[0],uPal[1],t/0.33);
  if(t<0.66)return mix(uPal[1],uPal[2],(t-0.33)/0.33);
  return mix(uPal[2],uPal[3],(t-0.66)/0.34);
}
float rayosDe(vec3 n,vec4 c){
  vec3 d3=n-c.xyz;float d=length(d3)/c.w;
  if(d>17.0)return 0.0;
  vec3 t1,t2;base2(c.xyz,t1,t2);
  float an=atan(dot(d3,t2),dot(d3,t1));vec3 ci=vec3(cos(an),sin(an),0.0);
  float k=sn(ci*3.3+c.xyz*40.0)*0.6+sn(ci*8.0+c.xyz*20.0)*0.55;
  float ray=smoothstep(0.1,0.8,k+0.25*exp(-d*0.4));
  float br=0.65+0.35*sn(n*22.0+uSem);
  return sat((ray*exp(-d*0.2)*br+exp(-(d-1.0)*(d-1.0)*0.9)*0.85)*smoothstep(17.0,9.0,d));
}
`;

const COLOR_ROCA = /* glsl */`
void pinta(vec3 n,vec4 R,float cav,float alt,out vec3 col,out float m){
  vec3 p=n*uBase.x+uSem;
  float h=R.a;float gr=fbm(n*26.0+uSem,5);float gr2=sn(n*90.0+uSem.zxy);
  float t=alt+gr*0.10;
  float fl=0.0;
#ifdef I_TERR
  t+=sn(vec3(h*uTono2.y*0.7,1.0,uSem.x))*0.16;
#endif
  col=rampa(t);
  vec3 wp=n*uTono.x+uSem*1.7;vec3 wq=wp+sn3(wp*1.3)*0.45;
  float pa=smoothstep(-0.02,0.24,fbm(wq,5)+(alt-0.5)*0.35);
  float pb=smoothstep(0.02,0.26,fbm(wq*1.3+vec3(19.0,3.0,7.0),5)-(alt-0.5)*0.4);
  col=mix(col,uPal[4]*(0.72+0.5*t),pa*uTono.y);
  col=mix(col,uPal[5]*(0.72+0.5*t),pb*uTono.z);
#ifdef I_MARES
  {
    float mar=smoothstep(0.0,0.16,fbm(n*uMares.y+uSem*0.7,5)+uMares.x-0.5);
    col=mix(col,uPal[0]*(0.9+0.25*gr),mar*0.9);
  }
#endif
  float pe=length(R.xyz);
  col*=1.0+uTono2.x*0.5*(sin(h*uTono2.y+gr*1.2)+0.5*sin(h*uTono2.y*2.7+1.0));
  col*=1.0+uTono2.z*smoothstep(0.8,4.5,pe);
  col*=clamp(1.0+cav*uTono2.w,0.55,1.6);
  col*=1.0+uTono.w*(gr*0.5+gr2*0.16);
  m=0.02;
#ifdef I_CUENCA
  {
    float d=length(n-uCuenca.xyz)/uCuenca.w;
    col=mix(col,col*0.62+uPal[4]*0.1,smoothstep(0.95,0.6,d)*0.8);
    float ry=rayosDe(n,vec4(uCuenca.xyz,uCuenca.w*0.33));
    col=mix(col,col*1.35+vec3(0.05),smoothstep(0.9,1.3,d)*ry*0.8);
  }
#endif
#ifdef I_JOV
  {
    float ry=0.0;
    for(int i=0;i<I_JOV;i++)ry=max(ry,rayosDe(n,uJov[i]));
    col=mix(col,uPal[3]*1.15+vec3(0.04),ry*uJovR);
  }
#endif
#ifdef I_LIN
  // las grietas dejan ver el material del interior
  col=mix(col,uPal[5],smoothstep(0.01,0.09,-cav)*uAguaP.z);
#endif
#ifdef HAY_MAR
  if(h<uNiv.w){
    float pr=sat((uNiv.w-h)/max(uNiv.w-uNiv.x,0.02));
    col=mix(uAgua[1],uAgua[0],smoothstep(0.0,0.4,pr));m=1.0;
  }else{
    col=mix(col,uAgua[2],smoothstep(0.03,0.0,h-uNiv.w)*0.5);
  }
#endif
  if(uHielo.x>0.0){
    float lt=abs(n.y)+(sn(p*2.2)*0.07+gr*0.07)*uHielo.y+(alt-0.4)*uHielo.z;
    float cp=smoothstep(1.0-uHielo.x,1.0-uHielo.x+0.035,lt);
    vec3 hc=uHieloCol*(0.94+0.12*gr);
    if(uHielo.w>0.0){
      float co=acos(clamp(abs(n.y),0.0,1.0));float an=atan(n.z,n.x)*sign(n.y);
      float es=sin(an*4.0+co*46.0+sn(n*5.0+uSem)*1.3);
      hc=mix(hc,mix(col,uHieloCol,0.35),smoothstep(0.35,0.95,es)*smoothstep(0.02,0.1,co)*0.6*uHielo.w);
    }
    col=mix(col,hc,cp);m=mix(m,0.3,cp);
  }
#ifdef ALFA_LAVA
  {
    float baja=smoothstep(0.62,0.12,alt);
    float r1=pow(1.0-abs(sn(p*1.7+sn3(p*2.0)*0.35)),11.0);
    float r2=pow(1.0-abs(sn(p*4.1+sn3(p*3.0)*0.3+vec3(5.0))),15.0);
    float rio=sat(r1*1.3+r2*0.8)*smoothstep(0.75,0.25,alt)*uLava.y;
    float lago=smoothstep(uLava.x,uLava.x-0.035,alt);
    vec3 c1,c2,h1,h2;float d1,d2;
    vec3 nw=normalize(n+sn3(n*11.0+uSem)*0.012+sn3(n*4.0+uSem)*0.03);
    semillas(nw,uLava.z,uSem*0.41,c1,c2,h1,h2,d1,d2);
    float bd=bordeCelda(nw,c1,c2)*uLava.z;
    float cost=smoothstep(0.02,0.17,bd+gr*0.05)*(0.75+0.25*h1.z);
    vec3 e1,e2,k1,k2;float f1,f2;
    semillas(nw,uLava.z*3.1,uSem*0.23,e1,e2,k1,k2,f1,f2);
    float bd2=bordeCelda(nw,e1,e2)*uLava.z*3.1;
    float fuego=mix(1.0,0.10+0.32*exp(-bd2*bd2*160.0)+0.16*k1.y,cost);
    float em=max(lago*fuego,rio);
#ifdef I_VOL
    for(int i=0;i<I_VOL;i++){
      vec4 v=uVol[i];vec3 dv=n-v.xyz;float d=length(dv)/v.w;
      if(d<1.6){
        vec3 t1,t2;base2(v.xyz,t1,t2);float an=atan(dot(dv,t2),dot(dv,t1));vec3 ci=vec3(cos(an),sin(an),0.0);
        float cal=smoothstep(0.16,0.10,d);
        float col2=pow(1.0-abs(sn(ci*2.6+v.xyz*31.0+vec3(0.0,0.0,d*0.8)+n*7.0*0.35)),10.0)*smoothstep(1.3,0.25,d)*smoothstep(0.1,0.17,d);
        em=max(em,max(cal*(0.55+0.45*fuego),col2*0.9));
      }
    }
#endif
    m=sat(em);
    col=mix(col,col*0.22,max(lago*0.8,sat(em*1.5)));
  }
#endif
}
`;

const COLOR_CLIMA = /* glsl */`
float tienda(float x){return max(0.0,1.0-abs(x));}
void pinta(vec3 n,vec4 R,float cav,float alt,out vec3 col,out float m){
  vec3 p=n*uBase.x+uSem;
  float h=R.a,lat=abs(n.y);
  float gr=fbm(n*24.0+uSem,5);float gr2=sn(n*85.0+uSem.yzx);
  float g3=fbm(n*3.1+uSem*1.3,4);
  bool agua=h<uNiv.w;
  float al=agua?0.0:alt;
  // Temperatura: por latitud, o por distancia al punto subestelar en los mundos acoplados
  float te=uClima.x-pow(lat,1.7)*uClima.y;
  if(uOjo.w>0.0){float cz=dot(n,uOjo.xyz);te=mix(te,uClima.x+0.38*cz-0.12-0.55*smoothstep(0.05,-0.35,cz),uOjo.w);}
  te+=-al*uClima.z+g3*0.10+gr*0.05;
  // Humedad: selvas en el ecuador, cinturón seco subtropical, costas húmedas, sombra de lluvia
  float hu=fbm(n*2.1+uSem*0.9,5)*0.75+0.5+uClima.w;
  hu+=0.22*exp(-pow(n.y*5.5,2.0))-0.26*exp(-pow((lat-0.42)*6.5,2.0))+0.12*exp(-pow((lat-0.78)*6.0,2.0));
  float cos_=smoothstep(0.16,0.0,h-uNiv.w);
  hu+=cos_*0.12-al*0.18+gr*0.12+cav*0.6;
  m=0.02;
  if(agua){
    float pr=sat((uNiv.w-h)/max(uNiv.w-uNiv.x,0.02));
    float so=exp(-pr*mix(26.0,7.0,uAguaP.y));
    col=mix(uAgua[0],uAgua[1],so);
    col=mix(col,uBio[6]*0.8,exp(-pr*90.0)*0.55*(1.0-uAguaP.z));
    if(uAguaP.x>0.0){
      vec3 q=n*3.0+uSem;vec3 g;
      for(int i=0;i<7;i++){snG(q*0.9+vec3(3.0),g);vec3 v=cross(n,g);q+=v*0.05;snG(q*2.3+vec3(9.0),g);q+=cross(n,g)*0.012;}
      float pl=fbm(q*2.2,5);
      float fi=pow(1.0-abs(sn(q*4.5)),5.0);
      col=mix(col,uAgua[2],smoothstep(0.05,0.5,pl+fi*0.22)*uAguaP.x*smoothstep(0.02,0.3,te));
    }
    col*=1.0+gr*0.08;
    m=1.0;
    // Banquisa: placas que se sueltan en el borde
    float bq=te+g3*0.05;
    if(bq<0.14){
      vec3 c1,c2,h1,h2;float d1,d2;
      semillas(n,30.0,uSem*0.2,c1,c2,h1,h2,d1,d2);
      float bd=bordeCelda(n,c1,c2)*30.0;
      float k=smoothstep(0.14,0.03,bq);
      float pla=smoothstep(0.0,0.06,bd-(1.0-k)*0.42)*step(0.25*(1.0-k),h1.x);
      col=mix(col,uHieloCol*(0.88+0.12*h1.y),pla*(0.35+0.65*k));m=mix(m,0.3,pla);
    }
  }else{
    float tt=clamp(te,0.0,1.0)*2.0,mm=clamp(hu,0.0,1.0)*2.0;
    col=vec3(0.0);
    for(int i=0;i<3;i++){float wt=tienda(tt-float(i));if(wt<=0.0)continue;
      for(int j=0;j<3;j++){float wm=tienda(mm-float(j));if(wm<=0.0)continue;col+=uBio[i*3+j]*wt*wm;}}
    // textura de vegetación y suelos
    float veg=smoothstep(0.35,0.7,hu)*smoothstep(0.12,0.3,te);
    col*=1.0+gr*0.32+gr2*mix(0.07,0.14,veg);
    col*=clamp(1.0+cav*uTono2.w,0.6,1.5);
    float pe=length(R.xyz);
    float roca=max(smoothstep(0.55,0.85,al+gr*0.12),smoothstep(3.5,8.0,pe)*0.7);
    col=mix(col,mix(uPal[2],uPal[3],sat(al+gr))*(0.85+0.3*gr2*0.5),roca*0.85);
    // ríos
    if(uAguaP.w>0.0){
      vec3 q=n*5.5+uSem+sn3(n*4.0+uSem)*0.45+sn3(n*13.0+uSem)*0.10;
      float r=abs(sn(q)),r2=abs(sn(q*2.1+vec3(4.0)));
      float an=mix(0.030,0.006,sat(al*2.2));
      float ri=max(smoothstep(an,an*0.3,r),0.7*smoothstep(an*1.3,an*0.4,r2));
      ri*=smoothstep(0.42,0.6,hu)*smoothstep(0.6,0.35,al)*smoothstep(0.1,0.2,te)*uAguaP.w;
      col=mix(col,mix(uAgua[1],uBio[5],0.35)*0.8,ri);m=max(m,ri*0.75);
      col=mix(col,uBio[8],smoothstep(an*5.0,0.0,r)*0.35*smoothstep(0.3,0.5,hu)*(1.0-ri)*step(al,0.6));
    }
    // playas
    col=mix(col,uBio[6]*1.12,smoothstep(0.02,0.0,h-uNiv.w)*0.75*smoothstep(0.1,0.3,te));
    // nieve
    float ni=smoothstep(0.17,0.07,te+sn(p*4.0)*0.02+gr*0.05-pe*0.006);
    col=mix(col,uHieloCol*(0.92+0.12*gr),ni);m=mix(m,0.25,ni);
  }
}
`;

const COLOR_FRAG = (cuerpo) => /* glsl */`
precision highp samplerCube;
${CUBO_GLSL}
${RUIDO_HORNO}
${COLOR_COMUN}
${cuerpo}
void main(){
  vec3 n=normalize(dirCubo(uCara,vUv));
  vec4 R=textureLod(uRelieve,n,0.0);
  float rg=max(uNiv.z-max(uNiv.x,uNiv.w),0.03);
  float alt=(R.a-max(uNiv.x,uNiv.w))/rg;
  float lod=log2(max(uTam/64.0,1.0));
  float cav=(R.a-textureLod(uRelieve,n,lod+0.7).a)/rg;
  vec3 col;float m;
  pinta(n,R,cav,sat(alt),col,m);
  gl_FragColor=vec4(sqrt(clamp(col,0.0,1.0)),clamp(m,0.0,1.0));
}`;

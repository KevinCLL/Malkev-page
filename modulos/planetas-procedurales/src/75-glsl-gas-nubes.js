/* ================================================================== */
/*  GLSL · gigantes gaseosos y nubes (horneado)                          */
/* ================================================================== */

// Perfil de bandas compartido por el horno y la pantalla (los chorros mueven las bandas a distinta velocidad)
const BANDAS_GLSL = /* glsl */`
uniform vec4 uBan;    // nº de bandas, irregularidad, chorros, semilla
uniform vec4 uHexa;   // colatitud del hexágono, intensidad, fase, -
float bandaDe(vec3 n){
  float y=clamp(n.y,-1.0,1.0);float la=asin(y);
  if(uHexa.y>0.0&&y>0.0){
    float co=1.5708-la;float an=atan(n.z,n.x)+uHexa.z;
    float se=mod(an,1.0471976)-0.5235988;
    la+=(uHexa.x-uHexa.x*0.955/cos(se))*exp(-pow((co-uHexa.x)/0.10,2.0))*uHexa.y;
  }
  float b=la/3.14159*uBan.x;
  return b+uBan.y*(0.55*sin(la*3.7+uBan.w)+0.35*sin(la*7.9+uBan.w*2.3)+0.18*sin(la*15.0+uBan.w*0.7));
}
float chorro(float b,float y){return sin(3.14159*b)*smoothstep(1.0,0.72,abs(y))+0.55*exp(-y*y*30.0);}
`;

const GAS_FRAG = /* glsl */`
${CUBO_GLSL}
${RUIDO_HORNO}
${BANDAS_GLSL}
uniform vec3 uSem;
uniform vec3 uGas[6];
uniform vec4 uTur;    // turbulencia, frecuencia, filamentos, pasos
uniform vec4 uGa2;    // contraste, borde de banda, cirros, bruma
uniform vec4 uVort[8];uniform vec4 uVortC[8];
uniform vec4 uPolo;   // color + intensidad
float h1(float x){return fract(sin(x*127.1+uBan.w*31.7)*43758.5453);}
float r1(float x){float i=floor(x),f=fract(x);f=f*f*(3.0-2.0*f);return mix(h1(i),h1(i+1.0),f);}
vec3 color1(float i){int k=int(floor(h1(i*1.7+3.0)*4.999));for(int j=0;j<5;j++){if(j==k)return uGas[j];}return uGas[0];}
vec3 vel(vec3 n){
  float ay=abs(n.y);
  float b=bandaDe(n);
  float u=chorro(b,n.y)*uBan.z;
  vec3 v=cross(vec3(0.0,1.0,0.0),n)*u;
  float borde=0.45+0.55*abs(sin(3.14159*b));
  float polo=smoothstep(0.72,0.94,ay);
  vec3 g1,g2;
  vec3 q=vec3(n.x,n.y*mix(1.9,1.0,polo),n.z)*uTur.y;
  snG(q+uSem,g1);snG(q*2.4+uSem.zxy,g2);
  vec3 e=(cross(n,g1)*0.050+cross(n,g2)*0.036)*uTur.x*mix(borde,2.4,polo);
#ifdef I_VORT
  for(int i=0;i<I_VORT;i++){
    vec4 k=uVort[i];vec3 dv=n-k.xyz;float R=abs(k.w);
    float dl=dv.y/R;float d2=(dot(dv,dv)-dv.y*dv.y*0.0)/(R*R);
    float d=sqrt(dot(dv-vec3(0.0,dv.y,0.0),dv-vec3(0.0,dv.y,0.0))*0.32+dv.y*dv.y)/R;
    v*=mix(1.0,smoothstep(0.6,1.5,d),1.0);
    v+=cross(k.xyz,n)*(k.w>0.0?1.0:-1.0)*uVortC[i].w*exp(-pow(d-0.72,2.0)*6.0)*0.16/max(R,0.05)*R;
    // estela turbulenta a sotavento
    float lo=dot(dv,cross(vec3(0.0,1.0,0.0),k.xyz))*(k.w>0.0?1.0:-1.0);
    e*=1.0+2.2*exp(-dl*dl*1.2)*smoothstep(0.0,R*1.5,lo)*smoothstep(R*9.0,R*2.0,lo);
    e*=mix(0.25,1.0,smoothstep(0.7,1.3,d));
  }
#endif
  return v+e;
}
vec4 pinta(vec3 n){
  vec3 m=n;
  for(int i=0;i<40;i++){if(i>=int(uTur.w))break;m=normalize(m-vel(m)*0.030);}
  float b=bandaDe(m)+fbm(vec3(m.x,m.y*2.6,m.z)*uTur.y*1.6+uSem,6)*0.30*uTur.z;
  float i0=floor(b),f=b-i0;
  float w=uGa2.y;
  vec3 c=mix(color1(i0),color1(i0+1.0),smoothstep(1.0-w,1.0,f));
  c=mix(c,mix(color1(i0-1.0),color1(i0),0.5),smoothstep(w,0.0,f)*0.5);
  // subbandas y filamentos que siguen la corriente
  float su=r1(b*4.3)*0.6+r1(b*11.0+7.0)*0.4;
  float fi=fbm(vec3(m.x*3.0,m.y*30.0,m.z*3.0)*(0.7+0.3*uTur.y)+uSem.yzx,5);
  float fi2=fbm(vec3(m.x*7.0,m.y*16.0,m.z*7.0)+uSem.zxy,4);
  vec3 cm=(uGas[0]+uGas[1]+uGas[2]+uGas[3]+uGas[4])*0.2;
  c=mix(cm,c,uGa2.x);
  c*=1.0+(su-0.5)*0.34*uGa2.x+fi*0.30*uTur.z+fi2*0.12*uTur.z;
  float al=sat(0.42+(lum(c)-lum(cm))*0.9+(su-0.5)*0.34+fi*0.36);
  float torm=smoothstep(0.12,0.45,fi2+0.3*uTur.x)*smoothstep(0.55,0.2,lum(c));
  // polos
  float po=smoothstep(0.62,0.95,abs(n.y)+fi2*0.05);
  c=mix(c,uPolo.rgb*(0.85+0.35*fi2+0.2*su),po*uPolo.w);
  if(uHexa.y>0.0&&n.y>0.0){
    float co=acos(clamp(n.y,-1.0,1.0));float an=atan(n.z,n.x)+uHexa.z;
    float hr=uHexa.x*0.955/cos(mod(an,1.0471976)-0.5235988);
    float x=co-hr;
    c=mix(c,uGas[5],exp(-x*x/0.0007)*0.75*uHexa.y);
    c=mix(c,uGas[5]*0.55,smoothstep(0.02,-0.02,x)*0.45*uHexa.y);
    c=mix(c,uGas[5]*0.22,smoothstep(0.075,0.03,co)*0.85*uHexa.y);
    c*=1.0+0.18*sin(co*150.0)*smoothstep(0.03,0.0,x)*uHexa.y;
  }
#ifdef I_VORT
  for(int i=0;i<I_VORT;i++){
    vec4 k=uVort[i];vec3 dv=n-k.xyz;float R=abs(k.w);
    float d=sqrt(dot(dv-vec3(0.0,dv.y,0.0),dv-vec3(0.0,dv.y,0.0))*0.32+dv.y*dv.y)/R;
    if(d<2.0){
      vec3 dm=m-k.xyz;float dd=length(dm)/R;
      vec3 ea=normalize(cross(vec3(0.0,1.0,0.0),k.xyz)+1e-5);
      float an=atan(dv.y,dot(dv,ea)*0.566);
      float es=sin(an*2.0-log(d+0.08)*7.0*sign(k.w)+fi2*1.5);
      float nu=smoothstep(1.0,0.72,d+fi*0.10);
      vec3 vc=uVortC[i].rgb*(0.86+0.16*es*smoothstep(0.05,0.4,d)+0.2*fi);
      vc*=1.0-0.28*exp(-pow((d-0.62)*7.0,2.0));vc=mix(vc,uVortC[i].rgb*1.12,smoothstep(0.35,0.0,d)*0.5);
      c=mix(c,mix(cm,uGas[4],0.75),exp(-pow((d-1.10)*5.5,2.0))*0.55);
      c=mix(c,vc,nu);al=mix(al,0.75,nu);torm*=1.0-nu;
    }
  }
#endif
  // cirros de metano, sombras incluidas
  if(uGa2.z>0.0){
    float ci=fbm(vec3(m.x*2.2,m.y*11.0,m.z*2.2)+uSem*1.9,6);
    float zo=smoothstep(0.05,0.35,fbm(n*1.5+uSem*0.8,3));
    float k=smoothstep(0.24,0.50,ci)*zo*uGa2.z;
    c=mix(c,vec3(0.92,0.95,1.0),k);al=max(al,k);
  }
  c=mix(c,uGas[4],uGa2.w*0.5);
  return vec4(clamp(c,0.0,1.0),clamp(0.15+0.7*al-0.35*torm,0.0,1.0));
}
void main(){
  // en los mapas pequeños los filamentos caben en menos de un téxel: con una sola muestra salían granulados
  int N=uTam>300.0?1:4;
  vec4 s=vec4(0.0);
  for(int k=uCero;k<N;k++){
    vec2 o=N==1?vec2(0.0):k==0?vec2(-0.25,-0.75):k==1?vec2(0.75,-0.25):k==2?vec2(0.25,0.75):vec2(-0.75,0.25);
    s+=pinta(normalize(dirCubo(uCara,vUv+o/uTam)));
  }
  s/=float(N);
  gl_FragColor=vec4(sqrt(s.rgb),s.a);
}`;

const NUBES_FRAG = /* glsl */`
${CUBO_GLSL}
${RUIDO_HORNO}
uniform vec3 uSem;
uniform vec4 uNub;    // cobertura, escala, turbulencia, borde
uniform vec4 uNub2;   // peso de la latitud, células, cirros, velo
uniform vec4 uCic[6]; // ciclones: dirección + radio (signo = sentido)
uniform vec4 uPol2;   // tormenta de polvo: dirección + radio
uniform vec2 uPolI;   // polvo: intensidad, global
vec3 giro(vec3 n){
  vec3 m=n;
#ifdef I_CIC
  for(int i=0;i<I_CIC;i++){
    vec4 c=uCic[i];float R=abs(c.w);float d=length(m-c.xyz)/R;
    if(d<3.0){float th=sign(c.w)*(5.2*exp(-d*1.5)+0.9*exp(-d*0.7))*smoothstep(3.0,1.2,d);m=rotEje(m,c.xyz,th);}
  }
#endif
  return m;
}
vec3 arrastre(vec3 m,float amp){
  for(int i=0;i<9;i++){
    vec3 a=vec3(0.0);
    for(int j=uCero;j<2;j++){vec3 g;snG(j==0?m*1.7+uSem:m*4.3+uSem.zxy,g);a+=cross(m,g)*(j==0?0.016:0.0040);}
    m=normalize(m+a*amp*sign(m.y+0.02));
  }
  return m;
}
void main(){
  vec3 n=normalize(dirCubo(uCara,vUv));
  float la=abs(n.y);
  vec3 g=giro(n),n7=rotY(n,0.7);
  bool celdas=uNub2.y>0.0,cirros=uNub2.z>0.0,velo=uNub2.w>0.0,polvo=uPolI.x>0.0;
  // El viento arrastra por separado las nubes, los cirros y el polvo
  vec3 m=g,mc=n7,mp=n;
  for(int k=uCero;k<3;k++){
    if((k==1&&!cirros)||(k==2&&!polvo))continue;
    vec3 v=arrastre(k==0?g:k==1?n7:n,k==0?uNub.z:k==1?uNub.z*1.3:2.2);
    if(k==0)m=v;else if(k==1)mc=v;else mp=v;
  }
  vec3 mm=normalize(mix(g,m,0.35));
  vec3 q=normalize(mix(n7,mc,0.7));
  // Todos los ruidos, en un solo bucle para que el sombreador lleve una sola copia de fbm (ver uCero en CUBO_GLSL)
  float F[13];
  for(int k=uCero;k<13;k++){
    vec3 p=vec3(0.0);int o=0;
    if(k==0){p=m*uNub.y+uSem*0.7;o=4;}
    else if(k==1){p=mm*uNub.y*2.3+uSem.zyx;o=3;}
    else if(k==2){p=mm*uNub.y*4.6+uSem.yzx;o=6;}
    else if(k==3){p=mm*uNub.y*13.0+uSem.zxy;o=4;}
    else if(k==4){p=n*90.0+uSem;o=1;}
    else if(k==5){p=n*190.0+uSem;o=1;}
    else if(k==6){p=n*1.9+uSem*1.1;o=celdas?1:0;}
    else if(k==7){p=vec3(q.x*2.4,q.y*7.5,q.z*2.4)+uSem*2.1;o=cirros?6:0;}
    else if(k==8){p=vec3(n.x*13.0,n.y*46.0,n.z*13.0)+uSem;o=cirros?1:0;}
    else if(k==9){p=n*1.4+uSem*1.6;o=cirros?1:0;}
    else if(k==10){p=vec3(m.x*1.6,m.y*4.2,m.z*1.6)+uSem*0.6;o=velo?6:0;}
    else if(k==11){p=mp*3.2+uSem*1.5;o=polvo?7:0;}
    else{p=mp*11.0+uSem;o=polvo?4:0;}
    F[k]=o>0?fbm(p,o):0.0;
  }
  float c=F[0]*0.86+0.20*F[1];
  float gr=F[2];
  // copos: cúmulos sueltos que muerden los bordes
  float cop=1.0-abs(F[3])*2.2;
  float fina=F[4]*0.5+F[5]*0.3;
  float cov=uNub.x+uNub2.x*(0.17*exp(-pow(n.y*6.5,2.0))-0.22*exp(-pow((la-0.42)*5.5,2.0))+0.16*exp(-pow((la-0.73)*5.0,2.0)));
  float th=0.62-cov*1.05;
  float x=c*0.84+gr*0.40+(cop-0.62)*0.12+fina*0.034;
  float de=smoothstep(th,th+uNub.w,x);
  // células convectivas (mar de nubes agrietado)
  if(celdas){
    vec3 c1,c2,h1,h2;float d1,d2;
    semillas(normalize(m+sn3(n*9.0)*0.008),34.0,uSem*0.8,c1,c2,h1,h2,d1,d2);
    float ce=smoothstep(0.02,0.24,bordeCelda(m,c1,c2)*34.0+gr*0.12);
    float zo=smoothstep(0.02,0.25,F[6]*0.5+0.25*c)*uNub2.y;
    de=mix(de,max(de*(0.35+0.65*ce),ce*0.62*smoothstep(th-0.42,th-0.05,x)),zo);
  }
  // cirros: velos finos estirados por el viento
  float ci=0.0;
  if(cirros)ci=smoothstep(0.06,0.55,F[7]+0.16*F[8])*smoothstep(-0.2,0.35,F[9])*uNub2.z;
  float tor=smoothstep(0.05,0.45,c+gr*0.5)*de;
#ifdef I_CIC
  for(int i=0;i<I_CIC;i++){
    vec4 k=uCic[i];float R=abs(k.w);vec3 dv=n-k.xyz;float d=length(dv)/R;
    if(d<2.6){
      vec3 t1,t2;base2(k.xyz,t1,t2);float an=atan(dot(dv,t2),dot(dv,t1));
      float ph=an*sign(k.w)-log(max(d,0.02))*2.9;
      float br=0.5+0.5*sin(ph*2.0+gr*2.2);float br2=0.5+0.5*sin(ph*5.0+gr*3.0+c*4.0);
      float den=smoothstep(0.52,0.22,d+gr*0.10);
      float ar=smoothstep(0.30,0.85,br*0.72+br2*0.30+gr*0.45)*smoothstep(1.55,0.55,d);
      float cu=max(den,ar*0.95);
      float ojo=smoothstep(0.045,0.085,d);
      float mu=exp(-pow((d-0.12)*13.0,2.0))*0.25;
      float k2=smoothstep(2.1,0.9,d);
      de=mix(de,clamp(max(de*0.35*smoothstep(0.7,1.6,d),cu)+mu,0.0,1.0),k2)*mix(0.12,1.0,ojo);
      ci=max(ci*(1.0-k2),smoothstep(1.9,0.7,d)*smoothstep(0.25,0.8,br+gr*0.4)*0.55*ojo);
      tor=mix(tor,cu,k2*0.9);
    }
  }
#endif
  if(velo){
    // velo continuo: capa de nubes que cubre el planeta, con vetas y bandas
    float ve=0.55+0.45*F[10]+gr*0.12;
    de=mix(de,sat(ve),uNub2.w);tor=mix(tor,smoothstep(0.55,0.9,ve),uNub2.w);
  }
  float po=0.0;
  if(polvo){
    float f=F[11]*0.5+0.5;
    float d=length(n-uPol2.xyz)/uPol2.w+(f-0.5)*0.9;
    float zo=max(smoothstep(1.05,0.45,d),uPolI.y*smoothstep(0.35,0.75,f));
    po=zo*(0.55+0.6*f)*uPolI.x;
    po*=0.82+0.36*smoothstep(0.35,0.7,F[12]*0.5+0.5);
  }
  gl_FragColor=vec4(sat(de),sat(ci),sat(tor),sat(po));
}`;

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
    la+=(uHexa.x-uHexa.x*0.955/cos(se))*exp(-cuad((co-uHexa.x)/0.10))*uHexa.y;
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
vec3 color1(float i){return uGas[int(clamp(floor(h1(i*1.7+3.0)*4.999),0.0,4.0))];}
vec4 pinta(vec3 n){
  vec3 m=n; // de dónde viene lo que hay en n: se vuelve atrás a pasos cortos por donde ha soplado el viento
  bool cirros=uGa2.z>0.0;
  int pasos=min(int(uTur.w),40);
  vec4 Z[5];
  for(int t=uCero;t<pasos+5;t++){ // primero los pasos (k<0) y después los cinco ruidos
    int k=t-pasos;
    vec3 u=vec3(0.0),e=vec3(0.0);float re=0.0; // corriente en chorro, remolinos y cuánto pesan
    vec3 x=vec3(m.x,m.y*2.6,m.z)*uTur.y*1.6+uSem,y=x;int o=6;
    RUIDO(1,vec3(m.x*3.0,m.y*30.0,m.z*3.0)*(0.7+0.3*uTur.y)+uSem.yzx,5)
    RUIDO(2,vec3(m.x*7.0,m.y*16.0,m.z*7.0)+uSem.zxy,4)
    RUIDO(3,vec3(m.x*2.2,m.y*11.0,m.z*2.2)+uSem*1.9,cirros?6:0)
    RUIDO(4,n*1.5+uSem*0.8,cirros?3:0)
    if(k<0){
      float b=bandaDe(m),polo=smoothstep(0.72,0.94,abs(m.y));
      u=cross(vec3(0.0,1.0,0.0),m)*(chorro(b,m.y)*uBan.z);
      re=mix(0.45+0.55*abs(sin(3.14159*b)),2.4,polo);
      vec3 q=vec3(m.x,m.y*mix(1.9,1.0,polo),m.z)*uTur.y;
      x=q+uSem;y=q*2.4+uSem.zxy;o=2;
    }
${OCTAVAS({ pide: 'k<0', antes: `
      if(k<0&&i==1)x=y;`, luego: `
      else if(k<0)e+=cross(m,gd)*(i==0?0.050:0.036);` })}
    if(k>=0){Z[k]=vec4(r,0.0);continue;}
    e=e*uTur.x*re;
#ifdef I_VORT
    for(int i=0;i<I_VORT;i++){
      vec4 w=uVort[i];vec3 dv=m-w.xyz;float R=abs(w.w);
      float dl=dv.y/R;
      float d=sqrt(dot(dv-vec3(0.0,dv.y,0.0),dv-vec3(0.0,dv.y,0.0))*0.32+dv.y*dv.y)/R;
      u*=mix(1.0,smoothstep(0.6,1.5,d),1.0);
      u+=cross(w.xyz,m)*(w.w>0.0?1.0:-1.0)*uVortC[i].w*exp(-cuad(d-0.72)*6.0)*0.16/max(R,0.05)*R;
      // estela turbulenta a sotavento
      float lo=dot(dv,cross(vec3(0.0,1.0,0.0),w.xyz))*(w.w>0.0?1.0:-1.0);
      e*=1.0+2.2*exp(-dl*dl*1.2)*smoothstep(0.0,R*1.5,lo)*smoothstep(R*9.0,R*2.0,lo);
      e*=mix(0.25,1.0,smoothstep(0.7,1.3,d));
    }
#endif
    m=normalize(m-(u+e)*0.030);
  }
  float b=bandaDe(m)+Z[0].x*0.30*uTur.z;
  float i0=floor(b),f=b-i0;
  float w=uGa2.y;
  vec3 c=mix(color1(i0),color1(i0+1.0),smoothstep(1.0-w,1.0,f));
  c=mix(c,mix(color1(i0-1.0),color1(i0),0.5),smoothstep(w,0.0,f)*0.5);
  // subbandas y filamentos que siguen la corriente
  float su=r1(b*4.3)*0.6+r1(b*11.0+7.0)*0.4;
  float fi=Z[1].x,fi2=Z[2].x;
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
      vc*=1.0-0.28*exp(-cuad((d-0.62)*7.0));vc=mix(vc,uVortC[i].rgb*1.12,smoothstep(0.35,0.0,d)*0.5);
      c=mix(c,mix(cm,uGas[4],0.75),exp(-cuad((d-1.10)*5.5))*0.55);
      c=mix(c,vc,nu);al=mix(al,0.75,nu);torm*=1.0-nu;
    }
  }
#endif
  // cirros de metano, sombras incluidas
  if(cirros){
    float ci=Z[3].x,zo=smoothstep(0.05,0.35,Z[4].x);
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
void main(){
  vec3 n=normalize(dirCubo(uCara,vUv));
  float la=abs(n.y);
  vec3 g=giro(n),n7=rotY(n,0.7);
  bool celdas=uNub2.y>0.0,cirros=uNub2.z>0.0,velo=uNub2.w>0.0,polvo=uPolI.x>0.0;
  vec3 m=g,mc=n7,mp=n,mm=n,q=n;
  vec4 Z[14];
  for(int t=uCero;t<17;t++){
    int k=t-3; // las tres primeras vueltas son el viento, que arrastra por separado las nubes, los cirros y el polvo
    vec3 y=t==0?g:t==1?n7:n,tira=vec3(0.0);float amp=t==0?uNub.z:t==1?uNub.z*1.3:2.2;
    vec3 x=m*uNub.y+uSem*0.7;int o=k>=0?4:t==0||(t==1&&cirros)||(t==2&&polvo)?18:0;
    RUIDO(1,mm*uNub.y*2.3+uSem.zyx,3)
    RUIDO(2,mm*uNub.y*4.6+uSem.yzx,6)
    RUIDO(3,mm*uNub.y*13.0+uSem.zxy,4)
    RUIDO(4,n*90.0+uSem,1)
    RUIDO(5,n*190.0+uSem,1)
    RUIDO(6,n*9.0,celdas?TRES:0)
    RUIDO(7,n*1.9+uSem*1.1,celdas?1:0)
    RUIDO(8,vec3(q.x*2.4,q.y*7.5,q.z*2.4)+uSem*2.1,cirros?6:0)
    RUIDO(9,vec3(n.x*13.0,n.y*46.0,n.z*13.0)+uSem,cirros?1:0)
    RUIDO(10,n*1.4+uSem*1.6,cirros?1:0)
    RUIDO(11,vec3(m.x*1.6,m.y*4.2,m.z*1.6)+uSem*0.6,velo?6:0)
    RUIDO(12,mp*3.2+uSem*1.5,polvo?7:0)
    RUIDO(13,mp*11.0+uSem,polvo?4:0)
${OCTAVAS({ pide: 'k<0', antes: `
      bool gra=i%2==0;if(k<0)x=gra?y*1.7+uSem:y*4.3+uSem.zxy;`, luego: `
      else if(k<0){
        tira+=cross(y,gd)*(gra?0.016:0.0040);
        if(!gra){y=normalize(y+tira*amp*sign(y.y+0.02));tira=vec3(0.0);}
      }` })}
    if(k>=0)Z[k]=vec4(r,0.0);
    else if(t==0)m=y;
    else if(t==1)mc=y;
    else{mp=y;mm=normalize(mix(g,m,0.35));q=normalize(mix(n7,mc,0.7));}
  }
  float c=Z[0].x*0.86+0.20*Z[1].x;
  float gr=Z[2].x;
  // copos: cúmulos sueltos que muerden los bordes
  float cop=1.0-abs(Z[3].x)*2.2;
  float fina=Z[4].x*0.5+Z[5].x*0.3;
  float cov=uNub.x+uNub2.x*(0.17*exp(-cuad(n.y*6.5))-0.22*exp(-cuad((la-0.42)*5.5))+0.16*exp(-cuad((la-0.73)*5.0)));
  float th=0.62-cov*1.05;
  float x=c*0.84+gr*0.40+(cop-0.62)*0.12+fina*0.034;
  float de=smoothstep(th,th+uNub.w,x);
  // células convectivas (mar de nubes agrietado)
  if(celdas){
    vec3 c1,c2,h1,h2;float d1,d2;
    semillas(normalize(m+Z[6].xyz*0.008),34.0,uSem*0.8,c1,c2,h1,h2,d1,d2);
    float ce=smoothstep(0.02,0.24,bordeCelda(m,c1,c2)*34.0+gr*0.12);
    float zo=smoothstep(0.02,0.25,Z[7].x*0.5+0.25*c)*uNub2.y;
    de=mix(de,max(de*(0.35+0.65*ce),ce*0.62*smoothstep(th-0.42,th-0.05,x)),zo);
  }
  // cirros: velos finos estirados por el viento
  float ci=0.0;
  if(cirros)ci=smoothstep(0.06,0.55,Z[8].x+0.16*Z[9].x)*smoothstep(-0.2,0.35,Z[10].x)*uNub2.z;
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
      float mu=exp(-cuad((d-0.12)*13.0))*0.25;
      float k2=smoothstep(2.1,0.9,d);
      de=mix(de,clamp(max(de*0.35*smoothstep(0.7,1.6,d),cu)+mu,0.0,1.0),k2)*mix(0.12,1.0,ojo);
      ci=max(ci*(1.0-k2),smoothstep(1.9,0.7,d)*smoothstep(0.25,0.8,br+gr*0.4)*0.55*ojo);
      tor=mix(tor,cu,k2*0.9);
    }
  }
#endif
  if(velo){
    // velo continuo: capa de nubes que cubre el planeta, con vetas y bandas
    float ve=0.55+0.45*Z[11].x+gr*0.12;
    de=mix(de,sat(ve),uNub2.w);tor=mix(tor,smoothstep(0.55,0.9,ve),uNub2.w);
  }
  float po=0.0;
  if(polvo){
    float f=Z[12].x*0.5+0.5;
    float d=length(n-uPol2.xyz)/uPol2.w+(f-0.5)*0.9;
    float zo=max(smoothstep(1.05,0.45,d),uPolI.y*smoothstep(0.35,0.75,f));
    po=zo*(0.55+0.6*f)*uPolI.x;
    po*=0.82+0.36*smoothstep(0.35,0.7,Z[13].x*0.5+0.5);
  }
  gl_FragColor=vec4(sat(de),sat(ci),sat(tor),sat(po));
}`;

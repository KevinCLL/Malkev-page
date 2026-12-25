/* ================================================================== */
/*  GLSL · relieve (se hornea una vez por planeta en un mapa cúbico)     */
/* ================================================================== */
// Cada programa sabe hacer los ingredientes de una familia (defines I_*, ver FAMILIAS en 90-cuerpo.js) y uHay dice cuáles usa
// el planeta: su código va entre #ifdef I_X e if(HAY(I_X)).
// Salida: rgb = gradiente tangencial de la altura (por radián), a = altura (sin normalizar, ~-1..1).

const ALTURA_GLSL = /* glsl */`
uniform vec3 uSem;
uniform vec4 uBase;   // frecuencia, deformación, octavas, suavidad de valles
uniform vec4 uCont;   // -, frecuencia relativa, sesgo (más = más mar), relieve interior
uniform vec4 uMont;   // amplitud, frecuencia, afilado, extensión
uniform vec4 uEros;   // amplitud, frecuencia, octavas, pendiente de referencia
uniform vec4 uPlac;   // densidad, desnivel, cordilleras, grietas
uniform vec4 uCrat;   // densidad, profundidad, escalas, proporción
uniform vec4 uMares;  // cantidad, frecuencia, nivel, -
uniform vec4 uCan;    // amplitud, frecuencia, anchura, -
uniform vec4 uCanG;   // cañón gigante: centro + media longitud
uniform vec4 uCanE;   // eje + anchura
uniform vec4 uTerr;   // escalones, suavidad, mezcla, ruido
uniform vec4 uDun;    // amplitud, frecuencia, extensión, -
uniform vec3 uViento;
uniform vec4 uLin;    // número, anchura, amplitud, ondulación
uniform vec4 uPol;    // densidad, grieta, abombado, extensión
uniform vec4 uFac;    // densidad, amplitud, segunda escala, modo
uniform vec4 uVol[8];uniform float uVolA;
uniform vec4 uCuenca; // gran impacto: dirección + radio angular
uniform vec4 uJov[6]; // cráteres jóvenes con rayos
uniform vec4 uIrreg;  // cuerpos sin redondear: alargamiento, frecuencia, detalle, semilla
${INGREDIENTES_GLSL}
#define TEXEL (1.6/uTam)  // ancho de un texel, en radianes: nada se dibuja más fino, o saldría a trazos
#ifdef I_CRAT
float crateres(vec3 nn,float mar){
  float H=0.0,K=uCrat.x,dp=uCrat.y;
  for(int s=0;s<6;s++){
    if(s>=int(uCrat.z))break;
    vec3 off=uSem*0.31+vec3(float(s)*17.3,float(s)*7.1,3.0);
    vec3 i=floor(nn*K+off);
    float pr=uCrat.w*(1.0-0.72*mar);
    for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec3 g=i+vec3(float(x),float(y),float(z));
      vec3 a=ph_hash33(g);vec3 b=fract(a.yzx*vec3(17.31,23.17,11.73)+a.zxy*3.7);
      if(b.x>pr)continue;
      vec3 c=g+a-off;float L=length(c);
      if(abs(L-K)>0.5)continue;
      float d=length(nn-c/L)*K;
      float rad=mix(0.10,0.42,b.y*b.y);
      float u=d/rad;
      if(u>2.4)continue;
      float viejo=b.z;
      float gr=smoothstep(0.2,0.4,rad);
      float piso=mix(1.0,0.55,gr);
      float cu=u*u-1.0;cu=u<1.0?max(cu,-piso)+0.12*gr*exp(-u*u*26.0)*2.2:0.0;
      float bo=exp(-(u-1.0)*(u-1.0)*mix(22.0,9.0,viejo))*0.34;
      float ey=u>1.0?0.10*pow(u,-3.0)*smoothstep(2.4,1.2,u):0.10*smoothstep(0.6,1.0,u);
      H+=(cu*0.8+bo+ey)*dp*(rad/0.42)*mix(1.0,0.35,viejo);
    }
    K*=1.95;dp*=0.62;
  }
  return H;
}
#endif
#ifdef I_CIUDAD
CIUDAD_AQUI
#endif
float altura(vec3 n){
  vec3 p=n*uBase.x+uSem,w=vec3(0.0),q=p,mi=n;
  vec3 Gt=vec3(0.0),gm=vec3(0.0);float hl=0.0; // pendientes del relieve de base y de las cordilleras; grietas
  vec4 R[N_RUIDOS]; // xyz = ruido, w = su pendiente (la de la última octava)
  for(int t=uCero;t<uPide;t++){
    int k=uVueltas[t];
    vec3 x=p*0.8+vec3(4.2,1.3,7.7);int o=TRES; // la primera vuelta es la deformación que comparten todos
    RUIDO(R_BASE,q,min(int(uBase.z),10))
#ifdef I_CONT
    RUIDO(R_CONT,q*uCont.y+vec3(13.0,5.0,2.0),6)
#endif
#ifdef I_PLAC
    RUIDO(R_PLAC1,p*2.6,TRES)
    RUIDO(R_PLAC2,p*7.0,TRES)
#endif
#ifdef I_MONT
    RUIDO(R_MONT,p*0.6+vec3(9.0,2.0,4.0),1)
    RUIDO(R_CRESTA,q*uMont.y+vec3(5.0),min(int(uBase.z),8))
#endif
#ifdef I_VOL
    RUIDO(R_VOL,n*24.0+uSem,1)
    if(k>=R_CONO&&k<R_CONO+8){vec4 v=uVol[k-R_CONO];vec3 dv=n-v.xyz;x=normalize(dv+1e-5)*5.0+v.xyz*9.0;o=length(dv)/v.w<1.35?1:0;}
#endif
#ifdef I_CAN
    RUIDO(R_CAN1,q*uCan.y*2.7,TRES)
    RUIDO(R_CAN2,q*uCan.y*8.0,TRES)
    RUIDO(R_CAN3,p*0.75+vec3(3.0,6.0,1.0),1)
    RUIDO(R_CAN4,p*2.9+vec3(1.0,4.0,9.0),1)
    RUIDO(R_CAN5,n*3.0+uSem,uCanG.w>0.0?1:0)
    RUIDO(R_CAN6,n*11.0+uSem,uCanG.w>0.0?4:0)
    if(k==R_CAN7||k==R_CAN8){
      vec3 xc=q+R[R_CAN1].xyz*0.10/uCan.y+R[R_CAN2].xyz*0.028/uCan.y;
      x=k==R_CAN7?xc*uCan.y+w*0.6:xc*uCan.y*2.3+vec3(7.0);o=1;
    }
#endif
#ifdef I_TERR
    RUIDO(R_TERR1,p*1.9,1)
    RUIDO(R_TERR2,p*6.0,3)
#endif
#ifdef I_DUN
    RUIDO(R_DUN1,n*2.1+uSem,TRES)
    RUIDO(R_DUN2,p*0.8+vec3(2.0,8.0,1.0),1)
#endif
#ifdef I_POL
    RUIDO(R_POL1,n*uPol.x*0.9+uSem,TRES)
    RUIDO(R_POL2,p*0.7+vec3(3.0,1.0,6.0),1)
#endif
#ifdef I_LIN
    RUIDO(R_LIN,n,3*min(int(uLin.x),28))
#endif
#ifdef I_CRAT
    RUIDO(R_CRAT1,n*9.0+uSem,TRES)
    RUIDO(R_CRAT2,n*3.1+uSem,TRES)
#endif
#ifdef I_MARES
    RUIDO(R_MARES,n*uMares.y+uSem*0.7,5)
#endif
#ifdef I_JOV
    RUIDO(R_JOV,n*30.0+uSem,TRES)
#endif
#ifdef I_CUENCA
    RUIDO(R_CUENCA,n*5.0+uSem,TRES)
#endif
#ifdef I_FAC
    RUIDO(R_FAC,p*3.0,uFac.w>1.5?TRES:0)
#endif
#ifdef I_CIUDAD
    RUIDO(R_CIUDAD,n*1.7+uSem*0.6,5)
#endif
#ifdef I_IRREG
    RUIDO(R_IRREG1,n*1.1+uSem*0.7,TRES)
    RUIDO(R_IRREG2,mi*uIrreg.y+uSem*1.7,3)
#endif
    vec3 G=vec3(0.0);mat3 M=mat3(1.0);float f=1.0,c=1.0;
${OCTAVAS({
  pide: 'o!=TRES',
  antes: `
#ifdef I_LIN
      int j=i%3;float fi=float(i/3);
      if(k==R_LIN)x=j==0?n*1.7+vec3(fi*5.0,0.0,uSem.x):j==1?n*6.0+vec3(fi*3.0):n*1.2+vec3(fi*9.1,uSem.z,0.0);
#endif`,
  luego: `
      else if(k==R_BASE){ // las laderas ya empinadas pierden detalle, como si las hubiera gastado el agua
        G+=gd*a;if(i<3)Gt+=(gd*M)*a*f;
        s+=a*v/(1.0+uBase.w*dot(G,G));nr+=a;x=GIRO*x*2.03+vec3(1.7,9.2,4.1);M=GIRO*M;a*=0.5;f*=2.03;
      }
#ifdef I_MONT
      else if(k==R_CRESTA){ // cresta afilada: cada octava pesa lo que deja la anterior
        float t=pow(max(1.0-abs(v),0.0),uMont.z)*c;
        if(i<2)gm+=-sign(v)*gd*a*c*f;
        c=clamp(t*1.9,0.0,1.0);
        s+=t*a;nr+=a;x=x*2.07+vec3(3.1,1.7,5.3);a*=0.5;f*=2.07;
      }
#endif
#ifdef I_LIN
      else if(k==R_LIN){ // una grieta cada tres ruidos: por dónde ondula, a lo ancho y a lo largo, y dónde se corta
        r=vec3(r.yz,v);
        if(j==2){
          vec3 e=normalize(ph_hash33(vec3(fi*3.7+0.5,uSem.x,uSem.y))-0.5);
          vec3 z=ph_hash33(vec3(fi*5.1+1.0,uSem.y,uSem.z));
          float L=dot(n,e)-(z.x-0.5)*1.3+r.x*uLin.w+r.y*uLin.w*0.12;
          float an=uLin.y*(0.35+1.3*z.y*z.y);
          float tr=smoothstep(0.38,0.55,r.z*0.5+0.5+z.z*0.25);
          float am=max(an,TEXEL*2.7);tr*=an/am;
          float u=abs(L)/am;
          if(u<4.0)hl+=tr*(exp(-(u-1.1)*(u-1.1)*5.0)-0.95*exp(-u*u*4.0))*(0.5+0.5*z.z);
        }
      }
#endif`,
})}
    R[k]=vec4(r,length(gd));
    if(k==0){w=r;q=p+w*uBase.y;}
#ifdef I_IRREG
    if(k==R_IRREG1)mi=normalize(n+r*0.10);
#endif
  }
  float h=R[R_BASE].x;
  vec3 gb=Gt*uBase.x;
  float tierra=1.0,cord=0.0;
#ifdef I_CONT
  if(HAY(I_CONT)){
    float c=R[R_CONT].x*1.25+h*0.25-uCont.z;
    tierra=smoothstep(-0.06,0.08,c);
    h=mix(c*0.7-0.07,0.03+0.15*sat(c*1.5)+h*uCont.w,tierra);
  }
#endif
#ifdef I_PLAC
  if(HAY(I_PLAC)){
    vec3 nw=normalize(n+w*0.10+R[R_PLAC1].xyz*0.035+R[R_PLAC2].xyz*0.01);
    vec3 c1,c2,h1,h2;float d1,d2;
    semillas(nw,uPlac.x,uSem*0.37,c1,c2,h1,h2,d1,d2);
    float bd=bordeCelda(nw,c1,c2)*uPlac.x;
    float conv=fract((h1.x+h2.x)*7.31+h1.y*h2.y*13.7)*2.0-1.0;
    h+=(mix((h1.z+h2.z)*0.5,h1.z,smoothstep(0.0,0.2,bd))-0.5)*uPlac.y;
    cord=exp(-bd*bd*42.0)*smoothstep(-0.1,0.5,conv);
    h+=cord*uPlac.z*0.4-exp(-bd*bd*700.0)*smoothstep(0.1,-0.4,conv)*uPlac.w;
  }
#endif
#ifdef I_MONT
  if(HAY(I_MONT)){
    float mk=smoothstep(1.0-uMont.w,1.3-uMont.w,R[R_MONT].x*0.5+0.5);
    mk=max(mk,cord);
    float r=R[R_CRESTA].x;
    h+=uMont.x*mk*(r-0.12)*(0.25+0.75*tierra);
    gb+=gm*uBase.x*uMont.y*uMont.x*mk;
  }
#endif
#ifdef I_EROS
  if(HAY(I_EROS)){
    vec3 gt=gb-n*dot(gb,n);float pe=length(gt);
    vec3 u=gt/max(pe,1e-4);float fz=smoothstep(0.0,uEros.w,pe);
    vec3 dir=cross(n,u)*fz;vec3 acc=u*fz;
    float ea=uEros.x,ef=uEros.y,he=0.0;
    for(int i=0;i<5;i++){
      if(i>=int(uEros.z))break;
      vec4 e=franjas(n*ef+uSem*1.3,dir);
      he+=e.x*ea;
      vec3 ge=e.yzw-n*dot(e.yzw,n);
      acc+=ge*0.7;
      float l=length(acc);
      dir=cross(n,acc)/max(l,1e-4)*min(l,1.0);
      ea*=0.5;ef*=1.93;
    }
    h+=he*(0.3+0.7*smoothstep(-0.25,0.35,h))*(0.15+0.85*tierra);
  }
#endif
#ifdef I_VOL
  for(int i=uCero;i<uCuantos.x;i++){
    vec4 v=uVol[i];vec3 dv=n-v.xyz;float d=length(dv)/v.w;
    if(d<1.35){
      float rg=R[R_CONO+i].x*0.5+R[R_VOL].x*0.25;
      float dd=d*(1.0+0.09*rg);
      float cono=pow(sat(1.0-dd*0.8),2.2)+0.12*sat(1.0-dd);
      float cal=smoothstep(0.17,0.125,dd);
      h+=uVolA*(v.w/0.3)*(mix(cono,0.52,cal)+0.035*rg*sat(1.0-dd)*(1.0-cal));
    }
  }
#endif
#ifdef I_CAN
  if(HAY(I_CAN)){
    // Cauces secos: anchura y hondura cambian a lo largo, y se pierden en vez de cerrar el círculo
    float F=uBase.x*uCan.y,mk=smoothstep(0.0,0.62,R[R_CAN3].x+0.42*R[R_CAN4].x);
    // distancia al cauce principal y a los afluentes
    float d1=abs(R[R_CAN7].x)/max(R[R_CAN7].w*F,0.4*F),d2=abs(R[R_CAN8].x)/max(R[R_CAN8].w*F*2.3,0.9*F);
    float a1=uCan.z*(0.10+0.95*mk)*0.62/F;
    float c1=smoothstep(1.0,0.35,d1/max(a1,TEXEL*2.0))*smoothstep(0.3,2.0,a1/TEXEL)*(0.25+0.75*mk);
    float ce=exp(-cuad(d1*F/(uCan.z*3.2)));
    float a2=a1*0.55*(0.3+0.7*ce);
    float c2=smoothstep(1.0,0.3,d2/max(a2,TEXEL*2.0))*smoothstep(0.3,2.0,a2/TEXEL)*ce*mk;
    h-=uCan.x*max(c1,c2*0.6);
    if(uCanG.w>0.0){
      vec3 e=uCanE.xyz,c=uCanG.xyz;
      float an=atan(dot(n,cross(e,c)),dot(n,c));
      float lt=dot(n,e)+R[R_CAN5].x*0.05+R[R_CAN6].x*0.035;
      float an2=uCanE.w*sqrt(sat(1.0-cuad(an/uCanG.w)));
      float u=abs(lt)/max(an2,1e-4);
      h-=uCan.x*1.6*smoothstep(1.0,0.72,u)*step(0.0001,an2)*(1.0-0.35*smoothstep(0.25,0.05,u));
    }
  }
#endif
#ifdef I_TERR
  if(HAY(I_TERR)){
    float ru=R[R_TERR1].x*uTerr.w+R[R_TERR2].x*uTerr.w*0.6;
    float ht=(h+1.0)*uTerr.x+ru;float fl=floor(ht);
    h=mix(h,(fl+smoothstep(0.5-uTerr.y,0.5+uTerr.y,ht-fl)-ru*0.85)/uTerr.x-1.0,uTerr.z);
  }
#endif
#ifdef I_DUN
  if(HAY(I_DUN)){
    vec3 vt=uViento-n*dot(uViento,n);
    vt=normalize(vt+(R[R_DUN1].xyz*0.45));
    vt=vt-n*dot(vt,n);
    float mk=smoothstep(1.0-uDun.z,1.25-uDun.z,R[R_DUN2].x*0.5+0.5)*smoothstep(0.55,-0.05,h);
    vec4 d=franjas(n*uDun.y+uSem,vt);
    float cre=max(d.x*0.5+0.5,0.0);
    h+=uDun.x*mk*(pow(cre,1.5)*1.3-0.4);
  }
#endif
#ifdef I_POL
  if(HAY(I_POL)){
    vec3 nw=normalize(n+R[R_POL1].xyz*0.10/uPol.x);
    vec3 c1,c2,h1,h2;float d1,d2;
    semillas(nw,uPol.x,uSem*0.53,c1,c2,h1,h2,d1,d2);
    float bd=bordeCelda(nw,c1,c2)*uPol.x;float ag=max(0.0488,TEXEL*1.5*uPol.x);
    float mk=smoothstep(1.0-uPol.w,1.12-uPol.w,R[R_POL2].x*0.5+0.5);
    h+=mk*(uPol.z*(smoothstep(0.0,0.45,bd)-0.5)-uPol.y*exp(-bd*bd/(ag*ag))*min(1.0,0.0488/ag)+(h1.z-0.5)*uPol.z*0.6);
  }
#endif
#ifdef I_LIN
  if(HAY(I_LIN))h+=hl*uLin.z;
#endif
#ifdef I_CRAT
  if(HAY(I_CRAT)){
    float mar=0.0;
#ifdef I_MARES
    if(HAY(I_MARES)){
      mar=smoothstep(0.0,0.16,R[R_MARES].x+uMares.x-0.5);
      h=mix(h,uMares.z+h*0.12,mar);
    }
#endif
    h+=crateres(normalize(n+R[R_CRAT1].xyz*0.006+R[R_CRAT2].xyz*0.012),mar);
  }
#endif
#ifdef I_JOV
  for(int i=uCero;i<uCuantos.y;i++){
    vec4 c=uJov[i];float u=length(n+R[R_JOV].xyz*0.05*c.w-c.xyz)/c.w;
    if(u<2.4){
      float pi=u<1.0?max(u*u-1.0,-0.62)+0.16*exp(-u*u*26.0):0.0;
      h=mix(h,h*0.6,smoothstep(1.2,0.6,u));
      h+=(pi*0.75+0.32*exp(-(u-1.0)*(u-1.0)*26.0)+(u>1.0?0.12*pow(u,-3.0)*smoothstep(2.4,1.2,u):0.12*smoothstep(0.6,1.0,u)))*c.w*2.6;
    }
  }
#endif
#ifdef I_CUENCA
  if(HAY(I_CUENCA)){
    vec3 nn=normalize(n+R[R_CUENCA].xyz*0.02);
    float d=length(nn-uCuenca.xyz)/uCuenca.w;
    float pi=d<1.0?max(d*d-1.0,-0.72):0.0;
    h=mix(h,h*0.35,smoothstep(1.05,0.75,d));
    h+=0.55*pi+0.26*exp(-(d-1.0)*(d-1.0)*60.0)+0.12*exp(-(d-1.42)*(d-1.42)*90.0)+0.07*exp(-(d-1.9)*(d-1.9)*90.0)+0.14*exp(-d*d*40.0);
  }
#endif
#ifdef I_FAC
  if(HAY(I_FAC)){
    vec3 c1,c2,h1,h2;float d1,d2;
    vec3 nw=n;
    if(uFac.w>1.5)nw=normalize(n+w*0.05+R[R_FAC].xyz*0.012);
    semillas(nw,uFac.x,uSem*0.77,c1,c2,h1,h2,d1,d2);
    if(uFac.w<0.5){
      // Gema tallada: cada celda es un plano tangente
      h=h*0.03+(1.0/max(dot(n,c1),0.2)-1.0)*uFac.y+(h1.z-0.5)*0.05;
      if(uFac.z>0.0){
        vec3 e1,e2,k1,k2;float f1,f2;
        semillas(n,uFac.x*2.7,uSem*0.19,e1,e2,k1,k2,f1,f2);
        h+=(1.0/max(dot(n,e1),0.2)-1.0)*uFac.y*uFac.z;
      }
    }else if(uFac.w<1.5){
      // Cristales en escalera (bismuto)
      vec3 t1,t2;base2(c1,t1,t2);
      float an=h1.x*1.5708;vec3 u1=t1*cos(an)+t2*sin(an),u2=cross(c1,u1);
      vec3 dv=(n-c1)*uFac.x;
      float d=max(abs(dot(dv,u1)),abs(dot(dv,u2)));
      float es=uFac.z;float fl=floor(d*es);float fr=d*es-fl;
      float bd=bordeCelda(n,c1,c2)*uFac.x;
      h=h*0.12-(fl+smoothstep(0.42,0.58,fr))/es*uFac.y+(h1.z-0.5)*0.35;
    }else{
      // Fractura concoidea (vidrio): cuencos lisos con aristas
      h=h*0.10+(d1*uFac.x)*(d1*uFac.x)*uFac.y+(h1.z-0.5)*uFac.y*0.4+0.014*sin(d1*uFac.x*13.0+h1.y*9.0)*smoothstep(0.1,0.4,h1.x);
    }
  }
#endif
#ifdef I_CIUDAD
  if(HAY(I_CIUDAD))h=alturaCiudad(n,h,R[R_CIUDAD].x);
#endif
#ifdef I_IRREG
  if(HAY(I_IRREG)){
    // Mundos enanos sin redondear: la forma manda y el relieve queda como detalle
    vec3 e=normalize(ph_hash33(vec3(uSem.x,uSem.y,uIrreg.w*91.0))-0.5);
    float el=dot(mi,e);
    float fo=uIrreg.x*(el*el-0.33)*1.25+0.55*R[R_IRREG2].x;
    for(int i=uCero;i<4;i++){
      vec3 c=normalize(ph_hash33(vec3(float(i)*7.3+1.0,uSem.z,uSem.x))-0.5);
      float A=mix(0.28,0.62,ph_hash11(float(i)*3.7+uSem.y));float d=length(mi-c)/A;
      fo-=0.34*smoothstep(1.0,0.0,d)-0.10*exp(-cuad((d-1.0)*4.0));
    }
    h=fo+h*uIrreg.z;
  }
#endif
  return h;
}
`;

const RELIEVE_FRAG = /* glsl */`
precision highp samplerCube;
${CUBO_GLSL}
${RUIDO_HORNO}
${ALTURA_GLSL}
void main(){
  vec3 n=normalize(dirCubo(uCara,vUv));
  vec3 t1,t2;base2(n,t1,t2);
  float e=max(1.7/uTam,0.0012);
  float h0=0.0;vec3 g=vec3(0.0);
  for(int k=uCero;k<3;k++){
    vec3 t=k==0?vec3(0.0):k==1?t1:t2;
    float h=altura(k==0?n:normalize(n+t*e));
    if(k==0)h0=h;
    g+=(h-h0)*t;
  }
  gl_FragColor=vec4(g/e,h0);
}`;

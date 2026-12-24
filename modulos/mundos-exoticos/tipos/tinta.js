// Mundo de tinta · juego y arte
// Cinco maneras de pintar un planeta con un solo pincel: sierras de sumi-e que se pierden en la niebla del papel, tinta
// azul que se abre en el agua, cerámica reparada con oro (kintsugi), tinta blanca sobre negro y página de manga con
// tramas. Alrededor, un trazo: el círculo de un golpe de muñeca (o las líneas de velocidad, si es manga).
// Las sierras son capas de verdad: cada franja de latitud tiene su cresta y la de más abajo tapa a la de detrás.

const VARS = [
  {
    id: 'sumi', v: 0, nombre: 'Sumi-e', peso: 28, util: 'pincel de bambú y tinta de pino',
    pals: [ // papel, tinta, acento (sol y sellos), segundo tono, trazo de fuera
      { p: 0xf1e9d6, t: 0x1b1a22, a: 0xc8321e, b: 0x6a7480, o: 0xe9dcc0 },
      { p: 0xeee4ea, t: 0x241a34, a: 0xb03060, b: 0x7c6a98, o: 0xd9c4f0 },
      { p: 0xece8d8, t: 0x18242a, a: 0xd86a28, b: 0x5c8078, o: 0xe8a868 },
    ],
  },
  {
    id: 'azul', v: 1, nombre: 'Tinta en el agua', peso: 20, util: 'cuentagotas y mucha calma',
    pals: [
      { p: 0xeef2f4, t: 0x16357c, a: 0xe8602c, b: 0x2f8fc0, o: 0x9cc8f0 },
      { p: 0xf4eef6, t: 0x46207e, a: 0xf0a030, b: 0xb04cc0, o: 0xd0a8f8 },
      { p: 0xeef4ee, t: 0x0f4a4c, a: 0xf05a4a, b: 0x2fa890, o: 0xa0e8d8 },
    ],
  },
  {
    id: 'kintsugi', v: 2, nombre: 'Kintsugi', peso: 22, util: 'laca, polvo de oro y paciencia',
    pals: [ // esmalte, tinta de la decoración, laca, esmalte de los trozos prestados, oro
      { p: 0xbcd2c2, t: 0x35584e, a: 0x8a2a1e, b: 0xe9e2d2, o: 0xf2b84a },
      { p: 0x2c2734, t: 0x0e0c14, a: 0x7a2430, b: 0x7c5a9c, o: 0xffc45a },
      { p: 0xe8e6e4, t: 0x28448c, a: 0x7a2a22, b: 0x4c68a8, o: 0xf0b244 },
      { p: 0x7a5a94, t: 0x2e1c44, a: 0x5a1a30, b: 0xd8c4dc, o: 0xffcc66 },
    ],
  },
  {
    id: 'negativo', v: 3, nombre: 'Tinta blanca', peso: 14, util: 'tinta blanca sobre papel negro',
    pals: [
      { p: 0x0d0b14, t: 0xf2eefc, a: 0xff6a5a, b: 0x7a6cc8, o: 0xf4f0ff },
      { p: 0x0a1016, t: 0xe8f6fa, a: 0xffc060, b: 0x4a98b0, o: 0xe0f8ff },
    ],
  },
  {
    id: 'manga', v: 4, nombre: 'Página de manga', peso: 16, util: 'plumilla, tramas y una fecha de entrega',
    pals: [
      { p: 0xf4f2ee, t: 0x121016, a: 0xe03a50, b: 0x8a8894, o: 0xffffff },
      { p: 0xf4f0f6, t: 0x181026, a: 0xb06af0, b: 0xb49ae0, o: 0xf0e4ff },
    ],
  },
];

const VERT = /* glsl */`
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;varying vec3 vVista;varying vec4 vCen;
void main(){
  vObj=position;vWorldN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.0);vWorldPos=w.xyz;vec4 mv=viewMatrix*w;vVista=mv.xyz;
  vCen=vec4((viewMatrix*modelMatrix*vec4(0.0,0.0,0.0,1.0)).xyz,length(modelMatrix[0].xyz));gl_Position=projectionMatrix*mv;
}`;
const PAPEL = /* glsl */`
uniform vec3 uP;uniform vec3 uT;uniform vec3 uA;uniform vec3 uB;uniform vec3 uO;uniform vec3 uOff;uniform float uTime;uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uCivColor;
vec2 enPapel(vec3 v,vec4 c){return (v.xy/-v.z-c.xy/-c.z)*(-c.z)/c.w;}
vec3 pig(vec3 c,float d){return pow(clamp(c,vec3(0.012),vec3(1.0)),vec3(clamp(d,0.0,8.0)));}
float cu(float x){return x*x;}
float h1(float x){return fract(sin(x*91.7)*4375.85);}
`;

// Los ruidos de cada variante, todos en el mismo bucle (ver ruidosGLSL). Antes de pedirlos hay que tener p, w y f0
const RUIDOS = (V, oct) => [
  ['g1', 'vec3(pa*26.0,1.7)'], ...(oct > 2 ? [['g2', 'vec3(pa*70.0,4.1)']] : []), ['cerda', 'n*vec3(3.0,34.0,3.0)+uOff'], ['nf', 'vec3(pa*vec2(2.6,3.4)+uOff.xy,uOff.z)'],
  ...(V !== 2 ? [['ta', 'vec3(normalize(pa+1e-5)*2.4,uOff.z)'], ['nci', 'n*2.1+uOff', 1, '', 'uCiv>1.5']] : [['nci', 'n*13.0+uOff', 1, '', 'uCiv>1.5']]),
  ...(V === 0 || V === 3 ? [['m1', 'vec3(cs*3.0,(f0+0.006*g1)*4.0)'], ['m2', 'vec3(cs*2.2,(f0+0.006*g1)*2.1)+uOff'], ['m3', 'n*1.7+uOff+vec3(0.0,uTime*0.01,0.0)']]
    : V === 1 ? [['w.x', 'p+vec3(0.0,t,0.0)', 'OCT-1'], ['w.y', 'p+vec3(5.2,1.3,t)', 'OCT-1'], ['w.z', 'p+vec3(1.7,-t,9.2)', 'OCT-1'], ['f', 'p+w*1.75', 'OCT'], ['m1', 'p*1.9+w*2.6'], ['m2', 'p*4.4+w*4.2']]
    : V === 2 ? [['w.x', 'p*1.5'], ['w.y', 'p*1.5+7.0'], ['w.z', 'p*1.5+13.0'], ['m1', 'p*7.0'], ['m2', 'p*7.0+3.0'], ['m3', 'n*5.0+uOff'], ['m4', 'p*0.8+w*0.3'], ['m5', 'p*0.95+20.0+w*0.35'], ['m6', 'p*2.7+w*0.4+9.0']]
    : [['w.x', 'p*0.9'], ['w.y', 'p*0.9+7.0'], ['h', 'p+w*0.5', 'OCT'], ['a', 'p*2.3+w*0.8+5.0'], ['m1', 'n*3.1+uOff'], ['m2', 'n*4.0'], ['m3', 'n*vec3(5.0,9.0,5.0)'], ['m4', 'n*24.0+uOff']]),
];
const FRAG = /* glsl */`
uniform float uFre;uniform float uPaso;uniform float uAlto;uniform vec3 uSol;uniform float uSolR;uniform vec3 uSello[3];uniform float uCiv;
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vWorldN;varying vec3 vVista;varying vec4 vCen;
#RUIDO
#UTIL
#CIUDAD
#PAPEL
void main(){
  vec3 n=normalize(vObj);vec3 N=normalize(vWorldN);vec3 V=normalize(cameraPosition-vWorldPos);vec3 L=normalize(uLightDir);
  vec2 pa=enPapel(vVista,vCen);float fp=length(fwidth(pa));
  #if VAR==0||VAR==3
  float f0=asin(clamp(n.y,-1.0,1.0));vec2 cs=normalize(n.xz+1e-5);
  #elif VAR==1
  vec3 p=n*uFre*0.72+uOff,w=vec3(0.0);float t=uTime*0.010;
  #else
  vec3 p=n*uFre*0.62+uOff,w=vec3(0.0);
  #endif
  #RUIDOS
  #if OCT>2
  g2*=1.0-smoothstep(0.004,0.012,fp);
  #else
  float g2=0.0;
  #endif
  float gr=g1*0.5+g2*0.6;
  float dl=dot(N,L)+0.10*cerda+0.03*g1;float noche=smoothstep(0.10,-0.12,dl);
  float fib=mxLinea(nf,0.006)*0.5;
  vec3 r;float mu=max(dot(N,V),0.0);float b=sqrt(max(1.0-mu*mu,0.0));
  #if VAR==0||VAR==3
    // sierras: de la más cercana (abajo) a la más lejana
    float fi=f0+0.006*g1;float i0=floor(fi/uPaso);float D=0.0;float vis=1.0;float bd=9.0;
    #define CAPAS (OCT>3?4:OCT>2?3:2)
    for(int k=uMxCero;k<5;k++){
      float i=i0-3.0+float(k);float hh=h1(i*1.31+uOff.y);if(hh<0.26)continue;
      float cb=max(cos(i*uPaso),0.12),re=0.0,cr=0.0,tr=0.0;vec3 q=vec3(cs.x*cb,i*3.7+uOff.x,cs.y*cb)*uFre;
      for(int o=uMxCero;o<=CAPAS;o++){ // el perfil de la sierra, capa a capa; si tapa este punto, una vuelta más para el trazo del pincel
        if(o==CAPAS){re=i*uPaso+uAlto*uPaso*(0.55+0.75*h1(i+3.3))*cr;if(re<=fi)break;}
        float x=snoise(o==CAPAS?vec3(cs*cb*uFre*9.0,fi*7.0+i):o==0?q:o==1?q*2.35+4.0:o==2?q*6.3+9.0:q*14.0);
        if(o==CAPAS)tr=0.5+0.5*x;else if(o<2){x=1.0-abs(x);cr+=x*x*(o==0?0.70:0.24);}else cr+=(o==2?0.075:0.035)*x;
      }
      if(re>fi){
        float d=(re-fi)/uPaso;bd=d;float tono=mix(0.42,1.25,hh);
        D=tono*(1.30*exp(-d*1.35)+0.75*exp(-d*13.0)*(0.7+0.3*g1)+0.55*exp(-d*3.2)*smoothstep(0.45,0.85,tr));
        vis=smoothstep(0.45,1.7,d);break;
      }
    }
    // agua: unas rayas de pincel donde solo hay niebla
    float ag=mxLinea(fract(fi*13.0+0.35*m1)-0.5,0.05)*smoothstep(0.30,0.55,m2)*vis;
    D+=ag*0.55;D*=1.0+0.30*gr;D+=0.10*smoothstep(0.1,0.6,m3)*vis;
    float so=acos(clamp(dot(n,uSol),-1.0,1.0));float sol=smoothstep(0.012,-0.012,so-uSolR-0.010*g1)*vis*(0.86+0.10*g1+0.10*cerda);
    #if VAR==0
      r=uP*(1.0-0.10*fib-0.03*g2);r=mix(r,uA*0.92,sol);r=r*pig(mix(uT,uB,smoothstep(0.7,0.1,D)*0.75),D*0.92);
      r*=mix(vec3(1.0),pig(mix(uT,uB,0.42),1.05+0.12*gr),noche);r*=pig(uB,0.30*smoothstep(0.42,0.10,dl)*(1.0-noche));
    #else
      float w=clamp(D*0.78,0.0,1.0);r=uP+mix(uB,uT,smoothstep(0.12,0.75,w))*w*(0.80+0.14*gr);r=mix(r,uA*0.95,sol*(1.0-w));r+=uB*0.05*vis;
      r*=mix(1.0,0.30,noche);r+=uB*0.035*noche;
    #endif
    // sellos rojos con un dibujo de surcos dentro
    for(int s=0;s<3;s++){
      vec3 k=uSello[s];float c=dot(n,k);if(c<0.985)continue;vec3 e1=normalize(cross(vec3(0.0,1.0,0.0),k));vec3 e2=cross(k,e1);vec2 q=vec2(dot(n,e1),dot(n,e2))/0.062;float m=max(abs(q.x),abs(q.y));
      float w=fwidth(m)+0.02;float cu0=smoothstep(w,-w,m-1.0-0.05*g1);vec2 ce=floor((q+1.0)*2.5);float t=h1(ce.x*3.1+ce.y*7.7+float(s)*13.0+uOff.x);
      vec2 f=abs(fract((q+1.0)*2.5)-0.5);float su=step(m,0.82)*smoothstep(0.02+w,0.0,(t>0.5?f.x:f.y)-0.17);r=mix(r,uA*mix(0.9,0.30,noche),cu0*(1.0-su)*0.92);
    }
  #elif VAR==1
    // gota de tinta abriéndose en agua: ruido que se arrastra a sí mismo
    float he=1.0-abs(m1);float hb=1.0-abs(m2);
    float D=smoothstep(-0.18,0.62,f)*1.35+he*he*he*0.62*smoothstep(-0.35,0.25,f)+cu(cu(hb))*0.30*smoothstep(-0.2,0.3,f);
    D+=0.7*exp(-abs(f+0.10)*34.0)*smoothstep(-0.1,0.4,w.y);D*=1.0+0.14*gr;D=max(D-0.05,0.0);
    vec3 ti=mix(uB,uT,smoothstep(0.15,0.95,D+0.35*w.x));r=uP*(1.0-0.08*fib)*pig(ti,D*1.05);
    float oro=smoothstep(0.80,0.86,hb*0.65+he*0.35+0.12*g2)*smoothstep(0.10,0.25,f);r=mix(r,uA*(0.65+0.35*max(dl,0.0)),oro*0.85);
    r*=mix(vec3(1.0),pig(mix(uT,uB,0.35),1.15),noche);r*=pig(uB,0.26*smoothstep(0.42,0.10,dl)*(1.0-noche));
  #elif VAR==2
    // cuenco reparado: trozos grandes, alguno prestado de otra vajilla, y juntas de oro en relieve
    vec3 q=p+w*0.16+0.030*vec3(m1,m2,0.0);
    #CELDAS
    float gro=0.018+0.020*(0.5+0.5*m3);float e=v.y-v.x;
    float sec=1.0;
    #if OCT>2
    sec=mix(1.0,v2.y-v2.x,step(0.62,v.z));
    #endif
    float dj=min(e,sec*0.42+0.012);float fw=fwidth(dj)+0.002;float oro=smoothstep(gro+fw,gro-fw,dj);
    float tipo=fract(v.z*7.13);float lleno=step(0.945,tipo);oro=max(oro,lleno);
    float prest=step(0.80,tipo)*(1.0-lleno);
    vec3 e1=normalize(cross(vec3(0.3,1.0,0.1),n));float fi=asin(clamp(n.y,-1.0,1.0));vec2 u=vec2(atan(n.z,n.x+1e-7),fi);
    vec3 esm=mix(uP,uP*0.72,smoothstep(-0.2,0.6,m4)*0.55);
    // decoración pintada bajo el esmalte
    float ra=1.0-abs(m5);float de=smoothstep(0.93,0.985,ra)+smoothstep(0.62,0.70,m6)*smoothstep(0.75,0.95,ra)*0.8;
    esm=esm*pig(uT,clamp(de,0.0,1.0)*0.55);
    vec3 pre=uB*pig(uT,0.75*max(mxLinea(fract(fi*11.0+0.12*sin(u.x*24.0))-0.5,0.10),mxLinea(fract(fi*2.2)-0.5,0.05)));esm=mix(esm,pre,prest);
    #if OCT>2
    esm*=1.0-0.20*smoothstep(0.05,0.0,cr.y-cr.x)*mxDetalle(n,26.0);
    #endif
    float alt=exp(-cu(dj/(gro*1.15)))*0.011*(1.0-lleno)+smoothstep(0.0,0.10,dj)*0.006;vec3 Nr=mxRelieve(N,vWorldPos/vCen.w,alt,1.0);
    vec3 Np=normalize(Nr+(hash33(vec3(v.z*91.0))-0.5)*0.10*(1.0-oro));vec3 H=normalize(L+V);
    float di=max(dot(Np,L),0.0)*smoothstep(-0.02,0.10,dot(N,L));float sp=pow(max(dot(Np,H),0.0),240.0);float fr=pow(clamp(1.0-mu,0.0,1.0),4.0);
    vec3 lit=esm*(di*0.86*uLightColor+0.035)+uLightColor*(sp*1.6*step(0.0,dot(N,L))+fr*0.10*smoothstep(-0.2,0.4,dot(N,L)));
    float mt=pow(max(dot(Nr,H),0.0),18.0);vec3 Ro=reflect(-V,Nr);float env=0.35+0.65*smoothstep(-0.3,0.9,Ro.y+0.35*sin(Ro.x*4.0));
    vec3 or=uO*(uLightColor*(di*0.52+mt*1.15)+env*0.16*smoothstep(-0.35,0.3,dot(N,L))+0.045)+mix(uA,uO,0.7)*0.05;
    float cl=uCiv>1.5?smoothstep(0.42,0.95,nci*0.5+0.5+0.10*uCiv-0.12):0.0;or+=uCivColor*cl*noche*1.5+uO*noche*0.05*(1.0+0.6*sin(uTime*0.4+v.z*20.0));
    r=mix(lit,or,oro);
  #else
    // manga: planos blancos, dos tramas de puntos, negros y rayado de plumilla
    float f=fwidth(h)+0.004;float tie=smoothstep(-f,f,h);
    float tono=mix(0.30,0.0,tie)+0.26*tie*smoothstep(-0.02,0.02,a-0.18)+0.22*smoothstep(-0.02,0.02,-0.26-h);
    float som=smoothstep(0.02,-0.02,dl-0.16);tono=max(tono,som*0.52);
    vec2 tr=mat2(0.7071,0.7071,-0.7071,0.7071)*pa*38.0;float dd=length(fract(tr)-0.5);float ra=sqrt(tono*0.62);float aw=fwidth(tr.x)*0.8+0.02;
    float pun=mix(smoothstep(aw,-aw,dd-ra)*step(0.02,tono),tono,smoothstep(0.35,0.8,fwidth(tr.x)));
    // línea que engorda y adelgaza
    float gl=0.010+0.016*(0.5+0.5*m1);float li=mxLinea(h,gl)+mxLinea(a-0.18,0.030)*tie*smoothstep(0.0,0.3,m2)*0.9;
    float ab=cos(h*46.0);li+=smoothstep(0.86,0.98,ab)*smoothstep(-0.02,-0.05,h)*smoothstep(-0.24,-0.10,h)*step(0.0,m3)*0.8;
    // sombra: negro plano que entra a trazos
    vec3 Lt=normalize(L-N*dot(N,L)+1e-4);float ry=dot(n,normalize(cross(uSol,vec3(0.2,1.0,0.1))))*46.0;float pinc=abs(fract(ry)-0.5)*2.0;float neg=smoothstep(0.03,-0.03,dl+0.10-0.30*(1.0-pinc)*h1(floor(ry)));
    float tin=max(max(pun,clamp(li,0.0,1.0)),neg);
    float so=acos(clamp(dot(n,uSol),-1.0,1.0));float acento=smoothstep(0.01,-0.01,so-uSolR*0.8)*(1.0-tie);
    r=mix(mix(uP*0.80,uA*0.85,acento),uT*0.55,tin);
    float bri=neg*smoothstep(0.80,0.83,m4);r=mix(r,uP*0.7,bri*mxDetalle(n,26.0));
    r=mix(r,uB*0.55,neg*(1.0-bri)*0.16);
  #endif
  #if VAR!=2
    r*=mix(uLightColor,vec3(0.9,0.92,1.0),noche)*0.94;
    // contorno
    #if VAR==4
    r=mix(r,uT*0.4,smoothstep(0.976-0.012*ta,0.982-0.012*ta,b));
    #elif VAR!=3
    r*=mix(1.0,0.45,mxLinea(b-0.984-0.005*ta,0.004)*smoothstep(-0.5,0.2,ta+0.2*g1));
    #endif
    if(uCiv>1.5){float ci=min(civLights(n,min(uCiv,3.0),uOff),1.0)*smoothstep(0.30,0.55,nci+0.07*uCiv);r=mix(r,uCivColor*1.3,ci*noche*0.6*mix(0.3,1.0,mxDetalle(n,22.0)));}
  #endif
  gl_FragColor=vec4(r,1.0);
  #include <colorspace_fragment>
}`;

// El trazo de fuera: círculo de un golpe de pincel, o líneas de velocidad
const TRAZO_VERT = /* glsl */`
varying vec3 vVista;varying vec4 vCen;
void main(){vec4 c=modelViewMatrix*vec4(0.0,0.0,0.0,1.0);float R=length(modelMatrix[0].xyz);vCen=vec4(c.xyz,R);c.xy+=position.xy*2.1*R;vVista=c.xyz;gl_Position=projectionMatrix*c;}`;
const TRAZO_FRAG = /* glsl */`
varying vec3 vVista;varying vec4 vCen;uniform vec4 uTr;
#RUIDO
#PAPEL
void main(){
  vec3 rd=normalize(vVista);vec3 ce=rd*dot(vCen.xyz,rd)-vCen.xyz;float b=length(ce)/vCen.w;vec2 d=normalize(ce.xy+1e-6);float an=atan(d.y,d.x+1e-7);float fb=fwidth(b)+0.001;
  float al=0.0;vec3 c=uO;vec3 L=normalize((viewMatrix*vec4(uLightDir,0.0)).xyz);float luz=0.62+0.38*smoothstep(-0.9,0.7,dot(vec3(d,0.0),L));
  if(b>2.0)discard;
  #if VAR==4
    float ce1=(an/6.2831853+0.5)*150.0;float k=floor(ce1);float x=abs(fract(ce1)-0.5);float h=h1(k+uOff.x);float ini=1.22+0.42*h;float an2=0.40*h1(k*1.7+3.0)*smoothstep(ini,1.95,b);
    al=smoothstep(an2+0.10,an2-0.05,x)*step(ini,b)*step(0.35,h1(k*2.3+9.0))*smoothstep(1.98,1.60,b)*0.62;
    al=max(al,smoothstep(fb,-fb,abs(b-1.012)-0.013));                          // reborde blanco, como un recorte de viñeta
  #else
    float s=fract((an*uTr.w-uTr.x)/6.2831853+1.0)/uTr.y;                      // 0 → 1 a lo largo del trazo
    if(s<1.0){
      float R0=uTr.z+0.022*sin(an*2.0+uTr.x)-0.030*s;float gro=0.092*(0.55+0.45*smoothstep(0.0,0.07,s))*(1.0-0.52*s)*(1.0+0.16*sin(s*9.0+uTr.x));
      float y=(b-R0)/gro;float ce2=snoise(vec3(y*7.0+uOff.x,s*2.2,uOff.y))*0.6+snoise(vec3(y*19.0,s*5.0,uOff.z))*0.4;float seco=smoothstep(0.10,1.0,s);
      float bo=1.0-smoothstep(0.80,1.06,abs(y)+0.12*snoise(vec3(s*30.0,y*2.0,1.0)));
      al=bo*mix(0.96,smoothstep(-0.12+0.70*seco,0.22+0.62*seco,ce2+0.35),smoothstep(0.02,0.35,s))*smoothstep(1.0,0.90,s+0.09*ce2)*smoothstep(0.0,0.010,s+0.006*ce2);
      c*=0.82+0.18*ce2;
      #if VAR==2
      c=uO*(0.55+0.65*pow(0.5+0.5*sin(an*2.0+y*1.3+uTime*0.12),3.0)+0.15*ce2);
      #endif
    }
    // gotas que saltaron del pincel
    vec2 q=ce.xy/vCen.w;vec3 v=voronoi(vec3(q*6.0,uOff.x));float go=smoothstep(0.02,-0.02,v.x-0.16*fract(v.z*9.1))*step(0.90,v.z)*step(abs(b-uTr.z),0.24)*step(1.06,b);al=max(al,go*0.9);
  #endif
  #if VAR==0||VAR==1
    // borde deshilachado del papel de arroz
    float ro=snoise(vec3(d*2.1,uOff.x))*0.6+snoise(vec3(d*9.0,uOff.y))*0.4;float bp=1.0+0.020*(1.0+ro)+0.008*snoise(vec3(d*40.0,1.0));float pa=smoothstep(fb,-fb,b-bp);
    float s2=smoothstep(0.20,-0.30,dot(vec3(d,0.0),L));vec3 cp=uP*mix(0.92,0.16,s2);c=mix(c*luz,cp,pa);al=max(al,pa);
  #else
    c*=luz;
  #endif
  if(al<0.01)discard;gl_FragColor=vec4(c*mix(vec3(1.0),uLightColor,0.6),al);
  #include <colorspace_fragment>
}`;

// Figuras de un trazo: pinos, pagodas, bandadas y carpas
const FIG_VERT = /* glsl */`
attribute vec3 aDir;attribute vec4 aQ;attribute vec2 aE;uniform float uTime;varying vec2 vU;varying vec4 vQ;varying vec3 vRad;
void main(){
  vU=aE;vQ=aQ;float R=length(modelMatrix[0].xyz);vec3 d=aDir;float alt=0.985;float t=aQ.y;
  if(t>1.5){float v=(0.008+0.010*aQ.z)*(aQ.w>0.5?1.0:-1.0);float a=uTime*v+aQ.z*40.0;vec3 k=normalize(vec3(aQ.z-0.5,1.0,aQ.w-0.5));float c=cos(a),s=sin(a);d=d*c+cross(k,d)*s+k*dot(k,d)*(1.0-c);alt=t<2.5?1.08+0.10*fract(aQ.z*7.7):1.006;}
  vec3 up=normalize(mat3(modelMatrix)*d);vec3 b=(modelMatrix*vec4(d*alt,1.0)).xyz;vRad=up;vec3 V=normalize(cameraPosition-b);vec3 cam=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vec3 si;
  if(t>2.5){vec3 k=normalize(vec3(aQ.z-0.5,1.0,aQ.w-0.5));si=normalize(mat3(modelMatrix)*cross(k,d))*(aQ.w>0.5?1.0:-1.0);up=normalize(cross(vRad,si));}
  else{up=t>1.5?normalize(up*0.2+cam):normalize(up+cam*0.34);si=normalize(cross(up,V));}
  gl_Position=projectionMatrix*viewMatrix*vec4(b+(si*aE.x+up*(t>2.5?aE.y-0.75:aE.y))*aQ.x*R,1.0);
}`;
const FIG_FRAG = /* glsl */`
varying vec2 vU;varying vec4 vQ;varying vec3 vRad;
#RUIDO
#PAPEL
void main(){
  vec2 u=vU;float t=vQ.y;float az=vQ.z*37.0;float d=1.0;float luz=0.0;float rojo=0.0;float te=snoise(vec3(u*vec2(16.0,5.0),az));
  if(t<0.5){ // pino: tronco torcido y nubes de agujas
    float x0=0.14*sin(u.y*2.6+az)*u.y;d=abs(u.x-x0)-0.050*(1.25-u.y*0.6);d=max(d,u.y-1.25);
    for(int k=0;k<5;k++){float f=float(k);float s=mod(f,2.0)*2.0-1.0;vec2 c=vec2(x0+s*(0.34-0.055*f),0.50+f*0.205);d=min(d,(length((u-c)*vec2(1.0,2.6))-(0.36-0.045*f))*0.6+0.030*te);}
  }else if(t<1.5){ // pagoda
    d=max(abs(u.x)-0.16,max(-u.y,u.y-1.30));
    for(int k=0;k<3;k++){float f=float(k);float y0=0.36+0.38*f;float w=0.56-0.11*f;float x=u.x/w;float ale=y0+0.10*x*x;float te1=max(ale-u.y,u.y-(y0+0.17*(1.0-abs(x))+0.03));d=min(d,max(te1,abs(u.x)-w));
      vec2 q=vec2(abs(abs(u.x)-0.075)-0.036,abs(u.y-(y0-0.13))-0.062);luz=max(luz,step(max(q.x,q.y),0.0));}
    d=min(d,max(abs(u.x)-0.014,max(1.2-u.y,u.y-1.52)));rojo=step(0.5,fract(az*3.0));
  }else if(t<2.5){ // aves en un trazo
    d=1.0;for(int k=0;k<5;k++){float f=float(k);vec2 c=vec2(-0.55+0.29*f,0.70+0.30*sin(f*2.1+az));float s=0.115+0.05*fract(az*(f+1.3));vec2 q=(u-c)/s;q.y-=0.30*sin(uTime*1.1+f*1.7+az)*abs(q.x);float al=abs(q.y-0.55*pow(max(abs(q.x)+0.001,0.0),0.62)+0.25*q.x*q.x)-0.13*(1.0-abs(q.x)*0.86);d=min(d,max(al,abs(q.x)-1.12)*s);}
  }else{ // carpa vista desde arriba
    vec2 q=vec2(u.x,u.y-0.75);q.y+=0.10*sin(q.x*3.2-uTime*1.6+az)*(0.65-q.x*0.5);float an=0.155*sqrt(max(1.0-cu((q.x-0.16)/0.56),0.0));d=q.x>-0.42?abs(q.y)-an:1.0;
    float co=max(abs(abs(q.y)-0.10*smoothstep(-0.34,-0.72,q.x))-0.055*smoothstep(-0.80,-0.50,q.x),max(q.x+0.30,-0.76-q.x));d=min(d,co);vec2 al=vec2(q.x-0.22,abs(q.y)-0.17);d=min(d,length(al*vec2(1.0,1.7)+vec2(al.y*0.6,0.0))-0.095);
    rojo=smoothstep(-0.05,0.10,snoise(vec3(u*3.4,az)));
  }
  float w=fwidth(d)+0.004;float tin=smoothstep(w,-w,d);float hal=HALO*smoothstep(0.15,0.0,d);float al=max(tin,hal);if(al<0.02)discard;
  float dia=dot(vRad,normalize(uLightDir));float s=smoothstep(0.15,-0.12,dia);
  vec3 cp=uP*mix(0.92,0.14,s);vec3 ct=mix(uT,uB,0.18+0.18*te)*mix(1.0,NEG>0?0.42:0.5,s);
  #if VAR==1
  if(t>2.5)ct=mix(uP*0.86,uA*0.9,rojo)*mix(1.0,0.35,s);
  #endif
  if(t>0.5&&t<1.5)ct=mix(ct,uA*mix(0.75,0.25,s),rojo*0.85);
  vec3 c=mix(cp,ct*(NEG>0?0.85:1.0),tin);c*=mix(uLightColor,vec3(0.9,0.92,1.0),s);if(luz>0.5&&vQ.w>0.5&&tin>0.0){c=mix(c,uCivColor*mix(0.65,1.5,s),1.0);}
  gl_FragColor=vec4(c,al);
  #include <colorspace_fragment>
}`;

export default {
  id: 'tinta',
  nombre: 'Mundo de tinta',
  familia: 'ludico',
  zonas: ['habitable', 'exterior'],
  peso: 6,
  descripcionCorta: 'Un planeta de un solo trazo: sierras de tinta, niebla de papel y un sello en la esquina.',
  epitetos: ['de Tinta', 'del Pincel Seco', 'de las Mil Aguadas', 'del Sello Rojo', 'el Trazado', 'de la Niebla Blanca', 'del Último Trazo', 'el Caligrafiado'],
  radioKm: [1800, 6200],
  lunas: [0, 3],
  lunaPesos: { rocosa: 5, helada: 4, exotica: 1 },
  civilizacion: [26, 18, 24, 17, 9, 6],

  spec(rng, base) {
    const V = rng.weighted(VARS.map(v => [v, v.peso])), pal = rng.pick(V.pals);
    const ela = rng.range(0.15, 0.9), alo = rng.range(0, 6.283), dir = (la, lo) => [Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)];
    const trazos = rng.int(1, 9) === 1 ? 1 : rng.int(3, 900), kin = V.id === 'kintsugi', neg = V.id === 'negativo';
    return {
      meta: {
        temperatura: Math.round(rng.range(-4, 21)), gravedad: +rng.range(0.3, 0.95).toFixed(2), duracionDia: +rng.range(18, 46).toFixed(1), habitabilidad: rng.int(28, 74),
        radioKm: Math.round(rng.range(1800, 6200)),
        atmosfera: kin ? 'limpia y quieta, con un eco de campanilla' : 'de niebla fina, con olor a tinta y té',
        descripcion: kin ? [
          'Se rompió una vez y alguien lo arregló con oro. Ahora es más bonito y además tiene algo que contar.',
          'Cada junta dorada es una historia de caerse y volver. En {lugar} las leen en voz alta los domingos.',
          'Hay un trozo que no es suyo: lo prestó otro planeta, y encajó a la primera.',
          'Si se golpea con suavidad suena como un cuenco de té. Se recomienda no golpearlo con entusiasmo.',
          'El oro se calienta de día y brilla de noche: los caminos se ven solos.',
          'Nadie esconde las grietas: aquí son las avenidas principales.',
        ] : [
          'Todo él está hecho de tres cosas: tinta, agua y saber cuándo parar.',
          'Las montañas se acaban donde empieza la niebla, y la niebla se acaba cuando le parece.',
          'Lo que no está pintado también es paisaje. En {lugar} van a verlo expresamente.',
          'Quien lo dibujó no levantó la muñeca, y se nota en lo bien que se respira.',
          'De cerca son manchas. A la distancia justa, un planeta entero con sus pinos y su tarde.',
          'Cuando llueve, los contornos corren un poco y las fronteras cambian de sitio sin que nadie se enfade.',
        ],
        lugares: kin ? ['la Junta Mayor', 'el Trozo Prestado', 'la Avenida del Oro', 'el Borde del Cuenco', 'la Grieta Buena', 'el Asa Perdida'] : ['las Sierras Sin Fondo', 'la Niebla del Medio', 'el Pino Solo', 'el Sello del Este', 'la Orilla Seca', 'el Blanco Grande', 'la Tercera Aguada'],
        leyendas: [
          'Dicen que el pincel sigue apoyado en {lugar}, esperando el trazo que falta.',
          'Hay una bandada que lleva siglos pintada en pleno vuelo, y cada invierno está un dedo más al sur.',
          'El sello rojo no es una firma: es una dirección. Nadie ha llegado todavía a tiempo para la cena.',
          'Los viajeros que cruzan {lugar} salen con un verso pegado a la cabeza, casi siempre sobre ranas.',
          'Un maestro tardó cuarenta años en dibujar este mundo y lo acabó en un segundo. Los cuarenta años fueron para el segundo.',
        ],
        civFrases: [
          'Sus pagodas cuelgan un farol por cada persona que está de viaje.',
          'Las cartas se escriben en la orilla y las reparte la marea.',
          'El saludo local es un trazo en el aire; la despedida, el mismo trazo al revés.',
          'Tienen un ministerio dedicado a dejar cosas sin terminar a propósito.',
          'De noche las ventanas encendidas son el único amarillo del cuadro, y no quieren más.',
        ],
        extras: { Variante: V.nombre, 'Útiles': V.util, 'Trazos contados': trazos === 1 ? 'uno solo' : `${trazos}`, Papel: kin ? 'no lleva: es cerámica' : neg ? 'negro, de algodón' : rng.pick(['de arroz', 'de morera', 'de bambú']) },
        superficie: {
          caminable: true, plataforma: null, suelo: kin ? 'cerámica esmaltada' : 'papel', paleta: neg ? [pal.p, 0x2a2638, pal.b, pal.t] : kin ? [pal.t, pal.p, pal.b, pal.o] : [pal.t, pal.b, 0xb8b4ac, pal.p], rugosidad: kin ? 0.15 : 0.35, relieve: kin ? 0.25 : 0.75,
          biomas: kin ? ['llanura esmaltada', 'cañón de oro', 'trozo prestado'] : ['sierra en la niebla', 'orilla de aguada', 'claro en blanco'],
          liquido: kin ? null : { tipo: 'tinta aguada', color: pal.b, nivel: 0.28 }, cielo: { dia: neg ? 0x14121e : pal.p, horizonte: neg ? pal.b : 0xd8d2c6, noche: neg ? 0x050408 : pal.t, estrellasDeDia: neg },
          niebla: { color: neg ? pal.b : pal.p, densidad: kin ? 0.1 : 0.6 }, luzAmbiente: pal.b, emisivo: kin ? { color: pal.o, intensidad: 0.5 } : null,
          flora: kin ? ['liquenes dorados'] : ['pinos torcidos', 'juncos de un trazo', 'cerezos en flor'], rocas: kin ? ['bloques de porcelana', 'arcos dorados'] : ['agujas de tinta', 'torres pagoda', 'monolitos con sello'],
          particulas: kin ? ['chispas de oro'] : ['petalos', 'polvo de tinta'], clima: ['niebla espesa'], sonido: kin ? ['campanilla de porcelana'] : ['pincel sobre papel', 'agua que gotea'], fauna: ['bandadas de un trazo', kin ? 'reptantes de laca' : 'peces carpa'], vida: 0.35,
        },
      },
      visual: {
        k: V.v, pal, fre: rng.range(2.0, 3.6), paso: rng.range(0.24, 0.38), alto: rng.range(1.5, 2.5), off: [rng.range(-30, 30), rng.range(-30, 30), rng.range(-30, 30)],
        sol: dir(ela * 0.7, alo), solR: rng.range(0.2, 0.36), sellos: [dir(rng.range(-0.7, 0.2), alo + 1.2), dir(rng.range(-0.5, 0.5), alo + 3.1), dir(rng.range(-0.8, 0.0), alo + 4.9)],
        trazo: [rng.range(0, 6.283), rng.range(0.86, 0.97), rng.range(1.24, 1.31), rng.sign()], pinos: rng.int(40, 80), aves: rng.int(7, 13),
        atmo: null, extent: 1.33, radioGravedad: 1.06, rings: false, spin: rng.range(0.025, 0.055), civColor: rng.pick([0xffc060, 0xffa04a, 0xffd88a]), sombras: false,
      },
    };
  },

  build(v, ctx) {
    const { THREE, track, rng, detail } = ctx, C = (h) => new THREE.Color(h), V3 = (a) => new THREE.Vector3(...a);
    const N = { alta: 0, media: 1, baja: 2 }[detail.nivel], P = v.pal;
    const inc = (s) => s.replace('#RUIDO', ctx.NOISE_GLSL).replace('#UTIL', ctx.UTIL_GLSL).replace('#CIUDAD', ctx.CITY_GLSL).replace('#PAPEL', PAPEL);
    const root = new THREE.Group(), comunes = { uP: { value: C(P.p) }, uT: { value: C(P.t) }, uA: { value: C(P.a) }, uB: { value: C(P.b) }, uO: { value: C(P.o) }, uOff: { value: V3(v.off) }, uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uCivColor: { value: C(v.civColor) } };
    const defs = { VAR: v.k, OCT: [4, 3, 2][N], NEG: v.k === 3 ? 1 : 0, HALO: ['0.88', '0.0', '0.0', '0.0', '0.95'][v.k] };
    const frag = FRAG.replace('#RUIDOS', ctx.ruidosGLSL(RUIDOS(v.k, defs.OCT))).replace('#CELDAS', ctx.celdasGLSL([['v', 'q'], ...(defs.OCT > 2 ? [['v2', 'q*2.9+3.0'], ['cr', 'n*17.0+w*0.6']] : [])]));
    const mat = track(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: inc(frag), defines: defs, uniforms: { ...comunes, uFre: { value: v.fre }, uPaso: { value: v.paso }, uAlto: { value: v.alto }, uSol: { value: V3(v.sol) }, uSolR: { value: v.solR }, uSello: { value: v.sellos.map(V3) }, uCiv: { value: v.civ } } }));
    const mesh = new THREE.Mesh(track(new THREE.SphereGeometry(1, detail.seg, detail.seg / 2)), mat); root.add(mesh);

    const tg = track(new THREE.PlaneGeometry(2, 2)); tg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2.2);
    const trazo = new THREE.Mesh(tg, track(new THREE.ShaderMaterial({ vertexShader: TRAZO_VERT, fragmentShader: inc(TRAZO_FRAG), defines: defs, transparent: true, depthWrite: false, uniforms: { ...comunes, uTr: { value: new THREE.Vector4(...v.trazo) } } })));
    trazo.name = 'trazo'; trazo.renderOrder = 1;

    // figuras de un trazo (la cerámica no lleva: su decoración va bajo el esmalte)
    const G = { d: [], q: [], e: [], i: [] }; let nq = 0;
    const pon = (d, tam, tipo, viva = 1, alto = 1.56) => { const z = rng(); for (const [x, y] of [[-0.86, -0.06], [0.86, -0.06], [0.86, alto], [-0.86, alto]]) { G.d.push(d.x, d.y, d.z); G.q.push(tam, tipo, z, viva); G.e.push(x, y); } const o = nq * 4; G.i.push(o, o + 1, o + 2, o, o + 2, o + 3); nq++; };
    const mult = [1, 0.65, 0.35][N], t = new THREE.Vector3(), azar = () => new THREE.Vector3(...rng.dir()), cerca = (l, r) => t.copy(rng.pick(l)).addScaledVector(azar(), rng.range(0.04, r)).normalize().clone();
    if (v.k !== 2) {
      const bos = Array.from({ length: 6 }, azar), pue = Array.from({ length: 2 + v.civ }, azar);
      if (v.k !== 1) for (let i = 0; i < Math.round(v.pinos * mult); i++) pon(cerca(bos, 0.42), rng.range(0.055, 0.10), 0);
      for (let i = 0; i < Math.round([0, 5, 16, 34, 56, 84][v.civ] * mult); i++) pon(cerca(pue, 0.3), rng.range(0.06, 0.105), 1, v.civ === 1 ? 0 : 1);
      for (let i = 0; i < Math.round(v.aves * mult); i++) pon(azar(), rng.range(0.10, 0.17), 2, rng.chance(0.5) ? 1 : 0);
      if (v.k === 1) for (let i = 0; i < Math.round(26 * mult); i++) pon(azar(), rng.range(0.075, 0.13), 3, rng.chance(0.5) ? 1 : 0);
    }
    if (nq) {
      const g = track(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nq * 12), 3)); g.setAttribute('aDir', new THREE.BufferAttribute(new Float32Array(G.d), 3));
      g.setAttribute('aQ', new THREE.BufferAttribute(new Float32Array(G.q), 4)); g.setAttribute('aE', new THREE.BufferAttribute(new Float32Array(G.e), 2)); g.setIndex(G.i); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1.4);
      const m = new THREE.Mesh(g, track(new THREE.ShaderMaterial({ vertexShader: FIG_VERT, fragmentShader: inc(FIG_FRAG), defines: defs, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: comunes })));
      m.name = 'figuras'; m.renderOrder = 2; root.add(m);
    }
    return { root, mesh, fixed: trazo };
  },
};

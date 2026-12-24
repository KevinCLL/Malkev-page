// Mundo máquina · artificial
// Un planeta que funciona. Placas de metal a varias alturas con juntas por las que corre luz, ventanas de relojería con
// trenes de engranajes que engranan de verdad (dientes, fases y velocidades calculados), un engranaje planetario en el
// ecuador, respiraderos en iris, pistones, runas, vértebras o un peine de caja de música que las púas van pulsando.

const VARS = [
  { id: 'laton', v: 0, nombre: 'Relojería de latón', peso: 27, ventanas: 3, corona: 0.65, iris: 2, pistones: 0, pals: [
    { a: 0xc8923c, b: 0x9a5a34, c: 0x4a2c20, m: [0xe0b050, 0xc87848, 0xd8c8a0, 0x8a98b8], l: 0xffb050 }, { a: 0xb87848, b: 0xd8a860, c: 0x3c2430, m: [0xd89858, 0xf0c878, 0xb06848, 0xc8c8d8], l: 0xff8a5a }] },
  { id: 'cromo', v: 1, nombre: 'Cromado frío', peso: 20, ventanas: 1, corona: 0.75, iris: 4, pistones: 64, pals: [
    { a: 0xc4ccdc, b: 0x8c98b4, c: 0x2c3448, m: [0xd8e0f0, 0x9aa8c8, 0x6c7ca0, 0xe8c890], l: 0x5ad8ff }, { a: 0xb8b4cc, b: 0x807aa4, c: 0x2a2640, m: [0xdcd8f0, 0x9a90c0, 0x746a9c, 0xc8e0f0], l: 0xa87aff }] },
  { id: 'obsidiana', v: 2, nombre: 'Obsidiana con runas', peso: 20, ventanas: 0, corona: 0, iris: 2, pistones: 0, pals: [
    { a: 0x1a1626, b: 0x2c2440, c: 0x0a0812, m: [0x3a3054, 0x241c38, 0x4c4070, 0x181222], l: 0xa060ff }, { a: 0x12202a, b: 0x1c3440, c: 0x060c12, m: [0x2a4654, 0x1a2c38, 0x3c5c6c, 0x101c24], l: 0x4af0d0 }, { a: 0x241018, b: 0x3a1a28, c: 0x10060c, m: [0x54303c, 0x381c28, 0x6c4450, 0x20101a], l: 0xff6a9a }] },
  { id: 'bio', v: 3, nombre: 'Biomecánico', peso: 17, ventanas: 0, corona: 0, iris: 5, pistones: 0, pals: [
    { a: 0xe8dcd4, b: 0xb8a4b0, c: 0x5a3c54, m: [0xf0e6dc, 0xd0bcc4, 0xa88ca0, 0xf8f0e8], l: 0xff9ab8 }, { a: 0xccdcd8, b: 0x8cb0b4, c: 0x28505c, m: [0xe0ece8, 0xa8c4c4, 0x7ca0a8, 0xf0f8f4], l: 0x6affd8 }, { a: 0xd4cce8, b: 0x9c8cc4, c: 0x40306c, m: [0xe8e2f4, 0xbcb0dc, 0x9484bc, 0xf4f0fc], l: 0xffc07a }] },
  { id: 'musica', v: 4, nombre: 'Caja de música', peso: 16, ventanas: 0, corona: 0, iris: 0, pistones: 0, pals: [
    { a: 0xd8a850, b: 0xb07a3c, c: 0x5c2c3c, m: [0xf0d088, 0xd8dce8, 0xc08850, 0xe8e0d0], l: 0xffd890 }, { a: 0xc0b4d8, b: 0x8478b0, c: 0x4c2c64, m: [0xf0c890, 0xe8ecf8, 0xb0a0d8, 0xe8e0f0], l: 0xffb0e0 }] },
];

const METAL = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;
// Taller a oscuras: claridad del lado de la estrella, dos ventanales alargados y la propia estrella
vec3 entorno(vec3 r,vec3 L){float d=dot(r,L);float v=smoothstep(0.02,0.10,abs(fract(r.y*1.25+r.x*0.35+0.3)-0.5));vec3 c=mix(vec3(0.026,0.022,0.055),vec3(0.24,0.22,0.32),smoothstep(-0.6,1.0,d));
  c+=uLightColor*(0.60*smoothstep(0.20,0.62,d)*v+3.2*smoothstep(0.984,0.997,d))+vec3(0.09,0.075,0.17)*smoothstep(0.35,1.0,r.y);return c;}`;
const RUNA = /* glsl */`
float runa(vec2 q,float s){ // un signo distinto por semilla: trazos entre puntos de una rejilla de 3×4
  q*=vec2(3.4,3.0);float d=9.0;for(int i=0;i<5;i++){float k=float(i);vec2 a=floor(vec2(hash13(vec3(s,k,1.0))*3.0,hash13(vec3(s,k,2.0))*4.0))-vec2(1.0,1.5),b=floor(vec2(hash13(vec3(s,k,3.0))*3.0,hash13(vec3(s,k,4.0))*4.0))-vec2(1.0,1.5);if(hash13(vec3(s,k,5.0))>0.5)b.x=a.x;else if(hash13(vec3(s,k,6.0))>0.6)b.y=a.y;
    vec2 pa=q-a*0.8,ba=(b-a)*0.8;float h=clamp(dot(pa,ba)/max(dot(ba,ba),1e-3),0.0,1.0);d=min(d,length(pa-ba*h));}return d;}`;
const C_VERT = /* glsl */`
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vN;varying vec3 vLo;varying vec3 vCo;uniform vec3 uLightDir;
void main(){vObj=position;mat4 inv=inverse(modelMatrix);vLo=(inv*vec4(uLightDir,0.0)).xyz;vCo=(inv*vec4(cameraPosition,1.0)).xyz;vN=normal;vec4 w=modelMatrix*vec4(position,1.0);vWorldPos=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const C_FRAG = /* glsl */`
uniform vec3 uA;uniform vec3 uB;uniform vec3 uC;uniform vec3 uLuz;uniform vec3 uCivColor;uniform float uCiv;uniform vec4 uVen[4];uniform float uFilas;uniform vec4 uIris[6];uniform float uSem;
varying vec3 vObj;varying vec3 vWorldPos;varying vec3 vN;varying vec3 vLo;varying vec3 vCo;
#METAL
#RUIDO
#UTIL
// Placas: caras de cubo que se parten al azar. x = distancia a la junta, y = azar, z = tamaño
vec3 placas(vec3 n,float div,float corte,out vec2 q,out vec3 id){
  vec3 a=abs(n);vec2 u;float f;if(a.x>a.y&&a.x>a.z){u=n.zy/a.x;f=n.x>0.0?0.0:1.0;}else if(a.y>a.z){u=n.xz/a.y;f=n.y>0.0?2.0:3.0;}else{u=n.xy/a.z;f=n.z>0.0?4.0:5.0;}
  u=atan(u)*0.63661977+0.5;float e=div;vec2 c=vec2(0.0);for(int i=0;i<3;i++){c=floor(u*e);if(i==2||hash13(vec3(c+0.5,f*7.0+float(i)*31.0+uSem))<corte)break;e*=2.0;}
  q=fract(u*e)-0.5;vec2 b=0.5-abs(q);id=vec3(c,f*13.0+e);return vec3(min(b.x,b.y)*1.5708/e,hash13(id+uSem+0.37),e);
}
#RUNA
#if VAR==3
vec4 hueso(vec3 n){ // x altura, y dentro de la celda, z costilla, w azar
  vec3 q=n*1.9+uSem;vec3 p=n+0.17*vec3(sin(q.y*1.7+1.3*sin(q.z*1.1)),sin(q.z*1.6+1.2*sin(q.x*1.3)),sin(q.x*1.8+1.1*sin(q.y*1.2)));vec3 v=voronoi(p*1.9+uSem);float bo=v.y-v.x;float den=smoothstep(0.03,0.26,bo);
  vec3 d=normalize(hash33(vec3(v.z*61.7,v.z*17.3,v.z*97.1))-0.5);float c=0.5+0.5*sin(dot(p,d)*44.0+v.x*5.0);c=smoothstep(0.12,0.88,c);float fr=smoothstep(0.012,0.040,bo);
  return vec4((1.0-den)*(0.85+0.15*fr)+den*(0.16+0.52*c),den,c,v.z);}
#endif
#if VAR==4
// marquetería de las tapas: rosetón de maderas y nácar alrededor de la llave. x = madera (0..3), y = distancia a la junta
vec2 roseton(vec3 n){float r=acos(clamp(abs(n.y),0.0,1.0));float an=atan(n.z,n.x+1e-7)/6.2831853;float s=floor(uSem);
  vec2 o=vec2(0.0,1.0);float N=12.0;
  if(r<0.16){float d=abs(r-0.15);o=vec2(1.0,min(d,0.15-r+0.01));}
  else if(r<0.62){float k=fract(an*N+0.5)-0.5;float x=abs(k)*2.0;float t=(r-0.16)/0.46;float pet=0.95*sqrt(clamp(sin(t*3.14159),0.0,1.0));float d=(pet-x)*r*0.26;o=vec2(d>0.0?(x<pet*0.42?2.0:1.0):(t>0.55?3.0:0.0),min(abs(d),abs(x-pet*0.42)*r*0.26));}
  else if(r<0.72){float k=fract((r-0.62)/0.10);float a2=fract(an*36.0);o=vec2(mod(floor(an*36.0),2.0)<0.5?2.0:3.0,min(min(a2,1.0-a2)*0.10,min(k,1.0-k)*0.10));}
  else if(r<1.02){float t=(r-0.72)/0.30;float z=abs(fract(an*N*2.0)-0.5)*2.0;float d=(z-t)*0.10;o=vec2(d>0.0?1.0:0.0,min(abs(d),0.3-abs(t-0.5)*0.3));}
  else o=vec2(3.0,abs(r-1.04));
  return o;}
#endif
void main(){
  vec3 n=normalize(vObj),L=normalize(vLo),V=normalize(vCo-vObj);vec3 N=normalize(vN);float ra=dot(n,L);float dia=smoothstep(-0.14,0.20,ra);float lum=0.16+0.84*dia;vec3 r=vec3(0.0);vec3 glow=vec3(0.0);float t=uTime;
  float enV=0.0;vec3 vd=vec3(0.0);float vh=1.0;for(int i=0;i<4;i++){float k=dot(n,uVen[i].xyz);if(uVen[i].w>0.0&&k>uVen[i].w){enV=1.0;vd=uVen[i].xyz;vh=uVen[i].w;}}
  if(enV>0.5){ // fondo de la ventana de relojería: grano en círculos, como en los relojes buenos
    vec3 p=vObj-vd*dot(vObj,vd);float rho=sqrt(1.0-vh*vh);float rr=length(p)/rho;vec3 e1=normalize(cross(vd,vec3(0.21,0.92,0.33))),e2=cross(vd,e1);vec2 q=vec2(dot(p,e1),dot(p,e2))*26.0;q.x+=0.5*step(1.0,mod(q.y,2.0));vec2 g=fract(q)-0.5;float an=atan(g.y,g.x+1e-7);
    float gr=mix(0.5,0.5+0.5*sin(an*2.0+length(g)*9.0),mxDetalle(p,30.0));vec3 R=reflect(-V,normalize(vd+0.16*(gr-0.5)*(e1*cos(an)+e2*sin(an))));float ao=smoothstep(1.02,0.72,rr)*0.75+0.25;float lz=smoothstep(-0.05,0.35,dot(vd,L));
    r=mix(uC*1.5,uB,0.35+0.2*gr)*(entorno(R,L)*0.9*(0.25+0.75*lz)+uLightColor*max(dot(vd,L),0.0)*0.16)*ao;r+=uLuz*smoothstep(0.30,0.0,rr)*0.30*(0.8+0.2*sin(t*1.7));
  }else{
    vec3 T=normalize(cross(vec3(0.0,1.0,0.0001),n)),B=cross(n,T);
    #if VAR==3
      // biomecánico: huesos entre celdas y, dentro de cada una, costillas sobre una membrana que deja pasar la luz
      vec4 h0=hueso(n);vec4 h1=hueso(normalize(n+L*0.016));float ner=h0.y,cos1=h0.z;float hue=ner*(1.0-cos1);hue=smoothstep(0.35,0.85,hue);
      float pen=(h0.x-h1.x)*4.2*mxDetalle(n,14.0);float lat=0.5+0.5*sin(t*0.7+h0.w*6.0);float lat2=lat*lat;vec3 c=mix(uA,uB,ner*0.55);c=mix(c,uC,hue*0.80);c*=0.72+0.36*h0.x;
      float ndl=clamp(dot(n,L)+pen,0.0,1.25);vec3 R=reflect(-V,normalize(n-L*pen*0.35));float mu=max(dot(n,V),0.0);
      r=c*(uLightColor*(ndl*dia*0.74+0.10*smoothstep(-0.35,0.35,ra))+0.028)+entorno(R,L)*(0.05+0.22*pow(max(1.0-mu,0.0),4.0))*lum+uLightColor*pow(max(dot(R,L),0.0),30.0)*0.26*dia*(1.0-hue);
      glow+=uLuz*hue*(0.26+0.62*lat2)*(1.0-0.60*dia);glow+=mix(uLuz,vec3(1.0),0.35)*hue*hue*lat2*lat2*0.35;glow+=uLuz*ner*cos1*0.045*(1.0-dia);
    #elif VAR==4
      float mu=max(dot(N,V),0.0);float F=pow(max(1.0-mu,0.0),5.0);float tam=smoothstep(0.378,0.372,abs(vObj.y));
      // tambor: latón torneado con un surco por lengüeta
      float su=vObj.y*uFilas+0.5*uFilas;float ds=abs(fract(su)-0.5)/uFilas;float gu=mxLinea(ds-0.5/uFilas,0.0011);float br=0.5+0.5*sin(vObj.y*900.0);br=mix(0.5,br,mxDetalle(vObj,300.0));float veta=0.5+0.5*sin(atan(vObj.z,vObj.x+1e-7)*9.0+sin(vObj.y*14.0)*1.5);
      vec3 Rt=reflect(-V,normalize(N+B*(br-0.5)*0.10));vec3 ta=uA*(entorno(Rt,L)*(0.78+0.20*br)*lum+uLightColor*max(dot(N,L),0.0)*dia*0.34+0.022)*(0.93+0.07*veta);ta+=uA*uLightColor*pow(max(dot(normalize(vec3(Rt.x,Rt.y*0.35,Rt.z)),normalize(vec3(L.x,L.y*0.35,L.z))),0.0),24.0)*0.45*dia;ta*=1.0-0.55*gu;ta=mix(ta,entorno(Rt,L)*lum*0.8,F*0.6);
      // tapas: maderas lacadas y nácar
      vec2 ro=roseton(n);float ve=fbm(vec3(vObj.x*3.0,vObj.y*3.0,vObj.z*26.0)+ro.x*17.0,3)*0.5+0.5;vec3 ma=ro.x<0.5?uC:ro.x<1.5?mix(uB,uC,0.25):ro.x<2.5?mix(uA,vec3(1.0),0.35):mix(uC,uB,0.55);ma*=0.62+0.55*ve;
      if(ro.x>1.5&&ro.x<2.5){float ir=dot(n,V)*7.0+ve*5.0;ma=mix(ma,mix(vec3(0.95,0.72,0.86),vec3(0.70,0.90,0.95),0.5+0.5*sin(ir)),0.55);}
      float fi=1.0-smoothstep(0.0,0.0075,ro.y);vec3 Rm=reflect(-V,n);vec3 mad=ma*(uLightColor*(max(ra,0.0)*0.72+0.03)*dia+0.030)+entorno(Rm,L)*(0.07+0.75*F)*lum;mad=mix(mad,uA*(entorno(Rm,L)*1.1*lum+uLightColor*max(ra,0.0)*0.3+0.03),fi*mxDetalle(n,30.0));
      r=mix(mad,ta,tam);float cer=smoothstep(0.030,0.0,abs(abs(vObj.y)-0.372));r*=1.0-0.35*cer;
      if(uCiv>0.5){float a2=fract(atan(n.z,n.x+1e-7)/6.2831853*72.0)-0.5;float rr=acos(clamp(abs(n.y),0.0,1.0));float an2=floor(atan(n.z,n.x+1e-7)/6.2831853*72.0);for(int i=0;i<3;i++){float R0=0.64+0.17*float(i);float on=step(1.0-0.16*uCiv,hash13(vec3(an2,float(i)*7.0,n.y>0.0?1.0:2.0)));glow+=uCivColor*on*(1.0-tam)*smoothstep(0.010,0.004,length(vec2(a2*0.087*sin(R0),rr-R0)))*(1.0-0.85*dia)*1.7;}}
    #else
      vec2 q;vec3 id;vec3 pl=placas(n,3.0,0.44,q,id);float px=mxDetalle(n,pl.z*1.6);float az=pl.y;float az2=hash13(id+uSem+4.7);
      float jun=smoothstep(0.013,0.006,pl.x);float bis=smoothstep(0.006,0.020,pl.x);
      vec3 incl=T*(az-0.5)*0.30+B*(az2-0.5)*0.30;vec3 Np=normalize(n+incl*(VAR==2?0.45:1.0));vec3 R=reflect(-V,Np);float mu=max(dot(Np,V),0.0);float F=pow(max(1.0-mu,0.0),5.0);
      float cep=0.5+0.5*sin((az2>0.5?q.x:q.y)*260.0/pl.z+az*20.0)*mxDetalle(n,150.0);                                    // cepillado
      vec3 cc=mix(uA,uB,step(0.55,az)*0.8+0.2*az2);cc=mix(cc,uC,step(0.84,az2)*0.75);
      #if VAR==2
        vec2 g=q;float ri=runa(g*1.25,floor(az*997.0));float on=step(0.30,az2)*step(pl.z,7.0);float ola=0.5+0.5*sin(t*0.5+dot(n,vec3(3.0,4.0,-2.0))+az*3.0);float tr=smoothstep(0.17,0.07,ri)*on;float ha=exp(-ri*5.0)*on;tr+=smoothstep(0.17,0.09,length(q))*step(7.0,pl.z)*step(0.70,az2);
        r=uA*(uLightColor*max(ra,0.0)*0.45+0.02)+entorno(R,L)*(0.13+0.87*F)*lum;glow+=uLuz*(tr*(0.55+1.25*ola*ola)+ha*0.20*ola)*px*(1.0-0.35*dia);glow+=mix(uLuz,vec3(1.0),0.3)*tr*ola*ola*ola*0.7*px;
        float jl=smoothstep(0.006,0.0015,pl.x);glow+=uLuz*jl*0.55*(0.4+0.6*ola);r*=1.0-0.7*jun;
      #else
        float an=pow(max(dot(normalize(R+incl*0.15),L),0.0),18.0);float ld=smoothstep(-0.1,0.6,ra);
        r=cc*(entorno(R,L)*(0.80+0.30*cep)*lum+uLightColor*max(dot(Np,L),0.0)*dia*0.30+0.020)+uLightColor*cc*an*0.32*ld*(0.7+0.3*cep);r=mix(r,entorno(R,L)*0.8*lum,F*0.7);
        float rem=0.0;vec2 bq=0.5-abs(q);vec2 rq=bq-vec2(0.10);rem=smoothstep(0.030,0.018,length(rq))*step(pl.z,13.0)*px;r=mix(r,cc*0.35*lum+entorno(reflect(-V,normalize(Np+T*rq.x*8.0+B*rq.y*8.0)),L)*cc*0.7*lum,rem);  // remaches
        r*=mix(0.30,1.0,bis)*mix(0.72,1.05,az2);r+=cc*uLightColor*smoothstep(0.012,0.020,pl.x)*smoothstep(0.034,0.022,pl.x)*0.10*dia*px;
        float fase=dot(id.xy,vec2(3.1,1.7))+az*6.0;float pul=pow(0.5+0.5*sin(t*1.1+(q.x+q.y)*3.0+fase),14.0);glow+=uLuz*jun*(0.10+1.7*pul)*(1.0-0.45*dia)*mix(0.25,1.0,px);
        if(uCiv>1.5){vec2 z=fract(q*vec2(9.0,9.0))-0.5;float on=step(1.0-0.10*uCiv,hash13(vec3(floor(q*9.0),az*99.0)))*step(0.42,az)*step(pl.z,13.0);glow+=uCivColor*on*smoothstep(0.24,0.14,max(abs(z.x),abs(z.y)*1.5))*(1.0-0.85*dia)*1.2*mxDetalle(n,pl.z*6.0);}
      #endif
    #endif
    // respiraderos en iris: ocho hojas que se abren y dejan ver el núcleo
    for(int i=0;i<6;i++){vec4 v=uIris[i];if(v.w<=0.0)continue;float k=dot(n,v.xyz);float ds=sqrt(max(2.0-2.0*k,0.0))/v.w;if(ds>1.25||k<0.0)continue;
      vec3 e1=normalize(cross(v.xyz,vec3(0.31,0.87,0.19))),e2=cross(v.xyz,e1);vec2 q=vec2(dot(n,e1),dot(n,e2))/v.w;float ab=smoothstep(-0.55,0.75,sin(t*0.33+float(i)*2.1));float a0=0.13+0.55*ab;float gir=ab*1.1;
      #if VAR==3
        float d=length(q*vec2(1.0,1.0+0.12*sin(t*0.4)));float bo=smoothstep(1.0,0.86,d);float po=smoothstep(a0*0.8+0.12,a0*0.8-0.06,d);r=mix(r,mix(uA,uB,0.3)*(uLightColor*max(ra,0.0)*0.6+0.04)*(0.55+0.45*sin(d*26.0)*0.4+0.2),bo*0.8);glow=mix(glow,mix(uLuz,vec3(1.0),0.35)*(0.75+0.45*snoise(vec3(q*2.0,t*0.3))),po*bo);
      #else
        float d=length(q);float ap=-9.0;float hoja=9.0;for(int b=0;b<8;b++){float g=float(b)*0.7853982+gir;vec2 u=vec2(cos(g),sin(g));float s=dot(q,u)-a0;ap=max(ap,s);vec2 w=vec2(-u.y,u.x);if(dot(q,w)>-0.2)hoja=min(hoja,abs(s)+step(dot(q,w),-0.05)*9.0);}
        float aro=smoothstep(1.02,0.98,d);float bor=smoothstep(0.90,0.94,d)*aro;float hue=smoothstep(0.015,-0.02,ap)*smoothstep(0.94,0.90,d);vec3 Nh=normalize(v.xyz+0.25*(q.x*e1+q.y*e2));vec3 mt=mix(uC*1.6,uB,0.4);
        vec3 ho=mt*(entorno(reflect(-V,normalize(Nh+0.12*sin(atan(q.y,q.x+1e-7)*8.0+gir*8.0)*e1)),L)*lum+uLightColor*max(ra,0.0)*0.30+0.05);ho*=mix(0.35,1.0,smoothstep(0.0,0.035,hoja));vec3 ar=uA*entorno(reflect(-V,normalize(n+e1*q.x*0.7+e2*q.y*0.7)),L)*1.15*lum;
        r=mix(r,mix(ho,ar,bor),aro);glow*=1.0-aro;float nu=0.65+0.35*snoise(vec3(q*2.4,t*0.35));glow+=mix(uLuz,vec3(1.0),0.45*smoothstep(0.6,0.0,d))*hue*nu*1.7;glow+=uLuz*(1.0-hue)*aro*exp(-max(ap,0.0)*6.0)*0.35*ab;
      #endif
    }
  }
  gl_FragColor=vec4(max(r+glow,0.0),1.0);
  #include <colorspace_fragment>
}`;

// Piezas sueltas: giran sobre su eje (Y local), orbitan alrededor de Y, suben y bajan u oscilan, y luego van a su sitio
const P_VERT = /* glsl */`
attribute vec4 aG;attribute vec4 aM;attribute vec4 aCol;varying vec3 vN;varying vec3 vW;varying vec3 vP;varying vec4 vCol;varying vec3 vC;uniform float uTime;
vec3 giraY(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);}
void main(){
  float a=aG.x+uTime*aG.y;if(aM.z<0.0)a+=aM.y*sin(uTime*-aM.z+aM.w);vec3 p=giraY(position,a),n=giraY(normal,a);if(aM.z>0.0)p.y+=aM.y*(0.5+0.5*sin(uTime*aM.z+aM.w));
  p.x+=aM.x;float o=aG.z+uTime*aG.w;p=giraY(p,o);n=giraY(n,o);
  mat3 I=mat3(instanceMatrix);n/=vec3(dot(I[0],I[0]),dot(I[1],I[1]),dot(I[2],I[2]));vec4 w=modelMatrix*instanceMatrix*vec4(p,1.0);vN=normalize(mat3(modelMatrix)*(I*n));vW=w.xyz;vP=position;vCol=aCol;vC=modelMatrix[3].xyz;gl_Position=projectionMatrix*viewMatrix*w;
}`;
const P_FRAG = /* glsl */`
uniform vec3 uLuz;uniform float uRad;varying vec3 vN;varying vec3 vW;varying vec3 vP;varying vec4 vCol;varying vec3 vC;
#METAL
#UTIL
void main(){
  vec3 N=normalize(vN),V=normalize(cameraPosition-vW),L=normalize(uLightDir);if(dot(N,V)<0.0)N=-N;vec3 q=vW-vC;float b=dot(q,L);float som=b<0.0?smoothstep(uRad*0.93,uRad*1.02,length(q-L*b)):1.0;float lum=0.14+0.86*som;
  float cep=0.5+0.5*sin(length(vP.xz)*420.0);cep=mix(0.5,cep,mxDetalle(vP,160.0));
  #ifdef CHAPA
    N=normalize(N+0.085*vec3(sin(vP.y*21.0+vP.x*13.0+sin(vP.z*17.0)),sin(vP.z*19.0+vP.y*15.0),sin(vP.x*23.0-vP.y*17.0)));cep=0.5;
  #endif
  vec3 R=reflect(-V,N);float mu=max(dot(N,V),0.0);vec3 c=vCol.rgb;
  vec3 r=c*(entorno(R,L)*(0.85+0.18*cep)*lum+uLightColor*max(dot(N,L),0.0)*som*0.34+0.020)+c*uLightColor*pow(max(dot(R,L),0.0),22.0)*0.45*som;r=mix(r,entorno(R,L)*lum*0.8,pow(max(1.0-mu,0.0),5.0)*0.6);r+=vCol.a*mix(uLuz,c,0.35);
  #ifdef HUESO
    r=c*(uLightColor*(max(dot(N,L),0.0)*0.62*som+0.05*som)+0.035)+uLightColor*pow(max(dot(R,L),0.0),16.0)*0.16*som+vec3(0.10,0.09,0.16)*pow(max(1.0-mu,0.0),3.0)*lum;r+=vCol.a*mix(uLuz,c,0.35);
  #endif
  #ifdef RUBI
    r=c*(uLightColor*max(dot(N,L),0.0)*0.5*som+0.10+0.55*pow(abs(mu),2.0))+uLightColor*pow(max(dot(R,L),0.0),60.0)*1.2*som;
  #endif
  gl_FragColor=vec4(r,1.0);
  #include <colorspace_fragment>
}`;
// Aros de runas: una cinta de vidrio oscuro con signos encendidos que van pasando
const R_VERT = /* glsl */`
varying vec2 vU;varying vec3 vN;varying vec3 vW;void main(){vU=uv;vN=normalize(mat3(modelMatrix)*normal);vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const R_FRAG = /* glsl */`
uniform vec3 uLuz;uniform float uSem;uniform float uNum;varying vec2 vU;varying vec3 vN;varying vec3 vW;
#METAL
#RUIDO
#RUNA
void main(){
  vec3 N=normalize(vN),V=normalize(cameraPosition-vW),L=normalize(uLightDir);if(dot(N,V)<0.0)N=-N;float x=vU.x*uNum;float i=floor(x);vec2 q=vec2(fract(x)-0.5,(vU.y-0.5)*1.15);float d=runa(q*1.15,i+uSem*13.0+300.0);float ola=0.5+0.5*sin(uTime*0.8-vU.x*18.85+uSem);
  float tr=smoothstep(0.17,0.07,d),bo=smoothstep(0.045,0.02,min(vU.y,1.0-vU.y));vec3 R=reflect(-V,N);vec3 c=entorno(R,L)*0.22+uLuz*(tr*(0.45+1.7*ola*ola)+exp(-d*5.0)*0.18*ola+bo*0.8);gl_FragColor=vec4(c,clamp(0.86+tr+bo,0.0,1.0));
  #include <colorspace_fragment>
}`;
const NOTA_VERT = /* glsl */`
attribute vec2 aE;uniform float uPx;varying float vA;void main(){vA=aE.x;vec4 mv=modelViewMatrix*vec4(position,1.0);mxPunto(aE.y*uPx*projectionMatrix[1][1]/-mv.z,1.0,30.0);gl_Position=projectionMatrix*mv;}`;
const NOTA_FRAG = /* glsl */`
uniform vec3 uLuz;varying float vA;void main(){float d=length(gl_PointCoord-0.5);if(d>0.5)discard;float a=smoothstep(0.16,0.06,d)*1.6+pow(max(1.0-d*2.0,0.0),2.4)*0.8;gl_FragColor=vec4(mix(uLuz,vec3(1.0),0.25)*a*vA,1.0);
  #include <colorspace_fragment>
}`;

// Geometría a base de triángulos sueltos con normal de cara
function cuerpo(THREE) {
  const P = [], N = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const o = {
    tri(p, q, r) { a.set(...p); b.set(...q).sub(a); c.set(...r).sub(a); b.cross(c).normalize(); P.push(...p, ...q, ...r); for (let i = 0; i < 3; i++) N.push(b.x, b.y, b.z); return o; }, quad(p, q, r, s) { return o.tri(p, q, r).tri(p, r, s); },
    // corona entre dos contornos [x,z] de igual número de puntos, con grosor h centrado en y0
    corona(fuera, dentro, h, y0 = 0) { const n = fuera.length, f = (l, i, y) => [l[i % n][0], y0 + y, l[i % n][1]]; for (let i = 0; i < n; i++) { const u = h / 2; o.quad(f(fuera, i, u), f(dentro, i, u), f(dentro, i + 1, u), f(fuera, i + 1, u)).quad(f(fuera, i, -u), f(fuera, i + 1, -u), f(dentro, i + 1, -u), f(dentro, i, -u)).quad(f(fuera, i, -u), f(fuera, i, u), f(fuera, i + 1, u), f(fuera, i + 1, -u)).quad(f(dentro, i, -u), f(dentro, i + 1, -u), f(dentro, i + 1, u), f(dentro, i, u)); } return o; },
    caja(x0, x1, y0, y1, z0, z1, g = 0) { const co = Math.cos(g), se = Math.sin(g), v = (i, j, k) => { const x = i ? x1 : x0, z = k ? z1 : z0; return [x * co - z * se, j ? y1 : y0, x * se + z * co]; }; return o.quad(v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)).quad(v(1, 0, 0), v(0, 0, 0), v(0, 1, 0), v(1, 1, 0)).quad(v(1, 0, 1), v(1, 0, 0), v(1, 1, 0), v(1, 1, 1)).quad(v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0)).quad(v(0, 1, 1), v(1, 1, 1), v(1, 1, 0), v(0, 1, 0)).quad(v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1)); },
    fin() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); return g; },
  };
  return o;
}
const circulo = (n, r) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.2831853; return [Math.cos(a) * r, Math.sin(a) * r]; });
// contorno dentado: diente centrado en el ángulo 0; m = módulo (tamaño del diente). dentro=true para coronas de dientes interiores
const dentado = (N, r, m, dentro) => { const l = [], e = dentro ? -1 : 1, f = [[-0.27, -1.15], [-0.17, 0.0], [-0.10, 0.95], [0.10, 0.95], [0.17, 0.0], [0.27, -1.15]]; for (let i = 0; i < N; i++) for (const [t, d] of f) { const a = (i + t) / N * 6.2831853, R = r + e * d * m; l.push([Math.cos(a) * R, Math.sin(a) * R]); } return l; };
// engranaje completo de radio primitivo r: llanta, radios y buje
function engranaje(THREE, N, r, m, h, radios) {
  const c = cuerpo(THREE), f = dentado(N, r, m), k = f.length; if (r > m * 9) { c.corona(f, circulo(k, r * 0.74), h); c.corona(circulo(24, r * 0.24), circulo(24, r * 0.09), h * 1.5); for (let i = 0; i < radios; i++) c.caja(r * 0.2, r * 0.76, -h * 0.36, h * 0.36, -r * 0.05, r * 0.05, i / radios * 6.2831853); } else c.corona(f, circulo(k, r * 0.18), h); return c.fin();
}

export default {
  id: 'maquina',
  nombre: 'Mundo máquina',
  familia: 'artificial',
  zonas: ['interior', 'habitable', 'exterior'],
  peso: 7,
  descripcionCorta: 'Un planeta que hace tictac y no recuerda quién le dio cuerda.',
  epitetos: ['el Autómata', 'de los Engranajes', 'el Relojero', 'de la Cuerda', 'del Tictac', 'el Puntual', 'de las Mil Piezas', 'el Engrasado'],
  radioKm: [1200, 8200],
  lunas: [0, 4],
  lunaPesos: { metalica: 6, rocosa: 3, cristal: 2 },
  civilizacion: [22, 20, 14, 16, 15, 13],

  spec(rng, base) {
    const V = rng.weighted(VARS.map(v => [v, v.peso])), pal = rng.pick(V.pals), id = V.id, piezas = rng.int(3, 940), mus = id === 'musica', bio = id === 'bio', obs = id === 'obsidiana';
    const desc = [
      'Funciona. Para qué, ya es otra pregunta, y lleva abierta unos cuantos miles de años.',
      'Hay un tictac de fondo que al segundo día dejas de oír y al tercero echas de menos.',
      'Alguien engrasa {lugar} cada noche. Nadie ha conseguido quedarse despierto para ver quién.',
      'Sobra una pieza. Está en {lugar}, muy limpia, en un pañuelo.',
      'Cada engranaje mueve a otro, y el último mueve al primero. Tuvo que ser un buen lunes.',
      'Las placas se recolocan por la noche, despacito, como quien se arropa.',
    ];
    if (id === 'laton') desc.push('Es un reloj del tamaño de un mundo, y va cuatro minutos adelantado.', 'Las ventanas de relojería se abrieron para presumir de rubíes. Lo consiguieron.');
    if (id === 'cromo') desc.push('Reflexiona mucho. Es por el cromado.');
    if (obs) desc.push('Las runas no son un aviso ni una maldición. Son la lista de la compra de alguien muy solemne.');
    if (bio) desc.push('Es una máquina que ha aprendido a respirar y no quiere volver a hacerlo de otra manera.');
    if (mus) desc.push('Suena una melodía de once notas. Llevas tarareándola desde antes de llegar.', 'El planeta gira para tocar la canción, y no al revés.');
    return {
      meta: {
        temperatura: Math.round(rng.range(-10, 60)), gravedad: +rng.range(0.4, 1.4).toFixed(2), duracionDia: +(mus ? rng.range(0.8, 2.4) : rng.range(12, 48)).toFixed(1), habitabilidad: bio ? rng.int(30, 66) : rng.int(12, 44),
        radioKm: Math.round(rng.range(1200, 8200)), atmosfera: bio ? 'tibia, con un leve latido' : mus ? 'llena de música' : 'aceite fino y aire seco',
        descripcion: desc,
        lugares: ['la Sala de la Cuerda', 'el Engranaje Mayor', 'el Respiradero Norte', 'la Junta Dorada', 'el Escape', 'la Pieza que Sobra', 'el Taller Cerrado'],
        leyendas: [
          'Dicen que hay una llave, y que quien la encuentre no debe darle más de tres vueltas.',
          'El día que se paró, el sector entero llegó tarde a todo. Aún se disculpan.',
          'En {lugar} vive un tornillo flojo muy respetado: es el que da la conversación.',
          'Los relojeros de {lugar} se jubilan cuando el mundo da la hora en punto. No ha pasado todavía.',
          'Se cuenta que lo construyeron para dar las gracias y que se les fue un poco de las manos.',
        ],
        civFrases: [
          'Viven entre las piezas y conocen a cada engranaje por su número y su carácter.',
          'Sus saludos duran exactamente dos dientes de rueda.',
          'Los niños aprenden a contar con el tictac y a parar con la siesta.',
          'Tienen un oficio muy prestigioso que consiste en escuchar si algo suena raro.',
          'Se mudan de placa en placa siguiendo la luz de las juntas, que siempre sabe ir a algún sitio.',
        ],
        extras: { Variante: V.nombre, [mus ? 'Melodía' : 'Piezas en movimiento']: mus ? rng.pick(['once notas y un suspiro', 'una nana conocida', 'algo en fa, muy tierno']) : `${piezas.toLocaleString('es-ES')} millones`, 'Última revisión': rng.pick(['no figura', 'hace 11 000 años, todo bien', 'ayer, según la etiqueta', 'pendiente']), 'Cuerda restante': rng.pick(['de sobra', '71 %', 'media vuelta', 'preguntar en la Sala de la Cuerda']) },
        superficie: {
          caminable: true, plataforma: null, suelo: obs ? 'obsidiana' : bio ? 'marfil suave' : 'metal', paleta: [pal.c, pal.b, pal.a, pal.m[0]], rugosidad: bio ? 0.4 : 0.3, relieve: 0.35,
          biomas: ['llanura de placas', obs ? 'campo de runas' : bio ? 'costillas blancas' : 'bosque de engranajes', 'respiraderos'], liquido: null,
          cielo: { dia: base.hsl(rng.range(0.6, 0.78), 0.3, 0.45), horizonte: pal.l, noche: 0x0c0a16, estrellasDeDia: true }, niebla: { color: pal.b, densidad: 0.18 }, luzAmbiente: pal.c,
          emisivo: { color: pal.l, intensidad: 0.75 }, flora: bio ? ['tubos de luz'] : ['antenas'], rocas: [obs ? 'monolitos con runas' : bio ? 'arcos de hueso' : 'engranajes gigantes', 'torres de metal', 'columnas pistón'], particulas: ['chispas', 'motas de aceite'], clima: ['pulsos de luz'], sonido: [mus ? 'caja de música' : 'tictac', 'zumbido grave'], fauna: ['robots reptantes', 'drones voladores'], vida: 0.35,
        },
      },
      visual: {
        k: V.v, pal, sem: +rng.range(1, 90).toFixed(2), ventanas: V.ventanas ? rng.int(Math.max(1, V.ventanas - 1), V.ventanas) : 0, corona: rng.chance(V.corona), iris: V.iris, pistones: V.pistones, planetas: rng.pick([3, 4, 6, 8]), sentido: rng.sign(),
        atmo: { color: pal.l, strength: obs ? 0.30 : 0.18, shell: 1.09, nightGlow: obs || bio ? 0.18 : 0.08 }, extent: obs || bio ? 1.36 : 1.34, radioGravedad: 1.08, rings: 0.05, spin: mus ? rng.range(0.10, 0.16) : rng.range(0.025, 0.05), tilt: rng.range(-0.35, 0.35), civColor: bio ? 0xffe0c0 : rng.pick([0xffd890, 0xffc878, 0xe8f0ff]), sombras: false,
      },
    };
  },

  *build(v, ctx) { // los yield reparten la construcción en trozos cortos (generatePlanetPorPasos)
    const { THREE, track, rng, detail } = ctx, C = (h) => new THREE.Color(h), N = { alta: 0, media: 1, baja: 2 }[detail.nivel], root = new THREE.Group(), fixed = new THREE.Group(), mult = [1, 0.6, 0.35][N], P = v.pal, k = v.k;
    const inc = (s) => s.replace('#RUIDO', ctx.NOISE_GLSL).replace('#UTIL', ctx.UTIL_GLSL).replace('#METAL', METAL).replace('#RUNA', RUNA);
    const Y = new THREE.Vector3(0, 1, 0), V3 = () => new THREE.Vector3(...rng.dir()), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(1, 1, 1);
    // sitios de ventanas y respiraderos: lejos unos de otros y del ecuador si hay corona
    const sit = [], lejos = (ang, r) => { let m = null, mv = -9; for (let t = 0; t < 60; t++) { const d = V3(); if ((v.corona || k === 4) && Math.abs(d.y) < 0.12 + r) continue; const s = Math.min(9, ...sit.map(([o, q]) => o.angleTo(d) - q - ang)); if (s > mv) { mv = s; m = d; } } if (m) sit.push([m, ang]); return m; };
    const ven = [], iris = []; for (let i = 0; i < v.ventanas; i++) { const h = rng.range(0.80, 0.87), a = Math.acos(h), d = lejos(a, Math.sin(a)); if (d) ven.push([d, h]); } for (let i = 0; i < v.iris; i++) { const r = rng.range(0.13, 0.24), d = lejos(r, r); if (d) iris.push([d, r]); }
    const U = {
      uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uA: { value: C(P.a) }, uB: { value: C(P.b) }, uC: { value: C(P.c) }, uLuz: { value: C(P.l) }, uCivColor: { value: C(v.civColor) }, uCiv: { value: v.civ }, uSem: { value: v.sem }, uFilas: { value: 0 }, uRad: { value: ctx.radius ?? 1 }, uPx: { value: 400 },
      uVen: { value: Array.from({ length: 4 }, (_, i) => ven[i] ? new THREE.Vector4(...ven[i][0].toArray(), ven[i][1]) : new THREE.Vector4()) }, uIris: { value: Array.from({ length: 6 }, (_, i) => iris[i] ? new THREE.Vector4(...iris[i][0].toArray(), iris[i][1]) : new THREE.Vector4()) },
    };
    // casco: esfera con las ventanas hundidas (o el tambor de la caja de música)
    const geo = track(new THREE.SphereGeometry(1, Math.round(detail.seg * (ven.length ? 1.6 : 1.1)), Math.round(detail.seg * (ven.length ? 0.8 : 0.55)))), pos = geo.attributes.position, nor = geo.attributes.normal, t = new THREE.Vector3(), paso = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
    if (ven.length || k === 4) { for (let i = 0; i < pos.count; i++) { if (i % 3000 === 2999) yield 'casco'; t.fromBufferAttribute(pos, i); for (const [d, h] of ven) { const s = t.dot(d); if (s > h) { t.addScaledVector(d, h - s - 0.055 * paso(h, h + 0.014, s)); nor.setXYZ(i, d.x, d.y, d.z); } } if (k === 4) { const y = Math.abs(t.y), w = 1 - paso(0.36, 0.385, y), l = Math.max(Math.hypot(t.x, t.z), 1e-5), f = 1 + w * (0.90 / l - 1); t.x *= f; t.z *= f; if (w > 0.5) nor.setXYZ(i, t.x / 0.9, 0, t.z / 0.9); } pos.setXYZ(i, t.x, t.y, t.z); } }
    const mesh = new THREE.Mesh(geo, track(new THREE.ShaderMaterial({ vertexShader: C_VERT, fragmentShader: inc(C_FRAG), defines: { VAR: k }, uniforms: U }))); mesh.name = 'casco'; root.add(mesh);

    // L = [matriz, [giro, vel, órbita, velÓrbita], [radio, amplitud, frecuencia, fase], color, luz]
    const quieto = [0, 0, 0, 0], piezas = (g, L, nombre, padre = root, defs = {}) => {
      if (!L.length) return null; track(g); const im = track(new THREE.InstancedMesh(g, track(new THREE.ShaderMaterial({ vertexShader: P_VERT, fragmentShader: inc(P_FRAG), defines: defs, uniforms: U, side: THREE.DoubleSide })), L.length)), a = [[], [], []]; L.forEach(([m, G, mm, c, l = 0], i) => { im.setMatrixAt(i, m); a[0].push(...G); a[1].push(...mm); a[2].push(c.r, c.g, c.b, l); });
      ['aG', 'aM', 'aCol'].forEach((n, j) => g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(a[j]), 4))); im.name = nombre; im.frustumCulled = false; padre.add(im); return im;
    };
    const met = P.m.map(C), marco = (d, h) => M.clone().compose(d.clone().multiplyScalar(h), Q.setFromUnitVectors(Y, d), S.set(1, 1, 1));

    yield 'relojería'; // 1 · ventanas de relojería: trenes de engranajes calculados
    const m0 = 0.0062, porN = new Map(), rubi = [], aros = [], ejes = [];
    for (const [d, h] of ven) {
      const rho = Math.sqrt(1 - h * h) - 0.03, base = marco(d, h - 0.055), tren = [], w1 = 0.35 * rng.sign(); aros.push([marco(d, h - 0.004).scale(new THREE.Vector3(rho + 0.03, rho + 0.03, rho + 0.03)), quieto, quieto, met[0]]);
      const nuevo = (x, z, NN, fi, w, y) => { const r = NN * m0; tren.push({ x, z, N: NN, r, fi, w, y }); };
      nuevo(rng.range(-0.05, 0.05), rng.range(-0.05, 0.05), rng.pick([30, 34, 38]), rng(), w1, 0.018);
      for (let i = 0; i < 260 && tren.length < (N === 2 ? 7 : 15); i++) {
        const p = rng.pick(tren), NN = rng.pick([10, 12, 14, 16, 20, 24, 28]), r = NN * m0, ga = rng() * 6.283, D = p.r + r, x = p.x + Math.cos(ga) * D, z = p.z + Math.sin(ga) * D; if (Math.hypot(x, z) + r > rho - 0.012) continue;
        if (tren.some(o => o !== p && Math.abs(o.y - p.y) < 0.012 && Math.hypot(o.x - x, o.z - z) < o.r + r + m0 * 2.6)) continue;
        const fi = ga + Math.PI - (Math.PI - p.N * (ga - p.fi)) / NN; nuevo(x, z, NN, fi, -p.w * p.N / NN, p.y);
        if (rng.chance(0.45)) { const N2 = rng.pick([26, 30, 36]), r2 = N2 * m0; if (Math.hypot(x, z) + r2 < rho && !tren.some(o => Math.abs(o.y - p.y - 0.026) < 0.012 && Math.hypot(o.x - x, o.z - z) < o.r + r2 + m0 * 2.6)) nuevo(x, z, N2, fi, -p.w * p.N / NN, p.y + 0.026); } // rueda de arriba en el mismo eje
      }
      tren.forEach((g, i) => { const mm = base.clone().multiply(new THREE.Matrix4().makeTranslation(g.x, g.y, g.z)); if (!porN.has(g.N)) porN.set(g.N, []); porN.get(g.N).push([mm, [-g.fi, -g.w, 0, 0], quieto, met[(i + (g.y > 0.03 ? 1 : 0)) % 4]]); const e = Math.min(0.016, g.r * 0.2); rubi.push([mm.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.010, 0)).scale(new THREE.Vector3(e, e * 0.7, e)), quieto, quieto, C(0xff2a4a)]); });
    }
    for (const [NN, L] of porN) { yield 'engranajes'; piezas(engranaje(THREE, NN, NN * m0, m0 * 1.35, 0.016, NN > 26 ? 5 : 4), L, 'engranajes'); }
    if (rubi.length) piezas(new THREE.SphereGeometry(1, 10, 6), rubi, 'rubies', root, { RUBI: 1 });
    for (const [d, r] of iris) if (k < 3) aros.push([marco(d, Math.sqrt(1 - r * r) + 0.004).scale(new THREE.Vector3(r * 0.97, r * 0.97, r * 0.97)), quieto, quieto, met[k === 2 ? 2 : 0]]);
    if (aros.length) piezas(new THREE.TorusGeometry(1, 0.045, N ? 6 : 8, N ? 40 : 64).rotateX(Math.PI / 2), aros, 'biseles');

    // 2 · engranaje planetario en el ecuador: el planeta es el sol del engranaje
    if (v.corona) {
      const Ns = 96, Np = 12, Nr = 120, Rs = 1.035, mo = Rs / Ns, Rp = mo * Np, Rr = Rs + 2 * Rp, n = v.planetas, wc = 0.055 * v.sentido, dt = mo * 1.35, I = new THREE.Matrix4(), th = 0.085;
      yield 'piezas'; piezas(cuerpo(THREE).corona(dentado(Ns, Rs, dt), circulo(Ns * 6, 0.95), th).fin(), [[I, quieto, quieto, met[0]]], 'rueda-sol');
      yield 'piezas'; piezas(cuerpo(THREE).corona(circulo(Nr * 6, Rr + 0.050), dentado(Nr, Rr, dt, true), th).fin(), [[I, [-(Np - 2) * Math.PI / Nr, -wc * (1 + Ns / Nr), 0, 0], quieto, met[1]]], 'corona');
      // cada satélite: gira sobre sí y da la vuelta; las fases salen de exigir diente contra hueco con las dos ruedas
      const sat = Array.from({ length: n }, (_, i) => { const al = i / n * 6.2831853, fi = al * (1 + Ns / Np) + Math.PI - Math.PI / Np; return [I, [-(fi - al), -(wc * Ns / Np), -al, -wc], [Rs + Rp, 0, 0, 0], met[(i % 2) + 2]]; });
      const g = cuerpo(THREE), f = dentado(Np, Rp, dt); g.corona(f, circulo(f.length, Rp * 0.42), th * 0.9).corona(circulo(16, Rp * 0.34), circulo(16, Rp * 0.10), th * 1.25); for (let i = 0; i < 3; i++) g.caja(Rp * 0.25, Rp * 0.5, -th * 0.3, th * 0.3, -Rp * 0.09, Rp * 0.09, i * 2.0944); piezas(g.fin(), sat, 'satelites');
      const puntos = []; for (let i = 0; i < 40; i++) puntos.push([I, [0, 0, i / 40 * 6.2831853, -wc * (1 + Ns / Nr)], [Rr + 0.027, 0, 0, 0], C(P.l), 1.1]); piezas(cuerpo(THREE).caja(-0.007, 0.007, -th * 0.56, th * 0.56, -0.007, 0.007).fin(), puntos, 'pilotos');
    }
    // 3 · pistones
    if (v.pistones) {
      const L = [], cam = [], n = Math.round(v.pistones * mult); for (let i = 0; i < n; i++) { const d = V3(); if (Math.abs(d.y) < 0.14 && v.corona || sit.some(([o, a]) => o.angleTo(d) < a + 0.07)) continue; const e = rng.range(0.7, 1.35), m = marco(d, 0.985).scale(new THREE.Vector3(e, 1, e)); cam.push([m, quieto, quieto, met[rng.int(1, 2)]]); L.push([m, quieto, [0, rng.range(0.04, 0.10), rng.range(0.5, 1.3), rng() * 6.283], met[rng.pick([0, 3])]]); }
      yield 'piezas'; piezas(cuerpo(THREE).corona(circulo(14, 0.026), circulo(14, 0.0165), 0.045, 0.012).fin(), cam, 'camisas'); piezas(cuerpo(THREE).corona(circulo(12, 0.0155), circulo(12, 0.001), 0.07, 0.0).fin(), L, 'pistones');
    }
    // 4 · aros de runas
    const giran = [];
    if (k === 2) for (let i = 0; i < 3; i++) { const r = [1.16, 1.25, 1.34][i], num = [40, 46, 52][i], g = track(new THREE.CylinderGeometry(r, r, 0.105 - i * 0.012, N ? 96 : 160, 1, true)), m = new THREE.Mesh(g, track(new THREE.ShaderMaterial({ vertexShader: R_VERT, fragmentShader: inc(R_FRAG), uniforms: { ...U, uNum: { value: num }, uSem: { value: v.sem + i * 7 } }, side: THREE.DoubleSide, transparent: true, depthWrite: false }))); m.name = 'aro-runas'; m.renderOrder = 4; const p = new THREE.Group(); p.rotation.set(rng.range(-0.9, 0.9), 0, rng.range(-0.9, 0.9)); p.add(m); fixed.add(p); giran.push([m, rng.range(0.06, 0.14) * (i % 2 ? 1 : -1)]); }
    // 5 · vértebras: una columna que rodea el mundo y ondula
    if (k === 3) { const n = Math.round(84 * [1, 0.8, 0.6][N]), L = [], g = cuerpo(THREE), w = 1.26 * 6.283 / n; g.corona(circulo(12, w * 0.52), circulo(12, w * 0.20), w * 0.62).caja(w * 0.42, w * 1.15, -w * 0.12, w * 0.12, -w * 0.10, w * 0.10).caja(-w * 0.85, -w * 0.42, -w * 0.09, w * 0.09, -w * 0.12, w * 0.12, 0.6).caja(-w * 0.85, -w * 0.42, -w * 0.09, w * 0.09, -w * 0.12, w * 0.12, -0.6); const gg = g.fin(); gg.rotateX(Math.PI / 2);
      const p = new THREE.Group(); p.rotation.set(rng.range(-0.7, 0.7), 0, rng.range(-0.5, 0.5)); for (let i = 0; i < n; i++) { const a = i / n * 6.283, e = 0.72 + 0.28 * Math.sin(a * 2 + 1); L.push([new THREE.Matrix4(), [0, 0, a, 0.035], [1.26, 0.05, 0.45, a * 3], met[i % 2 ? 0 : 3], 0]); M.makeScale(1, e, 1); L[i][0].copy(new THREE.Matrix4()); } piezas(gg, L, 'vertebras', p, { HUESO: 1 }); const nu = Array.from({ length: n }, (_, i) => [new THREE.Matrix4(), [0, 0, (i + 0.5) / n * 6.283, 0.035], [1.26, 0.05, 0.45, (i + 0.5) / n * 6.283 * 3], C(P.l), 0.9]); piezas(new THREE.SphereGeometry(w * 0.20, 8, 6), nu, 'nucleos', p); fixed.add(p); }

    // 6 · caja de música: tambor con púas, peine y llave
    let musica = null;
    if (k === 4) {
      const F = [34, 34, 24][N]; U.uFilas.value = (F - 1) / 0.65; const th0 = 1.15, L = [], filas = [], yF = (j) => -0.325 + 0.65 * j / (F - 1), I = new THREE.Matrix4();
      for (let j = 0; j < F; j++) { const n = rng.int(5, 11), l = []; for (let i = 0; i < n; i++) { const a = rng.int(0, 63) / 64 * 6.2831853; l.push(a); L.push([new THREE.Matrix4().compose(new THREE.Vector3(Math.cos(a) * 0.905, yF(j), Math.sin(a) * 0.905), new THREE.Quaternion().setFromUnitVectors(Y, new THREE.Vector3(Math.cos(a), 0, Math.sin(a))), new THREE.Vector3(1, 1, 1)), quieto, quieto, met[1]]); } filas.push(l); }
      yield 'piezas'; piezas(cuerpo(THREE).corona(circulo(7, 0.0075), circulo(7, 0.0005), 0.055, 0.02).fin(), L, 'puas');
      // peine: cada lengüeta sale de la barra y llega a rozar las púas; aM.y la dobla
      const rad = new THREE.Vector3(Math.cos(th0), 0, Math.sin(th0)), tan = new THREE.Vector3(Math.sin(th0), 0, -Math.cos(th0)), e = tan.clone().multiplyScalar(0.93).addScaledVector(rad, 0.37).normalize(), punta = rad.clone().multiplyScalar(0.956), nn = new THREE.Vector3().crossVectors(Y, e).normalize(); if (nn.dot(rad) < 0) nn.negate();
      const len = [], anc = 0.65 / (F - 1) * 0.36; for (let j = 0; j < F; j++) { const l = 0.34 - 0.14 * j / F, m = new THREE.Matrix4().makeBasis(e, nn, new THREE.Vector3(0, 1, 0)); m.setPosition(punta.clone().add(new THREE.Vector3(0, yF(j), 0))); m.scale(new THREE.Vector3(l / 0.34, 1, 1)); len.push([m, quieto, quieto, met[1].clone().lerp(C(0xffffff), 0.2), 0]); }
      const pg = cuerpo(THREE).caja(0, 0.34, -0.006, 0.006, -anc, anc).fin(), pm = piezas(pg, len, 'peine', fixed);
      const barra = new THREE.Matrix4().makeBasis(e, nn, new THREE.Vector3(0, 1, 0)); barra.setPosition(punta); piezas(cuerpo(THREE).caja(0.185, 0.40, -0.030, 0.012, -0.37, 0.37).caja(0.30, 0.52, -0.060, -0.022, -0.40, 0.40).fin(), [[barra, quieto, quieto, met[0]]], 'barra', fixed, { CHAPA: 1 });
      const tornillos = []; for (let i = 0; i < 5; i++) { const p = punta.clone().addScaledVector(e, 0.31).addScaledVector(nn, 0.014).add(new THREE.Vector3(0, -0.28 + i * 0.14, 0)); tornillos.push([new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(Y, nn), new THREE.Vector3(1, 1, 1)), quieto, quieto, met[2]]); } piezas(cuerpo(THREE).corona(circulo(12, 0.020), circulo(12, 0.001), 0.012).fin(), tornillos, 'tornillos', fixed);
      const ll = cuerpo(THREE); ll.corona(circulo(12, 0.032), circulo(12, 0.001), 0.30, 1.10); for (const s of [-1, 1]) for (let i = 0; i < 20; i++) { const a = i / 20 * 6.2832, b = (i + 1) / 20 * 6.2832, f = (g, r, z) => [s * 0.115 + Math.cos(g) * r * 1.05, 1.31 + Math.sin(g) * r, z]; for (const z of [0.016, -0.016]) ll.quad(f(a, 0.105, z), f(b, 0.105, z), f(b, 0.050, z), f(a, 0.050, z)); ll.quad(f(a, 0.105, -0.016), f(b, 0.105, -0.016), f(b, 0.105, 0.016), f(a, 0.105, 0.016)).quad(f(a, 0.050, 0.016), f(b, 0.050, 0.016), f(b, 0.050, -0.016), f(a, 0.050, -0.016)); }
      yield 'piezas'; piezas(ll.fin(), [[I, [0, -0.35, 0, 0], quieto, met[0]]], 'llave', fixed, { CHAPA: 1 }); piezas(new THREE.TorusGeometry(0.925, 0.022, 8, N ? 60 : 110).rotateX(Math.PI / 2), [0.372, -0.372].map(y => [new THREE.Matrix4().makeTranslation(0, y, 0), quieto, quieto, met[0]]), 'cercos');
      // notas: una chispa sale de cada lengüeta al sonar
      const ng = track(new THREE.BufferGeometry()), np = new Float32Array(F * 3), ne = new Float32Array(F * 2); ng.setAttribute('position', new THREE.BufferAttribute(np, 3)); ng.setAttribute('aE', new THREE.BufferAttribute(ne, 2)); const tam = new THREE.Vector2(), pts = new THREE.Points(ng, track(new THREE.ShaderMaterial({ vertexShader: NOTA_VERT, fragmentShader: NOTA_FRAG, uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
      pts.onBeforeRender = (r) => { const rt = r.getRenderTarget(); U.uPx.value = (rt ? rt.height : r.getDrawingBufferSize(tam).y) * 0.5 * ctx.group.scale.x; }; pts.name = 'notas'; pts.frustumCulled = false; pts.renderOrder = 4; fixed.add(pts);
      const aG = pg.attributes.aG, aCol = pg.attributes.aCol, TAU = 6.2831853; aG.setUsage(THREE.DynamicDrawUsage); aCol.setUsage(THREE.DynamicDrawUsage);
      musica = () => { // la punta de cada lengüeta sube con la púa y luego vibra hasta callarse
        const giro = root.parent?.rotation.y ?? 0, w = Math.max(v.spin, 0.02);
        for (let j = 0; j < F; j++) { let ta = 99, sube = 0; for (const a of filas[j]) { const x = (((th0 - a + giro) % TAU) + TAU) % TAU; ta = Math.min(ta, x / w); if (x > TAU - 0.045) sube = Math.max(sube, (x - TAU + 0.045) / 0.045); }
          const on = Math.exp(-ta * 1.1), M4 = len[j][0].elements, d = sube * 0.018 + Math.exp(-ta * 2.6) * Math.sin(ta * 38) * 0.012; pm.setMatrixAt(j, M.copy(len[j][0]).setPosition(M4[12] + rad.x * d, M4[13], M4[14] + rad.z * d)); aCol.setW(j, on * 0.55);
          const s = 0.03 + 0.24 * (1 - Math.exp(-ta * 0.7)); np.set([punta.x + rad.x * s, yF(j) + 0.05 * ta * 0.4, punta.z + rad.z * s], j * 3); ne[j * 2] = Math.exp(-ta * 0.75) * Math.min(1, ta * 6); ne[j * 2 + 1] = 0.020; }
        pm.instanceMatrix.needsUpdate = true; aCol.needsUpdate = true; ng.attributes.position.needsUpdate = true; ng.attributes.aE.needsUpdate = true;
      }; musica();
    }
    return { root, mesh, fixed, update: (dt) => { for (const [m, w] of giran) m.rotation.y += w * dt; if (musica) musica(); } };
  },
};

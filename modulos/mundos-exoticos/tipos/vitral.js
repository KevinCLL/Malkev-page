// Mundo vitral · juego y arte
// Un globo hueco de vidrio emplomado. El sol lo atraviesa: la cara que le da la espalda es la que se enciende, como una
// vidriera vista desde dentro al atardecer, y proyecta abanicos de color en el espacio. El plomo tiene relieve y cada
// pieza una inclinación propia, así que los reflejos saltan de una a otra al girar.
// Cuatro talleres: catedral (rosetones y ojivas), modernista (tallos y flores curvas), lámpara (flores y libélulas) y
// vidrio de mar (piezas mates y redondas entre arena).

const VARS = [
  {
    id: 'catedral', v: 0, nombre: 'Catedral', peso: 30, taller: 'maestros de rosetón',
    pals: [ // cinco vidrios + plomo + remate
      { c: [0x1c3fd0, 0xd8202c, 0xf2b01c, 0x1c9a5a, 0x7a2fd0], p: 0x17151c, r: 0xc89a48 },
      { c: [0x5a20c8, 0xe02a86, 0x2f7ce8, 0xf6c23a, 0xb03cf0], p: 0x1a1522, r: 0xd0a860 },
      { c: [0x0f6a8c, 0x20b8a8, 0xf08a28, 0xc82a3c, 0x2f50c8], p: 0x14171a, r: 0xb8a070 },
    ],
  },
  {
    id: 'modernista', v: 1, nombre: 'Modernista', peso: 25, taller: 'curvas de látigo y mucha savia',
    pals: [
      { c: [0x2f8a5c, 0xa8c84a, 0xf0c878, 0xe07a4a, 0x7ac8c0], p: 0x1c1a14, r: 0xc0a050 },
      { c: [0x6a4ac0, 0xc88ae0, 0xf0b0c0, 0x5ab0c8, 0xf4d890], p: 0x1c1624, r: 0xc8a0d0 },
      { c: [0x1f6a90, 0x58b8c8, 0xe8d8a0, 0xd86a80, 0x3f9a70], p: 0x14191e, r: 0xb0a878 },
    ],
  },
  {
    id: 'lampara', v: 2, nombre: 'Lámpara de flores', peso: 25, taller: 'mil trocitos y una bombilla',
    pals: [
      { c: [0xe8486a, 0xf6a03a, 0x2f8a54, 0x3f5ad0, 0xf6dc7a], p: 0x1e1812, r: 0xb8863c },
      { c: [0xb85af0, 0xf07ac0, 0x3a9a80, 0x5a3ab8, 0xf8d0e0], p: 0x1c1420, r: 0xc09058 },
      { c: [0xf0c030, 0xf0703a, 0x6aa83a, 0x2f90b0, 0xfff0b8], p: 0x1a1810, r: 0xa88040 },
    ],
  },
  {
    id: 'mar', v: 3, nombre: 'Vidrio de mar', peso: 20, taller: 'cien años de olas',
    pals: [
      { c: [0x5fc8b0, 0x8fe0d0, 0x3f8fc0, 0xf0ead8, 0xd89a50], p: 0xcdbb98, r: 0x9a8a6a },
      { c: [0xb8a0f0, 0x8fd0e8, 0xf0c0dc, 0x6a8ad8, 0xf4f0ff], p: 0xb0a4c0, r: 0x8a80a0 },
    ],
  },
];

const FRAG = /* glsl */`
uniform vec3 uC[5];uniform vec3 uPlomo;uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uCivColor;uniform vec3 uOff;uniform float uTime;uniform float uCiv;uniform float uS;uniform float uR;uniform float uPt;uniform float uFr;uniform float uAn;uniform float uEscala;
#if VAR==1
uniform vec4 uFlor[NF];
#endif
varying vec3 vObj;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
#RUIDO
#UTIL
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float cu(float x){return x*x;}
// los dos puntos más cercanos: con ellos la distancia al plomo es exacta y las piezas salen rectas
void piezas(vec3 p,out vec3 r1,out vec3 r2,out float id){
  vec3 b=floor(p),f=fract(p);float d1=9.0,d2=9.0;r1=vec3(0.0);r2=vec3(1.0);id=0.0;
  for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec3 g=vec3(float(i),float(j),float(k));vec3 r=g+hash33(b+g)*0.84+0.08-f;float d=dot(r,r);
    if(d<d1){d2=d1;r2=r1;d1=d;r1=r;id=hash13(b+g+3.7);}else if(d<d2){d2=d;r2=r;}
  }
}
float canto(vec3 a,vec3 b){vec3 k=b-a;return dot(0.5*(a+b),k)/max(length(k),1e-4);}
// sale: d = distancia al plomo más cercano (radianes) · id = pieza · t = lugar en la paleta 0..1
#if VAR==0
void dibujo(vec3 n,float fp,out float d,out float id,out float t){
  float fi=asin(clamp(n.y,-1.0,1.0));float th=atan(n.z,n.x+1e-7);float af=abs(fi);d=1.0;id=0.0;t=0.0;
  if(af<0.64){ // ojivas
    float s=(th/6.2831853+0.5)*uS;float k=floor(s);float se=6.2831853/uS;float x=(fract(s)-0.5)*se*cos(fi);float y=fi;float w=se*0.355;
    float da=y>0.18?length(vec2(abs(x)+w,(y-0.18)*1.04))-2.0*w:abs(x)-w;da=max(da,-0.56-y);
    if(da<0.0){
      d=min(-da,abs(da+0.030));
      if(da>-0.030){float q=y*15.0;d=min(d,(0.5-abs(fract(q)-0.5))/15.0);id=h2(vec2(k,floor(q)+(x>0.0?40.0:0.0)));t=0.42+0.12*step(0.5,id);}
      else{
        float my=-0.10;vec2 c=vec2(x,y-my);float r=length(c);float Ro=w*0.78;float a=atan(c.y,c.x+1e-7);
        if(r<Ro){
          float rr=Ro*(0.60+0.26*cos(a*uPt+mod(k,2.0)*3.14159));float q=a*uPt/6.2831853;d=min(d,min(abs(r-rr)*0.85,Ro-r));
          if(r<rr){float nu=Ro*0.24;d=min(d,abs(r-nu));if(r>nu)d=min(d,abs(sin((fract(q)-0.5)*6.2831853/uPt))*r);id=r<nu?0.91:h2(vec2(floor(q),k));t=r<nu?0.5:0.22;}
          else{float q2=q+0.5;d=min(d,abs(sin((fract(q2)-0.5)*6.2831853/uPt))*r);id=h2(vec2(floor(q2)+20.0,k));t=0.02;}
        }else{
          vec2 q=vec2(x*1.55+y,x*1.55-y)/0.105;vec2 f=0.5-abs(fract(q)-0.5);d=min(d,min(min(f.x,f.y)*0.068,r-Ro));id=h2(floor(q)+k*7.0);
          t=0.05+0.62*smoothstep(-0.55,0.5,y)+0.22*step(0.78,id);
        }
      }
    }else{ // enjutas con su círculo
      float x2=(fract(s+0.5)-0.5)*se*cos(fi);float r=length(vec2(x2,y-0.50));float Rc=w*0.36;d=min(da,abs(r-Rc));id=h2(vec2(floor(s+0.5),r<Rc?3.0:9.0));t=r<Rc?0.56:0.86;
      d=min(d,min(abs(y+0.585),0.64-y));if(r>Rc){float q=y*9.0;d=min(d,(0.5-abs(fract(q)-0.5))/9.0+0.004);id=h2(vec2(floor(q),floor(s+0.5)));}
    }
  }else if(af<0.86){ // friso de cuatrifolios
    float m=uS*1.0;float s=(th/6.2831853+0.5)*m;float x=(fract(s)-0.5)*6.2831853/m*cos(fi);float y=af-0.75;float r=length(vec2(x,y));float a=atan(y,x+1e-7);float rr=0.088*(0.74+0.26*abs(cos(a*2.0)));
    d=min(min(af-0.64,0.86-af),abs(r-rr)*0.9);id=h2(vec2(floor(s),sign(fi)));if(r<rr){float q=0.030;d=min(d,abs(r-q));t=r<q?0.5:0.28;if(r<q)id=0.93;}else{t=0.80;float x2=(fract(s+0.5)-0.5)*6.2831853/m*cos(fi);d=min(d,abs(x2));id=h2(vec2(floor(s+0.5),sign(fi)+(y>0.0?5.0:9.0)));}
  }else{ // rosetón
    float ro=1.5707963-af;float q=(th/6.2831853+0.5)*uR;float se=6.2831853/uR*sin(ro);float x=(fract(q)-0.5)*se;float k=floor(q);d=0.7108-ro;
    if(ro<0.085){float a=(th/6.2831853+0.5)*uPt;d=min(d,0.085-ro);d=min(d,abs(ro-0.035));if(ro>0.035)d=min(d,abs(sin((fract(a)-0.5)*6.2831853/uPt))*ro);id=ro<0.035?0.95:h2(vec2(floor(a),2.0));t=ro<0.035?0.5:0.24;}
    else if(ro<0.50){float u=(ro-0.085)/0.415;float hw=se*0.43*pow(max(sin(3.14159*pow(max(u,0.0),0.72)),0.0),0.75);d=min(d,min(ro-0.085,0.50-ro));float e=abs(x)-hw;d=min(d,abs(e));if(e<0.0){d=min(d,abs(ro-0.30));id=h2(vec2(k,ro<0.30?1.0:2.0));t=ro<0.30?0.24:0.02+0.10*mod(k,2.0);}else{float q2=floor(q+0.5);id=h2(vec2(q2,7.0));t=0.60;}}
    else{float r=length(vec2(x,ro-0.605));float Rc=min(se*0.42,0.088);d=min(d,min(ro-0.50,abs(r-Rc)));if(r<Rc){float a=atan(ro-0.605,x+1e-7);float f=Rc*(0.52+0.22*cos(a*3.0-1.57));d=min(d,abs(r-f)*0.9);id=h2(vec2(k,r<f?1.0:2.0));t=r<f?0.46:0.84;}else{float x2=(fract(q+0.5)-0.5)*se;id=h2(vec2(floor(q+0.5),ro>0.605?4.0:5.0));t=0.04;d=min(d,abs(x2)+0.002);}}
  }
}
#elif VAR==1
float corte(float x,float fp){return (0.5-abs(fract(x)-0.5))/max(fwidth(x),1e-5)*fp;}
void dibujo(vec3 n,float fp,out float d,out float id,out float t){
  d=1.0;id=0.0;t=0.0;vec3 p=n*uFr+uOff;
  // tallos: curvas de nivel de un campo suave que rodean las flores
  float f=snoise(p*0.55)*1.15+0.42*snoise(p*1.15+4.0)+n.y*1.5;float g=snoise(p*0.62+11.0)*1.6+0.5*snoise(p*1.3+19.0);float cerca=9.0;vec4 F=vec4(0.0);
  for(int i=0;i<NF;i++){float a=acos(clamp(dot(n,uFlor[i].xyz),-1.0,1.0));float q=a/uFlor[i].w;f+=1.15*exp(-q*q*0.55);if(q<cerca){cerca=q;F=uFlor[i];}}
  float nf=f*3.3;float ng=g*2.6+floor(nf)*0.37;float d1=corte(nf,fp),d2=corte(ng,fp);
  vec3 e1=normalize(cross(vec3(0.13,1.0,0.2),F.xyz));vec3 e2=cross(F.xyz,e1);float a=atan(dot(n,e2),dot(n,e1)+1e-7);float r=cerca;float P=5.0+floor(3.0*fract(F.w*53.0));
  float gi=a+0.85*r+F.w*40.0;float q=gi*P/6.2831853;float rr=0.72+0.24*abs(cos(gi*P*0.5));
  if(r<rr){float nu=0.20;float e=min(abs(rr-r)*0.85,abs(r-nu));if(r>nu){e=min(e,abs(sin((fract(q)-0.5)*6.2831853/P))*r);float v=abs(sin((fract(q+0.5)-0.5)*6.2831853/P))*r;e=min(e,max(v+0.006,(0.30-r)*2.0));}d=e*F.w;id=h2(vec2(floor(q)+step(0.5,fract(q))*17.0,F.w*91.0));t=r<nu?0.5:0.52+0.26*smoothstep(0.2,0.9,r);if(r<nu)id=0.94;}
  else{d=min(min(d1,d2),(r-rr)*F.w*0.85);id=h2(vec2(floor(nf),floor(ng)));float c=fract(floor(nf)*0.5);t=c>0.25?0.08+0.16*id:0.86+0.12*id;}
}
#elif VAR==2
void dibujo(vec3 n,float fp,out float d,out float id,out float t){
  float fi=asin(clamp(n.y,-1.0,1.0));float th=atan(n.z,n.x+1e-7);d=1.0;id=0.0;t=0.0;
  if(abs(fi+0.62)<0.165){ // cenefa de libélulas
    float m=uS;float s=(th/6.2831853+0.5)*m;float x=(fract(s)-0.5)*6.2831853/m*cos(fi);float y=fi+0.62;float k=floor(s);d=0.165-abs(y);
    float al=9.0;float ax=abs(x);for(int i=0;i<2;i++){float g=i==0?0.30:-0.34;vec2 q=vec2(ax*cos(g)+(y-0.020)*sin(g),-ax*sin(g)+(y-0.020)*cos(g));al=min(al,(length(vec2((q.x-0.082)/0.074,q.y/0.026))-1.0)*0.026);}
    float cu1=max(ax-0.011*(1.0+0.7*step(0.04,y)),max(y-0.085,-0.125-y));float cab=length(vec2(x,y-0.088))-0.021;float cue=min(cu1,cab);
    if(cue<0.0){float q=y*36.0;d=min(d,min(-cue+0.004,(0.5-abs(fract(q)-0.5))/36.0+0.003));id=cab<0.0?0.93:0.55;t=cab<0.0?0.12:0.66;}
    else if(al<0.0){d=min(d,min(-al,cue));float q=ax*42.0;d=min(d,(0.5-abs(fract(q)-0.5))/42.0+0.0045);id=h2(vec2(floor(q),k));t=0.94;}
    else{vec3 r1,r2;float i2;piezas(n*13.0+uOff,r1,r2,i2);d=min(d,min(min(al,cue),canto(r1,r2)/13.0));id=i2;t=0.56+0.10*i2;}
    return;
  }
  vec3 r1,r2;float i1;vec3 p=n*uFr*1.12+uOff;piezas(p,r1,r2,i1);
  vec3 e1=normalize(cross(vec3(0.21,1.0,0.13),n));vec3 e2=cross(n,e1);vec2 c=-vec2(dot(r1,e1),dot(r1,e2));float r=length(c);float a=atan(c.y,c.x+1e-7);float P=5.0+floor(fract(i1*7.0)*2.0);float gi=a+i1*30.0;
  float R=0.40*(0.8+0.4*fract(i1*13.0));float rr=R*(0.66+0.34*pow(abs(cos(gi*P*0.5)),0.7));float q=gi*P/6.2831853;float hay=step(0.22,i1)*step(-0.40,fi)*step(length(r1),0.62);
  if(hay>0.5&&r<rr){float nu=R*0.24;float e=min(abs(rr-r)*0.8,abs(r-nu));if(r>nu)e=min(e,abs(sin((fract(q)-0.5)*6.2831853/P))*r);d=e/(uFr*1.12);id=r<nu?0.92:h2(vec2(floor(q),i1*50.0));t=r<nu?0.96:(i1>0.62?0.02:0.24)+0.08*id;}
  else{vec3 s1,s2;float i2;piezas(n*uFr*3.5+uOff.zxy,s1,s2,i2);d=canto(s1,s2)/(uFr*3.5);if(hay>0.5)d=min(d,(r-rr)*0.8/(uFr*1.12));id=i2;float al=smoothstep(-0.5,1.0,n.y+0.35*(i2-0.5));t=mix(0.44,0.66,al)+0.05*(fract(i2*9.0)-0.5);}
  if(fi<-0.79){d=min(d,abs(fi+0.79));}
}
#else
void dibujo(vec3 n,float fp,out float d,out float id,out float t){
  vec3 p=n*uFr*2.1+uOff;p+=0.10*vec3(snoise(p*1.7),snoise(p*1.7+5.0),snoise(p*1.7+9.0));vec3 r1,r2;piezas(p,r1,r2,id);
  float e=canto(r1,r2);float red=length(r1);d=(min(e,0.62-red*0.72)-0.055)/(uFr*2.1);t=fract(id*5.77)*0.98;
}
#endif
vec3 paleta(float t){t=clamp(t,0.0,0.999)*5.0;int i=int(floor(t));vec3 c=uC[0];if(i==1)c=uC[1];else if(i==2)c=uC[2];else if(i==3)c=uC[3];else if(i==4)c=uC[4];return c;}
void main(){
  vec3 n=normalize(vObj);vec3 N=normalize(vWorldN);vec3 V=normalize(cameraPosition-vWorldPos);vec3 L=normalize(uLightDir);float fp=length(fwidth(n))*0.71;
  float d,id,t;dibujo(n,fp,d,id,t);
  float an=uAn*(VAR==3?0.0:1.0);float ap=max(an,fp*0.62);float gros=min(1.0,1.15*an/ap+(VAR==3?1.0:0.0));float vid=smoothstep(ap-fp*0.6,ap+fp*0.9,d);
  #if VAR==3
  vid=smoothstep(0.0,max(0.010,fp),d);gros=1.0;
  #endif
  // vidrio: vetas, burbujas y un tono propio en cada pieza
  vec3 pz=vec3(id*37.0,id*91.0,id*17.0);float ve=snoise(n*vec3(9.0,4.0,9.0)+pz);
  float ve2=0.0;
  #if DETALLE
  ve2=snoise(n*24.0+pz.yzx)*mxDetalle(n,16.0);
  #endif
  vec3 c=paleta(t);c=mix(c,c*c*1.15,smoothstep(0.1,0.9,ve*0.5+0.5)*0.55);c*=0.62+0.62*fract(id*11.3)+0.14*ve+0.10*ve2;c=mix(c,vec3(dot(c,vec3(0.33)))*1.35,VAR==3?0.22:0.0);
  // relieve: cañuela de plomo redondeada y vidrio con ondas
  float mu=max(dot(N,V),0.0);float alt=(1.0-smoothstep(0.0,ap*1.9,d))*ap*0.45;
  #if VAR==3
  alt=smoothstep(-0.015,0.085,d)*0.030;
  #endif
  vec3 Nr=mxRelieve(N,vWorldPos,(alt+0.0016*ve+0.0006*ve2)*uEscala,smoothstep(0.04,0.42,mu));
  vec3 Nv=normalize(Nr+(hash33(pz)-0.5)*(VAR==3?0.05:0.13));vec3 H=normalize(L+V);
  float dl=dot(N,L);float dia=smoothstep(-0.06,0.12,dl);float dif=max(dot(Nv,L),0.0)*dia;
  // luz que cruza el globo y sale por la cara de enfrente
  float cruz=smoothstep(0.12,-0.95,dl);float mira=pow(clamp(dot(-V,L),0.0,1.0),5.0)*smoothstep(0.25,-0.2,dl);
  float foco=0.72+0.28*snoise(n*1.6+uOff.yzx+vec3(0.0,uTime*0.02,0.0));
  vec3 tr=c*uLightColor*(cruz*(0.62+0.85*cruz)*foco+mira*0.9);
  float fr=pow(clamp(1.0-mu,0.0,1.0),4.0);
  vec3 r=c*(dif*0.46*uLightColor+0.045)+tr*(VAR==3?0.70:1.18);
  // interior habitado: lámparas detrás de los cristales
  if(uCiv>1.5){float z=smoothstep(0.62-0.09*uCiv,0.92-0.07*uCiv,snoise(n*2.4+uOff*1.3)*0.5+0.5);float vela=0.88+0.12*sin(uTime*0.8+id*40.0);r+=c*mix(uCivColor,vec3(1.0),0.25)*z*vela*(0.25+1.1*(1.0-dia))*0.95;}
  else if(uCiv>0.5)r+=c*uCivColor*0.35*step(0.93,id)*(1.0-dia);
  // reflejos: el sol salta de pieza en pieza y un cielo tenue resbala por el vidrio
  float br=VAR==3?26.0:190.0;float sp=pow(max(dot(Nv,H),0.0),br)*dia;vec3 Ro=reflect(-V,Nv);float cie=smoothstep(0.2,1.0,Ro.y)*0.05+0.05*smoothstep(0.55,0.95,sin(Ro.x*5.0+Ro.y*3.0));
  r+=uLightColor*(sp*(VAR==3?0.16:1.5)+(fr*0.30+cie)*mix(0.25,1.0,dia)*(VAR==3?0.4:1.0));
  // plomo (o arena mojada, si es vidrio de mar)
  float sl=pow(max(dot(Nr,H),0.0),VAR==3?8.0:26.0)*dia;vec3 pl=uPlomo*(max(dot(Nr,L),0.0)*dia*(VAR==3?0.70:1.1)+0.05)*uLightColor+uLightColor*sl*(VAR==3?0.03:0.22);
  #if VAR==3
  float gr=snoise(n*70.0)*mxDetalle(n,45.0);pl*=0.88+0.22*gr;pl+=c*0.30*exp(d*40.0)*(cruz+0.12);
  #else
  pl+=c*0.05*cruz;
  #endif
  r=mix(r,pl,(1.0-vid)*gros);
  gl_FragColor=vec4(r,1.0);
  #include <colorspace_fragment>
}`;

// Abanicos de color que salen por la cara nocturna
const HALO_VERT = /* glsl */`
varying vec3 vVista;varying vec4 vCen;
void main(){vec4 c=modelViewMatrix*vec4(0.0,0.0,0.0,1.0);float R=length(modelMatrix[0].xyz);vCen=vec4(c.xyz,R);c.xy+=position.xy*2.3*R;vVista=c.xyz;gl_Position=projectionMatrix*c;}`;
const HALO_FRAG = /* glsl */`
uniform vec3 uC[5];uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uOff;uniform float uTime;varying vec3 vVista;varying vec4 vCen;
#RUIDO
void main(){
  vec3 rd=normalize(vVista);vec3 ce=rd*dot(vCen.xyz,rd)-vCen.xyz;float b=length(ce)/vCen.w;if(b>2.25)discard;vec3 d=ce/(b*vCen.w+1e-5);vec3 L=normalize((viewMatrix*vec4(uLightDir,0.0)).xyz);
  float op=dot(d,-L);float at=pow(clamp(dot(rd,L),0.0,1.0),3.0);float k=smoothstep(0.0,0.9,op)+at*1.2;if(k<0.002)discard;
  float an=atan(d.y,d.x+1e-7);vec2 u=vec2(cos(an),sin(an));float a=snoise(vec3(u*3.4,uOff.x+uTime*0.012));float r2=0.5+0.5*snoise(vec3(u*10.0,uOff.y-uTime*0.02));
  float t=clamp(a*0.5+0.5,0.0,0.999)*4.0;float f=fract(t);int i=int(floor(t));vec3 A=i==0?uC[0]:i==1?uC[1]:i==2?uC[2]:uC[3];vec3 B=i==0?uC[1]:i==1?uC[2]:i==2?uC[3]:uC[4];
  float h=max(b-1.0,0.0);float in1=(exp(-h*2.9)*0.23*(0.35+0.65*r2*r2)+exp(-h*9.0)*0.20)*smoothstep(1.25,0.6,h);
  gl_FragColor=vec4(mix(A,B,smoothstep(0.2,0.8,f))*uLightColor*in1*k,1.0);
  #include <colorspace_fragment>
}`;

const REMATE_FRAG = /* glsl */`
uniform vec3 uColor;uniform vec3 uLightDir;uniform vec3 uLightColor;varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
void main(){
  vec3 N=normalize(vWorldN),V=normalize(cameraPosition-vWorldPos),L=normalize(uLightDir),H=normalize(L+V);if(dot(N,V)<0.0)N=-N;float d=max(dot(N,L),0.0);vec3 R=reflect(-V,N);
  vec3 c=uColor*uLightColor*(d*0.55+pow(max(dot(N,H),0.0),30.0)*0.9)+uColor*(0.03+0.10*smoothstep(0.2,1.0,R.y)*smoothstep(-0.5,0.5,dot(N,L)));
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`;
const INST_VERT = /* glsl */`
varying vec3 vNormalV;varying vec3 vViewPos;varying vec3 vWorldPos;varying vec3 vWorldN;
void main(){
  #ifdef USE_INSTANCING
  mat4 M=modelMatrix*instanceMatrix;
  #else
  mat4 M=modelMatrix;
  #endif
  vWorldN=normalize(mat3(M)*(normal/vec3(dot(M[0].xyz,M[0].xyz),dot(M[1].xyz,M[1].xyz),dot(M[2].xyz,M[2].xyz))));vNormalV=vWorldN;vec4 w=M*vec4(position,1.0);vWorldPos=w.xyz;vec4 mv=viewMatrix*w;vViewPos=mv.xyz;gl_Position=projectionMatrix*mv;
}`;

export default {
  id: 'vitral',
  nombre: 'Mundo vitral',
  familia: 'ludico',
  zonas: ['interior', 'habitable'],
  peso: 7,
  descripcionCorta: 'Vidrio emplomado de polo a polo: la luz entra por un lado y sale de colores por el otro.',
  epitetos: ['Vitral', 'del Rosetón', 'de los Mil Cristales', 'Emplomado', 'de la Luz de Dentro', 'del Taller', 'de Domingo por la Tarde', 'el Traslúcido'],
  radioKm: [2200, 6800],
  lunas: [0, 4],
  lunaPesos: { cristal: 5, rocosa: 3, helada: 2 },
  civilizacion: [24, 20, 22, 18, 10, 6],

  spec(rng, base) {
    const V = rng.weighted(VARS.map(v => [v, v.peso])), pal = rng.pick(V.pals), c = pal.c;
    const S = V.v === 2 ? rng.int(9, 13) : rng.int(10, 18), piezas = rng.int(14, 960) * 1000, mar = V.v === 3;
    const flores = [];
    for (let i = 0; i < 9; i++) { // separadas entre sí
      let m = -1, b = [0, 1, 0]; for (let k = 0; k < 8; k++) { const d = rng.dir(), s = flores.length ? Math.min(...flores.map(f => 1 - (f[0] * d[0] + f[1] * d[1] + f[2] * d[2]))) : 2; if (s > m) { m = s; b = d; } }
      flores.push([...b, rng.range(0.26, 0.48)]);
    }
    return {
      meta: {
        temperatura: Math.round(rng.range(-10, 60)), gravedad: +rng.range(0.25, 0.9).toFixed(2), duracionDia: +rng.range(20, 60).toFixed(1), habitabilidad: rng.int(10, 48),
        radioKm: Math.round(rng.range(2200, 6800)),
        atmosfera: mar ? 'salada, con brillo de orilla' : 'tenue y teñida según la ventana por la que mires',
        descripcion: [
          'Es hueco, y por eso la noche es lo mejor: el sol entra por detrás y sale de colores.',
          'En {lugar} el suelo cambia de color cada hora y la gente queda «en el azul» o «cuando pase el rojo».',
          'Está hecho de piezas pequeñas unidas con plomo y con mucha confianza.',
          'Las tormentas suenan a campanillas. Las grandes, a cubertería buena.',
          'Los planetas vecinos usan su sombra de colores para decorar los domingos.',
          'Nadie sabe quién sopló el vidrio, pero se dejó una burbuja con aire antiguo en {lugar}.',
          'Visto a contraluz se entiende el dibujo entero. Visto de cerca, solo el trocito que te ha tocado.',
        ],
        lugares: ['el Rosetón del Norte', 'la Nave Central', 'el Ventanal de los Azules', 'la Cañuela Larga', 'el Cristal que Falta', 'el Paseo de la Luz Roja', 'la Burbuja Antigua'],
        leyendas: [
          'En {lugar} falta una pieza. Quien la encuentre puede elegir el color.',
          'Dicen que el planeta se fundió con la arena de un reloj que alguien dejó de mirar.',
          'Al atardecer, en {lugar}, tu sombra sale de seis colores y cada una se va por su lado.',
          'Hay una vidriera que muestra la nave que la está mirando. La nuestra sale con las luces del puente encendidas.',
          'Los gatos duermen siempre en la mancha amarilla. Los mapas de la zona se corrigen siguiendo a los gatos.',
        ],
        civFrases: [
          'Viven por dentro: cada familia enciende su lámpara y el planeta entero hace de farol.',
          'Su oficio más respetado es limpiacristales; el segundo, contar historias a la luz de la ventana.',
          'Se escriben cartas con linternas, de un cristal a otro, a través del planeta.',
          'Las bibliotecas tienen cristales blancos. Es el único sitio donde los colores no opinan.',
          'Cuando nace alguien, cambian una pieza por otra de su color favorito, y luego se la guardan hasta que sepa cuál es.',
        ],
        extras: { Variante: V.nombre, Taller: V.taller, 'Piezas de vidrio': piezas.toLocaleString('es-ES'), 'Mejor hora para verlo': rng.pick(['el atardecer', 'a contraluz', 'los domingos por la tarde', 'justo antes de cenar']) },
        superficie: {
          caminable: true, plataforma: null, suelo: 'vidrio', paleta: [c[0], c[1], c[2], c[3], c[4]], rugosidad: mar ? 0.5 : 0.12, relieve: mar ? 0.35 : 0.2,
          biomas: mar ? ['playa de vidrio', 'llanura de cantos'] : ['llanura emplomada', 'patio de los rosetones', 'galería de luz'], liquido: null,
          cielo: { dia: base.hsl(0.62, 0.4, 0.4), horizonte: c[2], noche: 0x120c22, estrellasDeDia: true }, niebla: { color: c[4], densidad: 0.14 }, luzAmbiente: c[0],
          emisivo: { color: c[2], intensidad: 0.75 }, flora: mar ? [] : ['flores de vidrio', 'arboles emplomados'], rocas: mar ? ['cantos de vidrio pulido', 'arcos de botella'] : ['columnas de plomo', 'arcos ojivales', 'prismas de color'],
          particulas: ['destellos de color'], clima: ['luz que cambia de color'], sonido: ['campanillas de vidrio', 'eco de catedral'], fauna: ['polillas de cristal'], vida: 0.15,
        },
      },
      visual: {
        k: V.v, c, plomo: pal.p, remate: pal.r, s: S, r: V.v === 0 ? rng.pick([12, 16, 20]) : 12, pt: rng.pick([5, 6, 7, 8]), fr: V.v === 1 ? rng.range(1.7, 2.6) : V.v === 2 ? rng.range(2.0, 2.7) : rng.range(2.3, 3.3), an: rng.range(0.0075, 0.0115), flores, off: [rng.range(-30, 30), rng.range(-30, 30), rng.range(-30, 30)],
        atmo: { color: base.hsl(rng.range(0.55, 0.8), 0.5, 0.6), strength: 0.16, shell: 1.09 }, extent: V.v === 0 || V.v === 2 ? 1.14 : 1.06, radioGravedad: 1.06, rings: mar ? 0.3 : 0.12, ringHue: rng(), spin: rng.range(0.035, 0.07), civColor: rng.pick([0xffd9a0, 0xffc890, 0xffe8c0]), sombras: false,
      },
    };
  },

  build(v, ctx) {
    const { THREE, track, detail } = ctx, C = (h) => new THREE.Color(h);
    const N = { alta: 0, media: 1, baja: 2 }[detail.nivel], root = new THREE.Group();
    const inc = (s) => s.replace('#RUIDO', ctx.NOISE_GLSL).replace('#UTIL', ctx.UTIL_GLSL);
    const com = { uC: { value: v.c.map(C) }, uOff: { value: new THREE.Vector3(...v.off) }, uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor };
    const u = { ...com, uPlomo: { value: C(v.plomo) }, uCivColor: { value: C(v.civColor) }, uCiv: { value: v.civ }, uS: { value: v.s }, uR: { value: v.r }, uPt: { value: v.pt }, uFr: { value: v.fr }, uAn: { value: v.an }, uEscala: { value: ctx.radius } };
    if (v.k === 1) u.uFlor = { value: v.flores.map(f => new THREE.Vector4(...f)) };
    const mat = track(new THREE.ShaderMaterial({ vertexShader: ctx.SPHERE_VERT, fragmentShader: inc(FRAG), defines: { VAR: v.k, NF: v.flores.length, DETALLE: N < 2 ? 1 : 0 }, uniforms: u }));
    const mesh = new THREE.Mesh(track(new THREE.SphereGeometry(1, detail.seg, detail.seg / 2)), mat); root.add(mesh);

    const hg = track(new THREE.PlaneGeometry(2, 2)); hg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2.4);
    const halo = new THREE.Mesh(hg, track(new THREE.ShaderMaterial({ vertexShader: HALO_VERT, fragmentShader: inc(HALO_FRAG), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: com })));
    halo.name = 'abanicos'; halo.renderOrder = 1;

    // remates de metal: pináculos y aguja en la catedral, tapa y flecos en la lámpara
    const mr = track(new THREE.ShaderMaterial({ vertexShader: INST_VERT, fragmentShader: REMATE_FRAG, side: THREE.DoubleSide, uniforms: { uColor: { value: C(v.remate) }, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor } }));
    const torno = (pts, y, s, seg) => { const m = new THREE.Mesh(track(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg)), mr); m.position.y = y; m.scale.setScalar(s); root.add(m); return m; };
    const lados = [28, 18, 10][N];
    if (v.k === 0 || v.k === 2) {
      const perfil = [[0.0, 0.0], [0.075, 0.0], [0.08, 0.012], [0.045, 0.03], [0.03, 0.045], [0.042, 0.06], [0.03, 0.078], [0.012, 0.09], [0.008, v.k === 0 ? 0.2 : 0.12], [0.02, v.k === 0 ? 0.212 : 0.135], [0.0, v.k === 0 ? 0.25 : 0.155]];
      torno(perfil, 0.994, 1, lados); const b = torno(perfil, -0.994, v.k === 0 ? 1 : 0.7, lados); b.rotation.x = Math.PI;
      const n = v.k === 0 ? v.s * 2 : Math.round([90, 60, 36][N]), g = track(v.k === 0 ? new THREE.ConeGeometry(0.0125, 0.105, 6, 1) : new THREE.SphereGeometry(0.0105, 6, 4));
      const im = track(new THREE.InstancedMesh(g, mr, n)), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3(), E = new THREE.Vector3(1, 1, 1);
      for (let i = 0; i < n; i++) {
        const la = v.k === 0 ? (i % 2 ? -0.645 : 0.645) : -0.79, lo = v.k === 0 ? (Math.floor(i / 2) / v.s) * Math.PI * 2 - Math.PI : i / n * Math.PI * 2;
        p.set(Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)); Q.setFromUnitVectors(Y, p); M.compose(p.multiplyScalar(v.k === 0 ? 1.045 : 1.006), Q, E); im.setMatrixAt(i, M);
      }
      im.name = 'remates'; root.add(im);
      const aro = (la) => { const t = new THREE.Mesh(track(new THREE.TorusGeometry(Math.cos(la) * 1.002, 0.0075, 6, [160, 96, 48][N])), mr); t.rotation.x = Math.PI / 2; t.position.y = Math.sin(la) * 1.002; root.add(t); };
      if (v.k === 0) { aro(0.645); aro(-0.645); } else aro(-0.79);
    }
    return { root, mesh, fixed: halo };
  },
};

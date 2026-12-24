// Mundo resonante · extremo
// Un planeta que suena. Ondas estacionarias sobre la esfera dibujan figuras de Chladni que pasan despacio de un modo a otro:
// la arena se junta donde nada tiembla, el agua enfoca cáusticas, los cristales se abomban y las cuerdas brillan. Alrededor
// vibran anillos como cuerdas de guitarra y cada tanto una onda sale al espacio. El campo y su gradiente son exactos: el
// relieve se calcula sin derivadas de pantalla.

const VARS = [
  { id: 'arena', k: 0, nombre: 'Arena cantora', peso: 25, pals: [
    { n: 'oro sobre violeta', a: 0xd89c48, b: 0xf6d898, c: 0x1e1436, l: 0xffc070 }, { n: 'sal sobre acero azul', a: 0xc8bcb0, b: 0xf8f0e4, c: 0x102234, l: 0x8ae0ff }, { n: 'coral sobre granate', a: 0xdc8468, b: 0xf8c4a4, c: 0x2c0e1e, l: 0xff8ab0 }] },
  { id: 'agua', k: 1, nombre: 'Agua cimática', peso: 21, pals: [
    { n: 'turquesa', a: 0x7ae8f0, b: 0x1c7ca8, c: 0x08243c, l: 0x9af4ff }, { n: 'lavanda', a: 0xc8b0ff, b: 0x5a48b8, c: 0x180e3c, l: 0xd0b0ff }, { n: 'jade', a: 0x9affc8, b: 0x1c8c70, c: 0x04281e, l: 0xa0ffd0 }] },
  { id: 'cristal', k: 2, nombre: 'Cristal afinado', peso: 18, pals: [
    { n: 'amatista y cielo', a: 0xc888ff, b: 0x60b8ff, c: 0x241046, l: 0xf0d0ff }, { n: 'rosa y miel', a: 0xff86b4, b: 0xffc078, c: 0x401024, l: 0xffe0d0 }, { n: 'menta y añil', a: 0x68ecc4, b: 0x7c7cff, c: 0x0c2040, l: 0xd0fff0 }] },
  { id: 'luz', k: 3, nombre: 'Cuerdas de luz', peso: 20, pals: [
    { n: 'violeta y cian', a: 0xa850ff, b: 0x38c8ff, c: 0x0c0818, l: 0xffe4ff }, { n: 'carmín y ámbar', a: 0xff4c84, b: 0xffa838, c: 0x14080c, l: 0xfff0d0 }, { n: 'verde y azul', a: 0x44f0a4, b: 0x4c84ff, c: 0x060e14, l: 0xe0fff8 }] },
  { id: 'vinilo', k: 4, nombre: 'Vinilo', peso: 16, pals: [
    { n: 'sello rojo', a: 0xd04854, b: 0xf0c470, c: 0x15111e, l: 0xffd0a0 }, { n: 'sello violeta', a: 0x7448d0, b: 0xe4d0ff, c: 0x120f1c, l: 0xd0a8ff }, { n: 'sello turquesa', a: 0x2a9c94, b: 0xf4e8c8, c: 0x0f151a, l: 0xa8fff0 }] },
];
const NOTAS = ['do', 're bemol', 're', 'mi bemol', 'mi', 'fa', 'fa sostenido', 'sol', 'la bemol', 'la', 'si bemol', 'si'];
const AU = 1.618034, EJES = {
  cubo: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], tetra: [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]], octa: [[1, 1, 0], [1, -1, 0], [1, 0, 1], [1, 0, -1], [0, 1, 1], [0, 1, -1]],
  icosa: [[0, 1, AU], [0, 1, -AU], [1, AU, 0], [1, -AU, 0], [AU, 0, 1], [-AU, 0, 1]], dode: [[1, 1, 1], [1, 1, -1], [1, -1, 1], [-1, 1, 1], [0, 1 / AU, AU], [0, 1 / AU, -AU], [1 / AU, AU, 0], [1 / AU, -AU, 0], [AU, 0, 1 / AU], [-AU, 0, 1 / AU]],
};
const NM = 12;

// Suma de ondas planas de simetría poliédrica: xyz = eje por número de onda, w = peso. Devuelve gradiente tangente y valor.
const CAMPO = /* glsl */`
uniform vec4 uMA[${NM}];uniform vec4 uMB[${NM}];uniform float uMez;uniform float uTime;uniform float uAmp;uniform float uW;uniform float uAncho;uniform float uAgita;
vec4 campo(vec3 n){vec4 g=vec4(0.0);
  if(uMez<0.999)for(int i=0;i<${NM};i++){vec4 m=uMA[i];if(m.w==0.0)break;float a=dot(m.xyz,n);g+=m.w*vec4(-sin(a)*m.xyz,cos(a));}
  if(uMez>0.001){vec4 h=vec4(0.0);for(int i=0;i<${NM};i++){vec4 m=uMB[i];if(m.w==0.0)break;float a=dot(m.xyz,n);h+=m.w*vec4(-sin(a)*m.xyz,cos(a));}g=mix(g,h,uMez);}
  g.xyz-=n*dot(g.xyz,n);return g;}
#ifdef CURVA
// curvatura de la onda en dos direcciones tangentes: con ella se sabe dónde junta la luz
vec3 curva(vec3 n,vec3 T,vec3 B){vec3 c=vec3(0.0);for(int i=0;i<${NM};i++){vec4 m=uMA[i];if(m.w==0.0)break;float a=(1.0-uMez)*m.w*cos(dot(m.xyz,n));float x=dot(m.xyz,T),y=dot(m.xyz,B);c+=a*vec3(x*x,y*y,x*y);}
  if(uMez>0.001)for(int i=0;i<${NM};i++){vec4 m=uMB[i];if(m.w==0.0)break;float a=uMez*m.w*cos(dot(m.xyz,n));float x=dot(m.xyz,T),y=dot(m.xyz,B);c+=a*vec3(x*x,y*y,x*y);}return c;}
#endif`;
const LUZ = /* glsl */`
uniform vec3 uLightColor;
vec3 entorno(vec3 r,vec3 L){float d=dot(r,L);float v=smoothstep(0.02,0.10,abs(fract(r.y*1.25+r.x*0.35+0.3)-0.5));vec3 c=mix(vec3(0.026,0.022,0.055),vec3(0.24,0.22,0.32),smoothstep(-0.6,1.0,d));
  c+=uLightColor*(0.55*smoothstep(0.20,0.62,d)*v+3.0*smoothstep(0.984,0.997,d))+vec3(0.09,0.075,0.17)*smoothstep(0.35,1.0,r.y);return c;}`;
const S_VERT = /* glsl */`
#CAMPO
uniform vec3 uLightDir;uniform float uDuna;varying vec3 vObj;varying vec3 vLo;varying vec3 vCo;
void main(){vec3 n=normalize(position);vec4 g=campo(n);float w=uAncho*(1.0+1.4*uAgita);float x=g.w*g.w/(dot(g.xyz,g.xyz)+5.0)/(w*w);vObj=n*(1.0+uAmp*g.w*cos(uTime*uW)+uDuna*exp(-x));
  mat4 inv=inverse(modelMatrix);vLo=(inv*vec4(uLightDir,0.0)).xyz;vCo=(inv*vec4(cameraPosition,1.0)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(vObj,1.0);}`;
const S_FRAG = /* glsl */`
uniform vec3 uA;uniform vec3 uB;uniform vec3 uC;uniform vec3 uLuz;uniform vec3 uCivColor;uniform float uCiv;uniform vec3 uOla;uniform float uSem;uniform vec2 uAguja;uniform float uCur;varying vec3 vObj;varying vec3 vLo;varying vec3 vCo;
#define CURVA
#CAMPO
#LUZ
#RUIDO
#UTIL
void main(){
  vec3 n=normalize(vObj),L=normalize(vLo),V=normalize(vCo-vObj);vec4 g=campo(n);float f=g.w;vec3 gt=g.xyz;float ga2=dot(gt,gt);float ga=sqrt(ga2);float dn=abs(f)/sqrt(ga2+5.0);float ra=dot(n,L);float dia=smoothstep(-0.10,0.24,ra);float lum=0.16+0.84*dia;float t=uTime;float b=cos(t*uW);
  float pix=length(fwidth(n));float pul=0.5+0.5*sin(t*1.2+dot(n,uOla)*9.0+f*2.0);pul*=pul;vec3 r=vec3(0.0),glow=vec3(0.0);float wh=max(0.0085,pix*0.8);float x0=dn/wh;float hilo=exp(-x0*x0)*min(1.0,0.0085/wh*1.3);
  #if VAR==0
    // arena: dunas finas donde nada tiembla, sobre una placa pulida
    float w=uAncho*(1.0+1.4*uAgita);float x=dn/w;float d=exp(-x*x);vec3 gh=-2.0*x/w*d*sign(f)*gt/max(ga,1e-3);float fi=mxDetalle(n,170.0);vec3 cel=floor(n*430.0);float gr=mix(0.5,hash13(cel),fi);float ri=snoise(n*30.0+uSem)*mxDetalle(n,30.0);
    float mo=smoothstep(0.92,1.45,abs(f))*(1.0-uAgita);float cub=smoothstep(0.20,0.46,d+(gr-0.5)*0.60+0.09*ri+0.22*uAgita*(gr-0.35)+mo*0.62);cub=max(cub,step(0.988-0.05*uAgita,gr)*fi*0.85);
    vec3 Ns=normalize(n-gh*0.0135+0.16*fi*(hash33(cel)-0.5)+0.05*ri*uOla);vec3 Np=normalize(n-gt*0.012*b);vec3 R=reflect(-V,Np);float F=pow(max(1.0-max(dot(Np,V),0.0),0.0),5.0);
    float an=0.5+0.5*sin(length(cross(n,uOla))*210.0);an=mix(0.5,an,mxDetalle(n,80.0));vec3 pl=uC*(uLightColor*max(dot(Np,L),0.0)*dia*0.75+0.05)+entorno(normalize(R+0.05*(an-0.5)*uOla),L)*(mix(uC*2.6+0.05,vec3(1.0),F))*0.62*lum;pl*=1.0-0.55*smoothstep(3.2,1.0,x)*(1.0-cub);
    vec3 ar=mix(uA*0.82,uB,smoothstep(0.25,0.95,d)+0.35*(gr-0.5));float nd=max(dot(Ns,L),0.0);vec3 sa=ar*(uLightColor*(nd*0.80+0.06)*dia+0.030);sa+=uLightColor*step(0.965,gr)*fi*pow(max(dot(reflect(-V,Ns),L),0.0),6.0)*0.9*dia;
    r=mix(pl,sa,clamp(cub,0.0,1.0));glow+=uLuz*(hilo*(0.30+1.25*pul)+d*0.05*(0.4+pul))*(1.0-dia);
  #elif VAR==1
    // agua: la onda sube y baja, y enfoca la luz en el fondo
    float o=cos(t*uW);vec3 T=normalize(cross(vec3(0.0,1.0,0.0),n)+vec3(1e-4,0.0,0.0)),B=cross(n,T);vec3 mi=vec3(snoise(n*15.0+vec3(t*0.5,0.0,uSem)),snoise(n*15.0+vec3(3.7,t*0.45,uSem)),snoise(n*15.0+vec3(uSem,8.1,t*0.4)))*mxDetalle(n,15.0);
    vec3 N=normalize(n-gt*0.024*o+0.030*mi);vec3 pf=normalize(n-(N-n)*0.45-V*0.045);vec3 q=curva(pf,T,B);vec2 pr=uCur*vec2(2.3+1.0*o,-1.5+0.9*cos(t*uW*0.618+2.0));vec2 ca2;
    for(int i=0;i<2;i++){float d=i==0?pr.x:pr.y;float J=(1.0-d*q.x)*(1.0-d*q.y)-d*d*q.z*q.z;ca2[i]=0.20/(abs(J)+0.13);}float ca=ca2.x*ca2.x*0.80+ca2.y*ca2.y*0.45;float ho=smoothstep(-1.2,1.2,f*o);
    vec3 fo=mix(uC*1.15,uB,0.06+0.60*ho);fo=mix(fo,uB*1.1,0.22*smoothstep(0.30,0.0,dn));float F=0.03+0.97*pow(max(1.0-max(dot(N,V),0.0),0.0),5.0);vec3 R=reflect(-V,N);r=fo*(uLightColor*(max(dot(N,L),0.0)*0.80+0.06)*dia+0.035)+mix(uA,vec3(1.0),0.22)*uLightColor*min(ca,1.9)*0.46*dia*clamp(ra+0.15,0.0,1.0);
    float sss=pow(clamp(dot(N,L)*0.5+0.5,0.0,1.0),3.0)*smoothstep(0.5,1.3,f*o);r+=uA*uLightColor*sss*0.22*dia;r=mix(r,entorno(R,L)*lum,F*0.85);r+=uLightColor*pow(max(dot(R,L),0.0),260.0)*2.6*dia;
    glow+=uLuz*(hilo*(0.16+0.70*pul)+min(ca,1.6)*0.20)*(1.0-dia)*(1.0-F*0.6);
  #elif VAR==2
    // cristal: cada vientre de la onda es una lente tallada; los nudos son la junta
    float af=abs(f);float s=f>0.0?1.0:0.0;vec3 cen=floor(gt*0.0);float al=sqrt(af+0.02);vec3 N=normalize(n-gt*sign(f)*0.050/(al+0.22)*(1.0+0.35*b));vec3 R=reflect(-V,N),Q=refract(-V,N,0.70);float mu=max(dot(N,V),0.0);float F=0.05+0.95*pow(max(1.0-mu,0.0),5.0);
    vec3 c=mix(uB,uA,s);c=mix(c,c*c*0.7,smoothstep(0.9,0.1,af));vec3 q=n+Q*0.42;vec4 h=campo(normalize(q));float ju2=exp(-pow(abs(abs(h.w)/sqrt(dot(h.xyz,h.xyz)+5.0)/0.030),2.0));float cap=0.5+0.5*sin(h.w*7.0+dot(q,uOla)*5.0);vec3 v=voronoi(q*7.0+uSem);float cr=smoothstep(0.05,0.0,v.y-v.x)*0.55+step(0.90,v.z)*smoothstep(0.28,0.0,v.x)*0.8;
    vec3 tr=c*(0.10+0.55*cap*cap)*(uLightColor*(0.25+0.75*max(dot(-Q,-L)*0.5+0.5,0.0))*(0.18+0.82*dia)+0.03)+uC*0.35*lum;tr+=c*uLightColor*cr*0.45*lum;tr=mix(tr,tr*0.35+uLuz*0.05,ju2*0.55);
    float ir=mu*3.4+af*1.1;vec3 iri=0.5+0.5*cos(6.2831853*(ir+vec3(0.0,0.33,0.67)));r=tr*0.88;r=mix(r,entorno(R,L)*1.2*lum,F*0.8)+entorno(R,L)*0.16*lum*mix(vec3(1.0),iri,0.55);r+=uLightColor*pow(max(dot(R,L),0.0),160.0)*2.2*dia;
    float ju=smoothstep(0.020,0.010,dn);r=mix(r,mix(uC,uLuz,0.25)*(entorno(reflect(-V,n),L)*0.9*lum+0.03),ju*0.9);glow+=mix(c,uLuz,0.35)*(hilo*(0.45+1.4*pul)*mix(1.0,0.30,dia))+c*cap*cap*0.12*(1.0-dia)+uLuz*ju2*0.10*(1.0-dia);
  #elif VAR==3
    // cuerdas de luz: curvas de nivel de la onda, cada una con su color y su pulso
    vec3 N=normalize(n-gt*0.020*b);vec3 R=reflect(-V,N);float F=0.04+0.96*pow(max(1.0-max(dot(N,V),0.0),0.0),5.0);r=uC*(uLightColor*max(dot(N,L),0.0)*dia*0.9+0.10)+entorno(R,L)*(0.16+0.6*F)*lum;
    float lv=f*4.0+0.35*sin(t*0.4+dot(n,uOla)*3.0);float il=floor(lv+0.5);float dl=abs(lv-il)/(4.0*sqrt(ga2+3.0));float wl=max(0.0058,pix*0.75);float y=dl/wl;float li=exp(-y*y)*min(1.0,0.0058/wl*1.4);float ha=exp(-dl/0.016)*0.13;float ph=t*(0.9+0.16*il)+dot(n,uOla)*(7.0+il)+il*2.4;float pp=0.5+0.5*sin(ph);pp*=pp*pp;
    vec3 co=mix(uA,uB,0.5+0.5*sin(il*1.25+0.6));co=mix(co,uLuz,il==0.0?0.75:0.10);float ap=(li*(0.34+1.55*pp)+ha*(0.4+pp))*smoothstep(3.4,0.6,abs(il))*(il==0.0?1.35:1.0);glow+=co*ap*mix(1.0,0.62,dia);glow+=mix(uB,uA,smoothstep(-1.0,1.0,f))*0.030;
  #else
    // vinilo: surcos, bandas entre canciones, etiqueta en cada polo y el reflejo en abanico de los discos
    float th=acos(clamp(n.y,-1.0,1.0));float s=min(th,3.14159265-th);float cara=step(1.5707963,th);vec3 T=normalize(cross(vec3(0.0,1.0,0.0),n)+vec3(1e-4,0.0,0.0));vec3 B=cross(n,T);float az=atan(n.z,n.x);
    float x=(s-0.47)/1.10;float pi2=x*6.0;float fp=fract(pi2);float hue=max(smoothstep(0.040,0.020,min(fp,1.0-fp)),smoothstep(0.012,-0.004,x));float fr=210.0;float de=mxDetalle(n,fr*0.20);float su=0.5+0.5*cos(s*fr*2.0+f*2.2);su=mix(0.55,su,de);
    vec3 H=normalize(L+V);float tH=dot(T,H);float ab=max(1.0-tH*tH,0.0);float ani=pow(max(ab,0.0),46.0)*smoothstep(-0.05,0.35,ra)*smoothstep(0.0,0.25,dot(n,V));float ani2=pow(max(ab,0.0),9.0)*smoothstep(-0.05,0.35,ra);vec3 iri=0.5+0.5*cos(6.2831853*(dot(B,H)*1.9+vec3(0.0,0.33,0.67)));
    float F=pow(max(1.0-max(dot(n,V),0.0),0.0),5.0);r=uC*(uLightColor*max(ra,0.0)*0.55+0.05)*(0.75+0.45*su);r+=uLightColor*(ani*mix(vec3(0.75),iri,0.50)*0.62+ani2*0.085)*(0.50+0.50*su)*(1.0+0.42*f)*(1.0-0.75*hue);r+=entorno(reflect(-V,n),L)*(0.05+0.55*F+0.22*hue)*lum;
    float dz=mod(uAguja.y-az,6.2831853);float su0=exp(-abs(th-uAguja.x)/0.0045)+0.35*exp(-abs(th-uAguja.x)/0.016);glow+=uLuz*su0*exp(-dz*1.15)*1.7;glow+=uLuz*hilo*(0.05+0.24*pul)*(1.0-dia)*(1.0-hue);
    float et=smoothstep(0.418,0.412,s);if(et>0.0){vec3 ca=cara>0.5?uB:uA,cb=cara>0.5?uA:uB;float q=s/0.415;float pe=q-(0.40+0.075*cos(az*8.0));vec3 e=mix(ca,cb,smoothstep(0.012,-0.012,pe)*0.92);e=mix(e,ca,smoothstep(0.012,-0.012,q-(0.24+0.03*cos(az*8.0+3.14159)))*0.9);
      for(int i=0;i<3;i++){float ri=0.60+0.12*float(i);float dr=abs(q-ri);float ce=floor(az*(9.0+6.0*float(i)));float le=step(0.32,hash13(vec3(ce,float(i),uSem+cara)))*step(abs(az+(i==1?1.2:-0.4)),1.25-0.25*float(i));float fz=fract(az*(9.0+6.0*float(i)));e=mix(e,cb,le*smoothstep(0.030,0.020,dr)*smoothstep(0.02,0.10,fz)*smoothstep(0.98,0.88,fz)*0.9);}
      e=mix(e,cb,smoothstep(0.012,0.004,abs(q-0.955))*0.8);e=mix(e,vec3(0.02),smoothstep(0.075,0.068,q));vec3 eti=e*(uLightColor*max(ra,0.0)*0.80+0.045)+entorno(reflect(-V,n),L)*0.05*lum;r=mix(r,eti,et);glow*=1.0-et;}
    if(uCiv>0.5){vec3 v=voronoi(vec3(az*14.0,floor(pi2+0.5)*7.0,cara*9.0+uSem));glow+=uCivColor*step(1.0-0.17*uCiv,v.z)*smoothstep(0.30,0.12,v.x)*hue*(1.0-et)*(1.0-0.9*dia)*1.5;}
  #endif
  #if VAR<4
    if(uCiv>0.5){vec3 v=voronoi(n*31.0+uSem);float on=step(1.0-0.16*uCiv,v.z);glow+=uCivColor*on*smoothstep(0.19,0.07,v.x)*smoothstep(0.055,0.020,dn)*(1.0-0.9*dia)*1.7;} // se vive donde no tiembla
  #endif
  gl_FragColor=vec4(max(r+glow,0.0),1.0);
  #include <colorspace_fragment>
}`;
// Granos (o gotas, o chispas): saltan en los vientres y van cayendo hacia los nudos
const G_VERT = /* glsl */`
#CAMPO
attribute vec4 aR;uniform vec3 uLightDir;uniform float uPx;uniform float uSalto;varying vec2 vA;
void main(){
  vec3 n=normalize(position);float vi=fract(aR.x+uTime*aR.y);vec4 g=campo(n);for(int i=0;i<2;i++){n=normalize(n-g.xyz*g.w/(dot(g.xyz,g.xyz)+5.0)*smoothstep(0.0,0.8,vi)*0.62);g=campo(n);}
  float br=abs(sin(uTime*(1.6+1.4*aR.z)+aR.x*50.0));vec3 p=n*(1.004+uAmp*g.w*cos(uTime*uW)+(uSalto*min(abs(g.w),1.2)+0.010*uAgita)*br*(0.35+0.65*aR.w));float d=dot(normalize(mat3(modelMatrix)*n),normalize(uLightDir));
  vA=vec2(smoothstep(0.0,0.08,vi)*smoothstep(1.0,0.88,vi),0.14+0.86*smoothstep(-0.10,0.30,d));vec4 mv=modelViewMatrix*vec4(p,1.0);gl_PointSize=clamp((0.0045+0.0050*aR.w)*uPx*projectionMatrix[1][1]/-mv.z,1.2,14.0);gl_Position=projectionMatrix*mv;}`;
const G_FRAG = /* glsl */`
uniform vec3 uB;uniform vec3 uLuz;uniform vec3 uLightColor;varying vec2 vA;
void main(){vec2 q=gl_PointCoord-0.5;float d=length(q);if(d>0.5)discard;float z=sqrt(max(0.25-d*d,0.0))*2.0;
  #if VAR==0
    vec3 c=uB*(0.45+0.50*z)*uLightColor*vA.y;float a=smoothstep(0.5,0.38,d);
  #elif VAR==1
    vec3 c=mix(vec3(0.75,0.95,1.0),uLuz,0.5)*(0.25+0.55*z*z)*uLightColor*vA.y+smoothstep(0.16,0.05,length(q-vec2(-0.14,-0.14)))*1.1*vA.y;float a=smoothstep(0.5,0.40,d)*0.9;
  #else
    float k=smoothstep(0.17,0.05,d)*1.4+pow(max(1.0-d*2.0,0.0),2.4)*0.6;vec3 c=uLuz*k;float a=clamp(k,0.0,1.0);
  #endif
  gl_FragColor=vec4(c,a*vA.x);
  #include <colorspace_fragment>
}`;
// Cuerdas del anillo: cada una vibra en su armónico; las copias desfasadas dibujan el borrón de una cuerda pulsada
const K_VERT = /* glsl */`
attribute vec4 aS;attribute vec4 aG;uniform float uTime;varying float vX;varying vec4 vG;varying float vR;varying float vV;
float env(){return 0.22+0.78*exp(-fract(uTime*0.055+aS.z*0.37)*3.0);}
vec3 cuerda(float th){float y=aS.w*env()*(sin(aS.y*th+aS.z)*cos(uTime*1.7+aG.x)+0.30*sin((aS.y*2.0+1.0)*th-aS.z)*cos(uTime*2.9+aG.x*2.0));return vec3(cos(th)*(aS.x+y*0.20),y,sin(th)*(aS.x+y*0.20));}
void main(){float th=position.x*6.2831853;vec3 p=cuerda(th),q=cuerda(th+0.01)-cuerda(th-0.01);float R=length(modelMatrix[0].xyz);vec4 w=modelMatrix*vec4(p,1.0);vec3 T=normalize(mat3(modelMatrix)*q),V=cameraPosition-w.xyz;float di=length(V);vec3 l=normalize(cross(T,V)+1e-5);
  float an=aG.w*R;float px=di/(projectionMatrix[1][1]*430.0);vR=min(1.0,an/(px*0.62));an=max(an,px*0.62);w.xyz+=l*position.y*an;vX=position.y;vG=aG;vV=env()*abs(sin(aS.y*th+aS.z));gl_Position=projectionMatrix*viewMatrix*w;}`;
const K_FRAG = /* glsl */`
uniform vec3 uA;uniform vec3 uB;uniform vec3 uLuz;varying float vX;varying vec4 vG;varying float vR;varying float vV;
void main(){float x=clamp(vX,-1.0,1.0);float a=exp(-x*x*3.5)*vG.y*vR;vec3 c=mix(mix(uA,uB,vG.z),uLuz,0.30+0.35*vV);gl_FragColor=vec4(c*a*(0.55+1.15*vV),1.0);
  #include <colorspace_fragment>
}`;
// Ondas que salen al espacio con la figura grabada
const O_VERT = /* glsl */`
uniform float uTime;uniform float uFase;varying vec3 vObj;varying vec3 vNo;varying vec3 vVi;varying float vS;
void main(){vS=fract(uTime*0.050+uFase);float r=mix(1.02,1.62,vS);vObj=position;vec4 mv=modelViewMatrix*vec4(position*r,1.0);vNo=mat3(modelViewMatrix)*position;vVi=-mv.xyz;gl_Position=projectionMatrix*mv;}`;
const O_FRAG = /* glsl */`
#CAMPO
uniform vec3 uLuz;uniform vec3 uA;varying vec3 vObj;varying vec3 vNo;varying vec3 vVi;varying float vS;
void main(){vec3 n=normalize(vObj);float mu=abs(dot(normalize(vNo),normalize(vVi)));float fr=pow(clamp(1.0-mu,0.0,1.0),3.0);if(fr<0.015)discard;vec4 g=campo(n);float dn=abs(g.w)/sqrt(dot(g.xyz,g.xyz)+5.0);float li=exp(-dn*dn/0.0009);float e=(1.0-vS)*(1.0-vS)*smoothstep(0.0,0.12,vS);gl_FragColor=vec4(mix(uA,uLuz,li)*fr*(0.025+0.26*li)*e,1.0);
  #include <colorspace_fragment>
}`;
// Piezas sólidas: brazo del tocadiscos y notas del pentagrama
const P_VERT = /* glsl */`
#ifdef NOTA
attribute vec4 aN;uniform float uTime;
#endif
varying vec3 vN;varying vec3 vW;varying vec3 vP;
void main(){vec3 p=position,n=normal;vP=position;
  #ifdef NOTA
    float a=aN.x+uTime*aN.y;p.y+=0.012*sin(uTime*1.3+aN.x*9.0);vec3 q=vec3(aN.z+p.x*aN.w,p.y*aN.w,p.z*aN.w);float c=cos(a),s=sin(a);p=vec3(c*q.x+s*q.z,q.y,c*q.z-s*q.x);n=vec3(c*n.x+s*n.z,n.y,c*n.z-s*n.x);
  #endif
  vec4 w=modelMatrix*vec4(p,1.0);vW=w.xyz;vN=normalize(mat3(modelMatrix)*n);gl_Position=projectionMatrix*viewMatrix*w;}`;
const P_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uA;uniform vec3 uB;uniform vec3 uLuz;uniform float uTime;varying vec3 vN;varying vec3 vW;varying vec3 vP;
#LUZ
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW),L=normalize(uLightDir);if(dot(N,V)<0.0)N=-N;vec3 R=reflect(-V,N);
  #ifdef NOTA
    vec3 c=uB;vec3 r=c*(uLightColor*(max(dot(N,L),0.0)*0.5+0.12)+0.10)+uLuz*0.55;
  #else
    float dor=step(vP.x,0.075)*step(vP.y,0.075);vec3 c=mix(vec3(0.78,0.78,0.84),uA,dor);if(vP.x>1.02)c=mix(c,vec3(0.10,0.12,0.30),step(0.085,abs(vP.z)));vec3 r=c*(entorno(R,L)*0.95+uLightColor*max(dot(N,L),0.0)*0.45+0.03)+uLightColor*pow(max(dot(R,L),0.0),30.0)*0.6;r+=uLuz*smoothstep(0.016,0.0,length(vP.xz))*step(vP.y,0.03)*2.2;r+=uLuz*step(1.085,vP.x)*step(abs(vP.z),0.03)*step(0.5,fract(uTime*0.4))*1.6;
  #endif
  gl_FragColor=vec4(max(r,0.0),1.0);
  #include <colorspace_fragment>
}`;

function cuerpo(THREE) { // triángulos sueltos con normal de cara
  const P = [], N = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), o = {
    tri(p, q, r) { a.set(...p); b.set(...q).sub(a); c.set(...r).sub(a); b.cross(c).normalize(); P.push(...p, ...q, ...r); for (let i = 0; i < 3; i++) N.push(b.x, b.y, b.z); return o; }, quad(p, q, r, s) { return o.tri(p, q, r).tri(p, r, s); },
    caja(x0, x1, y0, y1, z0, z1) { const v = (i, j, k) => [i ? x1 : x0, j ? y1 : y0, k ? z1 : z0]; return o.quad(v(0, 0, 1), v(1, 0, 1), v(1, 1, 1), v(0, 1, 1)).quad(v(1, 0, 0), v(0, 0, 0), v(0, 1, 0), v(1, 1, 0)).quad(v(1, 0, 1), v(1, 0, 0), v(1, 1, 0), v(1, 1, 1)).quad(v(0, 0, 0), v(0, 0, 1), v(0, 1, 1), v(0, 1, 0)).quad(v(0, 1, 1), v(1, 1, 1), v(1, 1, 0), v(0, 1, 0)).quad(v(0, 0, 0), v(1, 0, 0), v(1, 0, 1), v(0, 0, 1)); },
    tubo(p, q, r0, r1 = r0, n = 8) { const A = new THREE.Vector3(...p), B = new THREE.Vector3(...q), d = B.clone().sub(A).normalize(), u = new THREE.Vector3().crossVectors(d, Math.abs(d.z) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 0, 1)).normalize(), w = new THREE.Vector3().crossVectors(d, u), f = (E, r, i) => { const g = i / n * 6.2831853; return E.clone().addScaledVector(u, Math.cos(g) * r).addScaledVector(w, Math.sin(g) * r).toArray(); }; for (let i = 0; i < n; i++) o.quad(f(A, r0, i), f(A, r0, i + 1), f(B, r1, i + 1), f(B, r1, i)).tri(p, f(A, r0, i + 1), f(A, r0, i)).tri(q, f(B, r1, i), f(B, r1, i + 1)); return o; },
    fin() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); return g; },
  }; return o;
}

export default {
  id: 'resonante',
  nombre: 'Mundo resonante',
  familia: 'extremo',
  zonas: ['interior', 'habitable', 'exterior'],
  peso: 6,
  descripcionCorta: 'Un planeta que tararea, y el paisaje se coloca según la canción.',
  epitetos: ['el Diapasón', 'de los Nudos', 'el Tarareador', 'la Campana', 'del Eco Largo', 'el Afinado', 'de las Cuerdas', 'la Resonancia'],
  radioKm: [1800, 11000],
  lunas: [0, 5],
  lunaPesos: { metalica: 3, cristal: 3, rocosa: 3, helada: 2 },
  civilizacion: [26, 22, 18, 15, 11, 8],

  spec(rng, base) {
    const V = rng.weighted(VARS.map(v => [v, v.peso])), pal = rng.pick(V.pals), k = V.k, nota = rng.pick(NOTAS), oct = rng.int(3, 11), l = rng.int(6, 24), vin = k === 4;
    const desc = [
      `Suena. Es un ${nota} muy grave, ${oct} octavas por debajo de lo que tú llamas silencio.`,
      'El paisaje no se queda quieto: se ordena cada vez que cambia la canción.',
      'En {lugar} no tiembla nada. Por eso allí hay siempre cola para echarse la siesta.',
      'Si apoyas la oreja en el suelo, el suelo te devuelve la tuya un poco más afinada.',
      'Las montañas de aquí son las notas que se quedaron pegadas al fondo.',
      'De vez en cuando suelta una onda al espacio. No es un mensaje. Es un suspiro con muy buena simetría.',
    ];
    if (k === 0) desc.push('La arena baila hasta que encuentra sitio, y entonces hace una mandala de mil kilómetros.');
    if (k === 1) desc.push('El mar está siempre a punto de contar un secreto en forma de estrella.');
    if (k === 2) desc.push('Cada cristal está afinado con el de al lado. Uno desafina a propósito, y es el favorito de todos.');
    if (k === 3) desc.push('De noche alguien pulsa las cuerdas de una punta a otra, con mucho cuidado de no despertarte.');
    if (vin) desc.push('La cara A es para llegar y la cara B es para quedarse.', 'Tiene un arañazo en {lugar}: al pasar por ahí, vives el mismo minuto dos veces.');
    return {
      meta: {
        temperatura: Math.round(rng.range(-30, 45)), gravedad: +rng.range(0.4, 1.5).toFixed(2), duracionDia: +(vin ? rng.range(0.5, 1.8) : rng.range(9, 40)).toFixed(1), habitabilidad: k === 1 ? rng.int(45, 78) : rng.int(22, 60),
        radioKm: Math.round(rng.range(1800, 11000)), atmosfera: 'densa y cantarina, transporta muy bien los graves',
        descripcion: desc,
        lugares: vin ? ['la Cara B', 'el Surco Infinito', 'la Etiqueta', 'el Hueco entre Canciones', 'el Arañazo', 'la Aguja', 'el Estribillo'] : ['el Nudo Mayor', 'el Vientre del Norte', 'la Línea Quieta', 'el Valle del Eco', 'la Cuerda Floja', 'el Cruce de los Nudos', 'la Campana Hundida'],
        leyendas: [
          'Dicen que si aciertas la nota exacta, el planeta entero se calla para escucharte.',
          'En {lugar} hay una cuerda que solo suena cuando alguien se acuerda de ti.',
          'La primera canción sigue dando vueltas por dentro. Va por el segundo estribillo.',
          'Un viajero estornudó en {lugar} y cambió la geografía de todo un hemisferio.',
          'Cuentan que las lunas llevan el ritmo, aunque una entra siempre un poco tarde.',
        ],
        civFrases: [
          'Construyen solo en los nudos, donde las tazas no se mueven de la mesa.',
          'Se mudan cuando cambia la canción. Tienen las cajas siempre a medio hacer y mucha paciencia.',
          'Su idioma es una sola vocal, pero con cuarenta mil maneras de sostenerla.',
          'Afinan las farolas al anochecer. Se tarda, y a nadie le importa.',
          'Las peleas se resuelven a coro: gana quien consigue que el otro cante.',
        ],
        extras: { Variante: V.nombre, 'Nota fundamental': nota, 'Modo de vibración': `(${l}, ${rng.int(0, l)})`, Colores: pal.n, ...(vin ? { Velocidad: rng.pick(['33 vueltas y un pico', '45 vueltas', '78 vueltas, con prisa']) } : { Volumen: rng.pick(['bajito', 'de sala de estar', 'como un gato contento', 'se nota en los dientes']) }) },
        superficie: {
          caminable: true, plataforma: null, suelo: ['arena', 'agua', 'cristal', 'cristal negro', 'vinilo'][k], paleta: [pal.c, pal.a, pal.b, pal.l], rugosidad: [0.35, 0.1, 0.3, 0.12, 0.2][k], relieve: [0.3, 0.1, 0.4, 0.15, 0.1][k],
          biomas: [['dunas en los nudos', 'placa pulida', 'llanura que tiembla'], ['mar de cimática', 'islas de nudo', 'charcas quietas'], ['lentes de cristal', 'juntas brillantes', 'bosque de agujas'], ['llanura negra', 'ríos de luz', 'cruce de cuerdas'], ['surcos', 'hueco entre canciones', 'plaza de la etiqueta']][k],
          liquido: k === 1 ? { tipo: 'agua', color: pal.b, nivel: 0.75 } : null, cielo: { dia: base.hsl(rng.range(0.6, 0.85), 0.35, 0.5), horizonte: pal.l, noche: 0x0b0a18, estrellasDeDia: k >= 3 }, niebla: { color: pal.b, densidad: 0.16 }, luzAmbiente: pal.a,
          emisivo: { color: pal.l, intensidad: k === 3 ? 0.9 : 0.5 }, flora: k === 1 ? ['juncos'] : k === 2 ? ['cristales ramificados'] : ['tubos de órgano'], rocas: [vin ? 'crestas de surco' : 'arcos diapasón', k === 2 ? 'agujas de cristal' : 'columnas que zumban'], particulas: [k === 0 ? 'arena que salta' : k === 1 ? 'gotas' : 'chispas'], clima: ['ondas de sonido visibles'], sonido: ['zumbido afinado', 'cuerdas lejanas'], fauna: ['flotantes que siguen el ritmo'], vida: 0.3,
        },
      },
      visual: {
        k, pal, sem: +rng.range(1, 60).toFixed(2), cuerdas: rng.int(3, 6), radio: rng.range(1.30, 1.42), sep: rng.range(0.055, 0.085), ondaAmp: rng.range(0.035, 0.065),
        inclinacion: vin ? rng.range(0.72, 0.98) : 0, atmo: { color: pal.l, strength: [0.22, 0.42, 0.26, 0.24, 0.14][k], shell: 1.09, nightGlow: 0.10 }, extent: vin ? 1.72 : 1.70, radioGravedad: 1.06, rings: 0.03, spin: vin ? rng.range(0.10, 0.15) : rng.range(0.018, 0.04) * rng.sign(), tilt: rng.range(-0.35, 0.35), civColor: rng.pick([0xffe0b0, 0xffd090, 0xe8f0ff]), sombras: false,
      },
    };
  },

  build(v, ctx) {
    const { THREE, track, rng, detail } = ctx, C = (h) => new THREE.Color(h), N = { alta: 0, media: 1, baja: 2 }[detail.nivel], root = new THREE.Group(), fixed = new THREE.Group(), P = v.pal, k = v.k, V4 = () => Array.from({ length: NM }, () => new THREE.Vector4());
    const inc = (s) => s.replace('#CAMPO', CAMPO).replace('#LUZ', LUZ).replace('#RUIDO', ctx.NOISE_GLSL).replace('#UTIL', ctx.UTIL_GLSL);
    // repertorio de modos: poliedros girados al azar y rosetas (figuras de muchos pétalos)
    const q = new THREE.Quaternion(), e = new THREE.Vector3(), modo = () => {
      const roseta = rng.chance(0.5), n = roseta ? rng.int(5, 9) : 0, l = roseta ? [...Array.from({ length: n }, (_, i) => [Math.cos(i * Math.PI / n), 0, Math.sin(i * Math.PI / n)]), [0, 1, 0]] : EJES[rng.pick(['cubo', 'tetra', 'octa', 'icosa', 'dode', 'icosa'])], K = l.length <= 4 ? rng.range(16, 25) : rng.range(14, 21), w = 1 / (Math.sqrt(l.length / 2) * 1.55);
      e.set(...rng.dir()); q.setFromAxisAngle(e, rng() * 6.283); return Array.from({ length: NM }, (_, i) => { if (!l[i]) return [0, 0, 0, 0]; e.set(...l[i]).normalize().multiplyScalar(roseta && i === n ? K * rng.range(0.6, 1.3) : K).applyQuaternion(q); return [e.x, e.y, e.z, w * (roseta && i === n ? 1.5 : 1)]; });
    }, modos = Array.from({ length: 5 }, modo), curv = modos.map(m => 2 / m.reduce((a, x) => a + x[3] * (x[0] * x[0] + x[1] * x[1] + x[2] * x[2]), 0)), pon = (u, m) => u.value.forEach((x, i) => x.set(...m[i]));
    const U = {
      uTime: ctx.uTime, uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uA: { value: C(P.a) }, uB: { value: C(P.b) }, uC: { value: C(P.c) }, uLuz: { value: C(P.l) }, uCivColor: { value: C(v.civColor) }, uCiv: { value: v.civ }, uSem: { value: v.sem }, uOla: { value: new THREE.Vector3(...rng.dir()) }, uPx: { value: 400 },
      uMA: { value: V4() }, uMB: { value: V4() }, uMez: { value: 0 }, uAgita: { value: 0 }, uAmp: { value: [0.010, 0.020, 0.012, 0.016, 0.004][k] }, uW: { value: [1.6, 1.1, 0.7, 0.9, 0.8][k] }, uAncho: { value: 0.030 }, uDuna: { value: k === 0 ? 0.011 : k === 2 ? -0.010 : 0 }, uSalto: { value: [0.040, 0.055, 0.05, 0.075, 0][k] }, uAguja: { value: new THREE.Vector2(9, 0) }, uCur: { value: 0.01 },
    };
    const mat = (vs, fs, o = {}, defines = {}) => track(new THREE.ShaderMaterial({ vertexShader: inc(vs), fragmentShader: inc(fs), uniforms: U, defines: { VAR: k, ...defines }, ...o })), suma = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }, tam = new THREE.Vector2();
    const pone = (g, m, nombre, padre, orden) => { const o = new THREE.Mesh(track(g), m); o.name = nombre; if (orden) o.renderOrder = orden; padre.add(o); return o; };
    const mesh = pone(new THREE.SphereGeometry(1, Math.round(detail.seg * 1.5), Math.round(detail.seg * 0.75)), mat(S_VERT, S_FRAG), 'superficie', root);

    if (k < 4) { // granos que saltan
      const n = [3200, 1800, 700][N], g = track(new THREE.BufferGeometry()), p = new Float32Array(n * 3), r = new Float32Array(n * 4); for (let i = 0; i < n; i++) { p.set(rng.dir(), i * 3); r.set([rng(), rng.range(0.05, 0.13), rng(), rng()], i * 4); }
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(r, 4)); const o = new THREE.Points(g, mat(G_VERT, G_FRAG, { transparent: true, depthWrite: false })); o.onBeforeRender = (rr) => { const rt = rr.getRenderTarget(); U.uPx.value = (rt ? rt.height : rr.getDrawingBufferSize(tam).y) * 0.5 * ctx.group.scale.x; }; o.name = 'granos'; o.frustumCulled = false; o.renderOrder = 3; root.add(o);
    }
    // cuerdas alrededor (en el vinilo, un pentagrama)
    {
      const seg = [260, 180, 100][N], nc = k === 4 ? 5 : v.cuerdas, fan = [5, 4, 3][N], b = [], idx = []; for (let i = 0; i <= seg; i++) b.push(i / seg, -1, 0, i / seg, 1, 0); for (let i = 0; i < seg; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      const g = track(new THREE.InstancedBufferGeometry()), aS = [], aG = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(b), 3)); g.setIndex(idx);
      for (let i = 0; i < nc; i++) { const s = [v.radio + i * (k === 4 ? 0.048 : v.sep), k === 4 ? 6 : rng.int(4, 11), rng() * 6.283, v.ondaAmp * (k === 4 ? 0.25 : 1.1 - i * 0.12)]; for (let j = 0; j < fan; j++) { aS.push(...s); aG.push(j * 0.62, j ? 0.22 : 0.95, i / Math.max(1, nc - 1), j ? 0.0045 : 0.0060); } }
      g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(aS), 4)); g.setAttribute('aG', new THREE.InstancedBufferAttribute(new Float32Array(aG), 4)); g.instanceCount = nc * fan;
      const o = new THREE.Mesh(g, mat(K_VERT, K_FRAG, { ...suma, side: THREE.DoubleSide })), an = new THREE.Group(); o.name = 'cuerdas'; o.frustumCulled = false; o.renderOrder = 4; an.rotation.set(rng.range(-0.5, 0.5), 0, rng.range(-0.35, 0.35)); an.add(o); fixed.add(an);
      if (k === 4) { // notas que pasean por el pentagrama
        const c = cuerpo(THREE), M = 9; for (let i = 0; i < M; i++) { const a = i / M * 6.2832, d = (i + 1) / M * 6.2832, el = (x) => { const u = Math.cos(x) * 1.25, w = Math.sin(x) * 0.85; return [u * 0.94 - w * 0.34, 0, u * 0.34 + w * 0.94]; }; c.tri([0, 0.12, 0], el(d), el(a)).tri([0, -0.12, 0], el(a), el(d)); } c.caja(1.02, 6.4, -0.10, 0.10, 0.30, 0.52).quad([6.4, 0, 0.4], [4.6, 0, 0.4], [3.6, 0, 2.0], [4.7, 0, 1.9]);
        const cg = c.fin(), ig = track(new THREE.InstancedBufferGeometry()), aN = [], n = [26, 18, 10][N]; ig.setAttribute('position', cg.attributes.position); ig.setAttribute('normal', cg.attributes.normal); let a = 0; for (let i = 0; i < n; i++) { a += 6.283 / n * rng.range(0.75, 1.25); aN.push(a, 0.035, v.radio + rng.int(0, 8) * 0.024, 0.019); } ig.setAttribute('aN', new THREE.InstancedBufferAttribute(new Float32Array(aN), 4)); ig.instanceCount = n;
        const no = new THREE.Mesh(ig, mat(P_VERT, P_FRAG, { side: THREE.DoubleSide }, { NOTA: 1 })); no.name = 'notas'; no.frustumCulled = false; an.add(no);
      }
    }
    // ondas que salen al espacio
    const og = track(new THREE.SphereGeometry(1, N === 2 ? 40 : 72, N === 2 ? 20 : 36)); for (let i = 0; i < [2, 2, 1][N]; i++) { const o = new THREE.Mesh(og, mat(O_VERT, O_FRAG, suma)); o.material.uniforms = { ...U, uFase: { value: i / 2 + 0.12 } }; o.name = 'onda'; o.frustumCulled = false; o.renderOrder = 5; root.add(o); }

    // brazo del tocadiscos: satélite con contrapeso, tubo y aguja
    let brazo = null; const fi0 = rng.range(0.6, 1.3);
    if (k === 4) {
      const c = cuerpo(THREE).tubo([0, 0, 0], [0, 0.034, 0], 0.0012, 0.0070, 8).caja(-0.036, 0.070, 0.034, 0.060, -0.021, 0.021).tubo([0.06, 0.050, 0], [0.34, 0.150, 0], 0.0095).tubo([0.34, 0.150, 0], [0.92, 0.440, 0], 0.0105).tubo([0.88, 0.420, 0], [0.98, 0.470, 0], 0.040, 0.040, 14).caja(1.03, 1.10, 0.47, 0.54, -0.034, 0.034).caja(1.035, 1.095, 0.502, 0.508, -0.24, -0.034).caja(1.035, 1.095, 0.502, 0.508, 0.034, 0.24).tubo([0.96, 0.462, 0], [1.04, 0.50, 0], 0.013);
      brazo = pone(c.fin(), mat(P_VERT, P_FRAG, { side: THREE.DoubleSide }), 'brazo', fixed); brazo.matrixAutoUpdate = false; brazo.frustumCulled = false;
    }
    if (k === 4) ctx.tilt.rotation.x = v.inclinacion; // que se vea la etiqueta
    let tm = rng.range(2, 6), act = -1; const D = 15, T = 6, X = new THREE.Vector3(), Z = new THREE.Vector3(), S = new THREE.Vector3();
    const paso = (dt) => {
      tm += dt; const i = Math.floor(tm / (D + T)), s = Math.max(0, (tm - i * (D + T) - D) / T); if (i !== act) { act = i; pon(U.uMA, modos[i % 5]); pon(U.uMB, modos[(i + 1) % 5]); } U.uMez.value = s * s * (3 - 2 * s); U.uAgita.value = Math.sin(Math.PI * s); U.uCur.value = curv[i % 5] + (curv[(i + 1) % 5] - curv[i % 5]) * U.uMez.value;
      if (brazo) { const giro = root.parent?.rotation.y ?? 0, th = 0.52 + 0.98 * ((tm / 170 + 0.42) % 1), fi = fi0 - tm * 0.010; S.set(Math.sin(th) * Math.cos(fi), Math.cos(th), Math.sin(th) * Math.sin(fi)); X.set(-Math.sin(fi), 0, Math.cos(fi)).addScaledVector(S, 0.02).normalize(); Z.crossVectors(X, S).normalize(); brazo.matrix.makeBasis(X, S, Z).setPosition(S.x * 1.002, S.y * 1.002, S.z * 1.002); brazo.matrixWorldNeedsUpdate = true; U.uAguja.value.set(th, fi + giro); }
    }; paso(0);
    return { root, mesh, fixed, update: paso };
  },
};

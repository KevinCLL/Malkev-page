// Mundo papiroflexia · juego y arte
// Un planeta doblado a mano a partir de veinte hojas de papel: facetas planas, pliegues en monte (canto claro, gastado)
// y en valle (sombra suave), mares de papel plegado que respiran, grullas en bandada, barquitos y casas-farolillo.
// El papel es de verdad: deja pasar algo de luz a contraluz y de noche las casas encienden las hojas desde dentro.

const VARS = [
  {
    id: 'washi', p: 0, nombre: 'Washi', peso: 26, papel: 'washi estampado con hilo de oro',
    pals: [ // mar, orilla, tierra, monte, cumbre · oro/estampado
      { c: [0x2b3f8f, 0xe8c9d6, 0xc23f5e, 0x7a2f6b, 0xfbeef0], o: 0xf2c65a },
      { c: [0x3a2a72, 0xf0dcc0, 0x7f5bb8, 0xb58ad8, 0xfff4e4], o: 0xf6cf6a },
      { c: [0x145a62, 0xf3e2c2, 0x2f8a6a, 0x1f5a4c, 0xfaf3e0], o: 0xf0c04c },
    ],
  },
  {
    id: 'periodico', p: 1, nombre: 'Papel de periódico', peso: 18, papel: 'periódico de hace muchos martes',
    pals: [
      { c: [0x8fa0ae, 0xd9d2c0, 0xc9c0ab, 0xb3a993, 0xeae4d4], o: 0x2a2622 },
      { c: [0xa08fb0, 0xe0d4cc, 0xcfc0bc, 0xb5a2a8, 0xf0e6e0], o: 0x2c2130 },
    ],
  },
  {
    id: 'kraft', p: 2, nombre: 'Kraft', peso: 18, papel: 'kraft con las instrucciones a lápiz blanco',
    pals: [
      { c: [0x3f6a78, 0xd2a878, 0xb0814f, 0x8a5f38, 0xe6cda4], o: 0xfff6e6 },
      { c: [0x54467e, 0xcfa27c, 0xa87850, 0x7d543c, 0xe8d0b0], o: 0xfff0f8 },
    ],
  },
  {
    id: 'colores', p: 3, nombre: 'Papel de colores', peso: 26, papel: 'cuadrados de colores, uno de cada',
    pals: [
      { c: [0x3f8fe0, 0xffe08a, 0x58c47c, 0xff8a5a, 0xffffff], o: 0xff5a8a },
      { c: [0x6a5ae0, 0xffc8e4, 0xb06af0, 0xff7ab8, 0xfff4ff], o: 0xffd84a },
      { c: [0x2fb8c0, 0xfff0a8, 0xf5a03c, 0xe8505a, 0xfffaf0], o: 0x4a5ae0 },
    ],
  },
  {
    id: 'partitura', p: 4, nombre: 'Partitura', peso: 14, papel: 'pentagramas de una pieza sin terminar',
    pals: [
      { c: [0xb8b0d8, 0xf4ead2, 0xf0e2c4, 0xe2cfa8, 0xfffaf0], o: 0x2a2038 },
      { c: [0x9cc0d4, 0xf6eee0, 0xf2e6d2, 0xdcc8b4, 0xffffff], o: 0x1c2a3e },
    ],
  },
];

// Ruido de valor 3D para decidir el relieve en JS (determinista)
function ruidoJS(sem) {
  const h = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683) ^ sem; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const s = (t) => t * t * (3 - 2 * t), l = (a, b, t) => a + (b - a) * t;
  return (x, y, z) => {
    const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), u = s(x - X), v = s(y - Y), w = s(z - Z);
    const c = (k) => l(l(h(X, Y, Z + k), h(X + 1, Y, Z + k), u), l(h(X, Y + 1, Z + k), h(X + 1, Y + 1, Z + k), u), v);
    return l(c(0), c(1), w) * 2 - 1;
  };
}

const PAPEL = /* glsl */`
// Sombreado común del papel: luz directa blanda + luz que atraviesa la hoja
vec3 papelLuz(vec3 c,vec3 N,vec3 V,vec3 L,vec3 luz,float fino){
  float d=dot(N,L);float dir=clamp(d*0.92+0.08,0.0,1.0);
  float tras=pow(clamp(-d,0.0,1.0),0.8)*fino+pow(clamp(dot(-V,L),0.0,1.0),4.0)*fino*0.9*step(d,0.0);
  return c*luz*(dir*0.86)+c*c*luz*tras*vec3(1.0,0.82,0.62)+c*vec3(0.030,0.026,0.052);
}`;

const SUELO_VERT = /* glsl */`
attribute vec3 aCol;attribute vec3 aBar;attribute vec3 aPl;attribute vec4 aCara;attribute float aMar;
uniform float uTime;uniform vec3 uOla;
varying vec3 vCol;varying vec3 vBar;varying vec3 vPl;varying vec4 vCara;varying vec2 vU;varying vec3 vWorldPos;varying vec3 vObj;varying vec3 vRad;
void main(){
  vec3 d=normalize(position);float x=dot(d,uOla)*4.6+uTime*0.055+sin(d.y*5.0+d.x*3.0)*0.35;
  float ola=abs(fract(x)-0.5)*4.0-1.0;vec3 p=position*(1.0+ola*0.013*aMar);
  vCol=aCol;vBar=aBar;vPl=aPl;vCara=aCara;vU=uv;vObj=d;vRad=normalize(mat3(modelMatrix)*d);
  vec4 w=modelMatrix*vec4(p,1.0);vWorldPos=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;
}`;

const SUELO_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uOro;uniform vec3 uCivColor;uniform float uTime;uniform float uCiv;
varying vec3 vCol;varying vec3 vBar;varying vec3 vPl;varying vec4 vCara;varying vec2 vU;varying vec3 vWorldPos;varying vec3 vObj;varying vec3 vRad;
#RUIDO
#UTIL
#PAPEL
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float fino(float x){return 1.0-smoothstep(0.35,0.8,fwidth(x));}
#if PAPEL==0
float seigaiha(vec2 p){
  p.y*=2.0;float y=floor(p.y);
  for(int j=1;j>=-1;j--){float f=y-float(j);float o=0.5*mod(f,2.0);vec2 c=vec2(floor(p.x-o)+0.5+o,(f)*0.5);float r=length(vec2(p.x,p.y*0.5)-c)*1.42;if(r<1.0&&p.y*0.5>=c.y-0.001)return mxLinea(fract(r*3.0)-0.86,0.13);}
  return 0.0;
}
float asanoha(vec2 p){
  vec2 q=fract(vec2(p.x-p.y*0.57735,p.y*1.1547));if(q.x+q.y>1.0)q=1.0-q;vec3 b=vec3(q,1.0-q.x-q.y);
  float e=min(b.x,min(b.y,b.z));vec3 k=abs(b-b.yzx);float m=1.0;
  if(b.z<max(b.x,b.y)||true){float mx=max(b.x,max(b.y,b.z));m=mx==b.x?k.y:mx==b.y?k.z:k.x;}
  return max(mxLinea(e,0.026),mxLinea(m,0.04));
}
float florecitas(vec2 p){
  vec2 c=floor(p);vec2 f=fract(p)-0.5+0.22*(vec2(h2(c),h2(c+7.0))-0.5);float r=length(f);float a=atan(f.y,f.x)+h2(c+3.0)*6.0;
  float pe=0.20+0.11*abs(cos(a*2.5));float w=fwidth(r);return smoothstep(w,-w,r-pe)*(1.0-0.8*smoothstep(w,-w,abs(r-0.075)-0.02))*step(0.25,h2(c+11.0));
}
#endif
void main(){
  vec3 N=normalize(cross(dFdx(vWorldPos),dFdy(vWorldPos)));if(dot(N,vRad)<0.0)N=-N;
  vec3 V=normalize(cameraPosition-vWorldPos);vec3 L=normalize(uLightDir);
  vec3 c=vCol;float oro=0.0;float mar=step(vCara.z,0.5);
  float hoja=vCara.y;vec2 u=vU;float tinta=0.0;
  #if PAPEL==0
    float k=mod(hoja,4.0);float f0=fino(u.x*16.0);
    if(mar>0.5)oro=seigaiha(u*8.0)*f0;else if(k<1.0)oro=asanoha(u*7.0)*f0;else if(k<2.0)oro=florecitas(u*7.0)*f0;else if(k<3.0)oro=mxLinea(fract((u.x+u.y)*9.0)-0.5,0.05)*f0;
    oro*=0.85*step(vCara.z,2.5);
  #elif PAPEL==1
    // columnas de texto, titulares y alguna foto de tramas
    float col=floor(u.x*3.2);float xc=fract(u.x*3.2);float fi=u.y*44.0+h2(vec2(col,hoja))*9.0;float bl=floor(fi/11.0);
    float marg=step(0.07,xc)*step(xc,0.93);float tit=step(0.72,h2(vec2(bl,col+hoja*3.0)))*step(mod(fi,11.0),2.6);
    float foto=step(0.8,h2(vec2(bl+9.0,col+hoja*5.0)))*(1.0-tit)*step(3.2,mod(fi,11.0));
    float x=u.x*46.0;float w=x*0.55+h2(vec2(floor(fi),col))*9.0;float pal=step(0.2,fract(w+0.4*sin(w*2.3)));float le=0.5+0.5*step(0.35,fract(x*2.7));
    float y=fract(fi);float ren=smoothstep(0.18,0.32,y)*smoothstep(0.86,0.7,y)*pal*le;
    float yt=mod(fi,11.0)/2.6;float ti=step(0.12,yt)*step(yt,0.82)*step(0.24,fract(x*0.42+h2(vec2(bl,col))*5.0))*(0.6+0.4*step(0.3,fract(x*1.26)));
    vec2 tr=fract(vec2(u.x+u.y,u.x-u.y)*52.0)-0.5;float gris=0.5+0.5*sin(u.x*9.0+bl)*cos(fi*0.6+col);float ft=smoothstep(0.08,-0.08,length(tr)-0.52*gris);
    float f1=fino(fi),f2=fino(x*0.42*2.0);
    tinta=marg*mix(mix(ren*0.72*f1+0.22*(1.0-f1),ti*f2+0.35*(1.0-f2),tit),mix(0.4,ft,fino(u.x*52.0)),foto);
    c=mix(c,uOro,tinta*0.82);
  #elif PAPEL==4
    // pentagramas con notas y corcheas
    float s=u.y*7.0+h2(vec2(hoja,1.0))*3.0;float pe=floor(s);float y=(fract(s)-0.5)*2.6;float lin=0.0;
    if(abs(y)<0.62)lin=mxLinea(abs(fract(y*4.0+0.5)-0.5)*0.25,0.010);
    float x=u.x*13.0+h2(vec2(pe,hoja))*5.0;float ce=floor(x);float al=(floor(h2(vec2(ce,pe+hoja))*8.0)-4.0)*0.125;vec2 q=vec2(fract(x)-0.5,(y-al)*0.62);
    q=mat2(0.92,0.38,-0.38,0.92)*q;float aw=fwidth(x)+0.02;float hay=step(0.2,h2(vec2(ce+5.0,pe)));
    float cab=smoothstep(aw,-aw,length(q*vec2(1.0,1.5))-0.17)*hay;vec2 z=vec2(fract(x)-0.64,y-al);float su=al>0.0?-1.0:1.0;
    float pl=smoothstep(aw,-aw,abs(z.x)-0.035)*step(0.0,z.y*su)*step(z.y*su,0.62)*hay;float co=step(0.55,h2(vec2(floor(ce*0.5),pe+3.0)))*hay*smoothstep(aw,-aw,abs(z.y*su-0.58)-0.05);
    float barra=mxLinea(fract(x/6.0)-0.5,0.012)*step(abs(y),0.5);
    tinta=max(max(lin*0.6,barra),max(cab,max(pl,co)))*fino(x);tinta+=0.06*(1.0-fino(x));c=mix(c,uOro,min(tinta,1.0)*0.85);
  #endif
  // fibras y grano del papel
  float d1=mxDetalle(vObj,60.0);float gr=0.0;
  #if FIBRA
  gr=snoise(vec3(u*vec2(150.0,34.0),hoja*3.0))*0.5+snoise(vec3(u*vec2(40.0,190.0),hoja*5.0+9.0))*0.5;
  #endif
  c*=1.0+0.13*gr*d1+(vCara.x-0.5)*0.12;
  // pliegues: distancia a cada arista en radios; monte = canto claro y gastado, valle = sombra
  vec3 e=clamp(vBar,0.0,1.0);vec3 mo=clamp(-vPl*2.2,0.0,1.0),va=clamp(vPl*2.0,0.0,1.0);
  float px=max(fwidth(vBar.x),max(fwidth(vBar.y),fwidth(vBar.z)));float an=max(0.0042,px*0.8);
  vec3 li=smoothstep(vec3(an*2.0),vec3(0.0),e);float canto=max(li.x*mo.x,max(li.y*mo.y,li.z*mo.z));
  vec3 so=exp(-e*26.0)*va;float valle=max(so.x,max(so.y,so.z));float junta=max(li.x*va.x,max(li.y*va.y,li.z*va.z));
  c*=1.0-valle*0.42;c=mix(c,c*0.35,junta*0.75);c=mix(c,min(c*1.25+0.13,vec3(0.92)),canto*0.7);
  #if PAPEL==2
  // instrucciones de plegado: trazos y puntos junto a cada pliegue
  vec3 al=vec3(e.y-e.z,e.z-e.x,e.x-e.y)*34.0;vec3 dd=smoothstep(vec3(0.0034+px),vec3(0.0034),abs(e-0.013))*step(vec3(0.42),fract(al));
  c=mix(c,uOro,max(dd.x*step(0.3,abs(vPl.x)),max(dd.y*step(0.3,abs(vPl.y)),dd.z*step(0.3,abs(vPl.z))))*0.6*mxDetalle(vObj,70.0));
  #endif
  vec3 lit=papelLuz(c,N,V,L,uLightColor,0.30);
  if(oro>0.0){vec3 H=normalize(L+V);float sp=pow(max(dot(N,H),0.0),14.0);float di=max(dot(N,L),0.0);lit=mix(lit,uOro*(uLightColor*(di*0.72+sp*0.8)+0.035),oro);}
  // farolillos: hojas encendidas desde dentro allí donde vive alguien
  float noche=1.0-smoothstep(-0.18,0.22,dot(vRad,L));
  if(vCara.w>0.0){
    float cen=min(vBar.x,min(vBar.y,vBar.z));float lu=0.35+0.65*smoothstep(0.0,0.045,cen);
    float vent=1.0-0.55*(1.0-smoothstep(0.0,0.006+px,abs(vBar.x-vBar.y)))*step(1.5,uCiv);
    lit+=uCivColor*mix(vec3(1.0),vCol,0.35)*vCara.w*lu*vent*(0.9+0.1*sin(uTime*0.7+vCara.x*40.0))*mix(0.10,1.25,noche);
  }
  gl_FragColor=vec4(lit,1.0);
  #include <colorspace_fragment>
}`;

// Figuras sueltas (barcos, árboles, casas, nubes: matriz de instancia; grullas: órbita calculada en el vértice)
const FIG_VERT = /* glsl */`
attribute vec4 aCol;varying vec4 vCol;varying vec3 vWorldPos;varying vec3 vRad;varying vec3 vLoc;uniform float uTime;
#if GRULLA
attribute vec3 aEje;attribute vec3 aIni;attribute vec4 aCfg;
#endif
vec3 gira(vec3 p,vec3 k,float a){float c=cos(a),s=sin(a);return p*c+cross(k,p)*s+k*dot(k,p)*(1.0-c);}
void main(){
  vCol=aCol;vLoc=position;
  #if GRULLA
    float f=uTime*(1.9+aCfg.x*0.5)+aCfg.x*6.2831;vec3 p=position;float al=max(abs(p.x)-0.08,0.0);
    p.y+=al*(0.20+0.62*sin(f))-al*al*0.22*sin(f-0.6);p.x*=1.0-0.16*al*abs(sin(f));p.y+=0.05*sin(f+2.4);
    vec3 up=normalize(gira(aIni,aEje,uTime*aCfg.z));vec3 fw=normalize(cross(aEje,up))*sign(aCfg.z);vec3 ri=cross(up,fw);
    vec3 o=up*(aCfg.y+0.010*sin(uTime*0.5+aCfg.x*20.0))+(ri*p.x+up*p.y+fw*p.z)*aCfg.w;vec4 w=modelMatrix*vec4(o,1.0);
  #else
    vec3 p=position;
    #if BALANCEO
    float b=0.10*sin(uTime*0.8+aCol.r*40.0+instanceMatrix[3].x*30.0);float cb=cos(b),sb=sin(b);p.xy=vec2(p.x*cb-p.y*sb,p.x*sb+p.y*cb);
    #endif
    vec4 w=modelMatrix*instanceMatrix*vec4(p,1.0);
  #endif
  vWorldPos=w.xyz;vRad=normalize(w.xyz-(modelMatrix*vec4(0.0,0.0,0.0,1.0)).xyz);gl_Position=projectionMatrix*viewMatrix*w;
}`;
const FIG_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uCivColor;varying vec4 vCol;varying vec3 vWorldPos;varying vec3 vRad;varying vec3 vLoc;
#PAPEL
void main(){
  vec3 N=normalize(cross(dFdx(vWorldPos),dFdy(vWorldPos)));vec3 V=normalize(cameraPosition-vWorldPos);if(dot(N,V)<0.0)N=-N;vec3 L=normalize(uLightDir);
  float sombra=smoothstep(-0.32,-0.02,dot(vRad,L));
  vec3 c=papelLuz(vCol.rgb,N,V,L,uLightColor*sombra,0.42);
  float noche=1.0-smoothstep(-0.15,0.2,dot(vRad,L));c+=uCivColor*vCol.a*mix(0.12,1.3,noche)*(0.6+0.4*smoothstep(0.8,0.0,vLoc.y));
  gl_FragColor=vec4(c,1.0);
  #include <colorspace_fragment>
}`;

const FAROL_VERT = /* glsl */`
attribute vec4 aD;uniform float uTime;uniform float uPx;varying float vA;
void main(){
  float s=fract(uTime*0.012*(0.6+aD.w*0.8)+aD.w*13.7);vec3 d=normalize(position+0.05*vec3(sin(s*9.0+aD.x*30.0),0.0,cos(s*8.0+aD.w*30.0)));
  vec4 mv=modelViewMatrix*vec4(d*(1.04+0.42*s),1.0);vA=smoothstep(0.0,0.08,s)*smoothstep(1.0,0.7,s)*(0.8+0.2*sin(uTime*1.3+aD.w*50.0));
  gl_PointSize=clamp(0.019*uPx*projectionMatrix[1][1]/-mv.z,2.0,22.0);gl_Position=projectionMatrix*mv;
}`;
const FAROL_FRAG = /* glsl */`
uniform vec3 uCivColor;varying float vA;
void main(){vec2 q=gl_PointCoord-0.5;q.x*=1.35;float d=length(q);float a=(smoothstep(0.20,0.10,d)*1.5+pow(max(1.0-d*2.0,0.0),2.5)*0.5)*vA;if(a<0.01)discard;gl_FragColor=vec4(uCivColor*a,1.0);
#include <colorspace_fragment>
}`;

/* ---------- figuras: listas de triángulos (x derecha, y arriba, z adelante) ---------- */
const tri = (...p) => p.flat();
const GRULLA = (() => {
  const F = [0, 0, 0.34], B = [0, 0, -0.34], T = [0, 0.13, 0], D = [0, -0.17, 0], I = [-0.1, 0.02, 0], R = [0.1, 0.02, 0];
  const cuello = [0, 0.56, 0.66], cola = [0, 0.62, -0.82], out = [];
  out.push(...tri(F, T, I), ...tri(F, R, T), ...tri(B, I, T), ...tri(B, T, R), ...tri(F, I, D), ...tri(F, D, R), ...tri(B, D, I), ...tri(B, R, D));
  for (const s of [-1, 1]) {
    out.push(...tri([s * 0.075, -0.02, 0.2], [0, 0.12, 0.17], cuello), ...tri([s * 0.075, -0.02, -0.2], [0, 0.12, -0.17], cola));
    out.push(...tri(cuello, [s * 0.028, 0.5, 0.62], [0, 0.43, 0.88]));                                  // cabeza doblada
    const a = [s * 0.07, 0.07, 0.24], b = [s * 0.07, 0.07, -0.24], m = [s * 0.55, 0.13, 0.13], t = [s * 1.12, 0.16, -0.1];
    out.push(...tri(a, m, b), ...tri(m, t, b));
  }
  return out;
})();
const BARCO = (() => {
  const K1 = [0, 0, 0.36], K2 = [0, 0, -0.36], W = [0, 0.34, 0.8], E = [0, 0.34, -0.8], out = [];
  for (const s of [-1, 1]) {
    const g = [s * 0.27, 0.24, 0];
    out.push(...tri(K1, W, g), ...tri(K1, g, K2), ...tri(K2, g, E));
    out.push(...tri([0, 0.16, 0.36], [0, 0.74, 0], [s * 0.17, 0.16, 0]), ...tri([0, 0.16, -0.36], [s * 0.17, 0.16, 0], [0, 0.74, 0]));
  }
  return out;
})();
const piramide = (n, r, y0, y1, g = 0) => { const o = []; for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + g, b = (i + 1) / n * 6.2832 + g; o.push(r * Math.cos(a), y0, r * Math.sin(a), 0, y1, 0, r * Math.cos(b), y0, r * Math.sin(b)); } return o; };
const PINO = [...piramide(5, 0.42, 0, 0.75), ...piramide(5, 0.33, 0.42, 1.12, 0.6), ...piramide(5, 0.22, 0.85, 1.42, 0.2)];
const FLOR = (() => { const o = []; for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832, b = a + 0.42, c = a - 0.42, m = [0.75 * Math.cos(a), 0.52, 0.75 * Math.sin(a)]; o.push(0, 0, 0, 0.42 * Math.cos(b), 0.2, 0.42 * Math.sin(b), ...m, 0, 0, 0, ...m, 0.42 * Math.cos(c), 0.2, 0.42 * Math.sin(c)); } return o; })();
const CASA = (() => {
  const x = 0.34, z = 0.46, h = 0.5, t = 0.92, o = [];
  const q = (a, b, c, d) => o.push(...a, ...b, ...c, ...a, ...c, ...d);
  q([x, 0, -z], [x, h, -z], [x, h, z], [x, 0, z]); q([-x, 0, z], [-x, h, z], [-x, h, -z], [-x, 0, -z]);
  for (const s of [-1, 1]) { q([-x * s, 0, z * s], [x * s, 0, z * s], [x * s, h, z * s], [-x * s, h, z * s]); o.push(-x * s, h, z * s, x * s, h, z * s, 0, t, z * s); }
  q([x * 1.25, h * 0.86, -z * 1.15], [0, t, -z * 1.15], [0, t, z * 1.15], [x * 1.25, h * 0.86, z * 1.15]); q([-x * 1.25, h * 0.86, z * 1.15], [0, t, z * 1.15], [0, t, -z * 1.15], [-x * 1.25, h * 0.86, -z * 1.15]);
  return o;
})();

export default {
  id: 'origami',
  nombre: 'Mundo papiroflexia',
  familia: 'ludico',
  zonas: ['interior', 'habitable', 'exterior'],
  peso: 6,
  descripcionCorta: 'Doblado a mano de veinte hojas de papel, con grullas que cruzan los pliegues.',
  epitetos: ['Plegado', 'de las Mil Grullas', 'del Papel', 'de las Dos Caras', 'el Doblado', 'de Pliego', 'del Pliegue Valle', 'de Cartulina'],
  radioKm: [1400, 5200],
  lunas: [0, 4],
  lunaPesos: { rocosa: 4, helada: 3, exotica: 3 },
  civilizacion: [28, 12, 24, 19, 10, 7],

  spec(rng, base) {
    const V = rng.weighted(VARS.map(v => [v, v.peso]));
    const pal = rng.pick(V.pals);
    const mar = rng.range(-0.22, 0.2), alt = rng.range(0.1, 0.19), pliegues = rng.int(9, 90) * 1000, gramaje = rng.pick([60, 80, 90, 120, 160]);
    const [cm, , ct, , cu] = pal.c;
    return {
      meta: {
        temperatura: Math.round(rng.range(4, 27)), gravedad: +rng.range(0.12, 0.5).toFixed(2), duracionDia: +rng.range(14, 40).toFixed(1), habitabilidad: rng.int(30, 78),
        radioKm: Math.round(rng.range(1400, 5200)),
        atmosfera: 'seca y quieta, con olor a libreta nueva',
        descripcion: [
          'Entero salió de veinte hojas y muchísima paciencia: no hay una sola gota de pegamento.',
          'Sus montañas son pliegues en monte, sus valles pliegues en valle, y nadie ha encontrado todavía las instrucciones.',
          'Cuando sopla el viento en {lugar} se oye el papel, y todos los pájaros que pasan son grullas.',
          'El mar respira en acordeón: sube, baja y vuelve a su doblez como si nada.',
          'Aquí la lluvia está prohibida por decreto y por sentido común.',
          'Visto de cerca se notan los pliegues de antes: quiso ser rana, luego barco, y al final se decidió por planeta.',
          'Si le quitas una esquina, el resto se desdobla en orden. Nadie se ha atrevido a comprobarlo del todo.',
        ],
        lugares: ['la Cordillera del Doblez', 'el Mar de Acordeón', 'la Esquina Suelta', 'el Valle del Abanico', 'las Mil y Una Grullas', 'el Cabo de la Pajarita', 'la Meseta Sin Pegamento'],
        leyendas: [
          'Quien dobla mil grullas en {lugar} puede pedir un deseo. La mayoría pide más papel.',
          'Dicen que el planeta entero cabe, desplegado, en la mesa del comedor de La Malkevnia.',
          'Una de las grullas lleva escrito un final distinto para tu libro favorito. Hay que pedírselo con educación.',
          'En {lugar} hay un pliegue que nadie recuerda haber hecho, y que cada año avanza un centímetro.',
          'Los navegantes dejan aquí las hojas de personaje que ya no usan. Al día siguiente son barcos.',
        ],
        civFrases: [
          'Sus casas son farolillos: por la noche se ve a contraluz quién está leyendo todavía.',
          'Los niños aprenden antes a plegar que a andar, y se mudan de casa desdoblándola.',
          'Su biblioteca nacional es también el edificio, y también el parque de al lado.',
          'Sueltan farolillos de papel cuando alguien termina una partida larga; a veces el cielo se llena.',
          'Para firmar la paz inventaron el avión de papel. Funciona desde entonces.',
        ],
        extras: { Variante: V.nombre, Papel: V.papel, Gramaje: `${gramaje} g/m²`, 'Pliegues contados': pliegues.toLocaleString('es-ES') },
        superficie: {
          caminable: true, plataforma: null, suelo: 'papel', paleta: [pal.c[0], pal.c[1], pal.c[2], pal.c[3], pal.c[4]], rugosidad: 0.3, relieve: +(alt * 4).toFixed(2),
          biomas: ['llanura doblada', 'sierra de pliegues', 'costa de acordeón'], liquido: { tipo: 'papel azul plegado', color: cm, nivel: +(0.35 + mar * 0.5).toFixed(2) },
          cielo: { dia: base.hsl(0.62, 0.35, 0.78), horizonte: cu, noche: 0x161028, estrellasDeDia: false }, niebla: { color: cu, densidad: 0.12 }, luzAmbiente: ct,
          emisivo: { color: 0xffc070, intensidad: 0.4 }, flora: ['flores plegadas', 'pinos de papel', 'hierba recortada'], rocas: ['bloques de cartulina', 'arcos doblados', 'torres farolillo'],
          particulas: ['confeti de papel', 'grullas diminutas'], clima: ['brisa que pasa páginas'], sonido: ['papel que cruje', 'páginas al viento'],
          fauna: ['bandadas de grullas', 'pastadores de cartulina'], vida: 0.45,
        },
      },
      visual: {
        p: V.p, pal: pal.c, oro: pal.o, sem: rng.int(1, 1e9), mar, alt, esc: rng.range(1.15, 1.9), casq: rng.range(0.72, 1.05), pliegue: rng.range(0.7, 1.15),
        ola: rng.dir(), bandadas: rng.int(4, 7), nubes: rng.int(5, 12), grullaHue: rng(),
        atmo: { color: base.hsl(rng.range(0.6, 0.86), 0.45, 0.72), strength: 0.22, shell: 1.13, warm: base.hsl(0.06, 0.7, 0.68) },
        rings: 0.12, ringHue: rng(), extent: 1.12, radioGravedad: 1.2, spin: rng.range(0.03, 0.07), civColor: rng.pick([0xffb45c, 0xffc878, 0xffa66a, 0xffd49a]), sombras: false,
      },
    };
  },

  *build(v, ctx) { // los yield reparten la construcción en trozos cortos (generatePlanetPorPasos)
    const { THREE, track, rng, detail } = ctx, C = (h) => new THREE.Color(h);
    const N = { alta: 0, media: 1, baja: 2 }[detail.nivel];
    const inc = (s) => s.replace('#RUIDO', ctx.NOISE_GLSL).replace('#UTIL', ctx.UTIL_GLSL).replace('#PAPEL', PAPEL);
    const root = new THREE.Group();
    const val = ruidoJS(v.sem), D = [11, 9, 7][N], porHoja = (D + 1) * (D + 1);
    const arista = 1.05 / (D + 1);

    // 1 · icosfera soldada, con los vértices un poco movidos para que ninguna faceta sea igual
    const ico = yield* ctx.icoesfera(1, D), ip = ico.attributes.position, nF = ip.count / 3;
    const mapa = new Map(), P = [], idx = new Uint32Array(nF * 3), t = new THREE.Vector3();
    for (let i = 0; i < ip.count; i++) {
      if (i % 1200 === 1199) yield 'malla';
      t.fromBufferAttribute(ip, i).normalize(); const k = `${Math.round(t.x * 2e3)},${Math.round(t.y * 2e3)},${Math.round(t.z * 2e3)}`;
      let j = mapa.get(k); if (j === undefined) { j = P.length; mapa.set(k, j); P.push(t.clone()); } idx[i] = j;
    }
    ico.dispose();
    const alturas = new Float32Array(P.length);
    const dirs = [];
    for (const [i, p] of P.entries()) {
      if (i % 150 === 149) yield 'relieve';
      const q = new THREE.Vector3(val(p.x * 91 + 3, p.y * 91, p.z * 91), val(p.x * 83, p.y * 83 + 7, p.z * 83), val(p.x * 77, p.y * 77, p.z * 77 + 11));
      const n = p.clone().addScaledVector(q, arista * 0.3).normalize();
      const e = v.esc, a = val(n.x * e + 5, n.y * e, n.z * e) * 0.62 + val(n.x * e * 2.1, n.y * e * 2.1 + 3, n.z * e * 2.1) * 0.3 + val(n.x * e * 4.4, n.y * e * 4.4, n.z * e * 4.4 + 9) * 0.14;
      const cres = 1 - Math.abs(val(n.x * e * 1.7 + 20, n.y * e * 1.7, n.z * e * 1.7)) * 1.6;
      alturas[i] = a - v.mar + Math.max(0, cres) * 0.32 * (a > v.mar - 0.05 ? 1 : 0);
      dirs.push(n);
    }
    yield 'relieve';
    const pos = dirs.map((n, i) => {
      const h = alturas[i]; const z = val(n.x * 21, n.y * 21, n.z * 21);
      const r = h < 0 ? 0.985 + z * 0.004 : 0.99 + Math.pow(Math.min(h, 1.1), 1.15) * v.alt * 1.35 + z * arista * 0.13 * v.pliegue * Math.min(1, h * 6 + 0.2);
      return n.clone().multiplyScalar(r);
    });

    // 2 · caras: normal, vecinos por arista (monte o valle) y color de papel
    yield 'caras'; const norm = [], cen = [], a = new THREE.Vector3(), b = new THREE.Vector3(), aristas = new Map(), K = P.length;
    for (let f = 0; f < nF; f++) {
      if (f % 400 === 399) yield 'caras';
      const [i, j, k] = [idx[f * 3], idx[f * 3 + 1], idx[f * 3 + 2]];
      a.subVectors(pos[j], pos[i]); b.subVectors(pos[k], pos[i]); norm.push(new THREE.Vector3().crossVectors(a, b).normalize());
      cen.push(pos[i].clone().add(pos[j]).add(pos[k]).divideScalar(3));
      [[j, k], [k, i], [i, j]].forEach(([x, y], e) => { const key = Math.min(x, y) * K + Math.max(x, y); const o = aristas.get(key); if (o) o.push(f, e); else aristas.set(key, [f, e]); });
    }
    yield 'pliegues'; const pl = new Float32Array(nF * 3);
    for (const o of aristas.values()) {
      if (o.length < 4) continue; const [f, e, g, h] = o, s = norm[f].dot(a.subVectors(cen[g], cen[f]).normalize());
      const ang = Math.min(1, norm[f].angleTo(norm[g]) * 1.6) * (s > 0 ? 1 : -1); pl[f * 3 + e] = ang; pl[g * 3 + h] = ang;
    }
    yield 'pliegues'; const col = v.pal.map(C), extra = [C(v.oro)], tmp = new THREE.Color();
    const nv = nF * 3, A = { position: new Float32Array(nv * 3), uv: new Float32Array(nv * 2), aCol: new Float32Array(nv * 3), aBar: new Float32Array(nv * 3), aPl: new Float32Array(nv * 3), aCara: new Float32Array(nv * 4), aMar: new Float32Array(nv) };
    const marV = new Float32Array(K).fill(1), tipos = new Uint8Array(nF), sitios = { mar: [], tierra: [], alto: [] };
    for (let f = 0; f < nF; f++) {
      const h = (alturas[idx[f * 3]] + alturas[idx[f * 3 + 1]] + alturas[idx[f * 3 + 2]]) / 3, lat = Math.abs(cen[f].y);
      tipos[f] = h < 0 ? 0 : (h > 0.62 || lat > v.casq) ? 4 : h > 0.36 ? 3 : h > 0.07 ? 2 : 1;
      if (tipos[f]) for (let k = 0; k < 3; k++) marV[idx[f * 3 + k]] = 0;
      (tipos[f] === 0 ? sitios.mar : tipos[f] <= 2 ? sitios.tierra : sitios.alto).push(f);
    }
    const u = new THREE.Vector3(), w = new THREE.Vector3(), nh = new THREE.Vector3(); let hojaAct = -1;
    const civN = [0, 0.012, 0.045, 0.12, 0.2, 0.3][v.civ];
    for (let f = 0; f < nF; f++) {
      if (f % 300 === 299) yield 'hojas';
      const hoja = Math.floor(f / porHoja);
      if (hoja !== hojaAct) { // ejes de la hoja: un mismo papel cubre toda la cara del icosaedro
        hojaAct = hoja; const i0 = P[idx[hoja * porHoja * 3]]; nh.set(0, 0, 0); for (let q = 0; q < porHoja; q += 3) nh.add(P[idx[(hoja * porHoja + q) * 3]]); nh.normalize();
        u.copy(i0).addScaledVector(nh, -i0.dot(nh)).normalize().applyAxisAngle(nh, val(hoja * 3.7, 1.5, 2.5) * 3); w.crossVectors(nh, u);
      }
      const T = tipos[f], az = rng(); tmp.copy(col[T]);
      if (v.p === 3) { // cada hoja tira a su color, con algún retal suelto
        const r = rng(), dd = val(hoja * 5.3 + 2, 7.7, 1.1); if (r < 0.05) tmp.copy(extra[0]); else if (T && dd > 0.25) tmp.lerp(extra[0], 0.55); else if (T && dd < -0.3) tmp.lerp(col[(T % 4) + 1], 0.6);
      }
      const lam = rng() < civN * (T === 1 || T === 2 ? 1.6 : T === 0 ? 0 : 0.35) ? rng.range(0.55, 1) * (v.civ === 1 ? 0.25 : 1) : 0;
      const i3 = [idx[f * 3], idx[f * 3 + 1], idx[f * 3 + 2]], area2 = a.subVectors(pos[i3[1]], pos[i3[0]]).cross(b.subVectors(pos[i3[2]], pos[i3[0]])).length();
      for (let k = 0; k < 3; k++) {
        const o = f * 3 + k, p = pos[i3[k]], d = P[i3[k]];
        A.position.set([p.x, p.y, p.z], o * 3); A.uv.set([d.dot(u), d.dot(w)], o * 2); A.aCol.set([tmp.r, tmp.g, tmp.b], o * 3);
        A.aBar[o * 3 + k] = area2 / pos[i3[(k + 1) % 3]].distanceTo(pos[i3[(k + 2) % 3]]); // altura del triángulo: interpolada da la distancia a la arista
        A.aPl.set([pl[f * 3], pl[f * 3 + 1], pl[f * 3 + 2]], o * 3); A.aCara.set([az, hoja, T === 0 ? 0 : T, lam], o * 4); A.aMar[o] = marV[i3[k]];
      }
    }
    const geo = track(new THREE.BufferGeometry()); for (const [k, arr] of Object.entries(A)) geo.setAttribute(k, new THREE.BufferAttribute(arr, arr.length / nv));
    yield 'normales'; geo.computeVertexNormals(); yield 'normales'; geo.computeBoundingSphere();
    const comunes = { uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uCivColor: { value: C(v.civColor) } };
    const mat = track(new THREE.ShaderMaterial({ vertexShader: SUELO_VERT, fragmentShader: inc(SUELO_FRAG), defines: { PAPEL: v.p, FIBRA: N < 2 ? 1 : 0 }, uniforms: { ...comunes, uOro: { value: C(v.oro) }, uCiv: { value: v.civ }, uOla: { value: new THREE.Vector3(...v.ola) } } }));
    const suelo = new THREE.Mesh(geo, mat); root.add(suelo);

    // 3 · figuras plegadas
    const figura = (lista, n, defs, nombre, pon) => {
      if (!n) return; const g = track(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lista), 3));
      const m = track(new THREE.ShaderMaterial({ vertexShader: FIG_VERT, fragmentShader: inc(FIG_FRAG), side: THREE.DoubleSide, defines: { GRULLA: 0, BALANCEO: 0, ...defs }, uniforms: comunes }));
      const im = track(new THREE.InstancedMesh(g, m, n)), cc = new Float32Array(n * 4); pon(im, cc, g); g.setAttribute('aCol', new THREE.InstancedBufferAttribute(cc, 4)); im.frustumCulled = false; im.name = nombre; root.add(im);
    };
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), pp = new THREE.Vector3();
    const plantar = (im, i, f, esc, hundir = 0, recto = 0) => {
      const n = cen[f].clone().normalize(); Q.setFromUnitVectors(Y, recto ? n : n.clone().lerp(norm[f], 0.6).normalize()); Q2.setFromAxisAngle(Y, rng() * 6.283); Q.multiply(Q2);
      pp.copy(cen[f]).addScaledVector(n, -hundir * esc); S.setScalar(esc); M.compose(pp, Q, S); im.setMatrixAt(i, M);
    };
    const pinta = (cc, i, c, luz = 0) => cc.set([c.r, c.g, c.b, luz], i * 4);
    const mult = [1, 0.7, 0.4][N];
    const nG = v.bandadas * [9, 7, 4][N];
    yield 'figuras'; figura(GRULLA, nG, { GRULLA: 1 }, 'grullas', (im, cc, g) => {
      const E = new Float32Array(nG * 3), I0 = new Float32Array(nG * 3), F = new Float32Array(nG * 4), por = nG / v.bandadas; M.identity();
      for (let bnd = 0; bnd < v.bandadas; bnd++) {
        const eje = new THREE.Vector3(...rng.dir()); eje.y += 0.4; eje.normalize(); const ini = new THREE.Vector3(...rng.dir()); ini.addScaledVector(eje, -ini.dot(eje)).normalize();
        const vel = rng.range(0.035, 0.06) * rng.sign(), alto = rng.range(1.17, 1.3), esc = rng.range(0.05, 0.068), tono = rng.pick([col[4], col[4], C(v.oro), C(ctx.hsl(v.grullaHue + bnd * 0.13, 0.65, 0.66)), col[1]]);
        for (let k = 0; k < por; k++) { // en uve, como mandan los cánones
          const lado = k === 0 ? 0 : k % 2 ? 1 : -1, fila = Math.ceil(k / 2), i = bnd * por + k;
          const d = ini.clone().applyAxisAngle(eje, -Math.sign(vel) * fila * 0.085).addScaledVector(eje, lado * fila * 0.075 + rng.range(-0.012, 0.012)).normalize();
          E.set([eje.x, eje.y, eje.z], i * 3); I0.set([d.x, d.y, d.z], i * 3); F.set([rng(), alto + rng.range(-0.012, 0.012), vel, esc * rng.range(0.9, 1.08)], i * 4); pinta(cc, i, tono); im.setMatrixAt(i, M);
        }
      }
      g.setAttribute('aEje', new THREE.InstancedBufferAttribute(E, 3)); g.setAttribute('aIni', new THREE.InstancedBufferAttribute(I0, 3)); g.setAttribute('aCfg', new THREE.InstancedBufferAttribute(F, 4));
    });
    const elige = (l, n) => Array.from({ length: Math.min(n, l.length) }, () => l[Math.floor(rng() * l.length)]);
    const barcos = elige(sitios.mar.filter(f => marV[idx[f * 3]] && marV[idx[f * 3 + 1]]), Math.round((v.civ >= 2 ? 26 : 13) * mult));
    yield 'figuras'; figura(BARCO, barcos.length, { BALANCEO: 1 }, 'barcos', (im, cc) => barcos.forEach((f, i) => { plantar(im, i, f, rng.range(0.055, 0.085), 0.02, 1); pinta(cc, i, rng.pick([col[4], col[1], C(v.oro)]), v.civ >= 2 ? 0.35 : 0); }));
    const pinos = elige(sitios.tierra, Math.round(150 * mult));
    yield 'figuras'; figura(PINO, pinos.length, {}, 'pinos', (im, cc) => pinos.forEach((f, i) => { plantar(im, i, f, rng.range(0.03, 0.055), 0.12); pinta(cc, i, col[rng.chance(0.75) ? 3 : 2].clone().offsetHSL(rng.range(-0.03, 0.03), 0, rng.range(-0.04, 0.07))); }));
    const flores = elige(sitios.tierra, Math.round(46 * mult));
    yield 'figuras'; figura(FLOR, flores.length, {}, 'flores', (im, cc) => flores.forEach((f, i) => { plantar(im, i, f, rng.range(0.045, 0.075), 0.02); pinta(cc, i, rng.pick([C(v.oro), col[4], col[1], C(ctx.hsl(v.grullaHue, 0.7, 0.68))])); }));
    const casas = v.civ >= 1 ? elige(sitios.tierra.concat(sitios.tierra, sitios.alto), Math.round([0, 6, 34, 80, 120, 170][v.civ] * mult)) : [];
    yield 'figuras'; figura(CASA, casas.length, {}, 'casas', (im, cc) => casas.forEach((f, i) => { plantar(im, i, f, rng.range(0.032, 0.06), 0.12, 1); pinta(cc, i, rng.pick([col[4], col[1], C(v.oro)]), v.civ === 1 ? 0 : rng.range(0.5, 1)); }));
    // nubes de papel recortado
    const oct = track(new THREE.IcosahedronGeometry(1, 0)), lista = []; { const o = oct.attributes.position; for (const [x, y, z, s] of [[0, 0, 0, 0.5], [0.52, -0.06, 0.05, 0.36], [-0.5, -0.08, -0.04, 0.38], [0.1, 0.14, -0.2, 0.34]]) for (let i = 0; i < o.count; i++) lista.push(o.getX(i) * s + x, Math.max(-0.16, o.getY(i) * s * 0.72 + y), o.getZ(i) * s + z); }
    const nN = Math.round(v.nubes * (N === 2 ? 0.6 : 1));
    yield 'figuras'; figura(lista, nN, {}, 'nubes', (im, cc) => { for (let i = 0; i < nN; i++) { const d = rng.dir(); d[1] *= 0.75; pp.set(...d).normalize(); Q.setFromUnitVectors(Y, pp); Q2.setFromAxisAngle(Y, rng() * 6.283); Q.multiply(Q2); S.setScalar(rng.range(0.1, 0.17)); M.compose(pp.multiplyScalar(rng.range(1.2, 1.27)), Q, S); im.setMatrixAt(i, M); pinta(cc, i, col[4]); } });
    yield 'farolillos'; // farolillos que suben al cielo
    const nL = Math.round([0, 0, 24, 90, 150, 240][v.civ] * mult);
    if (nL) {
      const pf = new Float32Array(nL * 3), df = new Float32Array(nL * 4), focos = elige(sitios.tierra.length ? sitios.tierra : sitios.alto, 9);
      for (let i = 0; i < nL; i++) { pp.copy(cen[rng.pick(focos)]).normalize().addScaledVector(t.set(...rng.dir()), 0.2).normalize(); pf.set([pp.x, pp.y, pp.z], i * 3); df.set([rng(), rng(), rng(), rng()], i * 4); }
      const g = track(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(pf, 3)); g.setAttribute('aD', new THREE.BufferAttribute(df, 4)); const uPx = { value: 400 }, tam = new THREE.Vector2();
      const pts = new THREE.Points(g, track(new THREE.ShaderMaterial({ vertexShader: FAROL_VERT, fragmentShader: FAROL_FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: ctx.uTime, uPx, uCivColor: { value: C(v.civColor) } } })));
      pts.onBeforeRender = (r) => { const rt = r.getRenderTarget(); uPx.value = (rt ? rt.height : r.getDrawingBufferSize(tam).y) * 0.5 * ctx.group.scale.x; };
      pts.frustumCulled = false; pts.renderOrder = 5; pts.name = 'farolillos'; root.add(pts);
    }
    return { root, mesh: suelo };
  },
};

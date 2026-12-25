/* ================================================================== */
/*  GLSL · ruido y utilidades                                           */
/* ================================================================== */

/** Ruido simplex 3D (Ashima / Stefan Gustavson, MIT) + fbm. */
export const NOISE_GLSL = /* glsl */`
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+10.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);
  const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;
  vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;
  vec4 s1=floor(b1)*2.0+1.0;
  vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  m=m*m;
  return 105.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
float fbm(vec3 p,int oct){
  float a=0.5,s=0.0,n=0.0;
  for(int i=0;i<8;i++){
    if(i>=oct)break;
    s+=a*snoise(p);n+=a;p=p*2.03+vec3(1.7,9.2,4.1);a*=0.5;
  }
  return s/n;
}
`;

/** Altura de la v2 (relieve continental), por compatibilidad. En la v3 el relieve real está en uniforms.uRelieve. */
export const HEIGHT_GLSL = /* glsl */`
float planetHeight(vec3 n,vec3 so,float freq,float warp,int oct){
  vec3 p=n*freq+so;
  vec3 wv=vec3(snoise(p+vec3(1.7)),snoise(p+vec3(8.3)),snoise(p+vec3(3.1)));
  float h=fbm(p+wv*warp,oct)*0.5+0.5;
  return clamp((h-0.5)*1.6+0.5,0.0,1.0);
}
`;

// Regla para todos los sombreadores del módulo: pow() con la base negativa, aunque sea por un redondeo de -0,0000001, da NaN en
// Windows, y en un destino HDR el resplandor convierte ese píxel en un cuadrado negro. El navegador de pruebas no lo enseña.
// Por eso las bases van con max(…,0.0) o clamp, los cosenos entre vectores unitarios se recortan a 1 y los cuadrados son cuad(x).

// Ruido del horno: simplex con gradiente analítico (webgl-noise, MIT) y familia de ayudas ph_*
//
// Cada sombreador llama a snG en UN solo sitio. En Windows cada llamada escrita aparte es otra copia entera del ruido, y compilar cada
// copia cuesta una décima de segundo. Por eso todos tienen la misma forma, dos bucles que empiezan en uCero (ver CUBO_GLSL):
//   for(int k=uCero;k<N;k++){               un ruido por vuelta; puede usar lo que dejaron las anteriores (con ingredientes, k=uVueltas[t])
//     vec3 x=…;int o=…;                     el punto y las octavas de la vuelta 0
//     RUIDO(1,punto,octavas) …              los de las demás; TRES pide tres ruidos sin relación entre sí, y 0 octavas, nada
//     ${OCTAVAS({ antes, luego, pide })}    deja el resultado en r
//     Z[k]=vec4(r,0.0);
//   }
// Lo que no es una suma de octavas se cuela dentro: `antes` puede cambiar x en cada octava (la i) y `luego` son ramas
// «else if(k==…){…}» que hacen algo con el ruido v y con su pendiente gd, que solo se calcula si se cumple `pide`.
const OCTAVAS = ({ antes = '', luego = '', pide = 'false' } = {}) => /* glsl */`
    vec3 r=vec3(0.0),gd=vec3(0.0);
    float s=0.0,a=0.5,nr=0.0;int N=o==TRES?3:o;
    for(int i=uCero;i<N;i++){${antes}
      float v=snG(o==TRES&&i>0?x+(i==1?vec3(31.4,17.2,8.3):vec3(-11.8,42.7,23.1)):x,${pide},gd);
      if(o==TRES){r=vec3(r.yz,v);x=x.yzx;}${luego}
      else{s+=a*v;nr+=a;x=GIRO*x*2.03+vec3(1.7,9.2,4.1);a*=0.5;}
    }
    if(nr>0.0)r=vec3(s/nr);`;

// Los ingredientes de un planeta: volcanes, cráteres, dunas… Los programas del relieve y de la roca saben hacer varios (un define I_*
// por cada uno, que es el bit que ocupa en uHay) y aquí se les dice cuáles usa el planeta que están pintando. Ver FAMILIAS, en 90-cuerpo.js.
const INGREDIENTES_GLSL = /* glsl */`
uniform int uHay;
#define HAY(i) ((uHay>>(i)&1)==1)
uniform ivec2 uCuantos; // volcanes y cráteres jóvenes
uniform int uVueltas[N_RUIDOS];uniform int uPide; // qué ruidos de la tabla hacen falta, por orden, y cuántos son`;
const RUIDO_HORNO = /* glsl */`
vec3 m289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 m289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 prm(vec4 x){return m289(((x*34.0)+10.0)*x);}
float snG(vec3 v,bool pide,out vec3 gr){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);
  const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-D.yyy;
  i=m289(i);
  vec4 p=prm(prm(prm(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;
  vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;
  vec4 s1=floor(b1)*2.0+1.0;
  vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 nr=1.79284291400159-0.85373472095314*vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3));
  p0*=nr.x;p1*=nr.y;p2*=nr.z;p3*=nr.w;
  vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  vec4 m2=m*m;vec4 m4=m2*m2;
  vec4 pd=vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3));
  vec4 t=m2*m*pd;
  gr=vec3(0.0);if(pide)gr=105.0*(-8.0*(t.x*x0+t.y*x1+t.z*x2+t.w*x3)+m4.x*p0+m4.y*p1+m4.z*p2+m4.w*p3);
  return 105.0*dot(m4,pd);
}
const mat3 GIRO=mat3(0.00,0.80,0.60,-0.80,0.36,-0.48,-0.60,-0.48,0.64);
#define TRES -1
#define RUIDO(vuelta,punto,octavas) if(k==vuelta){x=punto;o=octavas;}
vec3 ph_hash33(vec3 p3){
  p3=fract(p3*vec3(0.1031,0.1030,0.0973));
  p3+=dot(p3,p3.yxz+33.33);
  return fract((p3.xxy+p3.yxx)*p3.zyx);
}
float ph_hash13(vec3 p3){
  p3=fract(p3*0.1031);
  p3+=dot(p3,p3.zyx+31.32);
  return fract((p3.x+p3.y)*p3.z);
}
float ph_hash11(float p){p=fract(p*0.1031);p*=p+33.33;p*=p+p;return fract(p);}
// Dos semillas más cercanas proyectadas sobre la esfera (radio K). c1/c2 unitarios.
void semillas(vec3 n,float K,vec3 off,out vec3 c1,out vec3 c2,out vec3 h1,out vec3 h2,out float d1,out float d2){
  vec3 q=n*K+off;vec3 i=floor(q);
  d1=1e9;d2=1e9;c1=n;c2=n;h1=vec3(0.0);h2=vec3(0.0);
  for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
    vec3 g=i+vec3(float(x),float(y),float(z));
    vec3 h=ph_hash33(g);
    vec3 c=normalize(g+h-off);
    vec3 r=c-n;float d=dot(r,r);
    if(d<d1){d2=d1;c2=c1;h2=h1;d1=d;c1=c;h1=h;}
    else if(d<d2){d2=d;c2=c;h2=h;}
  }
  d1=sqrt(d1);d2=sqrt(d2);
}
// Distancia (en radianes) al borde entre las dos celdas más cercanas
float bordeCelda(vec3 n,vec3 c1,vec3 c2){vec3 e=c2-c1;return dot((c1+c2)*0.5-n,e/max(length(e),1e-5));}
// Franjas orientadas: ondas perpendiculares a dir (tangente) que se bifurcan como dunas, surcos o cárcavas.
vec4 franjas(vec3 p,vec3 dir){
  vec3 ip=floor(p),fp=p-ip;vec4 va=vec4(0.0);float wt=0.0;
  for(int k=-1;k<=1;k++)for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec3 o=vec3(float(i),float(j),float(k));
    vec3 pp=fp-o-ph_hash33(ip+o);
    float w=exp(-dot(pp,pp)*3.2);
    float m=dot(pp,dir)*6.28318;
    va+=vec4(cos(m),-sin(m)*dir)*w;wt+=w;
  }
  return va/max(wt,1e-4);
}
float sat(float x){return clamp(x,0.0,1.0);}
float cuad(float x){return x*x;}
float lum(vec3 c){return dot(c,vec3(0.299,0.587,0.114));}
void base2(vec3 n,out vec3 t1,out vec3 t2){vec3 up=abs(n.y)>0.99?vec3(1.0,0.0,0.0):vec3(0.0,1.0,0.0);t1=normalize(cross(up,n));t2=cross(n,t1);}
vec3 rotY(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x*c+v.z*s,v.y,-v.x*s+v.z*c);}
vec3 rotEje(vec3 v,vec3 e,float a){float c=cos(a),s=sin(a);return v*c+cross(e,v)*s+e*dot(e,v)*(1.0-c);}
`;

const CUBO_GLSL = /* glsl */`
uniform int uCara;uniform float uTam;varying vec2 vUv;
// Siempre vale 0. En Windows los sombreadores pasan por Direct3D, que copia el cuerpo de un bucle tantas veces como
// vueltas sabe que da: un planeta tardaba hasta 16 s en compilar. Si el bucle empieza aquí, no lo sabe y lo mete una vez.
uniform int uCero;
vec3 dirCubo(int f,vec2 p){
  if(f==0)return vec3(1.0,-p.y,-p.x);
  if(f==1)return vec3(-1.0,-p.y,p.x);
  if(f==2)return vec3(p.x,1.0,p.y);
  if(f==3)return vec3(p.x,-1.0,-p.y);
  if(f==4)return vec3(p.x,-p.y,1.0);
  return vec3(-p.x,-p.y,-1.0);
}
`;
const HORNO_VERT = /* glsl */`varying vec2 vUv;void main(){vUv=position.xy;gl_Position=vec4(position.xy,0.0,1.0);}`;

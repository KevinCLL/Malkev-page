/* =====================================================================
   La Malkevnia · Modo vuelo libre
   Módulo ES autocontenido (Three.js r160). Pilota la nave por el sistema
   de Malkevnia, salta entre planetas y aterriza junto a sus museos.

   API:  const vuelo = init(canvas, { planets, onLand, onVisit, onTakeoff, onExit, hud, sonido, calidad })
         vuelo.start() · vuelo.stop() · vuelo.update(dt) · vuelo.dispose()
         vuelo.setTarget(id) · vuelo.landOn(id) · vuelo.takeoff() · vuelo.state
   Requiere un importmap con "three" y "three/addons/" (ver README.md).
   ===================================================================== */
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass } from 'three/addons/postprocessing/Pass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
// el cielo, el revelado de la imagen y el ajuste a la potencia del equipo son los del paseo espacial: fuera de la nave se ve lo mismo a pie que a los mandos
import { crearCielo, liberarCompartido } from '../paseo-espacial/cielo.js';
import { DEL_PROCESADOR, compilarSinParar, crearRitmo, densidad, marca } from '../paseo-espacial/ritmo.js';
import { Revelado, haloRedondo, sinResolver } from '../paseo-espacial/revelado.js';
import { estrenar, preguntar } from '../paseo-espacial/estreno.js';

/* ---------------------------------------------------------------------
   Planetas por defecto: uno por afición de Malkev.
   tipo: 'oceano' | 'bosque' | 'hielo' | 'lava' | 'gas' | 'desierto'
   --------------------------------------------------------------------- */
export const PLANETAS_POR_DEFECTO = [
  { id: 'verdalia', nombre: 'Verdalia', tipo: 'bosque', tema: 'Juegos de mesa', museo: 'La Mesa Larga',
    descripcion: 'La luna jardín de Verdanza: selvas magenta, bosques violeta y mares turquesa. En La Mesa Larga siempre queda un sitio.',
    radio: 520, posicion: [0, -200, -6500], colores: ['#131a4a', '#3fa7a8', '#7a2f7d', '#c86fb0'], atmosfera: '#c9a8ff', ruta: '/juegos' },
  { id: 'thalassa', nombre: 'Thalassa', tipo: 'oceano', tema: 'Cine y series', museo: 'El Autocine del Fin del Mundo',
    descripcion: 'Un océano entero con tres islas y mucha nube. En una de ellas, el autocine proyecta para la playa y para quien mire desde el mar.',
    radio: 640, posicion: [13000, 2200, -21000], colores: ['#061a3d', '#1666a8', '#cdb88a', '#5f8f52'], atmosfera: '#8fd3ff', ruta: '/cine' },
  { id: 'gelida', nombre: 'Gélida', tipo: 'hielo', tema: 'Libros y manga', museo: 'La Biblioteca de Hielo',
    descripcion: 'Hielo hasta donde alcanza la vista y auroras que cantan. La Biblioteca de Hielo guarda los libros del capitán y una torre de tomos.',
    radio: 470, posicion: [-15500, -2600, -24000], colores: ['#cfe6ff', '#8fb6e8', '#3b6fb0', '#ffffff'], atmosfera: '#bfe3ff', ruta: '/libros' },
  { id: 'brasa-menor', nombre: 'Brasa Menor', tipo: 'lava', tema: 'Manga y cómic', museo: 'El Taller de Viñetas',
    descripcion: 'Corteza negra y ríos de lava. Entre volcanes, un archivo de tomos de manga y cómic.',
    radio: 400, posicion: [9500, -2400, 5200], colores: ['#1a0d0b', '#3a1f1a', '#ff6a1a', '#ffd27a'], atmosfera: '#ff7a3d', ruta: '/manga' },
  { id: 'nix-aurea', nombre: 'Nix Áurea', tipo: 'gas', tema: 'Música', museo: 'El Escenario Dorado',
    descripcion: 'Bandas de miel y unos anillos que se ven desde cualquier parte. El Escenario Dorado está montado y en silencio, esperando turno.',
    radio: 1500, posicion: [-7000, 4200, -46000], colores: ['#e8c48a', '#b3804a', '#f3e2bd', '#8a5a3a'], atmosfera: '#ffd9a0', anillos: true },
  { id: 'duna-violeta', nombre: 'Duna Violeta', tipo: 'desierto', tema: 'Rol', museo: 'La Cripta del Rol',
    descripcion: 'Dunas malvas bajo dos lunas, Crítico y Pifia. La Cripta guarda los noventa libros de rol del capitán, y la Caravana guarda la Cripta.',
    radio: 560, posicion: [-19500, 1400, 1500], colores: ['#6b4a8c', '#a77fb8', '#3a2652', '#e0b7d9'], atmosfera: '#d7a8ff', ruta: '/rol' },
  { id: 'lumen', nombre: 'Lumen', tipo: 'hielo', tema: 'Bitácora', museo: 'El Faro de la Bitácora',
    descripcion: 'Tan pálida que parece una luna. En la llanura hay un faro encendido, y dentro, todo lo que se ha escrito a bordo.',
    radio: 430, posicion: [23000, 3600, -6500], colores: ['#cfc3e8', '#a89fc4', '#5a5470', '#e4daf6'], atmosfera: '#b9a8e8', ruta: '/bitacora' },
  { id: 'carmesi', nombre: 'Carmesí', tipo: 'gas', tema: 'Videojuegos', museo: 'El Salón de Neón',
    descripcion: 'Nubes rosas y un anillo ancho. El Salón de Neón flota a media altura, con las máquinas encendidas aunque no haya nadie.',
    radio: 1250, posicion: [30000, -5200, -43000], colores: ['#d4648f', '#a3306e', '#f3c6dc', '#3d0f2a'], atmosfera: '#ff9ccf', anillos: true, ruta: '/videojuegos' },
];

const TIPOS = { oceano: 0, bosque: 1, hielo: 2, lava: 3, gas: 4, desierto: 5 };
const SUN_POS = new THREE.Vector3(62000, 26000, 24000);
const SUN_R = 2600;
const KM = 10; // 1 unidad = 10 km en el HUD
// suma luz sin tocar el alfa de la imagen, que marca dónde hay algo sólido y dónde solo cielo (lo usa el revelado)
const SUMA = { blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

/* ---------------------------------------------------------------------
   GLSL compartido
   --------------------------------------------------------------------- */
const NOISE = /* glsl */`
vec3 mod289(vec3 x){return x-floor(x*(1./289.))*289.;}
vec4 mod289(vec4 x){return x-floor(x*(1./289.))*289.;}
vec4 permute(vec4 x){return mod289(((x*34.)+1.)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1./6.,1./3.);const vec4 D=vec4(0.,.5,1.,2.);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.,i1.z,i2.z,1.))+i.y+vec4(0.,i1.y,i2.y,1.))+i.x+vec4(0.,i1.x,i2.x,1.));
  float n_=.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.+1.;vec4 s1=floor(b1)*2.+1.;vec4 sh=-step(h,vec4(0.));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.);m=m*m;
  return 42.*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
uniform int uCero;   // siempre 0: así Direct3D no despliega el bucle y compila en una fracción del tiempo
float fbm(vec3 p,int oct){float a=.5,s=0.;for(int i=uCero;i<oct;i++){s+=a*snoise(p);p=p*2.03+vec3(1.7,9.2,3.1);a*=.5;}return s;}
`;

const VS_WORLD = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vObj; varying vec3 vW; varying vec3 vN;
void main(){
  vObj=position; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal);
  gl_Position=projectionMatrix*(modelViewMatrix*vec4(position,1.));
  #include <logdepthbuf_vertex>
}`;

const FS_PLANET = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uSun,uC1,uC2,uC3,uC4,uAtm,uCenter; uniform float uType,uSeed,uTime,uR,uDetail;
varying vec3 vObj; varying vec3 vW; varying vec3 vN;
${NOISE}
void main(){
  #include <logdepthbuf_fragment>
  vec3 p=normalize(vObj); vec3 N=normalize(vW-uCenter); vec3 L=normalize(uSun-vW); vec3 V=normalize(cameraPosition-vW);
  float camD=length(cameraPosition-vW); int oct=int(clamp(6.+uDetail*3.-log2(max(camD/uR,.02))*.9,5.,9.));
  vec3 q=p*2.1+uSeed; float h=fbm(q,oct); float h2=fbm(q*3.7+4.,4);
  vec3 col; vec3 emis=vec3(0.); float spec=0.; float rough=24.;
  int t=int(uType+.5);
  if(t==0||t==1){
    float sea=t==0?.16:-.04; float land=smoothstep(sea,sea+.015,h);
    vec3 water=mix(uC1,uC2,smoothstep(sea-.35,sea,h));
    vec3 ground=mix(uC3,uC4,smoothstep(sea,sea+.45,h+h2*.15));
    if(t==0){ground=mix(uC3,uC4,smoothstep(sea+.02,sea+.12,h+h2*.1));}
    col=mix(water,ground,land);
    float lat=abs(p.y)+h2*.12; float ice=smoothstep(.78,.86,lat); col=mix(col,vec3(.92,.95,1.),ice);
    spec=(1.-land)*(1.-ice)*.45; rough=70.;
  } else if(t==2){
    col=mix(uC2,uC1,smoothstep(-.4,.4,h));
    float r=1.-abs(snoise(q*5.)); float r2=1.-abs(snoise(q*13.+2.));
    col=mix(col,uC3,smoothstep(.93,.985,r)*.85); col=mix(col,uC3*.9,smoothstep(.95,.99,r2)*.5);
    col=mix(col,uC4,smoothstep(.25,.6,h2)*.6); spec=.35; rough=30.;
  } else if(t==3){
    col=mix(uC1,uC2,smoothstep(-.5,.5,h)); float r=1.-abs(fbm(q*1.3,5)); float r2=1.-abs(snoise(q*9.));
    float lava=smoothstep(.86,.97,r)+smoothstep(.95,.99,r2)*.5;
    float pulse=.75+.25*sin(uTime*1.3+h*20.);
    emis=mix(uC3,uC4,smoothstep(.93,1.,r))*lava*pulse*2.2; col*=1.-lava*.6; spec=.12;
  } else if(t==4){
    float w=fbm(vec3(p.x*1.5,p.y*7.,p.z*1.5)+uSeed+vec3(uTime*.006,0.,0.),6);
    float b=p.y*9.+w*2.2; float s=sin(b)*.5+.5; float s2=sin(b*2.3+1.)*.5+.5;
    col=mix(mix(uC1,uC2,s),mix(uC3,uC4,s2),smoothstep(.2,.8,sin(b*.5)*.5+.5));
    vec3 sp=vec3(.6,-.25,.76); float st=length(p-normalize(sp)); col=mix(col,uC4*.8+vec3(.15,.02,0.),smoothstep(.16,.05,st+w*.04)*.85);
    spec=.05;
  } else {
    col=mix(uC1,uC2,smoothstep(-.35,.45,h));
    vec3 dd=normalize(vec3(.8,.2,.5)); float dune=sin(dot(p,dd)*140.+h2*14.)*.5+.5;
    col*=.86+.14*dune; col=mix(col,uC3,smoothstep(-.2,-.45,h)*.9); col=mix(col,uC4,smoothstep(.45,.7,h)*.6); spec=.08;
  }
  float nl=dot(N,L); float diff=smoothstep(-.12,.7,nl);
  vec3 lit=col*(.025+diff*1.15);
  vec3 Hh=L+V; Hh/=max(length(Hh),1e-4); lit+=vec3(1.,.95,.85)*pow(max(dot(N,Hh),0.),rough)*spec*smoothstep(0.,.2,nl);
  float fres=pow(clamp(1.-dot(N,V),0.,1.),3.); lit+=uAtm*fres*smoothstep(-.25,.5,nl)*.5;
  float alt=max(length(cameraPosition-uCenter)-uR,0.); float haze=smoothstep(uR*.02,0.,alt)*smoothstep(uR*.003,uR*.12,camD);
  lit=mix(lit,uAtm*(.06+diff*.45),haze*.28);
  gl_FragColor=vec4(lit+emis,1.);
}`;

const FS_CLOUDS = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uSun,uCenter; uniform float uTime,uSeed,uCov,uFade;
varying vec3 vObj; varying vec3 vW; varying vec3 vN;
${NOISE}
void main(){
  #include <logdepthbuf_fragment>
  vec3 p=normalize(vObj); vec3 N=normalize(vW-uCenter); vec3 L=normalize(uSun-vW);
  float c=fbm(p*3.+vec3(uTime*.005,uSeed,0.),6); c=smoothstep(.05-uCov,.55-uCov,c);
  float diff=smoothstep(-.1,.6,dot(N,L));
  gl_FragColor=vec4(vec3(1.)*(.03+diff),c*.85*uFade);
}`;

const VS_ATM = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vNV; varying vec3 vW;
void main(){ vNV=normalize(normalMatrix*normal); vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*(modelViewMatrix*vec4(position,1.));
  #include <logdepthbuf_vertex>
}`;
const FS_ATM = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uAtm,uSun,uCenter; uniform float uInside,uPow,uR,uRs;
varying vec3 vNV; varying vec3 vW;
void main(){
  #include <logdepthbuf_fragment>
  vec3 n=normalize(vW-uCenter); float lit=smoothstep(-.35,.55,dot(n,normalize(uSun-vW)));
  vec3 dir=normalize(vW-cameraPosition); vec3 oc=uCenter-cameraPosition; float t=max(dot(oc,dir),0.);
  float h=length(cameraPosition+dir*t-uCenter);
  float a=clamp((uRs-h)/(uRs-uR),0.,1.); float outer=pow(a,uPow)*1.35;
  vec3 up=normalize(cameraPosition-uCenter); float el=dot(dir,up);
  float sky=(.12+.55*pow(1.-clamp(el,0.,1.),4.))*.9;
  float i=mix(outer,sky,uInside);
  gl_FragColor=vec4(uAtm*i*lit,1.);
}`;

const FS_RING = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uSun,uCenter,uC1,uC2; uniform float uR,uIn,uOut;
varying vec3 vObj; varying vec3 vW; varying vec3 vN;
${NOISE}
void main(){
  #include <logdepthbuf_fragment>
  float r=length(vObj.xy); float t=(r-uIn)/(uOut-uIn);
  float b=snoise(vec3(t*38.,0.,1.))*.5+.5; float b2=snoise(vec3(t*140.,3.,1.))*.5+.5;
  float a=smoothstep(0.,.06,t)*smoothstep(1.,.85,t)*(.25+.75*b)*(.6+.4*b2); a*=1.-smoothstep(.55,.6,t)*smoothstep(.66,.61,t)*.9;
  vec3 col=mix(uC1,uC2,b2);
  vec3 L=normalize(uSun-vW); vec3 oc=vW-uCenter; float bq=dot(oc,L); float c=dot(oc,oc)-uR*uR; float sh=(bq<0.&&bq*bq-c>0.)?.08:1.;
  gl_FragColor=vec4(col*sh*.95,a*.9);
}`;

const VS_DIR = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec3 vDir;
void main(){ vDir=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  #include <logdepthbuf_vertex>
}`;
const FS_NEBULA = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
varying vec3 vDir;
${NOISE}
void main(){
  #include <logdepthbuf_fragment>
  vec3 d=normalize(vDir);
  float bz=dot(d,normalize(vec3(.35,1.,.15)))*3.2; float band=exp(-bz*bz);
  float n=fbm(d*2.2,6)*.5+.5; float n2=fbm(d*4.5+7.,5)*.5+.5; float n3=fbm(d*9.+2.,4);
  vec3 base=vec3(.012,.008,.03);
  vec3 purple=vec3(.30,.12,.55)*smoothstep(.45,.85,n)*(.35+band*.9);
  vec3 teal=vec3(.05,.22,.35)*smoothstep(.55,.9,n2)*(.25+band*.6);
  vec3 pink=vec3(.45,.10,.35)*smoothstep(.62,.92,n*n2*1.5)*.5;
  vec3 col=base+purple+teal+pink; col*=.8+.25*n3; col+=vec3(.6,.5,.85)*band*.05;
  gl_FragColor=vec4(col*2.2+vec3(.05,.04,.09),1.);
}`;

const VS_SIMPLE = /* glsl */`
#include <common>
#include <logdepthbuf_pars_vertex>
varying vec2 vUv; varying vec3 vNV; varying vec3 vPos;
void main(){ vUv=uv; vPos=position; vNV=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  #include <logdepthbuf_vertex>
}`;
const FS_FLAME = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uCore,uEdge; uniform float uTime,uPower; varying vec2 vUv; varying vec3 vNV;
void main(){
  #include <logdepthbuf_fragment>
  float t=clamp(vUv.y,0.,1.); float rim=pow(min(abs(vNV.z),1.),1.5);
  float flick=.85+.15*sin(uTime*60.+t*12.);
  float a=pow(t,1.6)*rim*flick*uPower;
  vec3 col=mix(uEdge,uCore,pow(t,3.));
  gl_FragColor=vec4(col*a*2.2,a);
}`;
const FS_BEAM = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform vec3 uColor; uniform float uTime,uFade; varying vec2 vUv; varying vec3 vNV;
void main(){
  #include <logdepthbuf_fragment>
  float t=clamp(vUv.y,0.,1.),z=min(abs(vNV.z),1.); float a=pow(1.-t,2.2)*z*z*(.6+.4*sin(uTime*2.-t*30.))*uFade;
  gl_FragColor=vec4(uColor*a*1.6,a);
}`;
const FS_HEAT = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uI,uTime; varying vec3 vNV; varying vec3 vPos;
${NOISE}
void main(){
  #include <logdepthbuf_fragment>
  float f=max(1.-abs(vNV.z),0.); f*=f; float front=smoothstep(.2,-1.,normalize(vPos).z);
  float n=snoise(vPos*1.2+vec3(0.,0.,uTime*8.))*.5+.5;
  float a=(f*.7+front*.6)*uI*(.5+.5*n);
  gl_FragColor=vec4(mix(vec3(1.,.35,.08),vec3(1.,.85,.5),front)*a*2.,a);
}`;
const FS_SUN = /* glsl */`
#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uTime; varying vec2 vUv; varying vec3 vNV; varying vec3 vPos;
${NOISE}
void main(){
  #include <logdepthbuf_fragment>
  float n=fbm(normalize(vPos)*4.+vec3(uTime*.02),5)*.5+.5; float limb=pow(abs(vNV.z),.45);
  vec3 col=mix(vec3(1.,.55,.25),vec3(1.,.92,.75),n)*limb*3.2;
  gl_FragColor=vec4(col,1.);
}`;

/* ---------------------------------------------------------------------
   Utilidades
   --------------------------------------------------------------------- */
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Temblor continuo entre -1 y 1: un número al azar en cada fotograma se ve como un parpadeo. */
const temblor = (t, k) => Math.sin(t * 61 + k * 2.1) * .5 + Math.sin(t * 97 + k * 4.7) * .3 + Math.sin(t * 151 + k * 1.3) * .2;
function hashStr(s) { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; }
function fmtDist(u) { const km = u * KM; return km >= 1e5 ? (km / 1e6).toFixed(2).replace('.', ',') + ' millones de km' : Math.round(km).toLocaleString('es-ES') + ' km'; }
function fmtTime(s) { if (!isFinite(s) || s > 5999) return '—'; s = Math.round(s); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function textSprite(lines, color) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d', DEL_PROCESADOR);
  const LETRAS = ['600 26px "JetBrains Mono", monospace', '700 44px "Orbitron", "Exo 2", sans-serif'];
  const pinta = () => {
    g.clearRect(0, 0, 512, 160); g.fillStyle = 'rgba(14,8,32,.72)'; g.strokeStyle = color; g.lineWidth = 3;
    g.beginPath(); g.roundRect(6, 6, 500, 148, 18); g.fill(); g.stroke();
    g.fillStyle = color; g.font = LETRAS[0]; g.textAlign = 'center'; g.fillText(lines[0], 256, 58);
    g.fillStyle = '#f1ebff'; g.font = LETRAS[1]; const cabe = Math.min(1, 460 / g.measureText(lines[1]).width);   // un nombre largo va más pequeño, no aplastado
    g.font = LETRAS[1].replace('44', Math.floor(44 * cabe)); g.fillText(lines[1], 256, 102 + 16 * cabe, 470);
  };
  pinta();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  if (document.fonts?.load && !LETRAS.every(l => document.fonts.check(l))) Promise.all(LETRAS.map(l => document.fonts.load(l))).then(f => { if (f.flat().length) { pinta(); t.needsUpdate = true; } }, () => {});
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  return s;
}
function glowTexture(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d', DEL_PROCESADOR);
  const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, inner); gr.addColorStop(.18, inner.replace(/[\d.]+\)$/, '.55)')); gr.addColorStop(1, outer);
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); return t;
}

/* ---------------------------------------------------------------------
   La nave
   --------------------------------------------------------------------- */
function buildShip() {
  const g = new THREE.Group();
  const hull = new THREE.MeshStandardMaterial({ color: 0xdcd5f7, metalness: .6, roughness: .32 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x6a58b0, metalness: .55, roughness: .38 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x241a46, metalness: .5, roughness: .55 });
  const accent = new THREE.MeshStandardMaterial({ color: 0x120a24, emissive: 0xb59bff, emissiveIntensity: 1.8 });
  const cyan = new THREE.MeshStandardMaterial({ color: 0x0a1420, emissive: 0x7fd6ff, emissiveIntensity: 1.6 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x150c33, metalness: .95, roughness: .06, emissive: 0x3d2c8c, emissiveIntensity: .55 });

  const prof = [[0, 0], [.18, .35], [.42, 1.1], [.66, 2.1], [.84, 3.3], [.92, 4.6], [.9, 5.8], [.78, 6.9], [.66, 7.5], [.5, 7.7]].map(([r, y]) => new THREE.Vector2(r, y));
  const fus = new THREE.LatheGeometry(prof, 40); fus.rotateX(Math.PI / 2); fus.translate(0, 0, -3.9); fus.scale(1, .68, 1);
  const body = new THREE.Mesh(fus, hull); g.add(body);
  const keel = new THREE.Mesh(new THREE.BoxGeometry(.5, .35, 5.2), dark); keel.position.set(0, -.5, .6); g.add(keel);
  const spine = new THREE.Mesh(new THREE.BoxGeometry(.32, .3, 4.2), dark); spine.position.set(0, .58, 1.4); g.add(spine);

  const canopyG = new THREE.SphereGeometry(.5, 32, 16); canopyG.scale(1, .62, 2.1);
  const canopy = new THREE.Mesh(canopyG, glass); canopy.position.set(0, .42, -1.55); g.add(canopy);

  // alas en flecha
  const ws = new THREE.Shape(); ws.moveTo(0, 0); ws.lineTo(3.9, 1.7); ws.lineTo(4.5, 2.7); ws.lineTo(4.4, 3.05); ws.lineTo(.6, 2.6); ws.lineTo(0, 2.4); ws.closePath();
  const wg = new THREE.ExtrudeGeometry(ws, { depth: .14, bevelEnabled: true, bevelThickness: .04, bevelSize: .04, bevelSegments: 1 });
  wg.rotateX(Math.PI / 2); wg.translate(0, .07, 0);
  const wingMat = dark.clone(); wingMat.side = THREE.DoubleSide;
  const wingStripG = new THREE.BoxGeometry(3.2, .05, .07);
  for (const s of [1, -1]) {
    const w = new THREE.Mesh(wg, wingMat); w.scale.x = s; w.position.set(.45 * s, -.18, -.2); w.rotation.z = s * .07; g.add(w);
    const st = new THREE.Mesh(wingStripG, accent); st.position.set(2.5 * s, -.08, 1.25); st.rotation.y = -s * .41; g.add(st);
    const fin = new THREE.Mesh(new THREE.BoxGeometry(.1, .9, 1.1), trim); fin.position.set(4.35 * s, .25, 2.6); fin.rotation.x = -.35; g.add(fin);
    const side = new THREE.Mesh(new THREE.BoxGeometry(.05, .08, 3.6), accent); side.position.set(.83 * s, .05, 1.2); g.add(side);
    for (let i = 0; i < 4; i++) { const win = new THREE.Mesh(new THREE.BoxGeometry(.04, .09, .18), cyan); win.position.set(.86 * s, .25, -.5 + i * .42); g.add(win); }
  }
  // cola
  const ts = new THREE.Shape(); ts.moveTo(0, 0); ts.lineTo(1.6, 0); ts.lineTo(1.9, 1.35); ts.lineTo(1.3, 1.4); ts.closePath();
  const tg = new THREE.ExtrudeGeometry(ts, { depth: .1, bevelEnabled: false }); tg.rotateY(-Math.PI / 2); tg.translate(.05, .3, 2.1);
  g.add(new THREE.Mesh(tg, trim));

  // motores
  const nozzles = [];
  const flameMat = new THREE.ShaderMaterial({ vertexShader: VS_SIMPLE, fragmentShader: FS_FLAME, transparent: true, depthWrite: false, ...SUMA,
    uniforms: { uCore: { value: new THREE.Color(1.2, 1.15, 1.4) }, uEdge: { value: new THREE.Color(.55, .3, 1.) }, uTime: { value: 0 }, uPower: { value: 1 } } });
  const flames = [];
  const engines = [[-1.35, -.12, 2.6, .44], [1.35, -.12, 2.6, .44], [0, .05, 3.55, .5]];
  for (const [x, y, z, r] of engines) {
    const nac = new THREE.Mesh(new THREE.CylinderGeometry(r * .9, r, 3.0, 24).rotateX(Math.PI / 2), x ? hull : dark); nac.position.set(x, y, z - .6); g.add(nac);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * .92, .07, 10, 32), accent); ring.position.set(x, y, z + .9); g.add(ring);
    const core = new THREE.Mesh(new THREE.CircleGeometry(r * .82, 24), cyan); core.position.set(x, y, z + .88); g.add(core);
    const fg = new THREE.CylinderGeometry(r * .78, r * .25, 4, 20, 1, true); fg.translate(0, -2, 0); fg.rotateX(-Math.PI / 2);
    // uv.y: 1 en la tobera, 0 en la punta
    const f = new THREE.Mesh(fg, flameMat); f.position.set(x, y, z + .92); f.renderOrder = 5; g.add(f); flames.push(f);
    nozzles.push(V(x, y, z + 1));
  }
  // luces de navegación
  const navL = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, .3, .3) })); navL.position.set(-4.45, -.05, 2.9); g.add(navL);
  const navR = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(.3, 4, .6) })); navR.position.set(4.45, -.05, 2.9); g.add(navR);
  const navT = new THREE.Mesh(new THREE.SphereGeometry(.08, 8, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 4, 4) })); navT.position.set(0, 1.72, 3.55); g.add(navT);

  // tren de aterrizaje
  const gear = new THREE.Group();
  for (const [x, z] of [[0, -2.2], [-1.4, 1.6], [1.4, 1.6]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, 1, 8), trim); leg.position.set(x, -.5, z); gear.add(leg);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(.22, .26, .08, 12), trim); foot.position.set(x, -1, z); gear.add(foot);
  }
  gear.position.y = -.45; gear.scale.y = .01; gear.visible = false; g.add(gear);

  // escudo térmico (entrada atmosférica)
  const heatG = new THREE.SphereGeometry(1, 32, 16); heatG.scale(5.4, 2.6, 6.2);
  const heatMat = new THREE.ShaderMaterial({ vertexShader: VS_SIMPLE, fragmentShader: FS_HEAT, transparent: true, depthWrite: false, ...SUMA, uniforms: { uI: { value: 0 }, uTime: { value: 0 } } });
  const heat = new THREE.Mesh(heatG, heatMat); heat.visible = false; heat.renderOrder = 6; g.add(heat);

  g.traverse(o => { if (o.isMesh) o.frustumCulled = false; });
  return { group: g, canopy, nozzles, flames, flameMat, nav: [navL, navR, navT], gear, heat, heatMat };
}

/* ---------------------------------------------------------------------
   Planetas
   --------------------------------------------------------------------- */
function buildPlanet(def, i, quality, esferas) {
  const R = def.radio || 500;
  const seed = hashStr(def.id || def.nombre || String(i)) * 100;
  const cols = (def.colores || ['#223', '#446', '#668', '#99a']).map(c => new THREE.Color(c));
  const atm = new THREE.Color(def.atmosfera || '#b59bff');
  const center = V(...(def.posicion || [i * 9000, 0, -9000 * (i + 1)]));
  const group = new THREE.Group(); group.position.copy(center);
  const tilt = new THREE.Group(); tilt.rotation.z = (seed % 1 - .5) * .5 + (def.tipo === 'gas' ? .25 : 0); group.add(tilt);
  const spin = new THREE.Group(); tilt.add(spin);
  const type = TIPOS[def.tipo] ?? 1;
  const mat = new THREE.ShaderMaterial({ vertexShader: VS_WORLD, fragmentShader: FS_PLANET, uniforms: {
    uSun: { value: SUN_POS }, uC1: { value: cols[0] }, uC2: { value: cols[1] }, uC3: { value: cols[2] }, uC4: { value: cols[3] }, uAtm: { value: atm },
    uCenter: { value: center }, uType: { value: type }, uSeed: { value: seed % 37 }, uTime: { value: 0 }, uR: { value: R }, uDetail: { value: quality === 'baja' ? 0 : 1 } } });
  const mesh = new THREE.Mesh(esferas.fina, mat); mesh.scale.setScalar(R); spin.add(mesh);
  let clouds = null;
  if (type <= 2) {
    const cm = new THREE.ShaderMaterial({ vertexShader: VS_WORLD, fragmentShader: FS_CLOUDS, transparent: true, depthWrite: false,
      uniforms: { uSun: { value: SUN_POS }, uCenter: { value: center }, uTime: { value: 0 }, uSeed: { value: seed % 11 }, uCov: { value: type === 2 ? -.12 : 0 }, uFade: { value: 1 } } });
    clouds = new THREE.Mesh(esferas.fina, cm); clouds.scale.setScalar(R * 1.012); clouds.renderOrder = 1; tilt.add(clouds);
  }
  const am = new THREE.ShaderMaterial({ vertexShader: VS_ATM, fragmentShader: FS_ATM, side: THREE.BackSide, transparent: true, depthWrite: false, ...SUMA,
    uniforms: { uAtm: { value: atm }, uSun: { value: SUN_POS }, uCenter: { value: center }, uInside: { value: 0 }, uPow: { value: type === 4 ? 3 : 2.2 }, uR: { value: R * .985 }, uRs: { value: R * (type === 4 ? 1.06 : 1.13) } } });
  const atmo = new THREE.Mesh(esferas.aire, am); atmo.scale.setScalar(R * (type === 4 ? 1.06 : 1.13)); atmo.renderOrder = 2; group.add(atmo);
  let ring = null;
  if (def.anillos) {
    const rIn = R * 1.45, rOut = R * 2.5;
    const rm = new THREE.ShaderMaterial({ vertexShader: VS_WORLD, fragmentShader: FS_RING, side: THREE.DoubleSide, transparent: true, depthWrite: false,
      uniforms: { uSun: { value: SUN_POS }, uCenter: { value: center }, uC1: { value: cols[0] }, uC2: { value: cols[2] }, uR: { value: R }, uIn: { value: rIn }, uOut: { value: rOut } } });
    ring = new THREE.Mesh(new THREE.RingGeometry(rIn, rOut, 256, 4), rm); ring.rotation.x = Math.PI / 2 - .12; tilt.add(ring);
  }

  // Lugar de aterrizaje: en la cara iluminada, algo por encima del ecuador
  const toSun = SUN_POS.clone().sub(center).normalize();
  const siteW = toSun.clone().add(V(-.45, .35, .55)).normalize();
  group.updateMatrixWorld(true);
  const siteL = spin.worldToLocal(center.clone().add(siteW)).normalize();
  const museum = buildMuseum(def, atm, R, type);
  museum.position.copy(siteL).multiplyScalar(R * (type === 4 ? 1.0 : 1));
  museum.quaternion.setFromUnitVectors(V(0, 1, 0), siteL);
  spin.add(museum);
  return { def, R, center, group, spin, mesh, mat, clouds, atmo, ring, siteL, museum, type, rotSpeed: (type === 4 ? .006 : .0035) * (seed % 2 > 1 ? 1 : -1), spinOn: true };
}

function buildMuseum(def, atm, R, type) {
  const todo = new THREE.Group(), m = new THREE.Group(); todo.add(m);   // m: lo que solo se ve de cerca
  const accent = new THREE.Color(def.atmosfera || '#b59bff');
  const metal = new THREE.MeshStandardMaterial({ color: 0x2a2148, metalness: .7, roughness: .35 });
  const light = new THREE.MeshStandardMaterial({ color: 0x0b0718, emissive: accent, emissiveIntensity: 3 });
  const cy = new THREE.MeshBasicMaterial({ color: new THREE.Color(.6, 2.2, 3) });
  if (type === 4) {
    // estación flotante en las nubes del gigante gaseoso
    const disk = new THREE.Mesh(new THREE.CylinderGeometry(18, 12, 4, 48), metal); disk.position.y = 10; m.add(disk);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(3, 1.5, 20, 16), metal); stem.position.y = -2; m.add(stem);
    todo.userData.padH = 12.2;
  } else {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(15, 16.5, 2.4, 48), metal); pad.position.y = -.6; m.add(pad);
    todo.userData.padH = .62;
  }
  const h = todo.userData.padH;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(13.2, .22, 8, 64), light); ring.rotation.x = Math.PI / 2; ring.position.y = h + .02; m.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(6, .12, 8, 48), light); ring2.rotation.x = Math.PI / 2; ring2.position.y = h + .02; m.add(ring2);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; const b = new THREE.Mesh(new THREE.SphereGeometry(.28, 8, 6), cy); b.position.set(Math.cos(a) * 14.8, h + .15, Math.sin(a) * 14.8); m.add(b); }
  const domeMat = new THREE.MeshStandardMaterial({ color: 0x1a1236, metalness: .9, roughness: .12, emissive: accent, emissiveIntensity: .35, transparent: true, opacity: .92 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), domeMat); dome.position.set(30, h - 1.6, -6); m.add(dome);
  const domeRing = new THREE.Mesh(new THREE.TorusGeometry(10.05, .3, 8, 64), light); domeRing.rotation.x = Math.PI / 2; domeRing.position.set(30, h - .4, -6); m.add(domeRing);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(8, .5, 3), metal); bridge.position.set(18.5, h - .3, -3); bridge.rotation.y = .3; m.add(bridge);
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(.45, .8, 24, 10), new THREE.MeshStandardMaterial({ color: 0x8a7cc4, metalness: .6, roughness: .35 })); tower.position.set(44, h + 11, -16); m.add(tower);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(.9, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3, 5) })); beacon.position.set(44, h + 23.5, -16); m.add(beacon);
  const sign = textSprite(['MUSEO · ' + (def.tema || '').toUpperCase(), def.museo || def.nombre], '#' + accent.getHexString());
  sign.scale.set(26, 8.1, 1); sign.position.set(30, h + 16, -6); m.add(sign);
  // pilar de luz visible desde órbita
  const beamH = R * .9;
  const beamMat = new THREE.ShaderMaterial({ vertexShader: VS_SIMPLE, fragmentShader: FS_BEAM, transparent: true, depthWrite: false, ...SUMA, side: THREE.DoubleSide,
    uniforms: { uColor: { value: accent }, uTime: { value: 0 }, uFade: { value: 1 } } });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, beamH, 24, 1, true), beamMat); beam.position.set(30, h + beamH / 2, -6); todo.add(beam);
  Object.assign(todo.userData, { beacon, beamMat, detalle: m, luz: accent });
  return todo;
}

/* ---------------------------------------------------------------------
   HUD (DOM superpuesto, estilos con prefijo .vl-)
   --------------------------------------------------------------------- */
// Lo difuso, ya dibujado (paseo-espacial/pruebas/dibujos/dibujos.py): cada sombra, filtro o degradado es un programa que el navegador prepara al pintarlo por primera vez, con la imagen parada.
const DIB = {
  halo: 'iVBORw0KGgoAAAANSUhEUgAAABwAAAAcCAYAAAByDd+UAAABu0lEQVR42sWW626DMAyFT7pQtrJq7y/tRfZcVVsgkOyPPZ25DpRt6iJZUOLyYce38PFe8MgVN+gGEW8VkV8DQ0U8mJXNwABgZ8RCGZCNlC1AhjyRMBgGNJMEer4KZFAkaQwYBpQATCQgnSowGNheQC3dRwOcBDYCGGjPDahYOTOFtQCeSVqyFGTZAKCX570D+zrTuGBdI5ADgE6uLwJl4ADgKvpsOQdPuQeo1nUAjiKdPGvkP0ksOtNH2AD6FjzR5JsCG3GpWngE8CbXgwFe6D3q4kRBNNP7S3QSnKGtuLEjaCcfAwkUhU90lj1Fc/CAnpWRoHyWrwaoll4pqKIDrKZFcJK+ITdr9Ora075XIIJN8n/tFqVSrhIl90j6+lv3bWTeFPJYgc1UQTQQLhQgfIZn2etFl6Mz1ypNcYCJkvpMuslJi5PoXAk6LyW+Bxvlq7mUTVRVbOKfyNKxAr1xKbtzMJ1By1ittF0ErK61bsUacEeFOJM1S8VbJW0BBqefzQRca096P3nd30sL26UZuKUBz96o4XX8vOLme0aMvGXEgBPO2VT9Px+iYDp1fsSYaOeRhwzCP3rp0voETx4a10++bNcAAAAASUVORK5CYII=',
  cian: 'iVBORw0KGgoAAAANSUhEUgAAABwAAAAcCAYAAAByDd+UAAABuklEQVR42sWW626DMAyFT7pQtrJqj7yH3SNUbYFAsj/2dOY6ULapi2RBicuHHd/C+0fBI1fcoBtEvFVEfg0MFfFgVjYDA4CdEQtlQDZStgAZ8kTCYBjQTBLo+SqQQZGkMWAYUAIwkYB0qsBgYHsBtXQfDXAS2AhgoD03oGLlzBTWAngmaclSkGUDgF6e9w7s60zjgnWNQA4AOrm+CJSBA4Cr6LPlHDzlHqBa1wE4inTyrJH/JLHoTB9hA+hb8ESTbwpsxKVq4RHAm1wPBnih96iLEwXRTO8v0Ulwhrbixo6gnXwMJFAUPtFZ9hTNwQN6VkaC8lm+GqBaeqWgig6wmhbBSfqG3KzRq2tP+16BCDbJ/7VblEq5SpTcI+nrb923kXlTyGMFNlMF0UC4UIDwGZ5lrxddjs5cqzTFASZK6jPpJictTqJzJei8lPgebJSv5lI2UVWxiX8iS8cK9Mal7M7BdAYtY7XSdhGwuta6FWvAHRXiTNYsFW+VtAUYnH42E3CtPen95HV/Ly1sl2bglgY8e6OG1/HzipvvGTHylhEDTjhnU/X/fIiC6dT5EWOinUceMgj/6KVL6xPvdhrk24/IuAAAAABJRU5ErkJggg==',
  marco: 'iVBORw0KGgoAAAANSUhEUgAAACUAAAAlCAYAAADFniADAAACEklEQVR42u2YTY6DMAyF7TRDd72/NOeYs1VDIZ5NLD1Zdn5Kq7KYSBaFkvDh2PEL/PMtdLaW6ITtlFD5iT5sjq0m5vhSKAThAThxjsOAeRBILZlzNveJAUMro2B5IOYUJjnn3PCUghTzG8+noRDgYiw1wMSB2MGoXksRWO5MmQJlxxDOTh/CbGAIX5wpD6E8oC8iWupRTcEwvjCGFOgBxiPZ2fIUQi1EdK2/NyK6O8Hr9efadwGPRsHf9VRyPJWJ6LdC7TCgmIFttqrXrjClBeJKep6y6Y5QGBu7yST1ADsvpv9fYJwdYoxtbPWmLwHU3WRRMd6yL4bXmYhWIrpBfKWoKuTOQolT6KV5D0rP9T6btdOesmDeItiCsoAlAKLRQCentEjHolUdjR0gni0ztqM0HhhBkZnKrsJIHRgKyshMk8ZYPAMlwRuP6qjoBcUZe1oltNwfBaonbXhG9OUOCJYCDqwHxU4WNkVfbnhIzJqUTOmQxvRGGqy16IZQEgBtQengQSgF2wIwGfWUdlT5sTilgwdqnwrDpY6zOXVz2FNWEy2gHHlCJaBIXMFbMuMpb+q0gF7rQ9ZJPZVhnEhlDE/fbrKsVMVwm1SeKxytHptaEopzHR/0jEbfApE4vSR43nsc2M3ss0sCmd0GboMEsvFj+z67DSov2iHL0R2yV3ZO8S2BGgvkR7+6HH7Q/5e8d7Q/NO1eapZJeeYAAAAASUVORK5CYII=',
  flecha: 'iVBORw0KGgoAAAANSUhEUgAAAHAAAABsCAYAAACy9DarAAAJM0lEQVR42u2dza7VNhDH/3ZyNoAECxBFFRJig1TKoovuECsEVKgSrXSpVITo4uquUNUFi255jj5G1afoK3HtLq6PiFyPPeOP2LnEUnRyzsmH41/+45lJ4qh//rLYy3aL3ptgB7iXHeBedoA7wL3sAPeyA9zLDnAHuJftlPkSHIMqXN/uALcFLLU9uwMcHxp3X3YHuB1wsf3bHeB64FLr2ssEct44PFVp+1awrt0BlsFQjfdtt6TGeUPwVAOotgDQEGqcNwxONVYeB2R3Nc4Dw1MrwLQMmFyQ9ksCqArBqQoQbSSIVxkgu0CcB4dX+p0LjwJHgRwG4rwReJz5Wv2iJUAOCXEeEJ5kXhXEj5YBTwmgdoE4d4bHUV3sN4kabYEKFQFOJcIRexkA1oAn/eSEDJwGXi6nMkxqc4jzYPA4nyUQKShKAJU6AbpAHCETw4XFmU+dOKG+zDIUhkLgm1QgR30peNLvXAWGwHGckxTE1VU4Dw6P+k0JlWgjAJfzNrNf7AZxHggeBxYHZMqEIgKOmkqdnGYQe4QRufB0BsiU+YxNJiPMUExTPCxAVRmejnzXlQEab14nYOZCrAp2XsF0clVJwdPM33IBmkXDm8AyR5gmsj0plGoQ506mk6u6JTBNQNRMFVLqUwtQyvtcwtMZatxMHCg1nRxnRQcAcoD6JwkIr9METN8Sng/eMNW9qintkczmOCo6AlAT/4e2973b578B5WlPYSoAzw9BYuZUmqYbRoFc9cWWVUxYKZD+9Kfbxy8Rx8UkTioflg8xpqzmKpxXVB2YCqSmiZinlPgjgAdunz8B+DvguBhvOifMLwIQU33tKuk23Vh9EICjYE7eNHvzoekGgLPFvs/cb9TyoW1P3okijUtL22sVgJI+LwUzproQRH86LD5/BXBnsb877reDtywFcvL2zTXZoWMshtQKoPTmo5CbryOqCylw2dAUxBsAXgfq9tr9F4MXAhmqU0iJIGCqlirUDRSXGy7ohOmkFHjwpt8BXAvU75r7z18+pkDKlKaUmAKpeiuw9IZciQOTMp1LkF8DeBap0zO3zCGxrRA4zQRXu71W7wMl6ouFEH4/lDKdM4APjPp9YPSDc6D/5caeXBV2U2DJjbcSeDEPNGQ6vwPwiFH/R27ZkCmdBM6MEiqxSV+oV1QfAg5MCh7XA50BnArqeco0nxNRJyqtF8s4NVGhrgytZt/H7f8OAJ4CuCeo8z23zqGwHyztC9XaAFWm+jgXbXVG8H4AcB3AScaxn7h1DxlBvc48Rmk7dg3kY0E9N++ZAjkBeAngVkadbrl1JyE4TkK9afDeMpWWykbUcmSOjXwdwIuC+r9w25iE2RhuKk2h3gM5xQBzzCcqwaNAvgVwpeD4r7htxMCVQkRLM6pXMp+SC7apdNoR3m0AjyvU77HbVsx0TgnTKXVmhsyFxhLWqSQ25ZHGUltnFdvhjJlG0+DfWIVEonvVXGiJ+eT0hdyr70eo3+Dztb4a5YHbpsRhSd0Vxz2hi8yoXsl8ctNqmhFeaABvGtT1TaSvK7k/VY1oQqVpIcmV+ZQCngC426At7rpt59y6kfPwaRUzqhsqLwYxpMrU2a4BXAXwquEJ/crtQwvqxX0+Q42kwJr9HzdLowD8AOBmQ4A33T44iercGLBqblRnmMuaXionTjwudxXA8xXCnuduX9x6SY+1VuqyayqN81yfv8y7wqBdEty/E9aNOrbhU2kSL1Qa9Pt5yydYrzwJ5FdVwfFsDqD0FoLY8hbAe6xf3oM3TlrO8XYF2KIi/hO0y+/fAnjYAeBDt2+qXrbTiV9dgaoxyFP0K6eNwakeCmwBawlsOT0FcL9jHe+7OqQeu+42UoXuBC42uMBx/iouLvX0Lm9dXbj13hxAK+jTYqNF+A+d/IyLyzy9y21XF4P/P4rNOS5uO60G0GYuyx1gwLgz/gTjlBNXJwPeiBa2Qnt1N6GcM45qhD8Qvj2+V7nm6sQZhqSJ0nr2gTbRf/jP6X2Fi5uNRisvXd2WdbWJ/rB5n6gbwZIqbgnxI8YtHxPwUoqsDnWuAIwzKCoFzL/iYAD8hvBzCtSt78uLsKHb+/zGWzoj54vP4/Qp8vkJ9NO9lqFIFPaR1QGGQIZ+546MdGz4c8STwst1Jnx+bl0trAr16LMPIAbRnwxTgZRDU71fnAvg5Ko0pkLlQaTO2NAYLrGbay1ThSYC0UQmyoTaCsJoosCY4kLpotAYLSoAkbPfpeqmxfo5CkxBPBco0TAcGltbkXND8xmK/3wVHBvaJPKDlgEvdJtDzCM2DIiGAHceMMXSkQ6rmNGaw4yEnBhfhQrxUQEpeBM+D87jD9ITun8lpsDQwHYmACcGNWU+U+OQrj7YHfWWEyVYNtSInJBkCU8vti8ZMQLMGNQGIKW+p2JCjuKyg//aXmhMhX4/FBvOMdWPpAa7kwJMDf7DcV64saGtqcKacaDUyfH7wViD5zyPwB2tkOoTTeI3k3BeStTXBCDHWZEML+WHAYYA5zeyHzrUHvDVRIBaAp40yV3NuWnlhaZMaQjicnmN8HieOhA2SG9lp0yzScCkgElNZ1cvlKtCCUjjpdKU57nqgLpVIAkA1Bv03AjnJeCqhhYtUmm5g4AbQk2WmJcMbxVLLKfUKHFUqPxn6XXCqgAt8l5vw4EYgqkIgBCqL6VCgP8aglJ41QL7VoE8BTME0UL2qFbpq3cgAIhMYKskslvlQlXCrHK3zXndDioBpPpFDlSpuRwmF1oCUfICRsmbyyQmlAMRQqWtCq+2Cc2FGHtTGJXlKX2DpwQkF1YuvCEzMVQIUfKePsopqgkQGaA4aTLLrEcXBXIhchyaEo+2BCAHRK7SmsFrFQfmBPdSRQK899jWAsmN5VaFt1YYQUFEJsjUtnLB5cDMTZMN+fIrDkRUAhm75sgNI0qB5uY3h39/IPcWCw5ICqZqdIbbyr81hbdWGFGqoqbv3xM0cukJs6l36HL7ppjZo/7jPvZcozFt420MDVCixhRwy4RlGyivZB+bewVriRolzsgqjVOwr9Xqtub7A3Ncfq7yesLqdVJ1AVgau0kbSa3UsN2eke8FUGouR2xYiwHKjHFKa5iXBtqoAHv3fcPD2hLAnAZVlxHQZQL4RQCRFo29bLr8B++z81cgraexAAAAAElFTkSuQmCC',
  barra: 'iVBORw0KGgoAAAANSUhEUgAAAPAAAAAMCAYAAABcBTDwAAAA5klEQVR42u3Y0Y2CQBRG4TMTC9hSsAQqoYB9wUqkBSqxBUuhg9kHhgdXRaPEeJPzJYSEYWbCDX9uIB1/CyRmiR7ogIYEZb62jF2e18bquTxxz815b+y5Ov/BOuWFve7O/0Cdrur1zDob1OnieT9Yp9X5W9dpw/eyvLHnv+c9AyOJYRnb1dt+gBPQIOlbNfXogBaYch0wvFKsIJ8AMtAbXilkiPtc27GkeLps95XiduFsDaS4MvOvaUnxnDMwWgcppDEDg11Yitd9gWH5Bm4NsRQqvO3yDQwwAXvgYJClrw7uoWZ1AvgDcZkpIU7BB4sAAAAASUVORK5CYII=',
  poca: 'iVBORw0KGgoAAAANSUhEUgAAAPAAAAAMCAYAAABcBTDwAAAA8ElEQVR42u3Xwa2CQBRG4cPEAixFS6AS9q60DVe0QCW2QCl0MC4cEs17wmBceJPzJSbihDthbv5cafLpCgANAGfIHQ0HZg1P8uv1n+/5n3sW1qpr5zf31NRe2Xexdl541op93z7rWu2KfT86x7XaX+rR5tobelTbv096tKn2xh7V9m+59gh5APr5911Z2gM3eAqupF9zKJ8OaIEplQXDK8UK8g0gPf42G14pYIjPqYxjSfF0yekrxZ3CyTOQ4krA6DFIIY0JGDwHKaQhAb1TWIo3fYF+fgduDbEUKrzt/A4MMAFH4GKQpZ8O7qVkdQK4A44lOOl/l1EjAAAAAElFTkSuQmCC',
  destello: 'iVBORw0KGgoAAAANSUhEUgAAADAAAAAwCAYAAABXAvmHAAAE9klEQVR42u1Z23LjKBA9QAOSMvOjecjH5CE/OhNJ3PcBZGOCbHm92ZrNhqpT8kW0+tAXuhHwPb7HQ4N9luC3l8Qq+en5laU/lkBRlgCIAl5knwgURAChwP8TpNiDihMAWdAS4M3tsSUAwAFwz6/M/6sE3l6SAKABqIYAHSTgawIALADz/MrCpxN4e0m6KL9BdqzAKzdC5T6xXf0Cs+H5lZlPIVD8fAQwFMWHYgFVWeJeArbCWkisAJaj8cEOKs+L8huBoSLSEqAbBHyHwKb4hqWQiA8TKCs/FeWnonhtiV4s3CJw4fv1ypfrXD7PtyxBBwwwVsqPHUu0sVBno5pA6Pi/adyONYuaCpm/Z4ESsE9F+RrjjhXUQQJ2Z/WXonCN92uBzW6kyqcGLYk6Hk6xIAhCEDjjWX6KSMEjBo/Q+H7r9xeK19hLsddcSFfZpsbYwQAGrUdIpUEkITiB80IgRqToEb1DsAbeLFBIMI3r9LJVvWfMhy1QdtgfBU/VtWsJqTAMT1CqEBASJERjgYAYHLw18HaBW99hnb258r+r6+/ejr1ngXpz2lxDN1YZAYxqwDj+hB4mKD1CSQUpJEgQBGOFQEIKHiE4eKnhNgstv8DserHy7S6tiqttutwmUNJmj4Bq3UoqDONP6OkHtJ6g1QAtNSRJSCEgGgsE7+CEAXFxdq8UkZzdVb5Oz/LtJa1tWqWduNggO8iCGfTwBDVMUHqCHiYMhYAiCckJxFmuh2JCjB7eO5AQEG1sOIeA1F3xts6iQu4qgS0F0g4ZBUDpEVKNkHqEUkNefTVikBpaSihOIM4LgZgJcIJl599SDDmwtYE384cVb5+/6XWYgLhGRmmQ0iCpIKWGlBpKamilMZCCEgRVEwj+rHyKiCHkmFAaTmmQma8qXeNmEPMrEACEIAiSEELmjEMy+72UUKSgpMJAEpqLLD8GeF8pHz08SXgh4cp8IQgi+A/9RA8flO21gbcIcE7gQoALghACghOIE0gQFEloUhikwiQVJiqEBBXXohwLZW6WRWf5V57Pio67FmhrEdYD42Cc5ytj5TsD57xAgISAIoURyGEZBfzpf5b3iNPcImvveR19UtcC/8XRWiDV7KrvF0gRKcZ8Tal8T4gxFgT4EGBhs5AQYGOAP/2fEC/mFll7z7ui36UFyiZR1yMtAoAQPGL0iCHkAi0EhOjho4cPHtY7GG+xOovZWczeYvUOJnjY030BoczNsvxF/bP3/HRkI4sHCATvchoMDt47OO9ATZ6PbRr1FtY52HK/q+aHUqneIhCPpNHQgW/grMmFmdS5PCilwznPUw7aeiNzDtYZGGdgnYFz9iynbFDtc3q6HCbwQem6ljcL1Kl0vqxttl23V0o4Z2DtCmNXGLPA2gXOLBc9grtB5iaBntKuJYAEs75/rPtDQCAJv1fMOQNnVxgzw6wz7PqeZXUIuB0yh/qBseoHfjS9wUVfcG857SycWWDXGXb5BWPXUz/w3ukFLvD8ypaj/cDHFT834BdNuF3zCm8dl9K5PLizoVmqc6ENPYvc1RNPnW5sqq6PtJSuuE1NoLbE3HZlz69svrcnNp2qcO+8JyDBmRnKzA819UvzW22V/9mxSuNK0ycebJmOFU5E9lznnpO5pXNaljoHtZ9xtLh8H+5+ieP1L/GC48u8YvoSL/m+zGvWP+FF9/f4Hg+OvwA5SiicWHM6lgAAAABJRU5ErkJggg==',
};
const img = k => `url(data:image/png;base64,${DIB[k]})`;

const CSS = `
.vl-root{position:absolute;inset:0;pointer-events:none;font-family:"Exo 2",system-ui,sans-serif;color:#e9e2ff;overflow:hidden;z-index:6;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;
  --vl-t:calc(14px + env(safe-area-inset-top,0px));--vl-b:calc(16px + env(safe-area-inset-bottom,0px));--vl-l:max(16px,env(safe-area-inset-left,0px));--vl-r:max(16px,env(safe-area-inset-right,0px));
  --vl-mono:var(--f-mono,"JetBrains Mono",ui-monospace,Menlo,Consolas,monospace);--vl-rad:150px;--vl-salida:0px}
.vl-root.vl-con-salida{--vl-salida:48px}   /* sitio, arriba a la derecha, para el «Volver a la nave» de quien abre el vuelo */
.vl-root.vl-con-salida.vl-tactil{--vl-salida:52px}
.vl-root.vl-fixed{position:fixed}
.vl-root *{box-sizing:border-box}
/* El filete de los paneles es un outline, no un borde: con un borde translúcido, un fondo y esquinas redondas, el navegador pinta cada caja en una imagen aparte y con cuatro muestras. */
.vl-panel{background:rgba(14,9,30,.74);outline:1px solid var(--line,rgba(170,140,255,.28));outline-offset:-1px;border-radius:10px}
.vl-eb{font:600 10px "JetBrains Mono",ui-monospace,monospace;letter-spacing:.22em;text-transform:uppercase;color:#a99cd6}
.vl-mono{font-family:"JetBrains Mono",ui-monospace,monospace}
.vl-root .vl-tl{position:absolute;top:var(--vl-t);left:var(--vl-l);padding:10px 14px}
.vl-tl .vl-nm{font:700 16px "Orbitron","Exo 2",sans-serif;letter-spacing:.06em;margin-top:3px;white-space:nowrap}
/* conmutadores: las mismas píldoras del paseo espacial */
.vl-mandos{position:absolute;top:calc(var(--vl-t) + 70px);left:calc(var(--vl-l) + 4px);display:flex;flex-direction:column;align-items:flex-start;gap:8px}
.vl-chip{all:unset;box-sizing:border-box;position:relative;pointer-events:auto;cursor:pointer;-webkit-tap-highlight-color:transparent;display:inline-flex;align-items:center;gap:8px;font:400 10px/1 var(--vl-mono);letter-spacing:.12em;text-transform:uppercase;white-space:nowrap;
  color:rgba(190,180,220,.82);text-shadow:0 1px 6px rgba(4,2,12,.8);transition:color .3s}
.vl-chip:hover,.vl-chip.vl-on{color:#efe9ff}
.vl-chip:focus-visible{outline:1px solid #7fd6ff;outline-offset:4px;border-radius:4px}
.vl-chip em{font-style:normal}
.vl-chip i{width:7px;height:7px;border-radius:50%;border:1px solid currentColor;transition:background .3s}
.vl-chip.vl-on i{position:relative;background:#b59bff;border-color:#b59bff}
.vl-chip.vl-on i::before,.vl-cross:before{content:"";position:absolute;left:50%;top:50%;width:24px;height:24px;margin:-12px 0 0 -12px;background:${img('halo')} 0 0/100% 100% no-repeat;opacity:.7;pointer-events:none}
.vl-chip kbd,.vl-cab kbd{display:inline-grid;place-items:center;min-width:17px;height:17px;padding:0 4px;border-radius:4px;outline:1px solid rgba(196,172,255,.38);outline-offset:-1px;background:rgba(16,9,34,.45);font:500 10px/1 var(--vl-mono);letter-spacing:0;text-transform:none;color:#efe9ff}
.vl-solo-t{display:none}
.vl-tactil .vl-solo-t{display:block}.vl-tactil .vl-chip.vl-solo-t{display:inline-flex}
.vl-tactil .vl-solo-r,.vl-tactil kbd{display:none!important}
.vl-tactil .vl-mandos{left:var(--vl-l);gap:10px}
.vl-tactil .vl-chip{gap:7px;height:32px;padding:0 11px;border-radius:999px;outline:1px solid rgba(196,172,255,.17);outline-offset:-1px;background:rgba(16,9,34,.6);color:#cbc1e8;text-shadow:none}
.vl-tactil .vl-chip::after{content:"";position:absolute;inset:-6px -3px}
.vl-tactil .vl-chip.vl-on{color:#efe9ff;outline-color:rgba(196,172,255,.36)}
.vl-tactil .vl-chip:active{background:rgba(130,90,230,.4)}
/* objetivo: pulsarlo pasa al siguiente */
.vl-root .vl-tr{position:absolute;top:calc(var(--vl-t) + var(--vl-salida));right:var(--vl-r);padding:10px 14px;width:250px;pointer-events:auto;cursor:pointer;-webkit-tap-highlight-color:transparent;transition:opacity .6s,outline-color .25s,background .15s}
.vl-root .vl-tr:hover{outline-color:#b59bff}
.vl-root .vl-tr:focus-visible{outline:2px solid #7fd6ff;outline-offset:2px}
.vl-tactil .vl-tr:active{background:rgba(70,48,140,.75)}
.vl-cab{display:flex;align-items:center;justify-content:space-between;min-height:13px}
.vl-cab kbd{margin:-2px 0}
.vl-tactil .vl-cab::after{content:"";width:7px;height:7px;margin-right:2px;border:solid #7fd6ff;border-width:1.5px 1.5px 0 0;transform:rotate(45deg)}
.vl-root .vl-tr .vl-tn{font:700 18px "Orbitron","Exo 2",sans-serif;letter-spacing:.04em;margin:3px 0 2px}
.vl-tr .vl-tt{font:400 13px "Exo 2",sans-serif;color:#cbbff0}
.vl-tr .vl-row{display:flex;justify-content:space-between;font:400 12px "JetBrains Mono",monospace;color:#a99cd6;margin-top:6px}
.vl-tr .vl-row b{color:#e9e2ff;font-weight:600;white-space:nowrap}
.vl-root .vl-bc{position:absolute;left:50%;bottom:var(--vl-b);transform:translateX(-50%);display:flex;gap:18px;align-items:flex-end;padding:10px 18px}
.vl-root .vl-spd{text-align:center;min-width:120px}
.vl-root .vl-spd .vl-big{font:700 30px "Orbitron",sans-serif;letter-spacing:.02em;line-height:1;font-variant-numeric:tabular-nums}
.vl-spd .vl-u{font:500 10px "JetBrains Mono",monospace;color:#a99cd6;letter-spacing:.18em}
.vl-root .vl-bar{width:120px}
.vl-bar .vl-track{height:6px;border-radius:3px;background:rgba(170,140,255,.18);margin-top:6px}
.vl-bar .vl-fill{height:100%;width:100%;transform:scaleX(.5);transform-origin:0 50%;background:${img('barra')} 0 0/100% 100% no-repeat}
.vl-bar .vl-fill.vl-poca{background-image:${img('poca')}}
.vl-root .vl-radar{position:absolute;right:var(--vl-r);bottom:var(--vl-b);padding:8px}
.vl-radar canvas{display:block;width:var(--vl-rad)!important;height:var(--vl-rad)!important}   /* hay anfitriones que estiran todos los lienzos */
.vl-help{position:absolute;left:var(--vl-l);bottom:var(--vl-b);padding:9px 12px;font:400 11px "JetBrains Mono",monospace;color:#a99cd6;line-height:1.75;letter-spacing:.02em}
.vl-help b{color:#e9e2ff;font-weight:600;display:inline-block;min-width:58px}
.vl-cross{position:absolute;left:50%;top:50%;width:34px;height:34px;margin:-17px 0 0 -17px;border:1.5px solid rgba(233,226,255,.55);border-radius:50%}
.vl-cross:after{content:"";position:absolute;left:50%;top:50%;width:4px;height:4px;margin:-2px;border-radius:50%;background:#e9e2ff}
.vl-stick{position:absolute;left:50%;top:50%;width:10px;height:10px;margin:-5px 0 0 -5px;border:1.5px solid #7fd6ff;border-radius:50%}
.vl-stick::before{content:"";position:absolute;inset:-9.5px;background:${img('cian')} 0 0/100% 100% no-repeat;opacity:.8}
.vl-stickline{position:absolute;left:50%;top:50%;width:100px;height:1.5px;background:linear-gradient(90deg,rgba(127,214,255,.0),rgba(127,214,255,.5));transform-origin:0 50%}
.vl-mk{position:absolute;left:0;top:0;transform:translate(-50%,-50%);font:500 11px "JetBrains Mono",monospace;color:#cbbff0;white-space:nowrap;text-align:center;will-change:transform;transition:opacity .25s}
.vl-mk .vl-d{width:9px;height:9px;border:1.5px solid currentColor;transform:rotate(45deg);margin:0 auto 4px;opacity:.85}
.vl-mk .vl-n{opacity:.75;transition:opacity .25s}
.vl-mk.vl-on{color:#fff}
.vl-mk.vl-on .vl-n{opacity:1;font-weight:600}
.vl-mk.vl-mudo .vl-n{opacity:0}          /* otro rótulo más a mano ocupa su sitio */
.vl-mk.vl-tapado{opacity:0}              /* cae debajo de un panel */
.vl-br{position:absolute;left:0;top:0;border:1.5px solid #b59bff;border-radius:8px;transform:translate(-50%,-50%);display:none}
.vl-br::before{content:"";position:absolute;inset:-21.5px;border:0 solid transparent;border-image:${img('marco')} 18/36px}
.vl-arrow{position:absolute;left:0;top:0;width:20px;height:18px;display:none}
.vl-arrow::before{content:"";position:absolute;inset:-18px;background:${img('flecha')} 0 0/100% 100% no-repeat}
.vl-root .vl-prompts{position:absolute;left:50%;bottom:calc(var(--vl-b) + 96px);transform:translateX(-50%);display:flex;gap:10px;flex-wrap:wrap;justify-content:center;width:max-content;max-width:calc(100% - 32px)}
.vl-btn{pointer-events:auto;cursor:pointer;padding:9px 16px;background:rgba(16,10,34,.72);border:1px solid #b59bff;border-radius:999px;color:#e9e2ff;font:600 13px "JetBrains Mono",monospace;letter-spacing:.04em;white-space:nowrap;transition:background .2s,transform .2s}
.vl-btn:hover{background:rgba(70,48,140,.75);transform:translateY(-1px)}
.vl-btn:focus-visible{outline:2px solid #7fd6ff;outline-offset:2px}
.vl-btn kbd{display:inline-block;border:1px solid #b59bff;border-radius:4px;padding:0 6px;margin-right:8px;color:#7fd6ff;font:inherit}
.vl-tactil .vl-btn{min-height:44px}
.vl-root .vl-toast{position:absolute;left:50%;top:22%;transform:translateX(-50%);width:max-content;font:600 13px "JetBrains Mono",monospace;letter-spacing:.14em;text-transform:uppercase;color:#e9e2ff;text-shadow:0 0 12px #b59bff,0 1px 4px rgba(4,2,12,.9);opacity:0;transition:opacity .4s;text-align:center;text-wrap:balance;max-width:calc(100% - 556px)}   /* cabe entre los mandos y el panel del objetivo */
.vl-root .vl-toast.vl-show{opacity:1}
.vl-flash{position:absolute;inset:0;background:${img('destello')} center/cover no-repeat;opacity:0;transition:opacity .5s}
.vl-vig{position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(0,0,0,0) 55%,rgba(5,2,14,.55) 100%)}
.vl-card{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:min(440px,calc(100vw - 32px));max-height:calc(100% - 24px);overflow:auto;padding:22px 24px;pointer-events:auto;text-align:left;display:none}
/* la ficha de aterrizaje va abajo, a un lado si hay sitio: la nave posada y el museo se siguen viendo */
.vl-root>.vl-card{top:auto;bottom:calc(9vh + 18px);transform:translateX(-50%)}
.vl-card h2{font:700 24px "Orbitron",sans-serif;letter-spacing:.04em;margin:6px 0 4px;text-wrap:balance}
.vl-card .vl-sub{font:600 13px "JetBrains Mono",monospace;color:#7fd6ff;letter-spacing:.06em}
.vl-card p{font:400 15px/1.55 "Exo 2",sans-serif;color:#cbbff0;margin:12px 0 18px;text-wrap:pretty}
.vl-card .vl-btns{display:flex;gap:10px;flex-wrap:wrap}
.vl-card .vl-btn.vl-pri{background:rgba(120,90,230,.55)}
.vl-pause{position:absolute;inset:0;display:none;place-items:center;background:rgba(7,5,15,.55);pointer-events:auto}
.vl-pause .vl-card{display:block;position:static;transform:none;text-align:center}
.vl-pause .vl-btns{justify-content:center}
.vl-cine{position:absolute;left:0;right:0;height:0;background:#000;transition:height .8s ease}
.vl-cine.vl-t{top:0}.vl-cine.vl-b{bottom:0}
.vl-root.vl-cinema .vl-cine{height:9vh}
.vl-root.vl-cinema .vl-hide-cine{opacity:0}
.vl-root.vl-cinema .vl-hide-cine,.vl-root.vl-cinema .vl-hide-cine *{pointer-events:none!important}
/* con las barras de cine, los avisos de los fenómenos bajan con la de arriba, que si no los corta, y el mensaje se lee abajo, como un subtítulo */
.vl-root~.fx-hud .fx-avisos{transition:translate .8s ease}
.vl-root.vl-cinema~.fx-hud .fx-avisos{translate:0 calc(9vh - 4px)}
.vl-root.vl-cinema:not(.vl-tierra) .vl-toast{top:auto;bottom:calc(9vh + 24px);max-width:calc(100% - 32px)}
.vl-hide-cine{transition:opacity .6s}
/* táctil: los botones del paseo espacial, para el pulgar derecho; el radar cede esa esquina */
.vl-touch{position:absolute;inset:0;pointer-events:none;display:none}
.vl-tactil .vl-touch{display:block}
.vl-tactil .vl-help{display:none}
.vl-root.vl-tactil .vl-radar{right:auto;left:var(--vl-l)}
.vl-touch .vl-tb{position:absolute;pointer-events:auto;width:68px;height:60px;border-radius:18px;display:grid;place-items:center;align-content:center;gap:5px;font:500 9px/1 var(--vl-mono);letter-spacing:.05em;
  background:linear-gradient(180deg,rgba(30,18,64,.66),rgba(11,6,28,.62));outline:1px solid rgba(196,172,255,.32);outline-offset:-1px;color:#e9e2ff;touch-action:none;transition:background .15s,outline-color .3s}
.vl-tb svg{width:20px;height:20px;will-change:transform;pointer-events:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.vl-touch .vl-tb.vl-act{background:linear-gradient(180deg,rgba(181,155,255,.86),rgba(130,96,224,.82));color:#160c33;outline-color:transparent}
.vl-tb[data-t="thrust"]{right:calc(20px + env(safe-area-inset-right,0px));bottom:calc(20px + env(safe-area-inset-bottom,0px))}
.vl-touch .vl-tb[data-t="thrust"]{height:68px;border-radius:50%;outline-color:rgba(196,172,255,.55)}
.vl-touch .vl-tb[data-t="thrust"].vl-act{outline-color:transparent}
.vl-tb[data-t="brake"]{right:calc(100px + env(safe-area-inset-right,0px));bottom:calc(20px + env(safe-area-inset-bottom,0px))}
.vl-tb[data-t="boost"]{right:calc(20px + env(safe-area-inset-right,0px));bottom:calc(100px + env(safe-area-inset-bottom,0px))}
.vl-tierra .vl-help{display:none}
/* Tres repartos: el normal, con sitio de sobra; apaisado y bajo (un móvil tumbado, una ventana pequeña), y estrecho (un móvil de pie). */
@media (max-height:610px){.vl-tr .vl-tt{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}}   /* en dos líneas pisaría el panel de clima espacial */
@media (max-width:1130px){.vl-help{bottom:calc(var(--vl-b) + 80px)}}
@media (min-width:941px) and (max-width:1130px){.vl-root .vl-prompts{flex-direction:column;align-items:center;gap:8px}}   /* una al lado de otra pisarían la ayuda */
@media (max-width:940px){.vl-help{display:none}.vl-root .vl-bar{width:84px}}
@media (max-height:499px) and (orientation:landscape),(max-width:759px){
  .vl-root .vl-help,.vl-root .vl-tr .vl-tt{display:none}
  .vl-root .vl-tl,.vl-root .vl-tr{padding:8px 12px}
  .vl-root .vl-tr{width:176px}
  .vl-root .vl-tr .vl-tn{font-size:16px}
  .vl-tr .vl-row.vl-larga span{display:none}   /* «0,41 millones de km» llena la fila y se entiende solo */
  .vl-root .vl-bc{gap:10px;padding:8px 10px}
  .vl-root .vl-spd{min-width:66px}
  .vl-root .vl-spd .vl-big{font-size:24px}
  .vl-root .vl-mandos{flex-direction:row;left:50%;transform:translateX(-50%);justify-content:center;gap:6px}
  .vl-root .vl-chip{height:28px;padding:0 10px;border-radius:999px;outline:1px solid rgba(196,172,255,.17);outline-offset:-1px;background:rgba(16,9,34,.6);text-shadow:none}
  .vl-root.vl-tactil .vl-chip{height:32px;padding:0 11px}
  .vl-chip em{display:none}
}
@media (max-width:759px) and (orientation:portrait),(max-width:759px) and (min-height:500px){
  .vl-root{--vl-rad:110px}
  .vl-root.vl-tactil{--vl-rad:84px}
  .vl-root .vl-mandos{top:calc(var(--vl-t) + var(--vl-salida) + 106px);flex-wrap:wrap;width:calc(100% - 24px)}
  .vl-root .vl-bc{left:var(--vl-l);transform:none}
  .vl-root .vl-bar{width:52px}
  .vl-root.vl-tactil .vl-radar{bottom:calc(var(--vl-b) + 66px)}
  .vl-root .vl-prompts{bottom:calc(var(--vl-b) + 160px)}
  .vl-root.vl-tactil .vl-prompts{bottom:calc(var(--vl-b) + 200px)}
  .vl-root .vl-toast{top:calc(var(--vl-t) + var(--vl-salida) + 226px);letter-spacing:.1em;max-width:calc(100% - 32px)}
}
@media (max-height:499px) and (orientation:landscape){
  .vl-root{--vl-rad:96px}
  .vl-root .vl-mandos{top:var(--vl-t);min-height:36px;align-items:center}
  .vl-root .vl-tr .vl-row{margin-top:4px}
  .vl-root .vl-bar{width:60px}
  .vl-root.vl-tactil .vl-bc{left:calc(var(--vl-l) + var(--vl-rad) + 26px);transform:none}
  .vl-root .vl-prompts{bottom:calc(var(--vl-b) + 68px)}
  .vl-root.vl-tactil .vl-prompts{max-width:calc(100% - 208px)}
  .vl-root .vl-toast{top:37%;font-size:11px;max-width:calc(100% - 412px)}
  .vl-card{padding:12px 18px}.vl-card p{margin:6px 0 10px;font-size:14px;line-height:1.4}.vl-card h2{font-size:20px;margin:3px 0 2px}
}
@media (min-width:900px),(max-height:499px) and (orientation:landscape){.vl-root>.vl-card{left:max(var(--vl-l),3vw);transform:none;width:min(400px,44vw)}}
@media (max-height:499px) and (orientation:landscape){.vl-root>.vl-card{bottom:calc(9vh + 8px);width:min(340px,50vw)}.vl-root .vl-card .vl-btn{padding:8px 12px}.vl-card .vl-btn kbd{display:none}}
@media (max-height:499px) and (orientation:landscape) and (max-width:759px){
  .vl-root .vl-tl{display:none}
  .vl-root .vl-mandos{left:var(--vl-l);transform:none}
  .vl-root .vl-toast{top:51%;max-width:calc(100% - 300px)}
}
@media (max-height:350px) and (orientation:landscape){.vl-root{--vl-rad:72px}.vl-root>.vl-card{max-height:calc(91% - 14px)}.vl-root>.vl-card .vl-eb{display:none}}   /* con la barra del navegador, un móvil tumbado se queda en esto */
@media (max-width:405px){
  .vl-root.vl-tactil .vl-mandos{gap:4px}.vl-root.vl-tactil .vl-chip{padding:0 8px;letter-spacing:.06em}
  .vl-root .vl-bc{gap:7px;padding:8px}.vl-root .vl-bar{width:40px}.vl-bar .vl-eb{letter-spacing:.04em}.vl-root .vl-spd{min-width:56px}
}
@media (prefers-reduced-motion:reduce){.vl-flash,.vl-root .vl-toast,.vl-cine,.vl-mk,.vl-mk .vl-n,.vl-root~.fx-hud .fx-avisos{transition:none}}
`;

function buildHUD(parent, fixed) {
  if (!document.getElementById('vl-css')) { const s = document.createElement('style'); s.id = 'vl-css'; s.textContent = CSS; document.head.appendChild(s); }
  const root = document.createElement('div'); root.className = 'vl-root' + (fixed ? ' vl-fixed' : '');
  root.innerHTML = `
  <div class="vl-vig"></div>
  <div class="vl-marks"></div>
  <div class="vl-br"></div><div class="vl-arrow"></div>
  <div class="vl-stickline vl-hide-cine"></div><div class="vl-cross vl-hide-cine"></div><div class="vl-stick vl-hide-cine"></div>
  <div class="vl-tl vl-panel vl-hide-cine"><div class="vl-eb">La Malkevnia</div><div class="vl-nm">Vuelo libre</div></div>
  <div class="vl-mandos vl-hide-cine">
    <button class="vl-chip" type="button" tabindex="-1" data-a="asistencia" data-k="asist"><kbd>X</kbd>Asistencia<i></i></button>
    <button class="vl-chip" type="button" tabindex="-1" data-a="camara" data-k="cam"><kbd>C</kbd><span>Cámara<em data-k="camv"></em></span><i></i></button>
    <button class="vl-chip" type="button" tabindex="-1" data-a="sonido" data-k="snd"><kbd>M</kbd>Sonido<i></i></button>
    <button class="vl-chip vl-solo-t" type="button" tabindex="-1" data-a="pausa">Pausa</button></div>
  <div class="vl-tr vl-panel vl-hide-cine" role="button" tabindex="-1" data-a="objetivo" title="Pasar al siguiente planeta"><div class="vl-eb vl-cab"><span>Objetivo</span><kbd>Tab</kbd></div><div class="vl-tn" data-k="tn">—</div><div class="vl-tt" data-k="tt"></div>
    <div class="vl-row"><span>Distancia</span><b data-k="td">—</b></div><div class="vl-row"><span>Llegada</span><b data-k="te">—</b></div></div>
  <div class="vl-bc vl-panel vl-hide-cine">
    <div class="vl-bar"><div class="vl-eb">Empuje</div><div class="vl-track"><div class="vl-fill" data-k="thr"></div></div></div>
    <div class="vl-spd"><div class="vl-big" data-k="spd">0</div><div class="vl-u">km/s</div></div>
    <div class="vl-bar"><div class="vl-eb">Turbo</div><div class="vl-track"><div class="vl-fill" data-k="nrg"></div></div></div></div>
  <div class="vl-radar vl-panel vl-hide-cine"><div class="vl-eb" style="margin:0 2px 6px">Radar</div><canvas width="300" height="300"></canvas></div>
  <div class="vl-help vl-panel vl-hide-cine">
    <div><b>Ratón</b>dirigir la nave</div><div><b>W / S</b>acelerar · frenar</div><div><b>A / D</b>desplazar · <b style="min-width:0">Q / E</b> girar</div>
    <div><b>Mayús</b>turbo · <b style="min-width:0">Espacio</b> freno</div><div><b>Clic</b>elegir un planeta · <b style="min-width:0">Tab</b> el siguiente</div>
    <div><b>L</b>aterrizar · <b style="min-width:0">J</b> saltar al objetivo</div><div><b>H</b>ocultar ayuda · <b style="min-width:0">Esc</b> pausa</div></div>
  <div class="vl-touch vl-hide-cine"><div class="vl-tb" data-t="thrust"><svg viewBox="0 0 24 24"><path d="M12 20V5M5.5 11.5 12 5l6.5 6.5"/></svg>EMPUJE</div><div class="vl-tb" data-t="boost"><svg viewBox="0 0 24 24"><path d="M5.5 12 12 5.5l6.5 6.5M5.5 19 12 12.5l6.5 6.5"/></svg>TURBO</div>
    <div class="vl-tb" data-t="brake"><svg viewBox="0 0 24 24"><path d="M8.3 3.5h7.4l4.8 4.8v7.4l-4.8 4.8H8.3l-4.8-4.8V8.3zM8.5 12h7"/></svg>FRENO</div></div>
  <div class="vl-prompts"></div>
  <div class="vl-toast"></div>
  <div class="vl-cine vl-t"></div><div class="vl-cine vl-b"></div>
  <div class="vl-card vl-panel" data-k="land"><div class="vl-eb">Aterrizaje completado</div><h2 data-k="ln"></h2><div class="vl-sub" data-k="lm"></div><p data-k="ld"></p>
    <div class="vl-btns"><button class="vl-btn vl-pri" data-a="visit">Entrar en el museo</button><button class="vl-btn" data-a="takeoff"><kbd>L</kbd>Despegar</button></div></div>
  <div class="vl-pause"><div class="vl-card vl-panel"><div class="vl-eb">Pausa</div><h2>Motores al ralentí</h2><p>La Malkevnia flota a la deriva, tranquila. Tómate tu tiempo.</p>
    <p class="vl-solo-t">Para dirigirla, arrastra el dedo por la pantalla. Para elegir un planeta, tócalo.</p>
    <div class="vl-btns"><button class="vl-btn vl-pri" data-a="resume">Continuar</button><button class="vl-btn" data-a="exit" hidden>Volver a la nave</button></div></div></div>
  <div class="vl-flash"></div>`;
  parent.appendChild(root);
  const q = s => root.querySelector(s);
  const k = {}; root.querySelectorAll('[data-k]').forEach(n => k[n.dataset.k] = n);
  return { root, k, q, marks: q('.vl-marks'), br: q('.vl-br'), arrow: q('.vl-arrow'), stick: q('.vl-stick'), stickLine: q('.vl-stickline'), prompts: q('.vl-prompts'),
    toast: q('.vl-toast'), flash: q('.vl-flash'), radar: q('.vl-radar canvas'), help: q('.vl-help'), pause: q('.vl-pause'), touch: q('.vl-touch') };
}

/* ---------------------------------------------------------------------
   Sonido (WebAudio, sin ficheros)
   --------------------------------------------------------------------- */
function buildAudio() {
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  const ac = new AC(); const out = ac.createGain(); out.gain.value = 0; out.connect(ac.destination);
  const len = ac.sampleRate * 3, buf = ac.createBuffer(1, len, ac.sampleRate), ch = buf.getChannelData(0); let l = 0;
  for (let i = 0; i < len; i++) { l = (l + .02 * (Math.random() * 2 - 1)) / 1.02; ch[i] = l * 3.5; }
  const noise = ac.createBufferSource(); noise.buffer = buf; noise.loop = true;
  const nf = ac.createBiquadFilter(); nf.type = 'lowpass'; nf.frequency.value = 300; const ng = ac.createGain(); ng.gain.value = .5;
  noise.connect(nf).connect(ng).connect(out); noise.start();
  const osc = ac.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 42; const of = ac.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 160;
  const og = ac.createGain(); og.gain.value = .05; osc.connect(of).connect(og).connect(out); osc.start();
  const pad = ac.createOscillator(); pad.type = 'sine'; pad.frequency.value = 55; const pg = ac.createGain(); pg.gain.value = .04; pad.connect(pg).connect(out); pad.start();
  const pad2 = ac.createOscillator(); pad2.type = 'sine'; pad2.frequency.value = 82.4; const pg2 = ac.createGain(); pg2.gain.value = .02; pad2.connect(pg2).connect(out); pad2.start();
  const A = { ac, out, on: true, master: .55,
    set(thr, speed01, boost, warp) { const t = ac.currentTime;
      nf.frequency.setTargetAtTime(220 + speed01 * 500 + boost * 900 + warp * 2400, t, .15); ng.gain.setTargetAtTime(.35 + thr * .4 + boost * .4 + warp * .6, t, .15);
      osc.frequency.setTargetAtTime(38 + thr * 16 + boost * 20 + warp * 60, t, .2); og.gain.setTargetAtTime(.03 + thr * .05 + boost * .05, t, .2);
      out.gain.setTargetAtTime(this.on ? this.master : 0, t, .3); },
    thump() { const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(30, t + .5);
      g.gain.setValueAtTime(.5, t); g.gain.exponentialRampToValueAtTime(.001, t + .6); o.connect(g).connect(out); o.start(t); o.stop(t + .7); },
    chime() { const t = ac.currentTime; [523.25, 659.25, 783.99].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, t + i * .09); g.gain.linearRampToValueAtTime(.08, t + i * .09 + .02); g.gain.exponentialRampToValueAtTime(.001, t + i * .09 + 1.2); o.connect(g).connect(out); o.start(t + i * .09); o.stop(t + i * .09 + 1.3); }); },
    dispose() { try { ac.close(); } catch { } } };
  return A;
}

/** Primer pase: el cielo y, encima, el sistema. */
class EscenasPass extends Pass {
  constructor(pintar) { super(); this.pintar = pintar; this.needsSwap = false; }
  render(renderer, _, destino) { const ac = renderer.autoClear; renderer.autoClear = false; renderer.setRenderTarget(this.renderToScreen ? null : destino); this.pintar(renderer); renderer.autoClear = ac; }
}

/* ---------------------------------------------------------------------
   init
   --------------------------------------------------------------------- */
export function init(canvasOrOpts, maybeOpts = {}) {
  let canvas = canvasOrOpts, opts = maybeOpts;
  if (canvasOrOpts && !(canvasOrOpts instanceof HTMLCanvasElement)) { opts = canvasOrOpts; canvas = opts.canvas; }
  if (!canvas) throw new Error('vuelo-libre: hace falta un <canvas>');
  const hito = parte => marca(parte, 'vuelo'); hito('empieza');
  const quality = opts.calidad || (matchMedia('(pointer:coarse)').matches ? 'media' : 'alta');
  const planetDefs = (opts.planets && opts.planets.length) ? opts.planets : PLANETAS_POR_DEFECTO;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* --- render --- */
  // el suavizado va en la imagen intermedia (MSAA) y en el revelado, no en el lienzo
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, logarithmicDepthBuffer: true, powerPreference: 'high-performance' });
  renderer.debug.checkShaderErrors = !!globalThis.MALKEVNIA_DEPURAR || /[?&]depurar=1/.test(location.search);   // mirar el registro de cada programa hace esperar a la tarjeta
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(68, 1, .25, 4e6);

  /* --- cielo: el mismo del paseo espacial, horneado una vez (en su propia escena, que se pinta antes) --- */
  const skyScene = new THREE.Scene(), skyCam = new THREE.PerspectiveCamera(68, 1, .5, 6000);
  const cielo = crearCielo(renderer, skyScene, { calidad: quality, sunDir: SUN_POS.clone().normalize(), lado: opts.resolucion?.cielo, alfa: 0 });
  cielo.object.remove(cielo.sol, cielo.luna);   // aquí el sol es un astro más, y esa luna es la del cielo de Thalassa
  cielo.setLuz(1.25);

  /* --- imagen: escenas → resplandor → revelado --- */
  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: quality === 'alta' ? 4 : quality === 'media' ? 2 : 0 }));
  composer.addPass(new EscenasPass(r => { r.clear(); sinResolver(r, () => r.render(skyScene, skyCam)); r.render(scene, camera); }));
  const bloom = haloRedondo(new UnrealBloomPass(new THREE.Vector2(256, 256), .6, .5, .82)); bloom.enabled = quality !== 'baja';
  const revelado = new Revelado(bloom);
  composer.addPass(bloom); composer.addPass(revelado); composer.setPixelRatio(1);   // el tamaño se da ya en píxeles
  const ritmo = crearRitmo(quality, { fijo: opts.adaptar === false, ocupado: () => !st.running || cielo.avance < 1 });
  let esc = 1;
  function pinta() {
    ritmo.fotograma(); const w = renderer.domElement.width, h = renderer.domElement.height; esc = ritmo.escala(w * h);
    if (composer._w !== w || composer._h !== h || composer._e !== esc) {
      if (opts.adaptar !== false && quality !== 'baja') for (const r of [composer.renderTarget1, composer.renderTarget2]) if (r.samples !== ritmo.muestras) { r.samples = ritmo.muestras; r.dispose(); }
      composer.setSize(Math.max(2, Math.round(w * esc)), Math.max(2, Math.round(h * esc))); revelado.escala = esc; composer._w = w; composer._h = h; composer._e = esc;
      trMat.uniforms.uPR.value = renderer.getPixelRatio() * esc;
    }
    composer.render();
  }

  /* --- sol --- */
  const sun = new THREE.Mesh(new THREE.SphereGeometry(SUN_R, 64, 32), new THREE.ShaderMaterial({ vertexShader: VS_SIMPLE, fragmentShader: FS_SUN, uniforms: { uTime: { value: 0 } } }));
  sun.position.copy(SUN_POS); scene.add(sun);
  const sunGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture('rgba(255,214,170,1)', 'rgba(255,140,90,0)'), ...SUMA, depthWrite: false, transparent: true }));
  sunGlow.scale.setScalar(SUN_R * 9); sunGlow.position.copy(SUN_POS); scene.add(sunGlow);
  const sunLight = new THREE.DirectionalLight(0xfff1e0, 2.6); scene.add(sunLight, sunLight.target);
  scene.add(new THREE.HemisphereLight(0x9c88e8, 0x1c1236, 1.1));

  // mapa de entorno para los metales de la nave, a partir de la nebulosa: se dibuja en preparar(). Hasta entonces hay un
  // hueco del mismo tamaño, para que los materiales compilen ya con reflejos
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene(), envCam = new THREE.PerspectiveCamera(90, 1, .1, 200);
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({ vertexShader: VS_DIR, fragmentShader: FS_NEBULA, side: THREE.BackSide })));
  const envSun = new THREE.Mesh(new THREE.SphereGeometry(12, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 12, 10) })); envSun.position.copy(SUN_POS).normalize().multiplyScalar(80); envScene.add(envSun);
  pmrem._setSize(256); let envRT = pmrem._allocateTargets(); scene.environment = envRT.texture;

  /* --- planetas --- */
  const segs = quality === 'baja' ? 96 : 192, esferas = { fina: new THREE.SphereGeometry(1, segs, segs / 2), aire: new THREE.SphereGeometry(1, 96, 48) };
  const planets = planetDefs.map((d, i) => buildPlanet(d, i, quality, esferas));
  planets.forEach(p => scene.add(p.group));
  // una sola lámpara, que va al museo del planeta más cercano: con una por planeta, cada píxel de la nave calculaba ocho
  const lampara = new THREE.PointLight(0xffffff, 4200, 160, 2); scene.add(lampara);   // a un lado y en alto: encima de la pista, la nave la atravesaba al despegar y el casco se quemaba
  // luz de reserva para los destellos de otros módulos (fenómenos): añadir una luz a mitad del vuelo obliga a recompilar todos los materiales
  const luzLibre = new THREE.PointLight(0xffffff, 0, 100, 2); luzLibre.name = 'fenomenos-luz'; scene.add(luzLibre);

  /* --- nave --- */
  const S = buildShip();
  const ship = new THREE.Group(); const shipVis = new THREE.Group(); shipVis.add(S.group); ship.add(shipVis); scene.add(ship);
  const engineLight = new THREE.PointLight(0x9c7bff, 40, 30, 2); engineLight.position.set(0, .3, 6.8); ship.add(engineLight);   // en la estela: pegada a la tobera quemaba el casco

  /* --- túnel de salto --- */
  const tunnelMat = new THREE.ShaderMaterial({ vertexShader: VS_SIMPLE, transparent: true, depthWrite: false, ...SUMA, side: THREE.BackSide,
    uniforms: { uTime: { value: 0 }, uI: { value: 0 } },
    fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
uniform float uTime,uI; varying vec2 vUv;
float h(float n){return fract(sin(n)*43758.5453);}
void main(){
#include <logdepthbuf_fragment>
  float col=floor(vUv.x*180.); float r=h(col); float sp=.6+r*1.4;
  float y=fract(vUv.y*(2.+r*3.)+uTime*sp*1.6+r*7.); float streak=smoothstep(.0,.05,y)*smoothstep(.55,.05,y);
  float lane=step(.55,r)*smoothstep(.5,.2,abs(fract(vUv.x*180.)-.5));
  float fade=smoothstep(0.,.25,vUv.y)*smoothstep(1.,.6,vUv.y);
  vec3 c=mix(vec3(.55,.35,1.),vec3(.6,.9,1.),h(col+3.));
  float a=streak*lane*fade*uI; gl_FragColor=vec4(c*a*2.4,a);
}` });
  const tunnel = new THREE.Mesh(new THREE.CylinderGeometry(55, 30, 2600, 64, 1, true).rotateX(Math.PI / 2), tunnelMat);
  tunnel.position.z = -900; tunnel.visible = false; tunnel.frustumCulled = false; tunnel.renderOrder = 4; ship.add(tunnel);

  /* --- polvo espacial (sensación de velocidad) --- */
  const DUST = quality === 'baja' ? 260 : 520, BOX = 700;
  const dustOff = new Float32Array(DUST * 3); for (let i = 0; i < DUST * 3; i++) dustOff[i] = Math.random() * BOX;
  const dustPos = new Float32Array(DUST * 6), dustCol = new Float32Array(DUST * 6);
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dustPos, 3).setUsage(THREE.DynamicDrawUsage)); dg.setAttribute('color', new THREE.BufferAttribute(dustCol, 3).setUsage(THREE.DynamicDrawUsage));
  const dustMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: .8, ...SUMA, depthWrite: false });
  dustMat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb *= clamp(vColor, 0., 1.);'); };   // el multimuestreo lee el color fuera de la línea y podía salir negativo
  const dust = new THREE.LineSegments(dg, dustMat); dust.frustumCulled = false; scene.add(dust);

  /* --- estela de partículas --- */
  const TR = 420, trPos = new Float32Array(TR * 3), trVel = new Float32Array(TR * 3), trLife = new Float32Array(TR), trSize = new Float32Array(TR); let trHead = 0;
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(trPos, 3).setUsage(THREE.DynamicDrawUsage)); tg.setAttribute('aLife', new THREE.BufferAttribute(trLife, 1).setUsage(THREE.DynamicDrawUsage));
  const trMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, ...SUMA, uniforms: { uPR: { value: 1 }, uScale: { value: 1 } },
    vertexShader: `#include <common>
#include <logdepthbuf_pars_vertex>
attribute float aLife; uniform float uPR,uScale; varying float vL; void main(){ vL=aLife; vec4 mv=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*mv; gl_PointSize=clamp(uScale*uPR*(3.5*aLife+1.)*(24./-mv.z),0.,18.);
#include <logdepthbuf_vertex>
}`,
    fragmentShader: `#include <common>
#include <logdepthbuf_pars_fragment>
varying float vL; void main(){
#include <logdepthbuf_fragment>
float d=length(gl_PointCoord-.5); float a=smoothstep(.5,0.,d)*vL*vL*.45; gl_FragColor=vec4(mix(vec3(.45,.25,1.),vec3(.7,.9,1.),vL)*a*1.2,a);}` });
  const trail = new THREE.Points(tg, trMat); trail.frustumCulled = false; scene.add(trail);

  /* --- estado --- */
  const st = {
    state: 'vuelo', running: false, paused: false, time: 0,
    vel: V(), ang: V(), stick: new THREE.Vector2(), mouse: new THREE.Vector2(), mouseIn: false,
    thr: 0, boost: 0, energy: 1, energyWait: 0, assist: true, cam: 'tercera', target: 0, help: true, hud: opts.hud !== false,
    shake: 0, warpVis: 0, cinema: false, llama: 0,   // llama: el empuje que se ve y se oye, que sigue al de verdad sin escalones
    seq: null, landed: null, warn: 0, lastNear: null,
  };
  // posición inicial: frente al primer planeta
  const p0 = planets[0];
  const startDir = V(.25, .18, 1).normalize();
  ship.position.copy(p0.center).addScaledVector(startDir, p0.R * 4.6);
  ship.lookAt(p0.center); ship.rotateY(Math.PI); // lookAt de Object3D mira con +Z; la nave apunta a -Z
  if (opts.startPosition) ship.position.fromArray(opts.startPosition);
  st.vel.set(0, 0, -40).applyQuaternion(ship.quaternion);
  camera.position.set(0, 3, 13).applyQuaternion(ship.quaternion).add(ship.position); camera.quaternion.copy(ship.quaternion);

  /* --- HUD --- */
  const parent = canvas.parentElement || document.body;
  const fixedHUD = parent === document.body;
  if (!fixedHUD && getComputedStyle(parent).position === 'static') parent.style.position = 'relative';
  const H = buildHUD(parent, fixedHUD);
  if (!st.hud) H.root.style.display = 'none';
  const sinPintar = b => { H.root.style.visibility = b ? 'hidden' : ''; }; sinPintar(true);   // los paneles no se pintan hasta que la tarjeta acaba con la escena: los programas que Chrome les prepara harían cola detrás de todos los demás
  if (typeof opts.onExit === 'function') { H.q('[data-a="exit"]').hidden = false; H.root.classList.add('vl-con-salida'); }
  const isTouch = matchMedia('(pointer:coarse)').matches; H.root.classList.toggle('vl-tactil', isTouch);
  const markEls = planets.map((p, i) => { const d = document.createElement('div'); d.className = 'vl-mk'; d.innerHTML = `<div class="vl-d"></div><div class="vl-n">${p.def.nombre}</div><div class="vl-n vl-dd"></div>`; H.marks.appendChild(d); return { i, el: d, dd: d.querySelector('.vl-dd'), last: '', cl: {}, x: 0, y: 0, rx: 0, ry: 0, an: 0, r: 0, d: 0, ve: false, rot: false }; });
  const rg = H.radar.getContext('2d', DEL_PROCESADOR), orden = [...markEls];
  let toastT = 0;
  function toast(msg, secs = 2.6) { H.toast.textContent = msg; H.toast.classList.add('vl-show'); toastT = secs; cajasT = 0; }
  function flash(o = 1) { H.flash.style.transition = 'none'; H.flash.style.opacity = o; requestAnimationFrame(() => { H.flash.style.transition = 'opacity 1.2s'; H.flash.style.opacity = 0; }); }
  function setCinema(on) { st.cinema = on; H.root.classList.toggle('vl-cinema', on); }
  const setK = (k, v) => { const n = H.k[k]; if (n && n._v !== v) { n._v = v; n.textContent = v; } };
  const pon = (n, k, v) => { const s = n._s ||= {}; if (s[k] !== v) { s[k] = v; n.style[k] = v; } };   // solo toca el estilo cuando cambia
  const clase = (n, c, v) => { const s = n._c ||= {}; if (s[c] !== v) { s[c] = v; n.classList.toggle(c, v); } };
  const conmuta = (n, v) => { if (n._on === v) return; n._on = v; n.classList.toggle('vl-on', v); n.setAttribute('aria-pressed', v); };

  /* --- audio --- */
  let audio = null;
  function ensureAudio() { if (audio || opts.sonido === false) return; try { audio = buildAudio(); } catch { audio = null; } }
  const suena = () => !!audio && audio.on && audio.ac.state === 'running';   // el anfitrión puede tener callado el contexto
  function sonido(si = !suena()) { ensureAudio(); if (!audio) return; audio.on = si; if (si) audio.ac.resume(); }
  if (opts.sonido === false) H.k.snd.style.display = 'none';

  /* --- entrada --- */
  const keys = {};
  const prevent = new Set(['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
  function onKey(e) {
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    const down = e.type === 'keydown';
    if (!st.running) return;
    if (prevent.has(e.code) && !st.paused) e.preventDefault();   // en la pausa, Tab y Espacio son para sus botones
    keys[e.code] = down;
    if (!down || e.repeat) return;
    if (e.code === 'Escape' || e.code === 'KeyP') { setPaused(!st.paused); return; }
    if (st.paused) return;
    switch (e.code) {
      case 'KeyC': camara(); break;
      case 'KeyX': asistencia(); break;
      case 'Tab': cycleTarget(e.shiftKey ? -1 : 1); break;
      case 'KeyT': targetCenter(); break;
      case 'KeyJ': startWarp(); break;
      case 'KeyL': if (st.state === 'aterrizado') api.takeoff(); else api.landOn(); break;
      case 'KeyH': st.help = !st.help; H.help.style.display = st.help ? '' : 'none'; cajasT = 0; break;
      case 'KeyM': sonido(); break;
      case 'Enter': if (st.state === 'aterrizado') visit(); break;
    }
  }
  const onBlur = () => { for (const k in keys) keys[k] = false; };
  function camara() { st.cam = st.cam === 'tercera' ? 'cabina' : 'tercera'; toast(st.cam === 'tercera' ? 'Cámara exterior' : 'Vista de cabina', 1.4); }
  function asistencia() { st.assist = !st.assist; toast(st.assist ? 'Asistencia de vuelo activada' : 'Asistencia desactivada · vuelo newtoniano', 2); }
  function onMove(e) {
    if (e.pointerType === 'touch' || (isTouch && !e.movementX && !e.movementY)) return;   // el dedo dirige con onTouchMove: aquí llegaría también el pulgar que está en un botón
    const r = canvas.getBoundingClientRect(); const s = Math.min(r.width, r.height) * .36;
    st.mouse.set((e.clientX - r.left - r.width / 2) / s, (e.clientY - r.top - r.height / 2) / s); st.mouseIn = true;
  }
  const onLeave = () => { st.mouseIn = false; };
  window.addEventListener('keydown', onKey); window.addEventListener('keyup', onKey); window.addEventListener('blur', onBlur);
  window.addEventListener('pointermove', onMove); document.addEventListener('mouseleave', onLeave);

  // táctil: arrastrar = dirigir, en cualquier sitio menos en la esquina de los botones, donde sería un pulgar que no ha acertado
  const touch = { id: null, ox: 0, oy: 0, thrust: false, boost: false, brake: false };
  function onTouchStart(e) { for (const t of e.changedTouches) { if (touch.id === null && (t.clientX < innerWidth - 190 || t.clientY < innerHeight - 190)) { touch.id = t.identifier; touch.ox = t.clientX; touch.oy = t.clientY; } } }
  function onTouchMove(e) { for (const t of e.changedTouches) if (t.identifier === touch.id) { const s = Math.min(innerWidth, innerHeight) * .22; st.mouse.set((t.clientX - touch.ox) / s, (t.clientY - touch.oy) / s); st.mouseIn = true; e.preventDefault(); } }
  function onTouchEnd(e) { for (const t of e.changedTouches) if (t.identifier === touch.id) { touch.id = null; st.mouse.set(0, 0); } }
  canvas.addEventListener('touchstart', onTouchStart, { passive: true }); canvas.addEventListener('touchmove', onTouchMove, { passive: false });
  canvas.addEventListener('touchend', onTouchEnd); canvas.addEventListener('touchcancel', onTouchEnd);
  H.touch.querySelectorAll('[data-t]').forEach(b => {
    const k = b.dataset.t;
    const on = e => { e.preventDefault(); touch[k] = true; b.classList.add('vl-act'); };
    const off = () => { touch[k] = false; b.classList.remove('vl-act'); };
    b.addEventListener('pointerdown', on); b.addEventListener('pointerup', off); b.addEventListener('pointercancel', off); b.addEventListener('pointerleave', off);
  });
  H.root.addEventListener('click', e => {
    const n = e.target.closest('[data-a]'), a = n?.dataset.a; if (!a) return;
    n.blur();   // si se queda con el foco, Espacio (el freno) lo volvería a pulsar
    if (a === 'resume') setPaused(false);
    else if (a === 'pausa') setPaused(true);
    else if (a === 'objetivo') cycleTarget(1);
    else if (a === 'camara') camara();
    else if (a === 'asistencia') asistencia();
    else if (a === 'sonido') sonido();
    else if (a === 'exit') { setPaused(false); opts.onExit?.(); }
    else if (a === 'visit') visit();
    else if (a === 'takeoff') api.takeoff();
    else if (a === 'land') api.landOn();
    else if (a === 'warp') startWarp();
  });

  function setPaused(p) { st.paused = p; H.pause.style.display = p ? 'grid' : 'none'; if (p) onBlur(); if (p) H.q('[data-a="resume"]').focus(); }

  /* --- objetivos --- */
  function apunta(i) { st.target = i; toast('Objetivo: ' + planets[i].def.nombre, 1.6); }
  function cycleTarget(d) { apunta((st.target + d + planets.length) % planets.length); }
  /** Un clic o un toque elige el planeta que haya ahí, por su disco o por su rótulo; si hay varios, el rótulo que se pulsa o el de delante. */
  function onClick(e) {
    if (!st.running || st.paused || st.cinema || st.state === 'aterrizado') return;
    const r = canvas.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, margen = isTouch || e.pointerType === 'touch' ? 34 : 18; let mejor = null, nota = Infinity;
    for (const m of markEls) {
      if (!m.ve) continue; const disco = Math.max(0, Math.hypot(x - m.x, y - m.y) - m.r), rot = m.rot && !m.cl.mudo && !m.cl.tapado ? Math.hypot(Math.max(0, Math.abs(x - m.rx) - m.an / 2), Math.max(0, Math.abs(y - m.ry) - 20)) : Infinity, d = Math.min(disco, rot);
      if (d > margen) continue; const n = (rot === 0 ? 0 : disco === 0 ? 1 : 2 + d) + m.d * 1e-9; if (n < nota) { nota = n; mejor = m; }
    }
    if (mejor) apunta(mejor.i);
  }
  canvas.addEventListener('click', onClick);
  function targetCenter() {
    const f = V(0, 0, -1).applyQuaternion(camera.quaternion); let best = -1, bi = st.target;
    planets.forEach((p, i) => { const d = p.center.clone().sub(camera.position).normalize().dot(f); if (d > best) { best = d; bi = i; } });
    apunta(bi);
  }
  const cerca = { p: planets[0], alt: 0 };   // el planeta más cercano y a qué altura se está sobre él (se mide al empezar cada fotograma)
  function mideCerca() { let bd = Infinity; for (const p of planets) { const d = p.center.distanceTo(ship.position) - p.R; if (d < bd) { bd = d; cerca.p = p; } } cerca.alt = bd; }
  const siteWorld = (p, out = V()) => { p.group.updateMatrixWorld(true); return out.copy(p.siteL).multiplyScalar(p.R + (p.museum.userData.padH || 0)).applyMatrix4(p.spin.matrixWorld); };
  const siteNormal = (p, out = V()) => out.copy(p.siteL).transformDirection(p.spin.matrixWorld);

  /* --- salto (warp) --- */
  const obstaculos = [...planets.map(p => ({ p, c: p.center, R: p.R })), { p: null, c: SUN_POS, R: SUN_R }];
  /** Lo más cerca que pasa del centro de `o` la recta a→b: { u: por dónde (0–1), m: a qué distancia, w: hacia dónde queda la recta }. */
  function roce(a, b, o) {
    const ab = b.clone().sub(a), L = ab.length(), u = clamp(o.c.clone().sub(a).dot(ab) / (L * L), 0, 1), w = a.clone().addScaledVector(ab, u).sub(o.c), m = w.length();
    if (m < o.R * .02) w.set(0, 1, 0).applyQuaternion(ship.quaternion).addScaledVector(ab, -w.dot(ab) / (L * L)); return { u, m, w: w.normalize() };
  }
  function startWarp() {
    if (st.state !== 'vuelo') return;
    const p = planets[st.target], c = p.center, dist = c.distanceTo(ship.position);
    if (dist < p.R * 7) { toast('Demasiado cerca para saltar', 1.8); return; }
    const up = V(0, 1, 0).applyQuaternion(ship.quaternion), from = ship.position.clone(), fin = a => c.clone().addScaledVector(c.clone().sub(a).normalize(), -p.R * 3.4).addScaledVector(up, p.R * .6);
    // si el planeta que se deja atrás tapa el camino, primero se rodea; los que quedan de paso se esquivan sobre la marcha
    let rodeo = null; const tapa = obstaculos.find(o => o.p !== p && o.c.distanceTo(from) < o.R * 9 && roce(from, fin(from), o).m < o.R * 1.35);
    if (tapa) {
      const d0 = from.clone().sub(tapa.c), r0 = d0.length(); d0.normalize(); const hacia = c.clone().sub(from).normalize();
      const w = d0.clone().addScaledVector(hacia, -d0.dot(hacia)); if (w.lengthSq() < 1e-4) w.copy(up).addScaledVector(hacia, -up.dot(hacia)); w.normalize();
      const ang = Math.acos(clamp(d0.dot(w), -1, 1)), r1 = Math.max(tapa.R * 1.75, Math.min(r0, tapa.R * 2.4));
      rodeo = { c: tapa.c, eje: d0.clone().cross(w).normalize(), d0, r0, ang, r1, v0: st.vel.clone().clampLength(0, 400) }; if (ang < .02) rodeo.eje.copy(up);
      from.copy(tapa.c).addScaledVector(w, r1);
    }
    const end = fin(from), desvios = [];
    for (const o of obstaculos) if (o.p !== p && o !== tapa) { const q = roce(from, end, o); if (q.m < o.R * 1.6 && q.u > .02 && q.u < .98) desvios.push({ ...q, k: o.R * 1.9 - q.m }); }
    const q1 = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(from, c, up));
    st.state = 'salto'; st.seq = { t: 0, phase: 'carga', T: rodeo ? clamp(rodeo.ang * (rodeo.r0 + rodeo.r1) / 1100, 2.4, 4.4) : 1.6, rodeo, desvios, from, end, fwd: V(0, 0, -1).applyQuaternion(q1), q1, dur: clamp(from.distanceTo(end) / 9000, 2.4, 5), p };
    toast('Calculando salto a ' + p.def.nombre + '…', 2);
  }
  const puntoRodeo = (r, e, out = V()) => out.copy(r.d0).applyAxisAngle(r.eje, r.ang * e).multiplyScalar(r.r0 + (r.r1 - r.r0) * e).add(r.c);
  /** Frenada de lo que se llevaba puesto: el piloto automático no para la nave en seco. */
  const inercia = (v0, t, k, tau = .7) => tau * (1 - Math.exp(-t / tau)) * (1 - smooth(0, .4, k));
  const _e = new THREE.Euler();
  const gira = dt => ship.quaternion.multiply(_q.setFromEuler(_e.set(st.ang.x * dt, st.ang.y * dt, st.ang.z * dt, 'XYZ'))).normalize();
  function apagaGiro(dt) { if (st.ang.lengthSq() < 1e-8) return; st.ang.multiplyScalar(Math.exp(-3 * dt)); st.stick.multiplyScalar(Math.exp(-3 * dt)); gira(dt); }
  function stepWarp(dt) {
    const s = st.seq; s.t += dt; apagaGiro(dt); st.boost *= Math.exp(-3 * dt);
    if (s.phase === 'carga') {
      const k = clamp(s.t / s.T, 0, 1), prev = _s.copy(ship.position);
      if (s.rodeo) {
        const e = ease(k), r = s.rodeo; puntoRodeo(r, e, ship.position).addScaledVector(r.v0, inercia(r.v0, s.t, k));
        const d = _v.copy(ship.position).sub(r.c), L = d.length(); if (L < r.r1 * .62) ship.position.addScaledVector(d, r.r1 * .62 / L - 1);
        const tang = puntoRodeo(r, Math.min(1, e + .02), _w).sub(puntoRodeo(r, Math.max(0, e - .02), _u)).normalize().lerp(s.fwd, smooth(.45, .95, k)).normalize();
        ship.quaternion.slerp(lookQuat(tang, _u.set(0, 1, 0).applyQuaternion(ship.quaternion), _q), damp(1.5 + 5 * k, dt)); st.vel.copy(ship.position).sub(prev).divideScalar(Math.max(dt, 1e-4));
      } else { ship.quaternion.slerp(s.q1, damp(6 * smooth(0, 1, k), dt)); st.vel.multiplyScalar(Math.exp(-2 * dt)); ship.position.addScaledVector(st.vel, dt); }
      const c = s.rodeo ? smooth(.55, 1, k) : k; st.warpVis = -c * .35; st.shake = c * .25; st.thr = c;
      if (k >= 1) { s.phase = 'viaje'; s.t = 0; s.from.copy(ship.position); flash(.55); }
    } else if (s.phase === 'viaje') {
      const k = clamp(s.t / s.dur, 0, 1), e = ease(k), prev = _s.copy(ship.position);
      // el destino avanza a 160 al llegar: la nave entra en el vuelo normal con la velocidad que ya trae
      ship.position.copy(s.end).addScaledVector(s.fwd, 160 * (s.t - s.dur)).sub(s.from).multiplyScalar(e).add(s.from);
      for (const d of s.desvios) { const x = (e - d.u) / .16; ship.position.addScaledVector(d.w, d.k * Math.exp(-x * x) * smooth(0, .05, e) * smooth(1, .95, e)); }
      ship.quaternion.slerp(s.q1, damp(6, dt));
      st.vel.copy(ship.position).sub(prev).divideScalar(Math.max(dt, 1e-4));
      st.warpVis = Math.sin(k * Math.PI); st.shake = .35 * st.warpVis; st.thr = 1;
      if (k >= 1) { st.state = 'vuelo'; st.seq = null; st.vel.copy(s.fwd).multiplyScalar(160); st.warpVis = 0; flash(.85); toast('Llegada a ' + s.p.def.nombre, 2.4); audio?.chime(); }
    }
  }

  /* --- aterrizaje --- */
  function landOn(id) {
    if (st.state !== 'vuelo') return false;
    let p = id != null ? planets.find(x => x.def.id === id) : null;
    if (!p) { mideCerca(); p = cerca.p; if (cerca.alt > p.R * 4 && id == null) { toast('Acércate más a un planeta para aterrizar', 2); return false; } }
    st.target = planets.indexOf(p);
    p.spinOn = false; p.group.updateMatrixWorld(true);
    // Se llega por el círculo máximo que une la nave con el museo, de modo que nunca se corta por dentro del planeta:
    // d(φ) es la dirección desde el centro a φ radianes del museo, por detrás; la altura baja sola hasta el punto de espera
    const S0 = siteWorld(p), n = siteNormal(p), P0 = ship.position.clone(), d0 = P0.clone().sub(p.center), r0 = d0.length(); d0.divideScalar(r0);
    const f = n.clone().multiplyScalar(d0.dot(n)).sub(d0); if (f.lengthSq() < 1e-6) f.set(0, 0, -1).applyQuaternion(ship.quaternion).addScaledVector(n, -f.dot(n)); if (f.lengthSq() < 1e-6) f.set(1, 0, 0).addScaledVector(n, -n.x); f.normalize();
    const hover = S0.clone().addScaledVector(n, 55).addScaledVector(f, -30), alto = S0.distanceTo(p.center) + 55, a0 = Math.acos(clamp(d0.dot(n), -1, 1));
    const ruta = { c: p.center, n, f, r0, r1: Math.hypot(alto, 30), a0, a1: Math.atan2(30, alto), atras: Math.max(0, .5 - a0), salto: p.R * .3 * a0 / Math.PI }, largo = a0 * (r0 + ruta.r1) / 2 + Math.abs(r0 - ruta.r1);
    st.state = 'aterrizaje';
    st.seq = { t: 0, phase: 'aprox', p, ruta, hover, f, n, S0, dur: clamp(largo / 260, 5.5, 11), v0: st.vel.clone().clampLength(0, 500) };
    const cae = -st.seq.v0.dot(d0), tope = Math.max(0, r0 - p.R) * .7; if (cae > tope) st.seq.v0.addScaledVector(d0, cae - tope);   // en picado y cerca del suelo, la frenada es más corta
    setCinema(true); toast('Piloto automático · aproximación a ' + p.def.nombre, 2.6);
    opts.onApproach?.(p.def);
    return true;
  }
  /** Punto de la aproximación (e de 0 a 1). */
  function puntoRuta(r, e, out = V()) {
    const q = 1 - e, a = r.a1 + (r.a0 - r.a1) * q + r.atras * 6.75 * e * q * q, h = r.r1 + (r.r0 - r.r1) * q * q + r.salto * Math.sin(Math.PI * e) ** 2;
    return out.copy(r.n).multiplyScalar(Math.cos(a)).addScaledVector(r.f, -Math.sin(a)).multiplyScalar(h).add(r.c);
  }
  /** Hacia dónde queda el museo, siguiendo la curva del planeta, desde donde está la nave. */
  function rumboMuseo(r, out = V()) { const d = _r.copy(ship.position).sub(r.c), a = Math.atan2(-d.dot(r.f), d.dot(r.n)); return out.copy(r.n).multiplyScalar(Math.sin(a)).addScaledVector(r.f, Math.cos(a)); }
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = V(), _w = V(), _u = V(), _s = V(), _r = V();
  // orientación de la nave (morro = -Z) mirando hacia fwd con 'up' como vertical
  function lookQuat(fwd, up, out = new THREE.Quaternion()) { _m.lookAt(V(), fwd, up); return out.setFromRotationMatrix(_m); }
  function stepLanding(dt) {
    const s = st.seq; s.t += dt; const p = s.p, prev = _s.copy(ship.position); apagaGiro(dt); st.boost *= Math.exp(-3 * dt);
    if (s.phase === 'aprox') {
      const k = clamp(s.t / s.dur, 0, 1), e = ease(k);
      puntoRuta(s.ruta, e, ship.position).addScaledVector(s.v0, inercia(s.v0, s.t, k));
      const d = _v.copy(ship.position).sub(p.center), L = d.length(), suelo = p.R + 6; if (L < suelo) ship.position.addScaledVector(d, suelo / L - 1);
      st.vel.copy(ship.position).sub(prev).divideScalar(Math.max(dt, 1e-4));
      // el morro va siempre hacia el museo y cabecea con la pendiente: aunque haya que retroceder para coger la entrada, la nave no da la vuelta
      const radial = _u.copy(ship.position).sub(p.center).normalize(), fwd = rumboMuseo(s.ruta, _w), v = st.vel.length();
      const cabeceo = v > 1 ? clamp(st.vel.dot(radial) / v, -.8, .4) * smooth(5, 60, v) * smooth(1, .86, k) : 0;
      fwd.multiplyScalar(Math.sqrt(1 - cabeceo * cabeceo)).addScaledVector(radial, cabeceo);
      const up = _v.set(0, 1, 0).applyQuaternion(ship.quaternion).lerp(radial, smooth(0, .4, k)).normalize();
      ship.quaternion.slerp(lookQuat(fwd, up, _q), damp(3.2 * smooth(0, 1.4, s.t), dt));
      const alt = ship.position.distanceTo(p.center) - p.R;
      const heat = p.type === 4 ? smooth(p.R * .25, p.R * .05, alt) * .6 : smooth(p.R * .22, p.R * .06, alt) * smooth(.95, .7, k);
      S.heat.visible = heat > .01; S.heatMat.uniforms.uI.value = heat; st.shake = heat * .5; st.thr = .4 + heat * .4;
      if (heat > .3 && !s.heatMsg) { s.heatMsg = true; toast('Entrada atmosférica', 2); }
      if (k >= 1) { s.phase = 'descenso'; s.t = 0; s.q0 = ship.quaternion.clone(); S.gear.visible = true; toast('Desplegando tren de aterrizaje', 2); }
    } else if (s.phase === 'descenso') {
      const T = 4.8, k = clamp(s.t / T, 0, 1), e = k * k * k * (k * (k * 6 - 15) + 10);
      const S0 = siteWorld(p, _u); const n = siteNormal(p, _w);
      const rest = S0.clone().addScaledVector(n, 1.45);
      ship.position.lerpVectors(s.hover, rest, e);
      st.vel.copy(ship.position).sub(prev).divideScalar(Math.max(dt, 1e-4));
      ship.quaternion.slerpQuaternions(s.q0, lookQuat(s.f, n, _q), smooth(0, .6, k));
      S.gear.scale.y = clamp(k * 2.2, .01, 1); S.heat.visible = false; st.thr = .35 * (1 - k); st.shake = (1 - k) * .04;
      if (k >= 1) { s.phase = 'fin'; st.state = 'aterrizado'; st.landed = p; st.vel.set(0, 0, 0); st.shake = .25; audio?.thump(); showLanded(p); opts.onLand?.(p.def); }
    }
  }
  function showLanded(p) {
    H.root.classList.add('vl-tierra'); const c = H.k.land; setK('ln', p.def.nombre); setK('lm', (p.def.museo || 'Museo') + ' · ' + (p.def.tema || ''));
    setK('ld', p.def.descripcion || ''); c.style.display = 'block';
    setTimeout(() => c.querySelector('[data-a="visit"]').focus({ preventScroll: true }), 50);
  }
  function visit() {
    const p = st.landed; if (!p) return;
    if (typeof opts.onVisit === 'function') opts.onVisit(p.def);
    else toast('El museo de ' + (p.def.tema || p.def.nombre).toLowerCase() + ' abrirá sus puertas muy pronto', 3);
  }
  function takeoff() {
    if (st.state !== 'aterrizado') return;
    const p = st.landed; H.k.land.style.display = 'none'; H.root.classList.remove('vl-tierra');
    const n = siteNormal(p); const f = V(0, 0, -1).applyQuaternion(ship.quaternion);
    st.state = 'despegue'; st.seq = { t: 0, p, n, f, P0: ship.position.clone() };
    toast('Despegando de ' + p.def.nombre, 2); opts.onTakeoff?.(p.def);
  }
  function stepTakeoff(dt) {
    const s = st.seq; s.t += dt; const p = s.p;
    if (s.t < 3) {
      const k = s.t / 3, e = k * k;
      ship.position.copy(s.P0).addScaledVector(s.n, e * 60);
      S.gear.scale.y = clamp(1 - k * 2, .01, 1); st.thr = .6; st.shake = .08 * (1 - k);
      if (k > .5) S.gear.visible = false;
      st.vel.copy(s.n).multiplyScalar(40 * k);
    } else {
      const k = clamp((s.t - 3) / 4.5, 0, 1);
      const dir = s.f.clone().multiplyScalar(1).add(s.n.clone().multiplyScalar(.9)).normalize();
      const fwd = s.f.clone().lerp(dir, smooth(0, .4, k)).normalize();
      ship.quaternion.slerp(lookQuat(fwd, s.n, _q), damp(2, dt));
      // lo que subía se va apagando mientras entra el empuje hacia delante
      st.vel.set(0, 0, -1).applyQuaternion(ship.quaternion).multiplyScalar(380 * k * k + 30 * smooth(0, .5, k)).addScaledVector(s.n, 40 * (1 - smooth(0, .5, k)));
      ship.position.addScaledVector(st.vel, dt); st.thr = .5 + k * .5; st.shake = .05;
      if (k >= 1) { st.state = 'vuelo'; st.seq = null; st.landed = null; p.spinOn = true; setCinema(false); toast('Control manual', 1.6); }
    }
  }

  /* --- vuelo manual --- */
  function stepFlight(dt) {
    // palanca virtual: el ratón respecto al centro (zona muerta suave)
    const m = st.mouseIn ? st.mouse : _v.set(0, 0, 0);
    let sx = m.x, sy = m.y; const ml = Math.hypot(sx, sy);
    if (ml > 1) { sx /= ml; sy /= ml; }
    const dz = .06, scale = ml < dz ? 0 : (Math.min(ml, 1) - dz) / (1 - dz) / Math.max(Math.min(ml, 1), 1e-5);
    st.stick.set(sx * scale, sy * scale);
    const kx = (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0), ky = (keys.ArrowDown ? 1 : 0) - (keys.ArrowUp ? 1 : 0);
    const yawIn = clamp(st.stick.x + kx, -1, 1), pitchIn = clamp(st.stick.y + ky, -1, 1);
    const rollIn = (keys.KeyQ ? 1 : 0) - (keys.KeyE ? 1 : 0);
    const tgt = _w.set(-pitchIn * 1.25, -yawIn * 1.0, rollIn * 2.2);
    st.ang.lerp(tgt, damp(3.2, dt));
    gira(dt);

    const fwd = V(0, 0, -1).applyQuaternion(ship.quaternion), right = V(1, 0, 0).applyQuaternion(ship.quaternion), up = V(0, 1, 0).applyQuaternion(ship.quaternion);
    const thrustF = (keys.KeyW || touch.thrust ? 1 : 0) - (keys.KeyS ? 1 : 0);
    const strafe = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0), vert = (keys.KeyR ? 1 : 0) - (keys.KeyF ? 1 : 0);
    const wantBoost = (keys.ShiftLeft || keys.ShiftRight || touch.boost) && st.energy > .02;
    st.boost += ((wantBoost ? 1 : 0) - st.boost) * damp(5, dt);
    if (wantBoost) { st.energy = Math.max(0, st.energy - dt * .2); st.energyWait = 1.2; } else if ((st.energyWait -= dt) <= 0) st.energy = Math.min(1, st.energy + dt * .13);
    const A = 150 + st.boost * 560;
    const f = wantBoost ? Math.max(thrustF, 1) : thrustF;
    st.vel.addScaledVector(fwd, f * A * dt).addScaledVector(right, strafe * 70 * dt).addScaledVector(up, vert * 70 * dt);
    if (st.assist) {
      const vf = fwd.clone().multiplyScalar(st.vel.dot(fwd)); const vl = st.vel.clone().sub(vf);
      vl.multiplyScalar(Math.exp(-(strafe || vert ? .3 : 2.2) * dt)); if (!f) vf.multiplyScalar(Math.exp(-.25 * dt));
      st.vel.copy(vf).add(vl);
    } else st.vel.multiplyScalar(Math.exp(-.01 * dt));
    if (keys.Space || touch.brake) st.vel.multiplyScalar(Math.exp(-2.4 * dt));
    const maxSp = 340 + st.boost * 1260, sp = st.vel.length();
    if (sp > maxSp) st.vel.setLength(sp + (maxSp - sp) * damp(1.6, dt));
    st.thr += ((Math.max(f, 0) * (.6 + st.boost * .4)) - st.thr) * damp(6, dt);
    ship.position.addScaledVector(st.vel, dt);
    st.warpVis += (0 - st.warpVis) * damp(4, dt);

    // colisiones suaves con planetas y el sol
    for (const p of planets) {
      const d = _u.copy(ship.position).sub(p.center); const lim = p.R * (p.type === 4 ? 1.02 : 1) + 3.5;
      const dl = d.length();
      if (dl < lim) { d.normalize(); ship.position.copy(p.center).addScaledVector(d, lim); const vn = st.vel.dot(d); if (vn < 0) st.vel.addScaledVector(d, -vn * 1.4); st.shake = Math.max(st.shake, .5); if (st.warn <= 0) { toast('La superficie está muy cerca. Pulsa L para aterrizar.', 2.4); st.warn = 3; } }
    }
    const ds = ship.position.distanceTo(SUN_POS);
    if (ds < SUN_R * 1.6) { const d = ship.position.clone().sub(SUN_POS).normalize(); ship.position.copy(SUN_POS).addScaledVector(d, SUN_R * 1.6); st.vel.addScaledVector(d, -Math.min(st.vel.dot(d), 0) * 1.5); if (st.warn <= 0) { toast('Escudos térmicos al límite', 2.4); st.warn = 3; } }
    st.warn -= dt;
  }

  /* --- cámara --- */
  // Cada modo dice dónde querría estar la cámara (p), hacia dónde mirar (q), con qué brío llega (kp, kq), cuánto acompaña a la nave
  // (sigue) y el zoom. Al cambiar de modo se mezclan el de antes y el nuevo durante segundo y medio: nunca hay un salto. La cabina
  // va fija a la nave, y entrar o salir de ella es un corte.
  const cam = { modo: 'detras', antes: null, s: 1, p: camera.position.clone(), q: camera.quaternion.clone(), nave: ship.position.clone(), giro: 0, eje: V(1, 0, 0), ref: planets[0], f: V(0, 0, -1) };   // ref y f: el planeta y el rumbo de la última maniobra
  const nuevoObjetivo = () => ({ p: V(), q: new THREE.Quaternion(), kp: 5, kq: 7, sigue: 1, fov: 66 }), OA = nuevoObjetivo(), OB = nuevoObjetivo(), _f = V(), _l = V(), _a = V();
  const mira = (o, hacia, arriba) => { _m.lookAt(cam.p, hacia, arriba); o.q.setFromRotationMatrix(_m); };
  const MODOS = {
    detras(o) {   // detrás de la nave, algo por encima
      const q = ship.quaternion, rapido = clamp(st.vel.length() / 1500, 0, 1);
      o.p.set(-st.stick.x * 1.2, 3.6 + st.boost * .4 - st.stick.y * .8, 15 + st.boost * 4 + rapido * 3).applyQuaternion(q).add(ship.position);
      mira(o, _l.set(0, 1.2, -28).applyQuaternion(q).add(ship.position), _a.set(0, 1, 0).applyQuaternion(q));
      o.kp = 5; o.kq = 7; o.sigue = 1; o.fov = 66 + st.boost * 12 + rapido * 6 + st.warpVis * 38;
    },
    planeta(o) {   // detrás de la nave y mirando hacia el horizonte: cuanto más alto se va, más abajo queda y más se inclina la cámara
      const s = st.seq, radial = _a.copy(ship.position).sub(cam.ref.center), r = radial.length(); radial.divideScalar(r);
      if (s?.phase === 'aprox') rumboMuseo(s.ruta, cam.f); else if (s?.f) cam.f.copy(s.f);
      _f.copy(cam.f).addScaledVector(radial, -cam.f.dot(radial)).normalize();
      const sube = st.state === 'aterrizaje' ? 0 : smooth(0, 1.5, (s?.t ?? 9) - 3), baja = Math.max(.34, Math.acos(clamp(cam.ref.R / r, 0, 1)) * .86);
      const b = baja + (.12 - Math.asin(clamp(_l.set(0, 0, -1).applyQuaternion(ship.quaternion).dot(radial), -1, 1)) - baja) * sube, c = Math.cos(b), n = Math.sin(b);   // al despegar, acompaña al morro
      const alto = _l.copy(_f).multiplyScalar(n).addScaledVector(radial, c), dir = _f.multiplyScalar(c).addScaledVector(radial, -n);
      o.p.copy(ship.position).addScaledVector(dir, -27).addScaledVector(alto, 3.2);
      mira(o, dir.multiplyScalar(60).add(ship.position).addScaledVector(alto, 3.2), alto);
      o.kp = 1.6; o.kq = 2.5; o.sigue = 1; o.fov = 60;
    },
    museo(o, dt) {   // da la vuelta despacio alrededor del museo, empezando desde donde ya estaba
      const n = siteNormal(cam.ref, _a), S0 = siteWorld(cam.ref, _f); cam.giro += .07 * dt;
      _l.copy(cam.eje).addScaledVector(n, -cam.eje.dot(n)).normalize(); o.p.copy(S0).addScaledVector(n, 23).addScaledVector(_l, 47 * Math.cos(cam.giro)).addScaledVector(_l.cross(n), 47 * Math.sin(cam.giro));
      mira(o, _l.copy(ship.position).addScaledVector(n, 2), n);
      o.kp = st.state === 'aterrizado' ? 1.2 : 1.8; o.kq = 3; o.sigue = 0; o.fov = 56;
    },
  };
  function modoCamara() {
    if (st.state === 'aterrizado' || (st.state === 'aterrizaje' && st.seq.phase !== 'aprox') || (st.state === 'despegue' && st.seq.t < 3)) return 'museo';
    if (st.state === 'aterrizaje' || st.state === 'despegue') return 'planeta';
    return st.cam === 'cabina' ? 'cabina' : 'detras';
  }
  function stepCamera(dt) {
    cam.ref = st.landed || st.seq?.p || cam.ref; const modo = modoCamara(), avance = _v.copy(ship.position).sub(cam.nave); cam.nave.copy(ship.position);
    if (modo !== cam.modo) {
      if (modo === 'museo') { cam.eje.copy(cam.p).sub(siteWorld(cam.ref, _l)); cam.giro = 0; }
      if (cam.modo === 'cabina') { cam.p.set(0, 3.4, 7).applyQuaternion(ship.quaternion).add(ship.position); cam.q.copy(ship.quaternion); cam.antes = null; cam.s = 1; }
      else { cam.antes = modo === 'cabina' ? null : cam.modo; cam.s = cam.antes ? 0 : 1; }
      cam.modo = modo;
    }
    let fov = 66, k = 4;
    if (modo === 'cabina') {
      const q = ship.quaternion; cam.p.set(0, .82, -1.25).applyQuaternion(q).add(ship.position);
      cam.q.copy(q).multiply(_q.setFromEuler(_e.set(0, 0, shipVis.rotation.z * .4))); fov = 66 + st.boost * 12 + clamp(st.vel.length() / 1500, 0, 1) * 6 + st.warpVis * 38;
    } else {
      let o = OB; MODOS[modo](OB, dt);
      if (cam.antes) {
        cam.s = Math.min(1, cam.s + dt / 1.5); const s = smooth(0, 1, cam.s), a = OA;
        if (cam.s >= 1) cam.antes = null;
        else { MODOS[cam.antes](OA, dt); a.p.lerp(o.p, s); a.q.slerp(o.q, s); for (const x of ['kp', 'kq', 'sigue', 'fov']) a[x] += (o[x] - a[x]) * s; o = a; }
      }
      cam.p.addScaledVector(avance, o.sigue).lerp(o.p, damp(o.kp, dt)); cam.q.slerp(o.q, damp(o.kq, dt)); fov = o.fov;
      const { p } = cerca, d = _l.copy(cam.p).sub(p.center), L = d.length(); if (L < p.R + 3.5) cam.p.addScaledVector(d, (p.R + 3.5) / L - 1);   // nunca bajo el suelo
    }
    S.canopy.visible = modo !== 'cabina';
    camera.position.copy(cam.p); camera.quaternion.copy(cam.q);
    if (st.shake > .001 && !reduceMotion) { const t = st.time, a = st.shake * .2; camera.position.add(_l.set(temblor(t, 1), temblor(t, 2), temblor(t, 3)).multiplyScalar(a)); camera.rotateZ(temblor(t, 4) * st.shake * .006); }
    st.shake *= Math.exp(-3 * dt);
    camera.fov += (fov - camera.fov) * damp(k, dt); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  }

  /* --- efectos por frame --- */
  let ralenti = .25, faltaEstela = 0, brilloPolvo = 1;
  function stepEffects(dt) {
    const t = st.time, luzT = st.state === 'aterrizado' ? 0 : 1; st.llama += (st.thr - st.llama) * damp(8, dt);
    cielo.update(t, null, esc); skyCam.quaternion.copy(camera.quaternion); if (skyCam.fov !== camera.fov || skyCam.aspect !== camera.aspect) { skyCam.fov = camera.fov; skyCam.aspect = camera.aspect; skyCam.updateProjectionMatrix(); }
    sun.material.uniforms.uTime.value = t;
    const wv = Math.max(st.warpVis, 0); tunnel.visible = wv > .02; tunnelMat.uniforms.uI.value = wv; tunnelMat.uniforms.uTime.value = t;
    // nave: alabeo visual, luces
    const bankT = st.state === 'vuelo' ? clamp(st.ang.y * .55 - st.ang.z * 0, -.8, .8) : 0;
    shipVis.rotation.z += (bankT - shipVis.rotation.z) * damp(4, dt);
    shipVis.rotation.x += ((st.state === 'vuelo' ? -st.ang.x * .08 : 0) - shipVis.rotation.x) * damp(4, dt);
    shipVis.position.y = st.state === 'aterrizado' ? 0 : Math.sin(t * 1.3) * .05;
    const blink = (t % 1.4) < .12; S.nav[0].visible = S.nav[1].visible = blink || (t % 1.4 > .25 && t % 1.4 < .3); S.nav[2].visible = (t % 2) < .08;
    ralenti += ((luzT ? .25 : .08) - ralenti) * damp(3, dt); const pw = ralenti + st.llama * .9 * luzT + st.boost * .9 + wv * 1.2;
    S.flameMat.uniforms.uTime.value = t; S.flameMat.uniforms.uPower.value = clamp(pw, 0, 1.6);
    S.flames.forEach((f, i) => { f.scale.z = .25 + pw * 1.1 + Math.sin(t * 40 + i) * .04; });
    engineLight.intensity = 12 + pw * 32;
    S.heatMat.uniforms.uTime.value = t;
    // sol
    _v.copy(SUN_POS).sub(ship.position).normalize(); sunLight.position.copy(ship.position).addScaledVector(_v, 100); sunLight.target.position.copy(ship.position);
    // planetas
    for (const p of planets) {
      const near = p.center.distanceTo(ship.position) < p.R * 5;
      if (p.spinOn && !near) p.spin.rotation.y += p.rotSpeed * dt;
      p.mat.uniforms.uTime.value = t; if (p.clouds) { p.clouds.material.uniforms.uTime.value = t; if (p.spinOn && !near) p.clouds.rotation.y += p.rotSpeed * 1.3 * dt; }
      const cd = camera.position.distanceTo(p.center); p.atmo.material.uniforms.uInside.value = smooth(p.R * 1.13, p.R * 1.02, cd);
      if (p.clouds) p.clouds.material.uniforms.uFade.value = smooth(p.R * 1.02, p.R * 1.05, cd); // bajo las nubes no taparlas
      const mu = p.museum.userData; mu.beamMat.uniforms.uTime.value = t; mu.beamMat.uniforms.uFade.value = smooth(p.R * .6, p.R * 1.6, ship.position.distanceTo(p.center) - p.R) * .9 + .1;
      mu.beacon.visible = (t + p.R) % 1.6 < .9;
      mu.detalle.visible = cd < p.R * 12;   // más lejos mide menos de cinco píxeles
    }
    if (lampara.userData.p !== cerca.p || cerca.alt < cerca.p.R) { const m = cerca.p.museum; lampara.userData.p = cerca.p; m.updateWorldMatrix(true, false); lampara.position.set(-18, m.userData.padH + 20, 15).applyMatrix4(m.matrixWorld); lampara.color.copy(m.userData.luz); }
    // polvo espacial
    const v = st.vel, spd = v.length(); const streak = clamp(.012 + spd / 1400 * .05 + Math.max(st.warpVis, 0) * .08, 0, .2);
    const cp = camera.position, half = BOX / 2; brilloPolvo += (luzT - brilloPolvo) * damp(2, dt);
    const bright = clamp(.15 + spd / 600, .15, 1) * brilloPolvo;
    for (let i = 0; i < DUST; i++) {
      const o = i * 3;
      const x = cp.x + (((dustOff[o] - cp.x) % BOX + BOX) % BOX) - half, y = cp.y + (((dustOff[o + 1] - cp.y) % BOX + BOX) % BOX) - half, z = cp.z + (((dustOff[o + 2] - cp.z) % BOX + BOX) % BOX) - half;
      const j = i * 6; dustPos[j] = x; dustPos[j + 1] = y; dustPos[j + 2] = z;
      dustPos[j + 3] = x - v.x * streak - .3; dustPos[j + 4] = y - v.y * streak; dustPos[j + 5] = z - v.z * streak;
      const d = Math.hypot(x - cp.x, y - cp.y, z - cp.z) / half; const a = Math.max(0, 1 - d) * bright;
      dustCol[j] = .8 * a; dustCol[j + 1] = .75 * a; dustCol[j + 2] = 1 * a; dustCol[j + 3] = .35 * a * .3; dustCol[j + 4] = .25 * a * .3; dustCol[j + 5] = .7 * a * .3;
    }
    dg.attributes.position.needsUpdate = true; dg.attributes.color.needsUpdate = true;
    // estela: la misma cantidad por segundo a cualquier refresco, repartida a lo largo de lo recorrido en el fotograma
    faltaEstela = Math.min(6, faltaEstela + luzT * (st.llama * 2 + st.boost * 3) * 120 * dt); const emit = Math.floor(faltaEstela); faltaEstela -= emit;
    if (emit) {
      S.group.updateWorldMatrix(true, false); const q = ship.quaternion;
      for (let e = 0; e < emit; e++) for (const nz of S.nozzles) {
        const f = Math.random() * dt, w = _v.copy(nz).applyMatrix4(S.group.matrixWorld).addScaledVector(v, -f), i = trHead; trHead = (trHead + 1) % TR;
        const back = _w.set(0, 0, 1).applyQuaternion(q).multiplyScalar(18 + Math.random() * 10);
        trVel[i * 3] = v.x * .92 + back.x + (Math.random() - .5) * 3; trVel[i * 3 + 1] = v.y * .92 + back.y + (Math.random() - .5) * 3; trVel[i * 3 + 2] = v.z * .92 + back.z + (Math.random() - .5) * 3;
        trPos[i * 3] = w.x + trVel[i * 3] * f; trPos[i * 3 + 1] = w.y + trVel[i * 3 + 1] * f; trPos[i * 3 + 2] = w.z + trVel[i * 3 + 2] * f; trLife[i] = 1;
      }
    }
    for (let i = 0; i < TR; i++) { if (trLife[i] <= 0) continue; trLife[i] = Math.max(0, trLife[i] - dt * 1.6); trPos[i * 3] += trVel[i * 3] * dt; trPos[i * 3 + 1] += trVel[i * 3 + 1] * dt; trPos[i * 3 + 2] += trVel[i * 3 + 2] * dt; }
    tg.attributes.position.needsUpdate = true; tg.attributes.aLife.needsUpdate = true;
    trail.visible = cam.modo !== 'cabina';
    // audio
    if (audio) audio.set(st.llama, clamp(spd / 1500, 0, 1), st.boost, wv);
  }

  /* --- HUD por frame --- */
  const _p = V();
  let cajas = [], cajasT = 0;   // lo que ocupan los paneles y los botones, para no escribir debajo; se mide de vez en cuando y al cambiar de tamaño
  function mideCajas() {
    const r0 = H.root.getBoundingClientRect(); cajas = [];
    for (const n of [...H.root.querySelectorAll('.vl-panel,.vl-tb,button'), ...document.querySelectorAll('.vl-toast.vl-show,.fx-aviso.fx-on,.fx-panel.fx-on,.lg-aviso')]) {   // también los avisos de los fenómenos y los de la nave
      const r = n.getBoundingClientRect(); if (r.width > 0 && !n.closest('.vl-pause')) cajas.push([r.left - r0.left - 2, r.top - r0.top - 2, r.right - r0.left + 2, r.bottom - r0.top + 2]);
    }
  }
  const pisa = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  function stepHUD(dt) {
    if (!st.hud) return;
    const W = lienzo.w, Hh = lienzo.h;
    if ((cajasT -= dt) <= 0) { cajasT = .4; mideCajas(); }
    const spd = st.vel.length() * KM;
    setK('spd', spd >= 10000 ? (spd / 1000).toFixed(1).replace('.', ',') + 'k' : Math.round(spd).toLocaleString('es-ES'));
    pon(H.k.thr, 'transform', `scaleX(${st.llama.toFixed(3)})`); pon(H.k.nrg, 'transform', `scaleX(${st.energy.toFixed(3)})`);
    clase(H.k.nrg, 'vl-poca', st.energy < .2);
    conmuta(H.k.asist, st.assist); conmuta(H.k.cam, st.cam !== 'tercera'); setK('camv', st.cam === 'tercera' ? ' · exterior' : ' · cabina'); conmuta(H.k.snd, suena());
    const T = planets[st.target]; const dist = Math.max(0, T.center.distanceTo(ship.position) - T.R);
    setK('tn', T.def.nombre); setK('tt', (T.def.tema ? T.def.tema + ' · ' : '') + (T.def.museo || ''));
    setK('td', fmtDist(dist)); clase(H.k.td.parentElement, 'vl-larga', H.k.td._v.length > 10);
    const closing = st.vel.dot(_v.copy(T.center).sub(ship.position).normalize());
    setK('te', closing > 5 ? fmtTime(dist / closing) : '—');
    // stick
    const sx = st.stick.x * Math.min(W, Hh) * .36, sy = st.stick.y * Math.min(W, Hh) * .36;
    const showStick = st.state === 'vuelo' && st.cam !== 'nada';
    pon(H.stick, 'display', showStick ? '' : 'none'); pon(H.stickLine, 'display', showStick ? '' : 'none');
    pon(H.stick, 'transform', `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)`);
    pon(H.stickLine, 'transform', `rotate(${Math.atan2(sy, sx).toFixed(3)}rad) scaleX(${(Math.hypot(sx, sy) / 100).toFixed(3)})`);
    // marcadores de planetas
    const camF = V(0, 0, -1).applyQuaternion(camera.quaternion);
    planets.forEach((p, i) => {
      const m = markEls[i]; const isT = i === st.target;
      _p.copy(p.center); const toP = _p.clone().sub(camera.position); const front = toP.dot(camF) > 0; _p.project(camera);
      const x = (_p.x * .5 + .5) * W, y = (-_p.y * .5 + .5) * Hh; const on = front && x > -40 && x < W + 40 && y > -40 && y < Hh + 40;
      const d = toP.length(); const angR = Math.atan(p.R / Math.max(d, 1)) / (camera.fov * Math.PI / 360) * Hh / 2;
      let hid = false; for (const o of planets) { if (o === p) continue; const oc = _u.copy(o.center).sub(camera.position); const tt = oc.dot(toP) / d; if (tt > 0 && tt < d && oc.lengthSq() - tt * tt < o.R * o.R) { hid = true; break; } }
      const show = on && !hid && !st.cinema && angR < Hh * .35;
      m.ve = on && !hid; m.rot = show; m.x = x; m.y = y; m.r = angR; m.d = d;
      pon(m.el, 'display', show ? '' : 'none');
      if (show) {
        const ds = fmtDist(Math.max(0, d - p.R)); if (ds !== m.last) { m.dd.textContent = ds; m.last = ds; m.an = Math.max(p.def.nombre.length, ds.length) * 6.7 + 6; }
        m.rx = clamp(x, m.an / 2 + 4, W - m.an / 2 - 4); m.ry = y - Math.max(angR, isT ? 8 : -2) - 34;   // el rótulo va encima del planeta y no se sale por los lados
        pon(m.el, 'transform', `translate(${m.rx.toFixed(1)}px,${m.ry.toFixed(1)}px) translate(-50%,-50%)`); clase(m.el, 'vl-on', isT);
      }
      if (isT) {
        if (on && !st.cinema && angR < Hh * .75) { const s = Math.round(Math.max(angR * 2 + 16, 30) / 2) * 2; pon(H.br, 'display', 'block'); pon(H.br, 'width', s + 'px'); pon(H.br, 'height', s + 'px'); pon(H.br, 'transform', `translate(${(x - s / 2).toFixed(1)}px,${(y - s / 2).toFixed(1)}px)`); pon(H.arrow, 'display', 'none'); }
        else {
          pon(H.br, 'display', 'none');
          if (st.cinema || on) { pon(H.arrow, 'display', 'none'); return; }
          // flecha en el borde hacia el objetivo
          const loc = toP.clone().applyQuaternion(camera.quaternion.clone().invert()); let ax = loc.x, ay = -loc.y; const al = Math.hypot(ax, ay) || 1; ax /= al; ay /= al;
          const R = Math.min(W, Hh) * .42; const ex = W / 2 + ax * R, ey = Hh / 2 + ay * R;
          pon(H.arrow, 'display', 'block'); pon(H.arrow, 'transform', `translate(${(ex - 10).toFixed(1)}px,${(ey - 9).toFixed(1)}px) rotate(${(Math.atan2(ay, ax) + Math.PI / 2).toFixed(3)}rad)`);
        }
      }
    });
    // los rótulos no se pisan: manda el del objetivo y luego el más cercano; los que caen debajo de un panel se apagan
    const puestos = [];
    for (const m of orden.sort((a, b) => (b.i === st.target) - (a.i === st.target) || a.d - b.d)) {
      if (!m.rot) continue; const c = [m.rx - m.an / 2, m.ry - 22, m.rx + m.an / 2, m.ry + 22], tapado = cajas.some(b => pisa(c, b)), mudo = !tapado && puestos.some(b => pisa(c, b));
      m.cl.tapado = tapado; m.cl.mudo = mudo; clase(m.el, 'vl-tapado', tapado); clase(m.el, 'vl-mudo', mudo); if (!tapado && !mudo) puestos.push(c);
    }
    // indicaciones contextuales
    let prompts = '';
    if (st.state === 'vuelo') {
      const n = cerca;
      if (n.alt < n.p.R * 4) prompts += `<button class="vl-btn" data-a="land"><kbd>L</kbd>Aterrizar en ${n.p.def.nombre}</button>`;
      const dT = T.center.distanceTo(ship.position);
      if (dT > T.R * 7) prompts += `<button class="vl-btn" data-a="warp"><kbd>J</kbd>Salto a ${T.def.nombre}</button>`;
      if (n.p !== st.lastNear && n.alt < n.p.R * 1.6) { st.lastNear = n.p; toast('Órbita de ' + n.p.def.nombre + ' · ' + (n.p.def.tema || ''), 2.4); }
      if (n.alt > n.p.R * 3) st.lastNear = null;
    }
    if (H.prompts.dataset.h !== prompts) { H.prompts.innerHTML = prompts; H.prompts.dataset.h = prompts; }
    if (toastT > 0 && (toastT -= dt) <= 0) H.toast.classList.remove('vl-show');
    drawRadar();
  }
  let radarT = 0;
  function drawRadar() {
    if ((radarT = (radarT + 1) % 3) !== 0) return;
    const c = H.radar, g = rg, w = c.width, h = c.height, cx = w / 2, cy = h / 2, R = w / 2 - 8;
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(170,140,255,.28)'; g.lineWidth = 2;
    for (const k of [1, .66, .33]) { g.beginPath(); g.arc(cx, cy, R * k, 0, Math.PI * 2); g.stroke(); }
    g.beginPath(); g.moveTo(cx, cy - R); g.lineTo(cx, cy + R); g.moveTo(cx - R, cy); g.lineTo(cx + R, cy); g.stroke();
    const inv = ship.quaternion.clone().invert();
    planets.forEach((p, i) => {
      const l = p.center.clone().sub(ship.position).applyQuaternion(inv); const d = l.length();
      const rr = Math.min(1, Math.log10(1 + d / 150) / Math.log10(1 + 60000 / 150)) * R;
      const hz = Math.hypot(l.x, l.z) || 1; const x = cx + l.x / hz * rr, y = cy + l.z / hz * rr;
      const col = p.def.atmosfera || '#b59bff';
      const yo = clamp(-l.y / Math.max(d, 1), -1, 1) * 14;
      g.strokeStyle = col; g.globalAlpha = .6; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + yo); g.stroke(); g.globalAlpha = 1;
      g.fillStyle = col; g.beginPath(); g.arc(x, y + yo, i === st.target ? 7 : 5, 0, Math.PI * 2); g.fill();
      if (i === st.target) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(x, y + yo, 11, 0, Math.PI * 2); g.stroke(); }
    });
    g.fillStyle = '#e9e2ff'; g.beginPath(); g.moveTo(cx, cy - 9); g.lineTo(cx + 6, cy + 6); g.lineTo(cx - 6, cy + 6); g.closePath(); g.fill();
  }

  /* --- tamaño --- */
  // el tamaño nuevo se apunta y se aplica al pintar: cambiarlo antes borraría el lienzo y se vería un fotograma en negro
  const lienzo = { w: 0, h: 0, nuevo: true };
  function mide() { const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight; if (w === lienzo.w && h === lienzo.h) return; lienzo.w = w; lienzo.h = h; lienzo.nuevo = true; cajasT = 0; }
  function resize() {
    if (!lienzo.nuevo) return; lienzo.nuevo = false; const { w, h } = lienzo;
    renderer.setPixelRatio(densidad(quality, w, h)); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  const ro = new ResizeObserver(mide); ro.observe(canvas); mide(); resize();

  /* --- preparación: lo que se va a ver en todo el viaje se compila en paralelo y se dibuja una vez, a oscuras, antes del primer fotograma --- */
  let listo = false, vivo = true;
  const mini = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: composer.renderTarget1.samples }), camPlano = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const seguir = () => vivo, encargos = new Set(), estrena = (escena, camara, op) => estrenar(renderer, escena, camara, { destino: mini, turno: cielo.horno.turno, vivo: seguir, ...op });
  /** Para lo que añadan otros módulos (fenómenos): se compila sin parar el juego y se estrena, y ya puede salir en escena sin tirón.
   *  `aparte`: no va en la escena, se dibuja solo (un pase de pantalla, un gas volumétrico), así que no lleva sus luces. */
  function preparar(objeto, { aparte = false } = {}) {
    const p = (async () => {
      await compilarSinParar(renderer, [aparte ? [objeto, camPlano] : [objeto, camera, , scene]], { rt: composer.readBuffer, vivo: seguir }); if (!vivo) return;
      await (aparte ? estrena(objeto, camPlano) : estrena(scene, camera, { objetos: objeto }));
    })().catch(e => console.warn('vuelo: preparar', e)).finally(() => encargos.delete(p));
    encargos.add(p); return p;
  }
  async function prepararTodo() {
    hito('montado');
    const [enDestino, enLienzo] = revelado.escenas(), aparte = new THREE.Scene(), plano = new THREE.PlaneGeometry();   // lo que usa el generador de reflejos
    aparte.add(new THREE.Mesh(plano, pmrem._blurMaterial), new THREE.Mesh(plano, new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthTest: false, depthWrite: false })));
    await compilarSinParar(renderer, [[scene, camera], [skyScene, skyCam], [envScene, envCam], [aparte, camera], [enDestino, camera], [enLienzo, camera, null]], { rt: composer.readBuffer, vivo: seguir });
    hito('compilado'); await preguntar(renderer, seguir); hito('preguntado'); sinPintar(false); await cielo.horno.listo(); hito('ruido'); if (!vivo) return;   // la luna lee el ruido, y el programa que hornea se estrena también ahora
    await cielo.horno.primero(async () => {   // el cielo se sigue horneando después
      const hueco = envRT; envRT = pmrem.fromScene(envScene, .02); scene.environment = envRT.texture; hueco.dispose(); plano.dispose();
      await cielo.horno.turno(true); if (!vivo) return;
      await estrena(skyScene, skyCam, { tapado: true }); hito('cielo estrenado'); if (!vivo) return;
      await estrena(scene, camera, { tapado: true });
    });
    hito('estrenado'); if (!vivo) return;
    await Promise.race([cielo.listo, new Promise(ok => setTimeout(ok, 4000))]); hito('cielo'); if (!vivo) return;   // la Vía Láctea ya hecha; si tarda, aparece poco a poco
    await Promise.all([...encargos]); if (!vivo) return;   // lo que ya hayan traído otros módulos (createFlight, abajo): pintarlo a medio compilar pararía la página
    cielo.enciende();
    listo = true; update(0); await cielo.horno.turno(); hito('primer fotograma');
  }
  let preparado = cielo.horno.deprisa(prepararTodo()).catch(e => { console.warn('vuelo: preparar', e); sinPintar(false); listo = true; });

  /* --- bucle --- */
  let raf = 0, last = 0;
  function update(dt) {
    if (!listo || !vivo) return;
    dt = clamp(dt ?? 1 / 60, 0, .05); resize();
    if (!st.paused) {
      st.time += dt; mideCerca();
      if (st.running) {
        if (st.state === 'vuelo') stepFlight(dt);
        else if (st.state === 'salto') stepWarp(dt);
        else if (st.state === 'aterrizaje') stepLanding(dt);
        else if (st.state === 'despegue') stepTakeoff(dt);
      } else {
        ship.position.addScaledVector(st.vel, dt);
      }
      stepCamera(dt); stepEffects(dt);
    }
    stepHUD(dt);
    pinta();
  }
  function frame(ts) { raf = requestAnimationFrame(frame); const dt = last ? (ts - last) / 1000 : 1 / 60; last = ts; update(dt); }

  const api = {
    get state() { return st.state; }, get enSalto() { return st.state === 'salto'; },
    get ship() { return ship; }, scene, camera, renderer, composer, bloom, planets: planets.map(p => p.def),
    sol: { posicion: SUN_POS, radio: SUN_R }, rendimientoPropio: true, preparar, get escalaImagen() { return esc; },
    /** Se cumple cuando se puede enseñar. Tras start(), también con lo que otros módulos hayan metido en la escena. */
    get preparado() { return preparado; },
    start() {
      st.running = true; ensureAudio(); audio?.ac.resume(); if (!raf) { last = 0; raf = requestAnimationFrame(frame); } toast(isTouch ? 'Arrastra para dirigir la nave' : 'Control manual · buen viaje, capitán', isTouch ? 3.2 : 2.4);
      // lo que otros módulos hayan metido en la escena mientras tanto se compila también antes de volver a pintar
      if (listo) { listo = false; preparado = Promise.all([...encargos, compilarSinParar(renderer, [[scene, camera]], { rt: composer.readBuffer, vivo: seguir })]).then(() => { listo = true; last = 0; }); }
      return api;
    },
    stop() { cancelAnimationFrame(raf); raf = 0; audio?.ac.suspend?.(); return api; },
    preview() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } return api; },
    update,
    pause(p = true) { setPaused(p); },
    setTarget(id) { const i = planets.findIndex(p => p.def.id === id); if (i >= 0) st.target = i; },
    landOn(id) { return landOn(id); },
    takeoff() { takeoff(); },
    warpTo(id) { api.setTarget(id); startWarp(); },
    setSound(on) { sonido(!!on); },
    dispose() {
      if (!vivo) return; api.stop(); vivo = false; ro.disconnect();
      window.removeEventListener('keydown', onKey); window.removeEventListener('keyup', onKey); window.removeEventListener('blur', onBlur);
      window.removeEventListener('pointermove', onMove); document.removeEventListener('mouseleave', onLeave);
      canvas.removeEventListener('click', onClick); canvas.removeEventListener('touchstart', onTouchStart); canvas.removeEventListener('touchmove', onTouchMove); canvas.removeEventListener('touchend', onTouchEnd); canvas.removeEventListener('touchcancel', onTouchEnd);
      H.root.remove(); audio?.dispose();
      for (const e of [scene, envScene]) e.traverse(o => { o.geometry?.dispose?.(); const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []; ms.forEach(m => { m.map?.dispose?.(); m.dispose?.(); }); });
      cielo.dispose(); liberarCompartido(renderer); mini.dispose(); envRT.dispose(); pmrem.dispose(); revelado.dispose(); bloom.dispose(); composer.dispose(); renderer.dispose();
      if (opts.propio) renderer.forceContextLoss();   // el lienzo es solo para este viaje: se devuelve ya la memoria de la gráfica
    },
  };
  return api;
}

/** Para la nave: como init, pero espera a que esté todo listo para verse. El lienzo tiene que ser nuevo; al cerrar no se puede volver a usar. */
export async function createFlight({ canvas, onExit, ...rest } = {}) {
  const v = init(canvas, { propio: true, onExit, ...rest });
  // Quien vaya a meter algo en la escena, como los fenómenos, lo hace ya y se compila a la vez que el vuelo. Si espera a `modeready` se compila después, y es lo último que se espera.
  dispatchEvent(new CustomEvent('malkevnia:modomontado', { detail: { mode: 'vuelo', instancia: v } }));
  await v.preparado; return v;
}
export default init;

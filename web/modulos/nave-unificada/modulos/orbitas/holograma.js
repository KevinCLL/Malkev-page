//# allFunctionsCalledOnLoad
// holograma.js · La maqueta 3D del sistema (Three.js)
//
//   const h = new Holograma(sim, { detalle: 'puente' | 'pantalla', centro, calidad });
//   escena.add(h.group);  h.update(dt, camara, altoPx);  h.dispose();
//
// Todo se dibuja en los ejes de la simulación, con las distancias que da mapa.js. Los planetas se
// iluminan con la posición física de sus estrellas y de lo que las tapa, así que las sombras de los
// eclipses (umbra y penumbra) caen donde de verdad caen. No crea renderer, bucle ni luces.

import * as THREE from 'three';
import { Mapa } from './mapa.js';
import { TAU, clamp, dot, makeRng, norm, smooth, sub, unit } from './kepler.js';
import { esGaseosoTipo } from './cuerpos.js';

const N_ORBITA = 200, MAX_SOLES = 3, MAX_OCL = 3;
export const COLOR = { orbita: 0x8f78e8, luna: 0x7f74b8, estrella: 0xffd9a0, cometa: 0x9fd4ff, nave: 0xffc27a, ruta: 0xffb45e, destino: 0x6affc8, acento: 0xb59bff, brillo: 0x7fd6ff, lagrange: 0x7fd6ff };

/* ================================================================== */
/*  Sombreadores                                                        */
/* ================================================================== */

// uCero vale siempre 0. Un bucle que empieza en un uniform no lo despliega el compilador de Direct3D, que si no
// copia el ruido entero en cada octava y tarda medio segundo por planeta la primera vez que se carga la nave.
export const RUIDO_BASE = /* glsl */`
uniform int uCero;
// Ruido de valor. Las ocho esquinas de la celda se sortean de cuatro en cuatro: la tercera parte de instrucciones
float ruido(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  vec4 X=fract((i.x+vec4(0,1,0,1))*.1031), Y=fract((i.y+vec4(0,0,1,1))*.103), S=X+Y, Q=2.*X*Y+33.33*S; vec2 Z=fract((i.z+vec2(0,1))*.0973), z=Z*(Z+33.33);
  vec4 a=Q+z.x, b=Q+z.y, h=mix(fract((S+2.*a)*(Z.x+a)),fract((S+2.*b)*(Z.y+b)),f.z); vec2 c=mix(h.xz,h.yw,f.x); return mix(c.x,c.y,f.y); }`;
// Las octavas también van en un uniform: así una luna y un planeta de la misma familia comparten programa
const RUIDO = /* glsl */`${RUIDO_BASE}
uniform int uOctavas;
float fbm(vec3 p){ float a=.5,s=0.; for(int i=uCero;i<uOctavas;i++){ s+=a*ruido(p); p=p*2.03+vec3(1.7,9.2,3.1); a*=.5; } return s; }`;
// Direct3D da NaN donde el navegador de pruebas perdona: pow de una base negativa (basta el redondeo de 1.-dot),
// atan(0,0). Un solo píxel así, repartido por el resplandor, son cuadrados negros o la pantalla entera en negro.
// Las cuentas van protegidas una a una y esto es la red: clamp quita NaN e infinitos y pone techo al brillo.
const FIN = /* glsl */`
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=clamp(gl_FragColor,vec4(0.),vec4(48.,48.,48.,1.));`;
const ANG = /* glsl */`float ang(vec2 v){ return dot(v,v)>1e-12?atan(v.y,v.x):0.; }`;

const VERT_ESFERA = /* glsl */`
varying vec3 vP,vNw,vVw,vVo;
void main(){ vP=normalize(position); vec4 w=modelMatrix*vec4(position,1.); vNw=normalize(mat3(modelMatrix)*position); vVw=normalize(cameraPosition-w.xyz); vVo=normalize(transpose(mat3(modelMatrix))*vVw); gl_Position=projectionMatrix*viewMatrix*w; }`;

// Luz física: cada estrella tapada en parte por lunas o planeta, con su penumbra
const SOLES = /* glsl */`
uniform vec4 uSol[${MAX_SOLES}]; uniform vec3 uLuz[${MAX_SOLES}]; uniform vec4 uOcl[${MAX_OCL}];
float visible(vec3 P,int s){ float v=1.; vec3 S=uSol[s].xyz; float rs=uSol[s].w;
  for(int j=uCero;j<${MAX_OCL};j++){ if(uOcl[j].w<=0.) continue; vec3 d=uOcl[j].xyz-P; float L=length(d); d/=L; if(dot(d,S)<=0.) continue;
    float ang=asin(clamp(length(cross(d,S)),0.,1.)), ro=asin(min(uOcl[j].w/L,1.)), a=rs+ro, b=abs(ro-rs);
    float k=clamp((a-ang)/max(a-b,1e-6),0.,1.); v*=1.-k*k*(3.-2.*k)*min(1.,(ro*ro)/(rs*rs)); }
  return v; }`;

const FRAG_PLANETA = /* glsl */`
uniform mat3 uGiro; uniform vec3 uPal[4],uAtm; uniform vec4 uF; uniform float uSem,uT,uHolo,uLuces,uApaga; varying vec3 vP,vNw,vVw,vVo;
${RUIDO}
${SOLES}
void main(){ vec3 P=normalize(vP); // con MSAA, en el borde vP llega estirado
  vec3 p=uGiro*P, col, emis=vec3(0.); float agua=0., nube=0., ciudad=0.; vec3 s=vec3(uSem,uSem*1.7,uSem*.6);
#if FAMILIA==0
  float w=fbm(vec3(p.xy*2.4,p.z*5.)+s)-.5, b=p.z*uF.x+w*uF.y;
  float t1=ruido(vec3(b,uSem,.5)), t2=ruido(vec3(b*2.6+5.,uSem+3.,.5));
  col=mix(uPal[0],uPal[1],smoothstep(.25,.75,t1)); col=mix(col,uPal[2],smoothstep(.5,.85,t2)*.75);
  vec3 m=vec3(cos(uSem*3.),sin(uSem*3.),-.38); float d=length((p-normalize(m))*vec3(1.,1.,2.));
  col=mix(col,uPal[3],smoothstep(.27,.15,d+.05*w)*uF.z);
  col*=.86+.3*fbm(p*vec3(7.,7.,26.)+w*4.+s);
#elif FAMILIA==1
  float h=fbm(p*1.9+s)+.4*fbm(p*4.6-s)-uF.x, tierra=smoothstep(0.,.018,h);
  vec3 mar=mix(uPal[0]*.35,uPal[0],smoothstep(-.22,.01,h)), suelo=mix(uPal[1],uPal[2],smoothstep(.02,.24,h+.18*(ruido(p*13.+s)-.5)));
  suelo=mix(suelo,uPal[2]*1.05,smoothstep(.5,.15,abs(p.z))*.35);
  float hielo=smoothstep(uF.y,uF.y+.05,abs(p.z)+.12*(fbm(p*6.+s)-.5));
  col=mix(mix(mar,suelo,tierra),vec3(.88,.94,1.),hielo); agua=(1.-tierra)*(1.-hielo);
  float r=fbm(p*vec3(2.6,2.6,4.2)+vec3(uT*.006,0.,uSem*2.)); nube=smoothstep(.5,.74,fbm(p*vec3(3.4,3.4,6.)+r*2.2+s))*uF.z;
  if(uLuces>0.) ciudad=tierra*(1.-hielo)*(1.-nube*.8);
#else
  float h=fbm(p*2.4+s), r=abs(2.*fbm(p*3.6-s)-1.), g=ruido(p*22.+s);
  col=mix(uPal[0],uPal[1],smoothstep(.28,.66,h)); col=mix(col,uPal[2],smoothstep(.12,0.,r)*uF.x); col*=.8+.4*g*h+.15*ruido(p*9.);
  float hielo=smoothstep(uF.y,uF.y+.07,abs(p.z)+.15*(h-.5)); col=mix(col,vec3(.86,.92,1.),hielo);
  emis=uPal[3]*(smoothstep(.09,0.,r)*(.6+.8*g)+.25*smoothstep(.62,.8,h))*uF.z;
  if(uLuces>0.) ciudad=1.;
#endif
  vec3 luz=vec3(0.),V=normalize(vVw),N=normalize(vNw); float dia=0.;
  for(int k=uCero;k<${MAX_SOLES};k++){ float nl=dot(P,uSol[k].xyz), v=smoothstep(-.04,.3,nl)*(.35+.65*max(nl,0.)); if(v>0.){ v*=visible(P,k); luz+=uLuz[k]*v; dia=max(dia,v); } }
  if(ciudad>0.) emis+=vec3(1.,.7,.36)*ciudad*smoothstep(.62,.86,ruido(p*52.+s))*smoothstep(.42,.75,ruido(p*6.-s))*uLuces*1.6*smoothstep(.2,.0,dia);
  col=mix(col,vec3(.9),nube);
  vec3 c=col*(luz*1.02+vec3(.042,.036,.075))+emis*(1.-dia*.9);
#if FAMILIA==1
  for(int k=uCero;k<${MAX_SOLES};k++){ vec3 H=uSol[k].xyz+vVo; H/=max(length(H),1e-4); c+=uLuz[k]*pow(max(dot(P,H),0.),70.)*agua*(1.-nube)*.55*step(0.,dot(P,uSol[k].xyz)); }
#endif
  float borde=pow(clamp(1.-dot(N,V),0.,1.),2.6);
  c+=uAtm*borde*(.1+.8*dia);
  c=mix(c,vec3(dot(c,vec3(.3,.55,.15)))*vec3(.92,.8,1.35),.28*uHolo)+vec3(.36,.28,.85)*borde*.55*uHolo;
  c*=1.-.07*uHolo*(.5+.5*sin(gl_FragCoord.y*1.7+uT*4.));
  gl_FragColor=vec4(c*uApaga,1.); ${FIN}
}`;

const FRAG_ANILLO = /* glsl */`
uniform vec3 uPal[4]; uniform float uSem,uApaga; varying vec3 vP; varying vec3 vQ;
${RUIDO}
${SOLES}
void main(){ float r=length(vP), x=(r-1.35)/1.05; if(x<0.||x>1.) discard;
  float b=ruido(vec3(x*34.,uSem,.5))*.6+ruido(vec3(x*90.,uSem,1.5))*.4, a=smoothstep(0.,.08,x)*smoothstep(1.,.86,x)*(.25+.75*b)*(1.-.92*smoothstep(.03,.012,abs(x-.62)));
  float l=.08; for(int k=uCero;k<${MAX_SOLES};k++){ vec3 S=uSol[k].xyz; float d=length(cross(vQ,S)), t=dot(vQ,S)<0.?smoothstep(.985,1.02,d):1.; l+=dot(uLuz[k],vec3(.33))*t; }
  gl_FragColor=vec4(mix(uPal[1],uPal[2],b)*(.35+l)*uApaga,a*.85); ${FIN}
}`;

const FRAG_ESTRELLA = /* glsl */`
uniform vec3 uColor; uniform float uT,uSem,uNucleo,uBrillo; varying vec3 vP,vNw,vVw;
${RUIDO}
void main(){ float mu=max(dot(normalize(vNw),normalize(vVw)),0.); vec3 q=vP*3.2+uSem;
  float n=fbm(q+vec3(0.,uT*.035,0.)+fbm(q*1.7-uT*.03)), g=ruido(vP*21.+vec3(uT*.25)), mancha=smoothstep(.3,.18,fbm(vP*2.1-uSem));
  vec3 c=uColor*(.3+2.1*n*n+.3*g*n); c=mix(c,uColor*uColor*.32,.8*mancha); c=mix(c*vec3(1.,.46,.26),c,smoothstep(0.,.8,mu)); c+=mix(uColor,vec3(1.),.6)*pow(mu,3.)*uNucleo;
  gl_FragColor=vec4(c*uBrillo,1.); ${FIN}
}`;

// Cartel que siempre mira a la cámara, del tamaño que diga uTam (en unidades del padre)
const VERT_CARTEL = /* glsl */`
uniform float uTam; varying vec2 vU;
void main(){ vU=position.xy*2.; float e=length(modelMatrix[0].xyz); vec4 c=viewMatrix*vec4(modelMatrix[3].xyz,1.); c.xy+=position.xy*uTam*e; gl_Position=projectionMatrix*c; }`;
const FRAG_CORONA = /* glsl */`
uniform vec3 uColor; uniform float uT,uSem,uR,uFuerza; varying vec2 vU;
${RUIDO}
${ANG}
void main(){ float r=length(vU); if(r>1.) discard; float a=ang(vU), x=max(r-uR,0.)/(1.-uR);
  float rayos=.65+.7*ruido(vec3(cos(a)*3.2,sin(a)*3.2,uT*.12+uSem))*ruido(vec3(cos(a)*8.,sin(a)*8.,uSem-uT*.07));
  float k=(exp(-10.*x)*.8+exp(-3.4*x)*.2*rayos)*smoothstep(1.,.5,r);
  gl_FragColor=vec4(uColor*k*uFuerza,1.); ${FIN}
}`;
const FRAG_AGUJERO = /* glsl */`
uniform vec3 uColor; uniform float uT,uFuerza; varying vec2 vU;
${RUIDO}
${ANG}
// Disco de acreción con su imagen doblada por encima y por debajo de la sombra
void main(){ float r=length(vU)*3.2; if(r>3.2) discard; float a=ang(vU); vec2 q=vec2(vU.x,vU.y*3.6)*3.2; float d=length(q), o=ang(q)-uT*.5;
  float banda=.55+.6*ruido(vec3(cos(o)*2.6,sin(o)*2.6,d*3.4)); float delante=step(vU.y,0.)+step(1.05,r);
  float disco=smoothstep(1.35,1.6,d)*smoothstep(3.1,1.8,d)*banda*min(delante,1.), arco=smoothstep(.16,0.,abs(r-1.26))*(.5+.6*banda), foton=smoothstep(.05,0.,abs(r-1.06));
  float dop=1.+.55*cos(a); float k=disco*dop*1.3+arco*dop*.8+foton*.9; float negro=smoothstep(1.03,1.,r)*(1.-disco);
  gl_FragColor=vec4(mix(uColor,vec3(1.),.35*k)*k*uFuerza,max(negro,clamp(k,0.,1.))); ${FIN}
}`;

// Cinta de ancho constante en píxeles, con estela o trazos
const VERT_CINTA = /* glsl */`
attribute vec3 ant,sig; attribute vec2 dato; uniform vec2 uRes; uniform float uAncho; varying float vLado,vFase;
void main(){ mat4 m=projectionMatrix*modelViewMatrix; vec4 c=m*vec4(position,1.),a=m*vec4(ant,1.),b=m*vec4(sig,1.);
  if(a.w<.0001) a=c; if(b.w<.0001) b=c; vec2 d=(b.xy/b.w-a.xy/a.w)*uRes; float l=length(d); d=l>1e-5?d/l:vec2(1.,0.);
  c.xy+=vec2(-d.y,d.x)*dato.x*(uAncho+1.)/uRes*c.w; vLado=dato.x; vFase=dato.y; gl_Position=c; }`;
const FRAG_CINTA = /* glsl */`
uniform vec3 uColor; uniform float uAlfa,uFase,uMin,uTrazos,uT,uHasta,uAncho; varying float vLado,vFase;
void main(){ float b=smoothstep(1.,1.-2./(uAncho+1.),abs(vLado)), k=1.;
  if(uFase>=0.){ float d=fract(uFase-vFase+1.); k=uMin+(1.-uMin)*pow(1.-d,3.); }
  if(uTrazos>0.) k*=mix(.22,1.,smoothstep(.42,.5,abs(fract(vFase*uTrazos-uT)-.5)*2.));
  if(vFase<uHasta) k*=.18;
  gl_FragColor=vec4(uColor*k*b*uAlfa,1.); ${FIN}
}`;

const FRAG_REJILLA = /* glsl */`
uniform vec3 uColor; uniform float uT,uR,uAlfa; varying vec2 vU;
${ANG}
void main(){ float r=length(vU); if(r>1.) discard; float px=max(length(fwidth(vU))*.7,1e-6), x=r*uR, w=px*uR*1.2, a=ang(vU)/6.2831853;
  float anillos=smoothstep(w,0.,abs(fract(x/uPaso-.5)-.5)*uPaso), rad=smoothstep(px*5./max(r,.01),0.,abs(fract(a*24.)-.5))*step(.06,r);
  float barrido=pow(fract(a-uT*.02),10.)*.35, onda=smoothstep(.016,0.,abs(r-fract(uT*.045)))*uOnda;
  float k=(anillos*.45+rad*.16+barrido*.18+onda+.05)*smoothstep(1.,.55,r)*smoothstep(0.,.05,r);
  k+=smoothstep(max(px*1.8,.0016),0.,abs(r-.985))*.8;
  gl_FragColor=vec4(uColor*k*uAlfa,1.); ${FIN}
}`.replace('uniform vec3 uColor;', 'uniform vec3 uColor; uniform float uPaso,uOnda;');

const FRAG_FRESNEL = /* glsl */`
uniform vec3 uColor; uniform float uAlfa; varying vec3 vP,vNw,vVw;
void main(){ float f=clamp(1.-abs(dot(normalize(vNw),normalize(vVw))),0.,1.); float m=smoothstep(.96,1.,abs(sin(vP.y*14.)))*.12; gl_FragColor=vec4(uColor*(pow(f,3.)*.9+m*f)*uAlfa,1.); ${FIN} }`;
const FRAG_ANCHA = /* glsl */`
uniform vec3 uColor; uniform float uAlfa,uDentro; varying vec2 vU;
void main(){ float r=length(vU), x=(r-uDentro)/(1.-uDentro); if(x<0.||x>1.) discard; gl_FragColor=vec4(uColor*(.35+.65*pow(abs(x*2.-1.),4.))*uAlfa,1.); ${FIN} }`;
const VERT_PLANO = /* glsl */`varying vec2 vU; void main(){ vU=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`;

const aditivo = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
// Con nombre, para saber de quién son en las listas de sombreadores de la nave
const NOMBRES = new Map([[FRAG_PLANETA, 'planeta'], [FRAG_ANILLO, 'anillo'], [FRAG_ESTRELLA, 'estrella'], [FRAG_CORONA, 'corona'], [FRAG_AGUJERO, 'agujero'], [FRAG_REJILLA, 'rejilla'], [FRAG_FRESNEL, 'esfera'], [FRAG_ANCHA, 'zona']]);
const rgb = (h) => new THREE.Color(h);
const V = () => new THREE.Vector3();

/* ================================================================== */
/*  Aspecto de los planetas                                             */
/* ================================================================== */

const P = (fam, pal, f, atm) => ({ fam, pal, f, atm });
// familia 0 gas (bandas, turbulencia, mancha) · 1 agua y tierra (nivel, hielo, nubes) · 2 roca (vetas, hielo, lava)
const ASPECTO = {
  gaseoso: P(0, [0xc99a6b, 0xf0d9b5, 0x8a5a3c, 0xd8643a], [7, 3.2, 0.9, 0], 0xe8c79a),
  jupiter_caliente: P(0, [0x7a2a1c, 0xff8a4a, 0x35121a, 0xffd08a], [5, 4.5, 0.6, 0], 0xff7a4a),
  gigante_helado: P(0, [0x3f7fd0, 0x8fd8ee, 0x2a55a8, 0xe8fbff], [3.2, 1.6, 0.5, 0], 0x7fd6ff),
  mini_neptuno: P(0, [0x5f8fc8, 0xb8dcec, 0x4a68a8, 0xffffff], [3.6, 2, 0.3, 0], 0x9fd8ff),
  oceanico: P(1, [0x1560b0, 0x6a8f58, 0xc8b88a, 0], [0.86, 0.86, 0.9, 0], 0x6fbcff),
  archipielago: P(1, [0x1f8fb8, 0x5fa060, 0xe0cf9a, 0], [0.78, 0.9, 0.75, 0], 0x7fe0f0),
  vergel: P(1, [0x1c62a8, 0x3f8a4a, 0xa89a5a, 0], [0.66, 0.84, 0.85, 0], 0x7fc8ff),
  pantanoso: P(1, [0x2f6a58, 0x4a7038, 0x8a8a4a, 0], [0.64, 0.95, 1, 0], 0x9fd0a0),
  helado: P(2, [0x9fc0d8, 0xf0f8ff, 0x5f90c0, 0], [0.9, 0.5, 0, 0], 0xbfe4ff),
  tundra: P(2, [0x7f9098, 0xc8d4d0, 0x5a6a5a, 0], [0.5, 0.62, 0, 0], 0xb8d8e8),
  desertico: P(2, [0xb8743e, 0xe8bc80, 0x7a4424, 0], [0.6, 0.93, 0, 0], 0xf0c08a),
  volcanico: P(2, [0x2a2024, 0x5a4038, 0x1a1216, 0xff5a1e], [0.6, 1.4, 1.2, 0], 0xff8a5a),
  lava: P(2, [0x1c1012, 0x4a2018, 0x120a0c, 0xff7a24], [0.6, 1.4, 1.9, 0], 0xff6a3a),
  rocoso: P(2, [0x6f6560, 0xb0a498, 0x4a403c, 0], [0.7, 1.05, 0, 0], 0x8f86a8),
  cristalino: P(2, [0x8a6ad8, 0xe0d0ff, 0x6affc8, 0x6a4ad8], [1, 1.4, 0.35, 0], 0xc8b0ff),
  toxico: P(0, [0xa8b040, 0xe8e08a, 0x6a7a2a, 0xf0f0b0], [4, 4, 0.3, 0], 0xd8e070),
  ferroso: P(2, [0x5a3a30, 0x9a5a40, 0x2a1c1c, 0], [0.8, 1.4, 0, 0], 0xc07a5a),
  carbono: P(2, [0x201c26, 0x4a4454, 0x9a8ac0, 0], [0.8, 1.4, 0, 0], 0x7a6a9a),
};
const aspectoDe = (c) => {
  if (c.datos?.aspecto) return c.datos.aspecto;
  if (ASPECTO[c.subtipo]) return ASPECTO[c.subtipo];
  const b = rgb(c.color), claro = b.clone().lerp(rgb(0xffffff), 0.45), oscuro = b.clone().multiplyScalar(0.45);
  return P(esGaseosoTipo(c.subtipo) ? 0 : 2, [b.getHex(), claro.getHex(), oscuro.getHex(), claro.getHex()], [0.8, 0.9, 0, 0], claro.getHex());
};

/* ================================================================== */
/*  Cintas                                                              */
/* ================================================================== */

class Cinta {
  constructor(n, { color = COLOR.orbita, ancho = 1.5, alfa = 0.7, cerrada = true, minimo = 0.16, trazos = 0 } = {}) {
    this.n = n; this.cerrada = cerrada;
    const g = this.geo = new THREE.BufferGeometry(), idx = [], dato = new Float32Array(4 * n);
    for (const k of ['position', 'ant', 'sig']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(6 * n), 3).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < n; i++) { dato.set([-1, i / (cerrada ? n : n - 1), 1, i / (cerrada ? n : n - 1)], 4 * i); const a = 2 * i, b = 2 * ((i + 1) % n); if (i < n - 1 || cerrada) idx.push(a, a + 1, b, b, a + 1, b + 1); }
    g.setAttribute('dato', new THREE.BufferAttribute(dato, 2)); g.setIndex(idx);
    this.mat = new THREE.ShaderMaterial({ ...aditivo, name: 'orbitas:cinta', side: THREE.DoubleSide, vertexShader: VERT_CINTA, fragmentShader: FRAG_CINTA, uniforms: { uColor: { value: rgb(color) }, uAlfa: { value: alfa }, uAncho: { value: ancho }, uRes: { value: new THREE.Vector2(1000, 800) }, uFase: { value: -1 }, uMin: { value: minimo }, uTrazos: { value: trazos }, uT: { value: 0 }, uHasta: { value: -1 } } });
    this.malla = new THREE.Mesh(g, this.mat); this.malla.frustumCulled = false; this.malla.renderOrder = 2;
    this.malla.onBeforeRender = (r) => r.getDrawingBufferSize(this.mat.uniforms.uRes.value);
    this.puntos = new Float32Array(3 * n);
  }

  /** Coloca los puntos (array plano de 3n). El segmento que cierra se dibuja con la fase del último. */
  poner(q) {
    const { n, cerrada, geo } = this, p = geo.attributes.position.array, a = geo.attributes.ant.array, s = geo.attributes.sig.array;
    this.puntos.set(q);
    for (let i = 0; i < n; i++) {
      const j = cerrada ? (i + n - 1) % n : Math.max(i - 1, 0), k = cerrada ? (i + 1) % n : Math.min(i + 1, n - 1);
      for (let c = 0; c < 3; c++) { p[6 * i + c] = p[6 * i + 3 + c] = q[3 * i + c]; a[6 * i + c] = a[6 * i + 3 + c] = q[3 * j + c]; s[6 * i + c] = s[6 * i + 3 + c] = q[3 * k + c]; }
    }
    for (const k of ['position', 'ant', 'sig']) geo.attributes[k].needsUpdate = true;
  }

  /** Lleva la cabeza de la estela al punto de la cinta más cercano a (x, y, z). */
  seguir(x, y, z) {
    const { n, puntos: q } = this; let mejor = 0, d2 = Infinity;
    for (let i = 0; i < n; i++) { const d = (q[3 * i] - x) ** 2 + (q[3 * i + 1] - y) ** 2 + (q[3 * i + 2] - z) ** 2; if (d < d2) { d2 = d; mejor = i; } }
    const i = mejor, k = (i + 1) % n, ux = q[3 * k] - q[3 * i], uy = q[3 * k + 1] - q[3 * i + 1], uz = q[3 * k + 2] - q[3 * i + 2], l = ux * ux + uy * uy + uz * uz;
    const f = l > 0 ? clamp(((x - q[3 * i]) * ux + (y - q[3 * i + 1]) * uy + (z - q[3 * i + 2]) * uz) / l, -1, 1) : 0;
    this.mat.uniforms.uFase.value = ((i + f + n) % n) / n;
  }

  dispose() { this.geo.dispose(); this.mat.dispose(); }
}

/* ================================================================== */
/*  Holograma                                                           */
/* ================================================================== */

export class Holograma {
  constructor(sim, { detalle = 'pantalla', calidad = 'media', centro = null, modo = 'maqueta' } = {}) {
    this.sim = sim; this.detalle = detalle; this.puente = detalle === 'puente';
    this.mapa = new Mapa(sim, { modo });
    this.group = new THREE.Group(); this.group.name = 'planetario';
    this.raiz = new THREE.Group(); this.group.add(this.raiz); // en unidades del mapa
    this.octavas = calidad === 'alta' ? 5 : calidad === 'media' ? 4 : 3;
    this.capas = { orbitas: true, lagrange: false, esferas: false, zona: true, sombras: true, ruta: true, cinturones: true };
    this.seleccion = null; this.destino = null; this.t = 0; this.centro = centro;
    this._res = []; this._turno = 0; this._matGiro = new THREE.Matrix3();
    this.nodos = []; this.porId = new Map();
    this._crear();
  }

  _r(x) { this._res.push(x); return x; }
  _mat(o) { return this._r(new THREE.ShaderMaterial({ name: `orbitas:${NOMBRES.get(o.fragmentShader) ?? 'marca'}`, ...o })); }

  _crear() {
    const { sim } = this, g = this.raiz, geoP = this._r(new THREE.SphereGeometry(1, this.puente ? 28 : 56, this.puente ? 20 : 40)), geoL = this._r(new THREE.SphereGeometry(1, 22, 16));
    this._plano = this._r(new THREE.PlaneGeometry(1, 1));
    this._disco = this._r(new THREE.CircleGeometry(1, 96));
    for (const c of sim.cuerpos) {
      if (c.virtual || c.tipo === 'troyano') continue;
      const nodo = { c, grupo: new THREE.Group(), radio: 0, visible: true, orbita: null, relieve: 1 };
      nodo.grupo.name = c.id;
      if (c.tipo === 'estrella') this._estrella(nodo, geoP);
      else if (c.tipo === 'cometa') this._cometa(nodo, geoL);
      else this._planeta(nodo, c.tipo === 'luna' ? geoL : geoP);
      if (c.padre) {
        const o = nodo.orbita = this._r(new Cinta(N_ORBITA, { color: c.tipo === 'luna' ? COLOR.luna : c.tipo === 'estrella' ? COLOR.estrella : c.tipo === 'cometa' ? COLOR.cometa : COLOR.orbita, ancho: c.tipo === 'luna' ? 1.1 : 1.6, alfa: c.tipo === 'luna' ? 0.5 : c.tipo === 'cometa' ? 0.4 : 0.75, minimo: c.tipo === 'estrella' ? 0.1 : 0.2 }));
        g.add(o.malla);
      }
      g.add(nodo.grupo); this.nodos.push(nodo); this.porId.set(c.id, nodo);
    }
    this._troyanos(); this._cinturones(); this._zonas(); this._nave(); this._marcas();
    this._refrescarOrbitas(true);
  }

  /* ---------------- Cuerpos ---------------- */

  _estrella(nodo, geo) {
    const c = nodo.c, clase = c.subtipo, compacta = clase === 'neutrones' || clase === 'pulsar' || clase === 'magnetar' || clase === 'estrella-quark', sem = (c.indice * 7.31) % 50;
    const col = rgb(c.color); col.lerp(col.clone().multiply(col), 0.5); // el tono se lava al brillar: se carga antes
    if (clase === 'agujero-negro') {
      const m = this._mat({ transparent: true, depthWrite: false, vertexShader: VERT_CARTEL, fragmentShader: FRAG_AGUJERO, uniforms: { uOctavas: { value: 3 }, uTam: { value: 6.4 }, uColor: { value: rgb(0xffb070) }, uT: { value: 0 }, uFuerza: { value: 1.6 } } });
      const s = new THREE.Mesh(this._plano, m); s.frustumCulled = false; s.renderOrder = 3; nodo.grupo.add(s); nodo.mats = [m];
      return;
    }
    const m = this._mat({ vertexShader: VERT_ESFERA, fragmentShader: FRAG_ESTRELLA, uniforms: { uOctavas: { value: Math.min(4, this.octavas) }, uColor: { value: col }, uT: { value: 0 }, uSem: { value: sem }, uNucleo: { value: compacta ? 1.4 : 0.12 }, uBrillo: { value: compacta ? 1.6 : 1.12 } } });
    const mu = 4.4, k = this._mat({ ...aditivo, vertexShader: VERT_CARTEL, fragmentShader: FRAG_CORONA, uniforms: { uOctavas: { value: 2 }, uTam: { value: 2 * mu }, uColor: { value: col.clone() }, uT: { value: 0 }, uSem: { value: sem }, uR: { value: 0.96 / mu }, uFuerza: { value: compacta ? 1.5 : 1 } } });
    const halo = new THREE.Mesh(this._plano, k); halo.frustumCulled = false; halo.renderOrder = 1;
    nodo.malla = new THREE.Mesh(geo, m); nodo.grupo.add(nodo.malla, halo); nodo.mats = [m, k]; nodo.halo = k; nodo.fuerza = k.uniforms.uFuerza.value;
    if (compacta) {
      const cono = this._r(new THREE.ConeGeometry(0.5, 7, 24, 1, true)); cono.translate(0, -3.5, 0); cono.rotateX(Math.PI);
      const hm = this._mat({ ...aditivo, side: THREE.DoubleSide, vertexShader: 'varying float vY; void main(){ vY=position.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform vec3 uColor; varying float vY; void main(){ gl_FragColor=vec4(uColor*pow(clamp(1.-abs(vY)/7.,0.,1.),2.)*.55,1.); ${FIN} }`, uniforms: { uColor: { value: rgb(0x9fe8ff) } } });
      nodo.haz = new THREE.Group(); const a = new THREE.Mesh(cono, hm), b = new THREE.Mesh(cono, hm); b.rotation.x = Math.PI; nodo.haz.add(a, b); nodo.haz.rotation.z = 0.5;
      const eje = new THREE.Group(); eje.add(nodo.haz); nodo.eje = eje; nodo.grupo.add(eje);
    }
  }

  _planeta(nodo, geo) {
    const c = nodo.c, a = aspectoDe(c), rng = makeRng(`${sim_semilla(this.sim)}|${c.id}|aspecto`), nivel = c.datos?.civilizacion && !c.datos.civilizacion.extinta ? c.datos.civilizacion.nivel ?? 0 : 0;
    const u = nodo.u = {
      uGiro: { value: new THREE.Matrix3() }, uPal: { value: a.pal.map((x) => rgb(x).offsetHSL(rng.range(-0.02, 0.02), rng.range(-0.05, 0.08), rng.range(-0.04, 0.04))) }, uAtm: { value: rgb(a.atm).multiplyScalar(c.tipo === 'luna' ? 0.25 : 0.8) },
      uF: { value: new THREE.Vector4(...a.f) }, uSem: { value: rng.range(0, 40) }, uT: { value: 0 }, uHolo: { value: this.puente ? 1 : 0.35 }, uLuces: { value: nivel ? 0.8 + 0.5 * nivel : 0 }, uApaga: { value: 1 },
      uSol: { value: Array.from({ length: MAX_SOLES }, () => new THREE.Vector4(0, 0, 0, 0.01)) }, uLuz: { value: Array.from({ length: MAX_SOLES }, () => rgb(0)) }, uOcl: { value: Array.from({ length: MAX_OCL }, () => new THREE.Vector4()) },
    };
    if (c.tipo === 'luna') u.uF.value.z *= a.fam === 1 ? 0.5 : 1;
    const m = this._mat({ vertexShader: VERT_ESFERA, fragmentShader: FRAG_PLANETA, defines: { FAMILIA: a.fam }, uniforms: { uOctavas: { value: c.tipo === 'luna' ? 3 : this.octavas }, ...u } });
    nodo.malla = new THREE.Mesh(geo, m); nodo.grupo.add(nodo.malla);
    if (c.datos?.anillos) {
      const gr = this._anillo || (this._anillo = this._r(new THREE.RingGeometry(1.35, 2.4, 96, 1)));
      const ma = this._mat({ transparent: true, side: THREE.DoubleSide, depthWrite: false, uniforms: { uOctavas: { value: 2 }, uPal: u.uPal, uSem: u.uSem, uSol: u.uSol, uLuz: u.uLuz, uOcl: u.uOcl, uApaga: u.uApaga, uEje: { value: new THREE.Matrix3() } },
        vertexShader: 'uniform mat3 uEje; varying vec3 vP,vQ; void main(){ vP=position; vQ=uEje*position; gl_Position=projectionMatrix*modelViewMatrix*vec4(vQ,1.); }', fragmentShader: FRAG_ANILLO });
      nodo.anillo = new THREE.Mesh(gr, ma); nodo.anillo.frustumCulled = false; nodo.anillo.renderOrder = 1; nodo.grupo.add(nodo.anillo);
    }
  }

  _cometa(nodo, geo) {
    const m = this._r(new THREE.MeshBasicMaterial({ color: 0xe8f6ff }));
    nodo.malla = new THREE.Mesh(geo, m); nodo.grupo.add(nodo.malla);
    const cola = nodo.cola = this._r(new Cinta(24, { color: COLOR.cometa, ancho: 7, alfa: 0.5, cerrada: false }));
    cola.mat.fragmentShader = `uniform vec3 uColor; uniform float uAlfa; varying float vLado,vFase; void main(){ float c=clamp(1.-vFase,0.,1.), k=pow(c,2.2)*exp(-5.*vLado*vLado*(1.+2.*c)); gl_FragColor=vec4(uColor*k*uAlfa,1.); ${FIN} }`;
    this.raiz.add(cola.malla);
  }

  _troyanos() {
    const { sim } = this, lista = this.troyanos = sim.cuerpos.filter((c) => c.tipo === 'troyano');
    if (!lista.length) return;
    const g = this._r(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * lista.length), 3));
    this._ptTroyanos = new THREE.Points(g, this._r(new THREE.PointsMaterial({ color: 0xc9b8ff, size: this.puente ? 0.004 : 2, sizeAttenuation: this.puente, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending })));
    this._ptTroyanos.frustumCulled = false; this.raiz.add(this._ptTroyanos);
  }

  _cinturones() {
    this.cinturones = [];
    for (const b of this.sim.meta.cinturones || []) {
      const c = this.sim.cuerpo(b.alrededorDe); if (!c || !(b.exteriorUA > b.interiorUA)) continue;
      const n = this.puente ? 500 : 1700, rng = makeRng(b.id), g = this._r(new THREE.BufferGeometry()), p = new Float32Array(3 * n), col = new Float32Array(3 * n), base = rgb(b.tipo === 'hielo' ? 0x9fc8ff : 0xc8b0a0), k = [];
      for (let i = 0; i < n; i++) { const f = (rng() + rng() + rng()) / 3; k.push([b.interiorUA + (b.exteriorUA - b.interiorUA) * f, rng.range(0, TAU), rng.range(-0.05, 0.05)]); const l = 0.25 + 0.75 * rng() ** 2; col.set([base.r * l, base.g * l, base.b * l], 3 * i); }
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const m = this._r(new THREE.PointsMaterial({ vertexColors: true, size: this.puente ? 0.0035 : 1.6, sizeAttenuation: this.puente, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
      const pt = new THREE.Points(g, m); pt.frustumCulled = false; this.raiz.add(pt);
      this.cinturones.push({ b, c, pt, k, n: Math.sqrt((2.9591220828559115e-4 * this.sim.alm.masaNucleo(c.indice)) / (0.5 * (b.interiorUA + b.exteriorUA)) ** 3) });
    }
  }

  _zonas() {
    this.zonas = [];
    const leer = (n) => {
      if (!n) return;
      if (n.zonaHabitable) this._zona(n.id, n.zonaHabitable.interiorUA, n.zonaHabitable.exteriorUA);
      if (n.tipo === 'par') { leer(n.a); leer(n.b); }
    };
    leer(this.sim.meta.jerarquia);
  }

  _zona(id, dentro, fuera) {
    const m = this._mat({ ...aditivo, side: THREE.DoubleSide, vertexShader: VERT_PLANO, fragmentShader: FRAG_ANCHA, uniforms: { uColor: { value: rgb(COLOR.destino) }, uAlfa: { value: this.puente ? 0.12 : 0.075 }, uDentro: { value: 0.5 } } });
    const d = new THREE.Mesh(this._disco, m); d.rotation.x = -Math.PI / 2; this.raiz.add(d);
    this.zonas.push({ id, dentro, fuera, d, m });
  }

  _nave() {
    const g = this._r(new THREE.BufferGeometry()); // flecha en delta, morro hacia +Z
    const v = [[0, 0, 1], [-0.62, 0, -0.75], [0, 0.24, -0.42], [0.62, 0, -0.75], [0, -0.12, -0.42]], c = [[0, 1, 2], [0, 2, 3], [0, 4, 1], [0, 3, 4], [1, 4, 2], [3, 2, 4]];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(c.flat().flatMap((i) => v[i])), 3)); g.computeVertexNormals();
    this.nave = new THREE.Group();
    const m = this._mat({ vertexShader: VERT_ESFERA.replace('vNw=normalize(mat3(modelMatrix)*position);', 'vNw=normalize(mat3(modelMatrix)*normal);'), fragmentShader: `uniform vec3 uColor; varying vec3 vP,vNw,vVw; void main(){ float l=.4+.6*abs(dot(normalize(vNw),normalize(vVw))); gl_FragColor=vec4(uColor*l,1.); ${FIN} }`, uniforms: { uColor: { value: rgb(COLOR.nave) } } });
    const flecha = new THREE.Mesh(g, m); flecha.renderOrder = 5; this.nave.add(flecha); this._flecha = flecha;
    this._latido = this._cartel(`uniform vec3 uColor; uniform float uT; varying vec2 vU; void main(){ float r=length(vU), a=smoothstep(.06,0.,abs(r-fract(uT*.4)))*(1.-fract(uT*.4)), h=exp(-5.*r)*.22; gl_FragColor=vec4(uColor*(a*.55+h),1.); ${FIN} }`, COLOR.nave, 7);
    this.nave.add(this._latido); this.raiz.add(this.nave);
    this.orbitaNave = this._r(new Cinta(96, { color: COLOR.nave, ancho: 1.3, alfa: 0.7, minimo: 0.25 })); this.raiz.add(this.orbitaNave.malla);
    this.ruta = this._r(new Cinta(420, { color: COLOR.ruta, ancho: 2.2, alfa: 0.95, cerrada: false, trazos: 60 })); this.ruta.malla.visible = false; this.raiz.add(this.ruta.malla);
    this._hitos = [];
  }

  _cartel(frag, color, tam) {
    const m = this._mat({ ...aditivo, depthTest: false, vertexShader: VERT_CARTEL, fragmentShader: frag, uniforms: { uColor: { value: rgb(color) }, uT: { value: 0 }, uTam: { value: tam }, uPx: { value: 40 } } });
    const s = new THREE.Mesh(this._plano, m); s.frustumCulled = false; s.renderOrder = 6; return s;
  }

  _marcas() {
    const aro = `uniform vec3 uColor; uniform float uT,uPx; varying vec2 vU; ${ANG} void main(){ float r=length(vU), a=ang(vU)+uT*.35, w=1.5/uPx, g=smoothstep(.5,.5+6./uPx,abs(sin(a*1.5))), f=clamp(130./uPx,.3,1.); gl_FragColor=vec4(uColor*(smoothstep(w*1.6,w*.4,abs(r-.92))*g+smoothstep(w*1.2,0.,abs(r-.92+5./uPx))*.4)*f,1.); ${FIN} }`;
    this.aro = this._cartel(aro, COLOR.brillo, 1); this.aro.visible = false; this.raiz.add(this.aro);
    this.aroDestino = this._cartel(aro, COLOR.destino, 1); this.aroDestino.visible = false; this.raiz.add(this.aroDestino);
    const rombo = `uniform vec3 uColor; varying vec2 vU; void main(){ float d=abs(vU.x)+abs(vU.y); gl_FragColor=vec4(uColor*(smoothstep(.1,.02,abs(d-.7))+smoothstep(.28,.1,d)),1.); ${FIN} }`;
    this.puntosL = ['L1', 'L2', 'L3', 'L4', 'L5'].map((n) => { const s = this._cartel(rombo, COLOR.lagrange, 0.5); s.visible = false; s.userData.nombre = n; this.raiz.add(s); return s; });
    this._rombo = rombo;
    const esf = this._r(new THREE.SphereGeometry(1, 40, 28));
    this.esfera = new THREE.Mesh(esf, this._mat({ ...aditivo, side: THREE.DoubleSide, vertexShader: VERT_ESFERA, fragmentShader: FRAG_FRESNEL, uniforms: { uColor: { value: rgb(COLOR.acento) }, uAlfa: { value: 0.6 } } }));
    this.esfera.visible = false; this.raiz.add(this.esfera);
    // Cono de umbra del cuerpo elegido
    const cono = this._r(new THREE.CylinderGeometry(0, 1, 1, 40, 1, true)); cono.translate(0, 0.5, 0);
    this.umbra = new THREE.Mesh(cono, this._mat({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying float vY; void main(){ vY=uv.y; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying float vY; void main(){ gl_FragColor=vec4(.09,.05,.2,.5*(1.-vY)); ${FIN} }` }));
    this.umbra.visible = false; this.raiz.add(this.umbra);
  }

  /** Rejilla polar bajo el sistema (el suelo del proyector). */
  crearRejilla(radio, alfa = 0.5) {
    const m = this._mat({ ...aditivo, side: THREE.DoubleSide, vertexShader: VERT_PLANO, fragmentShader: FRAG_REJILLA, uniforms: { uColor: { value: rgb(0x7a5cf0) }, uT: { value: 0 }, uR: { value: radio }, uPaso: { value: radio / 8 }, uAlfa: { value: alfa }, uOnda: { value: this.puente ? 0.3 : 0.12 } } });
    const d = new THREE.Mesh(this._disco, m); d.rotation.x = -Math.PI / 2; d.renderOrder = -1; this._rejilla = m; return d;
  }

  /* ================================================================ */
  /*  Actualización                                                     */
  /* ================================================================ */

  setModo(m) { this.mapa.setModo(m); this._refrescarOrbitas(true); this.ponerRuta(this._pred, this._maniobras); }

  _refrescarOrbitas(todas = false) {
    const conOrbita = this.nodos.filter((n) => n.orbita && !n.c.destruido), poner = (n) => n.orbita.poner(this.mapa.orbita(n.c, N_ORBITA));
    if (todas) { conOrbita.forEach(poner); for (const b of this.cinturones) this._ponerCinturon(b); for (const z of this.zonas) this._ponerZona(z); return; }
    if (!conOrbita.length) return;
    // Por turnos: unas pocas por fotograma, y antes las que se ven
    for (let k = 0; k < (this.puente ? 1 : 3); k++) { this._turno = (this._turno + 1) % conOrbita.length; const n = conOrbita[this._turno]; if (n.orbita.malla.visible) poner(n); }
  }

  _ponerCinturon(b) {
    const a = b.pt.geometry.attributes.position, p = a.array;
    b.k.forEach(([r, f, z], i) => { const d = this.mapa.distancia(b.c.id, r); p[3 * i] = d * Math.cos(f); p[3 * i + 1] = d * z; p[3 * i + 2] = d * Math.sin(f); });
    a.needsUpdate = true;
  }

  _ponerZona(z) { const a = this.mapa.distancia(z.id, z.dentro), b = this.mapa.distancia(z.id, z.fuera); z.d.scale.setScalar(b); z.m.uniforms.uDentro.value = a / b; }

  /** Iluminación física de un planeta o luna: direcciones de los soles y lo que se interpone. */
  _iluminar(nodo) {
    const { sim } = this, c = nodo.c, u = nodo.u, p = sim.pos(c), soles = this._soles || (this._soles = sim.cuerpos.filter((x) => x.tipo === 'estrella' && x.luminosidad > 0));
    let max = 0; const luz = [];
    for (const s of soles) { if (s.destruido) continue; const d = sub(sim.pos(s), p), L = norm(d), f = s.luminosidad / (L * L); max = Math.max(max, f); luz.push([f, d, L, s]); }
    luz.sort((a, b) => b[0] - a[0]);
    for (let k = 0; k < MAX_SOLES; k++) {
      const x = luz[k];
      if (!x || x[0] < 0.01 * max) { u.uLuz.value[k].setRGB(0, 0, 0); continue; }
      const [f, d, L, s] = x; u.uSol.value[k].set(d[0] / L, d[1] / L, d[2] / L, Math.asin(Math.min(s.radio / L, 0.9)));
      u.uLuz.value[k].set(s.color).lerp(_blanco, 0.62).multiplyScalar(Math.pow(f / max, 0.5));
    }
    const sol = luz[0], ocl = u.uOcl.value; let q = 0;
    if (sol) {
      const S = sol[1].map((x) => x / sol[2]), padre = c.padre ? sim.cuerpo(c.padre) : null, cand = c.tipo === 'luna' ? [padre] : c.hijos.map((h) => sim.cuerpo(h));
      for (const o of cand) {
        if (!o || o.destruido || o.virtual || o.tipo === 'estrella' || o.tipo === 'cometa' || o.tipo === 'troyano' || q >= MAX_OCL) continue;
        const d = sub(sim.pos(o), p), l = dot(d, S); if (l <= 0) continue;
        const lado = Math.sqrt(Math.max(dot(d, d) - l * l, 0)); if (lado > c.radio + o.radio + (l * sol[3].radio) / sol[2]) continue;
        ocl[q++].set(d[0] / c.radio, d[1] / c.radio, d[2] / c.radio, o.radio / c.radio);
      }
    }
    for (; q < MAX_OCL; q++) ocl[q].w = 0;
  }

  _girar(nodo) {
    const { polo: z, meridiano: x } = this.sim.orientacion(nodo.c), y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    nodo.u.uGiro.value.set(x[0], x[1], x[2], y[0], y[1], y[2], z[0], z[1], z[2]);
    if (nodo.anillo) nodo.anillo.material.uniforms.uEje.value.set(x[0], y[0], z[0], x[1], y[1], z[1], x[2], y[2], z[2]);
  }

  /**
   * dt en segundos reales. `camara` y `altoPx` deciden qué lunas se ven y el tamaño de las marcas;
   * en el puente no hacen falta.
   */
  update(dt, camara = null, altoPx = 800) {
    const { sim, mapa, raiz } = this, p = [0, 0, 0], q = _v;
    this.t += dt;
    const T = this.t;
    // El centro de la maqueta: el sistema entero o el subsistema de una estrella
    if (this.centro) { mapa.posicion(this.centro, p); raiz.position.set(-p[0], -p[1], -p[2]).multiplyScalar(raiz.scale.x); } else raiz.position.set(0, 0, 0);
    raiz.updateMatrixWorld(true);
    let pxPorUnidad = () => 40;
    if (camara) { camara.updateMatrixWorld(); const k = altoPx / (2 * Math.tan((camara.fov * Math.PI) / 360)), e = raiz.getWorldScale(_e).x; pxPorUnidad = (x) => (k * e) / Math.max(q.copy(x).applyMatrix4(raiz.matrixWorld).distanceTo(_c.setFromMatrixPosition(camara.matrixWorld)), 1e-6); }
    this.pxPorUnidad = pxPorUnidad;
    const cerca = this.seleccion ? sim.cuerpo(this.seleccion) : null, alcanceMax = this.puente ? mapa.extensionDe(this.centro || sim.raiz.id) * 1.06 : Infinity, c0 = this.centro ? mapa.posicion(this.centro) : [0, 0, 0];

    for (const n of this.nodos) {
      const c = n.c;
      if (c.destruido) { n.grupo.visible = false; if (n.orbita) n.orbita.malla.visible = false; if (n.cola) n.cola.malla.visible = false; n.visible = false; continue; }
      mapa.posicion(c, p); n.grupo.position.set(p[0], p[1], p[2]);
      const r = n.radio = mapa.radio(c) * (this.puente && c.tipo !== 'luna' ? 1.45 : 1), px = n.px = pxPorUnidad(n.grupo.position);
      n.grupo.scale.setScalar(Math.max(r, this.puente ? 0 : (c.tipo === 'luna' ? 1.6 : c.tipo === 'cometa' ? 1.8 : 3) / px));
      if (c.tipo === 'luna') {
        const pa = sim.cuerpo(c.padre), sistema = mapa.alcance[pa.indice], foco = cerca && (cerca === c || cerca === pa || cerca.padre === c.padre) || sim.nave.dominante === pa.id || sim.nave.dominante === c.id || this.destino === c.id || this.destino === pa.id;
        n.alfa = this.puente ? (sim.nave.dominante === pa.id || this.destino === pa.id || this.destino === c.id ? 1 : 0) : clamp((sistema * px * (mapa.modo === 'real' ? 0 : 1) - (foco ? 16 : 40)) / 14, 0, 1);
        if (mapa.modo === 'real') n.alfa = clamp((norm(sub(sim.pos(c), sim.pos(pa))) * mapa.escalaReal * px - 12) / 10, 0, 1);
      } else n.alfa = 1;
      if (this.puente) { const d = Math.hypot(p[0] - c0[0], p[1] - c0[1], p[2] - c0[2]); if (d > alcanceMax) n.alfa = 0; }
      n.visible = n.alfa > 0.02; n.grupo.visible = n.visible;
      if (n.orbita) {
        const m = n.orbita.malla, u = n.orbita.mat.uniforms; m.visible = n.visible && this.capas.orbitas;
        if (this.puente && (c.tipo === 'cometa' || (c.tipo === 'estrella' && c.padre !== this.centro && this.centro !== sim.raiz.id))) m.visible = false; // no caben en la mesa
        if (m.visible) {
          const pa = c.padre; mapa.posicion(pa, _p); m.position.set(_p[0], _p[1], _p[2]); n.orbita.seguir(p[0] - _p[0], p[1] - _p[1], p[2] - _p[2]);
          const elegido = this.seleccion === c.id || this.destino === c.id; u.uAlfa.value = (c.tipo === 'luna' ? 0.45 : c.tipo === 'cometa' ? 0.32 : c.tipo === 'estrella' ? 0.3 : 0.7) * n.alfa * (elegido ? 1.5 : 1); u.uColor.value.set(this.destino === c.id ? COLOR.destino : this.seleccion === c.id ? COLOR.brillo : c.tipo === 'luna' ? COLOR.luna : c.tipo === 'estrella' ? COLOR.estrella : c.tipo === 'cometa' ? COLOR.cometa : COLOR.orbita);
        }
      }
      if (!n.visible) continue;
      if (n.u) { n.u.uT.value = T; n.u.uApaga.value = 1; this._iluminar(n); this._girar(n); }
      if (n.mats) for (const m of n.mats) m.uniforms.uT.value = T;
      if (n.halo && camara) n.halo.uniforms.uFuerza.value = n.fuerza * smooth(2, 5.5, _c.distanceTo(q.copy(n.grupo.position).applyMatrix4(raiz.matrixWorld)) / (r * _e.x));
      if (n.eje) n.eje.rotation.y = T * 1.9;
      if (n.cola) this._cola(n, p);
    }
    this._refrescarOrbitas();

    if (this._ptTroyanos) { const a = this._ptTroyanos.geometry.attributes.position; this.troyanos.forEach((c, i) => { mapa.posicion(c, p); if (c.destruido) p.fill(1e6); a.setXYZ(i, p[0], p[1], p[2]); }); a.needsUpdate = true; this._ptTroyanos.visible = this.capas.cinturones; }
    for (const b of this.cinturones) { mapa.posicion(b.c, p); b.pt.position.set(p[0], p[1], p[2]); b.pt.rotation.y = -((b.n * sim.t) % TAU); b.pt.visible = this.capas.cinturones && (!this.puente || Math.hypot(p[0] - c0[0], p[1] - c0[1], p[2] - c0[2]) + mapa.distancia(b.c.id, b.b.exteriorUA) < alcanceMax * 1.12); }
    for (const z of this.zonas) { mapa.posicion(z.id, p); z.d.position.set(p[0], p[1], p[2]); z.d.visible = this.capas.zona && (!this.puente || Math.hypot(p[0] - c0[0], p[2] - c0[2]) < 1); }
    this._ponerNave(p); this._ponerMarcas(p);
    if (this._rejilla) this._rejilla.uniforms.uT.value = T;
  }

  _cola(n, p) {
    const { sim } = this, c = n.c, s = sim.cuerpos.filter((x) => x.tipo === 'estrella' && x.luminosidad > 0).sort((a, b) => norm(sub(sim.pos(a), sim.pos(c))) - norm(sub(sim.pos(b), sim.pos(c))))[0];
    const d = sub(sim.pos(c), sim.pos(s)), l = norm(d), u = unit(d), v = unit(sim.vel(c)), brillo = clamp((s.luminosidad ** 0.5 * 2.2) / l, 0, 1), L = (0.8 + 5 * brillo) * (this.puente ? 0.8 : 1), pts = _cola;
    n.cola.malla.visible = brillo > 0.02; if (!n.cola.malla.visible) return;
    for (let k = 0; k < 24; k++) { const f = k / 23; for (let j = 0; j < 3; j++) pts[3 * k + j] = p[j] + (u[j] * f - v[j] * 0.22 * f * f) * L; }
    n.cola.poner(pts); n.cola.mat.uniforms.uAlfa.value = 0.25 + 0.9 * brillo;
  }

  _ponerNave(p) {
    const { sim, mapa } = this, nv = sim.nave, dom = sim.cuerpo(nv.dominante);
    mapa.posicion('nave', p); this.nave.position.set(p[0], p[1], p[2]);
    const px = this.pxPorUnidad(this.nave.position); this._pxNave = px;
    this._flecha.scale.setScalar(this.puente ? 0.42 : clamp(13 / px, 0.02, 60)); this._latido.scale.setScalar(this.puente ? 0.42 : 13 / px); this._latido.material.uniforms.uT.value = this.t;
    // Rumbo: hacia dónde se mueve respecto a su cuerpo (o a lo largo de la ruta)
    const enViaje = nv.estadoViaje === 'en-viaje' && dom.tipo !== 'planeta' && dom.tipo !== 'luna', w = enViaje ? nv.v : sub(nv.v, sim.vel(dom)), n = norm(w);
    if (n > 0) { _v.set(w[0] / n, w[1] / n, w[2] / n).add(this.nave.position); this.nave.up.set(0, 1, 0); _m.lookAt(_v, this.nave.position, this.nave.up); this._flecha.quaternion.setFromRotationMatrix(_m); }
    const o = this.orbitaNave, aparcada = nv.estadoViaje !== 'en-viaje' && dom.tipo !== 'cometa' && mapa.modo !== 'real';
    o.malla.visible = aparcada && this.capas.orbitas;
    if (o.malla.visible) { const q = _p; mapa.posicion(dom, q); o.malla.position.set(q[0], q[1], q[2]); if (this._domNave !== dom.id || !((this._cadaNave = (this._cadaNave || 0) + 1) % 20)) { o.poner(mapa.orbita('nave', 96)); this._domNave = dom.id; } o.seguir(p[0] - q[0], p[1] - q[1], p[2] - q[2]); }
    // Ruta prevista
    const r = this.ruta;
    if (this._trazo) { const tope = performance.now() + (this.puente ? 1.2 : 3); do { if (this._trazo.next().done) { this._trazo = null; break; } } while (performance.now() < tope); }
    r.malla.visible = !!this._pred && !this._trazo && this.capas.ruta;
    if (r.malla.visible) {
      const c = mapa.posicion(this._centroRuta, _p); r.malla.position.set(c[0], c[1], c[2]); r.mat.uniforms.uT.value = this.t * 0.7;
      const T = this._pred.tiempos; r.mat.uniforms.uHasta.value = buscarFase(T, this._fases, sim.t);
      for (const h of this._hitos) { h.s.position.set(h.p[0] + c[0], h.p[1] + c[1], h.p[2] + c[2]); h.s.scale.setScalar(this.puente ? 1 : 15 / this.pxPorUnidad(h.s.position)); h.s.visible = h.t > sim.t; }
    } else for (const h of this._hitos) h.s.visible = false;
  }

  /** Dibuja una predicción (plan.prediccion o sim.predict) o la quita con null. Aparece en unos pocos fotogramas: se traza a ratos, desde update. */
  ponerRuta(pred, maniobras = []) {
    this._pred = pred && pred.tiempos?.length > 1 ? pred : null; this._maniobras = maniobras;
    for (const h of this._hitos) { this.raiz.remove(h.s); h.s.material.dispose(); }
    this._hitos = []; this._trazo = this._pred ? this._trazar(this._pred, maniobras) : null;
  }

  *_trazar(pred, maniobras) {
    const { sim, mapa } = this, T = pred.tiempos, n = T.length;
    // Se dibuja respecto al cuerpo que domina la mayor parte del viaje
    const cuenta = new Map(); for (const d of pred.dominantes) cuenta.set(d, (cuenta.get(d) || 0) + 1);
    let id = [...cuenta].sort((a, b) => b[1] - a[1])[0][0]; id = typeof id === 'number' ? sim.cuerpos[id].id : id;
    const c = sim.cuerpo(id); this._centroRuta = c && (c.tipo === 'estrella' || c.virtual) ? c.id : c?.padre || sim.raiz.id;
    const q = yield* mapa.trayectoriaPorPartes(pred, this._centroRuta), m = this.ruta.n, out = new Float32Array(3 * m), largo = new Float64Array(n);
    for (let i = 1; i < n; i++) largo[i] = largo[i - 1] + Math.hypot(q[3 * i] - q[3 * i - 3], q[3 * i + 1] - q[3 * i - 2], q[3 * i + 2] - q[3 * i - 1]);
    const L = largo[n - 1] || 1; this._fases = largo.map((x) => x / L); let i = 0; const punto = (s) => { while (i < n - 2 && largo[i + 1] < s) i++; const h = largo[i + 1] - largo[i], f = h > 0 ? clamp((s - largo[i]) / h, 0, 1) : 0; return [0, 1, 2].map((k) => q[3 * i + k] + (q[3 * i + 3 + k] - q[3 * i + k]) * f); };
    for (let k = 0; k < m; k++) out.set(punto((L * k) / (m - 1)), 3 * k);
    this.ruta.poner(out); this.ruta.mat.uniforms.uTrazos.value = clamp(L * 1.6, 12, 160);
    for (const x of maniobras) { let j = 0; while (j < n - 2 && T[j + 1] < x.t) j++; const s = this._cartel(this._rombo, COLOR.ruta, this.puente ? 0.7 : 1); this._res.pop(); this.raiz.add(s); this._hitos.push({ s, t: x.t, p: [q[3 * j], q[3 * j + 1], q[3 * j + 2]], tipo: x.tipo }); }
  }

  _ponerMarcas(p) {
    const { sim, mapa } = this, sel = this.seleccion ? this.porId.get(this.seleccion) : null;
    const rodear = (aro, id, extra) => {
      const n = id ? this.porId.get(id) : null; aro.visible = !!n && !n.c.destruido && n.grupo.visible;
      if (!aro.visible) return;
      aro.position.copy(n.grupo.position); aro.material.uniforms.uT.value = this.t;
      const R = this.puente ? n.radio * 1.7 + 0.35 : Math.max(n.radio * (n.c.tipo === 'estrella' ? 1.4 : 1.2), 9 / n.px) + extra / n.px;
      aro.scale.setScalar(2 * R); aro.material.uniforms.uPx.value = Math.max(R * n.px, 12);
    };
    rodear(this.aro, this.puente || this.seleccion === this.destino ? null : this.seleccion, 5); rodear(this.aroDestino, this.destino, 6);
    const c = sel?.c, orbita = c && c.padre && !c.destruido, conMasa = c && c.masa > 0 && (c.tipo === 'planeta' || c.tipo === 'luna');
    let L = null, par = null;
    if (this.capas.lagrange && c && !c.destruido && !this._pred) {
      const pa = c.padre ? sim.cuerpo(c.padre) : null, comp = pa ? sim.alm.comp[pa.indice] : null;
      if (comp && comp.includes(c.indice)) par = comp.map((i) => sim.cuerpos[i].id); else if (conMasa && orbita) par = [pa.id, c.id];
      if (par) L = sim.lagrange(par[0], par[1]);
    }
    this.puntosL.forEach((s) => { const x = L?.[s.userData.nombre]; s.visible = !!x; if (x) { mapa.punto(x.r, p); s.position.set(p[0], p[1], p[2]); s.scale.setScalar(this.puente ? 1 : 26 / this.pxPorUnidad(s.position)); } });
    const soi = c && Number.isFinite(c.soi) && c.tipo !== 'estrella' && !c.destruido;
    this.esfera.visible = this.capas.esferas && !!soi && conMasa;
    if (this.esfera.visible) { this.esfera.position.copy(sel.grupo.position); this.esfera.scale.setScalar(mapa.modo === 'real' ? c.soi * mapa.escalaReal : mapa.distancia(c.id, c.soi)); }
    this.umbra.visible = this.capas.sombras && !!conMasa && !c.destruido && mapa.modo !== 'real' && !this.puente;
    if (this.umbra.visible) {
      const S = sel.u.uSol.value[0], largo = c.radio / Math.max(Math.tan(S.w) - 0, 1e-6), h = Math.min(mapa.distancia(c.id, Math.min(largo, c.soi)), sel.radio * 14);
      this.umbra.position.copy(sel.grupo.position); this.umbra.quaternion.setFromUnitVectors(_arriba, _v.set(-S.x, -S.y, -S.z)); this.umbra.scale.set(sel.radio * 0.99, h, sel.radio * 0.99);
    }
  }

  /** Cuerpos visibles con su posición de mundo, para poner nombres y elegir con el puntero. */
  *visibles() { for (const n of this.nodos) if (n.visible) yield n; }

  dispose() {
    for (const h of this._hitos) h.s.material.dispose();
    for (const r of this._res) r.dispose();
    this.group.removeFromParent(); this.group.clear(); this.raiz.clear();
  }
}

/** Fracción recorrida de la ruta en t, en la longitud que se ve. */
function buscarFase(T, F, t) {
  if (t <= T[0]) return -1;
  let lo = 0, hi = T.length - 1; if (t >= T[hi]) return 2;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; }
  return F[lo] + ((F[hi] - F[lo]) * (t - T[lo])) / Math.max(T[hi] - T[lo], 1e-12);
}
const sim_semilla = (s) => s.meta.seed ?? s.nombre;

const _v = V(), _e = V(), _c = V(), _p = [0, 0, 0], _m = new THREE.Matrix4(), _arriba = new THREE.Vector3(0, 1, 0), _blanco = new THREE.Color(0xffffff), _cola = new Float32Array(72);
export { Cinta, rgb };

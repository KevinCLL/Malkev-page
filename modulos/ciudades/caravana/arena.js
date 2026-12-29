// La arena de Duna Violeta: malva, con rizos peinados por el viento, crestas claras, caras lisas por donde se cae sola y chispas de cuarzo. Un programa para todo el suelo, cerca y lejos.
// Aquí llegan juntas la luz de Violante (que alarga las sombras mientras se pone), la de la luna, la que se horneó en el campamento, la hoguera con las sombras de quien se sienta y los faroles.
import * as THREE from 'three';
import { GLSL_CIELO } from '../cielo.js';
import { ruidoComun, azarDe } from '../comun/texturas.js';
import { LADO, MITAD as MITAD_, VIENTO } from './plano.js';
import { N } from './dunas.js';

export const FAROLES = 15, CUERPOS = 18, BULTOS = 6, CELDA = 3, LH = LADO * CELDA, ZONA = 33.3;
let rizos = null;
/** Rizos de arena, sin costura: 18 olas por lado que se juntan y se bifurcan como las de verdad. RG: pendiente a favor y a través del viento; B: altura; A: grano. */
export function texturaArena(M = 512) {
  if (rizos) return rizos; const r = azarDe('rizos de arena'), on = [], h = new Float32Array(M * M); for (let k = 0; k < 13; k++) { const g = () => (r() + r() + r() - 1.5) * 0.9; on.push([Math.round(19 + g() * 3.1), Math.round(g() * 4.6), r() * 6.283, 0.55 + 0.6 * r()]); }
  for (const [kx, ky, f, a] of on) for (let j = 0; j < M; j++) { const w = 6.2831853 / M, d = Math.cos(w * kx), e = Math.sin(w * kx); let c = Math.cos(w * ky * j + f), s = Math.sin(w * ky * j + f); for (let i = 0, o = j * M; i < M; i++, o++) { h[o] += a * c; const t = c * d - s * e; s = s * d + c * e; c = t; } }
  let m = 0; for (const v of h) m += v * v; m = Math.sqrt(m / h.length) * 1.5; for (let i = 0; i < h.length; i++) { const v = Math.max(-1.25, Math.min(1.25, h[i] / m)); h[i] = 0.5 + 0.5 * Math.sin(v * 1.256); h[i] = h[i] ** 1.25; }   // crestas algo más agudas que los valles
  const d = new Uint8Array(M * M * 4), ru = ruidoComun().datos; for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const o = j * M + i, x = h[j * M + ((i + 1) % M)] - h[j * M + ((i + M - 1) % M)], y = h[((j + 1) % M) * M + i] - h[((j + M - 1) % M) * M + i]; d[o * 4] = Math.max(0, Math.min(255, 127.5 + x * 420)); d[o * 4 + 1] = Math.max(0, Math.min(255, 127.5 + y * 420)); d[o * 4 + 2] = h[o] * 255; d[o * 4 + 3] = (ru[((j & 255) * 256 + (i & 255)) * 4 + 3] * 0.6 + r() * 102) | 0; }
  const t = new THREE.DataTexture(d, M, M, THREE.RGBAFormat, THREE.UnsignedByteType); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return (rizos = t);
}

/** Sombras de quien está de pie o sentado, hechas con cápsulas: valen para el sol, la luna y la hoguera. Lo usan la arena y las lonas. */
export const GLSL_CUERPOS = /* glsl */`
uniform vec4 uCuerA[${CUERPOS}],uCuerB[${CUERPOS}]; uniform vec4 uCuerCaja;
float capsulas(vec3 p, vec3 L, float lejos, float ancho){
  float libre=1.0; for(int i=uCero;i<${CUERPOS};i++){ vec4 A=uCuerA[i],Q=uCuerB[i]; if(A.w<0.001) continue; vec3 ab=Q.xyz-A.xyz,w=p-A.xyz; float b=dot(L,ab),c=dot(ab,ab),q=dot(L,w),e=dot(ab,w),s=clamp((e-b*q)/max(c-b*b,1e-4),0.0,1.0),t=b*s-q,r=mix(A.w,Q.w,s),k=clamp(t,0.0,30.0)*ancho+0.012; libre*=1.0-(1.0-smoothstep(r-k,r+k,length(w+L*t-ab*s)))*min(1.0,r*1.5/k)*step(0.0,t)*step(t,lejos); } return libre;
}`;

/** Lo que pasa nadando por debajo levanta la arena: cada bulto es (x, z, radio, alto). */
export const GLSL_BULTOS = `uniform vec4 uBulto[${BULTOS}]; uniform float uBultos;
vec3 bultos(vec2 p){ vec3 g=vec3(0.0); if(uBultos<0.5) return g; for(int i=0;i<${BULTOS};i++){ vec4 b=uBulto[i]; if(b.w<0.001) continue; vec2 d=(p-b.xy)/b.z; float e=b.w*exp(-dot(d,d)); g.z+=e; g.xy-=d*(2.0*e/b.z); } return g; }`;
const VERT = `varying vec3 vP; ${GLSL_BULTOS} void main(){ vP=position; vP.y+=bultos(position.xz).z; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0); }`;
const v2 = (a) => `vec2(${a.map((x) => x.toFixed(6)).join(',')})`;
const FRAG = (glsl, bajo) => /* glsl */`
varying vec3 vP;
${glsl}
${GLSL_CIELO}
${GLSL_CUERPOS}
uniform sampler2D uA,uB,uRizo,uRuido,uPisa,uMapa,uTapaSol,uTapaLuna,uAo; uniform mat4 uMSol,uMLuna; uniform vec4 uBruma; uniform float uSolTan,uLunaTan,uHayMapa; uniform vec3 uSolN,uSolC,uLunaN,uLunaC,uCieloA,uSueloA,uFuegoP; uniform vec2 uMesas;
uniform vec4 uFarol[${FAROLES}]; uniform vec3 uFarolC1,uFarolC2; uniform sampler2D uRastro;
${GLSL_BULTOS}
#define PF (1.0/${LADO.toFixed(1)})
#define GIRA(a,b) mat2(a,-(b),b,a)
const vec2 W=${v2(VIENTO)}, X=${v2([-VIENTO[1], VIENTO[0]])};
float azar(vec2 p){ vec3 q=fract(vec3(p.xyx)*0.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
vec3 azar3(vec2 p){ vec3 q=fract(vec3(p.xyx)*vec3(0.1031,0.1030,0.0973)); q+=dot(q,q.yxz+33.33); return fract((q.xxy+q.yzz)*q.zyx); }
/** La arena devuelve la luz hacia donde vino y no se apaga de golpe por los bordes. */
float grano(vec3 n, vec3 v, vec3 l){ float a=max(dot(n,l),0.0),b=max(dot(n,v),0.05); return a*mix(1.0,1.45/(a+b),0.30)*(0.78+0.22*dot(v,l)); }
float silueta(sampler2D t, mat4 m, vec3 p){ vec4 q=m*vec4(p,1.0); vec2 a=abs(q.xy-0.5); if(max(a.x,a.y)>0.495) return 1.0; float s=0.0; vec2 e=vec2(0.62)/uMesas; for(int i=uCero;i<4;i++){ vec2 o=vec2(float(i-(i/2)*2)*2.0-1.0,float(i/2)*2.0-1.0)*e; s+=step(q.z-0.0012,texture2D(t,q.xy+o).r); } return s*0.25; }
/** Un pie: sd con su borde. e en metros, y hacia delante. Devuelve hondura y suma la pendiente. */
void hoyo(vec2 e, vec2 r, float h, inout vec3 g){ vec2 q=e/r; float l=length(q)+1e-4,s=(l-1.0)*min(r.x,r.y); vec2 d=normalize(e/(r*r)+1e-5); float k=smoothstep(0.012,-0.022,s),b=exp(-pow((s-0.014)/0.013,2.0)); g.z=max(g.z,k); float p=smoothstep(0.016,-0.004,s)*smoothstep(-0.030,-0.004,s); g.xy+=d*(p*h-b*0.16*sign(s-0.014)*h); }
vec3 pisadas(vec2 p){
  vec3 g=vec3(0.0); vec2 q=p*${CELDA}.0,b=floor(q-0.5); for(int i=uCero;i<4;i++){ vec2 c=b+vec2(float(i-(i/2)*2),float(i/2)); vec4 h=texture2D(uPisa,(c+0.5)/${LH.toFixed(1)}); float t=floor(h.a*255.0+0.5); if(t<0.5) continue; float f=floor(t/16.0)/15.0; t=mod(t,16.0); vec2 d=p-(c+h.xy)/${CELDA}.0; float a=h.z*6.2831853,s=sin(a),k=cos(a); vec2 e=vec2(d.x*k-d.y*s,-(d.x*s+d.y*k)); if(dot(e,e)>0.09) continue; vec3 u=vec3(0.0);
    if(t<2.5){ float l=t<1.5?-1.0:1.0; hoyo(e-vec2(0.008*l,0.055),vec2(0.052,0.088),0.75,u); hoyo(e-vec2(0.0,-0.090),vec2(0.040,0.050),0.75,u); }
    else if(t<3.5){ hoyo(e-vec2(0.0,-0.004),vec2(0.017,0.015),0.55,u); hoyo(e-vec2(-0.012,0.018),vec2(0.008,0.010),0.4,u); hoyo(e-vec2(0.012,0.018),vec2(0.008,0.010),0.4,u); }
    else if(t<5.5){ float l=t<4.5?-1.0:1.0; hoyo(e-vec2(0.0,-0.030),vec2(0.045,0.058),0.7,u); hoyo(e-vec2(0.0,0.085),vec2(0.016,0.062),0.55,u); vec2 o=vec2(e.x*0.82-e.y*0.57*l,e.x*0.57*l+e.y*0.82); hoyo(o-vec2(0.0,0.080),vec2(0.015,0.050),0.5,u); o=vec2(e.x*0.82+e.y*0.57*l,-e.x*0.57*l+e.y*0.82); hoyo(o-vec2(0.0,0.080),vec2(0.015,0.050),0.5,u); }
    else if(t<6.5){ hoyo(e,vec2(0.022,0.19),0.4,u); }
    else { float cu=floor((t-6.0)*0.5)*(mod(t,2.0)<0.5?1.1:-1.1); vec2 w=vec2(1.0-cu*e.x,-cu*e.y),o=vec2(e.x-0.5*cu*dot(e,e),e.y*(1.0+0.5*cu*e.x)); w*=inversesqrt(max(dot(w,w),1e-3)); hoyo(o,vec2(0.036,0.235),0.62,u); u.y+=0.30*sin(o.y*88.0)*u.z; u.xy=u.x*w+u.y*vec2(-w.y,w.x); }
    g.xy+=(vec2(u.x*k-u.y*s,-u.x*s-u.y*k))*f; g.z=max(g.z,u.z*f);
  } return g;
}
vec4 suave4(sampler2D t, vec2 u){ vec2 q=u*${N}.0-0.5,i=floor(q),f=q-i,f2=f*f,f3=f2*f; vec2 a=(1.0-3.0*f+3.0*f2-f3)/6.0,b=(4.0-6.0*f2+3.0*f3)/6.0,c=(1.0+3.0*f+3.0*f2-3.0*f3)/6.0,d=f3/6.0,s0=a+b,s1=c+d; vec2 x=(i-0.5+b/s0)/${N}.0,y=(i+1.5+d/s1)/${N}.0; return (texture2D(t,x)*s0.x+texture2D(t,vec2(y.x,x.y))*s1.x)*s0.y+(texture2D(t,vec2(x.x,y.y))*s0.x+texture2D(t,y)*s1.x)*s1.y; }
void main(){
  vec2 p=vP.xz,uv=p/${LADO.toFixed(1)}+0.5+${(0.5 / N).toFixed(8)}; vec3 I=vP-uCam; float D=length(I); vec4 A=D<95.0?suave4(uA,uv):texture2D(uA,uv),B=texture2D(uB,uv); vec3 V=-I/D; vec3 N=normalize(vec3(A.x,sqrt(max(1.0-A.x*A.x-A.y*A.y,0.05)),A.y)); if(uBultos>0.5){ vec3 b=bultos(p); N=normalize(N-vec3(b.x,0.0,b.y)*N.y); } float cerca=1.0-smoothstep(18.0,46.0,D);
  // — la forma pequeña: rizos, olas de un metro y lenguas donde se cae —
  float cae=smoothstep(0.50,0.63,B.w); vec2 f=p*PF; vec4 ma=texture2D(uRuido,f*4.0),mb=texture2D(uRuido,f*20.0+0.31); float mu=smoothstep(0.26,0.66,ma.r*0.72+mb.r*0.36); vec2 o=f*6.2831853; float to=0.55*sin(o.x*4.0+1.3*sin(o.y*3.0))+0.34*sin(o.y*9.0+1.1*sin(o.x*7.0+1.0))+0.10*sin(o.x*23.0-o.y*17.0); vec2 ba=vec2(to,to*0.2);
  vec4 R1=texture2D(uRizo,GIRA(103.0,50.0)*f+ba*0.62),R2=texture2D(uRizo,GIRA(11.0,5.0)*f+ba*0.30+vec2(0.23,0.23+0.30*ma.b)),R3=texture2D(uRizo,GIRA(33.0,16.0)*f+ba*0.22+0.4); float fr=smoothstep(0.30,0.70,mb.g);
  vec2 g=(R1.xy-0.4980)*2.0*(0.205*(0.25+0.75*mu)*(1.0-smoothstep(8.0,26.0,D)))+(R3.xy-0.4980)*2.0*0.060*fr+(R2.xy-0.4980)*2.0*0.066*smoothstep(0.30,0.66,ma.g)*(1.0-smoothstep(34.0,92.0,D)); g*=(1.0-cae);
  if(cae>0.02&&D<130.0){ vec2 ab=normalize(A.xy+1e-5),co=vec2(-ab.y,ab.x); float l0=0.0,l1=0.0,l2=0.0; for(int i=uCero;i<6;i++){ vec2 q=(p+ab*(float(i)-2.5)*0.74)*PF; l0+=texture2D(uRuido,q*41.0).r+0.5*texture2D(uRuido,q*83.0+0.37).b; l1+=texture2D(uRuido,(q+co*0.13*PF)*41.0).r+0.5*texture2D(uRuido,(q+co*0.13*PF)*83.0+0.37).b; l2+=texture2D(uRuido,q*139.0).a; } vec2 h=co*((l1-l0)*0.62+(l2-3.0)*0.030*cerca)*cae*(1.0-smoothstep(60.0,130.0,D)); g+=vec2(dot(h,W),dot(h,X)); }
  vec3 hu=vec3(0.0); if(D<34.0){ hu=pisadas(p)*(1.0-smoothstep(20.0,34.0,D)); g=g*(1.0-0.85*hu.z)+vec2(dot(hu.xy,W),dot(hu.xy,X)); }
  vec2 gw=W*g.x+X*g.y; vec3 Nf=normalize(N-vec3(gw.x,0.0,gw.y)*N.y);
  // — el color —
  float cre=clamp(A.w*1.5,-1.0,1.0); vec3 c=mix(vec3(0.235,0.150,0.292),vec3(0.330,0.215,0.372),0.5+0.5*clamp((ma.r-0.5)*2.4+cre*0.5,-1.0,1.0)); c=mix(c,vec3(0.150,0.088,0.218),clamp(-cre*0.45+0.50*(0.62-R1.b)*mu*(1.0-smoothstep(6.0,24.0,D))*(1.0-cae)+0.18*(0.5-mb.b),0.0,0.55)); c=mix(c,vec3(0.560,0.425,0.555),clamp(max(cre,0.0)*0.50+0.20*R2.b*R2.b*(1.0-cae)*ma.g+0.24*(R1.b-0.45)*(1.0-smoothstep(4.0,22.0,D))*(1.0-cae)+0.12*cae,0.0,0.7)); c*=(0.90+0.20*mb.a)*(1.0+0.22*(R1.a-0.5)*cerca); c*=1.0-0.26*hu.z; float ras=texture2D(uRastro,p*PF+0.5).r; ras*=1.0-0.75*(1.0-smoothstep(14.0,34.0,D)); c=mix(c,vec3(0.115,0.066,0.175),ras*0.80);
  // — la luz —
  float so=0.0; vec3 L=vec3(0.0); float dir=max(uSolC.r+uSolC.g+uSolC.b,0.0); if(dir>0.002){ so=smoothstep(-0.55,0.55,(uSolTan-B.x)/(0.010+0.010*clamp(uSolTan*6.0,0.0,1.0))); if(so>0.001){ if(uHayMapa>0.5) so*=silueta(uTapaSol,uMSol,vP+N*0.03); if(length(p-uCuerCaja.xy)<uCuerCaja.z) so*=capsulas(vP,uSolN,26.0,0.012); } float h=max(dot(normalize(uSolN+V),Nf),0.0); h*=h; h*=h; h*=h; h*=h; L+=uSolC*so*(grano(Nf,V,uSolN)+h*0.10*(1.0-max(dot(Nf,V),0.0))); }
  { float lu=smoothstep(-0.5,0.5,(uLunaTan-B.y)/0.05); if(uHayMapa>0.5&&lu>0.001) lu*=silueta(uTapaLuna,uMLuna,vP+N*0.03); if(lu>0.001&&length(p-uCuerCaja.xy)<uCuerCaja.z) lu*=capsulas(vP,uLunaN,44.0,0.045); L+=uLunaC*lu*grano(Nf,V,uLunaN); }
  float abre=B.z*B.z*(1.0-0.30*hu.z); vec2 mq=p/${(ZONA * 2).toFixed(2)}+0.5; float en=0.0; vec4 M0=vec4(0.0),M1=vec4(0.0); vec2 bo=abs(mq-0.5); en=1.0-smoothstep(0.42,0.49,max(bo.x,bo.y)); if(uHayMapa>0.5&&en>0.0){ vec2 u=(clamp(mq,0.0,1.0)*(147.0/148.0)+0.5/148.0)*vec2(0.5,1.0); M0=texture2D(uMapa,u); M1=texture2D(uMapa,u+vec2(0.5,0.0)); vec2 ua=p/50.0+0.5,ub=abs(ua-0.5); if(max(ub.x,ub.y)<0.49) abre*=mix(1.0,texture2D(uAo,ua).r,0.92); }
  L+=mix(uSueloA,uCieloA,Nf.y*0.5+0.5)*abre;
  if(en>0.0){ L+=M0.rgb*uGrupos.x*en*(0.80+0.20*clamp(1.0+dot(gw,normalize(p+1e-4))*2.0,0.0,2.0)); vec3 F=uFuegoP-vP; float d=length(F); F/=d; float rel=clamp(max(dot(Nf,F),0.0)/max(dot(N,F),0.10),0.0,2.2); float som=d<17.0?capsulas(vP,F,d-0.45,0.055):1.0; L+=M1.rgb*uGrupos.w*en*mix(1.0,rel,0.75)*mix(1.0,som,0.86); }
  for(int i=uCero;i<${FAROLES};i++){ vec4 q=uFarol[i]; if(q.w<=0.001) continue; vec3 l=q.xyz-vP; float d2=dot(l,l); if(d2>${(9.5 * 9.5).toFixed(2)}) continue; float v=1.0-d2*${(1 / 90.25).toFixed(6)}; L+=mix(uFarolC1,uFarolC2,float(i-(i/2)*2))*(q.w*v*v*(max(dot(Nf,l)/sqrt(d2+1e-4),0.0)*0.9+0.1)/max(d2,0.05)); }
  L+=luzViva(vP,Nf)+linterna(vP,Nf)+uAmbMin; c*=L;
  // — chispas de cuarzo: cada una brilla solo si le toca —
  ${bajo ? '' : `{ float px=max(D*0.0011,0.0016)*(1.0+1.2*(1.0-max(dot(N,V),0.0))),e=exp2(floor(log2(px*2.2))+1.0); vec2 k=mod(floor(p/e),${LADO.toFixed(1)}/e); vec3 z=azar3(k); if(z.x>0.945&&D<30.0){ vec3 m=normalize(vec3(z.y-0.5,0.55,z.z-0.5)); vec3 Q=so>0.1?uSolN:uLunaN; float b=max(dot(m,normalize(Q+V)),0.0); b=smoothstep(0.965,0.999,b); vec2 f=fract(p/e)-0.5; c+=(so>0.1?uSolC*so*1.5:uLunaC*0.95)*b*smoothstep(0.42,0.12,length(f))*(1.0-smoothstep(9.0,30.0,D))*(1.0-cae*0.6); } }`}
  // — arena que corre a ras de suelo con las rachas, y el humo de las crestas —
  { vec2 q=vec2(dot(f,vec2(7.0,3.0))-uTiempo*0.16,dot(f,vec2(-21.0,49.0))); q.y+=0.55*(texture2D(uRuido,vec2(dot(f,vec2(14.0,6.0))-uTiempo*0.10,dot(f,vec2(-6.0,14.0)))).r-0.5); float ra=smoothstep(0.50,0.80,texture2D(uRuido,vec2(dot(f,vec2(5.0,2.0))-uTiempo*0.085,dot(f,vec2(-2.0,5.0)))).r),s=smoothstep(0.52,0.92,texture2D(uRuido,q).r*0.7+texture2D(uRuido,q*vec2(3.0,2.0)-vec2(uTiempo*0.22,0.0)).r*0.42); s*=ra*(1.0-cae)*smoothstep(3.0,16.0,D)*(1.0-0.75*max(dot(N,V),0.0))*0.55; vec3 pol=vec3(0.50,0.40,0.54)*(uSolC*so*0.32+uCieloA*0.9*abre+uLunaC*0.32); c=mix(c,pol,clamp(s,0.0,0.45)); }
  // — la distancia —
  float br=1.0-exp(-pow(max(D-uBruma.y,0.0)/uBruma.x,1.18)); vec3 hz=normalize(vec3(I.x,max(I.y,0.0)+D*0.012,I.z)),lejos=cieloBase(hz); { float g=max(dot(hz,uS1Dir),0.0); g*=g; g*=g; g*=g; lejos-=uS1Col*(0.75*pow(g,60.0)+0.15*pow(g,6.0)); } lejos*=uBruma.z; c=mix(c,lejos,br*uBruma.w); gl_FragColor=vec4(clamp(c,0.0,48.0),1.0);
}`;

export function crearArena(S, cielo, { A, B, sol, luna, manta }) {
  const vec = (n) => Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, 0)), v3 = (a) => new THREE.Vector3(...(a || [0, 0, 0])), nada = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); nada.needsUpdate = true; const vacio = new THREE.DataTexture(new Uint8Array(4), 1, 1); vacio.needsUpdate = true; const huecos = new Uint8Array(LH * LH * 4), pisa = new THREE.DataTexture(huecos, LH, LH, THREE.RGBAFormat, THREE.UnsignedByteType); pisa.wrapS = pisa.wrapT = THREE.RepeatWrapping; pisa.magFilter = pisa.minFilter = THREE.NearestFilter; pisa.needsUpdate = true;
  const u = { ...cielo.uniformes, ...S.uniformes, uA: { value: A }, uB: { value: B }, uRizo: { value: texturaArena(S.calidad === 'bajo' ? 256 : 512) }, uRuido: { value: ruidoComun() }, uPisa: { value: pisa }, uMapa: { value: nada }, uTapaSol: { value: nada }, uTapaLuna: { value: nada }, uMSol: { value: new THREE.Matrix4() }, uMLuna: { value: new THREE.Matrix4() }, uMesas: { value: new THREE.Vector2(1024, 1024) }, uHayMapa: { value: 0 }, uAo: { value: nada }, uBruma: { value: new THREE.Vector4(430, 26, 1, 0.985) },
    uSolN: { value: v3(sol) }, uSolC: { value: v3() }, uSolTan: { value: sol[1] / Math.hypot(sol[0], sol[2]) }, uLunaN: { value: v3(luna) }, uLunaC: { value: v3() }, uLunaTan: { value: luna[1] / Math.hypot(luna[0], luna[2]) }, uCieloA: { value: v3() }, uSueloA: { value: v3() }, uFuegoP: { value: v3([0, 0.75, 0]) }, uFarol: { value: vec(FAROLES) }, uFarolC1: { value: new THREE.Color('#ffa24a') }, uFarolC2: { value: new THREE.Color('#ffd27a') }, uCuerA: { value: vec(CUERPOS) }, uCuerB: { value: vec(CUERPOS) }, uCuerCaja: { value: new THREE.Vector4(0, 0, 0, 0) }, uBulto: { value: vec(BULTOS) }, uBultos: { value: 0 }, uRastro: { value: vacio } };
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG(S.glsl, S.calidad === 'bajo'), uniforms: u, side: THREE.DoubleSide }), g0 = manta.junta(0, 30), m = new THREE.Mesh(g0, mat); m.name = 'la arena'; m.frustumCulled = false; const ult = new THREE.Vector2(0, 30), cola = [], una = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RGBAFormat, THREE.UnsignedByteType), en = new THREE.Vector2();
  // las pisadas se mandan de una en una: la hoja entera pesa tres megas
  const antes = []; m.onBeforeRender = (r) => { for (const f of antes) f(r); for (let k = 0; k < 24 && cola.length; k++) { const [i, j] = cola.shift(), o = (j * LH + i) * 4; una.image.data.set(huecos.subarray(o, o + 4)); en.set(i, j); r.copyTextureToTexture(en, una, pisa); } };
  const bul = u.uBulto.value; let rastro = null;
  return { malla: m, uniformes: u, huecos, pisa, antes,
    /** Cuánto levanta la arena, en ese punto, quien pasa por debajo. */
    bulto(x, z) { if (u.uBultos.value < 0.5) return 0; let h = 0; for (const b of bul) if (b.w > 0.001) { const dx = (x - LADO * Math.round((x - b.x) / LADO) - b.x) / b.z, dz = (z - LADO * Math.round((z - b.y) / LADO) - b.y) / b.z, q = dx * dx + dz * dz; if (q < 9) h += b.w * Math.exp(-q); } return h; },
    /** Un rastro que se ve de lejos: curvas de puntos [x, z, ancho] pintadas en un mapa de todo el mundo. */
    rastro(curvas, M = 1024) {
      const c = document.createElement('canvas'); c.width = c.height = M; const g = c.getContext('2d', { willReadFrequently: true }), e = M / LADO; g.fillStyle = '#000'; g.fillRect(0, 0, M, M); g.lineCap = g.lineJoin = 'round'; for (const l of curvas) for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i]; g.lineWidth = Math.max(1.6, (a[2] + b[2]) * 0.5 * e); g.strokeStyle = `rgba(255,255,255,${b[3] ?? 0.9})`; for (const dx of [-M, 0, M]) for (const dz of [-M, 0, M]) { const X = (a[0] + MITAD_) * e + dx, Z = (a[1] + MITAD_) * e + dz, x = (b[0] + MITAD_) * e + dx, z = (b[1] + MITAD_) * e + dz; if (Math.max(X, x) < -8 || Math.min(X, x) > M + 8 || Math.max(Z, z) < -8 || Math.min(Z, z) > M + 8) continue; g.beginPath(); g.moveTo(X, Z); g.lineTo(x, z); g.stroke(); } }
      const q = g.getImageData(0, 0, M, M).data, d = new Uint8Array(M * M); for (let i = 0; i < d.length; i++) d[i] = q[i * 4]; rastro?.dispose(); rastro = new THREE.DataTexture(d, M, M, THREE.RedFormat, THREE.UnsignedByteType); rastro.wrapS = rastro.wrapT = THREE.RepeatWrapping; rastro.minFilter = THREE.LinearMipmapLinearFilter; rastro.magFilter = THREE.LinearFilter; rastro.generateMipmaps = true; rastro.anisotropy = 8; rastro.needsUpdate = true; u.uRastro.value = rastro; },
    suelta() { for (const t of [rastro, pisa, una, nada, vacio, A, B, u.uRizo.value]) t?.dispose(); },
    /** Alrededor de quién se junta la manta. Solo se rehace si ha andado unos metros. */
    sigue(x, z, ya = false) { if (!ya && Math.hypot(x - ult.x, z - ult.y) < 5) return; ult.set(x, z); m.geometry = manta.junta(x, z); },
    /** Una huella. tipo: 1 y 2, bota izquierda y derecha; 3, gato; 4 y 5, pata de la Caravana; 6, la cola; 7, una rueda que va recta; 8 a 15, una que gira: los pares, a la derecha, y los nones, a la izquierda, con radios de 0,91, 0,45, 0,30 y 0,23 m. fuerza: 0 a 1. */
    pisada(x, z, yaw, tipo, fuerza = 1) { const c = (v) => ((v % LADO) + LADO) % LADO * CELDA, a = c(x), b = c(z), i = Math.min(LH - 1, Math.floor(a)), j = Math.min(LH - 1, Math.floor(b)), o = (j * LH + i) * 4; huecos[o] = (a - i) * 255; huecos[o + 1] = (b - j) * 255; huecos[o + 2] = ((((yaw / 6.2831853) % 1) + 1) % 1) * 255; huecos[o + 3] = tipo + 16 * Math.max(1, Math.round(fuerza * 15)); cola.push([i, j]); },
    /** Manda de una vez todas las huellas que haya en cola. Solo mientras se carga: son tres megas. */
    sube() { cola.length = 0; pisa.needsUpdate = true; },
    borra(x, z) { const c = (v) => Math.floor(((v % LADO) + LADO) % LADO * CELDA) % LH, i = c(x), j = c(z), o = (j * LH + i) * 4 + 3; if (huecos[o]) { huecos[o] = 0; cola.push([i, j]); } } };
}

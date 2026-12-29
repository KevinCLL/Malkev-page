// Mar de los mundos con agua: oleaje largo por vértice, rizos, reflejo del cielo, de las cúpulas y de las lámparas, espuma en
// los bordes y anillos de luz que se abren con cada nota. Un solo programa.
//
//   const mar = await crearMar(S, cielo, { y: -0.8, … });  S.propio(mar.objeto);
//   mar.altura(x, z, t)          a qué altura está el agua (para lo que flota)
//   mar.nota(x, z, 'cian', 1)    un anillo de luz que se abre
//   bordes: [{ x, z, r, hueco }]  lo redondo que flota (hueco: radio del agua de dentro) o { x, z, x2, z2, r }, un tramo
//   seco: { x, z, r }            un pozo por el que se baja sin mojarse
//   GLSL_AGUA                    para que lo que está debajo (los cetáceos) se pierda en el azul
import * as THREE from 'three';
import { texturaRizos, alSalir } from './comun/texturas.js';
import { GLSL_CIELO } from './cielo.js';

const C = (h) => (h?.isColor ? h : new THREE.Color(h));
/** Oleaje: [dirección, largo de onda (m), alto (m), desfase]. */
const OLAS = [[0.35, 31, 0.15, 0], [-0.55, 19, 0.095, 1.7], [1.25, 12.5, 0.055, 4.1], [2.3, 7.4, 0.032, 2.2], [-1.5, 4.9, 0.02, 5.3]];
export const NOTAS = { cian: '#3fffed', magenta: '#ff61e1', azul: '#89bcff', ambar: '#ffd499' };

/** Lo que hace el agua con lo que hay debajo: se lleva el rojo, luego el verde, y al final solo queda azul. Usa uCam. */
export const GLSL_AGUA = /* glsl */`
uniform float uAguaY; uniform vec3 uAguaClaro,uAguaHondo,uAguaLuz;
vec3 bajoAgua(vec3 c, vec3 p){
  float d=distance(p,uCam),h0=uAguaY-uCam.y,h1=uAguaY-p.y; if(h0<=0.0&&h1<=0.0) return c; float L=h0>0.0?(h1>0.0?d:d*h0/(h0-h1)):d*h1/(h1-h0); float prof=max(h1,0.0);
  vec3 ab=exp(-L*vec3(0.115,0.040,0.026)-prof*vec3(0.05,0.018,0.010)); float ve=clamp((p.y-uCam.y)/max(d,1e-3)*0.5+0.5,0.0,1.0); vec3 fon=mix(uAguaHondo,uAguaClaro,ve*ve*ve*0.9+0.04)*uAguaLuz; return c*ab+fon*(1.0-exp(-L*0.052));
}
`;

const COMUN = /* glsl */`uniform vec4 uOla[5]; uniform vec3 uCalma; uniform float uFase[5];`;
const VERT = /* glsl */`
varying vec3 vP; varying vec3 vH; uniform float uTiempo; ${COMUN}
void main(){ vec3 p=(modelMatrix*vec4(position,1.0)).xyz; float r=length(p.xz-uCalma.xy),q=mix(0.32,1.0,smoothstep(uCalma.z,uCalma.z*3.0,r)),paso=max(r*0.036,1.2),h=0.0; vec2 s=vec2(0.0);
  for(int i=0;i<5;i++){ vec4 o=uOla[i]; float L=6.2832/max(length(o.xy),1e-3),f=q*smoothstep(1.6,3.4,L/paso),a=dot(o.xy,p.xz)-o.w*uTiempo+uFase[i]; h+=o.z*f*sin(a); s+=o.xy*o.z*f*cos(a); }
  p.y+=h; vP=p; vH=vec3(s,h); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }`;

const FRAG = /* glsl */`
varying vec3 vP; varying vec3 vH; uniform float uTiempo,uAguaY,uCanto,uNubesF,uNoche; uniform vec3 uCam,uAguaClaro,uAguaHondo,uAguaLuz,uNubeLuz,uNubeSombra; uniform sampler2D uRizos,uNubes; uniform int uCero;
uniform vec4 uCup[N_CUP]; uniform vec4 uCupF[N_CUP]; uniform vec4 uBorA[N_BOR]; uniform vec2 uBorR[N_BOR]; uniform vec4 uLam[N_LAM]; uniform vec3 uLamC[N_LAM]; uniform vec4 uNota[8]; uniform vec3 uNotaC[8]; uniform vec4 uSala; uniform vec4 uSalaF; uniform vec3 uSeco; uniform vec3 uSalaC; uniform vec3 uCentro;
${GLSL_CIELO}
vec3 cieloRef(vec3 d){ vec3 c=cieloBase(d);
#ifdef NUBES
  float el=asin(clamp(d.y,-1.0,1.0))*57.29578; float ga=atan(d.x,-d.z)*0.3183099,gb=fract(ga*0.5)*2.0; vec2 uv=vec2((fwidth(ga)<=fwidth(gb)*1.001?ga:gb)+uTiempo*0.00006,(el+3.0)/45.0); if(uv.y<1.0){ vec4 n=texture2D(uNubes,uv,2.5); float a=smoothstep(0.2,0.7,n.a)*uNubesF; vec3 k=mix(uNubeSombra*(0.62+0.5*n.b),uNubeLuz,0.25+0.45*n.b); c=mix(c,mix(k,c,exp(-d.y*9.0)*0.6),a); }
#endif
  return c; }
/** Corte de un rayo con una elipsoide (centro, radio en planta y alto). Devuelve la distancia, o −1. */
float cupula(vec3 o,vec3 d,vec4 c,float h){ vec3 e=vec3(1.0/c.w,1.0/h,1.0/c.w),p=(o-c.xyz)*e,v=d*e; float a=dot(v,v),b=dot(p,v),k=dot(p,p)-1.0,q=b*b-a*k; return q<0.0?-1.0:(-b-sqrt(q))/a; }
void main(){
  vec2 p=vP.xz; if(distance(p,uSeco.xy)<uSeco.z) discard; vec3 V=uCam-vP; float d=length(V); V/=d; float t=uTiempo;
  vec2 r1=texture2D(uRizos,p*0.131+t*vec2(0.013,0.009)).xy-0.5,r2=texture2D(uRizos,p.yx*0.317-t*vec2(0.021,0.015)).xy-0.5,r3=texture2D(uRizos,p*0.0193+t*vec2(0.0021,-0.0016)).xy-0.5; vec4 tex=texture2D(uRizos,p*0.083+r2*0.05);
  float lj=1.0/(1.0+d*0.012); vec2 s=vH.xy+(r1*0.34+r2*0.26)*mix(0.35,1.0,lj)+r3*0.22; float dc=length(p-uCentro.xy);
  // bordes de lo que flota: remolinos, espuma y claridad de la espuma blanca que asoma por debajo
  float bor=50.0; vec2 gb=vec2(0.0); if(dc<uCentro.z){ for(int i=uCero;i<N_BOR;i++){ vec2 a=uBorA[i].xy,b=uBorA[i].zw-a,q=p-a; float k=clamp(dot(q,b)/max(dot(b,b),1e-4),0.0,1.0); vec2 g=q-b*k; float l=length(g),e=l-uBorR[i].x; if(l<uBorR[i].y){ e=uBorR[i].y-l; g=-g; } if(e<bor){ bor=e; gb=g/max(l,1e-3); } } }
  float cerca=exp(-max(bor,0.0)*0.55); s+=gb*sin(bor*4.2-t*2.3)*0.10*cerca*lj;
  vec3 N=normalize(vec3(-s.x,1.0,-s.y));
  if(!gl_FrontFacing){ // desde debajo: la ventana de luz y, fuera de ella, el azul que se refleja en sí mismo
    float ce=max(-V.y,0.0); vec3 ab=normalize(vec3(-V.x+s.x*1.4,-V.y,-V.z+s.y*1.4)); float ven=smoothstep(0.62,0.74,ab.y); vec3 f=normalize(vec3(ab.x*1.33,sqrt(max(1.0-1.77*dot(ab.xz,ab.xz),0.02)),ab.z*1.33)); vec3 c=mix(uAguaClaro*uAguaLuz*(0.55+0.5*tex.b),cieloBase(f)*0.85,ven); c+=uS1Col*pow(max(dot(f,uS1Dir),0.0),40.0)*0.5; float L=d; float ve=0.5-0.5*V.y; vec3 fo=mix(uAguaHondo,uAguaClaro,ve*ve*ve*0.9+0.04)*uAguaLuz; c=c*exp(-L*vec3(0.115,0.040,0.026))+fo*(1.0-exp(-L*0.052)); c=mix(c,fo,smoothstep(40.0,160.0,L)); gl_FragColor=vec4(c,1.0); return; }
  float nv=max(dot(N,V),0.0),F=0.02+0.98*pow(1.0-nv,5.0); F=mix(F,min(F,0.62),smoothstep(60.0,400.0,d)); vec3 R=reflect(-V,N); R.y=abs(R.y)+0.015; R=normalize(R);
  vec3 env; float sal=length(p-uSala.xz)-uSala.w; 
  if(sal<0.0){ // agua de dentro de la sala grande: refleja la bóveda, el ojo por el que entra el cielo y las lámparas
    float h=uSalaF.x; float k=(h-0.3*h*dot(R.xz,R.xz))/max(R.y,0.12); vec2 q=p+R.xz*k-uSala.xz; float ojo=smoothstep(uSalaF.y*1.12,uSalaF.y*0.86,length(q)); env=mix(uSalaC*(0.55+0.45*exp(-length(q)*0.12)),cieloBase(vec3(R.x,max(R.y,0.3),R.z))*1.15,ojo); }
  else { env=cieloRef(R); float mt=1e5; vec4 h=vec4(0.0); for(int i=uCero;i<N_CUP;i++){ float k=cupula(vP,R,uCup[i],uCupF[i].x); if(k>0.0&&k<mt){ mt=k; vec3 q=vP+R*k; vec3 n=normalize((q-uCup[i].xyz)/vec3(uCup[i].w*uCup[i].w,uCupF[i].x*uCupF[i].x,uCup[i].w*uCup[i].w)); float so=max(dot(n,uS1Dir),0.0); h=vec4(uCup[i].w>0.0?vec3(0.72,0.79,0.82)*(mix(uBajo,uMedio,n.y*0.5+0.5)*0.75+uS1Col*so*0.33)+uSalaC*uCupF[i].y:vec3(0.0),1.0); } } env=mix(env,h.rgb,h.a*0.92); }
  for(int i=uCero;i<N_LAM;i++){ vec3 L=uLam[i].xyz-vP; float l=length(L); float k=max(dot(R,L/l),0.0); k*=k; k*=k; k*=k; k*=k; k*=k; float k2=k*k; k2*=k2; env+=uLamC[i]*(k*0.10+k2*k2*1.6)*uLam[i].w*20.0/(20.0+l*l*0.10); }
  float g=max(dot(R,uS1Dir),0.0); g*=g; g*=g; g*=g; g*=g; g*=g; g*=g; g*=g; env+=uS1Col*(g*2.2+g*g*g*g*7.0)*step(0.0,sal);
  // cuerpo del agua
  float cresta=clamp(vH.z*1.6+0.35,0.0,1.0),contra=pow(max(dot(-V,normalize(vec3(uS1Dir.x,0.12,uS1Dir.z))),0.0),4.0); vec3 agua=mix(uAguaHondo,uAguaClaro,clamp(0.10+0.42*nv*nv*0.6+0.32*cresta*cresta*(0.4+contra)+0.55*cerca,0.0,1.0))*uAguaLuz; agua+=uAguaClaro*uS1Col*contra*cresta*0.05; if(sal<0.0) agua*=0.75;
  float cu=mix(0.60,0.97,pow(1.0-max(V.y,0.0),2.2)); cu=mix(cu,1.0,smoothstep(40.0,120.0,d)); vec3 c=F*env+(1.0-F)*agua*cu; float al=1.0-(1.0-F)*(1.0-cu);
  // espuma
  float es=smoothstep(0.9,0.0,bor)*smoothstep(0.30,0.62,tex.b+0.24*sin(t*0.6+tex.a*6.0)*0.5+0.35*smoothstep(0.35,0.0,bor))+smoothstep(0.62,0.8,tex.b)*smoothstep(0.20,0.36,vH.z)*0.6; es*=0.55+0.45*tex.a; vec3 le=(uMedio*0.55+uBajo*0.25+uS1Col*max(uS1Dir.y+0.08,0.0)*1.1)*vec3(0.9,0.95,1.0); es=clamp(es,0.0,0.85); c=mix(c,le,es); al=mix(al,1.0,es);
  // lo que canta: anillos de luz, más vivos en la cresta y con chispas
  { vec3 lz=vec3(0.0); for(int i=uCero;i<8;i++){ float e=t-uNota[i].z; if(e<0.0||e>14.0||uNota[i].w<=0.0) continue; vec2 q=p-uNota[i].xy; float l=length(q)+r3.x*5.0+r1.x*1.1,ra=1.2+e*5.2,w=0.55+e*0.30,x=(l-ra)/w; float an=exp(-x*x)+0.45*exp(-pow((l-ra*0.62)/(w*0.8),2.0))+0.25*exp(-pow((l-ra*0.33)/(w*0.7),2.0)); lz+=uNotaC[i]*an*uNota[i].w*exp(-e*0.23)*smoothstep(0.0,0.3,e); } float ch=0.35+1.9*smoothstep(0.45,0.95,tex.a)*smoothstep(0.35,0.7,tex.b)+0.8*max(r1.x+r2.y,0.0); c+=lz*uCanto*ch; vec3 pl=mix(vec3(0.05,1.0,0.85),vec3(1.0,0.12,0.75),smoothstep(0.4,0.6,texture2D(uRizos,p*0.011+0.3).b)); c+=pl*uNoche*0.16*(cerca*0.9+smoothstep(0.18,0.34,vH.z)*0.35)*smoothstep(0.5,0.9,tex.a); }
  float hz=smoothstep(500.0,5000.0,d); c=mix(c,cieloBase(normalize(vec3(-V.x,0.012,-V.z))),hz*0.9); al=mix(al,1.0,hz);
  gl_FragColor=vec4(clamp(c/max(al,1e-3),0.0,48.0),al);
}`;

export async function crearMar(S, cielo, op = {}) {
  const o = { y: -0.8, centro: [0, 0], calma: 48, alcance: 90, olas: 1, claro: '#2f7fa8', hondo: '#0f2d5c', cupulas: [], bordes: [], lamparas: [], sala: null, ...op }, uc = cielo.uniformes, n = (a, m) => Math.max(m, a.length), A = 132, R = 70;
  const pos = [0, 0, 0], idx = []; for (let i = 1; i <= R; i++) { const r = i <= 38 ? i * 1.65 : 62.7 * 1.163 ** (i - 38); for (let k = 0; k < A; k++) { const a = (k + (i & 1) * 0.5) / A * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
  for (let k = 0; k < A; k++) idx.push(0, 1 + (k + 1) % A, 1 + k); for (let i = 1; i < R; i++) for (let k = 0; k < A; k++) { const a = 1 + (i - 1) * A + k, b = 1 + (i - 1) * A + (k + 1) % A, c = 1 + i * A + k, d = 1 + i * A + (k + 1) % A; i & 1 ? idx.push(a, b, c, b, d, c) : idx.push(a, d, c, a, b, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const V4 = () => new THREE.Vector4(0, -999, 0, 0), T = 9.81 * 0.94, ola = OLAS.map(([a, L, h, f]) => { const k = Math.PI * 2 / L; return { x: Math.cos(a) * k, z: Math.sin(a) * k, a: h * o.olas, w: Math.sqrt(T * k), f }; });
  const lamp = o.lamparas.slice(0, 14), cup = o.cupulas.slice(0, 12), bor = o.bordes.slice(0, 24), NC = n(cup, 1), NB = n(bor, 1), NL = n(lamp, 1), sala = o.sala;
  const u = { ...uc, uOla: { value: ola.map((q) => new THREE.Vector4(q.x, q.z, q.a, q.w)) }, uFase: { value: ola.map((q) => q.f) }, uCalma: { value: new THREE.Vector3(o.centro[0], o.centro[1], o.calma) }, uCentro: { value: new THREE.Vector3(o.centro[0], o.centro[1], o.alcance) }, uAguaY: { value: o.y }, uAguaClaro: op.claro ? { value: C(o.claro) } : uc.uAguaClaro || { value: C(o.claro) }, uAguaHondo: op.hondo ? { value: C(o.hondo) } : uc.uAguaHondo || { value: C(o.hondo) }, uAguaLuz: uc.uAguaLuz || { value: C(o.luz || '#ffffff').clone() }, uRizos: { value: texturaRizos() }, uCanto: { value: 1 }, uNoche: { value: 0 }, uCero: { value: 0 },
    uCup: { value: Array.from({ length: NC }, V4) }, uCupF: { value: Array.from({ length: NC }, () => new THREE.Vector4(1, 0, 0, 0)) }, uBorA: { value: Array.from({ length: NB }, () => new THREE.Vector4(1e4, 1e4, 1e4, 1e4)) }, uBorR: { value: Array.from({ length: NB }, () => new THREE.Vector2()) }, uLam: { value: Array.from({ length: NL }, V4) }, uLamC: { value: Array.from({ length: NL }, () => new THREE.Color(0, 0, 0)) }, uNota: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0)) }, uNotaC: { value: Array.from({ length: 8 }, () => new THREE.Color(0, 0, 0)) },
    uSala: { value: new THREE.Vector4(sala?.x ?? 1e5, 0, sala?.z ?? 1e5, sala?.r ?? 0) }, uSalaF: { value: new THREE.Vector4(sala?.alto ?? 10, sala?.ojo ?? 2, 0, 0) }, uSalaC: { value: C(sala?.color || '#c79a78').clone().multiplyScalar(sala?.fuerza ?? 1) }, uSeco: { value: new THREE.Vector3(op.seco?.x ?? 0, op.seco?.z ?? 0, op.seco?.r ?? 0) } };
  alSalir(S, u.uRizos.value); cup.forEach((q, i) => { u.uCup.value[i].set(q.x, q.y ?? 0, q.z, q.r); u.uCupF.value[i].set(q.h ?? q.r, q.luz ?? 0.12, 0, 0); }); bor.forEach((q, i) => { u.uBorA.value[i].set(q.x, q.z, q.x2 ?? q.x, q.z2 ?? q.z); u.uBorR.value[i].set(q.r, q.hueco ?? 0); }); lamp.forEach((q, i) => { u.uLam.value[i].set(q.x, q.y, q.z, q.fuerza ?? 1); u.uLamC.value[i].copy(C(q.color || '#ffd499')); });
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: u, defines: { N_CUP: NC, N_BOR: NB, N_LAM: NL, ...(uc.uNubes.value ? { NUBES: 1 } : {}) }, transparent: true, depthWrite: true, side: THREE.DoubleSide })); m.position.set(o.centro[0], o.y, o.centro[1]); m.frustumCulled = false; m.renderOrder = 2; m.name = 'mar'; let sig = 0;
  const calma = (x, z) => { const r = Math.hypot(x - o.centro[0], z - o.centro[1]), t = Math.max(0, Math.min(1, (r - o.calma) / (o.calma * 2))); return 0.32 + 0.68 * t * t * (3 - 2 * t); };
  return {
    objeto: m, uniformes: u, y: o.y, cupulas: u.uCup.value, bordes: u.uBorA.value,
    altura(x, z, t) { let h = 0; for (const q of ola) h += q.a * Math.sin(q.x * x + q.z * z - q.w * t + q.f); return o.y + h * calma(x, z); },
    pendiente(x, z, t) { let a = 0, b = 0; for (const q of ola) { const c = q.a * Math.cos(q.x * x + q.z * z - q.w * t + q.f); a += q.x * c; b += q.z * c; } const k = calma(x, z); return [a * k, b * k]; },
    nota(x, z, color = 'cian', fuerza = 1) { const i = sig++ % 8; u.uNota.value[i].set(x, z, u.uTiempo.value, fuerza); u.uNotaC.value[i].copy(C(NOTAS[color] || color)); },
    /** k de 0 (hora de llegada) a 1 (noche cerrada). */
    noche(k) { u.uNoche.value = k; },
  };
}

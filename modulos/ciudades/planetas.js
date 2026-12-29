// Mundos vistos desde muy cerca: una luna jardín que ocupa todo lo que hay bajo los pies, un gigante a rayas que no se mueve del sitio
// y el anillo que se pierde a lo lejos hasta doblar por el horizonte. Los mapas se pintan una sola vez en la tarjeta (comun/pintar.js);
// después, cada mundo cuesta unas pocas lecturas por píxel. Todo va en el fondo, por detrás de lo que se puede tocar.
//
//   const luna = crearLunaCerca(S, { altura: 1.6, sol });  S.propio(luna.objeto, { cubre: true });     sol: Vector3 hacia el sol
//   luna.pausa(k)      0 de día … 1 el sol tapado: se encienden los bosques
import * as THREE from 'three';
import { azarDe, ruidoComun } from './comun/texturas.js';
import { pintura } from './comun/pintar.js';

const C = (h) => (h?.isColor ? h.clone() : new THREE.Color(h)), G = Math.PI / 180;
const FONDO = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation };
const V_CIELO = /* glsl */`varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0); gl_Position=vec4(p.xy,p.w*0.999998,p.w); }`;

/* ------------------------------------------------------------------ la luna jardín */
const SUELO = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D uRuido; uniform vec3 uL; uniform vec4 uJar[10]; uniform int uCero; uniform float uAncho; uniform vec3 uCol[9];
vec4 R(vec2 p){ return texture2D(uRuido,p); }
float alt(vec2 p){ vec2 w=(R(p*0.29+0.17).rg-0.5)*0.30; p+=w; return R(p*0.47+vec2(0.13,0.41)).r*0.50+R(p*1.07+0.27).r*0.23+R(p*2.63+0.53).r*0.125+R(p*6.1+0.11).r*0.07+R(p*14.3+0.37).r*0.042+R(p*33.0+0.7).r*0.028; }
vec3 tono(float i){ return i<0.5?uCol[0]:i<1.5?uCol[1]:i<2.5?uCol[2]:i<3.5?uCol[3]:uCol[4]; }
void main(){
  vec2 p=(vUv-0.5)*uAncho; float e0=0.0021,nivel=0.500; float h=alt(p),hx=alt(p+vec2(e0,0.0)),hz=alt(p+vec2(0.0,e0)); float e=(h-nivel)/0.20,tierra=smoothstep(-0.012,0.012,e);
  vec4 a=R(p*0.83+0.61),b=R(p*2.9+0.2),c=R(p*11.0+0.4),f=R(p*29.0+0.9); float hum=a.g*0.55+b.r*0.45; float mota=c.r*0.55+f.r*0.45;
  // selva magenta en lo bajo y húmedo, bosque violeta a media altura, praderas verdes donde no llega ninguno de los dos
  float selva=smoothstep(0.50,0.60,hum+(mota-0.5)*0.24)*smoothstep(0.75,0.45,e),bosque=smoothstep(0.24,0.40,e+(mota-0.5)*0.22)*smoothstep(1.05,0.80,e); vec3 t=mix(uCol[1],uCol[2],smoothstep(0.42,0.62,b.g*0.6+a.r*0.4)); t=mix(t,uCol[4],bosque); t=mix(t,uCol[0],selva); t=mix(t,vec3(0.74,0.62,0.84),smoothstep(0.82,1.08,e+(mota-0.5)*0.25)); t*=0.62+0.76*mota;
  t=mix(t,vec3(0.86,0.70,0.66),smoothstep(0.050,0.0,e)*0.75);
  // ríos: las vetas más finas del ruido, solo cerca de la costa
  vec2 pr=p+(R(p*3.1+0.5).rg-0.5)*0.05; float rio=smoothstep(0.945,0.985,R(pr*1.35+0.3).g)*smoothstep(0.62,0.10,e)*tierra; rio=max(rio,smoothstep(0.955,0.99,R(pr*3.3+0.8).g)*smoothstep(0.34,0.05,e)*tierra*0.8);
  // mar rosado, más claro donde se hace pie
  float hondo=max(-e,0.0); vec3 m=mix(uCol[5],uCol[6],smoothstep(0.0,0.22,hondo)); m=mix(m,uCol[7],smoothstep(0.20,0.95,hondo+(a.r-0.5)*0.3)); m*=0.92+0.16*b.r;
  vec3 col=mix(m,t,tierra); col=mix(col,uCol[6]*1.05,rio); float agua=max(1.0-tierra,rio); float luz=max(selva*0.9,bosque)*tierra*(1.0-rio)*smoothstep(0.40,0.72,mota);
  // jardines dibujados: setos del tamaño de provincias
  for(int i=uCero;i<10;i++){ vec4 j=uJar[i]; vec2 q=(p-j.xy)/j.z; float l=length(q); if(l<1.07){ float an=atan(q.y,q.x),k,s,senda;
      if(j.w<0.5){ float n=l*6.5; k=floor(n); float sec=an*0.1591549*(k<1.5?6.0:k<3.5?12.0:24.0)+0.5*mod(k,2.0); s=k+floor(sec)*2.0; float fr=fract(n),fs=fract(sec); senda=max(smoothstep(0.09,0.03,min(fr,1.0-fr)),smoothstep(0.022,0.008,min(fs,1.0-fs)*l)*step(0.12,l)); }
      else if(j.w<1.5){ float v=l*4.0-an*0.1591549*3.0; k=floor(v); float fr=fract(v); s=k+floor(fr*3.0); float f3=fract(fr*3.0); senda=smoothstep(0.10,0.03,min(f3,1.0-f3))*0.7+smoothstep(0.06,0.02,min(fr,1.0-fr)); }
      else { float pe=0.52+0.48*abs(cos(an*3.5)),v=l/pe*3.2; k=floor(v); float fr=fract(v); s=k*1.0+floor(an*1.1141+10.0); senda=smoothstep(0.08,0.02,min(fr,1.0-fr)); if(l>pe) s=1.0+mod(floor(l*24.0),2.0); }
      vec3 cj=tono(mod(s,5.0))*(0.70+0.62*mota); cj=mix(cj,vec3(0.90,0.80,0.78),clamp(senda,0.0,1.0)*0.75); float canal=smoothstep(0.955,0.975,l)*smoothstep(1.06,1.03,l); cj=mix(cj,uCol[5],canal); float w=smoothstep(1.065,1.045,l); col=mix(col,cj,w); agua=mix(agua,canal,w); luz=mix(luz,max(clamp(senda,0.0,1.0)*0.9,smoothstep(0.5,0.75,mota)*0.45)*(1.0-canal),w); h=mix(h,nivel+0.03,w); hx=mix(hx,nivel+0.03,w); hz=mix(hz,nivel+0.03,w); } }
#ifdef DATOS
  vec3 N=normalize(vec3(-(hx-h)/e0*0.13,1.0,-(hz-h)/e0*0.13)); float rel=clamp(dot(N,uL)/max(uL.y,0.2),0.30,1.75); rel=mix(rel,1.0,agua); gl_FragColor=vec4(agua,luz,rel*0.5,R(p*0.9+0.33).r);
#else
  gl_FragColor=vec4(sqrt(clamp(col,0.0,1.0)),1.0);
#endif
}`;
const NUBES = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D uRuido; uniform vec3 uL; uniform vec4 uCic[6]; uniform int uCero; uniform float uAncho;
vec4 R(vec2 p){ return texture2D(uRuido,p); }
float nub(vec2 p){ for(int i=uCero;i<6;i++){ vec4 c=uCic[i]; vec2 q=p-c.xy; float l=dot(q,q)/(c.z*c.z),a=c.w*exp(-l*1.5),co=cos(a),si=sin(a); p=c.xy+vec2(q.x*co-q.y*si,q.x*si+q.y*co); }
  vec2 q=p+(R(p*0.55+0.7).rg-0.5)*0.42; return R(q*vec2(0.62,1.15)+0.1).r*0.46+R(q*1.9+0.4).r*0.26+R(q*4.7+0.8).r*0.15+R(q*12.0+0.2).r*0.08+R(q*31.0+0.6).r*0.05; }
void main(){ vec2 p=(vUv-0.5)*uAncho; float f=nub(p),g=nub(p+uL.xz*0.0065); float ojo=1.0; for(int i=uCero;i<6;i++){ vec4 c=uCic[i]; float l=length(p-c.xy)/c.z; ojo*=smoothstep(0.030,0.075,l); f+=0.14*exp(-l*l*3.2); g+=0.14*exp(-l*l*3.2); }
  float a=smoothstep(0.535,0.70,f)*ojo; float borr=smoothstep(0.56,0.70,R(p*7.0+0.15).r)*smoothstep(0.44,0.58,R(p*1.3+0.8).r)*0.75; a=max(a,borr*smoothstep(0.45,0.54,f)); float luz=clamp(0.62+(f-g)*7.5,0.0,1.0); gl_FragColor=vec4(a,luz,0.0,1.0); }`;
const F_LUNA = /* glsl */`
varying vec3 vD; uniform sampler2D uSuelo,uDatos,uNubes,uRuido; uniform vec3 uSolL,uSolC,uAire,uBosA,uBosB; uniform float uA,uTiempo,uPausa,uEsc;
void main(){
  vec3 d=normalize(vD); float b=d.y*uA; if(b>=0.0) discard; float ra=sqrt(max(uA*uA-b*b,0.0)); vec3 nb=(d*(-b)+vec3(0.0,uA,0.0))/max(ra,0.001); float lu=smoothstep(-0.25,0.45,dot(nb,uSolL)),fu=max(ra-1.0,0.0);
  float ha=exp(-fu/0.0075)*0.80+exp(-fu/0.028)*0.20; if(ra>1.0&&ha<0.004) discard; vec3 col=uAire*uSolC*ha*(0.03+0.95*lu); float w=fwidth(ra)+1e-5,den=smoothstep(1.0+w,1.0-w,ra);
  if(den>0.0){ float t=-b-sqrt(max(b*b-uA*uA+1.0,0.0)); vec3 n=normalize(d*t+vec3(0.0,uA,0.0)); vec2 uv=n.xz*uEsc+0.5; vec3 s=texture2D(uSuelo,uv).rgb,alb=s*s; vec4 da=texture2D(uDatos,uv); vec2 un=uv+vec2(uTiempo*0.0000125,uTiempo*0.000004); vec2 nu=texture2D(uNubes,un).rg; float so=texture2D(uNubes,un+uSolL.xz*0.0042).r;
    float mi=texture2D(uRuido,n.xz*23.0).r*0.55+texture2D(uRuido,n.zx*61.0).r*0.45; alb*=0.78+0.44*mi; float nl=dot(n,uSolL),dia=smoothstep(-0.12,0.28,nl),mu=max(-dot(d,n),0.0); vec3 sol=uSolC*max(nl,0.0);
    vec3 c=alb*(sol*mix(1.0,da.b*2.0,0.95)*(1.0-0.66*so)+uAire*uSolC*0.13*dia+vec3(0.006,0.005,0.014)); vec3 rf=reflect(d,n); float g=max(dot(rf,uSolL),0.0); g*=g; g*=g; g*=g; g*=g; c+=uSolC*da.r*(g*0.06+g*g*g*0.55)*(1.0-nu.r)*(0.6+0.8*mi);
    vec3 rosa=uSolC*vec3(1.0,0.42,0.36)*exp(-(nl-0.05)*(nl-0.05)*70.0); c+=alb*rosa*0.30; float noche=1.0-dia; noche=max(noche,uPausa); float la=0.60+0.40*sin(uTiempo*0.4488+da.a*14.0); vec3 lz=mix(uBosA,uBosB,smoothstep(0.42,0.60,da.a)); c+=lz*da.g*(0.30+0.90*mi*mi)*noche*la*1.15*(1.0-0.75*nu.r);
    vec3 cn=mix(uAire*0.34,vec3(1.0,0.95,0.97),nu.g)*uSolC*(max(nl,0.0)*0.92+0.05*dia)+rosa*0.32+lz*da.g*noche*0.05; c=mix(c,cn,nu.r*0.94);
    float es=1.0-mu; es*=es*(0.4+0.6*es); c=mix(c,uAire*uSolC*(0.02+0.80*dia*(0.35+0.65*max(nl,0.0))),clamp(es*0.95+0.045,0.0,0.95)); col=mix(col,c,den); }
  gl_FragColor=vec4(min(col,vec3(24.0)),max(den,0.0)); }`;

export function crearLunaCerca(S, { altura = 1.6, sol = new THREE.Vector3(0, 1, 0), luzSol = '#ffe9c8', fuerza = 1.5, aire = '#c9a8ff', detalle = 2048, semilla = 'verdalia', colores = ['#a63086', '#308b65', '#279599', '#e2a9c4', '#763f9e'], mar = ['#efbdd3', '#c77a9f', '#74365f'], bosques = ['#c459ff', '#59ffb3'] } = {}) {
  const r = azarDe(semilla), cap = Math.sqrt(1 - 1 / (altura * altura)) * 1.02, ancho = 2 * cap, uCero = { value: 0 }, L = new THREE.Vector3().copy(sol).normalize(), jar = [], ruido = { value: ruidoComun() };
  // el primero, casi debajo de los pies; los demás, sin tocarse
  const sitios = [[0.10, -0.06, 0.105, 0]]; for (let i = 0; i < 400 && sitios.length < 10; i++) { const a = r() * 6.283, q = 0.16 + 0.52 * Math.sqrt(r()), z = 0.035 + 0.06 * r() ** 1.5, x = Math.cos(a) * q, y = Math.sin(a) * q; if (sitios.every((s) => Math.hypot(s[0] - x, s[1] - y) > s[2] + z + 0.03)) sitios.push([x, y, z, sitios.length % 3]); } for (let i = 0; i < 10; i++) jar.push(new THREE.Vector4(...(sitios[i] || [9, 9, 0.01, 0])));
  const cic = Array.from({ length: 6 }, (_, i) => { const a = i * 2.4 + 0.8, q = 0.22 + 0.10 * i; return new THREE.Vector4(Math.cos(a) * q, Math.sin(a) * q, 0.13 + 0.09 * r(), (i % 2 ? -1 : 1) * (3.5 + 2 * r())); });
  const uP = { uRuido: ruido, uL: { value: L }, uJar: { value: jar }, uCero, uAncho: { value: ancho }, uCol: { value: [...colores, ...mar, '#ffffff'].map(C) } }, movil = detalle < 1500, suelo = pintura({ frag: SUELO, uniforms: uP, ancho: detalle }), datos = pintura({ frag: SUELO, uniforms: uP, ancho: detalle / 2, defines: { DATOS: 1 } }), nubes = pintura({ frag: NUBES, uniforms: { uRuido: ruido, uL: { value: L }, uCic: { value: cic }, uCero, uAncho: { value: ancho } }, ancho: movil ? 1024 : 2048 });
  const base = C(luzSol).multiplyScalar(fuerza), u = { uSuelo: { value: suelo.textura }, uDatos: { value: datos.textura }, uNubes: { value: nubes.textura }, uRuido: ruido, uSolL: { value: L }, uSolC: { value: base.clone() }, uAire: { value: C(aire) }, uBosA: { value: C(bosques[0]) }, uBosB: { value: C(bosques[1]) }, uA: { value: altura }, uTiempo: S.uniformes?.uTiempo || { value: 0 }, uPausa: { value: 0 }, uEsc: { value: 1 / ancho } };
  // un casquete que solo cubre lo que ocupa la luna y su aire
  const n = 64, m = 7, fin = Math.asin(1 / altura) + 5 * G, pos = [], idx = []; for (let j = 0; j <= m; j++) { const a = fin * Math.sin(j / m * Math.PI / 2); for (let i = 0; i < n; i++) { const f = i / n * Math.PI * 2; pos.push(Math.sin(a) * Math.cos(f), -Math.cos(a), Math.sin(a) * Math.sin(f)); } } for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: V_CIELO, fragmentShader: F_LUNA, uniforms: u, side: THREE.DoubleSide, ...FONDO })); o.frustumCulled = false; o.renderOrder = -97; o.name = 'luna'; o.onBeforeRender = (rr) => { suelo.pinta(rr); datos.pinta(rr); nubes.pinta(rr); };
  return { objeto: o, uniformes: u, pausa(k) { u.uPausa.value = k; u.uSolC.value.copy(base).multiplyScalar(1 - 0.985 * k); } };
}

/* ------------------------------------------------------------------ el gigante a rayas */
const BANDAS = /* glsl */`
precision highp float; varying vec2 vUv; uniform sampler2D uRuido; uniform vec4 uOjo[16]; uniform vec2 uOjo2[16]; uniform int uCero; uniform vec3 uCol[6];
vec4 R(vec2 p){ return texture2D(uRuido,p); }
void main(){
  vec2 p=vUv; float nucleo=0.0,collar=0.0;
  for(int i=uCero;i<16;i++){ vec4 v=uOjo[i]; vec2 e=uOjo2[i]; float dx=fract(p.x-v.x+0.5)-0.5; vec2 q=vec2(dx*2.0/e.x,p.y-v.y)/v.z; float l=dot(q,q),a=v.w*exp(-l*1.15),c=cos(a),s=sin(a); vec2 g=vec2(q.x*c-q.y*s,q.x*s+q.y*c); p=vec2(p.x-dx+g.x*v.z*e.x*0.5,v.y+g.y*v.z); if(e.y>0.0){ nucleo=max(nucleo,e.y*exp(-l*2.6)); collar=max(collar,e.y*exp(-(sqrt(l)-0.95)*(sqrt(l)-0.95)*22.0)); } }
  float y=p.y; y+=(R(vec2(p.x*3.0,p.y*2.0)).r-0.5)*0.026+(R(vec2(p.x*9.0+0.3,p.y*7.0)).r-0.5)*0.011+(R(vec2(p.x*22.0+0.1,p.y*19.0)).r-0.5)*0.0045;
  float a=R(vec2(0.37,y*1.35)).r,b=R(vec2(0.71,y*3.7)).r,c=R(vec2(0.13,y*9.1)).r; float s=a*0.55+b*0.30+c*0.15; float x=p.x+y*3.0*(b-0.5); float hi=R(vec2(x*5.0,y*31.0)).r,h2=R(vec2(x*13.0+0.4,y*83.0)).r,h3=R(vec2(x*31.0,y*140.0)).a; s+=(hi-0.5)*0.26+(h2-0.5)*0.13+(h3-0.5)*0.05; float polo=smoothstep(0.30,0.47,abs(vUv.y-0.5));
  vec3 k=mix(uCol[0],uCol[1],smoothstep(0.24,0.46,s)); k=mix(k,uCol[2],smoothstep(0.42,0.60,s)); k=mix(k,uCol[3],smoothstep(0.58,0.80,s)); k=mix(k,uCol[1]*0.62,polo*0.75); k=mix(k,uCol[3],clamp(collar,0.0,1.0)*0.55); k=mix(k,mix(uCol[4],uCol[5],smoothstep(0.35,0.7,hi)),clamp(nucleo*1.25,0.0,0.92)); k*=0.90+0.22*hi; gl_FragColor=vec4(sqrt(clamp(k,0.0,1.0)),1.0); }`;
const V_DISCO = /* glsl */`uniform vec3 uDir,uDer,uArr; uniform float uTam; varying vec2 vQ; void main(){ vQ=position.xy; vec3 d=uDir+(uDer*position.x+uArr*position.y)*uTam; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*d,1.0); gl_Position=vec4(p.xy,p.w*0.9999978,p.w); }`;
const F_GIGANTE = /* glsl */`
varying vec2 vQ; uniform sampler2D uMapa,uRuido; uniform vec3 uL,uLuz,uAire; uniform vec2 uEje; uniform float uGiro,uTiempo,uEsc,uContra;
void main(){ vec2 q=vQ*uEsc; float r=length(q),w=fwidth(r)+1e-5,den=smoothstep(1.0+w,1.0-w,r),fu=max(r-1.0,0.0); vec2 nb=q/max(r,1e-4); float lu=smoothstep(-0.30,0.85,dot(nb,uL.xy)); vec3 col=uAire*uLuz*((exp(-fu/0.010)*0.50+exp(-fu/0.045)*0.10)*lu*(1.0-uContra)+uContra*(exp(-fu/0.016)*2.6+exp(-fu/0.07)*0.40)*(0.35+0.65*smoothstep(-1.2,1.0,dot(nb,uL.xy)*3.0))); float al=0.0;
  if(den>0.0){ float z=sqrt(max(1.0-min(r*r,1.0),0.0)); vec2 k=vec2(q.x*uEje.x+q.y*uEje.y,-q.x*uEje.y+q.y*uEje.x); float la=asin(clamp(k.y,-1.0,1.0)),lo=atan(k.x,z+1e-4); vec2 uv=vec2(lo*0.1591549+uGiro+uTiempo*0.000045,la*0.3183099+0.5); vec3 m=texture2D(uMapa,uv).rgb; m*=m; m*=0.88+0.24*texture2D(uRuido,uv*vec2(17.0,61.0)).r; float nl=dot(vec3(q,z),uL),l=smoothstep(-0.10,0.30,nl)*(0.22+0.78*max(nl,0.0)); vec3 c=m*uLuz*l*(0.42+0.58*z)+m*vec3(0.010,0.012,0.022)*(1.0-uContra*0.5); float bo=1.0-z; bo*=bo*bo; c+=uAire*uLuz*bo*(0.55*smoothstep(-0.25,0.55,nl)+uContra*1.1); col=mix(col,c,den); al=den; }
  if(den<=0.0&&dot(col,vec3(1.0))<0.002) discard; gl_FragColor=vec4(min(col,vec3(24.0)),al); }`;

export function crearGigante(S, { dir = [1, 0.2, 0], grados = 25.6, inclina = 0.22, sol = new THREE.Vector3(0, 1, 0), luz = '#ffe9c8', fuerza = 1.7, aire = '#bff5dc', colores = ['#0f3a30', '#2f8a6c', '#7bbf9a', '#cfeedd', '#f3e6bd', '#ffffff'], semilla = 'verdanza', giro = 0.32, detalle = 2048 } = {}) {
  const r = azarDe(semilla), D = new THREE.Vector3(...dir).normalize(), der = new THREE.Vector3().crossVectors(D, new THREE.Vector3(0, 1, 0)).normalize(), arr = new THREE.Vector3().crossVectors(der, D).normalize(), esc = 1.30, ojos = [], ojos2 = [];
  // la mayor, Abuela, de cara a quien mira; el resto, repartidas por las bandas
  ojos.push(new THREE.Vector4(giro + 0.045, 0.405, 0.062, 2.6)); ojos2.push(new THREE.Vector2(1.75, 1)); for (let i = 1; i < 16; i++) { const g = i < 6; ojos.push(new THREE.Vector4(r(), 0.18 + 0.64 * ((i * 0.618) % 1), g ? 0.022 + 0.018 * r() : 0.012 + 0.02 * r(), (r() < 0.5 ? -1 : 1) * (1.6 + 1.6 * r()))); ojos2.push(new THREE.Vector2(1.3 + 0.7 * r(), g ? 0.35 + 0.4 * r() : 0)); }
  const ruido = { value: ruidoComun() }, mapa = pintura({ frag: BANDAS, uniforms: { uRuido: ruido, uOjo: { value: ojos }, uOjo2: { value: ojos2 }, uCero: { value: 0 }, uCol: { value: colores.map(C) } }, ancho: detalle, alto: detalle / 2, repite: true }), L = new THREE.Vector3(), base = C(luz).multiplyScalar(fuerza);
  const u = { uDir: { value: D }, uDer: { value: der }, uArr: { value: arr }, uTam: { value: Math.tan(grados * G / 2) * esc }, uEsc: { value: esc }, uMapa: { value: mapa.textura }, uRuido: ruido, uL: { value: L }, uLuz: { value: base.clone() }, uAire: { value: C(aire) }, uEje: { value: new THREE.Vector2(Math.cos(inclina), Math.sin(inclina)) }, uGiro: { value: giro }, uTiempo: S.uniformes?.uTiempo || { value: 0 }, uContra: { value: 0 } };
  const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: V_DISCO, fragmentShader: F_GIGANTE, uniforms: u, side: THREE.DoubleSide, ...FONDO })); o.frustumCulled = false; o.renderOrder = -96; o.name = 'gigante'; o.onBeforeRender = (rr) => mapa.pinta(rr);
  const alumbra = (s) => { L.set(s.dot(der), s.dot(arr), -s.dot(D)).normalize(); const a = Math.acos(Math.max(-1, Math.min(1, s.dot(D)))) / (grados * G / 2); u.uContra.value = Math.max(0, Math.min(1, (1.25 - a) / 0.6)); }; alumbra(sol.clone().normalize());
  return { objeto: o, uniformes: u, dir: D, /** Desde dónde le da el sol. Si queda detrás, se le enciende el borde. */ alumbra };
}

/* ------------------------------------------------------------------ el anillo, visto desde dentro */
const V_ANILLO = /* glsl */`attribute vec2 aQ; varying vec2 vQ; varying vec3 vD; void main(){ vQ=aQ; vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0); gl_Position=vec4(p.xy,p.w*0.9999974,p.w); }`;
const F_ANILLO = /* glsl */`
varying vec2 vQ; varying vec3 vD; uniform vec3 uSolL,uSolC,uAire; uniform float uPausa,uTiempo,uA; uniform sampler2D uRuido;
void main(){ float x=vQ.x,th=vQ.y; float an=fwidth(th)*90.0+1e-4; float ax=abs(x),bo=smoothstep(0.62,0.80,ax)*smoothstep(1.0,0.90,ax),eje=smoothstep(0.16,0.06,ax),co=(1.0-smoothstep(0.10,0.24,abs(fract(th*90.0)-0.5)))*clamp(1.2-an,0.0,1.0); vec3 n=vec3(0.0,cos(th),sin(th)); float nl=max(dot(n,uSolL),0.0)*0.8+0.2*max(uSolL.x*sign(x),0.0); float met=max(max(bo,eje*0.8),co*0.7); vec2 cel=floor(vec2(x*3.0+3.0,th*420.0)); float az=fract(sin(dot(cel,vec2(12.99,78.23)))*43758.5); float ven=step(0.45,az)*(0.35+0.65*smoothstep(0.6,0.0,abs(fract(th*420.0)-0.5)*2.0-0.2)); vec3 lz=az>0.92?vec3(0.45,0.84,1.0):vec3(1.0,0.78,0.48);
  vec3 c=vec3(0.80,0.76,0.86)*uSolC*nl*met+vec3(0.16,0.20,0.24)*uSolC*nl*(1.0-met)+lz*ven*(0.10+0.75*uPausa+0.35*smoothstep(0.15,0.0,nl))*(1.0-bo); float a=(met*0.95+(1.0-met)*0.55)*smoothstep(1.0,0.93,ax); float bajo=clamp((th-1.35)/0.42,0.0,1.0); c=mix(c,uAire*uSolC*0.5*(1.0-uPausa),bajo*bajo*0.65); gl_FragColor=vec4(c*a,a); }`;

/** Dos brazos de anillo que salen a −Z y a +Z y bajan hasta perderse detrás de la luna. */
export function crearAnilloLejos(S, { altura = 1.6, grueso = 0.42, luna, x = 0 } = {}) {
  const pos = [], q = [], idx = [], fin = 2 * Math.acos(1 / altura) - 0.01; for (const s of [-1, 1]) { const n = 90, o = pos.length / 3; for (let i = 0; i <= n; i++) { const th = 0.004 + (fin - 0.004) * (i / n) ** 1.7, y = altura * (Math.cos(th) - 1), z = s * altura * Math.sin(th), d = Math.hypot(y, z), w = d * Math.tan(grueso * G) * (1 + 0.8 * Math.exp(-th * 14)); for (const l of [-1, 1]) { const v = new THREE.Vector3(l * w + x * d, y, z).normalize(); pos.push(v.x, v.y, v.z); q.push(l, th * (s < 0 ? 1 : 1)); } } for (let i = 0; i < n; i++) { const a = o + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(q, 2)); g.setIndex(idx); const u = { uSolL: luna.uniformes.uSolL, uSolC: luna.uniformes.uSolC, uAire: luna.uniformes.uAire, uPausa: luna.uniformes.uPausa, uTiempo: luna.uniformes.uTiempo, uA: { value: altura }, uRuido: luna.uniformes.uRuido };
  const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: V_ANILLO, fragmentShader: F_ANILLO, uniforms: u, side: THREE.DoubleSide, ...FONDO })); o.frustumCulled = false; o.renderOrder = -95; o.name = 'anillo'; return { objeto: o, uniformes: u };
}

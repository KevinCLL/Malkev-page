// Cielo con opciones para cualquier sitio: degradado de dos horas, uno o dos soles, cúmulos y velos, estrellas, nebulosa,
// lunas y planetas con anillos, auroras y, si el sitio tiene agua, lo que se ve desde debajo.
// Tres programas: la bóveda, las estrellas y los astros. Todo sale en lineal y sin techo (HDR).
//
//   const cielo = await crearCielo(S, { … });  S.propio(cielo.objeto, { cubre: true });
//   cielo.noche(1, 20)      pasa a la noche en 20 segundos
//   cielo.actualizar(dt)    una vez por fotograma
//   ventana: [x, y, z]      una estrella que no titila
import * as THREE from 'three';
import { azarDe, ruidoComun, panoramaNubes, alSalir } from './comun/texturas.js';

const C = (h) => (h?.isColor ? h : Array.isArray(h) ? new THREE.Color(...h) : new THREE.Color(h));

/** Degradado del cielo sin nubes. Lo comparten el mar y los cristales para sus reflejos. */
export const GLSL_CIELO = /* glsl */`
uniform vec3 uCenit,uMedio,uHorSol,uHorFuera,uBajo,uS1Dir,uS1Col,uS2Dir,uS2Col; uniform vec3 uForma;
vec3 cieloBase(vec3 d){
  float e=max(d.y,0.0); vec2 q=normalize(d.xz+vec2(1e-4)); float az=dot(q,normalize(uS1Dir.xz+vec2(1e-4)))*0.5+0.5; az*=az;
  vec3 h=mix(uHorFuera,uHorSol,az); vec3 c=mix(uCenit,uMedio,exp(-e*uForma.x)); c=mix(c,h,exp(-e*uForma.y));
  float g=max(dot(d,uS1Dir),0.0),g2=max(dot(d,uS2Dir),0.0); float p2=g*g,p8=p2*p2*p2*p2,q2=g2*g2,q8=q2*q2*q2*q2;
  c+=uS1Col*(0.05*p8+0.20*pow(p8,6.0)+0.75*pow(p8,60.0))+uS2Col*(0.05*q8+0.20*pow(q8,6.0)+0.75*pow(q8,60.0));
  return mix(c,uBajo,smoothstep(0.0,-0.22,d.y));
}
`;

const VERT = /* glsl */`varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0); gl_Position=vec4(p.xy,p.w*0.9999995,p.w); }`;

const FRAG = /* glsl */`
varying vec3 vD; uniform sampler2D uNubes,uRuido; uniform float uTiempo,uVelos,uNubesF,uNebF,uAuroraF; uniform vec3 uAguaLuz,uNubeLuz,uNubeSombra,uNebA,uNebB,uAur1,uAur2,uAur3,uAguaClaro,uAguaHondo,uCam; uniform float uAguaY; uniform vec3 uNebEje;
${GLSL_CIELO}
void main(){
  vec3 d=normalize(vD); 
#ifdef AGUA
  if(uCam.y<uAguaY){ // desde debajo del agua: claridad arriba, noche abajo y haces que bajan del sol
    float s=d.y*0.5+0.5; vec3 c=mix(uAguaHondo,uAguaClaro,s*s*s*0.9+0.04)*uAguaLuz; vec2 r=d.xz/(abs(d.y)+0.35); float h=texture2D(uRuido,vec2(atan(r.x,r.y)*0.9549,uTiempo*0.006)).r*texture2D(uRuido,vec2(atan(r.x,r.y)*1.591,0.37-uTiempo*0.004)).r; c+=uAguaClaro*h*h*0.42*smoothstep(-0.42,-0.12,d.y)*smoothstep(0.0,-0.09,d.y); /* se apagan al llegar al ras del agua: allí empieza la panza del mar, que no los lleva */ gl_FragColor=vec4(c,1.0); return; }
#endif
  vec3 c=cieloBase(d); float arriba=smoothstep(-0.01,0.05,d.y);
#ifdef NEBULOSA
  { vec3 a=normalize(uNebEje); float banda=dot(d,a); vec3 u=normalize(cross(a,vec3(0.31,0.9,0.3))),v=cross(a,u); vec2 q=vec2(atan(dot(d,u),dot(d,v))*0.6366,banda*1.1); vec4 n=texture2D(uRuido,q*0.5),m=texture2D(uRuido,q*1.5+n.rg*0.22); float f=exp(-banda*banda*7.0)*(0.25+0.75*n.r),k=smoothstep(0.35,0.95,m.r*0.55+n.g*0.55); vec3 neb=mix(uNebA,uNebB,smoothstep(0.3,0.7,n.g))*f*(0.25+1.5*k*k); neb*=1.0-0.75*smoothstep(0.45,0.8,m.g)*exp(-banda*banda*30.0); c+=neb*uNebF*smoothstep(-0.05,0.35,d.y+0.05*float(ENTERO)); }
#endif
#ifdef AURORA
  { float az=atan(d.x,d.z),s=0.0; vec3 au=vec3(0.0); float w=texture2D(uRuido,vec2(az*0.3183,uTiempo*0.004)).r; float ond=az*2.0+w*3.0; float y0=0.10+0.16*w+0.05*sin(ond*1.7+uTiempo*0.05); float h=(d.y-y0)/0.55; float ra=texture2D(uRuido,vec2(az*2.546+w*0.6,uTiempo*0.010)).a*0.6+texture2D(uRuido,vec2(az*7.0,0.4-uTiempo*0.013)).a*0.4; float cu=smoothstep(0.0,0.035,h)*exp(-max(h,0.0)*3.6)*(0.25+1.4*ra*ra)*smoothstep(0.35,0.62,texture2D(uRuido,vec2(az*0.6366+0.2,0.13+uTiempo*0.002)).r+0.12); au=mix(uAur1,mix(uAur2,uAur3,smoothstep(0.25,0.8,h)),smoothstep(0.02,0.35,h))*cu; c+=au*uAuroraF; }
#endif
#ifdef SOLES
  { float k=dot(d,uS1Dir),r=uSolR.x; c+=uS1Col*24.0*smoothstep(cos(r*1.12),cos(r*0.94),k)*arriba; k=dot(d,uS2Dir); r=uSolR.y; c+=uS2Col*24.0*smoothstep(cos(r*1.12),cos(r*0.94),k)*arriba; }
#endif
#ifdef VELOS
  { vec2 q=d.xz/(max(d.y,0.0)+0.16); vec4 n=texture2D(uRuido,q*vec2(0.055,0.16)+uTiempo*vec2(0.0006,0.0)),m=texture2D(uRuido,q.yx*vec2(0.30,0.11)+n.rg*0.10); float v=smoothstep(0.42,1.05,n.r*0.72+m.r*0.42)*smoothstep(0.02,0.30,d.y)*uVelos; float g=max(dot(d,uS1Dir),0.0); vec3 l=mix(uNubeSombra,uNubeLuz,0.35+0.65*g*g)*(0.75+0.35*m.a); c=mix(c,l,v*0.75); }
#endif
#ifdef NUBES
  { float el=asin(clamp(d.y,-1.0,1.0))*57.29578; float ga=atan(d.x,-d.z)*0.3183099,gb=fract(ga*0.5)*2.0; vec2 uv=vec2((fwidth(ga)<=fwidth(gb)*1.001?ga:gb)+uTiempo*0.00006,(el+3.0)/45.0); // de las dos vueltas, la que no se corta en este píxel: si no, detrás sale una raya
    if(uv.y>0.0&&uv.y<1.0){ // el grano se lee en diagonal y a dos tamaños que no casan, para que no salga en cuadrícula; al dar la vuelta al cielo salta un número entero de baldosas y no hay costura
      vec2 t=vec2(uv.x*26.0+uv.y*4.1,uv.y*6.6-uv.x*15.5); vec4 f0=texture2D(uRuido,vec2(uv.x*13.0+uv.y*2.1,uv.y*3.3-uv.x*8.0)+0.17); t+=(f0.rg-0.5)*0.42; vec4 f=texture2D(uRuido,t),f2=texture2D(uRuido,vec2(uv.x*71.0-uv.y*13.0,uv.y*19.0+uv.x*43.0)+(f.gr-0.5)*0.30); f.r=0.5+(f.r-0.5)*0.55+(f0.r-0.5)*0.75; vec2 w=(vec2(f.r,f2.r)-0.5)*vec2(0.0042,0.013); vec4 n=texture2D(uNubes,uv+w); float a=smoothstep(0.20,0.62,n.a+(f2.r-0.5)*0.30+(f2.a-0.5)*0.10);
      vec3 N; N.xy=(n.rg*2.0-1.0)*0.9+(vec2(f.r,f2.r)-0.5)*0.55; N.z=sqrt(max(1.0-dot(N.xy,N.xy),0.05)); vec3 ri=normalize(vec3(-d.z,0.0,d.x)),up=cross(ri,d); vec3 nw=normalize(ri*N.x+up*N.y-d*N.z);
      float sol=dot(nw,uS1Dir),g=max(dot(d,uS1Dir),0.0),luz=smoothstep(-0.55,0.9,sol+0.25*(n.b-0.5)); vec3 k=mix(uNubeSombra*(0.62+0.5*n.b),uNubeLuz,luz*(0.45+0.55*n.b)); k+=uS1Col*pow(g,14.0)*(1.0-smoothstep(0.35,0.95,n.a))*0.9; k*=0.89+0.22*(f0.r*0.72+f.g*0.28); float lejos=exp(-max(d.y,0.0)*9.0)*0.62; k=mix(k,c,lejos); c=mix(c,k,a*uNubesF*smoothstep(-0.012,0.02,d.y)); } }
#endif
  gl_FragColor=vec4(max(c,vec3(0.0)),1.0);
}`;

const V_ESTRELLA = /* glsl */`
attribute vec3 aTinte; attribute vec2 aDato; varying vec3 vC; uniform float uTiempo,uEstF,uPx,uNubesF; uniform sampler2D uNubes; uniform vec3 uCam; uniform float uAguaY;
void main(){ vec3 d=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*d,1.0); gl_Position=vec4(p.xy,p.w*0.9999990,p.w); float el=asin(clamp(d.y,-1.0,1.0))*57.29578,ta=0.0;
#ifdef NUBES
  { vec2 uv=vec2(atan(d.x,-d.z)*0.3183099+uTiempo*0.00006,(el+3.0)/45.0); if(uv.y>0.0&&uv.y<1.0) ta=smoothstep(0.15,0.5,texture2D(uNubes,uv).a)*uNubesF; }
#endif
  float br=0.72+0.28*sin(uTiempo*(1.2+aDato.y*3.1)+aDato.y*40.0)*exp(-max(d.y,0.0)*2.2); float f=uEstF*br*(1.0-ta)*(float(ENTERO)>0.5?1.0:smoothstep(-0.005,0.16,d.y)); if(aDato.y<0.0) f=1.0-ta;
#ifdef AGUA
  if(uCam.y<uAguaY) f=0.0;
#endif
  vC=aTinte*f; gl_PointSize=max(aDato.x*uPx,1.0); if(f<0.004) gl_Position=vec4(2.0,2.0,2.0,1.0); }`;
const F_ESTRELLA = /* glsl */`varying vec3 vC; void main(){ vec2 q=gl_PointCoord*2.0-1.0; float r=dot(q,q); float a=max(1.0-r,0.0); gl_FragColor=vec4(min(vC*(a*a*a*1.6+exp(-r*9.0)*2.0),vec3(48.0)),1.0); }`;

const V_ASTRO = /* glsl */`uniform vec3 uDir,uDer,uArr; uniform float uTam; varying vec2 vQ; varying vec3 vD; void main(){ vQ=position.xy; vD=uDir+(uDer*position.x+uArr*position.y)*uTam; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*vD,1.0); gl_Position=vec4(p.xy,p.w*0.9999985,p.w); }`;
const F_ASTRO = /* glsl */`
varying vec2 vQ; varying vec3 vD; uniform sampler2D uRuido,uNubes; uniform vec3 uC1,uC2,uC3,uAtm,uLuzL,uLuzC,uAni1,uAni2,uSombra; uniform vec4 uTipo; uniform vec4 uAnillo; uniform vec2 uAniDir; uniform float uTiempo,uNubesF,uGiro,uVelo,uEsc; uniform vec3 uCam; uniform float uAguaY;
vec4 tri(vec3 n,float s){ vec3 w=n*n; w*=w; w/=w.x+w.y+w.z; return texture2D(uRuido,n.zy*s+0.13)*w.x+texture2D(uRuido,n.xz*s+0.37)*w.y+texture2D(uRuido,n.xy*s+0.71)*w.z; }
void main(){
  vec2 q=vQ*uEsc; float r2=dot(q,q); vec4 sal=vec4(0.0); 
#ifdef AGUA
  if(uCam.y<uAguaY) discard;
#endif
  if(uAnillo.w>0.0){ // anillos por detrás y por delante: elipse achatada
    vec2 e=vec2(dot(q,uAniDir),dot(q,vec2(-uAniDir.y,uAniDir.x))/uAnillo.z); float a=length(e); if(a>uAnillo.x&&a<uAnillo.y){ float t=(a-uAnillo.x)/(uAnillo.y-uAnillo.x); float n=texture2D(uRuido,vec2(t*0.9,0.3)).a*0.6+texture2D(uRuido,vec2(t*2.7,0.8)).a*0.4; float o=smoothstep(0.0,0.03,t)*smoothstep(1.0,0.94,t)*(0.25+0.75*smoothstep(0.25,0.6,n))*(1.0-0.85*smoothstep(0.02,0.0,abs(t-0.62)-0.02)); bool delante=e.y<0.0; if(r2>1.0||delante){ vec3 h=vec3(e.x,0.0,e.y); float so=1.0; { vec3 L=vec3(dot(uLuzL.xy,uAniDir),0.0,0.0); float al=e.x*uAniDir.x*uLuzL.x; } sal=vec4(mix(uAni1,uAni2,n)*uLuzC*(0.55+0.25*uLuzL.z)*so,o*uAnillo.w); } } }
  if(r2<1.0&&sal.a<0.999){ float z=sqrt(1.0-r2); vec3 n=vec3(q,z); float cg=cos(uGiro+uTiempo*0.0009),sg=sin(uGiro+uTiempo*0.0009); vec3 m=vec3(n.x*cg+n.z*sg,n.y,-n.x*sg+n.z*cg);
    vec4 a=tri(m,0.55),b=tri(m,2.1+uTipo.w); vec3 alb; float rel=0.0;
    if(uTipo.x<0.5){ rel=(b.b-0.5)*1.5+(a.b-0.5)*2.0; alb=mix(uC1,uC2,smoothstep(0.3,0.7,a.r)); alb=mix(alb,uC3,smoothstep(0.50,0.85,b.r*0.5+a.g*0.5)*0.7)*(0.78+0.4*b.a); alb*=1.0+rel*0.6; }
    else if(uTipo.x<1.5){ float y=m.y*uTipo.y+(a.r-0.5)*0.55+(b.r-0.5)*0.10; float s=texture2D(uRuido,vec2(0.21,y*0.13)).r,t=texture2D(uRuido,vec2(0.63,y*0.31)).a; alb=mix(uC1,uC2,smoothstep(0.3,0.7,s)); alb=mix(alb,uC3,smoothstep(0.45,0.8,t)*0.6)*(0.9+0.2*b.r); }
    else { float t=a.r*0.65+b.r*0.35; float tierra=smoothstep(0.50,0.56,t); alb=mix(uC1,mix(uC2,uC3,smoothstep(0.35,0.75,b.g)),tierra); float nb=smoothstep(0.52,0.78,tri(m.yzx,0.9).r*0.6+tri(m+vec3(0.1,0.2,0.3),3.1).r*0.4); alb=mix(alb,vec3(0.92,0.94,1.0),nb*uTipo.z); }
    float nl=dot(n,uLuzL),l=smoothstep(-0.06,0.35,nl+rel*0.12*(1.0-abs(nl)))*max(nl*0.8+0.2,0.0); vec3 c=alb*uLuzC*l+alb*uSombra; float bo=pow(1.0-z,2.6); c=mix(c,uAtm*uLuzC*(0.10+0.9*smoothstep(-0.25,0.5,nl)),bo*0.8*step(0.001,dot(uAtm,vec3(1.0)))); float bor=smoothstep(1.0,1.0-fwidth(r2)*1.8,r2); vec4 pl=vec4(c,bor); sal=vec4(mix(pl.rgb,sal.rgb,sal.a),max(pl.a,sal.a)); if(uAnillo.w<=0.0) sal=pl; }
  float ta=0.0; vec3 d=normalize(vD);
#ifdef NUBES
  { float el=asin(clamp(d.y,-1.0,1.0))*57.29578; vec2 uv=vec2(atan(d.x,-d.z)*0.3183099+uTiempo*0.00006,(el+3.0)/45.0); if(uv.y>0.0&&uv.y<1.0) ta=smoothstep(0.20,0.62,texture2D(uNubes,uv).a)*uNubesF; }
#endif
  sal.a*=mix(smoothstep(0.0,0.35,max(sal.r,max(sal.g,sal.b))),1.0,smoothstep(0.85,1.0,uVelo)); // de día hay aire luminoso por delante: la cara de noche se ve del color del cielo, nunca más oscura
  float al=sal.a*(1.0-ta)*uVelo*(float(ENTERO)>0.5?1.0:smoothstep(-0.02,0.03,d.y)); gl_FragColor=vec4(min(sal.rgb,vec3(48.0)),al);
}`;

const HORA = { cenit: '#2b2a6b', medio: '#7a63b8', horSol: '#ffb27a', horFuera: '#b48fd0', bajo: '#3a3d6b' };

export async function crearCielo(S, op = {}) {
  const G = new THREE.Group(); G.name = 'cielo'; const U0 = S.uniformes || {}, rampa = { v: op.noche0 || 0, de: 0, a: 0, t: 1, dura: 1 }, dia = { ...HORA, ...op.dia }, noche = op.nocheColores ? { ...dia, ...op.nocheColores } : { cenit: '#04061a', medio: '#0c1238', horSol: '#1c2350', horFuera: '#161d47', bajo: '#070b20', ...op.nocheC };
  const fd = op.dia?.fuerza ?? 1, fn = op.nocheFuerza ?? 1, soles = (op.soles || []).slice(0, 2), D = {}, u = {
    uTiempo: U0.uTiempo || { value: 0 }, uCam: U0.uCam || { value: new THREE.Vector3() }, uRuido: { value: ruidoComun() }, uNubes: { value: null }, uForma: { value: new THREE.Vector3(op.forma?.[0] ?? 2.6, op.forma?.[1] ?? 9, 0) }, uSolR: { value: new THREE.Vector2(0.0047, 0.0047) }, uAguaY: { value: op.agua?.y ?? -1e6 }, uAguaClaro: { value: C(op.agua?.claro || '#2f7fa8') }, uAguaHondo: { value: C(op.agua?.hondo || '#041126') }, uAguaLuz: { value: C(op.agua?.luz || '#ffffff').clone() },
    uS1Dir: { value: new THREE.Vector3(0, -1, 0) }, uS1Col: { value: new THREE.Color(0, 0, 0) }, uS2Dir: { value: new THREE.Vector3(0, -1, 0) }, uS2Col: { value: new THREE.Color(0, 0, 0) }, uVelos: { value: op.nubes?.velos ?? 0 }, uNubesF: { value: op.nubes?.cantidad ? 1 : 0 }, uNubeLuz: { value: new THREE.Color() }, uNubeSombra: { value: new THREE.Color() }, uNebF: { value: 0 }, uNebA: { value: C(op.nebulosa?.colores?.[0] || '#7a4cff') }, uNebB: { value: C(op.nebulosa?.colores?.[1] || '#ff6ac4') }, uNebEje: { value: new THREE.Vector3(...(op.nebulosa?.eje || [0.5, 0.45, -0.74])) },
    uAuroraF: { value: op.aurora?.fuerza ?? 0 }, uAur1: { value: C(op.aurora?.colores?.[0] || '#59ffa6') }, uAur2: { value: C(op.aurora?.colores?.[1] || '#3fedff') }, uAur3: { value: C(op.aurora?.colores?.[2] || '#c481ff') }, uEstF: { value: 0 }, uPx: { value: 1 },
  };
  for (const k of ['uCenit', 'uMedio', 'uHorSol', 'uHorFuera', 'uBajo']) u[k] = { value: new THREE.Color() };
  soles.forEach((s, i) => { u[`uS${i + 1}Dir`].value.set(...s.dir).normalize(); u.uSolR.value.setComponent(i, (s.grados ?? 0.54) * Math.PI / 360 * (s.agranda ?? 1)); });
  const def = { ENTERO: op.entero ? 1 : 0 }; if (op.agua) def.AGUA = 1; if (op.nebulosa) def.NEBULOSA = 1; if (op.aurora) def.AURORA = 1; if (soles.length) def.SOLES = 1; if (op.nubes?.velos) def.VELOS = 1; if (op.nubes?.cantidad) { def.NUBES = 1; const movil = op.nubes.ligera; u.uNubes.value = await panoramaNubes({ semilla: op.nubes.semilla || op.semilla || 'nubes', cantidad: op.nubes.cantidad, ancho: movil ? 1024 : 2048, alto: movil ? 320 : 640, respiro: S.respiro }); } alSalir(S, u.uNubes.value, u.uRuido.value);
  const frag = FRAG.replace('uniform vec3 uNebEje;', 'uniform vec3 uNebEje; uniform vec2 uSolR;');
  const bov = new THREE.Mesh(new THREE.IcosahedronGeometry(10, 3), new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: frag, uniforms: u, defines: def, side: THREE.BackSide, depthWrite: false, depthTest: true })); bov.frustumCulled = false; bov.renderOrder = -100; G.add(bov);
  let est = null; if (op.estrellas !== false) {
    const o = { cuantas: 2600, fuerza: 1, dia: 0.12, ...(op.estrellas || {}) }, r = azarDe(o.semilla || op.semilla || 'estrellas'), n = o.cuantas, p = new Float32Array(n * 3), c = new Float32Array(n * 3), d = new Float32Array(n * 2), eje = u.uNebEje.value.clone().normalize(), v = new THREE.Vector3(); for (let i = 0; i < n; i++) { do { v.set(r() * 2 - 1, r() * 2 - 1, r() * 2 - 1); } while (v.lengthSq() > 1 || v.lengthSq() < 0.01 || (v.normalize(), !op.entero && v.y < -0.02) || (op.nebulosa && r() > 0.35 + 0.65 * Math.exp(-((v.dot(eje)) ** 2) * 9))); v.toArray(p, i * 3); const m = r() ** 7, t = r(), k = new THREE.Color().setHSL(t < 0.6 ? 0.62 : t < 0.85 ? 0.09 : 0.78, 0.25 + 0.5 * r(), 0.8), f = 0.16 + 5.5 * m; c.set([k.r * f, k.g * f, k.b * f], i * 3); d.set([1.7 + 2.6 * Math.sqrt(m), r()], i * 2); }
    for (const a of op.planetas || []) { v.set(...a.dir).normalize(); const k = Math.cos((a.grados || 1) * Math.PI / 360); for (let i = 0; i < n; i++) if (p[i * 3] * v.x + p[i * 3 + 1] * v.y + p[i * 3 + 2] * v.z > k) c.fill(0, i * 3, i * 3 + 3); } // detrás de un astro no se ven estrellas, tampoco por su cara de noche
    if (op.ventana) { const q = new THREE.Vector3(...op.ventana).normalize(), k = C('#ffd9a0'); q.toArray(p, 0); c.set([k.r * 1.5, k.g * 1.5, k.b * 1.5], 0); d.set([3.0, -1], 0); } // una luz pequeña y cálida que no titila
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aTinte', new THREE.BufferAttribute(c, 3)); g.setAttribute('aDato', new THREE.BufferAttribute(d, 2)); est = new THREE.Points(g, new THREE.ShaderMaterial({ vertexShader: V_ESTRELLA, fragmentShader: F_ESTRELLA, uniforms: u, defines: def, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); est.frustumCulled = false; est.renderOrder = -99; est.op = o; G.add(est); est.onBeforeRender = (rr) => { const q = rr.getRenderTarget(); u.uPx.value = Math.max(0.7, (q ? q.height : rr.domElement.height) / 1080); };
  }
  const astros = (op.planetas || []).map((a, i) => {
    const dir = new THREE.Vector3(...a.dir).normalize(), der = new THREE.Vector3(0, 1, 0).cross(dir).normalize().negate(), arr = new THREE.Vector3().crossVectors(dir, der).negate(); if (arr.y < 0) arr.negate(); if (a.gira) { const q = new THREE.Quaternion().setFromAxisAngle(dir, a.gira); der.applyQuaternion(q); arr.applyQuaternion(q); }
    const an = a.anillos, esc = an ? an.fuera * 1.02 : 1.02, tam = Math.tan((a.grados || 1) * Math.PI / 360) * esc, luz = a.luz ? new THREE.Vector3(...a.luz).normalize() : u.uS1Dir.value.clone(), L = new THREE.Vector3(luz.dot(der), luz.dot(arr), -luz.dot(dir)); if (a.fase !== undefined) L.set(Math.sin(a.fase), 0.18, -Math.cos(a.fase)).normalize(); const tipo = { luna: 0, gas: 1, tierra: 2 }[a.tipo || 'luna'], ang = an?.giro ?? 0.3;
    const un = { ...u, uDir: { value: dir }, uDer: { value: der }, uArr: { value: arr }, uTam: { value: tam }, uEsc: { value: esc }, uC1: { value: C(a.colores[0]) }, uC2: { value: C(a.colores[1] || a.colores[0]) }, uC3: { value: C(a.colores[2] || a.colores[1] || a.colores[0]) }, uAtm: { value: a.atmosfera ? C(a.atmosfera) : new THREE.Color(0, 0, 0) }, uLuzL: { value: L }, uLuzC: { value: C(a.luzColor || '#ffffff').clone().multiplyScalar(a.fuerza ?? 1.5) }, uSombra: { value: C(a.sombra || '#0a0c1c') }, uTipo: { value: new THREE.Vector4(tipo, a.bandas ?? 7, a.nubes ?? 0.8, a.fino ?? 0) }, uAnillo: { value: new THREE.Vector4(an?.dentro ?? 1.3, an?.fuera ?? 2, an?.achata ?? 0.3, an ? an.opacidad ?? 0.9 : 0) }, uAniDir: { value: new THREE.Vector2(Math.cos(ang), Math.sin(ang)) }, uAni1: { value: C(an?.colores?.[0] || '#cdb8e8') }, uAni2: { value: C(an?.colores?.[1] || '#7b6aa8') }, uGiro: { value: a.meridiano ?? i * 1.7 }, uVelo: { value: a.velo ?? 1 } };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: V_ASTRO, fragmentShader: F_ASTRO, uniforms: un, defines: def, transparent: true, depthWrite: false, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = -98 + i * 0.01; m.op = a; m.un = un; G.add(m); return m;
  });
  const a = new THREE.Color(), b = new THREE.Color();
  const aplicar = () => {
    const k = rampa.v, mz = (x, y, f0 = fd, f1 = fn) => a.copy(C(x)).multiplyScalar(f0).lerp(b.copy(C(y)).multiplyScalar(f1), k); u.uCenit.value.copy(mz(dia.cenit, noche.cenit)); u.uMedio.value.copy(mz(dia.medio, noche.medio)); u.uHorSol.value.copy(mz(dia.horSol, noche.horSol)); u.uHorFuera.value.copy(mz(dia.horFuera, noche.horFuera)); u.uBajo.value.copy(mz(dia.bajo, noche.bajo));
    soles.forEach((s, i) => u[`uS${i + 1}Col`].value.copy(C(s.color)).multiplyScalar((s.fuerza ?? 1) * (1 - k * (s.sePone === false ? 0 : 1)))); const nb = op.nubes || {}; u.uNubeLuz.value.copy(mz(nb.luz || '#ffd9c2', nb.luzNoche || '#2a3566')); u.uNubeSombra.value.copy(mz(nb.sombra || '#7a6fae', nb.sombraNoche || '#0a0f2a')); if (op.nebulosa) u.uNebF.value = (op.nebulosa.fuerza ?? 0.4) * ((op.nebulosa.dia ?? 0) * (1 - k) + k); if (est) u.uEstF.value = est.op.fuerza * (est.op.dia * (1 - k) + k); for (const m of astros) m.un.uVelo.value = (m.op.velo ?? 1) * (1 - k) + (m.op.veloNoche ?? 1) * k;
  }; aplicar();
  return {
    objeto: G, uniformes: u, astros, boveda: bov,
    /** Pasa a la noche (1) o vuelve a la hora de llegada (0) en unos segundos. */
    noche(k, seg = 0) { if (seg <= 0) { rampa.v = k; rampa.t = 1; aplicar(); } else Object.assign(rampa, { de: rampa.v, a: k, t: 0, dura: seg }); }, get hora() { return rampa.v; },
    actualizar(dt) { if (rampa.t < 1) { rampa.t = Math.min(1, rampa.t + dt / rampa.dura); const s = rampa.t * rampa.t * (3 - 2 * rampa.t); rampa.v = rampa.de + (rampa.a - rampa.de) * s; aplicar(); } },
  };
}

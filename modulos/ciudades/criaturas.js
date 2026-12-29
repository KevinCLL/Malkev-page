// Los vecinos, vistos de cerca. Cada especie es una malla y un programa; las poses las da quien los usa.
//
//   const c = crearCetaceo(S, { largo: 18, luz: 'cian', semilla: 'a', agua: mar });  S.propio(c.objeto);
//   c.eje[i], c.dorso[i]   nueve puntos del espinazo (0 = morro, 8 = cola) y hacia dónde queda el lomo en cada uno
//   c.nota(1)              una nota: la luz le corre por el lomo
import * as THREE from 'three';
import { Bloque, V, TAU, tope, suave, mezcla } from './comun/formas.js';
import { GLSL_AGUA, NOTAS } from './mar.js';
import { ruidoComun, azarDe } from './comun/texturas.js';

const C = (h) => (h?.isColor ? h : new THREE.Color(h));
/** Interpola una tabla [[x, y], …] con curva suave. */
const tabla = (t) => (x) => { if (x <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const a = t[Math.max(0, i - 2)], b = t[i - 1], c = t[i], d = t[Math.min(t.length - 1, i + 1)], u = (x - b[0]) / (c[0] - b[0]), w = c[0] - b[0], m0 = (c[1] - a[1]) / (c[0] - a[0]) * w, m1 = (d[1] - b[1]) / (d[0] - b[0] || 1) * w; return (2 * u ** 3 - 3 * u ** 2 + 1) * b[1] + (u ** 3 - 2 * u ** 2 + u) * m0 + (3 * u ** 2 - 2 * u ** 3) * c[1] + (u ** 3 - u ** 2) * m1; } return t[t.length - 1][1]; };

/* ------------------------------------------------------------------ cetáceo del Coro */
const ANCHO = tabla([[0, 0], [0.012, 0.024], [0.04, 0.046], [0.09, 0.066], [0.16, 0.083], [0.25, 0.094], [0.36, 0.098], [0.48, 0.089], [0.62, 0.064], [0.76, 0.036], [0.87, 0.0165], [0.93, 0.0125], [0.97, 0.010], [1, 0.004]]);
const LOMO = tabla([[0, 0], [0.012, 0.018], [0.04, 0.036], [0.09, 0.055], [0.13, 0.066], [0.17, 0.069], [0.25, 0.080], [0.36, 0.086], [0.5, 0.079], [0.62, 0.062], [0.70, 0.055], [0.76, 0.042], [0.87, 0.024], [0.93, 0.0165], [0.97, 0.011], [1, 0.004]]);
const PANZA = tabla([[0, 0], [0.012, 0.028], [0.04, 0.052], [0.09, 0.074], [0.16, 0.092], [0.25, 0.100], [0.36, 0.094], [0.5, 0.076], [0.62, 0.055], [0.76, 0.034], [0.87, 0.021], [0.93, 0.0155], [0.97, 0.011], [1, 0.004]]);
let mallaCetaceo = null;
function geoCetaceo() {
  if (mallaCetaceo) return mallaCetaceo; const b = new Bloque(), A = []; // aP: s, ángulo, pieza, extra
  const v = (x, y, s, nx, ny, nz, ang, pieza, ex = 0) => { A.push(s, ang, pieza, ex); return b.v(x, y, 0, nx, ny, nz); }, NS = 52, NA = 28, piel = (s, a) => { const c = Math.cos(a), q = Math.sin(a), w = ANCHO(s), h = q > 0 ? LOMO(s) : PANZA(s), cuadra = 1 - 0.10 * Math.abs(Math.sin(2 * a)) * suave(0.05, 0.3, s); return [c * w * cuadra, q * h * cuadra]; };
  for (let i = 0; i <= NS; i++) { const u = i / NS, s = u < 0.16 ? u * 0.42 : u < 0.5 ? mezcla(0.0672, 0.34, (u - 0.16) / 0.34) : mezcla(0.34, 1, (u - 0.5) / 0.5), ds = 0.004; for (let k = 0; k <= NA; k++) { const a = k / NA * TAU, [x, y] = piel(s, a), [x1, y1] = piel(s, a + 0.02), [x0, y0] = piel(s, a - 0.02), p = piel(Math.min(1, s + ds), a), q = piel(Math.max(0, s - ds), a), tx = x1 - x0, ty = y1 - y0, l = Math.hypot(tx, ty) || 1, pend = (Math.hypot(...p) - Math.hypot(...q)) / (Math.min(1, s + ds) - Math.max(0, s - ds)); let nx = ty / l, ny = -tx / l; const m = Math.hypot(1, pend); if (s < 1e-4) v(0, -0.006, 0, 0, 0, -1, a, 0); else v(x, y - 0.006 * (1 - suave(0, 0.12, s)), s, nx / m, ny / m, -pend / m, a, 0); } }
  for (let i = 0; i < NS; i++) for (let k = 0; k < NA; k++) { const M = NA + 1; b.q(i * M + k, i * M + k + 1, (i + 1) * M + k + 1, (i + 1) * M + k); }
  // aletas de los lados: largas, con nudillos por delante. ex = distancia a la raíz
  for (const l of [-1, 1]) { const o = b.nv, n = 14, m = 10, L = 0.255; for (let i = 0; i <= n; i++) { const t = i / n, cu = 0.040 * Math.sqrt(Math.max(0, 1 - t ** 3.2)) * (0.9 + 0.25 * Math.sin(t * Math.PI)) * (1 + 0.05 * Math.sin(t * 34)) + 0.002, gr = 0.0095 * (1 - t * 0.85), ds = 0.045 * t + 0.10 * t * t; for (let k = 0; k < m; k++) { const a = k / m * TAU, cz = Math.cos(a), cy = Math.sin(a), e = Math.sign(cy) * Math.abs(cy) ** 0.8; A.push(0.235 + ds + cz * cu, a, l > 0 ? 3 : 2, t * L); b.v(l * (ANCHO(0.24) * 0.80 + t * L), -0.052 + e * gr, 0, 0.12 * l, cy, cz * 0.35); } } for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const k1 = (k + 1) % m; l > 0 ? b.q(o + i * m + k, o + (i + 1) * m + k, o + (i + 1) * m + k1, o + i * m + k1) : b.q(o + i * m + k, o + i * m + k1, o + (i + 1) * m + k1, o + (i + 1) * m + k); } }
  // cola: dos palas en media luna con muesca
  for (const l of [-1, 1]) { const o = b.nv, n = 13, m = 10, L = 0.135; for (let i = 0; i <= n; i++) { const t = i / n, de = 0.905 + 0.030 * t + 0.075 * t ** 2.2, at = 0.990 + 0.012 * Math.sin(t * Math.PI) - 0.004 * (1 - t) + 0.020 * t * t, ce = (de + at) / 2, cu = Math.max(0.0015, (at - de) / 2 * (t > 0.97 ? 0.3 : 1)), gr = 0.0085 * (1 - t) ** 0.7 + 0.0014; for (let k = 0; k < m; k++) { const a = k / m * TAU, cz = Math.cos(a), cy = Math.sin(a); A.push(ce + cz * cu, a, 4, t * L * l); b.v(l * t * L, Math.sign(cy) * Math.abs(cy) ** 0.8 * gr, 0, 0.05 * l, cy, cz * 0.3); } } for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const k1 = (k + 1) % m; l > 0 ? b.q(o + i * m + k, o + (i + 1) * m + k, o + (i + 1) * m + k1, o + i * m + k1) : b.q(o + i * m + k, o + i * m + k1, o + (i + 1) * m + k1, o + (i + 1) * m + k); } }
  // aleta del lomo, pequeña y tumbada hacia atrás
  { const o = b.nv, n = 6, m = 8; for (let i = 0; i <= n; i++) { const t = i / n, cu = 0.030 * (1 - t) ** 0.8 + 0.002, gr = 0.006 * (1 - t * 0.8), s = 0.66 + 0.035 * t; for (let k = 0; k < m; k++) { const a = k / m * TAU; A.push(s + Math.cos(a) * cu, a, 5, t); b.v(Math.sin(a) * gr, LOMO(0.66) * 0.86 + 0.034 * t ** 0.8, 0, Math.sin(a), 0.2, Math.cos(a) * 0.4); } } for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const k1 = (k + 1) % m; b.q(o + i * m + k, o + i * m + k1, o + (i + 1) * m + k1, o + (i + 1) * m + k); } }
  // ojos: globo y dos párpados. ex = ángulo del párpado
  for (const l of [-1, 1]) { const s0 = 0.150, a0 = -0.20, [ex, ey] = piel(s0, a0), R = 0.0094, cx = l * (ex - R * 0.42), cy = ey - 0.002, n = 14, m = 9; let o = b.nv; for (let j = 0; j <= m; j++) { const f = j / m * Math.PI * 0.62; for (let k = 0; k < n; k++) { const a = k / n * TAU, dx = Math.cos(f), dy = Math.sin(f) * Math.sin(a), dz = Math.sin(f) * Math.cos(a); A.push(s0 + dz * R, f, 6, a); b.v(cx + l * dx * R, cy + dy * R, 0, l * dx, dy, dz); } } for (let j = 0; j < m; j++) for (let k = 0; k < n; k++) { const k1 = (k + 1) % n; b.q(o + j * n + k, o + j * n + k1, o + (j + 1) * n + k1, o + (j + 1) * n + k); }
    for (const up of [1, -1]) { o = b.nv; const p = 14, q = 4; for (let j = 0; j <= q; j++) for (let k = 0; k <= p; k++) { const a = k / p * Math.PI, f = j / q, rr = R * (1.10 + 0.55 * f), al = 1.18 - 0.62 * f, dz = -Math.cos(a) * rr * 1.12, dy = up * Math.sin(a) * rr * (0.55 + 0.62 * f); A.push(s0 + dz, f, up > 0 ? 7 : 8, a); b.v(cx + l * R * al * (0.35 + 0.65 * Math.sin(a) ** 0.5) - l * R * 0.02, cy + dy, 0, l * 0.8, up * (0.15 + 0.6 * f), -Math.cos(a) * 0.35); } for (let j = 0; j < q; j++) for (let k = 0; k < p; k++) b.q(o + j * (p + 1) + k, o + j * (p + 1) + k + 1, o + (j + 1) * (p + 1) + k + 1, o + (j + 1) * (p + 1) + k); } }
  const g = b.geo(); g.setAttribute('aP', new THREE.Float32BufferAttribute(A, 4));
  // los triángulos salen de tres recetas distintas: se enderezan mirando la malla estirada
  const P = g.attributes.position, N = g.attributes.normal, I = g.index.array, p = [V(), V(), V()], n = V(), q = V(), r = V(); for (let i = 0; i < I.length; i += 3) { n.set(0, 0, 0); for (let j = 0; j < 3; j++) { p[j].set(P.getX(I[i + j]), P.getY(I[i + j]), A[I[i + j] * 4]); n.x += N.getX(I[i + j]); n.y += N.getY(I[i + j]); n.z += N.getZ(I[i + j]); } q.subVectors(p[1], p[0]); r.subVectors(p[2], p[0]); if (q.cross(r).dot(n) < 0) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } }
  return (mallaCetaceo = g);
}

const V_CET = /* glsl */`
attribute vec4 aP; uniform vec3 uEje[9]; uniform vec3 uDor[9]; uniform float uLargo,uAleta,uAleteo,uParpado,uGarganta; varying vec3 vP,vN; varying vec4 vS; varying float vA;
void main(){
  float s=aP.x,pz=aP.z; vec3 q=position,n=normal; float sc=clamp(s,0.0,1.0),f=min(sc*8.0,7.999); int i=int(f); float t=f-float(i); vec3 p0=uEje[max(i-1,0)],p1=uEje[i],p2=uEje[i+1],p3=uEje[min(i+2,8)];
  vec3 c=0.5*((2.0*p1)+(-p0+p2)*t+(2.0*p0-5.0*p1+4.0*p2-p3)*t*t+(-p0+3.0*p1-3.0*p2+p3)*t*t*t),T=normalize(0.5*((-p0+p2)+(4.0*p0-10.0*p1+8.0*p2-2.0*p3)*t+(-3.0*p0+9.0*p1-9.0*p2+3.0*p3)*t*t)); vec3 U=normalize(mix(uDor[i],uDor[i+1],t)); vec3 R=normalize(cross(U,T)); U=cross(T,R);
  if(pz>1.5&&pz<3.5){ float l=pz>2.5?1.0:-1.0,d=aP.w,a=uAleta+uAleteo*(0.55+d*2.6); vec2 o=vec2(l*0.076,-0.052),r=q.xy-o; float ca=cos(a),sa=sin(a)*l; r=vec2(r.x*ca-r.y*sa,r.x*sa+r.y*ca); q.xy=o+r; n.xy=vec2(n.x*ca-n.y*sa,n.x*sa+n.y*ca); }
  else if(pz>3.5&&pz<4.5){ float d=abs(aP.w); q.y+=uAleteo*d*d*1.6; }
  else if(pz>6.5){ float up=pz<7.5?1.0:-1.0; float ci=1.0-aP.y; q.y-=up*uParpado*0.0088*ci*sin(aP.w)*(up>0.0?1.0:0.35); }
  if(pz<0.5&&q.y<0.0){ float g=smoothstep(0.02,0.12,s)*smoothstep(0.42,0.22,s); q.y*=1.0+uGarganta*g*0.30; q.x*=1.0+uGarganta*g*0.10; }
  float fuera=s>1.0?s-1.0:0.0; vec3 w=c+(R*q.x+U*q.y+T*fuera)*uLargo; vP=w; vN=normalize(R*n.x+U*n.y+T*n.z); vS=vec4(s,aP.y,pz,aP.w); vA=q.x; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.0); }`;
const F_CET = (glsl) => /* glsl */`
varying vec3 vP,vN; varying vec4 vS; varying float vA; uniform sampler2D uRuido; uniform vec3 uTono,uLocal,uLocalS,uIris; uniform float uSolK,uLargo,uSemi,uPupila,uVela; uniform vec4 uPulso[4];
${glsl}
${GLSL_AGUA}
float corre(float s){ float k=0.0; for(int i=0;i<4;i++){ float e=uTiempo-uPulso[i].x; if(e<0.0||e>6.0) continue; float x=(s-e*uPulso[i].z)/0.11; k+=uPulso[i].y*exp(-x*x)*exp(-e*0.35)+uPulso[i].y*0.30*exp(-e*0.7)*smoothstep(0.0,0.2,e); } return k; }
void main(){
  float s=vS.x,a=vS.y,pz=vS.z; vec3 N=normalize(vN),Vv=normalize(uCam-vP); if(!gl_FrontFacing) N=-N; float d=distance(uCam,vP); vec3 alb; float rug=0.34; vec3 luzP=vec3(0.0); float mojado=1.0;
  if(pz>5.5&&pz<6.5){ // el ojo: esclerótica oscura, iris y pupila ovalada
    float r=a/1.948,g=vS.w; vec2 q=vec2(cos(g)*0.92,sin(g)*1.12)*r; float l=length(q); float ir=smoothstep(0.62,0.58,l); float pu=smoothstep(0.03,-0.03,length(q*vec2(0.72,1.25))-0.25*uPupila); float ra=0.75+0.35*texture2D(uRuido,vec2(g*0.80,l*0.5)).a; alb=mix(vec3(0.016,0.016,0.026),uIris*(0.35+1.0*smoothstep(0.62,0.22,l))*ra,ir); alb=mix(alb,vec3(0.003),pu); rug=0.04; }
  else {
    vec2 u=vec2(s*7.0,a*0.80); vec4 r1=texture2D(uRuido,u*vec2(0.55,0.32)+uSemi),r2=texture2D(uRuido,u*vec2(2.7,1.5)+uSemi*1.7); float yb=pz<0.5?sin(a):(pz<3.5&&pz>1.5?-0.25+0.75*N.y:0.35); float cl=smoothstep(0.10,-0.42,yb+(r1.r-0.5)*0.55+0.35*smoothstep(0.45,0.95,s)); vec3 lomo=uTono*(0.55+0.75*r1.g*r2.r),pan=vec3(0.36,0.39,0.55)*(0.72+0.45*r2.r); alb=mix(lomo,pan,cl); alb*=0.80+0.35*r2.a;
    // cicatrices finas, como de haber rozado muchas cosas despacio
    alb=mix(alb,vec3(0.30,0.33,0.44),smoothstep(0.93,1.0,texture2D(uRuido,u*vec2(0.9,2.1)+uSemi*3.1).g)*0.35);
    if(pz<0.5){ // garganta con pliegues, sonrisa y arrugas junto al ojo
      float g=smoothstep(0.015,0.05,s)*smoothstep(0.46,0.34,s)*smoothstep(-0.12,-0.36,sin(a)); float pl=cos(a*30.0); N=normalize(N+cross(N,normalize(vec3(0.0001)+cross(N,vec3(0.0,1.0,0.0))))*0.0); alb*=1.0-g*0.62*smoothstep(0.25,0.95,pl); 
      float by=-0.30+0.52*smoothstep(0.0,0.10,s)-0.62*smoothstep(0.075,0.150,s); float ab=min(abs(a),6.2832-abs(a)); float la=cos(a)>0.0?asin(clamp(sin(a),-1.0,1.0)):asin(clamp(sin(a),-1.0,1.0)); float bo=smoothstep(0.045,0.010,abs(la-by*0.62-0.02))*smoothstep(0.150,0.140,s); alb*=1.0-0.80*bo; 
      float oj=length(vec2((s-0.150)*62.0,(la+0.20)*5.4)); alb*=1.0-0.30*smoothstep(0.55,1.0,sin(oj*13.0+r2.r*3.0))*smoothstep(2.3,1.2,oj)*smoothstep(0.55,0.9,oj); alb=mix(alb,pan*1.1,smoothstep(1.9,1.2,oj)*0.18);
      float es=length(vec2((s-0.122)*38.0,(a-1.5708)*3.2)); alb*=1.0-0.85*smoothstep(0.40,0.24,abs(es-0.32)*2.0+0.1); }
    if(pz>6.5) alb=mix(uTono*0.75,pan*0.55,0.35)*(0.75+0.5*r2.r);
    // puntos de luz: una hilera por el lomo y otra, más fina, a cada lado
    if(pz<0.5){ float k=corre(s),li=smoothstep(0.10,0.16,s)*smoothstep(0.94,0.86,s); float n1=s*46.0,f1=fract(n1)-0.5; float w1=6.2832*mix(0.075,0.03,s); float e1=length(vec2(f1*1.0,(a-1.5708)*w1*13.0)); float p1=smoothstep(0.30,0.16,e1),h1=exp(-e1*e1*3.2); float c2=min(abs(a-0.52),abs(a-2.62)),n2=s*62.0+0.5,f2=fract(n2)-0.5,e2=length(vec2(f2,(c2)*w1*15.0+0.45*sin(s*17.0))); float p2=smoothstep(0.22,0.10,e2)*step(0.35,fract(sin(floor(n2)*78.23+uSemi*9.0)*43758.5)); vec3 lz=C_LUZ; float vi=uVela+k; luzP=lz*li*((p1*3.6+h1*0.40)*vi+p2*(0.6*uVela+1.7*k)); alb=mix(alb,vec3(0.5,0.6,0.7),(p1+p2*0.7)*li*0.5); }
  }
  float aire=smoothstep(-0.15,0.10,vP.y-uAguaY),bajo=1.0-aire; vec3 cie=mix(uAmbCielo,uLocal,1.0-uSolK),sue=mix(uAmbSuelo,uLocalS,1.0-uSolK); vec3 L=mix(sue,cie,N.y*0.5+0.5)*1.05; float nl=dot(N,uSolDir); vec3 so=uSolColor*uSolK*uGrupos.y; L+=so*max(nl,0.0)*mix(0.35,1.0,aire); L+=luzViva(vP,N)+linterna(vP,N);
  // redes de luz del agua por encima del lomo
  if(bajo>0.01&&N.y>0.0){ vec2 w=vP.xz*0.16; float c1=texture2D(uRuido,w+uTiempo*vec2(0.017,0.011)).g*texture2D(uRuido,w*1.37-uTiempo*vec2(0.013,0.019)).g; L+=(uAmbCielo*1.2+so*0.45)*smoothstep(0.30,0.62,c1)*N.y*bajo*1.5*exp((vP.y-uAguaY)*0.10); }
  vec3 Rf=reflect(-Vv,N); float nv=max(dot(N,Vv),0.0),F=0.035+0.965*pow(1.0-nv,5.0)*(1.0-rug*0.6); vec3 ref=mix(sue,cie*1.25,smoothstep(-0.35,0.55,Rf.y))*(pz>5.5&&pz<6.5?1.4:1.0); float gl=max(dot(Rf,uSolDir),0.0); gl*=gl; gl*=gl; gl*=gl; gl*=gl; ref+=so*(gl*1.4+gl*gl*gl*gl*5.0)*(1.0-rug); if(pz>5.5&&pz<6.5){ float vn=smoothstep(0.965,0.99,dot(Rf,normalize(vec3(0.25,0.9,0.2)+0.35*Vv))); ref+=(cie*3.0+0.6)*vn; }
  vec3 c=alb*L+ref*F*mix(0.30,1.0,aire); c+=luzP; gl_FragColor=vec4(clamp(niebla(bajoAgua(c,vP),vP),0.0,48.0),1.0);
}`;

/** Un cetáceo del Coro. `agua` es el mar de crearMar: comparte su color para perderse en el fondo. */
export function crearCetaceo(S, { largo = 18, luz = 'cian', semilla = 'cetáceo', agua, tono = '#141c38', iris = '#b98a4a', dentro = null } = {}) {
  const r = azarDe(semilla), un = { ...S.uniformes, uRuido: { value: ruidoComun() }, uEje: { value: Array.from({ length: 9 }, (_, i) => V(0, 0, i)) }, uDor: { value: Array.from({ length: 9 }, () => V(0, 1, 0)) }, uLargo: { value: largo }, uAleta: { value: -0.35 }, uAleteo: { value: 0 }, uParpado: { value: 0 }, uGarganta: { value: 0 }, uTono: { value: C(tono) }, uIris: { value: C(iris) }, uPupila: { value: 1 }, uLuzPropia: { value: C(NOTAS[luz] || luz).clone() }, uSolK: { value: dentro ? 0 : 1 }, uLocal: { value: C(dentro?.cielo || '#000') }, uLocalS: { value: C(dentro?.suelo || '#000') }, uSemi: { value: r() * 7 }, uVela: { value: 0.22 }, uPulso: { value: Array.from({ length: 4 }, () => new THREE.Vector4(-99, 0, 0.35, 0)) }, uAguaY: { value: agua?.y ?? -1e6 }, uAguaClaro: agua?.uniformes.uAguaClaro || { value: new THREE.Color('#2f7fa8') }, uAguaHondo: agua?.uniformes.uAguaHondo || { value: new THREE.Color('#0a2148') }, uAguaLuz: agua?.uniformes.uAguaLuz || { value: new THREE.Color('#fff') } };
  const m = new THREE.Mesh(geoCetaceo(), new THREE.ShaderMaterial({ vertexShader: V_CET, fragmentShader: F_CET(S.glsl).replace('C_LUZ', 'uLuzPropia').replace('uniform vec4 uPulso[4];', 'uniform vec4 uPulso[4]; uniform vec3 uLuzPropia;'), uniforms: un })); m.frustumCulled = false; m.name = 'cetáceo'; let sig = 0, guino = 2 + r() * 5, gt = 0;
  return {
    objeto: m, uniformes: un, largo, eje: un.uEje.value, dorso: un.uDor.value, luz: un.uLuzPropia.value,
    /** Una nota: la luz corre del morro a la cola. */
    nota(fuerza = 1, veloz = 0.35) { un.uPulso.value[sig++ % 4].set(un.uTiempo.value, fuerza, veloz, 0); },
    /** Nadar por una senda: `en(u)` da el punto a u metros de camino. */
    nadar(en, u, t, { onda = 0.05, ritmo = 1.1, alabeo = 0 } = {}) { const L = largo; for (let i = 0; i < 9; i++) { const s = i / 8, p = en(u - s * L), k = onda * L * (0.10 + 0.90 * s * s); un.uEje.value[i].copy(p); un.uEje.value[i].y += Math.sin(t * ritmo - s * 4.4) * k; } for (let i = 0; i < 9; i++) { const a = un.uEje.value[Math.max(0, i - 1)], c = un.uEje.value[Math.min(8, i + 1)], T = V().subVectors(c, a).normalize(), d = un.uDor.value[i].set(0, 1, 0); if (alabeo) d.applyAxisAngle(T, alabeo); d.addScaledVector(T, -d.dot(T)).normalize(); } un.uAleteo.value = Math.sin(t * ritmo * 0.5) * 0.16; },
    /** Asomarse: el cuerpo colgando en vertical, con la cabeza `saca` metros fuera y mirando hacia `mira`. */
    asomar(p, mira, { saca = 3, inclina = 0.5, t = 0, vaiven = 0.25, perfil = 1.05 } = {}) { const L = largo, f = V(mira.x - p.x, 0, mira.z - p.z).normalize(), lado = V(f.z, 0, -f.x), lomo = f.clone().multiplyScalar(-Math.cos(perfil)).addScaledVector(lado, Math.sin(perfil)); for (let i = 0; i < 9; i++) { const s = i / 8, y = p.y + saca - s * L, ad = inclina * Math.max(0, 1 - s * 4.2) ** 1.6 * L * 0.10; un.uEje.value[i].set(p.x + f.x * ad, y - Math.max(0, 1 - s * 8) * inclina * L * 0.018, p.z + f.z * ad); const v = Math.sin(t * 0.55 - s * 2.6) * vaiven * s * L * 0.10, h = Math.sin(t * 0.37 - s * 1.9) * vaiven * s * L * 0.06; un.uEje.value[i].addScaledVector(f, -s * s * L * 0.05 + v).addScaledVector(lado, h); un.uDor.value[i].copy(lomo); } un.uAleteo.value = Math.sin(t * 0.6) * 0.22; },
    actualizar(dt, t) { guino -= dt; if (guino <= 0) { gt = 1; guino = 3 + r() * 7; } gt = Math.max(0, gt - dt * 1.7); const k = gt > 0.5 ? (1 - gt) * 2 : gt * 2; un.uParpado.value = Math.max(un.uParpado.min || 0, k * k * (3 - 2 * k)); },
  };
}

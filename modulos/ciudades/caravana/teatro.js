// El teatro de sombras del corro. La sábana ya está ahí; esto la multiplica por lo que haya entre ella y la lámpara, se mire por delante o por detrás:
//   · la rueda de papel, que gira sola (carrusel.js)      · las siluetas de cartón, con sus agujeros y sus varillas      · quien se ponga en medio
//   const T = crearTeatro(S, K.teatro);   T.nave.x = 0.4 …   { x, y, giro, tam, k (0..1), borroso, vuelta (1 o −1) }, en metros sobre la tela: x de −1,8 a 1,8, y de 0 a 2,15
//   T.libre   true: la sábana es del campamento (la rueda y, cuando se cuenta el cuento de cada noche, sus figuras); false: la lleva quien la pide, y la rueda se aparta
//   T.cuenta(frase)   saca la figura que le toca a esa frase del cuento
// La crea la ciudad y es una por sitio: quien la pida después recibe la misma, y para él sola hasta que diga lo contrario.
import * as THREE from 'three';
import { TEATRO } from './plaza.js';
import { CUERPOS } from './arena.js';
import { dibujaTiras, crearCarrusel, GLSL_TIRA, LAMPARA, FONDO, OJO } from './carrusel.js';

const LADO = 256, COL = 4, FIL = 2, NOMBRES = ['nave', 'ballena', 'naranjo', 'tostada', 'estrella', 'dunas', 'capitan', 'taza'], N = 8;
const dibujos = {
  nave(g) { g.beginPath(); g.moveTo(-108, 6); g.bezierCurveTo(-96, -26, -40, -40, 22, -36); g.bezierCurveTo(70, -34, 104, -14, 114, 4); g.bezierCurveTo(98, 20, 40, 30, -20, 30); g.bezierCurveTo(-64, 30, -98, 24, -108, 6); g.fill(); g.beginPath(); g.moveTo(-60, -30); g.lineTo(-96, -74); g.lineTo(-70, -74); g.lineTo(-18, -34); g.fill(); g.beginPath(); g.moveTo(-50, 26); g.lineTo(-86, 62); g.lineTo(-56, 62); g.lineTo(0, 28); g.fill(); g.fillRect(-122, -8, 20, 24); agujeros(g, () => { g.beginPath(); g.moveTo(58, -20); g.bezierCurveTo(80, -18, 94, -8, 98, 0); g.lineTo(62, 2); g.closePath(); g.fill(); for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(34 - i * 24, -8, 6.5, 0, 7); g.fill(); } g.fillRect(-84, 8, 130, 4); }); },
  ballena(g) { g.beginPath(); g.moveTo(112, 8); g.bezierCurveTo(108, -34, 44, -52, -14, -36); g.bezierCurveTo(-56, -24, -78, -8, -92, -14); g.bezierCurveTo(-104, -20, -112, -40, -124, -44); g.bezierCurveTo(-122, -24, -112, -8, -104, 0); g.bezierCurveTo(-114, 4, -122, 16, -124, 32); g.bezierCurveTo(-110, 26, -100, 14, -88, 12); g.bezierCurveTo(-60, 34, 0, 48, 50, 42); g.bezierCurveTo(90, 38, 110, 26, 112, 8); g.fill(); g.beginPath(); g.moveTo(30, 34); g.bezierCurveTo(22, 58, 0, 74, -22, 78); g.bezierCurveTo(-14, 58, -6, 44, -2, 34); g.fill(); agujeros(g, () => { g.beginPath(); g.arc(78, -6, 5, 0, 7); g.fill(); g.lineWidth = 3; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(98 - i * 4, 14 + i * 5); g.quadraticCurveTo(70, 18 + i * 6, 34, 16 + i * 6); g.stroke(); } for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(50 - i * 14, -32 + Math.abs(i - 3) * 1.6 + i * 1.2, 2.8, 0, 7); g.fill(); } }); },
  naranjo(g) { g.beginPath(); g.moveTo(-9, 112); g.bezierCurveTo(-4, 70, -12, 40, -5, 10); g.lineTo(7, 10); g.bezierCurveTo(12, 44, 6, 74, 14, 112); g.fill(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; g.beginPath(); g.arc(Math.cos(a) * 50, -36 + Math.sin(a) * 40, 27, 0, 7); g.fill(); } g.beginPath(); g.ellipse(0, -36, 60, 50, 0, 0, 7); g.fill(); agujeros(g, () => { for (let i = 0; i < 15; i++) { const a = i * 2.4, r = 14 + 4.2 * i * 0.98; g.beginPath(); g.arc(Math.cos(a) * r, -36 + Math.sin(a) * r * 0.82, 7, 0, 7); g.fill(); } }); },
  tostada(g) { g.beginPath(); g.moveTo(-46, 52); g.lineTo(-46, -16); g.bezierCurveTo(-76, -30, -62, -66, -32, -62); g.lineTo(32, -62); g.bezierCurveTo(62, -66, 76, -30, 46, -16); g.lineTo(46, 52); g.closePath(); g.fill(); agujeros(g, () => { g.lineWidth = 3.5; g.beginPath(); g.moveTo(-36, 42); g.lineTo(-36, -22); g.bezierCurveTo(-58, -34, -46, -54, -28, -52); g.lineTo(28, -52); g.bezierCurveTo(46, -54, 58, -34, 36, -22); g.lineTo(36, 42); g.closePath(); g.stroke(); g.beginPath(); g.moveTo(-18, -18); g.quadraticCurveTo(8, -32, 16, -8); g.quadraticCurveTo(22, 20, -4, 18); g.quadraticCurveTo(-26, 12, -18, -18); g.fill(); }); },
  estrella(g) { g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283 - 1.57, r = i % 2 ? 26 : i % 4 ? 48 : 84; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); agujeros(g, () => { g.beginPath(); g.arc(-9, -4, 4.5, 0, 7); g.arc(9, -4, 4.5, 0, 7); g.fill(); g.lineWidth = 3; g.beginPath(); g.arc(0, 2, 10, 0.35, 2.8); g.stroke(); }); },
  dunas(g) { g.beginPath(); g.moveTo(-126, 126); g.lineTo(-126, 60); g.bezierCurveTo(-90, 20, -60, 26, -34, 58); g.bezierCurveTo(-6, 20, 40, 0, 70, 46); g.bezierCurveTo(90, 30, 110, 36, 126, 52); g.lineTo(126, 126); g.fill(); },
  capitan(g) { g.beginPath(); g.arc(-24, -46, 19, 0, 7); g.fill(); g.beginPath(); g.moveTo(-46, 60); g.lineTo(-44, -14); g.quadraticCurveTo(-24, -34, -4, -14); g.lineTo(-2, 60); g.closePath(); g.fill(); g.beginPath(); g.ellipse(44, 36, 20, 26, 0, 0, 7); g.arc(52, 2, 14, 0, 7); g.fill(); g.beginPath(); g.moveTo(40, -4); g.lineTo(42, -22); g.lineTo(52, -10); g.lineTo(62, -22); g.lineTo(65, -2); g.fill(); g.lineWidth = 7; g.beginPath(); g.moveTo(28, 54); g.bezierCurveTo(4, 56, 12, 20, 22, 8); g.stroke(); agujeros(g, () => { g.fillRect(-36, -52, 26, 9); g.beginPath(); g.arc(47, 0, 2.6, 0, 7); g.arc(57, 0, 2.6, 0, 7); g.fill(); }); },
  taza(g) { g.beginPath(); g.moveTo(-50, -30); g.lineTo(-42, 40); g.quadraticCurveTo(0, 58, 42, 40); g.lineTo(50, -30); g.fill(); g.lineWidth = 11; g.beginPath(); g.moveTo(46, -14); g.bezierCurveTo(88, -20, 82, 32, 42, 26); g.stroke(); g.beginPath(); g.ellipse(0, 58, 74, 9, 0, 0, 7); g.fill(); g.lineWidth = 5; for (let i = -1; i < 2; i++) { g.beginPath(); g.moveTo(i * 24, -42); g.bezierCurveTo(i * 24 - 16, -62, i * 24 + 16, -78, i * 24, -100); g.stroke(); } agujeros(g, () => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283 - 1.57, r = i % 2 ? 9 : 21; g[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, 8 + Math.sin(a) * r); } g.fill(); }); },
}, agujeros = (g, f) => { g.globalCompositeOperation = 'destination-out'; f(); g.globalCompositeOperation = 'source-over'; };

const F_SABANA = (ppm) => /* glsl */`
varying vec2 vQ; varying vec3 vW; uniform sampler2D uT,uTira; uniform int uCero; uniform vec4 uA[${N}],uB[${N}],uRueda,uCap,uCuerA[${CUERPOS}],uCuerB[${CUERPOS}]; uniform vec3 uLa,uCapD;
${GLSL_TIRA}
float palo(vec2 p, vec2 a, vec2 b, float r, float q){ vec2 u=p-a,v=b-a; float h=clamp(dot(u,v)/max(dot(v,v),1e-6),0.0,1.0); return length(u-v*h)-mix(r,q,h); }
/** La sombra de quien se mete entre la lámpara y la tela: la silueta del capitán, de frente o de perfil según hacia dónde mire, y grande si se arrima a la luz. */
float persona(){
  vec3 d=vW-uLa; vec2 c=uCap.xz-uLa.xz; float dc=length(c); vec2 n=c/max(dc,1e-3); float a=dot(d.xz,n); if(uCap.w<0.5||dc<0.22||a<=dc) return 1.0;
  float s=dc/a,f=abs(dot(n,uCapD.xy)),z=sqrt(max(1.0-f*f,0.0)),w=0.005+0.030*(1.0-s); vec2 p=vec2(s*(d.x*n.y-d.z*n.x),uLa.y+s*d.y-uCap.y); p.x*=(n.y*uCapD.x-n.x*uCapD.y)<0.0?-1.0:1.0; float m=abs(p.x);
  float e=(length((p-vec2(0.012*z,1.655))/vec2(mix(0.100,0.080,f),0.118))-1.0)*0.095; e=min(e,palo(p,vec2(0.085*z,1.650),vec2(0.122*z,1.628),0.018,0.012)); e=min(e,palo(p,vec2(-0.012*z,1.42),vec2(0.004*z,1.58),0.060,0.050));
  e=min(e,palo(vec2(m,p.y),vec2(0.0,1.395),vec2(0.150*f,1.385),0.088,0.066)); e=min(e,palo(p,vec2(-0.012*z,1.31),vec2(0.0,0.98),mix(0.122,0.168,f),mix(0.108,0.140,f))); e=min(e,palo(vec2(m,p.y),vec2(0.0,0.92),vec2(0.070*f,0.92),0.110,0.100));
  float b=uCapD.z*z; e=min(e,palo(vec2(m,p.y),vec2(0.205*f,1.385),vec2(0.268*f,0.88),0.052,0.036)); e=min(e,palo(p,vec2(-0.01,1.37),vec2(b*0.9+0.03*z,0.90),0.052,0.036)+0.2*f);
  for(int i=uCero;i<2;i++){ float l=i==0?1.0:-1.0; vec2 q=vec2(0.105*f*l+b*l,0.075); e=min(e,palo(p,vec2(0.075*f*l,0.90),q,0.088,0.048)); e=min(e,palo(p,q-vec2(0.02*z,0.04),q+vec2(0.02*f*l+0.135*z,-0.045),0.042,0.030)); }
  return smoothstep(-w,w,e); }
/** Y la de los demás: el gato, la sonda. Dos bolas y lo que hay entre ellas. */
float otros(){ vec3 L=uLa-vW; float lejos=length(L),libre=1.0; L/=lejos; for(int i=uCero+2;i<6;i++){ vec4 A=uCuerA[i],Q=uCuerB[i]; if(A.w<0.001) continue; vec3 ab=Q.xyz-A.xyz,w=vW-A.xyz; float b=dot(L,ab),c=dot(ab,ab),q=dot(L,w),e=dot(ab,w),s=clamp((e-b*q)/max(c-b*b,1e-4),0.0,1.0),t=b*s-q,r=mix(A.w,Q.w,s),k=0.010+0.03*t; libre*=1.0-(1.0-smoothstep(r-k,r+k,length(w+L*t-ab*s)))*step(0.0,t)*step(t,lejos); } return libre; }
float aro(float giro, float fila, float b, float lv){ float R=length(vec2(vQ.x,${FONDO.toFixed(3)})),nv=max(lv,log2(b*${ppm.toFixed(2)})); vec2 m=vec2((atan(vQ.x,${FONDO.toFixed(3)})-giro)*${FONDO.toFixed(3)},${OJO.toFixed(3)}+(vQ.y-${OJO.toFixed(3)})*${FONDO.toFixed(3)}/R); return (aroTira(uTira,m,fila,nv)*2.0+aroTira(uTira,m+vec2(b,0.0),fila,nv)+aroTira(uTira,m-vec2(b,0.0),fila,nv)+aroTira(uTira,m+vec2(0.0,b),fila,nv)+aroTira(uTira,m-vec2(0.0,b),fila,nv))/6.0; }
void main(){
  float luz=1.0,g=max(length(fwidth(vQ)),1e-5),lv=log2(g*${LADO}.0);
  if(uRueda.z>0.003){ float n=log2(g*${ppm.toFixed(2)}); luz*=1.0-aro(uRueda.x,1.0,0.010+uRueda.w,n)*0.88*uRueda.z; luz*=1.0-aro(uRueda.y,0.0,0.017+uRueda.w,n)*0.60*uRueda.z; }
  for(int i=uCero;i<${N};i++){ vec4 a=uA[i],b=uB[i]; if(b.y<0.002) continue; vec2 p=vQ-a.xy; float c=cos(a.z),s=sin(a.z); p=vec2(p.x*c+p.y*s,-p.x*s+p.y*c)/a.w; float va=b.w*smoothstep(0.018,0.008,abs(p.x))*step(p.y,0.0)*0.55; p.x*=b.x; vec2 e=p+0.5; float o=0.0; vec2 q=vec2(e.x,1.0-e.y);
    if(q.x>0.004&&q.x<0.996&&q.y>0.004&&q.y<0.996){ vec2 k=vec2(float(i-(i/${COL})*${COL}),float(i/${COL})); vec2 z=(k+clamp(q,0.02,0.98))/vec2(${COL}.0,${FIL}.0); float w=b.z*0.012,n=max(lv-log2(a.w),0.0)+b.z*2.4; o=(textureLod(uT,z,n).r*2.0+textureLod(uT,z+vec2(w,0.0),n).r+textureLod(uT,z-vec2(w,0.0),n).r+textureLod(uT,z+vec2(0.0,w),n).r+textureLod(uT,z-vec2(0.0,w),n).r)/6.0; }
    luz*=1.0-max(o,va)*b.y; }
  luz*=persona()*otros(); vec2 r=vec2(vQ.x*0.80,vQ.y-${OJO.toFixed(3)}-0.12); float v=exp(-dot(r,r)*0.62); gl_FragColor=vec4(mix(vec3(0.075,0.040,0.055),mix(vec3(0.50,0.30,0.19),vec3(0.98,0.85,0.64),v),luz),1.0); }`;

/** El cuento de cada noche, figura a figura. Cada frase mueve lo suyo: [figura, postura, segundos, espera]. */
const ESCENAS = [
  [/no tenía prisa/, (T) => { T.pon('dunas', { x: 0, y: 0.70, tam: 3.7, borroso: 0.35 }); T.pon('nave', { x: -1.6, y: 1.36, tam: 1.0, giro: 0.05, k: 0, borroso: 0.2 }); return [['dunas', { k: 0.85 }, 1.8], ['nave', { k: 1 }, 0.8, 0.5], ['nave', { x: -0.46 }, 4.2, 0.5]]; }],
  [/lila/, () => [['nave', { giro: -0.10, y: 1.46 }, 1.0], ['nave', { giro: 0.04, y: 1.40 }, 1.4, 1.1]]],
  [/una persona/, (T) => { T.pon('capitan', { x: 0.92, y: 0.45, tam: 0.80, k: 0 }); return [['capitan', { k: 1, y: 1.00 }, 1.3, 0.4], ['nave', { x: -0.72 }, 2.4]]; }],
  [/estrella/, (T) => { T.pon('estrella', { x: 1.75, y: 1.80, tam: 0.30, k: 0 }); return [['estrella', { k: 0.95 }, 0.6], ['estrella', { x: 0.24, y: 1.56, tam: 0.40, giro: 0.5 }, 3.2, 0.2], ['capitan', { giro: 0.08 }, 0.8, 1.5]]; }],
  [/café/, (T) => { T.pon('taza', { x: 0.05, y: 0.40, tam: 0.60, k: 0 }); return [['taza', { k: 1, y: 0.84 }, 1.2, 0.2]]; }],
  [/saludó/, () => [['nave', { giro: -0.34 }, 0.7, 0.4], ['nave', { giro: 0.05 }, 1.0, 1.4]]],
  [/Entonces, nada/, (T) => { T.pon('tostada', { x: 0.14, y: 0.30, tam: 0.58, k: 0, giro: 0.5 }); return [['taza', { x: -0.56 }, 1.0], ['tostada', { k: 1 }, 0.2, 0.5], ['tostada', { y: 1.42, giro: -0.25 }, 0.45, 0.6], ['tostada', { y: 0.90, giro: 0.08 }, 0.6, 1.1], ['estrella', { x: 0.42, y: 1.66 }, 1.2, 0.9]]; }],
  [/mermelada/, () => [['capitan', { k: 0, y: 0.40 }, 1.4, 1.6], ['taza', { k: 0, y: 0.40 }, 1.2, 1.9], ['tostada', { k: 0, y: 0.40 }, 1.2, 2.2], ['estrella', { x: 1.3, y: 1.75 }, 6, 2.0], ['nave', { x: 1.25, y: 1.50, giro: 0.08 }, 7.5, 1.6]]],
];

export function crearTeatro(S, q) {
  if (q.T) { q.T.libre = false; return q.T; } const { m } = q, bajo = S.calidad === 'bajo';
  const c = document.createElement('canvas'); c.width = LADO * COL; c.height = LADO * FIL; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; NOMBRES.forEach((n, i) => { g.save(); g.beginPath(); g.rect((i % COL) * LADO, Math.floor(i / COL) * LADO, LADO, LADO); g.clip(); g.translate((i % COL + 0.5) * LADO, (Math.floor(i / COL) + 0.5) * LADO); dibujos[n](g); g.restore(); });
  const px = g.getImageData(0, 0, c.width, c.height).data, d = new Uint8Array(c.width * c.height); for (let i = 0; i < d.length; i++) d[i] = px[i * 4 + 3]; const t = new THREE.DataTexture(d, c.width, c.height, THREE.RedFormat, THREE.UnsignedByteType); t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  const tira = dibujaTiras(bajo), rueda = crearCarrusel(S, { m, tira }), cap = S.capitan, nadie = () => ({ value: Array.from({ length: CUERPOS }, () => new THREE.Vector4()) }), la = new THREE.Vector3(0, LAMPARA.y, LAMPARA.z).applyMatrix4(m);
  const F = NOMBRES.map((n, i) => ({ n, i, x: 0, y: 1, giro: 0, tam: 1, k: 0, borroso: 0.2, vuelta: 1, vara: !['dunas', 'naranjo'].includes(n) })), u = { uT: { value: t }, uTira: { value: tira }, uA: { value: F.map(() => new THREE.Vector4()) }, uB: { value: F.map(() => new THREE.Vector4()) }, uCero: S.uniformes.uCero, uRueda: { value: new THREE.Vector4(0, 0, 1, 0) }, uLa: { value: la }, uCap: { value: new THREE.Vector4() }, uCapD: { value: new THREE.Vector3() }, uCuerA: q.cuerpos?.uCuerA ?? nadie(), uCuerB: q.cuerpos?.uCuerB ?? nadie() };
  // la tela tiene dos caras: la sombra se ve igual por las dos
  const w = TEATRO.ancho / 2 - 0.01, h = TEATRO.alto - 0.01, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0.01, 0, w, 0.01, 0, w, h, 0, -w, h, 0, -w, 0.01, -0.06, w, 0.01, -0.06, w, h, -0.06, -w, h, -0.06], 3)); geo.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6]);
  const o = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 vQ; varying vec3 vW; void main(){ vQ=position.xy; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: F_SABANA(tira.unidad), transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
  o.matrixAutoUpdate = false; o.matrix.copy(m).multiply(new THREE.Matrix4().makeTranslation(0, TEATRO.y, 0)); o.matrixWorldNeedsUpdate = true; o.renderOrder = 6; o.name = 'teatro de sombras'; S.propio(o, { zona: '' }); S.alAcabar(() => { t.dispose(); tira.dispose(); });
  const obra = Object.fromEntries(F.map((f) => [f.n, { x: 0, y: 1, giro: 0, tam: 1, k: 0, borroso: 0.2, vuelta: 1 }])), va = []; let rk = 1, tt = 0, queda = 0, pasos = 0, zanca = 0;
  const T = {
    objeto: o, figuras: F, rueda, libre: true, lampara: la,
    /** Lleva a la tela lo que digan las figuras. */
    actualizar() { for (const f of F) { u.uA.value[f.i].set(f.x, f.y, f.giro, f.tam); u.uB.value[f.i].set(f.vuelta, f.k, f.borroso, f.vara ? 1 : 0); } },
    apaga() { for (const f of F) { f.k = 0; obra[f.n].k = 0; } va.length = 0; queda = 0; T.actualizar(); },
    pon(n, a) { Object.assign(obra[n], a); },
    /** Una frase del cuento de cada noche. La tela queda para el cuento hasta un rato después de la última. */
    cuenta(frase) { if (!T.libre) return; queda = 11; const e = ESCENAS.find(([r]) => r.test(frase)); if (e) for (const [n, a, seg, espera = 0] of e[1](T)) va.push({ n, a, seg, t: -espera, de: null }); },
    /** true si el capitán está entre la lámpara y la tela. */
    get enMedio() { return u.uCap.value.w > 0.5; },
    pasa(dt) {
      tt += dt; rueda.actualizar(dt); const mia = T.libre && queda <= 0; rk += Math.sign((mia ? 1 : 0) - rk) * Math.min(Math.abs((mia ? 1 : 0) - rk), dt / 1.7); const k = rk * rk * (3 - 2 * rk); u.uRueda.value.set(rueda.giro[0], rueda.giro[1], k, 0.07 * (1 - k));
      // quien se pone en medio
      { const a = m.elements, x = cap.pos.x - a[12], z = cap.pos.z - a[14], lx = x * a[0] + z * a[2], lz = x * a[8] + z * a[10], si = !cap.sentado && lz < -0.1 && lz > LAMPARA.z + 0.1 && Math.abs(lx) < 2.6; u.uCap.value.set(cap.pos.x, cap.pos.y, cap.pos.z, si ? 1 : 0); if (si) { const v = Math.hypot(cap.vel.x, cap.vel.z), h = Math.hypot(cap.mira.x, cap.mira.z) || 1; pasos += v * dt * 2.3; zanca += (Math.min(1, v / 2) - zanca) * Math.min(1, dt * 7); u.uCapD.value.set(cap.mira.x / h, cap.mira.z / h, 0.19 * zanca * Math.sin(pasos)); } }
      if (!T.libre) return;
      for (let i = 0; i < va.length; i++) { const v = va[i], e = obra[v.n]; v.t += dt; if (v.t < 0) continue; v.de ??= Object.fromEntries(Object.keys(v.a).map((c) => [c, e[c]])); const s = Math.min(1, v.t / v.seg), q = s * s * (3 - 2 * s); for (const c in v.a) e[c] = v.de[c] + (v.a[c] - v.de[c]) * q; if (s >= 1) va.splice(i--, 1); }
      if (queda > 0 && (queda -= dt) <= 0) for (const f of F) if (obra[f.n].k > 0.01) va.push({ n: f.n, a: { k: 0, borroso: 1 }, seg: 1.8, t: 0, de: null });
      F.forEach((f, i) => { const e = obra[f.n], q = f.vara ? 1 : 0.15; f.x = e.x + 0.013 * q * Math.sin(tt * 1.7 + i * 2); f.y = e.y + 0.016 * q * Math.sin(tt * 2.1 + i); f.giro = e.giro + 0.022 * q * Math.sin(tt * 1.3 + i * 1.7); f.tam = e.tam; f.k = e.k; f.borroso = e.borroso; f.vuelta = e.vuelta; }); T.actualizar();
    },
  }; for (const f of F) T[f.n] = f; T.actualizar(); q.T = T; return T;
}

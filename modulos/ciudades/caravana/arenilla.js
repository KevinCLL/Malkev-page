// La arena que se lleva el viento. En las crestas se levanta a rachas y cae por la cara empinada; por el suelo corre en hilos, a un palmo de la arena. A contraluz se enciende.
//   crearArenilla(S, { arena, alto })  → { objeto, actualizar(dt) }
import * as THREE from 'three';
import { BRAZOS, anillo } from './dunas.js';
import { VIENTO, LADO, G } from './plano.js';
import { lucesDe, GLSL_NOCHE, cerca } from './noche.js';

const V_A = (glsl) => /* glsl */`
${GLSL_NOCHE(glsl)}
attribute vec4 aE,aF; attribute vec2 aG; varying vec2 vQ; varying vec4 vD; varying vec3 vL; uniform float uT; uniform vec2 uV;
float rachas(vec2 p){ float d=dot(p,uV),l=dot(p,vec2(-uV.y,uV.x)); return 0.5+0.24*sin(d*0.045-uT*0.33+1.7*sin(l*0.021+uT*0.05))+0.17*sin(l*0.062+uT*0.21+d*0.017)+0.13*sin(d*0.13-uT*0.71+l*0.05); }
void main(){
  float suelo=step(0.5,aF.y),e=mix(fract(uT/aF.w+aE.w),(uT-aE.w)/aF.w,suelo); vec3 c=aE.xyz; c.xz-=${LADO.toFixed(1)}*floor((c.xz-uCam.xz)/${LADO.toFixed(1)}+0.5); float ra=rachas(aE.xz),k=smoothstep(mix(0.26,0.42,suelo),mix(0.66,0.80,suelo),ra)*aF.z;
  vec2 t; float corre=mix(4.4,3.1,suelo)*aF.w*(0.75+0.5*ra); vec3 d=vec3(uV.x,0.0,uV.y);
  if(suelo<0.5){ c+=d*(corre*e+0.4); c.y+=0.22+1.7*e-2.6*e*e+aF.x*e; t=vec2(mix(2.0,7.2,sqrt(e)),mix(0.50,2.5,e)); k*=smoothstep(0.0,0.09,e)*smoothstep(1.0,0.30,e); d.y=0.20-0.50*e; d=normalize(d); }
  else { if(e>1.0||e<0.0) k=0.0; c+=d*(corre*e); float a=2.0*e; c.y+=a<1.0?aG.x*a:mix(aG.x,aG.y,a-1.0); t=vec2(aF.x,0.20+0.10*sin(aE.w*7.0)); c.y+=t.y*0.75; k*=smoothstep(0.0,0.22,e)*smoothstep(1.0,0.60,e); d.y=(a<1.0?aG.x:aG.y-aG.x)/(corre*0.5); d=normalize(d); }
  vec3 f=uCam-c; float l=length(f); f/=max(l,1e-3); vec3 r=d-f*dot(d,f); float lr=length(r); k*=smoothstep(0.20,0.62,lr)*mix(smoothstep(4.0,11.0,l)*smoothstep(172.0,120.0,l),smoothstep(1.2,4.0,l)*smoothstep(46.0,28.0,l),suelo); r/=max(lr,1e-3); vec3 u=cross(f,r); if(u.y<0.0) u=-u; vec3 w=c+r*position.x*t.x+u*position.y*t.y;
  vQ=position.xy; vD=vec4(fract(aE.w*0.731),e,k,suelo); float s=pow(max(dot(-f,uSolN),0.0)+1e-4,7.0),n=pow(max(dot(-f,uLunaN),0.0)+1e-4,7.0);
  vL=(uCieloA*0.75+uSueloA*0.35+uSolC*(0.18+0.85*s)+uLunaC*(0.26+1.15*n)+luzViva(c,vec3(0.0,1.0,0.0))*0.5)*vec3(0.62,0.47,0.63); gl_Position=k<0.004?vec4(2.0,2.0,2.0,1.0):projectionMatrix*viewMatrix*vec4(w,1.0); }`;
const F_A = (glsl) => /* glsl */`
${GLSL_NOCHE(glsl)}
varying vec2 vQ; varying vec4 vD; varying vec3 vL;
void main(){ float r=length(vQ*vec2(1.0,mix(1.0,1.15,vD.w))),b=smoothstep(1.0,0.0,r); vec2 q=vec2(vQ.x*mix(0.26,0.42,vD.w)-vD.y*mix(0.55,0.75,vD.w)+vD.x*5.0,vQ.y*mix(0.30,0.24,vD.w)+vD.x*3.0+0.05*vQ.x*vQ.x); float n=texture2D(uRuido,q).r*0.62+texture2D(uRuido,q*vec2(2.3,3.1)+vD.x).r*0.48;
  float a=b*b*smoothstep(mix(0.30,0.42,vD.w),0.95,n+0.25*b)*vD.z*mix(0.62,0.50,vD.w); a*=mix(1.0,smoothstep(-1.0,-0.45,vQ.y),vD.w); gl_FragColor=vec4(min(vL*a,vec3(48.0)),a); }`;

export function crearArenilla(S, { arena, alto }) {
  const bajo = S.calidad === 'bajo', az = S.azar('arenilla'), [vx, vz] = VIENTO, sitios = [], base = alto, POR = bajo ? 2 : 3, NC = bajo ? 120 : 280, NS = bajo ? 20 : 46;
  // — dónde se levanta: en lo alto de las crestas que caen a favor del viento —
  const prueba = (x, z) => { const h = base(x, z), a = base(x + vx * 3, z + vz * 3), b = base(x - vx * 3, z - vz * 3), cae = h - a; if (h > 2.4 && cae > 0.75 && b < h + 0.15) sitios.push({ x, y: h, z, cae, k: Math.min(1, 0.35 + h / 17) * Math.min(1, cae / 1.7) }); };
  for (const { P } of BRAZOS) for (let i = 2; i < P.length; i += 2) prueba(cerca(P[i][0], 0), cerca(P[i][1], 0)); for (let a = 0; a < 360; a += 0.55) { const r = anillo(a * G); prueba(Math.sin(a * G) * r, -Math.cos(a * G) * r); }
  for (let i = sitios.length - 1; i > 0; i--) { const j = Math.floor(az() * (i + 1)); [sitios[i], sitios[j]] = [sitios[j], sitios[i]]; } sitios.length = Math.min(sitios.length, NC);
  const N = sitios.length * POR + NS, g = new THREE.InstancedBufferGeometry(), E = new Float32Array(N * 4), F = new Float32Array(N * 4), H = new Float32Array(N * 2); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = N;
  sitios.forEach((s, i) => { for (let k = 0; k < POR; k++) { const j = i * POR + k, l = (az() - 0.5) * 3.2; E.set([s.x - vz * l, s.y, s.z + vx * l, (k + az() * 0.7) / POR], j * 4); F.set([-0.25 * s.cae, 0, s.k * (0.7 + 0.3 * az()), 2.6 + 1.5 * az()], j * 4); } });
  const N0 = sitios.length * POR, aE = new THREE.InstancedBufferAttribute(E, 4).setUsage(THREE.DynamicDrawUsage), aF = new THREE.InstancedBufferAttribute(F, 4).setUsage(THREE.DynamicDrawUsage), aG = new THREE.InstancedBufferAttribute(H, 2).setUsage(THREE.DynamicDrawUsage); for (const [n, a] of [['aE', aE], ['aF', aF], ['aG', aG]]) g.setAttribute(n, a);
  const u = { ...S.uniformes, ...lucesDe(arena), uT: { value: 0 }, uV: { value: new THREE.Vector2(vx, vz) } }, o = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: V_A(S.glsl), fragmentShader: F_A(S.glsl), uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); o.frustumCulled = false; o.renderOrder = 11; o.name = 'arenilla'; S.propio(o, { zona: '' });
  // — los hilos del suelo: nacen alrededor de quien mira, siempre donde no hay casas —
  let t = 100, pide = 0; const muere = new Float32Array(NS), nace = (i, ya) => { const c = S.camara.position, a = az() * 6.2832, r = 6 + 30 * Math.sqrt(az()), x = c.x + Math.cos(a) * r - vx * 5, z = c.z + Math.sin(a) * r - vz * 5, dur = 2.4 + 1.6 * az(), l = 3.1 * dur, j = N0 + i; muere[i] = t + dur; const cx = cerca(x, 0), cz = cerca(z, 0), cx2 = cerca(x + vx * l, 0), cz2 = cerca(z + vz * l, 0), h = base(cx, cz), h1 = base(cerca(x + vx * l * 0.5, 0), cerca(z + vz * l * 0.5, 0)), h2 = base(cx2, cz2), libre = Math.hypot(cx, cz) > 25 && Math.hypot(cx2, cz2) > 25; E.set([x, h, z, t - (ya ? az() * dur : 0)], j * 4); F.set([1.8 + 2.4 * az(), 1, libre ? 0.35 + 0.65 * Math.min(1, h / 9) : 0, dur], j * 4); H.set([h1 - h, h2 - h], j * 2); };
  for (let i = 0; i < NS; i++) { muere[i] = 0; F[(N0 + i) * 4 + 3] = 1; F[(N0 + i) * 4 + 1] = 1; }
  return { objeto: o, sitios, actualizar(dt) { t += dt; u.uT.value = t; let hay = false; if ((pide -= dt) <= 0) { pide = 0.12; for (let i = 0; i < NS; i++) if (t > muere[i]) { nace(i, muere[i] === 0); hay = true; } } if (hay) aE.needsUpdate = aF.needsUpdate = aG.needsUpdate = true; }, mueve() { for (let i = 0; i < NS; i++) muere[i] = 0; } };
}

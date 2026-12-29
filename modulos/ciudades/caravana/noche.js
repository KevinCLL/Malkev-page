// Lo que comparten las cosas que solo salen de noche en las dunas: la luz (con las mismas cuentas que la arena), el polvo y dónde queda algo en un mundo que se repite.
import * as THREE from 'three';
import { ruidoComun } from '../comun/texturas.js';
import { LADO } from './plano.js';

/** La copia de `x` que queda más cerca de `c`. */
export const cerca = (x, c) => x - LADO * Math.round((x - c) / LADO);
/** Los uniform de la arena que hacen falta para alumbrar igual que ella. */
export const lucesDe = (arena) => { const u = arena.uniformes; return { uSolN: u.uSolN, uSolC: u.uSolC, uLunaN: u.uLunaN, uLunaC: u.uLunaC, uCieloA: u.uCieloA, uSueloA: u.uSueloA, uRuido: { value: ruidoComun() } }; };
/** La luz de lo que se mueve lejos del campamento, donde no hay nada horneado: el cielo, el suelo, Violante y Crítico, con la duna que los tape. Entre los 30 y los 44 metros se pasa de una a otra. */
export function luzDeFuera(S, arena, alto) {
  const u = arena.uniformes, A = Array.from({ length: 6 }, () => new THREE.Vector3()), D = new THREE.Vector4(), E = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], luma = (c) => c.x * 0.2126 + c.y * 0.7152 + c.z * 0.0722; let dentro = false;
  const llega = (p, d) => { let k = 1; for (let i = 1, t = 1.2; i <= 9; i++, t *= 1.55) { const s = p.y + d.y * t - alto(p.x + d.x * t, p.z + d.z * t); k = Math.min(k, 0.5 + s / (0.06 * t + 0.2)); if (k <= 0) return 0; } return Math.min(1, k); };
  S.alumbra((p, amb, dir) => {
    if (dentro) return false; const r = Math.hypot(p.x - LADO * Math.round(p.x / LADO), p.z - LADO * Math.round(p.z / LADO)), k = Math.max(0, Math.min(1, (r - 30) / 14)); if (k <= 0) return false;
    const sol = u.uSolN.value, luna = u.uLunaN.value, cs = u.uSolC.value, cl = u.uLunaC.value, ks = luma(cs) > 0.002 && sol.y > 0 ? llega(p, sol) : 0, kl = luma(cl) > 0.002 ? llega(p, luna) : 0, W = k < 1 ? A : amb;
    E.forEach(([x, y, z], i) => W[i].lerpVectors(u.uSueloA.value, u.uCieloA.value, y * 0.5 + 0.5).addScaledVector(cs, ks * Math.max(0, x * sol.x + y * sol.y + z * sol.z)).addScaledVector(cl, kl * Math.max(0, x * luna.x + y * luna.y + z * luna.z)));
    const L = W.map(luma), dx = L[0] - L[1], dy = L[2] - L[3], dz = L[4] - L[5], m = Math.hypot(dx, dy, dz) || 1, s = L.reduce((a, b) => a + b, 0) || 1; D.set(dx / m, dy / m, dz / m, Math.min(1, m / s * 1.6));
    if (k < 1) { dentro = true; S.luzEn(p, amb, dir); dentro = false; const e = k * k * (3 - 2 * k); amb.forEach((v, i) => v.lerp(A[i], e)); dir?.lerp(D, e); } else dir?.copy(D); return true;
  });
}
export const GLSL_NOCHE = (glsl) => /* glsl */`
${glsl}
uniform vec3 uSolN,uSolC,uLunaN,uLunaC,uCieloA,uSueloA; uniform sampler2D uRuido;
vec3 luzNoche(vec3 p, vec3 n, float ao){ return mix(uSueloA,uCieloA,n.y*0.5+0.5)*ao+(uSolC*max(dot(n,uSolN),0.0)+uLunaC*max(dot(n,uLunaN),0.0))*(0.30+0.70*ao)+luzViva(p,n)+linterna(p,n); }
/** Lo que se refleja: la luna, el sol y las luces vivas, con un lustre de 0 (mate) a 1. */
vec3 lustreNoche(vec3 p, vec3 n, vec3 v, float k){
  float e=mix(10.0,90.0,k),a=max(dot(n,normalize(uLunaN+v)),0.0),b=max(dot(n,normalize(uSolN+v)),0.0); vec3 s=uLunaC*pow(a+1e-4,e)+uSolC*pow(b+1e-4,e);
  for(int i=uCero;i<3;i++){ vec4 P=uVivasPos[i]; vec3 l=P.xyz-p; float d2=dot(l,l),r=P.w*P.w; if(d2<r){ float w=1.0-d2/r; l/=sqrt(d2+1e-4); s+=uVivasColor[i]*pow(max(dot(n,normalize(l+v)),0.0)+1e-4,e)*w*w/max(d2,0.4); } }
  return s*(0.10+0.90*k)*(0.04+0.50*pow(1.0-max(dot(n,v),0.0)+1e-4,4.0))*4.0+uCieloA*pow(1.0-max(dot(n,v),0.0)+1e-4,5.0)*k*(n.y*0.4+0.6); }
`;

/* ------------------------------------------------------------------ polvo y granos */
const V_POLVO = /* glsl */`
attribute vec4 aP,aV,aE; varying vec2 vQ; varying vec4 vD; varying vec3 vL; varying float vH; uniform float uT;
void main(){ float e=uT-aP.w,vi=aV.w,k=e/vi; if(e<0.0||e>vi||vi<=0.0){ gl_Position=vec4(2.0,2.0,2.0,1.0); vQ=vec2(0.0); vD=vec4(0.0); vL=vec3(0.0); vH=0.0; return; }
  float gr=step(aE.w,0.0),fr=mix(1.5,0.10,gr); vec3 c=aP.xyz+aV.xyz*(1.0-exp(-fr*e))/fr; if(gr>0.5) c.y-=4.2*e*e; float t=mix(mix(aE.x,aE.y,1.0-exp(-1.8*k)),aE.x,gr);
  vec3 f=normalize(uCam-c+vec3(1e-4)),r=normalize(cross(vec3(0.0,1.0,0.0),f)),u=cross(f,r); vec2 q=position.xy; if(gr>0.5){ vec3 v=aV.xyz*exp(-fr*e)-vec3(0.0,8.4*e,0.0); vec3 w=v-f*dot(v,f); float l=length(w); u=l>0.01?w/l:u; r=cross(u,f); q.y*=1.0+min(l*0.35,5.0); }
  else { float a=aE.z*6.2832+k*0.9*(aE.z-0.5)*4.0; q=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a)); }
  vec3 w=c+(r*q.x+u*q.y)*t; vQ=position.xy; vH=(w.y-aP.y+0.10)/max(t*0.7,0.02); vD=vec4(gr,aE.z,abs(aE.w)*smoothstep(0.0,0.08,k)*smoothstep(1.0,mix(0.35,0.8,gr),k),0.0); vL=(uCieloA*0.8+uSueloA*0.3+uLunaC*0.42+uSolC*0.32+luzViva(c,vec3(0.0,1.0,0.0))*0.55+luzViva(c,f)*0.35); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.0); }`;
const F_POLVO = /* glsl */`
varying vec2 vQ; varying vec4 vD; varying vec3 vL; varying float vH;
void main(){ float r=length(vQ); if(vD.x>0.5){ float a=smoothstep(1.0,0.2,r)*vD.z; gl_FragColor=vec4(min(vL*vec3(1.15,0.92,1.10)*1.5*a,vec3(48.0)),a); return; }
  float n=texture2D(uRuido,vQ*0.20+vD.y*7.0).r*0.65+texture2D(uRuido,vQ*0.61+vD.y*3.0).r*0.45; float a=smoothstep(1.0,0.10,r+0.95*(n-0.52))*(0.25+0.95*n)*vD.z*smoothstep(0.0,1.0,vH); gl_FragColor=vec4(min(vL*vec3(0.52,0.40,0.54)*1.5*a,vec3(48.0)),a); }`;
/** Polvo que se queda un rato en el aire y granos que caen. `nube` echa unos cuantos; los más viejos se reciclan. */
export function crearPolvareda(S, arena, { n = 260, zona = '' } = {}) {
  const g = new THREE.InstancedBufferGeometry(), az = S.azar('polvareda'); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; const A = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; }, P = A('aP'), W = A('aV'), E = A('aE'), u = { ...S.uniformes, ...lucesDe(arena), uT: { value: 0 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: GLSL_NOCHE(S.glsl) + V_POLVO, fragmentShader: GLSL_NOCHE(S.glsl) + F_POLVO, uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); m.frustumCulled = false; m.renderOrder = 28; m.name = 'polvareda'; m.visible = false; S.propio(m, { zona }); let sig = 0, t = 0, hasta = 0;
  const mete = (x, y, z, vx, vy, vz, vida, t0, t1, k) => { const i = sig++ % n; P.setXYZW(i, x, y, z, t); W.setXYZW(i, vx, vy, vz, vida); E.setXYZW(i, t0, t1, az(), k); P.needsUpdate = W.needsUpdate = E.needsUpdate = true; hasta = Math.max(hasta, t + vida); m.visible = true; };
  return { objeto: m,
    /** `cuantas` nubes en un corro de `radio`: `v`, hacia fuera; `sube`, hacia arriba; `dir`, hacia dónde va todo. */
    nube(x, y, z, { cuantas = 10, radio = 1, v = 1.2, sube = 0.7, tam = 1.2, vida = 4, k = 0.5, dir = [0, 0, 0] } = {}) { for (let i = 0; i < cuantas; i++) { const a = az() * 6.2832, r = radio * Math.sqrt(az()), s = 0.6 + 0.8 * az(); mete(x + Math.cos(a) * r, y, z + Math.sin(a) * r, Math.cos(a) * v * s + dir[0], sube * s + dir[1], Math.sin(a) * v * s + dir[2], vida * (0.7 + 0.6 * az()), tam * 0.35 * s, tam * s, k); } },
    /** Granos que saltan y caen. */
    granos(x, y, z, { cuantos = 14, radio = 0.6, v = 2, sube = 3, tam = 0.022, vida = 1.6, k = 0.9 } = {}) { for (let i = 0; i < cuantos; i++) { const a = az() * 6.2832, r = radio * Math.sqrt(az()), s = 0.4 + az(); mete(x + Math.cos(a) * r, y, z + Math.sin(a) * r, Math.cos(a) * v * s, sube * s, Math.sin(a) * v * s, vida * (0.6 + 0.6 * az()), tam * (0.6 + az()), 0, -k); } },
    mueve(dx, dz) { if (!m.visible) return; for (let i = 0; i < n; i++) { P.array[i * 4] += dx; P.array[i * 4 + 2] += dz; } P.needsUpdate = true; },
    actualizar(dt) { t += dt; u.uT.value = t; if (m.visible && t > hasta) m.visible = false; },
  };
}

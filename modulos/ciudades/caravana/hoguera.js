// La hoguera: piedras, madera de deriva, brasas, llamas con volumen, chispas y humo. Se enciende una vez, la enciende quien ha llegado el último, y con ella cambia la hora.
// El humo y su resplandor se dibujan también en las copias vecinas del mundo: desde las dunas se ven otras hogueras, y todas son esta.
import * as THREE from 'three';
import { V, TAU, bola, deformar, mover, tubo, disco, torno } from '../comun/formas.js';
import { azarDe, ruidoComun } from '../comun/texturas.js';
import { tronco } from './enseres.js';
import { LADO, VIENTO } from './plano.js';

export function lenaYpiedras(K) {
  const { S } = K, az = azarDe('hoguera'), op = { zona: 'campo', fino: 0.5 }; for (let k = 0; k < 12; k++) { const a = (k + 0.3 * az()) / 12 * TAU, e = 0.15 + 0.06 * az(), f = az() * 9; S.pieza(deformar(bola(e * 1.15, e * 0.78, e, 12, 8), (q) => q.multiplyScalar(1 + 0.12 * Math.sin(q.x * 17 + f) * Math.cos(q.z * 14 + f))), { tipo: 'roca', color: ['#5f5268', '#4c4056', '#6b5a70'][k % 3], rugosidad: 0.9 }, { ...op, en: { x: Math.sin(a) * 0.92, y: 0.07, z: Math.cos(a) * 0.92, ry: az() * 6 } }); }
  const leno = (x, y, z, ry, rz, l = 1.15, r = 0.062) => S.pieza(tronco(l, r, az), { tipo: 'madera', color: ['#8a7570', '#6f5a55', '#93827c'][Math.floor(az() * 3)], veta: 'x', rugosidad: 0.85 }, { ...op, fino: 0.35, en: { x, y, z, ry, rz } }); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + 0.2; leno(Math.sin(a) * 0.30, 0.40, Math.cos(a) * 0.30, a - Math.PI / 2, -0.98 + 0.12 * az(), 1.0 + 0.2 * az()); } leno(0.05, 0.10, 0.12, 0.5, 0, 1.2, 0.08); leno(-0.10, 0.12, -0.10, 2.2, 0.03, 1.1, 0.075);
  // la pila de leña, a mano
  for (let k = 0; k < 13; k++) { const f = k < 5 ? 0 : k < 9 ? 1 : k < 12 ? 2 : 3, i = k - [0, 5, 9, 12][f]; leno(5.0 + (i + f * 0.5) * 0.19 * Math.cos(0.8), 0.09 + f * 0.155, -1.9 + (i + f * 0.5) * 0.19 * Math.sin(0.8), 0.8 + Math.PI / 2 + 0.06 * (az() - 0.5), 0, 1.0 + 0.25 * az(), 0.075); }
  S.choque(torno([[0.98, 0], [0.86, 0.35], [0.35, 1.1], [0, 1.2]], 12), {});
}

const FUEGO = (glsl) => ({ vertexShader: 'varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.0)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0); }', fragmentShader: /* glsl */`
varying vec3 vP; uniform sampler2D uRuido; uniform float uF; uniform vec3 uCaja; uniform vec2 uViento;
${glsl}
void main(){
  vec3 o=uCam,d=normalize(vP-uCam); vec3 a=(vec3(-uCaja.x,0.10,-uCaja.x)-o)/(d+vec3(1e-5)),b=(vec3(uCaja.x,uCaja.y,uCaja.x)-o)/(d+vec3(1e-5)); vec3 mi=min(a,b),ma=max(a,b); float t0=max(max(mi.x,mi.y),max(mi.z,0.0)),t1=min(ma.x,min(ma.y,ma.z)); if(t1<=t0||uF<0.01) discard;
  float az=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))),paso=(t1-t0)/15.0,t=t0+paso*az,T=uTiempo; vec3 s=vec3(0.0); float alto=uCaja.y*(0.35+0.65*uF),lv=log2(max(t0,1.0)*0.17);   // el nivel del ruido, por la distancia: dentro del bucle no hay derivadas
  for(int i=uCero;i<15;i++){ vec3 p=o+d*t; t+=paso; float h=(p.y-0.10)/alto; if(h>1.0||h<0.0) continue; vec2 q=p.xz-uViento*h*h*0.42; q+=0.13*h*vec2(sin(T*2.1+p.y*3.3),cos(T*1.7+p.y*2.7)); float r=length(q); if(r>0.95) continue;
    float n=textureLod(uRuido,vec2(q.x*0.62+q.y*0.27,p.y*0.27-T*0.52),max(lv,0.0)).r*0.58+textureLod(uRuido,vec2(q.y*1.05-q.x*0.41+0.37,p.y*0.46-T*0.94),max(lv+0.8,0.0)).r*0.54+textureLod(uRuido,vec2(q.x*2.6+q.y*1.7,p.y*0.95-T*1.75),max(lv+2.1,0.0)).r*0.24;
    float R=0.62*(1.0-0.94*pow(h,0.58))*(0.45+0.55*uF),k=R-r+(n-0.72)*(0.46+1.05*h); k=clamp(k*4.2,0.0,1.0); if(k<=0.0) continue; float c=k*(1.0-0.66*h); vec3 e=mix(vec3(1.0,0.13,0.015),vec3(1.0,0.40,0.07),smoothstep(0.12,0.50,c)); e=mix(e,vec3(1.0,0.60,0.17),smoothstep(0.55,1.0,c)); e=mix(e,vec3(0.30,0.24,0.90),smoothstep(0.08,0.0,h)*0.40); s+=e*k*(0.10+0.90*c*c)*smoothstep(0.0,0.10,h)*smoothstep(1.0,0.66,h); }
  s*=paso*7.6*uF; s=s/(1.0+max(s.r,max(s.g,s.b))*0.21); gl_FragColor=vec4(min(s,vec3(9.0)),1.0); }` });
const BRASAS = (glsl) => ({ vertexShader: 'attribute vec3 aLado; varying vec2 vL; varying float vS,vK; void main(){ vL=aLado.xy; vS=fract(aLado.z); vK=floor(aLado.z)*0.01; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.0); }', fragmentShader: /* glsl */`
varying vec2 vL; varying float vS,vK; uniform sampler2D uRuido; uniform float uF;
${glsl}
void main(){ vec2 p=vL; vec4 a=texture2D(uRuido,p*0.9+vS),b=texture2D(uRuido,p*2.7+0.3+vS); float g=smoothstep(0.30,0.75,a.g*0.6+b.g*0.6),v=0.55+0.45*sin(uTiempo*1.3+a.r*9.0+b.r*5.0),r=length(p); vec3 c=mix(vec3(0.035,0.025,0.035),vec3(0.16,0.13,0.14),b.a)*(uAmbCielo+uAmbSuelo+0.05); float k=(vK>0.0?vK:uF)*(0.25+0.75*g)*v*smoothstep(0.72,0.30,r); c+=mix(vec3(1.0,0.10,0.015),vec3(1.0,0.46,0.10),k)*k*4.2; gl_FragColor=vec4(c,1.0); }` });
const HUMO = (glsl) => ({ vertexShader: `attribute vec3 aSitio; varying vec2 vU; varying vec3 vP; varying float vK; ${glsl} void main(){ vU=uv; vK=aSitio.z; vec3 c=vec3(aSitio.x,0.0,aSitio.y); vec2 l=normalize(vec2(c.z-uCam.z,uCam.x-c.x)+1e-4); float h=vK<0.5?uv.y*27.0+0.9:uv.y*15.0-2.0,w=vK<0.5?(0.35+0.115*h):9.0; vec3 p=c+vec3(l.x,0.0,l.y)*(uv.x-0.5)*2.0*w; p.y=h; if(vK<0.5) p.xz+=vec2(${VIENTO.map((x) => x.toFixed(4)).join(',')})*(h*h*0.012); vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }`, fragmentShader: /* glsl */`
varying vec2 vU; varying vec3 vP; varying float vK; uniform sampler2D uRuido; uniform float uF;
${glsl}
void main(){ float D=distance(uCam,vP); if(vK>0.5){ vec2 q=(vU-vec2(0.5,0.13))*vec2(2.0,2.2); float r=length(q),k=exp(-r*r*7.0)*uF*0.20*smoothstep(22.0,70.0,D)*exp(-D*0.0016); gl_FragColor=vec4(vec3(1.0,0.50,0.20)*k,0.0); return; }
  float x=(vU.x-0.5)*2.0,h=vU.y,t=uTiempo; vec2 q=vec2(x*0.23+0.11*sin(h*7.0-t*0.42),h*1.5-t*0.055); float n=texture2D(uRuido,q).r*0.65+texture2D(uRuido,q*vec2(2.3,2.1)-vec2(0.0,t*0.05)).r*0.5; float a=smoothstep(0.42,0.95,n+0.35-abs(x)*0.75)*smoothstep(1.0,0.45,h)*smoothstep(0.0,0.05,h)*smoothstep(1.0,0.72,abs(x))*uF*0.34*smoothstep(1.5,6.0,D); vec3 c=mix(vec3(0.30,0.26,0.34)*(uAmbCielo*1.5+uSolColor*0.10+0.02),vec3(1.0,0.42,0.15)*0.55*uF,exp(-h*9.0)); gl_FragColor=vec4(c*a,a); }` });

export function crearHoguera(S, K) {
  const { arena, ocaso } = K, U = { ...S.uniformes, uRuido: { value: ruidoComun() }, uF: { value: 0 }, uCaja: { value: V(0.95, 2.05, 0) }, uViento: { value: new THREE.Vector2(...VIENTO) } }, G = new THREE.Group(); G.name = 'hoguera'; const az = azarDe('chispas');
  const suma = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, llama = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.95, 1.9), new THREE.ShaderMaterial({ ...FUEGO(S.glsl), uniforms: U, ...suma, blendDst: THREE.OneFactor })); llama.position.y = 0.10 + 0.975; llama.renderOrder = 14; G.add(llama);
  // las brasas: las del fuego grande van con él; las de los braseros y el horno arden siempre. aLado: sitio dentro del lecho, a escala de la hoguera, y (cien veces la fuerza) + semilla
  const mbr = new THREE.ShaderMaterial({ ...BRASAS(S.glsl), uniforms: U }), lecho = (r, k, s) => { const g = torno([[0.74, 0.0], [0.55, 0.05], [0.25, 0.10], [0, 0.115]].map(([x, y]) => [x * r / 0.74, y * r / 0.74]), r > 0.5 ? 28 : 18), p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { a[i * 3] = p.getX(i) / r * 0.62; a[i * 3 + 1] = p.getZ(i) / r * 0.62; a[i * 3 + 2] = Math.round(k * 100) + s; } g.setAttribute('aLado', new THREE.BufferAttribute(a, 3)); return g; }, br = new THREE.Mesh(lecho(0.74, 0, 0.1), mbr); br.position.y = 0.02; G.add(br);
  (K.brasas || []).forEach((b, i) => { const m = new THREE.Mesh(lecho(b.r, b.k, 0.17 + 0.13 * i).applyMatrix4(b.m), mbr); S.propio(m, { zona: b.zona }); });
  const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1, 1, 14); g.index = p.index; g.setAttribute('position', p.attributes.position); g.setAttribute('uv', p.attributes.uv); const en = []; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const k of [0, 1]) en.push(i * LADO, j * LADO, k); g.setAttribute('aSitio', new THREE.InstancedBufferAttribute(new Float32Array(en), 3)); g.instanceCount = en.length / 3; const humo = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...HUMO(S.glsl), uniforms: U, ...suma, side: THREE.DoubleSide })); humo.frustumCulled = false; humo.renderOrder = 12; G.add(humo); S.propio(G);
  const NCH = S.calidad === 'bajo' ? 14 : 36, ch = S.destellos(NCH, '#ffa24a', { zona: '' }), C = Array.from({ length: NCH }, () => ({ t: az() * 3, v: 0, x: 0, y: -9, z: 0 })), son = S.sonido.fondo({ tipo: 'fuego', fuerza: 0, en: { x: 0, y: 0.5, z: 0 }, alcance: 22 }); let F = 0, meta = 0, vel = 0, tt = 0, sopla = 0; S.luces.poner('fuego', 0, 0);
  const api = {
    objeto: G, uniformes: U, get fuerza() { return F; }, get encendida() { return meta > 0.5; },
    /** Prende (o deja prendida de golpe si seg es 0). */
    enciende(seg = 7) { meta = 1; vel = seg > 0 ? 1 / seg : 99; if (seg <= 0) F = 1; son.fuerza(0.85, Math.max(0.1, seg)); },
    apaga(seg = 4) { meta = 0; vel = seg > 0 ? 1 / seg : 99; if (seg <= 0) F = 0; son.fuerza(0, Math.max(0.1, seg)); },
    /** Un tronco más, o alguien que atiza: sube de golpe y suelta chispas. */
    atiza(k = 1) { sopla = Math.min(1.6, sopla + k); if (F > 0.2) for (let i = 0; i < 10; i++) S.sonido.ruido({ hz: 1400 + 1800 * az(), q: 5, dura: 0.05, fuerza: 0.18 * az(), en: { x: 0, y: 0.6, z: 0 }, retraso: az() * 0.7 }); },
    actualizar(dt) {
      tt += dt; F += Math.sign(meta - F) * Math.min(Math.abs(meta - F), vel * dt); sopla *= Math.exp(-dt * 1.1); const par = 0.86 + 0.09 * Math.sin(tt * 9.1 + 1.7 * Math.sin(tt * 3.7)) + 0.07 * Math.sin(tt * 17.3 + Math.sin(tt * 5.1) * 2), v = F * F * (3 - 2 * F) * (par + 0.35 * sopla); U.uF.value = F * (1 + 0.20 * sopla); S.luces.poner('fuego', v, 0); arena.uniformes.uFuegoP.value.set(0.05 * Math.sin(tt * 7.3), 0.85 + 0.07 * Math.sin(tt * 11.7), 0.05 * Math.cos(tt * 8.1));
      for (let i = 0; i < NCH; i++) { const c = C[i]; c.t -= dt; if (c.t <= 0) { const viva = F > 0.3 && az() < 0.35 + 0.65 * Math.min(1, sopla); c.t = 0.8 + 2.4 * az(); c.v = viva ? 1.1 + 1.6 * az() : 0; c.d = c.t; c.x = (az() - 0.5) * 0.5; c.z = (az() - 0.5) * 0.5; c.y = viva ? 0.5 : -9; c.f = az() * 9; } if (c.v > 0) { c.y += c.v * dt; c.x += (VIENTO[0] * 0.35 + 0.55 * Math.sin(tt * 3 + c.f)) * dt; c.z += (VIENTO[1] * 0.35 + 0.55 * Math.cos(tt * 2.6 + c.f)) * dt; } const k = c.v > 0 ? Math.min(1, c.t / c.d * 1.6) : 0; ch.pon(i, { x: c.x, y: c.y, z: c.z, tam: 0.028, k: k * (0.6 + 0.4 * Math.sin(tt * 23 + c.f)) * 3 * F }); }
    },
  }; return api;
}

// La otra mitad de la casa de la Cometa, que es la que vuela: una raya de tela con cara de estar a gusto, un farol en la panza y ocho en la cola. Baja por su hilo hasta el carrete.
//   const c = crearCometa(S, K);   c.suelta()   le da hilo: sube, tira y se le va pasando     c.pos     c.actualizar(dt)
import * as THREE from 'three';
import { V, TAU, torno, tope } from '../comun/formas.js';
import { VIENTO } from './plano.js';
import { lucesDe, GLSL_NOCHE } from './noche.js';

const LARGO = 31, ALZA = 1.09, TAM = 1.65, COLA = 26, PASO = 0.46, HILO = 44, FAROLES = 9, NT = HILO + 3 + COLA + 18 + 7;

// La forma se calcula en la tarjeta: el ala, el arco de las varas, el aleteo y el temblor del borde de atrás.
const RAYA = /* glsl */`
uniform float uT,uBrio;
vec3 raya(vec2 q){ float s=abs(q.x),zl=1.58-1.22*pow(s+1e-4,1.55)+0.20*exp(-pow((s-0.16)/0.055,2.0))-0.12*exp(-pow(s/0.075,2.0)),zt=-1.30+1.52*pow(s+1e-4,0.60),z=mix(zl,zt,q.y);
  float y=0.40*s*s+0.13*sin(3.1416*q.y)*sin(3.1416*min(s*1.15,1.0)); y+=0.24*pow(s+1e-4,1.6)*sin(uT*1.9-s*1.7-q.y*0.9)*(0.75+uBrio); y+=0.030*sin(uT*8.6+q.x*7.0-q.y*8.0)*(0.25+s)*q.y*(1.0+1.5*uBrio); return vec3(1.95*q.x,y,z); }`;
const V_CUERPO = (glsl) => /* glsl */`
${GLSL_NOCHE(glsl)}
${RAYA}
varying vec2 vQ; varying vec3 vW,vN,vL;
void main(){ vec2 q=position.xy; vec3 p=raya(q),a=raya(q+vec2(0.02,0.0))-raya(q-vec2(0.02,0.0)),b=raya(q+vec2(0.0,0.02))-raya(q-vec2(0.0,0.02)); vQ=q; vL=p; vN=normalize(mat3(modelMatrix)*cross(b,a)); vec4 w=modelMatrix*vec4(p,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const F_CUERPO = (glsl) => /* glsl */`
${GLSL_NOCHE(glsl)}
varying vec2 vQ; varying vec3 vW,vN,vL; uniform float uVelo; uniform vec3 uPanza;
float raya1(float d, float a, float f){ return 1.0-smoothstep(a-f,a+f,abs(d)); }
void main(){ if(uVelo<0.004) discard; float s=abs(vQ.x),v=vQ.y; vec2 p=vL.xz; float f=max(fwidth(p.x)+fwidth(p.y),0.004)*0.6;
  // tela: crema en la panza, verde oliva en las alas, un borde granate con dientes
  vec3 crema=vec3(0.90,0.73,0.42),oliva=vec3(0.27,0.33,0.075),grana=vec3(0.27,0.032,0.075),tinta=vec3(0.055,0.022,0.045);
  float ala=smoothstep(0.30,0.33,s+0.10*sin(v*6.0)),paso=0.125,dt=fract(s/paso); vec3 c=mix(crema,oliva,ala); float di=abs(dt-0.5)*2.0; c=mix(c,grana,smoothstep(-0.02,0.02,v-0.86+0.13*di)); c=mix(c,crema,smoothstep(-0.015,0.015,v-0.955)*ala);
  vec2 e=vec2(fract(s*4.6+0.5*floor(v*4.0)+0.3)-0.5,fract(v*4.0)-0.5); float es=abs(e.x)+abs(e.y)+2.4*min(abs(e.x),abs(e.y)),fe=max(f*3.0,0.03); c=mix(c,crema*0.95,(1.0-smoothstep(0.24-fe,0.24+fe,es))*ala*step(v,0.75)*step(s,0.88)); c=mix(c,grana,(1.0-smoothstep(0.085-fe,0.085+fe,es))*ala*step(v,0.75)*step(s,0.88));
  // la cara, que en las rayas va por debajo: dos ojos, la boca y las branquias
  vec2 o=vec2(abs(p.x)-0.34,p.y-0.98); float d=length(o); c=mix(c,tinta,1.0-smoothstep(0.105-f,0.105+f,d)); c=mix(c,crema,1.0-smoothstep(0.036-f,0.036+f,length(o-vec2(-0.028,0.034)))); c=mix(c,grana,raya1(d-0.135,0.014,f));
  float b=p.y-0.70-0.62*p.x*p.x; c=mix(c,tinta,raya1(b,0.018,f)*(1.0-smoothstep(0.25-f,0.25+f,abs(p.x)))); for(int i=0;i<4;i++){ float k=float(i); vec2 g=vec2(abs(p.x)-0.30+0.035*k,p.y-0.36+0.135*k); c=mix(c,grana,raya1(g.y+0.25*g.x,0.013,f)*(1.0-smoothstep(0.10-f,0.10+f,abs(g.x)))); }
  // las varas, que se adivinan por detrás
  float va=max(raya1(p.x,0.020,f),raya1(p.y-0.42+0.30*s*s,0.020,f));
  vec3 n=normalize(vN),V=normalize(uCam-vW); if(dot(n,V)<0.0) n=-n; vec3 l=vec3(0.0,-0.62,0.10)-vL; float d2=dot(l,l); vec3 lo=vN*0.0; float ca=step(0.0,dot(vN,V));
  // el farol de la panza alumbra la tela por debajo; por arriba se ve pasar
  vec3 far=uPanza*pow(0.62/sqrt(d2),1.0)/(0.22+d2)*mix(1.0,0.42,ca);
  vec3 luz=luzNoche(vW,n,1.0)+0.50*luzNoche(vW,-n,1.0)*(0.4+0.6*c)+far; float gr=0.93+0.07*sin(p.x*210.0)*sin(p.y*210.0)*exp(-f*60.0); gl_FragColor=vec4(min(c*(1.0-0.62*va)*luz*gr,vec3(48.0))*uVelo,uVelo); }`;
const V_TRAZO = (glsl) => /* glsl */`
${GLSL_NOCHE(glsl)}
attribute vec4 aA,aB; attribute vec4 aC; varying vec4 vC; varying vec3 vW; varying float vX,vA; uniform float uPx;
void main(){ float t=position.y; vec3 p=mix(aA.xyz,aB.xyz,t),d=aB.xyz-aA.xyz,f=uCam-p; float l=length(f); vec3 r=cross(d,f); r/=max(length(r),1e-5); float w=mix(aA.w,aB.w,t),m=l*uPx*2.0/projectionMatrix[1][1]*0.62*aC.w,q=max(w,m); vA=aC.w>0.5?max(w/q,0.34):1.0; p+=r*position.x*q; vX=position.x; vC=aC; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }`;
const F_TRAZO = (glsl) => /* glsl */`
${GLSL_NOCHE(glsl)}
varying vec4 vC; varying vec3 vW; varying float vX,vA; uniform float uVelo;
void main(){ float a=uVelo*vA; if(a<0.004) discard; vec3 V=normalize(uCam-vW); gl_FragColor=vec4(vC.rgb*(luzNoche(vW,V,1.0)*0.7+luzNoche(vW,-V,1.0)*0.5)*a,a); }`;
const V_FAROL = (glsl) => /* glsl */`
${GLSL_NOCHE(glsl)}
attribute vec4 aP; varying vec3 vN,vW; varying float vH; void main(){ float g=aP.w; vec3 p=position*(g<0.0?2.3:1.35); g=abs(g); float s=sin(g),c=cos(g); p.xy=vec2(p.x*c-p.y*s,p.x*s+p.y*c); vH=position.y; vN=normal; vW=p+aP.xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.0); }`;
const F_FAROL = (glsl) => /* glsl */`
${GLSL_NOCHE(glsl)}
varying vec3 vN,vW; varying float vH; uniform float uVelo;
void main(){ if(uVelo<0.004) discard; vec3 V=normalize(uCam-vW); float t=clamp(-vH/0.23,0.0,1.0),m=sin(3.1416*t),k=smoothstep(0.02,0.06,t)*smoothstep(0.98,0.94,t),e=pow(max(dot(normalize(vN),V),0.0)+1e-4,0.6); vec3 c=mix(vec3(0.95,0.26,0.055),vec3(1.0,0.60,0.24),m*e)*(0.55+1.15*m*e)*k+vec3(0.05,0.022,0.018)*luzNoche(vW,normalize(vN),1.0)*(1.0-k)*4.0; c*=1.0-0.35*pow(abs(cos(t*18.85)),14.0); gl_FragColor=vec4(c*uVelo,uVelo); }`;

export function crearCometa(S, K) {
  const { arena } = K, ancla = K.sitios.carrete.clone().add(V(0, 0.03, 0)), az = S.azar('cometa'), U = { ...S.uniformes, ...lucesDe(arena), uT: { value: 0 }, uBrio: { value: 0 }, uVelo: { value: 1 }, uPx: { value: 1 / 700 }, uPanza: { value: new THREE.Vector3(1.0, 0.50, 0.19).multiplyScalar(0.95) } };
  const suelto = { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: U }, G = new THREE.Group(); G.name = 'cometa';
  // — la raya —
  const nu = 40, nv = 12, p = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) p.push(i / nu * 2 - 1, j / nv, 0); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ix.push(a, c, b, b, c, d); }
  const gr = new THREE.BufferGeometry(); gr.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); gr.setIndex(ix); const cuerpo = new THREE.Mesh(gr, new THREE.ShaderMaterial({ vertexShader: V_CUERPO(S.glsl), fragmentShader: F_CUERPO(S.glsl), side: THREE.DoubleSide, ...suelto })); cuerpo.matrixAutoUpdate = false; cuerpo.renderOrder = 4;
  // — el hilo, las bridas, la cola con sus lazos y los banderines: trazos entre dos puntos, que nunca se quedan en menos de un píxel —
  const gt = new THREE.InstancedBufferGeometry(); gt.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); gt.setIndex([0, 1, 2, 0, 2, 3]); gt.instanceCount = NT; const A = new Float32Array(NT * 4), B = new Float32Array(NT * 4), C = new Float32Array(NT * 4), at = (n, a) => { const q = new THREE.InstancedBufferAttribute(a, 4); if (n !== 'aC') q.setUsage(THREE.DynamicDrawUsage); gt.setAttribute(n, q); return q; }, aA = at('aA', A), aB = at('aB', B); at('aC', C);
  const color = (i, h, fino) => { const c = new THREE.Color(h); C.set([c.r, c.g, c.b, fino ? 1 : 0], i * 4); }, pon = (i, a, b, wa, wb = wa) => { A[i * 4] = a.x; A[i * 4 + 1] = a.y; A[i * 4 + 2] = a.z; A[i * 4 + 3] = wa; B[i * 4] = b.x; B[i * 4 + 1] = b.y; B[i * 4 + 2] = b.z; B[i * 4 + 3] = wb; };
  const I = { hilo: 0, brida: HILO, cola: HILO + 3, lazo: HILO + 3 + COLA, bandera: HILO + 3 + COLA + 18 }, TONOS = ['#c9506a', '#e6b45a', '#3f8a7c', '#f0dcb0', '#5a6fc0']; for (let i = 0; i < HILO + 3 + COLA; i++) color(i, '#e9d9b4', true); for (let i = 0; i < 18; i++) color(I.lazo + i, TONOS[(i >> 1) % 5], false); for (let i = 0; i < 7; i++) color(I.bandera + i, TONOS[(i * 2 + 1) % 5], false);
  const trazos = new THREE.Mesh(gt, new THREE.ShaderMaterial({ vertexShader: V_TRAZO(S.glsl), fragmentShader: F_TRAZO(S.glsl), side: THREE.DoubleSide, ...suelto, depthWrite: false })); trazos.renderOrder = 5;
  // — los faroles —
  const lz = torno([[0, -0.235], [0.050, -0.232], [0.052, -0.222], [0.088, -0.175], [0.098, -0.120], [0.088, -0.062], [0.052, -0.014], [0.050, -0.003], [0, 0]], 12), gf = new THREE.InstancedBufferGeometry(); gf.setAttribute('position', lz.attributes.position); gf.setAttribute('normal', lz.attributes.normal); gf.setIndex(lz.index); gf.instanceCount = FAROLES; const P = new Float32Array(FAROLES * 4), aP = new THREE.InstancedBufferAttribute(P, 4).setUsage(THREE.DynamicDrawUsage); gf.setAttribute('aP', aP); const faroles = new THREE.Mesh(gf, new THREE.ShaderMaterial({ vertexShader: V_FAROL(S.glsl), fragmentShader: F_FAROL(S.glsl), ...suelto })); faroles.renderOrder = 4;
  for (const o of [cuerpo, trazos, faroles]) { o.frustumCulled = false; G.add(o); } G.alto = (h) => { U.uPx.value = 1 / Math.max(200, h); }; S.propio(G, { zona: '' }); const brillo = S.destellos(FAROLES, '#ff9a45', { zona: '' });
  // — el vuelo —
  const T = Array.from({ length: COLA + 1 }, () => V()), O = T.map(() => V()), m = new THREE.Matrix4(), X = V(), Y = V(), Z = V(), q = V(), r = V(), w = V(VIENTO[0], 0, VIENTO[1]), aire = V(), brida = V(), base = V(), pos = V(), antes = V(); let t = 40 * az(), extra = 0, meta = 0, brio = 0, resto = 0, listo = false;
  const local = (x, y, z, o) => o.set(x, y, z).applyMatrix4(m), hiloEn = (k, o) => { o.copy(ancla).lerp(brida, k); const c = 4 * k * (1 - k); o.y -= (1.5 + 0.25 * Math.sin(t * 0.7)) * c; const v = 0.05 * Math.sin(k * 40 - t * 9) * c * (0.4 + 2 * brio); o.x += VIENTO[0] * 0.8 * c - VIENTO[1] * v; o.z += VIENTO[1] * 0.8 * c + VIENTO[0] * v; return o; };
  const situa = () => {
    const ps = 0.17 * Math.sin(t * 0.31) + 0.075 * Math.sin(t * 0.83 + 1), dps = 0.0527 * Math.cos(t * 0.31) + 0.062 * Math.cos(t * 0.83 + 1), al = ALZA + 0.055 * Math.sin(t * 0.43) + 0.022 * Math.sin(t * 1.21) - 0.10 * brio * Math.sin(t * 2.4), L = LARGO + extra, c = Math.cos(al) * L, s = Math.sin(ps), k = Math.cos(ps), wx = VIENTO[0] * k - VIENTO[1] * s, wz = VIENTO[1] * k + VIENTO[0] * s;
    pos.set(ancla.x + wx * c, ancla.y + Math.sin(al) * L, ancla.z + wz * c); const at = 0.52 + 0.07 * Math.sin(t * 0.9) + 0.12 * brio, ro = tope(-dps * 3.6, -0.5, 0.5) + 0.05 * Math.sin(t * 1.3);
    Z.set(-wx * Math.cos(at), Math.sin(at), -wz * Math.cos(at)); Y.set(wx * Math.sin(at), Math.cos(at), wz * Math.sin(at)); X.crossVectors(Y, Z); q.copy(X).multiplyScalar(Math.cos(ro)).addScaledVector(Y, Math.sin(ro)); Y.multiplyScalar(Math.cos(ro)).addScaledVector(X, -Math.sin(ro)); X.copy(q); m.makeBasis(X, Y, Z).setPosition(pos); q.set(TAM, TAM, TAM); m.scale(q); local(0, -1.05, 0.30, brida); local(0, 0.02, -1.30, base);
  };
  const cola = (dt) => { aire.copy(w).multiplyScalar(5.2); T[0].copy(base); O[0].copy(base); for (let i = 1; i <= COLA; i++) { const p = T[i], o = O[i]; q.copy(p).sub(o); o.copy(p); r.copy(q).divideScalar(dt).multiplyScalar(-1).add(aire); r.x += -VIENTO[1] * 2.6 * Math.sin(t * 2.1 - i * 0.42) ; r.z += VIENTO[0] * 2.6 * Math.sin(t * 2.1 - i * 0.42); r.y += 1.3 * Math.sin(t * 1.4 - i * 0.30); const pesa = i % 3 === 0 ? 1.6 : 1; p.add(q).addScaledVector(r, 1.9 / pesa * dt * dt); p.y -= 5.4 * dt * dt; } for (let k = 0; k < 4; k++) for (let i = 1; i <= COLA; i++) { q.copy(T[i]).sub(T[i - 1]); const l = q.length() || 1e-4, e = (l - PASO) / l; if (i === 1) T[1].addScaledVector(q, -e); else { T[i].addScaledVector(q, -e * 0.5); T[i - 1].addScaledVector(q, e * 0.5); } } };
  const api = {
    objeto: G, pos, ancla,
    /** Le da hilo: cinco metros más, con su tirón. Luego lo recoge sola. */
    suelta() { meta = Math.min(15, meta + 5); brio = Math.min(1.5, brio + 1); },
    actualizar(dt) {
      const cam = S.camara.position, lejos = Math.hypot(cam.x - pos.x, cam.y - pos.y, cam.z - pos.z), velo = listo ? 1 - tope((lejos - 92) / 40) ** 1 : 1; U.uVelo.value = velo * velo * (3 - 2 * velo); G.visible = velo > 0.003; if (!G.visible && listo) { t += dt; for (let i = 0; i < FAROLES; i++) brillo.pon(i, { k: 0 }); resto = 0; return; }
      extra += (meta - extra) * Math.min(1, dt * 1.1); meta = Math.max(0, meta - dt * 0.22); brio *= Math.exp(-dt * 0.55); if (!listo) { situa(); for (let i = 0; i <= COLA; i++) { T[i].copy(base).addScaledVector(w, i * PASO * 0.9); T[i].y -= i * PASO * 0.42; O[i].copy(T[i]); } for (let i = 0; i < 90; i++) { t += 1 / 60; situa(); cola(1 / 60); } listo = true; }
      resto = Math.min(0.1, resto + dt); while (resto >= 1 / 60) { resto -= 1 / 60; t += 1 / 60; situa(); cola(1 / 60); } if (antes.distanceTo(base) > 4) { antes.copy(base); }
      U.uT.value = t; U.uBrio.value = brio; cuerpo.matrix.copy(m); cuerpo.matrixWorldNeedsUpdate = true;
      const a = X.clone(), b = Y.clone(); hiloEn(0, a); for (let i = 0; i < HILO; i++) { hiloEn((i + 1) / HILO, b); pon(I.hilo + i, a, b, 0.0038); a.copy(b); } local(0, 0.05, 0.95, a); pon(I.brida, brida, a, 0.003); for (const l of [-1, 1]) { local(l * 0.62, 0.12, 0.10, a); pon(I.brida + (l > 0 ? 1 : 2), brida, a, 0.003); }
      for (let i = 0; i < COLA; i++) pon(I.cola + i, T[i], T[i + 1], 0.0055);
      for (let k = 0; k < 9; k++) { const i = Math.min(COLA - 1, 2 + k * 3 - (k > 7 ? 1 : 0)), g = 0.5 * Math.sin(t * 3 + k); q.set(VIENTO[1], 0.25 + 0.5 * g, -VIENTO[0]).normalize(); for (const l of [0, 1]) { a.copy(T[i]); b.copy(T[i]).addScaledVector(q, l ? 0.27 : -0.27).addScaledVector(w, 0.09); pon(I.lazo + k * 2 + l, a, b, 0.016, 0.085); } }
      for (let k = 0; k < 7; k++) { hiloEn(0.16 + k * 0.125, a); b.copy(a).addScaledVector(w, 0.62); b.y += 0.10 * Math.sin(t * 6 + k * 2) - 0.06; b.x += -VIENTO[1] * 0.10 * Math.sin(t * 5 + k); b.z += VIENTO[0] * 0.10 * Math.sin(t * 5 + k); pon(I.bandera + k, a, b, 0.14, 0.004); } aA.needsUpdate = aB.needsUpdate = true;
      const kf = U.uVelo.value * (0.55 + 0.45 * tope((K.ocaso?.hora ?? 0) * 1.6)); for (let i = 0; i < FAROLES; i++) { if (!i) local(0, -0.36, 0.10, a); else a.copy(T[Math.min(COLA, 1 + i * 3)]); const g = (0.10 + 0.10 * Math.sin(t * 2.3 + i * 1.7)) * (i ? 1 : -1); P[i * 4] = a.x; P[i * 4 + 1] = a.y; P[i * 4 + 2] = a.z; P[i * 4 + 3] = i ? Math.abs(g) + 0.001 : -Math.abs(g) - 0.001; brillo.pon(i, { x: a.x, y: a.y - (i ? 0.16 : 0.27), z: a.z, tam: i ? 0.80 : 1.35, k: (i ? 0.8 : 1.1) * kf * (0.9 + 0.1 * Math.sin(t * 7 + i * 2.6)) }); } aP.needsUpdate = true;
    },
  }; return api;
}

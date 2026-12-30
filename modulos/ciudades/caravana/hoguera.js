// La hoguera: piedras, madera de deriva, brasas, llamas con volumen, chispas y humo. Se enciende una vez, la enciende quien ha llegado el último, y con ella cambia la hora.
// El humo y su resplandor se dibujan también en las copias vecinas del mundo: desde las dunas se ven otras hogueras, y todas son esta.
import * as THREE from 'three';
import { V, TAU, bola, deformar, matriz, mover, tubo, disco, torno, pinta, suave } from '../comun/formas.js';
import { azarDe, ruidoComun } from '../comun/texturas.js';
import { tronco } from './enseres.js';
import { LADO, VIENTO } from './plano.js';

/** Los troncos que arden, que tapan la llama de detrás: siete apoyados y dos tumbados. */
const LENOS = 9;
export function lenaYpiedras(K) {
  const { S } = K, az = azarDe('hoguera'), op = { zona: 'campo', fino: 0.5 }; for (let k = 0; k < 12; k++) { const a = (k + 0.3 * az()) / 12 * TAU, e = 0.15 + 0.06 * az(), f = az() * 9; S.pieza(deformar(bola(e * 1.15, e * 0.78, e, 12, 8), (q) => q.multiplyScalar(1 + 0.12 * Math.sin(q.x * 17 + f) * Math.cos(q.z * 14 + f))), { tipo: 'roca', color: ['#5f5268', '#4c4056', '#6b5a70'][k % 3], rugosidad: 0.9 }, { ...op, en: { x: Math.sin(a) * 0.92, y: 0.07, z: Math.cos(a) * 0.92, ry: az() * 6 } }); }
  K.lenos = []; const leno = (x, y, z, ry, rz, l = 1.15, r = 0.062) => { if (K.lenos.length < LENOS * 2) { const m = matriz({ x, y, z, ry, rz }), a = V(-l / 2, 0, 0).applyMatrix4(m), b = V(l / 2, 0, 0).applyMatrix4(m); K.lenos.push(new THREE.Vector4(a.x, a.y, a.z, r * 0.96), new THREE.Vector4(b.x, b.y, b.z, 0)); }
    // los que arden, negros por donde les da el fuego
    const arde = K.lenos.length <= LENOS * 2 && !(K.ardidos >= LENOS); if (arde) K.ardidos = (K.ardidos || 0) + 1; const g = tronco(l, r, az, arde ? 10 : 6), c = ['#8a7570', '#6f5a55', '#93827c'][Math.floor(az() * 3)]; if (!arde) return void S.pieza(g, { tipo: 'madera', color: c, veta: 'x', rugosidad: 0.85 }, { ...op, fino: 0.35, en: { x, y, z, ry, rz } });
    const C = new THREE.Color(c), N = new THREE.Color('#120c0a'), Q = new THREE.Color(), pie = Math.abs(rz) > 0.5; S.pieza(pinta(g, (x, y, z) => { const u = -x / l * 2 + 0.13 * Math.sin(y * 60 + z * 41 + l * 9); return Q.copy(C).lerp(N, 0.95 * (pie ? Math.max(suave(-0.25, 0.45, u), 0.75 * (1 - suave(-0.95, -0.62, u))) : 1 - suave(0.35, 0.85, Math.abs(u)))); }), { tipo: 'madera', color: '#ffffff', veta: 'x', rugosidad: 0.92 }, { ...op, fino: 20, en: { x, y, z, ry, rz } }); };
  for (let k = 0; k < 7; k++) { const a = k / 7 * TAU + 0.2; leno(Math.sin(a) * 0.30, 0.40, Math.cos(a) * 0.30, a - Math.PI / 2, -0.98 + 0.12 * az(), 1.0 + 0.2 * az()); } leno(0.05, 0.10, 0.12, 0.5, 0, 1.2, 0.08); leno(-0.10, 0.12, -0.10, 2.2, 0.03, 1.1, 0.075);
  // la pila de leña, a mano
  for (let k = 0; k < 13; k++) { const f = k < 5 ? 0 : k < 9 ? 1 : k < 12 ? 2 : 3, i = k - [0, 5, 9, 12][f]; leno(5.0 + (i + f * 0.5) * 0.19 * Math.cos(0.8), 0.09 + f * 0.155, -1.9 + (i + f * 0.5) * 0.19 * Math.sin(0.8), 0.8 + Math.PI / 2 + 0.06 * (az() - 0.5), 0, 1.0 + 0.25 * az(), 0.075); }
  S.choque(torno([[0.98, 0], [0.86, 0.35], [0.35, 1.1], [0, 1.2]], 12), {});
}

// Las llamas: unas cuantas cortinas de fuego, una detrás de otra, siempre de cara a quien mira. En cada una se dibujan lenguas de borde limpio, y como cada cortina lleva su ritmo se cruzan y se tapan. Los troncos de delante se calculan aquí mismo y las cortan.
const FUEGO = (glsl, capas) => ({ vertexShader: 'varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.0)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.0); }', fragmentShader: /* glsl */`
varying vec3 vP; uniform sampler2D uRuido; uniform float uF; uniform vec3 uCaja; uniform vec2 uViento; uniform vec4 uLenos[${LENOS * 2}];
${glsl}
float tronco(vec3 o,vec3 d,vec3 a,vec3 b,float r){ vec3 ba=b-a,oa=o-a; float bb=dot(ba,ba),bd=dot(ba,d),bo=dot(ba,oa),A=bb-bd*bd,B=bb*dot(d,oa)-bo*bd,C=bb*dot(oa,oa)-bo*bo-r*r*bb,h=B*B-A*C; if(h<0.0) return 1e6; float t=(-B-sqrt(h))/max(A,1e-5),y=bo+t*bd; return t>0.0&&y>0.0&&y<bb?t:1e6; }
void main(){
  if(uF<0.01) discard; vec3 o=uCam,d=normalize(vP-uCam); vec2 n=normalize(o.xz+vec2(1e-4)),l=vec2(-n.y,n.x); float dn=dot(d.xz,n),T=uTiempo,tope=1e6; if(dn>-0.02) discard;
  for(int i=uCero;i<${LENOS};i++) tope=min(tope,tronco(o,d,uLenos[i*2].xyz,uLenos[i*2+1].xyz,uLenos[i*2].w));
  float lv=log2(max(length(o)-0.5,1.0)*0.20); vec3 s=vec3(0.0); float tapa=0.0;
  for(int i=uCero;i<${capas};i++){ float k=(float(i)+0.5)/${capas.toFixed(1)}*2.0-1.0,t=(dot(n,o.xz)+k*0.30)/-dn; if(t<0.05||t>tope) continue; vec3 p=o+d*t; float y=p.y-0.05; if(y<0.0||y>2.1) continue;
    float f=float(i)*1.618,H=(1.62-0.75*k*k+0.16*sin(T*1.7+f*2.0))*(0.35+0.65*uF),h=y/H; if(h>1.25) continue;
    float x=dot(p.xz-uViento*h*h*0.34,l)+k*0.06; x+=(textureLod(uRuido,vec2(f*0.31,y*0.21-T*0.36),max(lv,0.0)).r-0.5)*0.85*h; float W=0.44*(0.45+0.55*uF)*(1.0-0.62*h)*(1.0-0.30*abs(k)),q=x/W;
    float a=textureLod(uRuido,vec2(x*0.92+f,y*0.30-T*0.60),max(lv,0.0)).r,b=textureLod(uRuido,vec2(x*1.95+f*2.3,y*0.62-T*1.22),max(lv+0.9,0.0)).r,v=textureLod(uRuido,vec2(x*1.30-f,y*0.40-T*0.86),max(lv+0.4,0.0)).g;
    float fu=1.0-q*q-h*1.05+((a*0.62+b*0.46)-0.56)*(0.55+2.3*h),e=smoothstep(0.0,0.20,fu)*smoothstep(0.0,0.14,h)*smoothstep(1.24,0.92,h)*smoothstep(2.08,1.72,y)*smoothstep(0.0,0.20,tope-t); if(e<=0.0) continue; float c=clamp(fu*0.85,0.0,1.0)*(0.55+0.75*v);
    vec3 col=mix(vec3(1.0,0.16,0.015),vec3(1.0,0.36,0.045),smoothstep(0.05,0.35,c)); col=mix(col,vec3(1.0,0.62,0.17),smoothstep(0.30,0.85,c)); s+=(1.0-tapa*0.6)*e*col*(0.50+1.9*c)*(1.0-0.30*h)*(0.62+0.38*smoothstep(0.0,0.45,h)); tapa=max(tapa,e*(0.35+0.5*c)); }
  s*=0.72*uF; gl_FragColor=vec4(min(s,vec3(9.0)),tapa*0.62*min(uF,1.0)); }` });
const BRASAS = (glsl) => ({ vertexShader: 'attribute vec3 aLado; varying vec2 vL; varying float vS,vK; void main(){ vL=aLado.xy; vS=fract(aLado.z); vK=floor(aLado.z)*0.01; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.0); }', fragmentShader: /* glsl */`
varying vec2 vL; varying float vS,vK; uniform sampler2D uRuido; uniform float uF;
${glsl}
void main(){ vec2 p=vL; vec4 a=texture2D(uRuido,p*0.9+vS),b=texture2D(uRuido,p*2.7+0.3+vS); float g=smoothstep(0.30,0.75,a.g*0.6+b.g*0.6),v=0.55+0.45*sin(uTiempo*1.3+a.r*9.0+b.r*5.0),r=length(p); vec3 c=mix(vec3(0.035,0.025,0.035),vec3(0.16,0.13,0.14),b.a)*(uAmbCielo+uAmbSuelo+0.05); float k=(vK>0.0?vK:uF)*(0.25+0.75*g)*v*smoothstep(0.72,0.30,r); c+=mix(vec3(1.0,0.10,0.015),vec3(1.0,0.46,0.10),k)*k*4.2; gl_FragColor=vec4(c,1.0); }` });
const HUMO = (glsl) => ({ vertexShader: `attribute vec3 aSitio; varying vec2 vU; varying vec3 vP; varying float vK; ${glsl} void main(){ vU=uv; vK=aSitio.z; vec3 c=vec3(aSitio.x,0.0,aSitio.y); vec2 l=normalize(vec2(c.z-uCam.z,uCam.x-c.x)+1e-4); float h=vK<0.5?uv.y*27.0+0.9:uv.y*15.0-2.0,w=vK<0.5?(0.35+0.115*h)*1.8:9.0; vec3 p=c+vec3(l.x,0.0,l.y)*(uv.x-0.5)*2.0*w; p.y=h; if(vK<0.5) p.xz+=vec2(${VIENTO.map((x) => x.toFixed(4)).join(',')})*(h*h*0.012); vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.0); }`, fragmentShader: /* glsl */`
varying vec2 vU; varying vec3 vP; varying float vK; uniform sampler2D uRuido; uniform float uF;
${glsl}
void main(){ float D=distance(uCam,vP); if(vK>0.5){ vec2 q=(vU-vec2(0.5,0.13))*vec2(2.0,2.2); float r=length(q),k=exp(-r*r*7.0)*uF*0.20*smoothstep(22.0,70.0,D)*exp(-D*0.0016); gl_FragColor=vec4(vec3(1.0,0.50,0.20)*k,0.0); return; }
  float x=(vU.x-0.5)*2.0,h=vU.y,t=uTiempo,b=pow(1.0-x*x,2.0); x+=(0.30*sin(h*13.0-t*0.50)+0.16*sin(h*29.0-t*0.95+1.7))*smoothstep(0.02,0.30,h); vec2 q=vec2(x*0.34+0.2,h*2.3-t*0.070); float n=textureLod(uRuido,q,1.0).r*0.62+textureLod(uRuido,q*vec2(2.6,2.4)+vec2(0.31,-t*0.055),1.0).r*0.42,r=x*1.75,a=smoothstep(0.40,0.86,n+0.34*(1.0-r*r)-0.10)*exp(-r*r*1.1)*b*smoothstep(1.0,0.35,h)*smoothstep(0.0,0.06,h)*uF*0.46*smoothstep(1.5,6.0,D); vec3 c=mix(vec3(0.30,0.26,0.34)*(uAmbCielo*1.5+uSolColor*0.10+0.02),vec3(1.0,0.42,0.15)*0.50*uF,exp(-h*10.0))*(0.65+0.7*n); gl_FragColor=vec4(c*a,a); }` });

export function crearHoguera(S, K) {
  const { arena, ocaso } = K, U = { ...S.uniformes, uRuido: { value: ruidoComun() }, uF: { value: 0 }, uCaja: { value: V(0.95, 2.15, 0) }, uLenos: { value: K.lenos?.length === LENOS * 2 ? K.lenos : Array.from({ length: LENOS * 2 }, () => new THREE.Vector4(0, -9, 0, 0)) }, uViento: { value: new THREE.Vector2(...VIENTO) } }, G = new THREE.Group(); G.name = 'hoguera'; const az = azarDe('chispas');
  const suma = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }, caja = new THREE.BoxGeometry(1.9, 2.11, 1.9), llama = new THREE.Mesh(caja, new THREE.ShaderMaterial({ ...FUEGO(S.glsl, S.calidad === 'bajo' ? 4 : 7), uniforms: U, ...suma })); { const p = caja.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 0) p.setXYZ(i, p.getX(i) * 0.75, p.getY(i), p.getZ(i) * 0.75); }   // por abajo cabe entre las piedras, y así las de delante la tapan
  llama.position.y = 0.04 + 1.055; llama.renderOrder = 14; G.add(llama);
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

// Luz que no es de nada: halos, haces, vaho, bocas que se encienden y chispas. Todo en una malla y un programa.
// Y las redes de luz que el agua pinta en los techos, con otro.
//
//   const b = crearBrillos(S, [{ tipo: 'halo', x, y, z, tam: 0.6, color: '#ffd499', fuerza: 1 }, …]);  S.propio(b.objeto);
//   b.poner(i, 0..1)   sube o baja uno
//   entre: [y0, y1]    un haz o un vaho se apaga poco a poco al acercarse a esas alturas: sin eso, el agua o un techo lo cortan con una raya
import * as THREE from 'three';
import { ruidoComun } from './comun/texturas.js';
const C = (h) => (h?.isColor ? h : new THREE.Color(h));
const TIPO = { halo: 0, haz: 1, vaho: 2, boca: 3, chispa: 4 };

const V_B = /* glsl */`
attribute vec3 aPos,aCol,aDir; attribute vec4 aDat; attribute float aK; attribute vec2 aEntre; varying vec2 vQ,vE; varying vec3 vC,vP; varying vec4 vD; uniform float uTiempo; uniform vec3 uCam;
void main(){ vec3 c=aPos; vec2 q=position.xy; float tp=aDat.x; vec2 t=aDat.yz; vec3 f=normalize(uCam-c+vec3(1e-4)),r=normalize(cross(vec3(0.0,1.0,0.0),f)),u=cross(f,r); float k=aK,vida=0.0;
  if(tp>0.5&&tp<1.5){ u=normalize(aDir); r=normalize(cross(u,f)); c+=u*t.y*0.5; }
  else if(tp>1.5&&tp<2.5){ vida=fract(uTiempo*0.11+aDat.w); c+=aDir*vida+vec3(sin(aDat.w*40.0+uTiempo*0.21),0.0,cos(aDat.w*31.0+uTiempo*0.17))*vida*t.x*0.4; t*=0.35+1.25*vida; k*=smoothstep(0.0,0.18,vida)*smoothstep(1.0,0.45,vida); float g=aDat.w*6.28+vida*0.7; q=vec2(q.x*cos(g)-q.y*sin(g),q.x*sin(g)+q.y*cos(g)); }
  else if(tp>2.5&&tp<3.5){ vec3 d=normalize(aDir); r=normalize(cross(abs(d.y)>0.9?vec3(1.0,0.0,0.0):vec3(0.0,1.0,0.0),d)); u=cross(d,r); }
  else if(tp>3.5){ float a=aDat.w*6.28; c+=aDir*vec3(sin(uTiempo*0.13+a*3.0),sin(uTiempo*0.17+a*5.0),cos(uTiempo*0.11+a*7.0)); k*=0.15+0.85*pow(0.5+0.5*sin(uTiempo*(0.7+0.6*fract(a*3.7))+a*11.0),4.0); }
  vec3 w=c+r*q.x*t.x+u*q.y*t.y; vQ=position.xy; vC=aCol*k; vD=vec4(tp,vida,aDat.w,k); vP=w; vE=vec2((w.y-aEntre.x)/1.5,(aEntre.y-w.y)/0.7); gl_Position=k<=0.002?vec4(2.0,2.0,2.0,1.0):projectionMatrix*viewMatrix*vec4(w,1.0); }`;
const F_B = (glsl) => /* glsl */`
varying vec2 vQ,vE; varying vec3 vC,vP; varying vec4 vD; uniform sampler2D uRuido;
${glsl}
void main(){ float r=length(vQ),a=0.0; float tp=vD.x,en=smoothstep(0.0,1.0,vE.x)*smoothstep(0.0,1.0,vE.y); vec3 c=vC;
  if(tp<0.5){ float g=max(1.0-r,0.0); a=g*g*0.55+exp(-r*r*16.0)*0.9*step(r,1.0); }
  else if(tp<1.5){ float y=vQ.y*0.5+0.5,x=abs(vQ.x); float n=texture2D(uRuido,vec2(vQ.x*0.35+vD.z,y*0.22-uTiempo*0.012)).r*0.7+texture2D(uRuido,vec2(vQ.x*1.3+vD.z,y*0.05+uTiempo*0.006)).r*0.6; a=smoothstep(1.0,0.0,x)*smoothstep(1.0,0.0,x)*smoothstep(0.0,0.25,y)*smoothstep(1.0,0.72,y)*n*0.8; float d=distance(uCam,vP); a*=en*smoothstep(0.6,3.0,d); }
  else if(tp<2.5){ float n=texture2D(uRuido,vQ*0.23+vD.z*3.0+vD.y*0.06).r; a=smoothstep(1.0,0.15,r+0.75*(n-0.5))*(0.35+0.9*n)*0.55; float d=distance(uCam,vP); a*=en*smoothstep(0.3,2.2,d); gl_FragColor=vec4(c*a,a*0.55*min(vD.w,1.0)); return; }
  else if(tp<3.5){ a=smoothstep(1.0,0.90,r)*(0.35+0.65*smoothstep(1.0,0.0,r)); }
  else { a=exp(-r*r*7.0)*step(r,1.0); }
  gl_FragColor=vec4(min(c*a,vec3(48.0)),0.0); }`;

export function crearBrillos(S, lista) {
  const n = lista.length, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; const A = (k, t) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * t), t); g.setAttribute(k, a); return a; }, p = A('aPos', 3), c = A('aCol', 3), d = A('aDir', 3), t = A('aDat', 4), k = A('aK', 1), h = A('aEntre', 2); k.setUsage(THREE.DynamicDrawUsage);
  lista.forEach((q, i) => { const co = C(q.color || '#ffd499'), f = q.fuerza ?? 1, T = Array.isArray(q.tam) ? q.tam : [q.tam ?? 1, q.tam ?? 1], D = q.dir || [0, 1, 0]; p.setXYZ(i, q.x, q.y, q.z); c.setXYZ(i, co.r * f, co.g * f, co.b * f); d.setXYZ(i, D[0], D[1], D[2]); t.setXYZW(i, TIPO[q.tipo || 'halo'], T[0], T[1], q.fase ?? ((i * 0.618034) % 1)); k.setX(i, q.k ?? 1); h.setXY(i, q.entre?.[0] ?? -1e3, q.entre?.[1] ?? 1e3); });
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: V_B, fragmentShader: F_B(S.glsl), uniforms: { ...S.uniformes, uRuido: { value: ruidoComun() } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); m.frustumCulled = false; m.renderOrder = 30; m.name = 'brillos';
  return { objeto: m, lista, poner(i, v) { if (k.array[i] === v) return; k.array[i] = v; k.needsUpdate = true; }, mover(i, x, y, z) { p.setXYZ(i, x, y, z); p.needsUpdate = true; } };
}

const V_R = /* glsl */`varying vec3 vP,vN; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vP=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`;
const F_R = (glsl) => /* glsl */`
varying vec3 vP,vN; uniform sampler2D uRuido; uniform vec3 uCol; uniform vec4 uPozo; uniform float uK;
${glsl}
void main(){ vec3 d=vP-uPozo.xyz; float l=length(d); vec2 q=d.xz/(1.0+max(d.y,0.0)*0.05)+vec2(d.y*0.35,-d.y*0.21); vec2 w=(texture2D(uRuido,q*0.021+uTiempo*0.004).rg-0.5)*0.35; float a=texture2D(uRuido,q*0.055+w+uTiempo*vec2(0.011,0.006)).g,b=texture2D(uRuido,q*0.071-w-uTiempo*vec2(0.008,0.012)).g; float c=smoothstep(0.50,0.92,min(a,b)*1.25); vec3 N=normalize(vN); float in_=max(dot(N,-d/max(l,1e-3)),0.0); c*=in_*smoothstep(uPozo.w*3.4,uPozo.w*0.6,l)*smoothstep(0.2,2.0,d.y); gl_FragColor=vec4(uCol*c*uK,0.0); }`;
/** Redes de luz que sube del agua y se pega al techo. `geo` es la piel de dentro (se separa un dedo sola). */
export function crearCausticas(S, geo, { x = 0, y = 0, z = 0, radio = 8, color = '#9fe8ff', fuerza = 0.5, en = null } = {}) {
  const g = geo.clone(), p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * 0.03, p.getY(i) + n.getY(i) * 0.03, p.getZ(i) + n.getZ(i) * 0.03); const u = { ...S.uniformes, uRuido: { value: ruidoComun() }, uCol: { value: C(color).clone() }, uPozo: { value: new THREE.Vector4(x, y, z, radio) }, uK: { value: fuerza } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: V_R, fragmentShader: F_R(S.glsl), uniforms: u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); if (en) m.position.set(en.x || 0, en.y || 0, en.z || 0); m.frustumCulled = false; m.renderOrder = 25; m.name = 'cáusticas'; return { objeto: m, uniformes: u };
}

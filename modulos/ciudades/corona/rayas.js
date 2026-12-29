// La sombra que echan las costillas de la bóveda. No va en el horno, que solo sabe de vértices: se calcula en cada píxel siguiendo el rayo hasta el sol,
// una vez por cada sol, así que cada costilla deja dos sombras. Sirve para los suelos (una lámina que oscurece), para las plantas y para los vecinos que pasan.
import * as THREE from 'three';
import { TUBO, SOL, SOL2 } from './plano.js';

export const RAYAS = /* glsl */`
uniform vec4 uTubo; uniform vec3 uSol1,uSol2; uniform vec2 uTuboZ;
// x: cuánto tapa el hierro (0..1); y: cuánto tapa el muro
vec2 costillas(vec3 p,vec3 L,float abre){ vec2 q=vec2(p.x,p.y-uTubo.y); float a=max(dot(L.xy,L.xy),1e-4),b=dot(q,L.xy),c=dot(q,q)-uTubo.x*uTubo.x,t=(-b+sqrt(max(b*b-a*c,0.0)))/a; vec3 h=p+L*t; float w=0.035+t*abre; float dz=abs(fract(h.z/uTubo.z+0.5)-0.5)*uTubo.z; float an=abs(atan(h.y-uTubo.y,abs(h.x)+1e-4)),da=abs(fract(an/uTubo.w+0.5)-0.5)*uTubo.w*uTubo.x;
  float k=max(smoothstep(0.19+w,0.19-w,dz),0.80*smoothstep(0.075+w,0.075-w,da)); return vec2(k,smoothstep(w*2.0,-w*2.0,h.y-uTubo.y)); }
// Sol que llega a un punto de la calle, de 0 a 1
float solCalle(vec3 p){ vec2 a=costillas(p,uSol1,0.0045),b=costillas(p,uSol2,0.0045); return (1.0-a.x)*(1.0-a.y)*0.5+(1.0-b.x)*(1.0-b.y)*0.5; }
`;
export const rayas = () => ({ uTubo: { value: new THREE.Vector4(TUBO.R, TUBO.y0, TUBO.paso, TUBO.gajo) }, uSol1: { value: new THREE.Vector3(...SOL) }, uSol2: { value: new THREE.Vector3(...SOL2) }, uTuboZ: { value: new THREE.Vector2(TUBO.z0, TUBO.z1) } });

const V_S = /* glsl */`varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.0); }`;
const F_S = (glsl) => /* glsl */`
varying vec3 vP; uniform sampler2D uRuido; uniform vec4 uGota; uniform float uK;
${glsl}
${RAYAS}
void main(){ vec2 a=costillas(vP,uSol1,0.0045),b=costillas(vP,uSol2,0.0045); float k=a.x*(1.0-a.y)*0.5+b.x*(1.0-b.y)*0.5,sol=uGrupos.y; float f=1.0-0.60*k*sol*uK;
  // el depósito de agua deja en el suelo una red de luz que tiembla
  vec2 q=(vP.xz-uGota.xy)/uGota.zw; float l=dot(q,q); if(l<1.0){ vec2 u=vP.xz*0.055; float n1=texture2D(uRuido,u+vec2(uTiempo*0.006,uTiempo*0.004)).g,n2=texture2D(uRuido,u*1.31+vec2(-uTiempo*0.005,uTiempo*0.007)+0.4).g; float r=smoothstep(0.62,0.95,n1*0.5+n2*0.5+0.12*(n1*n2)); f+=(r*3.2+0.25)*(1.0-l)*(1.0-l)*sol; }
  gl_FragColor=vec4(vec3(f),1.0); }`;
/** Lámina que oscurece (o aclara) lo que ya está pintado debajo. `tiras`: [[x0, x1, z0, z1, y], …] */
export function crearRayas(S, tiras, { ruido, gota = [0, 0, 1, 1] } = {}) {
  const P = [], I = []; for (const [x0, x1, z0, z1, y = 0.014] of tiras) { const o = P.length / 3; P.push(x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1); I.push(o, o + 1, o + 2, o, o + 2, o + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const u = { ...S.uniformes, ...rayas(), uRuido: { value: ruido }, uGota: { value: new THREE.Vector4(...gota) }, uK: { value: 1 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: V_S, fragmentShader: F_S(S.glsl), uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor })); m.name = 'rayas'; m.renderOrder = 2; m.frustumCulled = false; return { objeto: m, uniformes: u };
}

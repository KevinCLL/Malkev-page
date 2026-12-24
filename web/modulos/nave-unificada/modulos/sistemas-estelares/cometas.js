// cometas.js · Coma y colas continuas (iones y polvo) para cometas y planetas que se deshacen
//
//   crearCola({ tipo: 'iones'|'polvo'|'roca', color, segmentos }) -> { mesh, poner({cabeza, fuera, vel, largo, opacidad, real}), dispose }
//   crearCometa({ semilla, calidad }) -> { group, poner(...), dispose }
//
// Cada cola es una cinta que se orienta sola hacia la cámara (como un cartel girado sobre su eje) y se
// pinta con hebras que se alejan del núcleo: de lejos es un velo continuo y de cerca no se ven puntos.

import * as THREE from 'three';
import { SEGURO_GLSL } from './seguro.js';

const RUIDO = /* glsl */`${SEGURO_GLSL}float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h12(i), h12(i + vec2(1, 0)), f.x), mix(h12(i + vec2(0, 1)), h12(i + vec2(1, 1)), f.x), f.y); }
uniform int uCero;       // siempre vale 0: así el compilador de Windows no despliega los bucles (ver cielo.js)
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = uCero; i < 5; i++) { s += a * vn(p); p = p * 2.03 + vec2(3.1, 1.7); a *= 0.5; } return s; }
`;

const VERT_COLA = /* glsl */`
uniform vec3 uCab, uFuera, uVel; uniform float uLargo, uCurva, uAncho0, uAncho1;
varying vec2 vQ; varying float vCanto;
vec3 eje(float t){ return uCab + uFuera * (t * uLargo) - uVel * (uCurva * t * t * uLargo); }
void main(){
  float t = position.x;                                  // 0 en la cabeza, 1 en la punta
  vec3 c = eje(t), tan = normalize(uFuera - uVel * (2.0 * uCurva * t) + 1e-5);
  vec3 vista = normalize((inverse(modelMatrix) * vec4(cameraPosition, 1.0)).xyz - c);
  vec3 lado = cross(tan, vista); float s = length(lado); lado = s > 1e-4 ? lado / s : vec3(0.0, 1.0, 0.0);
  float w = mix(uAncho0, uAncho1 * uLargo, pow(t, 0.8));
  vQ = vec2(t, position.y); vCanto = s;                  // 1 de lado, 0 de punta
  gl_Position = projectionMatrix * modelViewMatrix * vec4(c + lado * position.y * w, 1.0);
}`;

const FRAG_COLA = /* glsl */`
uniform vec3 uCol, uCol2; uniform float uOpac, uReal, uSem, uTipo;
varying vec2 vQ; varying float vCanto;
${RUIDO}
void main(){
  float t = clamp(vQ.x, 0.0, 1.0), y = vQ.y;       // en la punta de la cola se sale de 0 a 1: ver seguro.js
  float I;
  if (uTipo < 0.5) {
    // Iones: chorros rectos y finos que arrancan juntos y se abren; nudos que se escapan con el viento solar
    float hilos = 0.0;
    for (int k = uCero; k < 6; k++) {
      float f = float(k), y0 = (h12(vec2(f, uSem)) - 0.5) * 1.5, ond = (vn(vec2(t * 5.0 - uReal * 0.22 + f * 7.0, f + uSem)) - 0.5) * 0.30 * t;
      float w = 0.05 + 0.07 * h12(vec2(uSem, f * 3.1)) + 0.05 * t;
      hilos += exp(-cuad((y - y0 * (0.25 + 0.75 * t) - ond) / w)) * (0.45 + 0.75 * h12(vec2(f * 1.7, uSem + 4.0)));
    }
    float nudos = 0.55 + 0.9 * smoothstep(0.35, 0.8, fbm(vec2(t * 7.0 - uReal * 0.35, y * 2.5 + uSem)));
    I = (hilos * 0.55 * nudos + exp(-y * y * 5.0) * 0.30) * elev(1.0 - t, 1.5);
  } else {
    // Polvo: abanico ancho con estrías que nacen todas del núcleo
    float n = fbm(vec2(y * 7.0 + uSem, t * 1.6 - uReal * 0.05)), m = fbm(vec2(y * 19.0 - uSem, t * 2.2 - uReal * 0.07));
    float perfil = exp(-cuad((y - 0.12) * 1.75)) * smoothstep(1.0, 0.72, abs(y));
    I = perfil * (0.30 + 0.85 * n * n * 1.7 + 0.30 * m) * elev(1.0 - t, uTipo > 1.5 ? 1.1 : 1.35);
    I *= 0.8 + uTipo * 0.12;
  }
  I *= smoothstep(1.0, 0.86, abs(y)) * smoothstep(0.0, 0.015, t);
  I *= uOpac * smoothstep(0.10, 0.6, vCanto);             // donde la cola apunta a la cámara, la cinta se dobla: ahí se desvanece
  gl_FragColor = vec4(mix(uCol, uCol2, t) * I, 1.0);
}`;

const VERT_COMA = /* glsl */`
uniform float uTam; uniform vec3 uFueraC; varying vec2 vP; varying vec2 vSol;
void main(){
  vP = position.xy;
  vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vec3 f = mat3(modelViewMatrix) * uFueraC; vSol = -f.xy;                         // hacia el sol, en pantalla
  c.xyz -= normalize(c.xyz) * 0.22;                                                 // por delante del núcleo, para que lo envuelva
  c.xy += position.xy * uTam;
  gl_Position = projectionMatrix * c;
}`;
const FRAG_COMA = /* glsl */`
uniform float uReal, uOpac, uSem; varying vec2 vP; varying vec2 vSol;
${RUIDO}
void main(){
  float r = length(vP); if (r > 1.0) discard;
  float a = atan(vP.y, vP.x), borde = (1.0 - r) * (1.0 - r);
  float al = dot(normalize(vP + 1e-5), vSol);                                     // chorros hacia el lado del sol
  float abanico = smoothstep(0.1, 1.0, al + 0.35 * (vn(vec2(a * 3.0 + uSem, r * 3.0 - uReal * 0.25)) - 0.5));
  float ch = pow(vn(vec2(a * 7.0 + uSem * 3.0 + r * 1.5, uReal * 0.06)), 3.0) * exp(-r * 5.0) * abanico;
  float I = 0.0105 / (r * r + 0.0030) + 0.30 * exp(-r * 4.6);
  vec3 c = vec3(0.42, 1.0, 0.74) * 0.34 * exp(-r * 2.8) + vec3(0.86, 0.95, 1.0) * I + vec3(1.0, 0.95, 0.85) * ch * 1.4;   // verde del C2, blanco del polvo
  gl_FragColor = vec4(c * borde * uOpac, 1.0);
}`;

function cinta(seg) {
  const p = [], ix = [], LADOS = 8;
  for (let i = 0; i <= seg; i++) for (let j = 0; j <= LADOS; j++) p.push(Math.pow(i / seg, 1.4), (j / LADOS) * 2 - 1, 0);
  for (let i = 0; i < seg; i++) for (let j = 0; j < LADOS; j++) { const a = i * (LADOS + 1) + j, b = a + LADOS + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g;
}

export function crearCola({ tipo = 'polvo', color = 0xfff0d8, color2 = color, segmentos = 40, semilla = 0, curva = 0.5, ancho0 = 0.25, ancho1 = 0.2 } = {}) {
  const g = cinta(segmentos), T = { iones: 0, polvo: 1, roca: 2 }[tipo] ?? 1;
  const m = new THREE.ShaderMaterial({
    vertexShader: VERT_COLA, fragmentShader: FRAG_COLA, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: {
      uCab: { value: new THREE.Vector3() }, uFuera: { value: new THREE.Vector3(1, 0, 0) }, uVel: { value: new THREE.Vector3(0, 0, 1) }, uLargo: { value: 10 }, uCurva: { value: curva }, uAncho0: { value: ancho0 }, uAncho1: { value: ancho1 },
      uCol: { value: new THREE.Color(color) }, uCol2: { value: new THREE.Color(color2) }, uOpac: { value: 1 }, uReal: { value: 0 }, uSem: { value: semilla }, uTipo: { value: T },
    },
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 5; mesh.name = 'cola-' + tipo;
  return {
    mesh, uniforms: m.uniforms,
    poner({ cabeza, fuera, vel, largo, opacidad = 1, real = 0 }) { const u = m.uniforms; u.uCab.value.copy(cabeza); u.uFuera.value.copy(fuera); u.uVel.value.copy(vel); u.uLargo.value = largo; u.uOpac.value = opacidad; u.uReal.value = real; },
    dispose() { mesh.removeFromParent(); g.dispose(); m.dispose(); },
  };
}

export function crearCometa({ semilla = 1, rng = Math.random, radio = 0.11 } = {}) {
  const group = new THREE.Group(); group.name = 'cometa';
  // Núcleo: una patata oscura y rugosa, solo visible desde muy cerca
  const geo = new THREE.IcosahedronGeometry(radio, 4), P = geo.attributes.position, v = new THREE.Vector3();
  const f = Array.from({ length: 7 }, () => [new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(7), rng() * 6, 0.05 + rng() * 0.1]);
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).divideScalar(radio); let k = 1; for (const [d, h, a] of f) k += Math.sin(v.dot(d) * 1.6 + h) * a; v.multiplyScalar(radio * k); v.x *= 1.55; P.setXYZ(i, v.x, v.y, v.z); }
  geo.computeVertexNormals();
  const nucleo = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x3a342e, roughness: 1, metalness: 0, flatShading: true, emissive: 0x20262a, emissiveIntensity: 0.35 }));
  const coma = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: VERT_COMA, fragmentShader: FRAG_COMA, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTam: { value: 2 }, uReal: { value: 0 }, uOpac: { value: 1 }, uSem: { value: semilla }, uFueraC: { value: new THREE.Vector3(1, 0, 0) } } }));
  coma.frustumCulled = false; coma.renderOrder = 5.5;
  const cabeza = new THREE.Group(); cabeza.add(nucleo, coma); group.add(cabeza);
  const iones = crearCola({ tipo: 'iones', color: 0x86bcff, color2: 0x3f6cff, semilla, curva: 0.05, ancho0: 0.35, ancho1: 0.085 });
  const polvo = crearCola({ tipo: 'polvo', color: 0xfff2dc, color2: 0xe8c79a, semilla: semilla + 3.7, curva: 0.62, ancho0: 0.4, ancho1: 0.26 });
  group.add(polvo.mesh, iones.mesh);
  return {
    group, cabeza,
    poner({ cabeza: pos, fuera, vel, largo, actividad = 1, real = 0, dt = 0 }) {
      cabeza.position.copy(pos); nucleo.rotation.y += dt * 0.35; nucleo.rotation.x += dt * 0.11;
      const c = coma.material.uniforms; c.uTam.value = 0.8 + 1.7 * Math.min(actividad, 1.3); c.uOpac.value = 0.35 + 0.85 * actividad; c.uReal.value = real; c.uFueraC.value.copy(fuera);
      iones.poner({ cabeza: pos, fuera, vel, largo, opacidad: 0.75 * actividad, real });
      polvo.poner({ cabeza: pos, fuera, vel, largo: largo * 0.72, opacidad: 0.62 * actividad, real });
    },
    dispose() { group.removeFromParent(); geo.dispose(); nucleo.material.dispose(); coma.geometry.dispose(); coma.material.dispose(); iones.dispose(); polvo.dispose(); },
  };
}

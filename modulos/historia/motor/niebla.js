// niebla.js · Un mar de niebla visto desde arriba: varias capas de nube que se mueven despacio y se encienden por dentro con la luz de cerca. Un dibujo, un programa.
//   const mar = crearMarNiebla({ y, alto, capas, color, hondo, horizonte, escala, lampara: { x, y, z, rgb } }, uniformes, ruido)  →  Mesh con .luz (0..1: cuánto da la lámpara) y .mece(k)
import * as THREE from 'three';
import { lineal } from './obra.js';
import { GLSL } from './materia.js';

const V = /* glsl */`attribute float aCapa; uniform sampler2D uRuido; uniform float uTiempo; uniform vec4 uSitio; varying vec3 vW; varying float vC; void main(){ vec4 w = modelMatrix*vec4(position, 1.); w.y += aCapa*uSitio.y; float lo = textureLod(uRuido, w.xz*uSitio.z + uTiempo*vec2(.0005, .0002), 2.).r - .5; w.y += lo*uSitio.w*(.35 + .65*aCapa)*smoothstep(12., 70., length(position.xz)); vW = w.xyz; vC = aCapa; gl_Position = projectionMatrix*viewMatrix*w; }`;
const F = /* glsl */`varying vec3 vW; varying float vC; uniform sampler2D uRuido; uniform vec3 uAlta, uHonda, uLejos, uLampC; uniform vec4 uLamp, uForma;
${GLSL}
void main(){
  vec2 p = vW.xz*uForma.x; vec3 v = vW - uCam; float d = length(v); v /= max(d, 1e-3);
  float a = texture2D(uRuido, p + uTiempo*vec2(.0011, .0005) + vC*.17).r, b = texture2D(uRuido, p*3.13 - uTiempo*vec2(.0009, .0023) + vC*.31).r, c = texture2D(uRuido, p*9.7 + uTiempo*vec2(.005, -.003) + vC*.53).r;
  float h = a*.6 + b*.28 + c*.12, um = mix(-.2, uForma.y, vC), al = smoothstep(um, um + .17, h)*mix(1., .82, vC);
  // de qué lado le da la luz: la nube es más alta o más baja un poco más allá
  vec3 L = uLamp.xyz - vW; float dl = length(L); L /= max(dl, 1e-3); float h2 = texture2D(uRuido, (vW.xz + L.xz*5.)*uForma.x + uTiempo*vec2(.0011, .0005) + vC*.17).r, bul = clamp(.55 + (a - h2)*3.2, 0., 1.4), so = clamp(.6 + (a - .5)*1.6 + (b - .5)*.7, .15, 1.5);
  vec3 col = mix(uHonda, uAlta, clamp(vC*.55 + (h - .3)*.9, 0., 1.))*so; col += uLampC*(uLamp.w*bul*(.25 + .75*so)/(1. + dl*dl*uForma.z));
  vec3 n = vec3(0., 1., 0.); col += (linterna(vW, n)*.35 + luzViva(vW, n)*.5 + luzFaro(vW, n)*1.1)*so*.6;
  float le = 1. - exp(-d*uForma.w); col = mix(col, uLejos + uLampC*(uLamp.w*.012), le); al = mix(al, 1., max(le*le, 1. - smoothstep(0., .02, vC))); al *= smoothstep(.15, 1.6, d);
  gl_FragColor = vec4(min(max(col, 0.), 48.), al);
}`;
export function crearMarNiebla({ y = -6, alto = 2.6, capas = 5, radio = 1600, color = '#5b4a96', hondo = '#1c1440', horizonte = '#1d1244', escala = 0.0062, umbral = 0.6, lejos = 0.0045, relieve = [9, 0.0021], x = 0, z = 0, lampara = null, alcance = 0.0016 } = {}, uniformes, ruido) {
  const P = [], C = [], I = [], R = [0, 8, 16, 25, 35, 46, 58, 71, 86, 104, 126, 152, 184, 224, 274, 336, 414, 512, 640, 820, 1100, radio], n = 72; for (let k = 0; k < capas; k++) { const o0 = P.length / 3; R.forEach((r, i) => { for (let j = 0; j < n; j++) { const a = (j + (i % 2) / 2) / n * Math.PI * 2; P.push(Math.sin(a) * r, 0, Math.cos(a) * r); C.push(capas > 1 ? k / (capas - 1) : 0); } if (i) for (let j = 0; j < n; j++) { const a = o0 + (i - 1) * n + j, b = o0 + (i - 1) * n + (j + 1) % n, c = a + n, d = b + n; I.push(a, c, b, b, c, d); } }); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aCapa', new THREE.Float32BufferAttribute(C, 1)); g.setIndex(I); const c3 = (c, k = 1) => ({ value: new THREE.Vector3(...lineal(c)).multiplyScalar(k) }), l = lampara || { x: 0, y: 0, z: 0 };
  const u = { ...uniformes, uRuido: { value: ruido }, uAlta: c3(color), uHonda: c3(hondo), uLejos: c3(horizonte), uLampC: { value: new THREE.Vector3(...(l.rgb || lineal('#fff1c8'))) }, uLamp: { value: new THREE.Vector4(l.x, l.y, l.z, 0) }, uSitio: { value: new THREE.Vector4(0, alto, relieve[1], relieve[0]) }, uForma: { value: new THREE.Vector4(escala, umbral, alcance, lejos) } };
  const m = new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: F, uniforms: u, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, side: THREE.DoubleSide, forceSinglePass: true });
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.frustumCulled = false; o.renderOrder = 6; Object.defineProperty(o, 'luz', { get: () => u.uLamp.value.w, set: v => { u.uLamp.value.w = v; } }); return o;
}

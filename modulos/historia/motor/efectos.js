// efectos.js · Tres cosas que no son materia: el haz de una lámpara, el polvo que se ve en él y la sombra redonda bajo los pies de quien anda.
import * as THREE from 'three';
import { lineal } from './obra.js';

const HAZ_V = 'varying vec3 vN, vV; varying float vL; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vN = mat3(modelMatrix)*normal; vV = cameraPosition - w.xyz; vL = uv.y; gl_Position = projectionMatrix*viewMatrix*w; }';
const HAZ_F = /* glsl */`varying vec3 vN, vV; varying float vL; uniform vec3 uColor; uniform vec4 uForma; uniform sampler2D uRuido; uniform float uTiempo;
void main(){ float t = clamp(vL, 0., 1.), d = length(vV), f = abs(dot(normalize(vN), vV/max(d, 1e-3))), b = pow(clamp(f, 0., 1.), uForma.y); float l = pow(1. - t, uForma.z)*smoothstep(0., .015, t); vec2 q = vec2(t*uForma.w - uTiempo*.02, dot(vN, vec3(.4, .7, .3))*.35); float n = .72 + .56*texture2D(uRuido, q).r; gl_FragColor = vec4(uColor*(uForma.x*b*l*n*smoothstep(.1, 1.6, d)), 1.); }`;
/** Un haz de luz a lo largo de −Z. radio0 en la lámpara, radio1 al final. `haz.fuerza` se cambia en marcha. */
export function crearHaz({ largo = 30, radio0 = 0.3, radio1 = 2.6, color = '#fff7e1', fuerza = 0.5, borde = 2.2, cae = 1.3, lados = 40 } = {}, uniformes, ruido) {
  const g = new THREE.CylinderGeometry(radio1, radio0, largo, lados, 14, true); g.translate(0, largo / 2, 0); g.rotateX(-Math.PI / 2);
  const m = new THREE.ShaderMaterial({ vertexShader: HAZ_V, fragmentShader: HAZ_F, uniforms: { uColor: { value: new THREE.Vector3(...lineal(color)) }, uForma: { value: new THREE.Vector4(fuerza, borde, cae, largo * 0.05) }, uRuido: { value: ruido }, uTiempo: uniformes.uTiempo }, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, toneMapped: false });
  const h = new THREE.Mesh(g, m); h.renderOrder = 20; Object.defineProperty(h, 'fuerza', { get: () => m.uniforms.uForma.value.x, set: v => { m.uniforms.uForma.value.x = v; h.visible = v > 0.0005; } }); return h;
}

const POLVO_V = /* glsl */`attribute vec4 aP; uniform float uTiempo, uAlto, uLado; uniform vec3 uCam, uLinternaPos, uLinternaDir, uLinternaColor, uLuz; uniform vec2 uLinternaCono; varying vec3 vC;
void main(){ vec3 q = position*uLado + vec3(sin(uTiempo*.11 + aP.x*6.28)*.7, uTiempo*(aP.y - .5)*.05, cos(uTiempo*.09 + aP.z*6.28)*.7); vec3 p = uCam + mod(q - uCam, uLado) - uLado*.5; vec3 l = p - uLinternaPos; float d = length(l) + 1e-3, c = smoothstep(uLinternaCono.x, uLinternaCono.y, dot(l/d, uLinternaDir)); float cerca = smoothstep(.25, .9, d), lejos = smoothstep(uLado*.5, uLado*.28, distance(p, uCam));
vC = (uLuz + uLinternaColor*(c/(.6 + d*d*.22)))*(cerca*lejos*(.35 + .65*aP.w)); vec4 v = viewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*v; gl_PointSize = clamp(uAlto*.0034*(.5 + aP.w)/max(-v.z, .2), 1.2, 7.); }`;
const POLVO_F = 'varying vec3 vC; void main(){ vec2 d = gl_PointCoord - .5; float r = dot(d, d)*4.; if (r > 1.) discard; gl_FragColor = vec4(vC*(1. - r)*(1. - r), 1.); }';
/** Motas alrededor del capitán. Se ven donde da la luz: `polvo.luz` es la del sitio. */
export function crearPolvo({ cantidad = 500, lado = 9, fuerza = 1 } = {}, uniformes) {
  const p = new Float32Array(cantidad * 3), a = new Float32Array(cantidad * 4); let s = 5; const r = () => (s = s * 16807 % 2147483647) / 2147483647; for (let i = 0; i < p.length; i++) p[i] = r(); for (let i = 0; i < a.length; i++) a[i] = r(); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aP', new THREE.BufferAttribute(a, 4));
  const { uTiempo, uCam, uLinternaPos, uLinternaDir, uLinternaColor, uLinternaCono } = uniformes, m = new THREE.ShaderMaterial({ vertexShader: POLVO_V, fragmentShader: POLVO_F, uniforms: { uTiempo, uCam, uLinternaPos, uLinternaDir, uLinternaColor, uLinternaCono, uAlto: { value: 900 }, uLado: { value: lado }, uLuz: { value: new THREE.Vector3() } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, toneMapped: false });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 21; o.luz = m.uniforms.uLuz.value; o.k = fuerza; o.alto = h => { m.uniforms.uAlto.value = h; }; return o;
}

const SOMBRA_V = 'varying vec2 vUv; void main(){ vUv = uv*2. - 1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }', SOMBRA_F = 'varying vec2 vUv; uniform float uK; void main(){ float r = clamp(1. - dot(vUv, vUv), 0., 1.); gl_FragColor = vec4(0., 0., 0., r*r*uK); }';
let gSombra = null;
export function crearSombra(radio = 0.35, fuerza = 0.55) { gSombra ||= new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2); const m = new THREE.ShaderMaterial({ vertexShader: SOMBRA_V, fragmentShader: SOMBRA_F, uniforms: { uK: { value: fuerza } }, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); const s = new THREE.Mesh(gSombra, m); s.scale.setScalar(radio); s.renderOrder = 5; return s; }

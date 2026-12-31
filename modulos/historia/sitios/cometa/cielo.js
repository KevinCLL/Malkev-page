// cielo.js · El cielo del cometa, que da una vuelta entera: el sol, la cola azul de gas, la cola clara de polvo y la sombra del propio cometa metida en ellas.
import * as THREE from 'three';
import { CENTRO, A, B, RA, RB } from './forma.js';
import { SOL_R } from './suelo.js';

const V = (p, i) => (p[i] + CENTRO[i]).toFixed(2), P3 = p => `vec3(${V(p, 0)}, ${V(p, 1)}, ${V(p, 2)})`;
/** Las colas, para la bóveda y para lo que las refleje: `d`, hacia dónde se mira; `o`, desde dónde. */
export const COLAS = /* glsl */`
uniform sampler2D uRuido; uniform float uSombra, uCola;
/** Lo que se lleva la sombra de un bulto: un cilindro oscuro que se aleja del sol. */
float tubo(vec3 o, vec3 d, vec3 T, vec3 c, float R){
  vec3 q = o - c; float s = dot(q, T), e = dot(d, T); q -= T*s; vec3 f = d - T*e; float a = max(dot(f, f), 1e-6), b = dot(q, f), k = dot(q, q) - R*R, h = b*b - a*k; if (h <= 0.) return 0.; h = sqrt(h); float t0 = max((-b - h)/a, 0.), t1 = (-b + h)/a; if (e > 1e-4) t0 = max(t0, -s/e); else if (s < 0.) return 0.; else if (e < -1e-4) t1 = min(t1, -s/e); return t1 <= t0 ? 0. : exp(-t0/520.) - exp(-t1/520.);
}
vec3 colas(vec3 o, vec3 d){
  vec3 T = -uSolDir, ex = vec3(1., 0., 0.), ey = cross(T, ex); float co = dot(d, T), x = dot(d, ex), y = dot(d, ey), th = acos(clamp(co, -1., 1.)), az = atan(y, x), lg = log(max(th, .01));
  float n1 = textureLod(uRuido, vec2(az*.6366, lg*.10 + uTiempo*.0022), .8).r, n2 = textureLod(uRuido, vec2(az*2.2282 + .3, lg*.17 + uTiempo*.0041), .6).r, n3 = textureLod(uRuido, vec2(az*.1592, lg*.38 + uTiempo*.0015), 1.5).r, hilo = smoothstep(.30, .86, n1*.42 + n2*.36 + n3*.34)*smoothstep(.0, .20, th);
  vec3 gas = vec3(.075, .21, 1.)*(exp(-th*1.5)*(.16 + .80*hilo*(.35 + .9*n2))) + vec3(.30, .55, 1.)*(exp(-th*6.5)*.34);
  float psi = atan(y, co), be = asin(clamp(x, -1., 1.)), an = .085 + .30*max(psi, 0.), es = textureLod(uRuido, vec2(psi*.55 - be*.22, be*.35 + .2), .5).r; float pol = smoothstep(-.16, .14, psi)*(1. - smoothstep(1.7, 3.0, psi))*exp(-max(psi, 0.)*1.25)*exp(-be*be/(2.*an*an))*(.42 + .95*smoothstep(.3, .75, es));
  float som = 1. - (1. - tubo(o, d, T, ${P3(A)}, ${(RA - 3).toFixed(1)}))*(1. - tubo(o, d, T, ${P3(B)}, ${(RB - 3).toFixed(1)}));
  return (gas*.62 + vec3(1., .84, .62)*(pol*.30))*uCola*(1. - som*uSombra);
}`;
const VERT = 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position, 1.); gl_Position = p.xyww; }';
const FRAG = glsl => /* glsl */`
varying vec3 vD; ${glsl} ${COLAS} uniform float uHalo; uniform vec3 uArriba;
void main(){
  vec3 d = normalize(vD), L = uSolDir; float an = acos(clamp(dot(d, L), -1., 1.)); vec3 c = colas(uCam, d);
  c += vec3(1., .95, .88)*(60.*(1. - smoothstep(${(SOL_R * 0.96).toFixed(5)}, ${(SOL_R * 1.04).toFixed(5)}, an)) + 1.5*exp(-an*30.) + .30*exp(-an*7.5)) + vec3(.16, .27, .62)*(.10*exp(-an*1.5) + .012);
  if (uHalo > .001) { // cristales de hielo delante del sol: un anillo a 22 grados y sus dos falsos soles
    vec3 h = an*57.2958 - vec3(21.75, 22.25, 22.85), r = exp(-h*h*2.6) + step(0., h)*.30*exp(-h*.33); vec3 h2 = an*57.2958 - vec3(45.6, 46.3, 47.1); r += .30*exp(-h2*h2*.9); vec3 lado = normalize(cross(uArriba, L) + 1e-5), ej = cross(L, lado); float y = dot(d, ej), x = abs(dot(d, lado)); vec3 p = x*57.2958 - vec3(21.6, 22.3, 23.3), q = exp(-p*p*.75)*exp(-y*y*1500.); q += step(0., p)*.35*exp(-p*.30)*exp(-y*y*2600.); c += (r*.30 + q*2.2*step(0., dot(d, L)))*vec3(1., .95, .92)*uHalo; }
  gl_FragColor = vec4(min(max(c, 0.), 60.), 0.);
}`;

/** `ruido`: una textura gris que case. Devuelve los mandos: { gira(fase), sombra, halo, arriba }. */
export function crearCielo(S, { ruido }) {
  const M3 = new THREE.Matrix3(), ventana = S.ficha.ventana, c = S.cielo({ arriba: '#000002', horizonte: '#000002', abajo: '#000002', estrellas: 5200, brillo: 1.15, semilla: 204, nebulosa: { a: '#2c3f86', b: '#5a4a90', eje: [0.45, 0.62, 0.64], fuerza: 0.16 }, ventana });
  // las estrellas giran con el sol; la que no titila, no
  const pon = (m, de, a) => { if (!m.fragmentShader.includes(de) && !m.vertexShader.includes(de)) throw new Error('el cielo del motor ha cambiado: ' + de); m.fragmentShader = m.fragmentShader.replace(de, a); m.vertexShader = m.vertexShader.replace(de, a); }; c.boveda.uniforms.uGiro = c.puntos.uniforms.uGiro = { value: M3 };
  pon(c.boveda, 'vec3 d = normalize(vD);', 'vec3 d0 = normalize(vD), d = d0*uGiro;'); pon(c.boveda, 'varying vec3 vD; uniform int uCero;', 'varying vec3 vD; uniform mat3 uGiro; uniform int uCero;'); pon(c.boveda, 'vec3 q = d - uVentana.xyz;', 'vec3 q = d0 - uVentana.xyz;'); pon(c.puntos, 'vec4(position, 1.)', 'vec4(uGiro*position, 1.)'); pon(c.puntos, 'attribute vec4 aEs;', 'attribute vec4 aEs; uniform mat3 uGiro;');
  const u = value => ({ value }), propios = { uRuido: u(ruido), uSombra: u(0.35), uCola: u(1), uHalo: u(0), uArriba: u(new THREE.Vector3(0, 1, 0)) }, m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG(S.glsl), uniforms: { ...S.uniformes, ...propios }, side: THREE.BackSide, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  const b = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2).rotateX(.3711).rotateY(.6173), m); b.frustumCulled = false; S.propio(b, { cubre: true }); b.renderOrder = -45;
  return { uniformes: propios, malla: b, gira(f) { const s = Math.sin(f), k = Math.cos(f); M3.set(1, 0, 0, 0, k, -s, 0, s, k); } };
}

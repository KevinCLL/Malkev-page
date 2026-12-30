// auroras.js · Lo que hay encima y alrededor: las seis cortinas de luz (los Aurorales), su reflejo en el mar helado y el propio mar.
// Cada cortina es una cinta larga que viene del horizonte, pasa por encima de la biblioteca y sigue. Son gente: se agitan cuando hablan y se encienden cuando prestan su color.
import * as THREE from 'three';
import { lineal } from '../../motor/obra.js';
import { MAR } from './glaciar.js';

/** En el orden de los nichos: a, f, b, c, e y el del mirador. Los cuatro primeros son los de siempre; los dos últimos, los cálidos, no los sacan casi nunca. */
export const AURORALES = [
  { id: 'violeta', color: '#b06bff', x: -34, ancho: 34, y: 168, alto: 210, fase: 0.3 },
  { id: 'turquesa', color: '#2fe6ff', x: 42, ancho: 46, y: 190, alto: 190, fase: 2.1 },
  { id: 'verde', color: '#4dff9d', x: -112, ancho: 62, y: 150, alto: 230, fase: 4.0 },
  { id: 'rosa', color: '#ff6fc4', x: 124, ancho: 58, y: 176, alto: 220, fase: 5.2 },
  { id: 'ambar', color: '#ffb02e', x: 210, ancho: 70, y: 160, alto: 240, fase: 1.2 },
  { id: 'brasa', color: '#ff4a2a', x: -205, ancho: 66, y: 172, alto: 230, fase: 3.1 },
];

const CINTA_V = /* glsl */`
attribute vec3 aC; uniform float uTiempo, uEspejo; uniform vec4 uForma[6], uCaja[6]; varying vec2 vU; varying vec3 vN, vV; flat varying int vI;
void main(){
  int i = int(aC.z + .5); vec4 F = uForma[i], C = uCaja[i]; float u = aC.x, t = uTiempo*.05, z = mix(420., -1500., u), k = z*.0042, agita = 1. + F.y*1.6;
  float a = k*1.3 + F.w + t*1.1, b = k*3.7 - t*1.7 + F.w*2.3, c = k*9.1 + t*3.1*agita + F.w*4.1, x = C.x + C.y*(sin(a)*1.15 + sin(b)*.46) + sin(c)*(5. + 5.*F.y);
  float dx = C.y*(cos(a)*1.3*1.15 + cos(b)*3.7*.46)*.0042 + cos(c)*9.1*(5. + 5.*F.y)*.0042; vN = normalize(vec3(1., 0., -dx));
  float y = C.z + sin(k*2.1 + t*.8 + F.w)*18. + aC.y*C.w*(.8 + .2*sin(b + 1.)) ; x += aC.y*aC.y*22.*sin(a*.7 + 1.);
  if (uEspejo > .5) y = 2.*${MAR.toFixed(1)} - y; vec4 w = vec4(x, y, z, 1.); vU = aC.xy; vV = cameraPosition - w.xyz; vI = i; gl_Position = projectionMatrix*viewMatrix*w;
}`;
const CINTA_F = /* glsl */`
varying vec2 vU; varying vec3 vN, vV; flat varying int vI; uniform vec4 uForma[6]; uniform vec3 uTinta[6]; uniform sampler2D uRuido; uniform float uTiempo, uEspejo;
void main(){
  vec4 F = uForma[vI]; float u = clamp(vU.x, 0., 1.), v = clamp(vU.y, 0., 1.), t = uTiempo, d = length(vV); vec3 V = vV/max(d, 1.);
  float r1 = texture2D(uRuido, vec2(u*11. + t*.0021, .13 + F.w*.1 + t*.0013)).r, r2 = texture2D(uRuido, vec2(u*47. - t*.006*(1. + F.y*2.), .57 + F.w*.13)).r, r3 = texture2D(uRuido, vec2(u*3.1 - t*.0011, .81 + F.w*.07 + t*.0007)).r;
  float rayo = smoothstep(.30, .82, r1*.55 + r2*.45), trozo = smoothstep(.26, .62, r3 + F.y*.25);
  float pie = smoothstep(0., .03 + .03*r2, v), sube = exp(-v*(4.6 - 2.6*rayo)), filo = exp(-v*26.)*(.6 + .8*r2);
  float canto = 1./(abs(dot(vN, V))*1.5 + .22), lejos = smoothstep(0., .06, u)*smoothstep(1., .82, u);
  float b = pie*(sube*(.16 + 1.15*rayo) + filo*.9)*trozo*min(canto, 2.6)*lejos*F.x*(1. + F.y*.8);
  vec3 c = uTinta[vI], alta = mix(c, vec3(.62, .22, .95), .55); c = mix(c, alta, smoothstep(.12, .8, v)*.75); c += vec3(.9)*filo*.10*pie;
  if (uEspejo > .5) { float ho = clamp(-V.y*-1., 0., 1.); b *= .34*exp(-abs(V.y)*2.2); }
  gl_FragColor = vec4(min(c*b, 24.), 1.);
}`;
const SUMA = { transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

const MAR_V = 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }';
// Las agujas y las montañas se ven del revés en el mar: es la misma cuenta, en el punto del agua por el que se las mira, con lo que se refleja en lugar del cielo. Sin ellas, el hielo parecía flotar entre las estrellas.
const REVES_V = `attribute vec3 aTono; varying vec3 vW, vN, vC; void main(){ vN = normal; vC = aTono; vW = vec3(position.x, ${(2 * MAR).toFixed(1)} - position.y, position.z); gl_Position = projectionMatrix*viewMatrix*vec4(vW, 1.); }`;
const MAR_F = /* glsl */`
varying vec3 vW; uniform sampler2D uRuido; uniform vec3 uCam, uHorizonte, uArriba, uAstroD, uAstroC, uLuz;
#ifdef REVES
varying vec3 vN, vC;
#endif
void main(){
#ifdef REVES
  if (vW.y > ${(MAR - 0.5).toFixed(1)}) discard;   // las de verdad siguen 60 cm por debajo del agua: empezando justo en ella, las dos caras se cruzaban en una línea de puntos
  vec3 w = mix(uCam, vW, (uCam.y - ${MAR.toFixed(1)})/(uCam.y - vW.y));
#else
  vec3 w = vW;
#endif
  vec3 v = w - uCam; float d = length(v); v /= d; float cerca = exp(-d*.0035); vec2 p = w.xz;
  float a = texture2D(uRuido, p*.0031).r, b = texture2D(uRuido, p*.0117 + .37).r, g = texture2D(uRuido, p*.043 + .11).r, e = texture2D(uRuido, p*.21).r;
  float grieta = smoothstep(.030, .0, abs(a - .5 + (b - .5)*.22)) + smoothstep(.022, .0, abs(b - .47 + (g - .5)*.16))*.55, nieve = smoothstep(.54, .70, a*.55 + b*.45)*(.6 + .4*g);
  vec3 n = normalize(vec3((g - .5)*.05 + (e - .5)*.03*cerca, 1., (b - .5)*.05 + (g - .5)*.03)), r = reflect(v, n); float f = .05 + .95*pow(clamp(1. - max(dot(n, -v), 0.), 0., 1.), 5.);
  vec3 cielo = mix(uHorizonte, uArriba, 1. - exp(-max(r.y, 0.)*2.6));
#ifdef REVES
  vec3 N = normalize(vN), k = uAstroC*max(dot(N, uAstroD), 0.)*1.25 + vec3(.10, .27, .31)*max(.25 + .75*dot(N, vec3(-.29, .95, -.10)), 0.) + vec3(.45, .15, .12)*max(.25 + .75*dot(N, vec3(.37, .93, .05)), 0.) + vec3(.03, .05, .09) + uLuz*.4; float D = distance(uCam, vW);
  cielo = mix(cielo, mix(mix(vC, vec3(.46, .62, .68), .42)*k, uHorizonte, clamp((D - 40.)/760., 0., .8)), 1. - .4*smoothstep(0., 34., ${MAR.toFixed(1)} - vW.y));
#endif
  vec3 c = vec3(.012, .040, .085)*(.6 + .8*b) + uLuz*(grieta*.30*cerca + nieve*.42); c = mix(c, cielo, f*(1. - nieve*.8));
#ifndef REVES
  float s = max(dot(normalize(vec3(r.x, r.y*.42, r.z)), normalize(vec3(uAstroD.x, uAstroD.y*.42, uAstroD.z))), 0.); c += uAstroC*(pow(min(s, 1.), 260.)*2.2 + pow(min(s, 1.), 28.)*.10)*(.5 + .7*g);
#endif
  c = mix(uHorizonte, c, exp(-max(d - 200., 0.)/1500.)); gl_FragColor = vec4(min(max(c, 0.), 24.), 1.);
}`;

/** Una sola malla con todo lo que se refleja; se le da la vuelta en el sombreador. */
function delReves(lista, uniforms) {
  const P = [], N = [], C = []; for (const [g, color] of lista) { const p = g.attributes.position.array, n = g.attributes.normal.array, x = g.index?.array, m = x ? x.length : p.length / 3; for (let i = 0; i < m; i++) { const k = (x ? x[i] : i) * 3, c = color(p[k], p[k + 1], p[k + 2], n[k], n[k + 1], n[k + 2]); P.push(p[k], p[k + 1], p[k + 2]); N.push(n[k], n[k + 1], n[k + 2]); C.push(...lineal([c.r, c.g, c.b])); } g.dispose(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aTono', new THREE.Float32BufferAttribute(C, 3));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ defines: { REVES: 1 }, vertexShader: REVES_V, fragmentShader: MAR_F, uniforms, side: THREE.BackSide, toneMapped: false, blending: THREE.NoBlending })); m.frustumCulled = false; m.renderOrder = -6.5; return m;
}

export function crearAuroras(S, ruido, { horizonte, arriba, astro, colorAstro, reflejos = [] }) {
  const u = value => ({ value }), n = AURORALES.length, P = [], I = [], TRAMOS = 150, PISOS = 5, alturas = [0, 0.03, 0.12, 0.3, 0.6, 1];
  for (let i = 0; i < n; i++) { const b = P.length / 3; for (let k = 0; k <= TRAMOS; k++) { const q = k / TRAMOS, s = q < 0.5 ? q : q; for (let j = 0; j <= PISOS; j++) P.push(s, alturas[j], i); } for (let k = 0; k < TRAMOS; k++) for (let j = 0; j < PISOS; j++) { const a = b + k * (PISOS + 1) + j, c = a + PISOS + 1; I.push(a, c, a + 1, a + 1, c, c + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(P.length), 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const forma = AURORALES.map((a, i) => new THREE.Vector4(i < 4 ? 1 : 0, 0, 0, a.fase)), caja = AURORALES.map(a => new THREE.Vector4(a.x, a.ancho, a.y, a.alto)), tinta = AURORALES.map(a => new THREE.Vector3(...lineal(a.color))), comun = { uTiempo: S.uniformes.uTiempo, uForma: u(forma), uCaja: u(caja), uTinta: u(tinta), uRuido: u(ruido) };
  const hacer = e => { const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ vertexShader: CINTA_V, fragmentShader: CINTA_F, uniforms: { ...comun, uEspejo: u(e) }, side: THREE.DoubleSide, forceSinglePass: true, ...SUMA })); m.frustumCulled = false; m.renderOrder = e ? -6 : -8; return m; };
  const cielo = new THREE.Group(); cielo.add(hacer(0)); const reflejo = new THREE.Group(), luz = new THREE.Vector3(0.10, 0.16, 0.24), mar = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000).rotateX(-Math.PI / 2).translate(0, MAR, 0), new THREE.ShaderMaterial({ vertexShader: MAR_V, fragmentShader: MAR_F, uniforms: { uRuido: u(ruido), uCam: S.uniformes.uCam, uHorizonte: u(new THREE.Vector3(...lineal(horizonte))), uArriba: u(new THREE.Vector3(...lineal(arriba))), uAstroD: u(new THREE.Vector3(...astro).normalize()), uAstroC: u(new THREE.Vector3(...lineal(colorAstro))), uLuz: u(luz) }, depthWrite: false, toneMapped: false, blending: THREE.NoBlending }));
  mar.frustumCulled = false; mar.renderOrder = -7; reflejo.add(mar, hacer(1)); if (reflejos.length) reflejo.add(delReves(reflejos, mar.material.uniforms)); S.propio(cielo, { cubre: true }); S.propio(reflejo, { cubre: true, zona: 'fuera' });
  return { ruido, forma, tinta, luzMar: luz, /** Enciende una cortina: `v` de 0 a 1 (o más). */ async pon(i, v, seg = 2) { const a = forma[i].x; await S.anima(seg, k => { forma[i].x = a + (v - a) * k; }); }, /** Habla: se agita y brilla un momento. */ async habla(i, seg = 2.2, fuerza = 1) { await S.anima(seg, (_, k) => { forma[i].y = Math.sin(k * Math.PI) * fuerza; }); forma[i].y = 0; } };
}

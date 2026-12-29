// lejos.js · Las otras hojas del Atlas, a lo lejos: respiran, y de vez en cuando una se dobla hasta quedar en nada y se abre en otra parte. Es así como se salta.
// Se doblan de verdad, con el doblez de los mapas (el de Miura): 8 × 5 paneles y un solo número por hoja. Todas en una malla.
import * as THREE from 'three';
import { PAPEL } from './vista.js';

const f = x => { const s = (+x).toFixed(5); return s.includes('.') ? s : s + '.'; }, GA = 82 * Math.PI / 180, lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = t => t * t * (3 - 2 * t);
/** Dónde puede haber una: [x, y, z, largo] en las medidas de la hoja; y > 0 es la noche. */
const SITIOS = [[-330, 120, -40, 150], [250, 170, -60, 130], [-210, 250, -330, 190], [150, 90, 260, 120], [330, 230, -300, 170], [-120, 60, 330, 140], [-430, 190, 160, 180], [60, 330, 180, 130], [420, 100, 60, 150],
  [-250, -90, -330, 150], [230, -150, -420, 180], [-70, -230, -560, 200], [330, -80, -120, 130], [-360, -200, -60, 170]];
const N = 9;

const VERT = /* glsl */`
uniform mat4 uSitio[${N}]; uniform vec4 uEstado[${N}]; varying vec3 vR, vW; varying vec2 vUv2; flat varying vec4 vE;
void main(){
  int n = int(position.z + .5); vec4 e = uEstado[n]; float st = sin(e.x), ct = cos(e.x), q = 1./sqrt(1. + ct*ct*${f(Math.tan(GA) ** 2)}); vec2 im = mod(position.xy, 2.);
  float B = 1./8./${f(Math.sin(GA))}, A = ${f(2.2 / 4.96)}/5., H = A*st*${f(Math.sin(GA))}, S = B*ct*${f(Math.tan(GA))}*q, L = A*sqrt(1. - st*st*${f(Math.sin(GA) ** 2)}), Q = B*q;
  vec3 p = vec3(S*(position.x - 4.), H*(im.y - .5), -(L*(position.y - 2.5) + Q*(im.x - .5))); vec4 r = uSitio[n]*vec4(p, 1.); vR = r.xyz; vUv2 = vec2(position.x/8., position.y/5.); vE = e; vec4 w = modelMatrix*r; vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w;
}`;
const FRAG = /* glsl */`
varying vec3 vR, vW; varying vec2 vUv2; flat varying vec4 vE; uniform vec3 uCam; uniform mat3 uAHoja; uniform sampler2D uAguada, uDibujo; uniform int uCero;
${PAPEL}
void main(){
  vec3 N = normalize(cross(dFdx(vR), dFdy(vR))); float dist = distance(vW, uCam); vec3 mira = uAHoja*((vW - uCam)/max(dist, .01)); if (dot(N, mira) > 0.) N = -N; float der = gl_FrontFacing ? 0. : 1., cara = smoothstep(-30., 30., vR.y);
  vec2 uv = fract(vUv2*vec2(vE.z, 1.) + vec2(vE.y, 0.)); vec3 agua = texture2D(uAguada, clamp(uv, .01, .99)).rgb; float tin = texture2D(uDibujo, clamp(uv, .01, .99)).g; vec4 t = texture2D(uPapel, vUv2*vec2(9., 4.) + vE.y), t2 = texture2D(uPapel, vUv2*vec2(2.3, 1.) + vE.y);
  vec2 g = abs(fract(vUv2*vec2(8., 5.) - .5) - .5), dg = fwidth(vUv2*vec2(8., 5.)); float raja = max(1. - smoothstep(0., max(.02, dg.x), g.x), 1. - smoothstep(0., max(.02, dg.y), g.y));
  vec3 pap = vec3(.862, .791, .645)*(.9 + .2*t.r), alb = mix(pap, pap*agua*(1. - tin*.7), der); float c = dot(N, uSolR); vec3 pasa = uTras*mix(vec3(1.), agua, .85)*(1. - tin*.45)*(.42 + .9*(t.a*.6 + t2.a*.4) + raja*.4)*trasluz(mira);
  vec3 col = uSolC*(c > 0. ? alb*c : pasa*(-c)) + alb*cielo(N)*1.25; col *= 1. + raja*.14; gl_FragColor = vec4(min(max(aire(col, dist, cara), 0.), 48.), 1.);
}`;

export function crearLejos({ S, vista, r }) {
  const P = [], I = []; for (let n = 0; n < N; n++) { const v = P.length / 3; for (let j = 0; j < 6; j++) for (let i = 0; i < 9; i++) P.push(i, j, n); for (let j = 0; j < 5; j++) for (let i = 0; i < 8; i++) { const a = v + j * 9 + i, b = a + 1, c = a + 9, d = c + 1; I.push(a, b, d, a, d, c); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2000);
  const M = Array.from({ length: N }, () => new THREE.Matrix4()), E = Array.from({ length: N }, () => new THREE.Vector4()), m = new THREE.Mesh(g, vista.material(VERT, FRAG, { side: THREE.DoubleSide }, { uSitio: { value: M }, uEstado: { value: E } })); m.frustumCulled = false;
  const libres = SITIOS.map((_, i) => i), hojas = [], q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), z = new THREE.Vector3(); let t = 0;
  const saca = (noche = null) => { const l = libres.filter(i => noche === null || SITIOS[i][1] > 0 === noche), i = l[Math.floor(r() * l.length)]; libres.splice(libres.indexOf(i), 1); return i; };
  for (let n = 0; n < N; n++) { const i = saca(n < 6); hojas.push({ i, f: r() * 9, u: r(), w: 0.5 + r() * 0.12, gira: [r() * 0.7 - 0.2, r() * 6.28, r() * 0.9 - 0.45], v: (r() - 0.5) * 0.02, k: 1, pasa: 14 + n * 9 + r() * 20, noche: n < 6 }); E[n].set(0.4, hojas[n].u, 0.55 + r() * 0.3, 0); }
  /** k: 1 abierta, 0 doblada del todo y sin sitio. */
  const paso = dt => {
    t += dt; hojas.forEach((h, n) => {
      h.pasa -= dt; if (h.pasa < 0) { h.va = h.va === -1 ? 1 : -1; h.pasa = h.va < 0 ? 5.5 : 46 + r() * 50; if (h.va > 0) { const j = saca(h.noche); libres.push(h.i); h.i = j; h.u = r(); h.gira[1] = r() * 6.28; E[n].y = h.u; } } if (h.va) h.k = lim(h.k + h.va * dt / 4.6);
      const s = SITIOS[h.i], ab = suave(lim(h.k * 1.12 - 0.12)), re = 0.42 + 0.30 * Math.sin(t * 0.23 * (1 + h.w * 0.4) + h.f), es = s[3] * suave(lim(h.k * 9)); E[n].x = re * ab + 1.545 * (1 - ab); e.set(h.gira[0] + Math.sin(t * 0.05 + h.f) * 0.14 + (1 - ab) * 1.2, h.gira[1] + t * h.v + (1 - ab) * 2.4, h.gira[2] + Math.cos(t * 0.043 + h.f * 1.7) * 0.12, 'YXZ'); p.set(s[0] + Math.sin(t * 0.021 + h.f) * 14, s[1] + Math.sin(t * 0.033 + h.f * 2.1) * 9, s[2] + Math.cos(t * 0.019 + h.f) * 14); M[n].compose(p, q.setFromEuler(e), z.setScalar(Math.max(es, 1e-3)));
    });
  };
  paso(0); void S; return { malla: m, paso, hojas };
}

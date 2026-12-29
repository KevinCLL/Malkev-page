// vaso.js · El mar en un vaso. No se va al mirarlo, pero tampoco da sombra; y suena. Despierto está en su taburete; en el sueño, en lo alto de la escalera.
import * as THREE from 'three';
import { torno } from '../../motor/formas.js';
import { VELADA } from './suelo.js';

const V = `attribute float aQue; uniform float uTiempo, uAgita; varying vec3 vW, vN, vL; varying float vQ, vO;
float ola(vec2 p, float t){ return sin(p.x*92. + t*2.1)*.42 + sin(p.y*121. - t*1.7 + p.x*40.)*.33 + sin((p.x + p.y)*171. + t*3.1)*.2; }
void main(){ vec3 p = position, n = normal; vL = p; vQ = aQue; float a = .0032*(1. + uAgita*2.2); vO = 0.;
  if (aQue > .5 && aQue < 1.5) { float e = .002, h = ola(p.xz, uTiempo), k = 1. - smoothstep(.040, .0525, length(p.xz))*.55; p.y += h*a*k; vO = h; n = normalize(vec3((ola(p.xz - vec2(e, 0.), uTiempo) - ola(p.xz + vec2(e, 0.), uTiempo))*a/(2.*e), 1., (ola(p.xz - vec2(0., e), uTiempo) - ola(p.xz + vec2(0., e), uTiempo))*a/(2.*e))); }
  if (aQue > 2.5) { vec2 c = vec2(.012*sin(uTiempo*.31), .012*cos(uTiempo*.23)); float h = ola(c, uTiempo), g = (ola(c + vec2(.006, 0.), uTiempo) - h)*.5, co = cos(uTiempo*.17), se = sin(uTiempo*.17); p = vec3(p.x*co - p.z*se, p.y, p.x*se + p.z*co); p.y += p.x*g; p += vec3(c.x, .105 + h*a, c.y); n = vec3(n.x*co - n.z*se, n.y, n.x*se + n.z*co); }
  vec4 w = modelMatrix*vec4(p, 1.); vW = w.xyz; vN = mat3(modelMatrix)*n; gl_Position = projectionMatrix*viewMatrix*w; }`;
const F = `varying vec3 vW, vN, vL; varying float vQ, vO; uniform float uDonde, uMar;
//COMUN
void main(){
  if (abs(mundo(vW) - uDonde) > .5) discard; vec3 N = normalize(vN), Vv = normalize(uCam - vW); if (dot(N, Vv) < 0.) N = -N; float f = pow(clamp(1. - max(dot(N, Vv), 0.), 0., 1.), 4.); vec3 E = luzSueno(N, 1.), cielo = vec3(.62, .66, .78), H = normalize(Vv + normalize(vec3(-.6, .8, .5))); float es = pow(max(dot(N, H), 0.), 90.);
  if (vQ > 3.5) { gl_FragColor = vec4(vec3(.012, .009, .020) + cielo*(.03 + f*.5) + es*.4, 1.); return; }                       // la mancha del taburete
  if (vQ > 2.5) { gl_FragColor = vec4(vec3(.92, .90, .86)*E*1.25, 1.); return; }                                                // el barco de papel
  if (vQ > 1.5) { gl_FragColor = vec4(cielo*(.35 + .9*f) + es*1.8, clamp(.055 + f*.62 + es, 0., 1.)); return; }                    // el vidrio
  if (uMar < .5) discard; float h = vQ > .5 ? 1. : clamp(vL.y/.105, 0., 1.); vec3 c = mix(vec3(.004, .045, .085), vec3(.022, .21, .24), h*h); if (vQ > .5) { c = mix(c, vec3(.05, .36, .36), smoothstep(-.2, .9, vO)); c = mix(c, vec3(.88), smoothstep(.62, .95, vO + (texture2D(tGrano, vL.xz*9.).w - .5)*.9)*.85); c = mix(c, cielo, f*.7); } else c += vec3(.03, .10, .10)*pow(max(sin(vL.y*160. + sin(vL.x*90. + uTiempo*2.)*1.2), 0.), 4.)*h;
  gl_FragColor = vec4(c*E*1.35 + es*(vQ > .5 ? 1.5 : .15), 1.);
}`;
const marca = (g, q) => { g.setAttribute('aQue', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(q), 1)); g.deleteAttribute('uv'); return g; };
function piezas() {
  const lado = marca(new THREE.CylinderGeometry(0.0545, 0.0515, 0.094, 40, 1, true).translate(0, 0.058, 0), 0), cara = marca(new THREE.CircleGeometry(0.0545, 40, 0).rotateX(-Math.PI / 2).translate(0, 0.105, 0), 1); { // la superficie, con anillos para que ondule
    const P = [], N = [], I = [], n = 14, m = 40; for (let i = 0; i <= n; i++) for (let k = 0; k < m; k++) { const r = 0.0545 * i / n, a = k / m * 6.28318; P.push(Math.cos(a) * r, 0.105, Math.sin(a) * r); N.push(0, 1, 0); if (i) { const o = (i - 1) * m, k1 = (k + 1) % m; I.push(o + k, o + k1, o + m + k, o + k1, o + m + k1, o + m + k); } } cara.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); cara.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); cara.setIndex(I); marca(Object.assign(cara), 1); }
  const vidrio = marca(torno([[0, 0], [0.050, 0], [0.053, 0.003], [0.0625, 0.155], [0.0600, 0.1565], [0.0588, 0.155], [0.0515, 0.013], [0, 0.011]], 48), 2); const b = new THREE.BufferGeometry(), l = 0.013, w = 0.0042, h = 0.0045; b.setAttribute('position', new THREE.Float32BufferAttribute([-l, h, 0, 0, 0, w, 0, 0, -w, l, h, 0, 0, h * 0.7, w * 1.5, 0, h * 0.7, -w * 1.5, 0, 0.014, 0, -l * 0.42, 0.002, 0, l * 0.42, 0.002, 0], 3)); b.setIndex([0, 1, 4, 0, 5, 2, 3, 4, 1, 3, 2, 5, 0, 2, 1, 3, 1, 2, 7, 8, 6]); b.computeVertexNormals(); return { mar: [lado, cara, marca(b, 3)], vidrio };
}
/** El vaso, en los dos sitios. `mesa`: el asiento del taburete; `alto`: lo más alto de la escalera. */
export function crearVaso(S, suelo, mesa, alto) {
  const uAgita = { value: 0 }, { mar, vidrio } = piezas(), G = {}; const mancha = marca(new THREE.CircleGeometry(0.075, 28).rotateX(-Math.PI / 2), 4); { const p = mancha.attributes.position; for (let i = 1; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i) + 1e-9), k = 0.72 + 0.28 * Math.sin(a * 3 + 1) * Math.sin(a * 5) + 0.35 * Math.max(0, Math.cos(a - 0.4)); p.setXYZ(i, p.getX(i) * k, 0, p.getZ(i) * k); } }
  for (const [id, p, d] of [['mesa', mesa, 0], ['alto', alto, 1]]) { const uMar = { value: 1 }, o = suelo.mat(V, F, { uDonde: { value: d }, uMar, uAgita }, { side: THREE.DoubleSide }), t = suelo.mat(V, F, { uDonde: { value: d }, uMar, uAgita }, { ...VELADA, side: THREE.DoubleSide }), g = new THREE.Group(), vuelca = new THREE.Group(); g.position.copy(p); g.add(vuelca); const mares = mar.map(x => new THREE.Mesh(x, o)), v = new THREE.Mesh(vidrio, t); v.renderOrder = 8; vuelca.add(...mares, v); let m = null; if (!d) { m = new THREE.Mesh(mancha, o); m.position.set(0.05, 0.003, 0.02); m.visible = false; g.add(m); } S.propio(g); G[id] = { g, vuelca, mares, uMar, m }; }
  return { ...G, agita: uAgita, /** Tumbado y sin mar, como queda después. */ volcado(si) { const q = G.mesa; q.vuelca.rotation.z = si ? -Math.PI / 2 - 0.02 : 0; q.vuelca.position.set(si ? -0.09 : 0, si ? 0.0605 : 0, 0); q.vuelca.rotation.y = 0; for (const x of q.mares) x.visible = !si; q.m.visible = !!si; } };
}

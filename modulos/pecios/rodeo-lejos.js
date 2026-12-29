// rodeo-lejos.js · El Rodeo visto desde la cabina de la Libélula: un aro hecho a retales, atado por un fuelle a una bola en la que se ven puertas. De noche y con una sola luz. Unos 7.000 triángulos y cuatro dibujos.
//   mundo: { …, modelo: rodeito, aspecto: { giro: 0 } }      rodeito(THREE) → Object3D de radio 1
import * as K from './kit.js';
import { SALAS, S5, cascoF, TONOS, A, G, BOCA, VENTANA, RM, W } from './rodeo-casa.js';
import { agujeroSuelto } from './agujero.js';

export function rodeito(THREE) {
  const P = [], N = [], C = [], c = new THREE.Color(), hsl = {}, { lugar } = K; let r = 23, antes = ''; const az = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const mete = (g, color, m = null) => { const q = (m ? K.en(g, m) : g).toNonIndexed(); c.set(color); P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) C.push(c.r, c.g, c.b); };
  const TELA = [...TONOS.mar, ...TONOS.sol, ...TONOS.papel, ...TONOS.noche, ...TONOS.teja, ...TONOS.lila], retal = () => { let k; do k = TELA[az() * TELA.length | 0]; while (k === antes); antes = k; c.set(k).getHSL(hsl); c.setHSL(hsl.h, hsl.s, Math.min(.9, hsl.l * (.92 + az() * .18))); return `#${c.getHexString()}`; };
  for (const s of SALAS) { const F = cascoF(s), n = Math.round((s.b - s.a) / G(21)), vs = [0, .1, .24, .38, .5, .62, .76, .9, 1]; for (let i = 0; i < n; i++) for (let j = 0; j < 8; j++) mete(K.panel(F, { u0: s.a + (s.b - s.a) * i / n, u1: s.a + (s.b - s.a) * (i + 1) / n, v0: vs[j], v1: vs[j + 1], nu: 3, nv: 2, grosor: .06, junta: .025, bisel: .03 }), retal()); }
  // el fuelle, aro a aro, y el marco de la puerta
  const eje = (q, y = BOCA.y) => { const [x, h, z] = A(BOCA.fi, q, y); return lugar(x, h, z, 0, -BOCA.fi); };
  for (let i = 0; i < 9; i++) mete(new THREE.CylinderGeometry(1.32, 1.12, .2, 18, 1, true).rotateX(Math.PI / 2), i % 2 ? '#24566b' : '#2c6e7a', eje(6.3 + i * .36)), mete(new THREE.CylinderGeometry(1.12, 1.32, .18, 18, 1, true).rotateX(Math.PI / 2), i % 2 ? '#1f4a5c' : '#256170', eje(6.48 + i * .36)); mete(new THREE.TorusGeometry(1.36, .1, 6, 22), '#c9a067', eje(9.45));
  mete(new THREE.BoxGeometry(1.75, 2.7, .3), '#24566b', lugar(0, 1.1, -.1)); mete(new THREE.BoxGeometry(2.0, .22, .4), '#f0b93a', lugar(0, 2.5, -.08)); for (const s of [-1, 1]) mete(new THREE.BoxGeometry(.2, 2.6, .4), '#f0b93a', lugar(s * .92, 1.1, -.08));
  // los amarres: dos cabos y el muelle de la Libélula
  for (const [a, y] of [[-30, 2.6], [-58, 2.6], [-44, .7]]) { const p = A(G(a), RM + W + .1, y), q = A(BOCA.fi, 9.4, a === -44 ? 1.2 : 3.2); mete(K.palo(p, q, .045, 5), '#f3ead6'); } mete(new THREE.BoxGeometry(1.6, .12, 8), '#a87c4f', lugar(1.6, -.5, 6.4, 0, .18));
  const geo = new THREE.BufferGeometry(); for (const [n, a] of [['position', P], ['normal', N], ['color', C]]) geo.setAttribute(n, new THREE.Float32BufferAttribute(a, 3));
  const casco = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .64, metalness: .08 }));
  // la única luz: el ventanal de la proa. Alguien pidió que no la apagaran
  const F = cascoF(S5.proa), alto = y => 1 - S5.proa.fuera.v(y), a = VENTANA.a, vid = K.superficie((u, v) => { const q = F(a[0] + (a[a.length - 1] - a[0]) * u, alto(VENTANA.y0 + (VENTANA.y1 - VENTANA.y0) * v)); return q.p.map((x, i) => x + q.n[i] * .07); }, 10, 3), luz = new THREE.Mesh(vid, new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb45c').multiplyScalar(1.5), side: THREE.DoubleSide }));
  const nave = new THREE.Group(), hoyo = agujeroSuelto(), [x, , z] = A(BOCA.fi, 12.4, 0); hoyo.position.set(x, 2.33, z); hoyo.scale.setScalar(3); nave.add(casco, luz, hoyo); nave.position.set(-2.5, -1.2, 3.4); const g = new THREE.Group(), gira = new THREE.Group(); gira.add(nave); gira.rotation.set(.5, -.12, -.06, 'YXZ'); gira.scale.setScalar(1 / 10.6); g.add(gira); return g;
}

// mecedora-lejos.js · La Mecedora vista desde la cabina de la Libélula, cuando aún es un punto que crece. Las mismas superficies del casco, sin bisel: unos 5.000 triángulos en dos dibujos.
//   mundo: { …, modelo: mecedorita }      mecedorita(THREE) → Object3D de radio 1
import * as K from './kit.js';
import { cascoF, cProaF, cPopaF, cLadoF, cAbsideF, cRecF, fCOC, CASCO, VENTANA, Z } from './mecedora-casa.js';

export function mecedorita(THREE) {
  const P = [], N = [], C = [], c = new THREE.Color(), hsl = {}; let r = 41; const azar = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const mete = (g, color, m = null) => { const q = (m ? K.en(g, m) : g).toNonIndexed(); c.set(color); P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) C.push(c.r, c.g, c.b); };
  let antes = ''; const retal = () => { let k; do k = CASCO[Math.floor(azar() * CASCO.length)]; while (k === antes); antes = k; c.set(k).getHSL(hsl); c.setHSL(hsl.h, hsl.s, Math.min(0.9, hsl.l * (0.92 + azar() * 0.2))); return `#${c.getHexString()}`; };
  const cubre = (F, us, vs, n = [3, 3], salta = () => false) => { for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < vs.length - 1; j++) if (!salta(i, j)) mete(K.panel(F, { u0: us[i], u1: us[i + 1], v0: vs[j], v1: vs[j + 1], nu: n[0], nv: n[1], grosor: 0.05, junta: 0.02, bisel: 0.03 }), retal()); };
  const v = [0.02, 0.13, 0.24, 0.35, 0.44, 0.56, 0.65, 0.76, 0.87, 0.98], y0 = fCOC.v(VENTANA.y0) * 2, y1 = fCOC.v(VENTANA.y1) * 2, PI = Math.PI;
  cubre(cascoF, [-2.2, -3.4, -4.5, -5.6, -7, -8.4], v, [2, 2]); cubre(cProaF, [0, 0.52, 1.05, 1.57, 2.09, 2.62, PI], [0.04, 0.28, y0]); cubre(cProaF, [0, 0.52, 1.05, 1.57, 2.09, 2.62, PI], [y1, 0.96]); cubre(cPopaF, [0, 0.6, 1.1, 2.04, 2.54, PI], [0.04, 0.36, 0.68, 0.96]);
  for (const s of [-1, 1]) { cubre(cLadoF(s), [2.7, 4.05], v, [2, 2]); cubre(cAbsideF(s), [0, 0.62, 1.16, PI - 1.16, PI - 0.62, PI], [0.04, 0.3, 0.52, 0.74, 0.96]); } cubre(cRecF, [0.1, -1.1], [0.1, 0.3, 0.5, 0.7, 0.9]);
  // patines, antena, chimenea y el tendedero, con su calcetín
  for (const s of [-1, 1]) { const p = []; for (let i = 0; i <= 18; i++) { const a = -0.62 + 1.24 * i / 18; p.push(K.V3(s * 1.75, 7.72 - 9.5 * Math.cos(a), Z.lado - 1 + 9.5 * Math.sin(a))); } mete(K.tubo(p, 0.14, { lados: 6 }), '#8a6350'); for (const a of [-0.3, 0, 0.3]) mete(K.palo([s * 1.75, 7.78 - 9.5 * Math.cos(a), Z.lado - 1 + 9.5 * Math.sin(a)], [s * 1.6, -0.3, Z.lado - 1 + 9.5 * Math.sin(a)], 0.07, 5), '#9a90b0'); }
  mete(K.palo([0.9, 2.7, -6.6], [0.9, 4.5, -6.6], 0.04, 5), '#e4dcee'); mete(K.palo([0.6, 4.15, -6.6], [1.2, 4.15, -6.6], 0.03, 4), '#e4dcee'); mete(K.esfera(0.09, 8), '#ffc27a', K.lugar(0.9, 4.55, -6.6)); mete(K.cilindro(0.18, 0.7, 10), '#b9704e', K.lugar(-1.2, 2.8, -7.4));
  mete(K.palo([-2.6, 2.6, -2.6], [-2.6, 3.7, -2.6], 0.03, 4), '#c9b3f2'); mete(K.palo([2.6, 2.6, -2.6], [2.6, 3.7, -2.6], 0.03, 4), '#c9b3f2'); mete(K.tubo(K.panza([-2.6, 3.66, -2.6], [2.6, 3.66, -2.6], 0.22, 10), 0.016, { lados: 4 }), '#f3e9dc'); mete(K.caja(0.16, 0.34, 0.05, 0.02), '#ecaabb', K.lugar(0.7, 3.24, -2.6)); mete(K.caja(0.3, 0.13, 0.05, 0.02), '#ecaabb', K.lugar(0.79, 3.06, -2.6));
  const geo = new THREE.BufferGeometry(); for (const [n, a] of [['position', P], ['normal', N], ['color', C]]) geo.setAttribute(n, new THREE.Float32BufferAttribute(a, 3));
  // la ventana corrida y los ojos de buey: oscuros, con una luz de noche dentro
  const vid = K.une(K.superficie((a, t) => cProaF(a, K.mezcla(y0, y1, t)).p, 18, 2, { u0: 0, u1: PI }), ...[-1, 1].map(s => { const q = cAbsideF(s)(PI / 2, 0.55); return [K.disco(0.4, 20), K.orienta(q.p.map((x, i) => x + q.n[i] * 0.08), q.n)]; })), g = new THREE.Group(), e = 1 / 6.9;
  const casco = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.08 })), luz = new THREE.Mesh(vid, new THREE.MeshStandardMaterial({ color: '#1c1436', roughness: 0.25, metalness: 0.2, emissive: '#ffb45e', emissiveIntensity: 0.22, side: THREE.DoubleSide }));
  for (const m of [casco, luz]) { m.scale.setScalar(e); m.position.set(0, -1.15 * e, 5.2 * e); g.add(m); } return g;
}

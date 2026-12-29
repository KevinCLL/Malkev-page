// trastero-lejos.js · El Trastero visto desde la cabina de la Libélula: El Abismo entero y, delante, seis cajas muy pequeñas que no tienen prisa. Unos 2.300 triángulos y tres dibujos.
//   mundo: { …, modelo: trasterillo, aspecto: { giro: 0 } }      trasterillo(THREE) → Object3D de radio 1
import * as K from './kit.js';
import { CAJAS, CUBIERTA, PISTA, BAHIA } from './trastero-casa.js';
import { abismoSuelto } from './abismo.js';

export function trasterillo(THREE) {
  const P = [], N = [], C = [], c = new THREE.Color(); let r = 17; const az = () => (r = (r * 16807) % 2147483647) / 2147483647, { lugar } = K;
  const mete = (g, color, m = null) => { const q = (m ? K.en(g, m) : g).toNonIndexed(); c.set(color); P.push(...q.attributes.position.array); N.push(...q.attributes.normal.array); for (let i = 0; i < q.attributes.position.count; i++) C.push(c.r, c.g, c.b); };
  const caja = (x0, y0, z0, x1, y1, z1, color, b = 0.03) => mete(K.bloque(x1 - x0, y1 - y0, z1 - z0, b, 1), color, lugar((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2));
  /** Una caja a tablas o a chapas: cada cara, en paños de color parecido. */
  const forra = (id, l, n, m = 0.08) => { const q = CAJAS[id], a = [q.x0 - m, q.y - 0.12, q.z0 - m], b = [q.x1 + m, q.y + q.h + 0.12, q.z1 + m]; caja(...a, ...b, l[0]); for (const [eje, s] of [[0, 1], [0, -1], [2, 1], [2, -1]]) { const w = eje ? b[0] - a[0] : b[2] - a[2], h = b[1] - a[1]; for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) { const u = -w / 2 + w * (i + 0.5) / n[0], v = a[1] + h * (j + 0.5) / n[1], M = eje ? lugar((a[0] + b[0]) / 2 + u, v, s > 0 ? b[2] : a[2]) : lugar(s > 0 ? b[0] : a[0], v, (a[2] + b[2]) / 2 + u, 0, Math.PI / 2); mete(new THREE.BoxGeometry(w / n[0] - 0.05, h / n[1] - 0.05, 0.07), l[az() * l.length | 0], M); } } };
  forra('entrada', ['#7a4fd0', '#6d44c2', '#cfc6da'], [2, 2]); forra('taller', ['#b87a38', '#c98a45', '#a86d30'], [5, 1]); forra('cocina', ['#5f9fae', '#6fb0ba', '#528d9c'], [3, 3]); forra('altillo', ['#a98a68', '#b59674', '#9c7d5c'], [2, 4]); forra('obra', ['#a49db4', '#8d84a4'], [3, 1]); forra('mirador', ['#5d34a8', '#6a6478', '#4d3a86'], [3, 2]);
  // la pista, la cubierta y lo que no cupo dentro
  caja(CUBIERTA.x0, -0.34, CUBIERTA.z0, CUBIERTA.x1, -0.1, CUBIERTA.z1, '#a87c4f'); caja(PISTA.x0, -0.4, PISTA.z0, PISTA.x1, -0.12, PISTA.z1, '#6a6478'); mete(new THREE.RingGeometry(1.7, 2.0, 28).rotateX(-Math.PI / 2), '#ffb45c', lugar(1.9, -0.08, 7.2));
  for (const [x, z, w, y] of [[-2.4, -5, 0.8, 4.95], [-1.6, -5.3, 0.6, 4.95], [-2.2, -5, 0.55, 5.6], [0.6, -7, 0.75, 4.95], [1.1, -6.6, 0.5, 4.95]]) mete(new THREE.BoxGeometry(w, w * 0.8, w * 0.9), '#c79f78', lugar(x, y + w * 0.4, z, 0, az())); mete(K.palo([2.0, 4.9, -8], [2.0, 7.4, -8], 0.05, 6), '#d9b27c'); mete(K.palo([1.4, 6.9, -8], [2.6, 6.9, -8], 0.035, 5), '#d9b27c');
  const geo = new THREE.BufferGeometry(); for (const [n, a] of [['position', P], ['normal', N], ['color', C]]) geo.setAttribute(n, new THREE.Float32BufferAttribute(a, 3)); geo.translate(-1, -2.2, 3.4);
  const nave = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05 })), luces = [];
  // lo que se ve encendido: la puerta, el ventanal y las balizas
  for (const [x, y, z, w, h, g] of [[0, 1.15, 0.02, 1.1, 2, 0], [-0.5, 1.5, BAHIA.z0 - 0.02, 4.4, 2.6, Math.PI], ...[[-1.5, 3.6], [5.3, 3.6], [-1.5, 11], [5.3, 11]].map(([a, b]) => [a, 0.1, b, 0.28, 0.28, 0])]) luces.push(K.en(new THREE.PlaneGeometry(w, h), lugar(x, y, z, 0, g)));
  const luz = new THREE.Mesh(K.une(...luces).translate(-1, -2.2, 3.4), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb45c').multiplyScalar(1.6), side: THREE.DoubleSide })), barco = new THREE.Group(); barco.add(nave, luz); barco.scale.setScalar(0.0175); barco.position.set(-0.585, 0.5, 0.25); barco.rotation.set(0.36, -0.16, -0.05, 'YXZ');
  const g = new THREE.Group(), hoyo = abismoSuelto({ abre: 0.6 }); hoyo.renderOrder = -30; g.add(hoyo, barco); return g;
}

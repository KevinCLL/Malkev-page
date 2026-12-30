// paquete.js · El paquete de Tuerca: papel de estraza, cordel y una etiqueta que no cuenta toda la verdad. Lo usa el capítulo de Linterna en los dos sitios.
//   const q = paquete(S)      dentro de `preparar`: q.cerrado (piezas del paquete entero), q.abierto (el papel extendido), q.pila(gastada) (una pila), q.sitios (dónde queda cada pila en el papel)
import * as THREE from 'three';
import * as K from './kit.js';
import { mat } from './obra.js';
import { manuscrito, MANOS } from './letra.js';
import { pila } from './rodeo-muebles.js';
const { PI, sin, abs, hypot } = Math, { lugar, une } = K;

export const LADO = .2, ALTO = .176;
/** Una pila de las gordas. Gastada tiene el mismo color, pero con menos ganas. */
export const pilaDe = gastada => pila(gastada ? '#5b5270' : '#7a5fc0');

export function paquete(S) {
  const papel = mat.papel('#b8905c'), cordel = mat.tela('#efe4cc'), t = (x, s, a, b, w, q, o = {}) => manuscrito(x, s, a, b, q, { ancho: w, ajusta: true, alinea: 'center', mano: MANOS.limpia, color: '#3a2f52', ...o });
  const etiqueta = S.lamina(150, 84, (x, w, h) => { x.fillStyle = '#f3ead6'; x.fillRect(-2, -2, w + 4, h + 4); x.strokeStyle = '#c4674a'; x.lineWidth = 2; x.strokeRect(5, 5, w - 10, h - 10); t(x, '3 pilas', w * .54, h * .5, w * .74, h * .32); t(x, 'Contadas. T.', w * .54, h * .8, w * .72, h * .17, { color: '#c4674a' }); x.fillStyle = '#6b4a3a'; x.beginPath(); x.arc(w * .1, h * .5, 4, 0, 7); x.fill(); });
  const L = LADO, A = ALTO, g = .0032, tag = (m) => [[K.en(new THREE.PlaneGeometry(.082, .046), m), etiqueta], [K.en(new THREE.PlaneGeometry(.082, .046), K.por(m, lugar(0, 0, -.0008, 0, PI))), mat.papel('#e6d9bd')]];
  // cerrado: un bulto con las esquinas dobladas, dos vueltas de cordel y una lazada
  const picos = [-1, 1].flatMap(s => [[1, 0], [-1, 0]].map(([k]) => { const f = new THREE.Shape([[0, 0], [L * .5, 0], [L * .25, L * .27]].map(([x, y]) => new THREE.Vector2(x - L * .25, y))); return [new THREE.ShapeGeometry(f), lugar(s * (L / 2 + .0012), k > 0 ? A * .12 : A * .88, 0, 0, s * PI / 2, k > 0 ? 0 : PI)]; }));
  const cerrado = [[une([K.bloque(L, A, L, .017, 3), lugar(0, A / 2, 0)], ...picos), papel],
    [une(...[0, 1].map(k => { const q = L / 2 + g * .6, p = [[-q, .006], [-q, A - .006], [-q + .008, A + g * .6], [q - .008, A + g * .6], [q, A - .006], [q, .006], [q - .008, -.0005], [-q + .008, -.0005], [-q, .006]]; return K.tubo(p.map(([a, y]) => k ? [0, y, a] : [a, y, 0]), g, { lados: 6 }); }),
      ...[-1, 1].map(s => K.tubo(K.curva([[0, A + g, 0], [s * .022, A + .02, .012], [s * .047, A + .017, .006], [s * .03, A + .006, -.008], [0, A + g, 0]], 18), g * .8, { lados: 5 })), K.tubo(K.curva([[0, A + g, 0], [-.012, A + .006, .03], [-.03, A + .002, .055]], 8), g * .7, { lados: 5 }), K.tubo(K.curva([[0, A + g, 0], [.008, A + .0095, .028], [.018, A + .0115, .052], [.0222, A + .008, .0622], [.0226, A + .002, .0632]], 14), g * .7, { lados: 5 })), cordel], ...tag(lugar(.052, A + .0045, .052, -PI / 2, 0, .35))];
  // abierto: la hoja extendida, con sus dobleces y las puntas levantadas
  const n = 14, hoja = new THREE.PlaneGeometry(.5, .5, n, n).rotateX(-PI / 2), P = hoja.attributes.position, az = S.azar('paquete'); for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), r = hypot(x, z), e = Math.max(abs(x), abs(z)); P.setY(i, .003 + .011 * Math.max(0, e - .1) / .15 * (.5 + .5 * sin(x * 31 + z * 17)) + (e > .11 && e < .15 ? .012 : 0) + Math.max(0, r - .24) ** 2 * 5.5 + az() * .003 * (e > .1)); } hoja.computeVertexNormals();
  const abierto = [[hoja, { ...papel, dosCaras: true }], [K.tubo(K.curva([[-.2, .02, .06], [-.13, .02, .16], [.02, .016, .2], [.1, .02, .15], [.16, .022, .19], [.23, .03, .1], [.19, .024, -.02]], 26), g * .8, { lados: 5 }), cordel], ...tag(lugar(.155, .022, -.14, -PI / 2, 0, -.5))];
  return { cerrado, abierto, pila: pilaDe, sitios: [[-.047, -.047], [.047, -.047], [-.047, .047], [.047, .047]].map(([x, z]) => new THREE.Vector3(x, .006, z)), gira: k => new THREE.Quaternion().setFromEuler(new THREE.Euler(0, k * 1.7, 0)) };
}

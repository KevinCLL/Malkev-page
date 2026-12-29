// cuerpos.js · Lo que está de pie sobre el cometa sin ser del cometa: la Libélula, y las sombras de quien anda por aquí.
// La Libélula va como una pieza que se mueve, aunque no se mueva: aquí el sol da la vuelta y la luz guardada no valdría.
import * as THREE from 'three';
import { ponerLibelula } from '../../motor/libelula.js';
import { CUERPOS } from './suelo.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/** La Libélula posada en `en` (el suelo bajo la barriga), con la proa a `yaw`. */
export function posarNave(S, en, yaw = 0) {
  const partes = [], M = new THREE.Matrix4().makeRotationY(yaw).setPosition(0, 0, 0), T = Object.create(S);
  T.pieza = (g, m, op = {}) => { partes.push([g, m, op.en]); }; T.cristal = (g, op = {}) => { const { en: e, zona, choca, fino, ...m } = op; partes.push([g, m, e]); }; T.choque = () => {};
  T.rotulo = ({ texto, ancho, alto, en: e, color, tam = 0.62, px = 220, mate = {} }) => { const w = Math.round(ancho * px), h = Math.round(alto * px); partes.push([new THREE.PlaneGeometry(ancho, alto), S.lamina(w, h, g => { g.font = `600 ${h * tam}px "Exo 2", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(texto, w / 2, h / 2); }, { rugosidad: 0.85, ...mate }), e]); };
  const l = ponerLibelula(T, { en: M, salida: false }), malla = S.movil(partes, null, { en: new THREE.Matrix4().makeTranslation(en.x, en.y, en.z), id: 'libelula' }), aqui = v => v.clone().add(en), eje = (x, y, z) => aqui(V3(x, y + 1.32, z).applyMatrix4(new THREE.Matrix4().makeRotationY(yaw + Math.PI / 2))); for (const v of l.lados) S.salida({ en: aqui(v), radio: 2.6, texto: 'Subir a la Libélula' });
  // lo que da sombra: el cuerpo, la cola y los dos pares de alas
  return { malla, centro: aqui(l.centro), topes: [[1.7, 0.95], [0.9, 1.0], [0.1, 1.0], [-0.7, 0.9], [-1.6, 0.6], [-2.5, 0.5], [-3.2, 0.45]].map(([x, r]) => { const p = eje(x, -0.25, 0); return { x: p.x, y: p.y, z: p.z, r }; }), sombra: [[eje(-0.4, 0.05, 0), 0.62, eje(1.7, 0.05, 0), 0.74], [eje(-3.3, -0.08, 0), 0.14, eje(-0.9, 0.04, 0), 0.30], [eje(1.1, 1.0, 3.2), 0.26, eje(0.45, 0.62, 0.3), 0.16], [eje(1.1, 1.0, -3.2), 0.26, eje(0.45, 0.62, -0.3), 0.16], [eje(-1.35, 0.9, 2.9), 0.25, eje(-0.3, 0.55, 0.3), 0.16], [eje(-1.9, 0.75, -2.4), 0.25, eje(-0.3, 0.55, -0.3), 0.16]] };
}

/** Las sombras de quien se mueve, hechas de cápsulas: el capitán, el gato, la sonda y, si se está cerca, la nave. */
export function crearSombras(S, { comun, andares, nave }) {
  const A = comun.uCuerA.value, B = comun.uCuerB.value, caja = comun.uCuerCaja.value, X = V3(), Y = V3(), Z = V3(), a = V3(), b = V3(), P = V3(), frente = V3(0, 0, 1), o = { gato: null, sonda: null }; let paso = 0, dobla = 0;
  // la primera cápsula va siempre; las otras (la escafandra y la cola, las aletas y la antena), si la nave no anda cerca y sobra sitio
  const FORMA = { gato: [[0, 0.18, -0.13, 0.085, 0, 0.27, 0.2, 0.07], [0, 0.35, 0.1, 0.12, 0, 0.36, 0.11, 0.12], [0, 0.22, -0.2, 0.03, 0, 0.48, -0.3, 0.024]], sonda: [[0, 0.28, 0, 0.17, 0, 0.82, 0, 0.115], [-0.25, 0.26, -0.04, 0.045, 0.25, 0.26, -0.04, 0.045], [0, 0.85, -0.05, 0.02, 0, 1.24, -0.22, 0.016]] };
  o.paso = dt => {
    const c = S.capitan, up = andares.up, v = c.enSuelo ? c.vel.length() : 0; paso += (Math.min(1, v / 2.4) - paso) * (1 - Math.exp(-dt * 8)); dobla += ((c.enSuelo ? Math.max(0, andares.baja) : 0.12) - dobla) * (1 - Math.exp(-dt * 12)); Y.copy(up); Z.copy(c.mira).negate(); Z.addScaledVector(Y, -Z.dot(Y)); if (Z.lengthSq() > 1e-3) frente.copy(Z).normalize(); Z.copy(frente); X.crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y); P.copy(c.pos);
    let n = 0; const pon = (x0, y0, z0, r0, x1, y1, z1, r1) => { A[n].set(P.x + X.x * x0 + Y.x * y0 + Z.x * z0, P.y + X.y * x0 + Y.y * y0 + Z.y * z0, P.z + X.z * x0 + Y.z * y0 + Z.z * z0, r0); B[n].set(P.x + X.x * x1 + Y.x * y1 + Z.x * z1, P.y + X.y * x1 + Y.y * y1 + Z.y * z1, P.z + X.z * x1 + Y.z * y1 + Z.z * z1, r1); n++; }, m = Math.sin(andares.fase) * 0.34 * paso, d = dobla, aire = c.enSuelo ? 0 : 0.28;
    pon(0, 1.63 - d, 0, 0.172, 0, 1.67 - d, -0.02, 0.172); pon(0, 1.33 - d, 0.08, 0.262, 0, 0.98 - d * 0.9, 0.07, 0.205); pon(0.11, 0.9 - d * 0.8, 0, 0.10, 0.12, 0.06 + Math.max(0, m) * 0.2, -m + aire, 0.075); pon(-0.11, 0.9 - d * 0.8, 0, 0.10, -0.12, 0.06 + Math.max(0, -m) * 0.2, m + aire * 0.6, 0.075); pon(0.3, 1.36 - d, 0, 0.092, 0.37 + aire * 0.5, 0.86 - d * 0.6, m * 0.8 - aire, 0.076); pon(-0.3, 1.36 - d, 0, 0.092, -0.37 - aire * 0.5, 0.86 - d * 0.6, -m * 0.8 - aire, 0.076);
    let r = 1.35; a.copy(P).addScaledVector(Y, 0.95); caja.set(a.x, a.y, a.z, r); const mete = (q, R) => { const l = b.set(caja.x, caja.y, caja.z).distanceTo(q); if (l + R <= caja.w) return; if (l + caja.w <= R) { caja.set(q.x, q.y, q.z, R); return; } const w = (l + R + caja.w) / 2, k = (w - caja.w) / l; caja.set(caja.x + (q.x - caja.x) * k, caja.y + (q.y - caja.y) * k, caja.z + (q.z - caja.z) * k, w); };
    const cerca = nave && nave.centro.distanceToSquared(P) < 3000; for (const q of ['gato', 'sonda']) { const g = o[q], f = FORMA[q]; if (!g?.visible) continue; for (const [i, e] of f.entries()) { if (i && cerca) break; a.set(e[0], e[1], e[2]).applyMatrix4(g.matrixWorld); if (a.distanceToSquared(P) > 2500) break; b.set(e[4], e[5], e[6]).applyMatrix4(g.matrixWorld); A[n].set(a.x, a.y, a.z, e[3]); B[n].set(b.x, b.y, b.z, e[7]); n++; if (!i) { X.copy(a).add(b).multiplyScalar(0.5); mete(X, 0.85); } } }
    if (cerca) { for (const [p, rp, q, rq] of nave.sombra) { if (n >= CUERPOS) break; A[n].set(p.x, p.y, p.z, rp); B[n].set(q.x, q.y, q.z, rq); n++; } mete(nave.centro, 4.4); } for (; n < CUERPOS; n++) A[n].w = 0;
  }; return o;
}

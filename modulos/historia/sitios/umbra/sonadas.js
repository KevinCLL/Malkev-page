// sonadas.js · Lo que no está: una farola, una puerta y un teléfono. Solo se ven de reojo. Mirados de frente se deshacen en ceniza; al apartar la vista, la ceniza vuelve a su sitio.
// No dan sombra, los alumbra la luz del sueño y suenan donde no hay aire. En el sueño, en cambio, son lo único que tiene color.
import * as THREE from 'three';
import { torno, tubo, cajaRedonda } from '../../motor/formas.js';
import { coser, tapar, desgranar } from './dibujo.js';
import { lim, suave } from './relieve.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Tr = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1)), por = (A, B) => new THREE.Matrix4().multiplyMatrices(A, B);
const VERDE = { color: '#1f6b52' }, ORO = { color: '#d9a441' }, ROJO = { color: '#c23f2c' }, ROJO2 = { color: '#a8321f' }, CREMA = { color: '#f3e3c0' }, NEGRO = { color: '#2a2236' }, MOSTAZA = { color: '#e3a420' }, AZUL = { color: '#2f5d9e' };

function farola() {
  const p = [], pon = (g, o, M) => p.push([g, M || null, o]);
  pon(torno([[0, -0.10], [0.20, -0.10], [0.20, 0.03], [0.172, 0.06], [0.172, 0.30], [0.15, 0.34], [0.105, 0.38], [0.088, 0.46], [0.108, 0.50], [0.108, 0.53], [0.078, 0.56], [0.060, 0.66], [0.050, 1.30], [0.064, 1.32], [0.064, 1.36], [0.048, 1.38], [0.041, 2.30], [0.058, 2.32], [0.058, 2.36], [0.040, 2.40], [0.040, 2.52], [0.070, 2.60], [0.118, 2.64], [0.118, 2.665], [0, 2.665]], 40), VERDE);
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; pon(cajaRedonda(0.03, 0.20, 0.012, 0.005), VERDE, Tr(Math.sin(a) * 0.172, 0.18, Math.cos(a) * 0.172, 0, a, 0)); } pon(tubo([[-0.30, 2.44, 0], [0.30, 2.44, 0]], 0.014, { lados: 10, trozos: 6 }), VERDE); for (const s of [-1, 1]) { pon(new THREE.SphereGeometry(0.027, 18, 12), ORO, Tr(s * 0.30, 2.44, 0)); pon(tubo([[s * 0.05, 2.18, 0], [s * 0.15, 2.24, 0], [s * 0.21, 2.35, 0], [s * 0.20, 2.43, 0]], 0.009, { lados: 8, trozos: 12 }), VERDE); }
  // el farol: seis vidrios que se abren hacia arriba
  const r0 = 0.105, r1 = 0.185, y0 = 2.665, y1 = 3.06; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, b = a + Math.PI / 3, P = (r, y, t) => [Math.sin(t) * r, y, Math.cos(t) * r]; pon(tubo([P(r0, y0, a), P(r1, y1, a)], 0.0095, { lados: 7, trozos: 3 }), VERDE); const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([...P(r0 * 0.985, y0, a), ...P(r0 * 0.985, y0, b), ...P(r1 * 0.985, y1, b), ...P(r1 * 0.985, y1, a)], 3)); q.setIndex([0, 1, 2, 0, 2, 3]); q.computeVertexNormals(); pon(q, { color: '#ffd9a0', brillo: 1.5 }); }
  pon(torno([[0.19, 3.05], [0.215, 3.06], [0.215, 3.08], [0.13, 3.18], [0.06, 3.22], [0.06, 3.26], [0.035, 3.28], [0.022, 3.33], [0.030, 3.36], [0, 3.40]], 6, { filo: 10 }), VERDE); pon(new THREE.SphereGeometry(0.055, 18, 14), { color: '#fff0d0', brillo: 9 }, Tr(0, 2.86, 0)); return p;
}
export const PUERTA = { medio: 0.465, alto: 2.07 };
/** El marco va en el plano z = 0 y se cruza por el centro; la hoja se abre hacia −z. */
function puerta() {
  const p = [], pon = (g, o, M) => p.push([g, M || null, o]), { medio: m, alto: h } = PUERTA; for (const s of [-1, 1]) { pon(cajaRedonda(0.095, h + 0.09, 0.15, 0.010), CREMA, Tr(s * (m + 0.0475), (h + 0.09) / 2 - 0.05, 0)); pon(cajaRedonda(0.055, h + 0.02, 0.185, 0.012), CREMA, Tr(s * (m + 0.075), (h + 0.02) / 2 - 0.05, 0)); }
  pon(cajaRedonda(m * 2 + 0.25, 0.115, 0.165, 0.012), CREMA, Tr(0, h + 0.0575, 0)); pon(cajaRedonda(m * 2 + 0.31, 0.035, 0.215, 0.010), CREMA, Tr(0, h + 0.128, 0)); pon(cajaRedonda(m * 2 + 0.04, 0.05, 0.20, 0.008), { color: '#8a6a50' }, Tr(0, -0.018, 0));
  const A = 1.42, H = por(Tr(-m + 0.012, 0, -0.045), Tr(0, 0, 0, 0, A, 0)), w = m * 2 - 0.02, pan = (x, y, a, b) => { for (const s of [-1, 1]) { pon(cajaRedonda(a, b, 0.012, 0.005), ROJO2, por(H, Tr(x, y, s * 0.0215))); pon(cajaRedonda(a - 0.07, b - 0.07, 0.016, 0.007), ROJO, por(H, Tr(x, y, s * 0.026))); } }; pon(cajaRedonda(w, h - 0.025, 0.042, 0.006), ROJO, por(H, Tr(w / 2, h / 2 + 0.008, 0))); for (const x of [0.25, 0.69]) { pan(x, 1.52, 0.33, 0.86); pan(x, 0.46, 0.33, 0.62); }
  for (const s of [-1, 1]) { pon(torno([[0, 0], [0.028, 0], [0.028, 0.006], [0.011, 0.012], [0.011, 0.034], [0.027, 0.046], [0.031, 0.060], [0.024, 0.072], [0, 0.076]], 24), ORO, por(H, Tr(w - 0.075, 0.99, s * 0.021, s * Math.PI / 2, 0, 0))); pon(cajaRedonda(0.20, 0.045, 0.008, 0.003), ORO, por(H, Tr(w / 2, 0.93, s * 0.024))); } pon(torno([[0, 0], [0.032, 0], [0.032, 0.005], [0.012, 0.010], [0, 0.010]], 24), ORO, Tr(m + 0.052, 1.16, 0.079, Math.PI / 2, 0, 0)); pon(new THREE.SphereGeometry(0.0095, 12, 8), CREMA, Tr(m + 0.052, 1.16, 0.090)); return p;
}
function telefono() {
  const p = [], pon = (g, o, M) => p.push([g, M || null, o]), y = 0.745; pon(torno([[0, y - 0.026], [0.225, y - 0.026], [0.243, y - 0.018], [0.243, y - 0.006], [0.235, y], [0, y]], 48), AZUL); pon(torno([[0.036, 0.20], [0.050, 0.24], [0.030, 0.30], [0.022, 0.50], [0.034, 0.60], [0.048, 0.66], [0.10, y - 0.03]], 24), AZUL); for (let k = 0; k < 3; k++) { const a = k * 2.0944 + 0.5, c = Math.cos(a), s = Math.sin(a); pon(tubo([[c * 0.03, 0.27, s * 0.03], [c * 0.11, 0.20, s * 0.11], [c * 0.19, 0.06, s * 0.19], [c * 0.235, -0.03, s * 0.235]], 0.015, { lados: 9, trozos: 16 }), AZUL); }
  // el cuerpo, más ancho por abajo y con la cara inclinada
  const cu = cajaRedonda(0.20, 0.105, 0.19, 0.022, 4), q = cu.attributes.position; for (let i = 0; i < q.count; i++) { const h = (q.getY(i) + 0.0525) / 0.105, z = q.getZ(i); q.setX(i, q.getX(i) * (1 - 0.30 * h)); q.setZ(i, (z > 0 ? z * (1 - 0.62 * h) : z * (1 - 0.10 * h)) - 0.012 * h); } cu.computeVertexNormals(); pon(cu, MOSTAZA, Tr(0, y + 0.0525, 0)); for (const s of [-1, 1]) { pon(cajaRedonda(0.020, 0.036, 0.045, 0.008), MOSTAZA, Tr(s * 0.052, y + 0.118, -0.040)); }
  const inc = Tr(0, y + 0.064, 0.058, -0.72 + Math.PI / 2, 0, 0); pon(torno([[0, 0], [0.052, 0], [0.052, 0.006], [0.046, 0.010], [0, 0.010]], 40), CREMA, inc); pon(torno([[0.0, 0.010], [0.040, 0.010], [0.040, 0.0145], [0.0, 0.0145]], 40), ORO, inc); pon(torno([[0, 0.0145], [0.0155, 0.0145], [0.0155, 0.0165], [0, 0.0165]], 24), CREMA, inc); for (let k = 0; k < 10; k++) { const a = 0.9 + k * 0.50; pon(new THREE.CylinderGeometry(0.0058, 0.0058, 0.0008, 14), NEGRO, por(inc, Tr(Math.sin(a) * 0.0285, 0.0150, Math.cos(a) * 0.0285))); }
  const T = Tr(0, y + 0.150, -0.036); pon(tubo([[-0.098, -0.004, 0], [-0.070, 0.018, 0], [0, 0.026, 0], [0.070, 0.018, 0], [0.098, -0.004, 0]], 0.0125, { lados: 14, trozos: 26 }), MOSTAZA, T); for (const s of [-1, 1]) pon(torno([[0, 0.012], [0.019, 0.012], [0.030, 0.0], [0.031, -0.016], [0.026, -0.022], [0, -0.022]], 26), MOSTAZA, por(T, Tr(s * 0.095, -0.004, 0, 0, 0, s * 0.16)));
  const riz = []; for (let i = 0; i <= 150; i++) { const t = i / 150, a = i * 0.9; riz.push([-0.10 - 0.05 * Math.sin(t * Math.PI) + Math.cos(a) * 0.0065, y + 0.135 - 0.118 * t - 0.03 * Math.sin(t * Math.PI) + Math.sin(a) * 0.0065, -0.030 - 0.03 * t]); } pon(tubo(riz, 0.0017, { lados: 5, trozos: 300 }), NEGRO); pon(tubo([[0, y + 0.012, -0.095], [0.02, y + 0.008, -0.17], [0.05, y - 0.02, -0.25], [0.07, 0.40, -0.262], [0.12, 0.04, -0.30], [0.30, 0.012, -0.36], [0.46, -0.03, -0.30]], 0.0032, { lados: 6, trozos: 60 }), NEGRO); return p;
}

/** Las tres, con su mirada. `D`: los materiales (dibujo.js). `al(id, paso, o)`: avisos. */
export async function crearSonadas(S, D, suelo, puntos, { respiro = async () => {}, al = () => {}, granos = 1 } = {}) {
  const lista = [], cam = V(), fr = V(), q = V(), C = suelo.comun, SMAX = 4.2;
  for (const [id, partes, ry, eje, radio, choque] of [
    ['farola', farola(), 0.3, [0.2, 3.3], 0.20, [new THREE.CylinderGeometry(0.15, 0.2, 3.2, 10).translate(0, 1.6, 0)]], ['puerta', puerta(), null, [0.1, 2.1], 0.50, [new THREE.BoxGeometry(0.10, 2.2, 0.16).translate(-0.515, 1.1, 0), new THREE.BoxGeometry(0.10, 2.2, 0.16).translate(0.515, 1.1, 0), new THREE.BoxGeometry(1.1, 0.15, 0.16).translate(0, 2.16, 0), new THREE.BoxGeometry(0.05, 2.05, 0.90).translate(-0.40, 1.02, -0.50)]], ['telefono', telefono(), 1.25, [0.1, 0.9], 0.22, [new THREE.CylinderGeometry(0.24, 0.12, 0.76, 12).translate(0, 0.38, 0)]],
  ]) {
    const g = coser(partes, S), p = puntos[id], raiz = new THREE.Group(), uVe = { value: 0 }, uCae = { value: SMAX }, giro = id === 'puerta' ? Math.atan2(-puerta.n[0], -puerta.n[1]) + Math.PI : ry; await tapar(g, respiro, { suelo: 0 }); g.computeBoundingBox();
    const malla = new THREE.Mesh(g, D.sonada(uVe, uCae, g.boundingBox.max.y)), ceniza = new THREE.Points(desgranar(g, Math.round((id === 'telefono' ? 1500 : 3200) * granos), id.length, p.y), D.grano(uCae)); ceniza.renderOrder = 7; raiz.add(malla, ceniza); raiz.position.copy(p); raiz.rotation.y = giro; S.propio(raiz); raiz.updateMatrixWorld(true); for (const c of choque) { c.computeVertexNormals?.(); }
    const tope = S.movil(choque.map(c => [c, 'madera']), null, { en: { x: p.x, y: p.y, z: p.z, ry: giro }, choca: true, invisible: true }); tope.choca = false;
    lista.push({ id, p, raiz, malla, ceniza, uVe, uCae, tope, giro, s: SMAX, ve: 0, vuelta: 0, eje, radio, visto: 0, frente: false, suelta: 0, entera: false, seguidos: 0 });
  }
  const M = { lista, de: Object.fromEntries(lista.map(o => [o.id, o])), SMAX, /** Todo fuera hasta que se diga lo contrario. */ apagadas: false, tolera: [0.17, 0.30],
    /** El ángulo que hay entre lo que se mira y una cosa, sin contar lo que ocupa. */
    aparta(o) { cam.copy(S.camara.position); fr.copy(S.capitan.mira); let m = 9; for (let k = 0; k <= 5; k++) { q.set(o.p.x, o.p.y + o.eje[0] + (o.eje[1] - o.eje[0]) * k / 5, o.p.z).sub(cam); const d = q.length(), a = Math.acos(lim(q.dot(fr) / Math.max(d, 1e-3), -1, 1)) - Math.atan(o.radio / Math.max(d, 0.05)) * 0.85; if (a < m) m = a; } return Math.max(0, m); },
    paso(dt, { dormido, linterna }) {
      const c = S.camara, vf = Math.tan(c.fov * Math.PI / 360), hf = vf * c.aspect, k = Math.min(1, Math.atan(Math.min(vf, hf)) / 0.56), [a0, a1] = M.tolera;
      for (const o of lista) {
        const an = M.aparta(o), d = o.p.distanceTo(c.position), quita = dormido ? false : M.apagadas || linterna; if (o.frente ? an > a1 * k : an < a0 * k) { o.frente = !o.frente; o.suelta = 0; } o.suelta += dt; const cae = !dormido && (o.frente || quita);
        if (cae) { if (o.s < 0.02 && !quita) { o.visto++; al(o.id, 'cae', { veces: o.visto, d }); } o.s = Math.min(SMAX, o.s + dt); } else if (o.suelta > 0.12 || dormido) { const t = o.s; o.s = dormido ? 0 : Math.max(0, Math.min(o.s, 2.6) - dt * (1.5 + o.s)); if (t > 0 && o.s === 0 && !dormido) al(o.id, 'vuelve', { d }); }
        o.ve = 1 - suave(0.04, 0.50, o.s); o.uCae.value = o.s; o.uVe.value = o.s < 0.62 ? 1 - lim(o.s / 0.6) : 0; o.malla.visible = dormido || o.s < 0.62 || C.uPuertaA.value.w > 0.01; o.ceniza.visible = !dormido && o.s > 0.03 && o.s < SMAX; o.tope.choca = !!dormido;
      }
    } }; return M;
}
/** Hacia dónde queda el camino visto desde la puerta: lo pone el sitio. */
puerta.n = [0.92, -0.39]; export const ponHaciaPuerta = (x, z) => { const l = Math.hypot(x, z); puerta.n = [x / l, z / l]; }; export const haciaPuerta = () => puerta.n;

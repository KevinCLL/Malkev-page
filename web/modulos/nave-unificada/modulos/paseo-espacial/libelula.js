// libelula.js · La Libélula, la lanzadera de La Malkevnia: cuelga bajo la panza, a la altura del puente, con las alas plegadas.
//   yield* ponLibelula({ T, MAT, luzQ, luzL, solido, sg, baja }, { x, y, z, panza }) → { alas (Mesh), rotulos(R, tinta), centro, focos, dispose() }   (por partes, como el casco)
// (x, y, z) es el centro del fuselaje y `panza`, la altura de la chapa de la que cuelga. Mide 6 m, con la cabina hacia proa (+X).
// Es la de la biblia de la nave: una burbuja partida en dos, cuatro alas translúcidas y siete segmentos violeta en la cola.
import * as THREE from 'three';
import { DEL_PROCESADOR } from './ritmo.js';

const TAU = Math.PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const LARGO = 3.15, ANCHO = 0.66;   // un ala

function texturaAla() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d', DEL_PROCESADOR), n = 6, azar = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  g.fillStyle = 'rgba(207,232,255,.26)'; g.fillRect(0, 0, 512, 128);
  const nervio = (k, u) => { const f = k / (n - 1); return 5 + (f * 0.94) * 122 * (0.22 + 0.78 * suave(0, 0.5, u)) + Math.sin(u * 3 + k) * 2.2 * f; };   // nacen juntos en la raíz y se abren
  g.lineCap = 'round'; g.strokeStyle = 'rgba(226,241,255,.72)';
  for (let k = 0; k < n; k++) { g.lineWidth = k === 0 ? 8 : k < 3 ? 2.6 : 1.7; g.beginPath(); for (let i = 0; i <= 64; i++) g.lineTo(i * 8, nervio(k, i / 64)); g.stroke(); }
  g.strokeStyle = 'rgba(226,241,255,.46)'; g.lineWidth = 1.2;
  for (let k = 0; k < n - 1; k++) for (let x = 10; x < 512; x += 13 + azar(k, x) * 13) { const u = x / 512, d = (azar(x, k) - 0.5) * 9; g.beginPath(); g.moveTo(x, nervio(k, u)); g.lineTo(x + d, nervio(k + 1, u)); g.stroke(); }
  g.fillStyle = 'rgba(122,79,208,.9)'; g.fillRect(432, 3, 34, 11);   // la celda oscura de la punta, violeta
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function* ponLibelula({ T, MAT, luzQ, luzL, solido, sg, baja }, { x: X, y: Y, z: Z, panza }) {
  const P = (x, y, z) => V(X + x, Y + y, Z + z), M = new THREE.Matrix4().makeTranslation(X, Y, Z);
  const vidrio = { c: [0.055, 0.06, 0.17], r: 0.07, m: 0.12, e: 0 }, n = sg(30);
  T.con(M, () => {
    // fuselaje: tórax perla con silla lavanda y vientre de grafito
    T.usa(MAT.perlaLisa, 401); T.torno([[-1.02, 0.2], [-0.9, 0.36], [-0.5, 0.6], [0.05, 0.75], [0.62, 0.79], [1.2, 0.72], [1.66, 0.56], [1.9, 0.4]], 0, 0, n, { suave: 0.4 });
    T.usa(MAT.lavanda, 402); T.torno([[0.02, 0.76], [0.06, 0.785], [0.5, 0.815], [0.66, 0.815], [0.7, 0.79]], 0, 0, n, { suave: 0.7 });
    T.usa(MAT.grafitoLiso, 403); T.caja(0.35, -0.62, 0, 0.95, 0.2, 0.36, 0.1); T.caja(1.45, -0.42, 0, 0.45, 0.14, 0.3, 0.08);
    // la cabina: una burbuja partida en dos por el nervio central; vista de frente parece que mire
    T.usa(MAT.perlaLisa, 405); T.torno([[1.3, 0.62], [1.36, 0.715], [1.5, 0.745], [1.58, 0.7]], 0.03, 0, n, { suave: 0.4 });
    T.con(new THREE.Matrix4().makeTranslation(1.84, 0.05, 0).multiply(new THREE.Matrix4().makeScale(1.06, 0.93, 1.08)), () => {
      T.usa(vidrio, 404); T.bola(V(), 0.7, sg(44), sg(28)); T.usa(MAT.perlaLisa, 404); T.cil(V(0, 0, -0.05), V(0, 0, 0.05), 0.716, 0.716, sg(56));
      T.usa(MAT.grafitoLiso, 404); T.cil(V(0, -0.2, 0), V(0, -0.176, 0), 0.678, 0.684, sg(48)); for (const s of [-1, 1]) { const e = V(Math.sin(0.86), 0, s * Math.cos(0.86)).multiplyScalar(0.011); T.cil(e.clone().negate(), e, 0.707, 0.707, sg(52)); }
    });
    T.usa(MAT.perlaLisa, 403); T.caja(2.12, -0.52, 0, 0.3, 0.12, 0.2, 0.07);
    T.usa(MAT.metal, 406); for (const s of [-1, 1]) T.cil(V(2.4, -0.38, s * 0.16), V(2.78, -0.5, s * 0.3), 0.018, 0.008, 6);   // antenas
    // cola: siete segmentos violeta
    for (let k = 0; k < 7; k++) { const a = -1.0 - k * 0.345, r0 = 0.27 - k * 0.022, r1 = r0 - 0.018; T.usa(MAT.violeta, 407 + k); T.torno([[a - 0.305, r1 * 0.8], [a - 0.29, r1], [a - 0.02, r0], [a, r0 * 0.8]], 0.02, 0, sg(20), { suave: 0.5 }); T.usa(MAT.grafitoLiso, 407); T.cil(V(a - 0.36, 0.02, 0), V(a - 0.28, 0.02, 0), r1 * 0.72, r1 * 0.72, sg(16), false); }
    T.usa(MAT.tobera, 415); T.cil(V(-3.44, 0.02, 0), V(-3.62, 0.02, 0), 0.07, 0.115, 14, false); T.cil(V(-3.62, 0.02, 0), V(-3.46, 0.02, 0), 0.105, 0.05, 14, false);
    // propulsores en la raíz de las alas y tren recogido
    for (const s of [-1, 1]) {
      T.usa(MAT.grafitoLiso, 416); T.caja(-0.12, 0.12, s * 0.74, 0.42, 0.17, 0.13, 0.06); T.usa(MAT.tobera, 416); T.cil(V(-0.52, 0.12, s * 0.75), V(-0.82, 0.12, s * 0.77), 0.09, 0.15, sg(18), false); T.cil(V(-0.82, 0.12, s * 0.77), V(-0.56, 0.12, s * 0.75), 0.14, 0.05, sg(18), false);
      T.usa(MAT.metal, 417); for (const x of [1.2, 0.45, -0.3]) { T.tubo([V(x, -0.62, s * 0.34), V(x - 0.32, -0.94, s * 0.5), V(x - 0.86, -0.86, s * 0.42)], 0.04, 8); T.usa(MAT.asidero, 417); T.cil(V(x - 0.8, -0.87, s * 0.43), V(x - 0.98, -0.845, s * 0.4), 0.06, 0.05, 8); T.usa(MAT.metal, 417); }
    }
    // trampilla de acceso desde el puente y mordazas que la sujetan
    const alto = panza - Y; T.usa(MAT.perlaLisa, 418); T.cil(V(0.36, 0.72, 0), V(0.36, alto + 0.03, 0), 0.46, 0.5, sg(28), false); T.usa(MAT.grafitoLiso, 418); for (const y of [0.86, alto - 0.07]) T.cil(V(0.36, y - 0.05, 0), V(0.36, y + 0.05, 0), 0.55, 0.55, sg(28)); T.usa(MAT.asidero, 418); T.caja(0.36, (0.86 + alto) / 2, 0.5, 0.16, 0.02, 0.05, 0.01);
    for (const s of [-1, 1]) for (const x of [-0.62, 1.22]) { const r = x < 0 ? 0.56 : 0.73; T.usa(MAT.lavanda, 419); T.caja(x, (0.5 + alto) / 2, s * 0.92, 0.11, (alto - 0.5) / 2, 0.08, 0.03); T.caja(x, 0.42, s * (r + 0.92) / 2, 0.11, 0.08, (0.92 - r) / 2 + 0.12, 0.03); T.usa(MAT.asidero, 419); T.caja(x, 0.42, s * (r - 0.02), 0.12, 0.1, 0.03, 0.01); }
  });
  yield;
  // un anillo de luz entre cada dos segmentos: se encienden de uno en uno, muy despacio
  const m = sg(14); for (let k = 0; k < 7; k++) { const x = -1.325 - k * 0.345, r = (0.252 - k * 0.022) * 0.86, q = (d, a) => P(x + d, 0.02 + Math.cos(a) * r, Math.sin(a) * r); for (let i = 0; i < m; i++) { const a0 = i / m * TAU, a1 = (i + 1) / m * TAU; luzQ(q(-0.018, a0), q(-0.018, a1), q(0.018, a1), q(0.018, a0), '#8a5cff', 1.5, 2 + k / 7 * 0.999); } }
  for (const s of [-1, 1]) { luzL(P(0.92, 0.3, s * 0.725), P(1.34, 0.28, s * 0.655), 0.03, V(0, 0.38, s * 0.92).normalize(), '#b89cf0', 1.3); luzL(P(-1.9, panza - Y - 0.02, s * 1.7), P(2.6, panza - Y - 0.02, s * 1.7), 0.06, V(0, -1, 0), '#cfc4ff', 1.5);
    // reflejo de esos focos en cada mitad de la burbuja
    const q = (a, d) => { const e = 0.74 + d; return P(1.84 + Math.cos(e) * Math.cos(a) * 0.748, 0.05 + Math.sin(e) * 0.657, Math.cos(e) * Math.sin(a) * 0.763); }; for (let k = 0; k < 6; k++) { const a0 = s * 0.56 - 0.33 + k * 0.11, a1 = a0 + 0.11, g0 = 0.04 * Math.sin((k + 0.02) / 6 * Math.PI), g1 = 0.04 * Math.sin(Math.min(k + 1, 5.98) / 6 * Math.PI); luzQ(q(a0, -g0), q(a1, -g1), q(a1, g1), q(a0, g0), '#cfc4ff', 0.95); }
  }

  yield;
  // alas plegadas sobre la cola, como un tejadillo; la trasera izquierda llega siempre tarde
  const p = [], nn = [], uv = [], ix = [], nu = 16, nw = 4;
  for (const [s, raiz, abre, cae, l] of [[1, [0.5, 0.66, 0.14], 0.1, 0.34, 1], [-1, [0.5, 0.66, -0.14], 0.1, 0.34, 1], [1, [-0.05, 0.54, 0.2], 0.17, 0.6, 0.93], [-1, [-0.05, 0.54, -0.2], 0.29, 0.5, 0.93]]) {
    const d = V(-1, -0.035, s * abre).normalize(), w = V(0, -Math.sin(cae), s * Math.cos(cae)).addScaledVector(d, -V(0, -Math.sin(cae), s * Math.cos(cae)).dot(d)).normalize(), nor = V().crossVectors(d, w).multiplyScalar(s > 0 ? 1 : -1).normalize(), b = p.length / 3;
    if (nor.y < 0) nor.negate();
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nw; j++) {
      const u = i / nu, t = j / nw, f = (0.2 + 0.8 * suave(0, 0.42, u)) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.8) / 0.2), 2.2))), q = P(...raiz).addScaledVector(d, u * LARGO * l).addScaledVector(w, t * f * ANCHO * l).addScaledVector(nor, 0.05 * Math.sin(t * Math.PI) * f + 0.012 * Math.sin(t * 9 + u * 4) * f);
      p.push(q.x, q.y, q.z); nn.push(nor.x, nor.y, nor.z); uv.push(u, 1 - t * f);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nw; j++) { const k = b + i * (nw + 1) + j; ix.push(k, k + 1, k + nw + 2, k, k + nw + 2, k + nw + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  yield; const tex = texturaAla(), op = { map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }, mat = baja ? new THREE.MeshBasicMaterial({ ...op, color: 0x8ea6cc }) : new THREE.MeshStandardMaterial({ ...op, roughness: 0.34, metalness: 0, emissive: 0xbfd8ff, emissiveMap: tex, emissiveIntensity: 0.34 });
  const alas = new THREE.Mesh(g, mat); alas.name = 'alas de la Libélula'; alas.renderOrder = 2; alas.receiveShadow = !baja;

  // distancia: cabina y tórax, cola, alas y acceso
  const caps = (x, y, z, a, b2, r, yc = 0) => { const c = Math.min(b2, Math.max(a, x)); return Math.hypot(x - c, y - yc, z) - r; };
  solido([X - 3.7, Y - 1.05, Z - 1.1, X + 2.75, panza, Z + 1.1], (x, y, z) => { x -= X; y -= Y; z -= Z; return Math.min(caps(x, y, z, 0, 1.2, 0.8), caps(x, y, z, 1.8, 1.92, 0.78, 0.05), caps(x, y, z, -3.45, -0.8, 0.27, 0.02), Math.max(-2.75 - x, x - 0.4, 0.15 - y, y - 0.72, Math.abs(z) - 0.75), Math.max(Math.hypot(x - 0.36, z) - 0.5, 0.6 - y, y - (panza - Y)), Math.max(Math.abs(x - 0.45) - 0.95, -0.95 - y, y + 0.4, Math.abs(z) - 0.5)); });
  return {
    alas, centro: P(0.6, 0, 0), focos: [-1.4, 0.35, 2.1].flatMap(x => [-1, 1].map(s => ({ p: P(x, panza - Y - 0.12, s * 1.7), k: 1.15, r: 6.5 }))),
    rotulos(R, tinta) { R.texto('LIBÉLULA', P(0.62, -0.13, 0.795), V(1, 0, 0), V(0, 1, 0), 0.13, tinta, 1, 0.012); R.texto('LIBÉLULA', P(0.62, -0.13, -0.795), V(-1, 0, 0), V(0, 1, 0), 0.13, tinta, 1, 0.012); },
    dispose() { g.dispose(); mat.dispose(); tex.dispose(); },
  };
}

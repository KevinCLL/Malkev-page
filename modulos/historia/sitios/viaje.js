// viaje.js · La cabina de La Libélula: dos asientos, una burbuja partida en dos y un hangar que se queda atrás. Dura unos veinte segundos y se puede saltar.
// El mundo de cada capítulo no está horneado: sale de `cap.mundo.aspecto` (CONTRATO-CAPITULOS.md, apartado 6) o de `cap.mundo.modelo`.
import * as THREE from 'three';
import { torno, tubo, cajaRedonda, plancha, rectangulo, junta, deListas } from '../motor/formas.js';
import { crearMundo, crearEstelas } from '../motor/mundo.js';
import { ponerGato } from '../personajes/gato.js';
import { ponHangar, TECHO } from './viaje/hangar.js';
import { ponCabina } from './viaje/cabina.js';

const PI = Math.PI, TAU = PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), caja = (a, b, c) => new THREE.BoxGeometry(a, b, c), lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = x => { x = lim(x); return x * x * (3 - 2 * x); };
const Tr = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, e = 1) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(e, e, e));
/** Dónde va el capitán, y la burbuja. */
export const ASIENTO = { x: -0.33, y: 0.42, z: 0.16 }, BURBUJA = { x: 0, y: 0.92, z: -0.12, r: 1.02 };
export const ficha = { id: 'viaje', nombre: 'La Libélula', clase: 'nave', mundo: null, gravedad: 1, entorno: 'espacio', entrada: { x: ASIENTO.x, y: 0, z: ASIENTO.z, yaw: 0, pitch: -0.04 }, polvo: 0.25, finura: 0.34, celda: 0, ventana: [0.62, 0.34, -0.7] };
const aro = (l, n) => torno(l.slice().reverse(), n);

/** Un dado de veinte: las caras de enfrente suman veintiuno. `cara(n, dir)`: el giro que enseña el número `n` a quien mira desde `dir`. */
function dado20(r) {
  const geo = new THREE.IcosahedronGeometry(r, 0), p = geo.attributes.position, uv = new Float32Array(120), C = [], num = []; for (let f = 0; f < 20; f++) { const v = [0, 1, 2].map(i => V().fromBufferAttribute(p, f * 3 + i)), c = v[0].clone().add(v[1]).add(v[2]).divideScalar(3); C.push({ n: c.clone().normalize(), u: v[0].clone().sub(c).normalize() }); const x = f % 5, y = f / 5 | 0; [[0.5, 0.98], [0.02, 0.1], [0.98, 0.1]].forEach(([a, b], i) => uv.set([(x + a) / 5, 1 - (y + 1 - b) / 4], (f * 3 + i) * 2)); }
  let k = 0; const orden = [20, 2, 14, 8, 17, 5, 11, 18, 15, 12]; C.forEach((c, i) => { if (num[i]) return; num[i] = orden[k++]; num[C.findIndex(d => d.n.dot(c.n) < -0.99)] = 21 - num[i]; }); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return { geo, pinta(g, w, h) { const a = w / 5, b = h / 4; g.fillStyle = '#5b2fc0'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; for (let f = 0; f < 20; f++) { const x = (f % 5) * a, y = (f / 5 | 0) * b; g.strokeStyle = 'rgba(214,190,255,.55)'; g.lineWidth = a * 0.03; g.beginPath(); g.moveTo(x + a * 0.5, y + b * 0.06); g.lineTo(x + a * 0.05, y + b * 0.88); g.lineTo(x + a * 0.95, y + b * 0.88); g.closePath(); g.stroke(); g.fillStyle = '#ffe3a1'; g.font = `700 ${b * 0.34}px "Exo 2", sans-serif`; g.fillText(num[f], x + a * 0.5, y + b * 0.62); if (num[f] === 6 || num[f] === 9) g.fillRect(x + a * 0.4, y + b * 0.79, a * 0.2, b * 0.03); } },
    cara(n, d) { const c = C[num.indexOf(n)], u = V(0, 1, 0).addScaledVector(d, -d.y).normalize(), base = (z, y) => new THREE.Matrix4().makeBasis(V().crossVectors(y, z), y, z); return new THREE.Quaternion().setFromRotationMatrix(base(d, u).multiply(base(c.n, c.u).transpose())); } };
}

export async function construir(S) {
  const r = S.azar('libelula'), Z = { zona: 'cabina' }, P = (g, m, en, o = {}) => S.pieza(g, m, { en, choca: false, ...Z, ...o }), F = { choca: false };
  S.zona('cabina', { nombre: '', caja: [[-40, -20, -60], [40, 30, 40]], eco: 0.05, centro: [0, 1.1, -0.1], sondas: false }); S.sondeo([[-0.92, 0.45, -1.02], [0.92, 1.85, 0.8]]); S.sondeo([[-3.3, -0.9, -9], [3.3, 3.7, 3.2]]); S.progreso(0.2, 'Calentando el motor');
  const GRAF = { base: 'casco-oscuro', color: '#3a3158' }, PERLA = { tipo: 'chapa', color: '#a79fc0', rugosidad: 0.4, metal: 0.1 }, LAV = { tipo: 'chapa', color: '#756c97', rugosidad: 0.42, metal: 0.12 }, CUERO = { base: 'cuero', color: '#43344f', rugosidad: 0.55, grano: 2 }, NEGRO = { tipo: 'liso', color: '#1b1528', rugosidad: 0.5 };

  // ——— suelo, bancada y asientos ———
  P(caja(1.7, 0.04, 2), { base: 'goma', color: '#241c38' }, { y: -0.02, z: 0.1 }, F); for (const s of [-1, 1]) P(cajaRedonda(0.05, 0.5, 1.7, 0.02), LAV, { x: s * 0.86, y: 0.3, z: 0.05 }, F); P(cajaRedonda(1.7, 1.5, 0.08, 0.03), GRAF, { y: 0.62, z: 0.92 }, F);
  const almohada = (w, h, d, q, b) => { const g = cajaRedonda(w, h, d, q, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / w * 2, v = p.getY(i) / h * 2, z = p.getZ(i) / d * 2; p.setZ(i, p.getZ(i) + (z > 0 ? b * (1 - u * u) * (1 - v * v) : 0)); } g.computeVertexNormals(); return g; };
  // un cinturón, tumbado sobre el respaldo: sale por detrás, dobla por arriba y baja por delante hasta meterse en el asiento. En las medidas del respaldo: `y` hacia arriba, `z` hacia quien se sienta
  const caeEn = y => 0.105 + 0.033 * lim((0.26 - y) / 0.58), abulta = (q, y) => 0.03 * (1 - (q / 0.225) ** 2) * Math.max(0, 1 - (y / 0.31) ** 2), curvaC = q => { const L = []; for (let i = 0; i <= 11; i++) { const y = -0.33 + 0.59 * i / 11; L.push([y, 0.065 + abulta(caeEn(y), y), 0, 1]); } for (let i = 1; i <= 8; i++) { const a = PI / 8 * i, k = Math.cos(a); L.push([0.26 + 0.05 * Math.sin(a), (k > 0 ? 0.015 + abulta(0.105, 0.26) * k : k < 0 ? -0.015 : 0) + 0.05 * k, Math.sin(a), k]); } L.push([0.12, -0.065, 0, -1]); return L.map(([y, z, a, b]) => ({ x: q * caeEn(y), y, z, a, b })); };
  const cincha = (q, w = 0.0225, g = 0.0045) => { const L = curvaC(q), Q = [], I = [], tira = (f, m) => { const o = Q.length / 3; for (const p of L) for (const [x, h] of f) Q.push(p.x + x, p.y + p.a * h, p.z + p.b * h); for (let i = 0; i < L.length - 1; i++) { const k = o + i * 2; m ? I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) : I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); } }; tira([[-w, g], [w, g]], true); tira([[-w, -0.002], [-w, g]], true); tira([[w, g], [w, -0.002]], true); return deListas(Q, null, I); };
  const enCincha = (q, y) => Tr(q * caeEn(y), y, 0.065 + abulta(caeEn(y), y) + 0.0045, Math.atan2(abulta(caeEn(y), y - 0.01) - abulta(caeEn(y), y + 0.01), 0.02)), HEBILLA = [[cajaRedonda(0.058, 0.007, 0.007, 0.003, 1), Tr(0, 0.016, 0.002)], [cajaRedonda(0.058, 0.007, 0.007, 0.003, 1), Tr(0, -0.016, 0.002)], [cajaRedonda(0.007, 0.036, 0.007, 0.003, 1), Tr(-0.0265, 0, 0.002)], [cajaRedonda(0.007, 0.036, 0.007, 0.003, 1), Tr(0.0265, 0, 0.002)], [cajaRedonda(0.05, 0.006, 0.006, 0.0025, 1), Tr(0, 0.002, 0.003)]];
  for (const s of [-1, 1]) {
    const x = s * 0.34, z = ASIENTO.z; P(cajaRedonda(0.44, 0.26, 0.5, 0.04), GRAF, { x, y: 0.15, z }, F); P(almohada(0.45, 0.5, 0.12, 0.045, 0.03), CUERO, { x, y: 0.36, z: z - 0.02, rx: -PI / 2 + 0.08 }, { ...F, fino: 0.15 }); const RES = { x, y: 0.72, z: z + 0.27, rx: -0.16, ry: PI }; P(almohada(0.45, 0.62, 0.13, 0.05, 0.03), CUERO, RES, { ...F, fino: 0.15 }); P(almohada(0.28, 0.16, 0.1, 0.04, 0.02), CUERO, { x, y: 1.13, z: z + 0.33, rx: -0.12, ry: PI }, { ...F, fino: 0.08 }); P(junta([-0.07, 0.07].map(q => [new THREE.CylinderGeometry(0.0065, 0.0065, 0.14, 9, 1, true), Tr(q, 0.345, 0.002)])), 'acero', RES, { ...F, fino: 9 });
    for (const q of [-1, 1]) { P(cajaRedonda(0.05, 0.05, 0.34, 0.02), NEGRO, { x: x + q * 0.25, y: 0.55, z: z + 0.04 }, F); P(cajaRedonda(0.05, 0.37, 0.05, 0.012), GRAF, { x: x + q * 0.242, y: 0.365, z: z + 0.14 }, F); } P(junta([-1, 1].map(q => [cincha(q), null])), { base: 'tela', color: '#c9a86a', grano: 3.2, relieve: 0.6 }, RES, { ...F, fino: 9 }); P(junta([-1, 1].flatMap(q => HEBILLA.map(([g, M]) => [g, new THREE.Matrix4().multiplyMatrices(enCincha(q, 0.06), M)]))), 'acero', RES, { ...F, fino: 9 });
  }
  P(cajaRedonda(0.16, 0.42, 0.66, 0.03), LAV, { y: 0.21, z: 0.02 }, F);

  // ——— tablero ———
  const perfil = new THREE.Shape(); [[-0.62, 0.3], [-0.62, 0.62], [-0.7, 0.8], [-0.76, 0.845], [-0.82, 0.84], [-0.84, 0.3]].forEach(([z, y], i) => i ? perfil.lineTo(z, y) : perfil.moveTo(z, y)); perfil.closePath();
  const largo = plancha(perfil, { grueso: 1.62, fino: 0.3 }).rotateY(-PI / 2); P(largo, LAV, { x: -0.81 }, { ...F, fino: 0.2 });
  P(tubo([[-0.82, 0.845, -0.705], [0.82, 0.845, -0.705]], 0.016, { lados: 9, trozos: 2 }), { base: 'cuero', color: '#3b2a4d' }, {}, F);
  // la cara del tablero está inclinada: todo lo que se lee va apoyado en ella
  const CARA = Tr(0, 0.71, -0.66, -0.4), en = (x, y, z = 0, rz = 0) => new THREE.Matrix4().multiplyMatrices(CARA, Tr(x, y, z, 0, 0, rz));
  P(cajaRedonda(1.56, 0.2, 0.012, 0.005), PERLA, en(0, 0, -0.004), F);
  // reloj redondo: aro de latón, esfera pintada y aguja (viva)
  const agujas = new THREE.Group(), relojes = [], esfera = (x, q, tit, col, n) => { P(new THREE.CircleGeometry(q, 40), S.lamina(150, 150, (g, w) => { const c = w / 2; g.fillStyle = '#17102b'; g.fillRect(-2, -2, w + 4, w + 4); g.translate(c, c); g.strokeStyle = g.fillStyle = col; for (let i = 0; i <= n; i++) { const a = -2.2 + 4.4 * i / n; g.lineWidth = i % 5 ? 1.5 : 3; g.beginPath(); g.moveTo(Math.sin(a) * c * 0.86, -Math.cos(a) * c * 0.86); g.lineTo(Math.sin(a) * c * (i % 5 ? 0.76 : 0.68), -Math.cos(a) * c * (i % 5 ? 0.76 : 0.68)); g.stroke(); } g.font = `600 ${w * 0.1}px "Exo 2", sans-serif`; g.textAlign = 'center'; g.fillText(tit, 0, c * 0.56); }, { brillo: 0.34, grupo: 'cabina', rugosidad: 0.5 }), en(x, 0, 0.0035), { ...F, fino: 9, sombra: false }); P(aro([[q - 0.002, 0], [q, 0.008], [q + 0.008, 0.008], [q + 0.012, 0]], 40).rotateX(PI / 2), 'latón', en(x, 0, 0.003), { ...F, fino: 9 }); const o = new THREE.Object3D(); en(x, 0, 0.0055).decompose(o.position, o.quaternion, o.scale); const k = new THREE.Object3D(); k.userData.partes = [[caja(0.0026, q * 0.8, 0.0012).translate(0, q * 0.32, 0), { tipo: 'liso', color: '#ff8f5a', brillo: 1.4 }], [new THREE.CylinderGeometry(0.005, 0.005, 0.004, 12).rotateX(PI / 2), 'latón']]; o.add(k); agujas.add(o); relojes.push(v => { k.rotation.z = 2.2 - 4.4 * lim(v); }); };
  esfera(-0.62, 0.062, 'GANAS', '#7fd6ff', 20); esfera(-0.47, 0.062, 'PRISA', '#ffc27a', 20); esfera(0.53, 0.062, 'EMPUJE', '#6affc8', 20);
  let dato = { nombre: '', donde: '', k: 0, viva: 0 }; const PA = { w: 0.34, h: 0.15 }, pant = S.pantalla({ ancho: PA.w, alto: PA.h, px: 1500, en: en(-0.16, 0, 0.0036), cadaMs: 90, brillo: 0.95, mate: { grupo: 'cabina', rugosidad: 0.5 }, pintar(g, w, h, t) { g.fillStyle = '#0a1330'; g.fillRect(0, 0, w, h); if (dato.viva < 0.05) return; g.globalAlpha = lim(dato.viva); g.strokeStyle = 'rgba(127,214,255,.16)'; g.lineWidth = 1; for (let i = 1; i < 9; i++) { g.beginPath(); g.moveTo(w * i / 9, 0); g.lineTo(w * i / 9, h); g.stroke(); } g.fillStyle = '#7fd6ff'; g.textBaseline = 'middle'; g.textAlign = 'left'; let tam = h * 0.25; g.font = `600 ${tam}px Orbitron, "Exo 2", sans-serif`; while (g.measureText(dato.nombre).width > w * 0.9 && tam > 12) { tam *= 0.94; g.font = `600 ${tam}px Orbitron, "Exo 2", sans-serif`; } g.fillText(dato.nombre, w * 0.05, h * 0.25); g.fillStyle = '#b9a6ff'; g.font = `500 ${h * 0.115}px "Exo 2", sans-serif`; g.fillText(dato.donde, w * 0.05, h * 0.47, w * 0.9);
    const y = h * 0.76, x0 = w * 0.06, x1 = w * 0.94, x = x0 + (x1 - x0) * lim(dato.k); g.strokeStyle = 'rgba(185,166,255,.5)'; g.lineWidth = 3; g.setLineDash([5, 7]); g.beginPath(); g.moveTo(x0, y); g.lineTo(x1, y); g.stroke(); g.setLineDash([]); g.strokeStyle = '#7fd6ff'; g.lineWidth = 4; g.beginPath(); g.moveTo(x0, y); g.lineTo(x, y); g.stroke(); g.beginPath(); g.arc(x1, y, h * 0.055, 0, TAU); g.stroke(); g.fillStyle = '#ffd37a'; g.beginPath(); g.arc(x, y, h * (0.045 + 0.012 * Math.sin(t * 5)), 0, TAU); g.fill(); g.globalAlpha = 1; }, ...Z }); P(plancha((() => { const s = rectangulo(-PA.w / 2 - 0.012, -PA.h / 2 - 0.012, PA.w / 2 + 0.012, PA.h / 2 + 0.012); s.holes.push(new THREE.Path(rectangulo(-PA.w / 2, -PA.h / 2, PA.w / 2, PA.h / 2).getPoints())); return s; })(), { grueso: 0.012, fino: 0.3 }), NEGRO, en(-0.16, 0, 0.009), F);
  // interruptores, con el que hay que darle dos veces
  const teclas = []; for (let i = 0; i < 7; i++) for (const y of [0.034, -0.034]) teclas.push([cajaRedonda(0.013, 0.03, 0.014, 0.004, 1), Tr(0.105 + i * 0.046, y, 0.01, r.si(0.5) ? 0.3 : -0.3)]); P(junta(teclas), { tipo: 'chapa', color: '#c4bed6', rugosidad: 0.35, metal: 0.2 }, en(0, 0, 0), { ...F, fino: 9 }); for (let i = 0; i < 7; i++) P(new THREE.SphereGeometry(0.0052, 10, 6), { tipo: 'liso', color: ['#6affc8', '#ffc27a', '#7fd6ff', '#b59bff', '#6affc8', '#ff8f9a', '#7fd6ff'][i], brillo: 2.2, grupo: 'cabina' }, en(0.105 + i * 0.046, 0.066, 0.004), { ...F, fino: 9, sombra: false });
  S.rotulo({ texto: 'A LA SEGUNDA. T.', ancho: 0.13, alto: 0.034, px: 1400, en: en(0.7, -0.058, 0.0042, 0.05), color: '#3a2d4c', fondo: '#d8c489', letra: 'italic 700 {}px "Exo 2", sans-serif', tam: 0.6, ...Z }); P(new THREE.CylinderGeometry(0.02, 0.024, 0.02, 20).rotateX(PI / 2), { tipo: 'liso', color: '#d8483a', brillo: 0.5, grupo: 'cabina', rugosidad: 0.35 }, en(0.7, 0.02, 0.012), { ...F, fino: 9 }); P(aro([[0.024, 0], [0.026, 0.008], [0.034, 0.008], [0.038, 0]], 26).rotateX(PI / 2), 'latón', en(0.7, 0.02, 0.002), { ...F, fino: 9 });
  await S.respiro();

  // ——— la palanca y el acelerador ———
  P(torno([[0.075, 0], [0.07, 0.02], [0.045, 0.07], [0.034, 0.075]], 26), NEGRO, { x: ASIENTO.x, y: 0.0, z: -0.34 }, { ...F, fino: 0.2 });
  const palanca = S.movil([[tubo([[0, 0, 0], [0, 0.24, -0.02], [0, 0.42, 0.03]], 0.016, { lados: 10 }), 'acero'], [cajaRedonda(0.05, 0.15, 0.056, 0.02, 3), NEGRO, Tr(0, 0.49, 0.045, 0.28)], [new THREE.SphereGeometry(0.0085, 12, 8), { tipo: 'liso', color: '#ff8f9a', brillo: 1.5 }, Tr(0.012, 0.56, 0.076)]], null, { en: { x: ASIENTO.x, y: 0.05, z: -0.34 }, choca: false, ...Z, id: 'palanca' });
  const gas = S.movil([[cajaRedonda(0.018, 0.13, 0.03, 0.006), 'acero', Tr(0, 0.06, 0)], [cajaRedonda(0.05, 0.035, 0.035, 0.012), { tipo: 'liso', color: '#7a4fd0', rugosidad: 0.35 }, Tr(0, 0.135, 0)]], null, { en: { x: 0, y: 0.41, z: -0.18, rx: 0.35 }, choca: false, ...Z, id: 'gas' }); P(cajaRedonda(0.028, 0.008, 0.2, 0.003), NEGRO, { x: 0, y: 0.424, z: -0.16 }, { ...F, fino: 9 });

  // ——— la burbuja: tres arcos y un aro, que por detrás va medio hundido en el panel ———
  const B = BURBUJA, enB = (az, al, q = B.r) => [B.x + Math.sin(az) * Math.cos(al) * q, B.y + Math.sin(al) * q, B.z - Math.cos(az) * Math.cos(al) * q], arcoB = (az, a0, a1, g, n = 26) => tubo(Array.from({ length: 15 }, (_, i) => enB(az, a0 + (a1 - a0) * i / 14)), g, { lados: 9, trozos: n });
  P(arcoB(0, -0.12, PI + 0.1, 0.024, 50), PERLA, {}, { ...F, fino: 0.2 }); for (const s of [-1, 1]) { P(arcoB(s * 1.02, -0.1, PI / 2, 0.013), GRAF, {}, { ...F, fino: 0.2 }); P(arcoB(s * 2, -0.1, PI / 2, 0.013), GRAF, {}, { ...F, fino: 0.2 }); } P(tubo(Array.from({ length: 40 }, (_, i) => enB(TAU * i / 40, -0.08, B.r)), 0.026, { lados: 9, trozos: 112, cierra: true }), PERLA, {}, { ...F, fino: 0.2 });
  P(new THREE.SphereGeometry(0.07, 24, 14, 0, TAU, 0, PI / 2).rotateX(PI), PERLA, { x: 0, y: B.y + B.r - 0.005, z: B.z }, F); P(new THREE.CircleGeometry(0.05, 24).rotateX(PI / 2), { tipo: 'liso', color: '#ffe0b8', brillo: 2.4, grupo: 'cabina' }, { x: 0, y: B.y + B.r - 0.074, z: B.z }, { ...F, fino: 9, sombra: false });
  S.cristal(new THREE.SphereGeometry(B.r + 0.012, 48, 26, 0, TAU, 0, PI * 0.55), { en: { x: B.x, y: B.y, z: B.z, rx: 0 }, color: '#bcd4ff', opacidad: 0.035, choca: false, ...Z });
  // lo que cuelga del arco: un dado de veinte
  const GANCHO = V(...enB(0, 0.98, B.r - 0.02)), HILO = 0.2, hilo = S.movil([[tubo([[0, 0, 0], [0, -HILO, 0]], 0.0016, { lados: 5, trozos: 2 }), { base: 'tela', color: '#c9a86a' }]], null, { en: GANCHO.clone(), choca: false, ...Z, id: 'hilo' }), D20 = dado20(0.036);
  const dado = S.movil([[D20.geo, S.lamina(500, 400, D20.pinta, { rugosidad: 0.25, brillo: 0.3 })]], null, { en: { x: GANCHO.x, y: GANCHO.y - HILO - 0.03, z: GANCHO.z }, choca: false, ...Z, id: 'dado' }); let cara = new THREE.Quaternion(); const giroD = new THREE.Quaternion(), eD = new THREE.Euler();
  await S.respiro();

  // ——— el hangar, y lo que lleva la cabina además de los mandos ———
  const HAN = ponHangar(S), CAB = ponCabina(S, { B, en, ojo: V(ASIENTO.x, 1.13, ASIENTO.z - 0.02) }); await S.respiro();

  // ——— luces ———
  S.ambiente({ cielo: '#9d8cff', suelo: '#2a2140', fuerza: 0.05, minimo: 0.01 }); S.luz({ x: 0, y: B.y + B.r - 0.2, z: B.z, color: '#ffdcb0', fuerza: 0.72, alcance: 4, grupo: 'cabina', radio: 0.06 }); S.luz({ x: 0, y: 0.98, z: -0.5, color: '#8fc8ff', fuerza: 0.12, alcance: 2.6, grupo: 'cabina', radio: 0.2, sinSombra: true });
  for (const z of [0.4, -4.4]) S.luz({ x: 0, y: TECHO - 0.74, z, color: '#ece6ff', fuerza: 8, alcance: 14, grupo: 'hangar', radio: 0.4 }); S.luz({ x: 0.3, y: 1.7, z: -4.2, color: '#e6e2ff', fuerza: 9, alcance: 12, grupo: 'mundo', radio: 0.9 });
  S.cielo({ arriba: '#07041a', horizonte: '#150b32', abajo: '#07041a', fuerza: 1.6, brillo: 1.7, nebulosa: { fuerza: 0.72, a: '#40318c', b: '#8a58c4', eje: [0.72, 0.42, -0.55] }, ventana: ficha.ventana, estrellas: 3400 }); S.exposicion(0.62, 2.2); S.figura(agujas, { ...Z, radio: 1, ojo: 0.7 });
  // el dado y la palanca se mueven con lo que haga la nave
  let vaiven = 0, vel = 0, tira = 0; const G = { empuje: 0, viva: 0 };
  return {
    actualizar(dt, t) { const meta = G.empuje * 0.34; vel += ((meta - vaiven) * 26 - vel * 1.5 + tira) * dt; vaiven += vel * dt; tira = 0; eD.set(vaiven + Math.sin(t * 0.7) * 0.012, 0, Math.sin(t * 0.93) * 0.02); giroD.setFromEuler(eD); hilo.quaternion.copy(giroD); dado.position.set(0, -HILO - 0.03, 0).applyQuaternion(giroD).add(GANCHO); dado.quaternion.copy(giroD).multiply(cara); palanca.rotation.set(-0.03 - G.empuje * 0.1 + Math.sin(t * 1.3) * 0.006, 0, Math.sin(t * 0.8) * 0.014); gas.rotation.x = 0.35 - G.empuje * 0.7; relojes[0](G.viva * (0.82 + 0.02 * Math.sin(t * 2.1))); relojes[1](G.viva * (0.06 + 0.02 * Math.sin(t * 0.9))); relojes[2](G.viva * (0.12 + G.empuje * 0.7 + 0.015 * Math.sin(t * 9))); dato.viva = G.viva; HAN.paso(dt); CAB.paso(dt, G.viva); },
    puntos: { boton: V(0.7, 0.74, -0.65), copiloto: { x: 0.34, y: 0.43, z: 0.12, ry: PI }, mundo: V(0, 1.1, -30) },
    piezas: { hangar: HAN.hangar, puertas: HAN.puertas, panza: HAN.panza, mando: G, abre: HAN.abre, atras: HAN.atras, baliza: HAN.baliza, pegatinas: CAB.pegatinas, tirada(n) { cara = D20.cara(n, V(ASIENTO.x, 1.13, ASIENTO.z).sub(V(GANCHO.x, GANCHO.y - HILO - 0.03, GANCHO.z)).normalize()); }, golpe(f) { vel += f; }, destino(o) { Object.assign(dato, o); pant.repinta = true; }, asiento: { id: 'piloto', punto: p => p.set(ASIENTO.x, 1.13, ASIENTO.z - 0.02), gira: null } },
  };
}

// ——— lo que pasa en ella ———
export const luz = new URL('./viaje.luz.json', import.meta.url).href;
const MODULO = { ficha, construir };
export const viajeA = () => MODULO;
/** El viaje, como si fuera un capítulo pequeño: pone el gato en el otro asiento y el mundo delante. */
export const capituloDe = cap => ({ id: 'viaje', titulo: cap.titulo, sonda: cap.sonda, preparar(S, { puntos }) {
  const m = cap.mundo || {}, gato = ponerGato(S, { en: puntos.copiloto, zona: 'cabina' }), mundo = crearMundo(S, m), estelas = crearEstelas(S); gato.sienta(); gato.mira(puntos.mundo); return { gato, mundo, estelas };
} });
/** De qué se habla de camino a un sitio que ya se conoce. Un capítulo puede traer lo suyo en `viaje.visita`. */
const DE_VISITA = [
  [['vega', 'Este rumbo ya está hecho. Cuatro grados a la derecha y dejarse caer.']],
  [['vega', 'No hacía falta motivo para volver. Me gusta que no lo haya.']],
  [['tuerca', 'Hmpf. De visita. Bien. Llévate algo. Yo qué sé. Un tornillo.']],
  [['ada', 'Perdona, estaba en el ciclo 640. Nadie apuntaba las visitas. Esta la apunto yo.']],
  [['pulcro', '¡Bip! ¡De visita se va con las botas limpias! ¡Las he contado! ¡Dos!']],
  [['sputnik', 'Mrrau. «Yo ya sé dónde me siento allí.»']],
];
export async function vuela(C, cap) {
  const { S, M, piezas, cosas } = C, { hud } = M, { mundo, estelas, gato } = cosas, G = piezas.mando, m = cap.mundo || {}, tinte = m.aspecto?.aire === false ? '#030206' : m.aspecto?.aire || m.aspecto?.c || '#b9a6ff'; let salta, saltado = false; const salto = new Promise(ok => { salta = () => { saltado = true; ok(); }; });
  M.atado = true; M.capitan.sienta(piezas.asiento); M.capitan.transito = 0; piezas.destino({ nombre: (m.nombre || '').toUpperCase(), donde: m.donde || '', k: 0 }); S.luces.poner('cabina', 0, 0); S.luces.poner('hangar', 0.9, 0); S.luces.poner('mundo', 0, 0); piezas.tirada(cap.dado ?? cap.n ?? 20); mundo.pon(0); estelas.v = 0; piezas.abre(0); piezas.atras(0); piezas.pegatinas(C.partida.hechos);
  const motor = S.sonido.fondo({ tipo: 'maquina', fuerza: 0 }), viento = S.sonido.fondo({ tipo: 'viento', fuerza: 0 }); const capa = hud.raiz.parentNode; capa?.classList.add('hs-vuelo'); S.alAcabar(() => capa?.classList.remove('hs-vuelo')); /* en vuelo no hay nada que hacer con los botones del pulgar, y ahí va el de saltarlo */ hud.suelto('Saltar el viaje', 'Q', salta); M.alDejar = salta; await C.muestra();
  const tos = f => { S.sonido.tono({ hz: 48, a: 150 * f, dura: 0.9, forma: 'sawtooth', fuerza: 0.09, ataque: 0.05 }); S.sonido.ruido({ hz: 260, a: 700 * f, q: 0.8, dura: 0.9, fuerza: 0.16, ataque: 0.1 }); };
  // arranca siempre al segundo intento, menos una vez; y con unos cuantos viajes hechos ya no se entretiene tanto en el hangar
  const visita = C.partida.fin(cap.id), aUna = !!cap.viaje?.aLaPrimera && !visita, r = !aUna && C.partida.hechos.length >= 2 ? 0.6 : 1;
  const vuelo = async () => {
    await C.espera(0.7 * r); if (!aUna) { S.sonido.golpe({ tipo: 'metal', fuerza: 0.3, hz: 2.6 }); tos(0.7); piezas.golpe(0.5); S.luces.poner('cabina', 0.55, 0.08); await C.anima(0.55, k => { G.viva = k * 0.6; }); S.luces.poner('cabina', 0, 0.12); G.viva = 0; S.sonido.golpe({ tipo: 'madera', fuerza: 0.4 }); await C.espera(1.1 * r); } else await C.espera(0.5);
    S.sonido.golpe({ tipo: 'metal', fuerza: 0.35, hz: 2.6 }); tos(1.25); piezas.golpe(0.9); S.luces.poner('cabina', 1, 0.5); motor.fuerza(0.55, 0.6); C.aparte(() => C.anima(0.9, k => { G.viva = k; })); await C.espera(1.1 * r);
    S.sonido.golpe({ tipo: 'metal', fuerza: 0.9, hz: 0.5 }); S.sonido.ruido({ hz: 130, q: 0.7, dura: 1.8, fuerza: 0.3, ataque: 0.25 }); piezas.baliza(1); for (const q of [0, 0.8]) S.sonido.tono({ hz: 620, a: 560, dura: 0.34, forma: 'triangle', fuerza: 0.028, ataque: 0.03, retraso: q * r }); await C.anima(1.7 * r, k => piezas.abre(suave(k)));
    // sale despacio y coge carrerilla: primero la puerta y luego la nave entera, que pasa por encima con sus luces mientras ya se habla
    const e = (r + 1) / 2, pasa = d => { piezas.atras(d); estelas.v = suave((d - 40) / 60); S.luces.poner('mundo', 0.26 * [13.5, 23.5, 35].reduce((s, z) => s + Math.exp(-(((d - z + 1) / 2.8) ** 2)), 0), 0); }; G.empuje = 1; motor.fuerza(0.8, 0.8); piezas.golpe(-1.4); let oscuro = false; await C.anima(2.3 * e, k => { const d = 12 * Math.pow(k, 2.2); if (d > 6 && !oscuro) { oscuro = true; S.luces.poner('hangar', 0, 0.9); } pasa(d); }, k => k); piezas.baliza(0); G.empuje = 0.45; motor.fuerza(0.4, 2); viento.fuerza(0.08, 2);
    let fuera = false; C.aparte(async () => { await C.anima(4, k => { const t = 4 * k; pasa(12 + 11.5 * t / e + 5.5 * t * t); }, k => k); fuera = true; });
    let hablado = false; const l = (visita ? cap.viaje?.visita || DE_VISITA[Math.random() * DE_VISITA.length | 0] : cap.viaje?.charla) || []; if (l.length) C.radio(l).then(() => { hablado = true; }); else hablado = true; let t = 0, k = 0; const dura = 8 + l.length * 1.4;
    await C.hasta(dt => { t += dt; const tope = hablado ? 1 : 0.9, meta = Math.min(tope, t / dura); k += (meta - k) * (1 - Math.exp(-dt * 2.2)); mundo.pon(k * 0.78); piezas.destino({ k: k * 0.94 }); if (fuera) S.luces.poner('mundo', 0.5 * k * k, 0.3); return hablado && fuera && k > 0.985; });
    G.empuje = 0.9; piezas.golpe(0.8); viento.fuerza(0.55, 1.6); hud.quitaSuelto(); await C.anima(3.4, q => { mundo.pon(0.78 + 0.22 * q * q); estelas.v = 1 + q * 2; piezas.destino({ k: 0.94 + 0.06 * q }); S.luces.poner('mundo', 0.5 + 0.5 * q, 0.2); M.sacude = 0.004 * q; if (q > 0.62 && !piezas.velando) { piezas.velando = true; M.velo(1, 1.15, tinte); } });
  };
  await C.loQueSea([vuelo(), salto]); M.sacude = 0; hud.quitaSuelto(); M.alDejar = null; if (saltado) { S.sonido.golpe({ tipo: 'tela', fuerza: 0.4 }); hud.callar(); await C.vivo(M.velo(1, 0.45)); } gato.mira(null); motor.fuerza(0, 0.4); viento.fuerza(0, 0.4); M.capitan.levanta(); M.atado = false;
}

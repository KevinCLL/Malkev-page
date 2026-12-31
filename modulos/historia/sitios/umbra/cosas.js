// cosas.js · Lo que hay de verdad en la cara oculta de Umbra: la Libélula, un paraguas, un taburete, tres peldaños, una cama y las estacas con sus fichas. Va por el horno.
import * as THREE from 'three';
import { torno, tubo, cajaRedonda, junta } from '../../motor/formas.js';
import { ponerLibelula } from '../../motor/libelula.js';
import { escribe, raya, mide } from './mano.js';
import { lim } from './relieve.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Tr = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1)), por = (A, B) => new THREE.Matrix4().multiplyMatrices(A, B), caja = (x, y, z) => new THREE.BoxGeometry(x, y, z);

// ——— el paraguas, clavado y abierto ———
const RP = 1.16, FL = 1.10, gajo = (u, s) => { const k = 1 - 0.055 * (1 - s * s) * u * u, w = u * k * FL, r = RP * Math.sin(w) / Math.sin(FL), y = 0.46 * (Math.cos(w) - Math.cos(FL)) / (1 - Math.cos(FL)) - 0.055 * (1 - s * s) * u * u * 0.6; return [r, y]; };
function lona(par) { const P = [], I = [], nu = 9, ns = 6; for (let k = par; k < 8; k += 2) { const o = P.length / 3, a0 = k * Math.PI / 4, a1 = a0 + Math.PI / 4; for (let i = 0; i <= nu; i++) for (let j = 0; j <= ns; j++) { const u = i / nu, s = j / ns * 2 - 1, [r, y] = gajo(u, s), t = (s + 1) / 2, x = Math.cos(a0) * (1 - t) + Math.cos(a1) * t, z = Math.sin(a0) * (1 - t) + Math.sin(a1) * t; P.push(x * r, y, z * r); } for (let i = 0; i < nu; i++) for (let j = 0; j < ns; j++) { const q = o + i * (ns + 1) + j; I.push(q, q + 1, q + ns + 2, q, q + ns + 2, q + ns + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const n = g.attributes.normal; if (n.getY(0) < 0) { for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } g.setIndex(I); g.computeVertexNormals(); } return g; }
/** Las líneas del dibujo de la lona: las varillas y el borde. */
function costuras() { const P = []; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, b = a + Math.PI / 4; for (let i = 0; i < 9; i++) for (const u of [i / 9, (i + 1) / 9]) { const [r, y] = gajo(u, 1); P.push(Math.cos(a) * r, y + 0.004, Math.sin(a) * r); } for (let j = 0; j < 6; j++) for (const s of [j / 3 - 1, (j + 1) / 3 - 1]) { const [r, y] = gajo(1, s), t = (s + 1) / 2; P.push((Math.cos(a) * (1 - t) + Math.cos(b) * t) * r, y, (Math.sin(a) * (1 - t) + Math.sin(b) * t) * r); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); return g; }
function paraguas(E, S, p) {
  const M = Tr(p.x, p.y, p.z, 0.045, 0.3, 0.075), T = 1.86, vacia = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([], 3)); [[0, '#8fb7e0'], [1, '#eef2fb']].forEach(([par, color]) => E.pieza(lona(par), { tipo: 'tela', color, rugosidad: 0.82, dosCaras: true, translucido: 0.5, grano: 1.5 }, { en: por(M, Tr(0, T, 0)), choca: false, fino: 0.16, raya: par ? vacia : costuras() }));
  E.pieza(new THREE.CylinderGeometry(0.012, 0.012, T + 0.72, 10).translate(0, (T + 0.72) / 2 - 0.2, 0), 'acero', { en: M, choca: false, fino: 0.4, angulo: 60 }); E.pieza(torno([[0, -0.16], [0.021, -0.16], [0.024, 0.02], [0.022, 0.30], [0.017, 0.36], [0.012, 0.37]], 14), 'madera-oscura', { en: M, choca: false }); E.pieza(torno([[0.012, 0], [0.026, 0.01], [0.022, 0.05], [0.008, 0.075], [0.006, 0.15], [0, 0.155]], 14), 'latón', { en: por(M, Tr(0, T + 0.445, 0)), choca: false });
  const v = []; for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, c = Math.cos(a), s = Math.sin(a), pt = u => { const [r, y] = gajo(u, 1); return [c * r, y - 0.012, s * r]; }; v.push([tubo([0.02, 0.3, 0.6, 0.85, 1.005].map(pt), 0.0045, { lados: 5, trozos: 12 })], [tubo([[c * 0.022, 0.02, s * 0.022], pt(0.52)], 0.0038, { lados: 5, trozos: 2 })]); } E.pieza(junta(v), 'acero', { en: por(M, Tr(0, T, 0)), choca: false, fino: 0.5, raya: vacia }); E.pieza(torno([[0.012, 0], [0.027, 0], [0.027, 0.06], [0.012, 0.06]], 14), 'latón', { en: por(M, Tr(0, T, 0)), choca: false }); E.pieza(new THREE.CylinderGeometry(0.09, 0.09, 2, 8), 'goma', { en: Tr(p.x, p.y + 1, p.z), sombra: false, soloChoca: true });
  // la etiqueta de quien lo prestó
  const w = 0.15, h = 0.085, et = S.lamina(210, 119, (g, a, b) => { g.fillStyle = '#dfeaf7'; g.fillRect(-2, -2, a + 4, b + 4); g.strokeStyle = '#46689a'; g.lineWidth = 3; g.strokeRect(7, 7, a - 14, b - 14); escribe(g, 'Propiedad de la', a / 2, 44, 18, { alinea: 'center', tinta: '#34507e' }); escribe(g, 'Biblioteca de Hielo', a / 2, 70, 19, { alinea: 'center', tinta: '#34507e' }); escribe(g, 'Devolver seco', a / 2, 98, 15, { alinea: 'center', tinta: '#6d88b2' }); }, { rugosidad: 0.9, dosCaras: true, translucido: 0.3 }), Me = Tr(p.x + 0.03, p.y + 1.18, p.z + 0.06, 0.06, 0.95, 0.12);
  E.pieza(new THREE.PlaneGeometry(w, h), et, { en: Me, choca: false, fino: 9, clase: 1 }); E.pieza(tubo([[0, h / 2 - 0.005, 0], [-0.03, h / 2 + 0.06, -0.034], [-0.0665, h / 2 + 0.115, -0.081]], 0.0016, { lados: 4, trozos: 8 }), 'cuero', { en: Me, choca: false, sombra: false, fino: 2, raya: vacia }); return { etiqueta: V(p.x + 0.03, p.y + 1.18, p.z + 0.06) };
}

// ——— el taburete ———
function taburete(E, p) { const alto = 0.52, mad = { base: 'madera', color: '#8d6a4e' }, M = Tr(p.x, p.y, p.z, 0, 0.5, 0); E.pieza(torno([[0, alto - 0.034], [0.150, alto - 0.034], [0.168, alto - 0.024], [0.172, alto - 0.010], [0.165, alto], [0, alto]], 40), mad, { en: M, choca: false, fino: 0.1 }); for (let k = 0; k < 3; k++) { const a = k * 2.0944, c = Math.cos(a), s = Math.sin(a); E.pieza(tubo([[c * 0.095, alto - 0.03, s * 0.095], [c * 0.155, 0.22, s * 0.155], [c * 0.205, -0.05, s * 0.205]], 0.0145, { lados: 9, trozos: 8 }), mad, { en: M, choca: false, fino: 0.12, veta: 'y' }); } E.pieza(new THREE.TorusGeometry(0.158, 0.008, 8, 40).rotateX(Math.PI / 2), mad, { en: por(M, Tr(0, 0.19, 0)), choca: false, fino: 0.12 }); E.pieza(new THREE.CylinderGeometry(0.17, 0.19, alto, 14).translate(0, alto / 2, 0), 'goma', { en: M, soloChoca: true }); return V(p.x, p.y + alto, p.z); }

// ——— tres peldaños pintados de blanco ———
export const PELDAÑO = { sube: 0.28, huella: 0.345, ancho: 1.16, n: 40, hacia: (() => { const l = Math.hypot(0.935, 0.36); return [0.935 / l, 0.36 / l]; })() };
function escalera(E, p) {
  const { sube, huella, ancho, hacia: [hx, hz] } = PELDAÑO, ry = Math.atan2(-hx, -hz), M = Tr(p.x, p.y, p.z, 0, ry, 0), pint = { base: 'madera', color: '#aaa4b8', rugosidad: 0.7 }, gast = { base: 'madera', color: '#8d7a68' }; // en M, se sube hacia −z
  for (let i = 0; i < 3; i++) { const y = (i + 1) * sube, z = -(i + 0.5) * huella; E.pieza(cajaRedonda(ancho, 0.036, huella + 0.03, 0.010), pint, { en: por(M, Tr(0, y - 0.018, z)), fino: 0.14, choca: false, raya: new THREE.EdgesGeometry(caja(ancho, 0.036, huella + 0.03)) }); E.pieza(caja(ancho - 0.10, sube - 0.036, 0.018), i === 1 ? gast : pint, { en: por(M, Tr(0, y - 0.018 - sube / 2, z + huella / 2 - 0.012)), fino: 0.14, choca: false }); }
  const f = new THREE.Shape([[0.02, -0.12], [0.02, 0.10], [-3 * huella + 0.02, 3 * sube - 0.036], [-3 * huella - 0.015, 3 * sube - 0.036], [-3 * huella - 0.015, -0.12]].map(([a, b]) => new THREE.Vector2(-a, b))), g = new THREE.ExtrudeGeometry(f, { depth: 0.032, bevelEnabled: false }).rotateY(Math.PI / 2); for (const s of [-1, 1]) E.pieza(g, pint, { en: por(M, Tr(s * (ancho / 2 - 0.05) - 0.016, 0, 0)), fino: 0.18, choca: false });
  for (let i = 0; i < 3; i++) E.pieza(caja(ancho, sube * (i + 1), huella), 'goma', { en: por(M, Tr(0, sube * (i + 1) / 2, -(i + 0.5) * huella)), soloChoca: true, suelo: 3 }); return { M, ry };
}

// ——— la cama, hecha ———
function cama(E, p) {
  const M = Tr(p.x, p.y, p.z), hier = 'latón', w = 1.02, L = 2.02, barra = (pts, r, o = {}) => E.pieza(tubo(pts, r, { lados: 9, trozos: o.trozos || 18 }), hier, { en: M, choca: false, fino: 0.2, angulo: 70 });
  for (const [z, h] of [[L / 2, 1.14], [-L / 2, 0.82]]) { const x = w / 2 + 0.02; barra([[-x, -0.06, z], [-x, h - 0.22, z], [-x + 0.05, h - 0.06, z], [-x + 0.22, h, z], [x - 0.22, h, z], [x - 0.05, h - 0.06, z], [x, h - 0.22, z], [x, -0.06, z]], 0.019, { trozos: 54 }); barra([[-x, 0.40, z], [x, 0.40, z]], 0.012, { trozos: 6 }); for (let k = -3; k <= 3; k++) { const q = k * 0.125; barra([[q, 0.40, z], [q, h - 0.02 - (Math.abs(k) > 2 ? 0.02 : 0), z]], 0.008, { trozos: 4 }); } for (const s of [-1, 1]) E.pieza(new THREE.SphereGeometry(0.032, 18, 12), hier, { en: por(M, Tr(s * x, h - 0.20, z)), choca: false, angulo: 80 }); }
  for (const s of [-1, 1]) E.pieza(cajaRedonda(0.034, 0.075, L - 0.03, 0.008), 'madera-oscura', { en: por(M, Tr(s * (w / 2 - 0.01), 0.345, 0)), choca: false, fino: 0.25, raya: new THREE.EdgesGeometry(caja(0.034, 0.075, L - 0.03)) });
  const blanda = (x, y, z, r, f, n = 3) => { const g = cajaRedonda(x, y, z, r, n), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const v = V().fromBufferAttribute(q, i); f(v); q.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; }, mull = (a, b) => 0.5 + 0.5 * Math.sin(a * 6.1 + 1.3) * Math.sin(b * 5.3 + 0.4);
  const rayas2 = (x) => (Math.abs(((x + 5) % 0.09) - 0.045) < 0.009 ? '#4c5a80' : '#aaa5b4'); E.pieza(blanda(w - 0.05, 0.19, L - 0.07, 0.055, () => {}), { tipo: 'tela', color: rayas2, rugosidad: 0.95 }, { en: por(M, Tr(0, 0.47, 0)), choca: false, fino: 0.06, raya: new THREE.EdgesGeometry(caja(w - 0.05, 0.19, L - 0.07)) });
  E.pieza(blanda(w - 0.02, 0.115, L - 0.52, 0.05, v => { v.y += (mull(v.x, v.z) - 0.5) * 0.012; }, 4), { tipo: 'tela', color: '#b4b0c0', rugosidad: 0.95, grano: 1.6 }, { en: por(M, Tr(0, 0.525, -0.23)), choca: false, fino: 0.10, raya: new THREE.EdgesGeometry(caja(w - 0.02, 0.10, L - 0.52)) });
  E.pieza(blanda(w - 0.005, 0.028, 0.30, 0.013, v => { v.y += (mull(v.x, v.z * 2) - 0.5) * 0.010; }), { tipo: 'tela', color: '#bfbbca', rugosidad: 0.95, grano: 1.6 }, { en: por(M, Tr(0, 0.592, 0.40)), choca: false, fino: 0.10, raya: new THREE.EdgesGeometry(caja(w - 0.005, 0.028, 0.30)) });
  E.pieza(blanda(0.66, 0.15, 0.40, 0.06, v => { const a = v.x / 0.33, b = v.z / 0.20, r = (1 - a ** 4 * 0.55) * (1 - b ** 4 * 0.5); v.y *= 0.35 + 0.65 * Math.max(0, r); if (v.y > 0) v.y -= 0.035 * Math.exp(-(a * a * 5 + b * b * 4)); }, 5), { tipo: 'tela', color: '#bdb9c9', rugosidad: 0.95, grano: 1.8 }, { en: por(M, Tr(0.02, 0.635, 0.74, 0.12, 0.05, 0)), choca: false, fino: 0.06, angulo: 70 });
  E.pieza(caja(w + 0.06, 0.60, L), 'lana', { en: por(M, Tr(0, 0.30, 0)), soloChoca: true, suelo: 4 }); for (const [z, h] of [[L / 2 + 0.02, 1.14], [-L / 2 - 0.02, 0.82]]) E.pieza(caja(w + 0.08, h, 0.05), 'acero', { en: por(M, Tr(0, h / 2, z)), soloChoca: true }); return { almohada: V(p.x, p.y + 0.70, p.z + 0.62), pies: V(p.x, p.y + 0.5, p.z - 1) };
}

// ——— las estacas y las fichas ———
export const FICHAS = [
  { id: 'aviso', titulo: 'Umbra, cara oculta. Repaso.', texto: ['Siete cosas. Unas las vi y otras las soñé,', 'y no apunté cuáles.', 'Que alguien mire. Tardo cinco minutos.'] },
  { id: 'farola', titulo: 'Farola', texto: ['Da luz para abajo. Nadie la enciende.', 'Debajo se está bien, como en un paréntesis.'] },
  { id: 'paraguas', titulo: 'Paraguas', texto: ['Abierto. No llueve desde que llegué.', 'Tampoco antes. Creo que era jueves.'] },
  { id: 'puerta', titulo: 'Puerta', texto: ['De pie, ella sola. He llamado.', 'Han abierto y no había nadie. Yo tampoco.'] },
  { id: 'vaso', titulo: 'El mar, en un vaso', texto: ['Con olas. Suena. No lo he probado', 'porque luego hay que fregar.'] },
  { id: 'escalera', titulo: 'Escalera', texto: ['Tres peldaños y se acaba. La otra vez', 'seguía un buen rato, y arriba hacía fresco.'] },
  { id: 'telefono', titulo: 'Teléfono', texto: ['Suena y no es para mí. Dije que ya', 'llamaría, y en esas me quedé redonda.'] },
  { id: 'cama', titulo: 'Cama', texto: ['Hecha. Esto sí que no puede ser.', 'Por si acaso me tumbo. Cinco minutos.'] },
];
const FW = 0.47, FH = 0.306, FPX = 920;
/** El dibujo de cada ficha, con cuatro rayas: [[punto, punto…], …], de 100 de ancho por 90 de alto. */
const arco = (x, y, rx, ry, a, b, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const t = a + (b - a) * i / n; return [x + Math.cos(t) * rx, y + Math.sin(t) * ry]; }), PI = Math.PI, ola = (x0, x1, y, h, n) => Array.from({ length: n * 6 + 1 }, (_, i) => [x0 + (x1 - x0) * i / (n * 6), y - Math.abs(Math.sin(i / 6 * PI)) * h]);
const DIBUJOS = [
  [],
  [[[46, 88], [47, 40]], [[53, 88], [52, 40]], [[40, 89], [60, 88]], [[44, 40], [39, 16], [61, 16], [56, 40], [44, 40]], [[36, 16], [50, 5], [64, 16]], [[30, 34], [18, 42]], [[70, 34], [82, 42]], [[31, 24], [17, 25]], [[69, 24], [83, 25]]],
  [arco(50, 42, 42, 36, PI, 2 * PI), ola(8, 92, 43, -8, 4).map(([x, y]) => [x, 86 - y]), [[50, 6], [50, 78]], arco(56, 78, 6, 8, PI, 0, 6), [[50, 6], [36, 40]], [[50, 6], [64, 40]]],
  [[[28, 88], [28, 6], [70, 6], [70, 88]], [[34, 88], [34, 12], [64, 12], [64, 88]], arco(58, 52, 2.6, 2.6, 0, 6.3, 7), [[40, 20], [58, 20], [58, 40], [40, 40], [40, 20]], [[40, 60], [58, 60], [58, 80], [40, 80], [40, 60]], [[12, 89], [90, 88]]],
  [[[26, 22], [32, 84], [68, 84], [74, 22]], ola(29, 71, 42, 7, 3), ola(31, 69, 56, 5, 3), [[42, 33], [58, 33], [54, 40], [46, 40], [42, 33]], [[50, 33], [50, 18], [58, 30], [50, 31]]],
  [[[10, 88], [10, 68], [34, 68], [34, 48], [58, 48], [58, 28], [84, 28], [84, 88], [10, 88]], [[90, 20], [94, 20]], [[90, 12], [96, 5]], [[82, 14], [84, 6]]],
  [[[24, 80], [32, 46], [68, 46], [76, 80], [24, 80]], arco(50, 62, 10, 10, 0, 6.3, 12), [[18, 40], [20, 26], [32, 24], [36, 32], [64, 32], [68, 24], [80, 26], [82, 40], [68, 40], [62, 38], [38, 38], [32, 40], [18, 40]], [[86, 20], [94, 12]], [[88, 30], [98, 28]], [[14, 20], [6, 12]]],
  [[[14, 88], [14, 34], [30, 28], [30, 60]], [[88, 88], [88, 48]], [[14, 74], [88, 74]], [[14, 62], [88, 60], [88, 72]], arco(32, 58, 13, 6, 0, 6.3, 12), [[46, 34], [58, 34], [46, 46], [58, 46]], [[66, 14], [82, 14], [66, 30], [82, 30]]],
];
/** Una ficha del Atlas. marca: 0, en blanco; 1, visto; 2, soñado. */
export function pintarFicha(g, w, h, n, marca = 0) {
  const f = FICHAS[n], k = w / 425, tinta = 'rgba(26,22,38,.95)', floja = 'rgba(26,22,38,.55)', K = q => q.map(e => e * k); g.fillStyle = '#a09886'; g.fillRect(-2, -2, w + 4, h + 4); g.fillStyle = 'rgba(110,86,60,.07)'; for (let i = 0; i < 26; i++) g.fillRect((i * 97 % 425) * k, (i * 61 % 277) * k, 30 * k, 1.2 * k); g.strokeStyle = 'rgba(70,88,130,.30)'; g.lineWidth = 1.2 * k; for (let y = 98; y < 270; y += 33) { g.beginPath(); g.moveTo(12 * k, y * k); g.lineTo(w - 12 * k, y * k); g.stroke(); }
  if (n) { raya(g, Array.from({ length: 15 }, (_, i) => K([31 + Math.cos(i * 0.46) * 19, 38 + Math.sin(i * 0.46) * 19])), { tinta: floja, w: 2 * k }); escribe(g, String(n), 31 * k, 48 * k, 24 * k, { alinea: 'center', tinta, grueso: 0.12 }); }
  { let tam = (n ? 33 : 30) * k; const cabe = (n ? 236 : 390) * k, m = mide(f.titulo, tam); if (m > cabe) tam *= cabe / m; escribe(g, f.titulo, (n ? 60 : 18) * k, 51 * k, tam, { tinta, grueso: 0.10, sem: 11 + n }); }
  f.texto.forEach((t, i) => { let tam = 23.5 * k; const m = mide(t, tam); if (m > w - 30 * k) tam *= (w - 30 * k) / m; escribe(g, t, 16 * k, (95 + i * 33) * k, tam, { tinta, grueso: 0.092, sem: 40 + n * 5 + i, sueño: i === f.texto.length - 1 ? 0.45 : 0.12 }); });
  DIBUJOS[n].forEach((q, i) => raya(g, q.map(([x, y]) => K([270 + x, 156 + y])), { tinta: 'rgba(26,22,38,.75)', w: 2.2 * k, sem: 60 + n * 9 + i }));
  // las casillas, arriba, donde no las tapa el aviso
  if (n) for (const [i, t, y] of [[1, 'visto', 34], [2, 'soñado', 65]]) { const x = 310; raya(g, [[x, y - 17], [x + 18, y - 18], [x + 19, y], [x + 1, y + 1], [x, y - 17]].map(K), { tinta: floja, w: 2 * k, sem: i }); escribe(g, t, (x + 27) * k, y * k, 21 * k, { tinta }); if (marca === i) { raya(g, [[x + 2, y - 10], [x + 8, y - 2], [x + 26, y - 28]].map(K), { tinta: 'rgba(14,10,26,.97)', w: 4.4 * k, veces: 3, j: 1.6 * k, sem: 9 }); raya(g, [K([x + 27, y + 7]), [(x + 27) * k + mide(t, 21 * k), (y + 5) * k]], { tinta: 'rgba(14,10,26,.85)', w: 2.6 * k, sem: 4 }); } }
}
/** Una estaca de latón con su ficha, inclinada como un atril. `f`: hacia dónde mira quien la lee. */
function estaca(E, S, n, x, y, z, [fx, fz]) {
  const ry = Math.atan2(-fx, -fz), M = Tr(x, y, z, 0, ry, 0), A = por(M, Tr(0, 1.13, 0, -0.74, 0, 0)), nada = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([], 3)); E.pieza(torno([[0.006, -0.22], [0.0115, 0.0], [0.0115, 1.10], [0, 1.10]], 12), 'latón', { en: M, choca: false, fino: 0.3 }); E.pieza(cajaRedonda(FW + 0.036, FH + 0.036, 0.012, 0.005), { base: 'madera-oscura' }, { en: por(A, Tr(0, 0, -0.012)), choca: false, fino: 0.2, raya: new THREE.EdgesGeometry(caja(FW + 0.036, FH + 0.036, 0.012)) });
  for (const s of [-1, 1]) E.pieza(cajaRedonda(0.05, 0.016, 0.010, 0.003, 2), 'latón', { en: por(A, Tr(s * 0.13, FH / 2 + 0.004, 0.001)), choca: false, raya: nada }); E.pieza(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6).translate(0, 0.55, 0), 'goma', { en: M, soloChoca: true });
  const F = { n, marca: 0, vista: false, en: V(0, 0, 0.02).applyMatrix4(A), M: por(A, Tr(0, 0, 0.0015)), hacia: [fx, fz], pantalla: null }; F.pantalla = S.pantalla({ ancho: FW, alto: FH, px: FPX, en: F.M, brillo: 0.55, cadaMs: 1e9, pintar: (g, w, h) => pintarFicha(g, w, h, n, F.marca) }); F.pantalla.activa = false; E.dibujos.push([new THREE.PlaneGeometry(FW, FH), F.M, { clase: 1, raya: nada }]);
  if (!n) { const L = por(A, Tr(0.10, -FH / 2 + 0.018, 0.010, 0, 0, Math.PI / 2 - 0.12)); E.pieza(junta([[new THREE.CylinderGeometry(0.0042, 0.0042, 0.13, 6)], [new THREE.CylinderGeometry(0.0012, 0.0042, 0.016, 6), Tr(0, 0.073, 0)]]), { tipo: 'madera', color: (a, b) => b > 0.066 ? '#d9b98c' : b < -0.058 ? '#c9708a' : '#4f3b8a', rugosidad: 0.5 }, { en: L, choca: false, fino: 0.05 }); } return F;
}

/** Lo pone todo. `E`: la S que apunta (sombra.js); devuelve asideros. */
export function ponerCosas(E, S, puntos, alto) {
  const lib = ponerLibelula(E, { en: { x: puntos.libelula.x, y: puntos.libelula.y - 0.045, z: puntos.libelula.z, ry: -0.42 }, salida: { texto: 'Subir a la Libélula' } }), par = paraguas(E, S, puntos.paraguas), mesa = taburete(E, puntos.vaso), esc = escalera(E, puntos.escalera), cam = cama(E, puntos.cama);
  // cada ficha, donde al leerla su cosa quede de lado: hacia dónde se mira, a qué lado cae la cosa y a cuánto
  const U = (a, b) => { const l = Math.hypot(a, b); return [a / l, b / l]; }, fichas = [estaca(E, S, 0, 0.55, alto(0.55, 4.5), 4.5, U(-0.05, -1))], P = [['farola', U(0.32, -0.95), -1, 2.5], ['paraguas', U(-0.84, -0.54), 1, 2.6], ['puerta', U(0.92, -0.39), 1, 2.7], ['vaso', U(-0.91, -0.41), -1, 2.0], ['escalera', U(-0.93, -0.30), 1, 2.6], ['telefono', U(0.95, -0.30), -1, 2.3], ['cama', U(-0.72, -0.70), 1, 2.8]];
  P.forEach(([id, [fx, fz], lado, d], i) => { const c = puntos[id], a = lado * 0.52, gx = fx * Math.cos(a) - fz * Math.sin(a), gz = fx * Math.sin(a) + fz * Math.cos(a), x = c.x - gx * d + fx * 0.78, z = c.z - gz * d + fz * 0.78; fichas.push(estaca(E, S, i + 1, x, alto(x, z), z, [fx, fz])); }); return { lib, etiqueta: par.etiqueta, mesa, escalera: esc, cama: cam, fichas };
}
/** La ficha n, para leerla en la mano: un lienzo de `ancho` puntos. */
export function hojaDe(n, marca = 0, ancho = 520) { const e = Math.min(2, window.devicePixelRatio || 1), c = document.createElement('canvas'), h = Math.round(ancho * FH / FW); c.width = ancho * e; c.height = h * e; c.style.width = ancho + 'px'; pintarFicha(c.getContext('2d'), c.width, c.height, n, marca); c.setAttribute('aria-label', `${FICHAS[n].titulo} ${FICHAS[n].texto.join(' ')}`); return c; }
/** La hoja de repaso: las siete cosas y lo que se ha marcado de cada una. */
export function hojaRepaso(marcas, W = 540) {
  const A = 432, e = Math.min(2, window.devicePixelRatio || 1), c = document.createElement('canvas'), g = c.getContext('2d'), tinta = 'rgba(40,32,58,.92)', lapiz = 'rgba(58,52,70,.86)', DICE = ['en blanco', 'visto', 'soñado']; c.width = W * e; c.height = A * e; c.style.width = W + 'px'; g.scale(e, e);
  g.fillStyle = '#efe7d4'; g.fillRect(0, 0, W, A); for (let i = 0; i < 1400; i++) { g.fillStyle = i % 2 ? 'rgba(130,108,72,.08)' : 'rgba(255,253,246,.30)'; g.fillRect((i * 7919 % 9973) / 9973 * W, (i * 104729 % 9967) / 9967 * A, 1 + i % 3, 0.8); }
  escribe(g, 'Repaso', 30, 54, 34, { tinta, grueso: 0.10, sem: 3 }); escribe(g, 'visto', 352, 52, 18, { tinta, alinea: 'center' }); escribe(g, 'soñado', 462, 52, 18, { tinta, alinea: 'center' }); raya(g, [[26, 68], [W - 26, 67]], { tinta: 'rgba(40,32,58,.5)', w: 1.6, sem: 8 });
  for (let n = 1; n < 8; n++) { const y = 102 + (n - 1) * 47, m = marcas[n] || 0; g.strokeStyle = 'rgba(90,110,170,.22)'; g.lineWidth = 1; g.beginPath(); g.moveTo(26, y + 15); g.lineTo(W - 26, y + 15); g.stroke(); escribe(g, `${n}.`, 32, y, 20, { tinta: 'rgba(40,32,58,.55)' }); escribe(g, FICHAS[n].titulo, 62, y, 23, { tinta, sem: 20 + n, sueño: 0.1 }); for (const [i, x] of [[1, 341], [2, 451]]) { raya(g, [[x, y - 16], [x + 20, y - 17], [x + 21, y + 3], [x + 1, y + 4], [x, y - 16]], { tinta: 'rgba(40,32,58,.6)', w: 1.8, sem: n * 3 + i }); if (m === i) raya(g, [[x + 3, y - 9], [x + 9, y], [x + 27, y - 27]], { tinta: lapiz, w: 4, veces: 3, j: 1.5, sem: n * 7 + i }); } }
  c.setAttribute('aria-label', `Hoja de repaso. ${FICHAS.slice(1).map((f, i) => `${f.titulo}: ${DICE[marcas[i + 1] || 0]}.`).join(' ')}`); return c;
}
export { lim };

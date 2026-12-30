// Taller de piezas de los pecios: funciones que devuelven geometrías ya lisas, biseladas y con su uv.
// Todo en metros, Y hacia arriba. Aquí no hay materiales ni escena: eso lo pone cada nave.
import * as THREE from 'three';

export const TAU = Math.PI * 2;
const { sin, cos, abs, min, max, sqrt, hypot, sign, floor, ceil, atan2, PI } = Math;
export const mezcla = (a, b, t) => a + (b - a) * t;
export const topa = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const suave = (a, b, x) => { const t = topa((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const grados = g => g * PI / 180;
/** Matriz de colocar: igual que el `en` del contrato, para componer piezas antes de entregarlas. */
export function lugar(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, e = 1) {
  const s = Array.isArray(e) ? new THREE.Vector3(...e) : new THREE.Vector3(e, e, e);
  return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), s);
}
export const por = (...ms) => ms.reduce((a, b) => a.clone().multiply(b));

/* ------------------------------------------------------------------ malla */

export class Malla {
  constructor() { this.p = []; this.n = []; this.u = []; this.i = []; }
  get total() { return this.p.length / 3; }
  v(x, y, z, a = 0, b = 1, c = 0, s = 0, t = 0) { this.p.push(x, y, z); this.n.push(a, b, c); this.u.push(s, t); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  /** Rejilla de (nu+1)×(nv+1) vértices ya metidos, por filas de u. `gira` da la vuelta a las caras. */
  red(base, nu, nv, gira = false) {
    const w = nu + 1;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      const a = base + j * w + i, b = a + 1, c = b + w, d = a + w;
      if (gira) this.quad(a, d, c, b); else this.quad(a, b, c, d);
    }
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(this.total > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    return g;
  }
}

/** Funde varias geometrías (o parejas [geometría, matriz]) en una. */
export function une(...lista) {
  const M = new Malla(), P = new THREE.Vector3(), N = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const cosa of lista) meter(M, cosa);
  function meter(M, cosa) {
    if (!cosa) return;
    if (Array.isArray(cosa)) { const [g, m] = cosa; return copia(M, g, m); }
    copia(M, cosa, null);
  }
  function copia(M, g, m) {
    const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv, base = M.total;
    if (m) nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      P.fromBufferAttribute(p, i); N.fromBufferAttribute(n, i);
      if (m) { P.applyMatrix4(m); N.applyMatrix3(nm).normalize(); }
      M.p.push(P.x, P.y, P.z); M.n.push(N.x, N.y, N.z); M.u.push(u ? u.getX(i) : 0, u ? u.getY(i) : 0);
    }
    const reves = m && m.determinant() < 0;
    const q = g.index ? g.index.array : null, tot = q ? q.length : p.count;
    for (let i = 0; i < tot; i += 3) { const a = q ? q[i] : i, b = q ? q[i + 1] : i + 1, c = q ? q[i + 2] : i + 2; if (reves) M.i.push(base + a, base + c, base + b); else M.i.push(base + a, base + b, base + c); }
  }
  return M.geo();
}
/** Copia movida. */
export const en = (g, ...a) => une([g, a[0] instanceof THREE.Matrix4 ? a[0] : lugar(...a)]);
export const repite = (g, matrices) => une(...matrices.map(m => [g, m]));

/** Normales suaves con aristas vivas donde el ángulo pasa de `arista` grados. */
export function alisa(g, arista = 40) {
  const a = g.index ? g.toNonIndexed() : g, p = a.attributes.position, u = a.attributes.uv, tope = cos(grados(arista));
  const caras = p.count / 3, fn = new Float32Array(caras * 3), sitio = new Map(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  const clave = i => (p.getX(i) * 5e3 | 0) + '_' + (p.getY(i) * 5e3 | 0) + '_' + (p.getZ(i) * 5e3 | 0);
  for (let f = 0; f < caras; f++) {
    A.fromBufferAttribute(p, f * 3); B.fromBufferAttribute(p, f * 3 + 1); C.fromBufferAttribute(p, f * 3 + 2);
    B.sub(A); C.sub(A); B.cross(C); fn[f * 3] = B.x; fn[f * 3 + 1] = B.y; fn[f * 3 + 2] = B.z;
    for (let k = 0; k < 3; k++) { const c = clave(f * 3 + k); let l = sitio.get(c); if (!l) sitio.set(c, l = []); l.push(f); }
  }
  const M = new Malla(), ya = new Map();
  for (let f = 0; f < caras; f++) {
    const fx = fn[f * 3], fy = fn[f * 3 + 1], fz = fn[f * 3 + 2], fl = hypot(fx, fy, fz) || 1, idx = [];
    for (let k = 0; k < 3; k++) {
      const i = f * 3 + k, c = clave(i); let x = 0, y = 0, z = 0;
      for (const o of sitio.get(c)) { const ox = fn[o * 3], oy = fn[o * 3 + 1], oz = fn[o * 3 + 2], ol = hypot(ox, oy, oz) || 1; if ((ox * fx + oy * fy + oz * fz) / (ol * fl) >= tope) { x += ox; y += oy; z += oz; } }
      const l = hypot(x, y, z) || 1; x /= l; y /= l; z /= l;
      const s = u ? u.getX(i) : 0, t = u ? u.getY(i) : 0, kk = c + '|' + (x * 200 | 0) + '_' + (y * 200 | 0) + '_' + (z * 200 | 0) + '|' + (s * 4e3 | 0) + '_' + (t * 4e3 | 0);
      let id = ya.get(kk); if (id === undefined) ya.set(kk, id = M.v(p.getX(i), p.getY(i), p.getZ(i), x, y, z, s, t)); idx.push(id);
    }
    if (idx[0] !== idx[1] && idx[1] !== idx[2] && idx[0] !== idx[2]) M.tri(...idx);
  }
  return M.geo();
}

/* ------------------------------------------------------------ piezas duras */

/** Caja con cantos matados de radio r (44 triángulos). Centrada; `apoyada` la pone con la base en y = 0. */
export function caja(w, h, d, r = 0.012, { apoyada = false } = {}) {
  const M = new Malla(), X = w / 2, Y = h / 2, Z = d / 2; r = min(r, X * 0.98, Y * 0.98, Z * 0.98);
  const x = X - r, y = Y - r, z = Z - r, y0 = apoyada ? Y : 0;
  if (r <= 0.0005) {
    const cara = (o, a, b, n, sw, sh) => { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => M.v(o[0] + a[0] * s + b[0] * t, o[1] + a[1] * s + b[1] * t + y0, o[2] + a[2] * s + b[2] * t, ...n, (s + 1) / 2, (t + 1) / 2)); M.quad(...q); };
    cara([X, 0, 0], [0, 0, -Z], [0, Y, 0], [1, 0, 0]); cara([-X, 0, 0], [0, 0, Z], [0, Y, 0], [-1, 0, 0]);
    cara([0, Y, 0], [X, 0, 0], [0, 0, -Z], [0, 1, 0]); cara([0, -Y, 0], [X, 0, 0], [0, 0, Z], [0, -1, 0]);
    cara([0, 0, Z], [X, 0, 0], [0, Y, 0], [0, 0, 1]); cara([0, 0, -Z], [-X, 0, 0], [0, Y, 0], [0, 0, -1]);
    return M.geo();
  }
  // vértices: por cada esquina, tres (uno por cara)
  const V = {};
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    const k = '' + (sx + 1) / 2 + (sy + 1) / 2 + (sz + 1) / 2;
    V[k + 'x'] = M.v(sx * X, sy * y + y0, sz * z, sx, 0, 0, (1 - sx * sz) / 2, (sy + 1) / 2);
    V[k + 'y'] = M.v(sx * x, sy * Y + y0, sz * z, 0, sy, 0, (sx + 1) / 2, (1 - sy * sz) / 2);
    V[k + 'z'] = M.v(sx * x, sy * y + y0, sz * Z, 0, 0, sz, (1 + sx * sz) / 2, (sy + 1) / 2);
  }
  const Q = (a, b, c, d) => M.quad(V[a], V[b], V[c], V[d]);
  Q('101x', '100x', '110x', '111x'); Q('000x', '001x', '011x', '010x');
  Q('011y', '111y', '110y', '010y'); Q('000y', '100y', '101y', '001y');
  Q('001z', '101z', '111z', '011z'); Q('100z', '000z', '010z', '110z');
  // cantos
  Q('111x', '110x', '110y', '111y'); Q('010x', '011x', '011y', '010y'); Q('100x', '101x', '101y', '100y'); Q('001x', '000x', '000y', '001y');
  Q('101x', '111x', '111z', '101z'); Q('011x', '001x', '001z', '011z'); Q('110x', '100x', '100z', '110z'); Q('000x', '010x', '010z', '000z');
  Q('011z', '111z', '111y', '011y'); Q('110z', '010z', '010y', '110y'); Q('101z', '001z', '001y', '101y'); Q('000z', '100z', '100y', '000y');
  const T = (k, inv) => inv ? M.tri(V[k + 'x'], V[k + 'z'], V[k + 'y']) : M.tri(V[k + 'x'], V[k + 'y'], V[k + 'z']);
  T('111', false); T('110', true); T('101', true); T('100', false); T('011', true); T('010', false); T('001', false); T('000', true);
  return M.geo();
}

/** Pieza de torno alrededor de Y. perfil: [[radio, y], …] de abajo arriba por fuera. */
export function torno(perfil, seg = 24, { a0 = 0, a1 = TAU, arista = 38 } = {}) {
  const M = new Malla(), n = perfil.length, tope = cos(grados(arista));
  const N = []; for (let k = 0; k < n - 1; k++) { const dr = perfil[k + 1][0] - perfil[k][0], dy = perfil[k + 1][1] - perfil[k][1], l = hypot(dr, dy) || 1; N.push([dy / l, -dr / l, l]); }
  let largo = 0; const total = N.reduce((s, q) => s + q[2], 0) || 1;
  const cierra = abs(a1 - a0 - TAU) < 1e-6 && perfil.length > 2 && hypot(perfil[0][0] - perfil[n - 1][0], perfil[0][1] - perfil[n - 1][1]) < 1e-6;
  const junta = (a, b) => { if (!a) return b; if (!b) return a; if (a[0] * b[0] + a[1] * b[1] < tope) return null; const x = a[0] + b[0], y = a[1] + b[1], l = hypot(x, y) || 1; return [x / l, y / l]; };
  for (let k = 0; k < n - 1; k++) {
    const p = perfil[k], q = perfil[k + 1], yo = N[k], t0 = largo / total; largo += yo[2]; const t1 = largo / total;
    const na = junta(k > 0 ? N[k - 1] : cierra ? N[n - 2] : null, yo) || yo, nb = junta(yo, k < n - 2 ? N[k + 1] : cierra ? N[0] : null) || yo;
    if (p[0] < 1e-6 && q[0] < 1e-6) continue;
    const base = M.total;
    for (const [w, nn, t] of [[p, na, t0], [q, nb, t1]]) for (let i = 0; i <= seg; i++) { const a = a0 + (a1 - a0) * i / seg, c = cos(a), s = sin(a); M.v(w[0] * s, w[1], w[0] * c, nn[0] * s, nn[1], nn[0] * c, i / seg, t); }
    for (let i = 0; i < seg; i++) { const a = base + i, b = a + 1, c = b + seg + 1, d = a + seg + 1; if (p[0] < 1e-6) M.tri(a, c, d); else if (q[0] < 1e-6) M.tri(a, b, d); else M.quad(a, b, c, d); }
  }
  return M.geo();
}
/** Cilindro con canto matado, de pie, base en y = 0. */
export const cilindro = (r, h, seg = 20, b = min(0.008, r * 0.3, h * 0.3), r2 = r) => torno([[0, 0], [r - b, 0], [r, b], [r2, h - b], [r2 - b, h], [0, h]], seg);
/** Círculo plano en y = 0 que mira hacia arriba: el agua de un vaso, la tierra de una maceta; con `lugar(x, y, z, PI / 2)` mira a +Z, como una esfera de reloj. */
export const disco = (r, seg = 24) => torno([[r, -0.0004], [r, 0], [0, 0]], seg);
export function esfera(r = 0.5, seg = 16, filas = ceil(seg * 0.6)) { const p = []; for (let i = 0; i <= filas; i++) { const a = -PI / 2 + PI * i / filas; p.push([max(0, r * cos(a)), r * sin(a)]); } p[0][0] = 0; p[filas][0] = 0; return torno(p, seg, { arista: 180 }); }
export const elipsoide = (rx, ry, rz, seg = 16) => en(esfera(1, seg), 0, 0, 0, 0, 0, 0, [rx, ry, rz]);
/** Media esfera (cúpula) con la boca en y = 0. */
export function cupula(r, seg = 20, filas = 6) { const p = []; for (let i = 0; i <= filas; i++) { const a = PI / 2 * i / filas; p.push([max(0, r * cos(a)), r * sin(a)]); } p[filas][0] = 0; return torno(p, seg, { arista: 180 }); }
export function rosquilla(R, r, seg = 28, lados = 10, a0 = 0, a1 = TAU) { const p = []; for (let i = 0; i <= lados; i++) { const a = -PI / 2 + TAU * i / lados; p.push([R + r * cos(a), r * sin(a)]); } p[lados] = [...p[0]]; return torno(p, seg, { a0, a1, arista: 180 }); }

/* ------------------------------------------------------- caminos y tubos */

export const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
/** Curva suave por unos puntos, muestreada en n tramos. */
export function curva(pts, n = 24, cerrada = false, tension = 0.5) { const c = new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : V3(...p)), cerrada, 'catmullrom', tension); const r = c.getSpacedPoints(n); if (cerrada) r.pop(); return r; }
/** Cuerda floja entre dos puntos, con `cae` metros de panza. */
export function panza(a, b, cae = 0.2, n = 14) { const r = []; for (let i = 0; i <= n; i++) { const t = i / n; r.push(V3(mezcla(a[0], b[0], t), mezcla(a[1], b[1], t) - cae * 4 * t * (1 - t), mezcla(a[2], b[2], t))); } return r; }

/** Barre un perfil 2D cerrado ([[x, y], …], x hacia el lado, y hacia `arriba`) por un camino. */
export function barrido(camino, perfil, { arriba = null, cerrado = false, tapas = true, arista = 35, escala = null } = {}) {
  const P = camino.map(p => p.isVector3 ? p : V3(...p)), n = P.length, m = perfil.length, M = new Malla(), T = [], S = [], U = [];
  for (let i = 0; i < n; i++) { const a = P[cerrado ? (i - 1 + n) % n : max(0, i - 1)], b = P[cerrado ? (i + 1) % n : min(n - 1, i + 1)]; T.push(b.clone().sub(a).normalize()); }
  let up = arriba ? (arriba.isVector3 ? arriba.clone() : V3(...arriba)) : (abs(T[0].y) < 0.9 ? V3(0, 1, 0) : V3(1, 0, 0));
  for (let i = 0; i < n; i++) { if (!arriba && i > 0) up = U[i - 1].clone(); const s = T[i].clone().cross(up).normalize(); S.push(s); U.push(s.clone().cross(T[i]).normalize()); }
  // ingletes: el perfil se estira donde el camino dobla
  const est = P.map((p, i) => { const a = cerrado || i > 0 ? p.clone().sub(P[(i - 1 + n) % n]).normalize() : T[i]; const c = max(0.35, a.dot(T[i])); return 1 / c; });
  const lados = [], tope = cos(grados(arista)); let giro = 0; for (let k = 0; k < m; k++) { const a = perfil[k], b = perfil[(k + 1) % m]; giro += a[0] * b[1] - b[0] * a[1]; }
  const sg = giro > 0 ? 1 : -1;
  for (let k = 0; k < m; k++) { const a = perfil[k], b = perfil[(k + 1) % m], dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1; lados.push([sg * dy / l, -sg * dx / l]); }
  const mz = (a, b) => { if (a[0] * b[0] + a[1] * b[1] < tope) return null; const x = a[0] + b[0], y = a[1] + b[1], l = hypot(x, y) || 1; return [x / l, y / l]; };
  const filas = cerrado ? n + 1 : n; let camL = [0]; for (let i = 1; i < filas; i++) camL.push(camL[i - 1] + P[i % n].distanceTo(P[i - 1]));
  for (let k = 0; k < m; k++) {
    const a = perfil[k], b = perfil[(k + 1) % m], yo = lados[k], na = mz(lados[(k - 1 + m) % m], yo) || yo, nb = mz(yo, lados[(k + 1) % m]) || yo, base = M.total;
    for (let i = 0; i < filas; i++) {
      const q = i % n, e = escala ? escala(i / (filas - 1)) : 1, w = est[q];
      for (const [v, nn, t] of [[a, na, 0], [b, nb, 1]]) M.v(P[q].x + S[q].x * v[0] * e * w + U[q].x * v[1] * e, P[q].y + S[q].y * v[0] * e * w + U[q].y * v[1] * e, P[q].z + S[q].z * v[0] * e * w + U[q].z * v[1] * e,
        S[q].x * nn[0] + U[q].x * nn[1], S[q].y * nn[0] + U[q].y * nn[1], S[q].z * nn[0] + U[q].z * nn[1], camL[i], (k + t) / m);
    }
    for (let i = 0; i < filas - 1; i++) { const q = base + i * 2; if (sg > 0) M.quad(q, q + 2, q + 3, q + 1); else M.quad(q, q + 1, q + 3, q + 2); }
  }
  if (tapas && !cerrado) for (const [i, s] of [[0, -1], [n - 1, 1]]) {
    const e = escala ? escala(i / (n - 1)) : 1; if (e < 0.02) continue;
    const tr = THREE.ShapeUtils.triangulateShape(perfil.map(v => new THREE.Vector2(...v)), []), base = M.total;
    for (const v of perfil) M.v(P[i].x + S[i].x * v[0] * e + U[i].x * v[1] * e, P[i].y + S[i].y * v[0] * e + U[i].y * v[1] * e, P[i].z + S[i].z * v[0] * e + U[i].z * v[1] * e, T[i].x * s, T[i].y * s, T[i].z * s, v[0], v[1]);
    // S × U = −T: un triángulo que gira a izquierdas en el perfil mira hacia −T
    for (const [a, b, c] of tr) { const A = perfil[a], B = perfil[b], C = perfil[c], ccw = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]) > 0; if (ccw === (s < 0)) M.tri(base + a, base + b, base + c); else M.tri(base + a, base + c, base + b); }
  }
  return M.geo();
}
export const circulo = (r, n = 8, rz = r) => Array.from({ length: n }, (_, i) => [r * cos(TAU * i / n), rz * sin(TAU * i / n)]);
/** Rectángulo de esquinas redondeadas, como perfil. */
export function rect(w, h, r = 0.01, n = 2) { const p = [], X = w / 2, Y = h / 2; r = min(r, X, Y); for (const [cx, cy, a] of [[X - r, Y - r, 0], [-X + r, Y - r, PI / 2], [-X + r, -Y + r, PI], [X - r, -Y + r, PI * 1.5]]) for (let i = 0; i <= n; i++) p.push([cx + r * cos(a + PI / 2 * i / n), cy + r * sin(a + PI / 2 * i / n)]); return p; }
/** Tubo liso por un camino. radio puede ser una función de 0..1. */
export function tubo(camino, r = 0.02, { lados = 8, cerrado = false, tapas = true } = {}) { const f = typeof r === 'function'; return barrido(camino, circulo(f ? 1 : r, lados), { cerrado, tapas, arista: 100, escala: f ? r : null }); }
export const palo = (a, b, r = 0.02, lados = 8) => tubo([a, b], r, { lados });

/* --------------------------------------------------- contornos con grosor */

/** Contorno 2D (puntos a izquierdas) con agujeros, extruido en Z de 0 a `g`, con bisel b en las dos caras. */
export function chapa(contorno, g = 0.02, { b = min(0.006, g * 0.35), huecos = [], arista = 50, atras = true } = {}) {
  const M = new Malla(), area = c => { let s = 0; for (let i = 0; i < c.length; i++) { const p = c[i], q = c[(i + 1) % c.length]; s += p[0] * q[1] - q[0] * p[1]; } return s; };
  const der = area(contorno) < 0 ? [...contorno].reverse() : contorno, ag = huecos.map(h => area(h) > 0 ? [...h].reverse() : h);
  const xs = der.map(p => p[0]), ys = der.map(p => p[1]), x0 = min(...xs), x1 = max(...xs), y0 = min(...ys), y1 = max(...ys), uv = (x, y) => [(x - x0) / (x1 - x0 || 1), (y - y0) / (y1 - y0 || 1)];
  const mete = c => c.map((p, i) => { const a = c[(i - 1 + c.length) % c.length], q = c[(i + 1) % c.length]; const e1 = [p[0] - a[0], p[1] - a[1]], e2 = [q[0] - p[0], q[1] - p[1]], l1 = hypot(...e1) || 1, l2 = hypot(...e2) || 1, n1 = [e1[1] / l1, -e1[0] / l1], n2 = [e2[1] / l2, -e2[0] / l2]; let nx = n1[0] + n2[0], ny = n1[1] + n2[1]; const l = nx * nx + ny * ny || 1, k = 2 / max(l, 0.5); return { n1, n2, d: [nx * k / 2 * 1, ny * k / 2 * 1] }; });
  const tope0 = c => { const n = c.length, L = [0]; for (let i = 1; i <= n; i++) L.push(L[i - 1] + hypot(c[i % n][0] - c[i - 1][0], c[i % n][1] - c[i - 1][1])); return c.map((p, i) => { let m = b; for (let j = 0; j < n; j++) { if (j === i) continue; const d = hypot(p[0] - c[j][0], p[1] - c[j][1]), q = abs(L[i] - L[j]), arcoL = min(q, L[n] - q); if (arcoL > 2.4 * d) m = min(m, d * .4); } return m; }); };
  const corre = (c, inf, z) => c.map((p, i) => [p[0] - inf[i].d[0], p[1] - inf[i].d[1], z]);
  const inf = [der, ...ag].map(c => { const m = mete(c), t = tope0(c); m.forEach((q, i) => { q.d = [q.d[0] * t[i], q.d[1] * t[i]]; }); return [c, m]; });
  for (const [z, s] of atras ? [[g, 1], [0, -1]] : [[g, 1]]) {
    const cs = inf.map(([c, i]) => corre(c, i, z)), tr = THREE.ShapeUtils.triangulateShape(cs[0].map(p => new THREE.Vector2(p[0], p[1])), cs.slice(1).map(c => c.map(p => new THREE.Vector2(p[0], p[1])))), base = M.total;
    for (const p of cs.flat()) M.v(p[0], p[1], z, 0, 0, s, ...uv(p[0], p[1]));
    for (const [a, q, c] of tr) if (s > 0) M.tri(base + a, base + q, base + c); else M.tri(base + a, base + c, base + q);
  }
  const tope = cos(grados(arista));
  for (const [c, i] of inf) {
    const n = c.length;
    for (let k = 0; k < n; k++) {
      const j = (k + 1) % n, yo = i[k].n2, su = (q, otro) => { if (yo[0] * otro[0] + yo[1] * otro[1] < tope) return yo; const x = yo[0] + otro[0], y = yo[1] + otro[1], l = hypot(x, y) || 1; return [x / l, y / l]; };
      const na = su(k, i[k].n1), nb = su(j, i[j].n2), P = (q, z, d) => [c[q][0] - i[q].d[0] * d, c[q][1] - i[q].d[1] * d, z], base = M.total;
      const cap = [...(atras ? [[0, 1, -1]] : []), [b, 0, 0], [g - b, 0, 0], [g, 1, 1]];
      for (const [z, d, nz] of cap) for (const [q, nn] of [[k, na], [j, nb]]) { const p = P(q, z, d), f = nz ? 0.3 : 1; const l = hypot(nn[0] * f, nn[1] * f, nz); M.v(p[0], p[1], p[2], nn[0] * f / l, nn[1] * f / l, nz / l, ...uv(p[0], p[1])); }
      for (let q = 0; q < cap.length - 1; q++) { const a = base + q * 2; M.quad(a, a + 1, a + 3, a + 2); }
    }
  }
  return M.geo();
}
/** Contorno de estrella, luna, nube, corazón, pez… para juguetes, adornos y ventanas. */
export function silueta(cual, r = 0.1, n = 40) {
  const p = [];
  if (cual === 'estrella') for (let i = 0; i < 10; i++) { const a = PI / 2 + TAU * i / 10, q = i % 2 ? r * 0.46 : r; p.push([q * cos(a), q * sin(a)]); }
  else if (cual === 'luna') { const g = PI / 180, m = n >> 1; for (let i = 0; i <= m; i++) { const a = mezcla(56, 304, i / m) * g; p.push([r * cos(a), r * sin(a)]); } p.push([.6 * r, -.8 * r]); for (let i = 0; i <= m; i++) { const a = mezcla(280, 80, i / m) * g; p.push([r * (.42 + .78 * cos(a)), r * .78 * sin(a)]); } p.push([.6 * r, .8 * r]); }
  else if (cual === 'nube') { const B = [[-0.62, -0.08, 0.36], [-0.22, 0.24, 0.42], [0.3, 0.18, 0.38], [0.66, -0.1, 0.32]]; for (let i = 0; i <= n; i++) { const x = mezcla(-0.98, 0.98, i / n); let y = -0.42; for (const [cx, cy, q] of B) { const d = q * q - (x - cx) ** 2; if (d > 0) y = max(y, cy + sqrt(d)); } p.push([x * r, y * r]); } p.push([0.86 * r, -0.44 * r], [-0.86 * r, -0.44 * r]); p.reverse(); }
  else if (cual === 'corazon') for (let i = 0; i < n; i++) { const a = TAU * i / n; p.push([r * 0.062 * 16 * sin(a) ** 3, r * 0.062 * (13 * cos(a) - 5 * cos(2 * a) - 2 * cos(3 * a) - cos(4 * a))]); }
  else if (cual === 'pez') { const c = [[-1, 0.02], [-0.7, 0.3], [-0.25, 0.44], [0.2, 0.34], [0.55, 0.1], [0.98, 0.42], [0.84, 0], [0.98, -0.42], [0.55, -0.1], [0.2, -0.34], [-0.25, -0.44], [-0.7, -0.3]]; for (const q of new THREE.CatmullRomCurve3(c.map(([x, y]) => V3(x, y, 0)), true).getSpacedPoints(n)) p.push([q.x * r, q.y * r]); p.pop(); }
  else if (cual === 'gota') for (let i = 0; i < n; i++) { const a = TAU * i / n; p.push([r * 0.62 * sin(a) * sin(a / 2) ** 1.4, r * cos(a)]); }
  else for (let i = 0; i < n; i++) p.push([r * cos(TAU * i / n), r * sin(TAU * i / n)]);
  return p;
}
/** Arco de puerta: contorno a izquierdas desde abajo a la derecha. alto total h, ancho w; `ry` alto de la parte curva. */
export function arco(w, h, ry = w / 2, n = 16, base = 0) { const p = [[w / 2, base]]; for (let i = 0; i <= n; i++) { const a = PI * i / n; p.push([w / 2 * cos(a), h - ry + ry * sin(a)]); } p.push([-w / 2, base]); return p; }

/* ---------------------------------------------------------- superficies */

/** Superficie S(u, v) → [x, y, z], con normales por diferencias. `gira` cambia el lado que mira. */
export function superficie(f, nu, nv, { u0 = 0, u1 = 1, v0 = 0, v1 = 1, gira = false, cerradaU = false, uv = null } = {}) {
  const M = new Malla(), e = 1e-3, w = nu + 1, P = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = mezcla(u0, u1, i / nu), v = mezcla(v0, v1, j / nv); P.push(f(u, v)); }
  void cerradaU;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = mezcla(u0, u1, i / nu), v = mezcla(v0, v1, j / nv), p = P[j * w + i], du = (u1 - u0) * e, dv = (v1 - v0) * e;
    const a = f(min(u1, u + du), v), b = f(max(u0, u - du), v), c = f(u, min(v1, v + dv)), d = f(u, max(v0, v - dv));
    const A = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], B = [c[0] - d[0], c[1] - d[1], c[2] - d[2]]; let n = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]], l = hypot(...n);
    if (l < 1e-14) { n = [0, 1, 0]; l = 1; } const s = gira ? -1 : 1; const t = uv ? uv(i / nu, j / nv, p) : [i / nu, j / nv];
    M.v(p[0], p[1], p[2], s * n[0] / l, s * n[1] / l, s * n[2] / l, t[0], t[1]);
  }
  M.red(0, nu, nv, gira); return M.geo();
}

/** Lo que mide un trozo de superficie a lo ancho y a lo alto. */
function medidas(F, u0, u1, v0, v1) {
  let LU = 0, LV = 0, q = F(u0, mezcla(v0, v1, 0.5)).p, w = F(mezcla(u0, u1, 0.5), v0).p;
  for (let k = 1; k <= 8; k++) { let r = F(mezcla(u0, u1, k / 8), mezcla(v0, v1, 0.5)).p; LU += hypot(r[0] - q[0], r[1] - q[1], r[2] - q[2]); q = r; r = F(mezcla(u0, u1, 0.5), mezcla(v0, v1, k / 8)).p; LV += hypot(r[0] - w[0], r[1] - w[1], r[2] - w[2]); w = r; }
  return [LU || 1e-6, LV || 1e-6];
}
const unidad = v => { const l = hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
/** Panel duro sobre una superficie base F(u, v) → { p, n }: sale `grosor` hacia n con el canto biselado.
 *  hueco: ventana redonda { r, s = .5, t = .5, n = 32 } en el centro del panel, en metros. */
export function panel(F, { u0, u1, v0, v1, nu = 6, nv = 6, grosor = 0.03, junta = 0.006, bisel = 0.012, hueco = null }) {
  const M = new Malla(), [LU, LV] = medidas(F, u0, u1, v0, v1), js = junta / LU, jt = junta / LV, bs = bisel / LU, bt = bisel / LV;
  const base = (s, t) => F(mezcla(u0, u1, s), mezcla(v0, v1, t));
  const pon = (s, t, h, ls = 0, lt = 0) => {
    const q = base(s, t); let n = q.n;
    if (ls || lt) { const e = 0.002, a = base(s + e, t).p, b = base(s - e, t).p, c = base(s, t + e).p, d = base(s, t - e).p, A = unidad([a[0] - b[0], a[1] - b[1], a[2] - b[2]]), B = unidad([c[0] - d[0], c[1] - d[1], c[2] - d[2]]); n = unidad([0, 1, 2].map(k => n[k] * 0.55 + A[k] * ls * 0.85 + B[k] * lt * 0.85)); }
    return M.v(q.p[0] + q.n[0] * h, q.p[1] + q.n[1] * h, q.p[2] + q.n[2] * h, n[0], n[1], n[2], s, t);
  };
  if (!hueco) {
    const fila = (n, j, b) => { const r = [[j, -1], [j + b, 0]]; for (let i = 1; i < n; i++) r.push([mezcla(j + b, 1 - j - b, i / n), 0]); r.push([1 - j - b, 0], [1 - j, 1]); return r; };
    const cs = fila(nu, js, bs), ct = fila(nv, jt, bt); for (const [t, lt] of ct) for (const [s, ls] of cs) pon(s, t, ls || lt ? 0 : grosor, ls, lt);
    M.red(0, cs.length - 1, ct.length - 1);
  } else {
    const N = hueco.n || 32, hs = hueco.s ?? 0.5, ht = hueco.t ?? 0.5, ang = Array.from({ length: N }, (_, i) => TAU * i / N);
    const R = (a, m) => { const dx = cos(a) / LU, dy = sin(a) / LV, ms = js + m / LU, mt = jt + m / LV; return min(dx > 1e-9 ? (1 - ms - hs) / dx : dx < -1e-9 ? (ms - hs) / dx : 1e9, dy > 1e-9 ? (1 - mt - ht) / dy : dy < -1e-9 ? (mt - ht) / dy : 1e9); };
    for (const [s, t] of [[1 - js, 1 - jt], [js, 1 - jt], [js, jt], [1 - js, jt]]) { let a = atan2((t - ht) * LV, (s - hs) * LU); if (a < 0) a += TAU; let k = 0, m = 9; ang.forEach((q, i) => { const x = abs(((q - a + PI * 3) % TAU) - PI); if (x < m) { m = x; k = i; } }); ang[k] = a; }
    ang.sort((x, y) => x - y); const filas = max(2, nu), anillos = [];
    for (let k = 0; k <= filas; k++) anillos.push(a => [mezcla(hueco.r, R(a, bisel), k / filas), grosor, 0]);
    anillos.push(a => [R(a, 0), 0, 1]);
    for (const f of anillos) for (const a of ang) { const [r, h, fuera] = f(a), s = hs + cos(a) * r / LU, t = ht + sin(a) * r / LV; const ls = fuera ? (s > 1 - js - 1e-6 ? 1 : s < js + 1e-6 ? -1 : 0) : 0, lt = fuera ? (t > 1 - jt - 1e-6 ? 1 : t < jt + 1e-6 ? -1 : 0) : 0; pon(s, t, h, ls, lt); }
    for (let j = 0; j < anillos.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N; M.quad(a, b, b + N, a + N); }
  }
  return derecha(M.geo());
}
/** Panel blando: nx × ny almohadillas con la costura marcada. hondo: 1 = la costura llega al fondo. */
export function acolchado(F, { u0, u1, v0, v1, pads = [3, 3], grosor = 0.05, hondo = 0.55, junta = 0.004, corte = [0, 0.13, 0.5, 0.87, 1] }) {
  const M = new Malla(), [LU, LV] = medidas(F, u0, u1, v0, v1), js = junta / LU, jt = junta / LV, [nx, ny] = pads, n = corte.length;
  const onda = (f, i, tot) => { const B = f < 0.5 ? (i === 0 ? 0 : 1 - hondo) : (i === tot - 1 ? 0 : 1 - hondo), q = 1 - 2 * min(f, 1 - f); return B + (1 - B) * sqrt(max(0, 1 - q * q * q)); };
  const punto = (i, j, f, g) => { const s = js + (i + f) / nx * (1 - 2 * js), t = jt + (j + g) / ny * (1 - 2 * jt), q = F(mezcla(u0, u1, s), mezcla(v0, v1, t)), h = grosor * onda(f, i, nx) * onda(g, j, ny); return [q.p[0] + q.n[0] * h, q.p[1] + q.n[1] * h, q.p[2] + q.n[2] * h, s, t, q.n]; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const base = M.total;
    for (const g of corte) for (const f of corte) {
      const p = punto(i, j, f, g), e = 0.04, a = punto(i, j, min(1, f + e), g), b = punto(i, j, max(0, f - e), g), c = punto(i, j, f, min(1, g + e)), d = punto(i, j, f, max(0, g - e));
      const A = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], B = [c[0] - d[0], c[1] - d[1], c[2] - d[2]]; let q = [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]; if (hypot(...q) < 1e-12) q = p[5];
      q = unidad(q); if (q[0] * p[5][0] + q[1] * p[5][1] + q[2] * p[5][2] < 0) q = q.map(x => -x); M.v(p[0], p[1], p[2], q[0], q[1], q[2], p[3], p[4]);
    }
    M.red(base, n - 1, n - 1);
  }
  return derecha(M.geo());
}
/** Si las caras miran al revés que sus normales, les da la vuelta. */
export function derecha(g) { if (orientaMal(g)) { const i = g.index.array; for (let k = 0; k < i.length; k += 3) { const t = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = t; } } return g; }
function orientaMal(g) { const p = g.attributes.position, n = g.attributes.normal, i = g.index.array, A = V3(), B = V3(), C = V3(), N = V3(); let s = 0; for (let k = 0; k < min(i.length, 300); k += 3) { A.fromBufferAttribute(p, i[k]); B.fromBufferAttribute(p, i[k + 1]).sub(A); C.fromBufferAttribute(p, i[k + 2]).sub(A); N.fromBufferAttribute(n, i[k]); s += B.cross(C).dot(N); } return s < 0; }

/* ----------------------------------------------------------- cosas blandas */

/** Cojín de dos telas cosidas: hinchado en medio, con la costura en el canto y las puntas algo salidas. */
export function cojin(w, h, d, { seg = 8, punta = 0.06, apoyado = false, lleno = 0.5 } = {}) {
  const c = Array.from({ length: seg + 1 }, (_, i) => -cos(PI * i / seg)), y0 = apoyado ? h / 2 : 0, partes = [];
  const f = (a, b, s) => { const k = max(0, (1 - a * a) * (1 - b * b)) ** lleno; return [w / 2 * a * (1 - punta * (1 - b * b)), y0 + s * h / 2 * k, d / 2 * b * (1 - punta * (1 - a * a))]; };
  for (const s of [1, -1]) { const M = new Malla(); for (const b of c) for (const a of c) { const p = f(a, b, s), e = 0.03, q = f(min(1, a + e), b, s), r = f(max(-1, a - e), b, s), t = f(a, min(1, b + e), s), u = f(a, max(-1, b - e), s), A = [q[0] - r[0], q[1] - r[1], q[2] - r[2]], B = [t[0] - u[0], t[1] - u[1], t[2] - u[2]]; let n = unidad([A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]]); if (n[1] * s < 0) n = n.map(x => -x); M.v(p[0], p[1], p[2], n[0], n[1], n[2], (a + 1) / 2, (b + 1) / 2); } M.red(0, seg, seg); partes.push([derecha(M.geo())]); }
  return une(...partes);
}
/** Bloque de esquinas muy redondas (radio r, seg pasos por cuarto de vuelta): asientos, neveras, juguetes. */
export function bloque(w, h, d, r = 0.05, seg = 3, { apoyado = false, tapaAbajo = true } = {}) {
  const M = new Malla(), X = w / 2, Y = h / 2, Z = d / 2; r = min(r, X * 0.999, Y * 0.999, Z * 0.999); const y0 = apoyado ? Y : 0, filas = [];
  for (let i = 0; i <= seg; i++) filas.push([-(Y - r), -PI / 2 + PI / 2 * i / seg]); for (let i = 0; i <= seg; i++) filas.push([Y - r, PI / 2 * i / seg]);
  const W = 4 * (seg + 1) + 1;
  for (const [y, f] of filas) for (let k = 0; k < W; k++) { const q = (k / (seg + 1) | 0) % 4, i = k === W - 1 ? 0 : k % (seg + 1), a = PI / 2 * q + PI / 2 * i / seg, cx = (q === 0 || q === 3 ? 1 : -1) * (X - r), cz = (q < 2 ? 1 : -1) * (Z - r), c = cos(f), n = [c * cos(a), sin(f), c * sin(a)]; M.v(cx + r * n[0], y0 + y + r * n[1], cz + r * n[2], n[0], n[1], n[2], k / (W - 1), (y + Y) / h); }
  M.red(0, W - 1, filas.length - 1);
  for (const s of tapaAbajo ? [1, -1] : [1]) { const b = M.total; for (const [x, z] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) M.v(x * (X - r), y0 + s * Y, z * (Z - r), 0, s, 0, (x + 1) / 2, (z + 1) / 2); if (s > 0) M.quad(b, b + 1, b + 2, b + 3); else M.quad(b, b + 3, b + 2, b + 1); }
  return derecha(M.geo());
}
/** Tela apoyada: altura h(x, z) sobre un rectángulo, con canto. Para mantas, manteles y alfombras. */
export function tela(w, d, h, { nx = 16, nz = 16, g = 0.012 } = {}) {
  const cara = superficie((u, v) => { const x = (u - 0.5) * w, z = (v - 0.5) * d; const q = h(x, z); return Array.isArray(q) ? q : [x, q, z]; }, nx, nz, { gira: true });
  const M = new Malla(), p = cara.attributes.position, n = cara.attributes.normal, W = nx + 1, borde = []; for (let i = 0; i < nx; i++) borde.push(i); for (let j = 0; j < nz; j++) borde.push(j * W + nx); for (let i = nx; i > 0; i--) borde.push(nz * W + i); for (let j = nz; j > 0; j--) borde.push(j * W);
  for (let k = 0; k < borde.length; k++) { const a = borde[k], b = borde[(k + 1) % borde.length], A = V3().fromBufferAttribute(p, a), B = V3().fromBufferAttribute(p, b), NA = V3().fromBufferAttribute(n, a), NB = V3().fromBufferAttribute(n, b), t = B.clone().sub(A), q = t.cross(NA).normalize(), base = M.total; for (const [P, N, s] of [[A, NA, 0], [B, NB, 0], [B, NB, 1], [A, NA, 1]]) M.v(P.x - N.x * g * s, P.y - N.y * g * s, P.z - N.z * g * s, q.x, q.y, q.z); M.quad(base, base + 3, base + 2, base + 1); }
  return une([cara], [M.geo()]);
}
/* ----------------------------------------------------------------- letras */

/** Letra a mano de un solo trazo, como geometría: vale para nombres pintados en el casco y dibujos de cera. */
export function trazo(pts, ancho = 0.01, { z = 0, grueso = 0.0015, cerrado = false } = {}) {
  const M = new Malla(), P = pts.map(p => [p[0], p[1]]), n = P.length;
  for (let i = 0; i < n; i++) { const a = P[cerrado ? (i - 1 + n) % n : max(0, i - 1)], b = P[cerrado ? (i + 1) % n : min(n - 1, i + 1)], dx = b[0] - a[0], dy = b[1] - a[1], l = hypot(dx, dy) || 1, w = (typeof ancho === 'function' ? ancho(i / (n - 1)) : ancho) / 2; M.v(P[i][0] - dy / l * w, P[i][1] + dx / l * w, z + grueso, 0, 0, 1, 0, i / n); M.v(P[i][0] + dy / l * w, P[i][1] - dx / l * w, z + grueso, 0, 0, 1, 1, i / n); }
  for (let i = 0; i < (cerrado ? n : n - 1); i++) { const a = i * 2, b = ((i + 1) % n) * 2; M.quad(a, a + 1, b + 1, b); }
  return M.geo();
}

/* ------------------------------------------------------------ habitaciones */

/** Sección de una sala abovedada: media anchura W, pared recta hasta h1 y bóveda hasta H. v va de 0 (suelo a la izquierda) a 1. */
export function seccion({ W, h1 = 1.3, H = 2.6, n = 2.3, base = 0 }) {
  const P = [], N = 40; P.push([-W, base]); for (let i = 0; i <= N; i++) { const a = PI / 2 * i / N; P.push([-W * max(0, cos(a)) ** (2 / n), h1 + (H - h1) * sin(a) ** (2 / n)]); }
  const largo = [0]; for (let i = 1; i < P.length; i++) largo.push(largo[i - 1] + hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const T = largo[largo.length - 1];
  const medio = v => { const q = topa(v) * T; let i = 1; while (i < largo.length - 1 && largo[i] < q) i++; const t = (q - largo[i - 1]) / (largo[i] - largo[i - 1] || 1); return [mezcla(P[i - 1][0], P[i][0], t), mezcla(P[i - 1][1], P[i][1], t)]; };
  return { W, h1, H, largo: 2 * T, punto(v) { if (v <= 0.5) return medio(v * 2); const p = medio((1 - v) * 2); return [-p[0], p[1]]; },
    /** v de la pared izquierda a la altura y (la derecha es 1 − v). */ v(y) { let i = 1; while (i < P.length - 1 && P[i][1] < y) i++; const t = topa((y - P[i - 1][1]) / (P[i][1] - P[i - 1][1] || 1)); return mezcla(largo[i - 1], largo[i], t) / T / 2; },
    /** alto del techo en x */ alto(x) { const q = topa(abs(x) / W); return h1 + (H - h1) * max(0, 1 - q ** n) ** (1 / n); } };
}
/** Superficie con normal: f(u, v) → [x, y, z]; la normal mira hacia el punto `hacia(p)` (o al contrario si fuera = true). */
export const conNormal = (f, hacia, fuera = false, eu = 1e-3, ev = 1e-3) => (u, v) => {
  const p = f(u, v), a = f(u + eu, v), b = f(u - eu, v), c = f(u, min(1, v + ev)), d = f(u, max(0, v - ev)), h = hacia(p);
  let n = [(a[1] - b[1]) * (c[2] - d[2]) - (a[2] - b[2]) * (c[1] - d[1]), (a[2] - b[2]) * (c[0] - d[0]) - (a[0] - b[0]) * (c[2] - d[2]), (a[0] - b[0]) * (c[1] - d[1]) - (a[1] - b[1]) * (c[0] - d[0])];
  const q = [h[0] - p[0], h[1] - p[1], h[2] - p[2]]; if (hypot(...n) < 1e-13) n = q; n = unidad(n); if ((n[0] * q[0] + n[1] * q[1] + n[2] * q[2] < 0) !== fuera) n = n.map(x => -x); return { p, n };
};
/** Pared lisa en z = 0 mirando a +Z, con la forma de una sección y un arco de puerta. x a la derecha. Encima de la puerta, los cortes se juntan hacia las esquinas, donde el arco dobla: repartidos por igual, una cuña de pared asomaba dentro del hueco. */
export function tabique(sec, puertas = [], { nx = 14, ny = 5, base = 0, trozos = null } = {}) {
  const M = new Malla(), cortes = [-sec.W, ...puertas.flatMap(p => [p.x - p.ancho / 2, p.x + p.ancho / 2]), sec.W];
  for (let k = 0; k < cortes.length - 1; k++) {
    const a = cortes[k], b = cortes[k + 1], p = k % 2 ? puertas[(k - 1) / 2] : null, n = max(p ? 14 : 2, ceil(nx * (b - a) / (2 * sec.W))), bs = M.total; if (b - a < 1e-3) continue;
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= n; i++) { const x = mezcla(a, b, p ? .5 - .5 * cos(PI * i / n) : i / n), q = p ? topa(abs(x - p.x) / (p.ancho / 2)) : 0, y0 = p ? p.alto - p.curva + p.curva * sqrt(max(0, 1 - q * q)) : base, y = mezcla(y0, max(y0, sec.alto(x)), j / ny); M.v(x, y, 0, 0, 0, 1, x, y); }
    M.red(bs, n, ny);
  }
  void trozos; return M.geo();
}

/** Losa o tabla de suelo: solo la cara de arriba y sus cantos biselados. En XZ, con la cara en y = h. `corte(esquinas, bisel)` puede correr sus cuatro esquinas (x0z0, x1z0, x1z1, x0z1), para acabarla al sesgo contra una pared curva. */
export function losa(x0, x1, z0, z1, h = 0.02, b = 0.006, j = 0.003, corte = null) {
  const M = new Malla(), a = x0 + j, c = x1 - j, d = z0 + j, e = z1 - j; if (c - a < 3 * b || e - d < 3 * b) return M.v(0, 0, 0), M.geo();
  const r = [[a, d], [c, d], [c, e], [a, e]], q = [[a + b, d + b], [c - b, d + b], [c - b, e - b], [a + b, e - b]]; if (corte) { corte(r, 0); corte(q, b); } const base = q.map(([x, z]) => M.v(x, h, z, 0, 1, 0, (x - a) / (c - a), (z - d) / (e - d)));
  M.quad(base[3], base[2], base[1], base[0]);
  [[0, -1], [1, 0], [0, 1], [-1, 0]].forEach(([nx, nz], k) => { const m = (k + 1) % 4, n = [nx * .7, .7, nz * .7], v = [M.v(q[k][0], h, q[k][1], ...n), M.v(q[m][0], h, q[m][1], ...n), M.v(r[m][0], h - b, r[m][1], ...n), M.v(r[k][0], h - b, r[k][1], ...n)]; M.quad(...v); });
  return M.geo();
}
/** El hueco de una pared, algo mayor que la puerta: su canto queda dentro del marco y no asoma. */
export const holgado = a => a && ({ ...a, ancho: a.ancho + .05, alto: a.alto + .025, curva: a.curva + .025 });
/** Tablas verticales de pared, una geometría por tabla, con la forma de la sección y sus arcos de puerta. En z = 0 mirando a +Z. */
export function tablas(sec, puertas = [], { paso = 0.19, g = 0.018, b = 0.006, x0 = -sec.W, x1 = sec.W, y0 = 0, y1 = 9 } = {}) {
  const cortes = [x0, ...puertas.flatMap(p => [p.x - p.ancho / 2, p.x + p.ancho / 2]).filter(x => x > x0 && x < x1), x1], r = [];
  const puerta = x => puertas.find(p => abs(x - p.x) < p.ancho / 2 - 1e-6), abajo = x => { const p = puerta(x); if (!p) return y0; const q = topa(abs(x - p.x) / (p.ancho / 2)); return max(y0, p.alto - p.curva + p.curva * sqrt(1 - q * q)); };
  for (let k = 0; k < cortes.length - 1; k++) {
    const A = cortes[k], B = cortes[k + 1], n = max(1, Math.round((B - A) / paso)), e = 1e-5;
    for (let i = 0; i < n; i++) {
      const a = mezcla(A, B, i / n), c = mezcla(A, B, (i + 1) / n), M = new Malla(), X = [[a, g - b, -.8], [a + b, g, 0], [(a + c) / 2, g, 0], [c - b, g, 0], [c, g - b, .8]];
      const Y = X.map(([x]) => { const q = topa(x, a + e, c - e), lo = abajo(q), hi = min(y1, sec.alto(q)); return [lo, max(lo, hi)]; }); if (max(...Y.map(([l, h]) => h - l)) < .01) continue;
      const f = max(1, Math.ceil(max(...Y.map(([l, h]) => h - l)) / .46 - .02)), F = f + 1; X.forEach(([x, z, nx], m) => { const nz = nx ? .6 : 1; for (let t = 0; t <= f; t++) { const y = mezcla(Y[m][0], Y[m][1], t / f); M.v(x, y, z, nx, 0, nz, x, y); } });
      for (let m = 0; m < 4; m++) for (let t = 0; t < f; t++) { const o = m * F + t; M.quad(o, o + F, o + F + 1, o + 1); } r.push(M.geo());
    }
  }
  return r;
}
/** Matriz que apoya una pieza (con su eje Y) en el punto p mirando hacia n; `gira` la rota sobre ese eje. */
export function orienta(p, n, gira = 0, arriba = [0, 1, 0]) {
  const y = V3(...n).normalize(), z = V3(...arriba); if (abs(z.dot(y)) > .98) z.set(0, 0, 1); const x = z.clone().cross(y).normalize(); z.copy(x).cross(y).normalize();
  return new THREE.Matrix4().makeBasis(x, y, z).setPosition(...p).multiply(new THREE.Matrix4().makeRotationY(gira));
}
/** Como `orienta`, pero para piezas planas dibujadas en XY que miran a +Z (letreros, papeles, chapas). */
export const contra = (p, n, gira = 0) => orienta(p, n).multiply(new THREE.Matrix4().makeRotationX(-PI / 2)).multiply(new THREE.Matrix4().makeRotationZ(gira));

/* ----------------------------------------------------------------- medidas */
export const triangulos = g => (g.index ? g.index.count : g.attributes.position.count) / 3;

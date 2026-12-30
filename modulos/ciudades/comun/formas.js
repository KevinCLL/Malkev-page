// Formas para levantar las ciudades: todo devuelve THREE.BufferGeometry con `position`, `normal` e índice, en metros.
// Sin materiales, sin luces y sin nada al azar que no venga de fuera.
import * as THREE from 'three';

export const TAU = Math.PI * 2;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const mezcla = (a, b, t) => a + (b - a) * t;
export const tope = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const suave = (a, b, x) => { const t = tope((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** Montón de vértices y triángulos que acaba en una geometría. */
export class Bloque {
  constructor() { this.p = []; this.n = []; this.i = []; }
  get nv() { return this.p.length / 3; }
  v(x, y, z, a, b, c) { this.p.push(x, y, z); this.n.push(a, b, c); return this.p.length / 3 - 1; }
  t(a, b, c) { this.i.push(a, b, c); }
  q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setIndex(this.nv > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); return g;
  }
}

const limpia = (g) => { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); if (!g.index) { const n = g.attributes.position.count, a = new Uint32Array(n); for (let i = 0; i < n; i++) a[i] = i; g.setIndex(new THREE.BufferAttribute(a, 1)); } return g; };

/** Matriz a partir de `{x,y,z,rx,ry,rz,e}` (e = escala, número o [x,y,z]). */
export function matriz(en) {
  if (!en) return new THREE.Matrix4(); if (en.isMatrix4) return en; if (en.isVector3) return new THREE.Matrix4().makeTranslation(en.x, en.y, en.z);
  const e = en.e ?? 1, s = Array.isArray(e) ? V(...e) : V(e, e, e);
  return new THREE.Matrix4().compose(V(en.x || 0, en.y || 0, en.z || 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(en.rx || 0, en.ry || 0, en.rz || 0, 'YXZ')), s);
}
/** Copia colocada. Si la matriz da la vuelta a la pieza (escala negativa), también se la da a los triángulos. */
export function mover(g, en) { const m = matriz(en), c = g.clone().applyMatrix4(m); if (m.determinant() < 0) { const a = c.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t; } } return c; }

/** Junta varias piezas en una. Acepta geometrías, pares [geometría, dónde] y listas de cualquiera de las dos cosas. */
export function unir(...lista) {
  const pares = [], mete = (x) => { if (!x) return; if (x.isBufferGeometry) pares.push(x); else if (Array.isArray(x)) { if (x.length === 2 && x[0]?.isBufferGeometry && x[1] && !x[1].isBufferGeometry && !Array.isArray(x[1])) pares.push(mover(x[0], x[1])); else x.forEach(mete); } }; mete(lista);
  let nv = 0, ni = 0; for (const g of pares) { nv += g.attributes.position.count; ni += g.index.count; }
  const p = new Float32Array(nv * 3), n = new Float32Array(nv * 3), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let a = 0, b = 0;
  for (const g of pares) { p.set(g.attributes.position.array, a * 3); n.set(g.attributes.normal.array, a * 3); const s = g.index.array; for (let k = 0; k < s.length; k++) idx[b + k] = s[k] + a; a += g.attributes.position.count; b += s.length; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); return g;
}

/** Reparte los triángulos en dos geometrías según `cual(centro, normal)`. */
export function partir(g, cual) {
  const p = g.attributes.position, n = g.attributes.normal, I = g.index.array, c = V(), m = V(), sal = [[], []];
  for (let k = 0; k < I.length; k += 3) { c.set(0, 0, 0); m.set(0, 0, 0); for (let j = 0; j < 3; j++) { const i = I[k + j]; c.x += p.getX(i) / 3; c.y += p.getY(i) / 3; c.z += p.getZ(i) / 3; m.x += n.getX(i) / 3; m.y += n.getY(i) / 3; m.z += n.getZ(i) / 3; } sal[cual(c, m) ? 0 : 1].push(I[k], I[k + 1], I[k + 2]); }
  return sal.map((lista) => { const mapa = new Map(), b = new Bloque(); for (const i of lista) { let j = mapa.get(i); if (j === undefined) { j = b.v(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i)); mapa.set(i, j); } b.i.push(j); } return b.geo(); });
}

/** Normales de una línea [[a, b], …] con aristas vivas donde dobla más de `pliegue`. Devuelve puntos repetidos en las aristas. */
function perfilado(pts, pliegue, cerrado) {
  const n = pts.length, seg = [], m = cerrado ? n : n - 1; for (let i = 0; i < m; i++) { const a = pts[i], b = pts[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; seg.push([dy / l, -dx / l]); }
  const cos = Math.cos(pliegue), fila = [], tramo = [];
  for (let i = 0; i < m; i++) {
    const ant = cerrado || i > 0 ? seg[(i - 1 + m) % m] : null, sig = cerrado || i < m - 1 ? seg[(i + 1) % m] : null, s = seg[i];
    const med = (o) => { if (!o || o[0] * s[0] + o[1] * s[1] < cos) return s; const x = o[0] + s[0], y = o[1] + s[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
    // donde la línea dobla suave, el vértice es el mismo para los dos tramos: con uno basta
    const a = pts[i], b = pts[(i + 1) % n], na = med(ant), nb = med(sig), u = tramo[i - 1]?.[1], w = tramo[0]?.[0], igual = (k, q) => k !== undefined && Math.abs(fila[k][2] - q[0]) + Math.abs(fila[k][3] - q[1]) < 1e-6; let x, y;
    if (i > 0 && igual(u, na)) x = u; else { x = fila.length; fila.push([a[0], a[1], ...na]); }
    if (cerrado && i === m - 1 && i > 0 && igual(w, nb)) y = w; else { y = fila.length; fila.push([b[0], b[1], ...nb]); } tramo.push([x, y]);
  }
  return { fila, tramo };
}

/** Pieza de torno: perfil [[radio, y], …] de abajo arriba (la cara buena queda fuera). */
export function torno(perfil, n = 24, { pliegue = 0.6, desde = 0, hasta = TAU, tapas = false } = {}) {
  const { fila, tramo } = perfilado(perfil, pliegue, false), b = new Bloque(), entero = hasta - desde > TAU - 1e-4, m = entero ? n : n + 1;
  const base = [], solo = []; for (let [r, y, nx, ny] of fila) { const uno = r < 1e-5 && (Math.abs(ny) > 0.995 || (pliegue >= 0.9 && Math.abs(ny) > 0.3)); if (uno) { nx = 0; ny = Math.sign(ny); } base.push(b.nv); solo.push(uno); for (let k = 0; k < (uno ? 1 : m); k++) { const a = desde + (hasta - desde) * k / n, c = Math.cos(a), s = Math.sin(a); b.v(r * c, y, r * s, nx * c, ny, nx * s); } }
  const id = (i, k) => base[i] + (solo[i] ? 0 : k);
  for (const [i, j] of tramo) for (let k = 0; k < n; k++) { const k1 = entero ? (k + 1) % n : k + 1, A = id(i, k), B = id(j, k), C = id(j, k1), D = id(i, k1); if (fila[j][0] > 1e-5) b.t(A, B, C); if (fila[i][0] > 1e-5) b.t(A, C, D); }
  if (tapas && !entero) for (const [a, s] of [[desde, 1], [hasta, -1]]) { const c = Math.cos(a), z = Math.sin(a), nx = z * s, nz = -c * s, forma = perfil.map((q) => new THREE.Vector2(q[0], q[1])), tri = THREE.ShapeUtils.triangulateShape(forma, []), o = b.nv; for (const q of perfil) b.v(q[0] * c, q[1], q[0] * z, nx, 0, nz); const dir = THREE.ShapeUtils.area(forma) > 0 ? 1 : -1; for (const [x, y, w] of tri) (dir * s > 0 ? b.t(o + x, o + y, o + w) : b.t(o + x, o + w, o + y)); }
  return tapas ? derecha(b.geo()) : b.geo();
}

/** Disco o corona plana mirando hacia arriba (o hacia abajo con `abajo`). */
export const disco = (r, n = 32, { dentro = 0, y = 0, abajo = false, desde = 0, hasta = TAU } = {}) => torno(abajo ? [[dentro, y], [r, y]] : [[r, y], [dentro, y]], n, { desde, hasta });

/** Curva suave por unos puntos: n tramos. */
export const curva = (pts, n = 24, cerrada = false, tension = 0.5) => new THREE.CatmullRomCurve3(pts, cerrada, 'catmullrom', tension).getPoints(n);
/** Cuerda colgada entre dos puntos, con `cae` metros de panza. */
export const colgada = (a, b, cae, n = 14) => { const s = []; for (let i = 0; i <= n; i++) { const t = i / n, p = a.clone().lerp(b, t); p.y -= cae * 4 * t * (1 - t); s.push(p); } return s; };

/** Tubo por una lista de puntos. `r` puede ser función (t, i). `aplana` achata el alto de la sección. */
export function tubo(pts, r, lados = 6, { tapas = true, cerrado = false, aplana = 1, arriba = null } = {}) {
  const b = new Bloque(), n = pts.length, T = V(), U = V(), W = V(), rad = typeof r === 'function' ? r : () => r;
  const tan = (i) => { const a = pts[cerrado ? (i - 1 + n) % n : Math.max(0, i - 1)], c = pts[cerrado ? (i + 1) % n : Math.min(n - 1, i + 1)]; return T.subVectors(c, a).normalize(); };
  tan(0); if (arriba) U.copy(arriba); else U.set(Math.abs(T.y) > 0.9 ? 1 : 0, Math.abs(T.y) > 0.9 ? 0 : 1, 0); const P = V();
  for (let i = 0; i < n; i++) {
    tan(i); U.addScaledVector(T, -U.dot(T)).normalize(); W.crossVectors(T, U); const R = rad(n > 1 ? i / (n - 1) : 0, i), r1 = rad(Math.min(1, (i + 0.5) / (n - 1)), i + 0.5), r0 = rad(Math.max(0, (i - 0.5) / (n - 1)), i - 0.5), largo = pts[Math.min(n - 1, i + 1)].distanceTo(pts[Math.max(0, i - 1)]) / 2 || 1, inc = -(r1 - r0) / largo;
    for (let k = 0; k < lados; k++) { const a = k / lados * TAU, c = Math.cos(a), s = Math.sin(a); P.copy(W).multiplyScalar(c).addScaledVector(U, s / aplana).addScaledVector(T, inc).normalize(); b.v(pts[i].x + W.x * c * R + U.x * s * R * aplana, pts[i].y + W.y * c * R + U.y * s * R * aplana, pts[i].z + W.z * c * R + U.z * s * R * aplana, P.x, P.y, P.z); }
  }
  const m = cerrado ? n : n - 1; for (let i = 0; i < m; i++) for (let k = 0; k < lados; k++) { const k1 = (k + 1) % lados, j = (i + 1) % n; b.q(i * lados + k, i * lados + k1, j * lados + k1, j * lados + k); }
  if (tapas && !cerrado) for (const [i, s] of [[0, -1], [n - 1, 1]]) { if (rad(i / (n - 1), i) < 1e-4) continue; tan(i).multiplyScalar(s); const o = b.nv; for (let k = 0; k < lados; k++) b.v(b.p[(i * lados + k) * 3], b.p[(i * lados + k) * 3 + 1], b.p[(i * lados + k) * 3 + 2], T.x, T.y, T.z); for (let k = 1; k < lados - 1; k++) s > 0 ? b.t(o, o + k, o + k + 1) : b.t(o, o + k + 1, o + k); }
  return derecha(b.geo());
}

/** Barrido de una sección cerrada [[ancho, alto], …] (contraria a las agujas vista desde donde se viene) por un camino, siempre con el suelo a nivel. */
export function barrido(seccion, pts, { pliegue = 0.6, tapas = true, gira = null, escala = null } = {}) {
  if (THREE.ShapeUtils.area(seccion.map((q) => new THREE.Vector2(q[0], q[1]))) < 0) seccion = seccion.slice().reverse();
  const { fila, tramo } = perfilado(seccion, pliegue, true), b = new Bloque(), n = pts.length, m = fila.length, T = V(), W = V(), U = V(0, 1, 0), N = V();
  for (let i = 0; i < n; i++) {
    T.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]); const plano = V(T.x, 0, T.z).normalize(); W.set(-plano.z, 0, plano.x); const arr = V().crossVectors(W, T.normalize()).normalize(); if (arr.y < 0) arr.negate(); const g = gira ? gira(i / (n - 1)) : 0, w = W.clone().multiplyScalar(Math.cos(g)).addScaledVector(arr, Math.sin(g)), u = arr.clone().multiplyScalar(Math.cos(g)).addScaledVector(W, -Math.sin(g)), e = escala ? escala(i / (n - 1)) : 1;
    for (const [x, y, nx, ny] of fila) { N.copy(w).multiplyScalar(nx).addScaledVector(u, ny); b.v(pts[i].x + (w.x * x + u.x * y) * e, pts[i].y + (w.y * x + u.y * y) * e, pts[i].z + (w.z * x + u.z * y) * e, N.x, N.y, N.z); }
  }
  for (let i = 0; i < n - 1; i++) for (const [j, k] of tramo) b.q(i * m + j, (i + 1) * m + j, (i + 1) * m + k, i * m + k);
  if (tapas) { const forma = seccion.map((q) => new THREE.Vector2(q[0], q[1])), tri = THREE.ShapeUtils.triangulateShape(forma, []); for (const [i, s] of [[0, -1], [n - 1, 1]]) { T.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize().multiplyScalar(s); const o = b.nv; for (let k = 0; k < seccion.length; k++) { const q = tramo[k][0]; b.v(b.p[(i * m + q) * 3], b.p[(i * m + q) * 3 + 1], b.p[(i * m + q) * 3 + 2], T.x, T.y, T.z); } for (const [x, y, w] of tri) s < 0 ? b.t(o + x, o + y, o + w) : b.t(o + x, o + w, o + y); } }
  return derecha(b.geo());
}

/** Endereza los triángulos que miren al revés de sus normales. */
export function derecha(g) {
  const p = g.attributes.position, n = g.attributes.normal, I = g.index.array, a = V(), b = V(), c = V(), m = V();
  for (let k = 0; k < I.length; k += 3) { const [i, j, l] = [I[k], I[k + 1], I[k + 2]]; a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, j).sub(a); c.fromBufferAttribute(p, l).sub(a); b.cross(c); m.set(n.getX(i) + n.getX(j) + n.getX(l), n.getY(i) + n.getY(j) + n.getY(l), n.getZ(i) + n.getZ(j) + n.getZ(l)); if (b.dot(m) < 0) { I[k + 1] = l; I[k + 2] = j; } }
  return g;
}

/** Caja con las aristas matadas (b metros de chaflán). El origen, en el centro de la base si `apoyada`. */
export function caja(w, h, d, bisel = 0, apoyada = false) {
  const B = new Bloque(), X = w / 2, Y = h / 2, Z = d / 2, oy = apoyada ? Y : 0, c = Math.min(bisel, X * 0.98, Y * 0.98, Z * 0.98), ejes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], M = [X, Y, Z], id = {};
  const esquina = (e, sx, sy, sz) => { const s = [sx, sy, sz], p = s.map((q, k) => q * (k === e ? M[k] : M[k] - c)), n = ejes[e].map((q, k) => q * s[k]); return (id[`${e}${sx}${sy}${sz}`] = B.v(p[0], p[1] + oy, p[2], ...n)); };
  for (let e = 0; e < 3; e++) for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) esquina(e, sx, sy, sz);
  const I = (e, s) => id[`${e}${s[0]}${s[1]}${s[2]}`];
  for (let e = 0; e < 3; e++) for (const s of [-1, 1]) { const u = (e + 1) % 3, v = (e + 2) % 3, q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const r = [0, 0, 0]; r[e] = s; r[u] = a; r[v] = b; return I(e, r); }); B.q(...q); }
  if (c > 0) { for (let e = 0; e < 3; e++) { const u = (e + 1) % 3, v = (e + 2) % 3; for (const a of [-1, 1]) for (const b of [-1, 1]) { const s = (k) => { const r = [0, 0, 0]; r[e] = k; r[u] = a; r[v] = b; return r; }; B.q(I(u, s(-1)), I(u, s(1)), I(v, s(1)), I(v, s(-1))); } } for (const a of [-1, 1]) for (const b of [-1, 1]) for (const s of [-1, 1]) B.t(I(0, [a, b, s]), I(1, [a, b, s]), I(2, [a, b, s])); }
  return derecha(B.geo());
}

/** Prisma: contorno en planta [[x, z], …] levantado `alto`, con el canto de arriba matado. */
export function prisma(contorno, alto, { y = 0, bisel = 0, huecos = [], fondo = true, pliegue = 0.6 } = {}) {
  const B = new Bloque(), vuelta = (c, dir) => { const a = THREE.ShapeUtils.area(c.map((q) => new THREE.Vector2(q[0], q[1]))); return a * dir < 0 ? c.slice().reverse() : c; };
  const ext = vuelta(contorno, 1), hh = huecos.map((h) => vuelta(h, -1));
  const mete = (c, d) => c.map((q, i) => { const a = c[(i - 1 + c.length) % c.length], b = c[(i + 1) % c.length], n1 = [q[1] - a[1], a[0] - q[0]], n2 = [b[1] - q[1], q[0] - b[0]], l1 = Math.hypot(...n1) || 1, l2 = Math.hypot(...n2) || 1, m = [n1[0] / l1 + n2[0] / l2, n1[1] / l1 + n2[1] / l2], l = Math.hypot(...m) || 1, co = Math.max(0.35, (m[0] * n1[0] / l1 + m[1] * n1[1] / l1) / l); return [q[0] - m[0] / l * d / co, q[1] - m[1] / l * d / co]; });
  for (const c of [ext, ...hh]) { const { fila, tramo } = perfilado(c, pliegue, true), arr = mete(c, bisel), base = B.nv; for (const [x, z, nx, nz] of fila) { B.v(x, y, z, nx, 0, nz); B.v(x, y + alto - bisel, z, nx, 0, nz); } for (const [i, j] of tramo) B.q(base + i * 2, base + i * 2 + 1, base + j * 2 + 1, base + j * 2); if (bisel > 0) { const o = B.nv; tramo.forEach(([i, j], k) => { const a = arr[k], b = arr[(k + 1) % c.length], f = fila[i], g = fila[j]; const s = Math.SQRT1_2; B.v(f[0], y + alto - bisel, f[1], f[2] * s, s, f[3] * s); B.v(a[0], y + alto, a[1], f[2] * 0.2, 0.98, f[3] * 0.2); B.v(b[0], y + alto, b[1], g[2] * 0.2, 0.98, g[3] * 0.2); B.v(g[0], y + alto - bisel, g[1], g[2] * s, s, g[3] * s); }); for (let k = 0; k < tramo.length; k++) B.q(o + k * 4, o + k * 4 + 1, o + k * 4 + 2, o + k * 4 + 3); } }
  const tapa = (yy, ny, d) => { const e = d ? mete(ext, d) : ext, h = hh.map((c) => (d ? mete(c, d) : c)), aV = (c) => c.map((q) => new THREE.Vector2(q[0], q[1])), tri = THREE.ShapeUtils.triangulateShape(aV(e), h.map(aV)), todos = [...e, ...h.flat()], o = B.nv; for (const q of todos) B.v(q[0], yy, q[1], 0, ny, 0); for (const [a, b, c] of tri) B.t(o + a, o + b, o + c); };
  tapa(y + alto, 1, bisel); if (fondo) tapa(y, -1, 0); return derecha(B.geo());
}

/** Superficie de rejilla: f(u, v) con u y v de 0 a 1. Las normales salen de la propia superficie. */
export function rejilla(nu, nv, f, { cierraU = false, cierraV = false, alReves = false } = {}) {
  const mu = cierraU ? nu : nu + 1, mv = cierraV ? nv : nv + 1, P = []; for (let j = 0; j < mv; j++) for (let i = 0; i < mu; i++) P.push(f(i / nu, j / nv));
  const at = (i, j) => P[(cierraV ? (j + mv) % mv : tope(j, 0, mv - 1)) * mu + (cierraU ? (i + mu) % mu : tope(i, 0, mu - 1))], b = new Bloque(), A = V(), C = V();
  for (let j = 0; j < mv; j++) for (let i = 0; i < mu; i++) { A.subVectors(at(i + 1, j), at(i - 1, j)); C.subVectors(at(i, j + 1), at(i, j - 1)); if (A.lengthSq() < 1e-12) A.subVectors(at(i + 1, j + (j < mv / 2 ? 1 : -1)), at(i - 1, j + (j < mv / 2 ? 1 : -1))); if (C.lengthSq() < 1e-12) C.set(0, 1, 0); A.cross(C).normalize(); if (!Number.isFinite(A.x) || A.lengthSq() < 0.5) A.set(0, 1, 0); if (alReves) A.negate(); const p = at(i, j); b.v(p.x, p.y, p.z, A.x, A.y, A.z); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const i1 = (i + 1) % mu, j1 = (j + 1) % mv, q = [j * mu + i, j * mu + i1, j1 * mu + i1, j1 * mu + i]; alReves ? b.q(q[0], q[3], q[2], q[1]) : b.q(...q); }
  return b.geo();
}

/** Elipsoide completo. */
export function bola(rx, ry = rx, rz = rx, n = 14, m = 8) { const g = limpia(new THREE.SphereGeometry(1, n, m)), p = g.attributes.position.array, q = g.attributes.normal.array; for (let i = 0; i < p.length; i += 3) { const x = q[i] / rx, y = q[i + 1] / ry, z = q[i + 2] / rz, l = Math.hypot(x, y, z) || 1; p[i] *= rx; p[i + 1] *= ry; p[i + 2] *= rz; q[i] = x / l; q[i + 1] = y / l; q[i + 2] = z / l; } return g; }
/** Casquete de esfera con el polo arriba, abierto `alfa` radianes. */
export const casquete = (r, alfa = 1.2, n = 14, m = 4) => { const g = torno(Array.from({ length: m + 1 }, (_, i) => { const a = alfa * (1 - i / m); return [r * Math.sin(a), r * Math.cos(a)]; }), n, { pliegue: 3 }), p = g.attributes.position.array, q = g.attributes.normal.array; for (let i = 0; i < p.length; i++) q[i] = p[i] / r; return g; };
/** Un perfil de torno sin esquinas: la curva suave que pasa por sus puntos, en `n` tramos. */
export const suavizado = (perfil, n = 12) => new THREE.CatmullRomCurve3(perfil.map(([r, y]) => V(r, y, 0)), false, 'centripetal').getSpacedPoints(n).map((p) => [Math.max(0, p.x), p.y]);
/** Casquete de radio 1 con los puntos repartidos por igual, cada `paso` radianes: más en los anillos anchos y menos cerca del polo. Sale más redondo que `casquete` con los mismos triángulos. */
export function gota(alfa = 1.2, paso = 0.33) {
  const m = Math.max(2, Math.round(alfa / paso)), b = new Bloque(), an = []; b.v(0, 1, 0, 0, 1, 0);
  for (let i = 1; i <= m; i++) { const f = alfa * i / m, n = Math.max(5, Math.round(TAU * Math.sin(f) / paso)), g = i * 1.7, o = b.nv; for (let k = 0; k < n; k++) { const a = g + k / n * TAU, x = Math.sin(f) * Math.cos(a), y = Math.cos(f), z = Math.sin(f) * Math.sin(a); b.v(x, y, z, x, y, z); } an.push([o, n, g]); }
  for (let k = 0; k < an[0][1]; k++) b.t(0, 1 + k, 1 + (k + 1) % an[0][1]);
  // entre dos anillos con distinto número de puntos se avanza por el que vaya más atrás
  for (let q = 1; q < m; q++) { const [oa, na, ga] = an[q - 1], [ob, nb, gb] = an[q], j0 = Math.round((ga - gb) / TAU * nb), J = (j) => ob + (((j0 + j) % nb) + nb) % nb; for (let i = 0, j = 0; i < na || j < nb;) { const deA = i < na && (j >= nb || ga + (i + 0.5) / na * TAU <= gb + (j0 + j + 0.5) / nb * TAU); if (deA) { b.t(oa + i % na, oa + (i + 1) % na, J(j)); i++; } else { b.t(oa + i % na, J(j + 1), J(j)); j++; } } }
  if (alfa > 3) { const [o, n] = an[m - 1], p = b.nv; b.v(0, -1, 0, 0, -1, 0); for (let k = 0; k < n; k++) b.t(p, o + k, o + (k + 1) % n); }   // la bola entera se cierra también por detrás
  return derecha(b.geo());
}
/** Cápsula vertical, con la base en y = 0. */
export const capsula = (r, alto, n = 12, m = 4) => { const p = []; for (let i = 0; i <= m; i++) { const a = -Math.PI / 2 + i / m * Math.PI / 2; p.push([r * Math.cos(a), r + r * Math.sin(a)]); } for (let i = 0; i <= m; i++) { const a = i / m * Math.PI / 2; p.push([r * Math.cos(a), alto - r + r * Math.sin(a)]); } return torno(p, n, { pliegue: 3 }); };
/** Aro. */
export const aro = (R, r, n = 32, m = 8, { aplana = 1, desde = 0, hasta = TAU } = {}) => { const c = hasta - desde > TAU - 1e-4, pts = []; for (let i = 0; i < (c ? n : n + 1); i++) { const a = desde + (hasta - desde) * i / n; pts.push(V(Math.cos(a) * R, 0, Math.sin(a) * R)); } return tubo(pts, r, m, { cerrado: c, aplana, arriba: V(0, 1, 0) }); };

/** Pone la pieza mirando con su eje Y hacia `dir`, en `p`. */
export const hacia = (g, p, dir, e = 1) => { const m = new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir.clone().normalize()), V(e, e, e)); return g.clone().applyMatrix4(m); };

/* ------------------------------------------------------------------ moldes de espuma: superficies a partir de una distancia */

export const sm = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
export const sM = (a, b, k) => -sm(-a, -b, k);

/**
 * Malla la superficie sdf(x,y,z) = 0 dentro de una caja, con cuadros de `paso` metros. Las normales salen de la propia distancia.
 * Primero mira bloques de 4×4×4 y se salta los que quedan lejos de la superficie.
 */
export function moldear(sdf, [x0, y0, z0], [x1, y1, z1], paso, { afina = 2, ciego = 0.62 } = {}) {
  const nx = Math.ceil((x1 - x0) / paso) + 1, ny = Math.ceil((y1 - y0) / paso) + 1, nz = Math.ceil((z1 - z0) / paso) + 1, val = new Float32Array(nx * ny * nz), at = (i, j, k) => i + nx * (j + ny * k), B = 4, lejos = paso * B * 0.5 * Math.sqrt(3);
  for (let K = 0; K < nz; K += B) for (let J = 0; J < ny; J += B) for (let I = 0; I < nx; I += B) {
    const c = sdf(x0 + (I + 1.5) * paso, y0 + (J + 1.5) * paso, z0 + (K + 1.5) * paso), k1 = Math.min(nz, K + B), j1 = Math.min(ny, J + B), i1 = Math.min(nx, I + B), salta = Math.abs(c) * ciego > lejos;
    for (let k = K; k < k1; k++) for (let j = J; j < j1; j++) for (let i = I; i < i1; i++) val[at(i, j, k)] = salta ? c : sdf(x0 + i * paso, y0 + j * paso, z0 + k * paso);
  }
  const cel = new Int32Array(nx * ny * nz).fill(-1), b = new Bloque(), e = paso * 0.06, ar = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]], w = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let sg = 0; for (let c = 0; c < 8; c++) { w[c] = val[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]; if (w[c] < 0) sg |= 1 << c; } if (sg === 0 || sg === 255) continue;
    let X = 0, Y = 0, Z = 0, m = 0; for (const [a, c] of ar) if ((w[a] < 0) !== (w[c] < 0)) { const t = w[a] / (w[a] - w[c]); X += (a & 1) + ((c & 1) - (a & 1)) * t; Y += ((a >> 1) & 1) + (((c >> 1) & 1) - ((a >> 1) & 1)) * t; Z += (a >> 2) + ((c >> 2) - (a >> 2)) * t; m++; }
    let x = x0 + (i + X / m) * paso, y = y0 + (j + Y / m) * paso, z = z0 + (k + Z / m) * paso, gx = 0, gy = 1, gz = 0;
    for (let v = 0; v < afina; v++) { const p = sdf(x + e, y - e, z - e), q = sdf(x - e, y - e, z + e), r = sdf(x - e, y + e, z - e), s = sdf(x + e, y + e, z + e); gx = p - q - r + s; gy = -p - q + r + s; gz = -p + q - r + s; const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l; if (v < afina - 1) { const d = tope((p + q + r + s) / 4, -paso * 0.4, paso * 0.4); x -= gx * d; y -= gy * d; z -= gz * d; } }
    cel[at(i, j, k)] = b.v(x, y, z, gx, gy, gz);
  }
  const cara = (a, c, d, f, s) => { if (a < 0 || c < 0 || d < 0 || f < 0) return; s ? b.q(a, c, d, f) : b.q(f, d, c, a); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const v = val[at(i, j, k)] < 0;
    if (v !== val[at(i + 1, j, k)] < 0) cara(cel[at(i, j - 1, k - 1)], cel[at(i, j, k - 1)], cel[at(i, j, k)], cel[at(i, j - 1, k)], v);
    if (v !== val[at(i, j + 1, k)] < 0) cara(cel[at(i - 1, j, k - 1)], cel[at(i - 1, j, k)], cel[at(i, j, k)], cel[at(i, j, k - 1)], v);
    if (v !== val[at(i, j, k + 1)] < 0) cara(cel[at(i - 1, j - 1, k)], cel[at(i, j - 1, k)], cel[at(i, j, k)], cel[at(i - 1, j, k)], v);
  }
  return b.geo();
}

/** Racimo de bolas [[x, y, z, r], …] fundidas con `k`: devuelve su distancia, con las bolas repartidas por casillas para no mirarlas todas. */
export function racimo(bolas, k = 0.2, casilla = 2) {
  const mapa = new Map(), cl = (i, j, l) => (i + 512) * 1048576 + (j + 512) * 1024 + (l + 512), R = Math.max(0, ...bolas.map((b) => b[3])), al = R + casilla; bolas.forEach((b) => { const n = Math.ceil((b[3] + casilla * 0.75 + k) / casilla), c = [0, 1, 2].map((e) => Math.floor(b[e] / casilla)); for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) for (let l = -n; l <= n; l++) { const q = cl(c[0] + i, c[1] + j, c[2] + l); let s = mapa.get(q); if (!s) mapa.set(q, (s = [])); s.push(b); } });
  return (x, y, z) => { const s = mapa.get(cl(Math.floor(x / casilla), Math.floor(y / casilla), Math.floor(z / casilla))); if (!s) return al; let d = 1e3; for (const b of s) { const q = Math.hypot(x - b[0], y - b[1], z - b[2]) - b[3]; d = d > 999 ? q : sm(d, q, k); } return Math.min(d, al); };
}

/** Distancia (aproximada) a una bóveda: cilindro de radio R hasta y0 y, encima, media elipse de alto H. */
export const boveda = (R, H, y0) => (x, y, z) => { const p = Math.hypot(x, z), v = Math.max(y - y0, 0); if (v <= 0) return p - R; const a = p / R, c = v / H, k0 = Math.hypot(a, c), k1 = Math.hypot(a / R, c / H) || 1e-6; return k0 * (k0 - 1) / k1; };

/** Hueco de puerta con arco de medio punto. Se mide en su propio sistema: x a los lados, y arriba, z a través. Devuelve la distancia en el plano. */
export const vano = (ancho, alto) => (x, y) => { const r = ancho / 2, h = alto - r; return y > h ? Math.hypot(x, y - h) - r : Math.max(Math.abs(x) - r, -y - 4); };

/** Retuerce una geometría con f(V) → V y rehace sus normales. Para que dos cosas hechas con el mismo molde no se parezcan. */
export function deformar(g, f) {
  if (!f || !g) return g; const c = g.clone(), P = c.attributes.position, N = c.attributes.normal, p = V(), n = V(), a = V(), b = V(), q = V(), r = V(), u = V(), w = V(), e = 0.004;
  for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); n.fromBufferAttribute(N, i); a.set(Math.abs(n.y) > 0.9 ? 1 : 0, Math.abs(n.y) > 0.9 ? 0 : 1, 0).cross(n).normalize(); b.crossVectors(n, a); q.copy(f(u.copy(p).addScaledVector(a, e))); q.sub(f(u.copy(p).addScaledVector(a, -e))); r.copy(f(u.copy(p).addScaledVector(b, e))); r.sub(f(u.copy(p).addScaledVector(b, -e))); w.crossVectors(q, r).normalize(); if (!(w.lengthSq() > 0.5)) w.copy(n); const s = f(u.copy(p)); P.setXYZ(i, s.x, s.y, s.z); N.setXYZ(i, w.x, w.y, w.z); }
  c.boundingBox = c.boundingSphere = null; return c;
}

/** Una lente sobre cualquier superficie: `f(x, y)` da el punto, con x e y dentro del círculo de radio 1. Los puntos van repartidos, sin una aguja en el centro que brille como un cristal rajado. */
export function lente(f, paso = 0.27) {
  const g = gota(1.35, paso), p = g.attributes.position.array, q = g.attributes.normal.array, E = 1.01 / Math.sin(1.35), e = 0.02, A = V(), B = V(); for (let i = 0; i < p.length; i += 3) { const x = p[i] * E, y = p[i + 2] * E, c = f(x, y); A.copy(f(x, y + e)).sub(f(x, y - e)).cross(B.copy(f(x + e, y)).sub(f(x - e, y))).normalize(); p[i] = c.x; p[i + 1] = c.y; p[i + 2] = c.z; q[i] = A.x; q[i + 1] = A.y; q[i + 2] = A.z; }
  return derecha(g);
}

/**
 * Piel de revolución con agujeros redondos. `perfil` [[radio, y], …] de abajo arriba; `huecos` [{ az, y, r, alto }]: centro (a esa altura) y radios medidos sobre la piel.
 * Devuelve { geo, punto(az, s), cercos }: cada cerco trae los puntos de su borde y `vidrio(bulto)`, la lente que lo tapa. `dentro`: la cara buena mira al eje.
 */
export function cascara(perfil, { n = 64, paso = 0.35, huecos = [], dentro = false } = {}) {
  const L = [0]; for (let i = 1; i < perfil.length; i++) L.push(L[i - 1] + Math.hypot(perfil[i][0] - perfil[i - 1][0], perfil[i][1] - perfil[i - 1][1])); const tot = L[L.length - 1], m = Math.max(2, Math.round(tot / paso));
  const en = (s) => { s = tope(s, 0, tot); let k = 1; while (k < L.length - 1 && L[k] < s) k++; const t = (s - L[k - 1]) / (L[k] - L[k - 1] || 1); return [mezcla(perfil[k - 1][0], perfil[k][0], t), mezcla(perfil[k - 1][1], perfil[k][1], t)]; }, punto = (a, s) => { const [r, y] = en(s); return V(Math.cos(a) * r, y, Math.sin(a) * r); }, deY = (y) => { for (let k = 1; k < perfil.length; k++) { const a = perfil[k - 1][1], b = perfil[k][1]; if ((y - a) * (y - b) <= 0 && a !== b) return L[k - 1] + (L[k] - L[k - 1]) * (y - a) / (b - a); } return tot / 2; };
  const normal = (a, s) => { const e = 0.01, p = punto(a + 0.01, s).sub(punto(a - 0.01, s)), q = punto(a, Math.min(tot, s + e)).sub(punto(a, Math.max(0, s - e))), v = V().crossVectors(q, p).normalize(); if (!(v.lengthSq() > 0.5)) v.set(0, 1, 0); return dentro ? v.negate() : v; };
  const H = huecos.map((h) => { const s0 = deY(h.y), r0 = Math.max(0.05, en(s0)[0]); return { ...h, s0, r0, ra: h.r, rb: h.alto ?? h.r }; }), dif = (a, b) => ((a - b) % TAU + TAU * 1.5) % TAU - Math.PI, b = new Bloque();
  for (let j = 0; j <= m; j++) for (let i = 0; i < n; i++) { const a = i / n * TAU, s = j / m * tot, p = punto(a, s), N = normal(a, s); b.v(p.x, p.y, p.z, N.x, N.y, N.z); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const i1 = (i + 1) % n, q = [j * n + i, (j + 1) * n + i, (j + 1) * n + i1, j * n + i1]; dentro ? b.q(q[0], q[3], q[2], q[1]) : b.q(...q); }
  // los huecos se cortan después, por su borde: antes se parten las caras que lo cruzan, para que ninguna tape medio ojo de buey
  const corte = (x, y, z) => { const a = Math.atan2(z, x), s = deY(y); let d = 1e3; for (const h of H) { const u = dif(a, h.az) * h.r0 / h.ra, v = (s - h.s0) / h.rb; d = Math.min(d, (Math.hypot(u, v) - 1) * Math.min(h.ra, h.rb)); } return d; }, menor = Math.min(1e3, ...H.map((h) => Math.min(h.ra, h.rb)));
  const sobre = (h, t, ro, sube = 0) => { const a = h.az + Math.cos(t) * ro * h.ra / h.r0, s = h.s0 + Math.sin(t) * ro * h.rb; return punto(a, s).addScaledVector(normal(a, s), sube); };
  let geo = derecha(b.geo()); if (H.length) geo = recorta(afina(geo, Math.min(0.28, menor * 0.4), corte), corte, 0, 9);
  return { geo, punto, normal, deY, cercos: H.map((h) => ({ ...h, centro: punto(h.az, h.s0), normal: normal(h.az, h.s0), borde: (k = 24, ro = 1, sube = 0) => Array.from({ length: k }, (_, i) => sobre(h, i / k * TAU, ro, sube)), vidrio: (bulto = 0.1) => lente((x, y) => { const a = h.az + x * h.ra / h.r0, s = h.s0 + y * h.rb; return punto(a, s).addScaledVector(normal(a, s), bulto * (1 - Math.min(1, x * x + y * y))); }) })) };
}

/**
 * Quita de una pieza lo que queda metido dentro de otros bultos y recoge hasta el borde los vértices que asoman por dentro: menos triángulos, costuras limpias y ninguna mancha de luz.
 * `sd(x, y, z)`: distancia a los demás bultos, negativa dentro. `hondo`: cuánto se deja hundir, para que entre dos bultos facetados no quede rendija.
 */
export function recorta(g, sd, hondo = 0.05, pasos = 6) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array, n = P.length / 3, d = new Float32Array(n), cerca = new Int32Array(n).fill(-1), dist = new Float32Array(n).fill(1e9), sale = new Int32Array(n).fill(-1), idx = [], ord = [];
  let algo = false; for (let i = 0; i < n; i++) { d[i] = sd(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) + hondo; if (d[i] <= 0) algo = true; } if (!algo) return g;
  const usa = (i) => { if (sale[i] < 0) { sale[i] = ord.length; ord.push(i); } return sale[i]; };
  // un triángulo con las tres puntas metidas en bultos distintos puede asomar por el medio: ahí se mira antes de quitarlo
  const asoma = (a, b, c) => { for (const [u, v, w] of [[1 / 3, 1 / 3, 1 / 3], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5]]) if (sd(P[a * 3] * u + P[b * 3] * v + P[c * 3] * w, P[a * 3 + 1] * u + P[b * 3 + 1] * v + P[c * 3 + 1] * w, P[a * 3 + 2] * u + P[b * 3 + 2] * v + P[c * 3 + 2] * w) + hondo > 0) return true; return false; };
  for (let t = 0; t < I.length; t += 3) { const T = [I[t], I[t + 1], I[t + 2]]; if (T.every((i) => d[i] <= 0) && !asoma(...T)) continue; for (const h of T) if (d[h] <= 0) for (const w of T) if (d[w] > 0) { const L = Math.hypot(P[h * 3] - P[w * 3], P[h * 3 + 1] - P[w * 3 + 1], P[h * 3 + 2] - P[w * 3 + 2]); if (L < dist[h]) { dist[h] = L; cerca[h] = w; } } idx.push(...T.map(usa)); }
  if (!idx.length) return null; const p = new Float32Array(ord.length * 3), q = new Float32Array(ord.length * 3);
  ord.forEach((i, k) => { let t = 0; const w = cerca[i]; if (d[i] <= 0 && w >= 0) { let a = 0, b = 1; for (let j = 0; j < pasos; j++) { const m = (a + b) / 2; if (sd(P[w * 3] + (P[i * 3] - P[w * 3]) * m, P[w * 3 + 1] + (P[i * 3 + 1] - P[w * 3 + 1]) * m, P[w * 3 + 2] + (P[i * 3 + 2] - P[w * 3 + 2]) * m) + hondo > 0) a = m; else b = m; } t = 1 - b; } let l = 0; for (let e = 0; e < 3; e++) { p[k * 3 + e] = P[i * 3 + e] + (t ? (P[w * 3 + e] - P[i * 3 + e]) * t : 0); q[k * 3 + e] = N[i * 3 + e] + (t ? (N[w * 3 + e] - N[i * 3 + e]) * t : 0); l += q[k * 3 + e] ** 2; } l = Math.sqrt(l) || 1; for (let e = 0; e < 3; e++) q[k * 3 + e] /= l; });
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.BufferAttribute(q, 3)); o.setIndex(idx); return o;
}

/** Parte por la mitad las aristas más largas que `largo` que pasan cerca de la frontera de `sd` (menos de tres cuartos de su largo), hasta que ninguna lo sea. Dos triángulos vecinos parten la misma arista por el mismo punto, así que no abre rendijas. Se usa antes de `recorta`: sin ella, el corte de un arco sale a cuerdas largas que se meten en el hueco. */
export function afina(g, largo, sd) {
  const P = Array.from(g.attributes.position.array), N = Array.from(g.attributes.normal.array); let I = Array.from(g.index.array);
  for (let vez = 0; vez < 6; vez++) {
    const medio = new Map(), J = [], corta = (a, b) => { const k = a < b ? a * 4194304 + b : b * 4194304 + a; if (medio.has(k)) return medio.get(k); a *= 3; b *= 3; const x = (P[a] + P[b]) / 2, y = (P[a + 1] + P[b + 1]) / 2, z = (P[a + 2] + P[b + 2]) / 2, L = Math.hypot(P[a] - P[b], P[a + 1] - P[b + 1], P[a + 2] - P[b + 2]); let r = -1; if (L > largo && Math.abs(sd(x, y, z)) < L * 0.75) { const nx = N[a] + N[b], ny = N[a + 1] + N[b + 1], nz = N[a + 2] + N[b + 2], l = Math.hypot(nx, ny, nz) || 1; r = P.length / 3; P.push(x, y, z); N.push(nx / l, ny / l, nz / l); } medio.set(k, r); return r; };
    for (let t = 0; t < I.length; t += 3) {
      let [a, b, c] = [I[t], I[t + 1], I[t + 2]], p = corta(a, b), q = corta(b, c), r = corta(c, a); const n = (p >= 0) + (q >= 0) + (r >= 0);
      if (!n) J.push(a, b, c); else if (n === 3) J.push(a, p, r, p, b, q, r, q, c, p, q, r);
      else { while (n === 1 ? p < 0 : r >= 0) [a, b, c, p, q, r] = [b, c, a, q, r, p]; if (n === 1) J.push(a, p, c, p, b, c); else J.push(p, b, q, a, p, q, a, q, c); }
    }
    const igual = J.length === I.length; I = J; if (igual) break;
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); o.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); o.setIndex(I); return o;
}

/** Le da la vuelta a una pieza: la cara buena pasa a ser la de dentro. La cambia en el sitio. */
export function alReves(g) { const I = g.index.array, N = g.attributes.normal.array; for (let i = 0; i < I.length; i += 3) { const k = I[i]; I[i] = I[i + 1]; I[i + 1] = k; } for (let i = 0; i < N.length; i++) N[i] = -N[i]; return g; }

/** Quita los triángulos que quedan enteros dentro de un mismo bulto redondo, sin mover nada: nunca abre una rendija. `cuerpos`: [(x, y, z) => distancia, negativa dentro, …], todos convexos. */
export function sinTapados(g, cuerpos, hondo = 0.03) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array, n = P.length / 3, en = Array.from({ length: n }, (_, i) => { const l = []; cuerpos.forEach((f, k) => { if (f(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]) < -hondo) l.push(k); }); return l; }), sale = new Int32Array(n).fill(-1), b = new Bloque();
  const usa = (i) => { if (sale[i] < 0) sale[i] = b.v(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); return sale[i]; };
  for (let t = 0; t < I.length; t += 3) { const [x, y, z] = [I[t], I[t + 1], I[t + 2]]; if (en[x].some((k) => en[y].includes(k) && en[z].includes(k))) continue; b.t(usa(x), usa(y), usa(z)); } return b.geo();
}

/** Pinta una pieza por vértices: `f(x, y, z)` devuelve '#rrggbb' con las medidas de la propia pieza. El material va en blanco y con `fino` alto, para que no se trocee. */
export function pinta(g, f) { const p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), C = new THREE.Color(); for (let i = 0; i < n; i++) { C.set(f(p.getX(i), p.getY(i), p.getZ(i))); c[i * 3] = C.r; c[i * 3 + 1] = C.g; c[i * 3 + 2] = C.b; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; }

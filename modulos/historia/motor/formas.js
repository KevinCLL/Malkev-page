// formas.js · Geometrías que hacen falta en casi todos los sitios y que Three no trae: planchas con huecos que se curvan, escaleras de caracol, piedras, terrenos.
// Todas devuelven THREE.BufferGeometry con normales, listas para S.pieza. Sin azar propio: reciben el suyo.
import * as THREE from 'three';
import { Bvh } from './bvh.js';

const TAU = Math.PI * 2;
/** Junta listas en una geometría. P y N, números sueltos; I, índices. */
export function deListas(P, N, I) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); if (N) g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I); if (!N) g.computeVertexNormals(); return g; }
/** Una geometría con varias dentro, ya colocadas: [[geometría, Matrix4 | null], …]. */
export function junta(partes) {
  const P = [], N = [], I = []; const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const [g, M] of partes) { if (!g.attributes.normal) g.computeVertexNormals(); const b = P.length / 3, p = g.attributes.position, n = g.attributes.normal, gira = M && M.determinant() < 0; if (M) nm.getNormalMatrix(M); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (M) v.applyMatrix4(M); P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i); if (M) v.applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); } const x = g.index ? g.index.array : Array.from({ length: p.count }, (_, i) => i); for (let i = 0; i < x.length; i += 3) gira ? I.push(b + x[i], b + x[i + 2], b + x[i + 1]) : I.push(b + x[i], b + x[i + 1], b + x[i + 2]); }
  return deListas(P, N, I);
}
/** Parte en trozos de lado `L` como mucho una lista de triángulos planos. P: [x, y, …] de dos en dos. */
function trocea2(P, I, L) {
  const L2 = L * L * 1.0004; for (let r = 0; r < 12; r++) {
    const s = [], m = new Map(); let parte = false; const d = (a, b) => (P[a * 2] - P[b * 2]) ** 2 + (P[a * 2 + 1] - P[b * 2 + 1]) ** 2 > L2, M = (a, b) => { const k = a < b ? a * 1e7 + b : b * 1e7 + a; let i = m.get(k); if (i === undefined) { i = P.length / 2; P.push((P[a * 2] + P[b * 2]) / 2, (P[a * 2 + 1] + P[b * 2 + 1]) / 2); m.set(k, i); } return i; };
    for (let i = 0; i < I.length; i += 3) { const a = I[i], b = I[i + 1], c = I[i + 2], x = d(a, b), y = d(b, c), z = d(c, a), n = x + y + z; if (!n) { s.push(a, b, c); continue; } parte = true; if (n === 3) { const p = M(a, b), q = M(b, c), t = M(c, a); s.push(a, p, t, p, b, q, t, q, c, p, q, t); } else if (n === 1) { if (x) { const p = M(a, b); s.push(a, p, c, p, b, c); } else if (y) { const p = M(b, c); s.push(a, b, p, a, p, c); } else { const p = M(c, a); s.push(a, b, p, p, b, c); } } else if (!z) { const p = M(a, b), q = M(b, c); s.push(p, b, q, a, p, q, a, q, c); } else if (!x) { const p = M(b, c), q = M(c, a); s.push(p, c, q, a, b, p, a, p, q); } else { const p = M(c, a), q = M(a, b); s.push(p, a, q, b, c, p, b, p, q); } }
    I = s; if (!parte) break;
  } return I;
}
/**
 * Una plancha con la forma que se quiera, huecos incluidos, y luego curvada.
 *   forma: THREE.Shape en el plano (x, y) · grueso: hacia −z · fino: lado de los trozos · curva(x, y, z, v): coloca en v el punto (x, y) a la profundidad z (0 = cara de fuera, 1 = cara de dentro)
 */
/** cantos: true, false o una función (p, q) que dice qué bordes lo llevan: un canto enterrado entre dos muros se ve de lado como una raya de puntos. */
export function plancha(forma, { grueso = 0.1, fino = 0.3, curva = null, lados = 12, cantos = true, caras = 3 } = {}) {
  const { shape, holes } = forma.extractPoints(lados), sucio = l => l.length > 1 && l[0].distanceTo(l[l.length - 1]) < 1e-6 ? l.slice(0, -1) : l, C = [sucio(shape), ...holes.map(sucio)]; if (THREE.ShapeUtils.area(C[0]) < 0) C[0].reverse(); for (let i = 1; i < C.length; i++) if (THREE.ShapeUtils.area(C[i]) > 0) C[i].reverse();
  const parte = l => { const s = []; l.forEach((a, i) => { const b = l[(i + 1) % l.length], n = Math.max(1, Math.ceil(a.distanceTo(b) / fino - 1e-4)); for (let k = 0; k < n; k++) s.push(new THREE.Vector2(a.x + (b.x - a.x) * k / n, a.y + (b.y - a.y) * k / n)); }); return s; }, B = C.map(parte);
  const T = THREE.ShapeUtils.triangulateShape(B[0], B.slice(1)), Q = []; for (const l of B) for (const p of l) Q.push(p.x, p.y); const I = trocea2(Q, T.flat(), fino), v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), P = [], N = [], X = [];
  const pon = curva || ((x, y, z, s) => s.set(x, y, -z * grueso)), e = 1e-3, nor0 = (x, y, z) => { pon(x + e, y, z, a); pon(x - e, y, z, b); a.sub(b); pon(x, y + e, z, c); pon(x, y - e, z, b); c.sub(b); return a.cross(c).normalize(); };
  let signo = 1; { const i = I[0] * 2, x = (Q[i] + Q[I[1] * 2] + Q[I[2] * 2]) / 3, y = (Q[i + 1] + Q[I[1] * 2 + 1] + Q[I[2] * 2 + 1]) / 3; nor0(x, y, 0); const f = a.clone(); pon(x, y, 0, a); pon(x, y, 1, b); if (f.dot(a.sub(b)) < 0) signo = -1; } const nor = (x, y, z) => nor0(x, y, z).multiplyScalar(signo);   // la cara 0 mira siempre hacia fuera, aunque la curva sea zurda
  for (const k of [0, 1]) { if (!(caras & (1 << k))) continue; const o = P.length / 3; for (let i = 0; i < Q.length; i += 2) { pon(Q[i], Q[i + 1], k, v); P.push(v.x, v.y, v.z); nor(Q[i], Q[i + 1], k); if (k) a.negate(); N.push(a.x, a.y, a.z); } for (let i = 0; i < I.length; i += 3) (k === 1) === (signo > 0) ? X.push(o + I[i], o + I[i + 2], o + I[i + 1]) : X.push(o + I[i], o + I[i + 1], o + I[i + 2]); }
  if (cantos) for (const l of B) l.forEach((p, i) => { const q = l[(i + 1) % l.length], o = P.length / 3; if (typeof cantos === 'function' && !cantos(p, q)) return; const V = [[p, 0], [q, 0], [q, 1], [p, 1]].map(([r, z]) => pon(r.x, r.y, z, new THREE.Vector3())); a.subVectors(V[1], V[0]); b.subVectors(V[3], V[0]); const n = a.cross(b).normalize().multiplyScalar(-signo); for (const w of V) { P.push(w.x, w.y, w.z); N.push(n.x, n.y, n.z); } signo > 0 ? X.push(o, o + 2, o + 1, o, o + 3, o + 2) : X.push(o, o + 1, o + 2, o, o + 2, o + 3); });
  return deListas(P, N, X);
}
/** Hueco de puerta con la parte de arriba redonda, para restarlo a una plancha. x: centro. */
export function arco(x, y, ancho, alto) { const h = new THREE.Path(), r = ancho / 2; h.moveTo(x - r, y); h.lineTo(x + r, y); h.lineTo(x + r, y + alto - r); h.absarc(x, y + alto - r, r, 0, Math.PI, false); h.lineTo(x - r, y); return h; }
export function rectangulo(x0, y0, x1, y1) { const s = new THREE.Shape(); s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.closePath(); return s; }

/** Superficie de torno: perfil [[r, y], …] de abajo arriba, por fuera. `a0`, `a1`: solo un trozo del giro. `filo`: grados a partir de los que una arista se ve viva. `tapas`: cierra los dos cortes de un giro que no da la vuelta entera, para que de lado no se vea hueco. */
export function torno(perfil, lados = 48, { a0 = 0, a1 = TAU, filo = 32, tapas = false } = {}) {
  const P = [], N = [], I = [], cierra = Math.abs(a1 - a0 - TAU) < 1e-6, tr = perfil.slice(1).map((p, i) => { const q = perfil[i], dx = p[0] - q[0], dy = p[1] - q[1], l = Math.hypot(dx, dy) || 1; return [dy / l, -dx / l]; }), cos = Math.cos(filo * Math.PI / 180);
  tr.forEach((n, k) => { const a = perfil[k], b = perfil[k + 1], m = (x, y) => { if (!y || x[0] * y[0] + x[1] * y[1] < cos) return x; const u = x[0] + y[0], w = x[1] + y[1], l = Math.hypot(u, w) || 1; return [u / l, w / l]; }, na = m(n, tr[k - 1]), nb = m(n, tr[k + 1]), o = P.length / 3; for (let i = 0; i <= lados; i++) { const t = a0 + (a1 - a0) * i / lados, s = Math.sin(t), c = Math.cos(t); P.push(a[0] * s, a[1], a[0] * c, b[0] * s, b[1], b[0] * c); N.push(na[0] * s, na[1], na[0] * c, nb[0] * s, nb[1], nb[0] * c); } for (let i = 0; i < lados; i++) { const q = o + i * 2; if (a[0] > 1e-6) I.push(q, q + 2, q + 1); if (b[0] > 1e-6) I.push(q + 1, q + 2, q + 3); } });
  if (tapas && !cierra) { const l = perfil.map(([r, y]) => new THREE.Vector2(r, y)); if (l.length > 3 && l[0].distanceTo(l[l.length - 1]) < 1e-6) l.pop(); const T = THREE.ShapeUtils.triangulateShape(l, []); for (const [t, sg] of [[a0, -1], [a1, 1]]) { const o = P.length / 3, s = Math.sin(t), c = Math.cos(t); for (const p of l) { P.push(p.x * s, p.y, p.x * c); N.push(sg * c, 0, -sg * s); } for (const [i, j, k] of T) ((l[j].x - l[i].x) * (l[k].y - l[i].y) - (l[k].x - l[i].x) * (l[j].y - l[i].y) > 0) === (sg < 0) ? I.push(o + i, o + j, o + k) : I.push(o + i, o + k, o + j); } }
  return deListas(P, N, I);
}
/** Los ángulos de una escalera de caracol en la que cada peldaño tiene la misma huella (metros a media anchura), aunque la torre se estreche. */
export function angulosCaracol({ pasos, alto, huella = 0.27, a0 = 0, r0, r1, sentido = 1 }) { const f = r => typeof r === 'function' ? r : () => r, A = f(r0), B = f(r1), s = [a0]; for (let i = 0; i < pasos; i++) { const y = (i + 1) * alto; s.push(s[i] + sentido * huella / ((A(y) + B(y)) / 2)); } return s; }
/** Escalera de caracol: peldaños de gajo, con la panza lisa por debajo. r0 y r1 pueden ser funciones de la altura. giro: radianes por peldaño (positivo: de +Z hacia +X), o `angulos` (los de angulosCaracol). */
export function caracol({ pasos, alto, giro = 0, angulos = null, a0 = 0, r0, r1, grueso = 0.16, vuelo = 0.03, trozos = 3, desde = 0 }) {
  if (angulos) giro = Math.sign(angulos[1] - angulos[0]); const P = [], N = [], I = [], f = r => typeof r === 'function' ? r : () => r, R0 = f(r0), R1 = f(r1), pt = (a, r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
  const cuad = (V, n) => { const o = P.length / 3; V.forEach((p, i) => { P.push(...p); const m = n[i] || n[0]; N.push(...m); }); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (let i = desde; i < pasos; i++) {
    const y = (i + 1) * alto, a = angulos ? angulos[i] : a0 + i * giro, b = angulos ? angulos[i + 1] : a + giro, i0 = R0(y), i1 = R1(y), j0 = R0(y + alto), j1 = R1(y + alto), s = Math.sign(giro), v = vuelo / Math.max(0.3, (i0 + i1) / 2) * s, ya = y - alto - grueso, yb = y - grueso, frente = [-Math.cos(a) * s, 0, Math.sin(a) * s], z = y - 0.045, e = a - v;
    const q4 = (V, n) => s > 0 ? cuad(V, n) : cuad([V[1], V[0], V[3], V[2]], n.length > 1 ? [n[1], n[0], n[3], n[2]] : n), d = t => [-Math.sin(t), 0, -Math.cos(t)], h = t => [Math.sin(t), 0, Math.cos(t)], ar = [0, 1, 0], nb = [0, -1, 0];
    // cada peldaño empieza con el radio al que acaba el de abajo: si la torre se estrecha y no se hace así, entre uno y otro queda una rendija
    for (let k = 0; k < trozos; k++) {
      const p = k / trozos, q = (k + 1) / trozos, A = a + (b - a) * p, B = a + (b - a) * q, yp = ya + (yb - ya) * p, yq = ya + (yb - ya) * q, A0 = i0 + (j0 - i0) * p, B0 = i0 + (j0 - i0) * q, A1 = i1 + (j1 - i1) * p, B1 = i1 + (j1 - i1) * q;
      q4([pt(A, A0, y), pt(A, A1, y), pt(B, B1, y), pt(B, B0, y)], [ar]); q4([pt(A, A1, yp), pt(A, A0, yp), pt(B, B0, yq), pt(B, B1, yq)], [nb]);
      q4([pt(B, B0, yq), pt(A, A0, yp), pt(A, A0, y), pt(B, B0, y)], [d(B), d(A), d(A), d(B)]); q4([pt(A, A1, yp), pt(B, B1, yq), pt(B, B1, y), pt(A, A1, y)], [h(A), h(B), h(B), h(A)]);   // el canto del pozo y el de fuera, que se ve donde la escalera cruza un hueco del muro
    }
    // el vuelo, con sus dos cantos, y la tabica
    q4([pt(e, i0, y), pt(e, i1, y), pt(a, i1, y), pt(a, i0, y)], [ar]); q4([pt(e, i0, y), pt(e, i0, z), pt(e, i1, z), pt(e, i1, y)], [frente]); q4([pt(e, i0, z), pt(a, i0, z), pt(a, i1, z), pt(e, i1, z)], [nb]); q4([pt(a, i0, z), pt(a, i0, y - alto - 0.02), pt(a, i1, y - alto - 0.02), pt(a, i1, z)], [frente]);
    q4([pt(a, i0, z), pt(e, i0, z), pt(e, i0, y), pt(a, i0, y)], [d(a), d(e), d(e), d(a)]); q4([pt(e, i1, z), pt(a, i1, z), pt(a, i1, y), pt(e, i1, y)], [h(e), h(a), h(a), h(e)]);
  } return deListas(P, N, I);
}
/** Un tubo que sigue unos puntos. puntos: [Vector3 | [x, y, z], …]. Con dos, una recta: la curva de Three r160 usa el mismo vector para sus dos extremos inventados, empieza hacia atrás, y el primer tramo salía retorcido, con media cara del revés. `tapas`: las dos puntas acaban redondas; sin ella quedan abiertas, y de frente se ve el hueco. */
export function tubo(puntos, radio = 0.03, { trozos = 0, lados = 10, cierra = false, tension = 0.5, tapas = false } = {}) { const p = puntos.map(q => q.isVector3 ? q : new THREE.Vector3(...q)), c = p.length === 2 && !cierra ? new THREE.LineCurve3(p[0], p[1]) : new THREE.CatmullRomCurve3(p, cierra, 'catmullrom', tension); const g = new THREE.TubeGeometry(c, trozos || Math.max(8, p.length * 5), radio, lados, cierra); if (!tapas || cierra) return g;
  const A = g.attributes.position, P = [...A.array], N = [...g.attributes.normal.array], I = [...g.index.array], n = lados + 1, m = 3, v = new THREE.Vector3();
  for (const f of [0, 1]) { const o = c.getPointAt(f), t = c.getTangentAt(f).multiplyScalar(f ? 1 : -1), b = f ? A.count - n : 0, q = P.length / 3; for (let j = 0; j <= m; j++) { const u = j / m * Math.PI / 2; for (let i = 0; i < n; i++) { v.fromBufferAttribute(A, b + i).sub(o).multiplyScalar(Math.cos(u)).addScaledVector(t, radio * Math.sin(u)); P.push(o.x + v.x, o.y + v.y, o.z + v.z); v.normalize(); N.push(v.x, v.y, v.z); } } for (let j = 0; j < m; j++) for (let i = 0; i < lados; i++) { const a = q + j * n + i, d = a + 1, e = a + n, h = e + 1; f ? I.push(a, e, d) : I.push(a, d, e); if (j < m - 1) f ? I.push(e, h, d) : I.push(e, d, h); } }
  return deListas(P, N, I); }
/** Una bombilla: la esfera de siempre, con sus mismos vértices, y un polo estirado en un cuello que llega hasta `cuello`, contado desde el centro; negativo, hacia abajo. Sin él, una bola encendida flota en mitad de su farol. */
export function bombilla(r, cuello, nu = 10, nv = 8) {
  const g = new THREE.SphereGeometry(r, nu, nv), p = g.attributes.position, L = Math.abs(cuello), s = Math.sign(cuello), m = nv / 2;
  for (let i = 0; i < p.count; i++) { const f = Math.floor(i / (nu + 1)), k = s > 0 ? m - f : f - m; if (k <= 0) continue; const w = Math.min(1, k / (m - 1)), e = k >= m ? 0 : (1 - 0.7 * w * w * (3 - 2 * w)) / Math.sin(f / nv * Math.PI); p.setXYZ(i, p.getX(i) * e, s * (w < 2 / 3 ? 1.5 * w * r : r + (L - r) * (3 * w - 2)), p.getZ(i) * e); }
  g.computeVertexNormals(); return g;
}
/** Caja con los cantos redondeados. */
export function cajaRedonda(x, y, z, r = 0.03, s = 3) {
  r = Math.min(r, x / 2, y / 2, z / 2); const n = s * 2 + 2, P = [], N = [], I = [], hx = x / 2 - r, hy = y / 2 - r, hz = z / 2 - r, v = new THREE.Vector3(), q = new THREE.Vector3();
  const lado = []; for (let i = 0; i <= s; i++) lado.push(-1 + i / s * 1); const u = []; for (let i = 0; i <= s; i++) { const a = Math.PI / 4 * (i / s); u.push([-1, Math.tan(a) - 1]); } for (let i = 0; i <= s; i++) { const a = Math.PI / 4 * (1 - i / s); u.push([1, 1 - Math.tan(a)]); }
  for (let e = 0; e < 3; e++) for (const sg of [1, -1]) { const o = P.length / 3; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const [a, ta] = u[i], [b, tb] = u[j], c = [0, 0, 0]; c[e] = sg; c[(e + 1) % 3] = i <= s ? -1 + (ta + 1) : 1 - (1 - ta); c[(e + 2) % 3] = j <= s ? -1 + (tb + 1) : 1 - (1 - tb); const w = [0, 0, 0]; w[e] = sg; w[(e + 1) % 3] = i <= s ? -Math.tan(Math.PI / 4 * (1 - i / s)) : Math.tan(Math.PI / 4 * ((i - s - 1) / s)); w[(e + 2) % 3] = j <= s ? -Math.tan(Math.PI / 4 * (1 - j / s)) : Math.tan(Math.PI / 4 * ((j - s - 1) / s)); v.set(w[0], w[1], w[2]).normalize(); const S = [0, 0, 0]; S[e] = sg; S[(e + 1) % 3] = a; S[(e + 2) % 3] = b; q.set(S[0] * hx, S[1] * hy, S[2] * hz); P.push(q.x + v.x * r, q.y + v.y * r, q.z + v.z * r); N.push(v.x, v.y, v.z); } for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = o + j * n + i, b = a + 1, c = a + n, d = c + 1; sg > 0 ? I.push(a, b, d, a, d, c) : I.push(a, d, b, a, c, d); } }
  return deListas(P, N, I);
}

// ——— ruido y suelo ———
const dado = (x, y, z, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1274126177) ^ Math.imul(s, 1103515245); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Ruido suave de 0 a 1 en tres dimensiones. Mismo valor en Node y en cualquier navegador. */
export function ruido3(x, y, z, s = 1) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t * t * (3 - 2 * t), a = f(x - i), b = f(y - j), c = f(z - k), m = (p, q, t) => p + (q - p) * t, d = (u, v, w) => dado(i + u, j + v, k + w, s); return m(m(m(d(0, 0, 0), d(1, 0, 0), a), m(d(0, 1, 0), d(1, 1, 0), a), b), m(m(d(0, 0, 1), d(1, 0, 1), a), m(d(0, 1, 1), d(1, 1, 1), a), b), c); }
export function lomas(x, y, z, { octavas = 4, s = 1, cae = 0.5, cresta = 0 } = {}) { let v = 0, a = 1, t = 0; for (let o = 0; o < octavas; o++) { let r = ruido3(x, y, z, s + o * 17); if (cresta) r = r + (1 - Math.abs(r * 2 - 1) - r) * cresta; v += r * a; t += a; a *= cae; x *= 2.03; y *= 2.03; z *= 2.03; } return v / t; }
/** Piedra suelta: una esfera mordida por el ruido y con algunas caras planas. */
export function piedra(azar, { radio = 0.5, detalle = 3, bulto = 0.35, chata = 0.7, caras = 5 } = {}) {
  const g = new THREE.IcosahedronGeometry(1, detalle), p = g.attributes.position, m = new Map(), P = [], I = [], s = Math.floor(azar() * 1e6), v = new THREE.Vector3(), pl = Array.from({ length: caras }, () => [new THREE.Vector3(azar() * 2 - 1, azar() * 1.6 - 0.8, azar() * 2 - 1).normalize(), 0.62 + azar() * 0.3]), ox = azar() * 40, oy = azar() * 40;
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = `${Math.round(v.x * 1e4)},${Math.round(v.y * 1e4)},${Math.round(v.z * 1e4)}`; let j = m.get(k); if (j === undefined) { j = P.length / 3; m.set(k, j); const r = 1 + (lomas(v.x * 1.5 + ox, v.y * 1.5 + oy, v.z * 1.5, { octavas: 4, s, cresta: 0.4 }) - 0.5) * bulto * 2; v.multiplyScalar(r); for (const [n, d] of pl) { const e = v.dot(n) - d; if (e > 0) v.addScaledVector(n, -e * 0.86); } P.push(v.x * radio, v.y * radio * chata, v.z * radio); } I.push(j); } return deListas(P, null, I);
}
/** Terreno redondo: altura(x, z) en metros, con los triángulos más pequeños cerca del centro (o de los puntos de `cerca`). */
export function terreno(altura, { radio = 60, paso0 = 0.7, paso1 = 5, x = 0, z = 0, lados = 0, hasta = null } = {}) {
  const P = [], I = [], an = []; let r = 0; const R = [0]; while (r < radio) { r += paso0 + (paso1 - paso0) * Math.pow(r / radio, 1.3); R.push(Math.min(r, radio)); } let antes = null; const N = [];
  R.forEach((q, i) => { const p = i ? q - R[i - 1] : 1, n = i ? Math.max(6, lados || Math.round(TAU * q / p)) : 1, c = { o: P.length / 3, n }; for (let k = 0; k < n; k++) { const t = TAU * (k + (i % 2) * 0.5) / n, a = x + Math.sin(t) * q, b = z + Math.cos(t) * q; P.push(a, altura(a, b), b); } an.push(c); if (antes) cose(antes, c, I, (i % 2) * 0.5, ((i - 1) % 2) * 0.5); antes = c; });
  const e = 0.18; for (let i = 0; i < P.length; i += 3) { const a = P[i], b = P[i + 2], dx = altura(a + e, b) - altura(a - e, b), dz = altura(a, b + e) - altura(a, b - e), l = Math.hypot(dx, 2 * e, dz); N.push(-dx / l, 2 * e / l, -dz / l); } if (hasta) { const J = []; for (let i = 0; i < I.length; i += 3) if (hasta(P, I[i], I[i + 1], I[i + 2])) J.push(I[i], I[i + 1], I[i + 2]); return deListas(P, N, J); } return deListas(P, N, I);
}
function cose(a, b, I, db, da) {   // une dos corros con distinto número de puntos
  if (a.n === 1) { for (let k = 0; k < b.n; k++) I.push(a.o, b.o + k, b.o + (k + 1) % b.n); return; } let i = 0, j = 0; while (i < a.n || j < b.n) { const u = (i + 1 + da) / a.n, v = (j + 1 + db) / b.n; if (j >= b.n || (i < a.n && u < v)) { I.push(a.o + i % a.n, b.o + j % b.n, a.o + (i + 1) % a.n); i++; } else { I.push(a.o + i % a.n, b.o + j % b.n, b.o + (j + 1) % b.n); j++; } }
}
/** Mueve los vértices de una geometría con ruido: para paredes de cueva, telas o hielo. f(v, n) la cambia a mano. */
export function mueve(geo, f) { const p = geo.attributes.position, n = geo.attributes.normal, v = new THREE.Vector3(), m = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); if (n) m.fromBufferAttribute(n, i); f(v, m, i); p.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); return geo; }

/** Una valla invisible por donde f(x, z) vale 0 (negativa dentro): para S.choque. caja: [[x0, z0], [x1, z1]]. Mira hacia dentro: aunque una piedra empuje al capitán hasta el otro lado, lo devuelve. */
export function valla(f, [[x0, z0], [x1, z1]], { paso = 0.8, y0 = -5, y1 = 5 } = {}) {
  const nx = Math.ceil((x1 - x0) / paso), nz = Math.ceil((z1 - z0) / paso), W = nx + 1, v = new Float32Array(W * (nz + 1)), P = [], I = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) v[j * W + i] = f(x0 + i * paso, z0 + j * paso);
  const tramo = (a, b) => { const o = P.length / 3; P.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y1, a[1]); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {   // cada cuadro, en dos triángulos: no hay casos dudosos
    const q = (a, b) => [x0 + (i + a) * paso, z0 + (j + b) * paso, v[(j + b) * W + i + a]]; for (const T of [[q(0, 0), q(1, 0), q(1, 1)], [q(0, 0), q(1, 1), q(0, 1)]]) { const c = []; for (let e = 0; e < 3; e++) { const a = T[e], b = T[(e + 1) % 3]; if (a[2] < 0 !== b[2] < 0) { const k = a[2] / (a[2] - b[2]); c.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]); } } if (c.length === 2) { const [A, B] = c, D = T.find(q => q[2] < 0), dentro = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]) > 0; tramo(dentro ? A : B, dentro ? B : A); } }
  } const g = deListas(P, null, I); g.userData.valla = true; return g;
}

/** Un risco que se levanta solo: ancho abajo, con repisas y tajos, y roto por arriba. El pie, en y = 0. */
export function risco(azar, { radio = 10, alto = 30, lados = 22, pisos = 16 } = {}) {
  const s = Math.floor(azar() * 1e6), P = [], I = [], ex = azar() * 0.5, gi = azar() * TAU; for (let j = 0; j <= pisos; j++) { const h = j / pisos; for (let i = 0; i < lados; i++) { const a = i / lados * TAU, c = Math.cos(a), n = Math.sin(a), g = lomas(c * 1.4 + 9, h * 3.2 * alto / radio * 0.35, n * 1.4 + 9, { octavas: 4, s, cresta: 0.7 }), pi = lomas(3, h * 9, 5, { octavas: 2, s: s + 7 }), top = 0.72 + 0.5 * lomas(c * 1.1 + 5, 2, n * 1.1 + 5, { octavas: 3, s: s + 3, cresta: 0.5 }), k = Math.min(1, h / top), r = radio * Math.pow(Math.max(0, 1 - k), 0.62) * (0.42 + 1.05 * g) * (0.8 + 0.4 * pi) * (1 + ex * Math.cos(a - gi)) + (j < pisos ? 0.01 : 0); P.push(c * r, Math.min(h, top) * alto, n * r); } if (j) for (let i = 0; i < lados; i++) { const a = (j - 1) * lados + i, b = (j - 1) * lados + (i + 1) % lados; I.push(a, a + lados, b, b, a + lados, b + lados); } }
  return deListas(P, null, I);
}
/** Para posar cosas en una geometría ya hecha: f(x, z) → { x, y, z, n } en el triángulo que hay debajo. */
export function sobre(geo) { const p = geo.attributes.position, I = geo.index.array, t = new Float32Array(I.length * 3); for (let i = 0; i < I.length; i++) { t[i * 3] = p.getX(I[i]); t[i * 3 + 1] = p.getY(I[i]); t[i * 3 + 2] = p.getZ(I[i]); } const b = new Bvh(t); return (x, z) => { const d = b.rayo(x, 500, z, 0, -1, 0, 1000); if (d < 0) return { x, y: -500, z, n: [0, 1, 0] }; const j = b.i * 9, ax = t[j + 3] - t[j], ay = t[j + 4] - t[j + 1], az = t[j + 5] - t[j + 2], bx = t[j + 6] - t[j], by = t[j + 7] - t[j + 1], bz = t[j + 8] - t[j + 2]; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz) * (ny < 0 ? -1 : 1) || 1; return { x, y: 500 - d, z, n: [nx / l, ny / l, nz / l] }; }; }

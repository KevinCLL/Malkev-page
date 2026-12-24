// maquinaria.js · equipos y atrezo de la sala de máquinas de La Malkevnia: bomba, intercambiador, esferas de deuterio,
// bancos de condensadores, toberas, consolas, cuerpos de válvula, bandejas de cables, armarios y rejillas.
//
// Cómo está hecho: cada equipo es casi todo UNA malla opaca. Color, rugosidad, metal y «canal de luz» viajan en los vértices
// (aCol, aMat) y un único programa de sombreado, común a todas las piezas, pone el desgaste de los cantos, la suciedad y las luces.
// Los rótulos, vidrios, sombras de contacto y manchas de luz van en una segunda malla transparente con un atlas compartido.
//
// Todas las fábricas devuelven { group, update(dt, t, params), setCalidad(c), dispose(), colision: [x0, z0, x1, z1], conexiones… }.
// Origen en el suelo y frente a +Z, salvo crearSoporteValvula (origen en el centro del cuerpo).
import * as THREE from 'three';
import { PALETA, nivelCalidad, porCalidad, liberar, clamp01, suavizar } from './comun.js';

const TAU = Math.PI * 2, PI = Math.PI;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const COL = Object.fromEntries(Object.entries(PALETA).map(([k, v]) => [k, new THREE.Color(v)]));   // en lineal

// Generador reproducible: la sala es la misma en cada visita
function azar(semilla) {
  let a = semilla >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/* =====================================================================================
   Geometría ligera: cada pieza es { p, n, i }. Los cantos llevan un bisel cuyas normales son las de las caras vecinas:
   con 44 triángulos una caja parece mecanizada y con los cantos redondeados.
   ===================================================================================== */
// Orienta los triángulos según las normales y quita los degenerados
function orientar(g) {
  const { p, n, i } = g, out = [];
  for (let k = 0; k < i.length; k += 3) {
    const a = i[k] * 3, b = i[k + 1] * 3, c = i[k + 2] * 3;
    const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx;
    if (gx * gx + gy * gy + gz * gz < 1e-20) continue;
    const s = gx * (n[a] + n[b] + n[c]) + gy * (n[a + 1] + n[b + 1] + n[c + 1]) + gz * (n[a + 2] + n[b + 2] + n[c + 2]);
    if (s >= 0) out.push(i[k], i[k + 1], i[k + 2]); else out.push(i[k], i[k + 2], i[k + 1]);
  }
  g.i = out; return g;
}

function caja(w, h, d, b = .006) {
  const X = w / 2, Y = h / 2, Z = d / 2, p = [], n = [], i = [];
  b = Math.min(b, X * .96, Y * .96, Z * .96);
  for (let k = 0; k < 8; k++) {
    const x = k & 1 ? 1 : -1, y = k & 2 ? 1 : -1, z = k & 4 ? 1 : -1;
    p.push(x * X, y * (Y - b), z * (Z - b), x * (X - b), y * Y, z * (Z - b), x * (X - b), y * (Y - b), z * Z);
    n.push(x, 0, 0, 0, y, 0, 0, 0, z);
  }
  const v = (x, y, z, eje) => ((x > 0 ? 1 : 0) + (y > 0 ? 2 : 0) + (z > 0 ? 4 : 0)) * 3 + eje;
  const cuad = (a, c, d2, e) => i.push(a, c, d2, a, d2, e);
  for (const s of [-1, 1]) {
    cuad(v(s, -1, -1, 0), v(s, 1, -1, 0), v(s, 1, 1, 0), v(s, -1, 1, 0));
    cuad(v(-1, s, -1, 1), v(1, s, -1, 1), v(1, s, 1, 1), v(-1, s, 1, 1));
    cuad(v(-1, -1, s, 2), v(1, -1, s, 2), v(1, 1, s, 2), v(-1, 1, s, 2));
    for (const t of [-1, 1]) {
      cuad(v(-1, s, t, 1), v(1, s, t, 1), v(1, s, t, 2), v(-1, s, t, 2));
      cuad(v(s, -1, t, 0), v(s, 1, t, 0), v(s, 1, t, 2), v(s, -1, t, 2));
      cuad(v(s, t, -1, 0), v(s, t, 1, 0), v(s, t, 1, 1), v(s, t, -1, 1));
      for (const u of [-1, 1]) i.push(v(s, t, u, 0), v(s, t, u, 1), v(s, t, u, 2));
    }
  }
  return orientar({ p, n, i });
}

// Densidad de segmentos de los tornos; la fija taller() según la calidad. A dos metros, un cilindro de 25 cm con 32 lados ya no enseña ninguno.
let densidad = 1;
// Pieza torneada alrededor de Y. perfil: [[r, y]…] de abajo arriba por fuera (antihorario si es cerrado).
// Las esquinas marcadas llevan bisel b; las suaves (ángulo < suave) comparten normal. facetas: tuercas y pomos poligonales.
function torno(perfil, seg = 32, { b = .004, suave = 35, facetas = false, giro = 0, arco = TAU } = {}) {
  if (!facetas && seg > 14) seg = Math.max(14, Math.round(seg * densidad));
  const S = [];
  for (let k = 1; k < perfil.length; k++) {
    const [r0, y0] = perfil[k - 1], [r1, y1] = perfil[k], dr = r1 - r0, dy = y1 - y0, L = Math.hypot(dr, dy);
    if (L > 1e-7) S.push({ r0, y0, r1, y1, dr: dr / L, dy: dy / L, L });
  }
  const m = S.length, A = perfil[0], Z = perfil[perfil.length - 1], cerrado = m > 2 && Math.hypot(A[0] - Z[0], A[1] - Z[1]) < 1e-7;
  const cosS = Math.cos(suave * PI / 180), filas = [];
  const union = (a, s, antes, despues) => {
    if (a.dr * s.dr + a.dy * s.dy > cosS) { const nr = a.dy + s.dy, ny = -(a.dr + s.dr), l = Math.hypot(nr, ny) || 1; filas.push([s.r0, s.y0, nr / l, ny / l]); return; }
    const t = Math.min(b, a.L * .48, s.L * .48);
    if (antes) filas.push([s.r0 - a.dr * t, s.y0 - a.dy * t, a.dy, -a.dr]);
    if (despues) filas.push([s.r0 + s.dr * t, s.y0 + s.dy * t, s.dy, -s.dr]);
  };
  if (cerrado) union(S[m - 1], S[0], false, true); else filas.push([S[0].r0, S[0].y0, S[0].dy, -S[0].dr]);
  for (let k = 1; k < m; k++) union(S[k - 1], S[k], true, true);
  if (cerrado) union(S[m - 1], S[0], true, true); else filas.push([S[m - 1].r1, S[m - 1].y1, S[m - 1].dy, -S[m - 1].dr]);
  const lleno = Math.abs(arco - TAU) < 1e-6, cols = [], p = [], n = [], i = [];
  if (facetas) for (let c = 0; c < seg; c++) { const a0 = giro + arco * c / seg, a1 = giro + arco * (c + 1) / seg; cols.push([a0, (a0 + a1) / 2], [a1, (a0 + a1) / 2]); }
  else for (let c = 0; c < (lleno ? seg : seg + 1); c++) { const a = giro + arco * c / seg; cols.push([a, a]); }
  const C = cols.length;
  for (const [r, y, nr, ny] of filas) for (const [a, an] of cols) { p.push(r * Math.cos(a), y, r * Math.sin(a)); n.push(nr * Math.cos(an), ny, nr * Math.sin(an)); }
  for (let f = 0; f < filas.length - 1; f++) for (let c = 0; c < seg; c++) {
    const c0 = facetas ? c * 2 : c, c1 = facetas ? c * 2 + 1 : (c + 1) % C, a = f * C + c0, e = f * C + c1, d = a + C, g = e + C;
    i.push(a, e, g, a, g, d);
  }
  return orientar({ p, n, i });
}

// Contorno 2D [[x, y]…] extruido en Z de 0 a prof, con bisel en las dos caras
function extruir(contorno, prof, { b = .006, suave = 40, huecos = [] } = {}) {
  const area = c => { let s = 0; for (let k = 0; k < c.length; k++) { const a = c[k], d = c[(k + 1) % c.length]; s += a[0] * d[1] - d[0] * a[1]; } return s; };
  const sentido = (c, pos) => (area(c) > 0) === pos ? c : c.slice().reverse();
  const lazos = [sentido(contorno, true), ...huecos.map(h => sentido(h, false))], cosS = Math.cos(suave * PI / 180);
  const p = [], n = [], i = [], tapas = [], indice = [];
  b = Math.min(b, prof * .48);
  let cols = 0;
  for (const c of lazos) {
    const N = c.length, ne = [], dentro = [], fuera = [], tapa = [];
    for (let k = 0; k < N; k++) { const a = c[k], d = c[(k + 1) % N], dx = d[0] - a[0], dy = d[1] - a[1], L = Math.hypot(dx, dy) || 1; ne.push([dy / L, -dx / L]); }
    const columna = (x, y, nx, ny, ix, iy) => {
      p.push(ix, iy, 0, x, y, b, x, y, prof - b, ix, iy, prof);
      n.push(0, 0, -1, nx, ny, 0, nx, ny, 0, 0, 0, 1);
      return cols++;
    };
    for (let k = 0; k < N; k++) {
      const a = ne[(k - 1 + N) % N], s = ne[k], [x, y] = c[k];
      let mx = a[0] + s[0], my = a[1] + s[1]; const l = Math.hypot(mx, my) || 1; mx /= l; my /= l;
      const q = b / Math.max(.4, mx * s[0] + my * s[1]), ix = x - mx * q, iy = y - my * q;
      if (a[0] * s[0] + a[1] * s[1] > cosS) dentro[k] = fuera[k] = columna(x, y, mx, my, ix, iy);
      else { dentro[k] = columna(x, y, a[0], a[1], ix, iy); fuera[k] = columna(x, y, s[0], s[1], ix, iy); }
      tapa.push(new THREE.Vector2(ix, iy)); indice.push(fuera[k]);
    }
    for (let k = 0; k < N; k++) { const c0 = fuera[k] * 4, c1 = dentro[(k + 1) % N] * 4; for (let f = 0; f < 3; f++) i.push(c0 + f, c1 + f, c1 + f + 1, c0 + f, c1 + f + 1, c0 + f + 1); if (dentro[k] !== fuera[k]) for (const f of [0, 2]) i.push(dentro[k] * 4 + f, fuera[k] * 4 + f, fuera[k] * 4 + f + 1, dentro[k] * 4 + f, fuera[k] * 4 + f + 1, dentro[k] * 4 + f + 1); }
    tapas.push(tapa);
  }
  for (const [a, c, d] of THREE.ShapeUtils.triangulateShape(tapas[0], tapas.slice(1))) {
    const A = indice[a] * 4, C = indice[c] * 4, D = indice[d] * 4;
    i.push(A, C, D, A + 3, C + 3, D + 3);
  }
  return orientar({ p, n, i });
}

// Tubo por una lista de puntos (marco por transporte paralelo). radio: número o función (u) => r
function barrer(pts, radio, seg = 8, { tapas = true } = {}) {
  const p = [], n = [], i = [], N = pts.length, T = V3(), Nv = V3(), B = V3(), r = typeof radio === 'function' ? radio : () => radio;
  T.copy(pts[1]).sub(pts[0]).normalize();
  Nv.set(Math.abs(T.y) < .9 ? 0 : 1, Math.abs(T.y) < .9 ? 1 : 0, 0); Nv.addScaledVector(T, -Nv.dot(T)).normalize();
  for (let k = 0; k < N; k++) {
    T.copy(pts[Math.min(k + 1, N - 1)]).sub(pts[Math.max(k - 1, 0)]).normalize();
    Nv.addScaledVector(T, -Nv.dot(T)).normalize(); B.crossVectors(T, Nv);
    const R = r(k / (N - 1));
    for (let c = 0; c < seg; c++) { const a = c / seg * TAU, x = Nv.x * Math.cos(a) + B.x * Math.sin(a), y = Nv.y * Math.cos(a) + B.y * Math.sin(a), z = Nv.z * Math.cos(a) + B.z * Math.sin(a); p.push(pts[k].x + x * R, pts[k].y + y * R, pts[k].z + z * R); n.push(x, y, z); }
    if (k) for (let c = 0; c < seg; c++) { const a = (k - 1) * seg + c, d = (k - 1) * seg + (c + 1) % seg; i.push(a, d, d + seg, a, d + seg, a + seg); }
  }
  if (tapas) for (const [k, s] of [[0, -1], [N - 1, 1]]) {
    T.copy(pts[k ? k : 1]).sub(pts[k ? k - 1 : 0]).normalize().multiplyScalar(s);
    const base = p.length / 3; p.push(pts[k].x, pts[k].y, pts[k].z); n.push(T.x, T.y, T.z);
    for (let c = 0; c < seg; c++) { const q = (k * seg + c) * 3; p.push(p[q], p[q + 1], p[q + 2]); n.push(T.x, T.y, T.z); }
    for (let c = 0; c < seg; c++) i.push(base, base + 1 + c, base + 1 + (c + 1) % seg);
  }
  return orientar({ p, n, i });
}

// Polilínea con esquinas redondeadas, muestreada
function camino(puntos, rc = .06, pasos = 6) {
  const out = [puntos[0].clone()];
  for (let k = 1; k < puntos.length - 1; k++) {
    const P = puntos[k], a = puntos[k - 1].clone().sub(P), c = puntos[k + 1].clone().sub(P), t = Math.min(rc, a.length() * .49, c.length() * .49);
    a.normalize().multiplyScalar(t).add(P); c.normalize().multiplyScalar(t).add(P);
    for (let s = 0; s <= pasos; s++) { const u = s / pasos; out.push(V3().addScaledVector(a, (1 - u) * (1 - u)).addScaledVector(P, 2 * u * (1 - u)).addScaledVector(c, u * u)); }
  }
  out.push(puntos[puntos.length - 1].clone());
  return out;
}
// Cable que cuelga entre dos puntos
function flojo(a, b, caida = .08, pasos = 12) {
  const out = []; for (let k = 0; k <= pasos; k++) { const u = k / pasos; out.push(a.clone().lerp(b, u).add(V3(0, -caida * 4 * u * (1 - u), 0))); } return out;
}

const circulo = (r, n = 32, x = 0, y = 0, a0 = 0) => Array.from({ length: n }, (_, k) => [x + r * Math.cos(a0 + k / n * TAU), y + r * Math.sin(a0 + k / n * TAU)]);
// Redondea las esquinas de un contorno. r: número o lista por vértice
function redondear(c, r, pasos = 5) {
  const out = [], N = c.length;
  for (let k = 0; k < N; k++) {
    const P = c[k], a = c[(k - 1 + N) % N], d = c[(k + 1) % N], rr = Array.isArray(r) ? r[k] : r;
    const la = Math.hypot(a[0] - P[0], a[1] - P[1]), ld = Math.hypot(d[0] - P[0], d[1] - P[1]), t = Math.min(rr, la * .49, ld * .49);
    if (t < 1e-5) { out.push(P); continue; }
    const p0 = [P[0] + (a[0] - P[0]) / la * t, P[1] + (a[1] - P[1]) / la * t], p1 = [P[0] + (d[0] - P[0]) / ld * t, P[1] + (d[1] - P[1]) / ld * t];
    for (let s = 0; s <= pasos; s++) { const u = s / pasos, v = 1 - u; out.push([v * v * p0[0] + 2 * u * v * P[0] + u * u * p1[0], v * v * p0[1] + 2 * u * v * P[1] + u * u * p1[1]]); }
  }
  return out;
}
const rect = (w, h, r = 0, x = 0, y = 0, pasos = 5) => { const c = [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]]; return r ? redondear(c, r, pasos) : c; };
const toro = (R, r, seg = 40, sec = 10, op = {}) => torno(Array.from({ length: sec + 1 }, (_, k) => [R + r * Math.cos(k % sec / sec * TAU), r * Math.sin(k % sec / sec * TAU)]), seg, { suave: 80, ...op });
const esfera = (r, seg = 32, op = {}) => { const m = Math.max(6, seg >> 1), a0 = op.a0 ?? -PI / 2, a1 = op.a1 ?? PI / 2; return torno(Array.from({ length: m + 1 }, (_, k) => { const a = a0 + (a1 - a0) * k / m; return [Math.max(0, r * Math.cos(a)), r * Math.sin(a)]; }), seg, { suave: 60 }); };
const disco = (r, seg = 32, r0 = 0) => torno([[r, 0], [r0, 0]], seg);                         // mira a +Y
const cilindro = (r, h, seg = 24, b = .003) => torno([[0, 0], [r, 0], [r, h], [0, h]], seg, { b });
const perno = (r = .009, h = .008) => torno([[r, 0], [r, h], [0, h]], 6, { b: r * .22, facetas: true });
// Plano de 1 × 1 vértices que mira a +Z (para calcos)
const plano = (w, h) => ({ p: [-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], i: [0, 1, 2, 0, 2, 3], u: [0, 0, 1, 0, 1, 1, 0, 1] });
// Trozo de cilindro (eje Y) que mira a +Z, de anillo plano y de esfera: para rótulos curvos
function parche(R, w, h, seg = 12) {
  const g = { p: [], n: [], i: [], u: [] }, arco = w / R;
  for (let k = 0; k <= seg; k++) { const a = (k / seg - .5) * arco, s = Math.sin(a), c = Math.cos(a); g.p.push(R * s, -h / 2, R * c, R * s, h / 2, R * c); g.n.push(s, 0, c, s, 0, c); g.u.push(k / seg, 0, k / seg, 1); if (k) { const q = (k - 1) * 2; g.i.push(q, q + 2, q + 3, q, q + 3, q + 1); } }
  return g;
}
function anilloPlano(r0, r1, a0, a1, seg = 48) {
  const g = { p: [], n: [], i: [], u: [] };
  for (let k = 0; k <= seg; k++) { const a = a0 + (a1 - a0) * k / seg, c = Math.cos(a), s = Math.sin(a); g.p.push(r0 * c, r0 * s, 0, r1 * c, r1 * s, 0); g.n.push(0, 0, 1, 0, 0, 1); g.u.push(k / seg, 0, k / seg, 1); if (k) { const q = (k - 1) * 2; g.i.push(q, q + 1, q + 3, q, q + 3, q + 2); } }
  return orientar(g);
}
function parcheEsfera(R, w, h, seg = 10) {
  const g = { p: [], n: [], i: [], u: [] };
  for (let j = 0; j <= seg; j++) for (let k = 0; k <= seg; k++) {
    const a = (k / seg - .5) * w / R, b = (j / seg - .5) * h / R, x = Math.sin(a) * Math.cos(b), y = Math.sin(b), z = Math.cos(a) * Math.cos(b);
    g.p.push(x * R, y * R, z * R); g.n.push(x, y, z); g.u.push(k / seg, j / seg);
    if (j && k) { const q = j * (seg + 1) + k; g.i.push(q - seg - 2, q - seg - 1, q, q - seg - 2, q, q - 1); }
  }
  return g;
}

/* =====================================================================================
   Pinturas y constructor
   ===================================================================================== */
// c: color sRGB · r: rugosidad · m: metal · k: canal de luz (0 = no emite; número o función por vértice) · f: fase 0..1 · ao: oclusión · g(x, y, z, nx, ny, nz): degradado propio
const PIN = {
  casco: { c: 0x625888, r: .40, m: .55 }, cascoClaro: { c: 0x8a80ae, r: .38, m: .55 }, cascoOsc: { c: 0x3a3258, r: .44, m: .5 },
  oscuro: { c: 0x231b40, r: .5, m: .45 }, negro: { c: 0x0e0a1a, r: .45, m: .25 }, goma: { c: 0x15101f, r: .9, m: 0 },
  acero: { c: 0xb2abd0, r: .28, m: .95 }, aceroOsc: { c: 0x776ca3, r: .36, m: .9 }, cromo: { c: 0xe0dbf2, r: .13, m: 1 },
  cobre: { c: 0xd89a80, r: .3, m: .95 }, laton: { c: 0xdcb98a, r: .3, m: .95 }, ceramica: { c: 0xd8d0ee, r: .5, m: .03 },
  ambar: { c: 0xd29648, r: .5, m: .2 }, rosa: { c: 0xd0507e, r: .4, m: .1 }, cristal: { c: 0x0a0716, r: .07, m: .1 },
};
const lampara = (c, k, f = 0, extra = null) => ({ c, r: .3, m: 0, k, f, ...extra });
const deTapa = pie => (x, y, z, nx, ny) => (ny > .5 ? 1 : pie);     // teclas: la cara de arriba luce y los lados menos

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = V3(), _s = V3(), _nm = new THREE.Matrix3(), _arriba = V3(0, 1, 0);
function matriz(pos, rot, esc) {
  pos ? _v.set(pos[0], pos[1], pos[2]) : _v.set(0, 0, 0);
  if (rot?.isQuaternion) _q.copy(rot); else rot ? _q.setFromEuler(_e.set(rot[0], rot[1], rot[2])) : _q.identity();
  Array.isArray(esc) ? _s.set(esc[0], esc[1], esc[2]) : _s.setScalar(esc ?? 1);
  return new THREE.Matrix4().compose(_v, _q, _s);
}
const EJE_X = [0, 0, -PI / 2], EJE_Z = [PI / 2, 0, 0];               // llevan el eje Y de un torno a +X o a +Z

class Obra {
  constructor() { this.m = new THREE.Matrix4(); this.S = { p: [], n: [], c: [], m: [], l: [], i: [] }; this.C = { p: [], n: [], u: [], c: [], m: [], i: [] }; }
  // trabaja dentro de un marco local
  con(pos, rot, fn, esc) { const ant = this.m; this.m = ant.clone().multiply(matriz(pos, rot, esc)); fn(); this.m = ant; }
  // marco con +Y local hacia dir
  hacia(pos, dir, fn) { this.con(pos, new THREE.Quaternion().setFromUnitVectors(_arriba, dir.clone().normalize()), fn); }
  // sólido
  s(g, pin, pos, rot, esc, largo = 0) {
    const M = _m.multiplyMatrices(this.m, matriz(pos, rot, esc)), e = M.elements, S = this.S, base = S.p.length / 3, { p, n, i } = g;
    const o = _nm.getNormalMatrix(M).elements, espejo = M.determinant() < 0;
    const r = pin.c >> 16, v = (pin.c >> 8) & 255, a = pin.c & 255, oc = 255 * (pin.ao ?? 1), rg = pin.r * 255, mt = pin.m * 255, kv = typeof pin.k === 'function' ? pin.k : null, f = clamp01(pin.f || 0) * 255;
    for (let j = 0; j < p.length; j += 3) {
      const x = p[j], y = p[j + 1], z = p[j + 2], nx = n[j], ny = n[j + 1], nz = n[j + 2];
      S.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
      const A = o[0] * nx + o[3] * ny + o[6] * nz, B = o[1] * nx + o[4] * ny + o[7] * nz, C = o[2] * nx + o[5] * ny + o[8] * nz, L = Math.hypot(A, B, C) || 1;
      S.n.push(A / L, B / L, C / L);
      const t = pin.g ? pin.g(x, y, z, nx, ny, nz) : 1;
      S.c.push(r * t, v * t, a * t, oc); S.m.push(rg, mt, kv ? kv(x, y, z) : pin.k || 0, f); S.l.push(Array.isArray(largo) ? largo[j / 3] ?? largo[largo.length - 1] : largo);
    }
    for (let j = 0; j < i.length; j += 3) S.i.push(base + i[j], base + i[j + (espejo ? 2 : 1)], base + i[j + (espejo ? 1 : 2)]);
    return this;
  }
  // calco del atlas (w o h en metros; el otro sale de la proporción), mancha de luz (suma) o vidrio (geo sin uv)
  c(nombre, pos, rot, { w, h, geo = null, tinte = 0xffffff, alfa = 1, brillo = 0, suma = false, k = 0, rug = .55, espec = 1 } = {}) {
    const R = RECT[nombre];
    if (!geo) { if (!w && !h) h = .05; w ??= h * R.w / R.h; h ??= w * R.h / R.w; geo = plano(w, h); }
    const M = _m.multiplyMatrices(this.m, matriz(pos, rot)), e = M.elements, o = _nm.getNormalMatrix(M).elements, C = this.C, base = C.p.length / 3, { p, n, i, u } = geo;
    for (let j = 0, q = 0; j < p.length; j += 3, q += 2) {
      const x = p[j], y = p[j + 1], z = p[j + 2], nx = n[j], ny = n[j + 1], nz = n[j + 2];
      C.p.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
      const A = o[0] * nx + o[3] * ny + o[6] * nz, B = o[1] * nx + o[4] * ny + o[7] * nz, D = o[2] * nx + o[5] * ny + o[8] * nz, L = Math.hypot(A, B, D) || 1;
      C.n.push(A / L, B / L, D / L);
      C.u.push((R.x + (u ? u[q] : .5) * R.w) / ATLAS.w, 1 - (R.y + (1 - (u ? u[q + 1] : .5)) * R.h) / ATLAS.h);
      C.c.push(tinte >> 16, (tinte >> 8) & 255, tinte & 255, 255 * alfa); C.m.push(brillo * 64, suma ? 255 : 0, k, 255 * rug);
      (C.e ||= []).push(255 * espec);
    }
    for (const j of i) C.i.push(base + j);
    return this;
  }
  vidrio(geo, pos, rot, op = {}) { return this.c('blanco', pos, rot, { geo, suma: true, rug: .05, tinte: 0x9fb4ff, brillo: .012, ...op }); }
  sombra(w, h, x = 0, z = 0, alfa = .8) { return this.c('sombra', [x, .003, z], [-PI / 2, 0, 0], { w, h, tinte: 0, alfa, rug: 1, espec: 0 }); }
  mancha(nombre, pos, rot, w, h, tinte, brillo, k = 0) { return this.c(nombre, pos, rot, { w, h, tinte, brillo, k, suma: true, espec: 0, rug: 1 }); }
}
const b8 = (a, n) => new THREE.BufferAttribute(new Uint8Array(a.map(x => (x < 0 ? 0 : x > 255 ? 255 : x + .5))), n, true);
const f32 = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n);
const indices = (a, nv) => new THREE.BufferAttribute(nv > 65535 ? new Uint32Array(a) : new Uint16Array(a), 1);

/* =====================================================================================
   Atlas de rótulos (tinta blanca que se tiñe por vértice, salvo los que ya llevan color)
   ===================================================================================== */
const FUENTE = { t: '"Orbitron","Exo 2",system-ui,sans-serif', m: '"JetBrains Mono",ui-monospace,monospace', c: '"Exo 2",system-ui,sans-serif' };
function escribir(g, s, x, y, tam, { f = 't', peso = 700, al = 'center', color = '#fff', max = 0 } = {}) {
  const pon = px => { g.font = `${peso} ${px}px ${FUENTE[f]}`; };
  pon(tam); if (max) { const m = g.measureText(s).width; if (m > max) pon(tam * max / m); }
  g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(s, x, y + tam * .05);
}
const letra = (s, tam, op = {}) => (g, w, h) => escribir(g, s, op.al === 'left' ? 4 : w / 2, h / 2, tam, { max: w - 8, ...op });
const ruta = (g, pts, s = 1, cerrar = true) => { g.beginPath(); pts.forEach(([x, y], k) => (k ? g.lineTo(x * s, y * s) : g.moveTo(x * s, y * s))); if (cerrar) g.closePath(); };
const ICONO = {
  rayo: (g, s) => { ruta(g, [[.07, -.24], [-.15, .12], [-.01, .12], [-.07, .36], [.16, 0], [.02, 0]], s); g.fill(); },
  calor: (g, s) => { for (const x of [-.17, 0, .17]) { g.beginPath(); g.moveTo(x * s, .3 * s); g.bezierCurveTo((x - .13) * s, .14 * s, (x + .13) * s, 0, x * s, -.14 * s); g.stroke(); } },
  aspa: (g, s) => { for (let k = 0; k < 3; k++) { g.save(); g.translate(0, .1 * s); g.rotate(k * TAU / 3); g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(.2 * s, -.1 * s, .06 * s, -.25 * s); g.quadraticCurveTo(-.08 * s, -.14 * s, 0, 0); g.fill(); g.restore(); } },
  frio: (g, s) => { for (let k = 0; k < 3; k++) { g.save(); g.translate(0, .1 * s); g.rotate(k * PI / 3); g.beginPath(); g.moveTo(0, -.24 * s); g.lineTo(0, .24 * s); for (const q of [-1, 1]) { g.moveTo(0, q * .15 * s); g.lineTo(.07 * s, q * .22 * s); g.moveTo(0, q * .15 * s); g.lineTo(-.07 * s, q * .22 * s); } g.stroke(); g.restore(); } },
};
const aviso = (a, b, ic) => (g, w, h) => {
  const s = h * .74; g.save(); g.translate(h * .5, h * .53); g.lineJoin = g.lineCap = 'round';
  ruta(g, [[0, -.5], [.55, .42], [-.55, .42]], s); g.fillStyle = g.strokeStyle = '#ffc27a'; g.lineWidth = s * .14; g.stroke(); g.fill();
  g.fillStyle = g.strokeStyle = '#1a1024'; g.lineWidth = s * .065; ICONO[ic](g, s); g.restore();
  escribir(g, a, h * 1.08, h * .36, h * .3, { al: 'left', color: '#ffc27a', max: w - h * 1.1 });
  escribir(g, b, h * 1.08, h * .7, h * .22, { al: 'left', f: 'c', peso: 600, color: '#d9cff5', max: w - h * 1.1 });
};
const ficha = (titulo, filas) => (g, w, h) => {
  g.fillStyle = '#b9b0d8'; g.beginPath(); g.roundRect(1, 1, w - 2, h - 2, 10); g.fill();
  g.fillStyle = '#241a44'; g.beginPath(); g.roundRect(7, 7, w - 14, h * .24, 6); g.fill();
  escribir(g, titulo, 16, 7 + h * .12, h * .13, { al: 'left', color: '#efe9ff', max: w - 32 });
  const p = (h * .7) / filas.length;
  filas.forEach(([a, b], k) => { const y = h * .29 + p * (k + .5); escribir(g, a, 14, y, p * .62, { al: 'left', f: 'c', peso: 600, color: '#2a1f4d', max: w * .5 }); escribir(g, b, w - 14, y, p * .62, { al: 'right', f: 'm', peso: 600, color: '#2a1f4d', max: w * .46 }); });
};
const CALCOS = {
  blanco: [12, 12, (g, w, h) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); }],
  sombra: [160, 160, (g, w, h) => { g.fillStyle = 'rgba(255,255,255,.075)'; for (let k = 0; k < 34; k++) { const q = 2 + k * 1.15; g.beginPath(); g.roundRect(q, q, w - q * 2, h - q * 2, Math.max(4, 40 - k)); g.fill(); } }],
  halo: [160, 160, (g, w) => { const d = g.createRadialGradient(w / 2, w / 2, 2, w / 2, w / 2, w / 2 - 1); [[0, 1], [.25, .62], [.5, .28], [.75, .08], [1, 0]].forEach(([q, a]) => d.addColorStop(q, `rgba(255,255,255,${a})`)); g.fillStyle = d; g.fillRect(0, 0, w, w); }],
  rampa: [24, 160, (g, w, h) => { const d = g.createLinearGradient(0, 0, 0, h); [[0, 1], [.2, .55], [.5, .2], [1, 0]].forEach(([q, a]) => d.addColorStop(q, `rgba(255,255,255,${a})`)); g.fillStyle = d; g.fillRect(0, 0, w, h); }],
  reflejo: [160, 320, (g, w, h) => { for (const [x, a, q] of [[-60, .20, 70], [30, .10, 26], [96, .15, 46]]) { ruta(g, [[x, h], [x + q, h], [x + q + 130, 0], [x + 130, 0]]); const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, `rgba(255,255,255,${a})`); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fill(); } }],
  vortice: [256, 256, (g, w) => { g.translate(w / 2, w / 2); g.lineCap = 'round'; for (let k = 0; k < 9; k++) { g.save(); g.rotate(k * TAU / 9); for (let j = 0; j < 14; j++) { g.beginPath(); const r = 30 + j * 6.6; g.arc(0, 0, r, j * .16, j * .16 + .5); g.strokeStyle = `rgba(255,255,255,${.06 + .16 * Math.sin(j / 13 * PI)})`; g.lineWidth = 7; g.stroke(); } g.restore(); } }],
  franjas: [512, 48, (g, w, h) => { g.fillStyle = '#1c1430'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9a058'; for (let x = -h; x < w; x += 64) { ruta(g, [[x, h], [x + 32, h], [x + 32 + h, 0], [x + h, 0]]); g.fill(); } }],
  flechas: [240, 60, (g, w, h) => { g.strokeStyle = '#fff'; g.lineWidth = 11; g.lineJoin = 'miter'; for (let k = 0; k < 4; k++) { g.globalAlpha = .4 + k * .2; ruta(g, [[14 + k * 56, 8], [40 + k * 56, h / 2], [14 + k * 56, h - 8]], 1, false); g.stroke(); } }],
  giro: [160, 160, (g, w) => { g.translate(w / 2, w / 2); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 10; g.beginPath(); g.arc(0, 0, 62, -2.5, -.75); g.stroke(); g.rotate(-.75); g.translate(62, 0); ruta(g, [[-17, -6], [17, -6], [0, 24]]); g.fill(); }],
  bomba: [420, 72, letra('BOMBA P-1', 58)], bombaSub: [520, 40, letra('REFRIGERANTE · CIRCUITO PRIMARIO', 26, { f: 'm', peso: 600 })],
  fichaBomba: [300, 190, ficha('BOMBA CENTRÍFUGA', [['Caudal', '340 L/s'], ['Presión', '18,0 MPa'], ['Rodete', '7 álabes'], ['Serie', 'MLK-0427']])],
  rearme: [250, 60, letra('REARME', 48)], movimiento: [470, 112, aviso('PIEZAS EN MOVIMIENTO', 'No abrir la mirilla en marcha', 'aspa')],
  entrada: [230, 48, letra('ENTRADA', 38)], salida: [200, 48, letra('SALIDA', 38)], caliente: [250, 48, letra('CALIENTE', 38)], frio: [130, 48, letra('FRÍO', 38)],
  cambiador: [720, 72, letra('INTERCAMBIADOR E-1', 58)], quema: [470, 112, aviso('SUPERFICIE CALIENTE', 'Hasta 310 °C a plena carga', 'calor')],
  d2: [230, 200, (g, w, h) => { escribir(g, 'D', w * .4, h * .47, 170, { peso: 900 }); escribir(g, '2', w * .82, h * .74, 86, { peso: 900 }); }],
  deuterio: [420, 72, letra('DEUTERIO', 58)], crio: [470, 48, letra('CRIOGÉNICO · −250 °C', 32, { f: 'm', peso: 600 })], hielo: [470, 112, aviso('LÍQUIDO CRIOGÉNICO', 'Usar guantes aislantes', 'frio')],
  generador: [720, 64, letra('GENERADOR DE CAMPO', 50)], tension: [440, 112, aviso('ALTA TENSIÓN', 'No abrir con carga', 'rayo')], cargaTxt: [150, 40, letra('CARGA', 28)],
  tobera: [640, 64, letra('TOBERA DE POPA', 52)], succion: [470, 112, aviso('ZONA DE SUCCIÓN', 'Mantener la distancia en marcha', 'aspa')], plasma: [240, 48, letra('PLASMA', 38)],
  grados: [2040, 40, (g, w, h) => { for (let k = 0; k < 360; k += 3) { const x = k / 360 * w + 3; g.fillStyle = k % 30 ? 'rgba(255,255,255,.6)' : '#fff'; g.fillRect(x, 0, k % 30 ? 2 : 4, k % 15 ? 10 : 20); if (k % 30 === 0) escribir(g, String(k), x + 10, 27, 22, { f: 'm', peso: 600, al: 'left' }); } }],
  termica: [560, 44, letra('PLACA TÉRMICA · 38 °C', 32)], huella: [96, 96, (g) => { g.fillStyle = '#fff'; const el = (x, y, a, b, r) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, TAU); g.fill(); }; el(48, 64, 23, 19, 0); el(17, 43, 9, 13, -.4); el(37, 24, 10, 14, -.12); el(60, 24, 10, 14, .12); el(80, 43, 9, 13, .4); }],
  turno: [220, 48, letra('TURNO', 40)], arranque: [260, 40, letra('ARRANQUE', 30)], regulador: [330, 48, letra('REGULADOR', 38)], auto: [130, 40, letra('AUTO', 30)], manual: [180, 40, letra('MANUAL', 30)],
  vital: [300, 34, letra('SOPORTE VITAL', 24)], auxiliar: [280, 34, letra('RED AUXILIAR', 24)], campo: [160, 34, letra('CAMPO', 24)], inyeccion: [220, 34, letra('INYECCIÓN', 24)], sistemas: [200, 34, letra('SISTEMAS', 24)],
  guardia: [180, 34, letra('GUARDIA', 24)], historico: [220, 34, letra('HISTÓRICO', 24)], mensajes: [200, 34, letra('MENSAJES', 24)], anillos: [420, 34, letra('ANILLO 1     ANILLO 2     ANILLO 3', 24)], fijar: [140, 40, letra('FIJAR', 30)],
  calibra: [560, 44, letra('CALIBRACIÓN DEL CAMPO', 34)], malkevnia: [560, 72, letra('MALKEVNIA', 60)], maquinas: [560, 36, letra('SALA DE MÁQUINAS · CONTROL', 25, { f: 'm', peso: 600 })],
  regla: [44, 220, (g, w, h) => { g.fillStyle = '#fff'; for (let k = 0; k <= 20; k++) { const y = 6 + k * (h - 14) / 20; g.fillRect(0, y, k % 5 ? 12 : 22, 2.4); if (k % 5 === 0) escribir(g, String(10 - k / 2), 42, y + 1, 18, { f: 'm', peso: 600, al: 'right' }); } }],
  escala: [150, 150, (g, w) => { g.translate(w / 2, w / 2); g.strokeStyle = '#fff'; for (let k = 0; k <= 20; k++) { const a = (-225 + k * 13.5) * PI / 180; g.lineWidth = k % 5 ? 2.5 : 5; g.beginPath(); g.moveTo(Math.cos(a) * 60, Math.sin(a) * 60); g.lineTo(Math.cos(a) * (k % 5 ? 66 : 72), Math.sin(a) * (k % 5 ? 66 : 72)); g.stroke(); } }],
  codigo: [120, 44, (g, w, h) => { const r = azar(5); g.fillStyle = '#fff'; for (let x = 2; x < w - 4;) { const q = 1 + Math.floor(r() * 4); g.fillRect(x, 0, q, h); x += q + 1 + Math.floor(r() * 4); } }],
  taller: [420, 64, letra('HERRAMIENTAS', 48)], repuestos: [360, 64, letra('REPUESTOS', 48)], cuadro: [560, 64, letra('CUADRO ELÉCTRICO', 48)],
  juntas: [170, 40, letra('JUNTAS', 28)], fusibles: [190, 40, letra('FUSIBLES', 28)], filtros: [170, 40, letra('FILTROS', 28)], sensores: [200, 40, letra('SENSORES', 28)], tornillos: [220, 40, letra('TORNILLERÍA', 28)], bobinas: [180, 40, letra('BOBINAS', 28)],
};
const ATLAS = { w: 2048, h: 0 };
const RECT = (() => {
  const r = {}; let x = 4, y = 4, fila = 0;
  for (const [k, [w, h]] of Object.entries(CALCOS).sort((a, b) => b[1][1] - a[1][1])) {
    if (x + w + 4 > ATLAS.w) { x = 4; y += fila + 8; fila = 0; }
    r[k] = { x, y, w, h }; x += w + 8; fila = Math.max(fila, h);
  }
  ATLAS.h = Math.ceil((y + fila + 4) / 32) * 32;
  return r;
})();

/* ---------- Recursos comunes a todas las piezas, con recuento de usos ---------- */
const comunes = { usos: 0, atlas: null, ruido: null };
function pintarAtlas(c) {
  const g = c.getContext('2d'), e = c.width / ATLAS.w;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, c.width, c.height);
  g.fillStyle = 'rgba(255,255,255,.0045)'; g.fillRect(0, 0, c.width, c.height);      // 1/255 de alfa: el blanco no se pierde al filtrar y los bordes no se oscurecen
  for (const k in CALCOS) { const { x, y, w, h } = RECT[k]; g.save(); g.setTransform(e, 0, 0, e, x * e, y * e); g.beginPath(); g.rect(0, 0, w, h); g.clip(); CALCOS[k][2](g, w, h); g.restore(); }
}
function tomar(calidad) {
  if (comunes.usos++ === 0) {
    const e = calidad === 'baja' ? .5 : 1, c = document.createElement('canvas'); c.width = ATLAS.w * e; c.height = ATLAS.h * e;
    pintarAtlas(c);
    const t = comunes.atlas = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.compartido = true;
    // si las letras de la nave aún no habían llegado, el atlas se repinta una vez
    document.fonts?.load && Promise.all(['700 40px "Orbitron"', '600 20px "JetBrains Mono"', '600 20px "Exo 2"'].map(f => document.fonts.load(f, 'ÁÉáé₂'))).then(() => { if (comunes.atlas === t) { pintarAtlas(c); t.needsUpdate = true; } }).catch(() => {});
    comunes.ruido = texturaRuido();
  }
  return comunes;
}
function soltar() { if (--comunes.usos <= 0) { comunes.usos = 0; comunes.atlas?.dispose(); comunes.ruido?.dispose(); comunes.atlas = comunes.ruido = null; } }

// Ruido que se repite: R grano, G manchas, B rayas, A chispas de escarcha
function texturaRuido() {
  const N = 128, d = new Uint8Array(N * N * 4), r = azar(7), sv = t => t * t * (3 - 2 * t);
  const capa = (cx, cy = cx) => { const g = Array.from({ length: cx * cy }, r); return (x, y) => { const u = x / N * cx, v = y / N * cy, i = Math.floor(u), j = Math.floor(v), a = sv(u - i), b = sv(v - j), G = (p, q) => g[(q % cy) * cx + p % cx]; return (G(i, j) * (1 - a) + G(i + 1, j) * a) * (1 - b) + (G(i, j + 1) * (1 - a) + G(i + 1, j + 1) * a) * b; }; };
  const a = capa(32), b = capa(64), c = capa(4), e = capa(9), f = capa(20), s1 = capa(5, 128), s2 = capa(11, 128), con = (v, k) => clamp01(.5 + (v - .5) * k);
  for (let y = 0, q = 0; y < N; y++) for (let x = 0; x < N; x++, q += 4) {
    d[q] = 255 * con(a(x, y) * .45 + b(x, y) * .35 + r() * .2, 1.7); d[q + 1] = 255 * con(c(x, y) * .5 + e(x, y) * .3 + f(x, y) * .2, 1.9);
    d[q + 2] = 255 * con(s1(x, y) * .6 + s2(x, y) * .4, 1.6); d[q + 3] = 255 * r();
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; t.userData.compartido = true;
  return t;
}

/* =====================================================================================
   Los dos programas comunes: sólido y calco
   ===================================================================================== */
// Canales de luz: 1–11 smqLuz[i] · 12 tecla que parpadea · 13 barra (encendida si smqNivel > fase) · 14 bobina · 15 vúmetro (fase = columna·12 + segmento)
const VERT_SOLIDO = /* glsl */`
attribute vec4 aCol, aMat;
#ifdef CON_LARGO
attribute float aLargo; varying float vLargo; uniform vec3 smqEje;
#endif
uniform float smqTiempo, smqActividad, smqAlerta, smqNivel, smqInestable; uniform vec3 smqLuz[12];
varying vec4 vPin; varying vec3 vDat, vEmi, vObj, vNob; varying float vAlt;
float az(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }`;
const VERT_SOLIDO_2 = /* glsl */`
#include <begin_vertex>
vPin = aCol; vObj = position; vNob = normal;
{
  int cn = int(aMat.z * 255. + .5); float f = aMat.w; vec3 k = vec3(0.), tinte = pow(aCol.rgb, vec3(2.2));
  vDat = vec3(aMat.xy, cn == 0 ? f : 0.); if (cn > 0) vPin.rgb *= cn == 12 ? .58 : .36;
  if (cn > 0 && cn < 12) k = smqLuz[cn];
  else if (cn == 12) {
    float h = az(f * 913. + 1.7), h2 = az(f * 377. + 9.1);
    float on = step(.6 - .28 * smqActividad, az(floor(smqTiempo * (.16 + h * .6) + h2 * 20.) * 1.37 + f * 211.));
    float b = mix(.07, .22 + .62 * h2 * h2, on) * (.35 + .65 * smqActividad);
    float avisa = step(h, .36) * smoothstep(.02, .3, smqAlerta), lat = .5 + .5 * sin(smqTiempo * mix(2.4, 4.4, smqAlerta) - position.x * 1.5);
    tinte = mix(tinte, mix(vec3(1., .52, .18), vec3(1., .10, .25), smoothstep(.55, .95, smqAlerta)), avisa);
    k = vec3(mix(b, .12 + 1.5 * lat * lat, avisa));
  }
  else if (cn == 13) k = vec3(mix(.05, .85, smoothstep(f - .012, f + .012, smqNivel)));
  else if (cn == 14) { float q = az(floor(smqTiempo * 17.) + f * 91.7); k = smqLuz[1] * (.92 + .08 * sin(smqTiempo * 1.7 + f * 40.)) * mix(1., q < .5 ? .1 + q * .5 : 1.3, smqInestable); }
  else if (cn == 15) { float c = floor(f * 255. / 12. + .001), s = f * 255. - c * 12.; float n = .42 + .26 * sin(smqTiempo * (1.1 + c * .37) + c * 2.1) + .2 * sin(smqTiempo * (2.9 + c * .21) + c * 4.7); k = vec3(mix(.05, .95, step(s / 12., n * (.3 + .7 * smqActividad)))); }
  vEmi = tinte * k;
}
#ifdef CON_LARGO
vLargo = aLargo;
if (aLargo > .5 && aLargo < 9.) { float u = smqTiempo * .13 + aLargo * .37, p = floor(u); transformed += smqEje * (mix(az(p + aLargo * 7.3), az(p + 1. + aLargo * 7.3), smoothstep(0., .16, fract(u))) - .5); }   // deslizadores motorizados
#endif
vAlt = (modelMatrix * vec4(transformed, 1.)).y;`;
const FRAG_SOLIDO = /* glsl */`
uniform sampler2D smqRuido; uniform float smqDetalle, smqTiempoF, smqActividadF;
#ifdef CON_LARGO
varying float vLargo;
#endif
varying vec4 vPin; varying vec3 vDat, vEmi, vObj, vNob; varying float vAlt;`;
const FRAG_SOLIDO_2 = /* glsl */`
vec3 pin = pow(vPin.rgb, vec3(2.2)); float oc = vPin.a, rug = vDat.x, met = vDat.y; vec3 emi = vEmi;
if (smqDetalle > .5) {
  vec3 an = abs(vNob); vec2 q = an.y > max(an.x, an.z) ? vObj.xz : an.x > an.z ? vObj.zy : vObj.xy;
  vec4 g1 = texture2D(smqRuido, q * 1.07), g2 = texture2D(smqRuido, q * 5.3 + .31);
  vec3 dP = fwidth(vObj), dN = fwidth(vNob); float esc = dP.x + dP.y + dP.z, curva = (dN.x + dN.y + dN.z) / max(esc, 1e-5);
  // desgaste: en los cantos (curvatura alta) la pintura deja ver el metal
  float pintada = smoothstep(.15, .3, met) * (1. - smoothstep(.65, .8, met));
  float borde = smoothstep(45., 150., curva) * (1. - smoothstep(.006, .022, esc)) * smoothstep(.30, .58, g2.r * .5 + g1.g * .5) * pintada * .8;
  pin = mix(pin, vec3(.36, .32, .52), borde); rug = mix(rug, .33, borde); met = mix(met, .9, borde);
  rug = clamp(rug + (g1.g - .5) * .26 + (g2.r - .5) * .12 + (g2.b - .5) * .10 * met, .07, 1.);
  pin *= .80 + .40 * mix(g1.g, g1.r, .35);
  if (vDat.z > .01) {   // escarcha
    vec3 w = an * an * an; w /= w.x + w.y + w.z;
    vec4 e1 = texture2D(smqRuido, vObj.zy * 1.9) * w.x + texture2D(smqRuido, vObj.xz * 1.9) * w.y + texture2D(smqRuido, vObj.xy * 1.9) * w.z;
    vec4 e2 = texture2D(smqRuido, vObj.zy * 8.1) * w.x + texture2D(smqRuido, vObj.xz * 8.1) * w.y + texture2D(smqRuido, vObj.xy * 8.1) * w.z;
    float m = smoothstep(.80, .22, e1.g * .5 + e2.r * .5 + (.5 - vDat.z) * .5);
    pin = mix(pin, vec3(.66, .68, .90) * (.80 + .3 * e2.r), m); rug = mix(rug, .82, m); met *= 1. - m;
    emi += vec3(.55, .62, 1.) * m * (.012 + .5 * smoothstep(.93, 1., e2.a) * smoothstep(.45, .8, e1.r));
  }
}
#ifdef CON_LARGO
if (vLargo > 9.) { float s = fract(vLargo * .55 - smqTiempoF * .8); emi += pin * (.10 + 3. * pow(s, 9.)) * smqActividadF; }   // pulsos de datos
#endif
oc *= .45 + .55 * smoothstep(-.03, .42, vAlt);
diffuseColor.rgb = pin * oc;`;
const FRAG_SOLIDO_3 = /* glsl */`
{
  vec3 nw = inverseTransformDirection(normal, viewMatrix); float bf = 1. - saturate(dot(normal, normalize(vViewPosition))); bf *= bf * bf;
  totalEmissiveRadiance += emi + oc * (pin * mix(vec3(.035, .022, .07), vec3(.20, .17, .32), .5 + .5 * nw.y) + vec3(.050, .034, .115) * bf);   // rebote de la sala y contraluz
}`;
function compilarSolido(sh) {
  Object.assign(sh.uniforms, this.userData.U);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_SOLIDO).replace('#include <begin_vertex>', VERT_SOLIDO_2);
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + FRAG_SOLIDO).replace('#include <color_fragment>', FRAG_SOLIDO_2)
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(.75));')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rug;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = met;').replace('#include <emissivemap_fragment>', FRAG_SOLIDO_3);
}
// Calco: tinta × tinte, con brillo propio, modo aditivo (luz o reflejo de vidrio) y rugosidad por vértice. Salida premultiplicada.
function compilarCalco(sh) {
  Object.assign(sh.uniforms, this.userData.U);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aCol, aMat; attribute float aEsp; uniform vec3 smqLuz[12]; varying vec4 vTin; varying vec3 vCal; varying vec3 vBri;')
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTin = vec4(pow(aCol.rgb, vec3(2.2)), aCol.a); vCal = vec3(aMat.y, aMat.w, aEsp); { int cn = int(aMat.z * 255. + .5); vBri = aMat.x * 4. * (cn == 0 ? vec3(1.) : smqLuz[cn]); }');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vTin; varying vec3 vCal; varying vec3 vBri;')
    .replace('#include <map_fragment>', 'vec4 tx = texture2D(map, vMapUv); vec3 tinta = tx.rgb * vTin.rgb; diffuseColor = vec4(tinta * (1. - vCal.x), clamp((tx.a - .006) * 1.01, 0., 1.) * vTin.a);')
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vCal.y;')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = tinta * vBri;')
    .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= vCal.z; material.specularF90 *= vCal.z;')
    .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(.35));')
    .replace('#include <premultiplied_alpha_fragment>', 'gl_FragColor.rgb *= gl_FragColor.a; gl_FragColor.a *= 1. - vCal.x;');
}

// Geometría de las piezas repetidas (misma forma y calidad): se construye una vez y se comparte
const hechas = new Map();
function geometrias({ S, C }, largo) {
  const r = {};
  if (S.i.length) { const g = r.solido = new THREE.BufferGeometry(); g.setAttribute('position', f32(S.p, 3)); g.setAttribute('normal', f32(S.n, 3)); g.setAttribute('aCol', b8(S.c, 4)); g.setAttribute('aMat', b8(S.m, 4)); if (largo) g.setAttribute('aLargo', f32(S.l, 1)); g.setIndex(indices(S.i, S.p.length / 3)); }
  if (C.i.length) { const g = r.calco = new THREE.BufferGeometry(); g.setAttribute('position', f32(C.p, 3)); g.setAttribute('normal', f32(C.n, 3)); g.setAttribute('uv', f32(C.u, 2)); g.setAttribute('aCol', b8(C.c, 4)); g.setAttribute('aMat', b8(C.m, 4)); g.setAttribute('aEsp', b8(C.e, 1)); g.setIndex(indices(C.i, C.p.length / 3)); }
  return r;
}
// Taller: uniformes, materiales y montaje de una pieza
function taller(nombre, { entorno = null, calidad = 'alta', largo = false } = {}) {
  const com = tomar(calidad), group = new THREE.Group(); group.name = 'maquinaria-' + nombre;
  densidad = porCalidad(calidad, [.85, .8, .75]);
  const tiempo = { value: 0 }, act = { value: 1 };
  const U = { smqTiempo: tiempo, smqTiempoF: tiempo, smqActividad: act, smqActividadF: act, smqAlerta: { value: 0 }, smqNivel: { value: 0 }, smqInestable: { value: 0 }, smqEje: { value: V3() }, smqDetalle: { value: nivelCalidad(calidad) > 0 ? 1 : 0 },
    smqLuz: { value: Array.from({ length: 12 }, () => V3(1, 1, 1)) }, smqRuido: { value: com.ruido } };
  const solido = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, envMap: entorno, envMapIntensity: 1 });
  solido.userData.U = U; solido.onBeforeCompile = compilarSolido; if (largo) solido.defines = { ...solido.defines, CON_LARGO: '' };
  solido.customProgramCacheKey = () => (largo ? 'maquina-solido-largo' : 'maquina-solido');
  const calco = new THREE.MeshStandardMaterial({ map: com.atlas, roughness: 1, metalness: 0, envMap: entorno, envMapIntensity: 1, transparent: true, premultipliedAlpha: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  calco.userData.U = { smqLuz: U.smqLuz }; calco.onBeforeCompile = compilarCalco; calco.customProgramCacheKey = () => 'maquina-calco';
  solido.userData.ilumTipo = calco.userData.ilumTipo = 'propio';      // ya llevan su textura en el shader: el módulo de iluminación no debe ponerles otra
  const usadas = [], colgar = (g, padre) => { for (const n in g) padre.add(new THREE.Mesh(g[n], n === 'solido' ? solido : calco)); };
  let vivo = true;
  return {
    group, U, solido, calco, seg: n => Math.max(8, Math.round(n * porCalidad(calidad, [.55, .8, 1]))),
    // sube una obra a la GPU: una malla opaca y, si hay, otra de calcos y vidrios
    montar(o, padre = group) { colgar(geometrias(o, largo), padre); },
    // igual, pero construye solo la primera vez; devuelve los datos que devolviera construir(o)
    pieza(clave, construir, padre = group) {
      const id = [nombre, calidad, ...clave].join('|'); let h = hechas.get(id);
      if (!h) { const o = new Obra(), datos = construir(o), g = geometrias(o, largo); for (const n in g) g[n].userData.compartido = true; h = { id, g, datos, usos: 0 }; hechas.set(id, h); }
      h.usos++; usadas.push(h); colgar(h.g, padre); return h.datos;
    },
    luz(i, c, k) { U.smqLuz.value[i].set(c.r * k, c.g * k, c.b * k); },
    nivel(i, k) { U.smqLuz.value[i].setScalar(k); },
    reloj(t) { tiempo.value = t % 3600; },
    fin(api) { return { group, setCalidad(c) { U.smqDetalle.value = nivelCalidad(c) > 0 ? 1 : 0; }, dispose() { if (!vivo) return; vivo = false; liberar(group); for (const h of usadas) if (--h.usos === 0) { for (const n in h.g) h.g[n].dispose(); hechas.delete(h.id); } soltar(); }, ...api }; },
  };
}
const _c = new THREE.Color();
const mezcla = (a, b, t) => _c.copy(a).lerp(b, clamp01(t));
const escalon = (a, b, x) => { x = clamp01((x - a) / (b - a)); return x * x * (3 - 2 * x); };

/* ---------- Piezas pequeñas que se repiten ---------- */
// Brida con la cara en el origen del marco y mirando a +Y; el cuello queda por detrás
function brida(o, r, { R = r * 1.75, e = .02, n = 8, cuello = .05, seg = 28, pin = PIN.acero } = {}) {
  o.s(torno([[r * 1.03, -cuello - e], [r * 1.03, -e], [R, -e], [R, 0], [r * .86, 0]], seg, { b: .003 }), pin);
  o.s(disco(r * .88, seg), PIN.negro, [0, -.006, 0]);
  for (let k = 0; k < n; k++) { const a = (k + .5) / n * TAU, q = (R + r * 1.03) / 2; o.s(perno(.0085, .009), PIN.aceroOsc, [Math.cos(a) * q, -e, Math.sin(a) * q], [PI, 0, 0]); }
}
const pernos = (o, puntos, r = .009, h = .008, pin = PIN.aceroOsc, rot = null) => { for (const p of puntos) o.s(perno(r, h), pin, p, rot); };
// Cuna que abraza por abajo un cilindro de radio r (centro en el origen, base a −alto), extruida en Z centrada
const cuna = (r, alto, base, prof) => {
  const c = [[-base / 2, -alto], [base / 2, -alto], [base / 2, -alto + .035], [r * .98 + .035, -r * .55], [r * 1.0 + .03, -r * .22]];
  for (let k = 0; k <= 14; k++) { const a = -.2 - (PI - .4) * k / 14; c.push([Math.cos(a) * (r + .004), Math.sin(a) * (r + .004)]); }
  c.push([-r * 1.0 - .03, -r * .22], [-r * .98 - .035, -r * .55], [-base / 2, -alto + .035]);
  return extruir(c, prof, { b: .006 });
};

/* =====================================================================================
   Cuerpo de válvula de compuerta: tubería por el eje X, vástago hacia +Z
   ===================================================================================== */
export function crearSoporteValvula({ radio = .08, entorno = null, calidad = 'alta' } = {}) {
  const k = taller('valvula', { entorno, calidad }), r = radio, L = r * 1.9;
  k.pieza([radio], o => {
  o.s(torno([[r * 1.04, -L], [r * 1.12, -L * .72], [r * 1.42, -L * .4], [r * 1.56, 0], [r * 1.42, L * .4], [r * 1.12, L * .72], [r * 1.04, L]], k.seg(32), { suave: 60 }), PIN.casco, null, EJE_X);
  o.s(torno([[r * 1.5, -.012], [r * 1.66, -.012], [r * 1.66, .012], [r * 1.5, .012]], k.seg(32), { b: .003 }), PIN.cascoOsc, null, EJE_X);
  for (const s of [-1, 1]) o.hacia([s * (L + .012), 0, 0], V3(s, 0, 0), () => brida(o, r, { cuello: .02, e: .018, seg: k.seg(28) }));
  // cuello, bonete con pernos, puente y vástago
  o.con(null, EJE_Z, () => {
    o.s(torno([[r * .95, r * .9], [r * .82, r * 1.3], [r * .82, .128]], k.seg(24), { suave: 60 }), PIN.casco);
    o.s(torno([[r * .8, .122], [r * 1.12, .122], [r * 1.12, .138], [r * .5, .138]], k.seg(28), { b: .003 }), PIN.acero);
    o.s(torno([[r * 1.1, .138], [r * 1.1, .15], [r * .62, .156], [r * .42, .176], [r * .3, .178]], k.seg(28), { b: .003 }), PIN.cascoClaro);
    for (let j = 0; j < 6; j++) { const a = (j + .5) / 6 * TAU; o.s(perno(.0075, .009), PIN.aceroOsc, [Math.cos(a) * r * .92, .15, Math.sin(a) * r * .92]); }
    for (const s of [-1, 1]) { o.s(caja(.014, .062, .026, .004), PIN.cascoOsc, [s * r * .52, .186, 0]); }
    o.s(caja(r * 1.3, .012, .03, .004), PIN.cascoOsc, [0, .214, 0]);
    o.s(torno([[.021, .170], [.021, .188], [.012, .188]], 6, { b: .003, facetas: true }), PIN.laton);
    const f = []; for (let j = 0; j <= 16; j++) f.push([j % 2 ? .0095 : .0115, .186 + j * .0036]); o.s(torno([...f, [0, .2436]], 14, { b: .001, suave: 80 }), PIN.cromo);
    o.s(torno([[.019, .218], [.019, .226], [.0, .226]], 18, { b: .002 }), PIN.laton);
  });
  // indicador de apertura y tapón de purga
  o.s(caja(.006, .05, .012, .002), PIN.cromo, [r * .74, 0, .186], EJE_Z);
  o.hacia([0, -r * 1.5, 0], V3(0, -1, 0), () => { o.s(torno([[.016, 0], [.016, .012], [0, .012]], 6, { facetas: true, b: .003 }), PIN.laton); });
  });
  const eje = new THREE.Object3D(); eje.position.set(0, 0, .24); k.group.add(eje);
  const x = L + .012;
  return k.fin({ ejeVolante: eje, colision: [-x, -r * 1.75, x, .26], conexiones: { a: { pos: V3(-x, 0, 0), dir: V3(-1, 0, 0) }, b: { pos: V3(x, 0, 0), dir: V3(1, 0, 0) } }, update() {} });
}

/* =====================================================================================
   Bomba de refrigerante
   ===================================================================================== */
export function crearBomba({ entorno = null, calidad = 'alta' } = {}) {
  const k = taller('bomba', { entorno, calidad }), o = new Obra(), sg = k.seg;
  const cuerpo = new THREE.Group(); k.group.add(cuerpo);             // lo que vibra; la bancada y las bridas no se mueven
  const bx = -.13, by = .53, zb = .04, ESP = .24;                    // eje del rodete y cara trasera de la voluta
  // bancada con patas de goma, vigas y bandeja
  o.sombra(1.36, 1.16, 0, 0, .85);
  for (const x of [-.45, .45]) for (const z of [-.35, .35]) o.s(torno([[.05, 0], [.055, .012], [.04, .045], [0, .045]], 20, { b: .004 }), PIN.goma, [x, 0, z]);
  o.s(extruir(rect(1.1, .9, .05), .05, { b: .008 }), PIN.cascoOsc, [0, .045, 0], [-PI / 2, 0, 0]);
  o.s(extruir(rect(1.02, .82, .04), .012, { b: .004 }), PIN.oscuro, [0, .092, 0], [-PI / 2, 0, 0]);
  pernos(o, [[-.49, .095, -.39], [.49, .095, -.39], [-.49, .095, .39], [.49, .095, .39]], .014, .012, PIN.acero);
  o.c('franjas', [0, .07, .4512], null, { w: .96, h: .036, rug: .6 });
  for (const s of [-1, 1]) o.c('franjas', [s * .5512, .07, 0], [0, s * PI / 2, 0], { w: .78, h: .036, rug: .6 });
  // cunas del conjunto
  for (const z of [-.33, -.10]) o.con([bx, by, z], null, () => o.s(cuna(.19, by - .1, .44, .045), PIN.casco, [0, 0, -.022]));
  o.s(caja(.40, .10, .20, .012), PIN.casco, [bx, .15, .16]);
  o.s(caja(.30, .10, .15, .012), PIN.cascoOsc, [bx, .21, .16]);

  // voluta: espiral que se abre hasta la salida tangencial
  const R0 = .285, R1 = .395, w = .17, fi = Math.acos((-R1 + w) / R0), H = .36, esp = [];
  for (let j = 0, n = sg(56); j <= n; j++) { const u = j / n, a = PI + (PI + fi) * u, r = R1 + (R0 - R1) * u; esp.push([r * Math.cos(a), r * Math.sin(a)]); }
  esp.push([-R1 + w, .22], [-R1 + w, H], [-R1, H]);
  o.con([bx, by, zb], null, () => {
    o.s(extruir(esp, ESP, { b: .026, huecos: [circulo(.205, sg(48))], suave: 50 }), PIN.casco);
    // nervio perimetral, pernos y aro mecanizado de la mirilla
    const ner = esp.slice(0, -3).map(([x, y]) => [x * 1.045, y * 1.045]), den = esp.slice(0, -3).map(([x, y]) => [x * .96, y * .96]).reverse();
    o.s(extruir([...ner, ...den], .022, { b: .005, suave: 50 }), PIN.cascoClaro, [0, 0, ESP / 2 - .011]);
    for (let j = 1; j < 15; j++) { const u = j / 15, a = PI + (PI + fi) * u, r = (R1 + (R0 - R1) * u) * .925; o.s(perno(.0115, .011), PIN.aceroOsc, [r * Math.cos(a), r * Math.sin(a), ESP], EJE_Z); }
    o.s(torno([[.2, 0], [.262, 0], [.262, .014], [.246, .024], [.214, .024], [.2, .012], [.2, 0]], sg(56), { b: .004 }), PIN.acero, [0, 0, ESP - .003], EJE_Z);
    for (let j = 0; j < 16; j++) { const a = j / 16 * TAU; o.s(perno(.0075, .008), PIN.aceroOsc, [Math.cos(a) * .231, Math.sin(a) * .231, ESP + .02], EJE_Z); }
    // cámara del rodete: pared, fondo luminoso (canal 1) y aro de luz junto al cristal
    o.s(torno([[.204, .222], [.204, .035]], sg(48)), { ...PIN.aceroOsc, r: .3 }, null, EJE_Z);
    o.s(torno([[.204, .036], [.17, .036], [.11, .036], [.05, .036], [0, .036]], sg(48)), lampara(0xffffff, 1, 0, { r: .35, g: (x, y, z) => .42 + .58 * Math.hypot(x, z) / .204 }), null, EJE_Z);
    o.s(torno([[.203, .200], [.196, .207], [.196, .214], [.203, .216]], sg(48), { b: .002 }), lampara(0xffffff, 1, 0, { g: () => 1.12 }), null, EJE_Z);
    o.vidrio(torno([[.202, 0], [.17, .010], [.12, .018], [.06, .023], [0, .025]], sg(40), { suave: 80 }), [0, 0, ESP - .004], EJE_Z);
    o.c('reflejo', [.01, 0, ESP + .021], null, { w: .27, h: .30, suma: true, brillo: .06, tinte: 0xbfd0ff, espec: 0 });
    // anillo de estado alrededor de la voluta (canal 2)
    o.s(torno([[.268, 0], [.276, 0], [.276, .006], [.268, .006]], sg(56), { b: .001 }), lampara(0xffffff, 2), [0, 0, ESP - .001], EJE_Z);
    // resplandor de aviso sobre la cara de la voluta (canal 5, solo si está atascada)
    const av = { p: [], n: [], i: [], u: [] };
    for (let j = 0; j <= 40; j++) { const u = j / 40, a = PI + (PI + fi) * u, r = Math.max(.282, (R1 + (R0 - R1) * u) * .94); av.p.push(r * Math.cos(a), r * Math.sin(a), 0, .276 * Math.cos(a), .276 * Math.sin(a), 0); av.n.push(0, 0, 1, 0, 0, 1); av.u.push(.5, 0, .5, 1); if (j) { const q = j * 2; av.i.push(q - 2, q, q + 1, q - 2, q + 1, q - 1); } }
    o.c('rampa', [0, 0, ESP + .0012], null, { geo: orientar(av), suma: true, espec: 0, rug: 1, brillo: .9, k: 5 });
    // purga inferior
    o.hacia([.05, -.335, ESP / 2], V3(.12, -1, 0), () => { o.s(cilindro(.018, .06, 14), PIN.laton); o.s(caja(.07, .012, .014, .004), PIN.rosa, [0, .066, 0]); });
  });
  // tobera de salida: de sección cuadrada a brida redonda
  const sx = bx - R1 + w / 2, sz = zb + ESP / 2;
  o.s(torno([[.094, 0], [.094, .02], [.074, .05], [.072, .09]], sg(28), { b: .006 }), PIN.casco, [sx, by + H - .012, sz]);
  o.hacia([sx, 1.0, sz], V3(0, 1, 0), () => brida(o, .07, { cuello: .05, seg: sg(28) }));
  // motor con aletas, tapa y campana de acoplamiento
  o.con([bx, by, 0], EJE_Z, () => {
    o.s(torno([[.1, .05], [.25, .045], [.25, .02], [.20, -.03], [.17, -.05]], sg(40), { b: .008 }), PIN.cascoOsc);
    o.s(torno([[0, -.43], [.13, -.43], [.17, -.415], [.185, -.38], [.185, -.36]], sg(36), { b: .006, suave: 45 }), PIN.oscuro);
    o.s(torno([[.196, -.385], [.196, -.345], [.17, -.345]], sg(36), { b: .005 }), PIN.acero);
    o.s(torno([[.17, -.36], [.17, -.04]], sg(36)), { ...PIN.casco, c: 0x4b3f80 });
    o.s(torno([[.17, -.07], [.205, -.07], [.205, -.045], [.17, -.045]], sg(36), { b: .005 }), PIN.acero);
    const n = 34; for (let j = 0; j < n; j++) { const a = j / n * TAU; if (Math.abs(Math.atan2(Math.sin(a - PI * 1.5), Math.cos(a - PI * 1.5))) < .3) continue; o.s(caja(.034, .265, .006, .0022), { ...PIN.casco, c: 0x66589f }, [Math.cos(a) * .184, -.207, Math.sin(a) * .184], [0, -a, 0]); }
    for (const r of [.04, .075, .11]) o.s(toro(r, .004, 24, 6), PIN.aceroOsc, [0, -.433, 0]);
  });
  // caja de bornes, cáncamo y latiguillos
  o.s(caja(.15, .10, .16, .012), PIN.cascoOsc, [bx, by + .235, -.21]); o.s(caja(.158, .012, .168, .004), PIN.acero, [bx, by + .289, -.21]);
  o.s(toro(.026, .007, 18, 8), PIN.acero, [bx, by + .235, -.055], [PI / 2, 0, 0]);
  o.s(barrer(camino([V3(bx + .07, by + .24, -.21), V3(.16, by + .24, -.21), V3(.30, by + .42, -.10), V3(.34, by + .30, .09)], .09, 6), .011, 8), PIN.goma);
  o.s(barrer(camino([V3(bx + .10, by + .27, .16), V3(bx + .10, by + .37, .16), V3(.22, by + .37, .16), V3(.225, by + .37, .16)], .04, 5), .006, 7), PIN.cobre);
  // aspiración: del costado +X a la espalda de la voluta
  o.s(barrer(camino([V3(.50, .38, -.12), V3(.16, .38, -.12), V3(.10, .40, .05)], .12, 8), .07, sg(20)), PIN.aceroOsc);
  o.hacia([.55, .38, -.12], V3(1, 0, 0), () => brida(o, .07, { cuello: .04, seg: sg(28) }));
  o.con([.34, .38, -.12], null, () => { o.s(caja(.03, .29, .05, .006), PIN.casco, [0, -.145, 0]); o.s(torno([[.071, -.016], [.082, -.016], [.082, .016], [.071, .016]], sg(24), { b: .003 }), PIN.casco, null, EJE_X); });
  // cuadro de mando sobre poste: aquí se atornilla la palanca de rearme
  o.s(caja(.07, .58, .07, .008), PIN.cascoOsc, [.37, .38, .16]); o.s(caja(.15, .014, .15, .004), PIN.acero, [.37, .105, .16]); pernos(o, [[.315, .112, .105], [.425, .112, .105], [.315, .112, .215], [.425, .112, .215]], .009, .008);
  o.s(caja(.32, .46, .16, .016), PIN.casco, [.37, .88, .165]); o.s(caja(.296, .436, .012, .006), PIN.oscuro, [.37, .88, .246]);
  o.s(caja(.165, .335, .006, .003), PIN.aceroOsc, [.42, .875, .2505]);                                     // chapa libre para la palanca
  o.s(caja(.32, .02, .17, .006), PIN.acero, [.37, 1.118, .165]);
  for (let j = 0; j < 5; j++) o.s(caja(.007, .13, .008, .002), PIN.negro, [.532, .84, .125 + j * .02]);
  o.c('rearme', [.42, 1.068, .2535], null, { h: .026, tinte: PALETA.ambar, brillo: .35 });
  for (let j = 0; j < 10; j++) o.s(caja(.028, .011, .006, .002), lampara(j > 7 ? PALETA.ambar : PALETA.cian, 13, (j + .5) / 10), [.257, .77 + j * .0165, .2535]);   // barra de vueltas
  o.s(torno([[.022, 0], [.022, .008], [.014, .010], [0, .010]], 20, { b: .002 }), PIN.acero, [.257, 1.02, .252], EJE_Z);
  o.s(esfera(.013, 16), lampara(0xffffff, 2), [.257, 1.02, .263]);
  // rótulos
  o.con([bx, .145, .385], [-.42, 0, 0], () => { o.s(caja(.44, .105, .012, .005), PIN.cascoOsc); o.s(caja(.40, .004, .004, .001), lampara(PALETA.cian, 3), [0, -.040, .0062]); o.c('bomba', [0, .012, .0072], null, { h: .046, tinte: PALETA.texto, brillo: .12 }); o.c('bombaSub', [0, -.024, .0072], null, { h: .017, tinte: PALETA.cian, brillo: .15 }); for (const s of [-1, 1]) { o.s(caja(.02, .07, .03, .004), PIN.casco, [s * .16, -.045, -.022]); o.s(perno(.006, .005), PIN.acero, [s * .205, .036, .006], EJE_Z); } });
  o.c('flechas', [sx, by + .17, zb + ESP + .0015], [0, 0, PI / 2], { h: .03, tinte: PALETA.cian, brillo: .5 });
  o.c('salida', [sx, by + .285, zb + ESP + .0015], null, { h: .020, tinte: PALETA.texto });
  o.c('fichaBomba', [bx - .2115, by + .02, -.2], [0, -PI / 2, 0], { w: .13 });
  o.c('movimiento', [.37, .70, .2535], null, { w: .235 });
  k.montar(o, cuerpo);

  // rodete: disco, siete álabes curvados hacia atrás, cubo y una marca que deja ver el giro
  const rod = new THREE.Group(); rod.position.set(bx, by, zb + .062); cuerpo.add(rod);
  const p = new Obra(), al = [], be = [];
  p.s(torno([[0, 0], [.186, 0], [.186, .009], [0, .009]], sg(48), { b: .002 }), { ...PIN.acero, r: .22 }, [0, 0, 0], EJE_Z);
  p.s(torno([[.052, .009], [.050, .05], [.036, .072], [.012, .084], [0, .085]], sg(28), { suave: 60 }), PIN.cromo, null, EJE_Z);
  p.s(perno(.014, .012), PIN.laton, [0, 0, .083], EJE_Z);
  for (let j = 0; j <= 12; j++) { const u = j / 12, r = .046 + .136 * u, a = 1.05 * Math.pow(u, .85), g = .0045 + .002 * Math.sin(u * PI); al.push([r * Math.cos(a) - g * Math.sin(a), r * Math.sin(a) + g * Math.cos(a)]); be.push([r * Math.cos(a) + g * Math.sin(a), r * Math.sin(a) - g * Math.cos(a)]); }
  const hoja = extruir([...be, ...al.reverse()], .058, { b: .002 });
  for (let j = 0; j < 7; j++) p.s(hoja, j ? { ...PIN.cromo, r: .18 } : { c: 0xff9fe0, r: .25, m: .7 }, [0, 0, .008], [0, 0, j / 7 * TAU]);
  p.s(torno([[.150, .062], [.187, .058], [.187, .063], [.150, .067]], sg(48), { b: .001 }), { ...PIN.acero, r: .2 }, null, EJE_Z);
  p.c('vortice', [0, 0, .074], null, { w: .39, h: .39, suma: true, espec: 0, tinte: 0xffffff, brillo: .5, k: 4 });
  k.montar(p, rod);

  let rpm = 0, traba = 0, giro = 0;
  return k.fin({
    colision: [-.55, -.45, .55, .45], puntoRearme: V3(.42, .875, .254), rodete: rod,
    conexiones: { entrada: { pos: V3(.55, .38, -.12), dir: V3(1, 0, 0) }, salida: { pos: V3(sx, 1.0, sz), dir: V3(0, 1, 0) } },
    update(dt, t, { rpm: r = .5, atascada = false, alerta = 0 } = {}) {
      k.reloj(t);
      const at = +atascada || 0; traba = suavizar(traba, at, dt, at > traba ? .15 : .6);
      rpm = suavizar(rpm, r * (1 - traba), dt, r * (1 - traba) < rpm ? .35 : .9);
      giro -= dt * rpm * 13; rod.rotation.z = giro + traba * .035 * Math.sin(t * 47);       // atascada: tiembla sin girar
      const v = traba * .0016 + rpm * .00025; cuerpo.position.set(Math.sin(t * 71) * v, Math.sin(t * 83 + 1) * v, Math.sin(t * 59 + 2) * v * .6);
      const lat = .5 + .5 * Math.sin(t * 4.2), am = Math.max(traba, alerta * .7);
      k.luz(1, mezcla(COL.cian, COL.ambar, am * 1.2), (.12 + .36 * rpm) * (1 - am) + am * (.30 + .85 * lat));
      k.luz(2, mezcla(COL.turquesa, COL.ambar, am * 1.4), .55 * (1 - am) + am * (.55 + 1.5 * lat)); k.luz(5, COL.ambar, am * (.22 + .78 * lat));
      k.luz(4, COL.cian, .55 * rpm); k.nivel(3, .8);
      k.U.smqNivel.value = rpm;
    },
  });
}

/* =====================================================================================
   Intercambiador de calor
   ===================================================================================== */
const GLSL_CALOR = /* glsl */`
vec3 calor(float h){ h = clamp(h, 0., 1.); vec3 a = vec3(.02, .46, 1.), b = vec3(.16, .66, .95), m = vec3(.80, .36, .52), c = vec3(1., .36, .05), d = vec3(1., .62, .20); return h < .28 ? mix(a, b, h / .28) : h < .46 ? mix(b, m, (h - .28) / .18) : h < .64 ? mix(m, c, (h - .46) / .18) : mix(c, d, (h - .64) / .36); }`;
export function crearIntercambiador({ largo = 3.2, radio = .42, entorno = null, calidad = 'alta' } = {}) {
  const k = taller('intercambiador', { entorno, calidad }), o = new Obra(), sg = k.seg, R = radio, yc = .86, X = largo / 2;
  const xa = X - .36, tramo = (xa * 2 - .16) / 3;                    // las cámaras de los extremos miden 0,36
  o.sombra(largo + .3, R * 2 + .55, 0, 0, .8);
  // bancada
  for (const z of [-.27, .27]) { o.s(caja(largo - .5, .07, .07, .008), PIN.cascoOsc, [0, .075, z]); o.s(caja(largo - .52, .012, .10, .003), PIN.oscuro, [0, .116, z]); }
  for (const x of [-X * .56, X * .56]) {
    o.con([x, yc, 0], [0, PI / 2, 0], () => { for (const d of [-.055, .035]) o.s(cuna(R + .012, yc - .10, .74, .022), PIN.casco, [0, 0, d]); });
    o.s(caja(.17, .035, .78, .006), PIN.casco, [x, .1, 0]); o.s(caja(.20, .045, .13, .01), PIN.goma, [x, .022, -.27]); o.s(caja(.20, .045, .13, .01), PIN.goma, [x, .022, .27]);
    pernos(o, [[x - .06, .118, .35], [x + .06, .118, .35], [x - .06, .118, -.35], [x + .06, .118, -.35]], .012, .012, PIN.acero);
  }
  o.con([0, yc, 0], EJE_X, () => {                                    // dentro de este marco, +Y es +X de la pieza
    // cámaras de los extremos con fondo abombado
    for (const s of [-1, 1]) o.con(null, s > 0 ? null : [PI, 0, 0], () => {
      const f = [[R * .97, xa + .02], [R * .97, xa + .20]]; for (let j = 1; j <= 9; j++) { const a = j / 9 * PI / 2; f.push([R * .97 * Math.cos(a), xa + .20 + .15 * Math.sin(a)]); }
      o.s(torno(f, sg(48), { suave: 40 }), PIN.casco);
      o.s(torno([[R * .9, xa - .02], [R * 1.13, xa - .02], [R * 1.13, xa + .008], [R * .9, xa + .008]], sg(52), { b: .004 }), PIN.acero);
      o.s(torno([[R * .9, xa + .012], [R * 1.13, xa + .012], [R * 1.13, xa + .040], [R * .97, xa + .040]], sg(52), { b: .004 }), PIN.cascoClaro);
      for (let j = 0; j < 20; j++) { const a = j / 20 * TAU; o.s(perno(.012, .012), PIN.aceroOsc, [Math.cos(a) * R * 1.06, xa + .040, Math.sin(a) * R * 1.06]); }
      o.s(torno([[R * .985, xa + .185], [R * .985, xa + .205], [R * .96, xa + .205]], sg(48), { b: .003 }), lampara(0xffffff, s > 0 ? 1 : 3), [0, 0, 0]);   // aro testigo caliente o frío
      o.s(torno([[.075, xa + .33], [.075, xa + .352], [0, xa + .352]], 24, { b: .003 }), PIN.acero); for (let j = 0; j < 6; j++) { const a = j / 6 * TAU; o.s(perno(.006, .006), PIN.aceroOsc, [Math.cos(a) * .058, xa + .352, Math.sin(a) * .058]); }
    });
    // aletas: el canto interior recoge la luz del haz de tubos (canales 1, 2 y 3 de caliente a frío)
    const n = Math.round(tramo / (calidad === 'baja' ? .052 : .036)), g = torno([[R * .87, -.0035], [R * .985, -.0035], [R * .985, .0035], [R * .87, .0035]], sg(44), { b: .0015 });
    for (let s = 0; s < 3; s++) {
      const y0 = xa - .02 - s * (tramo + .04) - tramo;
      for (let j = 0; j < n; j++) o.s(g, { ...PIN.acero, c: 0x5b527f, r: .52, m: .8, k: (x, y, z) => (Math.hypot(x, z) < R * .9 ? 1 + s : 0) }, [0, y0 + (j + .5) * tramo / n, 0]);
      if (s < 2) { o.s(torno([[R * .86, y0 - .034], [R * 1.05, y0 - .034], [R * 1.05, y0 - .006], [R * .86, y0 - .006]], sg(48), { b: .004 }), PIN.cascoClaro); }
    }
    // tirantes longitudinales y conducto de sondas
    for (let j = 0; j < 8; j++) { const a = (j + .5) / 8 * TAU; o.s(caja(.022, xa * 2 - .02, .034, .005), PIN.casco, [Math.cos(a) * (R + .006), 0, Math.sin(a) * (R + .006)], [0, -a, 0]); }
  });
  // bocas de entrada (+X, caliente) y salida (−X, fría), hacia arriba
  const xb = xa + .115, yb = yc + R + .11;
  for (const s of [-1, 1]) {
    o.s(torno([[.115, R * .93], [.105, R * .98], [.082, R + .03], [.078, R + .08]], sg(26), { suave: 60 }), PIN.casco, [s * xb, yc, 0]);
    o.hacia([s * xb, yb, 0], V3(0, 1, 0), () => brida(o, .075, { cuello: .02, seg: sg(28) }));
  }
  // sondas de temperatura con su piloto y cable
  for (let j = 0; j < 3; j++) { const x = xa - .02 - tramo / 2 - j * (tramo + .04), cn = 1 + j; for (const z of [-1, 1]) { o.s(caja(.07, .05, .03, .006), PIN.cascoOsc, [x, yc - R * .72, z * (R * .74)], [z * .78, 0, 0]); o.s(caja(.034, .012, .006, .002), lampara(0xffffff, cn), [x, yc - R * .72 + .002, z * (R * .74 + .018)], [z * .78, 0, 0]); } }
  // rótulos por las dos caras
  for (const s of [-1, 1]) o.con([0, yc, 0], [0, s > 0 ? 0 : PI, 0], () => {
    const curvo = (nombre, x, ang, w, op) => { const r = RECT[nombre], h = w * r.h / r.w; o.con([x, 0, 0], [ang, 0, 0], () => o.c(nombre, [0, 0, 0], null, { geo: girarParche(parche(R * .97 + .0025, h, w, 6)), ...op })); };
    curvo(s > 0 ? 'caliente' : 'frio', xa + .115, -.05, s > 0 ? .16 : .10, { tinte: s > 0 ? PALETA.ambar : PALETA.cian, brillo: .25 });
    curvo(s > 0 ? 'frio' : 'caliente', -xa - .115, -.05, s > 0 ? .10 : .16, { tinte: s > 0 ? PALETA.cian : PALETA.ambar, brillo: .25 });
    curvo('quema', (s > 0 ? 1 : -1) * (xa + .115), .33, .17, {});
    o.s(caja(.66, .105, .012, .005), PIN.cascoOsc, [0, .215 - yc, .315], [-.12, 0, 0]); for (const q of [-.26, .26]) o.s(caja(.03, .10, .020, .004), PIN.casco, [q, .150 - yc, .300]); o.c('cambiador', [0, .2158 - yc, .3222], [-.12, 0, 0], { h: .056, tinte: PALETA.texto, brillo: .12 });
  });
  k.montar(o);
  // haz de tubos: bandas de calor que avanzan con el caudal
  const u = { smqT: { value: 0 }, smqTemp: { value: .3 }, smqFase: { value: 0 }, smqX: { value: xa } };
  const haz = new THREE.Mesh(new THREE.CylinderGeometry(R * .855, R * .855, xa * 2 - .04, sg(56), 1, true).rotateZ(-PI / 2), new THREE.ShaderMaterial({
    uniforms: u, toneMapped: false,
    vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vec4 m = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }',
    fragmentShader: /* glsl */`uniform float smqT, smqTemp, smqFase, smqX; varying vec3 vP, vN, vV; ${GLSL_CALOR}
void main(){
  float x = vP.x / smqX, a = atan(vP.z, vP.y), e = .5 + .5 * x;                       // e: 1 en la entrada caliente
  float tubo = abs(sin(a * 17.)), canal = floor(a * 17. / 3.14159265);
  float onda = .5 + .5 * sin(vP.x * 7.5 + smqFase + sin(canal * 2.4) * .8), fina = .5 + .5 * sin(vP.x * 23. + smqFase * 2.1 + canal * 1.7);
  float h = smqTemp * (.22 + 1.25 * e * sqrt(e)) + (onda - .5) * .16 * (.4 + smqTemp);
  vec3 c = calor(h) * (.42 + 1.15 * onda * onda + .25 * fina) * (.30 + .70 * sqrt(tubo)) * (.95 + .75 * h);
  c *= .45 + .55 * max(dot(normalize(vN), normalize(vV)), 0.);
  gl_FragColor = vec4(c, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` }));
  haz.position.y = yc; k.group.add(haz);
  const frio = new THREE.Color(.05, .55, 1), tibio = new THREE.Color(.80, .36, .52), calido = new THREE.Color(1, .42, .08);
  const tono = h => (h < .46 ? mezcla(frio, tibio, (h - .24) / .22) : mezcla(tibio, calido, (h - .46) / .18));
  let te = .3, ca = .5;
  return k.fin({
    colision: [-X - .02, -R - .1, X + .02, R + .1],
    conexiones: { entrada: { pos: V3(xb, yb, 0), dir: V3(0, 1, 0) }, salida: { pos: V3(-xb, yb, 0), dir: V3(0, 1, 0) } },
    update(dt, t, { temperatura = .3, caudal = .5 } = {}) {
      k.reloj(t); te = suavizar(te, clamp01(temperatura), dt, .8); ca = suavizar(ca, clamp01(caudal), dt, .5);
      u.smqTemp.value = te; u.smqFase.value = (u.smqFase.value + dt * (.15 + 3.4 * ca)) % (TAU * 10);
      for (let i = 0; i < 3; i++) { const on = .5 + .5 * Math.sin(u.smqFase.value + (1 - i) * 7.5 * (tramo + .04)); k.luz(1 + i, tono(te * [1.28, .72, .34][i]), (1.5 + .9 * te) * (.7 + .5 * on)); }
    },
  });
}
// parche() se curva alrededor de Y; para un cilindro tumbado en X se gira de modo que el texto corra a lo largo
function girarParche(g) {
  const p = [], n = [], u = [];
  for (let j = 0, q = 0; j < g.p.length; j += 3, q += 2) { p.push(g.p[j + 1], -g.p[j], g.p[j + 2]); n.push(g.n[j + 1], -g.n[j], g.n[j + 2]); u.push(g.u[q + 1], 1 - g.u[q]); }
  return orientar({ p, n, u, i: g.i });
}

/* =====================================================================================
   Esfera de deuterio
   ===================================================================================== */
export function crearEsferaCombustible({ radio = .55, entorno = null, calidad = 'alta' } = {}) {
  const k = taller('esfera', { entorno, calidad }), o = new Obra(), sg = k.seg, R = radio, yc = R + .42;
  o.sombra(R * 3, R * 3, 0, 0, .8);
  const HIELO = { c: 0xb4acd6, r: .46, m: .16 };
  o.con([0, yc, 0], null, () => {
    o.s(esfera(R, sg(64)), { ...HIELO, f: .62 });
    // banda ecuatorial de acero con pernos y juntas de soldadura
    o.s(torno([[R * .985, -.088], [R + .012, -.088], [R + .012, -.068], [R + .006, -.066], [R + .006, .066], [R + .012, .068], [R + .012, .088], [R * .985, .088]], sg(72), { b: .003 }), PIN.cascoOsc);
    for (let j = 0; j < 28; j++) { const a = j / 28 * TAU; for (const y of [-.078, .078]) o.s(perno(.0075, .007), PIN.acero, [Math.cos(a) * (R + .011), y, Math.sin(a) * (R + .011)], [0, -a, -PI / 2]); }
    for (const a of [.55, -.62]) o.s(torno([[R * Math.cos(a - .012), R * Math.sin(a - .012)], [R * Math.cos(a) + .006, R * Math.sin(a) + .006 * Math.sign(a)], [R * Math.cos(a + .012), R * Math.sin(a + .012)]], sg(64), { suave: 80 }), { ...PIN.aceroOsc, f: .35 });
    // aro luminoso de presión bajo la banda
    o.s(torno([[R + .008, -.102], [R + .016, -.102], [R + .016, -.093], [R + .008, -.093]], sg(72), { b: .002 }), lampara(0xffffff, 1));
    // boca superior: domo, brida y válvula de seguridad
    o.s(torno([[.19, R * .93], [.185, R + .005], [.17, R + .022], [.10, R + .036], [.088, R + .05]], sg(36), { b: .005 }), PIN.cascoClaro);
    for (let j = 0; j < 10; j++) { const a = (j + .5) / 10 * TAU; o.s(perno(.010, .010), PIN.acero, [Math.cos(a) * .152, R + .022, Math.sin(a) * .152]); }
    o.hacia([0, R + .13, 0], V3(0, 1, 0), () => brida(o, .062, { cuello: .06, seg: sg(28) }));
    o.s(barrer(camino([V3(.12, R + .02, 0), V3(.12, R + .10, 0), V3(.25, R + .10, 0), V3(.25, R * .72, 0), V3(.36, R * .72, 0)], .04, 5), .011, 9), { ...PIN.laton, f: .25 });
    o.s(torno([[.018, 0], [.024, .01], [.024, .05], [.014, .066], [0, .068]], 14, { b: .003 }), PIN.laton, [.185, R + .085, 0]);
    // mirilla de nivel: barra de diez tramos en la cara delantera y en la trasera
    for (const s of [1, -1]) o.con(null, [0, s > 0 ? .62 : .62 + PI, 0], () => {
      o.s(caja(.06, .30, .03, .008), PIN.oscuro, [0, -.27, R * .868], [.52, 0, 0]);
      for (let j = 0; j < 10; j++) { const y = -.388 + j * .0262; o.s(caja(.030, .017, .008, .002), lampara(PALETA.lavanda, 13, (j + .5) / 10), [0, y, R * .868 + .0145 - (y + .27) * -.573 + .002], [.52, 0, 0]); }
    });
    // rótulos: D₂ grande arriba, banda con el nombre
    for (let j = 0; j < 2; j++) o.con(null, [0, j * PI, 0], () => {
      o.con(null, [-.46, 0, 0], () => o.c('d2', null, null, { geo: parcheEsfera(R + .003, .20, .174), tinte: 0x4a3790, rug: .6 }));
      o.con(null, [.42, 0, 0], () => o.c('hielo', null, null, { geo: parcheEsfera(R + .003, .30, .30 * 112 / 470), rug: .6 }));
      o.c('deuterio', [0, 0, 0], null, { geo: parche(R + .0085, .34, .058, 14), tinte: PALETA.texto, brillo: .10 });
      o.con(null, [0, PI / 2, 0], () => o.c('crio', [0, 0, 0], null, { geo: parche(R + .0085, .44, .045, 14), tinte: PALETA.cian, brillo: .15 }));
    });
  });
  // cuatro patas con zapata, cartela y tirantes cruzados
  const pie = [];
  for (let j = 0; j < 4; j++) {
    const a = PI / 4 + j * PI / 2, c = Math.cos(a), s = Math.sin(a), r1 = R * .985, r0 = R * 1.12; pie.push([c * r0, s * r0]);
    o.s(barrer([V3(c * r1, yc - .02, s * r1), V3(c * (r1 + r0) / 2, yc * .52, s * (r1 + r0) / 2), V3(c * r0, .02, s * r0)], u => .040 - .010 * u, 14), PIN.casco);
    o.s(torno([[.075, 0], [.075, .016], [.045, .024], [.04, .05], [0, .05]], 24, { b: .003 }), PIN.cascoOsc, [c * r0, 0, s * r0]);
    pernos(o, [[c * r0 + .055, .016, s * r0], [c * r0 - .055, .016, s * r0], [c * r0, .016, s * r0 + .055], [c * r0, .016, s * r0 - .055]], .008, .008, PIN.acero);
    o.s(caja(.055, .20, .10, .01), PIN.cascoClaro, [c * (r1 + .012), yc - .02, s * (r1 + .012)], [0, -a, 0]);
    pernos(o, [[c * (r1 + .040), yc + .045, s * (r1 + .040)], [c * (r1 + .040), yc - .085, s * (r1 + .040)]], .011, .010, PIN.acero, [0, -a, -PI / 2]);
  }
  for (let j = 0; j < 4; j++) { const [x0, z0] = pie[j], [x1, z1] = pie[(j + 1) % 4], f = .97; o.s(barrer([V3(x0 * f, .10, z0 * f), V3(x1 * f, .44, z1 * f)], .009, 8), PIN.acero); o.s(barrer([V3(x1 * f, .10, z1 * f), V3(x0 * f, .44, z0 * f)], .009, 8), PIN.acero); }
  // purga inferior escarchada con llave
  o.s(cilindro(.045, .10, 18), { ...PIN.aceroOsc, f: .8 }, [0, yc - R - .075, 0]); o.s(cilindro(.026, .12, 14), { ...PIN.aceroOsc, f: .9 }, [0, yc - R - .18, 0]); o.s(caja(.11, .014, .02, .004), PIN.rosa, [.02, yc - R - .115, .045]);
  o.mancha('halo', [0, .006, 0], [-PI / 2, 0, 0], R * 2.6, R * 2.6, 0xffffff, .16, 1);
  k.montar(o);
  let pr = .5;
  return k.fin({
    colision: [-R - .13, -R - .13, R + .13, R + .13], conexiones: { salida: { pos: V3(0, yc + R + .13, 0), dir: V3(0, 1, 0) } },
    update(dt, t, { nivel = .7, presion = .5 } = {}) {
      k.reloj(t); pr = suavizar(pr, clamp01(presion), dt, .6); k.U.smqNivel.value = nivel;
      k.luz(1, mezcla(COL.violeta, COL.magenta, pr * .55), .45 + .45 * pr + .14 * pr * Math.sin(t * (1.2 + 2.2 * pr)));
    },
  });
}

/* =====================================================================================
   Banco de condensadores (generador de campo)
   ===================================================================================== */
// Arcos eléctricos: cintas con quiebros nuevos unas veinte veces por segundo. pares: [[A, B]…]
function crearArcos(pares, { copias = 3, tramos = 14, ancho = .009, amplitud = .18 } = {}) {
  const p = [], b = [], u = [], i = [];
  pares.forEach(([A, B], n) => { for (let c = 0; c < copias; c++) { const s = n * 3.7 + c * 1.93 + 1; for (let j = 0; j <= tramos; j++) { for (const l of [-1, 1]) { p.push(A.x, A.y, A.z); b.push(B.x, B.y, B.z); u.push(j / tramos, l, s); } if (j) { const q = p.length / 3 - 4; i.push(q, q + 1, q + 3, q, q + 3, q + 2); } } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', f32(p, 3)); g.setAttribute('aB', f32(b, 3)); g.setAttribute('aU', f32(u, 3)); g.setIndex(i);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { smqT: { value: 0 }, smqI: { value: 0 }, smqAncho: { value: ancho }, smqAmp: { value: amplitud } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`attribute vec3 aB, aU; uniform float smqT, smqI, smqAncho, smqAmp; varying float vL, vB;
float h(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
void main(){
  float tk = floor(smqT * 19. + aU.z * 3.), n = floor(aU.x * ${tramos}. + .5), e = sin(aU.x * 3.14159);
  vec3 D = aB - position, n1 = normalize(cross(D, vec3(.13, .21, 1.))), n2 = normalize(cross(D, n1));
  vec3 q = position + D * aU.x + (n1 * (h(n + tk * 3.17 + aU.z * 31.) - .5) + n2 * (h(n * 1.7 + tk * 5.3 + aU.z * 11.) - .5)) * sqrt(e) * smqAmp * length(D) * 1.6 + vec3(0., e * .10 * length(D), 0.);
  vB = step(h(tk * 1.31 + aU.z * 7.7), smqI * .85) * (.6 + .8 * h(tk + aU.z)); vL = aU.y;
  vec4 mv = modelViewMatrix * vec4(q, 1.); vec3 d = mat3(modelViewMatrix) * D; mv.xy += normalize(vec2(-d.y, d.x) + 1e-5) * aU.y * smqAncho * (1. + h(n + tk));
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: 'varying float vL, vB; void main(){ float a = 1. - abs(vL); gl_FragColor = vec4(mix(vec3(.45, .32, 1.), vec3(.95, .9, 1.), a * a) * (a * a * 2.6 + a * .5) * vB, 1.); }',
  }));
  m.renderOrder = 2; m.visible = false;
  return { mesh: m, update(t, i) { m.visible = i > .02; m.material.uniforms.smqT.value = t % 600; m.material.uniforms.smqI.value = i; } };
}

export function crearBancoCondensadores({ ancho = 1.6, alto = 2.2, fondo = .6, entorno = null, calidad = 'alta' } = {}) {
  const k = taller('condensadores', { entorno, calidad }), sg = k.seg, W = ancho / 2, D = fondo / 2, H = alto;
  const y0 = .17, y1 = H - .33, ym = (y0 + y1) / 2;                  // interior visible
  const cima = k.pieza([ancho, alto, fondo], o => {                   // devuelve los bornes de las ocho bobinas
  o.sombra(ancho + .3, fondo + .3, 0, .04, .8);
  // armazón
  o.s(caja(ancho - .03, .12, fondo - .06, .006), PIN.oscuro, [0, .06, 0]);
  o.s(caja(ancho - .08, .05, fondo - .05, .006), PIN.cascoOsc, [0, .145, 0]);
  o.s(caja(ancho - .06, H - .2, .025, .004), { ...PIN.oscuro, r: .4 }, [0, H / 2 + .04, -D + .0125]);
  for (const s of [-1, 1]) {
    o.s(caja(.05, H - .13, fondo, .012), PIN.casco, [s * (W - .025), H / 2 + .05, 0]);
    o.s(caja(.012, H * .62, fondo * .62, .005), PIN.cascoOsc, [s * (W + .001), H * .56, 0]);          // panel lateral rehundido
    for (let j = 0; j < 7; j++) o.s(caja(.012, .012, fondo * .5, .003), PIN.negro, [s * (W + .004), .26 + j * .028, 0]);
    pernos(o, [[s * (W + .006), H - .26, -D + .1], [s * (W + .006), H - .26, D - .1], [s * (W + .006), .5, -D + .1], [s * (W + .006), .5, D - .1]], .009, .006, PIN.aceroOsc, [0, 0, -s * PI / 2]);
  }
  o.s(caja(ancho, .06, fondo, .012), PIN.casco, [0, H - .03, 0]); o.s(caja(ancho - .1, .02, fondo - .1, .004), PIN.oscuro, [0, H + .005, 0]);
  // cabecera con rótulo, rejilla y pilotos
  o.s(caja(ancho - .1, .25, fondo - .05, .008), PIN.cascoOsc, [0, H - .185, -.01]); o.s(caja(ancho - .16, .17, .014, .006), PIN.casco, [0, H - .185, D - .032]);
  o.c('generador', [-W + .41, H - .160, D - .0235], null, { h: .052, tinte: PALETA.texto, brillo: .18 }); o.c('codigo', [-W + .20, H - .222, D - .0235], null, { h: .022, tinte: PALETA.tenue });
  o.c('cargaTxt', [W - .30, H - .222, D - .0235], null, { h: .022, tinte: PALETA.tenue });
  for (let j = 0; j < 14; j++) o.s(caja(.017, .034, .007, .002), lampara(j > 11 ? PALETA.plasma : PALETA.violeta, 13, (j + .5) / 14), [W - .43 + j * .0225, H - .165, D - .024]);   // barra general de carga
  // montante, baldas aislantes y zócalo ventilado
  o.s(caja(.07, y1 - y0 + .02, .05, .01), PIN.casco, [0, ym, D - .025]); o.s(caja(.03, y1 - y0, fondo - .1, .004), PIN.cascoOsc, [0, ym, -.02]);
  for (const s of [-1, 1]) { o.s(caja(W - .08, .028, fondo - .12, .005), { ...PIN.cristal, c: 0x1a1236 }, [s * W * .5, ym, -.02]); o.s(caja(W - .10, .006, .008, .002), lampara(0xffffff, 2), [s * W * .5, ym, D - .078]); o.s(caja(W - .10, .008, .02, .002), lampara(0xffffff, 2), [s * W * .5, y1 - .004, D - .1]); }
  for (let j = 0; j < 22; j++) o.s(caja(.040, .05, .012, .003), PIN.negro, [-W + .11 + j * (ancho - .22) / 21, .062, D - .028], [.35, 0, 0]);
  // bobinas: núcleo que luce entre espiras de cobre, aisladores y borne esférico
  const hb = (y1 - y0) / 2 - .20, rb = .118, xs = [W * .5 - .185, W * .5 + .185], cima = [];
  const vueltas = calidad === 'baja' ? 9 : 12, he = []; for (let j = 0; j <= vueltas * sg(18); j++) { const a = j / sg(18) * TAU; he.push(V3(Math.cos(a) * rb, .05 + (hb - .10) * j / (vueltas * sg(18)), Math.sin(a) * rb)); }
  const helice = barrer(he, .0125, 6), nucleo = torno([[rb * .84, .02], [rb * .84, hb * .28], [rb * .84, hb * .72], [rb * .84, hb - .02]], sg(26));
  let fase = 0;
  for (const s of [-1, 1]) for (const xb of xs) for (const yb of [y0 + .055, ym + .07]) {
    fase += .117;
    o.con([s * xb, yb, -.04], [0, s * xb * 3, 0], () => {
      o.s(torno([[0, 0], [rb * 1.2, 0], [rb * 1.2, .022], [rb * .9, .034], [0, .034]], sg(28), { b: .004 }), PIN.ceramica);
      o.s(torno([[0, hb - .034], [rb * .9, hb - .034], [rb * 1.2, hb - .022], [rb * 1.2, hb], [0, hb]], sg(28), { b: .004 }), PIN.ceramica);
      o.s(nucleo, lampara(0xffffff, 14, fase % 1, { g: (x, y) => .55 + .45 * Math.sin(clamp01(y / hb) * PI) }));
      o.s(helice, PIN.cobre);
      for (const [r, y] of [[.05, .008], [.04, .022], [.05, .036]]) o.s(torno([[r - .012, -.007], [r, 0], [r - .012, .007]], 18, { suave: 80 }), PIN.ceramica, [0, hb + y, 0]);
      o.s(torno([[.012, hb + .04], [.012, hb + .055]], 12), PIN.laton); o.s(esfera(.026, 18), PIN.cromo, [0, hb + .074, 0]);
    });
    cima.push(V3(s * xb, yb + hb + .095, -.04));
  }
  // columna de carga al fondo de cada cuerpo y embarrado
  for (const s of [-1, 1]) {
    o.s(caja(.085, y1 - y0 - .16, .02, .006), PIN.negro, [s * W * .5, ym, -D + .04]);
    for (let j = 0; j < 30; j++) { const y = y0 + .14 + j * (y1 - y0 - .28) / 29; o.s(caja(.056, .026, .012, .003), lampara(j > 26 ? PALETA.plasma : j > 18 ? PALETA.lavanda : PALETA.violeta, 13, (j + .5) / 30), [s * W * .5, y, -D + .05]); }
    for (const y of [y0 + hb + .15, ym + hb + .165]) o.s(caja(.40, .008, .024, .002), PIN.cobre, [s * W * .5, y - .012, -.115]);
    // puerta: marco, bisagras, tirador y vidrio
    const pw = W - .062, ph = y1 - y0, px = s * (W - .05 + .035) / 2, zp = D - .012;
    o.con([px, ym, zp], null, () => {
      o.s(extruir(rect(pw, ph, .02), .026, { b: .005, huecos: [rect(pw - .085, ph - .085, .025)] }), PIN.cascoClaro, [0, 0, -.013]);
      o.vidrio(plano(pw - .08, ph - .08), [0, 0, 0]);
      o.c('reflejo', [s * .02, .06, .002], null, { w: pw - .1, h: ph - .2, suma: true, brillo: .07, tinte: 0xb9b0ff, espec: 0 });
      for (const y of [-ph * .36, ph * .36]) o.s(cilindro(.011, .09, 12), PIN.acero, [s * (pw / 2 - .004), y - .045, .010]);
      o.s(cilindro(.010, .26, 12), PIN.cromo, [-s * (pw / 2 - .022), -.13, .042]); for (const y of [-.11, .11]) o.s(cilindro(.007, .034, 10), PIN.acero, [-s * (pw / 2 - .022), y, .010], EJE_Z);
      pernos(o, [[-pw / 2 + .021, ph / 2 - .021, .013], [pw / 2 - .021, ph / 2 - .021, .013], [-pw / 2 + .021, -ph / 2 + .021, .013], [pw / 2 - .021, -ph / 2 + .021, .013]], .007, .005, PIN.aceroOsc, EJE_Z);
    });
  }
  o.c('tension', [W * .5, y0 + .20, D - .009], null, { w: .27 });
  // acometida: latiguillos que suben a la bandeja del techo
  for (const s of [-1, 1]) { o.s(torno([[.045, 0], [.045, .03], [.034, .05], [.0, .05]], 18, { b: .004 }), PIN.acero, [s * (W - .14), H + .012, 0]); for (const d of [-.014, .014]) o.s(barrer([V3(s * (W - .14) + d, H + .05, d), V3(s * (W - .15) + d, H + .24, -d), V3(s * (W - .15) + d * 2, H + .50, 0)], .012, 8), d > 0 ? { ...PIN.goma, c: 0x5b3fa8, r: .6 } : PIN.goma); }
  // luz que derraman las bobinas
  for (const s of [-1, 1]) for (const y of [(y0 + ym) / 2, (ym + y1) / 2]) o.mancha('halo', [s * W * .5, y, -D + .027], null, W * 1.25, (y1 - y0) * .62, 0xffffff, .42, 3);
  o.mancha('halo', [0, .006, D + .28], [-PI / 2, 0, 0], ancho * 1.25, .95, 0xffffff, .20, 3);
  return cima;
  });
  const pares = []; for (let j = 0; j < 4; j++) { const a = cima[j < 2 ? j : j + 2], b = cima[j < 2 ? j + 2 : j + 4]; pares.push([a, b]); } pares.push([cima[1], V3(-W * .5, y1 - .01, -.1)], [cima[7], V3(W - .06, y1 - .2, -.02)]);
  const arcos = crearArcos(pares, { copias: calidad === 'baja' ? 1 : 3 }); k.group.add(arcos.mesh);
  let ca = 0, ine = 0;
  return k.fin({
    colision: [-W, -D, W, D],
    update(dt, t, { carga = 1, inestabilidad = 0 } = {}) {
      k.reloj(t); ca = suavizar(ca, clamp01(carga), dt, .5); ine = suavizar(ine, escalon(.22, .85, inestabilidad) * escalon(.02, .3, ca), dt, .25);
      k.U.smqNivel.value = ca; k.U.smqInestable.value = ine * .8;
      const c = mezcla(COL.violeta, COL.plasma, .10 + .16 * ca);
      k.luz(1, c, .04 + .95 * ca * (1 + .06 * Math.sin(t * 2.1)));
      k.luz(2, COL.violeta, .18 + .75 * ca); k.luz(3, COL.violeta, ca * (.8 - .3 * ine * (Math.sin(t * 43) * Math.sin(t * 17) > .1 ? 1 : 0)));
      arcos.update(t, ine);
    },
  });
}

/* =====================================================================================
   Tobera de popa
   ===================================================================================== */
// Superficie paramétrica f(u, v) → [x, y, z] con normales numéricas; signo elige la cara
function superficie(f, nu, nv, signo = 1) {
  const p = [], n = [], i = [], e = 1e-3;
  for (let a = 0; a <= nu; a++) for (let b = 0; b <= nv; b++) {
    const u = a / nu, v = b / nv, P = f(u, v), U = f(Math.min(1, u + e), v), Ui = f(Math.max(0, u - e), v), Q = f(u, Math.min(1, v + e)), Qi = f(u, Math.max(0, v - e));
    const x = [U[0] - Ui[0], U[1] - Ui[1], U[2] - Ui[2]], y = [Q[0] - Qi[0], Q[1] - Qi[1], Q[2] - Qi[2]], c = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]], l = signo / (Math.hypot(...c) || 1);
    p.push(...P); n.push(c[0] * l, c[1] * l, c[2] * l);
    if (a && b) { const q = a * (nv + 1) + b; i.push(q - nv - 2, q - nv - 1, q, q - nv - 2, q, q - 1); }
  }
  return orientar({ p, n, i });
}
export function crearTobera({ radio = 1, entorno = null, calidad = 'alta' } = {}) {
  const k = taller('tobera', { entorno, calidad }), sg = k.seg, R = radio, yc = 1.5, Ri = R * .93, Re = R * 1.06;
  k.pieza(['aro', radio], o => {
  o.con([0, yc, 0], null, () => {
    // placa atornillada al mamparo
    const q = R * 1.2, c = R * .46, oct = [[-q, -q + c], [-q + c, -q], [q - c, -q], [q, -q + c], [q, q - c], [q - c, q], [-q + c, q], [-q, q - c]];
    o.s(extruir(oct, .03, { b: .008, huecos: [circulo(Ri * 1.01, sg(72))] }), PIN.cascoOsc);
    for (let j = 0; j < 4; j++) o.con(null, [0, 0, PI / 4 + j * PI / 2], () => {
      // cantonera con actuador de vector de empuje
      o.s(extruir(redondear([[Re + .05, -.30], [Re + .235, -.13], [Re + .235, .13], [Re + .05, .30]], .03), .03, { b: .006 }), PIN.casco, [0, 0, .028]);
      o.s(caja(.12, .13, .07, .012), PIN.cascoOsc, [Re + .15, 0, .09]); o.s(cilindro(.030, .17, 18), PIN.aceroOsc, [Re + .15, 0, .12], [PI / 2, 0, PI / 2.7]);
      o.s(cilindro(.016, .11, 14), PIN.cromo, [Re + .10, 0, .20], [0, 0, PI / 2]); o.s(esfera(.03, 14), PIN.acero, [Re + .02, 0, .20]);
      pernos(o, [[Re + .10, -.20, .058], [Re + .10, .20, .058], [Re + .205, -.09, .058], [Re + .205, .09, .058]], .013, .010, PIN.acero, EJE_Z);
      o.s(caja(.02, .05, .012, .003), lampara(0xffffff, 3), [Re + .19, 0, .127]);
    });
    for (let j = 0; j < 4; j++) o.con(null, [0, 0, j * PI / 2], () => pernos(o, [[q - .05, -.42, .03], [q - .05, 0, .03], [q - .05, .42, .03]], .014, .012, PIN.acero, EJE_Z));
    // aro: cuerpo, labio pulido, doble fila de pernos y segmentos
    o.s(torno([[Ri, .02], [Re, .02], [Re, .27], [Re - .025, .315], [Ri + .055, .315]], sg(96), { b: .010 }), PIN.casco, null, EJE_Z);
    const lab = [[Ri + .062, .305]]; for (let j = 0; j <= 10; j++) { const a = j / 10 * PI; lab.push([Ri + .030 + .030 * Math.cos(a), .315 + .034 * Math.sin(a)]); } 
    o.s(torno(lab, sg(96), { suave: 50 }), { ...PIN.acero, c: 0xc4bce0, r: .24 }, null, EJE_Z); o.s(torno([[Ri, .316], [Ri, .02]], sg(96)), { c: 0x2b2445, r: .55, m: .7 }, null, EJE_Z);
    o.s(torno([[Re - .001, .13], [Re + .012, .13], [Re + .012, .17], [Re - .001, .17]], sg(96), { b: .004 }), PIN.acero, null, EJE_Z);
    for (let j = 0; j < 48; j++) { const a = (j + .5) / 48 * TAU; o.s(perno(.0095, .008), PIN.aceroOsc, [Math.cos(a) * (Re - .034), Math.sin(a) * (Re - .034), .315], EJE_Z); }
    for (let j = 0; j < 16; j++) o.con(null, [0, 0, (j + .5) / 16 * TAU], () => { o.s(caja(.03, .20, .075, .008), PIN.cascoClaro, [Re + .012, 0, .235]); pernos(o, [[Re + .027, -.07, .235], [Re + .027, .07, .235]], .010, .008, PIN.acero, [0, 0, -PI / 2]); });
    for (let j = 0; j < 3; j++) { const a = PI / 2 - j * TAU / 3; o.c('grados', [0, 0, .3175], null, { geo: anilloPlano(Ri + .064, Ri + .094, a + PI / 3, a - PI / 3, sg(36)), tinte: PALETA.texto, alfa: .85 }); }
    // garganta: tira de ignición (canal 1) y anillo de toberines
    o.s(torno([[Ri - .001, .092], [Ri - .006, .088], [Ri - .006, .078], [Ri - .001, .074]], sg(96), { b: .001 }), lampara(0xffffff, 1), null, EJE_Z);
    o.s(torno([[Ri + .002, .10], [Ri + .002, .02]], sg(96)), PIN.oscuro, null, EJE_Z);
    // boca del conducto de energía, en lo alto del aro
    o.s(caja(.40, .10, .27, .02), PIN.casco, [0, Re - .012, .172]); o.s(caja(.30, .05, .22, .012), PIN.cascoOsc, [0, Re + .035, .185]);
    for (const s of [-1, 1]) { o.s(caja(.010, .045, .17, .003), lampara(0xffffff, 1), [s * .2005, Re - .008, .18]); pernos(o, [[s * .165, Re + .038, .075], [s * .165, Re + .038, .27]], .011, .009, PIN.acero); }
    o.hacia([0, 1.08 * R, .2], V3(0, 1, 0), () => brida(o, .098, { R: .150, e: .018, cuello: .012, n: 10, seg: sg(32) }));
    o.c('plasma', [0, Re - .012, .3085], null, { h: .034, tinte: PALETA.magenta, brillo: .35 });
    // latiguillos del aro a la placa
    for (const [a, d] of [[-.35, .2], [-2.8, -.2], [2.82, .17]]) { const p = (g, r, z) => V3(Math.cos(g) * r, Math.sin(g) * r, z); o.s(barrer(camino([p(a, Re + .01, .10), p(a, Re + .10, .10), p(a + d * .5, Re + .115, .12), p(a + d, Re + .10, .05), p(a + d, Re + .09, .02)], .06, 6), .012, 8), PIN.goma); }
    o.c('franjas', [0, -q + .024, .0315], null, { w: 1.3 * R, h: .034 });
    o.c('tobera', [0, -q + .080, .0315], null, { h: .052, tinte: PALETA.texto });
    // luz sobre el mamparo
    o.mancha('halo', [0, 0, .004], null, R * 3.7, R * 3.3, 0xffffff, .30, 4);
  });
  o.mancha('halo', [0, .006, .75], [-PI / 2, 0, 0], R * 2.8, 1.5, 0xffffff, .22, 4);
  });

  // fondo: garganta profunda calculada por píxel (rayo contra cilindro), con dos coronas de álabes a distinta profundidad
  const u = { smqP: { value: 0 }, smqG: { value: 0 }, smqT: { value: 0 }, smqR: { value: Ri } };
  const hondo = new THREE.Mesh(new THREE.CircleGeometry(Ri * 1.012, sg(64)), new THREE.ShaderMaterial({
    uniforms: u, toneMapped: false,
    vertexShader: 'varying vec3 vP, vC; void main(){ vP = position; vC = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: /* glsl */`uniform float smqP, smqG, smqT, smqR; varying vec3 vP, vC;
float corona(vec2 q, float n, float giro, float curva, float lleno){ float r = length(q) / smqR, a = atan(q.y, q.x) + giro + curva * r; float s = abs(fract(a * n / 6.2831853) - .5) * 2.; float w = fwidth(a * n / 6.2831853) * 2.; w = w > 1. ? .1 : w; return smoothstep(lleno - w - .03, lleno + w + .03, s) * smoothstep(.20, .24, r); }
void main(){
  vec3 d = normalize(vP - vC); d.z = min(d.z, -.02); vec2 o = vP.xy;
  float A = dot(d.xy, d.xy), B = dot(o, d.xy), C = dot(o, o) - smqR * smqR, t = A > 1e-6 ? (-B + sqrt(max(B * B - A * C, 0.))) / A : 1e3, H = 1.7, tf = H / -d.z;
  float z = min(t, tf) * -d.z; vec2 h = o + d.xy * min(t, tf);
  float fondo = z / H; vec3 azul = vec3(.05, .10, 1.), viol = vec3(.27, .07, 1.), col;
  if (t < tf) {   // pared: anillos que laten hacia dentro
    float a = atan(h.y, h.x), an = abs(fract(z * 2.6) - .5) * 2., w = min(fwidth(z * 2.6) * 2., .9);
    float anillo = smoothstep(.90 - w, .96 + w, an), junta = smoothstep(.03, .0, abs(fract(a * 24. / 6.2831853) - .5) - .47);
    col = vec3(.018, .013, .042) * (1. - .6 * junta) + mix(viol, azul, fondo * .8) * (anillo * (.12 + 1.5 * smqP * (.6 + .4 * sin(z * 6. - smqT * 4.))) + (.10 + 2.6 * fondo * fondo) * smqP * (.85 + .15 * sin(a * 7. + smqT * 1.3)) + .02);
  } else {        // fondo: disco de plasma
    float r = length(h) / smqR, a = atan(h.y, h.x);
    float rem = .5 + .5 * sin(a * 5. + r * 9. - smqT * 2.3) * sin(a * 3. - r * 14. + smqT * 1.7);
    col = mix(viol, azul, r) * (.05 + smqP * (2.3 * exp(-r * r * 2.6) + .95 * rem * (1. - r * .4))) * 1.5 + vec3(.42, .34, 1.) * smqP * 3.2 * exp(-r * r * 7.);
  }
  // coronas a contraluz: estátor fijo y segunda etapa que gira al revés
  float t1 = .16 / -d.z, t2 = .62 / -d.z; vec2 q1 = o + d.xy * t1, q2 = o + d.xy * t2;
  if (length(q2) < smqR) { float b = corona(q2, 13., smqG * .8, .9, .46); col *= 1. - .82 * b; col += b * viol * .03 * smqP; if (length(q2) < smqR * .22) col = vec3(.012, .009, .03) + viol * .04 * smqP; }
  if (length(q1) < smqR) { float b = corona(q1, 24., 0., -.5, .72); col *= 1. - .78 * b; if (length(q1) < smqR * .23) col *= .15; }
  gl_FragColor = vec4(col, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}` }));
  hondo.position.set(0, yc, .016); k.group.add(hondo);

  // rotor: álabes torcidos, cubo y ojiva con espiral
  const rot = new THREE.Group(); rot.position.set(0, yc, 0); k.group.add(rot);
  k.pieza(['rotor', radio], p => {
  const N = 18, r0 = R * .205, r1 = R * .905;
  const seccion = cara => (a, v) => { const r = r0 + (r1 - r0) * a, w = v - .5, be = 1.12 - .50 * Math.pow(a, .8), cu = R * (.095 + .125 * a), gr = R * (.011 * (1 - a) + .0045) * (1 - 4 * w * w) * cara, com = R * .022 * (1 - 4 * w * w);
    const ta = w * cu * Math.cos(be) + (gr + com) * -Math.sin(be) + R * .085 * a * a, ax = -w * cu * Math.sin(be) + (gr + com) * Math.cos(be), th = ta / r; return [r * Math.cos(th), r * Math.sin(th), .165 + ax]; };
  const n1 = calidad === 'baja' ? 6 : 10, haz2 = superficie(seccion(1), n1, 6, 1), env = superficie(seccion(-1), n1, 6, -1);
  const ACERO = { c: 0x8a82b4, r: .25, m: .96, g: (x, y, z) => .62 + .38 * clamp01((z - .10) / .12), k: (x, y, z) => (z < .125 ? 5 : 0) };
  for (let j = 0; j < N; j++) { const g = [0, 0, j / N * TAU]; p.s(haz2, ACERO, null, g); p.s(env, ACERO, null, g); }
  p.s(torno([[0, .06], [r0 * 1.02, .06], [r0 * 1.04, .23], [r0 * .98, .245]], sg(48), { b: .006 }), PIN.aceroOsc, null, EJE_Z);
  const oji = u => [r0 * .98 * Math.sqrt(Math.max(0, 1 - Math.pow(u, 1.9))), .245 + R * .17 * u], per = []; for (let j = 0; j <= 14; j++) per.push(oji(j / 14));
  p.s(torno(per, sg(48), { suave: 60 }), { c: 0x2c2352, r: .2, m: .7 }, null, EJE_Z);
  const es = []; for (let j = 0; j <= 60; j++) { const q = .93 - .80 * j / 60, [r, z] = oji(Math.pow(1 - q * q, 1 / 1.9)), a = j / 60 * TAU * 1.6; es.push(V3(Math.cos(a) * r, Math.sin(a) * r, z + .001)); }
  p.s(barrer(es, v => R * (.0115 - .0065 * v), 6), lampara(PALETA.lavanda, 2));
  }, rot);
  let po = 0, gi = 0;
  return k.fin({
    colision: [-R * 1.2, 0, R * 1.2, .42], centro: V3(0, yc, 0), rotor: rot,
    conexiones: { entrada: { pos: V3(0, yc + 1.08 * R, .2), dir: V3(0, 1, 0) } },
    update(dt, t, { potencia = .5, scram = 0 } = {}) {
      k.reloj(t); const ob = clamp01(potencia) * (1 - clamp01(scram)); po = suavizar(po, ob, dt, ob < po ? 1.6 : .9);
      gi -= dt * (.10 * (1 - clamp01(scram)) + 5.6 * po); rot.rotation.z = gi;
      const lat = 1 + .05 * Math.sin(t * 5.1) + .04 * Math.sin(t * 8.7);
      u.smqP.value = po * lat; u.smqG.value = (gi * 1) % TAU; u.smqT.value = t % 600;
      k.luz(1, mezcla(COL.violeta, COL.cian, po * .35), .03 + .85 * po * lat); k.nivel(2, .22 + .75 * po); k.luz(5, mezcla(COL.violeta, COL.cian, .25), 2.6 * po * lat);
      k.luz(3, mezcla(COL.turquesa, COL.ambar, scram), .8 + .35 * scram * Math.sin(t * 2.4)); k.luz(4, mezcla(COL.violeta, COL.cian, po * .25), po * .9 * lat);
    },
  });
}

/* =====================================================================================
   Consolas
   ===================================================================================== */
const TECLAS = [PALETA.lavanda, PALETA.violeta, PALETA.violeta, PALETA.violeta, PALETA.lavanda, PALETA.violeta, PALETA.lavanda, PALETA.cian, PALETA.cian, PALETA.lavanda, PALETA.violeta, PALETA.turquesa, PALETA.lavanda, PALETA.ambar];
// Mandos en el marco de una superficie: x a la derecha, z hacia el operador, y hacia fuera
function mandos(o, sg, rnd) {
  const m = {
    placa: (x, z, w, d, pin = PIN.cascoOsc) => o.s(caja(w, .012, d, .004), pin, [x, .003, z]),
    tecla(x, z, w, d, c, f = rnd()) { o.s(caja(w + .007, .006, d + .007, .002), PIN.negro, [x, .0105, z]); o.s(caja(w, .013, d, .0035), lampara(c, 12, f, { r: .26, g: deTapa(.5) }), [x, .0170, z]); },
    teclado(x, z, cols, filas, px, pz, w, d, colores = TECLAS) { for (let j = 0; j < filas; j++) for (let i = 0; i < cols; i++) m.tecla(x + (i - (cols - 1) / 2) * px, z + (j - (filas - 1) / 2) * pz, w, d, colores[Math.floor(rnd() * colores.length)]); },
    rotulo: (n, x, z, h, tinte = PALETA.tenue, brillo = .10, y = .0100) => o.c(n, [x, y, z], [-PI / 2, 0, 0], { h, tinte, brillo }),
    mando(x, z, r, frac, c = PALETA.lavanda) {
      o.c('escala', [x, .0100, z], [-PI / 2, 0, 0], { w: r * 5.0, h: r * 5.0, tinte: PALETA.tenue, brillo: .06 });
      const a = (-225 + 270 * frac) * PI / 180;
      o.con([x, .009, z], [0, -a - PI / 2, 0], () => {
        o.s(torno([[0, 0], [r * 1.28, 0], [r * 1.28, .003], [r * 1.05, .006]], sg(28), { b: .001 }), PIN.negro);
        o.s(torno([[r, .004], [r * .90, .026]], 22, { facetas: true }), PIN.aceroOsc); o.s(torno([[r * .92, .0255], [r * .78, .0285], [0, .0285]], 22, { b: .001 }), PIN.acero);
        o.s(caja(.0032, .003, r * .62, .001), lampara(c, 2), [0, .0290, -r * .52]);
      });
    },
    deslizador(x, z, id, L = .17) {
      o.s(caja(.011, .004, L, .001), PIN.negro, [x, .0085, z]); o.c('regla', [x - .024, .0100, z], [-PI / 2, 0, 0], { h: L * .96, w: .020, tinte: PALETA.tenue, brillo: .06 });
      o.s(caja(.034, .017, .022, .004), PIN.acero, [x, .0195, z], null, 1, id); o.s(caja(.028, .003, .0035, .001), lampara(PALETA.cian, 2), [x, .0285, z], null, 1, id);
    },
    vumetro(x, z, col, n = 12) { o.s(caja(.024, .004, n * .0088 + .008, .001), PIN.negro, [x, .0085, z]); for (let j = 0; j < n; j++) o.s(caja(.017, .004, .0058, .0012), lampara(j > n - 3 ? PALETA.ambar : j > n - 6 ? PALETA.turquesa : PALETA.cian, 15, (col * 12 + j) / 255), [x, .0112, z + (n / 2 - .5 - j) * .0088]); },
    interruptor(x, z, on) { o.s(torno([[.010, 0], [.010, .004], [.0065, .008], [0, .008]], 12, { b: .001 }), PIN.acero, [x, .009, z]); o.s(barrer([V3(x, .014, z), V3(x, .034, z + (on ? -.011 : .011))], u => .0028 + .0016 * u, 9), PIN.cromo); o.s(esfera(.0032, 8), lampara(on ? PALETA.turquesa : 0x3a2f60, 2), [x, .0105, z - .021]); },
    // hueco de pantalla con marco, teclas de función y rótulo; devuelve la ranura en coordenadas del objeto
    pantalla(x, z, w, h, nombre, teclas = 7) {
      o.s(extruir(rect(w + .046, h + .046, .014), .015, { b: .004, huecos: [rect(w + .004, h + .004, .006)] }), PIN.aceroOsc, [x, .004, z], [-PI / 2, 0, 0]);
      o.s(caja(w + .012, .004, h + .012, .001), PIN.cristal, [x, .0085, z]);
      o.s(caja(w * .22, .0016, .0030, .0006), lampara(0xffffff, 1), [x, .0196, z + h / 2 + .0125]);
      if (nombre) m.rotulo(nombre, x, z - h / 2 - .036, .0165, PALETA.tenue, .16);
      for (let j = 0; j < teclas; j++) m.tecla(x + (j - (teclas - 1) / 2) * (w / teclas), z + h / 2 + .043, w / teclas - .014, .018, j === 0 ? PALETA.cian : PALETA.lavanda);
      const M = new THREE.Matrix4().multiplyMatrices(o.m, matriz([x, .0120, z], [-PI / 2, 0, 0])), pos = V3(), quat = new THREE.Quaternion(); M.decompose(pos, quat, _s);
      return { nombre, pos, quat, ancho: w, alto: h };
    },
    punto: (x, y, z) => V3(x, y, z).applyMatrix4(o.m),
  };
  return m;
}
export function crearConsola({ ancho = 4.4, fondo = 1.0, plana = true, entorno = null, calidad = 'alta' } = {}) {
  return (plana ? consolaPrincipal : consolaPequena)({ ancho, fondo, entorno, calidad });
}

// Animación común: tiras y pilotos que pasan a ámbar o rosa con la alerta
function animarConsola(k) {
  let al = 0, ac = .5;
  return (dt, t, { alerta = 0, actividad = .6 } = {}) => {
    k.reloj(t); al = suavizar(al, clamp01(alerta), dt, .3); ac = suavizar(ac, clamp01(actividad), dt, .6);
    k.U.smqAlerta.value = al; k.U.smqActividad.value = ac;
    const lat = .5 + .5 * Math.sin(t * (2.2 + 2.2 * al)), av = mezcla(COL.ambar, COL.critico, escalon(.55, .95, al)); _c2.copy(av);
    k.luz(1, _c3.copy(COL.violeta).lerp(_c2, escalon(.05, .35, al)), .85 + al * (.9 * lat - .25));
    k.luz(3, _c3, .85 - al * (.62 - .22 * lat)); k.nivel(2, .75 + .25 * ac); k.nivel(4, .50 + .05 * Math.sin(t * .8)); k.nivel(6, 1.25);
    k.luz(5, COL.turquesa, .62 + .38 * (.5 + .5 * Math.sin(t * 1.7)));
    k.luz(7, _c3.copy(COL.cian).lerp(_c2, escalon(.05, .4, al)), 1.25 + al * .8 * lat);
  };
}
const _c2 = new THREE.Color(), _c3 = new THREE.Color();

function consolaPrincipal({ ancho, fondo, entorno, calidad }) {
  const k = taller('consola', { entorno, calidad, largo: true }), o = new Obra(), sg = k.seg, rnd = azar(41), m = mandos(o, sg, rnd);
  const W = ancho / 2, D = fondo / 2, e = ancho / 4.4, YT = 1.05, zc = D - .44, zf = zc / 2 - D / 2;      // canto de la franja plana y su centro
  const a = { y: 1.004, z: zc }, b = { y: .862, z: D - .03 }, alfa = Math.atan2(a.y - b.y, b.z - a.z), L = Math.hypot(a.y - b.y, b.z - a.z);
  o.sombra(ancho + .25, fondo + .3, 0, -.03, .85);
  // costados: silueta de la consola, con canto claro y filo luminoso
  const lado = redondear([[-D, 0], [zc - .02, 0], [zc + .02, .06], [zc + .05, .52], [zc + .19, .70], [D - .01, .775], [D, .87], [zc + .015, 1.030], [zc, YT + .018], [-D, YT + .018]], [.01, .02, .03, .10, .10, .03, .02, .02, .012, .01]);
  for (const s of [-1, 1]) {
    o.s(extruir(lado, .055, { b: .007, suave: 45 }), PIN.casco, [s > 0 ? W : -W + .055, 0, 0], [0, -PI / 2, 0]);
    const x = s * (W + .001), q = s * PI / 2;
    o.s(caja(.006, .012, .42, .002), lampara(0xffffff, 1), [x, .94, -D + .26]); o.s(caja(.008, .46, .34, .006), PIN.cascoOsc, [x, .52, -D + .24]);
    for (let j = 0; j < 8; j++) o.s(caja(.010, .010, .24, .003), PIN.negro, [x + s * .002, .36 + j * .026, -D + .24]);
    pernos(o, [[x + s * .003, .71, -D + .11], [x + s * .003, .71, -D + .37], [x + s * .003, .33, -D + .11], [x + s * .003, .33, -D + .37]], .008, .006, PIN.aceroOsc, [0, 0, -s * PI / 2]);
    o.c('codigo', [x + s * .0045, .64, -D + .24], [0, q, 0], { h: .03, tinte: PALETA.tenue });
  }
  // pedestal con zócalo, seis registros y emblema
  const zp = zc + .035;
  o.s(caja(ancho - .16, .085, D + zp - .06, .006), PIN.goma, [0, .043, (zp - .06 - D) / 2]);
  o.s(caja(ancho - .11, .90, D + zp - .02, .006), PIN.oscuro, [0, .53, (zp - .02 - D) / 2]);
  const np = 6, wp = (ancho - .13) / np;
  o.s(caja(wp * 2 - .014, .66, .022, .008), PIN.casco, [0, .435, zp - .012]);
  for (let j = 0; j < np; j++) {
    const x = -W + .065 + wp * (j + .5);
    if (j !== 2 && j !== 3) o.s(caja(wp - .014, .66, .022, .008), PIN.cascoOsc, [x, .435, zp - .012]);
    if (j === 0 || j === 5) for (let q = 0; q < 11; q++) o.s(caja(wp * .62, .013, .014, .004), PIN.negro, [x, .24 + q * .032, zp - .001], [.5, 0, 0]);
    if (j === 1 || j === 4) { o.s(caja(wp * .60, .34, .012, .006), PIN.casco, [x, .43, zp + .002]); for (const s of [-1, 1]) { o.s(torno([[.020, 0], [.020, .006], [0, .006]], 18, { b: .002 }), PIN.acero, [x + s * wp * .23, .43, zp + .007], EJE_Z); o.s(caja(.026, .005, .004, .001), PIN.negro, [x + s * wp * .23, .43, zp + .0135], [0, 0, .6]); } o.c(j === 1 ? 'auxiliar' : 'vital', [x, .545, zp + .0092], null, { h: .022, tinte: PALETA.tenue }); }
    pernos(o, [[x - wp / 2 + .03, .74, zp - .001], [x + wp / 2 - .03, .74, zp - .001], [x - wp / 2 + .03, .13, zp - .001], [x + wp / 2 - .03, .13, zp - .001]], .009, .006, PIN.aceroOsc, EJE_Z);
  }
  o.c('malkevnia', [0, .485, zp + .0004], null, { h: .082, tinte: PALETA.texto, brillo: .22 }); o.c('maquinas', [0, .415, zp + .0004], null, { h: .026, tinte: PALETA.tenue, brillo: .10 });
  // vientre bajo la superficie inclinada, ménsulas y luz indirecta
  o.s(caja(ancho - .11, .022, .40, .005), PIN.oscuro, [0, .806, zc + .235], [.10, 0, 0]);
  for (let j = 1; j < np; j++) if (j !== 3) o.s(extruir([[zp - .02, .46], [zp + .012, .46], [D - .06, .775], [D - .06, .80], [zp - .02, .82]], .022, { b: .004 }), PIN.casco, [-W + .065 + wp * j + .011, 0, 0], [0, -PI / 2, 0]);
  o.s(caja(ancho - .2, .008, .022, .002), lampara(0xffffff, 1), [0, .790, zc + .17]);
  o.mancha('rampa', [0, .50, zp + .0008], null, ancho - .14, .56, 0xffffff, .62, 3); o.mancha('halo', [0, .006, D + .12], [-PI / 2, 0, 0], ancho * 1.12, 1.25, 0xffffff, .26, 3);

  // franja trasera plana (tapa a y = 1,05) con la placa térmica del gato en el centro
  const gx = .50, gz = .205, wl = W - .055 - gx - .02;
  for (const s of [-1, 1]) {
    const x = s * (gx + .02 + wl / 2);
    o.s(caja(wl - .004, .055, zc + D, .006), PIN.cascoOsc, [x, YT - .0275, zf]); o.s(caja(.004, .004, zc + D - .02, .001), PIN.negro, [s * (gx + .02 + wl * .5), YT - .0005, zf]);
    pernos(o, [[s * (gx + .06), YT - .001, -D + .05], [s * (gx + .06), YT - .001, zc - .04], [s * (W - .10), YT - .001, -D + .05], [s * (W - .10), YT - .001, zc - .04]], .008, .004, PIN.aceroOsc);
  }
  o.s(caja(gx * 2 + .04, .055, zc - (zf + gz), .006), PIN.cascoOsc, [0, YT - .0275, (zc + zf + gz) / 2]); o.s(caja(gx * 2 + .04, .055, zf - gz + D, .006), PIN.cascoOsc, [0, YT - .0275, (zf - gz - D) / 2]);
  o.s(caja(gx * 2 + .02, .006, gz * 2 + .02, .001), lampara(0xff9a4a, 4, 0, { g: (x, y, z) => 1 }), [0, YT - .034, zf]);
  for (let j = 0, n = 32; j < n; j++) o.s(caja(.0185, .024, gz * 2, .004), { c: 0xa890a8, r: .34, m: .85, k: (x, y) => (y < 0 ? 4 : 0) }, [-gx + (j + .5) * gx * 2 / n, YT - .012, zf]);
  o.s(extruir(rect(gx * 2 + .05, gz * 2 + .05, .02), .0045, { b: .0015, huecos: [rect(gx * 2, gz * 2, .012)] }), PIN.laton, [0, YT - .002, zf], [-PI / 2, 0, 0]);
  o.c('termica', [.035, YT - .0225, zc + .0012], null, { h: .021, tinte: PALETA.ambar, brillo: .40 }); o.c('huella', [-.125, YT - .0225, zc + .0012], null, { h: .028, tinte: PALETA.ambar, brillo: .45 });
  o.s(caja(ancho - .13, .030, .016, .004), PIN.casco, [0, YT + .012, -D + .010]); o.s(caja(ancho - .2, .005, .006, .001), lampara(0xffffff, 1), [0, YT + .020, -D + .0195]);

  // a los lados: intercomunicador, taza, cuaderno y flexo
  o.con([-W + .40, YT, zf - .06], [0, .10, 0], () => {
    o.s(caja(.46, .115, .24, .014), PIN.casco, [0, .0575, 0]); o.s(caja(.43, .086, .008, .003), PIN.oscuro, [0, .060, .119]);
    for (let j = 0; j < 9; j++) o.s(caja(.15, .0045, .008, .001), PIN.negro, [-.115, .030 + j * .0075, .1235]);
    for (const [x, c, f] of [[.02, PALETA.turquesa, .7], [.055, PALETA.lavanda, .8], [.09, PALETA.lavanda, .9]]) o.s(caja(.024, .020, .010, .003), lampara(c, 12, f), [x, .043, .124]);
    o.s(torno([[.019, 0], [.019, .014], [.016, .017], [0, .017]], 20, { b: .002 }), PIN.acero, [.16, .062, .122], EJE_Z); o.c('mensajes', [.055, .080, .1235], null, { h: .013, tinte: PALETA.tenue, brillo: .2 });
    o.s(barrer(camino([V3(.19, .11, -.05), V3(.19, .20, -.05), V3(.13, .27, .06)], .07, 7), .0045, 8), PIN.aceroOsc); o.s(barrer([V3(.135, .264, .052), V3(.112, .290, .090)], .011, 12), PIN.negro);
  });
  o.con([-.92, YT, zf + .03], null, () => {
    o.s(cilindro(.052, .005, 28, .002), PIN.goma);
    o.s(torno([[0, .005], [.033, .005], [.038, .012], [.040, .092], [.0375, .094], [.0355, .092], [.034, .022], [0, .020]], sg(30), { b: .002, suave: 30 }), { ...PIN.ceramica, c: 0x8d78d8, r: .35 });
    o.s(disco(.0352, 24), { c: 0x2a1512, r: .15, m: 0 }, [0, .078, 0]); o.s(barrer(camino([V3(.037, .078, 0), V3(.066, .078, 0), V3(.066, .030, 0), V3(.036, .030, 0)], .02, 6), .0055, 8), { ...PIN.ceramica, c: 0x8d78d8, r: .35 });
    o.c('huella', [0, 0, 0], [0, .15, 0], { geo: (() => { const g = parche(.0403, .030, .030, 6); for (let j = 1; j < g.p.length; j += 3) g.p[j] += .052; return g; })(), tinte: PALETA.texto });
  });
  o.con([-1.28, YT, zf + .02], [0, .28, 0], () => { o.s(caja(.17, .012, .23, .003), { c: 0x4b2d7a, r: .8, m: 0 }, [0, .006, 0]); o.s(caja(.164, .008, .224, .001), { c: 0xcfc6e6, r: .9, m: 0 }, [.002, .008, 0]); o.s(caja(.17, .003, .23, .001), { c: 0x5b3a8f, r: .7, m: 0 }, [0, .0145, 0]); o.s(caja(.006, .0035, .23, .001), PIN.ambar, [.062, .0150, 0]); o.s(barrer([V3(-.05, .0205, .09), V3(.045, .0205, -.07)], .0042, 8), PIN.laton); });
  o.con([1.42, YT, zf - .10], [0, -.35, 0], () => {
    o.s(torno([[0, 0], [.062, 0], [.062, .010], [.050, .018], [0, .018]], sg(30), { b: .003 }), PIN.cascoClaro);
    o.s(barrer(camino([V3(0, .016, 0), V3(0, .15, -.02), V3(.02, .28, .04), V3(.02, .27, .17)], .11, 8), .0065, 9), PIN.laton);
    o.con([.02, .262, .185], [1.05, 0, 0], () => { o.s(torno([[.052, -.05], [.046, -.020], [.022, .018], [.012, .030], [0, .032]], sg(28), { suave: 60 }), PIN.cascoClaro); o.s(torno([[.046, -.046], [0, -.046]], 24), { c: 0xffd9a8, r: .5, m: 0, k: 6 }, null, [0, 0, 0]); o.s(torno([[0, -.047], [.044, -.047]], 24), { c: 0xffd9a8, r: .5, m: 0, k: 6 }); });
  });
  o.mancha('halo', [1.42, YT + .0012, zf + .02], [-PI / 2, 0, 0], .74, .44, 0xffc890, .55);
  // maceta con una suculenta
  o.con([.80, YT, zf - .10], null, () => {
    o.s(torno([[0, 0], [.036, 0], [.046, .062], [.042, .064], [.040, .054], [0, .054]], sg(26), { b: .003 }), { ...PIN.ceramica, c: 0xb8a8e0 });
    for (let c = 0; c < 3; c++) for (let j = 0, n = 9 - c * 2; j < n; j++) { const g = j / n * TAU + c * .4, inc = .5 + c * .42; o.s(barrer([V3(0, .052, 0), V3(Math.cos(g) * .026 * (1.4 - inc * .5), .062 + inc * .020, Math.sin(g) * .026 * (1.4 - inc * .5)), V3(Math.cos(g) * .062 * (1.35 - inc * .6), .066 + inc * .048, Math.sin(g) * .062 * (1.35 - inc * .6))], u => .0085 * (1 - u * .85) + .0012, 7), { c: c === 2 ? 0x8fd0b0 : 0x5f9f8c, r: .55, m: 0 }); }
  });

  // superficie inclinada
  const ranuras = []; let puntoTurno = null;
  o.con([0, (a.y + b.y) / 2, (a.z + b.z) / 2], [alfa, 0, 0], () => {
    o.s(caja(ancho - .11, .05, L, .006), PIN.negro, [0, -.0265, 0]);
    const zona = (x0, x1, pin) => { m.placa((x0 + x1) / 2 * e, 0, (x1 - x0) * e, L - .024, pin); return (x0 + x1) / 2 * e; };
    let x = zona(-2.125, -1.625);                                   // teclado izquierdo
    m.rotulo('auxiliar', x - .122, -.186, .0175); m.rotulo('vital', x + .122, -.186, .0175);
    m.teclado(x - .122, -.045, 4, 5, .056, .048, .043, .034); m.teclado(x + .122, -.045, 4, 5, .056, .048, .043, .034);
    for (let j = 0; j < 9; j++) m.interruptor(x + (j - 4) * .053, .150, rnd() > .35);
    x = zona(-1.615, -.995); ranuras.push(m.pantalla(x, -.018, .55, .265, 'sistemas', 7));
    x = zona(-.985, -.715, PIN.casco);                              // botón grande de turno y arranque
    m.rotulo('turno', x, -.172, .021, PALETA.turquesa, .35); m.rotulo('arranque', x, .160, .0165, PALETA.tenue, .15);
    o.s(torno([[.112, 0], [.112, .006], [.104, .012], [.092, .012], [.090, .004]], sg(48), { b: .002 }), PIN.acero, [x, .008, -.010]);
    for (let j = 0; j < 8; j++) { const g = (j + .5) / 8 * TAU; o.s(perno(.0052, .004), PIN.aceroOsc, [x + Math.cos(g) * .103, .0195, -.010 + Math.sin(g) * .103]); }
    o.s(torno([[.091, .006], [.082, .012], [.074, .012]], sg(48), { suave: 60 }), lampara(0xffffff, 5), [x, .008, -.010]);
    o.s(torno([[.072, .004], [.072, .022], [.066, .028]], sg(44), { b: .003 }), PIN.aceroOsc, [x, .008, -.010]);
    o.s(torno([[.066, .026], [.060, .031], [.035, .034], [0, .035]], sg(44), { suave: 60 }), lampara(0xffffff, 5, 0, { r: .22, g: (px, py, pz) => .60 + .22 * Math.hypot(px, pz) / .066 }), [x, .008, -.010]);
    o.c('guardia', [x, .0438, -.010], [-PI / 2, 0, 0], { h: .017, tinte: 0x12303a }); puntoTurno = m.punto(x, .040, -.010);
    x = zona(-.705, -.135); ranuras.push(m.pantalla(x, -.018, .50, .265, 'guardia', 6));
    x = zona(-.125, .305);                                          // deslizadores motorizados y vúmetros
    m.rotulo('campo', x - .10, -.186, .0175); m.rotulo('inyeccion', x + .11, -.186, .0175);
    for (let j = 0; j < 5; j++) { const q = x + (j - 2) * .080; m.vumetro(q + .010, -.115, j); m.deslizador(q + .010, .040, j + 1, .165); m.tecla(q + .004, .160, .040, .022, [PALETA.cian, PALETA.cian, PALETA.cian, PALETA.magenta, PALETA.magenta][j]); }
    x = zona(.315, .935); ranuras.push(m.pantalla(x, -.018, .55, .265, 'historico', 7));
    x = zona(.945, 1.175);                                          // mandos giratorios
    for (let j = 0; j < 6; j++) m.mando(x + (j % 2 ? .056 : -.056), -.120 + Math.floor(j / 2) * .110, .021, [.35, .6, .8, .45, .25, .7][j], j < 2 ? PALETA.cian : j < 4 ? PALETA.lavanda : PALETA.ambar);
    x = zona(1.185, 1.740); ranuras.push(m.pantalla(x, -.018, .50, .265, 'mensajes', 6));
    zona(1.750, 2.125);
  });
  // canto acolchado con filo luminoso
  o.s(cilindro(.026, ancho - .112, 18, .004), { ...PIN.goma, c: 0x2a2145, r: .7 }, [-W + .056, .849, D - .026], EJE_X);
  o.s(caja(ancho - .12, .050, .030, .008), PIN.casco, [0, .815, D - .035]); o.s(caja(ancho - .16, .007, .008, .002), lampara(0xffffff, 1), [0, .815, D - .0195]);
  // torreta del regulador: chapa libre para la palanca, mirando al operador
  const px = 1.935 * e, pz = D + .002;
  o.s(caja(.355, .43, .27, .020), PIN.casco, [px, 1.005, pz - .135]); o.s(caja(.320, .385, .010, .006), PIN.oscuro, [px, 1.005, pz + .002]);
  o.s(caja(.175, .290, .008, .004), PIN.aceroOsc, [px, .985, pz + .008]); pernos(o, [[px - .145, 1.180, pz + .006], [px + .145, 1.180, pz + .006], [px - .145, .830, pz + .006], [px + .145, .830, pz + .006]], .007, .005, PIN.acero, EJE_Z);
  o.c('regulador', [px, 1.172, pz + .0082], null, { h: .026, tinte: PALETA.turquesa, brillo: .40 }); o.c('auto', [px - .124, 1.110, pz + .0082], null, { h: .014, tinte: PALETA.tenue, brillo: .2 }); o.c('manual', [px - .124, .862, pz + .0082], null, { h: .014, tinte: PALETA.tenue, brillo: .2 });
  for (let j = 0; j < 6; j++) o.s(caja(.014, .022, .006, .002), lampara(j < 3 ? PALETA.turquesa : PALETA.lavanda, 12, .55 + j * .06), [px + .128, .905 + j * .034, pz + .009]);
  for (let j = 0; j < 6; j++) o.s(caja(.030, .006, .20, .002), PIN.negro, [px - .11 + j * .044, 1.2205, pz - .135]);
  k.montar(o);
  k.U.smqEje.value.set(0, -Math.sin(alfa), Math.cos(alfa)).multiplyScalar(.115);
  return k.fin({
    colision: [-W, -D, W, D], ranuras, camaGato: V3(0, YT, zf), puntoTurno, puntoRegulador: V3(px, .985, pz + .0122), update: animarConsola(k),
  });
}

function consolaPequena({ ancho, fondo, entorno, calidad }) {
  const k = taller('consola-campo', { entorno, calidad, largo: true }), o = new Obra(), sg = k.seg, rnd = azar(77), m = mandos(o, sg, rnd), W = ancho / 2, D = fondo / 2;
  const a = { y: 1.10, z: -D + .03 }, b = { y: .885, z: D - .02 }, alfa = Math.atan2(a.y - b.y, b.z - a.z), L = Math.hypot(a.y - b.y, b.z - a.z);
  o.sombra(ancho * .95, fondo * 1.15, 0, 0, .85);
  // base, columna y cables
  o.s(extruir(rect(ancho * .62, fondo * .82, .06), .04, { b: .008 }), PIN.cascoOsc, [0, 0, 0], [-PI / 2, 0, 0]); pernos(o, [[-ancho * .27, .04, -.22], [ancho * .27, .04, -.22], [-ancho * .27, .04, .22], [ancho * .27, .04, .22]], .014, .012, PIN.acero);
  const col = redondear([[-.17, .03], [.12, .03], [.13, .42], [.22, .80], [.22, .90], [-.24, 1.04], [-.24, .88], [-.17, .55]], [.01, .02, .12, .05, .01, .01, .05, .12]);
  o.s(extruir(col, ancho * .40, { b: .012, suave: 45 }), PIN.casco, [ancho * .20, 0, 0], [0, -PI / 2, 0]);
  for (const s of [-1, 1]) { o.s(extruir(col.map(([z, y]) => [z * .72, .06 + y * .86]), .016, { b: .005, suave: 45 }), PIN.cascoOsc, [s > 0 ? ancho * .20 + .012 : -ancho * .20 + .004, 0, 0], [0, -PI / 2, 0]); o.s(caja(.010, .40, .010, .003), lampara(0xffffff, 1), [s * ancho * .165, .33, .133], [0, 0, 0]); }
  o.s(caja(ancho * .27, .30, .014, .006), PIN.cascoOsc, [0, .30, .129]); for (let j = 0; j < 7; j++) o.s(caja(ancho * .20, .010, .012, .003), PIN.negro, [0, .21 + j * .024, .137], [.4, 0, 0]); o.c('codigo', [0, .415, .1365], null, { h: .022, tinte: PALETA.tenue });
  for (const [x, r, c] of [[-.07, .016, 0x5b3fa8], [0, .020, 0x15101f], [.07, .014, 0x15101f]]) o.s(barrer(camino([V3(x, .74, -.20), V3(x * 1.2, .62, -.30), V3(x * 1.6, .12, -.29), V3(x * 1.8, .02, -.33)], .14, 7), r, 9), { ...PIN.goma, c, r: .65 });
  // cabezal
  let puntoFijar = null;
  o.con([0, (a.y + b.y) / 2, (a.z + b.z) / 2], [alfa, 0, 0], () => {
    o.s(extruir(rect(ancho - .03, L + .03, .05), .075, { b: .014 }), PIN.cascoOsc, [0, -.078, 0], [-PI / 2, 0, 0]);
    for (const s of [-1, 1]) { o.s(caja(.030, .095, L + .05, .010), PIN.casco, [s * (W - .015), -.030, 0]); o.s(caja(.006, .008, L - .10, .002), lampara(0xffffff, 1), [s * (W + .0005), -.010, 0]); }
    o.s(caja(ancho - .07, .012, L - .030, .004), PIN.oscuro, [0, .001, 0]);
    // visera trasera con luz
    o.s(caja(ancho - .06, .045, .045, .010), PIN.casco, [0, .020, -L / 2 + .010]); o.s(caja(ancho - .16, .006, .005, .001), lampara(0xffffff, 1), [0, .016, -L / 2 + .0345]);
    m.placa(0, -.055, .50, L - .20, PIN.cascoOsc); for (const s of [-1, 1]) m.placa(s * (W - .185), -.055, .285, L - .20, PIN.cascoOsc); m.placa(0, L / 2 - .070, ancho - .09, .105, PIN.casco);
    // instrumento central: los tres anillos del campo
    m.rotulo('calibra', 0, -L / 2 + .068, .020, PALETA.texto, .25);
    const z0 = -.040;
    o.s(torno([[.196, 0], [.196, .008], [.186, .014], [.180, .010], [.180, .002]], sg(64), { b: .002 }), PIN.acero, [0, .008, z0]); o.s(disco(.181, sg(56)), PIN.cristal, [0, .0105, z0]);
    for (const [r, n] of [[.160, 48], [.122, 36], [.084, 24]]) for (let j = 0; j < n; j++) { const g = j / n * TAU; if (j % (n / 12) === 0) o.s(caja(.0030, .003, .020, .001), lampara(PALETA.texto, 2), [Math.sin(g) * r, .0125, z0 + Math.cos(g) * r], [0, g, 0]); else o.s(caja(TAU * r / n * .62, .003, .0075, .001), lampara(0xffffff, 7), [Math.sin(g) * r, .0122, z0 + Math.cos(g) * r], [0, g, 0]); }
    o.s(torno([[.044, 0], [.044, .006], [.034, .012], [0, .013]], sg(32), { b: .002, suave: 40 }), lampara(PALETA.magenta, 2, 0, { r: .2, g: (x, y, z) => 1 - .45 * Math.hypot(x, z) / .044 }), [0, .010, z0]);
    // teclas a los lados, tres mandos y el botón de fijar
    for (const s of [-1, 1]) { m.teclado(s * (W - .185), -.120, 4, 4, .060, .048, .046, .034); for (let j = 0; j < 4; j++) m.vumetro(s * (W - .185) + (j - 1.5) * .060, .060, j + (s > 0 ? 6 : 1), 10); }
    m.rotulo('anillos', -.18, L / 2 - .110, .0145, PALETA.texto, .15);
    for (let j = 0; j < 3; j++) m.mando(-.18 + (j - 1) * .145, L / 2 - .062, .022, .3 + j * .2, PALETA.cian);
    const xf = W - .175; o.s(torno([[.050, 0], [.050, .007], [.040, .010], [.038, .003]], sg(36), { b: .002 }), PIN.acero, [xf, .008, L / 2 - .070]); o.s(torno([[.036, .003], [.036, .018], [.030, .022], [0, .024]], sg(32), { b: .003, suave: 30 }), lampara(0xffffff, 7, 0, { r: .22, g: () => .8 }), [xf, .008, L / 2 - .070]);
    m.rotulo('fijar', xf - .085, L / 2 - .070, .020, PALETA.texto, .25); puntoFijar = m.punto(xf, .03, L / 2 - .070);
  });
  // asas a los lados
  for (const s of [-1, 1]) o.s(barrer(camino([V3(s * (W - .02), .955, .23), V3(s * (W + .045), .965, .22), V3(s * (W + .045), 1.055, -.05), V3(s * (W - .02), 1.065, -.06)], .035, 6), .011, 10), PIN.acero);
  o.mancha('halo', [0, .042, .16], [-PI / 2, 0, 0], .8, .5, 0xffffff, .22, 3); o.mancha('halo', [0, .006, .25], [-PI / 2, 0, 0], ancho * 1.5, 1.1, 0xffffff, .20, 3);
  k.montar(o);
  return k.fin({ colision: [-W - .05, -D, W + .05, D], ranuras: [], puntoFijar, update: animarConsola(k) });
}

/* =====================================================================================
   Bandeja de cables
   ===================================================================================== */
export function crearBandejaCables(puntos, { ancho = .3, techo = 3, entorno = null, calidad = 'alta' } = {}) {
  const k = taller('bandeja', { entorno, calidad, largo: true }), o = new Obra(), W = ancho / 2, rnd = azar(19), n = puntos.length - 1, T = [], N = [], B = [];
  for (let j = 0; j < n; j++) {                                      // marco por tramo: Z a lo largo, Y hacia los cables
    T.push(puntos[j + 1].clone().sub(puntos[j]).normalize());
    N.push(j ? N[j - 1].clone().applyQuaternion(new THREE.Quaternion().setFromUnitVectors(T[j - 1], T[j])) : Math.abs(T[0].y) > .9 ? V3(0, 0, 1) : V3(0, 1, 0));
    B.push(V3().crossVectors(N[j], T[j]).normalize());
  }
  for (let j = 0; j < n; j++) {
    const L = puntos[j].distanceTo(puntos[j + 1]), s0 = j ? W + .01 : 0, s1 = L - (j < n - 1 ? W + .01 : 0), l = s1 - s0, q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(B[j], N[j], T[j]));
    o.con(puntos[j].toArray(), q, () => {
      for (const s of [-1, 1]) { o.s(caja(.008, .062, l, .002), PIN.cascoOsc, [s * W, .012, s0 + l / 2]); o.s(caja(.020, .006, l, .002), PIN.casco, [s * (W + .006), .042, s0 + l / 2]); }
      for (let z = s0 + .06; z < s1; z += .24) o.s(caja(ancho, .010, .030, .003), PIN.aceroOsc, [0, -.014, z]);
      if (Math.abs(T[j].y) < .5) for (let z = s0 + .35; z < s1 - .1; z += 1.45) {   // péndolas al techo
        const h = techo - puntos[j].y - T[j].y * z; if (h < .06 || h > 1.6) continue;
        o.s(caja(ancho + .10, .018, .036, .004), PIN.casco, [0, -.030, z]);
        for (const s of [-1, 1]) { o.s(cilindro(.0065, h + .04, 9), PIN.acero, [s * (W + .035), -.04, z]); o.s(torno([[.013, 0], [.013, .010], [0, .010]], 6, { facetas: true, b: .002 }), PIN.laton, [s * (W + .035), -.021, z]); o.s(caja(.05, .008, .05, .002), PIN.casco, [s * (W + .035), h - .004, z]); }
      }
      for (let z = s0 + .5; z < s1; z += .97) o.s(caja(ancho * .84, .005, .012, .002), PIN.negro, [0, .032, z]);
    });
    if (j < n - 1) {                                                 // esquina
      const P = puntos[j + 1];
      o.con(P.toArray(), q, () => { o.s(caja(ancho + .02, .008, ancho + .02, .002), PIN.cascoOsc, [0, -.016, 0]); });
      for (const d of [T[j].clone(), T[j + 1].clone().negate()]) { const qq = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, N[j], V3().crossVectors(d, N[j]))); if (Math.abs(N[j].dot(N[j + 1])) > .9) { o.con(P.toArray(), qq, () => { o.s(caja(.008, .062, ancho + .016, .002), PIN.cascoOsc, [W, .012, 0]); o.s(caja(.020, .006, ancho + .02, .002), PIN.casco, [W + .006, .042, 0]); }); } }
    }
  }
  // mazos: goma negra y violeta, y dos cables de datos con pulsos
  const cables = [[-.40, .0165, 0x17111f], [-.24, .014, 0x5a3da6], [-.10, .017, 0x1b1426], [.03, .010, PALETA.cian], [.10, .013, 0x6a49bd], [.23, .0165, 0x17111f], [.35, .009, PALETA.magenta], [.42, .012, 0x3a2f60], [-.32, .010, 0x7a5fd0], [-.02, .012, 0x120d1c], [.16, .010, 0x241b3c]];
  cables.forEach(([fx, r, c], id) => {
    const alto = id > 7 ? .030 : r - .008, datos = c === PALETA.cian || c === PALETA.magenta, base = puntos.map((P, j) => {
      const x = fx * ancho, u = Math.max(0, j - 1), v = Math.min(n - 1, j), c1 = B[u].clone().add(B[v]).multiplyScalar(x / (1 + B[u].dot(B[v])));
      return P.clone().add(c1).addScaledVector(N[v], alto);
    });
    const fino = [base[0]]; for (let j = 1; j < base.length; j++) { const L = base[j].distanceTo(base[j - 1]), m2 = Math.max(1, Math.round(L / .42)); for (let q = 1; q <= m2; q++) { const P = base[j - 1].clone().lerp(base[j], q / m2); if (q < m2) P.addScaledVector(B[j - 1], (rnd() - .5) * .018).addScaledVector(N[j - 1], (rnd() - .3) * .006); fino.push(P); } }
    const cam = camino(fino, .10, 3), sec = calidad === 'baja' ? 5 : 7, lar = [];
    if (datos) { let l = 10; cam.forEach((P, j) => { if (j) l += P.distanceTo(cam[j - 1]); for (let q = 0; q < sec; q++) lar.push(l); }); }
    o.s(barrer(cam, r, sec, { tapas: false }), { c, r: datos ? .35 : .62, m: 0 }, null, null, 1, datos ? lar : 0);
  });
  k.montar(o);
  let ac = 1;
  return k.fin({ colision: null, update(dt, t, { actividad = 1 } = {}) { k.reloj(t); ac = suavizar(ac, clamp01(actividad), dt, .5); k.U.smqActividad.value = ac; } });
}

/* =====================================================================================
   Armarios y taquillas
   ===================================================================================== */
export function crearArmario({ ancho = .8, alto = 2, fondo = .5, tipo = 'electrico', entorno = null, calidad = 'alta' } = {}) {
  const k = taller('armario-' + tipo, { entorno, calidad }), sg = k.seg, W = ancho / 2, D = fondo / 2, H = alto;
  k.pieza([ancho, alto, fondo], o => {
  const rnd = azar(tipo.length * 31);
  o.sombra(ancho + .28, fondo + .26, 0, .03, .8);
  o.s(caja(ancho - .05, .09, fondo - .06, .005), PIN.goma, [0, .045, -.01]);
  for (const s of [-1, 1]) { o.s(caja(.030, H - .09, fondo, .010), PIN.casco, [s * (W - .015), H / 2 + .045, 0]); for (let j = 0; j < 6; j++) o.s(caja(.008, .012, fondo * .5, .003), PIN.negro, [s * (W - .001), H - .30 + j * .028, 0]); }
  o.s(caja(ancho, .050, fondo, .012), PIN.casco, [0, H - .025, 0]); o.s(caja(ancho - .05, .030, fondo - .02, .004), PIN.cascoOsc, [0, .105, 0]); o.s(caja(ancho - .05, H - .16, .020, .003), PIN.oscuro, [0, H / 2 + .02, -D + .010]);
  const zf = D - .012, tirador = (x, y, l, v = true) => { o.s(cilindro(.0085, l, 12), PIN.cromo, v ? [x, y - l / 2, zf + .040] : [x - l / 2, y, zf + .040], v ? null : EJE_X); for (const s of [-1, 1]) o.s(cilindro(.006, .034, 9), PIN.acero, v ? [x, y + s * l * .4, zf + .006] : [x + s * l * .4, y, zf + .006], EJE_Z); };
  if (tipo === 'electrico') {
    o.s(caja(ancho - .07, H - .20, fondo - .05, .004), PIN.oscuro, [0, H / 2 + .03, -.02]);
    // puerta con mirilla de disyuntores
    const yw = H * .70, ww = ancho * .62, hw = H * .23;
    o.s(extruir(rect(ancho - .070, H - .19, .016, 0, H / 2 + .035), .022, { b: .006, huecos: [rect(ww, hw, .02, 0, yw)] }), PIN.cascoOsc, [0, 0, zf - .012]);
    for (let f = 0; f < 3; f++) { const y = yw + (1 - f) * hw * .31; o.s(caja(ww - .03, .014, .010, .002), PIN.aceroOsc, [0, y, zf - .034]); for (let j = 0; j < 9; j++) { const x = (j - 4) * ww * .100, on = rnd() > .18; o.s(caja(.036, .085, .022, .003), PIN.negro, [x, y, zf - .028]); o.s(caja(.014, .024, .020, .003), on ? PIN.ceramica : PIN.ambar, [x, y + (on ? .012 : -.012), zf - .012]); o.s(caja(.010, .006, .004, .001), lampara(on ? PALETA.turquesa : PALETA.ambar, 12, .4 + rnd() * .6), [x, y + .034, zf - .0165]); } }
    o.vidrio(plano(ww, hw), [0, yw, zf + .004]); o.c('reflejo', [0, yw, zf + .0055], null, { w: ww, h: hw, suma: true, brillo: .06, tinte: 0xb9b0ff, espec: 0 });
    o.s(extruir(rect(ww + .04, hw + .04, .03, 0, yw), .008, { b: .003, huecos: [rect(ww, hw, .02, 0, yw)] }), PIN.acero, [0, 0, zf + .008]);
    for (let j = 0; j < 9; j++) o.s(caja(ancho * .52, .013, .012, .004), PIN.negro, [0, .24 + j * .030, zf + .008], [.45, 0, 0]);
    o.c('cuadro', [0, H * .875, zf + .0112], null, { h: .040, tinte: PALETA.texto }); o.c('tension', [-.04, H * .475, zf + .0112], null, { w: ancho * .50 }); tirador(W - .085, H * .47, .20);
    for (const s of [-1, 0, 1]) { o.s(torno([[.032, 0], [.032, .024], [.022, .034], [0, .034]], 16, { b: .003 }), PIN.acero, [s * .18, H - .002, -.05]); o.s(cilindro(.020, 3 - H - .02, 14), PIN.cascoOsc, [s * .18, H + .02, -.05]); }
  } else {
    // nicho iluminado
    const y0 = tipo === 'herramientas' ? .90 : .14, y1 = H - .22, zi = -D + .022;
    o.s(caja(ancho - .06, .15, fondo - .03, .006), PIN.cascoOsc, [0, H - .125, 0]); o.s(caja(ancho - .12, .010, .030, .003), lampara(0xffe2c0, 4), [0, y1 - .006, D - .07]);
    o.c(tipo === 'herramientas' ? 'taller' : 'repuestos', [0, H - .125, D - .0135], null, { h: .046, tinte: PALETA.texto, brillo: .12 });
    o.mancha('rampa', [0, (y0 + y1) / 2, zi + .004], null, ancho - .07, y1 - y0, 0xffd9b0, .42, 4);
    if (tipo === 'herramientas') {
      // panel perforado con herramientas
      o.s(caja(ancho - .07, y1 - y0, .010, .002), PIN.cascoOsc, [0, (y0 + y1) / 2, zi - .002]);
      for (let a = 0; a < 13; a++) for (let b = 0; b < 15; b++) o.s(disco(.005, 6), PIN.negro, [(a - 6) * .052, y0 + .07 + b * .054, zi + .0036], EJE_Z);
      const llave = (x, y, l, giro) => o.con([x, y, zi + .016], [0, 0, giro], () => { const g = l * .11; o.s(extruir(redondear([[-g * .42, -l / 2], [g * .42, -l / 2], [g * .42, l / 2 - g * 1.6], [g, l / 2 - g * .8], [g * .85, l / 2 + g * .5], [g * .38, l / 2 + g * .5], [g * .38, l / 2 - g * .35], [-g * .38, l / 2 - g * .35], [-g * .38, l / 2 + g * .5], [-g * .85, l / 2 + g * .5], [-g, l / 2 - g * .8], [-g * .42, l / 2 - g * 1.6]], g * .25, 3), .009, { b: .002 }), PIN.cromo); });
      [[-.29, 1.52, .20], [-.235, 1.50, .23], [-.18, 1.48, .26], [-.12, 1.46, .30]].forEach(([x, y, l]) => llave(x, y, l, 0));
      [[.03, 0xd29648], [.08, 0x6a49bd], [.13, 0x4fae92], [.18, 0xd0507e]].forEach(([x, c], j) => { o.s(torno([[0, 0], [.013, 0], [.015, .02], [.012, .08], [.007, .09]], 12, { b: .003 }), { c, r: .45, m: .05 }, [x, 1.545, zi + .022]); o.s(cilindro(.0035, .13 - j * .012, 8), PIN.cromo, [x, 1.545, zi + .022], [PI, 0, 0]); });
      o.con([.27, 1.47, zi + .024], [0, 0, 0], () => { o.s(cilindro(.012, .27, 12), { c: 0x6f4a8a, r: .6, m: 0 }, [0, -.16, 0]); o.s(caja(.115, .040, .036, .006), PIN.aceroOsc, [0, .115, 0]); });
      // casco y caja de herramientas en la repisa
      o.s(caja(ancho - .06, .030, fondo - .03, .005), PIN.casco, [0, y0 - .015, 0]);
      o.con([-.17, y0, .03], null, () => { o.s(caja(.32, .13, .20, .014), { c: 0x7a4fd0, r: .45, m: .3 }, [0, .065, 0]); o.s(caja(.33, .035, .21, .010), { c: 0x54379a, r: .45, m: .3 }, [0, .145, 0]); o.s(barrer(camino([V3(-.07, .16, 0), V3(-.07, .20, 0), V3(.07, .20, 0), V3(.07, .16, 0)], .02, 4), .007, 8), PIN.acero); for (const s of [-1, 1]) o.s(caja(.028, .034, .010, .003), PIN.acero, [s * .10, .128, .104]); });
      o.con([.20, y0, .02], null, () => { o.s(torno([[.052, 0], [.052, .10], [.044, .108], [0, .110]], sg(24), { b: .004 }), { c: 0xb8a8e0, r: .4, m: .2 }); o.s(torno([[.0525, .035], [.0525, .070]], sg(24)), PIN.ambar); o.s(cilindro(.016, .03, 12), PIN.negro, [0, .108, 0]); });
      // cajones
      for (let j = 0; j < 4; j++) { const h = (y0 - .16) / 4, y = .13 + h * (j + .5); o.s(caja(ancho - .070, h - .012, fondo - .04, .008), j % 2 ? PIN.casco : PIN.cascoClaro, [0, y, .004]); tirador(0, y + h * .14, ancho * .42, false); o.c(['tornillos', 'juntas', 'fusibles', 'sensores'][j], [-W + .13, y + h * .24, zf + .0025], null, { h: .020, tinte: PALETA.texto }); }
    } else {
      const cajas = [['juntas', 0x6a49bd], ['filtros', 0x3f7f9c], ['fusibles', 0x8a5aa8], ['sensores', 0x4b3f80], ['bobinas', 0x7a63c4], ['tornillos', 0x3a5f8a]], dy = (y1 - y0) / 4;
      for (let f = 0; f < 4; f++) {
        const y = y0 + f * dy; o.s(caja(ancho - .062, .020, fondo - .035, .004), PIN.casco, [0, y - .010, 0]); o.s(caja(ancho - .062, .026, .008, .002), PIN.acero, [0, y - .006, D - .018]);
        if (f) o.mancha('rampa', [0, y - dy * .30, zi + .0045], null, ancho - .07, dy * .6, 0xffd9b0, .10, 4);
        for (let c = 0; c < 3; c++) {
          const x = (c - 1) * (ancho - .08) / 3, q = f * 3 + c;
          if (q === 5) { o.s(toro(.082, .032, sg(26), 10), { c: 0x5a3da6, r: .6, m: 0 }, [x, y + .035, .03]); o.s(toro(.078, .028, sg(26), 10), { c: 0x15101f, r: .7, m: 0 }, [x, y + .092, .03]); continue; }
          if (q === 1 || q === 10) { for (const d of [-.05, .05]) { o.s(torno([[0, 0], [.040, 0], [.042, .01], [.042, .17], [.030, .20], [.016, .205], [.016, .23], [0, .23]], sg(20), { b: .003 }), d > 0 ? PIN.cascoClaro : { c: 0xb8a8e0, r: .4, m: .3 }, [x + d, y, .02 + d * .4]); o.s(torno([[.0425, .06], [.0425, .10]], sg(20)), d > 0 ? PIN.ambar : { c: PALETA.cian, r: .5, m: 0 }, [x + d, y, .02 + d * .4]); } continue; }
          const [n, c2] = cajas[(q * 5 + f) % 6], h = dy * (.48 + rnd() * .16), w = (ancho - .08) / 3 - .026, g = (rnd() - .5) * .08;
          o.con([x, y, .03], [0, g, 0], () => { o.s(extruir([[-w / 2, 0], [w / 2, 0], [w / 2 + .006, h], [w / 2 - .012, h], [w / 2 - .016, h * .25], [-w / 2 + .016, h * .25], [-w / 2 + .012, h], [-w / 2 - .006, h]], .28, { b: .003 }), { c: c2, r: .5, m: .05 }, [0, 0, -.14]); o.s(caja(w - .004, h * .92, .010, .003), { c: c2, r: .5, m: .05 }, [0, h * .46, .135]); o.s(caja(w * .78, .034, .004, .001), PIN.ceramica, [0, h * .58, .1405]); o.c(n, [0, h * .58, .1432], null, { h: .021, tinte: 0x2a1f4d }); for (let j = 0; j < 4; j++) o.s(caja(w * .20, .05, .05, .004), { ...PIN.aceroOsc, c: 0x776ca3 + j * 0x0a0a06 }, [(j - 1.5) * w * .21, h * .74, -.02 + (j % 2) * .07], [j, j * 2, 0]); });
        }
      }
    }
    o.s(caja(.024, H - .30, .030, .006), PIN.cascoClaro, [-W + .022, H / 2 + .01, D - .012]); o.s(caja(.024, H - .30, .030, .006), PIN.cascoClaro, [W - .022, H / 2 + .01, D - .012]);
  }
  });
  let ac = 1;
  return k.fin({ colision: [-W, -D, W, D], update(dt, t, { actividad = 1 } = {}) { k.reloj(t); ac = suavizar(ac, clamp01(actividad), dt, .5); k.U.smqActividad.value = ac; k.nivel(4, .25 + .65 * ac); } });
}

/* =====================================================================================
   Rejilla del suelo: pletinas y, por los huecos, un falso foso con tubos y luz (paralaje por píxel)
   ===================================================================================== */
function compilarRejilla(sh) {
  Object.assign(sh.uniforms, this.userData.U);
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR, vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR = position; vO = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz;');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float smqTR, smqAR; uniform vec2 smqTam; uniform sampler2D smqRuido; varying vec3 vR, vO;')
    .replace('#include <color_fragment>', /* glsl */`
vec2 q = vR.xz, paso = vec2(.036, .115), fw = max(fwidth(q), 1e-5), c = q / paso; vec2 d = abs(fract(c + .5) - .5) * paso, medio = vec2(.0045, .0035);
vec2 bar = mix(1. - smoothstep(medio - fw * .7, medio + fw * .7, d), 2. * medio / paso, smoothstep(vec2(.35), vec2(.9), fw / paso)); float barra = max(bar.x, bar.y);
vec3 V = normalize(vR - vO); float baja = max(-V.y, .06); vec2 u = fract(c), f = medio / paso;
vec2 hasta = mix(u - f, 1. - f - u, step(0., V.xz)) * paso / max(abs(V.xz), 1e-4) * baja;   // profundidad a la que el rayo topa con una pletina
float choca = min(hasta.x, hasta.y); vec2 p2 = q + V.xz / baja * .24; vec3 bajo;
if (choca < .042) bajo = vec3(.030, .022, .060) * (1. - choca / .06);
else {
  vec3 l = vec3(.010, .007, .022); float ds = abs(p2.x) - smqTam.x * .36; l += vec3(.26, .13, 1.) * (1.5 * exp(-abs(ds) * 24.) + .34 * exp(-abs(ds) * 4.5)) * (.35 + .65 * smqAR);
  for (int i = 0; i < 3; i++) { float x0 = (float(i) - 1.) * smqTam.x * .19 + .03, r = i == 1 ? .060 : .036, e = (p2.x - x0) / r; if (abs(e) < 1.) { float nn = sqrt(1. - e * e); vec3 b = i == 1 ? vec3(.10, .20, .30) : vec3(.075, .05, .16); l = b * (.10 + .75 * nn * nn) + vec3(.30, .55, .9) * pow(nn, 14.) * .10; float br = abs(fract(p2.y * .9 + float(i) * .3) - .5); if (br > .475) l *= 1.9; if (i == 1) l += vec3(.05, .24, .38) * smoothstep(.75, 1., sin(p2.y * 5. - smqTR * 2.2)) * nn * smqAR; } }
  bajo = l;
}
vec3 g1 = texture2D(smqRuido, q * 1.3).rgb;
diffuseColor.rgb = mix(vec3(0.), vec3(.25, .22, .38) * (.70 + .6 * g1.g), barra); vec3 emiR = bajo * (1. - barra) * .9 + vec3(.020, .015, .045) * barra;`)
    .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(1., .34 + .25 * g1.r, barra);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = .9 * barra;')
    .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = emiR;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor *= barra; material.specularF90 *= barra;');
}
export function crearRejilla({ ancho = 1.2, largo = 2.4, entorno = null, calidad = 'alta' } = {}) {
  const k = taller('rejilla', { entorno, calidad }), o = new Obra(), W = ancho / 2, L = largo / 2, n = Math.max(1, Math.round(largo / 1.35));
  const mat = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 1, envMap: entorno, envMapIntensity: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  mat.userData.U = { smqTR: { value: 0 }, smqAR: { value: 1 }, smqTam: { value: new THREE.Vector2(ancho, largo) }, smqRuido: k.U.smqRuido }; mat.onBeforeCompile = compilarRejilla;
  mat.customProgramCacheKey = () => 'maquina-rejilla'; mat.userData.ilumTipo = 'propio';
  const placa = new THREE.Mesh(new THREE.PlaneGeometry(ancho - .06, largo - .06).rotateX(-PI / 2), mat); placa.position.y = .004; k.group.add(placa);
  // marco casi a ras: no tropieza ni necesita colisión
  for (const s of [-1, 1]) { o.s(caja(.05, .014, largo, .004), PIN.casco, [s * (W - .025), .003, 0]); o.s(caja(ancho, .014, .05, .004), PIN.casco, [0, .003, s * (L - .025)]); }
  for (let j = 1; j < n; j++) o.s(caja(ancho - .08, .014, .034, .004), PIN.casco, [0, .003, -L + largo * j / n]);
  for (let j = 0; j <= n; j++) for (const s of [-1, 1]) o.s(torno([[.013, 0], [.012, .003], [0, .003]], 12, { b: .001 }), PIN.acero, [s * (W - .025), .010, Math.max(-L + .03, Math.min(L - .03, -L + largo * j / n))]);
  k.montar(o); let ac = 1;
  return k.fin({ colision: null, update(dt, t, { actividad = 1 } = {}) { ac = suavizar(ac, clamp01(actividad), dt, .5); mat.userData.U.smqTR.value = t % 3600; mat.userData.U.smqAR.value = ac; } });
}

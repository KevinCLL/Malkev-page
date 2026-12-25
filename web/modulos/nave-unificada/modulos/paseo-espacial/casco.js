// casco.js · Exterior de «La Malkevnia» generado a partir de layout.json (proa +X, arriba +Y, estribor +Z, metros).
//   buildHull(layout, { calidad, ventanas, pintura }) → { object, bounds, dims, sdf, normal, rails, anchors, setHatch, update, dispose }
//   buildHatchDoor(hatch, opts)              → { object, setOpen(t), dispose() }
// Todo sale del plano: flancos a ras de los muros interiores, ventanas y claraboya con la sala de verdad detrás, compuerta de la esclusa…
import * as THREE from 'three';
import { AHORA_NO, deUnaVez } from './ritmo.js';
import { prepararPintura } from './pintura.js';
import { ponLibelula } from './libelula.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
function rng(seed) { let s = (seed * 48271) % 2147483647 || 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

// ---------- acabados: color, rugosidad, metal y estilo de chapa (0 liso, 1 placas claras, 2 losetas, 3 canales de tobera, 4 aislante, 5 radiador, 6 tela del traje) ----------
export const MAT = {
  perla: { c: lin('#dcd8e4'), r: 0.44, m: 0.06, e: 1 },
  perlaLisa: { c: lin('#dcd8e4'), r: 0.42, m: 0.06, e: 0 },
  lavanda: { c: lin('#a79fc4'), r: 0.46, m: 0.12, e: 1 },
  grafito: { c: lin('#312f3b'), r: 0.52, m: 0.3, e: 2 },
  grafitoLiso: { c: lin('#2a2833'), r: 0.5, m: 0.35, e: 0 },
  negro: { c: lin('#121019'), r: 0.62, m: 0.2, e: 0 },
  violeta: { c: lin('#5a37a6'), r: 0.4, m: 0.15, e: 0 },
  metal: { c: lin('#8f8b9c'), r: 0.34, m: 0.9, e: 0 },
  acero: { c: lin('#5b5866'), r: 0.4, m: 0.92, e: 3 },
  tobera: { c: lin('#4a4550'), r: 0.36, m: 0.95, e: 3 },
  oro: { c: lin('#d9a354'), r: 0.3, m: 1, e: 4 },
  plata: { c: lin('#b9b7c6'), r: 0.3, m: 1, e: 4 },
  radiador: { c: lin('#23212c'), r: 0.42, m: 0.45, e: 5 },
  asidero: { c: lin('#e9a94e'), r: 0.42, m: 0.25, e: 0 },
  naranja: { c: lin('#c86a2c'), r: 0.5, m: 0.1, e: 0 },
  tela: { c: lin('#d9d5e0'), r: 0.78, m: 0, e: 6 },
  telaGris: { c: lin('#6d6980'), r: 0.8, m: 0, e: 6 },
};

const ACABADOS = MAT;

// ======================================================================================
// Geometría: un solo «taller» que acumula piezas con su acabado por vértice (una malla, una llamada de dibujo)
// ======================================================================================
export class Taller {
  constructor() { this.p = []; this.n = []; this.s = []; this.c = []; this.d = []; this.i = []; this.nv = 0; this.m = MAT.perla; this.sem = 0; this.k = 1; this.M = null; this.N3 = new THREE.Matrix3(); this._a = V(); this._b = V(); }
  usa(m, sem = this.sem, k = 1) { this.m = m; this.sem = sem; this.k = k; return this; }
  con(M, fn) { const a = this.M; this.M = a ? a.clone().multiply(M) : M; this.N3.getNormalMatrix(this.M); fn(); this.M = a; if (a) this.N3.getNormalMatrix(a); }
  v(x, y, z, nx, ny, nz, u = 0, w = 0, est = this.m.e) {
    if (this.M) { const a = this._a.set(x, y, z).applyMatrix4(this.M), b = this._b.set(nx, ny, nz).applyMatrix3(this.N3).normalize(); x = a.x; y = a.y; z = a.z; nx = b.x; ny = b.y; nz = b.z; }
    const m = this.m, k = this.k;
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.s.push(u, w); this.c.push(m.c[0] * k, m.c[1] * k, m.c[2] * k, m.r); this.d.push(1, est, this.sem, m.m);
    return this.nv++;
  }
  t(a, b, c) { this.i.push(a, b, c); }
  q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }

  // rejilla plana o + U·u + V·w con cortes us, ws; huecos [{u0,u1,w0,w1}]. La normal es U×V.
  rejilla(o, U, W, us, ws, { huecos = [], su = 0, sw = 0 } = {}) {
    const n = U.clone().cross(W).normalize(), base = this.nv, nu = us.length;
    for (const w of ws) for (const u of us) this.v(o.x + U.x * u + W.x * w, o.y + U.y * u + W.y * w, o.z + U.z * u + W.z * w, n.x, n.y, n.z, u + su, w + sw);
    for (let j = 0; j < ws.length - 1; j++) for (let i = 0; i < nu - 1; i++) {
      const cu = (us[i] + us[i + 1]) / 2, cw = (ws[j] + ws[j + 1]) / 2;
      if (huecos.some(h => cu > h.u0 && cu < h.u1 && cw > h.w0 && cw < h.w1)) continue;
      const a = base + j * nu + i; this.q(a, a + 1, a + nu + 1, a + nu);
    }
  }
  // cuadrilátero suelto (a→b→c→d antihorario visto desde fuera)
  cuad(a, b, c, d, { su = 0, sw = 0, est, nu = 1, nw = 1 } = {}) {
    const U = V().subVectors(b, a), W = V().subVectors(d, a), n = U.clone().cross(W).normalize(), lu = U.length(), lw = W.length(), base = this.nv;
    const P = V(), Q = V();
    for (let j = 0; j <= nw; j++) for (let i = 0; i <= nu; i++) {
      const s = i / nu, t = j / nw; P.lerpVectors(a, b, s); Q.lerpVectors(d, c, s); P.lerp(Q, t);
      this.v(P.x, P.y, P.z, n.x, n.y, n.z, su + s * lu, sw + t * lw, est);
    }
    for (let j = 0; j < nw; j++) for (let i = 0; i < nu; i++) { const k = base + j * (nu + 1) + i; this.q(k, k + 1, k + nu + 2, k + nu + 1); }
  }
  // caja achaflanada: 24 vértices; el chaflán comparte normales de cara y se ve como canto redondeado
  caja(cx, cy, cz, hx, hy, hz, b = 0.02, ejes = null) {
    b = Math.min(b, hx * 0.6, hy * 0.6, hz * 0.6);
    const X = ejes ? ejes[0] : EX, Y = ejes ? ejes[1] : EY, Z = ejes ? ejes[2] : EZ, base = this.nv, S = [-1, 1];
    const pt = (x, y, z, n, u, w) => this.v(cx + X.x * x + Y.x * y + Z.x * z, cy + X.y * x + Y.y * y + Z.y * z, cz + X.z * x + Y.z * y + Z.z * z, n.x, n.y, n.z, u, w);
    const ix = {}; const nn = V();
    for (const s of S) for (const j of S) for (const k of S) {
      ix['x' + s + j + k] = pt(s * hx, j * (hy - b), k * (hz - b), nn.copy(X).multiplyScalar(s), cz + k * (hz - b), cy + j * (hy - b));
      ix['y' + j + s + k] = pt(j * (hx - b), s * hy, k * (hz - b), nn.copy(Y).multiplyScalar(s), cx + j * (hx - b), cz + k * (hz - b));
      ix['z' + j + k + s] = pt(j * (hx - b), k * (hy - b), s * hz, nn.copy(Z).multiplyScalar(s), cx + j * (hx - b), cy + k * (hy - b));
    }
    const g = (e, x, y, z) => ix[e + x + y + z];
    const quad = (a, b2, c, d, inv) => (inv ? this.q(a, d, c, b2) : this.q(a, b2, c, d));
    for (const s of S) {
      quad(g('x', s, -1, -1), g('x', s, 1, -1), g('x', s, 1, 1), g('x', s, -1, 1), s < 0);
      quad(g('y', -1, s, -1), g('y', -1, s, 1), g('y', 1, s, 1), g('y', 1, s, -1), s < 0);
      quad(g('z', -1, -1, s), g('z', 1, -1, s), g('z', 1, 1, s), g('z', -1, 1, s), s < 0);
    }
    for (const s of S) for (const t of S) {
      quad(g('x', s, t, -1), g('y', s, t, -1), g('y', s, t, 1), g('x', s, t, 1), s * t < 0);
      quad(g('x', s, -1, t), g('x', s, 1, t), g('z', s, 1, t), g('z', s, -1, t), s * t < 0);
      quad(g('y', -1, s, t), g('z', -1, s, t), g('z', 1, s, t), g('y', 1, s, t), s * t < 0);
    }
    for (const x of S) for (const y of S) for (const z of S) { const a = g('x', x, y, z), b2 = g('y', x, y, z), c = g('z', x, y, z); x * y * z > 0 ? this.t(a, b2, c) : this.t(a, c, b2); }
    return base;
  }
  // tubo o cono entre dos puntos
  cil(a, b, r0, r1 = r0, lados = 10, tapas = true) {
    const d = V().subVectors(b, a), len = d.length(); if (len < 1e-6) return; d.divideScalar(len);
    const u = Math.abs(d.y) < 0.9 ? V(0, 1, 0).cross(d).normalize() : V(1, 0, 0).cross(d).normalize(), w = d.clone().cross(u), base = this.nv, sl = (r0 - r1) / len;
    for (let k = 0; k <= lados; k++) {
      const an = k / lados * TAU, c = Math.cos(an), s = Math.sin(an), nx = u.x * c + w.x * s, ny = u.y * c + w.y * s, nz = u.z * c + w.z * s, q = 1 / Math.hypot(1, sl);
      this.v(a.x + nx * r0, a.y + ny * r0, a.z + nz * r0, (nx + d.x * sl) * q, (ny + d.y * sl) * q, (nz + d.z * sl) * q, 0, an * r0);
      this.v(b.x + nx * r1, b.y + ny * r1, b.z + nz * r1, (nx + d.x * sl) * q, (ny + d.y * sl) * q, (nz + d.z * sl) * q, len, an * r0);
    }
    for (let k = 0; k < lados; k++) { const i = base + k * 2; this.q(i, i + 2, i + 3, i + 1); }
    if (tapas) for (const [p, r, s] of [[a, r0, -1], [b, r1, 1]]) {
      if (r < 1e-4) continue; const c0 = this.v(p.x, p.y, p.z, d.x * s, d.y * s, d.z * s, 0, 0, 0);
      for (let k = 0; k <= lados; k++) { const an = k / lados * TAU, c = Math.cos(an) * r, q = Math.sin(an) * r; this.v(p.x + u.x * c + w.x * q, p.y + u.y * c + w.y * q, p.z + u.z * c + w.z * q, d.x * s, d.y * s, d.z * s, 0, 0, 0); }
      for (let k = 1; k <= lados; k++) s > 0 ? this.t(c0, c0 + k, c0 + k + 1) : this.t(c0, c0 + k + 1, c0 + k);
    }
  }
  tubo(pts, r, lados = 8) { for (let k = 0; k < pts.length - 1; k++) { this.cil(pts[k], pts[k + 1], r, r, lados, k === 0 || k === pts.length - 2); if (k) this.bola(pts[k], r * 1.0, lados, 4); } }
  bola(c, r, a = 12, b = 8, est) {
    const base = this.nv;
    for (let j = 0; j <= b; j++) for (let k = 0; k <= a; k++) { const f = j / b * Math.PI, h = k / a * TAU, y = Math.cos(f), s = Math.sin(f), x = Math.cos(h) * s, z = Math.sin(h) * s; this.v(c.x + x * r, c.y + y * r, c.z + z * r, x, y, z, h * r, f * r, est); }
    for (let j = 0; j < b; j++) for (let k = 0; k < a; k++) { const i = base + j * (a + 1) + k; this.q(i, i + 1, i + a + 2, i + a + 1); }
  }
  // torno alrededor del eje X (pasa por y=yc, z=zc). perfil [[x, r], …]: la superficie mira a la izquierda del avance (hacia +x por fuera)
  torno(perfil, yc, zc, seg = 48, { rRef, uEsc = 1, suave = 0.82, est } = {}) {
    const n = perfil.length, N = [];
    for (let i = 0; i < n - 1; i++) { const dx = perfil[i + 1][0] - perfil[i][0], dr = perfil[i + 1][1] - perfil[i][1], l = Math.hypot(dx, dr) || 1; N.push([-dr / l, dx / l]); }
    const fila = (x, r, nx, nr, u) => { const b = this.nv, R = rRef || r; for (let k = 0; k <= seg; k++) { const a = k / seg * TAU, c = Math.cos(a), s = Math.sin(a); this.v(x, yc + r * c, zc + r * s, nx, nr * c, nr * s, u, a * R, est); } return b; };
    let u = perfil[0][0];
    for (let i = 0; i < n - 1; i++) {
      const [x0, r0] = perfil[i], [x1, r1] = perfil[i + 1], m = N[i], l = Math.hypot(x1 - x0, r1 - r0); if (l < 1e-6) continue;
      const mez = (a, b) => { if (!b || a[0] * b[0] + a[1] * b[1] < suave) return a; const x = a[0] + b[0], y = a[1] + b[1], q = Math.hypot(x, y); return [x / q, y / q]; };
      const na = mez(m, N[i - 1]), nb = mez(m, N[i + 1]), a = fila(x0, r0, na[0], na[1], u), b = fila(x1, r1, nb[0], nb[1], u + l * uEsc);
      for (let k = 0; k < seg; k++) this.q(a + k, a + k + 1, b + k + 1, b + k);
      u += l * uEsc;
    }
  }
  // añade una malla ya hecha con los mismos atributos (guante.js)
  suma({ p, n, s, c, d, i }) {
    if (this.M) { const v = new THREE.Vector3(), mueve = (a, f) => { const o = new Float32Array(a.length); for (let k = 0; k < a.length; k += 3) { f(v.set(a[k], a[k + 1], a[k + 2])); o[k] = v.x; o[k + 1] = v.y; o[k + 2] = v.z; } return o; }; p = mueve(p, q => q.applyMatrix4(this.M)); n = mueve(n, q => q.applyMatrix3(this.N3).normalize()); }
    const b = this.nv, mete = (a, l) => { for (let k = 0; k < l.length; k++) a.push(l[k]); }; mete(this.p, p); mete(this.n, n); mete(this.s, s); mete(this.c, c); mete(this.d, d); for (let k = 0; k < i.length; k++) this.i.push(i[k] + b); this.nv += p.length / 3; }
  geometria() { return deUnaVez(this.partes()); }
  *partes() {   // la geometría, atributo a atributo: con cientos de miles de vértices, cada uno lleva su rato
    const g = new THREE.BufferGeometry();
    for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['aSuv', this.s, 2], ['aCol', this.c, 4], ['aDat', this.d, 4]]) { g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); yield; }
    g.setIndex(this.nv > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1));
    return g;
  }
}
const EX = V(1, 0, 0), EY = V(0, 1, 0), EZ = V(0, 0, 1);
function cortes(a, b, paso, extra = []) {
  const n = Math.max(1, Math.round((b - a) / paso)), l = []; for (let i = 0; i <= n; i++) l.push(a + (b - a) * i / n);
  for (const e of extra) if (e > a + 1e-4 && e < b - 1e-4) l.push(e);
  l.sort((x, y) => x - y); return l.filter((x, i) => !i || x - l[i - 1] > 1e-3);
}

// ======================================================================================
// Cuerpos por secciones: octógono simétrico que cambia a lo largo de x. Sirve para la malla y para la distancia analítica.
// clave = [x, yT, a, w, yS, yI, b, yB]: techo yT con semiancho a · hombro hasta (w, yS) · flanco hasta yI · vientre yB con semiancho b
// ======================================================================================
class Cuerpo {
  constructor(claves, zc) {
    this.k = claves; this.zc = zc; this.n = claves.length; this.x0 = claves[0][0]; this.x1 = claves[this.n - 1][0]; this.f = [];
    let w = 0, y0 = 1e9, y1 = -1e9;
    for (const c of claves) { w = Math.max(w, c[3], c[2], c[6]); y0 = Math.min(y0, c[7]); y1 = Math.max(y1, c[1]); }
    this.caja = [this.x0, y0, zc - w, this.x1, y1, zc + w];
    for (let i = 0; i < this.n - 1; i++) { const a = claves[i], b = claves[i + 1], dx = b[0] - a[0], q = s => 1 / Math.hypot(1, s / dx); this.f.push([q(b[1] - a[1]), q(b[3] - a[3]), q(b[7] - a[7]), Math.min(q(b[1] - a[1]), q(b[3] - a[3]), q(b[4] - a[4])), Math.min(q(b[7] - a[7]), q(b[3] - a[3]), q(b[5] - a[5]))]); }
    this.S = new Float64Array(8);
  }
  tramo(x) { let i = 0; while (i < this.n - 2 && x > this.k[i + 1][0]) i++; return i; }
  sec(x, out = this.S) { const i = this.tramo(x), a = this.k[i], b = this.k[i + 1], t = clamp((x - a[0]) / (b[0] - a[0]), 0, 1); for (let j = 1; j < 8; j++) out[j] = a[j] + (b[j] - a[j]) * t; out[0] = i; return out; }
  sdf(px, py, pz) {
    const s = Math.abs(pz - this.zc), S = this.sec(px), f = this.f[S[0]], yT = S[1], a = S[2], w = S[3], yS = S[4], yI = S[5], b = S[6], yB = S[7];
    let d = Math.max((py - yT) * f[0], (yB - py) * f[2], (s - w) * f[1]);
    let u = yT - yS, v = w - a; d = Math.max(d, ((s - a) * u + (py - yT) * v) / Math.hypot(u, v) * f[3]);
    u = yI - yB; v = w - b; d = Math.max(d, ((s - w) * u - (py - yI) * v) / Math.hypot(u, v) * f[4]);
    return Math.max(d, this.x0 - px, px - this.x1);
  }
  puntos(S) { return [[S[2], S[1]], [S[3], S[4]], [S[3], S[5]], [S[6], S[7]], [-S[6], S[7]], [-S[3], S[5]], [-S[3], S[4]], [-S[2], S[1]]]; }
  // facetas: 0 techo · 1 hombro estribor · 2 flanco estribor · 3 bajo estribor · 4 vientre · 5 bajo babor · 6 flanco babor · 7 hombro babor
  malla(T, { paso = 1, canto = 0.16, omite = () => false, tapas = [true, true], sem = 0, mats = {} } = {}) {
    const zc = this.zc, xs = [], base = T.m;
    for (let i = 0; i < this.n - 1; i++) { const l = cortes(this.k[i][0], this.k[i + 1][0], paso * 1.5); l.forEach((x, j) => { if (j < l.length - 1 || i === this.n - 2) xs.push([x, i, j === 0]); }); }
    // puntos de cada faceta por estación
    const nSub = [], S0 = this.k.map(k => this.puntos(k));
    for (let f = 0; f < 8; f++) { let m = 0; for (const P of S0) { const a = P[(f + 7) % 8], b = P[f]; m = Math.max(m, Math.hypot(b[0] - a[0], b[1] - a[1])); } nSub.push(Math.max(1, Math.round(m / paso))); }
    const est = xs.map(([x]) => { const P = this.puntos(this.sec(x, new Float64Array(8))); return P.map((b, f) => { const a = P[(f + 7) % 8], l = Math.hypot(b[0] - a[0], b[1] - a[1]), c = Math.min(canto, l * 0.4) / Math.max(l, 1e-6); const pt = t => { const q = c + (1 - 2 * c) * t; return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; }; return { a, b, l, pt }; }); });
    const filas = []; const A = V(), B = V(), N = V();
    const normalTramo = (i, f) => { // normal de la faceta f en el tramo de claves i
      const P = S0[i], Q = S0[i + 1], a = P[(f + 7) % 8], b = P[f], c = Q[(f + 7) % 8], d = Q[f];
      A.set(0, (b[1] - a[1]) + (d[1] - c[1]), (b[0] - a[0]) + (d[0] - c[0])); B.set((this.k[i + 1][0] - this.k[i][0]) * 2, (c[1] - a[1]) + (d[1] - b[1]), (c[0] - a[0]) + (d[0] - b[0]));
      return N.crossVectors(A, B).normalize().clone();
    };
    const NT = []; for (let i = 0; i < this.n - 1; i++) { NT.push([]); for (let f = 0; f < 8; f++) NT[i].push(normalTramo(i, f)); }
    const fila = (e, f, n, estilo) => { // vértices de la faceta f en la estación e
      const F = est[e][f], x = xs[e][0], ini = T.nv, m = nSub[f];
      for (let j = 0; j <= m; j++) { const p = F.pt(j / m), w = f === 0 || f === 4 ? p[0] : f === 2 || f === 6 ? p[1] : j / m * F.l; T.v(x, p[1], zc + p[0], n.x, n.y, n.z, x, w, estilo); }
      return ini;
    };
    for (let f = 0; f < 8; f++) {
      T.usa(mats[f] || base, sem + f * 1.37);
      let ant = null, antI = -1;
      for (let e = 0; e < xs.length; e++) {
        const [, i, esClave] = xs[e];
        if (e === 0) { ant = fila(e, f, NT[0][f]); antI = 0; continue; }
        const iPrev = esClave ? i - 1 : i; // tramo entre la estación anterior y esta
        let n = NT[iPrev][f], suave = false;
        if (esClave && i < this.n - 1 && NT[i][f].dot(n) > 0.86) { n = n.clone().add(NT[i][f]).normalize(); suave = true; }
        const act = fila(e, f, n);
        if (!omite(f, (xs[e - 1][0] + xs[e][0]) / 2)) for (let j = 0; j < nSub[f]; j++) T.q(ant + j, ant + j + 1, act + j + 1, act + j);
        ant = esClave && !suave ? fila(e, f, NT[i][f]) : act; antI = i;
      }
    }
    // cantos: franja entre el final de cada faceta y el principio de la siguiente, con las normales de ambas (se ve redondeado)
    for (let f = 0; f < 8; f++) {
      const g = (f + 1) % 8; T.usa(mats[f] && mats[g] ? mats[f] : base, sem);
      let ant = null;
      const par = (e, i) => { const a = est[e][f].pt(1), b = est[e][g].pt(0), x = xs[e][0], n1 = NT[i][f], n2 = NT[i][g], q = T.nv; T.v(x, a[1], zc + a[0], n1.x, n1.y, n1.z, x, 0, 0); T.v(x, b[1], zc + b[0], n2.x, n2.y, n2.z, x, 0.1, 0); return q; };
      for (let e = 0; e < xs.length; e++) { const [, i, esClave] = xs[e]; if (e) { const act = par(e, esClave ? i - 1 : Math.min(i, this.n - 2)); T.q(ant, ant + 1, act + 1, act); ant = act; } if (e === 0 || esClave) ant = par(e, Math.min(i, this.n - 2)); }
    }
    // tapas
    T.usa(base, sem + 11);
    for (const [k, s, si] of [[0, -1, tapas[0]], [this.n - 1, 1, tapas[1]]]) {
      if (!si) continue; const P = S0[k], x = this.k[k][0], cy = P.reduce((a, p) => a + p[1], 0) / 8, ini = T.nv, an = 4;
      for (let r = 0; r <= an; r++) for (let j = 0; j <= 8; j++) { const p = P[j % 8], q = r / an; T.v(x, cy + (p[1] - cy) * q, zc + p[0] * q, s, 0, 0, zc + p[0] * q, cy + (p[1] - cy) * q); }
      for (let r = 0; r < an; r++) for (let j = 0; j < 8; j++) { const a = ini + r * 9 + j; s > 0 ? T.q(a, a + 9, a + 10, a + 1) : T.q(a, a + 1, a + 10, a + 9); }
    }
    T.usa(base, 0);
  }
}

// ======================================================================================
// Materiales
// ======================================================================================
// Los ruidos de cada estilo salen de un solo bucle: con una llamada por ruido, Direct3D (Windows) copiaba la función 18 veces y tardaba más de un segundo.
const GLSL_CHAPA = /* glsl */`
  uniform int uCero;   // siempre 0: el compilador no lo sabe y no despliega el bucle
  float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float rui(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1.)), f.x), f.y); }
  float cob(float d, float hw, float w){ return clamp((hw - d) / w + .5, 0., 1.) * min(1., 2.6 * hw / w); }
  vec3 inclina(vec3 n, vec2 g){
    vec3 q0 = dFdx(-vViewPosition), q1 = dFdy(-vViewPosition); vec2 s0 = dFdx(vSuv), s1 = dFdy(vSuv);
    float det = s0.x * s1.y - s0.y * s1.x; if (abs(det) < 1e-12) return n;
    vec3 T = (q0 * s1.y - q1 * s0.y) / det, B = (q1 * s0.x - q0 * s1.x) / det;
    T -= n * dot(n, T); B -= n * dot(n, B); float lt = length(T), lb = length(B); if (lt < 1e-6 || lb < 1e-6) return n;
    return normalize(n - T / lt * g.x - B / lb * g.y);
  }
  void chapa(inout vec3 col, inout float rug, inout float met, inout vec2 gr, inout float ao){
    float est = vEst.x, sem = vEst.y; vec2 p = vSuv, w = max(fwidth(p), vec2(1e-4));
    vec3 rA = vec3(0.), rB = vec3(0.); bool tela = est > 5.5, arruga = tela || (est > 3.5 && est < 4.5);   // con arrugas: el punto y sus dos vecinos, en dos octavas
    vec2 rq = tela ? p * vec2(11., 7.) + sem * 3.7 : p * 2.6 + sem; float re = tela ? .06 : .03, rf = tela ? 2.9 : 2.7;
    #ifdef CHAPA_SIMPLE
      int rn = est < .5 ? 1 : est < 2.5 ? 2 : est < 3.5 ? 1 : arruga ? 6 : 0;
    #else
      int rn = est < .5 ? 1 : est < 2.5 ? 4 : est < 3.5 ? 1 : arruga ? 6 : 0;
    #endif
    for (int i = uCero; i < rn; i++) {
      vec2 x; vec3 k = vec3(equal(ivec3(i > 2 ? i - 3 : i), ivec3(0, 1, 2)));
      if (arruga) x = (rq + k.yz * re) * (i > 2 ? rf : 1.);
      else if (est < .5) x = p * 2.3 + sem;
      else if (est > 2.5) x = vec2(p.x * 1.2, p.y * .12) + sem;
      else x = i == 0 ? p * .31 + sem : i == 1 ? p * vec2(1.1, 2.3) + sem * 3. : i == 2 ? p * 34. : p * 13. + 9.;
      float r = rui(x); if (i < 3) rA += k * r; else rB += k * r;
    }
    if (est < .5) { float m = rA.x; rug = clamp(rug + (m - .5) * .1, .04, 1.); col *= .95 + .1 * m; return; }
    #ifdef CON_MOTIVO
      if (vPin.y >= 0. && est < 1.5) col = texture2D(tMotivo, vPin).rgb * .9;
    #endif
    if (est < 2.5) { // placas: rejilla de 3 × 1,5 m alineada con las losetas del interior, con subdivisiones al azar
      vec2 c = est < 1.5 ? vec2(3., 1.5) : vec2(1.5, .75);
      float fila = floor(p.y / c.y); p.x += floor(h21(vec2(fila, sem)) * 4.) * c.x * .25;
      vec2 id = floor(p / c), f = p - id * c, sz = c; float h = h21(id + sem * 7.31);
      if (h < .36) { float k = step(c.x * .5, f.x); f.x -= k * c.x * .5; sz.x *= .5; id.x += k * .5; }
      else if (h < .56) { float k = step(c.y * .5, f.y); f.y -= k * c.y * .5; sz.y *= .5; id.y += k * .5; }
      else if (h < .64) { vec2 k = step(c * .5, f); f -= k * c * .5; sz *= .5; id += k * .5; }
      vec2 dE = min(f, sz - f), sg = sign(f - sz * .5); float claro = est < 1.5 ? 1. : 0., hw = mix(.007, .0095, claro);
      float lx = cob(dE.x, hw, w.x), ly = cob(dE.y, hw, w.y), l = max(lx, ly);
      float hp = h21(id * 1.7 + sem * 3.1), hq = h21(id * 2.3 + sem + 5.2);
      col *= mix(mix(.72, 1.3, hp), mix(.845, 1.05, hp), claro);
      // algún panel de otro tono: lavanda en la chapa clara, casi negro en las losetas
      if (hq > .955) col *= mix(vec3(.6), vec3(.80, .78, .88), claro);
      rug = clamp(rug + (hq - .5) * .16, .05, 1.);
      #ifndef CHAPA_SIMPLE
        float b = .02; vec2 cerca = clamp(1.3 - w / b, 0., 1.);
        gr -= sg * smoothstep(vec2(hw + b), vec2(hw * .4), dE) * .6 * cerca;
        gr += (vec2(hp, hq) - .5) * .02;
        float ww = max(w.x, w.y);
        if (ww < .02) { // remaches a 5 cm del borde, cada 25 cm
          vec2 a = vec2(mod(f.x, .25) - .125, dE.y - .055), c2 = vec2(mod(f.y, .25) - .125, dE.x - .055);
          vec2 q = dot(a, a) < dot(c2, c2) ? a : c2.yx * vec2(1., 1.); float rr = length(q), rv = cob(rr, .0085, ww);
          col *= 1. - .22 * rv; gr -= normalize(q + 1e-5) * smoothstep(.004, .0085, rr) * smoothstep(.014, .009, rr) * .5 * clamp(1.4 - ww / .008, 0., 1.);
        }
      #endif
      float m = rA.x * .4 + rA.y * .6;
      col *= mix(vec3(.935, .925, .955), vec3(1.02, 1.015, 1.), smoothstep(.2, .75, m)); rug = clamp(rug + (m - .5) * .16, .05, 1.);
      #ifndef CHAPA_SIMPLE
        float pic = rA.z * rB.x; col *= 1. - .16 * smoothstep(.62, .85, pic) * clamp(1.2 - max(w.x, w.y) / .03, 0., 1.); // micrometeoritos
      #endif
      col *= 1. - .66 * l; ao *= 1. - .45 * l; rug = mix(rug, .85, l); met *= 1. - l;
      return;
    }
    if (est < 3.5) { // canales de refrigeración
      float s = p.y / .085, fd = clamp(1.4 - w.y / .05, 0., 1.); gr.y += cos(s * 6.2832) * .5 * fd; col *= 1. - .25 * fd * (.5 - .5 * sin(s * 6.2832));
      float r = abs(fract(p.x / .62) - .5) * .62; float l = cob(r, .012, w.x); col *= 1. - .5 * l;
      float q = rA.x; col *= mix(vec3(.75, .72, .9), vec3(1.15, 1.02, .85), q); rug += (q - .5) * .15; return;
    }
    if (est < 4.5) { // aislante multicapa arrugado
      vec3 v = rA + .5 * rB; float a = v.x, fd = clamp(1.5 - max(w.x, w.y) / .12, 0., 1.);
      gr += (v.yz - a) / re * .33 * fd;
      vec2 c = abs(fract(p / vec2(.8, .6)) - .5) * vec2(.8, .6); float l = max(cob(.4 - c.x, .008, w.x), cob(.3 - c.y, .008, w.y)); col *= (1. - .5 * l) * (.82 + .3 * a); rug = clamp(rug + (a - .7) * .2 + .1 * (1. - fd), .12, 1.); return;
    }
    if (est > 5.5) { // tela del traje: arrugas, costuras y trama fina
      vec3 v = rA + .45 * rB; float a = v.x, fd = clamp(1.4 - max(w.x, w.y) / .03, 0., 1.);
      gr += (v.yz - a) / re * .16 * fd;
      col *= .86 + .2 * a; vec2 t = sin(p * 1400.) * clamp(1.2 - w / .0022, 0., 1.); col *= 1. + .05 * (t.x + t.y); return;
    }
    float s = abs(fract(p.x / .16) - .5) * .16; float l = cob(s, .012, w.x), s2 = abs(fract(p.y / 1.5) - .5) * 1.5, l2 = cob(.75 - s2, .02, w.y); // radiador
    col *= (1. + .5 * l) * (1. - .6 * l2); gr.x += sign(fract(p.x / .16) - .5) * smoothstep(.04, .01, s) * .3 * clamp(1.4 - w.x / .03, 0., 1.); rug += l * .1;
  }`;

export function materialChapa(calidad, motivo = null) {
  const p = { color: 0xffffff, roughness: 1, metalness: 1 };
  const m = calidad === 'alta' ? new THREE.MeshPhysicalMaterial({ ...p, clearcoat: 0.32, clearcoatRoughness: 0.28 }) : new THREE.MeshStandardMaterial(p);
  const simple = calidad === 'baja'; if (motivo) m.defines = { ...m.defines, CON_MOTIVO: '' };
  m.onBeforeCompile = sh => {
    if (motivo) sh.uniforms.tMotivo = { value: motivo };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      #ifdef CON_MOTIVO
        attribute vec2 aPin; varying vec2 vPin;
      #endif
      attribute float aLuz; centroid varying float vLuz;   // centroid: en una pieza más fina que un píxel, el MSAA leería estos valores fuera del triángulo
      ${simple ? 'attribute float aSol; centroid varying float vSol;' : ''}
      attribute vec2 aSuv; attribute vec4 aCol, aDat; varying vec2 vSuv; centroid varying vec4 vColR; centroid varying float vAo; flat varying vec3 vEst;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vSuv = aSuv; vColR = aCol; vAo = aDat.x; vEst = aDat.yzw; vLuz = aLuz;' + (simple ? ' vSol = 1. - aSol;' : '') + '\n #ifdef CON_MOTIVO\n vPin = aPin;\n #endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      ${simple ? '#define CHAPA_SIMPLE\n centroid varying float vSol;' : ''}
      #ifdef CON_MOTIVO
        varying vec2 vPin; uniform sampler2D tMotivo;
      #endif
      centroid varying float vLuz; varying vec2 vSuv; centroid varying vec4 vColR; centroid varying float vAo; flat varying vec3 vEst;`)
      .replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\n${GLSL_CHAPA}`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = clamp(vColR.rgb, 0., 1.); float gRug = vColR.a, gMet = vEst.z, gAo = clamp(vAo, 0., 1.); vec2 gGr = vec2(0.); chapa(diffuseColor.rgb, gRug, gMet, gGr, gAo); diffuseColor.rgb *= mix(.8, 1., gAo);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += (diffuseColor.rgb + .02) * vec3(.80, .75, 1.) * clamp(vLuz, 0., 4.);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRug;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMet;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (gGr.x != 0. || gGr.y != 0.) normal = inclina(normal, gGr);')
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= gAo; reflectedLight.indirectSpecular *= gAo * gAo;
        #ifdef USE_CLEARCOAT
          float barniz = (1. - .85 * step(.5, gMet)) * step(vEst.x, 5.5); clearcoatSpecularIndirect *= gAo * barniz; clearcoatSpecularDirect *= barniz;
        #endif`);
    if (simple) sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); directLight.color *= vSol;'));   // sin mapa de sombras, la de la panza va por vértice
  };
  m.customProgramCacheKey = () => 'mkv-chapa-8-' + calidad + (motivo ? '-motivo' : '');
  return m;
}

// Cristales: por fuera reflejan el cielo; por dentro se ve la sala real del plano (mapeado interior con cajas y luces)
const TIPOS = { puente: 1, biblioteca: 2, recreativa: 3, proyeccion: 4, juegos: 5, maquinas: 6 };
const COLOR_SALA = { pasillo: 0xa48bff, maquinas: 0x8f7bff, recreativa: 0xff6ad5, proyeccion: 0xb48cff, bitacora: 0xffc27a, juegos: 0x9b7bff, biblioteca: 0xffb36b, ordenador: 0x6affc8, puente: 0x7fd6ff, esclusa: 0xdfe6ff, camarote: 0xffd6a8 };
function materialCristal(modo, uni) {
  const m = new THREE.MeshStandardMaterial({ color: 0x05040a, roughness: 0.07, metalness: 0, envMapIntensity: 1.15 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uni);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec3 aS0, aS1; attribute vec4 aSC; varying vec3 vPl; flat varying vec3 vS0, vS1; flat varying vec4 vSC;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vPl = position; vS0 = aS0; vS1 = aS1; vSC = aSC;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 uCam, uMesa; uniform float uT; varying vec3 vPl; flat varying vec3 vS0, vS1; flat varying vec4 vSC;
      float hi(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      bool caja(vec3 ro, vec3 inv, vec3 c, vec3 h, inout float t, out vec3 n){ vec3 a = (c - h - ro) * inv, b = (c + h - ro) * inv, mi = min(a, b), ma = max(a, b); float t0 = max(mi.x, max(mi.y, mi.z)), t1 = min(ma.x, min(ma.y, ma.z)); if (t0 > t1 || t0 < 0. || t0 > t) return false; t = t0; n = vec3(equal(mi, vec3(t0))); return true; }
      vec3 interior(vec3 ro, vec3 rd){
        vec3 b0 = min(vS0, ro), b1 = max(vS1, ro), col = vSC.rgb; float tipo = vSC.a;
        rd += vec3(1e-5); vec3 inv = 1. / rd, tM = max((b0 - ro) * inv, (b1 - ro) * inv); float t = min(tM.x, min(tM.y, tM.z));
        vec3 p = ro + rd * t, n = vec3(0.), base = vec3(.030, .022, .055), c; float ej = t == tM.y ? 1. : 0.;
        float luzT = exp(-(3. - p.y) * .55);
        vec3 qn; float mueble = 0.; vec3 emi = vec3(0.);
        if (tipo > .5 && tipo < 1.5) { // puente: mesa holográfica, consolas y asientos
          if (caja(ro, inv, vec3(uMesa.x, .42, uMesa.z), vec3(1.05, .42, 1.05), t, qn)) mueble = 1.;
          float xc = vS1.x - 1.1;
          for (int k = 0; k < 5; k++) { float z = mix(vS0.z + 2.2, vS1.z - 2.2, float(k) / 4.); if (caja(ro, inv, vec3(xc, .45, z), vec3(.45, .45, 1.35), t, qn)) mueble = 2.; if (caja(ro, inv, vec3(xc - 1.5, .55, z), vec3(.32, .55, .34), t, qn)) mueble = 3.; }
        } else if (tipo > 2.5 && tipo < 3.5) { // recreativa: hilera de máquinas al fondo
          float zf = abs(ro.z - vS0.z) > abs(ro.z - vS1.z) ? vS0.z + .45 : vS1.z - .45;
          for (int k = 0; k < 6; k++) { float x = mix(vS0.x + .9, vS1.x - .9, float(k) / 5.); if (caja(ro, inv, vec3(x, .95, zf), vec3(.42, .95, .42), t, qn)) mueble = 4. + float(k) * .01; }
        } else if (tipo > 1.5 && tipo < 2.5) { if (caja(ro, inv, vec3(mix(vS0.x, vS1.x, .5), .38, mix(vS0.z, vS1.z, .55)), vec3(.9, .38, .5), t, qn)) mueble = 3.; }
        p = ro + rd * t;
        if (mueble > .5) {
          c = base * .8 + col * .05; if (qn.y > .5) c += col * .16;
          if (mueble < 1.5) { float r = length(p.xz - uMesa.xz); if (qn.y > .5) emi = vec3(.3, .85, 1.1) * smoothstep(1., .2, r) * .9; else emi = vec3(.3, .8, 1.) * step(abs(p.y - .7), .03) * 1.4; }
          else if (mueble < 2.5) { if (qn.y > .5 || qn.x > .5) { vec2 g = fract(p.xz * vec2(3., 2.4)); float k = hi(floor(p.xz * vec2(3., 2.4))); emi = mix(vec3(.25, .75, 1.), vec3(.7, .5, 1.2), step(.6, k)) * step(.12, g.x) * step(g.x, .88) * step(.12, g.y) * step(g.y, .88) * (.25 + .6 * k); } }
          else if (mueble > 3.9) { float k = hi(vec2(mueble * 77., 3.)); if (qn.z > .5 && p.y > 1.02 && p.y < 1.62) emi = (.5 + .5 * cos(6.28 * (k + vec3(0., .33, .67)))) * (1.1 + .3 * sin(uT * (2. + k * 3.) + k * 40.)); }
        } else if (ej > .5 && rd.y < 0.) { // suelo
          vec2 g = abs(fract(p.xz / 1.5) - .5); c = base * .55 * (1. - .4 * step(.485, max(g.x, g.y))) + col * .055; float f = abs(fract(p.z / 3. + .25) - .5) * 3.; emi = col * .10 * exp(-f * f * 6.);
        } else if (ej > .5) { // techo con luminarias
          c = base * .7; bool largo = (vS1.x - vS0.x) > (vS1.z - vS0.z); float a = largo ? p.z - vS0.z : p.x - vS0.x, b = largo ? p.x : p.z; float s = abs(fract(a / 2.5) - .5) * 2.5; emi = mix(col, vec3(1.), .35) * smoothstep(.17, .12, s) * step(.1, fract(b / 1.5)) * 1.7;
        } else { // paredes
          float a = t == tM.x ? p.z : p.x; float j = step(.488, abs(fract(a / 1.5) - .5)); c = (base * 1.5 + col * .035) * (1. - .5 * j); c += col * .11 * luzT;
          emi = col * (step(abs(p.y - 2.62), .022) * 1.5 + step(abs(p.y - .16), .02) * .8);
          if (tipo > 1.5 && tipo < 2.5 && p.y < 2.35 && p.y > .1) { float e = floor(p.y / .37), fy = fract(p.y / .37); vec2 id = vec2(floor(a * 21.), e); float h = hi(id); c = fy < .1 ? vec3(.10, .06, .035) : (.35 + .65 * step(fy, .55 + .4 * h)) * (.10 + .55 * h) * mix(vec3(.55, .22, .16), mix(vec3(.2, .22, .5), vec3(.75, .62, .4), hi(id + 7.)), hi(id + 3.)) * .55; c *= .5 + .9 * luzT; emi *= .4; }
        }
        vec3 r = c * (.55 + 1.1 * luzT) * 1.25 + emi; r *= exp(-t * .018);
        if (tipo > .5 && tipo < 1.5) { // holograma del puente
          vec3 q = vec3(uMesa.x, 1.62, uMesa.z) - ro; float k = dot(q, rd); if (k > 0. && k < t + .6) { float d2 = dot(q, q) - k * k, rr = sqrt(max(d2, 0.)); r += vec3(.25, .8, 1.1) * (exp(-d2 * 5.) * .5 + smoothstep(.05, 0., abs(rr - .52)) * .9 + smoothstep(.04, 0., abs(rr - .74)) * .35) * (.85 + .15 * sin(uT * 1.7)); }
        }
        return r;
      }`)
      .replace('#include <emissivemap_fragment>', modo === 'brillo' ? 'totalEmissiveRadiance += vSC.rgb * (.35 + .5 * exp(-abs(vPl.y - 2.3)));' : modo === 'ninguna' ? '' : 'totalEmissiveRadiance += interior(vPl, normalize(vPl - uCam));');
  };
  m.customProgramCacheKey = () => 'mkv-cristal-2-' + modo;
  return m;
}

// Luces lineales y toberas encendidas: color HDR por vértice + modo (0 fija · 1 motor · 2..3 carrera por el aro · 4 parpadeo de baliza)
function materialLuz(uni) {
  return new THREE.ShaderMaterial({
    uniforms: uni, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aC; uniform float uT, uMotor; varying vec3 vC;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      void main(){ float k = 1.; if (aC.w > .5 && aC.w < 1.5) k = uMotor * (.9 + .1 * sin(uT * 2.1 + position.z) + .04 * sin(uT * 23. + position.y * 3.));
        else if (aC.w >= 2. && aC.w < 3.5) { float f = fract(aC.w - 2. - uT * .07); k = .28 + 2.2 * smoothstep(.12, 0., f) + 1.2 * smoothstep(.12, 0., abs(fract(f + .5) - 0.)); }
        vC = aC.rgb * k; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader: `varying vec3 vC;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        gl_FragColor = vec4(vC, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// Halos de balizas y luces de posición: una tarjeta por luz, siempre de cara a la cámara
function crearHalos(lista, uni) {
  const g = new THREE.InstancedBufferGeometry(); g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  const n = lista.length, P = new Float32Array(n * 3), C = new Float32Array(n * 4), D = new Float32Array(n * 2);
  lista.forEach((l, i) => { l.p.toArray(P, i * 3); const c = lin(l.c); C.set([c[0] * l.k, c[1] * l.k, c[2] * l.k, l.modo || 0], i * 4); D.set([l.r, l.fase || 0], i * 2); });
  g.setAttribute('iP', new THREE.InstancedBufferAttribute(P, 3)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 4)); g.setAttribute('iD', new THREE.InstancedBufferAttribute(D, 2)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    uniforms: uni, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 iP; attribute vec4 iC; attribute vec2 iD; uniform float uT; varying vec2 vU; varying vec3 vC;
      void main(){ vU = position.xy; float k = 1., f = fract(uT * .625 + iD.y);
        if (iC.w > .5 && iC.w < 1.5) k = step(f, .035) + step(abs(f - .11), .018);           // estrobo doble
        else if (iC.w > 1.5) k = .12 + .88 * pow(.5 + .5 * cos(6.2832 * (uT * .36 + iD.y)), 6.); // baliza lenta
        vec4 mv = modelViewMatrix * vec4(iP, 1.); float d = -mv.z, r = iD.x * (1. + d * .012) * (.75 + .25 * k);
        mv.xy += position.xy * r; mv.z += min(.35, d * .1); vC = iC.rgb * k; gl_Position = projectionMatrix * mv; if (k < .01) gl_Position = vec4(2., 2., 2., 1.); }`,
    fragmentShader: `varying vec2 vU; varying vec3 vC; void main(){ float r = length(vU); if (r > 1.) discard; float a = exp(-r * r * 26.) * 1.6 + pow(1. - r, 3.) * .22 + exp(-abs(vU.y) * 60.) * pow(1. - r, 2.) * .16;
      gl_FragColor = vec4(vC * a, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 8; o.name = 'balizas'; return o;
}

// ======================================================================================
// Rótulos: alfabeto propio de trazos → atlas de distancia (nítido de cerca y de lejos, sin fuentes externas)
// ======================================================================================
const GLIFOS = {
  A: '0,0 0,4.6 1.4,6 2.6,6 4,4.6 4,0|0,2.3 4,2.3', B: '0,0 0,6 3.1,6 4,5.1 4,3.9 3.1,3.1 0,3.1|3.1,3.1 4,2.2 4,.9 3.1,0 0,0', C: '4,6 1,6 0,5 0,1 1,0 4,0', D: '0,0 0,6 2.9,6 4,4.9 4,1.1 2.9,0 0,0',
  E: '4,6 0,6 0,0 4,0|0,3.05 3.1,3.05', F: '4,6 0,6 0,0|0,3 3.1,3', G: '4,6 1,6 0,5 0,1 1,0 4,0 4,2.8 2.3,2.8', H: '0,0 0,6|4,0 4,6|0,3.05 4,3.05', I: '0,0 0,6', J: '4,6 4,1 3,0 1,0 0,1', K: '0,0 0,6|3.9,6 .3,3 3.9,0', L: '0,6 0,0 3.7,0',
  M: '0,0 0,6 2.4,3.1 4.8,6 4.8,0', N: '0,0 0,6 4,0 4,6', 'Ñ': '0,0 0,6 4,0 4,6|1,7.3 1.6,7.7 2.4,7.2 3,7.6', O: '1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0', P: '0,0 0,6 3.1,6 4,5.1 4,3.5 3.1,2.6 0,2.6', Q: '1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0|2.6,1.5 4.2,-.3',
  R: '0,0 0,6 3.1,6 4,5.1 4,3.6 3.1,2.7 0,2.7|2.2,2.7 4,0', S: '4,6 .9,6 0,5.1 0,3.9 .9,3.05 3.1,3.05 4,2.2 4,.9 3.1,0 0,0', T: '0,6 4,6|2,6 2,0', U: '0,6 0,1 1,0 3,0 4,1 4,6', V: '0,6 2,0 4,6', W: '0,6 1.2,0 2.6,4.2 4,0 5.2,6', X: '0,0 4,6|0,6 4,0', Y: '0,6 2,3 4,6|2,3 2,0', Z: '0,6 4,6 0,0 4,0',
  0: '1,0 0,1 0,5 1,6 3,6 4,5 4,1 3,0 1,0|1.4,1.8 2.6,4.2', 1: '.4,4.9 1.6,6 1.6,0', 2: '0,6 3.1,6 4,5.1 4,3.9 3.1,3.05 .9,3.05 0,2.2 0,0 4,0', 3: '0,6 3.1,6 4,5.1 4,3.9 3.1,3.05 1,3.05|3.1,3.05 4,2.2 4,.9 3.1,0 0,0', 4: '3.1,0 3.1,6 0,1.9 4,1.9', 5: '4,6 0,6 0,3.3 3.1,3.3 4,2.4 4,.9 3.1,0 0,0', 6: '3.7,6 1,6 0,5 0,1 1,0 3,0 4,1 4,2.4 3.1,3.3 0,3.3', 7: '0,6 4,6 1.5,0', 8: '.9,3.05 0,3.9 0,5.1 .9,6 3.1,6 4,5.1 4,3.9 3.1,3.05 .9,3.05 0,2.2 0,.9 .9,0 3.1,0 4,.9 4,2.2 3.1,3.05', 9: '.3,0 3,0 4,1 4,5 3,6 1,6 0,5 0,3.6 .9,2.7 4,2.7',
  '-': '.4,3 2.8,3', '·': '.5,3 .55,3', '.': '.3,0 .35,0', '/': '0,0 2.8,6', '→': '0,3 5,3|3.2,4.8 5,3 3.2,1.2', '←': '5,3 0,3|1.8,4.8 0,3 1.8,1.2', '▲': '0,0 2.6,5.4 5.2,0 0,0|2.6,3.6 2.6,2.2|2.6,1 2.62,1',
};
const TILDE = { 'Á': 'A', 'É': 'E', 'Í': 'I', 'Ó': 'O', 'Ú': 'U' };
function trazos(txt) {
  const seg = []; let x = 0;
  for (const ch of txt) {
    if (ch === ' ') { x += 3.4; continue; }
    const b = TILDE[ch] || ch, g = GLIFOS[b]; if (!g) continue; let w = 0;
    const lineas = g.split('|').map(l => l.split(' ').map(q => q.split(',').map(Number)));
    if (TILDE[ch]) lineas.push(b === 'I' ? [[-0.2, 7.1], [0.7, 8]] : [[1.6, 7.1], [2.7, 8]]);
    for (const l of lineas) for (const q of l) w = Math.max(w, q[0]);
    for (const l of lineas) for (let i = 0; i < l.length - 1; i++) seg.push([x + l[i][0], l[i][1], x + l[i + 1][0], l[i + 1][1]]);
    x += w + 2.05;
  }
  return { seg, ancho: Math.max(0.1, x - 2.05) };
}
let atlasHecho = null;   // el último, por página: todas las naves llevan los mismos rótulos
function* tallarAtlas(items, AN = 2048) { // items: [{ t, px (alto de mayúscula en píxeles), g (medio grosor en unidades) }]
  const M = 1.3, pos = new Map(); let x = 0, y = 0, fila = 0;
  const prep = items.map(it => ({ ...it, ...trazos(it.t) })).sort((a, b) => b.px - a.px);
  for (const it of prep) { const e = it.px / 6; it.e = e; it.w = Math.ceil((it.ancho + 2 * M) * e); it.h = Math.ceil((6 + 2.2 + 2 * M) * e); if (x + it.w > AN) { x = 0; y += fila + 1; fila = 0; } it.x = x; it.y = y; x += it.w + 1; fila = Math.max(fila, it.h); }
  let AL = 64; while (AL < y + fila) AL *= 2;
  const D = new Float32Array(AN * AL).fill(9);
  for (const it of prep) {
    const { e } = it, ox = it.x + M * e, oy = it.y + M * e, r = M * e + 1;
    for (const [ax, ay, bx, by] of it.seg) {
      const x0 = ox + ax * e, y0 = oy + ay * e, dx = (bx - ax) * e, dy = (by - ay) * e, l2 = dx * dx + dy * dy || 1;
      const i0 = Math.max(it.x, Math.floor(Math.min(x0, x0 + dx) - r)), i1 = Math.min(it.x + it.w - 1, Math.ceil(Math.max(x0, x0 + dx) + r)), j0 = Math.max(it.y, Math.floor(Math.min(y0, y0 + dy) - r)), j1 = Math.min(it.y + it.h - 1, Math.ceil(Math.max(y0, y0 + dy) + r));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const t = clamp(((i + 0.5 - x0) * dx + (j + 0.5 - y0) * dy) / l2, 0, 1), q = Math.hypot(i + 0.5 - x0 - dx * t, j + 0.5 - y0 - dy * t) / e - it.g, k = j * AN + i; if (q < D[k]) D[k] = q; }
      yield;
    }
    pos.set(it.t, { u0: it.x / AN, v0: it.y / AL, u1: (it.x + it.w) / AN, v1: (it.y + it.h) / AL, w: it.w / it.px, h: it.h / it.px, ox: M / 6, cy: 0.5 - 0 });
  }
  const px = new Uint8Array(AN * AL); for (let i = 0; i < px.length; i++) { px[i] = clamp(0.5 - D[i] / (2 * M), 0, 1) * 255; if ((i & 262143) === 262143) yield; }
  return { px, AN, AL, pos };
}
function* atlasRotulos(items) {
  const clave = JSON.stringify(items); if (atlasHecho?.clave !== clave) atlasHecho = { clave, ...(yield* tallarAtlas(items)) };
  const { px, AN, AL, pos } = atlasHecho, tex = new THREE.DataTexture(px, AN, AL, THREE.RedFormat); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 8; tex.unpackAlignment = 1; tex.needsUpdate = true;
  return { tex, pos };
}
class Rotulos {
  constructor(atlas) { this.a = atlas; this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.nv = 0; }
  _q(c, U, W, hw, hh, uv, col, tipo, sep) {
    const n = U.clone().cross(W).normalize(), q = [[-1, -1], [1, -1], [1, 1], [-1, 1]], b = this.nv;
    q.forEach(([s, t], k) => { this.p.push(c.x + U.x * hw * s + W.x * hh * t + n.x * sep, c.y + U.y * hw * s + W.y * hh * t + n.y * sep, c.z + U.z * hw * s + W.z * hh * t + n.z * sep); this.n.push(n.x, n.y, n.z); this.u.push(uv[k][0], uv[k][1], tipo); this.c.push(...col); });
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); this.nv += 4;
  }
  // c = centro del texto; U = sentido de lectura; W = arriba; h = alto de mayúscula en metros
  texto(t, c, U, W, h, color = '#4b3a86', alfa = 1, sep = 0.005) {
    const r = this.a.pos.get(t); if (!r) return; const col = [...lin(color), alfa], hw = r.w * h / 2, hh = r.h * h / 2;
    const cc = c.clone().addScaledVector(W, hh - r.ox * h - h / 2);
    this._q(cc, U, W, hw, hh, [[r.u0, r.v0], [r.u1, r.v0], [r.u1, r.v1], [r.u0, r.v1]], col, 0, sep);
  }
  franja(c, U, W, hw, hh, color = '#e9a94e', alfa = 1, paso = 0.22, sep = 0.004) { this._q(c, U, W, hw, hh, [[-hw / paso, -hh / paso], [hw / paso, -hh / paso], [hw / paso, hh / paso], [-hw / paso, hh / paso]], [...lin(color), alfa], 1, sep); }
  solido(c, U, W, hw, hh, color, alfa = 1, sep = 0.003) { this._q(c, U, W, hw, hh, [[-1, -1], [1, -1], [1, 1], [-1, 1]], [...lin(color), alfa], 2, sep); }
  // ventanita encendida: el alfa por encima de 1 es el brillo
  luz(c, U, W, hw, hh, color, k, sep = 0.005) { this._q(c, U, W, hw, hh, [[-1, -1], [1, -1], [1, 1], [-1, 1]], [...lin(color), 1.05 + k], 2, sep); }
  // cuadrilátero libre (librea) y contorno de panel de acceso con esquinas redondeadas y tornillos
  cuatro(a, b, c, d, color, alfa = 1, sep = 0.0035) { const n = V().subVectors(b, a).cross(V().subVectors(d, a)).normalize(), k = this.nv, col = [...lin(color), alfa]; for (const q of [a, b, c, d]) { this.p.push(q.x + n.x * sep, q.y + n.y * sep, q.z + n.z * sep); this.n.push(n.x, n.y, n.z); this.u.push(0, 0, 2); this.c.push(...col); } this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); this.nv += 4; }
  panel(c, U, W, hw, hh, color, alfa = 1, sep = 0.004) { this._q(c, U, W, hw, hh, [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]], [...lin(color), alfa], 4 + Math.min(0.99, hw / 4) + Math.round(hh * 100) * 10, sep); }
  aro(c, U, W, r, color, alfa = 1, sep = 0.004) { this._q(c, U, W, r, r, [[-1, -1], [1, -1], [1, 1], [-1, 1]], [...lin(color), alfa], 3, sep); }
  malla() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(this.u, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(this.c, 4)); g.setIndex(this.i);
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.05, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const tex = this.a.tex;
    m.onBeforeCompile = sh => {
      sh.uniforms.uAtlas = { value: tex };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n attribute vec3 aU; attribute vec4 aC; varying vec3 vU3; varying vec4 vC4;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vU3 = aU; vC4 = aC;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n uniform sampler2D uAtlas; varying vec3 vU3; varying vec4 vC4;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vC4.rgb * max(vC4.a - 1.05, 0.);')
        .replace('#include <color_fragment>', `diffuseColor = vC4.a > 1.05 ? vec4(vC4.rgb * .1, 1.) : vC4;
          if (vU3.z < .5) { float d = texture2D(uAtlas, vU3.xy).r, w = max(fwidth(d), .004); diffuseColor.a *= smoothstep(.5 - w, .5 + w, d); }
          else if (vU3.z < 1.5) { float s = vU3.x + vU3.y, w = fwidth(s); float f = abs(fract(s) - .5) * 2.; diffuseColor.a *= clamp((f - .5) / (w * 2.) + .5, 0., 1.); }
          else if (vU3.z > 3.9) { float hh = floor(vU3.z / 10.) / 100., hw = (mod(vU3.z, 10.) - 4.) * 4.; vec2 q = abs(vU3.xy) - vec2(hw, hh) + .09; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .07, w = fwidth(d); float l = clamp((.006 - abs(d)) / w + .5, 0., 1.) * min(1., .016 / w); vec2 t = abs(abs(vU3.xy) - vec2(hw, hh) + .075); l = max(l, smoothstep(.016 + w, .016 - w, length(t))); diffuseColor.a *= l; }
          else if (vU3.z > 2.5) { float r = length(vU3.xy), w = fwidth(r); diffuseColor.a *= smoothstep(1., 1. - w * 1.5, r) * smoothstep(.86 - w, .86 + w, r); }
          if (diffuseColor.a < .004) discard;`);
    };
    m.customProgramCacheKey = () => 'mkv-rotulos-4';
    const o = new THREE.Mesh(g, m); o.name = 'rotulos'; o.receiveShadow = true; o.renderOrder = 1; return o;
  }
}

// ======================================================================================
// Plano
// ======================================================================================
function leerPlano(layout) {
  const L = layout.ship.width, W = layout.ship.depth, H = layout.ship.height ?? 3;
  const salas = (layout.rooms || []).map(r => ({ id: r.id, x0: r.x, x1: r.x + r.width, z0: r.z, z1: r.z + r.depth, color: r.color ?? COLOR_SALA[r.id] ?? 0xb48cff }));
  let ventanas = layout.windowList;
  if (!ventanas) { // texto antiguo: «puente x=66..67.5 z=1.5..22.5; …»
    ventanas = [];
    for (const s of String(layout.windows || '').split(';')) {
      const g = k => { const m = s.match(new RegExp(k + '\\s*=\\s*([\\d.]+)\\s*\\.\\.\\s*([\\d.]+)')); return m ? [+m[1], +m[2]] : null; }, x = g('x'), z = g('z'); if (!x || !z) continue;
      const cara = x[1] >= L - 0.01 ? '+x' : z[0] <= 0.01 ? '-z' : '+z';
      ventanas.push({ room: (salas.find(r => (x[0] + x[1]) / 2 >= r.x0 - 1.6 && (x[0] + x[1]) / 2 <= r.x1 + 1.6 && (cara === '+x' || (cara === '-z' ? r.z0 < W / 2 : r.z1 > W / 2))) || {}).id, cara, x0: x[0], x1: x[1], z0: z[0], z1: z[1], y0: 0.8, y1: 2.65 });
    }
  }
  const pu = salas.find(r => r.id === 'puente') || { x0: L - 13.5, x1: L - 1.5, z0: 1.5, z1: W - 1.5 };
  const h = (layout.hatches || [])[0] || { room: 'esclusa', x: L * 0.711, z: W - 1.5, facing: '+z', width: 2, height: 2.3 };
  const es = salas.find(r => r.id === (h.room || 'esclusa')) || { id: 'esclusa', x0: h.x - 4.5, x1: h.x + 4.5, z0: W - 9, z1: W - 1.5, color: COLOR_SALA.esclusa };
  return { L, W, H, salas, ventanas, claraboya: layout.skylight || null, compuerta: { x: h.x, z: h.z, width: h.width ?? 2, height: h.height ?? 2.3, room: h.room }, esclusa: es, puente: pu };
}

// ======================================================================================
// Hoja de la compuerta (se ve por dentro y por fuera; corredera hacia popa)
// ======================================================================================
// Lo que se ve por el ojo de buey desde dentro: Thalassa de día bajo un cielo negro (la misma dirección que en planeta.js), a través de un cristal grueso
const materialOjo = () => new THREE.ShaderMaterial({
  uniforms: { uSolOjo: { value: new THREE.Vector3(0.62, 0.55, 0.56).normalize() } },
  vertexShader: 'varying vec3 vW; varying vec2 vU; void main(){ vec4 w = modelMatrix*vec4(position, 1.); vW = w.xyz; vU = uv*2. - 1.; gl_Position = projectionMatrix*viewMatrix*w; }',
  fragmentShader: `uniform vec3 uSolOjo; varying vec3 vW; varying vec2 vU;
    float az(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7)))*43758.5453); }
    float ru(vec3 p){ vec3 i = floor(p), f = p - i; f = f*f*(3. - 2.*f); vec2 e = vec2(0., 1.);
      return mix(mix(mix(az(i), az(i + e.yxx), f.x), mix(az(i + e.xyx), az(i + e.yyx), f.x), f.y), mix(mix(az(i + e.xxy), az(i + e.yxy), f.x), mix(az(i + e.xyy), az(i + e.yyy), f.x), f.y), f.z); }
    void main(){
      const vec3 C = vec3(.0200, -.9539, .2997); vec3 d = normalize(vW - cameraPosition); d = normalize(d + vec3(vU.x*.30*sign(-d.z), vU.y*.34 - .15, 0.));   // mirilla de gran angular: el horizonte siempre asoma
      float b = dot(d, C)*1.15, r2 = 1.3225 - b*b, r = sqrt(max(r2, 0.)); vec3 c = vec3(.0035, .0028, .0085);
      if (b > 0.) {
        vec3 n = normalize(d*(b - sqrt(max(1. - r2, 0.))) - C*1.15); float l = max(dot(n, uSolOjo), 0.), mv = max(dot(n, -d), 0.);
        float f = ru(n*9.)*.5 + ru(n*21. + 3.)*.28 + ru(n*47. + 7.)*.16 + ru(n*96.)*.09, nub = smoothstep(.50, .70, f);
        vec3 s = mix(vec3(.016, .060, .150), vec3(.78, .82, .90), nub)*(l*.95 + .03); s = mix(s, vec3(.16, .36, .85)*(l + .06), clamp(.10/(mv + .10), 0., .8));
        float dentro = smoothstep(1.006, .994, r); c = mix(c, s, dentro) + vec3(.13, .33, .95)*exp(-max(r - 1., 0.)*85.)*(1. - dentro)*.8;
      }
      float g = length(vU); c = c*(.35 + .65*smoothstep(1., .72, g)) + vec3(.055, .045, .085)*pow(g, 6.) + vec3(.012, .010, .020);   // canto del cristal y un velo de reflejo
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

export function buildHatchDoor(hatch, opts = {}) {
  const w = hatch.width ?? 2, h = hatch.height ?? 2.3, z = (hatch.z ?? 22.5) + 1.28, x = hatch.x ?? 48;
  const T = new Taller(), hx = w / 2 + 0.04, hy = h / 2 + 0.03;
  T.usa(MAT.lavanda, 3); T.caja(0, 0, 0, hx, hy, 0.07, 0.03);
  for (const s of [-1, 1]) { // nervios, marco y ojo de buey por las dos caras
    T.usa(MAT.perlaLisa, 1);
    T.caja(0, hy - 0.16, s * 0.085, hx - 0.1, 0.09, 0.03, 0.02); T.caja(0, -hy + 0.2, s * 0.085, hx - 0.1, 0.13, 0.03, 0.02);
    for (const q of [-1, 1]) T.caja(q * (hx - 0.17), 0, s * 0.085, 0.07, hy - 0.34, 0.03, 0.02);
    T.usa(MAT.grafitoLiso, 2); T.caja(0, -0.32, s * 0.08, 0.5, 0.2, 0.025, 0.02);
    T.con(new THREE.Matrix4().makeTranslation(0, 0.42, s * 0.07).multiply(new THREE.Matrix4().makeRotationX(s * Math.PI / 2)), () => { T.usa(MAT.metal, 2); T.cil(V(0, 0, 0), V(0, 0.05, 0), 0.34, 0.32, 28); T.usa(MAT.negro); T.cil(V(0, 0.045, 0), V(0, 0.056, 0), 0.25, 0.25, 28); });
    T.usa(MAT.asidero); T.cil(V(-0.34, -0.32, s * 0.17), V(0.34, -0.32, s * 0.17), 0.022, 0.022, 10); for (const q of [-0.3, 0.3]) T.cil(V(q, -0.32, s * 0.08), V(q, -0.32, s * 0.17), 0.016, 0.016, 8);
  }
  const g = new THREE.Group(); g.name = 'hoja-compuerta';
  const mat = opts.material || materialChapa(opts.calidad || 'alta'), malla = new THREE.Mesh(T.geometria(), mat); malla.castShadow = malla.receiveShadow = true; g.add(malla);
  const ojo = new THREE.Mesh(new THREE.CircleGeometry(0.235, 28), new THREE.MeshStandardMaterial({ color: 0x06050c, roughness: 0.06, metalness: 0, emissive: 0x8f86c8, emissiveIntensity: 0.16 })); ojo.position.set(0, 0.42, 0.128);
  const ojo2 = new THREE.Mesh(ojo.geometry, materialOjo()); ojo2.position.set(0, 0.42, -0.128); ojo2.rotation.y = Math.PI; g.add(ojo, ojo2);
  const luz = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.03, 0.17), new THREE.MeshBasicMaterial({ color: 0xffb860, toneMapped: false })); luz.position.set(0, 0.02, 0); g.add(luz);
  const cerrada = new THREE.Color(0xff8a4a).multiplyScalar(1.5), abierta = new THREE.Color(0x6affc8).multiplyScalar(1.5);
  g.position.set(x, h / 2, z);
  const api = { object: g, setOpen(t) { t = clamp(t, 0, 1); g.position.x = x - (w + 0.12) * t; luz.material.color.copy(cerrada).lerp(abierta, t > 0.02 ? 1 : 0); g.visible = t < 0.999; }, dispose() { malla.geometry.dispose(); if (!opts.material) mat.dispose(); ojo.geometry.dispose(); ojo.material.dispose(); ojo2.material.dispose(); luz.geometry.dispose(); luz.material.dispose(); g.parent?.remove(g); } };
  api.setOpen(0); return api;
}

// ======================================================================================
// Casco completo
// ======================================================================================
/** buildHull(layout, opts) → hull (ver CONTRATO.md). `*tallarCasco` hace lo mismo por partes, para no parar la página. */
export const buildHull = (layout, opts) => deUnaVez(tallarCasco(layout, opts));
export function* tallarCasco(layout, opts = {}) {
  const calidad = opts.calidad || 'alta', modoV = opts.ventanas || 'interior', baja = calidad === 'baja', alta = calidad === 'alta';
  const pin = opts.pintura?.paleta ? prepararPintura(opts.pintura, calidad) : null, MAT = pin ? pin.acabados(ACABADOS) : ACABADOS, tono = pin ? pin.tono : h => h;   // la pintura elegida en el hangar
  const P = leerPlano(layout), { L, W, H } = P, zc = W / 2, hw = W / 2, h = P.compuerta, hx = h.x, sk = P.claraboya || { x0: P.puente.x0 + 2.5, x1: P.puente.x1 - 2, z0: zc - 3.5, z1: zc + 3.5, y: H };
  const paso = alta ? 0.75 : baja ? 2.2 : 1.2, seg = alta ? 1 : baja ? 0.45 : 0.7, sg = n => Math.max(6, Math.round(n * seg));
  const SOL = V().copy(opts.sol || V(0.62, 0.55, 0.56)).normalize();
  const T = new Taller(), al = rng(4711), rnd = (a, b) => a + (b - a) * al();
  const E = { p: [], c: [], i: [], nv: 0 }, G = { p: [], n: [], a: [], b: [], c: [], i: [], nv: 0 }, halos = [], solidos = [];
  const object = new THREE.Group(); object.name = 'La Malkevnia · casco';

  // ---------- ayudas de luces y cristales ----------
  const luzQ = (a, b, c, d, col, k = 1, modo = 0) => { const q = lin(tono(col)); for (const p of [a, b, c, d]) { E.p.push(p.x, p.y, p.z); E.c.push(q[0] * k, q[1] * k, q[2] * k, modo); } E.i.push(E.nv, E.nv + 1, E.nv + 2, E.nv, E.nv + 2, E.nv + 3); E.nv += 4; };
  const luzL = (a, b, ancho, n, col, k, modo) => { const d = V().subVectors(b, a).normalize(), w = V().crossVectors(n, d).normalize().multiplyScalar(ancho / 2), o = n.clone().multiplyScalar(0.012); luzQ(a.clone().add(w).add(o), a.clone().sub(w).add(o), b.clone().sub(w).add(o), b.clone().add(w).add(o), col, k, modo); };
  const cristal = (pts, n, sala) => {
    const r = P.salas.find(s => s.id === sala) || P.puente, c = lin(r.color ?? COLOR_SALA[sala] ?? 0xb48cff);
    for (const p of pts) { G.p.push(p.x, p.y, p.z); G.n.push(n.x, n.y, n.z); G.a.push(r.x0, 0, r.z0); G.b.push(r.x1, H, r.z1); G.c.push(c[0], c[1], c[2], TIPOS[sala] || 0); }
    G.i.push(G.nv, G.nv + 1, G.nv + 2, G.nv, G.nv + 2, G.nv + 3); G.nv += 4;
  };
  const caja6 = (x0, y0, z0, x1, y1, z1) => [x0, y0, z0, x1, y1, z1];
  const solido = (caja, f) => solidos.push({ c: caja, f });
  const cuerpo = (claves, op, enSdf = true) => { const c = new Cuerpo(claves, zc); c.malla(T, { paso, ...op }); if (enSdf) solido(c.caja, (x, y, z) => c.sdf(x, y, z)); return c; };

  yield;
  // ---------- 1. cuerpo principal ----------
  const xP0 = sk.x0 - 5, xP1 = sk.x0 - 0.8, xF = L - 2.6, yT = H + 1.9, yS = H + 0.55, yI = -0.55, yB = -2.3, yR = sk.y + 0.72, canto = 0.16;
  T.usa(MAT.perla, 1); const nPiel = T.nv;   // de aquí a nPielFin, la chapa clara que lleva el dibujo de la pintura
  const main = cuerpo([
    [-5.2, 3.9, hw - 6, hw - 3.4, 2.9, -0.2, hw - 6, -1.5], [0, yT, hw - 3.8, hw, yS, yI, hw - 3.5, yB], [xP0, yT, hw - 3.8, hw, yS, yI, hw - 3.5, yB],
    [xP1, yR, hw - 2.4, hw, yS, yI, hw - 3.5, yB], [xF, yR - 0.04, hw - 2.4, hw, yS, yI, hw - 3.5, yB], [L, H + 0.62, hw - 2.9, hw - 0.9, H + 0.45, -0.5, hw - 3.9, -2.2],
  ], { canto, sem: 1, tapas: [true, false], mats: { 3: MAT.grafito, 4: MAT.grafito, 5: MAT.grafito }, omite: (f, x) => ((f === 2 || f === 6) && x > 0 && x < xF) || (f === 0 && x > xP1 && x < xF) });

  yield;
  // ventanas y compuerta: huecos en los flancos y en la cara de proa
  const vE = P.ventanas.filter(v => v.cara === '+z'), vB = P.ventanas.filter(v => v.cara === '-z'), vP = P.ventanas.filter(v => v.cara === '+x');
  const loc = { x: hx + 3.2, y: 1.2, w: 0.46, h: 0.33, d: 0.78 }; // taquilla de repuestos
  const yBanda = 0.24, alto = extra => cortes(yBanda, yS - canto, paso, [0.75, 1.5, 2.25, 3, ...extra]), bajo = extra => cortes(yI + canto, yBanda, paso, [0, ...extra]);
  const huE = vE.map(v => ({ u0: v.x0, u1: v.x1, w0: v.y0, w1: v.y1 }));
  huE.push({ u0: hx - h.width / 2, u1: hx + h.width / 2, w0: 0, w1: h.height }, { u0: loc.x - loc.w, u1: loc.x + loc.w, w0: loc.y - loc.h, w1: loc.y + loc.h });
  const flanco = (o, U, a, b, hu, sem) => { const us = cortes(a, b, paso, hu.flatMap(q => [q.u0, q.u1])), ws = hu.flatMap(q => [q.w0, q.w1]); T.usa(MAT.perla, sem); T.rejilla(o, U, EY, us, alto(ws), { huecos: hu }); T.usa(MAT.grafito, sem + 0.5); T.rejilla(o, U, EY, us, bajo(ws), { huecos: hu }); };
  flanco(V(0, 0, W), EX, 0, xF, huE, 21);
  const huB = vB.map(v => ({ u0: -v.x1, u1: -v.x0, w0: v.y0, w1: v.y1 }));
  flanco(V(0, 0, 0), V(-1, 0, 0), -xF, 0, huB, 22);
  const huP = vP.map(v => ({ u0: -v.z1, u1: -v.z0, w0: v.y0, w1: v.y1 }));
  T.usa(MAT.grafito, 23); T.rejilla(V(L, 0, 0), V(0, 0, -1), EY, cortes(-(zc + hw - 0.95), -(zc - hw + 0.95), paso, huP.flatMap(q => [q.u0, q.u1])), cortes(0.3, H + 0.4, paso, huP.flatMap(q => [q.w0, q.w1])), { huecos: huP });
  yield;
  // techo del puente con el hueco de la claraboya
  const pen = V(xF - xP1, -0.04, 0).normalize(), lr = Math.hypot(xF - xP1, 0.04), aT = hw - 2.4 - canto, yTecho = x => yR - 0.04 * (x - xP1) / (xF - xP1);
  T.usa(MAT.perla, 24); T.rejilla(V(xP1, yR, 0), EZ, pen, cortes(zc - aT, zc + aT, paso, [sk.z0, sk.z1]), cortes(0, lr, paso, [sk.x0 - xP1, sk.x1 - xP1]), { huecos: [{ u0: sk.z0, u1: sk.z1, w0: sk.x0 - xP1, w1: sk.x1 - xP1 }], sw: xP1 });

  // hueco con marco, telar y montantes: o + U·u + W·w − N·prof
  function vano(o, U, N, u0, u1, w0, w1, sala, { prof = 0.3, paso: pm = 1.5, marco = 0.1, W: Wv = EY } = {}) {
    const pt = (u, w, d) => o.clone().addScaledVector(U, u).addScaledVector(Wv, w).addScaledVector(N, -d);
    T.usa(MAT.grafitoLiso, 5);
    const c = [pt(u0, w0, 0), pt(u1, w0, 0), pt(u1, w1, 0), pt(u0, w1, 0)], f = [pt(u0, w0, prof), pt(u1, w0, prof), pt(u1, w1, prof), pt(u0, w1, prof)];
    for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; T.cuad(c[j], c[k], f[k], f[j], { nu: k % 2 ? 2 : 6 }); }
    const ej = [U, Wv, N], barra = (ua, ub, wa, wb, d0, d1, b = 0.012) => { const m = pt((ua + ub) / 2, (wa + wb) / 2, (d0 + d1) / 2); T.caja(m.x, m.y, m.z, Math.abs(ub - ua) / 2, Math.abs(wb - wa) / 2, Math.abs(d1 - d0) / 2, b, ej); };
    T.usa(MAT.grafitoLiso, 6);
    barra(u0 - marco, u1 + marco, w1, w1 + marco, -0.05, 0.02); barra(u0 - marco, u1 + marco, w0 - marco, w0, -0.05, 0.02); barra(u0 - marco, u0, w0, w1, -0.05, 0.02); barra(u1, u1 + marco, w0, w1, -0.05, 0.02);
    T.usa(MAT.metal, 7); const n = Math.round((u1 - u0) / pm);
    for (let k = 1; k < n; k++) { const u = u0 + (u1 - u0) * k / n; barra(u - 0.035, u + 0.035, w0, w1, prof - 0.11, prof); }
    cristal(f, N, sala);
    return pt;
  }
  for (const v of vE) { vano(V(0, 0, W), EX, EZ, v.x0, v.x1, v.y0, v.y1, v.room); yield; }
  for (const v of vB) { vano(V(0, 0, 0), V(-1, 0, 0), V(0, 0, -1), -v.x1, -v.x0, v.y0, v.y1, v.room); yield; }
  for (const v of vP) { vano(V(L, 0, 0), V(0, 0, -1), EX, -v.z1, -v.z0, v.y0, v.y1, v.room, { prof: 0.35 }); yield; }
  vano(V(0, yTecho(60), 0), EZ, EY, sk.z0, sk.z1, sk.x0, sk.x1, sk.room || 'puente', { prof: yTecho(60) - (sk.y + 0.46), marco: 0.16, W: EX });
  { // cruceta de la claraboya
    T.usa(MAT.metal, 7); const y = sk.y + 0.5; for (let k = 1; k < 5; k++) T.caja(lerp(sk.x0, sk.x1, k / 5), y, (sk.z0 + sk.z1) / 2, 0.04, 0.05, (sk.z1 - sk.z0) / 2, 0.012);
    luzL(V(sk.x0 - 0.3, yTecho(60), sk.z0 - 0.3), V(sk.x1 + 0.3, yTecho(60), sk.z0 - 0.3), 0.035, EY, '#8a5cff', 1.5); luzL(V(sk.x0 - 0.3, yTecho(60), sk.z1 + 0.3), V(sk.x1 + 0.3, yTecho(60), sk.z1 + 0.3), 0.035, EY, '#8a5cff', 1.5);
  }

  yield;
  // ---------- 2. proa: visera y morro ----------
  T.usa(MAT.perla, 31);
  cuerpo([[L - 0.35, H + 0.62, hw - 2.9, hw - 0.9, H + 0.45, H + 0.02, hw - 1.3, H - 0.12], [L + 1.6, H + 0.4, hw - 4.2, hw - 2.1, H + 0.27, H, hw - 2.8, H - 0.1], [L + 2.9, H + 0.17, hw - 6.6, hw - 5.2, H + 0.1, H - 0.02, hw - 5.7, H - 0.07]], { canto: 0.05, sem: 31, tapas: [false, true], mats: { 4: MAT.grafito } });
  yield;
  // morro largo y afilado, como el de la nave de la cinemática y del viaje por el universo; la cubierta baja para no tapar el ventanal
  const nMorro = T.nv, mo = cuerpo([[L - 0.35, 0.64, hw - 1.6, hw - 0.9, 0.3, -0.5, hw - 3.9, -2.2], [L + 4, 0.38, hw - 2.7, hw - 1.7, 0.03, -0.66, hw - 4.9, -2.16], [L + 8.3, 0.05, hw - 4.5, hw - 3.4, -0.26, -0.84, hw - 6.3, -2.05], [L + 12.4, -0.31, 5.25, 6.25, -0.56, -1.01, 4.1, -1.92],
    [L + 15.8, -0.62, 3.25, 4.05, -0.82, -1.15, 2.55, -1.78], [L + 18.5, -0.88, 1.6, 2.1, -1.02, -1.26, 1.3, -1.65], [L + 20.1, -1.05, 0.66, 0.9, -1.13, -1.32, 0.55, -1.54], [L + 20.7, -1.13, 0.3, 0.42, -1.17, -1.34, 0.26, -1.46]], { canto: 0.1, sem: 41, tapas: [false, true], mats: { 3: MAT.grafito, 4: MAT.grafito, 5: MAT.grafito } }), nMorroFin = T.nv;
  { // cresta central, registros, toberas de maniobra y las líneas de luz de los costados, que siguen hasta la punta
    T.usa(MAT.grafito, 42); const cr = [[L + 0.4, 0.55], [L + 4, 0.5], [L + 8.3, 0.4], [L + 12.4, 0.26]], yt = x => mo.sec(x)[1];
    for (let k = 0; k < cr.length - 1; k++) { const [x0, a0] = cr[k], [x1, a1] = cr[k + 1], y0 = yt(x0) + 0.05, y1 = yt(x1) + 0.05; T.cuad(V(x0, y0, zc + a0), V(x1, y1, zc + a1), V(x1, y1, zc - a1), V(x0, y0, zc - a0), { nu: 4, est: 2 }); for (const s of [-1, 1]) { const p = [V(x0, y0 - 0.07, zc + s * a0), V(x1, y1 - 0.07, zc + s * a1), V(x1, y1, zc + s * a1), V(x0, y0, zc + s * a0)]; s > 0 ? T.cuad(...p) : T.cuad(p[1], p[0], p[3], p[2]); luzL(V(x0, y0, zc + s * (a0 + 0.1)), V(x1, y1, zc + s * (a1 + 0.1)), 0.03, EY, '#8a5cff', 1.3); } }
    for (const s of [-1, 1]) {
      const xs = [L - 0.2, L + 4, L + 8.3, L + 12.4, L + 15.8, L + 18.5]; for (let k = 0; k < xs.length - 1; k++) { const q = x => { const S = mo.sec(x); return V(x, S[4] - 0.2 * (S[4] - S[5]), zc + s * (S[3] + 0.004)); }, p0 = q(xs[k]), p1 = q(xs[k + 1]), n = V(p0.z === p1.z ? 0 : Math.abs(p1.z - p0.z), 0, s * (p1.x - p0.x)).normalize(); luzL(p0, p1, 0.045, n, '#7a4bff', 2); }
      T.usa(MAT.lavanda, 43); T.caja(L + 6.2, yt(L + 6.2) + 0.02, zc + s * 3.9, 0.9, 0.05, 0.6, 0.02); T.usa(MAT.grafitoLiso, 43); T.caja(L + 4.2, yt(L + 4.2) + 0.03, zc + s * 6.2, 0.42, 0.06, 0.42, 0.02); T.caja(L + 9.6, yt(L + 9.6) + 0.02, zc + s * 2.3, 0.55, 0.05, 0.3, 0.02);
      { const x = L + 11, S = mo.sec(x), y = S[1] + 0.06, z = zc + s * (S[2] - 0.75); T.usa(MAT.lavanda, 44); T.caja(x, y, z, 0.42, 0.16, 0.3, 0.06); T.usa(MAT.negro, 44); for (const [a, b] of [[1, 0], [-1, 0], [0, 1]]) T.cil(V(x + a * 0.4, y + 0.03, z + s * b * 0.28), V(x + a * 0.55, y + 0.05, z + s * b * 0.43), 0.05, 0.09, 10); }
    }
  }
  { // sonda de proa y corona de sensores
    const y = -1.29, xs = L + 20.4; T.usa(MAT.metal, 2); T.cil(V(xs, y, zc), V(xs + 1.9, y, zc), 0.12, 0.07, 12); T.cil(V(xs + 1.9, y, zc), V(xs + 6.2, y, zc), 0.035, 0.02, 8); T.usa(MAT.oro, 3); T.bola(V(xs + 1.9, y, zc), 0.15, 14, 8); T.usa(MAT.violeta, 3); T.bola(V(xs + 6.2, y, zc), 0.055, 12, 8);
    const xc = L + 14.2, S = mo.sec(xc), za = S[2], zb = S[3];   // aro de sensores alrededor del morro, uno de cada tres violeta
    for (let k = -3; k <= 3; k++) { T.usa(k % 3 ? MAT.negro : MAT.violeta, 4); T.caja(xc, S[1] + 0.02, zc + za * k / 3.3, 0.34, 0.06, za * 0.1, 0.03); }
    for (const s of [-1, 1]) { T.usa(MAT.negro, 4); T.caja(xc, (S[4] + S[5]) / 2, zc + s * (zb - 0.02), 0.34, (S[4] - S[5]) * 0.3, 0.06, 0.03); }
    solido(caja6(xs - 0.5, y - 0.15, zc - 0.15, xs + 6.2, y + 0.15, zc + 0.15), (x, yy2, z) => Math.max(Math.hypot(yy2 - y, z - zc) - 0.12, xs - 0.5 - x, x - xs - 6.2));
  }

  yield;
  // ---------- 3. lomo: cubierta de grafito, espina, equipos ----------
  T.usa(MAT.grafito, 51);
  cuerpo([[2, yT + 0.16, 2.9, 3.2, yT + 0.06, yT - 0.2, 3, yT - 0.4], [5.6, yT + 0.2, 5.3, 5.6, yT + 0.08, yT - 0.2, 5.4, yT - 0.4], [xP0 - 7.5, yT + 0.2, 5.3, 5.6, yT + 0.08, yT - 0.2, 5.4, yT - 0.4], [xP0 - 0.7, yT + 0.16, 2.5, 2.8, yT + 0.06, yT - 0.2, 2.6, yT - 0.4]], { canto: 0.03, sem: 51 });
  const xE1 = xP0 - 6.2;
  T.usa(MAT.perla, 61);
  cuerpo([[4.4, yT + 0.4, 0.7, 1.3, yT + 0.25, yT - 0.1, 1.3, yT - 0.2], [7.6, yT + 1.65, 1.5, 2.65, yT + 0.85, yT - 0.1, 2.65, yT - 0.2], [xE1 - 6, yT + 1.65, 1.5, 2.65, yT + 0.85, yT - 0.1, 2.65, yT - 0.2], [xE1, yT + 0.55, 0.8, 1.6, yT + 0.32, yT - 0.1, 1.6, yT - 0.2]], { canto: 0.07, sem: 61, tapas: [true, true] });
  const nPielFin = T.nv; yield;
  const yD = yT + 0.2, yE = yT + 1.65; // cubierta de grafito · cima de la espina
  solido(caja6(8, yT, zc - 5.3, xE1 - 6, yD + 0.42, zc + 5.3), (x, y, z) => { const s = Math.abs(z - zc); return Math.max(y - yD - 0.36, 3 - s, s - 4.9, 8.4 - x, x - xE1 + 6.6, yT - y); });
  for (const s of [-1, 1]) { yield; // conductos y cajas a los lados de la espina
    T.usa(MAT.metal, 71); const rr = (z, r, m, k) => { T.usa(m, 71, k); T.cil(V(8.6, yD + r + 0.03, zc + s * z), V(xE1 - 6.9, yD + r + 0.03, zc + s * z), r, r, sg(12)); };
    rr(3.05, 0.13, MAT.metal, 1); rr(3.36, 0.09, MAT.violeta, 1); rr(3.6, 0.09, MAT.metal, 0.7);
    for (let x = 9.5; x < xE1 - 7.4; x += 3) { T.usa(MAT.grafitoLiso, 3, 0.8); T.caja(x, yD + 0.16, zc + s * 3.32, 0.09, 0.17, 0.42, 0.02); }
    for (let x = 9.2; x < xE1 - 8; ) {
      const lx = rnd(0.5, 1.9), z = 4.35; if (al() < 0.16) { x += lx; continue; }
      const m = [MAT.perlaLisa, MAT.grafitoLiso, MAT.lavanda, MAT.radiador, MAT.metal][Math.floor(al() * 5)], hy = rnd(0.07, 0.19), hz = rnd(0.28, 0.5);
      T.usa(m, 5 + x, rnd(0.8, 1.05)); T.caja(x + lx / 2, yD + hy, zc + s * z, lx / 2 - 0.06, hy, hz, 0.025);
      if (al() < 0.5) { T.usa(MAT.metal, 3); T.cil(V(x + lx * 0.3, yD + hy * 2, zc + s * (z - 0.1)), V(x + lx * 0.3, yD + hy * 2 + 0.05, zc + s * (z - 0.1)), 0.11, 0.1, 12); }
      if (al() < 0.4) { T.usa(MAT.grafitoLiso, 3); T.caja(x + lx * 0.7, yD + hy * 2 + 0.03, zc + s * (z + 0.08), 0.14, 0.035, 0.12, 0.012); }
      x += lx + rnd(0, 0.25);
    }
    luzL(V(8.4, yT + 0.62, zc + s * 2.66), V(xE1 - 6.4, yT + 0.62, zc + s * 2.66), 0.045, V(0, 0, s), '#7a4bff', 2.1);
    luzL(V(5.8, yD, zc + s * 5.05), V(xP0 - 7.7, yD, zc + s * 5.05), 0.03, EY, '#8a5cff', 1.2);
  }
  for (let x = 10; x < xE1 - 8; x += 4.1) { // cima de la espina: escotillas, rejillas y respiraderos
    const k = Math.floor(al() * 3);
    if (k === 0) { T.usa(MAT.grafitoLiso, 4); T.cil(V(x, yE - 0.02, zc), V(x, yE + 0.08, zc), 0.62, 0.58, sg(28)); T.usa(MAT.metal, 4); T.cil(V(x, yE + 0.07, zc), V(x, yE + 0.12, zc), 0.4, 0.38, sg(24)); T.cil(V(x - 0.25, yE + 0.16, zc), V(x + 0.25, yE + 0.16, zc), 0.02, 0.02, 8); }
    else if (k === 1) { T.usa(MAT.radiador, 5); T.caja(x, yE + 0.06, zc, 0.95, 0.08, 0.95, 0.03); }
    else { T.usa(MAT.lavanda, 6); T.caja(x - 0.4, yE + 0.1, zc - 0.4, 0.45, 0.12, 0.4, 0.03); T.usa(MAT.grafitoLiso, 6); T.caja(x + 0.6, yE + 0.07, zc + 0.35, 0.35, 0.09, 0.5, 0.03); T.usa(MAT.oro, 6); T.bola(V(x + 0.55, yE + 0.22, zc - 0.5), 0.24, 16, 10); }
  }
  for (const [dx, dz, al2] of [[-7.4, 0.5, 4.2], [-8.1, -0.6, 3.1], [-8.9, 0.1, 2.3]]) { T.usa(MAT.metal, 8); const x = xE1 + dx + 0.8; T.cil(V(x, yE - 0.1, zc + dz), V(x, yE + 0.5, zc + dz), 0.06, 0.045, 8); T.cil(V(x, yE + 0.5, zc + dz), V(x, yE + al2, zc + dz), 0.02, 0.008, 6); }

  yield;
  // mástil de sensores (junto al final de la espina), con la cuna del módulo MS-4 mirando a estribor
  const mx = hx + 1.6, my0 = yT + 0.15, ms = V(mx, my0 + 2.15, zc + 0.46);
  {
    T.usa(MAT.grafitoLiso, 81); T.caja(mx, my0 + 0.12, zc, 0.62, 0.16, 0.62, 0.05); T.usa(MAT.perlaLisa, 81); T.cil(V(mx, my0 + 0.2, zc), V(mx, my0 + 3.6, zc), 0.17, 0.12, sg(18));
    for (const a of [0.6, 2.7, 4.8]) { T.usa(MAT.metal, 82); T.cil(V(mx + Math.cos(a) * 0.52, my0 + 0.2, zc + Math.sin(a) * 0.52), V(mx + Math.cos(a) * 0.12, my0 + 1.5, zc + Math.sin(a) * 0.12), 0.028, 0.028, 8); }
    T.usa(MAT.grafitoLiso, 83); T.caja(mx, ms.y, zc + 0.24, 0.36, 0.29, 0.1, 0.03); T.caja(mx, ms.y, zc + 0.4, 0.3, 0.22, 0.05, 0.02);
    T.usa(MAT.asidero, 83); for (const s of [-1, 1]) T.caja(mx + s * 0.33, ms.y, zc + 0.44, 0.03, 0.2, 0.05, 0.012);
    T.usa(MAT.perlaLisa, 84); T.caja(mx, my0 + 3.1, zc, 0.5, 0.07, 0.12, 0.02); T.usa(MAT.negro, 84); T.bola(V(mx + 0.42, my0 + 3.32, zc), 0.17, 16, 10); T.usa(MAT.metal, 84); T.cil(V(mx - 0.4, my0 + 3.1, zc), V(mx - 0.4, my0 + 3.9, zc), 0.03, 0.015, 8); T.cil(V(mx, my0 + 3.6, zc), V(mx, my0 + 4.7, zc), 0.02, 0.008, 6);
    solido(caja6(mx - 0.6, my0, zc - 0.6, mx + 0.6, my0 + 3.8, zc + 0.6), (x, y, z) => Math.min(Math.max(Math.hypot(x - mx, z - zc) - 0.17, my0 - y, y - my0 - 3.7), Math.max(Math.abs(x - mx) - 0.36, Math.abs(y - ms.y) - 0.29, Math.abs(z - zc - 0.2) - 0.26)));
    halos.push({ p: V(mx, my0 + 4.72, zc), c: '#a57bff', k: 2.6, r: 0.55, modo: 2, fase: 0.1 });
  }

  yield;
  // antena parabólica orientable
  const dx = xE1 - 11.5, py = yE + 1.15; let disco = null;
  T.usa(MAT.grafitoLiso, 85); T.cil(V(dx, yE - 0.05, zc), V(dx, yE + 0.25, zc), 0.75, 0.6, sg(28)); T.usa(MAT.perlaLisa, 85); T.cil(V(dx, yE + 0.2, zc), V(dx, py, zc), 0.24, 0.17, sg(16));
  const TD = new Taller();
  {
    const R = 2.05, f = 1.15, n = sg(12), ex = [], inn = []; for (let k = 0; k <= n; k++) { const r = R * k / n; ex.push([r * r / (4 * f) - 0.03, Math.max(r, 1e-3)]); inn.unshift([r * r / (4 * f) + 0.012, Math.max(r, 1e-3)]); }
    // el plato mira a +X: por detrás (perfil hacia +x) grafito, por delante perla
    TD.usa(MAT.grafitoLiso, 1); TD.torno(ex.slice().map(([x, r]) => [x, r]).reverse().map(([x, r]) => [x, r]).reverse(), 0, 0, sg(56), { suave: 0.5 });
    TD.usa(MAT.perla, 2); TD.torno(inn, 0, 0, sg(56), { suave: 0.5, est: 0 });
    TD.usa(MAT.metal, 3); TD.torno([[R * R / (4 * f) - 0.03, R], [R * R / (4 * f) + 0.0, R + 0.03], [R * R / (4 * f) + 0.012, R]], 0, 0, sg(56));
    for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + 0.5; TD.cil(V(0.35, Math.cos(a) * 1.25, Math.sin(a) * 1.25), V(f + 0.1, 0, 0), 0.02, 0.016, 6); }
    TD.cil(V(f, 0, 0), V(f + 0.28, 0, 0), 0.12, 0.09, 14); TD.usa(MAT.grafitoLiso, 4); TD.caja(-0.22, 0, 0, 0.24, 0.24, 0.3, 0.05);
    solido(caja6(dx - 2.1, py - 2.1, zc - 2.1, dx + 2.1, py + 2.1, zc + 2.1), (x, y, z) => Math.hypot(x - dx, y - py - 0.2, z - zc) - 1.95);
  }

  yield;
  // ---------- 4. quilla, bodega y depósitos ventrales ----------
  const nPanza = T.nv;
  T.usa(MAT.grafito, 91);
  cuerpo([[7, yB + 0.1, 3.8, 4.2, yB - 0.1, yB - 0.35, 3.4, yB - 0.6], [11, yB + 0.1, 4, 4.5, yB - 0.1, yB - 0.8, 3.6, yB - 1.15], [xP0 - 4, yB + 0.1, 4, 4.5, yB - 0.1, yB - 0.8, 3.6, yB - 1.15], [xP0 + 5, yB + 0.1, 2.4, 2.9, yB - 0.05, yB - 0.25, 2, yB - 0.45]], { canto: 0.06, sem: 91, mats: { 4: MAT.perla } });
  for (const s of [-1, 1]) for (const [x0, x1, m] of [[14, 25.5, MAT.oro], [27.5, 39, MAT.plata]]) {
    const y = yB - 0.78, z = zc + s * 6.25, r = 0.92; T.usa(m, 95 + x0); T.torno([[x0, 0.02], [x0 + 0.12, 0.42], [x0 + 0.42, 0.75], [x0 + 0.9, r], [x1 - 0.9, r], [x1 - 0.42, 0.75], [x1 - 0.12, 0.42], [x1, 0.02]].map(([x, q]) => [x, q]), y, z, sg(28), { suave: 0.6 });
    T.usa(MAT.grafitoLiso, 96); for (const q of [0.2, 0.5, 0.8]) { const x = lerp(x0, x1, q); T.torno([[x - 0.09, r + 0.02], [x - 0.09, r + 0.05], [x + 0.09, r + 0.05], [x + 0.09, r + 0.02]], y, z, sg(28)); T.caja(x, y + 0.75, z, 0.08, 0.35, 0.3, 0.02); }
    solido(caja6(x0, y - r, z - r, x1, y + r, z + r), (x, yy2, zz) => { const c = clamp(x, x0 + r, x1 - r); return Math.hypot(x - c, yy2 - y, zz - z) - r; });
  }
  luzL(V(12, yB - 0.35, zc + 4.53), V(xP0 - 5, yB - 0.35, zc + 4.53), 0.035, EZ, '#7a4bff', 1.5); luzL(V(12, yB - 0.35, zc - 4.53), V(xP0 - 5, yB - 0.35, zc - 4.53), 0.035, V(0, 0, -1), '#7a4bff', 1.5);

  yield;
  { // domo oscuro de sensores, por delante de la lanzadera
    const x = L - 1.4, y = yB + 0.09; T.con(new THREE.Matrix4().makeTranslation(x, y, zc).multiply(new THREE.Matrix4().makeScale(1.5, 0.66, 1)), () => { T.usa(MAT.grafitoLiso, 97); T.cil(V(0, 0.05, 0), V(0, -0.16, 0), 1.0, 0.95, sg(36)); T.usa({ ...MAT.negro, r: 0.1, m: 0.4 }, 97); T.bola(V(0, -0.1, 0), 0.86, sg(36), sg(20)); });
    solido(caja6(x - 1.5, y - 0.7, zc - 1, x + 1.5, y, zc + 1), (X, Y, Z) => (Math.hypot((X - x) / 1.5, (Y - y + 0.066) / 0.66, Z - zc) - 0.88) * 0.66);
  }
  yield; const lib = yield* ponLibelula({ T, MAT, luzQ, luzL, solido, sg, baja }, { x: L - 6.4, y: yB - 1.62, z: zc, panza: yB }), nPanzaFin = T.nv;

  yield;
  // ---------- 5. popa: motores alineados con las toberas de la sala de máquinas ----------
  const ye = H / 2, motores = [{ z: zc - 7, r: 2.1, x: -5.6, l: 5.6, R: 2.45, g: 0.95 }, { z: zc + 7, r: 2.1, x: -5.6, l: 5.6, R: 2.45, g: 0.95 }, { z: zc, r: 2.35, x: -7, l: 8.2, R: 3.25, g: 1.25 }];
  T.usa(MAT.grafito, 101); T.caja(-5.6, ye - 0.2, zc, 0.55, 2.1, 7.6, 0.2);
  for (const e of motores) { yield;
    const n = sg(56), x0 = 1.2, xb = e.x - 3; T.usa(MAT.perla, 102 + e.z);
    T.torno([[e.x - 0.4, e.r * 0.82], [e.x - 0.25, e.r], [x0, e.r]].map(([x, r]) => [x, r]), ye, e.z, n, { rRef: e.r });
    T.usa(MAT.grafitoLiso, 103); for (const q of [e.x + 0.7, e.x + 2.2]) T.torno([[q - 0.14, e.r], [q - 0.14, e.r + 0.09], [q + 0.14, e.r + 0.09], [q + 0.14, e.r]], ye, e.z, n);
    T.usa(MAT.acero, 104); T.torno([[xb, e.g + 0.25], [xb + 0.25, e.g + 0.5], [e.x - 1.3, e.r * 0.62], [e.x - 0.6, e.r * 0.78], [e.x - 0.4, e.r * 0.82]], ye, e.z, n, { rRef: 1.6 });
    T.usa(MAT.metal, 105); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU, c = Math.cos(a), s = Math.sin(a); T.cil(V(xb + 0.35, ye + c * (e.g + 0.52), e.z + s * (e.g + 0.52)), V(e.x - 0.5, ye + c * e.r * 0.86, e.z + s * e.r * 0.86), 0.06, 0.05, 7); }
    // campana: por fuera con canales; por dentro, oscura con degradado encendido
    const fr = t => e.g + (e.R - e.g) * Math.pow(Math.sin(t * Math.PI / 2), 0.86), m = sg(16), ext = [], inn = [];
    for (let k = 0; k <= m; k++) { const t = 1 - k / m; ext.push([xb - e.l * t * 0.98, fr(t) + 0.06]); inn.push([xb - e.l * (1 - t) * 0.98, fr(1 - t)]); }
    T.usa(MAT.tobera, 106); T.torno(ext, ye, e.z, n, { rRef: e.R * 0.7, suave: 0.6 }); T.usa(MAT.negro, 107); T.torno(inn, ye, e.z, n, { suave: 0.6 });
    T.usa(MAT.metal, 108); T.torno([[xb - e.l * 0.98, e.R], [xb - e.l * 0.98 - 0.05, e.R + 0.05], [xb - e.l * 0.98 + 0.12, e.R + 0.13], [xb - e.l * 0.98 + 0.2, e.R + 0.05]], ye, e.z, n); for (const q of [0.35, 0.62]) { const r = fr(q) + 0.05, x = xb - e.l * q; T.torno([[x - 0.06, r], [x - 0.05, r + 0.09], [x + 0.05, r + 0.09], [x + 0.06, r]], ye, e.z, n); }
    yield; const cN = lin(tono('#8d5bff')), cB = lin(tono('#cfe0ff')), cG = pin ? cB.map(v => v * 1.25 / Math.max(...cB)) : [0.72, 0.66, 1.25], nn = sg(40); // brillo interior
    for (let j = 0; j < 7; j++) { const t0 = j / 7 * 0.82, t1 = (j + 1) / 7 * 0.82; for (let k = 0; k < nn; k++) { const a0 = k / nn * TAU, a1 = (k + 1) / nn * TAU, p = (t, a) => { const r = fr(t) - 0.015; return V(xb - e.l * t * 0.98, ye + Math.cos(a) * r, e.z + Math.sin(a) * r); }, q = t => { const f = Math.pow(1 - t / 0.82, 2.2); return [0, 1, 2].map(i => (cN[i] * 0.9 + cB[i] * 0.9 * f * f) * f * 1.25); };
      const pts = [p(t0, a0), p(t0, a1), p(t1, a1), p(t1, a0)], cs = [q(t0), q(t0), q(t1), q(t1)]; pts.forEach((v, i) => { E.p.push(v.x, v.y, v.z); E.c.push(...cs[i], 1); }); E.i.push(E.nv, E.nv + 1, E.nv + 2, E.nv, E.nv + 2, E.nv + 3); E.nv += 4; } }
    for (let k = 0; k < nn; k++) { const a0 = k / nn * TAU, a1 = (k + 1) / nn * TAU, x = xb - 0.05; [[x, ye, e.z], [x, ye + Math.cos(a1) * e.g, e.z + Math.sin(a1) * e.g], [x, ye + Math.cos(a0) * e.g, e.z + Math.sin(a0) * e.g]].forEach((v, i) => { E.p.push(...v); const f = i ? 1.3 : 3.2; E.c.push(cG[0] * f, cG[1] * f, cG[2] * f, 1); }); E.i.push(E.nv, E.nv + 1, E.nv + 2); E.nv += 3; }
    const x1 = xb - e.l; solido(caja6(x1, ye - e.R - 0.1, e.z - e.R - 0.1, x0, ye + e.R + 0.1, e.z + e.R + 0.1), (x, y, z) => { const r = Math.hypot(y - ye, z - e.z), t = clamp((xb - x) / e.l, 0, 1), R = x > e.x - 0.4 ? e.r + 0.05 : x > xb ? lerp(e.g + 0.45, e.r * 0.84, (x - xb) / (e.x - 0.4 - xb)) : fr(t) + 0.1; return Math.max((r - R) * 0.86, x1 - x, x - x0); });
  }
  for (const s of [-1, 1]) { yield; // depósitos esféricos con aislante dorado y tuberías
    for (const y of [ye + 2.25, ye - 2.35]) { T.usa(MAT.oro, 111 + y); T.bola(V(-6.7, y, zc + s * 3.6), 1.12, sg(28), sg(18)); solido(caja6(-7.9, y - 1.2, zc + s * 3.6 - 1.2, -5.5, y + 1.2, zc + s * 3.6 + 1.2), (x, yy2, z) => Math.hypot(x + 6.7, yy2 - y, z - zc - s * 3.6) - 1.12); T.usa(MAT.metal, 112); T.torno([[-6.78, 1.13], [-6.78, 1.17], [-6.62, 1.17], [-6.62, 1.13]], y, zc + s * 3.6, sg(28)); }
    T.usa(MAT.metal, 113); T.tubo([V(-6.7, ye + 1.2, zc + s * 3.6), V(-6.7, ye - 1.3, zc + s * 3.6)], 0.13, 8); T.tubo([V(-7.6, ye + 0.6, zc + s * 3.4), V(-8.1, ye + 0.5, zc + s * 2.4), V(-9, ye + 0.4, zc + s * 1.9)], 0.1, 8);
  }

  yield;
  // aletas radiador: dos arriba y dos abajo, con franjas violeta (como en el modelo del vuelo)
  for (const s of [-1, 1]) for (const [an, S, y0, xr0, xr1, xt0, xt1] of [[35, 12.6, 2.2, -4.4, 6, -11, -4.6], [-33, 9.4, 0.6, -3.6, 5, -8.6, -3.6]]) {
    const a = an * Math.PI / 180, D = V(0, Math.sin(a), s * Math.cos(a)), N = V(0, Math.cos(a), -s * Math.sin(a)), o = V(0, y0, zc + s * 7.8), esp = 0.11;
    const pt = (x, b, n) => V(x, 0, 0).add(o).addScaledVector(D, b).addScaledVector(N, n), bx = (b, k) => lerp(k ? xr1 : xr0, k ? xt1 : xt0, b / S), nb = Math.max(4, Math.round(S / paso)), nx = 6;
    T.usa(MAT.radiador, 121 + s + an);
    for (const c of [1, -1]) { const base = T.nv, n = N.clone().multiplyScalar(c); for (let j = 0; j <= nb; j++) for (let i = 0; i <= nx; i++) { const b = S * j / nb, x = lerp(bx(b, 0), bx(b, 1), i / nx), p = pt(x, b, c * esp); T.v(p.x, p.y, p.z, n.x, n.y, n.z, b, x); } for (let j = 0; j < nb; j++) for (let i = 0; i < nx; i++) { const k = base + j * (nx + 1) + i, inv = (c > 0) === (s > 0); inv ? T.q(k, k + nx + 1, k + nx + 2, k + 1) : T.q(k, k + 1, k + nx + 2, k + nx + 1); } }
    T.usa(MAT.perlaLisa, 122); T.cil(pt(xr1, 0, 0), pt(xt1, S, 0), 0.2, 0.15, sg(12)); T.cil(pt(xr0, 0, 0), pt(xt0, S, 0), 0.15, 0.12, sg(12)); T.cil(pt(xt0 - 0.15, S, 0), pt(xt1 + 0.15, S, 0), 0.17, 0.17, sg(12)); for (const q of [0.36, 0.68]) { T.usa(MAT.metal, 123); T.cil(pt(bx(S * q, 0), S * q, 0), pt(bx(S * q, 1), S * q, 0), 0.14, 0.14, sg(10)); }
    for (let k = 0; k < 6; k++) for (const c of [1, -1]) { const u = 0.13 + k * 0.148, p0 = pt(lerp(bx(4.3, 0), bx(4.3, 1), u), 4.3, c * esp), p1 = pt(lerp(bx(S - 0.5, 0), bx(S - 0.5, 1), u), S - 0.5, c * esp); luzL(p0, p1, 0.1, N.clone().multiplyScalar(c), '#5b2fe0', 1.25); }
    const tp = pt((xt0 + xt1) / 2, S + 0.25, 0); T.usa(MAT.grafitoLiso, 124); T.caja(tp.x, tp.y, tp.z, 0.4, 0.14, 0.14, 0.04); halos.push({ p: pt(xt0 - 0.25, S, 0), c: s < 0 ? '#ff3a2e' : '#39ff9a', k: 1.5, r: 0.45 });
    const c0 = pt(xr0, 0, 0), c1 = pt(xr1, 0, 0), c2 = pt(xt0, S, 0), c3 = pt(xt1, S, 0), mn = V(1e9, 1e9, 1e9), mxx = V(-1e9, -1e9, -1e9); for (const q of [c0, c1, c2, c3]) { mn.min(q); mxx.max(q); }
    const kA = (xt0 - xr0) / S, kB = (xt1 - xr1) / S, qA = 1 / Math.hypot(1, kA), qB = 1 / Math.hypot(1, kB);
    solido(caja6(mn.x - 0.2, mn.y - 0.2, mn.z - 0.2, mxx.x + 0.2, mxx.y + 0.2, mxx.z + 0.2), (x, y, z) => { const yy2 = y - o.y, zz = z - o.z, b = yy2 * D.y + zz * D.z, c = yy2 * N.y + zz * N.z; return Math.max(Math.abs(c) - 0.13, -b, b - S - 0.1, (xr0 + kA * b - x) * qA - 0.1, (x - xr1 - kB * b) * qB - 0.1); });
  }

  yield;
  { // deriva: la aleta vertical de popa, con el estrobo blanco en lo alto
    const A = [0.9, yT + 0.05], B = [8.3, yT + 1.55], C = [5.2, yT + 3.9], D = [3.3, yT + 3.9], q = ([x, y], n = 0) => V(x, y, zc + n), al1 = y => lerp(0.17, 0.09, (y - yT) / 3.9);
    T.usa(MAT.grafito, 126); for (const s of [1, -1]) { const v = [A, B, C, D].map(k => q(k, s * al1(k[1]))); s > 0 ? T.cuad(...v, { nu: 6, nw: 4 }) : T.cuad(v[1], v[0], v[3], v[2], { nu: 6, nw: 4 }); }
    T.usa(MAT.perlaLisa, 127); T.cil(q(B), q(C), 0.19, 0.13, sg(12)); T.cil(q(A), q(D), 0.18, 0.12, sg(12)); T.cil(q(D), q(C), 0.13, 0.13, sg(12)); T.usa(MAT.grafitoLiso, 127); T.caja(4.1, yT + 4.05, zc, 0.34, 0.1, 0.11, 0.03);
    for (const s of [1, -1]) for (const [k, a] of [[0.1, 1.5], [0.42, 1.1]]) { const f = t => V(lerp(B[0], C[0], t) - 0.55 - k * 3.4, lerp(B[1], C[1], t), 0), g = t => { const v = f(t); v.z = zc + s * (al1(v.y) + 0.003); return v; }; luzL(g(k ? 0.14 : 0), g(0.9), 0.05, V(0, 0, s), '#7a4bff', a); }
    const n1 = [C[1] - B[1], B[0] - C[0]], n2 = [A[1] - D[1], D[0] - A[0]], l1 = Math.hypot(...n1), l2 = Math.hypot(...n2);
    solido(caja6(A[0] - 0.2, yT, zc - 0.25, B[0] + 0.2, C[1] + 0.25, zc + 0.25), (x, y, z) => Math.max(Math.abs(z - zc) - 0.17, y - C[1] - 0.13, ((x - B[0]) * n1[0] + (y - B[1]) * n1[1]) / l1 - 0.15, ((x - A[0]) * n2[0] + (y - A[1]) * n2[1]) / l2 - 0.15));
    halos.push({ p: V(4.1, yT + 4.22, zc), c: '#ffffff', k: 4, r: 1.1, modo: 1, fase: 0 });
  }

  yield;
  // ---------- 6. aro de salto (fijo durante los paseos), unido por cuatro brazos ----------
  const an = { x: 9.6, y: 1.3, R: 20.4, r: 1.05, a: 1.75 };
  {
    const { x, y, R, r, a } = an, c = 0.45, n = sg(160); T.usa(MAT.perla, 131);
    T.torno([[x - a, R - r + c], [x - a, R + r - c], [x - a + c, R + r], [x + a - c, R + r], [x + a, R + r - c], [x + a, R - r + c], [x + a - c, R - r], [x - a + c, R - r], [x - a, R - r + c]], y, zc, n, { rRef: R, suave: 0.95 });
    for (let k = 0; k < 24; k++) { if (k % 8 === 0) yield; // bobinas: abrazaderas de grafito y junta encendida
      const a0 = (k + 0.5) / 24 * TAU, M = new THREE.Matrix4().makeTranslation(x, y, zc).multiply(new THREE.Matrix4().makeRotationX(a0)); T.con(M, () => { T.usa(MAT.grafitoLiso, 132, k % 2 ? 1 : 0.85); T.caja(0, R, 0, a + 0.09, r + 0.09, 0.26, 0.08); T.usa(MAT.metal, 133); T.caja(0, R + r + 0.12, 0, 0.7, 0.05, 0.13, 0.03); T.caja(a + 0.1, R, 0, 0.04, 0.55, 0.1, 0.02); });
      const M2 = new THREE.Matrix4().makeTranslation(x, y, zc).multiply(new THREE.Matrix4().makeRotationX(a0 + TAU / 48)); T.con(M2, () => { // equipos del tramo: canal exterior, cajas laterales y conducto interior
        T.usa(MAT.grafito, 137 + k); T.caja(0, R + r + 0.01, 0, 0.62, 0.05, 1.7, 0.04); const q = rng(k * 77 + 5); for (const c1 of [-1, 1]) { T.usa(q() < 0.5 ? MAT.lavanda : MAT.grafitoLiso, 138, 0.95); T.caja(c1 * (a + 0.03), R + (q() - 0.5) * 0.5, (q() - 0.5) * 1.8, 0.05, 0.16 + q() * 0.2, 0.3 + q() * 0.6, 0.03); if (q() < 0.6) { T.usa(MAT.metal, 139); T.caja(c1 * (a + 0.03), R + (q() - 0.5), (q() - 0.5) * 2.6, 0.06, 0.09, 0.16, 0.02); } }
        T.usa(MAT.metal, 139); T.caja(0.62, R - r - 0.06, 0, 0.09, 0.08, 2.35, 0.03); T.caja(-0.62, R - r - 0.06, 0, 0.09, 0.08, 2.35, 0.03); });
      const f = V(), w = (xx, rr, da) => V(xx, y + Math.cos(a0 + da) * rr, zc + Math.sin(a0 + da) * rr);
      for (const d of [-0.031, 0.031]) { luzQ(w(x - a - 0.012, R - 0.6, d), w(x - a - 0.012, R + 0.6, d), w(x - a - 0.012, R + 0.6, d * 1.25), w(x - a - 0.012, R - 0.6, d * 1.25), '#7f4dff', 1.7, 2 + k / 24); luzQ(w(x + a + 0.012, R - 0.6, d), w(x + a + 0.012, R + 0.6, d), w(x + a + 0.012, R + 0.6, d * 1.25), w(x + a + 0.012, R - 0.6, d * 1.25), '#7f4dff', 1.7, 2 + k / 24); }
    }
    for (let k = 0; k < n; k++) { const a0 = k / n * TAU, a1 = (k + 1) / n * TAU, q = (xx, aa) => V(xx, y + Math.cos(aa) * (R - r - 0.012), zc + Math.sin(aa) * (R - r - 0.012)); luzQ(q(x - 0.09, a0), q(x - 0.09, a1), q(x + 0.09, a1), q(x + 0.09, a0), '#8a5cff', 1.15, 2 + ((k / n) % 1) * 0.999); }
    yield; for (let k = 0; k < 4; k++) { // brazos en aspa
      const b = Math.PI / 4 + k * Math.PI / 2, c0 = Math.cos(b), s0 = Math.sin(b), p = (rr, xx = 0, t = 0) => V(x + xx, y + c0 * rr - s0 * t, zc + s0 * rr + c0 * t); T.usa(MAT.perla, 134 + k); const M = new THREE.Matrix4().makeTranslation(x, y, zc).multiply(new THREE.Matrix4().makeRotationX(b));
      T.con(M, () => { T.caja(0, 12.4, 0, 0.8, 6.9, 0.4, 0.16); T.usa(MAT.grafitoLiso, 135); T.caja(0, 18.75, 0, 1.2, 0.8, 0.7, 0.22); T.caja(0, 5.75, 0, 1.25, 1.15, 0.78, 0.28); T.caja(0, 12.2, 0, 0.95, 0.35, 0.52, 0.1); T.usa(MAT.metal, 136); for (const q of [-1, 1]) { T.cil(V(q * 1.05, 5.8, 0), V(q * 1.05, 18.6, 0), 0.085, 0.085, 8); for (let j = 0; j < 5; j++) T.caja(q * 0.98, 7.8 + j * 2.2, 0, 0.16, 0.09, 0.14, 0.03); } });
      for (const [a0, a1] of [[7.2, 11.7], [12.7, 17.7]]) { luzL(p(a0, 0.0, 0.4), p(a1, 0.0, 0.4), 0.05, V(0, -s0, c0), '#8a5cff', 1.4); luzL(p(a0, 0.0, -0.4), p(a1, 0.0, -0.4), 0.05, V(0, s0, -c0), '#8a5cff', 1.4); }
      const A = p(4), B = p(R - 1); solido(caja6(Math.min(A.x, B.x) - 1.3, Math.min(A.y, B.y) - 0.9, Math.min(A.z, B.z) - 0.9, x + 1.3, Math.max(A.y, B.y) + 0.9, Math.max(A.z, B.z) + 0.9), (X, Y, Z) => { const dy = Y - y, dz = Z - zc, rr = dy * c0 + dz * s0, t = -dy * s0 + dz * c0; return Math.max(Math.abs(X - x) - 1.15, Math.abs(t) - 0.5, 4 - rr, rr - R + 1); });
    }
    solido(caja6(x - a, y - R - r, zc - R - r, x + a, y + R + r, zc + R + r), (X, Y, Z) => { const q0 = Math.abs(X - x) - a - 0.05, q1 = Math.abs(Math.hypot(Y - y, Z - zc) - R) - r - 0.05; return Math.hypot(Math.max(q0, 0), Math.max(q1, 0)) + Math.min(Math.max(q0, q1), 0); });
    for (const [a0, c, modo] of [[0, '#ffffff', 1], [Math.PI, '#ffffff', 1], [Math.PI / 2, '#39ff9a', 0], [-Math.PI / 2, '#ff3a2e', 0]]) halos.push({ p: V(x, y + Math.cos(a0) * (R + r + 0.25), zc + Math.sin(a0) * (R + r + 0.25)), c, k: modo ? 4 : 1.7, r: modo ? 1.3 : 0.7, modo, fase: 0.25 });
  }

  yield;
  // ---------- 7. detalles de los flancos, RCS y luces ----------
  for (const [z, s, U] of [[W, 1, EX], [0, -1, V(-1, 0, 0)]]) {
    const n = V(0, 0, s), cortesX = [[2, xF - 0.4]], y = 0.24, ocupado = s > 0 ? [[hx - 1.6, loc.x + 1.05]] : [];
    let x = cortesX[0][0]; for (const [a, b] of [...ocupado, [xF - 0.4, 1e9]]) { luzL(V(x, y, z), V(Math.min(a, xF - 0.4), y, z), 0.05, n, '#7a4bff', 2.2); x = b; }
    luzL(V(2, H + 0.3, z), V(xF - 0.4, H + 0.3, z), 0.022, n, '#b89cf0', 0.8);
  }
  for (const s of [-1, 1]) for (const x of [20, xP0 + 2.4]) { // bloques de maniobra en el hombro
    const y = yS + 0.45, z = zc + s * (hw - 1.55), g = new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationX(s * 0.36)); T.con(g, () => { T.usa(MAT.lavanda, 141); T.caja(0, 0.1, 0, 0.55, 0.26, 0.42, 0.08); T.usa(MAT.grafitoLiso, 141); T.caja(0, 0.02, 0, 0.57, 0.07, 0.44, 0.03); T.usa(MAT.asidero, 141); T.caja(0, 0.3, 0, 0.4, 0.075, 0.435, 0.02); T.usa(MAT.tobera, 142); for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 0, s]]) { const d = V(a, 0.25, c).normalize(), o = V(a * 0.5, 0.16, c * 0.36); T.cil(o, o.clone().addScaledVector(d, 0.26), 0.05, 0.13, 14, false); T.cil(o.clone().addScaledVector(d, 0.26), o.clone().addScaledVector(d, 0.02), 0.12, 0.04, 14, false); } T.cil(V(0, 0.34, 0), V(0, 0.6, 0), 0.05, 0.13, 14, false); T.cil(V(0, 0.6, 0), V(0, 0.36, 0), 0.12, 0.04, 14, false); });
    solido(caja6(x - 0.6, y - 0.3, z - 0.6, x + 0.6, y + 0.45, z + 0.6), (X, Y, Z) => Math.max(Math.abs(X - x) - 0.55, Math.abs(Y - y - 0.05) - 0.34, Math.abs(Z - z) - 0.5));
  }
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { // radiadores planos en los hombros
    const x = 23.4 + k * 3.95, A = V(x, yT, zc + s * (hw - 3.8)), Bq = V(x, yS, zc + s * hw), D = V().subVectors(Bq, A), l = D.length(); D.divideScalar(l); const N = s > 0 ? V().crossVectors(D, EX) : V().crossVectors(EX, D), c = A.clone().addScaledVector(D, l * 0.52).addScaledVector(N, 0.045), ej = s > 0 ? [EX, N, D.clone().negate()] : [EX, N, D.clone().negate()];
    if (ej[0].clone().cross(ej[1]).dot(ej[2]) < 0) ej[2].negate();
    T.usa(MAT.grafitoLiso, 145); T.caja(c.x, c.y, c.z, 1.78, 0.05, l * 0.36, 0.02, ej); T.usa(MAT.radiador, 146 + k); const o = c.clone().addScaledVector(N, 0.055), Z = D.clone().multiplyScalar(l * 0.33); const q = (u, w) => o.clone().addScaledVector(EX, u).addScaledVector(Z, w);
    s > 0 ? T.cuad(q(-1.68, 1), q(1.68, 1), q(1.68, -1), q(-1.68, -1), { nu: 3, nw: 2 }) : T.cuad(q(1.68, 1), q(-1.68, 1), q(-1.68, -1), q(1.68, -1), { nu: 3, nw: 2 });
    T.usa(MAT.metal, 147); T.caja(...o.clone().addScaledVector(D, -l * 0.34).toArray(), 1.6, 0.035, 0.05, 0.015, ej);
  }
  halos.push({ p: V(xF - 1.2, H + 0.2, W + 0.12), c: '#39ff9a', k: 1.5, r: 0.5 }, { p: V(xF - 1.2, H + 0.2, -0.12), c: '#ff3a2e', k: 1.8, r: 0.5 }, { p: V(34, yB - 1.3, zc), c: '#ffffff', k: 4, r: 1, modo: 1, fase: 0.5 }, { p: V(L + 26.6, -1.29, zc), c: '#a57bff', k: 2.8, r: 0.6, modo: 2, fase: 0.7 });
  for (const [a, b, c] of [[xF - 1.2, H + 0.2, W], [xF - 1.2, H + 0.2, 0]]) { T.usa(MAT.metal, 143); T.caja(a, b, c, 0.14, 0.07, 0.09, 0.02); }

  yield;
  // ---------- 8. esclusa: túnel, marco, foco, anilla del cable y taquilla ----------
  const tether = V(hx + h.width / 2 + 0.3, h.height - 0.28, W + 0.2);
  {
    const x0 = hx - h.width / 2, x1 = hx + h.width / 2, y1 = h.height, z0 = h.z; T.usa(MAT.grafitoLiso, 151, 1.1);
    T.cuad(V(x0, 0, W), V(x1, 0, W), V(x1, 0, z0), V(x0, 0, z0), { nu: 3, nw: 3, est: 2 }); T.cuad(V(x0, y1, z0), V(x1, y1, z0), V(x1, y1, W), V(x0, y1, W), { nu: 3, nw: 3 });
    T.usa(MAT.lavanda, 152, 0.8); T.cuad(V(x0, 0, W), V(x0, 0, z0), V(x0, y1, z0), V(x0, y1, W), { nu: 3, nw: 4 }); T.cuad(V(x1, 0, z0), V(x1, 0, W), V(x1, y1, W), V(x1, y1, z0), { nu: 3, nw: 4 });
    for (const [a, n] of [[x0, V(1, 0, 0)], [x1, V(-1, 0, 0)]]) luzL(V(a, 0.25, W - 0.32), V(a, y1 - 0.2, W - 0.32), 0.045, n, '#cfc4ff', 1.5); luzL(V(x0 + 0.1, y1, W - 0.32), V(x1 - 0.1, y1, W - 0.32), 0.045, V(0, -1, 0), '#cfc4ff', 1.5);
    T.usa(MAT.grafitoLiso, 153); const b = 0.16, pr = 0.09; T.caja(hx, y1 + b / 2, W + pr / 2, h.width / 2 + b, b / 2, pr / 2 + 0.02, 0.03); T.caja(hx, -b / 2, W + pr / 2, h.width / 2 + b, b / 2, pr / 2 + 0.02, 0.03); for (const a of [x0 - b / 2, x1 + b / 2]) T.caja(a, y1 / 2, W + pr / 2, b / 2, y1 / 2, pr / 2 + 0.02, 0.03);
    // foco sobre la compuerta
    T.usa(MAT.metal, 154); T.cil(V(hx, y1 + 0.42, W), V(hx, y1 + 0.42, W + 0.3), 0.05, 0.05, 10); T.usa(MAT.grafitoLiso, 154); T.con(new THREE.Matrix4().makeTranslation(hx, y1 + 0.42, W + 0.4).multiply(new THREE.Matrix4().makeRotationX(0.75)), () => { T.caja(0, 0, 0, 0.3, 0.09, 0.12, 0.03); }); luzQ(V(hx - 0.25, y1 + 0.29, W + 0.4), V(hx + 0.25, y1 + 0.29, W + 0.4), V(hx + 0.25, y1 + 0.36, W + 0.54), V(hx - 0.25, y1 + 0.36, W + 0.54), '#efe6ff', 5);
    // anilla del cable
    T.usa(MAT.asidero, 155); T.caja(tether.x, tether.y, W + 0.04, 0.12, 0.16, 0.06, 0.02); const M = new THREE.Matrix4().makeTranslation(tether.x, tether.y, tether.z).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)); T.usa(MAT.metal, 155); T.con(M, () => { for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, q = (k + 1) / 14 * TAU; T.cil(V(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0), V(Math.cos(q) * 0.1, Math.sin(q) * 0.1, 0), 0.018, 0.018, 7, false); } });
    // taquilla empotrada
    const c = loc, a0 = c.x - c.w, a1 = c.x + c.w, b0 = c.y - c.h, b1 = c.y + c.h, zf = W - c.d; T.usa(MAT.grafitoLiso, 156, 1.2);
    T.cuad(V(a0, b0, W), V(a1, b0, W), V(a1, b0, zf), V(a0, b0, zf)); T.cuad(V(a0, b1, zf), V(a1, b1, zf), V(a1, b1, W), V(a0, b1, W)); T.cuad(V(a0, b0, W), V(a0, b0, zf), V(a0, b1, zf), V(a0, b1, W)); T.cuad(V(a1, b0, zf), V(a1, b0, W), V(a1, b1, W), V(a1, b1, zf)); T.cuad(V(a0, b0, zf), V(a1, b0, zf), V(a1, b1, zf), V(a0, b1, zf));
    luzL(V(a0 + 0.05, b1 - 0.012, W - 0.1), V(a1 - 0.05, b1 - 0.012, W - 0.1), 0.03, V(0, -1, 0), '#7fe3ff', 2.2); T.usa(MAT.asidero, 157); for (const [x, y, ex, ey] of [[c.x, b1 + 0.03, c.w + 0.06, 0.03], [c.x, b0 - 0.03, c.w + 0.06, 0.03], [a0 - 0.03, c.y, 0.03, c.h], [a1 + 0.03, c.y, 0.03, c.h]]) T.caja(x, y, W + 0.02, ex, ey, 0.035, 0.012);
    T.usa(MAT.perlaLisa, 158); T.con(new THREE.Matrix4().makeTranslation(c.x, b1 + 0.07, W + 0.05).multiply(new THREE.Matrix4().makeRotationX(-0.28)), () => { T.caja(0, 0.33, 0, c.w, 0.31, 0.018, 0.012); }); // tapa abierta hacia arriba
  }

  yield;
  // ---------- distancia analítica ----------
  const es = P.esclusa, ec = [(es.x0 + es.x1) / 2, H / 2, (es.z0 + es.z1) / 2], eh = [(es.x1 - es.x0) / 2, H / 2, (es.z1 - es.z0) / 2], tz0 = h.z - 1.1, tz1 = W + 1.1;
  let hatchT = 0;
  const dCaja = (c, x, y, z) => { const a = Math.max(c[0] - x, 0, x - c[3]), b = Math.max(c[1] - y, 0, y - c[4]), d = Math.max(c[2] - z, 0, z - c[5]); return Math.sqrt(a * a + b * b + d * d); };
  const minimo = (lista, x, y, z) => { let d = 1e9; for (let i = 0; i < lista.length; i++) { const s = lista[i]; if (dCaja(s.c, x, y, z) >= d) continue; const q = s.f(x, y, z); if (q < d) d = q; } return d; };
  // cada cubo de 2 m apunta, la primera vez que se pregunta por él, qué sólidos pueden ser los más cercanos desde dentro: se miran unos pocos en vez de todos
  const CU = 2, Q0 = [-44, -16, zc - 34], QN = [68, 18, 34], cubos = new Array(QN[0] * QN[1] * QN[2]);
  function bruto(x, y, z) {
    const i = Math.floor((x - Q0[0]) / CU), j = Math.floor((y - Q0[1]) / CU), k = Math.floor((z - Q0[2]) / CU); if (!(i >= 0 && j >= 0 && k >= 0 && i < QN[0] && j < QN[1] && k < QN[2])) return minimo(solidos, x, y, z);
    const n = i + QN[0] * (j + QN[1] * k); let l = cubos[n];
    if (!l) { const cx = Q0[0] + (i + 0.5) * CU, cy = Q0[1] + (j + 0.5) * CU, cz = Q0[2] + (k + 0.5) * CU, D = solidos.map(s => dCaja(s.c, cx, cy, cz)), tope = Math.max(minimo(solidos, cx, cy, cz), Math.min(...D)) + CU * 2.6; l = cubos[n] = solidos.filter((s, q) => D[q] < tope); }
    return minimo(l, x, y, z);
  }
  function distancia(x, y, z) {
    const d = bruto(x, y, z); if (d > 0.5) return d;
    let libre = Math.max(Math.abs(x - ec[0]) - eh[0], Math.abs(y - ec[1]) - eh[1], Math.abs(z - ec[2]) - eh[2]);
    if (hatchT > 0.92) libre = Math.min(libre, Math.max(Math.abs(x - hx) - h.width / 2, -y, y - h.height, tz0 - z, z - tz1));
    return Math.max(d, -libre);
  }
  const sdf = p => distancia(p.x, p.y, p.z);
  function normal(p, out = V()) { const e = 0.012, x = p.x, y = p.y, z = p.z; out.set(distancia(x + e, y, z) - distancia(x - e, y, z), distancia(x, y + e, z) - distancia(x, y - e, z), distancia(x, y, z + e) - distancia(x, y, z - e)); const l = out.length(); return l > 1e-6 ? out.divideScalar(l) : out.set(0, 1, 0); }

  yield;
  // ---------- 9. asideros: se pegan a la piel con la distancia analítica ----------
  const rails = [], ALTO = 0.12, xr = hx + h.width / 2 + 0.45, xa = hx - h.width / 2 - 0.45, zr = 6.7;
  const pegar = p => { const n = V(); for (let k = 0; k < 5; k++) { normal(p, n); p.addScaledVector(n, ALTO - sdf(p)); } return p; };
  function carril(id, wp, { libre = false } = {}) {
    const pts = []; for (let k = 0; k < wp.length - 1; k++) { const a = V(...wp[k]), b = V(...wp[k + 1]), n = Math.max(1, Math.ceil(a.distanceTo(b) / 0.45)); for (let j = k ? 1 : 0; j <= n; j++) { const q = V().lerpVectors(a, b, j / n); pts.push(libre ? q : pegar(q)); } }
    const s = [pts[0]]; const t = V(), u = V(); // quita puntos alineados
    for (let k = 1; k < pts.length - 1; k++) { t.subVectors(pts[k], s[s.length - 1]); u.subVectors(pts[k + 1], pts[k]); if (t.length() > 9 || (t.lengthSq() > 1e-6 && u.lengthSq() > 1e-6 && t.normalize().dot(u.normalize()) < 0.9985)) s.push(pts[k]); } s.push(pts[pts.length - 1]);
    rails.push({ id, points: s });
    T.usa(MAT.asidero, 161); T.tubo(s, 0.024, alta ? 9 : 6); T.usa(MAT.grafitoLiso, 162); const n = V();
    for (let k = 0; k < s.length - 1; k++) { const l = s[k].distanceTo(s[k + 1]), m = Math.max(1, Math.round(l / 1.1)); for (let j = k ? 1 : 0; j <= m; j++) { if (libre && (j === 0 || j === m)) continue; const q = V().lerpVectors(s[k], s[k + 1], j / m); normal(q, n); const d = sdf(q); if (d > 0.3) continue; const pie = q.clone().addScaledVector(n, -d - 0.02); T.cil(pie, q, 0.018, 0.016, 6, false); T.cil(pie, pie.clone().addScaledVector(n, 0.035), 0.045, 0.04, 8); } }
    return s;
  }
  const zE = W, y3 = H + 0.12, yL = yT, yPu = yR, xb = L - 2.2;
  yield; carril('flanco-estribor', [[31, y3, zE], [xb - 0.6, y3, zE]]); yield; carril('marco-popa', [[xa, 0.2, zE], [xa, y3, zE]]); yield; carril('marco-proa', [[xr, 0.2, zE], [xr, y3, zE]]); yield; carril('taquilla', [[xr, 0.62, zE], [loc.x + 1.4, 0.62, zE]]);
  yield; carril('hombro-estribor', [[xr, y3, zE], [xr, yS - 0.1, zE + 0.05], [xr, yS + 0.15, zE - 0.35], [xr, yL - 0.12, zc + hw - 3.5], [xr, yL, zc + hw - 4.1], [xr, yL, zc + zr]]);
  yield; carril('lomo-estribor', [[1.4, yL, zc + zr], [xP0 - 0.2, yL, zc + zr], [xP1 + 0.2, yPu, zc + zr], [xb, yPu, zc + zr]]); yield; carril('puente-cruce', [[xb, yPu, zc + zr], [xb, yPu, zc - zr]]);
  yield; carril('lomo-babor', [[xb, yPu, zc - zr], [xP1 + 0.2, yPu, zc - zr], [xP0 - 0.2, yL, zc - zr], [1.4, yL, zc - zr]]); yield; carril('popa-cruce', [[1.4, yL, zc + zr], [1.4, yL, zc - zr]]);
  yield; carril('mastil-estribor', [[xr, yL, zc + zr], [xr, yL + 0.2, zc + 1]]); yield; carril('mastil-babor', [[xr, yL + 0.2, zc - 1], [xr, yL, zc - zr]]);
  yield; carril('mastil', [[mx + 0.55, my0 + 0.28, zc + 0.62], [mx + 0.55, my0 + 3.0, zc + 0.42]], { libre: true });
  { T.usa(MAT.grafitoLiso, 163); T.cil(V(mx, my0 + 3.0, zc), V(mx + 0.55, my0 + 3.0, zc + 0.42), 0.02, 0.02, 6); T.cil(V(mx + 0.3, my0 + 0.28, zc + 0.4), V(mx + 0.55, my0 + 0.28, zc + 0.62), 0.02, 0.02, 6); }
  yield; carril('hombro-babor', [[xr, yL, zc - zr], [xr, yL, zc - hw + 4.1], [xr, yL - 0.12, zc - hw + 3.5], [xr, yS + 0.15, 0.35], [xr, yS - 0.1, -0.05], [xr, y3, 0]]); yield; carril('flanco-babor', [[21, y3, 0], [xb - 0.6, y3, 0]]);
  yield; carril('vientre', [[xa, 0.2, zE], [xa, yI + 0.1, zE + 0.05], [xa, yI - 0.2, zE - 0.3], [xa, yB + 0.1, zc + hw - 3.3], [xa, yB, zc + hw - 3.9], [xa, yB, zc + 5.2]]);

  // ---------- 10. rótulos ----------
  const letras = [['LA MALKEVNIA', 92, 0.46], ['MKV-01', 64, 0.5], ['MKV-01 · EXPLORACIÓN PROFUNDA', 34, 0.42], ['ESCLUSA 01', 48, 0.46], ['SALIDA EXTERIOR', 34, 0.42], ['PELIGRO · VACÍO', 34, 0.46], ['ANILLA DE ANCLAJE', 28, 0.42], ['TAQUILLA DE REPUESTOS', 28, 0.42], ['NO PISAR', 34, 0.46], ['CLARABOYA DEL PUENTE', 28, 0.4], ['MÓDULO DE SENSORES MS-4', 28, 0.4], ['ARO DE SALTO', 48, 0.44], ['RCS', 34, 0.46], ['ESTRIBOR', 34, 0.42], ['BABOR', 34, 0.42], ['BODEGA', 48, 0.44], ['LIBÉLULA', 48, 0.44], ['→', 48, 0.5], ['▲', 48, 0.46], ['01', 92, 0.56]].map(([t, px, g]) => ({ t, px, g }));
  yield; const atlas = yield* atlasRotulos(letras), R = new Rotulos(atlas), tinta = pin ? pin.rotulo : '#3d2b78', gris = pin ? pin.gris : '#4a4658', izq = V(-1, 0, 0), up = EY, mz = V(0, 0, -1);
  const libreE = [vE.filter(v => v.x1 < hx).reduce((m, v) => Math.max(m, v.x1), 20) + 0.7, hx - 5.2], anchoN = (t, h2) => { const q = atlas.pos.get(t); return q ? (q.w - 2 * q.ox) * h2 : 1; }, hN = Math.min(1.3, (libreE[1] - libreE[0]) / anchoN('LA MALKEVNIA', 1)), xNe = (libreE[0] + libreE[1]) / 2;
  R.texto('LA MALKEVNIA', V(xNe, 1.78, W), EX, up, hN, tinta); R.texto('MKV-01 · EXPLORACIÓN PROFUNDA', V(xNe, 0.72, W), EX, up, 0.25, gris);
  const xN = vB.some(v => v.x0 < 44 && v.x1 > 30) ? 47 : 37; R.texto('LA MALKEVNIA', V(xN, 1.78, 0), izq, up, 1.5, tinta); R.texto('MKV-01 · EXPLORACIÓN PROFUNDA', V(xN, 0.72, 0), izq, up, 0.3, gris);
  for (const [z, U, x] of [[W, EX, 15.5], [0, izq, 25.2]]) for (const [d, w, c] of [[0, 0.95, tono('#5a34b0')], [1.5, 0.42, tono('#5a34b0')], [2.25, 0.13, tono('#b89cf0')]]) { const q = (u, w2) => V(x, 0, z).addScaledVector(U, u + d).addScaledVector(up, w2); R.cuatro(q(-w / 2 - 0.55, yBanda + 0.04), q(w / 2 - 0.55, yBanda + 0.04), q(w / 2 + 0.95, yS - canto), q(-w / 2 + 0.95, yS - canto), c); }
  for (const [x, y, z, w, h2] of [[6, 1.7, W, 0.5, 0.4], [9.4, 2.4, W, 0.35, 0.25], [11.8, 1.15, W, 0.42, 0.3], [22.2, 1.2, W, 0.45, 0.35], [53.6, 1.9, W, 0.4, 0.5], [6.4, 1.5, 0, 0.5, 0.4], [10.8, 2.2, 0, 0.35, 0.3], [22, 1.2, 0, 0.45, 0.35], [29.4, 1.9, 0, 0.4, 0.5], [52.8, 1.6, 0, 0.5, 0.42]]) R.panel(V(x, y, z), z ? EX : izq, up, w, h2, gris, 0.75);
  R.texto('ESTRIBOR', V(21.4, 2.5, W), EX, up, 0.16, gris, 0.8); R.texto('BABOR', V(24, 2.5, 0), izq, up, 0.16, gris, 0.8);
  R.texto('ESCLUSA 01', V(xa - 1.15, 2.62, W), EX, up, 0.2, tinta); R.texto('SALIDA EXTERIOR', V(xa - 1.15, 2.4, W), EX, up, 0.1, gris); R.texto('▲', V(xa - 1.72, 2.1, W), EX, up, 0.16, '#a8461c'); R.texto('PELIGRO · VACÍO', V(xa - 0.98, 2.1, W), EX, up, 0.085, '#a8461c'); R.texto('ANILLA DE ANCLAJE', V(tether.x + 0.72, tether.y + 0.32, W), EX, up, 0.055, gris);
  R.texto('TAQUILLA DE REPUESTOS', V(loc.x, loc.y - loc.h - 0.2, W), EX, up, 0.075, tinta); R.franja(V(hx, h.height + 0.25, W), EX, up, h.width / 2 + 0.16, 0.055, '#e9a94e', 0.95, 0.16); for (const x of [hx - h.width / 2 - 0.25, hx + h.width / 2 + 0.22]) R.franja(V(x, h.height / 2 - 0.1, W), up, izq, h.height / 2 - 0.12, 0.045, '#e9a94e', 0.95, 0.16);
  R.texto('01', V(xP1 + 0.2 + 2.2, yTecho(xP1 + 2.4), zc + 6), EX, mz, 1.5, tinta, 0.9); // sobre el puente
  R.texto('CLARABOYA DEL PUENTE', V((sk.x0 + sk.x1) / 2, yTecho(60), sk.z1 + 0.62), EX, mz, 0.1, gris); R.texto('NO PISAR', V((sk.x0 + sk.x1) / 2, yTecho(60), sk.z0 - 0.62), EX, mz, 0.14, '#a8461c'); R.franja(V((sk.x0 + sk.x1) / 2, yTecho(60), sk.z1 + 0.42), EX, mz, 3.7, 0.05, '#e9a94e', 0.8, 0.2); R.franja(V((sk.x0 + sk.x1) / 2, yTecho(60), sk.z0 - 0.42), EX, mz, 3.7, 0.05, '#e9a94e', 0.8, 0.2);
  R.texto('MKV-01', V(44, yT, zc + 7.6), EX, mz, 0.42, tinta); R.texto('MKV-01', V(12.5, yT, zc - 7.5), izq, EZ, 0.42, tinta); for (const x of [14, 30, 41]) R.texto('NO PISAR', V(x, yD, zc + 5.32), EX, mz, 0.1, '#b9a4e8', 0.8);
  R.texto('BODEGA', V(30, yB - 1.15, zc), EX, EZ, 0.8, tinta); R.texto('MÓDULO DE SENSORES MS-4', V(mx, ms.y - 0.42, zc + 0.35), EX, up, 0.04, '#d9cff5');
  lib.rotulos(R, tinta);
  yield;
  { // luces de trabajo: tres filas de ventanitas cálidas en cada flanco y las mirillas del aro
    const q = rng(2026), una = (c, U, W2, n, a, b, enc) => { R.solido(c, U, W2, a + 0.035, b + 0.035, '#17141f', 0.92); if (enc) { const fria = q() < 0.14; R.luz(c, U, W2, a, b, fria ? '#cfe6ff' : '#ffc07a', (fria ? 1.2 : 2.1) * (0.75 + 0.5 * q())); } };
    for (const [z, U, n] of [[W, EX, EZ], [0, izq, V(0, 0, -1)]]) for (const [y, x0, x1, pas] of [[2.99, 3, xF - 1.6, 0.9], [0.03, 2.2, xF - 1.2, 0.75], [-0.21, 2.6, xF - 1.2, 0.75]]) {
      let dura = 0, enc = false; for (let x = x0; x < x1; x += pas) { if (dura-- <= 0) { enc = q() < 0.56; dura = Math.floor(q() * (enc ? 6 : 4)); } if (z > 0 && x > hx - 2.2 && x < loc.x + 1.3) continue; una(V(x, y, z), U, EY, n, 0.19, 0.055, enc && q() < 0.9); }
    }
    for (let k = 0; k < 24; k++) for (const c of [1, -1]) for (const d of [-0.052, 0, 0.052]) { const a = (k + 1) / 24 * TAU + d, u = V(0, -Math.sin(a), Math.cos(a)), w = V(0, Math.cos(a), Math.sin(a)); una(V(an.x + c * (an.a + 0.004), an.y + Math.cos(a) * (an.R + 0.28), zc + Math.sin(a) * (an.R + 0.28)), c > 0 ? u.negate() : u, w, V(c, 0, 0), 0.24, 0.075, q() < 0.5); }
  }
  for (const s of [-1, 1]) { R.aro(V(20, yS + 0.62, zc + s * (hw - 2.4)), EX, s > 0 ? V(0, 0.36, -0.94).normalize() : V(0, -0.36, -0.94).normalize(), 0.01, gris); }

  // ---------- 11. oclusión ambiental por vértice con la distancia analítica ----------
  const t0 = typeof performance !== 'undefined' ? performance.now() : 0;
  if (!baja) { const pasos = alta ? [0.22, 0.6, 1.5, 3.4] : [0.4, 1.6]; const pesos = alta ? [0.34, 0.3, 0.26, 0.2] : [0.5, 0.45]; for (let i = 0; i < T.nv; i++) { if ((i & 31) === 0) yield; const j = i * 3, x = T.p[j], y = T.p[j + 1], z = T.p[j + 2], nx = T.n[j], ny = T.n[j + 1], nz = T.n[j + 2]; let o = 0; for (let k = 0; k < pasos.length; k++) { const q = pasos[k], d = distancia(x + nx * q, y + ny * q, z + nz * q); o += pesos[k] * clamp(1 - Math.max(d, 0) / q, 0, 1); } T.d[i * 4] = clamp(1 - o, 0.12, 1); } }
  // luz de los focos fijos, también por vértice: ilumina la lanzadera sin gastar otra luz de verdad
  const aLuz = new Float32Array(T.nv), b0 = V(), b1 = V(); for (const f of lib.focos) { b0.copy(f.p).subScalar(f.r); b1.copy(f.p).addScalar(f.r); for (let i = 0; i < T.nv; i++) { if ((i & 8191) === 0) yield;
    const j = i * 3, x = T.p[j], y = T.p[j + 1], z = T.p[j + 2]; if (x < b0.x || x > b1.x || y < b0.y || y > b1.y || z < b0.z || z > b1.z) continue;
    const dx1 = f.p.x - x, dy1 = f.p.y - y, dz1 = f.p.z - z, d = Math.hypot(dx1, dy1, dz1); if (d > f.r) continue; const c = (dx1 * T.n[j] + dy1 * T.n[j + 1] + dz1 * T.n[j + 2]) / Math.max(d, 1e-3); if (c < -0.2) continue;
    const q = 1 - d / f.r, sombra = clamp(0.35 + distancia(x + dx1 * 0.5 + T.n[j] * 0.1, y + dy1 * 0.5 + T.n[j + 1] * 0.1, z + dz1 * 0.5 + T.n[j + 2] * 0.1) * 3, 0.12, 1); aLuz[i] += f.k * (c * 0.83 + 0.17) * q * q * sombra / (0.6 + d * d * 0.7);
  } }
  const msAO = typeof performance !== 'undefined' ? performance.now() - t0 : 0;

  yield;
  // ---------- mallas ----------
  const uT = { value: 0 }, uMotor = { value: 1 }, uCam = { value: V(L, 10, W + 40) }, uMesa = { value: V(P.puente.x0 + 3.4, 0, zc) };
  const mChapa = materialChapa(calidad), gCasco = yield* T.partes(); let mCasco = mChapa; gCasco.setAttribute('aLuz', new THREE.BufferAttribute(aLuz, 1));
  if (baja) { // en «Baja» no hay mapa de sombras: lo que cuelga de la panza lleva la del casco por vértice
    const A = new Float32Array(T.nv); for (let i = nPanza; i < nPanzaFin; i++) { if ((i & 1023) === 0) yield; let d = 9; for (const q of [0.5, 1.1, 2, 3.4, 5.5, 8]) d = Math.min(d, distancia(T.p[i * 3] + SOL.x * q, T.p[i * 3 + 1] + SOL.y * q, T.p[i * 3 + 2] + SOL.z * q)); A[i] = clamp(0.5 - d * 2, 0, 1); }
    gCasco.setAttribute('aSol', new THREE.BufferAttribute(A, 1));
  }
  if (pin?.motivo) { yield AHORA_NO; // el dibujo de la pintura envuelve el casco: u de proa a popa y v del lomo a la quilla, repartido por el contorno de cada cuaderna
    const xp = L + 20.7, lu = xp + 5.2, A = new Float32Array(T.nv * 2), clara = MAT.perla.c[0];
    const cuaderna = (x, morro) => { const S = morro ? mo.sec(x) : main.sec(Math.min(x, L)), hombro = Math.hypot(S[3] - S[2], S[1] - S[4]); return { a: S[2], w: S[3], yS: S[4], hombro, total: S[2] + hombro + S[4] - S[5] + Math.hypot(S[3] - S[6], S[5] - S[7]) + S[6] }; };
    for (let i = 0; i < T.nv; i++) {
      if (i < nPiel || i >= nPielFin || T.d[i * 4 + 1] !== 1 || T.c[i * 4] !== clara) { A[i * 2 + 1] = -1; continue; }
      const x = T.p[i * 3], dz = Math.abs(T.p[i * 3 + 2] - zc), c = cuaderna(x, i >= nMorro && i < nMorroFin), lado = Math.abs(T.n[i * 3 + 2]) > 0.9;
      A[i * 2] = (xp - x) / lu; A[i * 2 + 1] = (lado ? c.a + c.hombro + c.yS - T.p[i * 3 + 1] : dz <= c.a ? dz : c.a + (dz - c.a) / Math.max(c.w - c.a, 0.01) * c.hombro) / c.total;
    }
    const c = cuaderna(30, false), enV = y => (c.a + c.hombro + c.yS - y) / c.total, hueco = (x, h2) => { const m = anchoN('LA MALKEVNIA', h2) / 2 + 0.7; return [(xp - x - m) / lu, (xp - x + m) / lu, enV(1.78 + h2 / 2 + 0.3), enV(0.42)]; };
    gCasco.setAttribute('aPin', new THREE.BufferAttribute(A, 2)); mCasco = materialChapa(calidad, pin.textura([hueco(xNe, hN), hueco(xN, 1.5)]));
  }
  yield;
  const casco = new THREE.Mesh(gCasco, mCasco); casco.name = 'chapa'; casco.castShadow = casco.receiveShadow = true; object.add(casco);
  const plato = new THREE.Mesh(TD.geometria(), mChapa); plato.castShadow = plato.receiveShadow = true; plato.position.set(dx, py, zc); plato.rotation.order = 'YZX'; object.add(plato); disco = plato;
  const gE = new THREE.BufferGeometry(); gE.setAttribute('position', new THREE.Float32BufferAttribute(E.p, 3)); gE.setAttribute('aC', new THREE.Float32BufferAttribute(E.c, 4)); gE.setIndex(E.i); const mE = materialLuz({ uT, uMotor }), luces = new THREE.Mesh(gE, mE); luces.name = 'luces'; object.add(luces);
  let vidrio = null, mV = null;
  if (G.nv) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(G.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(G.n, 3)); g.setAttribute('aS0', new THREE.Float32BufferAttribute(G.a, 3)); g.setAttribute('aS1', new THREE.Float32BufferAttribute(G.b, 3)); g.setAttribute('aSC', new THREE.Float32BufferAttribute(G.c, 4)); g.setIndex(G.i);
    mV = materialCristal(baja && modoV === 'interior' ? 'brillo' : modoV, { uCam, uMesa, uT }); vidrio = new THREE.Mesh(g, mV); vidrio.name = 'cristales'; const inv = new THREE.Matrix4();
    vidrio.onBeforeRender = (r, s, cam) => { inv.copy(vidrio.matrixWorld).invert(); uCam.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv); }; object.add(vidrio);
  }
  yield; const rot = R.malla(); object.add(rot); yield; object.add(lib.alas); const hal = crearHalos(halos, { uT }); object.add(hal);
  yield; const puerta = buildHatchDoor(h, { material: mChapa, calidad }); object.add(puerta.object); yield;
  const foco = new THREE.SpotLight(0xe9e0ff, baja ? 0 : 26, 11, 0.85, 0.7, 1.6); foco.position.set(hx, h.height + 0.42, W + 0.62); foco.target.position.set(hx + 0.2, 0.2, W + 2.2); if (!baja) object.add(foco, foco.target);

  // ---------- anclajes ----------
  const piel = (x, y, z) => { const p = V(x, y, z), n = V(); for (let k = 0; k < 5; k++) { normal(p, n); p.addScaledVector(n, -sdf(p)); } return p; };
  const w3 = piel(60.4 / 67.5 * L, yPu, zc - 5.7), n3 = normal(w3.clone().add(V(0, 0.02, 0)));
  const anchors = {
    sala: { min: V(es.x0, 0, es.z0), max: V(es.x1, H, es.z1) },
    hatch: { center: V(hx, h.height / 2, W), outward: V(0, 0, 1), up: V(0, 1, 0), width: h.width, height: h.height, tetherPoint: tether.clone(), inside: V(hx, 1.3, h.z - 1.5) },
    locker: { position: V(loc.x, loc.y, W), normal: V(0, 0, 1) },
    sensor: { position: ms.clone(), normal: V(0, 0, 1), up: V(0, 1, 0) },
    libelula: lib.centro.clone(),
    welds: [
      { id: 'soldadura-1', position: V(hx - 3.9, 1.72, W), normal: V(0, 0, 1), tangent: V(0.94, 0.34, 0).normalize(), length: 1.1, zona: 'Flanco de estribor, junto a la esclusa' },
      { id: 'soldadura-2', position: V(27.4, yT, zc + 7.45), normal: V(0, 1, 0), tangent: V(0.97, 0, 0.24).normalize(), length: 1.3, zona: 'Lomo de estribor, sobre la biblioteca' },
      { id: 'soldadura-3', position: w3, normal: n3, tangent: V(0.3, 0, 0.95).projectOnPlane(n3).normalize(), length: 1.0, zona: 'Techo del puente, junto a la claraboya' },
    ],
    vistas: [
      { id: 'cuarto-de-proa', nombre: 'Amura de estribor', position: V(L + 34, 15, W + 34), target: V(L * 0.56, 1, zc) },
      { id: 'cuarto-de-popa', nombre: 'Aleta de estribor', position: V(-32, 13, W + 30), target: V(L * 0.3, 1, zc) },
      { id: 'anillo', nombre: 'Bajo el aro de salto', position: V(24, 9.5, zc + 13), target: V(6, 5, zc) },
      { id: 'puente', nombre: 'Frente al puente', position: V(L + 15, 5.6, zc + 9), target: V(L - 3, 1.7, zc) },
      { id: 'cenital', nombre: 'Desde arriba', position: V(L * 0.46, 74, zc + 3), target: V(L * 0.46, 0, zc) },
      { id: 'toberas', nombre: 'Toberas', position: V(-31, 5.5, zc + 15), target: V(-6, 1.5, zc) },
      { id: 'lejos', nombre: 'La nave entera', position: V(L * 0.9, 32, W + 92), target: V(L * 0.42, 0, zc) },
    ],
  };

  const bounds = new THREE.Box3().setFromObject(casco), pv = V(); let disposed = false;
  const hull = {
    object, bounds, dims: { L, W, H }, sdf, normal, rails, anchors, medidas: { vertices: T.nv, triangulos: Math.round((T.i.length + TD.i.length + E.i.length + G.i.length) / 3), msAO: Math.round(msAO) },
    setHatch(t) { hatchT = clamp(t, 0, 1); puerta.setOpen(hatchT); },
    /** Encendido de los motores (0 apagados · 1 al ralentí · 3 a plena potencia). */
    setMotores(k) { uMotor.value = k; },
    update(dt, t) { uT.value = t % 3600; disco.rotation.set(0, t * 0.021 + 0.6, 0.62 + Math.sin(t * 0.05) * 0.22); },
    dispose() {
      if (disposed) return; disposed = true; object.parent?.remove(object); puerta.dispose();
      for (const o of [casco, plato, luces, vidrio, rot, hal]) if (o) { o.geometry.dispose(); } for (const m of [mChapa, mCasco, mE, mV, rot.material, hal.material]) m?.dispose(); pin?.dispose(); lib.dispose(); atlas.tex.dispose(); foco.dispose?.();
    },
  };
  hull.update(0, 0);
  return hull;
}

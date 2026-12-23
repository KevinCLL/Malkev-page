// casco.js · Exterior de «La Malkevnia» generado a partir de layout.json (proa +X, arriba +Y, estribor +Z, metros).
//   buildHull(layout, { calidad, ventanas }) → { object, bounds, dims, sdf, normal, rails, anchors, setHatch, update, dispose }
//   buildHatchDoor(hatch, opts)              → { object, setOpen(t), dispose() }
// Todo sale del plano: flancos a ras de los muros interiores, ventanas y claraboya con la sala de verdad detrás, compuerta de la esclusa…
import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
function rng(seed) { let s = (seed * 48271) % 2147483647 || 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

// ---------- acabados: color, rugosidad, metal y estilo de chapa (0 liso, 1 placas claras, 2 losetas, 3 canales de tobera, 4 aislante, 5 radiador) ----------
const MAT = {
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
};

// ======================================================================================
// Geometría: un solo «taller» que acumula piezas con su acabado por vértice (una malla, una llamada de dibujo)
// ======================================================================================
class Taller {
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
  geometria() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aSuv', new THREE.Float32BufferAttribute(this.s, 2)); g.setAttribute('aCol', new THREE.Float32BufferAttribute(this.c, 4)); g.setAttribute('aDat', new THREE.Float32BufferAttribute(this.d, 4));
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
const GLSL_CHAPA = /* glsl */`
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
    if (est < .5) { float m = rui(p * 2.3 + sem); rug = clamp(rug + (m - .5) * .1, .04, 1.); col *= .95 + .1 * m; return; }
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
      col *= mix(mix(.72, 1.3, hp), mix(.9, 1.045, hp), claro);
      // algún panel de otro tono: lavanda en la chapa clara, casi negro en las losetas
      if (hq > .93) col *= mix(vec3(.55), vec3(.74, .71, .84), claro);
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
      float m = rui(vSuv * .31 + sem) * .55 + rui(vSuv * vec2(1.1, 2.3) + sem * 3.) * .45;
      col *= mix(vec3(.9, .885, .93), vec3(1.03, 1.02, 1.), smoothstep(.2, .75, m)); rug = clamp(rug + (m - .5) * .16, .05, 1.);
      #ifndef CHAPA_SIMPLE
        float pic = rui(vSuv * 34.) * rui(vSuv * 13. + 9.); col *= 1. - .16 * smoothstep(.62, .85, pic) * clamp(1.2 - max(w.x, w.y) / .03, 0., 1.); // micrometeoritos
      #endif
      col *= 1. - .66 * l; ao *= 1. - .45 * l; rug = mix(rug, .85, l); met *= 1. - l;
      return;
    }
    if (est < 3.5) { // canales de refrigeración
      float s = p.y / .085, fd = clamp(1.4 - w.y / .05, 0., 1.); gr.y += cos(s * 6.2832) * .5 * fd; col *= 1. - .25 * fd * (.5 - .5 * sin(s * 6.2832));
      float r = abs(fract(p.x / .62) - .5) * .62; float l = cob(r, .012, w.x); col *= 1. - .5 * l;
      float q = rui(vec2(p.x * 1.2, p.y * .12) + sem); col *= mix(vec3(.75, .72, .9), vec3(1.15, 1.02, .85), q); rug += (q - .5) * .15; return;
    }
    if (est < 4.5) { // aislante multicapa arrugado
      vec2 q = p * 2.6 + sem; float e = .03, a = rui(q) + .5 * rui(q * 2.7), fd = clamp(1.5 - max(w.x, w.y) / .12, 0., 1.);
      gr += vec2(rui(q + vec2(e, 0.)) + .5 * rui((q + vec2(e, 0.)) * 2.7) - a, rui(q + vec2(0., e)) + .5 * rui((q + vec2(0., e)) * 2.7) - a) / e * .33 * fd;
      vec2 c = abs(fract(p / vec2(.8, .6)) - .5) * vec2(.8, .6); float l = max(cob(.4 - c.x, .008, w.x), cob(.3 - c.y, .008, w.y)); col *= (1. - .5 * l) * (.82 + .3 * a); rug = clamp(rug + (a - .7) * .2 + .1 * (1. - fd), .12, 1.); return;
    }
    float s = abs(fract(p.x / .16) - .5) * .16; float l = cob(s, .012, w.x), s2 = abs(fract(p.y / 1.5) - .5) * 1.5, l2 = cob(.75 - s2, .02, w.y); // radiador
    col *= (1. + .5 * l) * (1. - .6 * l2); gr.x += sign(fract(p.x / .16) - .5) * smoothstep(.04, .01, s) * .3 * clamp(1.4 - w.x / .03, 0., 1.); rug += l * .1;
  }`;

function materialChapa(calidad) {
  const p = { color: 0xffffff, roughness: 1, metalness: 1 };
  const m = calidad === 'alta' ? new THREE.MeshPhysicalMaterial({ ...p, clearcoat: 0.32, clearcoatRoughness: 0.28 }) : new THREE.MeshStandardMaterial(p);
  const simple = calidad === 'baja';
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 aSuv; attribute vec4 aCol, aDat; varying vec2 vSuv; varying vec4 vColR; varying float vAo; flat varying vec3 vEst;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vSuv = aSuv; vColR = aCol; vAo = aDat.x; vEst = aDat.yzw;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      ${simple ? '#define CHAPA_SIMPLE' : ''}
      varying vec2 vSuv; varying vec4 vColR; varying float vAo; flat varying vec3 vEst;`)
      .replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\n${GLSL_CHAPA}`)
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vColR.rgb; float gRug = vColR.a, gMet = vEst.z, gAo = vAo; vec2 gGr = vec2(0.); chapa(diffuseColor.rgb, gRug, gMet, gGr, gAo); diffuseColor.rgb *= mix(.8, 1., gAo);')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRug;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMet;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n if (gGr.x != 0. || gGr.y != 0.) normal = inclina(normal, gGr);')
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= gAo; reflectedLight.indirectSpecular *= gAo * gAo;
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= gAo * (1. - .85 * step(.5, gMet)); clearcoatSpecularDirect *= 1. - .85 * step(.5, gMet);
        #endif`);
  };
  m.customProgramCacheKey = () => 'mkv-chapa-3-' + calidad;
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

// Luces lineales y toberas encendidas: color HDR por vértice + modo (0 fija · 1 motor · 2..3 carrera por el anillo · 4 parpadeo de baliza)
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
      void main(){ vU = position.xy; float k = 1., f = fract(uT * .5 + iD.y);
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
function atlasRotulos(items, AN = 2048) { // items: [{ t, px (alto de mayúscula en píxeles), g (medio grosor en unidades) }]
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
    }
    pos.set(it.t, { u0: it.x / AN, v0: it.y / AL, u1: (it.x + it.w) / AN, v1: (it.y + it.h) / AL, w: it.w / it.px, h: it.h / it.px, ox: M / 6, cy: 0.5 - 0 });
  }
  const px = new Uint8Array(AN * AL); for (let i = 0; i < px.length; i++) px[i] = clamp(0.5 - D[i] / (2 * M), 0, 1) * 255;
  const tex = new THREE.DataTexture(px, AN, AL, THREE.RedFormat); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 8; tex.unpackAlignment = 1; tex.needsUpdate = true;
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
  aro(c, U, W, r, color, alfa = 1, sep = 0.004) { this._q(c, U, W, r, r, [[-1, -1], [1, -1], [1, 1], [-1, 1]], [...lin(color), alfa], 3, sep); }
  malla() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(this.u, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(this.c, 4)); g.setIndex(this.i);
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55, metalness: 0.05, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const tex = this.a.tex;
    m.onBeforeCompile = sh => {
      sh.uniforms.uAtlas = { value: tex };
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n attribute vec3 aU; attribute vec4 aC; varying vec3 vU3; varying vec4 vC4;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vU3 = aU; vC4 = aC;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n uniform sampler2D uAtlas; varying vec3 vU3; varying vec4 vC4;')
        .replace('#include <color_fragment>', `diffuseColor = vC4;
          if (vU3.z < .5) { float d = texture2D(uAtlas, vU3.xy).r, w = max(fwidth(d), .004); diffuseColor.a *= smoothstep(.5 - w, .5 + w, d); }
          else if (vU3.z < 1.5) { float s = vU3.x + vU3.y, w = fwidth(s); float f = abs(fract(s) - .5) * 2.; diffuseColor.a *= clamp((f - .5) / (w * 2.) + .5, 0., 1.); }
          else if (vU3.z > 2.5) { float r = length(vU3.xy), w = fwidth(r); diffuseColor.a *= smoothstep(1., 1. - w * 1.5, r) * smoothstep(.86 - w, .86 + w, r); }
          if (diffuseColor.a < .004) discard;`);
    };
    m.customProgramCacheKey = () => 'mkv-rotulos-2';
    const o = new THREE.Mesh(g, m); o.name = 'rotulos'; o.receiveShadow = true; o.renderOrder = 1; return o;
  }
}

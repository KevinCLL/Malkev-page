
/* ---------------------------------------------------------------------
   Constructor de mallas: acumula primitivas orgánicas (tubos, bultos,
   hojas, prismas) en una sola geometría con color por vértice y cuatro
   datos de animación (aDat: balanceo, brillo, transluz, fase).
   --------------------------------------------------------------------- */
const _va = V3(), _vb = V3(), _vc = V3(), _vd = V3();
const _dir = V3(), _nor = V3(), _bin = V3();

class Malla {
  constructor() { this.p = []; this.c = []; this.d = []; this.i = []; this.nf = []; }
  get nv() { return this.p.length / 3; }
  v(x, y, z, col, sw = 0, em = 0, tr = 0, fa = 0) {
    this.p.push(x, y, z); this.c.push(col.r, col.g, col.b); this.d.push(sw, em, tr, fa); this.nf.push(0, 0, 0);
    return this.nv - 1;
  }
  /** Normal impuesta (hojas con normales de la copa). */
  n(k, x, y, z) { this.nf[k * 3] = x; this.nf[k * 3 + 1] = y; this.nf[k * 3 + 2] = z; }
  t(a, b, c) { this.i.push(a, b, c); }
  q(a, b, c, d) { this.i.push(a, b, c, a, c, d); }

  /** Tubo por una lista de puntos. radio(t), color(t, u) y secc(ang, t) opcionales. */
  tubo(pts, radio, lados, color, o = {}) {
    const n = pts.length; const R = typeof radio === 'function' ? radio : () => radio; const C = typeof color === 'function' ? color : () => color;
    const sw = typeof o.sw === 'function' ? o.sw : () => o.sw || 0, em = typeof o.em === 'function' ? o.em : () => o.em || 0;
    const base = this.nv;
    _nor.set(0, 0, 1);
    for (let k = 0; k < n; k++) {
      const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)], p = pts[k], t = k / (n - 1);
      _dir.copy(b).sub(a).normalize();
      if (k === 0) { _nor.set(Math.abs(_dir.y) > 0.95 ? 1 : 0, Math.abs(_dir.y) > 0.95 ? 0 : 1, 0); }
      _bin.copy(_dir).cross(_nor); if (_bin.lengthSq() < 1e-6) _bin.set(0, 0, 1); _bin.normalize(); _nor.copy(_bin).cross(_dir).normalize();
      const r = R(t);
      for (let s = 0; s < lados; s++) {
        const an = s / lados * TAU, rr = r * (o.secc ? o.secc(an, t) : 1), ca = Math.cos(an) * rr, sa = Math.sin(an) * rr;
        this.v(p.x + _nor.x * ca + _bin.x * sa, p.y + _nor.y * ca + _bin.y * sa, p.z + _nor.z * ca + _bin.z * sa, C(t, s / lados), sw(t), em(t), o.tr || 0, o.fa || 0);
      }
    }
    for (let k = 0; k < n - 1; k++) for (let s = 0; s < lados; s++) {
      const s1 = (s + 1) % lados, a = base + k * lados + s, b = base + k * lados + s1, c = base + (k + 1) * lados + s1, d = base + (k + 1) * lados + s;
      if (o.dentro) this.q(a, d, c, b); else this.q(a, b, c, d);
    }
    if (o.tapa !== false && R(1) > 0.001) {
      const p = pts[n - 1]; const m = this.v(p.x + _dir.x * R(1) * (o.punta || 0.25), p.y + _dir.y * R(1) * (o.punta || 0.25), p.z + _dir.z * R(1) * (o.punta || 0.25), C(1, 0), sw(1), em(1), o.tr || 0, o.fa || 0);
      const k = base + (n - 1) * lados;
      for (let s = 0; s < lados; s++) { if (o.dentro) this.t(m, k + (s + 1) % lados, k + s); else this.t(m, k + s, k + (s + 1) % lados); }
    }
    return this;
  }

  /** Superficie de revolución: perfil [[r, y], …] de abajo arriba. */
  torno(cx, cy, cz, perfil, lados, color, o = {}) {
    const base = this.nv, n = perfil.length; const C = typeof color === 'function' ? color : () => color;
    const em = typeof o.em === 'function' ? o.em : () => o.em || 0, sw = typeof o.sw === 'function' ? o.sw : () => o.sw || 0;
    const inc = o.incl || { x: 0, z: 0 };
    for (let k = 0; k < n; k++) for (let s = 0; s < lados; s++) {
      const an = s / lados * TAU, w = o.onda ? 1 + o.onda * Math.sin(an * (o.ondas || 5) + k * (o.giro || 0)) * (k / (n - 1)) : 1, r = perfil[k][0] * w, y = perfil[k][1] + (o.alab ? o.alab(an, k / (n - 1)) : 0);
      this.v(cx + Math.cos(an) * r + inc.x * y, cy + y, cz + Math.sin(an) * r + inc.z * y, C(k / (n - 1), s / lados), sw(k / (n - 1)), em(k / (n - 1)), o.tr || 0, o.fa || 0);
    }
    for (let k = 0; k < n - 1; k++) for (let s = 0; s < lados; s++) {
      const s1 = (s + 1) % lados, a = base + k * lados + s, b = base + k * lados + s1, c = base + (k + 1) * lados + s1, d = base + (k + 1) * lados + s;
      this.q(a, d, c, b);
    }
    return this;
  }

  /** Icosfera deformada. f(dir) → radio relativo. */
  bulto(cx, cy, cz, rx, ry, rz, sub, color, o = {}) {
    const G = icosfera(sub), base = this.nv; const C = typeof color === 'function' ? color : () => color;
    for (let k = 0; k < G.v.length; k++) {
      const d = G.v[k]; const f = o.f ? o.f(d) : 1;
      this.v(cx + d.x * rx * f, cy + d.y * ry * f, cz + d.z * rz * f, C(d, f), typeof o.sw === 'function' ? o.sw(d) : o.sw || 0, typeof o.em === 'function' ? o.em(d) : o.em || 0, o.tr || 0, o.fa || 0);
    }
    for (let k = 0; k < G.i.length; k += 3) this.t(base + G.i[k], base + G.i[k + 1], base + G.i[k + 2]);
    return this;
  }

  /** Copa de hojas: rombos repartidos por un elipsoide, con la normal de la copa (sombreado suave). */
  copa(cx, cy, cz, rx, ry, rz, n, tam, rng, color, o = {}) {
    for (let k = 0; k < n; k++) {
      const y = 1 - 2 * (k + 0.5) / n, a = k * 2.399963 + rng() * 0.6, r = Math.sqrt(Math.max(0, 1 - y * y));
      if (o.plana && y < -0.2) continue;
      const dx = Math.cos(a) * r, dz = Math.sin(a) * r, prof = 0.72 + rng() * 0.36;
      const x = cx + dx * rx * prof, yy = cy + y * ry * prof, z = cz + dz * rz * prof;
      const t = tam * (0.7 + rng() * 0.6);
      // eje largo tangente y algo caído, eje corto perpendicular
      _va.set(dx, y * 0.8 + 0.15, dz).normalize();
      _vb.set(rng() * 2 - 1, rng() * 1.2 - 0.8, rng() * 2 - 1); _vb.addScaledVector(_va, -_vb.dot(_va) * 0.75).normalize();
      _vc.copy(_va).cross(_vb).normalize();
      const col = color(clamp(y * 0.5 + 0.5, 0, 1), rng(), prof).clone().multiplyScalar(lerp(0.5, 1.1, (prof - 0.72) / 0.36)), w = (o.ancho || 0.42) * t, sw = (o.sw ?? 0.5) * (0.6 + 0.4 * prof), em = o.em || 0, fa = rng();
      const a0 = this.v(x - _vb.x * t * 0.5, yy - _vb.y * t * 0.5, z - _vb.z * t * 0.5, col, sw, em, 1, fa);
      const b0 = this.v(x + _vc.x * w + _va.x * t * 0.08, yy + _vc.y * w + _va.y * t * 0.08, z + _vc.z * w + _va.z * t * 0.08, col, sw, em, 1, fa);
      const c0 = this.v(x + _vb.x * t * 0.62, yy + _vb.y * t * 0.62, z + _vb.z * t * 0.62, col, sw, em, 1, fa);
      const d0 = this.v(x - _vc.x * w + _va.x * t * 0.08, yy - _vc.y * w + _va.y * t * 0.08, z - _vc.z * w + _va.z * t * 0.08, col, sw, em, 1, fa);
      for (const q of [a0, b0, c0, d0]) this.n(q, _va.x, _va.y * 0.8 + 0.25, _va.z);
      this.q(a0, b0, c0, d0);
    }
    return this;
  }

  /** Cinta curvada (hojas largas, frondas, pétalos). ancho(t), con pliegue central en V. */
  cinta(pts, ancho, color, o = {}) {
    const n = pts.length, base = this.nv; const C = typeof color === 'function' ? color : () => color;
    const up = o.up || _vd.set(0, 1, 0);
    const lado = V3(), nr = V3();
    for (let k = 0; k < n; k++) {
      const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n - 1, k + 1)], p = pts[k], t = k / (n - 1);
      _dir.copy(b).sub(a).normalize(); lado.copy(_dir).cross(up); if (lado.lengthSq() < 1e-5) lado.set(1, 0, 0); lado.normalize(); nr.copy(lado).cross(_dir).normalize();
      const w = ancho(t) * (o.dientes ? 0.55 + 0.45 * (k % 2) : 1), pl = (o.pliegue ?? 0.35) * w, sw = (o.sw || 0) * t * (o.sw0 ? 1 : 1) + (o.swBase || 0), em = typeof o.em === 'function' ? o.em(t) : o.em || 0, tr = o.tr ?? 0.8, fa = o.fa || 0;
      const c = C(t);
      this.v(p.x - lado.x * w + nr.x * pl, p.y - lado.y * w + nr.y * pl, p.z - lado.z * w + nr.z * pl, c, sw, em, tr, fa);
      this.v(p.x, p.y, p.z, c, sw, em, tr, fa);
      this.v(p.x + lado.x * w + nr.x * pl, p.y + lado.y * w + nr.y * pl, p.z + lado.z * w + nr.z * pl, c, sw, em, tr, fa);
    }
    for (let k = 0; k < n - 1; k++) { const a = base + k * 3; this.q(a, a + 3, a + 4, a + 1); this.q(a + 1, a + 4, a + 5, a + 2); }
    return this;
  }

  /** Prisma facetado con punta (vértices sin compartir: sombreado plano). */
  prisma(p, eje, largo, radio, lados, color, o = {}) {
    const e = _dir.copy(eje).normalize().clone(); const nn = V3(Math.abs(e.y) > 0.9 ? 1 : 0, Math.abs(e.y) > 0.9 ? 0 : 1, 0); const bb = V3().copy(e).cross(nn).normalize(); nn.copy(bb).cross(e).normalize();
    const C = typeof color === 'function' ? color : () => color; const em = o.em || 0, r1 = o.r1 ?? radio * 0.92, rot = o.rot || 0;
    const pt = (an, r, h) => V3(p.x + nn.x * Math.cos(an) * r + bb.x * Math.sin(an) * r + e.x * h, p.y + nn.y * Math.cos(an) * r + bb.y * Math.sin(an) * r + e.y * h, p.z + nn.z * Math.cos(an) * r + bb.z * Math.sin(an) * r + e.z * h);
    const hC = largo * (o.punta != null ? 1 - o.punta : 0.78);
    const cima = pt(rot, (o.desvio || 0) * radio, largo);
    const jit = (s) => 1 + (o.irreg || 0) * Math.sin(s * 12.9898 + rot * 7);
    for (let s = 0; s < lados; s++) {
      const a0 = rot + s / lados * TAU, a1 = rot + (s + 1) / lados * TAU, j0 = jit(s), j1 = jit((s + 1) % lados);
      const A = pt(a0, radio * j0, 0), B = pt(a1, radio * j1, 0), D = pt(a0, r1 * j0, hC), E = pt(a1, r1 * j1, hC);
      const f = this.nv; const c0 = C(0, s), c1 = C(0.8, s), c2 = C(1, s);
      this.v(A.x, A.y, A.z, c0, 0, em * 0.4, o.tr || 0, 0); this.v(D.x, D.y, D.z, c1, 0, em, o.tr || 0, 0); this.v(E.x, E.y, E.z, c1, 0, em, o.tr || 0, 0); this.v(B.x, B.y, B.z, c0, 0, em * 0.4, o.tr || 0, 0);
      this.q(f, f + 3, f + 2, f + 1);
      const g = this.nv; this.v(D.x, D.y, D.z, c1, 0, em, o.tr || 0, 0); this.v(cima.x, cima.y, cima.z, c2, 0, em * 1.2, o.tr || 0, 0); this.v(E.x, E.y, E.z, c1, 0, em, o.tr || 0, 0);
      this.t(g, g + 2, g + 1);
    }
    return this;
  }

  /** Caja con giro en Y e inclinación (edificios, ruinas, losas). */
  caja(cx, cy, cz, sx, sy, sz, color, o = {}) {
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)); m.setPosition(cx, cy, cz);
    const C = typeof color === 'function' ? color : () => color; const t = o.techo ?? 1;
    const caras = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (const [nx, ny, nz] of caras) {
      if (o.sinBase && ny < 0) continue;
      const u = nx !== 0 ? [0, 0, -nx] : ny !== 0 ? [1, 0, 0] : [nz, 0, 0], w = nx !== 0 ? [0, 1, 0] : ny !== 0 ? [0, 0, -ny] : [0, 1, 0];
      const f = this.nv;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const lx = nx + u[0] * a + w[0] * b, ly = ny + u[1] * a + w[1] * b, lz = nz + u[2] * a + w[2] * b; const k = ly > 0 ? t : 1;
        _va.set(lx * sx * 0.5 * k, ly * sy * 0.5, lz * sz * 0.5 * k).applyMatrix4(m);
        this.v(_va.x, _va.y, _va.z, C(ly * 0.5 + 0.5, nx, ny), 0, o.em || 0, 0, o.fa || 0);
      }
      this.q(f, f + 1, f + 2, f + 3);
    }
    return this;
  }

  geo() {
    const nv = this.nv, pos = new Float32Array(this.p), nor = new Float32Array(nv * 3), idx = this.i;
    for (let k = 0; k < idx.length; k += 3) {
      const a = idx[k] * 3, b = idx[k + 1] * 3, c = idx[k + 2] * 3;
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const q of [a, b, c]) { nor[q] += nx; nor[q + 1] += ny; nor[q + 2] += nz; }
    }
    for (let k = 0; k < nv; k++) {
      const f = k * 3; if (this.nf[f] || this.nf[f + 1] || this.nf[f + 2]) { nor[f] = this.nf[f]; nor[f + 1] = this.nf[f + 1]; nor[f + 2] = this.nf[f + 2]; }
      const l = Math.hypot(nor[f], nor[f + 1], nor[f + 2]) || 1; nor[f] /= l; nor[f + 1] /= l; nor[f + 2] /= l;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(this.c), 3));
    g.setAttribute('aDat', new THREE.BufferAttribute(new Float32Array(this.d), 4));
    g.setIndex(nv > 65535 ? new THREE.BufferAttribute(new Uint32Array(idx), 1) : new THREE.BufferAttribute(new Uint16Array(idx), 1));
    g.computeBoundingBox(); g.computeBoundingSphere();
    return g;
  }
}

const _icos = [];
function icosfera(sub) {
  if (_icos[sub]) return _icos[sub];
  const g = new THREE.IcosahedronGeometry(1, 0); const pa = g.attributes.position; const mapa = new Map(); const v = [], i = [];
  const add = (p) => { const k = p.x.toFixed(4) + ',' + p.y.toFixed(4) + ',' + p.z.toFixed(4); let n = mapa.get(k); if (n === undefined) { n = v.length; v.push(p.clone()); mapa.set(k, n); } return n; };
  for (let k = 0; k < pa.count; k++) i.push(add(V3().fromBufferAttribute(pa, k)));
  let tri = i;
  for (let s = 0; s < sub; s++) {
    const nt = [];
    for (let k = 0; k < tri.length; k += 3) {
      const a = tri[k], b = tri[k + 1], c = tri[k + 2];
      const ab = add(v[a].clone().add(v[b]).normalize()), bc = add(v[b].clone().add(v[c]).normalize()), ca = add(v[c].clone().add(v[a]).normalize());
      nt.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
    }
    tri = nt;
  }
  g.dispose();
  return (_icos[sub] = { v, i: tri });
}

/** Puntos de una curva que arranca en p con dirección d y se dobla. */
function curva(p, d, largo, n, doblez = V3(), ruido = 0, rng = null) {
  const pts = [p.clone()]; const dir = d.clone().normalize(), q = p.clone(), paso = largo / n;
  for (let k = 0; k < n; k++) {
    dir.addScaledVector(doblez, 1 / n); if (ruido && rng) { dir.x += (rng() - 0.5) * ruido; dir.y += (rng() - 0.5) * ruido; dir.z += (rng() - 0.5) * ruido; }
    dir.normalize(); q.addScaledVector(dir, paso); pts.push(q.clone());
  }
  return pts;
}

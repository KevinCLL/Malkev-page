//# allFunctionsCalledOnLoad
// almanaque.js · Efemérides analíticas jerárquicas (JS puro)
//
// Un almanaque es una foto inmutable de las órbitas del sistema: sirve para saber dónde está
// (y cómo se mueve) cualquier cuerpo en cualquier fecha. Cada órbita es relativa al núcleo del
// cuerpo padre y el baricentro se reparte entre masas, así que hasta las estrellas bailan.
// Al volver del modo n-cuerpos se crea otro almanaque a partir del estado integrado.
//
// Todo va por índice (cuerpo.indice). El par de estrellas es un nodo virtual cuya órbita es la
// de su segunda componente respecto a la primera.

import { CONST, TAU, elementosDeEstado, estadoDeElementos, rotarAPlano, wrapPi } from './kepler.js';
import { GrupoSecular, precesionLuna, precesionRelativista } from './secular.js';

const { G } = CONST;

export class Almanaque {
  constructor({ cuerpos, raiz, padre, comp, orb, epoca = 0, perturbaciones = true, relatividad = true }) {
    const N = cuerpos.length;
    this.N = N; this.raiz = raiz.indice ?? raiz; this.epoca = epoca;
    this.perturbaciones = perturbaciones; this.relatividad = relatividad;
    this.padre = Int32Array.from(padre); this.comp = comp.slice(); this.orb = orb.slice();
    this.tipo = cuerpos.map((c) => c.tipo);
    this.vivo = Uint8Array.from(cuerpos, (c) => (c.destruido ? 0 : 1));
    this.m = Float64Array.from(cuerpos, (c) => (c.destruido ? 0 : c.masa));
    this.radio = Float64Array.from(cuerpos, (c) => c.radio); this.J2 = Float64Array.from(cuerpos, (c) => c.J2 || 0);
    // Satélites de cada cuerpo (las componentes de un par no cuentan como satélites)
    this.sats = cuerpos.map(() => []); this.masivos = cuerpos.map(() => []);
    for (let i = 0; i < N; i++) {
      const p = this.padre[i];
      if (p < 0 || !this.vivo[i] || (this.comp[p] && this.comp[p].includes(i))) continue;
      this.sats[p].push(i);
      if (this.m[i] > 0) this.masivos[p].push(i);
    }
    this.M = new Float64Array(N); // masa de cada subsistema
    const masa = (i) => {
      let s = this.m[i];
      if (this.comp[i]) for (const k of this.comp[i]) s += masa(k);
      for (const k of this.sats[i]) s += masa(k);
      return (this.M[i] = s);
    };
    masa(this.raiz);
    this.orden = []; // los padres, antes que sus satélites
    const visitar = (i) => { this.orden.push(i); if (this.comp[i]) this.comp[i].forEach(visitar); this.sats[i].forEach(visitar); };
    visitar(this.raiz);
    // μ de cada órbita con las masas definitivas; el periodo manda y a se ajusta
    for (const i of this.orden) {
      const o = this.orb[i];
      if (!o) continue;
      const mu = G * (this.comp[i] ? this.M[this.comp[i][0]] + this.M[this.comp[i][1]] : this.masaNucleo(this.padre[i]) + (this.m[i] > 0 ? this.M[i] : 0));
      if (Math.abs(mu / o.mu - 1) > 1e-15) this.orb[i] = { ...o, mu, a: o.e < 1 ? Math.cbrt(mu / (o.n * o.n)) : -Math.cbrt(mu / (o.n * o.n)) };
    }
    this.grupo = new Array(N).fill(null); this.jGrupo = new Int32Array(N).fill(-1);
    this._perturbar();
    this._influencias();
    // Evaluador perezoso: guarda lo ya calculado para el instante actual
    this.t = NaN; this.marca = 0;
    this._sRel = new Int32Array(N).fill(-1); this._sBar = new Int32Array(N).fill(-1); this._sNuc = new Int32Array(N).fill(-1);
    this.relR = new Float64Array(3 * N); this.relV = new Float64Array(3 * N);
    this.barR = new Float64Array(3 * N); this.barV = new Float64Array(3 * N);
    this.nucR = new Float64Array(3 * N); this.nucV = new Float64Array(3 * N);
    this._r = [0, 0, 0]; this._v = [0, 0, 0]; this._el = {}; this._elP = {};
  }

  /** Masa que «ve» un satélite de i: la del cuerpo, o la de las dos componentes si es un par. */
  masaNucleo(i) { const c = this.comp[i]; return c ? this.M[c[0]] + this.M[c[1]] : this.m[i]; }

  /* ---------------- Perturbaciones ---------------- */

  _perturbar() {
    if (!this.perturbaciones) return;
    const { orb, padre, comp, M } = this;
    for (const nucleo of this.orden) {
      const ps = this.sats[nucleo].filter((i) => this.tipo[i] === 'planeta' && orb[i].e < 0.9 && orb[i].i < 0.6);
      if (!ps.length) continue;
      const Mc = this.masaNucleo(nucleo);
      const extra = ps.map((i) => {
        const o = orb[i]; let k = 0;
        const p = padre[nucleo];
        if (p >= 0 && comp[p] && comp[p].includes(nucleo)) { // la estrella compañera tira desde fuera
          const otra = comp[p][0] === nucleo ? comp[p][1] : comp[p][0], b = orb[p];
          k += 0.75 * (M[otra] / Mc) * o.n * (o.a / b.a) ** 3 * Math.pow(1 - b.e * b.e, -1.5);
        }
        if (comp[nucleo]) { // la binaria interior tira desde dentro
          const [a, b] = comp[nucleo], ob = orb[nucleo];
          k += 0.75 * o.n * ((M[a] * M[b]) / (Mc * Mc)) * (ob.a / o.a) ** 2 * (1 + 1.5 * ob.e * ob.e);
        }
        return { peri: k, nodo: -k };
      });
      const g = new GrupoSecular(ps.map((i) => ({ ...orb[i], masa: M[i] })), Mc, this.epoca, { relatividad: this.relatividad, extra });
      ps.forEach((i, j) => { this.grupo[i] = g; this.jGrupo[i] = j; });
    }
    for (const i of this.orden) {
      const o = orb[i];
      if (!o || this.grupo[i] || o.e >= 1) continue;
      if (this.tipo[i] === 'luna') {
        const p = padre[i], op = orb[p];
        const r = precesionLuna({ n: o.n, a: o.a, e: o.e, i: o.i, J2: o.local ? this.J2[p] : 0, Rp: this.radio[p], nPlaneta: op && this.tipo[p] === 'planeta' ? op.n : 0, mu: o.mu, relatividad: this.relatividad });
        orb[i] = { ...o, dO: r.dO, dw: r.dw };
      } else if (this.relatividad && !o.troyano) orb[i] = { ...o, dw: precesionRelativista(o.mu, o.a, o.e) };
    }
  }

  /** Esferas de influencia, radios de Hill y extensión de cada subsistema. */
  _influencias() {
    const { N, orb, comp, padre, M } = this;
    this.soi = new Float64Array(N); this.hill = new Float64Array(N); this.ext = new Float64Array(N); this.lejos2 = new Float64Array(N).fill(Infinity);
    for (const i of this.orden) {
      const p = padre[i];
      if (p < 0) { this.soi[i] = this.hill[i] = Infinity; }
      else if (comp[p] && comp[p].includes(i)) {
        // Estrella de un par: lóbulo de Roche (Eggleton) en el periastro
        const otra = comp[p][0] === i ? comp[p][1] : comp[p][0], o = orb[p], q = M[i] / M[otra], q23 = Math.pow(q, 2 / 3);
        this.soi[i] = this.hill[i] = (o.a * (1 - o.e) * 0.49 * q23) / (0.6 * q23 + Math.log(1 + Math.cbrt(q)));
      } else if (this.m[i] > 0) {
        const o = orb[i], Mn = this.masaNucleo(p), a = Math.abs(o.a);
        this.soi[i] = a * Math.pow(M[i] / Mn, 0.4);
        this.hill[i] = a * Math.max(0.01, 1 - Math.min(o.e, 0.99)) * Math.cbrt(M[i] / (3 * Mn));
      }
    }
    for (let q = this.orden.length - 1; q >= 0; q--) {
      const i = this.orden[q];
      let e = 0;
      if (comp[i]) { const o = orb[i]; e = Math.max(...comp[i].map((k) => Math.abs(o.a) * (1 + o.e) + this.ext[k])); }
      for (const s of this.masivos[i]) e = Math.max(e, Math.abs(orb[s].a) * (1 + Math.min(orb[s].e, 1)) + this.ext[s]);
      this.ext[i] = e;
      if (e > 0) this.lejos2[i] = (6 * e) ** 2;
    }
  }

  /** Periodo sidéreo del cuerpo i (Infinity si no está ligado). */
  periodo(i) { const o = this.orb[i]; return o && o.e < 1 ? TAU / o.n : Infinity; }

  /* ---------------- Órbitas ---------------- */

  /** Elementos (marco F) en t, con las perturbaciones seculares. Las lunas, en el plano de su planeta. */
  elementos(i, t, out = {}) {
    const o = this.orb[i];
    out.a = o.a; out.n = o.n; out.mu = o.mu;
    if (this.grupo[i]) return this.grupo[i].evaluar(this.jGrupo[i], t, out);
    const dt = t - o.epoca;
    out.e = o.e; out.i = o.i; out.O = o.O + o.dO * dt; out.w = o.w + o.dw * dt; out.M0 = o.M0; out.epoca = o.epoca;
    if (o.troyano) {
      // Libración en torno a L4/L5: la longitud oscila ±amp y el semieje la acompaña
      const T = o.troyano, p = this.elementos(T.planeta, t, this._elT || (this._elT = {}));
      const f = T.w * t + T.fase;
      const lon = p.O + p.w + p.M0 + p.n * (t - p.epoca) + (T.lado * Math.PI) / 3 + T.amp * Math.sin(f);
      out.a = p.a * (1 - ((2 / 3) * T.amp * T.w * Math.cos(f)) / p.n);
      out.M0 = lon - out.O - out.w; out.epoca = t; out.n = p.n + T.amp * T.w * Math.cos(f); out.mu = out.n * out.n * out.a ** 3;
    }
    return out;
  }

  /** Estado relativo (ejes de escena) de i respecto a su núcleo; en un par, de b respecto a a. */
  relativo(i, t, r, v) {
    const o = this.orb[i];
    if (o.efem) {
      const h = 1e-3, a = this._ra || (this._ra = [0, 0, 0]);
      if (v) { o.efem(t + h, v); o.efem(t - h, a); for (let k = 0; k < 3; k++) v[k] = (v[k] - a[k]) / (2 * h); }
      return o.efem(t, r);
    }
    const el = this.elementos(i, t, this._el || (this._el = {}));
    estadoDeElementos(el, el.mu, t, r, v);
    if (o.local) {
      const p = this.padre[i];
      if (this.orb[p]) { const ep = this.elementos(p, t, this._elP || (this._elP = {})); rotarAPlano(ep.i, ep.O, r); if (v) rotarAPlano(ep.i, ep.O, v); }
    }
    return r;
  }

  /* ---------------- Evaluador perezoso ---------------- */

  /** Fija el instante de las consultas siguientes. */
  en(t) { if (t !== this.t) { this.t = t; this.marca++; } return this; }

  _rel(i) {
    if (this._sRel[i] === this.marca) return;
    this._sRel[i] = this.marca;
    const r = this._r, v = this._v, q = 3 * i;
    this.relativo(i, this.t, r, v);
    this.relR[q] = r[0]; this.relR[q + 1] = r[1]; this.relR[q + 2] = r[2];
    this.relV[q] = v[0]; this.relV[q + 1] = v[1]; this.relV[q + 2] = v[2];
  }

  /** Baricentro del subsistema i. */
  _bar(i) {
    if (this._sBar[i] === this.marca) return;
    this._sBar[i] = this.marca;
    const { barR, barV, nucR, nucV, relR, relV, M } = this, q = 3 * i, p = this.padre[i];
    if (p < 0) { for (let k = 0; k < 3; k++) barR[q + k] = barV[q + k] = 0; return; }
    this._nuc(p);
    const c = this.comp[p];
    let s = i, f = 1;
    if (c && (c[0] === i || c[1] === i)) { const T = M[c[0]] + M[c[1]]; s = p; f = c[0] === i ? -M[c[1]] / T : M[c[0]] / T; }
    this._rel(s);
    for (let k = 0; k < 3; k++) { barR[q + k] = nucR[3 * p + k] + f * relR[3 * s + k]; barV[q + k] = nucV[3 * p + k] + f * relV[3 * s + k]; }
  }

  /** Centro del cuerpo i (el baricentro del subsistema menos el tirón de sus satélites). */
  _nuc(i) {
    if (this._sNuc[i] === this.marca) return;
    this._bar(i);
    this._sNuc[i] = this.marca;
    const { barR, barV, nucR, nucV, relR, relV, M } = this, q = 3 * i;
    let x = barR[q], y = barR[q + 1], z = barR[q + 2], u = barV[q], w = barV[q + 1], s = barV[q + 2];
    const sats = this.masivos[i], Mi = M[i];
    for (let k = 0; k < sats.length; k++) {
      const n = sats[k], b = 3 * n, f = M[n] / Mi;
      this._rel(n);
      x -= f * relR[b]; y -= f * relR[b + 1]; z -= f * relR[b + 2]; u -= f * relV[b]; w -= f * relV[b + 1]; s -= f * relV[b + 2];
    }
    nucR[q] = x; nucR[q + 1] = y; nucR[q + 2] = z; nucV[q] = u; nucV[q + 1] = w; nucV[q + 2] = s;
  }

  /** Posición baricéntrica (y velocidad) del cuerpo i en t. */
  estado(i, t, r, v) {
    this.en(t); this._nuc(i);
    const q = 3 * i;
    r[0] = this.nucR[q]; r[1] = this.nucR[q + 1]; r[2] = this.nucR[q + 2];
    if (v) { v[0] = this.nucV[q]; v[1] = this.nucV[q + 1]; v[2] = this.nucV[q + 2]; }
    return r;
  }

  /** Todas las posiciones y velocidades en t, en arrays planos de 3N. */
  evaluar(t, R, V) {
    this.en(t);
    for (const i of this.orden) {
      this._nuc(i);
      for (let k = 3 * i, e = k + 3; k < e; k++) { R[k] = this.nucR[k]; V[k] = this.nucV[k]; }
    }
  }

  /* ---------------- Gravedad ---------------- */

  /** Aceleración gravitatoria en x (baricéntrica) en el instante t. */
  aceleracion(t, x, out) {
    this.en(t);
    this._ax = this._ay = this._az = 0;
    this._tirar(this.raiz, x[0], x[1], x[2]);
    out[0] = this._ax; out[1] = this._ay; out[2] = this._az;
    return out;
  }

  _punto(m, X, q, x, y, z) {
    const dx = X[q] - x, dy = X[q + 1] - y, dz = X[q + 2] - z, r2 = dx * dx + dy * dy + dz * dz, k = (G * m) / (r2 * Math.sqrt(r2));
    this._ax += k * dx; this._ay += k * dy; this._az += k * dz;
  }

  _tirar(i, x, y, z) {
    const q = 3 * i;
    this._bar(i);
    if (this.lejos2[i] < Infinity) {
      // Subsistema lejano: basta con su masa total en el baricentro
      const dx = this.barR[q] - x, dy = this.barR[q + 1] - y, dz = this.barR[q + 2] - z;
      if (dx * dx + dy * dy + dz * dz > this.lejos2[i] && i !== this.raiz) { this._punto(this.M[i], this.barR, q, x, y, z); return; }
    }
    const c = this.comp[i], s = this.masivos[i];
    if (c) { this._tirar(c[0], x, y, z); this._tirar(c[1], x, y, z); }
    else if (this.m[i] > 0) { this._nuc(i); this._punto(this.m[i], this.nucR, q, x, y, z); }
    for (let k = 0; k < s.length; k++) this._tirar(s[k], x, y, z);
  }

  /** Índice del cuerpo que manda en x: se baja por las esferas de influencia. */
  dominante(t, x) { this.en(t); return this._descender(x, null, -1); }

  /** Igual, con posiciones dadas (el estado integrado) en vez de las del almanaque. */
  dominanteCon(R, x, excluir = -1) { return this._descender(x, R, excluir); }

  _descender(x, R, excluir) {
    const d2 = (i) => {
      let X = R;
      if (!X) { this._bar(i); X = this.barR; }
      const q = 3 * i;
      return (X[q] - x[0]) ** 2 + (X[q + 1] - x[1]) ** 2 + (X[q + 2] - x[2]) ** 2;
    };
    let i = this.raiz;
    for (;;) {
      let sig = -1, tiron = 0;
      if (this.comp[i]) for (const c of this.comp[i]) { const d = d2(c), f = this.M[c] / Math.max(d, 1e-30); if (d < this.soi[c] ** 2 && f > tiron) { tiron = f; sig = c; } }
      if (sig < 0) for (const s of this.masivos[i]) if (s !== excluir && d2(s) < this.soi[s] ** 2) { sig = s; break; }
      if (sig < 0) return i;
      i = sig;
    }
  }

  /* ---------------- Vuelta de n-cuerpos ---------------- */

  /** Longitud relativa y libración de un troyano a partir de su estado (o null si ya no libra). */
  libracion(iPlaneta, el, t) {
    const p = this.elementos(iPlaneta, t, {});
    const d = wrapPi(el.O + el.w + el.M0 - (p.O + p.w + p.M0 + p.n * (t - p.epoca))), lado = d > 0 ? 1 : -1, phi = d - (lado * Math.PI) / 3;
    const mu = this.M[iPlaneta] / (this.masaNucleo(this.padre[iPlaneta]) + this.M[iPlaneta]), w = p.n * Math.sqrt((27 / 4) * mu);
    const dphi = -1.5 * p.n * (el.a / p.a - 1), amp = Math.hypot(phi, dphi / w);
    if (!(amp < 0.75) || el.e > 0.4) return null;
    return { planeta: iPlaneta, lado, amp, fase: Math.atan2(phi, dphi / w) - w * t, w };
  }
}

export { elementosDeEstado };

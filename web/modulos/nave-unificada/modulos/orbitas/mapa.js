//# allFunctionsCalledOnLoad
// mapa.js · De la física a la pantalla (JS puro)
//
// Un sistema a escala real es casi todo vacío: si las órbitas caben en la pantalla, los planetas
// no se ven. El modo 'maqueta' reparte las órbitas como en un planetario de latón, una detrás de
// otra y con los cuerpos agrandados, encogiendo las distancias de forma suave y monótona por
// niveles (estrellas → planetas → lunas → superficie). El modo 'real' es lineal.
//
// Todas las direcciones se conservan, así que las conjunciones y los eclipses se ven alineados.

import { CONST, clamp, smooth } from './kepler.js';
import { esGaseosoTipo } from './cuerpos.js';

const { RADIO_SOL_UA } = CONST;

export class Mapa {
  constructor(sim, { modo = 'maqueta' } = {}) {
    this.sim = sim;
    this.modo = modo === 'real' ? 'real' : 'maqueta';
    this._medidas();
    const N = sim.cuerpos.length;
    this._D = new Float64Array(3 * N);
    this._t = NaN;
  }

  setModo(m) { this.modo = m === 'real' ? 'real' : 'maqueta'; this._t = NaN; }

  /* ---------------- Preparación ---------------- */

  _medidas() {
    const { sim } = this, { cuerpos, alm } = sim, N = cuerpos.length;
    const rp = this.radios = new Float64Array(N);
    for (const c of cuerpos) {
      if (c.tipo === 'estrella') rp[c.indice] = clamp(1.3 + 0.75 * Math.log10(c.radio / RADIO_SOL_UA + 0.02), 0.6, 2.6);
      else if (c.tipo === 'planeta') rp[c.indice] = esGaseosoTipo(c.subtipo) ? clamp(0.72 + ((c.radioKm - 20000) / 60000) * 0.4, 0.66, 1.2) : clamp(0.3 + ((c.radioKm - 1800) / 9200) * 0.3, 0.28, 0.62);
      else rp[c.indice] = c.tipo === 'cometa' ? 0.1 : c.tipo === 'troyano' ? 0.04 : 0;
    }
    for (const c of cuerpos) if (c.tipo === 'luna') { const p = sim.porId.get(c.padre), r = rp[p.indice] || 0.4; rp[c.indice] = clamp(0.8 * r * Math.pow(c.radioKm / p.radioKm, 0.75), 0.05, 0.34 * r); }

    this.tabla = new Array(N).fill(null); this.escalaPar = new Float64Array(N); this.alcance = new Float64Array(N);
    const nodos = (i, hijos, primero, hueco, borde) => {
      // Curva √distancia -> pantalla: superficie, satélites uno detrás de otro y borde del dominio
      const R = Math.max(cuerpos[i].radio, 1e-9), X = [0], Y = [0], poner = (d, y) => { const x = Math.sqrt(d); if (x > X[X.length - 1] * 1.0001 + 1e-9 && y > Y[Y.length - 1]) { X.push(x); Y.push(y); } };
      if (rp[i] > 0) poner(R, rp[i]);
      let y = primero, antes = 0;
      hijos.sort((a, b) => alm.orb[a].a - alm.orb[b].a).forEach((s, k) => { const alc = this.alcance[s]; y += k ? hueco(antes, alc) : 0; antes = alc; poner(alm.orb[s].a, y); });
      if (borde > 0) poner(borde, y + (hijos.length ? 0.7 : 0.9) * rp[i]);
      this.tabla[i] = curvaMonotona(X, Y);
      return Y[Y.length - 1];
    };
    const preparar = (i) => {
      const c = cuerpos[i], comp = alm.comp[i], r = rp[i];
      if (comp) comp.forEach(preparar);
      for (const s of alm.sats[i]) preparar(s);
      const hijos = alm.sats[i].filter((s) => (cuerpos[s].tipo === 'planeta' || cuerpos[s].tipo === 'luna') && alm.orb[s].e < 1);
      let dentro = 0;
      if (comp) {
        const o = alm.orb[i], [p, q] = comp, a = ((this.alcance[p] + this.alcance[q]) * 1.12) / (1 - Math.min(o.e, 0.8));
        this.escalaPar[i] = a / o.a; dentro = a * (1 + o.e) * 0.62 + Math.max(this.alcance[p], this.alcance[q]) * 0.6;
      }
      if (c.tipo === 'planeta' || c.tipo === 'luna') this.alcance[i] = nodos(i, hijos, r * 1.75, (a, b) => Math.max(0.42 * r, 1.3 * (a + b)), Number.isFinite(alm.soi[i]) ? alm.soi[i] : 40 * c.radio);
      else if (c.tipo === 'estrella' || c.virtual) {
        const primero = Math.max(dentro + 1.2, r * 1.5 + 0.9), fin = nodos(i, hijos, hijos.length ? Math.max(primero, primero - 0.5 + 0.6 * this.alcance[hijos[0]]) : r * 1.3, (a, b) => Math.max(1.35, 0.42 * (a + b) + 0.55), 0);
        this.alcance[i] = Math.max(fin + (hijos.length ? 0.7 : 0), dentro, r * 1.4);
      } else this.alcance[i] = r;
    };
    preparar(alm.raiz);
    // Escala lineal del modo real: el planeta más lejano, a 40 unidades
    let lejos = 0;
    for (const i of alm.orden) if (cuerpos[i].tipo === 'planeta' || cuerpos[i].virtual) { const o = alm.orb[i]; if (o) lejos = Math.max(lejos, Math.abs(o.a) * (1 + Math.min(o.e, 1))); }
    this.escalaReal = 40 / (lejos || 1);
  }

  /** Distancia al nodo i -> pantalla. */
  _f(i, d) { return this.tabla[i] ? this.tabla[i](Math.sqrt(d)) : d; }

  /** Distancia física desde un núcleo (UA) -> pantalla; para anillos, zonas y cinturones. */
  distancia(idNodo, aUA) {
    const i = this.sim.porId.get(idNodo)?.indice ?? this.sim.alm.raiz;
    return this.modo === 'real' ? aUA * this.escalaReal : this._f(i, aUA);
  }

  /* ---------------- Proyección de un estado completo ---------------- */

  _proyectar(R, D) {
    const { alm } = this.sim;
    if (this.modo === 'real') { const S = this.escalaReal, o = 3 * alm.raiz; for (let k = 0; k < R.length; k += 3) { D[k] = (R[k] - R[o]) * S; D[k + 1] = (R[k + 1] - R[o + 1]) * S; D[k + 2] = (R[k + 2] - R[o + 2]) * S; } return D; }
    for (const i of alm.orden) {
      const q = 3 * i;
      if (i === alm.raiz) D[q] = D[q + 1] = D[q + 2] = 0;
      const c = alm.comp[i];
      if (c) {
        const a = 3 * c[0], b = 3 * c[1], S = this.escalaPar[i], T = alm.M[c[0]] + alm.M[c[1]], fa = alm.M[c[1]] / T, fb = alm.M[c[0]] / T;
        for (let k = 0; k < 3; k++) { const d = (R[b + k] - R[a + k]) * S; D[a + k] = D[q + k] - fa * d; D[b + k] = D[q + k] + fb * d; }
      }
      for (const s of alm.sats[i]) {
        const p = 3 * s, x = R[p] - R[q], y = R[p + 1] - R[q + 1], z = R[p + 2] - R[q + 2], d = Math.sqrt(x * x + y * y + z * z), f = d > 0 ? this._f(i, d) / d : 0;
        D[p] = D[q] + x * f; D[p + 1] = D[q + 1] + y * f; D[p + 2] = D[q + 2] + z * f;
      }
    }
    return D;
  }

  _alDia() {
    const { sim } = this;
    if (this._t !== sim.t || this._ver !== sim.version) { this._t = sim.t; this._ver = sim.version; this._proyectar(sim.estado.r, this._D); }
    return this._D;
  }

  /** Radio en pantalla del borde físico (alm.ext) del subsistema k. */
  _borde(k) { const { alm } = this.sim; return alm.comp[k] && !alm.sats[k].length ? this.escalaPar[k] * alm.ext[k] : this._f(k, alm.ext[k]); }

  /**
   * Punto físico -> pantalla, visto desde el nodo i y bajando hacia los cuerpos cercanos. Dentro de la
   * esfera de influencia de un satélite manda su mapa, que ocupa mucho más de lo que le tocaría; fuera,
   * el mapa general se aparta para dejarle sitio, de modo que acercarse a un cuerpo siempre es acercarse.
   */
  _punto(i, r, R, D, out) {
    const { alm } = this.sim, q = 3 * i, c = alm.comp[i], cerca = [];
    if (c) this._entreDos(i, c, r, R, D, out);
    else {
      const x = r[0] - R[q], y = r[1] - R[q + 1], z = r[2] - R[q + 2], d = Math.sqrt(x * x + y * y + z * z), f = d > 0 ? this._f(i, d) / d : 0;
      out[0] = D[q] + x * f; out[1] = D[q + 1] + y * f; out[2] = D[q + 2] + z * f;
    }
    for (const s of alm.masivos[i]) {
      const p = 3 * s, gx = out[0] - D[p], gy = out[1] - D[p + 1], gz = out[2] - D[p + 2], a = Math.hypot(gx, gy, gz);
      if (a > 4 * this.alcance[s]) continue; // a partir de ahí el empujón es inapreciable
      const x = r[0] - R[p], y = r[1] - R[p + 1], z = r[2] - R[p + 2], e = Math.hypot(x, y, z), soi = alm.soi[s], k = e > soi ? soi / e : 1;
      const l = this._punto(s, [R[p] + x * k, R[p + 1] + y * k, R[p + 2] + z * k], R, D, [0, 0, 0]), lx = l[0] - D[p], ly = l[1] - D[p + 1], lz = l[2] - D[p + 2], b = Math.hypot(lx, ly, lz);
      if (!(b > 0)) { cerca.push([0, -gx, -gy, -gz]); continue; }
      // Distancia: máximo suave de las dos; rumbo: del mapa que manda
      const an = a ** 8, bn = b ** 8, rho = (an + bn) ** 0.125, wa = a > 0 ? an / a : 0, wb = bn / b;
      let ux = lx * wb + gx * wa, uy = ly * wb + gy * wa, uz = lz * wb + gz * wa; const u = Math.hypot(ux, uy, uz) || 1;
      ux *= rho / u; uy *= rho / u; uz *= rho / u;
      cerca.push([smooth(1, 4, e / soi), ux - gx, uy - gy, uz - gz]);
    }
    for (let k = 0; k < cerca.length; k++) {
      let w = 1; for (let j = 0; j < cerca.length; j++) if (j !== k) w *= cerca[j][0]; // dentro del dominio de otro, este no opina
      out[0] += w * cerca[k][1]; out[1] += w * cerca[k][2]; out[2] += w * cerca[k][3];
    }
    return out;
  }

  /** Entre dos estrellas: cada una con su maqueta, y el hueco que las separa repartido entre ambas. */
  _entreDos(i, c, r, R, D, out) {
    const { alm } = this.sim, q = 3 * i, S = this.escalaPar[i], [A, B] = c, sep = Math.hypot(R[3 * B] - R[3 * A], R[3 * B + 1] - R[3 * A + 1], R[3 * B + 2] - R[3 * A + 2]);
    const xA = Math.min(alm.ext[A], 0.45 * sep), xB = Math.min(alm.ext[B], 0.45 * sep), hueco = Math.max(S * sep - this._borde(A) - this._borde(B), 0.05 * S * sep) / Math.max(sep - xA - xB, 0.05 * sep);
    const e = c.map((s) => Math.hypot(r[0] - R[3 * s], r[1] - R[3 * s + 1], r[2] - R[3 * s + 2])), fA = Math.max(e[0] - xA, 0), fB = Math.max(e[1] - xB, 0), wB = fA + fB > 0 ? smooth(0, 1, fA / (fA + fB)) : 0;
    const local = (s, d, x, w, o) => {
      if (w <= 0) return;
      const p = 3 * s, k = d > x ? x / d : 1, l = this._punto(s, [R[p] + (r[0] - R[p]) * k, R[p + 1] + (r[1] - R[p + 1]) * k, R[p + 2] + (r[2] - R[p + 2]) * k], R, D, [0, 0, 0]);
      const m = d > x ? Math.hypot(l[0] - D[p], l[1] - D[p + 1], l[2] - D[p + 2]) : 0, g = m > 0 ? 1 + (hueco * (d - x)) / m : 1;
      for (let j = 0; j < 3; j++) o[j] += w * (D[p + j] + (l[j] - D[p + j]) * g);
    };
    const o = [0, 0, 0]; local(A, e[0], xA, 1 - wB, o); local(B, e[1], xB, wB, o);
    // Lejos de las dos manda la escala del par (o la de sus planetas, si gira algo alrededor)
    const x = r[0] - R[q], y = r[1] - R[q + 1], z = r[2] - R[q + 2], d = Math.sqrt(x * x + y * y + z * z);
    const w = smooth(1.3, 2.6, (e[0] + e[1]) / sep) * smooth(0, 0.3 * sep, Math.min(fA, fB)), f = alm.sats[i].length && d > 0 ? S + (this._f(i, d) / d - S) * smooth(0.8 * sep, 2 * sep, d) : S;
    out[0] = o[0] + (D[q] + x * f - o[0]) * w; out[1] = o[1] + (D[q + 1] + y * f - o[1]) * w; out[2] = o[2] + (D[q + 2] + z * f - o[2]) * w;
  }

  /* ---------------- API ---------------- */

  /** Posición en pantalla de un cuerpo (o de 'nave') con el estado actual. */
  posicion(id, out = [0, 0, 0]) {
    if (id === 'nave') return this.punto(this.sim.nave.r, out);
    const c = typeof id === 'string' ? this.sim.porId.get(id) : id;
    if (!c) return out;
    const D = this._alDia(), q = 3 * c.indice;
    out[0] = D[q]; out[1] = D[q + 1]; out[2] = D[q + 2];
    return out;
  }

  /** Un punto baricéntrico cualquiera (UA) -> pantalla, con el estado actual. */
  punto(r, out = [0, 0, 0]) {
    const D = this._alDia(), R = this.sim.estado.r, { alm } = this.sim;
    if (this.modo === 'real') { const o = 3 * alm.raiz, S = this.escalaReal; for (let k = 0; k < 3; k++) out[k] = (r[k] - R[o + k]) * S; return out; }
    return this._punto(alm.raiz, r, R, D, out);
  }

  /** Radio de dibujo de un cuerpo. */
  radio(id) {
    const c = typeof id === 'string' ? this.sim.porId.get(id) : id;
    if (!c) return 0.12;
    return this.modo === 'real' ? c.radio * this.escalaReal : this.radios[c.indice] || 0.1;
  }

  /** Órbita osculadora actual en pantalla, relativa a la posición en pantalla de su centro (3n). */
  orbita(id, n = 192, out = new Float32Array(3 * n)) {
    const { sim } = this, D = this._alDia(), { alm } = sim;
    if (id === 'nave') {
      const rel = sim.orbitaNave(n), c = sim.porId.get(sim.nave.dominante), p = sim.pos(c.id), q = 3 * c.indice, a = [0, 0, 0], b = [0, 0, 0];
      for (let k = 0; k < n; k++) { for (let j = 0; j < 3; j++) a[j] = p[j] + rel[3 * k + j]; this.punto(a, b); for (let j = 0; j < 3; j++) out[3 * k + j] = b[j] - D[q + j]; }
      return out;
    }
    const c = typeof id === 'string' ? sim.porId.get(id) : id;
    if (!c || !c.padre) return out.fill(0);
    const p = sim.porId.get(c.padre), comp = alm.comp[p.indice];
    if (comp && comp.includes(c.indice)) {
      const rel = sim.orbitaRelativa(p.id, n), T = alm.M[comp[0]] + alm.M[comp[1]], f = (comp[0] === c.indice ? -alm.M[comp[1]] : alm.M[comp[0]]) / T, S = this.modo === 'real' ? this.escalaReal : this.escalaPar[p.indice];
      for (let k = 0; k < 3 * n; k++) out[k] = f * S * rel[k];
      return out;
    }
    const rel = sim.orbitaRelativa(c.id, n);
    for (let k = 0; k < 3 * n; k += 3) {
      const d = Math.hypot(rel[k], rel[k + 1], rel[k + 2]), f = this.modo === 'real' ? this.escalaReal : d > 0 ? this._f(p.indice, d) / d : 0;
      out[k] = rel[k] * f; out[k + 1] = rel[k + 1] * f; out[k + 2] = rel[k + 2] * f;
    }
    return out;
  }

  /**
   * Trayectoria (salida de predict o plan.prediccion) en pantalla, relativa a la posición en
   * pantalla del cuerpo `idCentro`: así no baila mientras el centro se mueve.
   */
  trayectoria(pred, idCentro) { let x; const g = this.trayectoriaPorPartes(pred, idCentro); do x = g.next(); while (!x.done); return x.value; }

  /** Lo mismo como generador: hay que colocar el sistema entero en cada punto, y son cientos. */
  *trayectoriaPorPartes(pred, idCentro) {
    const { sim } = this, { alm } = pred, N = 3 * sim.cuerpos.length, n = pred.tiempos.length, out = new Float32Array(3 * n), R = new Float64Array(N), V = new Float64Array(N), D = new Float64Array(N), p = [0, 0, 0], s = [0, 0, 0], c = 3 * (sim.porId.get(idCentro)?.indice ?? alm.raiz), z = 3 * alm.raiz;
    let previo = NaN;
    for (let k = 0; k < n; k++) {
      const t = pred.tiempos[k];
      if (!(k % 16) && k) yield;
      if (t !== previo) { alm.evaluar(t, R, V); this._proyectar(R, D); previo = t; }
      for (let j = 0; j < 3; j++) p[j] = pred.puntos[3 * k + j];
      if (this.modo === 'real') for (let j = 0; j < 3; j++) s[j] = (p[j] - R[z + j]) * this.escalaReal; else this._punto(alm.raiz, p, R, D, s);
      for (let j = 0; j < 3; j++) out[3 * k + j] = s[j] - D[c + j];
    }
    return out;
  }

  /** Radio total en pantalla del subsistema de un núcleo (sin id, el sistema entero). */
  extensionDe(id) {
    const { alm } = this.sim, i = this.sim.porId.get(id)?.indice ?? alm.raiz;
    if (this.modo !== 'real') return this.alcance[i];
    let m = 6 * this.sim.cuerpos[i].radio;
    for (const s of alm.sats[i]) if (this.sim.cuerpos[s].tipo !== 'cometa') m = Math.max(m, Math.abs(alm.orb[s].a) * (1 + Math.min(alm.orb[s].e, 0.99)));
    if (alm.comp[i]) m = Math.max(m, alm.orb[i].a * (1 + alm.orb[i].e));
    return m * this.escalaReal;
  }
  get extension() { return this.extensionDe(this.sim.raiz.id); }
}

/** Interpolación cúbica monótona (Fritsch-Carlson); más allá del último nodo sigue recta. */
function curvaMonotona(X, Y) {
  const n = X.length;
  if (n === 1) return (x) => 10 * x;
  const h = [], d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) { h.push(X[i + 1] - X[i]); d.push((Y[i + 1] - Y[i]) / h[i]); }
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) { const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i]); }
  const fin = Math.max(m[n - 1], 1e-3) * 0.8;
  return (x) => {
    if (x >= X[n - 1]) return Y[n - 1] + fin * (x - X[n - 1]);
    let i = 0; while (i < n - 2 && x > X[i + 1]) i++;
    const t = (x - X[i]) / h[i], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * Y[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (3 * t2 - 2 * t3) * Y[i + 1] + (t3 - t2) * h[i] * m[i + 1];
  };
}

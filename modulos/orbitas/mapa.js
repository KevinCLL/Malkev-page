// mapa.js · De la física a la pantalla (JS puro)
//
// Un sistema a escala real es casi todo vacío: si las órbitas caben en la pantalla, los planetas
// no se ven. El modo 'comprimido' encoge las distancias de forma suave y monótona, por niveles
// (estrellas → planetas → lunas), con la misma tabla que usa la escena de sistemas-estelares:
// el planetario es una maqueta de lo que se ve por la ventana. El modo 'real' es lineal.
//
// Todas las direcciones se conservan, así que las conjunciones y los eclipses se ven alineados.

import { CONST, clamp, smooth } from './kepler.js';
import { esGaseosoTipo } from './cuerpos.js';

const { RADIO_SOL_UA } = CONST;
const K = 11; // unidades de pantalla por √UA (la constante de sistemas-estelares)

export class Mapa {
  constructor(sim, { modo = 'comprimido' } = {}) {
    this.sim = sim;
    this.modo = modo === 'real' ? 'real' : 'comprimido';
    this._medidas();
    const N = sim.cuerpos.length;
    this._D = new Float64Array(3 * N); this._R2 = new Float64Array(3 * N); this._V2 = new Float64Array(3 * N); this._D2 = new Float64Array(3 * N);
    this._t = NaN;
  }

  setModo(m) { this.modo = m === 'real' ? 'real' : 'comprimido'; this._t = NaN; }

  /* ---------------- Preparación ---------------- */

  _medidas() {
    const { sim } = this, { cuerpos, alm } = sim, spec = sim.meta, N = cuerpos.length;
    // Radios de dibujo
    const rp = this.radios = new Float64Array(N);
    for (const c of cuerpos) {
      if (c.tipo === 'estrella') rp[c.indice] = c.datos?.radio ?? 1.15 + 2.1 * Math.log10(1 + 2 * (c.radio / RADIO_SOL_UA));
      else if (c.tipo === 'planeta') rp[c.indice] = c.datos?.radio ?? (esGaseosoTipo(c.subtipo) ? clamp(1.35 + ((c.radioKm - 24000) / 61000) * 1.15, 1.3, 2.5) : clamp(0.42 + ((c.radioKm - 1800) / 9200) * 0.62, 0.42, 1.05));
      else rp[c.indice] = c.tipo === 'cometa' ? 0.14 : c.tipo === 'troyano' ? 0.05 : 0;
    }
    for (const c of cuerpos) if (c.tipo === 'luna') { const p = sim.porId.get(c.padre), r = rp[p.indice] || 0.6; rp[c.indice] = clamp(r * (c.radioKm / p.radioKm), 0.05, r * 0.6); }

    // Tablas √UA -> pantalla de cada núcleo (estrella o par)
    const nucleoSpec = new Map(), leer = (n) => { if (!n) return; if (n.nucleoEscena != null) nucleoSpec.set(n.id, n.nucleoEscena); if (n.tipo === 'par') { leer(n.a); leer(n.b); } };
    leer(spec.jerarquia);
    this.nucleo = new Float64Array(N); this.tabla = new Array(N).fill(null); this.escalaPar = new Float64Array(N); this.alcance = new Float64Array(N);
    const alcanceLunas = (i) => { let m = rp[i] * 1.6; for (const s of alm.masivos[i]) m = Math.max(m, this._fLuna(i, Math.abs(alm.orb[s].a) * (1 + alm.orb[s].e)) + rp[s]); return m; };
    const preparar = (i) => {
      const c = cuerpos[i], comp = alm.comp[i];
      if (comp) comp.forEach(preparar);
      this.nucleo[i] = nucleoSpec.get(c.id) ?? (comp ? (this.nucleo[comp[0]] + this.nucleo[comp[1]]) * 1.3 + 2.5 : rp[i] * 1.6 + 1.2);
      const ps = alm.sats[i].filter((s) => cuerpos[s].tipo === 'planeta').sort((a, b) => alm.orb[a].a - alm.orb[b].a);
      const X = [0], Y = [this.nucleo[i]]; let antes = this.nucleo[i], hueco = 0;
      for (const p of ps) {
        const o = cuerpos[p].datos?.orbita ?? {}, a = o.aUA ?? alm.orb[p].a, alc = alcanceLunas(p);
        const d = o.aEscena > 0 ? o.aEscena : Math.max(this.nucleo[i] + K * Math.sqrt(a), antes + hueco + alc + 0.8);
        antes = d; hueco = alc; this.alcance[p] = alc;
        const x = Math.sqrt(a);
        if (x > X[X.length - 1] + 1e-9 && d > Y[Y.length - 1]) { X.push(x); Y.push(d); }
      }
      this.tabla[i] = curvaMonotona(X, Y);
      let ext = Y[Y.length - 1] + (ps.length ? this.alcance[ps[ps.length - 1]] : this.nucleo[i] * 0.5);
      if (comp) {
        const o = c.datos?.orbita ?? {}, oa = alm.orb[i], a = o.aUA ?? oa.a, [p, q] = comp;
        const aEsc = o.aEscena > 0 ? o.aEscena : Math.max((a < 1 ? 8 : 2.2 * K) * Math.sqrt(a), ((this.alcance[p] + this.alcance[q]) * 1.15) / (1 - Math.min(oa.e, 0.9)));
        this.escalaPar[i] = aEsc / a;
        ext = Math.max(ext, aEsc * (1 + oa.e) * 0.6 + Math.max(this.alcance[p], this.alcance[q]));
      }
      this.alcance[i] = ext;
    };
    preparar(alm.raiz);
    // Escala lineal del modo real: el planeta más lejano, a 100 unidades
    let lejos = 0;
    for (const i of alm.orden) if (cuerpos[i].tipo === 'planeta' || cuerpos[i].virtual) { const o = alm.orb[i]; if (o) lejos = Math.max(lejos, Math.abs(o.a) * (1 + Math.min(o.e, 1))); }
    this.escalaReal = 100 / (lejos || 1);
  }

  /* ---------------- Funciones de compresión ---------------- */

  /** Distancia a un planeta o luna -> pantalla (en radios de dibujo del cuerpo). */
  _fLuna(i, d) {
    const x = d / Math.max(this.sim.cuerpos[i].radio, 1e-12);
    return (this.radios[i] || 0.1) * (x <= 1 ? x : Math.sqrt((x - 1) / 1.25 + 1));
  }

  /** Distancia al núcleo i -> pantalla. */
  _f(i, d) {
    const c = this.sim.cuerpos[i];
    if (c.tipo === 'planeta' || c.tipo === 'luna') return this._fLuna(i, d);
    return this.tabla[i] ? this.tabla[i](Math.sqrt(d)) : this.nucleo[i] + K * Math.sqrt(d);
  }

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

  /** Punto físico -> pantalla, visto desde el nodo i y bajando hacia los cuerpos cercanos. */
  _punto(i, r, R, D, out) {
    const { alm } = this.sim, q = 3 * i, x = r[0] - R[q], y = r[1] - R[q + 1], z = r[2] - R[q + 2], d = Math.sqrt(x * x + y * y + z * z), c = alm.comp[i];
    let f;
    if (c) {
      const S = this.escalaPar[i], sep = Math.hypot(R[3 * c[1]] - R[3 * c[0]], R[3 * c[1] + 1] - R[3 * c[0] + 1], R[3 * c[1] + 2] - R[3 * c[0] + 2]);
      f = S;
      if (alm.sats[i].length && d > 0) f = S + (this._f(i, d) / d - S) * smooth(0.8 * sep, 2 * sep, d);
    } else f = d > 0 ? this._f(i, d) / d : 0;
    out[0] = D[q] + x * f; out[1] = D[q + 1] + y * f; out[2] = D[q + 2] + z * f;
    // ¿Hay algún satélite (o estrella del par) cerca? Su mapa local se impone poco a poco
    let mejor = -1, w = 0;
    const mirar = (s, cerca, lejos) => {
      const p = 3 * s, e = Math.hypot(r[0] - R[p], r[1] - R[p + 1], r[2] - R[p + 2]);
      if (e >= lejos) return;
      const u = e <= cerca ? 1 : 1 - smooth(0, 1, Math.log(e / cerca) / Math.log(lejos / cerca));
      if (u > w) { w = u; mejor = s; }
    };
    if (c) for (const s of c) { const otra = c[0] === s ? c[1] : c[0], sep = Math.hypot(R[3 * otra] - R[3 * s], R[3 * otra + 1] - R[3 * s + 1], R[3 * otra + 2] - R[3 * s + 2]); mirar(s, Math.min(Math.max(1.3 * alm.ext[s], 0.12 * sep), 0.3 * sep), 0.48 * sep); }
    for (const s of alm.masivos[i]) { const a = Math.abs(alm.orb[s].a), soi = alm.soi[s]; mirar(s, 0.6 * soi, Math.max(0.35 * a, 1.2 * soi)); }
    if (mejor >= 0) { const l = this._punto(mejor, r, R, D, [0, 0, 0]); for (let k = 0; k < 3; k++) out[k] += (l[k] - out[k]) * w; }
    return out;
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
  trayectoria(pred, idCentro) {
    const { sim } = this, { alm } = pred, n = pred.tiempos.length, out = new Float32Array(3 * n), R = this._R2, D = this._D2, p = [0, 0, 0], s = [0, 0, 0], c = 3 * (sim.porId.get(idCentro)?.indice ?? alm.raiz), z = 3 * alm.raiz;
    let previo = NaN;
    for (let k = 0; k < n; k++) {
      const t = pred.tiempos[k];
      if (t !== previo) { alm.evaluar(t, R, this._V2); this._proyectar(R, D); previo = t; }
      for (let j = 0; j < 3; j++) p[j] = pred.puntos[3 * k + j];
      if (this.modo === 'real') for (let j = 0; j < 3; j++) s[j] = (p[j] - R[z + j]) * this.escalaReal; else this._punto(alm.raiz, p, R, D, s);
      for (let j = 0; j < 3; j++) out[3 * k + j] = s[j] - D[c + j];
    }
    return out;
  }

  /** Radio total en pantalla del subsistema de un núcleo (sin id, el sistema entero). */
  extensionDe(id) { const i = this.sim.porId.get(id)?.indice ?? this.sim.alm.raiz; return this.modo === 'real' ? 100 : this.alcance[i]; }
  get extension() { return this.extensionDe(this.sim.raiz.id); }
}

/** Interpolación cúbica monótona (Fritsch-Carlson); más allá del último nodo sigue recta. */
function curvaMonotona(X, Y) {
  const n = X.length;
  if (n === 1) return (x) => Y[0] + K * x;
  const h = [], d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) { h.push(X[i + 1] - X[i]); d.push((Y[i + 1] - Y[i]) / h[i]); }
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) { const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1]; m[i] = (a + b) / (a / d[i - 1] + b / d[i]); }
  const fin = Math.max(K, Math.min(m[n - 1], 3 * K));
  return (x) => {
    if (x >= X[n - 1]) return Y[n - 1] + fin * (x - X[n - 1]);
    let i = 0; while (i < n - 2 && x > X[i + 1]) i++;
    const t = (x - X[i]) / h[i], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * Y[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (3 * t2 - 2 * t3) * Y[i + 1] + (t3 - t2) * h[i] * m[i + 1];
  };
}

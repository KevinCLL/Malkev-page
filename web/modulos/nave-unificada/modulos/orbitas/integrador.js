// integrador.js · N-cuerpos con el esquema de Hermite de 4.º orden (JS puro)
//
// Cada cuerpo lleva su propio paso de tiempo, en bloques de potencias de dos: una luna rápida solo
// obliga a frenar a su planeta, no a los demás. Los choques se detectan durante el paso y los
// resuelve quien llama (fusión de masas).

import { CONST } from './kepler.js';

const { G } = CONST;
const TICKS = 2 ** 40;   // resolución temporal dentro de cada avance
const NIVEL_MAX = 34;
const PASO_MAX = 2e4;    // días

export class Hermite {
  constructor({ eta = 0.015 } = {}) {
    this.eta = eta;
    this.N = 0;
    this.coste = 2e-5;   // ms por interacción (se recalibra sobre la marcha)
    this.choques = [];
  }

  /** cuerpos: [{ masa, radio }] · x, v: Float64Array(3N) (se copian). */
  iniciar(t, cuerpos, x, v) {
    const N = cuerpos.length;
    this.N = N; this.t = t;
    this.m = Float64Array.from(cuerpos, (c) => c.masa); this.radio = Float64Array.from(cuerpos, (c) => c.radio);
    this.x = Float64Array.from(x); this.v = Float64Array.from(v);
    for (const k of ['a', 'j', 'xp', 'vp']) this[k] = new Float64Array(3 * N);
    this.tau = new Float64Array(N); this.paso = new Float64Array(N); this.deseado = new Float64Array(N);
    this.muerto = new Uint8Array(N);
    this.masivos = []; for (let n = 0; n < N; n++) if (this.m[n] > 0) this.masivos.push(n);
    this.choques = [];
    this._f = new Float64Array(6);
    this._reiniciarFuerzas();
  }

  /** Aceleraciones de partida y primer paso prudente: el menor de los tiempos de paso y de caída entre parejas. */
  _reiniciarFuerzas() {
    const f = this._f, { x, v, m } = this;
    for (let n = 0; n < this.N; n++) {
      if (this.muerto[n]) { this.deseado[n] = PASO_MAX; continue; }
      this._fuerza(n, this.x, this.v, f);
      for (let k = 0; k < 3; k++) { this.a[3 * n + k] = f[k]; this.j[3 * n + k] = f[3 + k]; }
      let q = Infinity;
      for (const k of this.masivos) if (k !== n) {
        const a = 3 * n, b = 3 * k, r2 = (x[a] - x[b]) ** 2 + (x[a + 1] - x[b + 1]) ** 2 + (x[a + 2] - x[b + 2]) ** 2, v2 = (v[a] - v[b]) ** 2 + (v[a + 1] - v[b + 1]) ** 2 + (v[a + 2] - v[b + 2]) ** 2;
        q = Math.min(q, r2 / (v2 || 1e-300), r2 ** 1.5 / (G * (m[n] + m[k])));
      }
      this.deseado[n] = Math.min(0.3 * Math.sqrt(this.eta * q), PASO_MAX);
    }
  }

  _fuerza(n, X, V, f) {
    let ax = 0, ay = 0, az = 0, jx = 0, jy = 0, jz = 0, tc = Infinity;
    const mn = this.m[n], i = 3 * n, xi = X[i], yi = X[i + 1], zi = X[i + 2], ui = V[i], vi = V[i + 1], wi = V[i + 2];
    const ms = this.masivos, m = this.m, R = this.radio, Rn = R[n];
    for (let q = 0; q < ms.length; q++) {
      const k = ms[q];
      if (k === n) continue;
      const p = 3 * k;
      const dx = X[p] - xi, dy = X[p + 1] - yi, dz = X[p + 2] - zi;
      const du = V[p] - ui, dv = V[p + 1] - vi, dw = V[p + 2] - wi;
      const r2 = dx * dx + dy * dy + dz * dz, r = Math.sqrt(r2), s = Rn + R[k];
      if (r < s) this._chocar(n, k);
      const g = (G * m[k]) / (r2 * r), b = (3 * (dx * du + dy * dv + dz * dw)) / r2;
      if (m[k] > 1e-8 * mn) { const q3 = (r2 * r) / (mn + m[k]); if (q3 < tc) tc = q3; }
      ax += g * dx; ay += g * dy; az += g * dz;
      jx += g * (du - b * dx); jy += g * (dv - b * dy); jz += g * (dw - b * dz);
    }
    f[0] = ax; f[1] = ay; f[2] = az; f[3] = jx; f[4] = jy; f[5] = jz;
    this._tc = tc / G; // cuadrado del tiempo orbital de su pareja más apretada
  }

  _chocar(n, k) {
    const a = Math.min(n, k), b = Math.max(n, k);
    for (const c of this.choques) if (c[0] === a && c[1] === b) return;
    this.choques.push([a, b]);
  }

  /** Interacciones que costará avanzar D días (estimación). */
  estimar(D) {
    const d = Math.abs(D);
    let s = 0;
    for (let n = 0; n < this.N; n++) if (!this.muerto[n]) s += Math.max(1, (1.4 * d) / this.deseado[n]);
    return s * this.masivos.length;
  }

  /** Avanza el conjunto exactamente D días (con signo). Devuelve el número de interacciones. */
  avanzar(D) {
    const { N, x, v, a, j, xp, vp, tau, paso, deseado, m, muerto, masivos } = this, d = Math.abs(D);
    if (!(d > 0)) return 0;
    const h = D / TICKS, f = this._f, f2 = this._f2 || (this._f2 = new Float64Array(6));
    const nivel = (dt) => { const k = Math.ceil(Math.log2(d / dt)); return k < 0 ? 0 : k > NIVEL_MAX ? NIVEL_MAX : k; };
    for (let n = 0; n < N; n++) { paso[n] = TICKS / 2 ** nivel(deseado[n]); tau[n] = muerto[n] ? TICKS : 0; }
    let activos = this._activos || (this._activos = []), evals = 0;
    for (;;) {
      let T = Infinity;
      for (let n = 0; n < N; n++) if (tau[n] < TICKS) { const q = tau[n] + paso[n]; if (q < T) T = q; }
      if (T > TICKS) break;
      activos.length = 0;
      for (let n = 0; n < N; n++) if (tau[n] < TICKS && tau[n] + paso[n] === T) activos.push(n);
      // Predicción de Taylor de los cuerpos con masa y de los que toca corregir
      const predecir = (n) => {
        const dt = (T - tau[n]) * h, d2 = (dt * dt) / 2, d3 = (d2 * dt) / 3;
        for (let q = 3 * n, e = q + 3; q < e; q++) { xp[q] = x[q] + v[q] * dt + a[q] * d2 + j[q] * d3; vp[q] = v[q] + a[q] * dt + j[q] * d2; }
      };
      for (let q = 0; q < masivos.length; q++) predecir(masivos[q]);
      for (let q = 0; q < activos.length; q++) if (m[activos[q]] === 0) predecir(activos[q]);
      // Dos correcciones: con la segunda, el esquema es casi reversible y la energía no deriva
      for (let vuelta = 0; vuelta < 2; vuelta++) {
        for (let q = 0; q < activos.length; q++) {
          const n = activos[q], i = 3 * n, dt = paso[n] * h;
          this._fuerza(n, xp, vp, f);
          if (vuelta === 0) {
            for (let k = 0; k < 3; k++) {
              const v1 = v[i + k] + ((a[i + k] + f[k]) * dt) / 2 + ((j[i + k] - f[3 + k]) * dt * dt) / 12;
              this._guardar(q, k, x[i + k] + ((v[i + k] + v1) * dt) / 2 + ((a[i + k] - f[k]) * dt * dt) / 12, v1);
            }
            continue;
          }
          let an = 0, jn = 0, sn = 0, cn = 0;
          const dt2 = dt * dt, dt3 = dt2 * dt;
          for (let k = 0; k < 3; k++) {
            const a0 = a[i + k], j0 = j[i + k], a1 = f[k], j1 = f[3 + k];
            const v1 = v[i + k] + ((a0 + a1) * dt) / 2 + ((j0 - j1) * dt2) / 12;
            this._guardar(q, k, x[i + k] + ((v[i + k] + v1) * dt) / 2 + ((a0 - a1) * dt2) / 12, v1, a1, j1);
            const c0 = (12 * (a0 - a1) + 6 * dt * (j0 + j1)) / dt3;
            const s1 = (-6 * (a0 - a1) - dt * (4 * j0 + 2 * j1)) / dt2 + dt * c0;
            an += a1 * a1; jn += j1 * j1; sn += s1 * s1; cn += c0 * c0;
          }
          an = Math.sqrt(an); jn = Math.sqrt(jn); sn = Math.sqrt(sn); cn = Math.sqrt(cn);
          const den = jn * cn + sn * sn;
          let dtN = den > 0 ? Math.sqrt((this.eta * (an * sn + jn * jn)) / den) : PASO_MAX;
          if (!(dtN > 0)) dtN = Math.abs(dt);
          // El criterio de Aarseth se fija en la fuerza total y dejaría a un planeta dar pasos más
          // largos que el mes de sus lunas: el paso tiene que resolver también esa danza.
          deseado[n] = Math.min(dtN, Math.sqrt(this.eta * this._tc), PASO_MAX);
        }
        // Volcar la corrección: primero a los valores predichos, al final a los definitivos
        for (let q = 0; q < activos.length; q++) {
          const n = activos[q], i = 3 * n, g = 12 * q, b = this._buf;
          for (let k = 0; k < 3; k++) {
            xp[i + k] = b[g + 4 * k]; vp[i + k] = b[g + 4 * k + 1];
            if (vuelta === 1) { x[i + k] = xp[i + k]; v[i + k] = vp[i + k]; a[i + k] = b[g + 4 * k + 2]; j[i + k] = b[g + 4 * k + 3]; }
          }
        }
      }
      evals += 2 * activos.length;
      for (let q = 0; q < activos.length; q++) {
        const n = activos[q];
        tau[n] = T;
        let s = TICKS / 2 ** nivel(deseado[n]);
        if (s > paso[n]) { s = paso[n] * 2; if (T % s !== 0) s = paso[n]; }
        paso[n] = s;
      }
    }
    this.t += D;
    return evals * masivos.length;
  }

  _guardar(q, k, x, v, a = 0, j = 0) {
    const g = 12 * q + 4 * k;
    if (!this._buf || this._buf.length < 12 * this.N) this._buf = new Float64Array(12 * this.N);
    const b = this._buf; b[g] = x; b[g + 1] = v; b[g + 2] = a; b[g + 3] = j;
  }

  /** Fusión inelástica: `p` desaparece dentro de `g` conservando masa y momento. */
  fusionar(g, p) {
    const { m, x, v } = this, mg = m[g], mp = m[p], M = mg + mp;
    if (M > 0) for (let k = 0; k < 3; k++) {
      x[3 * g + k] = (mg * x[3 * g + k] + mp * x[3 * p + k]) / M;
      v[3 * g + k] = (mg * v[3 * g + k] + mp * v[3 * p + k]) / M;
    }
    m[g] = M; m[p] = 0; this.radio[p] = 0; this.muerto[p] = 1;
    this.masivos = this.masivos.filter((k) => k !== p);
    this._reiniciarFuerzas();
  }

  energia() {
    let K = 0, U = 0;
    const { m, x, v, masivos } = this;
    for (let q = 0; q < masivos.length; q++) {
      const i = masivos[q];
      K += 0.5 * m[i] * (v[3 * i] ** 2 + v[3 * i + 1] ** 2 + v[3 * i + 2] ** 2);
      for (let s = 0; s < q; s++) { const k = masivos[s]; U -= (G * m[i] * m[k]) / Math.hypot(x[3 * i] - x[3 * k], x[3 * i + 1] - x[3 * k + 1], x[3 * i + 2] - x[3 * k + 2]); }
    }
    return K + U;
  }
}

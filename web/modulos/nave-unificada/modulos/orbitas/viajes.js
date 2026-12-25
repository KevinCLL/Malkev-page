// viajes.js · La nave: órbitas de aparcamiento, predicción de trayectorias y viajes (JS puro)
//
// El futuro de la nave es una lista de tramos y su estado es función pura del tiempo (se puede
// rebobinar): órbita kepleriana, vuelo integrado, motor encendido o escolta de un cuerpo sin
// gravedad. Hay dos maneras de viajar:
//  · «balistico»: ventana de Lambert, salida hiperbólica desde el aparcamiento, corrección de
//    rumbo apuntada en el plano B con la gravedad de todo el sistema, y frenado en el periastro.
//    Entre lunas y planetas se encadenan etapas pasando por el cuerpo madre.
//  · «directo»: empuje continuo de fusión, acelerando medio camino y frenando el otro medio.
//
// Buscar una ruta son decenas de milisegundos. Lo largo está escrito como generadores que ceden el
// paso cada pocas décimas: la pantalla lo reparte entre fotogramas y quien lo quiera del tirón usa
// la versión de siempre (planificar, predict), que lo recorre hasta el final.

import {
  CONST, TAU, add, clamp, copy3, cross, dot, elementosDeEstado, estadoDeElementos, lambert, mas, norm,
  periastroEnArco, propagarKepler, puntosConica, baseOrbital, scale, sub, unit,
} from './kepler.js';

const { G, UA_KM, KMS_POR_UA_DIA, C_UA_DIA, G0_UA_DIA2 } = CONST;
const v3 = () => [0, 0, 0];
/** Recorre un cálculo por partes hasta el final y devuelve su resultado. */
export const deUnTiron = (g) => { let x; do x = g.next(); while (!x.done); return x.value; };

/* Dormand-Prince 5(4) */
const DP_C = [0, 1 / 5, 3 / 10, 4 / 5, 8 / 9, 1, 1];
const DP_A = [[], [1 / 5], [3 / 40, 9 / 40], [44 / 45, -56 / 15, 32 / 9], [19372 / 6561, -25360 / 2187, 64448 / 6561, -212 / 729],
  [9017 / 3168, -355 / 33, 46732 / 5247, 49 / 176, -5103 / 18656], [35 / 384, 0, 500 / 1113, 125 / 192, -2187 / 6784, 11 / 84]];
const DP_E = [71 / 57600, 0, -71 / 16695, 71 / 1920, -17253 / 339200, 22 / 525, -1 / 40];

const NOMBRE_MANIOBRA = { salida: 'Encendido de salida', correccion: 'Corrección de rumbo', captura: 'Frenado de captura', encuentro: 'Igualar velocidades', encendido: 'Motor encendido', giro: 'Giro para frenar' };

export class Navegante {
  constructor(sim) {
    this.sim = sim;
    this.nave = { id: 'nave', tipo: 'nave', nombre: 'La Malkevnia', r: v3(), v: v3(), dominante: sim.raiz.id, estadoViaje: 'aparcada', maniobras: [], plan: null, tramos: [] };
    this._tPrev = sim.t; this._domPrev = null;
  }

  /* ================================================================ */
  /*  Tramos                                                            */
  /* ================================================================ */

  _tramoEn(t) {
    const T = this.nave.tramos;
    let k = 0;
    while (k < T.length - 1 && t >= T[k + 1].t0) k++;
    return T[k] || null;
  }

  /**
   * Estado baricéntrico en t según el almanaque del propio tramo. Devuelve el índice del cuerpo
   * de referencia. `relativo` deja en r y v el estado respecto a él.
   */
  _estadoTramo(tr, t, r, v, relativo = false) {
    const alm = tr.alm;
    let dom = tr.cuerpo;
    if (tr.tipo === 'orbita') propagarKepler(tr.r0, tr.v0, tr.mu, t - tr.tRef, r, v);
    else if (tr.tipo === 'escolta') { copy3(tr.desfase, r); v[0] = v[1] = v[2] = 0; }
    else if (tr.tipo === 'vuelo') dom = interpolar(tr, t, r, v);
    else { // motor: ya es absoluto
      polinomio(tr, t, r, v);
      dom = alm.dominante(t, r);
      if (relativo) { const p = v3(), q = v3(); alm.estado(dom, t, p, q); sub(r, p, r); sub(v, q, v); }
      return dom;
    }
    if (!relativo) { const p = v3(), q = v3(); alm.estado(dom, t, p, q); add(r, p, r); add(v, q, v); }
    return dom;
  }

  /** Actualiza nave.r, nave.v y nave.dominante al instante de la simulación. */
  actualizar() {
    const { sim, nave } = this, t = sim.t, tr = this._tramoEn(t);
    if (!tr) return;
    const exacto = sim.modo === 'kepler' && tr.alm === sim.alm;
    let dom;
    if (exacto) dom = this._estadoTramo(tr, t, nave.r, nave.v);
    else if (tr.tipo === 'orbita' || tr.tipo === 'escolta') {
      // Los cuerpos no están donde decía el almanaque del tramo: manda su posición simulada
      dom = this._estadoTramo(tr, t, nave.r, nave.v, true);
      add(nave.r, sim.pos(dom), nave.r); add(nave.v, sim.vel(dom), nave.v);
    } else {
      // En ruta: el desfase del origen se va cambiando por el del destino
      dom = this._estadoTramo(tr, t, nave.r, nave.v);
      const p = nave.plan, s = p ? clamp((t - p.salida) / Math.max(p.llegada - p.salida, 1e-9), 0, 1) : 0, w = s * s * (3 - 2 * s);
      const a = v3(), b = v3();
      for (const [i, k] of [[tr.origen ?? dom, 1 - w], [tr.destino ?? dom, w]]) {
        tr.alm.estado(i, t, a, b);
        mas(nave.r, sub(sim.pos(i), a), k, nave.r); mas(nave.v, sub(sim.vel(i), b), k, nave.v);
      }
    }
    nave.dominante = sim.cuerpos[dom].id;
    this._sucesos(t);
  }

  _sucesos(t) {
    const { sim, nave } = this, plan = nave.plan, antes = this._tPrev;
    if (plan) {
      const previo = nave.estadoViaje;
      nave.estadoViaje = t < plan.salida ? 'esperando' : t < plan.llegada ? 'en-viaje' : 'aparcada';
      if (t > antes) for (const m of plan.maniobras) if (m.t > antes && m.t <= t) sim._emit('maniobra', m);
      if (t > antes && antes < plan.llegada && t >= plan.llegada && previo !== 'aparcada') { plan.completado = true; sim._emit('llegada', { destino: plan.destino, t: plan.llegada, plan }); }
      if (t < plan.llegada) plan.completado = false;
    }
    if (nave.dominante !== this._domPrev) {
      if (this._domPrev && plan && t > antes) sim._emit('soi', { de: this._domPrev, a: nave.dominante, t });
      this._domPrev = nave.dominante;
    }
    this._tPrev = t;
  }

  /** Radio de la órbita de aparcamiento de un cuerpo (UA), o 0 si no puede sujetar a la nave. */
  radioAparcamiento(i, alm = this.sim.alm) {
    const c = this.sim.cuerpos[i], R = c.radio;
    if (!(alm.masaNucleo(i) > 0)) return 0;
    let dentro = Infinity;
    for (const s of alm.masivos[i]) dentro = Math.min(dentro, Math.abs(alm.orb[s].a) * (1 - Math.min(alm.orb[s].e, 0.95)));
    if (c.tipo === 'estrella') return clamp(Math.min(0.08, dentro * 0.45), 3 * R, Math.max(3 * R, 0.15));
    if (c.tipo === 'baricentro') { const o = alm.orb[i]; return o.a * (1 + o.e) * 3.2; }
    const r = Math.min(1.3 * R + 250 / UA_KM, 0.6 * dentro, 0.35 * alm.hill[i]);
    return r > 1.06 * R ? r : 0;
  }

  /** A qué distancia se escolta un cuerpo que no puede sujetar a la nave (UA). */
  _separacion(i) { return Math.max(2.2 * this.sim.cuerpos[i].radio, 400 / UA_KM); }

  _tramoAparcado(alm, i, t0, { altitud = null, fase = 0 } = {}) {
    const c = this.sim.cuerpos[i], rp = altitud != null ? c.radio + altitud : this.radioAparcamiento(i, alm);
    if (!(rp > 0)) { const d = this._separacion(i); return { tipo: 'escolta', alm, cuerpo: i, desfase: [d * 0.3, d * 0.55, d], t0, t1: Infinity }; }
    const mu = G * alm.masaNucleo(i), vc = Math.sqrt(mu / rp);
    const W = this._normal(alm, i, t0), x = unit(Math.abs(W[0]) < 0.9 ? sub([1, 0, 0], scale(W, W[0])) : sub([0, 0, 1], scale(W, W[2]))), y = cross(W, x);
    const r0 = add(scale(x, rp * Math.cos(fase)), scale(y, rp * Math.sin(fase))), v0 = add(scale(x, -vc * Math.sin(fase)), scale(y, vc * Math.cos(fase)));
    return { tipo: 'orbita', alm, cuerpo: i, mu, r0, v0, tRef: t0, t0, t1: Infinity };
  }

  /** Normal (momento angular) de la órbita del cuerpo i: el plano natural para aparcar. */
  _normal(alm, i, t) {
    const j = alm.orb[i] ? i : alm.padre[i];
    if (j < 0 || !alm.orb[j]) return [0, -1, 0];
    const r = v3(), v = v3(); alm.relativo(j, t, r, v);
    return unit(cross(r, v));
  }

  colocar({ alrededorDe, altitud = null, fase = 0 } = {}) {
    const { sim, nave } = this, c = sim.porId.get(alrededorDe) || sim.raiz, alm = sim._alDia();
    nave.plan = null; nave.maniobras = []; nave.estadoViaje = 'aparcada';
    nave.tramos = [this._tramoAparcado(alm, c.indice, sim.t, { altitud, fase })];
    nave.tramos[0].t0 = -Infinity;
    this._tPrev = sim.t; this._domPrev = c.id;
    this.actualizar();
    return nave;
  }

  colocarInicial(op) {
    const { sim } = this;
    let c = op && op.alrededorDe ? sim.porId.get(op.alrededorDe) : null;
    if (!c) {
      const ps = sim.cuerpos.filter((x) => x.tipo === 'planeta'), firme = (x) => !['gaseoso', 'jupiter_caliente', 'gigante_helado', 'mini_neptuno'].includes(x.subtipo);
      c = ps.find((x) => x.datos?.zona === 'habitable' && firme(x)) || ps.find(firme) || ps[0] || sim.raiz;
    }
    this.colocar({ ...(op || {}), alrededorDe: c.id });
  }

  /* ================================================================ */
  /*  Integración de la trayectoria                                     */
  /* ================================================================ */

  /**
   * Vuelo sin motor en el campo de todos los cuerpos (Dormand-Prince adaptativo).
   * opc: hasta (día final), objetivo (índice), radioParada (UA), minimoDesde (día a partir del que
   * vale parar en la máxima aproximación), parar(t, r, v, dom), guardar, maniobras.
   * Devuelve { T, P, V, D (nodos relativos al dominante), r, v, t, dom, motivo, eventos }.
   */
  *_integrar(alm, t0, r0, v0, opc) {
    const { hasta, objetivo = -1, radioParada = 0, minimoDesde = Infinity, parar = null, guardar = true, maniobras = null, rtol = 1e-9, maxPasos = 8000 } = opc;
    const T = [], P = [], V = [], D = [], eventos = [], cuerpos = this.sim.cuerpos;
    const y = new Float64Array(6), y5 = new Float64Array(6), yt = new Float64Array(6), k = Array.from({ length: 7 }, () => new Float64Array(6));
    const a = v3(), rd = v3(), vd = v3(), ro = v3(), vo = v3();
    for (let q = 0; q < 3; q++) { y[q] = r0[q]; y[3 + q] = v0[q]; }
    let t = t0, dom = alm.dominante(t, y), motivo = 'fin', iMan = 0, rvPrev = 0, rvObj = 0, pasos = 0;
    const anotar = () => {
      if (!guardar) return;
      alm.estado(dom, t, rd, vd);
      T.push(t); D.push(dom); P.push(y[0] - rd[0], y[1] - rd[1], y[2] - rd[2]); V.push(y[3] - vd[0], y[4] - vd[1], y[5] - vd[2]);
    };
    const derivada = (tt, yy, out) => { alm.aceleracion(tt, yy, a); out[0] = yy[3]; out[1] = yy[4]; out[2] = yy[5]; out[3] = a[0]; out[4] = a[1]; out[5] = a[2]; };
    const pasoLocal = () => { alm.estado(dom, t, rd); const d = Math.hypot(y[0] - rd[0], y[1] - rd[1], y[2] - rd[2]); return Math.sqrt((d * d * d) / (G * alm.masaNucleo(dom))); };
    anotar(); derivada(t, y, k[0]);
    let h = Math.min(0.02 * pasoLocal(), (hasta - t0) / 4);
    while (t < hasta - 1e-13 * Math.abs(hasta)) {
      if (maniobras && iMan < maniobras.length && maniobras[iMan].t <= t + 1e-12) {
        const m = maniobras[iMan++];
        for (let q = 0; q < 3; q++) y[3 + q] += m.dv[q];
        eventos.push({ tipo: 'maniobra', t, cuerpo: cuerpos[dom].id, dvKmS: norm(m.dv) * KMS_POR_UA_DIA, etiqueta: m.tipo ?? 'maniobra', r: [y[0], y[1], y[2]] });
        derivada(t, y, k[0]); anotar(); rvPrev = 0;
      }
      if (++pasos > maxPasos) { motivo = 'truncada'; break; }
      if (!(pasos % 12)) yield;
      const limite = maniobras && iMan < maniobras.length ? Math.min(hasta, maniobras[iMan].t) : hasta;
      let justo = false;
      if (t + h >= limite - 1e-12) { h = limite - t; justo = true; }
      for (let s = 1; s < 7; s++) {
        const A = DP_A[s];
        for (let q = 0; q < 6; q++) { let z = 0; for (let j = 0; j < s; j++) z += A[j] * k[j][q]; yt[q] = y[q] + h * z; }
        derivada(t + DP_C[s] * h, yt, k[s]);
      }
      y5.set(yt); // la última etapa ya es la solución de orden 5
      // Error relativo a la distancia y la velocidad locales
      let err = 0, eR = 0, eV = 0;
      for (let q = 0; q < 6; q++) { let e = 0; for (let j = 0; j < 7; j++) e += DP_E[j] * k[j][q]; e *= h; if (q < 3) eR += e * e; else eV += e * e; }
      alm.estado(dom, t + h, rd, vd);
      const dx = y5[0] - rd[0], dy = y5[1] - rd[1], dz = y5[2] - rd[2], d = Math.sqrt(dx * dx + dy * dy + dz * dz), vl = Math.sqrt((G * alm.masaNucleo(dom)) / d);
      err = Math.max(Math.sqrt(eR) / (rtol * d), Math.sqrt(eV) / (rtol * vl));
      if (err > 1 && h > 1e-9) { h *= clamp(0.9 * Math.pow(err, -0.2), 0.15, 0.9); continue; }
      if (rvObj < 0 && t + h > minimoDesde) {
        // El paso salta la máxima aproximación: se acorta hasta caer justo delante de ella
        alm.estado(objetivo, t + h, ro, vo);
        const ox = y5[0] - ro[0], oy = y5[1] - ro[1], oz = y5[2] - ro[2], ou = y5[3] - vo[0], ov = y5[4] - vo[1], ow = y5[5] - vo[2], w = ox * ou + oy * ov + oz * ow;
        if (w >= 0 && h * Math.hypot(ou, ov, ow) > Math.max(2000 / UA_KM, 0.2 * Math.hypot(ox, oy, oz))) { h *= clamp((0.995 * rvObj) / (rvObj - w), 0.02, 0.97); continue; }
      }
      t = justo ? limite : t + h;
      y.set(y5); k[0].set(k[6]);
      anotar();
      if (d < cuerpos[dom].radio && alm.m[dom] > 0) { motivo = 'impacto'; eventos.push({ tipo: 'impacto', t, cuerpo: cuerpos[dom].id, distancia: d, r: [y[0], y[1], y[2]] }); break; }
      const ux = y5[3] - vd[0], uy = y5[4] - vd[1], uz = y5[5] - vd[2], rv = dx * ux + dy * uy + dz * uz;
      if (rvPrev !== 0 && rv * rvPrev < 0) {
        const el = elementosDeEstado([dx, dy, dz], [ux, uy, uz], G * alm.masaNucleo(dom), t), peri = rv > 0;
        const M = el.e < 1 ? (peri ? el.M0 : el.M0 - Math.PI) : el.M0;
        eventos.push({ tipo: peri ? 'periapsis' : 'apoapsis', t: t - (el.e < 1 && M > Math.PI ? M - TAU : M) / el.n, cuerpo: cuerpos[dom].id, distancia: Math.abs(el.a) * Math.abs(peri ? 1 - el.e : 1 + el.e), velocidad: Math.hypot(ux, uy, uz), r: [y[0], y[1], y[2]] });
      }
      rvPrev = rv;
      const nd = alm.dominante(t, y);
      if (nd !== dom) { eventos.push({ tipo: 'soi', t, cuerpo: cuerpos[nd].id, desde: cuerpos[dom].id, r: [y[0], y[1], y[2]] }); dom = nd; rvPrev = 0; anotar(); }
      if (objetivo >= 0) {
        alm.estado(objetivo, t, ro, vo);
        const ox = y[0] - ro[0], oy = y[1] - ro[1], oz = y[2] - ro[2], dO = Math.sqrt(ox * ox + oy * oy + oz * oz), w = ox * (y[3] - vo[0]) + oy * (y[4] - vo[1]) + oz * (y[5] - vo[2]);
        if (dO < radioParada) { motivo = 'entrada'; break; }
        if (rvObj < 0 && w >= 0 && t > minimoDesde) { motivo = 'minimo'; break; }
        rvObj = w;
      }
      if (parar && parar(t, y, dom)) { motivo = 'parada'; break; }
      h *= err > 0 ? clamp(0.9 * Math.pow(err, -0.2), 0.2, 4) : 4;
      h = Math.min(h, 0.22 * pasoLocal(), (hasta - t0) / 12);
      if (objetivo >= 0 && radioParada > 0) {
        // No saltarse la esfera del objetivo
        const q = Math.hypot(y[0] - ro[0], y[1] - ro[1], y[2] - ro[2]), u = Math.hypot(y[3] - vo[0], y[4] - vo[1], y[5] - vo[2]);
        h = Math.min(h, Math.max((0.4 * q) / u, (0.25 * radioParada) / u));
      }
    }
    return { tipo: 'vuelo', alm, t0, t1: t, T, P, V, D, r: [y[0], y[1], y[2]], v: [y[3], y[4], y[5]], t, dom, motivo, eventos, pasos };
  }

  /**
   * Predicción pública: ¿por dónde irá la nave (o cualquier partícula { r, v }) en los próximos días?
   * Con `maniobras: [{ t, dv }]` se simulan impulsos.
   */
  predict(nave = this.nave, horizonte = 365, opts = {}) {
    const { sim } = this, alm = sim._alDia(), t0 = opts.t0 ?? sim.t, hasta = t0 + Math.max(horizonte, 1e-6);
    const maniobras = (opts.maniobras ?? []).filter((m) => m.t >= t0 && m.t <= hasta).sort((a, b) => a.t - b.t);
    const r = copy3(opts.r ?? nave.r), v = copy3(opts.v ?? nave.v);
    let tramos;
    if (nave === this.nave && !opts.r && !maniobras.length) {
      // La nave sigue su itinerario: órbita de aparcamiento, viaje en curso y órbita final
      tramos = nave.tramos.filter((x) => (x.t1 ?? Infinity) > t0 && x.t0 < hasta);
    } else {
      const vuelo = deUnTiron(this._integrar(alm, t0, r, v, { hasta, maniobras, maxPasos: opts.maxPasos ?? 6000, rtol: opts.tolerancia ?? 1e-9 }));
      tramos = [vuelo];
    }
    return deUnTiron(this._muestrear(tramos, t0, hasta, opts.puntos ?? 600));
  }

  /** Convierte tramos en una polilínea con el cuerpo de referencia de cada punto. */
  *_muestrear(tramos, desde, hasta, nMax = 600) {
    const { sim } = this, T = [], P = [], Rel = [], D = [], eventos = [], r = v3(), v = v3(), rr = v3(), vv = v3();
    // Los nodos del integrador se aprietan solos donde la curva es más cerrada; los puntos de más se reparten entre todos
    const nodos = tramos.reduce((s, x) => s + (x.tipo === 'vuelo' ? x.T.length : 0), 0), sub1 = clamp(Math.round((nMax * 0.8) / Math.max(nodos, 1)), 1, 6);
    const poner = (tr, t) => {
      const dom = this._estadoTramo(tr, t, rr, vv, true);
      tr.alm.estado(dom, t, r, v);
      T.push(t); D.push(dom); Rel.push(rr[0], rr[1], rr[2]); P.push(r[0] + rr[0], r[1] + rr[1], r[2] + rr[2]);
    };
    let truncada = false;
    for (const tr of tramos) {
      const a = Math.max(tr.t0, desde), b = Math.min(tr.t1 ?? Infinity, hasta);
      if (!(b > a)) continue;
      if (tr.tipo === 'vuelo') {
        eventos.push(...tr.eventos.filter((e) => e.t >= a - 1e-9 && e.t <= b + 1e-9));
        if (tr.motivo === 'truncada') truncada = true;
        for (let k = 0; k < tr.T.length - 1; k++) {
          const x = tr.T[k], h = tr.T[k + 1] - x;
          if (!(k % 24)) yield;
          if (!(h > 0) || x + h < a || x > b) continue;
          for (let s = 0; s < sub1; s++) poner(tr, Math.min(x + (h * (s + 1e-6)) / sub1, b));
        }
        poner(tr, b);
      } else {
        const P0 = tr.tipo === 'orbita' ? periodoDe(tr) : Infinity, fin = Math.min(b, a + P0), n = tr.tipo === 'motor' ? 320 : tr.tipo === 'orbita' ? 160 : 2;
        for (let k = 0; k <= n; k++) {
          let s = k / n; if (tr.tipo === 'motor') s = s < 0.5 ? 4 * s ** 3 : 1 - 4 * (1 - s) ** 3; // más puntos cerca de los extremos
          poner(tr, a + (fin - a) * s); if (!(k % 48)) yield;
        }
      }
    }
    const fin = tramos[tramos.length - 1], tf = Number.isFinite(hasta) ? Math.min(hasta, fin?.t1 ?? hasta) : T[T.length - 1];
    const dom = this._estadoTramo(fin, tf, rr, vv, true), mu = G * fin.alm.masaNucleo(dom);
    fin.alm.estado(dom, tf, r, v);
    eventos.sort((x, y) => x.t - y.t);
    return {
      t0: desde, t1: tf, tiempos: Float64Array.from(T), puntos: Float64Array.from(P), relativos: Float64Array.from(Rel), dominantes: Int32Array.from(D), eventos, truncada, alm: fin.alm,
      final: { t: tf, r: add(r, rr), v: add(v, vv), dominante: sim.cuerpos[dom].id, orbita: mu > 0 ? elementosDeEstado(rr, vv, mu, tf) : null },
    };
  }

  /* ================================================================ */
  /*  Planificador                                                      */
  /* ================================================================ */

  /** Plan de viaje a un cuerpo. opts.modo: 'auto' (por defecto), 'balistico' o 'directo'. */
  planificar(destinoId, opts) { return deUnTiron(this.planificarPorPartes(destinoId, opts)); }

  /** Lo mismo, cediendo el paso de vez en cuando. Con la simulación en pausa el plan sale igual. */
  *planificarPorPartes(destinoId, opts = {}) {
    const { sim } = this, B = sim.porId.get(destinoId);
    if (!B || B.virtual || B.destruido) return { error: 'Ese destino no existe.' };
    const alm = sim._alDia(), base = yield* this._base(alm);
    if (base.cuerpo === B.indice && base.quieta) return { error: `Ya estamos en órbita de ${B.nombre}.` };
    const modo = opts.modo ?? 'auto';
    let plan = null;
    if (modo !== 'directo') {
      try { plan = yield* this._planBalistico(alm, base, B.indice, opts); } catch (e) { plan = { error: 'No encuentro una trayectoria balística razonable.', causa: e }; }
      if (modo === 'balistico' || !plan.error) return plan;
    }
    const directo = yield* this._planDirecto(alm, base, B.indice, opts);
    if (plan?.error) directo.aviso = plan.error;
    return directo;
  }

  /**
   * De dónde partimos: { cuerpo, tramo, previos, tMin, P, quieta }. Si la nave va a mitad de un
   * viaje, primero se calcula su deriva hasta quedar en una órbita estable de algún cuerpo.
   */
  *_base(alm) {
    const { sim, nave } = this, t = sim.t, tr = this._tramoEn(t);
    if ((tr.tipo === 'orbita' || tr.tipo === 'escolta') && (tr.tipo === 'escolta' || periodoDe(tr) < Infinity)) {
      const tramo = tr.alm === alm ? tr : { ...tr, alm };
      return { cuerpo: tr.cuerpo, tramo, previos: [], tMin: Math.max(t, tr.t0) + 1e-4, P: tr.tipo === 'orbita' ? periodoDe(tr) : Infinity, quieta: true };
    }
    const d = yield* this._deriva(alm, t, nave.r, nave.v);
    const u = d[d.length - 1];
    return { cuerpo: u.cuerpo, tramo: u, previos: d.slice(0, -1), tMin: Math.max(t, u.t0) + 1e-4, P: periodoDe(u), quieta: false };
  }

  /** Tramos de una nave sin motor hasta quedar en una órbita cerrada y estable (o escapar). */
  *_deriva(alm, t0, r0, v0) {
    const tramos = [], p = v3(), q = v3();
    let t = t0, r = copy3(r0), v = copy3(v0);
    for (let vuelta = 0; vuelta < 4; vuelta++) {
      const dom = alm.dominante(t, r);
      alm.estado(dom, t, p, q);
      const mu = G * alm.masaNucleo(dom), rr = sub(r, p), vv = sub(v, q), el = elementosDeEstado(rr, vv, mu, t);
      const cerrada = el.e < 1 && el.a * (1 + el.e) < 0.9 * alm.soi[dom];
      if (cerrada || dom === alm.raiz) { tramos.push({ tipo: 'orbita', alm, cuerpo: dom, mu, r0: rr, v0: vv, tRef: t, t0: t, t1: Infinity }); return tramos; }
      const vuelo = yield* this._integrar(alm, t, r, v, { hasta: t + clamp((3 * alm.soi[dom]) / Math.max(norm(vv), 1e-9), 1e-2, 4000), parar: (tt, y, d) => d !== dom });
      tramos.push(vuelo); t = vuelo.t; r = vuelo.r; v = vuelo.v;
      if (vuelo.motivo === 'impacto') break;
    }
    const dom = alm.dominante(t, r); alm.estado(dom, t, p, q);
    tramos.push({ tipo: 'orbita', alm, cuerpo: dom, mu: G * alm.masaNucleo(dom), r0: sub(r, p), v0: sub(v, q), tRef: t, t0: t, t1: Infinity });
    return tramos;
  }

  *_planBalistico(alm, base0, B, opts) {
    const { sim } = this, cuerpos = sim.cuerpos, cadena = (i) => { const c = [i]; while (alm.padre[c[c.length - 1]] >= 0) c.push(alm.padre[c[c.length - 1]]); return c; };
    const cA = cadena(base0.cuerpo), cB = cadena(B), C = cA.find((x) => cB.includes(x));
    const etapas = [], baja = (de, a) => etapas.push({ clase: 'bajar', de, a }), sube = (de, a) => etapas.push({ clase: 'subir', de, a });
    const iA = cA.indexOf(C), iB = cB.indexOf(C);
    if (iB === 0) for (let k = 0; k < iA; k++) baja(cA[k], cA[k + 1]);                    // el destino es un antepasado
    else {
      for (let k = 0; k < iA - 1; k++) baja(cA[k], cA[k + 1]);
      if (iA === 0) sube(C, cB[iB - 1]); else etapas.push({ clase: 'cruzar', de: cA[iA - 1], a: cB[iB - 1], centro: C });
      for (let k = iB - 1; k > 0; k--) sube(cB[k], cB[k - 1]);
    }
    for (const e of etapas) if ([e.de, e.a].some((i) => alm.comp[alm.padre[i]]?.includes(i) && e.clase !== 'subir') || (e.clase === 'subir' && alm.comp[e.de]?.includes(e.a)) || cuerpos[e.a].virtual) return { error: 'Sin motor no hay ruta razonable entre estrellas compañeras.' };
    const tramos = base0.previos.slice(), maniobras = [];
    let base = base0;
    for (const e of etapas) {
      const s = yield* e.clase === 'bajar' ? this._bajar(alm, base, e.a) : e.clase === 'subir' ? this._subir(alm, base, e.a, opts) : this._cruzar(alm, base, e.a, e.centro, opts);
      if (s.error) return s;
      const ultimo = { ...base.tramo, t1: s.salida, t0: base.tramo.t0 };
      tramos.push(ultimo, ...s.tramos); maniobras.push(...s.maniobras);
      base = { cuerpo: e.a, tramo: s.final, previos: [], tMin: s.final.t0 + Math.min(periodoDe(s.final), 0.05), P: periodoDe(s.final), quieta: true };
    }
    tramos.push(base.tramo);
    return yield* this._cerrarPlan({ modo: 'balistico', alm, destino: B, origen: base0.cuerpo, tramos, maniobras, escalas: etapas.slice(0, -1).map((e) => cuerpos[e.a].id) });
  }

  *_cerrarPlan(p) {
    const { sim } = this, c = sim.cuerpos, fin = p.tramos[p.tramos.length - 1];
    for (const tr of p.tramos) { tr.origen ??= p.origen; tr.destino ??= p.destino; }
    const salida = p.maniobras[0].t, llegada = fin.t0, km = (tipos) => p.maniobras.filter((m) => tipos.includes(m.tipo)).reduce((s, m) => s + m.dvKmS, 0);
    for (const m of p.maniobras) m.nombre = NOMBRE_MANIOBRA[m.tipo] ?? 'Maniobra';
    const plan = {
      destino: c[p.destino].id, origen: c[p.origen].id, modo: p.modo, salida, llegada, espera: Math.max(0, salida - sim.t), duracion: llegada - salida,
      dvTotalKmS: p.modo === 'directo' ? p.dvKmS : p.maniobras.reduce((s, m) => s + m.dvKmS, 0), dvSalidaKmS: km(['salida']), dvCorreccionKmS: km(['correccion']), dvLlegadaKmS: km(['captura', 'encuentro']),
      maniobras: p.maniobras, tramos: p.tramos, escalas: p.escalas ?? [], alm: p.alm,
      orbitaFinalKm: fin.tipo === 'orbita' ? (norm(fin.r0) - c[p.destino].radio) * UA_KM : null, completado: false, ...(p.extra || {}),
    };
    plan.prediccion = yield* this._muestrear(p.tramos.filter((x) => x.tipo === 'vuelo' || x.tipo === 'motor' || (x.tipo === 'orbita' && x.t0 >= salida)), salida, llegada + (fin.tipo === 'orbita' ? periodoDe(fin) : 0), 700);
    plan.resumen = resumir(plan, c[p.origen], c[p.destino], sim);
    return plan;
  }

  _maniobra(t, tipo, dv, cuerpo) { return { t, tipo, dv: copy3(dv), dvKmS: norm(dv) * KMS_POR_UA_DIA, cuerpo: this.sim.cuerpos[cuerpo].id }; }

  /** Coste de quedarse en órbita de i llegando con exceso de velocidad vInf. */
  _dvCaptura(alm, i, vInf) {
    const r = this.radioAparcamiento(i, alm);
    if (!(r > 0)) return vInf;
    const mu = G * alm.masaNucleo(i);
    return Math.sqrt(vInf * vInf + (2 * mu) / r) - Math.sqrt(mu / r);
  }

  /**
   * Mejor momento de una vuelta para encender y escapar de A con exceso vInf (vector). La
   * velocidad que hace falta en cada punto la da la fórmula de Battin.
   */
  _quemaSalida(alm, base, vInf, tCentro) {
    const A = base.cuerpo, mu = G * alm.masaNucleo(A), R = this.sim.cuerpos[A].radio, s = unit(vInf), w = norm(vInf);
    const r = v3(), v = v3(), P = base.P;
    const probar = (t) => {
      this._estadoTramo(base.tramo, t, r, v, true);
      if (!(mu > 0) || base.tramo.tipo === 'escolta') return { t, dv: sub(vInf, v), coste: norm(sub(vInf, v)) };
      const rn = norm(r), u = scale(r, 1 / rn), c = dot(u, s);
      if (c < -0.98) return null;
      const D = Math.sqrt(mu / (rn * (1 + c)) + (w * w) / 4), n = add(scale(s, D + w / 2), scale(u, D - w / 2));
      if (dot(n, u) < 0) { const el = elementosDeEstado(r, n, mu); if (Math.abs(el.a) * (el.e - 1) < 1.03 * R) return null; }
      const dv = sub(n, v);
      return { t, dv, coste: norm(dv) };
    };
    if (base.tramo.tipo === 'escolta') return probar(Math.max(base.tMin, tCentro));
    const span = Math.min(P, 40), desde = Math.max(base.tMin, tCentro - span / 2), N = 96;
    let mejor = null;
    for (let k = 0; k < N; k++) { const x = probar(desde + (span * k) / N); if (x && (!mejor || x.coste < mejor.coste)) mejor = x; }
    if (!mejor) return null;
    let paso = span / N;
    for (let k = 0; k < 24; k++) { let ok = false; for (const d of [paso, -paso]) { if (mejor.t + d < base.tMin) continue; const x = probar(mejor.t + d); if (x && x.coste < mejor.coste) { mejor = x; ok = true; break; } } if (!ok) paso /= 2; }
    return mejor;
  }

  /**
   * Velocidad (absoluta) que hay que llevar en (t, r) para pasar por B en tA a la altura de
   * aparcamiento, con toda la gravedad del sistema: Lambert da el primer tiro y el punto de mira
   * se corrige en el plano B con lo que de verdad falla la trayectoria integrada.
   */
  *_apuntar(alm, t, r, B, C, tA, normal, { iteraciones = 12 } = {}) {
    const cuerpos = this.sim.cuerpos, muC = G * alm.masaNucleo(C), muB = G * alm.m[B], rCap = this.radioAparcamiento(B, alm), masivo = rCap > 0;
    const pC = v3(), qC = v3(), pB = v3(), qB = v3(), pCA = v3(), qCA = v3();
    alm.estado(C, t, pC, qC); alm.estado(B, tA, pB, qB); alm.estado(C, tA, pCA, qCA);
    const r1 = sub(r, pC), rB = sub(pB, pCA), vB = sub(qB, qCA), W = masivo ? this._normal(alm, B, tA) : null;
    const parada = masivo ? Math.max(Math.min(0.2 * alm.soi[B], 40 * rCap), 1.5 * rCap) : 0;
    // Vector de paso en el plano B: con órbita posible, el que da el periastro a la altura de aparcamiento; si no, de lado y sin rozar
    const aLado = this._separacion(B), eje = W || this._normal(alm, B, tA);
    const quiero = (s, w) => { const h = cross(s, eje), n = norm(h), b = masivo ? rCap * Math.sqrt(1 + (2 * muB) / (rCap * w * w)) : aLado; return n > 1e-6 ? scale(h, b / n) : [b, 0, 0]; };
    // La máxima aproximación que cuenta es la de la llegada: un destino que da muchas vueltas pasa cerca varias veces
    const vuelta = alm.orb[B]?.e < 1 ? TAU / alm.orb[B].n : Infinity, margen = Math.min(0.45 * (tA - t), 0.2 * vuelta);
    let mira = v3(), mejor = null, amort = 1;
    for (let it = 0; it < iteraciones; it++) {
      const L = lambert(r1, add(rB, mira), tA - t, muC, normal);
      if (!L) break;
      if (it === 0) {
        const vi = sub(L.v2, vB); mira = quiero(unit(vi), Math.max(norm(vi), 1e-9));
        const L2 = lambert(r1, add(rB, mira), tA - t, muC, normal); if (L2) L.v1 = L2.v1;
      }
      const v = add(L.v1, qC), sal = yield* this._integrar(alm, t, r, v, { hasta: tA + Math.min(0.4 * (tA - t) + 0.05, 0.3 * vuelta), objetivo: B, radioParada: parada, minimoDesde: tA - margen, rtol: 3e-9 });
      alm.estado(B, sal.t, pB, qB);
      const rho = sub(sal.r, pB), u = sub(sal.v, qB);
      let fallo, tp, rp;
      const el = masivo ? elementosDeEstado(rho, u, muB, sal.t) : null;
      if (el && el.e > 1.0005 && norm(rho) < alm.soi[B]) {
        const P = v3(), Q = v3(), H = v3(); baseOrbital(el.i, el.O, el.w, P, Q, H);
        const s = add(scale(P, 1 / el.e), scale(Q, Math.sqrt(1 - 1 / (el.e * el.e)))), w = Math.sqrt(muB / Math.abs(el.a));
        const b = scale(cross(s, H), Math.abs(el.a) * Math.sqrt(el.e * el.e - 1));
        tp = sal.t - el.M0 / el.n; rp = Math.abs(el.a) * (el.e - 1);
        fallo = mas(sub(quiero(s, w), b), s, w * (tp - tA));
      } else {
        // Sin hipérbola: se corrige con el vector de máxima aproximación
        const w = norm(u), s = scale(u, 1 / Math.max(w, 1e-12)), dt = -dot(rho, s) / Math.max(w, 1e-12);
        tp = sal.t + dt; rp = norm(mas(rho, s, -dot(rho, s)));
        fallo = mas(sub(quiero(s, Math.max(w, 1e-6)), mas(rho, s, -dot(rho, s))), s, w * (tp - tA));
      }
      const error = masivo ? Math.abs(rp / rCap - 1) + (cuerpos[B].radio * 1.01 > rp ? 1 : 0) : norm(fallo) / (300 / UA_KM);
      if (!mejor || error < mejor.error) { mejor = { v, sal, error, tp, rp }; amort = Math.min(1, amort * 1.2); } else amort *= 0.6;
      if (error < (masivo ? 0.03 : 1) && Math.abs(tp - tA) < 0.02 * (tA - t)) break;
      mira = mas(mira, fallo, amort);
    }
    return mejor;
  }

  /** Fallo admisible al llegar (en la escala de _apuntar): con gravedad, altura de paso; sin ella, distancia. */
  _tolerancia(alm, B) { return this.radioAparcamiento(B, alm) > 0 ? 0.9 : 40; }

  /** Correcciones de rumbo sucesivas, cada una más cerca del destino, hasta que la llegada queda fina. */
  *_afinar(alm, tiro, desde, B, C, tA, normal, fracciones, tramos, maniobras) {
    const buena = this.radioAparcamiento(B, alm) > 0 ? 0.25 : 10;
    let t = desde;
    for (const f of fracciones) {
      if (tiro.error <= buena) break;
      t += f * (tA - t);
      if (t >= tiro.sal.t) break;
      const a = v3(), b = v3(); this._estadoTramo(tiro.sal, t, a, b);
      const otro = yield* this._apuntar(alm, t, a, B, C, tA, normal);
      if (!otro || otro.error >= tiro.error) continue;
      tramos.push(recortar(tiro.sal, t, this)); maniobras.push(this._maniobra(t, 'correccion', sub(otro.v, b), otro.sal.D[0]));
      tiro = otro;
    }
    return tiro;
  }

  /** Remata la llegada: del último punto integrado al periastro (o al encuentro) y maniobra final. */
  *_capturar(alm, tiro, B) {
    const muB = G * alm.m[B], masivo = this.radioAparcamiento(B, alm) > 0, pB = v3(), qB = v3(), tramos = [], s = tiro.sal;
    let r = s.r, v = s.v, t = s.t;
    const rel = () => { alm.estado(B, t, pB, qB); return [sub(r, pB), sub(v, qB)]; };
    let previo = s;
    for (let k = 0; k < 3; k++) {
      const [rho, u] = rel();
      const el = masivo ? elementosDeEstado(rho, u, muB, t) : null;
      let dt = el ? -(el.e < 1 ? (el.M0 > Math.PI ? el.M0 - TAU : el.M0) : el.M0) / el.n : -dot(rho, u) / dot(u, u);
      if (Math.abs(dt) < 1e-7) break;
      if (dt < 0) { // se ha pasado: recortar el tramo anterior
        const tc = t + dt;
        if (tc <= previo.t0) break;
        const a = v3(), b = v3(); this._estadoTramo(previo, tc, a, b); previo = recortar(previo, tc, this); tramos.pop(); tramos.push(previo);
        r = a; v = b; t = tc;
        break;
      }
      const x = yield* this._integrar(alm, t, r, v, { hasta: t + dt });
      if (tramos.length === 0) tramos.push(s);
      tramos.push(x); previo = x; r = x.r; v = x.v; t = x.t;
      if (x.motivo === 'impacto') return { error: 'La trayectoria acaba contra el destino.' };
    }
    if (!tramos.length) tramos.push(previo);
    const [rho, u] = rel();
    if (!masivo) return { tramos, final: { tipo: 'escolta', alm, cuerpo: B, desfase: rho, t0: t, t1: Infinity }, maniobra: this._maniobra(t, 'encuentro', scale(u, -1), B) };
    const rn = norm(rho), vc = Math.sqrt(muB / rn), dir = unit(sub(u, scale(rho, dot(u, rho) / (rn * rn)))), v0 = scale(dir, vc);
    if (rn < 1.005 * this.sim.cuerpos[B].radio || rn > 0.6 * alm.soi[B]) return { error: 'No queda en órbita del destino.' };
    return { tramos, final: { tipo: 'orbita', alm, cuerpo: B, mu: muB, r0: rho, v0, tRef: t, t0: t, t1: Infinity }, maniobra: this._maniobra(t, 'captura', sub(v0, u), B) };
  }

  /** Entre dos cuerpos que giran alrededor del mismo centro. */
  *_cruzar(alm, base, B, C, opts) {
    const A = base.cuerpo, muC = G * alm.masaNucleo(C), oA = alm.orb[A], oB = alm.orb[B];
    const rA = v3(), vA = v3(), rB = v3(), vB = v3(), t0 = base.tMin;
    const masivoA = alm.m[A] > 0 && base.tramo.tipo === 'orbita', rPark = masivoA ? norm(base.tramo.r0) : 0, muA = G * alm.m[A], vPark = masivoA ? Math.sqrt(muA / rPark) : 0;
    alm.relativo(A, t0, rA, vA); alm.relativo(B, t0, rB, vB);
    const d1 = norm(rA), d2 = oB.e < 0.5 ? Math.abs(oB.a) : norm(rB), tH = Math.PI * Math.sqrt(((d1 + d2) / 2) ** 3 / muC);
    const PA = TAU / oA.n, PB = TAU / oB.n, sin = 1 / Math.max(Math.abs(1 / PA - 1 / PB), 1e-12);
    const ventana = opts.ahora ? 0 : opts.ventana ?? Math.min(1.05 * sin, 3 * tH + Math.min(PA, PB));
    const WA = this._normal(alm, A, t0), WB = this._normal(alm, B, t0), normal = unit(dot(WA, WB) > 0 ? add(WA, WB) : WA);
    const evaluar = (td, tof) => {
      alm.relativo(A, td, rA, vA); alm.relativo(B, td + tof, rB, vB);
      const L = lambert(rA, rB, tof, muC, normal);
      if (!L) return null;
      const w1 = norm(sub(L.v1, vA)), w2 = norm(sub(L.v2, vB));
      const dv1 = masivoA ? Math.sqrt(w1 * w1 + (2 * muA) / rPark) - vPark : w1, dv = dv1 + this._dvCaptura(alm, B, w2);
      return { td, tof, dv, J: dv * (1 + (0.1 * (td - t0 + tof)) / tH), vInf: sub(L.v1, vA) };
    };
    const nS = ventana > 0 ? clamp(Math.ceil((26 * ventana) / Math.min(PA, PB, 2 * tH)), 30, 90) : 1, nT = 30, lista = [];
    for (let i = 0; i < nS; i++) { for (let j = 0; j < nT; j++) { const x = evaluar(t0 + (nS > 1 ? (ventana * i) / (nS - 1) : 0), tH * 0.3 * Math.pow(7, j / (nT - 1))); if (x) lista.push(x); } yield; }
    if (!lista.length) return { error: 'No hay ventana de transferencia.' };
    lista.sort((a, b) => a.J - b.J);
    let error = null;
    for (const semilla of [0, 12, 60, 200].filter((k) => k < lista.length).map((k) => lista[k])) {
      let m = semilla, dS = nS > 1 ? ventana / (nS - 1) : 0, dT = 0.12 * m.tof;
      for (let k = 0; k < 40 && (dT > 1e-4 * m.tof); k++) {
        let ok = false;
        for (const [a, b] of [[dS, 0], [-dS, 0], [0, dT], [0, -dT]]) { if (m.td + a < t0 || m.tof + b < 0.05 * tH) continue; const x = evaluar(m.td + a, m.tof + b); if (x && x.J < m.J) { m = x; ok = true; } }
        if (!ok) { dS /= 2; dT /= 2; }
        if (!(k % 8)) yield;
      }
      const q = this._quemaSalida(alm, base, m.vInf, m.td); yield;
      if (!q) { error = 'No hay salida limpia desde esta órbita.'; continue; }
      const s = yield* this._volarHasta(alm, base, q, A, B, C, m.td + m.tof, normal);
      if (!s.error) return s;
      error = s.error;
    }
    return { error };
  }

  /** Quema de salida, escape de A, corrección de rumbo hacia B y captura. */
  *_volarHasta(alm, base, q, A, B, C, tA, normal) {
    const r = v3(), v = v3();
    this._estadoTramo(base.tramo, q.t, r, v);
    const v1 = add(v, q.dv), maniobras = [this._maniobra(q.t, 'salida', q.dv, A)], tramos = [];
    const pA = v3(), qA = v3(), lejos = alm.m[A] > 0 ? 1.2 * alm.soi[A] : 0, tMax = q.t + 0.45 * (tA - q.t);
    let est = { r, v: v1, t: q.t };
    if (lejos > 0) {
      const esc = yield* this._integrar(alm, q.t, r, v1, { hasta: tMax, parar: (t, y) => { alm.estado(A, t, pA, qA); return Math.hypot(y[0] - pA[0], y[1] - pA[1], y[2] - pA[2]) > lejos; } });
      if (esc.motivo === 'impacto') return { error: 'La salida choca con el cuerpo de partida.' };
      tramos.push(esc); est = esc;
    }
    let tiro = yield* this._apuntar(alm, est.t, est.r, B, C, tA, normal);
    if (!tiro) return { error: 'No hay trayectoria hasta el destino.' };
    const dv = sub(tiro.v, est.v);
    if (lejos > 0) maniobras.push(this._maniobra(est.t, 'correccion', dv, tiro.sal.D[0]));
    else { maniobras[0] = this._maniobra(q.t, 'salida', sub(tiro.v, v), A); }
    tiro = yield* this._afinar(alm, tiro, est.t, B, C, tA, normal, [0.6, 0.6, 0.6, 0.6], tramos, maniobras);
    if (tiro.error > this._tolerancia(alm, B)) return { error: 'No consigo afinar la llegada.' };
    const c = yield* this._capturar(alm, tiro, B);
    if (c.error) return c;
    return { salida: q.t, tramos: [...tramos, ...c.tramos], final: c.final, maniobras: [...maniobras, c.maniobra] };
  }

  /** De la órbita de aparcamiento de A a un satélite suyo (de un planeta a su luna, de la estrella a un planeta). */
  *_subir(alm, base, B, opts) {
    const A = base.cuerpo, mu = G * alm.masaNucleo(A), R = this.sim.cuerpos[A].radio, r = v3(), v = v3(), rB = v3(), vB = v3(), t0 = base.tMin;
    this._estadoTramo(base.tramo, t0, r, v, true); alm.relativo(B, t0, rB, vB);
    const tH = Math.PI * Math.sqrt(((norm(r) + norm(rB)) / 2) ** 3 / mu), span = Math.min(base.P, opts.ahora ? 0.2 * tH : 4 * tH), normal = unit(cross(r, v)), nS = 80, nT = 26;
    const evaluar = (td, tof) => {
      this._estadoTramo(base.tramo, td, r, v, true); alm.relativo(B, td + tof, rB, vB);
      const L = lambert(r, rB, tof, mu, normal);
      if (!L || periastroEnArco(r, L.v1, rB, L.v2, mu) < 1.03 * R) return null;
      const dv = norm(sub(L.v1, v)) + this._dvCaptura(alm, B, norm(sub(L.v2, vB)));
      return { td, tof, J: dv * (1 + (0.1 * (td - t0 + tof)) / tH), v1: copy3(L.v1) };
    };
    let m = null;
    for (let i = 0; i < nS; i++) { for (let j = 0; j < nT; j++) { const x = evaluar(t0 + (span * i) / nS, tH * 0.35 * Math.pow(5, j / (nT - 1))); if (x && (!m || x.J < m.J)) m = x; } yield; }
    if (!m) return { error: 'No hay ventana de transferencia.' };
    let dS = span / nS, dT = 0.08 * m.tof;
    for (let k = 0; k < 40 && dT > 1e-4 * m.tof; k++) {
      let ok = false;
      for (const [a, b] of [[dS, 0], [-dS, 0], [0, dT], [0, -dT]]) { if (m.td + a < t0) continue; const x = evaluar(m.td + a, m.tof + b); if (x && x.J < m.J) { m = x; ok = true; } }
      if (!ok) { dS /= 2; dT /= 2; }
      if (!(k % 8)) yield;
    }
    const tA = m.td + m.tof, ra = v3(), va = v3(), pA = v3(), qA = v3();
    this._estadoTramo(base.tramo, m.td, ra, va);
    // El primer tiro, desde la propia órbita; si se resiste, corrección a medio camino
    let tiro = yield* this._apuntar(alm, m.td, ra, B, A, tA, normal);
    if (!tiro) return { error: 'No hay trayectoria hasta el destino.' };
    const maniobras = [this._maniobra(m.td, 'salida', sub(tiro.v, va), A)], tramos = [];
    tiro = yield* this._afinar(alm, tiro, m.td, B, A, tA, normal, [0.45, 0.6, 0.6], tramos, maniobras);
    if (tiro.error > this._tolerancia(alm, B)) return { error: 'No consigo afinar la llegada.' };
    const c = yield* this._capturar(alm, tiro, B);
    if (c.error) return c;
    return { salida: m.td, tramos: [...tramos, ...c.tramos], final: c.final, maniobras: [...maniobras, c.maniobra] };
  }

  /** Del satélite A a una órbita baja de su cuerpo madre P. */
  *_bajar(alm, base, P) {
    const A = base.cuerpo, muP = G * alm.masaNucleo(P), rCap = this.radioAparcamiento(P, alm), rA = v3(), vA = v3(), r = v3(), v = v3(), t0 = base.tMin + 0.5 * Math.min(base.P, 0.5);
    if (!(rCap > 0)) return { error: 'Ahí no hay órbita baja segura.' };
    alm.relativo(A, t0, rA, vA);
    const d = norm(rA), W = unit(cross(rA, vA)), tan = unit(cross(W, rA)), vt = Math.sqrt((2 * muP * rCap) / (d * (d + rCap)));
    const q = this._quemaSalida(alm, base, sub(scale(tan, vt), vA), t0);
    if (!q) return { error: 'No hay salida limpia desde esta órbita.' };
    const maniobras = [this._maniobra(q.t, 'salida', q.dv, A)], tramos = [], pA = v3(), qA = v3(), pP = v3(), qP = v3();
    this._estadoTramo(base.tramo, q.t, r, v);
    const tH = Math.PI * Math.sqrt(((d + rCap) / 2) ** 3 / muP), lejos = 1.15 * alm.soi[A];
    let est = { r: copy3(r), v: add(v, q.dv), t: q.t };
    if (alm.m[A] > 0 && base.tramo.tipo === 'orbita') {
      est = yield* this._integrar(alm, q.t, r, est.v, { hasta: q.t + 0.8 * tH, parar: (t, y) => { alm.estado(A, t, pA, qA); return Math.hypot(y[0] - pA[0], y[1] - pA[1], y[2] - pA[2]) > lejos; } });
      if (est.motivo === 'impacto') return { error: 'La salida choca con el cuerpo de partida.' };
      tramos.push(est);
    }
    // Ajuste de la velocidad transversal para que el periastro caiga a la altura de aparcamiento
    alm.estado(P, est.t, pP, qP);
    const rr = sub(est.r, pP), vv = sub(est.v, qP), rn = norm(rr), u = scale(rr, 1 / rn), vr = dot(vv, u), th = unit(sub(vv, scale(u, vr)));
    let meta = rCap, mejor = null;
    for (let k = 0; k < 6; k++) {
      const w = Math.sqrt((vr * vr + 2 * muP * (1 / meta - 1 / rn)) / ((rn * rn) / (meta * meta) - 1)), vn = add(add(scale(u, vr), scale(th, w)), qP);
      const sal = yield* this._integrar(alm, est.t, est.r, vn, { hasta: est.t + 2.5 * tH, objetivo: P, minimoDesde: est.t + 0.05 * tH });
      alm.estado(P, sal.t, pP, qP);
      const el = elementosDeEstado(sub(sal.r, pP), sub(sal.v, qP), muP, sal.t), rp = Math.abs(el.a) * Math.abs(1 - el.e), error = sal.motivo === 'impacto' ? 9 : Math.abs(rp / rCap - 1);
      if (!mejor || error < mejor.error) mejor = { v: vn, sal, error };
      if (error < 0.02) break;
      meta *= clamp(rCap / Math.max(rp, 0.2 * rCap), 0.6, 1.8);
    }
    if (mejor.error > 1.5) return { error: 'No consigo bajar a una órbita segura.' };
    if (tramos.length) maniobras.push(this._maniobra(est.t, 'correccion', sub(mejor.v, est.v), mejor.sal.D[0])); else maniobras[0] = this._maniobra(q.t, 'salida', sub(mejor.v, v), A);
    const c = yield* this._capturar(alm, mejor, P);
    if (c.error) return c;
    return { salida: q.t, tramos: [...tramos, ...c.tramos], final: c.final, maniobras: [...maniobras, c.maniobra] };
  }

  /* ---------------- Rumbo directo con empuje continuo ---------------- */

  *_planDirecto(alm, base, B, opts) {
    const { sim } = this, cuerpos = sim.cuerpos, aMax = (opts.g ?? 0.5) * G0_UA_DIA2, rCap = this.radioAparcamiento(B, alm), muB = G * alm.masaNucleo(B), W = this._normal(alm, B, sim.t);
    const r0 = v3(), v0 = v3(), rB = v3(), vB = v3();
    let td = base.tMin, T = 1, lado = 1, dir = v3(), rf = v3(), vf = v3(), desvio = v3(), pol = null;
    // Se llega de lado y por la tangente, a la altura de aparcamiento
    const llegada = () => {
      alm.estado(B, td + T, rB, vB); dir = unit(sub(rB, r0));
      if (rCap > 0) { let q = sub(dir, scale(W, dot(dir, W))); q = norm(q) > 0.05 ? unit(q) : unit(cross(W, [1, 0, 0])); const p = scale(cross(q, W), lado); rf = mas(rB, p, rCap); vf = mas(vB, q, Math.sqrt(muB / rCap)); }
      else { rf = mas(rB, dir, -this._separacion(B)); vf = copy3(vB); }
    };
    // Duración con la que el tirón más fuerte es justo el que da el motor
    const tiempo = () => {
      for (let k = 0; k < 40; k++) {
        llegada();
        const D = sub(rf, r0); let pico = 0;
        for (const s of [0, 0.5, 1]) { const a = v3(); for (let q = 0; q < 3; q++) a[q] = (6 * D[q]) / (T * T) * (1 - 2 * s) + ((-4 + 6 * s) * v0[q] + (-2 + 6 * s) * vf[q]) / T + (desvio[q] * 16 * (2 - 12 * s + 12 * s * s)) / (T * T); pico = Math.max(pico, norm(a)); }
        const f = Math.sqrt(pico / aMax); T *= clamp(f, 0.3, 3);
        if (Math.abs(f - 1) < 1e-6) break;
      }
      llegada();
    };
    const crear = () => {
      tiempo();
      const D = sub(rf, r0), c0 = v3(), c1 = v3();
      for (let q = 0; q < 3; q++) { c0[q] = (6 * D[q]) / (T * T) - (4 * v0[q] + 2 * vf[q]) / T; c1[q] = (-12 * D[q]) / T ** 3 + (6 * (v0[q] + vf[q])) / (T * T); }
      return { tipo: 'motor', alm, t0: td, t1: td + T, r0: copy3(r0), v0: copy3(v0), c0, c1, desvio: copy3(desvio), cuerpo: base.cuerpo };
    };
    // Lo que no se puede atravesar: estrellas, planetas y las lunas de los dos extremos
    const familia = (i) => [i, alm.padre[i]].filter((k) => k >= 0), cerca = new Set([...familia(base.cuerpo), ...familia(B)]);
    const estorbos = cuerpos.filter((c) => !c.destruido && !c.virtual && c.masa > 0 && (c.tipo === 'estrella' || c.tipo === 'planeta' || (c.tipo === 'luna' && (cerca.has(c.indice) || cerca.has(alm.padre[c.indice])))))
      .map((c) => ({ i: c.indice, d: c.tipo === 'estrella' ? Math.max(8 * c.radio, 0.05) : 4 * c.radio, r: c.radio }));
    const x = v3(), u0 = v3(), p = v3();
    /** Por dónde pasa más pegada a algo: { falta (en distancias de seguridad; > 0 estorba), choca, s, k, d }. */
    const mirar = function* () {
      let peor = { falta: -Infinity, choca: 0 };
      for (const e of estorbos) { alm.estado(e.i, td, p); e.tope = Math.min(e.d, 0.95 * norm(sub(r0, p))); }
      for (const e of estorbos) { alm.estado(e.i, td + T, p); e.tope = Math.min(e.tope, 0.95 * norm(sub(rf, p))); }
      // El instante por fuera y los cuerpos por dentro: así comparten la cuenta de dónde está cada uno
      for (let k = 1; k < 64; k++) {
        const w = k / 64, s0 = w * w * (3 - 2 * w), t = td + T * s0; // más muestras en los extremos
        polinomio(pol, t, x, u0);
        for (const e of estorbos) {
          alm.estado(e.i, t, p); const d = e.tope, s = sub(x, p), n = norm(s), falta = (d - n) / d;
          if (falta > peor.falta) peor = { falta, choca: Math.max(peor.choca, n < 1.02 * e.r ? 1 : 0), s, k: s0, d, n }; else if (n < 1.02 * e.r) peor.choca = 1;
        }
        if (!(k % 21)) yield;
      }
      return peor;
    };
    // Se sale en el punto de la órbita que deja el camino despejado y ya apunta hacia el destino
    const enOrbita = base.tramo.tipo === 'orbita' && base.P < 60, espera = Math.min(base.P, 1), nS = enOrbita ? 20 : 1;
    let mejor = null;
    for (let k = 0; k < nS; k++) for (const l of rCap > 0 ? [1, -1] : [1]) {
      td = base.tMin + (espera * k) / nS; lado = l; T = mejor?.T ?? 1;
      this._estadoTramo(base.tramo, td, r0, v0); pol = crear();
      const m = yield* mirar(), nota = T * (1 + 0.6 * Math.max(0, m.falta) + 5 * m.choca) + 0.3 * (td - base.tMin);
      if (!mejor || nota < mejor.nota) mejor = { nota, td, lado, T };
    }
    ({ td, lado, T } = mejor); this._estadoTramo(base.tramo, td, r0, v0); pol = crear();
    // Si aun así estorba algo, se rodea
    let limpio = { falta: Infinity };
    for (let vuelta = 0; vuelta < 6; vuelta++) {
      const m = yield* mirar(), pena = Math.max(0, m.falta) + 5 * m.choca;
      if (pena < limpio.falta) limpio = { falta: pena, desvio: copy3(desvio) };
      if (m.falta <= 0) break;
      let hacia = sub(m.s, scale(dir, dot(m.s, dir))); hacia = norm(hacia) > 0.05 * m.d ? unit(hacia) : unit(cross(dir, W));
      desvio = mas(desvio, hacia, (1.25 * (m.d - m.n) + 0.25 * m.d) / Math.max(16 * m.k * m.k * (1 - m.k) * (1 - m.k), 0.15)); pol = crear();
    }
    if (limpio.desvio) { desvio = limpio.desvio; pol = crear(); }
    const muestra = v3(), u = v3(); let vMax = 0, sGiro = 0.5, dv = 0, previa = null;
    for (let k = 0; k <= 200; k++) { polinomio(pol, td + (T * k) / 200, muestra, u); const w = norm(sub(u, scale(add(v0, vf), 0.5))); if (w > vMax) { vMax = w; sGiro = k / 200; } if (previa) dv += norm(sub(u, previa)); previa = copy3(u); }
    const final = rCap > 0 ? { tipo: 'orbita', alm, cuerpo: B, mu: muB, r0: sub(rf, rB), v0: sub(vf, vB), tRef: td + T, t0: td + T, t1: Infinity } : { tipo: 'escolta', alm, cuerpo: B, desfase: sub(rf, rB), t0: td + T, t1: Infinity };
    const cero = v3(), man = (t, tipo, c) => ({ ...this._maniobra(t, tipo, cero, c), dvKmS: 0 });
    return yield* this._cerrarPlan({
      modo: 'directo', alm, destino: B, origen: base.cuerpo, dvKmS: dv * KMS_POR_UA_DIA, tramos: [...base.previos, { ...base.tramo, t1: td }, pol, final],
      maniobras: [man(td, 'encendido', base.cuerpo), man(td + sGiro * T, 'giro', alm.dominante(td + sGiro * T, (polinomio(pol, td + sGiro * T, muestra, u), muestra))), man(td + T, 'encuentro', B)],
      extra: { aceleracionG: opts.g ?? 0.5, vMaxKmS: vMax * KMS_POR_UA_DIA, vMaxC: vMax / C_UA_DIA },
    });
  }

  /* ---------------- Ejecutar y cancelar ---------------- */

  ejecutar(plan) {
    if (!plan || plan.error || !plan.tramos) return false;
    const { sim, nave } = this;
    if (sim.t > plan.salida + 1e-6) return false; // el plan ha caducado
    nave.tramos = plan.tramos.slice(); nave.tramos[0] = { ...nave.tramos[0], t0: -Infinity };
    nave.plan = plan; nave.maniobras = plan.maniobras; nave.estadoViaje = 'esperando';
    this._tPrev = sim.t;
    sim._emit('rumbo', { destino: plan.destino, plan });
    this.actualizar();
    return true;
  }

  /** Anula el viaje: antes de salir, la nave se queda donde está; en vuelo, a la deriva. */
  cancelar() {
    const { sim, nave } = this;
    if (!nave.plan) return;
    if (sim.t < nave.plan.salida) nave.tramos = [{ ...nave.tramos[0], t1: Infinity }];
    else if (sim.t < nave.plan.llegada) { nave.tramos = deUnTiron(this._deriva(sim._alDia(), sim.t, nave.r, nave.v)); nave.tramos[0].t0 = -Infinity; }
    else nave.tramos = [{ ...nave.tramos[nave.tramos.length - 1], t0: -Infinity }];
    nave.estadoViaje = nave.tramos.length === 1 && nave.tramos[0].tipo !== 'vuelo' && periodoDe(nave.tramos[0]) < Infinity ? 'aparcada' : 'a-la-deriva';
    nave.plan = null; nave.maniobras = [];
    this.actualizar();
  }

  /** Órbita actual de la nave alrededor de su cuerpo de referencia (n puntos relativos, UA). */
  orbita(n = 192, out = new Float64Array(3 * n)) {
    const { sim, nave } = this, c = sim.porId.get(nave.dominante), mu = G * sim.alm.masaNucleo(c.indice);
    if (!(mu > 0)) return out.fill(0);
    const rel = sub(nave.r, sim.pos(c.id)), el = elementosDeEstado(rel, sub(nave.v, sim.vel(c.id)), mu, sim.t);
    return puntosConica(el, n, out, c.soi < Infinity ? c.soi : 3 * norm(rel));
  }
}

/* ================================================================== */
/*  Utilidades de tramos                                                */
/* ================================================================== */

export function periodoDe(tr) {
  if (tr.tipo !== 'orbita') return Infinity;
  if (tr._P === undefined) { const e = 2 / norm(tr.r0) - dot(tr.v0, tr.v0) / tr.mu; tr._P = e > 0 ? TAU / Math.sqrt(tr.mu * e ** 3) : Infinity; }
  return tr._P;
}

/** Interpolación quíntica entre nodos (posición, velocidad y aceleración de dos cuerpos). */
function interpolar(tr, t, r, v) {
  const T = tr.T;
  let lo = 0, hi = T.length - 1;
  if (t >= T[hi]) lo = hi - 1; else while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= t) lo = m; else hi = m; }
  while (lo > 0 && T[lo + 1] === T[lo]) lo--;
  const h = T[lo + 1] - T[lo], dom = tr.D[lo], P = tr.P, V = tr.V, a = 3 * lo, b = a + 3;
  if (!(h > 0)) { for (let q = 0; q < 3; q++) { r[q] = P[a + q]; v[q] = V[a + q]; } return dom; }
  const s = clamp((t - T[lo]) / h, 0, 1), s2 = s * s, s3 = s2 * s, s4 = s3 * s, s5 = s4 * s, mu = G * tr.alm.masaNucleo(dom);
  const ka = -mu / Math.hypot(P[a], P[a + 1], P[a + 2]) ** 3, kb = -mu / Math.hypot(P[b], P[b + 1], P[b + 2]) ** 3;
  const H0 = 1 - 10 * s3 + 15 * s4 - 6 * s5, H1 = s - 6 * s3 + 8 * s4 - 3 * s5, H2 = 0.5 * (s2 - 3 * s3 + 3 * s4 - s5), H3 = 10 * s3 - 15 * s4 + 6 * s5, H4 = -4 * s3 + 7 * s4 - 3 * s5, H5 = 0.5 * (s3 - 2 * s4 + s5);
  const G0 = -30 * s2 + 60 * s3 - 30 * s4, G1 = 1 - 18 * s2 + 32 * s3 - 15 * s4, G2 = 0.5 * (2 * s - 9 * s2 + 12 * s3 - 5 * s4), G4 = -12 * s2 + 28 * s3 - 15 * s4, G5 = 0.5 * (3 * s2 - 8 * s3 + 5 * s4);
  for (let q = 0; q < 3; q++) {
    const p0 = P[a + q], p1 = P[b + q], v0 = V[a + q] * h, v1 = V[b + q] * h, a0 = ka * p0 * h * h, a1 = kb * p1 * h * h;
    r[q] = H0 * p0 + H1 * v0 + H2 * a0 + H3 * p1 + H4 * v1 + H5 * a1;
    v[q] = (G0 * (p0 - p1) + G1 * v0 + G2 * a0 + G4 * v1 + G5 * a1) / h;
  }
  return dom;
}

/** Trayectoria con motor: polinomio cúbico más un desvío lateral suave. */
function polinomio(tr, t, r, v) {
  const T = tr.t1 - tr.t0, x = clamp(t - tr.t0, 0, T), s = x / T, b = 16 * s * s * (1 - s) * (1 - s), db = (32 * s * (1 - s) * (1 - 2 * s)) / T;
  for (let q = 0; q < 3; q++) {
    r[q] = tr.r0[q] + x * (tr.v0[q] + x * (tr.c0[q] / 2 + (x * tr.c1[q]) / 6)) + tr.desvio[q] * b;
    v[q] = tr.v0[q] + x * (tr.c0[q] + (x * tr.c1[q]) / 2) + tr.desvio[q] * db;
  }
  return r;
}

/** Corta un tramo de vuelo en el instante t (añade ahí un nodo). */
function recortar(tr, t, nav) {
  const r = v3(), v = v3(), dom = nav._estadoTramo(tr, t, r, v, true);
  let n = 0; while (n < tr.T.length && tr.T[n] < t) n++;
  const p = v3(), q = v3(); tr.alm.estado(dom, t, p, q);
  return { ...tr, T: [...tr.T.slice(0, n), t], P: [...tr.P.slice(0, 3 * n), ...r], V: [...tr.V.slice(0, 3 * n), ...v], D: [...tr.D.slice(0, n), dom], t1: t, t, r: add(p, r), v: add(q, v), dom, eventos: tr.eventos.filter((e) => e.t <= t) };
}

/* ================================================================== */
/*  Textos                                                              */
/* ================================================================== */

const _formatos = [], num = (x, d = 1) => (_formatos[d] ??= new Intl.NumberFormat('es-ES', { maximumFractionDigits: d })).format(x);
export function textoDuracion(d) {
  const x = Math.abs(d);
  if (x < 1 / 24) return `${num(x * 1440, 0)} min`;
  if (x < 2) return `${num(x * 24, 1)} h`;
  if (x < 60) return `${num(x, x < 20 ? 1 : 0)} días`;
  if (x < 730) return `${num(x / 30.44, 1)} meses`;
  return `${num(x / 365.25, x < 36525 ? 1 : 0)} años`;
}

function resumir(plan, A, B, sim) {
  const sale = plan.espera < 0.02 ? 'ahora mismo' : `dentro de ${textoDuracion(plan.espera)}`;
  let s;
  if (plan.modo === 'directo') {
    s = `Salimos de ${A.nombre} ${sale} con el motor encendido. ${textoDuracion(plan.duracion)} de viaje a ${num(plan.aceleracionG, 2)} g, con punta de ${num(plan.vMaxKmS, 0)} km/s`;
    s += plan.vMaxC > 0.001 ? ` (${num(plan.vMaxC * 100, 1)} % de la velocidad de la luz).` : '.';
  } else {
    s = `Salimos de ${A.nombre} ${sale} y llegamos a ${B.nombre} tras ${textoDuracion(plan.duracion)} de vuelo.`;
    if (plan.escalas.length) s += ` Hacemos escala en ${plan.escalas.map((id) => sim.porId.get(id).nombre).join(' y ')}.`;
    s += ` Δv total: ${num(plan.dvTotalKmS, 2)} km/s.`;
  }
  s += plan.orbitaFinalKm != null ? ` Quedamos en órbita a ${num(plan.orbitaFinalKm, 0)} km de altura.` : ` Nos quedamos escoltando ${B.nombre}.`;
  return s;
}

export { interpolar, polinomio, estadoDeElementos };

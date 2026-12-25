// orbitas.js · Simulación orbital real de La Malkevnia (física pura, sin Three.js)
//
//   createSystem(meta, opts)  -> simulador del sistema (ver README.md)
//   crearMapa(sim, opts)      -> de la física a la pantalla, para dibujarlo
//   kepler.*, lambert, CONST  -> utilidades sueltas
//   diasDesdeFecha, fechaDesdeDias -> t = 0 es el 1 de enero de 2000 a mediodía (J2000)
//
// Unidades: UA, días y masas solares; velocidades en UA/día. Marco inercial baricéntrico con los
// ejes de la escena de sistemas-estelares (Y arriba, órbitas cerca del plano XZ, prógrado de +X a +Z).
//
// Dos maneras de mover los cuerpos, que se pueden cambiar en marcha:
//  · 'kepler': efemérides analíticas (almanaque.js) con perturbaciones seculares. Cualquier fecha al
//    instante, hacia delante o hacia atrás.
//  · 'n-cuerpos': todos tiran de todos (integrador.js), con choques, capturas y expulsiones. Al volver
//    a 'kepler' se ajustan órbitas nuevas al estado al que se ha llegado, sin saltos.

import * as FEN from './fenomenos.js';
import {
  CONST, NIVELES_TIEMPO, TAU, aConvencionEscena, clamp, cross, dot, elementosDeEstado, get3, kepler, lambert, makeRng, mas, norm,
  puntosConica, resolverKepler, rotarDePlano, scale, sub, unit,
} from './kepler.js';
import { Almanaque } from './almanaque.js';
import { construirCuerpos, densidadDe, esGaseosoTipo } from './cuerpos.js';
import { Hermite } from './integrador.js';
import { Mapa } from './mapa.js';
import { Navegante, deUnTiron, textoDuracion } from './viajes.js';

const { G, UA_KM, L_SOL_W, C_UA_DIA } = CONST;
const LIMBO = FEN.OSCURECIMIENTO_LIMBO;

/* ---------------- Fechas ---------------- */
const J2000_MS = Date.UTC(2000, 0, 1, 12) - 69184; // 1 de enero de 2000, 12:00 TT, en UTC de hoy

/** Días desde J2000 de una fecha (por defecto, ahora). */
export const diasDesdeFecha = (fecha = new Date()) => (+fecha - J2000_MS) / 864e5;
/** Fecha de un instante de la simulación, o null si se sale del calendario de JavaScript. */
export function fechaDesdeDias(t) { const d = new Date(J2000_MS + t * 864e5); return Number.isFinite(+d) ? d : null; }

/* ---------------- Entrada pública ---------------- */
export function createSystem(meta, opts = {}) {
  if (!meta || typeof meta !== 'object') throw new Error('orbitas: createSystem necesita el metadato del sistema');
  return new Sistema(meta, opts);
}
export function crearMapa(sim, opts = {}) { return new Mapa(sim, opts); }

export class Sistema {
  constructor(spec, opts = {}) {
    this.meta = spec;
    this.nombre = spec.nombre || 'Sistema sin nombre';
    this.opts = { lunas: true, troyanos: true, cometas: true, perturbaciones: true, relatividad: true, presupuestoMs: 6, nTroyanos: 10, ...opts };
    this.NIVELES_TIEMPO = NIVELES_TIEMPO;
    this._oyentes = new Map();
    const c = construirCuerpos(spec, this.opts);
    this.cuerpos = c.cuerpos; this.porId = c.porId; this.raiz = c.raiz;
    this._original = new Almanaque({ ...c, epoca: 0, perturbaciones: this.opts.perturbaciones, relatividad: this.opts.relatividad });
    this.version = 0;
    this._usar(this._original);
    this.t = opts.t0 ?? 0;
    this.escalaTiempo = opts.escalaTiempo ?? 1;
    this.pausado = false;
    this.modo = 'kepler';
    const N = this.cuerpos.length;
    this.estado = { t: this.t, r: new Float64Array(3 * N), v: new Float64Array(3 * N) };
    this._evaluar();
    this._eclipsesPrevios = new Map();
    this.navegante = new Navegante(this);
    this.nave = this.navegante.nave;
    this.navegante.colocarInicial(opts.nave);
    if (opts.modo === 'n-cuerpos') this.setModo('n-cuerpos');
  }

  /** Adopta un almanaque y publica en los cuerpos lo que depende de él. */
  _usar(alm) {
    this.alm = alm; this.version++;
    this._cands = null; this._sucio = false;
    for (const c of this.cuerpos) { c.hijos = []; c.soi = alm.soi[c.indice]; c.hill = alm.hill[c.indice]; }
    for (const c of this.cuerpos) { const p = alm.padre[c.indice]; c.padre = p >= 0 ? this.cuerpos[p].id : null; if (p >= 0 && !c.destruido) this.cuerpos[p].hijos.push(c.id); }
  }

  /** Almanaque puesto al día (en n-cuerpos, reajustado al estado actual). */
  _alDia() { if (this._sucio) this._rectificar(); return this.alm; }

  _evaluar() { this.alm.evaluar(this.t, this.estado.r, this.estado.v); this.estado.t = this.t; }

  _ind(x) { return typeof x === 'number' ? x : typeof x === 'string' ? this.porId.get(x)?.indice ?? -1 : x?.indice ?? -1; }

  /* ================================================================ */
  /*  Estado y tiempo                                                   */
  /* ================================================================ */

  cuerpo(id) { return this.porId.get(id) || null; }
  pos(id, out = [0, 0, 0]) { if (id === 'nave') { const r = this.nave.r; out[0] = r[0]; out[1] = r[1]; out[2] = r[2]; return out; } const i = this._ind(id); return i < 0 ? null : get3(this.estado.r, i, out); }
  vel(id, out = [0, 0, 0]) { if (id === 'nave') { const v = this.nave.v; out[0] = v[0]; out[1] = v[1]; out[2] = v[2]; return out; } const i = this._ind(id); return i < 0 ? null : get3(this.estado.v, i, out); }

  /** Estado del sistema en cualquier instante, sin mover la simulación. */
  stateAt(t) {
    const N = this.cuerpos.length, r = new Float64Array(3 * N), v = new Float64Array(3 * N);
    this._alDia().evaluar(t, r, v);
    return { t, r, v };
  }

  setEscalaTiempo(d) { this.escalaTiempo = +d || 0; }
  setPausa(p) { this.pausado = !!p; }

  /** Salta a un instante. En n-cuerpos, la integración continúa desde ahí. */
  setTime(t) {
    this._alDia();
    this.t = t; this._evaluar();
    if (this.modo === 'n-cuerpos') this._arrancarHermite();
    this._eclipsesPrevios.clear();
    this.navegante.actualizar();
    this._detectarEclipses(true);
  }

  setModo(m) {
    if (m === this.modo || (m !== 'kepler' && m !== 'n-cuerpos')) return;
    if (m === 'n-cuerpos') { this.modo = m; this._arrancarHermite(); } else { this._rectificar(); this.modo = m; this._evaluar(); }
    this.navegante.actualizar();
    this._emit('modo', { modo: m });
  }

  /** Olvida lo ocurrido en n-cuerpos y vuelve a las órbitas del metadato (si nadie se ha destruido). */
  restaurar() {
    if (this.alm === this._original && !this._sucio) return true;
    if (this.cuerpos.some((c) => c.destruido)) return false;
    this._usar(this._original); this._evaluar();
    if (this.modo === 'n-cuerpos') this._arrancarHermite();
    this.navegante.actualizar();
    return true;
  }

  /**
   * Avanza la simulación `dtReal` segundos de reloj a `escalaTiempo` días por segundo.
   * Devuelve { t, dtDias, limitado }: en n-cuerpos el tiempo corre menos si el cálculo no da para más.
   */
  step(dtReal) {
    const pedido = this.pausado ? 0 : dtReal * this.escalaTiempo;
    if (!pedido) return { t: this.t, dtDias: 0, limitado: false };
    let D = pedido;
    if (this.modo === 'kepler') { this.t += D; this._evaluar(); }
    else {
      const H = this._hermite, tope = Math.max(0.5, this.opts.presupuestoMs), coste = H.estimar(D) * H.coste;
      if (coste > tope) D *= tope / coste;
      const t0 = performance.now(), n = H.avanzar(D), ms = performance.now() - t0;
      if (n > 200) H.coste = clamp(0.85 * H.coste + 0.15 * (ms / n), 1e-6, 1e-3);
      this.t += D; this.estado.t = this.t; this._sucio = true;
      this._volcar();
      if (H.choques.length) this._chocar();
    }
    const limitado = Math.abs(D) < 0.98 * Math.abs(pedido);
    if (limitado) this._emit('limitado', { factor: D / pedido });
    this.navegante.actualizar();
    this._detectarEclipses();
    return { t: this.t, dtDias: D, limitado };
  }

  /* ---------------- N-cuerpos ---------------- */

  _arrancarHermite() {
    const H = this._hermite || (this._hermite = new Hermite());
    this._indH = this.cuerpos.filter((c) => !c.virtual && !c.destruido).map((c) => c.indice);
    const n = this._indH.length, x = new Float64Array(3 * n), v = new Float64Array(3 * n), { r: R, v: V } = this.estado;
    this._indH.forEach((i, k) => { for (let q = 0; q < 3; q++) { x[3 * k + q] = R[3 * i + q]; v[3 * k + q] = V[3 * i + q]; } });
    // Dos estrellas en contacto comparten envoltura: no chocan mientras sigan en su órbita
    const radio = (i) => { const p = this.alm.padre[i], o = this.alm.orb[p]; return this.alm.comp[p]?.includes(i) && o ? Math.min(this.cuerpos[i].radio, 0.3 * o.a * (1 - Math.min(o.e, 0.99))) : this.cuerpos[i].radio; };
    H.iniciar(this.t, this._indH.map((i) => ({ masa: this.cuerpos[i].masa, radio: radio(i) })), x, v);
  }

  _volcar() {
    const H = this._hermite, { r: R, v: V } = this.estado;
    this._indH.forEach((i, k) => { for (let q = 0; q < 3; q++) { R[3 * i + q] = H.x[3 * k + q]; V[3 * i + q] = H.v[3 * k + q]; } });
    const orden = this.alm.orden; // los nodos virtuales, en el baricentro de sus componentes
    for (let k = orden.length - 1; k >= 0; k--) {
      const i = orden[k], c = this.alm.comp[i];
      if (!c) continue;
      const a = this._subsistema(c[0]), b = this._subsistema(c[1]), M = a.m + b.m || 1;
      for (let q = 0; q < 3; q++) { R[3 * i + q] = (a.m * a.r[q] + b.m * b.r[q]) / M; V[3 * i + q] = (a.m * a.v[q] + b.m * b.v[q]) / M; }
    }
  }

  /** Masa y baricentro del subsistema i (el cuerpo con todo lo que le orbita) en el estado actual. */
  _subsistema(i, hijos = this.alm.masivos, comp = this.alm.comp) {
    const { r: R, v: V } = this.estado, s = { m: 0, r: [0, 0, 0], v: [0, 0, 0] };
    const sumar = (k) => {
      if (comp[k]) comp[k].forEach(sumar);
      else { const m = this.cuerpos[k].masa; s.m += m; for (let q = 0; q < 3; q++) { s.r[q] += m * R[3 * k + q]; s.v[q] += m * V[3 * k + q]; } }
      hijos[k].forEach(sumar);
    };
    sumar(i);
    if (s.m > 0) for (let q = 0; q < 3; q++) { s.r[q] /= s.m; s.v[q] /= s.m; } else { get3(R, i, s.r); get3(V, i, s.v); }
    return s;
  }

  _chocar() {
    const H = this._hermite, avisos = [];
    for (const [a, b] of H.choques) {
      if (H.muerto[a] || H.muerto[b]) continue;
      const [g, p] = H.m[a] >= H.m[b] ? [a, b] : [b, a], cg = this.cuerpos[this._indH[g]], cp = this.cuerpos[this._indH[p]];
      H.fusionar(g, p);
      cg.masa = H.m[g]; cg.mu = G * cg.masa;
      if (cp.radio > 0.05 * cg.radio && cg.tipo !== 'estrella') { cg.radio = Math.cbrt(cg.radio ** 3 + cp.radio ** 3); cg.radioKm = cg.radio * UA_KM; H.radio[g] = cg.radio; }
      cp.destruido = true; cp.masa = 0; cp.mu = 0;
      avisos.push({ a: cg.id, b: cp.id, t: this.t });
    }
    H.choques = [];
    if (!avisos.length) return;
    this._volcar(); this._rectificar(); this._arrancarHermite();
    const tr = this.navegante._tramoEn(this.t);
    for (const x of avisos) { if (tr && this.cuerpos[tr.cuerpo]?.id === x.b) this.navegante.colocar({ alrededorDe: x.a }); this._emit('colision', x); }
  }

  /** Ajusta un almanaque nuevo al estado integrado: órbitas osculadoras, padres y precesiones. */
  _rectificar() {
    const { cuerpos, alm: A } = this, { r: R, v: V } = this.estado, N = cuerpos.length, t = this.t;
    if (this.modo !== 'n-cuerpos') { this._sucio = false; return; }
    const padre = Array.from(A.padre), comp = A.comp;
    const ligado = (i, p) => {
      const d = norm(sub(get3(R, i), get3(R, p))), v = norm(sub(get3(V, i), get3(V, p)));
      return (v * v) / 2 < (G * (A.masaNucleo(p) + cuerpos[i].masa)) / d;
    };
    // ¿Alguien se ha escapado o ha sido capturado? Manda el cuerpo más cercano que lo retenga
    for (const c of cuerpos) {
      const i = c.indice;
      if (c.destruido || c.tipo === 'estrella' || c.virtual) continue;
      let p = A.dominanteCon(R, get3(R, i), i);
      while (p >= 0 && !(ligado(i, p) && (cuerpos[p].virtual || cuerpos[p].masa > c.masa))) p = A.padre[p];
      padre[i] = p >= 0 ? p : A.raiz;
    }
    const hijos = cuerpos.map(() => []);
    for (const c of cuerpos) { const p = padre[c.indice]; if (p >= 0 && !c.destruido && c.masa > 0 && !(comp[p] && comp[p].includes(c.indice))) hijos[p].push(c.indice); }
    const orb = new Array(N).fill(null);
    const orbitaDe = (rr, vv, mu, extra) => { const el = elementosDeEstado(rr, vv, mu, t); return { a: el.a, e: el.e, i: el.i, O: el.O, w: el.w, M0: el.M0, epoca: t, n: el.n, mu, dO: 0, dw: 0, local: false, troyano: null, efem: null, ...extra }; };
    const hecho = new Uint8Array(N);
    const calcular = (i) => {
      if (hecho[i]) return; hecho[i] = 1;
      const c = cuerpos[i], p = padre[i];
      if (p >= 0) calcular(p);
      if (comp[i]) {
        const a = this._subsistema(comp[i][0], hijos), b = this._subsistema(comp[i][1], hijos);
        if (!(a.m > 0) || !(b.m > 0)) { const mu = G * (a.m + b.m), x = 1e-7; orb[i] = { a: x, e: 0, i: 0, O: 0, w: 0, M0: 0, epoca: t, n: Math.sqrt(mu / x ** 3), mu, dO: 0, dw: 0, local: false, troyano: null, efem: null }; return; }
        orb[i] = orbitaDe(sub(b.r, a.r), sub(b.v, a.v), G * (a.m + b.m));
      }
      if (c.virtual || p < 0 || c.destruido || c.tipo === 'estrella') return;
      const s = this._subsistema(i, hijos), nuc = comp[p] ? comp[p].reduce((m, k) => m + this._subsistema(k, hijos).m, 0) : cuerpos[p].masa;
      const rr = sub(s.r, get3(R, p)), vv = sub(s.v, get3(V, p)), mu = G * (nuc + (c.masa > 0 ? s.m : 0)), op = orb[p], local = c.tipo === 'luna' && cuerpos[p].tipo === 'planeta' && !!op;
      if (local) { rotarDePlano(op.i, op.O, rr); rotarDePlano(op.i, op.O, vv); }
      orb[i] = orbitaDe(rr, vv, mu, { local });
    };
    for (let i = 0; i < N; i++) calcular(i);
    const nuevo = new Almanaque({ cuerpos, raiz: this.raiz, padre, comp, orb, epoca: t, perturbaciones: this.opts.perturbaciones, relatividad: this.opts.relatividad });
    // Los troyanos que siguen librando conservan su libración
    for (const c of cuerpos) if (c.tipo === 'troyano' && !c.destruido) {
      const p = this.porId.get(c.datos?.planeta);
      if (!p || p.destruido || padre[c.indice] !== padre[p.indice] || !orb[p.indice]) continue;
      const T = nuevo.libracion(p.indice, orb[c.indice], t);
      if (T) nuevo.orb[c.indice] = { ...nuevo.orb[c.indice], troyano: T };
    }
    this._usar(nuevo);
  }

  /* ================================================================ */
  /*  Órbitas                                                           */
  /* ================================================================ */

  /** Estado relativo al padre y μ (en un par, de la segunda estrella respecto a la primera). */
  _relActual(i, t = this.t) {
    const alm = this.alm, r = [0, 0, 0], v = [0, 0, 0];
    if (this.modo === 'n-cuerpos' && t === this.t) {
      const { r: R, v: V } = this.estado, c = alm.comp[i];
      if (c) { const a = this._subsistema(c[0]), b = this._subsistema(c[1]); return [sub(b.r, a.r), sub(b.v, a.v), G * (a.m + b.m)]; }
      const p = alm.padre[i], s = this._subsistema(i);
      return [sub(s.r, get3(R, p)), sub(s.v, get3(V, p)), alm.orb[i].mu];
    }
    this._alDia().relativo(i, t, r, v);
    return [r, v, this.alm.orb[i].mu];
  }

  /**
   * Elementos osculadores de un cuerpo respecto a su padre, en la convención de sistemas-estelares,
   * con sus ritmos de precesión (rad/día).
   */
  elementos(id, t = this.t) {
    const i = this._ind(id);
    if (i < 0 || !this.alm.orb[i]) return null;
    const [r, v, mu] = this._relActual(i, t), el = elementosDeEstado(r, v, mu, t), o = this.alm.orb[i], g = this.alm.grupo[i];
    let precesion = null;
    if (g) { const x = g.ritmos(this.alm.jGrupo[i], t); precesion = { perihelio: x.perihelio, nodo: x.nodo }; } else if (o.dw || o.dO) precesion = { perihelio: o.dw + o.dO, nodo: o.dO };
    return { a: el.a, e: el.e, ...aConvencionEscena(el), M0: el.M0, epoca: t, n: el.n, periodo: el.periodo, anomalia: el.nu, periapsis: Math.abs(el.a) * Math.abs(1 - el.e), apoapsis: el.e < 1 ? el.a * (1 + el.e) : Infinity, precesion, _F: el };
  }

  /** Órbita osculadora actual relativa al padre: n puntos en un array plano (UA). */
  orbitaRelativa(id, n = 256, out = new Float64Array(3 * n)) {
    const i = this._ind(id);
    if (i < 0 || !this.alm.orb[i]) return out.fill(0);
    const [r, v, mu] = this._relActual(i);
    return puntosConica(elementosDeEstado(r, v, mu, this.t), n, out, 3 * norm(r));
  }

  /** Cuerpo que domina gravitatoriamente en un punto baricéntrico. */
  dominante(r) { return this.cuerpos[this.alm.dominanteCon(this.estado.r, r)].id; }

  /**
   * Ejes de giro de un cuerpo (vectores unitarios): polo norte y meridiano cero. Con rotación IAU
   * ({ ra, dec, w0, w1 } en grados y grados/día) son los de verdad; si no, un eje verosímil y fijo.
   */
  orientacion(id, t = this.t) {
    const c = this.cuerpos[this._ind(id)], q = c.rotacion;
    if (q && q.ra != null) {
      const g = Math.PI / 180, ra = q.ra * g, dec = q.dec * g, ce = Math.cos(23.4392911 * g), se = Math.sin(23.4392911 * g);
      const esc = (x, y, z) => { const ye = y * ce + z * se, ze = -y * se + z * ce; return [x, -ze, ye]; }; // ecuatorial J2000 -> escena
      const polo = esc(Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)), nodo = esc(-Math.sin(ra), Math.cos(ra), 0), W = ((q.w0 + q.w1 * t) % 360) * g;
      // La escena conserva la orientación (es un giro): polo × nodo sigue 90° por delante
      return { polo, meridiano: mas(scale(nodo, Math.cos(W)), cross(polo, nodo), Math.sin(W)) };
    }
    let h = [0, -1, 0], hacia = null;
    if (this.alm.orb[c.indice] && !c.virtual) { const [r, v] = this._relActual(c.indice, t); h = unit(cross(r, v)); hacia = scale(r, -1); }
    if (c.acoplado && hacia) return { polo: h, meridiano: unit(sub(hacia, scale(h, dot(hacia, h)))) };
    if (!c._eje) { const rng = makeRng(`${this.meta.seed ?? this.nombre}|${c.id}|eje`); c._eje = { inc: rng() ** 2 * 0.75, az: rng.range(0, TAU), fase: rng.range(0, TAU) }; }
    const E = c._eje, a = Math.abs(h[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1], x = unit(sub(a, scale(h, dot(a, h)))), y = cross(h, x);
    const lado = mas(scale(x, Math.cos(E.az)), y, Math.sin(E.az)), polo = unit(mas(scale(h, Math.cos(E.inc)), lado, Math.sin(E.inc))), u = unit(cross(polo, lado)), w = cross(polo, u), W = E.fase + (c.periodoRotacion ? (TAU * t) / c.periodoRotacion : 0);
    return { polo, meridiano: mas(scale(u, Math.cos(W % TAU)), w, Math.sin(W % TAU)) };
  }

  /** Latitud y longitud (grados, este positivo) del punto de la superficie en la dirección dada. */
  geografia(id, direccion, t = this.t) {
    const { polo, meridiano } = this.orientacion(id, t), d = unit(direccion), g = 180 / Math.PI;
    return { lat: Math.asin(clamp(dot(d, polo), -1, 1)) * g, lon: Math.atan2(dot(d, cross(polo, meridiano)), dot(d, meridiano)) * g };
  }

  /** Dirección (escena) de un punto de la superficie dado por latitud y longitud. */
  direccionDe(id, lat, lon, t = this.t) {
    const { polo, meridiano } = this.orientacion(id, t), g = Math.PI / 180, c = Math.cos(lat * g), e = cross(polo, meridiano);
    return mas(mas(scale(polo, Math.sin(lat * g)), meridiano, c * Math.cos(lon * g)), e, c * Math.sin(lon * g));
  }

  /**
   * ¿Aguantará el sistema? Mira la separación entre planetas vecinos en radios de Hill mutuos
   * (menos de 3,5: se cruzarán; entre 3,5 y 8: dudoso a millones de años) y, si hay varias
   * estrellas, el hueco que dejan para tener planetas (Holman y Wiegert, 1999).
   * Devuelve { estado, minimo, pares, cuerpos: { id: { estado, motivo } } }.
   */
  estabilidad() {
    const alm = this._alDia(), C = this.cuerpos, pares = [], cuerpos = {};
    const peor = (i, estado, motivo) => { const x = cuerpos[C[i].id]; if (estado !== 'estable' && (!x || (x.estado === 'dudoso' && estado === 'inestable'))) cuerpos[C[i].id] = { estado, motivo }; };
    const planetas = (n) => alm.masivos[n].filter((i) => C[i].tipo === 'planeta' && alm.orb[i].e < 1);
    for (const n of alm.orden) {
      const ps = planetas(n).sort((a, b) => alm.orb[a].a - alm.orb[b].a), M = alm.masaNucleo(n);
      for (let k = 1; k < ps.length; k++) {
        const [i, j] = [ps[k - 1], ps[k]], a = alm.orb[i], b = alm.orb[j], q = a.a * (1 + a.e), p = b.a * (1 - b.e);
        const hill = p > q ? FEN.separacionHill(alm.M[i], q, alm.M[j], p, M) : 0, estado = hill < 3.5 ? 'inestable' : hill < 8 ? 'dudoso' : 'estable';
        pares.push({ a: C[i].id, b: C[j].id, hill, cruzan: p <= q, estado });
        peor(i, estado, `órbita muy cerca de la de ${C[j].nombre}`); peor(j, estado, `órbita muy cerca de la de ${C[i].nombre}`);
      }
      const c = alm.comp[n];
      if (!c || !(alm.orb[n].e < 1)) continue;
      const { a, e } = alm.orb[n], [M1, M2] = c.map((k) => alm.M[k]), u = Math.min(M1, M2) / (M1 + M2);
      const hueco = a * (1.6 + 5.1 * e - 2.22 * e * e + 4.12 * u - 4.27 * e * u - 5.09 * u * u + 4.61 * e * e * u * u);
      for (const i of ps) { const x = (alm.orb[i].a * (1 - alm.orb[i].e)) / hueco; peor(i, x < 1 ? 'inestable' : x < 1.15 ? 'dudoso' : 'estable', 'demasiado cerca de las dos estrellas que rodea'); }
      c.forEach((k, z) => {
        const m = (z ? M1 : M2) / (M1 + M2), tope = a * (0.464 - 0.38 * m - 0.631 * e + 0.586 * m * e + 0.15 * e * e - 0.198 * m * e * e);
        const bajar = (r) => { for (const i of planetas(r)) { const x = (alm.orb[i].a * (1 + alm.orb[i].e)) / tope; peor(i, x > 1 ? 'inestable' : x > 0.85 ? 'dudoso' : 'estable', 'la otra estrella tira demasiado de su órbita'); } if (alm.comp[r]) alm.comp[r].forEach(bajar); };
        bajar(k);
      });
    }
    for (const c of C) if (c.tipo === 'luna' && !c.destruido) { if (c.datos?.inestable) peor(c.indice, 'inestable', 'demasiado lejos de su planeta: la estrella se la llevará'); else { const p = cuerpos[c.padre]; if (p) peor(c.indice, p.estado, 'su planeta no tiene la órbita asegurada'); } }
    const todos = Object.values(cuerpos).map((x) => x.estado), minimo = pares.reduce((m, x) => Math.min(m, x.hill), Infinity);
    return { pares, minimo, cuerpos, estado: todos.includes('inestable') ? 'inestable' : todos.includes('dudoso') ? 'dudoso' : 'estable' };
  }

  /* ================================================================ */
  /*  Nave (viajes.js)                                                  */
  /* ================================================================ */

  colocarNave(op) { return this.navegante.colocar(op); }
  predict(nave, horizonte, opts) { return this.navegante.predict(nave, horizonte, opts); }
  planificar(destinoId, opts) { return this.navegante.planificar(destinoId, opts); }
  planificarPorPartes(destinoId, opts) { return this.navegante.planificarPorPartes(destinoId, opts); }
  ejecutar(plan) { return this.navegante.ejecutar(plan); }
  cancelarPlan() { this.navegante.cancelar(); }
  orbitaNave(n, out) { return this.navegante.orbita(n, out); }

  /* ================================================================ */
  /*  Eclipses, sombras e iluminación                                   */
  /* ================================================================ */

  _candidatosEclipse() {
    if (this._cands) return this._cands;
    const out = [], alm = this.alm, C = this.cuerpos, sinodico = (P, Pp, retro) => 1 / Math.abs(1 / P + (retro ? 1 : -1) / Pp);
    const estrellas = C.filter((c) => c.tipo === 'estrella' && c.luminosidad > 0 && !c.destruido);
    const cadena = (i) => { const s = []; while (i >= 0) { s.push(i); i = alm.padre[i]; } return s; };
    // Distancia típica entre un planeta y una estrella: la de la órbita que los separa
    const distancia = (p, s) => { const a = cadena(p), b = cadena(s), k = a.find((x) => b.includes(x)); return k === s ? alm.orb[p].a : alm.sats[k].includes(p) ? alm.orb[p].a : alm.orb[k]?.a ?? 1; };
    const comun = (tipo, S, O, R, periodo) => out.push({ tipo, estrella: S.id, ocultador: O.id, receptor: R.id, Rs: S.radio, Ro: O.radio, Rr: R.radio, periodo, S, O, R });
    for (const p of C) {
      if (p.tipo !== 'planeta' || p.destruido || !(alm.orb[p.indice]?.e < 1)) continue;
      const luz = estrellas.map((s) => ({ s, f: s.luminosidad / distancia(p.indice, s.indice) ** 2 })), max = Math.max(...luz.map((x) => x.f)), Pp = alm.periodo(p.indice);
      const soles = luz.filter((x) => x.f > 0.04 * max).map((x) => x.s);
      for (const m of alm.sats[p.indice]) {
        const L = C[m], o = alm.orb[m];
        if (L.tipo !== 'luna' || !(o.e < 1)) continue;
        const P = sinodico(alm.periodo(m), Pp, o.i > Math.PI / 2 && o.local);
        for (const S of soles) { comun('lunar', S, p, L, P); comun('solar', S, L, p, P); }
      }
      // Binarias eclipsantes vistas desde el planeta
      for (const par of C) {
        const c = alm.comp[par.indice];
        if (!c || C[c[0]].tipo !== 'estrella' || C[c[1]].tipo !== 'estrella') continue;
        const [a, b] = c.map((k) => C[k]);
        if (a.destruido || b.destruido) continue;
        const P = sinodico(alm.periodo(par.indice), Pp, false);
        for (const [S, O] of [[a, b], [b, a]]) if (soles.includes(S)) comun('estelar', S, O, p, P);
      }
    }
    return (this._cands = out);
  }

  _mirarEclipse(c, R) {
    const s = get3(R, c.S.indice), o = get3(R, c.O.indice), p = get3(R, c.R.indice);
    return FEN.eclipseDesde(c.tipo === 'solar' ? FEN.puntoSubsombra(s, o, p, c.Rr) : p, s, c.Rs, o, c.Ro, LIMBO);
  }

  /** Eclipses en curso (ahora o en t). Incluye los que ve la nave desde donde está. */
  eclipses(t = this.t) {
    const ahora = t === this.t, R = ahora ? this.estado.r : this.stateAt(t).r, res = [];
    const poner = (tipo, S, O, id, q) => res.push({ tipo, clase: q.clase, estrella: S.id, ocultador: O.id, receptor: id, fraccion: q.fraccion, magnitud: q.magnitud, rs: q.rs, ro: q.ro, sep: q.sep });
    for (const c of this._candidatosEclipse()) { const q = this._mirarEclipse(c, R); if (q.fraccion > 1e-6) poner(c.tipo, c.S, c.O, c.receptor, q); }
    if (ahora) for (const S of this.cuerpos) {
      if (S.tipo !== 'estrella' || !(S.luminosidad > 0) || S.destruido) continue;
      for (const O of this._ocultadores('nave')) { const q = FEN.eclipseDesde(this.nave.r, get3(R, S.indice), S.radio, get3(R, O.indice), O.radio, LIMBO); if (q.fraccion > 1e-6) poner('nave', S, O, 'nave', q); }
    }
    return res;
  }

  _detectarEclipses(callar = false) {
    if (!this._oyentes.get('eclipse')?.size) return;
    const ahora = new Map();
    for (const e of this.eclipses()) ahora.set(`${e.estrella}|${e.ocultador}|${e.receptor}`, e);
    if (!callar) {
      for (const [k, e] of ahora) if (!this._eclipsesPrevios.has(k)) this._emit('eclipse', { fase: 'inicio', eclipse: e });
      for (const [k, e] of this._eclipsesPrevios) if (!ahora.has(k)) this._emit('eclipse', { fase: 'fin', eclipse: e });
    }
    this._eclipsesPrevios = ahora;
  }

  /**
   * Próximos eclipses, ordenados: { tipo, clase, estrella, ocultador, receptor, inicio, maximo, fin,
   * fraccionMax, magnitudMax, lugar? }. Filtros: `receptor`, `cuerpo` (como receptor u ocultador),
   * `tipos`, `porPareja` (como mucho n por pareja) y `minimo` (fracción tapada mínima).
   */
  proximosEclipses(o) { return deUnTiron(this.proximosEclipsesPorPartes(o)); }

  /** Lo mismo como generador, para repartir la búsqueda entre fotogramas. */
  *proximosEclipsesPorPartes({ desde = this.t, hasta, max = 8, receptor, cuerpo, tipos, porPareja = max, minimo = 0 } = {}) {
    const alm = this._alDia(), tope = hasta ?? desde + 3 * 365.25, posicion = (id, t, out) => alm.estado(this.porId.get(id).indice, t, out);
    let res = [];
    for (const c of this._candidatosEclipse()) {
      if ((receptor && c.receptor !== receptor) || (cuerpo && c.receptor !== cuerpo && c.ocultador !== cuerpo) || (tipos && !tipos.includes(c.tipo))) continue;
      const ev = yield* FEN.buscarEclipsesPorPartes({ posicion, candidatos: [c], desde, hasta: Math.min(tope, desde + Math.max(400 * c.periodo, 800)), maxEventos: minimo > 0 ? 4 * porPareja : porPareja, u: LIMBO });
      res.push(...ev.filter((e) => e.fraccionMax >= minimo).slice(0, porPareja));
    }
    res = res.sort((a, b) => a.maximo - b.maximo).slice(0, max);
    for (const e of res) { e.fraccion = e.fraccionMax; e.magnitud = e.magnitudMax; if (e.tipo === 'solar') { e.lugar = this.lugarEclipse(e, e.maximo); yield; } }
    return res;
  }

  /** Punto de la superficie del receptor bajo el eje de la sombra: { lat, lon, central, direccion }. */
  lugarEclipse(e, t = this.t) {
    const alm = this._alDia(), R = this.porId.get(e.receptor), s = alm.estado(this._ind(e.estrella), t, [0, 0, 0]), o = alm.estado(this._ind(e.ocultador), t, [0, 0, 0]), p = alm.estado(R.indice, t, [0, 0, 0]);
    const q = sub(FEN.puntoSubsombra(s, o, p, R.radio), p), eje = unit(sub(o, s)), d = sub(p, o), rho = norm(sub(d, scale(eje, dot(d, eje))));
    return { ...this.geografia(R.id, q, t), central: rho < R.radio, direccion: unit(q) };
  }

  /** Recorrido del centro de la sombra por la superficie durante un eclipse 'solar': [{ t, lat, lon }]. */
  recorridoEclipse(e, n = 60) {
    const out = [];
    for (let k = 0; k <= n; k++) { const t = e.inicio + ((e.fin - e.inicio) * k) / n, l = this.lugarEclipse(e, t); if (l.central) out.push({ t, lat: l.lat, lon: l.lon }); }
    return out;
  }

  /** Lo que ve un observador fijo en la superficie (lat, lon): fracción tapada del astro y clase. */
  eclipseDesdeLugar(e, lat, lon, t = this.t) {
    const alm = this._alDia(), R = this.porId.get(e.receptor), S = this.porId.get(e.estrella), O = this.porId.get(e.ocultador), p = alm.estado(R.indice, t, [0, 0, 0]);
    const d = this.direccionDe(R.id, lat, lon, t), obs = mas(p, d, R.radio), s = alm.estado(S.indice, t, [0, 0, 0]);
    const q = FEN.eclipseDesde(obs, s, S.radio, alm.estado(O.indice, t, [0, 0, 0]), O.radio, LIMBO);
    return { ...q, altura: Math.asin(clamp(dot(unit(sub(s, obs)), d), -1, 1)) * (180 / Math.PI) };
  }

  /**
   * Cómo se ve un eclipse desde un punto fijo (lat, lon del receptor), para dibujarlo: radios
   * aparentes, separación en azimut y altura (todo en radios del astro tapado) y altura sobre el
   * horizonte en grados. En los 'lunar' se mira la luna desde el planeta y lo que la tapa es su sombra.
   */
  cieloEclipse(e, lat, lon, t = this.t) {
    const alm = this._alDia(), en = (id) => alm.estado(this._ind(id), t, [0, 0, 0]), lunar = e.tipo === 'lunar', base = this.porId.get(lunar ? e.ocultador : e.receptor);
    const c = en(base.id), up = this.direccionDe(base.id, lat, lon, t), obs = mas(c, up, base.radio), s = en(e.estrella), S = this.porId.get(e.estrella);
    let astro, ra, tapa, rt, penumbra = 0;
    if (lunar) {
      const L = this.porId.get(e.receptor), l = en(L.id), eje = unit(sub(c, s)), d = dot(sub(l, c), eje);
      const largo = norm(sub(c, s)), umbra = Math.max(base.radio - (d * (S.radio - base.radio)) / largo, 0);
      astro = l; ra = L.radio; tapa = mas(c, eje, d); rt = umbra; penumbra = base.radio + (d * (S.radio + base.radio)) / largo;
    } else { const O = this.porId.get(e.ocultador); astro = s; ra = S.radio; tapa = en(O.id); rt = O.radio; }
    const da = sub(astro, obs), dt = sub(tapa, obs), La = norm(da), ua = scale(da, 1 / La), ut = unit(dt), k = La / ra;
    let este = cross(up, ua); este = norm(este) > 1e-9 ? unit(este) : [1, 0, 0];
    const alto = cross(ua, este), dif = sub(ut, ua);
    return { x: dot(dif, este) * k, y: dot(dif, alto) * k, r: (rt / norm(dt)) * k, penumbra: (penumbra / norm(dt)) * k, altura: Math.asin(clamp(dot(ua, up), -1, 1)) * (180 / Math.PI), lunar };
  }

  /** Duración (segundos) de la fase central, total o anular, en el lugar del máximo. */
  duracionCentral(e) {
    if (e.tipo !== 'solar' || (e.clase !== 'total' && e.clase !== 'anular')) return 0;
    const l = this.lugarEclipse(e, e.maximo), dentro = (t) => { const q = this.eclipseDesdeLugar(e, l.lat, l.lon, t); return q.clase === e.clase; };
    const borde = (s) => { let a = 0, b = 20 / 1440; if (dentro(e.maximo + s * b)) return b; for (let k = 0; k < 24; k++) { const m = (a + b) / 2; if (dentro(e.maximo + s * m)) a = m; else b = m; } return a; };
    return dentro(e.maximo) ? (borde(1) + borde(-1)) * 86400 : 0;
  }

  /** Conos de sombra de planetas y lunas respecto a la estrella que más los ilumina. */
  sombras(t = this.t) {
    const R = t === this.t ? this.estado.r : this.stateAt(t).r, out = [], soles = this.cuerpos.filter((c) => c.tipo === 'estrella' && c.luminosidad > 0 && !c.destruido);
    for (const O of this.cuerpos) {
      if ((O.tipo !== 'planeta' && O.tipo !== 'luna') || O.destruido) continue;
      const p = get3(R, O.indice); let mejor = null, flujo = 0;
      for (const S of soles) { const d = sub(p, get3(R, S.indice)), f = S.luminosidad / dot(d, d); if (f > flujo) { flujo = f; mejor = S; } }
      if (mejor) out.push({ estrella: mejor.id, ocultador: O.id, ...FEN.conoSombra(get3(R, mejor.indice), mejor.radio, p, O.radio) });
    }
    return out;
  }

  /** Cuerpos que pueden hacer sombra a otro: su planeta, sus lunas y sus hermanas. */
  _ocultadores(id) {
    const nave = id === 'nave', c = nave ? this.porId.get(this.nave.dominante) : this.cuerpos[this._ind(id)], out = [];
    if (!c) return out;
    const lunas = (x) => x.hijos.map((h) => this.porId.get(h)).filter((h) => h.tipo === 'luna' && !h.destruido && h !== c);
    if (nave && (c.tipo === 'planeta' || c.tipo === 'luna')) out.push(c);
    out.push(...lunas(c));
    const p = c.padre ? this.porId.get(c.padre) : null;
    if (p && p.tipo === 'planeta') out.push(p, ...lunas(p));
    return out;
  }

  /** Luz que llega a un cuerpo de cada estrella: fracción visible del disco y flujo (W/m²). */
  iluminacion(id, t = this.t) {
    const R = t === this.t ? this.estado.r : this.stateAt(t).r, p = id === 'nave' ? this.nave.r : get3(R, this._ind(id)), oc = this._ocultadores(id), res = [], estrellas = this.cuerpos.filter((c) => c.tipo === 'estrella' && !c.destruido);
    for (const S of estrellas) {
      const s = get3(R, S.indice); let tapado = 0;
      for (const O of [...oc, ...estrellas]) if (O !== S && O.indice !== this._ind(id)) tapado += FEN.eclipseDesde(p, s, S.radio, get3(R, O.indice), O.radio, LIMBO).fraccion;
      const d = norm(sub(p, s)) * UA_KM * 1000, f = clamp(1 - tapado, 0, 1);
      res.push({ estrella: S.id, fraccion: f, flujoWm2: ((S.luminosidad * L_SOL_W) / (4 * Math.PI * d * d)) * f });
    }
    return res;
  }

  /* ================================================================ */
  /*  Lagrange y mareas                                                 */
  /* ================================================================ */

  /** L1..L5 baricéntricos de una pareja: { L1: { r, v }, … }. */
  lagrange(primarioId, secundarioId, t = this.t) {
    const p = this._ind(primarioId), s = this._ind(secundarioId);
    if (p < 0 || s < 0) return null;
    const st = t === this.t ? this.estado : this.stateAt(t), mP = this.alm.masaNucleo(p), mS = this.alm.M[s] || this.cuerpos[s].masa;
    return mP > 0 && mS > 0 ? FEN.puntosLagrange(mP, get3(st.r, p), get3(st.v, p), mS, get3(st.r, s), get3(st.v, s)) : null;
  }

  /** Parejas con puntos de Lagrange: estrellas entre sí, estrella-planeta y planeta-luna mayor. */
  paresLagrange() {
    const out = [], alm = this.alm;
    for (const c of this.cuerpos) {
      if (c.destruido) continue;
      const comp = alm.comp[c.indice];
      if (comp) out.push({ primario: this.cuerpos[comp[0]].id, secundario: this.cuerpos[comp[1]].id });
      else if (c.tipo === 'planeta') {
        out.push({ primario: c.padre, secundario: c.id });
        const l = alm.masivos[c.indice].filter((i) => this.cuerpos[i].tipo === 'luna').sort((a, b) => alm.m[b] - alm.m[a])[0];
        if (l !== undefined) out.push({ primario: c.id, secundario: this.cuerpos[l].id });
      }
    }
    return out;
  }

  /** Mareas que sufre un cuerpo por su padre y sus satélites, límite de Roche y acoplamiento. */
  mareas(id) {
    const i = this._ind(id), c = this.cuerpos[i];
    if (!c || c.virtual || c.destruido || !(c.masa > 0)) return null;
    const alm = this.alm, R = this.estado.r, tipo = c.tipo === 'estrella' ? 'estrella' : esGaseosoTipo(c.subtipo) ? 'gaseoso' : c.subtipo === 'helado' || c.subtipo === 'tundra' ? 'helado' : 'rocoso', pm = c.datos?.marea ?? FEN.PARAMS_MAREA[tipo], rho = densidadDe(c.masa, c.radioKm), fuentes = [];
    const p = alm.padre[i], quien = alm.masivos[i].slice();
    if (p >= 0) quien.unshift(alm.comp[p]?.includes(i) ? alm.comp[p].find((k) => k !== i) : p);
    for (const k of quien) {
      const P = this.cuerpos[k], hijo = alm.padre[k] === i, o = alm.orb[hijo ? k : alm.comp[p]?.includes(i) ? p : i];
      if (P.destruido || !o) continue;
      const Porb = o.e < 1 ? TAU / o.n : null;
      fuentes.push({ perturbador: P.id, nombre: P.nombre, ...FEN.mareas({ mPerturbador: P.virtual ? alm.masaNucleo(k) : alm.M[k], mCuerpo: c.masa, radioKm: c.radioKm, distanciaUA: norm(sub(get3(R, k), get3(R, i))), e: Math.min(o.e, 0.95), periodoOrbitalDias: Porb, periodoRotacionDias: c.acoplado && !hijo ? Porb : c.periodoRotacion, k2: pm.k2, Q: pm.Q }) });
    }
    return { cuerpo: c.id, acoplado: c.acoplado, hillUA: c.hill, soiUA: c.soi, densidad: rho, rocheKm: c.tipo === 'luna' ? c.datos?.rocheKm ?? null : 2.44 * c.radioKm * Math.cbrt(rho / 2.5), inestable: !!c.datos?.inestable, fuentes };
  }

  /* ================================================================ */
  /*  Enganche con la escena de sistemas-estelares                      */
  /* ================================================================ */

  /**
   * Para buildSystem(spec, { efemerides: sim.efemeridesEscena(), reloj: () => sim.t }): posiciones
   * relativas al padre, ya en unidades de escena, de planetas, cometas y pares de estrellas.
   */
  efemeridesEscena() {
    const ahora = (t) => Math.abs(t - this.t) < 1e-9;
    return {
      posicion: (id, t, out) => {
        const c = this.porId.get(id), o = c?.datos?.orbita;
        if (!c || !o || c.destruido || !(o.aEscena > 0) || (c.tipo !== 'planeta' && c.tipo !== 'cometa' && !c.virtual)) return false;
        let el;
        if (this.modo === 'n-cuerpos' && ahora(t)) { const [r, v, mu] = this._relActual(c.indice); el = elementosDeEstado(r, v, mu, t); if (el.e >= 1) return false; } else el = this._alDia().elementos(c.indice, t, {});
        const e = c.virtual ? el.e : Math.min(el.e * ((o.eEscena ?? o.e) / (o.e || 1)), 0.97), k = el.a / (o.aUA || el.a), r = [0, 0, 0];
        const E = resolverKepler(el.M0 + el.n * (t - el.epoca), e), a = o.aEscena * k, x = a * (Math.cos(E) - e), y = a * Math.sqrt(1 - e * e) * Math.sin(E), P = [0, 0, 0], Q = [0, 0, 0];
        baseDe(el, P, Q);
        for (let q = 0; q < 3; q++) r[q] = x * P[q] + y * Q[q];
        out.x = r[0]; out.y = r[1]; out.z = r[2];
        return true;
      },
      iluminacion: (id) => this.iluminacion(id),
      reloj: () => this.t,
    };
  }

  /* ---------------- Eventos ---------------- */

  /** Eventos: eclipse, soi, maniobra, rumbo, llegada, colision, modo y limitado. */
  on(ev, fn) { const s = this._oyentes.get(ev) || new Set(); s.add(fn); this._oyentes.set(ev, s); return () => s.delete(fn); }
  _emit(ev, d) { for (const fn of [...(this._oyentes.get(ev) || [])]) { try { fn(d); } catch (e) { console.error(e); } } }
  dispose() { this._oyentes.clear(); this._hermite = null; }
}

function baseDe(el, P, Q) {
  const cO = Math.cos(el.O), sO = Math.sin(el.O), ci = Math.cos(el.i), si = Math.sin(el.i), cw = Math.cos(el.w), sw = Math.sin(el.w);
  P[0] = cO * cw - sO * sw * ci; P[1] = -sw * si; P[2] = sO * cw + cO * sw * ci;
  Q[0] = -cO * sw - sO * cw * ci; Q[1] = -cw * si; Q[2] = -sO * sw + cO * cw * ci;
}

export { CONST, NIVELES_TIEMPO, C_UA_DIA, kepler, lambert, textoDuracion, Almanaque, Mapa };
export * from './kepler.js';

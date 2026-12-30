// obra.js · Reúne las piezas de un sitio, trocea las caras grandes para que la luz horneada quede suave y lo junta todo en pocas mallas.
// No toca la página: funciona igual en el navegador y en el horno (Node), y siempre en el mismo orden, que es lo que casa cada vértice con su luz.
import * as THREE from 'three';
import { TIPOS } from './detalle.js';

export const PALETA = {
  'piedra-farera': { tipo: 'piedra', color: '#f7f2ff', rugosidad: 0.6 }, 'metal-farero': { tipo: 'chapa', color: '#3d3358', rugosidad: 0.42, metal: 0.75 }, 'cristal-apagado': { tipo: 'vidrio', color: '#2a2140', rugosidad: 0.12 },
  'cristal-encendido': { tipo: 'vidrio', color: '#fff1c8', rugosidad: 0.2, brillo: 3 }, eter: { tipo: 'liso', color: '#40ffd0', rugosidad: 0.4, brillo: 1.4 },
  espuma: { tipo: 'espuma', color: '#d9e6ea', rugosidad: 0.72, translucido: 0.35 }, alga: { tipo: 'planta', color: '#4d6b52', rugosidad: 0.7, translucido: 0.3 },
  casco: { tipo: 'chapa', color: '#cdc6e2', rugosidad: 0.46, metal: 0.2 }, 'casco-oscuro': { tipo: 'chapa', color: '#3a3054', rugosidad: 0.5, metal: 0.35 }, mamparo: { tipo: 'chapa', color: '#6d6390', rugosidad: 0.55, metal: 0.15 },
  acero: { tipo: 'chapa', color: '#a9a6b8', rugosidad: 0.36, metal: 0.9 }, 'latón': { tipo: 'latón', color: '#b08a4a', rugosidad: 0.32, metal: 0.95 }, cobre: { tipo: 'latón', color: '#b4694a', rugosidad: 0.34, metal: 0.95 }, goma: { tipo: 'liso', color: '#1d1a28', rugosidad: 0.85 },
  madera: { tipo: 'madera', color: '#8a5f43', rugosidad: 0.62 }, 'madera-clara': { tipo: 'madera', color: '#c49a6c', rugosidad: 0.6 }, 'madera-oscura': { tipo: 'madera', color: '#4d3329', rugosidad: 0.55 },
  tela: { tipo: 'tela', color: '#7a5fb0', rugosidad: 0.95 }, lana: { tipo: 'tela', color: '#e8dcc6', rugosidad: 1 }, cuero: { tipo: 'cuero', color: '#5a3a30', rugosidad: 0.55 }, papel: { tipo: 'papel', color: '#efe6d2', rugosidad: 0.92, translucido: 0.3 },
  roca: { tipo: 'roca', color: '#6f667f', rugosidad: 0.92 }, tierra: { tipo: 'tierra', color: '#5b4a5e', rugosidad: 0.98 }, arena: { tipo: 'arena', color: '#c9b3d6', rugosidad: 0.98 }, hielo: { tipo: 'hielo', color: '#d6ecff', rugosidad: 0.18, translucido: 0.4 }, nieve: { tipo: 'nieve', color: '#eef2ff', rugosidad: 0.8 },
};

/** Tira de números que crece sola. */
class Tira {
  constructor(Clase, hueco = 4096) { this.a = new Clase(hueco); this.n = 0; }
  hazSitio(k) { if (this.n + k > this.a.length) { const b = new this.a.constructor(Math.max(this.n + k, this.a.length * 2)); b.set(this.a.subarray(0, this.n)); this.a = b; } }
  fin() { return this.a.slice(0, this.n); }
}

const color = new THREE.Color(), cache = new Map(), v = new THREE.Vector3(), qa = new THREE.Quaternion(), EJE_X = new THREE.Vector3(1, 0, 0), EJE_Y = new THREE.Vector3(0, 1, 0), EJE_Z = new THREE.Vector3(0, 0, 1);
/** Color en lineal, venga como venga: '#rrggbb', 0xrrggbb, THREE.Color o [r, g, b] en sRGB de 0 a 1. */
export function lineal(c) {
  if (typeof c === 'string' || typeof c === 'number') { let r = cache.get(c); if (!r) { color.set(c); cache.set(c, r = [color.r, color.g, color.b]); } return r; }
  if (Array.isArray(c)) { const f = x => x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); return [f(c[0]), f(c[1]), f(c[2])]; }
  return [c.r, c.g, c.b];
}
/** `en` puede ser una Matrix4, un Vector3 o { x, y, z, rx, ry, rz, e, ex, ey, ez }. */
export function matriz(en) {
  if (!en) return new THREE.Matrix4(); if (en.isMatrix4) return en.clone(); if (en.isObject3D) { en.updateWorldMatrix(true, false); return en.matrixWorld.clone(); }
  const e = en.e ?? 1; return new THREE.Matrix4().compose(new THREE.Vector3(en.x || 0, en.y || 0, en.z || 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(en.rx || 0, en.ry || 0, en.rz || 0, 'YXZ')), new THREE.Vector3(en.ex ?? e, en.ey ?? e, en.ez ?? e));
}
export function material(m) {
  const b = typeof m === 'string' ? PALETA[m] : m?.base ? { ...PALETA[m.base], ...m } : m; if (!b) throw new Error(`materia desconocida: ${m}`);
  const tipo = b.lamina ? 'lamina' : b.tipo || 'liso', t = TIPOS.indexOf(tipo); if (t < 0) throw new Error(`tipo de superficie desconocido: ${tipo}`);
  return { ...b, t, tipo, color: b.color ?? '#ffffff', rugosidad: b.rugosidad ?? 0.7, metal: b.metal ?? 0, brillo: b.brillo ?? 0, translucido: b.translucido ?? 0, opacidad: b.opacidad ?? 1 };
}

/** Parte por la mitad toda arista más larga que `L`. Decide cada arista por su cuenta, así que dos caras vecinas nunca se abren.
 *  `L` puede ser una función (x, y, z) → largo, que se pregunta en mitad de la arista: así la malla se hace menuda solo donde la luz cambia deprisa, como alrededor de una bombilla pegada a la pared. */
export function trocear(P, N, U, I, L) {
  const tope = L => L * L * 1.0004, fijo = typeof L === 'function' ? null : tope(L);   // un pelo de más: 0,5 justos no se parten en un navegador y en otro no
  const pasa = fijo !== null ? (a, b, l) => l > fijo : (a, b, l) => l > tope(L((P[a * 3] + P[b * 3]) / 2, (P[a * 3 + 1] + P[b * 3 + 1]) / 2, (P[a * 3 + 2] + P[b * 3 + 2]) / 2));
  for (let ronda = 0; ronda < 14; ronda++) {
    const sal = [], medios = new Map(); let parte = false;
    const largo = (a, b) => { const x = P[a * 3] - P[b * 3], y = P[a * 3 + 1] - P[b * 3 + 1], z = P[a * 3 + 2] - P[b * 3 + 2]; return x * x + y * y + z * z; };
    const medio = (a, b) => {
      const k = a < b ? a * 67108864 + b : b * 67108864 + a; let m = medios.get(k); if (m !== undefined) return m; m = P.length / 3; medios.set(k, m);
      for (let e = 0; e < 3; e++) P.push((P[a * 3 + e] + P[b * 3 + e]) / 2);
      let x = N[a * 3] + N[b * 3], y = N[a * 3 + 1] + N[b * 3 + 1], z = N[a * 3 + 2] + N[b * 3 + 2]; const l = Math.hypot(x, y, z) || 1; N.push(x / l, y / l, z / l);
      U.push((U[a * 2] + U[b * 2]) / 2, (U[a * 2 + 1] + U[b * 2 + 1]) / 2); return m;
    };
    for (let i = 0; i < I.length; i += 3) {
      const a = I[i], b = I[i + 1], c = I[i + 2], x = pasa(a, b, largo(a, b)), y = pasa(b, c, largo(b, c)), z = pasa(c, a, largo(c, a)), n = x + y + z;
      if (n === 0) { sal.push(a, b, c); continue; } parte = true;
      if (n === 3) { const p = medio(a, b), q = medio(b, c), r = medio(c, a); sal.push(a, p, r, p, b, q, r, q, c, p, q, r); }
      else if (n === 1) { if (x) { const p = medio(a, b); sal.push(a, p, c, p, b, c); } else if (y) { const p = medio(b, c); sal.push(a, b, p, a, p, c); } else { const p = medio(c, a); sal.push(a, b, p, p, b, c); } }
      else if (!z) { const p = medio(a, b), q = medio(b, c); sal.push(p, b, q); if (largo(a, q) < largo(p, c)) sal.push(a, p, q, a, q, c); else sal.push(a, p, c, p, q, c); }
      else if (!x) { const p = medio(b, c), q = medio(c, a); sal.push(p, c, q); if (largo(a, p) < largo(b, q)) sal.push(a, b, p, a, p, q); else sal.push(a, b, q, b, p, q); }
      else { const p = medio(c, a), q = medio(a, b); sal.push(p, a, q); if (largo(b, p) < largo(c, q)) sal.push(b, c, p, b, p, q); else sal.push(b, c, q, c, p, q); }
    }
    I = sal; if (!parte) break;
  }
  return I;
}

/** Junta en un solo destino todos los trozos que se le echan, con los atributos que pide la materia. */
export class Tejido {
  constructor() { this.pos = new Tira(Float32Array); this.nor = new Tira(Float32Array); this.col = new Tira(Uint8Array); this.mat = new Tira(Uint8Array); this.pie = new Tira(Uint16Array); this.uv = new Tira(Uint16Array); this.tras = new Tira(Uint8Array); this.idx = new Tira(Uint32Array); }
  get vertices() { return (this.pos.n ?? this.pos.length) / 3; }
  /** Echa una geometría ya colocada. Devuelve el rango de vértices e índices que ocupa. */
  echa(geo, M, mt, pieza, L, volteada = false) {
    const g = geo.attributes, n = g.position.count, P = new Array(n * 3), N = new Array(n * 3), U = new Array(n * 2), NM = new THREE.Matrix3().getNormalMatrix(M), gira = M.determinant() < 0 !== volteada;
    if (!g.normal) { geo.computeVertexNormals(); }
    const uvs = mt.lamina && g.uv;
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(g.position, i).applyMatrix4(M); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z;
      v.fromBufferAttribute(geo.attributes.normal, i).applyMatrix3(NM).normalize(); if (volteada) v.negate(); N[i * 3] = v.x; N[i * 3 + 1] = v.y; N[i * 3 + 2] = v.z;
      U[i * 2] = uvs ? g.uv.getX(i) : 0; U[i * 2 + 1] = uvs ? g.uv.getY(i) : 0;
    }
    let I = geo.index ? Array.from(geo.index.array) : Array.from({ length: n }, (_, i) => i); if (gira) for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; }
    if (typeof L === 'function' || L > 0) I = trocear(P, N, U, I, L);
    const m = P.length / 3, v0 = this.vertices, i0 = this.idx.n, c = this.col, a = this.mat; for (const [t, k] of [[this.pos, 3], [this.nor, 3], [c, 4], [a, 4], [this.pie, 2], [this.uv, 2], [this.tras, 1]]) t.hazSitio(m * k);
    this.pos.a.set(P, this.pos.n); this.pos.n += m * 3; this.nor.a.set(N, this.nor.n); this.nor.n += m * 3;
    const fn = typeof mt.color === 'function', gc = g.color && P.length === n * 3 ? g.color : null; let lc = fn ? null : lineal(mt.color);
    const marca = mt.t | ((mt.g || 0) << 5), rug = Math.round(Math.min(1, Math.max(0, mt.rugosidad)) * 255), met = Math.round(mt.metal * 255), bri = Math.round(Math.min(4, mt.brillo) / 4 * 255), op = Math.round(mt.opacidad * 255), tr = Math.round(mt.translucido * 255);
    const [lx, ly, lw, lh] = mt.lamina?.sitio || [0.5, 0.5, 0, 0];
    for (let i = 0; i < m; i++) {
      if (fn) lc = lineal(mt.color(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], N[i * 3], N[i * 3 + 1], N[i * 3 + 2]));
      const o = c.n; for (let e = 0; e < 3; e++) c.a[o + e] = Math.round(Math.sqrt(Math.min(1, lc[e] * (gc ? gc.getComponent(i, e) : 1))) * 255); c.a[o + 3] = op; c.n += 4;
      const q = a.n; a.a[q] = marca; a.a[q + 1] = rug; a.a[q + 2] = met; a.a[q + 3] = bri; a.n += 4;
      this.pie.a[this.pie.n] = pieza; this.pie.a[this.pie.n + 1] = 0; this.pie.n += 2; this.tras.a[this.tras.n++] = tr;
      this.uv.a[this.uv.n] = Math.round((mt.lamina ? lx + U[i * 2] * lw : 0) * 65535); this.uv.a[this.uv.n + 1] = Math.round((mt.lamina ? ly + U[i * 2 + 1] * lh : 0) * 65535); this.uv.n += 2;
    }
    this.idx.hazSitio(I.length); for (let i = 0; i < I.length; i++) this.idx.a[this.idx.n + i] = I[i] + v0; this.idx.n += I.length;
    return { v0, v1: this.vertices, i0, i1: this.idx.n };
  }
  cierra() { for (const k of ['pos', 'nor', 'col', 'mat', 'pie', 'uv', 'tras', 'idx']) this[k] = this[k].fin(); return this; }
}

/** Una tabla con el giro y el sitio de cada pieza: el dibujo fino va pegado a la pieza y no al mundo, y la veta de la madera corre a lo largo de la tabla. */
export class TablaPiezas {
  constructor() { this.t = new Tira(Float32Array, 8192); }
  get n() { return this.t.n / 8; }
  pon(geo, M, mt) {
    const p = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Vector3(); M.decompose(p, q, e); if (e.x < 0) { e.x = -e.x; }
    let veta = mt.veta; if (!veta && (mt.tipo === 'madera' || mt.tipo === 'chapa')) { geo.boundingBox || geo.computeBoundingBox(); geo.boundingBox.getSize(v); const x = v.x * e.x, y = v.y * Math.abs(e.y), z = v.z * Math.abs(e.z); veta = x >= y && x >= z ? 'x' : y >= z ? 'y' : 'z'; }
    if (veta === 'y') q.multiply(qa.setFromAxisAngle(EJE_Z, Math.PI / 2)); else if (veta === 'z') q.multiply(qa.setFromAxisAngle(EJE_Y, -Math.PI / 2));
    const n = mt.grano ?? 1, b = Math.sqrt(mt.relieve ?? (mt.tipo === 'madera' && n < 1 ? n : 1)), t = this.t;   // una madera estirada para un mueble de gigante no tiene los surcos más hondos: sin esto parece derretida
    t.hazSitio(8); t.a.set([q.x * b, q.y * b, q.z * b, q.w * b, p.x, p.y, p.z, n], t.n); t.n += 8; return this.n - 1;
  }
  textura() { const h = Math.max(1, Math.ceil(this.n / 128)), a = new Float32Array(256 * h * 4); a.set(this.t.a.subarray(0, this.t.n)); const x = new THREE.DataTexture(a, 256, h, THREE.RGBAFormat, THREE.FloatType); x.needsUpdate = true; return x; }
}

/** En centésimas, y sin quedarse justo en el filo entre dos. */
const cm = x => { const k = x * 100, r = Math.round(k); return Math.abs(Math.abs(k - Math.trunc(k)) - 0.5) < 1e-3 ? Math.trunc(k) : r; };
export class Obra {
  constructor({ finura = 0.5, celda = 30 } = {}) { this.finura = finura; this.celda = celda; this.piezas = []; this.tabla = new TablaPiezas(); this.tejido = new Tejido(); this.luces = []; this.grupos = ['base']; this.choques = new Tira(Float32Array, 9 * 4096); this.suelos = new Tira(Uint8Array, 4096); this.cerrada = false; }
  grupo(g = 'base') { let i = this.grupos.indexOf(g); if (i < 0) { if (this.grupos.length >= 4) throw new Error(`no caben más de 4 grupos de luz: «${g}»`); i = this.grupos.push(g) - 1; } return i; }
  pieza(geo, m, op = {}) { const mt = material(m); mt.g = this.grupo(mt.grupo); this.piezas.push({ geo, mt, M: matriz(op.en), zona: op.zona || '', choca: op.choca ?? true, fino: op.fino, sombra: op.sombra ?? true, vidrio: op.vidrio ?? mt.opacidad < 1, movil: op.movil ?? null, local: op.local ?? null }); }
  cristal(geo, op = {}) { const mt = material({ tipo: 'vidrio', color: '#dff2ff', rugosidad: 0.06, opacidad: 0.12, ...op, lamina: op.lamina }); mt.g = this.grupo(mt.grupo); this.piezas.push({ geo, mt, M: matriz(op.en), zona: op.zona || '', choca: op.choca ?? true, fino: op.fino, sombra: false, vidrio: true, movil: null, local: null }); }
  choque(geo, op = {}) { this._choca(geo, matriz(op.en), geo.userData?.valla ? 255 : op.suelo ?? 0); }   // 255: una valla (formas.js), que solo se toca por dentro
  _choca(geo, M, suelo) {
    const p = geo.attributes.position, I = geo.index?.array, n = I ? I.length : p.count, t = this.choques, s = this.suelos; t.hazSitio(n * 3); s.hazSitio(n / 3);
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(p, I ? I[i] : i).applyMatrix4(M); t.a[t.n++] = v.x; t.a[t.n++] = v.y; t.a[t.n++] = v.z; } for (let i = 0; i < n / 3; i++) s.a[s.n++] = suelo;
  }
  /** Coloca, trocea y junta. `respiro` suelta la página cada pocos milisegundos. */
  async cierra(respiro) {
    for (const p of this.piezas) {
      p.i = this.tabla.pon(p.geo, p.local || p.M, p.mt); const L = p.fino ?? this.finura; p.r = this.tejido.echa(p.geo, p.M, p.mt, p.i, L);
      if (p.mt.dosCaras) { const b = this.tejido.echa(p.geo, p.M, p.mt, p.i, L, true); p.r.v1 = b.v1; p.r.i1 = b.i1; }
      if (p.choca) this._choca(p.geo, p.M, p.mt.t); if (respiro) await respiro();
    }
    this.tejido.cierra(); this.choques = this.choques.fin(); this.suelos = this.suelos.fin(); this.cerrada = true;
    // la huella de todo: si no casa con la del fichero de luz, es que el sitio ha cambiado desde que se horneó
    // (en milímetros y con sitio para el redondeo: el seno y el coseno no dan el mismo último decimal en todas partes)
    let h = 2166136261; const pos = this.tejido.pos, mete = x => { h = Math.imul(h ^ x, 16777619); }; for (const p of this.piezas) { const a = p.r.v0 ?? 0, z = p.r.v1 ?? a; let sx = 0, sy = 0, sz = 0; for (let i = a; i < z; i++) { sx += pos[i * 3]; sy += pos[i * 3 + 1]; sz += pos[i * 3 + 2]; } const n = Math.max(1, z - a); mete(z - a); mete(cm(sx / n)); mete(cm(sy / n)); mete(cm(sz / n)); }
    for (const l of this.luces) for (const x of Object.values(l)) for (const y of [].concat(x)) mete(typeof y === 'number' ? cm(y) : String(y).length);
    this.huella = `${this.tejido.vertices}-${(h >>> 0).toString(36)}`; return this;
  }
  /** Las mallas: una por zona (y por trozo de terreno, si el sitio es grande) y clase. `luz` trae los bytes de cada grupo y la dirección. */
  mallas(luz) {
    const T = this.tejido, lotes = new Map(), C = this.celda, cen = new THREE.Vector3();
    for (const p of this.piezas) {
      if (p.r.i1 === p.r.i0) continue; let clave = `${p.zona}|${p.vidrio ? 'v' : 's'}`;
      if (p.movil) clave += `|m${p.movil.n}`; else if (C) { p.geo.boundingSphere || p.geo.computeBoundingSphere(); cen.copy(p.geo.boundingSphere.center).applyMatrix4(p.M); clave += `|${Math.floor(cen.x / C)},${Math.floor(cen.z / C)}`; }
      let l = lotes.get(clave); if (!l) lotes.set(clave, l = { zona: p.zona, vidrio: p.vidrio, movil: p.movil, piezas: [], v: 0, i: 0 }); l.piezas.push(p); l.v += p.r.v1 - p.r.v0; l.i += p.r.i1 - p.r.i0;
    }
    const sal = [];
    for (const l of lotes.values()) {
      const g = new THREE.BufferGeometry(), a = { position: [Float32Array, 3, T.pos, false], normal: [Int8Array, 4, T.nor, true], aColor: [Uint8Array, 4, T.col, true], aMat: [Uint8Array, 4, T.mat, true], aPieza: [Uint16Array, 2, T.pie, false], aUv: [Uint16Array, 2, T.uv, true] }, arr = {};
      if (luz) { luz.grupos.forEach((b, k) => { a[`aLuz${k}`] = [Uint8Array, 4, b, true]; }); a.aDir = [Int8Array, 4, luz.dir, true]; }
      for (const k in a) arr[k] = new a[k][0](l.v * a[k][1]);
      const idx = l.v > 65535 ? new Uint32Array(l.i) : new Uint16Array(l.i); let w = 0, j = 0;
      for (const p of l.piezas) {
        const { v0, v1, i0, i1 } = p.r;
        for (const k in a) { const [, s, de] = a[k]; if (k === 'normal') { for (let q = v0, o = w * 4; q < v1; q++, o += 4) { arr.normal[o] = Math.round(de[q * 3] * 127); arr.normal[o + 1] = Math.round(de[q * 3 + 1] * 127); arr.normal[o + 2] = Math.round(de[q * 3 + 2] * 127); } } else arr[k].set(de.subarray(v0 * s, v1 * s), w * s); }
        for (let q = i0; q < i1; q++) idx[j++] = T.idx[q] - v0 + w; w += v1 - v0;
      }
      if (l.movil) aLocal(arr, l.movil.M0); for (const k in a) g.setAttribute(k, new THREE.BufferAttribute(arr[k], a[k][1], a[k][3])); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeBoundingSphere(); g.computeBoundingBox();
      sal.push({ geometria: g, zona: l.zona, vidrio: l.vidrio, movil: l.movil });
    }
    return sal;
  }
}

/** Lo que se horneó en la postura en la que nace un móvil, pasado a las medidas de su grupo: así gira y viaja con él. */
function aLocal(arr, M0) {
  const I = new THREE.Matrix4().copy(M0).invert(), q = new THREE.Quaternion(), e = new THREE.Vector3(); I.decompose(v, q, e); const P = arr.position; for (let i = 0; i < P.length; i += 3) { v.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(I); P[i] = v.x; P[i + 1] = v.y; P[i + 2] = v.z; }
  for (const k of ['normal', 'aDir']) { const N = arr[k]; if (N) for (let i = 0; i < N.length; i += 4) { v.set(N[i], N[i + 1], N[i + 2]).applyQuaternion(q); const l = v.length(); if (l > 127) v.multiplyScalar(127 / l);   // sin este tope, un −131 se guarda en 8 bits como 125 y la luz viene de detrás
    N[i] = Math.round(v.x); N[i + 1] = Math.round(v.y); N[i + 2] = Math.round(v.z); } }
}

/** Geometría para algo que se mueve, con sus partes ya pintadas. `partes`: [[geometría, material, en], …]. Lo macizo y el cristal salen en dos mallas con los mismos vértices: el cristal no tapa, y si todo fuera con él, el fondo de una brújula se pintaba por encima de su borde de delante. */
export function tejerMovil(partes, tabla, grupo, fino = 0) {
  const T = new Tejido(), macizo = [], cristal = [];
  for (const [geo, m, en] of partes) { const mt = material(m), M = matriz(en); mt.g = grupo(mt.grupo); const i = tabla.pon(geo, M, mt), i0 = T.idx.n; T.echa(geo, M, mt, i, fino); if (mt.dosCaras) T.echa(geo, M, mt, i, fino, true); (mt.opacidad < 1 ? cristal : macizo).push([i0, T.idx.n]); }
  T.cierra(); const n = T.pos.length / 3, nor = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let e = 0; e < 3; e++) nor[i * 4 + e] = Math.round(T.nor[i * 3 + e] * 127);
  const A = { position: new THREE.BufferAttribute(T.pos, 3), normal: new THREE.BufferAttribute(nor, 4, true), aColor: new THREE.BufferAttribute(T.col, 4, true), aMat: new THREE.BufferAttribute(T.mat, 4, true), aPieza: new THREE.BufferAttribute(T.pie, 2), aUv: new THREE.BufferAttribute(T.uv, 2, true) };
  const malla = (trozos, vidrio) => { const I = new (n > 65535 ? Uint32Array : Uint16Array)(trozos.reduce((q, [a, b]) => q + b - a, 0)); let w = 0; for (const [a, b] of trozos) { I.set(T.idx.subarray(a, b), w); w += b - a; } const g = new THREE.BufferGeometry(); for (const k in A) g.setAttribute(k, A[k]); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return { geometria: g, vidrio }; };
  return { mallas: [...(macizo.length ? [malla(macizo, false)] : []), ...(cristal.length ? [malla(cristal, true)] : [])], tejido: T };
}

/** Lo que mide cada casilla (en metros) en las versiones de lejos de un personaje. */
export const CASILLAS = [0.006, 0.013, 0.027, 0.055];
/** El mismo cuerpo con menos triángulos: los vértices que caen en la misma casilla, son de la misma pieza y miran al mismo lado pasan a ser uno. No añade vértices, solo índices.
 *  Devuelve { indices, tramos }: primero el cuerpo entero y luego uno por casilla, cada tramo [desde, cuántos]. */
function aligera(P, nor, H, pie, I0) {
  const n = H.length, lado = 1 << Math.ceil(Math.log2(n * 2 + 2)), tab = new Int32Array(lado), K = new Int32Array(n * 4), r = new Uint32Array(n), listas = [I0], tramos = [[0, I0.length]]; let total = I0.length, antes = I0;
  for (const c of CASILLAS) {
    tab.fill(0);
    for (let i = 0; i < n; i++) {
      const o = i * 4, x = K[o] = Math.round(P[i * 3] / c), y = K[o + 1] = Math.round(P[i * 3 + 1] / c), z = K[o + 2] = Math.round(P[i * 3 + 2] / c), d = K[o + 3] = (H[i] * 65536 + pie[i * 2]) * 27 + (Math.round(nor[o] / 106) + 1) * 9 + (Math.round(nor[o + 1] / 106) + 1) * 3 + Math.round(nor[o + 2] / 106) + 1;
      let q = (Math.imul(x, 73856093) ^ Math.imul(y, 19349663) ^ Math.imul(z, 83492791) ^ Math.imul(d, 1540483477)) >>> 0; q = (q ^ q >>> 15) & (lado - 1);
      for (;;) { const e = tab[q]; if (!e) { tab[q] = i + 1; r[i] = i; break; } const w = (e - 1) * 4; if (K[w] === x && K[w + 1] === y && K[w + 2] === z && K[w + 3] === d) { r[i] = e - 1; break; } q = (q + 1) & (lado - 1); }
    }
    const s = new Uint32Array(antes.length); let k = 0; for (let i = 0; i < antes.length; i += 3) { const a = r[antes[i]], b = r[antes[i + 1]], e = r[antes[i + 2]]; if (a !== b && b !== e && a !== e) { s[k++] = a; s[k++] = b; s[k++] = e; } }
    antes = s.subarray(0, k); listas.push(antes); tramos.push([total, k]); total += k;
  }
  const indices = new (n > 65535 ? Uint32Array : Uint16Array)(total); listas.forEach((l, i) => indices.set(l, tramos[i][0])); return { indices, tramos };
}
/** Un personaje: muchos huesos, dos mallas como mucho (lo sólido y el vidrio). `huesos`: [{ o, partes: [[geometría, material, en], …] }, …]. Cada malla lleva en `geometria.userData.tramos` sus versiones de lejos. */
export function tejerFigura(huesos, tabla, grupo) {
  const sal = []; for (const vidrio of [false, true]) {
    const T = new Tejido(), H = []; huesos.forEach(({ o, partes }, h) => { o.updateWorldMatrix(true, false); const zurdo = o.matrixWorld.determinant() < 0, d0 = T.idx.n;   // un hueso reflejado da la vuelta a sus triángulos: se le dan ya vueltos
      for (const [geo, m, en] of partes) { const mt = material(m); if (mt.opacidad < 1 !== vidrio) continue; const M = matriz(en); mt.g = grupo(mt.grupo); const i = tabla.pon(geo, M, mt), v0 = T.vertices; T.echa(geo, M, mt, i, 0); if (mt.dosCaras) T.echa(geo, M, mt, i, 0, true); for (let v = v0; v < T.vertices; v++) H.push(h); } if (zurdo) for (let i = d0; i < T.idx.n; i += 3) { const t = T.idx.a[i]; T.idx.a[i] = T.idx.a[i + 1]; T.idx.a[i + 1] = t; } }); if (!H.length) continue;
    T.cierra(); const n = T.pos.length / 3, nor = new Int8Array(n * 4); for (let i = 0; i < n; i++) for (let e = 0; e < 3; e++) nor[i * 4 + e] = Math.round(T.nor[i * 3 + e] * 127);
    const g = new THREE.BufferGeometry(); for (const [k, a, t, x] of [['position', T.pos, 3, false], ['normal', nor, 4, true], ['aColor', T.col, 4, true], ['aMat', T.mat, 4, true], ['aPieza', T.pie, 2, false], ['aUv', T.uv, 2, true], ['aDir', new Uint16Array(H), 1, false]]) g.setAttribute(k, new THREE.BufferAttribute(a, t, x)); const { indices, tramos } = aligera(T.pos, nor, H, T.pie, T.idx); g.setIndex(new THREE.BufferAttribute(indices, 1)); g.userData.tramos = tramos; g.setDrawRange(...tramos[0]); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2); sal.push({ geometria: g, vidrio });
  } return sal;
}

// luz.js · El horno: cuánta luz le llega a cada vértice, con sombras suaves y rebotes. Sin página ni tarjeta gráfica: solo rayos por el árbol de bvh.js.
// Lo lanza horno/hornear.mjs con calma y varios hilos, y guarda el resultado en un fichero junto al sitio. Si ese fichero falta, el motor hace aquí mismo una versión rápida.
//   La cuenta: color que se ve = color de la pieza × E. Una lámpara de fuerza 1 da E = 1 a un metro, de frente.
import { Bvh } from './bvh.js';

export const LUZ_MAX = 16;
const TOPE = 4;
const TAU = Math.PI * 2, luma = (r, g, b) => r * 0.27 + g * 0.67 + b * 0.06;
/** Direcciones repartidas con orden (Hammersley): las mismas para todos los vértices, así no hay motas. */
function reparto(n, esfera = false) {
  const d = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { let b = i, r = 0, f = 0.5; while (b) { r += (b & 1) * f; b >>= 1; f /= 2; } const a = TAU * r, u = (i + 0.5) / n, z = esfera ? 1 - 2 * u : Math.sqrt(1 - u), s = Math.sqrt(Math.max(0, 1 - z * z)); d[i * 3] = Math.cos(a) * s; d[i * 3 + 1] = Math.sin(a) * s; d[i * 3 + 2] = z; }
  return d;
}

/** Lo que necesita el horno de una obra cerrada. Todo son listas de números: viaja entero a otro hilo. */
export function preparar(obra, { zonas = [] } = {}) {
  const T = obra.tejido, nT = T.idx.length / 3, alb = new Float32Array(T.vertices ? T.vertices * 3 : T.pos.length), salta = new Uint8Array(nT), n = T.pos.length / 3;
  for (let i = 0; i < n; i++) for (let e = 0; e < 3; e++) { const c = T.col[i * 4 + e] / 255; alb[i * 3 + e] = c * c; }
  for (const p of obra.piezas) if (!p.sombra || p.vidrio) for (let t = p.r.i0 / 3; t < p.r.i1 / 3; t++) salta[t] = 1;
  return { pos: T.pos, nor: T.nor, alb, mat: T.mat, tras: T.tras, idx: T.idx, salta, luces: obra.luces, G: obra.grupos.length, zonas };
}

export class Horno {
  constructor(d) {
    Object.assign(this, d); const { idx, pos, salta } = d, tris = []; for (let t = 0; t < salta.length; t++) if (!salta[t]) tris.push(t);
    const tri = new Float32Array(tris.length * 9); tris.forEach((t, k) => { for (let e = 0; e < 3; e++) { const i = idx[t * 3 + e] * 3; tri[k * 9 + e * 3] = pos[i]; tri[k * 9 + e * 3 + 1] = pos[i + 1]; tri[k * 9 + e * 3 + 2] = pos[i + 2]; } });
    this.de = Uint32Array.from(tris); this.b = new Bvh(tri); this.V = pos.length / 3; this.L = [0, 0, 0]; this.soles = this.luces.filter(l => l.clase === 'sol'); this.focos = this.luces.filter(l => l.clase === 'luz'); this.amb = this.luces.filter(l => l.clase === 'ambiente');
    this._aparta();
  }
  /** Cada vértice mira desde un poco más adentro de su cara: en las esquinas, si no, estaría dentro de la pared de al lado. */
  _aparta() {
    const { V, idx, pos, nor } = this, s = this.desde = new Float32Array(V * 3), w = new Float32Array(V), lado = this.lado = new Float32Array(V).fill(1e9);
    for (let t = 0; t < idx.length; t += 3) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3; for (let e = 0; e < 3; e++) { const m = (pos[a + e] + pos[b + e] + pos[c + e]) / 3; s[a + e] += m; s[b + e] += m; s[c + e] += m; } w[a / 3]++; w[b / 3]++; w[c / 3]++; for (const [p, q] of [[a, b], [b, c], [c, a]]) { const l = Math.hypot(pos[p] - pos[q], pos[p + 1] - pos[q + 1], pos[p + 2] - pos[q + 2]); if (l < lado[p / 3]) lado[p / 3] = l; if (l < lado[q / 3]) lado[q / 3] = l; } }
    for (let i = 0; i < V; i++) { const o = i * 3, k = w[i] || 1; let x = s[o] / k - pos[o], y = s[o + 1] / k - pos[o + 1], z = s[o + 2] / k - pos[o + 2]; const hunde = x * nor[o] + y * nor[o + 1] + z * nor[o + 2]; if (hunde < 0) { x -= hunde * nor[o]; y -= hunde * nor[o + 1]; z -= hunde * nor[o + 2]; }   // en una curva hacia fuera, el centro de las caras queda por debajo de la piel
      const l = Math.hypot(x, y, z) || 1, m = Math.min(0.045, l * 0.35) / l; s[o] = pos[o] + x * m + nor[o] * 0.012; s[o + 1] = pos[o + 1] + y * m + nor[o + 1] * 0.012; s[o + 2] = pos[o + 2] + z * m + nor[o + 2] * 0.012; }
  }
  /** Luz directa en un punto con normal n: la suma en E[o…] por grupos y apunta en D de dónde viene. `tras`: cuánto deja pasar por detrás. */
  _directa(x, y, z, nx, ny, nz, tras, E, o, D, muestras) {
    const b = this.b;
    for (const l of this.focos) {
      const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz, al = l.alcance; if (d2 > al * al) continue; const d = Math.sqrt(d2) || 1e-4; let c = (dx * nx + dy * ny + dz * nz) / d, k = 1, lado = 1;
      if (c <= 0) { if (tras <= 0) continue; c = -c; k = tras; lado = -1; } else if (tras > 0) c = c * (1 - tras * 0.3) + tras * 0.3;
      if (l.cono) { const a = -(dx * l.hacia[0] + dy * l.hacia[1] + dz * l.hacia[2]) / d, t = Math.min(1, Math.max(0, (a - l.cono[0]) / (l.cono[1] - l.cono[0]))); k *= t * t * (3 - 2 * t); if (k <= 0) continue; }
      const v = 1 - (d2 / (al * al)) ** 2, r = l.radio ?? 0.1, f = l.fuerza * k * c * v * v / Math.max(d2, Math.max(r * r, 0.01)); if (f < (l.lejos ? 2e-6 : 0.0004)) continue;
      let ve = 1; if (!l.sinSombra) { ve = 0; const m = Math.min(muestras, r < 0.02 ? 1 : muestras); for (let i = 0; i < m; i++) { const q = this.bola, j = (i % (q.length / 3)) * 3, tx = dx + (m > 1 ? q[j] * r : 0), ty = dy + (m > 1 ? q[j + 1] * r : 0), tz = dz + (m > 1 ? q[j + 2] * r : 0), tl = Math.hypot(tx, ty, tz) || 1e-4, s = lado < 0 ? -0.03 : 0; if (!b.tapa(x + nx * s, y + ny * s, z + nz * s, tx / tl, ty / tl, tz / tl, tl - 0.03)) ve++; } ve /= m; }
      if (ve > 0) { const g = o + l.g * 3, w = f * ve; E[g] += l.rgb[0] * w; E[g + 1] += l.rgb[1] * w; E[g + 2] += l.rgb[2] * w; if (D) { const u = luma(l.rgb[0], l.rgb[1], l.rgb[2]) * w; if (lado < 0) { D[0] += nx * u; D[1] += ny * u; D[2] += nz * u; } else { D[0] += dx / d * u; D[1] += dy / d * u; D[2] += dz / d * u; } D[3] += u; } }
    }
    for (const l of this.soles) {
      const [dx, dy, dz] = l.dir; let c = dx * nx + dy * ny + dz * nz, k = 1, lado = 1; if (c <= 0) { if (tras <= 0) continue; c = -c; k = tras; lado = -1; }
      const m = l.grosor > 0.05 ? muestras : 1, r = Math.tan(l.grosor * Math.PI / 180); let ve = 0; for (let i = 0; i < m; i++) { const q = this.bola, j = (i % (q.length / 3)) * 3, tx = dx + q[j] * r, ty = dy + q[j + 1] * r, tz = dz + q[j + 2] * r, tl = Math.hypot(tx, ty, tz), s = lado < 0 ? -0.03 : 0; if (!b.tapa(x + nx * s, y + ny * s, z + nz * s, tx / tl, ty / tl, tz / tl, 4000)) ve++; }
      if (ve) { const g = o + l.g * 3, w = l.fuerza * k * c * ve / m; E[g] += l.rgb[0] * w; E[g + 1] += l.rgb[1] * w; E[g + 2] += l.rgb[2] * w; if (D) { const u = luma(l.rgb[0], l.rgb[1], l.rgb[2]) * w; if (lado < 0) { D[0] += nx * u; D[1] += ny * u; D[2] += nz * u; } else { D[0] += dx * u; D[1] += dy * u; D[2] += dz * u; } D[3] += u; } }
    }
  }
  /** Lo que se ve al mirar en una dirección: la pieza que haya, con su luz de la vuelta anterior, o el cielo. Suma en S (G colores). Devuelve −1 si da a un revés muy cerca. */
  _mira(x, y, z, dx, dy, dz, E, S, peso) {
    const t = this.b.rayo(x, y, z, dx, dy, dz, 4000), G = this.G;
    if (t < 0) { for (const a of this.amb) { const k = Math.min(1, Math.max(0, (dy + 0.25) / 0.85)), s = k * k * (3 - 2 * k), g = a.g * 3; for (let e = 0; e < 3; e++) S[g + e] += (a.suelo[e] + (a.cielo[e] - a.suelo[e]) * s) * a.fuerza * peso; } return t; }
    if (this.b.cara < 0) return t < 0.6 ? -2 : -3;
    const q = this.de[this.b.i] * 3, i = this.idx[q], j = this.idx[q + 1], k = this.idx[q + 2], u = this.b.u, v = this.b.v, w = 1 - u - v, A = this.alb;
    const ar = A[i * 3] * w + A[j * 3] * u + A[k * 3] * v, ag = A[i * 3 + 1] * w + A[j * 3 + 1] * u + A[k * 3 + 1] * v, ab = A[i * 3 + 2] * w + A[j * 3 + 2] * u + A[k * 3 + 2] * v, met = 1 - this.mat[i * 4 + 2] / 255 * 0.55;
    if (E) for (let g = 0; g < G; g++) {   // con tope: un foco pegado al techo no puede mandar motas por toda la sala
      const a = (i * G + g) * 3, b = (j * G + g) * 3, c = (k * G + g) * 3; let r = E[a] * w + E[b] * u + E[c] * v, gr = E[a + 1] * w + E[b + 1] * u + E[c + 1] * v, bl = E[a + 2] * w + E[b + 2] * u + E[c + 2] * v; const m = Math.max(r, gr, bl); if (m > TOPE) { const f = (TOPE + Math.log(m / TOPE)) / m; r *= f; gr *= f; bl *= f; }
      S[g * 3] += r * ar * met * peso; S[g * 3 + 1] += gr * ag * met * peso; S[g * 3 + 2] += bl * ab * met * peso;
    }
    const br = this.mat[i * 4 + 3]; if (br) { const g = (this.mat[i * 4] >> 4) * 3, f = Math.min(1.2, br / 255 * 4) * 0.6 * peso; S[g] += ar * f; S[g + 1] += ag * f; S[g + 2] += ab * f; }
    return t;
  }
  /** Primera vuelta: lo que llega derecho de las lámparas. E: V·G·3; D: V·4 (dirección sin normalizar y peso). */
  directo(a, b, E, D, muestras = 12) {
    this.bola = this.bolas?.[muestras] || ((this.bolas ||= {})[muestras] = reparto(Math.max(1, muestras), true)); const { desde, nor, tras, G } = this, d = [0, 0, 0, 0];
    for (let i = a; i < b; i++) { const o = i * 3; d[0] = d[1] = d[2] = d[3] = 0; this._directa(desde[o], desde[o + 1], desde[o + 2], nor[o], nor[o + 1], nor[o + 2], tras[i] / 255, E, i * G * 3, d, muestras); D.set(d, i * 4); }
  }
  /** Una vuelta de rebote: R = lo que llega de todas partes, mirando con la luz E de la vuelta anterior. `mal` marca los vértices que están dentro de algo. */
  rebote(a, b, E, R, DR, mal, rayos = 96) {
    const H = (this.hemis ||= {})[rayos] ||= reparto(rayos), { desde, nor, tras, G } = this, S = new Float64Array(G * 3), B = new Float64Array(G * 3), un = 1 / rayos;
    for (let i = a; i < b; i++) {
      const o = i * 3, x = desde[o], y = desde[o + 1], z = desde[o + 2], nx = nor[o], ny = nor[o + 1], nz = nor[o + 2]; S.fill(0); let dx = 0, dy = 0, dz = 0, dw = 0, dentro = 0;
      const s = nz >= 0 ? 1 : -1, p = -1 / (s + nz), q = nx * ny * p, tx = 1 + s * nx * nx * p, ty = s * q, tz = -s * nx, bx = q, by = s + ny * ny * p, bz = -ny;   // base ortonormal sin saltos
      for (let k = 0; k < rayos; k++) {
        const u = H[k * 3], v = H[k * 3 + 1], w = H[k * 3 + 2], rx = tx * u + bx * v + nx * w, ry = ty * u + by * v + ny * w, rz = tz * u + bz * v + nz * w; B.fill(0); const t = this._mira(x, y, z, rx, ry, rz, E, B, un); if (t === -2) dentro++;
        let l = 0; for (let g = 0; g < G; g++) { S[g * 3] += B[g * 3]; S[g * 3 + 1] += B[g * 3 + 1]; S[g * 3 + 2] += B[g * 3 + 2]; l += luma(B[g * 3], B[g * 3 + 1], B[g * 3 + 2]); } dx += rx * l; dy += ry * l; dz += rz * l; dw += l;
      }
      if (tras[i]) { const f = tras[i] / 255, m = Math.max(8, rayos >> 2), W = (this.hemis ||= {})[m] ||= reparto(m); for (let k = 0; k < m; k++) { const u = W[k * 3], v = W[k * 3 + 1], w = -W[k * 3 + 2]; this._mira(x - nx * 0.04, y - ny * 0.04, z - nz * 0.04, tx * u + bx * v + nx * w, ty * u + by * v + ny * w, tz * u + bz * v + nz * w, E, S, f / m); } }
      R.set(S, i * G * 3); if (DR) { DR[i * 4] = dx; DR[i * 4 + 1] = dy; DR[i * 4 + 2] = dz; DR[i * 4 + 3] = dw; } if (mal) mal[i] = dentro > rayos * 0.42 ? 1 : 0;
    }
  }
  /** Los vértices tapados toman la luz de sus vecinos sanos: si no, dejarían una mancha oscura alrededor de cada pieza que atraviesa a otra. `K` números por vértice; va borrando las marcas de `mal`. */
  sanear(E, mal, vueltas = 3, K = this.G * 3) {
    const { idx } = this; for (let r = 0; r < vueltas; r++) {
      const s = new Map(); for (let t = 0; t < idx.length; t += 3) for (let e = 0; e < 3; e++) { const i = idx[t + e]; if (!mal[i]) continue; for (let f = 1; f < 3; f++) { const j = idx[t + (e + f) % 3]; if (mal[j]) continue; let a = s.get(i); if (!a) s.set(i, a = new Float64Array(K + 1)); for (let k = 0; k < K; k++) a[k] += E[j * K + k]; a[K]++; } }
      if (!s.size) break; for (const [i, a] of s) { for (let k = 0; k < K; k++) E[i * K + k] = a[k] / a[K]; mal[i] = 0; }
    }
  }
  /** Los vecinos de cada vértice, sin repetir: para suavizar. Los que están en el mismo sitio con la misma normal (dos piezas que siguen una a otra) también cuentan. */
  vecinos() {
    if (this._ve) return this._ve; const { V, idx, pos, nor } = this, n = new Uint32Array(V + 1), igual = new Map(), rep = new Uint32Array(V);
    for (let i = 0; i < V; i++) { const o = i * 3, k = `${Math.round(pos[o] * 200)},${Math.round(pos[o + 1] * 200)},${Math.round(pos[o + 2] * 200)},${Math.round(nor[o] * 4)},${Math.round(nor[o + 1] * 4)},${Math.round(nor[o + 2] * 4)}`; const r = igual.get(k); if (r === undefined) { igual.set(k, i); rep[i] = i; } else rep[i] = r; }
    for (let t = 0; t < idx.length; t += 3) for (let e = 0; e < 3; e++) { n[rep[idx[t + e]] + 1] += 2; } for (let i = 0; i < V; i++) n[i + 1] += n[i]; const l = new Uint32Array(n[V]), k = n.slice(0, V);
    for (let t = 0; t < idx.length; t += 3) for (let e = 0; e < 3; e++) { const a = rep[idx[t + e]]; l[k[a]++] = rep[idx[t + (e + 1) % 3]]; l[k[a]++] = rep[idx[t + (e + 2) % 3]]; } return this._ve = { n, l, rep };
  }
  /** Alisa la luz que rebota: cada vértice se acerca a la media de los suyos. `C` números por vértice. */
  suaviza(E, C, vueltas = 1, fuerza = 0.6, mal = null) {
    const { V } = this, { n, l, rep } = this.vecinos(), A = new Float32Array(E.length); for (let r = 0; r < vueltas; r++) {
      for (let i = 0; i < V; i++) { if (rep[i] !== i) continue; const a = n[i], b = n[i + 1], q = i * C; let m = 0; for (let k = 0; k < C; k++) A[q + k] = 0; for (let j = a; j < b; j++) { const o = l[j]; if (mal?.[o]) continue; m++; for (let k = 0; k < C; k++) A[q + k] += E[o * C + k]; } for (let k = 0; k < C; k++) A[q + k] = m ? E[q + k] + (A[q + k] / m - E[q + k]) * fuerza : E[q + k]; }
      for (let i = 0; i < V; i++) { const o = rep[i] * C, q = i * C; for (let k = 0; k < C; k++) E[q + k] = A[o + k]; }
    }
  }
  /** Las sondas de luz: puntos con lo que llega por cada uno de sus seis lados, para alumbrar lo que se mueve. Cada zona lleva su rejilla: apretada en los interiores, suelta al aire libre. */
  rejillas(zonas, tope = 4000) {
    const dentro = zonas.filter(z => !z.exterior).length; let desde = 0; return zonas.map(z => {
      const [A, B] = z.caja, l = [0, 1, 2].map(e => B[e] - A[e]), vol = Math.max(0.5, l[0] * l[1] * l[2]), p = z.exterior ? Math.max(1.4, Math.cbrt(vol / (tope * 0.75))) : Math.max(0.75, Math.cbrt(vol / Math.min(420, tope / Math.max(1, dentro)))), n = l.map(x => Math.max(2, Math.ceil(x / p) + 1)), r = { min: [...A], paso: l.map((x, e) => x / (n[e] - 1)), n, desde }; desde += n[0] * n[1] * n[2]; return r;
    });
  }
  sondas(rejas, a, b, E, P, mala, rayos = 96) {
    const Q = (this.esferas ||= {})[rayos] ||= reparto(rayos, true), { G } = this, S = new Float64Array(G * 3), un = 1 / rayos, C = G * 3 * 6, ej = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]; this.bola ||= reparto(8, true);
    for (let i = a; i < b; i++) {
      let r = rejas[0]; for (const q of rejas) if (q.desde <= i) r = q; const [nx, ny] = r.n, j = i - r.desde, x = r.min[0] + (j % nx) * r.paso[0], y = r.min[1] + (Math.floor(j / nx) % ny) * r.paso[1], z = r.min[2] + Math.floor(j / nx / ny) * r.paso[2]; let dentro = 0; const o = i * C; P.fill(0, o, o + C);
      for (let k = 0; k < rayos; k++) { const rx = Q[k * 3], ry = Q[k * 3 + 1], rz = Q[k * 3 + 2]; S.fill(0); const t = this._mira(x, y, z, rx, ry, rz, E, S, un); if (t <= -2) dentro++; for (let e = 0; e < 6; e++) { const c = (ej[e][0] * rx + ej[e][1] * ry + ej[e][2] * rz) * 4; if (c > 0) for (let g = 0; g < G * 3; g++) P[o + e * G * 3 + g] += S[g] * c; } }
      if (dentro > rayos * 0.3) { mala[i] = 1; continue; } mala[i] = 0;
      for (let e = 0; e < 6; e++) this._directa(x, y, z, ...ej[e], 0, P, o + e * G * 3, null, 4);
    }
  }
}

/** De luz a bytes: tres colores y un multiplicador, y la dirección de la que llega casi toda. */
// Los colores van de cinco en cinco y la dirección de ocho en ocho: no se nota, y el fichero comprimido pesa casi un tercio menos.
const de5 = v => Math.min(255, Math.round(v / 5) * 5), de8 = v => Math.max(-127, Math.min(127, Math.round(v / 8) * 8));
export function aBytes(E, n) {
  const s = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const r = E[i * 3], g = E[i * 3 + 1], b = E[i * 3 + 2], m = Math.min(LUZ_MAX, Math.max(r, g, b, 1e-6)), a = Math.min(255, Math.max(1, Math.ceil(Math.sqrt(m / LUZ_MAX) * 255))), k = 255 / ((a / 255) ** 2 * LUZ_MAX); s[i * 4] = de5(r * k); s[i * 4 + 1] = de5(g * k); s[i * 4 + 2] = de5(b * k); s[i * 4 + 3] = a; } return s;
}
export function dirABytes(D, n) { const s = new Int8Array(n * 4); for (let i = 0; i < n; i++) { const x = D[i * 4], y = D[i * 4 + 1], z = D[i * 4 + 2], w = D[i * 4 + 3], l = Math.hypot(x, y, z); if (l > 1e-7) { s[i * 4] = de8(x / l * 127); s[i * 4 + 1] = de8(y / l * 127); s[i * 4 + 2] = de8(z / l * 127); s[i * 4 + 3] = de8(Math.min(1, l / (w || 1)) * 127); } } return s; }

export const cuantas = rejas => rejas.reduce((a, r) => a + r.n[0] * r.n[1] * r.n[2], 0);
/** Junta lo horneado. `E` total por vértice y grupo, `D` direcciones, `P` sondas. */
export function empaquetar({ E, D, V, G, P, rejas, mala, huella }) {
  const grupos = []; for (let g = 0; g < G; g++) { const e = new Float32Array(V * 3); for (let i = 0; i < V; i++) { e[i * 3] = E[(i * G + g) * 3]; e[i * 3 + 1] = E[(i * G + g) * 3 + 1]; e[i * 3 + 2] = E[(i * G + g) * 3 + 2]; } grupos.push(aBytes(e, V)); }
  let sondas = null; if (P) { const n = P.length / 3; sondas = aBytes(P, n); for (let i = 0; i < mala.length; i++) if (mala[i]) sondas.fill(0, i * G * 6 * 4, (i + 1) * G * 6 * 4); } return ordena({ huella, V, G, grupos, dir: dirABytes(D, V), rejas, sondas });
}

/** Deja las rejillas de la más pequeña a la más grande: al leer manda la primera que contenga el punto. */
const ordena = l => { l.busca = (l.rejas || []).map(r => ({ ...r, vol: [0, 1, 2].reduce((v, e) => v * Math.max(0.01, r.paso[e] * (r.n[e] - 1)), 1) })).sort((a, b) => a.vol - b.vol); return l; };

/** Versión rápida, en la propia página y a trozos: vale para trabajar en un sitio, no para enseñarlo. */
export async function hornearRapido(d, { respiro, progreso = () => {}, rayos = 14, zonas } = {}) {
  const h = new Horno(d), { V, G } = h, E = new Float32Array(V * G * 3), D = new Float32Array(V * 4), R = new Float32Array(V * G * 3), DR = new Float32Array(V * 4), mal = new Uint8Array(V), paso = 400;
  for (let i = 0; i < V; i += paso) { h.directo(i, Math.min(V, i + paso), E, D, 1); await respiro?.(); progreso(i / V * 0.3); }
  for (let i = 0; i < V; i += paso) { h.rebote(i, Math.min(V, i + paso), E, R, DR, mal, rayos); await respiro?.(); progreso(0.3 + i / V * 0.5); }
  h.sanear(R, Uint8Array.from(mal), 2); h.suaviza(R, G * 3, 5, 0.75); h.suaviza(DR, 4, 5, 0.75); await respiro?.();
  for (let i = 0; i < E.length; i++) E[i] += R[i] * 1.35; for (let i = 0; i < D.length; i++) D[i] += DR[i]; h.sanear(D, Uint8Array.from(mal), 3, 4); h.sanear(E, mal);
  let P = null, rejas = null, mala = null; if (zonas?.length) { rejas = h.rejillas(zonas, 700); const n = cuantas(rejas); P = new Float32Array(n * G * 18); mala = new Uint8Array(n); for (let i = 0; i < n; i += 20) { h.sondas(rejas, i, Math.min(n, i + 20), E, P, mala, 24); await respiro?.(); progreso(0.8 + i / n * 0.2); } }
  return empaquetar({ E, D, V, G, P, rejas, mala, huella: null });
}

// ——— el fichero ———
const aB64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
const deB64 = t => { const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; };
const por = async (u, F) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new F('deflate-raw'))).arrayBuffer());
/** Cada byte se guarda por separado y como diferencia con el anterior: así ocupa menos de la mitad. */
const separa = (u, k) => { const n = u.length / k, s = new Uint8Array(u.length); for (let c = 0; c < k; c++) { let a = 0; for (let i = 0; i < n; i++) { const b = u[i * k + c]; s[c * n + i] = b - a; a = b; } } return s; };
const junta = (s, k) => { const n = s.length / k, u = new Uint8Array(s.length); for (let c = 0; c < k; c++) { let a = 0; for (let i = 0; i < n; i++) { a = (a + s[c * n + i]) & 255; u[i * k + c] = a; } } return u; };
export async function aTexto(l) {
  const partes = [...l.grupos, new Uint8Array(l.dir.buffer, l.dir.byteOffset, l.dir.length), ...(l.sondas ? [l.sondas] : [])].map(u => separa(u, 4)), n = partes.reduce((a, p) => a + p.length, 0), todo = new Uint8Array(n); let o = 0; for (const p of partes) { todo.set(p, o); o += p.length; }
  return JSON.stringify({ huella: l.huella, V: l.V, G: l.G, rejas: l.rejas, datos: aB64(await por(todo, CompressionStream)) });
}
export async function deTexto(j) {
  const t = await por(deB64(j.datos), DecompressionStream), n = j.V * 4, grupos = []; let o = 0; for (let g = 0; g < j.G; g++, o += n) grupos.push(junta(t.subarray(o, o + n), 4)); const d = junta(t.subarray(o, o + n), 4); o += n;
  const rejas = j.rejas || (j.rej ? [{ ...j.rej, desde: 0 }] : null); return ordena({ huella: j.huella, V: j.V, G: j.G, grupos, dir: new Int8Array(d.buffer), rejas, sondas: rejas ? junta(t.subarray(o), 4) : null });
}

/** Lee la luz de un punto de la rejilla para algo que se mueve. `grupos`: cuánto está encendido cada uno. Escribe seis colores en `amb` y la dirección en `dir`. */
export function leerSondas(l, x, y, z, grupos, amb, dir) {
  if (!l.sondas) return false; const B = l.busca; let q = null;
  for (const r of B) if (x >= r.min[0] - 0.05 && y >= r.min[1] - 0.05 && z >= r.min[2] - 0.05 && x <= r.min[0] + r.paso[0] * (r.n[0] - 1) + 0.05 && y <= r.min[1] + r.paso[1] * (r.n[1] - 1) + 0.05 && z <= r.min[2] + r.paso[2] * (r.n[2] - 1) + 0.05) { q = r; if (deRejilla(l, r, x, y, z, grupos, amb, dir)) return true; }
  return B.length ? deRejilla(l, q && q !== B[B.length - 1] ? B[B.length - 1] : q || B[B.length - 1], x, y, z, grupos, amb, dir) : false;
}
function deRejilla({ sondas, G }, rej, x, y, z, grupos, amb, dir) {
  const [nx, ny, nz] = rej.n, fx = Math.min(nx - 1.001, Math.max(0, (x - rej.min[0]) / (rej.paso[0] || 1))), fy = Math.min(ny - 1.001, Math.max(0, (y - rej.min[1]) / (rej.paso[1] || 1))), fz = Math.min(nz - 1.001, Math.max(0, (z - rej.min[2]) / (rej.paso[2] || 1)));
  const ix = fx | 0, iy = fy | 0, iz = fz | 0, tx = fx - ix, ty = fy - iy, tz = fz - iz, K = G * 6 * 4; let tot = 0; for (let e = 0; e < 6; e++) amb[e].set(0, 0, 0);
  for (let c = 0; c < 8; c++) {
    const cx = c & 1, cy = c >> 1 & 1, cz = c >> 2, i = rej.desde + (ix + cx) + ((iy + cy) + (iz + cz) * ny) * nx, o = i * K; if (sondas[o + 3] === 0) continue; const w = (cx ? tx : 1 - tx) * (cy ? ty : 1 - ty) * (cz ? tz : 1 - tz) + 1e-4; tot += w;
    for (let e = 0; e < 6; e++) for (let g = 0; g < G; g++) { const k = grupos[g] * w; if (k <= 0) continue; const q = o + (e * G + g) * 4, a = sondas[q + 3] / 255, m = a * a * LUZ_MAX / 255 * k; amb[e].x += sondas[q] * m; amb[e].y += sondas[q + 1] * m; amb[e].z += sondas[q + 2] * m; }
  }
  if (tot <= 0) return false; for (let e = 0; e < 6; e++) amb[e].multiplyScalar(1 / tot);
  if (dir) { const L = amb.map(a => luma(a.x, a.y, a.z)), dx = L[0] - L[1], dy = L[2] - L[3], dz = L[4] - L[5], m = Math.hypot(dx, dy, dz) || 1, s = L.reduce((a, b) => a + b, 0) || 1; dir.set(dx / m, dy / m, dz / m, Math.min(1, m / s * 1.6)); } return true;
}

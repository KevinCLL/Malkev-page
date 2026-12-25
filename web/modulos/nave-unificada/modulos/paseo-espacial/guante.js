//# allFunctionsCalledOnLoad
// guante.js · Guantes del traje: la mano se describe como un campo de distancias (palma, nudillos, dedos con fuelles,
// pulgar y puño) y se malla una sola vez con «surface nets». Así los dedos nacen de la palma, los pliegues tienen su
// sombra y no parecen tubos sueltos.
//   guante(pose, lado, { celda }) → { p, n, s, c, d, i }   (mismos atributos que Taller de casco.js; ver Taller.suma)
//   *tallarGuante(pose, celda)     el mismo trabajo por partes: al acabar, guante() lo encuentra hecho
// Ejes de la mano: el asidero pasa por el origen a lo largo de X, el dorso mira a +Z y la muñeca queda en +Y (y ≈ 0,13).
// El pulgar de la mano derecha apunta a +X y el de la izquierda a −X.
import { MAT } from './casco.js';

const GRADO = Math.PI / 180;
const une = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const lim = (v, a, b) => (v < a ? a : v > b ? b : v);
const paso = (a, b, x) => { const t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// Posturas: ángulos acumulados de las tres falanges (0 = recta hacia −Y; crece al cerrarse hacia −Z) y recorrido del pulgar
const POSES = {
  puno: { dedos: [[2, 62, 124], [0, 63, 123], [0, 64, 122], [4, 68, 122]], pulgar: [[0.026, 0.070, 0.004], [0.053, 0.042, -0.013], [0.047, 0.006, -0.036], [0.017, -0.010, -0.044]] },
  suelta: { dedos: [[4, 26, 44], [9, 36, 58], [13, 42, 66], [18, 47, 72]], pulgar: [[0.026, 0.070, 0.004], [0.054, 0.040, -0.012], [0.057, 0.006, -0.029], [0.046, -0.020, -0.041]] },
};
const LARGOS = [[0.041, 0.034, 0.031], [0.043, 0.037, 0.034], [0.042, 0.036, 0.033], [0.036, 0.030, 0.028]];

function esqueleto(pose) {
  const P = POSES[pose] || POSES.puno, seg = [];   // cada falange: ax ay az bx by bz ra rb dedo falange  fy fz (hacia fuera)
  for (let k = 0; k < 4; k++) {
    let x = 0.0375 - k * 0.025, y = 0.024 - (k === 3 ? 0.006 : k === 0 ? 0.001 : 0), z = 0.026;   // índice junto al pulgar
    const abre = pose === 'suelta' ? (1.5 - k) * 0.055 : (1.5 - k) * 0.012;
    for (let j = 0; j < 3; j++) {
      const a = P.dedos[k][j] * GRADO, l = LARGOS[k][j], nx = x + abre * l, ny = y - Math.cos(a) * l, nz = z - Math.sin(a) * l, r0 = [0.0126, 0.0118, 0.0110][j] * (k === 3 ? 0.92 : 1), r1 = [0.0118, 0.0110, 0.0100][j] * (k === 3 ? 0.92 : 1);
      seg.push([x, y, z, nx, ny, nz, r0, r1, k, j, -Math.sin(a), Math.cos(a)]); x = nx; y = ny; z = nz;
    }
  }
  const T = P.pulgar, R = [0.0195, 0.0158, 0.0136, 0.0118];
  for (let j = 0; j < 3; j++) { const a = T[j], b = T[j + 1], l = Math.hypot(b[1] - a[1], b[2] - a[2]) || 1; seg.push([...a, ...b, R[j], R[j + 1], 4, j, (b[2] - a[2]) / l, -(b[1] - a[1]) / l]); }
  return seg;
}

function crearCampo(seg) {
  // cada dedo (y el pulgar) dentro de una esfera: si queda lejos no se miran sus tres falanges
  const D = new Float64Array(5), dedos = [0, 1, 2, 3, 4].map(k => {
    const S = seg.filter(s => s[8] === k).map(s => { const dx = s[3] - s[0], dy = s[4] - s[1], dz = s[5] - s[2], L2 = dx * dx + dy * dy + dz * dz; return { x: s[0], y: s[1], z: s[2], dx, dy, dz, iL2: 1 / L2, L: Math.sqrt(L2), r0: s[6], dr: s[7] - s[6], j: s[9], fy: s[10], fz: s[11] }; });
    const P = S.flatMap(q => [[q.x, q.y, q.z, q.r0], [q.x + q.dx, q.y + q.dy, q.z + q.dz, q.r0 + q.dr]]), m = i => { const v = P.map(p => p[i]); return (Math.min(...v) + Math.max(...v)) / 2; }, cx = m(0), cy = m(1), cz = m(2);
    return { k, S, cx, cy, cz, r: Math.max(...P.map(p => Math.hypot(p[0] - cx, p[1] - cy, p[2] - cz) + p[3])) + 0.003 };
  });
  const info = { dedo: -1, falange: 0, t: 0, fuera: 0, d: 1 };
  function caja(x, y, z, hx, hy, hz, r) { const a = Math.abs(x) - hx + r, b = Math.abs(y) - hy + r, c = Math.abs(z) - hz + r, A = Math.max(a, 0), B = Math.max(b, 0), C = Math.max(c, 0); return Math.sqrt(A * A + B * B + C * C) + Math.min(Math.max(a, b, c), 0) - r; }
  function campo(x, y, z, quiere = false) {
    // palma: se estrecha hacia la muñeca y se ahueca por dentro
    const ky = lim((y - 0.02) / 0.08, 0, 1), hx = 0.0485 - 0.0085 * ky;
    let d = caja(x, y - 0.054, z - 0.012 + 0.9 * x * x, hx, 0.038, 0.0185, 0.0165);
    // rollo de los nudillos y almohadilla del dorso
    { const t = lim(x, -0.036, 0.036), a = x - t, b = y - 0.027, c = z - 0.0305; d = une(d, Math.sqrt(a * a + b * b + c * c) - 0.0118, 0.010); }
    d = une(d, caja(x, y - 0.062, z - 0.0305 + 0.8 * x * x, 0.033, 0.0235, 0.0065, 0.006), 0.0028);
    // puño con fuelles
    const b0 = Math.abs(y - 0.105) - 0.036;
    if (b0 < d + 0.016) {
      const t = lim((y - 0.092) / 0.046, 0, 1), r = 0.022 + 0.0155 * paso(0.070, 0.095, y) + 0.0105 * t, a = Math.sqrt(x * x + (z - 0.0125) * (z - 0.0125)) - r;
      if (a < d + 0.018) { const f = y > 0.090 && y < 0.133 ? -0.0020 * Math.cos((y - 0.0975) * 6.2832 / 0.0115) * paso(0.090, 0.097, y) * paso(0.133, 0.127, y) : 0; d = une(d, Math.max(a + f, b0), 0.016); }
    }
    // dedos
    D.fill(1); if (quiere) { info.d = 1; info.dedo = -1; }
    for (let n = 0; n < 5; n++) {
      const K = dedos[n], ax = x - K.cx, ay = y - K.cy, az = z - K.cz, lejos = d + 0.017 + K.r; if (ax * ax + ay * ay + az * az > lejos * lejos && lejos > 0) continue;
      let m = 1;
      for (let i = 0; i < 3; i++) {
        const s = K.S[i], qx = x - s.x, qy = y - s.y, qz = z - s.z, t = lim((qx * s.dx + qy * s.dy + qz * s.dz) * s.iL2, 0, 1), rx = qx - s.dx * t, ry = qy - s.dy * t, rz = qz - s.dz * t, l = Math.sqrt(rx * rx + ry * ry + rz * rz);
        let e = l - (s.r0 + s.dr * t);
        if (e < 0.012) { // fuelles en el dorso de cada articulación y yema algo más llena por dentro
          const L = s.L, fuera = l > 1e-5 ? (ry * s.fy + rz * s.fz) / l : 0, u = t * L, v = (1 - t) * L, dorso = fuera > -0.2 ? paso(-0.2, 0.5, fuera) : 0;
          if (dorso > 0 && u < 0.0150 && (s.j > 0 || n === 4)) e -= 0.0010 * Math.cos(u * 6.2832 / 0.0084) * paso(0.0150, 0.0040, u) * dorso;
          if (s.j < 2) { if (dorso > 0 && v < 0.0150) e -= 0.0010 * Math.cos(v * 6.2832 / 0.0084) * paso(0.0150, 0.0040, v) * dorso; }
          else if (fuera < -0.2 && t > 0.35) e -= 0.0011 * paso(0.35, 0.8, t) * paso(0.2, 0.9, -fuera);
          if (quiere && e < info.d) { info.d = e; info.dedo = n; info.falange = s.j; info.t = t; info.fuera = fuera; }
        }
        m = m > 0.9 ? e : une(m, e, 0.0035);
      }
      D[n] = m;
    }
    let m = D[0]; for (let k = 1; k < 4; k++) m = une(m, D[k], 0.0022);
    d = une(d, m, 0.0085); d = une(d, D[4], 0.013);
    return d;
  }
  return { campo, info };
}

const memo = new Map(), clave = (pose, celda) => pose + celda;
/** Deja tallado el guante derecho de esa postura. Cada `next()` es un trozo de un par de milisegundos. */
export function* tallarGuante(pose = 'puno', celda = 0.0025) { const c = clave(pose, celda); if (!memo.has(c)) { const G = yield* mallar(pose, celda); memo.set(c, G); } return memo.get(c); }
/** Malla del guante. pose: 'puno' | 'suelta' · lado: +1 derecha, −1 izquierda. */
export function guante(pose = 'puno', lado = 1, { celda = 0.0025 } = {}) {
  let G = memo.get(clave(pose, celda)); if (!G) { const t = tallarGuante(pose, celda); let r; do r = t.next(); while (!r.done); G = r.value; }
  if (lado > 0) return G;
  const p = G.p.slice(), n = G.n.slice(), i = G.i.slice();
  for (let k = 0; k < p.length; k += 3) { p[k] = -p[k]; n[k] = -n[k]; }
  for (let k = 0; k < i.length; k += 3) { const t = i[k + 1]; i[k + 1] = i[k + 2]; i[k + 2] = t; }
  return { ...G, p, n, i };
}

function* mallar(pose, h) {
  const { campo, info } = crearCampo(esqueleto(pose));
  const x0 = -0.074, y0 = pose === 'suelta' ? -0.092 : -0.066, z0 = -0.082, nx = Math.ceil(0.154 / h), ny = Math.ceil((0.146 - y0) / h), nz = Math.ceil(0.142 / h);
  const sx = 1, sy = nx + 1, sz = (nx + 1) * (ny + 1), F = new Float32Array(sz * (nz + 1));
  // muestreo a saltos: a una distancia d de la superficie no hay nada que mirar hasta avanzar d (se guarda ese valor, que ya lleva el signo)
  const cerca = 2.2 * h;
  for (let k = 0; k <= nz; k++) {
    for (let j = 0; j <= ny; j++) for (let i = 0, o = j * sy + k * sz; i <= nx;) {
      const d = campo(x0 + i * h, y0 + j * h, z0 + k * h), libre = Math.abs(d) - 0.004 - cerca; let n = libre > 0 ? 1 + Math.floor(libre / (h * 1.05)) : 1;
      for (; n-- && i <= nx; i++) F[o + i] = d;
    }
    if (k % 3 === 2) yield;
  }
  // surface nets, con la pendiente que da la propia rejilla en cada vértice
  const V = new Int32Array(F.length).fill(-1), P = [], G = [];
  for (let k = 0; k < nz; k++) { for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const o = i + j * sy + k * sz, a = F[o], b = F[o + 1], c0 = F[o + sy], d = F[o + sy + 1], e = F[o + sz], f = F[o + sz + 1], g = F[o + sz + sy], q = F[o + sz + sy + 1];
    if (a < 0 ? b < 0 && c0 < 0 && d < 0 && e < 0 && f < 0 && g < 0 && q < 0 : b >= 0 && c0 >= 0 && d >= 0 && e >= 0 && f >= 0 && g >= 0 && q >= 0) continue;
    let X = 0, Y = 0, Z = 0, c = 0;
    if (a < 0 !== b < 0) { X += a / (a - b); c++; } if (c0 < 0 !== d < 0) { X += c0 / (c0 - d); Y++; c++; } if (e < 0 !== f < 0) { X += e / (e - f); Z++; c++; } if (g < 0 !== q < 0) { X += g / (g - q); Y++; Z++; c++; }
    if (a < 0 !== c0 < 0) { Y += a / (a - c0); c++; } if (b < 0 !== d < 0) { Y += b / (b - d); X++; c++; } if (e < 0 !== g < 0) { Y += e / (e - g); Z++; c++; } if (f < 0 !== q < 0) { Y += f / (f - q); X++; Z++; c++; }
    if (a < 0 !== e < 0) { Z += a / (a - e); c++; } if (b < 0 !== f < 0) { Z += b / (b - f); X++; c++; } if (c0 < 0 !== g < 0) { Z += c0 / (c0 - g); Y++; c++; } if (d < 0 !== q < 0) { Z += d / (d - q); X++; Y++; c++; }
    V[o] = P.length / 3; P.push(x0 + (i + X / c) * h, y0 + (j + Y / c) * h, z0 + (k + Z / c) * h); G.push(b + d + f + q - a - c0 - e - g, c0 + d + g + q - a - b - e - f, e + f + g + q - a - b - c0 - d);
  } if (k % 8 === 7) yield; }
  const I = [], cara = (a, b, c, d, inv) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (inv) I.push(a, c, b, a, d, c); else I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 1; i < nx; i++) {
    const o = i + j * sy + k * sz, d = F[o] < 0;
    if (d !== F[o + sx] < 0) cara(V[o - sy - sz], V[o - sz], V[o], V[o - sy], !d);
    if (d !== F[o + sy] < 0) cara(V[o - sx - sz], V[o - sx], V[o], V[o - sz], !d);
    if (d !== F[o + sz] < 0) cara(V[o - sx - sy], V[o - sy], V[o], V[o - sx], !d);
  }
  yield;
  // ajuste a la superficie, normal, oclusión y acabado de cada vértice
  const nv = P.length / 3, p = new Float32Array(nv * 3), N = new Float32Array(nv * 3), S = new Float32Array(nv * 2), C = new Float32Array(nv * 4), D = new Float32Array(nv * 4), e = 0.0007;
  const tela = MAT.tela, gris = MAT.telaGris, sil = MAT.lavanda.c.map(v => v * 0.60);
  for (let v = 0; v < nv; v++) {
    let x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], gx = G[v * 3], gy = G[v * 3 + 1], gz = G[v * 3 + 2], l = Math.hypot(gx, gy, gz) || 1; const q0 = lim(campo(x, y, z, true), -h, h) * 0.9 / l;   // de paso, de qué falange es
    x -= gx * q0; y -= gy * q0; z -= gz * q0;
    gx = campo(x + e, y, z) - campo(x - e, y, z); gy = campo(x, y + e, z) - campo(x, y - e, z); gz = campo(x, y, z + e) - campo(x, y, z - e); l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
    p[v * 3] = x; p[v * 3 + 1] = y; p[v * 3 + 2] = z; N[v * 3] = gx; N[v * 3 + 1] = gy; N[v * 3 + 2] = gz;
    const oc = Math.max(0, 1 - campo(x + gx * 0.005, y + gy * 0.005, z + gz * 0.005) / 0.005) * 1.2 + Math.max(0, 1 - campo(x + gx * 0.010, y + gy * 0.010, z + gz * 0.010) / 0.010) * 1.1 + Math.max(0, 1 - campo(x + gx * 0.020, y + gy * 0.020, z + gz * 0.020) / 0.020) * 0.7;
    const ao = lim(1 - oc * 0.36, 0.16, 1);
    // tela clara; goma en las articulaciones, en las yemas y en la palma
    let g = 0, s = 0;
    if (info.dedo >= 0 && info.d < 0.003) {
      const L = info.falange, t = info.t, junta = Math.max(L > 0 || info.dedo === 4 ? paso(0.36, 0.16, t) : 0, L < 2 ? paso(0.64, 0.84, t) : 0) * paso(-0.1, 0.4, info.fuera);
      g = junta * 0.8; s = L === 2 ? Math.max(paso(0.30, 0.46, t), paso(0.0, -0.4, info.fuera)) : paso(0.0, -0.45, info.fuera);
    } else { s = paso(-0.30, -0.62, gz) * paso(0.080, 0.071, y); g = paso(0.091, 0.097, y) * paso(0.134, 0.129, y) * 0.75; }
    for (let k = 0; k < 3; k++) { let c = tela.c[k] * (1 - g) + gris.c[k] * g; c = c * (1 - s) + sil[k] * s; C[v * 4 + k] = c * (0.62 + 0.38 * ao); }
    C[v * 4 + 3] = tela.r * (1 - s) + 0.60 * s;
    S[v * 2] = x + z * 0.62; S[v * 2 + 1] = y + z * 0.41;
    D[v * 4] = ao; D[v * 4 + 1] = 6; D[v * 4 + 2] = 5; D[v * 4 + 3] = 0;
    if (v % 256 === 255) yield;
  }
  return { p, n: N, s: S, c: C, d: D, i: Uint32Array.from(I) };
}

/**
 * «Cinturón de Izaro» · recreativa de la Sala recreativa de La Malkevnia.
 *
 * Un paseo minero por el cinturón de asteroides de Izaro, el gigante anillado. La Malkevnia
 * rompe rocas con el láser (A), se protege con un escudo de plasma (B) y cosecha los cristales
 * de izarita que sueltan. Encadenarlos (menos de 2 s entre uno y otro) sube el multiplicador
 * de ×1 a ×8 y, de paso, potencia el láser.
 *
 * Cada sector acaba con una «mena madre»: una roca enorme que solo se rompe por las vetas que
 * brillan. Por el camino aparecen rocas metálicas, cometas (avisan antes de entrar) y drones
 * furtivos (casi invisibles hasta que van a disparar).
 *
 * Todo lo que se mueve se hornea una vez a resolución física: las rocas son mallas de triángulos
 * que giran en 3D, así que en cada fotograma solo hay copias de imagen sin rotar.
 */

const TAU = Math.PI * 2;
const W = 320, H = 240, HUD = 31;                 // pantalla y alto del marcador

// La Malkevnia
const VEL_NAVE = 134, R_NAVE = 4.2;
const CADENCIA = 0.15, VEL_LASER = 350;
const R_ESCUDO = 15, GASTO_ESCUDO = 27, CARGA_ESCUDO = 7, REARME = 45;
const RADIO_IMAN = 38, VENTANA = 2;               // imán y segundos que dura viva la cadena
const VIDA_EXTRA = 20000;

// Rocas: 0 chica · 1 media · 2 grande · 3 metálica
const CHICA = 0, MEDIA = 1, GRANDE = 2, METAL = 3;
const RADIO = [6.8, 12, 20.5, 11.5];
const GOLPES = [1, 2, 4, 3];
const PUNTOS = [10, 20, 50, 100];
const PTS_CRISTAL = 10, PTS_RICO = 40, PTS_COMETA = 100, PTS_DRON = 150, PTS_VETA = 200, PTS_MENA = 2000;

const DURACION = 44;                              // segundos de cinturón antes de cada mena madre
const SECTORES = [
  { nombre: 'Borde del cinturón', tinte: ['#5a3fd0', '#ff6ad5'], ev: { suelta: 3, grupo: 2, gigante: 1.2, veta: 2 } },
  { nombre: 'Filón de hierro', tinte: ['#3f63e0', '#7fd6ff'], ev: { suelta: 1.5, grupo: 2, gigante: 1.5, veta: 1.5, metal: 3, cometa: 1.4 } },
  { nombre: 'Paso de los cometas', tinte: ['#1f9aa8', '#8affc1'], ev: { suelta: 1, grupo: 2, gigante: 1.5, veta: 1.4, metal: 1.4, cometa: 3, rio: 1.6, dron: 0.8 } },
  { nombre: 'Zona de sombra', tinte: ['#7a2aa8', '#ff6ad5'], ev: { suelta: 1, grupo: 2, gigante: 1.5, veta: 1.3, metal: 1.4, cometa: 1.2, muro: 1.4, dron: 3 } },
  { nombre: 'Corazón del cinturón', tinte: ['#b0502a', '#ffc27a'], ev: { grupo: 2, gigante: 2, veta: 1.3, metal: 2, cometa: 2, rio: 1.8, muro: 1.8, dron: 2 } },
  { nombre: 'Cinturón profundo', tinte: ['#3a2fb0', '#b59bff'], ev: { grupo: 2, gigante: 2, veta: 1.2, metal: 2, cometa: 2.4, rio: 2, muro: 2, dron: 2.4 } },
];

/* ------------------------------------------------------------------ ruido y mallas */

/** Ruido determinista para el arte (no gasta el azar de la partida). */
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}
const RND = new Float32Array(4096);
for (let i = 0; i < 4096; i++) RND[i] = hash(i * 0.731 + 5.3);
const suave = t => t * t * (3 - 2 * t);
const escalon = (a, b, x) => { const t = (x - a) / (b - a); return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); };
const nudo = (i, j, k) => RND[(Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ Math.imul(k, 83492791)) & 4095];

function ruido2(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = suave(x - i), v = suave(y - j);
  const a = nudo(i, j, 7), b = nudo(i + 1, j, 7), c = nudo(i, j + 1, 7), d = nudo(i + 1, j + 1, 7);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function ruido3(x, y, z) {
  const k = Math.floor(z), w = suave(z - k), i = Math.floor(x), j = Math.floor(y), u = suave(x - i), v = suave(y - j);
  const plano = q => {
    const a = nudo(i, j, q), b = nudo(i + 1, j, q), c = nudo(i, j + 1, q), d = nudo(i + 1, j + 1, q);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  const p = plano(k);
  return p + (plano(k + 1) - p) * w;
}

/** Icosaedro subdividido `n` veces: { v: [x, y, z…], c: [a, b, c…] }. */
function icoesfera(n) {
  const f = (1 + Math.sqrt(5)) / 2, k = 1 / Math.hypot(1, f);
  const v = [-1, f, 0, 1, f, 0, -1, -f, 0, 1, -f, 0, 0, -1, f, 0, 1, f, 0, -1, -f, 0, 1, -f, f, 0, -1, f, 0, 1, -f, 0, -1, -f, 0, 1].map(x => x * k);
  let c = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  for (; n > 0; n--) {
    const medios = new Map(), c2 = [];
    const medio = (a, b) => {
      const q = a < b ? a * 4096 + b : b * 4096 + a;
      let i = medios.get(q);
      if (i === undefined) {
        const x = v[3 * a] + v[3 * b], y = v[3 * a + 1] + v[3 * b + 1], z = v[3 * a + 2] + v[3 * b + 2], l = Math.hypot(x, y, z);
        i = v.length / 3; v.push(x / l, y / l, z / l); medios.set(q, i);
      }
      return i;
    };
    for (let i = 0; i < c.length; i += 3) {
      const a = c[i], b = c[i + 1], d = c[i + 2], ab = medio(a, b), bd = medio(b, d), da = medio(d, a);
      c2.push(a, ab, da, b, bd, ab, d, da, bd, ab, bd, da);
    }
    c = c2;
  }
  return { v, c };
}

/** Roca irregular de radio máximo 1. o: { sub, rug, crateres, alarga, cristales } */
function crearRoca(semilla, o = {}) {
  const { sub = 1, rug = 0.26, crateres = 3, alarga = 0.4, cristales = 0 } = o;
  const { v, c } = icoesfera(sub);
  const h = k => hash(semilla * 13.7 + k * 3.1), s = semilla * 1.37;
  const dir = k => { const z = h(k) * 2 - 1, a = h(k + 0.5) * TAU, r = Math.sqrt(1 - z * z); return [Math.cos(a) * r, Math.sin(a) * r, z]; };
  const ex = 1 + (h(1) - 0.5) * alarga, ey = 1 + (h(2) - 0.5) * alarga, ez = 1 + (h(3) - 0.5) * alarga;
  const hoyos = [];
  for (let k = 0; k < crateres; k++) hoyos.push([...dir(10 + k), 0.68 + h(20 + k) * 0.2, 0.12 + h(30 + k) * 0.16]);
  let max = 0;
  for (let i = 0; i < v.length; i += 3) {
    const x = v[i], y = v[i + 1], z = v[i + 2];
    let r = 1 + rug * 2 * (ruido3(x * 1.4 + s, y * 1.4 + s * 1.7, z * 1.4 - s) - 0.5) + rug * (ruido3(x * 3.1 - s, y * 3.1 + s, z * 3.1 + s * 0.6) - 0.5);
    for (const q of hoyos) { const d = x * q[0] + y * q[1] + z * q[2]; if (d > q[3]) r -= q[4] * Math.min(1, (d - q[3]) / (1 - q[3]) * 2.4); }
    v[i] = x * r * ex; v[i + 1] = y * r * ey; v[i + 2] = z * r * ez;
    max = Math.max(max, Math.hypot(v[i], v[i + 1], v[i + 2]));
  }
  for (let i = 0; i < v.length; i++) v[i] /= max;
  const nc = c.length / 3, tono = new Float32Array(nc), luz = new Uint8Array(nc);
  const focos = [];
  for (let k = 0; k < cristales; k++) focos.push(dir(40 + k));
  for (let f = 0; f < nc; f++) {
    tono[f] = 0.86 + hash(semilla * 3.3 + f * 1.7) * 0.28;
    let x = 0, y = 0, z = 0;
    for (let q = 0; q < 3; q++) { const i = c[3 * f + q] * 3; x += v[i]; y += v[i + 1]; z += v[i + 2]; }
    const l = Math.hypot(x, y, z);
    for (const d of focos) if ((x * d[0] + y * d[1] + z * d[2]) / l > (sub > 1 ? 0.965 : 0.93)) luz[f] = 1;
  }
  const eje = dir(50);
  eje[2] = eje[2] * 0.6 + (eje[2] < 0 ? -0.75 : 0.75); // gira sobre todo en el plano de la pantalla
  const le = Math.hypot(...eje);
  return { v: Float32Array.from(v), c: Uint16Array.from(c), nc, tono, luz, eje: eje.map(q => q / le) };
}

/** Matriz de giro (Rodrigues) alrededor de un eje unitario. */
function giro([x, y, z], a) {
  const c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
}

/* ------------------------------------------------------------------ materiales: normal de la cara → color */

const SOL = [-0.58, -0.62, 0.528];                // de dónde viene la luz (arriba a la izquierda)
const REFLEJO = [-0.31, -0.33, 0.89];             // a medio camino entre el sol y quien mira
const color = (r, g, b) => (255 << 24 | Math.min(255, b) << 16 | Math.min(255, g) << 8 | Math.min(255, r)) >>> 0;
const difusa = (x, y, z) => Math.max(0, x * SOL[0] + y * SOL[1] + z * SOL[2]);

function matCristal(x, y, z) {
  const d = difusa(x, y, z), e = Math.pow(Math.max(0, x * REFLEJO[0] + y * REFLEJO[1] + z * REFLEJO[2]), 6);
  return color(40 + 70 * d + 130 * e, 130 + 90 * d + 60 * e, 200 + 55 * d);
}
function matPiedra(x, y, z, t, luz) {
  if (luz) return matCristal(x, y, z);
  const d = difusa(x, y, z), k = t * (0.27 + 0.86 * d), izaro = Math.max(0, y * 0.95 + z * 0.12);
  return color(196 * k + 46 * izaro + 6, 170 * k + 20 * izaro + 4, 224 * k + 44 * izaro + 16);
}
function matMetal(x, y, z, t, luz) {
  const d = difusa(x, y, z), e = Math.pow(Math.max(0, x * REFLEJO[0] + y * REFLEJO[1] + z * REFLEJO[2]), 9);
  const k = t * (0.28 + 0.66 * d), izaro = Math.max(0, y);
  if (luz) return color(214 * k + 90 * e + 20, 138 * k + 60 * e + 8, 84 * k + 40 * e + 10); // óxido
  return color(118 * k + 190 * e + 8, 146 * k + 180 * e + 10, 192 * k + 160 * e + 26 + 30 * izaro);
}
function matLejana(x, y, z, t) {
  const k = t * (0.22 + 0.7 * difusa(x, y, z));
  return color(74 * k + 12, 60 * k + 8, 116 * k + 26);
}
function matMena(x, y, z, t) {
  const d = Math.max(0, x * -0.3 + y * -0.32 + z * 0.9), k = t * (0.2 + 0.95 * d * d);
  return color(158 * k + 14, 126 * k + 9, 186 * k + 26);
}
const BORDES = {                                   // [borde iluminado, borde en sombra]
  piedra: [[236, 222, 255], [104, 82, 168]], metal: [[232, 246, 255], [70, 104, 160]],
  lejana: [[96, 80, 150], [46, 36, 82]], mena: [[214, 192, 250], [112, 84, 170]],
};

/* ------------------------------------------------------------------ rasterizador de mallas */

const VX = new Float32Array(700), VY = new Float32Array(700), VZ = new Float32Array(700);
const PROF = new Float32Array(1400), ORDEN = new Int32Array(1400), TINTE = new Uint32Array(1400);

/** Pinta la malla `m` girada por `M` en una casilla de lado `lado` (px físicos) del búfer `px`. */
function rasterizar(px, ancho, ox, oy, lado, m, R, M, mat, borde) {
  const cen = lado / 2, v = m.v, car = m.c, nv = v.length / 3;
  for (let i = 0; i < nv; i++) {
    const x = v[3 * i], y = v[3 * i + 1], z = v[3 * i + 2];
    VX[i] = M[0] * x + M[1] * y + M[2] * z; VY[i] = M[3] * x + M[4] * y + M[5] * z; VZ[i] = M[6] * x + M[7] * y + M[8] * z;
  }
  let n = 0;
  for (let f = 0; f < m.nc; f++) {
    const a = car[3 * f], b = car[3 * f + 1], c = car[3 * f + 2];
    const ux = VX[b] - VX[a], uy = VY[b] - VY[a], uz = VZ[b] - VZ[a], wx = VX[c] - VX[a], wy = VY[c] - VY[a], wz = VZ[c] - VZ[a];
    let nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const gz = VZ[a] + VZ[b] + VZ[c];
    if (nx * (VX[a] + VX[b] + VX[c]) + ny * (VY[a] + VY[b] + VY[c]) + nz * gz < 0) { nx = -nx; ny = -ny; nz = -nz; }
    if (nz <= 0) continue;
    const l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
    TINTE[f] = mat(nx * l, ny * l, nz * l, m.tono[f], m.luz[f]);
    let j = n++;
    while (j > 0 && PROF[j - 1] > gz) { PROF[j] = PROF[j - 1]; ORDEN[j] = ORDEN[j - 1]; j--; }
    PROF[j] = gz; ORDEN[j] = f;
  }
  for (let q = 0; q < n; q++) {
    const f = ORDEN[q], col = TINTE[f], a = car[3 * f], b = car[3 * f + 1], c = car[3 * f + 2];
    const x0 = cen + R * VX[a], y0 = cen + R * VY[a], x1 = cen + R * VX[b], y1 = cen + R * VY[b], x2 = cen + R * VX[c], y2 = cen + R * VY[c];
    const area = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0);
    if (Math.abs(area) < 1e-6) continue;
    const s = area > 0 ? 1 : -1;
    const ax = Math.max(0, Math.floor(Math.min(x0, x1, x2))), bx = Math.min(lado - 1, Math.ceil(Math.max(x0, x1, x2)));
    const ay = Math.max(0, Math.floor(Math.min(y0, y1, y2))), by = Math.min(lado - 1, Math.ceil(Math.max(y0, y1, y2)));
    const d0x = -(y1 - y0) * s, d1x = -(y2 - y1) * s, d2x = -(y0 - y2) * s;
    for (let y = ay; y <= by; y++) {
      const Y = y + 0.5, X = ax + 0.5;
      let e0 = ((x1 - x0) * (Y - y0) - (y1 - y0) * (X - x0)) * s;
      let e1 = ((x2 - x1) * (Y - y1) - (y2 - y1) * (X - x1)) * s;
      let e2 = ((x0 - x2) * (Y - y2) - (y0 - y2) * (X - x2)) * s;
      let i = (oy + y) * ancho + ox + ax;
      for (let x = ax; x <= bx; x++, i++) {
        if (e0 >= -0.001 && e1 >= -0.001 && e2 >= -0.001) px[i] = col;
        e0 += d0x; e1 += d1x; e2 += d2x;
      }
    }
  }
  // contorno: claro por donde da el sol, violeta por la sombra
  for (let y = 0; y < lado; y++) for (let x = 0; x < lado; x++) {
    const i = (oy + y) * ancho + ox + x, p = px[i];
    if (!p) continue;
    if (x && y && x < lado - 1 && y < lado - 1 && px[i - 1] && px[i + 1] && px[i - ancho] && px[i + ancho]) continue;
    const dx = x + 0.5 - cen, dy = y + 0.5 - cen, k = (dx * -0.68 + dy * -0.73) / (Math.hypot(dx, dy) || 1);
    const t = k > 0 ? borde[0] : borde[1], q = k > 0 ? 0.25 + 0.5 * k : 0.55;
    px[i] = color((p & 255) * (1 - q) + t[0] * q, (p >> 8 & 255) * (1 - q) + t[1] * q, (p >> 16 & 255) * (1 - q) + t[2] * q);
  }
}

/* ------------------------------------------------------------------ cielo de Izaro */

// bandas del planeta por latitud (los mismos tonos que en el mapa del universo de la nave)
const TONOS = {
  marfil: [0.92, 0.85, 0.76], verdeagua: [0.42, 0.70, 0.74], violeta: [0.34, 0.19, 0.60], crema: [0.90, 0.72, 0.54],
  rosa: [0.86, 0.42, 0.56], lila: [0.62, 0.50, 0.86], teal: [0.13, 0.44, 0.52], rosado: [0.96, 0.72, 0.76], malva: [0.60, 0.36, 0.58], polar: [0.20, 0.22, 0.42],
};
const BANDAS = [[-90, 'crema'], [-30, 'rosa'], [-17, 'lila'], [-10, 'teal'], [-6, 'marfil'], [7, 'verdeagua'], [11, 'violeta'], [22, 'crema'], [29, 'rosa'], [35, 'lila'], [41, 'teal'], [46, 'rosado'], [53, 'violeta'], [60, 'malva'], [67, 'polar']];

/** Rellena `d` (RGBA) con nebulosa, estrellas, anillos y el limbo de Izaro. w × h en px físicos. Son muchas cuentas: cede el paso en cada fila. */
function* hornearCielo(d, w, h, E) {
  // nebulosa en una malla gruesa, luego interpolada
  const P = 6, gw = Math.ceil(w / E / P) + 2, gh = Math.ceil(h / E / P) + 2;
  const nr = new Float32Array(gw * gh), ng = new Float32Array(gw * gh), nb = new Float32Array(gw * gh);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const x = i * P, y = j * P;
    const f = (s, a, b) => ruido2(x * s + a, y * s * 1.5 + b) * 0.55 + ruido2(x * s * 2.1 + b, y * s * 3.1 + a) * 0.3 + ruido2(x * s * 4.7 + a, y * s * 6.3) * 0.15;
    const v = escalon(0.42, 0.82, f(0.011, 3.1, 8.4)), r = escalon(0.5, 0.86, f(0.013, 21.7, 2.2)), c = escalon(0.55, 0.9, f(0.012, 47.3, 31.9));
    const q = j * gw + i, sub = 1 - y / 256;
    nr[q] = 9 + 6 * sub + v * 30 + r * 40 + c * 4; ng[q] = 6 + 4 * sub + v * 17 + r * 13 + c * 24; nb[q] = 19 + 14 * sub + v * 60 + r * 34 + c * 36;
  }
  yield;
  // geometría: esfera de radio R centrada bajo la pantalla, eje inclinado hacia quien mira
  const R = 256, CX = 268, CY = 452, B = 0.56, ro = -0.2;
  const A = [Math.sin(ro) * Math.cos(B), -Math.cos(ro) * Math.cos(B), Math.sin(B)];
  // las bandas usan un eje algo más tumbado que los anillos: así el polo queda tras el limbo
  const BP = -0.12, P3 = [Math.sin(ro) * Math.cos(BP), -Math.cos(ro) * Math.cos(BP), Math.sin(BP)];
  const E1 = [Math.cos(ro), Math.sin(ro), 0];
  const E2 = [P3[1] * E1[2] - P3[2] * E1[1], P3[2] * E1[0] - P3[0] * E1[2], P3[0] * E1[1] - P3[1] * E1[0]];
  const L = [-0.62, -0.7, 0.355];
  const GR = 180 / Math.PI;
  const fila = py => {
    const y = py / E, gy = y / P, j = gy | 0, v = gy - j, yy = (y - CY) / R;
    for (let px = 0; px < w; px++) {
      const x = px / E, gx = x / P, i = gx | 0, u = gx - i, q = j * gw + i, xx = (x - CX) / R;
      const a = (1 - u) * (1 - v), b = u * (1 - v), c = (1 - u) * v, e = u * v;
      let r = nr[q] * a + nr[q + 1] * b + nr[q + gw] * c + nr[q + gw + 1] * e;
      let g = ng[q] * a + ng[q + 1] * b + ng[q + gw] * c + ng[q + gw + 1] * e;
      let bl = nb[q] * a + nb[q + 1] * b + nb[q + gw] * c + nb[q + gw + 1] * e;
      const r2 = xx * xx + yy * yy;
      let zEsf = -9;
      if (r2 < 1) {
        const z = Math.sqrt(1 - r2);
        zEsf = z;
        const lat = Math.asin(Math.max(-1, Math.min(1, xx * P3[0] + yy * P3[1] + z * P3[2]))) * GR;
        const lon = Math.atan2(xx * E2[0] + yy * E2[1] + z * E2[2], xx * E1[0] + yy * E1[1]);
        const la = lat * 1.9 - 78 + (ruido2(lon * 9, lat * 0.3) - 0.5) * 6 + (ruido2(lon * 34, lat * 1.1) - 0.5) * 2.6;
        let k = BANDAS.length - 1;
        while (k > 0 && la < BANDAS[k][0]) k--;
        const t0 = TONOS[BANDAS[k][1]], t1 = TONOS[BANDAS[Math.max(0, k - 1)][1]], m = k ? escalon(-0.6, 1.6, la - BANDAS[k][0]) : 1;
        const sol = xx * L[0] + yy * L[1] + z * L[2], luz = 0.01 + 0.19 * escalon(-0.15, 0.95, sol) * (0.8 + 0.4 * ruido2(lon * 11, lat * 1.7));
        r = 255 * Math.sqrt((t1[0] + (t0[0] - t1[0]) * m) * luz); g = 255 * Math.sqrt((t1[1] + (t0[1] - t1[1]) * m) * luz * 0.86); bl = 255 * Math.sqrt((t1[2] + (t0[2] - t1[2]) * m) * luz * 1.1);
        // atmósfera: el Éter tiñe el limbo de violeta y, a ratos, de verde
        const lim = Math.pow(1 - z, 4) * escalon(-0.25, 0.75, sol), ver = escalon(0.5, 0.75, ruido2(lon * 3.2 + 4, 1.5));
        r += lim * (150 - 80 * ver); g += lim * (120 + 90 * ver); bl += lim * (235 - 50 * ver);
      } else if (r2 < 1.12) {
        const dist = Math.sqrt(r2), sol = (xx * L[0] + yy * L[1]) / dist;
        const lim = Math.exp((1 - dist) * 62) * escalon(-0.3, 0.8, sol), ver = escalon(0.5, 0.75, ruido2(Math.atan2(yy, xx) * 5 + 4, 1.5));
        r += lim * (118 - 60 * ver); g += lim * (92 + 80 * ver); bl += lim * (205 - 40 * ver);
      }
      // anillos: plano perpendicular al eje; los tapa la esfera por detrás
      const zz = -(xx * A[0] + yy * A[1]) / A[2], ra = Math.sqrt(r2 + zz * zz);
      if (ra > 1.22 && ra < 2.36 && zz > zEsf) {
        const fino = 0.72 + 0.56 * ruido2(ra * 61, 3.3), grano = 0.8 + 0.4 * ruido2(ra * 210, 9.1);
        let al = ra < 1.52 ? 0.16 * escalon(1.22, 1.5, ra) : ra < 1.95 ? 0.6 : ra < 2.03 ? 0.05 : ra < 2.275 ? 0.42 : 0.32 * Math.exp(-Math.pow((ra - 2.335) / 0.006, 2));
        al *= fino * grano;
        const s = xx * L[0] + yy * L[1] + zz * L[2], o2 = ra * ra - s * s;
        const sombra = s < 0 && o2 < 1.06 ? 0.12 + 0.88 * escalon(0.9, 1.06, o2) : 1;
        al *= 0.36 * sombra;
        r += (206 - r) * al; g += (178 - g) * al; bl += (206 - bl) * al;
      }
      const o = (py * w + px) * 4;
      d[o] = r; d[o + 1] = g; d[o + 2] = bl; d[o + 3] = 255;
    }
  };
  for (let py = 0; py < h; py++) { fila(py); yield; }
  // estrellas fijas
  const tint = [[255, 255, 255], [220, 208, 255], [181, 155, 255], [127, 214, 255], [255, 194, 122]];
  for (let k = 0; k < 330; k++) {
    const x = Math.floor(hash(k * 3.17) * w), y = Math.floor(hash(k * 5.71 + 2) * h), xx = (x / E - CX) / R, yy = (y / E - CY) / R;
    if (xx * xx + yy * yy < 1.015) continue;
    const t = tint[Math.floor(hash(k * 7.3 + 1) * 5)], a = 0.18 + Math.pow(hash(k * 2.9 + 4), 3) * 0.82, n = a > 0.62 ? E : Math.max(1, E >> 1);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      if (x + i >= w || y + j >= h) continue;
      const o = ((y + j) * w + x + i) * 4;
      d[o] += (t[0] - d[o]) * a; d[o + 1] += (t[1] - d[o + 1]) * a; d[o + 2] += (t[2] - d[o + 2]) * a;
    }
  }
}

/* ------------------------------------------------------------------ varios */

/** Reserva fija de objetos: los vivos son a[0 … n-1]. Sin basura por fotograma. */
function reserva(max, crea) {
  const a = [];
  for (let i = 0; i < max; i++) a.push(crea());
  return {
    a, n: 0, max,
    nuevo() { return this.n < max ? a[this.n++] : null; },
    quita(i) { const x = a[i]; a[i] = a[--this.n]; a[this.n] = x; },
    vaciar() { this.n = 0; },
  };
}
const modulo = (a, n) => { const r = a % n; return r < 0 ? r + n : r; };

export default {
  id: 'cinturon',
  titulo: 'Cinturón de Izaro',
  subtitulo: 'Cosecha de cristales entre asteroides',
  descripcion: 'Pilota La Malkevnia por el cinturón de asteroides de Izaro: rompe rocas con el láser, encadena cristales de izarita y guarda el escudo de plasma para los apuros.',
  color: '#7fd6ff',
  colores: ['#7fd6ff', '#b59bff'],
  ancho: W,
  alto: H,
  mando: { direcciones: 'cuatro', botones: { a: 'Láser', b: 'Escudo' } },
  instrucciones: [
    '◀ ▶ ▲ ▼ pilota La Malkevnia',
    'A láser minero · B escudo de plasma',
    'Encadena cristales: más puntos y más láser',
  ],
  records: [60000, 40000, 25000, 14000, 6000],

  // Las rocas, la mena y el cielo se calculan píxel a píxel (unas décimas de segundo): cada `yield` es un sitio donde se puede parar
  *crear(api) {
    const C = api.PALETA, az = api.azar, rgba = api.rgba, limitar = api.limitar, son = api.sonido;
    const E = Math.max(1, Math.round((api.pantalla && api.pantalla.escala) || 2));
    const snap = v => Math.round(v * E) / E;

    /* ================================================================ lienzos precalculados */

    /** Lienzo de w × h px lógicos, ya escalado a resolución física. */
    function lienzo(w, h, opciones) {
      const c = document.createElement('canvas');
      c.width = Math.ceil(w * E); c.height = Math.ceil(h * E);
      const g = c.getContext('2d', { willReadFrequently: true, ...opciones });   // se pinta una vez: con el procesador, Chrome no prepara programas para ello
      g.setTransform(E, 0, 0, E, 0, 0);
      return { c, g, w, h };
    }
    /** Sprite suelto con el origen en el centro. */
    function sprite(w, h, pinta) {
      const s = lienzo(w, h);
      s.g.translate(w / 2, h / 2);
      pinta(s.g);
      return s;
    }
    const poner = (g, s, x, y) => g.drawImage(s.c, snap(x - s.w / 2), snap(y - s.h / 2), s.w, s.h);

    /* ---------- rocas: formas × fotogramas de giro */
    function* hornear(formas, radios, n, mat, borde) {
      let R = 0;
      for (const r of radios) R = Math.max(R, r);
      const lado = Math.ceil(R + 1) * 2, p = lado * E, cols = Math.min(n, Math.floor(2048 / p)), filas = Math.ceil(n / cols);
      const c = document.createElement('canvas');
      c.width = cols * p; c.height = filas * formas.length * p;
      const g = c.getContext('2d', { willReadFrequently: true }), img = g.createImageData(c.width, c.height), px = new Uint32Array(img.data.buffer);
      for (const [k, f] of formas.entries()) for (let i = 0; i < n; i++) {
        rasterizar(px, c.width, (i % cols) * p, (k * filas + Math.floor(i / cols)) * p, p, f, radios[k % radios.length] * E, giro(f.eje, TAU * i / n), mat, borde);
        yield;
      }
      g.putImageData(img, 0, 0);
      yield;
      return { c, lado, p, n, cols, filas, formas: formas.length };
    }
    function roca(g, A, forma, ang, x, y) {
      const i = modulo(Math.round(ang / TAU * A.n), A.n), p = A.p, l = A.lado;
      g.drawImage(A.c, (i % A.cols) * p, (forma * A.filas + ((i / A.cols) | 0)) * p, p, p, snap(x - l / 2), snap(y - l / 2), l, l);
    }
    const formas = (n, s, o) => Array.from({ length: n }, (_, i) => crearRoca(s + i * 7, o));
    const ATLAS = [
      yield* hornear(formas(4, 101, { sub: 1, rug: 0.3, crateres: 2, cristales: 2 }), [RADIO[CHICA]], 32, matPiedra, BORDES.piedra),
      yield* hornear(formas(4, 202, { sub: 1, rug: 0.3, crateres: 3, cristales: 2 }), [RADIO[MEDIA]], 48, matPiedra, BORDES.piedra),
      yield* hornear(formas(3, 303, { sub: 2, rug: 0.3, crateres: 5, cristales: 3 }), [RADIO[GRANDE]], 72, matPiedra, BORDES.piedra),
      yield* hornear(formas(2, 404, { sub: 1, rug: 0.16, crateres: 1, alarga: 0.3, cristales: 2 }), [RADIO[METAL]], 48, matMetal, BORDES.metal),
    ];
    const LEJANAS = yield* hornear(formas(4, 505, { sub: 1, rug: 0.3, crateres: 2 }), [2.6, 3.6, 4.6, 6], 24, matLejana, BORDES.lejana);
    const LASCAS = [
      yield* hornear(formas(3, 606, { sub: 0, rug: 0.4, crateres: 0 }), [2.4, 1.9, 1.5], 12, matPiedra, BORDES.piedra),
      yield* hornear(formas(3, 707, { sub: 0, rug: 0.3, crateres: 0 }), [2.3, 1.8, 1.4], 12, matMetal, BORDES.metal),
    ];

    /* ---------- mena madre: una textura por variante, que luego gira */
    const LADO_MENA = 104, R_MENA = 49, NPERFIL = 96;
    const perfilMena = [];                         // silueta de cada variante: radio por ángulo
    const texMena = [];
    for (let k = 0; k < 3; k++) {
      const c = document.createElement('canvas'), p = LADO_MENA * E;
      c.width = c.height = p;
      const g = c.getContext('2d', { willReadFrequently: true }), img = g.createImageData(p, p);
      const m = crearRoca([823, 836, 862][k], { sub: 2, rug: 0.13, crateres: 7, alarga: 0.1 }), px = new Uint32Array(img.data.buffer);
      rasterizar(px, p, 0, 0, p, m, R_MENA * E, giro([0, 0, 1], 0), matMena, BORDES.mena);
      g.putImageData(img, 0, 0);
      const perfil = new Float32Array(NPERFIL);
      for (let i = 0; i < NPERFIL; i++) {
        const a = i / NPERFIL * TAU, cx = Math.cos(a), cy = Math.sin(a);
        let r = R_MENA * E;
        while (r > 0 && !px[Math.floor(p / 2 + cy * r) * p + Math.floor(p / 2 + cx * r)]) r--;
        perfil[i] = r / E;
      }
      perfilMena.push(perfil); texMena.push(c);
      yield;
    }
    /** Radio de la mena madre en la dirección `a` (ángulo de la pantalla). */
    const radioMena = a => perfilMena[mena.tex][modulo(Math.round((a - mena.ang) / TAU * NPERFIL), NPERFIL)];
    const giradaMena = lienzo(LADO_MENA, LADO_MENA, { willReadFrequently: false });   // la textura ya girada (solo se rehace si cambia el ángulo)
    const sombraMena = sprite(LADO_MENA, LADO_MENA, g => {
      const gr = g.createRadialGradient(-20, -22, 8, -8, -9, 62);
      gr.addColorStop(0, 'rgba(8,4,20,0)'); gr.addColorStop(0.5, 'rgba(8,4,20,0.22)'); gr.addColorStop(1, 'rgba(8,4,20,0.82)');
      g.fillStyle = gr; g.fillRect(-LADO_MENA / 2, -LADO_MENA / 2, LADO_MENA, LADO_MENA);
    });

    /* ---------- cielo */
    const CW = 408, CH = 256;
    const cielo = lienzo(CW, CH, { alpha: false, willReadFrequently: false });   // se vuelve a teñir en cada sector: lo lleva la tarjeta
    const cieloBase = cielo.g.createImageData(cielo.c.width, cielo.c.height);
    yield* hornearCielo(cieloBase.data, cielo.c.width, cielo.c.height, E);
    let tinteCielo = -1;
    /** Repinta el cielo con los colores de la nebulosa de ese sector. */
    function tintarCielo(k) {
      if (k === tinteCielo) return;
      tinteCielo = k;
      const g = cielo.g, [a, b] = SECTORES[k].tinte;
      g.putImageData(cieloBase, 0, 0);
      g.globalCompositeOperation = 'lighter';
      for (const [x, y, r, col, f] of [[120, 70, 170, a, 0.2], [330, 110, 150, b, 0.085], [40, 200, 120, b, 0.05]]) {
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, rgba(col, f)); gr.addColorStop(0.5, rgba(col, f * 0.42)); gr.addColorStop(1, rgba(col, 0));
        g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      g.globalCompositeOperation = 'source-over';
    }
    tintarCielo(0);
    yield;

    /* ---------- La Malkevnia: cinco posturas de ladeo */
    const cap = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    function pintarNave(g, k) {
      g.save();
      g.rotate(k * 0.06);
      const dy = k * 0.55;
      // góndolas de los motores
      for (const y of [-4.3 - dy, 4.3 - dy]) {
        const gr = g.createLinearGradient(0, y - 1.7, 0, y + 1.7);
        gr.addColorStop(0, '#b7a2f5'); gr.addColorStop(0.5, '#7560c4'); gr.addColorStop(1, '#3d2f7c');
        g.fillStyle = gr; cap(g, -9, y - 1.6, 7.5, 3.2, 1.5); g.fill();
        g.strokeStyle = '#2a1f58'; g.lineWidth = 0.5; g.stroke();
        g.fillStyle = '#ffd9a8'; g.fillRect(-9.5, y - 0.75, 1, 1.5);
      }
      // casco
      const gr = g.createLinearGradient(0, -4.6, 0, 4.6);
      gr.addColorStop(0, '#f6f0ff'); gr.addColorStop(0.3, '#d2c2ff'); gr.addColorStop(0.62, '#9b84e6'); gr.addColorStop(1, '#4f3e97');
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(9.6, 0.7);
      g.bezierCurveTo(9.4, -1.9, 6.4, -4, 2.4, -4.2);
      g.lineTo(-3.8, -4);
      g.bezierCurveTo(-6.6, -3.9, -7.6, -2.4, -7.6, 0);
      g.bezierCurveTo(-7.6, 2.5, -6.6, 3.9, -3.8, 4.1);
      g.lineTo(3, 3.9);
      g.bezierCurveTo(7, 3.6, 9.6, 2.6, 9.6, 0.7);
      g.closePath(); g.fill();
      g.strokeStyle = '#2a1f58'; g.lineWidth = 0.6; g.stroke();
      // franja y ventanillas
      g.fillStyle = 'rgba(74,54,150,0.85)'; g.fillRect(-6.8, 1.1, 14.6, 0.9);
      g.fillStyle = '#ffc27a'; for (let i = 0; i < 4; i++) g.fillRect(-5 + i * 2, -1.1, 1, 1);
      // cabina
      const cy = -1.9 - dy * 0.5;
      const gc = g.createRadialGradient(4.2, cy - 0.8, 0.2, 4.4, cy, 3.4);
      gc.addColorStop(0, '#f2fdff'); gc.addColorStop(0.45, '#7fd6ff'); gc.addColorStop(1, '#2a6fb4');
      g.fillStyle = gc; g.beginPath(); g.ellipse(4.5, cy, 2.9, 1.75, 0.12, 0, TAU); g.fill();
      g.strokeStyle = '#2a1f58'; g.lineWidth = 0.4; g.stroke();
      // brillo del lomo
      g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = 0.5;
      g.beginPath(); g.moveTo(-5, -3.3); g.lineTo(1.6, -3.5); g.stroke();
      g.restore();
    }
    const NAVE = [-2, -1, 0, 1, 2].map(k => sprite(26, 20, g => pintarNave(g, k)));
    const iconoNave = sprite(14, 10, g => { g.scale(0.62, 0.62); pintarNave(g, 0); });
    yield;
    // trozos de la nave para cuando no hay suerte
    const TROZOS = [[-10, -7, 7, 6], [-10, 1, 7, 6], [-3, -5, 6, 11], [3, -5, 8, 11]].map(([x, y, w, h]) => {
      const cu = [];
      for (let i = 0; i < 12; i++) cu.push(sprite(16, 16, g => { g.rotate(TAU * i / 12); g.translate(-x - w / 2, -y - h / 2); g.beginPath(); g.rect(x, y, w, h); g.clip(); pintarNave(g, 0); }));
      return cu;
    });
    yield;

    // llamas de los motores (se pintan en modo 'lighter')
    const LLAMA = [0, 1, 2, 3, 4, 5].map(i => sprite(20, 8, g => {
      const l = [6, 7.5, 9, 8, 10.5, 12.5][i];
      const gr = g.createLinearGradient(9, 0, 9 - l, 0);
      gr.addColorStop(0, 'rgba(255,236,205,1)'); gr.addColorStop(0.3, 'rgba(255,180,120,0.8)'); gr.addColorStop(0.7, 'rgba(255,106,213,0.35)'); gr.addColorStop(1, 'rgba(181,155,255,0)');
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(9, -1.5); g.quadraticCurveTo(9 - l * 0.45, -2.1, 9 - l, 0); g.quadraticCurveTo(9 - l * 0.45, 2.1, 9, 1.5); g.closePath(); g.fill();
    }));

    // burbuja del escudo
    const burbuja = sprite(40, 40, g => {
      const gr = g.createRadialGradient(0, 0, 4, 0, 0, R_ESCUDO + 2.5);
      gr.addColorStop(0, 'rgba(127,214,255,0.02)'); gr.addColorStop(0.62, 'rgba(127,160,255,0.09)'); gr.addColorStop(0.84, 'rgba(127,214,255,0.36)'); gr.addColorStop(0.92, 'rgba(220,240,255,0.85)'); gr.addColorStop(1, 'rgba(127,214,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(0, 0, R_ESCUDO + 2.5, 0, TAU); g.fill();
      g.save(); g.beginPath(); g.arc(0, 0, R_ESCUDO, 0, TAU); g.clip();
      g.strokeStyle = 'rgba(160,220,255,0.2)'; g.lineWidth = 0.5;
      for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
        const x = i * 6 + (j & 1) * 3, y = j * 5.2;
        g.beginPath(); for (let q = 0; q <= 6; q++) { const a = q * TAU / 6 + TAU / 12; g.lineTo(x + Math.cos(a) * 3.4, y + Math.sin(a) * 3.4); } g.stroke();
      }
      g.restore();
      g.strokeStyle = 'rgba(255,255,255,0.8)'; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, R_ESCUDO - 2.5, 3.5, 4.5); g.stroke();
    });

    yield;
    // pulsos del láser: ×1–×3 cian, ×4–×7 lila (doble), ×8 ámbar (triple)
    const COL_LASER = [C.cian, C.violeta, C.ambar];
    const LASER = COL_LASER.map(col => sprite(18, 8, g => {
      g.save(); g.scale(1, 0.42);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 9);
      gr.addColorStop(0, rgba(col, 0.95)); gr.addColorStop(0.5, rgba(col, 0.4)); gr.addColorStop(1, rgba(col, 0));
      g.fillStyle = gr; g.fillRect(-9, -9, 18, 18); g.restore();
      g.fillStyle = '#ffffff'; cap(g, -4, -0.75, 8, 1.5, 0.7); g.fill();
    }));
    const fogonazo = sprite(16, 16, g => {
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 7);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(160,225,255,0.7)'); gr.addColorStop(1, 'rgba(127,214,255,0)');
      g.fillStyle = gr; g.fillRect(-8, -8, 16, 16);
    });
    // proyectil enemigo: siempre rosa (lo rosa quema; lo cian y lo ámbar se recoge)
    const orbe = [0, 1].map(k => sprite(16, 16, g => {
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 7.5);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.24, '#ffd9f4'); gr.addColorStop(0.36, rgba(k ? C.cian : C.rosa, 0.95)); gr.addColorStop(0.55, rgba(k ? C.cian : C.rosa, 0.35)); gr.addColorStop(1, rgba(k ? C.cian : C.rosa, 0));
      g.fillStyle = gr; g.fillRect(-8, -8, 16, 16);
    }));

    // cristales de izarita: 8 posturas × (normal, rico)
    const LC = 14;
    const cristalSpr = [0, 1].map(q => Array.from({ length: 8 }, (_, i) => sprite(LC, LC, g => {
      const k = q ? 1.3 : 1, a = i / 8 * Math.PI, w = (1.3 + 1.5 * Math.abs(Math.cos(a))) * k, m = w * Math.sin(a * 2) * 0.7, h = 4.4 * k, s = 1.6 * k;
      const [cl, cm, cs] = q ? ['#fff4da', '#ffc27a', '#b8702e'] : ['#e6f9ff', '#7fd6ff', '#3a86d8'];
      const cara = (col, ...p) => { g.fillStyle = col; g.beginPath(); g.moveTo(p[0], p[1]); for (let j = 2; j < p.length; j += 2) g.lineTo(p[j], p[j + 1]); g.closePath(); g.fill(); };
      cara(cm, 0, -h, w, -s, w, s, 0, h, -w, s, -w, -s);
      cara(cl, 0, -h, m, -s, m, s, 0, h, -w, s, -w, -s);
      cara(cs, m, -s, w, -s, w, s, 0, h, m, s);
      cara('#ffffff', 0, -h, m, -s, -w, -s);
      if (i === 2) { g.fillStyle = '#ffffff'; g.fillRect(-0.4, -h - 1.2, 0.8, 4); g.fillRect(-2, -h + 0.4, 4, 0.8); }
    })));
    const brilloCristal = [C.cian, C.ambar].map((col, q) => sprite(24, 24, g => {
      const r = q ? 12 : 10, gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
      gr.addColorStop(0, rgba(col, 0.62)); gr.addColorStop(0.4, rgba(col, 0.24)); gr.addColorStop(1, rgba(col, 0));
      g.fillStyle = gr; g.fillRect(-12, -12, 24, 24);
    }));

    yield;
    // vetas de la mena madre
    const veta = [0, 1].map(k => sprite(20, 20, g => {
      const cara = (col, ...p) => { g.fillStyle = col; g.beginPath(); g.moveTo(p[0], p[1]); for (let j = 2; j < p.length; j += 2) g.lineTo(p[j], p[j + 1]); g.closePath(); g.fill(); };
      if (k) { g.fillStyle = 'rgba(9,5,20,0.85)'; g.beginPath(); g.ellipse(0, 0, 6, 5, 0.4, 0, TAU); g.fill(); g.strokeStyle = 'rgba(150,120,210,0.5)'; g.lineWidth = 0.7; g.stroke(); return; }
      for (const [x, y, a, e] of [[-3, 1, -0.6, 0.85], [3, 1.4, 0.65, 0.8], [0, -0.6, 0.05, 1.2]]) {
        g.save(); g.translate(x, y); g.rotate(a); g.scale(e, e);
        cara('#ffc27a', 0, -6.4, 2.3, -3, 2.3, 3.4, -2.3, 3.4, -2.3, -3);
        cara('#fff4da', 0, -6.4, 0.2, -3, 0.2, 3.4, -2.3, 3.4, -2.3, -3);
        cara('#c07a34', 1.2, -3, 2.3, -3, 2.3, 3.4, 1.2, 3.4);
        g.restore();
      }
    }));

    // drones furtivos: visible y camuflado
    const siluetaDron = g => { g.beginPath(); g.moveTo(-9, 0); g.quadraticCurveTo(-4, -4.4, 1, -3.2); g.lineTo(8, -7); g.lineTo(5.2, -1.4); g.lineTo(7, 0); g.lineTo(5.2, 1.4); g.lineTo(8, 7); g.lineTo(1, 3.2); g.quadraticCurveTo(-4, 4.4, -9, 0); g.closePath(); };
    const dronSpr = [0, 1].map(k => sprite(24, 20, g => {
      siluetaDron(g);
      if (k) { g.strokeStyle = 'rgba(190,170,255,0.9)'; g.lineWidth = 0.6; g.stroke(); return; }
      const gr = g.createLinearGradient(0, -7, 0, 7);
      gr.addColorStop(0, '#5a3f96'); gr.addColorStop(0.5, '#2a1a52'); gr.addColorStop(1, '#150c2c');
      g.fillStyle = gr; g.fill(); g.strokeStyle = '#ff6ad5'; g.lineWidth = 0.8; g.stroke();
      g.strokeStyle = 'rgba(255,160,230,0.45)'; g.lineWidth = 0.6; g.beginPath(); g.moveTo(1, -3); g.lineTo(-1, 0); g.lineTo(1, 3); g.stroke();
      g.fillStyle = '#ff6ad5'; g.beginPath(); g.ellipse(-4.4, 0, 2, 1.3, 0, 0, TAU); g.fill();
      g.fillStyle = '#ffffff'; g.fillRect(-5, -0.5, 1, 1);
    }));

    // cabeza de cometa
    const cabezaCometa = sprite(32, 32, g => {
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 15);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.26, '#fbe9ff'); gr.addColorStop(0.42, rgba(C.rosa, 0.6)); gr.addColorStop(0.7, rgba(C.violeta, 0.2)); gr.addColorStop(1, rgba(C.violeta, 0));
      g.fillStyle = gr; g.fillRect(-16, -16, 32, 32);
    });
    const estela = sprite(24, 24, g => {
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 11);
      gr.addColorStop(0, rgba(C.rosa, 0.5)); gr.addColorStop(0.5, rgba(C.violeta, 0.2)); gr.addColorStop(1, rgba(C.violeta, 0));
      g.fillStyle = gr; g.fillRect(-12, -12, 24, 24);
    });
    const estelaFina = sprite(14, 14, g => {
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 6.5);
      gr.addColorStop(0, rgba(C.rosa, 0.55)); gr.addColorStop(0.5, rgba(C.violeta, 0.25)); gr.addColorStop(1, rgba(C.violeta, 0));
      g.fillStyle = gr; g.fillRect(-7, -7, 14, 14);
    });
    const aviso = sprite(18, 16, g => {
      g.fillStyle = 'rgba(40,18,10,0.75)'; g.strokeStyle = C.ambar; g.lineWidth = 1.2; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(0, -6.2); g.lineTo(7, 5.8); g.lineTo(-7, 5.8); g.closePath(); g.fill(); g.stroke();
      g.fillStyle = C.ambar; g.fillRect(-0.75, -2.4, 1.5, 4.6); g.fillRect(-0.75, 3.1, 1.5, 1.4);
    });

    yield;
    /* ---------- polvo y rocas del fondo */
    const NTIT = 24, NP = 66, NM = 12, NV = 15;
    const tit = [], polvo = [], medias = [], vetasPolvo = [];
    for (let i = 0; i < NTIT; i++) tit.push({ x: hash(i * 3.3 + 9) * W, y: HUD + hash(i * 7.9 + 1) * 160, f: hash(i * 1.7) * 6.28, z: 0.05 + hash(i * 2.1) * 0.1, c: [C.blanco, C.lila, C.cian, C.ambar][i & 3], s: hash(i * 6.1) < 0.25 ? 1 : 0.5 });
    for (let i = 0; i < NP; i++) {
      const u = hash(i * 2.7 + 3), g1 = (hash(i * 5.3) + hash(i * 8.1 + 2) + hash(i * 3.9 + 7)) / 3 - 0.5;
      polvo.push({ x: u * (W + 20), y: 142 + g1 * 190 + Math.sin(u * TAU) * 14, z: 0.16 + hash(i * 9.7) * 0.2, s: hash(i * 4.3) < 0.3 ? 1.5 : hash(i * 4.3) < 0.7 ? 1 : 0.5 });
    }
    for (let i = 0; i < NM; i++) medias.push({ x: hash(i * 6.7 + 5) * (W + 40), y: 52 + hash(i * 3.1 + 8) * 178, z: 0.38 + hash(i * 2.3) * 0.28, f: i & 3, a: hash(i * 9.1) * TAU, w: (hash(i * 4.9) - 0.5) * 1.1 });
    for (let i = 0; i < NV; i++) vetasPolvo.push({ x: hash(i * 8.3) * (W + 20), y: HUD + 4 + hash(i * 2.9 + 4) * 200, z: 1.6 + hash(i * 5.7) * 2.2 });

    /* ================================================================ estado de la partida */

    const parts = api.crearParticulas(300);
    const rocas = reserva(44, () => ({ tipo: 0, forma: 0, x: 0, y: 0, vx: 0, vy: 0, ang: 0, om: 0, r: 0, vida: 0, luz: 0 }));
    const pulsos = reserva(48, () => ({ x: 0, y: 0, vx: 0, vy: 0, n: 0 }));
    const orbes = reserva(48, () => ({ x: 0, y: 0, vx: 0, vy: 0, t: 0, amigo: false }));
    const cristales = reserva(90, () => ({ x: 0, y: 0, vx: 0, vy: 0, dv: 0, t: 0, rico: 0, iman: false }));
    const cometas = reserva(6, () => ({ x: 0, y: 0, vx: 0, vy: 0, vida: 0, t: 0 }));
    const avisos = reserva(6, () => ({ x: 0, y: 0, vx: 0, vy: 0, t: 0, ax: 0, ay: 0 }));
    const drones = reserva(5, () => ({ x: 0, y: 0, vx: 0, vy: 0, vida: 0, t: 0, fase: 0, tf: 0, yo: 0, xo: 0, alfa: 0, luz: 0, tiros: 0 }));
    const lascas = reserva(60, () => ({ x: 0, y: 0, vx: 0, vy: 0, ang: 0, om: 0, t: 0, d: 1, a: 0, f: 0 }));
    const ondas = reserva(10, () => ({ x: 0, y: 0, r: 0, v: 0, t: 0, d: 1, c: '#fff' }));
    const letras = reserva(14, () => ({ s: '', x: 0, y: 0, t: 0, d: 1, c: '#fff', tam: 14 }));
    const cola = reserva(40, () => ({ t: 0, tipo: 0, x: 0, y: 0, vx: 0, vy: 0 }));
    const trozos = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, vx: 0, vy: 0, a: 0, om: 0 }));

    const nave = { x: 64, y: 136, vx: 0, vy: 0, ladeo: 0, viva: false, invul: 0, entra: 0, cad: 0, boca: 0, quieta: 0, yQuieta: 0, tMuerte: 0 };
    const mena = { v: false, x: 0, y: 0, ang: 0, om: 0, t: 0, fase: 0, tf: 0, tex: 0, n: 0, vivas: 0, tAtaque: 0, tLatido: 0, aviso: 0, luz: 0, tEstallido: 0, vidaMax: 1, vida: 0 };
    const vetas = [];
    for (let i = 0; i < 7; i++) vetas.push({ a: 0, d: 0, vida: 0, max: 1, luz: 0, x: 0, y: 0 });

    let vidas = 3, proxVida = VIDA_EXTRA, sector = 1, fase = 'cinturon', tFase = 0, tSector = 0, tEvento = 0, tj = 0;
    let energia = 100, escudo = false, agotado = false, tSinEscudo = 0, golpeEscudo = 0, tZumbido = 0;
    let mult = 1, cadena = 0, tCadena = 0, acum = 0, tAcum = 0, saltoMult = 0;
    const cuenta = { v: false, s: '', x: 0, y: 0, t: 0, d: 0.9, tam: 14 };   // lo que se va sumando, encima de la nave
    let avance = 0, ritmoFondo = 1, cieloX = 0, finEnviado = false, partidas = 0, demos = 0, ultimoEvento = '', tGolpe = 0, tRotura = 0, tCruce = 0, paso16 = 0, tPaso = 0;
    const banner = { s: '', s2: '', t: 0, d: 0, c: C.cian };
    const consejo = { s: '', t: 0, d: 0, c: C.lila };
    const premio = { s: '', t: 0, d: 0, c: C.verde };   // premios de la cadena, bajo el marcador
    const vistos = {};
    let guion = 0;                                 // primeros compases de la primera partida, a mano

    const dificultad = () => sector - 1 + Math.min(1, tSector / DURACION) * 0.8;
    const factorVel = () => { const d = dificultad(); return Math.min(2.7, 1 + 0.12 * d + 0.02 * d * d); };
    const ritmo = () => Math.max(0.34, 1.16 - 0.135 * dificultad());
    const pan = x => limitar((x - 160) / 190, -0.7, 0.7);

    /* ---------- efectos */

    const OP_CHISPA = { n: 5, vel: 90, velMin: 20, angulo: Math.PI, apertura: 2.2, vida: 0.25, colores: [C.cian, C.blanco], tam: 1.5, friccion: 3, azar: az };
    const OP_POLVO = { n: 10, vel: 55, velMin: 5, angulo: 0, apertura: TAU, vida: 0.6, colores: ['#7a68ac', '#a892dc', '#5c4a8c'], tam: 2, friccion: 2, azar: az };
    const OP_BRILLO = { n: 5, vel: 45, velMin: 10, angulo: 0, apertura: TAU, vida: 0.35, colores: [C.cian, C.blanco], tam: 1.5, friccion: 2, azar: az };
    const OP_BOOM = { n: 60, vel: 120, velMin: 10, angulo: 0, apertura: TAU, vida: 1, colores: [C.rosa, C.ambar, C.blanco, C.lila], tam: 2.5, friccion: 1.4, azar: az };
    const OP_COLA = { n: 2, vel: 22, velMin: 0, angulo: 0, apertura: TAU, vida: 0.85, colores: [C.rosa, C.violeta, C.blanco], tam: 2, friccion: 1, azar: az };
    const OP_PLASMA = { n: 8, vel: 80, velMin: 30, angulo: 0, apertura: 1.6, vida: 0.35, colores: [C.cian, C.blanco, C.violeta], tam: 1.5, friccion: 2.5, azar: az };

    function onda(x, y, v, d, c, r = 3) { const o = ondas.nuevo(); if (o) { o.x = x; o.y = y; o.r = r; o.v = v; o.t = 0; o.d = d; o.c = c; } }
    /** Por dónde cabe un texto suelto: debajo del premio y encima del consejo, mientras se ven. */
    const techoLetras = o => HUD + (premio.t < premio.d && o.x - o.s.length * o.tam * 0.2 < 10 + premio.s.length * 6.4 ? 18 : 4);
    const fondoLetras = () => (consejo.t < consejo.d ? H - 55 : H - 38);
    function despejar() { for (let i = 0; i < letras.n; i++) { const o = letras.a[i]; if (o.y > fondoLetras() || o.y < techoLetras(o)) o.d = Math.min(o.d, o.t + 0.1); } }
    function letra(s, x, y, c, tam = 14, d = 0.9) {
      let o = letras.nuevo();
      if (!o) { letras.quita(0); o = letras.nuevo(); }
      o.s = s; o.x = limitar(x, 18, W - 18); o.t = 0; o.d = d; o.c = c; o.tam = tam; o.y = limitar(y, techoLetras(o), fondoLetras());
      if (!api.relevar(o, letras.a.slice(0, letras.n), 6)) letras.quita(letras.n - 1);
    }
    function soltarLascas(x, y, n, a, vx, vy, vel) {
      for (let i = 0; i < n; i++) {
        const o = lascas.nuevo();
        if (!o) return;
        const q = az() * TAU, v = vel * (0.4 + az() * 0.8);
        o.x = x; o.y = y; o.vx = vx + Math.cos(q) * v; o.vy = vy + Math.sin(q) * v; o.ang = az() * TAU; o.om = az.entre(-9, 9); o.t = 0; o.d = az.entre(0.45, 0.9); o.a = a; o.f = i % 3;
      }
    }
    function mostrarBanner(s, s2, c, d) { banner.s = s; banner.s2 = s2; banner.c = c; banner.t = 0; banner.d = d; }
    function premiar(s, d, c) { premio.s = s; premio.t = 0; premio.d = d; premio.c = c; despejar(); }
    function decir(s, d, c = C.lila) { consejo.s = s; consejo.t = 0; consejo.d = d; consejo.c = c; despejar(); }
    function unaVez(k, s, d = 3.2, c = C.lila) { if (!vistos[k]) { vistos[k] = true; decir(s, d, c); } }

    function sumar(n) {
      api.sumar(n);
      while (api.puntos >= proxVida) {
        proxVida += VIDA_EXTRA;
        if (vidas <= 0) continue;                  // perdida la última nave, los puntos sueltos ya no resucitan
        vidas++;
        if (nave.viva) { letra('¡NAVE EXTRA!', nave.x + 8, nave.y - 24, C.verde, 16, 1.6); onda(nave.x, nave.y, 70, 0.6, C.verde); }
        son.arpegio([72, 76, 79, 84, 88], { paso: 0.09, dur: 0.22, tipo: 'triangle', vol: 0.07 });
      }
    }

    /* ---------- nacen cosas */

    function nuevaRoca(tipo, x, y, vx, vy) {
      const r = rocas.nuevo();
      if (!r) return null;
      r.tipo = tipo; r.forma = az.entero(0, ATLAS[tipo].formas - 1); r.x = x; r.y = y; r.vx = vx; r.vy = vy;
      r.ang = az() * TAU; r.om = az.signo() * az.entre(0.5, 1) * [1.9, 1.2, 0.7, 1.3][tipo];
      r.r = RADIO[tipo] * 0.85; r.vida = GOLPES[tipo]; r.luz = 0;
      return r;
    }
    function nuevoCristal(x, y, vx, vy, dv, rico = 0) {
      const c = cristales.nuevo();
      if (!c) return;
      c.x = x; c.y = y; c.vx = vx; c.vy = vy; c.dv = dv; c.t = az() * 2; c.rico = rico; c.iman = false;
    }
    function soltarCristales(x, y, n, vel, rico = 0) {
      for (let i = 0; i < n; i++) { const a = az() * TAU, v = vel * (0.35 + 0.65 * az()); nuevoCristal(x, y, Math.cos(a) * v, Math.sin(a) * v, -az.entre(26, 34), rico); }
    }
    const yLibre = r => az.entre(HUD + r + 4, H - r - 6);
    const encolar = (t, tipo, x, y, vx, vy) => { const o = cola.nuevo(); if (o) { o.t = t; o.tipo = tipo; o.x = x; o.y = y; o.vx = vx; o.vy = vy; } };

    /** Cometa: avisa casi un segundo antes de entrar. */
    function nuevoCometa(retraso = 0) {
      const o = avisos.nuevo();
      if (!o) return;
      const arriba = az() < 0.5, v = az.entre(150, 185) * Math.min(1.45, factorVel());
      const x0 = az.entre(210, W + 60), y0 = arriba ? HUD - 14 : H + 14;
      const mx = nave.viva ? nave.x + az.entre(-20, 50) : 90, my = nave.viva ? nave.y + az.entre(-30, 30) : 130;
      let a = Math.atan2(my - y0, mx - x0);
      if (arriba) a = limitar(a, 0.42, 2.72); else a = limitar(a, -2.72, -0.42);
      o.x = x0; o.y = y0; o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v; o.t = 1 + retraso;
      // por dónde asomará
      const k = x0 > W - 12 ? (W - 12 - x0) / Math.cos(a) : 0;
      o.ax = limitar(x0 + Math.cos(a) * k, 12, W - 12); o.ay = limitar(y0 + Math.sin(a) * k, HUD + 11, H - 12);
      if (retraso === 0) { son.tono({ f: 988, dur: 0.07, tipo: 'sine', vol: 0.035, pan: pan(o.ax) }); son.tono({ f: 988, dur: 0.07, tipo: 'sine', vol: 0.035, retardo: 0.14, pan: pan(o.ax) }); }
      unaVez('cometa', 'Cometa a la vista: sigue el aviso', 3, C.ambar);
    }

    function nuevoDron() {
      const d = drones.nuevo();
      if (!d) return;
      d.x = W + 14; d.y = yLibre(16); d.vx = -40; d.vy = 0; d.vida = 3; d.t = 0; d.fase = 0; d.tf = az.entre(1.2, 2); d.xo = az.entre(212, 288); d.yo = d.y; d.alfa = 0.16; d.luz = 0; d.tiros = 0;
      unaVez('dron', 'Dron furtivo: se ve justo antes de disparar', 3.4, C.rosa);
    }

    /* ---------- director: qué trae el cinturón. Cada suceso devuelve los segundos hasta el siguiente */

    const cercaDeNave = r => limitar((nave.viva ? nave.y : 130) + az.entre(-34, 34), HUD + r + 4, H - r - 6);

    /** Roca que cruza en diagonal hacia una nave aparcada: el láser no la alcanza, hay que moverse. */
    function cruzar() {
      const tipo = az() < 0.6 ? CHICA : MEDIA, r = RADIO[tipo], y0 = nave.y > 135 ? HUD - r : H + r, x0 = Math.min(W + 40, nave.x + az.entre(110, 160)), T = 2.7 / Math.min(1.5, factorVel());
      nuevaRoca(tipo, x0, y0, (nave.x - x0) / T, (nave.y - y0) / T);
    }
    const SUCESOS = {
      suelta(f) {
        const q = az(), tipo = q < 0.45 ? CHICA : q < 0.88 ? MEDIA : GRANDE, r = RADIO[tipo];
        nuevaRoca(tipo, W + r + 2, az() < 0.45 ? cercaDeNave(r) : yLibre(r), -az.entre(44, 66) * f * (tipo === GRANDE ? 0.7 : 1), az.entre(-9, 9));
        return 1.35;
      },
      grupo(f) {
        const n = az.entero(3, 5), y = yLibre(34), v = -az.entre(44, 58) * f;
        for (let i = 0; i < n; i++) { const t = az() < 0.65 ? CHICA : MEDIA; nuevaRoca(t, W + 14 + i * az.entre(12, 19), limitar(y + az.entre(-34, 34), HUD + 14, H - 14), v + az.entre(-7, 7), az.entre(-7, 7)); }
        return 2.5;
      },
      gigante(f) {
        const y = yLibre(24), v = -az.entre(27, 35) * f;
        nuevaRoca(GRANDE, W + 23, y, v, az.entre(-5, 5));
        if (sector > 1) nuevaRoca(CHICA, W + 60, limitar(y + az.signo() * 34, HUD + 12, H - 12), v * 1.3, 0);
        return 2.7;
      },
      veta(f) {
        const n = az.entero(6, 9), a = az.entre(12, 30), y = az.entre(HUD + a + 16, H - a - 24), w = az.entre(0.5, 0.8), p = az() * TAU, v = -az.entre(46, 54) * Math.min(1.35, f);
        for (let i = 0; i < n; i++) nuevoCristal(W + 8 + i * 15, y + Math.sin(p + i * w) * a, v, 0, v, 0);
        if (sector > 1) nuevaRoca(az() < 0.5 ? CHICA : MEDIA, W + 70, limitar(y + az.signo() * (a + 16), HUD + 14, H - 14), v, 0);
        return 2.6;
      },
      metal(f) {
        const n = sector > 3 && az() < 0.5 ? 2 : 1, y = cercaDeNave(12);
        for (let i = 0; i < n; i++) nuevaRoca(METAL, W + 14 + i * 24, limitar(y + i * az.signo() * 34, HUD + 16, H - 16), -az.entre(50, 64) * f, az.entre(-6, 6));
        if (az() < 0.6) nuevaRoca(CHICA, W + 50, yLibre(10), -az.entre(48, 66) * f, az.entre(-8, 8));
        unaVez('metal', 'Roca metálica: aguanta tres impactos', 3.2);
        return 2.4;
      },
      cometa() {
        const n = sector < 3 ? 1 : az.entero(1, Math.min(3, sector - 1));
        for (let i = 0; i < n; i++) nuevoCometa(i * 0.45);
        return 2 + n * 0.4;
      },
      dron() {
        const n = sector > 4 && az() < 0.5 ? 2 : 1;
        for (let i = 0; i < n; i++) if (drones.n < Math.min(4, sector - 1)) nuevoDron();
        return 3;
      },
      muro(f) {
        const paso = 26, hueco = az.entre(HUD + 34, H - 40), v = -az.entre(48, 56) * f;
        for (let y = HUD + 14; y < H - 8; y += paso) {
          if (Math.abs(y - hueco) < 29) continue;
          nuevaRoca(az() < 0.16 ? METAL : az() < 0.7 ? MEDIA : CHICA, W + 14 + az.entre(-5, 5), y, v, 0);
        }
        nuevoCristal(W + 14, hueco, v, 0, v, 1);
        return 3.6;
      },
      rio(f) {
        const n = az.entero(7, 10), baja = az.signo(), y0 = baja > 0 ? HUD + 14 : H - 18, v = -az.entre(70, 82) * f, vy = baja * az.entre(16, 26);
        for (let i = 0; i < n; i++) encolar(tj + i * 0.24, CHICA, W + 10, y0 + baja * i * 3, v, vy);
        return 3.6;
      },
    };

    function elegirSuceso() {
      const ev = SECTORES[Math.min(sector, SECTORES.length) - 1].ev;
      let total = 0;
      for (const k in ev) total += k === ultimoEvento ? ev[k] * 0.3 : ev[k];
      let q = az() * total;
      for (const k in ev) { q -= k === ultimoEvento ? ev[k] * 0.3 : ev[k]; if (q <= 0) { ultimoEvento = k; return k; } }
      return 'suelta';
    }

    // el arranque de cada partida va a compás, para enseñar el juego sin prisas
    const GUION = [
      [1.2, () => { for (let i = 0; i < 6; i++) nuevoCristal(W + 8 + i * 15, 130 + Math.sin(i * 0.7) * 9, -50, 0, -50, 0); }],
      [3.2, () => { nuevaRoca(CHICA, W + 8, 84, -50, 1); }],
      [4.8, () => { nuevaRoca(CHICA, W + 8, 182, -48, -1); nuevaRoca(CHICA, W + 30, 70, -50, 2); }],
      [7, () => { nuevaRoca(MEDIA, W + 14, 176, -44, 0); }],
      [9.4, () => { nuevaRoca(CHICA, W + 8, 64, -54, 1); nuevaRoca(CHICA, W + 20, 206, -50, -1); }],
      [11.6, () => { nuevaRoca(GRANDE, W + 23, 82, -30, 0); }],
      [14.6, () => { for (let i = 0; i < 8; i++) nuevoCristal(W + 8 + i * 15, 172 + Math.sin(i * 0.6 + 2) * 20, -50, 0, -50, 0); }],
      [17, () => { nuevaRoca(CHICA, W + 8, 190, -52, 0); nuevaRoca(MEDIA, W + 24, 208, -52, 0); nuevaRoca(CHICA, W + 46, 72, -54, 0); }],
      [19.6, () => { nuevaRoca(MEDIA, W + 14, cercaDeNave(12), -44, 0); }],
      [21.5, null],
    ];

    function director(dt) {
      tFase += dt;
      for (let i = cola.n - 1; i >= 0; i--) { const o = cola.a[i]; if (o.t <= tj) { const { tipo, x, y, vx, vy } = o; cola.quita(i); nuevaRoca(tipo, x, y, vx, vy); } }
      for (let i = avisos.n - 1; i >= 0; i--) {
        const o = avisos.a[i], antes = o.t;
        o.t -= dt;
        if (antes > 1 && o.t <= 1) son.tono({ f: 988, dur: 0.07, tipo: 'sine', vol: 0.03, pan: pan(o.ax) });
        if (o.t <= 0) {
          const c = cometas.nuevo();
          if (c) { c.x = o.x; c.y = o.y; c.vx = o.vx; c.vy = o.vy; c.vida = 2; c.t = 0; son.ruido({ dur: 0.7, vol: 0.05, filtro: 2400, filtro2: 500, tipo: 'bandpass', q: 1.2, pan: pan(o.ax) }); }
          avisos.quita(i);
        }
      }
      if (fase === 'cinturon') {
        tSector += dt;
        if (guion < 0 && nave.viva && nave.quieta > 5) { tCruce -= dt; if (tCruce <= 0) { tCruce = 2.2; cruzar(); } }
        if (guion >= 0) {
          while (guion >= 0 && tSector >= GUION[guion][0]) { const f = GUION[guion][1]; guion++; if (f) f(); else guion = -1; }
          if (guion < 0) tEvento = 0.6;
        } else if (tSector < DURACION) {
          tEvento -= dt;
          // nunca un rato largo sin nada delante
          if (tEvento > 0.5 && rocas.n + drones.n + cometas.n < 2 && cristales.n < 3) tEvento = 0.5;
          if (tEvento <= 0) tEvento = SUCESOS[elegirSuceso()](factorVel()) * ritmo();
        } else if (rocas.n + drones.n + cometas.n + cola.n < 3 || tSector > DURACION + 4) {
          fase = 'aviso'; tFase = 0;
          mostrarBanner('MENA MADRE', 'Dispara a las vetas que brillan', C.ambar, 2.6);
          son.tono({ f: 98, f2: 65, dur: 1.6, tipo: 'sine', vol: 0.12, ataque: 0.2 });
          son.arpegio([57, 60, 64], { paso: 0.28, dur: 0.6, tipo: 'triangle', vol: 0.06 });
        }
      } else if (fase === 'aviso') {
        if (tFase > 1.5) entrarMena();
      } else if (fase === 'botin') {
        if (tFase > 6.5 || (tFase > 3 && cristales.n < 2)) empezarSector(sector + 1);
      }
      ritmoFondo += ((fase === 'mena' ? 0.35 : 1 + 0.1 * Math.min(6, sector - 1)) - ritmoFondo) * Math.min(1, dt * 1.2);
    }

    function empezarSector(n) {
      sector = n; fase = 'cinturon'; tFase = 0; tSector = 0; tEvento = 2.2; guion = -1;
      const s = SECTORES[Math.min(n, SECTORES.length) - 1];
      tintarCielo(Math.min(n, SECTORES.length) - 1);
      mostrarBanner('SECTOR ' + n, s.nombre, C.cian, 2.6);
      son.arpegio([64, 67, 71, 76], { paso: 0.12, dur: 0.4, tipo: 'sine', vol: 0.06 });
    }

    /* ---------- mena madre */

    function entrarMena() {
      fase = 'mena'; tFase = 0;
      const n = Math.min(6, 3 + sector), v = 6 + sector * 2;
      mena.v = true; mena.x = W + 56; mena.y = 134; mena.ang = az() * TAU; mena.om = az.signo() * (0.34 + 0.03 * Math.min(6, sector)); mena.t = 0; mena.fase = 0; mena.tf = 0;
      mena.tex = (sector - 1) % 3; mena.n = n; mena.vivas = n; mena.tAtaque = 2.4; mena.tLatido = 5; mena.aviso = 0; mena.luz = 0; mena.tEstallido = 0; mena.vidaMax = n * v; mena.vida = n * v;
      for (let i = 0; i < n; i++) { const q = vetas[i]; q.a = (i + az.entre(-0.18, 0.18)) * TAU / n; q.d = perfilMena[mena.tex][modulo(Math.round(q.a / TAU * NPERFIL), NPERFIL)] - 5; q.max = v; q.vida = v; q.luz = 0; }
      son.ruido({ dur: 1.8, vol: 0.09, filtro: 260, filtro2: 90 });
    }

    function moverMena(dt) {
      if (!mena.v) return;
      mena.t += dt; mena.tf += dt;
      if (mena.luz > 0) mena.luz -= dt * 5;
      if (mena.fase === 0) {                       // entra
        mena.x += (254 - mena.x) * Math.min(1, dt * 0.9) - dt * 6;
        if (mena.x < 262) { mena.fase = 1; mena.tf = 0; }
      } else if (mena.fase === 1) {                // pelea
        const w = 0.5 + 0.05 * Math.min(8, sector);
        const yo = 135 + Math.sin(mena.tf * w) * 52, xo = 254 + Math.sin(mena.tf * 0.7) * 9;
        mena.y += (yo - mena.y) * Math.min(1, dt * 1.6); mena.x += (xo - mena.x) * Math.min(1, dt * 1.6);
        ataquesMena(dt);
        if (mena.tf > 42) { mena.fase = 3; mena.tf = 0; letra('La mena se aleja…', 200, 110, C.lila, 16, 2); }
      } else if (mena.fase === 2) {                // se resquebraja
        mena.x += Math.sin(mena.tf * 60) * 0.6;
        mena.tEstallido -= dt;
        if (mena.tEstallido <= 0) {
          mena.tEstallido = 0.13;
          const a = az() * TAU, d = az() * 38, x = mena.x + Math.cos(a) * d, y = mena.y + Math.sin(a) * d;
          OP_BOOM.n = 9; parts.emitir(x, y, OP_BOOM); OP_BOOM.n = 60; onda(x, y, 60, 0.3, C.ambar);
          son.ruido({ dur: 0.25, vol: 0.06, filtro: 900, filtro2: 160, pan: pan(x) });
        }
        if (mena.tf > 1.35) reventarMena();
      } else {                                     // se marcha
        mena.x += dt * (20 + 60 * mena.tf);
        if (mena.x > W + 62) { mena.v = false; empezarSector(sector + 1); }
      }
      mena.ang += mena.om * dt;
      for (let i = 0; i < mena.n; i++) { const q = vetas[i]; q.x = mena.x + Math.cos(q.a + mena.ang) * q.d; q.y = mena.y + Math.sin(q.a + mena.ang) * q.d; if (q.luz > 0) q.luz -= dt * 7; }
    }

    function ataquesMena(dt) {
      const f = Math.min(1.8, 1 + 0.12 * (sector - 1));
      mena.tAtaque -= dt;
      if (mena.tAtaque <= 0) {                     // se le desprenden trozos hacia la nave
        mena.tAtaque = Math.max(1.3, 2.7 - 0.2 * sector);
        const n = sector > 2 ? 3 : 2, a0 = Math.atan2(nave.y - mena.y, nave.x - mena.x);
        for (let i = 0; i < n; i++) {
          const a = a0 + (i - (n - 1) / 2) * 0.42 + az.entre(-0.08, 0.08), v = az.entre(58, 74) * f;
          const x = mena.x + Math.cos(a) * 44, y = mena.y + Math.sin(a) * 44;
          nuevaRoca(i === 1 && sector > 1 && az() < 0.4 ? MEDIA : CHICA, x, y, Math.cos(a) * v, Math.sin(a) * v);
          parts.emitir(x, y, OP_POLVO);
        }
        son.ruido({ dur: 0.3, vol: 0.06, filtro: 600, filtro2: 180, pan: 0.4 });
      }
      if (sector > 1) {                            // latido: abanico de esquirlas rosas
        mena.tLatido -= dt;
        if (mena.tLatido <= 0.8 && !mena.aviso) { mena.aviso = 1; son.tono({ f: 220, f2: 440, dur: 0.75, tipo: 'sine', vol: 0.05, ataque: 0.3 }); }
        if (mena.tLatido <= 0) {
          mena.tLatido = Math.max(3.2, 6.4 - 0.4 * sector); mena.aviso = 0;
          const n = Math.min(11, 5 + sector), a0 = Math.PI + az.entre(-0.12, 0.12);
          for (let i = 0; i < n; i++) nuevoOrbe(mena.x - 30, mena.y, a0 + (i - (n - 1) / 2) * 0.24, 62 * f);
          onda(mena.x, mena.y, 90, 0.5, C.rosa, 40);
          son.tono({ f: 330, f2: 165, dur: 0.3, tipo: 'triangle', vol: 0.06, pan: 0.4 });
        }
      }
    }

    function nuevoOrbe(x, y, a, v) { const o = orbes.nuevo(); if (o) { o.x = x; o.y = y; o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v; o.t = az() * 3; o.amigo = false; } }

    function golpearVeta(q, n) {
      q.vida -= n; q.luz = 1; mena.vida = Math.max(0, mena.vida - n);
      if (tGolpe <= 0) { tGolpe = 0.05; son.tono({ f: 1180 + az() * 160, dur: 0.07, tipo: 'sine', vol: 0.04, pan: pan(q.x) }); }
      if (q.vida > 0) return;
      q.vida = 0; mena.vivas--; mena.luz = 1; mena.om = -mena.om * 1.12;
      sumar(PTS_VETA); letra('+' + PTS_VETA, q.x, q.y - 10, C.ambar, 16, 1);
      soltarCristales(q.x, q.y, 5, 60); soltarLascas(q.x, q.y, 8, 0, -20, 0, 80);
      OP_BOOM.n = 22; parts.emitir(q.x, q.y, OP_BOOM); OP_BOOM.n = 60;
      onda(q.x, q.y, 90, 0.4, C.ambar);
      api.temblor(2, 0.2);
      son.ruido({ dur: 0.4, vol: 0.1, filtro: 1200, filtro2: 140, pan: pan(q.x) });
      son.arpegio([76, 81], { paso: 0.06, dur: 0.16, tipo: 'triangle', vol: 0.06 });
      if (mena.vivas <= 0 && mena.fase === 1) {
        mena.fase = 2; mena.tf = 0; mena.tEstallido = 0;
        for (let i = orbes.n - 1; i >= 0; i--) { const o = orbes.a[i]; parts.emitir(o.x, o.y, OP_BRILLO); nuevoCristal(o.x, o.y, 0, 0, -30, 0); }
        orbes.vaciar();
      }
    }

    function reventarMena() {
      const { x, y } = mena, pts = PTS_MENA + 500 * (sector - 1);
      mena.v = false; fase = 'botin'; tFase = 0;
      sumar(pts);
      soltarCristales(x, y, 26 + Math.min(10, sector * 2), 190); soltarCristales(x, y, 3, 90, 1);
      soltarLascas(x, y, 34, 0, -14, 0, 130);
      parts.emitir(x, y, OP_BOOM);
      onda(x, y, 260, 0.8, C.blanco, 12); onda(x, y, 170, 0.9, C.ambar, 8); onda(x, y, 110, 1, C.violeta, 4);
      for (let i = rocas.n - 1; i >= 0; i--) { const r = rocas.a[i]; if (r.tipo === CHICA) romperRoca(i, true); }
      api.temblor(5, 0.7); api.destello(C.lila, 0.3);
      mostrarBanner('¡FILÓN ABIERTO!', '+' + pts + ' · recoge la izarita', C.ambar, 2.6);
      son.ruido({ dur: 1.3, vol: 0.14, filtro: 1400, filtro2: 70 }); son.tono({ f: 110, f2: 41, dur: 1, tipo: 'sine', vol: 0.12 });
      son.arpegio([69, 72, 76, 81, 84, 88], { paso: 0.09, dur: 0.3, tipo: 'triangle', vol: 0.06, retardo: 0.35 });
    }

    /* ---------- romper y recoger */

    function romperRoca(i, suaveRotura = false) {
      const { tipo, x, y, vx, vy } = rocas.a[i];
      rocas.quita(i);
      sumar(PUNTOS[tipo]);
      if (tipo === GRANDE) {
        const a = az() * TAU;
        for (let k = 0; k < 2; k++) { const q = a + k * Math.PI; nuevaRoca(MEDIA, x + Math.cos(q) * 9, y + Math.sin(q) * 9, vx + Math.cos(q) * 22, vy + Math.sin(q) * 30); }
        for (let k = 0; k < 2; k++) { const q = a + Math.PI / 2 + k * Math.PI; nuevaRoca(CHICA, x + Math.cos(q) * 11, y + Math.sin(q) * 11, vx + Math.cos(q) * 30, vy + Math.sin(q) * 40); }
        api.temblor(1.6, 0.16); letra('+50', x, y - 8, C.lila, 14, 0.7); onda(x, y, 70, 0.32, C.violeta, 8);
      } else if (tipo === MEDIA) {
        const a = az() * TAU;
        for (let k = 0; k < 2; k++) { const q = a + k * Math.PI; nuevaRoca(CHICA, x + Math.cos(q) * 6, y + Math.sin(q) * 6, vx + Math.cos(q) * 24, vy + Math.sin(q) * 34); }
      } else if (tipo === METAL) {
        soltarCristales(x, y, 1, 16, 1); soltarCristales(x, y, 2, 40); letra('+100', x, y - 8, C.cian, 14, 0.7); onda(x, y, 60, 0.3, C.cian, 6);
      } else soltarCristales(x, y, az() < 0.45 ? 2 : 1, 32);
      OP_POLVO.n = [7, 10, 18, 10][tipo]; parts.emitir(x, y, OP_POLVO); OP_POLVO.n = 10;
      soltarLascas(x, y, [3, 5, 9, 6][tipo], tipo === METAL ? 1 : 0, vx * 0.6, vy, [46, 58, 76, 70][tipo]);
      if (!suaveRotura && tRotura <= 0) {
        tRotura = 0.04;
        son.ruido({ dur: [0.16, 0.26, 0.45, 0.2][tipo], vol: [0.05, 0.07, 0.1, 0.06][tipo], filtro: [1300, 1000, 750, 2600][tipo], filtro2: [260, 160, 80, 500][tipo], pan: pan(x) });
        if (tipo === GRANDE) son.tono({ f: 90, f2: 45, dur: 0.4, tipo: 'sine', vol: 0.09, pan: pan(x) });
        if (tipo === METAL) son.tono({ f: 740, f2: 520, dur: 0.25, tipo: 'triangle', vol: 0.05, pan: pan(x) });
      }
    }

    function herirRoca(i, n, vx) {
      const r = rocas.a[i];
      r.vida -= n; r.luz = 1; r.vx += vx;
      if (r.vida <= 0) romperRoca(i);
      else if (tGolpe <= 0) {
        tGolpe = 0.05;
        if (r.tipo === METAL) son.tono({ f: 980 + az() * 200, f2: 760, dur: 0.09, tipo: 'triangle', vol: 0.045, pan: pan(r.x) });
        else son.ruido({ dur: 0.06, vol: 0.04, filtro: 1700, tipo: 'bandpass', q: 1.2, pan: pan(r.x) });
      }
    }

    function romperCometa(i) {
      const c = cometas.a[i], { x, y, vx, vy } = c;
      cometas.quita(i);
      sumar(PTS_COMETA); letra('+' + PTS_COMETA, x, y - 8, C.rosa, 14, 0.8);
      soltarCristales(x, y, 3, 60); OP_BOOM.n = 20; parts.emitir(x, y, OP_BOOM); OP_BOOM.n = 60; onda(x, y, 80, 0.35, C.rosa);
      soltarLascas(x, y, 4, 1, vx * 0.3, vy * 0.3, 60);
      son.ruido({ dur: 0.35, vol: 0.08, filtro: 3200, filtro2: 400, pan: pan(x) }); son.tono({ f: 1320, f2: 660, dur: 0.2, tipo: 'sine', vol: 0.05, pan: pan(x) });
    }

    function herirDron(i, n) {
      const d = drones.a[i];
      d.vida -= n; d.luz = 1; d.alfa = 1;
      if (d.vida > 0) { if (tGolpe <= 0) { tGolpe = 0.05; son.tono({ f: 620, f2: 480, dur: 0.07, tipo: 'square', vol: 0.025, pan: pan(d.x) }); } return; }
      const { x, y } = d;
      drones.quita(i);
      sumar(PTS_DRON); letra('+' + PTS_DRON, x, y - 8, C.rosa, 14, 0.8);
      soltarCristales(x, y, 2, 40); soltarCristales(x, y, 1, 10, 1);
      OP_BOOM.n = 30; parts.emitir(x, y, OP_BOOM); OP_BOOM.n = 60; onda(x, y, 90, 0.4, C.rosa); soltarLascas(x, y, 6, 1, -20, 0, 80);
      api.temblor(1.4, 0.15);
      son.ruido({ dur: 0.4, vol: 0.09, filtro: 1800, filtro2: 120, pan: pan(x) }); son.tono({ f: 420, f2: 90, dur: 0.35, tipo: 'triangle', vol: 0.06, pan: pan(x) });
    }

    const ESCALA = [69, 72, 74, 76, 79, 81, 84, 86];
    function recoger(c) {
      if (tCadena > 0) { cadena++; if (mult < 8) { mult++; saltoMult = 1; if (mult === 8) { premiar('¡Cadena máxima!', 1.6, C.ambar); onda(nave.x, nave.y, 60, 0.5, C.ambar); } } } else { cadena = 1; mult = 1; }
      tCadena = VENTANA;
      const p = (c.rico ? PTS_RICO : PTS_CRISTAL) * mult;
      sumar(p);
      acum += p; tAcum = 0.55;
      energia = Math.min(100, energia + (c.rico ? 6 : 1.5));
      if (cadena > 0 && cadena % 25 === 0) { const b = cadena * 10; sumar(b); premiar('¡Cadena de ' + cadena + '! +' + b, 2, C.verde); son.arpegio([81, 84, 88, 93], { paso: 0.06, dur: 0.16, tipo: 'sine', vol: 0.05 }); }
      if (c.rico) OP_BRILLO.colores = BR_AMBAR;
      parts.emitir(c.x, c.y, OP_BRILLO);
      OP_BRILLO.colores = BR_CIAN;
      const f = api.frecuencia(ESCALA[mult - 1] + (c.rico ? 12 : 0));
      son.tono({ f, dur: 0.16, tipo: 'sine', vol: 0.06, pan: pan(c.x) }); son.tono({ f: f * 2, dur: 0.1, tipo: 'sine', vol: 0.02, retardo: 0.03, pan: pan(c.x) });
    }
    const BR_CIAN = [C.cian, C.blanco], BR_AMBAR = [C.ambar, C.blanco];

    /* ---------- la nave */

    function disparar() {
      const n = mult >= 8 ? 2 : mult >= 4 ? 1 : 0, x = nave.x + 12, y = nave.y + 0.6;
      const tiro = (dy, vy) => { const p = pulsos.nuevo(); if (p) { p.x = x - Math.abs(dy) * 0.6; p.y = y + dy; p.vx = VEL_LASER; p.vy = vy; p.n = n; } };
      if (n === 0) tiro(0, 0);
      else if (n === 1) { tiro(-3.2, 0); tiro(3.2, 0); }
      else { tiro(0, 0); tiro(-5, -14); tiro(5, 14); }
      nave.boca = 1;
      son.tono({ f: [880, 940, 1010][n] + az() * 30, f2: 420, dur: 0.07, tipo: 'triangle', vol: 0.026, pan: pan(nave.x) });
    }

    function impactoEscudo(x, y, coste) {
      energia -= coste; golpeEscudo = 1;
      OP_PLASMA.angulo = Math.atan2(y - nave.y, x - nave.x);
      parts.emitir(nave.x + Math.cos(OP_PLASMA.angulo) * R_ESCUDO, nave.y + Math.sin(OP_PLASMA.angulo) * R_ESCUDO, OP_PLASMA);
      son.tono({ f: 520, f2: 260, dur: 0.16, tipo: 'sine', vol: 0.07, pan: pan(x) });
      if (energia <= 0) agotarEscudo();
    }
    function agotarEscudo() {
      energia = 0; escudo = false; agotado = true; nave.invul = Math.max(nave.invul, 0.35);
      letra('Sin plasma', nave.x, nave.y - 20, C.rosa, 14, 1);
      son.tono({ f: 440, f2: 110, dur: 0.35, tipo: 'triangle', vol: 0.06 });
    }

    function controlar(dt) {
      const e = api.entrada;
      let ix = e.x;
      const iy = e.y;
      if (nave.entra > 0) { nave.entra -= dt; if (!ix) ix = nave.x < 58 ? 1 : 0; }
      const v = (escudo ? 0.86 : 1) * VEL_NAVE * (ix && iy ? 0.76 : 1), k = Math.min(1, dt * 11);
      nave.vx += (ix * v - nave.vx) * k; nave.vy += (iy * v - nave.vy) * k;
      nave.x += nave.vx * dt; nave.y += nave.vy * dt;
      if (nave.entra <= 0 || nave.x > 14) nave.x = limitar(nave.x, 14, W - 14);
      nave.y = limitar(nave.y, HUD + 9, H - 9);
      nave.ladeo += (iy * 2 - nave.ladeo) * Math.min(1, dt * 11);
      if (nave.invul > 0) nave.invul -= dt;
      if (Math.abs(nave.y - nave.yQuieta) > 16) { nave.yQuieta = nave.y; nave.quieta = 0; } else nave.quieta += dt;
      if (nave.boca > 0) nave.boca -= dt * 14;

      // escudo de plasma
      if (e.b && !agotado && (escudo || energia >= 8)) {
        if (!escudo) { escudo = true; tZumbido = 0; onda(nave.x, nave.y, 60, 0.25, C.cian, 6); son.tono({ f: 196, f2: 392, dur: 0.22, tipo: 'sine', vol: 0.06 }); }
        energia -= GASTO_ESCUDO * dt; tSinEscudo = 0;
        tZumbido -= dt;
        if (tZumbido <= 0) { tZumbido = 0.2; son.tono({ f: 131, dur: 0.3, tipo: 'sine', vol: 0.035, ataque: 0.06 }); }
        if (energia <= 0) agotarEscudo();
      } else {
        if (e.pulsa('b') && !escudo) son.tono({ f: 150, dur: 0.08, tipo: 'triangle', vol: 0.04 });
        escudo = false; tSinEscudo += dt;
        if (tSinEscudo > 0.6) energia = Math.min(100, energia + CARGA_ESCUDO * dt);
        if (agotado && energia >= REARME) { agotado = false; son.tono({ f: 523, dur: 0.1, tipo: 'sine', vol: 0.04 }); }
      }
      // láser
      nave.cad -= dt;
      if (e.a && nave.cad <= 0) { nave.cad = CADENCIA; disparar(); }
    }

    function perderNave() {
      if (!nave.viva || nave.invul > 0) return;
      nave.viva = false; nave.tMuerte = 0; vidas--;
      escudo = false; mult = 1; cadena = 0; tCadena = 0; acum = 0; tAcum = 0;
      parts.emitir(nave.x, nave.y, OP_BOOM);
      onda(nave.x, nave.y, 150, 0.6, C.blanco, 4); onda(nave.x, nave.y, 90, 0.8, C.rosa, 2);
      for (let i = 0; i < 4; i++) { const o = trozos[i], a = [2.5, 3.8, 1.2, -0.2][i] + az.entre(-0.4, 0.4), v = az.entre(18, 42); o.x = nave.x; o.y = nave.y; o.vx = nave.vx * 0.3 + Math.cos(a) * v; o.vy = nave.vy * 0.3 + Math.sin(a) * v; o.a = 0; o.om = az.signo() * az.entre(2, 6); }
      // la onda expansiva despeja lo que haya cerca
      for (let i = rocas.n - 1; i >= 0; i--) { const r = rocas.a[i]; if (Math.hypot(r.x - nave.x, r.y - nave.y) < 52) { if (r.tipo === GRANDE) r.vx = Math.abs(r.vx) * 0.4; else romperRoca(i, true); } }
      orbes.vaciar();
      api.temblor(4, 0.45); api.destello(C.rosa, 0.2);
      son.ruido({ dur: 0.9, vol: 0.14, filtro: 1500, filtro2: 90, pan: pan(nave.x) }); son.tono({ f: 196, f2: 49, dur: 0.8, tipo: 'triangle', vol: 0.09 });
      if (vidas <= 0) { fase = 'final'; tFase = 0; decir('Te remolcamos a casa', 4, C.lila); consejo.t = -0.45; son.arpegio([64, 60, 57, 52], { paso: 0.2, dur: 0.5, tipo: 'sine', vol: 0.06, retardo: 0.4 }); }
    }

    function ponerNave(primera) {
      nave.x = -14; nave.y = primera ? 130 : limitar(nave.y, HUD + 30, H - 40); nave.vx = 90; nave.vy = 0; nave.ladeo = 0; nave.viva = true; nave.invul = primera ? 1.2 : 2.6; nave.entra = 0.8; nave.cad = 0; nave.boca = 0;
      nave.quieta = 0; nave.yQuieta = nave.y;
      energia = 100; escudo = false; agotado = false; tSinEscudo = 0; golpeEscudo = 0;
      if (!primera) letra(vidas === 1 ? 'Última nave' : 'Quedan ' + vidas + ' naves', 60, nave.y - 22, C.lila, 14, 1.5);
    }

    /* ---------- movimiento y choques */

    function mover(dt) {
      // rocas
      for (let i = rocas.n - 1; i >= 0; i--) {
        const r = rocas.a[i], m = r.r + 8;
        r.x += r.vx * dt; r.y += r.vy * dt; r.ang += r.om * dt;
        if (r.luz > 0) r.luz -= dt * 8;
        if (r.x < -m || r.y < HUD - m || r.y > H + m || r.x > W + 170) rocas.quita(i);
      }
      // cristales: sueltan el impulso y derivan; el imán de la nave los atrae
      for (let i = cristales.n - 1; i >= 0; i--) {
        const c = cristales.a[i];
        c.t += dt;
        if (nave.viva) {
          const dx = nave.x - c.x, dy = nave.y - c.y, d2 = dx * dx + dy * dy;
          if (d2 < 100) { recoger(c); cristales.quita(i); continue; }
          if (d2 < RADIO_IMAN * RADIO_IMAN) c.iman = true;
          if (c.iman) {
            const d = Math.sqrt(d2), v = 130 + 70 * Math.max(0, 1 - d / 60), k = Math.min(1, dt * 9);
            c.vx += (dx / d * v + nave.vx * 0.5 - c.vx) * k; c.vy += (dy / d * v + nave.vy * 0.5 - c.vy) * k;
          }
        } else c.iman = false;
        if (!c.iman) { const k = Math.min(1, dt * 1.9); c.vx += (c.dv - c.vx) * k; c.vy -= c.vy * k; }
        c.x += c.vx * dt; c.y += c.vy * dt;
        if (c.y < HUD + 6) { c.y = HUD + 6; c.vy = Math.abs(c.vy) * 0.5; } else if (c.y > H - 6) { c.y = H - 6; c.vy = -Math.abs(c.vy) * 0.5; }
        if (c.x > W - 5 && c.vx > 0) c.vx = -c.vx * 0.5;
        if (c.x < -10) cristales.quita(i);
      }
      // cometas
      for (let i = cometas.n - 1; i >= 0; i--) {
        const c = cometas.a[i];
        c.t += dt; c.x += c.vx * dt; c.y += c.vy * dt;
        OP_COLA.n = 2;
        parts.emitir(c.x - c.vx * 0.012, c.y - c.vy * 0.012, OP_COLA);
        if (c.x < -24 || c.y < HUD - 40 || c.y > H + 30) cometas.quita(i);
      }
      moverDrones(dt);
      moverMena(dt);
      // proyectiles
      for (let i = orbes.n - 1; i >= 0; i--) {
        const o = orbes.a[i];
        o.t += dt; o.x += o.vx * dt; o.y += o.vy * dt;
        if (o.x < -10 || o.x > W + 12 || o.y < HUD - 8 || o.y > H + 10) { orbes.quita(i); continue; }
        if (o.amigo) for (let j = drones.n - 1; j >= 0; j--) { const d = drones.a[j]; if (Math.hypot(d.x - o.x, d.y - o.y) < 10) { herirDron(j, 3); orbes.quita(i); break; } }
      }
      for (let i = pulsos.n - 1; i >= 0; i--) {
        const p = pulsos.a[i];
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.x > W + 8) { pulsos.quita(i); continue; }
        if (alcanza(p)) pulsos.quita(i);
      }
    }

    /** Choque de un pulso del láser con lo que haya delante. */
    function alcanza(p) {
      for (let j = rocas.n - 1; j >= 0; j--) {
        const r = rocas.a[j], dx = r.x - p.x, dy = r.y - p.y, q = r.r + 2.4;
        if (dx * dx + dy * dy < q * q) { chispas(p); herirRoca(j, 1, 3); return true; }
      }
      for (let j = drones.n - 1; j >= 0; j--) { const d = drones.a[j], dx = d.x - p.x, dy = d.y - p.y; if (dx * dx + dy * dy < 90) { chispas(p); herirDron(j, 1); return true; } }
      for (let j = cometas.n - 1; j >= 0; j--) { const c = cometas.a[j], dx = c.x - p.x, dy = c.y - p.y; if (dx * dx + dy * dy < 90) { chispas(p); if (--c.vida <= 0) romperCometa(j); return true; } }
      if (mena.v && mena.fase !== 2) {
        for (let j = 0; j < mena.n; j++) { const q = vetas[j]; if (q.vida > 0 && mena.fase === 1) { const dx = q.x - p.x, dy = q.y - p.y; if (dx * dx + dy * dy < 78) { chispas(p); golpearVeta(q, 1); return true; } } }
        const dx = p.x - mena.x, dy = p.y - mena.y, d2 = dx * dx + dy * dy;
        if (d2 < 2500 && Math.sqrt(d2) < radioMena(Math.atan2(dy, dx)) - 1) { chispas(p); if (tGolpe <= 0) { tGolpe = 0.06; son.ruido({ dur: 0.05, vol: 0.025, filtro: 700, pan: 0.4 }); } return true; }
      }
      return false;
    }
    const COL_CHISPA = COL_LASER.map(c => [c, C.blanco]);
    function chispas(p) { OP_CHISPA.colores = COL_CHISPA[p.n]; parts.emitir(p.x + 3, p.y, OP_CHISPA); }

    function moverDrones(dt) {
      for (let i = drones.n - 1; i >= 0; i--) {
        const d = drones.a[i];
        d.t += dt; d.tf -= dt;
        if (d.luz > 0) d.luz -= dt * 8;
        let xo = d.xo, visible = 0.16;
        if (d.fase === 0) {                        // acecha, casi invisible
          if (d.tf <= 0) {
            if (d.tiros >= 4 || !nave.viva && d.tiros > 1) { d.fase = 3; d.tf = 9; }
            else { d.fase = 1; d.tf = 0.75; son.tono({ f: 520, f2: 780, dur: 0.5, tipo: 'sine', vol: 0.03, pan: pan(d.x) }); }
          }
        } else if (d.fase === 1) {                 // se descubre y apunta
          visible = 1;
          if (d.tf <= 0) {
            d.fase = 2; d.tf = 0.7; d.tiros++;
            const a = Math.atan2(nave.y - d.y, nave.x - d.x), v = 74 * Math.min(1.5, factorVel()), n = sector > 4 ? 3 : 1;
            if (d.x > nave.x + 24) for (let k = 0; k < n; k++) nuevoOrbe(d.x - 9, d.y, a + (k - (n - 1) / 2) * 0.26, v);
            son.tono({ f: 700, f2: 300, dur: 0.16, tipo: 'sine', vol: 0.045, pan: pan(d.x) });
          }
        } else if (d.fase === 2) {                 // retrocede tras el disparo
          visible = 1; xo += 14;
          if (d.tf <= 0) { d.fase = 0; d.tf = az.entre(1.3, 2.2) * Math.max(0.6, ritmo()); d.yo = cercaDeNave(16); d.xo = az.entre(208, 290); }
        } else { xo = W + 60; }                    // se va
        d.alfa += (visible - d.alfa) * Math.min(1, dt * (visible > d.alfa ? 7 : 3));
        d.vx += ((xo - d.x) * 1.6 - d.vx) * Math.min(1, dt * 3); d.vy += ((d.yo + Math.sin(d.t * 1.7) * 9 - d.y) * 1.8 - d.vy) * Math.min(1, dt * 3);
        d.x += limitar(d.vx, -70, 80) * dt; d.y += limitar(d.vy, -70, 70) * dt;
        if (d.fase === 3 && d.x > W + 16) drones.quita(i);
      }
    }

    /** Lo que toca la nave o su escudo. */
    function choques() {
      if (!nave.viva) return;
      const x = nave.x, y = nave.y, R = escudo ? R_ESCUDO : R_NAVE;
      for (let i = rocas.n - 1; i >= 0; i--) {
        const r = rocas.a[i], dx = r.x - x, dy = r.y - y, q = r.r + R, d2 = dx * dx + dy * dy;
        if (d2 > q * q) continue;
        if (!escudo) { if (nave.invul <= 0) { perderNave(); return; } continue; }
        const d = Math.sqrt(d2) || 1, nx = dx / d, ny = dy / d;
        impactoEscudo(r.x, r.y, [9, 14, 20, 18][r.tipo]);
        if (r.tipo === CHICA || r.tipo === MEDIA) romperRoca(i);
        else {                                     // las grandes y las metálicas rebotan
          const vn = (r.vx - nave.vx) * nx + (r.vy - nave.vy) * ny;
          if (vn < 0) { r.vx -= 1.7 * vn * nx; r.vy -= 1.7 * vn * ny; }
          r.vx += nx * 30; r.vy += ny * 30; r.x = x + nx * (q + 1); r.y = y + ny * (q + 1); nave.vx -= nx * 60; nave.vy -= ny * 60;
          herirRoca(i, r.tipo === GRANDE ? 2 : 1, 0);
        }
        if (!escudo) return;
      }
      for (let i = cometas.n - 1; i >= 0; i--) {
        const c = cometas.a[i], dx = c.x - x, dy = c.y - y, q = 5.5 + R;
        if (dx * dx + dy * dy > q * q) continue;
        if (escudo) { impactoEscudo(c.x, c.y, 16); romperCometa(i); if (!escudo) return; } else if (nave.invul <= 0) { perderNave(); return; }
      }
      for (let i = drones.n - 1; i >= 0; i--) {
        const d = drones.a[i], dx = d.x - x, dy = d.y - y, q = 7 + R;
        if (dx * dx + dy * dy > q * q) continue;
        if (escudo) { impactoEscudo(d.x, d.y, 16); herirDron(i, 3); if (!escudo) return; } else if (nave.invul <= 0) { perderNave(); return; }
      }
      for (let i = orbes.n - 1; i >= 0; i--) {
        const o = orbes.a[i];
        if (o.amigo) continue;
        const dx = o.x - x, dy = o.y - y, q = 2.4 + R, d2 = dx * dx + dy * dy;
        if (d2 > q * q) continue;
        if (escudo) {                              // el plasma los devuelve
          const d = Math.sqrt(d2) || 1, nx = dx / d, ny = dy / d, vn = o.vx * nx + o.vy * ny;
          if (vn < 0) { o.vx -= 2 * vn * nx; o.vy -= 2 * vn * ny; }
          const v = Math.hypot(o.vx, o.vy) || 1; o.vx *= 170 / v; o.vy *= 170 / v; o.amigo = true; o.x = x + nx * (q + 1); o.y = y + ny * (q + 1);
          impactoEscudo(o.x, o.y, 5);
          if (!escudo) return;
        } else if (nave.invul <= 0) { perderNave(); return; }
      }
      if (mena.v && mena.fase !== 2) {
        const dx = x - mena.x, dy = y - mena.y, d = Math.hypot(dx, dy) || 1, q = radioMena(Math.atan2(dy, dx)) - 2 + R;
        if (d < q) {
          if (escudo) { nave.x = mena.x + dx / d * (q + 1); nave.y = limitar(mena.y + dy / d * (q + 1), HUD + 9, H - 9); nave.vx = dx / d * 170; nave.vy = dy / d * 170; impactoEscudo(mena.x, mena.y, 24); } else if (nave.invul <= 0) perderNave();
        }
      }
    }

    function efectos(dt) {
      parts.actualizar(dt);
      for (let i = lascas.n - 1; i >= 0; i--) { const o = lascas.a[i]; o.t += dt; o.x += o.vx * dt; o.y += o.vy * dt; o.vx *= 1 - 0.9 * dt; o.vy *= 1 - 0.9 * dt; o.ang += o.om * dt; if (o.t >= o.d) lascas.quita(i); }
      for (let i = ondas.n - 1; i >= 0; i--) { const o = ondas.a[i]; o.t += dt; o.r += o.v * dt * (1 - 0.6 * o.t / o.d); if (o.t >= o.d) ondas.quita(i); }
      for (let i = letras.n - 1; i >= 0; i--) { const o = letras.a[i], tope = techoLetras(o); o.t += dt; if (o.y > tope) o.y = Math.max(tope, o.y - 15 * dt * (1 - o.t / o.d)); if (o.t >= o.d) letras.quita(i); }
      if (banner.t < banner.d) banner.t += dt;
      if (consejo.t < consejo.d) consejo.t += dt;
      if (premio.t < premio.d) premio.t += dt;
      if (golpeEscudo > 0) golpeEscudo -= dt * 5;
      if (saltoMult > 0) saltoMult -= dt * 4;
      tGolpe -= dt; tRotura -= dt;
      if (tCadena > 0 && nave.viva) {
        tCadena -= dt;
        if (tCadena <= 0) { if (mult > 3) { letra('Cadena rota', nave.x, nave.y - 18, C.gris, 14, 0.8); son.arpegio([64, 59], { paso: 0.09, dur: 0.16, tipo: 'sine', vol: 0.04 }); } mult = 1; cadena = 0; tCadena = 0; }
      }
      if (tAcum > 0) { tAcum -= dt; if (tAcum <= 0) { if (acum >= 60 && nave.viva) letra('+' + acum, nave.x + 4, nave.y - 14, C.cian, 14, 0.7); acum = 0; } }
      cuenta.v = acum >= 20 && tAcum > 0 && nave.viva;
      if (cuenta.v) { cuenta.s = '+' + acum; cuenta.x = nave.x + 4; cuenta.y = limitar(nave.y - 32, techoLetras(cuenta) - 2, fondoLetras()); cuenta.v = !letras.n || api.relevar(cuenta, letras.a.slice(0, letras.n)); }
    }

    /* ---------- música: un colchón suave con arpegios, a base de tonos cortos (al pausar se calla sola) */

    const ACORDES = [[45, 57, 60, 64, 71], [41, 57, 60, 64, 69], [48, 55, 59, 64, 67], [43, 55, 59, 62, 69]];
    const PUNTEO = [1, 3, 2, 4, 3, 0, 2, 4, 1, 0, 3, 2, 4, 0, 3, 0];
    function musica(dt) {
      if (!son.activo) return;
      tPaso -= dt;
      if (tPaso > 0) return;
      const tenso = fase === 'mena' || fase === 'aviso';
      tPaso += tenso ? 0.3 : 0.4;
      if (tPaso < 0) tPaso = 0;
      const a = ACORDES[(paso16 >> 4) & 3], q = paso16 & 15;
      if (q === 0) {
        for (let i = 1; i < 5; i++) son.tono({ f: api.frecuencia(a[i]), dur: tenso ? 4.6 : 6.2, tipo: 'triangle', vol: 0.011, ataque: 1.6, pan: (i - 2.5) * 0.25 });
        son.tono({ f: api.frecuencia(a[0]), dur: 3, tipo: 'sine', vol: 0.05, ataque: 0.05 });
      } else if (q === 8) son.tono({ f: api.frecuencia(a[0]), dur: 2, tipo: 'sine', vol: 0.035, ataque: 0.05 });
      if (tenso && q % 2 === 0) son.tono({ f: api.frecuencia(a[0]), dur: 0.22, tipo: 'triangle', vol: 0.045 });
      const n = PUNTEO[q];
      if (n) son.tono({ f: api.frecuencia(a[n] + 12), dur: 0.5, tipo: 'sine', vol: 0.016, pan: (q % 4 - 1.5) * 0.3 });
      paso16++;
    }

    function simular(dt) {
      tj += dt;
      avance += dt * 34 * ritmoFondo;
      cieloX = Math.min(76, cieloX + dt * 0.24);
      if (nave.viva) controlar(dt);
      else {
        nave.tMuerte += dt;
        for (const o of trozos) { o.x += o.vx * dt; o.y += o.vy * dt; o.a += o.om * dt; }
        if (vidas > 0 && nave.tMuerte > 1.35) ponerNave(false);
        else if (vidas <= 0 && nave.tMuerte > 1.7 && !finEnviado) { finEnviado = true; api.fin(); }
      }
      director(dt);
      mover(dt);
      choques();
      efectos(dt);
      musica(dt);
    }

    /* ================================================================ dibujo */

    function dibujarCielo(g, x, y) { g.drawImage(cielo.c, -snap(4 + x), -snap(8 + y), CW, CH); }

    function dibujarFondo(g, av, t, alfa = 1) {
      for (const s of tit) { g.globalAlpha = alfa * (0.45 + 0.55 * Math.sin(t * 2 + s.f)); g.fillStyle = s.c; g.fillRect(snap(modulo(s.x - av * s.z, W)), s.y, s.s, s.s); }
      g.globalAlpha = 0.8 * alfa;
      for (let q = 0; q < 2; q++) {
        g.fillStyle = q ? '#6c5ba4' : '#4a3d78';
        g.beginPath();
        for (let i = q; i < NP; i += 2) { const s = polvo[i]; g.rect(snap(modulo(s.x - av * s.z, W + 20) - 10), snap(s.y), s.s, s.s); }
        g.fill();
      }
      g.globalAlpha = alfa;
      for (const s of medias) roca(g, LEJANAS, s.f, s.a + t * s.w, modulo(s.x - av * s.z, W + 40) - 20, s.y);
      g.globalAlpha = 1;
    }
    function dibujarPolvoCercano(g, av) {
      g.globalAlpha = 0.3; g.fillStyle = C.lila;
      g.beginPath();
      for (const s of vetasPolvo) g.rect(snap(modulo(s.x - av * s.z, W + 20) - 10), s.y, 1 + s.z, 0.5);
      g.fill(); g.globalAlpha = 1;
    }

    function dibujarNave(g, x, y, ladeo, t, empuje, alfa = 1) {
      const k = limitar(Math.round(ladeo), -2, 2), dy = k * 0.55;
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = alfa * 0.95;
      const f = empuje > 0.4 ? 3 : 0, i = f + (Math.floor(t * 22) % 3), j = f + (Math.floor(t * 22 + 1.5) % 3);
      poner(g, LLAMA[i], x - 18.6, y - 4.3 - dy); poner(g, LLAMA[j], x - 18.6, y + 4.3 - dy);
      g.globalAlpha = alfa * (0.34 + 0.08 * Math.sin(t * 5));
      g.drawImage(HALO_CABINA, x + 4 - 12, y - 2 - 12, 24, 24);
      g.globalCompositeOperation = 'source-over';
      g.globalAlpha = alfa;
      poner(g, NAVE[k + 2], x, y);
      g.globalAlpha = 1;
    }
    const HALO_CABINA = api.halo(C.cian, 12), HALO_VETA = api.halo(C.ambar, 15), HALO_OJO = api.halo(C.rosa, 9);

    function dibujarMena(g, t) {
      const m = mena;
      if (Math.abs(m.ang - m.angTex) > 0.011 || m.texPintada !== m.tex) {
        const q = giradaMena.g, p = LADO_MENA * E;
        q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, p, p); q.imageSmoothingEnabled = false;
        q.translate(p / 2, p / 2); q.rotate(m.ang); q.drawImage(texMena[m.tex], -p / 2, -p / 2);
        // la sombra no gira con la roca: el sol siempre queda arriba a la izquierda
        q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-atop'; q.drawImage(sombraMena.c, 0, 0); q.globalCompositeOperation = 'source-over';
        m.angTex = m.ang; m.texPintada = m.tex;
      }
      poner(g, giradaMena, m.x, m.y);
      if (m.luz > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5 * m.luz; poner(g, giradaMena, m.x, m.y); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      // el filón corre por dentro: hilos ámbar desde cada veta, que se encienden al romperla
      for (let q2 = 0; q2 < 2; q2++) {
        const rota = q2 === 1;
        g.strokeStyle = rota && m.fase === 2 ? C.blanco : C.ambar; g.lineWidth = rota ? (m.fase === 2 ? 1.5 : 1) : 0.7;
        g.globalAlpha = !rota ? 0.42 : m.fase === 2 ? 0.65 + 0.35 * Math.sin(t * 40) : 0.75 + 0.2 * Math.sin(t * 5);
        g.beginPath();
        for (let i = 0; i < m.n; i++) {
          const q = vetas[i];
          if ((q.vida <= 0) !== rota) continue;
          let a = q.a + m.ang, d = q.d - 3;
          g.moveTo(m.x + Math.cos(a) * d, m.y + Math.sin(a) * d);
          for (let k = 1; k < 5; k++) { d -= 6.5; a += (hash(i * 9 + k + m.tex * 31) - 0.5) * 0.8; g.lineTo(m.x + Math.cos(a) * d, m.y + Math.sin(a) * d); }
        }
        g.stroke();
      }
      g.globalAlpha = 1;
      for (let i = 0; i < m.n; i++) { const q = vetas[i]; poner(g, veta[q.vida > 0 ? 0 : 1], q.x, q.y); }
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < m.n; i++) {
        const q = vetas[i];
        if (q.vida <= 0) continue;
        g.globalAlpha = Math.min(1, 0.5 + 0.2 * Math.sin(t * 5 + i * 1.7) + 0.5 * Math.max(0, q.luz));
        g.drawImage(m.aviso ? HALO_LATIDO : HALO_VETA, q.x - 15, q.y - 15, 30, 30);
        if (q.luz > 0) { g.globalAlpha = q.luz; poner(g, veta[0], q.x, q.y); }
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
    const HALO_LATIDO = api.halo(C.rosa, 15);
    mena.angTex = 99; mena.texPintada = -1;

    function dibujarCristales(g) {
      const n = cristales.n;
      if (!n) return;
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) { const c = cristales.a[i]; poner(g, brilloCristal[c.rico], c.x, c.y); }
      g.globalCompositeOperation = 'source-over';
      for (let i = 0; i < n; i++) { const c = cristales.a[i]; poner(g, cristalSpr[c.rico][Math.floor(c.t * 9) & 7], c.x, c.y + Math.sin(c.t * 3) * 0.7); }
    }

    function dibujarAvisos(g) {
      for (let i = 0; i < avisos.n; i++) {
        const o = avisos.a[i];
        if (o.t > 1) continue;
        const v = Math.hypot(o.vx, o.vy), ux = o.vx / v, uy = o.vy / v, k = 1 - o.t;
        g.globalAlpha = 0.2 + 0.25 * k; g.strokeStyle = C.ambar; g.lineWidth = 1;
        g.setLineDash(RAYAS); g.lineDashOffset = -tj * 60;
        g.beginPath(); g.moveTo(o.ax + ux * 12, o.ay + uy * 12); g.lineTo(o.ax + ux * (30 + 190 * k), o.ay + uy * (30 + 190 * k)); g.stroke();
        g.setLineDash(SIN_RAYAS);
        g.globalAlpha = Math.sin(o.t * 26) > -0.3 ? 1 : 0.25;
        poner(g, aviso, o.ax, o.ay);
        g.globalAlpha = 1;
      }
    }
    const RAYAS = [3, 4], SIN_RAYAS = [];

    /* ---------- marcador */

    const T16 = { tam: 16, color: C.blanco, alinear: 'left' }, T14 = { tam: 14, color: C.blanco, alinear: 'left' }, T20 = { tam: 20, color: C.blanco, alinear: 'left' };
    const tx = (s, x, y, o, c, al = 'left') => { o.color = c; o.alinear = al; api.texto(s, x, y, o); };
    let cP = -1, sP = '', cR = -1, sR = '', cS = -1, sS = '';
    const MULTS = ['×1', '×1', '×2', '×3', '×4', '×5', '×6', '×7', '×8'];

    function barra(g, x, y, w, h, f, c) {
      g.fillStyle = 'rgba(58,45,102,0.8)'; g.fillRect(x, y, w, h);
      if (f > 0) { g.fillStyle = c; g.fillRect(x, y, Math.max(0.5, w * f), h); }
    }

    function dibujarHUD(g) {
      const p = api.puntos, r = Math.max(api.record, p);
      if (p !== cP) { cP = p; sP = api.formato(p); }
      if (r !== cR) { cR = r; sR = 'RÉCORD ' + api.formato(r); }
      if (sector !== cS) { cS = sector; sS = 'SECTOR ' + sector; }
      g.fillStyle = 'rgba(7,5,15,0.8)'; g.fillRect(-8, -8, W + 16, HUD + 8);
      g.fillStyle = 'rgba(181,155,255,0.35)'; g.fillRect(-8, HUD, W + 16, 0.5);
      tx(sP, 6, 0, T16, C.blanco);
      tx(sR, W / 2, 0, T16, C.ambar, 'center');
      if (vidas <= 5) for (let i = 0; i < vidas; i++) poner(g, iconoNave, W - 13 - i * 15, 9);
      else { poner(g, iconoNave, W - 38, 9); tx('×' + vidas, W - 6, 0, T16, C.lila, 'right'); }
      // cadena
      const cm = mult >= 8 ? C.ambar : mult >= 4 ? C.violeta : mult > 1 ? C.cian : C.gris;
      tx('CADENA', 6, 15, T14, C.gris);
      if (saltoMult > 0) tx(MULTS[mult], 53, 11, T20, C.blanco, 'center'); else tx(MULTS[mult], 53, 14, T16, cm, 'center');
      barra(g, 64, 20, 36, 4, tCadena > 0 ? tCadena / VENTANA : 0, cm);
      // recorrido del sector o resistencia de la mena madre
      if (mena.v) {
        tx('MENA', 118, 15, T14, C.ambar);
        barra(g, 144, 20, 56, 4, mena.vida / mena.vidaMax, mena.aviso ? C.rosa : C.ambar);
      } else {
        tx(sS, 112, 15, T14, C.lila);
        const f = fase === 'cinturon' ? Math.min(1, tSector / DURACION) : 1;
        g.fillStyle = 'rgba(143,132,184,0.5)'; g.fillRect(162, 21.5, 38, 1);
        g.fillStyle = C.cian; g.fillRect(162, 21.5, 38 * f, 1); g.fillRect(161 + 38 * f, 20, 2, 4);
        g.fillStyle = C.ambar; g.fillRect(200, 20, 4, 4);
      }
      // plasma
      tx('PLASMA', 216, 15, T14, agotado ? C.rosa : C.gris);
      const ce = agotado ? C.rosa : energia < 25 ? C.ambar : C.cian;
      barra(g, 254, 20, 60, 5, agotado && Math.sin(tj * 14) < 0 ? 0 : energia / 100, ce);
      g.fillStyle = 'rgba(7,5,15,0.7)'; for (let i = 1; i < 4; i++) g.fillRect(254 + i * 15, 20, 0.5, 5);
    }

    function dibujarLetras(g) {
      for (let i = 0; i < letras.n; i++) {
        const o = letras.a[i], u = o.t / o.d, ve = libre(o);
        if (ve > 0) api.texto(o.s, o.x, Math.round(o.y), { tam: o.tam, color: o.c, alinear: 'center', alfa: ve * (u < 0.6 ? 1 : (1 - u) / 0.4), sombra: true });
      }
      if (premio.t < premio.d) {
        const u = premio.t / premio.d, k = Math.min(1, premio.t / 0.18);
        api.texto(premio.s, 6 - 14 * (1 - k), HUD + 3, { tam: 16, color: premio.c, alfa: u < 0.75 ? k : (1 - u) / 0.25, sombra: true });
      }
    }
    const alfaBanner = () => (banner.t < banner.d ? limitar(Math.min(banner.t / 0.25, (banner.d - banner.t) / 0.45), 0, 1) : 0);
    /** Cuánto se ve un texto suelto: encima de las letras del banner, nada. */
    const libre = o => (o.y > 50 && o.y < 104 && Math.abs(o.x - W / 2) < 120 ? 1 - alfaBanner() : 1);
    /** Banner y consejos: van por detrás de la acción, así nunca tapan una roca ni la nave. */
    function dibujarCarteles(g) {
      if (consejo.t > 0 && consejo.t < consejo.d) {
        const a = Math.min(1, consejo.t / 0.2, (consejo.d - consejo.t) / 0.4), w = consejo.s.length * 5.6 + 16;
        g.globalAlpha = 0.6 * a; g.fillStyle = C.negro; g.fillRect(W / 2 - w / 2, 200, w, 16); g.globalAlpha = 1;
        api.texto(consejo.s, W / 2, 201, { tam: 14, color: consejo.c, alinear: 'center', alfa: a });
      }
      if (banner.t < banner.d) {
        const a = alfaBanner(), w = 200 * Math.min(1, banner.t / 0.3);
        g.globalAlpha = 0.5 * a; g.fillStyle = C.negro; g.fillRect(-8, 60, W + 16, 48);
        g.globalAlpha = 0.7 * a; g.fillStyle = banner.c; g.fillRect(W / 2 - w / 2, 60, w, 0.5); g.fillRect(W / 2 - w / 2, 107.5, w, 0.5); g.globalAlpha = 1;
        api.texto(banner.s, W / 2, 60, { tam: 30, color: banner.c, alinear: 'center', brillo: 0.7, alfa: a });
        api.texto(banner.s2, W / 2, 89, { tam: 16, color: C.lila, alinear: 'center', alfa: a });
      }
    }

    function dibujar(g) {
      dibujarCielo(g, cieloX, (nave.y - 130) * 0.035);
      dibujarFondo(g, avance, tj);
      dibujarPolvoCercano(g, avance);
      dibujarCarteles(g);
      dibujarCristales(g);
      if (mena.v) dibujarMena(g, tj);
      for (let i = 0; i < rocas.n; i++) {
        const r = rocas.a[i];
        if (r.x > W + 26) continue;
        roca(g, ATLAS[r.tipo], r.forma, r.ang, r.x, r.y);
        if (r.luz > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, r.luz); roca(g, ATLAS[r.tipo], r.forma, r.ang, r.x, r.y); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      }
      for (let i = 0; i < lascas.n; i++) { const o = lascas.a[i], k = 1 - o.t / o.d; g.globalAlpha = k > 0.4 ? 1 : k / 0.4; roca(g, LASCAS[o.a], o.f, o.ang, o.x, o.y); }
      g.globalAlpha = 1;
      for (let i = 0; i < drones.n; i++) {
        const d = drones.a[i];
        if (d.alfa < 0.9) { g.globalAlpha = 0.28 + 0.16 * Math.sin(tj * 9 + i * 2); poner(g, dronSpr[1], d.x, d.y); }
        g.globalAlpha = d.alfa; poner(g, dronSpr[0], d.x, d.y);
        g.globalCompositeOperation = 'lighter';
        if (d.fase === 1) { g.globalAlpha = Math.min(1, 1 - d.tf / 0.75 + 0.2); g.drawImage(HALO_OJO, d.x - 13, d.y - 9, 18, 18); }
        if (d.luz > 0) { g.globalAlpha = Math.min(1, d.luz); poner(g, dronSpr[0], d.x, d.y); }
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      }
      g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < cometas.n; i++) {
        const c = cometas.a[i];
        for (let k = 11; k > 0; k--) { g.globalAlpha = 0.95 - k * 0.075; poner(g, k > 4 ? estelaFina : estela, c.x - c.vx * k * 0.03, c.y - c.vy * k * 0.03); }
        g.globalAlpha = 1; poner(g, cabezaCometa, c.x, c.y);
      }
      for (let i = 0; i < pulsos.n; i++) { const p = pulsos.a[i]; poner(g, LASER[p.n], p.x, p.y); }
      for (let i = 0; i < orbes.n; i++) { const o = orbes.a[i]; g.globalAlpha = 0.85 + 0.15 * Math.sin(o.t * 14); poner(g, orbe[o.amigo ? 1 : 0], o.x, o.y); }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';

      if (nave.viva) {
        const parpadeo = nave.invul > 0 && !escudo && Math.sin(tj * 32) < -0.2;
        dibujarNave(g, nave.x, nave.y, nave.ladeo, tj, nave.vx / VEL_NAVE, parpadeo ? 0.35 : 1);
        g.globalCompositeOperation = 'lighter';
        if (nave.boca > 0) { g.globalAlpha = Math.min(1, nave.boca); poner(g, fogonazo, nave.x + 12, nave.y + 0.6); }
        if (escudo) { g.globalAlpha = Math.min(1, 0.72 + 0.1 * Math.sin(tj * 20) + 0.3 * Math.max(0, golpeEscudo)) * (energia < 20 && Math.sin(tj * 30) < 0 ? 0.5 : 1); poner(g, burbuja, nave.x, nave.y); }
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
        // bajo la nave, lo que le queda a la cadena
        if (tCadena > 0 && mult > 1) {
          const x = snap(nave.x - 9), y = snap(nave.y + (escudo ? 19 : 10.5));
          g.globalAlpha = 0.55; g.fillStyle = C.borde; g.fillRect(x, y, 18, 1);
          g.globalAlpha = 0.95; g.fillStyle = mult >= 8 ? C.ambar : mult >= 4 ? C.violeta : C.cian; g.fillRect(x, y, snap(18 * tCadena / VENTANA), 1);
          g.globalAlpha = 1;
        }
      } else if (nave.tMuerte < 1.7) {
        g.globalAlpha = Math.min(1, (1.7 - nave.tMuerte) / 0.7);
        for (let i = 0; i < 4; i++) { const o = trozos[i]; poner(g, TROZOS[i][modulo(Math.round(o.a / TAU * 12), 12)], o.x, o.y); }
        g.globalAlpha = 1;
      }

      parts.dibujar(g);
      if (ondas.n) {
        g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < ondas.n; i++) { const o = ondas.a[i], k = 1 - o.t / o.d; g.globalAlpha = 0.7 * k; g.strokeStyle = o.c; g.lineWidth = 0.5 + 1.8 * k; g.beginPath(); g.arc(o.x, o.y, Math.max(0.5, o.r), 0, TAU); g.stroke(); }
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      }
      dibujarAvisos(g);
      if (cuenta.v && libre(cuenta) > 0) api.texto(cuenta.s, cuenta.x, cuenta.y, { tam: 14, color: mult >= 8 ? C.ambar : C.cian, alinear: 'center', alfa: libre(cuenta), sombra: true });
      dibujarLetras(g);
      dibujarHUD(g);
    }

    /* ================================================================ piloto automático */

    const Q = { left: false, right: false, up: false, down: false, a: false, b: false };
    const pil = { t: 0, ix: 0, iy: 0, esc: 0, a: false };
    const MAXA = 110, AX = new Float32Array(MAXA), AY = new Float32Array(MAXA), AVX = new Float32Array(MAXA), AVY = new Float32Array(MAXA), AR = new Float32Array(MAXA), AT = new Float32Array(MAXA);
    const TS = [0.07, 0.16, 0.27, 0.4, 0.56, 0.75, 0.98];
    let nA = 0, tChoque = 9;
    const amenaza = (x, y, vx, vy, r, t0) => { if (nA < MAXA) { AX[nA] = x; AY[nA] = y; AVX[nA] = vx; AVY[nA] = vy; AR[nA] = r + R_NAVE; AT[nA++] = t0; } };

    /** Coste de moverse en la dirección (ix, iy) teniendo en (ox, oy) el objetivo. Deja en tChoque el primer golpe previsto. */
    function coste(ix, iy, ox, oy, peso) {
      const v = VEL_NAVE * (ix && iy ? 0.76 : 1);
      let c = 0, x = 0, y = 0;
      tChoque = 9;
      for (let k = 0; k < TS.length; k++) {
        const t = TS[k], te = Math.max(0, t - 0.045);
        x = limitar(nave.x + ix * v * te + nave.vx * 0.045, 14, W - 14); y = limitar(nave.y + iy * v * te + nave.vy * 0.045, HUD + 9, H - 9);
        for (let i = 0; i < nA; i++) {
          if (t < AT[i]) continue;
          const q = t - AT[i], dx = x - AX[i] - AVX[i] * q, dy = y - AY[i] - AVY[i] * q, m = AR[i] + 13, d2 = dx * dx + dy * dy;
          if (d2 > m * m) continue;
          const d = Math.sqrt(d2) - AR[i];
          if (d < 0.5) { c += 900 * (1.3 - t); if (t < tChoque) tChoque = t; } else c += (13 - d) * (13 - d) * 0.55 * (1.25 - t);
        }
        if (k === 3) c += peso * Math.hypot(x - ox, y - oy);
      }
      if (x > 215) c += (x - 215) * 0.5;
      if (y < HUD + 24) c += (HUD + 24 - y) * 0.7; else if (y > H - 26) c += (y - H + 26) * 0.7;
      return c;
    }

    function pensar() {
      nA = 0;
      for (let i = 0; i < rocas.n; i++) { const r = rocas.a[i]; amenaza(r.x, r.y, r.vx, r.vy, r.r, 0); }
      for (let i = 0; i < cometas.n; i++) { const c = cometas.a[i]; amenaza(c.x, c.y, c.vx, c.vy, 6, 0); }
      for (let i = 0; i < avisos.n; i++) { const c = avisos.a[i]; if (c.t < 1) amenaza(c.x, c.y, c.vx, c.vy, 8, c.t); }
      for (let i = 0; i < drones.n; i++) { const d = drones.a[i]; amenaza(d.x, d.y, d.vx, d.vy, 8, 0); }
      for (let i = 0; i < orbes.n; i++) { const o = orbes.a[i]; if (!o.amigo) amenaza(o.x, o.y, o.vx, o.vy, 3.5, 0); }
      if (mena.v) amenaza(mena.x, mena.y, 0, 0, 44, 0);

      let ox = 82, oy = 134, peso = 0.35, mejor = 0;
      // cristales: el que antes se alcance (y con más prisa si la cadena se acaba)
      for (let i = 0; i < cristales.n; i++) {
        const c = cristales.a[i], t = Math.min(2.2, Math.hypot(c.x - nave.x, c.y - nave.y) / 150), x = c.x + c.dv * t, y = c.y;
        if (x < 10 || x > 262) continue;
        const v = (c.rico ? 2.2 : 1) * (tCadena > 0 && t < tCadena ? 1.5 : 1) / (0.35 + t);
        if (v > mejor) { mejor = v; ox = x; oy = y; peso = 1.1; }
      }
      // algo a lo que disparar
      if (mejor < 0.75) {
        let m = 1e9;
        if (mena.v && mena.fase === 1) {
          for (let i = 0; i < mena.n; i++) {
            const q = vetas[i];
            if (q.vida <= 0) continue;
            const a = q.a + mena.ang + mena.om * 0.5, x = mena.x + Math.cos(a) * q.d, y = mena.y + Math.sin(a) * q.d;
            if (x > mena.x - 8) continue;
            const k = Math.abs(y - nave.y) + (x - mena.x) * 0.4;
            if (k < m) { m = k; oy = y; ox = 96; peso = 1; }
          }
        } else {
          const mira = (x, y, vx, vy, w) => {
            const dx = x - nave.x;
            if (dx < 26 || x > W + 6) return;
            const t = dx / VEL_LASER, k = Math.abs(y + vy * t - nave.y) + dx * 0.16 - w;
            if (k < m) { m = k; oy = y + vy * t; ox = limitar(x - 120, 60, 120); peso = 0.9; }
          };
          for (let i = 0; i < rocas.n; i++) { const r = rocas.a[i]; mira(r.x, r.y, r.vx, r.vy, r.tipo === METAL ? -10 : 0); }
          for (let i = 0; i < drones.n; i++) { const d = drones.a[i]; mira(d.x, d.y, d.vx, d.vy, d.alfa > 0.5 ? 30 : 0); }
        }
      }
      let mc = 1e9, bx = 0, by = 0, bt = 9;
      for (let ix = -1; ix < 2; ix++) for (let iy = -1; iy < 2; iy++) {
        const c = coste(ix, iy, ox, oy, peso) - (ix === pil.ix && iy === pil.iy ? 2.5 : 0) + (ix || iy ? 0.6 : 0);
        if (c < mc) { mc = c; bx = ix; by = iy; bt = tChoque; }
      }
      pil.ix = bx; pil.iy = by;
      if (bt <= 0.17 && energia > 9 && !agotado) pil.esc = 0.3;
      // ¿hay algo en línea?
      pil.a = false;
      const linea = (x, y, r) => { if (x > nave.x + 8 && x < W + 4 && Math.abs(y - nave.y) < r) pil.a = true; };
      for (let i = 0; i < rocas.n; i++) { const r = rocas.a[i]; linea(r.x, r.y + r.vy * (r.x - nave.x) / VEL_LASER, r.r + 7); }
      for (let i = 0; i < drones.n; i++) linea(drones.a[i].x, drones.a[i].y, 13);
      for (let i = 0; i < cometas.n; i++) linea(cometas.a[i].x, cometas.a[i].y, 16);
      if (mena.v) linea(mena.x - 20, mena.y, 46);
    }

    function piloto(dt) {
      if (!nave.viva) { Q.left = Q.right = Q.up = Q.down = Q.a = Q.b = false; pil.t = 0; return Q; }
      pil.t -= dt;
      if (pil.t <= 0) { pil.t = 0.05; pensar(); }
      if (pil.esc > 0) pil.esc -= dt;
      Q.left = pil.ix < 0; Q.right = pil.ix > 0; Q.up = pil.iy < 0; Q.down = pil.iy > 0; Q.a = pil.a; Q.b = pil.esc > 0;
      return Q;
    }

    /* ================================================================ título */

    // Izaro, algo más apagado bajo los textos de abajo
    const veloTitulo = api.g.createLinearGradient(0, 160, 0, 226);
    veloTitulo.addColorStop(0, 'rgba(7,5,15,0)'); veloTitulo.addColorStop(1, 'rgba(7,5,15,0.7)');

    /** Escena en bucle, función solo de t: un trozo de roca, tres pulsos, tres cristales a bordo. */
    function escenaTitulo(g, t) {
      const T = t % 9, Y = 173, nx = 62 + 5 * Math.sin(t * 0.5), ny = Y + 1.5 * Math.sin(t * 1.3), R0 = 338, V = 42, T0 = 3.5;
      const xr = R0 - V * T, choque = i => T0 + i * CADENCIA + (R0 - V * (T0 + i * CADENCIA) - nx - 24) / (VEL_LASER + V);
      const fin = choque(2), xf = R0 - V * fin, tau = T - fin;
      if (tau < 0) {
        roca(g, ATLAS[MEDIA], 1, t * 0.8, xr, Y);
        g.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 3; i++) {
          const d = T - T0 - i * CADENCIA;
          if (d < 0) continue;
          if (d < 0.06) poner(g, fogonazo, nx + 12, ny + 0.6);
          if (T < choque(i)) poner(g, LASER[0], nx + 12 + d * VEL_LASER, ny + 0.6);
          else if (T - choque(i) < 0.12) { g.globalAlpha = 1 - (T - choque(i)) / 0.12; roca(g, ATLAS[MEDIA], 1, t * 0.8, xr, Y); g.globalAlpha = 1; }
        }
        g.globalCompositeOperation = 'source-over';
      } else {
        if (tau < 0.9) for (let i = 0; i < 9; i++) {
          const a = hash(i * 3.1) * TAU, d = (18 + 34 * hash(i * 7.7)) * (1 - Math.exp(-tau * 3));
          g.globalAlpha = 1 - tau / 0.9;
          roca(g, LASCAS[0], i % 3, tau * 7 + i, xf - 24 * tau + Math.cos(a) * d, Y + Math.sin(a) * d * 0.55);
        }
        g.globalAlpha = 1;
        for (let i = 0; i < 3; i++) {
          const dur = 1.9 + i * 0.32, u = tau / dur, a = i * 2.1 + 0.5, ve = i < 2 ? 0.32 : 0.7;   // `ve`: hasta que sale el siguiente
          if (u < 1) {
            const e = u * u * u, s = 1 - Math.exp(-tau * 3), x = xf - 14 * tau + Math.cos(a) * 15 * s, y = Y + Math.sin(a) * 9 * s;
            const cx = x + (nx + 4 - x) * e, cy = y + (ny - y) * e;
            g.globalCompositeOperation = 'lighter'; poner(g, brilloCristal[0], cx, cy); g.globalCompositeOperation = 'source-over';
            poner(g, cristalSpr[0][Math.floor(t * 9 + i * 3) & 7], cx, cy);
          } else if (tau - dur < ve) api.texto(MULTS[i + 1], nx + 2, Y + 14 - (tau - dur) * 8, { tam: 14, color: C.cian, alinear: 'center', alfa: 1 - (tau - dur) / ve });
        }
      }
      dibujarNave(g, nx, ny, Math.cos(t * 1.3) * 0.7, t, 0.6);
    }

    /* ================================================================ ganchos */

    return {
      iniciar() {
        for (const p of [rocas, pulsos, orbes, cristales, cometas, avisos, drones, lascas, ondas, letras, cola]) p.vaciar();
        parts.vaciar();
        vidas = 3; proxVida = VIDA_EXTRA; sector = 1; fase = 'cinturon'; tFase = 0; tSector = 0; tEvento = 0; tj = 0; guion = 0; ultimoEvento = '';
        mult = 1; cadena = 0; tCadena = 0; acum = 0; tAcum = 0; cuenta.v = false; saltoMult = 0; avance = 0; ritmoFondo = 1; cieloX = 0; finEnviado = false; tGolpe = tRotura = tCruce = 0; paso16 = 0; tPaso = 0.3;
        mena.v = false; mena.aviso = 0; banner.t = banner.d = 0; consejo.t = consejo.d = 0; premio.t = premio.d = 0;
        for (const k in vistos) delete vistos[k];
        pil.t = 0; pil.ix = pil.iy = 0; pil.esc = 0; pil.a = false;
        tintarCielo(0);
        ponerNave(true);
        if (api.demo) prepararDemo(demos++);
        else {
          mostrarBanner('SECTOR 1', SECTORES[0].nombre, C.cian, 2.4);
          son.arpegio([64, 67, 71, 76], { paso: 0.12, dur: 0.4, tipo: 'sine', vol: 0.06 });
          if (partidas++ > 1) vistos.basico = true;
        }
      },
      actualizar(dt) {
        const n = dt > 0.026 ? 2 : 1;
        for (let i = 0; i < n; i++) simular(dt / n);
        if (!vistos.basico) {
          if (tj > 2.8 && !vistos.a) unaVez('a', 'Mantén A para disparar el láser', 3);
          else if (tj > 7 && !vistos.c) unaVez('c', 'Recoge cristales seguidos: puntúan más', 3.4, C.cian);
          else if (tj > 12.5 && !vistos.b) unaVez('b', 'B levanta el escudo de plasma', 3.2);
        }
      },
      dibujar,
      piloto,
      fondo(g, t) {
        dibujarCielo(g, 30 + 30 * Math.sin(t * 0.02), 0);
        dibujarFondo(g, t * 34, t);
        dibujarPolvoCercano(g, t * 34);
        g.fillStyle = veloTitulo; g.fillRect(0, 160, W, H - 160);
        roca(g, ATLAS[GRANDE], 1, t * 0.35, 350 - modulo(t * 11 + 150, 420), 20);
        roca(g, ATLAS[CHICA], 2, -t * 0.9, 330 - modulo(t * 19, 380), 104);
        escenaTitulo(g, t);
      },
      pausar() {},
      reanudar() {},
      terminar() {},
      destruir() {},

      // ayudas para las pruebas
      _estado() { return { fase, sector, tSector, vidas, mult, cadena, energia, tj, rocas: rocas.n, cristales: cristales.n, pulsos: pulsos.n, orbes: orbes.n, drones: drones.n, cometas: cometas.n, lascas: lascas.n, ondas: ondas.n, letras: letras.n, cola: cola.n, parts: parts.cuantas, mena: mena.v ? mena.fase : -1, menaVida: mena.vida, viva: nave.viva, x: nave.x, y: nave.y }; },
      _sector(n, t = 0) { empezarSector(n); tSector = t; tEvento = 0.5; },
      _suceso(k) { SUCESOS[k](factorVel()); },
      _ultimaNave() { vidas = 1; nave.invul = 0; perderNave(); },
    };

    /** Cada demostración arranca en un momento distinto del viaje, con el cinturón ya en marcha. */
    function prepararDemo(k) {
      const caso = k % 3;
      nave.x = 60; nave.entra = 0; nave.vx = 0;
      vistos.basico = true;
      if (caso === 0) { guion = -1; tSector = 15; tEvento = 0.4; nuevaRoca(GRANDE, 262, 118, -30, 2); nuevaRoca(MEDIA, 214, 172, -44, -3); nuevaRoca(CHICA, 176, 92, -46, 4); for (let i = 0; i < 6; i++) nuevoCristal(120 + i * 15, 142 + Math.sin(i * 0.7) * 14, -44, 0, -44, 0); } else if (caso === 1) { empezarSector(2); banner.d = 0; tSector = DURACION - 5; tEvento = 0.3; nuevaRoca(METAL, 240, 120, -52, 0); nuevaRoca(MEDIA, 280, 170, -48, 0); } else { empezarSector(4); banner.d = 0; tSector = 12; tEvento = 0.5; nuevoDron(); nuevaRoca(GRANDE, 270, 150, -36, 0); }
    }
  },
};

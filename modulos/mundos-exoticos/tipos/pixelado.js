// pixelado.js · «Mundo pixelado» · equipo F (mundos de juego y arte)
// Planeta de vóxeles de verdad: una esfera cubificada donde cada casilla es una columna de bloques con
// terrazas, caras planas, oclusión en las esquinas y sombras arrojadas (se marcha sobre un mapa de alturas).
// Todo se pinta con una paleta de 16 colores en rampas de cuatro tonos y tramado Bayer; la noche es un
// cambio de paleta. El agua, las nubes, las monedas y los bichos se mueven a saltos, a pocos fotogramas.
// Variantes: Aventura, Cripta de antorchas, Noche de neón, Desierto de cartucho y Último nivel (helado).
// Lunas propias en vóxeles (lunas [0, 0]): luna cúbica, corazón, estrella, cartucho o sol de neón.

/* ---------------- utilidades deterministas (sin Math.random) ---------------- */
function pxRng(seed) {
  let a = seed >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.range = (x, y) => x + (y - x) * r();
  r.int = (x, y) => Math.floor(x + (y - x + 1) * r());
  r.pick = (arr) => arr[Math.floor(r() * arr.length)];
  r.chance = (p) => r() < p;
  r.sign = () => (r() < 0.5 ? -1 : 1);
  r.dir = () => { const u = r() * 2 - 1, t = r() * Math.PI * 2, s = Math.sqrt(1 - u * u); return [s * Math.cos(t), u, s * Math.sin(t)]; };
  return r;
}
function pxHash(a, b, c, s) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x1b873593) ^ Math.imul(s | 0, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  h ^= h >>> 15;
  return (h >>> 0) / 4294967296;
}
function pxRuido(x, y, z, s) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const fx = x - xi, fy = y - yi, fz = z - zi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz);
  const h = (i, j, k) => pxHash(xi + i, yi + j, zi + k, s);
  const L = (p, q, t) => p + (q - p) * t;
  return L(L(L(h(0, 0, 0), h(1, 0, 0), u), L(h(0, 1, 0), h(1, 1, 0), u), v),
    L(L(h(0, 0, 1), h(1, 0, 1), u), L(h(0, 1, 1), h(1, 1, 1), u), v), w);
}
function pxFbm(p, f, s, oct) {
  let x = p[0] * f + 11.3, y = p[1] * f + 5.7, z = p[2] * f + 2.9, a = 0.5, t = 0, n = 0;
  for (let i = 0; i < oct; i++) {
    t += a * pxRuido(x, y, z, s + i * 131); n += a;
    x = x * 2.03 + 1.7; y = y * 2.03 + 9.2; z = z * 2.03 + 4.1; a *= 0.5;
  }
  return t / n;
}
const pxDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const pxCruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const pxNorm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const pxPaso = (x, a, b) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const pxCuantil = (arr, q) => { const s = Float32Array.from(arr).sort(); return s[Math.max(0, Math.min(s.length - 1, Math.floor(q * s.length)))]; };

/* ---------------- rejilla: esfera cubificada de 6·N·N casillas ---------------- */
// caras: 0 +X, 1 −X, 2 +Y, 3 −Y, 4 +Z, 5 −Z. (e1, e2, centro) es siempre una base a derechas.
const PX_CARA = [(u, v) => [1, v, -u], (u, v) => [-1, v, u], (u, v) => [u, 1, -v], (u, v) => [u, -1, v], (u, v) => [u, v, 1], (u, v) => [-u, v, -1]];
const PX_INV = [(p) => [-p[2], p[1]], (p) => [p[2], p[1]], (p) => [p[0], -p[2]], (p) => [p[0], p[2]], (p) => [p[0], p[1]], (p) => [-p[0], p[1]]];
function* pxRejilla(N) {
  const NC = 6 * N * N, W = (s) => (s >= 1 ? 1 : s <= -1 ? -1 : Math.tan(s * Math.PI / 4));
  const wc = Array.from({ length: N }, (_, i) => W(-1 + (2 * i + 1) / N)), we = Array.from({ length: N + 1 }, (_, i) => W(-1 + 2 * i / N));
  const cen = new Array(NC), esq = new Array(6 * (N + 1) * (N + 1)), vec = new Int32Array(NC * 4);
  const id = (f, i, j) => (f * N + j) * N + i;
  for (let f = 0; f < 6; f++) {
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) esq[(f * (N + 1) + j) * (N + 1) + i] = pxNorm(PX_CARA[f](we[i], we[j]));
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) cen[id(f, i, j)] = pxNorm(PX_CARA[f](wc[i], wc[j]));
    if (f & 1) yield 'rejilla';
  }
  const idx = (w) => (w > 1 - 1e-7 ? N - 1 : w < -1 + 1e-7 ? 0 : Math.max(0, Math.min(N - 1, Math.round((Math.atan(w) * 4 / Math.PI + 1) * N / 2 - 0.5))));
  const cruza = (f, i, j, k) => { // casilla al otro lado de la arista k (0 −u, 1 +u, 2 −v, 3 +v) de una cara
    const p = PX_CARA[f](k === 0 ? -1 : k === 1 ? 1 : wc[i], k === 2 ? -1 : k === 3 ? 1 : wc[j]);
    let a = -1;
    for (let q = 0; q < 3; q++) if (q !== f >> 1 && Math.abs(p[q]) > 1 - 1e-7) a = q;
    const g = a * 2 + (p[a] > 0 ? 0 : 1), [u, v] = PX_INV[g](p);
    return id(g, idx(u), idx(v));
  };
  for (let f = 0; f < 6; f++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const c = id(f, i, j) * 4;
    vec[c] = i > 0 ? id(f, i - 1, j) : cruza(f, i, j, 0);
    vec[c + 1] = i < N - 1 ? id(f, i + 1, j) : cruza(f, i, j, 1);
    vec[c + 2] = j > 0 ? id(f, i, j - 1) : cruza(f, i, j, 2);
    vec[c + 3] = j < N - 1 ? id(f, i, j + 1) : cruza(f, i, j, 3);
    if ((c & 16383) === 16380) yield 'rejilla';
  }
  // esquinas de cada casilla en orden (u0v0, u1v0, u1v1, u0v1)
  const esqDe = (c, q) => { const f = Math.floor(c / (N * N)), r = c - f * N * N, i = r % N, j = (r - i) / N; const di = q === 1 || q === 2 ? 1 : 0, dj = q >= 2 ? 1 : 0; return esq[(f * (N + 1) + j + dj) * (N + 1) + i + di]; };
  // diagonal: casilla común a los vecinos a y b que no es c (−1 en los vértices del cubo)
  const diag = (c, a, b) => { for (let x = 0; x < 4; x++) { const n = vec[a * 4 + x]; if (n !== c && n !== b) for (let y = 0; y < 4; y++) if (vec[b * 4 + y] === n) return n; } return -1; };
  const celda = (p) => { // casilla que contiene la dirección p
    const ax = Math.abs(p[0]), ay = Math.abs(p[1]), az = Math.abs(p[2]);
    const a = ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2, f = a * 2 + (p[a] > 0 ? 0 : 1), m = Math.abs(p[a]);
    const [u, v] = PX_INV[f]([p[0] / m, p[1] / m, p[2] / m]);
    const g = (w) => Math.max(0, Math.min(N - 1, Math.floor((Math.atan(w) * 4 / Math.PI + 1) * N / 2)));
    return id(f, g(u), g(v));
  };
  const ij = (c) => { const f = Math.floor(c / (N * N)), r = c - f * N * N; return [f, r % N, Math.floor(r / N)]; };
  const par = (c) => { const [f, i, j] = ij(c); return (f + i + j) & 1; };
  return { N, NC, cen, vec, esqDe, diag, celda, ij, id, par };
}

/* ---------------- materiales y paletas de 16 colores ---------------- */
// Cada material es una rampa de 4 tonos (sombra, medio, luz, brillo) que apunta a la paleta de 16.
// Ranuras: 0 tinta · 1 sombra fría · 2-4 roca · 5-6 tierra · 7-9 planta · 10-12 agua · 13 acento · 14 oro · 15 blanco
const PXM = {
  AGUA: 0, HIERBA: 1, TIERRA: 2, ROCA: 3, NIEVE: 4, ARENA: 5, LAVA: 6, CAMINO: 7, HOJA: 8, TRONCO: 9, MURO: 10, TEJADO: 11,
  VENTANA: 12, NUBE: 13, ORO: 14, NEON: 15, MADERA: 16, FLOR: 17, OSCURO: 18, HIELO: 19, FLORES: 20, LOSA: 21, MUSGO: 22,
  LLAMA: 23, PISO: 24, BLANCO: 25, LUNA: 26, ESTRATO: 27, HOJA2: 28, NEON2: 29, BARRA: 30, SETA: 31,
};
const PX_RAMPAS = [
  [10, 11, 11, 12], [1, 7, 8, 9], [1, 5, 5, 6], [1, 2, 3, 4], [3, 4, 15, 15], [5, 6, 14, 15], [10, 11, 12, 15], [2, 5, 6, 4],
  [0, 7, 7, 8], [0, 1, 5, 6], [2, 3, 4, 15], [1, 13, 13, 14], [0, 1, 11, 12], [11, 4, 15, 15], [5, 6, 14, 15], [13, 13, 13, 15],
  [1, 5, 6, 14], [1, 13, 13, 15], [0, 0, 1, 2], [10, 11, 12, 15], [1, 7, 8, 9], [0, 1, 2, 3], [1, 7, 8, 9], [13, 14, 14, 15],
  [0, 1, 2, 3], [3, 4, 15, 15], [2, 3, 4, 15], [2, 5, 6, 14], [1, 7, 8, 9], [12, 12, 12, 15], [8, 14, 13, 15], [1, 13, 13, 15],
];
const PX_H = (s) => s.split(' ').map((x) => parseInt(x, 16));
const PX_PAL = {
  Aventura: [
    { n: 'pradera clásica', w: 3, c: PX_H('1b1730 2b3566 5a4a66 8d8094 cfc4c6 7c4632 cf8b50 1c7558 47ab48 a6dd4c 1c49a4 3a8ae0 93dcf6 e84f4c ffd04a fff8e6'), atmo: 0x86c8ff, warm: 0xff9a62, noche: [0.13, 0.17, 0.4] },
    { n: 'pradera lavanda', w: 2, c: PX_H('1a1030 38276a 594384 8f78ba d2bdec 6c386e c87db0 523a9c 9560d6 da9ef6 1d3c98 4a7de4 92f0ea ff6aa6 ffd76a fff4ff'), atmo: 0xc79cff, warm: 0xff7fb0, noche: [0.19, 0.15, 0.42] },
    { n: 'otoño de cartucho', w: 2, c: PX_H('1f1426 3f2c56 5f4852 967f78 d8c6a8 70372e c27843 9c3a28 e07527 f8c048 1c5678 3a98a8 a2e4d2 c62c48 ffe07a fff6e0'), atmo: 0xffc48a, warm: 0xff7a4a, noche: [0.18, 0.14, 0.36] },
    { n: 'cuatro tonos de portátil', w: 1, mono: 1, c: PX_H('1b2a2c 1b2a2c 1b2a2c 47694e 94ae60 47694e 94ae60 47694e 94ae60 e2eaa6 1b2a2c 47694e 94ae60 47694e e2eaa6 e2eaa6'), atmo: 0xb8d088, warm: 0x94ae60, noche: [0.2, 0.3, 0.22] },
  ],
  Cripta: [
    { n: 'cripta violeta', w: 3, c: PX_H('0f0a1c 241a40 3f3064 68568f a594c6 4a2e45 8e5c60 28564f 4c9668 a2e27c 7a1ea2 d23ee2 ffa2f2 e8486a ffc04a fff0d8'), atmo: 0xa070ff, warm: 0xff7a9a, noche: [0.17, 0.13, 0.36] },
    { n: 'cripta de piedra', w: 2, c: PX_H('0e0d15 28253c 484552 7b766f bab09a 5c3a2c a46b44 38583a 68984a bada6c a0260e f0621c ffd062 d83838 ffbe3e fff4dc'), atmo: 0xffa066, warm: 0xff7a3a, noche: [0.15, 0.14, 0.3] },
    { n: 'cripta de musgo', w: 2, c: PX_H('07131a 143042 245259 4c8883 a0ccac 3e3a3c 8c7a58 1d684a 4cae60 b2f272 0e688c 20c2c2 b4fff2 f06e58 ffd050 f4ffe8'), atmo: 0x70e0c0, warm: 0xffa070, noche: [0.1, 0.2, 0.28] },
  ],
  'Noche de neón': [
    { n: 'magenta y cian', w: 3, c: PX_H('0a0520 1a0e42 2d1968 4e2c98 8c56da 3d1356 7a1e80 26105c 561e9e a236da 10073a 281880 36e2ff ff3ea6 ffae3e f8f0ff'), atmo: 0xc04cff, warm: 0xff4fa0, noche: [0.24, 0.18, 0.46] },
    { n: 'cian eléctrico', w: 2, c: PX_H('040a1e 0a1c42 123062 205792 4e9ed4 102a52 1f5c84 0a3a5c 0f6c82 22b4aa 061032 0f2a74 ff4ecf 34ffd6 fff06a f0ffff'), atmo: 0x46b8ff, warm: 0xff5fd0, noche: [0.16, 0.24, 0.46] },
    { n: 'lima y frambuesa', w: 1, c: PX_H('0c0a18 1f1a38 342b54 564b84 9484c6 2a1a3c 52305f 1a2a3c 2b4c52 4c8472 0f0f2a 202054 9eff3e ff3e7e 3ed8ff faffe8'), atmo: 0x9a7cff, warm: 0xff5f90, noche: [0.2, 0.2, 0.42] },
  ],
  'Desierto de cartucho': [
    { n: 'duna de mandarina', w: 3, c: PX_H('2a1432 5a2a56 7c3a40 b86040 eca45c 924a34 de8444 38684a 68a046 bad262 1d5c90 2ea8ba a4f2da d83c54 ffd05a fff0c8'), atmo: 0xffc07a, warm: 0xff6a4a, noche: [0.2, 0.15, 0.38] },
    { n: 'duna de chicle', w: 2, c: PX_H('1f1236 4a2a6c 6c3f82 aa609a e49eba 7c3e7a cc729c 2d686a 4ca88a a2eaa2 294e9a 489adc acf2f2 ff6858 ffbca4 fff0e2'), atmo: 0xffa0d0, warm: 0xff7a7a, noche: [0.2, 0.15, 0.42] },
    { n: 'sepia de portátil', w: 1, mono: 1, c: PX_H('301d1c 301d1c 5c3a2c 86583a d2a262 86583a d2a262 5c3a2c 86583a d2a262 301d1c 86583a d2a262 5c3a2c f8e8b8 f8e8b8'), atmo: 0xe8c080, warm: 0xc07a4a, noche: [0.26, 0.2, 0.24] },
  ],
  'Último nivel': [
    { n: 'hielo eterno', w: 3, c: PX_H('0d1030 282e6c 3f4b84 6c83b4 aec6e6 48406e 8a82b4 1d586c 3c9a9a 92e2ca 18489a 388fe2 94eaff e03e78 ffd66a f8fcff'), atmo: 0x8ad0ff, warm: 0xff8fb0, noche: [0.15, 0.2, 0.46] },
    { n: 'escarcha violeta', w: 3, c: PX_H('140a2e 34206c 504094 8a78ca ccbcf2 4a2e72 9270ba 285a84 4ca8aa a2f2c2 38289a 6868f2 b4daff ff5c9e ffde7a fdf6ff'), atmo: 0xb8a0ff, warm: 0xff7fc0, noche: [0.2, 0.17, 0.46] },
  ],
};

/* ---------------- modelos de vóxeles (capas de abajo arriba; filas = z, letras = x) ---------------- */
const PX_LETRA = { H: 8, h: 28, T: 9, M: 10, R: 11, V: 12, P: 18, D: 16, G: 14, F: 17, L: 23, N: 15, n: 29, B: 25, S: 4, K: 3, I: 19, C: 31, O: 26, E: 5, g: 1, t: 2, m: 22, A: 6, c: 7, b: 13 };
const pxCapas = (s) => s.trim().split('/').map((c) => c.trim().split(/\s+/));
const pxProc = (W, H, D, f) => Array.from({ length: H }, (_, y) => Array.from({ length: D }, (_, z) => Array.from({ length: W }, (_, x) => f(x, y, z) || '.').join('')));
const pxRep = (capa, n) => Array.from({ length: n }, () => capa);
const PX_MOD = {
  arbol: () => pxCapas(`..... ..... ..T.. ..... ..... / ..... ..... ..T.. ..... ..... / .HHH. HHHHH HHHHH HHHHH .HHH. / .HHH. HHHHH HHHHH HHHHH .HHH. / ..... .HHH. .HHH. .HHH. .....`),
  arbolS: () => pxCapas(`... .T. ... / HHH HHH HHH / HHH HHH HHH / .H. HHH .H.`),
  pino: () => pxCapas(`..... ..... ..T.. ..... ..... / .HHH. HHHHH HHHHH HHHHH .HHH. / ..... .HHH. .HHH. .HHH. ..... / ..H.. .HHH. HHHHH .HHH. ..H.. / ..... ..H.. .HHH. ..H.. ..... / ..... ..... ..H.. ..... .....`),
  pinoS: () => pxCapas(`... .T. ... / HHH HHH HHH / .H. HHH .H. / ... .H. ...`),
  pinoN: () => pxCapas(`..... ..... ..T.. ..... ..... / .HHH. HHHHH HHHHH HHHHH .HHH. / ..... .HSH. .SHS. .HSH. ..... / ..H.. .HHH. HHHHH .HHH. ..H.. / ..... ..S.. .SHS. ..S.. ..... / ..... ..... ..S.. ..... .....`),
  palmera: () => pxCapas(`....... ....... ....... ...T... ....... ....... ....... / ....... ....... ....... ...T... ....... ....... ....... / ....... ....... ....... ..T.... ....... ....... ....... / ....... ....... ....... ..T.... ....... ....... ....... / ..H.... ....... ....... H.F.F.H ....... ....... ..H.... / ....... .HH.H.. ..HHH.. .HHHHH. ..HHH.. .HH.H.. .......`),
  palmeraN: () => pxCapas(`....... ....... ....... ...n... ....... ....... ....... / ....... ....... ....... ...n... ....... ....... ....... / ....... ....... ....... ...n... ....... ....... ....... / ....... ....... ....... ...n... ....... ....... ....... / ...N... ....... ....... N.....N ....... ....... ...N... / ....... ...N... ...N... .NNNNN. ...N... ...N... .......`),
  cactus: () => pxCapas(`..H.. / ..H.. / HHHHH / H.H.H / H.H.. / ..H.. / ..F..`),
  casa: () => pxCapas(`MMMMM MMMMM MMMMM MMPMM / MVMVM VMMMV MMMMM MVPVM / RRRRR RRRRR RRRRR RRRRR / ..... RRRRR RRRRR ..... / ..... ...D. ..... .....`),
  casaS: () => pxCapas(`MMM MMM MPM / VMV MMM VPV / RRR RRR RRR / ... RRR ...`),
  tienda: () => pxCapas(`MMMMM MMMMM MMMMM MPPPM / MMMMM VMMMV MMMMM VPPPV / FBFBF FBFBF FBFBF FBFBF / ..... .GGG. ..... .....`),
  torre: () => pxCapas(`MMM MMM MMM / MMM MMM MPM / MVM MMM MVM / MMM MMM MMM / MVM VMV MVM / MMM MMM MMM / M.M ... M.M`),
  farol: () => pxCapas(`T / T / L`),
  antorcha: () => pxCapas(`D / D / L`),
  cofre: () => pxCapas(`DDD DDD / DGD DDD / DDD DDD`),
  ruina: () => pxCapas(`KKKKK K...K K...K KK.KK / KK.KK K...K ....K K.... / K...K K...K ..... ..... / K.... ..... ..... .....`),
  columna: () => pxCapas(`KKK KKK KKK / .K. KKK .K. / .K. KKK .K. / .K. KKK .K. / KKK KKK KKK`),
  columnaR: () => pxCapas(`KKK KKK KKK / .K. KKK .K. / .K. KK. ... / ... .K. ...`),
  seta: () => pxCapas(`... .B. ... / ... .B. ... / CCC CCC CCC / .C. CCC .C.`),
  setaG: () => pxCapas(`..... ..... ..B.. ..... ..... / ..... ..... ..B.. ..... ..... / .CCC. CCCCC CCCCC CCCCC .CCC. / ..... .CBC. .BCC. .CCB. .....`),
  tumba: () => pxCapas(`KKK KKK / KKK KKK / KKK KKK / .K. .K.`),
  cristal: () => pxCapas(`.N. NNn .n. / .N. NNn .n. / .N. .N. ... / .N. .N. ... / ... .N. ...`),
  cristalH: () => pxCapas(`.I. III .I. / .I. III .I. / .I. III ... / ... .I. ... / ... .I. ...`),
  bicho: () => pxCapas(`.FFFF. FFFFFF FFFFFF .FFFF. / .FFFF. FFFFFF FFFFFF .PFFP. / ...... .FFFF. .FFFF. .PFFP. / ...... ..FF.. ..FF.. ......`),
  moneda: () => ['.GGG.', 'GGGGG', 'GBGGG', 'GBBGG', '.GGG.'].map((f) => [f]),
  corazon: () => ['...F...', '..FFF..', '.FFFFF.', 'FFFFFFF', 'FFFFFFF', 'FBBF.FF', '.BF.FF.'].map((f, i) => { const g = i === 5 ? 'FBFFFFF' : i === 6 ? '.FF.FF.' : f; return [g, g, g]; }),
  estrella: () => ['.G.....G.', '.GG...GG.', '..GGGGG..', '..GGGGG..', '.GGGGGGG.', 'GGGGGGGGG', '...GGG...', '....G....', '....G....'].map((f) => [f, f, f]),
  luna: () => pxProc(9, 9, 9, (x, y, z) => { const q = (a) => Math.abs(a - 4); const d = Math.max(q(x), q(y), q(z)); if (d < 3) return ''; const e = (q(x) === 4) + (q(y) === 4) + (q(z) === 4); if (e >= 3) return ''; const c = pxHash(Math.floor((x + 1) / 3), Math.floor((y + 2) / 3), Math.floor(z / 3), 71); return e === 1 && c < 0.42 && d === 4 && (x + y + z) % 5 !== 0 ? '' : c > 0.86 ? 'K' : 'O'; }),
  cartucho: () => { const F = ['DDDDDDDDD', 'DBBBBBBBD', 'DBFBNBGBD', 'DBFFNGGBD', 'DBBBBBBBD', 'DBBBBBBBD', 'DDDDDDDDD', 'DDPDPDPDD', '.DDDDDDD.']; return F.map((f) => ['.' + 'D'.repeat(7) + '.', f.replace(/[BFNG]/g, 'D'), f].map((g, i) => (i === 0 ? f.replace(/[^.]/g, 'P') : g))); },
  cohete: () => pxCapas(`F...F ..... ..L.. ..... F...F / F.B.F .BBB. BBBBB .BBB. F.B.F / ..... .BBB. .BBB. .BBB. ..... / ..... .BVB. .VBV. .BVB. ..... / ..... .BBB. .BBB. .BBB. ..... / ..... ..F.. .FFF. ..F.. ..... / ..... ..... ..F.. ..... .....`),
  globo: () => pxCapas(`..... ..... .DDD. ..... ..... / ..... ..... .DVD. ..... ..... / ..... ..... .T.T. ..... ..... / ..... .FBF. .FBF. .FBF. ..... / .FBF. FFBFF FFBFF FFBFF .FBF. / .FBF. FFBFF FFBFF FFBFF .FBF. / .FBF. FFBFF FFBFF FFBFF .FBF. / ..... .FBF. .FBF. .FBF. .....`),
  isla: () => pxProc(9, 11, 9, (x, y, z) => {
    const dx = x - 4, dz = z - 4, r = Math.sqrt(dx * dx + dz * dz);
    if (y <= 4) { const m = 0.9 + y * 0.95 + (pxHash(x, y, z, 5) - 0.5) * 0.7; return r < m ? (y === 4 ? 'g' : y === 3 ? 't' : 'K') : ''; }
    if (dx === -2 && dz === -1) return y < 7 ? 'T' : y < 10 ? 'H' : '';
    if (y >= 7 && y < 9 && Math.abs(dx + 2) <= 1 && Math.abs(dz + 1) <= 1) return 'H';
    if (dx >= 1 && dx <= 3 && Math.abs(dz) <= 1) { if (y === 5) return dz === 1 && dx === 2 ? 'P' : 'M'; if (y === 6) return dx === 2 ? 'V' : 'M'; if (y === 7) return 'R'; if (y === 8) return dz === 0 ? 'R' : ''; }
    return '';
  }),
  // castillo de 11×11: muralla con almenas, cuatro torres con tejado, torre del homenaje y banderas
  castillo: (alto = 0) => pxProc(11, 15 + alto, 11, (x, y, z) => {
    const m = Math.max(Math.abs(x - 5), Math.abs(z - 5)), tx = x < 3 ? x : x > 7 ? x - 8 : -1, tz = z < 3 ? z : z > 7 ? z - 8 : -1;
    if (tx >= 0 && tz >= 0) { // torres de las esquinas
      if (y < 7) return (y === 4 && (tx === 1) !== (tz === 1)) ? 'V' : 'M';
      if (y === 7) return 'R'; if (y === 8) return tx === 1 || tz === 1 ? 'R' : ''; if (y === 9) return tx === 1 && tz === 1 ? 'R' : ''; if (y === 10) return tx === 1 && tz === 1 ? 'D' : '';
      return '';
    }
    if (m === 4) { // muralla
      if (z === 9 && Math.abs(x - 5) <= 1 && y < 3) return y === 2 && x !== 5 ? 'M' : 'P';
      if (y < 4) return 'M'; if (y === 4) return (x + z) % 2 ? 'M' : ''; return '';
    }
    if (m <= 2) { // torre del homenaje
      const b = 9 + alto;
      if (m === 2 && Math.abs(x - 5) === 2 && Math.abs(z - 5) === 2) return y < b - 1 ? 'M' : '';
      if (y < b) return m === 2 && (y === 6 || y === 3 || (alto && y === 9)) && (x === 5 || z === 5) ? 'V' : 'M';
      if (y === b) return m === 2 ? ((x + z) % 2 ? '' : 'R') || 'R' : 'R';
      if (y === b + 1) return m <= 1 ? 'R' : ''; if (y === b + 2) return m === 0 ? 'R' : ''; if (y === b + 3) return m === 0 ? 'D' : '';
      if (y === b + 4) return z === 5 && (x === 5 || x === 6 || x === 7) ? (x === 5 ? 'D' : 'F') : ''; if (y === b + 5) return z === 5 && (x === 5 || x === 6) ? (x === 5 ? 'D' : 'F') : '';
      return '';
    }
    return y === 0 ? 'c' : '';
  }),
  // versiones ligeras para el detalle bajo (y para los árboles lejanos del medio)
  castilloS: () => pxProc(7, 11, 7, (x, y, z) => {
    const m = Math.max(Math.abs(x - 3), Math.abs(z - 3)), e = Math.abs(x - 3) === 3 && Math.abs(z - 3) === 3;
    if (e) return y < 5 ? 'M' : y === 5 ? 'R' : ''; if (m === 3) return z === 6 && x === 3 && y < 2 ? 'P' : y < 3 ? 'M' : '';
    if (m <= 1) return y < 6 ? (y === 4 && m === 1 && (x === 3 || z === 3) ? 'V' : 'M') : y === 6 ? 'R' : y === 7 && m === 0 ? 'R' : y === 8 && m === 0 ? 'D' : y === 9 && z === 3 && (x === 3 || x === 4) ? (x === 3 ? 'D' : 'F') : ''; return '';
  }),
  rascacielosS: () => pxProc(3, 9, 3, (x, y, z) => (y < 7 ? ((y % 2 && (x + z) % 2) ? 'V' : 'M') : y === 7 ? 'N' : x === 1 && z === 1 ? 'L' : '')),
  lunaS: () => pxProc(5, 5, 5, (x, y, z) => { const q = (a) => Math.abs(a - 2), e = (q(x) === 2) + (q(y) === 2) + (q(z) === 2); return e >= 3 || (e === 1 && pxHash(x, y, z, 71) < 0.28) ? '' : 'O'; }),
  monedaS: () => ['.G.', 'GBG', '.G.'].map((f) => [f]),
  rascacielos: (h = 12) => pxProc(5, h + 3, 5, (x, y, z) => {
    const m = Math.max(Math.abs(x - 2), Math.abs(z - 2)), b = Math.floor(h * 0.62);
    if (y < b) return m === 2 ? ((y % 2 && (x + z) % 2) ? 'V' : 'M') : 'M';
    if (y === b) return m === 2 ? 'N' : 'M';
    if (y < h) return m <= 1 ? (y % 2 && (x === 2 || z === 2) ? 'V' : 'M') : '';
    if (y === h) return m <= 1 ? 'n' : ''; return m === 0 ? (y === h + 2 ? 'L' : 'D') : '';
  }),
  templo: () => pxProc(9, 7, 9, (x, y, z) => {
    const m = Math.max(Math.abs(x - 4), Math.abs(z - 4));
    if (y === 0) return 'E'; if (y < 4) return m === 3 && (x + z) % 2 === 0 && (x % 3 === 1 || z % 3 === 1) ? 'M' : m <= 1 ? (y === 2 && m === 1 && (x === 4 || z === 4) ? 'V' : 'M') : '';
    if (y === 4) return m <= 4 ? 'M' : ''; if (y === 5) return m <= 2 ? 'R' : ''; return m === 0 ? 'G' : '';
  }),
};
// Malla de caras visibles de un modelo, con oclusión en las esquinas (como los motores de vóxeles).
function pxMallar(THREE, capas, o = {}) {
  const H = capas.length, D = capas[0].length, W = Math.max(...capas.map((c) => Math.max(...c.map((f) => f.length))));
  const g = (x, y, z) => { if (x < 0 || y < 0 || z < 0 || y >= H || z >= D || x >= W) return -1; const m = PX_LETRA[capas[y][z]?.[x]]; return m === undefined ? -1 : m; };
  const pos = [], nor = [], uv = [], inf = [], ocl = [], idx = [];
  const cx = o.cx ?? W / 2, cz = o.cz ?? D / 2, cy = o.cy ?? 0;
  const DIR = [ // normal, eje a, eje b (a × b = normal)
    [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]]];
  let v = 0;
  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const m = g(x, y, z); if (m < 0) continue;
    for (const [n, a, b] of DIR) {
      if (g(x + n[0], y + n[1], z + n[2]) >= 0) continue;
      if (n[1] < 0 && (y === 0 && !o.abajo)) continue;
      const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]], hz = Math.floor(pxHash(x, y, z, 7) * 255);
      const oc = q.map(([s, t]) => {
        const p = (i, j) => (g(x + n[0] + a[0] * s * i + b[0] * t * j, y + n[1] + a[1] * s * i + b[1] * t * j, z + n[2] + a[2] * s * i + b[2] * t * j) >= 0 ? 1 : 0);
        const s1 = p(1, 0), s2 = p(0, 1); return s1 && s2 ? 3 : s1 + s2 + p(1, 1);
      });
      for (const [s, t] of q) {
        pos.push(x + 0.5 - cx + 0.5 * (n[0] + a[0] * s + b[0] * t), y + 0.5 - cy + 0.5 * (n[1] + a[1] * s + b[1] * t), z + 0.5 - cz + 0.5 * (n[2] + a[2] * s + b[2] * t));
        nor.push(n[0] * 127, n[1] * 127, n[2] * 127, 0); uv.push((s + 1) / 2, (t + 1) / 2, 1); inf.push(m, m, 0, hz); ocl.push(oc[0] * 85, oc[1] * 85, oc[2] * 85, oc[3] * 85);
      }
      idx.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4;
    }
  }
  const G = new THREE.BufferGeometry();
  G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  G.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(nor), 4, true));
  G.setAttribute('aUv', new THREE.Float32BufferAttribute(uv, 3));
  G.setAttribute('aInf', new THREE.BufferAttribute(Uint8Array.from(inf), 4, true)); // normalizado: con bytes sin normalizar, Direct3D compila otro sombreador al dibujar cada malla
  G.setAttribute('aOcl', new THREE.BufferAttribute(Uint8Array.from(ocl), 4, true));
  G.setIndex(idx);
  return G;
}
// Malla de una rejilla de columnas (terreno o nubes): tapas y paredes donde el vecino es más bajo.
function* pxMallaRejilla(THREE, G, nivel, o) {
  const { NC, cen, vec, esqDe, diag } = G;
  let nq = 0;
  for (let c = 0; c < NC; c++) { if (nivel[c] <= o.suelo) continue; nq++; for (let k = 0; k < 4; k++) if (nivel[vec[c * 4 + k]] < nivel[c] - 1e-3) nq++; }
  const pos = new Float32Array(nq * 12), nor = new Int8Array(nq * 16), uv = new Float32Array(nq * 12), inf = new Uint8Array(nq * 16), ocl = new Uint8Array(nq * 16), idx = new Uint32Array(nq * 6);
  let q = 0;
  const quad = (P, n, U, I, O) => {
    for (let e = 0; e < 4; e++) {
      const a = q * 12 + e * 3, b = q * 16 + e * 4;
      pos[a] = P[e][0]; pos[a + 1] = P[e][1]; pos[a + 2] = P[e][2]; uv[a] = U[e][0]; uv[a + 1] = U[e][1]; uv[a + 2] = U[e][2];
      nor[b] = n[0] * 127; nor[b + 1] = n[1] * 127; nor[b + 2] = n[2] * 127;
      for (let y = 0; y < 4; y++) { inf[b + y] = I[y]; ocl[b + y] = O[y]; }
    }
    const v = q * 4, i = q * 6; idx[i] = v; idx[i + 1] = v + 1; idx[i + 2] = v + 2; idx[i + 3] = v; idx[i + 4] = v + 2; idx[i + 5] = v + 3; q++;
  };
  const E = (p, r) => [p[0] * r, p[1] * r, p[2] * r];
  const ARI = [[3, 0], [1, 2], [0, 1], [2, 3]]; // esquinas a→b de cada arista, vistas desde fuera
  const EV = [[0, 2], [1, 2], [1, 3], [0, 3]]; // vecinos que tocan cada esquina
  const UT = [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]];
  for (let c = 0; c < NC; c++) {
    if ((c & 511) === 511) yield 'malla';
    const l = nivel[c]; if (l <= o.suelo) continue;
    const K = [esqDe(c, 0), esqDe(c, 1), esqDe(c, 2), esqDe(c, 3)], r = o.radio(l), hz = Math.floor(pxHash(c, 3, 5, 11) * 127) * 2 + G.par(c);
    const alta = (n) => (n >= 0 && nivel[n] > l + 0.3 ? 1 : 0);
    const oc = EV.map(([a, b]) => { const na = vec[c * 4 + a], nb = vec[c * 4 + b], s1 = alta(na), s2 = alta(nb); return (s1 && s2 ? 3 : s1 + s2 + alta(diag(c, na, nb))) * 85; });
    quad([E(K[0], r), E(K[1], r), E(K[2], r), E(K[3], r)], cen[c], UT, [o.mat[c], o.mat[c], o.luz ? o.luz[c] : 0, hz], oc);
    for (let k = 0; k < 4; k++) {
      const n = vec[c * 4 + k], ln = Math.max(o.suelo, nivel[n]); if (!(ln < l - 1e-3)) continue;
      const a = K[ARI[k][0]], b = K[ARI[k][1]], rb = o.radio(ln), h = l - ln;
      const nn = pxNorm(pxCruz([b[0] - a[0], b[1] - a[1], b[2] - a[2]], cen[c]));
      quad([E(a, rb), E(b, rb), E(b, r), E(a, r)], nn, [[0, 0, h], [1, 0, h], [1, h, h], [0, h, h]], [o.lado[c], o.mat[c] + 64, o.luz ? Math.max(o.luz[n] || 0, (o.luz[c] || 0) * 0.5) : 0, hz], [0, 0, 0, 0]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  g.setAttribute('aUv', new THREE.BufferAttribute(uv, 3));
  g.setAttribute('aInf', new THREE.BufferAttribute(inf, 4, true));
  g.setAttribute('aOcl', new THREE.BufferAttribute(ocl, 4, true));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return g;
}

/* ---------------- GLSL ---------------- */
const PX_VERT = /* glsl */`
attribute vec3 aUv;attribute vec4 aInf;attribute vec4 aOcl;
#ifdef OBJ
attribute vec4 aIns;
#endif
uniform vec3 uLightDir;uniform float uTime;
varying vec3 vUvB;varying vec4 vInf;varying vec4 vOcl;varying vec3 vWN;varying vec3 vWP;varying vec3 vRad;varying vec3 vPo;varying vec3 vNo;varying vec3 vLo;
void main(){
  vec3 p=position,n=normal;vUvB=aUv;vec4 inf=floor(aInf*255.0+0.5);vInf=inf;vOcl=aOcl;
  #ifdef OBJ
    #if ANIM==1
      // moneda u objeto que gira: 12 poses por vuelta, con un saltito
      float a=floor(uTime*10.0+aIns.x*12.0)*0.5235988;float c=cos(a),s=sin(a);
      p.xz=mat2(c,-s,s,c)*p.xz;n.xz=mat2(c,-s,s,c)*n.xz;p.y+=floor(sin(uTime*2.2+aIns.x*6.28)*2.0+0.5)*0.35;
    #elif ANIM==2
      // bicho saltarín: se aplasta, salta y cae, a 8 fotogramas
      float f=fract(floor(uTime*8.0)/8.0*0.45+aIns.x);float k=smoothstep(0.0,0.12,f)*(1.0-smoothstep(0.55,0.66,f));
      float sal=max(0.0,sin(clamp((f-0.1)/0.5,0.0,1.0)*3.14159));float ap=1.0-0.28*(1.0-k)*step(f,0.72);
      p.y=p.y*ap+floor(sal*5.0+0.5)*0.55;p.xz*=2.0-ap-0.12;
    #elif ANIM==3
      // barra de ecualizador: altura a saltos
      float fr=floor(uTime*6.0);float al=0.5+0.5*sin(fr*0.55+aIns.x*40.0)*cos(fr*0.31+aIns.x*23.0);
      p.y*=max(1.0,floor(al*aIns.z*8.0+0.5));
    #endif
    vInf.w=fract(aIns.x*7.31+inf.w/255.0)*255.0;vInf.z=aIns.w*255.0;
    if(aIns.y>0.5){ if(abs(inf.x-11.0)<0.5)vInf.x=aIns.y>1.5?16.0:14.0; if(abs(inf.x-8.0)<0.5)vInf.x=28.0; }
    p=(instanceMatrix*vec4(p,1.0)).xyz;n=normalize(mat3(instanceMatrix)*n);
  #endif
  vPo=p;vNo=n;vec4 w=modelMatrix*vec4(p,1.0);vWP=w.xyz;vWN=mat3(modelMatrix)*n;
  #ifdef LUNA
    vRad=mat3(modelMatrix)*n;
  #else
    vRad=mat3(modelMatrix)*p;
  #endif
  vLo=uLightDir*mat3(modelMatrix);
  gl_Position=projectionMatrix*viewMatrix*w;
}`;

const PX_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform sampler2D uRampas;uniform sampler2D uAlturas;uniform sampler2D uNubes;
uniform float uN;uniform float uR0;uniform float uHs;uniform float uRmax;uniform float uNc;uniform float uRn;uniform vec2 uGiroN;
uniform vec3 uNoche;uniform vec3 uFuego;uniform vec3 uNeonA;uniform vec3 uNeonB;uniform float uLunaLuz;
varying vec3 vUvB;varying vec4 vInf;varying vec4 vOcl;varying vec3 vWN;varying vec3 vWP;varying vec3 vRad;varying vec3 vPo;varying vec3 vNo;varying vec3 vLo;
float pxh(vec3 p){p=fract(p*0.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float bay2(vec2 a){a=floor(a);return fract(a.x*0.5+a.y*a.y*0.75);}
float bay4(vec2 a){return bay2(0.5*a)*0.25+bay2(a)+0.03125;}
vec3 rampa(float m,float k){return texelFetch(uRampas,ivec2(int(clamp(k,0.0,3.0)),int(m)),0).rgb;}
vec3 rampaS(float m,float k){k=clamp(k,0.0,2.999);float a=floor(k);return mix(rampa(m,a),rampa(m,a+1.0),k-a);}
// tono de rampa: escalones planos con una franja estrecha de tramado Bayer entre uno y otro
vec3 tono(float m,float k,float b,float det){float r=floor(k+0.5+(b-0.5)*0.42);float f=clamp((fract(k)-0.5)*2.6+0.5,0.0,1.0);return mix(mix(rampa(m,floor(k)),rampa(m,floor(k)+1.0),f),rampa(m,r),det);}
ivec2 celda(vec3 p,float n){
  vec3 a=abs(p);float f;vec2 uv;
  if(a.x>=a.y&&a.x>=a.z){f=p.x>0.0?0.0:1.0;uv=vec2(p.x>0.0?-p.z:p.z,p.y)/a.x;}
  else if(a.y>=a.z){f=p.y>0.0?2.0:3.0;uv=vec2(p.x,p.y>0.0?-p.z:p.z)/a.y;}
  else{f=p.z>0.0?4.0:5.0;uv=vec2(p.z>0.0?p.x:-p.x,p.y)/a.z;}
  uv=clamp(floor((atan(uv)*1.27323954*0.5+0.5)*n),0.0,n-1.0);
  return ivec2(int(f*n+uv.x),int(uv.y));
}
#if PASOS>0
float sombraSol(vec3 p,vec3 Lo){
  float s=uHs*0.3;
  for(int i=0;i<PASOS;i++){
    vec3 q=p+Lo*s;float r=length(q);if(r>uRmax)break;
    vec4 h=texelFetch(uAlturas,celda(q,uN),0);
    #ifdef OBJ
      float alt=h.r;
    #else
      float alt=h.g;
    #endif
    if(r<uR0+(alt*63.75-0.12)*uHs)return 0.0;
    s+=uHs*(0.5+0.06*float(i));
  }
  return 1.0;
}
#endif
void main(){
  float mat=floor(vInf.x+0.5),yy=floor(vInf.y+0.5),pared=step(63.5,yy),orla=yy-64.0*pared,luzL=vInf.z/255.0,az=floor(vInf.w+0.5);
  vec3 N=normalize(vWN),L=normalize(uLightDir),V=normalize(cameraPosition-vWP),R=normalize(vRad);
  vec2 uv=vUvB.xy;float alto=vUvB.z;vec2 fw=fwidth(uv);float fm=max(fw.x,fw.y);
  float dT=1.0-smoothstep(0.35,0.8,fm*TX),dD=1.0-smoothstep(0.4,0.95,fm*4.0),dB=1.0-smoothstep(0.35,0.9,fm*2.0);
  vec2 t=floor(uv*TX),tb=mod(t,TX);float h=pxh(vec3(t+0.5,az+3.0)),bay=bay4(floor(uv*4.0));
  float par=mod(az,2.0)-0.5;float d=0.0,k0=0.0,brillo=0.0;vec3 emi=vec3(0.0);float fr4=floor(uTime*4.0);
  if(pared>0.5){ float q=(alto-uv.y)*TX;float cae=2.0+floor(pxh(vec3(t.x,az,7.0))*2.99);if(q<cae&&mat>1.5&&mat<3.5&&orla!=3.0){mat=orla;d-=0.5*step(cae-1.0,q);} }
  vec3 cel=vNo*uN*0.64; // ≈ coordenadas de casilla (en las tapas vNo es el centro de la casilla)
  if(mat<0.5||(mat>18.5&&mat<19.5)){ // agua y hielo
    float hielo=step(0.5,mat);
    float o1=sin(dot(cel,vec3(0.9,0.35,0.55))+fr4*0.42)+sin(dot(cel,vec3(-0.35,0.75,-0.7))-fr4*0.33);
    d+=(1.0-hielo)*(floor(o1*1.2+0.5)*0.36);
    float fil=floor(pxh(vec3(az,floor((fr4+az)/5.0),2.0))*6.0)+1.0,ini=floor(pxh(vec3(az,4.0,floor((fr4+az)/5.0)))*4.0);
    float gui=step(abs(tb.y-fil),0.1)*step(ini,tb.x)*step(tb.x,ini+3.0)*step(0.55,pxh(vec3(az,9.0,floor((fr4+az)/5.0))));
    d+=(1.0-hielo)*gui*1.3*dT;
    d+=hielo*(step(mod(tb.x+tb.y*2.0+az,TX*2.0),1.5)*0.9*dT+(pxh(vec3(az,1.0,1.0))-0.5)*0.7);
    vec2 u=(t+0.5)/TX;float oril=max(max(vOcl.x*(1.0-u.x)*(1.0-u.y),vOcl.y*u.x*(1.0-u.y)),max(vOcl.z*u.x*u.y,vOcl.w*(1.0-u.x)*u.y));
    float esp=step(0.52+0.14*sin(fr4*0.8+az),oril)*(1.0-pared)*(1.0-hielo);
    d+=esp*1.6*mix(0.5,1.0,dT);
    vec3 H=normalize(L+V);float sp=pow(max(dot(normalize(mix(R,N,0.9)),H),0.0),110.0);
    brillo=mix(sp,step(pxh(vec3(t+0.5,az+fr4*13.0)),sp*1.1),dT)*(1.0+0.4*hielo);
  }else if(mat<1.5||(mat>19.5&&mat<20.5)||(mat>21.5&&mat<22.5)||mat==5.0||mat==4.0){ // suelos blandos
    d+=(h<0.10?-0.7:h>0.94?0.7:0.0)*dT+(pxh(vec3(az,5.0,2.0))-0.5)*0.22+par*0.28*step(mat,1.5);
    if(mat==5.0)d+=step(mod(tb.y+floor(tb.x/3.0)+az,4.0),0.5)*-0.55*dT;
    if(mat==20.0){vec2 g=mod(t,4.0)-1.0;float fl=step(abs(g.x)+abs(g.y),1.1)*step(0.45,pxh(vec3(floor(t/4.0),az)));
      if(fl>0.5&&dT>0.05){float cc=step(abs(g.x)+abs(g.y),0.1);mat=cc>0.5?14.0:17.0;d=0.9;}else d+=0.35*(1.0-dT);}
  }else if(mat==2.0||mat==7.0||mat==27.0){ // tierra en sillares y estratos
    float fi=floor(t.y/4.0);float co=floor((t.x+mod(fi,2.0)*3.0)/5.0);vec2 jj=vec2(mod(t.x+mod(fi,2.0)*3.0,5.0),mod(t.y,4.0));
    float junta=max(step(jj.x,0.5),step(jj.y,0.5));
    d+=(-0.8*junta+(pxh(vec3(co,fi,az))-0.5)*0.7)*dT;
    if(mat==27.0){float cota=floor((length(vPo)-uR0)/uHs*2.0+0.01);d+=(mod(cota,2.0)-0.5)*0.9+(pxh(vec3(cota,1.0,3.0))-0.5)*0.8;}
  }else if(mat==3.0||mat==26.0||mat==10.0||mat==21.0){ // roca, muro y losas: bisel de píxel
    float bi=(max(step(tb.x,0.5),step(TX-1.5,tb.y))-max(step(TX-1.5,tb.x),step(tb.y,0.5)))*0.6;
    d+=bi*dT+(h<0.06?-0.7:0.0)*dT+(pxh(vec3(az,8.0,4.0))-0.5)*0.35+(mat==21.0?par*0.95*(1.0-pared):0.0);
    if(mat==10.0){float jl=max(step(mod(t.y,2.0),0.5)*0.0,step(mod(t.x+floor(t.y/2.0)*2.0,4.0),0.5));d-=0.35*jl*dT;}
  }else if(mat==8.0||mat==28.0||mat==31.0){
    d+=(h<0.18?-0.6:h>0.88?0.7:0.0)*dT+(pxh(vec3(az,6.0,1.0))-0.5)*0.4;
    if(mat==31.0){float lu=step(0.72,pxh(vec3(floor(t*0.5),az)));emi+=uNeonA*lu*0.6;}
  }else if(mat==16.0||mat==9.0||mat==11.0){ d+=(step(mod(t.y+(mat==11.0?floor(t.x/2.0):0.0),2.0),0.5)-0.5)*0.6*dT+(pxh(vec3(az,2.0,2.0))-0.5)*0.25; }
  else if(mat==24.0){ // suelo de neón: rejilla luminosa
    vec2 b=min(uv,vec2(1.0,pared>0.5?alto:1.0)-uv);float e=min(b.x,b.y);float w=max(fm*0.9,0.055);
    float lin=smoothstep(w,w*0.35,e)*min(1.0,0.055/max(fm*0.9,1e-4));
    float pul=0.65+0.35*sin(floor(uTime*6.0)*0.5-dot(cel,vec3(0.5,0.3,0.4)));
    emi+=mix(uNeonA,uNeonB,smoothstep(0.0,3.5,(length(vPo)-uR0)/uHs-1.0))*lin*(0.75+0.75*pul);d-=0.2;
  }else if(mat==13.0){ k0=0.9; }
  if(mat==6.0){ // lava (o veneno) en bloques que burbujean
    float fr=floor(uTime*3.0);float a=pxh(vec3(floor(t*0.5),az+floor((fr+az)/4.0)))+0.5*sin(dot(cel,vec3(0.8,0.5,0.3))+fr*0.35);
    emi+=mix(rampaS(6.0,0.55+a*1.35),rampa(6.0,floor(0.55+a*1.35+0.5)),dT)*(0.8+0.3*a);
  }
  if(mat==14.0){ vec3 H=normalize(L+V);brillo+=pow(max(dot(N,H),0.0),24.0)*0.9; d+=0.3; }
  // luz: escalones de rampa con tramado; la noche es otra paleta
  float nl=dot(N,L),sol=dot(R,L),som=1.0;
  #if PASOS>0
    if(nl>0.0&&sol>-0.2)som=sombraSol(vPo+vNo*uHs*0.08,normalize(vLo));
  #endif
  #ifdef NUBES
    {vec3 lo=normalize(vLo),r=normalize(vPo);float c=dot(r,lo);
    if(c>0.1){vec3 q=vPo+lo*((uRn-length(vPo))/c);q.xz=mat2(uGiroN.x,uGiroN.y,-uGiroN.y,uGiroN.x)*q.xz;
      float nb=step(0.5,texelFetch(uNubes,celda(q,uNc),0).r);som*=1.0-0.62*nb;}}
  #endif
  vec2 u=mix(uv,(floor(uv*4.0)+0.5)/4.0,dD);
  float ao=pared>0.5?1.0-smoothstep(0.0,0.9,uv.y):mix(mix(vOcl.x,vOcl.y,u.x),mix(vOcl.w,vOcl.z,u.x),u.y);
  float luz=max(nl,0.0)*som;
  float q=k0+0.2+luz*2.75-ao*(0.25+0.75*luz)+d*(0.45+0.55*luz);
  if(mat==17.0||mat==11.0||mat==31.0)q=min(q,2.25);
  vec3 cD=tono(mat,q,bay,dD)*0.8;
  float cen=dot(N,R);
  float qn=k0+1.15+0.55*cen-ao*0.9+d*0.75;
  vec3 cN=tono(mat,qn,bay,dD)*uNoche;
  float dia=smoothstep(-0.14,0.12,sol);dia=mix(dia,step(bay,dia),dD*0.85);
  float noche=1.0-smoothstep(-0.12,0.16,sol);
  vec3 col=mix(cN,cD*uLightColor,dia);
  col+=uLightColor*brillo*max(sol,0.0)*som*1.1;
  // charcos de luz de farolas, antorchas y ventanas
  float ch=luzL*luzL;ch=mix(ch,floor(ch*5.0+bay)/5.0,dD);
  col+=rampaS(mat,2.3)*uFuego*ch*1.5*(0.12+0.88*noche);
  if(mat==12.0)emi+=uFuego*step(0.16,pxh(vec3(az,3.0,8.0)))*(0.05+1.75*noche);
  if(mat==23.0){float fl=0.75+0.25*pxh(vec3(fr4*2.0,az,1.0));emi+=mix(uFuego,vec3(1.0,0.95,0.75),0.35)*(0.7+1.3*noche)*fl;}
  if(mat==15.0)emi+=uNeonA*(0.35+0.95*noche);
  if(mat==29.0)emi+=uNeonB*(0.35+0.95*noche);
  if(mat==30.0){float cota=floor((length(vPo)-uR0)/uHs-0.6);emi+=mix(uNeonB,uNeonA,clamp(cota/5.0,0.0,1.0))*(0.4+0.9*noche)*(1.0-0.75*step(0.7,fract((length(vPo)-uR0)/uHs*1.0)));}
  #ifdef BRILLA
    emi+=rampaS(mat,2.6)*(0.10+0.55*noche);
  #endif
  col+=emi;
  gl_FragColor=vec4(col,1.0);
  #include <colorspace_fragment>
}`;

const PX_ARCO_VERT = /* glsl */`
attribute vec2 aB;varying vec2 vB;varying vec3 vRad;
void main(){vB=aB;vec4 w=modelMatrix*vec4(position,1.0);vRad=mat3(modelMatrix)*position;gl_Position=projectionMatrix*viewMatrix*w;}`;
const PX_ARCO_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform vec3 uBandas[7];varying vec2 vB;varying vec3 vRad;
void main(){
  float dia=smoothstep(-0.05,0.35,dot(normalize(vRad),normalize(uLightDir)));
  int b=int(floor(vB.x+0.5));vec3 c=uBandas[b];
  gl_FragColor=vec4(c*uLightColor*0.85,vB.y*dia*0.72);
  #include <colorspace_fragment>
}`;
const PX_AURORA_VERT = /* glsl */`
attribute vec3 aA;varying vec3 vA;varying vec3 vRad;
void main(){vA=aA;vec4 w=modelMatrix*vec4(position,1.0);vRad=mat3(modelMatrix)*position;gl_Position=projectionMatrix*viewMatrix*w;}`;
const PX_AURORA_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform float uTime;uniform vec3 uA;uniform vec3 uB;varying vec3 vA;varying vec3 vRad;
float pxh(vec3 p){p=fract(p*0.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
void main(){
  float fr=floor(uTime*5.0);vec2 g=vec2(floor(vA.x),clamp(floor(vA.y*7.0),0.0,6.0));
  float on=0.5+0.5*sin(g.x*0.35+fr*0.16)*sin(g.x*0.13-fr*0.09);
  float k=on*(1.0-(g.y+0.5)/7.0);k=floor(k*4.0+0.5*pxh(vec3(g,fr)))/4.0*step(0.12,on);
  float noche=1.0-smoothstep(-0.15,0.3,dot(normalize(vRad),normalize(uLightDir)));
  gl_FragColor=vec4(mix(uA,uB,g.y/6.0)*k*(0.16+0.95*noche),1.0);
  #include <colorspace_fragment>
}`;
const PX_SOL_VERT = /* glsl */`
uniform float uTam;varying vec2 vQ;
void main(){
  vQ=position.xy;vec4 mv=modelViewMatrix*vec4(0.0,0.0,0.0,1.0);mv.xy+=position.xy*uTam*length(modelMatrix[0].xyz);
  gl_Position=projectionMatrix*mv;
}`;
const PX_SOL_FRAG = /* glsl */`
uniform vec3 uA;uniform vec3 uB;uniform float uTime;varying vec2 vQ;
void main(){
  vec2 p=(floor(vQ*18.0)+0.5)/18.0;float r=length(p);if(r>0.93)discard;
  float y=p.y;float fr=floor(uTime*4.0)/18.0;
  float raya=step(0.62,fract((y-fr*0.5)*4.5))*step(y,0.25);if(raya>0.5)discard;
  gl_FragColor=vec4(mix(uB,uA,floor((y*0.5+0.5)*6.0)/6.0)*1.35,1.0);
  #include <colorspace_fragment>
}`;
const PX_BARRA_VERT = /* glsl */`
attribute vec2 aSeg;varying vec3 vN2;varying vec3 vL2;varying vec2 vS;
void main(){vS=aSeg;vL2=position;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.0);vN2=mat3(modelMatrix)*mat3(instanceMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*w;}`;
const PX_BARRA_FRAG = /* glsl */`
uniform vec3 uLightDir;uniform vec3 uLightColor;uniform float uTime;uniform vec3 uA;uniform vec3 uB;uniform vec3 uC;varying vec3 vN2;varying vec3 vL2;varying vec2 vS;
void main(){
  float d=max(dot(normalize(vN2),normalize(uLightDir)),0.0);
  float lleno=0.72+0.2*sin(floor(uTime*3.0)*0.12);float on=step(vS.x,lleno)*step(max(max(abs(vL2.x),abs(vL2.z)),abs(vL2.y)*0.0),0.40);
  vec3 c=vec3(0.10,0.09,0.17)*(0.4+d*uLightColor);
  vec3 v=vS.x<0.33?uC:vS.x<0.66?uB:uA;
  gl_FragColor=vec4(c+v*on*(1.05+0.25*step(0.9,fract(vS.x*7.0-floor(uTime*8.0)/8.0))),1.0);
  #include <colorspace_fragment>
}`;

/* ---------------- textos ---------------- */
const PX_TXT = {
  descripcion: [
    'Nadie ha encontrado una sola curva en {nombre}: hasta las nubes avanzan a saltitos, como si el viento también fuera a doce fotogramas por segundo.',
    'Todo en {nombre} está hecho de cubos del tamaño de un barrio. Los geólogos dejaron de preguntar por qué y empezaron a apilar.',
    'Aquí la noche no cae: cambia la paleta. Dieciséis colores de día y los mismos dieciséis de noche, pero soñando.',
    'Al pasar sobre {lugar}, la radio de a bordo solo capta melodías a tres voces y un ruidito muy satisfactorio de moneda.',
    'Dicen que {nombre} cabe en un cartucho, que alguien sopló en él con cariño y que desde entonces no ha vuelto a colgarse.',
    'El horizonte aparece a trozos: si caminas deprisa hacia {lugar}, llegas un poquito antes que el paisaje.',
    'El agua titila casilla a casilla y el sol se pone en cuatro tonos exactos de naranja, sin prisa y sin degradados.',
    'Es un mundo sencillo: arriba, abajo, izquierda, derecha y un botón para saltar. Con eso les ha bastado para inventarlo todo.',
  ],
  lugares: ['el Primer Nivel', 'la Pantalla Secreta', 'el Puente de la Vida Extra', 'el Valle del Punto de Guardado', 'la Escalera de Monedas', 'la Meseta del Botón Rojo', 'la Esquina sin Colisiones'],
  lugaresVar: {
    'Aventura': ['el Bosque de los Cuatro Verdes', 'la Cascada con Cueva Detrás', 'el Castillo del Rey Distraído'],
    'Cripta': ['la Sala del Cofre que Bosteza', 'el Pasillo de las Antorchas', 'la Fosa Burbujeante'],
    'Noche de neón': ['la Avenida del Sintetizador', 'el Barrio del Ecualizador', 'la Rejilla del Horizonte'],
    'Desierto de cartucho': ['la Pirámide de Ocho Escalones', 'el Oasis de Tres Píxeles', 'la Duna Continua'],
    'Último nivel': ['el Castillo del Final', 'la Pista de Hielo Resbaladizo', 'la Torre del Jefe Jubilado'],
  },
  leyendas: [
    'En {lugar} hay un bloque que suena a hueco. Todo el mundo lo golpea al pasar y todo el mundo jura que a él le dio una moneda.',
    'Se cuenta que quien recorra el planeta entero sin saltar ni una sola vez verá un final distinto, con otra música.',
    'Una anciana de {lugar} apunta en una libreta la partida de todo el mundo. Nunca ha perdido ninguna.',
    'Cada cien años aparece en el cielo la palabra «¿continuar?» y una cuenta atrás de diez. Nadie ha dejado nunca que llegue a cero.',
    'Detrás de la cascada hay una cueva con un cofre. Detrás de todas las cascadas hay una cueva con un cofre; es una cuestión de respeto.',
    'El récord grabado en {lugar} tiene tres iniciales que nadie reconoce. Cada noche, alguien las borra y alguien las vuelve a escribir.',
  ],
  civFrases: [
    'Sus habitantes solo caminan en cuatro direcciones, pero han convertido los rodeos en un arte.',
    'En cada pueblo hay un punto de guardado con un banco al lado, por si apetece sentarse antes de seguir la aventura.',
    'Los castillos se levantan de noche, bloque a bloque, y siempre sobra uno que se deja de adorno en la entrada.',
    'Se saludan dando dos saltitos. Tres saltitos ya es una declaración de amor.',
    'Las tiendas venden solo tres cosas: pociones, mapas y un objeto misterioso carísimo que nadie necesita y todo el mundo compra.',
    'De noche se encienden las ventanas una a una, siempre en el mismo orden, y los niños apuestan cuál será la última.',
  ],
};
const PX_LUNAS = { luna: 'una luna cúbica', corazon: 'un corazón', estrella: 'una estrella', cartucho: 'un cartucho olvidado', sol: 'un sol de neón a rayas' };
const PX_CIV = [20, 14, 20, 24, 12, 10];

export default {
  id: 'pixelado',
  nombre: 'Mundo pixelado',
  familia: 'ludico',
  zonas: ['interior', 'habitable', 'exterior'],
  peso: 7,
  descripcionCorta: 'Un planeta de bloques y dieciséis colores donde hasta las nubes avanzan a saltos.',
  epitetos: ['de Ocho Bits', 'del Primer Nivel', 'de la Vida Extra', 'del Cartucho', 'Continuará', 'de los Mil Bloques', 'del Punto de Guardado', 'Nivel Secreto'],
  radioKm: [2200, 6800],
  lunas: [0, 0],
  civilizacion: PX_CIV,

  spec(rng, base) {
    const t0 = base.temperatura;
    const frio = Number.isFinite(t0) && t0 < -25, calor = Number.isFinite(t0) && t0 > 48;
    const variante = rng.weighted([['Aventura', frio || calor ? 1 : 32], ['Cripta', 18], ['Noche de neón', 18], ['Desierto de cartucho', frio ? 1 : calor ? 40 : 17], ['Último nivel', calor ? 1 : frio ? 45 : 17]]);
    const pal = rng.weighted(PX_PAL[variante].map((p) => [p, p.w]));
    const civ = rng.weighted(PX_CIV.map((w, i) => [i, w]));
    const c = pal.c, sn = rng.int(1, 2147483646), res = rng.pick([32, 36, 40, 44]);
    const neon = variante === 'Noche de neón', cripta = variante === 'Cripta', hielo = variante === 'Último nivel', des = variante === 'Desierto de cartucho', av = variante === 'Aventura';
    const estilo = rng.pick(av ? ['archipiélago', 'continentes', 'mesetas'] : cripta ? ['salas', 'laberinto', 'fosas'] : neon ? ['rejilla', 'ciudad', 'canales'] : des ? ['dunas', 'pirámides', 'cañones'] : ['banquisa', 'picos', 'terrazas']);
    // lunas de vóxeles
    const tiposL = neon ? [['sol', 6], ['luna', 2], ['cartucho', 2], ['corazon', 1]] : cripta ? [['luna', 4], ['corazon', 3], ['estrella', 1]] : des ? [['cartucho', 5], ['luna', 3], ['estrella', 2]] : hielo ? [['luna', 4], ['corazon', 2], ['estrella', 3]] : [['luna', 4], ['corazon', 4], ['estrella', 3], ['cartucho', 2]];
    const nL = rng.weighted([[1, 5], [2, 5], [3, 1]]), lunasV = [];
    const anilloB = civ < 5 && rng.chance(0.24) ? { r0: +rng.range(1.42, 1.55).toFixed(3), r1: +rng.range(1.75, 1.98).toFixed(3), incl: +rng.range(-0.35, 0.35).toFixed(3), giro: +rng.range(-0.3, 0.3).toFixed(3), monedas: rng.chance(0.4) } : null;
    let dist = anilloB ? anilloB.r1 + 0.1 : 1.45;
    for (let i = 0; i < nL; i++) {
      const libres = tiposL.filter(([k]) => !lunasV.some((l) => l.tipo === k));
      const tipo = rng.weighted(libres.length ? libres : tiposL), tam = rng.range(0.085, 0.135) * (tipo === 'sol' ? 1.7 : 1);
      dist += rng.range(0.25, 0.55) + tam;
      lunasV.push({ tipo, tam: +tam.toFixed(3), dist: +dist.toFixed(3), incl: +rng.range(-0.5, 0.5).toFixed(3), fase: +rng.range(0, 6.283).toFixed(3), vel: +(rng.range(0.035, 0.075) * (rng.chance(0.85) ? 1 : -1)).toFixed(4) });
    }
    const radioKm = rng.int(2200, 6800), bloqueKm = Math.round(radioKm * Math.PI / 2 / res);
    const temperatura = hielo ? rng.int(-68, -18) : des ? rng.int(34, 61) : cripta ? rng.int(4, 14) : neon ? rng.int(12, 26) : rng.int(14, 26);
    const ini = Array.from({ length: 3 }, () => 'ABCDEFGHIJKLMNOPRSTUVZ'[rng.int(0, 21)]).join('');
    const nomL = lunasV.map((l) => PX_LUNAS[l.tipo]);
    const extras = {
      'Variante': `${variante} (${pal.n})`,
      'Tamaño del bloque': `${bloqueKm} km`,
      'Paleta': pal.mono ? '4 tonos, ni uno más' : '16 colores',
      'En el cielo': nomL.length > 1 ? nomL.slice(0, -1).join(', ') + ' y ' + nomL[nomL.length - 1] : nomL[0],
      'Récord': `${(rng.int(1200, 9987) * 100).toLocaleString('es-ES')} puntos (${ini})`,
    };
    // superficie caminable, coherente con la variante
    const S = av ? {
      suelo: 'bloques de hierba', paleta: [c[10], c[6], c[7], c[8], c[9], c[15]], rugosidad: 0.35, relieve: 0.55, biomas: ['praderas en damero', 'bosque de cubos', 'montañas por terrazas', 'playas de un bloque'],
      liquido: { tipo: 'agua de bloques', color: c[11], nivel: 0.3 }, flora: ['árboles cúbicos', 'pinos de tres pisos', 'flores de cinco píxeles'], rocas: ['bloques apilados', 'monolitos de guardado'], fauna: ['bichos saltarines (reptantes)', 'voladores de ocho píxeles'], vida: 0.55,
      clima: ['viento a saltos', 'arcoíris por escalones'], particulas: ['chispas de moneda', 'hojas cuadradas'], sonido: ['melodía a tres voces', 'ruidito de moneda'], emisivo: null,
    } : cripta ? {
      suelo: 'losas de cripta', paleta: [c[1], c[2], c[3], c[4], c[11]], rugosidad: 0.55, relieve: 0.5, biomas: ['salas', 'pasillos', 'jardín de setas', 'fosa burbujeante', 'cámara del cofre'],
      liquido: { tipo: 'poción burbujeante', color: c[11], nivel: 0.12 }, flora: ['setas luminosas', 'liquenes de esquina'], rocas: ['bloques de muro', 'columnas', 'estatuas con cara de sorpresa', 'cofres'], fauna: ['bichos saltarines (reptantes)', 'murciélagos cuadrados (voladores)'], vida: 0.35,
      clima: ['niebla baja'], particulas: ['chispas de antorcha', 'polvo de cripta'], sonido: ['antorchas', 'goteo en tres notas'], emisivo: { color: c[14], intensidad: 0.8 },
    } : neon ? {
      suelo: 'baldosas de neón', paleta: [c[0], c[2], c[3], c[4], c[12]], rugosidad: 0.25, relieve: 0.45, biomas: ['rejilla infinita', 'montañas de alambre', 'canales oscuros', 'barrio del ecualizador'],
      liquido: { tipo: 'agua negra con reflejos', color: c[11], nivel: 0.2 }, flora: ['palmeras de tubo de neón'], rocas: ['bloques luminosos', 'torres de ventanas', 'obeliscos de luz'], fauna: ['voladores de línea fina', 'bichos saltarines (reptantes)'], vida: 0.25,
      clima: ['viento de sintetizador', 'auroras'], particulas: ['chispas de neón'], sonido: ['bajo de sintetizador', 'zumbido de rótulos'], emisivo: { color: c[13], intensidad: 0.9 },
    } : des ? {
      suelo: 'arena en bloques', paleta: [c[5], c[6], c[14], c[4], c[15]], rugosidad: 0.4, relieve: 0.5, biomas: ['dunas en terrazas', 'pirámides escalonadas', 'cañón de estratos', 'oasis de tres píxeles'],
      liquido: { tipo: 'agua de oasis', color: c[11], nivel: 0.05 }, flora: ['cactus de siete bloques', 'palmeras'], rocas: ['bloques de arenisca', 'columnas sueltas', 'ruinas de templo'], fauna: ['bichos saltarines (reptantes)', 'bandadas a contraluz'], vida: 0.25,
      clima: ['tormenta de arena cuadrada', 'calima'], particulas: ['arena', 'chispas de sol'], sonido: ['viento en el cartucho', 'flauta de dos canales'], emisivo: null,
    } : {
      suelo: 'nieve en bloques', paleta: [c[10], c[12], c[4], c[15], c[13]], rugosidad: 0.5, relieve: 0.7, biomas: ['banquisa agrietada', 'bosque nevado', 'agujas de hielo', 'castillo del final'],
      liquido: { tipo: 'agua helada', color: c[11], nivel: 0.25 }, flora: ['pinos nevados (coníferas)'], rocas: ['bloques de hielo', 'agujas de hielo', 'torres del último castillo'], fauna: ['bichos saltarines (reptantes)', 'gigantes dormilones'], vida: 0.3,
      clima: ['ventisca de copos cuadrados', 'auroras por franjas'], particulas: ['nieve'], sonido: ['música de último nivel, bajito', 'hielo que cruje'], emisivo: { color: c[12], intensidad: 0.35 },
    };
    if (civ >= 2) S.rocas = S.rocas.slice(0, 3).concat(civ >= 3 ? ['torres de castillo', 'faroles de esquina'] : ['casitas de bloques', 'antenas de madera']);
    if (civ === 1) S.rocas = S.rocas.slice(0, 4).concat(['ruinas a medio cargar']);
    return {
      meta: {
        temperatura, gravedad: +rng.range(0.7, 1.15).toFixed(2), duracionDia: +rng.range(12, 34).toFixed(1), radioKm, civilizacion: civ,
        habitabilidad: av ? rng.int(62, 90) : cripta ? rng.int(28, 46) : neon ? rng.int(38, 60) : des ? rng.int(25, 48) : rng.int(18, 40),
        atmosfera: av ? 'limpia, con olor a hierba recién cargada' : cripta ? 'fresca y quieta, con olor a antorcha y a cofre recién abierto' : neon ? 'tibia, con un zumbido de rótulo encendido' : des ? 'seca y dorada, con olor a plástico al sol' : 'helada y brillante, con olor a último nivel',
        descripcion: PX_TXT.descripcion, lugares: PX_TXT.lugares.concat(PX_TXT.lugaresVar[variante]), leyendas: PX_TXT.leyendas, civFrases: PX_TXT.civFrases,
        extras,
        superficie: Object.assign({ caminable: true, plataforma: null,
          cielo: { dia: neon || cripta ? c[2] : pal.atmo, horizonte: neon ? c[13] : cripta ? c[3] : c[12], noche: c[0], estrellasDeDia: neon || cripta },
          niebla: { color: neon ? c[4] : cripta ? c[3] : c[12], densidad: cripta ? 0.4 : hielo ? 0.3 : 0.14 }, luzAmbiente: c[1] }, S),
      },
      visual: {
        variante, estilo, pal, sn, res, lunasV, anilloB,
        mar: +(av ? (estilo === 'archipiélago' ? rng.range(0.52, 0.64) : estilo === 'mesetas' ? rng.range(0.26, 0.36) : rng.range(0.38, 0.48)) : neon ? (estilo === 'canales' ? 0.42 : rng.range(0.14, 0.3)) : hielo ? (estilo === 'banquisa' ? rng.range(0.52, 0.62) : rng.range(0.3, 0.42)) : 0).toFixed(3),
        alto: +(rng.range(3.4, 6.2) * (estilo === 'picos' ? 1.35 : 1)).toFixed(2), bosque: +rng.range(0.2, 0.42).toFixed(3), nubosidad: +(cripta ? 0 : neon ? 0.05 : des ? rng.range(0.02, 0.06) : rng.range(0.055, 0.125)).toFixed(3),
        arco: av && rng.chance(0.6), monedas: rng.int(2, 4),
        atmo: { color: pal.atmo, strength: neon ? 0.5 : cripta ? 0.36 : 0.44, shell: 1.13, warm: pal.warm, nightGlow: neon ? 0.05 : 0 },
        rings: false, noOrbitalCiv: true, spin: +rng.range(0.03, 0.055).toFixed(4), extent: anilloB ? anilloB.r1 * 0.86 : 1, radioGravedad: 1.12, sombras: false,
        civColor: neon ? 0xffd890 : cripta ? 0xffa840 : hielo ? 0xffc870 : 0xffbe58,
      },
    };
  },

  *build(v, ctx) { // los yield reparten la construcción en trozos cortos (generatePlanetPorPasos)
    const { THREE } = ctx, T = ctx.track, nivel = ctx.detail.nivel, baja = nivel === 'baja', media = nivel === 'media';
    const s = v.sn, R = pxRng(s ^ 0x51ed), civ = v.civ | 0, V = v.variante, pal = v.pal;
    const cripta = V === 'Cripta', neon = V === 'Noche de neón', des = V === 'Desierto de cartucho', hielo = V === 'Último nivel', av = V === 'Aventura';
    const N = Math.round(v.res * (baja ? 0.5 : media ? 0.75 : 1)), G = yield* pxRejilla(N), { NC, cen, vec, esqDe, celda, ij, id } = G;
    const q4 = Math.PI / 2 / N, hs = q4 * 0.86, escH = N / 40; // escH: alturas en bloques según el tamaño de bloque
    const R0 = 0.985 - hs, radio = (l) => R0 + l * hs, vx = 0.5 * Math.PI / 2 / 40 * (baja ? 1.15 : 1); // vx: lado de un vóxel de objeto
    const C = (h) => new THREE.Color(h), M = PXM, NAGUA = 0.55;

    /* ---------- 1. terreno: nivel y material de cada casilla ---------- */
    const niv = new Float32Array(NC), mat = new Uint8Array(NC), lado = new Uint8Array(NC), ocup = new Uint8Array(NC), luz = new Float32Array(NC), alzado = new Float32Array(NC);
    const F = function* (f, sal, o) { const a = new Float32Array(NC); for (let c = 0; c < NC; c++) { a[c] = pxFbm(cen[c], f, s + sal, o); if ((c & 511) === 511) yield 'ruido'; } return a; };
    const obj = {}, pon = (k, it) => { (obj[k] = obj[k] || []).push(it); };
    const vecinos = (c) => [vec[c * 4], vec[c * 4 + 1], vec[c * 4 + 2], vec[c * 4 + 3]];
    const az = (c, k) => pxHash(c, k, 17, s);
    const esAgua = (c) => mat[c] === M.AGUA || mat[c] === M.LAVA;
    const poner = (c, l, m, ld) => { niv[c] = l; mat[c] = m; lado[c] = ld; };
    // separa puntos al azar sobre la esfera
    const elegir = (n, ok, sep) => { const out = []; for (let t = 0; t < n * 80 && out.length < n; t++) { const c = celda(R.dir()); if (ok(c) && !out.some((o) => pxDot(cen[o], cen[c]) > Math.cos(sep))) out.push(c); } return out; };
    const margen = (c, m) => { const [, i, j] = ij(c); return i >= m && j >= m && i < N - m && j < N - m; };
    const rect = (c, r, fn) => { const [f, i, j] = ij(c); for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < N && y < N) fn(id(f, x, y), a, b); } };
    const cerca = (fuentes, dmax, ok) => { const d = new Map(fuentes.map((c) => [c, 0])), cola = fuentes.slice(); for (let q = 0; q < cola.length; q++) { const c = cola[q], k = d.get(c); if (k >= dmax) continue; for (const n of vecinos(c)) if (!d.has(n) && (!ok || ok(n, c))) { d.set(n, k + 1); cola.push(n); } } return d; };
    const altoM = Math.max(2, v.alto * escH);

    if (av || hielo || neon) {
      const E1 = yield* F(v.estilo === 'archipiélago' || v.estilo === 'canales' ? 2.1 : 1.35, 0, 4), E2 = yield* F(3.6, 9, 2), Mt = yield* F(1.9, 31, 3), Rio = yield* F(1.7, 77, 3);
      const E = E1.map((x, c) => 0.76 * x + 0.24 * E2[c]), q0 = pxCuantil(E, v.mar), qm = pxCuantil(E, 0.995);
      const mm = Mt.map((x) => 1 - Math.abs(2 * x - 1)), m0 = pxCuantil(mm, neon ? 0.72 : 0.7), m1 = pxCuantil(mm, 0.975);
      const suaves = v.estilo === 'mesetas' || v.estilo === 'terrazas' ? 3.6 : neon ? 1.2 : 2.4;
      for (let c = 0; c < NC; c++) {
        if ((c & 511) === 511) yield 'casillas';
        const t = (E[c] - q0) / (qm - q0);
        if (t < 0) { poner(c, NAGUA, M.AGUA, M.AGUA); continue; }
        const mo = pxPaso(mm[c], m0, m1) * pxPaso(t, 0.08, 0.38);
        let l = 1 + Math.floor(Math.pow(t, 1.15) * suaves * Math.max(0.75, escH)) + Math.round(Math.pow(mo, neon ? 1.6 : 1.15) * altoM);
        const rio = Math.abs(Rio[c] - 0.5) < 0.0075 / Math.max(0.6, escH) && l <= 3 && !neon;
        if (rio) { poner(c, NAGUA, M.AGUA, M.AGUA); continue; }
        if (hielo && l >= 2 && az(c, 40) < 0.02 && mo > 0.2) l += 2 + Math.round(az(c, 41) * 2 * escH);
        poner(c, l, M.HIERBA, M.TIERRA);
      }
      const nieve = 1 + Math.max(3, Math.round(altoM * 0.72 + 1)), Lago = hielo ? yield* F(2.6, 44, 2) : null, qL = hielo ? pxCuantil(Lago, 0.86) : 0;
      for (let c = 0; c < NC; c++) {
        if ((c & 511) === 511) yield 'casillas';
        if (esAgua(c)) continue;
        const l = niv[c], vs = vecinos(c), junto = vs.some(esAgua), baj = Math.max(...vs.map((n) => l - niv[n])), arr = Math.max(...vs.map((n) => niv[n] - l));
        if (neon) { mat[c] = M.PISO; lado[c] = M.PISO; continue; }
        if (hielo) { mat[c] = Lago[c] > qL && l <= 3 ? M.HIELO : l > 3 + escH * 2 && baj >= 2 ? M.HIELO : M.NIEVE; lado[c] = l > 3 ? M.HIELO : M.ROCA; continue; }
        if (l >= nieve) { mat[c] = M.NIEVE; lado[c] = M.ROCA; }
        else if (l >= 4 && (baj >= 1 || arr >= 2 || az(c, 3) < 0.5)) { mat[c] = M.ROCA; lado[c] = M.ROCA; }
        else if (junto && l <= 1 && az(c, 4) < 0.75) { mat[c] = M.ARENA; lado[c] = M.TIERRA; }
      }
      if (hielo) { // banquisa: placas flotantes separadas por grietas de agua
        const P = Array.from({ length: Math.round(95 * escH * escH) }, () => R.dir()), xs = yield* F(2.2, 90, 2), qx = pxCuantil(xs, v.estilo === 'banquisa' ? 0.3 : 0.55);
        for (let c = 0; c < NC; c++) {
          if ((c & 511) === 511) yield 'casillas';
          if (mat[c] !== M.AGUA) continue;
          let d1 = 9, d2 = 9, k1 = 0; const p = cen[c];
          for (let i = 0; i < P.length; i++) { const d = 1 - (p[0] * P[i][0] + p[1] * P[i][1] + p[2] * P[i][2]); if (d < d1) { d2 = d1; d1 = d; k1 = i; } else if (d < d2) d2 = d; }
          if (Math.sqrt(2 * d2) - Math.sqrt(2 * d1) > q4 * 0.95 && xs[c] > qx) poner(c, 0.8, pxHash(k1, 2, 1, s) < 0.75 ? M.NIEVE : M.HIELO, M.HIELO);
        }
      }
    } else if (des) {
      const w1 = yield* F(1.6, 3, 2), E = yield* F(1.5, 0, 3), Me = yield* F(1.9, 21, 3), xs = yield* F(4.5, 60, 2), ej = R.dir(), qA = pxCuantil(E, 0.05), qMe = pxCuantil(Me, v.estilo === 'cañones' ? 0.66 : 0.86), qMx = pxCuantil(Me, 0.985);
      for (let c = 0; c < NC; c++) {
        if ((c & 511) === 511) yield 'casillas';
        const p = cen[c], du = 0.5 + 0.5 * Math.sin(pxDot(p, ej) * 15 + w1[c] * 13 + xs[c] * 2.2);
        if (E[c] < qA) { poner(c, NAGUA, M.AGUA, M.AGUA); continue; }
        let l = 1 + Math.floor(Math.pow(du, 1.3) * (v.estilo === 'dunas' ? 3.4 : 2.1) * Math.max(0.7, escH) + E[c] * 0.6), m = M.ARENA, ld = M.ARENA;
        const cerO = E[c] - qA; if (cerO < 0.05) l = 1;
        const me = Me[c] > qMe && cerO > 0.06 ? 1 + Math.floor((Me[c] - qMe) / (qMx - qMe) * 1.99) : 0;
        if (me > 0) { l = Math.round((me === 1 ? 2.6 : 4.6) * Math.max(0.75, escH) * (v.estilo === 'cañones' ? 1.15 : 1)) + 1; m = me === 1 ? M.ESTRATO : M.CAMINO; ld = M.ESTRATO; }
        if (cerO < 0.03) { m = az(c, 1) < 0.7 ? M.HIERBA : M.ARENA; ld = M.TIERRA; }
        poner(c, l, m, ld);
      }
      // pirámides escalonadas en el propio terreno
      const nP = v.estilo === 'pirámides' ? 9 : 4, hP = Math.max(3, Math.round(7 * escH));
      for (const c of elegir(nP, (x) => margen(x, hP + 1) && !esAgua(x), 0.42)) {
        const h = Math.max(3, Math.round(hP * (0.6 + 0.4 * R()))), b = Math.max(1, Math.min(...[0, 1, 2, 3].map((k) => (esAgua(vec[c * 4 + k]) ? 1 : niv[vec[c * 4 + k]]))));
        rect(c, h, (n, x, y) => { const d = Math.max(Math.abs(x), Math.abs(y)); if (d > h) return; const l = b + (h - d); poner(n, d === h ? b : l, d === 0 ? M.ORO : d === h ? M.CAMINO : M.ESTRATO, M.ESTRATO); ocup[n] = 1; });
      }
    } else { // cripta: salas de Voronoi con muros almenados, puertas y fosas
      const nS = Math.round((v.estilo === 'laberinto' ? 95 : v.estilo === 'fosas' ? 46 : 58) * Math.min(1, 0.25 + escH * 0.8)), ce = [], xs = yield* F(3.4, 5, 2);
      for (let t = 0; ce.length < nS && t < nS * 40; t++) { const p = R.dir(); if (ce.every((o) => pxDot(o.p, p) < Math.cos(1.45 / Math.sqrt(nS)))) ce.push({ p, tipo: 0 }); }
      ce.forEach((o, i) => { const h = pxHash(i, 3, 3, s); o.tipo = h < (v.estilo === 'fosas' ? 0.42 : 0.2) ? 1 : h < 0.55 ? 2 : h < 0.66 ? 3 : h < 0.82 ? 4 : 5; o.h = pxHash(i, 7, 1, s); });
      const an = Math.max((baja ? 0.8 : 1.25) * q4, 0.045), puertas = new Set(), sala = new Int16Array(NC), bor = new Float32Array(NC), d0 = new Float32Array(NC);
      const hM = Math.max(2, Math.round(2.6 * Math.max(0.8, escH)));
      for (let c = 0; c < NC; c++) {
        if ((c & 511) === 511) yield 'casillas';
        const p = cen[c], a = [9, 9, 0, 0];
        for (let i = 0; i < ce.length; i++) { const d = Math.sqrt(Math.max(0, 2 - 2 * pxDot(p, ce[i].p))) * (0.94 + 0.12 * xs[c]); if (d < a[0]) { a[1] = a[0]; a[3] = a[2]; a[0] = d; a[2] = i; } else if (d < a[1]) { a[1] = d; a[3] = i; } }
        sala[c] = a[2]; bor[c] = a[1] - a[0]; d0[c] = a[0];
        const [x, y] = [ce[a[2]], ce[a[3]]], me = pxNorm([x.p[0] + y.p[0], x.p[1] + y.p[1], x.p[2] + y.p[2]]);
        const puerta = pxHash(Math.min(a[2], a[3]), Math.max(a[2], a[3]), 9, s) < 0.72 && pxDot(p, me) > Math.cos(q4 * 1.7);
        if (bor[c] < an && !puerta) { const alm = (ij(c)[1] + ij(c)[2]) % 2; poner(c, 1 + hM + (alm && bor[c] < an * 0.6 && !baja ? 1 : 0), M.MURO, M.MURO); ocup[c] = 2; }
        else poner(c, 1, puerta ? M.CAMINO : M.LOSA, M.ROCA);
        if (puerta) puertas.add(c);
      }
      for (let c = 0; c < NC; c++) {
        if ((c & 511) === 511) yield 'casillas';
        if (ocup[c]) continue;
        const o = ce[sala[c]], [, i, j] = ij(c), dentro = bor[c] > an + q4 * 2.2;
        if (o.tipo === 1 && bor[c] > an + q4 * 1.6) { poner(c, 0.35, M.LAVA, M.ROCA); ocup[c] = 1; }
        else if (o.tipo === 2) { if (az(c, 5) < 0.72) mat[c] = M.MUSGO; if (dentro && az(c, 6) < 0.13) { pon('seta', { c, az: az(c, 7) }); ocup[c] = 1; luz[c] = 0.65; } }
        else if (o.tipo === 3) { if (dentro) { mat[c] = M.ORO; niv[c] = 1 + Math.floor(az(c, 8) * 2.2 * Math.max(0, 1 - d0[c] / (0.3))) * 0.5; } }
        else if (o.tipo === 4) { if (dentro && i % 3 === 0 && j % 3 === 1) { pon('tumba', { c, az: az(c, 9), rot: 0 }); ocup[c] = 1; } }
        else if (o.tipo === 5 && dentro && i % 4 === 1 && j % 4 === 1) { pon(az(c, 10) < 0.3 ? 'columnaR' : 'columna', { c, az: az(c, 11), esc: 1.15 }); ocup[c] = 1; }
      }
      ce.forEach((o) => { const c = celda(o.p); if (o.tipo === 3 && !ocup[c]) { pon('cofre', { c, az: 0.5, esc: 1.7, rot: R.int(0, 3) }); ocup[c] = 1; } });
      // antorchas sobre los muros que dan a una sala
      const pA = [0.1, 0.13, 0.17, 0.22, 0.27, 0.32][civ];
      for (let c = 0; c < NC; c++) if (ocup[c] === 2 && niv[c] <= 1 + hM && vecinos(c).some((n) => ocup[n] !== 2) && az(c, 12) < pA * (40 / N) && !vecinos(c).some((n) => ocup[n] === 3)) { ocup[c] = 3; pon('antorcha', { c, az: az(c, 13) }); }
    }

    /* ---------- 2. civilización: ruinas, pueblos, castillos, caminos y farolas ---------- */
    yield '2';
    const llano = (c, m) => !esAgua(c) && !ocup[c] && margen(c, m) && niv[c] <= 3;
    const aplana = (c, r, m) => { const l = Math.max(1, Math.round(niv[c])); rect(c, r, (n, a, b) => { niv[n] = l; mat[n] = m(a, b); lado[n] = neon ? M.PISO : cripta ? M.ROCA : hielo ? M.ROCA : des ? M.ESTRATO : M.TIERRA; ocup[n] = 1; }); };
    const suelo = neon ? M.PISO : hielo ? M.NIEVE : des ? M.ARENA : cripta ? M.LOSA : M.HIERBA;
    const lamp = [], casas = cripta ? ['tienda', 'casa'] : ['casa', 'casa', 'tienda'];
    const rCast = Math.max(2, Math.ceil(5.5 * vx / q4)), rCasa = Math.max(1, Math.round(2.3 * vx / q4));
    if (civ === 1) for (const c of elegir(baja ? 6 : 12, (x) => llano(x, 2), 0.35)) { aplana(c, 1, (a, b) => (az(c * 7 + a * 3 + b, 20) < 0.6 ? M.CAMINO : suelo)); pon(R.chance(0.6) ? 'ruina' : 'columnaR', { c, az: R(), rot: R.int(0, 3), esc: 1.1 }); }
    const nPue = [0, 0, 5, 9, 13, 17][civ], pueblos = civ >= 2 ? elegir(nPue, (x) => llano(x, rCast + 1), cripta ? 0.36 : 0.4) : [];
    pueblos.forEach((c, k) => {
      const grande = civ >= 3 && k % (baja ? 5 : civ >= 4 && !media ? 2 : 3) === 0;
      if (grande) {
        aplana(c, rCast, (a, b) => (Math.max(Math.abs(a), Math.abs(b)) === rCast ? M.CAMINO : suelo));
        const cual = neon ? 'rascacielos' : des && k % 4 === 0 ? 'templo' : 'castillo';
        if (neon) { rect(c, rCast - 1, (n, a, b) => { if ((a + rCast) % 2 === 0 && (b + rCast) % 2 === 0) pon(az(n, 21) < 0.3 ? 'rascacielosA' : az(n, 21) < 0.65 ? 'rascacielos' : 'rascacielosB', { c: n, az: az(n, 22), rot: R.int(0, 3), esc: 0.92 }); }); }
        else pon(civ === 5 && k === 0 ? 'castilloA' : cual, { c, az: R(), rot: R.int(0, 3), tin: R.int(0, 2), hund: 0.35, esc: cual === 'templo' ? 1.15 : 1 });
        rect(c, rCast, (n) => { luz[n] = Math.max(luz[n], 0.6); }); lamp.push(c);
      } else {
        const paso = rCasa * 2 + 1, huecos = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]], nc = Math.min(8, 2 + civ + R.int(0, 2)), [f, i, j] = ij(c);
        mat[c] = M.CAMINO; ocup[c] = 1; pon('farol', { c, az: R(), esc: 1.1 }); lamp.push(c);
        for (let h = 0; h < nc; h++) {
          const [a, b] = huecos[h], x = i + a * paso, y = j + b * paso; if (x < rCasa || y < rCasa || x >= N - rCasa || y >= N - rCasa) continue;
          const n = id(f, x, y); if (esAgua(n) || ocup[n] || Math.abs(niv[n] - niv[c]) > 2) continue;
          let mal = false; rect(n, rCasa, (o) => { if (esAgua(o) || (ocup[o] && o !== c)) mal = true; }); if (mal) continue;
          aplana(n, rCasa, () => suelo);
          if (neon) pon(az(n, 23) < 0.5 ? 'rascacielosB' : 'casa', { c: n, az: az(n, 24), rot: 0, tin: R.int(0, 2) });
          else pon(baja ? 'casaS' : R.pick(casas), { c: n, az: az(n, 24), rot: a > 0 ? 3 : a < 0 ? 1 : b > 0 ? 2 : 0, tin: R.int(0, 2), hund: 0.2 });
          for (let e = 1; e < paso; e++) { const w = id(f, i + a * e, j + b * e); if (!esAgua(w) && !ocup[w]) { mat[w] = M.CAMINO; ocup[w] = 1; } }
          lamp.push(n);
        }
      }
    });
    if (civ >= 3 && !cripta && pueblos.length > 1) { // caminos entre pueblos (Dijkstra por cubos) y puentes sobre el agua
      const costo = (a, b) => (esAgua(b) ? 5 : 1) + 3 * Math.abs(Math.max(1, niv[a]) - Math.max(1, niv[b])) + (mat[b] === M.CAMINO ? -0.5 : 0);
      const ruta = function* (a, b) {
        const d = new Map([[a, 0]]), pr = new Map(), cub = [[a]];
        for (let k = 0; k < cub.length && k < 240; k++) for (const c of (k % 12 === 11 && (yield 'caminos'), cub[k] || [])) {
          if (Math.floor(d.get(c)) !== k) continue; if (c === b) { const o = []; for (let x = b; x !== undefined; x = pr.get(x)) o.push(x); return o; }
          for (const n of vecinos(c)) { if (ocup[n] && mat[n] !== M.CAMINO && n !== b) continue; const w = d.get(c) + costo(c, n); if (w < (d.get(n) ?? 1e9)) { d.set(n, w); pr.set(n, c); (cub[Math.floor(w)] = cub[Math.floor(w)] || []).push(n); } }
        }
        return null;
      };
      const hechas = new Set();
      for (const a of pueblos) {
        yield 'caminos'; const prox = pueblos.filter((b) => b !== a).sort((x, y) => pxDot(cen[y], cen[a]) - pxDot(cen[x], cen[a])).slice(0, civ >= 4 ? 2 : 1);
        for (const b of prox) {
          const k = Math.min(a, b) + ':' + Math.max(a, b); if (hechas.has(k)) continue; hechas.add(k);
          const r = yield* ruta(a, b); if (!r) continue;
          r.forEach((c, i) => {
            if (esAgua(c)) { poner(c, 1, M.MADERA, M.MADERA); ocup[c] = 1; } else if (mat[c] !== M.PISO || neon) { if (!ocup[c]) { mat[c] = M.CAMINO; ocup[c] = 1; } }
            if (i % 5 === 2) { const l = vecinos(c).find((n) => !ocup[n] && !esAgua(n) && niv[n] === niv[c]); if (l !== undefined) { pon('farol', { c: l, az: az(l, 25) }); ocup[l] = 1; lamp.push(l); } }
          });
        }
      }
    }
    const fuentes = lamp.concat((obj.antorcha || []).map((o) => o.c));
    if (fuentes.length) { const dl = Math.max(2, Math.round((cripta ? 4 : 3.4) * escH)); for (const [c, k] of cerca(fuentes, dl, cripta ? (n, de) => niv[n] <= niv[de] + 0.6 : null)) luz[c] = Math.max(luz[c], (cripta ? 0.95 : 0.85) * Math.pow(1 - k / (dl + 1), 0.8)); }

    /* ---------- 3. naturaleza ---------- */
    yield '3';
    const pasoN = baja ? 0.42 : media ? 0.7 : 1, libre = (c) => !ocup[c] && !esAgua(c), B = yield* F(2.7, 55, 3), qB = pxCuantil(B, 1 - v.bosque);
    for (let c = 0; c < NC; c++) {
      if ((c & 511) === 511) yield 'casillas';
      if (!libre(c)) continue; const a = az(c, 30), vs = vecinos(c), pegado = vs.some((n) => ocup[n] === 4), l = niv[c];
      if (av && mat[c] === M.HIERBA) {
        if (!pegado && a < (B[c] > qB ? 0.5 : 0.03) * pasoN && l < 5) { pon(l >= 3 || B[c] > qB + 0.06 ? 'pino' : 'arbol', { c, az: az(c, 31), rot: R.int(0, 3), tin: pxHash(Math.floor(B[c] * 40), 1, 1, s) < 0.3 ? 1 : 0, esc: 0.9 + 0.25 * az(c, 32) }); ocup[c] = 4; alzado[c] = 2; }
        else if (a > 0.86) mat[c] = M.FLORES;
      } else if (hielo && mat[c] === M.NIEVE && l < 5 && l >= 1) {
        if (!pegado && a < (B[c] > qB ? 0.34 : 0.02) * pasoN) { pon('pinoN', { c, az: az(c, 31), rot: R.int(0, 3), esc: 0.9 + 0.3 * az(c, 32) }); ocup[c] = 4; alzado[c] = 2; }
        else if (!pegado && a > 0.988) { pon('cristalH', { c, az: az(c, 33), rot: R.int(0, 3), esc: 0.9 + az(c, 34) * 0.7 }); ocup[c] = 4; alzado[c] = 2; }
      } else if (neon && l <= 2) {
        if (!pegado && a < (B[c] > qB ? 0.075 : 0.008) * pasoN) { pon('palmeraN', { c, az: az(c, 31), rot: R.int(0, 1), esc: 1 }); ocup[c] = 4; }
        else if (!pegado && a > 0.992) { pon('cristal', { c, az: az(c, 33), rot: R.int(0, 3), esc: 1 }); ocup[c] = 4; }
      } else if (des) {
        if (mat[c] === M.HIERBA && !pegado && a < 0.42) { pon('palmera', { c, az: az(c, 31), rot: R.int(0, 3) }); ocup[c] = 4; alzado[c] = 2; }
        else if (mat[c] === M.ARENA && !pegado && a < 0.022 * pasoN) { pon('cactus', { c, az: az(c, 31), rot: R.int(0, 1), esc: 0.95 + 0.3 * az(c, 32) }); ocup[c] = 4; alzado[c] = 1; }
      }
    }
    if (neon) for (const c0 of elegir(baja ? 3 : 6, (x) => libre(x) && niv[x] <= 2 && margen(x, 4), 0.5)) rect(c0, 2, (n) => { if (libre(n)) { pon('barra', { c: n, az: az(n, 35), fz: 0.45 + 0.55 * az(n, 36) }); ocup[n] = 4; luz[n] = 0.25; } });
    for (const c of elegir(baja ? 6 : 16, (x) => libre(x) && niv[x] <= 4, 0.25)) { pon('bicho', { c, az: R(), rot: R.int(0, 3), esc: 0.72 }); ocup[c] = 4; }

    /* ---------- 4. texturas de datos y materiales ---------- */
    yield '4';
    const rgba = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255, 255];
    const rt = new Uint8Array(4 * 32 * 4); PX_RAMPAS.forEach((r, m) => r.forEach((k, i) => rt.set(rgba(pal.c[k]), (m * 4 + i) * 4)));
    const tex = (d, w, h, srgb) => { const t = T(new THREE.DataTexture(d, w, h, THREE.RGBAFormat, THREE.UnsignedByteType)); t.magFilter = t.minFilter = THREE.NearestFilter; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
    const tRampas = tex(rt, 4, 32, true);
    let lmax = 0; const at = new Uint8Array(NC * 4);
    for (let c = 0; c < NC; c++) { if ((c & 2047) === 2047) yield 'alturas'; const [f, i, j] = ij(c), o = (j * 6 * N + f * N + i) * 4, g = niv[c] + alzado[c] * (0.5 * Math.PI / 80) / hs * 1.6; at[o] = Math.round(niv[c] * 4); at[o + 1] = Math.round(g * 4); at[o + 3] = 255; if (g > lmax) lmax = g; }
    const tAlt = tex(at, 6 * N, N, false);
    // nubes: su propia rejilla, más gruesa
    const Nc = Math.max(12, Math.round(N * 0.8)), Rn = Math.min(1.15, radio(1 + altoM * 0.55) + hs * 1.6), hayN = v.nubosidad > 0.01;
    let gNube = null, tNube = tAlt;
    if (hayN) {
      yield 'nubes'; const Gn = yield* pxRejilla(Nc), nn = new Float32Array(Gn.NC), a = new Float32Array(Gn.NC);
      for (let c = 0; c < Gn.NC; c++) { if ((c & 511) === 511) yield 'nubes'; const p = Gn.cen[c]; a[c] = 0.62 * pxFbm([p[0], p[1] * 1.7, p[2]], 3.3, s + 200, 2) + 0.38 * pxFbm(p, 7.5, s + 230, 1); }
      yield 'nubes'; const q0 = pxCuantil(a, 1 - v.nubosidad), nt = new Uint8Array(Gn.NC * 4);
      for (let c = 0; c < Gn.NC; c++) nn[c] = a[c] > q0 ? 1 : 0;
      for (let k = 1; k < 3; k++) { yield 'nubes'; const m = nn.slice(); for (let c = 0; c < Gn.NC; c++) if (m[c] === k && [0, 1, 2, 3].every((e) => m[Gn.vec[c * 4 + e]] >= k)) nn[c] = k + 1; } // cojines: más altas hacia el centro
      for (let c = 0; c < Gn.NC; c++) { const [f, i, j] = Gn.ij(c); nt[(j * 6 * Nc + f * Nc + i) * 4] = nn[c] > 0 ? 255 : 0; }
      tNube = tex(nt, 6 * Nc, Nc, false);
      const hn = Math.PI / 2 / Nc * 0.62, mm = new Uint8Array(Gn.NC).fill(neon ? M.LUNA : M.NUBE);
      gNube = T(yield* pxMallaRejilla(THREE, Gn, nn, { suelo: 0, radio: (l) => Rn + l * hn, mat: mm, lado: mm }));
    }
    const uGiroN = { value: new THREE.Vector2(1, 0) };
    const U = {
      uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uRampas: { value: tRampas }, uAlturas: { value: tAlt }, uNubes: { value: tNube },
      uN: { value: N }, uR0: { value: R0 }, uHs: { value: hs }, uRmax: { value: radio(lmax) }, uNc: { value: Nc }, uRn: { value: Rn }, uGiroN,
      uNoche: { value: new THREE.Vector3(...pal.noche).multiplyScalar(neon ? 0.85 : hielo ? 0.5 : 0.64) }, uFuego: { value: C(v.civColor) }, uNeonA: { value: C(pal.c[13]) }, uNeonB: { value: C(pal.c[12]) }, uLunaLuz: { value: 1 },
    };
    const material = (d) => T(new THREE.ShaderMaterial({ vertexShader: PX_VERT, fragmentShader: PX_FRAG, uniforms: U, defines: Object.assign({ TX: '8.0', PASOS: 0 }, d) }));
    const pasos = baja ? 5 : media ? 9 : 14, conN = hayN && !baja ? { NUBES: 1 } : {};
    const root = new THREE.Group(), fixed = new THREE.Group();

    /* ---------- 5. terreno y nubes ---------- */
    yield '5';
    const gT = T(yield* pxMallaRejilla(THREE, G, niv, { suelo: -1, radio, mat, lado, luz: Uint8Array.from(luz, (x) => Math.round(Math.min(1, x) * 255)) }));
    const suelos = new THREE.Mesh(gT, material(Object.assign({ PASOS: pasos }, conN))); suelos.name = 'bloques'; root.add(suelos);
    let nubes = null;
    if (hayN) { nubes = new THREE.Mesh(gNube, material({ TX: '4.0' })); nubes.material.side = THREE.DoubleSide; nubes.name = 'nubes'; root.add(nubes); }

    /* ---------- 6. objetos de vóxeles instanciados ---------- */
    yield '6';
    const mObj = {}; const matObj = (anim, extra = {}) => { const k = anim + JSON.stringify(extra); return (mObj[k] = mObj[k] || material(Object.assign({ TX: '4.0', OBJ: 1, ANIM: anim, PASOS: extra.LUNA ? 0 : baja ? 0 : Math.min(8, pasos) }, extra.LUNA ? {} : conN, extra))); };
    const mx = new THREE.Matrix4(), rx = new THREE.Matrix4(), vX = new THREE.Vector3(), vY = new THREE.Vector3(), vZ = new THREE.Vector3();
    const marco = (c, rot, r, e, ex = 1, ey = 1) => { // base local de la casilla: x = +u, y = arriba
      const a = esqDe(c, 0), b = esqDe(c, 1), d = esqDe(c, 2), g = esqDe(c, 3), p = cen[c];
      vY.set(p[0], p[1], p[2]); vX.set(b[0] + d[0] - a[0] - g[0], b[1] + d[1] - a[1] - g[1], b[2] + d[2] - a[2] - g[2]); vX.addScaledVector(vY, -vX.dot(vY)).normalize(); vZ.crossVectors(vX, vY);
      mx.makeBasis(vX, vY, vZ); if (rot) mx.multiply(rx.makeRotationY(rot * Math.PI / 2));
      mx.scale(vZ.set(e * ex, e * ey, e * ex)); mx.setPosition(p[0] * r, p[1] * r, p[2] * r); return mx;
    };
    const inst = (geo, matl, lista, nombre, padre, poner2) => {
      T(geo); const im = T(new THREE.InstancedMesh(geo, matl, lista.length)), ins = new Float32Array(lista.length * 4);
      lista.forEach((it, i) => { im.setMatrixAt(i, poner2(it, i)); ins.set([it.az ?? 0.5, it.tin ?? 0, it.fz ?? 0, it.luz ?? 0], i * 4); });
      geo.setAttribute('aIns', new THREE.InstancedBufferAttribute(ins, 4)); im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.name = nombre; padre.add(im); return im;
    };
    // modelos ligeros: [nombre, escala]. En detalle medio, dos de cada tres árboles también los usan.
    const simple = { arbol: ['arbolS', 1.55], pino: ['pinoS', 1.55], pinoN: ['pinoS', 1.55], casa: ['casaS', 1.5], tienda: ['casaS', 1.5], castillo: ['castilloS', 1.55], castilloA: ['castilloS', 1.9], rascacielos: ['rascacielosS', 1.6], rascacielosA: ['rascacielosS', 2], rascacielosB: ['rascacielosS', 1.15] };
    const TOPE = baja ? { antorcha: 80, farol: 22, arbol: 26, pino: 26, pinoN: 30, seta: 12, rascacielosB: 14, casa: 16, tienda: 8, bicho: 4, cristalH: 6 } : media ? { antorcha: 200, arbol: 84, pino: 78, pinoN: 110, farol: 60 } : { arbol: 300, pino: 300, pinoN: 420, antorcha: 420 };
    for (const [k, n] of Object.entries(TOPE)) if (obj[k] && obj[k].length > n) { const l = obj[k], m = l.length; obj[k] = Array.from({ length: n }, (_, i) => l[Math.floor(i * m / n)]); }
    if (media) for (const k of ['arbol', 'pino', 'pinoN']) if (obj[k]) { obj[k + '~'] = obj[k].filter((_, i) => i % 3); obj[k] = obj[k].filter((_, i) => i % 3 === 0); }
    const especial = { rascacielos: () => PX_MOD.rascacielos(12), rascacielosA: () => PX_MOD.rascacielos(19), rascacielosB: () => PX_MOD.rascacielos(7), castilloA: () => PX_MOD.castillo(6) };
    for (const [k, lista] of Object.entries(obj)) {
      yield 'objetos';
      if (k === 'barra') {
        const e = q4 * 0.78; const g = pxMallar(THREE, pxCapas('n')); g.attributes.aInf.array.forEach((_, i, a) => { if (i % 4 < 2) a[i] = M.BARRA; });
        inst(g, matObj(3), lista, k, root, (it) => marco(it.c, 0, radio(niv[it.c]), e, 1, hs / e)); continue;
      }
      if (!lista.length) continue;
      const k0 = k.replace('~', ''), lig = (baja || k !== k0) && simple[k0], cual = lig ? simple[k0][0] : k0, ench = lig ? simple[k0][1] : 1, capas = (especial[cual] || PX_MOD[cual])();
      inst(pxMallar(THREE, capas), matObj(k === 'bicho' ? 2 : 0, k === 'antorcha' || k === 'farol' ? { BRILLA: 1 } : {}), lista, k, root,
        (it) => marco(it.c, it.rot || 0, radio(niv[it.c]) - (it.hund || 0) * hs, vx * (it.esc || 1) * ench * (k === 'seta' || k === 'antorcha' ? 1.15 : 1)));
    }
    yield 'monedas'; // monedas en arco sobre el terreno
    {
      const lista = [], nA = Math.round(v.monedas * (baja ? 1 : 1.8)), Rb = pxRng(s ^ 0xc01);
      for (let a = 0; a < nA; a++) {
        const p = Rb.dir(), t = pxNorm(pxCruz(p, Rb.dir())), n = Rb.int(5, 8), paso = 0.075;
        for (let i = 0; i < n; i++) { const w = (i - (n - 1) / 2) * paso, d = pxNorm([p[0] * Math.cos(w) + t[0] * Math.sin(w), p[1] * Math.cos(w) + t[1] * Math.sin(w), p[2] * Math.cos(w) + t[2] * Math.sin(w)]), c = celda(d); lista.push({ d, c, az: i / 12, alto: 0.06 + 0.075 * (1 - Math.pow(2 * i / (n - 1) - 1, 2)) }); }
        // los arcos respetan el relieve más alto que cruzan
        const top = Math.max(...lista.slice(-n).map((o) => Math.max(1, niv[o.c] + alzado[o.c]))); lista.slice(-n).forEach((o) => { o.r = radio(top) + o.alto; });
      }
      const g = pxMallar(THREE, baja ? PX_MOD.monedaS() : PX_MOD.moneda(), { cy: baja ? 1.5 : 2.5, abajo: 1 });
      inst(g, matObj(1, { BRILLA: 1 }), lista, 'monedas', root, (it) => { vY.set(it.d[0], it.d[1], it.d[2]); vX.set(0.3, 1, 0.2).cross(vY).normalize(); vZ.crossVectors(vX, vY); mx.makeBasis(vX, vY, vZ); const e = vx * (baja ? 0.8 : 0.5); mx.scale(vZ.set(e, e, e)); mx.setPosition(it.d[0] * it.r, it.d[1] * it.r, it.d[2] * it.r); return mx; });
    }

    /* ---------- 7. arcoíris por escalones y auroras por franjas ---------- */
    yield '7';
    if (v.arco) {
      const Ra = pxRng(s ^ 0xa4c0), ps = [], ab = [], ix = [], cel2 = vx * (baja ? 2 : 1.15), nB = 7, r1 = Math.round((baja ? 9 : 16)), r0 = r1 - nB * (baja ? 1 : 1); let n = 0;
      for (let k = 0; k < (baja ? 1 : 2); k++) {
        const p = k === 0 ? pxNorm([0.55 * Ra.sign(), 0.5, 0.75]) : Ra.dir(), t = pxNorm(pxCruz(p, Ra.dir())), bt = pxCruz(p, t), base = radio(1) * 0.985, ci = 0.72, si = 0.69 * Ra.sign();
        for (let x = -r1; x <= r1; x++) for (let y = 0; y <= r1; y++) {
          const rr = Math.hypot(x, y); if (rr < r0 || rr >= r1) continue; const b = Math.min(6, Math.floor((r1 - rr) / (r1 - r0) * nB));
          const P = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(([i, j]) => { const X = (x + i) * cel2, h = (y + j) * cel2 - 0.02, Y = base + h * ci, Z = h * si; return [0, 1, 2].map((e) => p[e] * Y + t[e] * X + bt[e] * Z); });
          for (const q of P) { ps.push(...q); ab.push(b, 0.55 + 0.45 * Math.min(1, y / 4)); } ix.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
        }
      }
      const g = T(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(ab, 2)); g.setIndex(ix);
      const ban = pal.mono ? [3, 4, 9, 4, 3, 4, 9].map((k) => C(pal.c[k])) : [0xf0504a, 0xff9a3c, 0xffe04a, 0x62d860, 0x3aa8f0, 0x5566e0, 0xb060e0].map(C);
      const m = new THREE.Mesh(g, T(new THREE.ShaderMaterial({ vertexShader: PX_ARCO_VERT, fragmentShader: PX_ARCO_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uBandas: { value: ban } } })));
      m.renderOrder = 2; m.name = 'arcoiris'; root.add(m);
    }
    if (hielo || neon) {
      const nS = baja ? 90 : 200, ps = [], aa = [], ix = []; let n = 0; const Ra = pxRng(s ^ 0xa6);
      for (const sg of hielo ? [1, -1] : [1]) {
        const a1 = Ra.range(0.05, 0.12), k1 = Ra.int(2, 4), f1 = Ra.range(0, 6);
        for (let i = 0; i < nS; i++) {
          const co = (t) => { const a = t / nS * Math.PI * 2, col = Math.round((0.42 + a1 * Math.sin(k1 * a + f1) + 0.05 * Math.sin(5 * a)) / q4 * 2) * q4 / 2; return [Math.sin(col) * Math.cos(a), sg * Math.cos(col), Math.sin(col) * Math.sin(a)]; };
          const p = co(i), q = [co(i)[0], co(i)[1], co(i)[2]], a2 = (i + 1) / nS * Math.PI * 2, sc = Math.hypot(p[0], p[2]); q[0] = sc * Math.cos(a2); q[2] = sc * Math.sin(a2);
          const lo = Rn + 0.02, hi = lo + 0.17;
          for (const [d, r, y] of [[p, lo, 0], [q, lo, 0], [q, hi, 1], [p, hi, 1]]) { ps.push(d[0] * r, d[1] * r, d[2] * r); aa.push(i + 0.5, y * 0.9999, sg); }
          ix.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4;
        }
      }
      const g = T(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(ps, 3)); g.setAttribute('aA', new THREE.Float32BufferAttribute(aa, 3)); g.setIndex(ix);
      const m = new THREE.Mesh(g, T(new THREE.ShaderMaterial({ vertexShader: PX_AURORA_VERT, fragmentShader: PX_AURORA_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uLightDir: ctx.uLightDir, uTime: ctx.uTime, uA: { value: C(neon ? pal.c[13] : pal.c[9]) }, uB: { value: C(neon ? pal.c[12] : pal.c[13]) } } })));
      m.renderOrder = 4; m.name = 'aurora'; root.add(m);
    }

    yield '8';
    /* ---------- 8. cielo propio: lunas, anillo de bloques, tráfico y barra de energía ---------- */
    const lunas = [], naves = [];
    for (const L of v.lunasV) {
      const piv = new THREE.Group(); piv.rotation.set(L.incl * 0.5, 0, L.incl); const orb = new THREE.Group(); orb.rotation.y = L.fase; piv.add(orb); fixed.add(piv);
      let m;
      if (L.tipo === 'sol') {
        m = new THREE.Mesh(T(new THREE.PlaneGeometry(2, 2)), T(new THREE.ShaderMaterial({ vertexShader: PX_SOL_VERT, fragmentShader: PX_SOL_FRAG, uniforms: { uTam: { value: L.tam }, uA: { value: C(pal.c[14]) }, uB: { value: C(pal.c[13]) }, uTime: ctx.uTime } }))); m.frustumCulled = false; m.position.x = L.dist;
      } else {
        const capas = PX_MOD[baja && L.tipo === 'luna' ? 'lunaS' : L.tipo](), g = pxMallar(THREE, capas, { cy: capas.length / 2, abajo: 1 }), e = L.tam * 2 / Math.max(capas.length, capas[0][0].length);
        const gr = new THREE.Group(); inst(g, matObj(0, { LUNA: 1 }), [{ az: 0.37 }], 'luna-' + L.tipo, gr, () => mx.makeScale(e, e, e)); gr.position.x = L.dist; m = gr;
      }
      m.name = 'luna-pixel'; orb.add(m); lunas.push({ orb, m, L, giro: L.fase });
    }
    if (v.anilloB) {
      yield 'anillo'; const A = v.anilloB, Ra = pxRng(s ^ 0xbeef), n = baja ? 110 : media ? 220 : 360, li = [];
      for (let i = 0; i < n; i++) { const a = Ra() * Math.PI * 2, u = Ra(), r = A.r0 + (A.r1 - A.r0) * (Math.floor(u * 3) + Ra() * 0.62 + 0.1) / 3; li.push({ a, r, y: Ra.range(-0.012, 0.012), e: Ra.range(0.014, 0.034), az: Ra() }); }
      const g = pxMallar(THREE, pxCapas(A.monedas ? 'G' : cripta || neon ? 'O' : 'K'), { cy: 0.5, abajo: 1 }), gr = new THREE.Group(); gr.rotation.set(A.incl, 0, A.giro); fixed.add(gr);
      const im = inst(g, matObj(0, A.monedas ? { LUNA: 1, BRILLA: 1 } : { LUNA: 1 }), li, 'anillo-de-bloques', gr, (it) => { mx.makeRotationY(-it.a); mx.scale(vZ.set(it.e, it.e, it.e)); mx.setPosition(Math.cos(it.a) * it.r, it.y, Math.sin(it.a) * it.r); return mx; });
      lunas.push({ anillo: im });
    }
    if (civ >= 4) { // islas flotantes, globos y cohetes de bloques
      const Rc = pxRng(s ^ 0x7a7a), quien = [['isla', civ === 5 ? 5 : 3, 0.0062, 1.26, 1.36], ['globo', civ === 5 ? 9 : 5, 0.0085, 1.2, 1.3], ['cohete', civ === 5 ? 7 : 4, 0.0075, 1.3, 1.5]];
      for (const [k, n, e, a, b] of quien) {
        yield 'naves';
        const gr = new THREE.Group(); gr.rotation.set(Rc.range(-0.4, 0.4), 0, Rc.range(-0.4, 0.4)); fixed.add(gr); const li = [];
        for (let i = 0; i < (baja ? Math.ceil(n / 3) : n); i++) { const d = Rc.dir(); d[1] *= 0.75; li.push({ d: pxNorm(d), r: Rc.range(a, b), az: Rc(), tin: Rc.int(0, 1), e: e * Rc.range(0.85, 1.25) }); }
        inst(pxMallar(THREE, PX_MOD[k](), { cy: 3, abajo: 1 }), matObj(0), li, k, gr, (it) => {
          vY.set(it.d[0], it.d[1], it.d[2]); vX.set(0, 1, 0).cross(vY).normalize(); vZ.crossVectors(vX, vY); if (k === 'cohete') mx.makeBasis(vY, vX, vZ.negate()); else mx.makeBasis(vX, vY, vZ);
          mx.scale(vZ.set(it.e, it.e, it.e)); mx.setPosition(it.d[0] * it.r, it.d[1] * it.r, it.d[2] * it.r); return mx;
        });
        naves.push({ gr, vel: (k === 'cohete' ? 0.07 : 0.022) * Rc.sign() });
      }
    }
    if (civ === 5) { // la barra de energía: un anillo de segmentos que se llena y se vacía
      const n = baja ? 60 : 120, rr = 1.44, li = Array.from({ length: n }, (_, i) => i), g = T(new THREE.BoxGeometry(1, 1, 1)), seg = new Float32Array(n * 2);
      const mt = T(new THREE.ShaderMaterial({ vertexShader: PX_BARRA_VERT, fragmentShader: PX_BARRA_FRAG, uniforms: { uLightDir: ctx.uLightDir, uLightColor: ctx.uLightColor, uTime: ctx.uTime, uA: { value: C(pal.mono ? pal.c[15] : 0x58e070) }, uB: { value: C(pal.mono ? pal.c[4] : 0xffd040) }, uC: { value: C(pal.mono ? pal.c[3] : 0xff4a5a) } } }));
      const im = T(new THREE.InstancedMesh(g, mt, n)), w = 2 * Math.PI * rr / n;
      li.forEach((i) => { const a = i / n * Math.PI * 2; mx.makeRotationY(-a); mx.scale(vZ.set(0.035, 0.035, w * 0.8)); mx.setPosition(Math.cos(a) * rr, 0, Math.sin(a) * rr); im.setMatrixAt(i, mx); seg[i * 2] = i / n; seg[i * 2 + 1] = i; });
      g.setAttribute('aSeg', new THREE.InstancedBufferAttribute(seg, 2)); im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.name = 'barra-de-energia';
      const gr = new THREE.Group(); gr.rotation.set(R.range(0.2, 0.5) * R.sign(), 0, R.range(-0.35, 0.35)); gr.add(im); fixed.add(gr);
    }

    let tt = 0;
    return {
      root, mesh: suelos, fixed,
      update(dt) {
        tt += dt;
        if (nubes) { const p = Math.floor(tt * 0.9) * q4 * 0.5; nubes.rotation.y = p; uGiroN.value.set(Math.cos(p), Math.sin(p)); }
        for (const o of lunas) {
          if (o.anillo) { o.anillo.rotation.y = Math.floor(tt * 3) * 0.012; continue; }
          o.orb.rotation.y = o.L.fase + Math.floor(tt * 12) / 12 * o.L.vel; if (o.L.tipo !== 'sol') o.m.rotation.y = o.giro - o.orb.rotation.y + Math.floor(tt * 3) * Math.PI / 24;
        }
        for (const o of naves) o.gr.rotation.y = Math.floor(tt * 12) / 12 * o.vel;
      },
    };
  },
};

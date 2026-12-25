/**
 * «Anillo de Opalia» · recreativa de La Malkevnia.
 *
 * Carrera pseudo-3D: una autopista de luz flota sobre los anillos del planeta Opalia. Pilotas una
 * nave pequeña que adelanta cargueros y rivales, y tienes que llegar a cada punto de control antes
 * de quedarte sin energía. Aquí nadie explota: un golpe te frena y te empuja, nada más.
 *
 *   ◀ ▶      gira                 A o ▲   acelera
 *   B o ▼    frena                flechas cian: impulso · células verdes: energía
 *
 * Cómo está hecho:
 *  · Todo se mide en metros. La pista es un anillo de NSEG tramos de SEG m (curvatura, altura, tema
 *    y objetos) que se genera por delante de la nave y se sobrescribe por detrás.
 *  · En cada fotograma se proyectan NV nudos, se descartan los que tapan las lomas y se pintan pocas
 *    figuras grandes (una por tirada visible y color), sin degradados: por eso sale barato.
 *  · Naves, cargueros y rocas son modelos de caras planas pintados una sola vez en varios tamaños.
 *  · Opalia es una esfera de verdad (textura proyectada) que se repinta por franjas, poco a poco.
 */

const TAU = Math.PI * 2;

/* ------------------------------------------------ pista y cámara (metros) */
const SEG = 5;                 // largo de un tramo
const NSEG = 512;              // tramos en memoria (potencia de 2)
const MASK = NSEG - 1;
const NV = 116;                // nudos que se proyectan (580 m)
const RW = 6.6;                // semiancho de la calzada: los bordes están en u = ±1
const ALT_CAM = 5;             // altura de la cámara sobre la calzada
const ALT_POLVO = 2.2;         // la calzada flota a esta altura sobre el polvo del anillo
const FOCAL = 190;             // px
const Z_NAVE = 10;             // la nave va 10 m por delante de la cámara
const HOR = 110;               // fila del horizonte en llano
const CERCA = 2.6;             // plano cercano
const LARGO_SECTOR = 520;      // tramos entre puntos de control (2,6 km)

/* ------------------------------------------------ nave */
const V_MAX = 115;             // m/s → 414 km/h
const V_IMPULSO = 150;         // con el impulso de las flechas cian
const V_POLVO = 46;            // fuera de la calzada
const GIRO_U = 2.05;           // semianchos por segundo con el giro a tope
const CENTRIFUGA = 300;        // empuje hacia fuera: u/s por unidad de curvatura (1/m) a V_MAX
const X_MAX = 1.95;
const CARRILES = [-0.66, 0, 0.66];

const ENERGIA_INI = 45;
const bonoEnergia = s => Math.max(14, 25.5 - 0.75 * (s - 1));

/* ------------------------------------------------ sectores: un cielo distinto cada uno */
const TEMAS = [
  {
    nombre: 'Nebulosa Violeta', pista: 'Acelera con A y sigue la luz',
    cielo: ['#05030d', '#0d0724', '#2a1760', '#7a56d2'], neb: ['#6a34c6', '#ff6ad5'], bruma: '#6d4fc6',
    polvo: ['#1a1138', '#241a4c'], surcos: ['#5a45b8', '#0c0720'], via: ['#0e0a20', '#1b1539'],
    borde: '#8affc1', marca: '#dcd0ff', cristal: ['#37267e', '#8d76ea', '#e9e0ff'],
    planeta: { x: 76, y: -30, R: 56, giro: -0.36, luz: [-0.62, 0.5, 0.6], col: [1.1, 1.02, 1.12], amb: [0.1, 0.07, 0.2], rim: [0.55, 0.4, 0.95], q: 0.2, r0: 1.34, r1: 2.3, aro: ['#ff9ad9', '#dcd0ff', '#8fd8ff'], alfa: 0.8 },
    escena: { cristal: 0.05, roca: 0.03 },
  },
  {
    nombre: 'Aurora Cian', pista: 'Lomas suaves y cielo encendido',
    cielo: ['#030710', '#061a2b', '#0d3f50', '#2f9ba0'], neb: ['#7dffcf', '#5fd0ff'], bruma: '#2c8d98',
    polvo: ['#0b1a2e', '#11263f'], surcos: ['#2b7f92', '#050d19'], via: ['#0a0d1f', '#131a36'],
    borde: '#ff8ae0', marca: '#d6f4ff', cristal: ['#14506c', '#49b7d8', '#d9f8ff'],
    planeta: { x: -92, y: -44, R: 33, giro: 0.4, luz: [0.7, 0.35, 0.5], col: [0.9, 1.1, 1.15], amb: [0.03, 0.1, 0.14], rim: [0.3, 0.9, 0.95], q: 0.26, r0: 1.36, r1: 2.25, aro: ['#8ffff0', '#dcd0ff', '#7fd6ff'], alfa: 0.75 },
    escena: { cristal: 0.06, roca: 0.05 },
  },
  {
    nombre: 'Alba de Opalia', pista: 'Curvas enlazadas al amanecer',
    cielo: ['#12081f', '#3a1540', '#a04862', '#ffb870'], neb: ['#ff9a62', '#ffd9a0'], bruma: '#e58a62',
    polvo: ['#2a1430', '#38203e'], surcos: ['#a8606a', '#170a1d'], via: ['#150b20', '#241531'],
    borde: '#ffc27a', marca: '#ffe9d2', cristal: ['#7a3560', '#f09a7a', '#fff0d8'],
    planeta: { x: 8, y: 36, R: 88, giro: -0.12, luz: [0.42, 0.86, -0.28], col: [1.35, 0.95, 0.7], amb: [0.13, 0.05, 0.13], rim: [1, 0.72, 0.4], q: 0.17, r0: 1.3, r1: 2.0, aro: ['#ffc27a', '#ffe9c8', '#ff9a8a'], alfa: 0.7, sol: [58, -65] },
    escena: { cristal: 0.05, roca: 0.07 },
  },
  {
    nombre: 'La Gran División', pista: 'Aquí el anillo se abre: solo hay vacío',
    cielo: ['#020308', '#050716', '#0a1030', '#2b3a7e'], neb: ['#8ea2ff', '#ffd9c0'], bruma: '#26336f',
    polvo: ['#04050f', '#070919'], surcos: ['#26356f', '#02030a'], via: ['#0a0b1c', '#151833'],
    borde: '#7fd6ff', marca: '#dfe8ff', cristal: ['#1f2f78', '#6f8cf0', '#e4ecff'],
    planeta: { x: 88, y: -40, R: 43, giro: -0.5, luz: [0.86, 0.4, -0.1], col: [1.05, 1.1, 1.3], amb: [0.03, 0.04, 0.1], rim: [0.5, 0.7, 1], q: 0.12, r0: 1.4, r1: 2.5, aro: ['#7fd6ff', '#dfe8ff', '#b59bff'], alfa: 0.7 },
    escena: { cristal: 0, roca: 0.02, aros: true },
  },
  {
    nombre: 'Jardín de Cristal', pista: 'Agujas de cristal a los dos lados',
    cielo: ['#04070e', '#07181d', '#103d3c', '#4fc090'], neb: ['#2fae8a', '#b8ffcf'], bruma: '#3f9f80',
    polvo: ['#0c1c26', '#122a33'], surcos: ['#35806e', '#050e14'], via: ['#0a0f1c', '#141d30'],
    borde: '#dcd0ff', marca: '#d8ffe9', cristal: ['#1b6a58', '#62e0a8', '#e6fff2'],
    planeta: { x: -78, y: -18, R: 60, giro: 0.28, luz: [0.66, 0.45, 0.55], col: [0.85, 1.15, 0.95], amb: [0.04, 0.11, 0.1], rim: [0.45, 1, 0.7], q: 0.22, r0: 1.32, r1: 2.2, aro: ['#8affc1', '#e6fff2', '#7fd6ff'], alfa: 0.75 },
    escena: { cristal: 0.2, roca: 0.02 },
  },
  {
    nombre: 'Noche de Cometas', pista: 'Mira arriba… y adelante',
    cielo: ['#0a0414', '#1d0830', '#571a5e', '#d8579f'], neb: ['#c33aa8', '#ff9ad9'], bruma: '#b0468c',
    polvo: ['#22102f', '#2f1840'], surcos: ['#8e3f86', '#12071a'], via: ['#120a1f', '#211433'],
    borde: '#ff6ad5', marca: '#ffe0f5', cristal: ['#6a2470', '#e06ac8', '#ffe6f8'],
    planeta: { x: 58, y: -42, R: 45, giro: 0.22, luz: [-0.5, 0.7, 0.45], col: [1.2, 0.95, 1.1], amb: [0.12, 0.04, 0.12], rim: [1, 0.5, 0.85], q: 0.18, r0: 1.36, r1: 2.3, aro: ['#ff9ad9', '#ffe0f5', '#ffc27a'], alfa: 0.75 },
    escena: { cristal: 0.04, roca: 0.15 },
  },
];

// tráfico: semiancho (u), largo (m), velocidades y color de las luces
const TIPOS = [
  { hw: 0.25, l: 9, v0: 47, v1: 55, luz: '#ffc27a' },   // carguero con contenedor violeta
  { hw: 0.25, l: 9, v0: 47, v1: 55, luz: '#ffc27a' },   // carguero con contenedor turquesa
  { hw: 0.24, l: 8.6, v0: 50, v1: 58, luz: '#ff6b81' }, // cisterna
  { hw: 0.25, l: 9, v0: 46, v1: 54, luz: '#8affc1' },   // plataforma de cristales
  { hw: 0.19, l: 5, v0: 62, v1: 72, luz: '#7fd6ff' },   // furgón cian
  { hw: 0.19, l: 5, v0: 62, v1: 72, luz: '#ff6ad5' },   // furgón rosa
  { hw: 0.23, l: 4.6, v0: 82, v1: 94, luz: '#ffc27a' }, // rival ámbar
  { hw: 0.23, l: 4.6, v0: 82, v1: 94, luz: '#ff6ad5' }, // rival rosa
  { hw: 0.23, l: 4.6, v0: 82, v1: 94, luz: '#7fd6ff' }, // rival cian
];

// objetos junto a la pista
const PILON = 1, CRISTAL = 2, ROCA = 3, CARTEL = 4, FLECHA = 5;
const CARTELES = [
  ['MALKEVNIA', '#b59bff'], ['OPALIA 3 km', '#7fd6ff'], ['SIN PRISA', '#ff6ad5'], ['IZARO 12 km', '#ffc27a'],
  ['CAFÉ A BORDO', '#8affc1'], ['CONTROL 1 km', '#dcd0ff'], ['CONTROL 500 m', '#dcd0ff'],
];
const NIEBLA = [0, 0.13, 0.3, 0.5, 0.72];          // mezcla con la bruma por niveles de distancia
const NIVEL_NIEBLA = new Uint8Array(NV + 1);
for (let n = 0; n <= NV; n++) NIVEL_NIEBLA[n] = n < 9 ? 0 : n < 20 ? 1 : n < 38 ? 2 : n < 70 ? 3 : 4;
const NF = NIEBLA.length;

/* ============================================================ utilidades */

const suave = (a, b, v) => { v = (v - a) / (b - a); v = v < 0 ? 0 : v > 1 ? 1 : v; return v * v * (3 - 2 * v); };
const rgbDe = h => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const css = (c, a = 1) => (a >= 1 ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`);
const mez = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

/** Azar determinista para adornos: no gasta el de la partida. */
function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

function lienzo(w, h, opaco = false) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  if (opaco) c.getContext('2d', { alpha: false, willReadFrequently: false });       // se copia sin mezclar: mucho más barato
  return c;
}

function trazar(g, p) {
  g.beginPath();
  g.moveTo(p[0][0], p[0][1]);
  for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]);
  g.closePath();
}

// ruido de valor sobre una rejilla de 256 (con periodo opcional en x)
const PERM = new Uint8Array(512), VAL = new Float32Array(256);
{
  let s = 1337;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 256; i++) { PERM[i] = i; VAL[i] = r(); }
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)), t = PERM[i]; PERM[i] = PERM[j]; PERM[j] = t; }
  for (let i = 0; i < 256; i++) PERM[i + 256] = PERM[i];
}
function ruido(x, y, per) {
  const xi = Math.floor(x), yi = Math.floor(y), u0 = x - xi, v0 = y - yi;
  let a = xi, b = xi + 1;
  if (per) { a = ((a % per) + per) % per; b = ((b % per) + per) % per; }
  const pa = PERM[a & 255], pb = PERM[b & 255], c = yi & 255, d = (yi + 1) & 255;
  const u = u0 * u0 * (3 - 2 * u0), v = v0 * v0 * (3 - 2 * v0);
  const A = VAL[PERM[pa + c]], B = VAL[PERM[pb + c]], C = VAL[PERM[pa + d]], D = VAL[PERM[pb + d]];
  const p = A + (B - A) * u;
  return p + (C + (D - C) * u - p) * v;
}
function fbm(x, y, oct, per = 0) {
  let s = 0, a = 0.5, n = 0;
  for (let o = 0; o < oct; o++) { s += a * ruido(x, y, per); n += a; x *= 2; y *= 2; per *= 2; a *= 0.5; }
  return s / n;
}

/* ============================================================ sprites en varios tamaños */

/**
 * Pinta `fn(g, ppm, ax, ay)` en metros (origen en el punto de apoyo, y hacia abajo) a varios tamaños,
 * cada uno la mitad del anterior, para poder escalar sin dientes de sierra. Cede el paso después de cada tamaño.
 */
function* hornear(wm, hm, ax, ay, ppm, niveles, fn) {
  const S = { n: [], w: [], h: [], ax, ay, ppm };
  for (let k = 0, p = ppm; k < niveles; k++, p /= 2) {
    const c = lienzo(wm * p, hm * p), g = c.getContext('2d', { willReadFrequently: true });   // se pinta una vez: con el procesador, Chrome no prepara programas para ello
    g.setTransform(p, 0, 0, p, ax * p, ay * p);
    g.lineJoin = 'round';
    fn(g, p, ax, ay);
    S.n.push(c); S.w.push(c.width / p); S.h.push(c.height / p);
    yield;
  }
  return S;
}
/** Varios `hornear` seguidos: devuelve la lista de resultados. */
function* todos(lista) { const r = []; for (const it of lista) r.push(yield* it); return r; }

let letra = null;   // api.letra, desde que se crea el juego
/** Texto con la fuente de la recreativa dentro de un sprite en metros. */
function rotulo(g, p, ax, ay, s, x, y, tam, color, brillo = 0) {
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.font = letra(Math.max(4, Math.round(tam * p)));
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (brillo) { g.shadowColor = color; g.shadowBlur = brillo * p; }
  g.fillStyle = color;
  g.fillText(s, (ax + x) * p, (ay + y) * p);
  g.restore();
}

/* ---------- modelos de caras planas: x derecha, y arriba, z hacia delante (z = 0 es la trasera) */

const LUZ = [-0.44, 0.74, -0.51];

function modelo() {
  const F = [];
  const cara = (p, col, o = {}) => { F.push({ p, c: rgbDe(col), em: !!o.em, gl: !!o.gl, s: o.s || 0 }); };
  /** Une secciones [z, [[x, y], …]] con el mismo número de puntos. */
  const loft = (sec, col, o = {}) => {
    const n = sec[0][1].length;
    for (let i = 0; i < sec.length - 1; i++) {
      const z0 = sec[i][0], a = sec[i][1], z1 = sec[i + 1][0], b = sec[i + 1][1];
      for (let k = 0; k < n; k++) {
        const j = (k + 1) % n;
        cara([[a[k][0], a[k][1], z0], [a[j][0], a[j][1], z0], [b[j][0], b[j][1], z1], [b[k][0], b[k][1], z1]], col, o);
      }
    }
    cara(sec[0][1].map(q => [q[0], q[1], sec[0][0]]), o.tapa || col, o);
    const u = sec[sec.length - 1];
    cara(u[1].map(q => [q[0], q[1], u[0]]), col, o);
  };
  const caja = (x0, x1, y0, y1, z0, z1, col, o) => {
    const q = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    loft([[z0, q], [z1, q]], col, o);
  };
  /** Rectángulo en un plano z (luces, puertas, rótulos de la trasera). */
  const placa = (x0, x1, y0, y1, z, col, o) => cara([[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], col, { s: -0.6, ...o });
  return { F, cara, loft, caja, placa };
}
const poli = (n, rx, ry, cx, cy, a0 = 0) => Array.from({ length: n }, (_, k) => { const a = a0 + k * TAU / n; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
const hexa = (w, yb, ym, yt) => [[-w, ym], [-w * 0.55, yt], [w * 0.55, yt], [w, ym], [w * 0.6, yb], [-w * 0.6, yb]];
const bisel = (w, yb, yt, c) => [[-w, yb + c], [-w, yt - c], [-w + c, yt], [w - c, yt], [w, yt - c], [w, yb + c], [w - c, yb], [-w + c, yb]];

/** o: { ppm, gui (guiñada), cab (cabeceo), ala (alabeo), dist, yc, filo (color del contorno), grosor } */
function pintarModelo(g, F, o) {
  const cab = o.cab ?? 0.2, yc = o.yc ?? 0.8, D = o.dist || 22, L = [];
  const cw = Math.cos(o.gui || 0), sw = Math.sin(o.gui || 0), cp = Math.cos(cab), sp = Math.sin(cab), cr = Math.cos(o.ala || 0), sr = Math.sin(o.ala || 0);
  for (const f of F) {
    const q = [];
    let mz = 0;
    for (const p of f.p) {
      const x1 = p[0] * cr + (p[1] - yc) * sr, y1 = (p[1] - yc) * cr - p[0] * sr + yc;
      const x2 = x1 * cw + p[2] * sw, z2 = p[2] * cw - x1 * sw;
      const y3 = y1 * cp + z2 * sp, z3 = z2 * cp - y1 * sp, k = D / (D + z3);
      q.push([x2 * k, -y3 * k, x2, y3, z3]);
      mz += z3;
    }
    const a = q[0], b = q[1], c = q[2];
    const ux = b[2] - a[2], uy = b[3] - a[3], uz = b[4] - a[4], vx = c[2] - a[2], vy = c[3] - a[3], vz = c[4] - a[4];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = (Math.hypot(nx, ny, nz) || 1) * (nz > 0 ? -1 : 1);
    L.push({ q, z: mz / f.p.length + f.s, f, lum: Math.max(0, (nx * LUZ[0] + ny * LUZ[1] + nz * LUZ[2]) / l) });
  }
  L.sort((a, b) => b.z - a.z);
  const px = 1 / o.ppm;
  if (o.filo) {
    g.strokeStyle = o.filo; g.lineWidth = px * (o.grosor || 3);
    for (const c of L) { trazar(g, c.q); g.stroke(); }
  }
  for (const c of L) {
    const col = c.f.em ? c.f.c : mez([12, 8, 30], c.f.c, 0.32 + 0.78 * c.lum);
    trazar(g, c.q);
    g.fillStyle = css(col); g.fill();
    g.lineWidth = px * 0.8; g.strokeStyle = css(c.f.em ? col : mez(col, [255, 255, 255], 0.16)); g.stroke();
  }
  g.save();
  for (const c of L) {
    if (!c.f.gl) continue;
    g.shadowColor = css(c.f.c); g.shadowBlur = 0.4 * o.ppm;
    trazar(g, c.q); g.fillStyle = css(c.f.c); g.fill();
  }
  g.restore();
}

/** La nave del jugador: cuerpo en cuña, dos góndolas unidas por el ala y un alerón con la luz verde. */
function modeloNave() {
  const m = modelo();
  for (const l of [-1, 1]) {
    // ala en flecha: cara de arriba y borde trasero
    m.cara([[l * 0.5, 0.8, 0.35], [l * 1.2, 0.72, 0.25], [l * 1.2, 0.62, 1.9], [l * 0.42, 0.74, 3.1]], '#7f6cd0');
    m.cara([[l * 0.5, 0.8, 0.35], [l * 1.2, 0.72, 0.25], [l * 1.2, 0.56, 0.25], [l * 0.5, 0.58, 0.35]], '#4a3c86');
    // góndola
    const gx = 1.28 * l;
    m.loft([[0, poli(8, 0.33, 0.3, gx, 0.6, 0.39)], [0.45, poli(8, 0.4, 0.37, gx, 0.62, 0.39)], [2.0, poli(8, 0.33, 0.3, gx, 0.59, 0.39)], [3.7, poli(8, 0.06, 0.06, l * 1.16, 0.5, 0.39)]], '#a797ea', { tapa: '#1a1336' });
    m.cara(poli(10, 0.235, 0.215, gx, 0.6).map(q => [q[0], q[1], -0.03]), '#8affc1', { em: 1, gl: 1, s: -0.5 });
    m.cara(poli(8, 0.13, 0.12, gx, 0.6).map(q => [q[0], q[1], -0.05]), '#ffffff', { em: 1, s: -0.7 });
    // deriva, inclinada hacia fuera
    m.cara([[l * 1.3, 0.92, 0.15], [l * 1.52, 1.62, -0.25], [l * 1.52, 1.62, 0.2], [l * 1.32, 0.92, 1.35]], '#e6dcff');
    m.cara([[l * 1.46, 1.42, -0.14], [l * 1.52, 1.62, -0.27], [l * 1.52, 1.62, 0.2], [l * 1.46, 1.42, 0.5]], '#8affc1', { em: 1, s: -0.1 });
  }
  // cuerpo
  m.loft([[0.15, hexa(0.66, 0.4, 0.66, 0.98)], [1.1, hexa(0.8, 0.38, 0.7, 1.14)], [2.8, hexa(0.52, 0.42, 0.64, 0.96)], [5.0, hexa(0.1, 0.5, 0.55, 0.61)]], '#d6caff', { tapa: '#3a2d66' });
  // cabina de cristal
  m.loft([[1.0, hexa(0.2, 1.06, 1.12, 1.2)], [1.6, hexa(0.37, 1.02, 1.16, 1.46)], [2.5, hexa(0.29, 0.94, 1.02, 1.2)], [3.3, hexa(0.07, 0.86, 0.89, 0.92)]], '#4f9ad6');
  m.cara([[-0.14, 1.36, 1.35], [0.14, 1.36, 1.35], [0.2, 1.47, 1.6], [-0.2, 1.47, 1.6]], '#c9f1ff', { em: 1, s: -0.5 });
  // alerón de lado a lado
  m.cara([[-1.38, 1.1, 0.0], [1.38, 1.1, 0.0], [1.3, 1.18, 0.5], [-1.3, 1.18, 0.5]], '#b7a8f2', { s: -0.5 });
  m.cara([[-1.38, 1.02, -0.02], [1.38, 1.02, -0.02], [1.38, 1.1, 0.0], [-1.38, 1.1, 0.0]], '#8affc1', { em: 1, gl: 1, s: -0.9 });
  // pilotos traseros y difusor
  m.placa(-0.44, -0.12, 0.7, 0.8, 0.1, '#ff6ad5', { em: 1, gl: 1 });
  m.placa(0.12, 0.44, 0.7, 0.8, 0.1, '#ff6ad5', { em: 1, gl: 1 });
  m.placa(-0.3, 0.3, 0.46, 0.56, 0.1, '#140e2c');
  return m.F;
}

function modeloCristal(m, x, y, z, r, h, col) {
  const n = 5, base = poli(n, r, r, 0, 0, z), hom = 0.74;
  for (let k = 0; k < n; k++) {
    const j = (k + 1) % n, a = base[k], b = base[j];
    const A = [x + a[0], y, z + a[1]], B = [x + b[0], y, z + b[1]], C = [x + b[0] * 1.05, y + h * hom, z + b[1] * 1.05], Dd = [x + a[0] * 1.05, y + h * hom, z + a[1] * 1.05];
    m.cara([A, B, C, Dd], col);
    m.cara([Dd, C, [x, y + h, z]], '#f0fff8');
  }
}

function modeloCarguero(tipo) {
  const m = modelo();
  m.caja(-1.55, 1.55, 0.55, 1.0, 0, 8.9, '#40327a');
  for (const l of [-1, 1]) for (const z of [0.3, 6]) m.caja(l * 1.1 - 0.42, l * 1.1 + 0.42, 0.3, 0.55, z, z + 2.4, '#b59bff', { em: 1 });
  if (tipo < 2) {
    const c = tipo ? ['#3f8fa6', '#58b4c8', '#2b6a80'] : ['#7a64d6', '#9484ee', '#54429e'];
    m.caja(-1.62, 1.62, 1.02, 3.7, 0.1, 6.7, c[0]);
    m.placa(-1.46, -0.08, 1.2, 3.3, 0.08, c[1]); m.placa(0.08, 1.46, 1.2, 3.3, 0.08, c[1]);
    for (let k = 0; k < 3; k++) { const y = 1.55 + k * 0.6; m.placa(-1.36, -0.2, y, y + 0.1, 0.05, c[2], { s: -0.8 }); m.placa(0.2, 1.36, y, y + 0.1, 0.05, c[2], { s: -0.8 }); }
    m.placa(-1.2, 1.2, 3.42, 3.56, 0.05, '#ffc27a', { em: 1, gl: 1, s: -0.8 });
  } else if (tipo === 2) {
    m.loft([[0.2, poli(10, 1.05, 1.05, 0, 2.35, 0.31)], [0.8, poli(10, 1.5, 1.42, 0, 2.4, 0.31)], [6.0, poli(10, 1.5, 1.42, 0, 2.4, 0.31)], [6.7, poli(10, 1.0, 1.0, 0, 2.35, 0.31)]], '#b3a9e2', { tapa: '#8c80c8' });
    m.cara(poli(10, 0.62, 0.62, 0, 2.35, 0.31).map(q => [q[0], q[1], 0.14]), '#ff6b81', { em: 1, gl: 1, s: -0.8 });
    m.cara(poli(10, 0.42, 0.42, 0, 2.35, 0.31).map(q => [q[0], q[1], 0.1]), '#4a3c86', { s: -1 });
  } else {
    m.caja(-1.62, 1.62, 1.0, 1.3, 0.1, 6.7, '#54429e');
    modeloCristal(m, 0.75, 1.3, 3.6, 0.62, 2.5, '#5fd6a8'); modeloCristal(m, -0.8, 1.3, 2.6, 0.7, 2.1, '#6fe0b4');
    modeloCristal(m, 0.35, 1.3, 1.2, 0.6, 1.6, '#8affc1'); modeloCristal(m, -0.6, 1.3, 0.8, 0.45, 1.1, '#5fd6a8');
  }
  m.caja(-1.35, 1.35, 1.0, 3.0, 7.0, 8.7, '#5b4aa0');
  m.placa(-1.5, -0.95, 0.66, 0.9, -0.04, '#ff6b81', { em: 1, gl: 1 });
  m.placa(0.95, 1.5, 0.66, 0.9, -0.04, '#ff6b81', { em: 1, gl: 1 });
  return m.F;
}

function modeloFurgon(tipo) {
  const m = modelo(), c = tipo ? ['#c65aa8', '#ff9ad9'] : ['#4c9cc8', '#a8e6ff'];
  for (const l of [-1, 1]) m.caja(l * 0.8 - 0.3, l * 0.8 + 0.3, 0.28, 0.5, 0.3, 4.4, '#b59bff', { em: 1 });
  m.loft([[0, bisel(1.12, 0.5, 2.3, 0.28)], [0.4, bisel(1.2, 0.48, 2.42, 0.32)], [3.2, bisel(1.18, 0.48, 2.36, 0.34)], [4.3, bisel(1.08, 0.5, 1.6, 0.26)], [5, bisel(0.9, 0.52, 1.05, 0.16)]], c[0]);
  m.placa(-0.8, 0.8, 1.5, 2.05, -0.04, '#1b1740');
  m.placa(-0.72, -0.2, 1.84, 1.98, -0.06, '#6f86c8', { s: -0.8 });
  m.placa(-0.9, 0.9, 1.2, 1.32, -0.05, c[1], { em: 1 });
  m.placa(-1.0, -0.66, 0.72, 0.98, -0.05, '#ff6b81', { em: 1, gl: 1 });
  m.placa(0.66, 1.0, 0.72, 0.98, -0.05, '#ff6b81', { em: 1, gl: 1 });
  return m.F;
}

function modeloRival(tipo) {
  const m = modelo(), c = [['#e09a52', '#ffd9a8', '#ffc27a'], ['#d94fae', '#ffb0e6', '#ff8ae0'], ['#4a9fd0', '#bdeaff', '#7fd6ff']][tipo];
  for (const l of [-1, 1]) {
    m.cara([[l * 0.55, 0.72, 0.1], [l * 1.68, 0.5, -0.1], [l * 1.68, 0.5, 0.9], [l * 0.35, 0.7, 3.5]], c[0]);
    m.cara([[l * 1.68, 0.36, -0.1], [l * 1.68, 1.12, -0.25], [l * 1.68, 1.02, 0.35], [l * 1.68, 0.4, 1.2]], c[1]);
    m.cara([[l * 0.42, 0.98, 0.1], [l * 0.62, 1.62, -0.15], [l * 0.62, 1.58, 0.25], [l * 0.4, 1.02, 1.3]], '#3a2d66');
  }
  m.loft([[0, hexa(0.66, 0.36, 0.62, 0.98)], [1.5, hexa(0.76, 0.34, 0.66, 1.16)], [3.0, hexa(0.42, 0.4, 0.58, 0.9)], [4.6, hexa(0.09, 0.46, 0.5, 0.55)]], c[1], { tapa: '#2a2050' });
  m.loft([[1.3, hexa(0.22, 1.05, 1.1, 1.18)], [1.8, hexa(0.32, 1.0, 1.12, 1.36)], [2.8, hexa(0.2, 0.92, 0.96, 1.04)]], '#241a4c');
  m.cara(poli(10, 0.46, 0.2, 0, 0.66).map(q => [q[0], q[1], -0.04]), c[2], { em: 1, gl: 1, s: -0.6 });
  m.cara(poli(10, 0.28, 0.1, 0, 0.66).map(q => [q[0], q[1], -0.06]), '#ffffff', { em: 1, s: -0.8 });
  return m.F;
}

function modeloRoca(sem) {
  const m = modelo(), A = 7, B = 4, P = [];
  for (let j = 0; j <= B; j++) {
    const f = j / B * Math.PI, fila = [];
    for (let i = 0; i < A; i++) {
      const r = (j === 0 || j === B) ? 0.86 : 0.72 + 0.42 * hash(sem * 31 + j * 7 + i * 3.3), a = i / A * TAU + j * 0.4;
      fila.push([Math.sin(f) * Math.cos(a) * r * 1.15, 0.9 + Math.cos(f) * r * 0.82, Math.sin(f) * Math.sin(a) * r]);
    }
    P.push(fila);
  }
  const col = ['#7a69b4', '#8f7fca', '#6a5aa2', '#c9bdf2'];
  for (let j = 0; j < B; j++) for (let i = 0; i < A; i++) {
    const k = (i + 1) % A, h = hash(sem * 13 + j * 5 + i);
    m.cara([P[j][i], P[j][k], P[j + 1][k]], col[h > 0.86 ? 3 : Math.floor(h * 3)]);
    m.cara([P[j][i], P[j + 1][k], P[j + 1][i]], col[h > 0.92 ? 3 : Math.floor(h * 2.9)]);
  }
  return m.F;
}

/* ---------- dibujos planos */

function cristal2D(g, x, w, h, inc, C, px) {
  const hb = h * 0.78, p = (dx, dy) => [x + dx + inc * dy / h, -dy];
  const cara = (q, c) => { trazar(g, q); g.fillStyle = css(c); g.fill(); };
  const [c0, c1, c2] = C;
  cara([p(-w, -0.3), p(-w * 1.05, hb * 0.95), p(-w * 0.3, hb), p(-w * 0.35, -0.3)], c0);
  cara([p(-w * 0.35, -0.3), p(-w * 0.3, hb), p(w * 0.45, hb * 0.93), p(w * 0.4, -0.3)], mez(c0, c1, 0.8));
  cara([p(w * 0.4, -0.3), p(w * 0.45, hb * 0.93), p(w, hb * 0.86), p(w * 0.95, -0.3)], mez(c1, c2, 0.35));
  cara([p(-w * 1.05, hb * 0.95), p(0, h), p(-w * 0.3, hb)], mez(c0, c1, 0.45));
  cara([p(-w * 0.3, hb), p(0, h), p(w * 0.45, hb * 0.93)], c2);
  cara([p(w * 0.45, hb * 0.93), p(0, h), p(w, hb * 0.86)], mez(c1, c2, 0.7));
  g.strokeStyle = css(c2, 0.55); g.lineWidth = px * 1.2;
  g.beginPath();
  g.moveTo(...p(-w * 0.35, 0)); g.lineTo(...p(-w * 0.3, hb)); g.lineTo(...p(0, h)); g.lineTo(...p(w * 0.45, hb * 0.93)); g.lineTo(...p(w * 0.4, 0));
  g.moveTo(...p(-w * 1.05, hb * 0.95)); g.lineTo(...p(-w * 0.3, hb)); g.lineTo(...p(w * 0.45, hb * 0.93)); g.lineTo(...p(w, hb * 0.86));
  g.stroke();
}

function hornearCristales(T, E, v) {
  const C = T.cristal.map(rgbDe);
  const grupos = [
    [[-1.5, 0.42, 3.4, -0.7], [1.5, 0.5, 4.4, 0.8], [0.1, 0.72, 8.6, 0.1], [-0.75, 0.42, 2.4, -0.2], [0.9, 0.36, 2, 0.4]],
    [[1.2, 0.5, 5.6, 0.7], [-0.7, 0.62, 6.8, -0.8], [0.2, 0.5, 3.4, 0.1], [1.9, 0.34, 2.2, 0.6]],
    [[-1.1, 0.5, 4.2, -0.9], [0.9, 0.44, 3.2, 0.6], [0, 0.56, 5.2, 0], [-1.9, 0.3, 1.8, -0.5]],
  ][v];
  return hornear(6.4, 9.6, 3.2, 9.2, 13 * E, 4, (g, p) => {
    const gr = g.createRadialGradient(0, -2.9, 0, 0, -2.9, 3.1);
    gr.addColorStop(0, css(C[1], 0.34)); gr.addColorStop(1, css(C[1], 0));
    g.fillStyle = gr; g.fillRect(-3.2, -9.2, 6.4, 9.6);
    for (const [x, w, h, inc] of grupos) cristal2D(g, x, w, h, inc, C, 1 / p);
  });
}

/** Farola de luz junto a la barandilla. `l`: lado hacia el que mira el brazo (+1 derecha). */
function hornearPilon(T, E, l) {
  const c = T.borde;
  return hornear(3.4, 8.4, 1.7, 8.1, 15 * E, 4, (g, p) => {
    const px = 1 / p;
    trazar(g, [[-0.2, 0.3], [-0.1, -6.6], [0.1, -6.6], [0.2, 0.3]]);
    g.fillStyle = '#2b2156'; g.fill();
    g.strokeStyle = '#8f7fca'; g.lineWidth = px; g.stroke();
    g.strokeStyle = '#8f7fca'; g.lineWidth = Math.max(px, 0.12);
    g.beginPath(); g.moveTo(0, -6.5); g.quadraticCurveTo(0, -7.3, l * 1.0, -7.3); g.stroke();
    g.shadowColor = c; g.shadowBlur = 0.6 * p;
    g.fillStyle = c; g.fillRect(-0.06, -5.6, 0.12, 4.6);
    g.beginPath(); g.ellipse(l * 1.0, -7.15, 0.42, 0.2, 0, 0, TAU); g.fill(); g.fill();
    g.shadowBlur = 0; g.fillStyle = '#ffffff';
    g.beginPath(); g.ellipse(l * 1.0, -7.12, 0.26, 0.1, 0, 0, TAU); g.fill();
  });
}

function hornearCartel(texto, color, E) {
  const w = 14, h = 4.4, alto = 8.2, tam = Math.min(4.1, 12.6 / (texto.length * 0.4));
  return hornear(w + 1.6, alto + 1, (w + 1.6) / 2, alto + 0.5, 11 * E, 4, (g, p, ax, ay) => {
    const px = 1 / p, x = -w / 2, y = -alto;
    g.fillStyle = '#2b2156'; g.fillRect(-4.6, y + h, 0.3, alto - h + 0.4); g.fillRect(4.3, y + h, 0.3, alto - h + 0.4);
    g.fillStyle = 'rgba(12,8,28,0.82)'; g.fillRect(x, y, w, h);
    g.fillStyle = css(rgbDe(color), 0.16); g.fillRect(x, y, w, h);
    g.fillStyle = css(rgbDe(color), 0.12);
    for (let k = 0; k < 9; k++) g.fillRect(x, y + k * h / 9, w, h / 18);
    g.shadowColor = color; g.shadowBlur = 0.5 * p;
    g.strokeStyle = color; g.lineWidth = Math.max(px * 1.2, 0.14); g.strokeRect(x, y, w, h);
    g.shadowBlur = 0;
    rotulo(g, p, ax, ay, texto, 0, y + h * 0.5, tam, '#ffffff', 0.5);
  });
}

function hornearFlecha(l, E) {
  const color = '#ffc27a';
  return hornear(7.4, 6, 3.7, 5.7, 13 * E, 4, (g, p) => {
    const w = 6.4, h = 3.2, y = -5.2;
    g.fillStyle = '#2b2156'; g.fillRect(-0.18, y + h, 0.36, 2.4);
    g.fillStyle = 'rgba(12,8,28,0.85)'; g.fillRect(-w / 2, y, w, h);
    g.shadowColor = color; g.shadowBlur = 0.4 * p;
    g.strokeStyle = color; g.lineWidth = Math.max(1 / p, 0.12); g.strokeRect(-w / 2, y, w, h);
    g.fillStyle = color;
    for (let k = -1; k <= 1; k++) {
      const x = k * 1.9;
      trazar(g, [[x - l * 0.75, y + 0.45], [x + l * 0.05, y + 0.45], [x + l * 0.75, y + h / 2], [x + l * 0.05, y + h - 0.45], [x - l * 0.75, y + h - 0.45], [x - l * 0.05, y + h / 2]]);
      g.fill();
    }
  });
}

function hornearPuerta(E) {
  const X = 8.3;
  return hornear(21, 10.4, 10.5, 10, 12 * E, 4, (g, p, ax, ay) => {
    const px = 1 / p;
    // cortina de luz
    const gr = g.createLinearGradient(0, -7, 0, 0);
    gr.addColorStop(0, 'rgba(138,255,193,0.26)'); gr.addColorStop(1, 'rgba(138,255,193,0.02)');
    g.fillStyle = gr; g.fillRect(-X, -7, X * 2, 7);
    g.fillStyle = 'rgba(138,255,193,0.1)';
    for (let k = 0; k < 12; k++) g.fillRect(-X, -6.6 + k * 0.55, X * 2, 0.1);
    for (const l of [-1, 1]) {
      trazar(g, [[l * (X - 0.6), 0.3], [l * (X - 0.25), -7.2], [l * (X + 1.0), -7.2], [l * (X + 1.7), 0.3]]);
      g.fillStyle = '#2a2057'; g.fill(); g.strokeStyle = '#a693ee'; g.lineWidth = px * 1.4; g.stroke();
      g.shadowColor = '#8affc1'; g.shadowBlur = 0.6 * p; g.fillStyle = '#8affc1';
      for (let k = 0; k < 5; k++) g.fillRect(l * (X + 0.42) - 0.28, -6.2 + k * 1.15, 0.56, 0.5);
      g.shadowBlur = 0;
    }
    trazar(g, [[-X - 1.4, -7.1], [-X - 0.6, -9.6], [X + 0.6, -9.6], [X + 1.4, -7.1]]);
    g.fillStyle = '#1a1338'; g.fill(); g.strokeStyle = '#a693ee'; g.lineWidth = px * 1.4; g.stroke();
    for (let k = 0; k < 8; k++) for (const l of [-1, 1]) {
      g.fillStyle = ((k >> 1) + (k & 1)) % 2 ? '#8affc1' : '#f6f2ff';
      g.fillRect(l * (X + 0.4 - (k >> 1) * 0.6) - 0.3, -9.0 + (k & 1) * 0.6, 0.6, 0.6);
    }
    g.shadowColor = '#8affc1'; g.shadowBlur = 0.5 * p; g.fillStyle = '#8affc1'; g.fillRect(-X - 0.6, -7.2, X * 2 + 1.2, 0.16); g.shadowBlur = 0;
    rotulo(g, p, ax, ay, 'PUNTO DE CONTROL', 0, -8.35, 1.85, '#ffffff', 0.5);
  });
}

function hornearAro(E) {
  return hornear(20.4, 11, 10.2, 10.6, 11 * E, 4, (g, p) => {
    for (const [w, a] of [[1.1, 0.12], [0.6, 0.28], [0.24, 1]]) {
      g.strokeStyle = `rgba(127,214,255,${a})`; g.lineWidth = Math.max(w, 1.2 / p);
      g.beginPath(); g.moveTo(-8.6, 0.3); g.lineTo(-8.6, -1.6); g.arc(0, -1.6, 8.6, Math.PI, TAU); g.lineTo(8.6, 0.3); g.stroke();
    }
    g.strokeStyle = '#ffffff'; g.lineWidth = Math.max(0.08, 0.8 / p);
    g.beginPath(); g.arc(0, -1.6, 8.6, Math.PI * 1.04, Math.PI * 1.96); g.stroke();
  });
}

function hornearCelula(E) {
  return hornear(2.6, 2.9, 1.3, 2.8, 24 * E, 4, (g, p) => {
    const gr = g.createRadialGradient(0, -1.4, 0, 0, -1.4, 1.3);
    gr.addColorStop(0, 'rgba(138,255,193,0.6)'); gr.addColorStop(1, 'rgba(138,255,193,0)');
    g.fillStyle = gr; g.fillRect(-1.3, -2.8, 2.6, 2.8);
    trazar(g, poli(6, 0.72, 0.82, 0, -1.4, Math.PI / 6));
    g.fillStyle = '#0f2b2a'; g.fill(); g.strokeStyle = '#8affc1'; g.lineWidth = Math.max(0.12, 1 / p); g.stroke();
    trazar(g, [[0.12, -2.0], [-0.4, -1.28], [-0.05, -1.28], [-0.14, -0.8], [0.4, -1.54], [0.05, -1.54]]);
    g.fillStyle = '#ffffff'; g.fill();
  });
}

/* ============================================================ cielos */

const CW = 520, CH = 180, HZ = 136;     // el horizonte cae en la fila HZ del lienzo del cielo

/** Suma a `c` (rgb) la nebulosa, la aurora o lo que toque en cada tema. x, y en px lógicos; k = 0 arriba, 1 en el horizonte. */
const PINTAR_CIELO = [
  // nebulosa violeta
  (x, y, k, c, T) => nube(x / 118, y / 66, k, c, T, 0.8),
  // aurora: tres cortinas con el borde inferior marcado
  (x, y, k, c) => {
    for (let j = 0; j < 3; j++) {
      const yb = [98, 74, 116][j] + 40 * (fbm(x / 96 + j * 17, j * 3.3 + 0.5, 3) - 0.5), dy = yb - y;
      if (dy < -5) continue;
      const len = [54, 44, 30][j] * (0.55 + 0.9 * ruido(x / 34 + j * 9, 5.5));
      const rayos = 0.4 + 0.85 * fbm(x / 6 + j * 31, y / 120, 2);
      const I = (dy < 0 ? 1 + dy / 5 : Math.exp(-dy / len * 1.5)) * rayos * [0.72, 0.5, 0.42][j], m = Math.min(1, Math.max(0, dy / len));
      c[0] += (110 - 60 * m + 60 * m * m) * I; c[1] += (255 - 110 * m) * I; c[2] += (190 + 50 * m) * I;
    }
  },
  // alba: el sol asoma tras Opalia y enciende unas nubes de polvo
  (x, y, k, c) => {
    const n = fbm(x / 74, y / 6.5, 4), dx = (x - 326) / 1.7, dy = y - 107, d = Math.sqrt(dx * dx + dy * dy);
    const b = suave(0.5, 0.75, n) * suave(0.25, 0.8, k) * 0.55;
    c[0] += 150 * b; c[1] += 74 * b; c[2] += 46 * b;
    const s = Math.exp(-d / 30) * 0.8;
    c[0] += 255 * s; c[1] += 190 * s; c[2] += 110 * s;
  },
  // la gran división: vía láctea en diagonal
  (x, y, k, c) => {
    const d = y - (16 + x * 0.17 + 14 * (fbm(x / 80, 2.2, 3) - 0.5)), b = Math.exp(-(d * d) / 640), n = fbm(x / 30, y / 18, 5);
    const o = 1 - 0.85 * Math.exp(-((d + 3) * (d + 3)) / 60) * suave(0.35, 0.65, fbm(x / 22 + 7, y / 10, 4));
    const I = b * (0.1 + 0.9 * suave(0.3, 0.8, n)) * o * 0.85, w = Math.exp(-Math.pow((x - 330) / 90, 2));
    c[0] += (120 + 110 * w) * I; c[1] += (130 + 60 * w) * I; c[2] += (225 - 30 * w) * I;
  },
  (x, y, k, c, T) => nube(x / 96, y / 58, k, c, T, 0.62),
  (x, y, k, c, T) => nube(x / 130, y / 50, k, c, T, 0.7),
];

function nube(nx, ny, k, c, T, fuerza) {
  const wx = fbm(nx + 3.1, ny + 1.7, 3), wy = fbm(nx + 9.2, ny + 6.3, 3);
  const d = suave(0.42, 0.76, fbm(nx + 1.9 * wx, ny + 1.9 * wy, 5)) * fuerza * (0.4 + 0.6 * k);
  const e = suave(0.4, 0.62, fbm(nx * 0.8 + 20, ny * 0.8 + 5, 3)), a = T._n1, b = T._n2;
  const o = 1 - 0.55 * suave(0.5, 0.72, fbm(nx * 1.9 + 40, ny * 2.4, 4));
  c[0] = (c[0] + (a[0] + (b[0] - a[0]) * e) * d) * o;
  c[1] = (c[1] + (a[1] + (b[1] - a[1]) * e) * d) * o;
  c[2] = (c[2] + (a[2] + (b[2] - a[2]) * e) * d) * o;
}

function* hornearCielo(it, E) {
  const T = TEMAS[it];
  T._n1 = rgbDe(T.neb[0]); T._n2 = rgbDe(T.neb[1]);
  const c = lienzo(CW * E, CH * E), g = c.getContext('2d', { willReadFrequently: true });
  const w = CW / 2, h = CH / 2, lo = lienzo(w, h), gl = lo.getContext('2d', { willReadFrequently: true }), im = gl.createImageData(w, h), d = im.data;
  const S = T.cielo.map(rgbDe), br = rgbDe(T.bruma), po = rgbDe(T.polvo[1]), col = [0, 0, 0], pinta = PINTAR_CIELO[it];
  const fila = y => {
    let q = y * w * 4;
    const yy = y * 2 + 1, k = yy / HZ;
    let base;
    if (k <= 1) base = k < 0.45 ? mez(S[0], S[1], k / 0.45) : k < 0.8 ? mez(S[1], S[2], (k - 0.45) / 0.35) : mez(S[2], S[3], Math.pow((k - 0.8) / 0.2, 1.5));
    else base = mez(br, po, Math.min(1, 0.25 + (yy - HZ) / (CH - HZ) * 0.7));
    for (let x = 0; x < w; x++, q += 4) {
      col[0] = base[0]; col[1] = base[1]; col[2] = base[2];
      if (k <= 1) pinta(x * 2 + 1, yy, k, col, T);
      const gr = (hash(x * 0.731 + y * 3.17) - 0.5) * 5;      // grano fino: evita las bandas del degradado
      d[q] = col[0] + gr; d[q + 1] = col[1] + gr; d[q + 2] = col[2] + gr; d[q + 3] = 255;
    }
  };
  for (let y = 0; y < h; y++) { fila(y); yield; }
  gl.putImageData(im, 0, 0);
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(lo, 0, 0, c.width, c.height);
  g.setTransform(E, 0, 0, E, 0, 0);
  // estrellas
  const cols = ['#ffffff', '#dcd0ff', '#b59bff', '#7fd6ff', '#ffc27a'], N = it === 3 ? 620 : it === 2 ? 150 : 300;
  for (let i = 0; i < N; i++) {
    const x = hash(i * 3.7 + it * 91) * CW, y = Math.pow(hash(i * 5.3 + it * 17), 1.15) * (HZ - 6), b = hash(i * 9.1 + it);
    g.globalAlpha = (0.25 + 0.75 * b * b) * (1 - 0.75 * Math.pow(y / HZ, 3));
    g.fillStyle = cols[Math.floor(hash(i * 2.3) * 5)];
    const t = b > 0.93 ? 1 : 0.5;
    g.fillRect(Math.round(x * E) / E, Math.round(y * E) / E, t, t);
    if (b > 0.975) { g.globalAlpha *= 0.4; g.fillRect(x - 1.5, y + 0.25, 4, 0.5); g.fillRect(x + 0.25, y - 1.5, 0.5, 4); }
  }
  g.globalAlpha = 1;
  if (it === 5) {   // cometas
    for (const [x, y, l, a] of [[120, 34, 74, 0.42], [330, 22, 96, 0.36], [440, 62, 50, 0.5], [236, 70, 36, 0.4], [40, 74, 44, 0.45]]) {
      const dx = Math.cos(a) * l, dy = -Math.sin(a) * l, gr = g.createLinearGradient(x, y, x + dx, y + dy);
      gr.addColorStop(0, 'rgba(255,230,248,0.95)'); gr.addColorStop(0.2, 'rgba(255,154,217,0.5)'); gr.addColorStop(1, 'rgba(255,154,217,0)');
      g.fillStyle = gr;
      trazar(g, [[x - 0.6, y + 0.9], [x + 0.6, y - 1.1], [x + dx, y + dy - 1.5], [x + dx + 1, y + dy + 2]]); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, 1.3, 0, TAU); g.fill();
    }
  }
  // una luna pequeña en algunos cielos
  const L = [[96, 44, 7, '#cbbdf6'], [420, 36, 6, '#a8e6ff'], [92, 62, 5, '#ffd9b0'], [130, 30, 8, '#b8c4ff'], [400, 40, 9, '#c8ffe2'], [430, 88, 6, '#ffc4ea']][it];
  {
    const [x, y, r, cl] = L, gr = g.createRadialGradient(x - r * 0.5, y - r * 0.5, 0, x, y, r * 1.25);
    gr.addColorStop(0, cl); gr.addColorStop(0.55, css(mez(rgbDe(cl), S[1], 0.45))); gr.addColorStop(1, css(S[1]));
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  // líneas del plano del anillo más allá de lo que se genera
  for (let k = 0; k < 9; k++) { g.fillStyle = css(mez(br, [255, 255, 255], 0.25), 0.28 - k * 0.025); g.fillRect(0, HZ + 1 + k * k * 0.55 + k, CW, 0.5); }
  yield;
  // bruma del horizonte (se pinta por encima de Opalia) con siluetas lejanas
  const b = lienzo(CW * E, 46 * E), gb = b.getContext('2d', { willReadFrequently: true });
  gb.setTransform(E, 0, 0, E, 0, 0);
  const gr = gb.createLinearGradient(0, 0, 0, 36);
  gr.addColorStop(0, css(br, 0)); gr.addColorStop(0.55, css(br, 0.22)); gr.addColorStop(1, css(mez(br, S[3], 0.5), 0.92));
  gb.fillStyle = gr; gb.fillRect(0, 0, CW, 36);
  gb.fillStyle = css(br); gb.fillRect(0, 36, CW, 10);
  const osc = mez(br, po, 0.5);
  for (let i = 0; i < 44; i++) {
    const x = hash(i * 7.7 + it * 5) * CW, a = 1.5 + hash(i * 3.1 + it) * (it === 4 ? 9 : 5), w2 = 1 + hash(i * 1.9) * 3;
    gb.fillStyle = css(mez(osc, br, hash(i * 4.4) * 0.6));
    if (it === 4 || i % 4 === 0) trazar(gb, [[x - w2 * 0.6, 37], [x - w2 * 0.3, 36 - a * 0.8], [x, 36 - a], [x + w2 * 0.5, 37]]);
    else trazar(gb, [[x - w2 * 1.6, 37], [x - w2, 36 - a * 0.4], [x + w2 * 0.6, 36 - a * 0.5], [x + w2 * 1.7, 37]]);
    gb.fill();
  }
  return { cielo: c, bruma: b };
}

/* ============================================================ Opalia */

const TW = 512, TH = 128, MT = TW - 1;

/** Textura del planeta: bandas de ópalo (rosa, crema, menta, cian) retorcidas por remolinos. */
function* hornearOpalia() {
  const R = new Uint8Array(TW * TH), G = new Uint8Array(TW * TH), B = new Uint8Array(TW * TH);
  const rampa = [[0, '#4f3aa0'], [0.18, '#8a74e0'], [0.34, '#f08ad0'], [0.48, '#ffe4f0'], [0.6, '#ffc9a4'], [0.72, '#f7f0ff'], [0.84, '#9fe9ee'], [1, '#6a7ee0']].map(([p, h]) => [p, rgbDe(h)]);
  const color = n => {
    for (let i = 1; i < rampa.length; i++) if (n <= rampa[i][0]) return mez(rampa[i - 1][1], rampa[i][1], (n - rampa[i - 1][0]) / (rampa[i][0] - rampa[i - 1][0]));
    return rampa[rampa.length - 1][1];
  };
  const fila = y => { for (let x = 0; x < TW; x++) {
    const w1 = fbm(x / 64, y / 15, 3, 8) - 0.5, w2 = fbm(x / 32 + 40, y / 7 + 9, 4, 16) - 0.5;
    const v = y / TH * 9 + w1 * 1.1 + w2 * 0.6;
    let n = 0.62 * ruido(v * 1.3 + 0.4, 3.5) + 0.38 * ruido(v * 3.7, 7.5);
    n = (n - 0.5) * 1.75 + 0.5 + w2 * 0.22;
    // el Ojo de Opalia: una tormenta ovalada
    const ex = (x - 170) / 30, ey = (y - 82 - w1 * 6) / 10, e = Math.sqrt(ex * ex + ey * ey);
    let c = color(n < 0 ? 0 : n > 1 ? 1 : n);
    if (e < 1.25) c = mez(c, e < 0.35 ? [120, 214, 255] : mez([255, 246, 252], [255, 150, 214], 0.5 + 0.5 * Math.sin(e * 13)), suave(1.25, 0.85, e));
    const i = y * TW + x;
    R[i] = c[0]; G[i] = c[1]; B[i] = c[2];
  } };
  for (let y = 0; y < TH; y++) { fila(y); yield; }
  return { R, G, B };
}

function pintarAros(g, D, R, delante) {
  g.save();
  g.rotate(D.giro); g.scale(1, D.q);
  const cs = D.aro.map(rgbDe), paso = 0.5;
  for (let r = D.r0 * R; r < D.r1 * R; r += paso) {
    const f = (r / R - D.r0) / (D.r1 - D.r0), c = f < 0.5 ? mez(cs[0], cs[1], f * 2) : mez(cs[1], cs[2], f * 2 - 1);
    let a = (0.3 + 0.7 * suave(0.25, 0.75, ruido(f * 13 + 3, 1.5) * 0.7 + ruido(f * 41, 6.5) * 0.3)) * D.alfa;
    a *= suave(0, 0.05, f) * suave(1, 0.9, f) * (1 - 0.92 * Math.exp(-Math.pow((f - 0.64) / 0.028, 2)));
    g.strokeStyle = css(c, Math.min(0.99, a * (delante ? 1 : 0.7)).toFixed(3)); g.lineWidth = paso * 1.25;
    g.beginPath(); g.arc(0, 0, r, delante ? 0 : Math.PI, delante ? Math.PI : TAU); g.stroke();
  }
  g.restore();
}

/** Hueco para un planeta: discos y tablas se rehacen al cambiar de tema con montarOpalia(), que cede el paso a menudo. `tex` y `cielo` son perezosos. */
function crearOpalia(E) { return { E, D: null, N: 0, rot: 0, fila: 0, comp: null }; }

function* montarOpalia(P, D, textura, fondo = null) {
  const tex = yield* textura.aRatos(), cielo = fondo ? yield* fondo.aRatos() : null;
  const { E } = P, R = D.R, RR = R * E, N = Math.ceil(2 * RR) + 4, c = N / 2, tot = N * N;
  P.D = D; P.N = N; P.tex = tex; P.fila = 0;
  P.disco = lienzo(N, N); P.gd = P.disco.getContext('2d', { willReadFrequently: true }); P.im = P.gd.createImageData(N, N);   // solo recibe putImageData: ver Rendimiento en el README
  P.idx = new Int32Array(tot); P.mul = new Uint16Array(tot * 3); P.sum = new Uint8Array(tot * 3); P.al = new Uint8Array(tot);
  const ct = Math.cos(D.giro), st = Math.sin(D.giro), sb = D.q, cb = Math.sqrt(1 - sb * sb);
  const ll = Math.hypot(...D.luz), lx = D.luz[0] / ll, ly = D.luz[1] / ll, lz = D.luz[2] / ll;
  const fila = j => { for (let i = 0, p = j * N; i < N; i++, p++) {
    let dx = (i + 0.5 - c) / RR, dy = -(j + 0.5 - c) / RR;
    const r = Math.sqrt(dx * dx + dy * dy), a = Math.min(1, (1 - r) * RR + 0.5);
    if (a <= 0) continue;
    if (r > 1) { dx /= r; dy /= r; }
    const z = Math.sqrt(Math.max(0, 1 - dx * dx - dy * dy));
    const x1 = dx * ct - dy * st, y1 = dx * st + dy * ct;
    const y2 = y1 * cb + z * sb, z2 = z * cb - y1 * sb;
    const col = Math.floor((Math.atan2(x1, z2) / TAU + 0.5) * TW) & MT, fil = Math.min(TH - 1, Math.max(0, Math.floor((0.5 - Math.asin(Math.max(-1, Math.min(1, y2))) / Math.PI) * TH)));
    P.idx[p] = fil * TW + col; P.al[p] = Math.round(a * 255);
    const nl = dx * lx + dy * ly + z * lz, dif = suave(-0.14, 0.85, nl) * (0.6 + 0.4 * z), fr = Math.pow(1 - z, 3) * Math.min(1, Math.max(0, nl * 0.9 + 0.5));
    for (let q = 0; q < 3; q++) { P.mul[p * 3 + q] = 256 * (D.amb[q] + D.col[q] * dif); P.sum[p * 3 + q] = Math.min(255, 235 * D.rim[q] * fr); }
  } };
  for (let j = 0; j < N; j++) { fila(j); if (j % 4 === 3) yield; }
  // caja del conjunto con aros, recortada a lo que puede llegar a verse
  const giroAbs = Math.abs(Math.sin(D.giro)), mx = Math.min(R * D.r1 + 4, 214), top = Math.max(R + 4, R * D.r1 * giroAbs + 6), bot = Math.max(8, -D.y + 26);
  P.ox = mx; P.oy = top; P.w = mx * 2; P.h = top + bot;
  const capa = fn => { const l = lienzo(P.w * E, P.h * E), g = l.getContext('2d', { willReadFrequently: true }); g.setTransform(E, 0, 0, E, mx * E, top * E); fn(g); return l; };
  P.atras = capa(g => {
    if (D.sol) {
      const [sx, sy] = D.sol, gr = g.createRadialGradient(sx, sy, 0, sx, sy, 40);
      gr.addColorStop(0, 'rgba(255,250,230,1)'); gr.addColorStop(0.2, 'rgba(255,236,190,0.95)'); gr.addColorStop(0.32, 'rgba(255,200,120,0.5)'); gr.addColorStop(1, 'rgba(255,160,90,0)');
      g.fillStyle = gr; g.fillRect(sx - 40, sy - 40, 80, 80);
    }
    pintarAros(g, D, R, false);
    // sombra de Opalia sobre el aro de detrás
    g.globalCompositeOperation = 'destination-out';
    g.save(); g.rotate(D.giro);
    const s = lx > 0 ? -1 : 1, gr = g.createLinearGradient(s * R * 0.9, 0, s * R * 1.9, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0.8)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    if (!D.sol) { g.fillStyle = gr; g.fillRect(s > 0 ? 0 : -R * 2, -R * 0.7, R * 2, R * 0.7); }
    g.restore();
  });
  yield;
  P.delante = capa(g => pintarAros(g, D, R, true));
  yield;
  P.px = Math.round((mx - c / E) * E); P.py = Math.round((top - c / E) * E);
  P.altoDisco = Math.min(N, Math.ceil((bot + c / E) * E));
  for (let j = 0; j < P.altoDisco; j += 32) { filasOpalia(P, j, Math.min(P.altoDisco, j + 32)); yield; }
  if (cielo) {
    // partida: cielo, planeta y bruma en un solo lienzo opaco, que se copia de una vez en cada fotograma
    P.cielo = cielo;
    if (!P.comp) P.comp = lienzo(CW * E, CH * E, true);
    P.gc = P.comp.getContext('2d');
    P.bx = Math.round((CW / 2 + D.x - mx) * E); P.by = Math.round((HZ + D.y - top) * E);
    P.gc.drawImage(cielo.cielo, 0, 0);
    P.gc.drawImage(P.atras, P.bx, P.by); P.gc.drawImage(P.disco, P.bx + P.px, P.by + P.py); P.gc.drawImage(P.delante, P.bx, P.by);
    P.gc.drawImage(cielo.bruma, 0, (HZ - 36) * E);
  } else {
    P.cielo = null; P.bx = P.by = 0;
    P.comp = lienzo(P.w * E, P.h * E); P.gc = P.comp.getContext('2d', { willReadFrequently: false });
    P.gc.drawImage(P.atras, 0, 0); P.gc.drawImage(P.disco, P.px, P.py); P.gc.drawImage(P.delante, 0, 0);
  }
}

function filasOpalia(P, j0, j1) {
  const { N, idx, mul, sum, al, im } = P, { R, G, B } = P.tex, d = im.data, rot = P.rot | 0;
  for (let p = j0 * N, f = j1 * N; p < f; p++) {
    const a = al[p];
    if (!a) continue;
    const i = idx[p], t = (i & ~MT) | ((i + rot) & MT), q = p * 4, m = p * 3;
    d[q] = (R[t] * mul[m] >> 8) + sum[m];
    d[q + 1] = (G[t] * mul[m + 1] >> 8) + sum[m + 1];
    d[q + 2] = (B[t] * mul[m + 2] >> 8) + sum[m + 2];
    d[q + 3] = a;
  }
  P.gd.putImageData(im, 0, 0, 0, j0, N, j1 - j0);
}

/** Gira el planeta repintando unas pocas filas por fotograma. */
function girarOpalia(P) {
  if (!P.D) return;
  if (P.fila < P.altoDisco) {
    const j1 = Math.min(P.altoDisco, P.fila + Math.ceil(P.altoDisco / 24));
    filasOpalia(P, P.fila, j1); P.fila = j1;
    return;
  }
  // pasada completa: recompone la zona del disco entre los dos medios aros
  const g = P.gc, { E, bx, by } = P;
  const x = Math.max(0, P.px), y = Math.max(0, P.py), w = Math.min(P.atras.width - x, P.N), h = Math.min(P.atras.height - y, P.altoDisco);
  const X = Math.max(0, bx + x), Y = Math.max(0, by + y), dx = X - bx - x, dy = Y - by - y, ww = Math.min(w - dx, P.comp.width - X), hh = Math.min(h - dy, P.comp.height - Y);
  if (P.cielo) g.drawImage(P.cielo.cielo, X, Y, ww, hh, X, Y, ww, hh); else g.clearRect(X, Y, ww, hh);
  g.drawImage(P.atras, x + dx, y + dy, ww, hh, X, Y, ww, hh);
  g.drawImage(P.disco, dx + x - P.px, dy + y - P.py, ww, hh, X, Y, ww, hh);
  g.drawImage(P.delante, x + dx, y + dy, ww, hh, X, Y, ww, hh);
  if (P.cielo) {
    const b0 = (HZ - 36) * E, b1 = Math.max(Y, b0), b2 = Math.min(Y + hh, b0 + P.cielo.bruma.height);
    if (b2 > b1) g.drawImage(P.cielo.bruma, X, b1 - b0, ww, b2 - b1, X, b1, ww, b2 - b1);
  }
  P.fila = 0; P.rot = (P.rot + 1.6) % TW;
}

/* ============================================================ recursos compartidos (una vez por escala) */

const ALMACEN = new Map();
/**
 * Algo que se calcula la primera vez que hace falta. Si `fn` es un generador también se puede adelantar a trozos:
 * `paso()` hace uno (true al acabar) y `yield* aRatos()` los hace todos cediendo el paso.
 */
function perezoso(fn) {
  let v = null, it = null;
  const f = () => { while (!f.paso()); return v; };
  f.paso = () => {
    if (v) return true;
    it ||= fn();
    if (typeof it.next !== 'function') v = it;
    else { const p = it.next(); if (p.done) v = p.value; }
    if (v) it = null;
    return !!v;
  };
  f.aRatos = function* () { while (!f.paso()) yield; return v; };
  return f;
}

function recursos(E) {
  let A = ALMACEN.get(E);
  if (A) return A;
  A = {};
  A.opalia = perezoso(hornearOpalia);
  A.cielo = TEMAS.map((T, i) => perezoso(() => hornearCielo(i, E)));
  A.pilon = TEMAS.map(T => perezoso(() => todos([hornearPilon(T, E, 1), hornearPilon(T, E, -1)])));
  A.cristal = TEMAS.map(T => perezoso(() => todos([0, 1, 2].map(v => hornearCristales(T, E, v)))));
  A.nave = perezoso(() => {
    const F = modeloNave();
    return todos([-3, -2, -1, 0, 1, 2, 3].map(k => hornear(4.8, 3.6, 2.4, 3.1, FOCAL / Z_NAVE * E, 1, (g, p) => pintarModelo(g, F, { ppm: p, ala: k * 0.12, gui: k * 0.055, cab: 0.36, dist: 11, yc: 0.75, filo: 'rgba(138,255,193,0.5)', grosor: 3 }))));
  });
  const filos = ['rgba(181,155,255,0.75)', 'rgba(127,214,255,0.7)', 'rgba(220,208,255,0.7)', 'rgba(138,255,193,0.7)', 'rgba(127,214,255,0.8)', 'rgba(255,138,224,0.8)', 'rgba(255,194,122,0.8)', 'rgba(255,138,224,0.8)', 'rgba(127,214,255,0.8)'];
  A.coche = TIPOS.map((t, i) => perezoso(() => {
    const F = i < 4 ? modeloCarguero(i) : i < 6 ? modeloFurgon(i - 4) : modeloRival(i - 6), alto = i < 4 ? 5.6 : i < 6 ? 3.6 : 2.8;
    const ancho = i < 4 ? 8.4 : 6.4;
    return todos([-2, -1, 0, 1, 2].map(k => hornear(ancho, alto, ancho / 2, alto - 0.5, 17 * E, 5, (g, p) => {
      g.fillStyle = 'rgba(181,155,255,0.16)'; g.beginPath(); g.ellipse(0, 0, t.hw * RW * 1.25, 0.34, 0, 0, TAU); g.fill();
      pintarModelo(g, F, { ppm: p, gui: k * 0.15, filo: filos[i], grosor: 2.4 });
    })));
  }));
  A.roca = perezoso(() => todos([1, 2, 3, 4].map(s => { const F = modeloRoca(s); return hornear(2.8, 2.4, 1.4, 2.2, 26 * E, 4, (g, p) => pintarModelo(g, F, { ppm: p, dist: 14, filo: 'rgba(181,155,255,0.55)', grosor: 2 })); })));
  A.cartel = CARTELES.map(([t, c]) => perezoso(() => hornearCartel(t, c, E)));
  A.flecha = perezoso(() => todos([hornearFlecha(-1, E), hornearFlecha(1, E)]));
  A.puerta = perezoso(() => hornearPuerta(E));
  A.aro = perezoso(() => hornearAro(E));
  A.celula = perezoso(() => hornearCelula(E));
  // penumbra alargada detrás de los rótulos: se leen también sobre un planeta de su mismo color
  A.penumbra = perezoso(() => {
    const w = 128, h = 40, c = lienzo(w, h), g = c.getContext('2d', { willReadFrequently: true }), im = g.createImageData(w, h);
    const cae = (u, a) => suave(0, a, 1 - Math.abs(2 * u - 1));
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { im.data[i] = 7; im.data[i + 1] = 5; im.data[i + 2] = 15; im.data[i + 3] = 255 * cae((x + 0.5) / w, 0.8) * cae((y + 0.5) / h, 0.8); }
    g.putImageData(im, 0, 0);
    return c;
  });
  // se van preparando poco a poco mientras se ve el título, para que nada dé tirones después
  A.cola = [A.opalia, A.cielo[0], A.nave, A.pilon[0], A.puerta, A.roca, ...A.coche, A.flecha, A.celula, ...A.cartel, A.cristal[0], A.aro, A.penumbra];
  for (let i = 1; i < TEMAS.length; i++) A.cola.push(A.cielo[i], A.pilon[i], A.cristal[i]);
  /** Adelanta lo que falta durante unos ms (al menos un trozo) y devuelve true si ya no falta nada. */
  A.preparar = (ms = 1.5) => {
    if (!A.cola.length) return true;
    const fin = performance.now() + ms;
    do { if (A.cola[0].paso()) A.cola.shift(); } while (A.cola.length && performance.now() < fin);
    return !A.cola.length;
  };
  // colores de la pista por tema y nivel de bruma
  A.color = [];
  for (const T of TEMAS) for (let f = 0; f < NF; f++) {
    const b = rgbDe(T.bruma), k = NIEBLA[f], m = (h, x = k) => mez(rgbDe(h), b, x);
    A.color.push({
      // todo opaco menos los velos: rellenar sin mezclar cuesta la tercera parte
      polvo: css(m(T.polvo[0])), velo: css(rgbDe(T.surcos[0]), [0.2, 0.17, 0.1, 0, 0][f]),
      surco: css(mez(m(T.polvo[0]), m(T.surcos[0]), [0.42, 0.37, 0.32, 0.26, 0.2][f])),
      surco2: css(mez(m(T.polvo[0]), m(T.surcos[1]), [0.7, 0.64, 0.55, 0.42, 0.3][f])),
      via: css(m(T.via[0], k * 0.7)), via2: css(mez(m(T.via[0], k * 0.7), m(T.via[1], k * 0.7), [1, 0.85, 0.45, 0, 0][f])),
      junta: css(mez(m(T.via[1], k * 0.7), rgbDe(T.marca), [0.32, 0.27, 0.17, 0, 0][f])),
      marca: css(mez(rgbDe(T.marca), rgbDe(T.via[0]), 0.35 + k * 0.4)),
      borde: css(mez(rgbDe(T.borde), [255, 255, 255], 0.3)), halo: css(rgbDe(T.borde), [0.3, 0.29, 0.27, 0.24, 0.2][f]),
      canto: css(mez(m(T.polvo[0]), rgbDe(T.borde), [0.2, 0.19, 0.17, 0.15, 0.13][f])),
    });
  }
  ALMACEN.set(E, A);
  return A;
}

/* ============================================================ pista */

function crearPista() {
  return {
    k: new Float32Array(NSEG), y: new Float32Array(NSEG), tema: new Uint8Array(NSEG), arco: new Uint8Array(NSEG),
    ob: new Uint8Array(NSEG * 2), ov: new Uint8Array(NSEG * 2), ou: new Float32Array(NSEG * 2), oe: new Float32Array(NSEG * 2),
    pad: new Float32Array(NSEG).fill(9), cel: new Float32Array(NSEG).fill(9), b1: new Float32Array(NSEG), b2: new Float32Array(NSEG),
  };
}

export default {
  id: 'carrera',
  titulo: 'Anillo de Opalia',
  subtitulo: 'Vuelo rasante sobre los anillos',
  descripcion: 'Una autopista de luz flota sobre los anillos de Opalia. Acelera, adelanta cargueros y rivales, y llega a cada punto de control antes de quedarte sin energía.',
  color: '#8affc1',
  colores: ['#8affc1', '#b59bff'],
  ancho: 320,
  alto: 240,
  mando: { direcciones: 'cuatro', botones: { a: 'Acelerar', b: 'Frenar' } },
  instrucciones: ['◀ ▶ gira · A acelera · B frena', 'Las flechas cian dan impulso', 'Llega a cada control con energía'],
  records: [52000, 40000, 30000, 21000, 12000],

  // Cielos, planeta y naves se calculan píxel a píxel la primera vez: cada `yield` es un sitio donde se puede parar
  *crear(api) {
    letra = api.letra;
    const { ancho, alto, azar, limitar, mezclar } = api;
    const C = api.PALETA, son = api.sonido;
    const E = Math.max(1, Math.round((api.pantalla && api.pantalla.escala) || 2));
    const A = recursos(E);
    const parts = api.crearParticulas(180);

    /* ================================================== proyección de la pista */

    const nz = new Float32Array(NV + 1), nwx = new Float32Array(NV + 1), nwy = new Float32Array(NV + 1), nm = new Float32Array(NV + 1);
    const ns = new Float32Array(NV + 1), nX = new Float32Array(NV + 1), nY = new Float32Array(NV + 1), nYp = new Float32Array(NV + 1), nW = new Float32Array(NV + 1);
    const nTope = new Float32Array(NV + 1), nTopeP = new Float32Array(NV + 1), nGr = new Uint8Array(NV + 1);
    const NR = 38;                                                  // tramos cercanos con franjas
    const fv = new Uint8Array(NV + 1), f1 = new Float32Array(NV + 1), f2 = new Float32Array(NV + 1), fx = new Float32Array(NV + 1), fw = new Float32Array(NV + 1);
    const p1 = new Float32Array(NV + 1), p2 = new Float32Array(NV + 1);
    let i0 = 0;                                                     // tramo donde cae el plano cercano

    /** V: { z, x, y, hor, foc, cx } — cámara. */
    function proyectar(P, V) {
      i0 = Math.floor((V.z + CERCA) / SEG);
      const s = i0 & MASK, s2 = (i0 + 1) & MASK, f = (V.z + CERCA) / SEG - i0;
      let k = P.k[s], d = (i0 + 1) * SEG - V.z, x = 0.5 * k * d * d, m = k * d;
      nz[0] = CERCA; nwx[0] = 0.5 * k * CERCA * CERCA; nwy[0] = P.y[s] + (P.y[s2] - P.y[s]) * f; nm[0] = k * CERCA;
      nz[1] = d; nwx[1] = x; nwy[1] = P.y[s2]; nm[1] = m;
      for (let n = 2; n <= NV; n++) {
        k = P.k[(i0 + n - 1) & MASK];
        x += m * SEG + 0.5 * k * SEG * SEG; m += k * SEG; d += SEG;
        nz[n] = d; nwx[n] = x; nwy[n] = P.y[(i0 + n) & MASK]; nm[n] = m;
      }
      for (let n = 0; n <= NV; n++) {
        const e = V.foc / nz[n];
        ns[n] = e; nX[n] = V.cx + (nwx[n] - V.x) * e; nY[n] = V.hor + (V.y - nwy[n]) * e; nYp[n] = nY[n] + ALT_POLVO * e; nW[n] = RW * e;
        nGr[n] = P.tema[(i0 + n) & MASK] * NF + NIVEL_NIEBLA[n];
      }
    }

    const PT = { x: 0, y: 0, e: 0, n: 0, m: 0 };
    /** Punto de la calzada a z metros de la cámara y posición lateral u. */
    function punto(V, z, u) {
      if (z < CERCA) z = CERCA;
      const n = z < nz[1] ? 0 : Math.min(NV - 1, 1 + Math.floor((z - nz[1]) / SEG)), f = (z - nz[n]) / (nz[n + 1] - nz[n]);
      const e = V.foc / z;
      PT.e = e; PT.n = n; PT.m = nm[n] + (nm[n + 1] - nm[n]) * f;
      PT.x = V.cx + (nwx[n] + (nwx[n + 1] - nwx[n]) * f + u * RW - V.x) * e;
      PT.y = V.hor + (V.y - nwy[n] - (nwy[n + 1] - nwy[n]) * f) * e;
      return PT;
    }

    // tiradas visibles: contornos por trozos continuos con el mismo color
    const tiras = () => ({ x: new Float32Array(NV * 2 + 8), w: new Float32Array(NV * 2 + 8), y: new Float32Array(NV * 2 + 8), a: new Int16Array(96), b: new Int16Array(96), g: new Uint8Array(96), n: 0, m: 0 });
    const tP = tiras(), tV = tiras();

    function recortar(T, Y, tope, via) {
      let lim = 1e6, abierta = false, gr = -1, n = 0, m = 0;
      const { x, w, y, a, b } = T;
      for (let i = 0; i < NV; i++) {
        tope[i] = lim;
        const y1 = Y[i], y2 = Y[i + 1];
        if (y2 >= lim) { abierta = false; if (via) fv[i] = 0; else p1[i] = p2[i] = 0; continue; }
        let xa = nX[i], wa = nW[i], ya = y1;
        if (y1 > lim) { const t = (y1 - lim) / (y1 - y2); xa += (nX[i + 1] - xa) * t; wa += (nW[i + 1] - wa) * t; ya = lim; }
        if (via) { fv[i] = 1; f1[i] = ya; f2[i] = y2; fx[i] = xa; fw[i] = wa; } else { p1[i] = ya; p2[i] = y2; }
        if (!abierta || nGr[i] !== gr) {
          if (m >= 95) break;
          gr = nGr[i]; a[m] = n; T.g[m] = gr; m++;
          x[n] = xa; w[n] = wa; y[n] = ya; n++;
        } else if (n - 1 > a[m - 1] && y[n - 1] - y2 < 0.6) n--;     // punto casi igual: se sustituye
        x[n] = nX[i + 1]; w[n] = nW[i + 1]; y[n] = y2; n++;
        b[m - 1] = n;
        abierta = true; lim = y2;
      }
      tope[NV] = lim;
      T.n = n; T.m = m;
    }

    function franja(g, T, r, u0, u1) {
      const { x, w, y } = T, a = T.a[r], b = T.b[r];
      g.moveTo(x[a] + u0 * w[a], y[a]);
      for (let i = a + 1; i < b; i++) g.lineTo(x[i] + u0 * w[i], y[i]);
      for (let i = b - 1; i >= a; i--) g.lineTo(x[i] + u1 * w[i], y[i]);
      g.closePath();
    }

    /** Averigua qué se ve de la pista. Devuelve la fila más alta que tapa el polvo. */
    function preparar(P, V) {
      proyectar(P, V);
      recortar(tP, nYp, nTopeP, false);
      recortar(tV, nY, nTope, true);
      return Math.min(alto, nTopeP[NV]);
    }

    /** Cinta vertical (barandilla) a lo largo de la tirada, entre las alturas h0 y h1. */
    function cinta(g, T, r, u, h0, h1, min) {
      const { x, w, y } = T, a = T.a[r], b = T.b[r], k0 = h0 / RW, k1 = (h1 - h0) / RW;
      g.moveTo(x[a] + u * w[a], y[a] - k0 * w[a]);
      for (let i = a + 1; i < b; i++) g.lineTo(x[i] + u * w[i], y[i] - k0 * w[i]);
      for (let i = b - 1; i >= a; i--) { const h = k1 * w[i]; g.lineTo(x[i] + u * w[i], y[i] - k0 * w[i] - (h > min ? h : min)); }
      g.closePath();
    }

    function dibujarSuelo(g, P, V, t) {
      const COL = A.color;
      // polvo del anillo: base, franjas (velocidad) y surcos concéntricos
      for (let r = tP.m - 1; r >= 0; r--) {
        const y0 = tP.y[tP.b[r] - 1], y1 = Math.min(alto + 6, tP.y[tP.a[r]]);
        if (y1 <= y0) continue;
        g.fillStyle = COL[tP.g[r]].polvo;
        g.fillRect(-6, y0, ancho + 12, y1 - y0 + 0.5);
      }
      for (let r = 0; r < tP.m; r++) {
        const c = COL[tP.g[r]];
        if (tP.g[r] % NF > 3) continue;                           // tan lejos ya no se distinguen
        g.beginPath();
        for (let l = -1; l < 2; l += 2) { franja(g, tP, r, l * 1.5, l * 1.72); franja(g, tP, r, l * 2.5, l * 3.3); franja(g, tP, r, l * 5.4, l * 6); franja(g, tP, r, l * 9, l * 12); }
        g.fillStyle = c.surco; g.fill();
        g.beginPath();
        for (let l = -1; l < 2; l += 2) { franja(g, tP, r, l * 1.95, l * 2.3); franja(g, tP, r, l * 4, l * 5); franja(g, tP, r, l * 7, l * 8.4); franja(g, tP, r, l * 14, l * 22); }
        g.fillStyle = c.surco2; g.fill();
      }
      for (let i = 0; i < NR;) {
        const gr = nGr[i];
        g.beginPath();
        for (; i < NR && nGr[i] === gr; i++) if (((i0 + i) >> 1) & 1 && p1[i] > p2[i] && p2[i] < alto) g.rect(-6, p2[i], ancho + 12, p1[i] - p2[i]);
        g.fillStyle = COL[gr].velo; g.fill();
      }
      // cristalitos de hielo que brillan en el polvo
      g.fillStyle = 'rgba(236,228,255,0.6)';
      g.beginPath();
      for (let i = 1; i < 40; i++) {
        const s = (i0 + i) & MASK, y = nYp[i];
        if (y > nTopeP[i] + 0.01 || y > alto) continue;
        const e = ns[i], q = Math.max(0.5, e * 0.09);
        g.rect(nX[i] + P.b1[s] * RW * e, y - q, q, q); g.rect(nX[i] + P.b2[s] * RW * e, y - q * 1.4, q, q);
      }
      g.fill();
      // calzada: canto iluminado, firme, franjas y juntas luminosas
      for (let r = 0; r < tV.m; r++) { if (tV.g[r] % NF > 2) continue; g.beginPath(); franja(g, tV, r, -1.22, 1.22); g.fillStyle = COL[tV.g[r]].canto; g.fill(); }
      for (let r = 0; r < tV.m; r++) { g.beginPath(); franja(g, tV, r, -1.02, 1.02); g.fillStyle = COL[tV.g[r]].via; g.fill(); }
      for (let i = 0; i < NR;) {
        const gr = nGr[i], j = i;
        g.beginPath();
        for (; i < NR && nGr[i] === gr; i++) if ((i0 + i) & 1 && fv[i] && f2[i] < alto) cuadro(g, i, -1, 1);
        g.fillStyle = COL[gr].via2; g.fill();
        g.beginPath();
        for (i = j; i < NR && nGr[i] === gr; i++) if (((i0 + i) & 3) === 0 && fv[i] && f2[i] < alto) cuadro(g, i, -0.95, 0.95, 0.14);
        g.fillStyle = COL[gr].junta; g.fill();
      }
      // líneas de carril y bordes
      for (let r = 0; r < tV.m; r++) {
        if (tV.g[r] % NF > 2) continue;
        g.beginPath(); franja(g, tV, r, -0.985, -0.955); franja(g, tV, r, 0.955, 0.985);
        g.fillStyle = COL[tV.g[r]].marca; g.fill();
      }
      for (let i = 0; i < 60;) {
        const gr = nGr[i];
        g.beginPath();
        for (; i < 60 && nGr[i] === gr; i++) {
          if ((i0 + i) % 3 || !fv[i] || f2[i] > alto) continue;
          const a = Math.max(0.012, 0.3 / fw[i]);
          cuadro(g, i, -0.333 - a, -0.333 + a); cuadro(g, i, 0.333 - a, 0.333 + a);
        }
        g.fillStyle = COL[gr].marca; g.fill();
      }
      dibujarFlechas(g, P, V, t);
      // barandillas de luz: resplandor, núcleo y postes
      for (let r = tV.m - 1; r >= 0; r--) {
        const c = COL[tV.g[r]];
        if (tV.g[r] % NF < 4) {
          g.beginPath(); cinta(g, tV, r, -1.03, 0.1, 1.15, 1.2); cinta(g, tV, r, 1.03, 0.1, 1.15, 1.2);
          g.fillStyle = c.halo; g.fill();
        }
        g.beginPath(); cinta(g, tV, r, -1.03, 0.5, 0.74, 0.6); cinta(g, tV, r, 1.03, 0.5, 0.74, 0.6);
        g.fillStyle = c.borde; g.fill();
      }
      g.beginPath();
      for (let i = 1; i < 44; i++) {
        if (((i0 + i) & 3) || nY[i] > nTope[i] + 0.01) continue;
        const e = ns[i], q = Math.max(0.5, e * 0.09);
        g.rect(nX[i] - 1.03 * nW[i] - q / 2, nY[i] - e * 0.62, q, e * 0.8); g.rect(nX[i] + 1.03 * nW[i] - q / 2, nY[i] - e * 0.62, q, e * 0.8);
      }
      g.fillStyle = 'rgba(181,155,255,0.8)'; g.fill();
    }

    /** Trozo de calzada del tramo i entre u0 y u1 (`largo`: qué parte del tramo ocupa, desde el borde cercano). */
    function cuadro(g, i, u0, u1, largo = 1) {
      const x1 = fx[i], w1 = fw[i], y1 = f1[i], x2 = x1 + (nX[i + 1] - x1) * largo, w2 = w1 + (nW[i + 1] - w1) * largo, y2 = y1 + (f2[i] - y1) * largo;
      g.moveTo(x1 + u0 * w1, y1); g.lineTo(x2 + u0 * w2, y2); g.lineTo(x2 + u1 * w2, y2); g.lineTo(x1 + u1 * w1, y1); g.closePath();
    }

    /** Flechas cian de impulso pintadas sobre la calzada. */
    function dibujarFlechas(g, P, V, t) {
      for (let i = 60; i >= 0; i--) {
        const s = (i0 + i) & MASK, u = P.pad[s];
        if (u > 5 || !fv[i]) continue;
        const z0 = (i0 + i) * SEG - V.z;
        g.fillStyle = 'rgba(127,214,255,0.2)';
        g.beginPath();
        let q = punto(V, z0, u - 0.27); g.moveTo(q.x, q.y); q = punto(V, z0 + 10, u - 0.27); g.lineTo(q.x, q.y);
        q = punto(V, z0 + 10, u + 0.27); g.lineTo(q.x, q.y); q = punto(V, z0, u + 0.27); g.lineTo(q.x, q.y); g.closePath(); g.fill();
        for (let k = 0; k < 3; k++) {
          const a = z0 + 0.5 + k * 3.1;
          if (a + 3 < CERCA) continue;
          g.globalAlpha = 0.55 + 0.45 * Math.sin(t * 10 - k * 1.5);
          g.fillStyle = '#9fe4ff';
          g.beginPath();
          q = punto(V, a, u - 0.23); g.moveTo(q.x, q.y); q = punto(V, a + 1.5, u); g.lineTo(q.x, q.y); q = punto(V, a, u + 0.23); g.lineTo(q.x, q.y);
          q = punto(V, a + 1.4, u + 0.23); g.lineTo(q.x, q.y); q = punto(V, a + 2.9, u); g.lineTo(q.x, q.y); q = punto(V, a + 1.4, u - 0.23); g.lineTo(q.x, q.y);
          g.closePath(); g.fill();
        }
        g.globalAlpha = 1;
      }
    }

    /** Pinta el sprite S apoyado en (x, y) a escala e (px por metro), sin pasar por debajo de la fila `tope`. */
    function sprite(g, S, x, y, e, tope) {
      let k = 0;
      const nec = e * E * 0.85;
      while (k < S.n.length - 1 && S.ppm / (2 << k) >= nec) k++;
      const c = S.n[k], w = S.w[k] * e, h = S.h[k] * e, x0 = x - S.ax * e, y0 = y - S.ay * e;
      if (w < 0.7 || x0 > ancho + 6 || x0 + w < -6 || y0 >= tope || y0 > alto + 6) return;
      if (y0 + h > tope) { const f = (tope - y0) / h; g.drawImage(c, 0, 0, c.width, c.height * f, x0, y0, w, h * f); } else g.drawImage(c, x0, y0, w, h);
    }

    const NEUTRO = {};
    /** Objetos y tráfico, de lejos a cerca. `lista(n)` pinta lo que se mueve en el tramo n; se le llama antes que a los objetos del nudo n. */
    function dibujarCosas(g, P, V, t, lista) {
      for (let n = NV - 1; n >= 0; n--) {
        lista(g, n, V, t);
        if (n === 0 || nz[n] < 3.4) continue;
        const s = (i0 + n) & MASK, e = ns[n], X = nX[n], te = P.tema[s];
        const op = n < 40 ? 1 : 1 - (n - 40) / NV;
        const arco = P.arco[s];
        if (arco) { g.globalAlpha = op; sprite(g, arco === 2 ? A.puerta() : A.aro(), X, nY[n], e, nTope[n]); g.globalAlpha = 1; }
        for (let j = s * 2; j < s * 2 + 2; j++) {
          const tipo = P.ob[j];
          if (!tipo) continue;
          const u = P.ou[j], x = X + u * RW * e;
          if (x < -150 || x > ancho + 150) continue;
          g.globalAlpha = op;
          const z = P.oe[j];
          if (tipo === PILON) sprite(g, A.pilon[te]()[u < 0 ? 0 : 1], x, nY[n], e, nTopeP[n]);
          else if (tipo === CRISTAL) sprite(g, A.cristal[te]()[P.ov[j]], x, nYp[n], e * z, nTopeP[n]);
          else if (tipo === ROCA) sprite(g, A.roca()[P.ov[j]], x, nYp[n] - (0.8 + 0.5 * Math.sin(t * 1.1 + s)) * e, e * z, nTopeP[n]);
          else if (tipo === CARTEL) sprite(g, A.cartel[P.ov[j]](), x, nY[n], e, nTopeP[n]);
          else sprite(g, A.flecha()[P.ov[j]], x, nY[n], e, nTopeP[n]);
        }
        g.globalAlpha = 1;
        const cu = P.cel[s];
        if (cu < 5 && n < 80) sprite(g, A.celula(), X + cu * RW * e, nY[n] - (0.35 + 0.2 * Math.sin(t * 4 + s)) * e, e, nTope[n]);
      }
    }

    /* ================================================== cielo */

    const opalias = [crearOpalia(E), crearOpalia(E)];
    let opActiva = 0, temaA = -1, temaB = -1, kTema = 1, obra = null;

    /**
     * Monta el cielo del tema `i` en el hueco que no se ve. Con plazo, solo adelanta trabajo: así, al llegar a un control,
     * el siguiente ya está hecho y la partida no da un tirón. Devuelve true cuando está listo.
     */
    function montarCielo(i, ms = Infinity) {
      if (obra?.i !== i) obra = { i, pasos: montarOpalia(opalias[opActiva ^ 1], TEMAS[i].planeta, A.opalia, A.cielo[i]), hecha: false };
      const fin = performance.now() + ms;
      while (!obra.hecha) { obra.hecha = obra.pasos.next().done; if (performance.now() >= fin) break; }
      return obra.hecha;
    }
    /** El cielo que hará falta después, a ratos: primero los sprites y luego el planeta. Solo si el otro hueco no se está viendo. */
    function preverCielo(i, ms = 1.5) { if (A.preparar(ms) && kTema >= 1 && i !== temaB) montarCielo(i, ms); }

    function ponerTema(i, deGolpe) {
      if (i === temaB) { if (deGolpe) kTema = 1; return; }
      montarCielo(i);
      temaA = temaB; temaB = i; kTema = deGolpe || temaA < 0 ? 1 : 0;
      opActiva ^= 1; obra = null;
    }

    /** Copia el cielo ya compuesto, solo hasta la fila `hasta` (más abajo lo tapa el polvo). */
    function pintarCielo(g, op, hor, rumbo, alfa, hasta) {
      const c = op.comp, sx = limitar(Math.round(((CW - ancho) / 2 - 4 + rumbo) * E), 0, c.width - (ancho + 8) * E), sy = Math.max(0, Math.round((HZ - hor - 4) * E));
      const w = (ancho + 8) * E, h = Math.min(c.height - sy, Math.ceil((hasta + 6) * E));
      if (h <= 0) return;
      g.globalAlpha = alfa;
      g.drawImage(c, sx, sy, w, h, -4, -4, w / E, h / E);
      g.globalAlpha = 1;
    }

    function dibujarCielo(g, hor, rumbo, t, hasta) {
      if (kTema < 1 && temaA >= 0) pintarCielo(g, opalias[opActiva ^ 1], hor, rumbo, 1, hasta);
      pintarCielo(g, opalias[opActiva], hor, rumbo, kTema, hasta);
      // unas pocas estrellas que titilan
      g.fillStyle = '#ffffff';
      for (let i = 0; i < 16; i++) {
        const x = ((hash(i * 4.1) * 420 - rumbo) % 420 + 420) % 420 - 50, y = hor - 40 - hash(i * 8.3) * 76;
        if (y < 0) continue;
        g.globalAlpha = 0.45 + 0.45 * Math.sin(t * (1.2 + hash(i) * 2) + i * 2);
        g.fillRect(x, y, 1, 1);
      }
      g.globalAlpha = 1;
    }

    /* ================================================== generación de la pista */

    const pista = crearPista();
    let gi = 0, gSec = 1, gPuerta = 0;                    // tramo, sector y próximo control que se están generando
    let kA = 0, kB = 0, kI = 0, kE = 1, kH = 0;           // curvatura: de kA a kB en kE tramos y kH más de mantener
    let yA = 0, yB = 0, yI = 0, yN = 1;                   // altura: de yA a yB en yN tramos
    let gPad = 0, gCel = 0, gCartel = 0, gEse = 0;

    const temaDe = s => (s - 1) % TEMAS.length;
    const dureza = s => Math.min(1, (s - 1) / 9);         // 0 en el primer sector, 1 desde el décimo

    function poner(s, lado, tipo, u, variante = 0, esc = 1) {
      const j = s * 2 + lado;
      pista.ob[j] = tipo; pista.ou[j] = u; pista.ov[j] = variante; pista.oe[j] = esc;
    }

    function nuevaCurva(d, te, resta) {
      kA = kB; kI = 0;
      if (resta < 34 || resta > LARGO_SECTOR - 16) { kB = 0; kE = 10; kH = Math.max(4, Math.min(24, resta > 100 ? 14 : resta - 6)); return; }
      const fuerte = 0.0021 + d * 0.0034, r = azar();
      if (gEse > 0) { gEse--; kB = -Math.sign(kA || azar.signo()) * fuerte * azar.entre(0.7, 1); kE = 16; kH = azar.entero(4, 14); return; }
      if (te === 2 && r < 0.5) { gEse = azar.entero(2, 4); kB = azar.signo() * fuerte * 0.9; kE = 12; kH = azar.entero(4, 12); return; }
      if (kA !== 0 && r < 0.62) { kB = 0; kE = azar.entero(8, 14); kH = azar.entero(6, Math.round(26 - d * 14)); return; }
      if (te === 3) { kB = azar.signo() * fuerte * azar.entre(0.4, 0.7); kE = 22; kH = azar.entero(24, 60); return; }
      kB = azar.signo() * fuerte * azar.entre(0.55, te === 4 ? 1.12 : 1);
      kE = azar.entero(9, 16); kH = azar.entero(8, 34);
    }

    function nuevaLoma(d, te, resta) {
      yA = yB; yI = 0;
      if (resta < 24) { yN = Math.max(8, resta + 12); return; }
      const amp = [8, 17, 10, 6, 12, 20][te] * (0.8 + 0.7 * d);
      yN = azar.entero(te === 1 ? 26 : 30, te === 3 ? 70 : 48);
      const r = azar();
      if (r < 0.2) { yN = azar.entero(10, 22); return; }                        // un rato llano
      yB = limitar(yA + (yA > 18 ? -1 : yA < -18 ? 1 : azar.signo()) * amp * azar.entre(0.5, 1.15), -44, 44);
    }

    function nuevoTramo() {
      const i = gi++, s = i & MASK, P = pista;
      P.arco[s] = 0; P.pad[s] = 9; P.cel[s] = 9; P.ob[s * 2] = 0; P.ob[s * 2 + 1] = 0;
      if (i === gPuerta) { P.arco[s] = 2; gSec++; gPuerta += LARGO_SECTOR; gPad = i + 40; gCel = i + azar.entero(150, 330); }
      const resta = gPuerta - i, te = temaDe(gSec), d = dureza(gSec), hecho = LARGO_SECTOR - resta;
      P.tema[s] = te;
      if (kI >= kE + kH) nuevaCurva(d, te, resta);
      const f = (kI + 0.5) / kE;
      P.k[s] = kI < kE ? kA + (kB - kA) * f * f * (3 - 2 * f) : kB;
      kI++;
      if (yI >= yN) nuevaLoma(d, te, resta);
      P.y[s] = yA + (yB - yA) * (0.5 - 0.5 * Math.cos(Math.PI * yI / yN));
      yI++;
      const lado = azar() < 0.5 ? 0 : 1;
      P.b1[s] = -(1.4 + azar() * azar() * 14); P.b2[s] = 1.4 + azar() * azar() * 14;

      // junto a la pista
      const T = TEMAS[te], k = P.k[s], ka = Math.abs(k);
      if (i % 12 === 0) { poner(s, 0, PILON, -1.2); poner(s, 1, PILON, 1.2); }
      else if (resta === 200) poner(s, 1, CARTEL, 2.35, 5);
      else if (resta === 100) poner(s, 0, CARTEL, -2.35, 6);
      else if (ka > 0.0024 && i % 6 === 3) poner(s, k > 0 ? 0 : 1, FLECHA, k > 0 ? -1.75 : 1.75, k > 0 ? 1 : 0);
      else if (hecho > 30 && resta > 120 && i > gCartel) { gCartel = i + azar.entero(110, 190); poner(s, lado, CARTEL, lado ? 2.35 : -2.35, azar.entero(0, 4)); }
      else for (let j = 0; j < 2; j++) {
        const r = azar(), l = j ? 1 : -1;
        if (r < T.escena.cristal) poner(s, j, CRISTAL, l * (1.7 + azar() * azar() * 4.5), azar.entero(0, 2), azar.entre(0.7, 1.25));
        else if (r < T.escena.cristal + T.escena.roca) poner(s, j, ROCA, l * (1.62 + azar() * azar() * 5), azar.entero(0, 3), azar.entre(0.7, 2.1));
      }
      if (T.escena.aros && !P.arco[s] && i % 9 === 4 && hecho % 170 > 60 && resta > 20) P.arco[s] = 1;
      // flechas de impulso y células de energía
      if (i >= gPad && resta > 26) { P.pad[s] = azar.elegir(CARRILES); gPad = i + azar.entero(70, 130); }
      if (i === gCel && resta > 20) {
        let c = azar.elegir(CARRILES);
        for (let q = -3; q < 3; q++) if (P.pad[(i + q) & MASK] === c) c = c === 0 ? 0.66 : 0;
        P.cel[s] = c;
      }
    }

    function reiniciarPista(sector) {
      gi = 0; gSec = sector; gPuerta = LARGO_SECTOR; gPad = 70; gCel = azar.entero(200, 330); gCartel = 26; gEse = 0;
      kA = kB = 0; kI = 0; kE = 1; kH = 36; yA = yB = 0; yI = 0; yN = 26;
      while (gi < NV + 40) nuevoTramo();
    }

    const alturaEn = z => { const q = z / SEG, i = Math.floor(q), a = pista.y[i & MASK]; return a + (pista.y[(i + 1) & MASK] - a) * (q - i); };
    const curvaEn = z => pista.k[Math.floor(z / SEG) & MASK];

    /* ================================================== estado de la partida */

    let z = 0, x = 0, v = 0, giro = 0, empuje = 0, h = 0, vh = 0, vyAnt = 0;   // nave
    let energia = 0, sector = 1, extra = 0, dados = 0, zPuerta = 0;
    let impulso = 0, enPolvo = 0, tGolpe = 0, tRoce = 0, golpes = 0, adelantos = 0, racha = 0, tRacha = 0;
    let fase = 'carrera', tFase = 0, finEnviado = false, demos = 0;
    let rumbo = 0, pend = 0, kFoc = 0, sacudida = 0, camY = 0, camX = 0, quieta = 0;
    let zTraf = 0, tDetras = 0, tPitido = 0, tPolvo = 0;
    const V = { z: 0, x: 0, y: 0, hor: HOR, foc: FOCAL, cx: ancho / 2 };
    const cartel = { t: 9, dur: 0, a: '', b: '', c: '', col: C.verde };   // rótulo central
    const cartel2 = { a: '', b: '', c: '', col: C.verde, dur: 0 };        // el que viene detrás
    const TX = [];                                                        // textos flotantes
    for (let i = 0; i < 8; i++) TX.push({ on: false, s: '', x: 0, y: 0, t: 0, c: C.blanco, tam: 16 });

    function flotar(s, px, py, c, tam = 16) {
      const m = s.length * tam * 0.2 + 4;
      let o = TX[0];
      for (const q of TX) { if (!q.on) { o = q; break; } if (q.t > o.t) o = q; }
      o.on = true; o.s = s; o.x = limitar(px, m, ancho - m); o.y = py; o.t = 0; o.c = c; o.tam = tam;
      // los que siguen subiendo en la misma columna se apartan hacia arriba para no pisarse
      let techo = py - 13;
      for (const q of TX.filter(q => q.on && q !== o && Math.abs(q.x - o.x) < 80).sort((a, b) => a.t - b.t)) {
        const y = subido(q);
        if (y > techo) q.y -= y - techo;
        techo = Math.min(techo, y) - 13;
      }
    }
    const subido = o => o.y - 28 * (o.t / 0.95);   // dónde va ahora mismo; todos suben a la vez y guardan la distancia

    /* ---------- tráfico */
    const MAXC = 22, coches = [], cab = new Int8Array(NV + 1);
    for (let i = 0; i < MAXC; i++) coches.push({ on: false, t: 0, z: 0, u: 0, uo: 0, v: 0, vb: 0, ti: 0, pas: false, emp: 0, sig: -1, f: 0 });

    /** ¿Cuántos carriles quedarían ocupados cerca de z si pongo algo en u? (para no hacer muros) */
    function muro(zz, u, yo) {
      let a = false, b = false, c = false;
      const marca = q => { if (q < -0.33) a = true; else if (q > 0.33) c = true; else b = true; };
      marca(u);
      for (const o of coches) if (o.on && o !== yo && Math.abs(o.z - zz) < 26) marca(o.uo);
      return a && b && c;
    }

    function ponerCoche(zz, detras) {
      let o = null;
      for (const q of coches) if (!q.on) { o = q; break; }
      if (!o) return;
      const d = dureza(sector), r = azar(), pr = 0.1 + d * 0.24;
      const t = detras ? azar.entero(4, 5) : r < pr ? azar.entero(6, 8) : r < pr + 0.32 ? azar.entero(4, 5) : azar.entero(0, 3);
      let u = azar.elegir(CARRILES);
      if (detras) { const libres = CARRILES.filter(c => Math.abs(c - x) > 0.45); u = azar.elegir(libres); }
      if (muro(zz, u, null)) { if (detras) return; u = 0; if (muro(zz, u, null)) { u = 0.66; if (muro(zz, u, null)) return; } }
      for (const q of coches) if (q.on && Math.abs(q.z - zz) < 14 && Math.abs(q.uo - u) < 0.4) return;
      o.on = true; o.t = t; o.z = zz; o.u = o.uo = u; o.vb = o.v = azar.entre(TIPOS[t].v0, TIPOS[t].v1) * (detras ? 0.95 : 1); o.ti = azar.entre(2, 7); o.pas = !!detras; o.emp = 0; o.f = azar() * 6;
    }

    function moverCoches(dt) {
      const d = dureza(sector);
      for (const o of coches) {
        if (!o.on) continue;
        const T = TIPOS[o.t], rival = o.t > 5;
        // ¿alguien más lento delante, en su carril? (la nave también cuenta)
        let hueco = 1e9, vd = 0;
        for (const q of coches) if (q.on && q !== o && q.z > o.z && Math.abs(q.u - o.uo) < 0.42) { const e = q.z - o.z - T.l; if (e < hueco) { hueco = e; vd = q.v; } }
        if (z > o.z && Math.abs(x - o.uo) < 0.45 && fase === 'carrera') { const e = z - 2.4 - o.z - T.l; if (e < hueco) { hueco = e; vd = v; } }
        let vq = o.vb * (rival ? 1 - Math.min(0.12, Math.abs(curvaEn(o.z)) * 16) : 1);
        const atasco = hueco < 8 + Math.max(0, o.v - vd) * 1.6;
        if (atasco) vq = Math.min(vq, Math.max(6, vd - (hueco < 5 ? 4 : 0)));
        o.v += limitar(vq - o.v, -34 * dt, 16 * dt);
        if (o.emp > 0) o.emp = Math.max(0, o.emp - dt * 8);
        o.z += (o.v + o.emp) * dt;
        // cambio de carril con intermitente
        if (Math.abs(o.u - o.uo) < 0.02) {
          o.ti -= dt * (atasco ? 4 : 1);
          if (o.ti <= 0) {
            o.ti = azar.entre(3, 9) - d * 2;
            const quiere = atasco || azar() < (rival ? 0.55 : 0.12 + d * 0.3);
            if (quiere) {
              const c = o.uo === 0 ? azar.signo() * 0.66 : 0;
              let libre = !muro(o.z, c, o);
              for (const q of coches) if (q.on && q !== o && Math.abs(q.uo - c) < 0.42 && Math.abs(q.z - o.z) < 20) libre = false;
              if (Math.abs(x - c) < 0.5 && o.z - z < 26 && o.z - z > -30) libre = false;       // nunca encima del jugador
              if (libre) { o.uo = c; o.f = 0.9; }
            }
          }
        } else if (o.f > 0) o.f -= dt;            // avisa antes de moverse
        else o.u += limitar(o.uo - o.u, -(rival ? 0.85 : 0.42) * dt, (rival ? 0.85 : 0.42) * dt);
        // adelantamiento
        const dz = o.z + T.l - z;
        if (!o.pas && dz < -1.5) {
          o.pas = true;
          if (fase === 'carrera') adelantar(o);
        }
        if (o.z < z - 95 || o.z > z + 760) o.on = false;
      }
      // más tráfico por delante, según avanza la nave
      while (z > zTraf) {
        ponerCoche(z + 565, false);
        zTraf += Math.max(74, 230 - 17 * (sector - 1)) * azar.entre(0.55, 1.45);
      }
      // si te paras, el tráfico te adelanta a ti
      tDetras -= dt;
      if (v < 38 && tDetras <= 0 && fase === 'carrera') { tDetras = 2.6; ponerCoche(z - 80, true); }
    }

    function adelantar(o) {
      adelantos++; racha++; tRacha = 0;
      extra += 100;
      const lado = o.u >= x ? 1 : -1;
      flotar('+100', ancho / 2 + lado * 74, 158, C.blanco);
      son.tono({ f: 520 * Math.pow(2, Math.min(racha, 12) / 12), f2: 780 * Math.pow(2, Math.min(racha, 12) / 12), dur: 0.12, tipo: 'sine', vol: 0.05, pan: lado * 0.5 });
      if (racha % 5 === 0) {
        extra += 500;
        flotar(`¡${racha} LIMPIOS! +500`, ancho / 2 + lado * 92, 178, C.ambar, 14);
        son.arpegio([76, 79, 83], { paso: 0.06, dur: 0.14, tipo: 'sine', vol: 0.05 });
      }
    }

    /* ---------- golpes: frenan y empujan, nunca rompen nada */
    const OP_CHISPA = { n: 14, vel: 90, velMin: 20, angulo: -Math.PI / 2, apertura: 2.6, vida: 0.45, colores: [C.ambar, C.blanco, C.rosa], tam: 2, gravedad: 160, friccion: 1, azar };
    const OP_POLVO = { n: 2, vel: 46, velMin: 14, angulo: -Math.PI / 2, apertura: 1.5, vida: 0.5, colores: [C.lila, C.violeta, C.gris], tam: 2.5, gravedad: 50, friccion: 1.4, azar };
    const OP_PREMIO = { n: 18, vel: 80, velMin: 16, angulo: 0, apertura: TAU, vida: 0.6, colores: [C.verde, C.blanco, C.cian], tam: 2, gravedad: 0, friccion: 2, azar };
    const xNave = () => V.cx + (x * RW - V.x) * FOCAL / Z_NAVE;
    const Y_NAVE = HOR + ALT_CAM * FOCAL / Z_NAVE;

    function golpe(lado, fuerza) {
      tGolpe = 0.55; golpes++; racha = 0; impulso = 0;
      empuje = lado * 1.5;
      parts.emitir(xNave() - lado * 22, Y_NAVE - 16, OP_CHISPA);
      api.temblor(3 + fuerza * 2, 0.28);
      son.tono({ f: 130, f2: 62, dur: 0.22, tipo: 'triangle', vol: 0.13, pan: -lado * 0.4 });
      son.ruido({ dur: 0.16, vol: 0.09, filtro: 1400, filtro2: 300, pan: -lado * 0.4 });
    }

    function choques() {
      for (const o of coches) {
        if (!o.on) continue;
        const T = TIPOS[o.t], dz = o.z - z;
        if (dz > 2.4 || dz + T.l < -2.2) continue;
        const du = x - o.u, junto = T.hw + 0.17;
        if (Math.abs(du) >= junto) continue;
        const lado = du >= 0 ? 1 : -1;
        if (dz > 0.4 && v > o.v) {                 // por detrás
          const f = Math.min(1, (v - o.v) / 60);
          if (tGolpe <= 0) golpe(lado, f);
          o.emp = Math.min(16, 6 + (v - o.v) * 0.2);
          v = Math.max(12, o.v * 0.86);
          z = Math.min(z, o.z - 2.4);
        } else {                                    // de lado
          x = o.u + lado * junto;
          if (tGolpe <= 0) { golpe(lado, 0.2); v *= 0.88; }
        }
      }
      // rocas y cristales de fuera de la calzada
      if (Math.abs(x) > 1.12) {
        const s = Math.floor((z + 1) / SEG) & MASK;
        for (let j = s * 2; j < s * 2 + 2; j++) {
          const t = pista.ob[j];
          if (t !== ROCA && t !== CRISTAL && t !== PILON) continue;
          const an = (t === PILON ? 0.05 : t === ROCA ? 0.16 * pista.oe[j] : 0.2 * pista.oe[j]) + 0.16;
          if (Math.abs(x - pista.ou[j]) < an && tGolpe <= 0 && v > 14) { golpe(x > 0 ? -1 : 1, 0.6); v *= 0.45; }
        }
      }
    }

    /* ---------- puntos de control */
    function rotular(o, a, b, c, col, dur) { o.a = a; o.b = b; o.c = c; o.col = col; o.dur = dur; o.w = Math.max(api.medir(a, 26), api.medir(b, 16), api.medir(c, 14)); }
    function penumbra(g, w, y, h, a) { g.globalAlpha = a; g.drawImage(A.penumbra(), (ancho - w) / 2, y, w, h); g.globalAlpha = 1; }

    function cruzarControl() {
      const apurado = fase !== 'carrera', mas = Math.round(bonoEnergia(sector)), sobra = Math.max(0, Math.floor(energia));
      let pts = 1000 + sobra * 20;
      const limpio = golpes === 0;
      extra += pts + (limpio ? 500 : 0);
      sector++; golpes = 0;
      energia = Math.min(99, energia + mas);
      fase = 'carrera'; tFase = 0;
      zPuerta += LARGO_SECTOR * SEG;
      const T = TEMAS[temaDe(sector)], vuelta = Math.floor((sector - 1) / TEMAS.length);
      rotular(cartel, apurado ? '¡POR LOS PELOS!' : 'PUNTO DE CONTROL', `+${mas} s · +${pts} puntos`, limpio ? '¡Sector limpio! +500' : '', C.verde, 1.7);
      cartel.t = 0;
      rotular(cartel2, `SECTOR ${sector}`, T.nombre + (vuelta ? ' ' + 'I'.repeat(Math.min(3, vuelta + 1)) : ''), vuelta ? '' : T.pista, T.borde, 2.6);
      ponerTema(temaDe(sector), false);
      api.destello(T.borde, 0.22);
      parts.emitir(ancho / 2, 120, OP_PREMIO);
      son.arpegio([67, 71, 74, 79, 83], { paso: 0.08, dur: 0.26, tipo: 'triangle', vol: 0.07 });
      son.ruido({ dur: 0.5, vol: 0.05, filtro: 500, filtro2: 3000, tipo: 'bandpass' });
    }

    /* ---------- sonido del motor (un solo bucle, nunca se acumula) */
    let motor = null;
    function sonidoMotor() {
      const ctx = son.ctx;
      if (!ctx || (!motor && !son.activo)) return;
      try {
        if (!motor || motor.ctx !== ctx) {
          const sal = son.salida;
          if (!sal) return;
          const o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), gn = ctx.createGain(), g2 = ctx.createGain();
          o1.type = 'triangle'; o2.type = 'sine'; g2.gain.value = 0.6;
          f.type = 'lowpass'; f.frequency.value = 420; f.Q.value = 0.5; gn.gain.value = 0;
          o1.connect(f); o2.connect(g2); g2.connect(f); f.connect(gn); gn.connect(sal);
          o1.frequency.value = 60; o2.frequency.value = 40;
          o1.start(); o2.start();
          motor = { ctx, o1, o2, f, gn, t: -1 };
        }
        const t = ctx.currentTime;
        if (t - motor.t < 0.06) return;             // unas 15 veces por segundo basta
        motor.t = t;
        const kv = v / V_MAX, acel = api.entrada.a || api.entrada.up;
        const vol = !son.activo ? 0 : fase !== 'carrera' ? 0.012 * kv : 0.02 + 0.022 * kv + (acel ? 0.008 : 0) + (impulso > 0 ? 0.012 : 0);
        motor.gn.gain.setTargetAtTime(vol, t, 0.08);
        motor.o1.frequency.setTargetAtTime(58 + 78 * kv, t, 0.07);
        motor.o2.frequency.setTargetAtTime(38.5 + 52 * kv, t, 0.07);
        motor.f.frequency.setTargetAtTime(260 + 520 * kv + (impulso > 0 ? 700 : 0), t, 0.1);
      } catch (e) { motor = null; }
    }
    function callarMotor() {
      if (!motor) return;
      try { motor.gn.gain.cancelScheduledValues(0); motor.gn.gain.value = 0; motor.t = -1; } catch (e) { /* nada */ }
    }
    function pararMotor() {
      if (!motor) return;
      try { motor.gn.gain.value = 0; motor.o1.stop(); motor.o2.stop(); motor.gn.disconnect(); } catch (e) { /* nada */ }
      motor = null;
    }

    /* ---------- música: un arpegio tranquilo que cambia de acordes en cada sector */
    const ACORDES = [
      [45, 52, 57, 60, 64, 67], [41, 48, 53, 57, 60, 64], [48, 55, 60, 64, 67, 71], [43, 50, 55, 59, 62, 69],
    ];
    const DIBUJO = [2, 4, 3, 5, 4, 3, 5, 2];
    let mPaso = 0, mSig = 0;
    function musica() {
      if (!son.activo) { mSig = 0; return; }
      const t = son.ahora(), corchea = 0.29;
      if (mSig < t - 0.2) mSig = t + 0.03;
      if (mSig > t + 0.06) return;
      const comp = (mPaso >> 3) % 4, ac = ACORDES[comp], tr = [0, 2, -3, 5, -1, 4][temaB] || 0, p = mPaso & 7;
      const nota = m => 440 * Math.pow(2, (m + tr - 69) / 12);
      if (p === 0) son.tono({ f: nota(ac[0]), dur: 2.1, tipo: 'sine', vol: 0.05, ataque: 0.12, en: mSig });
      if (hash(mPaso * 1.7) > 0.16) son.tono({ f: nota(ac[DIBUJO[(p + (mPaso >> 5)) & 7]] + 12), dur: 0.42, tipo: 'triangle', vol: 0.02 + 0.008 * (p % 4 === 0 ? 1 : 0), ataque: 0.012, en: mSig, pan: Math.sin(mPaso * 0.7) * 0.4 });
      mPaso++; mSig += corchea;
    }

    /* ================================================== simulación */

    function pilotaje(dt) {
      const e = api.entrada, viva = fase === 'carrera';
      const acel = viva && (e.a || e.up), freno = viva && (e.b || e.down), dir = viva ? e.x : 0;
      const kv = v / V_MAX, polvo = Math.abs(x) > 1.06;
      if (impulso > 0) impulso = Math.max(0, impulso - dt);
      const tope = impulso > 0 ? V_IMPULSO : V_MAX;
      if (!viva) v = Math.max(0, v - (v * 1.35 + 9) * dt);
      else if (freno) v = Math.max(0, v - 64 * dt);
      else if (acel) { if (v < tope) v = Math.min(tope, v + ((impulso > 0 ? 70 : 34) * Math.max(0, 1 - v / tope) + (impulso > 0 ? 12 : 4)) * dt); else v = Math.max(tope, v - 22 * dt); }
      else v = Math.max(0, v - (7 + v * 0.09) * dt);
      if (polvo && viva) {
        enPolvo += dt;
        if (v > V_POLVO) v = Math.max(V_POLVO, v - 52 * dt);
        tPolvo -= dt;
        if (v > 8 && tPolvo <= 0) {
          tPolvo = 0.05;
          OP_POLVO.angulo = -Math.PI / 2 - giro * 0.4;
          parts.emitir(xNave() + (azar() - 0.5) * 50, Y_NAVE - 2, OP_POLVO);
          if (hash(enPolvo * 40) > 0.6) son.ruido({ dur: 0.12, vol: 0.035, filtro: 420, pan: x > 0 ? 0.3 : -0.3 });
        }
        sacudida = Math.min(1, v / 60);
      } else { enPolvo = 0; sacudida *= Math.max(0, 1 - dt * 8); }

      giro += (dir - giro) * Math.min(1, dt * (dir ? 7.5 : 9.5));
      if (Math.abs(giro) < 0.004) giro = 0;
      const agarre = GIRO_U * Math.min(1, v / 38) * (h > 0.5 ? 0.75 : 1);
      x += (giro * agarre - curvaEn(z) * CENTRIFUGA * kv * kv + empuje) * dt;
      empuje *= Math.max(0, 1 - dt * 5);
      if (Math.abs(x) > X_MAX) { x = Math.sign(x) * X_MAX; empuje = 0; }
      z += v * dt;

      // la nave cabecea: en las crestas despega un poco y en los valles se hunde
      const pd = (alturaEn(z + 3) - alturaEn(z - 3)) / 6, vy = pd * v, ac = dt > 0 ? limitar((vy - vyAnt) / dt, -160, 160) : 0;
      vyAnt = vy;
      vh += (-ac * 0.42 - h * 34 - vh * 6.5) * dt;
      h += vh * dt;
      if (h < 0) { if (vh < -5) { son.tono({ f: 90, f2: 60, dur: 0.12, tipo: 'sine', vol: 0.05 }); } h = 0; vh = Math.max(0, vh * -0.15); }
      if (h > 2.4) { h = 2.4; vh = Math.min(vh, 0); }
      while (gi < Math.floor(z / SEG) + NV + 40) nuevoTramo();
    }

    function recoger() {
      const s = Math.floor(z / SEG) & MASK;
      for (let q = 0; q < 2; q++) {
        const p = (s - q) & MASK;
        if (pista.pad[p] < 5 && Math.abs(x - pista.pad[p]) < 0.34 && h < 1.2) {
          pista.pad[p] = 9;
          impulso = 1.7; v = Math.min(V_IMPULSO, Math.max(v + 20, 96));
          flotar('¡IMPULSO!', ancho / 2, 150, C.cian);
          api.destello(C.cian, 0.12);
          son.ruido({ dur: 0.7, vol: 0.08, filtro: 500, filtro2: 3600, tipo: 'bandpass', q: 1.2 });
          son.tono({ f: 220, f2: 660, dur: 0.45, tipo: 'sine', vol: 0.07 });
        }
      }
      if (pista.cel[s] < 5 && Math.abs(x - pista.cel[s]) < 0.32) {
        pista.cel[s] = 9;
        energia = Math.min(99, energia + 3); extra += 200;
        flotar('+3 s', ancho / 2, 150, C.verde, 20);
        parts.emitir(xNave(), Y_NAVE - 20, OP_PREMIO);
        son.arpegio([79, 84, 88], { paso: 0.07, dur: 0.16, tipo: 'sine', vol: 0.07 });
      }
    }

    function camara(dt) {
      const quiere = limitar((alturaEn(z + 50) - alturaEn(z)) / 50 * 92, -15, 20);
      pend += (quiere - pend) * Math.min(1, dt * 3.2);
      kFoc += ((impulso > 0 ? 1 : 0) - kFoc) * Math.min(1, dt * 4);
      const f = FOCAL - 26 * kFoc, zn = Z_NAVE * f / FOCAL;
      camX += (x * RW * 0.74 - camX) * Math.min(1, dt * 12);
      camY = alturaEn(z) + ALT_CAM + h * 0.3;
      V.z = z - zn; V.foc = f; V.x = camX; V.y = camY; V.cx = ancho / 2;
      V.hor = HOR + pend + (sacudida > 0.05 ? Math.sin(api.t * 47) * sacudida * 1.1 : 0);
      rumbo += curvaEn(z + 20) * v * dt * 62;
      rumbo = limitar(rumbo - rumbo * 0.09 * dt, -96, 96);
      if (kTema < 1) kTema = Math.min(1, kTema + dt / 2.4);
    }

    /* ================================================== piloto automático (demo) */

    const Q = { left: false, right: false, up: false, down: false, a: false, b: false };
    const MIRAS = [-0.74, -0.5, -0.25, 0, 0.25, 0.5, 0.74];
    let pObj = 0, pT = 0, pApuro = 0;

    function elegirLinea() {
      let mejor = 0, bajo = 1e9;
      const kc = (curvaEn(z + 40) + curvaEn(z + 80)) / 2;
      for (const u of MIRAS) {
        let c = Math.abs(u - x) * 0.3 + Math.abs(u) * 0.08 - limitar(kc / 0.004, -1, 1) * u * 0.18, apuro = 0;
        for (const o of coches) {
          if (!o.on) continue;
          const T = TIPOS[o.t], dz = o.z - z;
          if (dz + T.l < -4 || dz > 190) continue;
          const rel = v - o.v, tc = dz < 3 ? 0 : rel > 2 ? (dz - 3) / rel : 9, junto = T.hw + 0.27;
          const dist = Math.min(Math.abs(u - o.u), Math.abs(u - o.uo));
          if (dist < junto && tc < 3.4) { c += 7 / (tc + 0.4); apuro = Math.max(apuro, 1.1 - tc); }
          // no cruzar por encima de quien va al lado
          if (dz < 6 && dz + T.l > -4 && (o.u - x) * (u - x) > 0 && Math.abs(u - x) > Math.abs(o.u - x) - junto) c += 14;
        }
        for (let i = 3; i < 34; i++) {
          const s = (Math.floor(z / SEG) + i) & MASK;
          if (Math.abs(pista.pad[s] - u) < 0.2) c -= 0.95 * (1 - i / 44);
          if (Math.abs(pista.cel[s] - u) < 0.2) c -= 1.3 * (1 - i / 44);
        }
        if (c < bajo) { bajo = c; mejor = u; pApuro = apuro; }
      }
      return mejor;
    }

    function piloto(dt) {
      Q.left = Q.right = Q.up = Q.down = Q.a = Q.b = false;
      pT -= dt;
      if (pT <= 0) { pT = 0.12; pObj = elegirLinea(); }
      const kv = v / V_MAX, deriva = curvaEn(z + v * 0.08) * CENTRIFUGA * kv * kv, agarre = Math.max(0.3, GIRO_U * Math.min(1, v / 38));
      const g = (limitar((pObj - x) * 3.6, -1.7, 1.7) + deriva) / agarre;
      if (g > 0.07 && giro < g) Q.right = true;
      else if (g < -0.07 && giro > g) Q.left = true;
      Q.a = true;
      if (pApuro > 0.45) { Q.a = false; if (pApuro > 0.75) Q.b = true; }
      if (Math.abs(g) > 1.12 && Math.abs(x) > 0.8) Q.a = false;
      return Q;
    }

    /* ================================================== dibujo de la partida */

    // motas de polvo que pasan junto a la cámara: dan casi toda la sensación de velocidad
    const NM = 30, mx = new Float32Array(NM), my = new Float32Array(NM), mz = new Float32Array(NM);
    let semM = 1;
    function mota(i, zz) {
      semM = (semM + 1) % 100000;
      const a = hash(semM * 1.37) * TAU, r = 5 + hash(semM * 2.11) * 26;
      mx[i] = Math.cos(a) * r; my[i] = Math.abs(Math.sin(a)) * r * 0.6 + 0.4; mz[i] = zz;
    }
    for (let i = 0; i < NM; i++) mota(i, 5 + i * 3);

    function dibujarMotas(g, dt) {
      const vv = v, len = 0.012 + (impulso > 0 ? 0.02 : 0);
      g.beginPath();
      for (let i = 0; i < NM; i++) {
        const zz = mz[i];
        const e1 = V.foc / zz, e2 = V.foc / (zz + 0.4 + vv * len), oy = V.hor + ALT_CAM * 0;
        const X1 = V.cx + (mx[i] - camX * 0.5) * e1, Y1 = oy + (4.4 - my[i]) * e1, X2 = V.cx + (mx[i] - camX * 0.5) * e2, Y2 = oy + (4.4 - my[i]) * e2;
        if (X1 < -20 || X1 > ancho + 20 || Y1 > alto || Y1 < 0) continue;
        g.moveTo(X1, Y1); g.lineTo(X2, Y2);
      }
      g.strokeStyle = impulso > 0 ? 'rgba(170,232,255,0.7)' : 'rgba(220,208,255,0.42)'; g.lineWidth = 1; g.stroke();
    }

    function luz(g, px, py, col, r, a) { g.globalAlpha = a; g.drawImage(api.halo(col, r), px - r, py - r, 2 * r, 2 * r); }

    /** La nave del jugador: X, Y (apoyo en la calzada), e (px/m), alabeo -1..1, altura sobre la calzada. */
    function dibujarNave(g, X, Y, e, al, sube, gas, turbo, t, apagada) {
      const k = limitar(Math.round(al * 3), -3, 3), S = A.nave()[k + 3], vaiven = Math.sin(t * 3.1) * 0.05;
      const y0 = Y - (0.28 + sube + vaiven) * e, col = turbo ? C.cian : C.verde;
      // luz bajo la nave
      g.fillStyle = `rgba(5,3,12,${(0.5 - Math.min(0.3, sube * 0.2)).toFixed(2)})`;
      g.beginPath(); g.ellipse(X, Y, e * 1.75, e * 0.26, 0, 0, TAU); g.fill();
      if (!apagada) { g.fillStyle = turbo ? 'rgba(127,214,255,0.28)' : 'rgba(138,255,193,0.22)'; g.beginPath(); g.ellipse(X, Y, e * 1.35, e * 0.18, 0, 0, TAU); g.fill(); }
      // estela de los dos propulsores
      const a = k * 0.12, ca = Math.cos(a), sa = Math.sin(a);
      const nx = 1.28 * ca, ny1 = 1.28 * sa;
      g.imageSmoothingEnabled = false;
      const w = S.w[0] * e, hh = S.h[0] * e;
      g.drawImage(S.n[0], X - S.ax * e, y0 - S.ay * e, w, hh);
      if (apagada) return;
      const f = (gas ? 1 : 0.45) * (0.85 + 0.15 * Math.sin(t * 61)), r = (turbo ? 11 : 8.5) * e / 19;
      g.globalCompositeOperation = 'lighter';
      for (let l = -1; l < 2; l += 2) {
        const px = X + l * nx * e + k * 0.05 * e, py = y0 - (0.6 - l * ny1) * e * 0.94;
        luz(g, px, py, col, turbo ? 11 : 9, Math.min(1, 0.5 + f * 0.5));
        g.globalAlpha = 0.75 * f; g.fillStyle = col;
        const largo = (turbo ? 15 : 8) * f * e / 19;
        g.beginPath(); g.moveTo(px - 3.6 * e / 19, py); g.lineTo(px, py + largo + r * 0.4); g.lineTo(px + 3.6 * e / 19, py); g.closePath(); g.fill();
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }

    let nNave = 0;
    /** Pinta el tráfico del tramo n (y la nave cuando toca). */
    function listaPartida(g, n, V, t) {
      let naveLista = n !== nNave;
      for (let pasada = 0; pasada < (naveLista ? 1 : 2); pasada++) {
        for (let i = cab[n]; i >= 0; i = coches[i].sig) {
          const o = coches[i];
          if (!naveLista && (o.z >= z) !== (pasada === 0)) continue;
          pintarCoche(g, o, V, t);
        }
        if (!naveLista && pasada === 0) {
          const q = punto(V, z - V.z, x);
          dibujarNave(g, q.x, q.y, q.e, limitar(giro * 0.9 + curvaEn(z) * 70 * (v / V_MAX), -1, 1), h, api.entrada.a || api.entrada.up, impulso > 0, t, fase !== 'carrera');
        }
      }
    }

    function pintarCoche(g, o, V, t) {
      const dz = o.z - V.z, T = TIPOS[o.t];
      if (dz < 3.2) return;
      const q = punto(V, dz, o.u), tope = nTope[q.n], e = q.e, X = q.x, Y = q.y;
      const gui = q.m - (X - V.cx) / V.foc, k = limitar(Math.round(gui / 0.15), -2, 2);
      sprite(g, A.coche[o.t]()[k + 2], X, Y - (0.1 + 0.06 * Math.sin(t * 2.4 + o.vb)) * e, e, tope);
      // luces: de lejos es lo que avisa de que hay alguien
      if (dz > 70 && Y - e < tope) {
        const w = T.hw * RW * e * 0.8;
        g.fillStyle = T.luz; g.fillRect(X - w - 0.5, Y - e * 0.8 - 0.5, 1, 1); g.fillRect(X + w - 0.5, Y - e * 0.8 - 0.5, 1, 1);
      }
      // intermitente antes de cambiar de carril
      if (Math.abs(o.u - o.uo) > 0.02 && Math.sin(t * 16) > -0.2 && dz < 240) {
        const l = o.uo > o.u ? 1 : -1, r = Math.max(2, Math.min(9, e * 0.5)) | 0;
        g.globalCompositeOperation = 'lighter';
        luz(g, X + l * (T.hw * RW + 0.12) * e, Math.min(tope, Y - e * 1.1), C.ambar, r + 1, 1);
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      }
    }

    function repartirCoches() {
      cab.fill(-1);
      for (let i = 0; i < MAXC; i++) {
        const o = coches[i];
        if (!o.on) continue;
        const n = Math.floor(o.z / SEG) - i0;
        if (n < 0 || n >= NV) continue;
        o.sig = cab[n]; cab[n] = i;
      }
      nNave = limitar(Math.floor(z / SEG) - i0, 0, NV - 1);
    }

    /* ---------- marcador: el fondo y los rótulos fijos van en un lienzo que solo se rehace si cambian */
    const lMarc = lienzo(ancho * E, 52 * E);
    let marcSector = -1, marcRecord = -1, marcT = 0, marcPoca = false;
    const O = { tam: 16, color: C.blanco, alinear: 'left', sombra: true, brillo: 0 };
    function tx(s, px, py, tam, color, alinear) { O.tam = tam; O.color = color; O.alinear = alinear; api.texto(s, px, py, O); }

    function rehacerMarcador(rec, poca) {
      const g = lMarc.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 52 * E);
      marcSector = sector; marcRecord = rec; marcT = api.t; marcPoca = poca;
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, lMarc.width, lMarc.height);
      gr.addColorStop(0, 'rgba(7,5,15,0.86)'); gr.addColorStop(0.55, 'rgba(7,5,15,0.55)'); gr.addColorStop(1, 'rgba(7,5,15,0)');
      g.fillStyle = gr; g.fillRect(0, 0, lMarc.width, lMarc.height);
      g.setTransform(E, 0, 0, E, 0, 0);
      g.textBaseline = 'alphabetic';
      const pon = (s, px, py, tam, color, al) => {
        g.font = api.letra(tam); g.textAlign = al; py += tam * 0.8;
        g.shadowColor = 'rgba(5,3,12,0.95)'; g.shadowBlur = 3 * E; g.fillStyle = color; g.fillText(s, px, py); g.fillText(s, px, py);
        g.shadowBlur = 0; g.fillText(s, px, py);
      };
      pon('RÉCORD ' + api.formato(rec), 6, 18, 14, C.ambar, 'left');
      pon('SECTOR ' + sector, ancho - 6, 1, 18, C.lila, 'right');
      if (!poca) pon('ENERGÍA', ancho / 2, 27, 12, C.lila, 'center');      // con decimales, el número ocupa su sitio
      g.fillStyle = 'rgba(220,208,255,0.28)'; g.fillRect(112, 42, 96, 1);
      g.fillStyle = C.blanco; g.fillRect(208, 39, 1, 5); g.fillStyle = C.verde; g.fillRect(209, 39, 4, 3);
    }

    function dibujarMarcador(g, t) {
      const rec = Math.max(api.record, api.puntos), poca = energia < 10;
      if (sector !== marcSector || poca !== marcPoca || (rec !== marcRecord && (t - marcT > 0.25 || t < marcT || fase === 'fin' || rec < marcRecord))) rehacerMarcador(rec, poca);
      g.drawImage(lMarc, 0, 0, ancho, 52);
      tx(api.formato(api.puntos), 6, 1, 18, C.blanco, 'left');
      tx(Math.round(v * 3.6) + ' km/h', ancho - 6, 18, 14, impulso > 0 ? C.cian : Math.abs(x) > 1.06 ? C.rosa : C.verde, 'right');
      // energía: grande en el centro; en rojo, con décimas y latiendo cuando queda poca
      const f = energia % 1, late = poca && fase === 'carrera' ? Math.max(0, 1 - (f < 0.5 ? 0.5 - f : 1.5 - f) * 2) : 0;
      if (poca) api.texto((Math.ceil(energia * 10) / 10).toFixed(1).replace('.', ','), ancho / 2, 1 - late * 2, { tam: 34 + late * 5, color: C.rojo, alinear: 'center', brillo: 0.7, sombra: true });
      else tx(String(Math.ceil(energia)), ancho / 2, -2, 32, energia < 18 ? C.ambar : C.blanco, 'center');
      // cuánto falta para el siguiente control
      const p = limitar(1 - (zPuerta - z) / (LARGO_SECTOR * SEG), 0, 1), x0 = 112, w = 96;
      g.fillStyle = C.verde; g.fillRect(x0, 42, w * p, 1);
      g.fillStyle = C.blanco; g.fillRect(x0 + w * p - 1.5, 40.5, 3, 4);
    }

    function dibujarTextos(g, t) {
      for (const o of TX) {
        if (!o.on) continue;
        const k = o.t / 0.95;
        api.texto(o.s, o.x, subido(o), { tam: o.tam, color: o.c, alinear: 'center', alfa: Math.min(1, (1 - k) * 2.2), sombra: true });
      }
      if (cartel.t < cartel.dur && fase === 'carrera') {
        const a = limitar(Math.min(cartel.t / 0.18, (cartel.dur - cartel.t) / 0.35), 0, 1);
        penumbra(g, cartel.w * 1.6 + 50, 34, cartel.c ? 90 : 76, 0.68 * a);
        api.texto(cartel.a, ancho / 2, 49, { tam: 26, color: cartel.col, alinear: 'center', brillo: 0.7, alfa: a });
        api.texto(cartel.b, ancho / 2, 74, { tam: 16, color: C.blanco, alinear: 'center', alfa: a, sombra: true });
        if (cartel.c) api.texto(cartel.c, ancho / 2, 90, { tam: 14, color: C.lila, alinear: 'center', alfa: a, sombra: true });
      }
      if (fase === 'fin') {
        const a = Math.min(1, tFase / 0.25);
        penumbra(g, 260, 34, 66, 0.68 * a);
        api.texto('SIN ENERGÍA', ancho / 2, 50, { tam: 30, color: C.rojo, alinear: 'center', brillo: 0.8, alfa: a });
        const km = ((z) / 1000).toFixed(1).replace('.', ',');
        api.texto(`${km} km · ${adelantos} adelantos · sector ${sector}`, ancho / 2, 150, { tam: 14, color: C.lila, alinear: 'center', alfa: Math.min(1, tFase / 0.5), sombra: true });
      } else if (quieta > 1.6) {
        if (Math.sin(t * 6) > -0.4) api.texto('PULSA A PARA ACELERAR', ancho / 2, 126, { tam: 18, color: C.verde, alinear: 'center', sombra: true });
      }
    }

    /* ================================================== escena del título */

    const pistaF = crearPista(), VF = { z: 0, x: 0, y: 0, hor: 112, foc: 190, cx: 214 };
    for (let i = 0; i < NSEG; i++) {
      const a = i / NSEG * TAU;
      pistaF.k[i] = 0.0013 * Math.sin(a * 3) + 0.0016 * Math.sin(a * 7 + 1);
      pistaF.y[i] = 9 * Math.sin(a * 5) + 4 * Math.sin(a * 11 + 2);
      pistaF.b1[i] = -(1.4 + hash(i) * hash(i * 1.3) * 14); pistaF.b2[i] = 1.4 + hash(i * 2.1) * hash(i * 1.7) * 14;
      for (let j = 0; j < 2; j++) {
        const q = i * 2 + j, l = j ? 1 : -1, r = hash(i * 3.3 + j * 7);
        if (i % 16 === 0) { pistaF.ob[q] = PILON; pistaF.ou[q] = l * 1.2; }
        else if (r < 0.07) { pistaF.ob[q] = CRISTAL; pistaF.ou[q] = l * (1.7 + hash(i * 5 + j) * 3); pistaF.ov[q] = Math.floor(hash(i) * 3); pistaF.oe[q] = 0.7 + hash(i * 9) * 0.5; }
        else if (r < 0.11) { pistaF.ob[q] = ROCA; pistaF.ou[q] = l * (1.7 + hash(i * 4 + j) * 4); pistaF.ov[q] = Math.floor(hash(i * 6) * 4); pistaF.oe[q] = 0.8 + hash(i * 8); }
      }
    }
    const opTitulo = crearOpalia(E);
    const D_TITULO = { ...TEMAS[0].planeta, x: 58, y: -30, R: 72, giro: -0.34, r1: 2.15 };
    const pasosTitulo = montarOpalia(opTitulo, D_TITULO, A.opalia);
    let tituloListo = false;
    const lVelo = lienzo(ancho * E / 4, alto * E / 4);
    {
      const g = lVelo.getContext('2d', { willReadFrequently: true }), w = lVelo.width, hh = lVelo.height, gr = g.createLinearGradient(0, 0, 0, hh);
      gr.addColorStop(0, 'rgba(7,5,15,0.3)'); gr.addColorStop(0.2, 'rgba(7,5,15,0.36)'); gr.addColorStop(0.5, 'rgba(7,5,15,0.42)'); gr.addColorStop(0.7, 'rgba(7,5,15,0.3)'); gr.addColorStop(1, 'rgba(7,5,15,0.62)');
      g.fillStyle = gr; g.fillRect(0, 0, w, hh);
    }
    function nada() {}

    function fondo(g, t) {
      while (!tituloListo) tituloListo = pasosTitulo.next().done;
      preverCielo(temaDe(proximoSector()));
      girarOpalia(opTitulo);
      const zc = (t * 62) % (NSEG * SEG), sube = 16 * Math.cos(Math.min(Math.PI, t * 0.2)) + 5 * Math.sin(t * 0.13);
      const altura = zz => { const q = zz / SEG, i = Math.floor(q), a = pistaF.y[i & MASK]; return a + (pistaF.y[(i + 1) & MASK] - a) * (q - i); };
      VF.z = zc; VF.y = altura(zc + 12) + 6.4; VF.x = -1.2;
      const c = A.cielo[0](), hor = VF.hor;
      g.drawImage(c.cielo, -(CW - ancho) / 2, hor - HZ, CW, CH);
      g.drawImage(opTitulo.comp, ancho / 2 + D_TITULO.x - opTitulo.ox, hor + D_TITULO.y + sube - opTitulo.oy, opTitulo.w, opTitulo.h);
      g.drawImage(c.bruma, -(CW - ancho) / 2, hor - 36, CW, 46);
      preparar(pistaF, VF);
      dibujarSuelo(g, pistaF, VF, t);
      dibujarCosas(g, pistaF, VF, t, nada);
      g.globalAlpha = 1;
      g.imageSmoothingEnabled = true;
      g.drawImage(lVelo, 0, 0, ancho, alto);
      g.imageSmoothingEnabled = false;
      const u = 0.46 + 0.16 * Math.sin(t * 0.5), q = punto(VF, 13.5, u);
      dibujarNave(g, q.x, q.y, q.e, Math.cos(t * 0.5) * 0.5, 0.15, true, false, t, false);
    }

    /* ================================================== contrato con la recreativa */

    /** Dónde empieza lo siguiente: el jugador, siempre en el primer sector; la demostración los va enseñando. */
    const proximoSector = (demo = !api.sentado) => (demo ? [1, 3, 2, 5, 4, 6][demos % 6] : 1);

    // si la máquina se está creando a ratos, se deja hecho todo lo que se ve; con prisa, cada cosa se calcula al pedirla
    while (!(yield) && !A.preparar(0));
    while (!(yield) && !tituloListo) tituloListo = pasosTitulo.next().done;
    while (!(yield) && !montarCielo(temaDe(proximoSector()), 0));

    return {
      iniciar() {
        sector = proximoSector(api.demo);
        if (api.demo) demos++;
        reiniciarPista(sector);
        z = 40; x = 0; giro = 0; empuje = 0; h = vh = vyAnt = 0;
        v = api.demo ? 92 : 46;
        energia = ENERGIA_INI; extra = 0; dados = 0; zPuerta = LARGO_SECTOR * SEG;
        impulso = enPolvo = tGolpe = tRoce = golpes = adelantos = racha = tRacha = 0;
        fase = 'carrera'; tFase = 0; finEnviado = false;
        rumbo = pend = kFoc = sacudida = camX = quieta = 0; tPitido = tPolvo = 0; tDetras = 3;
        pObj = 0; pT = 0; pApuro = 0; mPaso = 0; mSig = 0;
        for (const o of TX) o.on = false;
        for (const o of coches) o.on = false;
        zTraf = z;
        for (let zz = 190; zz < 600; zz += azar.entre(90, 170)) ponerCoche(zz, false);
        zTraf = z + 120;
        parts.vaciar();
        const T = TEMAS[temaDe(sector)];
        rotular(cartel, `SECTOR ${sector}`, T.nombre, T.pista, T.borde, 3); cartel.t = 0; cartel2.dur = 0;
        ponerTema(temaDe(sector), true);
        camara(0);
      },

      actualizar(dt) {
        preverCielo(temaDe(sector + 1));
        tFase += dt; cartel.t += dt; tRacha += dt;
        if (tGolpe > 0) tGolpe -= dt;
        if (cartel.t >= cartel.dur && cartel2.dur) { Object.assign(cartel, cartel2); cartel.t = 0; cartel2.dur = 0; }
        for (const o of TX) if (o.on) { o.t += dt; if (o.t > 0.95) o.on = false; }
        parts.actualizar(dt);
        for (let i = 0; i < NM; i++) { mz[i] -= v * dt; if (mz[i] < 3.2) mota(i, mz[i] + 88); }

        pilotaje(dt);
        moverCoches(dt);
        if (fase === 'carrera') { choques(); recoger(); }
        if (z >= zPuerta) cruzarControl();
        quieta = v < 9 && fase === 'carrera' ? quieta + dt : 0;

        if (fase === 'carrera') {
          const antes = energia;
          energia = Math.max(0, energia - dt);
          if (energia < 10 && Math.ceil(energia) !== Math.ceil(antes) && energia > 0) son.tono({ f: 587, dur: 0.1, tipo: 'sine', vol: 0.05 });
          if (energia <= 0) {
            fase = 'fin'; tFase = 0; impulso = 0;
            son.tono({ f: 330, f2: 82, dur: 1.2, tipo: 'triangle', vol: 0.08 });
          }
        } else if (tFase > 1.7 && !finEnviado) { finEnviado = true; api.fin(); }

        const total = Math.floor(z - 40) + extra;
        if (total > dados) { api.sumar(total - dados); dados = total; }
        camara(dt);
        girarOpalia(opalias[opActiva]);
        sonidoMotor();
        musica();
      },

      dibujar(g) {
        const t = api.t;
        const tope = preparar(pista, V);
        dibujarCielo(g, V.hor, rumbo, t, tope);
        dibujarSuelo(g, pista, V, t);
        repartirCoches();
        dibujarCosas(g, pista, V, t, listaPartida);
        dibujarMotas(g);
        parts.dibujar(g);
        if (fase === 'fin') { g.fillStyle = `rgba(7,5,15,${Math.min(0.45, tFase * 0.4).toFixed(3)})`; g.fillRect(-6, -6, ancho + 12, alto + 12); }
        dibujarMarcador(g, t);
        dibujarTextos(g, t);
      },

      piloto,
      fondo,

      pausar() { callarMotor(); },
      terminar() { pararMotor(); },
      destruir() { pararMotor(); },

      // ayudas para las pruebas
      _estado() { return { z, x, v, sector, energia, fase, adelantos, golpes, racha, h, enPolvo, kTema, coches: coches.filter(o => o.on).length, gi, cola: A.cola.length }; },
      _irSector(s) { sector = s; reiniciarPista(s); z = 40; zPuerta = LARGO_SECTOR * SEG; ponerTema(temaDe(s), true); for (const o of coches) o.on = false; zTraf = z; for (let zz = 190; zz < 600; zz += 120) ponerCoche(zz, false); camara(0); },
      _poner(o) { if ('energia' in o) energia = o.energia; if ('v' in o) v = o.v; if ('x' in o) x = o.x; if ('z' in o) z = o.z; },
    };
  },
};

/**
 * «Maniobra de Atraque» · recreativa de La Malkevnia.
 *
 * Pilotas la lanzadera de la nave y la acoplas a estaciones que giran. Para atracar hay que
 * meter la proa en la ranura del muelle alineada con su eje (±15°), despacio respecto a la
 * estación (≤ 1,6 m/s) y tocar el fondo, donde esperan los anclajes.
 *
 * Física sencilla (10 px = 1 m): empuje por la popa (A o ▲), giro con algo de inercia (◀ ▶)
 * y «estabilizar» (B o ▼), un RCS que frena la velocidad relativa a la estación y, cerca de
 * ella, copia su giro; gasta más combustible. Más adelante hay lunas y planetas que atraen
 * (inversa del cuadrado), estaciones a la deriva o en órbita, chatarra y tormentas magnéticas.
 */

const TAU = Math.PI * 2;
const GRADO = Math.PI / 180;

// Física de la lanzadera
const EMPUJE = 40;            // px/s² del motor principal
const FRENO = 15;             // px/s² máximos del RCS al estabilizar
const GIRO_ACEL = 7;          // rad/s² con ◀ ▶
const GIRO_MAX = 2.6;         // rad/s
const GIRO_AMORT = 4.5;       // 1/s: al soltar, el giro se apaga solo
const GIRO_EST = 6;           // 1/s: con B, el giro copia el de la estación
const V_ATRAQUE = 16;         // px/s relativos para acoplar (1,6 m/s)
const V_CHOQUE = 30;          // px/s contra la estructura: la lanzadera no lo aguanta
const ANG_ATRAQUE = 15 * GRADO;
const R_CUERPO = 3.6, R_NARIZ = 2, OFF_NARIZ = 4.5;
const GASTO_MOTOR = 5;        // combustible/s con el motor encendido
const GASTO_EST = 1.2;        // combustible/s con el RCS encendido…
const GASTO_EST_DV = 0.22;    // …más esto por cada px/s² de frenada
const G_MAX = 30;             // tope de la gravedad (px/s²)
const REBOTE = 0.35;
const HUD = 32;               // alto del marcador

// Silueta de la lanzadera (proa hacia +x)
const NAVE = [6.5, 0, 2.5, -2.4, -3.5, -2.6, -5.6, -4.8, -6.2, -1.7, -6.2, 1.7, -5.6, 4.8, -3.5, 2.6, 2.5, 2.4];

const NOMBRES = {
  colmena: 'Estación Colmena', cruz: 'Estación Cruceiro', anillo: 'Estación Anillo',
  molino: 'Estación Molino', herradura: 'Estación Herradura',
};

/*
 * Niveles diseñados. Coordenadas relativas a la boca del hangar (0, 0); la lanzadera sale en (18, 0).
 * om: giro de la estación (rad/s) · hw/prof: semiancho y fondo del muelle · encara: segundo en que
 * el muelle mira a la lanzadera · luna / orbita: gravedad · chatarra · tormentas · deriva.
 */
const DISENO = [
  { forma: 'colmena', om: 0.07, hw: 8.5, prof: 14, x: 215, y: 0, encara: 10, pista: 'Entra en el muelle recta y despacio' },
  { forma: 'cruz', om: -0.11, hw: 8.2, prof: 15, x: 240, y: -28, encara: 16, pista: 'Mantén B para acompañar el giro' },
  { forma: 'anillo', om: 0.14, hw: 8, prof: 13, x: 255, y: 22, encara: 7, pista: 'Cruza el hueco del anillo hasta el núcleo' },
  { forma: 'colmena', om: -0.17, hw: 7.8, prof: 15, x: 250, y: -24, encara: 15, luna: { x: 135, y: 78, r: 18, gm: 20000 }, pista: 'La luna atrae a la lanzadera' },
  { forma: 'molino', om: 0.2, hw: 7.6, prof: 13, x: 285, y: 10, encara: 12, chatarra: { n: 5, x0: 95, x1: 165 }, pista: 'Esquiva la chatarra y las palas' },
  { forma: 'cruz', om: 0.23, hw: 7.4, prof: 16, x: 285, y: -20, encara: 22, tormentas: [{ x: 150, y: -6, r: 52, f: 12 }], pista: 'La tormenta magnética empuja' },
  { forma: 'anillo', om: -0.25, hw: 7.2, prof: 13, orbita: { px: 235, py: 20, r: 118, gm: 48000, pr: 28, fase: 3.6, ang0: 0.6 }, pista: 'La estación orbita el planeta' },
  { forma: 'herradura', om: 0.28, hw: 6.8, prof: 24, x: 300, y: 16, encara: 9, deriva: 26, chatarra: { n: 7, x0: 90, x1: 185 }, pista: 'Estación a la deriva entre chatarra' },
  { forma: 'molino', om: -0.32, hw: 6.6, prof: 13, x: 315, y: -12, encara: 18, luna: { x: 170, y: -95, r: 22, gm: 26000 }, tormentas: [{ x: 205, y: 46, r: 50, f: 14 }], pista: 'Luna y tormenta: paciencia' },
  { forma: 'colmena', om: 0.36, hw: 6.4, prof: 16, orbita: { px: 255, py: 10, r: 128, gm: 54000, pr: 30, fase: 2.4, ang0: -1 }, chatarra: { n: 6, x0: 45, x1: 95 }, tormentas: [{ x: 120, y: -100, r: 46, f: 14 }], pista: 'Todo a la vez. ¡Tú puedes!' },
];

// Niveles que enseña la demostración, por turnos
const DEMO = [1, 3, 2, 5];

function envolver(a) {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}

/** Ruido determinista para adornos (no gasta el azar de la partida). */
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function trazar(g, p) {
  g.beginPath();
  g.moveTo(p[0], p[1]);
  for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]);
  g.closePath();
}

/** Rectángulo a lo largo de la dirección `an`, de r0 a r1, con semiancho w. */
function brazo(an, r0, r1, w) {
  const c = Math.cos(an), s = Math.sin(an);
  return [c * r0 - s * w, s * r0 + c * w, c * r1 - s * w, s * r1 + c * w, c * r1 + s * w, s * r1 - c * w, c * r0 + s * w, s * r0 - c * w];
}

/**
 * Geometría de una estación en coordenadas locales, con el muelle mirando a +x.
 * polis: polígonos sólidos (e: 0 casco, 1 paneles/vigas) · segs: aristas para colisiones
 * (tipo 1 = placa del fondo del muelle) · puerto: { x (placa), hw, prof, hwBoca }.
 */
function construir(forma, hw, prof) {
  const polis = [], ventanas = [], balizas = [], aros = [], lineas = [];
  let xd = 0, hwBoca = hw, angEntrada = 0.3;
  if (forma === 'colmena') {
    const R = 40, a = R * Math.cos(Math.PI / 6), h = R / 2;
    xd = a - prof;
    polis.push({ e: 1, p: [-a + 3, -3, -a - 12, -3, -a - 12, -17, -a - 20, -17, -a - 20, 17, -a - 12, 17, -a - 12, 3, -a + 3, 3] });
    polis.push({ e: 0, p: [a, -h, a, -hw, xd, -hw, xd, hw, a, hw, a, h, 0, R, -a, h, -a, -h, 0, -R] });
    for (let k = 0; k < 12; k++) {
      const an = (k + 0.5) * TAU / 12, x = Math.cos(an) * 28, y = Math.sin(an) * 28;
      if (x > xd - 5 && Math.abs(y) < hw + 4) continue;
      ventanas.push(x, y);
    }
    for (let k = 1; k < 4; k++) lineas.push(-a - 12, -17 + k * 8.5, -a - 20, -17 + k * 8.5);
    aros.push(-5, 0, 10);
    balizas.push(0, -R, 0, 0, R, 1, -a - 20, -17, 2, -a - 20, 17, 2);
  } else if (forma === 'cruz') {
    const w = 13, L = 44;
    xd = L - prof;
    polis.push({ e: 0, p: [L, -w, L, -hw, xd, -hw, xd, hw, L, hw, L, w, w, w, w, L, -w, L, -w, w, -L, w, -L, -w, -w, -w, -w, -L, w, -L, w, -w] });
    for (let k = 0; k < 3; k++) {
      const r = 21 + k * 8;
      ventanas.push(-6, r, 6, r, -6, -r, 6, -r, -r, -6, -r, 6);
    }
    aros.push(0, 0, 8);
    balizas.push(0, -L, 0, 0, L, 1, -L, 0, 2);
  } else if (forma === 'anillo') {
    const Ro = 56, Ri = 46, gA = 0.36, N = 30;
    for (const an of [Math.PI / 2, Math.PI, Math.PI * 1.5]) polis.push({ e: 1, p: brazo(an, 12, Ri + 3, 3) });
    const p = [];
    for (let k = 0; k <= N; k++) { const an = gA + (TAU - 2 * gA) * k / N; p.push(Math.cos(an) * Ro, Math.sin(an) * Ro); }
    for (let k = N; k >= 0; k--) { const an = gA + (TAU - 2 * gA) * k / N; p.push(Math.cos(an) * Ri, Math.sin(an) * Ri); }
    polis.push({ e: 0, p });
    const q = 16;
    xd = q - prof;
    polis.push({ e: 0, p: [q, -q, q, -hw, xd, -hw, xd, hw, q, hw, q, q, -q, q, -q, -q] });
    for (let k = 0; k < 16; k++) {
      const an = gA + 0.2 + (TAU - 2 * gA - 0.4) * k / 15;
      ventanas.push(Math.cos(an) * 51, Math.sin(an) * 51);
    }
    aros.push(-6, 0, 5);
    balizas.push(Math.cos(gA) * 51, Math.sin(gA) * 51, 1, Math.cos(gA) * 51, -Math.sin(gA) * 51, 0, -Ro, 0, 2);
    angEntrada = 0.2;
  } else if (forma === 'molino') {
    const R = 24, a = R * Math.cos(Math.PI / 6), h = R / 2;
    xd = a - prof;
    for (const an of [Math.PI / 3, Math.PI, -Math.PI / 3]) {
      polis.push({ e: 1, p: brazo(an, 16, 64, 5) });
      const c = Math.cos(an), s = Math.sin(an);
      for (let r = 30; r < 64; r += 8) lineas.push(c * r - s * 5, s * r + c * 5, c * r + s * 5, s * r - c * 5);
      lineas.push(c * 22, s * 22, c * 64, s * 64);
      balizas.push(c * 64, s * 64, 2);
    }
    polis.push({ e: 0, p: [a, -h, a, -hw, xd, -hw, xd, hw, a, hw, a, h, 0, R, -a, h, -a, -h, 0, -R] });
    ventanas.push(-12, -8, -12, 8, -4, -15, -4, 15, 6, -14, 6, 14);
    aros.push(-6, 0, 5);
  } else { // herradura: embudo que se estrecha hasta el muelle
    const R = 42, xm = 34, hb = 15;
    xd = xm - prof;
    hwBoca = hb;
    const p = [xd, -hw, xm, -hb, xm + 2, -hb - 7];
    const N = 20, a0 = -0.95, a1 = -TAU + 0.95;
    for (let k = 0; k <= N; k++) { const an = a0 + (a1 - a0) * k / N; p.push(Math.cos(an) * R, Math.sin(an) * R); }
    p.push(xm + 2, hb + 7, xm, hb, xd, hw);
    polis.push({ e: 0, p });
    for (let k = 0; k < 9; k++) {
      const an = Math.PI * 0.62 + k * Math.PI * 0.095;
      ventanas.push(Math.cos(an) * 33, Math.sin(an) * 33);
    }
    aros.push(-14, 0, 8);
    balizas.push(xm + 2, -hb - 7, 0, xm + 2, hb + 7, 1, -R, 0, 2);
    angEntrada = 0.25;
  }

  // aristas para las colisiones
  let n = 0;
  for (const pl of polis) n += pl.p.length / 2;
  const segs = new Float64Array(n * 4), tipos = new Uint8Array(n);
  let i = 0, radio = 0, frente = 0;
  for (const pl of polis) {
    const p = pl.p, m = p.length / 2;
    for (let k = 0; k < m; k++) {
      const k2 = (k + 1) % m;
      const x1 = p[2 * k], y1 = p[2 * k + 1], x2 = p[2 * k2], y2 = p[2 * k2 + 1];
      segs[4 * i] = x1; segs[4 * i + 1] = y1; segs[4 * i + 2] = x2; segs[4 * i + 3] = y2;
      tipos[i] = (Math.abs(x1 - xd) < 0.01 && Math.abs(x2 - xd) < 0.01 && Math.abs(y1) <= hw + 0.01 && Math.abs(y2) <= hw + 0.01) ? 1 : 0;
      const r = Math.hypot(x1, y1);
      radio = Math.max(radio, r);
      if (Math.abs(Math.atan2(y1, x1)) < 0.6) frente = Math.max(frente, r);
      i++;
    }
  }
  const xBoca = xd + prof;
  const xAprox = Math.max(xBoca + 26, frente + 12);
  return {
    forma, polis, ventanas, balizas, aros, lineas, segs, tipos, n,
    puerto: { x: xd, hw, prof, hwBoca },
    radio, angEntrada, xAprox,
    rNav: Math.max(radio + 14, xAprox),
    xToque: xd + OFF_NARIZ + R_NARIZ,
  };
}

export default {
  id: 'atraque',
  titulo: 'Maniobra de Atraque',
  subtitulo: 'Lleva la lanzadera a buen puerto',
  descripcion: 'Acopla la lanzadera de La Malkevnia a estaciones que giran: entra en el muelle recta, despacio y acompañando el giro.',
  color: '#8affc1',
  colores: ['#8affc1', '#dcd0ff'],
  ancho: 320,
  alto: 240,
  mando: { direcciones: 'cuatro', botones: { a: 'Propulsor', b: 'Estabilizar' } },
  instrucciones: ['◀ ▶ gira · A o ▲ propulsor', 'B o ▼ estabiliza y sigue el giro', 'Entra en el muelle recta y despacio'],
  records: [16000, 11000, 7000, 4000, 2000],

  crear(api) {
    const { ancho, alto } = api;
    const C = api.PALETA;
    const az = api.azar;
    const rgba = api.rgba, limitar = api.limitar;
    const E = Math.max(1, Math.round((api.pantalla && api.pantalla.escala) || 2));
    const parts = api.crearParticulas(320);

    /* ------------------------------------------------ lienzos precalculados (una vez) */

    function lienzo(w, h) {
      const c = document.createElement('canvas');
      c.width = Math.ceil(w * E);
      c.height = Math.ceil(h * E);
      const g = c.getContext('2d', { willReadFrequently: true });   // se pinta una vez: con el procesador, Chrome no prepara programas para ello
      g.setTransform(E, 0, 0, E, 0, 0);
      return { c, g };
    }

    // nebulosa lejana
    const NW = 420, NH = 320;
    const neb = lienzo(NW, NH);
    {
      const g = neb.g;
      const manchas = [
        [110, 90, 170, '#5b3fc0', 0.2], [300, 210, 190, '#ff6ad5', 0.07], [250, 70, 120, '#7fd6ff', 0.06],
        [370, 40, 110, '#b59bff', 0.1], [60, 260, 150, '#3a2d66', 0.28], [200, 160, 90, '#dcd0ff', 0.035],
      ];
      for (const [x, y, r, col, a] of manchas) {
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, rgba(col, a));
        gr.addColorStop(0.55, rgba(col, a * 0.4));
        gr.addColorStop(1, rgba(col, 0));
        g.fillStyle = gr;
        g.fillRect(0, 0, NW, NH);
      }
      for (let i = 0; i < 260; i++) {
        g.fillStyle = rgba(i % 3 ? '#b59bff' : '#dcd0ff', 0.04 + hash(i * 1.3) * 0.1);
        g.fillRect(hash(i * 3.1) * NW, hash(i * 7.7 + 1) * NH, 0.5, 0.5);
      }
    }

    // estrellas propias (parallax con la cámara)
    const NE = 84;
    const estX = new Float32Array(NE), estY = new Float32Array(NE), estZ = new Float32Array(NE), estC = new Uint8Array(NE);
    const COL_EST = ['#ffffff', '#dcd0ff', '#b59bff', '#7fd6ff', '#ffc27a'];
    for (let i = 0; i < NE; i++) {
      estX[i] = hash(i * 11.3) * ancho;
      estY[i] = hash(i * 5.9 + 3) * alto;
      estZ[i] = 0.15 + hash(i * 2.7 + 7) * 0.85;
      estC[i] = Math.floor(hash(i * 9.1 + 2) * 5) % 5;
    }

    // casco de La Malkevnia (una franja que se repite en vertical)
    const CW = 64, CH = 96;
    const casco = lienzo(CW, CH);
    {
      const g = casco.g;
      const gr = g.createLinearGradient(0, 0, CW, 0);
      gr.addColorStop(0, '#0c0820'); gr.addColorStop(0.7, '#1d1538'); gr.addColorStop(0.94, '#2b2152'); gr.addColorStop(1, '#3a2d66');
      g.fillStyle = gr; g.fillRect(0, 0, CW, CH);
      g.fillStyle = 'rgba(5,3,12,0.6)';
      for (let y = 0; y < CH; y += 24) {
        g.fillRect(0, y, CW, 1);
        g.fillRect((y / 24) % 2 ? 18 : 36, y, 1, 24);
      }
      g.fillStyle = 'rgba(181,155,255,0.08)';
      for (let y = 1; y < CH; y += 24) g.fillRect(0, y, CW, 1);
      g.fillStyle = 'rgba(58,45,102,0.85)';
      g.fillRect(6, 30, 8, 5); g.fillRect(22, 70, 10, 4); g.fillRect(8, 80, 5, 9); g.fillRect(26, 8, 6, 6);
      for (let k = 0; k < 6; k++) {
        g.fillStyle = k % 3 === 1 ? 'rgba(127,214,255,0.6)' : 'rgba(255,194,122,0.55)';
        g.fillRect(50, 6 + k * 16, 3, 2);
      }
      g.fillStyle = '#5b4a9a'; g.fillRect(CW - 3, 0, 2, CH);
      g.fillStyle = 'rgba(220,208,255,0.6)'; g.fillRect(CW - 1, 0, 1, CH);
    }

    // interior iluminado del hangar
    const hangarTex = lienzo(22, 30);
    {
      const g = hangarTex.g;
      const gr = g.createLinearGradient(0, 0, 22, 0);
      gr.addColorStop(0, 'rgba(127,214,255,0.45)'); gr.addColorStop(0.25, 'rgba(181,155,255,0.28)'); gr.addColorStop(1, 'rgba(60,40,120,0.05)');
      g.fillStyle = '#0a0716'; g.fillRect(0, 0, 22, 30);
      g.fillStyle = gr; g.fillRect(0, 0, 22, 30);
      g.fillStyle = 'rgba(220,208,255,0.18)';
      for (let x = 3; x < 22; x += 5) { g.fillRect(x, 2, 1, 26); }
      g.fillStyle = 'rgba(7,5,15,0.5)'; g.fillRect(0, 0, 22, 3); g.fillRect(0, 27, 22, 3);
    }

    // tormenta magnética (brillo que se pinta con 'lighter')
    const tormentaTex = lienzo(120, 120);
    {
      const g = tormentaTex.g;
      const gr = g.createRadialGradient(60, 60, 0, 60, 60, 60);
      gr.addColorStop(0, rgba('#ff6ad5', 0.24)); gr.addColorStop(0.5, rgba('#b59bff', 0.13));
      gr.addColorStop(0.85, rgba('#7f5bff', 0.05)); gr.addColorStop(1, rgba('#7f5bff', 0));
      g.fillStyle = gr; g.fillRect(0, 0, 120, 120);
      for (let i = 0; i < 16; i++) {
        const a = hash(i * 1.7) * TAU, rr = hash(i * 2.3) * 36, x = 60 + Math.cos(a) * rr, y = 60 + Math.sin(a) * rr, r = 9 + hash(i * 5.1) * 15;
        const gb = g.createRadialGradient(x, y, 0, x, y, r);
        const col = i % 2 ? '#ff6ad5' : '#b59bff';
        gb.addColorStop(0, rgba(col, 0.09)); gb.addColorStop(1, rgba(col, 0));
        g.fillStyle = gb; g.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
    }

    // planeta o luna del nivel (se repinta al empezar cada nivel)
    const PT = 120;
    const planetaTex = lienzo(PT, PT);
    function pintarPlaneta(pl) {
      const g = planetaTex.g, c = PT / 2, r = pl.r;
      g.clearRect(0, 0, PT, PT);
      const at = g.createRadialGradient(c, c, r * 0.85, c, c, r + 14);
      at.addColorStop(0, rgba(pl.col2, 0.3)); at.addColorStop(1, rgba(pl.col2, 0));
      g.fillStyle = at; g.fillRect(0, 0, PT, PT);
      g.save();
      g.beginPath(); g.arc(c, c, r, 0, TAU); g.clip();
      g.fillStyle = pl.col1; g.fillRect(c - r, c - r, 2 * r, 2 * r);
      if (pl.tipo === 'planeta') {
        for (let k = 0; k < 9; k++) {
          const y = c - r + (k + hash(k + pl.r) * 0.6) * (2 * r / 9);
          g.fillStyle = rgba(k % 2 ? pl.col2 : '#2a1d55', 0.22 + hash(k * 3.3) * 0.18);
          g.fillRect(c - r, y, 2 * r, 1.5 + hash(k * 7.1) * 3);
        }
      } else {
        for (let k = 0; k < 7; k++) {
          const a = hash(k * 4.1) * TAU, d = hash(k * 2.9) * r * 0.7, rr = 1.5 + hash(k * 6.3) * r * 0.22;
          g.fillStyle = 'rgba(28,20,54,0.4)';
          g.beginPath(); g.arc(c + Math.cos(a) * d, c + Math.sin(a) * d, rr, 0, TAU); g.fill();
        }
      }
      const sh = g.createRadialGradient(c - r * 0.45, c - r * 0.45, r * 0.1, c, c, r * 1.05);
      sh.addColorStop(0, 'rgba(255,255,255,0.2)'); sh.addColorStop(0.5, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(7,5,15,0.78)');
      g.fillStyle = sh; g.fillRect(c - r, c - r, 2 * r, 2 * r);
      g.restore();
      g.strokeStyle = rgba(pl.col2, 0.55); g.lineWidth = 1;
      g.beginPath(); g.arc(c, c, r - 0.5, Math.PI * 1.02, Math.PI * 1.7); g.stroke();
    }

    // estación decorativa del título
    const geoFondo = construir('anillo', 7.5, 13);

    /* ------------------------------------------------ estado */

    let L = null, geo = null;
    let nivel = 1, vidas = 3, fase = 'vuelo', tFase = 0, tNivel = 0;
    let comb = 100, tSinComb = 0, tFuera = 0, fundido = 0, banner = 0, finEnviado = false, causa = '';
    let motorOn = false, estOn = false, tGolpe = 0, tPitido = 0, tPing = 0, tAviso = 0, demos = 0, atraques = 0;
    let guiaPrev = 0, siguienteListo = false;
    const nave = { x: 0, y: 0, vx: 0, vy: 0, ang: 0, om: 0 };
    const st = { x: 0, y: 0, vx: 0, vy: 0, ax: 0, ay: 0, ang: 0, om: 0 };
    const cam = { x: 0, y: 0 };
    const M = { k: 0, vx: 0, vy: 0 };          // marco de la estación en un punto
    const EN = { x: 0, y: 0 };                 // aceleración del entorno (gravedad + tormentas)
    const COL = { nx: 0, ny: 0, qx: 0, qy: 0, pen: 0 };
    const guia = { vel: 0, ang: 0, dist: 0, lat: 0, estado: 0 };
    const dock = { lx0: 0, ly0: 0, la0: 0, cierre: 0 };
    const cuenta = [];
    for (let i = 0; i < 6; i++) cuenta.push({ t: '', v: 0, c: C.blanco });
    let nCuenta = 0, cuentaDada = 0, totalAtraque = 0, perfecto = false;
    const aviso = { texto: '', color: C.blanco, t: 0, dur: 0 };

    const MAXCH = 12;
    const chX = new Float64Array(MAXCH), chY = new Float64Array(MAXCH), chVX = new Float64Array(MAXCH), chVY = new Float64Array(MAXCH);
    const chA = new Float64Array(MAXCH), chOm = new Float64Array(MAXCH), chR = new Float64Array(MAXCH), chX0 = new Float64Array(MAXCH), chX1 = new Float64Array(MAXCH);
    const chV = new Array(MAXCH).fill(null);
    let nCh = 0;

    const NFR = 7;
    const frX = new Float64Array(NFR), frY = new Float64Array(NFR), frVX = new Float64Array(NFR), frVY = new Float64Array(NFR);
    const frA = new Float64Array(NFR), frOm = new Float64Array(NFR), frL = new Float64Array(NFR);
    let tFrag = 9;

    const OP_ESCAPE = { n: 1, vel: 75, velMin: 35, angulo: 0, apertura: 0.45, vida: 0.4, colores: [C.ambar, C.rosa, C.blanco], tam: 2, friccion: 1.5, azar: az };
    const OP_RCS = { n: 1, vel: 34, velMin: 12, angulo: 0, apertura: 0.5, vida: 0.28, color: C.lila, colores: null, tam: 1.5, friccion: 3, azar: az };
    const OP_CHISPA = { n: 8, vel: 55, velMin: 10, angulo: 0, apertura: TAU, vida: 0.45, colores: [C.ambar, C.blanco, C.lila], tam: 1.5, friccion: 2, azar: az };
    const OP_BOOM = { n: 70, vel: 95, velMin: 8, angulo: 0, apertura: TAU, vida: 1.2, colores: [C.rosa, C.ambar, C.blanco, C.lila], tam: 2.5, friccion: 1.1, azar: az };
    const OP_ATRAQUE = { n: 26, vel: 42, velMin: 8, angulo: 0, apertura: TAU, vida: 0.9, colores: [C.verde, C.blanco, C.cian], tam: 1.6, friccion: 1.6, azar: az };
    const OP_RAYO = { n: 3, vel: 30, velMin: 5, angulo: 0, apertura: TAU, vida: 0.35, colores: [C.rosa, C.violeta, C.blanco], tam: 1.5, friccion: 2, azar: az };

    /* ------------------------------------------------ niveles */

    function procedural(n) {
      const k = n - DISENO.length;
      const forma = az.elegir(['colmena', 'cruz', 'anillo', 'molino', 'herradura']);
      const om = az.signo() * Math.min(0.62, 0.36 + 0.025 * k);
      const hw = Math.max(5.4, 6.4 - 0.08 * k);
      const prof = forma === 'herradura' ? 24 : az.entero(13, 17);
      const d = { forma, om, hw, prof, comb: Math.max(80, 100 - k * 2), pista: az.elegir(['Respira hondo y estabiliza', 'Sin prisa: el muelle vuelve a pasar', 'Ojo con el combustible', 'Acompaña el giro con B']) };
      const tipo = az.entero(0, 3);
      if (tipo === 0) {
        const r = az.entre(115, 135), gm = az.entre(46000, 58000);
        d.orbita = { px: 120 + r + az.entre(0, 40), py: az.entre(-20, 20), r, gm, pr: az.entre(26, 32), fase: az.entre(0, TAU), ang0: az.entre(0, TAU) };
      } else {
        d.x = az.entre(280, 360); d.y = az.entre(-40, 40); d.encara = az.entre(6, 26);
        if (tipo === 1) d.luna = { x: d.x * az.entre(0.45, 0.6), y: az.signo() * az.entre(80, 100), r: az.entre(16, 24), gm: az.entre(20000, 30000) };
        if (tipo === 2 || az() < 0.4) d.deriva = az.entre(16, 32);
      }
      if (az() < 0.75) {
        const xm = d.orbita ? 40 : 90;
        d.chatarra = { n: Math.min(MAXCH, az.entero(4, 6 + Math.min(4, k >> 1))), x0: xm, x1: xm + (d.orbita ? 50 : az.entre(70, 110)) };
      }
      if (az() < 0.6) {
        const ty = az.signo() * az.entre(20, 90);
        d.tormentas = [{ x: d.orbita ? 120 : (d.x || 300) * az.entre(0.4, 0.6), y: ty, r: az.entre(44, 56), f: Math.min(20, 13 + k * 0.5) }];
      }
      return d;
    }

    function generarNivel(n) {
      const d = n <= DISENO.length ? DISENO[n - 1] : procedural(n);
      const N = {
        n, forma: d.forma, om: d.om, nombre: NOMBRES[d.forma], pista: d.pista || '',
        geo: construir(d.forma, d.hw, d.prof), comb: d.comb || 100,
        vCrucero: d.chatarra ? 24 : 30, ini: { x: 18, y: 0 }, est: null, planeta: null,
        chatarra: [], tormentas: [], yHangar: 0, W: 0, H: 0,
      };
      if (d.orbita) {
        const o = d.orbita;
        N.planeta = { x: o.px, y: o.py, r: o.pr, gm: o.gm, tipo: 'planeta', col1: '#3d2c7a', col2: '#ff9ad9' };
        N.est = { modo: 'orbita', cx: o.px, cy: o.py, r: o.r, w: Math.sqrt(o.gm / (o.r * o.r * o.r)), fase: o.fase, ang0: o.ang0 };
      } else {
        N.est = { modo: d.deriva ? 'deriva' : 'fija', x: d.x, y: d.y, A: d.deriva || 0, ang0: 0 };
        N.est.ang0 = Math.atan2(N.ini.y - d.y, N.ini.x - d.x) - d.om * (d.encara ?? 8);
        if (d.luna) N.planeta = { x: d.luna.x, y: d.luna.y, r: d.luna.r, gm: d.luna.gm, tipo: 'luna', col1: '#6f6496', col2: '#dcd0ff' };
      }
      // caja del mundo
      let x1 = 0, y0 = -40, y1 = 40;
      const incluir = (x, y, r) => { x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); };
      const R = N.geo.radio + 26;
      if (N.est.modo === 'orbita') incluir(N.est.cx, N.est.cy, N.est.r + R);
      else incluir(N.est.x, N.est.y, R + N.est.A);
      if (N.planeta) incluir(N.planeta.x, N.planeta.y, N.planeta.r + 36);
      for (const tm of d.tormentas || []) incluir(tm.x, tm.y, tm.r);
      x1 += 40; y0 -= 24; y1 += 24;
      if (y1 - y0 < 280) { const extra = (280 - (y1 - y0)) / 2; y0 -= extra; y1 += extra; }
      const dy = -y0;
      N.W = Math.max(340, x1); N.H = y1 - y0; N.yHangar = dy;
      N.ini.y += dy;
      if (N.est.modo === 'orbita') N.est.cy += dy; else N.est.y += dy;
      if (N.planeta) N.planeta.y += dy;
      for (const tm of d.tormentas || []) {
        N.tormentas.push({ x: tm.x, y: tm.y + dy, r: tm.r, f: tm.f, dir0: az.entre(0, TAU), giro: az.signo() * az.entre(0.15, 0.3), wp: az.entre(0.8, 1.3), fp: az.entre(0, TAU), dir: 0, pul: 1 });
      }
      if (d.chatarra) {
        const ch = d.chatarra, sentido = az.signo();
        for (let i = 0; i < ch.n && i < MAXCH; i++) {
          const r = az.entre(3.5, 7);
          const verts = [];
          for (let k = 0; k < 7; k++) {
            const a = k * TAU / 7 + az.entre(-0.25, 0.25), rr = r * az.entre(0.72, 1.15);
            verts.push(Math.cos(a) * rr, Math.sin(a) * rr);
          }
          let x = 0, y = 0;
          for (let intento = 0; intento < 12; intento++) {
            x = az.entre(ch.x0, ch.x1); y = az.entre(0, N.H);
            let libre = Math.hypot(x - N.ini.x, y - N.ini.y) > 50;
            for (const o of N.chatarra) if (Math.hypot(o.x - x, o.y - y) < o.r + r + 10) libre = false;
            if (libre) break;
          }
          N.chatarra.push({ x, y, vx: az.entre(-3, 3), vy: sentido * az.entre(8, 16), om: az.entre(-1.2, 1.2), ang: az.entre(0, TAU), r, verts, x0: ch.x0, x1: ch.x1 });
        }
      }
      return N;
    }

    function moverEstacion(t) {
      const S = L.est;
      if (S.modo === 'orbita') {
        const a = S.fase + S.w * t, c = Math.cos(a), s = Math.sin(a), w2 = S.w * S.w;
        st.x = S.cx + c * S.r; st.y = S.cy + s * S.r;
        st.vx = -s * S.r * S.w; st.vy = c * S.r * S.w;
        st.ax = -c * S.r * w2; st.ay = -s * S.r * w2;
      } else if (S.modo === 'deriva') {
        const w1 = 0.13, w2 = 0.17, a1 = w1 * t + 0.4, a2 = w2 * t + 1.3, A = S.A, B = S.A * 0.7;
        st.x = S.x + A * Math.sin(a1); st.y = S.y + B * Math.sin(a2);
        st.vx = A * w1 * Math.cos(a1); st.vy = B * w2 * Math.cos(a2);
        st.ax = -A * w1 * w1 * Math.sin(a1); st.ay = -B * w2 * w2 * Math.sin(a2);
      } else {
        st.x = S.x; st.y = S.y; st.vx = st.vy = st.ax = st.ay = 0;
      }
      st.ang = S.ang0 + L.om * t;
      st.om = L.om;
    }

    function nuevoNivel() {
      L = generarNivel(nivel);
      geo = L.geo;
      if (L.planeta) pintarPlaneta(L.planeta);
      montar();
      banner = 3.4;
      api.sonido.arpegio([60, 67, 72], { paso: 0.11, dur: 0.3, tipo: 'sine', vol: 0.055 });
    }

    /** Pone el nivel actual en su estado inicial (al empezarlo o tras perder una lanzadera). */
    function montar() {
      tNivel = 0; fase = 'vuelo'; tFase = 0;
      comb = L.comb; tSinComb = 0; tFuera = 0; causa = '';
      nave.x = L.ini.x; nave.y = L.ini.y; nave.vx = 9; nave.vy = 0; nave.ang = 0; nave.om = 0;
      moverEstacion(0);
      nCh = L.chatarra.length;
      for (let i = 0; i < nCh; i++) {
        const o = L.chatarra[i];
        chX[i] = o.x; chY[i] = o.y; chVX[i] = o.vx; chVY[i] = o.vy; chA[i] = o.ang; chOm[i] = o.om; chR[i] = o.r; chV[i] = o.verts; chX0[i] = o.x0; chX1[i] = o.x1;
      }
      for (const tm of L.tormentas) { tm.dir = tm.dir0; tm.pul = 1; }
      pil.fase = 0; pil.acc = 0; pil.sentido = 0;
      guia.estado = 0; guiaPrev = 0; dock.cierre = 0; nCuenta = 0; cuentaDada = 0;
      motorOn = estOn = false;
      camara(0, true);
    }

    /* ------------------------------------------------ física */

    /** Velocidad del «marco» de la estación en (x, y): cerca de ella incluye su giro. */
    function marco(x, y) {
      const rx = x - st.x, ry = y - st.y, r = Math.hypot(rx, ry);
      const r0 = geo.radio + 22, r1 = geo.radio + 90;
      let k = r <= r0 ? 1 : r >= r1 ? 0 : 1 - (r - r0) / (r1 - r0);
      k = k * k * (3 - 2 * k);
      M.k = k;
      M.vx = st.vx - st.om * ry * k;
      M.vy = st.vy + st.om * rx * k;
    }

    function entorno(x, y) {
      EN.x = 0; EN.y = 0;
      const pl = L.planeta;
      if (pl) {
        const dx = pl.x - x, dy = pl.y - y, d2 = dx * dx + dy * dy, d = Math.sqrt(d2) || 1;
        const a = pl.gm / Math.max(d2, pl.gm / G_MAX);
        EN.x += dx / d * a; EN.y += dy / d * a;
      }
      for (const tm of L.tormentas) {
        const dx = x - tm.x, dy = y - tm.y, d2 = dx * dx + dy * dy;
        if (d2 < tm.r * tm.r) {
          const f = tm.f * tm.pul * Math.min(1, (1 - Math.sqrt(d2) / tm.r) * 3);
          EN.x += Math.cos(tm.dir) * f; EN.y += Math.sin(tm.dir) * f;
        }
      }
    }

    /** Círculo (lx, ly, r) en coordenadas locales contra las aristas de la estación. Devuelve la arista más hundida o -1. */
    function tocar(lx, ly, r) {
      const segs = geo.segs;
      let mejor = -1, pen = 0;
      for (let i = 0; i < geo.n; i++) {
        const o = i * 4, x1 = segs[o], y1 = segs[o + 1], ex = segs[o + 2] - x1, ey = segs[o + 3] - y1;
        const l2 = ex * ex + ey * ey;
        let t = ((lx - x1) * ex + (ly - y1) * ey) / l2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = x1 + ex * t, qy = y1 + ey * t, dx = lx - qx, dy = ly - qy, d2 = dx * dx + dy * dy;
        if (d2 < r * r) {
          const d = Math.sqrt(d2), p = r - d;
          if (p > pen) {
            pen = p; mejor = i; COL.qx = qx; COL.qy = qy;
            if (d > 1e-6) { COL.nx = dx / d; COL.ny = dy / d; } else { const el = Math.sqrt(l2); COL.nx = -ey / el; COL.ny = ex / el; }
          }
        }
      }
      COL.pen = pen;
      return mejor;
    }

    function golpe(v, x, y) {
      OP_CHISPA.n = Math.min(14, 3 + Math.round(v * 0.4));
      parts.emitir(x, y, OP_CHISPA);
      if (tGolpe > 0.12) {
        tGolpe = 0;
        api.sonido.tono({ f: 120, f2: 70, dur: 0.14, tipo: 'sine', vol: Math.min(0.12, 0.03 + v * 0.004) });
        api.sonido.ruido({ dur: 0.07, vol: Math.min(0.08, 0.02 + v * 0.002), filtro: 1100 });
      }
      if (v > 12) api.temblor(1.5, 0.15);
    }

    /** Contacto con la estación. Devuelve true si la lanzadera atraca o se estrella. */
    function contacto(i, esNariz, c, s) {
      const nwx = COL.nx * c - COL.ny * s, nwy = COL.nx * s + COL.ny * c;
      const qx = st.x + COL.qx * c - COL.qy * s, qy = st.y + COL.qx * s + COL.qy * c;
      const rvx = nave.vx - (st.vx - st.om * (qy - st.y)), rvy = nave.vy - (st.vy + st.om * (qx - st.x));
      const vn = rvx * nwx + rvy * nwy;
      if (esNariz && geo.tipos[i] === 1) {
        const vrel = Math.hypot(rvx, rvy), err = Math.abs(envolver(nave.ang - st.ang - Math.PI));
        if (vrel <= V_ATRAQUE && err <= ANG_ATRAQUE) { atracar(vrel, err); return true; }
        if (-vn > V_CHOQUE) { estrellar('estacion'); return true; }
        if (tAviso > 1.2) avisar(err > ANG_ATRAQUE ? 'Alinea la proa con el muelle' : 'Muy rápido: frena con B', C.ambar, 1.8);
      } else if (-vn > V_CHOQUE) { estrellar('estacion'); return true; }
      nave.x += nwx * COL.pen; nave.y += nwy * COL.pen;
      if (vn < 0) {
        const j = -(1 + REBOTE) * vn;
        nave.vx += nwx * j; nave.vy += nwy * j;
        const tx = rvx - vn * nwx, ty = rvy - vn * nwy;
        nave.vx -= tx * 0.12; nave.vy -= ty * 0.12;
        if (esNariz) nave.om += (Math.cos(nave.ang) * nwy - Math.sin(nave.ang) * nwx) * (-vn) * 0.05;
        if (-vn > 2.5) golpe(-vn, qx, qy);
      }
      return false;
    }

    function colisiones() {
      const ch = Math.cos(nave.ang), sh = Math.sin(nave.ang);
      // casco de La Malkevnia: rebota sin daño (tiene parachoques)
      const xn = nave.x + ch * OFF_NARIZ;
      if (nave.x < R_CUERPO + 0.5 || xn < R_NARIZ + 0.5) {
        nave.x += Math.max(R_CUERPO + 0.5 - nave.x, R_NARIZ + 0.5 - xn, 0);
        if (nave.vx < 0) { if (-nave.vx > 6) golpe(-nave.vx * 0.5, 1, nave.y); nave.vx = -nave.vx * 0.3; }
      }
      const pl = L.planeta;
      if (pl) {
        const dx = nave.x - pl.x, dy = nave.y - pl.y, rr = pl.r + R_CUERPO;
        if (dx * dx + dy * dy < rr * rr) { estrellar('planeta'); return; }
      }
      const rx = nave.x - st.x, ry = nave.y - st.y, lim = geo.radio + 10;
      if (rx * rx + ry * ry < lim * lim) {
        const c = Math.cos(st.ang), s = Math.sin(st.ang);
        const nx = rx + ch * OFF_NARIZ, ny = ry + sh * OFF_NARIZ;
        let i = tocar(nx * c + ny * s, -nx * s + ny * c, R_NARIZ);
        if (i >= 0 && contacto(i, true, c, s)) return;
        const rx2 = nave.x - st.x, ry2 = nave.y - st.y;
        i = tocar(rx2 * c + ry2 * s, -rx2 * s + ry2 * c, R_CUERPO);
        if (i >= 0 && contacto(i, false, c, s)) return;
      }
      for (let j = 0; j < nCh; j++) {
        for (let q = 0; q < 2; q++) {
          const px = q ? nave.x + ch * OFF_NARIZ : nave.x, py = q ? nave.y + sh * OFF_NARIZ : nave.y;
          const dx = px - chX[j], dy = py - chY[j], rr = chR[j] + (q ? R_NARIZ : R_CUERPO), d2 = dx * dx + dy * dy;
          if (d2 >= rr * rr) continue;
          const d = Math.sqrt(d2) || 0.001, nx = dx / d, ny = dy / d;
          const rvx = nave.vx - chVX[j], rvy = nave.vy - chVY[j], vn = rvx * nx + rvy * ny;
          if (-vn > V_CHOQUE) { estrellar('chatarra'); return; }
          nave.x += nx * (rr - d); nave.y += ny * (rr - d);
          if (vn < 0) {
            const imp = -(1 + REBOTE) * vn;
            nave.vx += nx * imp * 0.85; nave.vy += ny * imp * 0.85;
            chVX[j] -= nx * imp * 0.15; chVY[j] -= ny * imp * 0.15;
            if (-vn > 2.5) golpe(-vn, chX[j] + nx * chR[j], chY[j] + ny * chR[j]);
          }
        }
      }
    }

    function avisar(texto, color, dur = 2) {
      aviso.texto = texto; aviso.color = color; aviso.t = 0; aviso.dur = dur;
      tAviso = 0;
    }

    function estrellar(motivo) {
      if (fase !== 'vuelo') return;
      vidas--;
      fase = vidas > 0 ? 'choque' : 'final'; tFase = 0; causa = 'choque';
      parts.emitir(nave.x, nave.y, OP_BOOM);
      for (let i = 0; i < NFR; i++) {
        const a = i * TAU / NFR + az.entre(-0.3, 0.3), v = az.entre(18, 45);
        frX[i] = nave.x; frY[i] = nave.y; frVX[i] = nave.vx * 0.4 + Math.cos(a) * v; frVY[i] = nave.vy * 0.4 + Math.sin(a) * v;
        frA[i] = az.entre(0, TAU); frOm[i] = az.entre(-6, 6); frL[i] = az.entre(2, 4.5);
      }
      tFrag = 0;
      api.temblor(4, 0.45);
      api.destello(C.rosa, 0.25);
      api.sonido.ruido({ dur: 0.9, vol: 0.14, filtro: 1500, filtro2: 90 });
      api.sonido.tono({ f: 95, f2: 38, dur: 0.7, tipo: 'triangle', vol: 0.1 });
      avisar(motivo === 'planeta' ? '¡Demasiado cerca del planeta!' : motivo === 'chatarra' ? '¡Choque con la chatarra!' : '¡Choque con la estación!', C.rosa, 2.2);
      motorOn = estOn = false;
    }

    function remolcar(motivo) {
      if (fase !== 'vuelo') return;
      vidas--;
      fase = vidas > 0 ? 'remolque' : 'final'; tFase = 0; causa = 'remolque';
      avisar(motivo, C.cian, 2.4);
      api.sonido.tono({ f: 330, f2: 165, dur: 0.7, tipo: 'sine', vol: 0.06 });
      motorOn = estOn = false;
    }

    function atracar(vrel, err) {
      fase = 'atracada'; tFase = 0; siguienteListo = false;
      const c = Math.cos(st.ang), s = Math.sin(st.ang), rx = nave.x - st.x, ry = nave.y - st.y;
      dock.lx0 = rx * c + ry * s; dock.ly0 = -rx * s + ry * c; dock.la0 = envolver(nave.ang - st.ang);
      dock.cierre = 0;
      const base = 400 + 100 * nivel;
      const pComb = Math.round(comb * 4);
      const par = 26 + 3 * nivel;
      const pTiempo = Math.max(0, Math.round((par - tNivel) * 12));
      const pPrec = Math.max(0, Math.round(150 * (1 - err / ANG_ATRAQUE) + 150 * (1 - vrel / V_ATRAQUE)));
      perfecto = err < 3 * GRADO && vrel < 4;
      nCuenta = 0;
      const poner = (t, v, col) => { const o = cuenta[nCuenta++]; o.t = t; o.v = v; o.c = col; };
      poner('Atraque', base, C.blanco);
      poner('Combustible', pComb, C.verde);
      poner('Tiempo', pTiempo, C.cian);
      poner('Precisión', pPrec, C.lila);
      if (perfecto) poner('¡Atraque perfecto!', 250, C.ambar);
      totalAtraque = 0;
      for (let i = 0; i < nCuenta; i++) totalAtraque += cuenta[i].v;
      cuentaDada = 0;
      atraques++;
      OP_ATRAQUE.n = 26;
      parts.emitir(nave.x, nave.y, OP_ATRAQUE);
      api.destello(C.verde, 0.18);
      api.sonido.ruido({ dur: 0.12, vol: 0.08, filtro: 700 });
      api.sonido.tono({ f: 196, dur: 0.18, tipo: 'triangle', vol: 0.08 });
      api.sonido.arpegio([67, 71, 74, 79], { paso: 0.09, dur: 0.24, tipo: 'triangle', vol: 0.065, retardo: 0.3 });
      motorOn = estOn = false;
    }

    /** Coloca la lanzadera según la estación mientras está acoplada. */
    function seguirAcoplada() {
      const e = Math.min(1, tFase / 0.5), k = e * e * (3 - 2 * e);
      const lx = dock.lx0 + (geo.xToque - 0.4 - dock.lx0) * k;
      const ly = dock.ly0 * (1 - k);
      const la = dock.la0 + envolver(Math.PI - dock.la0) * k;
      const c = Math.cos(st.ang), s = Math.sin(st.ang);
      nave.x = st.x + lx * c - ly * s; nave.y = st.y + lx * s + ly * c;
      nave.ang = st.ang + la;
      nave.vx = st.vx - st.om * (nave.y - st.y); nave.vy = st.vy + st.om * (nave.x - st.x);
      nave.om = st.om;
      dock.cierre = Math.min(1, Math.max(0, (tFase - 0.35) / 0.3));
    }

    function mundo(dt) {
      moverEstacion(tNivel);
      for (const tm of L.tormentas) {
        tm.dir = tm.dir0 + tm.giro * tNivel;
        tm.pul = 0.65 + 0.35 * Math.sin(tNivel * tm.wp + tm.fp);
      }
      const R = geo.radio + 2;
      for (let i = 0; i < nCh; i++) {
        chX[i] += chVX[i] * dt; chY[i] += chVY[i] * dt; chA[i] += chOm[i] * dt;
        if (chY[i] < -24) chY[i] += L.H + 48; else if (chY[i] > L.H + 24) chY[i] -= L.H + 48;
        if (chX[i] < chX0[i] && chVX[i] < 0) chVX[i] = -chVX[i];
        if (chX[i] > chX1[i] && chVX[i] > 0) chVX[i] = -chVX[i];
        // la chatarra rebota en la estación y en el planeta
        const dx = chX[i] - st.x, dy = chY[i] - st.y, rr = R + chR[i], d2 = dx * dx + dy * dy;
        if (d2 < rr * rr) {
          const d = Math.sqrt(d2) || 1, nx = dx / d, ny = dy / d, vn = (chVX[i] - st.vx) * nx + (chVY[i] - st.vy) * ny;
          if (vn < 0) { chVX[i] -= 2 * vn * nx; chVY[i] -= 2 * vn * ny; }
          chX[i] = st.x + nx * rr; chY[i] = st.y + ny * rr;
        }
        const pl = L.planeta;
        if (pl) {
          const px = chX[i] - pl.x, py = chY[i] - pl.y, pr = pl.r + chR[i] + 2, p2 = px * px + py * py;
          if (p2 < pr * pr) {
            const d = Math.sqrt(p2) || 1, nx = px / d, ny = py / d, vn = chVX[i] * nx + chVY[i] * ny;
            if (vn < 0) { chVX[i] -= 2 * vn * nx; chVY[i] -= 2 * vn * ny; }
            chX[i] = pl.x + nx * pr; chY[i] = pl.y + ny * pr;
          }
        }
      }
      // un poco de chispa en las tormentas
      for (const tm of L.tormentas) {
        if (az() < dt * 1.6) {
          const a = az() * TAU, r = az() * tm.r * 0.8;
          OP_RAYO.angulo = tm.dir;
          parts.emitir(tm.x + Math.cos(a) * r, tm.y + Math.sin(a) * r, OP_RAYO);
        }
      }
    }

    function vuelo(dt) {
      const e = api.entrada;
      const giro = (e.right ? 1 : 0) - (e.left ? 1 : 0);
      const quiereMotor = e.a || e.up, quiereEst = e.b || e.down;
      motorOn = quiereMotor && comb > 0;
      estOn = quiereEst && comb > 0;
      if ((e.pulsa('a') || e.pulsa('up') || e.pulsa('b') || e.pulsa('down')) && comb <= 0) {
        api.sonido.ruido({ dur: 0.05, vol: 0.04, filtro: 500 });
      }

      marco(nave.x, nave.y);
      if (giro) nave.om = limitar(nave.om + giro * GIRO_ACEL * dt, -GIRO_MAX, GIRO_MAX);
      else if (estOn) nave.om += (M.k * st.om - nave.om) * Math.min(1, GIRO_EST * dt);
      else nave.om *= Math.exp(-GIRO_AMORT * dt);
      nave.ang = envolver(nave.ang + nave.om * dt);

      const ch = Math.cos(nave.ang), sh = Math.sin(nave.ang);
      let ax = 0, ay = 0, gasto = 0;
      if (motorOn) { ax += ch * EMPUJE; ay += sh * EMPUJE; gasto += GASTO_MOTOR; }
      if (estOn) {
        const rx = nave.vx - M.vx, ry = nave.vy - M.vy, rv = Math.hypot(rx, ry);
        const dec = Math.min(FRENO, rv / dt);
        if (rv > 1e-4) { ax -= rx / rv * dec; ay -= ry / rv * dec; }
        gasto += GASTO_EST + dec * GASTO_EST_DV;
      }
      entorno(nave.x, nave.y);
      ax += EN.x; ay += EN.y;
      const antes = comb;
      comb = Math.max(0, comb - gasto * dt);
      if (antes > 0 && comb <= 0) avisar('Sin combustible: vas a la deriva', C.rojo, 3);
      nave.vx += ax * dt; nave.vy += ay * dt;

      const v = Math.hypot(nave.vx, nave.vy) + Math.abs(st.om) * geo.radio + Math.hypot(st.vx, st.vy);
      const pasos = Math.min(5, 1 + Math.floor(v * dt / 1.1));
      const h = dt / pasos;
      for (let k = 0; k < pasos && fase === 'vuelo'; k++) {
        nave.x += nave.vx * h; nave.y += nave.vy * h;
        colisiones();
      }
      if (fase !== 'vuelo') return;

      // estela y RCS
      if (motorOn) {
        OP_ESCAPE.angulo = nave.ang + Math.PI;
        OP_ESCAPE.n = az() < 0.5 ? 1 : 2;
        parts.emitir(nave.x - ch * 6.5, nave.y - sh * 6.5, OP_ESCAPE);
      }
      if (estOn && az() < 0.5) {
        const lado = az() < 0.5 ? 1 : -1;
        OP_RCS.angulo = nave.ang + lado * Math.PI / 2;
        parts.emitir(nave.x - sh * 3 * lado + ch, nave.y + ch * 3 * lado + sh, OP_RCS);
      }

      // sin combustible o fuera de la zona: remolque
      if (comb <= 0) { tSinComb += dt; if (tSinComb > 7) { remolcar('Sin combustible: te remolcamos al hangar'); return; } }
      const fuera = nave.x > L.W + 50 || nave.y < -60 || nave.y > L.H + 60;
      if (fuera) {
        tFuera += dt;
        if (tAviso > 1) avisar(`Vuelve a la zona de maniobra · ${Math.max(1, Math.ceil(5 - tFuera))}`, C.ambar, 1.1);
        if (tFuera > 5) { remolcar('Fuera de la zona: te remolcamos'); return; }
      } else tFuera = 0;

      // indicadores de atraque
      marco(nave.x, nave.y);
      guia.vel = Math.hypot(nave.vx - M.vx, nave.vy - M.vy);
      guia.ang = Math.abs(envolver(nave.ang - st.ang - Math.PI));
      const c = Math.cos(st.ang), s = Math.sin(st.ang), rx = nave.x - st.x, ry = nave.y - st.y;
      const xl = rx * c + ry * s, yl = -rx * s + ry * c;
      const P = geo.puerto;
      guia.lat = yl;
      guia.dist = Math.hypot(xl - (P.x + P.prof), yl);
      const cerca = guia.dist < 95 && xl > P.x;
      const ok = guia.vel <= V_ATRAQUE * 0.95 && guia.ang <= ANG_ATRAQUE && Math.abs(yl) < P.hwBoca;
      guia.estado = !cerca ? 0 : ok ? 2 : 1;
      if (guia.estado === 2 && guiaPrev !== 2 && tPing > 1.5) {
        tPing = 0;
        api.sonido.tono({ f: 1320, dur: 0.12, tipo: 'sine', vol: 0.035 });
      }
      guiaPrev = guia.estado;

      if (comb > 0 && comb < 15) {
        tPitido += dt;
        if (tPitido > 1.2) { tPitido = 0; api.sonido.tono({ f: 660, dur: 0.08, tipo: 'sine', vol: 0.04 }); }
      }
    }

    function camara(dt, inmediato) {
      const fx = nave.x + (st.x - nave.x) * 0.42, fy = nave.y + (st.y - nave.y) * 0.42;
      let tx = fx - ancho / 2, ty = fy - (HUD + (alto - HUD) / 2);
      tx = limitar(tx, nave.x - (ancho - 56), nave.x - 56);
      ty = limitar(ty, nave.y - (alto - 44), nave.y - (HUD + 40));
      tx = Math.max(tx, -64);
      if (inmediato) { cam.x = tx; cam.y = ty; return; }
      const k = Math.min(1, dt * 2.4);
      cam.x += (tx - cam.x) * k;
      cam.y += (ty - cam.y) * k;
    }

    /* ------------------------------------------------ sonido del motor (un bucle de ruido, nunca se acumula) */

    let motor = null;
    function sonidoMotor() {
      const S = api.sonido;
      const objetivo = (fase === 'vuelo' && S.activo) ? (motorOn ? 0.16 : 0) + (estOn ? 0.07 : 0) : 0;
      try {
        const ctx = S.ctx;
        if (!ctx) return;
        if (!motor || motor.ctx !== ctx) {
          if (objetivo <= 0) return;
          const sal = S.salida;
          if (!sal) return;
          const n = Math.floor(ctx.sampleRate * 0.6), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
          let x = 22222, prev = 0;
          for (let i = 0; i < n; i++) {
            x = (x * 1103515245 + 12345) & 0x7fffffff;
            prev = prev * 0.55 + ((x / 0x3fffffff) - 1) * 0.45;
            d[i] = prev;
          }
          const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
          const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 600; f.Q.value = 0.6;
          const gn = ctx.createGain(); gn.gain.value = 0;
          src.connect(f); f.connect(gn); gn.connect(sal);
          src.start();
          motor = { ctx, src, f, gn, nivel: 0, filtro: 600 };
        }
        const filtro = motorOn ? 520 : 2200;
        if (Math.abs(motor.nivel - objetivo) > 1e-4) {
          motor.gn.gain.setTargetAtTime(objetivo, ctx.currentTime, objetivo > motor.nivel ? 0.03 : 0.07);
          motor.nivel = objetivo;
        }
        if (objetivo > 0 && motor.filtro !== filtro) {
          motor.f.frequency.setTargetAtTime(filtro, ctx.currentTime, 0.05);
          motor.filtro = filtro;
        }
      } catch (e) { motor = null; }
    }
    function callarMotor() {
      if (!motor) return;
      try { motor.gn.gain.cancelScheduledValues(0); motor.gn.gain.value = 0; motor.nivel = 0; } catch (e) { /* nada */ }
    }
    function pararMotor() {
      if (!motor) return;
      try { motor.gn.gain.value = 0; motor.src.stop(); motor.src.disconnect(); motor.gn.disconnect(); } catch (e) { /* nada */ }
      motor = null;
    }

    /* ------------------------------------------------ piloto automático (demo) */

    const Q = { left: false, right: false, up: false, down: false, a: false, b: false };
    const pil = { fase: 0, acc: 0, sentido: 0 };

    function piloto(dt) {
      Q.left = Q.right = Q.up = Q.down = Q.a = Q.b = false;
      if (fase !== 'vuelo' || !geo) return Q;
      const P = geo.puerto;
      const c = Math.cos(st.ang), s = Math.sin(st.ang);
      const rx = nave.x - st.x, ry = nave.y - st.y, r = Math.hypot(rx, ry);
      const xl = rx * c + ry * s, yl = -rx * s + ry * c;
      const vfx = st.vx - st.om * ry, vfy = st.vy + st.om * rx;
      const rvx = nave.vx - vfx, rvy = nave.vy - vfy;
      const rvxl = rvx * c + rvy * s, rvyl = -rvx * s + rvy * c;
      entorno(nave.x, nave.y);
      const envx = EN.x, envy = EN.y;
      const xBoca = P.x + P.prof;
      const angEje = st.ang + Math.PI;
      const errEje = envolver(angEje - nave.ang);

      if (pil.fase === 1) {
        if ((xl > xBoca + 2 && Math.abs(yl) > P.hwBoca + 3) || Math.abs(errEje) > 0.45 || xl > geo.xAprox + 18) pil.fase = 0;
      } else if (Math.abs(xl - geo.xAprox) < 9 && Math.abs(yl) < 3.5 && Math.hypot(rvx, rvy) < 6 && Math.abs(errEje) < 0.25) {
        pil.fase = 1;
      }

      let thCmd, ff = 0;
      if (pil.fase === 0) {
        let wx, wy, wvx, wvy, wax = st.ax, way = st.ay, vMax = L.vCrucero;
        const beta = Math.atan2(ry, rx), dB = envolver(st.ang - beta);
        if (Math.abs(dB) > geo.angEntrada) {
          // rodear la estación por el camino que antes se encuentra con el muelle
          const Rn = geo.rNav;
          if (pil.sentido === 0) {
            const ws = 22 / Rn, dPos = dB >= 0 ? dB : dB + TAU, dNeg = TAU - dPos;
            const tPos = ws - st.om > 0.02 ? dPos / (ws - st.om) : 1e9;
            const tNeg = ws + st.om > 0.02 ? dNeg / (ws + st.om) : 1e9;
            pil.sentido = tPos <= tNeg ? 1 : -1;
          }
          const resto = pil.sentido > 0 ? (dB >= 0 ? dB : dB + TAU) : (dB <= 0 ? -dB : TAU - dB);
          const bw = beta + pil.sentido * Math.min(resto, 0.7);
          wx = st.x + Math.cos(bw) * Rn; wy = st.y + Math.sin(bw) * Rn;
          wvx = st.vx; wvy = st.vy;
          vMax = Math.min(vMax, 24);
        } else {
          pil.sentido = 0;
          wx = st.x + c * geo.xAprox; wy = st.y + s * geo.xAprox;
          wvx = st.vx - st.om * (wy - st.y); wvy = st.vy + st.om * (wx - st.x);
          wax -= st.om * st.om * (wx - st.x); way -= st.om * st.om * (wy - st.y);
        }
        const pl = L.planeta;
        if (pl) {
          const sx = wx - nave.x, sy = wy - nave.y, l2 = sx * sx + sy * sy || 1;
          const tt = limitar(((pl.x - nave.x) * sx + (pl.y - nave.y) * sy) / l2, 0, 1);
          const qx = nave.x + sx * tt - pl.x, qy = nave.y + sy * tt - pl.y, dd = Math.hypot(qx, qy), Rs = pl.r + 30;
          if (dd < Rs) {
            let nx, ny;
            if (dd > 1e-3) { nx = qx / dd; ny = qy / dd; } else { const l = Math.sqrt(l2); nx = -sy / l; ny = sx / l; }
            wx = pl.x + nx * (Rs + 14); wy = pl.y + ny * (Rs + 14);
          }
        }
        const dx = wx - nave.x, dy = wy - nave.y, d = Math.hypot(dx, dy) || 1e-6;
        const vDes = Math.min(vMax, Math.sqrt(2 * 9 * d), 0.8 * d + 0.5);
        let ax = (wvx + dx / d * vDes - nave.vx) * 1.5 + wax - envx;
        let ay = (wvy + dy / d * vDes - nave.vy) * 1.5 + way - envy;
        if (pl) {
          const px = nave.x - pl.x, py = nave.y - pl.y, pd = Math.hypot(px, py) || 1;
          if (pd < pl.r + 26) { ax += px / pd * 30; ay += py / pd * 30; }
        }
        for (let j = 0; j < nCh; j++) {
          const qx = nave.x - chX[j], qy = nave.y - chY[j], qd = Math.hypot(qx, qy) || 1, m = chR[j] + 26;
          if (qd < m) {
            const acerca = -((nave.vx - chVX[j]) * qx + (nave.vy - chVY[j]) * qy) / qd;
            if (acerca > -2) { const k = 1 - (qd - chR[j]) / 26; ax += qx / qd * 40 * k; ay += qy / qd * 40 * k; }
          }
        }
        const m = Math.hypot(ax, ay);
        marco(nave.x, nave.y);
        const rbx = nave.vx - M.vx, rby = nave.vy - M.vy, rb = Math.hypot(rbx, rby);
        if (m > 3) {
          thCmd = Math.atan2(ay, ax);
          const err = Math.abs(envolver(thCmd - nave.ang));
          if (err < 0.3) {
            pil.acc += Math.min(1, m / EMPUJE) * dt;
            if (pil.acc >= dt * 0.5) { Q.a = true; pil.acc -= dt; }
          } else pil.acc = 0;
          if (err > 1.1 && rb > 3 && -(ax * rbx + ay * rby) / rb > 0.5 * m) Q.b = true;
        } else {
          pil.acc = 0;
          if (rb > 9) thCmd = Math.atan2(-rby, -rbx);
          else { thCmd = angEje; ff = st.om; }
        }
      } else {
        // inserción: deslizarse por el eje del muelle acompañando el giro
        const vIn = Math.min(12, 0.4 * (xl - geo.xToque) + 2.5);
        thCmd = angEje + limitar(0.08 * yl + 0.1 * rvyl, -0.15, 0.15);
        ff = st.om;
        const err = Math.abs(envolver(thCmd - nave.ang));
        const haciaDentro = -rvxl;
        if (haciaDentro < vIn - 1 && err < 0.12) {
          pil.acc += 0.6 * dt;
          if (pil.acc >= dt * 0.5) { Q.a = true; pil.acc -= dt; }
        } else pil.acc = 0;
        if (haciaDentro > vIn + 2 || Math.abs(rvyl) > 1.8 || Math.abs(nave.om - st.om) > 0.3) Q.b = true;
      }

      const err = envolver(thCmd - nave.ang);
      const wDes = ff + limitar(err * 3.5, -2.3, 2.3);
      const dw = wDes - nave.om;
      if (dw > 0.1) Q.right = true;
      else if (dw < -0.1) Q.left = true;
      return Q;
    }

    /* ------------------------------------------------ dibujo */

    function dibujarEstrellas(g, ox, oy, t, alfa) {
      for (let i = 0; i < NE; i++) {
        const z = estZ[i];
        let x = (estX[i] - ox * z * 0.35) % ancho; if (x < 0) x += ancho;
        let y = (estY[i] - oy * z * 0.35) % alto; if (y < 0) y += alto;
        g.globalAlpha = alfa * (0.3 + 0.7 * z) * (0.7 + 0.3 * Math.sin(t * 2.1 + i));
        g.fillStyle = COL_EST[estC[i]];
        const k = z > 0.82 ? 2 : 1;
        g.fillRect(x | 0, y | 0, k, k);
      }
      g.globalAlpha = 1;
    }

    function dibujarNebulosa(g, ox, oy) {
      const x = limitar(-40 - ox * 0.06, NW - ancho > 0 ? -(NW - ancho) : 0, 0);
      const y = limitar(-30 - oy * 0.06, -(NH - alto), 0);
      g.drawImage(neb.c, x, y, NW, NH);
    }

    function luz(g, x, y, col, r, a) {
      g.globalAlpha = a;
      g.drawImage(api.halo(col, r), x - r, y - r, 2 * r, 2 * r);
    }

    /** Casco de La Malkevnia con su hangar (el borde exterior del casco está en x = 0). Sin rótulo donde el casco sale cortado. */
    function dibujarCasco(g, y0, y1, yH, t, rotulo = true) {
      const ini = Math.floor(y0 / CH) * CH;
      for (let y = ini; y < y1; y += CH) g.drawImage(casco.c, -CW, y, CW, CH);
      g.drawImage(hangarTex.c, -22, yH - 15, 22, 30);
      g.fillStyle = '#6b5aa8';
      g.fillRect(-24, yH - 17, 24, 2); g.fillRect(-24, yH + 15, 24, 2);
      for (let k = 0; k < 5; k++) {
        const f = ((t * 1.4 - k * 0.18) % 1 + 1) % 1;
        g.fillStyle = f < 0.3 ? C.ambar : '#4a3424';
        g.fillRect(-20 + k * 4.4, yH - 13, 2, 1); g.fillRect(-20 + k * 4.4, yH + 12, 2, 1);
      }
      if (rotulo) {
        g.fillStyle = C.gris;
        g.globalAlpha = 0.7;
        g.font = api.letra(12); g.textAlign = 'right'; g.textBaseline = 'alphabetic';
        g.fillText('HANGAR 2', -5, yH - 20.4);
        g.textBaseline = 'top';
        g.globalAlpha = 1;
      }
      g.globalCompositeOperation = 'lighter';
      const pulso = 0.55 + 0.45 * Math.sin(t * 3);
      luz(g, -1, yH - 16, C.verde, 5, pulso);
      luz(g, -1, yH + 16, C.rojo, 5, pulso);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }

    function dibujarPlaneta(g, t) {
      const pl = L.planeta;
      g.globalAlpha = 0.16;
      g.strokeStyle = pl.tipo === 'planeta' ? C.rosa : C.lila;
      g.lineWidth = 1;
      g.setLineDash(RAYAS);
      for (let k = 1; k <= 2; k++) {
        g.lineDashOffset = -t * 4 * k;
        g.beginPath(); g.arc(pl.x, pl.y, pl.r + 22 * k + 6, 0, TAU); g.stroke();
      }
      g.setLineDash(SIN_RAYAS);
      g.globalAlpha = 1;
      g.drawImage(planetaTex.c, pl.x - PT / 2, pl.y - PT / 2, PT, PT);
    }

    function dibujarTormenta(g, tm, t) {
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 0.65 + 0.35 * tm.pul;
      g.drawImage(tormentaTex.c, tm.x - tm.r * 1.1, tm.y - tm.r * 1.1, tm.r * 2.2, tm.r * 2.2);
      const c = Math.cos(tm.dir), s = Math.sin(tm.dir);
      g.strokeStyle = C.rosa;
      g.lineWidth = 1;
      for (let i = 0; i < 12; i++) {
        const lat = (hash(i * 3.7 + tm.x) - 0.5) * 1.6 * tm.r;
        const cuerda = Math.sqrt(Math.max(0, tm.r * tm.r - lat * lat));
        const f = ((t * (0.25 + hash(i * 1.9) * 0.2) * tm.pul + hash(i * 5.3)) % 1);
        const a = (f - 0.5) * 2 * cuerda, len = 5 + 5 * tm.pul;
        const x = tm.x + c * a - s * lat, y = tm.y + s * a + c * lat;
        g.globalAlpha = 0.5 * Math.sin(f * Math.PI) * tm.pul;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + c * len, y + s * len); g.stroke();
      }
      // flechas en el centro: hacia dónde empuja
      g.globalAlpha = 0.35 + 0.25 * tm.pul;
      g.strokeStyle = C.lila;
      for (let k = -1; k <= 1; k++) {
        const ox = tm.x + c * k * 10, oy = tm.y + s * k * 10;
        g.beginPath();
        g.moveTo(ox - c * 3 - s * 4, oy - s * 3 + c * 4); g.lineTo(ox + c * 2, oy + s * 2); g.lineTo(ox - c * 3 + s * 4, oy - s * 3 - c * 4);
        g.stroke();
      }
      // relámpago de vez en cuando
      const tick = Math.floor(t * 7);
      if (hash(tick * 1.31 + tm.y) > 0.82) {
        const a0 = hash(tick * 2.1) * TAU, a1 = a0 + 1.5 + hash(tick * 3.7) * 2;
        let x = tm.x + Math.cos(a0) * tm.r * 0.7, y = tm.y + Math.sin(a0) * tm.r * 0.7;
        const xf = tm.x + Math.cos(a1) * tm.r * 0.7, yf = tm.y + Math.sin(a1) * tm.r * 0.7;
        g.globalAlpha = 0.7;
        g.strokeStyle = C.blanco;
        g.beginPath(); g.moveTo(x, y);
        for (let k = 1; k <= 5; k++) {
          const f = k / 5;
          x = tm.x + (Math.cos(a0) * (1 - f) + Math.cos(a1) * f) * tm.r * 0.7 + (hash(tick + k * 7.7) - 0.5) * 12;
          y = tm.y + (Math.sin(a0) * (1 - f) + Math.sin(a1) * f) * tm.r * 0.7 + (hash(tick + k * 3.3) - 0.5) * 12;
          if (k === 5) { x = xf; y = yf; }
          g.lineTo(x, y);
        }
        g.stroke();
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }

    const RAYAS = [2, 3], SIN_RAYAS = [];

    /** Estación en (x, y) con ángulo `ang`. eg: estado de la guía (0 neutra, 1 ámbar, 2 verde). */
    function dibujarEstacion(g, G, x, y, ang, t, eg, cierre, esc) {
      const P = G.puerto;
      const colG = eg === 2 ? C.verde : eg === 1 ? C.ambar : C.cian;
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      if (esc !== 1) g.scale(esc, esc);
      // pasillo de aproximación
      const x0 = P.x + P.prof, x1 = x0 + 66;
      g.strokeStyle = colG;
      g.lineWidth = 1;
      g.globalAlpha = eg ? 0.55 : 0.3;
      g.setLineDash(RAYAS);
      g.lineDashOffset = t * 10;
      g.beginPath();
      g.moveTo(x0 + 2, -P.hwBoca - 1); g.lineTo(x1, -P.hwBoca - 6);
      g.moveTo(x0 + 2, P.hwBoca + 1); g.lineTo(x1, P.hwBoca + 6);
      g.stroke();
      g.setLineDash(SIN_RAYAS);
      for (let k = 0; k < 4; k++) {
        const f = ((k + t * 0.9) % 4) / 4, xx = x1 - f * (x1 - x0 - 4);
        g.globalAlpha = (eg ? 0.75 : 0.4) * Math.sin(f * Math.PI);
        g.beginPath(); g.moveTo(xx + 3, -3.5); g.lineTo(xx, 0); g.lineTo(xx + 3, 3.5); g.stroke();
      }
      g.globalAlpha = 1;
      // estructura
      for (const pl of G.polis) {
        trazar(g, pl.p);
        g.fillStyle = pl.e ? '#15214a' : '#211842';
        g.fill();
        g.lineWidth = 3;
        g.strokeStyle = pl.e ? 'rgba(127,214,255,0.1)' : 'rgba(181,155,255,0.16)';
        g.stroke();
        g.lineWidth = 1;
        g.strokeStyle = pl.e ? '#4f7fc4' : '#a48cf0';
        g.stroke();
      }
      const ln = G.lineas;
      if (ln.length) {
        g.strokeStyle = 'rgba(127,214,255,0.35)';
        g.beginPath();
        for (let i = 0; i < ln.length; i += 4) { g.moveTo(ln[i], ln[i + 1]); g.lineTo(ln[i + 2], ln[i + 3]); }
        g.stroke();
      }
      const ar = G.aros;
      g.strokeStyle = 'rgba(220,208,255,0.45)';
      for (let i = 0; i < ar.length; i += 3) { g.beginPath(); g.arc(ar[i], ar[i + 1], ar[i + 2], 0, TAU); g.stroke(); }
      const vn = G.ventanas;
      for (let i = 0; i < vn.length; i += 2) {
        const h = hash(i * 0.37 + G.n);
        g.globalAlpha = 0.55 + 0.45 * Math.sin(t * (0.6 + h) + h * 9);
        g.fillStyle = h < 0.3 ? C.cian : h < 0.8 ? C.ambar : C.lila;
        g.fillRect(vn[i] - 0.75, vn[i + 1] - 0.75, 1.5, 1.5);
      }
      g.globalAlpha = 1;
      // muelle: placa del fondo, luces guía y anclajes
      g.fillStyle = colG;
      g.fillRect(P.x - 1.5, -P.hw, 1.5, 2 * P.hw);
      if (cierre > 0) {
        g.fillStyle = C.lila;
        const ext = (P.hw - 2.8) * cierre;
        g.fillRect(P.x + 2, -P.hw, 5, ext); g.fillRect(P.x + 2, P.hw - ext, 5, ext);
      }
      g.globalCompositeOperation = 'lighter';
      for (let k = 0; k < 3; k++) {
        const xx = P.x + P.prof * (0.2 + 0.32 * k);
        const yy = P.hw + (xx - P.x) / P.prof * (P.hwBoca - P.hw) + 1.4;
        const f = ((t * 1.5 + k * 0.33) % 1);
        const a = f < 0.45 ? 1 : 0.25;
        luz(g, xx, -yy, colG, 4, a);
        luz(g, xx, yy, colG, 4, a);
      }
      luz(g, P.x, 0, colG, P.hw + 3, 0.35 + (eg === 2 ? 0.3 : 0.1) * Math.sin(t * 6));
      const bz = G.balizas;
      for (let i = 0; i < bz.length; i += 3) {
        const on = ((t + i * 0.13) % 1.4) < 0.18;
        const col = bz[i + 2] === 0 ? C.rojo : bz[i + 2] === 1 ? C.verde : C.blanco;
        luz(g, bz[i], bz[i + 1], col, on ? 6 : 3, on ? 1 : 0.35);
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      g.restore();
    }

    function dibujarNave(g, x, y, ang, fuego, t, alfa) {
      g.save();
      g.translate(x, y);
      g.rotate(ang);
      g.globalAlpha = alfa;
      if (fuego) {
        const L2 = 5 + 2.5 * (0.5 + 0.5 * Math.sin(t * 57));
        g.fillStyle = C.ambar;
        g.beginPath(); g.moveTo(-6, -1.7); g.lineTo(-6 - L2, 0); g.lineTo(-6, 1.7); g.closePath(); g.fill();
        g.fillStyle = C.blanco;
        g.beginPath(); g.moveTo(-6, -0.8); g.lineTo(-6 - L2 * 0.5, 0); g.lineTo(-6, 0.8); g.closePath(); g.fill();
      }
      trazar(g, NAVE);
      g.fillStyle = C.lila; g.fill();
      g.lineWidth = 0.75; g.strokeStyle = '#7a6bbd'; g.stroke();
      g.fillStyle = '#5b4a9a'; g.fillRect(-4.6, -0.6, 5, 1.2);
      g.fillStyle = C.cian; g.fillRect(1.4, -1, 2.6, 2);
      g.restore();
      g.globalCompositeOperation = 'lighter';
      luz(g, x, y, C.lila, 10, 0.3 * alfa);
      if (fuego) luz(g, x - Math.cos(ang) * 8, y - Math.sin(ang) * 8, C.ambar, 8, 0.8 * alfa);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
    }

    function dibujarChatarra(g) {
      g.lineWidth = 1;
      for (let i = 0; i < nCh; i++) {
        const x = chX[i], y = chY[i];
        if (x < cam.x - 12 || x > cam.x + ancho + 12 || y < cam.y - 12 || y > cam.y + alto + 12) continue;
        g.save();
        g.translate(x, y); g.rotate(chA[i]);
        trazar(g, chV[i]);
        g.fillStyle = '#2e2650'; g.fill();
        g.strokeStyle = '#8f84b8'; g.stroke();
        g.fillStyle = 'rgba(255,194,122,0.5)'; g.fillRect(-1, -1, 1.5, 1.5);
        g.restore();
      }
    }

    function dibujarFragmentos(g) {
      if (tFrag > 1.6) return;
      g.globalAlpha = Math.max(0, 1 - tFrag / 1.6);
      g.strokeStyle = C.lila;
      g.lineWidth = 1.2;
      g.beginPath();
      for (let i = 0; i < NFR; i++) {
        const c = Math.cos(frA[i]) * frL[i], s = Math.sin(frA[i]) * frL[i];
        g.moveTo(frX[i] - c, frY[i] - s); g.lineTo(frX[i] + c, frY[i] + s);
      }
      g.stroke();
      g.globalAlpha = 1;
    }

    function dibujarFlecha(g, t) {
      const sx = st.x - cam.x, sy = st.y - cam.y, m = geo.radio * 0.5;
      if (sx > -m && sx < ancho + m && sy > HUD - m && sy < alto + m) return;
      const cx = 160, cy = 129, dx = sx - cx, dy = sy - cy;
      const k = Math.min(146 / (Math.abs(dx) || 1e-6), 83 / (Math.abs(dy) || 1e-6));
      const x = cx + dx * k, y = cy + dy * k, an = Math.atan2(dy, dx);
      g.save();
      g.translate(x, y); g.rotate(an);
      g.globalAlpha = 0.65 + 0.35 * Math.sin(t * 5);
      g.fillStyle = C.verde;
      g.beginPath(); g.moveTo(7, 0); g.lineTo(-4, -5); g.lineTo(-1.5, 0); g.lineTo(-4, 5); g.closePath(); g.fill();
      g.restore();
      const d = Math.hypot(nave.x - st.x, nave.y - st.y) / 10;
      api.texto(`${Math.round(d)} m`, limitar(x - Math.cos(an) * 18, 18, ancho - 18), limitar(y - Math.sin(an) * 14 - 6, HUD + 4, alto - 36), { tam: 12, color: C.verde, alinear: 'center', alfa: 0.85 });
    }

    const T16 = { tam: 16, color: C.blanco, alinear: 'left' };
    const T14 = { tam: 14, color: C.blanco, alinear: 'left' };
    function tx(s, x, y, o, color, alinear = 'left') { o.color = color; o.alinear = alinear; api.texto(s, x, y, o); }
    const num = (v, d) => v.toFixed(d).replace('.', ',');

    function dibujarHUD(g, t) {
      g.fillStyle = 'rgba(7,5,15,0.82)';
      g.fillRect(0, 0, ancho, HUD);
      g.fillStyle = 'rgba(181,155,255,0.35)';
      g.fillRect(0, HUD, ancho, 1);
      tx(api.formato(api.puntos), 6, 0, T16, C.blanco);
      tx('RÉCORD ' + api.formato(Math.max(api.record, api.puntos)), ancho / 2, 0, T16, C.ambar, 'center');
      tx('NIVEL ' + nivel, ancho - 6, 0, T16, C.lila, 'right');
      // combustible
      const frac = limitar(comb / (L ? L.comb : 100), 0, 1);
      const bajo = frac < 0.15;
      tx('COMB', 6, 16, T14, C.gris);
      g.fillStyle = 'rgba(58,45,102,0.8)'; g.fillRect(31, 20, 50, 6);
      if (!bajo || Math.sin(t * 10) > 0) {
        g.fillStyle = frac > 0.5 ? C.verde : frac > 0.2 ? C.ambar : C.rojo;
        g.fillRect(31, 20, Math.round(50 * frac), 6);
      }
      g.strokeStyle = 'rgba(220,208,255,0.35)'; g.lineWidth = 1; g.strokeRect(30.5, 19.5, 51, 7);
      const vel = guia.vel;
      tx('VEL ' + num(vel / 10, 1), 88, 16, T14, vel <= V_ATRAQUE ? C.verde : vel <= V_CHOQUE ? C.ambar : C.rojo);
      const angG = Math.round(guia.ang / GRADO);
      tx('ÁNG ' + angG + '°', 140, 16, T14, guia.ang <= ANG_ATRAQUE ? C.verde : guia.ang <= 40 * GRADO ? C.ambar : C.rojo);
      tx('DIST ' + Math.round(guia.dist / 10) + ' m', 190, 16, T14, guia.estado === 2 ? C.verde : C.lila);
      // lanzaderas de reserva
      for (let i = 0; i < vidas; i++) {
        g.save();
        g.translate(ancho - 9 - i * 12, 23);
        g.rotate(-Math.PI / 2);
        g.scale(0.85, 0.85);
        trazar(g, NAVE);
        g.fillStyle = C.lila; g.fill();
        g.restore();
      }
    }

    function dibujarTextos(g, t) {
      if (banner > 0) {
        const a = Math.min(1, banner / 0.6, (3.4 - banner) / 0.25 + 0.2);
        g.fillStyle = `rgba(7,5,15,${0.45 * a})`;
        g.fillRect(0, 60, ancho, 70);
        api.texto('NIVEL ' + nivel, ancho / 2, 64, { tam: 30, color: C.verde, alinear: 'center', brillo: 0.7, alfa: a });
        api.texto(L.nombre, ancho / 2, 94, { tam: 16, color: C.lila, alinear: 'center', alfa: a });
        if (L.pista) api.texto(L.pista, ancho / 2, 111, { tam: 14, color: C.blanco, alinear: 'center', alfa: a * 0.9, max: ancho - 16 });
      }
      if (aviso.t < aviso.dur && aviso.texto) {
        const a = Math.min(1, (aviso.dur - aviso.t) / 0.4, aviso.t / 0.12);
        api.texto(aviso.texto, ancho / 2, 196, { tam: 16, color: aviso.color, alinear: 'center', alfa: a, sombra: true, max: ancho - 12 });
      }
      if (fase === 'atracada') {
        const a = Math.min(1, tFase / 0.3) * (1 - Math.max(0, (tFase - 3.75) / 0.45));
        g.fillStyle = `rgba(7,5,15,${0.7 * a})`;
        g.fillRect(70, 54, 180, 40 + 15 * nCuenta + 18);
        g.strokeStyle = rgba(C.verde, 0.5 * a); g.lineWidth = 1;
        g.strokeRect(70.5, 54.5, 179, 39 + 15 * nCuenta + 18);
        api.texto('¡ATRACADA!', ancho / 2, 58, { tam: 28, color: C.verde, alinear: 'center', brillo: 0.8, alfa: a });
        for (let i = 0; i < cuentaDada; i++) {
          const o = cuenta[i], y = 88 + i * 15;
          api.texto(o.t, 80, y, { tam: 14, color: o.c, alfa: a });
          api.texto('+' + o.v, 240, y, { tam: 14, color: o.c, alinear: 'right', alfa: a });
        }
        if (cuentaDada >= nCuenta) {
          api.texto('TOTAL  +' + totalAtraque, ancho / 2, 90 + nCuenta * 15, { tam: 16, color: C.ambar, alinear: 'center', alfa: a });
        }
      }
      if (fase === 'final' && tFase > 0.5) {
        api.texto('No quedan lanzaderas', ancho / 2, 176, { tam: 16, color: C.lila, alinear: 'center', alfa: Math.min(1, (tFase - 0.5) / 0.4), sombra: true });
      }
    }

    /* ------------------------------------------------ juego */

    return {
      iniciar() {
        vidas = 3; atraques = 0; finEnviado = false; nivel = 1;
        if (api.demo) { nivel = DEMO[demos % DEMO.length]; demos++; }
        parts.vaciar();
        tFrag = 9; fundido = 0; aviso.texto = ''; aviso.t = 0; aviso.dur = 0;
        tGolpe = tPitido = tPing = tAviso = 9;
        nuevoNivel();
      },

      actualizar(dt) {
        tFase += dt; tGolpe += dt; tPing += dt; tAviso += dt;
        aviso.t += dt;
        if (banner > 0) banner = Math.max(0, banner - dt);
        if (fundido > 0 && fase === 'vuelo') fundido = Math.max(0, fundido - dt / 0.4);
        parts.actualizar(dt);
        if (tFrag < 2) {
          tFrag += dt;
          for (let i = 0; i < NFR; i++) { frX[i] += frVX[i] * dt; frY[i] += frVY[i] * dt; frA[i] += frOm[i] * dt; }
        }
        switch (fase) {
          case 'vuelo':
            tNivel += dt;
            mundo(dt);
            vuelo(dt);
            break;
          case 'atracada': {
            tNivel += dt;
            mundo(dt);
            seguirAcoplada();
            while (cuentaDada < nCuenta && tFase > 0.7 + cuentaDada * 0.32) {
              const o = cuenta[cuentaDada++];
              api.sumar(o.v);
              api.sonido.tono({ f: 660 + cuentaDada * 110, dur: 0.07, tipo: 'sine', vol: 0.05 });
              if (o.v === 250 && perfecto && cuentaDada === nCuenta) api.sonido.arpegio([79, 83, 86, 91], { paso: 0.07, dur: 0.12, tipo: 'sine', vol: 0.05 });
            }
            if (!siguienteListo && cuentaDada >= nCuenta && tFase > 1.6 && (api.entrada.pulsa('a') || api.entrada.pulsa('b'))) {
              siguienteListo = true; tFase = Math.max(tFase, 3.75);
            }
            if (tFase > 3.75) fundido = Math.min(1, (tFase - 3.75) / 0.45);
            if (tFase > 4.2) {
              nivel++;
              nuevoNivel();
              fundido = 1;
            }
            break;
          }
          case 'choque':
          case 'remolque':
            tNivel += dt;
            mundo(dt);
            if (tFase > 1.45) fundido = Math.min(1, (tFase - 1.45) / 0.35);
            if (tFase > 1.8) {
              montar();
              fundido = 1;
              banner = 2.2;
              avisar(`Lanzadera de reserva · ${vidas === 1 ? 'es la última' : 'quedan ' + vidas}`, C.lila, 2.2);
            }
            break;
          case 'final':
            tNivel += dt;
            mundo(dt);
            if (tFase > 1.4 && !finEnviado) { finEnviado = true; api.fin(); }
            break;
        }
        camara(dt, false);
        sonidoMotor();
      },

      dibujar(g) {
        const t = api.t;
        dibujarNebulosa(g, cam.x, cam.y);
        dibujarEstrellas(g, cam.x, cam.y, t, 1);
        g.save();
        g.translate(-Math.round(cam.x), -Math.round(cam.y));
        if (L.planeta) dibujarPlaneta(g, t);
        for (const tm of L.tormentas) {
          if (tm.x + tm.r > cam.x && tm.x - tm.r < cam.x + ancho && tm.y + tm.r > cam.y && tm.y - tm.r < cam.y + alto) dibujarTormenta(g, tm, t);
        }
        if (cam.x < 1) dibujarCasco(g, cam.y - 2, cam.y + alto + 2, L.yHangar, t);
        const R = geo.radio + 70;
        if (st.x + R > cam.x && st.x - R < cam.x + ancho && st.y + R > cam.y && st.y - R < cam.y + alto) {
          dibujarEstacion(g, geo, st.x, st.y, st.ang, t, fase === 'atracada' ? 2 : guia.estado, dock.cierre, 1);
        }
        dibujarChatarra(g);
        if (fase === 'vuelo' || fase === 'atracada') {
          dibujarNave(g, nave.x, nave.y, nave.ang, fase === 'vuelo' && motorOn, t, 1);
        } else if (causa === 'remolque') {
          const a = Math.max(0, 1 - tFase / 1.2);
          if (a > 0) dibujarNave(g, nave.x, nave.y, nave.ang, false, t, a * (Math.sin(t * 20) > 0 ? 1 : 0.4));
        }
        dibujarFragmentos(g);
        parts.dibujar(g);
        g.restore();
        if (fundido > 0) { g.fillStyle = `rgba(7,5,15,${fundido})`; g.fillRect(0, 0, ancho, alto); }
        if (fase === 'vuelo') dibujarFlecha(g, t);
        dibujarHUD(g, t);
        dibujarTextos(g, t);
      },

      piloto,

      fondo(g, t) {
        dibujarNebulosa(g, t * 3, 0);
        dibujarEstrellas(g, t * 8, 0, t, 0.9);
        dibujarEstacion(g, geoFondo, 288, 170, t * 0.2, t, 0, 0, 0.55);
        g.save();
        g.translate(34, 0);
        dibujarCasco(g, -2, alto + 2, 172, t, false);
        g.restore();
        // la lanzadera sale del hangar y se aleja hacia la estación
        const ciclo = 13, f = (t % ciclo) / ciclo;
        const x = 40 + f * 205, y = 172 + Math.sin(f * 4) * 3 - f * 4;
        const a = Math.min(1, f * 12, (1 - f) * 6);
        const fuego = (f > 0.05 && f < 0.14) || (f > 0.62 && f < 0.68);
        dibujarNave(g, x, y, Math.cos(f * 4) * 0.08 - 0.03, fuego, t, a);
      },

      pausar() { callarMotor(); },
      terminar() { pararMotor(); },
      destruir() { pararMotor(); },

      // ayudas para las pruebas
      _irNivel(n) { nivel = n; parts.vaciar(); nuevoNivel(); },
      _estado() { return { fase, nivel, vidas, comb, tNivel, atraques, pil: pil.fase }; },
    };
  },
};

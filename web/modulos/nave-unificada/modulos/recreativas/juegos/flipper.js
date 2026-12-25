/**
 * «Horizonte de Sucesos» · recreativa de La Malkevnia.
 *
 * Pinball espacial en vertical. En el centro de la mesa hay un agujero negro de verdad: curva la
 * trayectoria de las bolas que pasan cerca y, si alguna entra despacio en el anillo interior, se
 * la traga, la espaguetiza y la escupe hacia abajo a cambio de un buen premio.
 *
 *   ◀ ▶          palas (y rotan las letras encendidas de N-A-V-E)
 *   A o ▼        tirar del lanzador; al soltar, sale la bola
 *   B            empujón a la mesa (tres en cinco segundos: TILT)
 *
 * La física va a paso fijo (1/480 s): la bola es un círculo contra segmentos con grosor, círculos y
 * dos palas (cápsulas que giran y transmiten su velocidad). `crearMesa()` no toca la pantalla ni el
 * marcador: la usan igual la partida y el piloto automático, que prueba en silencio qué pasaría si
 * diera a la pala ahora o un poco después.
 */

const TAU = Math.PI * 2;
const GRADO = Math.PI / 180;

/* ------------------------------------------------------------------ física */

const H = 1 / 480;             // paso fijo (s)
const R = 4;                   // radio de la bola (px)
const G = 300;                 // caída por la mesa inclinada (px/s²)
const V_TOPE = 820;            // px/s: menos de media bola por paso
const ROCE = 0.05;             // 1/s de rodadura

// contorno de la mesa: paredes rectas, techo y dos esquinas redondas
const IZQ = 8, DER = 232, TECHO = 26, RC = 70, YC = TECHO + RC;
const EJE = 112;               // eje de simetría del campo (el carril de lanzamiento queda fuera)
const MURO = 217.25;           // muro entre el campo y el carril de lanzamiento
const CARRIL_X = 225.4, CARRIL_Y = 290;
const FONDO = 330;             // por debajo, la bola se ha perdido

// agujero negro
const AGX = 112, AGY = 138, AG_R = 46, AG_CAP = 8;
const AG_K = 250000;           // fuerza del pozo
const AG_GIRO = 110;           // arrastre del disco (px/s²)
const AG_ROCE = 1.3;           // 1/s dentro del disco: las órbitas lentas acaban cayendo
const V_CAPTURA = 215;         // px/s: más rápida, la bola pasa de largo
const V_CAPTURA_LISTA = 540;   // con premio esperando, el agujero tiene hambre

// planetas (rebotadores)
const PLANETAS = [
  { x: 112, y: 92, r: 10 },
  { x: 64, y: 114, r: 10 },
  { x: 160, y: 114, r: 10 },
];
const V_PLANETA = 235;

// carriles N-A-V-E
const GUIAS = [78, 95, 112, 129, 146], GUIA_Y0 = 50, GUIA_Y1 = 63;
const CARRILES = [86.5, 103.5, 120.5, 137.5], CARRIL_LY = 57;

// anillo (órbita de la derecha)
const AN_X = 195.5, AN_CX = DER - RC, AN_R = AN_X - AN_CX, AN_FIN = -70 * GRADO;
const MOL_Y = 126;             // molinete
const POSTE_AN = { x: AN_CX + AN_R * Math.cos(AN_FIN), y: YC + AN_R * Math.sin(AN_FIN), r: 2.2 };

// estrellas (dianas abatibles)
const EST_X = 23.6, EST_Y = [137, 154, 171], EST_L = 13;

// palas
const PALA_L = 33, PALA_R0 = 4.5, PALA_R1 = 2.6, PALA_Y = 274, PALA_DX = 39;
const A_REPOSO = 30 * GRADO, A_ARRIBA = -26 * GRADO;
const W_SUBE = 14.5, AC_SUBE = 620, W_BAJA = 9.5, AC_BAJA = 400;
const PALA_B = (PALA_R0 - PALA_R1) / PALA_L, PALA_A = Math.sqrt(1 - PALA_B * PALA_B);

const V_HONDA = 230;

const T_PARED = 0, T_HONDA = 1, T_ESTRELLA = 2, T_PUERTA = 3;
const EV_PARED = 0, EV_HONDA = 1, EV_ESTRELLA = 2, EV_PLANETA = 3, EV_PALA = 4;

const crearPalas = () => [1, -1].map(lado => ({
  lado, px: EJE - lado * PALA_DX, py: PALA_Y, a: A_REPOSO, w: 0, sube: false,
  c: Math.cos(A_REPOSO), s: Math.sin(A_REPOSO),
}));

function moverPala(f, h) {
  if (f.sube) f.w = f.w > 0 ? 0 : Math.max(-W_SUBE, f.w - AC_SUBE * h);
  else f.w = f.w < 0 ? 0 : Math.min(W_BAJA, f.w + AC_BAJA * h);
  let a = f.a + f.w * h;
  if (a <= A_ARRIBA) { a = A_ARRIBA; f.w = 0; } else if (a >= A_REPOSO) { a = A_REPOSO; f.w = 0; }
  if (a !== f.a) { f.a = a; f.c = Math.cos(a); f.s = Math.sin(a); }
}

/** Geometría y choques de la mesa. No guarda bolas ni puntos: eso es cosa de quien la usa. */
function crearMesa() {
  const trazos = [];            // { p: [x, y, …], r, estilo } para pintar lo mismo que choca
  const S = [];
  const trazo = (p, r, e, estilo, tipo = T_PARED, id = 0) => {
    trazos.push({ p, r, estilo });
    for (let i = 0; i + 3 < p.length; i += 2) S.push([p[i], p[i + 1], p[i + 2], p[i + 3], r, e, tipo, id]);
  };
  const espejo = p => p.map((v, i) => (i % 2 ? v : 2 * EJE - v));

  trazo([MURO, 97, MURO, 334], 1.25, 0.35, 'muro');
  trazo([MURO, 97, 233, 83], 1, 0.25, 'puerta', T_PUERTA);
  for (const x of GUIAS) trazo([x, GUIA_Y0, x, GUIA_Y1], 1.7, 0.45, 'guia');
  trazo([AN_X, 150, AN_X, YC], 1.5, 0.35, 'anillo');
  trazo([IZQ, 118, 21, 134, 21, 200, IZQ, 216], 1.25, 0.4, 'estrellas');
  trazo([216, 178, 201, 196, 201, 204, 216, 219], 1.25, 0.4, 'cuna');
  // la calle de la izquierda sube un poco más: por ese lado bajan más bolas
  const calleI = [25, 212, 25, 245, 74.2, 271.4], calleD = [199, 217, 199, 245, 149.8, 271.4];
  const honda = [42, 214, 42, 240, 62, 250.5], cara = [62, 250.5, 42, 214];
  trazo(calleI, 1.5, 0.3, 'calle'); trazo(calleD, 1.5, 0.3, 'calle');
  trazo(honda, 2, 0.35, 'honda'); trazo(espejo(honda), 2, 0.35, 'honda');
  trazo(cara, 2, 0.5, 'cara', T_HONDA, 0); trazo(espejo(cara), 2, 0.5, 'cara', T_HONDA, 1);
  const iEstrella = S.length;
  for (let k = 0; k < 3; k++) trazo([EST_X, EST_Y[k], EST_X, EST_Y[k] + EST_L], 1.2, 0.35, 'diana', T_ESTRELLA, k);

  const n = S.length;
  const X1 = new Float64Array(n), Y1 = new Float64Array(n), EX = new Float64Array(n), EY = new Float64Array(n), IL = new Float64Array(n);
  const RR = new Float64Array(n), E = new Float64Array(n), TI = new Uint8Array(n), ID = new Uint8Array(n);
  const BX0 = new Float64Array(n), BX1 = new Float64Array(n), BY0 = new Float64Array(n), BY1 = new Float64Array(n);
  const activo = new Uint8Array(n).fill(1);
  S.forEach(([x1, y1, x2, y2, r, e, tipo, id], i) => {
    X1[i] = x1; Y1[i] = y1; EX[i] = x2 - x1; EY[i] = y2 - y1; IL[i] = 1 / (EX[i] * EX[i] + EY[i] * EY[i]);
    RR[i] = r + R; E[i] = e; TI[i] = tipo; ID[i] = id;
    BX0[i] = Math.min(x1, x2) - RR[i]; BX1[i] = Math.max(x1, x2) + RR[i];
    BY0[i] = Math.min(y1, y2) - RR[i]; BY1[i] = Math.max(y1, y2) + RR[i];
  });

  /** Rebote de la bola contra una superficie de normal (nx, ny) que se mueve a (sx, sy). Devuelve la velocidad del golpe. */
  function rebotar(b, nx, ny, e, mu, sx, sy) {
    const rx = b.vx - sx, ry = b.vy - sy, vn = rx * nx + ry * ny;
    if (vn >= 0) return 0;
    const j = -(1 + (vn > -16 ? 0 : e)) * vn;
    b.vx += nx * j; b.vy += ny * j;
    const tx = -ny, ty = nx, vt = rx * tx + ry * ty, tope = mu * j;
    const jt = vt > tope ? -tope : vt < -tope ? tope : -vt;
    b.vx += tx * jt; b.vy += ty * jt;
    return -vn;
  }

  function limites(b, ev) {
    let v = 0;
    if (b.y < YC) {
      const cx = b.x < IZQ + RC ? IZQ + RC : b.x > DER - RC ? DER - RC : b.x;
      const dx = b.x - cx, dy = b.y - YC, d = Math.sqrt(dx * dx + dy * dy);
      if (d > RC - R) {
        const nx = -dx / d, ny = -dy / d, p = d - (RC - R);
        b.x += nx * p; b.y += ny * p;
        v = rebotar(b, nx, ny, 0.3, 0.02, 0, 0);
      }
    } else if (b.x < IZQ + R) { b.x = IZQ + R; v = rebotar(b, 1, 0, 0.4, 0.03, 0, 0); }
    else if (b.x > DER - R) { b.x = DER - R; v = rebotar(b, -1, 0, 0.3, 0.03, 0, 0); }
    if (v > 60 && ev) ev(EV_PARED, 0, b, v);
  }

  function chocarPala(b, f, ev, id) {
    const dx = b.x - f.px, dy = b.y - f.py;
    if (dx * dx + dy * dy > 1900) return;
    const ux = f.lado * f.c, uy = f.s, nx0 = f.lado * f.s, ny0 = -f.c;
    const lo = dx * ux + dy * uy, pe = dx * nx0 + dy * ny0, sg = pe >= 0 ? 1 : -1, p = pe * sg;
    const k = PALA_A * lo - PALA_B * p;
    let d, ml, mp;
    if (k < 0) { const l = Math.sqrt(lo * lo + p * p) || 1e-6; d = l - PALA_R0; ml = lo / l; mp = p / l; }
    else if (k > PALA_A * PALA_L) { const q = lo - PALA_L, l = Math.sqrt(q * q + p * p) || 1e-6; d = l - PALA_R1; ml = q / l; mp = p / l; }
    else { d = lo * PALA_B + p * PALA_A - PALA_R0; ml = PALA_B; mp = PALA_A; }
    if (d >= R) return;
    const nx = ml * ux + mp * sg * nx0, ny = ml * uy + mp * sg * ny0;
    b.x += nx * (R - d); b.y += ny * (R - d);
    const rx = b.x - nx * R - f.px, ry = b.y - ny * R - f.py;
    const w = f.w * f.lado;
    const v = rebotar(b, nx, ny, 0.38, 0.06, -w * ry, w * rx);
    if (v > 0 && ev) ev(EV_PALA, id, b, v);
  }

  /** Un paso de física de una bola libre. `masa` es la del agujero; `ev(tipo, id, bola, golpe)` avisa de los choques. */
  function avanzar(b, palas, h, masa, ev) {
    let ax = 0, ay = G;
    const hx = AGX - b.x, hy = AGY - b.y, h2 = hx * hx + hy * hy;
    if (h2 < AG_R * AG_R && b.inmune <= 0 && masa > 0) {
      const d = Math.sqrt(h2) || 1e-6, ux = hx / d, uy = hy / d;
      const a = masa * AG_K * (1 / Math.max(h2, 144) - 1 / (AG_R * AG_R));
      const giro = AG_GIRO * masa * (1 - d / AG_R);
      ax += ux * a + uy * giro; ay += uy * a - ux * giro;
      if (d < 24) { const k = 1 - AG_ROCE * h; b.vx *= k; b.vy *= k; }
    }
    const f = 1 - ROCE * h;
    b.vx = (b.vx + ax * h) * f; b.vy = (b.vy + ay * h) * f;
    const v2 = b.vx * b.vx + b.vy * b.vy;
    if (v2 > V_TOPE * V_TOPE) { const k = V_TOPE / Math.sqrt(v2); b.vx *= k; b.vy *= k; }
    b.x += b.vx * h; b.y += b.vy * h;

    for (let i = 0; i < n; i++) {
      const x = b.x, y = b.y;
      if (x < BX0[i] || x > BX1[i] || y < BY0[i] || y > BY1[i] || !activo[i]) continue;
      const tipo = TI[i];
      if (tipo === T_PUERTA && b.carril) continue;
      const px = x - X1[i], py = y - Y1[i];
      let t = (px * EX[i] + py * EY[i]) * IL[i];
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = px - EX[i] * t, qy = py - EY[i] * t, d2 = qx * qx + qy * qy, rr = RR[i];
      if (d2 >= rr * rr) continue;
      const d = Math.sqrt(d2) || 1e-6, nx = qx / d, ny = qy / d;
      b.x += nx * (rr - d); b.y += ny * (rr - d);
      const v = rebotar(b, nx, ny, E[i], 0.04, 0, 0);
      if (tipo === T_HONDA) {
        if (v > 28 && t > 0.06 && t < 0.94) {
          const vn = b.vx * nx + b.vy * ny;
          if (vn < V_HONDA) { b.vx += nx * (V_HONDA - vn); b.vy += ny * (V_HONDA - vn); }
          if (ev) ev(EV_HONDA, ID[i], b, v);
        }
      } else if (tipo === T_ESTRELLA) { if (v > 14 && ev) ev(EV_ESTRELLA, ID[i], b, v); }
      else if (v > 60 && ev) ev(EV_PARED, 1, b, v);
    }

    // arco interior del anillo y su poste
    if (b.x > AN_CX && b.y < YC) {
      const dx = b.x - AN_CX, dy = b.y - YC, d = Math.sqrt(dx * dx + dy * dy) || 1e-6, q = d - AN_R;
      if (q < R + 1.5 && q > -R - 1.5 && Math.cos(AN_FIN) * dy - Math.sin(AN_FIN) * dx > 0) {
        const s = q >= 0 ? 1 : -1, nx = s * dx / d, ny = s * dy / d, p = R + 1.5 - q * s;
        b.x += nx * p; b.y += ny * p;
        const v = rebotar(b, nx, ny, 0.3, 0.03, 0, 0);
        if (v > 60 && ev) ev(EV_PARED, 1, b, v);
      }
    }
    {
      const dx = b.x - POSTE_AN.x, dy = b.y - POSTE_AN.y, rr = POSTE_AN.r + R, d2 = dx * dx + dy * dy;
      if (d2 < rr * rr) {
        const d = Math.sqrt(d2) || 1e-6;
        b.x += dx / d * (rr - d); b.y += dy / d * (rr - d);
        rebotar(b, dx / d, dy / d, 0.5, 0.03, 0, 0);
      }
    }

    for (let i = 0; i < 3; i++) {
      const P = PLANETAS[i], dx = b.x - P.x, dy = b.y - P.y, rr = P.r + R, d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr) continue;
      const d = Math.sqrt(d2) || 1e-6, nx = dx / d, ny = dy / d;
      b.x += nx * (rr - d); b.y += ny * (rr - d);
      const vn = b.vx * nx + b.vy * ny, sale = Math.max(V_PLANETA, -vn * 0.85);
      if (vn < sale) { b.vx += nx * (sale - vn); b.vy += ny * (sale - vn); }
      if (ev) ev(EV_PLANETA, i, b, Math.max(0, -vn));
    }

    chocarPala(b, palas[0], ev, 0);
    chocarPala(b, palas[1], ev, 1);
    limites(b, ev);
  }

  return {
    trazos, avanzar, rebotar,
    /** Levanta (true) o abate (false) la estrella k. */
    ponerEstrella(k, v) { activo[iEstrella + k] = v ? 1 : 0; },
    estrellaArriba: k => activo[iEstrella + k] === 1,
  };
}

const nuevaBola = () => ({
  viva: false, x: 0, y: 0, vx: 0, vy: 0,
  carril: false, lista: false, auto: 0,        // en el lanzador
  captura: false, tCap: 0, dCap: 0, ang: 0, rad: 0, extra: 0, // dentro del agujero
  inmune: 0, quieta: 0, ancla: 0, ax: 0, ay: 0,
  tAnillo: 0, estrenada: false,
  rastroX: new Float32Array(12), rastroY: new Float32Array(12), rastroN: 0, rastroI: 0,
});

/* ------------------------------------------------------------------ reglas */

const BOLAS = 3;
const BONO_MAX = 40000;        // por bola, antes del multiplicador
const GOLPES_SECTOR = 30, VUELTAS_SECTOR = 2, T_HORIZONTE = 22;
const PTS = {
  planeta: 1000, honda: 250, letra: 1000, letraYa: 250, nave: 10000, estrella: 2500, banco: 10000,
  molinete: 200, anillo: 10000, captura: 15000, supernova: 30000, calle: 1000, fuga: 2500, tiro: 10000, horizonte: 75000,
};
const LETRAS = ['N', 'A', 'V', 'E'];
const P_LETRA = [0.912, 0.765, 0.625, 0.485], P_MARGEN = 0.045;   // fuerza que lleva a cada letra (y cuánto se puede fallar)

/**
 * Del indicador de fuerza a la velocidad de salida (px/s), por tramos: [fuerza, velocidad, …]. Con menos del 30 % la bola
 * no sale del carril; de ahí en adelante, cuanto más se tira, más a la izquierda cae: E, V, A, N. Los tramos casi llanos
 * son la ventana de cada letra, unos 90 ms para soltar a tiempo.
 */
const TIRO = [0, 338.0, 0.3, 399.7, 0.42, 417.7, 0.44, 419.0, 0.53, 422.4, 0.58, 428.0, 0.67, 431.6, 0.72, 445.4, 0.81, 451.1, 0.87, 473.9, 0.955, 476.2, 1, 486.7];
function fuerzaLanzador(p) {
  let i = 2;
  while (i < TIRO.length - 2 && p > TIRO[i]) i += 2;
  return TIRO[i - 1] + (TIRO[i + 1] - TIRO[i - 1]) * (p - TIRO[i - 2]) / (TIRO[i] - TIRO[i - 2]);
}

/** 1234567 → '1.234.567' */
function miles(n) {
  let s = String(Math.max(0, Math.floor(n))), r = '';
  while (s.length > 3) { r = '.' + s.slice(-3) + r; s = s.slice(0, -3); }
  return s + r;
}

/** Ruido determinista para adornos (no gasta el azar de la partida). */
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export default {
  id: 'flipper',
  titulo: 'Horizonte de Sucesos',
  subtitulo: 'Pinball junto al agujero negro',
  descripcion: 'Pinball espacial: enciende N-A-V-E, derriba las estrellas, gira el anillo y atrévete con el agujero negro que curva la bola.',
  color: '#ff6ad5',
  colores: ['#ff6ad5', '#7fd6ff'],
  ancho: 240,
  alto: 320,
  mando: { direcciones: 'horizontal', botones: { a: 'Lanzar', b: 'Empujón' } },
  instrucciones: [
    '◀ ▶ mueven las palas',
    'Mantén A y suelta para lanzar',
    'B empuja la mesa; si abusas, TILT',
  ],
  records: [2500000, 1500000, 900000, 500000, 300000],

  // La mesa, el disco del agujero y el fondo del título se calculan una sola vez: cada `yield` es un sitio donde se puede parar
  *crear(api) {
    const { ancho, alto } = api;
    const C = api.PALETA, az = api.azar, son = api.sonido, limitar = api.limitar, rgba = api.rgba;
    const E = Math.max(1, Math.round((api.pantalla && api.pantalla.escala) || 2));
    const mesa = crearMesa();
    const palas = crearPalas();
    const bolas = [nuevaBola(), nuevaBola(), nuevaBola(), nuevaBola()];
    const parts = api.crearParticulas(260);

    /* ============================================================ estado de la partida */

    let bolaN = 1, fase = 'juego', tFase = 0, finEnviado = false;
    let acum = 0, potencia = 0, tirando = false, tEspera = 0;
    let tSalva = 0, tilt = false;
    let letras = 0, multi = 1, tiroCarril = -1;
    let estrellas = 0, tReponer = 0;
    let multibolaLista = false, enMultibola = false, supernova = false, tHorizonte = 0;
    let masa = 1, capturas = 0, sectores = 0, golpesPlanetas = 0, anillos = 0, vueltas = 0;
    let bono = 0, bonoTotal = 0, bonoDado = 0, tSuelta = 0, enJuego = false;
    const empujones = [-9, -9, -9];
    let tarea = 0, tTarea = 0, tRep = 0, faseDisco = 0, faseBomb = 0, anilloLuz = 0;
    let marcador = 0, tPuntos = '0', tMulti = '×1', tBolaN = 'BOLA 1', tRecord = '';
    let tMesa = 0, vaivenX = 0, vaivenY = 0, vaivenVX = 0, vaivenVY = 0;

    const molinete = { ang: 0, w: 0, resto: 0 };
    const planetaLuz = new Float32Array(3), hondaLuz = new Float32Array(2), letraLuz = new Float32Array(4), estrellaCae = new Float32Array(3), calleLuz = new Float32Array(4);
    const flot = [];
    for (let i = 0; i < 10; i++) flot.push({ v: false, s: '', x: 0, y: 0, t: 0, d: 1, c: C.blanco });
    const msj = { a: '', b: '', t: 0, d: 0, c: C.ambar, prio: 0 };
    const cola = { a: '', b: '', d: 0, c: C.ambar, prio: -1 };

    const factor = () => (tHorizonte > 0 ? 3 : enMultibola ? 2 : 1);
    const pan = x => limitar((x - EJE) / 160, -0.6, 0.6);
    /** El agujero espera algo: traga aunque la bola llegue rápida. */
    const hambre = () => multibolaLista || sectores === 15 || (enMultibola && supernova);
    function avivar() { if (enMultibola && !supernova) { supernova = true; decir('SUPERNOVA', 'OTRA VEZ LISTA', 1.3, C.blanco, 2); } }
    const tragada = b => b.viva && b.captura;
    const vivas = () => { let n = 0; for (const b of bolas) if (b.viva) n++; return n; };

    function puntuar(n, x, y, color) {
      if (tilt) return 0;
      const p = n * factor();
      api.sumar(p);
      if (x !== undefined) flotante('+' + miles(p), x, y, color);
      return p;
    }
    function flotante(s, x, y, color = C.blanco) {
      let q = flot[0];
      for (const f of flot) { if (!f.v) { q = f; break; } if (f.t > q.t) q = f; }
      const w = s.length * 3.2 + 2;
      q.s = s; q.x = limitar(x, IZQ + w, MURO - w); q.y = y; q.t = 0; q.d = 0.9; q.c = color;
      q.v = api.relevar(q, flot.filter(f => f.v), 8);
    }
    /** Mensaje en la matriz de puntos: dos líneas de 16 caracteres como mucho. */
    function decir(a, b = '', d = 1.6, c = C.ambar, prio = 1) {
      if (msj.t < msj.d && msj.prio > prio) {
        if (prio >= 2 && prio >= cola.prio) { cola.a = a; cola.b = b; cola.d = d; cola.c = c; cola.prio = prio; }
        return;
      }
      msj.a = a; msj.b = b; msj.t = 0; msj.d = d; msj.c = c; msj.prio = prio;
    }

    /* ============================================================ bolas */

    function ponerEnLanzador(auto) {
      const b = bolas.find(q => !q.viva);
      if (!b) return null;
      b.viva = true; b.x = CARRIL_X; b.y = 268; b.vx = 0; b.vy = 0;
      b.carril = true; b.lista = false; b.auto = auto ? 0.75 : 0;
      b.captura = false; b.extra = 0; b.inmune = 0; b.quieta = 0; b.ancla = 0; b.tAnillo = 0;
      b.estrenada = false; b.rastroN = 0;
      return b;
    }

    function empezarBola() {
      fase = 'juego'; tFase = 0; tilt = false; tSalva = 0; tEspera = 0;
      potencia = 0; tirando = false; enJuego = false; bono = 0; anillos = 0; enMultibola = false; tHorizonte = 0;
      empujones.fill(-9);
      tiroCarril = az.entero(0, 3);
      ponerEnLanzador(false);
      decir(bolaN === BOLAS ? 'ÚLTIMA BOLA' : 'BOLA ' + bolaN, 'APUNTA A LA ' + LETRAS[tiroCarril], 1.6, C.lila, 2);
      tBolaN = 'BOLA ' + bolaN;
      son.tono({ f: 392, f2: 587, dur: 0.18, tipo: 'sine', vol: 0.05 });
    }

    function lanzar(b, p) {
      b.vy = -fuerzaLanzador(p); b.vx = 0; b.lista = false; b.auto = 0;
      tEspera = 0;
      son.ruido({ dur: 0.22, vol: 0.06, filtro: 500, filtro2: 2600, tipo: 'bandpass', q: 0.9, pan: 0.5 });
      son.tono({ f: 130, f2: 260 + 260 * p, dur: 0.16, tipo: 'triangle', vol: 0.07, pan: 0.5 });
      parts.emitir(b.x, CARRIL_Y, { n: 8, vel: 60, angulo: -Math.PI / 2, apertura: 1, vida: 0.35, color: C.ambar, tam: 1.5, azar: az });
    }

    function capturar(b) {
      capturas++;
      b.captura = true; b.tCap = 0; b.dCap = enMultibola ? 1 : 1.5; b.extra = 0;
      const dx = b.x - AGX, dy = b.y - AGY;
      b.rad = Math.hypot(dx, dy); b.ang = Math.atan2(dy, dx);
      const premioHorizonte = sectores === 15 && tHorizonte <= 0;
      let p;
      if (enMultibola && supernova) {
        supernova = false;
        p = puntuar(PTS.supernova, AGX, AGY - 26, C.blanco);
        decir('¡SUPERNOVA!', '+' + miles(p), 1.8, C.blanco, 3);
        api.destello(C.rosa, 0.18);
      } else {
        p = puntuar(PTS.captura + 2500 * Math.min(4, capturas - 1), AGX, AGY - 26, C.rosa);
        decir('¡ESPAGUETIZADA!', '+' + miles(p), 1.6, C.rosa, 2);
      }
      bono += 5000;
      if (premioHorizonte) { b.extra = 2; b.dCap = 2.2; }
      else if (multibolaLista) { b.extra = 1; }
      masa = Math.min(1.35, masa + 0.035);
      son.tono({ f: 620, f2: 55, dur: 1.2, tipo: 'sine', vol: 0.11 });
      son.tono({ f: 930, f2: 80, dur: 1.1, tipo: 'triangle', vol: 0.03, retardo: 0.05 });
      parts.emitir(AGX, AGY, { n: 18, vel: 70, vida: 0.6, colores: [C.rosa, C.violeta, C.blanco], tam: 1.6, friccion: 2, azar: az });
    }

    function escupir(b) {
      const lado = az.signo(), an = lado * az.entre(11, 30) * GRADO, v = az.entre(190, 235);
      b.captura = false; b.inmune = 0.7; b.rastroN = 0;
      b.x = AGX + Math.sin(an) * 10; b.y = AGY + Math.cos(an) * 10;
      b.vx = Math.sin(an) * v; b.vy = Math.cos(an) * v;
      tSuelta = 0.45;
      api.temblor(2, 0.2);
      parts.emitir(b.x, b.y, { n: 16, vel: 110, angulo: Math.PI / 2 - an, apertura: 0.9, vida: 0.5, colores: [C.rosa, C.ambar, C.blanco], tam: 1.8, azar: az });
      son.tono({ f: 90, f2: 340, dur: 0.16, tipo: 'triangle', vol: 0.1 });
      son.ruido({ dur: 0.16, vol: 0.05, filtro: 900 });
      const extra = b.extra; b.extra = 0;
      if (extra === 2) { empezarHorizonte(); otraBola(1); } else if (extra === 1) { empezarMultibola(); otraBola(0); } else if (extra === -1) otraBola(0);
    }

    /** El agujero suelta otra bola enseguida (y, si `mas`, una tercera detrás). */
    function otraBola(mas) {
      const c = bolas.find(q => !q.viva);
      if (!c) return;
      c.viva = true; c.captura = true; c.tCap = 0; c.dCap = 0.6; c.extra = mas ? -1 : 0;
      c.x = AGX; c.y = AGY; c.vx = c.vy = 0; c.rad = 2; c.ang = 0;
      c.carril = c.lista = false; c.estrenada = true;
      c.auto = c.inmune = c.quieta = c.ancla = c.tAnillo = c.rastroN = 0;
    }

    function empezarMultibola() {
      multibolaLista = false; enMultibola = true; supernova = true;
      tSalva = Math.max(tSalva, 8);
      if (tReponer <= 0) tReponer = 1.2;
      decir('¡MULTIBOLA!', 'TODO VALE ×2', 2.2, C.ambar, 4);
      son.arpegio([60, 64, 67, 72, 76, 79], { paso: 0.07, dur: 0.16, tipo: 'triangle', vol: 0.07 });
      ola(AGX, AGY);
    }

    function empezarHorizonte() {
      sectores = 0; golpesPlanetas = 0; vueltas = 0;
      puntuar(PTS.horizonte, AGX, AGY + 30, C.ambar);
      tHorizonte = T_HORIZONTE;
      multibolaLista = false; enMultibola = true; supernova = true;
      tSalva = T_HORIZONTE;
      if (estrellas && tReponer <= 0) tReponer = 1.2;
      decir('HORIZONTE', 'DE SUCESOS · ×3', 3, C.blanco, 5);
      api.destello(C.violeta, 0.24);
      son.arpegio([48, 55, 60, 64, 67, 72, 76, 79, 84], { paso: 0.08, dur: 0.22, tipo: 'triangle', vol: 0.07 });
      ola(AGX, AGY);
    }

    function perder(b) {
      b.viva = false;
      const quedan = vivas();
      if (tSalva > 0) {
        tilt = false; empujones.fill(-9); if (msj.prio === 9) msj.t = msj.d;
        ponerEnLanzador(true);
        decir('¡SALVADA!', 'LA BOLA VUELVE', 1.6, C.verde, 3);
        son.arpegio([67, 72, 79], { paso: 0.07, dur: 0.14, tipo: 'triangle', vol: 0.07 });
        return;
      }
      son.tono({ f: 300, f2: 90, dur: 0.5, tipo: 'sine', vol: 0.07 });
      if (quedan === 1 && enMultibola && tHorizonte <= 0) { enMultibola = false; decir('FIN MULTIBOLA', '', 1.2, C.lila, 1); }
      if (quedan === 0) finBola();
    }

    function finBola() {
      enMultibola = false; tHorizonte = 0; tSalva = 0; tirando = false; potencia = 0;
      fase = 'bono'; tFase = 0; bonoDado = 0;
      bonoTotal = tilt ? 0 : Math.min(BONO_MAX, bono) * multi;
      msj.t = msj.d = 0; cola.prio = -1;
    }

    function sector(k, nombre, color) {
      if (sectores & (1 << k) || tHorizonte > 0) return;
      sectores |= 1 << k;
      if (sectores === 15) decir('¡AL HORIZONTE!', 'ENTRA EN EL AGUJERO', 2.6, C.blanco, 3);
      else decir('SECTOR ' + nombre, 'ENCENDIDO', 1.5, color, 2);
      son.arpegio([72, 79, 84], { paso: 0.08, dur: 0.16, tipo: 'sine', vol: 0.06 });
    }

    /* ============================================================ sucesos de la mesa */

    let olaT = 9, olaX = 0, olaY = 0;
    function ola(x, y) { olaT = 0; olaX = x; olaY = y; }

    function suceso(tipo, id, b, v) {
      switch (tipo) {
        case EV_PLANETA: {
          const P = PLANETAS[id];
          planetaLuz[id] = 1;
          if (tilt) return;
          // un poco de azar para que la bola no repita el mismo camino
          const an = az.entre(-7, 7) * GRADO, c = Math.cos(an), s = Math.sin(an), vx = b.vx;
          b.vx = vx * c - b.vy * s; b.vy = vx * s + b.vy * c;
          puntuar(PTS.planeta, P.x, P.y - 14, COL_PLANETA[id]);
          bono += 250; golpesPlanetas++;
          if (golpesPlanetas === GOLPES_SECTOR) sector(3, 'ROSA', C.rosa);
          const nx = (b.x - P.x) / 14, ny = (b.y - P.y) / 14;
          parts.emitir(P.x + nx * 10, P.y + ny * 10, { n: 7, vel: 80, angulo: Math.atan2(ny, nx), apertura: 1.6, vida: 0.35, color: COL_PLANETA[id], tam: 1.6, azar: az });
          const f = [262, 330, 392][id];
          son.tono({ f, f2: f * 0.5, dur: 0.14, tipo: 'triangle', vol: 0.085, pan: pan(P.x) });
          son.tono({ f: f * 2, dur: 0.07, tipo: 'sine', vol: 0.04, pan: pan(P.x) });
          break;
        }
        case EV_HONDA:
          hondaLuz[id] = 1;
          puntuar(PTS.honda);
          son.tono({ f: 190, f2: 330, dur: 0.07, tipo: 'triangle', vol: 0.06, pan: id ? 0.4 : -0.4 });
          parts.emitir(b.x + (id ? 4 : -4), b.y + 2, { n: 5, vel: 60, angulo: id ? Math.PI : 0, apertura: 1.8, vida: 0.25, color: C.rosa, tam: 1.4, azar: az });
          break;
        case EV_ESTRELLA:
          abatir(id);
          break;
        case EV_PALA:
          if (v > 60) son.tono({ f: 150, f2: 110, dur: 0.04, tipo: 'sine', vol: Math.min(0.05, v * 0.0002), pan: id ? 0.25 : -0.25 });
          break;
        default:
          if (v > 90) son.ruido({ dur: 0.03, vol: Math.min(0.03, v * 0.00008), filtro: 1400, tipo: 'bandpass', pan: pan(b.x) });
      }
    }

    function abatir(k) {
      if (!mesa.estrellaArriba(k)) return;
      mesa.ponerEstrella(k, false);
      if (tilt) return;
      estrellas |= 1 << k; estrellaCae[k] = 1;
      const y = EST_Y[k] + EST_L / 2;
      puntuar(PTS.estrella, 44, y - 6, C.ambar);
      bono += 1000;
      parts.emitir(EST_X, y, { n: 10, vel: 70, angulo: 0, apertura: 2.4, vida: 0.45, colores: [C.ambar, C.blanco], tam: 1.6, gravedad: 60, azar: az });
      const cuantas = (estrellas & 1) + (estrellas >> 1 & 1) + (estrellas >> 2 & 1);
      son.tono({ f: [523, 659, 784][cuantas - 1], dur: 0.12, tipo: 'triangle', vol: 0.07, pan: -0.4 });
      if (estrellas === 7) {
        puntuar(PTS.banco, 48, 150, C.ambar);
        son.arpegio([72, 76, 79, 84], { paso: 0.06, dur: 0.14, tipo: 'triangle', vol: 0.06, retardo: 0.1 });
        if (!multibolaLista && vivas() < 3) { multibolaLista = true; decir('MULTIBOLA LISTA', '¡AL AGUJERO!', 2.2, C.ambar, 3); }
        else { decir('¡ESTRELLAS!', '+' + miles(PTS.banco * factor()), 1.6, C.ambar, 2); tReponer = 1.2; }
        sector(1, 'ÁMBAR', C.ambar);
        ola(EST_X, 160);
      } else decir('ESTRELLAS ' + cuantas + '/3', '', 1, C.ambar, 1);
    }

    function letra(i, b) {
      if (tilt) return;
      letraLuz[i] = 1;
      if (tiroCarril >= 0) {
        if (i === tiroCarril) {
          puntuar(PTS.tiro, CARRILES[i], 44, C.verde);
          decir('¡TIRO PERFECTO!', '+' + miles(PTS.tiro * factor()), 1.8, C.verde, 3);
          son.arpegio([76, 83, 88], { paso: 0.06, dur: 0.14, tipo: 'sine', vol: 0.06 });
        }
        tiroCarril = -1;
      }
      if (letras & (1 << i)) { puntuar(PTS.letraYa); son.tono({ f: 880, dur: 0.06, tipo: 'sine', vol: 0.04 }); return; }
      letras |= 1 << i; bono += 1000;
      puntuar(PTS.letra, CARRILES[i], 68, C.lila);
      son.tono({ f: [659, 698, 784, 880][i], dur: 0.16, tipo: 'sine', vol: 0.07 });
      if (letras === 15) {
        letras = 0; letraLuz.fill(1.6);
        multi = Math.min(5, multi + 1); tMulti = '×' + multi;
        puntuar(PTS.nave * multi, EJE, 44, C.ambar);
        decir('¡N-A-V-E!', 'BONUS ×' + multi, 2, C.lila, 3);
        son.arpegio([64, 67, 71, 76, 79], { paso: 0.07, dur: 0.18, tipo: 'triangle', vol: 0.07 });
        son.tono({ f: 1318, dur: 0.3, tipo: 'sine', vol: 0.03, retardo: 0.4 });
        sector(0, 'LILA', C.lila);
        ola(EJE, 57);
      }
    }

    function vueltaAnillo(b) {
      b.tAnillo = 0; anillos++; bono += 3000; anilloLuz = 1.2;
      const p = puntuar(PTS.anillo + 5000 * Math.min(4, anillos - 1), 186, 44, C.cian);
      decir('¡ANILLO!', '+' + miles(p), 1.4, C.cian, 2);
      son.arpegio([67, 71, 74, 79], { paso: 0.05, dur: 0.14, tipo: 'triangle', vol: 0.06 });
      if (++vueltas === VUELTAS_SECTOR) sector(2, 'CIAN', C.cian);
      avivar();
    }

    function empujar() {
      if (tilt || fase !== 'juego') return;
      let hay = false;
      for (const b of bolas) if (b.viva && !b.captura && !b.carril) hay = true;
      if (!hay) return;
      empujones.shift(); empujones.push(tMesa);
      // de lado, hacia el centro; si la bola ya va por el centro, hacia la pala más cercana
      let ref = null;
      for (const b of bolas) if (b.viva && !b.captura && !b.carril && (!ref || b.y > ref.y)) ref = b;
      const dx = ref.x - EJE, dir = Math.abs(dx) > 16 ? -Math.sign(dx) : (dx + ref.vx * 0.1 >= 0 ? 1 : -1);
      for (const b of bolas) {
        if (!b.viva || b.captura || b.carril) continue;
        b.vx += dir * az.entre(55, 75); b.vy -= az.entre(55, 80);
        b.quieta = 0;
      }
      vaivenVX = dir * 70; vaivenVY = -60;
      son.ruido({ dur: 0.12, vol: 0.09, filtro: 260 });
      son.tono({ f: 85, f2: 55, dur: 0.14, tipo: 'sine', vol: 0.1 });
      const seguidos = empujones.filter(t => tMesa - t < 5).length;
      if (seguidos >= 3) {
        tilt = true; enMultibola = false; tHorizonte = 0;
        palas[0].sube = palas[1].sube = false;
        for (const b of bolas) if (b.captura) { b.extra = 0; }
        decir('TILT', 'SIN BONUS', 30, C.rojo, 9);
        api.temblor(4, 0.4);
        son.tono({ f: 110, f2: 70, dur: 0.7, tipo: 'sawtooth', vol: 0.06 });
      } else if (seguidos === 2) {
        decir('¡CUIDADO!', 'UNO MÁS Y TILT', 1.4, C.rojo, 4);
        son.tono({ f: 220, dur: 0.12, tipo: 'square', vol: 0.03 }); son.tono({ f: 220, dur: 0.12, tipo: 'square', vol: 0.03, retardo: 0.18 });
      }
    }

    /* ============================================================ paso de física */

    function pasoFisico(h) {
      for (const f of palas) moverPala(f, h);
      for (const b of bolas) {
        if (!b.viva || b.captura) continue;
        const px = b.x, py = b.y;
        mesa.avanzar(b, palas, h, tilt ? 0 : masa, suceso);   // con TILT, el agujero se apaga
        if (b.inmune > 0) b.inmune -= h;
        if (b.tAnillo > 0) b.tAnillo -= h;
        if (b.carril) {
          const suelo = CARRIL_Y + potencia * 13 - R;
          b.lista = false;
          if (b.y > suelo) {
            b.y = suelo;
            if (b.vy > 40) b.vy *= -0.25; else if (b.vy > 0) b.vy = 0;
          }
          if (b.y > suelo - 1.5 && Math.abs(b.vy) < 30) b.lista = true;
          if ((b.x - MURO) * -14 + (b.y - 97) * -15.75 > (R + 1.2) * 21.07) {
            b.carril = false;
            if (!b.estrenada) { b.estrenada = true; if (!enJuego) { enJuego = true; tSalva = bolaN === 1 ? 14 : 10; } }
          }
          continue;
        }
        sensores(b, px, py);
        if (!tilt && b.inmune <= 0) {
          const dx = b.x - AGX, dy = b.y - AGY;
          if (dx * dx + dy * dy < AG_CAP * AG_CAP) {
            const v2 = b.vx * b.vx + b.vy * b.vy;
            const tope = hambre() ? V_CAPTURA_LISTA : V_CAPTURA;
            if (v2 < tope * tope) { capturar(b); continue; }
          }
        }
        if (b.y > FONDO) perder(b);
      }
      // bola contra bola
      for (let i = 0; i < bolas.length; i++) for (let j = i + 1; j < bolas.length; j++) {
        const a = bolas[i], b = bolas[j];
        if (!a.viva || !b.viva || a.captura || b.captura) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d2 = dx * dx + dy * dy;
        if (d2 >= 4 * R * R || d2 === 0) continue;
        const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, p = R - d / 2;
        a.x -= nx * p; a.y -= ny * p; b.x += nx * p; b.y += ny * p;
        const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (vn < 0) {
          const q = vn * 0.95; a.vx += nx * q; a.vy += ny * q; b.vx -= nx * q; b.vy -= ny * q;
          if (vn < -40) son.tono({ f: 1500, dur: 0.03, tipo: 'sine', vol: 0.03 });
        }
      }
      // molinete
      if (molinete.w) {
        molinete.ang += molinete.w * h; molinete.resto += Math.abs(molinete.w) * h;
        molinete.w *= 1 - 1.1 * h;
        if (molinete.resto >= Math.PI) {
          molinete.resto -= Math.PI;
          puntuar(PTS.molinete);
          son.tono({ f: 1180, dur: 0.02, tipo: 'triangle', vol: 0.03, pan: 0.45 });
        }
        if (Math.abs(molinete.w) < 1.2) molinete.w = 0;
      }
    }

    function sensores(b, px, py) {
      // carriles N-A-V-E
      if ((py < CARRIL_LY) !== (b.y < CARRIL_LY) && b.x > GUIAS[0] && b.x < GUIAS[4]) letra(Math.min(3, Math.floor((b.x - GUIAS[0]) / 17)), b);
      // molinete
      if ((py < MOL_Y) !== (b.y < MOL_Y) && b.x > AN_X) {
        molinete.w = limitar(molinete.w - b.vy * 0.16, -70, 70);
        b.vx *= 0.97; b.vy *= 0.97;
        if (b.vy < 0) b.tAnillo = 2.5;
      }
      if (b.tAnillo > 0 && b.x < 168 && b.y < 64) vueltaAnillo(b);
      // calles de abajo
      if (py < 238 && b.y >= 238) {
        calleLuz[b.x < 25 ? 0 : b.x < 60 ? 1 : b.x < 199 ? 2 : 3] = b.x < 42 || b.x > 182 ? 1.4 : 0;
        if (b.x < 25) { puntuar(PTS.fuga, 24, 216, C.gris); son.tono({ f: 240, f2: 160, dur: 0.2, tipo: 'sine', vol: 0.05, pan: -0.5 }); }
        else if (b.x < 42) { puntuar(PTS.calle); son.tono({ f: 740, dur: 0.08, tipo: 'sine', vol: 0.045, pan: -0.4 }); }
        else if (b.x > 199) { puntuar(PTS.fuga, 200, 216, C.gris); son.tono({ f: 240, f2: 160, dur: 0.2, tipo: 'sine', vol: 0.05, pan: 0.5 }); }
        else if (b.x > 182) { puntuar(PTS.calle); son.tono({ f: 740, dur: 0.08, tipo: 'sine', vol: 0.045, pan: 0.4 }); }
      }
    }

    /** Si una bola se queda en equilibrio sobre un poste (o temblando en un sitio), un toquecito. La que sujeta el jugador con la pala, ni tocarla. */
    function vigilar(b, dt) {
      if (b.y > 236 && palas[b.x < EJE ? 0 : 1].sube) { b.quieta = 0; b.ancla = 0; b.ax = b.x; b.ay = b.y; return; }
      if (b.vx * b.vx + b.vy * b.vy < 80) b.quieta += dt; else b.quieta = 0;
      if (Math.hypot(b.x - b.ax, b.y - b.ay) > 13) { b.ax = b.x; b.ay = b.y; b.ancla = 0; } else b.ancla += dt;
      if (b.quieta > 0.6) { b.quieta = 0; b.vx += az.signo() * az.entre(24, 40); liberadas++; }
      else if (b.ancla > 4) {
        b.ancla = 0;
        const an = az.entre(-2.4, -0.7);
        b.vx += Math.cos(an) * 120; b.vy += Math.sin(an) * 120;
        liberadas++;
      }
    }
    let liberadas = 0;

    /* ============================================================ piloto automático */

    const Q = { left: false, right: false, up: false, down: false, a: false, b: false };
    const PB = nuevaBola(), PP = crearPalas();
    const vista = { tocada: false, valor: 0, fuera: false };
    const pil = { p: 0.7, listo: 0, sostiene: [0, 0], espera: [-1, -1], descanso: 0, rota: 0 };

    /** Prueba en silencio: ¿qué pasa si la pala `lado` sube dentro de `espera` s? (lado -1: no hacer nada) */
    function predecir(b, lado, espera, hasta) {
      const h = 1 / 240;
      PB.x = b.x; PB.y = b.y; PB.vx = b.vx; PB.vy = b.vy; PB.inmune = b.inmune; PB.carril = false;
      for (let k = 0; k < 2; k++) { const f = PP[k], o = palas[k]; f.a = o.a; f.w = o.w; f.sube = o.sube; f.c = o.c; f.s = o.s; }
      let tocada = false, valor = 0, techo = PB.y, t = 0;
      const ev = (tipo, id, q, v) => {
        if (tipo === EV_PALA) { if (id === lado && t >= espera && v > 60) tocada = true; }
        else if (tipo === EV_ESTRELLA) valor += multibolaLista ? 3 : 9;
        else if (tipo === EV_PLANETA) valor += 1.5;
      };
      while (t < hasta) {
        if (lado >= 0) PP[lado].sube = t >= espera && t < espera + 0.16;
        moverPala(PP[0], h); moverPala(PP[1], h);
        const py = PB.y;
        mesa.avanzar(PB, PP, h, masa, ev);
        t += h;
        if (PB.y < techo) techo = PB.y;
        if (PB.y > 300) { valor -= PB.x < 60 || PB.x > 164 ? 14 : 20; vista.fuera = true; vista.tocada = tocada; vista.valor = valor; return vista; }
        if (tocada) {
          const dx = PB.x - AGX, dy = PB.y - AGY;
          if (dx * dx + dy * dy < AG_CAP * AG_CAP) {
            const v = Math.hypot(PB.vx, PB.vy), lista = hambre();
            if (v < (lista ? V_CAPTURA_LISTA : V_CAPTURA)) { valor += lista ? 26 : 7; break; }
          }
          if (py > MOL_Y && PB.y <= MOL_Y && PB.x > AN_X) { valor += sectores & 4 ? 8 : 12; break; }
          if (py > CARRIL_LY && PB.y <= CARRIL_LY && PB.x > GUIAS[0] && PB.x < GUIAS[4]) { valor += 5; break; }
          if (PB.vy > 0 && PB.y > 236) break;
        }
      }
      vista.fuera = false; vista.tocada = tocada;
      vista.valor = valor + (240 - techo) / 45;
      return vista;
    }

    // de vez en cuando el piloto se despista (sostiene < 0), y con varias bolas, más
    const DESPISTE = 0.2, DESPISTE_MULTI = 0.38, DESPISTE_DEMO = 0.03;
    const DEMORAS = [0, 1 / 60, 2 / 60, 4 / 60, 7 / 60, 11 / 60];
    function piloto(dt) {
      Q.left = Q.right = Q.up = Q.down = Q.a = Q.b = false;
      if (fase !== 'juego') return Q;
      for (let k = 0; k < 2; k++) pil.sostiene[k] = pil.sostiene[k] > 0 ? Math.max(0, pil.sostiene[k] - dt) : Math.min(0, pil.sostiene[k] + dt);
      pil.descanso -= dt; pil.rota -= dt;
      // lanzador
      let enLanzador = null;
      for (const b of bolas) if (b.viva && b.carril && b.lista && !b.auto) enLanzador = b;
      if (enLanzador) {
        if (potencia === 0) pil.p = limitar((tiroCarril < 0 ? 0.7 : P_LETRA[tiroCarril]) + az.entre(-1, 1) * az.entre(0, 0.16), 0.4, 0.98);
        pil.listo += dt;
        if (pil.listo > 0.35) {
          if (potencia < pil.p) Q.a = true;
          else { Q.a = false; pil.listo = -1; }
        }
      }
      // palas: para cada bola que llega, probar varios instantes y quedarse con el mejor
      for (const b of bolas) {
        if (!b.viva || b.captura || b.carril) continue;
        if (b.y < 58 && b.y > 26 && pil.rota <= 0 && b.vy > 0 && b.x > GUIAS[0] && b.x < GUIAS[4]) {
          const i = Math.min(3, Math.floor((b.x - GUIAS[0]) / 17));
          if (letras & (1 << i)) { pil.rota = 0.3; if (az() < 0.6) pil.sostiene[az() < 0.5 ? 0 : 1] = 0.07; }
        }
        if (b.y < 228 || b.y > 296 || b.vy < -60) continue;
        const lado = b.x < EJE ? 0 : 1;
        if (pil.sostiene[lado] || pil.espera[lado] >= 0) continue;
        if (palas[lado].a < A_REPOSO - 0.05) continue;
        let mejor = -1e9, cual = -1;
        for (let k = 0; k < DEMORAS.length; k++) {
          const r = predecir(b, lado, DEMORAS[k], 0.95);
          if (r.tocada && r.valor > mejor + (k ? 0.6 : 0)) { mejor = r.valor; cual = k; }
        }
        if (cual === 0) {
          const e = az();
          if (e < (api.demo ? DESPISTE_DEMO : enMultibola ? DESPISTE_MULTI : DESPISTE)) pil.sostiene[lado] = -0.4;
          else pil.espera[lado] = e < 0.45 ? 0 : e < 0.74 ? 1 : e < 0.9 ? 2 : 3;
        } else if (cual < 0 && b.y > 200 && pil.descanso <= 0) {
          const r = predecir(b, -1, 0, 0.5);
          if (r.fuera) { pil.descanso = 4; if (az() < 0.4) Q.b = true; }
        }
      }
      for (let k = 0; k < 2; k++) {
        if (pil.espera[k] >= 0 && pil.espera[k]-- === 0) pil.sostiene[k] = 0.17;
        if (pil.sostiene[k] > 0) { if (k) Q.right = true; else Q.left = true; }
      }
      return Q;
    }

    /* ============================================================ lienzos precalculados (una sola vez) */

    const COL_PLANETA = [C.rosa, C.cian, C.ambar];
    const COL_SECTOR = [C.lila, C.ambar, C.cian, C.rosa];   // N-A-V-E, estrellas, anillo, planetas

    function lienzo(w, h, una = true) {
      const c = document.createElement('canvas');
      c.width = Math.ceil(w * E); c.height = Math.ceil(h * E);
      const x = c.getContext('2d', { willReadFrequently: una });   // se pinta una vez: con el procesador, Chrome no prepara programas para ello
      x.setTransform(E, 0, 0, E, 0, 0);
      x.imageSmoothingEnabled = false;
      return [c, x];
    }
    /** Aclara (k > 1, hacia blanco) u oscurece (k < 1, hacia la noche) un color. */
    function tono(hex, k) {
      const n = parseInt(hex.slice(1), 16);
      let r = n >> 16 & 255, v = n >> 8 & 255, b = n & 255;
      if (k >= 1) { const u = Math.min(1, k - 1); r += (255 - r) * u; v += (255 - v) * u; b += (255 - b) * u; }
      else { r = 14 + (r - 14) * k; v = 9 + (v - 9) * k; b = 32 + (b - 32) * k; }
      return `rgb(${r | 0},${v | 0},${b | 0})`;
    }
    const linea = (c, p) => { c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); };
    /** Tubo de neón: halo ancho, halo corto, color y filamento claro. */
    function neon(c, pinta, color, w = 2, k = 1) {
      c.lineCap = 'round'; c.lineJoin = 'round';
      const capa = (ww, est) => { c.lineWidth = ww; c.strokeStyle = est; c.beginPath(); pinta(c); c.stroke(); };
      capa(w + 11, rgba(color, 0.05 * k)); capa(w + 7, rgba(color, 0.08 * k)); capa(w + 4, rgba(color, 0.14 * k)); capa(w + 1.6, rgba(color, 0.3 * k));
      capa(w, rgba(color, k)); capa(w * 0.4, `rgba(255,255,255,${0.7 * k})`);
    }
    function estrella5(c, x, y, r) {
      c.beginPath();
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.46 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
      c.closePath();
    }
    // letras de los insertos: propias, para no depender de que la fuente ya haya cargado
    const GLIFOS = {
      N: '1000111001101011001110001', A: '0111010001111111000110001', V: '1000110001100010101000100', E: '1111110000111001000011111',
      S: '0111110000011100000111110', L: '1000010000100001000011111', '×': '0000001010001000101000000',
      2: '1111000001011101000011111', 3: '1111000001011100000111110', 4: '1001010010111110001000010', 5: '1111110000111100000111110',
    };
    function glifo(c, ch, x, y, k) {
      const q = GLIFOS[ch];
      for (let i = 0; i < 25; i++) if (q[i] === '1') c.fillRect(x + (i % 5) * k, y + Math.floor(i / 5) * k, k, k);
    }

    /* ---------- luces de la mesa: cada inserto tiene su dibujo apagado (en la mesa) y encendido (aparte) */
    const luz = [];
    /** forma(c, encendida) pinta con el origen en el centro del inserto. */
    function inserto(x, y, medio, color, forma) {
      const L = { x, y, medio, color, forma, c: null };
      const [c, x2] = lienzo(medio * 2, medio * 2);
      x2.translate(medio, medio);
      const gr = x2.createRadialGradient(0, 0, 0, 0, 0, medio);
      gr.addColorStop(0, rgba(color, 0.5)); gr.addColorStop(0.45, rgba(color, 0.2)); gr.addColorStop(1, rgba(color, 0));
      x2.fillStyle = gr; x2.fillRect(-medio, -medio, medio * 2, medio * 2);
      forma(x2, true);
      L.c = c;
      return luz.push(L) - 1;
    }
    const pintaGlifos = (texto, k, color) => (c, on) => {
      c.fillStyle = on ? '#ffffff' : tono(color, 0.62);
      const w = texto.length * 5 * k + (texto.length - 1) * k;
      for (let i = 0; i < texto.length; i++) glifo(c, texto[i], -w / 2 + i * 6 * k, -2.5 * k, k);
    };
    const flecha = (ang, color, s = 1) => (c, on) => {
      c.save(); c.rotate(ang); c.scale(s, s);
      c.beginPath(); c.moveTo(7, 0); c.lineTo(-1, -5.5); c.lineTo(0.6, -2); c.lineTo(-6.5, -2); c.lineTo(-6.5, 2); c.lineTo(0.6, 2); c.lineTo(-1, 5.5); c.closePath();
      c.fillStyle = on ? tono(color, 1.35) : tono(color, 0.2); c.fill();
      c.strokeStyle = on ? '#ffffff' : tono(color, 0.5); c.lineWidth = 0.8; c.stroke();
      c.restore();
    };
    const galon = color => (c, on) => {
      c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(-4.5, 2.5); c.lineTo(0, -2); c.lineTo(4.5, 2.5);
      c.strokeStyle = on ? tono(color, 1.4) : tono(color, 0.32); c.lineWidth = 1.8; c.stroke();
    };
    const boton = (r, color, dentro) => (c, on) => {
      c.beginPath(); c.arc(0, 0, r, 0, TAU);
      c.fillStyle = on ? tono(color, 0.8) : tono(color, 0.13); c.fill();
      c.strokeStyle = on ? tono(color, 1.5) : tono(color, 0.42); c.lineWidth = 0.9; c.stroke();
      if (dentro) dentro(c, on);
    };
    const L_LETRA = [], L_TIRO = [], L_MULTI = [], L_ESTRELLA = [], L_GALON = [], L_SECTOR = [], L_CALLE = [];
    for (let i = 0; i < 4; i++) L_LETRA.push(inserto(CARRILES[i], 57, 11, C.rosa, pintaGlifos(LETRAS[i], 1.5, C.lila)));
    for (let i = 0; i < 4; i++) L_TIRO.push(inserto(CARRILES[i], 44, 7, C.verde, (c, on) => {
      c.beginPath(); c.moveTo(-3.5, -2); c.lineTo(3.5, -2); c.lineTo(0, 2.5); c.closePath(); c.fillStyle = on ? tono(C.verde, 1.3) : tono(C.verde, 0.16); c.fill();
    }));
    for (let i = 0; i < 4; i++) L_MULTI.push(inserto(EJE - 27 + i * 18, 230, 14, C.ambar, boton(7, C.ambar, pintaGlifos('×' + (i + 2), 1, C.ambar))));
    const L_SALVA = inserto(EJE, 249, 20, C.verde, (c, on) => {
      c.beginPath(); c.moveTo(-14, -5); c.lineTo(14, -5); c.arc(14, 0, 5, -Math.PI / 2, Math.PI / 2); c.lineTo(-14, 5); c.arc(-14, 0, 5, Math.PI / 2, Math.PI * 1.5); c.closePath();
      c.fillStyle = on ? tono(C.verde, 0.62) : tono(C.verde, 0.1); c.fill(); c.strokeStyle = on ? tono(C.verde, 1.5) : tono(C.verde, 0.34); c.lineWidth = 0.9; c.stroke();
      pintaGlifos('SALVA', 1, C.verde)(c, on);
    });
    for (let k = 0; k < 3; k++) L_ESTRELLA.push(inserto(14.6, EST_Y[k] + EST_L / 2, 10, C.ambar, (c, on) => {
      estrella5(c, 0, 0.3, 5); c.fillStyle = on ? tono(C.ambar, 1.4) : tono(C.ambar, 0.2); c.fill(); c.strokeStyle = on ? '#ffffff' : tono(C.ambar, 0.55); c.lineWidth = 0.7; c.stroke();
    }));
    const L_FLECHA = [
      inserto(EJE, 177, 14, C.rosa, flecha(-Math.PI / 2, C.rosa, 0.8)),
      inserto(42, 178, 16, C.ambar, flecha(Math.atan2(-125, -103), C.ambar)),
      inserto(183, 178, 16, C.cian, flecha(Math.atan2(-135, 109), C.cian)),
    ];
    for (const y of [143, 111, 101, 91]) L_GALON.push(inserto(206.4, y, 11, C.cian, galon(C.cian)));
    // cuatro sectores alrededor del agujero: misiones cumplidas
    for (let k = 0; k < 4; k++) {
      const medio = [-3, 3, 1, -1][k] * Math.PI / 4;    // arriba-izq, abajo-izq, abajo-der, arriba-der
      L_SECTOR.push(inserto(AGX, AGY, 46, COL_SECTOR[k], (c, on) => {
        if (on) { c.clearRect(-46, -46, 92, 92); neon(c, q => q.arc(0, 0, 37, medio - 0.5, medio + 0.5), COL_SECTOR[k], 2.6, 1); return; }
        c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, 37, medio - 0.5, medio + 0.5); c.strokeStyle = tono(COL_SECTOR[k], 0.3); c.lineWidth = 2.6; c.stroke();
      }));
    }
    for (const [x, y, col] of [[16.5, 240, C.rojo], [33, 236, C.verde], [191, 236, C.verde], [207.5, 240, C.rojo]]) L_CALLE.push(inserto(x, y, 8, col, boton(2.6, col)));
    const LUZ = new Float32Array(luz.length), META = new Float32Array(luz.length);
    yield;

    /* ---------- la mesa */
    const [lMesa, m] = lienzo(ancho, alto);
    const contorno = c => { c.moveTo(IZQ, alto + 8); c.lineTo(IZQ, YC); c.arc(IZQ + RC, YC, RC, Math.PI, 1.5 * Math.PI); c.arc(DER - RC, YC, RC, 1.5 * Math.PI, TAU); c.lineTo(DER, alto + 8); };
    const DMD_X = 58, DMD_Y = 187, DMD_W = 108, DMD_H = 28;
    {
      // mueble: lo que queda fuera del cristal
      let gr = m.createLinearGradient(0, 0, 0, alto);
      gr.addColorStop(0, '#1d1440'); gr.addColorStop(1, '#0d0822');
      m.fillStyle = gr; m.fillRect(0, 0, ancho, alto);
      m.strokeStyle = 'rgba(181,155,255,0.07)'; m.lineWidth = 1;
      for (let k = 0; k < 14; k++) { m.beginPath(); m.moveTo(-4, 24 + k * 6); m.lineTo(24 + k * 6, -4); m.moveTo(ancho + 4, 24 + k * 6); m.lineTo(ancho - 24 - k * 6, -4); m.stroke(); }

      m.save();
      m.beginPath(); contorno(m); m.closePath(); m.clip();
      gr = m.createRadialGradient(AGX, AGY, 4, AGX, AGY + 24, 215);
      gr.addColorStop(0, '#341f74'); gr.addColorStop(0.24, '#26175a'); gr.addColorStop(0.6, '#180f3b'); gr.addColorStop(1, '#0e0826');
      m.fillStyle = gr; m.fillRect(0, 0, ancho, alto);
      // nebulosas
      m.globalCompositeOperation = 'lighter';
      for (const [x, y, r, col, a] of [[AGX, AGY, 78, '#ff6ad5', 0.16], [206, 70, 74, '#7fd6ff', 0.1], [18, 168, 64, '#ffc27a', 0.09], [EJE, 262, 92, '#7a4fe0', 0.2], [52, 58, 66, '#b59bff', 0.11], [176, 214, 58, '#ff6ad5', 0.06]]) {
        gr = m.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, rgba(col, a)); gr.addColorStop(0.5, rgba(col, a * 0.4)); gr.addColorStop(1, rgba(col, 0));
        m.fillStyle = gr; m.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      m.globalCompositeOperation = 'source-over';
      // estrellas bajo el cristal
      for (let i = 0; i < 190; i++) {
        m.fillStyle = [C.blanco, C.lila, C.violeta, C.cian, C.ambar][Math.floor(hash(i * 9.1) * 5)];
        m.globalAlpha = 0.16 + 0.5 * hash(i * 4.3);
        const s = hash(i * 2.7) > 0.9 ? 1 : 0.5;
        m.fillRect(Math.round(hash(i * 3.1) * ancho * 2) / 2, Math.round((20 + hash(i * 7.7) * 300) * 2) / 2, s, s);
      }
      m.globalAlpha = 1;
      // el espacio se hunde hacia el agujero
      gr = m.createRadialGradient(AGX, AGY, 8, AGX, AGY, 150);
      gr.addColorStop(0, 'rgba(220,190,255,0.5)'); gr.addColorStop(0.3, 'rgba(181,155,255,0.2)'); gr.addColorStop(1, 'rgba(181,155,255,0.07)');
      m.strokeStyle = gr; m.lineWidth = 0.6;
      const hundir = (x, y) => {
        const dx = AGX - x, dy = AGY - y, d = Math.hypot(dx, dy) || 1e-6, k = Math.min(d * 0.8, 20 * Math.exp(-((d / 46) ** 2)));
        return [x + dx / d * k, y + dy / d * k];
      };
      for (let i = -9; i <= 9; i++) {
        m.beginPath(); for (let y = 20; y <= alto; y += 3) m.lineTo(...hundir(AGX + i * 13 + 6.5, y)); m.stroke();
        m.beginPath(); for (let x = 0; x <= ancho; x += 3) m.lineTo(...hundir(x, AGY + i * 13 + 6.5)); m.stroke();
      }
      for (let i = 10; i <= 14; i++) { m.beginPath(); m.moveTo(0, AGY + i * 13 + 6.5); m.lineTo(ancho, AGY + i * 13 + 6.5); m.stroke(); }
      // órbita de los tres planetas y embudo del agujero
      m.setLineDash([2, 3.4]); m.strokeStyle = 'rgba(220,208,255,0.28)'; m.lineWidth = 0.8;
      m.beginPath(); m.ellipse(AGX, AGY - 1, 53, 46, 0, 0, TAU); m.stroke(); m.setLineDash([]);
      gr = m.createRadialGradient(AGX, AGY, 6, AGX, AGY, 34);
      gr.addColorStop(0, 'rgba(6,3,16,0.95)'); gr.addColorStop(0.6, 'rgba(10,5,26,0.5)'); gr.addColorStop(1, 'rgba(10,5,26,0)');
      m.fillStyle = gr; m.beginPath(); m.arc(AGX, AGY, 34, 0, TAU); m.fill();

      // carril de lanzamiento y calle del anillo, un tono aparte
      m.fillStyle = 'rgba(8,4,22,0.5)'; m.beginPath(); m.moveTo(MURO, 97); m.lineTo(DER, 84); m.lineTo(DER, alto); m.lineTo(MURO, alto); m.fill();
      gr = m.createLinearGradient(0, 84, 0, 178);
      gr.addColorStop(0, 'rgba(127,214,255,0.02)'); gr.addColorStop(0.5, 'rgba(127,214,255,0.12)'); gr.addColorStop(1, 'rgba(127,214,255,0.02)');
      m.fillStyle = gr; m.fillRect(AN_X, 84, MURO - AN_X, 94);
      m.strokeStyle = 'rgba(181,155,255,0.22)'; m.lineWidth = 1; m.lineCap = 'round';
      for (let y = 118; y < 280; y += 16) { m.beginPath(); m.moveTo(222, y); m.lineTo(CARRIL_X, y - 3.5); m.lineTo(228.8, y); m.stroke(); }

      // piezas macizas: estructura de las estrellas, cuña, hondas y calles
      const macizo = (p, a, b, sombra = true) => {
        const ys = p.filter((_, i) => i % 2), y0 = Math.min(...ys), y1 = Math.max(...ys);
        if (sombra) { m.fillStyle = 'rgba(3,1,10,0.45)'; m.save(); m.translate(2.5, 3); m.beginPath(); linea(m, p); m.closePath(); m.fill(); m.restore(); }
        const q = m.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, a); q.addColorStop(1, b);
        m.fillStyle = q; m.beginPath(); linea(m, p); m.closePath(); m.fill();
      };
      macizo([0, 112, IZQ, 118, 21, 134, 21, 200, IZQ, 216, 0, 222], '#3a2549', '#1a1030');
      macizo([218, 176, 216, 178, 201, 196, 201, 204, 216, 219, 218, 221], '#1d3557', '#141433');
      for (const s of [0, 1]) {
        const p = [42, 214, 42, 240, 62, 250.5], q = s ? p.map((v, i) => (i % 2 ? v : 2 * EJE - v)) : p;
        macizo(q, '#5a1f5e', '#2a1140');
        const cx = (q[0] + q[2] + q[4]) / 3, cy = (q[1] + q[3] + q[5]) / 3 + 1.5;
        m.strokeStyle = 'rgba(255,106,213,0.5)'; m.lineWidth = 0.8;
        m.beginPath(); m.arc(cx, cy, 3, 0, TAU); m.stroke(); m.beginPath(); m.ellipse(cx, cy, 5.4, 1.5, s ? 0.5 : -0.5, 0, TAU); m.stroke();
      }
      // remaches de la estructura
      m.fillStyle = 'rgba(255,194,122,0.4)'; for (const y of [131, 192, 201]) m.fillRect(13.5, y, 1.5, 1.5);
      m.fillStyle = 'rgba(127,214,255,0.5)'; m.beginPath(); m.moveTo(206, 200); m.lineTo(212, 194); m.lineTo(212, 206); m.closePath(); m.fill();

      // insertos apagados
      for (const L of luz) { m.save(); m.translate(L.x, L.y); L.forma(m, false); m.restore(); }

      // matriz de puntos encajada en la mesa
      m.fillStyle = 'rgba(3,1,10,0.5)'; m.fillRect(DMD_X - 1, DMD_Y + 1, DMD_W + 5, DMD_H + 4);
      m.fillStyle = '#3a2d66'; m.fillRect(DMD_X - 3, DMD_Y - 3, DMD_W + 6, DMD_H + 6);
      m.fillStyle = '#5b4a9a'; m.fillRect(DMD_X - 3, DMD_Y - 3, DMD_W + 6, 1);
      m.fillStyle = '#08040f'; m.fillRect(DMD_X - 1, DMD_Y - 1, DMD_W + 2, DMD_H + 2);
      m.fillStyle = 'rgba(255,150,120,0.09)'; for (let y = 0; y < DMD_H; y++) for (let x = 0; x < DMD_W; x++) m.fillRect(DMD_X + x, DMD_Y + y, 0.5, 0.5);
      m.restore();

      // neones
      for (const t of mesa.trazos) {
        const col = { muro: C.violeta, guia: '#8e7ae0', estrellas: '#b06f52', cuna: C.cian, calle: C.violeta, honda: '#a04a9c', cara: C.rosa }[t.estilo];
        if (!col) continue;                              // las dianas, la compuerta y el anillo se pintan aparte
        neon(m, c => linea(c, t.p), col, t.r * 2 * (t.estilo === 'honda' ? 0.6 : 1), { honda: 0.62, estrellas: 0.62, guia: 0.42 }[t.estilo] || 1);
      }
      neon(m, c => { c.moveTo(AN_X, 150); c.lineTo(AN_X, YC); c.arc(AN_CX, YC, AN_R, 0, AN_FIN, true); }, C.cian, 3);
      m.fillStyle = C.cian; m.beginPath(); m.arc(POSTE_AN.x, POSTE_AN.y, POSTE_AN.r, 0, TAU); m.fill();
      m.save(); m.beginPath(); m.rect(0, 20, ancho, alto); m.clip(); neon(m, contorno, C.violeta, 2.4); m.restore();
    }

    yield;
    /* ---------- bombillas del marco */
    const BOMB = [];
    for (let y = 286; y > 100; y -= 12) BOMB.push(3.5, y);
    for (let k = 0; k <= 9; k++) { const a = Math.PI + k * Math.PI / 18; BOMB.push(IZQ + RC + Math.cos(a) * (RC + 5), YC + Math.sin(a) * (RC + 4.2)); }
    for (let x = 91; x < 155; x += 13) BOMB.push(x, 22.6);
    for (let k = 9; k >= 0; k--) { const a = -k * Math.PI / 18; BOMB.push(DER - RC + Math.cos(a) * (RC + 5), YC + Math.sin(a) * (RC + 4.2)); }
    for (let y = 106; y < 292; y += 12) BOMB.push(236.5, y);
    const N_BOMB = BOMB.length / 2;

    /* ---------- faldón de abajo (la bola pasa por debajo) */
    const FALDON_Y = 292;
    const [lFaldon, fa] = lienzo(ancho, alto - FALDON_Y);
    {
      fa.translate(0, -FALDON_Y);
      for (const s of [0, 1]) {
        const mx = v => (s ? 2 * EJE - v : v), p = [IZQ, 299, 27, 299, 60, 313, 60, 322, IZQ, 322];
        const q = p.map((v, i) => (i % 2 ? v : mx(v)));
        const gr = fa.createLinearGradient(0, 299, 0, 320); gr.addColorStop(0, '#2b1f56'); gr.addColorStop(1, '#130c2b');
        fa.fillStyle = gr; fa.beginPath(); linea(fa, q); fa.closePath(); fa.fill();
        neon(fa, c => linea(c, q.slice(0, 6)), C.violeta, 1.2, 0.7);
      }
      const gr = fa.createRadialGradient(0, 0, 0, 0, 0, 52); gr.addColorStop(0, 'rgba(255,107,129,0.3)'); gr.addColorStop(0.5, 'rgba(255,107,129,0.12)'); gr.addColorStop(1, 'rgba(255,107,129,0)');
      fa.translate(EJE, 321); fa.scale(1, 0.42); fa.fillStyle = gr; fa.fillRect(-52, -52, 104, 104);
    }

    yield;
    /* ---------- planetas */
    function pintarPlaneta(c, x, y, r, color, tipo, encendido) {
      c.save(); c.translate(x, y);
      const aro = (a0, a1, alfa) => { c.save(); c.rotate(-0.38); c.beginPath(); c.ellipse(0, 0, r * 1.52, r * 0.42, 0, a0, a1); c.strokeStyle = rgba(encendido ? '#ffffff' : color, alfa); c.lineWidth = r * 0.17; c.stroke(); c.beginPath(); c.ellipse(0, 0, r * 1.26, r * 0.33, 0, a0, a1); c.strokeStyle = rgba(color, alfa * 0.5); c.lineWidth = r * 0.12; c.stroke(); c.restore(); };
      if (encendido) {
        const h = c.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 1.95); h.addColorStop(0, rgba(color, 0.75)); h.addColorStop(1, rgba(color, 0));
        c.fillStyle = h; c.fillRect(-r * 2, -r * 2, r * 4, r * 4);
      }
      aro(Math.PI, TAU, 0.75);
      c.save(); c.beginPath(); c.arc(0, 0, r * 0.95, 0, TAU); c.clip();
      const g2 = c.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.05);
      if (encendido) { g2.addColorStop(0, '#ffffff'); g2.addColorStop(0.55, tono(color, 1.4)); g2.addColorStop(1, color); }
      else { g2.addColorStop(0, tono(color, 1.25)); g2.addColorStop(0.45, tono(color, 0.72)); g2.addColorStop(1, tono(color, 0.18)); }
      c.fillStyle = g2; c.fillRect(-r, -r, 2 * r, 2 * r);
      c.fillStyle = encendido ? rgba(color, 0.35) : 'rgba(20,10,44,0.3)';
      if (tipo === 0) for (const [bx, by, br] of [[-0.3, 0.25, 0.2], [0.35, -0.2, 0.26], [0.15, 0.5, 0.15], [-0.45, -0.35, 0.13]]) { c.beginPath(); c.arc(bx * r, by * r, br * r, 0, TAU); c.fill(); }
      else for (let k = 0; k < 3; k++) { c.save(); c.rotate(tipo === 1 ? 0.25 : -0.2); c.fillRect(-r * 1.2, (-0.62 + k * 0.5) * r, r * 2.4, r * (0.12 + 0.07 * k)); c.restore(); }
      c.restore();
      c.beginPath(); c.arc(0, 0, r * 0.95, 0, TAU); c.strokeStyle = encendido ? '#ffffff' : tono(color, 1.1); c.lineWidth = r * 0.11; c.stroke();
      aro(0, Math.PI, 1);
      c.restore();
    }
    const PLT = 21;
    const sprPlaneta = PLANETAS.map((P, i) => [false, true].map(on => { const [c, x] = lienzo(PLT * 2, PLT * 2); pintarPlaneta(x, PLT, PLT, P.r, COL_PLANETA[i], i, on); return c; }));

    /* ---------- palas: todos los ángulos, ya pintados */
    const N_PALA = 24, PC = 52, PPX = 10, PPY = 27;
    const [lPalas, lp] = lienzo(PC * N_PALA, PC * 2);
    for (let s = 0; s < 2; s++) for (let k = 0; k < N_PALA; k++) {
      const a = A_ARRIBA + (A_REPOSO - A_ARRIBA) * k / (N_PALA - 1), fi = Math.acos(PALA_B);
      lp.save();
      lp.translate(k * PC + (s ? PC - PPX : PPX), s * PC + PPY); lp.scale(s ? -1 : 1, 1); lp.rotate(a);
      const forma = c => { c.arc(0, 0, PALA_R0 - 0.6, fi, TAU - fi); c.arc(PALA_L, 0, PALA_R1 - 0.6, -fi, fi); c.closePath(); };
      const gr = lp.createLinearGradient(0, -5, 0, 5); gr.addColorStop(0, '#ff9ae2'); gr.addColorStop(0.5, '#b03a90'); gr.addColorStop(1, '#4d1650');
      neon(lp, forma, C.rosa, 1.3, 0.85);
      lp.fillStyle = gr; lp.beginPath(); forma(lp); lp.fill();
      lp.strokeStyle = 'rgba(255,255,255,0.7)'; lp.lineWidth = 0.9; lp.lineCap = 'round'; lp.beginPath(); lp.moveTo(3, -2.3); lp.lineTo(PALA_L - 2, -1.1); lp.stroke();
      lp.fillStyle = '#2a1140'; lp.beginPath(); lp.arc(0, 0, 2.1, 0, TAU); lp.fill(); lp.fillStyle = C.lila; lp.beginPath(); lp.arc(0, 0, 1.1, 0, TAU); lp.fill();
      lp.restore();
    }

    yield;
    /* ---------- bola plateada */
    const [lBola, bo] = lienzo(12, 12);
    {
      bo.fillStyle = 'rgba(5,2,14,0.6)'; bo.beginPath(); bo.arc(6, 6, R + 1, 0, TAU); bo.fill();
      const gr = bo.createRadialGradient(4.6, 4.4, 0.3, 6, 6, R + 0.2);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.45, '#f4f0ff'); gr.addColorStop(0.8, '#c3b6ee'); gr.addColorStop(1, '#7a6cb8');
      bo.fillStyle = gr; bo.beginPath(); bo.arc(6, 6, R, 0, TAU); bo.fill();
      bo.strokeStyle = 'rgba(255,255,255,0.45)'; bo.lineWidth = 0.6; bo.beginPath(); bo.arc(6, 6, R - 0.5, 0.4, 1.9); bo.stroke();
    }

    /* ---------- disco de acreción: hebras que giran a distinta velocidad según el radio, en bucle */
    const NA = 256, NR = 48;
    function hebras(simetria, torsion, s) {
      const T = new Float32Array(NA * NR);
      for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) {
        const u = i / NA * TAU * simetria + torsion * Math.log(1 + j * 0.22);
        T[j * NA + i] = 0.5 + 0.27 * (Math.sin(u + s) + Math.sin(2 * u + 1.7 * s + j * 0.21) * 0.6 + Math.sin(3 * u + 2.3 * s - j * 0.33) * 0.45 + Math.sin(5 * u + s * 3.1 + j * 0.5) * 0.25);
      }
      return T;
    }
    const HEBRAS = [], VUELTAS_H = [1, 0.5, 0.2];
    for (const [simetria, torsion, s] of [[3, 5, 0.4], [4, 4.2, 2.1], [5, 3.4, 4.4]]) { yield; HEBRAS.push(hebras(simetria, torsion, s)); }
    yield;
    /** Color del disco según brillo b (0..1+) y calor (1 = borde interior): violeta → rosa → casi blanco. */
    function brasas(d, o, b, calor) {
      const u = Math.min(1, b * (0.42 + 0.72 * calor));
      d[o] = 84 + 171 * Math.min(1, u * 1.5); d[o + 1] = 40 + 210 * Math.max(0, u - 0.42) * 1.55; d[o + 2] = 190 + 55 * u - 20 * Math.max(0, u - 0.8);
      d[o + 3] = 255 * Math.min(1, b * 1.15);
    }
    const N_DISCO = 48, DR = 30;
    const [lDisco, ld] = lienzo(DR * 2 * 8, DR * 2 * (N_DISCO / 8));
    {
      const n = DR * 2 * E, ri = new Float32Array(n * n), ai = new Int32Array(n * n);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const dx = (x + 0.5) / E - DR, dy = (y + 0.5) / E - DR;
        ri[y * n + x] = Math.hypot(dx, dy); ai[y * n + x] = Math.floor((Math.atan2(dy, dx) / TAU + 1) * NA) % NA;
      }
      const im = ld.createImageData(n, n), d = im.data;
      const postura = f => {
        const of = VUELTAS_H.map(v => NA - Math.round(f / N_DISCO * v * NA) % NA);
        for (let i = 0; i < n * n; i++) {
          const r = ri[i], o = i * 4;
          if (r >= DR) { d[o + 3] = 0; continue; }
          if (r < 7.6) { d[o] = 2; d[o + 1] = 1; d[o + 2] = 6; d[o + 3] = 255; continue; }
          const j = Math.min(NR - 1, (r - 7.6) * 2.1 | 0) * NA, a = ai[i];
          const w0 = Math.max(0, 1 - Math.abs(r - 10) / 6), w2 = Math.max(0, (r - 14) / 10), w1 = Math.max(0, 1 - w0 - w2 * 0.5);
          let b = HEBRAS[0][j + (a + of[0]) % NA] * w0 + HEBRAS[1][j + (a + of[1]) % NA] * w1 + HEBRAS[2][j + (a + of[2]) % NA] * w2;
          b = Math.max(0, b * 1.5 - 0.12) * Math.min(1, (DR - r) / 15) * (1 + 0.22 * Math.cos((a / NA) * TAU + 2.2));
          let calor = Math.max(0, 1 - (r - 8) / 12);
          if (r < 9.4) { b = Math.max(b, 1.1 - Math.abs(r - 8.5) * 0.9); calor = 1; }
          brasas(d, o, b, calor);
        }
        ld.putImageData(im, (f % 8) * n, Math.floor(f / 8) * n);
      };
      for (let f = 0; f < N_DISCO; f++) { yield; postura(f); }
    }
    yield;

    /* ---------- fondo del título: el disco visto casi de canto, con su imagen doblada por encima del agujero */
    const TW = 212, TH = 70, TX = 120, TY = 232, TS = 15, N_T = 36;
    const lTitulo = document.createElement('canvas');
    lTitulo.width = TW * 6; lTitulo.height = TH * (N_T / 6);
    {
      const c = lTitulo.getContext('2d', { willReadFrequently: true }), n = TW * TH, q = 0.16;
      const jA = new Int32Array(n), aA = new Int32Array(n), wA = new Float32Array(n), kA = new Float32Array(n);
      const jB = new Int32Array(n), aB = new Int32Array(n), wB = new Float32Array(n), sombra = new Uint8Array(n);
      const ang = (y, x) => Math.floor((Math.atan2(y, x) / TAU + 1) * NA) % NA;
      for (let i = 0; i < n; i++) {
        const x = i % TW + 0.5 - TW / 2, y = Math.floor(i / TW) + 0.5 - TH / 2, ro = Math.hypot(x, y), r = Math.hypot(x, y / q);
        const lado = 1 - 0.42 * x / Math.max(20, r);              // un lado viene hacia nosotros y brilla más
        sombra[i] = ro < TS ? 1 : 0;
        if (r > 21 && r < 104 && (y > 0 || ro > TS)) {
          let w = Math.min(1, (r - 21) / 4) * Math.pow(1 - (r - 21) / 83, 1.2);
          if (y < 0) w *= limitar((Math.abs(x) - 13) / 18, 0, 1);
          jA[i] = Math.min(NR - 1, (r - 21) * 0.56 | 0) * NA; aA[i] = ang(y / q, x); wA[i] = w * lado; kA[i] = Math.max(0, 1 - (r - 21) / 44);
        }
        const alto2 = y < 0 ? 12.5 : 4.5;
        if (ro > TS && ro < TS + alto2) {
          const u = (ro - TS) / alto2;
          jB[i] = Math.min(NR - 1, 2 + u * 26 | 0) * NA; aB[i] = ang(y, x);
          wB[i] = Math.min(1, u * 5) * Math.pow(1 - u, 1.1) * (y < 0 ? 0.62 + 0.5 * -y / ro : 0.7) * (1 - 0.3 * x / ro);
          if (ro < TS + 2) wB[i] = Math.max(wB[i], 1.2 + Math.max(0, 1.3 - Math.abs(ro - TS - 0.6)) * 0.6);
        }
      }
      const im = c.createImageData(TW, TH), d = im.data;
      const postura = f => {
        const o1 = NA - Math.round(f / N_T * 0.5 * NA) % NA, o2 = NA - Math.round(f / N_T * 0.2 * NA) % NA;
        for (let i = 0; i < n; i++) {
          const o = i * 4;
          const hA = wA[i] ? HEBRAS[1][jA[i] + (aA[i] + o1) % NA] * 0.6 + HEBRAS[2][jA[i] + (aA[i] + o2) % NA] * 0.5 : 0;
          const hB = wB[i] ? HEBRAS[1][jB[i] + (aB[i] + o1) % NA] : 0;
          const a = Math.max(0, hA * 2 - 0.2) * wA[i], b = wB[i] > 1.2 ? wB[i] - 1.2 : Math.max(0, hB * 1.7 + 0.15) * wB[i];
          brasas(d, o, Math.max(a, b), a > b ? kA[i] : 0.75);
          if (sombra[i]) { const k = d[o + 3] / 255; d[o] = d[o] * k + 3 * (1 - k); d[o + 1] = d[o + 1] * k + 1 * (1 - k); d[o + 2] = d[o + 2] * k + 8 * (1 - k); d[o + 3] = 255; }
        }
        c.putImageData(im, (f % 6) * TW, Math.floor(f / 6) * TH);
      };
      for (let f = 0; f < N_T; f++) { yield; postura(f); }
    }
    yield;
    const [lFondo, fo] = lienzo(ancho, alto);
    {
      let gr = fo.createLinearGradient(0, 0, 0, alto);
      gr.addColorStop(0, '#0d0824'); gr.addColorStop(0.55, '#150b34'); gr.addColorStop(1, '#0a0618');
      fo.fillStyle = gr; fo.fillRect(0, 0, ancho, alto);
      fo.globalCompositeOperation = 'lighter';
      for (const [x, y, r, col, a] of [[TX, TY, 130, '#ff6ad5', 0.16], [TX, TY, 60, '#7a4fe0', 0.35], [30, 30, 110, '#7fd6ff', 0.07], [220, 110, 100, '#b59bff', 0.1]]) {
        gr = fo.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rgba(col, a)); gr.addColorStop(0.5, rgba(col, a * 0.35)); gr.addColorStop(1, rgba(col, 0));
        fo.fillStyle = gr; fo.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
      fo.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 170; i++) {
        fo.fillStyle = [C.blanco, C.lila, C.violeta, C.cian, C.ambar][Math.floor(hash(i * 5.3 + 2) * 5)]; fo.globalAlpha = 0.2 + 0.6 * hash(i * 1.9);
        const s = hash(i * 6.1) > 0.88 ? 1 : 0.5; fo.fillRect(Math.floor(hash(i * 3.7) * ancho), Math.floor(hash(i * 8.3) * alto), s, s);
      }
      fo.globalAlpha = 1;
      neon(fo, contorno, C.violeta, 1.6, 0.34);
      pintarPlaneta(fo, 66, 46, 9.5, C.cian, 1, false); pintarPlaneta(fo, 184, 44, 6, C.ambar, 2, false); pintarPlaneta(fo, 47, 128, 5, C.rosa, 0, false);
    }
    yield;
    const CAEN = [];
    for (let i = 0; i < 46; i++) CAEN.push({ f: hash(i * 3.3), v: 0.05 + 0.05 * hash(i * 7.1), a: hash(i * 5.7) * TAU, c: [C.lila, C.rosa, C.blanco, C.cian][i % 4] });

    function fondo(g, t) {
      g.drawImage(lFondo, 0, 0, ancho, alto);
      const an = t * 0.8, bx = TX + Math.cos(an) * 90, by = TY + Math.sin(an) * 21, lejos = Math.sin(an) < 0;
      const bolaT = () => {
        const s = 6 * (1 + 0.22 * Math.sin(an));
        g.globalCompositeOperation = 'lighter';
        for (let k = 1; k < 9; k++) { const a = an - k * 0.07; g.globalAlpha = 0.34 * (1 - k / 9); g.drawImage(api.halo(C.lila, 4), TX + Math.cos(a) * 90 - 4, TY + Math.sin(a) * 21 - 4, 8, 8); }
        g.globalAlpha = 0.7; g.drawImage(api.halo(C.lila, 9), bx - 9, by - 9, 18, 18); g.globalAlpha = 1;
        g.globalCompositeOperation = 'source-over';
        g.drawImage(lBola, 0, 0, 12 * E, 12 * E, bx - s, by - s, 2 * s, 2 * s);
      };
      const caen = detras => {
        for (const p of CAEN) {
          const u = (t * p.v + p.f) % 1, r = 13 + 112 * Math.pow(1 - u, 0.8), a = p.a + 6 * u * u + t * 0.05, s = Math.sin(a);
          if (s < 0 !== detras) continue;
          const x = TX + Math.cos(a) * r, y = TY + s * r * 0.3;
          if (detras && Math.hypot(x - TX, y - TY) < TS + 1) continue;
          g.globalAlpha = Math.min(1, u * 5) * (0.45 + 0.55 * u) * Math.min(1, (1 - u) * 14); g.fillStyle = p.c;
          g.fillRect(x, y, 1 + (u > 0.5 ? 0.5 : 0), 1);
          const a2 = a - 0.05 - 0.12 * u; g.globalAlpha *= 0.45; g.fillRect(TX + Math.cos(a2) * r, TY + Math.sin(a2) * r * 0.3, 1, 1);
        }
        g.globalAlpha = 1;
      };
      caen(true);
      if (lejos) bolaT();
      const f = Math.floor(t * 9) % N_T;
      g.drawImage(lTitulo, (f % 6) * TW, Math.floor(f / 6) * TH, TW, TH, TX - TW / 2, TY - TH / 2, TW, TH);
      if (!lejos) bolaT();
      caen(false);
    }

    /* ============================================================ matriz de puntos y misiones */

    const [lDmd, dm] = lienzo(DMD_W, DMD_H, false);   // este se repinta: lo lleva la tarjeta
    const dmd = { a: null, b: null, c: null, t: 9 };
    /** Repinta el texto de la matriz solo cuando cambia. */
    function pintarDmd(a, b, color) {
      if (a === dmd.a && b === dmd.b && color === dmd.c) return;
      if (a !== dmd.a) dmd.t = 0;
      dmd.a = a; dmd.b = b; dmd.c = color;
      dm.globalCompositeOperation = 'source-over'; dm.clearRect(0, 0, DMD_W, DMD_H);
      dm.textAlign = 'center'; dm.textBaseline = 'alphabetic'; dm.font = api.letra(16);
      dm.shadowColor = color; dm.shadowBlur = 4 * E;
      dm.fillStyle = color; dm.fillText(a, DMD_W / 2, b ? 12.3 : 18.8, DMD_W - 4);
      if (b) { dm.fillStyle = tono(color, 1.45); dm.shadowBlur = 2 * E; dm.fillText(b, DMD_W / 2, 24.8, DMD_W - 4); }
      dm.shadowBlur = 0;
      dm.globalCompositeOperation = 'destination-out'; dm.fillStyle = 'rgba(0,0,0,0.3)';
      for (let x = 0; x < DMD_W; x++) dm.fillRect(x + 0.5, 0, 0.5, DMD_H);
    }

    /** Lo que se lee cuando no hay noticias: qué hacer ahora. Las luces de la mesa señalan lo mismo. */
    const rep = { a: '', b: '', c: C.lila };
    const decirReposo = (a, b, c) => { rep.a = a; rep.b = b; rep.c = c; };
    function reposo() {
      let espera = false;
      for (const b of bolas) if (b.viva && b.carril && !b.auto) espera = true;
      if (tarea < 0 || sectores & (1 << tarea) || tTarea > 3.6) {
        tTarea = 0;
        for (let k = 1; k <= 4; k++) { const q = (Math.max(0, tarea) + k) % 4; if (!(sectores & (1 << q))) { tarea = q; break; } }
      }
      if (fase !== 'juego') decirReposo('', '', C.lila);
      else if (espera && tEspera > 38) decirReposo('LANZAMIENTO', 'EN ' + Math.ceil(45 - tEspera), C.verde);
      else if (espera) { if (tirando || tMesa % 5 < 2.6 || tiroCarril < 0) decirReposo('MANTÉN A', 'Y SUELTA', C.lila); else decirReposo('APUNTA A LA ' + LETRAS[tiroCarril], 'TIRO PERFECTO', C.verde); }
      else if (tHorizonte > 0) decirReposo('HORIZONTE ×3', 'QUEDAN ' + Math.ceil(tHorizonte) + ' s', C.blanco);
      else if (enMultibola) { if (supernova) decirReposo('SUPERNOVA LISTA', '¡AL AGUJERO!', C.blanco); else decirReposo('MULTIBOLA ×2', 'RODEA EL ANILLO', C.ambar); }
      else if (sectores === 15) decirReposo('¡AL HORIZONTE!', 'ENTRA AL AGUJERO', C.blanco);
      else if (multibolaLista && tMesa % 7 < 4) decirReposo('MULTIBOLA LISTA', '¡AL AGUJERO!', C.ambar);
      else if (tarea === 0) { let n = 0; for (let i = 0; i < 4; i++) if (!(letras & (1 << i))) n++; decirReposo('COMPLETA N-A-V-E', n === 1 ? 'FALTA 1 LETRA' : `FALTAN ${n} LETRAS`, C.lila); }
      else if (tarea === 1) decirReposo('TUMBA ESTRELLAS', `${(estrellas & 1) + (estrellas >> 1 & 1) + (estrellas >> 2 & 1)} DE 3`, C.ambar);
      else if (tarea === 2) decirReposo('RODEA EL ANILLO', `${vueltas} DE ${VUELTAS_SECTOR}`, C.cian);
      else decirReposo('GOLPEA PLANETAS', `${Math.min(golpesPlanetas, GOLPES_SECTOR)} DE ${GOLPES_SECTOR}`, C.rosa);
    }

    /** Brillo de cada inserto: lo que toca según el estado, con la inercia de una bombilla. */
    function luces(dt) {
      const t = tMesa, on = hz => (t * hz % 1 < 0.5 ? 1 : 0), pulso = (hz, f = 0) => 0.5 + 0.5 * Math.sin((t * hz + f) * TAU);
      META.fill(0);
      if (!tilt && fase !== 'final') {
        const libre = fase === 'juego';
        const quiero = k => libre && tarea === k && !enMultibola && !(sectores & (1 << k));
        for (let i = 0; i < 4; i++) {
          META[L_LETRA[i]] = letraLuz[i] > 0.3 ? on(8) : letras & (1 << i) ? 1 : quiero(0) ? 0.45 * pulso(0.9, -i * 0.14) : 0;
          META[L_TIRO[i]] = tiroCarril === i ? on(3.4) : 0;
          META[L_MULTI[i]] = multi >= i + 2 ? 1 : 0;
          META[L_SECTOR[i]] = sectores === 15 ? on(3) : sectores & (1 << i) ? 1 : quiero(i) ? 0.35 * pulso(1.2) : 0;
          META[L_CALLE[i]] = calleLuz[i];
          META[L_GALON[i]] = enMultibola && !supernova || quiero(2) || anilloLuz > 0 ? (((t * 1.8 - i * 0.2) % 1 + 1) % 1 < 0.35 ? 1 : 0.08) : 0.12;
        }
        META[L_SALVA] = tSalva > 3 || (tSalva <= 0 && !enJuego && libre) ? 1 : tSalva > 0 ? on(4.5) : 0;
        for (let k = 0; k < 3; k++) META[L_ESTRELLA[k]] = estrellas & (1 << k) ? (multibolaLista ? 0.6 + 0.4 * pulso(2) : 1) : quiero(1) ? 0.5 * on(2) : 0;
        META[L_FLECHA[0]] = libre && hambre() ? on(3.6) : 0;
        META[L_FLECHA[1]] = quiero(1) ? on(2) : estrellas !== 7 ? 0.14 : 0;
        META[L_FLECHA[2]] = enMultibola && !supernova && libre ? on(3.6) : quiero(2) ? on(2) : 0.14;
        if (tHorizonte > 0 || (fase === 'bono' && bonoTotal > 0)) for (let i = 0; i < META.length; i++) META[i] = Math.max(META[i], pulso(1.5, i * 0.19) > 0.62 ? 0.9 : 0.05);
        if (olaT < 1.1) for (let i = 0; i < META.length; i++) {
          const k = 1 - Math.abs(Math.hypot(luz[i].x - olaX, luz[i].y - olaY) - olaT * 250) / 30;
          if (k > META[i]) META[i] = k;
        }
      }
      faseBomb += dt * (tilt ? 0 : tHorizonte > 0 ? 7 : enMultibola || olaT < 1.1 ? 4.5 : 1.3);
      for (let i = 0; i < LUZ.length; i++) LUZ[i] += (META[i] - LUZ[i]) * Math.min(1, dt * (META[i] > LUZ[i] ? 30 : 10));
    }

    /* ============================================================ dibujo */

    const O14 = { tam: 14, color: C.blanco, alinear: 'center', alfa: 1, sombra: true };
    const O16 = { tam: 16, color: C.lila, alinear: 'right' }, O20 = { tam: 20, color: C.blanco };
    const COL_BOMB = [C.ambar, C.rosa, C.violeta, C.cian];
    const [lDiana, di] = lienzo(12, EST_L + 10);
    neon(di, c => { c.moveTo(6, 5); c.lineTo(6, 5 + EST_L); }, C.ambar, 2.6);

    function dibujarBola(g, b) {
      const v = Math.hypot(b.vx, b.vy), k0 = Math.min(1, v / 260);
      g.globalCompositeOperation = 'lighter';
      const h = api.halo(tHorizonte > 0 ? C.ambar : C.violeta, 4);
      for (let k = 1; k < b.rastroN; k++) {
        const j = (b.rastroI - k + 12) % 12;
        g.globalAlpha = 0.7 * k0 * (1 - k / 12);
        g.drawImage(h, b.rastroX[j] - 4, b.rastroY[j] - 4, 8, 8);
      }
      g.globalAlpha = 0.8; g.drawImage(api.halo(C.lila, 12), b.x - 12, b.y - 12, 24, 24);
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      g.drawImage(lBola, b.x - 6, b.y - 6, 12, 12);
    }

    /** La bola dentro del agujero: gira, se estira hacia el centro y se apaga. */
    function dibujarEspagueti(g, b) {
      const k = Math.min(1, b.tCap / 0.7);
      if (k < 1) {
        g.save(); g.translate(b.x, b.y); g.rotate(b.ang + 0.5 * k);
        g.fillStyle = k < 0.5 ? C.lila : C.rosa; g.globalAlpha = 1 - k * 0.5;
        g.beginPath(); g.ellipse(-4 * k, 0, R * (1 + 2.4 * k), R * (1 - 0.78 * k), 0, 0, TAU); g.fill();
        g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(0, 0, R * 0.5 * (1 + 2 * k), R * 0.4 * (1 - 0.7 * k), 0, 0, TAU); g.fill();
        g.restore();
      }
      const u = (b.tCap * 2.2) % 1;
      g.strokeStyle = C.rosa; g.lineWidth = 1.2; g.globalAlpha = 0.8 * u;
      g.beginPath(); g.arc(AGX, AGY, 9 + 24 * (1 - u), 0, TAU); g.stroke(); g.globalAlpha = 1;
    }

    function dibujar(g) {
      const t = tMesa, vx = Math.round(vaivenX * E) / E, vy = Math.round(vaivenY * E) / E;
      g.save();
      if (vx || vy) g.translate(vx, vy);
      g.drawImage(lMesa, 0, 0, ancho, alto);

      // estrellas que titilan bajo el cristal
      g.fillStyle = C.blanco;
      for (let i = 0; i < 16; i++) { const a = Math.sin(t * (0.7 + hash(i * 1.7)) + i * 2.4); if (a > 0.1) { g.globalAlpha = a * 0.8; g.fillRect(Math.floor(14 + hash(i * 3.9) * 196), Math.floor(30 + hash(i * 6.7) * 250), 1, 1); } }
      g.globalAlpha = 1;
      // bombillas del marco: una onda tranquila que se anima con la partida
      for (let i = 0; i < N_BOMB; i++) {
        const u = 0.5 + 0.5 * Math.sin(i * 0.52 - faseBomb), a = tilt ? 0.06 : 0.14 + 0.86 * u * u * u;
        g.globalAlpha = a; g.fillStyle = COL_BOMB[i & 3];
        g.fillRect(BOMB[2 * i] - 1, BOMB[2 * i + 1] - 1, 2, 2);
        if (a > 0.7) { g.globalAlpha = (a - 0.7) * 0.9; g.fillRect(BOMB[2 * i] - 2, BOMB[2 * i + 1] - 2, 4, 4); }
      }
      g.globalAlpha = 1;

      // agujero negro
      const f = Math.floor(faseDisco) % N_DISCO, q = DR * 2 * E;
      if (!tilt && (hambre() || tHorizonte > 0)) {
        g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.5 + 0.3 * Math.sin(t * 7);
        g.drawImage(api.halo(sectores === 15 || tHorizonte > 0 ? C.blanco : multibolaLista ? C.ambar : C.rosa, 44), AGX - 44, AGY - 44, 88, 88);
        g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
      }
      if (tilt) g.globalAlpha = 0.35;
      g.drawImage(lDisco, (f % 8) * q, Math.floor(f / 8) * q, q, q, AGX - DR, AGY - DR, DR * 2, DR * 2);
      g.globalAlpha = 1;

      // insertos encendidos
      for (let i = 0; i < luz.length; i++) if (LUZ[i] > 0.03) { const L = luz[i]; g.globalAlpha = Math.min(1, LUZ[i]); g.drawImage(L.c, L.x - L.medio, L.y - L.medio, L.medio * 2, L.medio * 2); }
      g.globalAlpha = 1;

      // matriz de puntos
      const activa = msj.t < msj.d;
      if (activa) pintarDmd(msj.a, msj.b, msj.c); else if (fase === 'bono' && !tilt) pintarDmd(`BONUS ×${multi}`, miles(bonoDado), C.ambar); else pintarDmd(rep.a, rep.b, rep.c);
      if (!(activa && msj.prio >= 3 && msj.t < 0.55 && msj.t * 9 % 1 > 0.6)) {
        const h = DMD_H * Math.min(1, dmd.t / 0.12);
        if (h > 1) g.drawImage(lDmd, 0, 0, DMD_W * E, h * E, DMD_X, DMD_Y, DMD_W, h);
      }

      // estrellas en pie
      for (let k = 0; k < 3; k++) {
        if (mesa.estrellaArriba(k)) g.drawImage(lDiana, EST_X - 6, EST_Y[k] - 5, 12, EST_L + 10);
        else if (estrellaCae[k] > 0) { g.globalAlpha = estrellaCae[k]; g.fillStyle = C.blanco; const w = 2.6 * estrellaCae[k]; g.fillRect(EST_X - 3 - w / 2, EST_Y[k], w, EST_L); g.globalAlpha = 1; }
      }
      // compuerta del lanzador
      let abre = 0;
      for (const b of bolas) if (b.viva && b.carril && b.y < 116) abre = 1;
      g.strokeStyle = C.verde; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.moveTo(231, 84.8); if (abre) g.lineTo(223, 72); else g.lineTo(218.2, 96); g.stroke();
      // molinete
      {
        const c = Math.cos(molinete.ang), hm = 9.5 * Math.abs(c);
        g.fillStyle = 'rgba(127,214,255,0.35)'; g.fillRect(AN_X + 1.5, MOL_Y - 0.5, MURO - AN_X - 2.6, 1);
        g.fillStyle = c > 0 ? C.cian : '#4a86b4'; g.fillRect(AN_X + 3, MOL_Y - hm / 2 - 0.5, MURO - AN_X - 6, hm + 1);
        if (hm > 5) { g.fillStyle = c > 0 ? '#173a5c' : '#0f2036'; g.fillRect(AN_X + 9.4, MOL_Y - hm * 0.24, 3, hm * 0.48); }
      }
      // hondas: la goma se tensa al golpear
      for (let s = 0; s < 2; s++) if (hondaLuz[s] > 0) {
        const m1 = s ? -1 : 1, x = v => EJE + m1 * (v - EJE), z = 5 * hondaLuz[s];
        g.strokeStyle = C.blanco; g.lineWidth = 2; g.globalAlpha = hondaLuz[s];
        g.beginPath(); g.moveTo(x(42), 214); g.quadraticCurveTo(x(52 + z * 1.7), 232 - z, x(62), 250.5); g.stroke();
        g.globalCompositeOperation = 'lighter'; g.drawImage(api.halo(C.rosa, 16), x(51) - 16, 219, 32, 32); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      }
      // planetas
      for (let i = 0; i < 3; i++) {
        const P = PLANETAS[i], u = planetaLuz[i];
        g.drawImage(sprPlaneta[i][0], P.x - PLT, P.y - PLT, PLT * 2, PLT * 2);
        const late = u > 0 ? u : !tilt && fase === 'juego' && tarea === 3 && !enMultibola && !(sectores & 8) ? 0.3 + 0.3 * Math.sin(t * 6 + i * 2.1) : 0;
        if (late > 0.02) { g.globalAlpha = Math.min(1, late * 1.4); const z = PLT * (1 + 0.14 * u); g.drawImage(sprPlaneta[i][1], P.x - z, P.y - z, z * 2, z * 2); g.globalAlpha = 1; }
        if (u > 0) { g.strokeStyle = COL_PLANETA[i]; g.lineWidth = 1.4; g.globalAlpha = u * 0.8; g.beginPath(); g.arc(P.x, P.y, P.r + 3 + 17 * (1 - u), 0, TAU); g.stroke(); g.globalAlpha = 1; }
      }

      // bolas y lanzador
      for (const b of bolas) if (b.viva && b.captura) dibujarEspagueti(g, b);
      const yL = CARRIL_Y + potencia * 13;
      g.strokeStyle = '#8f84b8'; g.lineWidth = 1.2; g.lineJoin = 'round'; g.beginPath();
      for (let k = 0; k <= 8; k++) g.lineTo(CARRIL_X + (k % 2 ? 4 : -4), yL + 3 + (alto + 2 - yL - 3) * k / 8);
      g.stroke();
      g.fillStyle = C.ambar; g.fillRect(CARRIL_X - 5, yL, 10, 2.5); g.fillStyle = '#fff3e0'; g.fillRect(CARRIL_X - 5, yL, 10, 0.75);
      for (const b of bolas) if (b.viva && !b.captura) dibujarBola(g, b);

      // palas
      for (let s = 0; s < 2; s++) {
        const p = palas[s], k = Math.round((p.a - A_ARRIBA) / (A_REPOSO - A_ARRIBA) * (N_PALA - 1));
        if (tilt) g.globalAlpha = 0.45;
        g.drawImage(lPalas, k * PC * E, s * PC * E, PC * E, PC * E, p.px - (s ? PC - PPX : PPX), p.py - PPY, PC, PC);
        g.globalAlpha = 1;
      }
      parts.dibujar(g);
      g.drawImage(lFaldon, 0, FALDON_Y, ancho, alto - FALDON_Y);

      // fuerza del lanzador, con la marca de la letra a la que apuntar
      if (potencia > 0) {
        g.fillStyle = 'rgba(7,5,15,0.9)'; g.fillRect(233, 190, 7, 102);
        for (let k = 0; k < 20; k++) { g.fillStyle = k / 20 < potencia ? (k < 8 ? C.verde : k < 14 ? C.ambar : C.rosa) : 'rgba(181,155,255,0.18)'; g.fillRect(234, 286 - k * 5, 5, 3.5); }
        if (tiroCarril >= 0) {
          const y = 289.5 - 100 * P_LETRA[tiroCarril], z = 100 * P_MARGEN;
          g.fillStyle = C.blanco; g.beginPath(); g.moveTo(227, y - 3.5); g.lineTo(232, y); g.lineTo(227, y + 3.5); g.closePath(); g.fill();
          g.strokeStyle = C.blanco; g.lineWidth = 1; g.strokeRect(233.5, y - z, 6, 2 * z);
        }
      }
      if (tilt) { g.fillStyle = 'rgba(7,5,15,0.35)'; g.fillRect(-4, 0, ancho + 8, alto + 4); if (activa) g.drawImage(lDmd, DMD_X, DMD_Y, DMD_W, DMD_H); }
      for (const p of flot) if (p.v) { const k = p.t / p.d; O14.color = p.c; O14.alfa = k < 0.6 ? 1 : (1 - k) / 0.4; api.texto(p.s, p.x, p.y, O14); }

      // final: el horizonte se cierra y solo queda el agujero
      if (fase === 'final') {
        const k = limitar(tFase / 1.2, 0, 1), r = 34 + 236 * Math.pow(1 - k, 1.7);
        g.fillStyle = C.negro; g.beginPath(); g.rect(-8, -8, ancho + 16, alto + 16); g.arc(AGX, AGY, r, 0, TAU, true); g.fill();
        g.strokeStyle = C.rosa; g.lineWidth = 1.5; g.globalAlpha = 0.8 * (1 - k * 0.6); g.beginPath(); g.arc(AGX, AGY, r, 0, TAU); g.stroke(); g.globalAlpha = 1;
      }
      g.restore();

      // marcador
      g.fillStyle = '#07050f'; g.fillRect(0, 0, ancho, 18);
      g.fillStyle = 'rgba(255,106,213,0.45)'; g.fillRect(0, 18, ancho, 1);
      api.texto(tPuntos, 5, -1, O20);
      O16.color = C.ambar; api.texto(tMulti, 188, 0, O16);
      O16.color = C.lila; api.texto(tBolaN, 235, 0, O16);
      if (tPuntos.length < 10) { O14.color = C.gris; O14.alfa = 1; api.texto(tRecord, 126, 1, O14); }
    }

    /* ============================================================ juego */

    return {
      iniciar() {
        for (const b of bolas) { b.viva = false; b.captura = false; b.carril = false; b.extra = 0; b.rastroN = 0; }
        for (const f of palas) { f.a = A_REPOSO; f.w = 0; f.sube = false; f.c = Math.cos(f.a); f.s = Math.sin(f.a); }
        bolaN = 1; finEnviado = false; acum = 0;
        letras = 0; multi = 1; estrellas = 0; tReponer = 0; multibolaLista = false; masa = 1; capturas = 0; sectores = 0; golpesPlanetas = 0; vueltas = 0;
        tMesa = 0; vaivenX = vaivenY = vaivenVX = vaivenVY = 0; tSuelta = 0; olaT = 9; liberadas = 0; bonoTotal = bonoDado = 0;
        molinete.ang = 0; molinete.w = 0; molinete.resto = 0;
        planetaLuz.fill(0); hondaLuz.fill(0); letraLuz.fill(0); estrellaCae.fill(0); calleLuz.fill(0); LUZ.fill(0); META.fill(0);
        tarea = 0; tTarea = 0; tRep = 0; anilloLuz = 0; faseDisco = 0; faseBomb = 0; supernova = false; acum = 0;
        marcador = 0; tPuntos = '0'; tMulti = '×1'; tRecord = 'RÉC ' + miles(api.record);
        for (let k = 0; k < 3; k++) mesa.ponerEstrella(k, true);
        for (const f of flot) f.v = false;
        msj.t = msj.d = 0; msj.prio = 0; cola.prio = -1;
        if (api.demo) {                                  // la demostración arranca con la mesa a medias: en 25 s se ve lo mejor
          letras = 5; estrellas = 7; multibolaLista = true; sectores = 2;
          for (let k = 0; k < 3; k++) mesa.ponerEstrella(k, false);
        }
        parts.vaciar();
        pil.p = 0.75; pil.listo = 0; pil.sostiene.fill(0); pil.espera.fill(-1); pil.descanso = 0; pil.rota = 0;
        empezarBola();
      },

      actualizar(dt) {
        const e = api.entrada;
        tMesa += dt; tFase += dt; olaT += dt;
        msj.t += dt;
        if (msj.t >= msj.d && cola.prio >= 0) { msj.a = cola.a; msj.b = cola.b; msj.d = cola.d; msj.c = cola.c; msj.prio = cola.prio; msj.t = 0; cola.prio = -1; }
        parts.actualizar(dt);
        for (const f of flot) if (f.v) { f.y -= 33 * Math.max(0, 1 - f.t / 0.9) * dt; f.t += dt; if (f.t > f.d) f.v = false; }
        for (let i = 0; i < 3; i++) { planetaLuz[i] = Math.max(0, planetaLuz[i] - dt * 4); estrellaCae[i] = Math.max(0, estrellaCae[i] - dt * 4); }
        for (let i = 0; i < 2; i++) hondaLuz[i] = Math.max(0, hondaLuz[i] - dt * 6);
        for (let i = 0; i < 4; i++) { letraLuz[i] = Math.max(0, letraLuz[i] - dt * 2); calleLuz[i] = Math.max(0, calleLuz[i] - dt * 2); }
        anilloLuz -= dt; tTarea += dt; dmd.t += dt;
        faseDisco += dt * (tilt ? 3 : 18 + (hambre() ? 10 : 0) + (bolas.some(tragada) ? 26 : 0));
        if ((tRep -= dt) <= 0) { tRep = 0.12; reposo(); }
        luces(dt);
        if (marcador !== api.puntos) {
          const d = api.puntos - marcador;
          marcador = d < 20 ? api.puntos : marcador + Math.ceil(d * Math.min(1, dt * 9));
          tPuntos = miles(marcador);
        }
        // vaivén de la mesa tras un empujón
        vaivenVX += (-vaivenX * 900 - vaivenVX * 26) * dt; vaivenVY += (-vaivenY * 900 - vaivenVY * 26) * dt;
        vaivenX += vaivenVX * dt; vaivenY += vaivenVY * dt;

        if (fase === 'final') {
          if (tFase > 1.4 && !finEnviado) { finEnviado = true; api.fin(); }
          return;
        }

        // palas y letras
        const viva = !tilt && fase === 'juego';
        const izq = viva && e.left, der = viva && e.right;
        for (let k = 0; k < 2; k++) {
          const quiere = k ? der : izq, f = palas[k];
          if (quiere && !f.sube) {
            son.tono({ f: 95, f2: 60, dur: 0.05, tipo: 'triangle', vol: 0.07, pan: k ? 0.25 : -0.25 });
            son.ruido({ dur: 0.03, vol: 0.03, filtro: 900, pan: k ? 0.25 : -0.25 });
            if (letras && letras !== 15) letras = k ? ((letras << 1) | (letras >> 3)) & 15 : ((letras >> 1) | (letras << 3)) & 15;
          }
          f.sube = quiere;
        }
        if (e.pulsa('b')) empujar();

        // lanzador
        if (fase === 'juego') {
          let enMuelle = null;
          for (const b of bolas) if (b.viva && b.carril && b.lista) enMuelle = b;
          if (enMuelle && enMuelle.auto > 0) {
            enMuelle.auto -= dt;
            if (enMuelle.auto <= 0) lanzar(enMuelle, az.entre(0.6, 0.95));
          } else if (enMuelle) {
            tEspera += dt;
            const tira = e.a || e.down;
            if (tira) { tirando = true; potencia = Math.min(1, potencia + dt / 1.05); }
            else if (tirando) { tirando = false; lanzar(enMuelle, potencia); potencia = 0; }
            if (tEspera > 45) { tEspera = 0; tirando = false; potencia = 0; lanzar(enMuelle, 0.8); }
          } else if (!(e.a || e.down) || !bolas.some(b => b.viva && b.carril)) { tirando = false; potencia = Math.max(0, potencia - dt * 8); }
        }

        // física a paso fijo
        acum = Math.min(acum + dt, 0.1);
        while (acum >= H) { pasoFisico(H); acum -= H; }

        for (const b of bolas) {
          if (!b.viva) continue;
          b.rastroI = (b.rastroI + 1) % 12; b.rastroX[b.rastroI] = b.x; b.rastroY[b.rastroI] = b.y; if (b.rastroN < 12) b.rastroN++;
          if (b.captura) {
            b.tCap += dt;
            const k = Math.min(1, b.tCap / 0.7);
            b.ang += (7 + 16 * k) * dt;
            const r = b.rad * (1 - k * k);
            b.x = AGX + Math.cos(b.ang) * r; b.y = AGY + Math.sin(b.ang) * r;
          } else if (!b.carril) vigilar(b, dt);
        }
        tSuelta -= dt;
        for (const b of bolas) if (b.viva && b.captura && b.tCap >= b.dCap && tSuelta <= 0) escupir(b);

        if (tSalva > 0) {
          let jugando = false;
          for (const b of bolas) if (b.viva && !b.carril && !b.captura) jugando = true;
          if (jugando) tSalva = Math.max(0, tSalva - dt);
        }
        if (tHorizonte > 0) {
          tHorizonte -= dt;
          if (tHorizonte <= 0) { tHorizonte = 0; enMultibola = vivas() > 1; decir('HAS VUELTO', 'DEL HORIZONTE', 2, C.lila, 3); }
        }
        if (tReponer > 0) {
          tReponer -= dt;
          if (tReponer <= 0) {
            let estorba = false;
            for (const b of bolas) if (b.viva && !b.captura && b.x < EST_X + R + 3 && b.y > EST_Y[0] - 8 && b.y < EST_Y[2] + EST_L + 8) estorba = true;
            if (estorba) tReponer = 0.2;
            else { estrellas = 0; for (let k = 0; k < 3; k++) mesa.ponerEstrella(k, true); son.tono({ f: 330, dur: 0.08, tipo: 'triangle', vol: 0.05, pan: -0.4 }); }
          }
        }

        if (fase === 'bono') {
          const dur = bonoTotal > 0 ? 1.3 : 0;
          if (bonoTotal > 0) {
            const da = Math.min(bonoTotal, Math.floor(bonoTotal * limitar((tFase - 0.35) / 0.8, 0, 1) / 10) * 10);
            if (da > bonoDado) { api.sumar(da - bonoDado); bonoDado = da; }
          }
          if (tFase > dur + 0.9) {
            if (bonoDado < bonoTotal) api.sumar(bonoTotal - bonoDado);
            if (bolaN >= BOLAS) { fase = 'final'; tFase = 0; }
            else { bolaN++; empezarBola(); }
          }
        }
      },

      dibujar,
      piloto,
      fondo,

      pausar() {}, reanudar() {}, terminar() {}, destruir() {},

      /** Solo para pruebas. */
      _prueba: {
        mesa, palas, bolas, molinete, predecir, lanzar,
        estado: () => ({ bolaN, fase, tFase, tilt, letras, multi, estrellas, multibolaLista, enMultibola, tHorizonte, masa, capturas, sectores, golpesPlanetas, anillos, bono, tSalva, potencia, liberadas, vivas: vivas() }),
        poner(o) {
          if ('multibolaLista' in o) multibolaLista = o.multibolaLista;
          if ('sectores' in o) sectores = o.sectores;
          if ('bolaN' in o) bolaN = o.bolaN;
          if ('letras' in o) letras = o.letras;
        },
      },
    };
  },
};

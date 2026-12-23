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
  rastroX: new Float32Array(12), rastroY: new Float32Array(12), rastroN: 0,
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

/** Velocidad de salida (px/s). A partir del 30 %, la bola cae tanto más a la izquierda cuanto más se tira: E, V, A, N. */
const fuerzaLanzador = p => (p < 0.3 ? 338 + 200 * p : Math.sqrt(156000 + (50 + 330 * (p - 0.3)) ** 2) * 1.004);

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
    'B empuja la mesa: sin abusar o TILT',
  ],
  records: [2500000, 1500000, 900000, 500000, 300000],

  crear(api) {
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
    let tMesa = 0, vaivenX = 0, vaivenY = 0, vaivenVX = 0, vaivenVY = 0;

    const molinete = { ang: 0, w: 0, resto: 0 };
    const planetaLuz = new Float32Array(3), hondaLuz = new Float32Array(2), letraLuz = new Float32Array(4), estrellaCae = new Float32Array(3);
    const flot = [];
    for (let i = 0; i < 10; i++) flot.push({ v: false, s: '', x: 0, y: 0, t: 0, d: 1, c: C.blanco });
    const msj = { a: '', b: '', t: 0, d: 0, c: C.ambar, prio: 0 };
    const cola = { a: '', b: '', d: 0, c: C.ambar, prio: -1 };

    const factor = () => (tHorizonte > 0 ? 3 : enMultibola ? 2 : 1);
    const pan = x => limitar((x - EJE) / 160, -0.6, 0.6);
    /** El agujero espera algo: traga aunque la bola llegue rápida. */
    const hambre = () => multibolaLista || sectores === 15 || (enMultibola && supernova);
    function avivar() { if (enMultibola && !supernova) { supernova = true; decir('SUPERNOVA', 'OTRA VEZ LISTA', 1.3, C.blanco, 2); } }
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
      q.v = true; q.s = s; q.x = limitar(x, IZQ + w, MURO - w); q.y = y; q.t = 0; q.d = 0.9; q.c = color;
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
      decir(bolaN === BOLAS ? 'ÚLTIMA BOLA' : 'BOLA ' + bolaN, 'MANTÉN A Y SUELTA', 2, C.lila, 2);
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
      api.destello(C.violeta, 0.35);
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
        multi = Math.min(5, multi + 1);
        puntuar(PTS.nave * multi, EJE, 44, C.ambar);
        decir('¡N-A-V-E!', 'BONUS ×' + multi, 2, C.lila, 3);
        son.arpegio([64, 67, 71, 76, 79], { paso: 0.07, dur: 0.18, tipo: 'triangle', vol: 0.07 });
        son.tono({ f: 1318, dur: 0.3, tipo: 'sine', vol: 0.03, retardo: 0.4 });
        sector(0, 'LILA', C.lila);
        ola(EJE, 57);
      }
    }

    function vueltaAnillo(b) {
      b.tAnillo = 0; anillos++; bono += 3000;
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
        pil.listo += dt;
        if (pil.listo > 0.35) {
          if (potencia < pil.p) Q.a = true;
          else { Q.a = false; pil.listo = -1; pil.p = az.entre(0.42, 0.98); }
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

    /* ============================================================ dibujo (primera versión) */

    const COL_PLANETA = [C.rosa, C.cian, C.ambar];
    const [lMesa, m] = lienzo(ancho, alto);
    function lienzo(w, h) {
      const c = document.createElement('canvas');
      c.width = Math.ceil(w * E); c.height = Math.ceil(h * E);
      const x = c.getContext('2d');
      x.setTransform(E, 0, 0, E, 0, 0);
      return [c, x];
    }
    {
      m.fillStyle = '#0b0719'; m.fillRect(0, 0, ancho, alto);
      m.beginPath(); m.moveTo(IZQ, 340); m.lineTo(IZQ, YC); m.arc(IZQ + RC, YC, RC, Math.PI, 1.5 * Math.PI); m.arc(DER - RC, YC, RC, 1.5 * Math.PI, TAU); m.lineTo(DER, 340);
      m.fillStyle = '#170f33'; m.fill(); m.strokeStyle = C.violeta; m.lineWidth = 2; m.stroke();
      const col = { muro: C.violeta, puerta: C.verde, guia: C.lila, anillo: C.cian, estrellas: C.ambar, cuna: C.cian, calle: C.violeta, honda: C.rosa, cara: C.rosa, diana: 'transparent' };
      m.lineCap = 'round'; m.lineJoin = 'round';
      for (const t of mesa.trazos) {
        m.strokeStyle = col[t.estilo]; m.lineWidth = t.r * 2;
        m.beginPath(); m.moveTo(t.p[0], t.p[1]); for (let i = 2; i < t.p.length; i += 2) m.lineTo(t.p[i], t.p[i + 1]); m.stroke();
      }
      m.strokeStyle = C.cian; m.lineWidth = 3; m.beginPath(); m.arc(AN_CX, YC, AN_R, AN_FIN, 0); m.stroke();
    }

    function dibujar(g) {
      g.drawImage(lMesa, 0, 0, ancho, alto);
      g.strokeStyle = 'rgba(181,155,255,0.3)'; g.beginPath(); g.arc(AGX, AGY, AG_R, 0, TAU); g.stroke();
      g.fillStyle = '#000'; g.beginPath(); g.arc(AGX, AGY, AG_CAP, 0, TAU); g.fill(); g.strokeStyle = C.rosa; g.stroke();
      for (let i = 0; i < 3; i++) { const P = PLANETAS[i]; g.fillStyle = COL_PLANETA[i]; g.globalAlpha = 0.5 + 0.5 * planetaLuz[i]; g.beginPath(); g.arc(P.x, P.y, P.r, 0, TAU); g.fill(); }
      g.globalAlpha = 1;
      for (let i = 0; i < 4; i++) api.texto(LETRAS[i], CARRILES[i], 50, { tam: 16, alinear: 'center', color: letras & (1 << i) ? C.lila : '#5b4c94' });
      for (let k = 0; k < 3; k++) if (mesa.estrellaArriba(k)) { g.fillStyle = C.ambar; g.fillRect(EST_X - 1.2, EST_Y[k], 2.4, EST_L); }
      g.fillStyle = C.cian; const hm = 8 * Math.abs(Math.cos(molinete.ang)); g.fillRect(AN_X + 2, MOL_Y - hm / 2, 18, Math.max(1, hm));
      g.lineCap = 'round';
      for (const f of palas) {
        g.strokeStyle = C.rosa; g.lineWidth = 7;
        g.beginPath(); g.moveTo(f.px, f.py); g.lineTo(f.px + f.lado * f.c * PALA_L, f.py + f.s * PALA_L); g.stroke();
      }
      g.fillStyle = C.lila;
      for (const b of bolas) if (b.viva && !b.captura) { g.beginPath(); g.arc(b.x, b.y, R, 0, TAU); g.fill(); }
      g.fillStyle = C.ambar; g.fillRect(CARRIL_X - 5, CARRIL_Y + potencia * 13, 10, 3);
      parts.dibujar(g);
      for (const f of flot) if (f.v) api.texto(f.s, f.x, f.y - 14 * f.t, { tam: 14, color: f.c, alinear: 'center', alfa: 1 - f.t / f.d });
      if (msj.t < msj.d) { api.texto(msj.a, EJE, 188, { tam: 16, color: msj.c, alinear: 'center' }); api.texto(msj.b, EJE, 201, { tam: 16, color: msj.c, alinear: 'center', max: 104 }); }
      g.fillStyle = 'rgba(7,5,15,0.85)'; g.fillRect(0, 0, ancho, 20);
      api.texto(miles(api.puntos), 6, 0, { tam: 20, color: C.blanco });
      api.texto('×' + multi, 180, 2, { tam: 16, color: C.ambar, alinear: 'right' });
      api.texto('BOLA ' + bolaN, 234, 2, { tam: 16, color: C.lila, alinear: 'right' });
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
        planetaLuz.fill(0); hondaLuz.fill(0); letraLuz.fill(0); estrellaCae.fill(0);
        for (let k = 0; k < 3; k++) mesa.ponerEstrella(k, true);
        for (const f of flot) f.v = false;
        msj.t = msj.d = 0; msj.prio = 0; cola.prio = -1;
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
        for (const f of flot) if (f.v) { f.t += dt; if (f.t > f.d) f.v = false; }
        for (let i = 0; i < 3; i++) { planetaLuz[i] = Math.max(0, planetaLuz[i] - dt * 4); estrellaCae[i] = Math.max(0, estrellaCae[i] - dt * 4); }
        for (let i = 0; i < 2; i++) hondaLuz[i] = Math.max(0, hondaLuz[i] - dt * 6);
        for (let i = 0; i < 4; i++) letraLuz[i] = Math.max(0, letraLuz[i] - dt * 2);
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

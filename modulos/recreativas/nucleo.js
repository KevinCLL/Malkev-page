/**
 * Núcleo de las recreativas de La Malkevnia.
 *
 * Todo lo que comparten las máquinas: pantalla con aspecto CRT, mando virtual,
 * máquina de estados de recreativa (atracción → título → partida → pausa → fin →
 * iniciales → salón de la fama), récords en localStorage y sonido sintetizado.
 *
 * Un juego solo describe su partida (ver README, «Escribir un juego nuevo»):
 *
 *   export default {
 *     id, titulo, subtitulo, descripcion, color, ancho: 320, alto: 240,
 *     mando: { direcciones: 'cuatro', botones: { a: 'Disparar', b: 'Escudo' } },
 *     instrucciones: ['◀ ▶ ▲ ▼ mueve', 'A dispara · B escudo'],
 *     crear(api) { return { iniciar() {}, actualizar(dt) {}, dibujar(g) {}, piloto(dt) {} }; },
 *   };
 *
 * Si preparar el juego cuesta (fondos, hojas de imágenes), `*crear(api)` puede ser un generador con un `yield` entre
 * faena y faena: quien aloje la máquina la crea a ratos, sin parar la página (opts.aplazar y ctl.preparar). Cada `yield`
 * devuelve true si hay prisa: entonces, lo que no haga falta para empezar se deja para cuando se pida.
 *
 * Sin dependencias. Solo hace falta un <canvas>.
 */

export const BOTONES = Object.freeze(['left', 'right', 'up', 'down', 'a', 'b', 'start']);

export const PALETA = Object.freeze({
  negro: '#07050f', noche: '#110b22', casco: '#1c1436', borde: '#3a2d66',
  violeta: '#b59bff', lila: '#dcd0ff', cian: '#7fd6ff', rosa: '#ff6ad5',
  ambar: '#ffc27a', verde: '#8affc1', rojo: '#ff6b81', blanco: '#f6f2ff', gris: '#8f84b8',
});

const FUENTE = '"VT323", "JetBrains Mono", ui-monospace, monospace';
let encoge = 0, metro = null;
/**
 * La letra de la recreativa a ese tamaño, para `ctx.font`. VT323 es muy estrecha y los marcadores cuentan con eso: si no ha llegado (un bloqueador,
 * una red lenta), la de reserva va más pequeña para ocupar lo mismo. En cuanto llega, deja de mirarlo.
 */
export function letra(tam) {
  if (encoge !== 1) {
    metro ??= lienzo(1, 1).getContext('2d'); metro.font = `100px ${FUENTE}`;
    encoge = AVANCE * 100 / metro.measureText('0').width; if (!(encoge < 0.95)) encoge = 1;
  }
  return `${encoge === 1 ? tam : (tam * encoge).toFixed(2)}px ${FUENTE}`;
}

// medidas de VT323, en partes del tamaño: lo que avanza cada letra, y del punto pedido al renglón
const AVANCE = 0.4, RENGLON = { top: 0.8, middle: 0.3, bottom: -0.2, alphabetic: 0 };

const ARRIBA = ['....#....', '...###...', '..#####..', '.#######.', '#########'];
/**
 * Signos a puntos. VT323 no los trae, y escritos saldrían con los de cada sistema: en el iPhone, emojis.
 * `pantalla.texto` los pinta solo donde los encuentra; el mando del móvil los lleva en sus botones.
 */
export const SIGNOS = Object.freeze({
  '▲': ARRIBA, '▼': [...ARRIBA].reverse(),
  '◀': ['....#', '...##', '..###', '.####', '#####', '.####', '..###', '...##', '....#'], '▶': ['#....', '##...', '###..', '####.', '#####', '####.', '###..', '##...', '#....'],
  '♥': ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'],
  '✕': ['##...##', '###.###', '.#####.', '..###..', '.#####.', '###.###', '##...##'],
});
const HAY_SIGNO = new RegExp(`[${Object.keys(SIGNOS).join('')}]`), CADA_SIGNO = new RegExp(HAY_SIGNO, 'g');
/** Pinta un signo con su esquina en (x, y) y puntos de lado q. */
export function signo(g, s, x, y, q) {
  SIGNOS[s].forEach((fila, j) => {
    for (let i = 0, n = 1; i < fila.length; i += n, n = 1) { while (fila[i + n] === fila[i]) n++; if (fila[i] === '#') g.fillRect(x + i * q, y + j * q, n * q, q); }
  });
}

/* ------------------------------------------------------------------ teclado */

const TECLAS = {
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  Space: 'a', KeyZ: 'a', KeyJ: 'a',
  KeyX: 'b', KeyK: 'b', KeyC: 'b',
  Enter: 'start', NumpadEnter: 'start', KeyP: 'start',
};

/** Traduce `KeyboardEvent.code` a un botón del mando virtual (o null). */
export function teclaABoton(code) { return TECLAS[code] || null; }

/** Texto de ayuda con las teclas, para el anfitrión. */
export const AYUDA_TECLADO = 'Flechas o WASD: mover · Espacio/Z: A · X: B · Intro: START';

/* ------------------------------------------------------------------ utilidades */

/** Generador pseudoaleatorio con semilla (mulberry32). r() → [0, 1). */
export function crearAzar(semilla = (Math.random() * 2 ** 32) >>> 0) {
  let s = semilla >>> 0;
  const r = () => {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.entre = (a, b) => a + (b - a) * r();
  r.entero = (a, b) => Math.floor(a + (b - a + 1) * r()); // ambos incluidos
  r.elegir = arr => arr[Math.floor(r() * arr.length)];
  r.signo = () => (r() < 0.5 ? -1 : 1);
  r.semilla = () => s;
  return r;
}

/** '#rrggbb' + alfa → 'rgba(r,g,b,a)'. Acepta también '#rgb'. */
export function rgba(hex, a = 1) {
  let h = String(hex).replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export const limitar = (v, a, b) => (v < a ? a : v > b ? b : v);
export const mezclar = (a, b, t) => a + (b - a) * t;

function lienzo(w, h) {
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    return c;
  }
  return new OffscreenCanvas(w, h);
}

const halos = new Map();
/**
 * Brillo radial precalculado (para pintar con globalCompositeOperation = 'lighter').
 * Devuelve un canvas de 2·radio × 2·radio en px lógicos ×2 (dibújalo con drawImage(h, x - r, y - r, 2r, 2r)).
 */
export function halo(color, radio = 8) {
  const k = color + '|' + radio;
  let c = halos.get(k);
  if (c) return c;
  const s = Math.max(4, Math.ceil(radio * 2 * 2));
  c = lienzo(s, s);
  const g = c.getContext('2d', { willReadFrequently: true });   // se pinta una vez: con el procesador, Chrome no prepara programas para ello
  const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  gr.addColorStop(0, rgba(color, 1));
  gr.addColorStop(0.25, rgba(color, 0.55));
  gr.addColorStop(0.6, rgba(color, 0.14));
  gr.addColorStop(1, rgba(color, 0));
  g.fillStyle = gr;
  g.fillRect(0, 0, s, s);
  if (halos.size > 200) halos.clear();
  halos.set(k, c);
  return c;
}

/* ------------------------------------------------------------------ pantalla */

/**
 * Prepara un canvas como pantalla de recreativa.
 * El canvas queda a ancho·escala × alto·escala píxeles; se dibuja en coordenadas lógicas.
 */
export function crearPantalla(canvas, { ancho = 320, alto = 240, escala = 2, crt = true } = {}) {
  escala = Math.max(1, Math.round(escala));
  canvas.width = ancho * escala;
  canvas.height = alto * escala;
  const W = canvas.width, H = canvas.height;
  // La nave pinta los lienzos con el procesador mientras carga; decirlo aquí deja en la gráfica este, que se repinta sin parar.
  const g = canvas.getContext('2d', { willReadFrequently: false });

  // el monitor viejo, solo si se pide: líneas de barrido (la última fila de cada línea lógica, oscurecida)…
  let lineas = null, vineta = null;
  if (crt) {
    const patron = lienzo(1, Math.max(2, escala)), p = patron.getContext('2d');
    p.fillStyle = escala >= 2 ? 'rgba(0,0,0,0.34)' : 'rgba(0,0,0,0.2)';
    p.fillRect(0, patron.height - 1, 1, 1);
    lineas = g.createPattern(patron, 'repeat');
    // …y viñeta y reflejo del cristal, que se pintan una vez
    vineta = lienzo(W, H);
    const v = vineta.getContext('2d');
    const r = Math.hypot(W, H) / 2;
    const gr = v.createRadialGradient(W / 2, H / 2, r * 0.45, W / 2, H / 2, r);
    gr.addColorStop(0, 'rgba(0,0,0,0)');
    gr.addColorStop(0.7, 'rgba(0,0,0,0.22)');
    gr.addColorStop(1, 'rgba(0,0,0,0.62)');
    v.fillStyle = gr;
    v.fillRect(0, 0, W, H);
    const br = v.createLinearGradient(0, 0, W * 0.6, H * 0.7);
    br.addColorStop(0, 'rgba(220,210,255,0.06)');
    br.addColorStop(0.5, 'rgba(220,210,255,0)');
    v.fillStyle = br;
    v.fillRect(0, 0, W, H);
  }

  const reset = () => {
    g.setTransform(escala, 0, 0, escala, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.shadowBlur = 0;
    g.shadowColor = 'transparent';
    g.filter = 'none';
    g.lineWidth = 1;
    g.lineCap = 'butt';
    g.lineJoin = 'miter';
    g.setLineDash([]);
    g.textAlign = 'left';
    g.textBaseline = 'top';
    g.imageSmoothingEnabled = false;
  };

  // cada signo, centrado en el hueco que le deja el texto y encajado en los píxeles de la pantalla
  const encajar = v => Math.round(v * escala) / escala;
  function signos(s, x, y, tam, alinear, max) {
    const w = AVANCE * tam * s.length, k = max && w > max ? max / w : 1, q = Math.max(1, Math.round(tam / 14 * escala)) / escala;
    x -= alinear === 'center' ? w * k / 2 : alinear === 'right' ? w * k : 0; y -= tam * 0.28;   // la mitad de una mayúscula
    for (let i = 0; i < s.length; i++) { const f = SIGNOS[s[i]]; if (f) signo(g, s[i], encajar(x + (i + 0.5) * AVANCE * tam * k - f[0].length * q / 2), encajar(y - f.length * q / 2), q); }
  }

  const p = {
    canvas, g, ancho, alto, escala, crt,
    reset,
    /** Empieza un fotograma: transformación lógica y fondo. */
    inicio(color = PALETA.negro) {
      reset();
      g.fillStyle = color;
      g.fillRect(0, 0, ancho, alto);
    },
    /** Termina el fotograma: barrido, viñeta y banda de interferencia. */
    fin(t = 0) {
      if (!crt) return;
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      g.shadowBlur = 0;
      g.fillStyle = lineas;
      g.fillRect(0, 0, W, H);
      g.drawImage(vineta, 0, 0);
      // banda tenue que baja despacio, como en los monitores viejos
      const y = ((t * 0.09) % 1.3 - 0.15) * H, bh = H * 0.12;
      const gr = g.createLinearGradient(0, y, 0, y + bh);
      gr.addColorStop(0, 'rgba(200,180,255,0)');
      gr.addColorStop(0.5, 'rgba(200,180,255,0.035)');
      gr.addColorStop(1, 'rgba(200,180,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, y, W, bh);
      g.restore();
    },
    /**
     * Texto con la fuente de la recreativa (VT323).
     * o: { tam=16, color, alinear='left'|'center'|'right', base='top'|'middle'|'bottom'|'alphabetic',
     *      brillo=0..1 (halo del color), alfa=1, sombra=false, max (ancho máximo) }
     */
    texto(s, x, y, o = {}) {
      const { tam = 16, color = PALETA.blanco, alinear = 'left', base = 'top', brillo = 0, alfa = 1, sombra = false, max } = o;
      g.save();
      g.font = letra(tam);
      g.textAlign = alinear;
      g.textBaseline = 'alphabetic'; y += RENGLON[base] * tam;   // con la letra de reserva, los textos se quedan en su renglón
      g.globalAlpha *= alfa;
      s = String(s);
      const todo = HAY_SIGNO.test(s) ? s : ''; if (todo) s = s.replace(CADA_SIGNO, ' ');
      if (sombra) {
        g.fillStyle = 'rgba(0,0,0,0.7)';
        if (max) g.fillText(s, x + 1, y + 1, max); else g.fillText(s, x + 1, y + 1);
        if (todo) signos(todo, x + 1, y + 1, tam, alinear, max);
      }
      if (brillo) { g.shadowColor = color; g.shadowBlur = 7 * escala * brillo; }
      g.fillStyle = color;
      if (max) g.fillText(s, x, y, max); else g.fillText(s, x, y);
      if (todo) signos(todo, x, y, tam, alinear, max);
      g.restore();
    },
    /** Ancho en px lógicos de un texto. */
    medir(s, tam = 16) {
      g.save();
      g.font = letra(tam);
      const w = g.measureText(String(s).replace(CADA_SIGNO, ' ')).width;
      g.restore();
      return w;
    },
    /** Activa el halo de neón para lo que se pinte después (shadowBlur). Úsalo con moderación. */
    brillo(color, fuerza = 1) { g.shadowColor = color; g.shadowBlur = 7 * escala * fuerza; },
    sinBrillo() { g.shadowBlur = 0; g.shadowColor = 'transparent'; },
  };
  reset();
  return p;
}

/* ------------------------------------------------------------------ mando */

/** Estado de los 7 botones con flancos (pulsado / soltado en este fotograma). */
export class Mando {
  constructor() {
    this.estado = Object.fromEntries(BOTONES.map(b => [b, false]));
    this._pulsados = new Set();
    this._soltados = new Set();
  }
  bajar(b) { if (!this.estado[b]) { this.estado[b] = true; this._pulsados.add(b); } }
  subir(b) { if (this.estado[b]) { this.estado[b] = false; this._soltados.add(b); } }
  /** true solo en el fotograma en que se pulsó. */
  pulsa(b) { return this._pulsados.has(b); }
  /** true solo en el fotograma en que se soltó. */
  suelta(b) { return this._soltados.has(b); }
  /** true mientras está pulsado. */
  mantiene(b) { return !!this.estado[b]; }
  get left() { return this.estado.left; }
  get right() { return this.estado.right; }
  get up() { return this.estado.up; }
  get down() { return this.estado.down; }
  get a() { return this.estado.a; }
  get b() { return this.estado.b; }
  get start() { return this.estado.start; }
  /** -1, 0 o 1 en horizontal (derecha +). */
  get x() { return (this.estado.right ? 1 : 0) - (this.estado.left ? 1 : 0); }
  /** -1, 0 o 1 en vertical (abajo +, como el canvas). */
  get y() { return (this.estado.down ? 1 : 0) - (this.estado.up ? 1 : 0); }
  limpiar() { this._pulsados.clear(); this._soltados.clear(); }
  soltarTodo() { for (const b of BOTONES) this.subir(b); }
  /** Aplica de golpe un objeto { left: true, a: true, ... } (lo que no aparece se suelta). */
  aplicar(quiere = {}) { for (const b of BOTONES) (quiere[b] ? this.bajar(b) : this.subir(b)); }
}

/* ------------------------------------------------------------------ efectos */

/**
 * Textos que flotan encima de otro que aún se ve, y así no se lee ninguno: se queda el que más vida tiene por delante y el otro se va en
 * una décima. Cada texto es { s, x, y, t, d, tam }, centrado en `x`, y `vivos` son los que hay en pantalla. Devuelve false si el que
 * sobra es el nuevo. `margen`: píxeles de más con los de encima, si los nuevos suben más deprisa que los viejos.
 */
export function relevar(nuevo, vivos, margen = 0) {
  const tam = o => o.tam || 14, medio = o => o.s.length * tam(o) * 0.2;
  const pisados = vivos.filter(o => {
    const alto = (tam(o) + tam(nuevo)) * 0.36, sube = nuevo.y - o.y;
    return o !== nuevo && Math.abs(o.x - nuevo.x) < medio(o) + medio(nuevo) && sube > -alto && sube < alto + margen;
  });
  if (pisados.some(o => o.d - o.t > nuevo.d)) return false;
  for (const o of pisados) o.d = Math.min(o.d, o.t + 0.1);
  return true;
}

/** Campo de estrellas en capas, envolvente. */
export function crearEstrellas(ancho, alto, { n = 90, azar = Math.random, colores = ['#ffffff', '#dcd0ff', '#b59bff', '#7fd6ff', '#ffc27a'] } = {}) {
  const e = [];
  for (let i = 0; i < n; i++) {
    const z = 0.15 + azar() * 0.85;
    e.push({ x: azar() * ancho, y: azar() * alto, z, c: colores[Math.floor(azar() * colores.length)], f: azar() * 6.28 });
  }
  return {
    lista: e,
    /** vx, vy en px/s para la capa más cercana (z = 1); las lejanas van más despacio. */
    actualizar(dt, vx = 0, vy = 0) {
      for (const s of e) {
        s.x += vx * s.z * dt; s.y += vy * s.z * dt;
        if (s.x < 0) s.x += ancho; else if (s.x >= ancho) s.x -= ancho;
        if (s.y < 0) s.y += alto; else if (s.y >= alto) s.y -= alto;
      }
    },
    dibujar(g, t = 0, alfa = 1) {
      for (const s of e) {
        g.globalAlpha = alfa * (0.25 + 0.75 * s.z) * (0.7 + 0.3 * Math.sin(t * 2.3 + s.f));
        g.fillStyle = s.c;
        const k = s.z > 0.8 ? 2 : 1;
        g.fillRect(Math.floor(s.x), Math.floor(s.y), k, k);
      }
      g.globalAlpha = 1;
    },
  };
}

/** Sistema de partículas con reserva fija (sin basura por fotograma). Se pinta en modo 'lighter'. */
export function crearParticulas(max = 400) {
  const P = [];
  for (let i = 0; i < max; i++) P.push({ v: false, x: 0, y: 0, vx: 0, vy: 0, t: 0, d: 1, c: '#fff', s: 1, gr: 0, fr: 0 });
  let libre = 0, vivas = 0;
  return {
    get cuantas() { return vivas; },
    /**
     * o: { n=10, vel=60, velMin=0, angulo=0, apertura=2π, vida=0.6, color | colores[], tam=2, gravedad=0, friccion=0, azar }
     */
    emitir(x, y, o = {}) {
      const { n = 10, vel = 60, velMin = 0, angulo = 0, apertura = Math.PI * 2, vida = 0.6, color = '#ffffff', colores = null, tam = 2, gravedad = 0, friccion = 0, azar = Math.random } = o;
      for (let i = 0; i < n; i++) {
        let p = null;
        for (let k = 0; k < max; k++) { const q = P[(libre + k) % max]; if (!q.v) { p = q; libre = (libre + k + 1) % max; break; } }
        if (!p) { p = P[libre]; libre = (libre + 1) % max; } else vivas++;
        const a = angulo + (azar() - 0.5) * apertura, sp = velMin + (vel - velMin) * azar();
        p.v = true; p.x = x; p.y = y; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp;
        p.t = 0; p.d = vida * (0.6 + 0.8 * azar()); p.c = colores ? colores[Math.floor(azar() * colores.length)] : color;
        p.s = tam; p.gr = gravedad; p.fr = friccion;
      }
    },
    actualizar(dt) {
      for (const p of P) {
        if (!p.v) continue;
        p.t += dt;
        if (p.t >= p.d) { p.v = false; vivas--; continue; }
        if (p.fr) { const k = Math.max(0, 1 - p.fr * dt); p.vx *= k; p.vy *= k; }
        p.vy += p.gr * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
    },
    dibujar(g) {
      const op = g.globalCompositeOperation;
      g.globalCompositeOperation = 'lighter';
      for (const p of P) {
        if (!p.v) continue;
        const k = 1 - p.t / p.d;
        g.globalAlpha = k;
        g.fillStyle = p.c;
        const s = Math.max(1, p.s * (0.5 + 0.5 * k));
        g.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      }
      g.globalAlpha = 1;
      g.globalCompositeOperation = op;
    },
    vaciar() { for (const p of P) p.v = false; vivas = 0; },
  };
}

/* ------------------------------------------------------------------ sonido */

let AC = null, maestro = null, bufRuido = null;
// Las voces de los juegos son flojas (0,03 a 0,1): sin esta ganancia quedan 20 dB por debajo del ambiente de la nave.
const GANANCIA = 5;
let volumenGlobal = 0.45, silencioGlobal = false, contextoExterno = null, destinoExterno = null;

/**
 * Configura el sonido de todas las máquinas. Llamar antes de la primera pulsación si quieres
 * compartir un AudioContext o mandar la salida a otro nodo.
 * { contexto: AudioContext | () => AudioContext, destino: AudioNode | () => AudioNode, volumen: 0..1, silencio: bool }
 * Si `contexto()` devuelve null la máquina calla y vuelve a preguntar en la siguiente pulsación.
 * (En la nave: contexto: () => M.audio.context(), destino: () => M.audio.bus('efectos').)
 */
export function configurarSonido({ contexto, destino, volumen, silencio } = {}) {
  if (contexto) contextoExterno = contexto;
  if (destino) destinoExterno = destino;
  if (typeof volumen === 'number') { volumenGlobal = limitar(volumen, 0, 1); if (maestro && !silencioGlobal) maestro.gain.setTargetAtTime(volumenGlobal * GANANCIA, AC.currentTime, 0.05); }
  if (typeof silencio === 'boolean') { silencioGlobal = silencio; if (maestro) maestro.gain.setTargetAtTime(silencio ? 0 : volumenGlobal * GANANCIA, AC.currentTime, 0.05); }
}

/** Crea o reanuda el AudioContext. Tiene que ocurrir dentro de un gesto del usuario. */
export function asegurarAudio() {
  try {
    if (!AC) {
      const ext = typeof contextoExterno === 'function' ? contextoExterno() : contextoExterno;
      const C = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (contextoExterno ? !ext : !C) return null;   // el anfitrión aún no tiene audio: se reintenta en la próxima pulsación
      AC = ext || new C();
      maestro = AC.createGain();
      maestro.gain.value = silencioGlobal ? 0 : volumenGlobal * GANANCIA;
      const comp = AC.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.2;
      let dest = typeof destinoExterno === 'function' ? destinoExterno() : destinoExterno;
      if (!dest || dest.context !== AC) dest = AC.destination;
      maestro.connect(comp).connect(dest);
      bufRuido = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate);
      const d = bufRuido.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (AC.state === 'suspended') AC.resume().catch(() => {});
  } catch (e) { console.warn('recreativas: sin audio', e); }
  return AC;
}

/** 'C4' / número MIDI → frecuencia en Hz. */
export function frecuencia(nota) {
  if (typeof nota === 'number') return 440 * Math.pow(2, (nota - 69) / 12);
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(nota);
  if (!m) return 440;
  const base = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return frecuencia(12 * (Number(m[3]) + 1) + base);
}

/** Sintetizador de una máquina: tono, ruido y arpegio. Empieza en silencio: `_audible(true)` para que suene. */
export function crearSonido() {
  let salida = null, audible = false;
  const vivo = () => !!AC && audible && !silencioGlobal && AC.state === 'running';
  const nodo = () => {
    if (!AC) return null;
    if (!salida) { salida = AC.createGain(); salida.gain.value = audible ? 1 : 0; salida.connect(maestro); }
    return salida;
  };
  const inicio = (en, retardo) => (typeof en === 'number' ? Math.max(en, AC.currentTime) : AC.currentTime + (retardo || 0));
  const panear = (fuente, pan) => {
    if (!pan || !AC.createStereoPanner) return fuente;
    const p = AC.createStereoPanner(); p.pan.value = limitar(pan, -1, 1); fuente.connect(p); return p;
  };
  const s = {
    /** AudioContext (o null si aún no hubo gesto). */
    get ctx() { return AC; },
    /** GainNode de esta máquina (para música propia). null sin AudioContext. */
    get salida() { return nodo(); },
    /** true si lo que suene ahora se va a oír. */
    get activo() { return vivo(); },
    /** Reloj del audio en segundos (o performance.now() si no hay audio). */
    ahora() { return AC ? AC.currentTime : performance.now() / 1000; },
    /**
     * Tono simple. { f=440, f2 (desliza hasta), dur=0.12, tipo='square'|'sine'|'triangle'|'sawtooth',
     *   vol=0.12, ataque=0.004, retardo=0, en (tiempo absoluto del AudioContext), pan=-1..1 }
     */
    tono({ f = 440, f2 = null, dur = 0.12, tipo = 'square', vol = 0.12, ataque = 0.004, retardo = 0, en, pan = 0 } = {}) {
      if (!vivo()) return;
      const t0 = inicio(en, retardo);
      const o = AC.createOscillator();
      o.type = tipo;
      o.frequency.setValueAtTime(f, t0);
      if (f2) o.frequency.exponentialRampToValueAtTime(Math.max(1, f2), t0 + dur);
      const gn = AC.createGain();
      gn.gain.setValueAtTime(0.0001, t0);
      gn.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + Math.max(0.001, ataque));
      gn.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(ataque + 0.01, dur));
      o.connect(gn);
      panear(gn, pan).connect(nodo());
      o.start(t0);
      o.stop(t0 + dur + 0.05);
    },
    /**
     * Ruido filtrado (explosiones, motores, golpes). { dur=0.3, vol=0.15, filtro=1800, filtro2 (desliza hasta),
     *   tipo='lowpass'|'bandpass'|'highpass', q=0.8, retardo=0, en, pan }
     */
    ruido({ dur = 0.3, vol = 0.15, filtro = 1800, filtro2 = null, tipo = 'lowpass', q = 0.8, retardo = 0, en, pan = 0 } = {}) {
      if (!vivo()) return;
      const t0 = inicio(en, retardo);
      const src = AC.createBufferSource();
      src.buffer = bufRuido;
      const f = AC.createBiquadFilter();
      f.type = tipo; f.Q.value = q;
      f.frequency.setValueAtTime(filtro, t0);
      if (filtro2) f.frequency.exponentialRampToValueAtTime(Math.max(20, filtro2), t0 + dur);
      const gn = AC.createGain();
      gn.gain.setValueAtTime(Math.max(0.0002, vol), t0);
      gn.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f).connect(gn);
      panear(gn, pan).connect(nodo());
      src.start(t0, Math.random() * 1.5, dur + 0.05);
    },
    /** Arpegio rápido de notas (MIDI o 'C5'), útil para premios. */
    arpegio(notas, { paso = 0.06, dur = 0.1, tipo = 'square', vol = 0.1, retardo = 0 } = {}) {
      notas.forEach((n, i) => s.tono({ f: frecuencia(n), dur, tipo, vol, retardo: retardo + i * paso }));
    },
    _audible(v) {
      audible = !!v;
      if (salida && AC) salida.gain.setTargetAtTime(audible ? 1 : 0, AC.currentTime, 0.04);
    },
    _cerrar() { try { salida?.disconnect(); } catch {} salida = null; audible = false; },
  };
  return s;
}

/* ------------------------------------------------------------------ récords */

const CLAVE = 'malkevnia:recreativas:';
const memoria = new Map();
const deFabrica = new Map();   // marcas de fábrica de cada juego: da igual quién las pida primero
const NOMBRES_BASE = ['MKV', 'NAV', 'IZR', 'THL', 'OPL'];
export const ALFABETO = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ0123456789-.';

function basePorDefecto(base) {
  const b = Array.isArray(base) && base.length ? base : [5000, 4000, 3000, 2000, 1000];
  return NOMBRES_BASE.map((n, i) => ({ n, p: Math.round(b[i] ?? b[b.length - 1] * (1 - i * 0.15)), f: '' }));
}

const valido = r => r && typeof r.n === 'string' && Number.isFinite(r.p);

/** Tabla de récords de un juego (5 entradas, de mayor a menor): [{ n: 'MKV', p: 5000, f: '2026-11-06' }]. */
export function leerRecords(id, base) {
  if (Array.isArray(base) && base.length) {
    if (!deFabrica.has(id) && memoria.get(id)?.deFabrica) memoria.delete(id);
    deFabrica.set(id, base);
  }
  if (memoria.has(id)) return memoria.get(id).map(r => ({ ...r }));
  let lista = null;
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE + id));
    if (Array.isArray(v)) lista = v.filter(valido).map(r => ({ n: r.n.slice(0, 3), p: Math.max(0, Math.round(r.p)), f: r.f || '' }));
  } catch {}
  const guardada = !!(lista && lista.length);
  if (!guardada) lista = basePorDefecto(deFabrica.get(id));
  lista.sort((a, b) => b.p - a.p);
  lista = lista.slice(0, 5);
  lista.deFabrica = !guardada;
  memoria.set(id, lista);
  return lista.map(r => ({ ...r }));
}

/** Puesto (0..4) que tendría esa puntuación, o -1 si no entra. */
export function puestoEnRecords(id, puntos, base) {
  if (!(puntos > 0)) return -1;
  const l = leerRecords(id, base);
  const i = l.findIndex(r => puntos > r.p);
  return i >= 0 ? i : l.length < 5 ? l.length : -1;
}

/** Guarda una puntuación. Devuelve el puesto (0..4) o -1. Emite 'recreativas:record' en window. */
export function guardarRecord(id, nombre, puntos, base) {
  const puesto = puestoEnRecords(id, puntos, base);
  if (puesto < 0) return -1;
  const l = leerRecords(id, base);
  const hoy = new Date();
  const f = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  l.splice(puesto, 0, { n: String(nombre).slice(0, 3), p: Math.round(puntos), f });
  l.length = Math.min(l.length, 5);
  memoria.set(id, l);
  try { localStorage.setItem(CLAVE + id, JSON.stringify(l)); } catch {}
  try { localStorage.setItem(CLAVE + '_iniciales', String(nombre).slice(0, 3)); } catch {}
  try { window.dispatchEvent(new CustomEvent('recreativas:record', { detail: { id, nombre, puntos: Math.round(puntos), puesto } })); } catch {}
  return puesto;
}

/** Borra los récords guardados de un juego (vuelven los de fábrica). */
export function borrarRecords(id) {
  memoria.delete(id);
  try { localStorage.removeItem(CLAVE + id); } catch {}
}

function ultimasIniciales() {
  try {
    const v = localStorage.getItem(CLAVE + '_iniciales');
    if (v && v.length === 3) return v.split('').map(c => (ALFABETO.includes(c) ? c : 'A'));
  } catch {}
  return ['A', 'A', 'A'];
}

/* ------------------------------------------------------------------ fuentes */

/** Añade VT323 (Google Fonts) si la página no la tiene y espera a que cargue (máx. `espera` ms). */
export function cargarFuentes(espera = 2500) {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve(false);
  const ya = [...document.querySelectorAll('link[rel="stylesheet"]')].some(l => /VT323/.test(l.href));
  if (!ya) {
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=VT323&display=swap';
    l.dataset.recreativas = 'fuentes';
    document.head.appendChild(l);
  }
  return Promise.race([
    document.fonts.load('16px "VT323"').then(f => f.length > 0).catch(() => false),
    new Promise(r => setTimeout(() => r(false), espera)),
  ]);
}

/* ------------------------------------------------------------------ máquina */

/** Ficha pública de un juego (lo que devuelve listGames()). */
export function fichaDe(def) {
  const ancho = def.ancho ?? 320, alto = def.alto ?? 240;
  return {
    id: def.id,
    titulo: def.titulo,
    subtitulo: def.subtitulo || '',
    descripcion: def.descripcion || '',
    color: def.color || PALETA.violeta,
    colores: def.colores || [def.color || PALETA.violeta, PALETA.violeta],
    ancho, alto,
    orientacion: alto > ancho ? 'vertical' : 'horizontal',
    mando: { direcciones: 'cuatro', botones: { a: 'Acción' }, ...(def.mando || {}) },
    instrucciones: def.instrucciones || [],
    records: def.records || null,
    musica: !!def.musica,   // trae su propia música: quien lo aloje debe callar la suya
  };
}

const ORDINAL = ['1º', '2º', '3º', '4º', '5º'];

/**
 * Monta un juego en un canvas y devuelve su controlador:
 * { update(dt, pintar=true), input(evt), setActive(bool), pause(), setSound(bool), preparar(ms), dispose(), state, active, score, info, highscores() }
 * opts: { escala=2, crt=true, sonido=true, semilla, aplazar=false, onEstado(estado, anterior),
 *         onFin({ id, titulo, puntos, record }), onRecord({ id, nombre, puntos, puesto }) }
 * Con `aplazar`, el juego no se crea todavía: lo hace `preparar(ms)`, que trabaja ese rato y devuelve true cuando ya está.
 * Mientras tanto la máquina enseña su título; si alguien se sienta antes, se termina de golpe.
 * Al acabar cada partida (nunca en la demo) emite en window
 *   CustomEvent('malkevnia:arcade', { detail: { game, name, score, record } }).
 */
export function crearMaquina(def, canvas, opts = {}) {
  if (!def || typeof def.crear !== 'function') throw new Error('recreativas: definición de juego no válida');
  const info = fichaDe(def);
  const { ancho, alto } = info;
  const pantalla = crearPantalla(canvas, { ancho, alto, escala: opts.escala ?? 2, crt: opts.crt ?? true });
  const g = pantalla.g;
  const mando = new Mando(), mandoDemo = new Mando();
  const sonido = crearSonido();
  const azar = crearAzar(opts.semilla);
  const fondoEstrellas = crearEstrellas(ancho, alto, { n: Math.round((ancho * alto) / 900), azar });
  const base = def.records;
  const soloLados = info.mando.direcciones === 'horizontal';

  let estado = 'atraccion', activo = false, sonidoOn = opts.sonido !== false;
  let t = 0, tEstado = 0, pagina = 0, tPagina = 0;
  let puntos = 0, tPartida = 0, enDemo = false, finPedido = false;
  let temblorPx = 0, temblorT = 0, temblorDur = 0, destelloColor = null, destelloT = 0, destelloDur = 0;
  let records = leerRecords(def.id, base), puestoNuevo = -1, nombre = ultimasIniciales(), cursor = 0;
  let error = null, destruida = false;

  const api = {
    ancho, alto, g, pantalla, sonido, azar, PALETA, letra,
    /** Mando que manda ahora (el del jugador, o el del piloto automático en la demo). */
    get entrada() { return enDemo ? mandoDemo : mando; },
    get puntos() { return puntos; },
    set puntos(v) { puntos = Math.max(0, Math.round(v) || 0); },
    sumar(n) { puntos = Math.max(0, Math.round(puntos + n) || 0); return puntos; },
    get record() { return records[0]?.p ?? 0; },
    get demo() { return enDemo; },
    /** true si hay alguien sentado a la máquina (aunque aún no haya empezado). */
    get sentado() { return activo; },
    /** Segundos de la partida en curso. */
    get tiempo() { return tPartida; },
    /** Segundos desde que se creó la máquina (para animar). */
    get t() { return t; },
    /** Termina la partida (opcional: puntuación final). En la demo pasa a la siguiente pantalla. */
    fin(p) { if (p != null) api.puntos = p; finPedido = true; },
    texto: pantalla.texto, medir: pantalla.medir, brillo: pantalla.brillo, sinBrillo: pantalla.sinBrillo,
    halo, rgba, limitar, mezclar, frecuencia,
    formato: (n, d = 6) => String(Math.max(0, Math.floor(n))).padStart(d, '0'),
    temblor(px = 3, dur = 0.25) { temblorPx = Math.max(temblorPx * (1 - temblorT / (temblorDur || 1)), px); temblorDur = dur; temblorT = 0; },
    destello(color = '#ffffff', dur = 0.15) { destelloColor = color; destelloDur = dur; destelloT = 0; },
    crearParticulas, crearEstrellas, relevar,
  };

  /* ----- creación: de una vez, o a ratos si el juego la trae partida en un generador */
  let juego = {}, creacion = null, creado = false, ensayada = false, estrenado = false;
  function crear(plazo = Infinity) {
    if (creado) return true;
    try {
      if (!creacion) { const r = def.crear(api); creacion = typeof r?.next === 'function' ? r : { next: () => ({ done: true, value: r }) }; if (performance.now() >= plazo) return false; }
      for (;;) {
        const p = creacion.next(plazo === Infinity);
        if (p.done) { juego = p.value || {}; break; }
        if (performance.now() >= plazo) return false;
      }
    } catch (e) { averia(e); }
    creacion = null; creado = true;
    return true;
  }
  if (!opts.aplazar) crear();

  /**
   * Adelanta trabajo durante unos `ms` y dice si la máquina ya está lista: crea el juego y pinta un fotograma de la demostración,
   * para que el primero que se vea no sea también el primero que se dibuja. La demostración y el título van en ratos distintos: dos
   * fotogramas en la misma tarea Chrome los parte por donde puede, y para el trozo de en medio usa otros programas.
   */
  function preparar(ms = 4) {
    if (destruida || estrenado) return true;
    const plazo = performance.now() + ms, antes = creado, reposo = () => estado === 'atraccion' && !error;
    if (!crear(plazo) || (!antes && performance.now() >= plazo)) return false;   // el estreno, en otro rato
    if (!ensayada && reposo() && !enDemo && typeof juego.piloto === 'function') {
      ensayada = true;
      try { empezar(true); llamar('actualizar', 0.05); pantalla.inicio(); dibujarDemo(); } catch (e) { averia(e); }
      finPedido = false; salirDemo(); pagina = 0; tPagina = 0; puntos = 0;
      return false;
    }
    estrenado = true;
    if (ensayada && reposo()) update(0);
    return true;
  }

  function averia(e) {
    if (!error) console.error(`recreativas: «${def.id}» se ha averiado`, e);
    error = e || new Error('avería');
    enDemo = false;
    audible();
  }
  const llamar = (nombreHook, ...args) => {
    const f = juego[nombreHook];
    if (typeof f !== 'function' || error) return undefined;
    try { return f.apply(juego, args); } catch (e) { averia(e); return undefined; }
  };

  function audible() { sonido._audible(!error && activo && sonidoOn && !enDemo && estado !== 'atraccion'); }

  function irA(nuevo) {
    const prev = estado;
    estado = nuevo; tEstado = 0;
    audible();
    if (prev !== nuevo && opts.onEstado) { try { opts.onEstado(nuevo, prev); } catch (e) { console.error(e); } }
  }

  function empezar(demo) {
    crear();
    enDemo = !!demo;
    puntos = 0; tPartida = 0; finPedido = false;
    temblorPx = 0; destelloColor = null;
    mando.limpiar(); mandoDemo.soltarTodo(); mandoDemo.limpiar();
    llamar('iniciar');
    if (!demo) irA('jugando');
    audible();
  }

  function salirDemo() {
    if (!enDemo) return;
    enDemo = false;
    llamar('terminar');
    mandoDemo.soltarTodo(); mandoDemo.limpiar();
  }

  const PAGINAS = () => (typeof juego.piloto === 'function' ? ['titulo', 'records', 'demo'] : ['titulo', 'records']);
  const DURACION = { titulo: 8, records: 6, demo: 25 };
  function siguientePagina() {
    if (PAGINAS()[pagina % PAGINAS().length] === 'demo') salirDemo();
    pagina = (pagina + 1) % PAGINAS().length;
    tPagina = 0;
  }

  function terminarPartida() {
    llamar('terminar');
    // aviso para logros y demás: una partida de verdad ha terminado
    const record = puntos > (records[0]?.p ?? 0);
    const detalle = { game: def.id, name: info.titulo, score: puntos, record };
    try { window.dispatchEvent(new CustomEvent('malkevnia:arcade', { detail: detalle })); } catch {}
    if (opts.onFin) { try { opts.onFin({ id: def.id, titulo: info.titulo, puntos, record }); } catch (e) { console.error(e); } }
    irA('fin');
  }

  function guardarIniciales() {
    const n = nombre.join('');
    puestoNuevo = guardarRecord(def.id, n, puntos, base);
    records = leerRecords(def.id, base);
    if (puestoNuevo >= 0 && opts.onRecord) { try { opts.onRecord({ id: def.id, nombre: n, puntos, puesto: puestoNuevo }); } catch (e) { console.error(e); } }
    irA('salon');
  }

  function paso(dt) {
    if (temblorDur) { temblorT += dt; if (temblorT >= temblorDur) { temblorDur = 0; temblorPx = 0; } }
    if (destelloColor) { destelloT += dt; if (destelloT >= destelloDur) destelloColor = null; }
    switch (estado) {
      case 'atraccion': {
        tPagina += dt;
        const p = PAGINAS()[pagina % PAGINAS().length];
        if (p === 'demo') {
          if (!enDemo) empezar(true);
          const quiere = llamar('piloto', dt, api) || {};
          mandoDemo.aplicar(quiere);
          tPartida += dt;
          llamar('actualizar', dt);
          if (finPedido) { finPedido = false; siguientePagina(); break; }
        }
        if (tPagina >= DURACION[p]) siguientePagina();
        break;
      }
      case 'titulo':
        if (mando.pulsa('start') || mando.pulsa('a')) empezar(false);
        break;
      case 'jugando':
        if (mando.pulsa('start')) { llamar('pausar'); irA('pausa'); break; }
        tPartida += dt;
        llamar('actualizar', dt);
        if (finPedido) { finPedido = false; terminarPartida(); }
        break;
      case 'pausa':
        if (activo && (mando.pulsa('start') || mando.pulsa('a'))) { mando.limpiar(); llamar('reanudar'); irA('jugando'); }
        else if (!activo && tEstado > 60) { llamar('terminar'); irA('atraccion'); pagina = 0; tPagina = 0; }
        break;
      case 'fin': {
        const listo = tEstado > 3.2 || (tEstado > 1.2 && (mando.pulsa('a') || mando.pulsa('start')));
        if (listo) {
          const puesto = puestoEnRecords(def.id, puntos, base);
          if (puesto >= 0 && activo) { nombre = ultimasIniciales(); cursor = 0; puestoNuevo = puesto; irA('iniciales'); }
          else { puestoNuevo = -1; irA(activo ? 'titulo' : 'atraccion'); pagina = 0; tPagina = 0; }
        }
        break;
      }
      case 'iniciales': {
        const m = mando;
        const cambia = d => { const i = ALFABETO.indexOf(nombre[cursor]); nombre[cursor] = ALFABETO[(i + d + ALFABETO.length) % ALFABETO.length]; sonido.tono({ f: 660 + d * 60, dur: 0.05, vol: 0.06 }); };
        // en las máquinas que solo tienen ◀ ▶ (el pinball) esos dos botones cambian la letra y B vuelve atrás
        if (m.pulsa('up') || (soloLados && m.pulsa('right'))) cambia(1);
        if (m.pulsa('down') || (soloLados && m.pulsa('left'))) cambia(-1);
        if ((!soloLados && m.pulsa('left')) || m.pulsa('b')) { cursor = Math.max(0, cursor - 1); sonido.tono({ f: 440, dur: 0.05, vol: 0.06 }); }
        if (!soloLados && m.pulsa('right')) cursor = Math.min(2, cursor + 1);
        if (m.pulsa('a')) {
          if (cursor < 2) { cursor++; sonido.tono({ f: 880, dur: 0.06, vol: 0.07 }); }
          else { sonido.arpegio([72, 76, 79, 84]); guardarIniciales(); }
        } else if (m.pulsa('start')) { sonido.arpegio([72, 76, 79, 84]); guardarIniciales(); }
        else if (tEstado > 45) guardarIniciales();
        break;
      }
      case 'salon':
        if (tEstado > 6 || (tEstado > 1 && (mando.pulsa('a') || mando.pulsa('start')))) {
          irA(activo ? 'titulo' : 'atraccion'); pagina = 0; tPagina = 0;
        }
        break;
    }
  }

  /* ----------------------------- dibujo de las pantallas comunes */

  function velo(a) { g.fillStyle = `rgba(7,5,15,${a})`; g.fillRect(0, 0, ancho, alto); }
  /** Banda oscura a lo ancho: tapa los rótulos que el juego tuviera en medio de la pantalla. */
  function franja(y, h) {
    g.fillStyle = 'rgba(7,5,15,0.93)'; g.fillRect(0, y, ancho, h);
    g.fillStyle = rgba(info.color, 0.55); g.fillRect(0, y, ancho, 1); g.fillRect(0, y + h - 1, ancho, 1);
  }
  const parpadeo = (hz = 1.6) => Math.sin(t * Math.PI * 2 * hz) > -0.2;

  function fondoComun() {
    if (typeof juego.fondo === 'function' && !error) {
      try { juego.fondo(g, t); } catch (e) { averia(e); }
      pantalla.reset();
      return;
    }
    const gr = g.createRadialGradient(ancho * 0.7, alto * 0.3, 0, ancho * 0.7, alto * 0.3, ancho * 0.8);
    gr.addColorStop(0, rgba(info.color, 0.18));
    gr.addColorStop(1, rgba(PALETA.negro, 0));
    g.fillStyle = gr; g.fillRect(0, 0, ancho, alto);
    fondoEstrellas.dibujar(g, t);
  }

  function tituloAjustado(s, y, maxTam) {
    let tam = maxTam;
    while (tam > 14 && pantalla.medir(s, tam) > ancho - 20) tam -= 2;
    pantalla.texto(s, ancho / 2, y, { tam, color: info.color, alinear: 'center', brillo: 1 });
    return tam;
  }

  function dibujarTitulo(conJugador) {
    fondoComun();
    const vertical = alto > ancho;
    const yT = alto * (vertical ? 0.2 : 0.17);
    const tamT = tituloAjustado(info.titulo.toUpperCase(), yT, vertical ? 34 : 40);
    let y = yT + tamT * 0.95;
    if (info.subtitulo) { pantalla.texto(info.subtitulo, ancho / 2, y, { tam: 16, color: PALETA.lila, alinear: 'center' }); y += 22; }
    y = Math.max(y + 8, alto * 0.48);
    for (const l of info.instrucciones.slice(0, 4)) { pantalla.texto(l, ancho / 2, y, { tam: 14, color: PALETA.blanco, alinear: 'center', alfa: 0.85, max: ancho - 16 }); y += 15; }
    const r = records[0];
    if (r) pantalla.texto(`RÉCORD  ${r.n}  ${api.formato(r.p)}`, ancho / 2, alto - 52, { tam: 16, color: PALETA.ambar, alinear: 'center' });
    if (parpadeo()) pantalla.texto(conJugador ? 'PULSA START' : 'PARTIDA GRATIS', ancho / 2, alto - 34, { tam: 18, color: conJugador ? PALETA.verde : PALETA.cian, alinear: 'center', brillo: 0.6 });
    pantalla.texto('MALKEVNIA · 2026', ancho / 2, alto - 15, { tam: 12, color: PALETA.gris, alinear: 'center' });
  }

  function dibujarRecords(resaltar = -1) {
    fondoEstrellas.dibujar(g, t, 0.6);
    const vertical = alto > ancho;
    pantalla.texto('SALÓN DE LA FAMA', ancho / 2, alto * 0.12, { tam: vertical ? 26 : 28, color: PALETA.ambar, alinear: 'center', brillo: 0.8 });
    pantalla.texto(info.titulo, ancho / 2, alto * 0.12 + 30, { tam: 16, color: info.color, alinear: 'center' });
    const colores = [PALETA.ambar, PALETA.lila, PALETA.rosa, PALETA.cian, PALETA.violeta];
    const y0 = alto * 0.36, dy = Math.min(24, alto * 0.09);
    const x1 = ancho / 2 - (vertical ? 80 : 96), x2 = ancho / 2 - (vertical ? 30 : 40), x3 = ancho / 2 + (vertical ? 86 : 100);
    records.forEach((r, i) => {
      if (i === resaltar && !parpadeo(3)) return;
      const c = i === resaltar ? PALETA.verde : colores[i];
      pantalla.texto(ORDINAL[i], x1, y0 + i * dy, { tam: 20, color: c });
      pantalla.texto(r.n, x2, y0 + i * dy, { tam: 20, color: c });
      pantalla.texto(api.formato(r.p), x3, y0 + i * dy, { tam: 20, color: c, alinear: 'right' });
    });
  }

  function dibujarIniciales() {
    fondoEstrellas.dibujar(g, t, 0.5);
    pantalla.texto('¡NUEVO RÉCORD!', ancho / 2, alto * 0.12, { tam: 30, color: PALETA.ambar, alinear: 'center', brillo: 1 });
    pantalla.texto(`${ORDINAL[Math.max(0, puestoNuevo)]} PUESTO · ${api.formato(puntos)} PUNTOS`, ancho / 2, alto * 0.12 + 34, { tam: 16, color: PALETA.lila, alinear: 'center' });
    pantalla.texto('ESCRIBE TUS INICIALES', ancho / 2, alto * 0.38, { tam: 16, color: PALETA.blanco, alinear: 'center' });
    const w = 30, gap = 12, x0 = ancho / 2 - (w * 3 + gap * 2) / 2, y = alto * 0.5;
    for (let i = 0; i < 3; i++) {
      const x = x0 + i * (w + gap), sel = i === cursor;
      g.strokeStyle = sel ? info.color : PALETA.borde; g.lineWidth = sel ? 2 : 1;
      g.strokeRect(x + 0.5, y + 0.5, w, w + 6);
      if (!sel || parpadeo(2.5)) pantalla.texto(nombre[i], x + w / 2, y + 3, { tam: 32, color: sel ? PALETA.blanco : PALETA.lila, alinear: 'center', brillo: sel ? 0.6 : 0 });
      if (sel) {
        pantalla.texto('▲', x + w / 2, y - 14, { tam: 14, color: info.color, alinear: 'center' });
        pantalla.texto('▼', x + w / 2, y + w + 9, { tam: 14, color: info.color, alinear: 'center' });
      }
    }
    pantalla.texto(soloLados ? '◀ ▶ LETRA · A ACEPTAR · B VOLVER' : '▲ ▼ LETRA · ◀ ▶ MOVER · A ACEPTAR', ancho / 2, alto - 30, { tam: 14, color: PALETA.gris, alinear: 'center', max: ancho - 12 });
  }

  function escenaJuego() {
    pantalla.reset();
    g.save();
    if (temblorDur) {
      const k = temblorPx * (1 - temblorT / temblorDur);
      g.translate(Math.round((azar() - 0.5) * 2 * k), Math.round((azar() - 0.5) * 2 * k));
    }
    llamar('dibujar', g);
    g.restore();
    pantalla.reset();
  }

  function dibujarAveria() {
    g.fillStyle = PALETA.noche; g.fillRect(0, 0, ancho, alto);
    for (let i = 0; i < 40; i++) { g.fillStyle = rgba(PALETA.violeta, azar() * 0.15); g.fillRect(0, azar() * alto, ancho, 1 + azar() * 2); }
    pantalla.texto('MÁQUINA AVERIADA', ancho / 2, alto * 0.38, { tam: 26, color: PALETA.rojo, alinear: 'center', brillo: 0.8 });
    pantalla.texto('Tuerca ya va de camino', ancho / 2, alto * 0.38 + 32, { tam: 14, color: PALETA.lila, alinear: 'center', max: ancho - 16 });
  }

  function dibujarDemo() {
    escenaJuego();
    g.fillStyle = 'rgba(7,5,15,0.6)'; g.fillRect(0, alto - 20, ancho, 20);
    if (parpadeo()) pantalla.texto('DEMOSTRACIÓN · PARTIDA GRATIS', ancho / 2, alto - 17, { tam: 14, color: PALETA.cian, alinear: 'center' });
  }

  function dibujar() {
    pantalla.inicio();
    if (error) { dibujarAveria(); pantalla.fin(t); return; }
    switch (estado) {
      case 'atraccion': {
        const p = PAGINAS()[pagina % PAGINAS().length];
        if (p === 'records') dibujarRecords();
        else if (p === 'titulo' || !enDemo) dibujarTitulo(false);
        else dibujarDemo();
        break;
      }
      case 'titulo': dibujarTitulo(true); break;
      case 'jugando': escenaJuego(); break;
      case 'pausa':
        escenaJuego(); velo(0.62); franja(alto * 0.38 - 8, 72);
        pantalla.texto('PAUSA', ancho / 2, alto * 0.38, { tam: 34, color: info.color, alinear: 'center', brillo: 1 });
        pantalla.texto(activo ? 'START PARA SEGUIR' : 'MÁQUINA EN ESPERA', ancho / 2, alto * 0.38 + 38, { tam: 16, color: PALETA.lila, alinear: 'center' });
        break;
      case 'fin':
        escenaJuego(); velo(Math.min(0.66, tEstado * 1.2));
        if (tEstado > 0.25) {
          franja(alto * 0.36 - 9, 70);
          pantalla.texto('FIN DE LA PARTIDA', ancho / 2, alto * 0.36, { tam: 28, color: PALETA.rosa, alinear: 'center', brillo: 1 });
          pantalla.texto(`${api.formato(puntos)} PUNTOS`, ancho / 2, alto * 0.36 + 34, { tam: 20, color: PALETA.blanco, alinear: 'center' });
        }
        break;
      case 'iniciales': dibujarIniciales(); break;
      case 'salon': dibujarRecords(puestoNuevo); break;
    }
    if (destelloColor) {
      g.globalAlpha = 0.55 * (1 - destelloT / destelloDur);
      g.fillStyle = destelloColor; g.fillRect(0, 0, ancho, alto);
      g.globalAlpha = 1;
    }
    pantalla.fin(t);
  }

  /* ----------------------------- controlador */

  /** Avanza dt segundos y pinta. `pintar` = false para ponerse al día en varios pasos: solo se pinta el último. */
  function update(dt, pintar = true) {
    if (destruida) return;
    dt = Number.isFinite(dt) ? limitar(dt, 0, 0.05) : 0;
    t += dt; tEstado += dt;
    if (!error) paso(dt);
    if (pintar) { try { dibujar(); } catch (e) { averia(e); } }
    mando.limpiar(); mandoDemo.limpiar();
  }

  /** Con teclado, las iniciales se escriben tal cual. true si la tecla era para eso. */
  function escribir(evt) {
    if (evt.type !== 'keydown' || evt.ctrlKey || evt.metaKey || evt.altKey) return false;
    const letra = typeof evt.key === 'string' && evt.key.length === 1 ? evt.key.toUpperCase() : '';
    const borra = evt.code === 'Backspace';
    if (!borra && !(letra && ALFABETO.includes(letra))) return false;
    if (evt.repeat || tEstado < 0.35) return true;   // la tecla de disparo que aún venía de la partida
    if (borra) cursor = Math.max(0, cursor - 1);
    else { nombre[cursor] = letra; cursor = Math.min(2, cursor + 1); }
    sonido.tono({ f: borra ? 440 : 880, dur: 0.05, vol: 0.06 });
    return true;
  }

  const jugadorEspera = () => activo && ['titulo', 'pausa', 'fin', 'salon'].includes(estado);
  function input(evt) {
    if (!evt || destruida) return false;
    let tipo = evt.type, boton = evt.button;
    if (activo && estado === 'iniciales' && escribir(evt)) return true;
    if (tipo === 'keydown' || tipo === 'keyup') {
      boton = teclaABoton(evt.code);
      if (!boton) return false;
      if (!activo) return false;
      if (tipo === 'keydown' && evt.repeat) return true;
      tipo = tipo === 'keydown' ? 'down' : 'up';
    }
    // un toque en la pantalla vale por START mientras espera por ti; jugando o escribiendo las iniciales, no hace nada
    if (tipo === 'toque') { if (jugadorEspera()) { input({ type: 'down', button: 'start' }); mando.subir('start'); return true; } return false; }
    if (!BOTONES.includes(boton) || !activo) return false;
    if (tipo === 'down') { if (sonidoOn) { asegurarAudio(); audible(); } mando.bajar(boton); return true; }
    if (tipo === 'up') { mando.subir(boton); return true; }
    return false;
  }

  function setActive(v) {
    v = !!v;
    if (v === activo || destruida) return;
    activo = v;
    mando.soltarTodo(); mando.limpiar();
    if (v) {
      crear();
      if (estado === 'atraccion') { salirDemo(); irA('titulo'); }
    } else {
      if (estado === 'jugando') { llamar('pausar'); irA('pausa'); }
      else if (estado === 'titulo') { irA('atraccion'); pagina = 0; tPagina = 0; }
      else if (estado === 'iniciales') guardarIniciales();
    }
    audible();
  }

  /** Suelta los botones y, si hay partida, la deja en pausa (la ventana ha perdido el foco, por ejemplo). */
  function pause() {
    if (destruida) return;
    mando.soltarTodo(); mando.limpiar();
    if (estado === 'jugando') { llamar('pausar'); irA('pausa'); }
  }

  function dispose() {
    if (destruida) return;
    llamar('terminar');
    llamar('destruir');
    destruida = true;
    sonido._cerrar();
  }

  const ctl = {
    id: def.id, info, canvas, pantalla,
    update, input, setActive, pause, preparar, dispose,
    get preparada() { return creado; },
    setSound(on) { sonidoOn = !!on; audible(); },
    get state() { return estado; },
    get active() { return activo; },
    get score() { return puntos; },
    get error() { return error; },
    highscores() { return records.map(r => ({ ...r })); },
    // nombres en español
    actualizar: update, entrada: input, activar: setActive, pausar: pause, destruir: dispose,
    // solo para pruebas
    _depurar: { api, get juego() { return juego; }, mando },
  };
  return ctl;
}

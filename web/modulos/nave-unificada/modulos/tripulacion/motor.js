// Motor de la tripulación de La Malkevnia.
// Navegación por el plano (rejilla fina + A*), comportamiento de cada tripulante, reacciones al jugador,
// charlas entre ellos, bocadillos de diálogo (sprites con textura de canvas) y voces procedurales opcionales.
// No conoce los modelos ni los textos: los recibe en `opciones.fabricas` y `opciones.dialogos` (ver tripulacion.js).
import * as THREE from 'three';

const TAU = Math.PI * 2;
const azar = (a, b) => a + Math.random() * (b - a);
const sujetar = (v, a, b) => Math.max(a, Math.min(b, v));
const difAng = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const elegir = lista => lista[Math.floor(Math.random() * lista.length)];
function elegirPeso(pares) {
  let total = 0; for (const [, p] of pares) total += Math.max(0, p);
  if (total <= 0) return null;
  let r = Math.random() * total;
  for (const [v, p] of pares) { r -= Math.max(0, p); if (r <= 0) return v; }
  return pares[pares.length - 1][0];
}
const esPasillo = s => /^pasillo/i.test(s.id) || /^pasillo/i.test(s.name || '');

/* ------------------------------------------------------------------ */
/*  Reparto y puntos de interés por defecto (plano real de la nave)    */
/* ------------------------------------------------------------------ */
export const REPARTO = [
  { id: 'gato', nombre: 'Sputnik', rol: 'polizón', modelo: 'gato', verbo: 'Acariciar a',
    salas: { maquinas: 3, juegos: 3, puente: 2, biblioteca: 2, recreativa: 2, camarote: 2, pasillo: 1, bitacora: 1, ordenador: 1 },
    ritmo: { punto: 4, paseo: 2, descanso: 5, quieto: 1 }, inicio: 'cama-reactor', reaccion: 2.2, huye: true },
  { id: 'pulcro', nombre: 'Pulcro', rol: 'robot de limpieza', modelo: 'pulcro',
    salas: { pasillo: 3, maquinas: 1, recreativa: 1, proyeccion: 1, bitacora: 1, juegos: 1, biblioteca: 1, ordenador: 1, puente: 1 },
    ritmo: { barrer: 6, paseo: 2, descanso: 1, quieto: 1 }, inicio: 'pasillo' },
  { id: 'tuerca', nombre: 'Tuerca', rol: 'robot de mantenimiento', modelo: 'tuerca',
    salas: { maquinas: 5, pasillo: 2, ordenador: 2, recreativa: 2, esclusa: 1, puente: 1 },
    ritmo: { punto: 6, paseo: 2, descanso: 1, quieto: 1 }, inicio: 'maquinas' },
  { id: 'vega', nombre: 'Vega', rol: 'MALK-OS · navegación', modelo: 'vega',
    salas: { puente: 6, ordenador: 2, pasillo: 1 },
    ritmo: { punto: 6, paseo: 2, descanso: 1, quieto: 2 }, inicio: 'puente' },
  { id: 'ada', nombre: 'Ada', rol: 'MALK-OS · archivo', modelo: 'ada',
    salas: { bitacora: 4, biblioteca: 4, proyeccion: 2, pasillo: 1 },
    ritmo: { punto: 6, paseo: 2, descanso: 1, quieto: 2 }, inicio: 'bitacora' },
];

// Puntos de interés. `en: [anclaX, dx, anclaZ, dz]` es relativo al rectángulo de la sala (x0, cx, x1 / z0, cz, z1),
// así siguen valiendo si el plano cambia de sitio una sala. También se aceptan `x`, `z` absolutos.
// `mira` = punto hacia el que se gira al llegar; `y` + `desde` = sitio elevado al que se sube de un salto.
// Al arrancar se validan contra el plano: si un mueble los tapa se mueven al hueco libre más cercano o se descartan.
export const PUNTOS = [
  // Sala de máquinas
  { id: 'cama-reactor', sala: 'maquinas', en: ['x0', .75, 'cz', 0], y: 1.1, desde: ['x0', 1.75, 'cz', 0], mira: ['x0', 3.5, 'cz', 0], tipo: 'descanso', para: ['gato'], peso: 6, texto: 'durmiendo sobre la consola del reactor' },
  { id: 'calor-reactor', sala: 'maquinas', en: ['cx', 2.1, 'cz', -2.0], mira: ['cx', 0, 'cz', 0], tipo: 'descanso', para: ['gato'], texto: 'dormitando al calor del reactor' },
  { id: 'tobera-norte', sala: 'maquinas', en: ['x0', 1.2, 'z0', 3.5], mira: ['x0', -1, 'z0', 3.5], tipo: 'actividad', variante: 'reparar', para: ['tuerca'] },
  { id: 'tobera-sur', sala: 'maquinas', en: ['x0', 1.2, 'z1', -3.5], mira: ['x0', -1, 'z1', -3.5], tipo: 'actividad', variante: 'reparar', para: ['tuerca'] },
  { id: 'nucleo-norte', sala: 'maquinas', en: ['cx', 0, 'cz', -2.65], mira: ['cx', 0, 'cz', 0], tipo: 'actividad', variante: 'escanear', para: ['tuerca'] },
  { id: 'nucleo-sur', sala: 'maquinas', en: ['cx', 0, 'cz', 2.65], mira: ['cx', 0, 'cz', 0], tipo: 'actividad', variante: 'escanear', para: ['tuerca'] },
  { id: 'cargador', sala: 'maquinas', en: ['x1', -.8, 'z0', 1.1], mira: ['x1', 1, 'z0', 1.1], tipo: 'descanso', para: ['pulcro'], texto: 'cargando la batería' },
  { id: 'taller', sala: 'maquinas', en: ['x1', -1.0, 'z1', -1.2], mira: ['x1', 1, 'z1', -1.2], tipo: 'descanso', para: ['tuerca'], texto: 'en reposo en su taller' },
  // Sala recreativa
  { id: 'ventana-recreativa', sala: 'recreativa', en: ['cx', 0, 'z0', .6], mira: ['cx', 0, 'z0', -2], tipo: 'actividad', variante: 'ventana', para: ['gato'] },
  { id: 'sofa', sala: 'recreativa', en: ['cx', -.4, 'z1', -1.25], y: .45, desde: ['cx', -.4, 'z1', -2.25], mira: ['cx', -.4, 'z0', 2], tipo: 'descanso', para: ['gato'], peso: 2, texto: 'durmiendo en el sofá' },
  { id: 'sofa-ventanal', sala: 'recreativa', en: ['cx', -.47, 'z0', 1.5], y: .49, desde: ['cx', -.47, 'z0', 2.5], mira: ['cx', -.47, 'z1', 0], tipo: 'descanso', para: ['gato'], peso: 2, texto: 'durmiendo en el sofá' },
  { id: 'arcade-oeste', sala: 'recreativa', en: ['x0', 1.5, 'z0', 3.2], mira: ['x0', .5, 'z0', 3.2], tipo: 'actividad', variante: 'reparar', para: ['tuerca'] },
  { id: 'arcade-este', sala: 'recreativa', en: ['x1', -1.5, 'z0', 1.6], mira: ['x1', -.5, 'z0', 1.6], tipo: 'actividad', variante: 'reparar', para: ['tuerca'] },
  // Sala de proyección
  { id: 'pantalla', sala: 'proyeccion', en: ['x0', 1.1, 'z0', 1.7], mira: ['cx', 0, 'z0', 0], tipo: 'actividad', variante: 'archivar', para: ['ada'] },
  { id: 'pasillo-butacas', sala: 'proyeccion', en: ['x1', -1.1, 'z0', 4.1], mira: ['cx', 0, 'z0', 0], tipo: 'actividad', variante: 'leer', para: ['ada'] },
  // Bitácora
  { id: 'estante-oeste', sala: 'bitacora', en: ['x0', 1.4, 'cz', 0], mira: ['x0', -1, 'cz', 0], tipo: 'actividad', variante: 'leer', para: ['ada'] },
  { id: 'estante-este', sala: 'bitacora', en: ['x1', -1.4, 'cz', 0], mira: ['x1', 1, 'cz', 0], tipo: 'actividad', variante: 'archivar', para: ['ada'] },
  { id: 'escritorio', sala: 'bitacora', en: ['cx', -2.3, 'z0', 2.1], mira: ['cx', 0, 'z0', 1], tipo: 'actividad', variante: 'archivar', para: ['ada'] },
  { id: 'reposo-ada', sala: 'bitacora', en: ['x1', -1.2, 'z1', -.9], mira: ['cx', 0, 'cz', 0], tipo: 'descanso', para: ['ada'] },
  // Sala de juegos
  { id: 'kallax', sala: 'juegos', en: ['cx', 0, 'z1', -1.35], mira: ['cx', 0, 'z1', 1], tipo: 'actividad', variante: 'ventana', para: ['gato'], peso: 2, texto: 'contemplando su cubo de la Kallax' },
  { id: 'mesa-juegos', sala: 'juegos', en: ['x0', 1.6, 'cz', -.4], mira: ['cx', 0, 'cz', -.4], tipo: 'actividad', variante: 'lavarse', para: ['gato'] },
  // Biblioteca
  { id: 'ventana-biblioteca', sala: 'biblioteca', en: ['cx', -1.4, 'z1', -.6], mira: ['cx', -1.4, 'z1', 2], tipo: 'actividad', variante: 'ventana', para: ['gato'] },
  { id: 'lectura', sala: 'biblioteca', en: ['cx', -.8, 'cz', 0], tipo: 'actividad', variante: 'leer', para: ['ada'] },
  { id: 'estanteria', sala: 'biblioteca', en: ['x1', -1.2, 'cz', -.3], mira: ['x1', 1, 'cz', -.3], tipo: 'actividad', variante: 'archivar', para: ['ada'] },
  // Ordenador de a bordo
  { id: 'rack', sala: 'ordenador', en: ['x0', 1.8, 'z1', -1.6], mira: ['x0', 1.8, 'z1', 1], tipo: 'actividad', variante: 'escanear', para: ['tuerca'] },
  { id: 'terminal', sala: 'ordenador', en: ['x1', -1.6, 'cz', -.8], mira: ['cx', 0, 'cz', .3], tipo: 'actividad', variante: 'carta', para: ['vega'] },
  // Camarote y esclusa
  { id: 'litera', sala: 'camarote', en: ['cx', .65, 'z0', .85], y: .52, desde: ['cx', .65, 'z0', 2.05], mira: ['cx', .65, 'z1', 0], tipo: 'descanso', para: ['gato'], peso: 2, texto: 'durmiendo en la litera de Malkev' },
  { id: 'trajes', sala: 'esclusa', en: ['x0', 1.45, 'z0', 3.3], mira: ['x0', -1, 'z0', 3.3], tipo: 'actividad', variante: 'escanear', para: ['tuerca'] },
  // Puente de mando
  { id: 'mesa-norte', sala: 'puente', en: ['cx', -2.6, 'cz', -2.2], mira: ['cx', -2.6, 'cz', 0], tipo: 'actividad', variante: 'carta', para: ['vega'], peso: 2 },
  { id: 'mesa-sur', sala: 'puente', en: ['cx', -2.6, 'cz', 2.2], mira: ['cx', -2.6, 'cz', 0], tipo: 'actividad', variante: 'carta', para: ['vega'], peso: 2 },
  { id: 'mesa-popa', sala: 'puente', en: ['cx', -4.75, 'cz', 0], mira: ['cx', -2.6, 'cz', 0], tipo: 'actividad', variante: 'carta', para: ['vega'] },
  { id: 'proa-babor', sala: 'puente', en: ['x1', -.7, 'z0', 2.9], mira: ['x1', 3, 'z0', 2.9], tipo: 'actividad', variante: 'señalar', para: ['vega'] },
  { id: 'proa-estribor', sala: 'puente', en: ['x1', -.7, 'z1', -2.9], mira: ['x1', 3, 'z1', -2.9], tipo: 'actividad', variante: 'señalar', para: ['vega'] },
  { id: 'ventanal-norte', sala: 'puente', en: ['cx', -2.6, 'z0', .6], mira: ['cx', -2.6, 'z0', -2], tipo: 'actividad', variante: 'señalar', para: ['vega'] },
  { id: 'reposo-vega', sala: 'puente', en: ['x0', .9, 'z0', 2.7], mira: ['cx', 0, 'cz', 0], tipo: 'descanso', para: ['vega'] },
  { id: 'ventanal-sur', sala: 'puente', en: ['cx', 1, 'z1', -.6], mira: ['cx', 1, 'z1', 2], tipo: 'actividad', variante: 'ventana', para: ['gato'] },
  { id: 'proa-gato', sala: 'puente', en: ['x1', -.6, 'z0', 1.0], mira: ['x1', 3, 'z0', 1.0], tipo: 'actividad', variante: 'ventana', para: ['gato'] },
];

const TEXTO_ACTIVIDAD = {
  ventana: 'mirando por la ventana', lavarse: 'intentando lavarse (con casco)', barrer: 'barriendo polvo de estrellas',
  reparar: 'reparando algo', escanear: 'escaneando sistemas', carta: 'consultando la carta estelar', 'señalar': 'señalando el rumbo',
  leer: 'leyendo', archivar: 'ordenando el archivo',
};
// metros a los que aparece «Hablar con…» / «Acariciar a…»
const RADIO_USO = { gato: 1.8, resto: 2.1 };
const RUMBO_A = {
  maquinas: 'a la sala de máquinas', recreativa: 'a la recreativa', proyeccion: 'a la sala de proyección', bitacora: 'a la bitácora', juegos: 'a la sala de juegos',
  biblioteca: 'a la biblioteca', ordenador: 'al ordenador de a bordo', camarote: 'al camarote', esclusa: 'a la esclusa', puente: 'al puente', pasillo: 'al pasillo',
};
const TEXTO_DESCANSO = { gato: 'durmiendo', pulcro: 'cargando la batería', tuerca: 'en reposo', vega: 'en espera', ada: 'en espera' };

/* ------------------------------------------------------------------ */
/*  Navegación: rejilla fina sobre el plano, distancia a obstáculos y A*  */
/* ------------------------------------------------------------------ */
const SUELO = 2, PUERTA = 4;
class Navegacion {
  constructor(layout, { grid = null, tile = 1.5, celda = .25, colliders = [] } = {}) {
    this.c = celda; this.grid = grid; this.tile = tile;
    this.salas = (layout?.rooms || []).map(r => ({
      id: r.id, name: r.name || r.id, x0: r.x0 ?? r.x, z0: r.z0 ?? r.z,
      x1: r.x1 ?? (r.x + (r.width ?? r.w)), z1: r.z1 ?? (r.z + (r.depth ?? r.d)),
    }));
    for (const s of this.salas) { s.cx = (s.x0 + s.x1) / 2; s.cz = (s.z0 + s.z1) / 2; s.pasillo = esPasillo(s); }
    this.puertas = (layout?.doors || []).map(d => ({ x0: d.x, z0: d.z, x1: d.x + (d.width ?? d.w), z1: d.z + (d.depth ?? d.d), between: d.between }));
    let x0 = 0, z0 = 0, x1, z1;
    if (grid) { x1 = grid[0].length * tile; z1 = grid.length * tile; }
    else if (layout?.ship) { x0 = layout.ship.x; z0 = layout.ship.z; x1 = x0 + layout.ship.width; z1 = z0 + layout.ship.depth; }
    else {
      x0 = Infinity; z0 = Infinity; x1 = -Infinity; z1 = -Infinity;
      for (const r of [...this.salas, ...this.puertas]) { x0 = Math.min(x0, r.x0); z0 = Math.min(z0, r.z0); x1 = Math.max(x1, r.x1); z1 = Math.max(z1, r.z1); }
    }
    this.x0 = x0; this.z0 = z0;
    this.W = Math.ceil((x1 - x0) / celda); this.H = Math.ceil((z1 - z0) / celda);
    const N = this.W * this.H;
    this.base = new Uint8Array(N); this.libre = new Uint8Array(N); this.dist = new Float32Array(N);
    this.g = new Float32Array(N); this.padre = new Int32Array(N); this.marca = new Uint32Array(N); this.cerrado = new Uint32Array(N); this.sid = 0;
    this.construirBase();
    this.setColliders(colliders);
  }
  centro(i) { const ix = i % this.W, iz = (i / this.W) | 0; return { x: this.x0 + (ix + .5) * this.c, z: this.z0 + (iz + .5) * this.c }; }
  celdaDe(x, z) {
    const ix = Math.floor((x - this.x0) / this.c), iz = Math.floor((z - this.z0) / this.c);
    return ix < 0 || iz < 0 || ix >= this.W || iz >= this.H ? -1 : iz * this.W + ix;
  }
  construirBase() {
    const dentro = (x, z, r) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1;
    for (let i = 0; i < this.base.length; i++) {
      const { x, z } = this.centro(i);
      let ok = false;
      if (this.grid) { const v = this.grid[Math.floor(z / this.tile)]?.[Math.floor(x / this.tile)]; ok = v === SUELO || v === PUERTA; }
      else ok = this.salas.some(s => dentro(x, z, s)) || this.puertas.some(p => dentro(x, z, p));
      this.base[i] = ok ? 1 : 0;
    }
  }
  setColliders(lista = []) {
    const { W, H, c } = this;
    this.libre.set(this.base);
    for (const col of lista) {
      if (!col || col.tripulacion) continue;
      const [ax, az, bx, bz] = col;
      const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - this.x0) / c)), i1 = Math.min(W - 1, Math.floor((Math.max(ax, bx) - this.x0) / c));
      const k0 = Math.max(0, Math.floor((Math.min(az, bz) - this.z0) / c)), k1 = Math.min(H - 1, Math.floor((Math.max(az, bz) - this.z0) / c));
      for (let iz = k0; iz <= k1; iz++) for (let ix = i0; ix <= i1; ix++) this.libre[iz * W + ix] = 0;
    }
    // distancia al obstáculo más cercano (chaflán en dos pasadas), en metros
    const d = this.dist, INF = 1e6, R2 = Math.SQRT2;
    for (let i = 0; i < d.length; i++) d[i] = this.libre[i] ? INF : 0;
    for (let iz = 0; iz < H; iz++) for (let ix = 0; ix < W; ix++) {
      const i = iz * W + ix; if (!d[i]) continue;
      let v = d[i];
      v = Math.min(v, ix > 0 ? d[i - 1] + 1 : 1, iz > 0 ? d[i - W] + 1 : 1);
      v = Math.min(v, ix > 0 && iz > 0 ? d[i - W - 1] + R2 : R2, ix < W - 1 && iz > 0 ? d[i - W + 1] + R2 : R2);
      d[i] = v;
    }
    for (let iz = H - 1; iz >= 0; iz--) for (let ix = W - 1; ix >= 0; ix--) {
      const i = iz * W + ix; if (!d[i]) continue;
      let v = d[i];
      v = Math.min(v, ix < W - 1 ? d[i + 1] + 1 : 1, iz < H - 1 ? d[i + W] + 1 : 1);
      v = Math.min(v, ix < W - 1 && iz < H - 1 ? d[i + W + 1] + R2 : R2, ix > 0 && iz < H - 1 ? d[i + W - 1] + R2 : R2);
      d[i] = v;
    }
    for (let i = 0; i < d.length; i++) d[i] = d[i] ? Math.max(0, (d[i] - .5) * c) : 0;
  }
  libreEn(x, z, r) { const i = this.celdaDe(x, z); return i >= 0 && this.libre[i] === 1 && this.dist[i] >= r; }
  sueloEn(x, z) { const i = this.celdaDe(x, z); return i >= 0 && this.base[i] === 1; }
  masCercano(x, z, r, maxR = 1.5) {
    if (this.libreEn(x, z, r)) return { x, z };
    const ic = this.celdaDe(x, z); if (ic < 0) return null;
    const cx = ic % this.W, cz = (ic / this.W) | 0, n = Math.ceil(maxR / this.c);
    let best = null, bd = Infinity;
    for (let dz = -n; dz <= n; dz++) for (let dx = -n; dx <= n; dx++) {
      const ix = cx + dx, iz = cz + dz; if (ix < 0 || iz < 0 || ix >= this.W || iz >= this.H) continue;
      const i = iz * this.W + ix; if (!this.libre[i] || this.dist[i] < r) continue;
      const p = this.centro(i), dd = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (dd < bd && dd <= maxR * maxR) { bd = dd; best = p; }
    }
    return best;
  }
  // tramo recto transitable con holgura r
  tramoLibre(ax, az, bx, bz, r) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / (this.c * .5)));
    for (let k = 0; k <= n; k++) { const u = k / n; if (!this.libreEn(ax + (bx - ax) * u, az + (bz - az) * u, r)) return false; }
    return true;
  }
  // línea de visión: solo la tapan muros (los muebles no)
  vista(ax, az, bx, bz) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / this.c));
    for (let k = 1; k < n; k++) { const u = k / n; if (!this.sueloEn(ax + (bx - ax) * u, az + (bz - az) * u)) return false; }
    return true;
  }
  salaEn(x, z) {
    let pas = null;
    for (const s of this.salas) if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1) { if (!s.pasillo) return s; pas = pas || s; }
    if (pas) return pas;
    for (const p of this.puertas) if (x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && p.between) return this.salas.find(s => s.id === p.between.find(b => !/^pasillo/.test(b))) || null;
    return null;
  }
  sala(id) { return this.salas.find(s => s.id === id) || null; }
  puntoAleatorio(idSala, r, margen = .45) {
    const s = this.sala(idSala); if (!s) return null;
    for (let k = 0; k < 40; k++) {
      const x = azar(s.x0 + margen, s.x1 - margen), z = azar(s.z0 + margen, s.z1 - margen);
      if (this.libreEn(x, z, r + .1)) return { x, z };
    }
    return null;
  }
  // un sitio libre cerca de (x, z), en la misma sala y en línea recta
  puntoCerca(idSala, x, z, r, min = .9, max = 3) {
    const s = this.sala(idSala); if (!s) return null;
    for (let k = 0; k < 24; k++) {
      const a = azar(0, TAU), d = azar(min, max), px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d;
      if (px > s.x0 + .3 && px < s.x1 - .3 && pz > s.z0 + .3 && pz < s.z1 - .3 && this.libreEn(px, pz, r + .05) && this.tramoLibre(x, z, px, pz, r)) return { x: px, z: pz };
    }
    return this.puntoAleatorio(idSala, r);
  }
  // A* en 8 direcciones sin cortar esquinas; coste extra cerca de paredes para ir por el centro
  buscar(ax, az, bx, bz, r) {
    const a = this.masCercano(ax, az, r, 1.2), b = this.masCercano(bx, bz, r, 1.2);
    if (!a || !b) return null;
    const { W, H, c, libre, dist, g, padre, marca, cerrado } = this;
    const s = this.celdaDe(a.x, a.z), t = this.celdaDe(b.x, b.z);
    if (s < 0 || t < 0) return null;
    const sid = ++this.sid, tx = t % W, tz = (t / W) | 0;
    const ok = i => libre[i] === 1 && dist[i] >= r;
    const h = i => { const dx = Math.abs(i % W - tx), dz = Math.abs(((i / W) | 0) - tz); return (Math.max(dx, dz) + (Math.SQRT2 - 1) * Math.min(dx, dz)) * c; };
    const heap = [], fv = [];
    const push = (i, f) => { heap.push(i); fv.push(f); let k = heap.length - 1; while (k > 0) { const p = (k - 1) >> 1; if (fv[p] <= fv[k]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; [fv[p], fv[k]] = [fv[k], fv[p]]; k = p; } };
    const pop = () => {
      const top = heap[0], lastI = heap.pop(), lastF = fv.pop();
      if (heap.length) { heap[0] = lastI; fv[0] = lastF; let k = 0; for (;;) { const l = 2 * k + 1, rr = l + 1; let m = k; if (l < heap.length && fv[l] < fv[m]) m = l; if (rr < heap.length && fv[rr] < fv[m]) m = rr; if (m === k) break; [heap[m], heap[k]] = [heap[k], heap[m]]; [fv[m], fv[k]] = [fv[k], fv[m]]; k = m; } }
      return top;
    };
    g[s] = 0; marca[s] = sid; padre[s] = -1; push(s, h(s));
    let iter = 0, found = false;
    while (heap.length && iter++ < 80000) {
      const i = pop();
      if (cerrado[i] === sid) continue;
      cerrado[i] = sid;
      if (i === t) { found = true; break; }
      const ix = i % W, iz = (i / W) | 0;
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const nx = ix + dx, nz = iz + dz; if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
        const j = nz * W + nx; if (!ok(j) || cerrado[j] === sid) continue;
        if (dx && dz && (!ok(iz * W + nx) || !ok(nz * W + ix))) continue;
        const pen = dist[j] < r + .5 ? (r + .5 - dist[j]) * 2.4 : 0;
        const ng = g[i] + (dx && dz ? Math.SQRT2 : 1) * c * (1 + pen);
        if (marca[j] !== sid || ng < g[j]) { marca[j] = sid; g[j] = ng; padre[j] = i; push(j, ng + h(j)); }
      }
    }
    if (!found) return null;
    const celdas = []; for (let i = t; i !== -1; i = padre[i]) celdas.push(i);
    celdas.reverse();
    const pts = celdas.map(i => this.centro(i));
    pts[0] = { x: a.x, z: a.z }; pts[pts.length - 1] = { x: b.x, z: b.z };
    // suavizado: desde cada punto, saltar al más lejano que se vea en línea recta
    const out = [pts[0]];
    let k = 0;
    while (k < pts.length - 1) {
      let j = Math.min(pts.length - 1, k + 1);
      for (let m = pts.length - 1; m > k + 1; m--) if (this.tramoLibre(pts[k].x, pts[k].z, pts[m].x, pts[m].z, r * .92)) { j = m; break; }
      out.push(pts[j]); k = j;
    }
    if (Math.hypot(a.x - ax, a.z - az) < .03) out.shift();
    return out;
  }
}

/* ------------------------------------------------------------------ */
/*  Bocadillos: sprite con textura de canvas, efecto máquina de escribir */
/* ------------------------------------------------------------------ */
const F_TEXTO = '"Exo 2", "Segoe UI", system-ui, sans-serif';
const F_MONO = '"JetBrains Mono", ui-monospace, Menlo, monospace';
const hex = c => '#' + new THREE.Color(c).getHexString();

class Bocadillo {
  constructor({ nombre, rol, color, escala = 1, modo = 'mundo' }) {
    this.nombre = nombre; this.rol = rol; this.color = hex(color);
    this.claro = hex(new THREE.Color(color).lerp(new THREE.Color(0xffffff), .45));
    this.canvas = document.createElement('canvas');
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: false });   // se repinta mientras alguien habla: lo pinta la tarjeta, también si se crea durante la carga
    this.tex = new THREE.CanvasTexture(this.canvas);
    this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.generateMipmaps = false; this.tex.minFilter = THREE.LinearFilter;
    this.mat = new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthWrite: false, depthTest: false, toneMapped: false, opacity: 0 });
    this.sprite = new THREE.Sprite(this.mat);
    this.sprite.center.set(.5, 0); this.sprite.renderOrder = 30; this.sprite.visible = false;
    this.sprite.frustumCulled = false;   // three no cuenta con que esté apartado de su sitio, y lo quitaría estando a la vista
    this.sprite.userData.tripulacion = true;
    this.estado = 'oculto'; this.t = 0; this.visible = true; this.altoPanel = .6; this.anchoPanel = .9; this.baja = this.lado = 0; this.talla = 1; this.sitio = null; this.punta = .5;
    this.setModo(modo); this.afinar(escala);
  }
  // El lienzo es poco más grande que lo que ocupa en la pantalla (`escala`, sus puntos por píxel): a partir del doble, al reducirlo se pierden trazos de las letras.
  afinar(escala) {
    const k = escala <= 1.15 ? .75 : escala <= 1.6 ? 1 : 1.5; if (k === this.k) return;
    this.k = k; this.Wc = this.canvas.width = Math.round(512 * k); this.Hc = this.canvas.height = Math.round(256 * k); this.tex.dispose();
  }
  setModo(modo) {
    this.modo = modo; this.base = 1.15;   // ancho en metros si nadie da otro (ver medirBocadillo)
  }
  // texto con *acciones* en cursiva → palabras con estilo
  mostrar(texto, { compacto = false, duracion = null } = {}) {
    this.compacto = compacto; this.texto = texto;
    const palabras = []; let cursiva = false;
    for (const trozo of String(texto).split(/(\*)/)) {
      if (trozo === '*') { cursiva = !cursiva; continue; }
      for (const w of trozo.split(/(\s+)/)) if (w && !/^\s+$/.test(w)) palabras.push({ w, cursiva });
    }
    const ctx = this.ctx, k = this.k;
    const fuente = (cur, big) => `${cur ? 'italic ' : ''}${big ? 600 : 400} ${Math.round((big ? 40 : 27) * k)}px ${F_TEXTO}`;
    const maxW = (compacto ? 300 : 452) * k, esp = 7 * k;
    const lineas = [[]]; let ancho = 0;
    for (const p of palabras) {
      ctx.font = fuente(p.cursiva, compacto); p.ancho = ctx.measureText(p.w).width;
      if (ancho > 0 && ancho + esp + p.ancho > maxW && lineas.length < 6) { lineas.push([]); ancho = 0; }
      lineas[lineas.length - 1].push(p); ancho += (ancho > 0 ? esp : 0) + p.ancho;
    }
    if (lineas.length > 5) lineas.length = 5;
    this.lineas = lineas; this.fuente = fuente;
    this.total = palabras.reduce((s, p) => s + p.w.length, 0);
    this.mostrados = compacto ? this.total : 0; this.dibujados = -1;
    this.t = 0; this.estado = 'escribiendo';
    this.espera = duracion ?? sujetar(1.8 + this.total * .045, 2.2, 7);
    this.sprite.visible = this.visible;
    this.dibujar();
  }
  // a un lado de quien habla: se desplaza el sprite, y la punta se dibuja donde siga señalándolo
  apartar(lado) {
    this.lado = Math.abs(lado) < .002 ? 0 : lado; this.sprite.center.x = .5 + this.lado;
    const b = this.anchoPanel / 2, p = Math.round(sujetar(.5 + this.lado, .5 - b, .5 + b) * 64) / 64; if (p !== this.punta) { this.punta = p; this.dibujados = -1; }
  }
  ocultar() { if (this.estado !== 'oculto') { this.estado = 'saliendo'; this.t = 0; } }
  get hablando() { return this.estado === 'escribiendo' && !this.compacto; }
  get activo() { return this.estado !== 'oculto'; }
  dibujar() {
    if (this.dibujados === this.mostrados) return;
    this.dibujados = this.mostrados;
    const { ctx, k, Wc, Hc } = this;
    ctx.clearRect(0, 0, Wc, Hc);
    const lh = (this.compacto ? 48 : 35) * k, pad = 16 * k, cab = this.compacto ? 0 : 30 * k, cola = 16 * k;
    const n = this.lineas.length;
    let anchoMax = 0; ctx.font = this.fuente(false, this.compacto);
    for (const l of this.lineas) { let w = 0; for (const p of l) w += p.ancho + 7 * k; anchoMax = Math.max(anchoMax, w); }
    if (!this.compacto) { ctx.font = `600 ${Math.round(17 * k)}px ${F_MONO}`; anchoMax = Math.max(anchoMax, ctx.measureText(`${this.nombre} · ${this.rol}`.toUpperCase()).width + 30 * k); }
    const bw = Math.min(Wc - 8 * k, Math.max(this.compacto ? 90 * k : 220 * k, anchoMax + pad * 2));
    const bh = cab + n * lh + pad * 2 - (this.compacto ? 6 * k : 0);
    const x = (Wc - bw) / 2, y = Hc - cola - bh - 2 * k;
    this.altoPanel = (Hc - y) / Hc; this.anchoPanel = bw / Wc;   // parte del sprite que ocupa el dibujo (nace abajo)
    const cx = sujetar(Wc * this.punta, x + 32 * k, x + bw - 32 * k);
    // panel
    ctx.beginPath(); ctx.roundRect(x, y, bw, bh, 16 * k);
    ctx.moveTo(cx - 12 * k, y + bh); ctx.lineTo(cx, y + bh + cola); ctx.lineTo(cx + 12 * k, y + bh);
    ctx.fillStyle = 'rgba(13, 9, 30, 0.95)'; ctx.fill();
    ctx.strokeStyle = this.color; ctx.globalAlpha = .9; ctx.lineWidth = 2.5 * k; ctx.stroke(); ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(13, 9, 30, 0.95)'; ctx.fillRect(cx - 10.5 * k, y + bh - 3 * k, 21 * k, 4 * k);   // tapa la línea del borde donde nace la cola
    // cabecera
    let cy = y + pad;
    if (!this.compacto) {
      ctx.textBaseline = 'top'; ctx.font = `600 ${Math.round(17 * k)}px ${F_MONO}`;
      ctx.fillStyle = this.color; ctx.beginPath(); ctx.arc(x + pad + 4 * k, cy + 9 * k, 4 * k, 0, TAU); ctx.fill();
      const nom = this.nombre.toUpperCase(); ctx.fillText(nom, x + pad + 16 * k, cy);
      const wn = ctx.measureText(nom).width; ctx.fillStyle = '#a99cd6'; ctx.fillText(' · ' + this.rol.toUpperCase(), x + pad + 16 * k + wn, cy);
      cy += cab;
    }
    // texto (hasta `mostrados` caracteres)
    let quedan = this.mostrados;
    ctx.textBaseline = 'top';
    for (const l of this.lineas) {
      let lx = this.compacto ? (Wc - (l.reduce((s, p) => s + p.ancho, 0) + 7 * k * (l.length - 1))) / 2 : x + pad;
      for (const p of l) {
        if (quedan <= 0) break;
        const vis = p.w.slice(0, quedan); quedan -= p.w.length;
        ctx.font = this.fuente(p.cursiva, this.compacto); ctx.fillStyle = p.cursiva ? this.claro : '#f1eaff';
        ctx.fillText(vis, lx, cy + (this.compacto ? 2 * k : 1 * k)); lx += p.ancho + 7 * k;
      }
      cy += lh;
    }
    this.tex.needsUpdate = true;
  }
  update(dt, ancho = 0) {
    if (this.estado === 'oculto') return;
    this.t += dt;
    let op = 1, esc = 1;
    if (this.estado === 'escribiendo') {
      this.mostrados = Math.min(this.total, Math.floor(this.t * 34));
      if (this.mostrados >= this.total) { this.estado = 'leyendo'; this.t = 0; }
      const u = Math.min(1, (this.mostrados ? 1 : 0) + this.t * 8); esc = .9 + .1 * Math.min(1, u); op = Math.min(1, this.t * 8 + .2);
    } else if (this.estado === 'leyendo') { if (this.t > this.espera) { this.estado = 'saliendo'; this.t = 0; } }
    else if (this.estado === 'saliendo') { op = 1 - this.t / .35; if (op <= 0) { this.estado = 'oculto'; this.sprite.visible = false; return; } }
    this.dibujar();
    this.mat.opacity = op * this.op;
    const w = (ancho || this.base) * esc; this.sprite.scale.set(w, w * this.Hc / this.Wc, 1);
  }
  op = 0;
  dispose() { this.tex.dispose(); this.mat.dispose(); this.sprite.removeFromParent(); }
}

/* ------------------------------------------------------------------ */
/*  Voces: pitidos y maullidos procedurales (opcionales)              */
/* ------------------------------------------------------------------ */
class Voces {
  constructor({ context, destino }) {
    this.ctx = context; this.out = context.createGain(); this.out.gain.value = .55;
    this.out.connect(destino || context.destination);
  }
  decir(tipo, n, gain, pan) {
    const ctx = this.ctx; if (!ctx || ctx.state !== 'running' || gain <= .01) return;
    const t0 = ctx.currentTime + .02;
    const salida = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    if (salida.pan) salida.pan.value = sujetar(pan, -.9, .9);
    salida.connect(this.out);
    const nota = (f0, f1, ini, dur, forma, vol, filtro) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = forma;
      o.frequency.setValueAtTime(f0, ini); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, ini + dur);
      g.gain.setValueAtTime(0, ini); g.gain.linearRampToValueAtTime(vol * gain, ini + Math.min(.02, dur / 4)); g.gain.exponentialRampToValueAtTime(.0001, ini + dur);
      let nodo = o;
      if (filtro) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = filtro; o.connect(f); nodo = f; }
      nodo.connect(g); g.connect(salida); o.start(ini); o.stop(ini + dur + .05);
    };
    if (tipo === 'gato') {   // f1 = 0 o null: nota sin deslizar
      const m = Math.min(2, Math.max(1, Math.round(n / 25)));
      for (let k = 0; k < m; k++) { const ini = t0 + k * .42, f = azar(560, 700); nota(f, f * 1.45, ini, .16, 'triangle', .22, 2400); nota(f * 1.45, f * .9, ini + .15, .22, 'triangle', .2, 2400); }
    } else if (tipo === 'pulcro') {
      const notas = [1046, 1175, 1318, 1568, 1760], m = Math.min(7, Math.max(2, Math.round(n / 9)));
      for (let k = 0; k < m; k++) nota(elegir(notas), null, t0 + k * .085, .055, 'square', .07, 3200);
    } else if (tipo === 'tuerca') {
      const notas = [196, 220, 247, 262, 294], m = Math.min(6, Math.max(2, Math.round(n / 10)));
      for (let k = 0; k < m; k++) { const f = elegir(notas); nota(f, f * .97, t0 + k * .11, .09, 'sawtooth', .09, 900); }
    } else {
      const notas = tipo === 'ada' ? [440, 494, 523, 587, 659] : [523, 587, 659, 784, 880], m = Math.min(6, Math.max(2, Math.round(n / 11)));
      for (let k = 0; k < m; k++) { const f = elegir(notas); nota(f, f * 1.003, t0 + k * .12, .2, 'sine', .12); nota(f * 2, f * 2.01, t0 + k * .12, .14, 'sine', .03); }
    }
    setTimeout(() => { try { salida.disconnect(); } catch {} }, 4000);
  }
  dispose() { try { this.out.disconnect(); } catch {} }
}

/* ------------------------------------------------------------------ */
/*  La tripulación                                                     */
/* ------------------------------------------------------------------ */
let texturaSombra = null;
function sombraCompartida() {
  if (texturaSombra) return texturaSombra;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,.6)'); gr.addColorStop(.5, 'rgba(0,0,0,.28)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  texturaSombra = new THREE.CanvasTexture(c);
  return texturaSombra;
}

/**
 * @param {THREE.Object3D} scene  escena (o grupo) donde se añaden los personajes
 * @param {object} layout        layout.json de la nave ({ rooms, doors, ship }) o { rooms } si se pasa `grid`
 * @param {object} opciones      ver README.md
 */
function* levantar(scene, layout, opciones = {}) {
  const o = {
    reparto: REPARTO, puntos: PUNTOS, calidad: 'alta', colliders: [], grid: null, tile: 1.5,
    bocadillos: 'mundo', radioBocadillos: 11, onEvento: null, onHablar: null, audio: null,
    ...opciones,
  };
  const D = o.dialogos || {}, PAREJAS = o.parejas || [];
  const nav = new Navegacion(layout, { grid: o.grid, tile: o.tile, colliders: o.colliders }); yield;
  const raiz = new THREE.Group(); raiz.name = 'tripulacion'; raiz.userData.module = raiz.userData.movil = true; scene.add(raiz);
  // Los bocadillos, en su grupo y los últimos: three ordena primero por el orden del grupo, y sin esto el holograma del puente se pintaba encima del texto.
  const globos = new THREE.Group(); globos.renderOrder = 30; globos.userData.movil = true; raiz.add(globos);
  (scene.userData.encima ||= new Set()).add(globos);   // la iluminación los dibuja después de su alisado de bordes, que emborronaba las letras (postproceso.js)
  const geoSombra = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const matSombra = new THREE.MeshBasicMaterial({ map: sombraCompartida(), transparent: true, depthWrite: false, toneMapped: false });
  let voces = o.audio?.context ? new Voces(o.audio) : null;
  const emitir = (nombre, detalle) => {
    try {
      if (o.onEvento) o.onEvento(nombre, detalle);
      else dispatchEvent(new CustomEvent('malkevnia:' + nombre, { detail: detalle }));
    } catch (e) { console.warn('tripulación: evento', nombre, e); }
  };

  // puntos de interés validados contra el plano
  const puntos = [];
  // un sitio elevado solo vale si hay un mueble debajo (si no se pasan colliders, se da por bueno)
  const hayMueble = p => !(o.colliders?.length > 0) || o.colliders.some(c => c && !c.tripulacion && p.x >= Math.min(c[0], c[2]) - .06 && p.x <= Math.max(c[0], c[2]) + .06 && p.z >= Math.min(c[1], c[3]) - .06 && p.z <= Math.max(c[1], c[3]) + .06);
  // y si la escena se puede medir (o.medirApoyo), se tumba a la altura del mueble que haya de verdad: otros módulos los cambian
  const tieneSoporte = p => {
    if (!hayMueble(p)) return false;
    const y = o.medirApoyo?.(p.x, p.z); if (y === undefined) return true;
    if (!(y > .2 && y < 1.4)) return false;
    p.y = y; return true;
  };
  const resolver = (s, v) => Array.isArray(v) && v.length === 4 && typeof v[0] === 'string' ? [s[v[0]] + v[1], s[v[2]] + v[3]] : v;
  for (const p0 of o.puntos) {
    const p = { ...p0, ocupadoPor: null };
    const s = nav.sala(p.sala);
    if (p.en) { if (!s) continue; [p.x, p.z] = resolver(s, p.en); }
    else if (p.x == null) continue;
    if (s) { if (p.desde) p.desde = resolver(s, p.desde); if (p.mira) p.mira = resolver(s, p.mira); }
    if (p.y > 0 && p.desde) {
      const ap = nav.masCercano(p.desde[0], p.desde[1], .3, .7);
      p.ax = ap ? ap.x : p.desde[0]; p.az = ap ? ap.z : p.desde[1]; p.soporte = !!ap && tieneSoporte(p); puntos.push(p); yield;
      continue;
    }
    const q = nav.masCercano(p.x, p.z, .32, .9);
    if (!q) continue;
    p.x = q.x; p.z = q.z; p.y = 0; puntos.push(p);
  }

  const agentes = [];
  let reloj = 0, ultimaPareja = -100;
  const parejaHecha = new Map();
  const jug = { x: 0, z: 0, y: 1.6, yaw: 0, v: 0, hay: false, ocupado: false, px: null, pz: null };
  const obs = { x: 0, y: 1.6, z: 0, hay: false, dentro: false, cam: null, cx: 0, cz: 0, pitch: 0, escala: o.escala || globalThis.devicePixelRatio || 1 };   // quien mira (la cámara)
  const tmp = new THREE.Vector3();

  function crearAgente(def) {
    const fab = o.fabricas?.[def.modelo];
    if (!fab) { console.warn('tripulación: sin modelo para', def.id); return null; }
    let modelo;
    try { modelo = fab({ calidad: o.calidad, color: def.color }); }
    catch (e) { console.warn('tripulación: fallo al crear', def.id, e); return null; }
    raiz.add(modelo.root);
    const sombra = modelo.sombra !== false ? new THREE.Mesh(geoSombra, matSombra) : null;
    if (sombra) { sombra.scale.setScalar((modelo.radio || .3) * 2.7); sombra.renderOrder = 1; raiz.add(sombra); }
    const color = modelo.colorAcento ?? def.color ?? 0xb9a6ff;
    const boc = new Bocadillo({ nombre: def.nombre, rol: def.rol, color, escala: obs.escala, modo: o.bocadillos });
    globos.add(boc.sprite);
    const a = {
      def, id: def.id, nombre: def.nombre, modelo, sombra, boc, color,
      D: D[def.id] || {}, radio: Math.max(.18, modelo.radio || .3),
      vAndar: modelo.velocidades?.andar || 1, vCorrer: modelo.velocidades?.correr || (modelo.velocidades?.andar || 1) * 1.8,
      x: 0, z: 0, y: 0, yaw: azar(-Math.PI, Math.PI), vel: 0, vObj: 0,
      modo: 'pensar', estado: null, variante: null, objetivo: null, ruta: null, iRuta: 0, tModo: 0, percha: null,
      sala: null, previo: null, atiende: null, pareja: null, salto: null, girarA: null,
      ultimoEncuentro: -100, ultimoCerca: -100, ultimaCarrera: -100, ultimoZzz: -100, tSoliloquio: azar(18, 40),
      bloqueo: 0, refPos: { x: 0, z: 0, t: 0 }, bolsas: {}, iConv: 0, caricias: 0, encontrado: false, losT: 0, los: false, d: 99,
      hablaHasta: 0, siguienteCharla: 0, fallos: 0, tReplan: -100, ultimaCharla: -100, visto: true, tVisto: 0, dtOculto: 0,
    };
    a.interaccion = { x: 0, z: 0, r: RADIO_USO[def.modelo] || RADIO_USO.resto, label: `${def.verbo || 'Hablar con'} ${def.nombre}`, module: true, tripulante: def.id, run: () => hablar(def.id) };
    return a;
  }

  /* ---------- utilidades de cada agente ---------- */
  const tiene = (a, lista, v) => (a.modelo[lista] || []).includes(v);
  function estado(a, nombre, variante) {
    if (nombre === 'correr' && !tiene(a, 'estados', 'correr')) nombre = 'andar';
    if (nombre === 'actividad' && variante && !tiene(a, 'actividades', variante)) variante = a.modelo.actividades?.[0];
    if (a.estado === nombre && a.variante === variante) return;
    a.estado = nombre; a.variante = variante;
    try { a.modelo.setEstado(nombre, variante ? { variante } : {}); } catch (e) { console.warn(e); }
  }
  function gesto(a, nombre) { if (!tiene(a, 'gestos', nombre)) return 0; try { return a.modelo.gesto(nombre) || 0; } catch { return 0; } }
  function frase(a, cubeta) {
    const lista = a.D[cubeta]; if (!lista?.length) return null;
    let bolsa = a.bolsas[cubeta];
    if (!bolsa?.length) { bolsa = a.bolsas[cubeta] = lista.map((_, i) => i).sort(() => Math.random() - .5); }
    return lista[bolsa.pop()];
  }
  function fraseSala(a) { const l = a.D.salas?.[a.sala]; return l?.length && Math.random() < .45 ? elegir(l) : null; }
  function visibleParaObs(a) { return !obs.hay || enPlano() || (a.visto && Math.hypot(obs.x - a.x, obs.z - a.z) < o.radioBocadillos); }
  const enPlano = () => o.bocadillos === 'pantalla';   // vista de plano: todos a la vista, bocadillos de tamaño fijo en pantalla
  // ¿Lo ve el observador? Tras los muros no se dibuja ni se anima: solo sigue con su camino. Desde fuera de la nave se ven todos.
  function comprobarVista(a) {
    if (!obs.dentro) { a.visto = true; return; }
    if (o.salaVisible && !o.salaVisible(a.sala)) { a.visto = false; return; }   // tras una puerta cerrada
    const dx = a.x - obs.x, dz = a.z - obs.z, d = Math.hypot(dx, dz), lx = -dz / (d || 1) * .7, lz = dx / (d || 1) * .7;
    if (d < 2.5 || nav.vista(obs.x, obs.z, a.x, a.z) || nav.vista(obs.x, obs.z, a.x + lx, a.z + lz) || nav.vista(obs.x, obs.z, a.x - lx, a.z - lz)) a.tVisto = reloj;
    a.visto = reloj - a.tVisto < .4;
  }
  // Tamaño y sitio del bocadillo para que se lea: de cerca ocupa siempre lo mismo en pantalla (≈290 px, más si la nave
  // baja la resolución), de lejos mengua a medias, y se recoloca para no salirse de la pantalla ni quedar bajo lo que la página pinta por
  // encima del 3D (`letreros` y `aviso`, el de la E). `baja` es lo que baja respecto a su altura natural; `lado`, lo que se aparta de quien
  // habla, en anchos de bocadillo; y `talla`, lo que encoge si entero no cabe en ninguna parte.
  // `porFondo` es el ancho por cada metro de fondo: con él, `anchoEn` da el que toca a la altura a la que de verdad está el bocadillo.
  const medida = { y: 0, ancho: 0, baja: 0, lado: 0, talla: 1, porFondo: 0, fondo0: 0, fondoY: 0 };
  const anchoEn = (m, y) => m.porFondo ? m.porFondo * Math.max(.05, m.fondo0 + y * m.fondoY) : m.ancho;
  const pisan = (l, t, r, b, q) => Math.max(0, Math.min(r, q.right) - Math.max(l, q.left)) * Math.max(0, Math.min(b, q.bottom) - Math.max(t, q.top));
  // En píxeles. El natural, sobre la cabeza, si ahí no lo tapa nada; si no, el que menos se aleje de él sin quedar tapado ni tapar la cara. El último elegido
  // tiene ventaja, para que no vaya y venga entre dos parecidos.
  function buscarSitio(boc, x, base, medio, alto, W, H, cara, tapan) {
    const quieto = boc.sitio, aire = quieto ? 14 : 5, nat = { x: sujetar(x, 8 + medio, W - 8 - medio), y: sujetar(base, alto + 6, H - 8), talla: 1, coste: 0 };
    if (!tapan.some(r => pisan(nat.x - medio, nat.y - alto, nat.x + medio, nat.y, { left: r.left - aire, right: r.right + aire, top: r.top - aire, bottom: r.bottom + aire }))) { boc.sitio = null; return nat; }
    if (quieto && reloj - quieto.t < .1) { const m = medio * quieto.talla, h = alto * quieto.talla; return { x: sujetar(x + quieto.x, 8 + m, W - 8 - m), y: sujetar(base + quieto.y, h + 6, H - 8), talla: quieto.talla }; }   // diez veces por segundo bastan
    let mejor = null;
    for (const talla of [1, .75]) {
      const m = medio * talla, h = alto * talla, xs = [x, cara.left - 10 - m, cara.right + 10 + m], ys = [base, cara.top - 4];
      for (const r of tapan) { xs.push(r.left - 8 - m, r.right + 8 + m); ys.push(r.bottom + 6 + h, r.top - 6); }
      for (const px of xs) for (const py of ys) {
        const cx = sujetar(px, 8 + m, W - 8 - m), y = sujetar(py, h + 6, H - 8);
        let coste = (1 - talla) * 120 + (Math.abs(cx - nat.x) + Math.abs(y - nat.y)) / H * 60 + 90 * pisan(cx - m, y - h, cx + m, y, cara) / ((cara.right - cara.left) * (cara.bottom - cara.top));
        for (const r of tapan) { const pisa = pisan(cx - m - 3, y - h - 3, cx + m + 3, y + 3, r); if (pisa) coste += 40 + 3000 * pisa / (2 * m * h); }
        if (y - h > cara.top && Math.abs(cx - x) < m) coste += 40;   // sobre el pecho no: la punta señalaría al suelo
        if (quieto && quieto.talla === talla && Math.abs(cx - x - quieto.x) + Math.abs(y - base - quieto.y) < 30) coste -= 8;
        if (!mejor || coste < mejor.coste) mejor = { x: cx, y, talla, coste };
      }
    }
    boc.sitio = { x: mejor.x - x, y: mejor.y - base, talla: mejor.talla, t: reloj };
    return mejor;
  }
  function medirBocadillo(a) {
    const alto = a.modelo.altura || 1, techo = a.y + (a.modo === 'descanso' && alto < .7 ? alto * .8 : alto), cam = obs.cam; medida.baja = medida.lado = medida.porFondo = 0; medida.talla = 1;
    const d = obs.hay ? Math.max(.5, Math.hypot(a.x - obs.x, a.z - obs.z)) : 2.6;
    if (!cam) { medida.y = Math.max(techo + .2, a.y + (alto < .7 ? .95 : 0)); medida.ancho = 1.15 * sujetar(d / 2.6, .62, 1.25); return medida; }
    const t = Math.tan(cam.fov * Math.PI / 360) / (cam.zoom || 1), hp = globalThis.innerHeight || 720;
    const px = Math.min(290 / sujetar(obs.escala, .66, 1), hp * cam.aspect * .6);
    if (enPlano()) {
      const d3 = Math.hypot(a.x - obs.cx, techo - obs.y, a.z - obs.cz);
      medida.ancho = px * .9 * (a.boc.compacto ? .8 : 1) * 2 * t * d3 / hp; medida.y = techo + .1 + medida.ancho * .03;
      return medida;
    }
    // En la pantalla manda lo que está por delante de quien mira, no la distancia: contando la distancia, quien habla a un lado saldría con el bocadillo
    // enorme y por encima del borde.
    const ex = a.x - obs.cx, ez = a.z - obs.cz, dh = ex * obs.fx + ez * obs.fz, delante = Math.max(.3, dh), hondo = Math.max(.04, dh * Math.cos(obs.pitch) + (techo - obs.y) * Math.sin(obs.pitch));   // hasta donde corta la cámara: con un tope mayor, al atravesar a Ada o a Vega el bocadillo crecía hasta tapar la pantalla
    const dEf = hondo < 2.6 ? hondo : 2.6 + (hondo - 2.6) * .5;
    const ancho = sujetar(px * 2 * t * dEf / hp, .004, 2.4) * (a.boc.compacto ? .8 : 1), h = ancho * .5 * a.boc.altoPanel;
    const abajo = obs.pitch - Math.atan(t * (obs.aviso ? sujetar(2 * (obs.aviso.top - 10) / hp - 1, 0, .62) : .62)), arriba = obs.pitch + Math.atan(t * .94);
    let y = techo + .08 + ancho * .05;
    if (abajo > -1.4) y = Math.max(y, Math.min(obs.y + delante * Math.tan(abajo), techo + 1));
    if (arriba < 1.4) y = Math.min(y, Math.max(obs.y + delante * Math.tan(arriba) - h, techo - .9));   // antes de salirse por arriba, le tapa la cara
    // El bocadillo no está a la altura de la cabeza, sino donde se vea: mirando a Pulcro desde encima queda mucho más cerca que él, y con el fondo de la cabeza tapaba la pantalla.
    const c = Math.cos(obs.pitch), n = Math.sin(obs.pitch); medida.porFondo = ancho / hondo; medida.fondo0 = dh * c - obs.y * n; medida.fondoY = n;
    if (dh > .05) {
      const f = hp / (2 * t), fondo = yw => Math.max(.05, dh * c + (yw - obs.y) * n), u = f / fondo(y), v = f / hondo, W = hp * cam.aspect, x = W / 2 + (ez * obs.fx - ex * obs.fz) * u;
      const medio = ancho / 2 * v * a.boc.anchoPanel, py = yw => hp / 2 - f * ((yw - obs.y) * c - dh * n) / fondo(yw), lejos = Math.abs(x - W / 2) - 2.2 * f;
      let p = sujetar(x, 8 + medio, W - 8 - medio);
      if (lejos > 0) { p += Math.sign(x - W / 2) * lejos; a.boc.sitio = null; }   // ya está a la espalda de quien mira: el bocadillo, que se quedaba en el borde, se va por ahí
      else {
        const cara = { left: x - .15 * u, right: x + .15 * u, top: py(techo), bottom: py(techo - Math.min(.3, alto * .4)) };
        const s = buscarSitio(a.boc, x, py(y), medio, h * v, W, hp, cara, obs.aviso ? [...obs.letreros || [], obs.aviso] : obs.letreros || []);
        p = s.x; medida.talla = s.talla; medida.baja = y - (obs.y + dh * Math.tan(obs.pitch + Math.atan(t * (1 - 2 * s.y / hp))));
      }
      medida.lado = (x - p) / (ancho * medida.talla * v);
    }
    medida.y = y; medida.ancho = ancho;
    return medida;
  }
  function decir(a, texto, op = {}) {
    if (!texto) return 0;
    a.boc.visible = visibleParaObs(a);
    a.boc.afinar(obs.escala); a.boc.mostrar(texto, op);
    const dur = op.compacto ? a.boc.espera : a.boc.total / 34 + a.boc.espera;
    a.hablaHasta = reloj + (op.compacto ? 0 : a.boc.total / 34);
    if (!op.compacto && a.boc.visible) {
      try { o.onHablar?.({ id: a.id, nombre: a.nombre, rol: a.def.rol, color: a.color }, texto); } catch {}
      if (voces) {
        const d = jug.hay ? Math.hypot(jug.x - a.x, jug.z - a.z) : obs.hay && !(enPlano() && obs.x === obs.cx) ? Math.hypot(obs.x - a.x, obs.z - a.z) : 6;
        const ang = jug.hay ? Math.atan2(a.x - jug.x, a.z - jug.z) : 0;
        // yaw de la nave: 0 mira a −Z; derecha = (cos yaw, −sin yaw)
        const pan = jug.hay ? Math.sin(difAng(Math.atan2(-Math.sin(jug.yaw), -Math.cos(jug.yaw)), ang)) * .8 : 0;
        voces.decir(a.def.modelo, a.boc.total, sujetar(1 - (d - 2) / 9, 0, 1), pan);
      }
    }
    return dur;
  }
  function colocar(a, x, z, y = 0) { a.x = x; a.z = z; a.y = y; a.sala = nav.salaEn(x, z)?.id || a.sala; }
  function liberarPunto(a) { if (a.objetivo?.punto?.ocupadoPor === a.id) a.objetivo.punto.ocupadoPor = null; }

  function irA(a, x, z, objetivo, { correr = false } = {}) {
    const ruta = nav.buscar(a.x, a.z, x, z, a.radio);
    if (!ruta || !ruta.length) return false;
    if (a.objetivo?.punto !== objetivo?.punto) liberarPunto(a);
    a.ruta = ruta; a.iRuta = 0; a.objetivo = objetivo; a.correr = correr;
    a.modo = 'ir'; a.bloqueo = 0; a.refPos = { x: a.x, z: a.z, t: reloj };
    if (objetivo?.punto) objetivo.punto.ocupadoPor = a.id;
    estado(a, correr ? 'correr' : 'andar');
    return true;
  }
  function elegirSala(a) {
    const pares = Object.entries(a.def.salas || {}).filter(([id]) => nav.sala(id)).map(([id, p]) => [id, id === a.sala ? p * 1.8 : p]);
    return elegirPeso(pares.length ? pares : nav.salas.map(s => [s.id, 1]));
  }
  function elegirPunto(a, tipo) {
    const lista = puntos.filter(p => p.tipo === tipo && (!(p.y > 0) || p.soporte) && (!p.para || p.para.includes(a.id) || p.para.includes(a.def.modelo)) && (!p.ocupadoPor || p.ocupadoPor === a.id) && p !== a.ultimoPunto);
    if (!lista.length) return null;
    return elegirPeso(lista.map(p => [p, (p.peso || 1) * (a.def.salas?.[p.sala] ? 1 + a.def.salas[p.sala] * .3 : .6) * (p.sala === a.sala ? 2.2 : 1)]));
  }

  function pensar(a) {
    a.ruta = null; a.percha = a.percha || null;
    if (a.percha) { bajar(a); return; }
    const accion = elegirPeso(Object.entries(a.def.ritmo || { paseo: 1, quieto: 1 }));
    if (accion === 'punto' || accion === 'descanso') {
      const p = elegirPunto(a, accion === 'punto' ? 'actividad' : 'descanso');
      if (p && irA(a, p.y > 0 ? p.ax : p.x, p.y > 0 ? p.az : p.z, { tipo: p.tipo, punto: p, variante: p.variante })) return;
      if (accion === 'descanso' && !p) { estado(a, 'descanso'); a.modo = 'descanso'; a.tModo = azar(15, 30); return; }
    }
    if (accion === 'barrer') {
      const sala = elegirSala(a), q = nav.puntoAleatorio(sala, a.radio);
      if (q && irA(a, q.x, q.z, { tipo: 'barrer', sala, quedan: Math.floor(azar(6, 12)) })) return;
    }
    if (accion === 'quieto') { estado(a, 'reposo'); a.modo = 'quieto'; a.tModo = azar(2.5, 6); return; }
    const sala = elegirSala(a), q = nav.puntoAleatorio(sala, a.radio);
    if (q && irA(a, q.x, q.z, { tipo: 'paseo', sala })) return;
    estado(a, 'reposo'); a.modo = 'quieto'; a.tModo = azar(1, 3);
  }

  function llegar(a) {
    const ob = a.objetivo; a.ruta = null; a.vel = 0;
    if (a.modo === 'seguir') return;
    if (!ob) { pensar(a); return; }
    if (ob.tipo === 'barrer') {
      estado(a, 'actividad', 'barrer'); a.modo = 'actividad'; a.tModo = azar(1.2, 3);
      return;
    }
    if (ob.tipo === 'paseo') { estado(a, 'reposo'); a.modo = 'quieto'; a.tModo = azar(2, 5); a.objetivo = null; return; }
    const p = ob.punto;
    if (p?.y > 0) { subir(a, p); return; }
    if (p?.mira) { a.modo = 'girar'; a.girarA = Math.atan2(p.mira[0] - a.x, p.mira[1] - a.z); return; }
    empezarPunto(a);
  }
  function empezarPunto(a) {
    const ob = a.objetivo, p = ob?.punto;
    a.ultimoPunto = p;
    if (ob?.tipo === 'descanso') { estado(a, 'descanso'); a.modo = 'descanso'; a.tModo = a.id === 'gato' ? azar(45, 110) : azar(20, 45); }
    else { estado(a, 'actividad', ob?.variante); a.modo = 'actividad'; a.tModo = azar(12, 28); }
  }
  // saltos del gato a sitios elevados
  function subir(a, p) {
    a.modo = 'saltar'; a.percha = p;
    a.salto = { x0: a.x, z0: a.z, y0: 0, x1: p.x, z1: p.z, y1: p.y, t: -.3, dur: .55, alFinal: () => {
      a.modo = 'girar'; a.girarA = p.mira ? Math.atan2(p.mira[0] - a.x, p.mira[1] - a.z) : a.yaw;
    } };
    a.yaw = Math.atan2(p.x - a.x, p.z - a.z);
    estado(a, 'reposo');
  }
  function bajar(a, despues = () => pensar(a)) {
    const p = a.percha;
    a.modo = 'saltar'; liberarPunto(a);
    const dx = p.ax - p.x, dz = p.az - p.z, L = Math.hypot(dx, dz) || 1;
    const x1 = p.ax + dx / L * .25, z1 = p.az + dz / L * .25, q = nav.masCercano(x1, z1, a.radio, .8) || { x: p.ax, z: p.az };
    a.yaw = Math.atan2(q.x - a.x, q.z - a.z);
    a.salto = { x0: a.x, z0: a.z, y0: a.y, x1: q.x, z1: q.z, y1: 0, t: -.25, dur: .5, alFinal: () => { a.percha = null; despues(); } };
    estado(a, 'reposo');
  }

  // el gato, si le has hecho caso, te acompaña un rato (y corre si te alejas)
  function seguir(a) {
    if (a.percha) { a.previo = null; a.atiende = null; bajar(a, () => seguir(a)); return; }
    liberarPunto(a); a.previo = null; a.atiende = null; a.objetivo = null; a.ruta = null;
    a.modo = 'seguir'; a.tModo = azar(28, 50); a.tRuta = 0; a.vel = 0; a.bloqueo = 0;
    decir(a, frase(a, 'seguir'));
  }
  function replanificar(a) {
    if (a.modo === 'seguir') { a.ruta = null; a.tRuta = .15; return; }
    const fin = a.ruta?.[a.ruta.length - 1];
    if (!fin || !irA(a, fin.x, fin.z, a.objetivo, { correr: a.correr })) pensar(a);
  }

  /* ---------- encuentros con el jugador ---------- */
  function guardarContexto(a) {
    if (a.previo) return;
    a.previo = { modo: a.modo, objetivo: a.objetivo, estado: a.estado, variante: a.variante, tModo: a.tModo };
  }
  function reanudar(a) {
    const p = a.previo; a.previo = null; a.atiende = null;
    if (!p) { pensar(a); return; }
    if (p.modo === 'ir' && p.objetivo) {
      const ob = p.objetivo, pt = ob.punto;
      const x = pt ? (pt.y > 0 ? pt.ax : pt.x) : null;
      if (pt && irA(a, x, pt.y > 0 ? pt.az : pt.z, ob)) return;
      if (ob.tipo === 'barrer' || ob.tipo === 'paseo') { pensar(a); return; }
      pensar(a); return;
    }
    if (p.modo === 'actividad' || p.modo === 'descanso' || p.modo === 'quieto') {
      a.modo = p.modo; a.tModo = Math.max(3, p.tModo); a.objetivo = p.objetivo;
      estado(a, p.estado, p.variante); return;
    }
    pensar(a);
  }
  function atender(a, { saludo = true } = {}) {
    if (a.modo === 'saltar') return;
    if (a.modo === 'pareja') terminarPareja(a.pareja);
    if (a.modo !== 'atender') {
      guardarContexto(a);
      a.modo = 'atender'; a.ruta = null; a.vel = 0;
      if (a.estado === 'andar' || a.estado === 'correr' || a.estado === 'descanso' || a.estado === 'actividad') estado(a, 'reposo');
      a.atiende = { desde: reloj, fuera: 0, frases: 0, hablado: false };
      a.siguienteCharla = reloj + azar(7, 11);
    }
    if (saludo) {
      gesto(a, 'saludo');
      const t = (Math.random() < .35 && fraseSala(a)) || frase(a, 'saludo');
      decir(a, t);
    }
  }
  function terminarAtencion(a) {
    if (a.atiende?.hablado && Math.random() < .7) decir(a, frase(a, 'despedida'));
    a.ultimoEncuentro = reloj; a.quiereSeguir = false;
    reanudar(a);
  }
  function hablar(id) {
    const a = agentes.find(x => x.id === id); if (!a || a.modo === 'saltar') return;
    a.ultimaCharla = reloj;
    emitir('crew', { id: a.id, name: a.nombre });
    if (a.id === 'gato' || a.def.modelo === 'gato') emitir('cat', { room: a.sala, accion: 'acariciar' });
    const dormido = a.modo === 'descanso';
    atender(a, { saludo: false });
    a.atiende.hablado = true; a.atiende.fuera = 0; a.siguienteCharla = reloj + azar(12, 16);
    if (a.def.modelo === 'gato' && (dormido || a.caricias++ % 2 === 0) && a.D.caricia?.length) {
      gesto(a, 'alegria'); decir(a, frase(a, 'caricia'));
      a.quiereSeguir = !!a.D.seguir?.length && (a.previo?.modo === 'seguir' || Math.random() < .7);
    } else {
      const lista = a.D.conversacion || [];
      const t = lista.length ? lista[a.iConv++ % lista.length] : frase(a, 'charla');
      if (dormido) gesto(a, 'duda'); else if (a.iConv > 1 && Math.random() < .5) gesto(a, elegir(['alegria', 'duda']));
      decir(a, t);
    }
  }

  /* ---------- charlas entre tripulantes ---------- */
  function terminarPareja(par) {
    if (!par || par.fin) return; par.fin = true;
    for (const a of [par.a, par.b]) if (a.modo === 'pareja') { a.pareja = null; reanudar(a); }
  }
  function intentarParejas() {
    if (reloj - ultimaPareja < 35 || !PAREJAS.length || jug.ocupado) return;
    const libres = agentes.filter(a => ['ir', 'quieto', 'actividad'].includes(a.modo) && !a.percha);
    for (let i = 0; i < libres.length; i++) for (let j = i + 1; j < libres.length; j++) {
      const a = libres[i], b = libres[j];
      if (Math.hypot(a.x - b.x, a.z - b.z) > 1.9 || !nav.vista(a.x, a.z, b.x, b.z)) continue;
      if (obs.hay && !enPlano() && Math.hypot(obs.x - a.x, obs.z - a.z) > 12) continue;
      const opciones = PAREJAS.filter(p => (p.a === a.id && p.b === b.id) || (p.a === b.id && p.b === a.id));
      if (!opciones.length || Math.random() < .4) continue;
      const clave = [a.id, b.id].sort().join('+'), hechas = parejaHecha.get(clave) || { t: -999, usados: [] };
      if (reloj - hechas.t < 150) continue;
      let pend = opciones.filter(p => !hechas.usados.includes(p)); if (!pend.length) { hechas.usados = []; pend = opciones; }
      const guion = elegir(pend); hechas.usados.push(guion); hechas.t = reloj; parejaHecha.set(clave, hechas);
      const par = { a, b, guion, i: 0, t: 0.4, fin: false };
      for (const x of [a, b]) { guardarContexto(x); x.modo = 'pareja'; x.pareja = par; x.ruta = null; x.vel = 0; estado(x, 'reposo'); }
      ultimaPareja = reloj;
      return;
    }
  }
  function actualizarPareja(par, dt) {
    if (par.fin) return;
    par.t -= dt;
    const { a, b } = par;
    for (const [x, y] of [[a, b], [b, a]]) { x.girarA = Math.atan2(y.x - x.x, y.z - x.z); tmp.set(y.x, y.y + (y.modelo.altura || 1) * .85, y.z); x.modelo.mirar(tmp); }
    if (par.t > 0) return;
    if (par.i >= par.guion.lineas.length) { terminarPareja(par); return; }
    const [quien, texto] = par.guion.lineas[par.i++];
    const ag = quien === a.id ? a : b;
    par.t = decir(ag, texto) + .5;
    if (par.i === 1) gesto(ag, 'saludo');
  }

  /* ---------- movimiento ---------- */
  function obstaculoDelante(a, fx, fz) {
    let factor = 1, lado = -1, quien = null, rumbo = 0, dist = 1, suma = 0;
    const mirar = (ox, oz, or, ref) => {
      const rx = ox - a.x, rz = oz - a.z, along = rx * fx + rz * fz;
      if (along <= 0) return;
      const lat = rx * fz - rz * fx, rs = a.radio + or;
      if (Math.abs(lat) > rs + .05 || along > rs + .45 + a.vel * .7) return;
      const f = sujetar((along - rs) / .45, 0, 1);
      // casi de frente, cada uno se aparta a su derecha: así no hacen los dos el mismo quiebro
      if (f < factor) { factor = f; lado = lat < -.12 ? 1 : -1; quien = ref; rumbo = Math.atan2(rx, rz); dist = Math.hypot(rx, rz); suma = rs; }
    };
    if (jug.hay) mirar(jug.x, jug.z, .32, 'jugador');
    for (const b of agentes) if (b !== a && Math.abs(b.y - a.y) < .5) mirar(b.x, b.z, b.radio, b);
    return { factor, lado, quien, rumbo, dist, suma };
  }
  function moverPorRuta(a, dt) {
    const p = a.ruta[a.iRuta];
    const ultimo = a.iRuta === a.ruta.length - 1;
    const dx = p.x - a.x, dz = p.z - a.z, d = Math.hypot(dx, dz);
    // recorta la esquina solo si desde aquí ya se ve libre el tramo siguiente; si no, en las puertas se quedaba contra la jamba
    if (d < .1 || (!ultimo && d < .35 && nav.tramoLibre(a.x, a.z, a.ruta[a.iRuta + 1].x, a.ruta[a.iRuta + 1].z, a.radio * .9))) {
      a.iRuta++;
      if (a.iRuta >= a.ruta.length) { a.vel = 0; llegar(a); return; }
      return;
    }
    const deseado = Math.atan2(dx, dz), err = difAng(a.yaw, deseado);
    const giro = a.def.modelo === 'pulcro' ? 5 : a.def.modelo === 'gato' ? 5.5 : 3.6;
    a.yaw += sujetar(err, -giro * dt, giro * dt);
    const barre = a.objetivo?.tipo === 'barrer' && a.sala === a.objetivo.sala;   // Pulcro barre también mientras avanza
    if (barre && a.modo === 'ir') estado(a, 'actividad', 'barrer');
    const vmax = a.correr ? a.vCorrer * (a.modo === 'seguir' ? sujetar(a.d / 3, 1, 1.45) : 1) : a.vAndar * (barre ? .6 : 1);
    let vObj = Math.abs(err) > 1.1 ? 0 : vmax * Math.cos(Math.min(Math.abs(err), 1.1)) * (ultimo ? sujetar(d / .6, .25, 1) : 1);
    const fx = Math.sin(a.yaw), fz = Math.cos(a.yaw);
    const obst = obstaculoDelante(a, fx, fz);
    if (obst.factor < 1) {
      vObj *= obst.factor;
      if (obst.factor < .25) a.bloqueo += dt; else a.bloqueo = Math.max(0, a.bloqueo - dt);
      // tras un momento esperando, rodea el obstáculo: sale por el ángulo que justo lo libra (90° si ya están pegados)
      if (a.bloqueo > (obst.quien === 'jugador' ? 1.2 : .45 + a.turno * .2) && !a.desvio) {
        const abre = Math.asin(sujetar((obst.suma + .1) / Math.max(obst.dist, .05), 0, 1)) + .14, L = Math.max(.7, obst.suma + .2);
        for (const lado of [obst.lado, -obst.lado]) {
          const ang = obst.rumbo + lado * abre, px = a.x + Math.sin(ang) * L, pz = a.z + Math.cos(ang) * L;
          if (nav.tramoLibre(a.x, a.z, px, pz, a.radio * .9)) { a.ruta.splice(a.iRuta, 0, { x: px, z: pz }); a.desvio = true; a.bloqueo = 0; break; }
        }
      }
      // alguien ocupa justo el sitio al que iba: se da por llegado o cambia de idea
      if (a.bloqueo > 1.6 && ultimo && d < 1.2) { a.bloqueo = 0; a.desvio = false; if (a.objetivo?.punto) { liberarPunto(a); pensar(a); } else llegar(a); return; }
      if (a.bloqueo > 3.5) { a.bloqueo = 0; a.desvio = false; replanificar(a); if (!a.ruta) return; }
      if (obst.quien === 'jugador' && a.modo === 'ir' && a.bloqueo > 1 && reloj - a.ultimoCerca > 25 && jug.hay && visibleParaObs(a)) { a.ultimoCerca = reloj; decir(a, frase(a, 'cerca')); }
    } else { a.bloqueo = 0; a.desvio = false; }
    a.vel += (vObj - a.vel) * Math.min(1, dt * 5);
    const nx = a.x + fx * a.vel * dt, nz = a.z + fz * a.vel * dt, rm = a.radio * .55;
    if (nav.libreEn(nx, nz, rm) || !nav.libreEn(a.x, a.z, rm)) { a.x = nx; a.z = nz; }
    else if (nav.libreEn(nx, a.z, rm)) a.x = nx;   // desliza a lo largo del muro
    else if (nav.libreEn(a.x, nz, rm)) a.z = nz;
    else {
      a.vel = 0;
      if (reloj - a.tReplan > .8) { a.tReplan = reloj; replanificar(a); }
    }
    // atascado: sin avanzar en 4 s → nueva ruta u otro plan
    if (reloj - a.refPos.t > 4) {
      if (Math.hypot(a.x - a.refPos.x, a.z - a.refPos.z) < .25 && a.modo === 'ir') {
        a.fallos++; liberarPunto(a);
        if (a.fallos > 2) { a.fallos = 0; const q = nav.masCercano(a.x, a.z, a.radio, 1); if (q) { a.x = q.x; a.z = q.z; } pensar(a); } else replanificar(a);
      } else a.fallos = 0;
      a.refPos = { x: a.x, z: a.z, t: reloj };
    }
  }
  function girarHacia(a, objetivo, dt, vel = 3) {
    const err = difAng(a.yaw, objetivo);
    a.yaw += sujetar(err, -vel * dt, vel * dt);
    return Math.abs(err);
  }

  /* ---------- percepción ---------- */
  function percibir(a, dt) {
    a.losT -= dt;
    a.d = jug.hay ? Math.hypot(jug.x - a.x, jug.z - a.z) : 99;
    if (a.losT <= 0) { a.losT = .25; a.los = jug.hay && a.d < 8 && nav.vista(a.x, a.z, jug.x, jug.z); }
  }
  function reaccionar(a) {
    if (!jug.hay || jug.ocupado || a.modo === 'saltar' || a.modo === 'seguir') return;
    const R = a.def.reaccion || 2.6;
    // pasa corriendo cerca
    if (jug.v > 4.6 && a.d < 3.2 && a.los && reloj - a.ultimaCarrera > 20) {
      a.ultimaCarrera = reloj;
      if (a.def.huye && a.modo !== 'descanso' && !a.percha) { huir(a); return; }
      gesto(a, a.def.modelo === 'gato' ? 'susto' : 'duda'); decir(a, frase(a, 'carrera'));
    }
    if (a.modo === 'descanso') {
      if (a.los && a.d < 6 && reloj - a.ultimoZzz > 7 && !a.boc.activo) {
        a.ultimoZzz = reloj;
        if (a.d < 2.6 && reloj - a.ultimoEncuentro > 30 && Math.random() < .6) { a.ultimoEncuentro = reloj; decir(a, frase(a, 'descanso')); }
        else if (a.def.modelo === 'gato') decir(a, 'Zzz…', { compacto: true, duracion: 2.6 });
      }
      if (a.d < 1.05 && a.los) { gesto(a, 'duda'); atender(a, { saludo: false }); decir(a, frase(a, 'descanso')); }
      return;
    }
    if (a.modo === 'atender') return;
    if (a.los && a.d < R && reloj - a.ultimoEncuentro > 22) {
      if (a.def.modelo === 'gato' && !a.encontrado) { a.encontrado = true; emitir('cat', { room: a.sala, accion: 'encontrar' }); }
      atender(a);
    }
  }
  function huir(a) {
    liberarPunto(a);
    gesto(a, 'susto'); decir(a, frase(a, 'carrera'));
    let mejor = null, md = 0;
    for (let k = 0; k < 14; k++) {
      const sala = k < 7 ? a.sala : elegirSala(a), q = sala && nav.puntoAleatorio(sala, a.radio);
      if (!q) continue;
      const d = Math.hypot(q.x - jug.x, q.z - jug.z);
      if (d > md) { md = d; mejor = q; }
    }
    if (mejor && irA(a, mejor.x, mejor.z, { tipo: 'paseo' }, { correr: true })) { a.previo = null; a.atiende = null; }
  }

  /* ---------- bucle ---------- */
  function actualizarAgente(a, dt) {
    percibir(a, dt);
    reaccionar(a);
    switch (a.modo) {
      case 'pensar': pensar(a); break;
      case 'ir': if (a.ruta) moverPorRuta(a, dt); else pensar(a); break;
      case 'girar': {
        estado(a, a.percha ? 'reposo' : 'andar');
        if (girarHacia(a, a.girarA, dt, 3.2) < .08) { a.vel = 0; if (a.percha) { estado(a, 'descanso'); a.modo = 'descanso'; a.tModo = azar(60, 140); a.objetivo = { tipo: 'descanso', punto: a.percha }; a.percha.ocupadoPor = a.id; } else empezarPunto(a); }
        break;
      }
      case 'actividad': case 'quieto': case 'descanso':
        a.tModo -= dt;
        if (a.tModo <= 0) {
          if (a.objetivo?.tipo === 'barrer' && --a.objetivo.quedan > 0) {
            const q = nav.puntoCerca(a.objetivo.sala, a.x, a.z, a.radio);
            if (q && irA(a, q.x, q.z, a.objetivo)) break;
          }
          liberarPunto(a); a.objetivo = null;
          if (a.percha) bajar(a); else { a.modo = 'pensar'; pensar(a); }
        }
        break;
      case 'saltar': {
        const s = a.salto; s.t += dt;
        if (s.t < 0) { estado(a, 'reposo'); break; }
        const u = Math.min(1, s.t / s.dur), h = .28 + Math.abs(s.y1 - s.y0) * .35;
        estado(a, 'correr'); a.vel = 0;
        a.x = s.x0 + (s.x1 - s.x0) * u; a.z = s.z0 + (s.z1 - s.z0) * u;
        a.y = s.y0 + (s.y1 - s.y0) * u + 4 * h * u * (1 - u);
        if (u >= 1) { a.y = s.y1; a.salto = null; estado(a, 'reposo'); s.alFinal(); }
        break;
      }
      case 'atender': {
        const at = a.atiende;
        tmp.set(jug.x, jug.y, jug.z); a.modelo.mirar(tmp);
        const objetivo = Math.atan2(jug.x - a.x, jug.z - a.z), err = Math.abs(difAng(a.yaw, objetivo));
        if (err > .9 || a.girando) { a.girando = girarHacia(a, objetivo, dt, 2.6) > .15; estado(a, a.girando && !a.percha ? 'andar' : 'reposo'); }
        if (a.quiereSeguir && jug.hay && a.d > 2.4 && a.los) { a.quiereSeguir = false; seguir(a); break; }
        if (!jug.hay || a.d > 4.6 || !a.los) at.fuera += dt; else at.fuera = 0;
        if (at.fuera > 1.2) { terminarAtencion(a); break; }
        if (a.d < .85 && reloj - a.ultimoCerca > 16) {
          a.ultimoCerca = reloj;
          gesto(a, a.def.modelo === 'gato' ? 'alegria' : a.def.modelo === 'vega' || a.def.modelo === 'ada' ? 'susto' : 'duda');
          decir(a, frase(a, 'cerca')); a.siguienteCharla = reloj + azar(8, 12);
        }
        if (reloj > a.siguienteCharla && at.frases < 3 && !a.boc.activo && !jug.ocupado) {
          at.frases++; a.siguienteCharla = reloj + azar(9, 14);
          decir(a, fraseSala(a) || frase(a, 'charla'));
        }
        break;
      }
      case 'seguir': {
        a.tModo -= dt; a.tRuta -= dt;
        if (!jug.hay || a.tModo <= 0 || a.d > 16) {
          a.ultimoEncuentro = reloj; a.ruta = null; a.modo = 'pensar';
          if (jug.hay && a.d < 5) decir(a, frase(a, 'seguirFin'));
          pensar(a); break;
        }
        const lejos = a.d > (a.ruta ? 1.3 : 1.9);   // con margen: no arranca por un paso corto
        if (lejos && a.tRuta <= 0) {
          a.tRuta = .45; const q = nav.buscar(a.x, a.z, jug.x, jug.z, a.radio);
          if (q?.length) { a.ruta = q; a.iRuta = 0; a.desvio = false; a.correr = a.d > 3 || jug.v > 1.6; }
        } else if (!lejos) a.ruta = null;
        if (a.ruta) { estado(a, a.correr ? 'correr' : 'andar'); moverPorRuta(a, dt); a.modelo.mirar(null); }
        else {
          a.vel = 0; tmp.set(jug.x, jug.y, jug.z); a.modelo.mirar(tmp);
          const rumbo = Math.atan2(jug.x - a.x, jug.z - a.z), err = Math.abs(difAng(a.yaw, rumbo));
          if (err > .9 || a.girando) { a.girando = girarHacia(a, rumbo, dt, 2.6) > .15; estado(a, a.girando ? 'andar' : 'reposo'); } else estado(a, 'reposo');
        }
        break;
      }
      case 'pareja': break;
    }
    if (a.modo === 'pareja' && a.girarA != null) girarHacia(a, a.girarA, dt, 2.6);
    if (a.modo !== 'atender' && a.modo !== 'pareja' && a.modo !== 'seguir') a.modelo.mirar(null);

    // separación suave entre tripulantes que se solapan
    for (const b of agentes) {
      if (b === a || a.modo === 'saltar' || a.percha || b.percha) continue;
      const dx = a.x - b.x, dz = a.z - b.z, d = Math.hypot(dx, dz), m = a.radio + b.radio;
      if (d > 0 && d < m) { const k = (m - d) * .5 * Math.min(1, dt * 6) / d, nx = a.x + dx * k, nz = a.z + dz * k; if (nav.libreEn(nx, nz, a.radio * .5)) { a.x = nx; a.z = nz; } }
    }
    if (jug.hay && !a.percha && a.modo !== 'saltar' && a.sombra) {
      const m = a.radio + .28;
      if (a.d > .01 && a.d < m) { const k = (m - a.d) * Math.min(1, dt * 9) / a.d, nx = a.x + (a.x - jug.x) * k, nz = a.z + (a.z - jug.z) * k; if (nav.libreEn(nx, nz, a.radio * .5)) { a.x = nx; a.z = nz; } }
    }
    // soliloquios y onomatopeyas mientras alguien mira
    if (!a.boc.activo && !jug.ocupado && a.modo !== 'atender' && a.modo !== 'pareja' && (!obs.hay || enPlano() || Math.hypot(obs.x - a.x, obs.z - a.z) < 9)) {
      a.tSoliloquio -= dt;
      if (a.tSoliloquio <= 0) {
        a.tSoliloquio = azar(28, 60);
        if (a.modo === 'descanso') { if (a.def.modelo === 'gato') decir(a, 'Zzz…', { compacto: true, duracion: 2.6 }); }
        else if (a.estado === 'actividad' && a.variante === 'barrer' && Math.random() < .5) decir(a, '♪ ♫', { compacto: true, duracion: 2.2 });
        else if (a.modo === 'actividad' && a.variante === 'reparar' && Math.random() < .5) decir(a, '*clonc, clonc*', { compacto: true, duracion: 2.2 });
        else decir(a, fraseSala(a) || frase(a, 'charla'));
      }
    }

    a.sala = nav.salaEn(a.x, a.z)?.id || a.sala;
    // transformar y animar
    a.modelo.root.position.set(a.x, a.y, a.z);
    a.modelo.root.rotation.y = a.yaw;
    const girando = a.modo === 'girar' || ((a.modo === 'atender' || a.modo === 'seguir') && a.girando && a.vel < .05);
    comprobarVista(a);
    a.modelo.root.visible = a.visto; if (a.sombra) a.sombra.visible = a.visto;
    a.dtOculto += dt;
    if (a.visto || a.dtOculto > .2) {   // fuera de la vista basta con un repaso de vez en cuando
      try { a.modelo.update(a.visto ? Math.min(.1, a.dtOculto) : .1, { t: reloj, velocidad: a.modo === 'saltar' ? a.vCorrer : girando ? Math.max(a.vel, .35) : a.vel, hablando: reloj < a.hablaHasta }); }
      catch (e) { console.warn('tripulación:', a.id, e); }
      a.dtOculto = 0;
    }
    if (a.sombra) {
      const suelo = a.salto ? Math.max(0, Math.min(a.salto.y0, a.salto.y1)) + (a.salto.y1 > a.salto.y0 ? (a.salto.y1 - a.salto.y0) * Math.max(0, Math.min(1, a.salto.t / a.salto.dur)) ** 3 : 0) : a.y;
      a.sombra.position.set(a.x, suelo + .006, a.z);
      a.sombra.material.opacity = 1;
    }
    // bocadillo e interacción
    a.boc.visible = visibleParaObs(a);
    a.boc.op += ((a.boc.visible ? 1 : 0) - a.boc.op) * Math.min(1, dt * 12);
    a.boc.sprite.visible = a.boc.activo && a.boc.op > .02;
    if (a.boc.activo) {
      const m = medirBocadillo(a), b = a.boc, k = b.t < .1 && b.hablando ? 1 : Math.min(1, dt * 7); b.baja += (m.baja - b.baja) * k; b.talla += (m.talla - b.talla) * k; b.apartar(b.lado + (m.lado - b.lado) * k);
      b.sprite.position.set(a.x, m.y - b.baja + Math.sin(reloj * 1.3 + a.x) * .01, a.z);
      a.boc.update(dt, anchoEn(m, b.sprite.position.y) * b.talla);
    }
    const it = a.interaccion;
    it.x = a.x; it.z = a.z;
    it.r = a.modo === 'saltar' ? 0 : RADIO_USO[a.def.modelo] || RADIO_USO.resto;
    // La nave da la E a la interacción más cercana. Si el jugador lo mira de frente, manda él (el gato dormido sobre
    // la consola no pierde contra el panel de la propia consola); tras hablarle, cede el sitio unos segundos.
    if (it.r && jug.hay && a.los && a.d < it.r + .5 && reloj - a.ultimaCharla > 12) {
      const cos = ((a.x - jug.x) * -Math.sin(jug.yaw) + (a.z - jug.z) * -Math.cos(jug.yaw)) / (a.d || 1);
      if (cos > Math.cos(Math.atan2(a.radio + .12, Math.max(.4, a.d)) + .05)) { it.x = jug.x + (a.x - jug.x) * .06; it.z = jug.z + (a.z - jug.z) * .06; }
    }
    const dormido = a.modo === 'descanso';
    it.label = a.def.modelo === 'gato' ? `Acariciar a ${a.nombre}${dormido ? ' (está dormido)' : ''}` : `${dormido ? 'Despertar a' : 'Hablar con'} ${a.nombre}`;
  }

  /* ---------- arranque ---------- */
  for (const def of o.reparto) {
    const a = crearAgente(def); yield; if (!a) continue;
    a.turno = agentes.length % 3; agentes.push(a);
    const p = puntos.find(q => q.id === def.inicio && (!(q.y > 0) || q.soporte));
    if (p) {
      if (p.y > 0) { colocar(a, p.x, p.z, p.y); a.percha = p; a.yaw = p.mira ? Math.atan2(p.mira[0] - p.x, p.mira[1] - p.z) : 0; }
      else colocar(a, p.x, p.z);
      a.objetivo = { tipo: p.tipo, punto: p, variante: p.variante }; p.ocupadoPor = a.id;
      if (p.tipo === 'descanso') { estado(a, 'descanso'); a.modo = 'descanso'; a.tModo = azar(60, 120); }
      else { estado(a, 'actividad', p.variante); a.modo = 'actividad'; a.tModo = azar(6, 16); }
    } else {
      const sala = nav.sala(def.inicio)?.id || puntos.find(q => q.id === def.inicio)?.sala || elegirSala(a);
      const q = nav.puntoAleatorio(sala, a.radio) || nav.puntoAleatorio(nav.salas[0]?.id, a.radio) || { x: 0, z: 0 };
      colocar(a, q.x, q.z); estado(a, 'reposo'); a.modo = 'quieto'; a.tModo = azar(1, 4);
    }
  }

  let ultimaFirma = '';
  const firmaColliders = () => { const l = o.colliders || []; let s = l.length; for (const c of l) if (c && !c.tripulacion) s += c[0] * 3.1 + c[1] * 7.7 + c[2] * 1.3 + c[3]; return s.toFixed(2); };
  ultimaFirma = firmaColliders();
  let tFirma = 0;

  const api = {
    personajes: agentes.map(a => ({
      id: a.id, nombre: a.nombre, rol: a.def.rol, color: a.color, root: a.modelo.root,
      get x() { return a.x; }, get z() { return a.z; }, get y() { return a.y; }, get sala() { return a.sala; },
      get actividad() { return describir(a); },
    })),
    interacciones: agentes.map(a => a.interaccion),
    get interactions() { return this.interacciones; },
    navegacion: nav,
    update(dt, jugador, extra = {}) {
      dt = Math.min(dt || 0, .1); reloj += dt;
      if (jugador && Number.isFinite(jugador.x)) {
        const y = jugador.eye ?? (jugador.isVector3 ? jugador.y : jugador.y) ?? 1.6;
        if (jug.px != null && dt > 0) { const v = Math.hypot(jugador.x - jug.px, jugador.z - jug.pz) / dt; jug.v += ((v > 40 ? 0 : v) - jug.v) * Math.min(1, dt * 8); }
        jug.px = jugador.x; jug.pz = jugador.z;
        jug.x = jugador.x; jug.z = jugador.z; jug.y = jugador.isVector3 ? jugador.y : (y > .5 ? y : 1.6); jug.yaw = jugador.yaw || 0; jug.hay = true;
      } else { jug.hay = false; jug.px = null; jug.v = 0; }
      jug.ocupado = !!extra.ocupado;
      // quien mira: la cámara si se pasa (da también tamaño y altura a los bocadillos), si no el observador, si no el jugador
      const cam = extra.camara || null; let ob = extra.observador === undefined ? (jug.hay ? jug : null) : extra.observador;
      obs.cam = cam?.isPerspectiveCamera ? cam : null; obs.escala = extra.escala || globalThis.devicePixelRatio || 1; obs.pitch = 0; obs.letreros = extra.letreros || null; obs.aviso = extra.aviso || null;
      if (cam) {
        cam.getWorldPosition(tmp); obs.cx = tmp.x; obs.y = tmp.y; obs.cz = tmp.z; if (!extra.observador) { obs.x = tmp.x; obs.z = tmp.z; } else { obs.x = ob.x; obs.z = ob.z; }
        cam.getWorldDirection(tmp); obs.pitch = Math.asin(sujetar(tmp.y, -1, 1)); const l = Math.hypot(tmp.x, tmp.z) || 1; obs.fx = tmp.x / l; obs.fz = tmp.z / l; ob = obs;
      } else if (ob) { obs.x = ob.x; obs.z = ob.z; obs.y = ob.y > .5 ? ob.y : 1.6; }
      obs.hay = !!ob; obs.dentro = obs.hay && !enPlano() && obs.y > -.5 && obs.y < 3.2 && nav.sueloEn(obs.x, obs.z);
      // los muebles de otros módulos llegan tarde: rehacer la rejilla si cambian
      if ((tFirma -= dt) <= 0) { tFirma = 1; const f = firmaColliders(); if (f !== ultimaFirma) { ultimaFirma = f; nav.setColliders(o.colliders); revisarPerchas(); } }
      for (const a of agentes) if (a.pareja) actualizarPareja(a.pareja, dt / 2);
      for (const a of agentes) actualizarAgente(a, dt);
      intentarParejas();
    },
    hablar,
    decir(id, texto, op) { const a = agentes.find(x => x.id === id); return a ? decir(a, texto, op) : 0; },
    isNear(x, z, r = 2.4) { return agentes.some(a => Math.hypot(a.x - x, a.z - z) < r); },
    cercano(x, z, r = 2) { let best = null, bd = r; for (const a of agentes) { const d = Math.hypot(a.x - x, a.z - z); if (d < bd) { bd = d; best = a; } } return best ? api.personajes.find(p => p.id === best.id) : null; },
    estado() { return agentes.map(a => ({ id: a.id, nombre: a.nombre, rol: a.def.rol, sala: a.sala, salaNombre: nav.sala(a.sala)?.name || '', actividad: describir(a), x: a.x, z: a.z })); },
    bocadillosVisibles() { return agentes.filter(a => a.boc.activo && a.boc.sprite.visible).map(a => a.boc.sprite); },
    setBocadillos(modo) { o.bocadillos = modo; for (const a of agentes) a.boc.setModo(modo); },
    setPunto,
    puntos,
    setAudio(cfg) { voces?.dispose(); voces = cfg?.context ? new Voces(cfg) : null; },
    setColliders(lista) { o.colliders = lista; ultimaFirma = firmaColliders(); nav.setColliders(lista); },
    reconstruir() { nav.setColliders(o.colliders); ultimaFirma = firmaColliders(); revisarPerchas(); },
    llevar(id, x, z) { const a = agentes.find(q => q.id === id); if (!a) return false; if (a.percha) { a.percha = null; a.y = 0; } liberarPunto(a); a.previo = null; return irA(a, x, z, { tipo: 'paseo' }); },
    dispose() {
      for (const a of agentes) { try { a.modelo.dispose(); } catch {} a.boc.dispose(); a.sombra?.removeFromParent(); }
      raiz.removeFromParent(); scene.userData.encima.delete(globos); geoSombra.dispose(); matSombra.dispose(); voces?.dispose();
      agentes.length = 0;
    },
  };
  function revisarPerchas() {
    for (const p of puntos) if (p.y > 0) {
      const ap = p.desde && nav.masCercano(p.desde[0], p.desde[1], .3, .7); if (ap) { p.ax = ap.x; p.az = ap.z; }
      p.soporte = !!ap && tieneSoporte(p);
    }
    for (const a of agentes) if (a.percha && a.modo !== 'saltar') { if (a.percha.soporte) a.y = a.percha.y; else bajar(a); }
  }
  function setPunto(id, datos = {}) {
    let p = puntos.find(q => q.id === id);
    if (!p) { p = { id, tipo: 'descanso', ocupadoPor: null }; puntos.push(p); }
    Object.assign(p, datos);
    if (p.y > 0 && p.desde) { const ap = nav.masCercano(p.desde[0], p.desde[1], .3, .9) || { x: p.desde[0], z: p.desde[1] }; p.ax = ap.x; p.az = ap.z; p.soporte = true; const y = o.medirApoyo?.(p.x, p.z); if (y > .2 && y < 1.4) p.y = y; }
    if (datos.mira === undefined && p.y > 0 && p.desde) p.mira = [p.x + (p.desde[0] - p.x) * 3, p.z + (p.desde[1] - p.z) * 3];
    for (const a of agentes) if (a.percha === p && a.modo !== 'saltar') { a.x = p.x; a.z = p.z; a.y = p.y; }
    return p;
  }
  function describir(a) {
    switch (a.modo) {
      case 'atender': return 'hablando contigo';
      case 'seguir': return 'siguiéndote';
      case 'pareja': { const otro = a.pareja?.a === a ? a.pareja?.b : a.pareja?.a; return otro ? `charlando con ${otro.nombre}` : 'charlando'; }
      case 'descanso': return a.objetivo?.punto?.texto || TEXTO_DESCANSO[a.def.modelo] || 'descansando';
      case 'actividad': return a.objetivo?.punto?.texto || TEXTO_ACTIVIDAD[a.variante] || 'trabajando';
      case 'ir': { const s = a.objetivo?.punto?.sala || a.objetivo?.sala; if (a.objetivo?.tipo === 'barrer' && s === a.sala) return TEXTO_ACTIVIDAD.barrer; return a.correr ? 'corriendo' : s && s !== a.sala ? `de camino ${RUMBO_A[s] || 'a ' + (nav.sala(s)?.name || s)}` : 'paseando'; }
      case 'saltar': return 'saltando';
      default: return 'mirando alrededor';
    }
  }
  return api;
}

// suelta la página un instante; con setTimeout encadenado se esperan 4 ms cada vez
const respiro = () => new Promise(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
/** La tripulación entera, de una vez. */
export function crearTripulacion(...args) { const obra = levantar(...args); let r; do r = obra.next(); while (!r.done); return r.value; }
/** Lo mismo sin parar la página: suelta el hilo cada pocos milisegundos. Lo usa la nave mientras carga. */
export async function crearPorPartes(...args) {
  const obra = levantar(...args);
  for (;;) { const fin = performance.now() + 8; let r; do { r = obra.next(); if (r.done) return r.value; } while (performance.now() < fin); await respiro(); }
}

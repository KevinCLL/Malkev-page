// audio.js · efectos de sonido procedurales de la sala de máquinas de La Malkevnia.
// Todo se sintetiza con Web Audio (osciladores, ruido generado, filtros y envolventes): ni muestras ni ficheros.
// Sonido cálido y suave; las alarmas son campanillas. Las notas salen de la pentatónica la-do-re-mi-sol, que encaja
// con los acordes de la sala en audio-nave (la menor) y con su zumbido de motores (fa, 43,65 Hz), al que aquí no se pisa.
//
//   const sonidos = crearSonidos({ contexto: () => M.audio.context(), destino: () => M.audio.bus('efectos') });
//   sonidos.disparar('valvula-agarrar', { x, y, z });
//   sonidos.bucle('fuga', 0.6, { x, y, z });        // cada frame; con nivel 0 se apaga y suelta sus nodos
//   sonidos.oyente({ x, y, z, yaw });               // cada frame
//
// `contexto` y `destino` pueden ser el objeto o una función que lo devuelva: en la nave el AudioContext no existe hasta
// que el capitán embarca, y con la función se engancha solo cuando aparece. También vale un OfflineAudioContext (pruebas).

const acotar = (v, a, b) => (v < a ? a : v > b ? b : v);
const mezclar = (a, b, k) => a + (b - a) * k;
const suave = (a, b, x) => { const k = acotar((x - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
const esNum = v => typeof v === 'number' && v - v === 0;      // descarta NaN e infinitos
const NADA = Object.freeze({});

// Notas (Hz)
const F1 = 43.654, C2 = 65.406, F2 = 87.307, A2 = 110, C3 = 130.813, E3 = 164.814, F3 = 174.614, G3 = 195.998, A3 = 220,
  C4 = 261.626, D4 = 293.665, E4 = 329.628, G4 = 391.995, A4 = 440, C5 = 523.251, D5 = 587.33, E5 = 659.255, G5 = 783.991,
  A5 = 880, C6 = 1046.502, E6 = 1318.51, G6 = 1567.982;

/* ---------- Distancia y dirección ---------- */
const REF = 1.5;                       // metros a los que un sonido suena a su nivel nominal
function atenuacion(d, radio) {
  const r = d - radio;
  if (r <= REF) return 1;
  return Math.pow(REF / r, 1.25) * (1 - suave(5, 14, r));
}

/* ---------- Búferes generados (una vez por contexto y solo los que se usan) ---------- */
// Cada generador rellena un canal que se repite sin costura. `rnd` es el azar del módulo.
function conCostura(d, extra, genera) {
  // genera n + extra muestras y funde la cola sobre el principio
  const n = d.length, cola = new Float32Array(extra);
  genera((i, v) => { if (i < n) d[i] = v; else cola[i - n] = v; }, n + extra);
  for (let i = 0; i < extra; i++) { const k = i / extra; d[i] = d[i] * Math.sqrt(k) + cola[i] * Math.sqrt(1 - k); }
}
function igualar(d, rms) {
  let m = 0, s = 0; for (let i = 0; i < d.length; i++) m += d[i]; m /= d.length;
  for (let i = 0; i < d.length; i++) { d[i] -= m; s += d[i] * d[i]; }
  const k = rms / Math.sqrt(s / d.length || 1); for (let i = 0; i < d.length; i++) d[i] *= k;
}
// chasquidos sueltos: ráfagas cortísimas de ruido y seno amortiguado, muchos flojos y pocos fuertes
function chasquidos(d, sr, rnd, porSegundo, tauMin, tauMax) {
  const n = d.length, total = Math.round(porSegundo * n / sr);
  for (let k = 0; k < total; k++) {
    const i0 = (rnd() * n) | 0, tau = mezclar(tauMin, tauMax, rnd() * rnd()) * sr, a = 0.12 + 0.88 * Math.pow(rnd(), 3);
    const w = 2 * Math.PI * mezclar(900, 4200, rnd()) / sr, largo = (tau * 7) | 0, sube = 8;
    for (let i = 0; i < largo; i++) {
      const env = a * Math.exp(-i / tau) * (i < sube ? i / sube : 1);
      d[(i0 + i) % n] += env * (0.6 * Math.sin(w * i) + 0.4 * (rnd() * 2 - 1));
    }
  }
}
// campanada aditiva escrita directamente en un búfer (la alarma): senos amortiguados con un resonador recursivo
function campanaEnBufer(d, sr, t0, f, nivel, caida) {
  for (const [r, a, k] of [[1, 1, 1], [1.0022, 0.55, 0.9], [2.667, 0.16, 0.4], [4, 0.07, 0.2]]) {
    const w = 2 * Math.PI * f * r / sr, q = Math.pow(10, -3 / (caida * k * sr)), c = 2 * q * Math.cos(w), i0 = (t0 * sr) | 0;
    const largo = Math.min(d.length - i0, (caida * k * 1.3 * sr) | 0), sube = 0.007 * sr;
    let y1 = 0, y2 = -Math.sin(w) / q;               // arranca como sen(0)
    for (let i = 0; i < largo; i++) {
      d[i0 + i] += nivel * a * y1 * (i < sube ? 0.5 - 0.5 * Math.cos(Math.PI * i / sube) : 1) * Math.min(1, (largo - i) / 400);
      const y = c * y1 - q * q * y2; y2 = y1; y1 = y;
    }
  }
}
const BUFERES = {
  blanco: [2.71, (d, sr, rnd) => { for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; igualar(d, 0.5); }],
  rosa: [4.33, (d, sr, rnd) => {
    let a = 0, b = 0, c = 0;
    conCostura(d, (sr * 0.05) | 0, (pon, n) => { for (let i = 0; i < n; i++) { const w = rnd() * 2 - 1; a = 0.99765 * a + w * 0.099046; b = 0.963 * b + w * 0.2965164; c = 0.57 * c + w * 1.0526913; pon(i, a + b + c + w * 0.1848); } });
    igualar(d, 0.25);
  }],
  marron: [5.17, (d, sr, rnd) => {
    let a = 0;
    conCostura(d, (sr * 0.12) | 0, (pon, n) => { for (let i = 0; i < n; i++) { a = a * 0.9965 + (rnd() * 2 - 1) * 0.06; pon(i, a); } });
    igualar(d, 0.25);
  }],
  polvo: [4.71, (d, sr, rnd) => chasquidos(d, sr, rnd, 26, 0.0003, 0.0026)],            // crujidos sueltos
  chispeo: [3.13, (d, sr, rnd) => chasquidos(d, sr, rnd, 210, 0.0002, 0.0012)],         // crepitar denso
  // control: azar suave en −1..1 (valores a ~9 y ~23 Hz interpolados), para que nada tiemble igual dos veces
  azar: [6.4, (d, sr, rnd) => {
    for (const [hz, a] of [[9, 0.62], [23, 0.38]]) {
      const m = Math.round(hz * d.length / sr), v = Array.from({ length: m }, () => rnd() * 2 - 1);
      for (let i = 0; i < d.length; i++) { const x = i * m / d.length, j = x | 0, k = x - j; d[i] += a * mezclar(v[j % m], v[(j + 1) % m], k * k * (3 - 2 * k)); }
    }
  }],
  // control: ráfagas en 0..1 con huecos, para arcos y soldadura
  rafagas: [5.9, (d, sr, rnd) => {
    let i = (0.05 * sr) | 0; const fin = d.length - ((0.2 * sr) | 0), borde = (0.004 * sr) | 0;
    while (i < fin) {
      const largo = ((0.02 + 0.11 * rnd() * rnd()) * sr) | 0, a = 0.35 + 0.65 * rnd();
      for (let k = 0; k < largo && i + k < d.length; k++) d[i + k] = a * Math.min(1, k / borde, (largo - k) / borde);
      i += largo + (((rnd() < 0.6 ? 0.012 + 0.05 * rnd() : 0.1 + 0.3 * rnd())) * sr | 0);
    }
  }],
  // la frase de la alarma: tres campanadas que bajan (la, mi, do) y silencio
  alarma: [3.8, (d, sr) => { campanaEnBufer(d, sr, 0.02, A4, 0.3, 2.0); campanaEnBufer(d, sr, 0.3, E4, 0.28, 2.3); campanaEnBufer(d, sr, 0.58, C4, 0.3, 2.9); }],
};

// respuesta de una sala metálica mediana: hueco inicial, primeras reflexiones y cola que se oscurece
function impulsoSala(ctx, rnd, segundos) {
  const sr = ctx.sampleRate, n = (sr * segundos) | 0, buf = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c), pre = (0.008 * sr) | 0, cae = Math.pow(10, -3 / (segundos * 0.92 * sr)), osc = Math.exp(-1 / (0.3 * sr));
    let env = 1, brillo = 1, sube = 0, y = 0, z = 0, grave = 0;
    for (let i = pre; i < n; i++) {
      sube += (1 - sube) * (1 / (0.011 * sr)); env *= cae; brillo *= osc;
      const a = 0.1 + 0.55 * brillo;
      y += a * ((rnd() * 2 - 1) * env * sube - y); z += (a + 0.25) * (y - z);
      grave += 0.02 * (z - grave);                    // quita lo de debajo de ~150 Hz
      d[i] = (z - grave) * Math.min(1, (n - i) / (0.05 * sr));
    }
    [[0.0112, 0.34], [0.0171, -0.26], [0.0239, 0.22], [0.0317, -0.17], [0.0433, 0.13], [0.0561, -0.1]].forEach(([s, a], k) => {
      const i0 = ((s * (c ? 1.13 : 1) + k * 0.0004) * sr) | 0;
      for (let i = 0; i < 24; i++) d[i0 + i] += a * 0.35 * Math.sin(Math.PI * (i + 1) / 25) * (c === k % 2 ? 1 : 0.6);
    });
  }
  return buf;
}

/* ---------- Envolventes (siempre desde cero y hasta cero: ni un chasquido) ---------- */
// `caida` es el tiempo en bajar 60 dB
function percusion(p, t, nivel, ataque, caida) {
  p.setValueAtTime(0, t); p.linearRampToValueAtTime(nivel, t + ataque);
  p.exponentialRampToValueAtTime(nivel * 0.001, t + ataque + caida); p.linearRampToValueAtTime(0, t + ataque + caida + 0.01);
  return t + ataque + caida + 0.015;
}
function meseta(p, t, nivel, ataque, sosten, caida) {
  p.setValueAtTime(0, t); p.linearRampToValueAtTime(nivel, t + ataque); p.setValueAtTime(nivel, t + ataque + sosten);
  p.exponentialRampToValueAtTime(nivel * 0.001, t + ataque + sosten + caida); p.linearRampToValueAtTime(0, t + ataque + sosten + caida + 0.01);
  return t + ataque + sosten + caida + 0.015;
}

/* ---------- Taller: crea nodos y los recuerda para poder soltarlos ---------- */
// Timbres de campana: [armónico, nivel, caída relativa, batido en Hz]
const TIMBRES = {
  vibrafono: [[1, 1, 1, 0], [0.5, 0.14, 0.7, 0], [4, 0.12, 0.22, 0], [9.9, 0.012, 0.06, 0]],
  cuenco: [[1, 0.6, 1, -0.4], [1, 0.6, 0.94, 0.45], [2.667, 0.17, 0.55, 0.8], [2.667, 0.14, 0.5, -0.6], [5.333, 0.04, 0.24, 0]],
  madera: [[1, 1, 1, 0], [2, 0.07, 0.4, 0], [3.93, 0.18, 0.15, 0]],
  cristal: [[1, 1, 1, 0], [2, 0.18, 0.6, 0.3], [3, 0.06, 0.4, 0], [5.02, 0.025, 0.2, 0]],
};
class Taller {
  constructor(g) { this.g = g; this.ctx = g.ctx; this.rnd = g.rnd; this.nodos = []; this.fuentes = []; this.t = 0; this.fin = 0; this.sale = null; this.nuevo = true; }
  n(x) { this.nodos.push(x); return x; }
  azar(a, b) { return a + this.rnd() * (b - a); }
  varia(v, pct) { return v * (1 + pct * (this.rnd() * 2 - 1)); }
  gan(v = 1) { const x = this.n(this.ctx.createGain()); x.gain.value = v; return x; }
  // en Web Audio la Q de paso bajo y alto va en dB (−3 = Butterworth); la de paso banda es lineal
  filtro(tipo, f, q = tipo === 'bandpass' ? 1 : -3) {
    const x = this.n(this.ctx.createBiquadFilter()); x.type = tipo; x.frequency.value = Math.min(f, this.ctx.sampleRate * 0.46); x.Q.value = q; return x;
  }
  pan(v) {
    if (!this.ctx.createStereoPanner) return this.gan(1);
    const x = this.n(this.ctx.createStereoPanner()); x.pan.value = acotar(v, -1, 1); return x;
  }
  osc(tipo, f, t0 = this.t, t1 = 0) {
    const o = this.n(this.ctx.createOscillator()); o.type = tipo; o.frequency.value = f; o.start(t0); if (t1) this.para(o, t1); this.fuentes.push(o); return o;
  }
  ruido(nombre, t0 = this.t, t1 = 0, ritmo = 1, desde = -1) {
    const s = this.n(this.ctx.createBufferSource()), b = this.g.bufer(nombre);
    s.buffer = b; s.loop = true; s.playbackRate.value = ritmo; s.start(t0, desde >= 0 ? desde : this.rnd() * b.duration); if (t1) this.para(s, t1);
    this.fuentes.push(s); return s;
  }
  para(s, t1) { s.stop(t1); if (t1 > this.fin) this.fin = t1; }
  // moduladores: seno lento o búfer de control hacia un parámetro
  lfo(f, prof, param) { const o = this.osc('sine', f), p = this.gan(prof); o.connect(p).connect(param); o.prof = p; return o; }
  control(nombre, ritmo, prof, param, t1 = 0) { const s = this.ruido(nombre, this.t, t1, ritmo), p = this.gan(prof); s.connect(p).connect(param); s.prof = p; return s; }
  // parámetro de un bucle: al construir se pone tal cual; después, deslizándose
  fija(param, v, tau = 0.12) { if (this.nuevo) param.value = v; else param.setTargetAtTime(v, this.t, tau); }

  /* golpes y gestos */
  golpe(t, f0, f1, nivel, caida, ataque = 0.003, tipo = 'sine', a = this.sale) {
    const e = this.gan(0), fin = percusion(e.gain, t, nivel, ataque, caida), o = this.osc(tipo, f0, t, fin);
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + caida * 0.6);
    o.connect(e).connect(a); return o;
  }
  soplo(t, { nombre = 'blanco', tipo = 'bandpass', f = 2000, f1 = 0, q, nivel = 0.2, ataque = 0.002, sosten = 0, caida = 0.05, barrido = 0, a = this.sale } = {}) {
    const e = this.gan(0), fin = meseta(e.gain, t, nivel, ataque, sosten, caida), s = this.ruido(nombre, t, fin), fl = this.filtro(tipo, f, q);
    if (f1) { fl.frequency.setValueAtTime(f, t); fl.frequency.exponentialRampToValueAtTime(f1, t + (barrido || ataque + sosten + caida * 0.8)); }
    s.connect(fl).connect(e).connect(a); return fl;
  }
  metal(t, modos, k = 1, tono = 1, a = this.sale) {
    for (const [f, nivel, caida] of modos) { const e = this.gan(0), fin = percusion(e.gain, t, nivel * k, 0.0015, caida); this.osc('sine', f * tono, t, fin).connect(e).connect(a); }
  }
  campana(t, f, { timbre = 'vibrafono', nivel = 0.2, caida = 1.4, ataque = 0.005, pan = 0, mazo = 0.2, a = this.sale } = {}) {
    let sal = a;
    if (pan) { sal = this.pan(pan); sal.connect(a); }
    for (const [r, n, k, bat] of TIMBRES[timbre]) {
      if (f * r > 9500) continue;
      const e = this.gan(0), fin = percusion(e.gain, t, nivel * n, r > 3 ? ataque * 0.5 : ataque, Math.max(0.04, caida * k));
      this.osc('sine', f * r + bat, t, fin).connect(e).connect(sal);
    }
    if (mazo) this.soplo(t, { nombre: 'rosa', tipo: 'lowpass', f: Math.min(2600, f * 2.2), nivel: nivel * mazo * 2, ataque: 0.002, caida: 0.045, a: sal });
  }
  // colchón: dos triángulos desafinados por nota, filtro que se abre y se cierra
  pad(t, notas, { nivel = 0.05, ataque = 0.4, sosten = 0.5, caida = 1.5, corte = 1200, onda = 'triangle', ancho = 0.5, a = this.sale } = {}) {
    const lp = this.filtro('lowpass', corte * 0.5), e = this.gan(0), fin = meseta(e.gain, t, 1, ataque, sosten, caida);
    lp.frequency.setValueAtTime(corte * 0.5, t); lp.frequency.exponentialRampToValueAtTime(corte, t + ataque + sosten * 0.5); lp.frequency.exponentialRampToValueAtTime(corte * 0.45, fin);
    lp.connect(e).connect(a);
    notas.forEach((f, i) => {
      const lado = notas.length > 1 ? (i / (notas.length - 1)) * 2 - 1 : 0, g = this.gan(nivel), p = ancho ? this.pan(lado * ancho) : null;
      if (p) g.connect(p).connect(lp); else g.connect(lp);
      for (const det of [-6, 6]) { const o = this.osc(onda, f, t, fin); o.detune.value = det; o.connect(g); }
    });
  }
}

/* ---------- Sonidos sueltos ---------- */
// voces: a la vez como mucho · pausa: segundos mínimos entre dos · eco: envío a la reverb · radio: tamaño de la fuente (m) ·
// suelo: los avisos se oyen al menos a este nivel en toda la sala (y se pierden al alejarse de ella)
const SUELTOS = {
  'valvula-agarrar': { voces: 2, pausa: 0.06, eco: 0.14, receta(T) {
    const t = T.t, k = T.varia(1, 0.03);
    T.golpe(t, 150 * k, 82, 0.4, 0.13);                                                   // la mano llega al aro
    T.soplo(t, { nombre: 'rosa', tipo: 'lowpass', f: 1300, nivel: 0.5, ataque: 0.004, caida: 0.09 });
    T.metal(t + 0.016, [[392, 0.12, 0.34], [1041, 0.075, 0.2], [1873, 0.04, 0.13], [2960, 0.018, 0.07]], 1, k);
    T.soplo(t + 0.072, { f: 2100, q: 2.5, nivel: 0.14, caida: 0.035 });                   // holgura del vástago
    T.metal(t + 0.072, [[468, 0.05, 0.16], [1240, 0.03, 0.1]], 1, k);
  } },
  // trinquete: el diente sube y cae (dos toques), con algo de tono según la apertura de la válvula
  'valvula-giro': { voces: 4, pausa: 0.045, eco: 0.1, receta(T, p) {
    const vel = acotar(p.velocidad ?? 1, 0.2, 2), t = T.t, k = T.varia(1, 0.035) * (esNum(p.apertura) ? mezclar(0.92, 1.1, acotar(p.apertura, 0, 1)) : 1);
    const n = T.varia(0.85, 0.15), hueco = mezclar(0.044, 0.022, Math.min(1, vel));
    T.soplo(t, { f: 2300 * k, q: 1.6, nivel: 0.13 * n, ataque: 0.0015, caida: 0.018 });
    T.metal(t, [[1480, 0.03, 0.05]], n, k);
    T.golpe(t + hueco, 235 * k, 150, 0.26 * n, 0.07, 0.002);
    T.soplo(t + hueco, { f: 1700 * k, q: 1.3, nivel: 0.24 * n, ataque: 0.0015, caida: 0.028 });
    T.metal(t + hueco, [[622, 0.085, 0.11], [1395, 0.05, 0.075], [2510, 0.018, 0.04]], n, k);
  } },
  'valvula-soltar': { voces: 2, pausa: 0.06, eco: 0.18, receta(T) {
    const t = T.t, k = T.varia(1, 0.03);
    T.soplo(t, { nombre: 'rosa', tipo: 'lowpass', f: 1600, nivel: 0.28, ataque: 0.006, caida: 0.07 });
    T.metal(t + 0.01, [[523, 0.11, 0.55], [1397, 0.06, 0.34], [2442, 0.026, 0.2], [3790, 0.01, 0.1]], 1, k);   // el aro queda sonando
    T.golpe(t + 0.01, 128, 80, 0.2, 0.1);
    T.soplo(t + 0.085, { f: 2400, q: 2, nivel: 0.08, caida: 0.03 });
    T.metal(t + 0.085, [[587, 0.035, 0.2]], 1, k);
  } },
  // soldadura: chispazo, zumbido del arco a ráfagas, chisporroteo y metal que se enfría
  'sellado-paso': { voces: 3, pausa: 0.09, eco: 0.16, receta(T) {
    const t = T.t, dur = T.azar(0.42, 0.55), lp = T.filtro('lowpass', 6800); lp.connect(T.sale);
    T.soplo(t, { tipo: 'highpass', f: 1500, nivel: 0.34, ataque: 0.0015, caida: 0.04, a: lp });
    T.golpe(t, 170, 74, 0.34, 0.14);
    const arco = T.gan(0), fin = meseta(arco.gain, t + 0.012, 1, 0.02, dur, 0.22), puerta = T.gan(0.3), bp = T.filtro('bandpass', 1350, 0.7);
    T.control('rafagas', 1.25, 0.75, puerta.gain, fin);
    for (const [f, n] of [[A2, 0.2], [A2 * 1.503, 0.1]]) T.osc('sawtooth', f, t, fin).connect(T.gan(n)).connect(bp);
    bp.connect(puerta); T.ruido('chispeo', t, fin).connect(T.filtro('bandpass', 3400, 0.6)).connect(T.gan(0.75)).connect(puerta);
    puerta.connect(arco).connect(lp);
    const cola = T.gan(0), fin2 = meseta(cola.gain, t + 0.05, 0.5, 0.03, dur * 0.8, 0.5);          // gotas de metal
    T.ruido('polvo', t, fin2, 1.6).connect(T.filtro('bandpass', 2500, 0.7)).connect(cola); cola.connect(lp);
    T.soplo(t + dur * 0.8, { f: 4200, f1: 1500, q: 0.9, nivel: 0.1, ataque: 0.12, caida: 0.55, a: lp });
  } },
  // la junta queda cerrada: ajuste sordo, soplido que se corta y tres notas que suben (sol, do, mi)
  'sellado-ok': { voces: 1, pausa: 0.3, eco: 0.34, receta(T) {
    const t = T.t + 0.1;
    T.golpe(t, 118, 64, 0.3, 0.2); T.metal(t, [[331, 0.05, 0.3], [742, 0.03, 0.16]]);
    T.soplo(t + 0.01, { f: 2600, f1: 900, q: 1, nivel: 0.09, ataque: 0.01, caida: 0.16 });
    [[G4, 0.21, -0.25, 1.1], [C5, 0.22, 0.05, 1.3], [E5, 0.21, 0.3, 1.7]].forEach(([f, n, pan, c], i) => T.campana(t + 0.07 + i * 0.085, f, { nivel: n, pan, caida: c }));
    T.campana(t + 0.36, G5, { timbre: 'cristal', nivel: 0.045, pan: -0.35, caida: 1.3, mazo: 0 });
    T.pad(t + 0.1, [C4, G4], { nivel: 0.028, ataque: 0.2, sosten: 0.3, caida: 1.2, corte: 900 });
  } },
  // un anillo magnético encaja: cierre grave y campanada de cuenco (do, sol, mi: juntos hacen un acorde abierto)
  'anillo-fijado': { voces: 3, pausa: 0.12, eco: 0.38, radio: 1.6, suelo: 0.55, receta(T, p) {
    const t = T.t, i = acotar((p.indice ?? 0) | 0, 0, 2), f = [C4, G4, E5][i];
    T.golpe(t, 104, 52, 0.5, 0.3); T.metal(t, [[287, 0.07, 0.3], [611, 0.045, 0.18], [1130, 0.02, 0.09]]);
    T.soplo(t, { nombre: 'rosa', tipo: 'lowpass', f: 900, nivel: 0.35, ataque: 0.003, caida: 0.08 });
    T.campana(t + 0.018, f, { timbre: 'cuenco', nivel: [0.36, 0.31, 0.26][i], caida: [3.6, 3.2, 2.8][i], ataque: 0.012, mazo: 0.15 });
    const e = T.gan(0), fin = percusion(e.gain, t + 0.01, 0.13, 0.12, 1.5);                 // el campo se tensa por debajo
    T.osc('triangle', f / 2, t, fin).connect(T.filtro('lowpass', 700)).connect(e).connect(T.sale);
  } },
  // el anillo resbala: dos graves que chocan y ceden
  'anillo-fallo': { voces: 1, pausa: 0.15, eco: 0.14, radio: 1.6, suelo: 0.55, receta(T) {
    const t = T.t, e = T.gan(0), fin = meseta(e.gain, t, 0.3, 0.018, 0.14, 0.42), lp = T.filtro('lowpass', 1100);
    lp.frequency.setValueAtTime(1100, t); lp.frequency.exponentialRampToValueAtTime(320, t + 0.5);
    for (const [f, n] of [[C3, 0.55], [C3 * 1.0595, 0.5], [C3 * 2.02, 0.16]]) {
      const o = T.osc('triangle', f, t, fin); o.frequency.setValueAtTime(f, t + 0.1); o.frequency.exponentialRampToValueAtTime(f * 0.84, t + 0.5); o.connect(T.gan(n)).connect(lp);
    }
    lp.connect(e).connect(T.sale);
    T.golpe(t, 92, 60, 0.22, 0.14); T.soplo(t + 0.01, { nombre: 'rosa', f: 900, f1: 380, q: 1.4, nivel: 0.16, ataque: 0.03, caida: 0.3 });
  } },
  // palanca de rearme y motor que arranca. `progreso` (0..1, opcional): por debajo de 1 el motor lo intenta y se cala
  'bomba-rearme': { voces: 2, pausa: 0.12, eco: 0.2, receta(T, p) {
    const t = T.t, x = acotar(p.progreso ?? 1, 0, 1), entero = x > 0.98;
    T.metal(t, [[411, 0.09, 0.16], [963, 0.06, 0.11], [1710, 0.03, 0.07]]); T.soplo(t, { f: 1900, q: 1.4, nivel: 0.2, caida: 0.03 });
    T.soplo(t + 0.02, { nombre: 'rosa', f: 520, f1: 900, q: 2, nivel: 0.2, ataque: 0.04, caida: 0.1 });       // recorrido
    const tc = t + 0.13;
    T.golpe(tc, 108, 47, 0.55, 0.26); T.metal(tc, [[233, 0.11, 0.34], [518, 0.07, 0.22], [1087, 0.035, 0.12]]);
    T.soplo(tc, { nombre: 'rosa', tipo: 'lowpass', f: 1500, nivel: 0.4, ataque: 0.002, caida: 0.06 });
    // motor: sube hasta fa (87 Hz), el régimen normal de la bomba
    const tm = tc + 0.07, dur = entero ? 1.25 : 0.42 + 0.3 * x, tope = entero ? F2 : F1 * (1.05 + 0.5 * x), e = T.gan(0), lp = T.filtro('lowpass', 240);
    const fin = meseta(e.gain, tm, 1, entero ? 0.3 : 0.12, dur, entero ? 1.1 : 0.4);
    lp.frequency.setValueAtTime(240, tm); lp.frequency.exponentialRampToValueAtTime(entero ? 1000 : 480, tm + dur); lp.frequency.exponentialRampToValueAtTime(260, fin);
    const giro = (tipo, r, n) => {
      const o = T.osc(tipo, 26 * r, tm, fin), k = T.gan(n); o.frequency.setValueAtTime(26 * r, tm);
      o.frequency.setTargetAtTime(tope * r, tm, dur * 0.3); if (!entero) o.frequency.setTargetAtTime(22 * r, tm + dur, 0.14);
      o.connect(k); return k;
    };
    giro('sawtooth', 1, 0.26).connect(lp); giro('triangle', 2, 0.24).connect(lp); giro('sine', 6, 0.045).connect(e); giro('sine', 12, 0.012).connect(e);
    T.ruido('rosa', tm, fin).connect(T.filtro('bandpass', 620, 0.7)).connect(T.gan(0.32)).connect(lp);
    lp.connect(e).connect(T.sale);
  } },
  // atención: dos tonos de timbre amable (mi, do)
  aviso: { voces: 1, pausa: 0.6, eco: 0.36, receta(T) {
    T.campana(T.t, E5, { nivel: 0.25, caida: 1.2, pan: 0.12 }); T.campana(T.t + 0.2, C5, { nivel: 0.27, caida: 1.7, pan: -0.12 });
  } },
  // estado crítico: tres notas que bajan (la, mi, do), dos veces, con un pulso grave debajo
  critico: { voces: 1, pausa: 1.6, eco: 0.32, receta(T) {
    for (const [d, k] of [[0, 1], [0.86, 0.72]]) {
      T.golpe(T.t + d, 98, F2 * 0.94, 0.26 * k, 0.4, 0.008);
      [[A5, 0.2, 0.18, 0.7], [E5, 0.23, 0, 0.85], [C5, 0.26, -0.18, 1.3]].forEach(([f, n, pan, c], i) => T.campana(T.t + d + i * 0.165, f, { nivel: n * k, caida: c, pan, mazo: 0.3 }));
    }
  } },
  // avería: chasquido de presión en una tubería y dos notas de madera (sol, mi), como un «oh-oh» en voz baja
  averia: { voces: 2, pausa: 0.4, eco: 0.26, suelo: 0.45, receta(T) {
    const t = T.t, k = T.varia(1, 0.04);
    T.golpe(t, 165 * k, 70, 0.42, 0.13); T.metal(t, [[233, 0.1, 0.42], [641, 0.06, 0.26], [1262, 0.028, 0.14]], 1, k);
    T.soplo(t, { f: 2100, f1: 620, q: 0.8, nivel: 0.36, ataque: 0.002, caida: 0.24 });
    T.campana(t + 0.2, G4, { timbre: 'madera', nivel: 0.28, caida: 0.75, mazo: 0.35 }); T.campana(t + 0.42, E4, { timbre: 'madera', nivel: 0.3, caida: 1.15, mazo: 0.35 });
  } },
  // parada de emergencia: caen los disyuntores, los motores pierden vueltas y todo se posa (la simulación tarda 3 s)
  scram: { voces: 1, pausa: 1, eco: 0.3, radio: 1.8, suelo: 0.5, corta: ['arranque', 'turno-inicio'], receta(T) {
    const t = T.t, largo = 3.1;
    [[0, 1], [0.13, 0.42], [0.27, 0.3]].forEach(([d, k]) => {
      T.golpe(t + d, 88, 37, 0.66 * k, 0.62, 0.004); T.metal(t + d, [[173, 0.13, 0.6], [331, 0.08, 0.4], [587, 0.045, 0.26], [1043, 0.02, 0.13]], k);
      T.soplo(t + d, { nombre: 'rosa', tipo: 'lowpass', f: 1100, nivel: 0.55 * k, caida: 0.13 });
    });
    const e = T.gan(0), fin = t + largo + 0.5, lp = T.filtro('lowpass', 1500), giro = T.gan(0.78);
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(1, t + 0.09); e.gain.setValueAtTime(1, t + 0.5); e.gain.linearRampToValueAtTime(0.5, t + largo * 0.7); e.gain.linearRampToValueAtTime(0, fin - 0.02);
    lp.frequency.setValueAtTime(1500, t); lp.frequency.exponentialRampToValueAtTime(110, t + largo);
    const lat = T.lfo(12, 0.22, giro.gain); T.para(lat, fin); lat.frequency.setValueAtTime(12, t); lat.frequency.exponentialRampToValueAtTime(1.3, t + largo);
    for (const [tipo, f, n] of [['triangle', F3, 0.2], ['triangle', F3 * 1.006, 0.17], ['sawtooth', F2, 0.12], ['sine', C4, 0.07], ['sine', C5, 0.03]]) {
      const o = T.osc(tipo, f, t, fin); o.frequency.setValueAtTime(f, t + 0.06); o.frequency.exponentialRampToValueAtTime(f * 0.2, t + largo); o.connect(T.gan(n)).connect(lp);
    }
    const aire = T.filtro('bandpass', 1200, 1); aire.frequency.setValueAtTime(1200, t); aire.frequency.exponentialRampToValueAtTime(130, t + largo);
    T.ruido('rosa', t, fin).connect(aire).connect(T.gan(0.55)).connect(lp);
    lp.connect(giro).connect(e).connect(T.sale);
    T.golpe(t + largo - 0.05, 62, 41, 0.24, 0.8, 0.02);                                              // el rotor se posa
    for (let i = 0; i < 4; i++) { const s = t + largo + 0.15 + i * T.azar(0.28, 0.42), k = T.azar(0.8, 1.35); T.metal(s, [[880 * k, 0.022, 0.24], [1405 * k, 0.014, 0.16], [2090 * k, 0.008, 0.1]]); }
  } },
  // arranque: el zumbido sube durante `duracion` (7 s, lo que tarda la simulación) y el plasma prende con un acorde claro
  arranque: { voces: 1, pausa: 1, eco: 0.34, radio: 1.8, suelo: 0.45, corta: ['scram'], receta(T, p) {
    const t = T.t, D = acotar(p.duracion ?? 7, 1.5, 20), ti = t + D, fin = ti + 0.9;
    [[0, 0.7], [0.21, 0.45]].forEach(([d, k]) => { T.golpe(t + d, 96, 50, 0.4 * k, 0.22); T.metal(t + d, [[311, 0.06, 0.2], [702, 0.035, 0.12]], k); T.soplo(t + d, { f: 1600, q: 1.2, nivel: 0.14 * k, caida: 0.03 }); });
    const e = T.gan(0), lp = T.filtro('lowpass', 170, 1), giro = T.gan(0.8);
    e.gain.setValueAtTime(0, t + 0.1); e.gain.linearRampToValueAtTime(0.4, t + D * 0.3); e.gain.linearRampToValueAtTime(1, ti - 0.16);
    e.gain.linearRampToValueAtTime(0.42, ti - 0.03); e.gain.linearRampToValueAtTime(0.75, ti + 0.05); e.gain.exponentialRampToValueAtTime(0.001, fin - 0.02); e.gain.linearRampToValueAtTime(0, fin);
    lp.frequency.setValueAtTime(170, t); lp.frequency.exponentialRampToValueAtTime(2100, ti); lp.frequency.exponentialRampToValueAtTime(300, fin);
    const lat = T.lfo(1.4, 0.2, giro.gain); T.para(lat, fin); lat.frequency.setValueAtTime(1.4, t); lat.frequency.exponentialRampToValueAtTime(15, ti);
    for (const [tipo, f, n] of [['triangle', F2, 0.24], ['triangle', F2 * 1.005, 0.2], ['sawtooth', F2, 0.07], ['triangle', C3, 0.12], ['sine', C4, 0.06], ['sine', E4, 0.035]]) {
      const o = T.osc(tipo, f, t, fin); o.frequency.setValueAtTime(f, t + 0.1); o.frequency.exponentialRampToValueAtTime(f * 2, ti); o.connect(T.gan(n)).connect(lp);
    }
    lp.connect(giro).connect(e).connect(T.sale);
    const sube = T.gan(0), bp = T.filtro('bandpass', 240, 0.9); sube.gain.setValueAtTime(0, t); sube.gain.linearRampToValueAtTime(0.05, t + D * 0.5); sube.gain.linearRampToValueAtTime(0.2, ti - 0.1); sube.gain.linearRampToValueAtTime(0, ti + 0.02);
    bp.frequency.setValueAtTime(240, t); bp.frequency.exponentialRampToValueAtTime(3000, ti);
    T.ruido('blanco', t, ti + 0.05).connect(bp).connect(sube).connect(T.sale);
    // ignición
    T.golpe(ti, 105, F1, 0.6, 1.3, 0.008);
    T.soplo(ti, { nombre: 'rosa', tipo: 'lowpass', f: 5200, f1: 420, nivel: 0.42, ataque: 0.025, caida: 1.7, barrido: 1.2 });
    [[C5, 0.13], [E5, 0.12], [G5, 0.1], [C6, 0.07], [E6, 0.035]].forEach(([f, n], i) => T.campana(ti + 0.01 + i * 0.045, f, { timbre: 'cristal', nivel: n, caida: 3 - i * 0.3, ataque: 0.012, mazo: 0 }));
    T.pad(ti, [F3, C4, E4, G4, A4], { nivel: 0.05, ataque: 0.25, sosten: 0.7, caida: 2.6, corte: 2000, ancho: 0 });
  } },
  // empieza la guardia: arpegio que sube y se abre
  'turno-inicio': { voces: 1, pausa: 1, eco: 0.36, receta(T) {
    const t = T.t;
    T.golpe(t, 98, C2, 0.34, 0.5, 0.006);
    [[C4, 0, 0.2, -0.3, 1.2], [G4, 0.11, 0.19, 0.2, 1.2], [C5, 0.22, 0.19, -0.1, 1.3], [E5, 0.33, 0.18, 0.3, 1.5], [G5, 0.5, 0.17, 0, 2]].forEach(([f, d, n, pan, c]) => T.campana(t + d, f, { nivel: n, pan, caida: c }));
    [[C6, 0.66, 0.4], [E6, 0.78, -0.4], [G6, 0.92, 0.15]].forEach(([f, d, pan]) => T.campana(t + d, f, { timbre: 'cristal', nivel: 0.03, pan, caida: 1.2, mazo: 0 }));
    T.pad(t, [C3, G3, C4, E4], { nivel: 0.045, ataque: 0.4, sosten: 0.55, caida: 1.7, corte: 1500, onda: 'sawtooth' });
  } },
  // fin de la guardia: cadencia fa → sol → do si ha ido bien; si no, un descenso tranquilo hasta la
  'turno-fin': { voces: 1, pausa: 1, eco: 0.38, receta(T, p) {
    const t = T.t;
    if (p.exito) {
      T.pad(t, [F3, A3, C4, E4], { nivel: 0.042, ataque: 0.08, sosten: 0.32, caida: 0.7, corte: 1500 }); T.pad(t + 0.5, [G3, C4, D4, G4], { nivel: 0.042, ataque: 0.08, sosten: 0.34, caida: 0.7, corte: 1700 });
      T.pad(t + 1.02, [C3, G3, C4, E4, G4], { nivel: 0.05, ataque: 0.12, sosten: 0.8, caida: 2.2, corte: 1900 });
      T.golpe(t, 98, F2, 0.26, 0.4, 0.006); T.golpe(t + 1.02, 98, C2, 0.36, 0.8, 0.006);
      [[A4, 0, 0.18, -0.25, 0.9], [C5, 0.17, 0.18, 0.1, 0.9], [E5, 0.34, 0.18, 0.25, 0.9], [D5, 0.51, 0.18, -0.1, 0.9], [G5, 0.76, 0.17, 0.2, 1], [E5, 1.02, 0.17, -0.2, 2.2], [G5, 1.08, 0.15, 0.2, 2.3], [C6, 1.15, 0.13, 0, 2.6]]
        .forEach(([f, d, n, pan, c]) => T.campana(t + d, f, { nivel: n, pan, caida: c }));
      [[E6, 1.4, 0.4], [G6, 1.55, -0.4], [C6 * 2, 1.74, 0.1]].forEach(([f, d, pan]) => T.campana(t + d, f, { timbre: 'cristal', nivel: 0.022, pan, caida: 1.4, mazo: 0 }));
    } else {
      T.pad(t, [A2, E3, G3, C4], { nivel: 0.045, ataque: 0.35, sosten: 0.9, caida: 1.9, corte: 800 });
      [[E5, 0, 0.17, 0.2, 1.1], [D5, 0.27, 0.17, 0.05, 1.1], [C5, 0.54, 0.18, -0.1, 1.2], [A4, 0.86, 0.21, 0, 2.2]].forEach(([f, d, n, pan, c]) => T.campana(t + d, f, { nivel: n, pan, caida: c }));
      T.golpe(t + 0.86, 120, A2 * 0.98, 0.16, 0.7, 0.01);
    }
  } },
  // el puente pide potencia: dos pitidos cortos por el intercomunicador
  demanda: { voces: 1, pausa: 0.5, eco: 0.2, receta(T) {
    const t = T.t, hp = T.filtro('highpass', 420), lp = T.filtro('lowpass', 3300); hp.connect(lp).connect(T.sale);
    T.soplo(t, { f: 1700, q: 0.7, nivel: 0.018, ataque: 0.012, sosten: 0.42, caida: 0.06, a: hp });       // el canal abierto
    [[0.05, 0.085], [0.24, 0.13]].forEach(([d, largo]) => {
      const e = T.gan(0), fin = meseta(e.gain, t + d, 0.24, 0.006, largo, 0.09);
      for (const [f, n] of [[A5, 0.8], [A5 * 2, 0.12], [A5 * 1.5, 0.1]]) T.osc('sine', f, t, fin).connect(T.gan(n)).connect(e);
      e.connect(hp);
    });
  } },
  boton: { voces: 3, pausa: 0.04, eco: 0.08, receta(T) {
    const t = T.t;
    T.soplo(t, { f: 2300, q: 1.2, nivel: 0.16, ataque: 0.0015, caida: 0.022 }); T.golpe(t, 230, 165, 0.17, 0.05, 0.002);
    T.campana(t + 0.004, C6, { timbre: 'cristal', nivel: 0.055, caida: 0.16, ataque: 0.004, mazo: 0 });
  } },
  chispa: { voces: 5, pausa: 0.03, eco: 0.16, receta(T) {
    const t = T.t, k = T.varia(1, 0.2), lp = T.filtro('lowpass', 7000); lp.connect(T.sale);
    T.soplo(t, { tipo: 'highpass', f: 1700, nivel: 0.3, ataque: 0.001, caida: 0.022, a: lp }); T.golpe(t, 420 * k, 160, 0.16, 0.05, 0.0015);
    const e = T.gan(0), fin = percusion(e.gain, t + 0.006, 0.7, 0.004, T.azar(0.18, 0.32));
    T.ruido('chispeo', t, fin).connect(T.filtro('bandpass', 3300 * k, 0.7)).connect(e).connect(lp);
  } },
};

/* ---------- Bucles continuos ---------- */
// construir(T) monta el grafo hacia T.sale y devuelve ajustar(valores, nivel): fija los parámetros con T.fija()
const BUCLES = {
  // siseo del refrigerante a presión: chorro con aleteo, silbido de rendija y salpicaduras
  fuga: { params: {}, ganancia: 1, eco: 0.1, sube: 0.16, baja: 0.14, construir(T) {
    const mod = T.gan(0.85); T.control('azar', 1.5, 0.24, mod.gain); mod.connect(T.sale);
    const src = T.ruido('blanco'), cuerpo = T.filtro('bandpass', 3000, 0.7), aire = T.filtro('bandpass', 6200, 0.9), gA = T.gan(0.12), silbo = T.filtro('bandpass', 2350, 30), gS = T.gan(0.5);
    src.connect(cuerpo).connect(T.gan(0.34)).connect(mod); src.connect(aire).connect(gA).connect(mod); src.connect(silbo).connect(gS).connect(mod);
    T.ruido('rosa').connect(T.filtro('bandpass', 480, 0.8)).connect(T.gan(0.42)).connect(mod);
    const gotas = T.gan(0.5); T.ruido('polvo', T.t, 0, 0.55).connect(T.filtro('bandpass', 1050, 0.9)).connect(gotas).connect(T.sale);
    return (v, nivel) => {
      T.fija(cuerpo.frequency, 2300 + 1200 * nivel, 0.2); T.fija(gA.gain, 0.05 + 0.13 * nivel, 0.2);
      T.fija(silbo.frequency, 2150 + 420 * nivel, 0.4); T.fija(gS.gain, 0.35 + 0.35 * (1 - nivel), 0.3); T.fija(gotas.gain, 0.65 - 0.3 * nivel, 0.3);
    };
  } },
  // vapor de la válvula de alivio: rugido ancho y redondo
  alivio: { params: {}, ganancia: 1, eco: 0.16, sube: 0.2, baja: 0.3, construir(T) {
    const mod = T.gan(0.85); T.control('azar', 0.8, 0.2, mod.gain); mod.connect(T.sale);
    const rugido = T.filtro('bandpass', 750, 0.5), aire = T.filtro('bandpass', 2600, 0.6), gA = T.gan(0.14), fondo = T.filtro('lowpass', 170), temblor = T.gan(0.8);
    T.control('azar', 3.1, 0.45, temblor.gain);
    T.ruido('rosa').connect(rugido).connect(T.gan(0.95)).connect(mod); T.ruido('blanco').connect(aire).connect(gA).connect(mod);
    T.ruido('marron').connect(fondo).connect(temblor).connect(T.gan(0.7)).connect(mod);
    return (v, nivel) => { T.fija(rugido.frequency, 480 + 560 * nivel, 0.25); T.fija(aire.frequency, 1900 + 1100 * nivel, 0.25); T.fija(gA.gain, 0.05 + 0.14 * nivel, 0.25); };
  } },
  // plasma: un zumbido con FM que tiembla y se rompe en chasquidos al perder estabilidad
  plasma: { params: { inestabilidad: 0 }, ganancia: 1, eco: 0.14, radio: 1.2, sube: 0.35, baja: 0.3, construir(T) {
    const lp = T.filtro('lowpass', 1200), tem = T.gan(0.8), ctl = T.control('azar', 1, 0.15, tem.gain); lp.connect(tem).connect(T.sale);
    const fm = T.osc('sine', A2 * 1.004), ind = T.gan(50); fm.connect(ind);
    for (const [f, n] of [[A3, 0.2], [E4, 0.1], [A3 / 2, 0.12]]) { const o = T.osc('sine', f); ind.connect(o.frequency); o.connect(T.gan(n)).connect(lp); }
    const fino = T.gan(0.3); T.ruido('polvo').connect(T.filtro('bandpass', 2300, 0.6)).connect(fino).connect(T.sale);
    const puerta = T.gan(0.2), denso = T.gan(0); T.control('rafagas', 0.7, 0.8, puerta.gain);
    T.ruido('chispeo').connect(T.filtro('bandpass', 3000, 0.6)).connect(puerta).connect(denso).connect(T.sale);
    const gas = T.gan(0.05), gasMod = T.gan(0.6); T.control('azar', 2.3, 0.4, gasMod.gain); T.ruido('blanco').connect(T.filtro('bandpass', 2500, 1)).connect(gasMod).connect(gas).connect(T.sale);
    return v => {
      const x = acotar(v.inestabilidad, 0, 1);
      T.fija(lp.frequency, 900 + 2100 * x, 0.2); T.fija(ind.gain, 45 + 330 * x * x, 0.2); T.fija(ctl.prof.gain, 0.12 + 0.5 * x, 0.2); T.fija(ctl.playbackRate, 0.8 + 1.5 * x, 0.3);
      T.fija(fino.gain, 0.5 - 0.1 * x, 0.2); T.fija(denso.gain, 0.65 * x * x, 0.2); T.fija(gas.gain, 0.06 + 0.12 * x, 0.2);
    };
  } },
  // bomba: motor y rodete de 6 álabes; a 50 % de vueltas da fa y do, afinada con los motores de la nave
  bomba: { params: { rpm: 0.5 }, ganancia: 1, eco: 0.08, radio: 0.4, sube: 0.4, baja: 0.35, construir(T) {
    const lp = T.filtro('lowpass', 600), traqueteo = T.gan(0.75), g6 = T.gan(0.05), g12 = T.gan(0.01); lp.connect(traqueteo).connect(T.sale);
    const vuelta = T.lfo(9, 0.2, traqueteo.gain), o1 = T.osc('triangle', F2), o2 = T.osc('sawtooth', F2 * 2.004), o3 = T.osc('sine', F2 * 6), o4 = T.osc('sine', F2 * 12.03);
    o1.connect(T.gan(0.34)).connect(lp); o2.connect(T.gan(0.1)).connect(lp); o3.connect(g6).connect(T.sale); o4.connect(g12).connect(T.sale);
    T.lfo(0.63, 5, o3.detune);
    const caudal = T.filtro('bandpass', 700, 0.7); T.ruido('rosa').connect(caudal).connect(T.gan(0.38)).connect(traqueteo);
    return v => {
      const r = acotar(v.rpm, 0, 1.2), f = F1 * (1 + 2 * r), forzada = 1 - suave(0.1, 0.24, r);     // atascada: vibra despacio y con esfuerzo
      T.fija(o1.frequency, f, 0.15); T.fija(o2.frequency, f * 2.004, 0.15); T.fija(o3.frequency, f * 6, 0.15); T.fija(o4.frequency, f * 12.03, 0.15);
      T.fija(vuelta.frequency, mezclar(f / 9, 5.2, forzada), 0.2); T.fija(vuelta.prof.gain, 0.16 + 0.34 * forzada, 0.2);
      T.fija(lp.frequency, 320 + 620 * r, 0.2); T.fija(g6.gain, 0.02 + 0.07 * r, 0.2); T.fija(g12.gain, 0.018 * r, 0.2); T.fija(caudal.frequency, 420 + 640 * r, 0.2);
    };
  } },
  // arcos: zumbido eléctrico a ráfagas con chasquidos, apagado por arriba para que no raspe
  arcos: { params: {}, ganancia: 1, eco: 0.16, radio: 1, sube: 0.08, baja: 0.12, construir(T) {
    const lp = T.filtro('lowpass', 4600), puerta = T.gan(0.06), bp = T.filtro('bandpass', 1500, 0.6); T.control('rafagas', 1, 0.94, puerta.gain); puerta.connect(lp).connect(T.sale);
    for (const [f, n] of [[A2, 0.2], [A2 * 1.498, 0.12]]) { const o = T.osc('sawtooth', f); T.control('azar', 2.6, 45, o.detune); o.connect(T.gan(n)).connect(bp); }
    bp.connect(puerta); T.ruido('chispeo').connect(T.filtro('bandpass', 2800, 0.6)).connect(T.gan(0.7)).connect(puerta);
    T.ruido('polvo', T.t, 0, 0.8).connect(T.filtro('bandpass', 1900, 0.6)).connect(T.gan(0.55)).connect(lp);
    return () => {};
  } },
  // alarma: la frase de tres campanadas, cada 3,8 s
  alarma: { params: {}, ganancia: 1, eco: 0.34, sube: 0.03, baja: 0.35, construir(T) { T.ruido('alarma', T.t, 0, 1, 0).connect(T.sale); return () => {}; } },
  // reactor: canto aireado del plasma por encima de la capa de motores. A potencia nominal (54 %) da fa.
  reactor: { params: { potencia: 0.54, temperatura: 0.48 }, ganancia: 1, eco: 0.12, radio: 1.8, sube: 0.7, baja: 0.45, construir(T) {
    const lp = T.filtro('lowpass', 1200), latido = T.gan(0.86); lp.connect(latido).connect(T.sale);
    const pulso = T.lfo(1, 0.1, latido.gain); T.lfo(0.13, 0.08, latido.gain);
    const voces = [['triangle', 1, 0.2], ['triangle', 1.0028, 0.17], ['sine', 1.998, 0.12], ['sine', 3, 0.05]].map(([tipo, r, n]) => { const o = T.osc(tipo, F3 * r), k = T.gan(n); o.connect(k).connect(lp); return [o, r, k]; });
    // brillo: ruido que «canta» en do, la, mi y sol, cada banda respirando a su ritmo
    const rosa = T.ruido('rosa'), blanco = T.ruido('blanco');
    const bandas = [[3, 24, 0.11, rosa, 1.5], [5, 26, 0.17, rosa, 1.6], [7.5, 26, 0.23, blanco, 0.7], [9, 28, 0.31, blanco, 0.55]].map(([r, q, hz, src, n]) => {
      const bp = T.filtro('bandpass', F3 * r, q), resp = T.gan(0.62), k = T.gan(0); T.lfo(hz, 0.38, resp.gain); src.connect(bp).connect(resp).connect(k).connect(T.sale); return [bp, r, k, n];
    });
    return v => {
      const p = acotar(v.potencia, 0, 1.2), c = acotar(v.temperatura, 0, 1.1), f = F3 * (0.68 + 0.5926 * p), tenso = suave(0.62, 0.95, c);
      for (const [o, r] of voces) T.fija(o.frequency, f * r * (r === 1.0028 ? 1 + 0.014 * tenso : 1), 0.35);    // caliente: batido más rápido
      T.fija(voces[3][2].gain, 0.03 + 0.06 * c, 0.4); T.fija(lp.frequency, 420 + 700 * p + 1300 * c * c, 0.35); T.fija(pulso.frequency, 0.45 + 1.3 * p, 0.5);
      bandas.forEach(([bp, r, k, n], i) => { T.fija(bp.frequency, f * r, 0.35); T.fija(k.gain, n * (i < 2 ? 0.5 + 0.5 * c : 0.15 + 1.35 * c * c), 0.4); });
    };
  } },
  // interno: roce del vástago mientras se gira un volante (lo mantiene vivo 'valvula-giro')
  _roce: { params: { velocidad: 1 }, ganancia: 1, eco: 0.06, sube: 0.04, baja: 0.1, construir(T) {
    const mod = T.gan(0.7); T.control('azar', 1.9, 0.5, mod.gain); mod.connect(T.sale);
    const bp = T.filtro('bandpass', 620, 1.4), chirrido = T.filtro('bandpass', 1240, 18), gC = T.gan(0.5); T.control('azar', 0.9, 90, chirrido.frequency);
    const s = T.ruido('rosa'); s.connect(bp).connect(T.gan(0.42)).connect(mod); s.connect(chirrido).connect(gC).connect(mod);
    return v => { T.fija(bp.frequency, 430 + 260 * v.velocidad, 0.1); T.fija(gC.gain, 0.5 * v.velocidad, 0.1); };
  } },
};

export const SONIDOS = Object.keys(SUELTOS);
export const BUCLES_NOMBRES = Object.keys(BUCLES).filter(n => n[0] !== '_');

const MAX_VOCES = 26;
const CADA = 0.045;                    // s mínimos entre dos automatizaciones del mismo bucle o del oyente
const curva = v => v * v;              // volumen perceptivo, como en audio-nave

export function crearSonidos({ contexto = null, destino = null, volumen = 0.8, calidad = 'alta', semilla = 0 } = {}) {
  let g = null;                        // grafo montado { ctx, entrada, … } o null
  let propio = null;                   // AudioContext creado aquí (solo si no nos dan uno)
  let vol = acotar(Number(volumen) || 0, 0, 1), callado = false, dormido = false, fuera = false, proximoIntento = 0;
  const voces = new Set(), ultima = {};
  const oido = { x: 0, y: 1.65, z: 0, yaw: 0, cos: 1, sin: 0, version: 1, proximo: 0 };
  const bucles = {};
  for (const n in BUCLES) {
    const def = BUCLES[n];
    bucles[n] = { nombre: n, def, claves: Object.keys(def.params), v: { ...def.params }, nivel: 0, x: 0, y: 0, z: 0, conPos: false, sucio: false, version: 0, proximo: 0, T: null, bajando: false, finEn: 0, reloj: 0 };
  }

  // azar: Math.random o reproducible con `semilla` (para las pruebas)
  let s = semilla | 0;
  const rnd = semilla ? () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; } : Math.random;

  const seg = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
  const dar = x => (typeof x === 'function' ? x() : x) || null;
  const sinReloj = ctx => typeof OfflineAudioContext !== 'undefined' && ctx instanceof OfflineAudioContext;

  /* ---------- montaje ---------- */
  function montar(ctx) {
    const buf = new Map();
    g = {
      ctx, rnd, offline: sinReloj(ctx),
      bufer(n) {
        let b = buf.get(n);
        if (!b) { const [seg, gen] = BUFERES[n]; b = ctx.createBuffer(1, Math.floor(seg * ctx.sampleRate), ctx.sampleRate); gen(b.getChannelData(0), ctx.sampleRate, rnd); buf.set(n, b); }
        return b;
      },
    };
    const T = g.fijo = new Taller(g);
    // entrada estéreo → compresor → recorte suave (nunca pasa de 0,89) → volumen → silencio → destino
    g.entrada = T.gan(1); g.entrada.channelCount = 2; g.entrada.channelCountMode = 'explicit';
    const comp = T.n(ctx.createDynamicsCompressor());
    comp.threshold.value = -15; comp.knee.value = 14; comp.ratio.value = 3.2; comp.attack.value = 0.006; comp.release.value = 0.22;
    const ajuste = T.gan(0.25 * 0.72), recorte = T.n(ctx.createWaveShaper()), c = new Float32Array(4097);
    for (let i = 0; i < c.length; i++) { const x = (i / 2048 - 1) * 4, a = Math.abs(x); c[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.29 * Math.tanh((a - 0.6) / 0.29)); }
    recorte.curve = c;                                     // la curva cubre ±4: por eso `ajuste` divide por 4
    g.volumen = T.gan(curva(vol)); g.silencio = T.gan(callado ? 0 : 1);
    g.entrada.connect(comp).connect(ajuste).connect(recorte).connect(g.volumen).connect(g.silencio).connect(dar(destino) || ctx.destination);
    // reverb compartida (entrada mono, sala estéreo)
    g.eco = T.gan(1); g.eco.channelCount = 1; g.eco.channelCountMode = 'explicit';
    const conv = T.n(ctx.createConvolver()); conv.buffer = impulsoSala(ctx, rnd, calidad === 'baja' ? 0.9 : 1.9);
    g.eco.connect(conv).connect(T.gan(0.9)).connect(g.entrada);
  }
  function desmontar() {
    if (!g) return;
    for (const b of Object.values(bucles)) soltarBucle(b);
    for (const v of [...voces]) soltarVoz(v, true);
    for (const n of g.fijo.nodos) n.disconnect();
    g = null;
  }
  // ¿hay grafo y suena? Si aún no hay contexto, lo pide como mucho dos veces por segundo.
  function listo() {
    if (fuera) return false;
    if (g && g.ctx.state === 'closed') desmontar();
    if (!g) {
      const t = seg(); if (t < proximoIntento) return false;
      proximoIntento = t + 0.5;
      const ctx = dar(contexto) || propio;
      if (!ctx || ctx.state === 'closed') return false;
      montar(ctx);
    }
    return g.offline || g.ctx.state === 'running';
  }

  /* ---------- colocar en el espacio ---------- */
  const donde = { at: 1, pan: 0, corte: 18000 };           // resultado reutilizado
  function situar(x, y, z, radio, suelo) {
    const dx = x - oido.x, dy = y - oido.y, dz = z - oido.z, plano = Math.sqrt(dx * dx + dz * dz), d = Math.sqrt(plano * plano + dy * dy);
    donde.at = Math.max(atenuacion(d, radio), suelo ? suelo * (1 - suave(13, 22, d)) : 0);
    const cerca = Math.sqrt(plano * plano + 0.64);         // a menos de ~1 m no salta de un oído al otro
    donde.pan = 0.88 * (dx * oido.cos - dz * oido.sin) / cerca;
    const detras = Math.max(0, (dx * oido.sin + dz * oido.cos) / cerca);
    donde.corte = Math.max(1500, 17500 * Math.pow(0.24, Math.max(0, d - radio) / 12) * (1 - 0.42 * detras));
    return donde;
  }

  /* ---------- voces sueltas ---------- */
  function soltarVoz(v, ya) {
    if (!voces.delete(v)) return;
    if (ya) for (const f of v.T.fuentes) { f.onended = null; try { f.stop(); } catch { /* ya parada */ } }
    for (const n of v.T.nodos) n.disconnect();
  }
  function cortar(v, t) {                                   // apaga en ~50 ms y libera
    if (v.cortada) return; v.cortada = true;
    v.T.sale.gain.cancelScheduledValues(t); v.T.sale.gain.setTargetAtTime(0, t, 0.012);
    for (const f of v.T.fuentes) { try { f.stop(t + 0.09); } catch { /* ya parada */ } }
  }
  // La simulación lanza varios avisos en el mismo instante: que no se pisen. Devuelve el retraso (s) o −1 para callar.
  function turnoDePalabra(nombre, t) {
    const hace = n => t - (ultima[n] ?? -99);
    if (nombre === 'aviso') return hace('averia') < 1.5 || hace('critico') < 1.5 ? -1 : 0;
    if (nombre === 'critico' && hace('averia') < 0.85) return 0.85 - hace('averia');
    if (nombre === 'turno-fin' && hace('scram') < 1) return 2.1;
    return 0;
  }

  /* ---------- bucles ---------- */
  function soltarBucle(b) {
    clearTimeout(b.reloj); b.reloj = 0; b.bajando = false;
    if (!b.T) return;
    for (const f of b.T.fuentes) { try { f.stop(); } catch { /* ya parada */ } }
    for (const n of b.T.nodos) n.disconnect();
    b.T = null; b.ajustar = null;
  }
  function vigilarFin(b) {
    clearTimeout(b.reloj);
    b.reloj = setTimeout(() => { if (!b.T || !b.bajando) return; if (g && g.ctx.state === 'running' && g.ctx.currentTime < b.finEn) vigilarFin(b); else soltarBucle(b); }, b.def.baja * 7000 + 60);
  }
  function atender(b, t) {
    const pedido = callado || dormido ? 0 : b.nivel;
    let at = 1, pan = 0, corte = 18000;
    if (b.conPos) { situar(b.x, b.y, b.z, b.def.radio || 0, 0); at = donde.at; pan = donde.pan; corte = donde.corte; }
    // por debajo de lo audible no se gasta nada (con histéresis para no montar y desmontar en la frontera)
    const suena = pedido > 0.002 && pedido * at > (b.T && !b.bajando ? 0.0025 : 0.005);
    b.version = oido.version; b.proximo = t + CADA; b.sucio = false;
    if (!suena) {
      if (b.T && !b.bajando) { b.bajando = true; b.finEn = t + b.def.baja * 7; b.gNivel.gain.setTargetAtTime(0, t, b.def.baja); vigilarFin(b); }
      return;
    }
    const naciendo = !b.T;
    if (naciendo) {
      const T = b.T = new Taller(g); T.t = t;
      T.sale = T.gan(1); T.sale.channelCount = 1; T.sale.channelCountMode = 'explicit';
      b.ajustar = b.def.construir(T);
      b.gNivel = T.gan(0); b.gDist = T.gan(at); b.pan = T.pan(pan); b.filtro = T.filtro('lowpass', corte); b.gEco = T.gan(0);
      T.sale.connect(b.gNivel).connect(b.filtro).connect(b.gDist).connect(b.pan).connect(g.entrada);
      b.gNivel.connect(b.gEco).connect(g.eco);
    }
    const T = b.T; T.t = t; T.nuevo = naciendo;
    if (b.bajando) { b.bajando = false; clearTimeout(b.reloj); b.reloj = 0; T.revive = true; }
    const objetivo = pedido * b.def.ganancia;
    b.gNivel.gain.setTargetAtTime(objetivo, t, naciendo || T.revive ? b.def.sube : 0.09); T.revive = false;
    b.ajustar(b.v, pedido);
    const eco = b.def.eco * Math.pow(at, 0.55);            // de lejos se oye más sala que fuente
    if (naciendo) b.gEco.gain.value = eco;
    else if (b.conPos) { b.gDist.gain.setTargetAtTime(at, t, 0.06); if (b.pan.pan) b.pan.pan.setTargetAtTime(pan, t, 0.05); b.filtro.frequency.setTargetAtTime(corte, t, 0.09); b.gEco.gain.setTargetAtTime(eco, t, 0.09); }
  }

  /* ---------- API ---------- */
  const api = {
    /** Desde un gesto del usuario. Crea el contexto si no nos dieron uno y lo pone en marcha. Nunca rechaza. */
    async activar() {
      if (fuera) return api.estado();
      dormido = false;
      try {
        if (!g && !contexto && !propio) {
          const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
          if (AC) { try { propio = new AC({ latencyHint: 'interactive' }); } catch { propio = new AC(); } }
        }
        proximoIntento = 0; listo();
        const ctx = g?.ctx;
        // resume() puede quedarse pendiente si el navegador no acepta el gesto: no se espera más de 0,4 s
        if (ctx && !g.offline && ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise(r => setTimeout(r, 400))]);
      } catch (e) { console.warn('audio: no se pudo activar', e); }
      return api.estado();
    },
    /** Sonido suelto. Devuelve su duración aproximada en segundos (0 si no suena). */
    disparar(nombre, p = NADA) {
      const def = SUELTOS[nombre];
      if (!def || callado || dormido || !listo()) return 0;
      p = p || NADA;
      const t = g.ctx.currentTime, conPos = esNum(p.x) && esNum(p.z), y = esNum(p.y) ? p.y : 1.2;
      if (nombre === 'valvula-giro') mantenerRoce(p, conPos, y, t);
      const espera = turnoDePalabra(nombre, t);
      if (espera < 0 || t - (ultima[nombre] ?? -99) < def.pausa) return 0;
      const fuerza = acotar(p.intensidad ?? 1, 0, 1.5); if (!(fuerza > 0)) return 0;
      if (conPos) { situar(p.x, y, p.z, def.radio || 0, def.suelo || 0); if (donde.at * fuerza < 0.004) return 0; }
      ultima[nombre] = t;
      // límite de voces: se van las más antiguas del mismo sonido y, si hace falta, la más antigua de todas
      let iguales = 0, vieja = null, primera = null;
      for (const v of voces) {
        if (v.cortada) continue;
        primera ??= v;
        if (def.corta?.includes(v.nombre)) { cortar(v, t); continue; }
        if (v.nombre === nombre) { iguales++; vieja ??= v; }
      }
      if (iguales >= def.voces) cortar(vieja, t); else if (voces.size >= MAX_VOCES) cortar(primera, t);

      const T = new Taller(g); T.t = t + espera + 0.004;
      const canales = conPos ? 1 : 2, v = { nombre, T, conPos, x: p.x, y, z: p.z, radio: def.radio || 0, suelo: def.suelo || 0, eco: def.eco, cortada: false };
      T.sale = T.gan(fuerza); T.sale.channelCount = canales; T.sale.channelCountMode = 'explicit';
      const gEco = v.gEco = T.gan(def.eco); T.sale.connect(gEco).connect(g.eco);
      if (conPos) {
        v.gDist = T.gan(donde.at); v.pan = T.pan(donde.pan); v.filtro = T.filtro('lowpass', donde.corte); gEco.gain.value = def.eco * Math.pow(donde.at, 0.55);
        T.sale.connect(v.filtro).connect(v.gDist).connect(v.pan).connect(g.entrada);
      } else T.sale.connect(g.entrada);
      def.receta(T, p);
      v.fin = T.fin;
      let vivas = T.fuentes.length;
      const acaba = () => { if (--vivas === 0) soltarVoz(v, false); };
      for (const f of T.fuentes) f.onended = acaba;
      voces.add(v);
      return T.fin - t;
    },
    /** Bucle continuo: se puede llamar cada frame; si no cambia nada sale en unas pocas comparaciones. */
    bucle(nombre, nivel = 0, p = NADA) {
      const b = bucles[nombre]; if (!b || fuera) return;
      nivel = nivel > 0.002 ? (nivel < 1 ? nivel : 1) : 0;
      if (nivel !== b.nivel && (nivel === 0 || b.nivel === 0 || Math.abs(nivel - b.nivel) > 0.006)) { b.nivel = nivel; b.sucio = true; }
      if (nivel === 0 && !b.T) { b.sucio = false; return; }
      if (p) {
        if (esNum(p.x) && esNum(p.z)) {
          const y = esNum(p.y) ? p.y : 1.2;
          if (!b.conPos || Math.abs(p.x - b.x) + Math.abs(y - b.y) + Math.abs(p.z - b.z) > 0.02) { b.x = p.x; b.y = y; b.z = p.z; b.conPos = true; b.sucio = true; }
        }
        for (let i = 0; i < b.claves.length; i++) { const k = b.claves[i], v = p[k]; if (esNum(v) && Math.abs(v - b.v[k]) > 0.004) { b.v[k] = v; b.sucio = true; } }
      }
      if (!b.sucio && b.version === oido.version) return;
      if (!listo()) return;
      const t = g.ctx.currentTime;
      if (t < b.proximo && b.T) return;                      // ya se atenderá en un frame próximo
      atender(b, t);
    },
    /** Posición y orientación del que escucha, cada frame (yaw 0 mira a −Z). */
    oyente(o) {
      if (!o || fuera) return;
      const x = esNum(o.x) ? o.x : oido.x, y = esNum(o.y) ? o.y : oido.y, z = esNum(o.z) ? o.z : oido.z, yaw = esNum(o.yaw) ? o.yaw : oido.yaw;
      if (Math.abs(x - oido.x) + Math.abs(y - oido.y) + Math.abs(z - oido.z) < 0.03 && Math.abs(yaw - oido.yaw) < 0.012) return;
      const t = g ? g.ctx.currentTime : 0;
      if (g && t < oido.proximo && t >= oido.proximo - CADA) return;
      oido.x = x; oido.y = y; oido.z = z; oido.yaw = yaw; oido.cos = Math.cos(yaw); oido.sin = Math.sin(yaw); oido.version++; oido.proximo = t + CADA;
      for (const v of voces) {
        if (!v.conPos || v.cortada || v.fin - t < 0.15) continue;
        situar(v.x, v.y, v.z, v.radio, v.suelo);
        v.gDist.gain.setTargetAtTime(donde.at, t, 0.06); if (v.pan.pan) v.pan.pan.setTargetAtTime(donde.pan, t, 0.05);
        v.filtro.frequency.setTargetAtTime(donde.corte, t, 0.09); v.gEco.gain.setTargetAtTime(v.eco * Math.pow(donde.at, 0.55), t, 0.09);
      }
    },
    silenciar(si = true) {
      callado = !!si;
      if (g) g.silencio.gain.setTargetAtTime(callado ? 0 : 1, g.ctx.currentTime, 0.03);
      for (const n in bucles) { const b = bucles[n]; if (callado && b.T && g) atender(b, g.ctx.currentTime); else b.sucio = true; }
    },
    /** 0..1 con curva cuadrática. Sin argumento, devuelve el actual. */
    volumen(v) {
      if (esNum(v)) { vol = acotar(v, 0, 1); if (g) g.volumen.gain.setTargetAtTime(curva(vol), g.ctx.currentTime, 0.04); }
      return vol;
    },
    /** Deja de sonar y de gastar (el contexto propio se para; el compartido no se toca, solo se apaga lo nuestro). */
    suspender() {
      if (dormido || fuera) return; dormido = true;
      if (!g) return;
      const t = g.ctx.currentTime; for (const v of voces) cortar(v, t);
      for (const n in bucles) { const b = bucles[n]; if (b.T) atender(b, t); }
      if (propio && g.ctx === propio) setTimeout(() => { if (dormido && propio && propio.state === 'running') propio.suspend().catch(() => {}); }, 350);
    },
    reanudar() {
      if (!dormido || fuera) return; dormido = false;
      for (const n in bucles) bucles[n].sucio = true;
      if (propio && propio.state === 'suspended') propio.resume().catch(() => {});
    },
    estado() {
      const activos = {}; for (const n in bucles) if (bucles[n].T && n[0] !== '_') activos[n] = bucles[n].nivel;
      let nodos = g ? g.fijo.nodos.length : 0; for (const v of voces) nodos += v.T.nodos.length; for (const n in bucles) nodos += bucles[n].T?.nodos.length || 0;
      return { listo: !!g, sonando: !!g && !fuera && !callado && !dormido && (g.offline || g.ctx.state === 'running'), contexto: g ? g.ctx.state : null, propio: !!propio, silenciado: callado, suspendido: dormido, volumen: vol, voces: voces.size, bucles: activos, nodos };
    },
    async dispose() {
      if (fuera) return;
      desmontar(); fuera = true;
      const c = propio; propio = null;
      if (c && c.state !== 'closed') { try { await c.close(); } catch { /* ya cerrado */ } }
    },
  };

  // el roce acompaña al trinquete: cada paso lo sostiene un instante y, si no llega otro, se apaga
  function mantenerRoce(p, conPos, y, t) {
    const b = bucles._roce, vel = acotar(p.velocidad ?? 1, 0.2, 2);
    b.v.velocidad = vel; b.nivel = 0.5 + 0.35 * Math.min(1, vel);
    if (conPos) { b.x = p.x; b.y = y; b.z = p.z; b.conPos = true; }
    if (!b.T || t >= b.proximo) atender(b, t);
    if (!b.T) return;
    const s = b.gNivel.gain, n = b.nivel * acotar(p.intensidad ?? 1, 0, 1.5);
    s.cancelScheduledValues(t); s.setTargetAtTime(n, t, 0.04); s.setTargetAtTime(0, t + mezclar(0.32, 0.14, Math.min(1, vel)), 0.09);
    b.bajando = true; b.finEn = t + 1.3; clearTimeout(b.reloj); vigilarFin(b);
  }
  return api;
}

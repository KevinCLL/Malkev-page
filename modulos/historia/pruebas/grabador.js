// grabador.js · Un AudioContext de mentira: apunta todo lo que el juego le pide, con la hora de la partida y no la del reloj, y después lo calcula de una vez en un OfflineAudioContext.
// Sirve para medir cómo suena un capítulo entero sin esperar lo que dura. Se mete en la página antes que nada (oido.cjs lo hace):
//   window.__oido.t += dt        cada vez que el juego avanza       __oido.marca('nombre')   una señal en el tiempo
//   await __oido.mide()          → { dura, lufs, pico, seg: [[pico, sonoridad], …], marcas }     sonoridad como la miden las televisiones (BS.1770), en LUFS; pico, en dB sobre el tope
(() => {
  const SR = 24000, log = [], O = window.__oido = { t: 0, log, marcas: [], n: 0, marca(x) { O.marcas.push([+O.t.toFixed(2), x]); } };
  const PARAMS = { Gain: { gain: 1 }, Oscillator: { frequency: 440, detune: 0 }, BiquadFilter: { frequency: 350, Q: 1, gain: 0, detune: 0 }, StereoPanner: { pan: 0 }, BufferSource: { playbackRate: 1, detune: 0 }, Delay: { delayTime: 0 }, ConstantSource: { offset: 1 }, DynamicsCompressor: { threshold: -24, knee: 30, ratio: 12, attack: 0.003, release: 0.25 }, Panner: { positionX: 0, positionY: 0, positionZ: 0, orientationX: 1, orientationY: 0, orientationZ: 0 }, Convolver: {}, WaveShaper: {}, Analyser: {}, ChannelMerger: {}, ChannelSplitter: {} };
  const PROPS = ['type', 'buffer', 'loop', 'loopStart', 'loopEnd', 'normalize', 'curve', 'oversample', 'panningModel', 'distanceModel', 'refDistance', 'maxDistance', 'rolloffFactor', 'fftSize', 'channelCount', 'channelCountMode', 'channelInterpretation'];
  class Param { constructor(id, k, v) { this.id = id; this.k = k; this.v = v; } get value() { return this.v; } set value(v) { this.v = v; log.push([O.t, 'valor', this.id, this.k, v]); } }
  for (const m of ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime', 'setValueCurveAtTime', 'cancelScheduledValues', 'cancelAndHoldAtTime']) Param.prototype[m] = function (...a) { log.push([O.t, 'param', this.id, this.k, m, a]); if (typeof a[0] === 'number' && m !== 'cancelScheduledValues') this.v = a[0]; return this; };
  class Nodo {
    constructor(tipo, a = []) { this.id = ++O.n; this.tipo = tipo; this.p = {}; log.push([O.t, 'crea', this.id, tipo, a]); for (const [k, v] of Object.entries(PARAMS[tipo] || {})) this[k] = new Param(this.id, k, v); }
    connect(d, ...r) { log.push([O.t, 'une', this.id, d.id, d instanceof Param ? d.k : null, r]); return d; } disconnect() { log.push([O.t, 'suelta', this.id]); }
    start(...a) { log.push([O.t, 'llama', this.id, 'start', a]); } stop(...a) { log.push([O.t, 'llama', this.id, 'stop', a]); } addEventListener() {} removeEventListener() {} get context() { return ctx; } getByteTimeDomainData() {} getByteFrequencyData() {} getFloatTimeDomainData() {}
  }
  for (const k of PROPS) Object.defineProperty(Nodo.prototype, k, { get() { return this.p[k]; }, set(v) { this.p[k] = v; log.push([O.t, 'pon', this.id, k, v]); } });
  const salida = { id: 0, connect() {}, disconnect() {} }, ctx = { get currentTime() { return O.t; }, state: 'running', sampleRate: SR, destination: salida, listener: {}, baseLatency: 0, createBuffer: (c, l, r) => new AudioBuffer({ numberOfChannels: c, length: l, sampleRate: r }), resume: () => Promise.resolve(), suspend: () => Promise.resolve(), close: () => Promise.resolve(), addEventListener() {}, removeEventListener() {} };
  for (const t in PARAMS) ctx[`create${t}`] = (...a) => new Nodo(t, a); window.AudioContext = window.webkitAudioContext = function () { return ctx; }; O.ctx = ctx;

  /** Mide aparte lo que pasa por un nodo: la música, las voces, los fondos… */
  O.partes = []; O.aparte = (nodo, nombre) => O.partes.push([nodo.id, nombre]);
  /** Lo apuntado, de una vez. Dos canales con todo y, detrás, dos por cada parte. */
  O.calcula = async (T = O.t + 1) => {
    const K = O.partes.length, c = new OfflineAudioContext(2 + 2 * K, Math.ceil(T * SR), SR), junta = K && c.createChannelMerger(2 + 2 * K), todo = K ? c.createGain() : c.destination, dobla = (n, k) => { const g = c.createGain(), p = c.createChannelSplitter(2); g.channelCount = 2; g.channelCountMode = 'explicit'; n.connect(g); g.connect(p); p.connect(junta, 0, k * 2); p.connect(junta, 1, k * 2 + 1); }; if (K) { junta.connect(c.destination); dobla(todo, 0); } const N = new Map([[0, todo]]), Q = 128 / SR, grupos = new Map(), malos = {}; for (const op of log) { const k = Math.max(0, Math.floor(op[0] / Q)); if (!grupos.has(k)) grupos.set(k, []); grupos.get(k).push(op); }
    const haz = ops => { for (const [, que, id, a, b, r] of ops) try { const n = N.get(id); if (que === 'crea') { N.set(id, c[`create${a}`](...b)); const k = O.partes.findIndex(p => p[0] === id); if (k >= 0) dobla(N.get(id), k + 1); } else if (que === 'pon') n[a] = b; else if (que === 'valor') n[a].value = b; else if (que === 'param') n[a][b](...r); else if (que === 'une') b ? n.connect(N.get(a)[b]) : n.connect(N.get(a), ...(r || [])); else if (que === 'suelta') n.disconnect(); else if (que === 'llama') n[a](...b); } catch (e) { const m = `${que} ${a} ${b}: ${e.message}`.slice(0, 160); malos[m] = (malos[m] || 0) + 1; } };
    for (const [k, ops] of [...grupos].sort((a, b) => a[0] - b[0])) { if (!k) haz(ops); else if (k * Q < T) c.suspend(k * Q).then(() => { haz(ops); c.resume(); }); } const b = await c.startRendering(); b.malos = malos; return b;
  };
  // los dos filtros de la norma, para la frecuencia que sea
  const filtros = () => { const t = f => Math.tan(Math.PI * f / SR), G = 3.999843853973347, K = t(1681.974450955533), Q = 0.7071752369554196, V = 10 ** (G / 20), W = V ** 0.4996667741545416, a = 1 + K / Q + K * K, k = t(38.13547087602444), q = 0.5003270373238773, d = 1 + k / q + k * k; return [[(V + W * K / Q + K * K) / a, 2 * (K * K - V) / a, (V - W * K / Q + K * K) / a, 2 * (K * K - 1) / a, (1 - K / Q + K * K) / a], [2 * (k * k - 1) / d, (1 - k / q + k * k) / d]]; };
  /** Picos y sonoridad, segundo a segundo y del todo. */
  O.mide = async T => {
    const b = await O.calcula(T); O.b = b; const r = mira(b, 0); r.partes = Object.fromEntries(O.partes.map(([, n], k) => { const { lufs, flojo, medio, fuerte, pico, seg } = mira(b, k + 1); return [n, { lufs, flojo, medio, fuerte, pico, seg }]; })); return { ...r, malos: b.malos, apuntes: log.length, marcas: O.marcas };
  };
  const mira = (b, par) => {
    const L = b.length, ch = [b.getChannelData(par * 2), b.getChannelData(par * 2 + 1)], H = SR / 10, n = Math.floor(L / H), E = new Float64Array(n), [[p0, p1, p2, q1, q2], [r1, r2]] = filtros(), pico = new Float32Array(Math.ceil(L / SR)); let tope = 0;
    for (const x of ch) { let a1 = 0, a2 = 0, b1 = 0, b2 = 0, c1 = 0, c2 = 0, d1 = 0, d2 = 0; for (let i = 0; i < L; i++) { const v = x[i], m = Math.abs(v), s = i / SR | 0; if (m > pico[s]) pico[s] = m; if (m > tope) tope = m; const y = p0 * v + p1 * a1 + p2 * a2 - q1 * b1 - q2 * b2; a2 = a1; a1 = v; b2 = b1; b1 = y; const z = y - 2 * c1 + c2 - r1 * d1 - r2 * d2; c2 = c1; c1 = y; d2 = d1; d1 = z; const j = i / H | 0; if (j < n) E[j] += z * z / H; } }
    const lu = e => e > 0 ? -0.691 + 10 * Math.log10(e) : -99, db = v => v > 0 ? 20 * Math.log10(v) : -99, M = []; for (let j = 0; j + 4 <= n; j++) M.push((E[j] + E[j + 1] + E[j + 2] + E[j + 3]) / 4); const media = l => l.reduce((a, v) => a + v, 0) / (l.length || 1), A = M.filter(e => lu(e) > -70), rel = lu(media(A)) - 10, lufs = lu(media(A.filter(e => lu(e) > rel)));
    const seg = Array.from(pico, (p, s) => [+db(p).toFixed(1), +lu(media(M.slice(s * 10, s * 10 + 10))).toFixed(1)]), orden = A.map(lu).sort((a, b2) => a - b2), en = q => +(orden[Math.min(orden.length - 1, Math.floor(orden.length * q))] ?? -99).toFixed(1);
    return { dura: +(L / SR).toFixed(0), lufs: +lufs.toFixed(1), flojo: en(0.1), medio: en(0.5), fuerte: en(0.95), pico: +db(tope).toFixed(1), pasados: pico.filter(p => p > 1).length, seg };
  };
})();

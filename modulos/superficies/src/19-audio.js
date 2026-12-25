
/* ---------------------------------------------------------------------
   Sonido: todo sintetizado, sin ficheros. Viento, lluvia, orilla, lava,
   pisadas según el suelo, propulsor, motores, truenos que llegan tarde,
   escáner y voces de los animales. Dentro de la nave usa su contexto y sus
   canales; suelto, crea el suyo al primer gesto.
   --------------------------------------------------------------------- */
/** Ruidos de base y eco del valle, iguales para todos los planetas: se fabrican una vez por página, y a trozos, porque de golpe son 0,1 s de página parada. */
const CINTAS = new Map(); // por frecuencia: el eco solo vale para la de su contexto
function* prepararCintas(sr) {
  if (CINTAS.has(sr)) return CINTAS.get(sr); const TROZO = 24000, cinta = {};
  for (const [tipo, seg] of [['blanco', 3.1], ['pardo', 6.3], ['rosa', 5.2], ['gotas', 4.1]]) { // bucles sin costura
    const n = Math.floor(sr * seg), m = Math.floor(sr * 0.25), b = new AudioBuffer({ length: n, numberOfChannels: 1, sampleRate: sr }), d = b.getChannelData(0), t = new Float32Array(n + m); let a = 0, b1 = 0, c = 0, p = 0;
    for (let i = 0; i < n + m;) { for (const f = Math.min(n + m, i + TROZO); i < f; i++) { const w = Math.random() * 2 - 1; if (tipo === 'blanco') t[i] = w * 0.5; else if (tipo === 'pardo') { a = (a + 0.02 * w) / 1.02; t[i] = a * 3.2; } else if (tipo === 'gotas') { if (Math.random() < 0.0011) p = (0.25 + Math.random() * 0.75) * (Math.random() < 0.5 ? -1 : 1); p *= 0.972; t[i] = p * w * 1.5; } else { b1 = 0.997 * b1 + 0.029 * w; c = 0.95 * c + 0.12 * w; t[i] = (b1 + c * 0.6 + w * 0.06) * 0.9; } } yield; }
    d.set(t.subarray(0, n)); for (let i = 0; i < m; i++) d[i] = t[i] * Math.sqrt(i / m) + t[n + i] * Math.sqrt(1 - i / m); cinta[tipo] = b; yield;
  }
  const L = Math.floor(sr * 2.6), ir = cinta.eco = new AudioBuffer({ length: L, numberOfChannels: 2, sampleRate: sr }); // el valle devuelve los truenos y las voces; dentro de una cueva, todo
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < L;) { for (const f = Math.min(L, i + TROZO); i < f; i++) { const t = i / L; lp += ((Math.random() * 2 - 1) - lp) * lerp(0.7, 0.12, t); d[i] = lp * Math.pow(1 - t, 2.6) * (i < 300 ? i / 300 : 1); } yield; } }
  CINTAS.set(sr, cinta); return cinta;
}
/** crearAudio por pasos. Con contexto prestado, o si ya se ha pulsado algo en la página (el navegador deja sonar), suena desde el principio de la bajada. */
function* montarAudio(P, opts) {
  const ext = opts.audio?.contexto; if (!ext && !globalThis.AudioContext) return null; let C = null, a = null, puesto = false;
  try {
    if (!ext && navigator.userActivation?.hasBeenActive) { try { C = new AudioContext(); } catch { /* se probará al primer gesto */ } yield; }
    yield* prepararCintas((ext || C)?.sampleRate || 48000); a = crearAudio(P, { ...opts, _contexto: C, _porPasos: true }); yield; a.ponerEco(); yield; puesto = true; return a;
  } finally { if (!puesto) { if (a) a.dispose(); else C?.close(); } } // si se cancela la carga aquí, que no quede sonando
}
function crearAudio(P, opts) {
  const AC = globalThis.AudioContext, ext = opts.audio?.contexto ? opts.audio : null; if (!ext && !AC) return null;
  let C = ext?.contexto || opts._contexto || null, propio = !ext, vivo = true, sal = null, bA, bE, bM, eco, cinta = {}, fin = []; const rng = makeRng(P.seed, 'audio');
  const aire = clamp(P.densAtmo, 0.05, 1.2), g = clamp(P.gravedad, 0.1, 3), ultimo = { viento: 0 }; const suelo = { tundra: 'nieve', hielo: 'nieve', desierto: 'arena', rocoso: 'grava', volcan: 'grava', cristal: 'cristal', nubes: 'metal', oceano: 'arena', archipielago: 'arena' }[P.arq] || 'hierba', blando = { pixel: 'grava', papel: 'papel', metal: 'metal', maquina: 'metal', ciudad: 'metal', diamante: 'cristal', tablero: 'metal', hexa: 'grava' }[P.estilo] || suelo;

  const nudo = (tipo, o = {}) => { const f = C.createBiquadFilter(); f.type = tipo; f.frequency.value = o.f ?? 1000; f.Q.value = o.q ?? 0.7; if (o.g != null) f.gain.value = o.g; return f; };
  const gan = (v = 0) => { const x = C.createGain(); x.gain.value = v; return x; };
  const serie = (...n) => { for (let i = 1; i < n.length; i++) n[i - 1].connect(n[i]); return n[n.length - 1]; };
  function bucle(tipo, ...cadena) { const s = C.createBufferSource(); s.buffer = cinta[tipo]; s.loop = true; s.playbackRate.value = 0.9 + Math.random() * 0.2; serie(s, ...cadena); s.start(0, Math.random() * 2); fin.push(s); return s; }
  const va = (p, v, t = 0.2) => p.setTargetAtTime(v, C.currentTime, t);
  const N = {};
  function montar() {
    sal = gan(0); if (ext) { bA = gan(1); bE = gan(2.2); bM = gan(1); const f = gan(1); fin.push(f); serie(bA, sal); const s2 = gan(0), s3 = gan(0); bE.connect(s2); bM.connect(s3); sal.connect(ext.ambiente || C.destination); s2.connect(ext.efectos || ext.ambiente || C.destination); s3.connect(ext.musica || ext.ambiente || C.destination); N.salidas = [sal, s2, s3]; }
    else { bA = gan(0.9); bE = gan(2.2); bM = gan(0.8); const lim = C.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 5; for (const b of [bA, bE, bM]) b.connect(sal); serie(sal, lim, C.destination); N.salidas = [sal]; }
    cinta = deUnTiron(prepararCintas(C.sampleRate));
    eco = C.createConvolver(); N.eco = gan(0.35); serie(eco, N.eco, bE); if (opts._porPasos) setTimeout(ponerEco, 1500); else ponerEco();
    // viento: cuerpo grave, silbido y racha
    N.vG = gan(); N.vF = nudo('lowpass', { f: 380, q: 0.4 }); bucle('rosa', N.vF, N.vG, bA); N.sG = gan(); N.sF = nudo('bandpass', { f: 700, q: 5 }); bucle('rosa', N.sF, N.sG, bA);
    N.lG = gan(); bucle('blanco', nudo('highpass', { f: 900 }), nudo('lowpass', { f: 6800 }), N.lG, bA); N.dG = gan(); bucle('gotas', nudo('bandpass', { f: 2600, q: 0.5 }), N.dG, bA); N.lB = gan(); bucle('rosa', nudo('bandpass', { f: 420, q: 0.4 }), N.lB, bA);
    N.aG = gan(); N.aM = gan(0.6); bucle('rosa', nudo('lowpass', { f: 1500, q: 0.2 }), nudo('highpass', { f: 170 }), N.aM, N.aG, bA); N.rG = gan(); bucle('pardo', nudo('lowpass', { f: 130 }), N.rG, bA);
    N.pG = gan(); N.pF = nudo('lowpass', { f: 700, q: 0.8 }); bucle('blanco', N.pF, N.pG, bE); N.pS = gan(); { const o = C.createOscillator(); o.type = 'triangle'; o.frequency.value = 62; serie(o, N.pS, bE); o.start(); fin.push(o); N.pO = o; }
    N.mG = gan(); N.mF = nudo('lowpass', { f: 220, q: 0.5 }); N.mS = gan(); { // la Libélula: motores pequeños y el batir de las alas, que va en una ganancia aparte para que el nivel pueda llegar a cero
      const a1 = gan(0.72), a2 = gan(0.72), al = C.createOscillator(), ak = gan(0.28); al.frequency.value = 12; al.connect(ak); ak.connect(a1.gain); ak.connect(a2.gain); al.start(); N.mA = al; bucle('pardo', N.mF, a1, N.mG, bE);
      const o = C.createOscillator(), o2 = C.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 73; o2.type = 'sawtooth'; o2.frequency.value = 74.1; const f = nudo('lowpass', { f: 330 }); o.connect(f); o2.connect(f); serie(f, a2, N.mS, bE); o.start(); o2.start(); fin.push(o, o2, al); }
    if (P.temperatura < 200 && P.biolum > 0.25 && P.flora.densidad > 0.4) { N.gG = gan(); const m = gan(0.5), o = C.createOscillator(), lf = C.createOscillator(), lg = gan(0.5); o.frequency.value = 3400 + rng() * 900; o.type = 'sine'; lf.type = 'square'; lf.frequency.value = 9 + rng() * 9; lf.connect(lg); lg.connect(m.gain); serie(o, m, nudo('lowpass', { f: 5200 }), N.gG, bA); o.start(); lf.start(); fin.push(o, lf); }
    // colchón: acorde muy suave del planeta, que respira despacio
    const raiz = 55 * Math.pow(2, Math.floor(rng() * 12) / 12), modoM = rng.pick([[1, 1.5, 2, 2.25, 3], [1, 1.5, 1.8, 2.4, 3], [1, 1.498, 2, 2.52, 3.36], [1, 1.335, 2, 2.67, 3.56]]); N.cG = gan(0); serie(N.cG, nudo('lowpass', { f: 900, q: 0.3 }), bM); N.voces = modoM.map((k, i) => { const m = gan(0); for (const d of [-1, 1]) { const o = C.createOscillator(); o.type = i % 2 ? 'sine' : 'triangle'; o.frequency.value = raiz * 2 * k; o.detune.value = d * (3 + i); o.connect(m); o.start(); fin.push(o); } m.connect(N.cG); return m; });
    va(sal.gain, 1, 0.8); for (const s of N.salidas) va(s.gain, 1, 0.8); listo = true;
  }
  const ponerEco = () => { if (vivo && eco && !eco.buffer) eco.buffer = cinta.eco; }; // unos 40 ms en la página, y no se puede partir: va en un paso suyo
  let listo = false; function arrancar() { if (!vivo) return; if (!C) { try { C = new AC(); } catch { return; } } if (C.state === 'suspended') C.resume?.().catch?.(() => {}); if (!listo) montar(); }
  const gesto = () => { arrancar(); if (C && C.state === 'running') quitar(); }, quitar = () => { for (const e of ['pointerdown', 'keydown', 'touchend']) removeEventListener(e, gesto, true); }; if (propio) for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, gesto, true); if (C) arrancar();
  const puede = () => listo && vivo && C.state === 'running' && !N.calla;

  /* --- sonidos sueltos --- */
  function lugar(pan, dist, humedo) { // destino con posición: panorama, distancia y eco
    const p = C.createStereoPanner ? C.createStereoPanner() : gan(1); if (p.pan) p.pan.value = clamp(pan, -0.9, 0.9); const v = gan(1 / (1 + dist * dist / 260)), f = nudo('lowpass', { f: clamp(16000 / (1 + dist / 22), 380, 16000) }); serie(p, f, v, bE); if (humedo) { const e = gan(humedo / (1 + dist / 60)); f.connect(e); e.connect(eco); } return p;
  }
  function env(gn, t, ata, v, cae) { gn.gain.setValueAtTime(0.0001, t); gn.gain.linearRampToValueAtTime(v, t + ata); gn.gain.exponentialRampToValueAtTime(0.0001, t + ata + cae); }
  function soplo(dest, { cinta: k = 'blanco', t = 0, f = 1000, f2 = f, q = 0.8, tipo = 'bandpass', v = 0.2, ata = 0.004, cae = 0.1, ritmo = 1 }) { const T = C.currentTime + t, s = C.createBufferSource(); s.buffer = cinta[k]; s.playbackRate.value = ritmo; const b = nudo(tipo, { f, q }), a = gan(0); b.frequency.setValueAtTime(f, T); b.frequency.exponentialRampToValueAtTime(Math.max(30, f2), T + ata + cae); env(a, T, ata, v, cae); serie(s, b, a, dest); s.start(T, Math.random() * 2); s.stop(T + ata + cae + 0.05); }
  function tono(dest, { t = 0, f = 440, f2 = f, tipo = 'sine', v = 0.1, ata = 0.005, cae = 0.2, fm = 0, fmr = 2, vib = 0, vibf = 6 }) { const T = C.currentTime + t, o = C.createOscillator(), a = gan(0); o.type = tipo; o.frequency.setValueAtTime(f, T); o.frequency.exponentialRampToValueAtTime(Math.max(15, f2), T + ata + cae); if (fm || vib) { const m = C.createOscillator(), mg = gan(fm ? f * fm : f * vib); m.frequency.value = fm ? f * fmr : vibf; serie(m, mg); mg.connect(o.frequency); m.start(T); m.stop(T + ata + cae + 0.05); } env(a, T, ata, v, cae); serie(o, a, dest); o.start(T); o.stop(T + ata + cae + 0.05); }
  const alterna = () => (N.pie = -(N.pie || 1)) * 0.16;
  function pisada(mat = 'suelo', agua = 0, k = 1) {
    if (!puede()) return; const m = mat === 'suelo' ? suelo : mat === 'blando' ? blando : mat, d = lugar(alterna(), 0, N.hueco * 0.8), a = 0.9 + Math.random() * 0.25, v = k * 0.30 * ({ hierba: 1.9, nieve: 1.7, arena: 1.9, roca: 2.3, papel: 1.5, grava: 1.25 }[m] || 1);
    if (agua) { soplo(d, { f: 700 * a, f2: 1700, q: 0.7, v: v * 1.1, ata: 0.02, cae: 0.22 }); soplo(d, { t: 0.09, f: 1900 * a, f2: 800, q: 1.2, v: v * 0.5, ata: 0.02, cae: 0.16 }); return; }
    if (m === 'metal') { soplo(d, { f: 320 * a, f2: 180, v: v * 1.2, cae: 0.06 }); for (const [f, z] of [[417, 0.10], [873, 0.06], [1391, 0.035]]) tono(d, { f: f * a, v: z * k, cae: 0.13 }); }
    else if (m === 'nieve') { for (let i = 0; i < 3; i++) soplo(d, { t: i * 0.035, f: (1500 + 900 * Math.random()) * a, f2: 2600, q: 2.2, v: v * (0.55 - i * 0.12), ata: 0.012, cae: 0.055 }); soplo(d, { f: 260, f2: 140, v: v * 0.7, cae: 0.08, tipo: 'lowpass' }); }
    else if (m === 'arena') soplo(d, { f: 900 * a, f2: 420, q: 0.4, v: v * 0.75, ata: 0.025, cae: 0.13, tipo: 'lowpass' });
    else if (m === 'grava' || m === 'roca') { soplo(d, { f: 240 * a, f2: 120, v: v, cae: 0.06, tipo: 'lowpass' }); const n = m === 'grava' ? 5 : 2; for (let i = 0; i < n; i++) soplo(d, { t: 0.008 + Math.random() * 0.07, f: 1800 + Math.random() * 3200, q: 3, v: v * 0.35, ata: 0.001, cae: 0.018 }); }
    else if (m === 'cristal') { soplo(d, { f: 3000 * a, q: 2, v: v * 0.35, cae: 0.04 }); for (let i = 0; i < 3; i++) tono(d, { t: i * 0.012, f: (2100 + Math.random() * 2600), v: 0.022 * k, cae: 0.35 }); }
    else if (m === 'papel') { soplo(d, { f: 2600 * a, f2: 1500, q: 0.9, v: v * 0.6, ata: 0.006, cae: 0.09 }); soplo(d, { t: 0.05, f: 4200, q: 1.5, v: v * 0.25, cae: 0.05 }); }
    else { soplo(d, { f: 1300 * a, f2: 700, q: 0.5, v: v * 0.55, ata: 0.018, cae: 0.10 }); soplo(d, { f: 200, f2: 110, v: v * 0.55, cae: 0.07, tipo: 'lowpass' }); soplo(d, { t: 0.05, f: 3600 * a, q: 0.8, v: v * 0.14, ata: 0.02, cae: 0.08 }); }
  }
  function trueno(k) { // primero el destello, luego el sonido: 340 m por segundo
    if (!puede() || aire < 0.15) return; const d = k.dist || 1500, t = Math.min(11, d / 340), cerca = smooth(1800, 350, d), v = clamp(1.15 - d / 7500, 0.18, 1) * (k.fuerza || 1) * 0.55, pan = Math.cos((k.ang || 0) + (N.yaw || 0)) * 0.6, p = C.createStereoPanner ? C.createStereoPanner() : gan(1); if (p.pan) p.pan.value = pan; p.connect(bE); const e = gan(0.5); p.connect(e); e.connect(eco);
    if (cerca > 0.05) { soplo(p, { t, f: 3400, f2: 500, q: 0.3, v: 0.32 * cerca, ata: 0.002, cae: 0.28 }); for (let i = 0; i < 5; i++) soplo(p, { t: t + 0.04 + Math.random() * 0.35, f: 1500 + Math.random() * 2500, f2: 300, q: 0.4, v: 0.18 * cerca * Math.random(), ata: 0.002, cae: 0.14 }); }
    const s = C.createBufferSource(); s.buffer = cinta.pardo; s.loop = true; s.playbackRate.value = 0.7 + Math.random() * 0.5; const f = nudo('lowpass', { f: lerp(130, 420, cerca), q: 0.4 }), a = gan(0), T = C.currentTime + t; a.gain.setValueAtTime(0, T); let u = T; const largo = lerp(5.5, 3.2, cerca), n = 5 + Math.floor(Math.random() * 5); for (let i = 0; i < n; i++) { const c = 1 - i / n; u += (0.05 + Math.random() * largo / n * 0.8); a.gain.linearRampToValueAtTime(v * (0.5 + 0.9 * Math.random()) * c * 1.5, u); u += 0.05 + Math.random() * largo / n * 0.6; a.gain.linearRampToValueAtTime(v * c * 0.35, u); } a.gain.linearRampToValueAtTime(0, u + 1.1); f.frequency.setValueAtTime(f.frequency.value, T); f.frequency.linearRampToValueAtTime(70, u + 1); serie(s, f, a, p); s.start(T, Math.random() * 3); s.stop(u + 1.2);
  }
  function pitido(q) {
    if (!puede()) return; const d = bE; if (q === 'escaneo') { for (let i = 0; i < 5; i++) tono(d, { t: i * 0.11, f: 880 + i * 110, f2: 980 + i * 120, v: 0.035, cae: 0.07 }); soplo(d, { f: 1200, f2: 4200, q: 6, v: 0.05, ata: 0.35, cae: 0.4 }); }
    else if (q === 'nuevo') [659, 880, 1109, 1319].forEach((f, i) => tono(d, { t: i * 0.085, f, v: 0.06, cae: 0.42, tipo: 'triangle' })); else if (q === 'ok') [740, 988].forEach((f, i) => tono(d, { t: i * 0.09, f, v: 0.05, cae: 0.2 })); else if (q === 'nada') tono(d, { f: 330, f2: 262, v: 0.08, cae: 0.16, tipo: 'triangle' }); else tono(d, { f: 1500, f2: 900, v: 0.07, cae: 0.04, tipo: 'triangle' });
  }
  /** Voz de un animal: el tono sale de su tamaño y el timbre, de su forma de vida. */
  function voz(que, e, p, dist, sal2, cam, yaw) {
    if (!puede()) return; const r = (a, b) => a + (b - a) * fract(Math.sin((e.i + 1) * 91.7 + a * 13.1 + b * 7.7) * 43758.5), dx = p.x - cam.x, dz = p.z - cam.z, l = Math.hypot(dx, dz) || 1, pan = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / l; const lejos = e.gigante || e.plan === 'mar', d = lugar(pan * Math.min(1, l / 6), lejos ? dist * 0.10 : dist * 0.7, lejos ? 0.9 : 0.35), f0 = clamp(520 / Math.pow(Math.max(0.15, e.alto), 0.85), 42, 1900) * (0.94 + 0.12 * Math.random()), w = que === 'susto' ? 1.35 : 1;
    if (e.plan === 'mar') { if (que === 'salto' || que === 'caida') { soplo(d, { cinta: 'rosa', f: 900, f2: 220, q: 0.2, tipo: 'lowpass', v: que === 'caida' ? 0.9 : 0.5, ata: 0.05, cae: 1.6 }); return; } if (que === 'soplo') { soplo(d, { f: 900, f2: 2600, q: 0.5, v: 0.5, ata: 0.15, cae: 0.9 }); return; } const n = 2 + Math.floor(Math.random() * 3); let t = 0; for (let i = 0; i < n; i++) { const a = r(90, 170) * [1, 1.5, 1.25, 2][Math.floor(Math.random() * 4)], cae = 0.9 + Math.random() * 1.3; tono(d, { t, f: a, f2: a * (Math.random() < 0.5 ? 1.7 : 0.62), v: 0.30, ata: 0.25, cae, vib: 0.02, vibf: 5 }); t += cae * 0.75; } return; }
    if (e.gigante) { const f = r(38, 58); for (const [m, v] of [[1, 0.5], [2, 0.26], [3, 0.12], [4.02, 0.05]]) tono(d, { f: f * m, f2: f * m * 0.86, tipo: 'sawtooth', v: v * 0.42, ata: 0.6, cae: 2.6, vib: 0.008, vibf: 4 }); return; }
    if (e.plan === 'aire') { const n = 1 + Math.floor(r(1, 5)), s = r(0.7, 1.7); for (let i = 0; i < n; i++) tono(d, { t: i * r(0.09, 0.2), f: f0 * s * 2.2, f2: f0 * s * (i % 2 ? 3.1 : 1.6), v: 0.10, ata: 0.012, cae: r(0.08, 0.2), fm: r(0, 0.35), fmr: r(0.5, 2) }); return; }
    if (e.plan === 'bandada') { for (let i = 0; i < 9; i++) tono(d, { t: Math.random() * 0.8, f: 2300 + Math.random() * 1500, f2: 3200 + Math.random() * 900, v: 0.02, cae: 0.05 }); return; }
    if (e.plan === 'flota') { const f = r(220, 440); for (const m of [1, 1.5, 2.01]) tono(d, { f: f * m, f2: f * m * 1.03, v: 0.05, ata: 0.5, cae: 1.8, vib: 0.006, vibf: 3 }); return; }
    if (e.reptil) { const n = 4 + Math.floor(r(2, 9)), dt = r(0.03, 0.075); for (let i = 0; i < n; i++) soplo(d, { t: i * dt, f: r(1300, 3800) * w, q: 5, v: 0.3, ata: 0.001, cae: 0.02 }); return; }
    const n = que === 'susto' ? 2 : 1 + Math.floor(Math.random() * 2), cu = r(0, 1); for (let i = 0; i < n; i++) { const t = i * 0.42, cae = que === 'susto' ? 0.28 : 0.55 + r(0, 0.5); tono(d, { t, f: f0 * w, f2: f0 * w * lerp(0.6, 1.35, cu), tipo: cu > 0.5 ? 'sawtooth' : 'square', v: 0.055, ata: 0.06, cae, fm: 0.16, fmr: r(0.4, 1), vib: 0 }); tono(d, { t, f: f0 * 2 * w, f2: f0 * 2 * lerp(0.7, 1.2, cu), v: 0.06, ata: 0.08, cae: cae * 0.8 }); soplo(d, { t, f: f0 * 3, q: 2, v: 0.03, ata: 0.05, cae }); }
  }

  /* --- lo continuo --- */
  let tO = 0, orilla = 0, motorK = 0, motorT = 0, acorde = 0; const camU = V3(); N.hueco = 0;
  function update(dt, { jugador, ec, camPos, campo, estado, pausado, clima, fauna }) {
    if (!listo || !vivo) return; if (fauna && !N.oye) { N.oye = true; fauna.oir = (q, e, p, d, s) => voz(q, e, p, d, s, camU, N.yaw); } camU.copy(camPos); N.yaw = jugador?.st?.yaw || 0; N.calla = pausado || estado === 'cargando'; for (const s of N.salidas) va(s.gain, N.calla ? 0 : 1, N.calla ? 0.12 : 0.5); if (N.calla) return;
    const t = C.currentTime, v = clima?.viento ?? 0.45, fuera = clima?.cobijo ?? 1, st = jugador?.st, alto = clamp((camPos.y - Math.max(0, campo.altura(camPos.x, camPos.z))) / 60, 0, 1), ra = 0.62 + 0.25 * Math.sin(t * 0.37) + 0.18 * Math.sin(t * 0.91 + 1) + 0.1 * Math.sin(t * 2.3), veloz = st ? clamp((st.rapidez || 0) / 26, 0, 0.6) : 0;
    const k = aire * (0.10 + 0.34 * v + alto * 0.22 + veloz * 0.3) * ra * lerp(0.25, 1, fuera); va(N.vG.gain, k * 0.62, 0.3); va(N.vF.frequency, 210 + 520 * k * lerp(0.4, 1, fuera), 0.4); va(N.sG.gain, clamp(v - 0.6, 0, 1.6) * 0.16 * ra * fuera * aire + (1 - fuera) * 0.03, 0.4); va(N.sF.frequency, 430 + 420 * ra + 120 * v, 0.5);
    const ll = clima?.lluvia || 0; va(N.lG.gain, ll * 0.085, 0.5); va(N.dG.gain, ll * 0.30, 0.5); va(N.lB.gain, ll * 0.10, 0.5); if (N.gG) va(N.gG.gain, 0.012 * smooth(0.4, 0.9, ec.dia < 0.5 ? 1 - ec.dia : 0) * (1 - ll) * fuera, 1);
    if ((tO -= dt) < 0 && campo.liquido) { tO = 0.5; let m = 1e9; for (let a = 0; a < 8; a++) for (const r of [4, 12, 26, 48]) { const h = campo.altura(camPos.x + Math.cos(a * 0.785) * r, camPos.z + Math.sin(a * 0.785) * r); if (h < 0) m = Math.min(m, r); } orilla = m > 90 ? 0 : 1 / (1 + m * m / 160); }
    const liq = campo.liquido?.tipo, ola = 0.55 + 0.45 * Math.sin(t * 0.55) * Math.sin(t * 0.21 + 1); if (liq === 'agua' || liq === 'exotico') { va(N.aG.gain, orilla * 0.34 * fuera, 0.8); va(N.aM.gain, 0.35 + 0.65 * ola, 0.5); } if (liq === 'lava') va(N.rG.gain, 0.25 + orilla * 0.9, 0.8);
    const pr = st?.propulsor || 0; va(N.pG.gain, pr * 0.15, 0.05); va(N.pF.frequency, 380 + 900 * pr, 0.08); va(N.pS.gain, pr * 0.05, 0.06); if (N.pO) va(N.pO.frequency, 52 + 26 * pr, 0.1);
    motorT += dt; if (motorT > 0.25) motorK = 0; N.mk = lerp(N.mk || 0, motorK, damp(3, dt)); va(N.mG.gain, N.mk * 0.62, 0.08); va(N.mF.frequency, 140 + 560 * N.mk, 0.1); va(N.mA.frequency, 8 + 9 * N.mk, 0.1); va(N.mS.gain, N.mk * 0.055, 0.08); N.hueco = 1 - fuera; va(N.eco.gain, lerp(0.30, 0.95, N.hueco), 0.4);
    if ((acorde -= dt) < 0) { acorde = 9 + Math.random() * 8; N.voces.forEach((m, i) => va(m.gain, Math.random() < (i === 0 ? 0.95 : 0.55) ? 0.10 + Math.random() * 0.12 : 0, 3.5)); } va(N.cG.gain, ext ? 0 : 0.058, 2); // en la nave ya suena su música
  }
  return {
    update, pisada, trueno, pitido, voz, arrancar, ponerEco, get contexto() { return C; },
    salto() { if (puede()) soplo(lugar(0, 0, 0), { f: 500, f2: 1300, q: 0.7, v: 0.10, ata: 0.05, cae: 0.18 }); },
    caida(k, m) { if (!puede()) return; pisada(m, 0, 0.9 + k); const d = lugar(0, 0, N.hueco); soplo(d, { cinta: 'rosa', f: 170, f2: 60, tipo: 'lowpass', v: 0.25 + 0.7 * k, ata: 0.004, cae: 0.16 + 0.2 * k }); },
    chapuzon() { if (!puede()) return; const d = lugar(0, 0, 0.2); soplo(d, { f: 700, f2: 2400, q: 0.3, v: 0.6, ata: 0.02, cae: 0.6 }); soplo(d, { t: 0.06, cinta: 'rosa', f: 400, f2: 120, tipo: 'lowpass', v: 0.7, ata: 0.02, cae: 0.5 }); for (let i = 0; i < 6; i++) tono(d, { t: 0.2 + Math.random() * 0.6, f: 300 + Math.random() * 500, f2: 700 + Math.random() * 700, v: 0.03, cae: 0.07 }); },
    motor(k) { motorK = clamp(k, 0, 1); motorT = 0; },
    dispose() { vivo = false; quitar(); if (!listo) { if (propio) C?.close?.(); return; } const T = C.currentTime; for (const s of N.salidas) { s.gain.cancelScheduledValues(T); s.gain.setTargetAtTime(0, T, 0.05); } setTimeout(() => { for (const f of fin) { try { f.stop?.(); } catch { /* ya parado */ } try { f.disconnect(); } catch { /* ya suelto */ } } for (const n of [bA, bE, bM, eco, N.eco, ...N.salidas]) { try { n.disconnect(); } catch { /* ya suelto */ } } if (propio) C.close?.().catch?.(() => {}); fin = []; cinta = {}; }, 350); },
  };
}

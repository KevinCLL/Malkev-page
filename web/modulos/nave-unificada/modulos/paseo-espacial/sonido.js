// sonido.js · Sonido procedural del traje (Web Audio, sin ficheros) · La Malkevnia · paseo espacial
// API (CONTRATO.md §6):
//   const audio = createAudio({ context, destination, opts })
//   audio.update(dt, { thrust, exertion, oxygen, pressure (1 aire … 0 vacío), welding, reeling, tension })
//   audio.cue('radio'|'clic'|'agarre'|'golpe'|'alarma'|'completado'|'cerrojo'|'escotilla'|'error'|'ok', { gain, fuerza })
//   audio.resume() (tras un gesto) · audio.setMuted(b) · audio.dispose()
// opts: { volumen (≤ 0,6; 0,5 por defecto), muted, musica (acordes lentos de fondo; por defecto solo si el sonido es propio: en la nave la pone audio-nave) }
// Capas continuas creadas UNA vez (respiración, ventilador, propulsores, soldadura, motor del cable, crujido del cable,
// silbido de la esclusa y ambiente con aire); en cada frame solo se modulan parámetros. Lo exterior pasa por un bus
// cuyo paso bajo y ganancia dependen de la presión: en el vacío solo se oye lo que llega a través del traje.

const NOTE = { D5: 587.33, E5: 659.25, Fs5: 739.99, A5: 880, D6: 1174.66, C5: 523.25, G4: 392, G5: 783.99, C6: 1046.5, B5: 987.77 };
const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);

function makeNoise(ac, kind, seconds = 3) {
  const n = Math.floor(ac.sampleRate * seconds), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'pink') {
      b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
      b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11; b6 = w * 0.115926;
    } else if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
    else d[i] = w * 0.5;
  }
  // fundido de los bordes para que el bucle no haga clic
  const f = Math.min(512, n >> 4);
  for (let i = 0; i < f; i++) { const k = i / f; d[i] *= k; d[n - 1 - i] *= k; }
  return buf;
}

export function createAudio({ context = null, destination = null, opts = {} } = {}) {
  let ctx = context, own = false, built = false, disposed = false;
  let muted = !!opts.muted;
  const vol = Math.min(0.6, Math.max(0, opts.volumen ?? 0.5));
  const G = {};                     // nodos del grafo
  const sources = [];               // fuentes continuas (para pararlas)
  const cache = new Map();          // último valor fijado en cada parámetro
  const st = { lastP: null, br: null, popT: 0, creakT: 0, thrOn: false, tickT: 0, reelOn: false };
  const prev = { thrust: 0, exertion: 0.2, oxygen: 1, pressure: 1, welding: 0, reeling: 0, tension: 0 };

  // ---------------------------------------------------------------- utilidades
  const now = () => ctx.currentTime;
  function target(param, key, v, tc = 0.08, eps = 0.002) {
    const old = cache.get(key);
    if (old !== undefined && Math.abs(old - v) <= eps * Math.max(1, Math.abs(v))) return;
    cache.set(key, v);
    param.setTargetAtTime(v, now(), tc);
  }
  const gainN = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const filt = (type, f, Q = 0.7, gain = 0) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = Q; if (gain) b.gain.value = gain; return b; };
  const osc = (type, f) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.start(); sources.push(o); return o; };
  const loop = (buf) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * buf.duration); sources.push(s); return s; };
  const chain = (...nodes) => { for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]); return nodes[nodes.length - 1]; };

  // ---------------------------------------------------------------- grafo
  function build() {
    if (built || !ctx) return;
    built = true;
    const out = destination || ctx.destination;
    G.white = makeNoise(ctx, 'white'); G.pink = makeNoise(ctx, 'pink'); G.brown = makeNoise(ctx, 'brown');

    // salida: master → compresor suave → destino
    G.master = gainN(0);
    G.comp = ctx.createDynamicsCompressor();
    G.comp.threshold.value = -20; G.comp.knee.value = 14; G.comp.ratio.value = 3; G.comp.attack.value = 0.012; G.comp.release.value = 0.3;
    G.post = gainN(1.9); chain(G.master, G.comp, G.post, out);

    // bus del casco: resonancia corta del casco + paso bajo
    G.suit = gainN(1);
    G.helmPk = filt('peaking', 820, 1.1, 3.5);
    G.helmLP = filt('lowpass', 6500, 0.5);
    chain(G.suit, G.helmPk, G.helmLP, G.master);
    G.helmD = ctx.createDelay(0.05); G.helmD.delayTime.value = 0.0063;
    G.helmFb = gainN(0.24); G.helmWet = gainN(0.16);
    G.helmPk.connect(G.helmD); G.helmD.connect(G.helmFb); G.helmFb.connect(G.helmD); G.helmD.connect(G.helmWet); G.helmWet.connect(G.helmLP);

    // eco suave para avisos y campanillas (la electrónica del traje)
    G.fx = gainN(1);
    G.fxD = ctx.createDelay(1); G.fxD.delayTime.value = 0.23;
    G.fxFb = gainN(0.32); G.fxLP = filt('lowpass', 2600, 0.5); G.fxWet = gainN(0.22);
    G.fx.connect(G.suit); G.fx.connect(G.fxD); chain(G.fxD, G.fxLP, G.fxFb, G.fxD); G.fxLP.connect(G.fxWet); G.fxWet.connect(G.suit);

    // radio: banda telefónica
    G.radio = gainN(1);
    chain(G.radio, filt('highpass', 380, 0.7), filt('lowpass', 3300, 0.8), G.fx);

    // bus exterior (lo que viaja por el aire): paso bajo y ganancia según la presión
    G.ext = gainN(1);
    G.extLP = filt('lowpass', 3000, 0.4);
    G.extG = gainN(1);
    chain(G.ext, G.extLP, G.extG, G.master);
    // conducción por el traje (golpes y mecanismos que se sienten aunque no haya aire)
    G.cond = gainN(1);
    chain(G.cond, filt('lowpass', 520, 0.6), G.suit);

    const nW = loop(G.white), nP = loop(G.pink), nB = loop(G.brown);

    // 1 · respiración: ruido rosa por tres formantes, envolvente programada por fases
    G.brIn = gainN(1); nP.connect(G.brIn);
    G.f1 = filt('bandpass', 650, 1.5); G.f2 = filt('bandpass', 1500, 2.2); G.f3 = filt('bandpass', 2900, 3);
    G.brMix = gainN(1); G.brEnv = gainN(0); G.brLP = filt('lowpass', 3800, 0.5);
    G.brIn.connect(G.f1); G.brIn.connect(G.f2); G.brIn.connect(G.f3);
    G.f1.connect(G.brMix); chain(G.f2, gainN(0.55), G.brMix); chain(G.f3, gainN(0.22), G.brMix);
    chain(G.brMix, G.brEnv, G.brLP, G.suit);

    // 2 · ventilador del traje: zumbido + flujo de aire con un vaivén lento
    G.fanO = osc('sawtooth', 96); G.fanO2 = osc('sine', 192.6);
    G.fanG = gainN(0.9);
    chain(G.fanO, filt('lowpass', 230, 0.6), gainN(0.016), G.fanG);
    chain(G.fanO2, gainN(0.006), G.fanG);
    chain(nP, filt('bandpass', 270, 0.7), gainN(0.05), G.fanG);
    G.fanLfo = osc('sine', 0.13); chain(G.fanLfo, gainN(0.12), G.fanG.gain);
    G.fanG.connect(G.suit);

    // 3 · propulsores: siseo apagado por el traje + retumbo grave
    G.thrBP = filt('bandpass', 800, 0.5); G.thrG = gainN(0);
    chain(nW, G.thrBP, filt('lowpass', 1500, 0.5), G.thrG, G.suit);
    G.rumG = gainN(0);
    chain(nB, filt('lowpass', 140, 0.7), G.rumG, G.suit);

    // 4 · soldadura: siseo del arco, zumbido eléctrico y chasquidos (todo por conducción, algo apagado)
    G.weldLP = filt('lowpass', 4200, 0.5); G.weldLP.connect(G.suit);
    G.weldG = gainN(0); chain(nW, filt('bandpass', 3200, 0.8), G.weldG, G.weldLP);
    G.popG = gainN(0); chain(nW, filt('highpass', 1700, 0.7), G.popG, G.weldLP);
    G.buzzO = osc('square', 100); G.buzzG = gainN(0); chain(G.buzzO, filt('bandpass', 1050, 2), G.buzzG, G.weldLP);

    // 5 · motor del carrete del cable: gemido con tono según la velocidad + dientes de engranaje
    G.reelO = osc('sawtooth', 150); G.reelO2 = osc('triangle', 226);
    G.reelBP = filt('bandpass', 420, 3); G.reelG = gainN(0);
    G.reelO.connect(G.reelBP); chain(G.reelO2, gainN(0.45), G.reelBP);
    chain(G.reelBP, filt('lowpass', 2400, 0.5), G.reelG, G.suit);
    G.gearAM = gainN(0); G.gearLfo = osc('square', 30); chain(G.gearLfo, gainN(0.5), G.gearAM.gain);
    G.gearG = gainN(0); chain(nW, filt('bandpass', 1400, 4), G.gearAM, G.gearG, G.suit);

    // 6 · crujido del cable con la tensión (fricción a tirones por un resonador)
    G.crO = osc('sawtooth', 30); G.crBP = filt('bandpass', 500, 7); G.crG = gainN(0);
    chain(G.crO, G.crBP, G.crG, filt('lowpass', 1600, 0.5), G.suit);
    G.thrumO = osc('sine', 56); G.thrumG = gainN(0); chain(G.thrumO, G.thrumG, G.suit);

    // 7 · silbido del aire en la esclusa (exterior)
    G.hissG = gainN(0); chain(nW, filt('highpass', 520, 0.7), filt('bandpass', 2600, 0.55), G.hissG, G.ext);
    G.rushG = gainN(0); chain(nP, filt('lowpass', 620, 0.6), G.rushG, G.ext);

    // 8 · ambiente con aire: tono de sala, ventilación y red eléctrica (desaparece en el vacío)
    G.ambG = gainN(1); G.ambG.connect(G.ext);
    chain(nB, filt('lowpass', 300, 0.6), gainN(0.05), G.ambG);
    chain(nP, filt('bandpass', 420, 0.5), gainN(0.025), G.ambG);
    G.humO = osc('sine', 50); G.humO2 = osc('sine', 100.4);
    chain(G.humO, gainN(0.010), G.ambG); chain(G.humO2, gainN(0.005), G.ambG);

    if (opts.musica ?? own) musica();
    G.master.gain.setTargetAtTime(muted ? 0 : vol, now(), 0.6);
    applyPressure(prev.pressure, true);
  }

  // ---------------------------------------------------------------- música: acordes que respiran y alguna campana lejana, con mucha sala
  const ACORDES = [[73.42, 110, 185, 277.18, 329.63], [61.74, 92.5, 146.83, 220, 329.63], [49, 73.42, 123.47, 185, 277.18], [55, 82.41, 123.47, 185, 293.66]];   // re maj9 · si m11 · sol maj7 · la 6sus
  const CAMPANAS = [587.33, 659.25, 739.99, 880, 1108.73, 1174.66];
  function musica() {
    const sr = ctx.sampleRate, n = Math.floor(sr * 4.5), ir = ctx.createBuffer(2, n, sr);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < n; i++) { const u = i / n, a = 0.55 * Math.exp(-u * 3.2) + 0.03; y += ((Math.random() * 2 - 1) - y) * a; d[i] = y * Math.exp(-u * 5.2) * Math.min(1, i / (sr * 0.02)); } }
    G.sala = ctx.createConvolver(); G.sala.buffer = ir; G.mus = gainN(0); G.musLP = filt('lowpass', 1500, 0.4);
    G.musLP.connect(G.sala); chain(G.musLP, gainN(0.35), G.mus); G.sala.connect(G.mus); G.mus.connect(G.master);
    G.mus.gain.setTargetAtTime(0.62, now(), 3); st.mus = { t: now() + 0.5, k: 0, camp: now() + 14 };
  }
  function tocar() {
    const m = st.mus, t = now(); if (!m) return;
    if (t > m.t - 1) {
      const t0 = Math.max(t, m.t), dur = 17; m.t = t0 + dur - 5;
      ACORDES[m.k++ % ACORDES.length].forEach((f, i) => { for (const [tipo, des, g] of [['sine', -3, 0.030], ['triangle', 4, 0.011]]) {
        const o = ctx.createOscillator(), e = ctx.createGain(), pk = g * (i === 0 ? 1.25 : 1) * (0.85 + Math.random() * 0.3); o.type = tipo; o.frequency.value = f; o.detune.value = des + Math.random() * 2;
        e.gain.setValueAtTime(0.0001, t0); e.gain.linearRampToValueAtTime(pk, t0 + 5 + i * 0.5); e.gain.setValueAtTime(pk, t0 + dur - 6); e.gain.linearRampToValueAtTime(0.0001, t0 + dur);
        o.connect(e); e.connect(G.musLP); o.start(t0); o.stop(t0 + dur + 0.1); o.onended = () => { o.disconnect(); e.disconnect(); };
      } });
    }
    if (t > m.camp) { m.camp = t + 7 + Math.random() * 11; const f = CAMPANAS[Math.floor(Math.random() * CAMPANAS.length)]; tone(f, t + 0.02, 3.4, { gain: 0.012, attack: 0.02, dest: G.musLP }); tone(f * 2.001, t + 0.02, 1.8, { gain: 0.003, attack: 0.02, dest: G.musLP }); }
  }

  function applyPressure(p, instant) {
    const lp = 140 + 2900 * Math.pow(p, 1.5), g = Math.pow(p, 0.8);
    if (instant) { G.extLP.frequency.value = lp; G.extG.gain.value = g; cache.set('extLP', lp); cache.set('extG', g); return; }
    target(G.extLP.frequency, 'extLP', lp, 0.25, 0.01);
    target(G.extG.gain, 'extG', g, 0.25, 0.005);
  }

  // respiración: programa la siguiente fase cuando termina la actual
  function breathe(exertion, oxygen) {
    const t = now();
    if (st.br && t < st.br.end - 0.04) return;
    const e = clamp01(exertion), fast = (1 + 1.25 * e) * (oxygen < 0.15 ? 1.22 : 1);
    const peak = (0.05 + 0.09 * e) * (oxygen < 0.15 ? 0.9 : 1);
    const t0 = Math.max(t, st.br ? st.br.end : t);
    const ph = st.br ? st.br.next : 'in';
    const env = G.brEnv.gain, f1 = G.f1.frequency, f2 = G.f2.frequency;
    let d, next;
    env.cancelScheduledValues(t0); f1.cancelScheduledValues(t0); f2.cancelScheduledValues(t0);
    if (ph === 'in') {
      d = (1.45 + Math.random() * 0.25) / fast; next = 'pin';
      env.setValueAtTime(0.0001, t0); env.linearRampToValueAtTime(peak, t0 + d * 0.32); env.linearRampToValueAtTime(peak * 0.78, t0 + d * 0.78); env.linearRampToValueAtTime(0.0001, t0 + d);
      f1.setValueAtTime(620, t0); f1.linearRampToValueAtTime(860, t0 + d * 0.6); f2.setValueAtTime(1550, t0); f2.linearRampToValueAtTime(1900, t0 + d * 0.6);
    } else if (ph === 'out') {
      d = (1.9 + Math.random() * 0.4) / fast; next = 'pout';
      const pk = peak * 0.72;
      env.setValueAtTime(0.0001, t0); env.linearRampToValueAtTime(pk, t0 + d * 0.18); env.linearRampToValueAtTime(pk * 0.55, t0 + d * 0.65); env.linearRampToValueAtTime(0.0001, t0 + d);
      f1.setValueAtTime(560, t0); f1.linearRampToValueAtTime(470, t0 + d); f2.setValueAtTime(1300, t0); f2.linearRampToValueAtTime(1100, t0 + d);
    } else {
      d = (ph === 'pin' ? 0.32 : 0.95 + Math.random() * 0.5) / (fast * (ph === 'pout' ? 1 + e : 1)); next = ph === 'pin' ? 'out' : 'in';
      env.setValueAtTime(0.0001, t0);
    }
    st.br = { end: t0 + d, next };
  }

  // ---------------------------------------------------------------- update
  function update(dt = 0, d = {}) {
    if (disposed) return;
    const thr = d.thrust == null ? prev.thrust : typeof d.thrust === 'number' ? Math.abs(d.thrust) : Math.min(1, Math.hypot(d.thrust.x || 0, d.thrust.y || 0, d.thrust.z || 0));
    const exertion = clamp01(d.exertion ?? prev.exertion), oxygen = clamp01(d.oxygen ?? prev.oxygen), pressure = clamp01(d.pressure ?? prev.pressure);
    const welding = clamp01(+(d.welding ?? prev.welding) || 0), reeling = clamp01(+(d.reeling ?? prev.reeling) || 0), tension = clamp01(d.tension ?? prev.tension);
    Object.assign(prev, { thrust: thr, exertion, oxygen, pressure, welding, reeling, tension });
    if (!built || !ctx || ctx.state === 'closed') return;
    const t = now();
    dt = Math.max(1e-3, Math.min(0.1, dt || 1 / 60));

    breathe(exertion, oxygen); tocar();
    target(G.fanO.frequency, 'fanF', 96 + 12 * exertion, 1.5, 0.01);

    // propulsores
    target(G.thrG.gain, 'thrG', 0.11 * thr, 0.06, 0.01);
    target(G.rumG.gain, 'rumG', 0.16 * thr, 0.08, 0.01);
    target(G.thrBP.frequency, 'thrF', 650 + 550 * thr, 0.1, 0.02);
    const on = thr > 0.12;
    if (on && !st.thrOn && t - st.tickT > 0.22) { st.tickT = t; cue('clic', { gain: 0.35 }); }
    st.thrOn = on;

    // soldadura
    if (welding > 0.01) {
      G.weldG.gain.setTargetAtTime(0.03 * welding * (0.65 + Math.random() * 0.7), t, 0.02);
      target(G.buzzG.gain, 'buzzG', 0.012 * welding, 0.05, 0.02);
      const n = Math.random() < 20 * welding * dt ? 1 + (Math.random() < 0.3 ? 1 : 0) : 0;
      for (let i = 0; i < n; i++) {
        const tp = Math.max(t + Math.random() * dt, st.popT + 0.012);
        st.popT = tp + 0.03;
        const pk = (0.06 + Math.random() * 0.16) * welding;
        G.popG.gain.setValueAtTime(0, tp); G.popG.gain.linearRampToValueAtTime(pk, tp + 0.002); G.popG.gain.setTargetAtTime(0, tp + 0.003, 0.01);
      }
      cache.delete('weldG0');
    } else if (!cache.has('weldG0')) { cache.set('weldG0', 1); G.weldG.gain.setTargetAtTime(0, t, 0.05); target(G.buzzG.gain, 'buzzG', 0, 0.05); }

    // carrete del cable (sube de vueltas y se apaga deslizando)
    target(G.reelO.frequency, 'reelF', 150 + 230 * reeling, 0.28, 0.01);
    target(G.reelO2.frequency, 'reelF2', (150 + 230 * reeling) * 1.5 + 3, 0.28, 0.01);
    target(G.reelBP.frequency, 'reelBP', 380 + 520 * reeling, 0.28, 0.01);
    target(G.reelG.gain, 'reelG', 0.028 * reeling, 0.12, 0.02);
    target(G.gearG.gain, 'gearG', 0.05 * reeling, 0.12, 0.02);
    target(G.gearLfo.frequency, 'gearF', 18 + 26 * reeling, 0.28, 0.02);

    // crujidos del cable con la tensión
    if (tension > 0.55 && t > st.creakT && Math.random() < (tension - 0.55) * 5 * dt) {
      const dur = 0.18 + Math.random() * 0.3, f0 = 20 + Math.random() * 22, pk = 0.035 + 0.07 * tension;
      const o = G.crO.frequency, b = G.crBP.frequency, g = G.crG.gain;
      o.cancelScheduledValues(t); b.cancelScheduledValues(t); g.cancelScheduledValues(t);
      o.setValueAtTime(f0, t); o.linearRampToValueAtTime(f0 * (1.4 + Math.random() * 0.6), t + dur);
      b.setValueAtTime(360 + Math.random() * 420, t);
      g.setValueAtTime(0, t); g.linearRampToValueAtTime(pk, t + 0.035); g.linearRampToValueAtTime(pk * 0.55, t + dur * 0.7); g.linearRampToValueAtTime(0, t + dur);
      st.creakT = t + dur + 0.12 + Math.random() * 0.4;
    }
    target(G.thrumG.gain, 'thrumG', tension > 0.88 ? 0.03 * (tension - 0.88) / 0.12 : 0, 0.2, 0.02);

    // aire: silbido según lo rápido que cambia la presión, y bus exterior según la presión
    if (st.lastP == null) st.lastP = pressure;
    const rate = Math.abs(pressure - st.lastP) / dt; st.lastP = pressure;
    const flow = clamp01(rate * 9);
    target(G.hissG.gain, 'hissG', 0.12 * flow, 0.3, 0.01);
    target(G.rushG.gain, 'rushG', 0.10 * flow, 0.3, 0.01);
    applyPressure(pressure, false);
  }

  // ---------------------------------------------------------------- avisos puntuales (nodos efímeros)
  function tone(f, t, dur, { type = 'sine', gain = 0.05, attack = 0.005, dest = G.fx, glide = null, curve = 'exp' } = {}) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur * 0.9);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack);
    if (curve === 'exp') g.gain.exponentialRampToValueAtTime(0.0001, t + dur); else g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + dur + 0.05);
    o.onended = () => { o.disconnect(); g.disconnect(); };
  }
  function burst(t, dur, { type = 'bandpass', f = 1000, Q = 0.8, gain = 0.05, attack = 0.003, dest = G.suit, buf = G.white } = {}) {
    const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = buf; b.type = type; b.frequency.value = f; b.Q.value = Q;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(b); b.connect(g); g.connect(dest); s.start(t, Math.random() * (buf.duration - dur - 0.1)); s.stop(t + dur + 0.05);
    s.onended = () => { s.disconnect(); b.disconnect(); g.disconnect(); };
  }
  function clunk(t, k = 1) {
    // golpe metálico: cuerpo grave + transitorio + anillo inarmónico, por el aire y por conducción
    for (const [dest, m] of [[G.ext, 1], [G.cond, 0.6]]) {
      tone(95, t, 0.24, { gain: 0.2 * k * m, glide: 46, dest });
      burst(t, 0.06, { f: 1700, Q: 2.4, gain: 0.1 * k * m, dest });
      tone(413, t + 0.004, 0.32, { gain: 0.022 * k * m, dest });
      tone(1187, t + 0.004, 0.2, { gain: 0.012 * k * m, dest });
    }
  }
  const CUES = {
    radio(t, k) {
      tone(1320, t, 0.06, { gain: 0.05 * k, dest: G.radio, curve: 'lin' });
      tone(1760, t + 0.075, 0.075, { gain: 0.05 * k, dest: G.radio, curve: 'lin' });
      burst(t + 0.02, 0.24, { f: 2400, Q: 0.7, gain: 0.03 * k, dest: G.radio, attack: 0.01 });
      burst(t + 0.3, 0.06, { f: 1800, Q: 0.9, gain: 0.018 * k, dest: G.radio });
    },
    clic(t, k) { burst(t, 0.014, { type: 'highpass', f: 3000, gain: 0.05 * k }); tone(2400, t, 0.025, { gain: 0.02 * k, dest: G.suit }); },
    agarre(t, k) {
      burst(t, 0.16, { type: 'lowpass', f: 700, Q: 0.6, gain: 0.13 * k, buf: G.pink, attack: 0.012 });
      tone(150, t, 0.11, { gain: 0.09 * k, glide: 92, dest: G.suit });
      burst(t + 0.05, 0.05, { f: 2200, Q: 3, gain: 0.015 * k });
    },
    golpe(t, k) {
      tone(76, t, 0.38, { gain: 0.24 * k, glide: 42, dest: G.suit });
      burst(t, 0.2, { type: 'lowpass', f: 280, Q: 0.7, gain: 0.16 * k, buf: G.brown });
      tone(310, t + 0.003, 0.45, { gain: 0.018 * k, dest: G.cond }); tone(777, t + 0.003, 0.3, { gain: 0.01 * k, dest: G.cond });
    },
    alarma(t, k) {
      for (const [f, dt] of [[NOTE.A5, 0], [NOTE.E5, 0.34]]) {
        tone(f, t + dt, 1.0, { gain: 0.055 * k, attack: 0.01 });
        tone(f * 2, t + dt, 0.6, { gain: 0.012 * k, attack: 0.01 });
        tone(f * 3.01, t + dt, 0.3, { gain: 0.004 * k, attack: 0.01 });
      }
    },
    completado(t, k) {
      [NOTE.D5, NOTE.Fs5, NOTE.A5, NOTE.D6].forEach((f, i) => {
        const tt = t + i * 0.085, len = i === 3 ? 1.5 : 0.9;
        tone(f, tt, len, { gain: 0.045 * k, attack: 0.006 });
        tone(f * 2.76, tt, len * 0.4, { gain: 0.006 * k, attack: 0.004 });
        tone(f, tt, len * 0.6, { type: 'triangle', gain: 0.012 * k, attack: 0.01 });
      });
    },
    cerrojo(t, k) { clunk(t, k); },
    escotilla(t, k) {
      const o = ctx.createOscillator(), b = ctx.createBiquadFilter(), g = ctx.createGain(), w = ctx.createOscillator(), wg = ctx.createGain(), mix = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(118, t); o.frequency.linearRampToValueAtTime(212, t + 1.1); o.frequency.linearRampToValueAtTime(180, t + 1.4);
      b.type = 'bandpass'; b.frequency.value = 820; b.Q.value = 1.4;
      w.frequency.value = 7; wg.gain.value = 0.25; w.connect(wg); wg.connect(mix.gain); mix.gain.value = 1;
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.045 * k, t + 0.18); g.gain.setValueAtTime(0.045 * k, t + 1.2); g.gain.linearRampToValueAtTime(0.0001, t + 1.45);
      o.connect(b); b.connect(mix); mix.connect(g); g.connect(G.ext); g.connect(G.cond);
      o.start(t); w.start(t); o.stop(t + 1.5); w.stop(t + 1.5);
      o.onended = () => { [o, b, g, w, wg, mix].forEach(n => n.disconnect()); };
      clunk(t + 1.45, k);
    },
    error(t, k) { tone(NOTE.C5, t, 0.16, { type: 'triangle', gain: 0.05 * k }); tone(NOTE.G4, t + 0.15, 0.26, { type: 'triangle', gain: 0.05 * k }); },
    ok(t, k) { tone(NOTE.G5, t, 0.1, { gain: 0.04 * k }); tone(NOTE.C6, t + 0.085, 0.22, { gain: 0.04 * k }); },
  };

  function cue(name, o = {}) {
    if (disposed || !built || !ctx || ctx.state === 'closed') return;
    const f = CUES[name]; if (!f) return;
    const k = Math.max(0, Math.min(2, (o.gain ?? 1) * (name === 'golpe' && o.fuerza != null ? 0.35 + 0.65 * clamp01(o.fuerza) : 1)));
    try { f(now() + 0.01, k); } catch (e) { /* un aviso no debe romper el bucle */ }
  }

  async function resume() {
    if (disposed) return;
    if (!ctx) {
      const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
      if (!AC) return;
      ctx = new AC({ latencyHint: 'interactive' }); own = true;
    }
    build();
    if (ctx.state === 'suspended') { try { await ctx.resume(); } catch (e) { /* sin gesto todavía */ } }
  }

  function setMuted(b) {
    muted = !!b;
    if (built) { G.master.gain.cancelScheduledValues(now()); G.master.gain.setTargetAtTime(muted ? 0 : vol, now(), 0.15); }
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (built) {
      const t = now();
      try { G.master.gain.cancelScheduledValues(t); G.master.gain.setTargetAtTime(0, t, 0.03); } catch (e) { /* */ }
      for (const s of sources) { try { s.stop(t + 0.15); } catch (e) { /* */ } }
      setTimeout(() => {
        for (const s of sources) { try { s.disconnect(); } catch (e) { /* */ } }
        for (const n of Object.values(G)) { if (n && typeof n.disconnect === 'function') { try { n.disconnect(); } catch (e) { /* */ } } }
        sources.length = 0; cache.clear();
        if (own && ctx && ctx.state !== 'closed') ctx.close().catch(() => {});
      }, 200);
    } else if (own && ctx && ctx.state !== 'closed') ctx.close().catch(() => {});
  }

  if (ctx) build();

  return {
    update, cue, resume, setMuted, dispose,
    get muted() { return muted; },
    get context() { return ctx; },
  };
}

export default createAudio;

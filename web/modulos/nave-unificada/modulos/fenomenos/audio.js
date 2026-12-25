// audio.js · efectos de sonido procedurales de los fenómenos (Web Audio, sin ficheros)
// crearAudio({ context, destino, volumen }) — en la nave unificada pasa M.audio.context() y M.audio.bus('efectos').
// Sonidos puntuales: impacto, roce, rayo, descarga, pulso, rugido, llamarada, alarma, baliza, crujido, cometa.
// Sonidos sostenidos (se mantienen mientras se llamen en cada fotograma; nivel 0 los apaga): viento, zumbido, geiger, plasma, hielo.

export const SOSTENIDOS = new Set(['viento', 'zumbido', 'geiger', 'plasma', 'hielo']);

export function crearAudio(o = {}) {
  const AC = window.AudioContext || window.webkitAudioContext;
  const propio = !o.context;
  const ac = o.context || new AC();
  const master = ac.createGain(); master.gain.value = o.volumen ?? 0.8;
  let salida = master;
  if (propio || !o.destino) {
    const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.25;
    master.connect(comp); comp.connect(o.destino || ac.destination);
  } else master.connect(o.destino);
  let silenciado = false;

  // buffers de ruido
  const len = Math.floor(ac.sampleRate * 2.5);
  const blanco = ac.createBuffer(1, len, ac.sampleRate), marron = ac.createBuffer(1, len, ac.sampleRate), rosa = ac.createBuffer(1, len, ac.sampleRate);
  { const w = blanco.getChannelData(0), b = marron.getChannelData(0), p = rosa.getChannelData(0); let last = 0; let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) { const x = Math.random() * 2 - 1; w[i] = x; last = (last + 0.02 * x) / 1.02; b[i] = last * 3.5;
      b0 = 0.99886 * b0 + x * 0.0555179; b1 = 0.99332 * b1 + x * 0.0750759; b2 = 0.969 * b2 + x * 0.153852; b3 = 0.8665 * b3 + x * 0.3104856; b4 = 0.55 * b4 + x * 0.5329522; b5 = -0.7616 * b5 - x * 0.016898;
      p[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + x * 0.5362) * 0.11; b6 = x * 0.115926; } }

  const T = () => ac.currentTime;
  function panner(p = 0) { if (ac.createStereoPanner) { const s = ac.createStereoPanner(); s.pan.value = Math.max(-1, Math.min(1, p)); s.connect(master); return s; } return master; }
  function ruido(buf = blanco, t0 = T(), dur = 1, dest, rate = 1) { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.connect(dest); s.start(t0, Math.random() * 2); s.stop(t0 + dur + 0.05); return s; }
  function env(g, t0, ataque, pico, caida) { g.gain.cancelScheduledValues(t0); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(pico, t0 + ataque); g.gain.exponentialRampToValueAtTime(0.0001, t0 + ataque + caida); }
  function osc(tipo, f, t0, dur, dest) { const x = ac.createOscillator(); x.type = tipo; x.frequency.setValueAtTime(f, t0); x.connect(dest); x.start(t0); x.stop(t0 + dur + 0.05); return x; }
  function filtro(tipo, f, q = 1, dest) { const x = ac.createBiquadFilter(); x.type = tipo; x.frequency.value = f; x.Q.value = q; x.connect(dest); return x; }
  function gan(dest, v = 0) { const g = ac.createGain(); g.gain.value = v; g.connect(dest); return g; }

  /** Un cristal de hielo: parcial agudo con su quinta desafinada y caída larga. */
  function cristal(t, pico, base = 2600) {
    const f = base * Math.pow(2, Math.floor(Math.random() * 6) / 6 + (Math.random() - 0.5) * 0.02), d = 0.35 + Math.random() * 0.7, g = gan(panner(Math.random() * 1.8 - 0.9));
    env(g, t, 0.002, pico, d); osc('sine', f, t, d, g); const g2 = gan(g, 0.35); osc('sine', f * 1.513, t, d * 0.6, g2);
  }

  let ultimoImpacto = 0, impactosSeg = 0;
  const PUNTUALES = {
    impacto({ intensidad = 0.5, material = 'roca', pan = 0 }) {
      const t = T(); if (t - ultimoImpacto < 1) { if (++impactosSeg > 10) return; } else { impactosSeg = 0; ultimoImpacto = t; }
      const I = Math.max(0.05, Math.min(1, intensidad)); const out = panner(pan * 0.8);
      // golpe grave
      const g1 = gan(out); env(g1, t, 0.004, 0.55 * I, 0.25 + I * 0.5);
      const o1 = osc('sine', 95 + I * 40, t, 0.9, g1); o1.frequency.exponentialRampToValueAtTime(32, t + 0.35 + I * 0.3);
      // cuerpo de ruido
      const g2 = gan(out); env(g2, t, 0.002, 0.45 * I, 0.12 + I * 0.25);
      const f2 = filtro('lowpass', material === 'metal' ? 4200 : material === 'hielo' ? 6000 : 1600, 0.7, g2); f2.frequency.exponentialRampToValueAtTime(300, t + 0.3);
      ruido(material === 'roca' ? marron : blanco, t, 0.6, f2, material === 'roca' ? 0.7 : 1);
      if (material === 'metal' || material === 'hielo' || material === 'electrico') {
        const base = material === 'hielo' ? 1900 : material === 'electrico' ? 1400 : 420 + Math.random() * 160;
        [1, 2.76, 5.4, 8.93].forEach((r, k) => { const g = gan(out); env(g, t, 0.002, (0.16 / (k + 1)) * I, 0.6 + I * 0.9 - k * 0.1); osc('sine', base * r * (1 + (Math.random() - 0.5) * 0.02), t, 1.8, g); });
      }
      if (material === 'electrico') { const g = gan(out); env(g, t, 0.003, 0.2 * I, 0.35); const f = filtro('bandpass', 2400, 0.8, g); const o = osc('square', 60, t, 0.5, f); o.frequency.linearRampToValueAtTime(30, t + 0.4); }
    },
    roce({ intensidad = 0.5, pan = 0 }) {
      const t = T(), I = Math.min(1, intensidad), d = 0.7 + I * 0.6; const s = ac.createStereoPanner ? ac.createStereoPanner() : null; const g = gan(s || master);
      if (s) { s.connect(master); s.pan.setValueAtTime(-pan, t); s.pan.linearRampToValueAtTime(pan, t + d); }
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.32 * I, t + d * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      const f = filtro('bandpass', 300, 1.6, g); f.frequency.setValueAtTime(260, t); f.frequency.exponentialRampToValueAtTime(1800 + I * 1400, t + d * 0.45); f.frequency.exponentialRampToValueAtTime(220, t + d);
      ruido(rosa, t, d, f);
    },
    rayo({ intensidad = 0.7, distancia = 0.3, pan = 0 }) {
      const t = T(), I = Math.min(1, intensidad), dist = Math.max(0, Math.min(1, distancia)); const out = panner(pan * 0.7);
      const tc = t + dist * 0.9;
      // chasquido (cerca)
      if (dist < 0.75) { const g = gan(out); env(g, tc, 0.001, 0.5 * I * (1 - dist), 0.18); const f = filtro('highpass', 1800, 0.7, g); ruido(blanco, tc, 0.3, f);
        for (let k = 0; k < 9; k++) { const tk = tc + 0.02 + Math.random() * 0.25; const gk = gan(out); env(gk, tk, 0.001, 0.25 * I * (1 - dist), 0.03); ruido(blanco, tk, 0.06, filtro('bandpass', 2500 + Math.random() * 3000, 2, gk)); } }
      // trueno grave
      const g2 = gan(out); g2.gain.setValueAtTime(0.0001, tc); g2.gain.linearRampToValueAtTime(0.5 * I, tc + 0.08 + dist * 0.3); g2.gain.exponentialRampToValueAtTime(0.0001, tc + 2.2 + dist * 1.5);
      const f2 = filtro('lowpass', 420 - dist * 250, 0.8, g2); f2.frequency.exponentialRampToValueAtTime(80, tc + 2.4); ruido(marron, tc, 3.8, f2, 0.6);
    },
    descarga({ intensidad = 0.8, pan = 0 }) {
      const t = T(), I = Math.min(1, intensidad); const out = panner(pan * 0.5);
      const g = gan(out); env(g, t, 0.002, 0.42 * I, 0.7); const f = filtro('bandpass', 900, 0.6, g); f.frequency.exponentialRampToValueAtTime(140, t + 0.7);
      const o = osc('sawtooth', 120, t, 0.8, f); o.frequency.exponentialRampToValueAtTime(35, t + 0.75);
      const o2 = osc('square', 183, t, 0.6, f); o2.frequency.exponentialRampToValueAtTime(41, t + 0.55);
      const g2 = gan(out); env(g2, t, 0.001, 0.5 * I, 0.22); ruido(blanco, t, 0.3, filtro('highpass', 2500, 0.7, g2));
      PUNTUALES.rayo({ intensidad: I * 0.7, distancia: 0.05, pan });
    },
    pulso({ intensidad = 0.6 }) {
      const t = T(), I = Math.min(1, intensidad);
      const g = gan(master); env(g, t, 0.003, 0.38 * I, 0.35); const o = osc('sine', 72, t, 0.5, g); o.frequency.exponentialRampToValueAtTime(38, t + 0.3);
      const g2 = gan(master); env(g2, t, 0.001, 0.07 * I, 0.06); osc('sine', 2637, t, 0.1, g2);
      const g3 = gan(master); env(g3, t, 0.01, 0.12 * I, 0.25); const f = filtro('bandpass', 1200, 3, g3); f.frequency.exponentialRampToValueAtTime(350, t + 0.25); ruido(rosa, t, 0.35, f);
    },
    rugido({ intensidad = 0.8, duracion = 4 }) {
      const t = T(), I = Math.min(1, intensidad), d = duracion;
      const g = gan(master); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5 * I, t + d * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      const f = filtro('lowpass', 200, 1.1, g); f.frequency.linearRampToValueAtTime(900 + I * 1200, t + d * 0.35); f.frequency.exponentialRampToValueAtTime(160, t + d);
      ruido(marron, t, d, f, 0.8); ruido(rosa, t, d, filtro('bandpass', 500, 0.5, g));
    },
    llamarada({ intensidad = 0.7 }) {
      const t = T(), I = Math.min(1, intensidad);
      const g = gan(master); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.28 * I, t + 1.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 4.5);
      const f = filtro('lowpass', 120, 2, g); f.frequency.exponentialRampToValueAtTime(420, t + 1.5); f.frequency.exponentialRampToValueAtTime(90, t + 4.5);
      ruido(marron, t, 4.6, f, 0.5); const o = osc('sine', 41, t, 4.6, g); o.frequency.linearRampToValueAtTime(55, t + 1.5);
    },
    alarma({ nivel = 'precaucion' }) {
      const t = T(); const notas = nivel === 'peligro' ? [880, 660, 880, 660] : nivel === 'precaucion' ? [740, 988] : [988];
      const paso = nivel === 'peligro' ? 0.16 : 0.2;
      notas.forEach((f, k) => { const g = gan(master); env(g, t + k * paso, 0.012, nivel === 'peligro' ? 0.09 : 0.07, 0.28); osc('triangle', f, t + k * paso, 0.4, g); const g2 = gan(master); env(g2, t + k * paso, 0.012, 0.025, 0.4); osc('sine', f * 2, t + k * paso, 0.5, g2); });
    },
    baliza() {
      const t = T(); [0, 0.38].forEach((d, k) => { const g = gan(master); env(g, t + d, 0.004, 0.12 / (k + 1), 0.9); osc('sine', 1318.5, t + d, 1.0, g); });
    },
    crujido({ intensidad = 0.5, pan = 0 }) {
      const t = T(), I = Math.min(1, intensidad), d = 0.8 + Math.random() * 0.9; const out = panner(pan);
      const g = gan(out); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5 * I, t + 0.15); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      const f = filtro('bandpass', 700, 9, g); const o = osc('sawtooth', 48 + Math.random() * 20, t, d, f);
      for (let k = 0; k < 6; k++) o.frequency.linearRampToValueAtTime(40 + Math.random() * 45, t + (k + 1) * d / 6);
      f.frequency.linearRampToValueAtTime(400 + Math.random() * 900, t + d);
    },
    cometa({ intensidad = 0.5 }) {   // racimo de cristales que cae en cascada
      const t = T(), I = Math.min(1, intensidad);
      for (let k = 0; k < 14; k++) cristal(t + Math.pow(Math.random(), 0.7) * 1.6, 0.04 * I, 3000 - k * 90);
    },
  };

  /* --- voces sostenidas */
  const VOLUMEN = { geiger: 1, zumbido: 0.24, plasma: 0.32, viento: 0.55, hielo: 0.3 };
  const voces = new Map(); // clave → { nombre, g, nodos, nivel, objetivo, visto, extra }
  function crearVoz(nombre) {
    const g = gan(master, 0); const v = { nombre, g, nodos: [], nivel: 0, objetivo: 0, visto: T(), tGeiger: 0 };
    if (nombre === 'viento') {
      const f = filtro('bandpass', 420, 0.7, g); const f2 = filtro('lowpass', 1400, 0.5, g);
      const s = ac.createBufferSource(); s.buffer = rosa; s.loop = true; s.connect(f); s.start();
      const s2 = ac.createBufferSource(); s2.buffer = marron; s2.loop = true; s2.connect(f2); s2.start(0, 1.1);
      const lfo = ac.createOscillator(); lfo.frequency.value = 0.07; const lg = ac.createGain(); lg.gain.value = 260; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
      v.nodos.push(s, s2, lfo); v.filtro = f;
    } else if (nombre === 'zumbido') {
      const gt = gan(g, 1), f = filtro('lowpass', 600, 2, gt);   // el trémolo multiplica: va en su propia ganancia, antes del nivel
      const o1 = ac.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 55; o1.connect(f); o1.start();
      const o2 = ac.createOscillator(); o2.type = 'sawtooth'; o2.frequency.value = 110.7; const g2 = gan(f, 0.5); o2.connect(g2); o2.start();
      const trem = ac.createOscillator(); trem.frequency.value = 7.3; const tg = ac.createGain(); tg.gain.value = 0.35; trem.connect(tg); tg.connect(gt.gain); trem.start();
      const s = ac.createBufferSource(); s.buffer = blanco; s.loop = true; const fs = filtro('bandpass', 3200, 1.5, gt); const gs = ac.createGain(); gs.gain.value = 0.25; s.connect(gs); gs.connect(fs); s.start();
      v.nodos.push(o1, o2, trem, s);
    } else if (nombre === 'plasma') {
      const f = filtro('bandpass', 260, 1.2, g); const s = ac.createBufferSource(); s.buffer = marron; s.loop = true; s.connect(f); s.start();
      const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = 46; const go = gan(g, 0.6); o.connect(go); o.start();
      const lfo = ac.createOscillator(); lfo.frequency.value = 0.4; const lg = ac.createGain(); lg.gain.value = 120; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
      v.nodos.push(s, o, lfo);
    } else if (nombre === 'geiger') {
      v.salida = g; // los clics se programan en update
    } else if (nombre === 'hielo') {   // siseo fino de polvo; los cristales se programan en update
      const s = ac.createBufferSource(); s.buffer = rosa; s.loop = true; const f = filtro('bandpass', 3600, 0.8, g); const gs = gan(f, 0.55); s.connect(gs); s.start();
      const lfo = ac.createOscillator(); lfo.frequency.value = 0.31; const lg = ac.createGain(); lg.gain.value = 1100; lfo.connect(lg); lg.connect(f.frequency); lfo.start();
      v.nodos.push(s, lfo);
    }
    return v;
  }
  function sostener(nombre, p = {}) {
    const k = nombre + ':' + (p.clave ?? '');
    let v = voces.get(k);
    const nivel = Math.max(0, Math.min(1, p.nivel ?? p.intensidad ?? 0.5));
    if (!v) { if (nivel <= 0.001) return; v = crearVoz(nombre); voces.set(k, v); }
    v.objetivo = nivel; v.visto = T();
    if (p.tono != null && v.filtro) v.filtro.frequency.setTargetAtTime(200 + p.tono * 900, T(), 0.5);
  }
  function update(dt) {
    const t = T();
    for (const [k, v] of voces) {
      if (t - v.visto > 1.2) v.objetivo = 0;
      v.nivel += (v.objetivo - v.nivel) * (1 - Math.exp(-dt * 2.5));
      const vol = VOLUMEN[v.nombre] ?? 0.3;
      v.g.gain.setTargetAtTime(v.nivel * vol, t, 0.08);
      if (v.nombre === 'geiger' && v.nivel > 0.01) {
        v.tGeiger -= dt;
        while (v.tGeiger <= 0) { const rate = 2 + v.nivel * 70; v.tGeiger += -Math.log(1 - Math.random()) / rate;
          const tk = t + Math.max(0, v.tGeiger) * 0.2; const g = gan(v.g); env(g, tk, 0.0005, 0.22, 0.012); const s = ac.createBufferSource(); s.buffer = blanco; const f = filtro('highpass', 3000, 0.7, g); s.connect(f); s.start(tk, Math.random()); s.stop(tk + 0.03); }
      }
      if (v.nombre === 'hielo' && v.nivel > 0.02) {
        v.tGeiger -= dt;
        while (v.tGeiger <= 0) { v.tGeiger += -Math.log(1 - Math.random()) / (1 + v.nivel * 7); cristal(t + Math.random() * 0.05, 0.03 * v.nivel); }
      }
      if (v.objetivo === 0 && v.nivel < 0.002) { for (const n of v.nodos) { try { n.stop(); } catch { } } v.g.disconnect(); voces.delete(k); }
    }
  }

  const marcas = new Map();
  return {
    context: ac,
    reproducir(nombre, p = {}) {
      if (ac.state === 'suspended' && propio) ac.resume().catch(() => { });
      if (SOSTENIDOS.has(nombre)) return sostener(nombre, p);
      const f = PUNTUALES[nombre]; if (!f) return;
      const t = T(), m = marcas.get(nombre) || marcas.set(nombre, { t: -9, n: 0 }).get(nombre);   // un puntual pedido en cada fotograma no debe apilar cientos de nodos
      if (t - m.t > 1) { m.t = t; m.n = 0; } if (++m.n > 12) return;
      f(p);
    },
    soltar(clave) { for (const [k, v] of voces) if (k.endsWith(':' + clave)) v.objetivo = 0; },
    update,
    silenciar(s = true) { silenciado = !!s; master.gain.setTargetAtTime(silenciado ? 0 : (o.volumen ?? 0.8), T(), 0.1); },
    get silenciado() { return silenciado; },
    pausar(p) { if (propio) { p ? ac.suspend() : ac.resume(); } },
    reanudar() { if (ac.state === 'suspended') ac.resume().catch(() => { }); },
    dispose() { for (const v of voces.values()) for (const n of v.nodos) { try { n.stop(); } catch { } } voces.clear(); master.disconnect(); if (propio) ac.close().catch(() => { }); },
  };
}

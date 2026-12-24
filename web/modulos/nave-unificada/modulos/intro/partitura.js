// partitura.js · Banda sonora procedural de la cinemática de arranque (Web Audio, sin samples)
//
//   const musica = crearPartitura({ context, destino });   // context/destino opcionales
//   musica.start(0);          // empieza en el segundo 0 de la cinemática (vale cualquier punto: se sincroniza)
//   musica.setMuted(true);    musica.fadeOut(1.2);    musica.dispose();
//
// Progresión: Rem9 → Sib maj7(#11) → Solm9 → La7sus4 → La7 → RE mayor add9 (golpe del logo) → Sol maj7/Re → Re maj9.
// Capas: dron grave, colchón de cuerdas sintéticas, campanas FM con eco, paso de la nave (retumbo + Doppler + soplido),
// subida y golpe del logo, y el soplido final al entrar en la cúpula.

/** Tiempos de la cinemática completa (segundos). intro.js los usa para la imagen: una sola fuente de verdad. */
export const TIEMPOS = Object.freeze({
  duracion: 37.6,
  tarjeta1: [1.6, 6.5],
  tarjeta2: [7.0, 11.6],
  paso: 14.3,            // la nave pasa por encima de la cámara
  tarjeta3: [16.2, 20.1],
  golpe: 20.6,           // aparece el logo
  logo: [20.6, 27.6],
  tarjeta4: [29.8, 34.6],
  inmersion: 34.3,       // la cámara baja hacia la cúpula del puente
  fundido: [36.2, 37.4],
});

/** Versión corta para quien prefiere menos movimiento (prefers-reduced-motion). */
export const TIEMPOS_CORTOS = Object.freeze({
  duracion: 14.2,
  tarjeta1: [0.9, 4.4],
  golpe: 4.8,
  logo: [4.8, 9.8],
  tarjeta4: [10.2, 13.0],
  fundido: [13.0, 14.0],
});

const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

function planCompleto(T) {
  return {
    fin: T.duracion + 1.6,
    dron: { entra: [0, 5.5], sale: [T.duracion - 1.5, T.duracion + 1.6] },
    acordes: [
      { t: 0.0, bajo: 38, notas: [53, 57, 60, 64], ataque: 6.0 },             // Rem9
      { t: 8.8, bajo: 34, notas: [53, 57, 62, 64], ataque: 3.5 },             // Sib maj7(#11)
      { t: 13.4, bajo: 31, notas: [53, 58, 62, 69], ataque: 2.4 },            // Solm9 (la nave pasa)
      { t: 17.6, bajo: 33, notas: [52, 55, 62, 69], ataque: 1.6 },            // La7sus4
      { t: 19.3, bajo: 33, notas: [52, 55, 61, 69], ataque: 0.9 },            // La7
      { t: T.golpe, bajo: 38, notas: [54, 57, 64, 66], ataque: 0.25, fuerte: true }, // RE add9 · logo
      { t: 27.4, bajo: 38, notas: [55, 59, 62, 66], ataque: 2.6 },            // Sol maj7 / Re
      { t: 30.2, bajo: 38, notas: [54, 57, 61, 64], ataque: 2.4 },            // Re maj9 · «Bienvenido a bordo»
    ],
    soltar: T.duracion - 2.2,
    filtro: [[0, 480], [8.8, 820], [13.4, 1100], [17.6, 1500], [20.4, 2900], [T.golpe + 0.05, 4200], [24.5, 2100], [30, 1700], [T.duracion - 1.5, 700], [T.duracion + 1.6, 260]],
    campanas: [
      [2.5, 81, 0.7], [3.9, 76, 0.5], [5.6, 77, 0.55], [7.4, 84, 0.45],
      [9.7, 86, 0.5], [11.1, 81, 0.45], [12.4, 88, 0.35],
      [T.golpe + 0.45, 74, 0.8], [T.golpe + 0.8, 78, 0.75], [T.golpe + 1.15, 81, 0.75], [T.golpe + 1.55, 88, 0.7],
      [T.golpe + 3.4, 90, 0.4], [T.golpe + 4.9, 88, 0.35],
      [30.7, 81, 0.6], [31.8, 78, 0.5], [33.0, 76, 0.5], [34.2, 74, 0.55],
    ],
    paso: T.paso,
    subida: [18.1, T.golpe],
    golpe: T.golpe,
    inmersion: [T.inmersion, T.fundido[1]],
    dentro: T.fundido[0],
  };
}

function planCorto(T) {
  return {
    fin: T.duracion + 1.5,
    dron: { entra: [0, 3], sale: [T.duracion - 1.2, T.duracion + 1.5] },
    acordes: [
      { t: 0, bajo: 38, notas: [53, 57, 60, 64], ataque: 3 },
      { t: T.golpe, bajo: 38, notas: [54, 57, 64, 66], ataque: 1.2 },
      { t: T.tarjeta4[0], bajo: 38, notas: [54, 57, 61, 64], ataque: 2 },
    ],
    soltar: T.duracion - 1.6,
    filtro: [[0, 500], [T.golpe, 1600], [T.duracion - 1.2, 700], [T.duracion + 1.5, 260]],
    campanas: [[1.4, 81, 0.5], [T.golpe + 0.4, 74, 0.6], [T.golpe + 0.8, 78, 0.55], [T.golpe + 1.2, 81, 0.55], [T.tarjeta4[0] + 0.5, 81, 0.5], [T.tarjeta4[0] + 1.6, 78, 0.45]],
    paso: null, subida: null, golpe: null, inmersion: null, dentro: T.fundido[0],
  };
}

// Respuesta al impulso de una sala enorme (ruido estéreo con caída exponencial y agudos que se apagan antes).
function respuestaSala(ac, seg = 5.2, caida = 3.1) {
  const sr = ac.sampleRate, n = Math.floor(sr * seg);
  const buf = ac.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const x = i / n;
      const k = 0.18 + 0.8 * x;               // cada vez más oscuro
      lp += (Math.random() * 2 - 1 - lp) * (1 - k);
      const pre = i < sr * 0.018 ? i / (sr * 0.018) : 1;
      d[i] = lp * Math.pow(1 - x, caida) * pre * 0.9;
    }
  }
  return buf;
}

function bufferRuido(ac, seg, tipo) {
  const n = Math.floor(ac.sampleRate * seg);
  const buf = ac.createBuffer(1, n, ac.sampleRate);
  const d = buf.getChannelData(0);
  let b = 0, p0 = 0, p1 = 0, p2 = 0;
  for (let i = 0; i < n; i++) {
    const w = Math.random() * 2 - 1;
    if (tipo === 'marron') { b = (b + 0.02 * w) / 1.02; d[i] = b * 3.5; }
    else if (tipo === 'rosa') { p0 = 0.99765 * p0 + w * 0.099046; p1 = 0.963 * p1 + w * 0.2965164; p2 = 0.57 * p2 + w * 1.0526913; d[i] = (p0 + p1 + p2 + w * 0.1848) * 0.18; }
    else d[i] = w;
  }
  return buf;
}

/**
 * crearPartitura({ context, destino, corta, volumen })
 *  context – AudioContext a compartir (la nave unificada: M.audio.context()). Si falta, se crea uno propio.
 *  destino – nodo al que conectar (M.audio.bus('musica')). Por defecto context.destination.
 *  corta   – usa la versión corta (movimiento reducido).
 */
export function crearPartitura({ context, destino, corta = false, volumen = 0.9 } = {}) {
  const AC = window.AudioContext || window.webkitAudioContext;
  const propio = !context;
  const ac = context || (AC ? new AC({ latencyHint: 'playback' }) : null);
  if (!ac) return null;
  const plan = corta ? planCorto(TIEMPOS_CORTOS) : planCompleto(TIEMPOS);

  // ---- cadena maestra (fija; las voces de cada pase cuelgan de "pase")
  const salida = ac.createGain(); salida.gain.value = 0;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = 0.01; comp.release.value = 0.35;
  comp.connect(salida); salida.connect(destino || ac.destination);
  const sala = ac.createConvolver(); sala.buffer = respuestaSala(ac);
  const salaVuelta = ac.createGain(); salaVuelta.gain.value = 0.55;
  sala.connect(salaVuelta); salaVuelta.connect(comp);
  // eco ping-pong para las campanas
  const ecoEntrada = ac.createGain(); ecoEntrada.gain.value = 0.38;
  const ecoL = ac.createDelay(2), ecoR = ac.createDelay(2); ecoL.delayTime.value = 0.46; ecoR.delayTime.value = 0.69;
  const ecoFb = ac.createGain(); ecoFb.gain.value = 0.34;
  const ecoTono = ac.createBiquadFilter(); ecoTono.type = 'lowpass'; ecoTono.frequency.value = 2600;
  const ecoUne = ac.createChannelMerger(2);
  ecoEntrada.connect(ecoL); ecoL.connect(ecoR); ecoR.connect(ecoTono); ecoTono.connect(ecoFb); ecoFb.connect(ecoL);
  ecoL.connect(ecoUne, 0, 0); ecoR.connect(ecoUne, 0, 1); ecoUne.connect(comp); ecoUne.connect(sala);

  const ruidoBlanco = bufferRuido(ac, 3, 'blanco');
  const ruidoMarron = bufferRuido(ac, 4, 'marron');
  const ruidoRosa = bufferRuido(ac, 3, 'rosa');

  let pase = null, muted = false, nivel = volumen, vivo = true;

  // Aplica una curva [[t, v], …] (tiempos de la cinemática) a un AudioParam, empezando en el desfase actual.
  function curva(param, puntos, T0, ahora, exp = false) {
    const off = ahora - T0;
    let v0 = puntos[0][1];
    for (let i = 0; i < puntos.length; i++) {
      const [t, v] = puntos[i];
      if (t <= off) { v0 = v; continue; }
      if (i > 0 && puntos[i - 1][0] < off) { const [ta, va] = puntos[i - 1]; v0 = va + (v - va) * ((off - ta) / (t - ta)); }
      break;
    }
    param.cancelScheduledValues(ahora);
    param.setValueAtTime(Math.max(exp ? 1e-4 : 0, v0), ahora);
    for (const [t, v] of puntos) {
      if (t <= off) continue;
      const at = T0 + t;
      if (exp) param.exponentialRampToValueAtTime(Math.max(1e-4, v), at); else param.linearRampToValueAtTime(v, at);
    }
  }

  function arrancar(offset) {
    const ahora = ac.currentTime + 0.03;
    const T0 = ahora - offset;
    const p = { bus: ac.createGain(), nodos: [], fin: T0 + plan.fin };
    p.bus.gain.value = 1;
    p.bus.connect(comp);
    const cerca = (t) => t >= offset - 0.04;        // los golpes que ya pasaron no se tocan tarde
    const fuente = (n) => { p.nodos.push(n); return n; };
    const enviar = (nodo, seco = 1, rev = 0.5) => {
      if (seco) { const g = ac.createGain(); g.gain.value = seco; nodo.connect(g); g.connect(p.bus); }
      if (rev) { const g = ac.createGain(); g.gain.value = rev; nodo.connect(g); g.connect(sala); }
    };
    const ruido = (buf, desde, hasta) => {
      const s = fuente(ac.createBufferSource()); s.buffer = buf; s.loop = true;
      s.start(Math.max(ahora, T0 + desde)); s.stop(T0 + hasta + 0.2);
      return s;
    };

    // ---- dron grave (Re1 + Re2) y aire
    {
      const g = ac.createGain();
      const [e0, e1] = plan.dron.entra, [s0, s1] = plan.dron.sale;
      curva(g.gain, [[e0, 0], [e1, 1], [s0, 1], [s1, 0]], T0, ahora);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 220;
      [[hz(26), 'sine', 0.16], [hz(38), 'triangle', 0.05], [hz(38) * 1.003, 'sine', 0.05]].forEach(([f, tipo, amp]) => {
        const o = fuente(ac.createOscillator()); o.type = tipo; o.frequency.value = f;
        const a = ac.createGain(); a.gain.value = amp;
        const lfo = fuente(ac.createOscillator()); lfo.frequency.value = 0.07 + Math.random() * 0.05;
        const lg = ac.createGain(); lg.gain.value = amp * 0.35; lfo.connect(lg); lg.connect(a.gain);
        o.connect(a); a.connect(lp);
        o.start(ahora); lfo.start(ahora); o.stop(p.fin); lfo.stop(p.fin);
      });
      lp.connect(g); enviar(g, 1, 0.25);
      // aire: ruido rosa muy filtrado
      const aire = ruido(ruidoRosa, 0, plan.fin);
      const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3800;
      const ga = ac.createGain();
      curva(ga.gain, [[0, 0], [4, 0.05], [plan.fin - 2, 0.05], [plan.fin, 0]], T0, ahora);
      aire.connect(hp); hp.connect(ga); enviar(ga, 1, 0.4);
    }

    // ---- colchón (4 voces + bajo), cada acorde funde con el siguiente
    const filtro = ac.createBiquadFilter(); filtro.type = 'lowpass'; filtro.Q.value = 0.8;
    curva(filtro.frequency, plan.filtro, T0, ahora, true);
    const colchon = ac.createGain(); colchon.gain.value = 1;
    filtro.connect(colchon); enviar(colchon, 0.75, 0.65);
    plan.acordes.forEach((ac0, i) => {
      const sig = plan.acordes[i + 1];
      const fin = sig ? sig.t + Math.min(2.2, sig.ataque * 0.8 + 0.6) : plan.soltar + 2.8;
      const finSostener = sig ? sig.t : plan.soltar;
      if (fin <= offset) return;
      const pico = ac0.fuerte ? 1.25 : 1;
      const voz = (midi, amp, tipos) => {
        const g = ac.createGain();
        curva(g.gain, [[ac0.t, 0], [ac0.t + ac0.ataque, amp * pico], [ac0.fuerte ? ac0.t + 3.5 : finSostener, amp], [finSostener, amp], [fin, 0]].sort((a, b) => a[0] - b[0]), T0, ahora);
        tipos.forEach(([tipo, det, mul]) => {
          const o = fuente(ac.createOscillator()); o.type = tipo; o.frequency.value = hz(midi) * mul; o.detune.value = det;
          const a = ac.createGain(); a.gain.value = 1 / tipos.length;
          o.connect(a); a.connect(g);
          o.start(Math.max(ahora, T0 + ac0.t)); o.stop(T0 + fin + 0.1);
        });
        g.connect(filtro);
      };
      ac0.notas.forEach((m, k) => voz(m, 0.05 - k * 0.004, [['sawtooth', -7 - k, 1], ['sawtooth', 6 + k, 1], ['triangle', 0, 2]]));
      voz(ac0.bajo, 0.11, [['sine', 0, 1], ['triangle', 3, 1]]);
    });

    // ---- campanas FM (portadora + moduladora 2:1 con índice que cae) con eco ping-pong
    for (const [t, midi, vel] of plan.campanas) {
      if (!cerca(t)) continue;
      const at = T0 + t, f = hz(midi);
      const car = fuente(ac.createOscillator()); car.frequency.value = f;
      const mod = fuente(ac.createOscillator()); mod.frequency.value = f * 2.0;
      const ind = ac.createGain();
      ind.gain.setValueAtTime(f * 1.6 * vel, at); ind.gain.exponentialRampToValueAtTime(f * 0.02, at + 1.8);
      mod.connect(ind); ind.connect(car.frequency);
      const amp = ac.createGain();
      amp.gain.setValueAtTime(0, at); amp.gain.linearRampToValueAtTime(0.075 * vel, at + 0.006);
      amp.gain.setTargetAtTime(0, at + 0.01, 1.25);
      const pan = ac.createStereoPanner ? ac.createStereoPanner() : null;
      car.connect(amp);
      let ult = amp;
      if (pan) { pan.pan.value = Math.sin(midi * 1.7) * 0.55; amp.connect(pan); ult = pan; }
      enviar(ult, 0.8, 0.7); ult.connect(ecoEntrada);
      car.start(at); mod.start(at); car.stop(at + 6); mod.stop(at + 6);
    }

    // ---- la nave pasa: retumbo, motor con Doppler y soplido
    if (plan.paso != null && offset < plan.paso + 5) {
      const P = plan.paso;
      const r = ruido(ruidoMarron, P - 5, P + 6);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.4;
      curva(lp.frequency, [[P - 5, 70], [P - 0.6, 520], [P + 0.2, 900], [P + 2.2, 240], [P + 6, 110]], T0, ahora, true);
      const g = ac.createGain();
      curva(g.gain, [[P - 5, 0], [P - 0.4, 0.34], [P + 0.5, 0.3], [P + 3.5, 0.08], [P + 6, 0]], T0, ahora);
      r.connect(lp); lp.connect(g);
      let ult = g;
      if (ac.createStereoPanner) { const pn = ac.createStereoPanner(); curva(pn.pan, [[P - 5, -0.15], [P, 0.1], [P + 4, 0.25]], T0, ahora); g.connect(pn); ult = pn; }
      enviar(ult, 1, 0.3);
      // motor (quinta grave, baja de tono al pasar)
      const gm = ac.createGain();
      curva(gm.gain, [[P - 4.5, 0], [P - 0.3, 0.09], [P + 1.5, 0.05], [P + 5.5, 0]], T0, ahora);
      const lpm = ac.createBiquadFilter(); lpm.type = 'lowpass'; lpm.frequency.value = 340; lpm.Q.value = 2;
      [55, 82.5].forEach((f) => {
        const o = fuente(ac.createOscillator()); o.type = 'sawtooth';
        curva(o.frequency, [[P - 5, f * 1.05], [P - 0.5, f * 1.04], [P + 0.9, f * 0.92], [P + 6, f * 0.91]], T0, ahora);
        o.connect(lpm); o.start(Math.max(ahora, T0 + P - 5)); o.stop(T0 + P + 6);
      });
      lpm.connect(gm); enviar(gm, 1, 0.35);
      // soplido
      const s = ruido(ruidoBlanco, P - 2, P + 3);
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.3;
      curva(bp.frequency, [[P - 2, 350], [P + 0.1, 2300], [P + 1.6, 600], [P + 3, 300]], T0, ahora, true);
      const gs = ac.createGain();
      curva(gs.gain, [[P - 2, 0], [P + 0.1, 0.11], [P + 1.4, 0.03], [P + 3, 0]], T0, ahora);
      s.connect(bp); bp.connect(gs); enviar(gs, 1, 0.45);
    }

    // ---- subida antes del logo
    if (plan.subida && offset < plan.subida[1]) {
      const [a, b] = plan.subida;
      const s = ruido(ruidoBlanco, a, b + 0.2);
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2.4;
      curva(bp.frequency, [[a, 260], [b, 6200]], T0, ahora, true);
      const g = ac.createGain();
      curva(g.gain, [[a, 0], [b - 0.08, 0.085], [b, 0]], T0, ahora);
      s.connect(bp); bp.connect(g); enviar(g, 1, 0.6);
    }

    // ---- golpe del logo: caída grave, pegada y brillo
    if (plan.golpe != null && cerca(plan.golpe)) {
      const at = T0 + plan.golpe;
      const sub = fuente(ac.createOscillator()); sub.type = 'sine';
      sub.frequency.setValueAtTime(62, at); sub.frequency.exponentialRampToValueAtTime(29, at + 1.9);
      const gs = ac.createGain(); gs.gain.setValueAtTime(0, at); gs.gain.linearRampToValueAtTime(0.62, at + 0.012); gs.gain.setTargetAtTime(0, at + 0.05, 1.1);
      sub.connect(gs); enviar(gs, 1, 0.2); sub.start(at); sub.stop(at + 7);
      const pg = fuente(ac.createBufferSource()); pg.buffer = ruidoBlanco;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(900, at); lp.frequency.exponentialRampToValueAtTime(120, at + 0.4);
      const gp = ac.createGain(); gp.gain.setValueAtTime(0.4, at); gp.gain.setTargetAtTime(0, at + 0.01, 0.16);
      pg.connect(lp); lp.connect(gp); enviar(gp, 1, 0.5); pg.start(at); pg.stop(at + 2);
      const br = fuente(ac.createBufferSource()); br.buffer = ruidoBlanco;
      const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 5200;
      const gb = ac.createGain(); gb.gain.setValueAtTime(0.05, at); gb.gain.setTargetAtTime(0, at + 0.02, 1.4);
      br.connect(hp); hp.connect(gb); enviar(gb, 0.5, 0.9); br.start(at); br.stop(at + 6);
    }

    // ---- inmersión en la cúpula: soplido que baja y el zumbido cálido del puente
    if (plan.inmersion && offset < plan.inmersion[1] + 1) {
      const [a, b] = plan.inmersion;
      const s = ruido(ruidoBlanco, a, b + 1.5);
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9;
      curva(bp.frequency, [[a, 900], [b - 0.6, 2600], [b + 1.5, 380]], T0, ahora, true);
      const g = ac.createGain();
      curva(g.gain, [[a, 0], [b - 0.5, 0.075], [b + 1.5, 0]], T0, ahora);
      s.connect(bp); bp.connect(g); enviar(g, 1, 0.5);
    }
    if (plan.dentro != null) {
      const a = plan.dentro;
      const g = ac.createGain();
      curva(g.gain, [[a, 0], [a + 1.4, 0.045], [plan.fin, 0]], T0, ahora);
      [110, 165, 220.5].forEach((f, k) => {
        const o = fuente(ac.createOscillator()); o.type = k ? 'sine' : 'triangle'; o.frequency.value = f;
        const a2 = ac.createGain(); a2.gain.value = 1 / (k + 1.5);
        o.connect(a2); a2.connect(g); o.start(Math.max(ahora, T0 + a)); o.stop(p.fin);
      });
      enviar(g, 1, 0.4);
    }
    return p;
  }

  function pararPase(p, seg = 0.25) {
    if (!p) return;
    const t = ac.currentTime;
    try { p.bus.gain.cancelScheduledValues(t); p.bus.gain.setValueAtTime(p.bus.gain.value, t); p.bus.gain.linearRampToValueAtTime(0, t + seg); } catch { /* nada */ }
    setTimeout(() => {
      for (const n of p.nodos) { try { n.stop(); } catch { /* ya parado */ } try { n.disconnect(); } catch { /* nada */ } }
      try { p.bus.disconnect(); } catch { /* nada */ }
    }, (seg + 0.15) * 1000);
  }

  const subir = (seg = 1.2) => {
    const t = ac.currentTime;
    salida.gain.cancelScheduledValues(t); salida.gain.setValueAtTime(salida.gain.value, t);
    salida.gain.linearRampToValueAtTime(muted ? 0 : nivel, t + seg);
  };

  return {
    context: ac,
    get muted() { return muted; },
    get running() { return ac.state === 'running'; },
    /** Empieza (o se resincroniza) en el segundo `offset` de la cinemática. */
    start(offset = 0) {
      if (!vivo) return;
      if (ac.state === 'suspended') ac.resume().catch(() => {});
      pararPase(pase, 0.3);
      pase = arrancar(Math.max(0, offset));
      subir(offset > 0.1 ? 0.6 : 1.5);
    },
    /** Intenta desbloquear el audio (llamar dentro de un clic). Resuelve true si suena. */
    unlock() { return ac.state === 'running' ? Promise.resolve(true) : ac.resume().then(() => ac.state === 'running', () => false); },
    setMuted(m) { muted = !!m; subir(0.25); },
    setVolume(v) { nivel = Math.max(0, Math.min(1, v)); subir(0.3); },
    pause() { pararPase(pase, 0.3); pase = null; },
    fadeOut(seg = 1.2) {
      const t = ac.currentTime;
      salida.gain.cancelScheduledValues(t); salida.gain.setValueAtTime(salida.gain.value, t); salida.gain.linearRampToValueAtTime(0, t + seg);
      const p = pase; pase = null;
      setTimeout(() => pararPase(p, 0.05), seg * 1000 + 60);
    },
    dispose() {
      if (!vivo) return;
      vivo = false;
      pararPase(pase, 0.1); pase = null;
      setTimeout(() => {
        for (const n of [salida, comp, sala, salaVuelta, ecoEntrada, ecoL, ecoR, ecoFb, ecoTono, ecoUne]) { try { n.disconnect(); } catch { /* nada */ } }
        if (propio) ac.close().catch(() => {});
      }, 400);
    },
  };
}

export default crearPartitura;

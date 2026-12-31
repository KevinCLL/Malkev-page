// sonido.js · Todo lo que se oye, sintetizado: pasos, golpes, tonos, voces, fondos que rodean, el eco de cada sala y una música tranquila que se va haciendo sola.
//   new Sonido({ ctx, salida })   ctx: el AudioContext de la nave (o uno propio en una página suelta); salida: a dónde va (el bus de la nave)
const lim = (x, a, b) => Math.min(b, Math.max(a, x)), azar = (a, b) => a + Math.random() * (b - a);
// por tipo de superficie (el orden de TIPOS, en detalle.js): qué suena al pisar
const PISADAS = ['suela', 'piedra', 'metal', 'madera', 'tela', 'espuma', 'hielo', 'papel', 'arena', 'vidrio', 'hierba', 'metal', 'arena', 'piedra', 'nieve', 'papel', 'tela'];

/** Cuánto pesa cada cosa. Con esto, un sitio de la historia suena tan alto como una sala de la nave, y lo que dicen queda por encima del viento y de la música. Se mide, no se adivina: PARTES=1 node pruebas/oido.cjs … */
const MEZCLA = { todo: 1.25, suelto: 1.6, golpe: 2.6, voz: 8, musica: 6, fondo: 1, garganta: 1.2, pasos: 5, pasosSinAire: 1.4, respira: 6, campana: 1.2, gato: 2.6 };

/** Safari (y todo lo del iPhone) cierra la página él solo cuando un sonido que tiembla acaba y ya nadie más tiene el parámetro que temblaba (la frecuencia de un tono, un volumen): lo borra mientras su hilo del sonido aún lo tiene apuntado. Así que un parámetro al que se conecta algo ya no se suelta: se guardan los últimos 4096, unos pocos megas como mucho; la historia entera usa menos de mil. Guardarlos veinte segundos no bastaba: con el sonido parado más tiempo que eso, se cerraba igual. No cambia nada de lo que se oye. La nave trae lo mismo (unificada/audio.js) y lo pone antes: con la marca `cuida`, la segunda en llegar no hace nada. La prueba, en modulos/nave-2.0/pruebas/temblor.mjs. Y además, aquí, lo que hace temblar acaba siempre antes que lo que tiembla. */
let cuidados = false;
export function cuidaParametros() {
  const P = globalThis.AudioNode?.prototype, ua = navigator.userAgent; if (cuidados || P?.connect.cuida || !P || !globalThis.AudioParam || !/AppleWebKit/.test(ua) || /Chrom(e|ium)\//.test(ua)) return cuidados || !!P?.connect.cuida; cuidados = true;
  const conecta = P.connect, guardados = []; let n = 0; P.connect = function (a, ...r) { if (a instanceof AudioParam) guardados[n++ % 4096] = a; return conecta.call(this, a, ...r); }; P.connect.cuida = true; return true;
}

export class Sonido {
  constructor({ ctx = null, salida = null, crear = null } = {}) { this.crear = crear; this.fuera = salida; this.fuentes = new Set(); this.oido = { x: 0, y: 0, z: 0, yaw: 0 }; this.volumen = 1; this.mudo = false; this.t = 0; this._tarde = 0; this._k = MEZCLA.suelto; if (ctx) this._monta(ctx, salida); }
  /** En una página suelta el sonido solo puede nacer de un toque: llámalo en el primero. */
  despierta() { if (!this.ctx && this.crear) { try { const c = this.crear(); if (c) this._monta(c.ctx || c, c.salida); } catch { /* sin sonido */ } } if (/^(suspended|interrupted)$/.test(this.ctx?.state)) this.ctx.resume?.().catch(() => {}); }
  /** La página se esconde o vuelve a verse. El sonido propio calla mientras no se ve, como el de la nave: el juego también está parado. Y un iPhone corta el de quien se va a otra pestaña, bloquea la pantalla o coge una llamada, y al volver lo deja «interrupted», o en marcha pero sin avanzar: se pide otra vez y, si ni así, se para antes. Lo que se paró a propósito no se toca. `sigue()`: si aún hace falta. */
  pagina(seVe, sigue = () => true) {
    const c = this.ctx; clearTimeout(this._mira); if (!c || c.state === 'closed') return; if (!seVe) { if (this.crear && c.state === 'running') { this._oculto = true; c.suspend().catch(() => {}); } return; }
    const mio = this._oculto; this._oculto = false; if (c.state === 'suspended' && !mio) return; const t = c.currentTime; if (mio || c.state !== 'running') c.resume().catch(() => {});   // recién parado aún dice «running»
    // un «suspended» puede ser solo que el aparato tarda en abrir el sonido: a ese se le da más tiempo antes de insistir
    const mira = n => { this._mira = setTimeout(() => { if (c !== this.ctx || !sigue() || c.state === 'closed' || c.state === 'running' && c.currentTime > t) return; if (c.state === 'suspended' && n < 3) return mira(n + 1); c.suspend().then(() => c.resume()).catch(() => {}); }, 700); }; mira(0);
  }
  _monta(ctx, salida) {
    cuidaParametros(); this.ctx = ctx; const g = (v = 1) => { const n = ctx.createGain(); n.gain.value = v; return n; };
    this.master = g(this.mudo ? 0 : this.volumen); const todo = this._todo = g(MEZCLA.todo * (salida ? 1 : 0.59)); this.master.connect(todo);
    // en la nave sale por su bus, que ya trae el freno de los picos. En la página suelta hace falta el mismo, para que suene igual en los dos sitios
    if (salida) todo.connect(salida); else { const f = ctx.createDynamicsCompressor(); f.threshold.value = -18; f.knee.value = 12; f.ratio.value = 3; f.attack.value = 0.02; f.release.value = 0.3; todo.connect(f); f.connect(ctx.destination); }
    this.seco = g(1); this.seco.connect(this.master); this.eco = g(0.15); this.musicaBus = g(0.5 * MEZCLA.musica); this.musicaBus.connect(this.master);
    const n = Math.floor(ctx.sampleRate * 2.6), b = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let p = 0; for (let i = 0; i < n; i++) { const t = i / n, k = 0.18 + 0.6 * t; p += (Math.random() * 2 - 1 - p) * (1 - k); d[i] = p * Math.pow(1 - t, 3.2) * (i < 400 ? i / 400 : 1); } }
    this.sala = ctx.createConvolver(); this.sala.buffer = b; this.eco.connect(this.sala); const s = g(0.9); this.sala.connect(s); s.connect(this.master); this.ecoMusica = g(0.5); this.musicaBus.connect(this.ecoMusica); this.ecoMusica.connect(this.sala);
    const r = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = r.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.blanco = r; const m = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate), e = m.getChannelData(0); let u = 0; for (let i = 0; i < e.length; i++) { u = (u + 0.02 * (Math.random() * 2 - 1)) / 1.02; e[i] = u * 3.2; } const L = e.length; for (let i = 0; i < 4000; i++) e[i] = e[i] * (i / 4000) + e[L - 4000 + i] * (1 - i / 4000); this.pardo = m; this.pardoFin = (L - 4000) / ctx.sampleRate;
    this.casco = ctx.createBiquadFilter(); this.casco.type = 'lowpass'; this.casco.frequency.value = 330; this.casco.Q.value = 0.9; this.cuerpo = g(1.5); this.casco.connect(this.cuerpo); this.cuerpo.connect(this.master);
    for (const f of this.fuentes) f.nace?.(); this._musica && this.musica(this._musica);
  }
  /** Sin aire: los pasos y los golpes llegan sordos, por el suelo y las manos; lo que está a más de dos brazos no se oye; no hay eco, y se oye uno respirar. La radio, la música y los avisos, igual. */
  vacio(si) { this.sinAire = !!si; this.esfuerzo = 0; this.tResp = 1.2; }
  _respira(d) { this.tResp -= d * (1 + this.esfuerzo * 0.9); if (this.tResp > 0 || !this.vivo) return; this.tResp = azar(4.1, 4.9); const f = (0.008 + this.esfuerzo * 0.015) * MEZCLA.respira / this._k, k = azar(0.94, 1.06); this.ruido({ hz: 950 * k, a: 1500 * k, q: 0.7, dura: 1.35, fuerza: f, ataque: 0.7, eco: 0, tipo: 'bandpass' }); this.ruido({ hz: 640 * k, a: 360 * k, q: 0.8, dura: 1.9, fuerza: f * 1.25, ataque: 0.35, eco: 0, retraso: 1.55 / (1 + this.esfuerzo * 0.9) }); }
  calla(si) { this.mudo = si; if (this.ctx) this.master.gain.setTargetAtTime(si ? 0 : this.volumen, this.ctx.currentTime, 0.08); }
  nivel(v) { this.volumen = v; if (this.ctx && !this.mudo) this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.08); }
  ambiente(eco) { if (this.ctx) this.eco.gain.setTargetAtTime(lim(eco, 0, 1), this.ctx.currentTime, 0.5); }
  /** Volumen y lado con que se oye algo desde donde está el capitán. */
  _donde(en, alcance = 14) { if (!en) return [1, 0]; const dx = en.x - this.oido.x, dy = en.y - this.oido.y, dz = en.z - this.oido.z, d = Math.hypot(dx, dy, dz), D = this.oido.der, x = D ? dx * D.x + dy * D.y + dz * D.z : dx * Math.cos(this.oido.yaw) - dz * Math.sin(this.oido.yaw); if (this.sinAire && d > 2.4) return [0, 0]; return [lim(1 - d / alcance, 0, 1) ** 1.7, lim(x / (d + 0.6), -1, 1) * 0.8]; }
  _salida(en, fuerza, eco = 1, alcance) { const c = this.ctx, [v, p] = this._donde(en, alcance), g = c.createGain(), l = c.createStereoPanner(); g.gain.value = fuerza * v * this._k; l.pan.value = p; g.connect(l); if (this.sinAire && (en || this._sordo)) { l.connect(this.casco); return v > 0.002 ? g : null; } l.connect(this.seco); if (eco && !this.sinAire) { const e = c.createGain(); e.gain.value = eco; l.connect(e); e.connect(this.eco); } return v > 0.002 ? g : null; }
  /** Hace sonar algo con el peso que le toca. */
  _pesa(k, f) { const a = this._k; this._k = k; try { return f(); } finally { this._k = a; } }
  get vivo() { return this.ctx && this.ctx.state === 'running' && !this.mudo; }

  tono({ hz = 440, a = null, dura = 0.4, forma = 'sine', fuerza = 0.2, en = null, ataque = 0.012, eco = 1, retraso = 0, alcance, vibra = 0 } = {}) {
    if (!this.vivo) return; const s = this._salida(en, fuerza, eco, alcance); if (!s) return; const c = this.ctx, t = c.currentTime + retraso + this._tarde, o = c.createOscillator(), g = c.createGain(); o.type = forma; o.frequency.setValueAtTime(hz, t); if (a) o.frequency.exponentialRampToValueAtTime(a, t + dura);
    if (vibra) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = 5.2; lg.gain.value = hz * vibra; l.connect(lg); lg.connect(o.frequency); l.start(t); l.stop(t + dura); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + ataque); g.gain.exponentialRampToValueAtTime(0.0008, t + dura); o.connect(g); g.connect(s); o.start(t); o.stop(t + dura + 0.05);
  }
  /** Campana: un tono con sus parciales. Es la voz de los faros. */
  campana({ hz = 880, dura = 2.2, fuerza = 0.16, en, retraso = 0, eco = 1, alcance = 40 } = {}) { this._pesa(MEZCLA.campana, () => { for (const [m, f, d] of [[1, 1, 1], [2.01, 0.32, 0.7], [3.02, 0.12, 0.45], [4.2, 0.06, 0.25]]) this.tono({ hz: hz * m, dura: dura * d, fuerza: fuerza * f, en, retraso, eco, ataque: 0.02, alcance }); }); }
  ruido({ hz = 800, q = 1, dura = 0.2, fuerza = 0.2, en = null, tipo = 'bandpass', eco = 1, a = null, ataque = 0.004, retraso = 0, alcance } = {}) {
    if (!this.vivo) return; const s = this._salida(en, fuerza, eco, alcance); if (!s) return; const c = this.ctx, t = c.currentTime + retraso + this._tarde, b = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); b.buffer = this.blanco; f.type = tipo; f.frequency.setValueAtTime(hz, t); if (a) f.frequency.exponentialRampToValueAtTime(a, t + dura); f.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + ataque); g.gain.exponentialRampToValueAtTime(0.0008, t + dura); b.connect(f); f.connect(g); g.connect(s); b.start(t, Math.random() * 1.6); b.stop(t + dura + 0.05);
  }
  golpe(o) { this._sordo = true; this._tarde = o?.retraso || 0; this._pesa(MEZCLA.golpe, () => this._golpe(o)); this._sordo = false; this._tarde = 0; }
  _golpe({ tipo = 'metal', en = null, fuerza = 1, hz = 1 } = {}) {
    const f = fuerza, k = hz * azar(0.95, 1.06);
    if (tipo === 'metal') { this.ruido({ hz: 2600 * k, q: 2, dura: 0.05, fuerza: 0.16 * f, en }); for (const [m, d] of [[1, 0.5], [2.76, 0.32], [5.4, 0.18]]) this.tono({ hz: 210 * k * m, dura: d, fuerza: 0.07 * f / m ** 0.5, en }); }
    else if (tipo === 'madera') { this.ruido({ hz: 900 * k, q: 1.4, dura: 0.07, fuerza: 0.22 * f, en }); this.tono({ hz: 165 * k, a: 110 * k, dura: 0.13, fuerza: 0.16 * f, en }); }
    else if (tipo === 'agua') { this.tono({ hz: 420 * k, a: 980 * k, dura: 0.12, fuerza: 0.10 * f, en }); this.ruido({ hz: 1500 * k, q: 0.8, dura: 0.28, fuerza: 0.12 * f, en, a: 500 }); }
    else if (tipo === 'tela') this.ruido({ hz: 700 * k, q: 0.6, dura: 0.16, fuerza: 0.13 * f, en, ataque: 0.03 });
    else if (tipo === 'vidrio') { for (const m of [1, 1.51, 2.32]) this.tono({ hz: 2100 * k * m, dura: 0.5 / m, fuerza: 0.05 * f, en }); }
    else { this.ruido({ hz: 520 * k, q: 0.9, dura: 0.09, fuerza: 0.26 * f, en }); this.tono({ hz: 95 * k, a: 60, dura: 0.12, fuerza: 0.18 * f, en }); }
  }
  pisada(suelo, f = 0.6) { this._sordo = true; this._pesa(this.sinAire ? MEZCLA.pasosSinAire : MEZCLA.pasos, () => this._pisada(suelo, f)); this._sordo = false; }
  _pisada(suelo, f) {
    if (this.sinAire) this.tono({ hz: 78 * azar(0.92, 1.08), a: 46, dura: 0.11, fuerza: 0.2 * f });
    const q = PISADAS[suelo] || 'suela', k = azar(0.88, 1.12);
    if (q === 'metal') { this.ruido({ hz: 1900 * k, q: 1.2, dura: 0.05, fuerza: 0.05 * f }); this.tono({ hz: 170 * k, a: 120, dura: 0.12, fuerza: 0.07 * f }); this.tono({ hz: 640 * k, dura: 0.09, fuerza: 0.012 * f }); }
    else if (q === 'madera') { this.ruido({ hz: 720 * k, q: 1, dura: 0.06, fuerza: 0.09 * f }); this.tono({ hz: 130 * k, a: 85, dura: 0.1, fuerza: 0.1 * f }); }
    else if (q === 'arena' || q === 'nieve') { this.ruido({ hz: (q === 'nieve' ? 2400 : 1500) * k, q: 0.7, dura: 0.15, fuerza: 0.07 * f, ataque: 0.03 }); this.ruido({ hz: 380 * k, q: 0.8, dura: 0.1, fuerza: 0.07 * f }); }
    else if (q === 'hierba' || q === 'tela' || q === 'papel') this.ruido({ hz: (q === 'papel' ? 2600 : 900) * k, q: 0.6, dura: 0.12, fuerza: 0.05 * f, ataque: 0.02 });
    else if (q === 'espuma') { this.ruido({ hz: 500 * k, q: 0.8, dura: 0.12, fuerza: 0.09 * f, ataque: 0.015 }); this.tono({ hz: 240 * k, a: 330, dura: 0.08, fuerza: 0.03 * f }); }
    else if (q === 'hielo' || q === 'vidrio') { this.ruido({ hz: 3200 * k, q: 1.6, dura: 0.05, fuerza: 0.05 * f }); this.tono({ hz: 900 * k, dura: 0.07, fuerza: 0.02 * f }); this.ruido({ hz: 420 * k, q: 1, dura: 0.06, fuerza: 0.08 * f }); }
    else { this.ruido({ hz: 1100 * k, q: 0.8, dura: 0.05, fuerza: 0.07 * f }); this.ruido({ hz: 300 * k, q: 1, dura: 0.08, fuerza: 0.13 * f }); }
  }
  /** Una sílaba de quien habla. Cada voz es un timbre; el tono baila con la letra para que suene a frase. */
  voz(v, letra) { if (v && this.vivo) this._pesa(MEZCLA.voz, () => this._silaba(v, letra)); }
  _silaba(v, letra) { const c = letra.codePointAt(0) % 12, hz = v.hz * Math.pow(2, (c - 5) / 12 * (v.baile ?? 0.6)); if (v.ruido) this.ruido({ hz: hz * 3, q: 3, dura: 0.05, fuerza: 0.05 * v.ruido, en: v.en, eco: 0.5 }); this.tono({ hz, a: hz * azar(0.94, 1.08), dura: v.dura ?? 0.07, forma: v.forma || 'triangle', fuerza: (v.fuerza ?? 1) * 0.05, en: v.en, eco: v.eco ?? 0.6, ataque: 0.006, alcance: 24 }); }

  /** Un maullido: una voz con dos resonancias que se abren y se cierran, «m-i-a-u». */
  maullido({ hz = 600, sube = 1.3, baja = 0.8, dura = 0.5, fuerza = 0.16, en = null, trino = false } = {}) {
    if (!this.vivo) return; const s = this._pesa(MEZCLA.gato, () => this._salida(en, fuerza, 0.8, 18)); if (!s) return; const c = this.ctx, t = c.currentTime, k = azar(0.95, 1.06), o = c.createOscillator(), g = c.createGain(), fin = t + dura; o.type = 'sawtooth'; o.frequency.setValueAtTime(hz * 0.86 * k, t); o.frequency.exponentialRampToValueAtTime(hz * sube * k, t + dura * 0.34); o.frequency.exponentialRampToValueAtTime(hz * baja * k, fin);
    if (trino) { const l = c.createOscillator(), m = c.createGain(); l.frequency.value = 24; m.gain.value = hz * 0.13; l.connect(m); m.connect(o.frequency); l.start(t); l.stop(fin); }
    for (const [a, b, d, q, v] of [[420, 980, 560, 5, 1], [2300, 1750, 1050, 7, 0.55], [3400, 3100, 2700, 8, 0.12]]) { const f = c.createBiquadFilter(), w = c.createGain(); f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(a, t); f.frequency.linearRampToValueAtTime(b, t + dura * 0.42); f.frequency.linearRampToValueAtTime(d, fin); w.gain.value = v; o.connect(f); f.connect(w); w.connect(g); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.55, t + 0.05); g.gain.linearRampToValueAtTime(1, t + dura * 0.4); g.gain.exponentialRampToValueAtTime(0.001, fin); g.connect(s); o.start(t); o.stop(fin + 0.03);
  }
  ronroneo({ dura = 3, fuerza = 0.2, en = null } = {}) {
    if (!this.vivo) return; const s = this._pesa(MEZCLA.gato, () => this._salida(en, fuerza, 0.2, 6)); if (!s) return; const c = this.ctx, t = c.currentTime, b = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), am = c.createGain(), l = c.createOscillator(), lg = c.createGain(); b.buffer = this.pardo; b.loop = true; f.type = 'lowpass'; f.frequency.value = 260; am.gain.value = 0.5; l.type = 'triangle'; l.frequency.value = 25; lg.gain.value = 0.5; l.connect(lg); lg.connect(am.gain); g.gain.setValueAtTime(0, t); for (let i = 0; i * 0.75 < dura; i++) { g.gain.linearRampToValueAtTime(1, t + i * 0.75 + 0.2); g.gain.linearRampToValueAtTime(0.45, t + i * 0.75 + 0.7); } g.gain.linearRampToValueAtTime(0, t + dura + 0.3); b.connect(f); f.connect(am); am.connect(g); g.connect(s); b.start(t); l.start(t); b.stop(t + dura + 0.4); l.stop(t + dura + 0.3);
  }

  /** Fondo que no para: mar, viento, máquina, fuego, hielo, voces, lluvia, radio o faro. Devuelve { fuerza(v, segundos), para(), en }. */
  fondo({ tipo = 'viento', fuerza = 0.5, en = null, alcance = 18 } = {}) {
    const S = this, f = { tipo, en, alcance, k: fuerza, v: fuerza, nodos: null, fuerza(v, s = 1) { f.v = v; f.vel = s; }, para() { S.fuentes.delete(f); const n = f.nodos; if (n) { n.g.gain.setTargetAtTime(0, S.ctx.currentTime, 0.3); setTimeout(() => { for (const x of n.fin) try { x.stop?.(); x.disconnect(); } catch { /* ya parado */ } }, 1500); } },
      nace() {
        const c = S.ctx, g = c.createGain(), l = c.createStereoPanner(), fin = []; g.gain.value = 0; g.connect(l); l.connect(S.seco); const e = c.createGain(); e.gain.value = 0.35; l.connect(e); e.connect(S.eco);
        const bucle = (buf, hz, q, tp, v) => { const b = c.createBufferSource(), fl = c.createBiquadFilter(), gg = c.createGain(); b.buffer = buf; b.loop = true; if (buf === S.pardo) b.loopEnd = S.pardoFin; fl.type = tp; fl.frequency.value = hz; fl.Q.value = q; gg.gain.value = v; b.connect(fl); fl.connect(gg); gg.connect(g); b.start(0, Math.random()); fin.push(b); return [fl.frequency, gg.gain]; };
        const lento = (p, hz, k) => { const o = c.createOscillator(), a = c.createGain(); o.frequency.value = hz; a.gain.value = k; o.connect(a); a.connect(p); o.start(); fin.push(o); }, nota = (hz, v, forma = 'sine') => { const o = c.createOscillator(), a = c.createGain(); o.type = forma; o.frequency.value = hz; a.gain.value = v; o.connect(a); a.connect(g); o.start(); fin.push(o); return a.gain; };
        if (tipo === 'mar') { const [h, v] = bucle(S.pardo, 420, 0.5, 'lowpass', 0.5); lento(h, 0.11, 190); lento(v, 0.11, 0.24); const [, w] = bucle(S.blanco, 1900, 0.5, 'bandpass', 0.035); lento(w, 0.083, 0.03); }
        else if (tipo === 'viento') { const [h] = bucle(S.pardo, 520, 1.1, 'bandpass', 0.75); lento(h, 0.07, 210); lento(h, 0.23, 90); const [h2, w] = bucle(S.blanco, 1300, 5, 'bandpass', 0.012); lento(h2, 0.05, 420); lento(w, 0.09, 0.01); }
        else if (tipo === 'maquina') { bucle(S.pardo, 140, 0.8, 'lowpass', 0.5); nota(43.65, 0.16); nota(87.3, 0.05, 'triangle'); lento(nota(130.9, 0.018), 0.4, 0.012); }
        else if (tipo === 'fuego') { bucle(S.pardo, 300, 0.6, 'lowpass', 0.4); const [, w] = bucle(S.blanco, 2600, 0.8, 'bandpass', 0.02); lento(w, 7.3, 0.012); lento(w, 2.1, 0.012); f.chispa = true; }
        else if (tipo === 'hielo') { bucle(S.pardo, 220, 0.7, 'lowpass', 0.3); lento(nota(1760, 0.006), 0.13, 0.005); lento(nota(2637, 0.004), 0.09, 0.0035); }
        else if (tipo === 'voces') { for (const [hz, v, r] of [[130.8, 0.09, 0.071], [196, 0.07, 0.053], [261.6, 0.05, 0.087], [329.6, 0.03, 0.061]]) lento(nota(hz, v, 'triangle'), r, v * 0.8); bucle(S.pardo, 700, 2, 'bandpass', 0.12); }
        else if (tipo === 'lluvia') { bucle(S.blanco, 3800, 0.4, 'bandpass', 0.10); bucle(S.pardo, 500, 0.5, 'lowpass', 0.25); }
        else if (tipo === 'radio') { const [h, v] = bucle(S.blanco, 2100, 0.7, 'bandpass', 0.075); lento(h, 0.31, 700); lento(v, 0.17, 0.03); const [h2] = bucle(S.blanco, 5200, 6, 'bandpass', 0.03); lento(h2, 0.09, 1500); f.chispa = true; }
        else if (tipo === 'faro') { nota(43.65, 0.30); lento(nota(87.3, 0.10), 0.137, 0.05); lento(nota(130.95, 0.035), 0.137, 0.02); bucle(S.pardo, 180, 0.8, 'lowpass', 0.2); }
        f.nodos = { g, l, fin };
      } };
    this.fuentes.add(f); if (this.ctx) f.nace(); return f;
  }
  /** Música tranquila que se hace sola: un colchón de acordes largos y notas sueltas de la misma escala. `acordes`: listas de semitonos desde `raiz`. */
  musica(o) {
    this._musica = o; if (!this.ctx) return; const c = this.ctx; if (this._m) { const m = this._m; m.g.gain.setTargetAtTime(0, c.currentTime, 1.4); setTimeout(() => m.g.disconnect(), 9000); this._m = null; } if (!o) return;
    const g = c.createGain(); g.gain.value = 0; g.connect(this.musicaBus); g.gain.setTargetAtTime(o.fuerza ?? 0.5, c.currentTime + 0.2, 2.5); this._m = { g, o, sig: c.currentTime + 0.4, nota: c.currentTime + 3, i: 0 };
  }
  _compone() {
    const m = this._m; if (!m || !this.vivo) return; const c = this.ctx, { o } = m, hz = s => (o.raiz ?? 110) * Math.pow(2, s / 12), D = o.compas ?? 11, AC = o.acordes ?? [[0, 7, 12, 16], [-3, 4, 12, 16], [-7, 0, 9, 16], [-5, 2, 11, 14]];
    if (c.currentTime > m.sig - 0.6) { const t = Math.max(c.currentTime, m.sig), ac = AC[m.i++ % AC.length]; m.sig = t + D; m.ac = ac; for (const s of ac) for (const d of [-4, 4]) { const x = c.createOscillator(), f = c.createBiquadFilter(), a = c.createGain(); x.type = o.forma || 'sawtooth'; x.frequency.value = hz(s); x.detune.value = d + azar(-2, 2); f.type = 'lowpass'; f.Q.value = 0.4; f.frequency.setValueAtTime(260, t); f.frequency.linearRampToValueAtTime(o.brillo ?? 720, t + D * 0.5); f.frequency.linearRampToValueAtTime(240, t + D * 1.25); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(0.030, t + D * 0.42); a.gain.linearRampToValueAtTime(0, t + D * 1.3); x.connect(f); f.connect(a); a.connect(m.g); x.start(t); x.stop(t + D * 1.32); } }
    if (c.currentTime > m.nota) { m.nota = c.currentTime + azar(1.4, 5.2) / (o.densidad ?? 1); const ac = m.ac || AC[0], s = ac[Math.random() * ac.length | 0] + 12 * (1 + (Math.random() * 2 | 0)), t = c.currentTime + 0.05; for (const [k, v] of [[1, 0.05], [2, 0.014], [3.01, 0.006]]) { const x = c.createOscillator(), a = c.createGain(); x.frequency.value = hz(s) * k; a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(v, t + 0.02); a.gain.exponentialRampToValueAtTime(0.0004, t + 3.4 / k); x.connect(a); a.connect(m.g); x.start(t); x.stop(t + 3.6); } }
  }
  /** Cada fotograma: coloca los fondos alrededor del capitán. */
  actualiza(dt, oido) {
    Object.assign(this.oido, oido); if (!this.ctx) return; this._compone(); this.t += dt; if (this.t < 0.05) return; const d = this.t; this.t = 0; if (this.sinAire) this._respira(d);
    for (const f of this.fuentes) { if (!f.nodos) continue; f.k += (f.v - f.k) * (1 - Math.exp(-d * 2.4 / (f.vel || 1))); const [v, p] = this._donde(f.en, f.alcance), c = this.ctx.currentTime; f.nodos.g.gain.setTargetAtTime(f.k * v * (MEZCLA[f.tipo] ?? MEZCLA.fondo), c, 0.08); f.nodos.l.pan.setTargetAtTime(p, c, 0.08); if (f.chispa && Math.random() < 0.16 * f.k) this.ruido({ hz: azar(1800, 5200), q: 3, dura: 0.03, fuerza: azar(0.02, 0.09), en: f.en }); }
  }
  dispose() { clearTimeout(this._mira); for (const f of [...this.fuentes]) f.para(); this._m?.g.disconnect(); this._m = null; if (this.ctx) { const m = this.master, t = this._todo; m.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1); setTimeout(() => { m.disconnect(); t.disconnect(); }, 800); } }
}

// tarareo.js · Voces que tararean con la boca cerrada. Cada una es una garganta que no se apaga y va de nota en nota sin cortarse: eso es lo que distingue un tarareo de un piano.
//   const v = crearVoz(C, { en, quien: 'nana' | 'capitan' | 'radio', alcance })      en `jugar(C)`; se va sola con el sitio
//   v.nota('la', { en: 0.4, dura: 1, fuerza: 1 }) · v.frase(VAIVEN, { en, fuerza }) · v.sigue('la', fuerza) la mantiene · v.calla() · v.afina(hz) · v.k: 0..1, lo que suena ahora (también sin sonido)
/** Las tres notas de siempre, en su octava de en medio. */
export const HZ = { la: 440, do: 523.25, mi: 659.25 };
/** El vaivén: tres peldaños arriba y los mismos de vuelta. [nota, segundo en que entra, cuánto dura]. Cabe en medio compás, que es lo que tarda en ir y volver un sillón. */
export const VAIVEN = [['la', 0, 0.86], ['do', 0.73, 0.86], ['mi', 1.46, 1.05], ['do', 2.37, 0.95], ['la', 3.2, 2.1]];

// de qué está hecha cada garganta: parciales [forma, veces, cuánto], por dónde pasa, cuánto tiembla y cuánto aire se le escapa
const GARGANTAS = {
  nana: { octava: 1, fuerza: 0.052, parciales: [['sine', 1, 1], ['triangle', 1, 0.3], ['sine', 2, 0.3], ['sine', 3, 0.07]], filtros: [['highpass', 230, 0.5], ['peaking', 980, 0.8, 5], ['lowpass', 2500, 0.5]], tiembla: [5.3, 0.0065], aire: 0.05 },
  capitan: { octava: 0.5, fuerza: 0.055, parciales: [['sine', 1, 1], ['triangle', 1, 0.42], ['sine', 2, 0.3], ['sine', 3, 0.1]], filtros: [['peaking', 270, 0.9, 4], ['lowpass', 850, 0.5]], tiembla: [4.6, 0.008], aire: 0.09 },
  radio: { octava: 1, fuerza: 0.036, parciales: [['triangle', 1, 1], ['sine', 2, 0.2]], filtros: [['highpass', 420, 0.6], ['lowpass', 2000, 0.6]], tiembla: [0.7, 0.0004], aire: 0.03 },
};
export function crearVoz(C, { en = null, quien = 'nana', alcance = 16, fuerza = 1 } = {}) {
  const G = GARGANTAS[quien], son = C.M.sonido, fondo = C.S.sonido.fondo({ tipo: 'garganta', fuerza: 1, en, alcance }), cola = []; let n = null, t = 0, k = 0, meta = 0, hz = HZ.la, fin = 0, fija = false;
  function nace() {
    const c = son.ctx, z = fondo.nodos; if (!c || !z || n) return; const suelta = x => { z.fin.push(x); return x; }, g = v => { const q = c.createGain(); q.gain.value = v; return q; }, boca = g(0), sale = g(G.fuerza * fuerza); let ult = boca;
    for (const [tipo, f, q, db] of G.filtros) { const b = c.createBiquadFilter(); b.type = tipo; b.frequency.value = f; b.Q.value = q; if (db) b.gain.value = db; ult.connect(b); ult = b; } ult.connect(sale); sale.connect(z.g);
    const lfo = suelta(c.createOscillator()), osc = []; lfo.frequency.value = G.tiembla[0]; for (const [forma, m, v] of G.parciales) { const o = suelta(c.createOscillator()), a = g(v), l = g(hz * G.octava * m * G.tiembla[1]); o.type = forma; o.frequency.value = hz * G.octava * m; lfo.connect(l); l.connect(o.frequency); o.connect(a); a.connect(boca); o.start(); osc.push([o, m]); } lfo.start();
    if (G.aire) { const b = suelta(c.createBufferSource()), f = c.createBiquadFilter(), a = g(G.aire); b.buffer = son.blanco; b.loop = true; f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 0.8; b.connect(f); f.connect(a); a.connect(boca); b.start(); }
    n = { c, boca, osc };
  }
  const tono = (h, seg) => { hz = h; if (n) for (const [o, m] of n.osc) o.frequency.setTargetAtTime(h * G.octava * m, n.c.currentTime, seg); }, sopla = (v, seg) => { meta = v; if (n) n.boca.gain.setTargetAtTime(v, n.c.currentTime, seg); };
  /** Empieza una nota. Si venía de otra, resbala; si no, entra un pelo por debajo, como cuando se busca. */
  function entra(h, f) { nace(); if (k < 0.12) tono(h * 0.965, 0.001); tono(h, k < 0.12 ? 0.05 : 0.036); sopla(f, 0.06); }
  const v = {
    get k() { return k; }, get hz() { return hz; }, get canta() { return cola.length > 0 || meta > 0; }, get fondo() { return fondo; },
    nota(q, { en: cuando = 0, dura = 0.9, fuerza: f = 1, al = null } = {}) { cola.push({ t: t + cuando, hz: HZ[q] ?? q, dura, f, al, q }); cola.sort((a, b) => a.t - b.t); return v; },
    /** Una frase entera. `al(i, nota)` avisa cuando entra cada una. */
    frase(l, { en: cuando = 0, fuerza: f = 1, ritmo = 1, al = null } = {}) { l.forEach(([q, a, d], i) => v.nota(q, { en: cuando + a * ritmo, dura: d * ritmo, fuerza: f, al: al && (() => al(i, q)) })); return v; },
    sigue(q, f = 1) { fija = true; entra(HZ[q] ?? q, f); return v; }, afina(h, seg = 0.05) { tono(h, seg); return v; }, calla(seg = 0.14) { cola.length = 0; fija = false; fin = 0; sopla(0, seg); return v; },
    paso(dt) {
      t += dt; if (!n) nace(); while (cola.length && cola[0].t <= t) { const x = cola.shift(); fija = false; fin = t + x.dura; entra(x.hz, x.f); x.al?.(); }
      if (!fija && meta > 0 && t >= fin) sopla(0, 0.13); k += (meta - k) * (1 - Math.exp(-dt / (meta > k ? 0.07 : 0.15)));
    },
  };
  C.vigila(v.paso); return v;
}
